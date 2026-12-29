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

export function createPistolHeroViewModel(
  variant: 'm9' | 'deagle',
  vsPbr: VerticalSlicePbrLibrary,
): HeroWeaponRig {
  const isDeagle = variant === 'deagle';
  const root = new THREE.Group();
  const pal = createWeaponPalette(vsPbr);

  const gunGroup = new THREE.Group();
  const scale = isDeagle ? 1.18 : 1.0;
  gunGroup.scale.setScalar(scale);
  root.add(gunGroup);

  const slideMat = isDeagle ? pal.brushedChrome : pal.bluedSteel;
  const frameMat = isDeagle ? pal.parkerized : pal.anodizedBlack;
  const gripMat = pal.polymer;

  // 1. Beveled Lower Frame + Underbarrel Rail + Trigger Guard (shapeX -> -Z after +PI/2 Y rot)
  const frameShape = new THREE.Shape();
  frameShape.moveTo(0.15, -0.015); // muzzle end (-0.15)
  frameShape.lineTo(-0.068, -0.015); // rear tang (+0.068)
  frameShape.lineTo(-0.068, 0.008);
  frameShape.lineTo(0.15, 0.008);
  frameShape.closePath();
  const frame = new THREE.Mesh(makeExtrude(frameShape, isDeagle ? 0.026 : 0.024, 0.0022, 0.0022), frameMat);
  frame.rotation.y = Math.PI / 2;
  gunGroup.add(frame);

  // Underbarrel accessory rail slots seated solidly into frame front
  addPicatinnyRail(gunGroup, -0.09, 3, -0.017, frameMat, 0.018, 0.011);

  // Trigger guard joined cleanly from frame to front strap of grip + pivoted curved trigger
  const tgShape = new THREE.Shape();
  tgShape.moveTo(0.044, -0.015); // front post at z = -0.044
  tgShape.lineTo(0.044, -0.043);
  tgShape.lineTo(-0.024, -0.043); // rear meets grip front strap at z = +0.024
  tgShape.lineTo(-0.028, -0.015);
  tgShape.lineTo(-0.021, -0.015);
  tgShape.lineTo(-0.018, -0.037);
  tgShape.lineTo(0.037, -0.037);
  tgShape.lineTo(0.037, -0.015);
  tgShape.closePath();
  const tg = new THREE.Mesh(makeExtrude(tgShape, 0.012, 0.001, 0.001), frameMat);
  tg.rotation.y = Math.PI / 2;
  gunGroup.add(tg);

  const triggerPivot = new THREE.Group();
  triggerPivot.position.set(0, -0.014, -0.004);
  triggerPivot.rotation.x = 0.24;
  const trigMesh = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.021, 0.0055), pal.brushedChrome);
  trigMesh.position.set(0, -0.01, 0.002);
  triggerPivot.add(trigMesh);
  gunGroup.add(triggerPivot);

  // Takedown latch + slide stop + mag release + frame pins
  addPinRow(
    gunGroup,
    [
      [0, -0.003, 0.018],
      [0, -0.003, -0.048],
    ],
    0.0024,
    0.032,
    pal.brushedChrome,
    'x',
  );
  const slideStopPivot = new THREE.Group();
  slideStopPivot.position.set(-0.016, 0.004, 0.02);
  const slideStopMesh = new THREE.Mesh(new THREE.BoxGeometry(0.0042, 0.007, 0.024), pal.bluedSteel);
  slideStopMesh.position.set(0, 0, -0.012);
  slideStopPivot.add(slideStopMesh);
  gunGroup.add(slideStopPivot);
  const magRelease = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.005, 8), pal.brushedChrome);
  magRelease.rotation.z = Math.PI / 2;
  magRelease.position.set(-0.015, -0.022, 0.026);
  gunGroup.add(magRelease);

  // Pivoted exposed rear hammer (cocked at -0.62 rad, snaps forward on trigger pull)
  const hammerRestRotX = -0.62;
  const hammerPivot = new THREE.Group();
  hammerPivot.position.set(0, 0.004, 0.068);
  hammerPivot.rotation.x = hammerRestRotX;
  const hammerBody = new THREE.Mesh(new THREE.BoxGeometry(0.0078, 0.018, 0.009), pal.brushedChrome);
  hammerBody.position.set(0, 0.009, 0.002);
  const hammerSpur = new THREE.Mesh(new THREE.BoxGeometry(0.0076, 0.005, 0.009), pal.anodizedBlack);
  hammerSpur.position.set(0, 0.016, 0.007);
  hammerPivot.add(hammerBody, hammerSpur);
  gunGroup.add(hammerPivot);

  // Ergonomic Backward-Swept Grip Panels + Beavertail (aligned precisely with magazine well)
  const gripShape = new THREE.Shape();
  gripShape.moveTo(0.022, 0); // top front at z = +0.020
  gripShape.lineTo(-0.028, 0); // top rear beavertail at z = +0.070
  gripShape.quadraticCurveTo(-0.036, -0.052, -0.049, -0.106); // rear backstrap heel at z = +0.091
  gripShape.lineTo(-0.004, -0.108); // bottom toe at z = +0.046
  gripShape.quadraticCurveTo(0.008, -0.054, 0.022, 0); // front strap contour
  const gripDepth = isDeagle ? 0.025 : 0.021;
  const grip = new THREE.Mesh(makeExtrude(gripShape, gripDepth, 0.0038, 0.0038, 8), frameMat);
  grip.rotation.y = Math.PI / 2;
  grip.position.set(0, -0.012, 0.042);
  gunGroup.add(grip);

  // Textured Polymer Side Grip Scales + Fastener Screws
  const scaleShape = new THREE.Shape();
  scaleShape.moveTo(0.013, -0.01);
  scaleShape.lineTo(-0.022, -0.01);
  scaleShape.lineTo(-0.041, -0.096);
  scaleShape.lineTo(-0.007, -0.098);
  scaleShape.closePath();
  const scaleGeo = makeExtrude(scaleShape, 0.003, 0.0012, 0.0012, 6);
  [-1, 1].forEach((sideSign) => {
    const panel = new THREE.Mesh(scaleGeo, gripMat);
    panel.rotation.y = Math.PI / 2;
    panel.position.set(sideSign * (gripDepth / 2 + 0.0032), -0.012, 0.042);
    gunGroup.add(panel);
  });
  addPinRow(
    gunGroup,
    [
      [0, -0.038, 0.052],
      [0, -0.092, 0.066],
    ],
    0.0024,
    gripDepth + 0.011,
    pal.brushedChrome,
    'x',
  );

  // Inner barrel + bore wrapped in barrelGroup for recoil unlock tilt/travel
  const barrelRestZ = 0;
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0, 0, barrelRestZ);
  const innerBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(isDeagle ? 0.0098 : 0.0086, isDeagle ? 0.01 : 0.0088, 0.21, 14),
    pal.brushedChrome,
  );
  innerBarrel.rotation.x = Math.PI / 2;
  innerBarrel.position.set(0, 0.024, -0.05);
  barrelGroup.add(innerBarrel);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(isDeagle ? 0.0066 : 0.0054, 12), pal.boreBlack);
  bore.position.set(0, 0.024, -0.156);
  bore.rotation.y = Math.PI;
  barrelGroup.add(bore);
  gunGroup.add(barrelGroup);

  const guideRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.14, 10), pal.brushedChrome);
  guideRod.rotation.x = Math.PI / 2;
  guideRod.position.set(0, 0.008, -0.088);
  gunGroup.add(guideRod);
  // Flared beveled tactical magwell funnel around base of grip
  const magFunnel = new THREE.Mesh(new THREE.BoxGeometry(gripDepth + 0.012, 0.008, 0.044), pal.parkerized);
  magFunnel.position.set(0, -0.114, 0.068);
  magFunnel.rotation.x = -0.24;
  gunGroup.add(magFunnel);

  // 2. Reciprocating Slide + Fixed Front Triangular Barrel for Desert Eagle (Exact Y = 0.052 sights!)
  const boltRestZ = -0.042;
  const slideGroup = new THREE.Group();
  slideGroup.position.set(0, 0.026, boltRestZ);
  const serrationX = isDeagle ? 0.016 : 0.0145;

  if (isDeagle) {
    // Iconic Desert Eagle stationary full-width triangular heavy barrel shroud
    const triShape = new THREE.Shape();
    triShape.moveTo(-0.016, -0.012);
    triShape.lineTo(0.016, -0.012);
    triShape.lineTo(0.016, 0.002);
    triShape.lineTo(0.01, 0.016);
    triShape.lineTo(-0.01, 0.016);
    triShape.lineTo(-0.016, 0.002);
    triShape.closePath();
    const triShroud = new THREE.Mesh(makeExtrude(triShape, 0.148, 0.0018, 0.0018, 6), slideMat);
    triShroud.position.set(0, 0.025, -0.084);
    gunGroup.add(triShroud);

    // Flat top Weaver rib with cross slots along fixed triangular barrel
    addPicatinnyRail(gunGroup, -0.082, 5, 0.042, pal.parkerized, 0.017, 0.01);

    // Fixed front sight blade + green tritium dot on barrel shroud (exact Y = 0.052 gun local!)
    const dFsPost = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.012, 0.015), pal.anodizedBlack);
    dFsPost.position.set(0, 0.049, -0.142);
    const dFsDot = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.0025, 0.002), pal.tritiumGreen);
    dFsDot.position.set(0, 0.052, -0.134);
    gunGroup.add(dFsPost, dFsDot);

    // Underbarrel gas cylinder block housing
    const gasHousing = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.132), frameMat);
    gasHousing.position.set(0, 0.006, -0.09);
    gunGroup.add(gasHousing);

    // Heavy rear-only reciprocating slide (leaves front triangular barrel completely stationary!)
    const dSlideShape = new THREE.Shape();
    dSlideShape.moveTo(0.01, -0.016);
    dSlideShape.lineTo(-0.115, -0.016);
    dSlideShape.lineTo(-0.115, 0.017);
    dSlideShape.lineTo(0.004, 0.017);
    dSlideShape.lineTo(0.01, 0.006);
    dSlideShape.closePath();
    const dSlideMesh = new THREE.Mesh(makeExtrude(dSlideShape, 0.028, 0.0028, 0.0028), slideMat);
    dSlideMesh.rotation.y = Math.PI / 2;
    slideGroup.add(dSlideMesh);

    // Side twin slide rails reaching forward around barrel sides
    [-0.015, 0.015].forEach((rx) => {
      const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.056), slideMat);
      sideRail.position.set(rx, -0.008, 0.014);
      slideGroup.add(sideRail);
    });
  } else {
    // Classic M9 full-length reciprocating slide
    const slideShape = new THREE.Shape();
    slideShape.moveTo(0.105, -0.016);
    slideShape.lineTo(-0.115, -0.016);
    slideShape.lineTo(-0.115, 0.016);
    slideShape.lineTo(0.1, 0.016);
    slideShape.lineTo(0.105, 0.006);
    slideShape.closePath();
    const slideMesh = new THREE.Mesh(makeExtrude(slideShape, 0.024, 0.0026, 0.0026), slideMat);
    slideMesh.rotation.y = Math.PI / 2;
    slideGroup.add(slideMesh);

    // Forward cocking grooves (M9 slide only)
    for (let i = 0; i < 5; i++) {
      [-serrationX, serrationX].forEach((sx) => {
        const fGroove = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.02, 0.003), pal.boreBlack);
        fGroove.position.set(sx, 0, -0.088 + i * 0.006);
        slideGroup.add(fGroove);
      });
    }

    // Front sight blade + green tritium dot (exact Y = 0.026 local -> 0.052 gun local!)
    const fsPost = new THREE.Mesh(new THREE.BoxGeometry(0.0044, 0.012, 0.014), pal.anodizedBlack);
    fsPost.position.set(0, 0.023, -0.1);
    slideGroup.add(fsPost);
    const fsDot = new THREE.Mesh(new THREE.BoxGeometry(0.0024, 0.0024, 0.002), pal.tritiumGreen);
    fsDot.position.set(0, 0.026, -0.0925);
    slideGroup.add(fsDot);
  }

  // Crisp rear slide serrations (both pistols)
  for (let i = 0; i < 7; i++) {
    [-serrationX, serrationX].forEach((sx) => {
      const groove = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.023, 0.0032), pal.boreBlack);
      groove.position.set(sx, 0, 0.064 + i * 0.006);
      slideGroup.add(groove);
    });
  }

  // Machined ejection port recess, chrome chamber hood & side extractor bar
  const chamberHood = new THREE.Mesh(new THREE.BoxGeometry(isDeagle ? 0.02 : 0.017, 0.016, 0.044), pal.brushedChrome);
  chamberHood.position.set(0.006, 0.008, -0.006);
  slideGroup.add(chamberHood);
  const extractor = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.0055, 0.026), pal.parkerized);
  extractor.position.set(serrationX - 0.0005, 0.006, 0.024);
  slideGroup.add(extractor);
  // Ambidextrous slide safety / decocker wings
  [-serrationX - 0.002, serrationX + 0.002].forEach((wx) => {
    const safetyWing = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.009, 0.018), pal.anodizedBlack);
    safetyWing.position.set(wx, 0.004, 0.088);
    slideGroup.add(safetyWing);
  });

  // Rear sight notch + white tritium dots (center Y = 0.026 local -> 0.052 gun local!)
  const rsBase = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.014), pal.anodizedBlack);
  rsBase.position.set(0, 0.021, 0.09);
  slideGroup.add(rsBase);
  [-0.0075, 0.0075].forEach((sx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.009, 0.012), pal.anodizedBlack);
    post.position.set(sx, 0.025, 0.09);
    slideGroup.add(post);
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.0024, 0.0024, 0.002), pal.tritiumWhite);
    dot.position.set(sx, 0.026, 0.0965);
    slideGroup.add(dot);
  });

  gunGroup.add(slideGroup);

  // 3. Detachable Steel Magazine aligned inside backward-swept grip (-0.24 rad tilt) + Brass Top Round
  const magRestPos = new THREE.Vector3(0, -0.032, 0.048);
  const magGroup = new THREE.Group();
  magGroup.position.copy(magRestPos);
  const magShaft = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.092, 0.028), pal.bluedSteel);
  magShaft.position.set(0, -0.042, 0.012);
  magShaft.rotation.x = -0.24;
  magGroup.add(magShaft);
  const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.036), pal.polymer);
  magBase.position.set(0, -0.088, 0.023);
  magBase.rotation.x = -0.24;
  magGroup.add(magBase);
  const topRound = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0046, 0.028, 8), pal.brass);
  topRound.rotation.x = Math.PI / 2;
  topRound.position.set(0, 0.008, 0);
  magGroup.add(topRound);
  gunGroup.add(magGroup);

  // 4. Dual Thumbs-Forward Tactical Pistol Hands (interlocked high-tang fist grip, palms flush on grip panels)
  const rightGripX = isDeagle ? 0.032 : 0.029;
  const leftGripX = isDeagle ? -0.033 : -0.03;
  const rightHandBuild = buildTacticalHand('right', pal, [
    // Thumb seated high along right side pointing forward under slide
    { basePos: [-0.03, 0.005, 0.006], baseRot: [-0.1, -0.44, -0.08], lengths: [0.029, 0.024], radii: [0.0102, 0.0088], curls: [-0.24, -0.3], glovedSegments: 1 },
    // Index finger aligned directly across trigger guard reaching curved trigger
    { basePos: [-0.022, 0.004, -0.04], baseRot: [0.08, 0.16, 0.0], lengths: [0.034, 0.025, 0.02], radii: [0.0084, 0.0076, 0.0068], curls: [-0.24, -0.48, -0.38], glovedSegments: 1 },
    // Middle, ring & pinky wrapped tightly under trigger guard forming a solid fist around front strap
    { basePos: [-0.007, 0.001, -0.042], baseRot: [0.02, 0.02, 0.0], lengths: [0.034, 0.026, 0.02], radii: [0.0088, 0.008, 0.007], curls: [-0.76, -1.12, -0.86], glovedSegments: 1 },
    { basePos: [0.009, 0.0, -0.04], baseRot: [0.02, -0.04, 0.0], lengths: [0.032, 0.024, 0.019], radii: [0.0082, 0.0075, 0.0066], curls: [-0.8, -1.16, -0.9], glovedSegments: 1 },
    { basePos: [0.024, -0.001, -0.037], baseRot: [0.02, -0.1, 0.0], lengths: [0.026, 0.02, 0.016], radii: [0.0074, 0.0068, 0.006], curls: [-0.84, -1.18, -0.92], glovedSegments: 1 },
  ]);
  const rightArmRestPos = new THREE.Vector3(rightGripX, -0.052, 0.078);
  const rightArmRestRot = new THREE.Euler(0.22, 0.18, -1.48);
  const rightArmGroup = rightHandBuild.group;
  rightArmGroup.position.copy(rightArmRestPos);
  rightArmGroup.rotation.copy(rightArmRestRot);
  gunGroup.add(rightArmGroup);

  const leftHandBuild = buildTacticalHand('left', pal, [
    // Support thumb riding forward along left side of frame under slide stop
    { basePos: [0.03, 0.005, 0.006], baseRot: [-0.04, 0.26, 0.08], lengths: [0.03, 0.024], radii: [0.0102, 0.0088], curls: [-0.14, -0.16], glovedSegments: 1 },
    // Support fingers cupped neatly over right hand's knuckles below trigger guard (no clipping)
    { basePos: [0.022, 0.002, -0.041], baseRot: [0.0, 0.04, 0.0], lengths: [0.034, 0.025, 0.02], radii: [0.0084, 0.0076, 0.0068], curls: [-0.66, -1.0, -0.76], glovedSegments: 1 },
    { basePos: [0.007, 0.001, -0.043], baseRot: [0.0, 0.0, 0.0], lengths: [0.035, 0.027, 0.021], radii: [0.0088, 0.008, 0.007], curls: [-0.7, -1.04, -0.8], glovedSegments: 1 },
    { basePos: [-0.009, 0.0, -0.041], baseRot: [0.0, -0.05, 0.0], lengths: [0.032, 0.025, 0.019], radii: [0.0082, 0.0075, 0.0066], curls: [-0.74, -1.08, -0.82], glovedSegments: 1 },
    { basePos: [-0.024, -0.001, -0.038], baseRot: [0.0, -0.1, 0.0], lengths: [0.026, 0.02, 0.016], radii: [0.0074, 0.0068, 0.006], curls: [-0.78, -1.1, -0.84], glovedSegments: 1 },
  ]);
  const leftArmRestPos = new THREE.Vector3(leftGripX, -0.064, 0.062);
  const leftArmRestRot = new THREE.Euler(0.18, -0.22, 1.44);
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.copy(leftArmRestPos);
  leftArmGroup.rotation.copy(leftArmRestRot);
  leftArmGroup.add(leftHandBuild.group);
  gunGroup.add(leftArmGroup);

  const muzzlePoint = new THREE.Vector3(0, 0.024 * scale, -0.18 * scale);
  const muzzleFlash = createLayeredMuzzleFlash(isDeagle ? 0.95 : 0.62, false);
  muzzleFlash.position.copy(muzzlePoint);
  root.add(muzzleFlash);

  // Framed inside 54° FOV camera so full interlocking fist grip, knuckles & wrist cuff are clearly visible
  const hipOffset = new THREE.Vector3(
    isDeagle ? 0.165 : 0.155,
    isDeagle ? -0.095 : -0.084,
    isDeagle ? -0.49 : -0.44,
  );
  const hipRotOffset = new THREE.Euler(0.03, 0.13, -0.04);
  // 3-dot tritium sights sit at exact Y = 0.052 * scale -> adsOffset.y centers sights on screen!
  const adsOffset = new THREE.Vector3(0, -0.052 * scale, -0.31 * scale);
  const ejectPort = new THREE.Vector3(0.036 * scale, 0.028 * scale, -0.035 * scale);

  root.position.copy(hipOffset);
  root.rotation.copy(hipRotOffset);

  return {
    root,
    gunGroup,
    muzzleFlash,
    muzzlePoint,
    bolt: slideGroup,
    boltRestZ,
    boltCatch: slideStopPivot,
    boltCatchRestRotX: 0,
    hammer: hammerPivot,
    hammerRestRotX,
    barrelGroup,
    barrelRestZ,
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
    ejectPort,
    adsOffset,
    hipOffset,
    hipRotOffset,
    isHeroRig: true,
  };
}

export function createKnifeHeroViewModel(vsPbr: VerticalSlicePbrLibrary): HeroWeaponRig {
  const root = new THREE.Group();
  const pal = createWeaponPalette(vsPbr);

  const gunGroup = new THREE.Group();
  root.add(gunGroup);

  // Fullered Tanto / Bowie Tactical Blade (beveled edge extrusion)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.014);
  bladeShape.lineTo(-0.145, -0.015);
  bladeShape.lineTo(-0.195, -0.002);
  bladeShape.lineTo(-0.175, 0.014);
  bladeShape.lineTo(0, 0.016);
  bladeShape.closePath();
  const blade = new THREE.Mesh(makeExtrude(bladeShape, 0.0036, 0.0018, 0.0018, 8), pal.brushedChrome);
  blade.rotation.y = Math.PI / 2;
  blade.position.set(0, 0.002, -0.015);
  gunGroup.add(blade);

  // Fuller blood-groove accent
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.0045, 0.115), pal.parkerized);
  fuller.position.set(0, 0.008, -0.09);
  gunGroup.add(fuller);

  // Anodized steel crossguard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.056, 0.012), pal.anodizedBlack);
  guard.position.set(0, 0.002, -0.01);
  gunGroup.add(guard);

  // Contoured textured polymer handle + tang rivets + pommel skull-crusher
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.125, 10), pal.polymer);
  handle.rotation.x = Math.PI / 2;
  handle.scale.set(0.82, 1.0, 1.25);
  handle.position.set(0, 0, 0.058);
  gunGroup.add(handle);
  addPinRow(
    gunGroup,
    [
      [0, 0, 0.032],
      [0, 0, 0.064],
      [0, 0, 0.096],
    ],
    0.0024,
    0.025,
    pal.brushedChrome,
    'x',
  );
  // Serrated tactical spine teeth along blade back
  for (let t = 0; t < 5; t++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.0042, 0.0055, 0.006), pal.parkerized);
    tooth.position.set(0, 0.0175, -0.036 - t * 0.013);
    tooth.rotation.x = 0.35;
    gunGroup.add(tooth);
  }

  const pommel = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.022, 6), pal.parkerized);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0, 0.13);
  gunGroup.add(pommel);

  // Braided paracord lanyard ring & hanging cord tail
  const lanyardRing = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0022, 6, 14), pal.brushedChrome);
  lanyardRing.rotation.y = Math.PI / 2;
  lanyardRing.position.set(0, -0.002, 0.144);
  const cordA = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0026, 0.044, 6), pal.olivePolymer);
  cordA.position.set(-0.004, -0.022, 0.152);
  cordA.rotation.x = -0.35;
  const cordB = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0026, 0.04, 6), pal.olivePolymer);
  cordB.position.set(0.004, -0.02, 0.15);
  cordB.rotation.x = -0.28;
  gunGroup.add(lanyardRing, cordA, cordB);

  // Gloved Right Hand wrapping knife handle tightly (palm faces -X, negative curls)
  const rightHandBuild = buildTacticalHand('right', pal, [
    { basePos: [-0.03, 0.006, 0.008], baseRot: [-0.14, -0.62, -0.18], lengths: [0.03, 0.025], radii: [0.0105, 0.009], curls: [-0.36, -0.45], glovedSegments: 1 },
    { basePos: [-0.022, 0.002, -0.04], baseRot: [0.0, 0.04, 0.0], lengths: [0.035, 0.026, 0.021], radii: [0.0088, 0.008, 0.007], curls: [-0.78, -1.12, -0.82], glovedSegments: 1 },
    { basePos: [-0.006, 0.002, -0.042], baseRot: [0.0, 0.0, 0.0], lengths: [0.036, 0.028, 0.022], radii: [0.0092, 0.0084, 0.0074], curls: [-0.82, -1.16, -0.86], glovedSegments: 1 },
    { basePos: [0.01, 0.001, -0.041], baseRot: [0.0, -0.05, 0.0], lengths: [0.034, 0.026, 0.02], radii: [0.0086, 0.0078, 0.007], curls: [-0.84, -1.18, -0.88], glovedSegments: 1 },
    { basePos: [0.024, 0.0, -0.038], baseRot: [0.0, -0.1, 0.0], lengths: [0.028, 0.021, 0.017], radii: [0.0076, 0.007, 0.0062], curls: [-0.86, -1.2, -0.9], glovedSegments: 1 },
  ]);
  const rightArmRestPos = new THREE.Vector3(0.026, -0.008, 0.074);
  const rightArmRestRot = new THREE.Euler(0.14, 0.16, -1.48);
  const rightArmGroup = rightHandBuild.group;
  rightArmGroup.position.copy(rightArmRestPos);
  rightArmGroup.rotation.copy(rightArmRestRot);
  gunGroup.add(rightArmGroup);

  const muzzleFlash = new THREE.Group();
  muzzleFlash.visible = false;

  const hipOffset = new THREE.Vector3(0.24, -0.2, -0.36);
  const hipRotOffset = new THREE.Euler(0.18, 0.25, 0.35);
  const adsOffset = new THREE.Vector3(0.14, -0.16, -0.3);

  root.position.copy(hipOffset);
  root.rotation.copy(hipRotOffset);

  return {
    root,
    gunGroup,
    muzzleFlash,
    muzzlePoint: new THREE.Vector3(0, 0, -0.22),
    rightArmGroup,
    rightArmRestPos,
    rightArmRestRot,
    ejectPort: new THREE.Vector3(0, 0, 0),
    adsOffset,
    hipOffset,
    hipRotOffset,
    isHeroRig: true,
  };
}
