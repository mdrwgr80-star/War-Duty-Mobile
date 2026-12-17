import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { buildCharacterRig, type CharacterRig } from '../models/character';
import type { TextureLibrary } from '../textures';
import type { LobbyCameraPreset, OperatorId, OperatorSkinId, WeaponSkinId } from '../types';

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

const CAMERA_PRESETS: Record<LobbyCameraPreset, { pos: [number, number, number]; look: [number, number, number]; fov: number }> = {
  lobby: { pos: [0.22, 1.62, 4.35], look: [0.0, 1.12, 0.0], fov: 38 },
  operators: { pos: [-0.95, 1.56, 3.35], look: [0.46, 1.24, 0.0], fov: 36 },
  loadout: { pos: [-0.72, 1.38, 2.38], look: [0.36, 1.18, 0.05], fov: 35 },
  shop: { pos: [-0.45, 1.48, 4.55], look: [0.0, 1.08, 0.0], fov: 40 },
  matchmaking: { pos: [0.95, 1.72, 4.8], look: [0.0, 1.12, 0.0], fov: 40 },
  zen: { pos: [0.0, 1.5, 3.85], look: [0.0, 1.08, 0.0], fov: 38 },
};

export class LobbyScene {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  private textures: TextureLibrary;
  private turntable: THREE.Group;
  private operatorRig: CharacterRig | null = null;
  private dustPoints: THREE.Points;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  private preset: LobbyCameraPreset = 'lobby';
  private currentLook = new THREE.Vector3(0, 1.12, 0);
  private targetYaw = Math.PI; // operator models face -Z, rotating by PI faces camera (+Z)
  private currentYaw = Math.PI;
  private currentOpId: OperatorId = 'ghostline';
  private currentOpSkin: OperatorSkinId = 'standard';
  private currentWeaponId = 'vx47';
  private currentWeaponSkin: WeaponSkinId = 'matte';
  private platformTopY = 0.22;

  constructor(
    textures: TextureLibrary,
    envMap: THREE.Texture,
    isSoftwareGl: boolean,
    aspect: number,
  ) {
    this.textures = textures;
    this.scene = new THREE.Scene();
    this.scene.environment = envMap;
    this.scene.background = new THREE.Color('#2b3036');
    this.scene.fog = new THREE.Fog('#5e4c3b', 18, 95);

    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 220);
    this.camera.position.set(0.22, 1.62, 4.35);
    this.camera.lookAt(this.currentLook);

    this.turntable = new THREE.Group();
    this.scene.add(this.turntable);

    this.setupLighting(isSoftwareGl);
    this.buildEnvironment();
    this.dustPoints = this.buildDustMotes();
    this.scene.add(this.dustPoints);
  }

  private track<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private setupLighting(isSoftwareGl: boolean): void {
    // Cool sky / warm hangar concrete bounce hemisphere
    const hemi = new THREE.HemisphereLight('#9ec2e6', '#4a3d31', 0.95);
    hemi.position.set(0, 18, 0);
    this.scene.add(hemi);

    // Warm golden-hour key light streaming in from hangar bay & front-right
    const key = new THREE.DirectionalLight('#ffd7a1', 2.4);
    key.position.set(5.5, 8.5, 6.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 28;
    const d = 6.5;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    // Cool steel rim light from behind-left to carve the operator silhouette
    const rim = new THREE.DirectionalLight('#7db6f0', 1.45);
    rim.position.set(-5.2, 4.4, -4.8);
    this.scene.add(rim);

    // Warm sunset backlight from the open hangar door behind the operator
    const backSun = new THREE.DirectionalLight('#ff9e4a', 1.35);
    backSun.position.set(2.0, 2.8, -14);
    this.scene.add(backSun);

    // Soft studio overhead fill strip (skipped on software WebGL per Three.js guideline)
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topStrip = new THREE.RectAreaLight('#fff0dc', 3.2, 4.2, 1.4);
      topStrip.position.set(0, 4.6, 1.8);
      topStrip.lookAt(0, 1.2, 0);
      this.scene.add(topStrip);
    }
  }

  private buildEnvironment(): void {
    // Sky dome (golden-hour sunset visible through the open rear hangar bay)
    const skyMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.textures.getSkyDome('#2f4868', '#9c6e4b', '#e6a562', 'rgba(255,192,102,0.75)'),
        side: THREE.BackSide,
        fog: false,
      }),
    );
    const sky = new THREE.Mesh(this.track(new THREE.SphereGeometry(140, 28, 16)), skyMat);
    sky.rotation.y = Math.PI * 0.5;
    this.scene.add(sky);

    // Hangar concrete floor
    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.getConcrete('#383e45', 10, 10, true),
        roughness: 0.72,
        metalness: 0.14,
      }),
    );
    const floor = new THREE.Mesh(this.track(new THREE.PlaneGeometry(34, 34)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Extended outdoor runway apron beyond the open bay
    const apronMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.getTerrain('#9b7c57', '#7b5f3f', 26),
        roughness: 0.94,
        metalness: 0.0,
      }),
    );
    const apron = new THREE.Mesh(this.track(new THREE.PlaneGeometry(240, 160)), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, -0.04, -90);
    this.scene.add(apron);

    // Runway stripe stretching out of hangar
    const runwayMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.getAsphalt(1, 16, true),
        roughness: 0.8,
        metalness: 0.05,
      }),
    );
    const runway = new THREE.Mesh(this.track(new THREE.PlaneGeometry(12, 110)), runwayMat);
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(-1.5, 0.01, -68);
    this.scene.add(runway);

    // Distant sandstone mountain ridges outside the open bay
    const ridgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6b533e',
        roughness: 0.95,
        metalness: 0.0,
        flatShading: true,
      }),
    );
    const ridgeSpecs: [number, number, number, number, number][] = [
      [-48, -68, 36, 18, 1],
      [-18, -74, 34, 23, 0.8],
      [14, -72, 38, 21, 1.2],
      [46, -66, 36, 19, 0.5],
      [0, -82, 42, 16, 2.1],
    ];
    for (const [rx, rz, rad, h, rot] of ridgeSpecs) {
      const m = new THREE.Mesh(this.track(new THREE.ConeGeometry(rad, h, 7)), ridgeMat);
      m.position.set(rx, h * 0.44, rz);
      m.rotation.y = rot;
      m.scale.set(1.45, 1, 0.72);
      this.scene.add(m);
    }

    // Beveled circular rotating turntable platform (LatheGeometry)
    const lathePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.46, 0.0),
      new THREE.Vector2(1.38, 0.14),
      new THREE.Vector2(1.26, 0.22),
      new THREE.Vector2(0.0, 0.22),
    ];
    const baseRimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1f242a',
        metalness: 0.78,
        roughness: 0.34,
      }),
    );
    const platformBase = new THREE.Mesh(this.track(new THREE.LatheGeometry(lathePts, 48)), baseRimMat);
    platformBase.receiveShadow = true;
    platformBase.castShadow = true;
    this.turntable.add(platformBase);

    const topMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.getTurntableTop(),
        roughness: 0.62,
        metalness: 0.22,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    const topDisc = new THREE.Mesh(this.track(new THREE.CircleGeometry(1.25, 48)), topMat);
    topDisc.rotation.x = -Math.PI / 2;
    topDisc.position.y = this.platformTopY + 0.002;
    topDisc.receiveShadow = true;
    this.turntable.add(topDisc);

    // Subtle amber accent ring around turntable bezel
    const ringMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f0a830',
        emissive: '#f0a830',
        emissiveIntensity: 0.95,
        roughness: 0.25,
        metalness: 0.5,
      }),
    );
    const accentRing = new THREE.Mesh(this.track(new THREE.TorusGeometry(1.31, 0.014, 10, 64)), ringMat);
    accentRing.rotation.x = Math.PI / 2;
    accentRing.position.y = 0.19;
    this.scene.add(accentRing);

    // Contact shadow beneath operator boots
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.textures.getContactShadow(),
        transparent: true,
        depthWrite: false,
        opacity: 0.6,
      }),
    );
    const contact = new THREE.Mesh(this.track(new THREE.PlaneGeometry(1.2, 1.2)), shadowMat);
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = this.platformTopY + 0.005;
    this.scene.add(contact);

    // Hangar steel columns & corrugated side walls
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#262c33', metalness: 0.72, roughness: 0.42 }),
    );
    const wallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.getCorrugated('#363d45'),
        metalness: 0.42,
        roughness: 0.62,
      }),
    );
    const roofMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1c2026', metalness: 0.55, roughness: 0.65 }),
    );

    // Side walls at x = ±9.2
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.4, 7.6, 22)), wallMat);
      wall.position.set(side * 9.2, 3.8, -1.5);
      wall.receiveShadow = true;
      this.scene.add(wall);

      // Steel pillars
      for (const pz of [-11, -5.5, 0, 5.5]) {
        const pillar = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.65, 7.8, 0.65)), steelMat);
        pillar.position.set(side * 8.7, 3.9, pz);
        pillar.castShadow = true;
        this.scene.add(pillar);
      }
    }

    // Rear open bay header beam + roof beams
    const header = new THREE.Mesh(this.track(new THREE.BoxGeometry(19, 1.9, 0.9)), steelMat);
    header.position.set(0, 6.85, -11);
    this.scene.add(header);

    const roof = new THREE.Mesh(this.track(new THREE.BoxGeometry(19.4, 0.4, 22)), roofMat);
    roof.position.set(0, 7.8, -1.5);
    this.scene.add(roof);

    for (const pz of [-11, -5.5, 0, 5.5]) {
      const beam = new THREE.Mesh(this.track(new THREE.BoxGeometry(18.2, 0.42, 0.42)), steelMat);
      beam.position.set(0, 7.2, pz);
      this.scene.add(beam);
    }

    // Overhead warm light fixtures
    const lampMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#ffecd0' }),
    );
    for (const lx of [-3.6, 0, 3.6]) {
      const housing = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.1, 0.14, 0.42)), steelMat);
      housing.position.set(lx, 6.95, 0.2);
      this.scene.add(housing);
      const bulb = new THREE.Mesh(this.track(new THREE.PlaneGeometry(1.9, 0.28)), lampMat);
      bulb.rotation.x = Math.PI / 2;
      bulb.position.set(lx, 6.87, 0.2);
      this.scene.add(bulb);
    }

    // Hangar floor tactical props (composite crates, olive shipping container, radar console, painted caution strips)
    const crateMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: this.textures.getCrate(), roughness: 0.85, metalness: 0.05 }),
    );
    const addCrate = (x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => {
      const m = new THREE.Mesh(this.track(new THREE.BoxGeometry(sx, sy, sz)), crateMat);
      m.position.set(x, y + sy / 2, z);
      m.rotation.y = ry;
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    };
    addCrate(-4.8, 0, -4.6, 1.35, 1.1, 1.35, 0.18);
    addCrate(-3.4, 0, -5.2, 1.05, 0.9, 1.05, -0.22);
    addCrate(-4.6, 1.1, -4.6, 0.92, 0.8, 0.92, 0.42);
    addCrate(4.9, 0, -3.2, 1.1, 0.85, 1.1, -0.15);

    // Olive shipping container on right side
    const contMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.getCorrugated('#4b5742'),
        roughness: 0.68,
        metalness: 0.35,
      }),
    );
    const cont = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.5, 2.55, 6.0)), contMat);
    cont.position.set(6.4, 1.275, -6.2);
    cont.rotation.y = -0.16;
    cont.castShadow = true;
    cont.receiveShadow = true;
    this.scene.add(cont);

    // Tactical armored utility silhouette outside left bay
    const vehGroup = new THREE.Group();
    const vehMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#454a3f', roughness: 0.62, metalness: 0.3 }),
    );
    const wheelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#17191c', roughness: 0.9, metalness: 0.05 }),
    );
    const hull = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.3, 1.05, 4.9)), vehMat);
    hull.position.y = 1.05;
    vehGroup.add(hull);
    const cab = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.1, 0.85, 2.7)), vehMat);
    cab.position.set(0, 1.95, 0.15);
    vehGroup.add(cab);
    for (const wx of [-1.15, 1.15]) {
      for (const wz of [-1.55, 1.55]) {
        const w = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.55, 0.55, 0.42, 14)), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.55, wz);
        vehGroup.add(w);
      }
    }
    vehGroup.position.set(-5.8, 0, -17.5);
    vehGroup.rotation.y = 0.42;
    this.scene.add(vehGroup);

    // Radar/weapon console on left foreground background
    const consoleGroup = new THREE.Group();
    const desk = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.7, 0.95, 0.85)), steelMat);
    desk.position.y = 0.475;
    consoleGroup.add(desk);
    const screenMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#3b82f6' }),
    );
    const monitor = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.1, 0.58, 0.06)), steelMat);
    monitor.position.set(0, 1.32, 0.1);
    monitor.rotation.x = -0.15;
    consoleGroup.add(monitor);
    const glow = new THREE.Mesh(this.track(new THREE.PlaneGeometry(0.98, 0.46)), screenMat);
    glow.position.set(0, 1.32, 0.135);
    glow.rotation.x = -0.15;
    consoleGroup.add(glow);
    consoleGroup.position.set(-4.3, 0, -1.8);
    consoleGroup.rotation.y = 0.62;
    this.scene.add(consoleGroup);

    // Subtle yellow floor safety lines
    const lineMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#c98e2c',
        transparent: true,
        opacity: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    const bayLine = new THREE.Mesh(this.track(new THREE.PlaneGeometry(17, 0.16)), lineMat);
    bayLine.rotation.x = -Math.PI / 2;
    bayLine.position.set(0, 0.015, -10.5);
    this.scene.add(bayLine);
  }

  private buildDustMotes(): THREE.Points {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = 0.4 + Math.random() * 5.2;
      positions[i * 3 + 2] = -10 + Math.random() * 14;
    }
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = this.trackMat(
      new THREE.PointsMaterial({
        color: '#ffd9a8',
        size: 0.055,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    return new THREE.Points(geo, mat);
  }

  public setOperator(
    operatorId: OperatorId,
    skinId: OperatorSkinId,
    weaponId: string,
    weaponSkinId: WeaponSkinId,
  ): void {
    const needRebuild =
      !this.operatorRig || this.currentOpId !== operatorId || this.currentOpSkin !== skinId;

    this.currentOpId = operatorId;
    this.currentOpSkin = skinId;
    this.currentWeaponId = weaponId;
    this.currentWeaponSkin = weaponSkinId;

    if (needRebuild) {
      if (this.operatorRig) {
        this.turntable.remove(this.operatorRig.root);
        this.operatorRig.dispose();
      }
      this.operatorRig = buildCharacterRig(operatorId, skinId, weaponId, weaponSkinId, this.textures, {
        castShadow: true,
      });
      this.operatorRig.root.position.set(0, this.platformTopY, 0);
      this.turntable.add(this.operatorRig.root);
    } else if (this.operatorRig) {
      this.operatorRig.setWeapon(weaponId, weaponSkinId);
    }
  }

  public setCameraPreset(preset: LobbyCameraPreset): void {
    this.preset = preset;
    if (preset === 'loadout') {
      this.targetYaw = Math.PI - 0.48;
    } else if (preset === 'operators') {
      this.targetYaw = Math.PI + 0.18;
    } else if (preset === 'lobby') {
      this.targetYaw = Math.PI - 0.12;
    }
  }

  public rotateBy(deltaX: number): void {
    this.targetYaw += deltaX * 0.0085;
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public update(dt: number, elapsed: number): void {
    const spec = CAMERA_PRESETS[this.preset];
    // Adjust camera distance slightly on narrow portrait mobile screens so operator fits head-to-toe
    const portraitBoost = this.camera.aspect < 0.85 ? (0.85 - this.camera.aspect) * 3.1 : 0;
    const shiftReset = this.camera.aspect < 0.85 ? 0 : 1;

    _camTargetPos.set(
      spec.pos[0] * shiftReset,
      spec.pos[1],
      spec.pos[2] + portraitBoost,
    );
    _camTargetLook.set(
      spec.look[0] * shiftReset,
      spec.look[1],
      spec.look[2],
    );

    // Subtle atmospheric camera drift on main lobby
    if (this.preset === 'lobby') {
      _camTargetPos.x += Math.sin(elapsed * 0.35) * 0.08;
      _camTargetPos.y += Math.cos(elapsed * 0.42) * 0.03;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.5, dt);

    this.currentLook.x = THREE.MathUtils.damp(this.currentLook.x, _camTargetLook.x, 4.5, dt);
    this.currentLook.y = THREE.MathUtils.damp(this.currentLook.y, _camTargetLook.y, 4.5, dt);
    this.currentLook.z = THREE.MathUtils.damp(this.currentLook.z, _camTargetLook.z, 4.5, dt);
    this.camera.lookAt(this.currentLook);

    const nextFov = THREE.MathUtils.damp(this.camera.fov, spec.fov + portraitBoost * 2.5, 4.5, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.01) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    this.currentYaw = THREE.MathUtils.damp(this.currentYaw, this.targetYaw, 8, dt);
    this.turntable.rotation.y = this.currentYaw;

    if (this.operatorRig) {
      this.operatorRig.animate(dt, elapsed, {
        speed: 0,
        crouch: false,
        alive: true,
        firing: false,
        lobbyPose: true,
        inspectWeapon: this.preset === 'loadout',
      });
    }

    // Drift dust motes softly
    this.dustPoints.rotation.y = elapsed * 0.018;
    this.dustPoints.position.y = Math.sin(elapsed * 0.5) * 0.12;
  }

  public dispose(): void {
    this.operatorRig?.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
