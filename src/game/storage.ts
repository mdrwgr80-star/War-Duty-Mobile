import { DEFAULT_PROFILE, DEFAULT_SETTINGS, OPERATORS, OPERATOR_SKINS, WEAPONS, WEAPON_SKINS } from './catalog';
import type { OperatorId, OperatorSkinId, PlayerProfile, PlayerSettings, WeaponSkinId } from './types';

const PROFILE_KEY = 'vanguard_zero_profile_v1';
const SETTINGS_KEY = 'vanguard_zero_settings_v1';

export function sanitizeUsername(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return cleaned.length >= 2 ? cleaned : 'Striker';
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return structuredClone(DEFAULT_PROFILE);
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const validWeaponIds = new Set(WEAPONS.map((w) => w.id));
    const validWeaponSkins = new Set<string>(WEAPON_SKINS.map((s) => s.id));
    const validOps = new Set<string>(OPERATORS.map((o) => o.id));
    const validOpSkins = new Set<string>(OPERATOR_SKINS.map((s) => s.id));

    const ownedWeapons = Array.isArray(parsed.ownedWeapons)
      ? parsed.ownedWeapons.filter((id): id is string => typeof id === 'string' && validWeaponIds.has(id))
      : [...DEFAULT_PROFILE.ownedWeapons];
    if (!ownedWeapons.includes('vx47')) ownedWeapons.unshift('vx47');
    if (!ownedWeapons.includes('viper9')) ownedWeapons.push('viper9');
    if (!ownedWeapons.includes('m12_breacher')) ownedWeapons.push('m12_breacher');

    const ownedWeaponSkins = Array.isArray(parsed.ownedWeaponSkins)
      ? (parsed.ownedWeaponSkins.filter(
          (id): id is WeaponSkinId => typeof id === 'string' && validWeaponSkins.has(id),
        ))
      : [...DEFAULT_PROFILE.ownedWeaponSkins];
    if (!ownedWeaponSkins.includes('matte')) ownedWeaponSkins.unshift('matte');

    const ownedOperators = Array.isArray(parsed.ownedOperators)
      ? (parsed.ownedOperators.filter(
          (id): id is OperatorId => typeof id === 'string' && validOps.has(id),
        ))
      : [...DEFAULT_PROFILE.ownedOperators];
    if (!ownedOperators.includes('ghostline')) ownedOperators.unshift('ghostline');

    const ownedOperatorSkins = Array.isArray(parsed.ownedOperatorSkins)
      ? (parsed.ownedOperatorSkins.filter(
          (id): id is OperatorSkinId => typeof id === 'string' && validOpSkins.has(id),
        ))
      : [...DEFAULT_PROFILE.ownedOperatorSkins];
    if (!ownedOperatorSkins.includes('standard')) ownedOperatorSkins.unshift('standard');

    const rawLoadout = Array.isArray(parsed.loadout) ? parsed.loadout : DEFAULT_PROFILE.loadout;
    const loadout: [string, string, string] = [
      typeof rawLoadout[0] === 'string' && ownedWeapons.includes(rawLoadout[0]) ? rawLoadout[0] : 'vx47',
      typeof rawLoadout[1] === 'string' && ownedWeapons.includes(rawLoadout[1]) ? rawLoadout[1] : 'viper9',
      typeof rawLoadout[2] === 'string' && ownedWeapons.includes(rawLoadout[2]) ? rawLoadout[2] : 'm12_breacher',
    ];

    const equippedOperator: OperatorId =
      typeof parsed.equippedOperator === 'string' && ownedOperators.includes(parsed.equippedOperator as OperatorId)
        ? (parsed.equippedOperator as OperatorId)
        : 'ghostline';

    const equippedOperatorSkin: OperatorSkinId =
      typeof parsed.equippedOperatorSkin === 'string' &&
      ownedOperatorSkins.includes(parsed.equippedOperatorSkin as OperatorSkinId)
        ? (parsed.equippedOperatorSkin as OperatorSkinId)
        : 'standard';

    const equippedWeaponSkins: Record<string, WeaponSkinId> = { ...DEFAULT_PROFILE.equippedWeaponSkins };
    if (parsed.equippedWeaponSkins && typeof parsed.equippedWeaponSkins === 'object') {
      for (const [k, v] of Object.entries(parsed.equippedWeaponSkins)) {
        if (validWeaponIds.has(k) && typeof v === 'string' && ownedWeaponSkins.includes(v as WeaponSkinId)) {
          equippedWeaponSkins[k] = v as WeaponSkinId;
        }
      }
    }

    return {
      username: typeof parsed.username === 'string' ? sanitizeUsername(parsed.username) : DEFAULT_PROFILE.username,
      avatarId:
        typeof parsed.avatarId === 'number' && Number.isInteger(parsed.avatarId) && parsed.avatarId >= 0 && parsed.avatarId < 6
          ? parsed.avatarId
          : 0,
      xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, parsed.xp) : DEFAULT_PROFILE.xp,
      battlePassXp:
        typeof parsed.battlePassXp === 'number' && Number.isFinite(parsed.battlePassXp)
          ? Math.max(0, parsed.battlePassXp)
          : DEFAULT_PROFILE.battlePassXp,
      battlePassPremium: Boolean(parsed.battlePassPremium),
      claimedFreeTiers: Array.isArray(parsed.claimedFreeTiers)
        ? parsed.claimedFreeTiers.filter((n): n is number => typeof n === 'number' && Number.isInteger(n))
        : [],
      claimedPremiumTiers: Array.isArray(parsed.claimedPremiumTiers)
        ? parsed.claimedPremiumTiers.filter((n): n is number => typeof n === 'number' && Number.isInteger(n))
        : [],
      credits:
        typeof parsed.credits === 'number' && Number.isFinite(parsed.credits)
          ? Math.max(0, Math.floor(parsed.credits))
          : DEFAULT_PROFILE.credits,
      gold:
        typeof parsed.gold === 'number' && Number.isFinite(parsed.gold)
          ? Math.max(0, Math.floor(parsed.gold))
          : DEFAULT_PROFILE.gold,
      equippedOperator,
      equippedOperatorSkin,
      loadout,
      equippedWeaponSkins,
      ownedWeapons,
      ownedWeaponSkins,
      ownedOperators,
      ownedOperatorSkins,
      stats: {
        ...DEFAULT_PROFILE.stats,
        ...(parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : {}),
      },
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 12) : [],
    };
  } catch {
    return structuredClone(DEFAULT_PROFILE);
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSettings(): PlayerSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
    return {
      sensitivity: clampNum(parsed.sensitivity, 0.25, 3.0, DEFAULT_SETTINGS.sensitivity),
      adsSensitivity: clampNum(parsed.adsSensitivity, 0.2, 2.0, DEFAULT_SETTINGS.adsSensitivity),
      fov: clampNum(parsed.fov, 65, 95, DEFAULT_SETTINGS.fov),
      invertY: Boolean(parsed.invertY),
      adsMode: parsed.adsMode === 'toggle' ? 'toggle' : 'hold',
      graphics: parsed.graphics === 'low' || parsed.graphics === 'medium' || parsed.graphics === 'high' ? parsed.graphics : 'high',
      masterVolume: clampNum(parsed.masterVolume, 0, 1, DEFAULT_SETTINGS.masterVolume),
      sfxVolume: clampNum(parsed.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
      muted: Boolean(parsed.muted),
      touchControls:
        parsed.touchControls === 'on' || parsed.touchControls === 'off' || parsed.touchControls === 'auto'
          ? parsed.touchControls
          : 'auto',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: PlayerSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}
