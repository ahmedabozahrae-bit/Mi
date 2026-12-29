import * as THREE from 'three';
import { KITS } from './data';
import type { KitId, MovementPose } from './types';

export interface FirstPersonBodyRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  materials: {
    jacket: THREE.MeshStandardMaterial;
    vest: THREE.MeshStandardMaterial;
    pouch: THREE.MeshStandardMaterial;
    pant: THREE.MeshStandardMaterial;
    armor: THREE.MeshStandardMaterial;
    boot: THREE.MeshStandardMaterial;
  };
}

export interface FirstPersonBodyUpdate {
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  eyeHeight: number;
  standingEyeHeight: number;
  pose: MovementPose;
  horizSpeed: number;
  walkPhase: number;
  grounded: boolean;
  alive: boolean;
  scoped: boolean;
  adsBlend: number;
}

export function createFirstPersonBody(): FirstPersonBodyRig {
  const root = new THREE.Group();
  root.name = 'first-person-operator-body';

  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x353c36,
    roughness: 0.88,
    metalness: 0.04,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x2a2e28,
    roughness: 0.82,
    metalness: 0.1,
  });
  const pouchMat = new THREE.MeshStandardMaterial({
    color: 0x3d3b31,
    roughness: 0.78,
    metalness: 0.08,
  });
  const pantMat = new THREE.MeshStandardMaterial({
    color: 0x2e312c,
    roughness: 0.9,
    metalness: 0.04,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x16191c,
    roughness: 0.56,
    metalness: 0.28,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1c1916,
    roughness: 0.72,
    metalness: 0.12,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x767c82,
    roughness: 0.34,
    metalness: 0.84,
  });
  const radioGlow = new THREE.MeshBasicMaterial({ color: 0x39ff88 });

  // Torso group pivoted around pelvis (y = 0.86), angled away from camera near plane
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.86, 0.04);

  // Lower abdomen / shirt beneath vest
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.15, 0.2, 12), jacketMat);
  waist.scale.set(1.18, 1, 0.82);
  waist.position.set(0, 0.08, 0.02);
  torsoGroup.add(waist);

  // Tactical plate carrier (kept below clavicle y=1.34 so forward camera never clips)
  const plateCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.22), vestMat);
  plateCarrier.position.set(0, 0.26, 0.01);
  torsoGroup.add(plateCarrier);

  // Front MOLLE webbing & 3 curved rifle magazine pouches visible when looking down
  for (let i = -1; i <= 1; i++) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.125, 0.045), pouchMat);
    pouch.position.set(i * 0.082, 0.21, -0.115);
    torsoGroup.add(pouch);

    const magTip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.04, 0.032), armorMat);
    magTip.position.set(i * 0.082, 0.278, -0.118);
    magTip.rotation.x = 0.14;
    torsoGroup.add(magTip);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.048), vestMat);
    strap.position.set(i * 0.082, 0.21, -0.116);
    torsoGroup.add(strap);
  }

  // Chest admin pouch & tactical patch
  const adminPouch = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.085, 0.035), pouchMat);
  adminPouch.position.set(0.01, 0.33, -0.108);
  torsoGroup.add(adminPouch);

  // Shoulder radio & whip antenna on left chest
  const radioBody = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.11, 0.04), armorMat);
  radioBody.position.set(-0.14, 0.28, -0.095);
  torsoGroup.add(radioBody);

  const radioScreen = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.018, 0.005), radioGlow);
  radioScreen.position.set(-0.14, 0.31, -0.116);
  torsoGroup.add(radioScreen);

  // Duty belt & cobra buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.168, 0.058, 14), armorMat);
  belt.scale.set(1.18, 1, 0.84);
  belt.position.set(0, 0.02, 0.01);
  torsoGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.048, 0.026), metalMat);
  buckle.position.set(0, 0.02, -0.132);
  torsoGroup.add(buckle);

  // Side trauma kit & tactical carabiner on belt
  const ifak = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.06), pouchMat);
  ifak.position.set(-0.185, 0.015, -0.02);
  torsoGroup.add(ifak);

  // Pelvis block connecting hips
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.12, 0.21), pantMat);
  pelvis.position.set(0, -0.04, 0.015);
  torsoGroup.add(pelvis);

  root.add(torsoGroup);

  const buildLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, 0.82, 0.02);

    // Upper thigh
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.074, 0.42, 10), pantMat);
    thigh.position.set(0, -0.21, 0);
    hip.add(thigh);

    // Cargo pocket on outer thigh
    const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.15, 0.115), pouchMat);
    cargoPocket.position.set(side * 0.078, -0.21, 0);
    hip.add(cargoPocket);

    // Drop-leg holster on right thigh
    if (side === 1) {
      const holster = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.17, 0.095), armorMat);
      holster.position.set(0.092, -0.17, -0.01);
      hip.add(holster);
      const holsterStrap = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.024, 0.165), armorMat);
      holsterStrap.position.set(0.005, -0.19, 0);
      hip.add(holsterStrap);
    }

    // Knee articulation
    const knee = new THREE.Group();
    knee.position.set(0, -0.41, 0);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.105, 0.065), armorMat);
    kneePad.position.set(0, 0.0, -0.062);
    knee.add(kneePad);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.058, 0.37, 10), pantMat);
    shin.position.set(0, -0.19, 0);
    knee.add(shin);

    // Combat boot (shaft, toe cap, thick lug sole)
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.068, 0.15, 10), bootMat);
    bootShaft.position.set(0, -0.32, 0);
    knee.add(bootShaft);

    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.085, 0.245), bootMat);
    bootFoot.position.set(0, -0.365, -0.055);
    knee.add(bootFoot);

    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.028, 0.255), armorMat);
    bootSole.position.set(0, -0.4, -0.055);
    knee.add(bootSole);

    hip.add(knee);
    root.add(hip);
    return { hip, knee };
  };

  const left = buildLeg(-1);
  const right = buildLeg(1);

  root.traverse((obj) => {
    obj.castShadow = false;
    obj.receiveShadow = true;
  });

  return {
    root,
    torsoGroup,
    leftLeg: left.hip,
    leftKnee: left.knee,
    rightLeg: right.hip,
    rightKnee: right.knee,
    materials: {
      jacket: jacketMat,
      vest: vestMat,
      pouch: pouchMat,
      pant: pantMat,
      armor: armorMat,
      boot: bootMat,
    },
  };
}

export function applyFirstPersonBodyKit(rig: FirstPersonBodyRig, kitId: KitId): void {
  const def = KITS[kitId] ?? KITS.shadow_urban;
  rig.materials.jacket.color.set(def.jacketHex);
  rig.materials.vest.color.set(def.vestHex);
  rig.materials.pouch.color.set(def.pouchHex);
  rig.materials.pant.color.set(def.pantHex);
  rig.materials.armor.color.set(def.armorHex);
  rig.materials.boot.color.set(def.bootHex);
}

export function updateFirstPersonBody(rig: FirstPersonBodyRig, u: FirstPersonBodyUpdate): void {
  if (!u.alive || u.scoped) {
    rig.root.visible = false;
    return;
  }
  rig.root.visible = true;

  // Anchor at player ground position and face yaw; offset slightly backward so chest never blocks forward camera
  const backOffset = 0.085 + u.adsBlend * 0.06;
  const sinY = Math.sin(u.yaw);
  const cosY = Math.cos(u.yaw);
  rig.root.position.set(
    u.pos.x + sinY * backOffset,
    u.pos.y,
    u.pos.z + cosY * backOffset,
  );
  rig.root.rotation.set(0, u.yaw, 0);

  // Hide chest pouches when looking nearly level or ADS so camera never clips collar
  const lookingDown = u.pitch < -0.24;
  rig.torsoGroup.visible = lookingDown && u.adsBlend < 0.65;

  const heightRatio = Math.max(0.45, Math.min(1.04, u.eyeHeight / Math.max(1.0, u.standingEyeHeight)));
  const crouchDrop = (1 - heightRatio) * 0.72;

  if (u.pose === 'slide') {
    rig.torsoGroup.position.set(0, 0.56, 0.14);
    rig.torsoGroup.rotation.x = 0.42;
    rig.leftLeg.position.y = 0.52;
    rig.rightLeg.position.y = 0.52;
    rig.leftLeg.rotation.x = 1.25;
    rig.leftKnee.rotation.x = -0.35;
    rig.rightLeg.rotation.x = 0.65;
    rig.rightKnee.rotation.x = -1.25;
    return;
  }

  const speedNorm = Math.min(1, u.horizSpeed / 6.2);
  const swing = u.grounded ? Math.sin(u.walkPhase) * 0.56 * speedNorm : 0.24;
  const leftHipRot = swing + (1 - heightRatio) * 0.95;
  const rightHipRot = -swing + (1 - heightRatio) * 0.95;

  rig.torsoGroup.position.set(0, 0.86 - crouchDrop, 0.04 + (1 - heightRatio) * 0.08);
  rig.torsoGroup.rotation.x = -(1 - heightRatio) * 0.22;

  rig.leftLeg.position.y = 0.82 - crouchDrop;
  rig.rightLeg.position.y = 0.82 - crouchDrop;

  rig.leftLeg.rotation.x = leftHipRot;
  rig.rightLeg.rotation.x = rightHipRot;

  const leftKneeBend = Math.max(0.06, -Math.sin(u.walkPhase) * 0.65 * speedNorm) + (1 - heightRatio) * 1.45;
  const rightKneeBend = Math.max(0.06, Math.sin(u.walkPhase) * 0.65 * speedNorm) + (1 - heightRatio) * 1.45;
  rig.leftKnee.rotation.x = -Math.min(1.65, leftKneeBend);
  rig.rightKnee.rotation.x = -Math.min(1.65, rightKneeBend);
}
