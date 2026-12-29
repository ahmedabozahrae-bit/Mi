import * as THREE from 'three';

export interface PbrMaterialSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
}

export interface VerticalSlicePbrLibrary {
  // Desert town architecture & ground
  sandstoneWall: PbrMaterialSet;
  terracottaWall: PbrMaterialSet;
  stoneTile: PbrMaterialSet;
  packedSand: PbrMaterialSet;
  arabesquePanel: PbrMaterialSet;
  desertCrate: PbrMaterialSet;
  louveredWood: PbrMaterialSet;
  clothTerracotta: PbrMaterialSet;
  clothCream: PbrMaterialSet;
  palmBark: PbrMaterialSet;
  palmFrond: THREE.CanvasTexture;
  sharpRock: PbrMaterialSet;
  // Weapon & hands PBR sets
  bluedSteel: PbrMaterialSet;
  parkerizedSteel: PbrMaterialSet;
  anodizedBlack: PbrMaterialSet;
  anodizedTan: PbrMaterialSet;
  brushedChrome: PbrMaterialSet;
  arcticCeramic: PbrMaterialSet;
  olivePolymer: PbrMaterialSet;
  varnishedWood: PbrMaterialSet;
  stippledPolymer: PbrMaterialSet;
  gloveLeather: PbrMaterialSet;
  gloveFabric: PbrMaterialSet;
  skin: PbrMaterialSet;
  sleeveCamo: PbrMaterialSet;
  // Grounded pale-blue desert sky dome
  desertSky: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function seededRand(seed: number): () => number {
  let s = (seed * 16807) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

/**
 * Converts a grayscale height canvas into a true tangent-space OpenGL normal map using a Sobel filter.
 */
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.6): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const [outC, outCtx] = makeCanvas(w, h);
  const dst = outCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x: number, y: number): number => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      const nx = -dx * strength;
      const ny = dy * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const i = (y * w + x) * 4;
      d[i] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  return outC;
}

function addNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
  seed: number,
  count: number,
  minSize = 1,
  maxSize = 3,
): void {
  const rand = seededRand(seed);
  for (let i = 0; i < count; i++) {
    const x = Math.floor(rand() * w);
    const y = Math.floor(rand() * h);
    const s = minSize + Math.floor(rand() * (maxSize - minSize + 1));
    const v = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * (0.4 + rand() * 0.6)})`;
    ctx.fillRect(x, y, s, s);
  }
}

function applyDustGradient(ctx: CanvasRenderingContext2D, w: number, h: number, color: string, strength: number, fromY = 0.62): void {
  const g = ctx.createLinearGradient(0, h * fromY, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, color.replace('A', String(strength)));
  ctx.fillStyle = g;
  ctx.fillRect(0, h * fromY, w, h * (1 - fromY));
}

function applyTopShadow(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.16): void {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.24);
  g.addColorStop(0, `rgba(28,22,16,${strength})`);
  g.addColorStop(1, 'rgba(28,22,16,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h * 0.24);
}

/**
 * Draws a natural, multi-branching ground fissure seamlessly wrapped across tile edges
 * into albedo, height, and roughness canvases simultaneously.
 */
function drawBranchingCrack(
  ctxA: CanvasRenderingContext2D,
  ctxH: CanvasRenderingContext2D,
  ctxR: CanvasRenderingContext2D,
  size: number,
  startX: number,
  startY: number,
  angle: number,
  length: number,
  width: number,
  steps: number,
  rand: () => number,
  depth = 0,
  colorDark = 'rgba(46,35,24,0.72)',
  colorEdge = 'rgba(232,214,186,0.28)',
): void {
  const pts: [number, number][] = [[startX, startY]];
  let cx = startX;
  let cy = startY;
  let ang = angle;
  const segLen = length / steps;

  for (let i = 0; i < steps; i++) {
    ang += (rand() - 0.5) * 0.92;
    const stepD = segLen * (0.65 + rand() * 0.7);
    cx += Math.cos(ang) * stepD;
    cy += Math.sin(ang) * stepD;
    pts.push([cx, cy]);

    // Secondary hairline fork
    if (depth < 2 && i > 0 && i < steps - 1 && rand() > (depth === 0 ? 0.5 : 0.7)) {
      const forkAng = ang + (rand() > 0.5 ? 1 : -1) * (0.5 + rand() * 0.7);
      drawBranchingCrack(
        ctxA,
        ctxH,
        ctxR,
        size,
        cx,
        cy,
        forkAng,
        length * (0.34 + rand() * 0.24),
        Math.max(0.7, width * 0.56),
        Math.max(3, Math.floor(steps * 0.58)),
        rand,
        depth + 1,
        colorDark,
        colorEdge,
      );
    }
  }

  // Tile-wrap offsets so cracks crossing edges stitch cleanly across repeats
  const wraps: [number, number][] = [[0, 0]];
  let minX = startX;
  let maxX = startX;
  let minY = startY;
  let maxY = startY;
  for (const [px, py] of pts) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  const oxList = [0];
  if (minX < 10) oxList.push(size);
  if (maxX > size - 10) oxList.push(-size);
  const oyList = [0];
  if (minY < 10) oyList.push(size);
  if (maxY > size - 10) oyList.push(-size);
  wraps.length = 0;
  for (const ox of oxList) {
    for (const oy of oyList) wraps.push([ox, oy]);
  }

  const trace = (ctx: CanvasRenderingContext2D, ox: number, oy: number, shiftX = 0, shiftY = 0) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0] + ox + shiftX, pts[0][1] + oy + shiftY);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0] + ox + shiftX, pts[i][1] + oy + shiftY);
    }
    ctx.stroke();
  };

  for (const [ox, oy] of wraps) {
    ctxA.lineCap = 'round';
    ctxA.lineJoin = 'round';
    ctxH.lineCap = 'round';
    ctxH.lineJoin = 'round';
    ctxR.lineCap = 'round';
    ctxR.lineJoin = 'round';

    // Subtle light chipped rim next to primary cracks
    if (depth === 0) {
      ctxA.strokeStyle = colorEdge;
      ctxA.lineWidth = width + 1.8;
      trace(ctxA, ox, oy, 1.0, 1.0);
    }

    // Soft dusty bevel around crack mouth
    ctxA.strokeStyle = 'rgba(72,56,38,0.28)';
    ctxA.lineWidth = width * 2.2;
    trace(ctxA, ox, oy);

    // Deep dark crack interior
    ctxA.strokeStyle = colorDark;
    ctxA.lineWidth = width;
    trace(ctxA, ox, oy);

    // Height depression (wide chamfer + narrow deep groove)
    ctxH.strokeStyle = '#383838';
    ctxH.lineWidth = width * 2.1;
    trace(ctxH, ox, oy);
    ctxH.strokeStyle = '#080808';
    ctxH.lineWidth = Math.max(0.9, width * 0.95);
    trace(ctxH, ox, oy);

    // Crack grooves are matte/rough
    ctxR.strokeStyle = '#f8f8f8';
    ctxR.lineWidth = width * 1.9;
    trace(ctxR, ox, oy);
  }
}

export function createVerticalSlicePbrLibrary(maxAnisotropy: number): VerticalSlicePbrLibrary {
  const allTex: THREE.CanvasTexture[] = [];
  const aniso = Math.min(16, Math.max(1, maxAnisotropy));

  const toColorTex = (c: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = aniso;
    allTex.push(t);
    return t;
  };

  const toDataTex = (c: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c);
    // Linear data space (NoColorSpace)
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = aniso;
    allTex.push(t);
    return t;
  };

  // --- 1. Sun-baked Sandstone Block Wall with mortar, chipped edges, worn plaster & dust ---
  const [ssA, ss] = makeCanvas(512);
  const [ssH, ssh] = makeCanvas(512);
  const [ssR, ssr] = makeCanvas(512);
  ss.fillStyle = '#9c8364'; // warm recessed mortar
  ss.fillRect(0, 0, 512, 512);
  ssh.fillStyle = '#242424';
  ssh.fillRect(0, 0, 512, 512);
  ssr.fillStyle = '#e8e8e8';
  ssr.fillRect(0, 0, 512, 512);
  const sr = seededRand(401);
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    const off = row % 2 === 0 ? 0 : 64;
    for (let x = -64; x < 576; x += 128) {
      const bx = x + off;
      const tone = Math.floor((sr() - 0.5) * 26);
      const warm = Math.floor((sr() - 0.5) * 14);
      ss.fillStyle = `rgb(${214 + tone + warm},${188 + tone},${148 + tone - Math.floor(warm * 0.4)})`;
      ss.fillRect(bx + 4, y + 4, 120, 56);

      // Subtle bevel edge highlight & bottom undercut shadow
      ss.fillStyle = 'rgba(255,244,224,0.22)';
      ss.fillRect(bx + 4, y + 4, 120, 4);
      ss.fillStyle = 'rgba(72,54,36,0.28)';
      ss.fillRect(bx + 4, y + 56, 120, 4);

      const hv = 162 + Math.floor((sr() - 0.5) * 34);
      ssh.fillStyle = `rgb(${hv},${hv},${hv})`;
      ssh.fillRect(bx + 4, y + 4, 120, 56);

      const rv = 178 + Math.floor((sr() - 0.5) * 62);
      ssr.fillStyle = `rgb(${rv},${rv},${rv})`;
      ssr.fillRect(bx + 4, y + 4, 120, 56);

      // Horizontal sedimentary strata & chisel wrinkles inside stone block
      for (let ly = y + 9; ly < y + 55; ly += 7) {
        if (sr() > 0.32) {
          ss.fillStyle = sr() > 0.5 ? 'rgba(84,60,36,0.14)' : 'rgba(248,232,198,0.16)';
          ss.fillRect(bx + 5, ly, 118, 2 + sr() * 2);
          ssh.fillStyle = sr() > 0.5 ? 'rgba(105,105,105,0.45)' : 'rgba(218,218,218,0.45)';
          ssh.fillRect(bx + 5, ly, 118, 2 + sr() * 2);
        }
      }

      // Chipped stone corners
      if (sr() > 0.35) {
        const cw = 9 + sr() * 18;
        ss.fillStyle = 'rgba(116,90,64,0.62)';
        ss.fillRect(bx + 4, y + 4, cw, 5 + sr() * 7);
        ssh.fillStyle = '#3f3f3f';
        ssh.fillRect(bx + 4, y + 4, cw, 7);
      }
      if (sr() > 0.42) {
        const cx = bx + 20 + sr() * 80;
        const cy = y + 18 + sr() * 24;
        const rw = 18 + sr() * 20;
        const rh = 8 + sr() * 11;
        const rot = (sr() - 0.5) * 0.4;
        ss.fillStyle = 'rgba(244,228,198,0.28)'; // worn burnished lime plaster patch
        ss.beginPath();
        ss.ellipse(cx, cy, rw, rh, rot, 0, Math.PI * 2);
        ss.fill();
        // Smooth worn plaster catches bright sunlight glints!
        ssr.fillStyle = 'rgba(92,92,92,0.72)';
        ssr.beginPath();
        ssr.ellipse(cx, cy, rw * 0.9, rh * 0.85, rot, 0, Math.PI * 2);
        ssr.fill();
        ssh.fillStyle = 'rgba(222,222,222,0.5)';
        ssh.beginPath();
        ssh.ellipse(cx, cy, rw * 0.85, rh * 0.8, rot, 0, Math.PI * 2);
        ssh.fill();
      }
    }
  }
  // Seamless branching fractures & deep surface wrinkles across masonry blocks
  for (let i = 0; i < 16; i++) {
    drawBranchingCrack(
      ss,
      ssh,
      ssr,
      512,
      sr() * 512,
      sr() * 512,
      sr() * Math.PI * 2,
      52 + sr() * 84,
      1.0 + sr() * 1.15,
      7,
      sr,
      0,
      'rgba(44,30,18,0.78)',
      'rgba(248,232,202,0.34)',
    );
  }
  // Mineral quartz/mica micro-glints catching bright desert sun
  for (let i = 0; i < 1400; i++) {
    const mx = Math.floor(sr() * 512);
    const my = Math.floor(sr() * 512);
    ssr.fillStyle = 'rgba(42,42,42,0.85)';
    ssr.fillRect(mx, my, sr() > 0.7 ? 2 : 1, sr() > 0.7 ? 2 : 1);
  }
  addNoise(ss, 512, 512, 0.11, 403, 11000, 1, 3);
  addNoise(ssh, 512, 512, 0.24, 403, 14000, 1, 2);
  addNoise(ssr, 512, 512, 0.14, 409, 7500, 1, 3);
  applyTopShadow(ss, 512, 512, 0.22);
  applyDustGradient(ss, 512, 512, 'rgba(198,168,124,A)', 0.44, 0.65);
  const sandstoneWall: PbrMaterialSet = {
    map: toColorTex(ssA, 2, 1),
    normalMap: toDataTex(heightToNormalCanvas(ssH, 4.8), 2, 1),
    roughnessMap: toDataTex(ssR, 2, 1),
  };

  // --- 2. Faded Terracotta-Red Stucco Accent Wall with wrinkles, cracks & sun-baked plaster sheen ---
  const [tcA, tc] = makeCanvas(512);
  const [tcH, tch] = makeCanvas(512);
  const [tcR, tcr] = makeCanvas(512);
  tc.fillStyle = '#a85a47';
  tc.fillRect(0, 0, 512, 512);
  tch.fillStyle = '#909090';
  tch.fillRect(0, 0, 512, 512);
  tcr.fillStyle = '#bababa';
  tcr.fillRect(0, 0, 512, 512);
  const tr = seededRand(419);
  // Sweeping plaster trowel wrinkles
  for (let i = 0; i < 65; i++) {
    const px = tr() * 512;
    const py = tr() * 512;
    const rad = 22 + tr() * 48;
    const startA = tr() * Math.PI * 2;
    const endA = startA + 0.6 + tr() * 1.1;
    tch.strokeStyle = tr() > 0.5 ? 'rgba(195,195,195,0.36)' : 'rgba(85,85,85,0.36)';
    tch.lineWidth = 2 + tr() * 3.5;
    tch.beginPath();
    tch.arc(px, py, rad, startA, endA);
    tch.stroke();
  }
  for (let i = 0; i < 32; i++) {
    const px = tr() * 512;
    const py = tr() * 512;
    const r = 24 + tr() * 64;
    const g = tc.createRadialGradient(px, py, 4, px, py, r);
    const exposed = tr() > 0.55;
    g.addColorStop(0, exposed ? 'rgba(208,178,138,0.52)' : 'rgba(110,48,34,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    tc.fillStyle = g;
    tc.beginPath();
    tc.arc(px, py, r, 0, Math.PI * 2);
    tc.fill();
    if (exposed) {
      tch.fillStyle = '#525252';
      tch.beginPath();
      tch.arc(px, py, r * 0.45, 0, Math.PI * 2);
      tch.fill();
      tcr.fillStyle = 'rgba(232,232,232,0.75)';
      tcr.beginPath();
      tcr.arc(px, py, r * 0.45, 0, Math.PI * 2);
      tcr.fill();
    } else {
      tcr.fillStyle = 'rgba(88,88,88,0.62)';
      tcr.beginPath();
      tcr.arc(px, py, r * 0.42, 0, Math.PI * 2);
      tcr.fill();
    }
  }
  for (let i = 0; i < 12; i++) {
    drawBranchingCrack(
      tc,
      tch,
      tcr,
      512,
      tr() * 512,
      tr() * 512,
      tr() * Math.PI * 2,
      46 + tr() * 78,
      0.95 + tr() * 0.9,
      6,
      tr,
      0,
      'rgba(52,24,18,0.74)',
      'rgba(238,198,172,0.3)',
    );
  }
  addNoise(tc, 512, 512, 0.12, 421, 10500, 1, 3);
  addNoise(tch, 512, 512, 0.24, 421, 11500, 1, 2);
  addNoise(tcr, 512, 512, 0.14, 425, 6500, 1, 2);
  applyTopShadow(tc, 512, 512, 0.18);
  applyDustGradient(tc, 512, 512, 'rgba(196,164,120,A)', 0.45, 0.6);
  const terracottaWall: PbrMaterialSet = {
    map: toColorTex(tcA, 1, 1),
    normalMap: toDataTex(heightToNormalCanvas(tcH, 3.8), 1, 1),
    roughnessMap: toDataTex(tcR, 1, 1),
  };

  // --- 3. Stone Tile Courtyard Floor with dense branching cracks, chipped corners & edge dust ---
  const [stA, st] = makeCanvas(512);
  const [stH, sth] = makeCanvas(512);
  const [stR, str] = makeCanvas(512);
  st.fillStyle = '#8b6f4a'; // deeper recessed dusty mortar in joints
  st.fillRect(0, 0, 512, 512);
  sth.fillStyle = '#181818';
  sth.fillRect(0, 0, 512, 512);
  str.fillStyle = '#f5f5f5';
  str.fillRect(0, 0, 512, 512);
  const strnd = seededRand(431);
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const tx = gx * 128;
      const ty = gy * 128;
      const sh = Math.floor((strnd() - 0.5) * 24);
      st.fillStyle = `rgb(${200 + sh},${178 + sh},${143 + sh})`;
      st.fillRect(tx + 5, ty + 5, 118, 118);

      // Subtle bevel edge highlight & recessed AO around every tile perimeter
      st.fillStyle = 'rgba(248,234,208,0.22)';
      st.fillRect(tx + 5, ty + 5, 118, 3);
      st.fillRect(tx + 5, ty + 5, 3, 118);
      st.fillStyle = 'rgba(54,40,26,0.34)';
      st.fillRect(tx + 5, ty + 119, 118, 4);
      st.fillRect(tx + 119, ty + 5, 4, 118);

      const hv = 178 + Math.floor((strnd() - 0.5) * 28);
      sth.fillStyle = `rgb(${hv},${hv},${hv})`;
      sth.fillRect(tx + 5, ty + 5, 118, 118);
      // Beveled tile edge in height map
      sth.strokeStyle = '#626262';
      sth.lineWidth = 4;
      sth.strokeRect(tx + 6, ty + 6, 116, 116);

      const rv = 196 + Math.floor((strnd() - 0.5) * 34);
      str.fillStyle = `rgb(${rv},${rv},${rv})`;
      str.fillRect(tx + 5, ty + 5, 118, 118);

      // Chipped stone corners
      if (strnd() > 0.3) {
        const cx = strnd() > 0.5 ? tx + 6 : tx + 110;
        const cy = strnd() > 0.5 ? ty + 6 : ty + 110;
        const cw = 8 + strnd() * 14;
        const ch = 8 + strnd() * 12;
        st.fillStyle = 'rgba(92,72,48,0.58)';
        st.fillRect(cx, cy, cw, ch);
        sth.fillStyle = '#3c3c3c';
        sth.fillRect(cx, cy, cw, ch);
      }

      // Clipped primary & branching cracks inside most stone tiles
      if (strnd() > 0.1) {
        const edge = Math.floor(strnd() * 4);
        const sx = edge === 0 ? tx + 8 : edge === 1 ? tx + 120 : tx + 20 + strnd() * 88;
        const sy = edge === 2 ? ty + 8 : edge === 3 ? ty + 120 : ty + 20 + strnd() * 88;
        const aimAngle = Math.atan2(ty + 64 - sy, tx + 64 - sx) + (strnd() - 0.5) * 0.5;
        st.save();
        sth.save();
        str.save();
        st.beginPath();
        st.rect(tx + 5, ty + 5, 118, 118);
        st.clip();
        sth.beginPath();
        sth.rect(tx + 5, ty + 5, 118, 118);
        sth.clip();
        str.beginPath();
        str.rect(tx + 5, ty + 5, 118, 118);
        str.clip();

        drawBranchingCrack(
          st,
          sth,
          str,
          512,
          sx,
          sy,
          aimAngle,
          70 + strnd() * 65,
          1.4 + strnd() * 1.1,
          6,
          strnd,
          0,
          'rgba(48,36,24,0.8)',
          'rgba(238,220,192,0.34)',
        );
        if (strnd() > 0.45) {
          drawBranchingCrack(
            st,
            sth,
            str,
            512,
            tx + 18 + strnd() * 92,
            ty + 18 + strnd() * 92,
            strnd() * Math.PI * 2,
            40 + strnd() * 45,
            0.95 + strnd() * 0.5,
            4,
            strnd,
            1,
            'rgba(58,44,30,0.68)',
            'rgba(238,220,192,0.2)',
          );
        }
        st.restore();
        sth.restore();
        str.restore();
      }
    }
  }
  // Long spanning structural fractures cutting across multiple courtyard tiles
  for (let i = 0; i < 6; i++) {
    drawBranchingCrack(
      st,
      sth,
      str,
      512,
      strnd() * 512,
      strnd() * 512,
      strnd() * Math.PI * 2,
      140 + strnd() * 120,
      1.8 + strnd() * 1.1,
      9,
      strnd,
      0,
      'rgba(38,28,18,0.82)',
      'rgba(236,216,184,0.32)',
    );
  }
  addNoise(st, 512, 512, 0.1, 433, 9500, 1, 3);
  addNoise(sth, 512, 512, 0.16, 433, 9500, 1, 2);
  const stoneTile: PbrMaterialSet = {
    map: toColorTex(stA, 8, 8),
    normalMap: toDataTex(heightToNormalCanvas(stH, 4.3), 8, 8),
    roughnessMap: toDataTex(stR, 8, 8),
  };

  // --- 4. Packed Sun-Baked Desert Hardpan with wind ripples, desiccation cracks & pebbles ---
  const [psA, ps] = makeCanvas(512);
  const [psH, psh] = makeCanvas(512);
  const [psR, psr] = makeCanvas(512);
  ps.fillStyle = '#c8a676';
  ps.fillRect(0, 0, 512, 512);
  psh.fillStyle = '#888888';
  psh.fillRect(0, 0, 512, 512);
  psr.fillStyle = '#ececec';
  psr.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    const g = ps.createLinearGradient(0, y, 0, y + 32);
    g.addColorStop(0, 'rgba(248,226,188,0.18)');
    g.addColorStop(0.5, 'rgba(132,96,58,0.18)');
    g.addColorStop(1, 'rgba(248,226,188,0.18)');
    ps.fillStyle = g;
    ps.fillRect(0, y, 512, 32);
    const hg = psh.createLinearGradient(0, y, 0, y + 32);
    hg.addColorStop(0, '#c8c8c8');
    hg.addColorStop(0.5, '#4c4c4c');
    hg.addColorStop(1, '#c8c8c8');
    psh.fillStyle = hg;
    psh.fillRect(0, y, 512, 32);
  }
  const psCrackRand = seededRand(441);
  // Subtle dry darker clay patches where cracks concentrate
  for (let i = 0; i < 10; i++) {
    const px = psCrackRand() * 512;
    const py = psCrackRand() * 512;
    const r = 42 + psCrackRand() * 72;
    const pg = ps.createRadialGradient(px, py, 6, px, py, r);
    pg.addColorStop(0, 'rgba(116,84,48,0.26)');
    pg.addColorStop(1, 'rgba(116,84,48,0)');
    ps.fillStyle = pg;
    ps.beginPath();
    ps.arc(px, py, r, 0, Math.PI * 2);
    ps.fill();
  }
  // Dense Voronoi-like sun-baked mud cracks via tile-wrapped branching fissure network
  for (let i = 0; i < 18; i++) {
    drawBranchingCrack(
      ps,
      psh,
      psr,
      512,
      psCrackRand() * 512,
      psCrackRand() * 512,
      psCrackRand() * Math.PI * 2,
      85 + psCrackRand() * 110,
      1.35 + psCrackRand() * 1.15,
      7,
      psCrackRand,
      0,
      'rgba(62,44,26,0.72)',
      'rgba(236,214,176,0.32)',
    );
  }
  for (let i = 0; i < 24; i++) {
    drawBranchingCrack(
      ps,
      psh,
      psr,
      512,
      psCrackRand() * 512,
      psCrackRand() * 512,
      psCrackRand() * Math.PI * 2,
      36 + psCrackRand() * 48,
      0.85 + psCrackRand() * 0.55,
      4,
      psCrackRand,
      1,
      'rgba(74,54,32,0.58)',
      'rgba(236,214,176,0.18)',
    );
  }
  const peb = seededRand(443);
  for (let i = 0; i < 520; i++) {
    const px = peb() * 512;
    const py = peb() * 512;
    const r = 1 + peb() * 2.6;
    ps.fillStyle = peb() > 0.48 ? 'rgba(104,76,44,0.5)' : 'rgba(240,218,180,0.46)';
    ps.beginPath();
    ps.arc(px, py, r, 0, Math.PI * 2);
    ps.fill();
    psh.fillStyle = '#e0e0e0';
    psh.beginPath();
    psh.arc(px, py, r, 0, Math.PI * 2);
    psh.fill();
  }
  addNoise(ps, 512, 512, 0.09, 449, 8500, 1, 2);
  addNoise(psh, 512, 512, 0.14, 449, 7000, 1, 2);
  const packedSand: PbrMaterialSet = {
    map: toColorTex(psA, 18, 18),
    normalMap: toDataTex(heightToNormalCanvas(psH, 3.8), 18, 18),
    roughnessMap: toDataTex(psR, 18, 18),
  };

  // --- 5. Carved Geometric Arabesque / Mashrabiya Panel ---
  const [arA, ar] = makeCanvas(512);
  const [arH, arh] = makeCanvas(512);
  const [arR, arr] = makeCanvas(512);
  ar.fillStyle = '#c8aa7c';
  ar.fillRect(0, 0, 512, 512);
  arh.fillStyle = '#c8c8c8';
  arh.fillRect(0, 0, 512, 512);
  arr.fillStyle = '#d4d4d4';
  arr.fillRect(0, 0, 512, 512);
  // Outer carved frame
  ar.strokeStyle = '#6f5130';
  ar.lineWidth = 24;
  ar.strokeRect(12, 12, 488, 488);
  arh.strokeStyle = '#f8f8f8';
  arh.lineWidth = 26;
  arh.strokeRect(12, 12, 488, 488);
  // 8-point geometric star lattice
  const drawStar = (ctx: CanvasRenderingContext2D, cx: number, cy: number, rad: number, color: string, fill: boolean) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 10;
    for (let k = 0; k < 2; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI) / 4);
      if (fill) ctx.fillRect(-rad * 0.72, -rad * 0.72, rad * 1.44, rad * 1.44);
      else ctx.strokeRect(-rad * 0.72, -rad * 0.72, rad * 1.44, rad * 1.44);
      ctx.restore();
    }
    ctx.restore();
  };
  for (let y = 128; y <= 384; y += 128) {
    for (let x = 128; x <= 384; x += 128) {
      drawStar(ar, x, y, 48, '#664a2d', true);
      drawStar(arh, x, y, 48, '#202020', true);
      drawStar(ar, x, y, 28, '#bfa174', true);
      drawStar(arh, x, y, 28, '#a8a8a8', true);
      drawStar(ar, x, y, 12, '#4a3520', true);
      drawStar(arh, x, y, 12, '#181818', true);
    }
  }
  addNoise(ar, 512, 512, 0.08, 457, 4000, 1, 2);
  const arabesquePanel: PbrMaterialSet = {
    map: toColorTex(arA, 1, 1),
    normalMap: toDataTex(heightToNormalCanvas(arH, 3.6), 1, 1),
    roughnessMap: toDataTex(arR, 1, 1),
  };

  // --- 6. Tactical Wooden Crate with grain, nails, corner brackets, fabric straps & orange hazard stripe ---
  const [crA, cr] = makeCanvas(512);
  const [crH, crh] = makeCanvas(512);
  const [crR, crr] = makeCanvas(512);
  cr.fillStyle = '#9c7246';
  cr.fillRect(0, 0, 512, 512);
  crh.fillStyle = '#8e8e8e';
  crh.fillRect(0, 0, 512, 512);
  crr.fillStyle = '#c8c8c8';
  crr.fillRect(0, 0, 512, 512);
  const crRand = seededRand(463);
  for (let y = 0; y < 512; y += 64) {
    const shade = Math.floor((crRand() - 0.5) * 18);
    cr.fillStyle = `rgb(${156 + shade},${114 + shade},${70 + Math.floor(shade * 0.7)})`;
    cr.fillRect(0, y, 512, 60);
    // Fine wood grain streaks
    for (let fy = y + 3; fy < y + 58; fy += 4) {
      cr.fillStyle = `rgba(60,36,16,${0.06 + crRand() * 0.08})`;
      cr.fillRect(0, fy, 512, 2);
    }
    cr.fillStyle = '#3b2410';
    cr.fillRect(0, y + 60, 512, 4);
    crh.fillStyle = '#181818';
    crh.fillRect(0, y + 60, 512, 4);
  }
  // Outer framing timber
  cr.strokeStyle = '#6c4926';
  cr.lineWidth = 40;
  cr.strokeRect(20, 20, 472, 472);
  crh.strokeStyle = '#dadada';
  crh.lineWidth = 40;
  crh.strokeRect(20, 20, 472, 472);
  // Diagonal brace
  cr.lineWidth = 26;
  cr.beginPath();
  cr.moveTo(28, 484);
  cr.lineTo(484, 28);
  cr.stroke();
  crh.lineWidth = 26;
  crh.beginPath();
  crh.moveTo(28, 484);
  crh.lineTo(484, 28);
  crh.stroke();
  // Orange hazard stripe band across lower center
  cr.save();
  cr.beginPath();
  cr.rect(40, 354, 432, 34);
  cr.clip();
  cr.fillStyle = '#d96b20';
  cr.fillRect(40, 354, 432, 34);
  cr.fillStyle = '#1f2326';
  for (let i = 0; i < 560; i += 36) {
    cr.beginPath();
    cr.moveTo(i, 354);
    cr.lineTo(i + 18, 354);
    cr.lineTo(i - 6, 388);
    cr.lineTo(i - 24, 388);
    cr.closePath();
    cr.fill();
  }
  cr.restore();
  // Dark fabric tie-down straps
  cr.fillStyle = '#1f2226';
  cr.fillRect(118, 0, 28, 512);
  cr.fillRect(366, 0, 28, 512);
  crh.fillStyle = '#f2f2f2';
  crh.fillRect(118, 0, 28, 512);
  crh.fillRect(366, 0, 28, 512);
  crr.fillStyle = '#ececec';
  crr.fillRect(118, 0, 28, 512);
  crr.fillRect(366, 0, 28, 512);
  // Metal corner brackets & rivets
  const bracket = (x: number, y: number, w: number, h: number) => {
    cr.fillStyle = '#2d3238';
    cr.fillRect(x, y, w, h);
    crh.fillStyle = '#fafafa';
    crh.fillRect(x, y, w, h);
    crr.fillStyle = '#626262';
    crr.fillRect(x, y, w, h);
  };
  bracket(0, 0, 72, 18); bracket(0, 0, 18, 72);
  bracket(440, 0, 72, 18); bracket(494, 0, 18, 72);
  bracket(0, 494, 72, 18); bracket(0, 440, 18, 72);
  bracket(440, 494, 72, 18); bracket(494, 440, 18, 72);
  // Nails
  cr.fillStyle = '#1c1d1f';
  [[24, 24], [488, 24], [24, 488], [488, 488], [132, 24], [380, 24], [132, 488], [380, 488]].forEach(([nx, ny]) => {
    cr.beginPath(); cr.arc(nx, ny, 4.5, 0, Math.PI * 2); cr.fill();
  });
  // Stencil
  cr.fillStyle = 'rgba(22,18,14,0.68)';
  cr.font = 'bold 24px monospace';
  cr.fillText('7.62x39', 194, 206);
  cr.font = 'bold 16px monospace';
  cr.fillText('SUPPLY 04', 202, 232);
  addNoise(cr, 512, 512, 0.06, 467, 4500, 1, 2);
  applyDustGradient(cr, 512, 512, 'rgba(188,158,116,A)', 0.28, 0.72);
  const desertCrate: PbrMaterialSet = {
    map: toColorTex(crA, 1, 1),
    normalMap: toDataTex(heightToNormalCanvas(crH, 3.0), 1, 1),
    roughnessMap: toDataTex(crR, 1, 1),
  };

  // --- 7. Louvered Wooden Shutters ---
  const [lwA, lw] = makeCanvas(256);
  const [lwH, lwh] = makeCanvas(256);
  const [lwR, lwr] = makeCanvas(256);
  lw.fillStyle = '#5c4028';
  lw.fillRect(0, 0, 256, 256);
  lwh.fillStyle = '#888888';
  lwh.fillRect(0, 0, 256, 256);
  lwr.fillStyle = '#c4c4c4';
  lwr.fillRect(0, 0, 256, 256);
  for (let y = 20; y < 236; y += 18) {
    lw.fillStyle = '#735032';
    lw.fillRect(20, y, 216, 11);
    lw.fillStyle = '#2d1c0e';
    lw.fillRect(20, y + 11, 216, 7);
    lwh.fillStyle = '#dadada';
    lwh.fillRect(20, y, 216, 11);
    lwh.fillStyle = '#1a1a1a';
    lwh.fillRect(20, y + 11, 216, 7);
  }
  lw.strokeStyle = '#47301c';
  lw.lineWidth = 22;
  lw.strokeRect(11, 11, 234, 234);
  const louveredWood: PbrMaterialSet = {
    map: toColorTex(lwA, 1, 1),
    normalMap: toDataTex(heightToNormalCanvas(lwH, 3.2), 1, 1),
    roughnessMap: toDataTex(lwR, 1, 1),
  };

  // --- 8. Woven Cloth Awnings (Terracotta & Cream) ---
  const makeCloth = (baseHex: string, stripeHex: string, seed: number): PbrMaterialSet => {
    const [ca, ctx] = makeCanvas(256);
    const [ch, hctx] = makeCanvas(256);
    const [cr2, rctx] = makeCanvas(256);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, 256, 256);
    rctx.fillStyle = '#e8e8e8';
    rctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = stripeHex;
      ctx.fillRect(x, 0, 24, 256);
    }
    for (let i = 0; i < 256; i += 4) {
      ctx.fillStyle = i % 8 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(0, i, 256, 2);
      ctx.fillRect(i, 0, 2, 256);
      hctx.fillStyle = i % 8 === 0 ? '#686868' : '#9c9c9c';
      hctx.fillRect(0, i, 256, 2);
    }
    addNoise(ctx, 256, 256, 0.06, seed, 2500, 1, 2);
    return {
      map: toColorTex(ca, 2, 2),
      normalMap: toDataTex(heightToNormalCanvas(ch, 1.5), 2, 2),
      roughnessMap: toDataTex(cr2, 2, 2),
    };
  };
  const clothTerracotta = makeCloth('#8e4033', '#733126', 479);
  const clothCream = makeCloth('#c9b492', '#a8926e', 487);

  // --- 9. Palm Bark & Frond Alpha Texture ---
  const [pbA, pb] = makeCanvas(256);
  const [pbH, pbh] = makeCanvas(256);
  const [pbR, pbr] = makeCanvas(256);
  pb.fillStyle = '#6c5137';
  pb.fillRect(0, 0, 256, 256);
  pbh.fillStyle = '#707070';
  pbh.fillRect(0, 0, 256, 256);
  pbr.fillStyle = '#ececec';
  pbr.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 22) {
    pb.fillStyle = '#4d3722';
    pb.fillRect(0, y, 256, 7);
    pb.fillStyle = '#856547';
    pb.fillRect(0, y + 7, 256, 8);
    pbh.fillStyle = '#202020';
    pbh.fillRect(0, y, 256, 7);
    pbh.fillStyle = '#dadada';
    pbh.fillRect(0, y + 7, 256, 10);
  }
  const palmBark: PbrMaterialSet = {
    map: toColorTex(pbA, 1, 4),
    normalMap: toDataTex(heightToNormalCanvas(pbH, 3.2), 1, 4),
    roughnessMap: toDataTex(pbR, 1, 4),
  };

  const [pfC, pf] = makeCanvas(256, 512);
  pf.clearRect(0, 0, 256, 512);
  // Central stem
  pf.strokeStyle = '#5a6e38';
  pf.lineWidth = 8;
  pf.beginPath();
  pf.moveTo(128, 512);
  pf.lineTo(128, 12);
  pf.stroke();
  // Individual leaflets along spine
  for (let y = 40; y < 485; y += 16) {
    const t = 1 - y / 512;
    const len = Math.sin(t * Math.PI) * 114 + 14;
    [-1, 1].forEach((side) => {
      pf.fillStyle = y % 32 === 0 ? '#4a6430' : '#587439';
      pf.beginPath();
      pf.moveTo(128, y);
      pf.quadraticCurveTo(128 + side * len * 0.55, y - 16, 128 + side * len, y + 18);
      pf.quadraticCurveTo(128 + side * len * 0.5, y + 2, 128, y + 9);
      pf.closePath();
      pf.fill();
    });
  }
  const palmFrond = new THREE.CanvasTexture(pfC);
  palmFrond.colorSpace = THREE.SRGBColorSpace;
  palmFrond.anisotropy = aniso;
  allTex.push(palmFrond);

  // --- 10. Blued / Parkerized Steel (AKM receiver, barrel, mag) with brushed wear & scratches ---
  const makeMetalSet = (
    base: string,
    scratchAlpha: number,
    roughBase: number,
    metalBase: number,
    seed: number,
  ): PbrMaterialSet => {
    const [ma, ctx] = makeCanvas(512);
    const [mh, hctx] = makeCanvas(512);
    const [mr, rctx] = makeCanvas(512);
    const [mm, mctx] = makeCanvas(512);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, 512, 512);
    const rv = Math.round(roughBase * 255);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(0, 0, 512, 512);
    const mv = Math.round(metalBase * 255);
    mctx.fillStyle = `rgb(${mv},${mv},${mv})`;
    mctx.fillRect(0, 0, 512, 512);

    const rand = seededRand(seed);
    // Fine high-precision horizontal CNC brushed machining lines
    for (let y = 0; y < 512; y++) {
      if (y % 2 === 0 || rand() > 0.45) {
        const a = 0.045 + rand() * 0.068;
        ctx.fillStyle = rand() > 0.48 ? `rgba(224,234,246,${a})` : `rgba(6,8,10,${a})`;
        ctx.fillRect(0, y, 512, 1);
        hctx.fillStyle = rand() > 0.5 ? 'rgba(218,218,218,0.14)' : 'rgba(42,42,42,0.14)';
        hctx.fillRect(0, y, 512, 1);
      }
    }
    // Fine handling scratches & bright bare-metal wear flecks
    for (let i = 0; i < 105; i++) {
      const sx = rand() * 512;
      const sy = rand() * 512;
      const len = 12 + rand() * 58;
      const ang = (rand() - 0.5) * 0.85;
      ctx.strokeStyle = `rgba(205,216,228,${scratchAlpha * (0.55 + rand() * 0.65)})`;
      ctx.lineWidth = 0.8 + rand() * 1.15;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();

      rctx.strokeStyle = 'rgb(36,36,36)';
      rctx.lineWidth = 1.6;
      rctx.beginPath();
      rctx.moveTo(sx, sy);
      rctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      rctx.stroke();

      hctx.strokeStyle = '#242424';
      hctx.lineWidth = 1.3;
      hctx.beginPath();
      hctx.moveTo(sx, sy);
      hctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      hctx.stroke();
    }
    // Crisp oil sheen & polished wear patches catching gleaming rim light
    for (let i = 0; i < 24; i++) {
      const px = rand() * 512;
      const py = rand() * 512;
      const rad = 24 + rand() * 68;
      const rg = rctx.createRadialGradient(px, py, 3, px, py, rad);
      rg.addColorStop(0, rand() > 0.42 ? 'rgba(38,38,38,0.48)' : 'rgba(176,176,176,0.34)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      rctx.fillStyle = rg;
      rctx.beginPath();
      rctx.arc(px, py, rad, 0, Math.PI * 2);
      rctx.fill();
    }
    addNoise(ctx, 512, 512, 0.05, seed + 5, 6500, 1, 2);
    return {
      map: toColorTex(ma, 1, 1),
      normalMap: toDataTex(heightToNormalCanvas(mh, 2.85), 1, 1),
      roughnessMap: toDataTex(mr, 1, 1),
      metalnessMap: toDataTex(mm, 1, 1),
    };
  };
  const bluedSteel = makeMetalSet('#2f3640', 0.4, 0.22, 0.96, 501);
  const parkerizedSteel = makeMetalSet('#252a30', 0.3, 0.34, 0.88, 509);
  const anodizedBlack = makeMetalSet('#1d2229', 0.34, 0.26, 0.86, 513);
  const anodizedTan = makeMetalSet('#a88f66', 0.28, 0.34, 0.72, 517);
  const brushedChrome = makeMetalSet('#cdd6e0', 0.46, 0.11, 0.98, 519);
  const arcticCeramic = makeMetalSet('#d8dfe6', 0.24, 0.38, 0.28, 523);
  const olivePolymer = makeMetalSet('#444e39', 0.15, 0.62, 0.12, 529);

  // --- 11. Varnished Laminated AK Wood (warm amber-walnut grain + glossy clear-coat sheen) ---
  const [vwA, vw] = makeCanvas(512);
  const [vwH, vwh] = makeCanvas(512);
  const [vwR, vwr] = makeCanvas(512);
  vw.fillStyle = '#854622';
  vw.fillRect(0, 0, 512, 512);
  vwh.fillStyle = '#808080';
  vwh.fillRect(0, 0, 512, 512);
  vwr.fillStyle = '#505050'; // rich semi-gloss hand-rubbed lacquer
  vwr.fillRect(0, 0, 512, 512);
  const wr = seededRand(521);
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.085) * 0.5 + 0.5;
    const fine = Math.sin(y * 0.44 + wr() * 0.9) * 0.5 + 0.5;
    const mix = wave * 0.65 + fine * 0.35;
    const r = Math.round(96 + mix * 74);
    const g = Math.round(44 + mix * 42);
    const b = Math.round(18 + mix * 20);
    vw.fillStyle = `rgb(${r},${g},${b})`;
    vw.fillRect(0, y, 512, 2);
    const hv = Math.round(84 + mix * 86);
    vwh.fillStyle = `rgb(${hv},${hv},${hv})`;
    vwh.fillRect(0, y, 512, 2);
    const rv = Math.round(58 + (1 - mix) * 62);
    vwr.fillStyle = `rgb(${rv},${rv},${rv})`;
    vwr.fillRect(0, y, 512, 2);
  }
  // Subtle wood knots & fine lacquer handling scratches
  for (let k = 0; k < 4; k++) {
    const kx = 80 + wr() * 352;
    const ky = 80 + wr() * 352;
    const kg = vw.createRadialGradient(kx, ky, 3, kx, ky, 36);
    kg.addColorStop(0, 'rgba(38,16,6,0.74)');
    kg.addColorStop(1, 'rgba(38,16,6,0)');
    vw.fillStyle = kg;
    vw.beginPath();
    vw.ellipse(kx, ky, 52, 19, 0.12, 0, Math.PI * 2);
    vw.fill();
  }
  for (let i = 0; i < 36; i++) {
    const sx = wr() * 512;
    const sy = wr() * 512;
    const len = 18 + wr() * 42;
    vw.strokeStyle = 'rgba(235,195,140,0.22)';
    vw.lineWidth = 1;
    vw.beginPath();
    vw.moveTo(sx, sy);
    vw.lineTo(sx + len, sy + (wr() - 0.5) * 14);
    vw.stroke();
    vwr.strokeStyle = '#c8c8c8';
    vwr.beginPath();
    vwr.moveTo(sx, sy);
    vwr.lineTo(sx + len, sy + (wr() - 0.5) * 14);
    vwr.stroke();
  }
  const varnishedWood: PbrMaterialSet = {
    map: toColorTex(vwA, 1, 1),
    normalMap: toDataTex(heightToNormalCanvas(vwH, 2.5), 1, 1),
    roughnessMap: toDataTex(vwR, 1, 1),
  };

  // --- 12. Crisp Diamond-Stippled Tactical Polymer ---
  const [pmA, pm] = makeCanvas(256);
  const [pmH, pmh] = makeCanvas(256);
  const [pmR, pmr] = makeCanvas(256);
  pm.fillStyle = '#1e2226';
  pm.fillRect(0, 0, 256, 256);
  pmh.fillStyle = '#686868';
  pmh.fillRect(0, 0, 256, 256);
  pmr.fillStyle = '#d4d4d4';
  pmr.fillRect(0, 0, 256, 256);
  // Crisp diamond checkering pattern + micro stipple
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 8) {
      const off = (y / 8) % 2 === 0 ? 0 : 4;
      pmh.fillStyle = '#dcdcdc';
      pmh.beginPath();
      pmh.moveTo(x + off + 4, y + 1);
      pmh.lineTo(x + off + 7, y + 4);
      pmh.lineTo(x + off + 4, y + 7);
      pmh.lineTo(x + off + 1, y + 4);
      pmh.closePath();
      pmh.fill();
      pmr.fillStyle = '#8e8e8e';
      pmr.fillRect(x + off + 3, y + 3, 2, 2);
    }
  }
  addNoise(pm, 256, 256, 0.11, 541, 6500, 1, 2);
  addNoise(pmh, 256, 256, 0.28, 541, 6500, 1, 2);
  const stippledPolymer: PbrMaterialSet = {
    map: toColorTex(pmA, 2, 2),
    normalMap: toDataTex(heightToNormalCanvas(pmH, 3.4), 2, 2),
    roughnessMap: toDataTex(pmR, 2, 2),
  };

  // --- 13. Tactical Glove Leather & Cordura Fabric ---
  const [glA, gl] = makeCanvas(256);
  const [glH, glh] = makeCanvas(256);
  const [glR, glr] = makeCanvas(256);
  gl.fillStyle = '#252321';
  gl.fillRect(0, 0, 256, 256);
  glh.fillStyle = '#808080';
  glh.fillRect(0, 0, 256, 256);
  glr.fillStyle = '#b0b0b0';
  glr.fillRect(0, 0, 256, 256);
  addNoise(gl, 256, 256, 0.08, 557, 4500, 1, 2);
  addNoise(glh, 256, 256, 0.25, 557, 5000, 1, 2);
  // Subtle stitching seam lines
  gl.strokeStyle = 'rgba(130,115,95,0.45)';
  gl.setLineDash([5, 4]);
  gl.lineWidth = 2;
  gl.strokeRect(10, 10, 236, 236);
  glh.strokeStyle = '#d0d0d0';
  glh.setLineDash([5, 4]);
  glh.lineWidth = 2;
  glh.strokeRect(10, 10, 236, 236);
  const gloveLeather: PbrMaterialSet = {
    map: toColorTex(glA, 1, 1),
    normalMap: toDataTex(heightToNormalCanvas(glH, 2.0), 1, 1),
    roughnessMap: toDataTex(glR, 1, 1),
  };

  const [gfA, gf] = makeCanvas(256);
  const [gfH, gfh] = makeCanvas(256);
  const [gfR, gfr] = makeCanvas(256);
  gf.fillStyle = '#3c3b34';
  gf.fillRect(0, 0, 256, 256);
  gfh.fillStyle = '#808080';
  gfh.fillRect(0, 0, 256, 256);
  gfr.fillStyle = '#e0e0e0';
  gfr.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 6) {
    gf.fillStyle = i % 12 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.06)';
    gf.fillRect(0, i, 256, 2);
    gf.fillRect(i, 0, 2, 256);
    gfh.fillStyle = i % 12 === 0 ? '#525252' : '#ababab';
    gfh.fillRect(0, i, 256, 2);
    gfh.fillRect(i, 0, 2, 256);
  }
  const gloveFabric: PbrMaterialSet = {
    map: toColorTex(gfA, 2, 2),
    normalMap: toDataTex(heightToNormalCanvas(gfH, 2.0), 2, 2),
    roughnessMap: toDataTex(gfR, 2, 2),
  };

  // --- 14. Realistic Human Skin Texture (pores, subtle knuckle creases) ---
  const [skA, sk] = makeCanvas(256);
  const [skH, skh] = makeCanvas(256);
  const [skR, skr] = makeCanvas(256);
  sk.fillStyle = '#c89876';
  sk.fillRect(0, 0, 256, 256);
  skh.fillStyle = '#808080';
  skh.fillRect(0, 0, 256, 256);
  skr.fillStyle = '#a8a8a8';
  skr.fillRect(0, 0, 256, 256);
  const skrnd = seededRand(569);
  for (let i = 0; i < 1600; i++) {
    const px = skrnd() * 256;
    const py = skrnd() * 256;
    sk.fillStyle = skrnd() > 0.5 ? 'rgba(148,92,68,0.16)' : 'rgba(240,200,172,0.12)';
    sk.fillRect(px, py, 2, 2);
    skh.fillStyle = 'rgba(65,65,65,0.22)';
    skh.fillRect(px, py, 1, 1);
  }
  // Subtle horizontal knuckle creases
  sk.strokeStyle = 'rgba(128,74,52,0.25)';
  skh.strokeStyle = 'rgba(42,42,42,0.45)';
  [74, 128, 182].forEach((cy) => {
    sk.lineWidth = 2;
    sk.beginPath(); sk.moveTo(16, cy); sk.lineTo(240, cy); sk.stroke();
    skh.lineWidth = 2.4;
    skh.beginPath(); skh.moveTo(16, cy); skh.lineTo(240, cy); skh.stroke();
  });
  const skin: PbrMaterialSet = {
    map: toColorTex(skA, 1, 1),
    normalMap: toDataTex(heightToNormalCanvas(skH, 1.4), 1, 1),
    roughnessMap: toDataTex(skR, 1, 1),
  };

  // --- 15. Desert Tactical Combat Sleeve ---
  const [slA, sl] = makeCanvas(256);
  const [slH, slh] = makeCanvas(256);
  const [slR, slr] = makeCanvas(256);
  sl.fillStyle = '#5c5442';
  sl.fillRect(0, 0, 256, 256);
  slh.fillStyle = '#808080';
  slh.fillRect(0, 0, 256, 256);
  slr.fillStyle = '#ececec';
  slr.fillRect(0, 0, 256, 256);
  const slr2 = seededRand(577);
  for (let i = 0; i < 36; i++) {
    const px = slr2() * 256;
    const py = slr2() * 256;
    sl.fillStyle = slr2() > 0.5 ? 'rgba(130,114,88,0.42)' : 'rgba(64,58,44,0.38)';
    sl.fillRect(px, py, 22 + slr2() * 44, 10 + slr2() * 20);
  }
  for (let i = 0; i < 256; i += 4) {
    slh.fillStyle = i % 8 === 0 ? '#686868' : '#969696';
    slh.fillRect(0, i, 256, 2);
  }
  const sleeveCamo: PbrMaterialSet = {
    map: toColorTex(slA, 2, 2),
    normalMap: toDataTex(heightToNormalCanvas(slH, 1.6), 2, 2),
    roughnessMap: toDataTex(slR, 2, 2),
  };

  // --- 16. Grounded Pale-Blue Desert Sky Dome with warm horizon haze ---
  const [skyC, sky] = makeCanvas(1024, 512);
  const sg = sky.createLinearGradient(0, 0, 0, 512);
  sg.addColorStop(0.0, '#4f82b5');
  sg.addColorStop(0.28, '#87b2d6');
  sg.addColorStop(0.45, '#d4dde3');
  sg.addColorStop(0.51, '#e6dcc8');
  sg.addColorStop(0.56, '#b89f7c');
  sg.addColorStop(1.0, '#967c5a');
  sky.fillStyle = sg;
  sky.fillRect(0, 0, 1024, 512);

  // Blazing high desert sun disc, wide golden scatter halo & crisp coronal rays
  const sx = 1024 * 0.68;
  const sy = 512 * 0.24;
  const sh = sky.createRadialGradient(sx, sy, 6, sx, sy, 235);
  sh.addColorStop(0, '#ffffff');
  sh.addColorStop(0.08, 'rgba(255,250,224,0.98)');
  sh.addColorStop(0.22, 'rgba(255,228,168,0.68)');
  sh.addColorStop(0.48, 'rgba(255,212,140,0.24)');
  sh.addColorStop(1, 'rgba(255,230,190,0)');
  sky.fillStyle = sh;
  sky.beginPath();
  sky.arc(sx, sy, 235, 0, Math.PI * 2);
  sky.fill();

  const wrnd = seededRand(599);
  sky.save();
  sky.translate(sx, sy);
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2 + (wrnd() - 0.5) * 0.12;
    const len = 120 + wrnd() * 175;
    const thick = 3 + wrnd() * 6.5;
    sky.rotate(ang);
    const rg = sky.createLinearGradient(0, 0, len, 0);
    rg.addColorStop(0, 'rgba(255,252,235,0.64)');
    rg.addColorStop(0.4, 'rgba(255,232,175,0.22)');
    rg.addColorStop(1, 'rgba(255,220,150,0)');
    sky.fillStyle = rg;
    sky.beginPath();
    sky.moveTo(0, -thick * 0.5);
    sky.lineTo(len, 0);
    sky.lineTo(0, thick * 0.5);
    sky.closePath();
    sky.fill();
    sky.rotate(-ang);
  }
  sky.restore();

  sky.fillStyle = '#fffef6';
  sky.beginPath();
  sky.arc(sx, sy, 22, 0, Math.PI * 2);
  sky.fill();
  // Thin dry desert wisps
  for (let i = 0; i < 22; i++) {
    const cx = wrnd() * 1024;
    const cy = 85 + wrnd() * 115;
    const rw = 80 + wrnd() * 140;
    const cg = sky.createRadialGradient(cx, cy, 4, cx, cy, rw);
    cg.addColorStop(0, `rgba(248,248,244,${0.12 + wrnd() * 0.14})`);
    cg.addColorStop(1, 'rgba(248,248,244,0)');
    sky.fillStyle = cg;
    sky.save();
    sky.translate(cx, cy);
    sky.scale(1, 0.16);
    sky.beginPath();
    sky.arc(0, 0, rw, 0, Math.PI * 2);
    sky.fill();
    sky.restore();
  }
  const desertSky = new THREE.CanvasTexture(skyC);
  desertSky.colorSpace = THREE.SRGBColorSpace;
  desertSky.mapping = THREE.EquirectangularReflectionMapping;
  allTex.push(desertSky);

  // --- 17. Fractured Glistening Sharp Rock (deep cleavage cracks, bright quartz veins & mica glints) ---
  const [rkA, rk] = makeCanvas(512);
  const [rkH, rkh] = makeCanvas(512);
  const [rkR, rkr] = makeCanvas(512);
  rk.fillStyle = '#686158';
  rk.fillRect(0, 0, 512, 512);
  rkh.fillStyle = '#7e7e7e';
  rkh.fillRect(0, 0, 512, 512);
  rkr.fillStyle = '#b4b4b4';
  rkr.fillRect(0, 0, 512, 512);
  const rkrnd = seededRand(617);
  // Angular fractured mineral planes
  for (let i = 0; i < 42; i++) {
    const cx = rkrnd() * 512;
    const cy = rkrnd() * 512;
    const verts = 4 + Math.floor(rkrnd() * 3);
    const rad = 28 + rkrnd() * 68;
    const shade = 74 + Math.floor(rkrnd() * 76);
    const warm = Math.floor((rkrnd() - 0.35) * 20);
    rk.fillStyle = `rgb(${shade + warm},${shade + Math.floor(warm * 0.6)},${shade - Math.floor(warm * 0.4)})`;
    const hv = 64 + Math.floor(rkrnd() * 145);
    rkh.fillStyle = `rgb(${hv},${hv},${hv})`;
    // Alternating rough matrix & glossy sheared crystal facets
    const rv = rkrnd() > 0.56 ? 48 + Math.floor(rkrnd() * 44) : 148 + Math.floor(rkrnd() * 64);
    rkr.fillStyle = `rgb(${rv},${rv},${rv})`;
    const drawPoly = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      for (let v = 0; v < verts; v++) {
        const a = (v / verts) * Math.PI * 2 + (rkrnd() - 0.5) * 0.55;
        const d = rad * (0.52 + rkrnd() * 0.58);
        const px = cx + Math.cos(a) * d;
        const py = cy + Math.sin(a) * d;
        if (v === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
    };
    drawPoly(rk);
    drawPoly(rkh);
    drawPoly(rkr);
  }
  // Sharp dark tectonic fractures & bright glistening quartz veins
  for (let i = 0; i < 20; i++) {
    drawBranchingCrack(
      rk,
      rkh,
      rkr,
      512,
      rkrnd() * 512,
      rkrnd() * 512,
      rkrnd() * Math.PI * 2,
      62 + rkrnd() * 104,
      1.1 + rkrnd() * 1.4,
      7,
      rkrnd,
      0,
      rkrnd() > 0.36 ? 'rgba(24,22,20,0.88)' : 'rgba(225,220,206,0.72)',
      'rgba(242,236,222,0.44)',
    );
  }
  // Sparkling crystalline quartz / mica flecks in roughness map (super glossy glints!)
  for (let i = 0; i < 2200; i++) {
    const mx = Math.floor(rkrnd() * 512);
    const my = Math.floor(rkrnd() * 512);
    const sz = rkrnd() > 0.72 ? 2 : 1;
    rkr.fillStyle = 'rgba(20,20,20,0.92)';
    rkr.fillRect(mx, my, sz, sz);
    if (rkrnd() > 0.6) {
      rk.fillStyle = 'rgba(240,236,226,0.42)';
      rk.fillRect(mx, my, sz, sz);
    }
  }
  addNoise(rk, 512, 512, 0.14, 619, 13000, 1, 3);
  addNoise(rkh, 512, 512, 0.28, 619, 15000, 1, 2);
  const sharpRock: PbrMaterialSet = {
    map: toColorTex(rkA, 1, 1),
    normalMap: toDataTex(heightToNormalCanvas(rkH, 5.2), 1, 1),
    roughnessMap: toDataTex(rkR, 1, 1),
  };

  return {
    sandstoneWall,
    terracottaWall,
    stoneTile,
    packedSand,
    arabesquePanel,
    desertCrate,
    louveredWood,
    clothTerracotta,
    clothCream,
    palmBark,
    palmFrond,
    sharpRock,
    bluedSteel,
    parkerizedSteel,
    anodizedBlack,
    anodizedTan,
    brushedChrome,
    arcticCeramic,
    olivePolymer,
    varnishedWood,
    stippledPolymer,
    gloveLeather,
    gloveFabric,
    skin,
    sleeveCamo,
    desertSky,
    dispose: () => {
      allTex.forEach((t) => t.dispose());
    },
  };
}
