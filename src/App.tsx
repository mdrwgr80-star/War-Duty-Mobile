import { useCallback, useEffect, useRef, useState } from 'react';
import { BattlePassModal } from './components/BattlePassModal';
import { GameHud } from './components/GameHud';
import { LoadingScreen } from './components/LoadingScreen';
import { LoadoutDrawer } from './components/LoadoutDrawer';
import { LobbyOverlay } from './components/LobbyOverlay';
import { MatchmakingModal } from './components/MatchmakingModal';
import { OperatorsDrawer } from './components/OperatorsDrawer';
import { ProfileModal } from './components/ProfileModal';
import { ScoreboardModal } from './components/ScoreboardModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import {
  BATTLE_PASS_PREMIUM_COST,
  BATTLE_PASS_TIERS,
  FEATURED_BUNDLE,
  getBattlePassTier,
  getLevelInfo,
} from './game/catalog';
import { GameEngine } from './game/engine';
import { MultiplayerClient } from './game/net';
import { loadProfile, loadSettings, saveProfile, saveSettings } from './game/storage';
import type {
  HudSnapshot,
  LobbyCameraPreset,
  LobbyPanel,
  MatchConfig,
  MatchResult,
  NetStatus,
  OperatorId,
  OperatorSkinId,
  PlayerProfile,
  PlayerSettings,
  RoomState,
  RoomSummary,
  ScreenState,
  ShopItem,
  TeamId,
  WeaponSkinId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  maxHealth: 100,
  armor: 0,
  maxArmor: 50,
  alive: true,
  respawnTimer: 0,
  stance: 'stand',
  ads: false,
  weaponSlot: 0,
  weaponId: 'vx47',
  weaponName: 'VX-47 Carbine',
  ammoInMag: 30,
  ammoReserve: 150,
  magSize: 30,
  reloading: false,
  reloadProgress: 0,
  crosshairSpread: 10,
  hitmarker: 'none',
  hitmarkerAlpha: 0,
  damageFlash: 0,
  damageAngle: 0,
  outsideZone: false,
  zoneRadius: 90,
  aliveCount: 1,
  totalCount: 1,
  alphaScore: 0,
  bravoScore: 0,
  scoreLimit: 25,
  timeRemaining: 180,
  kills: 0,
  deaths: 0,
  streak: 0,
  targetsHit: 0,
  killToast: null,
  killToastSub: null,
  killFeed: [],
  pointerLocked: false,
  scoreboard: [],
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const netRef = useRef<MultiplayerClient | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [settings, setSettings] = useState<PlayerSettings>(() => loadSettings());
  const [screen, setScreen] = useState<ScreenState>('loading');
  const [loadProgress, setLoadProgress] = useState(18);
  const [activePanel, setActivePanel] = useState<LobbyPanel>('none');
  const [hudHidden, setHudHidden] = useState(false);
  const [loadoutSlot, setLoadoutSlot] = useState(0);
  const [matchConfig, setMatchConfig] = useState<MatchConfig>({
    mode: 'tdm',
    mapId: 'outpost',
    weather: 'clear',
    team: 'alpha',
    fillBots: true,
  });

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [showTabScoreboard, setShowTabScoreboard] = useState(false);
  const [pauseSettingsOpen, setPauseSettingsOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchDevice());

  // Multiplayer room state
  const [netStatus, setNetStatus] = useState<NetStatus>('disconnected');
  const [localNetId, setLocalNetId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomState | null>(null);
  const [netError, setNetError] = useState<string | null>(null);

  const profileRef = useRef(profile);
  const matchConfigRef = useRef(matchConfig);
  const activeRoomRef = useRef(activeRoom);
  const screenRef = useRef(screen);
  const activePanelRef = useRef(activePanel);
  const loadoutSlotRef = useRef(loadoutSlot);

  profileRef.current = profile;
  matchConfigRef.current = matchConfig;
  activeRoomRef.current = activeRoom;
  screenRef.current = screen;
  activePanelRef.current = activePanel;
  loadoutSlotRef.current = loadoutSlot;

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2400);
  }, []);

  const updateProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      saveProfile(next);
      engineRef.current?.syncLobbyCharacter(next, loadoutSlotRef.current);
      return next;
    });
  }, []);

  const handleBindMinimap = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const updateSettings = useCallback((next: PlayerSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const launchMatch = useCallback((cfg: MatchConfig, room?: RoomState | null) => {
    setMatchConfig(cfg);
    setMatchResult(null);
    setActivePanel('none');
    setPauseSettingsOpen(false);
    setShowTabScoreboard(false);
    setScreen('playing');
    engineRef.current?.startMatch(cfg, profileRef.current, room ?? activeRoomRef.current);
  }, []);

  const handleMatchEnd = useCallback(
    (result: MatchResult) => {
      setMatchResult(result);
      setShowTabScoreboard(false);
      setScreen('results');
      updateProfile((prev) => {
        const prevLevel = getLevelInfo(prev.xp).level;
        const nextXp = prev.xp + result.xpEarned;
        const nextLevel = getLevelInfo(nextXp).level;
        const levelBonusGold = Math.max(0, nextLevel - prevLevel) * 20;
        const entry = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          mode: result.mode,
          mapId: result.mapId,
          outcome: result.outcome,
          kills: result.kills,
          deaths: result.deaths,
          headshots: result.headshots,
          score: result.score,
          timestamp: Date.now(),
        };
        return {
          ...prev,
          xp: nextXp,
          battlePassXp: prev.battlePassXp + Math.round(result.xpEarned * 0.9),
          credits: prev.credits + result.creditsEarned,
          gold: prev.gold + result.goldEarned + levelBonusGold,
          stats: {
            matches: prev.stats.matches + 1,
            wins: prev.stats.wins + (result.outcome === 'Victory' ? 1 : 0),
            kills: prev.stats.kills + result.kills,
            deaths: prev.stats.deaths + result.deaths,
            headshots: prev.stats.headshots + result.headshots,
            shotsFired: prev.stats.shotsFired + result.shotsFired,
            shotsHit: prev.stats.shotsHit + result.shotsHit,
            targetsHit: prev.stats.targetsHit + result.targetsHit,
          },
          history: [entry, ...prev.history].slice(0, 12),
        };
      });
    },
    [updateProfile],
  );

  // Mount isolated WebGL engine & multiplayer client once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const net = new MultiplayerClient({
      onStatus: (status, id) => {
        setNetStatus(status);
        setLocalNetId(id);
        engineRef.current?.setLocalNetId(id);
      },
      onRoomsList: (list) => setRooms(list),
      onRoomState: (room) => {
        setActiveRoom(room);
        setNetError(null);
        if (room && screenRef.current === 'playing') {
          engineRef.current?.syncRemotePlayers(room);
        }
      },
      onRoomStarted: (room) => {
        setActiveRoom(room);
        const me = room.players.find((p) => p.id === net.playerId);
        launchMatch(
          {
            mode: 'multiplayer',
            mapId: room.mapId,
            weather: room.weather,
            team: me?.team ?? 'alpha',
            fillBots: room.fillBots,
            roomCode: room.code,
          },
          room,
        );
      },
      onError: (msg) => setNetError(msg),
      onRemoteState: (msg) => engineRef.current?.applyRemoteState(msg),
      onRemoteFire: (msg) => engineRef.current?.applyRemoteFire(msg),
      onDamaged: (msg) => engineRef.current?.applyRemoteDamaged(msg),
      onKilled: (msg) => engineRef.current?.applyRemoteKilled(msg),
      onRespawn: () => engineRef.current?.applyRemoteRespawn(),
    });
    netRef.current = net;
    net.connect();

    const engine = new GameEngine(mount, profileRef.current, settings, {
      onHudUpdate: (snap) => setHud(snap),
      onMatchEnd: handleMatchEnd,
      onPauseRequest: () => {
        if (screenRef.current === 'playing') {
          engine.setPaused(true);
          setScreen('paused');
        }
      },
      onContextLost: (lost) => setContextLost(lost),
      onNetSendState: (st) => net.sendState(st),
      onNetSendFire: (ox, oy, oz, tx, ty, tz) => net.sendFire(ox, oy, oz, tx, ty, tz),
      onNetSendHit: (targetId, dmg, hs) => net.sendHit(targetId, dmg, hs),
    });
    engineRef.current = engine;

    // Smooth staged loading transition so the live hangar is pre-rendered immediately
    const t1 = window.setTimeout(() => setLoadProgress(68), 160);
    const t2 = window.setTimeout(() => setLoadProgress(100), 380);
    const t3 = window.setTimeout(() => setScreen('lobby'), 620);

    const mq = window.matchMedia('(pointer: coarse)');
    const onMq = () => setIsTouchDevice(detectTouchDevice());
    mq.addEventListener?.('change', onMq);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      mq.removeEventListener?.('change', onMq);
      engine.dispose();
      net.dispose();
      engineRef.current = null;
      netRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync lobby camera preset & drag allowance
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || screen !== 'lobby') return;
    const preset: LobbyCameraPreset = hudHidden
      ? 'zen'
      : activePanel === 'operators'
        ? 'operators'
        : activePanel === 'loadout'
          ? 'loadout'
          : activePanel === 'shop'
            ? 'shop'
            : activePanel === 'matchmaking'
              ? 'matchmaking'
              : 'lobby';
    engine.setLobbyCameraPreset(preset);
    const modalOpen =
      activePanel === 'shop' ||
      activePanel === 'battlepass' ||
      activePanel === 'profile' ||
      activePanel === 'settings' ||
      activePanel === 'matchmaking';
    engine.setLobbyDragAllowed(!modalOpen);
    engine.syncLobbyCharacter(profile, activePanel === 'loadout' ? loadoutSlot : 0);
  }, [activePanel, hudHidden, loadoutSlot, profile, screen]);

  // Global keyboard shortcuts for lobby, pause, and Tab scoreboard
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (inInput) return;

      if (screenRef.current === 'lobby') {
        if (e.code === 'Escape' && activePanelRef.current !== 'none') {
          setActivePanel('none');
        } else if (e.code === 'KeyH' && activePanelRef.current === 'none') {
          setHudHidden((v) => !v);
        } else if ((e.code === 'Enter' || e.code === 'Space') && activePanelRef.current === 'none' && !e.repeat) {
          e.preventDefault();
          handleDeploy();
        }
      } else if (screenRef.current === 'playing') {
        if (e.code === 'Tab') {
          e.preventDefault();
          setShowTabScoreboard(true);
        }
      } else if (screenRef.current === 'paused') {
        if (e.code === 'Escape') {
          if (pauseSettingsOpen) {
            setPauseSettingsOpen(false);
          } else {
            engineRef.current?.setPaused(false);
            setScreen('playing');
          }
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        setShowTabScoreboard(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pauseSettingsOpen]);

  const clickSfx = (accent = false) => engineRef.current?.sound.playUiClick(accent);

  const handleSelectPanel = (panel: LobbyPanel) => {
    clickSfx();
    setHudHidden(false);
    setActivePanel((cur) => (cur === panel ? 'none' : panel));
    if (panel === 'matchmaking') {
      netRef.current?.refreshRooms();
    }
  };

  const handleDeploy = () => {
    clickSfx(true);
    const cfg = matchConfigRef.current;
    if (cfg.mode === 'multiplayer' && !activeRoomRef.current) {
      if (netRef.current?.status === 'connected') {
        setActivePanel('matchmaking');
        netRef.current.refreshRooms();
        return;
      }
    }
    launchMatch(cfg, activeRoomRef.current);
  };

  const handleReturnLobby = () => {
    clickSfx();
    engineRef.current?.returnToLobby();
    setMatchResult(null);
    setPauseSettingsOpen(false);
    setShowTabScoreboard(false);
    setScreen('lobby');
  };

  // Economy handlers
  const handleBuyItem = (item: ShopItem) => {
    const cur = profileRef.current;
    const alreadyOwned =
      (item.kind === 'weapon' && cur.ownedWeapons.includes(item.refId)) ||
      (item.kind === 'weaponSkin' && cur.ownedWeaponSkins.includes(item.refId as WeaponSkinId)) ||
      (item.kind === 'operator' && cur.ownedOperators.includes(item.refId as OperatorId)) ||
      (item.kind === 'operatorSkin' && cur.ownedOperatorSkins.includes(item.refId as OperatorSkinId));
    if (alreadyOwned) return;
    const bal = item.currency === 'gold' ? cur.gold : cur.credits;
    if (bal < item.price) {
      notify(item.currency === 'gold' ? 'Not enough Gold' : 'Not enough Credits');
      return;
    }
    clickSfx(true);
    updateProfile((prev) => {
      const prevBal = item.currency === 'gold' ? prev.gold : prev.credits;
      if (prevBal < item.price) return prev;
      const next = {
        ...prev,
        credits: item.currency === 'credits' ? prev.credits - item.price : prev.credits,
        gold: item.currency === 'gold' ? prev.gold - item.price : prev.gold,
        ownedWeapons: [...prev.ownedWeapons],
        ownedWeaponSkins: [...prev.ownedWeaponSkins],
        ownedOperators: [...prev.ownedOperators],
        ownedOperatorSkins: [...prev.ownedOperatorSkins],
      };
      if (item.kind === 'weapon') {
        if (next.ownedWeapons.includes(item.refId)) return prev;
        next.ownedWeapons.push(item.refId);
      } else if (item.kind === 'weaponSkin') {
        if (next.ownedWeaponSkins.includes(item.refId as WeaponSkinId)) return prev;
        next.ownedWeaponSkins.push(item.refId as WeaponSkinId);
      } else if (item.kind === 'operator') {
        if (next.ownedOperators.includes(item.refId as OperatorId)) return prev;
        next.ownedOperators.push(item.refId as OperatorId);
      } else if (item.kind === 'operatorSkin') {
        if (next.ownedOperatorSkins.includes(item.refId as OperatorSkinId)) return prev;
        next.ownedOperatorSkins.push(item.refId as OperatorSkinId);
      }
      return next;
    });
    notify(`Unlocked ${item.title}`);
  };

  const handleBuyBundle = () => {
    const cur = profileRef.current;
    const ownsAll =
      cur.ownedWeapons.includes('kestrel_m9') &&
      cur.ownedWeaponSkins.includes('carbon_gold') &&
      cur.ownedOperatorSkins.includes('obsidian');
    if (ownsAll) return;
    if (cur.gold < FEATURED_BUNDLE.priceGold) {
      notify('Not enough Gold');
      return;
    }
    clickSfx(true);
    updateProfile((prev) => {
      if (prev.gold < FEATURED_BUNDLE.priceGold) return prev;
      const ownedWeapons = prev.ownedWeapons.includes('kestrel_m9')
        ? prev.ownedWeapons
        : [...prev.ownedWeapons, 'kestrel_m9'];
      const ownedWeaponSkins = prev.ownedWeaponSkins.includes('carbon_gold')
        ? prev.ownedWeaponSkins
        : [...prev.ownedWeaponSkins, 'carbon_gold' as WeaponSkinId];
      const ownedOperatorSkins = prev.ownedOperatorSkins.includes('obsidian')
        ? prev.ownedOperatorSkins
        : [...prev.ownedOperatorSkins, 'obsidian' as OperatorSkinId];
      return {
        ...prev,
        gold: prev.gold - FEATURED_BUNDLE.priceGold,
        ownedWeapons,
        ownedWeaponSkins,
        ownedOperatorSkins,
        equippedOperatorSkin: 'obsidian',
        loadout: ['kestrel_m9', prev.loadout[1], prev.loadout[2]],
        equippedWeaponSkins: { ...prev.equippedWeaponSkins, kestrel_m9: 'carbon_gold' },
      };
    });
    notify('Gilded Vanguard Bundle unlocked & equipped');
  };

  const handleEquipFromShop = (item: ShopItem) => {
    clickSfx();
    updateProfile((prev) => {
      if (item.kind === 'weapon') {
        const nextLoadout: [string, string, string] = [item.refId, prev.loadout[1], prev.loadout[2]];
        return { ...prev, loadout: nextLoadout };
      }
      if (item.kind === 'weaponSkin') {
        const activeW = prev.loadout[0];
        return {
          ...prev,
          equippedWeaponSkins: { ...prev.equippedWeaponSkins, [activeW]: item.refId as WeaponSkinId },
        };
      }
      if (item.kind === 'operator') {
        return { ...prev, equippedOperator: item.refId as OperatorId };
      }
      return { ...prev, equippedOperatorSkin: item.refId as OperatorSkinId };
    });
    notify(`Equipped ${item.title}`);
  };

  const handleClaimBpReward = (tier: number, track: 'free' | 'premium') => {
    clickSfx(true);
    const entry = BATTLE_PASS_TIERS.find((t) => t.tier === tier);
    if (!entry) return;
    const bp = getBattlePassTier(profile.battlePassXp);
    if (bp.tier < tier) return;
    const reward = track === 'free' ? entry.free : entry.premium;

    updateProfile((prev) => {
      if (track === 'free' && prev.claimedFreeTiers.includes(tier)) return prev;
      if (track === 'premium' && (!prev.battlePassPremium || prev.claimedPremiumTiers.includes(tier))) return prev;
      const next: PlayerProfile = {
        ...prev,
        claimedFreeTiers: track === 'free' ? [...prev.claimedFreeTiers, tier] : prev.claimedFreeTiers,
        claimedPremiumTiers: track === 'premium' ? [...prev.claimedPremiumTiers, tier] : prev.claimedPremiumTiers,
        ownedWeaponSkins: [...prev.ownedWeaponSkins],
        ownedOperatorSkins: [...prev.ownedOperatorSkins],
      };
      if (reward.kind === 'credits') next.credits += reward.amount ?? 0;
      else if (reward.kind === 'gold') next.gold += reward.amount ?? 0;
      else if (reward.kind === 'weaponSkin' && reward.refId) {
        if (!next.ownedWeaponSkins.includes(reward.refId as WeaponSkinId)) {
          next.ownedWeaponSkins.push(reward.refId as WeaponSkinId);
        } else {
          next.credits += 400;
        }
      } else if (reward.kind === 'operatorSkin' && reward.refId) {
        if (!next.ownedOperatorSkins.includes(reward.refId as OperatorSkinId)) {
          next.ownedOperatorSkins.push(reward.refId as OperatorSkinId);
        } else {
          next.credits += 450;
        }
      }
      return next;
    });
    notify(`Claimed ${reward.label}`);
  };

  const showTouch =
    settings.touchControls === 'on' || (settings.touchControls === 'auto' && isTouchDevice);

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#0e1216] select-none">
      {/* Isolated WebGL canvas mount (never re-rendered by HUD/UI state) */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* WebGL context lost fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e1216]/95 p-6 text-center">
          <div className="max-w-sm space-y-3">
            <h2 className="font-display text-3xl font-bold text-white">Graphics Context Paused</h2>
            <p className="text-sm text-[#a8b2bd]">
              Your browser temporarily released WebGL graphics memory. Reload the page to resume rendering.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#f0a830] text-[#111418] text-xs font-semibold rounded-xs"
            >
              Reload
            </button>
          </div>
        </div>
      )}

      {/* Initial loading screen */}
      {screen === 'loading' && (
        <LoadingScreen
          progress={loadProgress}
          statusLabel={loadProgress < 60 ? 'Initializing 3D hangar & shaders' : 'Loading armory & operators'}
        />
      )}

      {/* Main 3D Lobby HUD & Drawers */}
      {screen === 'lobby' && (
        <>
          <LobbyOverlay
            profile={profile}
            settings={settings}
            matchConfig={matchConfig}
            activePanel={activePanel}
            activeRoom={activeRoom}
            hudHidden={hudHidden}
            onSelectPanel={handleSelectPanel}
            onToggleHudHidden={() => {
              clickSfx();
              setHudHidden((v) => !v);
            }}
            onToggleMute={() => updateSettings({ ...settings, muted: !settings.muted })}
            onDeploy={handleDeploy}
          />

          {activePanel === 'operators' && (
            <OperatorsDrawer
              profile={profile}
              onEquipOperator={(id) => {
                clickSfx();
                updateProfile((p) => ({ ...p, equippedOperator: id }));
              }}
              onEquipSkin={(id) => {
                clickSfx();
                updateProfile((p) => ({ ...p, equippedOperatorSkin: id }));
              }}
              onOpenShop={() => handleSelectPanel('shop')}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'loadout' && (
            <LoadoutDrawer
              profile={profile}
              selectedSlot={loadoutSlot}
              onSelectSlot={(slot) => {
                clickSfx();
                setLoadoutSlot(slot);
              }}
              onEquipWeapon={(slot, weaponId) => {
                clickSfx();
                updateProfile((p) => {
                  const next: [string, string, string] = [...p.loadout] as [string, string, string];
                  next[slot] = weaponId;
                  return { ...p, loadout: next };
                });
              }}
              onEquipWeaponSkin={(weaponId, skinId) => {
                clickSfx();
                updateProfile((p) => ({
                  ...p,
                  equippedWeaponSkins: { ...p.equippedWeaponSkins, [weaponId]: skinId },
                }));
              }}
              onOpenShop={() => handleSelectPanel('shop')}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'shop' && (
            <ShopModal
              profile={profile}
              onBuyItem={handleBuyItem}
              onBuyBundle={handleBuyBundle}
              onEquipFromShop={handleEquipFromShop}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'battlepass' && (
            <BattlePassModal
              profile={profile}
              onUnlockPremium={() => {
                const cur = profileRef.current;
                if (cur.battlePassPremium || cur.gold < BATTLE_PASS_PREMIUM_COST) {
                  if (!cur.battlePassPremium) notify('Not enough Gold');
                  return;
                }
                clickSfx(true);
                updateProfile((p) =>
                  !p.battlePassPremium && p.gold >= BATTLE_PASS_PREMIUM_COST
                    ? { ...p, gold: p.gold - BATTLE_PASS_PREMIUM_COST, battlePassPremium: true }
                    : p,
                );
                notify('Premium Battle Pass unlocked');
              }}
              onClaimReward={handleClaimBpReward}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'profile' && (
            <ProfileModal
              profile={profile}
              onUpdateIdentity={(username, avatarId) => {
                clickSfx();
                updateProfile((p) => ({ ...p, username, avatarId }));
              }}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'settings' && (
            <SettingsModal
              settings={settings}
              onChange={updateSettings}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'matchmaking' && (
            <MatchmakingModal
              config={matchConfig}
              netStatus={netStatus}
              localNetId={localNetId}
              rooms={rooms}
              activeRoom={activeRoom}
              netError={netError}
              onChangeConfig={(next) => {
                clickSfx();
                setMatchConfig(next);
                if (activeRoom && activeRoom.hostId === localNetId) {
                  netRef.current?.updateConfig({
                    mapId: next.mapId,
                    weather: next.weather,
                    fillBots: next.fillBots,
                  });
                }
              }}
              onRefreshRooms={() => netRef.current?.refreshRooms()}
              onQuickMatch={() => {
                clickSfx(true);
                setNetError(null);
                netRef.current?.quickMatch({
                  name: profile.username,
                  avatarId: profile.avatarId,
                  mapId: matchConfig.mapId,
                  weather: matchConfig.weather,
                  fillBots: matchConfig.fillBots,
                  operatorId: profile.equippedOperator,
                  operatorSkin: profile.equippedOperatorSkin,
                  weaponId: profile.loadout[0],
                });
              }}
              onCreateRoom={() => {
                clickSfx(true);
                setNetError(null);
                netRef.current?.createRoom({
                  name: profile.username,
                  avatarId: profile.avatarId,
                  mode: 'multiplayer',
                  mapId: matchConfig.mapId,
                  weather: matchConfig.weather,
                  team: matchConfig.team,
                  fillBots: matchConfig.fillBots,
                  operatorId: profile.equippedOperator,
                  operatorSkin: profile.equippedOperatorSkin,
                  weaponId: profile.loadout[0],
                });
              }}
              onJoinRoom={(code) => {
                clickSfx(true);
                setNetError(null);
                netRef.current?.joinRoom({
                  code,
                  name: profile.username,
                  avatarId: profile.avatarId,
                  team: matchConfig.team,
                  operatorId: profile.equippedOperator,
                  operatorSkin: profile.equippedOperatorSkin,
                  weaponId: profile.loadout[0],
                });
              }}
              onLeaveRoom={() => {
                clickSfx();
                netRef.current?.leaveRoom();
              }}
              onSelectRoomTeam={(team: TeamId) => {
                clickSfx();
                netRef.current?.setTeam(team);
              }}
              onStartRoom={() => {
                clickSfx(true);
                netRef.current?.startRoom();
              }}
              onDeploy={() => {
                clickSfx(true);
                launchMatch(matchConfig, activeRoom);
              }}
              onClose={() => setActivePanel('none')}
            />
          )}
        </>
      )}

      {/* Active Combat HUD */}
      {screen === 'playing' && engineRef.current && (
        <>
          <GameHud
            hud={hud}
            config={matchConfig}
            loadout={profile.loadout}
            muted={settings.muted}
            showTouch={showTouch}
            touchInput={engineRef.current.touchInput}
            onBindMinimap={handleBindMinimap}
            onPause={() => {
              clickSfx();
              engineRef.current?.setPaused(true);
              setScreen('paused');
            }}
            onToggleMute={() => updateSettings({ ...settings, muted: !settings.muted })}
            onSwitchSlot={(slot) => engineRef.current?.switchWeaponSlot(slot)}
            onReload={() => engineRef.current?.startReload()}
            onResumeLock={() => engineRef.current?.requestPointerLock()}
          />

          {showTabScoreboard && (
            <ScoreboardModal
              mode={matchConfig.mode}
              mapId={matchConfig.mapId}
              rows={hud.scoreboard}
              alphaScore={hud.alphaScore}
              bravoScore={hud.bravoScore}
            />
          )}
        </>
      )}

      {/* Pause Menu */}
      {screen === 'paused' && (
        <>
          {pauseSettingsOpen ? (
            <SettingsModal
              settings={settings}
              onChange={updateSettings}
              onClose={() => setPauseSettingsOpen(false)}
            />
          ) : (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/68 p-4">
              <div className="w-full max-w-sm bg-[#12161b] border border-white/14 rounded-sm p-6 space-y-5">
                <div>
                  <h2 className="font-display text-3xl font-bold text-white leading-none">Match Paused</h2>
                  <p className="text-xs text-[#9aa4b0] mt-1">
                    WASD Move · Shift Sprint · C Slide · Space Jump · Right-Click ADS · R Reload
                  </p>
                </div>
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      clickSfx(true);
                      engineRef.current?.setPaused(false);
                      setScreen('playing');
                      if (!showTouch) engineRef.current?.requestPointerLock();
                    }}
                    className="h-11 bg-[#f0a830] hover:bg-[#f6b84c] text-[#111418] text-sm font-semibold rounded-xs transition-colors"
                  >
                    Resume Match
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clickSfx();
                      setPauseSettingsOpen(true);
                    }}
                    className="h-10 bg-white/10 hover:bg-white/18 text-white text-sm font-semibold rounded-xs transition-colors"
                  >
                    Settings
                  </button>
                  {matchConfig.mode === 'practice' && (
                    <button
                      type="button"
                      onClick={() => {
                        clickSfx();
                        engineRef.current?.setPaused(false);
                        engineRef.current?.finishPracticeOrLeave(true);
                      }}
                      className="h-10 bg-white/10 hover:bg-white/18 text-white text-sm font-semibold rounded-xs transition-colors"
                    >
                      Finish & Save Progress
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleReturnLobby}
                    className="h-10 bg-[#3a1d20] hover:bg-[#4f262a] border border-[#dc3545]/40 text-[#ffb4b8] text-sm font-semibold rounded-xs transition-colors"
                  >
                    Leave Match
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Post-Match Results & Scoreboard */}
      {screen === 'results' && matchResult && (
        <ScoreboardModal
          mode={matchResult.mode}
          mapId={matchResult.mapId}
          rows={matchResult.scoreboard}
          alphaScore={matchResult.alphaScore}
          bravoScore={matchResult.bravoScore}
          result={matchResult}
          onPlayAgain={() => {
            clickSfx(true);
            if (matchConfig.mode === 'multiplayer' && activeRoom) {
              if (activeRoom.hostId === localNetId) {
                netRef.current?.startRoom();
              } else {
                handleReturnLobby();
                setActivePanel('matchmaking');
                notify('Waiting for room host to start the next match');
              }
              return;
            }
            launchMatch(matchConfig, activeRoom);
          }}
          onReturnLobby={handleReturnLobby}
        />
      )}

      {/* Subtle transient notification banner */}
      {toastMsg && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-[#161c23] border border-[#f0a830]/70 rounded-xs text-xs font-semibold text-white whitespace-nowrap pointer-events-none">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
