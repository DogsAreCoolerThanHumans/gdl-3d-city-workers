#!/usr/bin/env node
/**
 * Wave-8 Interior Shard Builder: I55
 * Lobby Hotel Riu Guadalajara Mirador (Av. Adolfo Lopez Mateos Sur)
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
const SHARD_ID = "I55";
const BUILDER_NAME = "build_I55.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Adolfo Lopez Mateos Sur";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? []);
  const entry = items.find((s) => s && s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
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

function addWallSegX(pool, x0, x1, y0, y1, zCenter, thickness, col, opts = {}) {
  const sx = x1 - x0;
  const sy = y1 - y0;
  if (sx <= 0.01 || sy <= 0.01) return;
  pool.get(32).addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, zCenter, sx, sy, thickness, col, opts);
}

function addWallSegZ(pool, z0, z1, y0, y1, xCenter, thickness, col, opts = {}) {
  const sz = z1 - z0;
  const sy = y1 - y0;
  if (sz <= 0.01 || sy <= 0.01) return;
  pool.get(32).addBox(xCenter, (y0 + y1) * 0.5, (z0 + z1) * 0.5, thickness, sy, sz, col, opts);
}

function addMoldedArchSpan(pool, cx, ySpring, cz, span, rise, depth, thickness, segs, col, axis = "X", opts = {}) {
  const rx = span * 0.5;
  const ry = rise;
  const mb = pool.get((segs + 1) * 16);
  const hw = thickness * 0.5;
  const hd = depth * 0.5;
  const groundY = opts.groundY ?? 0.0;

  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);

    const pIn0 = [c0 * (rx - hw), s0 * (ry - hw)];
    const pOut0 = [c0 * (rx + hw), s0 * (ry + hw)];
    const pIn1 = [c1 * (rx - hw), s1 * (ry - hw)];
    const pOut1 = [c1 * (rx + hw), s1 * (ry + hw)];

    const map = (u, v, w) =>
      axis === "X" ? [cx + u, ySpring + v, cz + w] : [cx + w, ySpring + v, cz + u];

    const i0f = map(pIn0[0], pIn0[1], hd);
    const o0f = map(pOut0[0], pOut0[1], hd);
    const i1f = map(pIn1[0], pIn1[1], hd);
    const o1f = map(pOut1[0], pOut1[1], hd);

    const i0b = map(pIn0[0], pIn0[1], -hd);
    const o0b = map(pOut0[0], pOut0[1], -hd);
    const i1b = map(pIn1[0], pIn1[1], -hd);
    const o1b = map(pOut1[0], pOut1[1], -hd);

    const aoOpts = { groundY, aoStrength: 0.28 };
    mb.addFlatQuad(i0f, o0f, o1f, i1f, col, aoOpts);
    mb.addFlatQuad(o0b, i0b, i1b, o1b, col, aoOpts);
    mb.addFlatQuad(o0f, o0b, o1b, o1f, shadeColor(col, 1.03), aoOpts);
    mb.addFlatQuad(i0b, i0f, i1f, i1b, shadeColor(col, 0.86), aoOpts);
  }
}

function addArchedWindowBayX(stonePool, brassPool, glassPool, cx, y0, y1, z, width, colFrame, colBrass, colGlass) {
  const hw = width * 0.5;
  const h = y1 - y0;
  const archR = hw * 0.78;
  const ySpring = y1 - archR - 0.35;

  // Frame sill & jambs
  stonePool.get(32).addBox(cx, y0 + 0.14, z, width, 0.28, 0.72, colFrame, { groundY: 0 });
  stonePool.get(32).addBox(cx - hw + 0.2, (y0 + y1) * 0.5, z, 0.4, h, 0.68, colFrame, { groundY: 0 });
  stonePool.get(32).addBox(cx + hw - 0.2, (y0 + y1) * 0.5, z, 0.4, h, 0.68, colFrame, { groundY: 0 });

  // Recessed warm tinted glass pane
  const paneW = width - 0.82;
  const paneH = h - 0.58;
  glassPool.get(32).addBox(cx, y0 + 0.28 + paneH * 0.5, z, paneW, paneH, 0.08, colGlass, { groundY: 0 });

  // Bronze vertical mullions
  const numVert = 3;
  for (let i = 1; i < numVert; i++) {
    const mx = cx - paneW * 0.5 + (paneW * i) / numVert;
    brassPool.get(32).addBox(mx, y0 + 0.28 + paneH * 0.5, z, 0.09, paneH, 0.16, colBrass, { groundY: 0 });
  }
  // Bronze horizontal transoms
  for (const frac of [0.32, 0.62, 0.86]) {
    const ty = y0 + 0.28 + paneH * frac;
    brassPool.get(32).addBox(cx, ty, z, paneW, 0.09, 0.16, colBrass, { groundY: 0 });
  }

  // Sculpted decorative interior arch surround
  addMoldedArchSpan(brassPool, cx, ySpring, z, archR * 2, archR * 0.88, 0.22, 0.14, 14, colBrass, "X");
}

function addArchedWindowBayZ(stonePool, brassPool, glassPool, x, y0, y1, cz, depth, colFrame, colBrass, colGlass) {
  const hd = depth * 0.5;
  const h = y1 - y0;
  const archR = hd * 0.78;
  const ySpring = y1 - archR - 0.35;

  stonePool.get(32).addBox(x, y0 + 0.14, cz, 0.72, 0.28, depth, colFrame, { groundY: 0 });
  stonePool.get(32).addBox(x, (y0 + y1) * 0.5, cz - hd + 0.2, 0.68, h, 0.4, colFrame, { groundY: 0 });
  stonePool.get(32).addBox(x, (y0 + y1) * 0.5, cz + hd - 0.2, 0.68, h, 0.4, colFrame, { groundY: 0 });

  const paneD = depth - 0.82;
  const paneH = h - 0.58;
  glassPool.get(32).addBox(x, y0 + 0.28 + paneH * 0.5, cz, 0.08, paneH, paneD, colGlass, { groundY: 0 });

  for (let i = 1; i < 3; i++) {
    const mz = cz - paneD * 0.5 + (paneD * i) / 3;
    brassPool.get(32).addBox(x, y0 + 0.28 + paneH * 0.5, mz, 0.16, paneH, 0.09, colBrass, { groundY: 0 });
  }
  for (const frac of [0.32, 0.62, 0.86]) {
    const ty = y0 + 0.28 + paneH * frac;
    brassPool.get(32).addBox(x, ty, cz, 0.16, 0.09, paneD, colBrass, { groundY: 0 });
  }
  addMoldedArchSpan(brassPool, x, ySpring, cz, archR * 2, archR * 0.88, 0.22, 0.14, 14, colBrass, "Z");
}

function addFlutedAtriumColumn(stonePool, brassPool, cx, cz, y0, y1, rBase, colStone, colDark, colBrass) {
  const h = y1 - y0;
  // Stepped plinth
  stonePool.get(64).addBox(cx, y0 + 0.24, cz, rBase * 2.55, 0.48, rBase * 2.55, colDark, { groundY: y0 });
  stonePool.get(64).addBox(cx, y0 + 0.62, cz, rBase * 2.25, 0.28, rBase * 2.25, colStone, { groundY: y0 });
  brassPool.get(256).addRing(cx, y0 + 0.76, cz, rBase * 0.96, rBase * 1.12, 0.14, 24, colBrass, { groundY: y0 });

  // Fluted neoclassical shaft with subtle entasis
  const shaftY0 = y0 + 0.90;
  const shaftH = Math.max(0.5, h - 1.65);
  stonePool.get(2800).addCylinder(cx, shaftY0, cz, rBase, rBase * 0.91, shaftH, 24, colStone, {
    flutes: 16,
    fluteDepth: 0.08,
    rings: 4,
    entasis: 0.04,
    groundY: y0,
    aoStrength: 0.3,
  });

  // Mid-height bronze collar accent (aligned with mezzanine)
  const collarY = y0 + 5.4;
  if (collarY < y1 - 1.1) {
    brassPool.get(256).addRing(cx, collarY - 0.10, cz, rBase * 0.92, rBase * 1.07, 0.22, 24, colBrass, { groundY: y0 });
  }

  // Capital astragal, echinus & abacus
  const capY = y1 - 0.75;
  brassPool.get(256).addRing(cx, capY, cz, rBase * 0.89, rBase * 1.06, 0.14, 24, colBrass, { groundY: y0 });
  stonePool.get(400).addCylinder(cx, capY + 0.14, cz, rBase * 0.92, rBase * 1.24, 0.36, 20, colStone, { groundY: y0 });
  stonePool.get(64).addBox(cx, y1 - 0.13, cz, rBase * 2.55, 0.26, rBase * 2.55, colDark, { groundY: y0 });
}

function addCurvedBench(woodPool, stonePool, brassPool, cx, cz, yaw, colWood, colCushion, colBrass) {
  const mbW = woodPool.get(300);
  const mbS = stonePool.get(300);
  const mbB = brassPool.get(300);
  // Base plinth
  mbB.addBox(cx, 0.16, cz, 2.8, 0.24, 0.95, colBrass, { yaw, groundY: 0.04 });
  // Upholstered travertine-cream seat
  mbS.addBox(cx, 0.42, cz, 3.05, 0.28, 1.12, colCushion, { yaw, groundY: 0.04 });
  // Warm parota wood backrest + slatted ribs
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let i = -5; i <= 5; i++) {
    const lx = i * 0.26;
    const wx = cx + lx * c + (-0.42) * s;
    const wz = cz - lx * s + (-0.42) * c;
    mbW.addBox(wx, 0.76, wz, 0.14, 0.48, 0.09, colWood, { yaw, groundY: 0.04 });
  }
  const bx = cx + (-0.44) * s;
  const bz = cz + (-0.44) * c;
  mbW.addBox(bx, 0.99, bz, 2.95, 0.08, 0.18, colWood, { yaw, groundY: 0.04 });
  // Bronze armrests
  for (const side of [-1, 1]) {
    const lx = side * 1.48;
    const ax = cx + lx * c;
    const az = cz - lx * s;
    mbB.addBox(ax, 0.62, az, 0.09, 0.28, 0.92, colBrass, { yaw, groundY: 0.04 });
  }
}

function addArtPedestal(stonePool, brassPool, cx, cz, y0, seed, colStone, colDark, colBrass) {
  stonePool.get(120).addBox(cx, y0 + 0.52, cz, 0.92, 1.04, 0.92, colDark, { groundY: y0 });
  stonePool.get(120).addBox(cx, y0 + 1.08, cz, 1.06, 0.08, 1.06, colStone, { groundY: y0 });
  // Sculpted Jalisco ceramic-inspired lathe amphora / vessel in warm brass
  const profile = [
    [0.0, 0.0],
    [0.24, 0.0],
    [0.18, 0.12],
    [0.34, 0.38],
    [0.39, 0.62],
    [0.28, 0.86],
    [0.15, 1.02],
    [0.21, 1.18],
    [0.19, 1.21],
    [0.0, 1.21],
  ];
  const col = seed % 2 === 0 ? colBrass : shadeColor(colStone, 0.92);
  brassPool.get(400).addLathe(cx, y0 + 1.12, cz, profile, 18, col, { groundY: y0 });
}

function addPlanterWithPalm(stonePool, botPool, woodPool, cx, cz, y0, radius, height, seed, colPot, colBark, colLeaf) {
  const profile = [
    [0.0, 0.0],
    [radius * 0.78, 0.0],
    [radius * 0.94, 0.42],
    [radius * 1.02, 0.78],
    [radius * 0.90, 0.84],
    [0.0, 0.84],
  ];
  stonePool.get(400).addLathe(cx, y0, cz, profile, 20, colPot, { groundY: y0 });
  // Soil disc
  botPool.get(120).addCylinder(cx, y0 + 0.78, cz, radius * 0.84, radius * 0.84, 0.08, 16, colBark, { groundY: y0 });
  // Lush botanical tree cluster
  botPool.get(3800).addTreeCluster(cx, y0 + 0.82, cz, 2, radius * 0.95, height, colBark, colLeaf, {
    seed,
    trunkSegs: 8,
    canopyLatSegs: 8,
    canopyLonSegs: 10,
    groundY: y0,
  });
}

function addBistroTableSet(stonePool, brassPool, woodPool, cx, cz, y0, colMarble, colBrass, colWood) {
  brassPool.get(200).addCylinder(cx, y0, cz, 0.34, 0.14, 0.06, 16, colBrass, { groundY: y0 });
  brassPool.get(160).addCylinder(cx, y0 + 0.06, cz, 0.05, 0.05, 0.68, 12, colBrass, { groundY: y0 });
  stonePool.get(240).addCylinder(cx, y0 + 0.74, cz, 0.54, 0.54, 0.05, 20, colMarble, { groundY: y0 });
  brassPool.get(160).addRing(cx, y0 + 0.74, cz, 0.52, 0.56, 0.05, 20, colBrass, { groundY: y0 });

  for (const ang of [0, Math.PI]) {
    const chx = cx + Math.cos(ang) * 0.86;
    const chz = cz + Math.sin(ang) * 0.86;
    const yaw = -ang + Math.PI * 0.5;
    brassPool.get(120).addCylinder(chx, y0, chz, 0.22, 0.22, 0.04, 12, colBrass, { groundY: y0 });
    brassPool.get(120).addCylinder(chx, y0 + 0.04, chz, 0.035, 0.035, 0.42, 10, colBrass, { groundY: y0 });
    woodPool.get(120).addBox(chx, y0 + 0.48, chz, 0.48, 0.08, 0.46, colWood, { yaw, groundY: y0 });
    const bx = chx + Math.cos(ang) * 0.20;
    const bz = chz + Math.sin(ang) * 0.20;
    woodPool.get(120).addBox(bx, y0 + 0.74, bz, 0.48, 0.42, 0.07, colWood, { yaw, groundY: y0 });
  }
}

function addGrandStairFlight(stonePool, brassPool, glassPool, lightPool, xCenter, zBottom, zTop, yBottom, yTop, width, steps, colStone, colDark, colBrass, colGlass, colGlow) {
  const dz = (zTop - zBottom) / steps;
  const dy = (yTop - yBottom) / steps;
  const stepDepth = Math.abs(dz);
  const hw = width * 0.5;

  for (let i = 0; i < steps; i++) {
    const yc = yBottom + dy * (i + 0.5);
    const zc = zBottom + dz * (i + 0.5);
    const col = i % 2 === 0 ? colStone : shadeColor(colStone, 0.96);
    // Solid tread resting cleanly on structural riser slab
    stonePool.get(32).addBox(xCenter, yc, zc, width, dy + 0.02, stepDepth + 0.04, col, { groundY: yBottom });
    // Dark granite nosing bar
    stonePool.get(32).addBox(xCenter, yBottom + dy * (i + 1) - 0.015, zc + Math.sign(dz) * (-stepDepth * 0.46), width + 0.02, 0.035, 0.09, colDark, { groundY: yBottom });
    // Warm amber indirect step nosing glow strip
    if (i % 2 === 0) {
      lightPool.get(32).addBox(xCenter, yBottom + dy * (i + 1) - 0.045, zc + Math.sign(dz) * (-stepDepth * 0.50), width * 0.86, 0.025, 0.025, colGlow, { groundY: yBottom });
    }
  }

  // Twin sloped bronze stringers & tubular handrails + glass balustrade panels
  for (const side of [-1, 1]) {
    const sx = xCenter + side * (hw + 0.09);
    const stringerPts = [
      [sx, yBottom + 0.10, zBottom],
      [sx, yTop + 0.05, zTop],
    ];
    brassPool.get(160).addTube(stringerPts, 0.11, 8, colBrass, { groundY: yBottom });

    const railPts = [
      [sx, yBottom + 1.05, zBottom],
      [sx, yTop + 1.05, zTop],
    ];
    brassPool.get(160).addTube(railPts, 0.048, 10, colBrass, { groundY: yBottom });

    // Vertical stanchions & glass infill panels
    const postCount = 6;
    for (let p = 0; p <= postCount; p++) {
      const t = p / postCount;
      const pz = zBottom + (zTop - zBottom) * t;
      const py = yBottom + (yTop - yBottom) * t;
      brassPool.get(40).addBox(sx, py + 0.52, pz, 0.06, 1.04, 0.06, colBrass, { groundY: yBottom });
      if (p < postCount) {
        const tMid = (p + 0.5) / postCount;
        const gz = zBottom + (zTop - zBottom) * tMid;
        const gy = yBottom + (yTop - yBottom) * tMid + 0.56;
        glassPool.get(32).addBox(sx, gy, gz, 0.03, 0.78, Math.abs(zTop - zBottom) / postCount - 0.08, colGlass, { groundY: yBottom });
      }
    }
  }
}

function buildI55() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I55_Lobby_Hotel_Riu_Guadalajara_Mirador");

  // Strictly Zero-Blue Warm Luxury Guadalajara PBR Materials
  const matTravertine = scene.addMaterial("Travertino_Cantera_Mirador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.52,
    doubleSided: true,
  });
  const matDarkGranite = scene.addMaterial("Granito_Cafe_Oscuro_Mirador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.34,
  });
  const matParotaWood = scene.addMaterial("Madera_Parota_Guadalajara", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.46,
    doubleSided: true,
  });
  const matChampagneBrass = scene.addMaterial("Laton_Bronce_Mirador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Mirador", {
    baseColorFactor: [0.42, 0.33, 0.22, 0.62],
    metallicFactor: 0.20,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Agave_Palmas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminaria_Cove_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.12,
    emissiveFactor: [0.98, 0.56, 0.14],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Color Palette (from WORK_QUEUE.json + companions)
  const colTravertine = hexToLinear("#DCD6CC");
  const colIvory = hexToLinear("#EAE3D7");
  const colCantera = hexToLinear("#A69B8D");
  const colDarkStone = hexToLinear("#524D47");
  const colBasalt = hexToLinear("#38332E");
  const colBrass = hexToLinear("#D8914E");
  const colAgedBronze = hexToLinear("#8C5D32");
  const colParota = hexToLinear("#785234");
  const colEmerald = hexToLinear("#2D6A4F");
  const colLeafWarm = hexToLinear("#3F7A52");
  const colTerracotta = hexToLinear("#B65E32");
  const colAmberOled = hexToLinear("#FF6B00");
  const colAmberGlow = hexToLinear("#FFB74D");
  const colTactile = hexToLinear("#E09F3E");
  const colGlassTint = hexToLinear("#A88760");

  // Layout Constants (44m x 14m x 38m, centered XZ (0,0), minY = 0.000)
  const W_HALF = 21.2; // main walls at X = ±21.2 (exterior details reach ±22.0)
  const Z_FRONT = 15.2; // front facade wall at Z = +15.2 (+Z street front)
  const Z_BACK = -15.2; // mirador rear wall at Z = -15.2
  const FLOOR_TOP = 0.04; // flush walkable slab resting at Y=0.000
  const MEZZ_Y = 5.4;
  const MEZZ_THICK = 0.38;
  const CEIL_Y = 12.6;
  const ROOF_MAX = 14.0;

  const nodeMap = new Map();

  // ------------------------------------------------------------------
  // 1. Walkable_Floor_Slab_Y0 (+ exterior 0.16m raised banqueta)
  // ------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolStone = createPrimPool(grp, matTravertine, "floor_stone");
    const poolDark = createPrimPool(grp, matDarkGranite, "floor_dark");
    const poolBrass = createPrimPool(grp, matChampagneBrass, "floor_brass");
    const poolTact = createPrimPool(grp, matTravertine, "floor_tactile");

    // Main base interior floor slab resting EXACTLY at Y=0.000
    poolStone.get(64).addBox(0, FLOOR_TOP * 0.5, 0, 43.2, FLOOR_TOP, 31.2, colTravertine, { groundY: 0, aoStrength: 0.12 });

    // Exterior front street apron + side 0.16m raised banquetas (Z: 15.2 .. 19.0)
    // Flush central walkable entry apron (|X| <= 4.6) so entrance_main has zero step barrier!
    poolDark.get(32).addBox(0, 0.02, 17.1, 9.2, 0.04, 3.8, colCantera, { groundY: 0 });
    // Flush recessed brass threshold strip right across the portal
    poolBrass.get(32).addBox(0, 0.041, Z_FRONT, 5.8, 0.012, 0.34, colBrass, { groundY: 0 });

    // Raised 0.16m concrete banquetas flanking the central entry apron
    for (const side of [-1, 1]) {
      const bx = side * 13.3; // covers 4.6..22.0
      poolStone.get(32).addBox(bx, 0.08, 17.1, 17.4, 0.16, 3.8, colCantera, { groundY: 0 });
      // Beveled curb lip along Z=19.0
      poolDark.get(32).addBox(bx, 0.085, 18.92, 17.4, 0.17, 0.16, colDarkStone, { groundY: 0 });
      // Subtle amber-yellow tactile warning strip at curb corner & portal flank
      for (let t = 0; t < 6; t++) {
        poolTact.get(32).addBox(side * (4.95 + t * 0.32), 0.168, 18.45, 0.22, 0.016, 0.56, colTactile, { groundY: 0 });
      }
      // Side sloped ADA ramp pad transitioning from apron (Y=0.04) to banqueta (Y=0.16)
      const xA = side * 4.6;
      const xB = side * 5.6;
      const mb = poolTact.get(16);
      const p0 = [xA, 0.04, 15.6], p1 = [xA, 0.04, 18.8], p2 = [xB, 0.16, 18.8], p3 = [xB, 0.16, 15.6];
      if (side > 0) mb.addFlatQuad(p0, p1, p2, p3, colTactile, { groundY: 0 });
      else mb.addFlatQuad(p3, p2, p1, p0, colTactile, { groundY: 0 });
    }

    // Rear Mirador exterior terrace floor (Z: -19.0 .. -15.2) flush at Y=0.04
    poolStone.get(32).addBox(0, FLOOR_TOP * 0.5, -17.1, 43.2, FLOOR_TOP, 3.8, colCantera, { groundY: 0 });
    poolDark.get(32).addBox(0, 0.08, -18.92, 43.2, 0.16, 0.16, colDarkStone, { groundY: 0 });

    // Geometric polished marble tile grid inlays across the walkable floor
    for (let ix = -4; ix <= 4; ix++) {
      const gx = ix * 4.8;
      poolDark.get(32).addBox(gx, FLOOR_TOP + 0.002, 0, 0.18, 0.006, 29.6, colDarkStone, { groundY: 0 });
    }
    for (let iz = -3; iz <= 3; iz++) {
      const gz = iz * 4.4;
      poolDark.get(32).addBox(0, FLOOR_TOP + 0.002, gz, 41.6, 0.006, 0.18, colDarkStone, { groundY: 0 });
    }

    // Grand central atrium compass-rose marble & brass medallion rings (X=0, Z=0)
    poolDark.get(400).addRing(0, FLOOR_TOP, 0, 5.1, 5.65, 0.008, 40, colDarkStone, { groundY: 0 });
    poolBrass.get(400).addRing(0, FLOOR_TOP + 0.001, 0, 4.95, 5.1, 0.009, 40, colBrass, { groundY: 0 });
    poolStone.get(400).addRing(0, FLOOR_TOP + 0.001, 0, 2.55, 4.95, 0.007, 40, colIvory, { groundY: 0 });
    poolBrass.get(400).addRing(0, FLOOR_TOP + 0.002, 0, 2.40, 2.55, 0.010, 36, colBrass, { groundY: 0 });
    poolDark.get(400).addRing(0, FLOOR_TOP + 0.002, 0, 0.90, 2.40, 0.008, 32, shadeColor(colCantera, 0.85), { groundY: 0 });
    poolBrass.get(300).addCylinder(0, FLOOR_TOP + 0.002, 0, 0.88, 0.88, 0.010, 28, colBrass, { groundY: 0 });

    // Radial compass rays on central medallion
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const rx = Math.cos(a) * 3.7;
      const rz = Math.sin(a) * 3.7;
      poolBrass.get(32).addBox(rx, FLOOR_TOP + 0.003, rz, 2.1, 0.008, 0.08, colBrass, { yaw: -a, groundY: 0 });
    }

    // Clear 3.2m-wide N-S and E-W circulation runner inlays leading to every open portal
    for (const sx of [-1.85, 1.85]) {
      poolBrass.get(32).addBox(sx, FLOOR_TOP + 0.003, 10.2, 0.09, 0.008, 9.6, colBrass, { groundY: 0 });
      poolBrass.get(32).addBox(sx, FLOOR_TOP + 0.003, -10.2, 0.09, 0.008, 9.6, colBrass, { groundY: 0 });
    }
    for (const sz of [-1.85, 1.85]) {
      poolBrass.get(32).addBox(-13.2, FLOOR_TOP + 0.003, sz, 15.2, 0.008, 0.09, colBrass, { groundY: 0 });
      poolBrass.get(32).addBox(13.2, FLOOR_TOP + 0.003, sz, 15.2, 0.008, 0.09, colBrass, { groundY: 0 });
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // ------------------------------------------------------------------
  // 2. entrance_main (TRUE OPEN street-aligned +Z portal, >=5.6m wide)
  // ------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matTravertine, "ent_stone");
    const poolDark = createPrimPool(grp, matDarkGranite, "ent_dark");
    const poolBrass = createPrimPool(grp, matChampagneBrass, "ent_brass");
    const poolWood = createPrimPool(grp, matParotaWood, "ent_wood");
    const poolGlass = createPrimPool(grp, matWarmGlass, "ent_glass");
    const poolGlow = createPrimPool(grp, matWarmOled, "ent_glow");

    const portalW = 5.6;
    const portalH = 4.6;
    const vestDepth = 6.2; // hollow walkable depth from Z=15.2 inward to Z=9.0

    // Grand porte-cochere / marquee canopy projecting south over the apron (Z=15.2..18.8)
    poolDark.get(64).addBox(0, portalH + 0.56, 17.0, 10.6, 0.58, 3.8, colDarkStone, { groundY: 0 });
    poolBrass.get(64).addBox(0, portalH + 0.25, 17.0, 10.8, 0.14, 3.96, colBrass, { groundY: 0 });
    poolBrass.get(64).addBox(0, portalH + 0.87, 17.0, 10.8, 0.10, 3.96, colBrass, { groundY: 0 });
    // Fluted parota wood marquee soffit slats
    for (let i = -9; i <= 9; i++) {
      poolWood.get(32).addBox(i * 0.5, portalH + 0.21, 17.0, 0.22, 0.08, 3.4, colParota, { groundY: 0 });
    }
    // Recessed warm amber OLED canopy downlight rings
    for (const lx of [-3.2, 0, 3.2]) {
      poolGlow.get(200).addRing(lx, portalH + 0.16, 17.2, 0.22, 0.34, 0.04, 18, colAmberGlow, { groundY: 0 });
      poolBrass.get(200).addRing(lx, portalH + 0.165, 17.2, 0.34, 0.42, 0.05, 18, colBrass, { groundY: 0 });
    }

    // Twin monumental porte-cochere piers OUTSIDE the 5.6m clear path (at X = ±4.25, Z = 18.2)
    for (const side of [-1, 1]) {
      const px = side * 4.25;
      poolDark.get(40).addBox(px, 0.38, 18.2, 0.96, 0.76, 0.96, colDarkStone, { groundY: 0 });
      poolStone.get(900).addCylinder(px, 0.76, 18.2, 0.34, 0.32, portalH - 0.56, 18, colTravertine, {
        flutes: 12,
        fluteDepth: 0.07,
        groundY: 0,
      });
      poolBrass.get(200).addRing(px, portalH + 0.05, 18.2, 0.30, 0.44, 0.16, 20, colBrass, { groundY: 0 });
      // Exterior bollards with warm amber OLED collars framing the driveway apron
      for (const bx of [side * 3.4, side * 5.8, side * 8.2]) {
        poolDark.get(160).addCylinder(bx, bx === side * 3.4 ? 0.04 : 0.16, 18.65, 0.11, 0.10, 0.92, 12, colBasalt, { groundY: 0 });
        poolGlow.get(160).addCylinder(bx, (bx === side * 3.4 ? 0.04 : 0.16) + 0.74, 18.65, 0.105, 0.105, 0.10, 12, colAmberOled, { groundY: 0 });
        poolBrass.get(160).addCylinder(bx, (bx === side * 3.4 ? 0.04 : 0.16) + 0.84, 18.65, 0.112, 0.09, 0.08, 12, colBrass, { groundY: 0 });
      }
    }

    // Sculpted doorway jambs flanking the HOLLOW 5.6m opening (X = ±3.08, Z = 14.5..15.5)
    for (const side of [-1, 1]) {
      const jx = side * (portalW * 0.5 + 0.28);
      poolDark.get(32).addBox(jx, portalH * 0.5, Z_FRONT, 0.56, portalH, 1.15, colDarkStone, { groundY: 0 });
      poolBrass.get(32).addBox(side * (portalW * 0.5 + 0.03), portalH * 0.5, Z_FRONT, 0.07, portalH, 1.22, colBrass, { groundY: 0 });
      poolGlow.get(32).addBox(side * (portalW * 0.5 + 0.01), portalH * 0.5, Z_FRONT + 0.56, 0.04, portalH - 0.3, 0.04, colAmberGlow, { groundY: 0 });

      // Open bronze-and-glass pivot door leaves swung wide open to the sides (never blocking!)
      const leafX = side * (portalW * 0.5 - 0.12);
      poolGlass.get(32).addBox(leafX, 2.05, Z_FRONT - 1.05, 0.06, 3.9, 1.35, colGlassTint, { groundY: 0 });
      poolBrass.get(32).addBox(leafX, 0.12, Z_FRONT - 1.05, 0.10, 0.18, 1.42, colBrass, { groundY: 0 });
      poolBrass.get(32).addBox(leafX, 3.96, Z_FRONT - 1.05, 0.10, 0.16, 1.42, colBrass, { groundY: 0 });

      // Hollow walkable vestibule inner side pilasters (Z = 9.0..15.2, keeping full 5.6m width open!)
      poolStone.get(32).addBox(side * (portalW * 0.5 + 0.65), portalH * 0.5, Z_FRONT - vestDepth * 0.5, 0.38, portalH, vestDepth, colTravertine, { groundY: 0 });
      poolWood.get(32).addBox(side * (portalW * 0.5 + 0.45), portalH * 0.5, Z_FRONT - vestDepth * 0.5, 0.06, portalH - 0.4, vestDepth - 0.4, colParota, { groundY: 0 });
    }

    // Vestibule transom lintel overhead at Y = portalH (4.6m)
    poolDark.get(32).addBox(0, portalH + 0.24, Z_FRONT, portalW + 1.2, 0.48, 1.15, colDarkStone, { groundY: 0 });
    poolBrass.get(32).addBox(0, portalH + 0.02, Z_FRONT, portalW + 0.6, 0.08, 1.22, colBrass, { groundY: 0 });
    poolGlow.get(32).addBox(0, portalH - 0.02, Z_FRONT - vestDepth * 0.5, portalW - 0.4, 0.04, 0.08, colAmberGlow, { groundY: 0 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // ------------------------------------------------------------------
  // 3. Perimeter_Walls_With_Open_Portals
  // ------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolStone = createPrimPool(grp, matTravertine, "wall_stone");
    const poolDark = createPrimPool(grp, matDarkGranite, "wall_dark");
    const poolWood = createPrimPool(grp, matParotaWood, "wall_wood");
    const poolBrass = createPrimPool(grp, matChampagneBrass, "wall_brass");
    const poolGlass = createPrimPool(grp, matWarmGlass, "wall_glass");

    const wallThick = 0.68;

    // --- FRONT WALL (+Z = +15.2): SPLIT LEFT, RIGHT, UPPER TRANSOM (HOLLOW entrance_main!) ---
    addWallSegX(poolStone, -W_HALF, -18.0, 0.04, CEIL_Y, Z_FRONT, wallThick, colTravertine);
    addWallSegX(poolStone, -6.2, -2.8, 0.04, CEIL_Y, Z_FRONT, wallThick, colTravertine);
    addWallSegX(poolStone, 2.8, 6.2, 0.04, CEIL_Y, Z_FRONT, wallThick, colTravertine);
    addWallSegX(poolStone, 18.0, W_HALF, 0.04, CEIL_Y, Z_FRONT, wallThick, colTravertine);
    // Upper transom above the open 5.6m x 4.6m entrance_main opening
    addWallSegX(poolStone, -2.8, 2.8, 4.6, 5.8, Z_FRONT, wallThick, colDarkStone);
    addArchedWindowBayX(poolStone, poolBrass, poolGlass, 0, 5.8, 12.2, Z_FRONT, 5.4, colTravertine, colBrass, colGlassTint);
    // Flanking monumental arched window bays (lower & upper)
    for (const side of [-1, 1]) {
      for (const wx of [side * 9.1, side * 15.1]) {
        addArchedWindowBayX(poolStone, poolBrass, poolGlass, wx, 0.85, 5.2, Z_FRONT, 5.6, colTravertine, colBrass, colGlassTint);
        addArchedWindowBayX(poolStone, poolBrass, poolGlass, wx, 5.9, 12.2, Z_FRONT, 5.6, colTravertine, colBrass, colGlassTint);
        // Solid spandrel bands
        addWallSegX(poolStone, wx - 3.0, wx + 3.0, 0.04, 0.85, Z_FRONT, wallThick, colDarkStone);
        addWallSegX(poolStone, wx - 3.0, wx + 3.0, 5.2, 5.9, Z_FRONT, wallThick, colCantera);
        addWallSegX(poolStone, wx - 3.0, wx + 3.0, 12.2, CEIL_Y, Z_FRONT, wallThick, colDarkStone);
      }
      addWallSegX(poolStone, side * 11.9, side * 12.3, 0.04, CEIL_Y, Z_FRONT, wallThick, colTravertine);
    }

    // --- BACK MIRADOR WALL (-Z = -15.2): SPLIT FOR OPEN 6.4m GARDEN PORTAL ---
    addWallSegX(poolStone, -W_HALF, -18.0, 0.04, CEIL_Y, Z_BACK, wallThick, colTravertine);
    addWallSegX(poolStone, -6.4, -3.2, 0.04, CEIL_Y, Z_BACK, wallThick, colTravertine);
    addWallSegX(poolStone, 3.2, 6.4, 0.04, CEIL_Y, Z_BACK, wallThick, colTravertine);
    addWallSegX(poolStone, 18.0, W_HALF, 0.04, CEIL_Y, Z_BACK, wallThick, colTravertine);
    // Upper transom above open back Mirador portal (X: -3.2..+3.2, Y: 0.04..4.4 open!)
    addWallSegX(poolStone, -3.2, 3.2, 4.4, 5.6, Z_BACK, wallThick, colDarkStone);
    addArchedWindowBayX(poolStone, poolBrass, poolGlass, 0, 5.6, 12.2, Z_BACK, 6.2, colTravertine, colBrass, colGlassTint);
    for (const side of [-1, 1]) {
      for (const wx of [side * 9.2, side * 15.1]) {
        addArchedWindowBayX(poolStone, poolBrass, poolGlass, wx, 0.4, 5.2, Z_BACK, 5.6, colTravertine, colBrass, colGlassTint);
        addArchedWindowBayX(poolStone, poolBrass, poolGlass, wx, 5.9, 12.2, Z_BACK, 5.6, colTravertine, colBrass, colGlassTint);
        addWallSegX(poolStone, wx - 3.0, wx + 3.0, 0.04, 0.4, Z_BACK, wallThick, colDarkStone);
        addWallSegX(poolStone, wx - 3.0, wx + 3.0, 5.2, 5.9, Z_BACK, wallThick, colCantera);
        addWallSegX(poolStone, wx - 3.0, wx + 3.0, 12.2, CEIL_Y, Z_BACK, wallThick, colDarkStone);
      }
      addWallSegX(poolStone, side * 12.0, side * 12.3, 0.04, CEIL_Y, Z_BACK, wallThick, colTravertine);
    }
    // Exterior rear Mirador glass balustrade along Z = -18.85
    for (const side of [-1, 1]) {
      poolBrass.get(32).addBox(side * 12.4, 1.18, -18.85, 17.6, 0.08, 0.08, colBrass, { groundY: 0 });
      poolGlass.get(32).addBox(side * 12.4, 0.62, -18.85, 17.4, 0.96, 0.05, colGlassTint, { groundY: 0 });
      for (let bp = 0; bp <= 8; bp++) {
        poolBrass.get(32).addBox(side * (3.6 + bp * 2.2), 0.62, -18.85, 0.08, 1.12, 0.08, colBrass, { groundY: 0 });
      }
    }

    // --- EAST (+X) & WEST (-X) WALLS: OPEN 3.6m WIDE x 4.2m TALL SIDE PORTALS ---
    for (const side of [-1, 1]) {
      const wx = side * W_HALF;
      // Solid end piers
      addWallSegZ(poolStone, -15.2, -12.8, 0.04, CEIL_Y, wx, wallThick, colTravertine);
      addWallSegZ(poolStone, 12.8, 15.2, 0.04, CEIL_Y, wx, wallThick, colTravertine);
      // Central portal upper transom (Z: -1.8..+1.8, Y: 0.04..4.2 open!)
      addWallSegZ(poolStone, -1.8, 1.8, 4.2, 5.4, wx, wallThick, colDarkStone);
      addArchedWindowBayZ(poolStone, poolBrass, poolGlass, wx, 5.4, 12.2, 0, 3.6, colTravertine, colBrass, colGlassTint);

      // Decorative parota vertical slat acoustic panels flanking the side portals
      for (const zCenter of [-7.3, 7.3]) {
        addWallSegZ(poolStone, zCenter - 5.5, zCenter + 5.5, 0.04, 1.0, wx, wallThick, colDarkStone);
        addWallSegZ(poolStone, zCenter - 5.5, zCenter + 5.5, 5.2, 5.9, wx, wallThick, colCantera);
        addWallSegZ(poolStone, zCenter - 5.5, zCenter + 5.5, 12.2, CEIL_Y, wx, wallThick, colDarkStone);
        // Back panel & warm wood acoustic slats (lower)
        addWallSegZ(poolStone, zCenter - 5.5, zCenter + 5.5, 1.0, 5.2, wx, wallThick * 0.85, colCantera);
        for (let s = -10; s <= 10; s++) {
          poolWood.get(32).addBox(wx - side * 0.34, 3.1, zCenter + s * 0.48, 0.14, 4.0, 0.16, colParota, { groundY: 0 });
        }
        // Tall arched windows on mezzanine level
        addArchedWindowBayZ(poolStone, poolBrass, poolGlass, wx, 5.9, 12.2, zCenter, 10.6, colTravertine, colBrass, colGlassTint);
      }
      // Side portal brass jamb frames
      for (const pz of [-1.88, 1.88]) {
        poolBrass.get(32).addBox(wx, 2.12, pz, 0.82, 4.18, 0.16, colBrass, { groundY: 0 });
      }
    }

    // --- EXTERIOR & INTERIOR UPPER CORNICE / PARAPET CAP (Y = 12.6 .. 13.4) ---
    for (const side of [-1, 1]) {
      const mbC = poolDark.get(240);
      mbC.addBox(0, CEIL_Y + 0.40, side * Z_FRONT, W_HALF * 2 + 1.2, 0.80, 1.05, colDarkStone, { groundY: 0 });
      mbC.addBox(side * W_HALF, CEIL_Y + 0.40, 0, 1.05, 0.80, Z_FRONT * 2 + 1.2, colDarkStone, { groundY: 0 });
      // Brass parapet coping line
      poolBrass.get(64).addBox(0, CEIL_Y + 0.82, side * Z_FRONT, W_HALF * 2 + 1.4, 0.08, 1.18, colBrass, { groundY: 0 });
      poolBrass.get(64).addBox(side * W_HALF, CEIL_Y + 0.82, 0, 1.18, 0.08, Z_FRONT * 2 + 1.4, colBrass, { groundY: 0 });
      // Decorative molded cornice profile along exterior eaves
      poolStone.get(250).addCorniceProfile(0, CEIL_Y, side * (Z_FRONT + 0.36), W_HALF * 2, 0.48, null, colIvory, { axis: "X", groundY: 0 });
    }

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // ------------------------------------------------------------------
  // 4. Structural_Columns_And_Arches
  // ------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolStone = createPrimPool(grp, matTravertine, "col_stone");
    const poolDark = createPrimPool(grp, matDarkGranite, "col_dark");
    const poolBrass = createPrimPool(grp, matChampagneBrass, "col_brass");

    const colXs = [-10.2, 10.2];
    const colZs = [-10.4, -5.2, 0.0, 5.2, 10.4];

    // 10 Monumental fluted double-height atrium columns
    for (const cx of colXs) {
      for (const cz of colZs) {
        addFlutedAtriumColumn(poolStone, poolBrass, cx, cz, FLOOR_TOP, CEIL_Y, 0.56, colTravertine, colDarkStone, colBrass);
      }
      // Grand arches spanning between adjacent columns (upper atrium arcade Y = 5.4..12.6)
      for (let i = 0; i < colZs.length - 1; i++) {
        const zMid = (colZs[i] + colZs[i + 1]) * 0.5;
        addMoldedArchSpan(poolStone, cx, 9.2, zMid, 4.1, 2.2, 0.62, 0.46, 16, colIvory, "Z");
        addMoldedArchSpan(poolBrass, cx, 9.2, zMid, 3.68, 1.98, 0.68, 0.09, 14, colBrass, "Z");
        // Keystone bronze boss at apex
        poolBrass.get(32).addBox(cx, 11.42, zMid, 0.72, 0.42, 0.34, colBrass, { groundY: 0 });
      }
    }

    // Matching North & South end atrium grand arches connecting X=-10.2 to +10.2
    for (const cz of [-10.4, 10.4]) {
      for (const subX of [-5.1, 5.1]) {
        addMoldedArchSpan(poolStone, subX, 9.2, cz, 8.9, 2.35, 0.68, 0.50, 18, colIvory, "X");
        addMoldedArchSpan(poolBrass, subX, 9.2, cz, 8.42, 2.12, 0.74, 0.10, 16, colBrass, "X");
      }
      // Central intermediate arch pier rising from mezzanine slab (North only keeps floor clear!)
      if (cz < 0) {
        addFlutedAtriumColumn(poolStone, poolBrass, 0, cz, MEZZ_Y + MEZZ_THICK, CEIL_Y, 0.42, colTravertine, colDarkStone, colBrass);
      }
    }

    // Wall pilasters aligned with the column grid along interior perimeter
    for (const cz of colZs) {
      for (const side of [-1, 1]) {
        const px = side * (W_HALF - 0.42);
        poolStone.get(64).addBox(px, CEIL_Y * 0.5, cz, 0.54, CEIL_Y, 0.88, colCantera, { groundY: 0 });
        poolBrass.get(32).addBox(px - side * 0.28, MEZZ_Y, cz, 0.08, 0.36, 0.96, colBrass, { groundY: 0 });
      }
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // ------------------------------------------------------------------
  // 5. Mezzanine_And_Stair_Core
  // ------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolStone = createPrimPool(grp, matTravertine, "mezz_stone");
    const poolDark = createPrimPool(grp, matDarkGranite, "mezz_dark");
    const poolBrass = createPrimPool(grp, matChampagneBrass, "mezz_brass");
    const poolGlass = createPrimPool(grp, matWarmGlass, "mezz_glass");
    const poolLight = createPrimPool(grp, matWarmOled, "mezz_light");

    // West gallery slab (X: -20.8..-10.2, Z: -14.8..+14.8) — with stairwell cutout on East/West outer bay
    // Split West slab around stair opening (stair arrives at Z = -10.4.. -14.8 landing)
    poolStone.get(32).addBox(-15.5, MEZZ_Y + MEZZ_THICK * 0.5, 2.2, 10.6, MEZZ_THICK, 25.2, colTravertine, { groundY: MEZZ_Y });
    poolStone.get(32).addBox(-18.2, MEZZ_Y + MEZZ_THICK * 0.5, -12.6, 5.2, MEZZ_THICK, 4.4, colTravertine, { groundY: MEZZ_Y });

    // East gallery slab (mirror)
    poolStone.get(32).addBox(15.5, MEZZ_Y + MEZZ_THICK * 0.5, 2.2, 10.6, MEZZ_THICK, 25.2, colTravertine, { groundY: MEZZ_Y });
    poolStone.get(32).addBox(18.2, MEZZ_Y + MEZZ_THICK * 0.5, -12.6, 5.2, MEZZ_THICK, 4.4, colTravertine, { groundY: MEZZ_Y });

    // North mirador gallery slab bridging East & West (X: -15.6..+15.6, Z: -14.8..-10.2)
    poolStone.get(32).addBox(0, MEZZ_Y + MEZZ_THICK * 0.5, -12.5, 21.0, MEZZ_THICK, 4.6, colTravertine, { groundY: MEZZ_Y });
    // Central North overlook bump-out balcony (X: -4.2..+4.2, Z: -10.2..-8.3)
    poolStone.get(32).addBox(0, MEZZ_Y + MEZZ_THICK * 0.5, -9.25, 8.4, MEZZ_THICK, 1.9, colIvory, { groundY: MEZZ_Y });

    // Dark granite fascia & brass edge trim overlooking the central atrium
    for (const side of [-1, 1]) {
      const fx = side * 10.2;
      poolDark.get(32).addBox(fx, MEZZ_Y + MEZZ_THICK * 0.5, 2.2, 0.24, MEZZ_THICK + 0.08, 25.2, colDarkStone, { groundY: MEZZ_Y });
      poolBrass.get(32).addBox(fx - side * 0.14, MEZZ_Y + MEZZ_THICK + 0.04, 2.2, 0.08, 0.08, 25.2, colBrass, { groundY: MEZZ_Y });
      // Glass & brass balustrade along East/West mezzanine edge
      poolGlass.get(32).addBox(fx - side * 0.12, MEZZ_Y + MEZZ_THICK + 0.56, 2.2, 0.04, 0.96, 24.8, colGlassTint, { groundY: MEZZ_Y });
      poolBrass.get(32).addBox(fx - side * 0.12, MEZZ_Y + MEZZ_THICK + 1.08, 2.2, 0.09, 0.08, 25.0, colBrass, { groundY: MEZZ_Y });
      for (let i = -6; i <= 6; i++) {
        poolBrass.get(32).addBox(fx - side * 0.12, MEZZ_Y + MEZZ_THICK + 0.54, 2.2 + i * 2.0, 0.07, 1.06, 0.07, colBrass, { groundY: MEZZ_Y });
      }
    }

    // North balcony & bridge balustrade
    poolDark.get(32).addBox(0, MEZZ_Y + MEZZ_THICK * 0.5, -8.3, 8.6, MEZZ_THICK + 0.08, 0.24, colDarkStone, { groundY: MEZZ_Y });
    poolGlass.get(32).addBox(0, MEZZ_Y + MEZZ_THICK + 0.56, -8.35, 8.2, 0.96, 0.04, colGlassTint, { groundY: MEZZ_Y });
    poolBrass.get(32).addBox(0, MEZZ_Y + MEZZ_THICK + 1.08, -8.35, 8.5, 0.09, 0.08, colBrass, { groundY: MEZZ_Y });
    for (const side of [-1, 1]) {
      poolBrass.get(32).addBox(side * 4.2, MEZZ_Y + MEZZ_THICK + 1.08, -9.28, 0.09, 0.08, 1.9, colBrass, { groundY: MEZZ_Y });
      poolGlass.get(32).addBox(side * 4.2, MEZZ_Y + MEZZ_THICK + 0.56, -9.28, 0.04, 0.96, 1.85, colGlassTint, { groundY: MEZZ_Y });
      poolGlass.get(32).addBox(side * 7.2, MEZZ_Y + MEZZ_THICK + 0.56, -10.25, 5.8, 0.96, 0.04, colGlassTint, { groundY: MEZZ_Y });
      poolBrass.get(32).addBox(side * 7.2, MEZZ_Y + MEZZ_THICK + 1.08, -10.25, 5.9, 0.09, 0.08, colBrass, { groundY: MEZZ_Y });
    }

    // Symmetrical Twin Grand Staircases inside West & East outer bays (X = ±14.2, clear of columns & center!)
    for (const side of [-1, 1]) {
      const sx = side * 14.2;
      addGrandStairFlight(
        poolStone, poolBrass, poolGlass, poolLight,
        sx, 1.8, -10.4, FLOOR_TOP, MEZZ_Y + MEZZ_THICK, 2.8, 28,
        colTravertine, colDarkStone, colBrass, colGlassTint, colAmberGlow
      );
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // ------------------------------------------------------------------
  // 6. Skylight_Or_Ceiling_Ribs (+ Mirador sculptural chandelier)
  // ------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolStone = createPrimPool(grp, matTravertine, "ceil_stone");
    const poolWood = createPrimPool(grp, matParotaWood, "ceil_wood");
    const poolBrass = createPrimPool(grp, matChampagneBrass, "ceil_brass");
    const poolGlass = createPrimPool(grp, matWarmGlass, "ceil_glass");
    const poolGlow = createPrimPool(grp, matWarmOled, "ceil_glow");

    // Solid coffered perimeter ceiling decks over the East, West, North, South outer bays
    for (const side of [-1, 1]) {
      poolStone.get(32).addBox(side * 15.8, CEIL_Y + 0.45, 0, 11.4, 0.42, 31.2, colIvory, { groundY: CEIL_Y });
      poolStone.get(32).addBox(0, CEIL_Y + 0.45, side * 12.8, 21.2, 0.42, 5.2, colIvory, { groundY: CEIL_Y });
      // Parota wood ceiling ribs along the side mezzanine soffits
      for (let rz = -13; rz <= 13; rz += 2.6) {
        poolWood.get(32).addBox(side * 15.8, CEIL_Y + 0.14, rz, 10.6, 0.24, 0.28, colParota, { groundY: CEIL_Y });
      }
      for (let rx = -9; rx <= 9; rx += 3.0) {
        poolWood.get(32).addBox(rx, CEIL_Y + 0.14, side * 12.8, 0.28, 0.24, 4.8, colParota, { groundY: CEIL_Y });
      }
    }

    // Grand vaulted atrium skylight diagrid frame (X: -10.4..+10.4, Z: -10.4..+10.4, Y: 12.6..13.95)
    const skyHalf = 10.4;
    const archRise = 1.0; // max Y <= 14.0m
    // Perimeter curb beam framing the skylight opening
    for (const side of [-1, 1]) {
      poolBrass.get(32).addBox(side * skyHalf, CEIL_Y + 0.24, 0, 0.44, 0.54, skyHalf * 2 + 0.44, colBrass, { groundY: CEIL_Y });
      poolBrass.get(32).addBox(0, CEIL_Y + 0.24, side * skyHalf, skyHalf * 2 + 0.44, 0.54, 0.44, colBrass, { groundY: CEIL_Y });
    }
    // Primary curved skylight ribs spanning East-West & North-South
    for (let i = -3; i <= 3; i++) {
      const z = i * 3.0;
      const ptsX = [];
      for (let s = 0; s <= 12; s++) {
        const t = (s / 12) * 2 - 1;
        ptsX.push([t * skyHalf, CEIL_Y + 0.22 + archRise * (1 - t * t), z]);
      }
      poolBrass.get(280).addTube(ptsX, 0.13, 8, colAgedBronze, { groundY: CEIL_Y });

      const x = i * 3.0;
      const ptsZ = [];
      for (let s = 0; s <= 12; s++) {
        const t = (s / 12) * 2 - 1;
        ptsZ.push([x, CEIL_Y + 0.22 + archRise * (1 - t * t), t * skyHalf]);
      }
      poolBrass.get(280).addTube(ptsZ, 0.13, 8, colAgedBronze, { groundY: CEIL_Y });
    }
    // Translucent warm-amber skylight glass vault panels
    const gridN = 6;
    for (let ix = 0; ix < gridN; ix++) {
      const t0 = (ix / gridN) * 2 - 1;
      const t1 = ((ix + 1) / gridN) * 2 - 1;
      const x0 = t0 * skyHalf, x1 = t1 * skyHalf;
      const y0 = CEIL_Y + 0.26 + archRise * (1 - t0 * t0);
      const y1 = CEIL_Y + 0.26 + archRise * (1 - t1 * t1);
      poolGlass.get(32).addFlatQuad(
        [x0, y0, -skyHalf],
        [x1, y1, -skyHalf],
        [x1, y1, skyHalf],
        [x0, y0, skyHalf],
        colGlassTint,
        { groundY: CEIL_Y, aoStrength: 0.1 }
      );
    }

    // Iconic suspended Mirador concentric brass ring chandelier (Y = 8.4..13.5, well above head height!)
    const tiers = [
      { r: 3.4, y: 10.6, count: 16 },
      { r: 2.3, y: 9.5, count: 12 },
      { r: 1.25, y: 8.5, count: 8 },
    ];
    for (const tier of tiers) {
      poolBrass.get(400).addRing(0, tier.y, 0, tier.r - 0.11, tier.r + 0.11, 0.18, 32, colBrass, { groundY: tier.y });
      for (let k = 0; k < tier.count; k++) {
        const a = (TAU * k) / tier.count;
        const gx = Math.cos(a) * tier.r;
        const gz = Math.sin(a) * tier.r;
        poolGlow.get(160).addSphere(gx, tier.y - 0.16, gz, 0.13, 0.20, 0.13, 8, 10, colAmberGlow, { groundY: tier.y });
      }
      // Suspension cables up to the central skylight ridge
      for (let c = 0; c < 4; c++) {
        const a = (TAU * c) / 4 + 0.4;
        poolBrass.get(60).addTube(
          [
            [Math.cos(a) * tier.r, tier.y + 0.16, Math.sin(a) * tier.r],
            [Math.cos(a) * (tier.r * 0.4), CEIL_Y + archRise * 0.9, Math.sin(a) * (tier.r * 0.4)],
          ],
          0.025,
          6,
          colAgedBronze,
          { groundY: tier.y }
        );
      }
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // ------------------------------------------------------------------
  // 7. Interior_Displays_Benches_Fixtures
  // ------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolStone = createPrimPool(grp, matTravertine, "fix_stone");
    const poolDark = createPrimPool(grp, matDarkGranite, "fix_dark");
    const poolWood = createPrimPool(grp, matParotaWood, "fix_wood");
    const poolBrass = createPrimPool(grp, matChampagneBrass, "fix_brass");
    const poolBot = createPrimPool(grp, matBotanical, "fix_botanical");

    // Monolithic Reception Desk (West side bay, clear of central axis!)
    poolDark.get(64).addBox(-15.8, 0.56, 6.2, 1.35, 1.04, 7.6, colDarkStone, { groundY: 0.04 });
    poolStone.get(64).addBox(-15.5, 1.12, 6.2, 1.62, 0.12, 7.9, colIvory, { groundY: 0.04 });
    // Fluted parota timber front cladding on reception desk
    for (let i = -14; i <= 14; i++) {
      poolWood.get(32).addBox(-15.08, 0.58, 6.2 + i * 0.25, 0.12, 0.92, 0.16, colParota, { groundY: 0.04 });
    }
    // Twin concierge desk podiums on East side bay
    for (const cz of [4.8, 8.6]) {
      poolDark.get(40).addCylinder(15.6, FLOOR_TOP, cz, 0.58, 0.52, 1.06, 18, colDarkStone, { groundY: 0.04 });
      poolBrass.get(160).addRing(15.6, FLOOR_TOP + 1.06, cz, 0.42, 0.58, 0.06, 18, colBrass, { groundY: 0.04 });
    }

    // Sculpted Atrium Lounge Benches (4 symmetrical benches surrounding the central compass-rose)
    const benchSpecs = [
      [-6.5, 6.2, 0.0],
      [6.5, 6.2, 0.0],
      [-6.5, -6.2, Math.PI],
      [6.5, -6.2, Math.PI],
    ];
    for (const [bx, bz, yaw] of benchSpecs) {
      addCurvedBench(poolWood, poolStone, poolBrass, bx, bz, yaw, colParota, colIvory, colBrass);
    }

    // Sculpted Jalisco ceramic display pedestals flanking atrium corners & portals
    const pedestals = [
      [-7.8, 12.2], [7.8, 12.2],
      [-7.8, -12.2], [7.8, -12.2],
      [-12.2, 0.0], [12.2, 0.0],
    ];
    for (let i = 0; i < pedestals.length; i++) {
      addArtPedestal(poolStone, poolBrass, pedestals[i][0], pedestals[i][1], FLOOR_TOP, i, colIvory, colDarkStone, colBrass);
    }

    // Indoor luxury palm/ficus planters inside the 4 atrium corners (never blocking walkways!)
    const indoorPlanters = [
      [-8.4, 8.6, 5501],
      [8.4, 8.6, 5502],
      [-8.4, -8.6, 5503],
      [8.4, -8.6, 5504],
    ];
    for (const [px, pz, seed] of indoorPlanters) {
      addPlanterWithPalm(poolStone, poolBot, poolWood, px, pz, FLOOR_TOP, 0.96, 4.4, seed, colTerracotta, colParota, colEmerald);
    }

    // Exterior front banqueta tree planters (strictly on the 0.16m raised concrete sidewalk, never on asphalt!)
    for (const [tx, seed] of [[-12.8, 5511], [12.8, 5512], [-18.2, 5513], [18.2, 5514]]) {
      addPlanterWithPalm(poolStone, poolBot, poolWood, tx, 16.5, 0.16, 0.68, 4.9, seed, colDarkStone, colParota, colLeafWarm);
    }

    // Mezzanine bistro lounge sets overlooking the atrium
    const mezzTop = MEZZ_Y + MEZZ_THICK;
    const bistroSpots = [
      [-14.8, 10.6], [-14.8, 5.8],
      [14.8, 10.6], [14.8, 5.8],
      [-6.6, -12.4], [0, -12.4], [6.6, -12.4],
    ];
    for (const [bx, bz] of bistroSpots) {
      addBistroTableSet(poolStone, poolBrass, poolWood, bx, bz, mezzTop, colIvory, colBrass, colParota);
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // ------------------------------------------------------------------
  // 8. Warm_Amber_Lighting_Coves (strictly Zero-Blue warm OLED amber)
  // ------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolGlow = createPrimPool(grp, matWarmOled, "cove_glow");
    const poolBrass = createPrimPool(grp, matChampagneBrass, "cove_brass");

    // Continuous perimeter ceiling cove light strips (Y = CEIL_Y - 0.06)
    for (const side of [-1, 1]) {
      poolGlow.get(32).addBox(0, CEIL_Y - 0.06, side * (Z_FRONT - 0.72), 40.4, 0.08, 0.14, colAmberGlow, { groundY: CEIL_Y });
      poolGlow.get(32).addBox(side * (W_HALF - 0.72), CEIL_Y - 0.06, 0, 0.14, 0.08, 28.4, colAmberGlow, { groundY: CEIL_Y });
      // Under-mezzanine warm indirect edge glow strips
      poolGlow.get(32).addBox(side * 10.35, MEZZ_Y - 0.04, 2.2, 0.10, 0.07, 24.8, colAmberGlow, { groundY: MEZZ_Y });
    }
    poolGlow.get(32).addBox(0, MEZZ_Y - 0.04, -8.45, 8.2, 0.07, 0.10, colAmberGlow, { groundY: MEZZ_Y });

    // Skylight perimeter amber uplight cove
    for (const side of [-1, 1]) {
      poolGlow.get(32).addBox(side * 10.12, CEIL_Y + 0.08, 0, 0.12, 0.10, 20.2, colAmberOled, { groundY: CEIL_Y });
      poolGlow.get(32).addBox(0, CEIL_Y + 0.08, side * 10.12, 20.2, 0.10, 0.12, colAmberOled, { groundY: CEIL_Y });
    }

    // Reception desk warm toe-kick cove strip
    poolGlow.get(32).addBox(-15.04, 0.10, 6.2, 0.08, 0.08, 7.2, colAmberGlow, { groundY: 0.04 });

    // Sculpted brass-and-amber wall sconces mounted on every atrium column (ground & mezzanine)
    const colZs = [-10.4, -5.2, 0.0, 5.2, 10.4];
    for (const side of [-1, 1]) {
      const cx = side * 10.2;
      for (const cz of colZs) {
        for (const sy of [3.2, 8.1]) {
          const sx = cx - side * 0.62;
          poolBrass.get(32).addBox(sx, sy, cz, 0.18, 0.66, 0.22, colBrass, { groundY: 0 });
          poolGlow.get(32).addCylinder(sx - side * 0.08, sy - 0.24, cz, 0.07, 0.09, 0.48, 12, colAmberGlow, { groundY: 0 });
        }
      }
    }

    // Recessed downlight halos under the mezzanine gallery ceiling
    for (const side of [-1, 1]) {
      for (let z = -8; z <= 12; z += 4) {
        poolGlow.get(160).addRing(side * 15.8, MEZZ_Y - 0.01, z, 0.16, 0.24, 0.03, 14, colAmberGlow, { groundY: MEZZ_Y });
      }
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Build ordered children list: all non-root requiredParts + entrance_main (deduped)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

  const orderedChildren = childNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: 0,
      localZ: Z_FRONT,
      widthM: 5.6,
      heightM: 4.6,
      hollowDepthM: 6.2,
    },
  ];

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
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI55();
