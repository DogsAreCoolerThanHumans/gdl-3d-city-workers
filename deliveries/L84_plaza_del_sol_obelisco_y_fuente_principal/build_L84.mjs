#!/usr/bin/env node
/**
 * Wave-5 Landmark Shard Builder: L84
 * Plaza del Sol Obelisco y Fuente Principal (Zapopan / Guadalajara)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  clamp,
  hexToLinear,
  shadeColor,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "L84";
const BUILDER_NAME = "build_L84.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Adolfo Lopez Mateos Sur";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : raw.shards ?? raw.items ?? raw.queue ?? [];
  const entry = items.find((s) => s && s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

/**
 * Add a circular or radial flat ring/wedge sector at constant height Y with outward +Y normal.
 */
function addAnnularSector(pool, cx, y, cz, rIn, rOut, a0, a1, segs, rgba, opts = {}) {
  const n = Math.max(2, segs);
  const mb = pool.get((n + 1) * 2);
  const uvScale = opts.uvScale ?? 0.25;
  const aoF = opts.ao ?? 1.0;
  const col = shadeColor(rgba, aoF);
  const flip = Boolean(opts.flip);
  const ny = flip ? -1 : 1;

  const baseIdx = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const xi = cx + rIn * ca;
    const zi = cz + rIn * sa;
    const xo = cx + rOut * ca;
    const zo = cz + rOut * sa;
    mb.addVertex(xi, y, zi, 0, ny, 0, xi * uvScale, zi * uvScale, col);
    mb.addVertex(xo, y, zo, 0, ny, 0, xo * uvScale, zo * uvScale, col);
  }
  for (let i = 0; i < n; i++) {
    const i0 = baseIdx + i * 2;
    const i1 = i0 + 1;
    const i2 = i0 + 3;
    const i3 = i0 + 2;
    if (flip) {
      mb.addQuad(i0, i1, i2, i3);
    } else {
      mb.addQuad(i0, i3, i2, i1);
    }
  }
}

/**
 * Add a curved solid wall/step ring arc from rIn..rOut and y0..y1 between angles a0..a1.
 */
function addCurvedBand(pool, cx, y0, y1, cz, rIn, rOut, a0, a1, segs, rgba, opts = {}) {
  const n = Math.max(2, segs);
  const mb = pool.get((n + 1) * 8);
  const uvScale = opts.uvScale ?? 0.35;
  const topCol = shadeColor(rgba, 1.04);
  const botCol = shadeColor(rgba, 0.72);
  const outCol = shadeColor(rgba, 0.94);
  const inCol = shadeColor(rgba, 0.84);

  const pushStrip = (fnA, fnB, fnN, col) => {
    const base = mb.vertexCount;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = a0 + (a1 - a0) * t;
      const pA = fnA(a);
      const pB = fnB(a);
      const nVec = fnN(a);
      mb.addVertex(pA[0], pA[1], pA[2], nVec[0], nVec[1], nVec[2], t * n * uvScale, pA[1] * uvScale, col);
      mb.addVertex(pB[0], pB[1], pB[2], nVec[0], nVec[1], nVec[2], t * n * uvScale, pB[1] * uvScale, col);
    }
    for (let i = 0; i < n; i++) {
      const i0 = base + i * 2;
      mb.addQuad(i0, i0 + 1, i0 + 3, i0 + 2);
    }
  };

  // Outer cylindrical face (+r)
  pushStrip(
    (a) => [cx + rOut * Math.cos(a), y0, cz + rOut * Math.sin(a)],
    (a) => [cx + rOut * Math.cos(a), y1, cz + rOut * Math.sin(a)],
    (a) => [Math.cos(a), 0, Math.sin(a)],
    outCol
  );
  // Inner cylindrical face (-r)
  pushStrip(
    (a) => [cx + rIn * Math.cos(a), y1, cz + rIn * Math.sin(a)],
    (a) => [cx + rIn * Math.cos(a), y0, cz + rIn * Math.sin(a)],
    (a) => [-Math.cos(a), 0, -Math.sin(a)],
    inCol
  );
  // Top cap (+Y)
  pushStrip(
    (a) => [cx + rOut * Math.cos(a), y1, cz + rOut * Math.sin(a)],
    (a) => [cx + rIn * Math.cos(a), y1, cz + rIn * Math.sin(a)],
    () => [0, 1, 0],
    topCol
  );
  // Bottom cap (-Y) if requested
  if (opts.capBottom !== false) {
    pushStrip(
      (a) => [cx + rIn * Math.cos(a), y0, cz + rIn * Math.sin(a)],
      (a) => [cx + rOut * Math.cos(a), y0, cz + rOut * Math.sin(a)],
      () => [0, -1, 0],
      botCol
    );
  }

  // End caps when partial arc
  if (Math.abs(a1 - a0) < TAU - 1e-4) {
    const capEnd = (ang, flip) => {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const p0 = [cx + rIn * ca, y0, cz + rIn * sa];
      const p1 = [cx + rOut * ca, y0, cz + rOut * sa];
      const p2 = [cx + rOut * ca, y1, cz + rOut * sa];
      const p3 = [cx + rIn * ca, y1, cz + rIn * sa];
      if (flip) {
        mb.addFlatQuad(p0, p3, p2, p1, rgba, opts);
      } else {
        mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
      }
    };
    capEnd(a0, false);
    capEnd(a1, true);
  }
}

/**
 * Add a tapered rectangular/octagonal fluted shaft section along Y.
 */
function addTaperedPrism(pool, cx, y0, y1, cz, rBotX, rBotZ, rTopX, rTopZ, sides, rgba, opts = {}) {
  const n = Math.max(4, sides);
  const mb = pool.get(n * 8 + 16);
  const phase = opts.phase ?? Math.PI / n;
  const bevel = Boolean(opts.chamfer);
  const ptsBot = [];
  const ptsTop = [];

  for (let i = 0; i < n; i++) {
    const a = phase + (TAU * i) / n;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ptsBot.push([cx + rBotX * ca, y0, cz + rBotZ * sa]);
    ptsTop.push([cx + rTopX * ca, y1, cz + rTopZ * sa]);
  }

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const fCol = bevel && i % 2 === 1 ? shadeColor(rgba, 0.88) : rgba;
    mb.addFlatQuad(ptsBot[i], ptsBot[j], ptsTop[j], ptsTop[i], fCol, opts);
  }
  if (opts.capTop !== false) {
    const cTop = [cx, y1, cz];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      mb.addFlatQuad(cTop, ptsTop[i], ptsTop[j], ptsTop[j], shadeColor(rgba, 1.04), opts);
    }
  }
  if (opts.capBottom) {
    const cBot = [cx, y0, cz];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      mb.addFlatQuad(cBot, ptsBot[j], ptsBot[i], ptsBot[i], shadeColor(rgba, 0.72), opts);
    }
  }
}

/**
 * Add a sculpted pedestrian lamp post with flared plinth, fluted pole, scrolled arms, and amber globe.
 */
function addPlazaLamp(poolMetal, poolAmber, x, y0, z, height = 4.6, colMetal, colAmber) {
  const m = poolMetal.get(900);
  // Base plinth
  m.addCylinder(x, y0, z, 0.24, 0.20, 0.18, 12, shadeColor(colMetal, 0.90), { groundY: 0 });
  m.addCylinder(x, y0 + 0.18, z, 0.18, 0.11, 0.65, 12, colMetal, { groundY: 0 });
  m.addRing(x, y0 + 0.80, z, 0.08, 0.15, 0.08, 12, shadeColor(colMetal, 1.08), { groundY: 0 });
  // Tapered shaft
  m.addCylinder(x, y0 + 0.88, z, 0.095, 0.055, height - 1.38, 10, colMetal, { groundY: 0 });
  // Decorative collar & dual arms
  const armY = y0 + height - 0.60;
  m.addRing(x, armY, z, 0.045, 0.10, 0.07, 10, shadeColor(colMetal, 1.12), { groundY: 0 });
  m.addTube(
    [
      [x - 0.42, armY + 0.28, z],
      [x - 0.28, armY + 0.06, z],
      [x, armY + 0.02, z],
      [x + 0.28, armY + 0.06, z],
      [x + 0.42, armY + 0.28, z],
    ],
    0.026,
    6,
    colMetal,
    { groundY: 0 }
  );
  // Finial spike
  m.addCylinder(x, armY + 0.06, z, 0.04, 0.008, 0.36, 8, shadeColor(colMetal, 1.15), { groundY: 0 });

  // Warm amber globes (Zero-Blue)
  const g = poolAmber.get(400);
  for (const dx of [-0.42, 0.42]) {
    const gx = x + dx;
    const gy = armY + 0.46;
    m.addCylinder(gx, armY + 0.26, z, 0.07, 0.11, 0.07, 10, colMetal, { groundY: 0 });
    g.addSphere(gx, gy, z, 0.15, 0.17, 0.15, 8, 12, colAmber, { groundY: 0, aoStrength: 0.08 });
    m.addCylinder(gx, gy + 0.15, z, 0.10, 0.02, 0.06, 10, shadeColor(colMetal, 0.85), { groundY: 0 });
  }
}

/**
 * Add a modern Guadalajara slatted wood + cast-bronze bench facing toward a center point.
 */
function addPlazaBench(poolWood, poolMetal, x, y0, z, yaw, len = 2.6, colWood, colMetal) {
  const m = poolMetal.get(320);
  const w = poolWood.get(320);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * cy + lz * sy, y0 + ly, z - lx * sy + lz * cy];

  // Sculpted cast-bronze leg frames
  for (const lx of [-len * 0.40, 0, len * 0.40]) {
    const legF = xf(lx, 0.22, 0.20);
    const legB = xf(lx, 0.22, -0.20);
    const seatBar = xf(lx, 0.44, 0);
    m.addBox(legF[0], legF[1], legF[2], 0.07, 0.44, 0.08, colMetal, { yaw, groundY: 0 });
    m.addBox(legB[0], legB[1], legB[2], 0.07, 0.44, 0.08, colMetal, { yaw, groundY: 0 });
    m.addBox(seatBar[0], seatBar[1], seatBar[2], 0.08, 0.05, 0.50, colMetal, { yaw, groundY: 0 });
    const backPost = xf(lx, 0.64, -0.24);
    m.addBox(backPost[0], backPost[1], backPost[2], 0.06, 0.42, 0.06, colMetal, { yaw, groundY: 0 });
  }
  // Armrests
  for (const lx of [-len * 0.44, len * 0.44]) {
    const ap = xf(lx, 0.61, 0.0);
    m.addBox(ap[0], ap[1], ap[2], 0.06, 0.04, 0.48, shadeColor(colMetal, 1.08), { yaw, groundY: 0 });
  }
  // Parota timber seat slats
  for (let i = 0; i < 4; i++) {
    const lz = -0.15 + i * 0.11;
    const p = xf(0, 0.48, lz);
    w.addBox(p[0], p[1], p[2], len, 0.045, 0.085, shadeColor(colWood, 0.94 + i * 0.03), { yaw, groundY: 0 });
  }
  // Backrest slats
  for (let i = 0; i < 3; i++) {
    const ly = 0.62 + i * 0.105;
    const p = xf(0, ly, -0.22);
    w.addBox(p[0], p[1], p[2], len, 0.075, 0.042, shadeColor(colWood, 0.96 + i * 0.025), { yaw, groundY: 0 });
  }
}

/**
 * Add a turned basalt/bronze plaza bollard with warm amber collar ring.
 */
function addBollard(poolMetal, poolAmber, x, y0, z, colMetal, colAmber) {
  const m = poolMetal.get(220);
  const a = poolAmber.get(120);
  m.addCylinder(x, y0, z, 0.14, 0.125, 0.14, 12, shadeColor(colMetal, 0.85), { groundY: 0 });
  m.addCylinder(x, y0 + 0.14, z, 0.115, 0.10, 0.56, 12, colMetal, { groundY: 0 });
  a.addCylinder(x, y0 + 0.70, z, 0.102, 0.102, 0.09, 12, colAmber, { groundY: 0, aoStrength: 0.05 });
  m.addCylinder(x, y0 + 0.79, z, 0.112, 0.075, 0.10, 12, shadeColor(colMetal, 1.05), { groundY: 0 });
}

/**
 * Add a water jet parabolic arc tube inside the fountain basin.
 */
function addWaterJetArc(poolWater, cx, cz, rStart, yStart, rEnd, yEnd, apexY, ang, segs, rgba) {
  const pts = [];
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const r = rStart + (rEnd - rStart) * t;
    const y = (1 - t) * (1 - t) * yStart + 2 * (1 - t) * t * apexY + t * t * yEnd;
    pts.push([cx + r * ca, y, cz + r * sa]);
  }
  const mb = poolWater.get((segs + 2) * 8);
  mb.addTube(pts, 0.036, 6, rgba, { groundY: 0, aoStrength: 0.08 });
}

/**
 * Build a fluted neoclassical/modernist column with Attic base, entasis shaft, and capital.
 */
function addSculptedColumn(poolStone, x, y0, z, height, rShaft, rgba) {
  const mb = poolStone.get(900);
  // Square plinth + torus Attic base
  mb.addBox(x, y0 + 0.12, z, rShaft * 2.75, 0.24, rShaft * 2.75, shadeColor(rgba, 0.90), { groundY: 0 });
  mb.addLathe(
    x,
    y0 + 0.24,
    z,
    [
      [rShaft * 1.25, 0.0],
      [rShaft * 1.32, 0.08],
      [rShaft * 1.15, 0.16],
      [rShaft * 1.22, 0.24],
      [rShaft * 1.04, 0.34],
    ],
    14,
    shadeColor(rgba, 0.96),
    { groundY: 0 }
  );
  // Fluted shaft with subtle entasis
  const shaftH = Math.max(0.8, height - 0.98);
  mb.addCylinder(x, y0 + 0.58, z, rShaft, rShaft * 0.88, shaftH, 16, rgba, {
    flutes: 8,
    fluteDepth: 0.075,
    entasis: rShaft * 0.055,
    rings: 3,
    groundY: 0,
  });
  // Capital necking, echinus, and square abacus
  const capY = y0 + 0.58 + shaftH;
  mb.addLathe(
    x,
    capY,
    z,
    [
      [rShaft * 0.88, 0.0],
      [rShaft * 1.02, 0.06],
      [rShaft * 0.96, 0.12],
      [rShaft * 1.28, 0.24],
      [rShaft * 1.34, 0.30],
    ],
    14,
    shadeColor(rgba, 1.04),
    { groundY: 0 }
  );
  mb.addBox(x, capY + 0.35, z, rShaft * 2.85, 0.14, rShaft * 2.85, shadeColor(rgba, 1.06), { groundY: 0 });
}

/**
 * Add a tactile yellow/amber wheelchair curb ramp strip along the +Z sidewalk edge.
 */
function addTactileRamp(poolRamp, cx, cz, width, depth, yLow, yHigh, col) {
  const mb = poolRamp.get(160);
  // Sloped ramp slab
  const hw = width * 0.5;
  const hd = depth * 0.5;
  mb.addFlatQuad(
    [cx - hw, yLow, cz + hd],
    [cx + hw, yLow, cz + hd],
    [cx + hw, yHigh, cz - hd],
    [cx - hw, yHigh, cz - hd],
    col,
    { groundY: 0 }
  );
  // Side cheeks
  mb.addFlatQuad(
    [cx + hw, yLow, cz + hd],
    [cx + hw, yLow, cz - hd],
    [cx + hw, yHigh, cz - hd],
    [cx + hw, yHigh, cz - hd],
    shadeColor(col, 0.85),
    { groundY: 0 }
  );
  mb.addFlatQuad(
    [cx - hw, yLow, cz - hd],
    [cx - hw, yLow, cz + hd],
    [cx - hw, yHigh, cz - hd],
    [cx - hw, yHigh, cz - hd],
    shadeColor(col, 0.85),
    { groundY: 0 }
  );
  // Subtle tactile warning dot ribs
  const cols = 6;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    const t = 0.25 + r * 0.4;
    const pz = cz + hd - depth * t;
    const py = yLow + (yHigh - yLow) * t + 0.012;
    for (let c = 0; c < cols; c++) {
      const px = cx - hw + ((c + 0.5) / cols) * width;
      mb.addBox(px, py, pz, 0.14, 0.02, 0.14, shadeColor(col, 1.12), { groundY: 0 });
    }
  }
}

/**
 * Add a recessed window bay with outer stone surround, bronze frame, mullions, and warm amber glazing.
 */
function addRecessedWindow(poolFrame, poolGlass, x, y0, z, w, h, depth, yaw, colFrame, colGlass) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * cy + lz * sy, y0 + ly, z - lx * sy + lz * cy];

  const f = poolFrame.get(280);
  const g = poolGlass.get(64);
  const barT = 0.085;

  // Frame perimeter
  const topP = xf(0, h - barT * 0.5, 0);
  const botP = xf(0, barT * 0.5, 0);
  const lftP = xf(-w * 0.5 + barT * 0.5, h * 0.5, 0);
  const rgtP = xf(w * 0.5 - barT * 0.5, h * 0.5, 0);
  f.addBox(topP[0], topP[1], topP[2], w, barT, depth, colFrame, { yaw, groundY: 0 });
  f.addBox(botP[0], botP[1], botP[2], w + 0.16, barT * 1.35, depth + 0.14, shadeColor(colFrame, 1.06), { yaw, groundY: 0 });
  f.addBox(lftP[0], lftP[1], lftP[2], barT, h, depth, colFrame, { yaw, groundY: 0 });
  f.addBox(rgtP[0], rgtP[1], rgtP[2], barT, h, depth, colFrame, { yaw, groundY: 0 });

  // Vertical mullions & horizontal transom
  const transP = xf(0, h * 0.68, 0.02);
  f.addBox(transP[0], transP[1], transP[2], w - barT * 2, 0.06, depth * 0.65, colFrame, { yaw, groundY: 0 });
  for (const frac of [-0.18, 0.18]) {
    const mp = xf(w * frac, h * 0.5, 0.02);
    f.addBox(mp[0], mp[1], mp[2], 0.055, h - barT * 2, depth * 0.62, colFrame, { yaw, groundY: 0 });
  }

  // Recessed tinted glass pane
  const gp = xf(0, h * 0.5, -depth * 0.25);
  g.addBox(gp[0], gp[1], gp[2], w - barT * 1.8, h - barT * 1.8, 0.04, colGlass, { yaw, groundY: 0, aoStrength: 0.12 });
}

function buildL84() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L84_Plaza_Del_Sol_Obelisco_Y_Fuente_Principal");

  // Strictly Zero-Blue Guadalajara / Plaza del Sol PBR Materials
  const matCantera = scene.addMaterial("Cantera_Crema_Plaza_Del_Sol", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matLimestone = scene.addMaterial("Caliza_Y_Concreto_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.80,
  });
  const matBasalt = scene.addMaterial("Basalto_Y_Asfalto_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.88,
  });
  const matOchre = scene.addMaterial("Ocre_Terracota_Sol", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.68,
  });
  const matBronze = scene.addMaterial("Bronce_Dorado_Y_Herreria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matWater = scene.addMaterial("Agua_Bronce_Olivo_Reflejante", {
    baseColorFactor: [0.92, 0.94, 0.82, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.14,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.46, 0.36, 0.24, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Follaje_Laurel_Y_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.82,
  });
  const matAmberEmit = scene.addMaterial("Acento_Ambar_Calido_OLED", {
    baseColorFactor: [1, 0.84, 0.56, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.25,
    emissiveFactor: [0.95, 0.44, 0.04],
  });

  // Palette from WORK_QUEUE.json (strictly warm, zero blue/cyan)
  const cCantera = hexToLinear("#DCD6CC");
  const cLimestone = hexToLinear("#A69B8D");
  const cBasalt = hexToLinear("#524D47");
  const cAsphalt = hexToLinear("#383430");
  const cOchre = hexToLinear("#D8914E");
  const cTerra = hexToLinear("#B86B35");
  const cParota = hexToLinear("#7A4E2D");
  const cBronze = hexToLinear("#8B693C");
  const cIron = hexToLinear("#3A352F");
  const cGold = hexToLinear("#D99B43");
  const cFoliage = hexToLinear("#2D6A4F");
  const cFoliageWarm = hexToLinear("#3E7C53");
  const cTrunk = hexToLinear("#4D3928");
  const cAmber = hexToLinear("#FF6B00");
  const cAmberGlow = hexToLinear("#FFB74D");
  const cWater = hexToLinear("#3E4A39");
  const cWaterRipple = hexToLinear("#736F52");
  const cGlass = hexToLinear("#5E4B35");

  const FOUNTAIN_Z = -1.5;
  const OBELISK_Z = -1.5;
  const PLAZA_W = 52.0;
  const PLAZA_D = 48.0;
  const HALF_W = PLAZA_W * 0.5; // 26
  const HALF_D = PLAZA_D * 0.5; // 24

  // -------------------------------------------------------------------------
  // 1) Plaza_Plinth_And_Steps (grounded Y=0.000, raised 0.16m banqueta, sunburst plaza, fountain basins)
  // -------------------------------------------------------------------------
  const grpPlaza = scene.createMeshGroup("Plaza_Plinth_And_Steps");
  const pPlazaCantera = createPrimPool(grpPlaza, matCantera, "plaza_cantera");
  const pPlazaLime = createPrimPool(grpPlaza, matLimestone, "plaza_limestone");
  const pPlazaBasalt = createPrimPool(grpPlaza, matBasalt, "plaza_basalt");
  const pPlazaOchre = createPrimPool(grpPlaza, matOchre, "plaza_ochre");
  const pPlazaWater = createPrimPool(grpPlaza, matWater, "plaza_water");
  const pPlazaAmber = createPrimPool(grpPlaza, matAmberEmit, "plaza_amber");
  const pPlazaBronze = createPrimPool(grpPlaza, matBronze, "plaza_bronze");

  // Street asphalt apron on +Z edge (Av. Adolfo Lopez Mateos Sur edge) resting cleanly at Y=0.000
  pPlazaBasalt.get(48).addBox(0, 0.03, 22.0, PLAZA_W, 0.06, 4.0, cAsphalt, { groundY: 0 });
  // Warm amber painted lane dashes on asphalt edge
  for (let i = -3; i <= 3; i++) {
    pPlazaOchre.get(24).addBox(i * 6.5, 0.064, 22.8, 2.8, 0.008, 0.16, shadeColor(cOchre, 1.05), { groundY: 0 });
  }
  // Raised continuous 0.16m concrete banqueta / sidewalk deck (Z from -24 to +20)
  pPlazaLime.get(48).addBox(0, 0.08, -2.0, PLAZA_W, 0.16, 44.0, shadeColor(cCantera, 0.92), { groundY: 0 });

  // Beveled curb stones along +Z street frontage (Z = 20.0)
  for (let i = 0; i < 26; i++) {
    const cx = -HALF_W + 1.0 + i * 2.0;
    const isRampZone = Math.abs(cx + 18.0) < 1.8 || Math.abs(cx - 18.0) < 1.8;
    if (isRampZone) continue;
    pPlazaBasalt.get(48).addBox(cx, 0.08, 20.02, 1.94, 0.16, 0.28, shadeColor(cBasalt, 1.15), { groundY: 0 });
    pPlazaCantera.get(32).addBox(cx, 0.168, 19.98, 1.94, 0.024, 0.22, shadeColor(cCantera, 1.02), { groundY: 0 });
  }
  // Side perimeter curbs (-X, +X, -Z)
  pPlazaBasalt.get(48).addBox(-HALF_W + 0.16, 0.08, -2.0, 0.32, 0.16, 44.0, cBasalt, { groundY: 0 });
  pPlazaBasalt.get(48).addBox(HALF_W - 0.16, 0.08, -2.0, 0.32, 0.16, 44.0, cBasalt, { groundY: 0 });
  pPlazaBasalt.get(48).addBox(0, 0.08, -HALF_D + 0.16, PLAZA_W, 0.16, 0.32, cBasalt, { groundY: 0 });

  // Tactile wheelchair corner ramps at SE & SW street crossings
  addTactileRamp(pPlazaOchre, -18.0, 20.0, 3.2, 1.4, 0.06, 0.162, shadeColor(cOchre, 1.08));
  addTactileRamp(pPlazaOchre, 18.0, 20.0, 3.2, 1.4, 0.06, 0.162, shadeColor(cOchre, 1.08));

  // Recessed main driveway/drop-off apron on +Z leading to entrance_main
  pPlazaCantera.get(48).addBox(0, 0.165, 19.1, 8.8, 0.015, 2.0, shadeColor(cLimestone, 1.02), { groundY: 0 });
  // Stepping walkway pavers from street apron into entrance_main portal
  for (let row = 0; row < 4; row++) {
    const pz = 18.0 - row * 1.15;
    for (let col = -2; col <= 2; col++) {
      const shade = (row + col) % 2 === 0 ? cCantera : shadeColor(cOchre, 0.92);
      pPlazaCantera.get(32).addBox(col * 1.35, 0.172, pz, 1.24, 0.025, 1.04, shade, { groundY: 0 });
    }
  }

  // Stepped circular sunburst plaza plinths centered around the fountain
  addCurvedBand(pPlazaBasalt, 0, 0.16, 0.32, FOUNTAIN_Z, 0.01, 15.2, 0, TAU, 64, shadeColor(cBasalt, 1.08), { capBottom: false });
  addCurvedBand(pPlazaCantera, 0, 0.32, 0.48, FOUNTAIN_Z, 0.01, 14.1, 0, TAU, 64, cCantera, { capBottom: false });
  addCurvedBand(pPlazaLime, 0, 0.48, 0.62, FOUNTAIN_Z, 0.01, 12.8, 0, TAU, 64, shadeColor(cLimestone, 1.04), { capBottom: false });

  // Sunburst compass mosaic paving wedges on the upper plaza terrace (Y = 0.628)
  const rayCount = 32;
  for (let i = 0; i < rayCount; i++) {
    const a0 = (TAU * i) / rayCount;
    const a1 = (TAU * (i + 1)) / rayCount;
    const pool = i % 3 === 0 ? pPlazaOchre : i % 3 === 1 ? pPlazaCantera : pPlazaBasalt;
    const col = i % 3 === 0 ? cOchre : i % 3 === 1 ? cCantera : shadeColor(cBasalt, 1.12);
    addAnnularSector(pool, 0, 0.628, FOUNTAIN_Z, 9.2, 12.6, a0 + 0.008, a1 - 0.008, 3, col, { uvScale: 0.3 });
  }
  // Concentric inlaid brass/ochre rings
  addCurvedBand(pPlazaOchre, 0, 0.62, 0.645, FOUNTAIN_Z, 12.55, 12.78, 0, TAU, 64, shadeColor(cOchre, 1.06), { capBottom: false });
  addCurvedBand(pPlazaOchre, 0, 0.62, 0.645, FOUNTAIN_Z, 9.0, 9.25, 0, TAU, 64, shadeColor(cOchre, 1.06), { capBottom: false });

  // Grand outer fountain basin wall (hollow ring, inner water at Y=1.02)
  addCurvedBand(pPlazaCantera, 0, 0.62, 1.24, FOUNTAIN_Z, 8.2, 9.0, 0, TAU, 64, cCantera);
  // Warm amber under-lip emissive LED strip ringing the fountain basin
  addCurvedBand(pPlazaAmber, 0, 1.12, 1.18, FOUNTAIN_Z, 8.12, 8.21, 0, TAU, 64, cAmber);
  // Recessed reflecting pool water surface & concentric ripple rings (Zero-Blue olive-bronze)
  addAnnularSector(pPlazaWater, 0, 1.04, FOUNTAIN_Z, 0.1, 8.22, 0, TAU, 64, cWater, { uvScale: 0.4 });
  for (let r = 0; r < 6; r++) {
    const rr = 2.9 + r * 0.86;
    addCurvedBand(pPlazaWater, 0, 1.04, 1.068 + (r % 2) * 0.012, FOUNTAIN_Z, rr, rr + 0.11, 0, TAU, 56, shadeColor(cWaterRipple, 0.96 + r * 0.03), { capBottom: false });
  }
  // Inner elevated fountain basin tier
  addCurvedBand(pPlazaLime, 0, 0.62, 1.88, FOUNTAIN_Z, 4.15, 4.72, 0, TAU, 48, shadeColor(cLimestone, 1.06));
  addAnnularSector(pPlazaWater, 0, 1.72, FOUNTAIN_Z, 0.1, 4.16, 0, TAU, 48, shadeColor(cWater, 1.10), { uvScale: 0.45 });
  addCurvedBand(pPlazaAmber, 0, 1.74, 1.80, FOUNTAIN_Z, 4.08, 4.16, 0, TAU, 48, cAmberGlow);

  // Brass water jet nozzles ringing the outer basin
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    const nx = Math.cos(a) * 7.65;
    const nz = FOUNTAIN_Z + Math.sin(a) * 7.65;
    pPlazaBronze.get(64).addCylinder(nx, 1.04, nz, 0.11, 0.06, 0.24, 10, cBronze, { groundY: 0 });
    // Graceful arcing water jet toward inner basin
    addWaterJetArc(pPlazaWater, 0, FOUNTAIN_Z, 7.65, 1.28, 3.85, 1.74, 3.45 + (i % 2) * 0.45, a, 12, shadeColor(cWaterRipple, 1.18));
  }
  // Secondary inner ring jets cascading toward obelisk base
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16 + Math.PI / 16;
    const nx = Math.cos(a) * 3.75;
    const nz = FOUNTAIN_Z + Math.sin(a) * 3.75;
    pPlazaBronze.get(64).addCylinder(nx, 1.72, nz, 0.09, 0.05, 0.22, 10, cGold, { groundY: 0 });
    addWaterJetArc(pPlazaWater, 0, FOUNTAIN_Z, 3.75, 1.94, 1.95, 2.25, 3.95 + (i % 2) * 0.35, a, 10, shadeColor(cWaterRipple, 1.22));
  }
  // Tertiary vertical plume jets hugging the obelisk plinth
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    addWaterJetArc(pPlazaWater, 0, FOUNTAIN_Z, 2.85, 1.76, 3.35, 1.74, 4.75, a, 10, shadeColor(cWaterRipple, 1.26));
  }

  // Side terrace radial stone benches plinths & planter beds (kept strictly off asphalt)
  for (const sx of [-19.5, 19.5]) {
    for (const sz of [11.5, 1.5, -9.5]) {
      pPlazaBasalt.get(48).addBox(sx, 0.28, sz, 4.6, 0.24, 4.6, shadeColor(cBasalt, 1.12), { groundY: 0 });
      pPlazaCantera.get(48).addBox(sx, 0.42, sz, 4.8, 0.08, 4.8, cCantera, { groundY: 0 });
      pPlazaLime.get(48).addBox(sx, 0.36, sz, 3.9, 0.16, 3.9, shadeColor(cTrunk, 0.72), { groundY: 0 });
    }
  }

  // -------------------------------------------------------------------------
  // 2) Primary_Architectural_Volume (Iconic Obelisk Spire + Rear Pavilion Wings)
  // -------------------------------------------------------------------------
  const grpPrimary = scene.createMeshGroup("Primary_Architectural_Volume");
  const pPrimCantera = createPrimPool(grpPrimary, matCantera, "prim_cantera");
  const pPrimLime = createPrimPool(grpPrimary, matLimestone, "prim_limestone");
  const pPrimBasalt = createPrimPool(grpPrimary, matBasalt, "prim_basalt");
  const pPrimOchre = createPrimPool(grpPrimary, matOchre, "prim_ochre");
  const pPrimBronze = createPrimPool(grpPrimary, matBronze, "prim_bronze");
  const pPrimAmber = createPrimPool(grpPrimary, matAmberEmit, "prim_amber");

  // Stepped cruciform/octagonal obelisk pedestal resting in center of fountain
  addTaperedPrism(pPrimBasalt, 0, 0.62, 1.95, OBELISK_Z, 2.55, 2.55, 2.30, 2.30, 8, cBasalt, { chamfer: true });
  addTaperedPrism(pPrimCantera, 0, 1.95, 2.65, OBELISK_Z, 2.25, 2.25, 1.92, 1.92, 8, cCantera, { chamfer: true });
  addTaperedPrism(pPrimOchre, 0, 2.65, 3.35, OBELISK_Z, 1.88, 1.88, 1.56, 1.56, 8, cOchre, { chamfer: true });

  // Four projecting cardinal buttresses on the pedestal with bronze plaque insets
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2;
    const bx = Math.sin(yaw) * 1.92;
    const bz = OBELISK_Z + Math.cos(yaw) * 1.92;
    pPrimLime.get(64).addBox(bx, 2.32, bz, 1.05, 1.92, 0.56, shadeColor(cCantera, 0.94), { yaw, groundY: 0 });
    pPrimBronze.get(48).addBox(bx + Math.sin(yaw) * 0.29, 2.48, bz + Math.cos(yaw) * 0.29, 0.72, 0.92, 0.06, cGold, { yaw, groundY: 0 });
    pPrimAmber.get(32).addBox(bx + Math.sin(yaw) * 0.30, 1.85, bz + Math.cos(yaw) * 0.30, 0.62, 0.09, 0.05, cAmber, { yaw, groundY: 0 });
  }

  // Tapered fluted obelisk shaft (Y = 3.35 to 15.80m) with horizontal stone bands
  const shaftSegs = 6;
  const shaftY0 = 3.35;
  const shaftY1 = 15.80;
  for (let s = 0; s < shaftSegs; s++) {
    const t0 = s / shaftSegs;
    const t1 = (s + 1) / shaftSegs;
    const yA = shaftY0 + (shaftY1 - shaftY0) * t0;
    const yB = shaftY0 + (shaftY1 - shaftY0) * t1;
    const rA = 1.38 - 0.56 * t0 + 0.05 * Math.sin(Math.PI * t0);
    const rB = 1.38 - 0.56 * t1 + 0.05 * Math.sin(Math.PI * t1);
    const tint = s % 2 === 0 ? cCantera : shadeColor(cCantera, 0.95);
    addTaperedPrism(pPrimCantera, 0, yA, yB, OBELISK_Z, rA, rA, rB, rB, 8, tint, { chamfer: true });
    // Horizontal bronze/ochre collar ring between shaft drums
    addTaperedPrism(pPrimOchre, 0, yB - 0.14, yB + 0.04, OBELISK_Z, rB + 0.08, rB + 0.08, rB + 0.06, rB + 0.06, 8, cBronze, { chamfer: true });
  }

  // Vertical recessed amber LED illumination fins along the 4 cardinal shaft faces
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const finPts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const fy = shaftY0 + 0.25 + (shaftY1 - shaftY0 - 0.65) * t;
      const fr = (1.38 - 0.56 * t + 0.05 * Math.sin(Math.PI * t)) * 0.94;
      finPts.push([Math.sin(a) * fr, fy, OBELISK_Z + Math.cos(a) * fr]);
    }
    pPrimAmber.get(220).addTube(finPts, 0.052, 6, cAmber, { groundY: 0, aoStrength: 0.05 });
  }

  // Sculpted Pyramidion apex (Y = 15.80 to 17.15)
  addTaperedPrism(pPrimBronze, 0, 15.80, 17.15, OBELISK_Z, 0.88, 0.88, 0.05, 0.05, 8, cGold, { chamfer: true });

  // Gilded Solar Armillary Ring & Sunburst Finial reaching Y = 18.00m
  const sunY = 17.42;
  const sunMb = pPrimBronze.get(700);
  sunMb.addSphere(0, sunY, OBELISK_Z, 0.26, 0.26, 0.26, 10, 14, cGold, { groundY: 0 });
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    const len = i % 2 === 0 ? 0.56 : 0.38;
    sunMb.addTube(
      [
        [0, sunY, OBELISK_Z],
        [Math.cos(a) * len, sunY + Math.sin(a) * len, OBELISK_Z],
      ],
      0.028,
      6,
      cGold,
      { groundY: 0 }
    );
  }
  // Vertical crowning spire needle capped at exactly Y = 18.00m
  sunMb.addCylinder(0, 17.15, OBELISK_Z, 0.06, 0.015, 0.85, 8, cGold, { groundY: 0 });
  pPrimAmber.get(160).addSphere(0, sunY, OBELISK_Z, 0.16, 0.16, 0.16, 8, 10, cAmberGlow, { groundY: 0, aoStrength: 0.05 });

  // Flanking rear modernist pavilions framing the curved fountain plaza (-Z)
  for (const side of [-1, 1]) {
    const px = side * 14.5;
    const pz = -17.5;
    const yaw = side * -0.20;
    pPrimLime.get(64).addBox(px, 3.08, pz, 12.6, 5.84, 6.2, shadeColor(cCantera, 0.94), { yaw, groundY: 0 });
    // Recessed plinth dado
    pPrimBasalt.get(48).addBox(px, 0.56, pz, 12.84, 0.80, 6.44, cBasalt, { yaw, groundY: 0 });
    // Vertical ochre accent pilasters along pavilion front
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    for (let k = -2; k <= 2; k++) {
      const lx = k * 2.85;
      const fx = px + lx * cy + 3.16 * sy;
      const fz = pz - lx * sy + 3.16 * cy;
      pPrimOchre.get(48).addBox(fx, 3.30, fz, 0.48, 5.10, 0.34, cOchre, { yaw, groundY: 0 });
    }
  }
  // Central rear backdrop wall connecting the two pavilions
  pPrimCantera.get(48).addBox(0, 3.45, -19.2, 16.8, 6.58, 4.2, cCantera, { groundY: 0 });
  pPrimBasalt.get(48).addBox(0, 0.56, -19.2, 17.0, 0.80, 4.44, cBasalt, { groundY: 0 });

  // -------------------------------------------------------------------------
  // 3) entrance_main (TRUE OPEN walkable portal on +Z facing Av. Adolfo Lopez Mateos Sur)
  // Opening: width 4.6m (X in [-2.3, +2.3]), height 4.2m (Y in [0.16, 4.36]), depth 5.6m (Z in [12.9, 18.5])
  // -------------------------------------------------------------------------
  const grpEnt = scene.createMeshGroup("entrance_main");
  const pEntCantera = createPrimPool(grpEnt, matCantera, "ent_cantera");
  const pEntBasalt = createPrimPool(grpEnt, matBasalt, "ent_basalt");
  const pEntOchre = createPrimPool(grpEnt, matOchre, "ent_ochre");
  const pEntBronze = createPrimPool(grpEnt, matBronze, "ent_bronze");
  const pEntAmber = createPrimPool(grpEnt, matAmberEmit, "ent_amber");

  const ENT_FRONT_Z = 18.5;
  const ENT_DEPTH = 5.6;
  const ENT_CENTER_Z = ENT_FRONT_Z - ENT_DEPTH * 0.5; // 15.7
  const OPEN_W = 4.6;
  const OPEN_H = 4.2;
  const PIER_W = 2.6;
  const PORTAL_Y0 = 0.16;
  const PORTAL_TOP_Y = PORTAL_Y0 + OPEN_H + 1.55; // 5.91

  // Left & Right hollow vestibule structural pier walls (STRICTLY split around X = [-2.3, +2.3]!)
  for (const side of [-1, 1]) {
    const wx = side * (OPEN_W * 0.5 + PIER_W * 0.5); // +/- 3.6
    // Main pier wall body
    pEntCantera.get(64).addBox(wx, PORTAL_Y0 + 2.875, ENT_CENTER_Z, PIER_W, 5.75, ENT_DEPTH, cCantera, { groundY: 0 });
    // Basalt plinth dado
    pEntBasalt.get(48).addBox(wx, PORTAL_Y0 + 0.42, ENT_CENTER_Z, PIER_W + 0.16, 0.84, ENT_DEPTH + 0.16, cBasalt, { groundY: 0 });
    // Sculpted bronze chamfered jamb trim right at the open doorway edge
    const jx = side * (OPEN_W * 0.5 + 0.14);
    pEntBronze.get(48).addBox(jx, PORTAL_Y0 + OPEN_H * 0.5, ENT_FRONT_Z - 0.18, 0.28, OPEN_H, 0.44, cBronze, { groundY: 0 });
    pEntBronze.get(48).addBox(jx, PORTAL_Y0 + OPEN_H * 0.5, ENT_FRONT_Z - ENT_DEPTH + 0.18, 0.28, OPEN_H, 0.44, cBronze, { groundY: 0 });
    // Warm vertical jamb light slot inside the hollow vestibule
    pEntAmber.get(32).addBox(side * (OPEN_W * 0.5 + 0.03), PORTAL_Y0 + OPEN_H * 0.52, ENT_CENTER_Z, 0.06, 3.4, 0.14, cAmberGlow, { groundY: 0 });
    // Exterior fluted pilaster on +Z front face of each pier
    addSculptedColumn(pEntCantera, side * 3.55, PORTAL_Y0, ENT_FRONT_Z + 0.15, 4.95, 0.34, shadeColor(cCantera, 1.04));
    // Sculpted ochre reveal niche inside pier front
    pEntOchre.get(48).addBox(side * 4.55, PORTAL_Y0 + 2.45, ENT_FRONT_Z + 0.06, 0.42, 3.8, 0.22, cOchre, { groundY: 0 });
  }

  // Hollow walkable interior vestibule floor slab (flush with 0.16m banqueta)
  pEntCantera.get(48).addBox(0, PORTAL_Y0 + 0.01, ENT_CENTER_Z, OPEN_W, 0.02, ENT_DEPTH, shadeColor(cCantera, 1.03), { groundY: 0 });
  // Inlaid basalt guide strips on floor leading straight through to the fountain
  pEntBasalt.get(32).addBox(-1.45, PORTAL_Y0 + 0.022, ENT_CENTER_Z, 0.22, 0.008, ENT_DEPTH, cBasalt, { groundY: 0 });
  pEntBasalt.get(32).addBox(1.45, PORTAL_Y0 + 0.022, ENT_CENTER_Z, 0.22, 0.008, ENT_DEPTH, cBasalt, { groundY: 0 });

  // Upper transom / lintel bridging across Y = 4.36..5.91 (well above 4.2m hollow doorway!)
  pEntCantera.get(48).addBox(0, PORTAL_Y0 + OPEN_H + 0.78, ENT_CENTER_Z, OPEN_W + PIER_W * 2 + 0.1, 1.56, ENT_DEPTH + 0.1, cCantera, { groundY: 0 });
  // Coffered vestibule soffit ribs underneath the transom ceiling
  for (let r = 0; r < 5; r++) {
    const rz = ENT_FRONT_Z - 0.65 - r * 1.1;
    pEntOchre.get(48).addBox(0, PORTAL_Y0 + OPEN_H - 0.06, rz, OPEN_W + 0.05, 0.14, 0.22, shadeColor(cOchre, 0.90), { groundY: 0 });
  }
  // Warm amber cove lighting strips inside hollow vestibule ceiling
  for (const sx of [-1.85, 1.85]) {
    pEntAmber.get(32).addBox(sx, PORTAL_Y0 + OPEN_H - 0.02, ENT_CENTER_Z, 0.12, 0.05, ENT_DEPTH - 0.4, cAmberGlow, { groundY: 0 });
  }

  // Cantilevered modernist marquee canopy projecting toward +Z above the portal opening
  pEntOchre.get(48).addBox(0, PORTAL_Y0 + OPEN_H + 0.18, ENT_FRONT_Z + 1.05, 6.8, 0.28, 2.25, cOchre, { groundY: 0 });
  pEntBronze.get(48).addBox(0, PORTAL_Y0 + OPEN_H + 0.34, ENT_FRONT_Z + 1.08, 7.05, 0.12, 2.40, cBronze, { groundY: 0 });
  pEntAmber.get(32).addBox(0, PORTAL_Y0 + OPEN_H + 0.03, ENT_FRONT_Z + 1.85, 6.1, 0.06, 0.14, cAmber, { groundY: 0 });

  // Sculpted frieze crest above canopy lintel
  pEntBronze.get(48).addBox(0, PORTAL_TOP_Y - 0.22, ENT_FRONT_Z + 0.14, 8.6, 0.62, 0.16, cBronze, { groundY: 0 });
  // Modernist sunburst emblem crowning the +Z gateway
  const emY = PORTAL_TOP_Y + 0.55;
  pEntBronze.get(280).addSphere(0, emY, ENT_FRONT_Z + 0.14, 0.34, 0.34, 0.16, 8, 12, cGold, { groundY: 0 });
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.08 + (0.84 * i) / 8);
    pEntBronze.get(48).addTube(
      [
        [0, emY, ENT_FRONT_Z + 0.14],
        [Math.cos(a) * 1.12, emY + Math.sin(a) * 0.92, ENT_FRONT_Z + 0.14],
      ],
      0.042,
      6,
      cGold,
      { groundY: 0 }
    );
  }

  // -------------------------------------------------------------------------
  // 4) Sculpted_Facade_Or_Colonade (Curved colonnade portales + fluted columns + brise-soleil)
  // -------------------------------------------------------------------------
  const grpCol = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
  const pColCantera = createPrimPool(grpCol, matCantera, "col_cantera");
  const pColOchre = createPrimPool(grpCol, matOchre, "col_ochre");
  const pColBronze = createPrimPool(grpCol, matBronze, "col_bronze");
  const pColAmber = createPrimPool(grpCol, matAmberEmit, "col_amber");

  // Sweeping semicircular colonial-modernist arcade (portales) behind the fountain
  const colRadius = 14.3;
  const colCount = 12;
  const colArcStart = Math.PI * 1.10;
  const colArcEnd = Math.PI * 1.90;
  for (let i = 0; i <= colCount; i++) {
    const a = colArcStart + ((colArcEnd - colArcStart) * i) / colCount;
    const cx = Math.cos(a) * colRadius;
    const cz = FOUNTAIN_Z + Math.sin(a) * colRadius;
    addSculptedColumn(pColCantera, cx, 0.16, cz, 5.2, 0.34, cCantera);
  }
  // Curved entablature beam crowning the colonnade
  addCurvedBand(pColCantera, 0, 5.36, 6.28, FOUNTAIN_Z, colRadius - 0.56, colRadius + 0.56, colArcStart - 0.04, colArcEnd + 0.04, 36, cCantera);
  addCurvedBand(pColOchre, 0, 5.56, 5.88, FOUNTAIN_Z, colRadius - 0.60, colRadius + 0.60, colArcStart - 0.04, colArcEnd + 0.04, 36, cOchre);
  addCurvedBand(pColAmber, 0, 5.34, 5.40, FOUNTAIN_Z, colRadius - 0.48, colRadius + 0.48, colArcStart, colArcEnd, 32, cAmberGlow);

  // Add colonial arch bays framing the central rear backdrop wall
  pColCantera.get(3200).addArcadeRow(0, 0.16, -16.8, 5, 2.9, 5.4, 0.65, 0.52, cCantera, {
    segs: 12,
    keystone: true,
    groundY: 0,
  });

  // Sculpted modernist brise-soleil vertical louver fins on the flanking pavilions
  for (const side of [-1, 1]) {
    const px = side * 14.5;
    const pz = -17.5;
    const yaw = side * -0.20;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    for (let i = 0; i < 16; i++) {
      const lx = -5.6 + i * 0.75;
      const fx = px + lx * cy + 3.28 * sy;
      const fz = pz - lx * sy + 3.28 * cy;
      pColBronze.get(32).addBox(fx, 4.35, fz, 0.08, 1.85, 0.34, cBronze, { yaw: yaw + side * 0.35, groundY: 0 });
    }
  }

  // -------------------------------------------------------------------------
  // 5) Recessed_Glazing_And_Frames (Recessed gallery windows + mullions + vitrines)
  // -------------------------------------------------------------------------
  const grpGlaze = scene.createMeshGroup("Recessed_Glazing_And_Frames");
  const pGlzFrame = createPrimPool(grpGlaze, matBronze, "glz_frame");
  const pGlzGlass = createPrimPool(grpGlaze, matWarmGlass, "glz_glass");

  // Rear flanking pavilion gallery windows
  for (const side of [-1, 1]) {
    const px = side * 14.5;
    const pz = -17.5;
    const yaw = side * -0.20;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    for (let k = -1; k <= 1; k++) {
      const lx = k * 2.85;
      const wx = px + lx * cy + 3.06 * sy;
      const wz = pz - lx * sy + 3.06 * cy;
      addRecessedWindow(pGlzFrame, pGlzGlass, wx, 1.05, wz, 2.15, 2.55, 0.28, yaw, cBronze, cGlass);
      addRecessedWindow(pGlzFrame, pGlzGlass, wx, 3.85, wz, 2.15, 1.45, 0.24, yaw, cBronze, shadeColor(cGlass, 1.08));
    }
  }
  // Central rear backdrop gallery windows inside the arcade bays
  for (let i = -2; i <= 2; i++) {
    addRecessedWindow(pGlzFrame, pGlzGlass, i * 2.9, 1.05, -17.08, 2.05, 3.25, 0.28, 0, cBronze, cGlass);
  }
  // Vestibule side display vitrine frames inside entrance_main piers
  for (const side of [-1, 1]) {
    const vx = side * (OPEN_W * 0.5 + 0.04);
    addRecessedWindow(pGlzFrame, pGlzGlass, vx, 1.15, ENT_CENTER_Z, 2.2, 2.1, 0.16, Math.PI * 0.5, cIron, shadeColor(cGlass, 1.12));
  }

  // -------------------------------------------------------------------------
  // 6) Cornice_And_Parapet_Trim (addCorniceProfile moldings, coping rings, parapet trim)
  // -------------------------------------------------------------------------
  const grpTrim = scene.createMeshGroup("Cornice_And_Parapet_Trim");
  const pTrimCantera = createPrimPool(grpTrim, matCantera, "trim_cantera");
  const pTrimOchre = createPrimPool(grpTrim, matOchre, "trim_ochre");
  const pTrimBronze = createPrimPool(grpTrim, matBronze, "trim_bronze");

  // Wrap-around projecting cornices on flanking rear pavilions
  for (const side of [-1, 1]) {
    const px = side * 14.5;
    const pz = -17.5;
    const yaw = side * -0.20;
    pTrimCantera.get(900).addCorniceProfile(px, 5.95, pz, 12.6, 0.52, null, cCantera, {
      wrapRect: [12.6, 6.2],
      height: 0.62,
      yaw,
      groundY: 0,
    });
    // Raised parapet wall coping
    pTrimOchre.get(200).addBox(px, 6.72, pz, 13.0, 0.28, 6.6, shadeColor(cOchre, 0.94), { yaw, groundY: 0 });
  }
  // Central rear backdrop cornice & parapet
  pTrimCantera.get(900).addCorniceProfile(0, 6.72, -19.2, 16.8, 0.56, null, cCantera, {
    wrapRect: [16.8, 4.2],
    height: 0.66,
    groundY: 0,
  });
  // entrance_main portal roofline cornice
  pTrimCantera.get(900).addCorniceProfile(0, PORTAL_TOP_Y - 0.12, ENT_CENTER_Z, OPEN_W + PIER_W * 2, 0.48, null, cCantera, {
    wrapRect: [OPEN_W + PIER_W * 2, ENT_DEPTH],
    height: 0.58,
    groundY: 0,
  });

  // Sculpted circular beveled stone coping lip atop the fountain basins
  addCurvedBand(pTrimCantera, 0, 1.24, 1.36, FOUNTAIN_Z, 8.08, 9.12, 0, TAU, 48, shadeColor(cCantera, 1.06));
  addCurvedBand(pTrimCantera, 0, 1.88, 1.99, FOUNTAIN_Z, 4.04, 4.82, 0, TAU, 36, shadeColor(cCantera, 1.06));
  // Subtle bronze decorative rim bands
  addCurvedBand(pTrimBronze, 0, 1.34, 1.39, FOUNTAIN_Z, 8.18, 9.02, 0, TAU, 48, cGold);

  // -------------------------------------------------------------------------
  // 7) Roof_Cupola_Or_Azotea_Detail (Azoteas, solar cupola, skylights, HVAC screens, tinacos)
  // -------------------------------------------------------------------------
  const grpRoof = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
  const pRoofLime = createPrimPool(grpRoof, matLimestone, "roof_lime");
  const pRoofOchre = createPrimPool(grpRoof, matOchre, "roof_ochre");
  const pRoofBronze = createPrimPool(grpRoof, matBronze, "roof_bronze");
  const pRoofGlass = createPrimPool(grpRoof, matWarmGlass, "roof_glass");
  const pRoofAmber = createPrimPool(grpRoof, matAmberEmit, "roof_amber");

  // Elastomeric terracotta roof deck & equipment atop flanking pavilions
  for (const side of [-1, 1]) {
    const px = side * 14.5;
    const pz = -17.5;
    const yaw = side * -0.20;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const xf = (lx, ly, lz) => [px + lx * cy + lz * sy, ly, pz - lx * sy + lz * cy];

    pRoofOchre.get(48).addBox(px, 6.84, pz, 11.8, 0.14, 5.4, shadeColor(cTerra, 0.90), { yaw, groundY: 0 });
    // Skylight lantern box
    const sk = xf(-1.6, 7.22, 0);
    pRoofBronze.get(48).addBox(sk[0], sk[1], sk[2], 3.8, 0.62, 2.2, cBronze, { yaw, groundY: 0 });
    pRoofGlass.get(48).addBox(sk[0], sk[1] + 0.34, sk[2], 3.45, 0.12, 1.9, shadeColor(cGlass, 1.15), { yaw, groundY: 0 });
    // Screened HVAC louver enclosure
    const hv = xf(3.4, 7.36, -0.5);
    pRoofLime.get(48).addBox(hv[0], hv[1], hv[2], 2.6, 0.96, 2.0, shadeColor(cLimestone, 0.92), { yaw, groundY: 0 });
    // Cylindrical Guadalajara tinaco tanks behind screen
    for (const tz of [-1.0, 0.6]) {
      const tk = xf(4.9, 6.91, tz);
      pRoofBronze.get(120).addCylinder(tk[0], tk[1], tk[2], 0.56, 0.52, 1.25, 14, shadeColor(cIron, 1.12), { groundY: 0 });
      pRoofBronze.get(64).addCylinder(tk[0], tk[1] + 1.25, tk[2], 0.52, 0.14, 0.24, 14, shadeColor(cIron, 1.05), { groundY: 0 });
    }
  }

  // Central rear ribbed bronze-and-glass solar cupola crowning the backdrop wall
  const cupZ = -19.2;
  pRoofLime.get(120).addCylinder(0, 7.35, cupZ, 3.35, 3.15, 1.25, 16, cCantera, { groundY: 0 });
  pRoofAmber.get(120).addRing(0, 8.20, cupZ, 3.0, 3.22, 0.14, 24, cAmberGlow, { groundY: 0 });
  pRoofBronze.get(800).addLathe(
    0,
    8.60,
    cupZ,
    [
      [3.28, 0.0],
      [3.12, 0.55],
      [2.65, 1.35],
      [1.82, 2.05],
      [0.85, 2.45],
      [0.36, 2.62],
    ],
    32,
    cBronze,
    { groundY: 0 }
  );
  // Sculpted meridian bronze ribs wrapping the solar cupola dome
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts = [
      [ca * 3.30, 8.60, cupZ + sa * 3.30],
      [ca * 3.15, 9.15, cupZ + sa * 3.15],
      [ca * 2.68, 9.95, cupZ + sa * 2.68],
      [ca * 1.85, 10.65, cupZ + sa * 1.85],
      [ca * 0.88, 11.05, cupZ + sa * 0.88],
      [ca * 0.38, 11.22, cupZ + sa * 0.38],
    ];
    pRoofBronze.get(160).addTube(pts, 0.045, 6, cGold, { groundY: 0 });
  }
  // Cupola crown lantern & finial
  pRoofBronze.get(160).addCylinder(0, 11.20, cupZ, 0.42, 0.36, 0.72, 14, cGold, { groundY: 0 });
  pRoofBronze.get(120).addSphere(0, 12.08, cupZ, 0.22, 0.26, 0.22, 10, 14, cGold, { groundY: 0 });
  // Roof parapet & deck on entrance_main portal
  pRoofOchre.get(48).addBox(0, PORTAL_TOP_Y + 0.18, ENT_CENTER_Z, 8.8, 0.16, 4.8, shadeColor(cTerra, 0.90), { groundY: 0 });

  // -------------------------------------------------------------------------
  // 8) Plaza_Bollards_Trees_Lamps (Botanical trees in off-asphalt pits, lamps, bollards, benches)
  // -------------------------------------------------------------------------
  const grpProps = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
  const pPropTrunk = createPrimPool(grpProps, matOchre, "prop_trunk");
  const pPropFoliage = createPrimPool(grpProps, matFoliage, "prop_foliage");
  const pPropMetal = createPrimPool(grpProps, matBronze, "prop_metal");
  const pPropAmber = createPrimPool(grpProps, matAmberEmit, "prop_amber");
  const pPropWood = createPrimPool(grpProps, matOchre, "prop_wood");

  // Guadalajara Ficus / Laurel trees strictly inside raised sidewalk planter pits (never on asphalt!)
  let seed = 8401;
  for (const sx of [-19.5, 19.5]) {
    for (const sz of [11.5, 1.5, -9.5]) {
      const foliageCol = sz === 1.5 ? cFoliageWarm : cFoliage;
      const mbTrk = pPropTrunk.get(6000);
      const mbFol = pPropFoliage.get(12000);
      // Separate trunk/canopy cluster call cleanly per pit
      mbTrk.addTreeCluster(sx, 0.44, sz, 1, 0.4, 7.2 + (seed % 3) * 0.6, cTrunk, foliageCol, {
        seed: seed++,
        planter: false,
        trunkSegs: 10,
        canopyLatSegs: 8,
        canopyLonSegs: 12,
        groundY: 0,
      });
      // Lush outer foliage ring skirt in the planter box
      for (let h = 0; h < 8; h++) {
        const ha = (TAU * h) / 8;
        mbFol.addSphere(sx + Math.cos(ha) * 1.15, 0.72, sz + Math.sin(ha) * 1.15, 0.62, 0.42, 0.62, 6, 8, shadeColor(foliageCol, 0.90 + (h % 2) * 0.14), { groundY: 0 });
      }
    }
  }

  // Sculpted terracotta urn planters with rounded foliage along the plaza entrance & colonnade
  const urnCoords = [
    [-5.6, 0.16, 15.8], [5.6, 0.16, 15.8],
    [-9.6, 0.16, 14.5], [9.6, 0.16, 14.5],
    [-12.8, 0.16, 11.2], [12.8, 0.16, 11.2],
    [-10.2, 0.16, -13.5], [10.2, 0.16, -13.5],
  ];
  for (const [ux, uy, uz] of urnCoords) {
    pPropWood.get(320).addLathe(
      ux,
      uy,
      uz,
      [
        [0.34, 0.0],
        [0.30, 0.12],
        [0.44, 0.45],
        [0.48, 0.72],
        [0.38, 0.88],
        [0.44, 0.98],
      ],
      14,
      cTerra,
      { groundY: 0 }
    );
    pPropFoliage.get(400).addSphere(ux, uy + 1.24, uz, 0.48, 0.42, 0.48, 7, 10, cFoliageWarm, { groundY: 0 });
  }

  // Sculpted plaza pedestrian lamps ringing the fountain & flanking the +Z entrance
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + Math.PI / 8;
    const lx = Math.cos(a) * 13.6;
    const lz = FOUNTAIN_Z + Math.sin(a) * 13.6;
    // Skip lamps directly behind the rear pavilion walls
    if (lz < -12.5) continue;
    addPlazaLamp(pPropMetal, pPropAmber, lx, 0.32, lz, 4.7, cIron, cAmberGlow);
  }
  // Entrance flanking lamps on the +Z sidewalk apron
  for (const lx of [-6.8, -12.4, 6.8, 12.4]) {
    addPlazaLamp(pPropMetal, pPropAmber, lx, 0.16, 18.2, 4.9, cIron, cAmberGlow);
  }

  // Turned bollards along the +Z banqueta curb protecting the pedestrian plaza
  for (const bx of [-15.2, -11.4, -7.8, -4.8, 4.8, 7.8, 11.4, 15.2]) {
    addBollard(pPropMetal, pPropAmber, bx, 0.16, 19.35, cIron, cAmber);
  }

  // Modernist parota-wood & cast-bronze plaza benches facing the obelisk fountain
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.12 + (0.76 * i) / 5);
    const bx = Math.cos(a) * 11.3;
    const bz = FOUNTAIN_Z + Math.sin(a) * 11.3;
    const yaw = Math.atan2(-bx, FOUNTAIN_Z - bz);
    addPlazaBench(pPropWood, pPropMetal, bx, 0.62, bz, yaw, 2.55, cParota, cIron);
  }

  // -------------------------------------------------------------------------
  // Assemble Node Hierarchy (exact requiredParts + entrance_main + root)
  // -------------------------------------------------------------------------
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const groupByName = new Map([
    ["Plaza_Plinth_And_Steps", grpPlaza],
    ["Primary_Architectural_Volume", grpPrimary],
    ["Sculpted_Facade_Or_Colonade", grpCol],
    ["Recessed_Glazing_And_Frames", grpGlaze],
    ["Cornice_And_Parapet_Trim", grpTrim],
    ["Roof_Cupola_Or_Azotea_Detail", grpRoof],
    ["Plaza_Bollards_Trees_Lamps", grpProps],
    ["entrance_main", grpEnt],
  ]);

  const orderedPartNames = [];
  for (const p of entry.requiredParts) {
    if (p !== rootName && !orderedPartNames.includes(p)) {
      orderedPartNames.push(p);
    }
  }
  if (!orderedPartNames.includes("entrance_main")) {
    orderedPartNames.push("entrance_main");
  }

  const childNodeIndices = [];
  for (const partName of orderedPartNames) {
    const grp = groupByName.get(partName);
    if (!grp) {
      throw new Error(`Missing mesh group for required part: ${partName}`);
    }
    childNodeIndices.push(scene.addNode({ name: partName, mesh: grp.index }));
  }

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg,
    dimensionsM: {
      widthX: entry.dimensionsM.widthX,
      heightY: entry.dimensionsM.heightY,
      depthZ: entry.dimensionsM.depthZ,
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...orderedPartNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: ENT_FRONT_Z,
        widthM: OPEN_W,
        heightM: OPEN_H,
        hollowDepthM: ENT_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile} | tris=${stats.triangles} | kb=${stats.kb} | minY=${stats.bboxMin[1]} | maxY=${stats.bboxMax[1]} | nodes=${stats.nodes}`);
}

buildL84();
