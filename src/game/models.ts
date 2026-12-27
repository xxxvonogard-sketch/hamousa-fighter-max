import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { BuildingId, UnitKind } from './types';
import type { ProceduralTextureSet } from './textures';

export interface UnitVisualRefs {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cape: THREE.Mesh | null;
  winterGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  selectRing: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hpFill: THREE.Mesh;
  hitBox: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
}

export interface BuildingVisualRefs {
  root: THREE.Group;
  levelGroup: THREE.Group;
  beacon?: THREE.Mesh;
  crystal?: THREE.Mesh;
  banner?: THREE.Mesh;
  hitBox: THREE.Mesh;
}

export interface PalaceZoneRefs {
  root: THREE.Group;
  bannerMats: THREE.MeshStandardMaterial[];
  roofMats: THREE.MeshStandardMaterial[];
  ringMat: THREE.MeshBasicMaterial;
  progressArc: THREE.Mesh;
}

const _sharedMats = {
  skin: new THREE.MeshStandardMaterial({ color: 0xf4c79a, roughness: 0.62, metalness: 0.02 }),
  hairBrown: new THREE.MeshStandardMaterial({ color: 0x623718, roughness: 0.72, metalness: 0.04 }),
  hairBrownDark: new THREE.MeshStandardMaterial({ color: 0x43230f, roughness: 0.76, metalness: 0.03 }),
  blackBoot: new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.35, metalness: 0.32 }),
  gunMetal: new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.3, metalness: 0.85 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.9 }),
  woodHandle: new THREE.MeshStandardMaterial({ color: 0x5d381d, roughness: 0.82 }),
  diamond: new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xcbd5e1,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.9,
  }),
};

function rbox(
  w: number,
  h: number,
  d: number,
  r: number,
  mat: THREE.Material | THREE.Material[],
  x = 0,
  y = 0,
  z = 0,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w * 0.45, h * 0.45, d * 0.45)), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function buildPistol(isGold: boolean, goldMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = isGold ? goldMat : _sharedMats.gunMetal;
  // Ergonomic grip + ammo magazine base
  g.add(rbox(0.082, 0.21, 0.105, 0.02, _sharedMats.woodHandle, 0, -0.06, -0.02));
  g.add(rbox(0.075, 0.05, 0.095, 0.01, _sharedMats.steel, 0, -0.17, -0.02));
  // Heavy beveled slide barrel + top sight rib
  g.add(rbox(0.095, 0.115, 0.39, 0.022, bodyMat, 0, 0.06, 0.11));
  g.add(rbox(0.032, 0.024, 0.34, 0.008, _sharedMats.steel, 0, 0.125, 0.11));
  // Silver muzzle compensator tip
  const muzzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.11, 10),
    _sharedMats.steel
  );
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.06, 0.32);
  g.add(muzzle);
  return g;
}

/** 3D Medical Syringe (حقنة طبية) carried by Royal Medic */
function buildSyringe(): THREE.Group {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xd1fae5,
    roughness: 0.14,
    metalness: 0.15,
    transparent: true,
    opacity: 0.9,
  });
  const serumMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  // Barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.36, 12), glassMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.04, 0.12);
  g.add(barrel);
  // Glowing green serum inside + subtle glowing ring
  const serum = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.23, 12), serumMat);
  serum.rotation.x = Math.PI / 2;
  serum.position.set(0, 0.04, 0.14);
  g.add(serum);
  const serumRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.01, 6, 12), serumMat);
  serumRing.position.set(0, 0.04, 0.24);
  g.add(serumRing);
  // Plunger rod + cap + finger flanges
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), whiteMat);
  rod.rotation.x = Math.PI / 2;
  rod.position.set(0, 0.04, -0.09);
  const flange = rbox(0.18, 0.04, 0.025, 0.01, whiteMat, 0, 0.04, -0.05);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.03, 12), whiteMat);
  cap.rotation.x = Math.PI / 2;
  cap.position.set(0, 0.04, -0.18);
  g.add(rod, flange, cap);
  // Fine silver needle pointing forward
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.013, 0.22, 8), _sharedMats.steel);
  needle.rotation.x = Math.PI / 2;
  needle.position.set(0, 0.04, 0.39);
  g.add(needle);
  return g;
}

function buildSculptedHairBack(headGroup: THREE.Group, isKing: boolean) {
  // Smooth rounded hair cap & layered locks peeking out on sides and back
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.325, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    _sharedMats.hairBrown
  );
  cap.position.set(0, 0.09, -0.02);
  cap.scale.set(1.02, 0.92, 1.0);
  headGroup.add(cap);

  // Side locks
  headGroup.add(rbox(0.1, 0.32, 0.34, 0.03, _sharedMats.hairBrown, -0.27, 0.07, -0.05));
  headGroup.add(rbox(0.1, 0.32, 0.34, 0.03, _sharedMats.hairBrown, 0.27, 0.07, -0.05));

  // Layered spiky hair tufts at the back (matching reference rear views!)
  const tufts: [number, number, number, number][] = [
    [-0.18, -0.04, -0.25, 0.25],
    [-0.06, -0.06, -0.27, 0.08],
    [0.06, -0.06, -0.27, -0.1],
    [0.18, -0.04, -0.25, -0.25],
    [0, 0.05, -0.28, 0.02],
  ];
  for (const [tx, ty, tz, rz] of tufts) {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.085, 0.26, 6),
      tx % 0.12 === 0 ? _sharedMats.hairBrownDark : _sharedMats.hairBrown
    );
    spike.position.set(tx, ty, tz);
    spike.rotation.set(Math.PI * 0.92, 0, rz);
    headGroup.add(spike);
  }

  if (isKing) {
    // Lush sweeping front hair waves beneath the diamond crown
    const wave1 = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      _sharedMats.hairBrown
    );
    wave1.scale.set(1.5, 0.65, 0.9);
    wave1.position.set(-0.08, 0.26, 0.14);
    wave1.rotation.z = 0.2;
    const wave2 = wave1.clone();
    wave2.position.set(0.12, 0.24, 0.14);
    wave2.rotation.z = -0.22;
    headGroup.add(wave1, wave2);
  }
}

/**
 * Builds high-clarity rounded 3D Roblox-style characters matching all 3 attached images:
 * - King: exact emerald-eyed grin face, thick sculpted brown hair, tall diamond-studded golden crown,
 *   black & gold brocade chest/boots, fringed golden shoulder epaulettes, sweeping black velvet cape
 *   with golden laurel crown + "oxnejxjd" emblem, and golden royal pistol!
 * - Blue / Red Army & Red Giants (3x strength): rounded head w/ gold-irised grin face,
 *   tilted rounded beret w/ black shield badge ("★ oxnejxjd"), layered brown hair, black boots, pistol!
 */
export function buildUnitModel(
  kind: UnitKind,
  scale: number,
  textures: ProceduralTextureSet
): UnitVisualRefs {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Soft grounded contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const selectRing = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: textures.selectionRing,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  selectRing.rotation.x = -Math.PI / 2;
  selectRing.position.y = 0.04;
  selectRing.visible = false;
  root.add(selectRing);

  const isKing = kind === 'king';
  const isEnemy = kind === 'red_soldier' || kind === 'red_giant';
  const isGiant = kind === 'red_giant';
  const isCaptain = kind === 'blue_captain';
  const isMedic = kind === 'blue_medic';
  const isStrong = kind === 'blue_strong';

  const flashMaterials: THREE.MeshStandardMaterial[] = [];

  const uniformMat = new THREE.MeshStandardMaterial({
    color: isKing
      ? 0x101217 // Luxury jet black
      : isCaptain
        ? 0xeab308 // Gleaming Gold Follower (تابع الملك الذهبي)!
        : isMedic
          ? 0xf1f5f9 // Crisp white Royal Medic coat!
          : isEnemy
            ? isGiant
              ? 0xa80c12
              : 0xc80f18 // Deep vivid red from reference!
            : 0x0a22a8, // Vivid royal blue from reference!
    roughness: isKing ? 0.34 : isCaptain ? 0.24 : isMedic ? 0.38 : 0.44,
    metalness: isKing ? 0.38 : isCaptain ? 0.82 : isMedic ? 0.08 : 0.16,
    emissive: isCaptain ? 0x452b03 : 0x000000,
    emissiveIntensity: isCaptain ? 0.18 : 0,
  });
  flashMaterials.push(uniformMat);

  const medicCrossMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0x4c0519,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });
  const medicAccentMat = new THREE.MeshStandardMaterial({
    color: 0x6da7cc, // Soft medical scrub blue matching Image 1!
    roughness: 0.42,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0x6b4706,
    emissiveIntensity: 0.22,
    roughness: 0.18,
    metalness: 0.94,
  });

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // ===== LEGS (Rounded beveled Roblox legs) =====
  const kingLegFrontMat = new THREE.MeshStandardMaterial({
    map: textures.kingLeg,
    roughness: 0.32,
    metalness: 0.42,
  });
  const medicLegFrontMat = new THREE.MeshStandardMaterial({
    map: textures.medicLeg,
    roughness: 0.42,
    metalness: 0.04,
  });
  const legMat = isKing
    ? [uniformMat, uniformMat, uniformMat, uniformMat, kingLegFrontMat, uniformMat]
    : isMedic
      ? [uniformMat, uniformMat, uniformMat, uniformMat, medicLegFrontMat, uniformMat]
      : uniformMat;

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.2, 0.64, 0);
  leftLeg.add(rbox(0.32, 0.5, 0.34, 0.06, legMat, 0, -0.25, 0));
  leftLeg.add(rbox(0.355, 0.16, 0.4, 0.04, _sharedMats.blackBoot, 0, -0.55, 0.03));
  leftLeg.add(rbox(0.32, 0.075, 0.12, 0.03, _sharedMats.blackBoot, 0, -0.58, 0.19));
  if (isKing) leftLeg.add(rbox(0.36, 0.05, 0.39, 0.02, goldMat, 0, -0.48, 0.02));
  else if (!isMedic) leftLeg.add(rbox(0.24, 0.12, 0.06, 0.02, _sharedMats.blackBoot, 0, -0.28, 0.165));
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.2, 0.64, 0);
  rightLeg.add(rbox(0.32, 0.5, 0.34, 0.06, legMat, 0, -0.25, 0));
  rightLeg.add(rbox(0.355, 0.16, 0.4, 0.04, _sharedMats.blackBoot, 0, -0.55, 0.03));
  rightLeg.add(rbox(0.32, 0.075, 0.12, 0.03, _sharedMats.blackBoot, 0, -0.58, 0.19));
  if (isKing) rightLeg.add(rbox(0.36, 0.05, 0.39, 0.02, goldMat, 0, -0.48, 0.02));
  else if (!isMedic) rightLeg.add(rbox(0.24, 0.12, 0.06, 0.02, _sharedMats.blackBoot, 0, -0.28, 0.165));
  bodyGroup.add(rightLeg);

  // ===== TORSO (Rounded torso matching exact reference coat/uniform textures!) =====
  const torsoW = isStrong || isGiant ? 0.84 : 0.76;
  const kingChestMat = new THREE.MeshStandardMaterial({
    map: textures.kingChest,
    roughness: 0.3,
    metalness: 0.48,
  });
  const medicChestMat = new THREE.MeshStandardMaterial({
    map: textures.medicChest,
    roughness: 0.38,
    metalness: 0.05,
  });
  const torsoMat = isKing
    ? [uniformMat, uniformMat, uniformMat, uniformMat, kingChestMat, uniformMat]
    : isMedic
      ? [uniformMat, uniformMat, uniformMat, uniformMat, medicChestMat, uniformMat]
      : uniformMat;
  bodyGroup.add(rbox(torsoW, 0.74, 0.44, 0.08, torsoMat, 0, 1.0, 0));

  // Hip trim band matching reference seamless waist line
  bodyGroup.add(
    rbox(
      torsoW + 0.02,
      0.08,
      0.45,
      0.03,
      isKing ? goldMat : isMedic ? uniformMat : _sharedMats.blackBoot,
      0,
      0.66,
      0
    )
  );
  if (isKing) {
    // High golden collar, diamond brooch, braided chest aiguillette & flared tasset coat tails!
    bodyGroup.add(rbox(0.46, 0.12, 0.46, 0.03, goldMat, 0, 1.38, 0));
    bodyGroup.add(rbox(0.14, 0.14, 0.08, 0.02, _sharedMats.diamond, 0, 1.24, 0.23));
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 6, 14, Math.PI * 0.9), goldMat);
    cord.position.set(-0.18, 1.18, 0.21);
    cord.rotation.z = -1.9;
    bodyGroup.add(cord);
    // Gold-trimmed flared front coat tassets over thighs
    const tL = rbox(0.32, 0.28, 0.06, 0.02, uniformMat, -0.22, 0.56, 0.21);
    tL.rotation.z = -0.18;
    const tR = rbox(0.32, 0.28, 0.06, 0.02, uniformMat, 0.22, 0.56, 0.21);
    tR.rotation.z = 0.18;
    const tLt = rbox(0.34, 0.05, 0.07, 0.01, goldMat, -0.24, 0.43, 0.215);
    tLt.rotation.z = -0.18;
    const tRt = rbox(0.34, 0.05, 0.07, 0.01, goldMat, 0.24, 0.43, 0.215);
    tRt.rotation.z = 0.18;
    bodyGroup.add(tL, tR, tLt, tRt);
  } else if (isCaptain) {
    const sash = rbox(0.14, 0.76, 0.47, 0.02, goldMat, 0, 1.0, 0);
    sash.rotation.z = -0.48;
    bodyGroup.add(sash);
  } else if (isMedic) {
    // 3D raised stethoscope loop around neck + chest tubes + silver chestpiece disc!
    const neckLoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.028, 8, 16),
      _sharedMats.blackBoot
    );
    neckLoop.rotation.x = Math.PI / 2 - 0.15;
    neckLoop.position.set(0, 1.36, 0.05);
    bodyGroup.add(neckLoop);

    const tubeL = rbox(0.045, 0.34, 0.045, 0.015, _sharedMats.blackBoot, -0.19, 1.16, 0.225);
    tubeL.rotation.z = 0.1;
    const tubeR = rbox(0.045, 0.26, 0.045, 0.015, _sharedMats.blackBoot, 0.19, 1.2, 0.225);
    tubeR.rotation.z = -0.1;
    const chestPiece = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.036, 14),
      _sharedMats.steel
    );
    chestPiece.rotation.x = Math.PI / 2;
    chestPiece.position.set(0.21, 1.04, 0.236);
    bodyGroup.add(tubeL, tubeR, chestPiece);

    // 3D raised white coat collar lapels framing the light-blue scrubs
    const lapL = rbox(0.1, 0.26, 0.045, 0.015, uniformMat, -0.15, 1.24, 0.215);
    lapL.rotation.z = -0.22;
    const lapR = rbox(0.1, 0.26, 0.045, 0.015, uniformMat, 0.15, 1.24, 0.215);
    lapR.rotation.z = 0.22;
    bodyGroup.add(lapL, lapR);

    // Tiny blue & red pens peeking out of left chest pocket
    const penBlue = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.09, 6),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 })
    );
    penBlue.position.set(0.22, 1.12, 0.232);
    const penRed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.085, 6),
      medicCrossMat
    );
    penRed.position.set(0.255, 1.115, 0.232);
    bodyGroup.add(penBlue, penRed);

    // White medical backpack with crisp 3D red cross
    bodyGroup.add(rbox(0.5, 0.44, 0.2, 0.04, uniformMat, 0, 1.02, -0.3));
    bodyGroup.add(rbox(0.22, 0.07, 0.04, 0.01, medicCrossMat, 0, 1.02, -0.41));
    bodyGroup.add(rbox(0.07, 0.22, 0.04, 0.01, medicCrossMat, 0, 1.02, -0.41));
  } else {
    // Prominent tactical belt buckle & chest shoulder strap for crisp soldier silhouette!
    bodyGroup.add(rbox(0.18, 0.11, 0.06, 0.015, isEnemy ? _sharedMats.steel : goldMat, 0, 0.66, 0.235));
    const strap = rbox(0.11, 0.72, 0.46, 0.02, _sharedMats.blackBoot, -0.02, 1.02, 0);
    strap.rotation.z = 0.42;
    bodyGroup.add(strap);
    // Subtle chest emblem pocket plate
    bodyGroup.add(rbox(0.24, 0.16, 0.045, 0.015, _sharedMats.blackBoot, 0.2, 1.12, 0.225));
    bodyGroup.add(rbox(0.16, 0.04, 0.03, 0.01, isEnemy ? goldMat : _sharedMats.steel, 0.2, 1.12, 0.242));
  }

  // ===== WINTER PROTECTIVE GEAR (Hidden until player buys Winter Clothes for army!) =====
  const winterGroup = new THREE.Group();
  winterGroup.visible = false;
  if (!isEnemy) {
    const furMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.9,
      metalness: 0.02,
    });
    const parkaMat = new THREE.MeshStandardMaterial({
      color: isKing ? 0x1e293b : isMedic ? 0xbae6fd : 0x0ea5e9,
      roughness: 0.65,
      metalness: 0.08,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: isKing ? 0xdc2626 : 0xfacc15,
      roughness: 0.78,
    });
    // Fluffy thick white fur collar around neck
    const furCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.1, 8, 18),
      furMat
    );
    furCollar.rotation.x = Math.PI / 2;
    furCollar.position.set(0, 1.38, 0.01);
    winterGroup.add(furCollar);
    // Cozy scarf tails draped down front
    winterGroup.add(rbox(0.14, 0.44, 0.08, 0.02, scarfMat, -0.14, 1.14, 0.26));
    winterGroup.add(rbox(0.13, 0.34, 0.08, 0.02, scarfMat, 0.06, 1.19, 0.26));
    // Insulated snow-proof shoulder mantle & fur coat hem
    winterGroup.add(rbox(torsoW + 0.14, 0.22, 0.54, 0.08, parkaMat, 0, 1.24, 0));
    winterGroup.add(rbox(torsoW + 0.16, 0.13, 0.56, 0.05, furMat, 0, 0.63, 0));
    // Warm fur cuffs on both wrists
    winterGroup.add(rbox(0.33, 0.12, 0.34, 0.04, furMat, -(torsoW / 2 + 0.17), 0.86, 0));
    winterGroup.add(rbox(0.33, 0.12, 0.34, 0.04, furMat, torsoW / 2 + 0.17, 0.86, 0));
  }
  bodyGroup.add(winterGroup);

  // ===== SWEEPING ROYAL CAPE (KING ONLY — Exact crown + laurel + "oxnejxjd" back!) =====
  let cape: THREE.Mesh | null = null;
  if (isKing) {
    const capeBackMat = new THREE.MeshStandardMaterial({
      map: textures.kingCapeBack,
      roughness: 0.48,
      metalness: 0.35,
      side: THREE.DoubleSide,
    });
    const capeSideMat = new THREE.MeshStandardMaterial({
      color: 0x0c0e12,
      roughness: 0.65,
      metalness: 0.22,
    });
    // Slightly flared sweeping velvet cloak
    const capeGeo = new THREE.BoxGeometry(0.96, 1.28, 0.07, 4, 4, 1);
    const posAttr = capeGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      const x = posAttr.getX(i);
      // Flare wider smoothly toward the bottom like a flowing royal mantle!
      const t = (0.64 - y) / 1.28;
      posAttr.setX(i, x * (0.78 + t * 0.52));
      posAttr.setZ(i, posAttr.getZ(i) - t * t * 0.26);
    }
    capeGeo.computeVertexNormals();
    cape = new THREE.Mesh(capeGeo, [
      goldMat,
      goldMat,
      capeSideMat,
      goldMat,
      capeSideMat,
      capeBackMat,
    ]);
    cape.position.set(0, 0.82, -0.26);
    cape.rotation.x = 0.14;
    cape.castShadow = true;
    bodyGroup.add(cape);
  }

  // ===== HEAD (Smooth Rounded Roblox Head with Exact Reference Face Texture!) =====
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  bodyGroup.add(headGroup);

  const faceMat = new THREE.MeshStandardMaterial({
    map: isKing ? textures.kingFace : textures.soldierFace,
    roughness: 0.52,
    metalness: 0.02,
  });
  const headMats = [
    _sharedMats.skin,
    _sharedMats.skin,
    _sharedMats.skin,
    _sharedMats.skin,
    faceMat,
    _sharedMats.skin,
  ];
  headGroup.add(rbox(0.58, 0.56, 0.56, 0.13, headMats, 0, 0, 0));

  // Sculpted brown hair
  buildSculptedHairBack(headGroup, isKing);

  if (isKing) {
    // Tall ultra-ornate diamond-studded golden crown (matching reference!)
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 0.34, 0);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.29, 0.16, 16),
      goldMat
    );
    crownGroup.add(band);
    // 8 gleaming peaks with silver/white diamonds around the crown
    const peaks = 8;
    for (let i = 0; i < peaks; i++) {
      const a = (i / peaks) * Math.PI * 2;
      const isMain = i % 2 === 0;
      const ph = isMain ? 0.28 : 0.18;
      const px = Math.cos(a) * 0.29;
      const pz = Math.sin(a) * 0.29;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(0.08, ph, 4), goldMat);
      peak.position.set(px, 0.08 + ph / 2, pz);
      crownGroup.add(peak);

      if (isMain) {
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.065, 0),
          _sharedMats.diamond
        );
        gem.position.set(Math.cos(a) * 0.32, 0.06, Math.sin(a) * 0.32);
        crownGroup.add(gem);
      }
    }
    headGroup.add(crownGroup);
  } else if (isMedic) {
    // Crisp Rounded White Medical Cap w/ Red Cross Emblem (matching Image 1!)
    const capGroup = new THREE.Group();
    capGroup.position.set(0, 0.26, 0);
    const capBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.315, 0.328, 0.22, 22),
      uniformMat
    );
    capBody.position.y = 0.08;
    capGroup.add(capBody);
    const capBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.332, 0.332, 0.045, 22),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48 })
    );
    capBrim.position.y = -0.01;
    capGroup.add(capBrim);
    const capTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.315, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
      uniformMat
    );
    capTop.scale.set(1, 0.35, 1);
    capTop.position.y = 0.18;
    capGroup.add(capTop);
    const crossBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.2),
      new THREE.MeshBasicMaterial({
        map: textures.medicCapFront,
        transparent: true,
        side: THREE.DoubleSide,
      })
    );
    crossBadge.position.set(0, 0.09, 0.328);
    capGroup.add(crossBadge);
    headGroup.add(capGroup);
  } else {
    // Tilted Rounded Military Beret (matching Blue & Red references!)
    const beretGroup = new THREE.Group();
    beretGroup.position.set(0, 0.27, 0);
    // Black beret band
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.315, 0.31, 0.08, 18),
      _sharedMats.blackBoot
    );
    beretGroup.add(band);
    // Soft puffy tilted dome of beret
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 18, 12),
      uniformMat
    );
    dome.scale.set(1.16, 0.56, 1.08);
    dome.position.set(0.06, 0.12, 0.01);
    dome.rotation.z = -0.22;
    beretGroup.add(dome);

    // Front shield badge with Golden Star + "oxnejxjd"
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.21),
      new THREE.MeshBasicMaterial({
        map: textures.beretBadge,
        transparent: true,
        side: THREE.DoubleSide,
      })
    );
    badge.position.set(0, 0.11, 0.345);
    beretGroup.add(badge);

    if (isCaptain) {
      const plume = rbox(0.09, 0.24, 0.18, 0.03, goldMat, 0, 0.3, 0);
      beretGroup.add(plume);
    }
    if (isGiant) {
      const crownRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.035, 8, 16),
        goldMat
      );
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.set(0.04, 0.22, 0);
      beretGroup.add(crownRing);
    }
    headGroup.add(beretGroup);
  }

  // ===== ARMS (Rounded beveled arms matching exact hand skin & cuff colors!) =====
  const armOffsetX = torsoW / 2 + 0.17;
  const handMat = isKing || isMedic ? _sharedMats.skin : _sharedMats.blackBoot;

  const leftArm = new THREE.Group();
  leftArm.position.set(-armOffsetX, 1.28, 0);
  leftArm.add(rbox(0.29, 0.58, 0.3, 0.06, uniformMat, 0, -0.22, 0));
  leftArm.add(rbox(0.27, 0.14, 0.28, 0.04, handMat, 0, -0.53, 0));
  if (isKing) {
    // Ornate golden fringed shoulder epaulette + hanging fringe tassels + diamond gold cuff
    leftArm.add(rbox(0.42, 0.16, 0.38, 0.06, goldMat, -0.03, 0.07, 0));
    for (const fz of [-0.12, -0.04, 0.04, 0.12]) {
      leftArm.add(rbox(0.06, 0.14, 0.055, 0.015, goldMat, -0.19, -0.05, fz));
    }
    leftArm.add(rbox(0.325, 0.13, 0.325, 0.03, goldMat, 0, -0.44, 0));
    leftArm.add(rbox(0.09, 0.09, 0.05, 0.01, _sharedMats.diamond, 0, -0.44, 0.175));
  } else if (isMedic) {
    // Soft blue medical cuff stripe (matching Image 1!)
    leftArm.add(rbox(0.305, 0.055, 0.315, 0.02, medicAccentMat, 0, -0.44, 0));
  } else if (isCaptain) {
    leftArm.add(rbox(0.36, 0.12, 0.34, 0.04, goldMat, 0, 0.06, 0));
  } else if (isGiant) {
    // Heavy dark-iron & gold spiked pauldron on Red Giants
    leftArm.add(rbox(0.38, 0.18, 0.38, 0.05, _sharedMats.blackBoot, -0.03, 0.07, 0));
    leftArm.add(rbox(0.4, 0.06, 0.4, 0.02, goldMat, -0.03, 0.14, 0));
    leftArm.add(rbox(0.31, 0.06, 0.32, 0.02, _sharedMats.blackBoot, 0, -0.44, 0));
  } else {
    // Crisp black cuff stripe matching Blue & Red reference sheets!
    leftArm.add(rbox(0.308, 0.058, 0.318, 0.02, _sharedMats.blackBoot, 0, -0.44, 0));
  }
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(armOffsetX, 1.28, 0);
  rightArm.add(rbox(0.29, 0.58, 0.3, 0.06, uniformMat, 0, -0.22, 0));
  rightArm.add(rbox(0.27, 0.14, 0.28, 0.04, handMat, 0, -0.53, 0));
  if (isKing) {
    rightArm.add(rbox(0.42, 0.16, 0.38, 0.06, goldMat, 0.03, 0.07, 0));
    for (const fz of [-0.12, -0.04, 0.04, 0.12]) {
      rightArm.add(rbox(0.06, 0.14, 0.055, 0.015, goldMat, 0.19, -0.05, fz));
    }
    rightArm.add(rbox(0.325, 0.13, 0.325, 0.03, goldMat, 0, -0.44, 0));
    rightArm.add(rbox(0.09, 0.09, 0.05, 0.01, _sharedMats.diamond, 0, -0.44, 0.175));
  } else if (isMedic) {
    rightArm.add(rbox(0.305, 0.055, 0.315, 0.02, medicAccentMat, 0, -0.44, 0));
  } else if (isCaptain) {
    rightArm.add(rbox(0.36, 0.12, 0.34, 0.04, goldMat, 0, 0.06, 0));
  } else if (isGiant) {
    rightArm.add(rbox(0.38, 0.18, 0.38, 0.05, _sharedMats.blackBoot, 0.03, 0.07, 0));
    rightArm.add(rbox(0.4, 0.06, 0.4, 0.02, goldMat, 0.03, 0.14, 0));
    rightArm.add(rbox(0.31, 0.06, 0.32, 0.02, _sharedMats.blackBoot, 0, -0.44, 0));
  } else {
    rightArm.add(rbox(0.308, 0.058, 0.318, 0.02, _sharedMats.blackBoot, 0, -0.44, 0));
  }

  // Royal Medic carries a gleaming 3D Medical Syringe instead of a pistol!
  const toolInHand = isMedic ? buildSyringe() : buildPistol(isKing || isCaptain, goldMat);
  toolInHand.position.set(0, -0.54, 0.16);
  rightArm.add(toolInHand);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, -0.48, 0.48);
  rightArm.add(muzzlePoint);
  bodyGroup.add(rightArm);

  // ===== FLOATING HP BAR =====
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, isKing ? 2.58 : 2.48, 0);
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(isGiant ? 1.35 : 1.08, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
  );
  const fillW = isGiant ? 1.25 : 0.98;
  const fillGeo = new THREE.PlaneGeometry(fillW, 0.1);
  fillGeo.translate(fillW / 2, 0, 0);
  const hpFill = new THREE.Mesh(
    fillGeo,
    new THREE.MeshBasicMaterial({
      color: isKing || isCaptain ? 0xfacc15 : isMedic ? 0x10b981 : isEnemy ? 0xef4444 : 0x3b82f6,
      side: THREE.DoubleSide,
    })
  );
  hpFill.position.set(-fillW / 2, 0, 0.01);
  hpBarGroup.add(bg, hpFill);
  hpBarGroup.visible = isKing || isGiant;
  root.add(hpBarGroup);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 2.35, 1.25),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 1.15;
  root.add(hitBox);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    cape,
    winterGroup,
    muzzlePoint,
    selectRing,
    hpBarGroup,
    hpFill,
    hitBox,
    flashMaterials,
  };
}

export function buildBuildingModel(
  id: BuildingId,
  level: number,
  textures: ProceduralTextureSet
): BuildingVisualRefs {
  const root = new THREE.Group();
  const levelGroup = new THREE.Group();
  root.add(levelGroup);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    roughness: 0.78,
    metalness: 0.08,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.wood,
    roughness: 0.76,
    metalness: 0.05,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    map: textures.goldTrim,
    color: 0xfacc15,
    roughness: 0.22,
    metalness: 0.9,
  });
  const blueRoofMat = new THREE.MeshStandardMaterial({
    color: 0x10309e,
    roughness: 0.45,
    metalness: 0.22,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x181c24,
    roughness: 0.38,
    metalness: 0.56,
  });

  const castleScale = id === 'castle' ? 1 + (level - 1) * 0.085 : 1;
  const shadowSize = id === 'castle' ? 8.6 * castleScale : 4.6;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize, shadowSize),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  let beacon: THREE.Mesh | undefined;
  let crystal: THREE.Mesh | undefined;
  let banner: THREE.Mesh | undefined;

  if (id === 'castle') {
    // Harmonious single proportional scale so keep, towers, gate & battlements grow together cleanly!
    levelGroup.scale.setScalar(castleScale);
    const h = 3.2;
    levelGroup.add(rbox(6.0, 0.52, 5.4, 0.08, obsidianMat, 0, 0.26, 0));
    levelGroup.add(rbox(5.0, h, 4.3, 0.12, stoneMat, 0, 0.52 + h / 2, 0));
    // Parapet gold cornice & battlements around upper keep
    levelGroup.add(rbox(5.26, 0.22, 4.56, 0.05, goldMat, 0, 0.52 + h + 0.08, 0));
    for (const bx of [-2.0, -1.0, 0, 1.0, 2.0]) {
      levelGroup.add(rbox(0.46, 0.4, 0.32, 0.03, stoneMat, bx, 0.52 + h + 0.38, 2.05));
      levelGroup.add(rbox(0.46, 0.4, 0.32, 0.03, stoneMat, bx, 0.52 + h + 0.38, -2.05));
    }
    // Monumental front gatehouse & twin golden lanterns
    levelGroup.add(rbox(2.0, 2.25, 0.44, 0.06, woodMat, 0, 1.62, 2.15));
    levelGroup.add(rbox(2.45, 0.36, 0.54, 0.06, goldMat, 0, 2.86, 2.18));
    levelGroup.add(rbox(0.34, 2.5, 0.4, 0.04, obsidianMat, -1.12, 1.65, 2.22));
    levelGroup.add(rbox(0.34, 2.5, 0.4, 0.04, obsidianMat, 1.12, 1.65, 2.22));

    const corners = [
      [-2.55, -2.1],
      [2.55, -2.1],
      [-2.55, 2.1],
      [2.55, 2.1],
    ];
    for (const [cx, cz] of corners) {
      const th = h + 1.55;
      const tCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.82, 0.94, th, 14),
        stoneMat
      );
      tCyl.position.set(cx, 0.2 + th / 2, cz);
      tCyl.castShadow = true;
      levelGroup.add(tCyl);
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.98, 0.92, 0.34, 14),
        goldMat
      );
      collar.position.set(cx, 0.2 + th + 0.14, cz);
      levelGroup.add(collar);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.16, 1.72, 14),
        blueRoofMat
      );
      roof.position.set(cx, 0.2 + th + 1.12, cz);
      roof.castShadow = true;
      levelGroup.add(roof);
    }

    // Tiered upper royal keep rising smoothly at higher levels
    const keepH = 1.6 + Math.min(level - 1, 5) * 0.24;
    levelGroup.add(rbox(2.25, keepH, 2.25, 0.1, obsidianMat, 0, 0.52 + h + keepH / 2, 0));
    levelGroup.add(rbox(2.45, 0.2, 2.45, 0.04, goldMat, 0, 0.52 + h + keepH + 0.05, 0));
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.52, 2.1, 14), goldMat);
    spire.position.set(0, 0.52 + h + keepH + 1.12, 0);
    spire.castShadow = true;
    levelGroup.add(spire);
    levelGroup.add(rbox(0.12, 2.2, 0.12, 0.03, goldMat, 0, 0.52 + h + keepH + 2.35, 0));
    banner = rbox(1.55, 0.85, 0.06, 0.02, blueRoofMat, 0.78, 0.52 + h + keepH + 2.95, 0);
    levelGroup.add(banner);
  } else if (id === 'walls') {
    const h = 1.6 + (level - 1) * 0.25;
    levelGroup.add(rbox(2.8, h, 1.2, 0.08, stoneMat, 0, h / 2, 0));
    levelGroup.add(rbox(2.9, 0.22, 1.35, 0.04, goldMat, 0, h + 0.1, 0));
    levelGroup.add(rbox(0.12, 2.1, 0.12, 0.03, goldMat, 0.9, h + 1.1, 0));
    banner = rbox(0.85, 0.55, 0.05, 0.02, blueRoofMat, 1.32, h + 1.7, 0);
    levelGroup.add(banner);
  } else if (id === 'barracks') {
    const h = 1.75 + (level - 1) * 0.22;
    levelGroup.add(rbox(3.9, 0.28, 3.1, 0.06, stoneMat, 0, 0.14, 0));
    levelGroup.add(rbox(3.3, h, 2.35, 0.08, woodMat, 0, 0.28 + h / 2, -0.15));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.35, 4), blueRoofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 0.28 + h + 0.65, -0.15);
    roof.castShadow = true;
    levelGroup.add(roof);
    banner = rbox(1.0, 0.55, 0.05, 0.02, goldMat, 1.5, 2.0, 1.0);
    levelGroup.add(banner);
  } else if (id === 'mine') {
    const h = 1.75 + (level - 1) * 0.22;
    levelGroup.add(rbox(3.4, h, 2.7, 0.22, stoneMat, 0, h / 2, -0.2));
    levelGroup.add(rbox(1.6, 1.35, 0.55, 0.1, obsidianMat, 0, 0.68, 1.05));
    const cMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xa16207,
      emissiveIntensity: 0.5 + level * 0.1,
      roughness: 0.16,
      metalness: 0.92,
    });
    crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), cMat);
    crystal.position.set(-0.95, 0.72, 1.4);
    levelGroup.add(crystal);
  } else if (id === 'warehouse') {
    const h = 1.6 + (level - 1) * 0.2;
    levelGroup.add(rbox(3.4, 0.25, 2.8, 0.06, stoneMat, 0, 0.125, 0));
    levelGroup.add(rbox(2.8, h, 2.2, 0.08, woodMat, 0, 0.25 + h / 2, 0));
    levelGroup.add(rbox(3.1, 0.3, 2.5, 0.06, goldMat, 0, 0.25 + h + 0.14, 0));
    levelGroup.add(rbox(0.65, 0.65, 0.65, 0.05, woodMat, -0.85, 0.58, 1.28));
  } else if (id === 'workshop') {
    const h = 1.55 + (level - 1) * 0.2;
    levelGroup.add(rbox(3.2, 0.24, 2.6, 0.06, stoneMat, 0, 0.12, 0));
    levelGroup.add(rbox(2.6, h, 2.0, 0.08, woodMat, 0, 0.24 + h / 2, -0.1));
    levelGroup.add(rbox(3.0, 0.28, 2.4, 0.06, obsidianMat, 0, 0.24 + h + 0.12, -0.1));
  } else if (id === 'tower') {
    const h = 3.4 + (level - 1) * 0.45;
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.15, h, 12),
      stoneMat
    );
    cyl.position.set(0, h / 2, 0);
    cyl.castShadow = true;
    levelGroup.add(cyl);
    const plat = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.1, 0.45, 12),
      goldMat
    );
    plat.position.set(0, h + 0.15, 0);
    levelGroup.add(plat);
    beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.4 + level * 0.04, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.25,
        roughness: 0.15,
        metalness: 0.4,
      })
    );
    beacon.position.set(0, h + 0.95, 0);
    levelGroup.add(beacon);
  }

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(
      id === 'castle' ? 6.4 * castleScale : 3.4,
      id === 'castle' ? 5.2 * castleScale : 4.4,
      id === 'castle' ? 5.8 * castleScale : 3.2
    ),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = id === 'castle' ? 2.6 * castleScale : 2.2;
  root.add(hitBox);

  return { root, levelGroup, beacon, crystal, banner, hitBox };
}

/**
 * Grand Capturable Enemy Palace (West, East, and South Strongholds!).
 * Visually shifts its roofs and banners from Crimson Red to Royal Blue when captured.
 */
export function buildCapturablePalace(
  radius: number,
  isGrand: boolean,
  initiallyCaptured: boolean,
  textures: ProceduralTextureSet
): PalaceZoneRefs {
  const root = new THREE.Group();
  // Proportionally size capturable palaces to match their territory ring radius!
  const radiusScale = Math.max(0.88, Math.min(1.5, radius / 5.9));
  const scale = (isGrand ? 1.15 : 0.92) * radiusScale;

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    roughness: 0.78,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.24,
    metalness: 0.88,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: initiallyCaptured ? 0x0f34a6 : 0xb91c1c,
    roughness: 0.48,
    metalness: 0.2,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: initiallyCaptured ? 0x1d4ed8 : 0xdc2626,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  const castleGroup = new THREE.Group();
  castleGroup.scale.setScalar(scale);
  castleGroup.position.set(0, 0, -2.0);
  root.add(castleGroup);

  castleGroup.add(rbox(4.2, 2.5, 3.2, 0.14, stoneMat, 0, 1.25, 0));
  castleGroup.add(rbox(1.5, 1.7, 0.35, 0.05, _sharedMats.woodHandle, 0, 0.85, 1.62));
  castleGroup.add(rbox(4.4, 0.24, 3.4, 0.05, goldMat, 0, 2.56, 0));

  for (const [tx, tz] of [[-2.0, -1.3], [2.0, -1.3], [-2.0, 1.3], [2.0, 1.3]]) {
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.78, 3.7, 10),
      stoneMat
    );
    tower.position.set(tx, 1.85, tz);
    tower.castShadow = true;
    castleGroup.add(tower);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.5, 10), roofMat);
    roof.position.set(tx, 4.4, tz);
    roof.castShadow = true;
    castleGroup.add(roof);
  }

  // Tall center spire & flagpole
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.1, 10), roofMat);
  spire.position.set(0, 3.8, 0);
  castleGroup.add(spire);
  castleGroup.add(rbox(0.12, 2.6, 0.12, 0.03, goldMat, 0, 5.2, 0));
  castleGroup.add(rbox(1.6, 0.9, 0.06, 0.02, bannerMat, 0.8, 5.9, 0));

  // Territory capture ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: initiallyCaptured ? 0x3b82f6 : 0xef4444,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.36, radius, 44), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  root.add(ring);

  const progressArc = new THREE.Mesh(
    new THREE.CircleGeometry(radius - 0.4, 36),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    })
  );
  progressArc.rotation.x = -Math.PI / 2;
  progressArc.position.y = 0.04;
  progressArc.scale.setScalar(initiallyCaptured ? 1 : 0.01);
  progressArc.visible = !initiallyCaptured;
  root.add(progressArc);

  return {
    root,
    bannerMats: [bannerMat],
    roofMats: [roofMat],
    ringMat,
    progressArc,
  };
}

/** Smooth lush multi-tiered pine tree (rounded, NOT harsh cubes!) */
export function buildTreeModel(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d391e, roughness: 0.88 });
  const leaf1 = new THREE.MeshStandardMaterial({ color: 0x26612e, roughness: 0.75 });
  const leaf2 = new THREE.MeshStandardMaterial({ color: 0x35823d, roughness: 0.72 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.35, 8), trunkMat);
  trunk.position.y = 0.68;
  trunk.castShadow = true;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.6, 10), leaf1);
  c1.position.y = 1.75;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.4, 10), leaf2);
  c2.position.y = 2.65;
  c2.castShadow = true;
  const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 10), leaf1);
  c3.position.y = 3.45;
  c3.castShadow = true;
  g.add(c1, c2, c3);
  g.scale.setScalar(scale);
  return g;
}

export function buildCastleWallSegment(
  length: number,
  textures: ProceduralTextureSet,
  heightScale = 1,
  thicknessScale = 1
): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    roughness: 0.82,
    metalness: 0.06,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x242a34,
    roughness: 0.45,
    metalness: 0.45,
  });
  const wallH = 1.95 * heightScale;
  const wallD = 1.02 * thicknessScale;
  g.add(rbox(length, wallH, wallD, 0.08, stoneMat, 0, wallH / 2, 0));
  g.add(rbox(length + 0.14, 0.22 * heightScale, wallD * 1.18, 0.04, capMat, 0, wallH + 0.1 * heightScale, 0));
  const count = Math.max(2, Math.floor(length / (1.55 * Math.max(1, thicknessScale * 0.95))));
  for (let i = 0; i < count; i++) {
    const x = -length / 2 + 0.78 + (i * (length - 1.56)) / Math.max(1, count - 1);
    g.add(
      rbox(
        0.68 * thicknessScale,
        0.46 * heightScale,
        wallD * 1.04,
        0.05,
        stoneMat,
        x,
        wallH + 0.34 * heightScale,
        0
      )
    );
  }
  return g;
}

/** Proportional Corner Bastion & Gatehouse Tower connecting fortress ramparts cleanly */
export function buildWallCornerTower(
  textures: ProceduralTextureSet,
  heightScale = 1,
  thicknessScale = 1,
  isOuter = false
): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    roughness: 0.8,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.24,
    metalness: 0.88,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: isOuter ? 0x0f34a6 : 0x1d4ed8,
    roughness: 0.45,
    metalness: 0.25,
  });
  const baseR = (isOuter ? 1.55 : 1.05) * thicknessScale;
  const h = (isOuter ? 3.2 : 2.55) * heightScale;

  const cyl = new THREE.Mesh(
    new THREE.CylinderGeometry(baseR * 0.9, baseR * 1.02, h, 12),
    stoneMat
  );
  cyl.position.y = h / 2;
  cyl.castShadow = true;
  cyl.receiveShadow = true;
  g.add(cyl);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(baseR * 1.08, baseR * 0.95, 0.32 * heightScale, 12),
    goldMat
  );
  collar.position.y = h + 0.14 * heightScale;
  g.add(collar);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(baseR * 1.24, 1.45 * heightScale, 12),
    roofMat
  );
  roof.position.y = h + 0.98 * heightScale;
  roof.castShadow = true;
  g.add(roof);

  return g;
}

/** 3D Guard Command Tent placed on walls so defenders shelter and fire beside it! */
export function buildWallTent(isOuter = false): THREE.Group {
  const g = new THREE.Group();
  const canvasMat = new THREE.MeshStandardMaterial({
    color: isOuter ? 0x1d4ed8 : 0x2563eb,
    roughness: 0.78,
    metalness: 0.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.3,
    metalness: 0.8,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x4b2f1b,
    roughness: 0.88,
  });
  const sc = isOuter ? 1.15 : 0.95;
  // Triangular ridge tent body
  const tent = new THREE.Mesh(new THREE.ConeGeometry(1.18 * sc, 1.42 * sc, 4), canvasMat);
  tent.rotation.y = Math.PI / 4;
  tent.position.y = 0.71 * sc;
  tent.castShadow = true;
  tent.receiveShadow = true;
  g.add(tent);
  // Gold finial & front entrance flap
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11 * sc, 8, 8), trimMat);
  tip.position.y = 1.46 * sc;
  g.add(tip);
  g.add(rbox(0.55 * sc, 0.72 * sc, 0.08, 0.02, postMat, 0, 0.36 * sc, 0.78 * sc));
  g.add(rbox(1.7 * sc, 0.08, 1.7 * sc, 0.02, trimMat, 0, 0.04, 0));
  return g;
}

/** Interactive clickable square control marker mounted on every wall! */
export function buildWallControlSquare(wallSide: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(64, 48, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('حرس', 64, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 0.25), mat);
  box.userData = { wallSideId: wallSide };
  return box;
}

export function buildWoodenBridge(
  width: number,
  length: number,
  textures: ProceduralTextureSet
): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.wood, roughness: 0.8 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1b, roughness: 0.86 });
  g.add(rbox(width, 0.24, length, 0.05, woodMat, 0, 0.08, 0, false));
  g.add(rbox(0.22, 0.72, length, 0.04, railMat, -width / 2 + 0.12, 0.42, 0));
  g.add(rbox(0.22, 0.72, length, 0.04, railMat, width / 2 - 0.12, 0.42, 0));
  return g;
}

// ===== Biome Environmental Props (Snow, Rocks, Gold Crystals, Glowing Torches) =====

export function buildRockCluster(scale = 1, isSnow = false): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: isSnow ? 0x6c7a89 : 0x5c6166,
    roughness: 0.88,
    metalness: 0.06,
  });
  const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 1), rockMat);
  main.scale.set(1.2, 0.78, 1.0);
  main.position.y = 0.5;
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), rockMat);
  sub.position.set(0.75, 0.34, 0.32);
  sub.castShadow = true;
  g.add(sub);

  if (isSnow) {
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xeef6fc,
      roughness: 0.72,
      metalness: 0.04,
    });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.82, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), capMat);
    cap.scale.set(1.18, 0.45, 0.95);
    cap.position.y = 0.72;
    g.add(cap);
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildSnowPatch(w: number, d: number, textures: ProceduralTextureSet): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    map: textures.snow,
    roughness: 0.82,
    metalness: 0.02,
    transparent: true,
    opacity: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), mat);
  m.rotation.x = -Math.PI / 2;
  m.scale.set(w * 0.5, d * 0.5, 1);
  m.position.y = 0.014;
  m.receiveShadow = true;
  return m;
}

export function buildGoldCrystalCluster(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const cMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0x92400e,
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.92,
  });
  const shard1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), cMat);
  shard1.scale.set(0.65, 1.55, 0.65);
  shard1.position.y = 0.75;
  shard1.rotation.z = 0.16;
  shard1.castShadow = true;
  const shard2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), cMat);
  shard2.scale.set(0.7, 1.35, 0.7);
  shard2.position.set(0.55, 0.48, 0.25);
  shard2.rotation.z = -0.35;
  const shard3 = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), cMat);
  shard3.scale.set(0.7, 1.2, 0.7);
  shard3.position.set(-0.48, 0.42, -0.2);
  shard3.rotation.x = 0.28;
  g.add(shard1, shard2, shard3);
  g.scale.setScalar(scale);
  return g;
}

export interface TorchBrazierRefs {
  group: THREE.Group;
  flame: THREE.Mesh;
  light: THREE.PointLight;
}

export function buildTorchBrazier(): TorchBrazierRefs {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1c2028,
    roughness: 0.42,
    metalness: 0.78,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.25, 10), ironMat);
  base.position.y = 0.125;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.35, 8), ironMat);
  stem.position.y = 0.9;
  stem.castShadow = true;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.28, 10), ironMat);
  bowl.position.y = 1.65;

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa22 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 8), flameMat);
  flame.position.y = 2.02;

  const light = new THREE.PointLight(0xff9b38, 0.9, 14, 1.6);
  light.position.set(0, 2.25, 0);

  group.add(base, stem, bowl, flame, light);
  return { group, flame, light };
}
