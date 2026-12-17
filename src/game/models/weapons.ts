import * as THREE from 'three';
import { getWeapon, getWeaponSkin } from '../catalog';
import type { TextureLibrary } from '../textures';
import type { OperatorPalette, WeaponSkinId } from '../types';

export interface BuiltWeapon {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  flashMesh: THREE.Mesh;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  dispose: () => void;
}

function makeBeveledRect(w: number, h: number, depth: number, bevel = 0.008): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw, -hh);
  s.lineTo(hw, -hh);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/**
 * Builds a composite multi-part procedural 3D weapon pointing along -Z.
 */
export function buildWeaponMesh(
  weaponId: string,
  skinId: WeaponSkinId,
  textures: TextureLibrary,
  castShadow = true,
): BuiltWeapon {
  const def = getWeapon(weaponId);
  const skin = getWeaponSkin(skinId);
  const group = new THREE.Group();
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  const skinTex = textures.getWeaponSkinTexture(skin);
  const primaryMat = new THREE.MeshStandardMaterial({
    color: skinTex ? '#ffffff' : skin.primaryHex,
    map: skinTex ?? undefined,
    metalness: skin.metalness,
    roughness: skin.roughness,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: skin.secondaryHex,
    metalness: Math.min(0.9, skin.metalness + 0.12),
    roughness: Math.min(0.85, skin.roughness + 0.14),
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#20242a',
    metalness: 0.88,
    roughness: 0.24,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentHex,
    metalness: skin.id === 'carbon_gold' ? 0.94 : 0.65,
    roughness: skin.id === 'carbon_gold' ? 0.18 : 0.35,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: '#171a1e',
    metalness: 0.05,
    roughness: 0.88,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: '#162838',
    emissive: '#e8503a',
    emissiveIntensity: 0.8,
    metalness: 0.9,
    roughness: 0.08,
  });

  materials.push(primaryMat, secondaryMat, steelMat, accentMat, gripMat, lensMat);

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rot?: [number, number, number],
  ) => {
    geometries.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  let muzzleZ = -0.68;

  if (def.category === 'rifle') {
    const isKestrel = def.id === 'kestrel_m9';
    // Upper receiver (beveled)
    add(makeBeveledRect(0.052, 0.068, 0.34, 0.007), primaryMat, [0, 0.02, -0.02]);
    // Lower receiver
    add(new THREE.BoxGeometry(0.048, 0.048, 0.24), secondaryMat, [0, -0.032, 0.02]);
    // Handguard
    add(makeBeveledRect(0.048, 0.056, isKestrel ? 0.3 : 0.24, 0.006), primaryMat, [0, 0.018, -0.32]);
    // Top picatinny rail
    add(new THREE.BoxGeometry(0.022, 0.014, 0.56), accentMat, [0, 0.066, -0.14]);
    // Barrel
    add(new THREE.CylinderGeometry(0.012, 0.014, 0.28, 12), steelMat, [0, 0.022, -0.54], [Math.PI / 2, 0, 0]);
    if (isKestrel) {
      // Suppressor
      add(new THREE.CylinderGeometry(0.024, 0.024, 0.19, 14), secondaryMat, [0, 0.022, -0.68], [Math.PI / 2, 0, 0]);
      add(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 14), accentMat, [0, 0.022, -0.6], [Math.PI / 2, 0, 0]);
      muzzleZ = -0.79;
    } else {
      // Muzzle brake
      add(new THREE.CylinderGeometry(0.018, 0.016, 0.065, 10), accentMat, [0, 0.022, -0.69], [Math.PI / 2, 0, 0]);
      muzzleZ = -0.74;
    }
    // Magazine (slightly curved look)
    add(new THREE.BoxGeometry(0.032, 0.17, 0.068), secondaryMat, [0, -0.13, -0.08], [0.16, 0, 0]);
    add(new THREE.BoxGeometry(0.036, 0.02, 0.072), accentMat, [0, -0.215, -0.094], [0.16, 0, 0]);
    // Pistol grip
    add(new THREE.BoxGeometry(0.034, 0.115, 0.048), gripMat, [0, -0.1, 0.11], [-0.28, 0, 0]);
    // Vertical foregrip
    add(new THREE.CylinderGeometry(0.015, 0.013, 0.095, 10), gripMat, [0, -0.058, -0.34]);
    // Buffer tube & tactical stock
    add(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 10), accentMat, [0, 0.015, 0.24], [Math.PI / 2, 0, 0]);
    add(makeBeveledRect(0.042, 0.11, 0.12, 0.006), secondaryMat, [0, -0.01, 0.34]);
    // Optic (ACOG for Kestrel, holographic for VX-47)
    if (isKestrel) {
      add(new THREE.CylinderGeometry(0.024, 0.022, 0.14, 14), secondaryMat, [0, 0.1, 0.0], [Math.PI / 2, 0, 0]);
      add(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 12), lensMat, [0, 0.1, 0.072], [Math.PI / 2, 0, 0]);
    } else {
      add(new THREE.BoxGeometry(0.044, 0.046, 0.088), secondaryMat, [0, 0.096, 0.01]);
      add(new THREE.BoxGeometry(0.034, 0.028, 0.01), lensMat, [0, 0.098, 0.054]);
    }
  } else if (def.category === 'smg') {
    const isBullpup = def.id === 'wasp_pdw';
    // Compact receiver
    add(makeBeveledRect(0.048, 0.072, isBullpup ? 0.38 : 0.28, 0.007), primaryMat, [0, 0.018, isBullpup ? 0.0 : -0.02]);
    // Shroud
    add(new THREE.BoxGeometry(0.042, 0.052, 0.14), secondaryMat, [0, 0.015, -0.22]);
    // Top rail
    add(new THREE.BoxGeometry(0.02, 0.012, 0.34), accentMat, [0, 0.062, -0.06]);
    // Barrel
    add(new THREE.CylinderGeometry(0.011, 0.012, 0.16, 10), steelMat, [0, 0.02, -0.34], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.016, 0.014, 0.045, 10), accentMat, [0, 0.02, -0.43], [Math.PI / 2, 0, 0]);
    muzzleZ = -0.47;
    // Magazine
    if (isBullpup) {
      add(new THREE.BoxGeometry(0.038, 0.028, 0.24), secondaryMat, [0, 0.068, 0.04]);
      add(new THREE.BoxGeometry(0.026, 0.14, 0.042), secondaryMat, [0, -0.09, 0.14], [0.1, 0, 0]);
    } else {
      add(new THREE.BoxGeometry(0.026, 0.2, 0.038), secondaryMat, [0, -0.11, -0.11], [-0.14, 0, 0]);
      add(new THREE.BoxGeometry(0.03, 0.018, 0.042), accentMat, [0, -0.205, -0.096], [-0.14, 0, 0]);
    }
    // Grip
    add(new THREE.BoxGeometry(0.032, 0.11, 0.044), gripMat, [0, -0.088, isBullpup ? -0.06 : 0.08], [-0.25, 0, 0]);
    // Folding wire stock
    add(new THREE.BoxGeometry(0.014, 0.016, 0.18), steelMat, [0.018, 0.02, 0.21]);
    add(new THREE.BoxGeometry(0.036, 0.088, 0.03), secondaryMat, [0, -0.01, 0.29]);
    // Reflex optic
    add(new THREE.BoxGeometry(0.034, 0.034, 0.056), secondaryMat, [0, 0.088, -0.02]);
    add(new THREE.BoxGeometry(0.024, 0.02, 0.008), lensMat, [0, 0.09, 0.01]);
  } else {
    // Shotgun
    const isDrum = def.id === 'ironclad_sg4';
    add(makeBeveledRect(0.056, 0.074, 0.34, 0.008), primaryMat, [0, 0.018, -0.02]);
    // Heavy barrel
    add(new THREE.CylinderGeometry(0.018, 0.02, 0.46, 12), steelMat, [0, 0.034, -0.4], [Math.PI / 2, 0, 0]);
    // Under-barrel tube
    add(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 12), secondaryMat, [0, -0.006, -0.38], [Math.PI / 2, 0, 0]);
    // Pump / forend
    add(makeBeveledRect(0.054, 0.056, 0.2, 0.006), primaryMat, [0, -0.008, -0.36]);
    // Top rail & muzzle choke
    add(new THREE.BoxGeometry(0.024, 0.014, 0.42), accentMat, [0, 0.064, -0.1]);
    add(new THREE.CylinderGeometry(0.023, 0.021, 0.055, 10), accentMat, [0, 0.034, -0.64], [Math.PI / 2, 0, 0]);
    muzzleZ = -0.69;
    if (isDrum) {
      add(new THREE.CylinderGeometry(0.085, 0.085, 0.068, 18), secondaryMat, [0, -0.095, -0.08], [Math.PI / 2, 0, 0]);
      add(new THREE.CylinderGeometry(0.052, 0.052, 0.074, 14), accentMat, [0, -0.095, -0.08], [Math.PI / 2, 0, 0]);
    }
    // Grip & heavy stock
    add(new THREE.BoxGeometry(0.036, 0.115, 0.05), gripMat, [0, -0.095, 0.12], [-0.32, 0, 0]);
    add(makeBeveledRect(0.048, 0.115, 0.24, 0.007), secondaryMat, [0, -0.018, 0.27]);
    // Ghost ring optic
    add(new THREE.TorusGeometry(0.022, 0.005, 8, 16), steelMat, [0, 0.09, 0.02]);
    add(new THREE.BoxGeometry(0.008, 0.024, 0.008), accentMat, [0, 0.06, -0.6]);
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.025, muzzleZ);
  group.add(muzzle);

  const flashGeo = new THREE.PlaneGeometry(0.28, 0.28);
  const flashMat = new THREE.MeshBasicMaterial({
    map: textures.getMuzzleFlash(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  geometries.push(flashGeo);
  materials.push(flashMat);
  const flashMesh = new THREE.Mesh(flashGeo, flashMat);
  flashMesh.position.set(0, 0, -0.02);
  flashMesh.visible = false;
  muzzle.add(flashMesh);

  return {
    group,
    muzzle,
    flashMesh,
    materials,
    geometries,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export interface ViewmodelRig {
  root: THREE.Group;
  weaponPivot: THREE.Group;
  weapon: BuiltWeapon | null;
  sleeveMat: THREE.MeshStandardMaterial;
  gloveMat: THREE.MeshStandardMaterial;
  setWeapon: (weaponId: string, skinId: WeaponSkinId) => void;
  setPalette: (palette: OperatorPalette) => void;
  dispose: () => void;
}

export function createViewmodelRig(
  weaponId: string,
  skinId: WeaponSkinId,
  palette: OperatorPalette,
  textures: TextureLibrary,
): ViewmodelRig {
  const root = new THREE.Group();
  const weaponPivot = new THREE.Group();
  root.add(weaponPivot);

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: palette.cloth,
    roughness: 0.86,
    metalness: 0.05,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: '#1b1f24',
    roughness: 0.78,
    metalness: 0.1,
  });

  const armGeos: THREE.BufferGeometry[] = [];
  const addArm = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rot: [number, number, number],
  ) => {
    armGeos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = false;
    m.receiveShadow = false;
    weaponPivot.add(m);
  };

  // Left support forearm & glove
  addArm(new THREE.CylinderGeometry(0.044, 0.054, 0.36, 10), sleeveMat, [-0.14, -0.18, -0.16], [1.05, 0.32, -0.58]);
  addArm(new THREE.BoxGeometry(0.056, 0.064, 0.088), gloveMat, [-0.015, -0.058, -0.32], [0.1, 0.25, 0.15]);

  // Right firing forearm & glove
  addArm(new THREE.CylinderGeometry(0.042, 0.052, 0.32, 10), sleeveMat, [0.12, -0.2, 0.24], [0.95, -0.22, 0.42]);
  addArm(new THREE.BoxGeometry(0.054, 0.064, 0.082), gloveMat, [0.008, -0.095, 0.11], [-0.2, 0, 0]);

  const rig: ViewmodelRig = {
    root,
    weaponPivot,
    weapon: null,
    sleeveMat,
    gloveMat,
    setWeapon: (wId, sId) => {
      if (rig.weapon) {
        weaponPivot.remove(rig.weapon.group);
        rig.weapon.dispose();
      }
      rig.weapon = buildWeaponMesh(wId, sId, textures, false);
      weaponPivot.add(rig.weapon.group);
    },
    setPalette: (pal) => {
      sleeveMat.color.set(pal.cloth);
    },
    dispose: () => {
      if (rig.weapon) {
        rig.weapon.dispose();
        rig.weapon = null;
      }
      armGeos.forEach((g) => g.dispose());
      sleeveMat.dispose();
      gloveMat.dispose();
    },
  };

  rig.setWeapon(weaponId, skinId);
  return rig;
}
