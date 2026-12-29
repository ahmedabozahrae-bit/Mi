import * as THREE from 'three';
import type { VerticalSlicePbrLibrary } from '../pbrTextures';
import {
  addPicatinnyRail,
  addPinRow,
  buildTacticalHand,
  createLayeredMuzzleFlash,
  createWeaponPalette,
  makeExtrude,
  type HeroWeaponRig,
} from '../weaponToolkit';

export function createShotgunHeroViewModel(vsPbr: VerticalSlicePbrLibrary): HeroWeaponRig {
  const root = new THREE.Group();
  const pal = createWeaponPalette(vsPbr);

  const gunGroup = new THREE.Group();
  root.add(gunGroup);

  // 1. Machined Shotgun Receiver (anodized black with beveled shoulders)
  const recvShape = new THREE.Shape();
  recvShape.moveTo(0.145, -0.032);
  recvShape.lineTo(-0.155, -0.032);
  recvShape.lineTo(-0.155, 0.026);
  recvShape.lineTo(0.135, 0.026);
  recvShape.lineTo(0.145, 0.012);
  recvShape.closePath();
  const recv = new THREE.Mesh(makeExtrude(recvShape, 0.038, 0.003, 0.003), pal.anodizedBlack);
  recv.rotation.y = Math.PI / 2;
  gunGroup.add(recv);

  // Top Picatinny rail + Ghost Ring Rear Sight (centered Y = 0.062)
  addPicatinnyRail(gunGroup, 0.085, 11, 0.034, pal.parkerized, 0.022, 0.012);

  const ghostBase = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, 0.024), pal.parkerized);
  ghostBase.position.set(0, 0.044, 0.065);
  gunGroup.add(ghostBase);
  const ghostRing = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0022, 6, 16), pal.bluedSteel);
  ghostRing.position.set(0, 0.062, 0.065);
  gunGroup.add(ghostRing);

  // Side Shell Saddle (holds 4 detailed 12-gauge shells on left side)
  const saddlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.036, 0.125), pal.anodizedBlack);
  saddlePlate.position.set(-0.024, 0.0, -0.02);
  gunGroup.add(saddlePlate);
  for (let s = 0; s < 4; s++) {
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.044, 10), pal.redShell);
    hull.position.set(-0.032, 0.004, -0.062 + s * 0.028);
    gunGroup.add(hull);
    const brassHead = new THREE.Mesh(new THREE.CylinderGeometry(0.0076, 0.0076, 0.014, 10), pal.brass);
    brassHead.position.set(-0.032, -0.022, -0.062 + s * 0.028);
    gunGroup.add(brassHead);
  }

  addPinRow(
    gunGroup,
    [
      [0, -0.016, 0.055],
      [0, -0.016, 0.015],
    ],
    0.0028,
    0.046,
    pal.brushedChrome,
    'x',
  );

  // 2. Chrome Bolt Carrier Group + knurled charging handle + ejection port frame
  const boltRestZ = -0.025;
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0.021, 0.012, boltRestZ);
  const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.088), pal.brushedChrome);
  boltGroup.add(bolt);
  const sHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 0.024, 10), pal.parkerized);
  sHandle.rotation.z = Math.PI / 2;
  sHandle.position.set(0.011, 0, -0.019);
  boltGroup.add(sHandle);
  const sHandleTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0056, 0.0056, 0.008, 10), pal.anodizedBlack);
  sHandleTip.rotation.z = Math.PI / 2;
  sHandleTip.position.set(0.022, 0, -0.019);
  boltGroup.add(sHandleTip);
  gunGroup.add(boltGroup);

  // Receiver side machined reinforcement lips & hinged loading-gate lifter plate
  const rPortTop = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.0045, 0.098), pal.parkerized);
  rPortTop.position.set(0.021, 0.024, -0.025);
  const rPortBot = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.0045, 0.098), pal.parkerized);
  rPortBot.position.set(0.021, 0.0, -0.025);
  const lifterPlatePivot = new THREE.Group();
  lifterPlatePivot.position.set(0, -0.032, 0.014);
  const lifterMesh = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.085), pal.brushedChrome);
  lifterMesh.position.set(0, -0.001, -0.042);
  lifterPlatePivot.add(lifterMesh);
  const safetyBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.044, 8), pal.brass);
  safetyBtn.rotation.z = Math.PI / 2;
  safetyBtn.position.set(0, -0.026, 0.08);
  gunGroup.add(rPortTop, rPortBot, lifterPlatePivot, safetyBtn);

  // Trigger guard & pivoted curved trigger
  const tg = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.004, 0.066), pal.polymer);
  tg.position.set(0, -0.056, 0.032);
  gunGroup.add(tg);
  const triggerPivot = new THREE.Group();
  triggerPivot.position.set(0, -0.032, 0.05);
  triggerPivot.rotation.x = 0.28;
  const trigMesh = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.022, 0.006), pal.brushedChrome);
  trigMesh.position.set(0, -0.011, 0.002);
  triggerPivot.add(trigMesh);
  gunGroup.add(triggerPivot);

  // 3. Pistol Grip & Olive-Drab Tactical Stock
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-0.018, 0);
  gripShape.lineTo(0.022, 0);
  gripShape.lineTo(0.058, -0.1);
  gripShape.lineTo(0.014, -0.108);
  gripShape.quadraticCurveTo(-0.005, -0.05, -0.018, 0);
  const grip = new THREE.Mesh(makeExtrude(gripShape, 0.03, 0.004, 0.004, 8), pal.polymer);
  grip.rotation.y = Math.PI / 2;
  grip.position.set(0, -0.03, 0.11);
  gunGroup.add(grip);

  const stockShape = new THREE.Shape();
  stockShape.moveTo(0, 0.018);
  stockShape.lineTo(0, -0.026);
  stockShape.lineTo(0.25, -0.075);
  stockShape.lineTo(0.255, 0.01);
  stockShape.closePath();
  const stock = new THREE.Mesh(makeExtrude(stockShape, 0.036, 0.0045, 0.0045, 8), pal.olivePolymer);
  stock.rotation.y = -Math.PI / 2;
  stock.position.set(0, -0.006, 0.145);
  gunGroup.add(stock);
  const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.092, 0.016), pal.polymer);
  buttPad.position.set(0, -0.038, 0.402);
  gunGroup.add(buttPad);

  // 4. Heavy Barrel, Heat Shield, Underbarrel Tube Magazine & Front Bead Sight (Y = 0.062)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0175, 0.56, 16), pal.bluedSteel);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.018, -0.43);
  gunGroup.add(barrel);
  // Perforated steel barrel heat shield with twin cooling vent rows
  const shieldGeo = new THREE.CylinderGeometry(0.0205, 0.0205, 0.3, 14, 1, true, -Math.PI * 0.58, Math.PI * 1.16);
  shieldGeo.rotateX(Math.PI / 2);
  const heatShield = new THREE.Mesh(shieldGeo, pal.parkerized);
  heatShield.position.set(0, 0.02, -0.34);
  gunGroup.add(heatShield);
  for (let v = 0; v < 6; v++) {
    [-0.013, 0.013].forEach((vx) => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.004, 0.02), pal.boreBlack);
      vent.position.set(vx, 0.036, -0.225 - v * 0.044);
      gunGroup.add(vent);
    });
  }
  const choke = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.046, 14), pal.parkerized);
  choke.rotation.x = Math.PI / 2;
  choke.position.set(0, 0.018, -0.71);
  gunGroup.add(choke);
  [-0.016, 0.016].forEach((cx) => {
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.006, 0.018), pal.boreBlack);
    port.position.set(cx, 0.018, -0.714);
    gunGroup.add(port);
  });
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.0102, 12), pal.boreBlack);
  bore.position.set(0, 0.018, -0.734);
  bore.rotation.y = Math.PI;
  gunGroup.add(bore);

  const tubeMag = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.49, 14), pal.parkerized);
  tubeMag.rotation.x = Math.PI / 2;
  tubeMag.position.set(0, -0.014, -0.4);
  gunGroup.add(tubeMag);
  const tubeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.024, 10), pal.bluedSteel);
  tubeCap.rotation.x = Math.PI / 2;
  tubeCap.position.set(0, -0.014, -0.65);
  gunGroup.add(tubeCap);
  const barrelClamp = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.056, 0.026), pal.anodizedBlack);
  barrelClamp.position.set(0, 0.002, -0.59);
  gunGroup.add(barrelClamp);
  addPinRow(gunGroup, [[0, 0.002, -0.59]], 0.0032, 0.042, pal.brushedChrome, 'x');
  const clampSwivel = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0022, 6, 12), pal.bluedSteel);
  clampSwivel.position.set(-0.023, 0.002, -0.59);
  gunGroup.add(clampSwivel);

  const frontSightBase = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, 0.022), pal.parkerized);
  frontSightBase.position.set(0, 0.044, -0.66);
  gunGroup.add(frontSightBase);
  const frontFiber = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 8, 8), pal.tritiumGreen);
  frontFiber.position.set(0, 0.062, -0.66);
  gunGroup.add(frontFiber);

  // 5. Sliding Ribbed Pump Forend (animated during pump cycle!)
  const pumpRestZ = -0.32;
  const pumpGroup = new THREE.Group();
  pumpGroup.position.set(0, -0.014, pumpRestZ);
  const pumpBody = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.024, 0.17, 12), pal.polymer);
  pumpBody.rotation.x = Math.PI / 2;
  pumpBody.scale.set(1.05, 1.0, 0.88);
  pumpGroup.add(pumpBody);
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.0245, 0.0026, 6, 12), pal.anodizedBlack);
    rib.position.set(0, 0, -0.06 + i * 0.024);
    rib.scale.set(1.04, 0.88, 1);
    pumpGroup.add(rib);
  }
  // Twin steel action bars linking the sliding forend directly into the receiver
  [-0.016, 0.016].forEach((ax) => {
    const actionBar = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.007, 0.22), pal.brushedChrome);
    actionBar.position.set(ax, 0.004, 0.14);
    pumpGroup.add(actionBar);
  });
  gunGroup.add(pumpGroup);

  // 6. Animated 12ga Shell for Shell-by-Shell Reload (hidden at rest)
  const shellGroup = new THREE.Group();
  const shellHull = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.052, 10), pal.redShell);
  shellHull.rotation.x = Math.PI / 2;
  shellHull.position.z = -0.01;
  const shellBrass = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.016, 10), pal.brass);
  shellBrass.rotation.x = Math.PI / 2;
  shellBrass.position.z = 0.024;
  shellGroup.add(shellHull, shellBrass);
  shellGroup.visible = false;
  gunGroup.add(shellGroup);

  // 7. Articulated Gloved Hands (negative curls close into palm; palms face grip & ribbed pump)
  const rightHandBuild = buildTacticalHand('right', pal, [
    { basePos: [-0.032, 0.006, 0.008], baseRot: [-0.14, -0.58, -0.18], lengths: [0.03, 0.026], radii: [0.011, 0.0095], curls: [-0.32, -0.44], glovedSegments: 1 },
    { basePos: [-0.024, 0.002, -0.042], baseRot: [0.1, 0.06, 0.0], lengths: [0.036, 0.026, 0.022], radii: [0.009, 0.0082, 0.0072], curls: [-0.26, -0.44, -0.34], glovedSegments: 1 },
    { basePos: [-0.008, 0.002, -0.045], baseRot: [0.0, 0.0, 0.0], lengths: [0.038, 0.028, 0.022], radii: [0.0094, 0.0086, 0.0076], curls: [-0.66, -1.04, -0.78], glovedSegments: 1 },
    { basePos: [0.009, 0.001, -0.044], baseRot: [0.0, -0.05, 0.0], lengths: [0.035, 0.026, 0.021], radii: [0.0088, 0.008, 0.0072], curls: [-0.7, -1.08, -0.82], glovedSegments: 1 },
    { basePos: [0.025, 0.0, -0.04], baseRot: [0.0, -0.1, 0.0], lengths: [0.029, 0.022, 0.018], radii: [0.0078, 0.0072, 0.0064], curls: [-0.74, -1.1, -0.84], glovedSegments: 1 },
  ]);
  const rightArmRestPos = new THREE.Vector3(0.031, -0.074, 0.146);
  const rightArmRestRot = new THREE.Euler(0.22, 0.16, -1.48);
  const rightArmGroup = rightHandBuild.group;
  rightArmGroup.position.copy(rightArmRestPos);
  rightArmGroup.rotation.copy(rightArmRestRot);
  gunGroup.add(rightArmGroup);

  const leftArmRestPos = new THREE.Vector3(-0.018, -0.052, -0.302);
  const leftArmRestRot = new THREE.Euler(0.16, -0.26, 2.58);
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.copy(leftArmRestPos);
  leftArmGroup.rotation.copy(leftArmRestRot);
  const leftHandBuild = buildTacticalHand('left', pal, [
    { basePos: [0.032, 0.004, 0.008], baseRot: [-0.08, 0.42, 0.14], lengths: [0.032, 0.026], radii: [0.011, 0.0095], curls: [-0.22, -0.28], glovedSegments: 1 },
    { basePos: [0.024, 0.002, -0.042], baseRot: [0.0, 0.04, 0.0], lengths: [0.036, 0.027, 0.022], radii: [0.009, 0.0082, 0.0072], curls: [-0.62, -0.92, -0.66], glovedSegments: 1 },
    { basePos: [0.008, 0.002, -0.045], baseRot: [0.0, 0.0, 0.0], lengths: [0.038, 0.029, 0.023], radii: [0.0095, 0.0086, 0.0076], curls: [-0.66, -0.96, -0.7], glovedSegments: 1 },
    { basePos: [-0.009, 0.001, -0.044], baseRot: [0.0, -0.05, 0.0], lengths: [0.035, 0.027, 0.021], radii: [0.0088, 0.008, 0.0072], curls: [-0.7, -0.98, -0.72], glovedSegments: 1 },
    { basePos: [-0.025, 0.0, -0.04], baseRot: [0.0, -0.1, 0.0], lengths: [0.029, 0.022, 0.018], radii: [0.0078, 0.0072, 0.0064], curls: [-0.74, -1.02, -0.76], glovedSegments: 1 },
  ]);
  leftArmGroup.add(leftHandBuild.group);
  gunGroup.add(leftArmGroup);

  const muzzlePoint = new THREE.Vector3(0, 0.018, -0.745);
  const muzzleFlash = createLayeredMuzzleFlash(1.38, false);
  muzzleFlash.position.copy(muzzlePoint);
  root.add(muzzleFlash);

  const hipOffset = new THREE.Vector3(0.21, -0.19, -0.39);
  const adsOffset = new THREE.Vector3(0, -0.062, -0.2);
  const ejectPort = new THREE.Vector3(0.052, 0.016, -0.025);

  root.position.copy(hipOffset);

  return {
    root,
    gunGroup,
    muzzleFlash,
    muzzlePoint,
    bolt: boltGroup,
    boltRestZ,
    pumpGroup,
    pumpRestZ,
    lifterPlate: lifterPlatePivot,
    lifterRestRotX: 0,
    trigger: triggerPivot,
    triggerRestRotX: 0.28,
    shellGroup,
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
    ejectPort,
    adsOffset,
    hipOffset,
    isHeroRig: true,
  };
}
