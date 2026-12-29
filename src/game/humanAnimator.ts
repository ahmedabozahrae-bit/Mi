import * as THREE from 'three';
import type { ActorRig } from './models';

export type HumanHitZone = 'head' | 'torso' | 'left_leg' | 'right_leg' | 'arm';

export interface HumanAnimInput {
  dt: number;
  time: number;
  walkPhase: number;
  /** 0 = idle, ~0.45 = tactical walk, 1.0+ = full run/sprint */
  speedNorm: number;
  strafeTilt: number;
  /** 0 = full health, 1 = critically wounded */
  woundSeverity: number;
  /** -1 = left leg injured, 0 = none/torso, 1 = right leg injured */
  injuredSide: -1 | 0 | 1;
  /** Decaying impact intensity 0..1 */
  hitFlinch: number;
  /** Decaying headshot snap intensity 0..1 */
  hitFlinchHead: number;
  /** Incoming hit vector transformed into actor local space (x=right, z=forward) */
  hitDirLocalX: number;
  hitDirLocalZ: number;
  lastHitZone: HumanHitZone;
  recoilKick: number;
  /** Offset phase seed so bots never breathe in exact sync */
  phaseOffset: number;
}

/**
 * Real-world biomechanical animation driver for 8-head proportioned human soldiers.
 * Joint angle ranges follow clinical sagittal gait data:
 * - Walk: hip +22°/-13°, knee 15° contact / 62° swing, ankle heel-to-toe roll.
 * - Run: hip +38°/-19°, knee 22° contact / 108° swing, pronounced forward lean.
 * - Hit reaction: instant zero-ease-in snap along hit vector with pelvis lag & knee buckle.
 * - Injured: asymmetric limp favoring injured leg + protective torso hunch + off-hand wound clutch.
 */
export function animateHumanOperator(rig: ActorRig, inp: HumanAnimInput): void {
  const {
    dt,
    time,
    walkPhase,
    speedNorm,
    strafeTilt,
    woundSeverity,
    injuredSide,
    hitFlinch,
    hitFlinchHead,
    hitDirLocalX,
    hitDirLocalZ,
    lastHitZone,
    recoilKick,
    phaseOffset,
  } = inp;

  const s = THREE.MathUtils.clamp(speedNorm, 0, 1.25);
  // Blend smoothly from walk (0..0.55) to run (0.55..1.0+)
  const runBlend = THREE.MathUtils.smoothstep(s, 0.48, 0.92);
  const moveBlend = THREE.MathUtils.clamp(s * 1.6, 0, 1);
  const isLimping = woundSeverity > 0.25 && s > 0.08;
  const limpFactor = isLimping ? THREE.MathUtils.clamp((woundSeverity - 0.15) * 1.25, 0, 0.85) : 0;

  // Breathing cycle intensifies when wounded
  const breathRate = 1.8 + woundSeverity * 2.2 + s * 1.4;
  const breath = Math.sin(time * breathRate + phaseOffset);
  const idleShift = Math.sin(time * 0.72 + phaseOffset) * (1 - moveBlend);

  // --- 1. Lower Body Gait Cycle (walk vs run vs limp asymmetry) ---
  // Left & right phase offset by PI radians
  const pL = walkPhase;
  const pR = walkPhase + Math.PI;

  const leftIsInjured = injuredSide === -1;
  const rightIsInjured = injuredSide === 1;
  const injuredAmp = (injured: boolean) => (injured ? 1 - limpFactor * 0.42 : 1 + limpFactor * 0.08);

  // Clinical hip flexion/extension angles (radians: negative X rotates leg FORWARD in Three.js)
  const hipFwdMax = THREE.MathUtils.lerp(0.39, 0.66, runBlend); // 22° walk -> 38° run
  const hipBackMax = THREE.MathUtils.lerp(0.24, 0.34, runBlend); // 13.7° walk -> 19.5° run

  const sampleLeg = (phase: number, injured: boolean) => {
    const sinP = Math.sin(phase);
    const amp = injuredAmp(injured);
    const rawHip = sinP >= 0 ? -sinP * hipFwdMax : -sinP * hipBackMax;
    const hipX = rawHip * moveBlend * amp;

    // Knee flexion (positive X bends shin BACKWARD in Three.js)
    // Peak swing flexion occurs just after toe-off; smaller loading cushion near heel-strike
    const swingWave = Math.max(0, Math.sin(phase - 0.65));
    const contactWave = Math.max(0, Math.sin(phase + 0.35));
    const kneeSwingMax = THREE.MathUtils.lerp(1.06, 1.86, runBlend); // 61° walk -> 106° run
    const kneeContactMax = THREE.MathUtils.lerp(0.24, 0.38, runBlend); // 14° walk -> 22° run
    const baseReadyBend = 0.08 + woundSeverity * 0.14;
    const kneeStiffness = injured ? 1 - limpFactor * 0.48 : 1;
    const kneeX =
      baseReadyBend +
      (swingWave * kneeSwingMax + contactWave * kneeContactMax * 0.48) * moveBlend * kneeStiffness;

    // Ankle dorsiflexion / plantarflexion
    // Negative X lifts toe UP (dorsiflexion), positive X points toe DOWN (push-off)
    const toePush = Math.max(0, -Math.sin(phase - 0.3)) * THREE.MathUtils.lerp(0.28, 0.48, runBlend);
    const heelLift = Math.max(0, Math.sin(phase + 0.25)) * THREE.MathUtils.lerp(0.18, 0.26, runBlend);
    const ankleX = (toePush - heelLift) * moveBlend * kneeStiffness;

    return { hipX, kneeX, ankleX };
  };

  const legL = sampleLeg(pL, leftIsInjured);
  const legR = sampleLeg(pR, rightIsInjured);

  // Hit-reaction knee buckle when struck in legs or hit hard in torso
  const legBuckleL =
    hitFlinch * (lastHitZone === 'left_leg' ? 0.58 : lastHitZone === 'torso' ? 0.18 : 0.08);
  const legBuckleR =
    hitFlinch * (lastHitZone === 'right_leg' ? 0.58 : lastHitZone === 'torso' ? 0.18 : 0.08);

  rig.leftLeg.rotation.x = legL.hipX - legBuckleL * 0.45;
  rig.rightLeg.rotation.x = legR.hipX - legBuckleR * 0.45;
  rig.leftKnee.rotation.x = legL.kneeX + legBuckleL * 0.9;
  rig.rightKnee.rotation.x = legR.kneeX + legBuckleR * 0.9;
  if (rig.leftAnkle) rig.leftAnkle.rotation.x = legL.ankleX - legBuckleL * 0.2;
  if (rig.rightAnkle) rig.rightAnkle.rotation.x = legR.ankleX - legBuckleR * 0.2;

  // --- 2. Pelvis Vertical Bounce, Lateral Weight Shift & Sway ---
  const doubleBounce = Math.abs(Math.sin(walkPhase));
  const verticalAmp = THREE.MathUtils.lerp(0.036, 0.072, runBlend) * moveBlend;
  const limpDrop = limpFactor * (injuredSide !== 0 ? Math.max(0, Math.sin(walkPhase + (injuredSide === -1 ? 0 : Math.PI))) * 0.065 : 0.025);
  const hitDrop = hitFlinch * (lastHitZone === 'left_leg' || lastHitZone === 'right_leg' ? 0.13 : 0.055);
  const readyCrouch = 0.025 + woundSeverity * 0.045;

  rig.bodyPivot.position.y = verticalAmp * doubleBounce - readyCrouch - limpDrop - hitDrop;

  if (rig.pelvis) {
    // Pelvis tilts & twists opposite to chest (natural human gait counter-rotation)
    const pelvisYaw = Math.sin(walkPhase) * THREE.MathUtils.lerp(0.09, 0.14, runBlend) * moveBlend;
    const pelvisRoll =
      Math.cos(walkPhase) * THREE.MathUtils.lerp(0.04, 0.065, runBlend) * moveBlend +
      idleShift * 0.028 +
      limpFactor * injuredSide * 0.11;
    // Slight lag pushback on hit
    rig.pelvis.position.x = THREE.MathUtils.damp(rig.pelvis.position.x, idleShift * 0.028 + hitDirLocalX * hitFlinch * 0.05, 16, dt);
    rig.pelvis.position.z = THREE.MathUtils.damp(rig.pelvis.position.z, hitDirLocalZ * hitFlinch * 0.06, 18, dt);
    rig.pelvis.rotation.y = pelvisYaw;
    rig.pelvis.rotation.z = pelvisRoll;
    rig.pelvis.rotation.x = THREE.MathUtils.lerp(0.03, 0.08, runBlend) * moveBlend + hitFlinch * 0.06;
  }

  // --- 3. Spine / Torso Counter-Rotation, Forward Lean & Directional Bullet Flinch ---
  const leanFwd = THREE.MathUtils.lerp(0.06, 0.24, runBlend) * moveBlend + woundSeverity * 0.14;
  // Directional flinch bends torso away from bullet vector instantaneously (no ease-in!)
  const flinchPitch = -hitDirLocalZ * hitFlinch * 0.34;
  const flinchRoll = hitDirLocalX * hitFlinch * 0.28;
  const flinchTwist = hitDirLocalX * hitFlinch * 0.26;
  const torsoCounterYaw = Math.sin(walkPhase) * -THREE.MathUtils.lerp(0.08, 0.13, runBlend) * moveBlend;
  const torsoLimpLean = limpFactor * (injuredSide !== 0 ? -injuredSide * 0.12 : 0.08);

  rig.torso.rotation.x = leanFwd + breath * 0.022 + flinchPitch;
  rig.torso.rotation.y = torsoCounterYaw + flinchTwist;
  rig.torso.rotation.z =
    strafeTilt + Math.cos(walkPhase) * -0.035 * moveBlend + torsoLimpLean + flinchRoll;

  // --- 4. Head Stabilization & Directional Headshot Whip ---
  const scanYaw = (1 - moveBlend) * Math.sin(time * 0.85 + phaseOffset * 1.7) * 0.14;
  const headWhipX = -hitDirLocalZ * (hitFlinchHead * 0.68 + hitFlinch * 0.22);
  const headWhipZ = hitDirLocalX * (hitFlinchHead * 0.42 + hitFlinch * 0.16);
  const headWhipY = hitDirLocalX * hitFlinchHead * 0.35;

  rig.head.rotation.x = -leanFwd * 0.65 - breath * 0.015 + headWhipX;
  rig.head.rotation.y = -torsoCounterYaw * 0.7 + scanYaw + headWhipY;
  rig.head.rotation.z = -strafeTilt * 0.65 - torsoLimpLean * 0.4 + headWhipZ;

  // --- 5. Arms & Elbows (weapon grip, running pump, hit recoil & clutching chest wound!) ---
  const armKick = recoilKick * 0.15;
  const runArmPump = Math.sin(walkPhase) * 0.18 * runBlend;
  // When critically wounded (<35% HP), left arm drops partially inward to clutch abdomen/ribs
  const clutchBlend = THREE.MathUtils.smoothstep(woundSeverity, 0.55, 0.92);

  const rightTargetX = -armKick + hitDirLocalZ * hitFlinch * 0.16 + runArmPump * 0.22;
  const rightTargetZ = hitFlinch * 0.12 + woundSeverity * 0.06;
  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, rightTargetX, 20, dt);
  rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, rightTargetZ, 16, dt);

  const leftTargetX = THREE.MathUtils.lerp(
    -armKick * 0.82 - hitDirLocalZ * hitFlinch * 0.2 - runArmPump * 0.28,
    0.36 + breath * 0.06,
    clutchBlend,
  );
  const leftTargetY = THREE.MathUtils.lerp(0, 0.42, clutchBlend);
  const leftTargetZ = THREE.MathUtils.lerp(-hitFlinch * 0.16, 0.28, clutchBlend);
  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, leftTargetX, 18, dt);
  rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, leftTargetY, 16, dt);
  rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, leftTargetZ, 16, dt);

  if (rig.rightElbow) {
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(
      rig.rightElbow.rotation.x,
      -0.08 - runBlend * 0.12 - recoilKick * 0.18 + hitFlinch * 0.12,
      20,
      dt,
    );
  }
  if (rig.leftElbow) {
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(
      rig.leftElbow.rotation.x,
      THREE.MathUtils.lerp(-0.06 - runBlend * 0.14, -0.58, clutchBlend),
      18,
      dt,
    );
  }

  // Weapon kick inside right hand
  if (rig.gunGroup) {
    rig.gunGroup.position.z = 0.44 - recoilKick * 0.075;
    rig.gunGroup.rotation.x = -recoilKick * 0.14;
  }

  // Reveal subtle torso wound soak decal progressively as operator takes injury
  if (rig.woundMark) {
    rig.woundMark.visible = woundSeverity > 0.2;
    const mat = rig.woundMark.material as THREE.MeshStandardMaterial;
    if (mat && 'opacity' in mat) {
      mat.opacity = THREE.MathUtils.clamp((woundSeverity - 0.15) * 0.95, 0, 0.88);
    }
  }
}

export function resetHumanPose(rig: ActorRig): void {
  rig.bodyPivot.position.set(0, 0, 0);
  rig.bodyPivot.rotation.set(0, 0, 0);
  if (rig.pelvis) {
    rig.pelvis.position.set(0, 0.9, 0);
    rig.pelvis.rotation.set(0, 0, 0);
  }
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0);
  rig.rightArm.rotation.set(0, 0, 0);
  if (rig.leftElbow) rig.leftElbow.rotation.set(0, 0, 0);
  if (rig.rightElbow) rig.rightElbow.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);
  if (rig.leftAnkle) rig.leftAnkle.rotation.set(0, 0, 0);
  if (rig.rightAnkle) rig.rightAnkle.rotation.set(0, 0, 0);
  if (rig.woundMark) rig.woundMark.visible = false;
}
