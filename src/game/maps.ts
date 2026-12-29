import * as THREE from 'three';
import type { MapId, PickupType, SurfaceType } from './types';
import type { PbrPair, TextureLibrary } from './textures';
import type { VerticalSlicePbrLibrary } from './pbrTextures';
import {
  addArabesquePanel,
  addArchedPortal,
  addLouveredWindow,
  addOverheadCable,
  addPalletPipeBundle,
  addPalmTree,
  addSaggingAwning,
  addScaffolding,
  pbrMatFromSet,
} from './desertProps';
import { createCommsTerminalModel, createTacticalBuggyModel } from './pickupsAndProps';

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface BuiltMap {
  id: MapId;
  group: THREE.Group;
  colliders: AABB[];
  bulletMeshes: THREE.Mesh[];
  spawnPoints: THREE.Vector3[];
  zombieSpawns: THREE.Vector3[];
  waypoints: THREE.Vector3[];
  pickupSpawns: { pos: THREE.Vector3; type: PickupType }[];
  arenaHalfSize: number;
  skyTexture: THREE.CanvasTexture;
  fogColor: number;
  fogDensity: number;
  orbitTarget: THREE.Vector3;
  orbitRadius: number;
  orbitHeight: number;
  sunDir?: THREE.Vector3;
  sunColor?: number;
  hemiSkyColor?: number;
  hemiGroundColor?: number;
  isIndoor?: boolean;
}

function pbrMat(
  pair: PbrPair,
  roughness: number,
  metalness: number,
  bumpScale = 0.06,
  envMapIntensity = 1.0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: pair.map,
    bumpMap: pair.bumpMap,
    bumpScale,
    roughnessMap: pair.roughnessMap,
    roughness: pair.roughnessMap ? Math.min(1.0, roughness + 0.08) : roughness,
    metalness,
    envMapIntensity,
  });
}

function makeSunFlareTexture(withRays: boolean): THREE.CanvasTexture {
  const sz = 512;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d')!;
  const half = sz / 2;

  const g = ctx.createRadialGradient(half, half, 4, half, half, half);
  if (withRays) {
    g.addColorStop(0.0, 'rgba(255,255,248,1.0)');
    g.addColorStop(0.08, 'rgba(255,245,204,0.95)');
    g.addColorStop(0.22, 'rgba(255,214,132,0.52)');
    g.addColorStop(0.5, 'rgba(255,196,108,0.16)');
    g.addColorStop(1.0, 'rgba(255,180,85,0)');
  } else {
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.2, 'rgba(255,248,215,0.88)');
    g.addColorStop(0.45, 'rgba(255,222,148,0.34)');
    g.addColorStop(1.0, 'rgba(255,200,115,0)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, sz, sz);

  if (withRays) {
    ctx.save();
    ctx.translate(half, half);
    // Primary sharp starburst spikes + softer wide god-ray fans
    const spikes = 16;
    for (let i = 0; i < spikes; i++) {
      const ang = (i / spikes) * Math.PI * 2 + (i % 2 === 0 ? 0.04 : -0.02);
      const isMajor = i % 2 === 0;
      const len = isMajor ? half * 0.98 : half * 0.72;
      const w = isMajor ? 22 : 12;
      ctx.rotate(ang);
      const rg = ctx.createLinearGradient(0, 0, len, 0);
      rg.addColorStop(0.0, isMajor ? 'rgba(255,254,240,0.88)' : 'rgba(255,242,200,0.55)');
      rg.addColorStop(0.32, isMajor ? 'rgba(255,226,158,0.36)' : 'rgba(255,214,135,0.2)');
      rg.addColorStop(1.0, 'rgba(255,205,120,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, -w * 0.45);
      ctx.lineTo(len, 0);
      ctx.lineTo(0, w * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.rotate(-ang);
    }
    // Subtle warm anamorphic horizontal streak
    const horz = ctx.createLinearGradient(-half, 0, half, 0);
    horz.addColorStop(0.0, 'rgba(255,228,175,0)');
    horz.addColorStop(0.38, 'rgba(255,236,195,0.22)');
    horz.addColorStop(0.5, 'rgba(255,255,245,0.72)');
    horz.addColorStop(0.62, 'rgba(255,236,195,0.22)');
    horz.addColorStop(1.0, 'rgba(255,228,175,0)');
    ctx.fillStyle = horz;
    ctx.fillRect(-half, -10, sz, 20);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSunbeamShaftTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const vg = ctx.createLinearGradient(0, 0, 0, h);
  vg.addColorStop(0.0, 'rgba(255,248,215,0.0)');
  vg.addColorStop(0.18, 'rgba(255,240,185,0.52)');
  vg.addColorStop(0.62, 'rgba(255,224,148,0.24)');
  vg.addColorStop(1.0, 'rgba(255,212,126,0.0)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // Soft horizontal fade at beam edges
  const hg = ctx.createLinearGradient(0, 0, w, 0);
  hg.addColorStop(0.0, 'rgba(0,0,0,1)');
  hg.addColorStop(0.25, 'rgba(0,0,0,0)');
  hg.addColorStop(0.75, 'rgba(0,0,0,0)');
  hg.addColorStop(1.0, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addSolarRig(group: THREE.Group, sunPos: THREE.Vector3, isDesert: boolean, isSoftwareGl: boolean): void {
  const dir = sunPos.clone().normalize();
  const dist = 112;
  const anchor = dir.clone().multiplyScalar(dist);

  // Intense white-gold glowing solar core sprite
  const coreTex = makeSunFlareTexture(false);
  const coreMat = new THREE.SpriteMaterial({
    map: coreTex,
    color: isDesert ? 0xfff8dc : 0xfffbe8,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
    opacity: 0.98,
  });
  const coreSprite = new THREE.Sprite(coreMat);
  coreSprite.position.copy(anchor);
  coreSprite.scale.setScalar(isDesert ? 28 : 24);
  group.add(coreSprite);

  // Wide radiant starburst rays + horizontal anamorphic lens flare
  const rayTex = makeSunFlareTexture(true);
  const rayMat = new THREE.SpriteMaterial({
    map: rayTex,
    color: isDesert ? 0xffefc0 : 0xfff3d4,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
    opacity: 0.78,
  });
  const raySprite = new THREE.Sprite(rayMat);
  raySprite.position.copy(anchor);
  raySprite.scale.setScalar(isDesert ? 74 : 66);
  group.add(raySprite);

  // Diagonal volumetric sunbeam shafts cutting across the arena from the sun direction
  if (!isSoftwareGl) {
    const beamTex = makeSunbeamShaftTexture();
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: isDesert ? 0xffe6a8 : 0xfff0c8,
      transparent: true,
      opacity: isDesert ? 0.115 : 0.088,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });

    const up = new THREE.Vector3(0, 1, 0);
    const beamQuat = new THREE.Quaternion().setFromUnitVectors(up, dir);
    const spots: [number, number, number, number][] = [
      [0, 0, 5.5, 44],
      [-9, -6, 4.4, 42],
      [10, 7, 4.8, 42],
      [-14, 10, 4.0, 40],
      [12, -11, 4.2, 40],
      [2, -15, 3.8, 38],
    ];
    for (const [ox, oz, w, len] of spots) {
      const geo = new THREE.PlaneGeometry(w, len);
      const meshA = new THREE.Mesh(geo, beamMat);
      meshA.position.set(ox + dir.x * 14, len * 0.36, oz + dir.z * 14);
      meshA.quaternion.copy(beamQuat);
      group.add(meshA);

      // Crossed perpendicular sheet so shaft stays softly visible from every angle
      const meshB = new THREE.Mesh(geo, beamMat);
      meshB.position.copy(meshA.position);
      meshB.quaternion.copy(beamQuat);
      meshB.rotateY(Math.PI * 0.5);
      group.add(meshB);
    }
  }
}

function rockHash(x: number, y: number, z: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Watertight angular fractured rock geometry with razor-sharp chiseled facets (no tearing).
 */
function createSharpRockGeo(seed: number, rx: number, ry: number, rz: number, detail = 1): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(1, detail);
  const pos = base.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // Quantize key so coincident vertices displace identically -> watertight!
    const kx = Math.round(vx * 100);
    const ky = Math.round(vy * 100);
    const kz = Math.round(vz * 100);
    const h1 = rockHash(kx, ky, kz, seed);
    const h2 = rockHash(kx, ky, kz, seed + 17.3);
    // Sharp ridge folding creates angular cleaved rock planes & pointed corners
    const ridge = Math.abs(Math.sin(vx * 3.1 + vy * 2.4 + seed) * Math.cos(vz * 2.9 - vy * 1.7));
    const scale = 0.68 + h1 * 0.42 + ridge * 0.36 - (h2 > 0.72 ? 0.18 : 0);
    let nx = vx * scale * rx;
    let ny = vy * scale * ry;
    let nz = vz * scale * rz;
    // Slight angular top peak tapering for dramatic jagged silhouette
    if (ny > 0) {
      const taper = 1 - Math.min(0.45, (ny / Math.max(0.2, ry)) * 0.28);
      nx *= taper;
      nz *= taper;
    } else {
      // Flattened bottom so rock seats firmly on the ground
      ny = Math.max(-ry * 0.24, ny * 0.45);
    }
    pos.setXYZ(i, nx, ny, nz);
  }
  const faceted = base.toNonIndexed();
  base.dispose();
  faceted.computeVertexNormals();
  return faceted;
}

/**
 * Tall tilted razor-edged rock splinter shard (chiseled crystal/granite spire).
 */
function createSharpShardGeo(seed: number, r: number, h: number): THREE.BufferGeometry {
  const sides = 5 + (Math.floor(rockHash(1, 2, 3, seed) * 2));
  const geo = new THREE.CylinderGeometry(r * 0.12, r, h, sides, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const kx = Math.round(vx * 100);
    const ky = Math.round(vy * 100);
    const kz = Math.round(vz * 100);
    const n = rockHash(kx, ky, kz, seed + 5.7);
    const lean = (vy / h) * r * (rockHash(2, 3, 4, seed) - 0.5) * 0.7;
    if (vy > h * 0.45) {
      // Chiseled sharp wedge tip
      pos.setXYZ(i, vx * 0.5 + lean, vy + n * h * 0.16, vz * 0.5);
    } else {
      const mul = 0.78 + n * 0.48;
      pos.setXYZ(i, vx * mul + lean, vy, vz * mul);
    }
  }
  const faceted = geo.toNonIndexed();
  geo.dispose();
  faceted.computeVertexNormals();
  return faceted;
}

function makeSharpRockMaterials(
  vsPbr: VerticalSlicePbrLibrary | undefined,
  tintHex: number,
  glintHex: number,
): { rockMat: THREE.MeshStandardMaterial; glintMat: THREE.MeshStandardMaterial } {
  const rockMat = vsPbr
    ? new THREE.MeshStandardMaterial({
        color: tintHex,
        map: vsPbr.sharpRock.map,
        normalMap: vsPbr.sharpRock.normalMap,
        normalScale: new THREE.Vector2(1.85, 1.85),
        roughnessMap: vsPbr.sharpRock.roughnessMap,
        roughness: 0.76,
        metalness: 0.18,
        flatShading: true,
        envMapIntensity: 1.78,
      })
    : new THREE.MeshStandardMaterial({
        color: tintHex,
        roughness: 0.52,
        metalness: 0.22,
        flatShading: true,
        envMapIntensity: 1.65,
      });

  // High-gloss crystalline mineral splinter material catching sharp sunlight sparkles
  const glintMat = new THREE.MeshStandardMaterial({
    color: glintHex,
    roughness: 0.16,
    metalness: 0.48,
    flatShading: true,
    envMapIntensity: 2.35,
  });

  return { rockMat, glintMat };
}

function addSharpRockCluster(
  group: THREE.Group,
  x: number,
  z: number,
  scale: number,
  rockMat: THREE.MeshStandardMaterial,
  glintMat: THREE.MeshStandardMaterial,
  seed: number,
  isSoftwareGl: boolean,
  includeScree = true,
): void {
  const cast = !isSoftwareGl && scale >= 0.65;
  const cluster = new THREE.Group();
  cluster.position.set(x, 0, z);

  // Main hero jagged angular boulder
  const mainGeo = createSharpRockGeo(seed, 0.92 * scale, 0.72 * scale, 0.78 * scale, 1);
  const main = new THREE.Mesh(mainGeo, rockMat);
  main.position.set(0, 0.16 * scale, 0);
  main.rotation.y = rockHash(1, 0, 1, seed) * Math.PI * 2;
  main.castShadow = cast;
  main.receiveShadow = true;
  cluster.add(main);

  // 2–3 flanking sharp splinter rock shards jutting diagonally outward
  const shardCount = scale >= 1.2 ? 3 : 2;
  for (let i = 0; i < shardCount; i++) {
    const ang = (i / shardCount) * Math.PI * 2 + rockHash(i, 2, 1, seed) * 1.1;
    const dist = (0.48 + rockHash(i, 3, 2, seed) * 0.42) * scale;
    const h = (0.68 + rockHash(i, 4, 3, seed) * 0.62) * scale;
    const r = (0.24 + rockHash(i, 5, 4, seed) * 0.2) * scale;
    const isGlint = i === 0;
    const shard = new THREE.Mesh(createSharpShardGeo(seed + i * 7.1, r, h), isGlint ? glintMat : rockMat);
    shard.position.set(Math.cos(ang) * dist, h * 0.24, Math.sin(ang) * dist);
    shard.rotation.set(
      (rockHash(i, 6, 1, seed) - 0.5) * 0.52,
      ang,
      (rockHash(i, 7, 2, seed) - 0.5) * 0.58,
    );
    shard.castShadow = cast;
    shard.receiveShadow = true;
    cluster.add(shard);
  }

  // Scattered sharp scree gravel chips around base for grounded micro-detail
  if (includeScree) {
    const chipGeo = createSharpRockGeo(seed + 41, 0.16 * scale, 0.1 * scale, 0.14 * scale, 0);
    const chips = 5;
    for (let c = 0; c < chips; c++) {
      const ca = (c / chips) * Math.PI * 2 + rockHash(c, 8, 9, seed) * 0.9;
      const cd = (0.78 + rockHash(c, 9, 8, seed) * 0.72) * scale;
      const chip = new THREE.Mesh(chipGeo, c % 2 === 0 ? rockMat : glintMat);
      chip.position.set(Math.cos(ca) * cd, 0.04 * scale, Math.sin(ca) * cd);
      chip.rotation.set(rockHash(c, 1, 5, seed) * 0.6, ca, rockHash(c, 5, 1, seed) * 0.6);
      const cs = 0.65 + rockHash(c, 4, 9, seed) * 0.75;
      chip.scale.setScalar(cs);
      chip.receiveShadow = true;
      cluster.add(chip);
    }
  }

  group.add(cluster);
}

/**
 * Lightweight low-poly distant rock silhouette placed outside the playable arena.
 * Zero extra shards, zero scree, zero normal/roughness maps, and no shadow casting.
 */
function addOuterRockSilhouette(
  group: THREE.Group,
  x: number,
  z: number,
  scale: number,
  mat: THREE.Material,
  seed: number,
): void {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const m = new THREE.Mesh(geo, mat);
  const hScale = scale * (0.58 + rockHash(1, 2, 3, seed) * 0.24);
  m.position.set(x, hScale * 0.3, z);
  m.scale.set(
    scale * (0.9 + rockHash(2, 1, 3, seed) * 0.35),
    hScale,
    scale * (0.85 + rockHash(3, 1, 2, seed) * 0.35),
  );
  m.rotation.y = rockHash(4, 2, 1, seed) * Math.PI * 2;
  m.castShadow = false;
  m.receiveShadow = false;
  group.add(m);
}

function configureDirectionalShadow(
  light: THREE.DirectionalLight,
  shadowMapSize: number,
  isSoftwareGl: boolean,
  bounds = 32,
): void {
  const useShadows = !isSoftwareGl && shadowMapSize > 0;
  light.castShadow = useShadows;
  if (!useShadows) return;
  light.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  light.shadow.camera.left = -bounds;
  light.shadow.camera.right = bounds;
  light.shadow.camera.top = bounds;
  light.shadow.camera.bottom = -bounds;
  light.shadow.camera.near = 6;
  light.shadow.camera.far = 108;
  light.shadow.bias = -0.00018;
  light.shadow.normalBias = 0.011;
  light.shadow.radius = 0.85;
  light.shadow.camera.updateProjectionMatrix();
}

interface MapBuilderHelpers {
  addSolidBox: (
    w: number,
    h: number,
    d: number,
    x: number,
    z: number,
    mat: THREE.Material,
    baseY?: number,
    castShadow?: boolean,
    surface?: SurfaceType,
  ) => THREE.Mesh;
  addVisualBox: (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    ry?: number,
    castShadow?: boolean,
  ) => THREE.Mesh;
  addBorderFence: (half: number, height: number, mat: THREE.Material, capMat: THREE.Material, surface?: SurfaceType) => void;
  addSandbagWall: (x: number, z: number, count: number, horiz: boolean, mat: THREE.Material) => void;
  addTireStack: (x: number, z: number, count: number) => void;
  addFloodlightTower: (x: number, z: number, yaw: number, steelMat: THREE.Material, isNight: boolean) => void;
  addDrumCluster: (coords: [number, number][], drumMat: THREE.Material, isSoftwareGl: boolean) => void;
}

function makeHelpers(
  group: THREE.Group,
  colliders: AABB[],
  bulletMeshes: THREE.Mesh[],
  contactShadowTex: THREE.CanvasTexture,
): MapBuilderHelpers {
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.56,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const addBaseAo = (w: number, d: number, x: number, z: number, pad = 0.65) => {
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(w + pad, d + pad), contactShadowMat);
    ao.rotation.x = -Math.PI / 2;
    ao.position.set(x, 0.022, z);
    group.add(ao);
  };

  const addSolidBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    z: number,
    mat: THREE.Material,
    baseY = 0,
    castShadow = true,
    surface: SurfaceType = 'stone',
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, baseY + h / 2, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.userData.surface = surface;
    group.add(mesh);
    bulletMeshes.push(mesh);
    if (baseY === 0 && w <= 12 && d <= 12) {
      addBaseAo(w, d, x, z, 0.72);
    }
    // Add subtle iron corner brackets & top/bottom framing rails on compact wooden crates so they never read as plain boxes
    if (surface === 'wood' && w <= 3.6 && h <= 3.2 && d <= 3.6 && w >= 0.9 && d >= 0.9) {
      const ironMat = new THREE.MeshStandardMaterial({ color: 0x26282a, roughness: 0.42, metalness: 0.84 });
      const bThick = 0.08;
      const bLen = Math.min(0.28, Math.min(w, h, d) * 0.25);
      const cy = baseY + h / 2;
      [-1, 1].forEach((sx) => {
        [-1, 1].forEach((sz) => {
          [-1, 1].forEach((sy) => {
            const cap = new THREE.Mesh(new THREE.BoxGeometry(bLen, bThick, bThick), ironMat);
            cap.position.set(x + sx * (w / 2 - bLen * 0.44), cy + sy * (h / 2 - bThick * 0.4), z + sz * (d / 2 + 0.008));
            group.add(cap);
            const capZ = new THREE.Mesh(new THREE.BoxGeometry(bThick, bThick, bLen), ironMat);
            capZ.position.set(x + sx * (w / 2 + 0.008), cy + sy * (h / 2 - bThick * 0.4), z + sz * (d / 2 - bLen * 0.44));
            group.add(capZ);
          });
        });
      });
      // Vertical steel tie straps wrapping crate body
      [-w * 0.3, w * 0.3].forEach((ox) => {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.055, h + 0.02, d + 0.025), ironMat);
        band.position.set(x + ox, cy, z);
        group.add(band);
      });
    }
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: baseY,
      maxY: baseY + h,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
    return mesh;
  };

  const addVisualBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    ry = 0,
    castShadow = false,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    if (ry) mesh.rotation.y = ry;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const addBorderFence = (
    half: number,
    height: number,
    mat: THREE.Material,
    capMat: THREE.Material,
    surface: SurfaceType = 'stone',
  ) => {
    const thick = 1.4;
    addSolidBox(half * 2 + thick * 2, height, thick, 0, -half - thick / 2, mat, 0, true, surface);
    addSolidBox(half * 2 + thick * 2, height, thick, 0, half + thick / 2, mat, 0, true, surface);
    addSolidBox(thick, height, half * 2, -half - thick / 2, 0, mat, 0, true, surface);
    addSolidBox(thick, height, half * 2, half + thick / 2, 0, mat, 0, true, surface);
    // Coping cap + base plinth trims
    addVisualBox(half * 2 + thick * 2.2, 0.36, thick + 0.34, 0, height + 0.17, -half - thick / 2, capMat, 0, true);
    addVisualBox(half * 2 + thick * 2.2, 0.36, thick + 0.34, 0, height + 0.17, half + thick / 2, capMat, 0, true);
    addVisualBox(thick + 0.34, 0.36, half * 2, -half - thick / 2, height + 0.17, 0, capMat, 0, true);
    addVisualBox(thick + 0.34, 0.36, half * 2, half + thick / 2, height + 0.17, 0, capMat, 0, true);
    addVisualBox(half * 2, 0.35, 0.32, 0, 0.175, -half + 0.14, capMat, 0, true);
    addVisualBox(half * 2, 0.35, 0.32, 0, 0.175, half - 0.14, capMat, 0, true);
    addVisualBox(0.32, 0.35, half * 2, -half + 0.14, 0.175, 0, capMat, 0, true);
    addVisualBox(0.32, 0.35, half * 2, half - 0.14, 0.175, 0, capMat, 0, true);
  };

  const addSandbagWall = (x: number, z: number, count: number, horiz: boolean, mat: THREE.Material) => {
    // Sculpted pillowy rounded burlap sandbag (no sharp rectangular bricks)
    const bagGeo = new THREE.SphereGeometry(0.5, 12, 8);
    const bp = bagGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      let vx = bp.getX(i);
      let vy = bp.getY(i);
      let vz = bp.getZ(i);
      // Slight flat bottom & pinched pillow ends
      if (vy < -0.22) vy = -0.22 + (vy + 0.22) * 0.32;
      const pinch = Math.min(1, Math.abs(vx) * 2.1);
      vy *= 1 - pinch * 0.28;
      bp.setXYZ(i, vx * 1.04, vy * 0.42, vz * 0.62);
    }
    bagGeo.computeVertexNormals();
    const step = 0.88;
    const rows = 3;
    for (let r = 0; r < rows; r++) {
      const n = r === rows - 1 ? count - 1 : count;
      const stagger = (r % 2) * 0.06;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * step + stagger * (i % 2 === 0 ? 1 : -1);
        const m = new THREE.Mesh(bagGeo, mat);
        const jYaw = (((i * 7 + r * 13) % 11) - 5) * 0.025;
        m.position.set(x + (horiz ? off : ((i + r) % 2 - 0.5) * 0.04), 0.16 + r * 0.31, z + (horiz ? ((i + r) % 2 - 0.5) * 0.04 : off));
        m.rotation.y = (horiz ? 0 : Math.PI / 2) + jYaw;
        m.scale.set(0.96 + ((i + r) % 3) * 0.04, 1.0, 0.96 + (r % 2) * 0.05);
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData.surface = 'sand';
        group.add(m);
        bulletMeshes.push(m);
      }
    }
    const len = count * step;
    addBaseAo(horiz ? len + 0.35 : 0.72, horiz ? 0.72 : len + 0.35, x, z, 0.45);
    colliders.push({
      minX: x - (horiz ? len / 2 : 0.34),
      maxX: x + (horiz ? len / 2 : 0.34),
      minY: 0,
      maxY: rows * 0.34,
      minZ: z - (horiz ? 0.34 : len / 2),
      maxZ: z + (horiz ? 0.34 : len / 2),
    });
  };

  const addTireStack = (x: number, z: number, count: number) => {
    const rubber = new THREE.MeshStandardMaterial({ color: 0x1e2124, roughness: 0.92, metalness: 0.04 });
    const innerHole = new THREE.MeshBasicMaterial({ color: 0x0a0c0d });
    const geo = new THREE.TorusGeometry(0.36, 0.165, 10, 20);
    const holeGeo = new THREE.CircleGeometry(0.24, 14);
    for (let i = 0; i < count; i++) {
      const ox = x + (i % 2 === 0 ? 0 : 0.045);
      const t = new THREE.Mesh(geo, rubber);
      t.rotation.x = Math.PI / 2;
      t.position.set(ox, 0.16 + i * 0.28, z);
      t.castShadow = true;
      t.receiveShadow = true;
      group.add(t);
      if (i === count - 1) {
        const voidCap = new THREE.Mesh(holeGeo, innerHole);
        voidCap.rotation.x = -Math.PI / 2;
        voidCap.position.set(ox, 0.24 + i * 0.28, z);
        group.add(voidCap);
      }
    }
    addBaseAo(1.05, 1.05, x, z, 0.42);
    colliders.push({
      minX: x - 0.54,
      maxX: x + 0.54,
      minY: 0,
      maxY: count * 0.3,
      minZ: z - 0.54,
      maxZ: z + 0.54,
    });
  };

  const addFloodlightTower = (x: number, z: number, yaw: number, steelMat: THREE.Material, isNight: boolean) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 9.6, 8), steelMat);
    pole.position.y = 4.8;
    pole.castShadow = true;
    g.add(pole);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.22), steelMat);
    bar.position.set(0, 9.6, 0);
    bar.castShadow = true;
    g.add(bar);
    const headMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xfff0c2 : 0xd8dee6 });
    [-0.75, 0, 0.75].forEach((lx) => {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.28), steelMat);
      housing.position.set(lx, 9.76, 0.1);
      housing.rotation.x = 0.45;
      housing.castShadow = true;
      g.add(housing);
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.28), headMat);
      lens.position.set(lx, 9.69, 0.26);
      lens.rotation.x = 0.45;
      g.add(lens);
    });
    group.add(g);
  };

  const addDrumCluster = (coords: [number, number][], drumMat: THREE.Material, isSoftwareGl: boolean) => {
    const drumGeo = new THREE.CylinderGeometry(0.4, 0.4, 1.12, 18);
    const ribGeo = new THREE.TorusGeometry(0.405, 0.024, 6, 18);
    const chimeGeo = new THREE.TorusGeometry(0.4, 0.026, 6, 18);
    const lidGeo = new THREE.CircleGeometry(0.37, 16);
    const bungGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.025, 8);
    const steelCapMat = new THREE.MeshStandardMaterial({ color: 0x6b727a, roughness: 0.32, metalness: 0.88 });
    const darkLidMat = new THREE.MeshStandardMaterial({ color: 0x222528, roughness: 0.65, metalness: 0.55 });
    coords.forEach(([dx, dz]) => {
      const m = new THREE.Mesh(drumGeo, drumMat);
      m.position.set(dx, 0.56, dz);
      m.castShadow = !isSoftwareGl;
      m.receiveShadow = true;
      m.userData.surface = 'metal';
      group.add(m);
      bulletMeshes.push(m);
      addBaseAo(0.84, 0.84, dx, dz, 0.38);
      // Rolled center ribs + top/bottom steel chimes
      [0.26, 0.86].forEach((ry) => {
        const rib = new THREE.Mesh(ribGeo, drumMat);
        rib.rotation.x = Math.PI / 2;
        rib.position.set(dx, ry, dz);
        rib.castShadow = !isSoftwareGl;
        group.add(rib);
      });
      [0.025, 1.115].forEach((cy) => {
        const chime = new THREE.Mesh(chimeGeo, steelCapMat);
        chime.rotation.x = Math.PI / 2;
        chime.position.set(dx, cy, dz);
        group.add(chime);
      });
      // Recessed lid + twin bung caps
      const lid = new THREE.Mesh(lidGeo, darkLidMat);
      lid.rotation.x = -Math.PI / 2;
      lid.position.set(dx, 1.124, dz);
      group.add(lid);
      [
        [-0.18, 0.08],
        [0.16, -0.1],
      ].forEach(([bx, bz]) => {
        const bung = new THREE.Mesh(bungGeo, steelCapMat);
        bung.position.set(dx + bx, 1.132, dz + bz);
        group.add(bung);
      });
      colliders.push({
        minX: dx - 0.44,
        maxX: dx + 0.44,
        minY: 0,
        maxY: 1.12,
        minZ: dz - 0.44,
        maxZ: dz + 0.44,
      });
    });
  };

  return {
    addSolidBox,
    addVisualBox,
    addBorderFence,
    addSandbagWall,
    addTireStack,
    addFloodlightTower,
    addDrumCluster,
  };
}

export function buildMap(
  mapId: MapId,
  tex: TextureLibrary,
  isSoftwareGl: boolean,
  vsPbr?: VerticalSlicePbrLibrary,
  shadowMapSize = 2048,
): BuiltMap {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const bulletMeshes: THREE.Mesh[] = [];
  const {
    addSolidBox,
    addVisualBox,
    addBorderFence,
    addSandbagWall,
    addTireStack,
    addFloodlightTower,
    addDrumCluster,
  } = makeHelpers(group, colliders, bulletMeshes, tex.contactShadow);

  const half = 28;

  const placePropBox = (
    prop: THREE.Group,
    x: number,
    z: number,
    yaw: number,
    halfW: number,
    height: number,
    halfD: number,
  ): void => {
    prop.position.set(x, 0, z);
    prop.rotation.y = yaw;
    group.add(prop);
    const cos = Math.abs(Math.cos(yaw));
    const sin = Math.abs(Math.sin(yaw));
    const ex = halfW * cos + halfD * sin;
    const ez = halfW * sin + halfD * cos;
    colliders.push({
      minX: x - ex,
      maxX: x + ex,
      minY: 0,
      maxY: height,
      minZ: z - ez,
      maxZ: z + ez,
    });
    prop.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        bulletMeshes.push(obj);
      }
    });
  };

  if (mapId === 'killhouse') {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 130),
      pbrMat(tex.asphalt, 0.9, 0.05, 0.16),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.userData.surface = 'stone';
    group.add(ground);
    bulletMeshes.push(ground);

    // Tactical lane markings & center pad
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xdab44c,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const lane1 = addVisualBox(0.32, 0.02, 46, -12, 0.02, 0, stripeMat);
    const lane2 = addVisualBox(0.32, 0.02, 46, 12, 0.02, 0, stripeMat);
    const center1 = addVisualBox(10, 0.02, 0.34, 0, 0.02, 0, stripeMat);
    const center2 = addVisualBox(0.34, 0.02, 10, 0, 0.02, 0, stripeMat);
    lane1.receiveShadow = lane2.receiveShadow = center1.receiveShadow = center2.receiveShadow = true;

    const concreteMat = pbrMat(tex.concrete, 0.86, 0.06, 0.22, 1.35);
    const concreteCap = new THREE.MeshStandardMaterial({ color: 0x5c636b, roughness: 0.72, metalness: 0.14, envMapIntensity: 1.2 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.34, metalness: 0.78, envMapIntensity: 1.3 });
    const crateMat = pbrMat(tex.crateWood, 0.82, 0.03, 0.12, 1.1);
    const contRed = pbrMat(tex.containerRed, 0.44, 0.5, 0.16, 1.28);
    const contBlue = pbrMat(tex.containerBlue, 0.44, 0.5, 0.16, 1.28);
    const contOlive = pbrMat(tex.containerOlive, 0.48, 0.44, 0.16, 1.24);
    const hazardMat = pbrMat(tex.hazard, 0.68, 0.14, 0.08, 1.12);
    const sandbagMat = pbrMat(tex.sandbag, 0.94, 0.02, 0.11, 1.0);
    const drumRed = new THREE.MeshStandardMaterial({ color: 0x992e26, roughness: 0.38, metalness: 0.58, envMapIntensity: 1.25 });

    addBorderFence(half, 3.8, concreteMat, concreteCap);

    // Floodlight towers at yard corners
    addFloodlightTower(-26.5, -26.5, Math.PI * 0.25, steelMat, false);
    addFloodlightTower(26.5, -26.5, -Math.PI * 0.25, steelMat, false);
    addFloodlightTower(-26.5, 26.5, Math.PI * 0.75, steelMat, false);
    addFloodlightTower(26.5, 26.5, -Math.PI * 0.75, steelMat, false);

    // Lightweight distant skyline silhouettes outside the arena (low-poly unlit/matte, no shadows, static matrices)
    const cityMat = new THREE.MeshBasicMaterial({ color: 0x7c8c9c });
    const skylineBlocks: [number, number, number, number, number][] = [
      [-64, 18, 18, 16, -62],
      [-10, 22, 20, 16, -74],
      [58, 20, 18, 16, -60],
      [74, 15, 16, 20, 14],
      [28, 17, 20, 16, 70],
      [-64, 14, 16, 18, 24],
    ];
    skylineBlocks.forEach(([x, h, w, d, z]) => {
      const b = addVisualBox(w, h, d, x, h / 2, z, cityMat);
      b.castShadow = false;
      b.receiveShadow = false;
      b.matrixAutoUpdate = false;
      b.updateMatrix();
    });

    // Central killhouse concrete CQB bunker with steel cornice & roof trusses
    addSolidBox(6, 3.2, 0.9, -4.6, -5.8, concreteMat);
    addSolidBox(6, 3.2, 0.9, 4.6, -5.8, concreteMat);
    addSolidBox(6, 3.2, 0.9, -4.6, 5.8, concreteMat);
    addSolidBox(6, 3.2, 0.9, 4.6, 5.8, concreteMat);
    addSolidBox(0.9, 3.2, 4.2, -7.2, -3.5, concreteMat);
    addSolidBox(0.9, 3.2, 4.2, -7.2, 3.5, concreteMat);
    addSolidBox(0.9, 3.2, 4.2, 7.2, -3.5, concreteMat);
    addSolidBox(0.9, 3.2, 4.2, 7.2, 3.5, concreteMat);
    // Steel header lintels across doorways
    addVisualBox(15.4, 0.42, 0.65, 0, 3.4, -5.8, steelMat, 0, true);
    addVisualBox(15.4, 0.42, 0.65, 0, 3.4, 5.8, steelMat, 0, true);
    addVisualBox(0.65, 0.42, 12.2, -7.2, 3.4, 0, steelMat, 0, true);
    addVisualBox(0.65, 0.42, 12.2, 7.2, 3.4, 0, steelMat, 0, true);
    // Low center hazard barricade
    addSolidBox(3.6, 1.18, 0.92, 0, 0, hazardMat, 0, true, 'metal');

    // Shipping containers (including stacked upper unit)
    addSolidBox(7.2, 3.0, 3.0, -16.5, -13, contRed, 0, true, 'metal');
    addVisualBox(7.2, 2.8, 3.0, -16.5, 4.4, -13, contOlive, 0, true);
    addSolidBox(7.2, 3.0, 3.0, 16.5, 13, contBlue, 0, true, 'metal');
    addSolidBox(3.0, 3.0, 7.2, 17, -14, contOlive, 0, true, 'metal');
    addSolidBox(3.0, 3.0, 7.2, -17, 14, contBlue, 0, true, 'metal');

    // Crates, sandbag nests, tires, barrels
    addSolidBox(1.8, 1.5, 1.8, -12, -2, crateMat, 0, true, 'wood');
    addSolidBox(1.5, 1.2, 1.5, -10.3, -1.6, crateMat, 0, true, 'wood');
    addSolidBox(1.8, 1.5, 1.8, 12, 2, crateMat, 0, true, 'wood');
    addSolidBox(1.5, 1.2, 1.5, 10.3, 1.6, crateMat, 0, true, 'wood');
    addSolidBox(1.8, 1.6, 1.8, 0, -15, crateMat, 0, true, 'wood');
    addSolidBox(1.8, 1.6, 1.8, 0, 15, crateMat, 0, true, 'wood');
    addSandbagWall(-8, -18, 4, true, sandbagMat);
    addSandbagWall(8, 18, 4, true, sandbagMat);
    addSandbagWall(8, -18, 4, true, sandbagMat);
    addSandbagWall(-8, 18, 4, true, sandbagMat);
    addTireStack(-14.2, -9.2, 3);
    addTireStack(14.2, 9.2, 3);
    addDrumCluster([[-19.5, -17.5], [-18.5, -17.2], [19.5, 17.5], [3.6, -2.5], [-3.6, 2.5]], drumRed, isSoftwareGl);

    // High-detail glistening sharp fractured rock outcrops inside the playable battlefield
    const { rockMat: kRock, glintMat: kGlint } = makeSharpRockMaterials(vsPbr, 0x8a929a, 0xd8e2ec);
    const killRocks: [number, number, number, number][] = [
      [-25.4, -18.5, 1.05, 11],
      [25.2, 18.8, 1.1, 23],
      [-24.8, 15.6, 0.92, 31],
      [24.9, -15.4, 0.95, 47],
      [-15.6, -25.8, 0.85, 53],
      [15.6, 25.8, 0.88, 61],
      [3.8, -25.5, 0.78, 71],
      [-3.8, 25.5, 0.82, 83],
    ];
    killRocks.forEach(([rx, rz, rs, rseed]) => {
      addSharpRockCluster(group, rx, rz, rs, kRock, kGlint, rseed, isSoftwareGl, true);
    });
    // Minimal matte silhouette mounds outside the perimeter wall (only 2)
    const kOuterRockMat = new THREE.MeshLambertMaterial({ color: 0x767f88, flatShading: true });
    [
      [-36, -24, 3.6, 97],
      [37, -20, 3.9, 109],
    ].forEach(([rx, rz, rs, rseed]) => {
      addOuterRockSilhouette(group, rx, rz, rs, kOuterRockMat, rseed);
    });

    // Blazing daylight lighting with crisp high-contrast grounded shadows & volumetric sunbeams
    const hemiSky = 0xb8d8f8;
    const hemiGround = 0x3e3b36;
    const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, 0.48);
    group.add(hemi);
    const sunColor = 0xfff4d6;
    const sunPos = new THREE.Vector3(32, 32, 22);
    const sun = new THREE.DirectionalLight(sunColor, 3.55);
    sun.position.copy(sunPos);
    configureDirectionalShadow(sun, shadowMapSize, isSoftwareGl, 32);
    group.add(sun);
    const rim = new THREE.DirectionalLight(0x88b8ea, 0.46);
    rim.position.set(-24, 18, -28);
    group.add(rim);
    addSolarRig(group, sunPos, false, isSoftwareGl);

    // Armored Tactical Patrol Buggy & Field Comms Generator inside clear arena flanks
    placePropBox(createTacticalBuggyModel(isSoftwareGl, vsPbr), -20.5, 5.2, 0.22, 1.05, 1.95, 1.95);
    placePropBox(createCommsTerminalModel(isSoftwareGl, vsPbr), 10.5, -21.5, -0.35, 0.85, 1.35, 0.65);

    return {
      id: mapId,
      group,
      colliders,
      bulletMeshes,
      spawnPoints: [
        new THREE.Vector3(-22, 0, -22),
        new THREE.Vector3(22, 0, 22),
        new THREE.Vector3(-22, 0, 22),
        new THREE.Vector3(22, 0, -22),
        new THREE.Vector3(0, 0, -23),
        new THREE.Vector3(0, 0, 23),
        new THREE.Vector3(-23, 0, 0),
        new THREE.Vector3(23, 0, 0),
      ],
      zombieSpawns: [
        new THREE.Vector3(-25, 0, -24),
        new THREE.Vector3(25, 0, -24),
        new THREE.Vector3(-25, 0, 24),
        new THREE.Vector3(25, 0, 24),
        new THREE.Vector3(0, 0, -25),
        new THREE.Vector3(0, 0, 25),
        new THREE.Vector3(-25, 0, 0),
        new THREE.Vector3(25, 0, 0),
      ],
      waypoints: [
        new THREE.Vector3(0, 0, -9),
        new THREE.Vector3(0, 0, 9),
        new THREE.Vector3(-12, 0, -8),
        new THREE.Vector3(12, 0, 8),
        new THREE.Vector3(-12, 0, 8),
        new THREE.Vector3(12, 0, -8),
        new THREE.Vector3(-21, 0, -4),
        new THREE.Vector3(21, 0, 4),
        new THREE.Vector3(0, 0, -21),
        new THREE.Vector3(0, 0, 21),
      ],
      pickupSpawns: [
        { pos: new THREE.Vector3(0, 0, -8.5), type: 'medkit' },
        { pos: new THREE.Vector3(0, 0, 8.5), type: 'medkit' },
        { pos: new THREE.Vector3(-12.5, 0, 6.2), type: 'armor' },
        { pos: new THREE.Vector3(12.5, 0, -6.2), type: 'ammo' },
      ],
      arenaHalfSize: half - 0.8,
      skyTexture: tex.skyDay,
      fogColor: 0xc8daea,
      fogDensity: 0.0085,
      orbitTarget: new THREE.Vector3(0, 1.8, 0),
      orbitRadius: 31,
      orbitHeight: 15,
      sunDir: sunPos.clone().normalize(),
      sunColor,
      hemiSkyColor: hemiSky,
      hemiGroundColor: hemiGround,
    };
  }

  if (mapId === 'dust_outpost') {
    const useVs = Boolean(vsPbr);
    const groundMat = useVs
      ? pbrMatFromSet(vsPbr!.packedSand, 1.0, 0.02, 1.85)
      : pbrMat(tex.sandGround, 0.96, 0.02, 0.16);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(135, 135), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.userData.surface = 'sand';
    group.add(ground);
    bulletMeshes.push(ground);

    // Central courtyard stone tile paving (offset Y=+0.018 to avoid Z-fighting, purely visual)
    if (useVs) {
      const tileMat = pbrMatFromSet(vsPbr!.stoneTile, 1.0, 0.02, 1.9);
      const plaza = new THREE.Mesh(new THREE.PlaneGeometry(28, 22), tileMat);
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.y = 0.018;
      plaza.receiveShadow = true;
      plaza.userData.surface = 'stone';
      group.add(plaza);
      bulletMeshes.push(plaza);
    }

    const sandstone = useVs
      ? pbrMatFromSet(vsPbr!.sandstoneWall, 0.96, 0.04, 1.95)
      : pbrMat(tex.sandstone, 0.88, 0.05, 0.28, 1.42);
    sandstone.envMapIntensity = 1.42;
    const terracotta = useVs
      ? pbrMatFromSet(vsPbr!.terracottaWall, 0.96, 0.04, 1.65)
      : new THREE.MeshStandardMaterial({ color: 0xa45644, roughness: 0.82, envMapIntensity: 1.2 });
    terracotta.envMapIntensity = 1.35;
    const trim = new THREE.MeshStandardMaterial({ color: 0xb89c74, roughness: 0.78, metalness: 0.04, envMapIntensity: 1.18 });
    const crate = useVs
      ? pbrMatFromSet(vsPbr!.desertCrate, 1.0, 0.06, 1.35)
      : pbrMat(tex.crateWood, 0.84, 0.04, 0.14, 1.12);
    const tarpRed = useVs
      ? new THREE.MeshStandardMaterial({
          map: vsPbr!.clothTerracotta.map,
          normalMap: vsPbr!.clothTerracotta.normalMap,
          roughnessMap: vsPbr!.clothTerracotta.roughnessMap,
          roughness: 1.0,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({ color: 0x8f3a2e, roughness: 0.92, side: THREE.DoubleSide });
    const tarpSand = useVs
      ? new THREE.MeshStandardMaterial({
          map: vsPbr!.clothCream.map,
          normalMap: vsPbr!.clothCream.normalMap,
          roughnessMap: vsPbr!.clothCream.roughnessMap,
          roughness: 1.0,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({ color: 0xc1a67a, roughness: 0.92, side: THREE.DoubleSide });
    const timber = new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.9, metalness: 0.02 });
    const weatheredSteel = new THREE.MeshStandardMaterial({ color: 0x4b5154, roughness: 0.44, metalness: 0.72 });
    const strapDark = new THREE.MeshStandardMaterial({ color: 0x1b1e21, roughness: 0.9, metalness: 0.08 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x1d1f21, roughness: 0.7, metalness: 0.25 });
    const drumMat = new THREE.MeshStandardMaterial({ color: 0x3b4d44, roughness: 0.46, metalness: 0.56 });
    const sandbagMat = pbrMat(tex.sandbag, 0.94, 0.02, 0.09);

    addBorderFence(half, 3.8, sandstone, trim);

    // Subtle faded terracotta mid-band accents around compound perimeter
    if (useVs) {
      addVisualBox(half * 2, 0.48, 0.16, 0, 2.75, -half + 0.08, terracotta);
      addVisualBox(half * 2, 0.48, 0.16, 0, 2.75, half - 0.08, terracotta);
      addVisualBox(0.16, 0.48, half * 2, -half + 0.08, 2.75, 0, terracotta);
      addVisualBox(0.16, 0.48, half * 2, half - 0.08, 2.75, 0, terracotta);
    }

    // Lightweight distant desert mesas outside the compound (low-poly matte silhouettes, zero shadows, static)
    const mesaMat = new THREE.MeshLambertMaterial({ color: 0xc4a278, flatShading: true });
    const mesaSpecs: [number, number, number, number][] = [
      [-60, 15, 22, -62],
      [24, 17, 24, -70],
      [70, 14, 22, -16],
      [48, 16, 20, 62],
      [-58, 13, 24, 56],
    ];
    const mesaGeo = new THREE.CylinderGeometry(0.55, 1.0, 1, 6);
    mesaSpecs.forEach(([x, h, r, z]) => {
      const m = new THREE.Mesh(mesaGeo, mesaMat);
      m.position.set(x, h * 0.5, z);
      m.scale.set(r, h, r * 0.78);
      m.castShadow = false;
      m.receiveShadow = false;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      group.add(m);
    });

    // Desert watchtowers with beveled crenellations, louvered shutters, arabesque relief & scaffolding
    const towerCoords: [number, number, number][] = [
      [-22, -22, 0],
      [22, 22, Math.PI],
    ];
    towerCoords.forEach(([wx, wz, yaw]) => {
      addSolidBox(3.8, 5.4, 3.8, wx, wz, sandstone);
      addVisualBox(4.3, 0.45, 4.3, wx, 5.6, wz, trim, 0, true);
      if (useVs) {
        addVisualBox(3.96, 0.65, 3.96, wx, 4.7, wz, terracotta, 0, true);
        const faceDir = yaw === 0 ? 1 : -1;
        const shutterMat = pbrMatFromSet(vsPbr!.louveredWood, 1.0, 0.02, 1.15);
        addLouveredWindow(group, wx, 3.35, wz + faceDir * 1.92, yaw, shutterMat, trim);
        addLouveredWindow(group, wx + faceDir * 1.92, 3.35, wz, yaw + Math.PI / 2, shutterMat, trim);
        const araMat = pbrMatFromSet(vsPbr!.arabesquePanel, 1.0, 0.02, 1.2);
        addArabesquePanel(group, 1.4, 1.4, wx, 1.85, wz + faceDir * 1.92, yaw, araMat, trim);
      }
      [-1.7, 1.7].forEach((ox) => {
        [-1.7, 1.7].forEach((oz) => addVisualBox(0.7, 0.9, 0.7, wx + ox, 6.2, wz + oz, sandstone, 0, true));
      });
      // Center merlons for authentic crenellated parapet
      [
        [0, 1.7],
        [0, -1.7],
        [1.7, 0],
        [-1.7, 0],
      ].forEach(([ox, oz]) => addVisualBox(0.7, 0.72, 0.7, wx + ox, 6.1, wz + oz, trim, 0, true));
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 4.2, 6), weatheredSteel);
      ant.position.set(wx + 1.1, 7.6, wz - 1.1);
      ant.castShadow = true;
      group.add(ant);
    });

    if (useVs) {
      addScaffolding(group, -18.8, -22, Math.PI / 2, 2, weatheredSteel, timber);
      addScaffolding(group, 18.8, 22, -Math.PI / 2, 2, weatheredSteel, timber);
    }

    // Central sandstone compound walls (exact same AABBs!) + jutting vigas beams
    addSolidBox(8.5, 3.2, 1.1, -3.5, -6, sandstone);
    addSolidBox(8.5, 3.2, 1.1, 3.5, 6, sandstone);
    addSolidBox(1.1, 2.9, 7.2, -11, 2, sandstone);
    addSolidBox(1.1, 2.9, 7.2, 11, -2, sandstone);
    [-6.2, -4.4, -2.6, -0.8].forEach((bx) => addVisualBox(0.22, 0.22, 1.9, bx, 2.75, -6, timber, 0, true));
    [0.8, 2.6, 4.4, 6.2].forEach((bx) => addVisualBox(0.22, 0.22, 1.9, bx, 2.75, 6, timber, 0, true));

    if (useVs) {
      const araMat = pbrMatFromSet(vsPbr!.arabesquePanel, 1.0, 0.02, 1.25);
      const shutterMat = pbrMatFromSet(vsPbr!.louveredWood, 1.0, 0.02, 1.15);
      // Decorative sandstone coping & carved arabesque reliefs on central walls
      addVisualBox(8.7, 0.22, 1.32, -3.5, 3.28, -6, trim, 0, true);
      addVisualBox(8.7, 0.22, 1.32, 3.5, 3.28, 6, trim, 0, true);
      addVisualBox(8.6, 0.36, 1.18, -3.5, 2.38, -6, terracotta, 0, true);
      addVisualBox(8.6, 0.36, 1.18, 3.5, 2.38, 6, terracotta, 0, true);
      addArabesquePanel(group, 1.5, 1.1, -5.2, 1.5, -5.42, 0, araMat, trim);
      addArabesquePanel(group, 1.5, 1.1, 5.2, 1.5, 5.42, Math.PI, araMat, trim);
      addLouveredWindow(group, -1.8, 1.6, -5.42, 0, shutterMat, trim);
      addLouveredWindow(group, 1.8, 1.6, 5.42, Math.PI, shutterMat, trim);

      // Arched portal doorways framing the flanking approaches (visual only, wide clear arches)
      addArchedPortal(group, 6.6, 4.2, 2.25, 0.9, -11, -5.5, 0, sandstone, trim);
      addArchedPortal(group, 6.6, 4.2, 2.25, 0.9, 11, 5.5, Math.PI, sandstone, trim);
    }

    // Mid-height tactical walls & sandbag nests
    addSandbagWall(11, 13, 5, true, sandbagMat);
    addSandbagWall(-11, -13, 5, true, sandbagMat);
    addSolidBox(1.0, 1.65, 6.2, -18, -2, sandstone);
    addSolidBox(1.0, 1.65, 6.2, 18, 2, sandstone);
    if (useVs) {
      addVisualBox(1.18, 0.16, 6.38, -18, 1.72, -2, trim, 0, true);
      addVisualBox(1.18, 0.16, 6.38, 18, 1.72, 2, trim, 0, true);
    }

    // Draped bazaar cloth awnings with catenary sag
    if (useVs) {
      addSaggingAwning(group, 7.2, 5.2, -3.5, 4.05, -3.5, 0.04, tarpRed, timber);
      addSaggingAwning(group, 7.2, 5.2, 3.5, 4.05, 3.5, -0.04, tarpSand, timber);
    } else {
      addVisualBox(7.2, 0.14, 5.2, -3.5, 4.0, -3.5, tarpRed, 0.04);
      addVisualBox(0.22, 4.0, 0.22, -6.8, 2.0, -1.2, timber);
      addVisualBox(0.22, 4.0, 0.22, -0.2, 2.0, -1.2, timber);
      addVisualBox(7.2, 0.14, 5.2, 3.5, 4.0, 3.5, tarpSand, -0.04);
      addVisualBox(0.22, 4.0, 0.22, 6.8, 2.0, 1.2, timber);
      addVisualBox(0.22, 4.0, 0.22, 0.2, 2.0, 1.2, timber);
    }

    // Reinforced wooden crates with grain, corner brackets, fabric straps & orange hazard stripe
    addSolidBox(2.0, 1.6, 2.0, 0, 0, crate, 0, true, 'wood');
    addSolidBox(1.6, 1.2, 1.6, 1.8, 0.5, crate, 0, true, 'wood');
    addSolidBox(2.0, 1.6, 2.0, -14, 15, crate, 0, true, 'wood');
    addSolidBox(2.0, 1.6, 2.0, 14, -15, crate, 0, true, 'wood');

    // Strapped steel pipe bundles on wooden pallets (visual accents flush beside perimeter walls)
    if (useVs) {
      addPalletPipeBundle(group, -15.5, -18.5, 0.12, timber, weatheredSteel, strapDark);
      addPalletPipeBundle(group, 15.5, 18.5, -0.2, timber, weatheredSteel, strapDark);
      addPalletPipeBundle(group, -21.5, 9.5, Math.PI / 2, timber, weatheredSteel, strapDark);

      // Keep palm trees focused inside the combat compound; skip heavy multi-part outer trees
      const barkMat = pbrMatFromSet(vsPbr!.palmBark, 1.0, 0.01, 1.25);
      addPalmTree(group, -25.5, -10.5, 9.8, 1.4, 0.8, barkMat, vsPbr!.palmFrond);
      addPalmTree(group, 25.5, 10.5, 10.6, -1.6, -0.6, barkMat, vsPbr!.palmFrond);

      // Catenary overhead cables strung between watchtowers and roof walls
      addOverheadCable(
        group,
        new THREE.Vector3(-20.9, 6.2, -20.9),
        new THREE.Vector3(-6.8, 4.1, -1.2),
        1.15,
        cableMat,
      );
      addOverheadCable(
        group,
        new THREE.Vector3(20.9, 6.2, 20.9),
        new THREE.Vector3(6.8, 4.1, 1.2),
        1.15,
        cableMat,
      );
      addOverheadCable(
        group,
        new THREE.Vector3(-20.9, 5.9, -20.9),
        new THREE.Vector3(-20.9, 4.0, 22),
        1.45,
        cableMat,
      );
    }

    addDrumCluster(
      [
        [-7.5, 1.2],
        [-6.5, 2.0],
        [7.5, -1.2],
        [15.5, 10],
        [-15.5, -10],
      ],
      drumMat,
      isSoftwareGl,
    );

    // High-detail glistening sharp desert rock outcrops inside the playable compound
    const { rockMat: dRock, glintMat: dGlint } = makeSharpRockMaterials(vsPbr, 0xcab08c, 0xf2e4c4);
    const desertRocks: [number, number, number, number][] = [
      [-24.8, -4.5, 1.0, 211],
      [24.8, 4.5, 1.08, 223],
      [-24.6, 17.2, 0.92, 229],
      [24.6, -17.2, 0.96, 239],
      [-18.8, -25.2, 0.88, 241],
      [18.8, 25.2, 0.9, 251],
      [-17.2, -13.6, 0.65, 257],
      [17.2, 13.6, 0.65, 263],
      [-6.5, -24.8, 0.82, 269],
      [6.5, 24.8, 0.85, 277],
      [13.4, -4.2, 0.56, 281],
      [-13.4, 4.2, 0.56, 283],
    ];
    desertRocks.forEach(([rx, rz, rs, rseed]) => {
      addSharpRockCluster(group, rx, rz, rs, dRock, dGlint, rseed, isSoftwareGl, true);
    });
    // Minimal matte horizon rock silhouettes outside the compound wall (only 2)
    const dOuterRockMat = new THREE.MeshLambertMaterial({ color: 0xb89a74, flatShading: true });
    [
      [-37, -14, 4.0, 293],
      [38, 14, 4.2, 307],
    ].forEach(([rx, rz, rs, rseed]) => {
      addOuterRockSilhouette(group, rx, rz, rs, dOuterRockMat, rseed);
    });

    // Blazing golden desert sun + cool sky fill + deep razor-sharp shadow contrast + volumetric sunbeams
    const hemiSky = 0xb8d4f2;
    const hemiGround = 0x8e6b42;
    const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, 0.44);
    group.add(hemi);

    const sunColor = 0xfff0c4;
    const sunPos = new THREE.Vector3(34, 29, 18);
    const sun = new THREE.DirectionalLight(sunColor, 3.8);
    sun.position.copy(sunPos);
    configureDirectionalShadow(sun, shadowMapSize, isSoftwareGl, 32);
    group.add(sun);

    const bounceRim = new THREE.DirectionalLight(0x9ec4e8, 0.34);
    bounceRim.position.set(-28, 16, -24);
    group.add(bounceRim);
    addSolarRig(group, sunPos, true, isSoftwareGl);

    // Desert patrol vehicle & tactical comms terminal inside open flanks
    placePropBox(createTacticalBuggyModel(isSoftwareGl, vsPbr), 20.2, -10.5, -0.32, 1.05, 1.95, 1.95);
    placePropBox(createCommsTerminalModel(isSoftwareGl, vsPbr), -10.5, 20.5, 0.25, 0.85, 1.35, 0.65);

    return {
      id: mapId,
      group,
      colliders,
      bulletMeshes,
      spawnPoints: [
        new THREE.Vector3(-22, 0, 20),
        new THREE.Vector3(22, 0, -20),
        new THREE.Vector3(-14, 0, -22),
        new THREE.Vector3(14, 0, 22),
        new THREE.Vector3(0, 0, -22),
        new THREE.Vector3(0, 0, 22),
        new THREE.Vector3(-23, 0, 2),
        new THREE.Vector3(23, 0, -2),
      ],
      zombieSpawns: [
        new THREE.Vector3(-15, 0, -25),
        new THREE.Vector3(15, 0, -25),
        new THREE.Vector3(-15, 0, 25),
        new THREE.Vector3(15, 0, 25),
        new THREE.Vector3(-25, 0, 12),
        new THREE.Vector3(25, 0, -12),
        new THREE.Vector3(0, 0, -25),
        new THREE.Vector3(0, 0, 25),
      ],
      waypoints: [
        new THREE.Vector3(-6, 0, 0),
        new THREE.Vector3(6, 0, 0),
        new THREE.Vector3(0, 0, -12),
        new THREE.Vector3(0, 0, 12),
        new THREE.Vector3(-14, 0, -6),
        new THREE.Vector3(14, 0, 6),
        new THREE.Vector3(-14, 0, 18),
        new THREE.Vector3(14, 0, -18),
      ],
      pickupSpawns: [
        { pos: new THREE.Vector3(-5.8, 0, 0.4), type: 'medkit' },
        { pos: new THREE.Vector3(5.8, 0, -0.4), type: 'armor' },
        { pos: new THREE.Vector3(0, 0, -12.5), type: 'ammo' },
        { pos: new THREE.Vector3(0, 0, 12.5), type: 'medkit' },
      ],
      arenaHalfSize: half - 0.8,
      skyTexture: useVs ? vsPbr!.desertSky : tex.skyDesert,
      fogColor: 0xd9d2c2,
      fogDensity: 0.0082,
      orbitTarget: new THREE.Vector3(0, 2.0, 0),
      orbitRadius: 31,
      orbitHeight: 14.5,
      sunDir: sunPos.clone().normalize(),
      sunColor,
      hemiSkyColor: hemiSky,
      hemiGroundColor: hemiGround,
    };
  }

  // Night Foundry
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(126, 126),
    pbrMat(tex.steelFloor, 0.48, 0.48, 0.16),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.surface = 'metal';
  group.add(ground);
  bulletMeshes.push(ground);

  const brickMat = pbrMat(tex.brickDark, 0.84, 0.08, 0.24, 1.32);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4654, roughness: 0.3, metalness: 0.84, envMapIntensity: 1.35 });
  const railYellow = new THREE.MeshStandardMaterial({ color: 0xd9a227, roughness: 0.48, metalness: 0.38, envMapIntensity: 1.15 });
  const hazardMat = pbrMat(tex.hazard, 0.66, 0.16, 0.08, 1.15);
  const contBlue = pbrMat(tex.containerBlue, 0.42, 0.54, 0.15, 1.3);
  const contRed = pbrMat(tex.containerRed, 0.42, 0.54, 0.15, 1.3);
  const crateMat = pbrMat(tex.crateWood, 0.82, 0.04, 0.12, 1.12);
  const lampGlow = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  const drumSteel = new THREE.MeshStandardMaterial({ color: 0x2c4b62, roughness: 0.36, metalness: 0.68, envMapIntensity: 1.3 });

  addBorderFence(half, 4.4, brickMat, steelMat);
  addFloodlightTower(-26.5, -26.5, Math.PI * 0.25, steelMat, true);
  addFloodlightTower(26.5, 26.5, -Math.PI * 0.75, steelMat, true);

  // Minimal low-poly industrial horizon outside the foundry (ultra-cheap unlit/matte silhouettes, static)
  const stackGeo = new THREE.CylinderGeometry(1.8, 2.4, 28, 6);
  const stackMat = new THREE.MeshBasicMaterial({ color: 0x1d2633 });
  const beaconGeo = new THREE.OctahedronGeometry(0.42, 0);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  [
    [-46, -42],
    [48, -38],
  ].forEach(([sx, sz]) => {
    const stack = new THREE.Mesh(stackGeo, stackMat);
    stack.position.set(sx, 14, sz);
    stack.matrixAutoUpdate = false;
    stack.updateMatrix();
    group.add(stack);
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(sx, 28.3, sz);
    beacon.matrixAutoUpdate = false;
    beacon.updateMatrix();
    group.add(beacon);
  });
  // Two lightweight distant factory silhouettes blended into night fog
  [
    [-4, -66, 36, 14, 12],
    [54, 52, 28, 12, 14],
  ].forEach(([bx, bz, bw, bh, bd]) => {
    const bay = addVisualBox(bw, bh, bd, bx, bh / 2, bz, stackMat);
    bay.receiveShadow = false;
    bay.matrixAutoUpdate = false;
    bay.updateMatrix();
  });

  // Glossy rain-slick puddle patches on the steel foundry floor reflecting moonlight & amber lamps
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1824,
    roughness: 0.06,
    metalness: 0.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const puddleCoords: [number, number, number, number][] = [
    [-4.5, -3.5, 5.2, 3.6],
    [6.2, 4.8, 4.4, 3.0],
    [-12.5, 6.2, 3.8, 2.8],
    [13.0, -5.5, 4.2, 2.9],
    [0.0, 12.0, 5.0, 2.6],
    [0.5, -12.5, 4.6, 2.8],
  ];
  puddleCoords.forEach(([px, pz, rx, rz]) => {
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 18), puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.scale.set(rx, rz, 1);
    p.position.set(px, 0.018, pz);
    group.add(p);
  });

  // Heavy structural pillars with hazard bases & glowing lamp fixtures
  [
    [-10, -10],
    [10, -10],
    [-10, 10],
    [10, 10],
  ].forEach(([px, pz]) => {
    addSolidBox(2.2, 6.4, 2.2, px, pz, steelMat, 0, true, 'metal');
    addVisualBox(2.34, 0.9, 2.34, px, 0.45, pz, hazardMat);
    addVisualBox(2.1, 0.22, 0.65, px, 5.9, pz > 0 ? pz - 1.6 : pz + 1.6, lampGlow);
  });

  // Overhead gantry catwalks & yellow safety handrails
  addVisualBox(22, 0.65, 1.4, 0, 6.5, -10, steelMat, 0, true);
  addVisualBox(22, 0.65, 1.4, 0, 6.5, 10, steelMat, 0, true);
  addVisualBox(1.4, 0.65, 22, -10, 6.5, 0, steelMat, 0, true);
  addVisualBox(1.4, 0.65, 22, 10, 6.5, 0, steelMat, 0, true);
  addVisualBox(22, 0.14, 0.14, 0, 7.65, -9.35, railYellow, 0, true);
  addVisualBox(22, 0.14, 0.14, 0, 7.65, 9.35, railYellow, 0, true);

  addSolidBox(7.2, 2.8, 3.0, -17.5, 0, contBlue, 0, true, 'metal');
  addSolidBox(7.2, 2.8, 3.0, 17.5, 0, contRed, 0, true, 'metal');
  addSolidBox(4.8, 1.35, 1.0, 0, -6.5, hazardMat, 0, true, 'metal');
  addSolidBox(4.8, 1.35, 1.0, 0, 6.5, hazardMat, 0, true, 'metal');
  addSolidBox(2.0, 1.8, 2.0, 0, 0, crateMat, 0, true, 'wood');
  addSolidBox(6.0, 2.8, 2.6, 0, -17.5, contRed, 0, true, 'metal');
  addSolidBox(6.0, 2.8, 2.6, 0, 17.5, contBlue, 0, true, 'metal');
  addSolidBox(2.2, 1.6, 2.2, -16, -16, crateMat, 0, true, 'wood');
  addSolidBox(2.2, 1.6, 2.2, 16, 16, crateMat, 0, true, 'wood');
  addSolidBox(2.2, 1.6, 2.2, -16, 16, crateMat, 0, true, 'wood');
  addSolidBox(2.2, 1.6, 2.2, 16, -16, crateMat, 0, true, 'wood');
  addTireStack(-14.2, 12.2, 3);
  addDrumCluster([[13.5, -12.5], [14.4, -12.1], [-13.5, -12.5]], drumSteel, isSoftwareGl);

  // Wet-sheen sharp dark slate & obsidian shards inside the foundry arena
  const { rockMat: nRock, glintMat: nGlint } = makeSharpRockMaterials(vsPbr, 0x5c6672, 0xb8cae0);
  const nightRocks: [number, number, number, number][] = [
    [-24.8, -14.5, 0.96, 401],
    [24.8, 14.5, 1.02, 409],
    [-24.6, 15.2, 0.88, 419],
    [24.6, -15.2, 0.92, 421],
    [-11.6, -11.4, 0.56, 431],
    [11.6, 11.4, 0.58, 439],
    [11.6, -11.4, 0.52, 443],
    [-11.6, 11.4, 0.52, 449],
  ];
  nightRocks.forEach(([rx, rz, rs, rseed]) => {
    addSharpRockCluster(group, rx, rz, rs, nRock, nGlint, rseed, isSoftwareGl, true);
  });

  const hemi = new THREE.HemisphereLight(0x6389b5, 0x1a1e24, 0.76);
  group.add(hemi);
  const moon = new THREE.DirectionalLight(0xaad0f7, 1.42);
  moon.position.set(22, 38, -24);
  configureDirectionalShadow(moon, shadowMapSize, isSoftwareGl, 36);
  group.add(moon);

  const lamp1 = new THREE.PointLight(0xffb55a, 34, 40, 1.35);
  lamp1.position.set(-10, 5.5, 0);
  group.add(lamp1);
  const lamp2 = new THREE.PointLight(0xffb55a, 34, 40, 1.35);
  lamp2.position.set(10, 5.5, 0);
  group.add(lamp2);

  // Armored patrol vehicle & field generator inside foundry flanks
  placePropBox(createTacticalBuggyModel(isSoftwareGl, vsPbr), -21.2, 11.5, 0.28, 1.05, 1.95, 1.95);
  placePropBox(createCommsTerminalModel(isSoftwareGl, vsPbr), 12.5, -18.5, -0.45, 0.85, 1.35, 0.65);

  return {
    id: mapId,
    group,
    colliders,
    bulletMeshes,
    spawnPoints: [
      new THREE.Vector3(-22, 0, -22),
      new THREE.Vector3(22, 0, 22),
      new THREE.Vector3(-22, 0, 22),
      new THREE.Vector3(22, 0, -22),
      new THREE.Vector3(0, 0, -23),
      new THREE.Vector3(0, 0, 23),
      new THREE.Vector3(-23, 0, -8),
      new THREE.Vector3(23, 0, 8),
    ],
    zombieSpawns: [
      new THREE.Vector3(-25, 0, -24),
      new THREE.Vector3(25, 0, -24),
      new THREE.Vector3(-25, 0, 24),
      new THREE.Vector3(25, 0, 24),
      new THREE.Vector3(-25, 0, 0),
      new THREE.Vector3(25, 0, 0),
      new THREE.Vector3(0, 0, -25),
      new THREE.Vector3(0, 0, 25),
    ],
    waypoints: [
      new THREE.Vector3(0, 0, -12),
      new THREE.Vector3(0, 0, 12),
      new THREE.Vector3(-12, 0, -18),
      new THREE.Vector3(12, 0, 18),
      new THREE.Vector3(-5, 0, 0),
      new THREE.Vector3(5, 0, 0),
      new THREE.Vector3(-22, 0, -8),
      new THREE.Vector3(22, 0, 8),
    ],
    pickupSpawns: [
      { pos: new THREE.Vector3(-5.2, 0, 0), type: 'medkit' },
      { pos: new THREE.Vector3(5.2, 0, 0), type: 'armor' },
      { pos: new THREE.Vector3(0, 0, -11.5), type: 'ammo' },
      { pos: new THREE.Vector3(0, 0, 11.5), type: 'medkit' },
    ],
    arenaHalfSize: half - 0.8,
    skyTexture: tex.skyNight,
    fogColor: 0x131d2b,
    fogDensity: 0.0125,
    orbitTarget: new THREE.Vector3(0, 1.8, 0),
    orbitRadius: 31,
    orbitHeight: 15,
    isIndoor: true,
  };
}
