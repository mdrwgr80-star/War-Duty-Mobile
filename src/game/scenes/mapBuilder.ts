import * as THREE from 'three';
import type { TextureLibrary } from '../textures';
import type { MapId, WeatherType } from '../types';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  blocksLos: boolean;
}

export interface WalkableRamp {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  heightAt: (x: number, z: number) => number;
}

export interface RangeTarget {
  id: string;
  pivot: THREE.Group;
  hitMesh: THREE.Mesh;
  downTimer: number;
  angle: number;
}

export interface MedkitPickup {
  id: string;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  cooldown: number;
}

export interface RoadRect {
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
}

export interface BuiltMap {
  scene: THREE.Scene;
  colliders: BoxCollider[];
  ramps: WalkableRamp[];
  raycastSolids: THREE.Object3D[];
  targets: RangeTarget[];
  pickups: MedkitPickup[];
  spawnsAlpha: THREE.Vector3[];
  spawnsBravo: THREE.Vector3[];
  spawnsFFA: THREE.Vector3[];
  playableHalf: number;
  roadRects: RoadRect[];
  minimapBg: string;
  minimapWall: string;
  safeZoneMesh: THREE.Mesh;
  radarDish: THREE.Object3D | null;
  groundHeightAt: (x: number, z: number) => number;
  update: (dt: number, elapsed: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildArenaMap(
  mapId: MapId,
  weather: WeatherType,
  textures: TextureLibrary,
  envMap: THREE.Texture,
  isSoftwareGl: boolean,
  shadowQuality: 'low' | 'medium' | 'high',
): BuiltMap {
  const scene = new THREE.Scene();
  scene.environment = envMap;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const colliders: BoxCollider[] = [];
  const ramps: WalkableRamp[] = [];
  const raycastSolids: THREE.Object3D[] = [];
  const targets: RangeTarget[] = [];
  const pickups: MedkitPickup[] = [];
  const roadRects: RoadRect[] = [];
  let radarDish: THREE.Object3D | null = null;

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const playableHalf = mapId === 'quarry' ? 66 : mapId === 'outpost' ? 44 : 48;

  // Theme atmosphere tuned to map & weather
  const themes: Record<
    MapId,
    {
      skyTop: string;
      skyMid: string;
      skyHorizon: string;
      sunGlow: string;
      fog: string;
      hemiSky: string;
      hemiGround: string;
      sunColor: string;
      sunInt: number;
      groundA: string;
      groundB: string;
      mountain: string;
      minimapBg: string;
      minimapWall: string;
    }
  > = {
    outpost: {
      skyTop: '#4c7fb0',
      skyMid: '#8fb4d4',
      skyHorizon: '#e4cca8',
      sunGlow: 'rgba(255,220,152,0.7)',
      fog: '#d9c3a2',
      hemiSky: '#a8cbe8',
      hemiGround: '#876d4f',
      sunColor: '#ffe0b2',
      sunInt: 2.35,
      groundA: '#b7976c',
      groundB: '#95774f',
      mountain: '#a38056',
      minimapBg: '#6e5c45',
      minimapWall: '#312b24',
    },
    metro: {
      skyTop: '#3c6e9e',
      skyMid: '#7ea8cc',
      skyHorizon: '#d6dce2',
      sunGlow: 'rgba(255,236,198,0.65)',
      fog: '#c9d2db',
      hemiSky: '#b2d0eb',
      hemiGround: '#545b63',
      sunColor: '#fff0d6',
      sunInt: 2.25,
      groundA: '#7a8087',
      groundB: '#666c73',
      mountain: '#53606e',
      minimapBg: '#4f555c',
      minimapWall: '#252a30',
    },
    bastion: {
      skyTop: '#5b7288',
      skyMid: '#8da1b2',
      skyHorizon: '#cbd4dc',
      sunGlow: 'rgba(240,248,255,0.45)',
      fog: '#c4ced6',
      hemiSky: '#c7d9e8',
      hemiGround: '#5d6770',
      sunColor: '#eef5ff',
      sunInt: 1.9,
      groundA: '#cbd2d8',
      groundB: '#8e99a2',
      mountain: '#6c7985',
      minimapBg: '#6b757d',
      minimapWall: '#2c333a',
    },
    quarry: {
      skyTop: '#6b8fae',
      skyMid: '#c4a882',
      skyHorizon: '#dfc092',
      sunGlow: 'rgba(255,204,132,0.72)',
      fog: '#d4b386',
      hemiSky: '#d4c3a8',
      hemiGround: '#7a5a38',
      sunColor: '#ffd499',
      sunInt: 2.45,
      groundA: '#be915e',
      groundB: '#976c40',
      mountain: '#9c6e41',
      minimapBg: '#7a5d3d',
      minimapWall: '#35271a',
    },
  };

  const t = themes[mapId];
  let fogColor = t.fog;
  let fogDensity = mapId === 'quarry' ? 0.0068 : 0.0075;
  let sunInt = t.sunInt;
  let skyTop = t.skyTop;
  let skyMid = t.skyMid;
  let skyHor = t.skyHorizon;

  if (weather === 'overcast') {
    fogColor = mapId === 'outpost' || mapId === 'quarry' ? '#b8ad9c' : '#aeb8c2';
    fogDensity = 0.011;
    sunInt *= 0.68;
    skyTop = '#5b6670';
    skyMid = '#858f99';
    skyHor = fogColor;
  } else if (weather === 'storm') {
    const dusty = mapId === 'outpost' || mapId === 'quarry';
    fogColor = dusty ? '#b89468' : '#6c7885';
    fogDensity = dusty ? 0.016 : 0.015;
    sunInt *= 0.58;
    skyTop = dusty ? '#786043' : '#3a4652';
    skyMid = dusty ? '#9e7e56' : '#586673';
    skyHor = fogColor;
  }

  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);

  // Sky dome
  const sky = new THREE.Mesh(
    track(new THREE.SphereGeometry(280, 28, 16)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.getSkyDome(skyTop, skyMid, skyHor, weather === 'clear' ? t.sunGlow : undefined),
        side: THREE.BackSide,
        fog: false,
      }),
    ),
  );
  scene.add(sky);

  // Warm/cool directional sun + hemisphere lighting
  const hemi = new THREE.HemisphereLight(t.hemiSky, t.hemiGround, weather === 'overcast' ? 1.15 : 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(t.sunColor, sunInt);
  sun.position.set(52, 68, 36);
  if (!isSoftwareGl) {
    sun.castShadow = true;
    const smSize = shadowQuality === 'high' ? 2048 : shadowQuality === 'medium' ? 1024 : 512;
    sun.shadow.mapSize.set(smSize, smSize);
    const sd = playableHalf + 14;
    sun.shadow.camera.left = -sd;
    sun.shadow.camera.right = sd;
    sun.shadow.camera.top = sd;
    sun.shadow.camera.bottom = -sd;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 210;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
  }
  scene.add(sun);

  const fill = new THREE.DirectionalLight('#9bc0e6', 0.45);
  fill.position.set(-48, 28, -42);
  scene.add(fill);

  // Smooth ground heightfield (flat inside core roads/buildings for crisp FPS feel, gentle undulation outside)
  const groundHeightAt = (x: number, z: number): number => {
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    if (edgeDist <= playableHalf + 2) {
      if (mapId === 'bastion') {
        const blend = THREE.MathUtils.smoothstep(edgeDist, 18, playableHalf);
        return (Math.sin(x * 0.08) * Math.cos(z * 0.08) * 1.1 + 0.3) * blend;
      }
      return 0;
    }
    const outer = edgeDist - (playableHalf + 2);
    const hill = Math.sin(x * 0.045) * Math.cos(z * 0.05) * 4.5 + Math.sin(x * 0.11 + z * 0.09) * 1.6;
    return Math.min(28, outer * 0.22 + Math.max(0, hill) * Math.min(1, outer / 18));
  };

  // Extended terrain mesh (never a floating box)
  const terrainSize = 460;
  const segs = 72;
  const terrainGeo = track(new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(vx, vz));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.getTerrain(t.groundA, t.groundB, 34),
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  raycastSolids.push(terrainMesh);

  // Distant mountain / skyline ring for natural horizon perimeter
  const rand = seeded(mapId.split('').reduce((a, b) => a + b.charCodeAt(0) * 31, 7));
  if (mapId === 'metro') {
    const skylineMat = trackMat(
      new THREE.MeshStandardMaterial({ color: t.mountain, roughness: 0.72, metalness: 0.2 }),
    );
    const count = 48;
    const inst = new THREE.InstancedMesh(track(new THREE.BoxGeometry(1, 1, 1)), skylineMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const dist = playableHalf + 34 + rand() * 38;
      const w = 10 + rand() * 14;
      const h = 18 + rand() * 44;
      dummy.position.set(Math.cos(ang) * dist, h / 2 - 2, Math.sin(ang) * dist);
      dummy.scale.set(w, h, w);
      dummy.rotation.y = rand() * Math.PI;
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.computeBoundingSphere();
    scene.add(inst);
  } else {
    const peakMat = trackMat(
      new THREE.MeshStandardMaterial({ color: t.mountain, roughness: 0.95, flatShading: true }),
    );
    const count = 36;
    const inst = new THREE.InstancedMesh(track(new THREE.ConeGeometry(1, 1, 7)), peakMat, count);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.1;
      const dist = playableHalf + 54 + rand() * 46;
      const rad = 26 + rand() * 26;
      const h = 24 + rand() * 34;
      dummy.position.set(Math.cos(ang) * dist, h * 0.42, Math.sin(ang) * dist);
      dummy.scale.set(rad * 1.25, h, rad);
      dummy.rotation.y = rand() * Math.PI;
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      col.set(t.mountain).offsetHSL(0, 0, (rand() - 0.5) * 0.08);
      inst.setColorAt(i, col);
    }
    inst.computeBoundingSphere();
    scene.add(inst);
  }

  // Shared materials
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.getConcrete('#9e9b93', 2, 1), roughness: 0.86, metalness: 0.04 }),
  );
  const darkConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.getConcrete('#5d6166', 2, 1), roughness: 0.84, metalness: 0.08 }),
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#3b424a', roughness: 0.42, metalness: 0.72 }),
  );
  const rustSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#6e4b3a', roughness: 0.68, metalness: 0.48 }),
  );
  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.getCrate(), roughness: 0.86, metalness: 0.04 }),
  );
  const sandbagMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#a89674', roughness: 0.94, metalness: 0.0 }),
  );

  // Helpers for solid cover boxes, containers, vehicles, buildings, roads, pickups, targets
  const addSolidBox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    blocksLos = true,
  ) => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = !isSoftwareGl && h > 0.6;
    mesh.receiveShadow = true;
    scene.add(mesh);
    raycastSolids.push(mesh);
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y,
      maxY: y + h,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      blocksLos,
    });
    return mesh;
  };

  const addRoad = (x: number, z: number, w: number, d: number, vertical: boolean) => {
    const tex = textures.getAsphalt(1, Math.max(2, Math.round((vertical ? d : w) / 9)), true);
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.84,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    const m = new THREE.Mesh(track(new THREE.PlaneGeometry(vertical ? w : d, vertical ? d : w)), mat);
    m.rotation.x = -Math.PI / 2;
    if (!vertical) m.rotation.z = Math.PI / 2;
    m.position.set(x, 0.03, z);
    m.receiveShadow = true;
    scene.add(m);
    roadRects.push({ x, z, w, d, color: '#393e44' });
  };

  const addContainer = (x: number, y: number, z: number, alongZ: boolean, hex: string) => {
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.getCorrugated(hex),
        roughness: 0.64,
        metalness: 0.36,
      }),
    );
    const w = alongZ ? 2.5 : 6.1;
    const d = alongZ ? 6.1 : 2.5;
    const h = 2.6;
    addSolidBox(x, y, z, w, h, d, mat, true);
    // Steel corner frame trim
    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08)), steelMat);
    trim.position.set(x, y + h - 0.07, z);
    scene.add(trim);
  };

  const addCrateStack = (x: number, z: number) => {
    const gy = groundHeightAt(x, z);
    addSolidBox(x, gy, z, 1.35, 1.15, 1.35, crateMat);
    addSolidBox(x + 1.3, gy, z + 0.25, 1.05, 0.9, 1.05, crateMat);
    addSolidBox(x + 0.15, gy + 1.15, z, 0.92, 0.82, 0.92, crateMat);
  };

  const addBarrier = (x: number, z: number, alongZ: boolean, len = 3.8) => {
    const gy = groundHeightAt(x, z);
    addSolidBox(x, gy, z, alongZ ? 0.65 : len, 1.18, alongZ ? len : 0.65, concreteMat, false);
  };

  const addSandbag = (x: number, z: number, alongZ: boolean) => {
    const gy = groundHeightAt(x, z);
    addSolidBox(x, gy, z, alongZ ? 0.85 : 3.2, 0.95, alongZ ? 3.2 : 0.85, sandbagMat, false);
  };

  const addArmoredVehicle = (x: number, z: number, alongZ: boolean, hex: string) => {
    const gy = groundHeightAt(x, z);
    const bodyMat = trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0.28 }));
    const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1a1d21', roughness: 0.9 }));
    const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1d2d3a', roughness: 0.12, metalness: 0.88 }));

    const w = alongZ ? 2.4 : 5.0;
    const d = alongZ ? 5.0 : 2.4;
    addSolidBox(x, gy + 0.35, z, w, 1.1, d, bodyMat, false);
    addSolidBox(x, gy + 1.45, z, alongZ ? 2.1 : 2.8, 0.85, alongZ ? 2.8 : 2.1, bodyMat, true);

    const g = new THREE.Group();
    g.position.set(x, gy, z);
    if (!alongZ) g.rotation.y = Math.PI / 2;
    const wind = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.45, 0.08)), glassMat);
    wind.position.set(0, 1.88, -1.42);
    g.add(wind);
    for (const wx of [-1.2, 1.2]) {
      for (const wz of [-1.55, 1.55]) {
        const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.55, 0.42, 12)), wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.55, wz);
        g.add(wheel);
      }
    }
    scene.add(g);
  };

  const addPickup = (id: string, x: number, z: number) => {
    const gy = groundHeightAt(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy + 0.45, z);
    const box = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.58, 0.36, 0.42)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#eef2f5', roughness: 0.45, metalness: 0.1 })),
    );
    const crossMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 0.65 }),
    );
    const c1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.09, 0.46)), crossMat);
    const c2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.24, 0.46)), crossMat);
    g.add(box, c1, c2);
    scene.add(g);
    pickups.push({ id, group: g, x, y: gy, z, cooldown: 0 });
  };

  const addRangeTarget = (id: string, x: number, z: number) => {
    const gy = groundHeightAt(x, z);
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.14, 0.55)), steelMat);
    base.position.set(x, gy + 0.07, z);
    scene.add(base);

    const pivot = new THREE.Group();
    pivot.position.set(x, gy + 0.14, z);
    scene.add(pivot);

    const boardMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.getTargetFace(), roughness: 0.72, metalness: 0.05 }),
    );
    const board = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 1.52, 0.1)), boardMat);
    board.position.set(0, 0.76, 0);
    board.castShadow = !isSoftwareGl;
    board.userData = { targetId: id };
    pivot.add(board);

    targets.push({ id, pivot, hitMesh: board, downTimer: 0, angle: 0 });
  };

  // Perimeter low tactical fence posts (natural outdoor boundary rather than solid opaque walls)
  const buildPerimeter = () => {
    const b = playableHalf + 1.5;
    const postCount = Math.floor((b * 2) / 6) * 4;
    const postInst = new THREE.InstancedMesh(track(new THREE.BoxGeometry(0.28, 2.2, 0.28)), steelMat, postCount);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let v = -b; v <= b; v += 6) {
      const pts: [number, number][] = [
        [v, -b],
        [v, b],
        [-b, v],
        [b, v],
      ];
      for (const [px, pz] of pts) {
        if (idx >= postCount) break;
        const gy = groundHeightAt(px, pz);
        dummy.position.set(px, gy + 1.1, pz);
        dummy.updateMatrix();
        postInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    postInst.count = idx;
    postInst.computeBoundingSphere();
    scene.add(postInst);

    // Jersey barriers along boundary every ~12m for clear visual readability
    for (let v = -b + 4; v <= b - 4; v += 14) {
      addBarrier(v, -b, false, 4.2);
      addBarrier(v, b, false, 4.2);
      addBarrier(-b, v, true, 4.2);
      addBarrier(b, v, true, 4.2);
    }
  };

  // Instanced instanced trees & rocks with ±15% scale & tint variation
  const scatterFoliageAndRocks = (treeStyle: 'pine' | 'desert' | 'urban', countTrees: number, countRocks: number) => {
    if (countTrees > 0) {
      const trunkGeo = track(new THREE.CylinderGeometry(0.24, 0.36, 2.8, 7));
      const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d3a2a', roughness: 0.92 }));
      const canopyGeo = track(
        treeStyle === 'pine'
          ? new THREE.ConeGeometry(1.9, 5.4, 7)
          : new THREE.DodecahedronGeometry(1.9, 0),
      );
      const canopyBase = treeStyle === 'pine' ? '#2c4736' : treeStyle === 'urban' ? '#3d6338' : '#616944';
      const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, flatShading: true }));

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, countTrees);
      const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, countTrees);
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      let placed = 0;

      for (let i = 0; i < countTrees * 4 && placed < countTrees; i++) {
        const outer = treeStyle !== 'urban' && rand() > 0.28;
        let x: number;
        let z: number;
        if (outer) {
          const ang = rand() * Math.PI * 2;
          const dist = playableHalf + 6 + rand() * 44;
          x = Math.cos(ang) * dist;
          z = Math.sin(ang) * dist;
        } else {
          x = (rand() - 0.5) * (playableHalf * 1.75);
          z = (rand() - 0.5) * (playableHalf * 1.75);
          if (Math.abs(x) < 11 || Math.abs(z) < 11) continue;
        }
        const s = 0.85 + rand() * 0.35;
        const gy = groundHeightAt(x, z);
        dummy.position.set(x, gy + 1.4 * s, z);
        dummy.scale.setScalar(s);
        dummy.rotation.y = rand() * Math.PI * 2;
        dummy.updateMatrix();
        trunks.setMatrixAt(placed, dummy.matrix);

        dummy.position.set(x, gy + (treeStyle === 'pine' ? 4.4 : 3.5) * s, z);
        dummy.updateMatrix();
        canopies.setMatrixAt(placed, dummy.matrix);

        col.set(canopyBase).offsetHSL((rand() - 0.5) * 0.04, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.08);
        canopies.setColorAt(placed, col);
        placed++;
      }
      trunks.count = placed;
      canopies.count = placed;
      trunks.computeBoundingSphere();
      canopies.computeBoundingSphere();
      scene.add(trunks, canopies);
    }

    if (countRocks > 0) {
      const rockGeo = track(new THREE.DodecahedronGeometry(1.2, 0));
      const rockBase = mapId === 'bastion' ? '#7b858f' : '#8f7556';
      const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, flatShading: true }));
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, countRocks);
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      for (let i = 0; i < countRocks; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = playableHalf + 5 + rand() * 48;
        const x = Math.cos(ang) * dist;
        const z = Math.sin(ang) * dist;
        const s = 0.8 + rand() * 2.4;
        const gy = groundHeightAt(x, z);
        dummy.position.set(x, gy + s * 0.4, z);
        dummy.scale.set(s * 1.3, s * 0.75, s);
        dummy.rotation.set(rand(), rand(), rand());
        dummy.updateMatrix();
        rocks.setMatrixAt(i, dummy.matrix);
        col.set(rockBase).offsetHSL(0, 0, (rand() - 0.5) * 0.1);
        rocks.setColorAt(i, col);
      }
      rocks.computeBoundingSphere();
      scene.add(rocks);
    }
  };

  // --- MAP-SPECIFIC LAYOUTS ---
  if (mapId === 'outpost') {
    // Crossroads asphalt
    addRoad(0, 0, 8.2, playableHalf * 2 + 12, true);
    addRoad(0, 0, playableHalf * 2 + 12, 8.2, false);

    // Central tactical radar watchtower with walkable ramp
    const tx = -9.5;
    const tz = -9.5;
    const deckY = 3.2;
    // 4 steel support legs
    for (const lx of [-2.4, 2.4]) {
      for (const lz of [-2.4, 2.4]) {
        addSolidBox(tx + lx, 0, tz + lz, 0.45, deckY, 0.45, steelMat, false);
      }
    }
    // Walkable elevated deck
    addSolidBox(tx, deckY - 0.3, tz, 5.6, 0.3, 5.6, darkConcreteMat, true);
    // Low waist-high railing (3 sides, open on +Z for ramp)
    addSolidBox(tx, deckY, tz - 2.65, 5.6, 1.05, 0.25, steelMat, false);
    addSolidBox(tx - 2.65, deckY, tz, 0.25, 1.05, 5.6, steelMat, false);
    addSolidBox(tx + 2.65, deckY, tz, 0.25, 1.05, 5.6, steelMat, false);
    // Roof mast & rotating radar dish
    for (const lx of [-2.2, 2.2]) {
      for (const lz of [-2.2, 2.2]) {
        const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 2.9, 0.18)), steelMat);
        post.position.set(tx + lx, deckY + 1.45, tz + lz);
        scene.add(post);
      }
    }
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 0.22, 5.2)), steelMat);
    roof.position.set(tx, deckY + 2.95, tz);
    scene.add(roof);
    const dishGroup = new THREE.Group();
    dishGroup.position.set(tx, deckY + 3.9, tz);
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.18, 1.6, 8)), steelMat);
    mast.position.y = -0.3;
    dishGroup.add(mast);
    const dish = new THREE.Mesh(track(new THREE.CylinderGeometry(1.4, 0.2, 0.45, 14)), rustSteelMat);
    dish.rotation.x = Math.PI * 0.36;
    dish.position.set(0, 0.55, 0.3);
    dishGroup.add(dish);
    scene.add(dishGroup);
    radarDish = dishGroup;

    // Walkable angled ramp from z = tz + 2.8 + 6.8 up to tz + 2.8
    const rampLen = 7.2;
    const rampW = 2.6;
    const rampSlope = new THREE.Mesh(track(new THREE.BoxGeometry(rampW, 0.24, Math.hypot(rampLen, deckY))), darkConcreteMat);
    rampSlope.position.set(tx, deckY / 2 - 0.12, tz + 2.8 + rampLen / 2);
    rampSlope.rotation.x = Math.atan2(deckY, rampLen);
    rampSlope.receiveShadow = true;
    scene.add(rampSlope);
    raycastSolids.push(rampSlope);
    ramps.push({
      minX: tx - rampW / 2 - 0.2,
      maxX: tx + rampW / 2 + 0.2,
      minZ: tz + 2.6,
      maxZ: tz + 2.8 + rampLen,
      heightAt: (_x, z) => {
        const f = THREE.MathUtils.clamp((tz + 2.8 + rampLen - z) / rampLen, 0, 1);
        return f * deckY;
      },
    });
    // Also register tower deck as walkable flat ramp
    ramps.push({
      minX: tx - 2.9,
      maxX: tx + 2.9,
      minZ: tz - 2.9,
      maxZ: tz + 2.9,
      heightAt: () => deckY,
    });

    // Shipping container tactical clusters
    addContainer(11, 0, -10, true, '#4e5d43');
    addContainer(14.5, 0, -12, false, '#8d4c34');
    addContainer(11, 2.6, -10, true, '#3e4c59');
    addContainer(-12, 0, 11, false, '#8d4c34');
    addContainer(-15, 0, 15, true, '#4e5d43');
    addContainer(12, 0, 12, true, '#b38036');
    addContainer(16.5, 0, 15, false, '#4e5d43');

    // Killhouse open-corner concrete walls (NE & SW)
    addSolidBox(24, 0, -22, 8, 3.2, 0.55, concreteMat);
    addSolidBox(28, 0, -18, 0.55, 3.2, 8, concreteMat);
    addSolidBox(-26, 0, -20, 8, 3.4, 0.55, concreteMat);
    addSolidBox(-30, 0, -16, 0.55, 3.4, 8, concreteMat);
    addSolidBox(-25, 0, 26, 9, 3.2, 0.55, concreteMat);
    addSolidBox(25, 0, 26, 9, 3.2, 0.55, concreteMat);

    // Armored vehicles & cover barriers
    addArmoredVehicle(0, -18, false, '#6d624d');
    addArmoredVehicle(0, 18, false, '#565f4e');
    addBarrier(-5.5, 0, true, 4.2);
    addBarrier(5.5, 0, true, 4.2);
    addBarrier(0, -5.8, false, 4.2);
    addBarrier(0, 5.8, false, 4.2);
    addSandbag(-18, -6, false);
    addSandbag(19, 4, true);
    addCrateStack(-6, -24);
    addCrateStack(7, 23);
    addCrateStack(24, 6);
    addCrateStack(-24, -4);

    // Reactive firing range targets along north training berm
    for (let i = 0; i < 6; i++) {
      addRangeTarget(`tgt_${i}`, -12.5 + i * 5.0, -35.5);
    }

    // Medkit pickups
    addPickup('med_1', 0, 0);
    addPickup('med_2', -21, -21);
    addPickup('med_3', 21, 21);

    buildPerimeter();
    scatterFoliageAndRocks('desert', 34, 65);
  } else if (mapId === 'metro') {
    addRoad(0, 0, 13, playableHalf * 2 + 16, true);
    addRoad(0, 0, playableHalf * 2 + 16, 13, false);

    // 4 quadrant modern mid-rise buildings with glass facade textures
    const buildTower = (x: number, z: number, w: number, h: number, d: number, wall: string, glass: string) => {
      const fMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: textures.getBuildingFacade(wall, glass, Math.round(w / 5), Math.round(h / 5)),
          roughness: 0.42,
          metalness: 0.32,
        }),
      );
      addSolidBox(x, 0, z, w, h, d, fMat);
      // Roof parapet
      const cap = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.4, 0.55, d + 0.4)), darkConcreteMat);
      cap.position.set(x, h + 0.25, z);
      scene.add(cap);
    };

    buildTower(-24, -24, 15, 18, 15, '#c8ccd0', '#4f7d9e');
    buildTower(24, -24, 15, 22, 15, '#b6bcc2', '#3d6b8c');
    buildTower(-24, 24, 15, 20, 15, '#c2c5c9', '#5a88a8');
    buildTower(24, 24, 15, 16, 15, '#adb4bc', '#446d8a');

    // Central plaza raised monument planter
    addSolidBox(0, 0, 0, 7.2, 0.85, 7.2, concreteMat, false);
    addSolidBox(0, 0.85, 0, 2.2, 2.8, 2.2, darkConcreteMat, true);

    // Street cover vehicles & jersey barriers
    addArmoredVehicle(-11, 2.5, false, '#4c5749');
    addArmoredVehicle(11, -2.5, false, '#5e5a4d');
    addArmoredVehicle(-2.5, -15, true, '#3e4854');
    addArmoredVehicle(2.5, 15, true, '#4e5849');

    addBarrier(-11, -11, false, 4.5);
    addBarrier(11, -11, false, 4.5);
    addBarrier(-11, 11, false, 4.5);
    addBarrier(11, 11, false, 4.5);
    addBarrier(-22, 0, true, 4.5);
    addBarrier(22, 0, true, 4.5);
    addCrateStack(-15, -34);
    addCrateStack(15, 34);

    // Boulevard trees
    const planterMat = concreteMat;
    for (const [px, pz] of [
      [-11, -26],
      [11, -26],
      [-11, 26],
      [11, 26],
      [-32, -10],
      [32, 10],
    ]) {
      addSolidBox(px, 0, pz, 2.2, 0.55, 2.2, planterMat, false);
    }

    addPickup('med_1', 0, -28);
    addPickup('med_2', 0, 28);
    addPickup('med_3', -32, 0);
    addPickup('med_4', 32, 0);

    for (let i = 0; i < 4; i++) {
      addRangeTarget(`tgt_${i}`, -4.5 + i * 3, -38);
    }

    buildPerimeter();
    scatterFoliageAndRocks('urban', 22, 12);
  } else if (mapId === 'bastion') {
    // Central snow-covered abandoned radar dome bunker
    const bunkerMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.getConcrete('#7a8086', 3, 2), roughness: 0.88 }),
    );
    addSolidBox(0, 0, 0, 12, 4.4, 12, bunkerMat);
    const dome = new THREE.Mesh(
      track(new THREE.SphereGeometry(4.6, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#c4ccd2', roughness: 0.72, metalness: 0.15 })),
    );
    dome.position.set(0, 4.3, 0);
    scene.add(dome);

    // Tall communications mast beside bunker
    addSolidBox(11, 0, -4, 3.6, 3.8, 3.6, darkConcreteMat);
    const tower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 1.4, 15, 6)), steelMat);
    tower.position.set(11, 11.2, -4);
    scene.add(tower);
    const dishGroup = new THREE.Group();
    dishGroup.position.set(11, 18.8, -4);
    const dish = new THREE.Mesh(track(new THREE.CylinderGeometry(2.6, 0.35, 0.7, 16)), rustSteelMat);
    dish.rotation.x = Math.PI * 0.38;
    dishGroup.add(dish);
    scene.add(dishGroup);
    radarDish = dishGroup;

    // Surrounding bunkers & alpine containers
    addContainer(-16, 0, -10, true, '#526270');
    addContainer(-18, 0, 12, false, '#4c594f');
    addContainer(18, 0, 12, true, '#7c4c3a');
    addSolidBox(-26, 0, -24, 9, 3.8, 6, bunkerMat);
    addSolidBox(26, 0, -24, 9, 3.8, 6, bunkerMat);
    addSolidBox(0, 0, 26, 12, 3.2, 1.2, bunkerMat);
    addSolidBox(0, 0, -28, 12, 3.2, 1.2, bunkerMat);

    addArmoredVehicle(-16, 0, true, '#949ea6');
    addArmoredVehicle(22, -12, false, '#58646e');
    addSandbag(-9, 14, false);
    addSandbag(9, -15, false);
    addCrateStack(-10, -20);
    addCrateStack(12, 20);
    addBarrier(-24, 4, true, 4.5);
    addBarrier(26, 4, true, 4.5);

    addPickup('med_1', 0, 14);
    addPickup('med_2', -24, -10);
    addPickup('med_3', 24, 22);

    for (let i = 0; i < 4; i++) {
      addRangeTarget(`tgt_${i}`, -4.5 + i * 3, -38);
    }

    buildPerimeter();
    scatterFoliageAndRocks('pine', 85, 70);
  } else {
    // Desert Quarry — large abandoned industrial site ideal for Battle Royale
    addRoad(0, 0, 9.5, playableHalf * 2 + 12, true);
    addRoad(0, 0, playableHalf * 2 + 12, 9.5, false);

    // Cluster of cylindrical rusted fuel silos (NE quadrant)
    for (const [sx, sz, rad, h] of [
      [20, -20, 4.2, 11],
      [30, -22, 4.2, 13],
      [25, -31, 3.6, 9.5],
      [34, -32, 3.8, 11.5],
    ]) {
      const silo = new THREE.Mesh(track(new THREE.CylinderGeometry(rad, rad, h, 16)), rustSteelMat);
      silo.position.set(sx, h / 2, sz);
      silo.castShadow = !isSoftwareGl;
      silo.receiveShadow = true;
      scene.add(silo);
      raycastSolids.push(silo);
      colliders.push({
        minX: sx - rad * 0.88,
        maxX: sx + rad * 0.88,
        minY: 0,
        maxY: h,
        minZ: sz - rad * 0.88,
        maxZ: sz + rad * 0.88,
        blocksLos: true,
      });
    }

    // Two abandoned open-bay warehouses (SW & SE)
    const addWarehouse = (cx: number, cz: number) => {
      addSolidBox(cx - 7, 0, cz, 0.7, 5.2, 14, concreteMat);
      addSolidBox(cx + 7, 0, cz, 0.7, 5.2, 14, concreteMat);
      addSolidBox(cx, 0, cz - 7, 14, 5.2, 0.7, concreteMat);
      addSolidBox(cx - 4.5, 0, cz + 7, 5, 5.2, 0.7, concreteMat);
      addSolidBox(cx + 4.5, 0, cz + 7, 5, 5.2, 0.7, concreteMat);
      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(15, 0.35, 15)), rustSteelMat);
      roof.position.set(cx, 5.35, cz);
      scene.add(roof);
      addCrateStack(cx - 2, cz - 2);
    };
    addWarehouse(-28, 24);
    addWarehouse(28, 26);

    // NW outpost containers & quarry cover
    addContainer(-22, 0, -20, false, '#8d4c34');
    addContainer(-26, 0, -26, true, '#4e5d43');
    addContainer(-16, 0, -32, false, '#b38036');
    addContainer(0, 0, -24, true, '#4e5d43');
    addContainer(-14, 0, 10, true, '#8d4c34');
    addContainer(14, 0, 8, false, '#3e4c59');
    addContainer(0, 0, 32, false, '#b38036');

    // Central industrial crusher pad
    addSolidBox(0, 0, 0, 8, 2.2, 8, darkConcreteMat);
    addArmoredVehicle(-18, -2, false, '#7c674c');
    addArmoredVehicle(18, 2, false, '#6e5b42');
    addBarrier(-8, -10, false, 4.5);
    addBarrier(8, 10, false, 4.5);
    addBarrier(-36, 0, true, 5);
    addBarrier(36, 0, true, 5);
    addSandbag(-12, 22, false);
    addSandbag(12, -16, true);
    addCrateStack(42, -12);
    addCrateStack(-42, 12);

    // Plenty of medkits for Battle Royale
    addPickup('med_1', -28, 24);
    addPickup('med_2', 28, 26);
    addPickup('med_3', -20, -24);
    addPickup('med_4', 24, -14);
    addPickup('med_5', 0, -14);
    addPickup('med_6', 0, 18);

    for (let i = 0; i < 4; i++) {
      addRangeTarget(`tgt_${i}`, -4.5 + i * 3, -46);
    }

    buildPerimeter();
    scatterFoliageAndRocks('desert', 26, 95);
  }

  // Battle Royale shrinking safe zone boundary cylinder (hidden in other modes)
  const safeZoneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#3b82f6',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const safeZoneMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1, 1, 60, 48, 1, true)),
    safeZoneMat,
  );
  safeZoneMesh.position.y = 30;
  safeZoneMesh.visible = false;
  scene.add(safeZoneMesh);

  // Weather precipitation particles (rain for metro/bastion storm, dust/sand for outpost/quarry storm)
  let weatherPoints: THREE.Points | null = null;
  let weatherVelocities: Float32Array | null = null;
  if (weather === 'storm') {
    const isDust = mapId === 'outpost' || mapId === 'quarry';
    const count = 420;
    const positions = new Float32Array(count * 3);
    weatherVelocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 18;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
      weatherVelocities[i * 3] = isDust ? 11 + Math.random() * 5 : 2.5;
      weatherVelocities[i * 3 + 1] = isDust ? -1.4 - Math.random() * 0.8 : -22 - Math.random() * 6;
      weatherVelocities[i * 3 + 2] = isDust ? 3.2 : 1.5;
    }
    const wGeo = track(new THREE.BufferGeometry());
    wGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const wMat = trackMat(
      new THREE.PointsMaterial({
        color: isDust ? '#e8c594' : '#cbd9e6',
        size: isDust ? 0.24 : 0.14,
        transparent: true,
        opacity: isDust ? 0.42 : 0.55,
        depthWrite: false,
      }),
    );
    weatherPoints = new THREE.Points(wGeo, wMat);
    weatherPoints.frustumCulled = false;
    scene.add(weatherPoints);
  }

  // Spawn points kept clear of solid colliders
  const sDist = playableHalf - 8;
  const spawnsAlpha = [
    new THREE.Vector3(-4, 0, sDist),
    new THREE.Vector3(0, 0, sDist - 2),
    new THREE.Vector3(4, 0, sDist),
    new THREE.Vector3(-12, 0, sDist - 4),
    new THREE.Vector3(12, 0, sDist - 4),
  ];
  const spawnsBravo = [
    new THREE.Vector3(-4, 0, -sDist),
    new THREE.Vector3(0, 0, -sDist + 2),
    new THREE.Vector3(4, 0, -sDist),
    new THREE.Vector3(-12, 0, -sDist + 4),
    new THREE.Vector3(12, 0, -sDist + 4),
  ];
  const spawnsFFA: THREE.Vector3[] = [];
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const r = playableHalf - 10;
    const sx = Math.cos(ang) * r;
    const sz = Math.sin(ang) * r;
    spawnsFFA.push(new THREE.Vector3(sx, groundHeightAt(sx, sz), sz));
  }
  for (const sp of [...spawnsAlpha, ...spawnsBravo]) {
    sp.y = groundHeightAt(sp.x, sp.z);
  }

  const update = (dt: number, elapsed: number, playerPos: THREE.Vector3) => {
    if (radarDish) {
      radarDish.rotation.y += dt * 0.65;
    }
    for (const tgt of targets) {
      if (tgt.downTimer > 0) {
        tgt.downTimer = Math.max(0, tgt.downTimer - dt);
        tgt.angle = THREE.MathUtils.damp(tgt.angle, -Math.PI / 2, 14, dt);
      } else {
        tgt.angle = THREE.MathUtils.damp(tgt.angle, 0, 8, dt);
      }
      tgt.pivot.rotation.x = tgt.angle;
    }
    for (const p of pickups) {
      if (p.cooldown > 0) {
        p.cooldown = Math.max(0, p.cooldown - dt);
        p.group.visible = p.cooldown <= 0;
      } else {
        p.group.visible = true;
        p.group.rotation.y = elapsed * 1.6;
        p.group.position.y = p.y + 0.45 + Math.sin(elapsed * 3.0) * 0.08;
      }
    }
    if (weatherPoints && weatherVelocities) {
      const attr = weatherPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let x = attr.getX(i) + weatherVelocities[i * 3] * dt;
        let y = attr.getY(i) + weatherVelocities[i * 3 + 1] * dt;
        let z = attr.getZ(i) + weatherVelocities[i * 3 + 2] * dt;
        if (x > 22) x -= 44;
        if (z > 22) z -= 44;
        if (y < 0) y += 18;
        attr.setXYZ(i, x, y, z);
      }
      attr.needsUpdate = true;
      weatherPoints.position.set(playerPos.x, Math.max(0, playerPos.y - 1), playerPos.z);
    }
  };

  return {
    scene,
    colliders,
    ramps,
    raycastSolids,
    targets,
    pickups,
    spawnsAlpha,
    spawnsBravo,
    spawnsFFA,
    playableHalf,
    roadRects,
    minimapBg: t.minimapBg,
    minimapWall: t.minimapWall,
    safeZoneMesh,
    radarDish,
    groundHeightAt,
    update,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
