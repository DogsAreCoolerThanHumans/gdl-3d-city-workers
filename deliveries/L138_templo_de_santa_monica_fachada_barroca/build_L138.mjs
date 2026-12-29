#!/usr/bin/env node
/**
 * Wave-8 Landmark Shard Builder: L138
 * Templo de Santa Monica Fachada Barroca (Centro Historico, Guadalajara)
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
const SHARD_ID = "L138";
const BUILDER_NAME = "build_L138.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Santa Monica";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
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
 * Twisted Baroque Salomonic column: helical spiral shaft with decorative rings,
 * Attic base plinth, and flared Corinthian-inspired capital.
 */
function addSolomonicColumn(pool, cx, y0, cz, radius, height, turns, colStone, colAccent, opts = {}) {
  const segsR = opts.segsR ?? 14;
  const rings = opts.rings ?? 28;
  const mb = pool.get((rings + 1) * (segsR + 1) + 260);

  // Square pedestal base
  const baseH = height * 0.10;
  mb.addBox(cx, y0 + baseH * 0.5, cz, radius * 2.55, baseH, radius * 2.55, colAccent, opts);
  mb.addLathe(
    cx,
    y0 + baseH,
    cz,
    [
      [radius * 1.24, 0],
      [radius * 1.28, 0.08],
      [radius * 1.06, 0.16],
      [radius * 1.18, 0.24],
      [radius * 0.96, 0.34],
    ],
    segsR,
    colStone,
    opts
  );

  const shaftY0 = y0 + baseH + 0.34;
  const capH = Math.max(0.55, height * 0.14);
  const shaftH = Math.max(1.2, height - baseH - 0.34 - capH);
  const helixAmp = radius * 0.34;

  // Parametric twisted shaft with subtle rib fluting
  const startVert = mb.vertexCount;
  for (let r = 0; r <= rings; r++) {
    const v = r / rings;
    const y = shaftY0 + v * shaftH;
    const taper = 1.0 - 0.10 * v;
    const env = Math.sin(v * Math.PI);
    const twistAngle = v * turns * TAU;
    const ox = Math.cos(twistAngle) * helixAmp * (0.28 + 0.72 * env);
    const oz = Math.sin(twistAngle) * helixAmp * (0.28 + 0.72 * env);
    const ringR = radius * taper;

    for (let i = 0; i <= segsR; i++) {
      const u = i / segsR;
      const a = u * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rib = 1.0 + 0.06 * Math.sin(a * 6 - twistAngle * 1.5);
      const px = cx + ox + ca * ringR * rib;
      const pz = cz + oz + sa * ringR * rib;
      const ao = 0.76 + 0.24 * Math.abs(Math.sin(a * 3 - twistAngle * 0.75)) * (0.85 + 0.15 * v);
      mb.addVertex(px, y, pz, ca, 0.08, sa, u * 2.0, v * 4.0, shadeColor(colStone, ao));
    }
  }
  const stride = segsR + 1;
  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < segsR; i++) {
      const a = startVert + r * stride + i;
      const b = a + stride;
      mb.addQuad(a, b, b + 1, a + 1);
    }
  }

  // Carved capital & abacus
  const capY = shaftY0 + shaftH;
  mb.addLathe(
    cx,
    capY,
    cz,
    [
      [radius * 0.88, 0],
      [radius * 1.06, capH * 0.20],
      [radius * 0.98, capH * 0.35],
      [radius * 1.24, capH * 0.68],
      [radius * 1.38, capH * 0.85],
      [radius * 1.32, capH],
      [radius * 0.0, capH],
    ],
    segsR,
    colAccent,
    opts
  );
  mb.addBox(cx, capY + capH + 0.10, cz, radius * 2.65, 0.20, radius * 2.65, colAccent, opts);
}

/**
 * Baroque curved volute scroll along XY plane (or Y-rotated by yaw).
 */
function addVoluteScroll(pool, cx, y0, cz, spanX, heightY, depthZ, rgba, opts = {}) {
  const yaw = opts.yaw ?? 0.0;
  const dirX = opts.dirX ?? 1;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const steps = opts.steps ?? 16;
  const rTube = opts.tubeRadius ?? 0.18;
  const mb = pool.get((steps + 1) * 10 + 40);

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lx = dirX * (t * spanX);
    const ly = (1.0 - t) * heightY + Math.sin(t * Math.PI * 1.25) * (heightY * 0.16);
    const lz = 0;
    pts.push([cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy]);
  }
  mb.addTube(pts, rTube, 8, rgba, opts);

  // Spiral boss at bottom end
  const bx = cx + dirX * spanX * cy;
  const bz = cz - dirX * spanX * sy;
  mb.addCylinder(bx, y0 - depthZ * 0.5, bz, rTube * 1.65, rTube * 1.65, depthZ * 0.4, 12, shadeColor(rgba, 0.92), opts);
  mb.addSphere(bx, y0 + rTube * 0.3, bz, rTube * 1.35, rTube * 1.35, rTube * 1.35, 6, 8, shadeColor(rgba, 1.06), opts);
}

/**
 * Baroque obelisk pinnacle (pinaculo) seated on a carved pedestal.
 */
function addPinaculo(pool, cx, y0, cz, baseW, height, colStone, colTrim, opts = {}) {
  const mb = pool.get(320);
  const pedH = height * 0.24;
  mb.addBox(cx, y0 + pedH * 0.5, cz, baseW, pedH, baseW, colTrim, opts);
  mb.addBox(cx, y0 + pedH + 0.08, cz, baseW * 1.18, 0.16, baseW * 1.18, colStone, opts);
  mb.addLathe(
    cx,
    y0 + pedH + 0.16,
    cz,
    [
      [baseW * 0.42, 0],
      [baseW * 0.36, height * 0.10],
      [baseW * 0.28, height * 0.32],
      [baseW * 0.18, height * 0.52],
      [baseW * 0.26, height * 0.56],
      [baseW * 0.12, height * 0.66],
      [0.02, height * 0.72],
    ],
    8,
    colStone,
    { ...opts, phase: Math.PI / 8 }
  );
  mb.addSphere(cx, y0 + pedH + 0.16 + height * 0.58, cz, baseW * 0.22, baseW * 0.22, baseW * 0.22, 6, 8, colTrim, opts);
}

/**
 * Carved stone niche with shell canopy and plinth (e.g. San Cristobal corner niche).
 */
function addBaroqueNiche(pool, cx, y0, cz, width, height, depth, colStone, colDeep, opts = {}) {
  const yaw = opts.yaw ?? 0.0;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    y0 + ly,
    cz - lx * sy + lz * cy,
  ];
  const mb = pool.get(520);

  // Corbel pedestal
  const pCorbel = xform(0, -0.25, depth * 0.45);
  mb.addBox(pCorbel[0], pCorbel[1], pCorbel[2], width * 1.15, 0.5, depth * 1.2, colStone, { ...opts, yaw });
  // Deep recessed backing
  const pBack = xform(0, height * 0.45, -depth * 0.15);
  mb.addBox(pBack[0], pBack[1], pBack[2], width * 0.76, height * 0.86, depth * 0.3, colDeep, { ...opts, yaw });
  // Flanking colonnettes
  for (const side of [-1, 1]) {
    const pc = xform(side * width * 0.46, 0, depth * 0.36);
    mb.addCylinder(pc[0], pc[1], pc[2], 0.13, 0.11, height * 0.76, 10, colStone, opts);
    mb.addBox(pc[0], pc[1] + height * 0.78, pc[2], 0.32, 0.16, 0.32, colStone, { ...opts, yaw });
  }
  // Arch canopy + scalloped ribs
  const pArch = xform(0, height * 0.58, depth * 0.24);
  mb.addArch(pArch[0], pArch[1], pArch[2], width * 1.06, height * 0.42, depth * 0.65, 0.18, 12, colStone, {
    ...opts,
    yaw,
    keystone: true,
  });
  // Stylized figure silhouette inside niche
  const pFig = xform(0, 0.08, depth * 0.12);
  mb.addCylinder(pFig[0], pFig[1], pFig[2], 0.24, 0.20, height * 0.48, 10, shadeColor(colStone, 0.88), opts);
  mb.addSphere(pFig[0], pFig[1] + height * 0.56, pFig[2], 0.17, 0.20, 0.16, 6, 8, shadeColor(colStone, 0.92), opts);
}

/**
 * Recessed arched window with bronze muntins, stone surround, sill, and warm amber glass.
 */
function addArchedWindow(poolStone, poolFrame, poolGlass, cx, y0, cz, width, height, depth, yaw, colStone, colFrame, colGlass, opts = {}) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    y0 + ly,
    cz - lx * sy + lz * cy,
  ];

  // Carved stone frame & sill
  const mS = poolStone.get(460);
  const sill = xform(0, -0.14, depth * 0.35);
  mS.addBox(sill[0], sill[1], sill[2], width + 0.56, 0.28, depth + 0.36, shadeColor(colStone, 1.04), { yaw });
  const pArch = xform(0, 0, depth * 0.12);
  mS.addArch(pArch[0], pArch[1], pArch[2], width + 0.38, height + 0.18, depth + 0.24, 0.22, 14, colStone, {
    yaw,
    keystone: true,
  });

  // Recessed warm amber glazing
  const mG = poolGlass.get(180);
  const gPos = xform(0, height * 0.46, -depth * 0.18);
  mG.addBox(gPos[0], gPos[1], gPos[2], width * 0.86, height * 0.82, 0.08, colGlass, { yaw });

  // Bronze muntin bars & arched mullion ring
  const mF = poolFrame.get(240);
  for (const fx of [-width * 0.22, 0, width * 0.22]) {
    const bp = xform(fx, height * 0.44, -depth * 0.08);
    mF.addBox(bp[0], bp[1], bp[2], 0.06, height * 0.84, 0.10, colFrame, { yaw });
  }
  for (const fy of [height * 0.26, height * 0.54]) {
    const bp = xform(0, fy, -depth * 0.08);
    mF.addBox(bp[0], bp[1], bp[2], width * 0.88, 0.06, 0.10, colFrame, { yaw });
  }
}

/**
 * Heritage wrought-iron Guadalajara streetlamp with fluted base and warm amber OLED globe.
 */
function addHeritageLamp(poolIron, poolAmber, x, y0, z, height = 4.6) {
  const mI = poolIron.get(300);
  mI.addLathe(
    x,
    y0,
    z,
    [
      [0.24, 0],
      [0.22, 0.22],
      [0.16, 0.36],
      [0.18, 0.48],
      [0.11, 0.85],
      [0.075, height - 0.82],
      [0.13, height - 0.72],
      [0.08, height - 0.62],
    ],
    10,
    hexToLinear("#2A2622")
  );
  // Decorative hex lantern cage
  mI.addCylinder(x, y0 + height - 0.62, z, 0.18, 0.26, 0.48, 6, hexToLinear("#3A3632"), { capTop: false, capBottom: false });
  mI.addLathe(
    x,
    y0 + height - 0.14,
    z,
    [
      [0.32, 0],
      [0.20, 0.16],
      [0.06, 0.30],
      [0.0, 0.38],
    ],
    8,
    hexToLinear("#2A2622")
  );

  // Warm amber OLED globe (zero blue)
  const mA = poolAmber.get(120);
  mA.addSphere(x, y0 + height - 0.38, z, 0.17, 0.22, 0.17, 8, 10, hexToLinear("#FFB74D"));
}

/**
 * Carved cantera & wrought-iron plaza bench.
 */
function addPlazaBench(poolStone, poolIron, cx, y0, cz, yaw = 0.0) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

  const mS = poolStone.get(120);
  const seat = xform(0, 0.46, 0);
  mS.addBox(seat[0], seat[1], seat[2], 2.1, 0.12, 0.56, hexToLinear("#DFC5A2"), { yaw });
  const back = xform(0, 0.78, -0.22);
  mS.addBox(back[0], back[1], back[2], 2.05, 0.42, 0.10, hexToLinear("#C9A173"), { yaw });

  const mI = poolIron.get(160);
  for (const sx of [-0.88, 0, 0.88]) {
    const leg = xform(sx, 0.22, 0);
    mI.addBox(leg[0], leg[1], leg[2], 0.10, 0.44, 0.50, hexToLinear("#2D2926"), { yaw });
    const arm = xform(sx, 0.62, 0.04);
    mI.addBox(arm[0], arm[1], arm[2], 0.06, 0.06, 0.46, hexToLinear("#3A3632"), { yaw });
  }
}

/**
 * Add smooth curved Baroque gored dome (media naranja) with raised ribs.
 */
function addGoredDome(poolTile, poolRib, cx, y0, cz, radius, height, gores, colTile, colRib, opts = {}) {
  const rings = opts.rings ?? 18;
  const segsPerGore = 4;
  const nLon = gores * segsPerGore;
  const mb = poolTile.get((rings + 1) * (nLon + 1) + 40);

  const start = mb.vertexCount;
  for (let r = 0; r <= rings; r++) {
    const v = r / rings;
    const phi = v * Math.PI * 0.47;
    const rad = Math.cos(phi) * radius * (1.0 - 0.03 * Math.sin(v * Math.PI));
    const y = y0 + Math.sin(phi) * height;
    for (let i = 0; i <= nLon; i++) {
      const a = (i / nLon) * TAU;
      const gorePhase = (i % segsPerGore) / segsPerGore;
      const bulge = 1.0 + 0.025 * Math.sin(gorePhase * Math.PI);
      const px = cx + Math.cos(a) * rad * bulge;
      const pz = cz + Math.sin(a) * rad * bulge;
      const [nx, ny, nz] = norm3(Math.cos(a) * Math.cos(phi), Math.sin(phi) * (radius / height), Math.sin(a) * Math.cos(phi));
      const stripeShade = gorePhase < 0.15 || gorePhase > 0.85 ? 0.86 : 1.0 + 0.08 * Math.sin(r * 1.4);
      mb.addVertex(px, y, pz, nx, ny, nz, (i / nLon) * gores, v * 2.5, shadeColor(colTile, stripeShade));
    }
  }
  const stride = nLon + 1;
  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < nLon; i++) {
      const a = start + r * stride + i;
      const b = a + stride;
      mb.addQuad(a, b, b + 1, a + 1);
    }
  }

  // Raised stone meridian ribs between gores
  const mR = poolRib.get(gores * (rings + 2) * 8);
  for (let g = 0; g < gores; g++) {
    const a = (g / gores) * TAU;
    const pts = [];
    for (let r = 0; r <= rings; r++) {
      const v = r / rings;
      const phi = v * Math.PI * 0.47;
      const rad = Math.cos(phi) * (radius + 0.09);
      const y = y0 + Math.sin(phi) * (height + 0.06);
      pts.push([cx + Math.cos(a) * rad, y, cz + Math.sin(a) * rad]);
    }
    mR.addTube(pts, 0.13, 6, colRib, opts);
  }
}

function buildL138() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L138_Templo_De_Santa_Monica_Fachada_Barroca");

  // Warm Zero-Blue Guadalajara Baroque PBR Materials
  const matCanteraLight = scene.addMaterial("Cantera_Dorada_Santa_Monica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Barroca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Barro_Azotea_Y_Cupula", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matBasaltIron = scene.addMaterial("Basalto_Y_Herreria_Santa_Monica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.48,
    roughnessFactor: 0.42,
  });
  const matBronze = scene.addMaterial("Bronce_Campanas_Y_Detalles", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.85,
    roughnessFactor: 0.26,
  });
  const matParotaWood = scene.addMaterial("Madera_Parota_Porton", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.56,
  });
  const matAmberGlass = scene.addMaterial("Vitral_Ambar_Recessed", {
    baseColorFactor: [0.46, 0.34, 0.20, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.12,
    emissiveFactor: [0.22, 0.12, 0.03],
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Atrio_Santa_Monica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmAmberOled = scene.addMaterial("Luminarias_Ambar_Warm", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.54, 0.12],
    doubleSided: true,
  });

  // Palette strictly from WORK_QUEUE.json + warm harmonic tones (ZERO blue/cyan)
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraMid = hexToLinear("#C9A173");
  const colCanteraDeep = hexToLinear("#9D7850");
  const colTerracotta = hexToLinear("#8E4B32");
  const colTerracottaBright = hexToLinear("#A85B3C");
  const colBasalt = hexToLinear("#3A3632");
  const colAsphalt = hexToLinear("#2C2825");
  const colBanqueta = hexToLinear("#CBC2B4");
  const colIron = hexToLinear("#25221F");
  const colBronze = hexToLinear("#A67846");
  const colParota = hexToLinear("#5C3820");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3E7B57");
  const colBark = hexToLinear("#4D3525");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Layout coordinates (1 unit = 1m, +X East, +Y Up, +Z South -> Calle Santa Monica):
  //   Footprint: X in [-18.0, +18.0] (36.0m), Z in [-22.0, +22.0] (44.0m), Y in [0.000, 28.000]
  //   Banqueta 0.16m raised plaza: X in [-17.4, +17.4], Z in [-21.4, +19.4]
  //   Main front church facade strictly at Z = +14.00m
  //   entrance_main portal: X in [-1.8, +1.8] (3.6m >= 2.8m), Y in [0.64, 5.24] (4.6m >= 3.4m)
  //   Hollow walkable vestibule depth: Z = +14.00 -> +8.20 (5.80m >= 4.8m)

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (minY = 0.0000m, 0.16m banqueta, tactile ramps, steps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolRoad = createPrimPool(grp, matBasaltIron, "plaza_road_base");
    const poolStone = createPrimPool(grp, matCanteraLight, "plaza_cantera_steps");
    const poolTrim = createPrimPool(grp, matCanteraCarved, "plaza_trim_curbs");
    const poolAmber = createPrimPool(grp, matWarmAmberOled, "plaza_tactile_strips");

    // Grounded road base resting strictly at Y = 0.0000m
    poolRoad.get(64).addBox(0, 0.008, 0, 36.0, 0.016, 44.0, colAsphalt, { groundY: 0.0 });

    // Street lane markings along Calle Santa Monica (Z = 20.6..21.4)
    for (let x = -15.5; x <= 15.5; x += 4.2) {
      poolStone.get(24).addBox(x, 0.022, 20.85, 2.0, 0.012, 0.16, shadeColor(colBanqueta, 0.92), { groundY: 0.0 });
    }
    // Crosswalk zebra bars near front entrance
    for (let i = -3; i <= 3; i++) {
      poolStone.get(24).addBox(i * 0.92, 0.024, 20.55, 0.44, 0.014, 1.9, shadeColor(colBanqueta, 1.02), { groundY: 0.0 });
    }

    // Continuous 0.16m raised banqueta / atrium plaza slab
    poolStone.get(64).addBox(0, 0.08, -1.0, 34.8, 0.16, 40.8, colBanqueta, { groundY: 0.0 });

    // Sculpted plaza atrium cobblestone paving grid (warm tonal variation)
    const pGrid = poolTrim.get(3200);
    for (let gx = -16.0; gx <= 16.0; gx += 3.2) {
      for (let gz = 14.8; gz <= 18.4; gz += 1.8) {
        const checker = ((Math.round(gx) + Math.round(gz)) & 1) === 0;
        const c = checker ? shadeColor(colCanteraLight, 0.93) : shadeColor(colCanteraMid, 0.90);
        pGrid.addBox(gx, 0.168, gz, 3.06, 0.016, 1.66, c, { groundY: 0.0 });
      }
    }
    // Side walkway pavers along -X and +X
    for (const sx of [-14.4, 14.4]) {
      for (let gz = -18.0; gz <= 13.0; gz += 3.0) {
        const c = (Math.round(gz) % 6 === 0) ? shadeColor(colCanteraLight, 0.92) : shadeColor(colBanqueta, 0.94);
        pGrid.addBox(sx, 0.168, gz, 3.6, 0.016, 2.86, c, { groundY: 0.0 });
      }
    }

    // Beveled concrete/cantera street curb along Z = 19.4, X = +/-17.4
    poolTrim.get(160).addBox(0, 0.08, 19.4, 34.9, 0.16, 0.34, colCanteraMid, { groundY: 0.0 });
    poolTrim.get(160).addBox(0, 0.145, 19.55, 34.9, 0.04, 0.14, shadeColor(colCanteraLight, 0.96), { groundY: 0.0 });
    for (const sx of [-17.4, 17.4]) {
      poolTrim.get(64).addBox(sx, 0.08, -1.0, 0.34, 0.16, 40.9, colCanteraMid, { groundY: 0.0 });
    }
    poolTrim.get(64).addBox(0, 0.08, -21.4, 34.9, 0.16, 0.34, colCanteraMid, { groundY: 0.0 });

    // Yellow tactile wheelchair corner ramps (zero-blue amber warning dots)
    for (const rx of [-15.2, 0.0, 15.2]) {
      if (Math.abs(rx) > 1.0) {
        // Sloped curb cut ramp
        poolTrim.get(80).addBox(rx, 0.08, 19.25, 2.4, 0.09, 1.0, shadeColor(colBanqueta, 0.88), { groundY: 0.0 });
      }
      const mT = poolAmber.get(220);
      for (let ix = -0.9; ix <= 0.91; ix += 0.36) {
        for (let iz = -0.22; iz <= 0.23; iz += 0.22) {
          mT.addBox(rx + ix, 0.174, 18.92 + iz, 0.14, 0.018, 0.14, colAmber, { groundY: 0.0 });
        }
      }
    }

    // Recessed driveway / service apron on -X north side
    poolRoad.get(80).addBox(-16.8, 0.06, -11.5, 1.6, 0.12, 4.2, shadeColor(colBasalt, 0.95), { groundY: 0.0 });

    // Raised church base plinth platform: Y = 0.16 -> 0.64 (0.48m tall)
    poolStone.get(120).addBox(0, 0.40, -2.5, 24.4, 0.48, 33.4, colCanteraLight, { groundY: 0.16 });
    poolTrim.get(120).addBox(0, 0.62, -2.5, 24.65, 0.08, 33.65, colCanteraMid, { groundY: 0.16 });

    // Grand front atrium steps (3 risers from Y = 0.16 -> 0.64 at Z = 14.2 -> 16.0)
    const stepsW = 11.4;
    for (let s = 0; s < 3; s++) {
      const yTop = 0.32 + s * 0.16;
      const zCenter = 15.8 - s * 0.65;
      poolStone.get(60).addBox(0, yTop * 0.5 + 0.08, zCenter, stepsW, yTop - 0.16, 0.68, shadeColor(colCanteraLight, 0.96 + s * 0.02), { groundY: 0.16 });
      // Bullnose tread lip
      poolTrim.get(40).addBox(0, yTop - 0.02, zCenter + 0.34, stepsW + 0.08, 0.045, 0.09, colCanteraMid, { groundY: 0.16 });
    }
    // Flanking stepped cheek walls along front stairs
    for (const side of [-1, 1]) {
      poolTrim.get(60).addBox(side * (stepsW * 0.5 + 0.42), 0.52, 15.15, 0.84, 0.72, 2.2, colCanteraMid, { groundY: 0.16 });
      poolTrim.get(40).addBox(side * (stepsW * 0.5 + 0.42), 0.92, 15.15, 0.96, 0.10, 2.34, colCanteraLight, { groundY: 0.16 });
    }

    // Subtle warm-amber recessed step uplight strips under top step lip
    for (let x = -4.8; x <= 4.8; x += 1.6) {
      poolAmber.get(24).addBox(x, 0.59, 14.86, 0.62, 0.03, 0.06, colAmber, { groundY: 0.16 });
    }

    const idx = scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index });
    nodeMap.set("Plaza_Plinth_And_Steps", idx);
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (hollow nave, apse, sacristy, tower shaft, buttresses)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matCanteraLight, "nave_walls");
    const poolTrim = createPrimPool(grp, matCanteraCarved, "nave_buttresses_trim");
    const poolDark = createPrimPool(grp, matBasaltIron, "nave_interior_floor");
    const poolAmber = createPrimPool(grp, matWarmAmberOled, "nave_interior_cove");

    const baseY = 0.64;
    const naveTopY = 15.6;
    const naveH = naveTopY - baseY; // 14.96m

    // Split +Z front facade strictly at Z = 14.0 (outer face at Z=14.0, wall thickness 1.4m -> Z=12.6)
    // Open central doorway gap: X in [-1.8, +1.8] (3.6m wide), Y in [0.64, 5.24] (4.6m tall)
    poolWall.get(80).addBox(-6.3, baseY + naveH * 0.5, 13.3, 9.0, naveH, 1.4, colCanteraLight, { groundY: baseY });
    poolWall.get(80).addBox(6.3, baseY + naveH * 0.5, 13.3, 9.0, naveH, 1.4, colCanteraLight, { groundY: baseY });
    // Upper lintel wall strictly above Y = 5.24
    poolWall.get(80).addBox(0.0, 5.24 + (naveTopY - 5.24) * 0.5, 13.3, 3.6, naveTopY - 5.24, 1.4, colCanteraLight, { groundY: baseY });

    // Lower rusticated stone dado band wrapping left/right front facade & sides
    for (const side of [-1, 1]) {
      poolTrim.get(60).addBox(side * 6.3, baseY + 1.15, 14.04, 9.1, 2.3, 0.22, colCanteraMid, { groundY: baseY });
      poolTrim.get(60).addBox(side * 10.92, baseY + 1.15, -0.5, 0.24, 2.3, 27.6, colCanteraMid, { groundY: baseY });
    }

    // Thick side nave walls (leaving interior hollow!)
    for (const side of [-1, 1]) {
      poolWall.get(80).addBox(side * 10.2, baseY + naveH * 0.5, -0.7, 1.2, naveH, 26.6, colCanteraLight, { groundY: baseY });
      // Interior wall pilasters
      for (let z = 10.5; z >= -11.5; z -= 4.4) {
        poolTrim.get(40).addBox(side * 9.35, baseY + naveH * 0.48, z, 0.52, naveH * 0.94, 0.72, colCanteraMid, { groundY: baseY });
      }
    }

    // Side structural buttresses (contrafuertes) along -X and +X exterior
    for (const side of [-1, 1]) {
      for (let z = 10.2; z >= -11.8; z -= 4.4) {
        const bx = side * 11.45;
        poolTrim.get(160).addBox(bx, baseY + 5.6, z, 1.35, 11.2, 1.15, colCanteraMid, { groundY: baseY });
        poolTrim.get(80).addBox(bx - side * 0.16, baseY + 12.1, z, 1.04, 1.8, 1.05, shadeColor(colCanteraMid, 1.04), { groundY: baseY });
        poolTrim.get(80).addBox(bx - side * 0.22, baseY + 13.4, z, 0.88, 0.85, 0.98, colCanteraLight, { groundY: baseY });
      }
    }

    // Flanking lower sacristy / side chapel wings
    for (const side of [-1, 1]) {
      poolWall.get(120).addBox(side * 11.9, baseY + 4.9, -6.2, 2.2, 9.8, 14.8, shadeColor(colCanteraLight, 0.95), { groundY: baseY });
      poolTrim.get(80).addBox(side * 12.95, baseY + 9.9, -6.2, 0.36, 0.45, 15.1, colCanteraMid, { groundY: baseY });
    }

    // Rear basilica wall & polygonal Baroque apse (Z = -14.0 -> -18.8)
    poolWall.get(80).addBox(0, baseY + naveH * 0.5, -14.4, 21.6, naveH, 1.2, colCanteraLight, { groundY: baseY });
    poolWall.get(220).addCylinder(0, baseY, -14.6, 6.4, 6.4, 13.8, 8, shadeColor(colCanteraLight, 0.96), {
      groundY: baseY,
      phase: Math.PI / 8,
    });
    poolTrim.get(180).addLathe(
      0,
      baseY + 13.4,
      -14.6,
      [
        [6.55, 0],
        [6.85, 0.38],
        [6.65, 0.68],
        [6.20, 0.86],
        [5.40, 1.45],
        [3.60, 2.35],
        [0.0, 2.95],
      ],
      8,
      colTerracotta,
      { groundY: baseY, phase: Math.PI / 8 }
    );

    // Interior hollow nave stone floor & warm amber sanctuary glow
    const mF = poolDark.get(800);
    mF.addBox(0, baseY - 0.04, 0.0, 19.6, 0.08, 28.0, colBasalt, { groundY: 0.0 });
    for (let z = -10.5; z <= 10.5; z += 1.75) {
      for (let x = -7.0; x <= 7.0; x += 1.75) {
        const checker = ((Math.round(x * 2) + Math.round(z * 2)) & 1) === 0;
        if (!checker) continue;
        mF.addBox(x, baseY + 0.006, z, 1.62, 0.014, 1.62, shadeColor(colCanteraLight, 0.72), { groundY: baseY });
      }
    }
    // Interior sanctuary amber retablo glow panel deep at the apse (-Z)
    poolAmber.get(40).addBox(0, baseY + 5.6, -13.5, 4.6, 7.2, 0.25, colAmber, { groundY: baseY });

    // Coffered stone nave ceiling slab resting at top of walls
    poolWall.get(80).addBox(0, naveTopY - 0.35, -0.7, 21.6, 0.7, 27.6, shadeColor(colCanteraLight, 0.90), { groundY: baseY });

    // Iconic corner Baroque Bell Tower (Campanario) on +X/+Z corner (X=8.1, Z=11.4, base 5.2x5.2m)
    const tx = 8.1;
    const tz = 11.4;
    // Lower solid tower shaft rising above main facade cornice (15.6 -> 18.8)
    poolWall.get(120).addBox(tx, 17.2, tz, 5.2, 3.4, 5.2, colCanteraLight, { groundY: baseY });
    poolTrim.get(120).addBox(tx, 18.85, tz, 5.68, 0.42, 5.68, colCanteraMid, { groundY: baseY });
    // Corner pilasters on tower shaft
    for (const dx of [-2.4, 2.4]) {
      for (const dz of [-2.4, 2.4]) {
        poolTrim.get(60).addBox(tx + dx, 17.2, tz + dz, 0.62, 3.2, 0.62, colCanteraMid, { groundY: baseY });
      }
    }

    // Open arched Belfry tier (19.06 -> 23.4) with 4 open arches
    const belfryY = 19.06;
    const belfryH = 4.24;
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const dx = Math.sin(yaw) * 2.1;
      const dz = Math.cos(yaw) * 2.1;
      poolTrim.get(220).addArch(tx + dx, belfryY, tz + dz, 4.2, belfryH, 0.72, 0.86, 12, colCanteraLight, {
        yaw,
        keystone: true,
        groundY: belfryY,
      });
    }
    // Corner belfry piers
    for (const dx of [-2.05, 2.05]) {
      for (const dz of [-2.05, 2.05]) {
        poolTrim.get(60).addBox(tx + dx, belfryY + belfryH * 0.5, tz + dz, 0.96, belfryH, 0.96, colCanteraMid, { groundY: belfryY });
        // Attached outer colonnette
        poolWall.get(80).addCylinder(tx + dx * 1.16, belfryY + 0.15, tz + dz * 1.16, 0.19, 0.17, belfryH - 0.3, 10, colCanteraLight, { groundY: belfryY });
      }
    }
    // Hanging bronze bells inside belfry
    const mBell = poolTrim.get(40);
    mBell.addBox(tx, belfryY + 3.2, tz, 2.8, 0.16, 0.16, colIron, { groundY: belfryY });
    mBell.addLathe(
      tx,
      belfryY + 1.85,
      tz,
      [
        [0.64, 0],
        [0.54, 0.18],
        [0.42, 0.45],
        [0.34, 0.82],
        [0.26, 1.08],
        [0.14, 1.24],
        [0.0, 1.32],
      ],
      14,
      colBronze,
      { groundY: belfryY }
    );
    // Warm amber uplight glow inside belfry
    poolAmber.get(32).addBox(tx, belfryY + 0.14, tz, 1.6, 0.08, 1.6, colAmber, { groundY: belfryY });

    // Belfry upper cornice & stone balustrade
    poolTrim.get(120).addBox(tx, belfryY + belfryH + 0.22, tz, 5.5, 0.44, 5.5, colCanteraMid, { groundY: belfryY });

    const idx = scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index });
    nodeMap.set("Primary_Architectural_Volume", idx);
  }

  // =========================================================================
  // 3. entrance_main (TRUE OPEN walkable portal at localX=0, localZ=14.0, depth=5.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCanteraCarved, "entrance_portal_stone");
    const poolWood = createPrimPool(grp, matParotaWood, "entrance_parota_doors");
    const poolFloor = createPrimPool(grp, matBasaltIron, "entrance_vestibule_floor");
    const poolAmber = createPrimPool(grp, matWarmAmberOled, "entrance_warm_coves");

    const baseY = 0.64;
    // Open portal: widthM=3.6m (X in [-1.8,+1.8]), heightM=4.6m (Y in [0.64, 5.24]), Z=14.0 -> 8.2 (5.8m hollow depth)
    // Sculpted flanking jambs & stepped architrave frame outside the clear 3.6m opening
    for (const side of [-1, 1]) {
      poolStone.get(80).addBox(side * 2.15, baseY + 2.3, 14.18, 0.72, 4.6, 0.76, colCanteraMid, { groundY: baseY });
      poolStone.get(80).addBox(side * 1.88, baseY + 2.3, 13.3, 0.18, 4.6, 1.4, shadeColor(colCanteraLight, 0.94), { groundY: baseY });
    }
    // Semicircular Baroque archivolt spanning above clear opening (starting strictly at Y = 3.55 -> crown at 5.75)
    poolStone.get(280).addArch(0, baseY + 2.85, 14.22, 4.85, 2.75, 0.84, 0.62, 18, colCanteraMid, {
      keystone: true,
      groundY: baseY,
    });
    // Sculpted overhanging Baroque stone marquee/canopy above doorway
    poolStone.get(160).addBox(0, baseY + 5.72, 14.68, 5.9, 0.34, 1.45, colCanteraLight, { groundY: baseY });
    poolStone.get(160).addCorniceProfile(0, baseY + 5.56, 14.72, 6.1, 0.42, null, colCanteraMid, {
      height: 0.48,
      groundY: baseY,
    });

    // Hollow walkable vestibule / narthex enclosure (Z = 14.0 -> 8.2, inner clear width 5.6m)
    poolFloor.get(180).addBox(0, baseY + 0.015, 11.1, 5.6, 0.04, 5.8, colBasalt, { groundY: baseY });
    for (const side of [-1, 1]) {
      // Side vestibule walls (open toward rear nave at Z = 8.2!)
      poolStone.get(60).addBox(side * 2.95, baseY + 2.6, 11.1, 0.36, 5.2, 5.8, shadeColor(colCanteraLight, 0.88), { groundY: baseY });
    }
    // Vestibule ceiling vault soffit (above clear 4.6m height)
    poolStone.get(80).addBox(0, baseY + 5.05, 11.1, 6.0, 0.38, 5.8, shadeColor(colCanteraMid, 0.82), { groundY: baseY });
    // Transverse ceiling ribs inside vestibule
    for (const rz of [13.2, 11.2, 9.2]) {
      poolStone.get(40).addBox(0, baseY + 4.82, rz, 5.6, 0.22, 0.34, colCanteraMid, { groundY: baseY });
    }

    // Thick carved parota double-doors folded cleanly OPEN inward against vestibule walls (zero blocking!)
    for (const side of [-1, 1]) {
      const yaw = side * 1.24;
      const dx = side * 1.66;
      const dz = 11.95;
      poolWood.get(120).addBox(dx, baseY + 2.15, dz, 0.14, 4.2, 1.58, colParota, { yaw, groundY: baseY });
      // Brass nail studs (clavos) on open doors
      for (let ry = 0.6; ry <= 3.6; ry += 0.75) {
        poolWood.get(28).addBox(dx - side * 0.09, baseY + ry, dz, 0.06, 0.10, 1.22, colBronze, { yaw, groundY: baseY });
      }
    }

    // Warm amber vestibule soffit light strips (zero blue!)
    poolAmber.get(32).addBox(-1.6, baseY + 4.84, 12.0, 0.16, 0.05, 3.6, colAmber, { groundY: baseY });
    poolAmber.get(32).addBox(1.6, baseY + 4.84, 12.0, 0.16, 0.05, 3.6, colAmber, { groundY: baseY });
    poolAmber.get(24).addBox(0, baseY + 5.52, 14.55, 3.2, 0.06, 0.14, colAmber, { groundY: baseY });

    const idx = scene.addNode({ name: "entrance_main", mesh: grp.index });
    nodeMap.set("entrance_main", idx);
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (Iconic Churrigueresque / Salomonic Retablo Facade!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matCanteraLight, "baroque_facade_stone");
    const poolCarved = createPrimPool(grp, matCanteraCarved, "baroque_salomonic_cols");
    const poolDark = createPrimPool(grp, matBasaltIron, "baroque_niche_recess");
    const poolAmber = createPrimPool(grp, matWarmAmberOled, "baroque_facade_uplights");

    const baseY = 0.64;
    const fZ = 14.32;

    // First Tier: 4 twisted Salomonic columns flanking main portal
    const tier1ColsX = [-4.6, -2.85, 2.85, 4.6];
    for (const cx of tier1ColsX) {
      addSolomonicColumn(poolCarved, cx, baseY + 0.1, fZ + 0.18, 0.34, 5.45, 2.75, colCanteraLight, colCanteraMid, {
        segsR: 20,
        rings: 36,
        groundY: baseY,
      });
    }
    // Niche between left/right pair of Salomonic columns (first tier)
    for (const nx of [-3.72, 3.72]) {
      addBaroqueNiche(poolCarved, nx, baseY + 1.8, fZ - 0.10, 1.15, 2.6, 0.56, colCanteraLight, colBasalt, { groundY: baseY });
      // Carved rosette medallion above each lower niche
      poolCarved.get(180).addLathe(
        nx,
        baseY + 4.92,
        fZ + 0.08,
        [
          [0.44, 0],
          [0.42, 0.12],
          [0.28, 0.18],
          [0.14, 0.24],
          [0.0, 0.20],
        ],
        14,
        colCanteraMid,
        { groundY: baseY }
      );
    }

    // Proud broken Baroque entablature separating Tier 1 and Tier 2
    const t2Y = baseY + 6.08;
    poolStone.get(140).addBox(0, t2Y + 0.28, fZ + 0.08, 12.6, 0.62, 1.15, colCanteraMid, { groundY: baseY });
    poolStone.get(200).addCorniceProfile(0, t2Y + 0.56, fZ + 0.64, 13.0, 0.48, null, colCanteraLight, {
      height: 0.46,
      groundY: baseY,
    });
    // Ornamental dentil frieze across Tier 1 entablature
    for (let dx = -5.8; dx <= 5.8; dx += 0.58) {
      poolCarved.get(24).addBox(dx, t2Y + 0.06, fZ + 0.62, 0.22, 0.18, 0.24, colCanteraLight, { groundY: baseY });
    }

    // Second Tier: 4 twisted Salomonic columns flanking central choir window
    const tier2ColsX = [-4.35, -2.75, 2.75, 4.35];
    for (const cx of tier2ColsX) {
      addSolomonicColumn(poolCarved, cx, t2Y + 1.0, fZ + 0.16, 0.30, 4.85, 2.5, colCanteraLight, colCanteraMid, {
        segsR: 18,
        rings: 32,
        groundY: baseY,
      });
    }
    // Second-tier saint niches
    for (const nx of [-3.55, 3.55]) {
      addBaroqueNiche(poolCarved, nx, t2Y + 2.35, fZ - 0.10, 1.05, 2.3, 0.52, colCanteraLight, colBasalt, { groundY: baseY });
    }

    // Central carved relief frame & wrought-iron balustrade around choir window
    poolCarved.get(140).addBox(0, t2Y + 1.45, fZ + 0.10, 3.6, 0.42, 0.55, colCanteraMid, { groundY: baseY });
    poolCarved.get(240).addArch(0, t2Y + 2.1, fZ + 0.12, 3.6, 3.0, 0.56, 0.38, 20, colCanteraLight, {
      keystone: true,
      groundY: baseY,
    });
    for (let bx = -1.4; bx <= 1.41; bx += 0.28) {
      poolDark.get(36).addCylinder(bx, t2Y + 1.66, fZ + 0.28, 0.032, 0.032, 0.72, 6, colIron, { groundY: baseY });
    }
    poolDark.get(24).addBox(0, t2Y + 2.38, fZ + 0.28, 3.05, 0.07, 0.09, colIron, { groundY: baseY });

    // Flanking carved pilasters across outer bays of main facade
    for (const px of [-9.8, -7.2, 7.2, 9.8]) {
      poolCarved.get(80).addBox(px, baseY + 7.2, 14.12, 0.78, 14.2, 0.42, colCanteraMid, { groundY: baseY });
      poolCarved.get(60).addBox(px, baseY + 14.4, 14.16, 1.02, 0.38, 0.54, colCanteraLight, { groundY: baseY });
    }
    // Carved Baroque balustrade along bell tower belfry deck (X=8.1, Z=11.4, Y=23.62)
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      for (let t = -1.8; t <= 1.81; t += 0.45) {
        const bx = 8.1 + t * cy + 2.32 * sy;
        const bz = 11.4 - t * sy + 2.32 * cy;
        poolCarved.get(120).addLathe(
          bx,
          23.52,
          bz,
          [
            [0.10, 0],
            [0.07, 0.14],
            [0.11, 0.34],
            [0.06, 0.58],
            [0.10, 0.72],
          ],
          8,
          colCanteraLight
        );
      }
      const rx = 8.1 + 2.32 * sy;
      const rz = 11.4 + 2.32 * cy;
      poolCarved.get(28).addBox(rx, 24.28, rz, 4.6, 0.14, 0.24, colCanteraMid, { yaw });
    }

    // Soaring Baroque mixtilinear remate / pediment gable above main cornice (Y = 15.6 -> 21.8)
    const remY = 15.6;
    poolStone.get(120).addBox(0, remY + 1.85, 13.75, 10.6, 3.7, 1.12, colCanteraLight, { groundY: baseY });
    poolCarved.get(220).addArch(0, remY + 1.2, 13.86, 5.2, 4.1, 1.28, 0.62, 16, colCanteraMid, {
      keystone: true,
      groundY: baseY,
    });
    // Flanking curved Baroque volute scrolls tying the remate to the main cornice
    addVoluteScroll(poolCarved, -4.9, remY + 0.15, 13.82, 3.8, 3.55, 0.95, colCanteraMid, { dirX: -1, tubeRadius: 0.28, groundY: baseY });
    addVoluteScroll(poolCarved, 4.9, remY + 0.15, 13.82, 3.8, 3.55, 0.95, colCanteraMid, { dirX: 1, tubeRadius: 0.28, groundY: baseY });

    // Central niche inside the upper pediment
    addBaroqueNiche(poolCarved, 0, remY + 1.9, 14.32, 1.65, 2.55, 0.65, colCanteraLight, colBasalt, { groundY: baseY });
    // Crown cross pedestal & finial atop pediment
    addPinaculo(poolCarved, 0, remY + 5.15, 13.85, 1.35, 2.6, colCanteraLight, colCanteraMid, { groundY: baseY });

    // Signature sculpted Baroque corner pinaculos along facade skyline
    for (const px of [-10.4, -7.2, -4.8, 4.8, 10.4]) {
      addPinaculo(poolCarved, px, 15.65, 13.85, 0.92, 2.55, colCanteraLight, colCanteraMid, { groundY: baseY });
    }

    // Famous Templo de Santa Monica corner niche (San Cristobal) on +X/+Z corner!
    addBaroqueNiche(poolCarved, 11.15, baseY + 5.6, 13.95, 1.65, 3.4, 0.72, colCanteraLight, colBasalt, {
      yaw: Math.PI * 0.25,
      groundY: baseY,
    });
    // Decorative scalloped halo above corner niche
    poolStone.get(100).addSphere(11.35, baseY + 9.25, 14.15, 0.75, 0.55, 0.75, 6, 10, colCanteraMid, { groundY: baseY });

    // Warm-amber night-ready uplight strips washing the Salomonic columns
    for (const lx of [-4.6, -2.85, 2.85, 4.6]) {
      poolAmber.get(24).addBox(lx, baseY + 0.12, fZ + 0.56, 0.56, 0.06, 0.14, colAmber, { groundY: baseY });
      poolAmber.get(24).addBox(lx, t2Y + 0.98, fZ + 0.54, 0.52, 0.06, 0.12, colOrange, { groundY: baseY });
    }
    // Warm-amber facade linear accent strip under main cornice
    poolAmber.get(40).addBox(0, 15.42, 14.28, 18.8, 0.08, 0.10, colAmber, { groundY: baseY });

    const idx = scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index });
    nodeMap.set("Sculpted_Facade_Or_Colonade", idx);
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (choir rose window, side clerestory windows, drum windows)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolStone = createPrimPool(grp, matCanteraCarved, "window_stone_frames");
    const poolFrame = createPrimPool(grp, matBasaltIron, "window_bronze_muntins");
    const poolGlass = createPrimPool(grp, matAmberGlass, "window_amber_glazing");

    const baseY = 0.64;

    // Central front choir window (recessed octagonal/arched rose glazing above entrance_main)
    addArchedWindow(poolStone, poolFrame, poolGlass, 0, baseY + 8.3, 14.08, 2.65, 2.65, 0.45, 0, colCanteraMid, colIron, colAmber, {
      groundY: baseY,
    });
    // Flanking front blind/stained lancet windows
    for (const wx of [-8.4, 8.4]) {
      addArchedWindow(poolStone, poolFrame, poolGlass, wx, baseY + 6.4, 14.06, 1.55, 2.65, 0.36, 0, colCanteraMid, colIron, colAmber, {
        groundY: baseY,
      });
    }

    // Side clerestory arched windows along both -X and +X nave walls
    for (const side of [-1, 1]) {
      const yaw = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const wx = side * 10.82;
      for (const wz of [8.0, 3.6, -0.8, -5.2, -9.6]) {
        addArchedWindow(poolStone, poolFrame, poolGlass, wx, baseY + 9.4, wz, 1.95, 2.75, 0.42, yaw, colCanteraMid, colIron, colAmber, {
          groundY: baseY,
        });
      }
      // Lower side chapel small arched windows
      for (const wz of [-2.2, -6.2, -10.2]) {
        addArchedWindow(poolStone, poolFrame, poolGlass, side * 13.02, baseY + 4.4, wz, 1.25, 1.9, 0.32, yaw, colCanteraMid, colIron, colAmber, {
          groundY: baseY,
        });
      }
    }

    // Rear apse tall stained-glass window
    addArchedWindow(poolStone, poolFrame, poolGlass, 0, baseY + 5.8, -21.02, 1.85, 3.2, 0.36, Math.PI, colCanteraMid, colIron, colAmber, {
      groundY: baseY,
    });

    // Octagonal cupola drum arched windows (8 sides around X=0, Z=-7.2)
    const dX = 0.0;
    const dZ = -7.2;
    const dR = 4.95;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const wx = dX + Math.sin(a) * dR;
      const wz = dZ + Math.cos(a) * dR;
      addArchedWindow(poolStone, poolFrame, poolGlass, wx, 16.4, wz, 1.32, 2.05, 0.28, a, colCanteraMid, colIron, colAmber, {
        groundY: 15.6,
      });
    }

    const idx = scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index });
    nodeMap.set("Recessed_Glazing_And_Frames", idx);
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (wrapped moldings, dentils, merlons, cresting)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolTrim = createPrimPool(grp, matCanteraCarved, "cornice_moldings");
    const poolStone = createPrimPool(grp, matCanteraLight, "parapet_merlons");

    // Continuous wrapped main roofline cornice around nave mass
    poolTrim.get(360).addCorniceProfile(0, 15.1, -0.7, 22.0, 0.56, null, colCanteraMid, {
      wrapRect: [21.6, 27.6],
      height: 0.68,
      groundY: 0.64,
    });

    // Raised stone parapet wall surrounding roof perimeter
    const parY = 16.12;
    poolStone.get(160).addBox(0, parY, -14.2, 21.8, 0.92, 0.55, colCanteraLight, { groundY: 15.6 });
    for (const side of [-1, 1]) {
      poolStone.get(120).addBox(side * 10.65, parY, -0.7, 0.55, 0.92, 27.2, colCanteraLight, { groundY: 15.6 });
    }

    // Colonial dentil corbel blocks beneath side & front cornices
    const mD = poolTrim.get(1600);
    for (let x = -10.2; x <= 10.2; x += 0.68) {
      mD.addBox(x, 14.95, 14.12, 0.28, 0.26, 0.34, shadeColor(colCanteraMid, 0.92), { groundY: 0.64 });
      mD.addBox(x, 14.95, -15.12, 0.28, 0.26, 0.34, shadeColor(colCanteraMid, 0.92), { groundY: 0.64 });
    }
    for (const side of [-1, 1]) {
      for (let z = -13.8; z <= 13.4; z += 0.68) {
        mD.addBox(side * 10.95, 14.95, z, 0.34, 0.26, 0.28, shadeColor(colCanteraMid, 0.92), { groundY: 0.64 });
      }
    }

    // Carved Colonial stepped roof merlons (almenas) along side parapets
    for (const side of [-1, 1]) {
      for (let z = -12.6; z <= 10.2; z += 2.85) {
        poolTrim.get(40).addBox(side * 10.65, 16.78, z, 0.64, 0.42, 0.92, colCanteraMid, { groundY: 15.6 });
        poolStone.get(40).addBox(side * 10.65, 17.12, z, 0.44, 0.28, 0.56, colCanteraLight, { groundY: 15.6 });
      }
    }

    const idx = scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index });
    nodeMap.set("Cornice_And_Parapet_Trim", idx);
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (tiled nave roof, media naranja cupola, bell tower dome, cross)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolTile = createPrimPool(grp, matTerracotta, "roof_terracotta_tiles");
    const poolStone = createPrimPool(grp, matCanteraLight, "cupola_drum_stone");
    const poolTrim = createPrimPool(grp, matCanteraCarved, "cupola_ribs_trim");
    const poolBronze = createPrimPool(grp, matBronze, "roof_cross_finials");
    const poolAmber = createPrimPool(grp, matWarmAmberOled, "cupola_lantern_glow");

    // Pitched terracotta barrel-tile nave roof behind front remate
    poolTile.get(16000).addPitchedTileRoof(0, 15.6, -0.4, 19.6, 2.35, 25.0, colTerracottaBright, {
      overhang: 0.45,
      tilePitch: 0.62,
      maxCourses: 34,
      ridgeAlong: "z",
      groundY: 15.6,
    });

    // Side wing terracotta roofs
    for (const side of [-1, 1]) {
      poolTile.get(4000).addPitchedTileRoof(side * 11.9, 10.45, -6.2, 2.1, 0.62, 14.4, colTerracotta, {
        singleSlope: true,
        overhang: 0.25,
        tilePitch: 0.68,
        maxCourses: 18,
        groundY: 10.4,
      });
    }

    // Iconic Octagonal Baroque Cupola (Media Naranja) centered over crossing (X=0, Z=-7.2)
    const cx = 0.0;
    const cz = -7.2;
    // Drum base plinth & octagonal drum (15.6 -> 19.6)
    poolStone.get(220).addCylinder(cx, 15.6, cz, 5.4, 5.2, 0.85, 8, colCanteraMid, { phase: Math.PI / 8, groundY: 15.6 });
    poolStone.get(260).addCylinder(cx, 16.45, cz, 5.05, 5.05, 3.05, 8, colCanteraLight, { phase: Math.PI / 8, groundY: 15.6 });
    // Corner drum pilasters
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const px = cx + Math.sin(a) * 5.1;
      const pz = cz + Math.cos(a) * 5.1;
      poolTrim.get(60).addCylinder(px, 16.45, pz, 0.26, 0.24, 3.05, 8, colCanteraMid, { groundY: 15.6 });
    }
    poolTrim.get(180).addCylinder(cx, 19.45, cz, 5.45, 5.55, 0.42, 8, colCanteraMid, { phase: Math.PI / 8, groundY: 15.6 });

    // Terracotta gored dome with raised stone ribs (19.87 -> 24.55)
    addGoredDome(poolTile, poolTrim, cx, 19.87, cz, 5.0, 4.68, 8, colTerracottaBright, colCanteraLight, {
      rings: 18,
      groundY: 15.6,
    });

    // Cupola lantern (linternilla: 24.4 -> 26.8)
    poolStone.get(180).addCylinder(cx, 24.4, cz, 1.38, 1.38, 1.65, 8, colCanteraLight, { phase: Math.PI / 8, groundY: 24.0 });
    poolAmber.get(100).addCylinder(cx, 24.75, cz, 0.96, 0.96, 0.95, 8, colAmber, { groundY: 24.0 });
    poolTile.get(200).addLathe(
      cx,
      26.05,
      cz,
      [
        [1.52, 0],
        [1.22, 0.35],
        [0.65, 0.78],
        [0.22, 1.05],
        [0.0, 1.18],
      ],
      10,
      colTerracottaBright,
      { groundY: 24.0 }
    );
    // Bronze orb & cross atop cupola lantern (reaching Y = 27.95m)
    poolBronze.get(120).addSphere(cx, 27.25, cz, 0.16, 0.16, 0.16, 6, 8, colBronze);
    poolBronze.get(40).addBox(cx, 27.62, cz, 0.09, 0.72, 0.09, colBronze);
    poolBronze.get(40).addBox(cx, 27.72, cz, 0.46, 0.08, 0.09, colBronze);

    // Bell Tower Domelet (Campanario, X=8.1, Z=11.4, Y = 23.7 -> 27.95m)
    const tx = 8.1;
    const tz = 11.4;
    poolStone.get(120).addCylinder(tx, 23.7, tz, 2.15, 2.05, 0.65, 8, colCanteraLight, { phase: Math.PI / 8 });
    addGoredDome(poolTile, poolTrim, tx, 24.35, tz, 2.05, 2.15, 8, colTerracottaBright, colCanteraLight, { rings: 12 });
    poolBronze.get(120).addSphere(tx, 26.62, tz, 0.18, 0.18, 0.18, 6, 8, colBronze);
    poolBronze.get(40).addBox(tx, 27.28, tz, 0.10, 1.28, 0.10, colBronze);
    poolBronze.get(40).addBox(tx, 27.46, tz, 0.78, 0.10, 0.10, colBronze);
    // 4 Corner pinnacles on bell tower deck
    for (const dx of [-2.18, 2.18]) {
      for (const dz of [-2.18, 2.18]) {
        addPinaculo(poolTrim, tx + dx, 23.74, tz + dz, 0.56, 1.65, colCanteraLight, colCanteraMid);
      }
    }

    // Screened rooftop HVAC / maintenance enclosure tucked cleanly on rear azotea (invisible from street)
    poolTrim.get(120).addBox(-6.6, 16.25, -11.4, 2.8, 1.15, 2.2, colBasalt, { groundY: 15.6 });
    poolStone.get(60).addBox(-6.6, 16.9, -11.4, 2.95, 0.16, 2.35, colCanteraMid, { groundY: 15.6 });

    const idx = scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index });
    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", idx);
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (off-asphalt tree pits, cast-iron bollards, benches, lamps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolIron = createPrimPool(grp, matBasaltIron, "plaza_iron_props");
    const poolStone = createPrimPool(grp, matCanteraLight, "plaza_benches_pits");
    const poolTree = createPrimPool(grp, matBotanical, "plaza_trees_botanical");
    const poolAmber = createPrimPool(grp, matWarmAmberOled, "plaza_lamps_amber");

    const plazaY = 0.16;

    // Cast-iron Guadalajara bollards along front street curb (never blocking crosswalk ramp!)
    for (let x = -15.0; x <= 15.0; x += 2.5) {
      if (Math.abs(x) < 2.4) continue;
      poolIron.get(100).addLathe(
        x,
        plazaY,
        18.92,
        [
          [0.14, 0],
          [0.12, 0.12],
          [0.095, 0.18],
          [0.09, 0.72],
          [0.12, 0.80],
          [0.09, 0.88],
          [0.0, 0.94],
        ],
        10,
        colIron
      );
    }

    // Heritage wrought-iron streetlamps with warm amber OLED globes
    const lampCoords = [
      [-12.2, 17.6],
      [-5.6, 17.6],
      [5.6, 17.6],
      [12.2, 17.6],
      [-14.6, 7.2],
      [14.6, 7.2],
      [-14.6, -6.4],
      [14.6, -6.4],
    ];
    for (const [lx, lz] of lampCoords) {
      addHeritageLamp(poolIron, poolAmber, lx, plazaY, lz, 4.7);
    }

    // Carved cantera plaza benches facing the atrium & main portal
    addPlazaBench(poolStone, poolIron, -8.8, plazaY, 17.2, 0.0);
    addPlazaBench(poolStone, poolIron, 8.8, plazaY, 17.2, 0.0);
    addPlazaBench(poolStone, poolIron, -14.2, plazaY, 1.5, Math.PI * 0.5);
    addPlazaBench(poolStone, poolIron, 14.2, plazaY, 1.5, -Math.PI * 0.5);

    // Off-asphalt recessed tree pits strictly on 0.16m banqueta (NEVER on asphalt!)
    const treePositions = [
      [-13.8, 16.2, 4101, 5.8],
      [13.8, 16.2, 4102, 5.5],
      [-15.2, -1.8, 4103, 6.2],
      [15.2, -1.8, 4104, 6.0],
      [-14.8, -14.8, 4105, 5.9],
      [14.8, -14.8, 4106, 5.7],
    ];
    for (const [tx, tz, seed, h] of treePositions) {
      // Square raised stone tree pit border
      poolStone.get(140).addBox(tx, plazaY + 0.12, tz, 2.2, 0.24, 2.2, colCanteraMid, { groundY: plazaY });
      poolIron.get(40).addBox(tx, plazaY + 0.22, tz, 1.85, 0.06, 1.85, shadeColor(colBark, 0.58), { groundY: plazaY });
      poolTree.get(2800).addTreeCluster(tx, plazaY + 0.22, tz, 1, 0.0, h, colBark, seed % 2 === 0 ? colJade : colFoliage, {
        seed,
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 10,
        groundY: plazaY,
      });
    }

    // Small sculpted ornamental planters flanking the grand front steps
    for (const side of [-1, 1]) {
      const px = side * 6.95;
      const pz = 15.15;
      poolStone.get(140).addLathe(
        px,
        plazaY,
        pz,
        [
          [0.42, 0],
          [0.46, 0.18],
          [0.34, 0.34],
          [0.54, 0.72],
          [0.62, 0.86],
          [0.54, 0.94],
          [0.0, 0.88],
        ],
        12,
        colTerracotta
      );
      poolTree.get(320).addSphere(px, plazaY + 1.18, pz, 0.48, 0.38, 0.48, 7, 10, colJade);
    }

    const idx = scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index });
    nodeMap.set("Plaza_Bollards_Trees_Lamps", idx);
  }

  // Root node strictly named from WORK_QUEUE.json requiredParts (no mesh on root, no duplicate names)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNames = [];
  for (const part of entry.requiredParts) {
    if (part !== rootName) childNames.push(part);
  }
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }
  const childIndices = childNames.map((n) => {
    const id = nodeMap.get(n);
    if (id === undefined) {
      throw new Error(`Missing required child node: ${n}`);
    }
    return id;
  });

  scene.addNode({
    name: rootName,
    children: childIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const parts = [rootName, ...childNames];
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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 14,
        widthM: 3.6,
        heightM: 4.6,
        hollowDepthM: 5.8,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[BUILT] ${entry.id}: ${stats.triangles} tris | ${stats.kb} KB | nodes=${stats.nodes} | minY=${stats.bboxMin[1]} maxY=${stats.bboxMax[1]}`);
}

buildL138();
