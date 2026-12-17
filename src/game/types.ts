export type WeaponCategory = 'rifle' | 'smg' | 'shotgun';
export type GameMode = 'tdm' | 'practice' | 'br' | 'multiplayer';
export type MapId = 'outpost' | 'metro' | 'bastion' | 'quarry';
export type WeatherType = 'clear' | 'overcast' | 'storm';
export type TeamId = 'alpha' | 'bravo';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type TouchControlsMode = 'auto' | 'on' | 'off';
export type AdsMode = 'hold' | 'toggle';
export type CurrencyType = 'credits' | 'gold';
export type WeaponSkinId =
  | 'matte'
  | 'desert_tan'
  | 'arctic'
  | 'woodland'
  | 'carbon_gold'
  | 'cobalt_alloy';
export type OperatorId = 'ghostline' | 'valkyrie' | 'bulwark' | 'kestrel';
export type OperatorSkinId = 'standard' | 'sandstorm' | 'frost' | 'obsidian';
export type LobbyCameraPreset = 'lobby' | 'operators' | 'loadout' | 'shop' | 'matchmaking' | 'zen';
export type ScreenState = 'loading' | 'lobby' | 'playing' | 'paused' | 'results';
export type LobbyPanel =
  | 'none'
  | 'operators'
  | 'loadout'
  | 'shop'
  | 'battlepass'
  | 'profile'
  | 'settings'
  | 'matchmaking';
export type PlayerStance = 'stand' | 'sprint' | 'crouch' | 'slide' | 'air';

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  description: string;
  damage: number;
  pellets: number;
  fireRateRpm: number;
  magSize: number;
  reserveAmmo: number;
  reloadTime: number;
  auto: boolean;
  spreadHip: number;
  spreadAds: number;
  recoilPitch: number;
  recoilYaw: number;
  range: number;
  moveSpeedMult: number;
  adsFov: number;
  stats: {
    damage: number;
    fireRate: number;
    accuracy: number;
    mobility: number;
    range: number;
  };
  price?: { currency: CurrencyType; amount: number };
}

export interface WeaponSkinDef {
  id: WeaponSkinId;
  name: string;
  rarity: 'Standard' | 'Tactical' | 'Rare' | 'Elite';
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  metalness: number;
  roughness: number;
  pattern: 'solid' | 'camo' | 'carbon' | 'brushed';
  price?: { currency: CurrencyType; amount: number };
}

export interface OperatorPalette {
  cloth: string;
  armor: string;
  helmet: string;
  accent: string;
  visor: string;
  boots: string;
  pack: string;
}

export interface OperatorSkinDef {
  id: OperatorSkinId;
  name: string;
  rarity: 'Standard' | 'Tactical' | 'Rare' | 'Elite';
  palette: OperatorPalette;
  price?: { currency: CurrencyType; amount: number };
}

export interface OperatorDef {
  id: OperatorId;
  name: string;
  role: string;
  bio: string;
  silhouette: 'recon' | 'assault' | 'heavy' | 'scout';
  defaultPalette: OperatorPalette;
  price?: { currency: CurrencyType; amount: number };
}

export interface MapDef {
  id: MapId;
  name: string;
  environment: string;
  sizeLabel: string;
  description: string;
  imageUrl: string;
  defaultWeather: WeatherType;
  accentGradient: string;
  recommendedModes: GameMode[];
}

export interface GameModeDef {
  id: GameMode;
  name: string;
  shortName: string;
  playersLabel: string;
  description: string;
  scoreLimit: number;
  timeLimitSec: number;
}

export interface ShopItem {
  id: string;
  kind: 'weapon' | 'weaponSkin' | 'operator' | 'operatorSkin';
  refId: string;
  title: string;
  subtitle: string;
  rarity: 'Standard' | 'Tactical' | 'Rare' | 'Elite';
  currency: CurrencyType;
  price: number;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchAccent: string;
}

export interface BattlePassReward {
  kind: 'credits' | 'gold' | 'weaponSkin' | 'operatorSkin';
  refId?: string;
  amount?: number;
  label: string;
  swatch: string;
}

export interface BattlePassTier {
  tier: number;
  xpRequired: number;
  free: BattlePassReward;
  premium: BattlePassReward;
}

export interface MatchHistoryEntry {
  id: string;
  mode: GameMode;
  mapId: MapId;
  outcome: 'Victory' | 'Defeat' | 'Draw' | 'Complete';
  kills: number;
  deaths: number;
  headshots: number;
  score: number;
  timestamp: number;
}

export interface PlayerSettings {
  sensitivity: number;
  adsSensitivity: number;
  fov: number;
  invertY: boolean;
  adsMode: AdsMode;
  graphics: GraphicsQuality;
  masterVolume: number;
  sfxVolume: number;
  muted: boolean;
  touchControls: TouchControlsMode;
}

export interface PlayerProfile {
  username: string;
  avatarId: number;
  xp: number;
  battlePassXp: number;
  battlePassPremium: boolean;
  claimedFreeTiers: number[];
  claimedPremiumTiers: number[];
  credits: number;
  gold: number;
  equippedOperator: OperatorId;
  equippedOperatorSkin: OperatorSkinId;
  loadout: [string, string, string];
  equippedWeaponSkins: Record<string, WeaponSkinId>;
  ownedWeapons: string[];
  ownedWeaponSkins: WeaponSkinId[];
  ownedOperators: OperatorId[];
  ownedOperatorSkins: OperatorSkinId[];
  stats: {
    matches: number;
    wins: number;
    kills: number;
    deaths: number;
    headshots: number;
    shotsFired: number;
    shotsHit: number;
    targetsHit: number;
  };
  history: MatchHistoryEntry[];
}

export interface MatchConfig {
  mode: GameMode;
  mapId: MapId;
  weather: WeatherType;
  team: TeamId;
  fillBots: boolean;
  roomCode?: string;
}

export interface KillFeedItem {
  id: number;
  killer: string;
  killerTeam: TeamId;
  victim: string;
  victimTeam: TeamId;
  weaponName: string;
  headshot: boolean;
  timeLeft: number;
}

export interface ScoreboardRow {
  id: string;
  name: string;
  avatarId: number;
  team: TeamId;
  isLocal: boolean;
  isBot: boolean;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  alive: boolean;
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  alive: boolean;
  respawnTimer: number;
  stance: PlayerStance;
  ads: boolean;
  weaponSlot: number;
  weaponId: string;
  weaponName: string;
  ammoInMag: number;
  ammoReserve: number;
  magSize: number;
  reloading: boolean;
  reloadProgress: number;
  crosshairSpread: number;
  hitmarker: 'none' | 'body' | 'head' | 'kill';
  hitmarkerAlpha: number;
  damageFlash: number;
  damageAngle: number;
  outsideZone: boolean;
  zoneRadius: number;
  aliveCount: number;
  totalCount: number;
  alphaScore: number;
  bravoScore: number;
  scoreLimit: number;
  timeRemaining: number;
  kills: number;
  deaths: number;
  streak: number;
  targetsHit: number;
  killToast: string | null;
  killToastSub: string | null;
  killFeed: KillFeedItem[];
  pointerLocked: boolean;
  scoreboard: ScoreboardRow[];
}

export interface MatchResult {
  mode: GameMode;
  mapId: MapId;
  outcome: 'Victory' | 'Defeat' | 'Draw' | 'Complete';
  alphaScore: number;
  bravoScore: number;
  placement?: number;
  totalPlayers?: number;
  kills: number;
  deaths: number;
  headshots: number;
  score: number;
  shotsFired: number;
  shotsHit: number;
  targetsHit: number;
  xpEarned: number;
  creditsEarned: number;
  goldEarned: number;
  scoreboard: ScoreboardRow[];
}

// Multiplayer server/client shared contracts
export interface RoomPlayerInfo {
  id: string;
  name: string;
  avatarId: number;
  team: TeamId;
  operatorId: OperatorId;
  operatorSkin: OperatorSkinId;
  weaponId: string;
  ready: boolean;
  kills: number;
  deaths: number;
  score: number;
  health: number;
  alive: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  stance: PlayerStance;
}

export interface RoomSummary {
  code: string;
  mode: GameMode;
  mapId: MapId;
  weather: WeatherType;
  fillBots: boolean;
  status: 'waiting' | 'active';
  playerCount: number;
  maxPlayers: number;
  hostName: string;
}

export interface RoomState {
  code: string;
  hostId: string;
  mode: GameMode;
  mapId: MapId;
  weather: WeatherType;
  fillBots: boolean;
  status: 'waiting' | 'active';
  alphaScore: number;
  bravoScore: number;
  players: RoomPlayerInfo[];
}

export type NetStatus = 'disconnected' | 'connecting' | 'connected';

export interface TouchInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward positive)
  sprint: boolean;
  fire: boolean;
  adsToggle: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  jumpQueued: boolean;
  crouchQueued: boolean;
  reloadQueued: boolean;
  swapSlot: number | null;
}
