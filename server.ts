import express from 'express';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { createServer as createViteServer } from 'vite';
import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason
} from '@whiskeysockets/baileys';
import pino from 'pino';

// Define pairing session interface
interface PairSession {
  clientId: string;
  phoneNumber: string;
  pairingCode: string | null;
  status: 'idle' | 'pairing' | 'connected' | 'failed';
  error: string | null;
  sessionId: string | null;
  tempDir: string;
  timestamp: number;
}

const activeSessions = new Map<string, PairSession>();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API: Health Check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // API: Request Pairing Code
  app.post('/api/pair-code', async (req, res) => {
    try {
      const { phoneNumber } = req.body;
      
      if (!phoneNumber || typeof phoneNumber !== 'string') {
        return res.status(400).json({ error: 'Please enter a valid phone number.' });
      }

      // Clean the phone number (keep digits only, e.g., "917086852797")
      const cleanedPhone = phoneNumber.replace(/\D/g, '');
      if (cleanedPhone.length < 8) {
        return res.status(400).json({ error: 'Phone number too short. Please include country code (e.g. 917086852797).' });
      }

      // Generate a unique clientId for this browser connection
      const clientId = `aditya_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      
      // Start the Baileys connection asynchronously
      startPairingSession(clientId, cleanedPhone);

      res.json({ success: true, clientId });
    } catch (err: any) {
      console.error('Error starting pairing flow:', err);
      res.status(500).json({ error: err.message || 'Internal server error starting session' });
    }
  });

  // API: Get Pairing / Connection Status
  app.get('/api/pair-status', (req, res) => {
    const { clientId } = req.query;
    
    if (!clientId || typeof clientId !== 'string') {
      return res.status(400).json({ error: 'Missing clientId parameter.' });
    }

    const session = activeSessions.get(clientId);
    if (!session) {
      return res.status(404).json({ error: 'Session not found. It may have expired or been cleared.' });
    }

    res.json({
      status: session.status,
      pairingCode: session.pairingCode,
      error: session.error,
      sessionId: session.sessionId
    });
  });

  // Clean up stale sessions periodically (older than 10 minutes)
  setInterval(() => {
    const now = Date.now();
    for (const [clientId, session] of activeSessions.entries()) {
      if (now - session.timestamp > 10 * 60 * 1000) {
        console.log(`[STALE_CLEANUP] Removing stale session for client ${clientId}`);
        try {
          if (fs.existsSync(session.tempDir)) {
            fs.rmSync(session.tempDir, { recursive: true, force: true });
          }
        } catch (e) {}
        activeSessions.delete(clientId);
      }
    }
  }, 5 * 60 * 1000);

  // Mount Vite or static assets depending on environment
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`================================================`);
    console.log(`🚀 GENIUS ADITYA MD BOT Server Running on Port ${PORT}`);
    console.log(`🌍 URL: http://localhost:${PORT}`);
    console.log(`🛠️ Mode: ${process.env.NODE_ENV || 'development'}`);
    console.log(`================================================`);
  });
}

// Baileys pairing code engine
async function startPairingSession(clientId: string, phoneNumber: string) {
  const tempDir = path.join(os.tmpdir(), `wa_auth_${clientId}`);
  
  const session: PairSession = {
    clientId,
    phoneNumber,
    pairingCode: null,
    status: 'pairing',
    error: null,
    sessionId: null,
    tempDir,
    timestamp: Date.now()
  };
  
  activeSessions.set(clientId, session);
  console.log(`[${clientId}] Initializing auth flow in directory: ${tempDir}`);

  try {
    const { state, saveCreds } = await useMultiFileAuthState(tempDir);
    const { version } = await fetchLatestBaileysVersion();

    const connect = async () => {
      // If session already closed, connected, or failed, don't spin up another socket
      if (session.status === 'connected' || session.status === 'failed') {
        return;
      }

      console.log(`[${clientId}] Connecting WASocket...`);
      const sock = makeWASocket({
        auth: state,
        printQRInTerminal: false,
        logger: pino({ level: 'silent' }),
        browser: ['Chrome (Linux)', 'Chrome', '110.0.5481.177'],
        version
      });

      sock.ev.on('creds.update', saveCreds);

      // Request pairing code only if we don't have one yet
      if (!session.pairingCode && session.status === 'pairing') {
        setTimeout(async () => {
          try {
            if (session.status === 'failed' || session.status === 'connected') return;
            const code = await sock.requestPairingCode(phoneNumber);
            session.pairingCode = code;
            console.log(`[${clientId}] Generated pairing code: ${code} for number: ${phoneNumber}`);
          } catch (err: any) {
            console.error(`[${clientId}] Error requesting pairing code:`, err);
            // If we don't have a pairing code, let's mark it failed. Otherwise keep trying.
            if (!session.pairingCode) {
              session.status = 'failed';
              session.error = err.message || 'Failed to request pairing code. Please double-check the phone number with country code.';
              cleanupSession(clientId);
            }
          }
        }, 2000);
      }

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        console.log(`[${clientId}] Connection state changed:`, connection);

        if (connection === 'close') {
          const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
          console.log(`[${clientId}] Disconnection reason code:`, statusCode);

          // If session is already connected, don't process close events
          if (session.status === 'connected') {
            return;
          }

          // Determine if we should reconnect or fail
          const shouldReconnect = 
            statusCode !== DisconnectReason.loggedOut && 
            session.status !== 'failed' && 
            (Date.now() - session.timestamp < 10 * 60 * 1000); // 10 minutes limit

          if (shouldReconnect) {
            console.log(`[${clientId}] Disconnected temporarily. Reconnecting in 3 seconds...`);
            setTimeout(() => {
              connect();
            }, 3000);
          } else {
            session.status = 'failed';
            session.error = lastDisconnect?.error?.message || `Disconnected (Reason code ${statusCode})`;
            cleanupSession(clientId);
          }
        } else if (connection === 'open') {
          console.log(`[${clientId}] Device authenticated successfully!`);
          
          try {
            const credsFile = path.join(tempDir, 'creds.json');
            if (fs.existsSync(credsFile)) {
              const credsRaw = fs.readFileSync(credsFile, 'utf8');
              const credsObj = JSON.parse(credsRaw);
              
              const base64Creds = Buffer.from(JSON.stringify(credsObj)).toString('base64');
              const generatedSessionId = `GENIUS-ADITYA-MD~${base64Creds}`;

              session.status = 'connected';
              session.sessionId = generatedSessionId;
              console.log(`[${clientId}] Generated GENIUS-ADITYA-MD Session ID:`, generatedSessionId.substring(0, 40) + '...');

              // Send welcoming message with Session ID directly to their WhatsApp chat
              const linkText = `*╭────────────────────────►*\n> *🤖 GENIUS ADITYA MD CONNECTED SUCCESSFULLY*\n\n> *Your Session ID has been securely generated!*\n\n*╭⊱✫ BOT METADATA ✫⊱╮*\n*│ 📂 Bot Name:* GENIUS-ADITYA-MD\n*│ 🛡️ Owner:* genius aditya\n*│ 📞 Contact:* +91 70868 52797\n*│ 🌐 Status:* Active\n*╰────────────────────────►*\n\n*Your Private Session ID:* (Do NOT share with anyone!)\n\n\`\`\`${generatedSessionId}\`\`\`\n\n> Enjoy using Genius Aditya MD WhatsApp Bot!`;
              
              // Clean device JID to prevent sending errors (e.g. 917086852797:1@s.whatsapp.net -> 917086852797@s.whatsapp.net)
              const rawJid = sock.user!.id;
              const cleanJid = rawJid.includes(':') ? `${rawJid.split(':')[0]}@s.whatsapp.net` : rawJid;
              
              await sock.sendMessage(cleanJid, { text: linkText });
              console.log(`[${clientId}] Sent secure notification to user's chat: ${cleanJid}`);
            } else {
              throw new Error('Could not locate creds.json file.');
            }
          } catch (err: any) {
            console.error(`[${clientId}] Error generating session ID:`, err);
            session.status = 'failed';
            session.error = err.message || 'Error occurred generating session ID';
          } finally {
            // Gracefully disconnect from this session generator loop
            setTimeout(() => {
              try {
                sock.end(undefined);
              } catch (e) {}
              cleanupSession(clientId);
            }, 3000);
          }
        }
      });
    };

    // Trigger initial connection
    await connect();

  } catch (err: any) {
    console.error(`[${clientId}] Flow exception:`, err);
    session.status = 'failed';
    session.error = err.message || 'Internal connection flow issue';
    cleanupSession(clientId);
  }
}

function cleanupSession(clientId: string) {
  const session = activeSessions.get(clientId);
  if (session) {
    setTimeout(() => {
      try {
        if (fs.existsSync(session.tempDir)) {
          fs.rmSync(session.tempDir, { recursive: true, force: true });
          console.log(`[${clientId}] Securely deleted temporary auth storage`);
        }
      } catch (err) {
        console.error(`[${clientId}] Error during folder cleanup:`, err);
      }
    }, 15000);
  }
}

startServer();
