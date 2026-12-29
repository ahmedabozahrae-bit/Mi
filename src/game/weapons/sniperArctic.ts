import * as THREE from 'three';
import type { VerticalSlicePbrLibrary } from '../pbrTextures';
import {
  addPicatinnyRail,
  addPinRow,
  buildTacticalHand,
  createLayeredMuzzleFlash,
  createScopeLensShader,
  createWeaponPalette,
  makeExtrude,
  type HeroWeaponRig,
} from '../weaponToolkit';

export function createArcticWolfHeroViewModel(
  vsPbr: VerticalSlicePbrLibrary,
  scopeRenderTex?: THREE.Texture,
): HeroWeaponRig {
  const root = new THREE.Group();
  const pal = createWeaponPalette(vsPbr);

  const gunGroup = new THREE.Group();
  root.add(gunGroup);

  // 1. Precision Arctic-Ceramic Tactical Chassis + Receiver Action
  const chassisShape = new THREE.Shape();
  chassisShape.moveTo(0.145, -0.032);
  chassisShape.lineTo(-0.26, -0.028);
  chassisShape.lineTo(-0.275, 0.018);
  chassisShape.lineTo(0.145, 0.018);
  chassisShape.closePath();
  const chassis = new THREE.Mesh(makeExtrude(chassisShape, 0.038, 0.003, 0.003), pal.arcticCeramic);
  chassis.rotation.y = Math.PI / 2;
  gunGroup.add(chassis);

  // Dark steel cylindrical bolt action housing on top
  const actionBody = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.21, 14), pal.bluedSteel);
  actionBody.rotation.x = Math.PI / 2;
  actionBody.position.set(0, 0.024, 0.0);
  gunGroup.add(actionBody);

  // Top scope rail + structural steel bedding block cheek plates & side cooling slots
  addPicatinnyRail(gunGroup, 0.085, 14, 0.044, pal.parkerized, 0.022, 0.012);
  [-0.0205, 0.0205].forEach((cx) => {
    const bedPlate = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.036, 0.19), pal.parkerized);
    bedPlate.position.set(cx, -0.004, -0.04);
    gunGroup.add(bedPlate);
    for (let s = 0; s < 3; s++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.009, 0.036), pal.boreBlack);
      slot.position.set(cx, -0.004, -0.17 - s * 0.048);
      gunGroup.add(slot);
    }
  });

  addPinRow(
    gunGroup,
    [
      [0, -0.012, 0.075],
      [0, -0.012, -0.145],
    ],
    0.003,
    0.046,
    pal.brushedChrome,
    'x',
  );

  // 2. Rotating + Reciprocating Chrome Bolt & Oversized Tactical Bolt Knob
  const boltRestZ = 0.015;
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0, 0.024, boltRestZ);
  const boltRotateGroup = new THREE.Group();
  boltGroup.add(boltRotateGroup);

  const boltBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.135, 12), pal.brushedChrome);
  boltBody.rotation.x = Math.PI / 2;
  boltRotateGroup.add(boltBody);

  const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0048, 0.042, 8), pal.bluedSteel);
  boltStem.rotation.z = -Math.PI / 2.6;
  boltStem.position.set(0.022, -0.006, 0.036);
  boltRotateGroup.add(boltStem);

  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.0082, 10, 8), pal.anodizedBlack);
  boltKnob.scale.set(1.15, 0.9, 1.15);
  boltKnob.position.set(0.041, -0.015, 0.038);
  boltRotateGroup.add(boltKnob);
  gunGroup.add(boltGroup);

  // Trigger guard & match-grade curved trigger
  const tg = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.004, 0.06), pal.anodizedBlack);
  tg.position.set(0, -0.056, 0.048);
  gunGroup.add(tg);
  const triggerPivot = new THREE.Group();
  triggerPivot.position.set(0, -0.032, 0.062);
  triggerPivot.rotation.x = 0.24;
  const trigMesh = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.021, 0.005), pal.brushedChrome);
  trigMesh.position.set(0, -0.01, 0.002);
  triggerPivot.add(trigMesh);
  gunGroup.add(triggerPivot);

  // 3. Thumbhole Precision Pistol Grip + Stock with Cheek Riser
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-0.018, 0);
  gripShape.lineTo(0.022, 0);
  gripShape.lineTo(0.052, -0.098);
  gripShape.lineTo(0.01, -0.104);
  gripShape.quadraticCurveTo(-0.005, -0.05, -0.018, 0);
  const grip = new THREE.Mesh(makeExtrude(gripShape, 0.03, 0.004, 0.004, 8), pal.polymer);
  grip.rotation.y = Math.PI / 2;
  grip.position.set(0, -0.03, 0.118);
  gunGroup.add(grip);

  const stockShape = new THREE.Shape();
  stockShape.moveTo(0, 0.018);
  stockShape.lineTo(0, -0.03);
  stockShape.lineTo(0.27, -0.075);
  stockShape.lineTo(0.275, 0.016);
  stockShape.closePath();
  const stock = new THREE.Mesh(makeExtrude(stockShape, 0.036, 0.0045, 0.0045, 8), pal.arcticCeramic);
  stock.rotation.y = -Math.PI / 2;
  stock.position.set(0, -0.004, 0.145);
  gunGroup.add(stock);

  const cheekRiser = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.028, 0.135), pal.polymer);
  cheekRiser.position.set(0, 0.026, 0.275);
  gunGroup.add(cheekRiser);
  // Steel cheek-riser locking posts & adjustment thumbwheels
  [-0.018, 0.018].forEach((px) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 10), pal.brushedChrome);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(px * 1.35, 0.014, 0.275);
    gunGroup.add(wheel);
  });
  const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.098, 0.02), pal.polymer);
  buttPad.position.set(0, -0.034, 0.422);
  gunGroup.add(buttPad);

  // 4. Heavy Fluted Free-Float Barrel, Multi-Baffle Brake & Folded Bipod
  const barrelPts = [
    new THREE.Vector2(0.0155, 0),
    new THREE.Vector2(0.0135, 0.16),
    new THREE.Vector2(0.012, 0.42),
    new THREE.Vector2(0.0115, 0.62),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 14);
  barrelGeo.rotateX(-Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, pal.bluedSteel);
  barrel.position.set(0, 0.024, -0.1);
  gunGroup.add(barrel);
  // Heavy chamber reinforcement ring + machined barrel flutes
  const chamberRing = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.042, 16), pal.parkerized);
  chamberRing.rotation.x = Math.PI / 2;
  chamberRing.position.set(0, 0.024, -0.125);
  gunGroup.add(chamberRing);
  for (let f = 0; f < 4; f++) {
    const a = (f / 4) * Math.PI * 2 + Math.PI / 4;
    const flute = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.0032, 0.42), pal.boreBlack);
    flute.position.set(Math.cos(a) * 0.0128, 0.024 + Math.sin(a) * 0.0128, -0.44);
    flute.rotation.z = a;
    gunGroup.add(flute);
  }

  // Multi-baffle rectangular tactical muzzle brake + clamping nut & bolts
  const brake = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.032, 0.092), pal.parkerized);
  brake.position.set(0, 0.024, -0.755);
  gunGroup.add(brake);
  [-0.735, -0.76, -0.785].forEach((bz) => {
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.011), pal.boreBlack);
    port.position.set(0, 0.024, bz);
    gunGroup.add(port);
  });
  addPinRow(gunGroup, [[0, 0.014, -0.718], [0, 0.034, -0.718]], 0.0026, 0.038, pal.brushedChrome, 'x');

  // Folded Bipod legs under forend
  const bipodBlock = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.038), pal.anodizedBlack);
  bipodBlock.position.set(0, -0.036, -0.25);
  gunGroup.add(bipodBlock);
  [-0.024, 0.024].forEach((bx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.19, 8), pal.parkerized);
    leg.rotation.x = Math.PI / 2;
    leg.position.set(bx, -0.034, -0.355);
    gunGroup.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.01, 0.022, 8), pal.polymer);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(bx, -0.034, -0.455);
    gunGroup.add(foot);
  });

  // 5. High-Power 3-12x Variable Scope (tube centered at EXACT Y = 0.088 -> adsOffset.y = -0.088)
  const scopeY = 0.088;
  // Scope mount rings
  [-0.005, -0.105].forEach((rz) => {
    const ringBase = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.024), pal.anodizedBlack);
    ringBase.position.set(0, 0.058, rz);
    gunGroup.add(ringBase);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.004, 8, 18), pal.anodizedBlack);
    ring.position.set(0, scopeY, rz);
    gunGroup.add(ring);
  });

  // Main 34mm scope tube + flared ocular + objective bells
  const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.24, 18), pal.anodizedBlack);
  mainTube.rotation.x = Math.PI / 2;
  mainTube.position.set(0, scopeY, -0.065);
  gunGroup.add(mainTube);

  const objBell = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.018, 0.085, 22), pal.anodizedBlack);
  objBell.rotation.x = Math.PI / 2;
  objBell.position.set(0, scopeY, -0.22);
  gunGroup.add(objBell);

  const ocularBell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.022, 0.065, 24, 1, true),
    pal.anodizedBlack,
  );
  ocularBell.rotation.x = Math.PI / 2;
  ocularBell.position.set(0, scopeY, 0.072);
  gunGroup.add(ocularBell);
  const ocularBezel = new THREE.Mesh(new THREE.TorusGeometry(0.0255, 0.0032, 8, 24), pal.parkerized);
  ocularBezel.position.set(0, scopeY, 0.104);
  gunGroup.add(ocularBezel);

  // Elevation, windage & left-side parallax focus turrets + magnification throw lever
  const elevTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.02, 14), pal.parkerized);
  elevTurret.position.set(0, scopeY + 0.023, -0.055);
  gunGroup.add(elevTurret);
  const windTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.02, 14), pal.parkerized);
  windTurret.rotation.z = Math.PI / 2;
  windTurret.position.set(0.023, scopeY, -0.055);
  gunGroup.add(windTurret);
  const parallaxKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.018, 12), pal.parkerized);
  parallaxKnob.rotation.z = Math.PI / 2;
  parallaxKnob.position.set(-0.023, scopeY, -0.055);
  gunGroup.add(parallaxKnob);
  const scopeThrowLeverGroup = new THREE.Group();
  scopeThrowLeverGroup.position.set(0, scopeY, 0.036);
  const magRing = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0032, 8, 20), pal.parkerized);
  scopeThrowLeverGroup.add(magRing);
  const throwLever = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.017, 0.006), pal.brushedChrome);
  throwLever.position.set(-0.019, 0.018, 0);
  throwLever.rotation.z = 0.65;
  scopeThrowLeverGroup.add(throwLever);
  gunGroup.add(scopeThrowLeverGroup);

  // Hinged flip-open objective lens cap above front bell
  const capHinge = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.02, 8), pal.anodizedBlack);
  capHinge.rotation.z = Math.PI / 2;
  capHinge.position.set(0, scopeY + 0.031, -0.258);
  const capLid = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.005, 20), pal.polymer);
  capLid.position.set(0, scopeY + 0.06, -0.256);
  capLid.rotation.x = 0.14;
  gunGroup.add(capHinge, capLid);

  addPinRow(gunGroup, [[0, 0.058, -0.005], [0, 0.058, -0.105]], 0.0028, 0.032, pal.brushedChrome, 'x');

  // Live Magnified PIP Optical Ocular Lens facing the camera (+Z)
  let scopeLensMat: THREE.ShaderMaterial | undefined;
  if (scopeRenderTex) {
    scopeLensMat = createScopeLensShader(scopeRenderTex);
    const lensMesh = new THREE.Mesh(new THREE.CircleGeometry(0.0235, 28), scopeLensMat);
    lensMesh.position.set(0, scopeY, 0.098);
    gunGroup.add(lensMesh);
  }

  // 6. Detachable 5-Round Steel Box Magazine with Visible .338 Brass Round
  const magRestPos = new THREE.Vector3(0, -0.044, -0.04);
  const magGroup = new THREE.Group();
  magGroup.position.copy(magRestPos);
  const magBox = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.068, 0.088), pal.parkerized);
  magBox.position.y = -0.022;
  magGroup.add(magBox);
  const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.008, 0.094), pal.anodizedBlack);
  magFloor.position.y = -0.058;
  magGroup.add(magFloor);
  const topRound = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.006, 0.068, 8), pal.brass);
  topRound.rotation.x = Math.PI / 2;
  topRound.position.set(0, 0.014, 0);
  magGroup.add(topRound);
  gunGroup.add(magGroup);

  // 7. Articulated Gloved Hands (negative curls close into palm; palms face grip & forend)
  const rightHandBuild = buildTacticalHand('right', pal, [
    { basePos: [-0.032, 0.006, 0.008], baseRot: [-0.14, -0.58, -0.18], lengths: [0.03, 0.026], radii: [0.011, 0.0095], curls: [-0.32, -0.44], glovedSegments: 1 },
    { basePos: [-0.024, 0.002, -0.042], baseRot: [0.1, 0.06, 0.0], lengths: [0.036, 0.026, 0.022], radii: [0.009, 0.0082, 0.0072], curls: [-0.26, -0.44, -0.34], glovedSegments: 1 },
    { basePos: [-0.008, 0.002, -0.045], baseRot: [0.0, 0.0, 0.0], lengths: [0.038, 0.028, 0.022], radii: [0.0094, 0.0086, 0.0076], curls: [-0.66, -1.04, -0.78], glovedSegments: 1 },
    { basePos: [0.009, 0.001, -0.044], baseRot: [0.0, -0.05, 0.0], lengths: [0.035, 0.026, 0.021], radii: [0.0088, 0.008, 0.0072], curls: [-0.7, -1.08, -0.82], glovedSegments: 1 },
    { basePos: [0.025, 0.0, -0.04], baseRot: [0.0, -0.1, 0.0], lengths: [0.029, 0.022, 0.018], radii: [0.0078, 0.0072, 0.0064], curls: [-0.74, -1.1, -0.84], glovedSegments: 1 },
  ]);
  const rightArmRestPos = new THREE.Vector3(0.031, -0.072, 0.154);
  const rightArmRestRot = new THREE.Euler(0.2, 0.16, -1.48);
  const rightArmGroup = rightHandBuild.group;
  rightArmGroup.position.copy(rightArmRestPos);
  rightArmGroup.rotation.copy(rightArmRestRot);
  gunGroup.add(rightArmGroup);

  const leftArmRestPos = new THREE.Vector3(-0.016, -0.048, -0.205);
  const leftArmRestRot = new THREE.Euler(0.16, -0.26, 2.58);
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.copy(leftArmRestPos);
  leftArmGroup.rotation.copy(leftArmRestRot);
  const leftHandBuild = buildTacticalHand('left', pal, [
    { basePos: [0.032, 0.004, 0.008], baseRot: [-0.08, 0.42, 0.14], lengths: [0.032, 0.026], radii: [0.011, 0.0095], curls: [-0.22, -0.28], glovedSegments: 1 },
    { basePos: [0.024, 0.002, -0.042], baseRot: [0.0, 0.04, 0.0], lengths: [0.036, 0.027, 0.022], radii: [0.009, 0.0082, 0.0072], curls: [-0.6, -0.9, -0.64], glovedSegments: 1 },
    { basePos: [0.008, 0.002, -0.045], baseRot: [0.0, 0.0, 0.0], lengths: [0.038, 0.029, 0.023], radii: [0.0095, 0.0086, 0.0076], curls: [-0.64, -0.94, -0.68], glovedSegments: 1 },
    { basePos: [-0.009, 0.001, -0.044], baseRot: [0.0, -0.05, 0.0], lengths: [0.035, 0.027, 0.021], radii: [0.0088, 0.008, 0.0072], curls: [-0.68, -0.96, -0.7], glovedSegments: 1 },
    { basePos: [-0.025, 0.0, -0.04], baseRot: [0.0, -0.1, 0.0], lengths: [0.029, 0.022, 0.018], radii: [0.0078, 0.0072, 0.0064], curls: [-0.72, -1.0, -0.74], glovedSegments: 1 },
  ]);
  leftArmGroup.add(leftHandBuild.group);
  gunGroup.add(leftArmGroup);

  const muzzlePoint = new THREE.Vector3(0, 0.024, -0.815);
  const muzzleFlash = createLayeredMuzzleFlash(1.45, false);
  muzzleFlash.position.copy(muzzlePoint);
  root.add(muzzleFlash);

  const hipOffset = new THREE.Vector3(0.215, -0.19, -0.37);
  // Scope ocular lens is at (0, 0.088, 0.098): placing root at Z = -0.175 brings eye very close to ocular lens (~7.7cm)
  const adsOffset = new THREE.Vector3(0, -scopeY, -0.155);
  const ejectPort = new THREE.Vector3(0.052, 0.024, -0.01);

  root.position.copy(hipOffset);

  return {
    root,
    gunGroup,
    muzzleFlash,
    muzzlePoint,
    bolt: boltGroup,
    boltRestZ,
    boltRotateGroup,
    trigger: triggerPivot,
    triggerRestRotX: 0.24,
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
    scopeLensMat,
    scopeThrowLever: scopeThrowLeverGroup,
    ejectPort,
    adsOffset,
    hipOffset,
    isHeroRig: true,
  };
}
