import * as THREE from 'three';
import type { VerticalSlicePbrLibrary } from './pbrTextures';
import {
  addPinRow,
  buildTacticalHand,
  createLayeredMuzzleFlash,
  createWeaponPalette,
  makeExtrude,
  type HeroWeaponRig,
} from './weaponToolkit';

export type { HeroWeaponRig } from './weaponToolkit';

export function createAkmHeroViewModel(vsPbr: VerticalSlicePbrLibrary): HeroWeaponRig {
  const root = new THREE.Group();
  const pal = createWeaponPalette(vsPbr);

  const gunGroup = new THREE.Group();
  root.add(gunGroup);

  // 1. Stamped Steel Receiver (beveled extruded side profile)
  const recvShape = new THREE.Shape();
  recvShape.moveTo(0.14, -0.026);
  recvShape.lineTo(-0.155, -0.026);
  recvShape.lineTo(-0.155, 0.022);
  recvShape.lineTo(0.14, 0.022);
  recvShape.closePath();
  const recvMesh = new THREE.Mesh(makeExtrude(recvShape, 0.036, 0.0028, 0.0028), pal.parkerized);
  recvMesh.rotation.y = Math.PI / 2;
  recvMesh.position.set(0, 0, -0.01);
  gunGroup.add(recvMesh);

  // Curved stamped dust cover with signature AKM ribs
  const coverShape = new THREE.Shape();
  coverShape.absarc(0, 0, 0.021, 0, Math.PI, false);
  coverShape.closePath();
  const dustCover = new THREE.Mesh(makeExtrude(coverShape, 0.245, 0.0018, 0.0018, 12), pal.bluedSteel);
  dustCover.position.set(0, 0.02, 0.012);
  dustCover.scale.set(0.95, 1.15, 1);
  gunGroup.add(dustCover);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.004, 0.008), pal.bluedSteel);
    rib.position.set(0, 0.044, 0.07 - i * 0.034);
    gunGroup.add(rib);
  }
  const dcBtn = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), pal.brushedChrome);
  dcBtn.position.set(0, 0.028, 0.136);
  gunGroup.add(dcBtn);

  // Magazine well dimples & stamped receiver rivets + axis pins
  [-0.0215, 0.0215].forEach((rx) => {
    const dimple = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.016, 0.032), pal.bluedSteel);
    dimple.position.set(rx, -0.008, -0.072);
    gunGroup.add(dimple);
  });
  addPinRow(
    gunGroup,
    [
      [0, 0.01, -0.14],
      [0, -0.008, -0.125],
      [0, 0.01, -0.11],
      [0, -0.012, 0.02],
      [0, -0.012, 0.055],
      [0, 0.008, 0.115],
      [0, -0.012, 0.115],
    ],
    0.0024,
    0.043,
    pal.brushedChrome,
    'x',
  );

  // Side optic dovetail mount rail (left side) + mounting rivets & clamping lever
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.018, 0.105), pal.bluedSteel);
  rail.position.set(-0.0235, 0.002, 0.035);
  gunGroup.add(rail);
  addPinRow(
    gunGroup,
    [
      [-0.027, 0.002, 0.07],
      [-0.027, 0.002, 0.035],
      [-0.027, 0.002, 0.0],
    ],
    0.0026,
    0.006,
    pal.brushedChrome,
    'x',
  );
  // Heavy stamped steel front & rear trunnion reinforcement plates
  [-0.0205, 0.0205].forEach((tx) => {
    const trunnion = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.044, 0.052), pal.bluedSteel);
    trunnion.position.set(tx, -0.001, -0.132);
    gunGroup.add(trunnion);
    const rearGusset = new THREE.Mesh(new THREE.BoxGeometry(0.0038, 0.04, 0.034), pal.bluedSteel);
    rearGusset.position.set(tx, -0.002, 0.114);
    gunGroup.add(rearGusset);
  });
  // Recessed ejection port steel lip framing bolt carrier
  const portLipTop = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.004, 0.095), pal.parkerized);
  portLipTop.position.set(0.021, 0.031, -0.025);
  const portLipBot = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.004, 0.095), pal.parkerized);
  portLipBot.position.set(0.021, 0.007, -0.025);
  gunGroup.add(portLipTop, portLipBot);
  // Heavy ribbed steel magwell collar beneath receiver
  const magCollar = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.011, 0.072), pal.parkerized);
  magCollar.position.set(0, -0.027, -0.072);
  gunGroup.add(magCollar);

  // Iconic stamped fire selector lever pivoted at rear-right
  const selectorGroup = new THREE.Group();
  selectorGroup.position.set(0.023, -0.003, 0.07);
  const selPivot = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 10), pal.brushedChrome);
  selPivot.rotation.z = Math.PI / 2;
  selectorGroup.add(selPivot);
  const selBar = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.012, 0.092), pal.bluedSteel);
  selBar.position.set(0.001, 0, -0.044);
  selectorGroup.add(selBar);
  const selTab = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.007, 0.014), pal.bluedSteel);
  selTab.position.set(0.004, 0.002, -0.086);
  selectorGroup.add(selTab);
  selectorGroup.rotation.x = 0.22; // auto detent
  gunGroup.add(selectorGroup);

  // 2. Reciprocating Bolt Carrier & Curved Charging Handle
  const boltRestZ = -0.025;
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0.019, 0.019, boltRestZ);
  const boltFace = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.018, 0.088), pal.brushedChrome);
  boltGroup.add(boltFace);
  const handleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.005, 0.026, 8), pal.brushedChrome);
  handleStem.rotation.z = Math.PI / 2;
  handleStem.position.set(0.016, 0.001, -0.024);
  boltGroup.add(handleStem);
  const handleKnob = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 8, 6), pal.brushedChrome);
  handleKnob.scale.set(1.2, 0.85, 0.9);
  handleKnob.position.set(0.028, 0.004, -0.024);
  boltGroup.add(handleKnob);
  const handleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.0064, 0.0064, 0.005, 10), pal.parkerized);
  handleCollar.rotation.z = Math.PI / 2;
  handleCollar.position.set(0.011, 0.001, -0.024);
  boltGroup.add(handleCollar);
  const boltFlute = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.006, 0.06), pal.parkerized);
  boltFlute.position.set(0.006, 0.001, 0.004);
  boltGroup.add(boltFlute);
  gunGroup.add(boltGroup);

  // 3. Rear Sight Block & Tangent Leaf (notch exact center Y = 0.062)
  const rsb = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.068), pal.parkerized);
  rsb.position.set(0, 0.032, -0.155);
  gunGroup.add(rsb);
  const rsLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.007, 0.058), pal.bluedSteel);
  rsLeaf.position.set(0, 0.049, -0.146);
  gunGroup.add(rsLeaf);
  const rsNotchL = new THREE.Mesh(new THREE.BoxGeometry(0.0065, 0.012, 0.008), pal.bluedSteel);
  rsNotchL.position.set(-0.0065, 0.058, -0.118);
  const rsNotchR = rsNotchL.clone();
  rsNotchR.position.x = 0.0065;
  gunGroup.add(rsNotchL, rsNotchR);
  // Subtle tritium rear dots flanking notch
  [-0.0065, 0.0065].forEach((dx) => {
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0022, 0.002), pal.tritiumWhite);
    dot.position.set(dx, 0.061, -0.1135);
    gunGroup.add(dot);
  });

  // 4. Trigger Guard, Magazine Latch & Pivoted Curved Trigger
  const tgShape = new THREE.Shape();
  tgShape.moveTo(0.055, 0);
  tgShape.lineTo(0.055, -0.03);
  tgShape.lineTo(-0.02, -0.03);
  tgShape.lineTo(-0.035, 0);
  tgShape.lineTo(-0.028, 0);
  tgShape.lineTo(-0.016, -0.024);
  tgShape.lineTo(0.048, -0.024);
  tgShape.lineTo(0.048, 0);
  tgShape.closePath();
  const tg = new THREE.Mesh(makeExtrude(tgShape, 0.014, 0.001, 0.001), pal.bluedSteel);
  tg.rotation.y = Math.PI / 2;
  tg.position.set(0, -0.025, 0.02);
  gunGroup.add(tg);

  const triggerPivot = new THREE.Group();
  triggerPivot.position.set(0, -0.025, 0.034);
  triggerPivot.rotation.x = 0.25;
  const triggerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.022, 0.0065), pal.brushedChrome);
  triggerBlade.position.set(0, -0.011, 0.002);
  triggerPivot.add(triggerBlade);
  gunGroup.add(triggerPivot);

  const magLatchPivot = new THREE.Group();
  magLatchPivot.position.set(0, -0.026, -0.016);
  magLatchPivot.rotation.x = -0.25;
  const magLatchBlade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.008), pal.bluedSteel);
  magLatchBlade.position.set(0, -0.011, 0);
  magLatchPivot.add(magLatchBlade);
  gunGroup.add(magLatchPivot);

  // 5. Ergonomic Varnished Wood Pistol Grip
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-0.018, 0);
  gripShape.lineTo(0.022, 0);
  gripShape.lineTo(0.058, -0.105);
  gripShape.lineTo(0.012, -0.114);
  gripShape.quadraticCurveTo(-0.006, -0.055, -0.018, 0);
  const grip = new THREE.Mesh(makeExtrude(gripShape, 0.028, 0.004, 0.004, 8), pal.wood);
  grip.rotation.y = Math.PI / 2;
  grip.position.set(0, -0.022, 0.095);
  gunGroup.add(grip);

  // 6. Contoured Varnished Laminated Wood Buttstock + Steel Buttplate
  const stockShape = new THREE.Shape();
  stockShape.moveTo(0, 0.016);
  stockShape.lineTo(0, -0.024);
  stockShape.lineTo(0.26, -0.078);
  stockShape.lineTo(0.265, 0.008);
  stockShape.closePath();
  const stock = new THREE.Mesh(makeExtrude(stockShape, 0.032, 0.0045, 0.0045, 8), pal.wood);
  stock.rotation.y = -Math.PI / 2;
  stock.position.set(0, 0.001, 0.13);
  gunGroup.add(stock);
  const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.094, 0.014), pal.parkerized);
  buttPlate.position.set(0, -0.035, 0.398);
  gunGroup.add(buttPlate);
  // Buttplate grip ribs & rear sling swivel loop
  for (let r = 0; r < 5; r++) {
    const bRib = new THREE.Mesh(new THREE.BoxGeometry(0.039, 0.004, 0.004), pal.anodizedBlack);
    bRib.position.set(0, -0.008 - r * 0.014, 0.4055);
    gunGroup.add(bRib);
  }
  const rearSwivel = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0022, 6, 12), pal.bluedSteel);
  rearSwivel.rotation.y = Math.PI / 2;
  rearSwivel.position.set(-0.021, -0.032, 0.34);
  gunGroup.add(rearSwivel);
  // Steel receiver-to-stock tang & fastening screws
  const stockTang = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.006, 0.068), pal.bluedSteel);
  stockTang.position.set(0, 0.02, 0.16);
  gunGroup.add(stockTang);

  // 7. Lower & Upper Varnished Wood Handguards
  const lhgShape = new THREE.Shape();
  lhgShape.moveTo(0, 0.012);
  lhgShape.lineTo(-0.175, 0.012);
  lhgShape.lineTo(-0.175, -0.019);
  lhgShape.quadraticCurveTo(-0.09, -0.032, 0, -0.026);
  lhgShape.closePath();
  const lowerHg = new THREE.Mesh(makeExtrude(lhgShape, 0.036, 0.004, 0.004, 10), pal.wood);
  lowerHg.rotation.y = Math.PI / 2;
  lowerHg.position.set(0, 0.0, -0.175);
  gunGroup.add(lowerHg);

  const uhgGeo = new THREE.CylinderGeometry(0.0185, 0.02, 0.145, 14);
  uhgGeo.rotateX(Math.PI / 2);
  const upperHg = new THREE.Mesh(uhgGeo, pal.wood);
  upperHg.position.set(0, 0.034, -0.26);
  gunGroup.add(upperHg);

  const capFront = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.068, 0.016), pal.bluedSteel);
  capFront.position.set(0, 0.011, -0.352);
  gunGroup.add(capFront);
  const capRear = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.032, 0.014), pal.bluedSteel);
  capRear.position.set(0, 0.034, -0.19);
  gunGroup.add(capRear);
  [-0.023, 0.023].forEach((vx) => {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.008, 0.055), pal.boreBlack);
    slot.position.set(vx, 0.012, -0.265);
    gunGroup.add(slot);
  });

  // 8. Gas Tube, Angled Gas Block, Turned Barrel, Cleaning Rod & Slant Muzzle Brake
  const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.115, 12), pal.parkerized);
  gasTube.rotation.x = Math.PI / 2;
  gasTube.position.set(0, 0.036, -0.395);
  gunGroup.add(gasTube);

  const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.046, 0.032), pal.bluedSteel);
  gasBlock.position.set(0, 0.018, -0.455);
  gunGroup.add(gasBlock);
  // Gas tube cooling vent ports + handguard sling loop + barrel locking collar
  [-0.012, 0.012].forEach((gx) => {
    for (let v = 0; v < 3; v++) {
      const gVent = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.005, 0.014), pal.boreBlack);
      gVent.position.set(gx, 0.036, -0.37 - v * 0.024);
      gunGroup.add(gVent);
    }
  });
  const frontSwivel = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0022, 6, 12), pal.parkerized);
  frontSwivel.position.set(-0.025, 0.004, -0.352);
  gunGroup.add(frontSwivel);

  const barrelPts = [
    new THREE.Vector2(0.0135, 0),
    new THREE.Vector2(0.012, 0.09),
    new THREE.Vector2(0.0102, 0.24),
    new THREE.Vector2(0.0094, 0.36),
    new THREE.Vector2(0.009, 0.44),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 16);
  barrelGeo.rotateX(-Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, pal.bluedSteel);
  barrel.position.set(0, 0.012, -0.18);
  gunGroup.add(barrel);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.35, 8), pal.brushedChrome);
  rod.rotation.x = Math.PI / 2;
  rod.position.set(0, -0.006, -0.42);
  gunGroup.add(rod);

  // Heavy locking collar + slotted slant AKM muzzle brake
  const muzzleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.0122, 0.0122, 0.012, 14), pal.parkerized);
  muzzleCollar.rotation.x = Math.PI / 2;
  muzzleCollar.position.set(0, 0.012, -0.61);
  gunGroup.add(muzzleCollar);
  const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.0114, 0.0114, 0.048, 14), pal.bluedSteel);
  brake.rotation.x = Math.PI / 2;
  brake.position.set(0, 0.012, -0.635);
  gunGroup.add(brake);
  [-0.011, 0.011].forEach((bx) => {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.008, 0.018), pal.boreBlack);
    slot.position.set(bx, 0.012, -0.642);
    gunGroup.add(slot);
  });
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.0062, 10), pal.boreBlack);
  bore.position.set(0, 0.012, -0.66);
  bore.rotation.y = Math.PI;
  gunGroup.add(bore);

  // 9. Front Sight Tower with protective hood ears & center brass post aligned at Y = 0.062
  const fst = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.046, 0.024), pal.parkerized);
  fst.position.set(0, 0.028, -0.578);
  gunGroup.add(fst);
  [-0.0085, 0.0085].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.024, 0.018), pal.bluedSteel);
    ear.position.set(ex, 0.059, -0.578);
    gunGroup.add(ear);
  });
  const frontPost = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0018, 0.016, 6), pal.brass);
  frontPost.position.set(0, 0.054, -0.578);
  gunGroup.add(frontPost);
  const frontDot = new THREE.Mesh(new THREE.BoxGeometry(0.0024, 0.0024, 0.0024), pal.tritiumGreen);
  frontDot.position.set(0, 0.062, -0.577);
  gunGroup.add(frontDot);

  // 10. Separate Animated Curved 30-Round AK Magazine
  const magRestPos = new THREE.Vector3(0, -0.028, -0.088);
  const magGroup = new THREE.Group();
  magGroup.position.copy(magRestPos);

  const magShape = new THREE.Shape();
  magShape.moveTo(-0.03, 0.012);
  magShape.lineTo(0.028, 0.012);
  magShape.quadraticCurveTo(0.018, -0.09, -0.022, -0.185);
  magShape.lineTo(-0.082, -0.172);
  magShape.quadraticCurveTo(-0.042, -0.075, -0.03, 0.012);
  const magMesh = new THREE.Mesh(makeExtrude(magShape, 0.024, 0.0024, 0.0024, 14), pal.parkerized);
  magMesh.rotation.y = Math.PI / 2;
  magGroup.add(magMesh);

  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.031, 0.005, 0.044), pal.bluedSteel);
    rib.position.set(0, -0.042 - t * 0.095, -0.005 - t * 0.025);
    rib.rotation.x = 0.25 + t * 0.16;
    magGroup.add(rib);
  }
  const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.031, 0.009, 0.064), pal.bluedSteel);
  magPlate.position.set(0, -0.179, -0.052);
  magPlate.rotation.x = 0.24;
  magGroup.add(magPlate);

  const topRound = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0052, 0.048, 8), pal.brass);
  topRound.rotation.x = Math.PI / 2;
  topRound.position.set(0, 0.012, 0);
  magGroup.add(topRound);
  gunGroup.add(magGroup);

  // 11. Right Hand wrapping pistol grip (negative curls close fingers into palm; palm faces -X)
  const rightHandBuild = buildTacticalHand('right', pal, [
    { basePos: [-0.032, 0.006, 0.008], baseRot: [-0.14, -0.58, -0.18], lengths: [0.03, 0.026], radii: [0.011, 0.0095], curls: [-0.34, -0.44], glovedSegments: 1 },
    { basePos: [-0.024, 0.002, -0.042], baseRot: [0.1, 0.06, 0.0], lengths: [0.036, 0.026, 0.022], radii: [0.009, 0.0082, 0.0072], curls: [-0.26, -0.44, -0.34], glovedSegments: 1 },
    { basePos: [-0.008, 0.002, -0.045], baseRot: [0.0, 0.0, 0.0], lengths: [0.038, 0.028, 0.022], radii: [0.0094, 0.0086, 0.0076], curls: [-0.66, -1.04, -0.78], glovedSegments: 1 },
    { basePos: [0.009, 0.001, -0.044], baseRot: [0.0, -0.05, 0.0], lengths: [0.035, 0.026, 0.021], radii: [0.0088, 0.008, 0.0072], curls: [-0.7, -1.08, -0.82], glovedSegments: 1 },
    { basePos: [0.025, 0.0, -0.04], baseRot: [0.0, -0.1, 0.0], lengths: [0.029, 0.022, 0.018], radii: [0.0078, 0.0072, 0.0064], curls: [-0.74, -1.1, -0.84], glovedSegments: 1 },
  ]);
  const rightArmRestPos = new THREE.Vector3(0.03, -0.068, 0.132);
  const rightArmRestRot = new THREE.Euler(0.22, 0.16, -1.48);
  const rightArmGroup = rightHandBuild.group;
  rightArmGroup.position.copy(rightArmRestPos);
  rightArmGroup.rotation.copy(rightArmRestRot);
  gunGroup.add(rightArmGroup);

  // 12. Left Arm/Hand cupping underneath the lower wooden handguard (palm faces +Y/+X)
  const leftArmRestPos = new THREE.Vector3(-0.016, -0.044, -0.245);
  const leftArmRestRot = new THREE.Euler(0.16, -0.26, 2.58);
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.copy(leftArmRestPos);
  leftArmGroup.rotation.copy(leftArmRestRot);

  const leftHandBuild = buildTacticalHand('left', pal, [
    { basePos: [0.032, 0.004, 0.008], baseRot: [-0.08, 0.42, 0.14], lengths: [0.032, 0.026], radii: [0.011, 0.0095], curls: [-0.22, -0.28], glovedSegments: 1 },
    { basePos: [0.024, 0.002, -0.042], baseRot: [0.0, 0.04, 0.0], lengths: [0.036, 0.027, 0.022], radii: [0.009, 0.0082, 0.0072], curls: [-0.6, -0.88, -0.64], glovedSegments: 1 },
    { basePos: [0.008, 0.002, -0.045], baseRot: [0.0, 0.0, 0.0], lengths: [0.038, 0.029, 0.023], radii: [0.0095, 0.0086, 0.0076], curls: [-0.64, -0.94, -0.68], glovedSegments: 1 },
    { basePos: [-0.009, 0.001, -0.044], baseRot: [0.0, -0.05, 0.0], lengths: [0.035, 0.027, 0.021], radii: [0.0088, 0.008, 0.0072], curls: [-0.68, -0.96, -0.7], glovedSegments: 1 },
    { basePos: [-0.025, 0.0, -0.04], baseRot: [0.0, -0.1, 0.0], lengths: [0.029, 0.022, 0.018], radii: [0.0078, 0.0072, 0.0064], curls: [-0.72, -1.0, -0.74], glovedSegments: 1 },
  ]);
  leftArmGroup.add(leftHandBuild.group);
  gunGroup.add(leftArmGroup);

  const muzzlePoint = new THREE.Vector3(0, 0.012, -0.68);
  const muzzleFlash = createLayeredMuzzleFlash(1.0, false);
  muzzleFlash.position.copy(muzzlePoint);
  root.add(muzzleFlash);

  const hipOffset = new THREE.Vector3(0.205, -0.185, -0.39);
  // Sights center is exact Y = 0.062 -> adsOffset Y = -0.062 centers sightline at screen (0, 0)
  const adsOffset = new THREE.Vector3(0, -0.062, -0.22);
  const ejectPort = new THREE.Vector3(0.046, 0.02, -0.035);

  root.position.copy(hipOffset);

  return {
    root,
    gunGroup,
    muzzleFlash,
    muzzlePoint,
    bolt: boltGroup,
    boltRestZ,
    trigger: triggerPivot,
    triggerRestRotX: 0.25,
    selector: selectorGroup,
    selectorAngles: { auto: 0.22, semi: 0.44 },
    magGroup,
    magRestPos,
    magRestRot: new THREE.Euler(),
    magTopRound: topRound,
    magLatch: magLatchPivot,
    magLatchRestRotX: -0.25,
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
