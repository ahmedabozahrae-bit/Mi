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

export function createM4A1HeroViewModel(vsPbr: VerticalSlicePbrLibrary): HeroWeaponRig {
  const root = new THREE.Group();
  const pal = createWeaponPalette(vsPbr);

  const gunGroup = new THREE.Group();
  root.add(gunGroup);

  // 1. Forged Lower Receiver (anodized black with beveled magwell)
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(0.115, -0.025);
  lowerShape.lineTo(-0.04, -0.025);
  lowerShape.lineTo(-0.055, -0.058);
  lowerShape.lineTo(-0.128, -0.058);
  lowerShape.lineTo(-0.128, 0.012);
  lowerShape.lineTo(0.115, 0.012);
  lowerShape.closePath();
  const lowerRecv = new THREE.Mesh(makeExtrude(lowerShape, 0.032, 0.0024, 0.0024), pal.anodizedBlack);
  lowerRecv.rotation.y = Math.PI / 2;
  gunGroup.add(lowerRecv);

  // Upper receiver + beveled top bridge + full-length Picatinny rail
  const upperShape = new THREE.Shape();
  upperShape.moveTo(0.118, 0.011);
  upperShape.lineTo(-0.132, 0.011);
  upperShape.lineTo(-0.132, 0.046);
  upperShape.lineTo(0.118, 0.046);
  upperShape.closePath();
  const upperRecv = new THREE.Mesh(makeExtrude(upperShape, 0.034, 0.0026, 0.0026), pal.anodizedBlack);
  upperRecv.rotation.y = Math.PI / 2;
  gunGroup.add(upperRecv);

  // Top receiver + handguard monolithic Picatinny rail
  addPicatinnyRail(gunGroup, 0.105, 36, 0.051, pal.parkerized, 0.021, 0.011);

  // Brass deflector + forward assist plunger + ejection port dust cover hinge on right side
  const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.024, 0.024), pal.anodizedBlack);
  deflector.position.set(0.022, 0.024, 0.028);
  deflector.rotation.y = -0.35;
  gunGroup.add(deflector);
  const fwdAssist = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.026, 10), pal.bluedSteel);
  fwdAssist.rotation.x = Math.PI / 2;
  fwdAssist.rotation.z = -0.18;
  fwdAssist.position.set(0.022, 0.019, 0.068);
  gunGroup.add(fwdAssist);
  const fwdCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0074, 0.0074, 0.006, 10), pal.brushedChrome);
  fwdCap.rotation.x = Math.PI / 2;
  fwdCap.position.set(0.024, 0.019, 0.081);
  gunGroup.add(fwdCap);
  // Flared reinforced lower magwell lip & side strengthening ribs
  const magwellLip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 0.08), pal.anodizedBlack);
  magwellLip.position.set(0, -0.056, -0.09);
  gunGroup.add(magwellLip);
  [-0.0195, 0.0195].forEach((rx) => {
    const mwRib = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.042, 0.01), pal.parkerized);
    mwRib.position.set(rx, -0.024, -0.058);
    gunGroup.add(mwRib);
  });
  // Left-side articulated bolt catch paddle & right-side magazine release button
  const boltCatchPivot = new THREE.Group();
  boltCatchPivot.position.set(-0.02, -0.01, -0.036);
  const boltCatchMesh = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 0.012), pal.brushedChrome);
  boltCatchMesh.position.set(0, 0.01, 0);
  boltCatchPivot.add(boltCatchMesh);
  gunGroup.add(boltCatchPivot);
  const magRel = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.009, 0.016), pal.parkerized);
  magRel.position.set(0.02, -0.018, -0.055);
  gunGroup.add(magRel);
  // Hinged dust-cover flap pivoted along ejection port bottom rod
  const dustCoverPivot = new THREE.Group();
  dustCoverPivot.position.set(0.02, 0.014, -0.024);
  const dustCoverRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.096, 8), pal.bluedSteel);
  dustCoverRod.rotation.x = Math.PI / 2;
  dustCoverPivot.add(dustCoverRod);
  const portCover = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.018, 0.086), pal.parkerized);
  portCover.position.set(0.002, -0.009, 0);
  dustCoverPivot.add(portCover);
  dustCoverPivot.rotation.z = 0.52;
  gunGroup.add(dustCoverPivot);

  // Takedown pins + hammer/trigger pins
  addPinRow(
    gunGroup,
    [
      [0, 0.004, 0.102],
      [0, 0.004, -0.112],
      [0, -0.012, 0.026],
      [0, -0.012, 0.052],
    ],
    0.0028,
    0.04,
    pal.brushedChrome,
    'x',
  );

  // 2. Reciprocating Chrome Bolt Carrier Group inside Ejection Port
  const boltRestZ = -0.025;
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0.014, 0.027, boltRestZ);
  const boltCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.082), pal.brushedChrome);
  boltGroup.add(boltCarrier);
  const gasKey = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.03), pal.parkerized);
  gasKey.position.set(-0.002, 0.009, -0.014);
  boltGroup.add(gasKey);
  gunGroup.add(boltGroup);

  // Independent T-Charging Handle (stays forward on fire; pulls back on manual reload!)
  const chargingHandleRestZ = 0.116;
  const chargingHandleGroup = new THREE.Group();
  chargingHandleGroup.position.set(0, 0.041, chargingHandleRestZ);
  const chStem = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.005, 0.08), pal.anodizedBlack);
  chStem.position.set(0, 0, -0.038);
  chargingHandleGroup.add(chStem);
  const chWings = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.018), pal.anodizedBlack);
  chWings.position.set(0, 0.001, 0.005);
  chargingHandleGroup.add(chWings);
  const chLatch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.009, 0.012), pal.brushedChrome);
  chLatch.position.set(-0.017, 0.001, 0.002);
  chargingHandleGroup.add(chLatch);
  gunGroup.add(chargingHandleGroup);

  // Fire selector switch (left side thumb-accessible: auto / burst / semi)
  const selectorGroup = new THREE.Group();
  selectorGroup.position.set(-0.02, -0.008, 0.072);
  const selDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.005, 10), pal.parkerized);
  selDisc.rotation.z = Math.PI / 2;
  selectorGroup.add(selDisc);
  const selArm = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.006, 0.018), pal.anodizedTan);
  selArm.position.set(-0.002, 0, -0.009);
  selectorGroup.add(selArm);
  selectorGroup.rotation.x = 0.0; // auto
  gunGroup.add(selectorGroup);

  // Trigger guard & pivoted curved trigger
  const tgBar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.064), pal.anodizedBlack);
  tgBar.position.set(0, -0.044, 0.018);
  gunGroup.add(tgBar);
  const triggerPivot = new THREE.Group();
  triggerPivot.position.set(0, -0.022, 0.036);
  triggerPivot.rotation.x = 0.28;
  const trigMesh = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.022, 0.006), pal.brushedChrome);
  trigMesh.position.set(0, -0.011, 0.002);
  triggerPivot.add(trigMesh);
  gunGroup.add(triggerPivot);

  // 3. Textured Polymer Pistol Grip & Collapsible SOPMOD Buffer Stock
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-0.018, 0);
  gripShape.lineTo(0.02, 0);
  gripShape.lineTo(0.056, -0.102);
  gripShape.lineTo(0.012, -0.11);
  gripShape.quadraticCurveTo(-0.005, -0.052, -0.018, 0);
  const grip = new THREE.Mesh(makeExtrude(gripShape, 0.028, 0.004, 0.004, 8), pal.polymer);
  grip.rotation.y = Math.PI / 2;
  grip.position.set(0, -0.022, 0.095);
  gunGroup.add(grip);

  // Buffer tube + notched castle nut + QD endplate + tan SOPMOD stock
  const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 14), pal.anodizedBlack);
  bufferTube.rotation.x = Math.PI / 2;
  bufferTube.position.set(0, 0.02, 0.215);
  gunGroup.add(bufferTube);
  const castleNut = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.016, 8), pal.parkerized);
  castleNut.rotation.x = Math.PI / 2;
  castleNut.position.set(0, 0.02, 0.13);
  gunGroup.add(castleNut);
  const endPlate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.046, 0.008), pal.bluedSteel);
  endPlate.position.set(0, 0.016, 0.12);
  gunGroup.add(endPlate);

  const stockShape = new THREE.Shape();
  stockShape.moveTo(0, 0.016);
  stockShape.lineTo(0, -0.02);
  stockShape.lineTo(0.19, -0.072);
  stockShape.lineTo(0.195, 0.012);
  stockShape.closePath();
  const stockBody = new THREE.Mesh(makeExtrude(stockShape, 0.038, 0.004, 0.004, 8), pal.anodizedTan);
  stockBody.rotation.y = -Math.PI / 2;
  stockBody.position.set(0, 0.016, 0.175);
  gunGroup.add(stockBody);
  const stockPad = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.094, 0.014), pal.polymer);
  stockPad.position.set(0, -0.015, 0.372);
  gunGroup.add(stockPad);

  // 4. M-LOK Free-Float Handguard + Angled Foregrip + Steel Barrel & Birdcage Flash Hider
  const hgShape = new THREE.Shape();
  hgShape.moveTo(-0.021, -0.024);
  hgShape.lineTo(0.021, -0.024);
  hgShape.lineTo(0.024, 0.012);
  hgShape.lineTo(0.016, 0.038);
  hgShape.lineTo(-0.016, 0.038);
  hgShape.lineTo(-0.024, 0.012);
  hgShape.closePath();
  const handguard = new THREE.Mesh(makeExtrude(hgShape, 0.245, 0.0022, 0.0022, 6), pal.anodizedTan);
  handguard.position.set(0, 0.01, -0.258);
  gunGroup.add(handguard);

  // M-LOK cooling slots on flanks
  for (let i = 0; i < 4; i++) {
    [-0.0245, 0.0245].forEach((sx) => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.008, 0.032), pal.boreBlack);
      vent.position.set(sx, 0.014, -0.18 - i * 0.048);
      gunGroup.add(vent);
    });
  }

  // Angled Polymer Foregrip
  const afgShape = new THREE.Shape();
  afgShape.moveTo(0.055, 0);
  afgShape.lineTo(-0.06, 0);
  afgShape.lineTo(-0.045, -0.036);
  afgShape.lineTo(0.028, -0.022);
  afgShape.closePath();
  const afg = new THREE.Mesh(makeExtrude(afgShape, 0.028, 0.003, 0.003), pal.polymer);
  afg.rotation.y = Math.PI / 2;
  afg.position.set(0, -0.016, -0.275);
  gunGroup.add(afg);

  // Handguard barrel-nut collar + flanking M-LOK rail panels + internal stainless gas tube
  const barrelNut = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.032, 12), pal.parkerized);
  barrelNut.rotation.x = Math.PI / 2;
  barrelNut.position.set(0, 0.016, -0.14);
  gunGroup.add(barrelNut);
  [-0.026, 0.026].forEach((sx) => {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.014, 0.095), pal.parkerized);
    sideRail.position.set(sx, 0.014, -0.255);
    gunGroup.add(sideRail);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.012, 0.056), pal.polymer);
    panel.position.set(sx, 0.014, -0.19);
    gunGroup.add(panel);
  });
  const innerGasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.3, 8), pal.brushedChrome);
  innerGasTube.rotation.x = Math.PI / 2;
  innerGasTube.position.set(0, 0.034, -0.28);
  gunGroup.add(innerGasTube);

  // Fluted barrel + low-profile gas block + crush washer + slotted A2 birdcage flash hider
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.0122, 0.36, 14), pal.bluedSteel);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.016, -0.44);
  gunGroup.add(barrel);
  const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.036, 0.032), pal.parkerized);
  gasBlock.position.set(0, 0.018, -0.42);
  gunGroup.add(gasBlock);
  const crushWasher = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0115, 0.008, 12), pal.brushedChrome);
  crushWasher.rotation.x = Math.PI / 2;
  crushWasher.position.set(0, 0.016, -0.614);
  gunGroup.add(crushWasher);
  const flashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.0115, 0.052, 14), pal.parkerized);
  flashHider.rotation.x = Math.PI / 2;
  flashHider.position.set(0, 0.016, -0.638);
  gunGroup.add(flashHider);
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.004, 0.028), pal.boreBlack);
    slot.position.set(Math.cos(a) * 0.011, 0.016 + Math.sin(a) * 0.011, -0.642);
    slot.rotation.z = a;
    gunGroup.add(slot);
  }
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.0058, 10), pal.boreBlack);
  bore.position.set(0, 0.016, -0.665);
  bore.rotation.y = Math.PI;
  gunGroup.add(bore);

  // Folded backup iron front sight post
  const fbuis = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.01, 0.032), pal.anodizedBlack);
  fbuis.position.set(0, 0.056, -0.365);
  gunGroup.add(fbuis);

  // SOPMOD AN/PEQ-15 Tactical Laser / IR Illuminator box on forward rail (side-mounted below optic sightline)
  const peqBody = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.068), pal.anodizedTan);
  peqBody.position.set(0.03, 0.026, -0.31);
  gunGroup.add(peqBody);
  const peqCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 10), pal.anodizedBlack);
  peqCap.rotation.x = Math.PI / 2;
  peqCap.position.set(0.034, 0.028, -0.346);
  gunGroup.add(peqCap);
  const peqLens = new THREE.Mesh(new THREE.CircleGeometry(0.0034, 8), pal.tritiumGreen);
  peqLens.position.set(0.034, 0.028, -0.3525);
  peqLens.rotation.y = Math.PI;
  gunGroup.add(peqLens);
  const peqDial = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 8), pal.parkerized);
  peqDial.position.set(0.028, 0.039, -0.295);
  gunGroup.add(peqDial);

  // 5. EOTech-Style Hooded Holographic Optic (lens center EXACT Y = 0.088 -> adsOffset.y = -0.088)
  const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.013, 0.086), pal.anodizedBlack);
  opticBase.position.set(0, 0.059, -0.028);
  gunGroup.add(opticBase);
  [-0.019, 0.019].forEach((hx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.042, 0.058), pal.anodizedBlack);
    wall.position.set(hx, 0.086, -0.028);
    gunGroup.add(wall);
  });
  const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.006, 0.06), pal.anodizedBlack);
  hoodTop.position.set(0, 0.107, -0.028);
  gunGroup.add(hoodTop);
  // EOTech windage/elevation adjuster caps, cross-bolts & forward battery compartment
  const batteryBox = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.022, 0.038), pal.parkerized);
  batteryBox.position.set(0, 0.072, -0.074);
  gunGroup.add(batteryBox);
  addPinRow(
    gunGroup,
    [
      [0, 0.062, -0.012],
      [0, 0.062, -0.044],
      [0, 0.094, -0.028],
    ],
    0.0028,
    0.046,
    pal.brushedChrome,
    'x',
  );

  // Parallax-free holographic reticle glass centered at (0, 0.088, -0.032)
  const opticShaderMat = createOpticReticleShader('holo');
  const holoGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.032), opticShaderMat);
  holoGlass.position.set(0, 0.088, -0.032);
  gunGroup.add(holoGlass);

  // 6. Windowed Polymer 30-Round PMAG with visible stacked brass rounds
  const magRestPos = new THREE.Vector3(0, -0.044, -0.088);
  const magGroup = new THREE.Group();
  magGroup.position.copy(magRestPos);
  const magShape = new THREE.Shape();
  magShape.moveTo(-0.029, 0.02);
  magShape.lineTo(0.029, 0.02);
  magShape.quadraticCurveTo(0.024, -0.065, 0.008, -0.145);
  magShape.lineTo(-0.048, -0.14);
  magShape.quadraticCurveTo(-0.034, -0.06, -0.029, 0.02);
  const magBody = new THREE.Mesh(makeExtrude(magShape, 0.022, 0.0022, 0.0022, 10), pal.polymer);
  magBody.rotation.y = Math.PI / 2;
  magGroup.add(magBody);

  // Translucent amber-brass mag window ribs showing live rounds inside
  [-0.013, 0.013].forEach((wx) => {
    for (let r = 0; r < 3; r++) {
      const roundBar = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.007, 0.028), pal.brass);
      roundBar.position.set(wx, -0.045 - r * 0.022, -0.004 - r * 0.003);
      magGroup.add(roundBar);
    }
  });
  const topRound = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0048, 0.045, 8), pal.brass);
  topRound.rotation.x = Math.PI / 2;
  topRound.position.set(0, 0.02, 0);
  magGroup.add(topRound);
  gunGroup.add(magGroup);

  // 7. Articulated Gloved Right & Left Hands (negative curls close into palm; palms face weapon)
  const rightHandBuild = buildTacticalHand('right', pal, [
    { basePos: [-0.032, 0.006, 0.008], baseRot: [-0.14, -0.58, -0.18], lengths: [0.03, 0.026], radii: [0.011, 0.0095], curls: [-0.32, -0.44], glovedSegments: 1 },
    { basePos: [-0.024, 0.002, -0.042], baseRot: [0.1, 0.06, 0.0], lengths: [0.036, 0.026, 0.022], radii: [0.009, 0.0082, 0.0072], curls: [-0.26, -0.44, -0.34], glovedSegments: 1 },
    { basePos: [-0.008, 0.002, -0.045], baseRot: [0.0, 0.0, 0.0], lengths: [0.038, 0.028, 0.022], radii: [0.0094, 0.0086, 0.0076], curls: [-0.66, -1.04, -0.78], glovedSegments: 1 },
    { basePos: [0.009, 0.001, -0.044], baseRot: [0.0, -0.05, 0.0], lengths: [0.035, 0.026, 0.021], radii: [0.0088, 0.008, 0.0072], curls: [-0.7, -1.08, -0.82], glovedSegments: 1 },
    { basePos: [0.025, 0.0, -0.04], baseRot: [0.0, -0.1, 0.0], lengths: [0.029, 0.022, 0.018], radii: [0.0078, 0.0072, 0.0064], curls: [-0.74, -1.1, -0.84], glovedSegments: 1 },
  ]);
  const rightArmRestPos = new THREE.Vector3(0.03, -0.066, 0.13);
  const rightArmRestRot = new THREE.Euler(0.22, 0.16, -1.48);
  const rightArmGroup = rightHandBuild.group;
  rightArmGroup.position.copy(rightArmRestPos);
  rightArmGroup.rotation.copy(rightArmRestRot);
  gunGroup.add(rightArmGroup);

  const leftArmRestPos = new THREE.Vector3(-0.016, -0.054, -0.258);
  const leftArmRestRot = new THREE.Euler(0.16, -0.26, 2.58);
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.copy(leftArmRestPos);
  leftArmGroup.rotation.copy(leftArmRestRot);
  const leftHandBuild = buildTacticalHand('left', pal, [
    { basePos: [0.032, 0.004, 0.008], baseRot: [-0.08, 0.42, 0.14], lengths: [0.032, 0.026], radii: [0.011, 0.0095], curls: [-0.2, -0.26], glovedSegments: 1 },
    { basePos: [0.024, 0.002, -0.042], baseRot: [0.0, 0.04, 0.0], lengths: [0.036, 0.027, 0.022], radii: [0.009, 0.0082, 0.0072], curls: [-0.58, -0.86, -0.62], glovedSegments: 1 },
    { basePos: [0.008, 0.002, -0.045], baseRot: [0.0, 0.0, 0.0], lengths: [0.038, 0.029, 0.023], radii: [0.0095, 0.0086, 0.0076], curls: [-0.64, -0.92, -0.66], glovedSegments: 1 },
    { basePos: [-0.009, 0.001, -0.044], baseRot: [0.0, -0.05, 0.0], lengths: [0.035, 0.027, 0.021], radii: [0.0088, 0.008, 0.0072], curls: [-0.68, -0.96, -0.7], glovedSegments: 1 },
    { basePos: [-0.025, 0.0, -0.04], baseRot: [0.0, -0.1, 0.0], lengths: [0.029, 0.022, 0.018], radii: [0.0078, 0.0072, 0.0064], curls: [-0.72, -1.0, -0.74], glovedSegments: 1 },
  ]);
  leftArmGroup.add(leftHandBuild.group);
  gunGroup.add(leftArmGroup);

  const muzzlePoint = new THREE.Vector3(0, 0.016, -0.68);
  const muzzleFlash = createLayeredMuzzleFlash(0.95, false);
  muzzleFlash.position.copy(muzzlePoint);
  root.add(muzzleFlash);

  const hipOffset = new THREE.Vector3(0.205, -0.185, -0.38);
  // Holo reticle sits at Y = 0.088 -> adsOffset.y = -0.088 centers reticle perfectly on screen!
  const adsOffset = new THREE.Vector3(0, -0.088, -0.21);
  const ejectPort = new THREE.Vector3(0.045, 0.028, -0.02);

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
    dustCover: dustCoverPivot,
    dustCoverRestRotZ: 0.52,
    boltCatch: boltCatchPivot,
    boltCatchRestRotX: 0,
    trigger: triggerPivot,
    triggerRestRotX: 0.28,
    selector: selectorGroup,
    selectorAngles: { auto: 0.0, burst: 0.45, semi: 0.85 },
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
