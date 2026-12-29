import * as THREE from 'three';
import type { VerticalSlicePbrLibrary } from '../pbrTextures';
import {
  addPicatinnyRail,
  addPinRow,
  buildTacticalHand,
  createLayeredMuzzleFlash,
  createOpticReticleShader,
  createWeaponPalette,
  makeExtrude,
  type HeroWeaponRig,
} from '../weaponToolkit';

export function createMp5kHeroViewModel(vsPbr: VerticalSlicePbrLibrary): HeroWeaponRig {
  const root = new THREE.Group();
  const pal = createWeaponPalette(vsPbr);

  const gunGroup = new THREE.Group();
  root.add(gunGroup);

  // 1. Stamped Steel MP5 Upper Receiver + Cocking Tube
  const recvShape = new THREE.Shape();
  recvShape.moveTo(0.11, -0.018);
  recvShape.lineTo(-0.13, -0.018);
  recvShape.lineTo(-0.13, 0.028);
  recvShape.lineTo(0.11, 0.028);
  recvShape.closePath();
  const recv = new THREE.Mesh(makeExtrude(recvShape, 0.032, 0.0025, 0.0025), pal.parkerized);
  recv.rotation.y = Math.PI / 2;
  gunGroup.add(recv);

  // Rounded tubular upper spine & cocking tube extending forward
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 12), pal.bluedSteel);
  spine.rotation.x = Math.PI / 2;
  spine.position.set(0, 0.026, -0.065);
  gunGroup.add(spine);

  // HK Claw-mount top Picatinny rail + heavy side reinforcement welds & magwell collar
  addPicatinnyRail(gunGroup, 0.055, 11, 0.044, pal.anodizedBlack, 0.02, 0.011);
  [-0.018, 0.018].forEach((rx) => {
    const weldRib = new THREE.Mesh(new THREE.BoxGeometry(0.0038, 0.016, 0.18), pal.bluedSteel);
    weldRib.position.set(rx, 0.006, -0.012);
    gunGroup.add(weldRib);
  });
  const magCollar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.058), pal.anodizedBlack);
  magCollar.position.set(0, -0.024, -0.088);
  gunGroup.add(magCollar);
  const magLatchPivot = new THREE.Group();
  magLatchPivot.position.set(0, -0.028, -0.056);
  magLatchPivot.rotation.x = -0.22;
  const magPaddle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.008), pal.parkerized);
  magPaddle.position.set(0, -0.011, 0);
  magLatchPivot.add(magPaddle);
  gunGroup.add(magLatchPivot);
  const portFrame = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.02, 0.072), pal.parkerized);
  portFrame.position.set(0.018, 0.012, -0.018);
  gunGroup.add(portFrame);
  // Iconic HK rotating diopter drum rear sight housing behind top rail
  const drumBase = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.012, 0.026), pal.anodizedBlack);
  drumBase.position.set(0, 0.041, 0.078);
  gunGroup.add(drumBase);
  const diopterDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.014, 12), pal.parkerized);
  diopterDrum.rotation.z = 0.25;
  diopterDrum.position.set(0, 0.048, 0.078);
  gunGroup.add(diopterDrum);

  // SEF Polymer Lower Trigger Housing
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(0.095, -0.016);
  lowerShape.lineTo(-0.045, -0.016);
  lowerShape.lineTo(-0.045, -0.042);
  lowerShape.lineTo(0.095, -0.042);
  lowerShape.closePath();
  const sefLower = new THREE.Mesh(makeExtrude(lowerShape, 0.028, 0.0025, 0.0025), pal.polymer);
  sefLower.rotation.y = Math.PI / 2;
  gunGroup.add(sefLower);

  addPinRow(
    gunGroup,
    [
      [0, -0.022, 0.095],
      [0, -0.022, -0.032],
    ],
    0.0028,
    0.036,
    pal.brushedChrome,
    'x',
  );

  // Rotary Selector (left thumb accessible: auto / burst / semi)
  const selectorGroup = new THREE.Group();
  selectorGroup.position.set(-0.019, -0.024, 0.054);
  const selDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 10), pal.bluedSteel);
  selDisc.rotation.z = Math.PI / 2;
  selectorGroup.add(selDisc);
  const selBar = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.006, 0.016), pal.anodizedTan);
  selBar.position.set(-0.002, 0, -0.008);
  selectorGroup.add(selBar);
  gunGroup.add(selectorGroup);

  // Trigger guard & trigger
  const tg = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.056), pal.polymer);
  tg.position.set(0, -0.052, 0.016);
  gunGroup.add(tg);
  const triggerPivot = new THREE.Group();
  triggerPivot.position.set(0, -0.032, 0.032);
  triggerPivot.rotation.x = 0.28;
  const trigMesh = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.018, 0.006), pal.brushedChrome);
  trigMesh.position.set(0, -0.009, 0.002);
  triggerPivot.add(trigMesh);
  gunGroup.add(triggerPivot);

  // 2. Reciprocating Bolt + Independent Left-Side HK Cocking Handle Pivot (ready for real HK Slap!)
  const boltRestZ = -0.018;
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0, 0.012, boltRestZ);
  const boltFace = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.016, 0.068), pal.brushedChrome);
  boltFace.position.set(0.014, 0, 0);
  boltGroup.add(boltFace);
  gunGroup.add(boltGroup);

  const chargingHandleRestZ = -0.192;
  const chargingHandleGroup = new THREE.Group();
  chargingHandleGroup.position.set(0, 0.028, chargingHandleRestZ);
  const chargingHandlePivot = new THREE.Group();
  const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0044, 0.032, 8), pal.parkerized);
  chStem.rotation.z = Math.PI / 2.2;
  chStem.position.set(-0.016, 0.002, 0);
  chargingHandlePivot.add(chStem);
  const chKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.014, 10), pal.polymer);
  chKnob.rotation.z = Math.PI / 2.2;
  chKnob.position.set(-0.03, 0.004, 0);
  chargingHandlePivot.add(chKnob);
  chargingHandleGroup.add(chargingHandlePivot);
  gunGroup.add(chargingHandleGroup);

  // 3. Pistol Grip & Compact Folding PDW Stock
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-0.016, 0);
  gripShape.lineTo(0.02, 0);
  gripShape.lineTo(0.052, -0.095);
  gripShape.lineTo(0.012, -0.104);
  gripShape.quadraticCurveTo(-0.004, -0.048, -0.016, 0);
  const grip = new THREE.Mesh(makeExtrude(gripShape, 0.026, 0.004, 0.004, 8), pal.polymer);
  grip.rotation.y = Math.PI / 2;
  grip.position.set(0, -0.032, 0.082);
  gunGroup.add(grip);

  const endCap = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.054, 0.024), pal.anodizedBlack);
  endCap.position.set(0, 0.006, 0.12);
  gunGroup.add(endCap);
  [-0.014, 0.014].forEach((sx) => {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.15, 8), pal.parkerized);
    strut.rotation.x = Math.PI / 2;
    strut.position.set(sx, 0.012, 0.195);
    gunGroup.add(strut);
  });
  const pdwPad = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.072, 0.016), pal.polymer);
  pdwPad.position.set(0, -0.006, 0.272);
  gunGroup.add(pdwPad);

  // 4. MP5K Polymer Handguard + Vertical Foregrip + Tactical Suppressor
  const hg = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.115), pal.polymer);
  hg.position.set(0, -0.004, -0.18);
  gunGroup.add(hg);
  const vfg = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0118, 0.068, 12), pal.polymer);
  vfg.position.set(0, -0.056, -0.19);
  gunGroup.add(vfg);
  // Tactile horizontal grip rings on MP5K vertical foregrip
  for (let i = 0; i < 4; i++) {
    const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.0128, 0.0018, 6, 12), pal.anodizedBlack);
    gRing.rotation.x = Math.PI / 2;
    gRing.position.set(0, -0.036 - i * 0.013, -0.19);
    gunGroup.add(gRing);
  }

  const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.0192, 0.0192, 0.168, 18), pal.anodizedBlack);
  suppressor.rotation.x = Math.PI / 2;
  suppressor.position.set(0, 0.006, -0.32);
  gunGroup.add(suppressor);
  [-0.25, -0.295, -0.34, -0.388].forEach((sz, idx) => {
    const supRing = new THREE.Mesh(
      new THREE.CylinderGeometry(idx === 0 ? 0.021 : 0.02, idx === 0 ? 0.021 : 0.02, idx === 0 ? 0.018 : 0.009, 16),
      idx === 0 ? pal.parkerized : pal.bluedSteel,
    );
    supRing.rotation.x = Math.PI / 2;
    supRing.position.set(0, 0.006, sz);
    gunGroup.add(supRing);
  });
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.0064, 10), pal.boreBlack);
  bore.position.set(0, 0.006, -0.405);
  bore.rotation.y = Math.PI;
  gunGroup.add(bore);

  // HK Hooded Front Sight Post + Compact Tube Red Dot (lens center Y = 0.072 -> adsOffset.y = -0.072)
  const frontRing = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0022, 6, 14), pal.bluedSteel);
  frontRing.position.set(0, 0.044, -0.228);
  gunGroup.add(frontRing);

  const opticMount = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.044), pal.anodizedBlack);
  opticMount.position.set(0, 0.05, -0.012);
  gunGroup.add(opticMount);
  const opticTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0165, 0.0165, 0.062, 16, 1, true),
    pal.anodizedBlack,
  );
  opticTube.rotation.x = Math.PI / 2;
  opticTube.position.set(0, 0.072, -0.012);
  gunGroup.add(opticTube);
  const opticRim = new THREE.Mesh(new THREE.TorusGeometry(0.0162, 0.0026, 8, 20), pal.parkerized);
  opticRim.position.set(0, 0.072, 0.019);
  gunGroup.add(opticRim);
  // Adjustment turret caps + mount cross-bolts on tube red-dot
  const rdTop = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 10), pal.parkerized);
  rdTop.position.set(0, 0.091, -0.012);
  const rdSide = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 10), pal.parkerized);
  rdSide.rotation.z = Math.PI / 2;
  rdSide.position.set(0.019, 0.072, -0.012);
  gunGroup.add(rdTop, rdSide);
  addPinRow(gunGroup, [[0, 0.05, -0.002], [0, 0.05, -0.022]], 0.0026, 0.028, pal.brushedChrome, 'x');

  const opticShaderMat = createOpticReticleShader('reddot');
  const redDotLens = new THREE.Mesh(new THREE.CircleGeometry(0.0145, 18), opticShaderMat);
  redDotLens.position.set(0, 0.072, -0.022);
  gunGroup.add(redDotLens);

  // 5. Curved 32-Round 9mm Steel Magazine with Brass Top Cartridge
  const magRestPos = new THREE.Vector3(0, -0.036, -0.088);
  const magGroup = new THREE.Group();
  magGroup.position.copy(magRestPos);

  const magShape = new THREE.Shape();
  magShape.moveTo(-0.019, 0.02);
  magShape.lineTo(0.019, 0.02);
  magShape.quadraticCurveTo(0.01, -0.07, -0.012, -0.155);
  magShape.lineTo(-0.048, -0.148);
  magShape.quadraticCurveTo(-0.025, -0.065, -0.019, 0.02);
  const magMesh = new THREE.Mesh(makeExtrude(magShape, 0.016, 0.002, 0.002, 12), pal.bluedSteel);
  magMesh.rotation.y = Math.PI / 2;
  magGroup.add(magMesh);
  const topRound = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0042, 0.032, 8), pal.brass);
  topRound.rotation.x = Math.PI / 2;
  topRound.position.set(0, 0.02, 0);
  magGroup.add(topRound);
  gunGroup.add(magGroup);

  // 6. Articulated Hands gripping pistol grip & vertical foregrip (palms face inward, negative curls)
  const rightHandBuild = buildTacticalHand('right', pal, [
    { basePos: [-0.032, 0.006, 0.008], baseRot: [-0.14, -0.58, -0.18], lengths: [0.03, 0.026], radii: [0.011, 0.0095], curls: [-0.34, -0.44], glovedSegments: 1 },
    { basePos: [-0.024, 0.002, -0.042], baseRot: [0.1, 0.06, 0.0], lengths: [0.036, 0.026, 0.022], radii: [0.009, 0.0082, 0.0072], curls: [-0.26, -0.44, -0.34], glovedSegments: 1 },
    { basePos: [-0.008, 0.002, -0.045], baseRot: [0.0, 0.0, 0.0], lengths: [0.038, 0.028, 0.022], radii: [0.0094, 0.0086, 0.0076], curls: [-0.66, -1.04, -0.78], glovedSegments: 1 },
    { basePos: [0.009, 0.001, -0.044], baseRot: [0.0, -0.05, 0.0], lengths: [0.035, 0.026, 0.021], radii: [0.0088, 0.008, 0.0072], curls: [-0.7, -1.08, -0.82], glovedSegments: 1 },
    { basePos: [0.025, 0.0, -0.04], baseRot: [0.0, -0.1, 0.0], lengths: [0.029, 0.022, 0.018], radii: [0.0078, 0.0072, 0.0064], curls: [-0.74, -1.1, -0.84], glovedSegments: 1 },
  ]);
  const rightArmRestPos = new THREE.Vector3(0.029, -0.072, 0.118);
  const rightArmRestRot = new THREE.Euler(0.2, 0.16, -1.48);
  const rightArmGroup = rightHandBuild.group;
  rightArmGroup.position.copy(rightArmRestPos);
  rightArmGroup.rotation.copy(rightArmRestRot);
  gunGroup.add(rightArmGroup);

  const leftArmRestPos = new THREE.Vector3(-0.028, -0.06, -0.168);
  const leftArmRestRot = new THREE.Euler(0.18, -0.22, 1.48);
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.copy(leftArmRestPos);
  leftArmGroup.rotation.copy(leftArmRestRot);
  const leftHandBuild = buildTacticalHand('left', pal, [
    { basePos: [0.03, 0.006, 0.008], baseRot: [-0.1, 0.56, 0.16], lengths: [0.032, 0.026], radii: [0.011, 0.0095], curls: [-0.36, -0.44], glovedSegments: 1 },
    { basePos: [0.022, 0.002, -0.042], baseRot: [0.0, 0.04, 0.0], lengths: [0.036, 0.027, 0.022], radii: [0.009, 0.0082, 0.0072], curls: [-0.78, -1.1, -0.82], glovedSegments: 1 },
    { basePos: [0.006, 0.002, -0.045], baseRot: [0.0, 0.0, 0.0], lengths: [0.038, 0.029, 0.023], radii: [0.0095, 0.0086, 0.0076], curls: [-0.82, -1.14, -0.86], glovedSegments: 1 },
    { basePos: [-0.01, 0.001, -0.044], baseRot: [0.0, -0.05, 0.0], lengths: [0.035, 0.027, 0.021], radii: [0.0088, 0.008, 0.0072], curls: [-0.86, -1.16, -0.88], glovedSegments: 1 },
    { basePos: [-0.024, 0.0, -0.04], baseRot: [0.0, -0.1, 0.0], lengths: [0.029, 0.022, 0.018], radii: [0.0078, 0.0072, 0.0064], curls: [-0.88, -1.18, -0.9], glovedSegments: 1 },
  ]);
  leftArmGroup.add(leftHandBuild.group);
  gunGroup.add(leftArmGroup);

  const muzzlePoint = new THREE.Vector3(0, 0.006, -0.42);
  const muzzleFlash = createLayeredMuzzleFlash(0.7, true);
  muzzleFlash.position.copy(muzzlePoint);
  root.add(muzzleFlash);

  const hipOffset = new THREE.Vector3(0.195, -0.175, -0.34);
  const adsOffset = new THREE.Vector3(0, -0.072, -0.19);
  const ejectPort = new THREE.Vector3(0.04, 0.014, -0.01);

  root.position.copy(hipOffset);

  return {
    root,
    gunGroup,
    muzzleFlash,
    muzzlePoint,
    bolt: boltGroup,
    boltRestZ,
    chargingHandle: chargingHandleGroup,
    chargingHandleRestZ,
    chargingHandlePivot,
    magLatch: magLatchPivot,
    magLatchRestRotX: -0.22,
    trigger: triggerPivot,
    triggerRestRotX: 0.28,
    selector: selectorGroup,
    selectorAngles: { auto: 0.0, burst: 0.45, semi: 0.9 },
    magGroup,
    magRestPos,
    magRestRot: new THREE.Euler(),
    magTopRound: topRound,
    leftArmGroup,
    leftArmRestPos,
    leftArmRestRot,
    rightArmGroup,
    rightArmRestPos,
    rightArmRestRot,
    rightIndexJoints: rightHandBuild.indexJoints,
    rightIndexRestCurls: rightHandBuild.indexRestCurls,
    rightThumbJoints: rightHandBuild.thumbJoints,
    rightThumbRestCurls: rightHandBuild.thumbRestCurls,
    rightFingerJoints: rightHandBuild.fingerJoints,
    rightFingerRestCurls: rightHandBuild.fingerRestCurls,
    leftFingerJoints: leftHandBuild.fingerJoints,
    leftFingerRestCurls: leftHandBuild.fingerRestCurls,
    opticShaderMat,
    ejectPort,
    adsOffset,
    hipOffset,
    isHeroRig: true,
  };
}
