import * as THREE from 'three';
import { getOperator, resolveOperatorPalette } from '../catalog';
import type { TextureLibrary } from '../textures';
import type { OperatorId, OperatorSkinId, TeamId, WeaponSkinId } from '../types';
import { buildWeaponMesh, type BuiltWeapon } from './weapons';

export interface CharacterRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  headPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponAnchor: THREE.Group;
  weapon: BuiltWeapon | null;
  hitHead: THREE.Mesh;
  hitBody: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
  geometries: THREE.BufferGeometry[];
  flashTimer: number;
  labelSprite: THREE.Sprite | null;
  labelCanvas: HTMLCanvasElement | null;
  labelTex: THREE.CanvasTexture | null;
  setWeapon: (weaponId: string, skinId: WeaponSkinId) => void;
  updateLabel: (name: string, team: TeamId, hpRatio: number, isAlly: boolean) => void;
  triggerHitFlash: () => void;
  animate: (
    dt: number,
    elapsed: number,
    state: {
      speed: number;
      crouch: boolean;
      alive: boolean;
      firing: boolean;
      lobbyPose?: boolean;
      inspectWeapon?: boolean;
    },
  ) => void;
  dispose: () => void;
}

/**
 * Builds an articulated composite 3D tactical operator facing -Z, grounded at y = 0.
 * Total standing height ~ 1.84m.
 */
export function buildCharacterRig(
  operatorId: OperatorId,
  skinId: OperatorSkinId,
  weaponId: string,
  weaponSkinId: WeaponSkinId,
  textures: TextureLibrary,
  opts?: {
    castShadow?: boolean;
    teamTint?: TeamId;
    withHitboxes?: boolean;
    withLabel?: boolean;
    entityId?: string;
    isAlly?: boolean;
  },
): CharacterRig {
  const castShadow = opts?.castShadow ?? true;
  const op = getOperator(operatorId);
  const pal = resolveOperatorPalette(operatorId, skinId);

  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.MeshStandardMaterial[] = [];

  const accentHex =
    opts?.teamTint === 'alpha'
      ? '#3b82f6'
      : opts?.teamTint === 'bravo'
        ? '#e04242'
        : pal.accent;
  const visorHex =
    opts?.teamTint === 'alpha'
      ? '#5aa7ff'
      : opts?.teamTint === 'bravo'
        ? '#ff5850'
        : pal.visor;

  const clothMat = new THREE.MeshStandardMaterial({ color: pal.cloth, roughness: 0.86, metalness: 0.04 });
  const armorMat = new THREE.MeshStandardMaterial({ color: pal.armor, roughness: 0.52, metalness: 0.22 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: pal.helmet, roughness: 0.44, metalness: 0.28 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#242930', roughness: 0.26, metalness: 0.84 });
  const bootMat = new THREE.MeshStandardMaterial({ color: pal.boots, roughness: 0.78, metalness: 0.1 });
  const packMat = new THREE.MeshStandardMaterial({ color: pal.pack, roughness: 0.74, metalness: 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: opts?.teamTint ? 0.35 : 0.08,
    roughness: 0.35,
    metalness: 0.6,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorHex,
    emissive: visorHex,
    emissiveIntensity: opts?.teamTint ? 0.55 : 0.32,
    roughness: 0.1,
    metalness: 0.9,
  });
  const maskMat = new THREE.MeshStandardMaterial({ color: '#1b1e22', roughness: 0.9, metalness: 0.0 });

  materials.push(clothMat, armorMat, helmetMat, metalMat, bootMat, packMat, accentMat, visorMat, maskMat);
  const baseEmissives = materials.map((m) => m.emissive.clone());
  const baseEmissiveInts = materials.map((m) => m.emissiveIntensity);

  const add = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rot?: [number, number, number],
  ) => {
    geometries.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Pelvis / hip pivot (y = 0.92 above ground)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.92, 0);
  root.add(pelvis);

  // Tactical belt & hip armor
  add(pelvis, new THREE.BoxGeometry(0.34, 0.12, 0.22), clothMat, [0, 0, 0]);
  add(pelvis, new THREE.BoxGeometry(0.37, 0.065, 0.25), armorMat, [0, 0.02, 0]);
  add(pelvis, new THREE.BoxGeometry(0.08, 0.055, 0.04), metalMat, [0, 0.02, -0.12]);
  // Hip pouches
  add(pelvis, new THREE.BoxGeometry(0.07, 0.1, 0.12), packMat, [-0.2, 0.0, 0.0]);
  add(pelvis, new THREE.BoxGeometry(0.07, 0.11, 0.1), packMat, [0.2, 0.0, -0.02]);

  // Legs (pivot at hip y = 0, boot sole ends at y = -0.92)
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.115, -0.04, 0);
    pelvis.add(leg);
    // Thigh
    add(leg, new THREE.CapsuleGeometry(0.074, 0.28, 6, 10), clothMat, [0, -0.21, 0]);
    // Thigh holster / strap
    add(leg, new THREE.CylinderGeometry(0.079, 0.076, 0.045, 10), armorMat, [0, -0.18, 0]);
    if (side === 1) {
      add(leg, new THREE.BoxGeometry(0.048, 0.13, 0.085), armorMat, [0.075, -0.2, -0.01]);
    }
    // Knee pad
    add(leg, new THREE.BoxGeometry(0.11, 0.11, 0.06), armorMat, [0, -0.43, -0.068]);
    // Shin
    add(leg, new THREE.CapsuleGeometry(0.06, 0.26, 6, 10), clothMat, [0, -0.62, 0.005]);
    // Tactical boot (bottom at -0.88 relative to leg => 0.92 - 0.04 - 0.88 = 0.0)
    add(leg, new THREE.BoxGeometry(0.12, 0.14, 0.18), bootMat, [0, -0.81, 0.0]);
    add(leg, new THREE.BoxGeometry(0.122, 0.07, 0.24), bootMat, [0, -0.845, -0.035]);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Torso (pivot at waist)
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  const isHeavy = op.silhouette === 'heavy';
  const chestW = isHeavy ? 0.44 : 0.39;
  add(torso, new THREE.BoxGeometry(chestW, 0.48, 0.24), clothMat, [0, 0.24, 0]);
  // Plate carrier front & back
  add(torso, new THREE.BoxGeometry(chestW * 0.84, 0.38, 0.285), armorMat, [0, 0.25, 0]);
  // Angled upper chest yoke
  add(torso, new THREE.BoxGeometry(chestW * 0.96, 0.12, 0.255), armorMat, [0, 0.44, 0]);
  // Three front magazine pouches
  for (let i = -1; i <= 1; i++) {
    add(torso, new THREE.BoxGeometry(0.072, 0.14, 0.06), packMat, [i * 0.088, 0.15, -0.155]);
  }
  // Chest radio & accent patch
  add(torso, new THREE.BoxGeometry(0.095, 0.042, 0.02), accentMat, [0, 0.33, -0.146]);
  add(torso, new THREE.BoxGeometry(0.055, 0.1, 0.04), metalMat, [-0.14, 0.33, -0.145]);
  add(torso, new THREE.CylinderGeometry(0.005, 0.005, 0.18, 6), metalMat, [-0.155, 0.47, -0.13]);

  // Backpack & antenna
  add(torso, new THREE.BoxGeometry(0.28, 0.36, 0.14), packMat, [0, 0.26, 0.19]);
  add(torso, new THREE.BoxGeometry(0.22, 0.12, 0.06), armorMat, [0, 0.16, 0.265]);
  add(torso, new THREE.CylinderGeometry(0.004, 0.006, 0.32, 6), metalMat, [0.11, 0.56, 0.21]);

  if (isHeavy) {
    // Heavy blast collar
    add(torso, new THREE.CylinderGeometry(0.16, 0.19, 0.12, 12, 1, true), armorMat, [0, 0.52, 0.02]);
  } else if (op.silhouette === 'scout') {
    // Insulated storm collar/scarf
    add(torso, new THREE.TorusGeometry(0.11, 0.045, 8, 14), packMat, [0, 0.49, 0], [Math.PI / 2, 0, 0]);
  }

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.52, 0);
  torso.add(headPivot);

  // Neck & balaclava head
  add(headPivot, new THREE.CylinderGeometry(0.062, 0.072, 0.09, 10), maskMat, [0, 0.03, 0]);
  add(headPivot, new THREE.SphereGeometry(0.112, 14, 12), maskMat, [0, 0.145, 0]);

  // Ballistic helmet shell (hemisphere + rim)
  add(headPivot, new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), helmetMat, [0, 0.155, 0.008]);
  add(headPivot, new THREE.BoxGeometry(0.255, 0.035, 0.24), helmetMat, [0, 0.145, 0.02]);
  // Visor / goggles
  add(headPivot, new THREE.BoxGeometry(0.175, 0.058, 0.065), visorMat, [0, 0.14, -0.092]);
  // Comm ear cups
  add(headPivot, new THREE.CylinderGeometry(0.046, 0.046, 0.04, 10), metalMat, [-0.132, 0.14, 0.01], [0, 0, Math.PI / 2]);
  add(headPivot, new THREE.CylinderGeometry(0.046, 0.046, 0.04, 10), metalMat, [0.132, 0.14, 0.01], [0, 0, Math.PI / 2]);

  // Unique operator silhouette headgear
  if (op.silhouette === 'recon') {
    // Dual-tube NVG mount
    add(headPivot, new THREE.BoxGeometry(0.08, 0.04, 0.05), metalMat, [0, 0.22, -0.115]);
    add(headPivot, new THREE.CylinderGeometry(0.018, 0.018, 0.075, 10), metalMat, [-0.032, 0.22, -0.145], [Math.PI / 2, 0, 0]);
    add(headPivot, new THREE.CylinderGeometry(0.018, 0.018, 0.075, 10), metalMat, [0.032, 0.22, -0.145], [Math.PI / 2, 0, 0]);
  } else if (op.silhouette === 'assault') {
    // Helmet strobe & accent band
    add(headPivot, new THREE.BoxGeometry(0.045, 0.028, 0.07), metalMat, [0, 0.29, 0.02]);
    add(headPivot, new THREE.BoxGeometry(0.028, 0.016, 0.04), accentMat, [0, 0.305, 0.02]);
  } else if (op.silhouette === 'heavy') {
    // Armored brow mandible & visor guard
    add(headPivot, new THREE.BoxGeometry(0.22, 0.055, 0.12), armorMat, [0, 0.08, -0.075]);
    add(headPivot, new THREE.BoxGeometry(0.23, 0.035, 0.08), accentMat, [0, 0.2, -0.095]);
  } else if (op.silhouette === 'scout') {
    // Monocular rangefinder
    add(headPivot, new THREE.BoxGeometry(0.055, 0.035, 0.05), metalMat, [0.02, 0.22, -0.11]);
    add(headPivot, new THREE.CylinderGeometry(0.02, 0.02, 0.095, 10), metalMat, [0.048, 0.175, -0.14], [Math.PI / 2, 0, 0]);
  }

  // Arms
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * (chestW / 2 + 0.065), 0.41, 0);
    torso.add(arm);
    // Shoulder pauldron
    const pSize = isHeavy ? 0.165 : 0.125;
    add(arm, new THREE.BoxGeometry(pSize, pSize * 1.05, 0.16), armorMat, [side * 0.015, 0.0, 0]);
    // Team / accent stripe on shoulder
    add(arm, new THREE.BoxGeometry(pSize + 0.012, 0.035, 0.11), accentMat, [side * 0.02, -0.02, 0]);
    // Upper arm
    add(arm, new THREE.CapsuleGeometry(0.056, 0.2, 6, 10), clothMat, [0, -0.16, 0]);
    // Forearm
    add(arm, new THREE.CapsuleGeometry(0.048, 0.2, 6, 10), clothMat, [0, -0.37, -0.04], [0.22, 0, 0]);
    // Glove
    add(arm, new THREE.BoxGeometry(0.078, 0.095, 0.09), bootMat, [0, -0.52, -0.085]);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Weapon anchor attached to torso for clean two-handed combat & lobby stance
  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0.16, 0.22, -0.34);
  torso.add(weaponAnchor);

  // Invisible simplified proxy hitboxes for fast accurate raycasting
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitHeadGeo = new THREE.SphereGeometry(0.21, 8, 8);
  const hitBodyGeo = new THREE.BoxGeometry(0.62, 1.32, 0.48);
  geometries.push(hitHeadGeo, hitBodyGeo);
  const hitHead = new THREE.Mesh(hitHeadGeo, hitMat);
  hitHead.position.set(0, 1.66, 0);
  hitHead.userData = { entityId: opts?.entityId ?? '', part: 'head' };
  const hitBody = new THREE.Mesh(hitBodyGeo, hitMat);
  hitBody.position.set(0, 0.78, 0);
  hitBody.userData = { entityId: opts?.entityId ?? '', part: 'body' };
  if (opts?.withHitboxes) {
    root.add(hitHead, hitBody);
  }

  // Optional overhead nameplate & health bar sprite
  let labelSprite: THREE.Sprite | null = null;
  let labelCanvas: HTMLCanvasElement | null = null;
  let labelTex: THREE.CanvasTexture | null = null;
  let labelMat: THREE.SpriteMaterial | null = null;
  if (opts?.withLabel) {
    labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256;
    labelCanvas.height = 64;
    labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
    labelSprite = new THREE.Sprite(labelMat);
    labelSprite.position.set(0, 2.22, 0);
    labelSprite.scale.set(1.65, 0.42, 1);
    labelSprite.renderOrder = 20;
    root.add(labelSprite);
  }

  let flashTimer = 0;

  const rig: CharacterRig = {
    root,
    pelvis,
    torso,
    headPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponAnchor,
    weapon: null,
    hitHead,
    hitBody,
    materials,
    geometries,
    flashTimer: 0,
    labelSprite,
    labelCanvas,
    labelTex,
    setWeapon: (wId, sId) => {
      if (rig.weapon) {
        weaponAnchor.remove(rig.weapon.group);
        rig.weapon.dispose();
      }
      rig.weapon = buildWeaponMesh(wId, sId, textures, castShadow);
      rig.weapon.group.scale.setScalar(1.06);
      weaponAnchor.add(rig.weapon.group);
    },
    updateLabel: (name, team, hpRatio, isAlly) => {
      if (!labelCanvas || !labelTex) return;
      const ctx = labelCanvas.getContext('2d')!;
      ctx.clearRect(0, 0, 256, 64);
      const color = isAlly ? '#5aa7ff' : team === 'alpha' ? '#5aa7ff' : '#ff5a52';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillText(name, 129, 27);
      ctx.fillStyle = isAlly ? '#dbeafe' : '#ffffff';
      ctx.fillText(name, 128, 26);

      const bw = 128;
      const bh = 8;
      const bx = 64;
      const by = 38;
      ctx.fillStyle = 'rgba(12,16,20,0.78)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = color;
      ctx.fillRect(bx + 1, by + 1, Math.max(0, (bw - 2) * Math.min(1, Math.max(0, hpRatio))), bh - 2);
      labelTex.needsUpdate = true;
    },
    triggerHitFlash: () => {
      flashTimer = 0.11;
    },
    animate: (dt, elapsed, state) => {
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
        const f = flashTimer / 0.11;
        for (let i = 0; i < materials.length; i++) {
          materials[i].emissive.copy(baseEmissives[i]).lerp(_white, f * 0.85);
          materials[i].emissiveIntensity = baseEmissiveInts[i] + f * 1.4;
        }
      } else if (rig.flashTimer > 0) {
        for (let i = 0; i < materials.length; i++) {
          materials[i].emissive.copy(baseEmissives[i]);
          materials[i].emissiveIntensity = baseEmissiveInts[i];
        }
      }
      rig.flashTimer = flashTimer;

      if (!state.alive) {
        pelvis.rotation.x = THREE.MathUtils.damp(pelvis.rotation.x, -Math.PI / 2, 9, dt);
        pelvis.position.y = THREE.MathUtils.damp(pelvis.position.y, 0.18, 9, dt);
        if (labelSprite) labelSprite.visible = false;
        return;
      }

      if (labelSprite) labelSprite.visible = true;
      const breath = Math.sin(elapsed * 2.1);

      if (state.lobbyPose) {
        // Confident hero low-ready stance
        pelvis.position.y = THREE.MathUtils.damp(pelvis.position.y, 0.92 + breath * 0.008, 6, dt);
        pelvis.rotation.x = THREE.MathUtils.damp(pelvis.rotation.x, 0, 6, dt);
        pelvis.rotation.y = THREE.MathUtils.damp(pelvis.rotation.y, 0.24, 6, dt);
        torso.rotation.y = THREE.MathUtils.damp(torso.rotation.y, -0.18, 6, dt);
        torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, 0.03 + breath * 0.012, 6, dt);
        headPivot.rotation.y = THREE.MathUtils.damp(
          headPivot.rotation.y,
          -0.06 + Math.sin(elapsed * 0.65) * 0.09,
          4,
          dt,
        );
        headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, -0.02 + breath * 0.01, 4, dt);

        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, -0.08, 6, dt);
        leftLeg.rotation.z = THREE.MathUtils.damp(leftLeg.rotation.z, 0.06, 6, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0.1, 6, dt);
        rightLeg.rotation.z = THREE.MathUtils.damp(rightLeg.rotation.z, -0.06, 6, dt);

        if (state.inspectWeapon) {
          weaponAnchor.position.set(
            THREE.MathUtils.damp(weaponAnchor.position.x, 0.02, 7, dt),
            THREE.MathUtils.damp(weaponAnchor.position.y, 0.29 + breath * 0.008, 7, dt),
            THREE.MathUtils.damp(weaponAnchor.position.z, -0.34, 7, dt),
          );
          weaponAnchor.rotation.set(
            THREE.MathUtils.damp(weaponAnchor.rotation.x, 0.06, 7, dt),
            THREE.MathUtils.damp(weaponAnchor.rotation.y, Math.PI * 0.42, 7, dt),
            THREE.MathUtils.damp(weaponAnchor.rotation.z, 0.08, 7, dt),
          );
          rightArm.rotation.set(0.95, 0.15, -0.15);
          leftArm.rotation.set(1.02, -0.35, 0.28);
        } else {
          // Low-ready diagonal rifle carry
          weaponAnchor.position.set(
            THREE.MathUtils.damp(weaponAnchor.position.x, 0.05, 6, dt),
            THREE.MathUtils.damp(weaponAnchor.position.y, 0.2 + breath * 0.01, 6, dt),
            THREE.MathUtils.damp(weaponAnchor.position.z, -0.26, 6, dt),
          );
          weaponAnchor.rotation.set(
            THREE.MathUtils.damp(weaponAnchor.rotation.x, -0.34, 6, dt),
            THREE.MathUtils.damp(weaponAnchor.rotation.y, 0.68, 6, dt),
            THREE.MathUtils.damp(weaponAnchor.rotation.z, 0.22, 6, dt),
          );
          rightArm.rotation.set(0.72, 0.24, -0.16);
          leftArm.rotation.set(0.88, -0.45, 0.25);
        }
        return;
      }

      // Arena locomotion animation
      const speedNorm = Math.min(1.4, state.speed / 5.2);
      const stride = Math.sin(elapsed * (6.8 + speedNorm * 4.5)) * 0.62 * Math.min(1, speedNorm);
      const bob = Math.abs(Math.cos(elapsed * (6.8 + speedNorm * 4.5))) * 0.05 * Math.min(1, speedNorm);
      const targetPelvisY = (state.crouch ? 0.66 : 0.92) + bob;

      pelvis.position.y = THREE.MathUtils.damp(pelvis.position.y, targetPelvisY, 12, dt);
      pelvis.rotation.x = THREE.MathUtils.damp(pelvis.rotation.x, state.crouch ? 0.16 : 0, 12, dt);
      pelvis.rotation.y = THREE.MathUtils.damp(pelvis.rotation.y, 0.12, 10, dt);

      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, stride + (state.crouch ? -0.35 : 0), 14, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -stride + (state.crouch ? -0.35 : 0), 14, dt);
      leftLeg.rotation.z = 0.03;
      rightLeg.rotation.z = -0.03;

      const recoilKick = state.firing ? 0.05 : 0;
      torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, 0.04 + recoilKick, 14, dt);
      torso.rotation.y = THREE.MathUtils.damp(torso.rotation.y, -0.12, 12, dt);
      headPivot.rotation.y = 0;

      weaponAnchor.position.set(0.16, 0.26, -0.34 + recoilKick);
      weaponAnchor.rotation.set(recoilKick * 0.7, 0.08, 0);
      rightArm.rotation.set(1.32, 0.08, -0.12);
      leftArm.rotation.set(1.26, -0.58, 0.35);
    },
    dispose: () => {
      if (rig.weapon) {
        rig.weapon.dispose();
        rig.weapon = null;
      }
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      hitMat.dispose();
      labelTex?.dispose();
      labelMat?.dispose();
    },
  };

  rig.setWeapon(weaponId, weaponSkinId);
  // Orient front face toward -Z (already modeled with visor at -Z)
  return rig;
}

const _white = new THREE.Color('#ffffff');
