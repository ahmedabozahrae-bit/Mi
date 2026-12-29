import * as THREE from 'three';
import { createAkmHeroViewModel } from './akmViewmodel';
import { createVerticalSlicePbrLibrary, type PbrMaterialSet, type VerticalSlicePbrLibrary } from './pbrTextures';
import { createM4A1HeroViewModel } from './weapons/rifleM4A1';
import { createMp5kHeroViewModel } from './weapons/smgMP5K';
import { createShotgunHeroViewModel } from './weapons/shotgunM4';
import { createArcticWolfHeroViewModel } from './weapons/sniperArctic';
import { createKnifeHeroViewModel, createPistolHeroViewModel } from './weapons/pistolsAndKnife';
import type { HeroWeaponRig } from './weaponToolkit';
import type { WeaponId } from './types';

export type WeaponViewRig = HeroWeaponRig;

let fallbackPbr: VerticalSlicePbrLibrary | null = null;

export interface ActorRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  pelvis?: THREE.Group;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  jaw?: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftKnee: THREE.Object3D;
  rightKnee: THREE.Object3D;
  leftAnkle?: THREE.Object3D;
  rightAnkle?: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftElbow?: THREE.Object3D;
  rightElbow?: THREE.Object3D;
  woundMark?: THREE.Mesh;
  gunGroup?: THREE.Object3D;
  muzzleFlash?: THREE.Object3D;
  muzzleFlashCore?: THREE.Mesh;
  hpBarBg?: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  hitMaterials: THREE.MeshStandardMaterial[];
  archetype?: number;
}

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededRand(seed: number): () => number {
  let s = (seed * 16807) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

interface ProceduralEnemyTextures {
  zombieSkinWalker: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  zombieSkinRunner: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  zombieSkinBrute: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  zombieCloth: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  vestMolle: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  muzzleStar: THREE.CanvasTexture;
}

let cachedEnemyTex: ProceduralEnemyTextures | null = null;

function makeZombieSkinSet(
  baseRgb: [number, number, number],
  bruiseRgb: [number, number, number],
  bloodStrength: number,
  seed: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const sz = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = b.width = r.width = sz;
  c.height = b.height = r.height = sz;
  const ctx = c.getContext('2d')!;
  const bctx = b.getContext('2d')!;
  const rctx = r.getContext('2d')!;
  const rand = seededRand(seed);

  ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  ctx.fillRect(0, 0, sz, sz);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, sz, sz);
  rctx.fillStyle = '#dadada';
  rctx.fillRect(0, 0, sz, sz);

  // Mottled decomposition & bruised patches
  for (let i = 0; i < 42; i++) {
    const x = rand() * sz;
    const y = rand() * sz;
    const rad = 10 + rand() * 34;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    const isDark = rand() > 0.35;
    const rgb = isDark ? bruiseRgb : [baseRgb[0] + 24, baseRgb[1] + 22, baseRgb[2] + 16];
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${0.28 + rand() * 0.32})`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    // Slightly sunken or swollen bump variation
    const bg = bctx.createRadialGradient(x, y, 2, x, y, rad * 0.8);
    bg.addColorStop(0, isDark ? 'rgba(65,65,65,0.4)' : 'rgba(195,195,195,0.35)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = bg;
    bctx.beginPath();
    bctx.arc(x, y, rad * 0.8, 0, Math.PI * 2);
    bctx.fill();
  }

  // Dark necrotic veins threading under pale skin
  ctx.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    let vx = rand() * sz;
    let vy = rand() * sz;
    let ang = rand() * Math.PI * 2;
    ctx.strokeStyle = `rgba(38,24,30,${0.25 + rand() * 0.25})`;
    ctx.lineWidth = 0.8 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    const segs = 5 + Math.floor(rand() * 5);
    for (let s = 0; s < segs; s++) {
      ang += (rand() - 0.5) * 0.9;
      vx += Math.cos(ang) * (8 + rand() * 12);
      vy += Math.sin(ang) * (8 + rand() * 12);
      ctx.lineTo(vx, vy);
    }
    ctx.stroke();
  }

  // Wet crimson lacerations & dried gore stains (low roughness so blood glistens!)
  const wounds = Math.floor(8 + bloodStrength * 14);
  for (let i = 0; i < wounds; i++) {
    const x = rand() * sz;
    const y = rand() * sz;
    const rad = 6 + rand() * 18 * bloodStrength;
    const g = ctx.createRadialGradient(x, y, 1, x, y, rad);
    g.addColorStop(0, `rgba(74,8,8,${0.65 + rand() * 0.3})`);
    g.addColorStop(0.5, `rgba(112,18,16,${0.4 + rand() * 0.28})`);
    g.addColorStop(1, 'rgba(84,12,10,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    // Wet specular sheen on blood spots
    const rg = rctx.createRadialGradient(x, y, 1, x, y, rad * 0.85);
    rg.addColorStop(0, 'rgba(42,42,42,0.92)');
    rg.addColorStop(1, 'rgba(218,218,218,0)');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.arc(x, y, rad * 0.85, 0, Math.PI * 2);
    rctx.fill();

    // Deep scratch ridge on bump map
    bctx.strokeStyle = 'rgba(24,24,24,0.8)';
    bctx.lineWidth = 1.5 + rand() * 2;
    bctx.beginPath();
    bctx.moveTo(x - rad * 0.5, y + (rand() - 0.5) * 4);
    bctx.lineTo(x + rad * 0.5, y + (rand() - 0.5) * 6);
    bctx.stroke();
  }

  // Skin pore grain
  for (let i = 0; i < 1200; i++) {
    const px = Math.floor(rand() * sz);
    const py = Math.floor(rand() * sz);
    const v = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},0.05)`;
    ctx.fillRect(px, py, 2, 2);
    bctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    bctx.fillRect(px, py, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

function makeZombieClothSet(seed: number): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const sz = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = sz;
  c.height = b.height = sz;
  const ctx = c.getContext('2d')!;
  const bctx = b.getContext('2d')!;
  const rand = seededRand(seed);

  ctx.fillStyle = '#555248';
  ctx.fillRect(0, 0, sz, sz);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, sz, sz);

  // Coarse woven fibers
  for (let i = 0; i < sz; i += 4) {
    ctx.fillStyle = i % 8 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, i, sz, 2);
    ctx.fillRect(i, 0, 2, sz);
    bctx.fillStyle = i % 8 === 0 ? '#686868' : '#969696';
    bctx.fillRect(0, i, sz, 2);
    bctx.fillRect(i, 0, 2, sz);
  }

  // Mud, grime & dried blood splatters
  for (let i = 0; i < 28; i++) {
    const x = rand() * sz;
    const y = rand() * sz;
    const rad = 10 + rand() * 32;
    const isBlood = rand() > 0.55;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, isBlood ? 'rgba(66,14,12,0.58)' : 'rgba(32,28,22,0.48)');
    g.addColorStop(1, 'rgba(32,28,22,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

function makeVestMolleSet(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const sz = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = b.width = r.width = sz;
  c.height = b.height = r.height = sz;
  const ctx = c.getContext('2d')!;
  const bctx = b.getContext('2d')!;
  const rctx = r.getContext('2d')!;

  ctx.fillStyle = '#333834';
  ctx.fillRect(0, 0, sz, sz);
  bctx.fillStyle = '#686868';
  bctx.fillRect(0, 0, sz, sz);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, sz, sz);

  // Ripstop cordura weave grid
  for (let i = 0; i < sz; i += 6) {
    ctx.fillStyle = i % 12 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, i, sz, 2);
    ctx.fillRect(i, 0, 2, sz);
    bctx.fillStyle = '#848484';
    bctx.fillRect(0, i, sz, 2);
  }

  // Horizontal PALS / MOLLE nylon webbing rows with stitched bar-tacks
  for (let y = 18; y < sz - 12; y += 36) {
    ctx.fillStyle = '#1f2320';
    ctx.fillRect(0, y, sz, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y + 1, sz, 2);
    bctx.fillStyle = '#d4d4d4';
    bctx.fillRect(0, y, sz, 16);
    rctx.fillStyle = '#929292';
    rctx.fillRect(0, y, sz, 16);
    // Vertical stitching ticks
    ctx.fillStyle = '#484d46';
    for (let x = 24; x < sz; x += 32) {
      ctx.fillRect(x, y + 2, 2, 12);
      bctx.fillStyle = '#484848';
      bctx.fillRect(x, y, 2, 16);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

function makeMuzzleStarTexture(): THREE.CanvasTexture {
  const sz = 128;
  const c = document.createElement('canvas');
  c.width = c.height = sz;
  const ctx = c.getContext('2d')!;
  const h = sz / 2;

  const g = ctx.createRadialGradient(h, h, 2, h, h, h);
  g.addColorStop(0.0, 'rgba(255,255,240,1.0)');
  g.addColorStop(0.18, 'rgba(255,220,120,0.92)');
  g.addColorStop(0.45, 'rgba(255,130,30,0.42)');
  g.addColorStop(1.0, 'rgba(255,80,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, sz, sz);

  ctx.save();
  ctx.translate(h, h);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    const rg = ctx.createLinearGradient(0, 0, h * 0.96, 0);
    rg.addColorStop(0, 'rgba(255,252,225,0.95)');
    rg.addColorStop(0.4, 'rgba(255,180,60,0.55)');
    rg.addColorStop(1, 'rgba(255,110,10,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(h * 0.96, 0);
    ctx.lineTo(0, 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getEnemyTextures(): ProceduralEnemyTextures {
  if (!cachedEnemyTex) {
    cachedEnemyTex = {
      zombieSkinWalker: makeZombieSkinSet([102, 118, 92], [58, 66, 52], 0.85, 911),
      zombieSkinRunner: makeZombieSkinSet([122, 82, 74], [74, 34, 32], 1.35, 929),
      zombieSkinBrute: makeZombieSkinSet([82, 92, 78], [46, 52, 46], 1.0, 947),
      zombieCloth: makeZombieClothSet(977),
      vestMolle: makeVestMolleSet(),
      muzzleStar: makeMuzzleStarTexture(),
    };
  }
  return cachedEnemyTex;
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  // Skip shadow-map rasterization for tiny micro-details (buckles, teeth, claws, rivets) for smoother FPS
  if (castShadow) {
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    m.castShadow = (geo.boundingSphere?.radius ?? 0) >= 0.085;
  } else {
    m.castShadow = false;
  }
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function createWeaponViewModel(
  weaponId: WeaponId,
  vsPbr?: VerticalSlicePbrLibrary,
  scopeRenderTex?: THREE.Texture,
): WeaponViewRig {
  const pbr = vsPbr ?? (fallbackPbr ??= createVerticalSlicePbrLibrary(4));
  switch (weaponId) {
    case 'm4a1':
      return createM4A1HeroViewModel(pbr);
    case 'akm':
      return createAkmHeroViewModel(pbr);
    case 'mp5k':
      return createMp5kHeroViewModel(pbr);
    case 'm4_shotgun':
      return createShotgunHeroViewModel(pbr);
    case 'arctic_wolf':
      return createArcticWolfHeroViewModel(pbr, scopeRenderTex);
    case 'm9':
      return createPistolHeroViewModel('m9', pbr);
    case 'deagle':
      return createPistolHeroViewModel('deagle', pbr);
    case 'knife':
    default:
      return createKnifeHeroViewModel(pbr);
  }
}

function attachOverheadHpBar(root: THREE.Group, y: number): { bg: THREE.Mesh; fill: THREE.Mesh } {
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 0.075),
    new THREE.MeshBasicMaterial({ color: 0x0b0f14, transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
  );
  bg.position.set(0, y, 0);
  bg.visible = false;
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.044),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
  );
  fill.position.set(0, 0, 0.004);
  bg.add(fill);
  root.add(bg);
  return { bg, fill };
}

function pbrToStd(
  set: PbrMaterialSet | undefined,
  color: number,
  roughness: number,
  metalness: number,
  normalScale = 0.7,
): THREE.MeshStandardMaterial {
  if (!set) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness });
  }
  return new THREE.MeshStandardMaterial({
    color,
    map: set.map,
    normalMap: set.normalMap,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: set.roughnessMap,
    roughness,
    metalness,
  });
}

/**
 * High-detail third-person tactical assault rifle / carbine / suppressed DMR held by enemy operators.
 */
function buildBotCarbine(
  metalMat: THREE.Material,
  parkerizedMat: THREE.Material,
  polymerMat: THREE.Material,
  opticGlassMat: THREE.Material,
  tanMat: THREE.Material,
  archetype: number,
  muzzleStarTex: THREE.CanvasTexture,
): {
  gun: THREE.Group;
  muzzleFlash: THREE.Group;
  muzzleFlashCore: THREE.Mesh;
} {
  const gun = new THREE.Group();
  const isRecon = archetype === 2;
  const isBreacher = archetype === 1;
  const isHeavy = archetype === 3;

  // Lower & upper beveled receiver
  addPart(gun, new THREE.BoxGeometry(0.056, 0.072, 0.28), metalMat, 0, -0.005, 0.04);
  addPart(gun, new THREE.CylinderGeometry(0.032, 0.032, 0.29, 10), parkerizedMat, 0, 0.025, 0.04, Math.PI / 2);
  // Ejection port dust cover & brass deflector
  addPart(gun, new THREE.BoxGeometry(0.016, 0.03, 0.095), polymerMat, 0.032, 0.026, 0.06);
  addPart(gun, new THREE.BoxGeometry(0.022, 0.028, 0.028), parkerizedMat, 0.032, 0.024, -0.01);
  // Full-length Picatinny top rail
  addPart(gun, new THREE.BoxGeometry(0.03, 0.014, 0.44), metalMat, 0, 0.056, 0.14);
  // Handguard (octagonal M-LOK style)
  const hgLen = isBreacher ? 0.22 : isRecon ? 0.34 : 0.28;
  addPart(gun, new THREE.CylinderGeometry(0.027, 0.03, hgLen, 8), isHeavy ? metalMat : tanMat, 0, 0.012, 0.19 + hgLen * 0.5, Math.PI / 2);
  // Vertical foregrip
  addPart(gun, new THREE.CylinderGeometry(0.014, 0.017, 0.095, 8), polymerMat, 0, -0.062, 0.31, 0.1);
  // PEQ-15 IR laser designator module mounted on top front rail
  addPart(gun, new THREE.BoxGeometry(0.042, 0.028, 0.088), tanMat, 0, 0.062, 0.32);
  // Free-float steel barrel
  const barrelLen = isBreacher ? 0.16 : isRecon ? 0.38 : 0.24;
  const barrelEndZ = 0.19 + hgLen + barrelLen;
  addPart(gun, new THREE.CylinderGeometry(0.01, 0.013, barrelLen, 10), parkerizedMat, 0, 0.014, 0.19 + hgLen + barrelLen * 0.46, Math.PI / 2);

  // Suppressor on Recon / compensator on Assault & Heavy
  if (isRecon) {
    addPart(gun, new THREE.CylinderGeometry(0.021, 0.021, 0.19, 12), polymerMat, 0, 0.014, barrelEndZ + 0.04, Math.PI / 2);
  } else {
    addPart(gun, new THREE.CylinderGeometry(0.016, 0.015, 0.062, 8), metalMat, 0, 0.014, barrelEndZ - 0.01, Math.PI / 2);
  }

  // Buffer tube + crane buttstock with rubber recoil pad
  addPart(gun, new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), metalMat, 0, 0.012, -0.17, Math.PI / 2);
  addPart(gun, new THREE.BoxGeometry(0.042, 0.105, 0.13), isRecon ? tanMat : polymerMat, 0, -0.01, -0.25, 0.06);
  addPart(gun, new THREE.BoxGeometry(0.044, 0.118, 0.022), polymerMat, 0, -0.014, -0.32, 0.06);

  // Ergonomic pistol grip + magazine well + curved PMAG / drum for heavy
  addPart(gun, new THREE.BoxGeometry(0.036, 0.118, 0.048), polymerMat, 0, -0.088, -0.02, -0.3);
  if (isHeavy) {
    addPart(gun, new THREE.CylinderGeometry(0.068, 0.068, 0.068, 12), polymerMat, 0, -0.088, 0.11, 0, 0, Math.PI / 2);
  } else {
    addPart(gun, new THREE.BoxGeometry(0.031, 0.175, 0.066), tanMat, 0, -0.108, 0.125, 0.25);
  }

  // Optic: scope on Recon, EOTech-style holo sight on others
  if (isRecon) {
    addPart(gun, new THREE.CylinderGeometry(0.022, 0.022, 0.21, 10), metalMat, 0, 0.088, 0.05, Math.PI / 2);
    addPart(gun, new THREE.CylinderGeometry(0.028, 0.024, 0.055, 10), metalMat, 0, 0.088, 0.16, Math.PI / 2);
    addPart(gun, new THREE.CircleGeometry(0.023, 10), opticGlassMat, 0, 0.088, 0.189, 0, 0, 0, false);
  } else {
    addPart(gun, new THREE.BoxGeometry(0.046, 0.052, 0.088), polymerMat, 0, 0.086, 0.045);
    addPart(gun, new THREE.PlaneGeometry(0.036, 0.034), opticGlassMat, 0, 0.088, 0.091, 0, 0, 0, false);
  }

  // Layered volumetric crossed muzzle flash + bright forward core cone
  const muzzleZ = isRecon ? barrelEndZ + 0.18 : barrelEndZ + 0.08;
  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(0, 0.014, muzzleZ);
  muzzleFlash.visible = false;

  const starMat = new THREE.MeshBasicMaterial({
    map: muzzleStarTex,
    color: 0xffdd88,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const starFront = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), starMat);
  muzzleFlash.add(starFront);

  const sideMat = new THREE.MeshBasicMaterial({
    color: 0xffb84d,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const muzzleFlashCore = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.42, 8), sideMat);
  muzzleFlashCore.rotation.x = Math.PI / 2;
  muzzleFlashCore.position.z = 0.18;
  muzzleFlash.add(muzzleFlashCore);

  gun.add(muzzleFlash);
  return { gun, muzzleFlash, muzzleFlashCore };
}

/**
 * Anatomically proportioned 8-head human tactical operator (1.80 m tall, pelvis midpoint y=0.90 m)
 * with sculpted LatheGeometry limbs, articulated pelvis/hips/knees/ankles/shoulders/elbows,
 * varied human skin tones, visible eyes behind clear eyewear, progressive wound decal,
 * and 4 distinct combat loadouts (Assault, Breacher, Recon, Heavy).
 */
export function createBotModel(
  entityId: string,
  accentHex: number,
  contactShadowTex: THREE.CanvasTexture,
  vsPbr?: VerticalSlicePbrLibrary,
): ActorRig {
  const tex = getEnemyTextures();
  const h = hashId(entityId);
  const archetype = h % 4; // 0: Assault, 1: Breacher, 2: Recon, 3: Heavy
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Archetype color palettes & varied realistic human skin tones
  const skinTones = [0xd4a483, 0xb98562, 0xe2bc9e, 0x8e6045, 0x6b4632];
  const bduColors = [0x6a705c, 0x434a52, 0x9b896a, 0x4c5145];
  const pantColors = [0x625a48, 0x343940, 0x8b795c, 0x3b3e37];
  const vestColors = [0x393e35, 0x25292e, 0x695d48, 0x282d29];
  const tanHex = archetype === 1 ? 0x2e343a : archetype === 2 ? 0x8c7c60 : 0x5d5440;
  const hairColors = [0x1c1714, 0x3a2a1e, 0x24201c, 0x523b26];

  const uniform = pbrToStd(vsPbr?.sleeveCamo, bduColors[archetype], 0.9, 0.02, 0.85);
  const pants = pbrToStd(vsPbr?.sleeveCamo, pantColors[archetype], 0.92, 0.02, 0.8);
  const vest = new THREE.MeshStandardMaterial({
    color: vestColors[archetype],
    map: tex.vestMolle.map,
    bumpMap: tex.vestMolle.bumpMap,
    bumpScale: 0.028,
    roughnessMap: tex.vestMolle.roughnessMap,
    roughness: 0.85,
    metalness: 0.08,
  });
  const leather = pbrToStd(vsPbr?.gloveLeather, 0x241e19, 0.54, 0.1, 0.65);
  const tanGear = pbrToStd(vsPbr?.olivePolymer, tanHex, 0.62, 0.08, 0.5);
  const scarf = pbrToStd(vsPbr?.clothCream, archetype === 2 ? 0xc0aa86 : 0x887b66, 0.95, 0.0, 0.65);
  const accent = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.48, metalness: 0.16 });
  const skin = pbrToStd(vsPbr?.skin, skinTones[h % skinTones.length], 0.68, 0.02, 0.35);
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColors[(h >> 2) % hairColors.length], roughness: 0.92 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xeae6e0, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: archetype === 2 ? 0x3b4d5a : 0x2f2318, roughness: 0.2 });
  const metal = pbrToStd(vsPbr?.bluedSteel, 0x30363e, 0.26, 0.9, 0.45);
  const parkerized = pbrToStd(vsPbr?.parkerizedSteel, 0x3e444a, 0.36, 0.84, 0.5);
  const polymer = pbrToStd(vsPbr?.stippledPolymer, 0x1d2024, 0.54, 0.1, 0.55);
  const clearLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xcfe4ee,
    transparent: true,
    opacity: 0.36,
    roughness: 0.05,
    metalness: 0.15,
    clearcoat: 1.0,
  });
  const goggleGlass = new THREE.MeshPhysicalMaterial({
    color: 0x182630,
    emissive: accentHex,
    emissiveIntensity: 0.16,
    roughness: 0.06,
    metalness: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const nvgLensMat = new THREE.MeshStandardMaterial({
    color: 0x0a2e20,
    emissive: 0x18d688,
    emissiveIntensity: 0.52,
    roughness: 0.12,
    metalness: 0.85,
  });
  const woundMat = new THREE.MeshStandardMaterial({
    color: 0x5c0c0b,
    roughness: 0.28,
    metalness: 0.1,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const hitMaterials = [uniform, pants, vest, skin];

  const bodyScale = archetype === 3 ? 1.05 : archetype === 2 ? 0.98 : 1.0;
  bodyPivot.scale.setScalar(bodyScale);

  // Soft grounded contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18 * bodyScale, 1.18 * bodyScale),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  root.add(shadow);

  // --- Shared anatomical Lathe profiles (exact 8-head scale, 1 head ≈ 0.225 m) ---
  // Thigh: 0.45 m long (y=0 hip down to y=-0.45 knee)
  const thighGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.068, -0.45),
    new THREE.Vector2(0.082, -0.34),
    new THREE.Vector2(0.098, -0.18), // quadriceps peak
    new THREE.Vector2(0.104, -0.06),
    new THREE.Vector2(0.092, 0.02),
  ], 14);
  // Calf/shin: 0.37 m long (y=0 knee down to y=-0.37 ankle)
  const calfGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.052, -0.37), // ankle / Achilles taper
    new THREE.Vector2(0.062, -0.26),
    new THREE.Vector2(0.084, -0.12), // gastrocnemius calf peak
    new THREE.Vector2(0.078, -0.02),
    new THREE.Vector2(0.07, 0.02),
  ], 14);
  // Torso contour: 0.56 m (pelvis waist -> athletic V-taper ribcage -> trapezius/shoulders)
  const torsoGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.175, 0.0),
    new THREE.Vector2(0.182, 0.14), // core / obliques
    new THREE.Vector2(0.222, 0.34), // lat/pectoral expansion
    new THREE.Vector2(0.232, 0.45), // upper chest
    new THREE.Vector2(0.148, 0.54), // trapezius slope
    new THREE.Vector2(0.09, 0.565), // neck base
  ], 16);
  // Upper arm: 0.28 m along +Y (rotated forward onto shoulder)
  const upperArmGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.056, 0.0),
    new THREE.Vector2(0.068, 0.1), // bicep/tricep swell
    new THREE.Vector2(0.076, 0.22), // deltoid transition
    new THREE.Vector2(0.062, 0.28),
  ], 12);
  // Forearm: 0.25 m along +Y (wrist taper)
  const forearmGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.04, 0.0), // wrist
    new THREE.Vector2(0.052, 0.11),
    new THREE.Vector2(0.059, 0.2), // brachioradialis swell
    new THREE.Vector2(0.052, 0.25),
  ], 12);

  // --- Pelvis Pivot at EXACT 50% Midpoint (y = 0.90 m) ---
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.9, 0);
  bodyPivot.add(pelvis);

  const pelvisMesh = addPart(pelvis, new THREE.CylinderGeometry(0.195, 0.188, 0.16, 14), pants, 0, 0.02, 0);
  pelvisMesh.scale.set(1.12, 1, 0.78);
  const belt = addPart(pelvis, new THREE.CylinderGeometry(0.206, 0.204, 0.07, 16), tanGear, 0, 0.075, 0);
  belt.scale.set(1.14, 1, 0.82);
  // Cobra tactical buckle + rear dump pouch & IFAK medkit
  addPart(pelvis, new THREE.BoxGeometry(0.074, 0.052, 0.036), metal, 0, 0.075, 0.172);
  addPart(pelvis, new THREE.BoxGeometry(0.14, 0.13, 0.08), vest, -0.13, 0.02, -0.168);
  addPart(pelvis, new THREE.BoxGeometry(0.13, 0.105, 0.08), tanGear, 0.13, 0.04, -0.166);
  addPart(pelvis, new THREE.BoxGeometry(0.05, 0.02, 0.018), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 }), 0.13, 0.05, -0.208);

  // --- Articulated Legs (Hip -> Thigh -> Knee -> Calf -> Ankle -> Boot sole at exact y=0.0!) ---
  const makeLeg = (x: number, isRight: boolean) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.0, 0); // World y = 0.90 m (exact midpoint!)

    const thigh = addPart(leg, thighGeo, pants, 0, 0, 0);
    thigh.scale.set(1.04, 1, 1.08);
    // Drop-leg straps
    [-0.15, -0.29].forEach((sy) => {
      addPart(leg, new THREE.TorusGeometry(0.094, 0.009, 6, 14), polymer, 0, sy, 0, Math.PI / 2).scale.set(1.02, 1.08, 1);
    });
    if (isRight) {
      addPart(leg, new THREE.BoxGeometry(0.06, 0.17, 0.1), tanGear, 0.105, -0.2, 0.012, 0.08);
      addPart(leg, new THREE.BoxGeometry(0.04, 0.085, 0.05), polymer, 0.108, -0.105, -0.02, -0.35);
    } else {
      addPart(leg, new THREE.BoxGeometry(0.052, 0.15, 0.125), vest, -0.105, -0.19, 0.008);
    }

    // Articulated knee pivot (exact y = -0.45 -> world 0.45 m)
    const knee = new THREE.Group();
    knee.position.set(0, -0.45, 0);
    addPart(knee, new THREE.SphereGeometry(0.072, 12, 10), pants, 0, 0, 0.006);
    addPart(knee, new THREE.SphereGeometry(0.064, 10, 8), polymer, 0, 0.002, 0.046).scale.set(1.05, 1.04, 0.56);
    addPart(knee, new THREE.BoxGeometry(0.078, 0.058, 0.022), tanGear, 0, 0.002, 0.074);

    const calf = addPart(knee, calfGeo, pants, 0, 0, -0.006);
    calf.scale.set(1.0, 1, 1.08);
    if (archetype === 3) {
      addPart(knee, new THREE.CylinderGeometry(0.086, 0.074, 0.24, 10, 1, false, -0.9, 1.8), polymer, 0, -0.16, 0.018);
    }
    // Bloused trouser cuff above boot top
    addPart(knee, new THREE.TorusGeometry(0.068, 0.016, 6, 12), pants, 0, -0.285, -0.006, Math.PI / 2);

    // Articulated Ankle Pivot (exact y = -0.37 -> world 0.08 m; boot sole hits exact y = 0.0 m!)
    const ankle = new THREE.Group();
    ankle.position.set(0, -0.37, 0);
    addPart(ankle, new THREE.CylinderGeometry(0.062, 0.066, 0.095, 12), leather, 0, 0.032, -0.004);
    addPart(ankle, new THREE.BoxGeometry(0.118, 0.06, 0.195), leather, 0, -0.032, 0.045);
    addPart(ankle, new THREE.SphereGeometry(0.059, 10, 8), leather, 0, -0.032, 0.135).scale.set(1.0, 0.58, 0.96);
    // Lugged rubber sole & heel resting flat at y = -0.08 (world 0.0!)
    addPart(ankle, new THREE.BoxGeometry(0.128, 0.024, 0.246), polymer, 0, -0.068, 0.052);
    addPart(ankle, new THREE.BoxGeometry(0.118, 0.014, 0.072), polymer, 0, -0.073, -0.038);
    addPart(ankle, new THREE.BoxGeometry(0.056, 0.014, 0.078), tanGear, 0, 0.012, 0.062, 0.45);
    knee.add(ankle);

    leg.add(knee);
    pelvis.add(leg);
    return { leg, knee, ankle };
  };
  const { leg: leftLeg, knee: leftKnee, ankle: leftAnkle } = makeLeg(-0.118, false);
  const { leg: rightLeg, knee: rightKnee, ankle: rightAnkle } = makeLeg(0.118, true);

  // --- Sculpted Anatomical Torso (mounted on pelvis at y = 0.08 -> world 0.98 m) ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  const upperBody = addPart(torso, torsoGeo, uniform, 0, 0.0, 0);
  upperBody.scale.set(1.12, 1.0, 0.78);

  // Progressive crimson wound soak decal on torso (revealed when injured!)
  const woundMark = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), woundMat);
  woundMark.position.set(-0.04, 0.26, 0.204);
  woundMark.scale.set(1.1, 0.85, 1);
  woundMark.visible = false;
  torso.add(woundMark);

  // Contoured ballistic plate carrier (tapered to let shoulders/arms articulate freely)
  const carrier = addPart(torso, new THREE.CylinderGeometry(0.228, 0.208, 0.4, 16), vest, 0, 0.25, 0.01);
  carrier.scale.set(1.08, 1, 0.82);
  addPart(torso, new THREE.BoxGeometry(0.295, 0.34, 0.078), vest, 0, 0.26, 0.168, 0.05);
  addPart(torso, new THREE.BoxGeometry(0.285, 0.33, 0.068), vest, 0, 0.26, -0.162, -0.05);
  if (archetype === 1 || archetype === 3) {
    addPart(torso, new THREE.BoxGeometry(0.2, 0.14, 0.048), vest, 0, 0.03, 0.18, -0.12);
    addPart(torso, new THREE.CylinderGeometry(0.132, 0.168, 0.088, 12, 1, false, -1.6, 3.2), vest, 0, 0.47, 0.01);
  }
  // Padded shoulder straps + team ID patch
  [-0.13, 0.13].forEach((sx) => {
    addPart(torso, new THREE.CapsuleGeometry(0.042, 0.16, 4, 10), tanGear, sx, 0.46, 0.015, Math.PI / 2);
  });
  addPart(torso, new THREE.BoxGeometry(0.22, 0.052, 0.028), accent, 0, 0.38, 0.208);
  // Triple magazine pouches + radio + frag pouch + tourniquet
  [-0.095, 0, 0.095].forEach((px) => {
    addPart(torso, new THREE.CapsuleGeometry(0.036, 0.11, 4, 8), tanGear, px, 0.125, 0.206);
    addPart(torso, new THREE.BoxGeometry(0.046, 0.042, 0.036), polymer, px, 0.195, 0.208);
  });
  addPart(torso, new THREE.CylinderGeometry(0.034, 0.034, 0.088, 10), vest, 0.158, 0.2, 0.17);
  addPart(torso, new THREE.BoxGeometry(0.062, 0.145, 0.052), polymer, -0.158, 0.29, 0.158);
  addPart(torso, new THREE.CylinderGeometry(0.005, 0.009, 0.29, 6), metal, -0.158, 0.5, 0.158, -0.08);
  addPart(torso, new THREE.CylinderGeometry(0.018, 0.018, 0.11, 8), polymer, 0.132, 0.33, 0.198, 0, 0, Math.PI / 2);
  addPart(torso, new THREE.BoxGeometry(0.024, 0.038, 0.036), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 }), 0.132, 0.33, 0.204);
  // Rear hydration/assault pack
  addPart(torso, new THREE.CapsuleGeometry(0.13, 0.22, 6, 12), tanGear, 0, 0.27, -0.208).scale.set(1.12, 1, 0.65);
  addPart(torso, new THREE.BoxGeometry(0.2, 0.15, 0.054), vest, 0, 0.22, -0.285);
  if (archetype === 1) {
    addPart(torso, new THREE.SphereGeometry(0.024, 8, 6), new THREE.MeshBasicMaterial({ color: accentHex }), -0.13, 0.5, -0.075, 0, 0, 0, false);
  }

  // --- Anatomical Neck, Shemagh & 1-Head Proportioned Human Face (0.225 m tall, y=1.57..1.80 m!) ---
  addPart(torso, new THREE.CylinderGeometry(0.068, 0.086, 0.12, 12), skin, 0, 0.585, 0);
  const scarfTorus = addPart(torso, new THREE.TorusGeometry(0.112, 0.042, 8, 18), scarf, 0, 0.558, 0.01, Math.PI / 2 + 0.1);
  scarfTorus.scale.set(1.12, 0.96, 1.0);

  const head = new THREE.Group();
  head.position.set(0, 0.695, 0.008); // Head center ~1.675 m; crown ~1.80 m (EXACT 8-head height!)
  // Sculpted cranium & defined athletic jawline
  addPart(head, new THREE.SphereGeometry(0.114, 16, 14), skin, 0, 0.022, -0.004).scale.set(0.86, 1.06, 1.02);
  addPart(head, new THREE.SphereGeometry(0.088, 12, 10), skin, 0, -0.056, 0.028).scale.set(0.88, 0.88, 1.0);
  // Brow ridge, nose bridge, subtle cheeks & ears
  addPart(head, new THREE.BoxGeometry(0.105, 0.02, 0.032), skin, 0, 0.042, 0.098);
  addPart(head, new THREE.BoxGeometry(0.024, 0.044, 0.038), skin, 0, -0.002, 0.108, -0.14);
  [-0.098, 0.098].forEach((ex) => {
    addPart(head, new THREE.SphereGeometry(0.022, 8, 6), skin, ex, -0.004, -0.002).scale.set(0.52, 1.1, 0.8);
  });
  // Visible realistic human eyes & dark eyebrows (reads unmistakably human up close!)
  [-0.038, 0.038].forEach((ex) => {
    addPart(head, new THREE.BoxGeometry(0.038, 0.01, 0.012), hairMat, ex, 0.044, 0.106, 0, 0, ex > 0 ? -0.1 : 0.1, false);
    addPart(head, new THREE.SphereGeometry(0.016, 8, 6), scleraMat, ex, 0.024, 0.101, 0, 0, 0, false).scale.set(1.2, 0.72, 0.65);
    addPart(head, new THREE.SphereGeometry(0.009, 8, 6), irisMat, ex, 0.024, 0.109, 0, 0, 0, false);
  });

  // Lower-face tactical gaiter / balaclava (leave Assault & Recon jaw partly visible for human variation)
  if (archetype === 3) {
    addPart(head, new THREE.SphereGeometry(0.102, 14, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.44), polymer, 0, -0.012, 0.034).scale.set(0.96, 1.0, 1.06);
  } else if (archetype === 1) {
    addPart(head, new THREE.SphereGeometry(0.098, 14, 10, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.46), vest, 0, -0.012, 0.022).scale.set(0.92, 1.02, 1.04);
  } else {
    // Natural mouth/stubble shadow line under nose
    addPart(head, new THREE.BoxGeometry(0.046, 0.008, 0.012), hairMat, 0, -0.046, 0.102, 0, 0, 0, false);
  }

  // Ballistic FAST Helmet Shell + rim + ARC rails + headset
  const helmetShell = addPart(
    head,
    new THREE.SphereGeometry(0.136, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    archetype === 2 ? tanGear : vest,
    0,
    0.04,
    -0.01,
  );
  helmetShell.scale.set(0.96, 0.94, 1.08);
  const helmRim = addPart(head, new THREE.TorusGeometry(0.129, 0.012, 6, 20), polymer, 0, 0.016, -0.008, Math.PI / 2);
  helmRim.scale.set(0.96, 1.08, 1.0);
  [-0.13, 0.13].forEach((rx) => {
    addPart(head, new THREE.BoxGeometry(0.016, 0.022, 0.13), polymer, rx, 0.042, 0.012);
    addPart(head, new THREE.CylinderGeometry(0.038, 0.038, 0.036, 12), tanGear, rx * 1.04, -0.006, -0.008, 0, 0, Math.PI / 2);
  });
  addPart(head, new THREE.BoxGeometry(0.068, 0.038, 0.016), accent, 0, 0.112, -0.118, -0.45);
  addPart(head, new THREE.CylinderGeometry(0.005, 0.005, 0.11, 6), polymer, -0.088, -0.036, 0.08, 0.3, 0, 1.1);

  // AN/PVS-31 NVG shroud on Assault / Breacher / Heavy
  addPart(head, new THREE.BoxGeometry(0.058, 0.054, 0.034), metal, 0, 0.104, 0.122, -0.22);
  if (archetype === 0 || archetype === 1 || archetype === 3) {
    const nvgMount = new THREE.Group();
    nvgMount.position.set(0, 0.116, 0.138);
    nvgMount.rotation.x = archetype === 1 ? -0.15 : -0.62;
    addPart(nvgMount, new THREE.BoxGeometry(0.072, 0.022, 0.048), metal, 0, 0.016, 0.02);
    [-0.026, 0.026].forEach((nx) => {
      addPart(nvgMount, new THREE.CylinderGeometry(0.016, 0.018, 0.078, 10), polymer, nx, 0.016, 0.05, Math.PI / 2);
      addPart(nvgMount, new THREE.CircleGeometry(0.014, 10), nvgLensMat, nx, 0.016, 0.09, 0, 0, 0, false);
    });
    head.add(nvgMount);
  }

  // Eyewear: clear ballistic shooting glasses on Assault/Recon (eyes visible!), curved visor on Breacher, goggles on Heavy
  if (archetype === 1) {
    addPart(head, new THREE.CylinderGeometry(0.138, 0.138, 0.096, 16, 1, true, -0.95, 1.9), goggleGlass, 0, 0.0, 0.012, 0, 0, 0, false);
  } else {
    const lensMat = archetype === 3 ? goggleGlass : clearLensMat;
    [-0.042, 0.042].forEach((gx) => {
      addPart(head, new THREE.BoxGeometry(0.072, 0.046, 0.016), polymer, gx, 0.026, 0.116, 0, gx > 0 ? -0.18 : 0.18, 0, false);
      addPart(head, new THREE.BoxGeometry(0.062, 0.036, 0.008), lensMat, gx, 0.026, 0.123, 0, gx > 0 ? -0.18 : 0.18, 0, false);
    });
  }
  torso.add(head);

  // --- Articulated Arms with Sculpted Deltoids, Exact Joint-Aligned Limbs, Elbow Pivots & Gloved Hands ---
  const _up = new THREE.Vector3(0, 1, 0);
  const makeAlignedLimb = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    from: THREE.Vector3,
    to: THREE.Vector3,
    baseLen: number,
  ) => {
    const dir = to.clone().sub(from);
    const len = dir.length();
    const m = addPart(parent, geo, mat, from.x, from.y, from.z);
    m.scale.set(1, len / baseLen, 1);
    m.quaternion.setFromUnitVectors(_up, dir.normalize());
    return m;
  };

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.268, 0.44, 0.0);
  addPart(leftArm, new THREE.SphereGeometry(archetype === 3 ? 0.104 : 0.088, 12, 10), archetype === 3 ? vest : accent, 0, 0.01, 0).scale.set(1.0, 0.94, 1.04);
  const lElbowPos = new THREE.Vector3(0.045, -0.145, 0.23);
  makeAlignedLimb(leftArm, upperArmGeo, uniform, new THREE.Vector3(0, 0, 0), lElbowPos, 0.28);
  const leftElbow = new THREE.Group();
  leftElbow.position.copy(lElbowPos);
  addPart(leftElbow, new THREE.SphereGeometry(0.056, 10, 8), polymer, 0, 0, 0);
  const lHandPos = new THREE.Vector3(0.185, 0.07, 0.255);
  makeAlignedLimb(leftElbow, forearmGeo, uniform, new THREE.Vector3(0, 0, 0), lHandPos, 0.25);
  const lHand = addPart(leftElbow, new THREE.BoxGeometry(0.072, 0.048, 0.085), leather, lHandPos.x, lHandPos.y, lHandPos.z, 0, 0.42);
  addPart(lHand, new THREE.BoxGeometry(0.068, 0.02, 0.036), polymer, 0, 0.022, 0.004, 0, 0, 0, false);
  leftArm.add(leftElbow);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.268, 0.44, 0.0);
  addPart(rightArm, new THREE.SphereGeometry(archetype === 3 ? 0.104 : 0.088, 12, 10), archetype === 3 ? vest : accent, 0, 0.01, 0).scale.set(1.0, 0.94, 1.04);
  const rElbowPos = new THREE.Vector3(-0.045, -0.14, 0.22);
  makeAlignedLimb(rightArm, upperArmGeo, uniform, new THREE.Vector3(0, 0, 0), rElbowPos, 0.28);
  const rightElbow = new THREE.Group();
  rightElbow.position.copy(rElbowPos);
  addPart(rightElbow, new THREE.SphereGeometry(0.056, 10, 8), polymer, 0, 0, 0);
  const rHandPos = new THREE.Vector3(-0.046, 0.055, 0.215);
  makeAlignedLimb(rightElbow, forearmGeo, uniform, new THREE.Vector3(0, 0, 0), rHandPos, 0.25);
  const rHand = addPart(rightElbow, new THREE.BoxGeometry(0.068, 0.05, 0.082), leather, rHandPos.x, rHandPos.y, rHandPos.z);
  addPart(rHand, new THREE.BoxGeometry(0.064, 0.02, 0.032), polymer, 0, 0.022, 0.004, 0, 0, 0, false);
  rightArm.add(rightElbow);

  const { gun, muzzleFlash, muzzleFlashCore } = buildBotCarbine(
    metal,
    parkerized,
    polymer,
    goggleGlass,
    tanGear,
    archetype,
    tex.muzzleStar,
  );
  gun.position.set(-0.088, -0.068, 0.44);
  rightArm.add(gun);
  torso.add(rightArm);

  const hp = attachOverheadHpBar(root, 2.2 * bodyScale);

  // Hitboxes aligned cleanly with exact 8-head height (1.80 m)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const headHit = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.38), hitMat);
  headHit.position.set(0, 1.67, 0);
  headHit.userData = { entityId, hitZone: 'head' };
  bodyPivot.add(headHit);

  const bodyHit = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.48, 0.48), hitMat);
  bodyHit.position.set(0, 0.74, 0);
  bodyHit.userData = { entityId, hitZone: 'body' };
  bodyPivot.add(bodyHit);

  return {
    root,
    bodyPivot,
    pelvis,
    torso,
    head,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftAnkle,
    rightAnkle,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    woundMark,
    gunGroup: gun,
    muzzleFlash,
    muzzleFlashCore,
    hpBarBg: hp.bg,
    hpBarFill: hp.fill,
    hitMeshes: [headHit, bodyHit],
    hitMaterials,
    archetype,
  };
}

export type ZombieVariant = 'walker' | 'runner' | 'brute';

/**
 * Gritty, realistic anatomically sculpted zombie model with necrotic PBR flesh textures,
 * bloodied torn garments, exposed teeth/jaw, clawed hands, articulated knees, and
 * armored riot-officer gear on Brute variants.
 */
export function createZombieModel(
  entityId: string,
  variant: ZombieVariant,
  contactShadowTex: THREE.CanvasTexture,
  _vsPbr?: VerticalSlicePbrLibrary,
): ActorRig {
  const tex = getEnemyTextures();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const scale = variant === 'brute' ? 1.28 : variant === 'runner' ? 0.94 : 1.0;
  bodyPivot.scale.setScalar(scale);

  const skinSet =
    variant === 'brute'
      ? tex.zombieSkinBrute
      : variant === 'runner'
        ? tex.zombieSkinRunner
        : tex.zombieSkinWalker;
  const clothColor = variant === 'brute' ? 0x2c343c : variant === 'runner' ? 0x5c3632 : 0x504e42;
  const eyeColor = variant === 'brute' ? 0xffae24 : variant === 'runner' ? 0xff3b3b : 0xbef264;

  const skin = new THREE.MeshStandardMaterial({
    color: 0xd8d8d2,
    map: skinSet.map,
    bumpMap: skinSet.bumpMap,
    bumpScale: 0.035,
    roughnessMap: skinSet.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
  });
  const cloth = new THREE.MeshStandardMaterial({
    color: clothColor,
    map: tex.zombieCloth.map,
    bumpMap: tex.zombieCloth.bumpMap,
    bumpScale: 0.025,
    roughness: 0.95,
    metalness: 0.02,
  });
  const armor = new THREE.MeshStandardMaterial({
    color: 0x2c323a,
    roughness: 0.42,
    metalness: 0.62,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xc2b296,
    roughness: 0.72,
    metalness: 0.02,
  });
  const goreMat = new THREE.MeshStandardMaterial({
    color: 0x5c0f0e,
    roughness: 0.22,
    metalness: 0.12,
  });
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x090707 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeColor,
    emissive: eyeColor,
    emissiveIntensity: 0.95,
    roughness: 0.12,
  });
  const hitMaterials = [skin, cloth];

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18 * scale, 1.18 * scale),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  root.add(shadow);

  // --- Articulated Shambling Legs ---
  const makeLeg = (x: number, isRight: boolean) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.85, 0);
    addPart(leg, new THREE.CylinderGeometry(0.105, 0.082, 0.44, 12), cloth, 0, -0.22, 0);

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    addPart(knee, new THREE.SphereGeometry(0.08, 10, 8), skin, 0, 0, 0.015);
    // Torn trouser cuff on one leg exposing rotted shin
    addPart(knee, new THREE.CylinderGeometry(0.076, 0.058, 0.34, 10), isRight && variant === 'walker' ? cloth : skin, 0, -0.17, -0.01);
    if (variant === 'brute') {
      addPart(knee, new THREE.BoxGeometry(0.13, 0.24, 0.055), armor, 0, -0.15, 0.068);
    }
    addPart(knee, new THREE.BoxGeometry(0.128, 0.072, 0.22), variant === 'brute' ? armor : skin, 0, -0.37, 0.045);
    addPart(knee, new THREE.SphereGeometry(0.062, 10, 8), variant === 'brute' ? armor : skin, 0, -0.37, 0.145).scale.set(1.0, 0.65, 0.9);
    leg.add(knee);

    bodyPivot.add(leg);
    return { leg, knee };
  };
  const { leg: leftLeg, knee: leftKnee } = makeLeg(-0.14, false);
  const { leg: rightLeg, knee: rightKnee } = makeLeg(0.14, true);

  // Pelvis
  addPart(bodyPivot, new THREE.CylinderGeometry(0.2, 0.185, 0.18, 12), cloth, 0, 0.87, 0).scale.set(1.1, 1, 0.76);

  // --- Hunched Sculpted Torso with Torn Strips, Exposed Ribs & Gore ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.94, 0.02);
  torso.rotation.x = variant === 'runner' ? 0.24 : 0.16;
  bodyPivot.add(torso);

  const chest = addPart(torso, new THREE.CylinderGeometry(0.248, 0.185, 0.56, 14), cloth, 0, 0.27, 0.03);
  chest.scale.set(1.1, 1, 0.76);

  // Tattered cloth strips hanging down around waist
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPart(torso, new THREE.BoxGeometry(0.09, 0.2, 0.02), cloth, Math.sin(a) * 0.18, -0.02, Math.cos(a) * 0.13, 0.08, a, (i % 2 === 0 ? 1 : -1) * 0.12);
  }

  // Visceral exposed chest wound + rib accents on Walker & Runner
  if (variant !== 'brute') {
    addPart(torso, new THREE.SphereGeometry(0.12, 10, 8), goreMat, 0.01, 0.28, 0.16).scale.set(1.25, 1.05, 0.4);
    for (let r = 0; r < 3; r++) {
      addPart(torso, new THREE.TorusGeometry(0.115, 0.013, 6, 12, Math.PI * 0.7), boneMat, 0, 0.22 + r * 0.055, 0.13, 0.15, 0, -Math.PI * 0.85);
    }
    // Slight spine hump nodes along back
    for (let s = 0; s < 4; s++) {
      addPart(torso, new THREE.SphereGeometry(0.034, 6, 6), boneMat, 0, 0.18 + s * 0.09, -0.155);
    }
  } else {
    // Brute: heavy riot-officer ballistic armor, bolted pauldrons, chains
    addPart(torso, new THREE.CapsuleGeometry(0.165, 0.26, 6, 12), armor, 0, 0.29, 0.04).scale.set(1.48, 1, 0.78);
    addPart(torso, new THREE.BoxGeometry(0.32, 0.34, 0.09), armor, 0, 0.3, 0.21);
    [-0.25, 0.25].forEach((sx) => {
      addPart(torso, new THREE.SphereGeometry(0.155, 12, 10), armor, sx, 0.44, 0.02).scale.set(1.18, 0.82, 1.08);
    });
    // Crossed metallic restraint band across chest
    addPart(torso, new THREE.BoxGeometry(0.5, 0.04, 0.04), boneMat, 0, 0.28, 0.26, 0, 0, 0.55);
    addPart(torso, new THREE.BoxGeometry(0.5, 0.04, 0.04), goreMat, 0, 0.28, 0.26, 0, 0, -0.55);
  }

  // --- Sculpted Head with Sunken Sockets, Glowing Irises, Teeth & Animated Jaw ---
  const head = new THREE.Group();
  head.position.set(0, 0.67, 0.08);
  head.rotation.x = 0.08;
  addPart(head, new THREE.SphereGeometry(0.145, 16, 14), skin, 0, 0.02, 0).scale.set(0.9, 1.06, 1.06);
  // Gaunt cheekbones + brow ridge
  addPart(head, new THREE.BoxGeometry(0.145, 0.032, 0.045), skin, 0, 0.056, 0.125);
  addPart(head, new THREE.BoxGeometry(0.032, 0.048, 0.042), goreMat, 0, -0.01, 0.14);
  // Hollow eye sockets + glossy eerie eyes
  [-0.052, 0.052].forEach((ex) => {
    addPart(head, new THREE.SphereGeometry(0.036, 10, 8), socketMat, ex, 0.022, 0.128, 0, 0, 0, false);
    addPart(head, new THREE.SphereGeometry(0.017, 10, 8), eyeMat, ex, 0.022, 0.15, 0, 0, 0, false);
  });
  // Darkened bloodied mouth cavity + upper teeth
  addPart(head, new THREE.BoxGeometry(0.095, 0.045, 0.04), socketMat, 0, -0.048, 0.126);
  for (let t = -2; t <= 2; t++) {
    addPart(head, new THREE.BoxGeometry(0.013, 0.016, 0.015), boneMat, t * 0.016, -0.035, 0.145, 0, 0, 0, false);
  }
  // Articulated lower jaw hanging slightly open
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.058, 0.02);
  addPart(jaw, new THREE.SphereGeometry(0.088, 10, 8), skin, 0, -0.026, 0.042).scale.set(0.84, 0.85, 1.05);
  addPart(jaw, new THREE.BoxGeometry(0.068, 0.024, 0.025), goreMat, 0, -0.008, 0.118);
  head.add(jaw);

  if (variant === 'brute') {
    // Cracked SWAT riot helmet & tilted half-shattered visor
    addPart(head, new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), armor, 0, 0.042, -0.01).scale.set(0.98, 0.96, 1.1);
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b4856,
      transparent: true,
      opacity: 0.52,
      roughness: 0.18,
      metalness: 0.35,
      clearcoat: 1.0,
    });
    addPart(head, new THREE.CylinderGeometry(0.172, 0.172, 0.11, 14, 1, true, -0.82, 1.64), visorMat, 0, 0.0, 0.01, 0.18, 0, 0.08, false);
  } else {
    // Patchy ragged hair clumps
    addPart(head, new THREE.SphereGeometry(0.142, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), new THREE.MeshStandardMaterial({ color: 0x241d17, roughness: 0.96 }), 0, 0.048, -0.022).scale.set(0.92, 0.96, 1.06);
  }
  torso.add(head);

  // --- Gaunt Reaching Arms with Clawed Hands ---
  const makeArm = (x: number) => {
    const arm = new THREE.Group();
    arm.position.set(x, 0.43, 0.05);
    addPart(arm, new THREE.SphereGeometry(0.094, 10, 8), variant === 'brute' ? armor : cloth, 0, 0, 0);
    addPart(arm, new THREE.CapsuleGeometry(0.062, 0.24, 5, 10), cloth, 0, -0.02, 0.13, Math.PI / 2);
    addPart(arm, new THREE.CapsuleGeometry(0.05, 0.26, 5, 10), skin, 0, -0.03, 0.36, Math.PI / 2 + 0.08);
    // Bloodied hand + 3 sharp curved claws
    addPart(arm, new THREE.SphereGeometry(0.05, 8, 6), goreMat, 0, -0.045, 0.51).scale.set(0.88, 0.72, 1.32);
    [-0.028, 0, 0.028].forEach((cx) => {
      addPart(arm, new THREE.ConeGeometry(0.011, 0.075, 5), boneMat, cx, -0.055, 0.575, Math.PI / 2 + 0.38);
    });
    torso.add(arm);
    return arm;
  };
  const leftArm = makeArm(-0.31);
  const rightArm = makeArm(0.31);

  const hp = attachOverheadHpBar(root, 2.1 * scale);

  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const headHit = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.44, 0.45), hitMat);
  headHit.position.set(0, 1.64, 0.1);
  headHit.userData = { entityId, hitZone: 'head' };
  bodyPivot.add(headHit);

  const bodyHit = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.38, 0.55), hitMat);
  bodyHit.position.set(0, 0.78, 0.04);
  bodyHit.userData = { entityId, hitZone: 'body' };
  bodyPivot.add(bodyHit);

  return {
    root,
    bodyPivot,
    torso,
    head,
    jaw,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftArm,
    rightArm,
    hpBarBg: hp.bg,
    hpBarFill: hp.fill,
    hitMeshes: [headHit, bodyHit],
    hitMaterials,
  };
}

/**
 * Detailed M67 fragmentation grenade with cast olive hull, safety lever spoon, fuse collar & pull ring.
 */
export function createGrenadeModel(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x3b4832, roughness: 0.66, metalness: 0.24 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x8f99a3, metalness: 0.9, roughness: 0.24 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.2 });

  const pts = [
    new THREE.Vector2(0.0, -0.115),
    new THREE.Vector2(0.068, -0.098),
    new THREE.Vector2(0.104, -0.042),
    new THREE.Vector2(0.108, 0.025),
    new THREE.Vector2(0.088, 0.085),
    new THREE.Vector2(0.046, 0.11),
    new THREE.Vector2(0.0, 0.112),
  ];
  addPart(g, new THREE.LatheGeometry(pts, 14), hullMat, 0, 0, 0);
  addPart(g, new THREE.TorusGeometry(0.107, 0.008, 6, 16), steelMat, 0, 0.01, 0, Math.PI / 2, 0, 0, false);
  addPart(g, new THREE.CylinderGeometry(0.036, 0.044, 0.065, 10), steelMat, 0, 0.135, 0);
  const spoonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.16, 0),
    new THREE.Vector3(-0.075, 0.155, 0),
    new THREE.Vector3(-0.125, 0.055, 0),
    new THREE.Vector3(-0.115, -0.075, 0),
  ]);
  addPart(g, new THREE.TubeGeometry(spoonCurve, 10, 0.012, 6, false), steelMat, 0, 0, 0);
  addPart(g, new THREE.TorusGeometry(0.034, 0.006, 6, 14), ringMat, 0.048, 0.145, 0, 0, 0, 0, false);
  return g;
}
