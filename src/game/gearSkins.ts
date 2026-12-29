import * as THREE from 'three';
import { GLOVES, KITS } from './data';
import type { GloveId, KitId } from './types';

export interface GloveMaterialBundle {
  fullFinger: boolean;
  leather: THREE.MeshStandardMaterial;
  fabric: THREE.MeshStandardMaterial;
  armor: THREE.MeshPhysicalMaterial;
  accent: THREE.MeshStandardMaterial;
  strap: THREE.MeshStandardMaterial;
  cord: THREE.MeshStandardMaterial;
}

export interface KitMaterialBundle {
  sleeve: THREE.MeshStandardMaterial;
  cuff: THREE.MeshStandardMaterial;
  accentColor: number;
}

const gloveCache = new Map<GloveId, GloveMaterialBundle>();
const kitCache = new Map<KitId, KitMaterialBundle>();

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function heightToNormal(heightCanvas: HTMLCanvasElement, strength = 2.2): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const outCtx = out.getContext('2d')!;
  const img = outCtx.createImageData(w, h);
  const d = img.data;

  const sample = (x: number, y: number) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * w + x) * 4;
      d[i] = Math.round((nx * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  outCtx.putImageData(img, 0, 0);
  return out;
}

function toColorTex(canvas: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function toDataTex(canvas: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function hexShift(hex: string, delta: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (n & 255) + delta));
  return `rgb(${r},${g},${b})`;
}

function buildLeatherMaps(
  baseHex: string,
  stitchHex: string,
  seed: number,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const [cA, ctx] = makeCanvas(256);
  const [cH, ctxH] = makeCanvas(256);
  const [cR, ctxR] = makeCanvas(256);
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctxH.fillStyle = '#808080';
  ctxH.fillRect(0, 0, 256, 256);
  ctxR.fillStyle = '#b8b8b8';
  ctxR.fillRect(0, 0, 256, 256);

  // Pebble grain leather pores & subtle scuff wear
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 1 + rand() * 2.4;
    const hi = rand() > 0.45;
    ctx.fillStyle = hi ? hexShift(baseHex, 14) : hexShift(baseHex, -16);
    ctx.globalAlpha = 0.22 + rand() * 0.2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctxH.fillStyle = hi ? '#9e9e9e' : '#5e5e5e';
    ctxH.globalAlpha = 0.45;
    ctxH.fillRect(x, y, r * 1.1, r * 1.1);

    ctxR.fillStyle = hi ? '#a2a2a2' : '#d2d2d2';
    ctxR.globalAlpha = 0.25;
    ctxR.fillRect(x, y, r * 1.2, r * 1.2);
  }
  ctx.globalAlpha = 1;
  ctxH.globalAlpha = 1;
  ctxR.globalAlpha = 1;

  // Fine tactical leather creasing across palm/knuckles
  ctx.strokeStyle = hexShift(baseHex, -24);
  ctxH.strokeStyle = '#383838';
  for (let i = 0; i < 16; i++) {
    const y = 16 + rand() * 224;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(rand() * 30, y);
    ctx.quadraticCurveTo(128, y + (rand() - 0.5) * 18, 226 + rand() * 30, y + (rand() - 0.5) * 8);
    ctx.stroke();

    ctxH.lineWidth = 1.8;
    ctxH.globalAlpha = 0.38;
    ctxH.beginPath();
    ctxH.moveTo(0, y);
    ctxH.lineTo(256, y + (rand() - 0.5) * 8);
    ctxH.stroke();
  }
  ctx.globalAlpha = 1;
  ctxH.globalAlpha = 1;

  // Double-needle perimeter tactical seam stitching
  ctx.strokeStyle = stitchHex;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(10, 10, 236, 236);
  ctx.setLineDash([5, 5]);
  ctx.globalAlpha = 0.45;
  ctx.strokeRect(16, 16, 224, 224);
  ctx.globalAlpha = 1;

  ctxH.strokeStyle = '#eaeaea';
  ctxH.lineWidth = 2.4;
  ctxH.setLineDash([6, 4]);
  ctxH.strokeRect(10, 10, 236, 236);

  return {
    map: toColorTex(cA, 1, 1),
    normalMap: toDataTex(heightToNormal(cH, 2.4), 1, 1),
    roughnessMap: toDataTex(cR, 1, 1),
  };
}

function buildCarbonWeaveMaps(
  baseHex: string,
  accentHex: string,
  isGold: boolean,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const [cA, ctx] = makeCanvas(256);
  const [cH, ctxH] = makeCanvas(256);
  const [cR, ctxR] = makeCanvas(256);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctxH.fillStyle = '#707070';
  ctxH.fillRect(0, 0, 256, 256);
  ctxR.fillStyle = isGold ? '#525252' : '#4a4a4a';
  ctxR.fillRect(0, 0, 256, 256);

  const cell = 12;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const diag = ((x / cell + y / cell) & 1) === 0;
      ctx.fillStyle = diag ? hexShift(baseHex, 24) : hexShift(baseHex, -12);
      ctx.fillRect(x, y, cell - 1, cell - 1);
      if (isGold && diag) {
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x + 1, y + 1, cell - 3, cell - 3);
        ctx.globalAlpha = 1;
      }
      ctxH.fillStyle = diag ? '#c2c2c2' : '#585858';
      ctxH.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      ctxR.fillStyle = diag ? '#383838' : '#707070';
      ctxR.fillRect(x, y, cell, cell);
    }
  }

  return {
    map: toColorTex(cA, 2, 2),
    normalMap: toDataTex(heightToNormal(cH, 2.8), 2, 2),
    roughnessMap: toDataTex(cR, 2, 2),
  };
}

function buildRipstopFabricMaps(
  baseHex: string,
  accentHex?: string,
  accentGrid = false,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const [cA, ctx] = makeCanvas(256);
  const [cH, ctxH] = makeCanvas(256);
  const [cR, ctxR] = makeCanvas(256);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctxH.fillStyle = '#808080';
  ctxH.fillRect(0, 0, 256, 256);
  ctxR.fillStyle = '#dcdcdc';
  ctxR.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 256; i += 6) {
    ctx.fillStyle = i % 18 === 0 ? hexShift(baseHex, 16) : hexShift(baseHex, -12);
    ctx.globalAlpha = i % 18 === 0 ? 0.52 : 0.25;
    ctx.fillRect(0, i, 256, 2);
    ctx.fillRect(i, 0, 2, 256);

    ctxH.fillStyle = i % 18 === 0 ? '#bcbcbc' : '#5c5c5c';
    ctxH.fillRect(0, i, 256, 2);
    ctxH.fillRect(i, 0, 2, 256);
  }
  ctx.globalAlpha = 1;

  if (accentGrid && accentHex) {
    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2;
    for (let i = 0; i < 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  return {
    map: toColorTex(cA, 2, 2),
    normalMap: toDataTex(heightToNormal(cH, 2.0), 2, 2),
    roughnessMap: toDataTex(cR, 2, 2),
  };
}

function buildCamoSleeveMaps(kitId: KitId, baseHex: string, accentHex: string): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const [cA, ctx] = makeCanvas(256);
  const [cH, ctxH] = makeCanvas(256);
  const [cR, ctxR] = makeCanvas(256);
  const seedMap: Record<KitId, number> = {
    multicam_desert: 101,
    shadow_urban: 202,
    woodland_spec: 303,
    arctic_alpine: 404,
    hazard_red: 505,
  };
  const rand = seededRand(seedMap[kitId]);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctxH.fillStyle = '#808080';
  ctxH.fillRect(0, 0, 256, 256);
  ctxR.fillStyle = '#e4e4e4';
  ctxR.fillRect(0, 0, 256, 256);

  const palettes: Record<KitId, string[]> = {
    multicam_desert: ['#7e6f52', '#4c4333', '#9d8968', '#3c382a'],
    shadow_urban: ['#1a1e24', '#313945', '#12161c', '#3d4756'],
    woodland_spec: ['#293622', '#4b5c3c', '#3b3324', '#1d2518'],
    arctic_alpine: ['#cdd5dd', '#6c7782', '#9ba7b2', '#444e59'],
    hazard_red: ['#171315', '#341418', '#2a2224', '#100d0e'],
  };
  const swatch = palettes[kitId];

  for (let i = 0; i < 42; i++) {
    const px = rand() * 256;
    const py = rand() * 256;
    const w = 18 + rand() * 48;
    const h = 10 + rand() * 28;
    ctx.fillStyle = swatch[i % swatch.length];
    ctx.globalAlpha = 0.55;
    if (kitId === 'arctic_alpine' || kitId === 'hazard_red') {
      // Angular splinter / tactical polygon shapes
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + w, py + rand() * 14);
      ctx.lineTo(px + w * 0.72, py + h);
      ctx.lineTo(px - rand() * 12, py + h * 0.8);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(px, py, w, h);
    }
  }
  ctx.globalAlpha = 1;

  // Fine tactical ripstop crosshatch bump
  for (let i = 0; i < 256; i += 8) {
    ctxH.fillStyle = i % 24 === 0 ? '#a8a8a8' : '#646464';
    ctxH.fillRect(0, i, 256, 2);
    ctxH.fillRect(i, 0, 2, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, i, 256, 1);
    ctx.fillRect(i, 0, 1, 256);
  }

  // Subtle crimson tactical piping stripe on hazard_red kit
  if (kitId === 'hazard_red') {
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.48;
    ctx.fillRect(0, 118, 256, 5);
    ctx.fillRect(0, 128, 256, 2);
    ctx.globalAlpha = 1;
  }

  return {
    map: toColorTex(cA, 2, 2),
    normalMap: toDataTex(heightToNormal(cH, 1.8), 2, 2),
    roughnessMap: toDataTex(cR, 2, 2),
  };
}

export function getGloveMaterials(gloveId: GloveId): GloveMaterialBundle {
  const existing = gloveCache.get(gloveId);
  if (existing) return existing;

  const def = GLOVES[gloveId] ?? GLOVES.black_ops_carbon;
  const seed = gloveId.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17);
  const leatherMaps = buildLeatherMaps(def.leatherHex, def.stitchHex, seed);
  const fabricMaps = buildRipstopFabricMaps(def.fabricHex, def.accentHex, gloveId === 'crimson_breach');
  const carbonMaps = buildCarbonWeaveMaps(def.armorHex, def.accentHex, gloveId === 'titan_gold');

  const isMetalArmor = gloveId === 'titan_gold' || gloveId === 'arctic_ghost';
  const armor = new THREE.MeshPhysicalMaterial({
    map: carbonMaps.map,
    normalMap: carbonMaps.normalMap,
    normalScale: new THREE.Vector2(1.8, 1.8),
    roughnessMap: carbonMaps.roughnessMap,
    roughness: gloveId === 'titan_gold' ? 0.24 : 0.34,
    metalness: isMetalArmor ? 0.76 : 0.36,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.45,
  });

  const bundle: GloveMaterialBundle = {
    fullFinger: def.fullFinger,
    leather: new THREE.MeshStandardMaterial({
      map: leatherMaps.map,
      normalMap: leatherMaps.normalMap,
      normalScale: new THREE.Vector2(1.65, 1.65),
      roughnessMap: leatherMaps.roughnessMap,
      roughness: 0.76,
      metalness: 0.08,
      envMapIntensity: 0.92,
    }),
    fabric: new THREE.MeshStandardMaterial({
      map: fabricMaps.map,
      normalMap: fabricMaps.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: fabricMaps.roughnessMap,
      roughness: 0.94,
      metalness: 0.04,
      envMapIntensity: 0.58,
    }),
    armor,
    accent: new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.accentHex),
      roughness: isMetalArmor ? 0.26 : 0.42,
      metalness: isMetalArmor ? 0.85 : 0.35,
      envMapIntensity: 1.35,
    }),
    strap: new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.armorHex),
      roughness: 0.62,
      metalness: 0.14,
      envMapIntensity: 0.85,
    }),
    cord: new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.stitchHex),
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.48,
    }),
  };

  gloveCache.set(gloveId, bundle);
  return bundle;
}

export function getKitMaterials(kitId: KitId): KitMaterialBundle {
  const existing = kitCache.get(kitId);
  if (existing) return existing;

  const def = KITS[kitId] ?? KITS.shadow_urban;
  const sleeveMaps = buildCamoSleeveMaps(kitId, def.sleeveHex, def.accentHex);
  const cuffMaps = buildRipstopFabricMaps(def.vestHex);

  const bundle: KitMaterialBundle = {
    sleeve: new THREE.MeshStandardMaterial({
      map: sleeveMaps.map,
      normalMap: sleeveMaps.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: sleeveMaps.roughnessMap,
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.55,
    }),
    cuff: new THREE.MeshStandardMaterial({
      map: cuffMaps.map,
      normalMap: cuffMaps.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: cuffMaps.roughnessMap,
      roughness: 0.88,
      metalness: 0.06,
      envMapIntensity: 0.55,
    }),
    accentColor: new THREE.Color(def.accentHex).getHex(),
  };

  kitCache.set(kitId, bundle);
  return bundle;
}
