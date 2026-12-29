import * as THREE from 'three';
import { getGloveMaterials, getKitMaterials } from './gearSkins';
import type { PbrMaterialSet, VerticalSlicePbrLibrary } from './pbrTextures';
import type { FireMode, GloveId, KitId } from './types';

let activeGloveId: GloveId = 'black_ops_carbon';
let activeKitId: KitId = 'shadow_urban';

export function setActiveGearSelection(gloveId: GloveId, kitId: KitId): void {
  activeGloveId = gloveId;
  activeKitId = kitId;
}

export function getActiveGearSelection(): { gloveId: GloveId; kitId: KitId } {
  return { gloveId: activeGloveId, kitId: activeKitId };
}

export interface HeroWeaponRig {
  root: THREE.Group;
  gunGroup: THREE.Group;
  muzzleFlash: THREE.Group;
  muzzlePoint: THREE.Vector3;
  bolt?: THREE.Object3D;
  boltRestZ?: number;
  boltRotateGroup?: THREE.Object3D;
  chargingHandle?: THREE.Object3D;
  chargingHandleRestZ?: number;
  chargingHandlePivot?: THREE.Object3D;
  dustCover?: THREE.Object3D;
  dustCoverRestRotZ?: number;
  boltCatch?: THREE.Object3D;
  boltCatchRestRotX?: number;
  magLatch?: THREE.Object3D;
  magLatchRestRotX?: number;
  hammer?: THREE.Object3D;
  hammerRestRotX?: number;
  barrelGroup?: THREE.Object3D;
  barrelRestZ?: number;
  lifterPlate?: THREE.Object3D;
  lifterRestRotX?: number;
  scopeThrowLever?: THREE.Object3D;
  pumpGroup?: THREE.Object3D;
  pumpRestZ?: number;
  trigger?: THREE.Object3D;
  triggerRestRotX?: number;
  selector?: THREE.Object3D;
  selectorAngles?: Partial<Record<FireMode, number>>;
  magGroup?: THREE.Group;
  magRestPos?: THREE.Vector3;
  magRestRot?: THREE.Euler;
  magTopRound?: THREE.Object3D;
  shellGroup?: THREE.Group;
  leftArmGroup?: THREE.Group;
  leftArmRestPos?: THREE.Vector3;
  leftArmRestRot?: THREE.Euler;
  rightArmGroup?: THREE.Group;
  rightArmRestPos?: THREE.Vector3;
  rightArmRestRot?: THREE.Euler;
  rightIndexJoints?: THREE.Object3D[];
  rightIndexRestCurls?: number[];
  rightThumbJoints?: THREE.Object3D[];
  rightThumbRestCurls?: number[];
  rightFingerJoints?: THREE.Object3D[];
  rightFingerRestCurls?: number[];
  leftFingerJoints?: THREE.Object3D[];
  leftFingerRestCurls?: number[];
  opticShaderMat?: THREE.ShaderMaterial;
  scopeLensMat?: THREE.ShaderMaterial;
  ejectPort: THREE.Vector3;
  adsOffset: THREE.Vector3;
  adsRotOffset?: THREE.Euler;
  hipOffset: THREE.Vector3;
  hipRotOffset?: THREE.Euler;
  isHeroRig: boolean;
}

export interface FingerSpec {
  basePos: [number, number, number];
  baseRot: [number, number, number];
  lengths: number[]; // 3 for fingers, 2 for thumb
  radii: number[];
  curls: number[]; // pitch curl at each joint (radians)
  glovedSegments: number;
}

export interface HandBuildResult {
  group: THREE.Group;
  indexJoints: THREE.Object3D[];
  indexRestCurls: number[];
  thumbJoints: THREE.Object3D[];
  thumbRestCurls: number[];
  fingerJoints: THREE.Object3D[];
  fingerRestCurls: number[];
}

export interface WeaponMaterialPalette {
  bluedSteel: THREE.MeshStandardMaterial;
  parkerized: THREE.MeshStandardMaterial;
  anodizedBlack: THREE.MeshStandardMaterial;
  anodizedTan: THREE.MeshStandardMaterial;
  brushedChrome: THREE.MeshStandardMaterial;
  arcticCeramic: THREE.MeshStandardMaterial;
  olivePolymer: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  redShell: THREE.MeshStandardMaterial;
  gloveLeather: THREE.MeshStandardMaterial;
  gloveFabric: THREE.MeshStandardMaterial;
  gloveArmor: THREE.MeshPhysicalMaterial;
  gloveAccent: THREE.MeshStandardMaterial;
  gloveStrap: THREE.MeshStandardMaterial;
  gloveCord: THREE.MeshStandardMaterial;
  gloveFullFinger: boolean;
  skinMat: THREE.MeshStandardMaterial;
  sleeveMat: THREE.MeshStandardMaterial;
  sleeveCuff: THREE.MeshStandardMaterial;
  nailMat: THREE.MeshStandardMaterial;
  tritiumWhite: THREE.MeshBasicMaterial;
  tritiumGreen: THREE.MeshBasicMaterial;
  boreBlack: THREE.MeshBasicMaterial;
}

export function makeWeaponMat(
  set: PbrMaterialSet,
  roughness = 1.0,
  metalness = 1.0,
  normalScale = 1.0,
  envMapIntensity = 1.15,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: set.map,
    normalMap: set.normalMap,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: set.roughnessMap,
    roughness,
    metalnessMap: set.metalnessMap,
    metalness,
    envMapIntensity,
  });
}

export function createWeaponPalette(
  vsPbr: VerticalSlicePbrLibrary,
  gloveId: GloveId = activeGloveId,
  kitId: KitId = activeKitId,
): WeaponMaterialPalette {
  const glove = getGloveMaterials(gloveId);
  const kit = getKitMaterials(kitId);
  return {
    bluedSteel: makeWeaponMat(vsPbr.bluedSteel, 0.92, 1.0, 1.65, 1.85),
    parkerized: makeWeaponMat(vsPbr.parkerizedSteel, 0.94, 1.0, 1.48, 1.55),
    anodizedBlack: makeWeaponMat(vsPbr.anodizedBlack, 0.92, 1.0, 1.52, 1.65),
    anodizedTan: makeWeaponMat(vsPbr.anodizedTan, 0.95, 1.0, 1.45, 1.48),
    brushedChrome: makeWeaponMat(vsPbr.brushedChrome, 0.88, 1.0, 1.32, 2.05),
    arcticCeramic: makeWeaponMat(vsPbr.arcticCeramic, 0.94, 1.0, 1.35, 1.25),
    olivePolymer: makeWeaponMat(vsPbr.olivePolymer, 0.96, 0.16, 1.4, 0.82),
    wood: new THREE.MeshStandardMaterial({
      map: vsPbr.varnishedWood.map,
      normalMap: vsPbr.varnishedWood.normalMap,
      normalScale: new THREE.Vector2(1.65, 1.65),
      roughnessMap: vsPbr.varnishedWood.roughnessMap,
      roughness: 0.88,
      metalness: 0.06,
      envMapIntensity: 1.42,
    }),
    polymer: makeWeaponMat(vsPbr.stippledPolymer, 0.94, 0.1, 1.62, 0.88),
    brass: new THREE.MeshStandardMaterial({
      color: 0xe0b452,
      metalness: 0.96,
      roughness: 0.16,
      envMapIntensity: 1.75,
    }),
    redShell: new THREE.MeshStandardMaterial({
      color: 0xb21e1e,
      metalness: 0.1,
      roughness: 0.36,
      envMapIntensity: 1.05,
    }),
    gloveLeather: glove.leather,
    gloveFabric: glove.fabric,
    gloveArmor: glove.armor,
    gloveAccent: glove.accent,
    gloveStrap: glove.strap,
    gloveCord: glove.cord,
    gloveFullFinger: glove.fullFinger,
    skinMat: makeWeaponMat(vsPbr.skin, 0.94, 0.01, 1.15, 0.56),
    sleeveMat: kit.sleeve,
    sleeveCuff: kit.cuff,
    nailMat: new THREE.MeshStandardMaterial({ color: 0xdcb9a6, roughness: 0.28, metalness: 0.02 }),
    tritiumWhite: new THREE.MeshBasicMaterial({ color: 0xf8fbff }),
    tritiumGreen: new THREE.MeshBasicMaterial({ color: 0x39ff88 }),
    boreBlack: new THREE.MeshBasicMaterial({ color: 0x050607 }),
  };
}

export function makeExtrude(
  shape: THREE.Shape,
  depth: number,
  bevelSize = 0.0022,
  bevelThickness = 0.0022,
  curveSegments = 10,
): THREE.ExtrudeGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

export function addPicatinnyRail(
  parent: THREE.Object3D,
  zStart: number,
  count: number,
  y: number,
  mat: THREE.Material,
  width = 0.021,
  step = 0.011,
): void {
  const slotGeo = new THREE.BoxGeometry(width, 0.0042, step * 0.56);
  const baseGeo = new THREE.BoxGeometry(width * 0.82, 0.0032, count * step);
  const base = new THREE.Mesh(baseGeo, mat);
  base.position.set(0, y - 0.0022, zStart - ((count - 1) * step) / 2);
  parent.add(base);
  for (let i = 0; i < count; i++) {
    const lug = new THREE.Mesh(slotGeo, mat);
    lug.position.set(0, y + 0.0008, zStart - i * step);
    parent.add(lug);
  }
}

export function addPinRow(
  parent: THREE.Object3D,
  coords: [number, number, number][],
  radius: number,
  len: number,
  mat: THREE.Material,
  axis: 'x' | 'z' = 'x',
): void {
  const geo = new THREE.CylinderGeometry(radius, radius, len, 8);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  else geo.rotateX(Math.PI / 2);
  for (const [x, y, z] of coords) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
  }
}

export function buildTacticalHand(
  side: 'left' | 'right',
  pal: WeaponMaterialPalette,
  specs: FingerSpec[],
): HandBuildResult {
  const hand = new THREE.Group();
  const s = side === 'left' ? 1 : -1;

  // Sculpted broad athletic palm
  const palmShape = new THREE.Shape();
  palmShape.moveTo(-0.039, -0.044);
  palmShape.quadraticCurveTo(-0.048, 0.012, -0.041, 0.052);
  palmShape.lineTo(0.041, 0.056);
  palmShape.quadraticCurveTo(0.049, 0.01, 0.039, -0.044);
  palmShape.closePath();

  const palmGeo = makeExtrude(palmShape, 0.027, 0.0065, 0.0055, 10);
  const palm = new THREE.Mesh(palmGeo, pal.gloveLeather);
  palm.rotation.x = Math.PI / 2;
  hand.add(palm);

  // Muscular thenar pad (thumb muscle) & hypothenar heel cushion
  const thenarPad = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 8), pal.gloveLeather);
  thenarPad.scale.set(0.95, 0.62, 1.32);
  thenarPad.position.set(s * 0.024, -0.009, 0.018);
  hand.add(thenarPad);

  const hypoPad = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), pal.gloveLeather);
  hypoPad.scale.set(0.88, 0.56, 1.4);
  hypoPad.position.set(-s * 0.022, -0.01, 0.022);
  hand.add(hypoPad);

  // Reinforced tactical grip heel pad on palm underside
  const palmPad = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.007, 0.058), pal.gloveArmor);
  palmPad.position.set(s * 0.004, -0.014, 0.008);
  hand.add(palmPad);

  // Layered Kevlar/ripstop dorsal back panel
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.014, 0.074), pal.gloveFabric);
  backPanel.position.set(0, 0.016, 0.004);
  hand.add(backPanel);

  // Raised metacarpal armored tendon ribs connecting knuckle shell to wrist
  [-0.024, -0.008, 0.008, 0.024].forEach((tx) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.006, 0.052), pal.gloveStrap);
    rib.position.set(tx, 0.0235, 0.012);
    rib.rotation.x = 0.06;
    hand.add(rib);
  });

  // Heavy contoured carbon-fiber / titanium knuckle armor guard + accent trim bar
  const knuckleBase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.014, 0.026), pal.gloveArmor);
  knuckleBase.position.set(0, 0.022, -0.028);
  hand.add(knuckleBase);

  const knuckleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.004, 0.006), pal.gloveAccent);
  knuckleTrim.position.set(0, 0.029, -0.02);
  hand.add(knuckleTrim);

  // Sculpted individual hard-shell knuckle domes with impact ridge caps
  [-0.026, -0.009, 0.009, 0.026].forEach((kx, idx) => {
    const r = idx === 1 ? 0.0112 : idx === 2 ? 0.0108 : 0.0102;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), pal.gloveArmor);
    cap.scale.set(1.06, 0.88, 1.05);
    cap.position.set(kx, 0.024, -0.036);
    hand.add(cap);
  });

  // Subtle dorsal cuff accent emblem
  const patch = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.005, 0.014), pal.gloveAccent);
  patch.position.set(0, 0.0245, 0.032);
  hand.add(patch);

  const thumbJoints: THREE.Object3D[] = [];
  const thumbRestCurls: number[] = [];
  const indexJoints: THREE.Object3D[] = [];
  const indexRestCurls: number[] = [];
  const fingerJoints: THREE.Object3D[] = [];
  const fingerRestCurls: number[] = [];

  specs.forEach((sp, fingerIdx) => {
    const root = new THREE.Group();
    root.position.set(sp.basePos[0], sp.basePos[1], sp.basePos[2]);
    root.rotation.set(sp.baseRot[0], sp.baseRot[1], sp.baseRot[2]);

    let parent: THREE.Object3D = root;
    for (let i = 0; i < sp.lengths.length; i++) {
      const len = sp.lengths[i];
      // Slightly beefier strong operator fingers (+7% thickness)
      const r0 = sp.radii[i] * 1.07;
      const r1 = r0 * 0.88;
      const isGloved = pal.gloveFullFinger || i < sp.glovedSegments;
      const mat = isGloved ? pal.gloveLeather : pal.skinMat;

      const joint = new THREE.Group();
      if (i > 0) {
        joint.position.set(0, 0, -sp.lengths[i - 1]);
      }
      joint.rotation.x = sp.curls[i];

      fingerJoints.push(joint);
      fingerRestCurls.push(sp.curls[i]);
      if (fingerIdx === 0) {
        thumbJoints.push(joint);
        thumbRestCurls.push(sp.curls[i]);
      } else if (fingerIdx === 1) {
        indexJoints.push(joint);
        indexRestCurls.push(sp.curls[i]);
      }

      const kn = new THREE.Mesh(new THREE.SphereGeometry(r0 * 1.04, 8, 6), isGloved ? pal.gloveStrap : mat);
      joint.add(kn);

      const segGeo = new THREE.CylinderGeometry(r1, r0, len, 10);
      segGeo.rotateX(Math.PI / 2);
      segGeo.translate(0, 0, -len / 2);
      const seg = new THREE.Mesh(segGeo, mat);
      joint.add(seg);

      // Molded TPU dorsal finger impact guards on gloved segments
      if (isGloved && i < sp.lengths.length - 1) {
        const guard = new THREE.Mesh(
          new THREE.BoxGeometry(r0 * 1.45, r0 * 0.42, len * 0.62),
          pal.gloveArmor,
        );
        guard.position.set(0, r0 * 0.82, -len * 0.48);
        joint.add(guard);
      }

      if (i === sp.lengths.length - 1) {
        if (pal.gloveFullFinger) {
          // Full-finger reinforced leather fingertip + textured grip pad
          const tip = new THREE.Mesh(new THREE.SphereGeometry(r1 * 1.02, 8, 6), pal.gloveLeather);
          tip.position.set(0, 0, -len);
          joint.add(tip);

          const gripPad = new THREE.Mesh(
            new THREE.BoxGeometry(r1 * 1.15, r1 * 0.34, r1 * 1.25),
            pal.gloveArmor,
          );
          gripPad.position.set(0, -r1 * 0.65, -len * 0.72);
          joint.add(gripPad);
        } else {
          // Half-finger exposed fingertip with realistic rounded nail
          const tip = new THREE.Mesh(new THREE.SphereGeometry(r1 * 0.99, 8, 6), pal.skinMat);
          tip.position.set(0, 0, -len);
          joint.add(tip);

          const nail = new THREE.Mesh(new THREE.BoxGeometry(r1 * 1.14, r1 * 0.34, r1 * 1.06), pal.nailMat);
          nail.position.set(0, r1 * 0.68, -len * 0.82);
          joint.add(nail);
        }
      }

      parent.add(joint);
      parent = joint;
    }
    hand.add(root);
  });

  // Heavy neoprene tactical gauntlet wrist cuff
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.041, 0.052, 14), pal.gloveFabric);
  wrist.rotation.x = Math.PI / 2;
  wrist.scale.set(1.2, 1, 0.8);
  wrist.position.set(0, 0.002, 0.066);
  hand.add(wrist);

  // Dual velcro cinch strap + armor pull-tab + metallic D-ring keeper
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.014, 0.025), pal.gloveArmor);
  strap.position.set(0, 0.026, 0.066);
  hand.add(strap);

  const strapAccent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.012), pal.gloveAccent);
  strapAccent.position.set(-s * 0.006, 0.0335, 0.066);
  hand.add(strapAccent);

  const dRing = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.014), pal.parkerized);
  dRing.position.set(s * 0.038, 0.026, 0.066);
  hand.add(dRing);

  // Sculpted muscular athletic forearm (LatheGeometry tapering from wrist to strong muscle belly)
  const armPts = [
    new THREE.Vector2(0.034, -0.042),
    new THREE.Vector2(0.038, -0.02),
    new THREE.Vector2(0.044, 0.012),
    new THREE.Vector2(0.049, 0.045),
    new THREE.Vector2(0.047, 0.068),
  ];
  const armGeo = new THREE.LatheGeometry(armPts, 14);
  armGeo.rotateX(Math.PI / 2);
  const armSkin = new THREE.Mesh(armGeo, pal.skinMat);
  armSkin.scale.set(1.14, 1, 0.86);
  armSkin.position.set(s * 0.004, -0.002, 0.122);
  hand.add(armSkin);

  // Subtle forearm flexor tendon/vein ridge & ulna wrist bump for raw realism
  const veinRidge = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0052, 0.072, 6), pal.skinMat);
  veinRidge.rotation.x = Math.PI / 2;
  veinRidge.position.set(s * 0.022, 0.024, 0.118);
  hand.add(veinRidge);

  const wristBone = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), pal.skinMat);
  wristBone.position.set(-s * 0.036, 0.014, 0.09);
  hand.add(wristBone);

  // Left wrist: Upgraded titanium tactical dive watch with sapphire sheen & tritium dial
  if (side === 'left') {
    const watchGroup = new THREE.Group();
    watchGroup.position.set(-0.004, 0.004, 0.106);

    const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.042, 0.024, 14), pal.gloveStrap);
    watchBand.rotation.x = Math.PI / 2;
    watchBand.scale.set(1.16, 1, 0.88);
    watchGroup.add(watchBand);

    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.023, 0.013, 16), pal.anodizedBlack);
    bezel.position.set(-0.01, 0.031, 0);
    watchGroup.add(bezel);

    const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(0.0205, 0.0022, 6, 16), pal.brushedChrome);
    bezelRing.rotation.x = Math.PI / 2;
    bezelRing.position.set(-0.01, 0.037, 0);
    watchGroup.add(bezelRing);

    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.014, 14), pal.boreBlack);
    dial.position.set(-0.01, 0.0315, 0);
    watchGroup.add(dial);

    const crystal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0182, 0.0182, 0.002, 14),
      new THREE.MeshPhysicalMaterial({
        color: 0xbde0ff,
        transparent: true,
        opacity: 0.22,
        roughness: 0.05,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      }),
    );
    crystal.position.set(-0.01, 0.0392, 0);
    watchGroup.add(crystal);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.009, 8), pal.brushedChrome);
    crown.rotation.z = Math.PI / 2;
    crown.position.set(0.013, 0.031, 0);
    watchGroup.add(crown);

    const handHour = new THREE.Mesh(new THREE.BoxGeometry(0.0026, 0.002, 0.011), pal.tritiumGreen);
    handHour.position.set(-0.01, 0.039, -0.003);
    watchGroup.add(handHour);

    const handMin = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.002, 0.0022), pal.tritiumGreen);
    handMin.position.set(-0.004, 0.0391, 0.002);
    watchGroup.add(handMin);

    for (let h = 0; h < 4; h++) {
      const ang = (h * Math.PI) / 2;
      const pip = new THREE.Mesh(new THREE.BoxGeometry(0.0028, 0.002, 0.0028), pal.tritiumWhite);
      pip.position.set(-0.01 + Math.sin(ang) * 0.0135, 0.0391, -Math.cos(ang) * 0.0135);
      watchGroup.add(pip);
    }

    hand.add(watchGroup);
  } else {
    // Right wrist: Braided 550 paracord survival bracelet with gunmetal shackle clasp
    const cordGroup = new THREE.Group();
    cordGroup.position.set(0.004, 0.002, 0.108);
    for (let r = -1; r <= 1; r++) {
      const strand = new THREE.Mesh(
        new THREE.TorusGeometry(0.039, 0.0052, 6, 14),
        r === 0 ? pal.gloveAccent : pal.gloveCord,
      );
      strand.scale.set(1.14, 0.88, 1);
      strand.position.set(0, 0, r * 0.0068);
      cordGroup.add(strand);
    }
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.01, 0.022), pal.anodizedBlack);
    clasp.position.set(0.008, 0.036, 0);
    cordGroup.add(clasp);
    hand.add(cordGroup);
  }

  // Heavy rolled tactical combat sleeve matching selected operator kit
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.049, 0.036, 14), pal.sleeveCuff);
  cuff.rotation.x = Math.PI / 2;
  cuff.scale.set(1.12, 1, 0.92);
  cuff.position.set(s * 0.006, -0.004, 0.16);
  hand.add(cuff);

  const rollCrease1 = new THREE.Mesh(new THREE.TorusGeometry(0.049, 0.0085, 8, 16), pal.sleeveMat);
  rollCrease1.scale.set(1.1, 0.92, 1);
  rollCrease1.position.set(s * 0.008, -0.005, 0.178);
  hand.add(rollCrease1);

  const rollCrease2 = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.007, 6, 16), pal.sleeveCuff);
  rollCrease2.scale.set(1.08, 0.92, 1);
  rollCrease2.position.set(s * 0.01, -0.007, 0.194);
  hand.add(rollCrease2);

  // Stronger wider tapered forearm sleeve
  const sleevePts = [
    new THREE.Vector2(0.049, -0.18),
    new THREE.Vector2(0.056, -0.09),
    new THREE.Vector2(0.062, 0.02),
    new THREE.Vector2(0.068, 0.18),
  ];
  const sleeveGeo = new THREE.LatheGeometry(sleevePts, 14);
  sleeveGeo.rotateX(Math.PI / 2);
  const sleeve = new THREE.Mesh(sleeveGeo, pal.sleeveMat);
  sleeve.scale.set(1.08, 1, 0.95);
  sleeve.position.set(s * 0.016, -0.014, 0.355);
  hand.add(sleeve);

  return { group: hand, indexJoints, indexRestCurls, thumbJoints, thumbRestCurls, fingerJoints, fingerRestCurls };
}

/**
 * Multi-layered fiery muzzle flash whose petals randomize scale/rotation per shot.
 */
export function createLayeredMuzzleFlash(scale = 1.0, suppressed = false): THREE.Group {
  const g = new THREE.Group();
  const outerFlash = new THREE.MeshBasicMaterial({
    color: suppressed ? 0xffb36b : 0xff9b38,
    transparent: true,
    opacity: suppressed ? 0.36 : 0.86,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const coreFlash = new THREE.MeshBasicMaterial({
    color: 0xfff8dc,
    transparent: true,
    opacity: suppressed ? 0.55 : 0.98,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const coneOuter = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.28, 7), outerFlash);
  coneOuter.rotation.x = -Math.PI / 2;
  coneOuter.position.z = -0.14;
  const coneInner = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.18, 6), coreFlash);
  coneInner.rotation.x = -Math.PI / 2;
  coneInner.position.z = -0.09;
  g.add(coneOuter, coneInner);
  if (!suppressed) {
    const spikeH = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.014), outerFlash);
    const spikeV = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.014), outerFlash);
    const spikeD = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 0.012), coreFlash);
    spikeD.rotation.z = Math.PI / 4;
    g.add(spikeH, spikeV, spikeD);
  }
  g.scale.setScalar(scale);
  g.visible = false;
  return g;
}

/**
 * Parallax-free holographic / red-dot reticle shader.
 * Projects the reticle into infinite optical collimation space along the optic lens normal.
 */
export function createOpticReticleShader(type: 'holo' | 'reddot'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uIsHolo: { value: type === 'holo' ? 1.0 : 0.0 },
      uColor: { value: new THREE.Color(type === 'holo' ? 0xff3b2f : 0xff2b2b) },
      uGlassTint: { value: new THREE.Color(type === 'holo' ? 0x1a3846 : 0x1d404f) },
      uScale: { value: type === 'holo' ? 11.5 : 14.0 },
    },
    vertexShader: `
      varying vec3 vLocalView;
      varying vec3 vNormalView;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        // Transform camera-to-vertex ray back into optic local space without transpose()
        vec3 c0 = normalize(modelViewMatrix[0].xyz);
        vec3 c1 = normalize(modelViewMatrix[1].xyz);
        vec3 c2 = normalize(modelViewMatrix[2].xyz);
        vLocalView = normalize(vec3(dot(c0, mvPos.xyz), dot(c1, mvPos.xyz), dot(c2, mvPos.xyz)));
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uIsHolo;
      uniform vec3 uColor;
      uniform vec3 uGlassTint;
      uniform float uScale;
      varying vec3 vLocalView;
      varying vec3 vNormalView;
      varying vec2 vUv;

      void main() {
        // Collimated infinity projection onto optic XY plane along local -Z
        vec2 p = (vLocalView.xy / max(0.15, abs(vLocalView.z))) * uScale;
        float r = length(p);
        float centerDot = smoothstep(0.095, 0.045, r);

        float reticle = centerDot;
        if (uIsHolo > 0.5) {
          // EOTech 68 MOA segmented outer ring + 4 tick marks
          float ring = smoothstep(0.065, 0.025, abs(r - 0.62));
          float crossMask = max(
            step(0.16, abs(p.x)) * step(0.16, abs(p.y)),
            0.0
          );
          float ticks =
            (smoothstep(0.045, 0.02, abs(p.x)) * step(0.52, abs(p.y)) * step(abs(p.y), 0.78)) +
            (smoothstep(0.045, 0.02, abs(p.y)) * step(0.52, abs(p.x)) * step(abs(p.x), 0.78));
          reticle = clamp(centerDot + ring * crossMask + ticks, 0.0, 1.0);
        }

        // Subtle coated glass edge reflection
        float fresnel = pow(1.0 - clamp(abs(vNormalView.z), 0.0, 1.0), 2.5);
        float radialTint = smoothstep(0.45, 0.02, length(vUv - 0.5));
        vec3 col = mix(uGlassTint, uColor * 2.2, reticle);
        float alpha = clamp(0.14 + fresnel * 0.16 + reticle * 0.92 * radialTint, 0.0, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Real-time magnified 3D Sniper Scope ocular lens shader with illuminated mil-dot reticle,
 * edge distortion, fresnel reflection, and dynamic eye-relief scope shadow.
 */
export function createScopeLensShader(scopeTexture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uScopeMap: { value: scopeTexture },
      uShadowOffset: { value: new THREE.Vector2(0, 0) },
      uAdsBlend: { value: 0.0 },
      uZoomFactor: { value: 4.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D uScopeMap;
      uniform vec2 uShadowOffset;
      uniform float uAdsBlend;
      uniform float uZoomFactor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float dist = length(c);

        // Mild optical pincushion distortion toward lens edges
        vec2 sampleUv = 0.5 + (vUv - 0.5) * (0.94 + dist * dist * 0.08);
        vec3 worldCol = texture2D(uScopeMap, clamp(sampleUv, 0.002, 0.998)).rgb;

        // Eye-relief scope shadow darkening when swaying / firing / un-aimed
        float eyeRelief = length(c + uShadowOffset);
        float scopeMask = 1.0 - smoothstep(0.76, 0.99, eyeRelief);
        float rimShadow = 1.0 - smoothstep(0.84, 1.0, dist);

        // Crisp tactical mil-dot FFP reticle
        float lineH = step(abs(c.y), 0.0075) * step(0.06, abs(c.x)) * step(abs(c.x), 0.92);
        float lineV = step(abs(c.x), 0.0075) * step(0.06, abs(c.y)) * step(abs(c.y), 0.92);
        float stadiaH = step(abs(c.y), 0.017) * step(0.45, abs(c.x)) * step(abs(c.x), 0.92);
        float stadiaV = step(abs(c.x), 0.017) * step(0.45, abs(c.y)) * step(abs(c.y), 0.92);

        // Mil-dots along axes every 0.14 units
        float dots = 0.0;
        for (int i = 1; i <= 3; i++) {
          float fi = float(i) * 0.14;
          dots += smoothstep(0.022, 0.012, length(c - vec2(fi, 0.0)));
          dots += smoothstep(0.022, 0.012, length(c + vec2(fi, 0.0)));
          dots += smoothstep(0.022, 0.012, length(c - vec2(0.0, fi)));
          dots += smoothstep(0.022, 0.012, length(c + vec2(0.0, fi)));
        }
        float reticleBlack = clamp(lineH + lineV + stadiaH + stadiaV + dots, 0.0, 1.0);
        float centerRed = smoothstep(0.024, 0.01, dist);

        vec3 glass = worldCol * scopeMask * rimShadow;
        glass = mix(glass, vec3(0.02, 0.02, 0.025), reticleBlack * 0.92);
        glass = mix(glass, vec3(1.0, 0.18, 0.12) * 1.4, centerRed);

        // Outer green-blue anti-reflective lens sheen when hip-firing or glancing angle
        vec3 vDir = normalize(vViewPos);
        float fresnel = pow(1.0 - max(0.0, dot(vDir, normalize(vNormalView))), 2.4);
        vec3 coat = vec3(0.08, 0.24, 0.34);
        glass = mix(coat * 0.45, glass, smoothstep(0.15, 0.72, uAdsBlend));
        glass += coat * fresnel * 0.55;

        gl_FragColor = vec4(glass, 1.0);
      }
    `,
  });
}
