import * as THREE from 'three';

export interface PbrPair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

export interface TextureLibrary {
  concrete: PbrPair;
  asphalt: PbrPair;
  crateWood: PbrPair;
  containerRed: PbrPair;
  containerBlue: PbrPair;
  containerOlive: PbrPair;
  hazard: PbrPair;
  sandstone: PbrPair;
  sandGround: PbrPair;
  steelFloor: PbrPair;
  brickDark: PbrPair;
  sandbag: PbrPair;
  skyDay: THREE.CanvasTexture;
  skyDesert: THREE.CanvasTexture;
  skyNight: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  bulletHole: THREE.CanvasTexture;
  bulletHoleMetal: THREE.CanvasTexture;
  bulletHoleWood: THREE.CanvasTexture;
  scorchMark: THREE.CanvasTexture;
  emberGlow: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  cityWindow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 512, height = size): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = height;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = (seed * 16807) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

function grainOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
  seed: number,
  density = 0.25,
): void {
  const rand = seededRand(seed);
  const count = Math.floor(w * h * density * 0.14);
  for (let i = 0; i < count; i++) {
    const x = Math.floor(rand() * w);
    const y = Math.floor(rand() * h);
    const sz = 1 + Math.floor(rand() * 3);
    const v = Math.floor(rand() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    ctx.fillRect(x, y, sz, sz);
  }
}

function bottomGrime(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.32): void {
  const grad = ctx.createLinearGradient(0, h * 0.55, 0, h);
  grad.addColorStop(0, 'rgba(20,22,20,0)');
  grad.addColorStop(1, `rgba(18,18,16,${strength})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);
}

function drawSurfaceCrack(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  size: number,
  sx: number,
  sy: number,
  angle: number,
  length: number,
  width: number,
  steps: number,
  rand: () => number,
  color: string,
  edgeColor: string,
  depth = 0,
): void {
  const pts: [number, number][] = [[sx, sy]];
  let cx = sx;
  let cy = sy;
  let ang = angle;
  const segLen = length / steps;
  for (let i = 0; i < steps; i++) {
    ang += (rand() - 0.5) * 0.9;
    const stepD = segLen * (0.65 + rand() * 0.7);
    cx += Math.cos(ang) * stepD;
    cy += Math.sin(ang) * stepD;
    pts.push([cx, cy]);
    if (depth < 2 && i > 0 && i < steps - 1 && rand() > (depth === 0 ? 0.48 : 0.68)) {
      drawSurfaceCrack(
        ctx,
        bctx,
        size,
        cx,
        cy,
        ang + (rand() > 0.5 ? 1 : -1) * (0.5 + rand() * 0.65),
        length * (0.35 + rand() * 0.25),
        Math.max(0.75, width * 0.58),
        Math.max(3, Math.floor(steps * 0.55)),
        rand,
        color,
        edgeColor,
        depth + 1,
      );
    }
  }

  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;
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

  const trace = (c: CanvasRenderingContext2D, ox: number, oy: number, dx = 0, dy = 0) => {
    c.beginPath();
    c.moveTo(pts[0][0] + ox + dx, pts[0][1] + oy + dy);
    for (let i = 1; i < pts.length; i++) {
      c.lineTo(pts[i][0] + ox + dx, pts[i][1] + oy + dy);
    }
    c.stroke();
  };

  ctx.lineCap = bctx.lineCap = 'round';
  ctx.lineJoin = bctx.lineJoin = 'round';
  for (const ox of oxList) {
    for (const oy of oyList) {
      if (depth === 0) {
        ctx.strokeStyle = edgeColor;
        ctx.lineWidth = width + 1.8;
        trace(ctx, ox, oy, 1, 1);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      trace(ctx, ox, oy);
      bctx.strokeStyle = '#343434';
      bctx.lineWidth = width * 2.1;
      trace(bctx, ox, oy);
      bctx.strokeStyle = '#060606';
      bctx.lineWidth = Math.max(0.9, width);
      trace(bctx, ox, oy);
    }
  }
}

function makeSkyTexture(
  topColor: string,
  midColor: string,
  horizonColor: string,
  groundColor: string,
  sunColor: string,
  sunGlow: string,
  sunX: number,
  sunY: number,
  cloudColor: string,
  cloudAlpha: number,
  stars: boolean,
  seed: number,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, topColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.5, horizonColor);
  grad.addColorStop(0.56, groundColor);
  grad.addColorStop(1.0, groundColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const rand = seededRand(seed);
  if (stars) {
    for (let i = 0; i < 420; i++) {
      const x = rand() * w;
      const y = rand() * h * 0.46;
      const r = 0.5 + rand() * 1.4;
      ctx.fillStyle = `rgba(235,244,255,${0.25 + rand() * 0.65})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sun / moon blazing glow halo + coronal rays + crisp disc
  const sx = w * sunX;
  const sy = h * sunY;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, stars ? 145 : 220);
  halo.addColorStop(0, '#ffffff');
  halo.addColorStop(0.08, sunColor);
  halo.addColorStop(0.2, sunGlow);
  halo.addColorStop(0.45, stars ? 'rgba(180,210,255,0.08)' : 'rgba(255,222,162,0.22)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sx, sy, stars ? 145 : 220, 0, Math.PI * 2);
  ctx.fill();

  if (!stars) {
    // Radiating solar light streaks
    ctx.save();
    ctx.translate(sx, sy);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + (rand() - 0.5) * 0.16;
      const len = 105 + rand() * 145;
      const thick = 2.5 + rand() * 5.5;
      ctx.rotate(ang);
      const rg = ctx.createLinearGradient(0, 0, len, 0);
      rg.addColorStop(0, 'rgba(255,252,235,0.55)');
      rg.addColorStop(0.45, 'rgba(255,236,192,0.18)');
      rg.addColorStop(1, 'rgba(255,230,180,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, -thick * 0.5);
      ctx.lineTo(len, 0);
      ctx.lineTo(0, thick * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.rotate(-ang);
    }
    ctx.restore();
  }

  ctx.fillStyle = stars ? sunColor : '#fffdf4';
  ctx.beginPath();
  ctx.arc(sx, sy, stars ? 13 : 21, 0, Math.PI * 2);
  ctx.fill();

  // Layered wispy clouds
  for (let i = 0; i < 36; i++) {
    const cx = rand() * w;
    const cy = h * (0.14 + rand() * 0.3);
    const rw = 55 + rand() * 130;
    const rh = 10 + rand() * 26;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
    cg.addColorStop(0, cloudColor.replace('ALPHA', String(cloudAlpha * (0.65 + rand() * 0.5))));
    cg.addColorStop(1, cloudColor.replace('ALPHA', '0'));
    ctx.fillStyle = cg;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rh / rw);
    ctx.beginPath();
    ctx.arc(0, 0, rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

export function createTextureLibrary(maxAnisotropy: number): TextureLibrary {
  const all: THREE.CanvasTexture[] = [];
  const aniso = Math.min(16, maxAnisotropy);

  const finalizeColor = (c: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = aniso;
    all.push(tex);
    return tex;
  };

  const finalizeData = (c: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(c);
    // Linear data map (NoColorSpace) for bump/roughness accuracy
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = aniso;
    all.push(tex);
    return tex;
  };

  // --- 1. Concrete panels with rebar tie holes, wrinkles, cracks, sheen variation & baked bottom grime ---
  const [conC, con] = makeCanvas(512);
  const [conB, conb] = makeCanvas(512);
  const [conR, conr] = makeCanvas(512);
  con.fillStyle = '#92979d';
  con.fillRect(0, 0, 512, 512);
  conb.fillStyle = '#888888';
  conb.fillRect(0, 0, 512, 512);
  conr.fillStyle = '#c8c8c8';
  conr.fillRect(0, 0, 512, 512);
  const conRand = seededRand(101);
  // Subtle panel variation + troweled sheen patches
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const shade = Math.floor((conRand() - 0.5) * 22);
      con.fillStyle = `rgb(${146 + shade},${150 + shade},${156 + shade})`;
      con.fillRect(px * 256 + 4, py * 256 + 4, 248, 248);
      const rShade = 175 + Math.floor((conRand() - 0.5) * 44);
      conr.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
      conr.fillRect(px * 256 + 4, py * 256 + 4, 248, 248);
    }
  }
  // Horizontal formwork timber grain wrinkles
  for (let y = 0; y < 512; y += 16) {
    const dark = y % 32 === 0;
    con.fillStyle = dark ? 'rgba(60,64,70,0.08)' : 'rgba(235,240,245,0.08)';
    con.fillRect(0, y, 512, 3 + conRand() * 4);
    conb.fillStyle = dark ? 'rgba(70,70,70,0.28)' : 'rgba(185,185,185,0.28)';
    conb.fillRect(0, y, 512, 3 + conRand() * 4);
  }
  // Smooth damp/mineral sheen spots catching directional sun glints
  for (let i = 0; i < 22; i++) {
    const sx = conRand() * 512;
    const sy = conRand() * 512;
    const rad = 18 + conRand() * 46;
    const rg = conr.createRadialGradient(sx, sy, 2, sx, sy, rad);
    rg.addColorStop(0, conRand() > 0.35 ? 'rgba(85,85,85,0.72)' : 'rgba(245,245,245,0.55)');
    rg.addColorStop(1, 'rgba(180,180,180,0)');
    conr.fillStyle = rg;
    conr.beginPath();
    conr.arc(sx, sy, rad, 0, Math.PI * 2);
    conr.fill();
  }
  grainOverlay(con, 512, 512, 0.1, 3, 0.5);
  grainOverlay(conb, 512, 512, 0.2, 3, 0.58);
  grainOverlay(conr, 512, 512, 0.14, 17, 0.4);
  // Subtle branching concrete stress cracks
  for (let i = 0; i < 12; i++) {
    drawSurfaceCrack(
      con,
      conb,
      512,
      conRand() * 512,
      conRand() * 512,
      conRand() * Math.PI * 2,
      55 + conRand() * 88,
      1.0 + conRand() * 1.1,
      6,
      conRand,
      'rgba(32,34,38,0.78)',
      'rgba(218,224,230,0.34)',
      0,
    );
  }
  // Vertical rain streaks (slightly glossier inside streaks!)
  for (let i = 0; i < 46; i++) {
    const x = conRand() * 512;
    const h = 48 + conRand() * 220;
    const w = 2 + conRand() * 5;
    const sg = con.createLinearGradient(0, 0, 0, h);
    sg.addColorStop(0, 'rgba(38,40,44,0.22)');
    sg.addColorStop(1, 'rgba(38,40,44,0)');
    con.fillStyle = sg;
    con.fillRect(x, 0, w, h);
    const rs = conr.createLinearGradient(0, 0, 0, h);
    rs.addColorStop(0, 'rgba(72,72,72,0.55)');
    rs.addColorStop(1, 'rgba(72,72,72,0)');
    conr.fillStyle = rs;
    conr.fillRect(x, 0, w, h);
  }
  // Expansion seams + tie holes
  con.strokeStyle = 'rgba(28,31,35,0.78)';
  con.lineWidth = 6;
  conb.strokeStyle = '#121212';
  conb.lineWidth = 8;
  conr.strokeStyle = '#f2f2f2';
  conr.lineWidth = 7;
  [0, 256].forEach((ox) => {
    [0, 256].forEach((oy) => {
      con.strokeRect(ox + 2.5, oy + 2.5, 251, 251);
      conb.strokeRect(ox + 2.5, oy + 2.5, 251, 251);
      conr.strokeRect(ox + 2.5, oy + 2.5, 251, 251);
      [[32, 32], [224, 32], [32, 224], [224, 224]].forEach(([hx, hy]) => {
        con.fillStyle = 'rgba(22,24,28,0.74)';
        con.beginPath();
        con.arc(ox + hx, oy + hy, 5.5, 0, Math.PI * 2);
        con.fill();
        conb.fillStyle = '#0a0a0a';
        conb.beginPath();
        conb.arc(ox + hx, oy + hy, 5.5, 0, Math.PI * 2);
        conb.fill();
      });
    });
  });
  bottomGrime(con, 512, 512, 0.34);
  const concrete: PbrPair = {
    map: finalizeColor(conC, 2, 1),
    bumpMap: finalizeData(conB, 2, 1),
    roughnessMap: finalizeData(conR, 2, 1),
  };

  // --- 2. Heavily cracked weathered asphalt ---
  const [aspC, asp] = makeCanvas(512);
  const [aspB, aspb] = makeCanvas(512);
  asp.fillStyle = '#474c52';
  asp.fillRect(0, 0, 512, 512);
  aspb.fillStyle = '#848484';
  aspb.fillRect(0, 0, 512, 512);
  grainOverlay(asp, 512, 512, 0.16, 7, 0.72);
  grainOverlay(aspb, 512, 512, 0.25, 7, 0.72);
  const aspRand = seededRand(202);
  // Dark oil & damp wear patches
  for (let i = 0; i < 12; i++) {
    const px = aspRand() * 512;
    const py = aspRand() * 512;
    const r = 24 + aspRand() * 54;
    const og = asp.createRadialGradient(px, py, 2, px, py, r);
    og.addColorStop(0, 'rgba(18,20,24,0.34)');
    og.addColorStop(1, 'rgba(18,20,24,0)');
    asp.fillStyle = og;
    asp.beginPath();
    asp.arc(px, py, r, 0, Math.PI * 2);
    asp.fill();
  }
  // Spalled concrete patches exposed in asphalt
  for (let i = 0; i < 6; i++) {
    const px = aspRand() * 512;
    const py = aspRand() * 512;
    const r = 10 + aspRand() * 18;
    asp.fillStyle = 'rgba(110,114,118,0.22)';
    asp.beginPath();
    asp.ellipse(px, py, r, r * (0.55 + aspRand() * 0.45), aspRand() * Math.PI, 0, Math.PI * 2);
    asp.fill();
    aspb.fillStyle = '#464646';
    aspb.beginPath();
    aspb.ellipse(px, py, r * 0.85, r * 0.6, aspRand() * Math.PI, 0, Math.PI * 2);
    aspb.fill();
  }
  // Dense seamless branching asphalt fissure network
  for (let i = 0; i < 18; i++) {
    drawSurfaceCrack(
      asp,
      aspb,
      512,
      aspRand() * 512,
      aspRand() * 512,
      aspRand() * Math.PI * 2,
      95 + aspRand() * 125,
      1.5 + aspRand() * 1.4,
      8,
      aspRand,
      'rgba(14,16,18,0.88)',
      'rgba(155,160,166,0.28)',
      0,
    );
  }
  for (let i = 0; i < 16; i++) {
    drawSurfaceCrack(
      asp,
      aspb,
      512,
      aspRand() * 512,
      aspRand() * 512,
      aspRand() * Math.PI * 2,
      36 + aspRand() * 52,
      0.9 + aspRand() * 0.6,
      4,
      aspRand,
      'rgba(18,20,22,0.72)',
      'rgba(140,145,150,0.16)',
      1,
    );
  }
  const asphalt: PbrPair = { map: finalizeColor(aspC, 14, 14), bumpMap: finalizeData(aspB, 14, 14) };

  // --- 3. Detailed wooden shipping crate ---
  const [wdC, wd] = makeCanvas(512);
  const [wdB, wdb] = makeCanvas(512);
  wd.fillStyle = '#9a7144';
  wd.fillRect(0, 0, 512, 512);
  wdb.fillStyle = '#909090';
  wdb.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    wd.fillStyle = y % 128 === 0 ? 'rgba(55,34,14,0.14)' : 'rgba(230,192,135,0.09)';
    wd.fillRect(0, y, 512, 60);
    // Horizontal wood fibers
    for (let fy = y + 6; fy < y + 58; fy += 8) {
      wd.fillStyle = 'rgba(70,45,20,0.08)';
      wd.fillRect(0, fy, 512, 2);
    }
    wd.fillStyle = '#4a3016';
    wd.fillRect(0, y + 60, 512, 4);
    wdb.fillStyle = '#202020';
    wdb.fillRect(0, y + 60, 512, 4);
  }
  grainOverlay(wd, 512, 512, 0.06, 11, 0.35);
  // Diagonal brace & heavy frame
  wd.strokeStyle = '#63411e';
  wd.lineWidth = 42;
  wd.strokeRect(21, 21, 470, 470);
  wd.lineWidth = 30;
  wd.beginPath();
  wd.moveTo(32, 32);
  wd.lineTo(480, 480);
  wd.stroke();
  wdb.strokeStyle = '#d8d8d8';
  wdb.lineWidth = 42;
  wdb.strokeRect(21, 21, 470, 470);
  wdb.lineWidth = 30;
  wdb.beginPath();
  wdb.moveTo(32, 32);
  wdb.lineTo(480, 480);
  wdb.stroke();
  // Corner iron nails
  [[24, 24], [488, 24], [24, 488], [488, 488], [160, 24], [352, 24], [160, 488], [352, 488]].forEach(([nx, ny]) => {
    wd.fillStyle = '#242220';
    wd.beginPath();
    wd.arc(nx, ny, 5, 0, Math.PI * 2);
    wd.fill();
  });
  // Stencil mark
  wd.fillStyle = 'rgba(26,20,14,0.45)';
  wd.fillRect(88, 120, 96, 14);
  wd.fillRect(88, 142, 62, 8);
  const crateWood: PbrPair = { map: finalizeColor(wdC, 1, 1), bumpMap: finalizeData(wdB, 1, 1) };

  // --- 4. Corrugated shipping containers with rust & stencils ---
  const makeContainer = (base: string, dark: string, light: string, code: string, seed: number): PbrPair => {
    const [cc, ctx] = makeCanvas(512);
    const [cb, bctx] = makeCanvas(512);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#787878';
    bctx.fillRect(0, 0, 512, 512);

    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = light;
      ctx.fillRect(x, 22, 13, 468);
      ctx.fillStyle = dark;
      ctx.fillRect(x + 15, 22, 13, 468);
      bctx.fillStyle = '#e0e0e0';
      bctx.fillRect(x, 22, 13, 468);
      bctx.fillStyle = '#222222';
      bctx.fillRect(x + 15, 22, 13, 468);
    }

    // Steel corner frame rails
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 512, 26);
    ctx.fillRect(0, 486, 512, 26);
    ctx.fillRect(0, 0, 22, 512);
    ctx.fillRect(490, 0, 22, 512);
    bctx.fillStyle = '#f5f5f5';
    bctx.fillRect(0, 0, 512, 24);
    bctx.fillRect(0, 488, 512, 24);

    // Rust & weathering streaks
    const rand = seededRand(seed);
    for (let i = 0; i < 24; i++) {
      const rx = rand() * 512;
      const ry = rand() > 0.5 ? 20 : 380 + rand() * 90;
      const rw = 6 + rand() * 18;
      const rh = 24 + rand() * 80;
      ctx.fillStyle = `rgba(92,42,18,${0.12 + rand() * 0.22})`;
      ctx.fillRect(rx, ry, rw, rh);
    }
    bottomGrime(ctx, 512, 512, 0.35);
    grainOverlay(ctx, 512, 512, 0.06, seed, 0.3);

    // Crisp cargo stencil
    ctx.fillStyle = 'rgba(242,240,232,0.72)';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(code, 46, 86);
    ctx.fillRect(46, 98, 128, 5);
    ctx.font = 'bold 16px monospace';
    ctx.fillText('MAX GROSS 30480 KG', 46, 122);

    return { map: finalizeColor(cc, 1, 1), bumpMap: finalizeData(cb, 1, 1) };
  };

  const containerRed = makeContainer('#8d332a', '#521b16', '#ac463b', 'LWRP-04', 13);
  const containerBlue = makeContainer('#2b4b65', '#172b3b', '#3e6685', 'TAC-12', 17);
  const containerOlive = makeContainer('#4b5a39', '#2e3822', '#61744a', 'OPS-08', 23);

  // --- 5. Hazard stripes ---
  const [hzC, hz] = makeCanvas(256);
  const [hzB, hzb] = makeCanvas(256);
  hz.fillStyle = '#eab308';
  hz.fillRect(0, 0, 256, 256);
  hzb.fillStyle = '#909090';
  hzb.fillRect(0, 0, 256, 256);
  hz.fillStyle = '#1b1f24';
  for (let i = -256; i < 512; i += 64) {
    hz.beginPath();
    hz.moveTo(i, 0);
    hz.lineTo(i + 32, 0);
    hz.lineTo(i - 224, 256);
    hz.lineTo(i - 256, 256);
    hz.closePath();
    hz.fill();
  }
  grainOverlay(hz, 256, 256, 0.1, 29, 0.45);
  grainOverlay(hzb, 256, 256, 0.16, 29, 0.45);
  bottomGrime(hz, 256, 256, 0.35);
  const hazard: PbrPair = { map: finalizeColor(hzC, 3, 1), bumpMap: finalizeData(hzB, 3, 1) };

  // --- 6. Desert sandstone masonry with deep mortar, wrinkles, cracks & quartz glint variation ---
  const [ssC, ss] = makeCanvas(512);
  const [ssB, ssb] = makeCanvas(512);
  const [ssR, ssr] = makeCanvas(512);
  ss.fillStyle = '#7e5f3d';
  ss.fillRect(0, 0, 512, 512);
  ssb.fillStyle = '#181818';
  ssb.fillRect(0, 0, 512, 512);
  ssr.fillStyle = '#f2f2f2';
  ssr.fillRect(0, 0, 512, 512);
  const ssRand = seededRand(31);
  for (let y = 0; y < 512; y += 64) {
    const off = (y / 64) % 2 === 0 ? 0 : 64;
    for (let x = -64; x < 576; x += 128) {
      const bx = x + off + 3;
      const shade = Math.floor((ssRand() - 0.5) * 30);
      ss.fillStyle = `rgb(${202 + shade},${170 + shade},${125 + shade})`;
      ss.fillRect(bx, y + 3, 122, 58);
      // Bevel edge highlight + bottom undercut
      ss.fillStyle = 'rgba(255,244,218,0.28)';
      ss.fillRect(bx, y + 3, 122, 4);
      ss.fillStyle = 'rgba(68,48,28,0.32)';
      ss.fillRect(bx, y + 57, 122, 4);
      // Horizontal sedimentary wrinkles across carved face
      for (let ly = y + 10; ly < y + 54; ly += 8) {
        if (ssRand() > 0.35) {
          ss.fillStyle = ssRand() > 0.5 ? 'rgba(92,68,42,0.12)' : 'rgba(248,232,198,0.14)';
          ss.fillRect(bx + 2, ly, 118, 2 + ssRand() * 2);
          ssb.fillStyle = ssRand() > 0.5 ? 'rgba(110,110,110,0.4)' : 'rgba(210,210,210,0.4)';
          ssb.fillRect(bx + 2, ly, 118, 2 + ssRand() * 2);
        }
      }
      const bShade = 165 + Math.floor((ssRand() - 0.5) * 48);
      ssb.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
      ssb.fillRect(bx, y + 3, 122, 58);
      const rShade = 168 + Math.floor((ssRand() - 0.5) * 58);
      ssr.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
      ssr.fillRect(bx, y + 3, 122, 58);
    }
  }
  for (let i = 0; i < 14; i++) {
    drawSurfaceCrack(
      ss,
      ssb,
      512,
      ssRand() * 512,
      ssRand() * 512,
      ssRand() * Math.PI * 2,
      46 + ssRand() * 72,
      0.95 + ssRand() * 0.9,
      6,
      ssRand,
      'rgba(52,36,20,0.72)',
      'rgba(248,232,198,0.3)',
      0,
    );
  }
  // Subtle sunlit mineral mica sparkles in roughness map
  for (let i = 0; i < 950; i++) {
    const gx = Math.floor(ssRand() * 512);
    const gy = Math.floor(ssRand() * 512);
    ssr.fillStyle = 'rgba(55,55,55,0.78)';
    ssr.fillRect(gx, gy, 2, 2);
  }
  grainOverlay(ss, 512, 512, 0.12, 31, 0.55);
  grainOverlay(ssb, 512, 512, 0.24, 31, 0.58);
  bottomGrime(ss, 512, 512, 0.28);
  const sandstone: PbrPair = {
    map: finalizeColor(ssC, 2, 1),
    bumpMap: finalizeData(ssB, 2, 1),
    roughnessMap: finalizeData(ssR, 2, 1),
  };

  // --- 7. Wind-rippled sun-cracked desert sand ground ---
  const [sdC, sd] = makeCanvas(512);
  const [sdB, sdb] = makeCanvas(512);
  sd.fillStyle = '#c8aa7c';
  sd.fillRect(0, 0, 512, 512);
  sdb.fillStyle = '#808080';
  sdb.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    const g = sd.createLinearGradient(0, y, 0, y + 32);
    g.addColorStop(0, 'rgba(255,232,195,0.16)');
    g.addColorStop(0.5, 'rgba(132,96,54,0.18)');
    g.addColorStop(1, 'rgba(255,232,195,0.16)');
    sd.fillStyle = g;
    sd.fillRect(0, y, 512, 32);
    const bg = sdb.createLinearGradient(0, y, 0, y + 32);
    bg.addColorStop(0, '#c4c4c4');
    bg.addColorStop(0.5, '#484848');
    bg.addColorStop(1, '#c4c4c4');
    sdb.fillStyle = bg;
    sdb.fillRect(0, y, 512, 32);
  }
  const sdCrackRand = seededRand(39);
  for (let i = 0; i < 16; i++) {
    drawSurfaceCrack(
      sd,
      sdb,
      512,
      sdCrackRand() * 512,
      sdCrackRand() * 512,
      sdCrackRand() * Math.PI * 2,
      85 + sdCrackRand() * 95,
      1.3 + sdCrackRand() * 1.1,
      7,
      sdCrackRand,
      'rgba(66,46,26,0.7)',
      'rgba(240,218,180,0.28)',
      0,
    );
  }
  grainOverlay(sd, 512, 512, 0.11, 37, 0.55);
  const sandGround: PbrPair = { map: finalizeColor(sdC, 18, 18), bumpMap: finalizeData(sdB, 18, 18) };

  // --- 8. Industrial riveted steel diamond floor with stress cracks & worn seams ---
  const [sfC, sf] = makeCanvas(512);
  const [sfB, sfb] = makeCanvas(512);
  sf.fillStyle = '#2d3540';
  sf.fillRect(0, 0, 512, 512);
  sfb.fillStyle = '#747474';
  sfb.fillRect(0, 0, 512, 512);
  grainOverlay(sf, 512, 512, 0.1, 41, 0.5);
  sf.strokeStyle = 'rgba(8,10,16,0.86)';
  sf.lineWidth = 7;
  sfb.strokeStyle = '#0e0e0e';
  sfb.lineWidth = 8;
  [0, 256].forEach((ox) => {
    [0, 256].forEach((oy) => {
      sf.strokeRect(ox + 3.5, oy + 3.5, 249, 249);
      sfb.strokeRect(ox + 3.5, oy + 3.5, 249, 249);
    });
  });
  const sfRand = seededRand(42);
  for (let i = 0; i < 12; i++) {
    drawSurfaceCrack(
      sf,
      sfb,
      512,
      sfRand() * 512,
      sfRand() * 512,
      sfRand() * Math.PI * 2,
      65 + sfRand() * 85,
      1.15 + sfRand() * 0.9,
      6,
      sfRand,
      'rgba(8,11,15,0.82)',
      'rgba(130,148,170,0.22)',
      0,
    );
  }
  for (let x = 32; x < 512; x += 64) {
    for (let y = 32; y < 512; y += 64) {
      sf.fillStyle = 'rgba(165,185,210,0.16)';
      sf.fillRect(x - 9, y - 2, 18, 4);
      sf.fillRect(x - 2, y - 9, 4, 18);
      sfb.fillStyle = '#dcdcdc';
      sfb.fillRect(x - 9, y - 2, 18, 4);
      sfb.fillRect(x - 2, y - 9, 4, 18);
    }
  }
  const steelFloor: PbrPair = { map: finalizeColor(sfC, 14, 14), bumpMap: finalizeData(sfB, 14, 14) };

  // --- 9. Dark weathered brick with mortar relief, cracks, chips & damp sheen patches ---
  const [bkC, bk] = makeCanvas(512);
  const [bkB, bkb] = makeCanvas(512);
  const [bkR, bkr] = makeCanvas(512);
  bk.fillStyle = '#20242a';
  bk.fillRect(0, 0, 512, 512);
  bkb.fillStyle = '#141414';
  bkb.fillRect(0, 0, 512, 512);
  bkr.fillStyle = '#f0f0f0';
  bkr.fillRect(0, 0, 512, 512);
  const bkRand = seededRand(43);
  for (let y = 0; y < 512; y += 48) {
    const off = (y / 48) % 2 === 0 ? 0 : 56;
    for (let x = -56; x < 568; x += 112) {
      const bx = x + off + 4;
      const sh = Math.floor((bkRand() - 0.5) * 26);
      bk.fillStyle = `rgb(${80 + sh},${64 + sh},${58 + sh})`;
      bk.fillRect(bx, y + 4, 104, 40);
      bk.fillStyle = 'rgba(220,210,198,0.12)';
      bk.fillRect(bx, y + 4, 104, 3);
      const bsh = 160 + Math.floor((bkRand() - 0.5) * 44);
      bkb.fillStyle = `rgb(${bsh},${bsh},${bsh})`;
      bkb.fillRect(bx, y + 4, 104, 40);
      // Kiln-glazed slight sheen variation across individual bricks
      const rsh = 135 + Math.floor((bkRand() - 0.5) * 72);
      bkr.fillStyle = `rgb(${rsh},${rsh},${rsh})`;
      bkr.fillRect(bx, y + 4, 104, 40);
    }
  }
  for (let i = 0; i < 10; i++) {
    drawSurfaceCrack(
      bk,
      bkb,
      512,
      bkRand() * 512,
      bkRand() * 512,
      bkRand() * Math.PI * 2,
      48 + bkRand() * 68,
      1.0 + bkRand() * 0.9,
      6,
      bkRand,
      'rgba(18,18,22,0.82)',
      'rgba(160,150,145,0.22)',
      0,
    );
  }
  grainOverlay(bk, 512, 512, 0.1, 43, 0.5);
  grainOverlay(bkb, 512, 512, 0.22, 43, 0.52);
  bottomGrime(bk, 512, 512, 0.38);
  const brickDark: PbrPair = {
    map: finalizeColor(bkC, 2, 1),
    bumpMap: finalizeData(bkB, 2, 1),
    roughnessMap: finalizeData(bkR, 2, 1),
  };

  // --- 10. Burlap sandbag weave ---
  const [sbC, sb] = makeCanvas(256);
  const [sbB, sbb] = makeCanvas(256);
  sb.fillStyle = '#9b8764';
  sb.fillRect(0, 0, 256, 256);
  sbb.fillStyle = '#808080';
  sbb.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 8) {
    sb.fillStyle = i % 16 === 0 ? 'rgba(65,52,32,0.16)' : 'rgba(225,205,165,0.1)';
    sb.fillRect(0, i, 256, 3);
    sb.fillRect(i, 0, 3, 256);
    sbb.fillStyle = i % 16 === 0 ? '#555555' : '#b8b8b8';
    sbb.fillRect(0, i, 256, 3);
    sbb.fillRect(i, 0, 3, 256);
  }
  grainOverlay(sb, 256, 256, 0.08, 53, 0.45);
  const sandbag: PbrPair = { map: finalizeColor(sbC, 2, 1), bumpMap: finalizeData(sbB, 2, 1) };

  // --- Sky domes ---
  const skyDay = makeSkyTexture(
    '#2f66a6',
    '#7fb0da',
    '#d2e2ef',
    '#66707a',
    '#fff8dc',
    'rgba(255,236,184,0.65)',
    0.22,
    0.24,
    'rgba(250,252,255,ALPHA)',
    0.58,
    false,
    701,
  );
  const skyDesert = makeSkyTexture(
    '#5e82a8',
    '#c8a982',
    '#efd0a0',
    '#8c6a45',
    '#fff3cc',
    'rgba(255,205,120,0.72)',
    0.72,
    0.34,
    'rgba(255,236,204,ALPHA)',
    0.36,
    false,
    709,
  );
  const skyNight = makeSkyTexture(
    '#050912',
    '#0d1829',
    '#1c2d42',
    '#0b1018',
    '#e2efff',
    'rgba(130,175,235,0.48)',
    0.35,
    0.22,
    'rgba(45,65,92,ALPHA)',
    0.28,
    true,
    719,
  );

  // --- Tight radial contact shadow for grounded boots & props ---
  const [shC, sh] = makeCanvas(128);
  const grad = sh.createRadialGradient(64, 64, 8, 64, 64, 58);
  grad.addColorStop(0, 'rgba(0,0,0,0.84)');
  grad.addColorStop(0.38, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.72, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sh.fillStyle = grad;
  sh.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  all.push(contactShadow);

  // --- Realistic stone/concrete bullet impact crater decal (256x256) ---
  const [bhC, bh] = makeCanvas(256);
  const bhRand = seededRand(411);
  // Subtle soot & crushed-dust outer halo
  const bhHalo = bh.createRadialGradient(128, 128, 12, 128, 128, 118);
  bhHalo.addColorStop(0, 'rgba(18,14,12,0.85)');
  bhHalo.addColorStop(0.28, 'rgba(54,48,42,0.52)');
  bhHalo.addColorStop(0.62, 'rgba(128,118,104,0.22)');
  bhHalo.addColorStop(1, 'rgba(128,118,104,0)');
  bh.fillStyle = bhHalo;
  bh.fillRect(0, 0, 256, 256);
  // Radiating soot/burn streaks
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (bhRand() - 0.5) * 0.28;
    const len = 48 + bhRand() * 68;
    bh.strokeStyle = `rgba(22,18,14,${0.22 + bhRand() * 0.28})`;
    bh.lineWidth = 2 + bhRand() * 4;
    bh.beginPath();
    bh.moveTo(128 + Math.cos(a) * 14, 128 + Math.sin(a) * 14);
    bh.lineTo(128 + Math.cos(a) * len, 128 + Math.sin(a) * len);
    bh.stroke();
  }
  // Sharp jagged impact cracks
  for (let i = 0; i < 9; i++) {
    let a = (i / 9) * Math.PI * 2 + (bhRand() - 0.5) * 0.35;
    let cx = 128 + Math.cos(a) * 16;
    let cy = 128 + Math.sin(a) * 16;
    bh.strokeStyle = `rgba(12,10,9,${0.62 + bhRand() * 0.28})`;
    bh.lineWidth = 1.4 + bhRand() * 1.4;
    bh.beginPath();
    bh.moveTo(cx, cy);
    const segs = 3 + Math.floor(bhRand() * 3);
    for (let s = 0; s < segs; s++) {
      a += (bhRand() - 0.5) * 0.55;
      const step = 12 + bhRand() * 18;
      cx += Math.cos(a) * step;
      cy += Math.sin(a) * step;
      bh.lineTo(cx, cy);
    }
    bh.stroke();
  }
  // Chipped light stone crater rim
  bh.fillStyle = 'rgba(176,164,144,0.72)';
  bh.beginPath();
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 24 + (bhRand() - 0.5) * 12;
    const px = 128 + Math.cos(a) * r;
    const py = 128 + Math.sin(a) * r;
    if (i === 0) bh.moveTo(px, py);
    else bh.lineTo(px, py);
  }
  bh.closePath();
  bh.fill();
  // Deep jagged charred center bore
  bh.fillStyle = 'rgba(8,6,6,0.97)';
  bh.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 13 + (bhRand() - 0.5) * 6;
    const px = 128 + Math.cos(a) * r;
    const py = 128 + Math.sin(a) * r;
    if (i === 0) bh.moveTo(px, py);
    else bh.lineTo(px, py);
  }
  bh.closePath();
  bh.fill();
  const bulletHole = new THREE.CanvasTexture(bhC);
  bulletHole.colorSpace = THREE.SRGBColorSpace;
  all.push(bulletHole);

  // --- Realistic metal bullet punch decal (256x256) ---
  const [bhmC, bhm] = makeCanvas(256);
  const bhmRand = seededRand(521);
  // Heat-blued scorch ring
  const bhmHalo = bhm.createRadialGradient(128, 128, 10, 128, 128, 92);
  bhmHalo.addColorStop(0, 'rgba(10,10,12,0.94)');
  bhmHalo.addColorStop(0.28, 'rgba(28,32,42,0.62)');
  bhmHalo.addColorStop(0.55, 'rgba(54,44,36,0.28)');
  bhmHalo.addColorStop(1, 'rgba(40,40,44,0)');
  bhm.fillStyle = bhmHalo;
  bhm.fillRect(0, 0, 256, 256);
  // Peeled bright steel rim + radial gouges
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (bhmRand() - 0.5) * 0.25;
    bhm.strokeStyle = `rgba(218,224,232,${0.42 + bhmRand() * 0.35})`;
    bhm.lineWidth = 1.6 + bhmRand() * 1.8;
    bhm.beginPath();
    bhm.moveTo(128 + Math.cos(a) * 14, 128 + Math.sin(a) * 14);
    bhm.lineTo(128 + Math.cos(a) * (34 + bhmRand() * 28), 128 + Math.sin(a) * (34 + bhmRand() * 28));
    bhm.stroke();
  }
  bhm.strokeStyle = 'rgba(226,232,238,0.88)';
  bhm.lineWidth = 6;
  bhm.beginPath();
  bhm.arc(128, 128, 19, 0, Math.PI * 2);
  bhm.stroke();
  bhm.fillStyle = 'rgba(5,6,8,0.98)';
  bhm.beginPath();
  bhm.arc(128, 128, 15, 0, Math.PI * 2);
  bhm.fill();
  const bulletHoleMetal = new THREE.CanvasTexture(bhmC);
  bulletHoleMetal.colorSpace = THREE.SRGBColorSpace;
  all.push(bulletHoleMetal);

  // --- Realistic splintered wood bullet hole decal (256x256) ---
  const [bhwC, bhw] = makeCanvas(256);
  const bhwRand = seededRand(617);
  const bhwHalo = bhw.createRadialGradient(128, 128, 10, 128, 128, 96);
  bhwHalo.addColorStop(0, 'rgba(18,10,6,0.9)');
  bhwHalo.addColorStop(0.32, 'rgba(58,32,16,0.55)');
  bhwHalo.addColorStop(0.7, 'rgba(124,82,42,0.2)');
  bhwHalo.addColorStop(1, 'rgba(124,82,42,0)');
  bhw.fillStyle = bhwHalo;
  bhw.fillRect(0, 0, 256, 256);
  // Splinters tearing along wood grain
  for (let i = 0; i < 16; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const spreadY = (bhwRand() - 0.5) * 32;
    const len = 34 + bhwRand() * 64;
    bhw.strokeStyle = bhwRand() > 0.45 ? 'rgba(30,18,10,0.72)' : 'rgba(192,142,88,0.68)';
    bhw.lineWidth = 1.6 + bhwRand() * 2.4;
    bhw.beginPath();
    bhw.moveTo(128, 128 + spreadY * 0.45);
    bhw.lineTo(128 + dir * len, 128 + spreadY);
    bhw.stroke();
  }
  bhw.fillStyle = 'rgba(12,7,4,0.96)';
  bhw.beginPath();
  bhw.ellipse(128, 128, 18, 14, 0, 0, Math.PI * 2);
  bhw.fill();
  const bulletHoleWood = new THREE.CanvasTexture(bhwC);
  bulletHoleWood.colorSpace = THREE.SRGBColorSpace;
  all.push(bulletHoleWood);

  // --- Jagged Explosion Scorch Crater Mark (256x256) ---
  const [scC, sc] = makeCanvas(256);
  const scRand = seededRand(733);
  const scg = sc.createRadialGradient(128, 128, 12, 128, 128, 120);
  scg.addColorStop(0, 'rgba(6,5,4,0.96)');
  scg.addColorStop(0.28, 'rgba(20,16,12,0.82)');
  scg.addColorStop(0.55, 'rgba(42,32,24,0.48)');
  scg.addColorStop(0.82, 'rgba(62,48,36,0.18)');
  scg.addColorStop(1, 'rgba(40,30,22,0)');
  sc.fillStyle = scg;
  sc.fillRect(0, 0, 256, 256);
  // Radial soot blast rays & scorching plumes
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + (scRand() - 0.5) * 0.22;
    const len = 56 + scRand() * 68;
    const rg = sc.createLinearGradient(128, 128, 128 + Math.cos(a) * len, 128 + Math.sin(a) * len);
    rg.addColorStop(0, `rgba(10,8,6,${0.62 + scRand() * 0.3})`);
    rg.addColorStop(0.65, `rgba(28,22,16,${0.25 + scRand() * 0.2})`);
    rg.addColorStop(1, 'rgba(28,22,16,0)');
    sc.strokeStyle = rg;
    sc.lineWidth = 4 + scRand() * 9;
    sc.beginPath();
    sc.moveTo(128 + Math.cos(a) * 14, 128 + Math.sin(a) * 14);
    sc.lineTo(128 + Math.cos(a) * len, 128 + Math.sin(a) * len);
    sc.stroke();
  }
  // Fractured dark ash core & radiating floor cracks
  for (let i = 0; i < 10; i++) {
    let a = (i / 10) * Math.PI * 2 + (scRand() - 0.5) * 0.3;
    let cx = 128 + Math.cos(a) * 18;
    let cy = 128 + Math.sin(a) * 18;
    sc.strokeStyle = 'rgba(8,6,5,0.72)';
    sc.lineWidth = 1.6 + scRand() * 1.4;
    sc.beginPath();
    sc.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      a += (scRand() - 0.5) * 0.45;
      cx += Math.cos(a) * (14 + scRand() * 18);
      cy += Math.sin(a) * (14 + scRand() * 18);
      sc.lineTo(cx, cy);
    }
    sc.stroke();
  }
  // Subtle warm charred ash edge tint inside crater
  const ash = sc.createRadialGradient(128, 128, 4, 128, 128, 36);
  ash.addColorStop(0, 'rgba(42,20,10,0.42)');
  ash.addColorStop(1, 'rgba(12,10,8,0)');
  sc.fillStyle = ash;
  sc.beginPath();
  sc.arc(128, 128, 36, 0, Math.PI * 2);
  sc.fill();
  const scorchMark = new THREE.CanvasTexture(scC);
  scorchMark.colorSpace = THREE.SRGBColorSpace;
  all.push(scorchMark);

  // --- Warm glowing ember sprite for cooling gunfire/explosion burns ---
  const [emC, em] = makeCanvas(64);
  const emg = em.createRadialGradient(32, 32, 2, 32, 32, 30);
  emg.addColorStop(0, 'rgba(255,244,196,0.98)');
  emg.addColorStop(0.28, 'rgba(255,146,42,0.92)');
  emg.addColorStop(0.62, 'rgba(196,52,12,0.42)');
  emg.addColorStop(1, 'rgba(120,18,4,0)');
  em.fillStyle = emg;
  em.fillRect(0, 0, 64, 64);
  const emberGlow = new THREE.CanvasTexture(emC);
  emberGlow.colorSpace = THREE.SRGBColorSpace;
  all.push(emberGlow);

  // --- Soft smoke puff ---
  const [smC, sm] = makeCanvas(128);
  const smg = sm.createRadialGradient(64, 64, 8, 64, 64, 58);
  smg.addColorStop(0, 'rgba(72,72,70,0.72)');
  smg.addColorStop(0.55, 'rgba(54,54,52,0.32)');
  smg.addColorStop(1, 'rgba(40,40,40,0)');
  sm.fillStyle = smg;
  sm.fillRect(0, 0, 128, 128);
  const smokePuff = new THREE.CanvasTexture(smC);
  smokePuff.colorSpace = THREE.SRGBColorSpace;
  all.push(smokePuff);

  // --- Distant city skyline window facade ---
  const [cwC, cw] = makeCanvas(256);
  cw.fillStyle = '#536273';
  cw.fillRect(0, 0, 256, 256);
  const cwRand = seededRand(88);
  for (let y = 16; y < 248; y += 22) {
    for (let x = 14; x < 244; x += 26) {
      cw.fillStyle = cwRand() > 0.72 ? 'rgba(225,235,245,0.45)' : 'rgba(30,40,52,0.48)';
      cw.fillRect(x, y, 16, 12);
    }
  }
  const cityWindow = finalizeColor(cwC, 2, 3);

  all.push(skyDay, skyDesert, skyNight);

  return {
    concrete,
    asphalt,
    crateWood,
    containerRed,
    containerBlue,
    containerOlive,
    hazard,
    sandstone,
    sandGround,
    steelFloor,
    brickDark,
    sandbag,
    skyDay,
    skyDesert,
    skyNight,
    contactShadow,
    bulletHole,
    bulletHoleMetal,
    bulletHoleWood,
    scorchMark,
    emberGlow,
    smokePuff,
    cityWindow,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
