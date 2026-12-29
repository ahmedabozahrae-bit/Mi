import * as THREE from 'three';
import type { HeroWeaponRig } from './weaponToolkit';
import type { FireMode, MovementPose, WeaponDef, WeaponId } from './types';

export type WeaponActionType =
  | 'idle'
  | 'draw'
  | 'holster'
  | 'fire'
  | 'chamber'
  | 'reload_tac'
  | 'reload_empty'
  | 'shell_start'
  | 'shell_insert'
  | 'shell_end'
  | 'inspect'
  | 'melee'
  | 'selector';

export interface WeaponAnimInput {
  dt: number;
  weaponId: WeaponId;
  def: WeaponDef;
  mag: number;
  action: WeaponActionType;
  actionProgress: number; // normalized 0..1
  adsBlend: number; // smooth 0..1
  fireMode: FireMode;
  movementPose: MovementPose;
  bobPhase: number;
  isMoving: boolean;
  strafeInput: number; // -1..1
  landDip: number;
  swayLagX: number;
  swayLagY: number;
  recoilKickZ: number;
  recoilPitch: number;
  recoilRoll: number;
  triggerPull: number; // 0..1
  holdBreath: boolean;
  idleTime: number;
  scopeZoomIndex?: number;
}

const _tmpVec = new THREE.Vector3();

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export function applyWeaponAnimations(rig: HeroWeaponRig, inp: WeaponAnimInput): void {
  const {
    dt,
    weaponId,
    def,
    mag,
    action,
    actionProgress: p,
    adsBlend,
    fireMode,
    movementPose,
    bobPhase,
    isMoving,
    strafeInput,
    landDip,
    swayLagX,
    swayLagY,
    recoilKickZ,
    recoilPitch,
    recoilRoll,
    triggerPull,
    holdBreath,
    idleTime,
    scopeZoomIndex = 0,
  } = inp;

  const isPistol = weaponId === 'm9' || weaponId === 'deagle';
  const isKnife = weaponId === 'knife';
  const adsInv = 1 - adsBlend;

  // 1. Base hip <-> ADS target position & rotation
  const baseX = THREE.MathUtils.lerp(rig.hipOffset.x, rig.adsOffset.x, adsBlend);
  const baseY = THREE.MathUtils.lerp(rig.hipOffset.y, rig.adsOffset.y, adsBlend);
  const baseZ = THREE.MathUtils.lerp(rig.hipOffset.z, rig.adsOffset.z, adsBlend);

  const hipRx = rig.hipRotOffset?.x ?? 0;
  const hipRy = rig.hipRotOffset?.y ?? 0;
  const hipRz = rig.hipRotOffset?.z ?? 0;
  let rx = THREE.MathUtils.lerp(hipRx, 0, adsBlend);
  let ry = THREE.MathUtils.lerp(hipRy, 0, adsBlend);
  let rz = THREE.MathUtils.lerp(hipRz, 0, adsBlend);

  let extraX = 0;
  let extraY = 0;
  let extraZ = 0;

  // 2. Idle breathing + walk/sprint bob + strafe tilt + land dip
  const breathScale = holdBreath ? 0.14 : THREE.MathUtils.lerp(1.0, 0.28, adsBlend);
  const breathX = Math.sin(idleTime * 1.45) * 0.0024 * breathScale;
  const breathY = Math.sin(idleTime * 2.9) * 0.002 * breathScale;

  const bobAmpX = isMoving ? THREE.MathUtils.lerp(0.0095, 0.0014, adsBlend) : 0;
  const bobAmpY = isMoving ? THREE.MathUtils.lerp(0.011, 0.0014, adsBlend) : 0;
  const bobX = Math.sin(bobPhase) * bobAmpX;
  const bobY = Math.abs(Math.cos(bobPhase)) * bobAmpY;

  extraX += swayLagX * THREE.MathUtils.lerp(1.0, 0.22, adsBlend);
  extraY += swayLagY * THREE.MathUtils.lerp(1.0, 0.22, adsBlend) - landDip * 0.45;
  rz += -strafeInput * THREE.MathUtils.lerp(0.055, 0.018, adsBlend);

  // 3. Movement pose overlays (suppressed if aiming down sights)
  const poseStrength = adsInv * (action === 'idle' || action === 'fire' || action === 'selector' ? 1 : 0.25);
  if (movementPose === 'sprint' && poseStrength > 0.01) {
    extraX -= (isPistol ? 0.025 : 0.045) * poseStrength;
    extraY -= 0.038 * poseStrength;
    extraZ += 0.02 * poseStrength;
    rx -= 0.14 * poseStrength;
    ry += (isKnife ? -0.35 : 0.56) * poseStrength;
    rz += 0.22 * poseStrength;
  } else if (movementPose === 'tac_sprint' && poseStrength > 0.01) {
    extraX -= 0.065 * poseStrength;
    extraY += (isPistol ? -0.02 : 0.018) * poseStrength;
    extraZ += 0.035 * poseStrength;
    rx += (isPistol ? 0.45 : 0.52) * poseStrength;
    ry += 0.58 * poseStrength;
    rz += 0.34 * poseStrength;
  } else if (movementPose === 'slide') {
    extraX += 0.022;
    extraY -= 0.025;
    rz -= 0.28 * (0.3 + 0.7 * adsInv);
    rx += 0.05;
  } else if (movementPose === 'crouch' || movementPose === 'crouch_walk') {
    extraY -= 0.008 * adsInv;
    rz -= 0.04 * adsInv;
  } else if (movementPose === 'jump') {
    extraY -= 0.022;
    rx -= 0.05;
  } else if (movementPose === 'fall') {
    extraY += 0.018;
    rx += 0.04;
  }

  // 4. Recoil kick layer on weapon body
  extraZ += recoilKickZ;
  rx += recoilPitch + recoilKickZ * 0.85;
  rz += recoilRoll;

  // Defaults for articulated weapon sub-components
  let targetBoltDeltaZ = 0;
  let targetBoltRotZ = 0;
  let targetChDeltaZ = 0;
  let targetChRotZ = 0;
  let targetPumpDeltaZ = 0;
  let targetLifterRot = 0;
  let targetMagLatchRot = 0;
  let targetBoltCatchRot = 0;
  let showLoadingShell = false;
  const hand = rig.leftArmGroup;
  const handRest = rig.leftArmRestPos;
  const handRestRot = rig.leftArmRestRot;
  const rightHand = rig.rightArmGroup;
  const rightRest = rig.rightArmRestPos;
  const rightRestRot = rig.rightArmRestRot;
  const magGroup = rig.magGroup;
  const magRest = rig.magRestPos;

  let magOffsetX = 0;
  let magOffsetY = 0;
  let magOffsetZ = 0;
  let magRotX = 0;
  let magRotZ = 0;

  let leftOverridePos: [number, number, number] | null = null;
  let leftOverrideRot: [number, number, number] | null = null;
  let rightOverridePos: [number, number, number] | null = null;
  let rightOverrideRot: [number, number, number] | null = null;
  let leftCurlScale = 1.0;
  let rightFingerScale: [number, number, number, number, number] = [1, 1, 1, 1, 1];

  // 5. Priority Weapon Action Choreography
  if (action === 'draw') {
    const t = smoothstep01(p);
    const inv = 1 - t;
    extraY -= inv * 0.22;
    extraZ += inv * 0.08;
    rx -= inv * 0.42;
    rz -= inv * 0.24;
  } else if (action === 'holster') {
    const t = smoothstep01(p);
    extraY -= t * 0.24;
    extraZ += t * 0.08;
    rx -= t * 0.46;
    rz -= t * 0.28;
  } else if (action === 'melee') {
    const s = Math.sin(p * Math.PI);
    if (isKnife) {
      // Dynamic diagonal slash & backhand return arc
      const arc = Math.sin(p * Math.PI * 2);
      extraX -= s * 0.22 - arc * 0.04;
      extraY += s * 0.04 - p * 0.06;
      extraZ -= s * 0.16;
      rx -= s * 0.78;
      ry += s * 1.15;
      rz += s * 0.72 + arc * 0.22;
    } else {
      // Rifle / Pistol bash strike
      extraX -= s * 0.12;
      extraZ -= s * 0.14;
      ry += s * 0.65;
      rz -= s * 0.42;
    }
  } else if (action === 'inspect') {
    const env = Math.sin(p * Math.PI);
    const turn = Math.sin(p * Math.PI * 2);
    if (isKnife) {
      // Stylish tactical knife flourish & wrist spin
      extraX -= 0.08 * env;
      extraY += 0.055 * env;
      extraZ += 0.03 * env;
      rx += 0.22 * env + turn * 0.34;
      ry += turn * 0.92 + 0.18 * env;
      rz += turn * 0.85 + 0.28 * env;
    } else {
      extraX -= 0.055 * env;
      extraY += 0.028 * env;
      extraZ += 0.045 * env;
      rx += 0.14 * env;
      ry += 0.52 * turn + 0.16 * env;
      rz += 0.34 * env;
    }
  } else if (action === 'chamber') {
    if (weaponId === 'arctic_wolf') {
      // 4-phase bolt-action cycle: roll right side up -> lift knob -> pull back -> push fwd -> lock down
      const env = Math.sin(p * Math.PI);
      extraX -= 0.022 * env;
      extraY += 0.012 * env;
      rx += 0.06 * env;
      ry += 0.16 * env;
      rz += 0.44 * env;

      if (p < 0.22) {
        const k = p / 0.22;
        targetBoltRotZ = k * 1.08;
        if (rightRest && rightRestRot) {
          rightOverridePos = [
            THREE.MathUtils.lerp(rightRest.x, 0.052, k),
            THREE.MathUtils.lerp(rightRest.y, 0.018, k),
            THREE.MathUtils.lerp(rightRest.z, 0.054, k),
          ];
          rightOverrideRot = [
            THREE.MathUtils.lerp(rightRestRot.x, 0.18, k),
            THREE.MathUtils.lerp(rightRestRot.y, 0.34, k),
            THREE.MathUtils.lerp(rightRestRot.z, -1.78, k),
          ];
        }
      } else if (p < 0.52) {
        const k = (p - 0.22) / 0.3;
        targetBoltRotZ = 1.08;
        targetBoltDeltaZ = k * 0.088;
        rightOverridePos = [0.052, 0.018, 0.054 + targetBoltDeltaZ];
        rightOverrideRot = [0.18, 0.34, -1.78];
      } else if (p < 0.78) {
        const k = (p - 0.52) / 0.26;
        targetBoltRotZ = 1.08;
        targetBoltDeltaZ = (1 - k) * 0.088;
        rightOverridePos = [0.052, 0.018, 0.054 + targetBoltDeltaZ];
        rightOverrideRot = [0.18, 0.34, -1.78];
      } else {
        const k = (p - 0.78) / 0.22;
        targetBoltRotZ = (1 - k) * 1.08;
        if (rightRest && rightRestRot) {
          rightOverridePos = [
            THREE.MathUtils.lerp(0.052, rightRest.x, k),
            THREE.MathUtils.lerp(0.018, rightRest.y, k),
            THREE.MathUtils.lerp(0.054, rightRest.z, k),
          ];
          rightOverrideRot = [
            THREE.MathUtils.lerp(0.18, rightRestRot.x, k),
            THREE.MathUtils.lerp(0.34, rightRestRot.y, k),
            THREE.MathUtils.lerp(-1.78, rightRestRot.z, k),
          ];
        }
      }
    } else if (weaponId === 'm4_shotgun') {
      // Rhythmic pump back & forward slam with hand locked to ribbed forend
      const pumpCurve = p < 0.48 ? smoothstep01(p / 0.48) : 1 - smoothstep01((p - 0.48) / 0.52);
      targetPumpDeltaZ = pumpCurve * 0.078;
      targetBoltDeltaZ = pumpCurve * 0.072;
      extraZ += pumpCurve * 0.014;
      rx += pumpCurve * 0.04;
      if (handRest) {
        leftOverridePos = [handRest.x, handRest.y, handRest.z + targetPumpDeltaZ];
        leftCurlScale = 1.12;
      }
    }
  } else if (action === 'shell_start') {
    const k = smoothstep01(p);
    extraX -= 0.03 * k;
    extraY -= 0.025 * k;
    rx -= 0.14 * k;
    ry += 0.24 * k;
    rz -= 0.58 * k;
    if (handRest && handRestRot) {
      leftOverridePos = [
        THREE.MathUtils.lerp(handRest.x, -0.042, k),
        THREE.MathUtils.lerp(handRest.y, -0.105, k),
        THREE.MathUtils.lerp(handRest.z, -0.038, k),
      ];
      leftOverrideRot = [
        THREE.MathUtils.lerp(handRestRot.x, 0.18, k),
        THREE.MathUtils.lerp(handRestRot.y, -0.22, k),
        THREE.MathUtils.lerp(handRestRot.z, 1.95, k),
      ];
      leftCurlScale = THREE.MathUtils.lerp(1.0, 0.72, k);
    }
  } else if (action === 'shell_insert') {
    extraX -= 0.03;
    extraY -= 0.025;
    rx -= 0.14 + Math.sin(p * Math.PI) * 0.035;
    ry += 0.24;
    rz -= 0.58;

    // Show shell traveling from support hand into receiver loading gate
    showLoadingShell = p < 0.85;
    const insertCurve = p < 0.65 ? smoothstep01(p / 0.65) : 1;
    const drop = (1 - insertCurve) * 0.12;
    targetLifterRot = p < 0.78 ? 0.38 * Math.sin((p / 0.78) * Math.PI) : 0;
    if (rig.shellGroup) {
      rig.shellGroup.position.set(-0.018 * (1 - insertCurve), -0.028 - drop, -0.04 - (1 - insertCurve) * 0.03);
      rig.shellGroup.rotation.set(0.25 * (1 - insertCurve), 0, 0);
    }
    leftOverridePos = [-0.042, -0.098 - drop * 0.75, -0.035];
    leftOverrideRot = [0.18, -0.22, 1.95];
    leftCurlScale = insertCurve < 0.8 ? 0.95 : 0.62;
  } else if (action === 'shell_end') {
    const k = 1 - smoothstep01(p);
    extraX -= 0.03 * k;
    extraY -= 0.025 * k;
    rx -= 0.14 * k;
    ry += 0.24 * k;
    rz -= 0.58 * k;
    const pumpCycle = Math.sin(p * Math.PI);
    targetPumpDeltaZ = pumpCycle * 0.078;
    targetBoltDeltaZ = pumpCycle * 0.072;
    if (handRest && handRestRot) {
      leftOverridePos = [
        THREE.MathUtils.lerp(handRest.x, -0.042, k),
        THREE.MathUtils.lerp(handRest.y, -0.105, k),
        THREE.MathUtils.lerp(handRest.z + targetPumpDeltaZ, -0.038, k),
      ];
      leftOverrideRot = [
        THREE.MathUtils.lerp(handRestRot.x, 0.18, k),
        THREE.MathUtils.lerp(handRestRot.y, -0.22, k),
        THREE.MathUtils.lerp(handRestRot.z, 1.95, k),
      ];
      leftCurlScale = THREE.MathUtils.lerp(1.16, 0.72, k);
    }
  } else if (action === 'reload_tac' || action === 'reload_empty') {
    const isEmpty = action === 'reload_empty';
    // Phase windows:
    // 0.00..0.56 -> left hand drops & inserts magazine (right hand holds pistol grip)
    // 0.56..0.66 -> left hand grabs handguard/frame, pulls gun to SCREEN CENTER (X=0) & holds EXACT 60° LEFT tilt (+Math.PI/3)
    // 0.62..0.88 -> right hand OPENS its grip gracefully, hooks & pulls charging handle / bolt / slide back, flares open on release
    // 0.88..1.00 -> right hand closes smoothly back onto pistol grip, weapon returns from center
    const magInEnd = 0.56;
    const rackStart = 0.62;
    const rackEnd = 0.88;
    const tilt60 = Math.PI / 3; // exact 60 degrees left tilt (+rz tilts top left) for rifles/SMG/sniper
    const tilt45Right = -Math.PI / 4; // exact 45 degrees right tilt (-rz tilts top right) for pistols

    // AKM / MP5K paddle mag release rocks forward during mag ejection & seating
    if (p > 0.14 && p < 0.52) {
      targetMagLatchRot = 0.52 * Math.sin(((p - 0.14) / 0.38) * Math.PI);
    }
    if (isEmpty && p < 0.79) {
      targetBoltCatchRot = 0.24;
    }

    const magEnv = p < magInEnd ? Math.sin((p / magInEnd) * Math.PI * 0.85) : Math.max(0, 1 - (p - magInEnd) / 0.14);
    const holdRack =
      p < 0.54
        ? 0
        : p < 0.65
          ? smoothstep01((p - 0.54) / 0.11)
          : p < 0.86
            ? 1
            : 1 - smoothstep01((p - 0.86) / 0.14);

    if (isPistol) {
      // Pistol: left hand extends forward (-Z) and slightly left (-X) while tilting pistol 45° RIGHT
      const magCenterWeight = magEnv * 0.68 * (1 - holdRack);
      const pistolTargetX = -0.055; // slightly left of screen center
      extraX += -baseX * magCenterWeight + (pistolTargetX - baseX) * holdRack;
      extraY += -0.022 * magEnv * (1 - holdRack) + 0.032 * holdRack;
      extraZ += -0.028 * holdRack; // extend left hand forward slightly

      rx += -0.06 * magEnv * (1 - holdRack) - 0.06 * holdRack;
      ry += 0.1 * magEnv * (1 - holdRack) - 0.16 * holdRack;
      const magTiltRz = rz - 0.24 * magEnv;
      rz = THREE.MathUtils.lerp(magTiltRz, tilt45Right, holdRack);
    } else {
      // Rifles / SMG / Sniper: pull weapon smoothly to exact horizontal CENTER tilted 60° LEFT
      const centerWeight = THREE.MathUtils.clamp(Math.max(magEnv * 0.72, holdRack), 0, 1);
      extraX += -baseX * centerWeight;
      extraY += -0.018 * magEnv * (1 - holdRack) + 0.026 * holdRack;
      extraZ += (weaponId === 'm4a1' ? 0.018 : 0.028) * holdRack;

      rx += -0.08 * magEnv * (1 - holdRack) + (weaponId === 'm4a1' ? -0.1 : 0.04) * holdRack;
      ry += 0.16 * magEnv * (1 - holdRack) + 0.18 * holdRack;
      const magTiltRz = rz + 0.34 * magEnv;
      rz = THREE.MathUtils.lerp(magTiltRz, tilt60, holdRack);
    }

    // Rack curve synced to bolt_pull (~0.70-0.72) and bolt_release (~0.82-0.84)
    const rackCurve =
      p < rackStart
        ? 0
        : p < 0.78
          ? smoothstep01((p - 0.67) / 0.11)
          : p < 0.87
            ? 1 - smoothstep01((p - 0.78) / 0.055)
            : 0;

    // Subtle tactile pull tremor on weapon body while right hand pulls against the recoil spring
    if (p >= 0.67 && p <= 0.84) {
      const pullForce = Math.sin(((p - 0.67) / 0.17) * Math.PI);
      extraY += Math.sin(idleTime * 58) * 0.0018 * pullForce;
      extraZ += rackCurve * (isPistol ? 0.014 : 0.01);
      rz += Math.cos(idleTime * 46) * 0.014 * pullForce;
      rx += Math.sin(idleTime * 52) * 0.009 * pullForce;
    }

    // Expressive right-hand open-grip finger articulation:
    // Reach -> wide open hand | Pull -> crisp hook/pinch on serrations | Release -> clean open-palm flare
    const openGripPose = (): [number, number, number, number, number] => {
      if (p < 0.675) {
        const k = smoothstep01((p - rackStart) / 0.055);
        return [
          THREE.MathUtils.lerp(1.0, isPistol ? 0.28 : 0.22, k),
          THREE.MathUtils.lerp(1.0, isPistol ? 0.22 : 0.16, k),
          THREE.MathUtils.lerp(1.0, isPistol ? 0.18 : 0.14, k),
          THREE.MathUtils.lerp(1.0, 0.12, k),
          THREE.MathUtils.lerp(1.0, 0.1, k),
        ];
      }
      if (p < 0.79) {
        const k = smoothstep01((p - 0.675) / 0.05);
        return [
          THREE.MathUtils.lerp(isPistol ? 0.28 : 0.22, isPistol ? 0.56 : 0.46, k),
          THREE.MathUtils.lerp(isPistol ? 0.22 : 0.16, isPistol ? 0.64 : 0.56, k),
          THREE.MathUtils.lerp(isPistol ? 0.18 : 0.14, isPistol ? 0.58 : 0.5, k),
          THREE.MathUtils.lerp(0.12, isPistol ? 0.3 : 0.2, k),
          THREE.MathUtils.lerp(0.1, isPistol ? 0.22 : 0.14, k),
        ];
      }
      if (p < rackEnd) {
        const k = smoothstep01((p - 0.79) / 0.04);
        return [
          THREE.MathUtils.lerp(isPistol ? 0.56 : 0.46, 0.14, k),
          THREE.MathUtils.lerp(isPistol ? 0.64 : 0.56, 0.1, k),
          THREE.MathUtils.lerp(isPistol ? 0.58 : 0.5, 0.08, k),
          THREE.MathUtils.lerp(isPistol ? 0.3 : 0.2, 0.08, k),
          THREE.MathUtils.lerp(isPistol ? 0.22 : 0.14, 0.06, k),
        ];
      }
      const k = smoothstep01((p - rackEnd) / Math.max(0.05, 1 - rackEnd));
      return [
        THREE.MathUtils.lerp(0.14, 1.0, k),
        THREE.MathUtils.lerp(0.1, 1.0, k),
        THREE.MathUtils.lerp(0.08, 1.0, k),
        THREE.MathUtils.lerp(0.08, 1.0, k),
        THREE.MathUtils.lerp(0.06, 1.0, k),
      ];
    };

    if (isPistol && magRest && handRest && handRestRot && rightRest && rightRestRot) {
      if (p < 0.16) {
        const t = smoothstep01(p / 0.16);
        leftOverridePos = [
          THREE.MathUtils.lerp(handRest.x, -0.024, t),
          THREE.MathUtils.lerp(handRest.y, -0.118, t),
          THREE.MathUtils.lerp(handRest.z, 0.072, t),
        ];
        leftOverrideRot = [
          THREE.MathUtils.lerp(handRestRot.x, 0.18, t),
          THREE.MathUtils.lerp(handRestRot.y, -0.22, t),
          THREE.MathUtils.lerp(handRestRot.z, 1.44, t),
        ];
        leftCurlScale = THREE.MathUtils.lerp(1.0, 0.58, t);
      } else if (p < 0.36) {
        const t = (p - 0.16) / 0.2;
        const drop = t * t * 0.28;
        magOffsetY = -drop;
        magOffsetZ = drop * 0.24;
        leftOverridePos = [-0.024, -0.118 - drop, 0.072 + drop * 0.24];
        leftOverrideRot = [0.18, -0.22, 1.44];
        leftCurlScale = 1.15;
      } else if (p < magInEnd) {
        const t = (p - 0.36) / (magInEnd - 0.36);
        const inv = 1 - smoothstep01(t);
        const drop = inv * inv * 0.28;
        magOffsetY = -drop;
        magOffsetZ = drop * 0.24;
        leftOverridePos = [-0.024, -0.118 - drop, 0.072 + drop * 0.24];
        leftOverrideRot = [0.18, -0.22, 1.44];
        leftCurlScale = 1.12;
      } else if (p < rackEnd) {
        // Left hand firmly holds pistol frame, extends forward-left & tilts pistol 45° RIGHT
        const settle = smoothstep01((p - magInEnd) / 0.06);
        leftOverridePos = [
          THREE.MathUtils.lerp(-0.024, handRest.x, settle),
          THREE.MathUtils.lerp(-0.118, handRest.y, settle),
          THREE.MathUtils.lerp(0.072, handRest.z, settle),
        ];
        leftOverrideRot = [
          THREE.MathUtils.lerp(0.18, handRestRot.x, settle),
          THREE.MathUtils.lerp(-0.22, handRestRot.y, settle),
          THREE.MathUtils.lerp(1.44, handRestRot.z, settle),
        ];
        leftCurlScale = THREE.MathUtils.lerp(1.12, 1.12, settle);

        // Right hand reaches over rear upper slide serrations, pulls back cleanly with recoil spring & releases
        const reach = smoothstep01((p - rackStart) / 0.07);
        const basePull = isEmpty ? 0.036 : 0.0;
        const pullDist = isEmpty ? 0.026 : 0.048;
        targetBoltDeltaZ = p < 0.83 ? basePull + rackCurve * pullDist : 0;
        const flareLift = p > 0.79 ? smoothstep01((p - 0.79) / 0.08) * 0.022 : 0;
        rightOverridePos = [
          THREE.MathUtils.lerp(rightRest.x, 0.028 + flareLift * 0.45, reach),
          THREE.MathUtils.lerp(rightRest.y, 0.036 + flareLift, reach),
          THREE.MathUtils.lerp(rightRest.z, 0.056 + targetBoltDeltaZ, reach),
        ];
        rightOverrideRot = [
          THREE.MathUtils.lerp(rightRestRot.x, 0.16, reach),
          THREE.MathUtils.lerp(rightRestRot.y, 0.34, reach),
          THREE.MathUtils.lerp(rightRestRot.z, -1.62, reach),
        ];
        rightFingerScale = openGripPose();
      } else {
        const k = smoothstep01((p - rackEnd) / Math.max(0.05, 1 - rackEnd));
        rightOverridePos = [
          THREE.MathUtils.lerp(0.038, rightRest.x, k),
          THREE.MathUtils.lerp(0.058, rightRest.y, k),
          THREE.MathUtils.lerp(0.056, rightRest.z, k),
        ];
        rightOverrideRot = [
          THREE.MathUtils.lerp(0.16, rightRestRot.x, k),
          THREE.MathUtils.lerp(0.34, rightRestRot.y, k),
          THREE.MathUtils.lerp(-1.62, rightRestRot.z, k),
        ];
        rightFingerScale = openGripPose();
      }
      if (isEmpty && p < 0.78) {
        targetBoltDeltaZ = Math.max(targetBoltDeltaZ, 0.036); // slide stays locked open until racked
      }
    } else if (magRest && handRest && handRestRot && rightRest && rightRestRot) {
      // Rifle / SMG / Sniper: left hand swaps mag, pulls weapon to CENTER tilted 60° LEFT, right hand opens grip & pulls action
      if (p < 0.16) {
        const t = smoothstep01(p / 0.16);
        leftOverridePos = [
          THREE.MathUtils.lerp(handRest.x, -0.032, t),
          THREE.MathUtils.lerp(handRest.y, -0.118, t),
          THREE.MathUtils.lerp(handRest.z, magRest.z + 0.012, t),
        ];
        leftOverrideRot = [
          THREE.MathUtils.lerp(handRestRot.x, 0.18, t),
          THREE.MathUtils.lerp(handRestRot.y, -0.22, t),
          THREE.MathUtils.lerp(handRestRot.z, 1.54, t),
        ];
        leftCurlScale = THREE.MathUtils.lerp(1.0, 0.56, t);
      } else if (p < 0.36) {
        const t = (p - 0.16) / 0.2;
        const drop = t * t * 0.3;
        magOffsetX = -t * 0.022;
        magOffsetY = -drop;
        magOffsetZ = weaponId === 'akm' ? -t * 0.048 : -t * 0.015;
        magRotX = weaponId === 'akm' ? t * 0.5 : t * 0.15;
        magRotZ = t * 0.2;
        leftOverridePos = [-0.032 + magOffsetX, -0.118 - drop, magRest.z + 0.012 + magOffsetZ];
        leftOverrideRot = [0.18, -0.22, 1.54];
        leftCurlScale = 1.15;
      } else if (p < magInEnd) {
        const t = (p - 0.36) / (magInEnd - 0.36);
        const inv = 1 - smoothstep01(t);
        const drop = inv * inv * 0.3;
        magOffsetX = -inv * 0.02;
        magOffsetY = -drop;
        magOffsetZ = weaponId === 'akm' ? -inv * 0.042 : -inv * 0.012;
        magRotX = weaponId === 'akm' ? inv * 0.44 : inv * 0.12;
        magRotZ = inv * 0.18;
        leftOverridePos = [-0.032 + magOffsetX, -0.118 - drop, magRest.z + 0.012 + magOffsetZ];
        leftOverrideRot = [0.18, -0.22, 1.54];
        leftCurlScale = 1.12;
      } else if (p < rackEnd) {
        // Left hand securely holds handguard/VFG & pulls weapon to screen center tilted 60° left
        const settle = smoothstep01((p - magInEnd) / 0.06);
        leftOverridePos = [
          THREE.MathUtils.lerp(-0.032, handRest.x, settle),
          THREE.MathUtils.lerp(-0.118, handRest.y, settle),
          THREE.MathUtils.lerp(magRest.z + 0.012, handRest.z, settle),
        ];
        leftOverrideRot = [
          THREE.MathUtils.lerp(0.18, handRestRot.x, settle),
          THREE.MathUtils.lerp(-0.22, handRestRot.y, settle),
          THREE.MathUtils.lerp(1.54, handRestRot.z, settle),
        ];
        leftCurlScale = THREE.MathUtils.lerp(1.12, 1.08, settle);

        // Right hand opens wide, pulls charging handle / bolt back, then flares open on release
        const reach = smoothstep01((p - rackStart) / 0.075);
        const flareLift = p > 0.79 ? smoothstep01((p - 0.79) / 0.08) * 0.02 : 0;
        rightFingerScale = openGripPose();

        if (weaponId === 'akm') {
          const pullAmt = isEmpty ? 0.078 : 0.058;
          targetBoltDeltaZ = rackCurve * pullAmt;
          rightOverridePos = [
            THREE.MathUtils.lerp(rightRest.x, 0.058 + flareLift * 0.5, reach),
            THREE.MathUtils.lerp(rightRest.y, 0.03 + flareLift, reach),
            THREE.MathUtils.lerp(rightRest.z, -0.022 + targetBoltDeltaZ, reach),
          ];
          rightOverrideRot = [
            THREE.MathUtils.lerp(rightRestRot.x, 0.22, reach),
            THREE.MathUtils.lerp(rightRestRot.y, 0.32, reach),
            THREE.MathUtils.lerp(rightRestRot.z, -1.98, reach),
          ];
        } else if (weaponId === 'arctic_wolf') {
          const pullAmt = isEmpty ? 0.084 : 0.058;
          targetBoltRotZ = Math.sin(Math.min(1, (p - rackStart) / (rackEnd - rackStart)) * Math.PI) * 1.06;
          targetBoltDeltaZ = rackCurve * pullAmt;
          rightOverridePos = [
            THREE.MathUtils.lerp(rightRest.x, 0.054 + flareLift * 0.5, reach),
            THREE.MathUtils.lerp(rightRest.y, 0.022 + flareLift, reach),
            THREE.MathUtils.lerp(rightRest.z, 0.054 + targetBoltDeltaZ, reach),
          ];
          rightOverrideRot = [
            THREE.MathUtils.lerp(rightRestRot.x, 0.2, reach),
            THREE.MathUtils.lerp(rightRestRot.y, 0.32, reach),
            THREE.MathUtils.lerp(rightRestRot.z, -1.78, reach),
          ];
        } else if (weaponId === 'mp5k') {
          const pullAmt = isEmpty ? 0.058 : 0.044;
          targetBoltDeltaZ = rackCurve * pullAmt;
          targetChDeltaZ = targetBoltDeltaZ;
          // Authentic HK Slap: rotate left-side cocking handle UP into notch, then slap sharply DOWN
          if (isEmpty) {
            if (p < 0.78) {
              targetChRotZ = -0.78 * smoothstep01((p - rackStart) / 0.11);
            } else {
              targetChRotZ = -0.78 * (1 - smoothstep01((p - 0.78) / 0.04));
            }
          }
          rightOverridePos = [
            THREE.MathUtils.lerp(rightRest.x, 0.036 + flareLift * 0.5, reach),
            THREE.MathUtils.lerp(rightRest.y, 0.026 + flareLift, reach),
            THREE.MathUtils.lerp(rightRest.z, -0.018 + targetBoltDeltaZ, reach),
          ];
          rightOverrideRot = [
            THREE.MathUtils.lerp(rightRestRot.x, 0.22, reach),
            THREE.MathUtils.lerp(rightRestRot.y, 0.28, reach),
            THREE.MathUtils.lerp(rightRestRot.z, -1.92, reach),
          ];
        } else {
          // M4A1: right hand pulls the rear T-charging handle cleanly back (non-reciprocating on fire!)
          const pullAmt = isEmpty ? 0.068 : 0.052;
          targetBoltDeltaZ = rackCurve * pullAmt;
          targetChDeltaZ = targetBoltDeltaZ;
          rightOverridePos = [
            THREE.MathUtils.lerp(rightRest.x, 0.028 + flareLift * 0.5, reach),
            THREE.MathUtils.lerp(rightRest.y, 0.054 + flareLift, reach),
            THREE.MathUtils.lerp(rightRest.z, 0.118 + targetBoltDeltaZ, reach),
          ];
          rightOverrideRot = [
            THREE.MathUtils.lerp(rightRestRot.x, 0.22, reach),
            THREE.MathUtils.lerp(rightRestRot.y, 0.26, reach),
            THREE.MathUtils.lerp(rightRestRot.z, -1.86, reach),
          ];
        }
      } else {
        const k = smoothstep01((p - rackEnd) / Math.max(0.05, 1 - rackEnd));
        const endX = weaponId === 'akm' ? 0.068 : weaponId === 'arctic_wolf' ? 0.064 : weaponId === 'mp5k' ? 0.046 : 0.038;
        const endY = weaponId === 'akm' ? 0.05 : weaponId === 'arctic_wolf' ? 0.042 : weaponId === 'mp5k' ? 0.046 : 0.074;
        const endZ = weaponId === 'akm' ? -0.022 : weaponId === 'arctic_wolf' ? 0.054 : weaponId === 'mp5k' ? -0.018 : 0.118;
        const endRz = weaponId === 'akm' ? -1.98 : weaponId === 'arctic_wolf' ? -1.78 : weaponId === 'mp5k' ? -1.92 : -1.86;
        const endRy = weaponId === 'akm' ? 0.32 : weaponId === 'arctic_wolf' ? 0.32 : weaponId === 'mp5k' ? 0.28 : 0.26;
        rightOverridePos = [
          THREE.MathUtils.lerp(endX, rightRest.x, k),
          THREE.MathUtils.lerp(endY, rightRest.y, k),
          THREE.MathUtils.lerp(endZ, rightRest.z, k),
        ];
        rightOverrideRot = [
          THREE.MathUtils.lerp(0.22, rightRestRot.x, k),
          THREE.MathUtils.lerp(endRy, rightRestRot.y, k),
          THREE.MathUtils.lerp(endRz, rightRestRot.z, k),
        ];
        rightFingerScale = openGripPose();
      }
    }
  }

  // 6. Apply Root Position & Rotation
  rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, baseX + bobX + breathX + extraX, 18, dt);
  rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, baseY + bobY + breathY + extraY, 18, dt);
  rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, baseZ + extraZ, 20, dt);

  rig.root.rotation.x = THREE.MathUtils.damp(rig.root.rotation.x, rx, 16, dt);
  rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, ry, 16, dt);
  rig.root.rotation.z = THREE.MathUtils.damp(rig.root.rotation.z, rz, 14, dt);

  // 7. Moving Mechanical Parts
  // Trigger + Right Index Finger
  const trigPullEff = Math.max(triggerPull, action === 'melee' ? 0 : 0);
  if (rig.trigger !== undefined) {
    const restRot = rig.triggerRestRotX ?? 0.26;
    rig.trigger.rotation.x = THREE.MathUtils.damp(rig.trigger.rotation.x, restRot + trigPullEff * 0.42, 32, dt);
  }
  if (rig.rightIndexJoints && rig.rightIndexRestCurls && !rightOverridePos) {
    const rest = rig.rightIndexRestCurls;
    for (let i = 0; i < rig.rightIndexJoints.length; i++) {
      const curlAdd = i === 0 ? trigPullEff * 0.14 : trigPullEff * 0.28;
      rig.rightIndexJoints[i].rotation.x = THREE.MathUtils.damp(
        rig.rightIndexJoints[i].rotation.x,
        rest[i] - curlAdd,
        30,
        dt,
      );
    }
  }

  // Fire Selector + Right Thumb Flick (negative curl presses thumb inward onto selector)
  if (rig.selector && rig.selectorAngles) {
    const ang = rig.selectorAngles[fireMode] ?? 0;
    rig.selector.rotation.x = THREE.MathUtils.damp(rig.selector.rotation.x, ang, 24, dt);
  }
  if (rig.rightThumbJoints && rig.rightThumbRestCurls && !rightOverridePos) {
    const thumbFlick = action === 'selector' ? Math.sin(p * Math.PI) * 0.34 : 0;
    for (let i = 0; i < rig.rightThumbJoints.length; i++) {
      rig.rightThumbJoints[i].rotation.x = THREE.MathUtils.damp(
        rig.rightThumbJoints[i].rotation.x,
        rig.rightThumbRestCurls[i] - thumbFlick,
        24,
        dt,
      );
    }
  }

  // Right Hand expressive per-finger open-grip articulation when pulling & releasing bolt/slide
  if (rig.rightFingerJoints && rig.rightFingerRestCurls && rightOverridePos) {
    for (let i = 0; i < rig.rightFingerJoints.length; i++) {
      const fIdx = i < 2 ? 0 : i < 5 ? 1 : i < 8 ? 2 : i < 11 ? 3 : 4;
      const targetCurl = Math.max(-1.45, rig.rightFingerRestCurls[i] * rightFingerScale[fIdx]);
      rig.rightFingerJoints[i].rotation.x = THREE.MathUtils.damp(
        rig.rightFingerJoints[i].rotation.x,
        targetCurl,
        24,
        dt,
      );
    }
  }

  // Left Hand dynamic finger curl modulation (open while reaching, clamp tight on mag & handguard)
  if (rig.leftFingerJoints && rig.leftFingerRestCurls) {
    for (let i = 0; i < rig.leftFingerJoints.length; i++) {
      const targetCurl = Math.max(-1.45, rig.leftFingerRestCurls[i] * leftCurlScale);
      rig.leftFingerJoints[i].rotation.x = THREE.MathUtils.damp(
        rig.leftFingerJoints[i].rotation.x,
        targetCurl,
        24,
        dt,
      );
    }
  }

  // Bolt / Slide Hold-Open on Empty + Reciprocation on Fire
  if (rig.bolt !== undefined && rig.boltRestZ !== undefined) {
    const holdOpen = isPistol && mag === 0 && action !== 'reload_empty' ? 0.036 : 0;
    const isRacking = action === 'chamber' || action === 'reload_empty' || action === 'reload_tac';
    const fireBolt = isRacking ? 0 : recoilKickZ * (isPistol ? 0.72 : 0.78);
    rig.bolt.position.z = THREE.MathUtils.damp(
      rig.bolt.position.z,
      rig.boltRestZ + Math.max(holdOpen, targetBoltDeltaZ) + fireBolt,
      28,
      dt,
    );
  }
  if (rig.boltRotateGroup) {
    rig.boltRotateGroup.rotation.z = THREE.MathUtils.damp(rig.boltRotateGroup.rotation.z, targetBoltRotZ, 26, dt);
  }

  // Independent Non-Reciprocating Charging Handle (M4A1 T-handle & MP5K HK slap)
  if (rig.chargingHandle && rig.chargingHandleRestZ !== undefined) {
    rig.chargingHandle.position.z = THREE.MathUtils.damp(
      rig.chargingHandle.position.z,
      rig.chargingHandleRestZ + targetChDeltaZ,
      30,
      dt,
    );
  }
  if (rig.chargingHandlePivot) {
    rig.chargingHandlePivot.rotation.z = THREE.MathUtils.damp(
      rig.chargingHandlePivot.rotation.z,
      targetChRotZ,
      34,
      dt,
    );
  }

  // M4A1 Hinged Ejection Port Dust Cover (bounces slightly on recoil / racking)
  if (rig.dustCover && rig.dustCoverRestRotZ !== undefined) {
    const jitter = Math.min(0.18, recoilKickZ * 4.5 + (targetBoltDeltaZ > 0.005 ? 0.1 : 0));
    rig.dustCover.rotation.z = THREE.MathUtils.damp(
      rig.dustCover.rotation.z,
      rig.dustCoverRestRotZ + jitter,
      28,
      dt,
    );
  }

  // Bolt Catch / Slide Stop Lever (lifts open when mag empty or locked back)
  if (rig.boltCatch && rig.boltCatchRestRotX !== undefined) {
    const emptyHold = (isPistol || weaponId === 'm4a1') && mag === 0 ? 0.24 : 0;
    const catchTarget = rig.boltCatchRestRotX + Math.max(emptyHold, targetBoltCatchRot);
    rig.boltCatch.rotation.x = THREE.MathUtils.damp(rig.boltCatch.rotation.x, catchTarget, 30, dt);
  }

  // AKM / MP5K Magazine Release Paddle Latch
  if (rig.magLatch && rig.magLatchRestRotX !== undefined) {
    rig.magLatch.rotation.x = THREE.MathUtils.damp(
      rig.magLatch.rotation.x,
      rig.magLatchRestRotX + targetMagLatchRot,
      28,
      dt,
    );
  }

  // Pistol Exposed Rear Hammer (strikes forward on trigger pull, re-cocks as slide kicks back)
  if (rig.hammer && rig.hammerRestRotX !== undefined) {
    const strike = triggerPull > 0.35 && recoilKickZ < 0.006 ? 0.85 : 0;
    rig.hammer.rotation.x = THREE.MathUtils.damp(
      rig.hammer.rotation.x,
      rig.hammerRestRotX + strike,
      42,
      dt,
    );
  }

  // Pistol Barrel Recoil Unlock Tilt/Shift
  if (rig.barrelGroup && rig.barrelRestZ !== undefined) {
    rig.barrelGroup.position.z = THREE.MathUtils.damp(
      rig.barrelGroup.position.z,
      rig.barrelRestZ + recoilKickZ * 0.25,
      34,
      dt,
    );
    rig.barrelGroup.rotation.x = THREE.MathUtils.damp(
      rig.barrelGroup.rotation.x,
      recoilKickZ * 1.4,
      34,
      dt,
    );
  }

  // Shotgun Sliding Pump Forend
  if (rig.pumpGroup && rig.pumpRestZ !== undefined) {
    rig.pumpGroup.position.z = THREE.MathUtils.damp(
      rig.pumpGroup.position.z,
      rig.pumpRestZ + targetPumpDeltaZ,
      28,
      dt,
    );
  }

  // Shotgun Hinged Loading-Gate Lifter Plate
  if (rig.lifterPlate && rig.lifterRestRotX !== undefined) {
    rig.lifterPlate.rotation.x = THREE.MathUtils.damp(
      rig.lifterPlate.rotation.x,
      rig.lifterRestRotX + targetLifterRot,
      28,
      dt,
    );
  }

  // Arctic Wolf Scope Magnification Throw Lever (4x <-> 8x)
  if (rig.scopeThrowLever) {
    const leverTarget = scopeZoomIndex === 1 ? -0.78 : 0;
    rig.scopeThrowLever.rotation.z = THREE.MathUtils.damp(
      rig.scopeThrowLever.rotation.z,
      leverTarget,
      18,
      dt,
    );
  }

  // Shotgun Animated Loading Shell Visibility
  if (rig.shellGroup) {
    rig.shellGroup.visible = showLoadingShell;
  }

  // Magazine & Top Visible Brass Round
  if (magGroup && magRest) {
    _tmpVec.set(magRest.x + magOffsetX, magRest.y + magOffsetY, magRest.z + magOffsetZ);
    magGroup.position.lerp(_tmpVec, Math.min(1, dt * 24));
    magGroup.rotation.set(
      THREE.MathUtils.damp(magGroup.rotation.x, magRotX, 22, dt),
      0,
      THREE.MathUtils.damp(magGroup.rotation.z, magRotZ, 22, dt),
    );
    if (rig.magTopRound) {
      rig.magTopRound.visible = mag > 0 || (action !== 'idle' && action !== 'fire');
    }
  }

  // Left Hand Interpolation
  if (hand && handRest && handRestRot) {
    const tx = leftOverridePos ? leftOverridePos[0] : handRest.x;
    const ty = leftOverridePos ? leftOverridePos[1] : handRest.y;
    const tz = leftOverridePos ? leftOverridePos[2] : handRest.z;
    _tmpVec.set(tx, ty, tz);
    hand.position.lerp(_tmpVec, Math.min(1, dt * 22));
    const trx = leftOverrideRot ? leftOverrideRot[0] : handRestRot.x;
    const tryy = leftOverrideRot ? leftOverrideRot[1] : handRestRot.y;
    const trz = leftOverrideRot ? leftOverrideRot[2] : handRestRot.z;
    hand.rotation.set(
      THREE.MathUtils.damp(hand.rotation.x, trx, 18, dt),
      THREE.MathUtils.damp(hand.rotation.y, tryy, 18, dt),
      THREE.MathUtils.damp(hand.rotation.z, trz, 18, dt),
    );
  }

  // Right Hand Interpolation (used during sniper bolt cycle)
  if (rightHand && rightRest && rightRestRot) {
    const tx = rightOverridePos ? rightOverridePos[0] : rightRest.x;
    const ty = rightOverridePos ? rightOverridePos[1] : rightRest.y;
    const tz = rightOverridePos ? rightOverridePos[2] : rightRest.z;
    _tmpVec.set(tx, ty, tz);
    rightHand.position.lerp(_tmpVec, Math.min(1, dt * 22));
    const trx = rightOverrideRot ? rightOverrideRot[0] : rightRestRot.x;
    const tryy = rightOverrideRot ? rightOverrideRot[1] : rightRestRot.y;
    const trz = rightOverrideRot ? rightOverrideRot[2] : rightRestRot.z;
    rightHand.rotation.set(
      THREE.MathUtils.damp(rightHand.rotation.x, trx, 18, dt),
      THREE.MathUtils.damp(rightHand.rotation.y, tryy, 18, dt),
      THREE.MathUtils.damp(rightHand.rotation.z, trz, 18, dt),
    );
  }

  // Unused def check silenced cleanly
  void def;
}
