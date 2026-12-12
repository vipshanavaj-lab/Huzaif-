import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';

const PORT = Number(process.env.PORT || 3000);
const TRACK_BPM = 126;
const TRACK_DURATION_SEC = (56 * 4 * 60) / TRACK_BPM; // 106.6667s

const VALID_DANCE_STYLES = new Set(['none', 'edm', 'freestyle', 'robot', 'hiphop', 'party']);

interface PublicPlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  inClub: boolean;
  isDancing: boolean;
  danceStyle: string;
  outfitId: string;
  updatedAt: number;
}

interface ClubMusicClock {
  trackTitle: string;
  bpm: number;
  durationSec: number;
  isPlaying: boolean;
  startedAtMs: number;
  pausedPosSec: number;
  dropBoostUntilMs: number;
  lastUpdatedBy: string;
}

const clubMusic: ClubMusicClock = {
  trackTitle: 'OPTIMUM — BEYOND THE NETWORK',
  bpm: TRACK_BPM,
  durationSec: TRACK_DURATION_SEC,
  isPlaying: true,
  startedAtMs: Date.now(),
  pausedPosSec: 0,
  dropBoostUntilMs: 0,
  lastUpdatedBy: 'Resident DJ',
};

function getCurrentTrackPosSec(): number {
  if (!clubMusic.isPlaying) {
    return clubMusic.pausedPosSec;
  }
  const elapsed = Math.max(0, (Date.now() - clubMusic.startedAtMs) / 1000);
  return elapsed % clubMusic.durationSec;
}

const players = new Map<string, PublicPlayerState>();
const socketPlayerIds = new Map<WebSocket, string>();

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      clubPlayers: Array.from(players.values()).filter((p) => p.inClub).length,
      totalPlayers: players.size,
      trackTitle: clubMusic.trackTitle,
      isPlaying: clubMusic.isPlaying,
      positionSec: getCurrentTrackPosSec(),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const broadcastJson = (payload: unknown) => {
    const data = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    }
  };

  const buildSyncPayload = () => ({
    type: 'club:sync',
    serverNowMs: Date.now(),
    music: {
      ...clubMusic,
      positionSec: getCurrentTrackPosSec(),
    },
    players: Array.from(players.values()),
  });

  wss.on('connection', (ws) => {
    ws.send(JSON.stringify(buildSyncPayload()));

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'player:update') {
        const id = typeof msg.id === 'string' ? msg.id.slice(0, 48) : '';
        if (!id) return;
        socketPlayerIds.set(ws, id);
        const rawStyle = typeof msg.danceStyle === 'string' ? msg.danceStyle : '';
        const danceStyle = VALID_DANCE_STYLES.has(rawStyle)
          ? rawStyle
          : Boolean(msg.isDancing)
          ? 'edm'
          : 'none';
        players.set(id, {
          id,
          name: typeof msg.name === 'string' ? msg.name.slice(0, 24) : 'Optimum Agent',
          x: Number(msg.x) || 0,
          y: Number(msg.y) || 0.2,
          z: Number(msg.z) || 0,
          yaw: Number(msg.yaw) || 0,
          inClub: Boolean(msg.inClub),
          isDancing: danceStyle !== 'none',
          danceStyle,
          outfitId: typeof msg.outfitId === 'string' ? msg.outfitId : 'classic',
          updatedAt: Date.now(),
        });
      } else if (type === 'club:control') {
        const action = msg.action;
        const actor = typeof msg.actor === 'string' ? msg.actor.slice(0, 24) : 'Guest DJ';
        const now = Date.now();
        const curPos = getCurrentTrackPosSec();

        if (action === 'pause' || (action === 'toggle' && clubMusic.isPlaying)) {
          clubMusic.pausedPosSec = curPos;
          clubMusic.isPlaying = false;
          clubMusic.lastUpdatedBy = actor;
        } else if (action === 'play' || (action === 'toggle' && !clubMusic.isPlaying)) {
          clubMusic.startedAtMs = now - clubMusic.pausedPosSec * 1000;
          clubMusic.isPlaying = true;
          clubMusic.lastUpdatedBy = actor;
        } else if (action === 'restart') {
          clubMusic.pausedPosSec = 0;
          clubMusic.startedAtMs = now;
          clubMusic.isPlaying = true;
          clubMusic.lastUpdatedBy = actor;
        } else if (action === 'jump_drop') {
          // Jump cleanly to Bar 32 EDM Drop (60.9524s) for festival hype!
          const dropSec = (32 * 4 * 60) / TRACK_BPM;
          clubMusic.pausedPosSec = dropSec;
          clubMusic.startedAtMs = now - dropSec * 1000;
          clubMusic.isPlaying = true;
          clubMusic.dropBoostUntilMs = now + 12000;
          clubMusic.lastUpdatedBy = actor;
        } else if (action === 'sync_request') {
          ws.send(JSON.stringify(buildSyncPayload()));
          return;
        }
        broadcastJson(buildSyncPayload());
      }
    });

    ws.on('close', () => {
      const pid = socketPlayerIds.get(ws);
      socketPlayerIds.delete(ws);
      if (pid) {
        players.delete(pid);
        broadcastJson({
          type: 'club:players',
          serverNowMs: Date.now(),
          players: Array.from(players.values()),
        });
      }
    });
  });

  // Periodic public player snapshot & stale cleanup (10 Hz when active)
  setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const [pid, state] of players.entries()) {
      if (now - state.updatedAt > 25000) {
        players.delete(pid);
        changed = true;
      }
    }
    if (wss.clients.size > 0 && (players.size > 0 || changed)) {
      broadcastJson({
        type: 'club:players',
        serverNowMs: now,
        players: Array.from(players.values()),
      });
    }
  }, 110);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`OPTIMUM WORLD server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
