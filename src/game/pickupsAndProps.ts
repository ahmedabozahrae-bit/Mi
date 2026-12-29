import * as THREE from 'three';
import type { PickupType } from './types';
import type { VerticalSlicePbrLibrary } from './pbrTextures';

export interface SupplyPickupRig {
  root: THREE.Group;
  spinner: THREE.Group;
  ring: THREE.Mesh;
}

function makeRadarScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#04120c';
  ctx.fillRect(0, 0, 256, 160);

  // Scanlines & grid
  ctx.strokeStyle = 'rgba(34,197,94,0.22)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 256; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 160);
    ctx.stroke();
  }
  for (let y = 0; y < 160; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Radar circle
  const cx = 84;
  const cy = 80;
  ctx.strokeStyle = 'rgba(52,211,153,0.75)';
  ctx.lineWidth = 1.6;
  [20, 42, 62].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.moveTo(cx - 64, cy);
  ctx.lineTo(cx + 64, cy);
  ctx.moveTo(cx, cy - 64);
  ctx.lineTo(cx, cy + 64);
  ctx.stroke();

  // Sweep wedge
  const sg = ctx.createLinearGradient(cx, cy, cx + 52, cy - 38);
  sg.addColorStop(0, 'rgba(52,211,153,0.55)');
  sg.addColorStop(1, 'rgba(52,211,153,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 62, -0.8, -0.15);
  ctx.closePath();
  ctx.fill();

  // Contact blips
  ctx.fillStyle = '#ef4444';
  [[cx + 28, cy - 22], [cx - 30, cy + 16], [cx + 12, cy + 36]].forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Telemetry text panel
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('SATLINK: ACTIVE', 156, 30);
  ctx.fillStyle = '#86efac';
  ctx.font = '11px monospace';
  ctx.fillText('FREQ: 418.2 MHz', 156, 52);
  ctx.fillText('PWR : 94% NOM', 156, 72);
  ctx.fillText('RAD : CLEAR', 156, 92);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('SEC : ALERT-02', 156, 114);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(156, 126, 78, 8);
  ctx.fillStyle = '#052e16';
  ctx.fillRect(216, 126, 18, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedRadarTex: THREE.CanvasTexture | null = null;

export function createSupplyPickupModel(type: PickupType): SupplyPickupRig {
  const root = new THREE.Group();
  const spinner = new THREE.Group();
  spinner.position.y = 0.56;
  root.add(spinner);

  const accentHex =
    type === 'medkit' ? 0x22c55e : type === 'armor' ? 0x38bdf8 : 0xf59e0b;

  const ringMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  root.add(ring);

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x252b32,
    roughness: 0.4,
    metalness: 0.76,
  });

  if (type === 'medkit') {
    const caseMat = new THREE.MeshStandardMaterial({
      color: 0xeef3f7,
      roughness: 0.34,
      metalness: 0.14,
    });
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.32,
      metalness: 0.08,
      emissive: 0x550808,
      emissiveIntensity: 0.45,
    });

    spinner.add(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.24), caseMat));
    spinner.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.26), metalMat));
    // Corner latches
    [-0.18, 0.18].forEach((lx) => {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.27), metalMat);
      latch.position.set(lx, 0.11, 0);
      spinner.add(latch);
    });
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.05), metalMat);
    handle.position.y = 0.2;
    spinner.add(handle);
    spinner.add(
      new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.065, 0.255), crossMat),
      new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.2, 0.255), crossMat),
    );
  } else if (type === 'armor') {
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x1e2d3d,
      roughness: 0.46,
      metalness: 0.44,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.28,
      metalness: 0.22,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.6,
    });

    spinner.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.16), plateMat));
    [-0.15, 0.15].forEach((sx) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.18), metalMat);
      strap.position.set(sx, 0.24, 0);
      spinner.add(strap);
    });
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.2), metalMat);
    pouch.position.set(0, -0.07, 0);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.18), trimMat);
    badge.position.set(0, 0.1, 0);
    spinner.add(pouch, badge);
  } else {
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0x3d4a2d,
      roughness: 0.62,
      metalness: 0.24,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.22,
      metalness: 0.9,
      emissive: 0x6b3f04,
      emissiveIntensity: 0.35,
    });

    spinner.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.34), crateMat));
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.07, 0.37), metalMat);
    lid.position.y = 0.16;
    spinner.add(lid);
    for (let i = -2; i <= 2; i++) {
      const round = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.16, 8), brassMat);
      round.position.set(i * 0.065, 0.04, 0.185);
      spinner.add(round);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 8), metalMat);
      tip.position.set(i * 0.065, 0.15, 0.185);
      spinner.add(tip);
    }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.045, 0.35), brassMat);
    stripe.position.y = -0.09;
    spinner.add(stripe);
  }

  return { root, spinner, ring };
}

/**
 * High-detail armored tactical MRAP / patrol vehicle with roll-cage, rear spare wheel,
 * suspension shocks, jerry cans, tow hooks, fender flares, antenna whip, and PBR armor finish.
 */
export function createTacticalBuggyModel(
  isSoftwareGl: boolean,
  vsPbr?: VerticalSlicePbrLibrary,
): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = vsPbr
    ? new THREE.MeshStandardMaterial({
        color: 0x6c6650,
        map: vsPbr.olivePolymer.map,
        normalMap: vsPbr.olivePolymer.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: vsPbr.olivePolymer.roughnessMap,
        roughness: 0.72,
        metalness: 0.32,
      })
    : new THREE.MeshStandardMaterial({ color: 0x524e3c, roughness: 0.64, metalness: 0.34 });

  const armorMat = vsPbr
    ? new THREE.MeshStandardMaterial({
        color: 0x30363e,
        map: vsPbr.parkerizedSteel.map,
        normalMap: vsPbr.parkerizedSteel.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: vsPbr.parkerizedSteel.roughnessMap,
        roughness: 0.48,
        metalness: 0.78,
      })
    : new THREE.MeshStandardMaterial({ color: 0x2a2f34, roughness: 0.46, metalness: 0.76 });

  const steelMat = vsPbr
    ? new THREE.MeshStandardMaterial({
        color: 0x606870,
        map: vsPbr.bluedSteel.map,
        roughness: 0.28,
        metalness: 0.9,
      })
    : new THREE.MeshStandardMaterial({ color: 0x606870, roughness: 0.28, metalness: 0.9 });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x17181a,
    roughness: 0.92,
    metalness: 0.04,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x182b38,
    roughness: 0.08,
    metalness: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const headGlow = new THREE.MeshBasicMaterial({ color: 0xfff3c8 });
  const tailGlow = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.3 });
  const canMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.55, metalness: 0.35 });

  // Lower armored V-hull chassis & side running boards
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.58, 3.88), armorMat);
  chassis.position.set(0, 0.68, 0);
  g.add(chassis);
  [-1.08, 1.08].forEach((sx) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 1.85), armorMat);
    step.position.set(sx, 0.44, 0.0);
    g.add(step);
  });

  // Main crew cabin + armored sloped roof + luggage rack
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.74, 2.02), bodyMat);
  cabin.position.set(0, 1.32, 0.05);
  g.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 1.96), armorMat);
  roof.position.set(0, 1.72, 0.05);
  g.add(roof);
  // Roof rail rack bars
  [-0.86, 0.86].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.68, 8), armorMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(rx, 1.82, 0.05);
    g.add(rail);
  });

  // Sloped engine hood with raised louvered vent & bullbar with tow shackles
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.44, 1.28), bodyMat);
  hood.position.set(0, 1.08, -1.34);
  hood.rotation.x = 0.14;
  g.add(hood);
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.48), armorMat);
  vent.position.set(0, 1.31, -1.32);
  vent.rotation.x = 0.14;
  g.add(vent);
  // Heavy angled front bullbar & winch drum
  const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.34, 0.24), armorMat);
  bullbar.position.set(0, 0.76, -2.02);
  g.add(bullbar);
  const barTop = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.72, 8), steelMat);
  barTop.rotation.z = Math.PI / 2;
  barTop.position.set(0, 1.02, -2.08);
  g.add(barTop);
  [-0.58, 0.58].forEach((tx) => {
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 10), steelMat);
    hook.position.set(tx, 0.68, -2.14);
    g.add(hook);
  });

  // Rear cargo bed + jerry cans + side rollbar struts
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.44, 0.96), bodyMat);
  bed.position.set(0, 1.14, 1.48);
  g.add(bed);
  [-0.55, -0.25].forEach((cx) => {
    const can = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.32), canMat);
    can.position.set(cx, 1.48, 1.62);
    g.add(can);
  });
  // Exhaust stack pipe rising behind cabin
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.15, 8), steelMat);
  exhaust.position.set(0.98, 1.46, 1.02);
  g.add(exhaust);

  // Armored sloped split windshield with steel center mullion + side windows + wing mirrors
  const windFrame = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.46, 0.14), armorMat);
  windFrame.position.set(0, 1.44, -0.84);
  windFrame.rotation.x = -0.32;
  g.add(windFrame);
  [-0.41, 0.41].forEach((wx) => {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.08), glassMat);
    pane.position.set(wx, 1.44, -0.89);
    pane.rotation.x = -0.32;
    g.add(pane);
  });
  [-0.98, 0.98].forEach((sx) => {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.72), glassMat);
    sideGlass.position.set(sx, 1.44, -0.2);
    g.add(sideGlass);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.06), armorMat);
    mirror.position.set(sx + (sx > 0 ? 0.16 : -0.16), 1.38, -0.68);
    g.add(mirror);
  });

  // Heavy whip comms antenna flexing rearward
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 1.9, 6), steelMat);
  antenna.position.set(-0.88, 2.55, 1.72);
  antenna.rotation.x = -0.12;
  g.add(antenna);

  // Armored roof gun turret ring + ballistic shield + .50 cal HMG + ammo box
  const turretRing = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.14, 16), armorMat);
  turretRing.position.set(0, 1.81, 0.12);
  g.add(turretRing);
  const turretShield = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.08), armorMat);
  turretShield.position.set(0, 2.04, -0.24);
  g.add(turretShield);
  const gunReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.17, 0.62), armorMat);
  gunReceiver.position.set(0, 2.04, -0.05);
  g.add(gunReceiver);
  const ammoCan = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.24), bodyMat);
  ammoCan.position.set(-0.15, 1.99, -0.06);
  g.add(ammoCan);
  const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 1.05, 10), steelMat);
  gunBarrel.rotation.x = Math.PI / 2;
  gunBarrel.position.set(0, 2.06, -0.82);
  g.add(gunBarrel);

  // Headlights, amber markers & taillights
  [-0.68, 0.68].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), headGlow);
    hl.position.set(hx, 0.94, -1.98);
    g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.08), tailGlow);
    tl.position.set(hx, 0.94, 1.98);
    g.add(tl);
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.08), amberMat);
    marker.position.set(hx * 1.32, 1.18, -1.85);
    g.add(marker);
  });

  // Heavy off-road wheels with beadlock steel rims, tread ribs & hub bolts + spare wheel mounted on rear!
  const wheelGeo = new THREE.CylinderGeometry(0.47, 0.47, 0.36, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.38, 14);
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.41, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const wheelCoords: [number, number][] = [
    [-1.02, -1.26],
    [1.02, -1.26],
    [-1.02, 1.26],
    [1.02, 1.26],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.position.set(wx, 0.47, wz);
    g.add(tire);
    const rim = new THREE.Mesh(rimGeo, bodyMat);
    rim.position.set(wx, 0.47, wz);
    g.add(rim);
    const hub = new THREE.Mesh(hubGeo, steelMat);
    hub.position.set(wx, 0.47, wz);
    g.add(hub);
    // Fender flare over wheel arch
    const flare = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 1.05), armorMat);
    flare.position.set(wx > 0 ? 1.04 : -1.04, 1.02, wz);
    g.add(flare);
    // Suspension spring strut
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8), steelMat);
    strut.position.set(wx * 0.78, 0.65, wz);
    g.add(strut);
  });
  // Rear-mounted spare tire
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16), tireMat);
  spare.rotation.x = Math.PI / 2;
  spare.position.set(0.32, 1.18, 2.02);
  g.add(spare);
  const spareRim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12), armorMat);
  spareRim.rotation.x = Math.PI / 2;
  spareRim.position.set(0.32, 1.18, 2.02);
  g.add(spareRim);

  g.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = !isSoftwareGl;
      obj.receiveShadow = true;
      obj.userData.surface = 'metal';
    }
  });
  return g;
}

/**
 * Detailed military field generator & tactical sat-comms terminal with crisp animated-free radar screen.
 */
export function createCommsTerminalModel(
  isSoftwareGl: boolean,
  vsPbr?: VerticalSlicePbrLibrary,
): THREE.Group {
  const g = new THREE.Group();
  if (!cachedRadarTex) {
    cachedRadarTex = makeRadarScreenTexture();
  }

  const frameMat = vsPbr
    ? new THREE.MeshStandardMaterial({
        color: 0x3b434b,
        map: vsPbr.parkerizedSteel.map,
        normalMap: vsPbr.parkerizedSteel.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.44,
        metalness: 0.78,
      })
    : new THREE.MeshStandardMaterial({ color: 0x363e45, roughness: 0.46, metalness: 0.72 });

  const oliveMat = vsPbr
    ? new THREE.MeshStandardMaterial({
        color: 0x525d42,
        map: vsPbr.olivePolymer.map,
        roughnessMap: vsPbr.olivePolymer.roughnessMap,
        roughness: 0.7,
        metalness: 0.26,
      })
    : new THREE.MeshStandardMaterial({ color: 0x454f39, roughness: 0.68, metalness: 0.24 });

  const screenMat = new THREE.MeshBasicMaterial({ map: cachedRadarTex });
  const beaconGlow = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.85, metalness: 0.1 });

  // Steel skid base + rubber isolation mounts
  const skid = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 1.3), frameMat);
  skid.position.set(0, 0.07, 0);
  g.add(skid);

  // Generator cabinet with cooling louvers & tubular roll-frame corners
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.94, 1.16), oliveMat);
  base.position.set(0, 0.52, 0);
  g.add(base);
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 1.2), frameMat);
    fin.position.set(i * 0.24, 0.54, 0);
    g.add(fin);
  }
  // Tubular protective crash frame posts
  [-0.78, 0.78].forEach((px) => {
    [-0.6, 0.6].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.04, 8), frameMat);
      post.position.set(px, 0.54, pz);
      g.add(post);
    });
  });

  // Coiled power cable on side hook
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 6, 14), cableMat);
  coil.rotation.y = Math.PI / 2;
  coil.position.set(0.79, 0.62, 0.08);
  g.add(coil);

  // Ruggedized Pelican-style Tactical Display Console with real Radar UI texture
  const consoleBezel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.12), frameMat);
  consoleBezel.position.set(0, 1.12, 0.34);
  consoleBezel.rotation.x = -0.34;
  g.add(consoleBezel);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.42), screenMat);
  screen.position.set(0, 1.14, 0.405);
  screen.rotation.x = -0.34;
  g.add(screen);

  // Folding mast + realistic concave parabolic sat-dish + feedhorn
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 1.65, 10), frameMat);
  mast.position.set(-0.48, 1.72, -0.25);
  g.add(mast);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.14, 0.18, 16), frameMat);
  dish.rotation.x = Math.PI * 0.32;
  dish.position.set(-0.48, 2.52, -0.16);
  g.add(dish);
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.018, 0.34, 8), frameMat);
  horn.rotation.x = -Math.PI * 0.18;
  horn.position.set(-0.48, 2.66, 0.02);
  g.add(horn);

  // Amber safety beacon dome
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.08, 10), frameMat);
  beaconBase.position.set(0.58, 1.01, -0.38);
  const amberLight = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), beaconGlow);
  amberLight.position.set(0.58, 1.07, -0.38);
  g.add(beaconBase, amberLight);

  g.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = !isSoftwareGl;
      obj.receiveShadow = true;
      obj.userData.surface = 'metal';
    }
  });
  return g;
}
