import type {
  BattlePassTier,
  GameModeDef,
  MapDef,
  OperatorDef,
  OperatorPalette,
  OperatorSkinDef,
  PlayerProfile,
  PlayerSettings,
  ShopItem,
  WeaponDef,
  WeaponSkinDef,
} from './types';

export const ASSET_URLS = {
  loadingKeyArt: '/src/assets/images/loading_key_art_1797509006197.jpg',
  shopBundleBanner: '/src/assets/images/shop_bundle_banner_1797509008807.jpg',
  mapOutpost: '/src/assets/images/map_outpost_1797509007356.jpg',
  mapMetro: '/src/assets/images/map_metro_1797509006518.jpg',
  mapBastion: '/src/assets/images/map_bastion_1797509007816.jpg',
  mapQuarry: '/src/assets/images/map_quarry_1797509008227.jpg',
} as const;

export const WEAPONS: WeaponDef[] = [
  {
    id: 'vx47',
    name: 'VX-47 Carbine',
    category: 'rifle',
    description: 'Balanced modular assault rifle with steady recoil and crisp holographic optics.',
    damage: 28,
    pellets: 1,
    fireRateRpm: 650,
    magSize: 30,
    reserveAmmo: 150,
    reloadTime: 1.85,
    auto: true,
    spreadHip: 0.026,
    spreadAds: 0.0045,
    recoilPitch: 0.014,
    recoilYaw: 0.0045,
    range: 140,
    moveSpeedMult: 1.0,
    adsFov: 54,
    stats: { damage: 68, fireRate: 70, accuracy: 76, mobility: 72, range: 78 },
  },
  {
    id: 'kestrel_m9',
    name: 'Kestrel M9',
    category: 'rifle',
    description: 'Precision suppressed rifle engineered for high-impact mid-to-long engagements.',
    damage: 35,
    pellets: 1,
    fireRateRpm: 520,
    magSize: 28,
    reserveAmmo: 140,
    reloadTime: 2.0,
    auto: true,
    spreadHip: 0.03,
    spreadAds: 0.0025,
    recoilPitch: 0.017,
    recoilYaw: 0.003,
    range: 170,
    moveSpeedMult: 0.96,
    adsFov: 48,
    stats: { damage: 82, fireRate: 58, accuracy: 90, mobility: 66, range: 92 },
    price: { currency: 'credits', amount: 1400 },
  },
  {
    id: 'viper9',
    name: 'Viper-9 SMG',
    category: 'smg',
    description: 'Compact rapid-fire submachine gun with fast handling and agile strafe speed.',
    damage: 21,
    pellets: 1,
    fireRateRpm: 880,
    magSize: 36,
    reserveAmmo: 180,
    reloadTime: 1.5,
    auto: true,
    spreadHip: 0.022,
    spreadAds: 0.007,
    recoilPitch: 0.011,
    recoilYaw: 0.006,
    range: 95,
    moveSpeedMult: 1.08,
    adsFov: 58,
    stats: { damage: 52, fireRate: 90, accuracy: 66, mobility: 92, range: 52 },
  },
  {
    id: 'wasp_pdw',
    name: 'Wasp PDW',
    category: 'smg',
    description: 'High-capacity bullpup personal defense weapon built for relentless close flanks.',
    damage: 19,
    pellets: 1,
    fireRateRpm: 960,
    magSize: 42,
    reserveAmmo: 210,
    reloadTime: 1.65,
    auto: true,
    spreadHip: 0.025,
    spreadAds: 0.0085,
    recoilPitch: 0.01,
    recoilYaw: 0.0065,
    range: 88,
    moveSpeedMult: 1.1,
    adsFov: 60,
    stats: { damage: 48, fireRate: 96, accuracy: 62, mobility: 95, range: 46 },
    price: { currency: 'credits', amount: 1100 },
  },
  {
    id: 'm12_breacher',
    name: 'M12 Breacher',
    category: 'shotgun',
    description: 'Heavy pump-action tactical shotgun delivering an eight-pellet stopping blast.',
    damage: 18,
    pellets: 8,
    fireRateRpm: 78,
    magSize: 8,
    reserveAmmo: 48,
    reloadTime: 2.15,
    auto: false,
    spreadHip: 0.068,
    spreadAds: 0.042,
    recoilPitch: 0.055,
    recoilYaw: 0.012,
    range: 46,
    moveSpeedMult: 1.02,
    adsFov: 60,
    stats: { damage: 96, fireRate: 28, accuracy: 48, mobility: 80, range: 34 },
  },
  {
    id: 'ironclad_sg4',
    name: 'Ironclad SG-4',
    category: 'shotgun',
    description: 'Semi-automatic drum-fed combat shotgun built to clear fortified corridors.',
    damage: 14,
    pellets: 7,
    fireRateRpm: 190,
    magSize: 10,
    reserveAmmo: 50,
    reloadTime: 2.35,
    auto: true,
    spreadHip: 0.078,
    spreadAds: 0.05,
    recoilPitch: 0.042,
    recoilYaw: 0.014,
    range: 42,
    moveSpeedMult: 0.95,
    adsFov: 62,
    stats: { damage: 84, fireRate: 52, accuracy: 42, mobility: 68, range: 30 },
    price: { currency: 'gold', amount: 220 },
  },
];

export const WEAPON_SKINS: WeaponSkinDef[] = [
  {
    id: 'matte',
    name: 'Factory Matte',
    rarity: 'Standard',
    primaryHex: '#2f353d',
    secondaryHex: '#1b1f24',
    accentHex: '#59636e',
    metalness: 0.45,
    roughness: 0.58,
    pattern: 'solid',
  },
  {
    id: 'desert_tan',
    name: 'Desert Tan',
    rarity: 'Tactical',
    primaryHex: '#a9916d',
    secondaryHex: '#4f4638',
    accentHex: '#7d6a4e',
    metalness: 0.2,
    roughness: 0.68,
    pattern: 'camo',
  },
  {
    id: 'woodland',
    name: 'Woodland',
    rarity: 'Tactical',
    primaryHex: '#4b5a42',
    secondaryHex: '#2d3326',
    accentHex: '#6c5a44',
    metalness: 0.18,
    roughness: 0.72,
    pattern: 'camo',
    price: { currency: 'credits', amount: 650 },
  },
  {
    id: 'arctic',
    name: 'Arctic Camo',
    rarity: 'Rare',
    primaryHex: '#cdd5dc',
    secondaryHex: '#586470',
    accentHex: '#8d9aa6',
    metalness: 0.25,
    roughness: 0.56,
    pattern: 'camo',
    price: { currency: 'credits', amount: 850 },
  },
  {
    id: 'cobalt_alloy',
    name: 'Cobalt Alloy',
    rarity: 'Rare',
    primaryHex: '#2c4c74',
    secondaryHex: '#1a2430',
    accentHex: '#7aa2d4',
    metalness: 0.72,
    roughness: 0.34,
    pattern: 'brushed',
    price: { currency: 'credits', amount: 1200 },
  },
  {
    id: 'carbon_gold',
    name: 'Carbon Gold',
    rarity: 'Elite',
    primaryHex: '#1c2026',
    secondaryHex: '#121519',
    accentHex: '#e0a238',
    metalness: 0.85,
    roughness: 0.26,
    pattern: 'carbon',
    price: { currency: 'gold', amount: 260 },
  },
];

export const OPERATORS: OperatorDef[] = [
  {
    id: 'ghostline',
    name: 'Ghostline',
    role: 'Recon',
    bio: 'Equipped with dual-tube night optics and a low-profile composite plate carrier for rapid flanking.',
    silhouette: 'recon',
    defaultPalette: {
      cloth: '#333b44',
      armor: '#23282e',
      helmet: '#282f37',
      accent: '#d99a32',
      visor: '#e8a234',
      boots: '#1b1e22',
      pack: '#2a3038',
    },
  },
  {
    id: 'valkyrie',
    name: 'Valkyrie',
    role: 'Assault',
    bio: 'Frontline squad lead wearing arid ballistic armor, modular chest rig, and active tactical comms.',
    silhouette: 'assault',
    defaultPalette: {
      cloth: '#6c6252',
      armor: '#4a4337',
      helmet: '#5a5244',
      accent: '#4a90d9',
      visor: '#58a6ff',
      boots: '#2a2620',
      pack: '#4f483b',
    },
  },
  {
    id: 'bulwark',
    name: 'Bulwark',
    role: 'Breacher',
    bio: 'Heavy entry specialist outfitted with reinforced shoulder pauldrons and an armored blast collar.',
    silhouette: 'heavy',
    defaultPalette: {
      cloth: '#42474e',
      armor: '#2e333a',
      helmet: '#3a4048',
      accent: '#d44c44',
      visor: '#e05248',
      boots: '#1c1f24',
      pack: '#30353c',
    },
    price: { currency: 'credits', amount: 1500 },
  },
  {
    id: 'kestrel',
    name: 'Kestrel',
    role: 'Scout',
    bio: 'High-altitude marksman wearing insulated alpine gear, storm hood collar, and a monocular rangefinder.',
    silhouette: 'scout',
    defaultPalette: {
      cloth: '#4a5c53',
      armor: '#2f3c36',
      helmet: '#3a4a42',
      accent: '#4fb886',
      visor: '#58d197',
      boots: '#1d2421',
      pack: '#36453e',
    },
    price: { currency: 'gold', amount: 240 },
  },
];

export const OPERATOR_SKINS: OperatorSkinDef[] = [
  {
    id: 'standard',
    name: 'Standard Issue',
    rarity: 'Standard',
    palette: {
      cloth: '#333b44',
      armor: '#23282e',
      helmet: '#282f37',
      accent: '#d99a32',
      visor: '#e8a234',
      boots: '#1b1e22',
      pack: '#2a3038',
    },
  },
  {
    id: 'sandstorm',
    name: 'Sandstorm',
    rarity: 'Tactical',
    palette: {
      cloth: '#8f7d61',
      armor: '#5d513e',
      helmet: '#75664e',
      accent: '#e0a238',
      visor: '#f0b248',
      boots: '#342e24',
      pack: '#635642',
    },
    price: { currency: 'credits', amount: 800 },
  },
  {
    id: 'frost',
    name: 'Frostline',
    rarity: 'Rare',
    palette: {
      cloth: '#b8c3cc',
      armor: '#54616e',
      helmet: '#8a98a6',
      accent: '#4a9ce6',
      visor: '#6ab8ff',
      boots: '#2d353d',
      pack: '#5f6d7a',
    },
    price: { currency: 'credits', amount: 1100 },
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    rarity: 'Elite',
    palette: {
      cloth: '#1d2126',
      armor: '#13161a',
      helmet: '#181c21',
      accent: '#eab044',
      visor: '#f4b942',
      boots: '#101215',
      pack: '#161a1f',
    },
    price: { currency: 'gold', amount: 220 },
  },
];

export const MAPS: MapDef[] = [
  {
    id: 'outpost',
    name: 'Outpost Ridge',
    environment: 'Military Base',
    sizeLabel: 'Medium · 90m',
    description: 'Sunlit highland training compound with shipping containers, a walkable radar tower, and a live firing range.',
    imageUrl: ASSET_URLS.mapOutpost,
    defaultWeather: 'clear',
    accentGradient: 'from-[#5a452d] via-[#342a20] to-[#14171c]',
    recommendedModes: ['tdm', 'practice', 'multiplayer'],
  },
  {
    id: 'metro',
    name: 'Metro Sector',
    environment: 'Modern City',
    sizeLabel: 'Medium · 100m',
    description: 'Coastal city avenue intersection framed by mid-rise glass towers, crosswalks, and armored cover vehicles.',
    imageUrl: ASSET_URLS.mapMetro,
    defaultWeather: 'clear',
    accentGradient: 'from-[#354c61] via-[#222c36] to-[#14171c]',
    recommendedModes: ['tdm', 'multiplayer'],
  },
  {
    id: 'bastion',
    name: 'Alpine Bastion',
    environment: 'Mountains',
    sizeLabel: 'Medium · 100m',
    description: 'Snow-dusted abandoned radar outpost surrounded by dense pine ridges and cool valley fog.',
    imageUrl: ASSET_URLS.mapBastion,
    defaultWeather: 'overcast',
    accentGradient: 'from-[#445666] via-[#26313a] to-[#14171c]',
    recommendedModes: ['tdm', 'practice', 'multiplayer'],
  },
  {
    id: 'quarry',
    name: 'Desert Quarry',
    environment: 'Abandoned Base',
    sizeLabel: 'Large · 140m',
    description: 'Expansive arid canyon industrial site with rusted fuel silos, warehouse shells, and wide flank lanes.',
    imageUrl: ASSET_URLS.mapQuarry,
    defaultWeather: 'storm',
    accentGradient: 'from-[#6b4d2c] via-[#382919] to-[#14171c]',
    recommendedModes: ['br', 'tdm', 'multiplayer'],
  },
];

export const GAME_MODES: GameModeDef[] = [
  {
    id: 'tdm',
    name: 'Team Deathmatch',
    shortName: 'TDM 5v5',
    playersLabel: '5v5 · AI Squads',
    description: 'Coordinate with four allies against five rival bots. First squad to 25 eliminations takes the win.',
    scoreLimit: 25,
    timeLimitSec: 180,
  },
  {
    id: 'practice',
    name: 'Practice Mode',
    shortName: 'Practice',
    playersLabel: 'Solo vs Bots',
    description: 'Sharpen your movement and aim against respawning AI bots and reactive steel range targets.',
    scoreLimit: 0,
    timeLimitSec: 0,
  },
  {
    id: 'br',
    name: 'Battle Royale',
    shortName: 'Battle Royale',
    playersLabel: '12 Solo',
    description: 'Outlast eleven opponents as the tactical safe zone closes in. Collect medkits to stay in the fight.',
    scoreLimit: 12,
    timeLimitSec: 300,
  },
  {
    id: 'multiplayer',
    name: 'Online Multiplayer',
    shortName: 'Multiplayer',
    playersLabel: 'Live Rooms',
    description: 'Create or join a live server room, choose your squad, and fight real players with optional AI backfill.',
    scoreLimit: 25,
    timeLimitSec: 210,
  },
];

export const FEATURED_BUNDLE = {
  id: 'bundle_vanguard_gold',
  title: 'Gilded Vanguard Bundle',
  subtitle: 'Carbon Gold Weapon Skin · Obsidian Operator Skin · Kestrel M9',
  priceGold: 420,
  originalGold: 620,
  imageUrl: ASSET_URLS.shopBundleBanner,
};

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'shop_kestrel_m9',
    kind: 'weapon',
    refId: 'kestrel_m9',
    title: 'Kestrel M9',
    subtitle: 'Precision Suppressed Rifle',
    rarity: 'Rare',
    currency: 'credits',
    price: 1400,
    swatchPrimary: '#363d46',
    swatchSecondary: '#1f242a',
    swatchAccent: '#8d99a6',
  },
  {
    id: 'shop_wasp_pdw',
    kind: 'weapon',
    refId: 'wasp_pdw',
    title: 'Wasp PDW',
    subtitle: 'High-Capacity Bullpup SMG',
    rarity: 'Tactical',
    currency: 'credits',
    price: 1100,
    swatchPrimary: '#3a414a',
    swatchSecondary: '#1e2329',
    swatchAccent: '#5f6b78',
  },
  {
    id: 'shop_ironclad_sg4',
    kind: 'weapon',
    refId: 'ironclad_sg4',
    title: 'Ironclad SG-4',
    subtitle: 'Drum-Fed Combat Shotgun',
    rarity: 'Elite',
    currency: 'gold',
    price: 220,
    swatchPrimary: '#2c3138',
    swatchSecondary: '#16191e',
    swatchAccent: '#d44c44',
  },
  {
    id: 'shop_skin_woodland',
    kind: 'weaponSkin',
    refId: 'woodland',
    title: 'Woodland',
    subtitle: 'Universal Weapon Finish',
    rarity: 'Tactical',
    currency: 'credits',
    price: 650,
    swatchPrimary: '#4b5a42',
    swatchSecondary: '#2d3326',
    swatchAccent: '#6c5a44',
  },
  {
    id: 'shop_skin_arctic',
    kind: 'weaponSkin',
    refId: 'arctic',
    title: 'Arctic Camo',
    subtitle: 'Universal Weapon Finish',
    rarity: 'Rare',
    currency: 'credits',
    price: 850,
    swatchPrimary: '#cdd5dc',
    swatchSecondary: '#586470',
    swatchAccent: '#8d9aa6',
  },
  {
    id: 'shop_skin_cobalt',
    kind: 'weaponSkin',
    refId: 'cobalt_alloy',
    title: 'Cobalt Alloy',
    subtitle: 'Brushed Metallic Weapon Finish',
    rarity: 'Rare',
    currency: 'credits',
    price: 1200,
    swatchPrimary: '#2c4c74',
    swatchSecondary: '#1a2430',
    swatchAccent: '#7aa2d4',
  },
  {
    id: 'shop_skin_carbon_gold',
    kind: 'weaponSkin',
    refId: 'carbon_gold',
    title: 'Carbon Gold',
    subtitle: 'Elite Carbon & Gold Finish',
    rarity: 'Elite',
    currency: 'gold',
    price: 260,
    swatchPrimary: '#1c2026',
    swatchSecondary: '#121519',
    swatchAccent: '#e0a238',
  },
  {
    id: 'shop_op_bulwark',
    kind: 'operator',
    refId: 'bulwark',
    title: 'Bulwark',
    subtitle: 'Heavy Breacher Operator',
    rarity: 'Rare',
    currency: 'credits',
    price: 1500,
    swatchPrimary: '#42474e',
    swatchSecondary: '#2e333a',
    swatchAccent: '#d44c44',
  },
  {
    id: 'shop_op_kestrel',
    kind: 'operator',
    refId: 'kestrel',
    title: 'Kestrel',
    subtitle: 'Alpine Scout Operator',
    rarity: 'Elite',
    currency: 'gold',
    price: 240,
    swatchPrimary: '#4a5c53',
    swatchSecondary: '#2f3c36',
    swatchAccent: '#4fb886',
  },
  {
    id: 'shop_opskin_sandstorm',
    kind: 'operatorSkin',
    refId: 'sandstorm',
    title: 'Sandstorm',
    subtitle: 'Arid Tactical Outfit',
    rarity: 'Tactical',
    currency: 'credits',
    price: 800,
    swatchPrimary: '#8f7d61',
    swatchSecondary: '#5d513e',
    swatchAccent: '#e0a238',
  },
  {
    id: 'shop_opskin_frost',
    kind: 'operatorSkin',
    refId: 'frost',
    title: 'Frostline',
    subtitle: 'Winter Operations Outfit',
    rarity: 'Rare',
    currency: 'credits',
    price: 1100,
    swatchPrimary: '#b8c3cc',
    swatchSecondary: '#54616e',
    swatchAccent: '#4a9ce6',
  },
  {
    id: 'shop_opskin_obsidian',
    kind: 'operatorSkin',
    refId: 'obsidian',
    title: 'Obsidian',
    subtitle: 'Stealth Black & Amber Outfit',
    rarity: 'Elite',
    currency: 'gold',
    price: 220,
    swatchPrimary: '#1d2126',
    swatchSecondary: '#13161a',
    swatchAccent: '#eab044',
  },
];

export const BATTLE_PASS_PREMIUM_COST = 350;
export const BATTLE_PASS_XP_PER_TIER = 400;

export const BATTLE_PASS_TIERS: BattlePassTier[] = [
  {
    tier: 1,
    xpRequired: 0,
    free: { kind: 'credits', amount: 250, label: '250 Credits', swatch: '#5f7388' },
    premium: { kind: 'gold', amount: 60, label: '60 Gold', swatch: '#e0a238' },
  },
  {
    tier: 2,
    xpRequired: 400,
    free: { kind: 'credits', amount: 300, label: '300 Credits', swatch: '#5f7388' },
    premium: { kind: 'credits', amount: 500, label: '500 Credits', swatch: '#6d8299' },
  },
  {
    tier: 3,
    xpRequired: 800,
    free: { kind: 'weaponSkin', refId: 'woodland', label: 'Woodland Skin', swatch: '#4b5a42' },
    premium: { kind: 'gold', amount: 80, label: '80 Gold', swatch: '#e0a238' },
  },
  {
    tier: 4,
    xpRequired: 1200,
    free: { kind: 'credits', amount: 350, label: '350 Credits', swatch: '#5f7388' },
    premium: { kind: 'operatorSkin', refId: 'sandstorm', label: 'Sandstorm Outfit', swatch: '#8f7d61' },
  },
  {
    tier: 5,
    xpRequired: 1600,
    free: { kind: 'gold', amount: 50, label: '50 Gold', swatch: '#e0a238' },
    premium: { kind: 'credits', amount: 650, label: '650 Credits', swatch: '#6d8299' },
  },
  {
    tier: 6,
    xpRequired: 2000,
    free: { kind: 'credits', amount: 400, label: '400 Credits', swatch: '#5f7388' },
    premium: { kind: 'weaponSkin', refId: 'arctic', label: 'Arctic Camo', swatch: '#cdd5dc' },
  },
  {
    tier: 7,
    xpRequired: 2400,
    free: { kind: 'credits', amount: 450, label: '450 Credits', swatch: '#5f7388' },
    premium: { kind: 'gold', amount: 90, label: '90 Gold', swatch: '#e0a238' },
  },
  {
    tier: 8,
    xpRequired: 2800,
    free: { kind: 'gold', amount: 60, label: '60 Gold', swatch: '#e0a238' },
    premium: { kind: 'operatorSkin', refId: 'frost', label: 'Frostline Outfit', swatch: '#8a98a6' },
  },
  {
    tier: 9,
    xpRequired: 3200,
    free: { kind: 'credits', amount: 500, label: '500 Credits', swatch: '#5f7388' },
    premium: { kind: 'weaponSkin', refId: 'cobalt_alloy', label: 'Cobalt Alloy', swatch: '#2c4c74' },
  },
  {
    tier: 10,
    xpRequired: 3600,
    free: { kind: 'credits', amount: 600, label: '600 Credits', swatch: '#5f7388' },
    premium: { kind: 'gold', amount: 110, label: '110 Gold', swatch: '#e0a238' },
  },
  {
    tier: 11,
    xpRequired: 4000,
    free: { kind: 'gold', amount: 75, label: '75 Gold', swatch: '#e0a238' },
    premium: { kind: 'operatorSkin', refId: 'obsidian', label: 'Obsidian Outfit', swatch: '#2a3038' },
  },
  {
    tier: 12,
    xpRequired: 4400,
    free: { kind: 'credits', amount: 1000, label: '1,000 Credits', swatch: '#6d8299' },
    premium: { kind: 'weaponSkin', refId: 'carbon_gold', label: 'Carbon Gold', swatch: '#e0a238' },
  },
];

export const DEFAULT_SETTINGS: PlayerSettings = {
  sensitivity: 1.0,
  adsSensitivity: 0.6,
  fov: 75,
  invertY: false,
  adsMode: 'hold',
  graphics: 'high',
  masterVolume: 0.75,
  sfxVolume: 0.85,
  muted: false,
  touchControls: 'auto',
};

export const DEFAULT_PROFILE: PlayerProfile = {
  username: 'Striker',
  avatarId: 0,
  xp: 1450,
  battlePassXp: 920,
  battlePassPremium: false,
  claimedFreeTiers: [],
  claimedPremiumTiers: [],
  credits: 2400,
  gold: 480,
  equippedOperator: 'ghostline',
  equippedOperatorSkin: 'standard',
  loadout: ['vx47', 'viper9', 'm12_breacher'],
  equippedWeaponSkins: {
    vx47: 'matte',
    kestrel_m9: 'matte',
    viper9: 'desert_tan',
    wasp_pdw: 'matte',
    m12_breacher: 'matte',
    ironclad_sg4: 'matte',
  },
  ownedWeapons: ['vx47', 'viper9', 'm12_breacher'],
  ownedWeaponSkins: ['matte', 'desert_tan'],
  ownedOperators: ['ghostline', 'valkyrie'],
  ownedOperatorSkins: ['standard'],
  stats: {
    matches: 0,
    wins: 0,
    kills: 0,
    deaths: 0,
    headshots: 0,
    shotsFired: 0,
    shotsHit: 0,
    targetsHit: 0,
  },
  history: [],
};

export const BOT_CALLSIGNS = [
  'Atlas',
  'Maverick',
  'Rook',
  'Vanguard',
  'Nomad',
  'Specter',
  'Archer',
  'Talon',
  'Cobalt',
  'Falcon',
  'Warden',
  'Sable',
  'Orion',
  'Vector',
  'Raptor',
  'Cipher',
];

export function getWeapon(id: string): WeaponDef {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}

export function getWeaponSkin(id: string | undefined): WeaponSkinDef {
  return WEAPON_SKINS.find((s) => s.id === id) ?? WEAPON_SKINS[0];
}

export function getOperator(id: string): OperatorDef {
  return OPERATORS.find((o) => o.id === id) ?? OPERATORS[0];
}

export function getOperatorSkin(id: string | undefined): OperatorSkinDef {
  return OPERATOR_SKINS.find((s) => s.id === id) ?? OPERATOR_SKINS[0];
}

export function resolveOperatorPalette(operatorId: string, skinId: string): OperatorPalette {
  const op = getOperator(operatorId);
  if (skinId === 'standard') return op.defaultPalette;
  return getOperatorSkin(skinId).palette;
}

export function getMapDef(id: string): MapDef {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}

export function getModeDef(id: string): GameModeDef {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0];
}

export function getLevelInfo(xp: number): {
  level: number;
  currentXp: number;
  neededXp: number;
  progress: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const xpPerLevel = 500;
  const level = Math.floor(safeXp / xpPerLevel) + 1;
  const currentXp = safeXp % xpPerLevel;
  return {
    level,
    currentXp,
    neededXp: xpPerLevel,
    progress: currentXp / xpPerLevel,
  };
}

export function getBattlePassTier(bpXp: number): {
  tier: number;
  currentXp: number;
  neededXp: number;
  progress: number;
} {
  const safeXp = Math.max(0, Math.floor(bpXp));
  const maxTier = BATTLE_PASS_TIERS.length;
  const tier = Math.min(maxTier, Math.floor(safeXp / BATTLE_PASS_XP_PER_TIER) + 1);
  if (tier >= maxTier) {
    return { tier: maxTier, currentXp: BATTLE_PASS_XP_PER_TIER, neededXp: BATTLE_PASS_XP_PER_TIER, progress: 1 };
  }
  const currentXp = safeXp % BATTLE_PASS_XP_PER_TIER;
  return {
    tier,
    currentXp,
    neededXp: BATTLE_PASS_XP_PER_TIER,
    progress: currentXp / BATTLE_PASS_XP_PER_TIER,
  };
}
