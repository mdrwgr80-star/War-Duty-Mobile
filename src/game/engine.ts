import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  BOT_CALLSIGNS,
  getModeDef,
  getWeapon,
  OPERATORS,
  resolveOperatorPalette,
} from './catalog';
import { buildCharacterRig, type CharacterRig } from './models/character';
import { createViewmodelRig, type ViewmodelRig } from './models/weapons';
import { LobbyScene } from './scenes/lobbyScene';
import { buildArenaMap, type BoxCollider, type BuiltMap } from './scenes/mapBuilder';
import { TextureLibrary } from './textures';
import type {
  HudSnapshot,
  KillFeedItem,
  LobbyCameraPreset,
  MatchConfig,
  MatchResult,
  OperatorId,
  OperatorSkinId,
  PlayerProfile,
  PlayerSettings,
  PlayerStance,
  RoomPlayerInfo,
  RoomState,
  ScoreboardRow,
  TeamId,
  TouchInputState,
  WeaponSkinId,
} from './types';

// Pre-allocated math helpers to keep the render loop allocation-free
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _up = new THREE.Vector3(0, 1, 0);

interface TracerItem {
  line: THREE.Line;
  positions: Float32Array;
  mat: THREE.LineBasicMaterial;
  life: number;
  maxLife: number;
}

interface SparkItem {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface BotUnit {
  id: string;
  name: string;
  avatarId: number;
  team: TeamId;
  isAlly: boolean;
  operatorId: OperatorId;
  weaponId: string;
  rig: CharacterRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnTimer: number;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  waypoint: THREE.Vector3;
  repathTimer: number;
  fireCooldown: number;
  burstLeft: number;
  strafeDir: number;
  strafeTimer: number;
  flashTimer: number;
  alertTimer: number;
  fireRevealTimer: number;
}

interface RemoteUnit {
  id: string;
  name: string;
  avatarId: number;
  team: TeamId;
  isAlly: boolean;
  operatorId: OperatorId;
  operatorSkin: OperatorSkinId;
  weaponId: string;
  rig: CharacterRig;
  targetPos: THREE.Vector3;
  pos: THREE.Vector3;
  targetYaw: number;
  yaw: number;
  stance: PlayerStance;
  alive: boolean;
  health: number;
  kills: number;
  deaths: number;
  score: number;
  flashTimer: number;
  fireRevealTimer: number;
}

interface WeaponSlotRuntime {
  weaponId: string;
  ammoInMag: number;
  ammoReserve: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMatchEnd: (result: MatchResult) => void;
  onPauseRequest: () => void;
  onContextLost: (lost: boolean) => void;
  onNetSendState?: (state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    stance: PlayerStance;
    weaponId: string;
    alive: boolean;
  }) => void;
  onNetSendFire?: (ox: number, oy: number, oz: number, tx: number, ty: number, tz: number) => void;
  onNetSendHit?: (targetId: string, damage: number, headshot: boolean) => void;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public readonly sound: SoundEngine;
  public readonly isSoftwareGl: boolean;
  public readonly touchInput: TouchInputState = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    fire: false,
    adsToggle: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    jumpQueued: false,
    crouchQueued: false,
    reloadQueued: false,
    swapSlot: null,
  };

  private renderer: THREE.WebGLRenderer;
  private envMap: THREE.Texture;
  private textures: TextureLibrary;
  private lobbyScene: LobbyScene;

  private activeMode: 'lobby' | 'arena' = 'lobby';
  private paused = false;
  private disposed = false;
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hitstopTimer = 0;

  // Arena state
  private arenaMap: BuiltMap | null = null;
  private arenaCamera: THREE.PerspectiveCamera;
  private viewmodel: ViewmodelRig | null = null;
  private muzzleLight: THREE.PointLight | null = null;
  private matchConfig: MatchConfig | null = null;
  private profile: PlayerProfile;
  private settings: PlayerSettings;
  private localNetId: string | null = null;

  // Player physics & combat
  private playerPos = new THREE.Vector3(0, 0, 32);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerPitch = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private crouching = false;
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideDir = new THREE.Vector3();
  private currentEyeHeight = 1.66;
  private cameraRoll = 0;
  private bobPhase = 0;
  private lastFootstepSide = 1;

  private health = 100;
  private maxHealth = 100;
  private armor = 0;
  private maxArmor = 50;
  private alive = true;
  private respawnTimer = 0;
  private outOfCombatTimer = 0;

  private slots: WeaponSlotRuntime[] = [];
  private activeSlot = 0;
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private swapAnim = 0;
  private adsBlend = 0;
  private adsToggled = false;
  private recoilKickZ = 0;
  private recoilKickX = 0;
  private muzzleFlashTimer = 0;
  private spreadBloom = 0;
  private shakeIntensity = 0;

  private hitmarker: 'none' | 'body' | 'head' | 'kill' = 'none';
  private hitmarkerAlpha = 0;
  private damageFlash = 0;
  private damageAngle = 0;
  private killToast: string | null = null;
  private killToastSub: string | null = null;
  private killToastTimer = 0;

  // Match scoring
  private alphaScore = 0;
  private bravoScore = 0;
  private timeRemaining = 180;
  private kills = 0;
  private deaths = 0;
  private headshots = 0;
  private score = 0;
  private streak = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private targetsHit = 0;
  private zoneRadius = 90;
  private zoneDamageAccum = 0;
  private killFeed: KillFeedItem[] = [];
  private killFeedSeq = 1;
  private matchEnded = false;

  // Entities & pooled VFX
  private bots: BotUnit[] = [];
  private remotes = new Map<string, RemoteUnit>();
  private tracers: TracerItem[] = [];
  private sparks: SparkItem[] = [];
  private raycaster = new THREE.Raycaster();
  private hudEmitTimer = 0;
  private minimapTimer = 0;
  private netSendTimer = 0;
  private minimapCanvas: HTMLCanvasElement | null = null;

  // Input state
  private heldKeys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private mouseFireJustPressed = false;
  private pointerLocked = false;
  private draggingLobby = false;
  private draggingArenaFallback = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lobbyDragAllowed = true;

  constructor(
    container: HTMLElement,
    initialProfile: PlayerProfile,
    initialSettings: PlayerSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.profile = initialProfile;
    this.settings = initialSettings;
    this.callbacks = callbacks;
    this.sound = new SoundEngine();
    this.sound.configure(initialSettings.masterVolume, initialSettings.sfxVolume, initialSettings.muted);
    this.isSoftwareGl = detectSoftwareGl();

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envMap = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.textures = new TextureLibrary(this.renderer.capabilities.getMaxAnisotropy());
    this.lobbyScene = new LobbyScene(this.textures, this.envMap, this.isSoftwareGl, w / h);
    this.arenaCamera = new THREE.PerspectiveCamera(initialSettings.fov, w / h, 0.06, 360);

    this.syncLobbyCharacter(initialProfile, 0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.lobbyScene.scene, this.lobbyScene.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.tick();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public setLocalNetId(id: string | null): void {
    this.localNetId = id;
  }

  public setLobbyDragAllowed(allowed: boolean): void {
    this.lobbyDragAllowed = allowed;
  }

  public syncLobbyCharacter(profile: PlayerProfile, previewSlot = 0): void {
    this.profile = profile;
    const weaponId = profile.loadout[previewSlot] ?? profile.loadout[0] ?? 'vx47';
    const skinId = (profile.equippedWeaponSkins[weaponId] ?? 'matte') as WeaponSkinId;
    this.lobbyScene.setOperator(profile.equippedOperator, profile.equippedOperatorSkin, weaponId, skinId);
    if (this.viewmodel) {
      this.viewmodel.setPalette(resolveOperatorPalette(profile.equippedOperator, profile.equippedOperatorSkin));
    }
  }

  public setLobbyCameraPreset(preset: LobbyCameraPreset): void {
    this.lobbyScene.setCameraPreset(preset);
  }

  public updateSettings(settings: PlayerSettings): void {
    this.settings = settings;
    this.sound.configure(settings.masterVolume, settings.sfxVolume, settings.muted);
    if (!this.isSoftwareGl) {
      const cap = settings.graphics === 'high' ? 2 : settings.graphics === 'medium' ? 1.5 : 1;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
      this.renderer.shadowMap.enabled = settings.graphics !== 'low';
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearHeldInputs();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
  }

  public requestPointerLock(): void {
    this.sound.unlock();
    if (this.activeMode !== 'arena' || this.paused || this.matchEnded) return;
    try {
      const el = this.renderer.domElement;
      if (document.pointerLockElement !== el && typeof el.requestPointerLock === 'function') {
        const maybePromise = el.requestPointerLock() as unknown as Promise<void> | undefined;
        if (maybePromise && typeof maybePromise.catch === 'function') {
          maybePromise.catch(() => {});
        }
      }
    } catch {
      // Fallback drag-to-look stays enabled
    }
  }

  public startMatch(config: MatchConfig, profile: PlayerProfile, room?: RoomState | null): void {
    this.sound.unlock();
    this.cleanupArena();

    this.profile = profile;
    this.matchConfig = config;
    this.activeMode = 'arena';
    this.paused = false;
    this.matchEnded = false;
    this.clearHeldInputs();

    this.arenaMap = buildArenaMap(
      config.mapId,
      config.weather,
      this.textures,
      this.envMap,
      this.isSoftwareGl,
      this.settings.graphics,
    );

    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.arenaCamera.aspect = w / h;
    this.arenaCamera.fov = this.settings.fov;
    this.arenaCamera.updateProjectionMatrix();
    this.arenaMap.scene.add(this.arenaCamera);

    // Setup weapon slots
    this.slots = profile.loadout.map((wId) => {
      const def = getWeapon(wId);
      return { weaponId: wId, ammoInMag: def.magSize, ammoReserve: def.reserveAmmo };
    });
    this.activeSlot = 0;

    const firstWeaponId = this.slots[0].weaponId;
    const firstSkin = (profile.equippedWeaponSkins[firstWeaponId] ?? 'matte') as WeaponSkinId;
    const pal = resolveOperatorPalette(profile.equippedOperator, profile.equippedOperatorSkin);
    this.viewmodel = createViewmodelRig(firstWeaponId, firstSkin, pal, this.textures);
    this.viewmodel.root.position.set(0.22, -0.22, -0.36);
    this.arenaCamera.add(this.viewmodel.root);

    this.muzzleLight = new THREE.PointLight('#ffbe66', 0, 7, 2);
    this.muzzleLight.position.set(0.2, -0.1, -0.95);
    this.arenaCamera.add(this.muzzleLight);

    // Initialize pooled tracers & sparks
    this.initVfxPools();

    // Reset player stats & scores
    const modeDef = getModeDef(config.mode);
    this.alphaScore = room?.alphaScore ?? 0;
    this.bravoScore = room?.bravoScore ?? 0;
    this.timeRemaining = modeDef.timeLimitSec;
    this.kills = 0;
    this.deaths = 0;
    this.headshots = 0;
    this.score = 0;
    this.streak = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.targetsHit = 0;
    this.killFeed = [];
    this.killToast = null;
    this.killToastSub = null;
    this.killToastTimer = 0;
    this.hitmarker = 'none';
    this.hitmarkerAlpha = 0;
    this.damageFlash = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.adsToggled = false;
    this.adsBlend = 0;
    this.crouching = false;
    this.slideTimer = 0;
    this.slideCooldown = 0;

    this.zoneRadius = this.arenaMap.playableHalf * 1.42;
    this.arenaMap.safeZoneMesh.visible = config.mode === 'br';
    this.arenaMap.safeZoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);

    this.respawnPlayer();

    // Spawn remote peers if multiplayer room active
    if (config.mode === 'multiplayer' && room) {
      this.syncRemotePlayers(room);
    }

    // Spawn AI bots according to mode
    this.spawnInitialBots(config);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.arenaMap.scene, this.arenaCamera);
    }

    this.emitHud();
    this.drawMinimap();
  }

  public finishPracticeOrLeave(emitResult: boolean): void {
    if (emitResult && this.matchConfig && !this.matchEnded) {
      this.concludeMatch('Complete');
    } else {
      this.returnToLobby();
    }
  }

  public returnToLobby(): void {
    this.cleanupArena();
    this.activeMode = 'lobby';
    this.paused = false;
    this.clearHeldInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.syncLobbyCharacter(this.profile, 0);
  }

  private cleanupArena(): void {
    for (const b of this.bots) {
      b.rig.dispose();
    }
    this.bots = [];
    for (const r of this.remotes.values()) {
      r.rig.dispose();
    }
    this.remotes.clear();
    for (const tr of this.tracers) {
      tr.line.geometry.dispose();
      tr.mat.dispose();
    }
    this.tracers = [];
    for (const sp of this.sparks) {
      sp.mesh.geometry.dispose();
      sp.mat.dispose();
    }
    this.sparks = [];
    if (this.viewmodel) {
      this.arenaCamera.remove(this.viewmodel.root);
      this.viewmodel.dispose();
      this.viewmodel = null;
    }
    if (this.muzzleLight) {
      this.arenaCamera.remove(this.muzzleLight);
      this.muzzleLight = null;
    }
    if (this.arenaMap) {
      this.arenaMap.scene.remove(this.arenaCamera);
      this.arenaMap.dispose();
      this.arenaMap = null;
    }
  }

  private initVfxPools(): void {
    if (!this.arenaMap) return;
    for (let i = 0; i < 28; i++) {
      const positions = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      this.arenaMap.scene.add(line);
      this.tracers.push({ line, positions, mat, life: 0, maxLife: 0.08 });
    }
    const sparkGeo = new THREE.BoxGeometry(0.075, 0.075, 0.075);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#ffcc70', transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(sparkGeo.clone(), mat);
      mesh.visible = false;
      this.arenaMap.scene.add(mesh);
      this.sparks.push({ mesh, mat, vel: new THREE.Vector3(), life: 0, maxLife: 0.25 });
    }
    sparkGeo.dispose();
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex = '#ffe29c'): void {
    const slot = this.tracers.find((t) => t.life <= 0) ?? this.tracers[0];
    if (!slot) return;
    slot.positions[0] = from.x;
    slot.positions[1] = from.y;
    slot.positions[2] = from.z;
    slot.positions[3] = to.x;
    slot.positions[4] = to.y;
    slot.positions[5] = to.z;
    (slot.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    slot.mat.color.set(colorHex);
    slot.mat.opacity = 0.88;
    slot.maxLife = 0.085;
    slot.life = slot.maxLife;
    slot.line.visible = true;
  }

  private spawnSparks(point: THREE.Vector3, colorHex: string, count = 5): void {
    let spawned = 0;
    for (const sp of this.sparks) {
      if (sp.life > 0) continue;
      sp.mesh.position.copy(point);
      sp.vel.set((Math.random() - 0.5) * 6, 1.5 + Math.random() * 4.2, (Math.random() - 0.5) * 6);
      sp.mat.color.set(colorHex);
      sp.mat.opacity = 1;
      sp.maxLife = 0.2 + Math.random() * 0.14;
      sp.life = sp.maxLife;
      sp.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private respawnPlayer(): void {
    if (!this.arenaMap || !this.matchConfig) return;
    const mode = this.matchConfig.mode;
    let pool = this.matchConfig.team === 'alpha' ? this.arenaMap.spawnsAlpha : this.arenaMap.spawnsBravo;
    if (mode === 'br') pool = this.arenaMap.spawnsFFA;
    const sp = pool[Math.floor(Math.random() * pool.length)];
    this.playerPos.copy(sp);
    this.playerPos.y = this.sampleFloorHeight(sp.x, sp.z, sp.y + 0.5);
    this.playerVel.set(0, 0, 0);
    // Face toward map center
    this.playerYaw = Math.atan2(-this.playerPos.x, -this.playerPos.z);
    if (mode === 'practice') {
      this.playerPos.set(0, this.sampleFloorHeight(0, 26, 1), 26);
      this.playerYaw = 0; // face -Z downrange
    }
    this.playerPitch = 0;
    this.health = this.maxHealth;
    this.armor = mode === 'br' ? 50 : 0;
    this.alive = true;
    this.respawnTimer = 0;
    this.crouching = false;
    this.slideTimer = 0;
    this.reloading = false;
    // Refill magazines on respawn
    for (const s of this.slots) {
      const def = getWeapon(s.weaponId);
      s.ammoInMag = def.magSize;
      s.ammoReserve = def.reserveAmmo;
    }
  }

  private spawnInitialBots(config: MatchConfig): void {
    if (!this.arenaMap) return;
    const names = [...BOT_CALLSIGNS].sort(() => Math.random() - 0.5);
    let nameIdx = 0;
    const botWeapons = ['vx47', 'viper9', 'kestrel_m9', 'wasp_pdw'];

    const createBot = (team: TeamId, isAlly: boolean, spawn: THREE.Vector3, index: number) => {
      if (!this.arenaMap) return;
      const id = `bot_${index}_${Math.random().toString(36).slice(2, 6)}`;
      const name = names[nameIdx++ % names.length];
      const op = OPERATORS[index % OPERATORS.length];
      const weaponId = botWeapons[index % botWeapons.length];
      const rig = buildCharacterRig(op.id, 'standard', weaponId, 'matte', this.textures, {
        castShadow: !this.isSoftwareGl,
        teamTint: config.mode === 'br' ? 'bravo' : team,
        withHitboxes: true,
        withLabel: true,
        entityId: id,
        isAlly,
      });
      rig.root.position.copy(spawn);
      rig.updateLabel(name, team, 1, isAlly);
      this.arenaMap.scene.add(rig.root);

      const bot: BotUnit = {
        id,
        name,
        avatarId: index % 6,
        team,
        isAlly,
        operatorId: op.id,
        weaponId,
        rig,
        pos: spawn.clone(),
        vel: new THREE.Vector3(),
        yaw: Math.atan2(-spawn.x, -spawn.z),
        health: config.mode === 'practice' ? 80 : 100,
        maxHealth: config.mode === 'practice' ? 80 : 100,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        assists: 0,
        score: 0,
        waypoint: this.pickPatrolPoint(),
        repathTimer: 1 + Math.random() * 2,
        fireCooldown: 0.9 + Math.random() * 1.1,
        burstLeft: 3,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 1.5,
        flashTimer: 0,
        alertTimer: 0,
        fireRevealTimer: 0,
      };
      this.bots.push(bot);
    };

    if (config.mode === 'tdm' || (config.mode === 'multiplayer' && config.fillBots)) {
      const playerTeam = config.team;
      let alphaHumans = playerTeam === 'alpha' ? 1 : 0;
      let bravoHumans = playerTeam === 'bravo' ? 1 : 0;
      for (const r of this.remotes.values()) {
        if (r.team === 'alpha') alphaHumans++;
        else bravoHumans++;
      }
      const needAlpha = Math.max(0, 5 - alphaHumans);
      const needBravo = Math.max(0, 5 - bravoHumans);
      let idx = 0;
      for (let i = 0; i < needAlpha; i++) {
        const sp = this.arenaMap.spawnsAlpha[i % this.arenaMap.spawnsAlpha.length].clone();
        sp.x += (i - 2) * 0.9;
        createBot('alpha', playerTeam === 'alpha', sp, idx++);
      }
      for (let i = 0; i < needBravo; i++) {
        const sp = this.arenaMap.spawnsBravo[i % this.arenaMap.spawnsBravo.length].clone();
        sp.x += (i - 2) * 0.9;
        createBot('bravo', playerTeam === 'bravo', sp, idx++);
      }
    } else if (config.mode === 'practice') {
      const enemyTeam: TeamId = config.team === 'alpha' ? 'bravo' : 'alpha';
      for (let i = 0; i < 6; i++) {
        const sp = this.arenaMap.spawnsBravo[i % this.arenaMap.spawnsBravo.length].clone();
        sp.x += (i - 2.5) * 2.2;
        sp.z = -14 - (i % 3) * 8;
        sp.y = this.sampleFloorHeight(sp.x, sp.z, 1);
        createBot(enemyTeam, false, sp, i);
      }
    } else if (config.mode === 'br') {
      for (let i = 1; i < 12; i++) {
        const sp = this.arenaMap.spawnsFFA[i % this.arenaMap.spawnsFFA.length].clone();
        createBot('bravo', false, sp, i);
      }
    }
  }

  public syncRemotePlayers(room: RoomState): void {
    if (!this.arenaMap || !this.matchConfig) return;
    this.alphaScore = Math.max(this.alphaScore, room.alphaScore);
    this.bravoScore = Math.max(this.bravoScore, room.bravoScore);

    const presentIds = new Set<string>();
    for (const p of room.players) {
      if (p.id === this.localNetId) continue;
      presentIds.add(p.id);
      const existing = this.remotes.get(p.id);
      if (existing) {
        existing.name = p.name;
        existing.team = p.team;
        existing.isAlly = p.team === this.matchConfig.team;
        existing.kills = p.kills;
        existing.deaths = p.deaths;
        existing.score = p.score;
        existing.health = p.health;
        existing.alive = p.alive;
        existing.rig.updateLabel(p.name, p.team, p.health / 100, existing.isAlly);
      } else {
        this.addRemotePlayer(p);
      }
    }
    for (const [id, unit] of this.remotes.entries()) {
      if (!presentIds.has(id)) {
        this.arenaMap.scene.remove(unit.rig.root);
        unit.rig.dispose();
        this.remotes.delete(id);
      }
    }
  }

  private addRemotePlayer(p: RoomPlayerInfo): void {
    if (!this.arenaMap || !this.matchConfig) return;
    const isAlly = p.team === this.matchConfig.team;
    const rig = buildCharacterRig(p.operatorId, p.operatorSkin, p.weaponId, 'matte', this.textures, {
      castShadow: !this.isSoftwareGl,
      teamTint: p.team,
      withHitboxes: true,
      withLabel: true,
      entityId: `remote_${p.id}`,
      isAlly,
    });
    rig.root.position.set(p.x, p.y, p.z);
    rig.updateLabel(p.name, p.team, p.health / 100, isAlly);
    this.arenaMap.scene.add(rig.root);
    this.remotes.set(p.id, {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      team: p.team,
      isAlly,
      operatorId: p.operatorId,
      operatorSkin: p.operatorSkin,
      weaponId: p.weaponId,
      rig,
      pos: new THREE.Vector3(p.x, p.y, p.z),
      targetPos: new THREE.Vector3(p.x, p.y, p.z),
      yaw: p.yaw,
      targetYaw: p.yaw,
      stance: p.stance,
      alive: p.alive,
      health: p.health,
      kills: p.kills,
      deaths: p.deaths,
      score: p.score,
      flashTimer: 0,
      fireRevealTimer: 0,
    });
  }

  public applyRemoteState(msg: {
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    stance: PlayerStance;
    weaponId: string;
    alive: boolean;
  }): void {
    const unit = this.remotes.get(msg.id);
    if (!unit) return;
    unit.targetPos.set(msg.x, msg.y, msg.z);
    unit.targetYaw = msg.yaw;
    unit.stance = msg.stance;
    unit.alive = msg.alive;
    if (unit.weaponId !== msg.weaponId) {
      unit.weaponId = msg.weaponId;
      unit.rig.setWeapon(msg.weaponId, 'matte');
    }
  }

  public applyRemoteFire(msg: {
    id: string;
    ox: number;
    oy: number;
    oz: number;
    tx: number;
    ty: number;
    tz: number;
  }): void {
    if (this.activeMode !== 'arena') return;
    const unit = this.remotes.get(msg.id);
    if (unit) {
      unit.flashTimer = 0.06;
      unit.fireRevealTimer = 2.4;
      const wDef = getWeapon(unit.weaponId);
      const dist = this.playerPos.distanceTo(unit.pos);
      this.sound.playGunshot(wDef.category, wDef.id === 'kestrel_m9', dist);
    }
    _v1.set(msg.ox, msg.oy, msg.oz);
    _v2.set(msg.tx, msg.ty, msg.tz);
    this.spawnTracer(_v1, _v2, '#ffae66');
  }

  public applyRemoteDamaged(msg: {
    amount: number;
    fromX: number;
    fromZ: number;
    health: number;
  }): void {
    if (this.activeMode !== 'arena' || !this.alive) return;
    this.health = Math.max(0, msg.health);
    this.outOfCombatTimer = 0;
    this.damageFlash = 0.85;
    this.damageAngle = this.computeDamageAngle(msg.fromX, msg.fromZ);
    this.shakeIntensity = Math.min(0.05, this.shakeIntensity + 0.018);
    this.sound.playDamage();
    this.emitHud();
  }

  public applyRemoteKilled(msg: {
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
  }): void {
    if (this.activeMode !== 'arena') return;
    this.alphaScore = msg.alphaScore;
    this.bravoScore = msg.bravoScore;
    const wName = getWeapon(msg.weaponId).name;
    this.pushKillFeed(msg.killerName, msg.killerTeam, msg.victimName, msg.victimTeam, wName, msg.headshot);
    if (msg.killerId === this.localNetId) {
      this.kills++;
      this.streak++;
      if (msg.headshot) this.headshots++;
      this.score += msg.headshot ? 150 : 100;
      this.hitmarker = 'kill';
      this.hitmarkerAlpha = 1;
      this.hitstopTimer = 0.035;
      this.showKillToast(msg.victimName, msg.headshot ? '+150 Headshot' : '+100 Elimination');
      this.sound.playHitmarker('kill');
    } else if (msg.victimId === this.localNetId) {
      this.alive = false;
      this.deaths++;
      this.streak = 0;
      this.respawnTimer = 3.0;
    }
    this.checkScoreLimit();
    this.emitHud();
  }

  public applyRemoteRespawn(): void {
    if (this.activeMode === 'arena' && !this.matchEnded) {
      this.respawnPlayer();
      this.emitHud();
    }
  }

  private pickPatrolPoint(): THREE.Vector3 {
    if (!this.arenaMap) return new THREE.Vector3();
    const limit = Math.min(this.arenaMap.playableHalf - 6, Math.max(10, this.zoneRadius - 8));
    for (let i = 0; i < 16; i++) {
      const x = (Math.random() - 0.5) * limit * 2;
      const z = (Math.random() - 0.5) * limit * 2;
      if (this.matchConfig?.mode === 'br' && Math.hypot(x, z) > limit) continue;
      if (!this.isInsideSolidXZ(x, z, 0.8)) {
        return new THREE.Vector3(x, this.sampleFloorHeight(x, z, 1), z);
      }
    }
    return new THREE.Vector3(0, 0, 0);
  }

  private isInsideSolidXZ(x: number, z: number, radius: number): boolean {
    if (!this.arenaMap) return false;
    for (const c of this.arenaMap.colliders) {
      if (c.maxY <= 0.4) continue;
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private sampleFloorHeight(x: number, z: number, currentFootY: number): number {
    if (!this.arenaMap) return 0;
    let floor = this.arenaMap.groundHeightAt(x, z);
    for (const r of this.arenaMap.ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const rh = r.heightAt(x, z);
        if (rh <= currentFootY + 0.95 && rh > floor) {
          floor = rh;
        }
      }
    }
    for (const c of this.arenaMap.colliders) {
      if (x >= c.minX - 0.25 && x <= c.maxX + 0.25 && z >= c.minZ - 0.25 && z <= c.maxZ + 0.25) {
        if (c.maxY <= currentFootY + 0.55 && c.maxY > floor) {
          floor = c.maxY;
        }
      }
    }
    return floor;
  }

  private resolveHorizontalCollisions(pos: THREE.Vector3, radius: number, footY: number, height: number): void {
    if (!this.arenaMap) return;
    const limit = this.arenaMap.playableHalf - 0.6;
    pos.x = THREE.MathUtils.clamp(pos.x, -limit, limit);
    pos.z = THREE.MathUtils.clamp(pos.z, -limit, limit);

    for (const c of this.arenaMap.colliders) {
      // Allow stepping up onto low surfaces or walking below elevated decks
      if (c.maxY <= footY + 0.48 || c.minY >= footY + height) continue;
      const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Push out along shallowest axis
          const left = Math.abs(pos.x - c.minX);
          const right = Math.abs(c.maxX - pos.x);
          const front = Math.abs(pos.z - c.minZ);
          const back = Math.abs(c.maxZ - pos.z);
          const m = Math.min(left, right, front, back);
          if (m === left) pos.x = c.minX - radius;
          else if (m === right) pos.x = c.maxX + radius;
          else if (m === front) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }
  }

  private hasLineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    if (!this.arenaMap) return false;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    for (const c of this.arenaMap.colliders) {
      if (!c.blocksLos) continue;
      if (segmentIntersectsBox(ax, ay, az, dx, dy, dz, c)) {
        return false;
      }
    }
    return true;
  }

  public switchWeaponSlot(slotIndex: number): void {
    if (this.activeMode !== 'arena' || !this.alive || slotIndex === this.activeSlot) return;
    if (slotIndex < 0 || slotIndex >= this.slots.length) return;
    this.activeSlot = slotIndex;
    this.reloading = false;
    this.reloadTimer = 0;
    this.swapAnim = 1;
    const wId = this.slots[slotIndex].weaponId;
    const skin = (this.profile.equippedWeaponSkins[wId] ?? 'matte') as WeaponSkinId;
    this.viewmodel?.setWeapon(wId, skin);
    this.sound.playSwap();
    this.emitHud();
  }

  public startReload(): void {
    if (this.activeMode !== 'arena' || !this.alive || this.reloading) return;
    const slot = this.slots[this.activeSlot];
    const def = getWeapon(slot.weaponId);
    if (slot.ammoInMag >= def.magSize || slot.ammoReserve <= 0) return;
    this.reloading = true;
    this.reloadTimer = def.reloadTime;
    this.sound.playReload(def.reloadTime);
    this.emitHud();
  }

  private tryFireWeapon(): void {
    if (!this.arenaMap || !this.matchConfig || !this.alive || this.reloading || this.fireCooldown > 0) return;
    const slot = this.slots[this.activeSlot];
    const def = getWeapon(slot.weaponId);

    if (slot.ammoInMag <= 0) {
      this.fireCooldown = 0.25;
      this.sound.playDryFire();
      if (slot.ammoReserve > 0) this.startReload();
      return;
    }

    slot.ammoInMag -= 1;
    this.fireCooldown = 60 / def.fireRateRpm;
    this.shotsFired += 1;
    this.muzzleFlashTimer = 0.048;
    if (this.viewmodel?.weapon) {
      this.viewmodel.weapon.flashMesh.rotation.z = Math.random() * Math.PI * 2;
      this.viewmodel.weapon.flashMesh.visible = true;
    }
    if (this.muzzleLight) {
      this.muzzleLight.intensity = def.category === 'shotgun' ? 4.5 : 2.6;
    }

    // Recoil & feel
    const adsFactor = THREE.MathUtils.lerp(1, 0.42, this.adsBlend);
    const crouchFactor = this.crouching || this.slideTimer > 0 ? 0.72 : 1;
    this.playerPitch = Math.min(1.42, this.playerPitch + def.recoilPitch * adsFactor * crouchFactor);
    this.playerYaw += (Math.random() - 0.5) * 2 * def.recoilYaw * adsFactor;
    this.recoilKickZ = Math.min(0.11, this.recoilKickZ + (def.category === 'shotgun' ? 0.095 : 0.036));
    this.recoilKickX = Math.min(0.18, this.recoilKickX + (def.category === 'shotgun' ? 0.14 : 0.045));
    this.spreadBloom = Math.min(0.06, this.spreadBloom + (def.category === 'shotgun' ? 0.025 : 0.008));
    this.shakeIntensity = Math.min(0.04, this.shakeIntensity + (def.category === 'shotgun' ? 0.022 : 0.006));

    this.sound.playGunshot(def.category, def.id === 'kestrel_m9', 0);

    // Muzzle world position for tracers
    if (this.viewmodel?.weapon) {
      this.viewmodel.weapon.muzzle.getWorldPosition(_muzzleWorld);
    } else {
      _muzzleWorld.copy(this.arenaCamera.position);
    }

    // Gather enemy hitbox meshes & reactive range targets
    const hitboxMeshes: THREE.Object3D[] = [];
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (this.matchConfig.mode !== 'br' && b.isAlly) continue;
      hitboxMeshes.push(b.rig.hitHead, b.rig.hitBody);
    }
    for (const r of this.remotes.values()) {
      if (!r.alive || r.isAlly) continue;
      hitboxMeshes.push(r.rig.hitHead, r.rig.hitBody);
    }
    for (const tgt of this.arenaMap.targets) {
      if (tgt.downTimer <= 0) hitboxMeshes.push(tgt.hitMesh);
    }

    const baseSpread = THREE.MathUtils.lerp(def.spreadHip, def.spreadAds, this.adsBlend) * crouchFactor;
    const moveSpread = Math.hypot(this.playerVel.x, this.playerVel.z) * 0.0018 * (1 - this.adsBlend * 0.7);
    const totalSpread = baseSpread + moveSpread + this.spreadBloom * (1 - this.adsBlend * 0.55);

    let anyHit = false;
    let bestHitKind: 'none' | 'body' | 'head' | 'kill' = 'none';
    let firstEndX = 0;
    let firstEndY = 0;
    let firstEndZ = 0;

    // Accumulate damage per enemy for multi-pellet shotguns
    const damageAccum = new Map<string, { dmg: number; head: boolean; point: THREE.Vector3 }>();

    for (let p = 0; p < def.pellets; p++) {
      _rayOrigin.copy(this.arenaCamera.position);
      _euler.set(
        this.playerPitch + (Math.random() - 0.5) * totalSpread,
        this.playerYaw + (Math.random() - 0.5) * totalSpread,
        0,
        'YXZ',
      );
      _rayDir.set(0, 0, -1).applyEuler(_euler).normalize();
      this.raycaster.set(_rayOrigin, _rayDir);
      this.raycaster.far = def.range;

      const worldHits = this.raycaster.intersectObjects(this.arenaMap.raycastSolids, false);
      const worldDist = worldHits.length > 0 ? worldHits[0].distance : def.range;

      const entityHits = this.raycaster.intersectObjects(hitboxMeshes, false);
      const hitEntity = entityHits.length > 0 && entityHits[0].distance < worldDist ? entityHits[0] : null;

      if (hitEntity) {
        const ud = hitEntity.object.userData as { entityId?: string; part?: string; targetId?: string };
        _v3.copy(hitEntity.point);
        if (p === 0) {
          firstEndX = _v3.x;
          firstEndY = _v3.y;
          firstEndZ = _v3.z;
        }
        this.spawnTracer(_muzzleWorld, _v3, '#ffe49e');

        if (ud.targetId) {
          const tgt = this.arenaMap.targets.find((t) => t.id === ud.targetId);
          if (tgt && tgt.downTimer <= 0) {
            tgt.downTimer = 3.2;
            this.targetsHit++;
            this.score += 50;
            this.sound.playHitmarker('target');
            this.hitmarker = 'head';
            this.hitmarkerAlpha = 1;
            this.showKillToast('Range Target', '+50 Precision Hit');
            this.spawnSparks(_v3, '#f0a830', 6);
            anyHit = true;
          }
        } else if (ud.entityId) {
          const isHead = ud.part === 'head';
          const falloff = THREE.MathUtils.clamp(1 - (hitEntity.distance / def.range) * 0.35, 0.55, 1);
          const dmg = Math.round(def.damage * falloff * (isHead ? 1.75 : 1));
          const prev = damageAccum.get(ud.entityId);
          if (prev) {
            prev.dmg += dmg;
            prev.head = prev.head || isHead;
          } else {
            damageAccum.set(ud.entityId, { dmg, head: isHead, point: hitEntity.point.clone() });
          }
          this.spawnSparks(_v3, isHead ? '#f0a830' : '#ff524a', def.pellets > 1 ? 2 : 5);
          anyHit = true;
          if (isHead) {
            bestHitKind = 'head';
          } else if (bestHitKind === 'none') {
            bestHitKind = 'body';
          }
        }
      } else {
        const endPt = worldHits.length > 0 ? worldHits[0].point : _v3.copy(_rayOrigin).addScaledVector(_rayDir, def.range);
        if (p === 0) {
          firstEndX = endPt.x;
          firstEndY = endPt.y;
          firstEndZ = endPt.z;
        }
        this.spawnTracer(_muzzleWorld, endPt, '#ffe49e');
        if (worldHits.length > 0) {
          this.spawnSparks(endPt, '#dfd3be', def.pellets > 1 ? 1 : 3);
        }
      }
    }

    if (anyHit) this.shotsHit += 1;

    // Apply accumulated damage to bots / remote peers
    for (const [eid, info] of damageAccum.entries()) {
      if (eid.startsWith('remote_')) {
        const realId = eid.slice(7);
        const unit = this.remotes.get(realId);
        unit?.rig.triggerHitFlash();
        this.callbacks.onNetSendHit?.(realId, info.dmg, info.head);
      } else {
        const bot = this.bots.find((b) => b.id === eid);
        if (bot && bot.alive) {
          bot.health = Math.max(0, bot.health - info.dmg);
          bot.alertTimer = 4.0;
          bot.rig.triggerHitFlash();
          bot.rig.updateLabel(bot.name, bot.team, bot.health / bot.maxHealth, bot.isAlly);
          if (bot.health <= 0) {
            bestHitKind = 'kill';
            this.handleBotEliminated(bot, this.profile.username, this.matchConfig.team, true, def.name, info.head);
          }
        }
      }
    }

    if (bestHitKind !== 'none') {
      this.hitmarker = bestHitKind;
      this.hitmarkerAlpha = 1;
      if (bestHitKind === 'kill') {
        this.hitstopTimer = 0.035;
      }
      this.sound.playHitmarker(bestHitKind);
    }

    if (this.matchConfig.mode === 'multiplayer') {
      this.callbacks.onNetSendFire?.(
        _muzzleWorld.x,
        _muzzleWorld.y,
        _muzzleWorld.z,
        firstEndX,
        firstEndY,
        firstEndZ,
      );
    }

    if (slot.ammoInMag === 0 && slot.ammoReserve > 0) {
      this.startReload();
    }
    this.emitHud();
  }

  private handleBotEliminated(
    bot: BotUnit,
    killerName: string,
    killerTeam: TeamId,
    killerIsLocal: boolean,
    weaponName: string,
    headshot: boolean,
  ): void {
    if (!this.matchConfig) return;
    bot.alive = false;
    bot.deaths += 1;
    bot.respawnTimer = this.matchConfig.mode === 'br' ? 9999 : 3.2;

    if (killerIsLocal) {
      this.kills += 1;
      this.streak += 1;
      if (headshot) this.headshots += 1;
      this.score += headshot ? 150 : 100;
      this.showKillToast(bot.name, headshot ? '+150 Headshot' : '+100 Elimination');
    }

    if (this.matchConfig.mode === 'tdm' || this.matchConfig.mode === 'multiplayer') {
      if (killerTeam === 'alpha') this.alphaScore += 1;
      else this.bravoScore += 1;
    }

    this.pushKillFeed(killerName, killerTeam, bot.name, bot.team, weaponName, headshot);
    this.checkScoreLimit();
  }

  private pushKillFeed(
    killer: string,
    killerTeam: TeamId,
    victim: string,
    victimTeam: TeamId,
    weaponName: string,
    headshot: boolean,
  ): void {
    this.killFeed.unshift({
      id: this.killFeedSeq++,
      killer,
      killerTeam,
      victim,
      victimTeam,
      weaponName,
      headshot,
      timeLeft: 4.5,
    });
    if (this.killFeed.length > 4) this.killFeed.length = 4;
  }

  private showKillToast(title: string, sub: string): void {
    this.killToast = title;
    this.killToastSub = sub;
    this.killToastTimer = 1.65;
  }

  private computeDamageAngle(fromX: number, fromZ: number): number {
    const dx = fromX - this.playerPos.x;
    const dz = fromZ - this.playerPos.z;
    const worldAngle = Math.atan2(dx, -dz);
    return worldAngle + this.playerYaw;
  }

  private damageLocalPlayer(amount: number, fromX: number, fromZ: number, attackerName: string, attackerTeam: TeamId, weaponName: string): void {
    if (!this.alive || this.matchEnded || !this.matchConfig) return;
    let rem = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, Math.ceil(rem * 0.55));
      this.armor -= absorbed;
      rem -= absorbed;
    }
    this.health = Math.max(0, this.health - rem);
    this.outOfCombatTimer = 0;
    this.damageFlash = Math.min(0.95, this.damageFlash + 0.45);
    this.damageAngle = this.computeDamageAngle(fromX, fromZ);
    this.shakeIntensity = Math.min(0.055, this.shakeIntensity + 0.015);
    this.sound.playDamage();

    if (this.health <= 0) {
      this.alive = false;
      this.deaths += 1;
      this.streak = 0;
      this.pushKillFeed(attackerName, attackerTeam, this.profile.username, this.matchConfig.team, weaponName, false);
      if (this.matchConfig.mode === 'tdm' || this.matchConfig.mode === 'multiplayer') {
        if (attackerTeam === 'alpha') this.alphaScore += 1;
        else this.bravoScore += 1;
      }
      if (this.matchConfig.mode === 'br') {
        const aliveEnemies = this.bots.filter((b) => b.alive).length;
        this.concludeMatch('Defeat', aliveEnemies + 1, 12);
      } else {
        this.respawnTimer = 2.8;
        this.checkScoreLimit();
      }
    }
    this.emitHud();
  }

  private checkScoreLimit(): void {
    if (!this.matchConfig || this.matchEnded) return;
    if (this.matchConfig.mode === 'tdm' || this.matchConfig.mode === 'multiplayer') {
      const limit = getModeDef(this.matchConfig.mode).scoreLimit;
      if (this.alphaScore >= limit || this.bravoScore >= limit) {
        const won =
          (this.matchConfig.team === 'alpha' && this.alphaScore > this.bravoScore) ||
          (this.matchConfig.team === 'bravo' && this.bravoScore > this.alphaScore);
        this.concludeMatch(this.alphaScore === this.bravoScore ? 'Draw' : won ? 'Victory' : 'Defeat');
      }
    } else if (this.matchConfig.mode === 'br') {
      const aliveBots = this.bots.filter((b) => b.alive).length;
      if (this.alive && aliveBots === 0) {
        this.concludeMatch('Victory', 1, 12);
      }
    }
  }

  private concludeMatch(
    outcome: 'Victory' | 'Defeat' | 'Draw' | 'Complete',
    placement?: number,
    totalPlayers?: number,
  ): void {
    if (this.matchEnded || !this.matchConfig) return;
    this.matchEnded = true;
    this.clearHeldInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    const won = outcome === 'Victory' || outcome === 'Complete';
    this.sound.playMatchEnd(won);

    const baseXp = outcome === 'Victory' ? 220 : outcome === 'Complete' ? 90 : 120;
    const xpEarned = baseXp + this.kills * 35 + this.headshots * 20 + this.targetsHit * 8;
    const creditsEarned = (outcome === 'Victory' ? 280 : 140) + this.kills * 30 + this.targetsHit * 10;
    const goldEarned = outcome === 'Victory' ? 25 : this.kills >= 5 ? 10 : 0;

    this.callbacks.onMatchEnd({
      mode: this.matchConfig.mode,
      mapId: this.matchConfig.mapId,
      outcome,
      alphaScore: this.alphaScore,
      bravoScore: this.bravoScore,
      placement,
      totalPlayers,
      kills: this.kills,
      deaths: this.deaths,
      headshots: this.headshots,
      score: this.score,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      targetsHit: this.targetsHit,
      xpEarned,
      creditsEarned,
      goldEarned,
      scoreboard: this.buildScoreboard(),
    });
  }

  private updateArena(dt: number): void {
    if (!this.arenaMap || !this.matchConfig) return;

    // Timers & decay
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.hitmarkerAlpha > 0) this.hitmarkerAlpha = Math.max(0, this.hitmarkerAlpha - dt * 5.2);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    if (this.killToastTimer > 0) {
      this.killToastTimer = Math.max(0, this.killToastTimer - dt);
      if (this.killToastTimer <= 0) {
        this.killToast = null;
        this.killToastSub = null;
      }
    }
    this.spreadBloom = THREE.MathUtils.damp(this.spreadBloom, 0, 10, dt);
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 14, dt);
    this.recoilKickZ = THREE.MathUtils.damp(this.recoilKickZ, 0, 16, dt);
    this.recoilKickX = THREE.MathUtils.damp(this.recoilKickX, 0, 16, dt);
    this.swapAnim = THREE.MathUtils.damp(this.swapAnim, 0, 11, dt);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0 && this.viewmodel?.weapon) {
        this.viewmodel.weapon.flashMesh.visible = false;
      }
    }
    if (this.muzzleLight && this.muzzleLight.intensity > 0) {
      this.muzzleLight.intensity = THREE.MathUtils.damp(this.muzzleLight.intensity, 0, 28, dt);
    }

    for (let i = this.killFeed.length - 1; i >= 0; i--) {
      this.killFeed[i].timeLeft -= dt;
      if (this.killFeed[i].timeLeft <= 0) this.killFeed.splice(i, 1);
    }

    // Match clock
    if (!this.matchEnded && this.timeRemaining > 0 && this.matchConfig.mode !== 'practice') {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        if (this.matchConfig.mode === 'br') {
          this.concludeMatch(this.alive ? 'Victory' : 'Defeat');
        } else {
          const won =
            (this.matchConfig.team === 'alpha' && this.alphaScore > this.bravoScore) ||
            (this.matchConfig.team === 'bravo' && this.bravoScore > this.alphaScore);
          this.concludeMatch(this.alphaScore === this.bravoScore ? 'Draw' : won ? 'Victory' : 'Defeat');
        }
      }
    }

    // Battle Royale shrinking safe zone
    let outsideZone = false;
    if (this.matchConfig.mode === 'br' && !this.matchEnded) {
      this.zoneRadius = Math.max(10, this.zoneRadius - dt * 0.55);
      this.arenaMap.safeZoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
      if (this.alive && Math.hypot(this.playerPos.x, this.playerPos.z) > this.zoneRadius) {
        outsideZone = true;
        this.zoneDamageAccum += dt * 7.5;
        if (this.zoneDamageAccum >= 5) {
          this.zoneDamageAccum -= 5;
          this.damageLocalPlayer(5, 0, 0, 'Safe Zone', 'bravo', 'Storm');
        }
      }
    }

    // Consume queued touch actions
    if (this.touchInput.lookDeltaX !== 0 || this.touchInput.lookDeltaY !== 0) {
      const sens =
        0.0042 *
        this.settings.sensitivity *
        THREE.MathUtils.lerp(1, this.settings.adsSensitivity, this.adsBlend);
      this.playerYaw -= this.touchInput.lookDeltaX * sens;
      const ySign = this.settings.invertY ? 1 : -1;
      this.playerPitch = THREE.MathUtils.clamp(
        this.playerPitch + this.touchInput.lookDeltaY * sens * ySign,
        -1.42,
        1.42,
      );
      this.touchInput.lookDeltaX = 0;
      this.touchInput.lookDeltaY = 0;
    }
    if (this.touchInput.jumpQueued) {
      this.jumpBufferTimer = 0.12;
      this.touchInput.jumpQueued = false;
    }
    if (this.touchInput.crouchQueued) {
      this.triggerCrouchOrSlide();
      this.touchInput.crouchQueued = false;
    }
    if (this.touchInput.reloadQueued) {
      this.startReload();
      this.touchInput.reloadQueued = false;
    }
    if (this.touchInput.swapSlot !== null) {
      this.switchWeaponSlot(this.touchInput.swapSlot);
      this.touchInput.swapSlot = null;
    }

    // Player update
    if (this.alive && !this.matchEnded) {
      this.updatePlayerMovement(dt);
      this.updatePlayerCombat(dt);
      this.checkMedkitPickups();

      // Out-of-combat health regeneration (TDM / Practice / Multiplayer)
      if (this.matchConfig.mode !== 'br') {
        this.outOfCombatTimer += dt;
        if (this.outOfCombatTimer > 4.2 && this.health < this.maxHealth) {
          this.health = Math.min(this.maxHealth, this.health + dt * 18);
        }
      }
    } else if (!this.matchEnded && this.matchConfig.mode !== 'br') {
      this.respawnTimer = Math.max(0, this.respawnTimer - dt);
      if (this.respawnTimer <= 0 && this.matchConfig.mode !== 'multiplayer') {
        this.respawnPlayer();
      }
    }

    // Update map props & weather
    this.arenaMap.update(dt, this.elapsed, this.playerPos);

    // Update AI bots
    if (!this.matchEnded) {
      this.updateBots(dt);
    }

    // Update remote multiplayer peers
    for (const r of this.remotes.values()) {
      r.pos.lerp(r.targetPos, 1 - Math.exp(-14 * dt));
      r.yaw = lerpAngle(r.yaw, r.targetYaw, 1 - Math.exp(-14 * dt));
      r.rig.root.position.copy(r.pos);
      r.rig.root.rotation.y = r.yaw;
      const spd = r.pos.distanceTo(r.targetPos) / Math.max(dt, 0.016);
      if (r.flashTimer > 0) r.flashTimer -= dt;
      if (r.fireRevealTimer > 0) r.fireRevealTimer -= dt;
      r.rig.animate(dt, this.elapsed, {
        speed: spd,
        crouch: r.stance === 'crouch' || r.stance === 'slide',
        alive: r.alive,
        firing: r.flashTimer > 0,
      });
    }

    // Update pooled tracers & sparks
    for (const tr of this.tracers) {
      if (tr.life <= 0) continue;
      tr.life -= dt;
      if (tr.life <= 0) tr.line.visible = false;
      else tr.mat.opacity = (tr.life / tr.maxLife) * 0.88;
    }
    for (const sp of this.sparks) {
      if (sp.life <= 0) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.mesh.visible = false;
      } else {
        sp.vel.y -= 16 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mat.opacity = sp.life / sp.maxLife;
      }
    }

    // Throttled 20Hz state broadcast in multiplayer
    if (this.matchConfig.mode === 'multiplayer') {
      this.netSendTimer += dt;
      if (this.netSendTimer >= 0.05) {
        this.netSendTimer = 0;
        this.callbacks.onNetSendState?.({
          x: this.playerPos.x,
          y: this.playerPos.y,
          z: this.playerPos.z,
          yaw: this.playerYaw,
          pitch: this.playerPitch,
          stance: this.getPlayerStance(),
          weaponId: this.slots[this.activeSlot]?.weaponId ?? 'vx47',
          alive: this.alive,
        });
      }
    }

    // Draw minimap at ~15Hz
    this.minimapTimer += dt;
    if (this.minimapTimer >= 0.065) {
      this.minimapTimer = 0;
      this.drawMinimap();
    }

    // Emit HUD snapshot at ~15Hz
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065 || outsideZone) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private getPlayerStance(): PlayerStance {
    if (!this.grounded) return 'air';
    if (this.slideTimer > 0) return 'slide';
    if (this.crouching) return 'crouch';
    const spd = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (spd > 6.8) return 'sprint';
    return 'stand';
  }

  private triggerCrouchOrSlide(): void {
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.grounded && !this.crouching && this.slideTimer <= 0 && this.slideCooldown <= 0 && horizSpeed > 6.0) {
      this.slideTimer = 0.56;
      this.slideCooldown = 1.05;
      this.slideDir.set(this.playerVel.x, 0, this.playerVel.z).normalize();
      this.sound.playSlide();
    } else if (this.slideTimer <= 0) {
      this.crouching = !this.crouching;
    }
  }

  private updatePlayerMovement(dt: number): void {
    const wDef = getWeapon(this.slots[this.activeSlot]?.weaponId ?? 'vx47');
    if (this.slideCooldown > 0) this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    let inputZ = 0;
    let inputX = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) inputZ += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) inputZ -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) inputX += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) inputX -= 1;

    inputX = THREE.MathUtils.clamp(inputX + this.touchInput.moveX, -1, 1);
    inputZ = THREE.MathUtils.clamp(inputZ + this.touchInput.moveY, -1, 1);

    const len = Math.hypot(inputX, inputZ);
    if (len > 1) {
      inputX /= len;
      inputZ /= len;
    }

    const wantsAds = this.settings.adsMode === 'toggle'
      ? this.adsToggled || this.touchInput.adsToggle
      : this.mouseDownRight || this.touchInput.adsToggle;
    const sprinting =
      (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.touchInput.sprint) &&
      inputZ > 0.35 &&
      !wantsAds &&
      !this.crouching &&
      this.slideTimer <= 0;

    _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      const slideSpeed = THREE.MathUtils.lerp(4.2, 11.4, this.slideTimer / 0.56);
      this.playerVel.x = this.slideDir.x * slideSpeed;
      this.playerVel.z = this.slideDir.z * slideSpeed;
    } else {
      let targetSpeed = 5.4;
      if (sprinting) targetSpeed = 8.4;
      else if (this.crouching) targetSpeed = 3.1;
      if (wantsAds) targetSpeed *= 0.65;
      targetSpeed *= wDef.moveSpeedMult;

      const wishX = (_forward.x * inputZ + _right.x * inputX) * targetSpeed;
      const wishZ = (_forward.z * inputZ + _right.z * inputX) * targetSpeed;
      const accel = this.grounded ? 14 : 4.2;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wishX, accel, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wishZ, accel, dt);
    }

    // Jump with coyote time & input buffer
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.playerVel.y = 7.4;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.crouching = false;
      this.slideTimer = 0;
    }

    // Gravity & position integrate
    this.playerVel.y -= 20.5 * dt;
    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;

    const eyeTarget = this.slideTimer > 0 ? 0.86 : this.crouching ? 1.08 : 1.66;
    this.resolveHorizontalCollisions(this.playerPos, 0.42, this.playerPos.y, eyeTarget + 0.16);

    this.playerPos.y += this.playerVel.y * dt;
    const floor = this.sampleFloorHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (this.playerPos.y <= floor) {
      if (!this.grounded && this.playerVel.y < -5) {
        this.sound.playFootstep(true);
      }
      this.playerPos.y = floor;
      this.playerVel.y = 0;
      this.grounded = true;
      this.coyoteTimer = 0.11;
    } else {
      this.grounded = false;
    }

    // Camera height, head-bob, slide/strafe tilt, FOV
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, eyeTarget, 12, dt);
    const horizSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.grounded && horizSpd > 0.6 && this.slideTimer <= 0) {
      this.bobPhase += dt * (sprinting ? 12.2 : 8.4);
      const side = Math.sin(this.bobPhase) >= 0 ? 1 : -1;
      if (side !== this.lastFootstepSide) {
        this.lastFootstepSide = side;
        if (!this.crouching) this.sound.playFootstep(sprinting);
      }
    }

    const bobY = this.grounded && this.slideTimer <= 0 ? Math.abs(Math.sin(this.bobPhase)) * Math.min(1, horizSpd / 6) * (0.045 * (1 - this.adsBlend * 0.7)) : 0;
    const bobX = this.grounded && this.slideTimer <= 0 ? Math.cos(this.bobPhase) * Math.min(1, horizSpd / 6) * (0.025 * (1 - this.adsBlend * 0.75)) : 0;

    const targetRoll = this.slideTimer > 0 ? -0.11 : -inputX * 0.022;
    this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 10, dt);

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;

    this.arenaCamera.position.set(
      this.playerPos.x + _right.x * bobX + shakeX,
      this.playerPos.y + this.currentEyeHeight + bobY + shakeY,
      this.playerPos.z + _right.z * bobX,
    );
    _euler.set(this.playerPitch + shakeY * 0.5, this.playerYaw + shakeX * 0.5, this.cameraRoll, 'YXZ');
    this.arenaCamera.quaternion.setFromEuler(_euler);

    const baseFov = this.settings.fov + (sprinting ? 6 : this.slideTimer > 0 ? 8 : 0);
    const targetFov = THREE.MathUtils.lerp(baseFov, wDef.adsFov, this.adsBlend);
    if (Math.abs(this.arenaCamera.fov - targetFov) > 0.02) {
      this.arenaCamera.fov = THREE.MathUtils.damp(this.arenaCamera.fov, targetFov, 14, dt);
      this.arenaCamera.updateProjectionMatrix();
    }

    // Viewmodel positioning (hip / ADS / sprint / reload / swap)
    if (this.viewmodel) {
      const hipX = 0.21;
      const hipY = -0.21;
      const hipZ = -0.35;
      const adsX = 0.0;
      const adsY = -0.098;
      const adsZ = -0.24;

      const sprintTilt = sprinting && !this.reloading ? 1 : 0;
      const reloadDrop = this.reloading ? Math.sin((1 - this.reloadTimer / wDef.reloadTime) * Math.PI) * 0.16 : 0;

      this.viewmodel.root.position.set(
        THREE.MathUtils.lerp(hipX, adsX, this.adsBlend) + bobX * 0.45 - sprintTilt * 0.04,
        THREE.MathUtils.lerp(hipY, adsY, this.adsBlend) - bobY * 0.4 - reloadDrop - this.swapAnim * 0.34,
        THREE.MathUtils.lerp(hipZ, adsZ, this.adsBlend) + this.recoilKickZ,
      );
      this.viewmodel.weaponPivot.rotation.set(
        this.recoilKickX - sprintTilt * 0.16 - (this.reloading ? 0.42 : 0) - this.swapAnim * 0.6,
        sprintTilt * 0.48 + (this.reloading ? 0.35 : 0),
        sprintTilt * 0.18 + (this.reloading ? -0.3 : 0),
      );
    }
  }

  private updatePlayerCombat(dt: number): void {
    const slot = this.slots[this.activeSlot];
    const def = getWeapon(slot.weaponId);

    const wantsAds =
      !this.reloading &&
      (this.settings.adsMode === 'toggle'
        ? this.adsToggled || this.touchInput.adsToggle
        : this.mouseDownRight || this.touchInput.adsToggle);
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, wantsAds ? 1 : 0, 14, dt);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        const needed = def.magSize - slot.ammoInMag;
        const take = Math.min(needed, slot.ammoReserve);
        slot.ammoInMag += take;
        slot.ammoReserve -= take;
        this.emitHud();
      }
    }

    const firing = this.mouseDownLeft || this.touchInput.fire;
    if (firing) {
      if (def.auto || this.mouseFireJustPressed || this.touchInput.fire) {
        this.tryFireWeapon();
      }
    }
    this.mouseFireJustPressed = false;
  }

  private checkMedkitPickups(): void {
    if (!this.arenaMap || !this.matchConfig) return;
    const needHeal = this.health < this.maxHealth || (this.matchConfig.mode === 'br' && this.armor < this.maxArmor);
    if (!needHeal) return;
    for (const p of this.arenaMap.pickups) {
      if (p.cooldown > 0) continue;
      if (Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z) < 1.55) {
        p.cooldown = 16;
        p.group.visible = false;
        this.health = Math.min(this.maxHealth, this.health + 50);
        if (this.matchConfig.mode === 'br') {
          this.armor = Math.min(this.maxArmor, this.armor + 25);
        }
        this.sound.playHeal();
        this.showKillToast('Medkit', '+50 Health Restored');
        this.emitHud();
      }
    }
  }

  private updateBots(dt: number): void {
    if (!this.arenaMap || !this.matchConfig) return;
    const isBR = this.matchConfig.mode === 'br';
    const isPractice = this.matchConfig.mode === 'practice';

    for (const bot of this.bots) {
      if (bot.flashTimer > 0) {
        bot.flashTimer -= dt;
        if (bot.flashTimer <= 0 && bot.rig.weapon) bot.rig.weapon.flashMesh.visible = false;
      }
      if (bot.fireRevealTimer > 0) bot.fireRevealTimer -= dt;
      if (bot.alertTimer > 0) bot.alertTimer -= dt;

      if (!bot.alive) {
        if (!isBR) {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            const pool = bot.team === 'alpha' ? this.arenaMap.spawnsAlpha : this.arenaMap.spawnsBravo;
            const sp = pool[Math.floor(Math.random() * pool.length)];
            bot.pos.copy(sp);
            bot.pos.x += (Math.random() - 0.5) * 4;
            bot.pos.y = this.sampleFloorHeight(bot.pos.x, bot.pos.z, 1);
            bot.health = bot.maxHealth;
            bot.alive = true;
            bot.waypoint = this.pickPatrolPoint();
            bot.rig.updateLabel(bot.name, bot.team, 1, bot.isAlly);
          }
        }
        bot.rig.animate(dt, this.elapsed, { speed: 0, crouch: false, alive: false, firing: false });
        continue;
      }

      // BR safe zone damage for bots
      if (isBR && Math.hypot(bot.pos.x, bot.pos.z) > this.zoneRadius) {
        bot.health -= dt * 8;
        if (bot.health <= 0) {
          this.handleBotEliminated(bot, 'Safe Zone', 'bravo', false, 'Storm', false);
          continue;
        }
      }

      // Find nearest visible hostile target
      let targetPos: THREE.Vector3 | null = null;
      let targetIsPlayer = false;
      let targetBot: BotUnit | null = null;
      let bestDist = 42;

      const eyeY = bot.pos.y + 1.5;

      if (this.alive && (isBR || !bot.isAlly)) {
        const d = bot.pos.distanceTo(this.playerPos);
        if (d < bestDist && this.hasLineOfSight(bot.pos.x, eyeY, bot.pos.z, this.playerPos.x, this.playerPos.y + 1.35, this.playerPos.z)) {
          bestDist = d;
          targetPos = this.playerPos;
          targetIsPlayer = true;
        }
      }

      for (const other of this.bots) {
        if (!other.alive || other.id === bot.id) continue;
        if (!isBR && other.team === bot.team) continue;
        const d = bot.pos.distanceTo(other.pos);
        if (d < bestDist && this.hasLineOfSight(bot.pos.x, eyeY, bot.pos.z, other.pos.x, other.pos.y + 1.35, other.pos.z)) {
          bestDist = d;
          targetPos = other.pos;
          targetIsPlayer = false;
          targetBot = other;
        }
      }

      let moveSpeed = 0;

      if (targetPos) {
        // Engage: face target, strafe, fire bursts
        const dx = targetPos.x - bot.pos.x;
        const dz = targetPos.z - bot.pos.z;
        const desiredYaw = Math.atan2(-dx, -dz);
        bot.yaw = lerpAngle(bot.yaw, desiredYaw, 1 - Math.exp(-8 * dt));

        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeDir *= -1;
          bot.strafeTimer = 1.1 + Math.random() * 1.4;
        }

        _right.set(Math.cos(bot.yaw), 0, -Math.sin(bot.yaw));
        _forward.set(-Math.sin(bot.yaw), 0, -Math.cos(bot.yaw));
        const approach = bestDist > 18 ? 0.55 : bestDist < 8 ? -0.4 : 0;
        const spd = isPractice ? 2.4 : 3.2;
        bot.pos.x += (_right.x * bot.strafeDir * 0.75 + _forward.x * approach) * spd * dt;
        bot.pos.z += (_right.z * bot.strafeDir * 0.75 + _forward.z * approach) * spd * dt;
        moveSpeed = spd;

        bot.fireCooldown -= dt;
        if (bot.fireCooldown <= 0) {
          const wDef = getWeapon(bot.weaponId);
          bot.burstLeft--;
          bot.fireCooldown = bot.burstLeft > 0 ? (isPractice ? 0.28 : 0.2) : (isPractice ? 1.55 : 1.05) + Math.random() * 0.65;
          if (bot.burstLeft <= 0) bot.burstLeft = 3 + Math.floor(Math.random() * 2);

          bot.flashTimer = 0.06;
          bot.fireRevealTimer = 2.6;
          if (bot.rig.weapon) {
            bot.rig.weapon.flashMesh.visible = true;
            bot.rig.weapon.flashMesh.rotation.z = Math.random() * Math.PI * 2;
          }

          _v1.set(bot.pos.x + _forward.x * 0.55, bot.pos.y + 1.38, bot.pos.z + _forward.z * 0.55);
          const inaccuracy = isPractice ? 1.7 : 1.05;
          _v2.set(
            targetPos.x + (Math.random() - 0.5) * inaccuracy,
            targetPos.y + 1.15 + (Math.random() - 0.5) * 0.7,
            targetPos.z + (Math.random() - 0.5) * inaccuracy,
          );
          this.spawnTracer(_v1, _v2, bot.isAlly ? '#93c5fd' : '#ff9478');
          const playerDist = this.playerPos.distanceTo(bot.pos);
          if (playerDist < 55) {
            this.sound.playGunshot(wDef.category, wDef.id === 'kestrel_m9', playerDist);
          }

          // Probabilistic fair hit check scaled by distance
          const hitChance = THREE.MathUtils.clamp(
            (isPractice ? 0.16 : targetIsPlayer ? 0.27 : 0.34) * (1 - bestDist / 65),
            0.06,
            0.42,
          );
          if (Math.random() < hitChance) {
            const dmg = isPractice ? 6 : targetIsPlayer ? Math.round(8 + Math.random() * 6) : Math.round(14 + Math.random() * 10);
            if (targetIsPlayer) {
              this.damageLocalPlayer(dmg, bot.pos.x, bot.pos.z, bot.name, bot.team, wDef.name);
            } else if (targetBot && targetBot.alive) {
              targetBot.health = Math.max(0, targetBot.health - dmg);
              targetBot.rig.triggerHitFlash();
              targetBot.rig.updateLabel(targetBot.name, targetBot.team, targetBot.health / targetBot.maxHealth, targetBot.isAlly);
              if (targetBot.health <= 0) {
                bot.kills += 1;
                bot.score += 100;
                this.handleBotEliminated(targetBot, bot.name, bot.team, false, wDef.name, false);
              }
            }
          }
        }
      } else {
        // Patrol toward waypoint (pull inward in BR)
        bot.repathTimer -= dt;
        const dx = bot.waypoint.x - bot.pos.x;
        const dz = bot.waypoint.z - bot.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.8 || bot.repathTimer <= 0) {
          bot.waypoint = this.pickPatrolPoint();
          bot.repathTimer = 4 + Math.random() * 4;
        } else {
          const desiredYaw = Math.atan2(-dx, -dz);
          bot.yaw = lerpAngle(bot.yaw, desiredYaw, 1 - Math.exp(-6 * dt));
          const spd = 4.1;
          bot.pos.x += (dx / dist) * spd * dt;
          bot.pos.z += (dz / dist) * spd * dt;
          moveSpeed = spd;
        }
      }

      this.resolveHorizontalCollisions(bot.pos, 0.44, bot.pos.y, 1.8);
      bot.pos.y = this.sampleFloorHeight(bot.pos.x, bot.pos.z, bot.pos.y + 0.3);
      bot.rig.root.position.copy(bot.pos);
      bot.rig.root.rotation.y = bot.yaw;
      bot.rig.animate(dt, this.elapsed, {
        speed: moveSpeed,
        crouch: false,
        alive: true,
        firing: bot.flashTimer > 0,
      });
    }
  }

  private drawMinimap(): void {
    const canvas = this.minimapCanvas;
    if (!canvas || !this.arenaMap || !this.matchConfig) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const half = this.arenaMap.playableHalf;
    const toX = (wx: number) => ((wx + half) / (half * 2)) * w;
    const toY = (wz: number) => ((wz + half) / (half * 2)) * h;

    ctx.fillStyle = this.arenaMap.minimapBg;
    ctx.fillRect(0, 0, w, h);

    // Roads
    for (const r of this.arenaMap.roadRects) {
      ctx.fillStyle = r.color;
      ctx.fillRect(toX(r.x - r.w / 2), toY(r.z - r.d / 2), (r.w / (half * 2)) * w, (r.d / (half * 2)) * h);
    }

    // Buildings & tall cover
    ctx.fillStyle = this.arenaMap.minimapWall;
    for (const c of this.arenaMap.colliders) {
      if (c.maxY < 1.2) continue;
      ctx.fillRect(toX(c.minX), toY(c.minZ), Math.max(2, ((c.maxX - c.minX) / (half * 2)) * w), Math.max(2, ((c.maxZ - c.minZ) / (half * 2)) * h));
    }

    // BR safe zone ring
    if (this.matchConfig.mode === 'br') {
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, (this.zoneRadius / (half * 2)) * w, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Medkits
    ctx.fillStyle = '#22c55e';
    for (const p of this.arenaMap.pickups) {
      if (p.cooldown > 0) continue;
      ctx.fillRect(toX(p.x) - 2, toY(p.z) - 2, 4, 4);
    }

    // Bots
    for (const b of this.bots) {
      if (!b.alive) continue;
      const showEnemy = b.fireRevealTimer > 0 || b.pos.distanceTo(this.playerPos) < 22;
      if (b.isAlly && this.matchConfig.mode !== 'br') {
        ctx.fillStyle = '#3b82f6';
        ctx.beginPath();
        ctx.arc(toX(b.pos.x), toY(b.pos.z), 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (showEnemy) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(toX(b.pos.x), toY(b.pos.z), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Remote peers
    for (const r of this.remotes.values()) {
      if (!r.alive) continue;
      if (r.isAlly || r.fireRevealTimer > 0) {
        ctx.fillStyle = r.isAlly ? '#60a5fa' : '#ef4444';
        ctx.beginPath();
        ctx.arc(toX(r.pos.x), toY(r.pos.z), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Local player arrow
    if (this.alive) {
      const px = toX(this.playerPos.x);
      const py = toY(this.playerPos.z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-this.playerYaw);
      ctx.fillStyle = '#f0a830';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private buildScoreboard(): ScoreboardRow[] {
    if (!this.matchConfig) return [];
    const rows: ScoreboardRow[] = [
      {
        id: 'local',
        name: this.profile.username,
        avatarId: this.profile.avatarId,
        team: this.matchConfig.team,
        isLocal: true,
        isBot: false,
        kills: this.kills,
        deaths: this.deaths,
        assists: 0,
        score: this.score,
        alive: this.alive,
      },
    ];
    for (const r of this.remotes.values()) {
      rows.push({
        id: r.id,
        name: r.name,
        avatarId: r.avatarId,
        team: r.team,
        isLocal: false,
        isBot: false,
        kills: r.kills,
        deaths: r.deaths,
        assists: 0,
        score: r.score,
        alive: r.alive,
      });
    }
    for (const b of this.bots) {
      rows.push({
        id: b.id,
        name: b.name,
        avatarId: b.avatarId,
        team: b.team,
        isLocal: false,
        isBot: true,
        kills: b.kills,
        deaths: b.deaths,
        assists: b.assists,
        score: b.score,
        alive: b.alive,
      });
    }
    rows.sort((a, b) => b.score - a.score || b.kills - a.kills || a.deaths - b.deaths);
    return rows;
  }

  private emitHud(): void {
    if (!this.matchConfig) return;
    const slot = this.slots[this.activeSlot] ?? { weaponId: 'vx47', ammoInMag: 30, ammoReserve: 120 };
    const def = getWeapon(slot.weaponId);
    const modeDef = getModeDef(this.matchConfig.mode);
    const aliveBots = this.bots.filter((b) => b.alive).length;
    const aliveCount = (this.alive ? 1 : 0) + aliveBots;
    const horizSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
    const spreadPx = THREE.MathUtils.lerp(
      8 + horizSpd * 1.4 + this.spreadBloom * 320,
      2 + this.spreadBloom * 90,
      this.adsBlend,
    );

    this.callbacks.onHudUpdate({
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      armor: Math.ceil(this.armor),
      maxArmor: this.maxArmor,
      alive: this.alive,
      respawnTimer: this.respawnTimer,
      stance: this.getPlayerStance(),
      ads: this.adsBlend > 0.45,
      weaponSlot: this.activeSlot,
      weaponId: def.id,
      weaponName: def.name,
      ammoInMag: slot.ammoInMag,
      ammoReserve: slot.ammoReserve,
      magSize: def.magSize,
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - Math.max(0, this.reloadTimer) / def.reloadTime : 0,
      crosshairSpread: spreadPx,
      hitmarker: this.hitmarker,
      hitmarkerAlpha: this.hitmarkerAlpha,
      damageFlash: this.damageFlash,
      damageAngle: this.damageAngle,
      outsideZone:
        this.matchConfig.mode === 'br' && Math.hypot(this.playerPos.x, this.playerPos.z) > this.zoneRadius,
      zoneRadius: Math.round(this.zoneRadius),
      aliveCount,
      totalCount: 1 + this.bots.length,
      alphaScore: this.alphaScore,
      bravoScore: this.bravoScore,
      scoreLimit: modeDef.scoreLimit,
      timeRemaining: this.timeRemaining,
      kills: this.kills,
      deaths: this.deaths,
      streak: this.streak,
      targetsHit: this.targetsHit,
      killToast: this.killToast,
      killToastSub: this.killToastSub,
      killFeed: [...this.killFeed],
      pointerLocked: this.pointerLocked,
      scoreboard: this.buildScoreboard(),
    });
  }

  private clearHeldInputs(): void {
    this.heldKeys.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.mouseFireJustPressed = false;
    this.draggingLobby = false;
    this.draggingArenaFallback = false;
    this.touchInput.moveX = 0;
    this.touchInput.moveY = 0;
    this.touchInput.sprint = false;
    this.touchInput.fire = false;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    } else if (!this.paused) {
      this.elapsed += dt;
      if (this.activeMode === 'lobby') {
        this.lobbyScene.update(dt, this.elapsed);
      } else if (this.arenaMap) {
        this.updateArena(dt);
      }
    }

    if (this.activeMode === 'lobby') {
      this.renderer.render(this.lobbyScene.scene, this.lobbyScene.camera);
    } else if (this.arenaMap) {
      this.renderer.render(this.arenaMap.scene, this.arenaCamera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  };

  // --- DOM Event Handlers ---
  private onResize = (): void => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.lobbyScene.resize(w / h);
    this.arenaCamera.aspect = w / h;
    this.arenaCamera.updateProjectionMatrix();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.activeMode !== 'arena') return;
    if (e.code === 'KeyP' || (e.code === 'Escape' && !this.pointerLocked)) {
      if (!this.paused && !this.matchEnded) {
        this.callbacks.onPauseRequest();
      }
      return;
    }
    if (this.paused || this.matchEnded) return;
    if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (e.code === 'Space') this.jumpBufferTimer = 0.12;
      if (e.code === 'KeyC' || e.code === 'ControlLeft') this.triggerCrouchOrSlide();
      if (e.code === 'KeyR') this.startReload();
      if (e.code === 'Digit1') this.switchWeaponSlot(0);
      if (e.code === 'Digit2') this.switchWeaponSlot(1);
      if (e.code === 'Digit3') this.switchWeaponSlot(2);
      if (e.code === 'KeyQ') this.switchWeaponSlot((this.activeSlot + 1) % this.slots.length);
    }
    this.heldKeys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private onBlur = (): void => {
    this.clearHeldInputs();
  };

  private onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLocked = locked;
    if (!locked && this.activeMode === 'arena') {
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.emitHud();
    } else if (locked && this.activeMode === 'arena') {
      this.emitHud();
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.activeMode === 'arena' && !this.paused && !this.matchEnded) {
      if (this.pointerLocked) {
        const sens =
          0.0022 *
          this.settings.sensitivity *
          THREE.MathUtils.lerp(1, this.settings.adsSensitivity, this.adsBlend);
        this.playerYaw -= e.movementX * sens;
        const ySign = this.settings.invertY ? 1 : -1;
        this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + e.movementY * sens * ySign, -1.42, 1.42);
      } else if (this.draggingArenaFallback) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        const sens = 0.004 * this.settings.sensitivity;
        this.playerYaw -= dx * sens;
        const ySign = this.settings.invertY ? 1 : -1;
        this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + dy * sens * ySign, -1.42, 1.42);
      }
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (e.pointerType === 'touch' && this.activeMode === 'arena') return; // Handled by TouchControls
    if (this.activeMode === 'lobby' && this.lobbyDragAllowed && e.button === 0) {
      this.draggingLobby = true;
      this.lastPointerX = e.clientX;
      return;
    }
    if (this.activeMode === 'arena' && !this.paused && !this.matchEnded) {
      if (e.button === 0) {
        if (!this.pointerLocked) {
          this.requestPointerLock();
          this.draggingArenaFallback = true;
          this.lastPointerX = e.clientX;
          this.lastPointerY = e.clientY;
        }
        this.mouseDownLeft = true;
        this.mouseFireJustPressed = true;
      } else if (e.button === 2) {
        if (this.settings.adsMode === 'toggle') {
          this.adsToggled = !this.adsToggled;
        } else {
          this.mouseDownRight = true;
        }
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.draggingLobby && this.activeMode === 'lobby') {
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      this.lobbyScene.rotateBy(dx);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.draggingLobby = false;
    this.draggingArenaFallback = false;
    if (e.button === 0) this.mouseDownLeft = false;
    if (e.button === 2) this.mouseDownRight = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.activeMode !== 'arena' || this.paused || !this.alive) return;
    if (Math.abs(e.deltaY) < 4) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.switchWeaponSlot((this.activeSlot + dir + this.slots.length) % this.slots.length);
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.activeMode === 'arena') e.preventDefault();
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextLost(false);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.cleanupArena();
    this.lobbyScene.dispose();
    this.textures.dispose();
    this.envMap.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function segmentIntersectsBox(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  b: BoxCollider,
): boolean {
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ox < b.minX || ox > b.maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (b.minX - ox) * inv;
    let t2 = (b.maxX - ox) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  if (Math.abs(dy) < 1e-6) {
    if (oy < b.minY || oy > b.maxY) return false;
  } else {
    const inv = 1 / dy;
    let t1 = (b.minY - oy) * inv;
    let t2 = (b.maxY - oy) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (oz < b.minZ || oz > b.maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (b.minZ - oz) * inv;
    let t2 = (b.maxZ - oz) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  return true;
}

// Keep unused _up referenced if needed in extensions
void _up;
