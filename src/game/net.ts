import type {
  GameMode,
  MapId,
  NetStatus,
  OperatorId,
  OperatorSkinId,
  PlayerStance,
  RoomState,
  RoomSummary,
  TeamId,
  WeatherType,
} from './types';

export interface NetCallbacks {
  onStatus: (status: NetStatus, playerId: string | null) => void;
  onRoomsList: (rooms: RoomSummary[]) => void;
  onRoomState: (room: RoomState | null) => void;
  onRoomStarted: (room: RoomState) => void;
  onError: (message: string) => void;
  onRemoteState: (msg: {
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    stance: PlayerStance;
    weaponId: string;
    alive: boolean;
  }) => void;
  onRemoteFire: (msg: {
    id: string;
    ox: number;
    oy: number;
    oz: number;
    tx: number;
    ty: number;
    tz: number;
  }) => void;
  onDamaged: (msg: {
    amount: number;
    fromX: number;
    fromZ: number;
    health: number;
    headshot: boolean;
  }) => void;
  onKilled: (msg: {
    killerId: string;
    killerName: string;
    killerTeam: TeamId;
    victimId: string;
    victimName: string;
    victimTeam: TeamId;
    weaponId: string;
    headshot: boolean;
    alphaScore: number;
    bravoScore: number;
  }) => void;
  onRespawn: () => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: NetCallbacks;
  private reconnectTimer: number | null = null;
  private reconnectDelay = 1200;
  private closedManually = false;
  public playerId: string | null = null;
  public status: NetStatus = 'disconnected';
  public currentRoom: RoomState | null = null;

  constructor(callbacks: NetCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(): void {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.closedManually = false;
    this.status = 'connecting';
    this.callbacks.onStatus('connecting', this.playerId);

    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.reconnectDelay = 1200;
        this.status = 'connected';
        this.callbacks.onStatus('connected', this.playerId);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          const type = String(msg.type ?? '');
          if (type === 'welcome') {
            this.playerId = typeof msg.playerId === 'string' ? msg.playerId : null;
            this.callbacks.onStatus('connected', this.playerId);
            if (Array.isArray(msg.rooms)) {
              this.callbacks.onRoomsList(msg.rooms as RoomSummary[]);
            }
          } else if (type === 'rooms:list' && Array.isArray(msg.rooms)) {
            this.callbacks.onRoomsList(msg.rooms as RoomSummary[]);
          } else if (type === 'room:state' && msg.room) {
            this.currentRoom = msg.room as RoomState;
            this.callbacks.onRoomState(this.currentRoom);
          } else if (type === 'room:started' && msg.room) {
            this.currentRoom = msg.room as RoomState;
            this.callbacks.onRoomStarted(this.currentRoom);
          } else if (type === 'room:left') {
            this.currentRoom = null;
            this.callbacks.onRoomState(null);
          } else if (type === 'error' && typeof msg.message === 'string') {
            this.callbacks.onError(msg.message);
          } else if (type === 'player:state') {
            this.callbacks.onRemoteState(msg as never);
          } else if (type === 'player:fire') {
            this.callbacks.onRemoteFire(msg as never);
          } else if (type === 'player:damaged') {
            this.callbacks.onDamaged(msg as never);
          } else if (type === 'player:killed') {
            this.callbacks.onKilled(msg as never);
          } else if (type === 'player:respawn') {
            this.callbacks.onRespawn();
          }
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onclose = () => {
        this.ws = null;
        this.status = 'disconnected';
        this.callbacks.onStatus('disconnected', this.playerId);
        if (!this.closedManually) {
          this.scheduleReconnect();
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      this.status = 'disconnected';
      this.callbacks.onStatus('disconnected', this.playerId);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelay = Math.min(8000, this.reconnectDelay * 1.5);
      this.connect();
    }, this.reconnectDelay);
  }

  private send(payload: unknown): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  public refreshRooms(): void {
    this.send({ type: 'rooms:list' });
  }

  public createRoom(opts: {
    name: string;
    avatarId: number;
    mode: GameMode;
    mapId: MapId;
    weather: WeatherType;
    team: TeamId;
    fillBots: boolean;
    operatorId: OperatorId;
    operatorSkin: OperatorSkinId;
    weaponId: string;
  }): boolean {
    return this.send({ type: 'room:create', ...opts });
  }

  public joinRoom(opts: {
    code: string;
    name: string;
    avatarId: number;
    team: TeamId;
    operatorId: OperatorId;
    operatorSkin: OperatorSkinId;
    weaponId: string;
  }): boolean {
    return this.send({ type: 'room:join', ...opts });
  }

  public quickMatch(opts: {
    name: string;
    avatarId: number;
    mapId: MapId;
    weather: WeatherType;
    fillBots: boolean;
    operatorId: OperatorId;
    operatorSkin: OperatorSkinId;
    weaponId: string;
  }): boolean {
    return this.send({ type: 'room:quickmatch', mode: 'multiplayer', ...opts });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
    this.currentRoom = null;
    this.callbacks.onRoomState(null);
  }

  public setTeam(team: TeamId): void {
    this.send({ type: 'room:team', team });
  }

  public updateConfig(cfg: { mapId?: MapId; weather?: WeatherType; fillBots?: boolean }): void {
    this.send({ type: 'room:config', ...cfg });
  }

  public startRoom(): void {
    this.send({ type: 'room:start' });
  }

  public sendState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    stance: PlayerStance;
    weaponId: string;
    alive: boolean;
  }): void {
    this.send({ type: 'player:state', ...state });
  }

  public sendFire(ox: number, oy: number, oz: number, tx: number, ty: number, tz: number): void {
    this.send({ type: 'player:fire', ox, oy, oz, tx, ty, tz });
  }

  public sendHit(targetId: string, damage: number, headshot: boolean): void {
    this.send({ type: 'player:hit', targetId, damage, headshot });
  }

  public dispose(): void {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
