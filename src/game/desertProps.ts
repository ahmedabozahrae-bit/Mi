import * as THREE from 'three';
import type { PbrMaterialSet } from './pbrTextures';

export function pbrMatFromSet(
  set: PbrMaterialSet,
  roughness = 1.0,
  metalness = 0.02,
  normalScale = 1.0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: set.map,
    normalMap: set.normalMap,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: set.roughnessMap,
    roughness,
    metalnessMap: set.metalnessMap,
    metalness,
  });
}

/**
 * Extruded arched header lintel (North African / Middle Eastern architectural opening).
 * Purely visual — sits above or flush around existing solid wall colliders.
 */
export function addArchedPortal(
  parent: THREE.Group,
  spanWidth: number,
  totalHeight: number,
  archSpringY: number,
  depth: number,
  x: number,
  z: number,
  yaw: number,
  wallMat: THREE.Material,
  trimMat: THREE.Material,
): void {
  const hw = spanWidth / 2;
  const openingW = spanWidth * 0.56;
  const ohw = openingW / 2;
  const r = ohw;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-ohw, 0);
  shape.lineTo(-ohw, archSpringY);
  // Subtle pointed arch curve
  shape.absarc(0, archSpringY, r, Math.PI, 0, true);
  shape.lineTo(ohw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, totalHeight);
  shape.lineTo(-hw, totalHeight);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depth / 2);

  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;

  const archMesh = new THREE.Mesh(geo, wallMat);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  g.add(archMesh);

  // Decorative cornice cap
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 0.36, 0.24, depth + 0.28), trimMat);
  cornice.position.set(0, totalHeight + 0.12, 0);
  cornice.castShadow = true;
  cornice.receiveShadow = true;
  g.add(cornice);

  parent.add(g);
}

/**
 * Recessed carved geometric arabesque panel framed on a wall face.
 */
export function addArabesquePanel(
  parent: THREE.Group,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  ry: number,
  panelMat: THREE.Material,
  frameMat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;

  const backing = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), panelMat);
  backing.receiveShadow = true;
  g.add(backing);

  const t = 0.09;
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + t * 2, t, 0.12), frameMat);
  top.position.set(0, h / 2 + t / 2, 0.02);
  top.castShadow = true;
  const bot = top.clone();
  bot.position.y = -h / 2 - t / 2;
  const left = new THREE.Mesh(new THREE.BoxGeometry(t, h, 0.12), frameMat);
  left.position.set(-w / 2 - t / 2, 0, 0.02);
  left.castShadow = true;
  const right = left.clone();
  right.position.x = w / 2 + t / 2;
  g.add(top, bot, left, right);

  parent.add(g);
}

/**
 * Window recess with dark interior + double louvered wooden shutters.
 */
export function addLouveredWindow(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  ry: number,
  shutterMat: THREE.Material,
  frameMat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;

  const dark = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.25, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x1e1812, roughness: 0.96, metalness: 0.02 }),
  );
  g.add(dark);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.22), frameMat);
  sill.position.set(0, -0.66, 0.06);
  sill.castShadow = true;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 0.18), frameMat);
  lintel.position.set(0, 0.68, 0.05);
  lintel.castShadow = true;
  g.add(sill, lintel);

  // Open flanking wooden shutters
  const shGeo = new THREE.BoxGeometry(0.46, 1.22, 0.055);
  const shL = new THREE.Mesh(shGeo, shutterMat);
  shL.position.set(-0.7, 0, 0.08);
  shL.rotation.y = 0.22;
  shL.castShadow = true;
  const shR = new THREE.Mesh(shGeo, shutterMat);
  shR.position.set(0.7, 0, 0.08);
  shR.rotation.y = -0.22;
  shR.castShadow = true;
  g.add(shL, shR);

  parent.add(g);
}

/**
 * Draped cloth awning with true catenary sag & support poles.
 */
export function addSaggingAwning(
  parent: THREE.Group,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  clothMat: THREE.Material,
  timberMat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;

  const segX = 10;
  const segZ = 8;
  const plane = new THREE.PlaneGeometry(w, d, segX, segZ);
  plane.rotateX(-Math.PI / 2);
  const pos = plane.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const nx = px / (w / 2); // -1..1
    const nz = pz / (d / 2); // -1..1
    // Gentle catenary drape sagging between corner ropes
    const sag = (1 - nx * nx * 0.6) * (1 - nz * nz * 0.85) * 0.32;
    const tilt = pz * 0.04;
    pos.setY(i, -sag - tilt);
  }
  plane.computeVertexNormals();

  const canopy = new THREE.Mesh(plane, clothMat);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  g.add(canopy);

  // Wooden front/back beam poles grounded to y=0
  const poleH = y;
  const poleGeo = new THREE.CylinderGeometry(0.085, 0.1, poleH, 8);
  [
    [-w / 2 + 0.12, -d / 2 + 0.12],
    [w / 2 - 0.12, -d / 2 + 0.12],
    [-w / 2 + 0.12, d / 2 - 0.12],
    [w / 2 - 0.12, d / 2 - 0.12],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(poleGeo, timberMat);
    p.position.set(px, -poleH / 2, pz);
    p.castShadow = true;
    p.receiveShadow = true;
    g.add(p);
  });

  // Crossbar rafters
  const barGeo = new THREE.CylinderGeometry(0.06, 0.06, w + 0.35, 7);
  barGeo.rotateZ(Math.PI / 2);
  [-d / 2 + 0.12, d / 2 - 0.12].forEach((pz) => {
    const bar = new THREE.Mesh(barGeo, timberMat);
    bar.position.set(0, 0.02, pz);
    bar.castShadow = true;
    g.add(bar);
  });

  parent.add(g);
}

/**
 * Strapped steel pipe bundle resting on a slatted wooden pallet.
 */
export function addPalletPipeBundle(
  parent: THREE.Group,
  x: number,
  z: number,
  yaw: number,
  woodMat: THREE.Material,
  pipeMat: THREE.Material,
  strapMat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;

  // Pallet skids & top slats
  const skidGeo = new THREE.BoxGeometry(2.1, 0.12, 0.14);
  [-0.56, 0, 0.56].forEach((sz) => {
    const skid = new THREE.Mesh(skidGeo, woodMat);
    skid.position.set(0, 0.06, sz);
    skid.castShadow = true;
    skid.receiveShadow = true;
    g.add(skid);
  });
  const slatGeo = new THREE.BoxGeometry(0.22, 0.04, 1.32);
  for (let sx = -0.88; sx <= 0.9; sx += 0.29) {
    const slat = new THREE.Mesh(slatGeo, woodMat);
    slat.position.set(sx, 0.14, 0);
    slat.castShadow = true;
    slat.receiveShadow = true;
    g.add(slat);
  }

  // Bundled hollow-looking steel pipes (3 bottom, 2 top)
  const pipeGeo = new THREE.CylinderGeometry(0.14, 0.14, 2.35, 12);
  pipeGeo.rotateZ(Math.PI / 2);
  const endGeo = new THREE.CircleGeometry(0.105, 12);
  const darkHoleMat = new THREE.MeshBasicMaterial({ color: 0x101214 });

  const pipePos: [number, number][] = [
    [-0.29, 0.3],
    [0, 0.3],
    [0.29, 0.3],
    [-0.145, 0.54],
    [0.145, 0.54],
  ];
  pipePos.forEach(([pz, py]) => {
    const pipe = new THREE.Mesh(pipeGeo, pipeMat);
    pipe.position.set(0, py, pz);
    pipe.castShadow = true;
    pipe.receiveShadow = true;
    g.add(pipe);

    [-1.178, 1.178].forEach((ex) => {
      const hole = new THREE.Mesh(endGeo, darkHoleMat);
      hole.position.set(ex, py, pz);
      hole.rotation.y = ex > 0 ? Math.PI / 2 : -Math.PI / 2;
      g.add(hole);
    });
  });

  // Two dark steel/fabric tie-down straps wrapping around bundle
  const strapGeo = new THREE.BoxGeometry(0.06, 0.52, 0.88);
  [-0.58, 0.58].forEach((sx) => {
    const strap = new THREE.Mesh(strapGeo, strapMat);
    strap.position.set(sx, 0.41, 0);
    g.add(strap);
  });

  parent.add(g);
}

/**
 * Tubular steel scaffolding frame beside desert watchtower.
 */
export function addScaffolding(
  parent: THREE.Group,
  x: number,
  z: number,
  yaw: number,
  levels: number,
  steelMat: THREE.Material,
  plankMat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;

  const w = 2.6;
  const d = 1.05;
  const hLevel = 1.85;
  const totalH = levels * hLevel + 0.9;

  const postGeo = new THREE.CylinderGeometry(0.036, 0.036, totalH, 6);
  [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(postGeo, steelMat);
    p.position.set(px, totalH / 2, pz);
    p.castShadow = true;
    g.add(p);
  });

  const hBarGeo = new THREE.CylinderGeometry(0.026, 0.026, w, 6);
  hBarGeo.rotateZ(Math.PI / 2);
  const deckGeo = new THREE.BoxGeometry(w - 0.08, 0.07, d - 0.12);

  for (let i = 1; i <= levels; i++) {
    const y = i * hLevel;
    [-d / 2, d / 2].forEach((pz) => {
      const bar = new THREE.Mesh(hBarGeo, steelMat);
      bar.position.set(0, y, pz);
      g.add(bar);
    });
    const deck = new THREE.Mesh(deckGeo, plankMat);
    deck.position.set(0, y + 0.04, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);
  }

  parent.add(g);
}

/**
 * Date palm tree with curved ringed trunk and layered arching fronds.
 */
export function addPalmTree(
  parent: THREE.Group,
  x: number,
  z: number,
  height: number,
  leanX: number,
  leanZ: number,
  barkMat: THREE.Material,
  frondTex: THREE.CanvasTexture,
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.25, height * 0.35, leanZ * 0.25),
    new THREE.Vector3(leanX * 0.65, height * 0.72, leanZ * 0.65),
    new THREE.Vector3(leanX, height, leanZ),
  ]);
  const trunkGeo = new THREE.TubeGeometry(curve, 12, 0.28, 8, false);
  // Slight taper from base to crown
  const pos = trunkGeo.attributes.position as THREE.BufferAttribute;
  const pt = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
    const t = Math.min(1, Math.max(0, v.y / height));
    curve.getPoint(t, pt);
    const scale = 1.25 - t * 0.42;
    pos.setXYZ(i, pt.x + (v.x - pt.x) * scale, pt.y + (v.y - pt.y) * scale, pt.z + (v.z - pt.z) * scale);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(leanX, height, leanZ);

  const frondMat = new THREE.MeshStandardMaterial({
    map: frondTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.02,
  });

  // Curved arching frond blade geometry
  const makeFrondGeo = (length: number, width: number, droop: number) => {
    const geo = new THREE.PlaneGeometry(width, length, 2, 8);
    geo.translate(0, length / 2, 0);
    const fp = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < fp.count; i++) {
      const fx = fp.getX(i);
      const fy = fp.getY(i);
      const t = fy / length;
      const archY = Math.sin(t * Math.PI * 0.65) * 0.6 - t * t * droop;
      const archZ = t * length;
      const vFold = Math.abs(fx) * 0.16;
      fp.setXYZ(i, fx, archY - vFold, archZ);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const upperGeo = makeFrondGeo(3.6, 1.45, 1.5);
  const lowerGeo = makeFrondGeo(4.1, 1.65, 2.5);

  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(upperGeo, frondMat);
    f.rotation.y = (i / 6) * Math.PI * 2 + 0.2;
    f.rotation.x = -0.35;
    f.castShadow = true;
    crown.add(f);
  }
  for (let i = 0; i < 7; i++) {
    const f = new THREE.Mesh(lowerGeo, frondMat);
    f.rotation.y = (i / 7) * Math.PI * 2;
    f.rotation.x = 0.12;
    f.castShadow = true;
    crown.add(f);
  }

  g.add(crown);
  parent.add(g);
}

/**
 * Drooping catenary overhead utility cable strung between two world points.
 */
export function addOverheadCable(
  parent: THREE.Group,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  sag: number,
  mat: THREE.Material,
): void {
  const mid = new THREE.Vector3().lerpVectors(p1, p2, 0.5);
  mid.y -= sag;
  const q1 = new THREE.Vector3().lerpVectors(p1, p2, 0.25);
  q1.y -= sag * 0.72;
  const q2 = new THREE.Vector3().lerpVectors(p1, p2, 0.75);
  q2.y -= sag * 0.72;
  const curve = new THREE.CatmullRomCurve3([p1, q1, mid, q2, p2]);
  const geo = new THREE.TubeGeometry(curve, 16, 0.032, 5, false);
  const cable = new THREE.Mesh(geo, mat);
  parent.add(cable);
}
