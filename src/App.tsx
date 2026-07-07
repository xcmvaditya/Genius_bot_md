import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bot, 
  Shield, 
  User, 
  Users, 
  Phone, 
  Settings, 
  Code, 
  Copy, 
  Check, 
  ExternalLink, 
  Youtube, 
  MessageSquare, 
  Clock, 
  Sparkles, 
  Terminal, 
  Info, 
  Lock, 
  AlertCircle, 
  X, 
  Send, 
  Share2, 
  Heart,
  ChevronRight,
  Search,
  BookOpen,
  Volume2
} from 'lucide-react';
import { PairingStatus, BotConfig } from './types';

const YOUTUBE_CHANNEL = "https://www.youtube.com/@geniusaditya29";
const WHATSAPP_GROUP = "https://chat.whatsapp.com/Fn0Ns675vTpJItQJVkKy85";
const NEW_LOGO_URL = "https://i.ibb.co/1hXH7p4/118070.png";

const BOT_METADATA: BotConfig = {
  name: "Genius Aditya MD",
  ownerName: "genius aditya",
  contactNumber: "7086852797",
  defaultPrefix: ".",
  version: "1.0.0",
  avatarUrl: NEW_LOGO_URL
};

export default function App() {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [clientId, setClientId] = useState('');
  const [pairingStatus, setPairingStatus] = useState<PairingStatus>('idle');
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<'code' | 'session' | 'number' | null>(null);
  const [activeTab, setActiveTab] = useState<'home' | 'commands' | 'settings'>('home');
  const [commandSearch, setCommandSearch] = useState('');
  
  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Clipboard handler
  const handleCopy = (text: string, type: 'code' | 'session' | 'number') => {
    navigator.clipboard.writeText(text);
    setCopiedText(type);
    setTimeout(() => setCopiedText(null), 2000);
  };

  // Submit request for pairing code
  const handleGeneratePairCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber) {
      setErrorMsg('Please enter your WhatsApp phone number.');
      return;
    }

    // Clean up input number
    const cleanedNumber = phoneNumber.replace(/\D/g, '');
    if (cleanedNumber.length < 8) {
      setErrorMsg('Invalid number. Please include your country code (e.g. 917086852797).');
      return;
    }

    // Reset state
    setErrorMsg(null);
    setPairingCode(null);
    setSessionId(null);
    setPairingStatus('pairing');

    try {
      const response = await fetch('/api/pair-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: cleanedNumber })
      });
      
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to start pairing session.');
      }

      setClientId(data.clientId);
      
      // Start polling status
      startStatusPolling(data.clientId);
    } catch (err: any) {
      setPairingStatus('failed');
      setErrorMsg(err.message || 'Server connection failed. Try again later.');
    }
  };

  // Poll status endpoint
  const startStatusPolling = (id: string) => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);

    pollTimerRef.current = setInterval(async () => {
      try {
        const response = await fetch(`/api/pair-status?clientId=${id}`);
        const data = await response.json();

        if (!response.ok) {
          if (response.status === 404) {
            setPairingStatus('failed');
            setErrorMsg('Session expired or server restarted. Please click "Generate Code" to try again.');
            if (pollTimerRef.current) clearInterval(pollTimerRef.current);
            return;
          }
          throw new Error(data.error || 'Error fetching status');
        }

        if (data.status === 'pairing' && data.pairingCode) {
          setPairingCode(data.pairingCode);
        } else if (data.status === 'connected') {
          setPairingStatus('connected');
          setSessionId(data.sessionId);
          setPairingCode(null);
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        } else if (data.status === 'failed') {
          setPairingStatus('failed');
          setErrorMsg(data.error || 'Authentication closed or failed.');
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        }
      } catch (err: any) {
        console.error('Polling error:', err);
        // Do not stop polling immediately on transient network errors
      }
    }, 2500);
  };

  // Reset/Cancel pairing state
  const handleCancelPairing = () => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    setPairingStatus('idle');
    setPairingCode(null);
    setSessionId(null);
    setClientId('');
    setErrorMsg(null);
  };

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  // Built-in commands from user-provided file
  const commands = [
    {
      pattern: "user info",
      alias: ["user", "profile"],
      desc: "Retrieve complete WhatsApp user profile info, enterprise status, profile picture, and status updates.",
      category: "Group / User Info",
      syntax: ".user info [@tag or reply]"
    },
    {
      pattern: "add",
      alias: ["invite"],
      desc: "Instantly adds a specified number or tagged user to your active WhatsApp group chat.",
      category: "Group Admins",
      syntax: ".add [phone number or reply]"
    },
    {
      pattern: "admins",
      alias: ["alladmin"],
      desc: "Lists all current admins of the group with direct mentions.",
      category: "Group / General",
      syntax: ".admins"
    },
    {
      pattern: "groupdesc",
      alias: ["setdesc"],
      desc: "Modifies the group information description dynamically.",
      category: "Group Admins",
      syntax: ".groupdesc <New Description>"
    },
    {
      pattern: "groupinfo",
      alias: ["ginfo"],
      desc: "Displays detailed group metadata including creation date, members count, and description.",
      category: "Group / General",
      syntax: ".groupinfo"
    },
    {
      pattern: "grouplink",
      alias: ["glink"],
      desc: "Fetches and displays the official WhatsApp group invite link.",
      category: "Group / General",
      syntax: ".grouplink"
    },
    {
      pattern: "gname",
      alias: ["gsubject"],
      desc: "Changes the main subject title of the WhatsApp group.",
      category: "Group Admins",
      syntax: ".gname <New Title>"
    },
    {
      pattern: "welcome",
      alias: ["welc"],
      desc: "Toggles automatic group welcome cards ON or OFF when new members join.",
      category: "Group Welcome Config",
      syntax: ".welcome [on/off]"
    },
    {
      pattern: "goodbye",
      alias: ["bye"],
      desc: "Toggles automated group goodbye greeting cards ON or OFF when members leave.",
      category: "Group Welcome Config",
      syntax: ".goodbye [on/off]"
    },
    {
      pattern: "setwelcome",
      alias: ["swelcome"],
      desc: "Sets a custom welcome message. Supported variables: @user, @group, @count, @desc.",
      category: "Group Welcome Config",
      syntax: ".setwelcome <welcome text>"
    },
    {
      pattern: "setgoodbye",
      alias: ["sgoodbye"],
      desc: "Sets a custom exit message. Supported variables: @user, @group, @count.",
      category: "Group Welcome Config",
      syntax: ".setgoodbye <goodbye text>"
    },
    {
      pattern: "resetwelcome",
      alias: ["rwelcome"],
      desc: "Resets the group welcome message template to its default premium layout.",
      category: "Group Welcome Config",
      syntax: ".resetwelcome"
    },
    {
      pattern: "requests",
      alias: ["reqs"],
      desc: "Lists all pending group join requests currently awaiting admin approval.",
      category: "Group Admins",
      syntax: ".requests"
    },
    {
      pattern: "accept",
      alias: ["approve"],
      desc: "Approves and accepts a specified number or index of pending group join request.",
      category: "Group Admins",
      syntax: ".accept <number>"
    }
  ];

  // System capability highlights
  const systemCapabilities = [
    { title: "🛡️ Secure Anti-Link", desc: "Instantly deletes unauthorized links shared by non-admin members." },
    { title: "🚫 Private Anti-Delete", desc: "Catches deleted chats/media and forwards them straight to your own inbox." },
    { title: "📞 Active Anti-Call", desc: "Blocks unwanted voice/video calls automatically to keep your bot perfectly online." },
    { title: "👁️ One-View Recovery", desc: "Safes and extracts single-view photos and videos instantly." },
    { title: "💚 Auto Status Seen & React", desc: "Views and replies with love emojis to status updates immediately." },
    { title: "🎙️ Natural Presence Simulator", desc: "Flashes typing and audio recording indicators before responding." }
  ];

  const filteredCommands = commands.filter(cmd => 
    cmd.pattern.toLowerCase().includes(commandSearch.toLowerCase()) || 
    cmd.category.toLowerCase().includes(commandSearch.toLowerCase()) ||
    cmd.desc.toLowerCase().includes(commandSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-cyan-500 selection:text-slate-900 relative overflow-x-hidden">
      
      {/* Visual cybernetic overlays */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(15,23,42,0.8),transparent_70%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_80%,rgba(99,102,241,0.08),transparent_50%)] pointer-events-none" />
      <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent animate-pulse" />
      
      {/* Decorative scanning line effect */}
      <div className="fixed top-0 left-0 w-full h-1 bg-cyan-500/10 shadow-[0_0_15px_rgba(6,182,212,0.3)] z-50 pointer-events-none animate-[scan_4s_linear_infinite]" style={{
        animation: 'scan 5s linear infinite'
      }} />

      {/* Main Container */}
      <div className="max-w-6xl mx-auto px-4 py-6 md:py-12 relative z-10 flex flex-col min-h-screen justify-between">
        
        {/* Navigation / Header */}
        <header className="flex flex-col sm:flex-row justify-between items-center gap-4 pb-8 border-b border-slate-800/80 mb-10">
          <div className="flex items-center gap-3.5">
            <div className="relative group">
              <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-600 opacity-60 blur-md group-hover:opacity-100 transition duration-300" />
              <img 
                src={BOT_METADATA.avatarUrl} 
                alt={BOT_METADATA.name} 
                className="w-14 h-14 rounded-2xl object-cover relative z-10 border border-slate-700/50"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold font-display tracking-tight bg-gradient-to-r from-cyan-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
                  {BOT_METADATA.name}
                </h1>
                <span className="text-[10px] uppercase tracking-widest font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-2 py-0.5 rounded-full font-bold">
                  v{BOT_METADATA.version}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                SYSTEM ONLINE &bull; BY {BOT_METADATA.ownerName.toUpperCase()}
              </p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex items-center bg-slate-900/80 p-1.5 rounded-xl border border-slate-800/60 backdrop-blur-md">
            <button 
              onClick={() => setActiveTab('home')}
              className={`px-4 py-2 text-xs font-semibold tracking-wider uppercase rounded-lg transition-all duration-200 flex items-center gap-2 ${
                activeTab === 'home' 
                  ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-slate-950 shadow-md shadow-cyan-500/10' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bot size={14} />
              Session Generator
            </button>
            <button 
              onClick={() => setActiveTab('commands')}
              className={`px-4 py-2 text-xs font-semibold tracking-wider uppercase rounded-lg transition-all duration-200 flex items-center gap-2 ${
                activeTab === 'commands' 
                  ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-slate-950 shadow-md shadow-cyan-500/10' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Terminal size={14} />
              Commands ({commands.length})
            </button>
          </nav>
        </header>

        {/* Content Area */}
        <main className="flex-grow">
          <AnimatePresence mode="wait">
            
            {/* HOME: Session Generator */}
            {activeTab === 'home' && (
              <motion.div
                key="home"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8"
              >
                {/* Full-width: Official Hero Banner & Community Hub */}
                <div className="lg:col-span-12">
                  <div className="relative rounded-3xl overflow-hidden border border-slate-800/80 bg-slate-900/40 backdrop-blur-xl p-6 md:p-8 shadow-2xl">
                    <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-transparent to-indigo-600/10 pointer-events-none" />
                    
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                      {/* Left: Beautiful Banner Image Showcase */}
                      <div className="lg:col-span-5 flex flex-col items-center justify-center">
                        <div className="relative group max-w-sm w-full">
                          <div className="absolute -inset-1.5 rounded-2xl bg-gradient-to-r from-cyan-500 via-purple-500 to-indigo-500 opacity-70 blur-lg group-hover:opacity-100 transition duration-500 animate-pulse" />
                          <img 
                            src={NEW_LOGO_URL} 
                            alt="Genius Aditya MD Banner" 
                            className="w-full h-auto rounded-2xl object-cover relative z-10 border-2 border-cyan-500/30 shadow-2xl"
                          />
                        </div>
                        <div className="mt-3 text-center z-10">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-widest bg-cyan-500/10 text-cyan-400 px-3 py-1 rounded-full border border-cyan-500/20">
                            <Sparkles size={11} /> Official .menu Banner Image
                          </span>
                        </div>
                      </div>

                      {/* Right: Social Promotion & Intro */}
                      <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
                        <div className="space-y-2">
                          <h2 className="text-2xl md:text-3xl font-extrabold font-display tracking-tight bg-gradient-to-r from-cyan-400 via-indigo-200 to-purple-400 bg-clip-text text-transparent">
                            Genius Aditya MD Hub
                          </h2>
                          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl font-sans">
                            Welcome to the official portal of **Genius Aditya MD WhatsApp Bot**. Subscribe to our official channels, join the active support group, and generate session IDs securely below!
                          </p>
                        </div>

                        {/* Interactive Buttons for Subscription */}
                        <div className="flex flex-wrap gap-4 pt-1">
                          <a 
                            href={YOUTUBE_CHANNEL} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs uppercase tracking-wider transition-all duration-300 shadow-[0_0_15px_rgba(225,29,72,0.3)] hover:scale-105"
                          >
                            <Youtube size={16} />
                            Subscribe YouTube
                          </a>
                          <a 
                            href={WHATSAPP_GROUP} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider transition-all duration-300 shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:scale-105"
                          >
                            <MessageSquare size={16} />
                            Join WhatsApp Group
                          </a>
                          <a 
                            href={`https://wa.me/91${BOT_METADATA.contactNumber}`} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white font-bold text-xs uppercase tracking-wider transition-all duration-300"
                          >
                            <Phone size={14} className="text-cyan-400" />
                            Contact Developer
                          </a>
                        </div>

                        {/* Fast Stats Badge Bar */}
                        <div className="grid grid-cols-3 gap-3 pt-2">
                          <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/50 text-center">
                            <span className="block text-lg font-bold text-cyan-400 font-display">100%</span>
                            <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">Secure &amp; Free</span>
                          </div>
                          <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/50 text-center">
                            <span className="block text-lg font-bold text-indigo-400 font-display">Fast</span>
                            <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">Pairing Speed</span>
                          </div>
                          <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/50 text-center">
                            <span className="block text-lg font-bold text-purple-400 font-display">Active</span>
                            <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">Anti-Ban v1.0</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* How It Works / Setup Guide Accordion Card */}
                    <div className="mt-8 pt-6 border-t border-slate-800/80 bg-slate-950/40 rounded-2xl p-5 border border-slate-800/50">
                      <h3 className="text-sm font-extrabold uppercase tracking-widest text-transparent bg-gradient-to-r from-cyan-400 to-indigo-300 bg-clip-text font-display flex items-center gap-2 mb-4">
                        <Settings size={16} className="text-cyan-400 animate-spin" style={{ animationDuration: '6s' }} />
                        🤖 Bot Link Karne Ke Baad Kya Karein? (Complete Guide)
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800/40 relative">
                          <span className="absolute -top-2.5 -left-2.5 w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 flex items-center justify-center text-xs font-bold font-mono">1</span>
                          <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider font-mono mb-1 mt-1">Get Session ID</h4>
                          <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                            Niche apna WhatsApp number dekar code generate karein, usko link karein aur Session ID copy karein.
                          </p>
                        </div>

                        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800/40 relative">
                          <span className="absolute -top-2.5 -left-2.5 w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 flex items-center justify-center text-xs font-bold font-mono">2</span>
                          <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider font-mono mb-1 mt-1">Deploy on Host</h4>
                          <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                            Koyeb, Heroku, Render ya local server kholin aur Genius Aditya MD code deploy pe lagayein.
                          </p>
                        </div>

                        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800/40 relative">
                          <span className="absolute -top-2.5 -left-2.5 w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 flex items-center justify-center text-xs font-bold font-mono">3</span>
                          <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider font-mono mb-1 mt-1">Set Session Var</h4>
                          <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                            Hosting variable panel me <code className="text-cyan-400 font-mono text-[10px]">SESSION_ID</code> variable bnakar apna copid ID paste karein.
                          </p>
                        </div>

                        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800/40 relative">
                          <span className="absolute -top-2.5 -left-2.5 w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 flex items-center justify-center text-xs font-bold font-mono">4</span>
                          <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider font-mono mb-1 mt-1">Run Bot</h4>
                          <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                            Deploy command run karke build success hone ka wait karein. Bot automatic online ho jaega.
                          </p>
                        </div>

                        <div className="bg-slate-900/60 p-4 rounded-xl border border-emerald-500/30 relative shadow-[0_0_10px_rgba(16,185,129,0.05)]">
                          <span className="absolute -top-2.5 -left-2.5 w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center text-xs font-bold font-mono">5</span>
                          <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider font-mono mb-1 mt-1">Send .menu</h4>
                          <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                            Kisi bhi chat me <code className="text-emerald-400 font-mono">.menu</code> command send karein. Bot beautiful banner aur commands list bhejega!
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Left side: Pairing Code Wizard */}
                <div className="lg:col-span-7 flex flex-col gap-8">
                  <div className="bg-slate-900/50 rounded-3xl p-6 md:p-8 border border-slate-800/80 backdrop-blur-xl relative overflow-hidden shadow-2xl">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
                    
                    <div className="flex items-center gap-3 mb-6">
                      <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                        <Sparkles size={20} />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold font-display text-slate-200">Session ID Generator</h2>
                        <p className="text-xs text-slate-400 mt-0.5">Securely link your WhatsApp account using Baileys Pairing Code method.</p>
                      </div>
                    </div>

                    {/* Form & Wizard States */}
                    <AnimatePresence mode="wait">
                      
                      {/* STATE 1: Idle (Form input) */}
                      {pairingStatus === 'idle' && (
                        <motion.form
                          key="form-idle"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          onSubmit={handleGeneratePairCode}
                          className="space-y-5"
                        >
                          <div>
                            <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-2 font-bold">
                              WhatsApp Number (with country code, e.g. 917086852797)
                            </label>
                            <div className="relative">
                              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-sm font-bold">
                                +
                              </span>
                              <input 
                                type="text"
                                value={phoneNumber}
                                onChange={(e) => {
                                  setPhoneNumber(e.target.value);
                                  if (errorMsg) setErrorMsg(null);
                                }}
                                placeholder="917086852797"
                                className="w-full bg-slate-950/80 border border-slate-800 focus:border-cyan-500/50 rounded-2xl pl-8 pr-4 py-4 text-sm font-mono tracking-wider focus:outline-none focus:ring-1 focus:ring-cyan-500/30 transition-all duration-300 text-slate-200"
                              />
                            </div>
                            <p className="text-[11px] text-slate-500 font-mono mt-2">
                              Enter your number with country code without any special characters or leading zeros.
                            </p>
                          </div>

                          {errorMsg && (
                            <div className="p-3.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-start gap-2.5 text-xs font-mono">
                              <AlertCircle size={15} className="shrink-0 mt-0.5" />
                              <span>{errorMsg}</span>
                            </div>
                          )}

                          <button
                            type="submit"
                            className="w-full py-4 rounded-2xl bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-extrabold text-sm tracking-wider uppercase hover:shadow-[0_0_20px_rgba(34,211,238,0.25)] transition-all duration-300 transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Send size={15} />
                            Generate Pairing Code
                          </button>
                        </motion.form>
                      )}

                      {/* STATE 2: Pairing (Loading / Code Display) */}
                      {pairingStatus === 'pairing' && (
                        <motion.div
                          key="pairing"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="space-y-6 text-center py-4"
                        >
                          {!pairingCode ? (
                            <div className="flex flex-col items-center justify-center space-y-4">
                              <div className="relative">
                                <div className="w-16 h-16 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
                                <Bot size={24} className="absolute inset-0 m-auto text-cyan-400 animate-pulse" />
                              </div>
                              <p className="text-sm font-mono text-cyan-400 animate-pulse">
                                Initializing secure server session...
                              </p>
                              <p className="text-xs text-slate-500 max-w-sm">
                                Creating sandboxed instance. This takes just a moment...
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-5">
                              <p className="text-xs font-mono text-slate-400 uppercase tracking-widest font-bold">
                                Your WhatsApp Pairing Code is
                              </p>
                              
                              <div className="flex items-center justify-center gap-2 max-w-sm mx-auto bg-slate-950 border border-slate-800 rounded-3xl p-5 shadow-inner">
                                <span className="text-3xl md:text-4xl font-mono font-extrabold tracking-widest text-transparent bg-gradient-to-r from-cyan-400 to-indigo-300 bg-clip-text select-all">
                                  {pairingCode.substring(0, 4)}-{pairingCode.substring(4)}
                                </span>
                                <button
                                  onClick={() => handleCopy(pairingCode, 'code')}
                                  className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80 text-slate-400 hover:text-cyan-400 transition"
                                  title="Copy Code"
                                >
                                  {copiedText === 'code' ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                                </button>
                              </div>

                              <div className="bg-slate-950/40 rounded-2xl p-5 border border-slate-800/50 text-left space-y-3.5 max-w-md mx-auto">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                                  <Info size={13} className="text-cyan-400" />
                                  Link Steps
                                </h3>
                                <ol className="text-xs text-slate-400 space-y-2 list-decimal pl-4 font-mono leading-relaxed">
                                  <li>Open WhatsApp on <span className="text-slate-200">+{phoneNumber}</span>.</li>
                                  <li>Go to <span className="text-slate-200">Settings</span> &gt; <span className="text-slate-200">Linked Devices</span>.</li>
                                  <li>Tap <span className="text-slate-200">Link a Device</span>, then choose <span className="text-slate-200">Link with phone number instead</span>.</li>
                                  <li>Enter the 8-character pairing code displayed above.</li>
                                </ol>
                              </div>

                              <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 font-mono pt-2">
                                <span className="w-2 h-2 rounded-full bg-cyan-500 animate-ping" />
                                Waiting for device scan...
                              </div>
                            </div>
                          )}

                          <button
                            onClick={handleCancelPairing}
                            className="text-xs font-mono text-slate-500 hover:text-slate-300 transition-colors uppercase tracking-widest border border-slate-800/60 px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-900 cursor-pointer"
                          >
                            Cancel Session
                          </button>
                        </motion.div>
                      )}

                      {/* STATE 3: Connected (Success Session display) */}
                      {pairingStatus === 'connected' && (
                        <motion.div
                          key="connected"
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0 }}
                          className="text-center space-y-6 py-4"
                        >
                          <div className="inline-flex items-center justify-center p-4 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-2">
                            <Sparkles size={36} className="animate-pulse" />
                          </div>
                          
                          <div>
                            <h3 className="text-xl font-extrabold text-transparent bg-gradient-to-r from-emerald-400 to-cyan-300 bg-clip-text font-display">
                              SUCCESSFULLY CONNECTED!
                            </h3>
                            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto font-mono">
                              Your device is linked. The session ID has been sent to your WhatsApp chat!
                            </p>
                          </div>

                          <div className="space-y-2.5 max-w-lg mx-auto">
                            <label className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest text-left pl-1 font-bold">
                              Session ID
                            </label>
                            <div className="relative">
                              <input 
                                type="text"
                                readOnly
                                value={sessionId || ''}
                                className="w-full bg-slate-950/95 border border-slate-800 rounded-2xl py-4.5 pl-4 pr-12 text-xs font-mono tracking-wider text-cyan-300 select-all focus:outline-none"
                              />
                              <button
                                onClick={() => sessionId && handleCopy(sessionId, 'session')}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-2 rounded-xl bg-slate-900 border border-slate-800/80 text-slate-400 hover:text-cyan-400 transition"
                              >
                                {copiedText === 'session' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                              </button>
                            </div>
                          </div>

                          <div className="bg-slate-950/50 rounded-2xl p-4.5 border border-slate-800/50 text-xs text-slate-400 font-mono max-w-lg mx-auto text-left leading-relaxed">
                            <span className="text-slate-200 font-bold block mb-1">⚠️ Confidential Key Warning:</span>
                            Never share your Session ID with anyone. Anyone with access to this string can control your WhatsApp client and execute commands.
                          </div>

                          <button
                            onClick={handleCancelPairing}
                            className="px-6 py-3 rounded-2xl bg-slate-900 border border-slate-800/80 text-slate-300 font-bold text-xs hover:text-white hover:bg-slate-800/50 transition-all uppercase tracking-widest font-mono cursor-pointer"
                          >
                            Create New Session
                          </button>
                        </motion.div>
                      )}

                      {/* STATE 4: Failed */}
                      {pairingStatus === 'failed' && (
                        <motion.div
                          key="failed"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="space-y-6 text-center py-4"
                        >
                          <div className="inline-flex items-center justify-center p-4 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
                            <AlertCircle size={32} />
                          </div>
                          
                          <div>
                            <h3 className="text-lg font-bold text-rose-400 font-display">
                              SESSION AUTHENTICATION FAILED
                            </h3>
                            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto font-mono">
                              {errorMsg || 'Connection timed out or code was scanned by another system.'}
                            </p>
                          </div>

                          <button
                            onClick={handleCancelPairing}
                            className="px-6 py-3 rounded-2xl bg-cyan-400 text-slate-950 font-extrabold text-xs hover:bg-cyan-300 transition uppercase tracking-widest font-mono cursor-pointer"
                          >
                            Try Again
                          </button>
                        </motion.div>
                      )}

                    </AnimatePresence>

                  </div>

                  {/* Owner Contact Information Card */}
                  <div className="bg-slate-900/40 rounded-3xl p-6 border border-slate-800/60 backdrop-blur-md relative overflow-hidden flex flex-col md:flex-row items-center gap-6">
                    <div className="relative shrink-0">
                      <div className="absolute -inset-1 rounded-full bg-indigo-500/20 blur-md" />
                      <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-slate-950 font-extrabold text-2xl font-display shadow-lg relative z-10">
                        GA
                      </div>
                    </div>
                    
                    <div className="text-center md:text-left space-y-1 relative z-10 flex-grow">
                      <h3 className="text-sm font-bold font-display uppercase tracking-wider text-slate-300">
                        Bot Owner &amp; Lead Developer
                      </h3>
                      <p className="text-base font-extrabold text-white">
                        {BOT_METADATA.ownerName}
                      </p>
                      <p className="text-xs text-slate-400 font-mono">
                        Contact Number: +91 {BOT_METADATA.contactNumber}
                      </p>
                    </div>

                    <div className="flex flex-wrap md:flex-nowrap gap-2 shrink-0 w-full md:w-auto relative z-10">
                      <a 
                        href={YOUTUBE_CHANNEL} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="px-3 py-2 rounded-xl bg-rose-600/25 border border-rose-500/30 text-rose-300 hover:bg-rose-600 hover:text-white font-semibold text-xs tracking-wider uppercase transition flex items-center justify-center gap-1.5 flex-1 md:flex-initial"
                      >
                        <Youtube size={13} />
                        YouTube
                      </a>
                      <a 
                        href={WHATSAPP_GROUP} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="px-3 py-2 rounded-xl bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-600 hover:text-white font-semibold text-xs tracking-wider uppercase transition flex items-center justify-center gap-1.5 flex-1 md:flex-initial"
                      >
                        <MessageSquare size={13} />
                        Group
                      </a>
                      <a 
                        href={`https://wa.me/91${BOT_METADATA.contactNumber}`} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 hover:text-cyan-400 font-semibold text-xs tracking-wider uppercase transition flex items-center justify-center gap-1.5 flex-1 md:flex-initial"
                      >
                        <Phone size={13} className="text-cyan-400" />
                        Owner
                      </a>
                    </div>
                  </div>
                </div>

                {/* Right side: Dynamic Feature Showcase */}
                <div className="lg:col-span-5 flex flex-col gap-6">
                  <div className="bg-slate-900/30 rounded-3xl p-6 md:p-8 border border-slate-800/50 backdrop-blur-md space-y-6">
                    <div>
                      <h3 className="text-md font-bold font-display text-slate-200">System Capability Engine</h3>
                      <p className="text-xs text-slate-400 mt-1">Built-in premium background capabilities engineered inside Genius Aditya MD.</p>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5">
                      {systemCapabilities.map((cap, i) => (
                        <div key={i} className="bg-slate-950/40 p-4 rounded-2xl border border-slate-800/40 flex items-start gap-3">
                          <span className="text-sm select-none">{cap.title.substring(0,2)}</span>
                          <div>
                            <h4 className="text-xs font-bold text-slate-200 font-mono">{cap.title.substring(3)}</h4>
                            <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{cap.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* TAB 2: Command Directory */}
            {activeTab === 'commands' && (
              <motion.div
                key="commands"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3 }}
                className="space-y-6"
              >
                {/* Search Bar */}
                <div className="bg-slate-900/50 rounded-2xl p-4 border border-slate-800/80 backdrop-blur-md flex flex-col md:flex-row items-center gap-4 shadow-xl">
                  <div className="relative flex-grow w-full">
                    <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input 
                      type="text"
                      value={commandSearch}
                      onChange={(e) => setCommandSearch(e.target.value)}
                      placeholder="Search across all group management, welcome setup, and system commands..."
                      className="w-full bg-slate-950/80 border border-slate-800/60 focus:border-cyan-500/50 rounded-xl pl-11 pr-4 py-3 text-xs focus:outline-none focus:ring-1 focus:ring-cyan-500/30 transition-all text-slate-200 font-mono"
                    />
                    {commandSearch && (
                      <button 
                        onClick={() => setCommandSearch('')}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-md bg-slate-900 hover:text-slate-200 text-slate-400 transition"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                  <div className="text-xs font-mono text-slate-400 shrink-0 font-bold">
                    Found {filteredCommands.length} commands
                  </div>
                </div>

                {/* Commands Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <AnimatePresence>
                    {filteredCommands.map((cmd) => (
                      <motion.div
                        key={cmd.pattern}
                        layout
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ duration: 0.2 }}
                        className="bg-slate-900/30 hover:bg-slate-900/50 p-5 rounded-2xl border border-slate-800/40 hover:border-slate-800 transition duration-300 flex flex-col justify-between group"
                      >
                        <div className="space-y-3">
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-[10px] tracking-wider uppercase font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2.5 py-0.5 rounded-md font-bold">
                              {cmd.category}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 group-hover:text-slate-400 transition">
                              Prefix: {BOT_METADATA.defaultPrefix}
                            </span>
                          </div>

                          <div>
                            <h3 className="text-md font-extrabold text-slate-200 group-hover:text-cyan-400 transition font-display flex items-center gap-1.5">
                              {BOT_METADATA.defaultPrefix}{cmd.pattern}
                            </h3>
                            {cmd.alias.length > 0 && (
                              <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                                Aliases: {cmd.alias.map(a => `${BOT_METADATA.defaultPrefix}${a}`).join(', ')}
                              </p>
                            )}
                          </div>

                          <p className="text-xs text-slate-400 leading-relaxed leading-relaxed font-sans">
                            {cmd.desc}
                          </p>
                        </div>

                        <div className="mt-4 pt-3.5 border-t border-slate-800/40 flex items-center justify-between">
                          <div className="font-mono text-[11px] text-cyan-400/90 select-all font-bold">
                            {cmd.syntax}
                          </div>
                          <button
                            onClick={() => handleCopy(cmd.syntax, 'code')}
                            className="p-1.5 rounded-lg bg-slate-950/60 border border-slate-800/60 text-slate-400 hover:text-cyan-400 transition"
                            title="Copy Usage"
                          >
                            <Copy size={12} />
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

                {filteredCommands.length === 0 && (
                  <div className="bg-slate-900/10 rounded-2xl p-12 text-center border border-dashed border-slate-800/50">
                    <Info size={28} className="mx-auto text-slate-600 mb-2" />
                    <p className="text-sm font-mono text-slate-400 font-bold">No commands matched your query.</p>
                    <p className="text-xs text-slate-500 mt-1">Try searching for other terms like &quot;welcome&quot;, &quot;add&quot;, or &quot;group&quot;.</p>
                  </div>
                )}
              </motion.div>
            )}

          </AnimatePresence>
        </main>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-slate-500">
          <div>
            &copy; 2026 <span className="text-slate-300 font-semibold">{BOT_METADATA.name}</span>. All Rights Reserved.
          </div>
          <div className="flex items-center gap-1">
            Made with <Heart size={12} className="text-rose-500 animate-pulse fill-rose-500" /> by{' '}
            <a 
              href={`https://wa.me/91${BOT_METADATA.contactNumber}`} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-slate-300 hover:text-cyan-400 font-semibold transition"
            >
              {BOT_METADATA.ownerName}
            </a>
          </div>
        </footer>

      </div>
    </div>
  );
}
