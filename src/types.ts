export type PairingStatus = 'idle' | 'pairing' | 'connected' | 'failed';

export interface PairingResponse {
  success: boolean;
  clientId?: string;
  error?: string;
}

export interface PairingStatusResponse {
  status: PairingStatus;
  pairingCode: string | null;
  error: string | null;
  sessionId: string | null;
}

export interface BotConfig {
  name: string;
  ownerName: string;
  contactNumber: string;
  defaultPrefix: string;
  version: string;
  avatarUrl: string;
}
