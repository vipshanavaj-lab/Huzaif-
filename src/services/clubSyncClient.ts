import {
  OPTIMUM_SONG_BPM,
  OPTIMUM_SONG_DURATION_SEC,
  OPTIMUM_SONG_TITLE,
} from '../data/optimumSong';
import { DanceMoveId } from '../types/game';

export interface PublicPlayerSnapshot {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  inClub: boolean;
  isDancing: boolean;
  danceStyle: DanceMoveId;
  outfitId: string;
  updatedAt: number;
}

export interface SharedClubMusicState {
  trackTitle: string;
  bpm: number;
  durationSec: number;
  isPlaying: boolean;
  startedAtMs: number;
  pausedPosSec: number;
  positionSec: number;
  dropBoostUntilMs: number;
  lastUpdatedBy: string;
}

export type DjControlAction = 'play' | 'pause' | 'toggle' | 'restart' | 'jump_drop' | 'sync_request';

const VALID_DANCE_MOVES = new Set<DanceMoveId>(['none', 'edm', 'freestyle', 'robot', 'hiphop', 'party']);

function normalizeDanceStyle(raw: unknown, isDancing: boolean): DanceMoveId {
  if (typeof raw === 'string' && VALID_DANCE_MOVES.has(raw as DanceMoveId)) {
    return raw as DanceMoveId;
  }
  return isDancing ? 'edm' : 'none';
}

class ClubSyncClient {
  public readonly localPlayerId: string;
  public readonly localPlayerName: string;

  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private serverOffsetMs = 0;
  private connected = false;
  private remotePlayers: PublicPlayerSnapshot[] = [];
  private musicState: SharedClubMusicState = {
    trackTitle: OPTIMUM_SONG_TITLE,
    bpm: OPTIMUM_SONG_BPM,
    durationSec: OPTIMUM_SONG_DURATION_SEC,
    isPlaying: true,
    startedAtMs: typeof Date !== 'undefined' ? Date.now() : 0,
    pausedPosSec: 0,
    positionSec: 0,
    dropBoostUntilMs: 0,
    lastUpdatedBy: 'Resident DJ',
  };

  private musicListeners = new Set<(state: SharedClubMusicState, syncedPosSec: number) => void>();
  private lastEmitMs = 0;
  private lastPublishedDance: DanceMoveId = 'none';

  constructor() {
    const randSuffix = Math.random().toString(36).slice(2, 7).toUpperCase();
    let storedId = '';
    try {
      storedId = window.sessionStorage.getItem('optimum_club_pid') || '';
      if (!storedId) {
        storedId = `opt_${randSuffix}_${Date.now().toString(36)}`;
        window.sessionStorage.setItem('optimum_club_pid', storedId);
      }
    } catch {
      storedId = `opt_${randSuffix}`;
    }
    this.localPlayerId = storedId;
    this.localPlayerName = `Agent-${randSuffix.slice(0, 4)}`;
  }

  public connect() {
    if (typeof window === 'undefined' || this.ws) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    try {
      const sock = new WebSocket(url);
      this.ws = sock;

      sock.onopen = () => {
        this.connected = true;
        this.reconnectAttempts = 0;
      };

      sock.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type?: string;
            serverNowMs?: number;
            music?: SharedClubMusicState;
            players?: PublicPlayerSnapshot[];
          };
          if (typeof msg.serverNowMs === 'number') {
            this.serverOffsetMs = msg.serverNowMs - Date.now();
          }
          if (msg.type === 'club:sync' && msg.music) {
            this.musicState = msg.music;
            const pos = this.getSyncedTrackPositionSec();
            this.musicListeners.forEach((cb) => cb(this.musicState, pos));
          }
          if (Array.isArray(msg.players)) {
            this.remotePlayers = msg.players
              .filter((p) => p.id !== this.localPlayerId)
              .map((p) => ({
                ...p,
                danceStyle: normalizeDanceStyle(p.danceStyle, Boolean(p.isDancing)),
              }));
          }
        } catch {
          // Ignore malformed message
        }
      };

      sock.onclose = () => {
        this.connected = false;
        this.ws = null;
        if (this.reconnectTimer === null) {
          const delay = Math.min(30000, 2500 * Math.pow(2, Math.min(4, this.reconnectAttempts)));
          this.reconnectAttempts += 1;
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.connect();
          }, delay);
        }
      };

      sock.onerror = () => {
        sock.close();
      };
    } catch {
      // Fallback to local clock when offline
    }
  }

  public disconnect() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public getMusicState(): SharedClubMusicState {
    return this.musicState;
  }

  public getSyncedTrackPositionSec(): number {
    if (!this.musicState.isPlaying) {
      return this.musicState.pausedPosSec;
    }
    const approxServerNow = Date.now() + this.serverOffsetMs;
    const elapsed = Math.max(0, (approxServerNow - this.musicState.startedAtMs) / 1000);
    return elapsed % this.musicState.durationSec;
  }

  public isDropBoostActive(): boolean {
    const approxServerNow = Date.now() + this.serverOffsetMs;
    return approxServerNow < this.musicState.dropBoostUntilMs;
  }

  public getRemotePlayers(): PublicPlayerSnapshot[] {
    return this.remotePlayers;
  }

  public getClubPublicCount(): number {
    return this.remotePlayers.filter((p) => p.inClub).length;
  }

  public onMusicSync(cb: (state: SharedClubMusicState, syncedPosSec: number) => void): () => void {
    this.musicListeners.add(cb);
    return () => this.musicListeners.delete(cb);
  }

  public sendDjControl(action: DjControlAction) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'club:control',
          action,
          actor: this.localPlayerName,
        })
      );
    } else {
      // Offline single-player local fallback
      const now = Date.now();
      if (action === 'pause' || (action === 'toggle' && this.musicState.isPlaying)) {
        this.musicState.pausedPosSec = this.getSyncedTrackPositionSec();
        this.musicState.isPlaying = false;
      } else if (action === 'play' || (action === 'toggle' && !this.musicState.isPlaying)) {
        this.musicState.startedAtMs = now - this.musicState.pausedPosSec * 1000;
        this.musicState.isPlaying = true;
      } else if (action === 'restart') {
        this.musicState.pausedPosSec = 0;
        this.musicState.startedAtMs = now;
        this.musicState.isPlaying = true;
      } else if (action === 'jump_drop') {
        const dropSec = (32 * 4 * 60) / OPTIMUM_SONG_BPM;
        this.musicState.pausedPosSec = dropSec;
        this.musicState.startedAtMs = now - dropSec * 1000;
        this.musicState.isPlaying = true;
        this.musicState.dropBoostUntilMs = now + 12000;
      }
      const pos = this.getSyncedTrackPositionSec();
      this.musicListeners.forEach((cb) => cb(this.musicState, pos));
    }
  }

  public publishLocalPlayer(
    state: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      inClub: boolean;
      isDancing: boolean;
      danceStyle: DanceMoveId;
      outfitId: string;
    },
    force = false
  ) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    const danceChanged = state.danceStyle !== this.lastPublishedDance;
    if (!force && !danceChanged && now - this.lastEmitMs < 110) return;
    this.lastEmitMs = now;
    this.lastPublishedDance = state.danceStyle;
    this.ws.send(
      JSON.stringify({
        type: 'player:update',
        id: this.localPlayerId,
        name: this.localPlayerName,
        ...state,
      })
    );
  }
}

export const clubSyncClient = new ClubSyncClient();
