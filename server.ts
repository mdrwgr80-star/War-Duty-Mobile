import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  GameMode,
  MapId,
  OperatorId,
  OperatorSkinId,
  PlayerStance,
  RoomPlayerInfo,
  RoomState,
  RoomSummary,
  TeamId,
  WeatherType,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_MODES = new Set<GameMode>(['tdm', 'practice', 'br', 'multiplayer']);
const VALID_MAPS = new Set<MapId>(['outpost', 'metro', 'bastion', 'quarry']);
const VALID_WEATHER = new Set<WeatherType>(['clear', 'overcast', 'storm']);
const VALID_TEAMS = new Set<TeamId>(['alpha', 'bravo']);
const VALID_OPS = new Set<OperatorId>(['ghostline', 'valkyrie', 'bulwark', 'kestrel']);
const VALID_OP_SKINS = new Set<OperatorSkinId>(['standard', 'sandstorm', 'frost', 'obsidian']);
const VALID_STANCES = new Set<PlayerStance>(['stand', 'sprint', 'crouch', 'slide', 'air']);

const WEAPON_DAMAGE_CAP: Record<string, { maxDmg: number; minIntervalMs: number }> = {
  vx47: { maxDmg: 52, minIntervalMs: 75 },
  kestrel_m9: { maxDmg: 65, minIntervalMs: 95 },
  viper9: { maxDmg: 40, minIntervalMs: 55 },
  wasp_pdw: { maxDmg: 36, minIntervalMs: 50 },
  m12_breacher: { maxDmg: 145, minIntervalMs: 620 },
  ironclad_sg4: { maxDmg: 110, minIntervalMs: 260 },
};

const MAX_ROOMS = 100;

interface InternalPlayer extends RoomPlayerInfo {
  ws: WebSocket;
  lastShotAt: number;
  lastHitAt: number;
  hitsInWindow: number;
  respawnTimer: ReturnType<typeof setTimeout> | null;
}

interface InternalRoom {
  code: string;
  hostId: string;
  mode: GameMode;
  mapId: MapId;
  weather: WeatherType;
  fillBots: boolean;
  status: 'waiting' | 'active';
  alphaScore: number;
  bravoScore: number;
  players: Map<string, InternalPlayer>;
}

const rooms = new Map<string, InternalRoom>();
const clientRoom = new WeakMap<WebSocket, { roomCode: string; playerId: string }>();
const clientRate = new WeakMap<WebSocket, { windowStart: number; count: number }>();

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Striker';
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return cleaned.length >= 2 ? cleaned : 'Striker';
}

function sanitizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(4);
    for (let i = 0; i < 4; i++) {
      code += chars[bytes[i] % chars.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function clampCoord(v: unknown, min: number, max: number, fallback = 0): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function clampAvatar(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v)) return 0;
  return Math.max(0, Math.min(5, v));
}

function serializePlayer(p: InternalPlayer): RoomPlayerInfo {
  return {
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    team: p.team,
    operatorId: p.operatorId,
    operatorSkin: p.operatorSkin,
    weaponId: p.weaponId,
    ready: p.ready,
    kills: p.kills,
    deaths: p.deaths,
    score: p.score,
    health: p.health,
    alive: p.alive,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    pitch: p.pitch,
    stance: p.stance,
  };
}

function serializeRoom(room: InternalRoom): RoomState {
  return {
    code: room.code,
    hostId: room.hostId,
    mode: room.mode,
    mapId: room.mapId,
    weather: room.weather,
    fillBots: room.fillBots,
    status: room.status,
    alphaScore: room.alphaScore,
    bravoScore: room.bravoScore,
    players: Array.from(room.players.values()).map(serializePlayer),
  };
}

function listRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    const host = room.players.get(room.hostId);
    list.push({
      code: room.code,
      mode: room.mode,
      mapId: room.mapId,
      weather: room.weather,
      fillBots: room.fillBots,
      status: room.status,
      playerCount: room.players.size,
      maxPlayers: 10,
      hostName: host?.name ?? 'Host',
    });
  }
  return list;
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: InternalRoom, payload: unknown, excludeId?: string): void {
  const text = JSON.stringify(payload);
  for (const p of room.players.values()) {
    if (excludeId && p.id === excludeId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(text);
    }
  }
}

function pickBalancedTeam(room: InternalRoom, preferred?: unknown): TeamId {
  if (typeof preferred === 'string' && VALID_TEAMS.has(preferred as TeamId)) {
    return preferred as TeamId;
  }
  let alpha = 0;
  let bravo = 0;
  for (const p of room.players.values()) {
    if (p.team === 'alpha') alpha++;
    else bravo++;
  }
  return alpha <= bravo ? 'alpha' : 'bravo';
}

function leaveCurrentRoom(ws: WebSocket): void {
  const ref = clientRoom.get(ws);
  if (!ref) return;
  clientRoom.delete(ws);
  const room = rooms.get(ref.roomCode);
  if (!room) return;
  const player = room.players.get(ref.playerId);
  if (player?.respawnTimer) {
    clearTimeout(player.respawnTimer);
  }
  room.players.delete(ref.playerId);

  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === ref.playerId) {
    const next = room.players.keys().next().value;
    if (next) room.hostId = next;
  }
  broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
}

function checkRateLimit(ws: WebSocket): boolean {
  const now = Date.now();
  const state = clientRate.get(ws);
  if (!state || now - state.windowStart > 1000) {
    clientRate.set(ws, { windowStart: now, count: 1 });
    return true;
  }
  state.count += 1;
  return state.count <= 60;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: listRoomSummaries() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });

  wss.on('connection', (ws) => {
    const playerId = crypto.randomUUID();
    sendJson(ws, { type: 'welcome', playerId, rooms: listRoomSummaries() });

    ws.on('message', (raw) => {
      if (!checkRateLimit(ws)) return;
      let msg: Record<string, unknown>;
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object') return;
        msg = parsed as Record<string, unknown>;
      } catch {
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'rooms:list') {
        sendJson(ws, { type: 'rooms:list', rooms: listRoomSummaries() });
        return;
      }

      if (type === 'room:create' || type === 'room:join' || type === 'room:quickmatch') {
        leaveCurrentRoom(ws);
        let room: InternalRoom | undefined;

        if (type === 'room:join') {
          const code = sanitizeCode(msg.code);
          room = rooms.get(code);
          if (!room) {
            sendJson(ws, { type: 'error', message: `Room ${code || '(empty)'} was not found.` });
            return;
          }
          if (room.players.size >= 10) {
            sendJson(ws, { type: 'error', message: 'That room is full.' });
            return;
          }
        } else if (type === 'room:quickmatch') {
          for (const candidate of rooms.values()) {
            if (candidate.players.size < 10) {
              room = candidate;
              break;
            }
          }
        }

        if (!room) {
          if (rooms.size >= MAX_ROOMS) {
            sendJson(ws, { type: 'error', message: 'Server room limit reached. Try joining an active room.' });
            return;
          }
          const code = generateRoomCode();
          const mode: GameMode =
            typeof msg.mode === 'string' && VALID_MODES.has(msg.mode as GameMode)
              ? (msg.mode as GameMode)
              : 'multiplayer';
          const mapId: MapId =
            typeof msg.mapId === 'string' && VALID_MAPS.has(msg.mapId as MapId)
              ? (msg.mapId as MapId)
              : 'outpost';
          const weather: WeatherType =
            typeof msg.weather === 'string' && VALID_WEATHER.has(msg.weather as WeatherType)
              ? (msg.weather as WeatherType)
              : 'clear';
          room = {
            code,
            hostId: playerId,
            mode,
            mapId,
            weather,
            fillBots: msg.fillBots !== false,
            status: 'waiting',
            alphaScore: 0,
            bravoScore: 0,
            players: new Map(),
          };
          rooms.set(code, room);
        }

        const operatorId: OperatorId =
          typeof msg.operatorId === 'string' && VALID_OPS.has(msg.operatorId as OperatorId)
            ? (msg.operatorId as OperatorId)
            : 'ghostline';
        const operatorSkin: OperatorSkinId =
          typeof msg.operatorSkin === 'string' && VALID_OP_SKINS.has(msg.operatorSkin as OperatorSkinId)
            ? (msg.operatorSkin as OperatorSkinId)
            : 'standard';
        const weaponId =
          typeof msg.weaponId === 'string' && Object.prototype.hasOwnProperty.call(WEAPON_DAMAGE_CAP, msg.weaponId)
            ? msg.weaponId
            : 'vx47';

        const player: InternalPlayer = {
          id: playerId,
          ws,
          name: sanitizeName(msg.name),
          avatarId: clampAvatar(msg.avatarId),
          team: pickBalancedTeam(room, msg.team),
          operatorId,
          operatorSkin,
          weaponId,
          ready: true,
          kills: 0,
          deaths: 0,
          score: 0,
          health: 100,
          alive: true,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          pitch: 0,
          stance: 'stand',
          lastShotAt: 0,
          lastHitAt: 0,
          hitsInWindow: 0,
          respawnTimer: null,
        };

        room.players.set(playerId, player);
        clientRoom.set(ws, { roomCode: room.code, playerId });
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(ws);
        sendJson(ws, { type: 'room:left' });
        return;
      }

      const ref = clientRoom.get(ws);
      if (!ref) return;
      const room = rooms.get(ref.roomCode);
      const sender = room?.players.get(ref.playerId);
      if (!room || !sender) return;

      if (type === 'room:config' && room.hostId === sender.id) {
        if (typeof msg.mapId === 'string' && VALID_MAPS.has(msg.mapId as MapId)) {
          room.mapId = msg.mapId as MapId;
        }
        if (typeof msg.weather === 'string' && VALID_WEATHER.has(msg.weather as WeatherType)) {
          room.weather = msg.weather as WeatherType;
        }
        if (typeof msg.fillBots === 'boolean') {
          room.fillBots = msg.fillBots;
        }
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:team') {
        if (typeof msg.team === 'string' && VALID_TEAMS.has(msg.team as TeamId)) {
          sender.team = msg.team as TeamId;
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        }
        return;
      }

      if (type === 'room:start' && room.hostId === sender.id) {
        room.status = 'active';
        room.alphaScore = 0;
        room.bravoScore = 0;
        for (const p of room.players.values()) {
          if (p.respawnTimer) {
            clearTimeout(p.respawnTimer);
            p.respawnTimer = null;
          }
          p.kills = 0;
          p.deaths = 0;
          p.score = 0;
          p.health = 100;
          p.alive = true;
        }
        broadcastRoom(room, { type: 'room:started', room: serializeRoom(room) });
        return;
      }

      if (type === 'player:state') {
        sender.x = clampCoord(msg.x, -160, 160, sender.x);
        sender.y = clampCoord(msg.y, -5, 40, sender.y);
        sender.z = clampCoord(msg.z, -160, 160, sender.z);
        sender.yaw = clampCoord(msg.yaw, -10, 10, sender.yaw);
        sender.pitch = clampCoord(msg.pitch, -1.6, 1.6, sender.pitch);
        if (typeof msg.stance === 'string' && VALID_STANCES.has(msg.stance as PlayerStance)) {
          sender.stance = msg.stance as PlayerStance;
        }
        if (
          typeof msg.weaponId === 'string' &&
          Object.prototype.hasOwnProperty.call(WEAPON_DAMAGE_CAP, msg.weaponId)
        ) {
          sender.weaponId = msg.weaponId;
        }
        if (typeof msg.alive === 'boolean' && !sender.respawnTimer) {
          sender.alive = msg.alive;
        }
        broadcastRoom(
          room,
          {
            type: 'player:state',
            id: sender.id,
            x: sender.x,
            y: sender.y,
            z: sender.z,
            yaw: sender.yaw,
            pitch: sender.pitch,
            stance: sender.stance,
            weaponId: sender.weaponId,
            alive: sender.alive,
          },
          sender.id,
        );
        return;
      }

      if (type === 'player:fire') {
        const spec = WEAPON_DAMAGE_CAP[sender.weaponId] ?? WEAPON_DAMAGE_CAP.vx47;
        const now = Date.now();
        if (now - sender.lastShotAt < spec.minIntervalMs * 0.7) return;
        sender.lastShotAt = now;
        broadcastRoom(
          room,
          {
            type: 'player:fire',
            id: sender.id,
            ox: clampCoord(msg.ox, -160, 160, sender.x),
            oy: clampCoord(msg.oy, -5, 45, sender.y + 1.5),
            oz: clampCoord(msg.oz, -160, 160, sender.z),
            tx: clampCoord(msg.tx, -220, 220, sender.x),
            ty: clampCoord(msg.ty, -20, 80, sender.y + 1.5),
            tz: clampCoord(msg.tz, -220, 220, sender.z - 20),
          },
          sender.id,
        );
        return;
      }

      if (type === 'player:hit') {
        if (room.status !== 'active' || !sender.alive) return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const target = room.players.get(targetId);
        if (!target || !target.alive || target.id === sender.id) return;
        if (target.team === sender.team) return;

        const spec = WEAPON_DAMAGE_CAP[sender.weaponId] ?? WEAPON_DAMAGE_CAP.vx47;
        const now = Date.now();
        const isShotgun = sender.weaponId === 'm12_breacher' || sender.weaponId === 'ironclad_sg4';
        if (now - sender.lastHitAt >= Math.floor(spec.minIntervalMs * 0.65)) {
          sender.lastHitAt = now;
          sender.hitsInWindow = 1;
        } else if (isShotgun && sender.hitsInWindow < 3) {
          sender.hitsInWindow += 1;
        } else {
          return;
        }

        const headshot = Boolean(msg.headshot);
        const claimed = clampCoord(msg.damage, 1, spec.maxDmg, 20);
        const damage = Math.min(spec.maxDmg, Math.round(claimed));

        target.health = Math.max(0, target.health - damage);
        sendJson(target.ws, {
          type: 'player:damaged',
          amount: damage,
          fromId: sender.id,
          fromX: sender.x,
          fromZ: sender.z,
          health: target.health,
          headshot,
        });

        if (target.health <= 0) {
          target.alive = false;
          target.deaths += 1;
          sender.kills += 1;
          sender.score += headshot ? 150 : 100;
          if (sender.team === 'alpha') room.alphaScore += 1;
          else room.bravoScore += 1;

          broadcastRoom(room, {
            type: 'player:killed',
            killerId: sender.id,
            killerName: sender.name,
            killerTeam: sender.team,
            victimId: target.id,
            victimName: target.name,
            victimTeam: target.team,
            weaponId: sender.weaponId,
            headshot,
            alphaScore: room.alphaScore,
            bravoScore: room.bravoScore,
          });

          if (target.respawnTimer) clearTimeout(target.respawnTimer);
          const roomRef = room;
          target.respawnTimer = setTimeout(() => {
            target.respawnTimer = null;
            if (rooms.get(roomRef.code) !== roomRef || !roomRef.players.has(target.id)) return;
            target.health = 100;
            target.alive = true;
            sendJson(target.ws, { type: 'player:respawn' });
            broadcastRoom(roomRef, { type: 'room:state', room: serializeRoom(roomRef) });
          }, 3000);
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
    });

    ws.on('error', () => {
      leaveCurrentRoom(ws);
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (indexFile.startsWith(distDir + path.sep) && fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Vanguard Zero server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
