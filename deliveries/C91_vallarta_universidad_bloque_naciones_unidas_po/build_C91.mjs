#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) Corridor Shard Builder: C91
 * Vallarta Universidad Bloque Naciones Unidas Poniente (Zapopan, Jalisco)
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
const SHARD_ID = "C91";
const BUILDER_NAME = "build_C91.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Naciones Unidas";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.shards ?? raw.items ?? [];
  const entry = list.find((s) => s.id === id);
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

function pseudoRand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Adds a raised curb segment with a beveled outward face along either X or Z.
 */
function addBeveledCurbStrip(mb, x0, x1, z0, z1, yBase, yTop, bevelSide, col, opts = {}) {
  const bev = opts.bevel ?? 0.055;
  const gx = opts.groundY ?? 0.0;
  const b1 = [x0, yBase, z0];
  const b2 = [x1, yBase, z0];
  const b3 = [x1, yBase, z1];
  const b4 = [x0, yBase, z1];
  const t1 = [x0 + (bevelSide === "-X" ? bev : 0), yTop, z0 + (bevelSide === "-Z" ? bev : 0)];
  const t2 = [x1 - (bevelSide === "+X" ? bev : 0), yTop, z0 + (bevelSide === "-Z" ? bev : 0)];
  const t3 = [x1 - (bevelSide === "+X" ? bev : 0), yTop, z1 - (bevelSide === "+Z" ? bev : 0)];
  const t4 = [x0 + (bevelSide === "-X" ? bev : 0), yTop, z1 - (bevelSide === "+Z" ? bev : 0)];

  // Top
  mb.addFlatQuad(t4, t3, t2, t1, col, { groundY: gx });
  // Four beveled/vertical sides (CCW outward)
  mb.addFlatQuad(b4, b3, t3, t4, shadeColor(col, 0.92), { groundY: gx }); // +Z
  mb.addFlatQuad(b2, b1, t1, t2, shadeColor(col, 0.90), { groundY: gx }); // -Z
  mb.addFlatQuad(b3, b2, t2, t3, shadeColor(col, 0.91), { groundY: gx }); // +X
  mb.addFlatQuad(b1, b4, t4, t1, shadeColor(col, 0.89), { groundY: gx }); // -X
}

/**
 * Adds a recessed window bay with outer cantera surround, recessed dark glazing,
 * vertical/horizontal mullions, and projecting sill.
 */
function addWindowBay(
  poolMasonry,
  poolTrim,
  poolGlass,
  poolIron,
  cx,
  cy,
  cz,
  w,
  h,
  facing,
  colTrim,
  colGlass,
  colIron,
  hasBalcony = false
) {
  const isZ = facing === "+Z" || facing === "-Z";
  const sign = facing === "+Z" || facing === "+X" ? 1 : -1;
  const frameT = 0.14;
  const frameD = 0.24;
  const recess = 0.16;

  const placeBox = (mb, lx, ly, lz, sx, sy, sz, col, extra = {}) => {
    if (isZ) {
      mb.addBox(cx + lx, cy + ly, cz + lz * sign, sx, sy, sz, col, extra);
    } else {
      mb.addBox(cx + lz * sign, cy + ly, cz + lx, sz, sy, sx, col, extra);
    }
  };

  // Surround jambs, lintel, sill
  const tm = poolTrim.get(160);
  placeBox(tm, -w * 0.5 - frameT * 0.5, 0, frameD * 0.2, frameT, h + frameT, frameD, colTrim);
  placeBox(tm, w * 0.5 + frameT * 0.5, 0, frameD * 0.2, frameT, h + frameT, frameD, colTrim);
  placeBox(tm, 0, h * 0.5 + frameT * 0.55, frameD * 0.35, w + frameT * 2.4, frameT * 1.15, frameD + 0.08, shadeColor(colTrim, 1.04));
  placeBox(tm, 0, -h * 0.5 - frameT * 0.45, frameD * 0.5, w + frameT * 2.5, frameT * 0.9, frameD + 0.14, shadeColor(colTrim, 0.96));

  // Recessed glass pane
  const gl = poolGlass.get(32);
  placeBox(gl, 0, 0, -recess, w, h, 0.04, colGlass);

  // Dark bronze mullions
  const ir = poolIron.get(160);
  placeBox(ir, 0, 0, -recess + 0.035, 0.045, h, 0.045, colIron);
  placeBox(ir, 0, h * 0.16, -recess + 0.035, w, 0.04, 0.045, colIron);

  // Optional wrought-iron balcony with projecting slab, scrolled balusters & handrail
  if (hasBalcony) {
    const balD = 0.78;
    const balW = w + 0.62;
    const railH = 0.96;
    placeBox(tm, 0, -h * 0.5 - 0.09, balD * 0.5, balW, 0.16, balD, shadeColor(colTrim, 0.95));
    // Brackets underneath
    placeBox(tm, -balW * 0.38, -h * 0.5 - 0.25, balD * 0.32, 0.14, 0.20, balD * 0.65, shadeColor(colTrim, 0.88));
    placeBox(tm, balW * 0.38, -h * 0.5 - 0.25, balD * 0.32, 0.14, 0.20, balD * 0.65, shadeColor(colTrim, 0.88));

    const bIr = poolIron.get(300);
    // Top & bottom rails (front + sides)
    placeBox(bIr, 0, -h * 0.5 + railH, balD - 0.05, balW - 0.06, 0.045, 0.045, colIron);
    placeBox(bIr, 0, -h * 0.5 + 0.12, balD - 0.05, balW - 0.06, 0.035, 0.035, colIron);
    placeBox(bIr, -balW * 0.5 + 0.05, -h * 0.5 + railH, balD * 0.5, 0.045, 0.045, balD - 0.06, colIron);
    placeBox(bIr, balW * 0.5 - 0.05, -h * 0.5 + railH, balD * 0.5, 0.045, 0.045, balD - 0.06, colIron);

    // Corner posts
    placeBox(bIr, -balW * 0.5 + 0.05, -h * 0.5 + railH * 0.5, balD - 0.05, 0.055, railH, 0.055, colIron);
    placeBox(bIr, balW * 0.5 - 0.05, -h * 0.5 + railH * 0.5, balD - 0.05, 0.055, railH, 0.055, colIron);

    // Vertical wrought-iron balusters
    const nBars = Math.max(4, Math.floor(balW / 0.36));
    for (let i = 1; i < nBars; i++) {
      const bx = -balW * 0.5 + (balW * i) / nBars;
      placeBox(bIr, bx, -h * 0.5 + railH * 0.5, balD - 0.05, 0.028, railH - 0.08, 0.028, colIron);
    }
    const nSide = 2;
    for (let i = 1; i < nSide; i++) {
      const bz = (balD * i) / nSide;
      placeBox(bIr, -balW * 0.5 + 0.05, -h * 0.5 + railH * 0.5, bz, 0.028, railH - 0.08, 0.028, colIron);
      placeBox(bIr, balW * 0.5 - 0.05, -h * 0.5 + railH * 0.5, bz, 0.028, railH - 0.08, 0.028, colIron);
    }
  }
}

/**
 * Adds a raised stone-rimmed tree pit with sculpted trunk, branches, and layered
 * volumetric Jacaranda (warm plum-lilac) or Primavera (golden yellow) canopy.
 */
function addSidewalkTree(poolStone, poolWood, poolFoliage, poolIron, cx, yGround, cz, species, seed) {
  const pitSize = 2.0;
  const curbH = 0.14;
  const curbT = 0.16;

  // Raised concrete/cantera tree-pit rim (4 sides around recessed soil bed)
  const st = poolStone.get(200);
  const colPitRim = hexToLinear("#D6C5AA");
  st.addBox(cx, yGround + curbH * 0.5, cz + pitSize * 0.5 - curbT * 0.5, pitSize, curbH, curbT, colPitRim, { groundY: yGround });
  st.addBox(cx, yGround + curbH * 0.5, cz - pitSize * 0.5 + curbT * 0.5, pitSize, curbH, curbT, colPitRim, { groundY: yGround });
  st.addBox(cx - pitSize * 0.5 + curbT * 0.5, yGround + curbH * 0.5, cz, curbT, curbH, pitSize - curbT * 2, colPitRim, { groundY: yGround });
  st.addBox(cx + pitSize * 0.5 - curbT * 0.5, yGround + curbH * 0.5, cz, curbT, curbH, pitSize - curbT * 2, colPitRim, { groundY: yGround });

  // Recessed soil/mulch bed
  const colSoil = hexToLinear("#4B3B2E");
  st.addBox(cx, yGround + 0.02, cz, pitSize - curbT * 2, 0.04, pitSize - curbT * 2, colSoil, { groundY: yGround });

  // Slotted bronze-iron tree grate bars
  const gr = poolIron.get(240);
  const colGrate = hexToLinear("#3B3734");
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) === 0) continue;
    const gx = cx + i * 0.22;
    gr.addBox(gx, yGround + 0.045, cz, 0.05, 0.025, pitSize - curbT * 2 - 0.08, colGrate, { groundY: yGround });
  }

  // Trunk with organic lean and root flare
  const wd = poolWood.get(320);
  const colBark = hexToLinear("#523C2C");
  const leanX = (pseudoRand(seed * 1.3) - 0.5) * 0.35;
  const leanZ = (pseudoRand(seed * 2.1) - 0.5) * 0.35;
  const trunkH = 2.8 + pseudoRand(seed * 3.7) * 0.9;
  const baseR = 0.24 + pseudoRand(seed * 4.3) * 0.06;

  wd.addTube(
    [
      [cx, yGround + 0.02, cz],
      [cx + leanX * 0.3, yGround + trunkH * 0.38, cz + leanZ * 0.3],
      [cx + leanX * 0.8, yGround + trunkH * 0.72, cz + leanZ * 0.8],
      [cx + leanX, yGround + trunkH, cz + leanZ],
    ],
    baseR * 0.72,
    8,
    colBark,
    { groundY: yGround }
  );
  // Root flare collar
  wd.addCylinder(cx, yGround + 0.02, cz, baseR * 1.3, baseR * 0.82, 0.55, 8, shadeColor(colBark, 0.92), { groundY: yGround });

  // 4-5 primary boughs radiating outward
  const topX = cx + leanX;
  const topY = yGround + trunkH - 0.15;
  const topZ = cz + leanZ;
  const nBoughs = 4 + (seed % 2);
  const fol = poolFoliage.get(1800);

  // Warm Zero-Blue Jacaranda (warm plum-lilac) & Primavera (golden amber) palettes
  const colLeafDeep = hexToLinear("#2D6A4F");
  const colLeafMid = hexToLinear("#3F7D56");
  const colBloomA = species === "jacaranda" ? hexToLinear("#8C5C78") : hexToLinear("#E8A838");
  const colBloomB = species === "jacaranda" ? hexToLinear("#A87391") : hexToLinear("#F2C24E");

  for (let b = 0; b < nBoughs; b++) {
    const ang = (b / nBoughs) * TAU + pseudoRand(seed + b * 5.1) * 0.5;
    const reach = 1.65 + pseudoRand(seed + b * 7.3) * 0.75;
    const rise = 1.35 + pseudoRand(seed + b * 9.7) * 0.85;
    const midX = topX + Math.cos(ang) * reach * 0.5;
    const midY = topY + rise * 0.55;
    const midZ = topZ + Math.sin(ang) * reach * 0.5;
    const endX = topX + Math.cos(ang) * reach;
    const endY = topY + rise;
    const endZ = topZ + Math.sin(ang) * reach;

    wd.addTube(
      [
        [topX, topY, topZ],
        [midX, midY, midZ],
        [endX, endY, endZ],
      ],
      0.085,
      6,
      shadeColor(colBark, 0.96),
      { groundY: yGround }
    );

    // Sub-canopy foliage tufts & blossom clusters
    const rx = 1.15 + pseudoRand(seed + b * 11.2) * 0.45;
    const ry = 0.72 + pseudoRand(seed + b * 13.4) * 0.30;
    const rz = 1.15 + pseudoRand(seed + b * 15.6) * 0.45;
    fol.addSphere(endX, endY + 0.15, endZ, rx, ry, rz, 7, 10, b % 2 === 0 ? colBloomA : colBloomB, { groundY: yGround });
    fol.addSphere(endX * 0.6 + midX * 0.4, endY - 0.32, endZ * 0.6 + midZ * 0.4, rx * 0.78, ry * 0.7, rz * 0.78, 6, 8, b % 2 === 0 ? colLeafDeep : colLeafMid, { groundY: yGround });
  }

  // Crown dome cluster
  fol.addSphere(topX, topY + 2.05, topZ, 1.55, 0.95, 1.55, 7, 10, colBloomB, { groundY: yGround });
  fol.addSphere(topX + 0.35, topY + 1.55, topZ - 0.25, 1.15, 0.72, 1.15, 6, 8, colLeafMid, { groundY: yGround });
}

/**
 * Adds a rooftop solar water heater (angled collector panel + horizontal tank on frame).
 */
function addSolarHeater(poolMetal, poolGlass, poolWhite, cx, yRoof, cz, yaw = 0) {
  const mt = poolMetal.get(220);
  const gl = poolGlass.get(60);
  const wh = poolWhite.get(120);
  const colSteel = hexToLinear("#5C5854");
  const colTank = hexToLinear("#ECE8E0");
  const colCollector = hexToLinear("#3B332D");

  // Support A-frame legs
  mt.addBox(cx - 0.72, yRoof + 0.45, cz - 0.55, 0.06, 0.90, 0.06, colSteel, { groundY: yRoof, yaw });
  mt.addBox(cx + 0.72, yRoof + 0.45, cz - 0.55, 0.06, 0.90, 0.06, colSteel, { groundY: yRoof, yaw });
  mt.addBox(cx - 0.72, yRoof + 0.20, cz + 0.65, 0.06, 0.40, 0.06, colSteel, { groundY: yRoof, yaw });
  mt.addBox(cx + 0.72, yRoof + 0.20, cz + 0.65, 0.06, 0.40, 0.06, colSteel, { groundY: yRoof, yaw });

  // Angled collector frame & dark-bronze tubes
  mt.addBox(cx, yRoof + 0.56, cz + 0.10, 1.62, 0.08, 1.55, colSteel, { groundY: yRoof, yaw });
  gl.addBox(cx, yRoof + 0.62, cz + 0.10, 1.50, 0.04, 1.44, colCollector, { groundY: yRoof, yaw });

  // Insulated horizontal cylindrical tank resting behind collector
  const rTank = 0.28;
  const tankLen = 1.65;
  wh.addBox(cx, yRoof + 1.02, cz - 0.52, tankLen, rTank * 1.9, rTank * 1.9, colTank, { groundY: yRoof, yaw });
  wh.addCylinder(cx - tankLen * 0.5 + 0.04, yRoof + 0.76, cz - 0.52, rTank * 0.92, rTank * 0.92, 0.52, 8, shadeColor(colTank, 0.96), { groundY: yRoof });
}

/**
 * Adds a screened rooftop HVAC chiller unit with louvered casing and fan grilles.
 */
function addRooftopHvac(poolMetal, poolDark, cx, yRoof, cz, w = 2.6, d = 1.8, h = 1.35) {
  const mt = poolMetal.get(220);
  const dk = poolDark.get(160);
  const colUnit = hexToLinear("#B7B0A4");
  const colLouver = hexToLinear("#4A4845");
  const colPlinth = hexToLinear("#7E776D");

  mt.addBox(cx, yRoof + 0.12, cz, w + 0.24, 0.24, d + 0.24, colPlinth, { groundY: yRoof });
  mt.addBox(cx, yRoof + 0.24 + h * 0.5, cz, w, h, d, colUnit, { groundY: yRoof });
  // Louver ribs on +Z and -Z faces
  for (let i = 0; i < 4; i++) {
    const ly = yRoof + 0.42 + i * (h * 0.20);
    dk.addBox(cx, ly, cz + d * 0.5 + 0.025, w * 0.84, 0.07, 0.04, colLouver, { groundY: yRoof });
    dk.addBox(cx, ly, cz - d * 0.5 - 0.025, w * 0.84, 0.07, 0.04, colLouver, { groundY: yRoof });
  }
  // Dual top fan shrouds
  const rFan = Math.min(w, d) * 0.26;
  dk.addRing(cx - w * 0.24, yRoof + 0.24 + h, cz, rFan * 0.72, rFan, 0.14, 14, colLouver, { groundY: yRoof });
  dk.addRing(cx + w * 0.24, yRoof + 0.24 + h, cz, rFan * 0.72, rFan, 0.14, 14, colLouver, { groundY: yRoof });
  // Acoustic perimeter louver screen
  const scrH = h + 0.55;
  dk.addBox(cx, yRoof + scrH * 0.5, cz + d * 0.5 + 0.48, w + 0.9, scrH, 0.08, shadeColor(colLouver, 1.15), { groundY: yRoof });
  dk.addBox(cx, yRoof + scrH * 0.5, cz - d * 0.5 - 0.48, w + 0.9, scrH, 0.08, shadeColor(colLouver, 1.15), { groundY: yRoof });
}

/**
 * Adds a skylight pyramid/monitor on an azotea.
 */
function addSkylight(poolTrim, poolGlass, cx, yRoof, cz, w, d, h = 0.78) {
  const tm = poolTrim.get(120);
  const gl = poolGlass.get(100);
  const colFrame = hexToLinear("#4A4845");
  const colAmberGlass = hexToLinear("#D8A66A");

  // Concrete curb ring
  tm.addBox(cx, yRoof + 0.18, cz + d * 0.5 - 0.09, w, 0.36, 0.18, hexToLinear("#DFD6C5"), { groundY: yRoof });
  tm.addBox(cx, yRoof + 0.18, cz - d * 0.5 + 0.09, w, 0.36, 0.18, hexToLinear("#DFD6C5"), { groundY: yRoof });
  tm.addBox(cx - w * 0.5 + 0.09, yRoof + 0.18, cz, 0.18, 0.36, d - 0.36, hexToLinear("#DFD6C5"), { groundY: yRoof });
  tm.addBox(cx + w * 0.5 - 0.09, yRoof + 0.18, cz, 0.18, 0.36, d - 0.36, hexToLinear("#DFD6C5"), { groundY: yRoof });

  // Pitched glazed skylight prism
  gl.addGabledRoof(cx, yRoof + 0.34, cz, w - 0.12, h, d - 0.12, colAmberGlass, { groundY: yRoof });

  // Dark bronze ridge & glazing ribs
  tm.addBox(cx, yRoof + 0.34 + h + 0.02, cz, 0.08, 0.08, d - 0.08, colFrame, { groundY: yRoof });
  const nRibs = Math.max(2, Math.floor(d / 1.1));
  for (let i = 0; i <= nRibs; i++) {
    const rz = cz - (d - 0.16) * 0.5 + ((d - 0.16) * i) / nRibs;
    tm.addBox(cx, yRoof + 0.36 + h * 0.5, rz, w - 0.08, 0.06, 0.06, colFrame, { groundY: yRoof });
  }
}

/**
 * Adds a Guadalajara rooftop water tank (tinaco) on a masonry stand.
 */
function addTinaco(poolBase, poolTank, cx, yRoof, cz) {
  const bs = poolBase.get(60);
  const tk = poolTank.get(180);
  const colPlinth = hexToLinear("#D6C5AA");
  const colBeigeTank = hexToLinear("#CBB692");
  const colLid = hexToLinear("#4A4845");

  bs.addBox(cx, yRoof + 0.32, cz, 1.25, 0.64, 1.25, colPlinth, { groundY: yRoof });
  tk.addCylinder(cx, yRoof + 0.64, cz, 0.54, 0.54, 1.15, 14, colBeigeTank, { groundY: yRoof });
  tk.addCylinder(cx, yRoof + 1.79, cz, 0.54, 0.28, 0.22, 14, shadeColor(colBeigeTank, 0.94), { groundY: yRoof });
  tk.addCylinder(cx, yRoof + 2.01, cz, 0.29, 0.29, 0.08, 12, colLid, { groundY: yRoof });
}

function buildC91() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C91_Vallarta_Universidad_Bloque_Naciones_Unidas_Poniente");

  // Warm Zero-Blue Guadalajara PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Naciones_Unidas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matTactile = scene.addMaterial("Tactil_Amarillo_Seguridad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
  });
  const matStucco = scene.addMaterial("Estuco_Vallarta_Universidad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Teja_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Arquitectonico_Ambar", {
    baseColorFactor: [0.40, 0.32, 0.24, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matOledAmber = scene.addMaterial("Luminaria_OLED_Ambar_C91", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.95, 0.58, 0.16],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (#E8DEC8, #D6C5AA, #B86B43, #F2EFE9, #4A4845, #2D6A4F) + warm accents
  const colCream = hexToLinear("#E8DEC8");
  const colSandstone = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colAsphalt = hexToLinear("#353230");
  const colAsphaltMark = hexToLinear("#ECE5D5");
  const colSidewalk = hexToLinear("#D8D0C2");
  const colSidewalkAlt = hexToLinear("#CDC3B2");
  const colCurb = hexToLinear("#C5B9A6");
  const colTactileYellow = hexToLinear("#E8AA20");
  const colGlassTint = hexToLinear("#6B533B");
  const colIron = hexToLinear("#2C2926");
  const colBronze = hexToLinear("#9A6B3E");
  const colWood = hexToLinear("#7A4E2D");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");

  // Layout (exact 68 x 18 x 92 m footprint, centered at XZ (0,0), base Y = 0.000):
  //   Full parcel / asphalt streetbed: X in [-34, +34], Z in [-46, +46]
  //   Raised 0.16m banqueta island:    X in [-30, +30], Z in [-40, +36]
  //   South facade block (+Z front):   X in [-25.5, +25.5], Z in [+4.0, +28.0]
  //   North facade block (-Z rear):    X in [-25.5, +25.5], Z in [-32.0, -6.0]
  //   Central pedestrian courtyard:    X in [-25.5, +25.5], Z in [-6.0, +4.0]
  //   entrance_main (+Z):              localX = 0, localZ = +28.0, width = 3.6m, height = 4.0m, hollowDepth = 6.2m
  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (base asphalt Y=0.000 + 0.16m raised sidewalks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "c91_road_base");
    const poolMark = createPrimPool(grp, matConcrete, "c91_road_marks");
    const poolSw = createPrimPool(grp, matConcrete, "c91_banqueta_pavers");
    const poolCurb = createPrimPool(grp, matConcrete, "c91_beveled_curb");
    const poolIron = createPrimPool(grp, matBronzeIron, "c91_manholes_drains");

    // Full 68 x 92m asphalt bed strictly grounded at Y = 0.0000m
    poolRoad.get(40).addBox(0, 0.01, 0, 68.0, 0.02, 92.0, colAsphalt, { groundY: 0.0 });

    // Subtle crowned wearing surface along Av. Naciones Unidas (+Z: Z = +36.0..+46.0)
    const nRoadSegs = 24;
    for (let i = 0; i < nRoadSegs; i++) {
      const x0 = -34.0 + (68.0 * i) / nRoadSegs;
      const x1 = -34.0 + (68.0 * (i + 1)) / nRoadSegs;
      const xm = (x0 + x1) * 0.5;
      poolRoad.get(32).addBox(xm, 0.024, 41.0, x1 - x0 - 0.02, 0.012, 9.8, i % 2 === 0 ? colAsphalt : shadeColor(colAsphalt, 1.05), { groundY: 0.0 });
    }

    // Dashed centerline & edge lane lines on Av. Naciones Unidas
    for (let x = -30; x <= 30; x += 6) {
      poolMark.get(28).addBox(x, 0.032, 41.0, 3.0, 0.008, 0.18, colAsphaltMark, { groundY: 0.0 });
    }
    poolMark.get(40).addBox(0, 0.032, 36.4, 66.0, 0.008, 0.12, shadeColor(colAsphaltMark, 0.9), { groundY: 0.0 });
    poolMark.get(40).addBox(0, 0.032, 45.6, 66.0, 0.008, 0.12, shadeColor(colAsphaltMark, 0.9), { groundY: 0.0 });

    // Crosswalk zebra stripes across Av. Naciones Unidas at X = ±16
    for (const cx of [-16.0, 16.0]) {
      for (let z = 36.9; z <= 45.1; z += 1.05) {
        poolMark.get(28).addBox(cx, 0.033, z, 2.8, 0.009, 0.50, colAsphaltMark, { groundY: 0.0 });
      }
    }

    // Side & rear asphalt lane markings
    for (let z = -38; z <= 32; z += 7) {
      poolMark.get(28).addBox(-32.0, 0.026, z, 0.12, 0.007, 2.6, shadeColor(colAsphaltMark, 0.85), { groundY: 0.0 });
      poolMark.get(28).addBox(32.0, 0.026, z, 0.12, 0.007, 2.6, shadeColor(colAsphaltMark, 0.85), { groundY: 0.0 });
    }
    for (let x = -28; x <= 28; x += 6.5) {
      poolMark.get(28).addBox(x, 0.026, -43.0, 2.8, 0.007, 0.12, shadeColor(colAsphaltMark, 0.85), { groundY: 0.0 });
    }

    // Cast-iron utility manholes & storm grates
    for (const [mx, mz] of [[-22, 41.2], [0, 42.5], [22, 40.6], [-32.0, 12.0], [32.0, -8.0], [8.0, -43.0]]) {
      poolIron.get(80).addCylinder(mx, 0.028, mz, 0.42, 0.42, 0.018, 16, colCharcoal, { groundY: 0.0 });
      poolIron.get(40).addRing(mx, 0.032, mz, 0.34, 0.44, 0.018, 16, colIron, { groundY: 0.0 });
    }

    // Main 0.16m raised banqueta slab (core slightly inset from beveled curb strips)
    const ySw = 0.16;
    poolSw.get(64).addBox(0, ySw * 0.5, -2.0, 59.2, ySw, 75.2, colSidewalk, { groundY: 0.0 });

    // Articulated sidewalk paver grid along the +Z Av. Naciones Unidas promenade (Z = +28.0..+35.6)
    const paverCols = 24;
    const paverRows = 4;
    const pw = 59.0 / paverCols;
    const pd = 7.4 / paverRows;
    for (let r = 0; r < paverRows; r++) {
      for (let c = 0; c < paverCols; c++) {
        const px = -29.5 + (c + 0.5) * pw;
        const pz = 28.2 + (r + 0.5) * pd;
        const tint = (r + c) % 2 === 0 ? colSidewalk : colSidewalkAlt;
        poolSw.get(28).addBox(px, ySw + 0.004, pz, pw - 0.05, 0.008, pd - 0.05, tint, { groundY: 0.0 });
      }
    }

    // Side promenade pavers (-X and +X walkways)
    for (let z = -38; z < 28; z += 3.0) {
      const idx = Math.floor((z + 40) / 3.0);
      const tint = idx % 2 === 0 ? colSidewalk : colSidewalkAlt;
      poolSw.get(56).addBox(-27.8, ySw + 0.004, z + 1.5, 3.6, 0.008, 2.94, tint, { groundY: 0.0 });
      poolSw.get(56).addBox(27.8, ySw + 0.004, z + 1.5, 3.6, 0.008, 2.94, tint, { groundY: 0.0 });
    }

    // Central courtyard decorative pavers (Z = -6.0..+4.0)
    for (let x = -24; x < 24; x += 2.4) {
      for (let z = -5.5; z < 3.5; z += 2.25) {
        const alt = (Math.floor(x / 2.4) + Math.floor(z / 2.25)) % 2 === 0;
        poolSw.get(28).addBox(x + 1.2, ySw + 0.006, z + 1.12, 2.32, 0.012, 2.18, alt ? colSandstone : colCream, { groundY: 0.0 });
      }
    }

    // Beveled perimeter curbs (segmented with joint gaps) around X in [-30, +30], Z in [-40, +36]
    // +Z curb along Av. Naciones Unidas
    for (let x = -27.5; x < 27.5; x += 2.5) {
      // Leave clean recess gap for corner ramps (±16, ±28.5) & west driveway apron (-20..-15 -> shifted to -22.8..-18.6)
      if ((x >= -17.4 && x <= -14.6) || (x >= 14.6 && x <= 17.4) || (x >= -23.0 && x <= -18.5)) continue;
      addBeveledCurbStrip(poolCurb.get(60), x + 0.03, x + 2.47, 35.6, 36.0, 0.02, ySw, "+Z", colCurb);
    }
    // -Z rear curb
    for (let x = -27.5; x < 27.5; x += 2.5) {
      if (x >= 4.0 && x <= 9.0) continue; // rear driveway apron
      addBeveledCurbStrip(poolCurb.get(60), x + 0.03, x + 2.47, -40.0, -39.6, 0.02, ySw, "-Z", colCurb);
    }
    // -X curb
    for (let z = -37.5; z < 33.5; z += 2.5) {
      if (z >= -2.5 && z <= 2.5) continue; // side driveway apron
      addBeveledCurbStrip(poolCurb.get(60), -30.0, -29.6, z + 0.03, z + 2.47, 0.02, ySw, "-X", colCurb);
    }
    // +X curb
    for (let z = -37.5; z < 33.5; z += 2.5) {
      if (z >= -2.5 && z <= 2.5) continue; // side driveway apron
      addBeveledCurbStrip(poolCurb.get(60), 29.6, 30.0, z + 0.03, z + 2.47, 0.02, ySw, "+X", colCurb);
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (yellow truncated domes at corners + crosswalks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "c91_ramp_flares");
    const poolTac = createPrimPool(grp, matTactile, "c91_tactile_domes");

    const addTactileRamp = (cx, cz, facing, width = 2.6, depth = 1.65) => {
      const yTop = 0.16;
      const yBot = 0.022;
      const rm = poolRamp.get(120);
      const tc = poolTac.get(950);

      const isZ = facing === "+Z" || facing === "-Z";
      const s = facing === "+Z" || facing === "+X" ? 1 : -1;

      if (isZ) {
        const zOuter = cz + s * (depth * 0.5);
        const zInner = cz - s * (depth * 0.5);
        const p0 = [cx - width * 0.5, yBot, zOuter];
        const p1 = [cx + width * 0.5, yBot, zOuter];
        const p2 = [cx + width * 0.5, yTop, zInner];
        const p3 = [cx - width * 0.5, yTop, zInner];
        if (s > 0) rm.addFlatQuad(p0, p1, p2, p3, colCurb, { groundY: 0.0 });
        else rm.addFlatQuad(p1, p0, p3, p2, colCurb, { groundY: 0.0 });

        // Flared cheek wings
        rm.addBox(cx - width * 0.5 - 0.18, 0.09, cz, 0.36, 0.14, depth, shadeColor(colCurb, 0.92), { groundY: 0.0 });
        rm.addBox(cx + width * 0.5 + 0.18, 0.09, cz, 0.36, 0.14, depth, shadeColor(colCurb, 0.92), { groundY: 0.0 });

        // Yellow tactile mat base + raised truncated domes
        const matZ = cz + s * (depth * 0.22);
        tc.addBox(cx, 0.068, matZ, width - 0.24, 0.024, 0.62, colTactileYellow, { groundY: 0.0 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = 0; iz <= 1; iz++) {
            const dx = cx + ix * 0.36;
            const dz = matZ + (iz === 0 ? -0.14 : 0.14);
            tc.addCylinder(dx, 0.078, dz, 0.042, 0.024, 0.020, 5, shadeColor(colTactileYellow, 1.06), { groundY: 0.0 });
          }
        }
      } else {
        const xOuter = cx + s * (depth * 0.5);
        const xInner = cx - s * (depth * 0.5);
        const p0 = [xOuter, yBot, cz + width * 0.5];
        const p1 = [xOuter, yBot, cz - width * 0.5];
        const p2 = [xInner, yTop, cz - width * 0.5];
        const p3 = [xInner, yTop, cz + width * 0.5];
        if (s > 0) rm.addFlatQuad(p0, p1, p2, p3, colCurb, { groundY: 0.0 });
        else rm.addFlatQuad(p1, p0, p3, p2, colCurb, { groundY: 0.0 });

        rm.addBox(cx, 0.09, cz - width * 0.5 - 0.18, depth, 0.14, 0.36, shadeColor(colCurb, 0.92), { groundY: 0.0 });
        rm.addBox(cx, 0.09, cz + width * 0.5 + 0.18, depth, 0.14, 0.36, shadeColor(colCurb, 0.92), { groundY: 0.0 });

        const matX = cx + s * (depth * 0.22);
        tc.addBox(matX, 0.068, cz, 0.62, 0.024, width - 0.24, colTactileYellow, { groundY: 0.0 });
        for (let iz = -2; iz <= 2; iz++) {
          for (let ix = 0; ix <= 1; ix++) {
            const dx = matX + (ix === 0 ? -0.14 : 0.14);
            const dz = cz + iz * 0.36;
            tc.addCylinder(dx, 0.078, dz, 0.042, 0.024, 0.020, 5, shadeColor(colTactileYellow, 1.06), { groundY: 0.0 });
          }
        }
      }
    };

    // 4 banqueta corner double-ramps
    addTactileRamp(-28.4, 35.15, "+Z", 2.4, 1.7);
    addTactileRamp(28.4, 35.15, "+Z", 2.4, 1.7);
    addTactileRamp(-28.4, -39.15, "-Z", 2.4, 1.7);
    addTactileRamp(28.4, -39.15, "-Z", 2.4, 1.7);

    // Side-facing corner ramps
    addTactileRamp(-29.15, 34.0, "-X", 2.2, 1.7);
    addTactileRamp(29.15, 34.0, "+X", 2.2, 1.7);
    addTactileRamp(-29.15, -38.0, "-X", 2.2, 1.7);
    addTactileRamp(29.15, -38.0, "+X", 2.2, 1.7);

    // Mid-block crosswalk tactile ramps along Av. Naciones Unidas (+Z)
    addTactileRamp(-16.0, 35.15, "+Z", 2.6, 1.7);
    addTactileRamp(16.0, 35.15, "+Z", 2.6, 1.7);

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (vehicular sloped aprons + recessed cochera thresholds)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcrete, "c91_driveway_aprons");
    const poolGate = createPrimPool(grp, matBronzeIron, "c91_driveway_gates");

    const addApron = (cx, cz, facing, width = 4.5, depth = 2.0) => {
      const cc = poolConc.get(160);
      const gt = poolGate.get(200);
      const isZ = facing === "+Z" || facing === "-Z";
      const s = facing === "+Z" || facing === "+X" ? 1 : -1;

      if (isZ) {
        const zOuter = cz + s * (depth * 0.5);
        const zInner = cz - s * (depth * 0.5);
        const p0 = [cx - width * 0.5, 0.025, zOuter];
        const p1 = [cx + width * 0.5, 0.025, zOuter];
        const p2 = [cx + width * 0.5, 0.162, zInner];
        const p3 = [cx - width * 0.5, 0.162, zInner];
        if (s > 0) cc.addFlatQuad(p0, p1, p2, p3, shadeColor(colSidewalkAlt, 0.94), { groundY: 0.0 });
        else cc.addFlatQuad(p1, p0, p3, p2, shadeColor(colSidewalkAlt, 0.94), { groundY: 0.0 });

        // Scored expansion joints & flared cheek curbs
        cc.addBox(cx - width * 0.5 - 0.35, 0.09, cz, 0.70, 0.145, depth, colCurb, { groundY: 0.0 });
        cc.addBox(cx + width * 0.5 + 0.35, 0.09, cz, 0.70, 0.145, depth, colCurb, { groundY: 0.0 });
        // Steel drain grate across apron throat
        gt.addBox(cx, 0.036, zOuter - s * 0.25, width - 0.2, 0.02, 0.26, colIron, { groundY: 0.0 });
        // Low recessed concrete wheel stops
        cc.addBox(cx - 1.1, 0.21, zInner - s * 1.1, 1.4, 0.10, 0.18, colTactileYellow, { groundY: 0.16 });
        cc.addBox(cx + 1.1, 0.21, zInner - s * 1.1, 1.4, 0.10, 0.18, colTactileYellow, { groundY: 0.16 });
      } else {
        const xOuter = cx + s * (depth * 0.5);
        const xInner = cx - s * (depth * 0.5);
        const p0 = [xOuter, 0.025, cz + width * 0.5];
        const p1 = [xOuter, 0.025, cz - width * 0.5];
        const p2 = [xInner, 0.162, cz - width * 0.5];
        const p3 = [xInner, 0.162, cz + width * 0.5];
        if (s > 0) cc.addFlatQuad(p0, p1, p2, p3, shadeColor(colSidewalkAlt, 0.94), { groundY: 0.0 });
        else cc.addFlatQuad(p1, p0, p3, p2, shadeColor(colSidewalkAlt, 0.94), { groundY: 0.0 });

        cc.addBox(cx, 0.09, cz - width * 0.5 - 0.35, depth, 0.145, 0.70, colCurb, { groundY: 0.0 });
        cc.addBox(cx, 0.09, cz + width * 0.5 + 0.35, depth, 0.145, 0.70, colCurb, { groundY: 0.0 });
        gt.addBox(xOuter - s * 0.25, 0.036, cz, 0.26, 0.02, width - 0.2, colIron, { groundY: 0.0 });
      }
    };

    // Av. Naciones Unidas west cochera apron (+Z)
    addApron(-20.8, 35.0, "+Z", 4.4, 2.0);
    // Side service driveway aprons (-X and +X into central patio)
    addApron(-29.0, 0.0, "-X", 4.8, 2.0);
    addApron(29.0, 0.0, "+X", 4.8, 2.0);
    // Rear service delivery apron (-Z)
    addApron(6.5, -39.0, "-Z", 4.8, 2.0);

    // Sliding wrought-iron service gates recessed on -X and +X sides of courtyard
    const addServiceGate = (gx, gz) => {
      const gt = poolGate.get(320);
      gt.addBox(gx, 1.35, gz - 2.35, 0.18, 2.40, 0.18, colCharcoal, { groundY: 0.16 });
      gt.addBox(gx, 1.35, gz + 2.35, 0.18, 2.40, 0.18, colCharcoal, { groundY: 0.16 });
      gt.addBox(gx, 2.42, gz, 0.08, 0.08, 4.6, colIron, { groundY: 0.16 });
      gt.addBox(gx, 0.38, gz, 0.08, 0.08, 4.6, colIron, { groundY: 0.16 });
      for (let i = -10; i <= 10; i++) {
        gt.addBox(gx, 1.40, gz + i * 0.21, 0.03, 2.02, 0.03, colIron, { groundY: 0.16 });
      }
    };
    addServiceGate(-25.8, 0.0);
    addServiceGate(25.8, 0.0);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside sidewalk pits & courtyard)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolStone = createPrimPool(grp, matConcrete, "c91_tree_pit_curbs");
    const poolWood = createPrimPool(grp, matTerracotta, "c91_tree_trunks");
    const poolFol = createPrimPool(grp, matBotanical, "c91_jacaranda_primavera_canopy");
    const poolIron = createPrimPool(grp, matBronzeIron, "c91_tree_grates");

    // +Z Av. Naciones Unidas sidewalk promenade trees (strictly on 0.16m banqueta at Z = +32.8)
    const frontTrees = [
      [-12.0, 32.8, "jacaranda"],
      [-6.0, 32.8, "primavera"],
      [6.0, 32.8, "jacaranda"],
      [12.0, 32.8, "primavera"],
      [22.5, 32.8, "jacaranda"],
    ];
    // Side sidewalk trees (-X and +X on 0.16m banqueta)
    const sideTrees = [
      [-27.8, 18.0, "primavera"],
      [-27.8, -18.0, "jacaranda"],
      [27.8, 18.0, "jacaranda"],
      [27.8, -18.0, "primavera"],
    ];
    // Rear & central courtyard trees (all on 0.16m banqueta/patio)
    const courtTrees = [
      [-12.0, -1.0, "jacaranda"],
      [0.0, -1.0, "primavera"],
      [12.0, -1.0, "jacaranda"],
      [-14.0, -35.8, "primavera"],
      [18.0, -35.8, "jacaranda"],
    ];

    const allTrees = [...frontTrees, ...sideTrees, ...courtTrees];
    for (let i = 0; i < allTrees.length; i++) {
      const [tx, tz, sp] = allTrees[i];
      addSidewalkTree(poolStone, poolWood, poolFol, poolIron, tx, 0.16, tz, sp, i + 11);
    }

    // Low ornamental planter beds flanking the courtyard & main entrance promenade
    const planterSpots = [
      [-4.2, 29.8], [4.2, 29.8], [-9.2, 29.8], [9.2, 29.8],
      [-6.5, -1.0], [6.5, -1.0],
    ];
    for (let i = 0; i < planterSpots.length; i++) {
      const [px, pz] = planterSpots[i];
      poolStone.get(40).addBox(px, 0.16 + 0.24, pz, 1.5, 0.48, 0.85, colSandstone, { groundY: 0.16 });
      poolFol.get(160).addSphere(px - 0.35, 0.16 + 0.62, pz, 0.42, 0.28, 0.34, 6, 8, colJade, { groundY: 0.16 });
      poolFol.get(160).addSphere(px + 0.32, 0.16 + 0.65, pz, 0.40, 0.30, 0.32, 6, 8, shadeColor(colJade, 1.18), { groundY: 0.16 });
      poolFol.get(100).addSphere(px, 0.16 + 0.72, pz, 0.28, 0.22, 0.26, 6, 7, i % 2 === 0 ? hexToLinear("#A87391") : colOrange, { groundY: 0.16 });
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 5. entrance_main (TRUE OPEN walkable portal at localX = 0, localZ = +28.0)
  //    width = 3.6m (X: -1.8..+1.8), height = 4.0m (Y: 0.16..4.16), hollow depth = 6.2m (Z: +28.0..+21.8)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolTrim = createPrimPool(grp, matConcrete, "c91_ent_travertine");
    const poolWood = createPrimPool(grp, matTerracotta, "c91_ent_parota");
    const poolMetal = createPrimPool(grp, matBronzeIron, "c91_ent_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "c91_ent_glass");
    const poolGlow = createPrimPool(grp, matOledAmber, "c91_ent_amber_cove");

    const yF = 0.16;
    const zFront = 28.0;
    const zBack = 21.8;
    const depth = zFront - zBack; // 6.2m >= 4.8m
    const halfW = 1.80; // 3.6m >= 2.8m
    const entH = 4.00; // >= 3.4m

    // Interior terrazzo vestibule floor strictly at Y = 0.16
    poolTrim.get(40).addBox(0, yF + 0.01, zBack + depth * 0.5, halfW * 2 + 0.8, 0.02, depth + 0.4, colCream, { groundY: 0.0 });
    // Entry threshold brass strip
    poolMetal.get(32).addBox(0, yF + 0.022, zFront + 0.02, halfW * 2, 0.016, 0.12, colBronze, { groundY: 0.16 });

    // Sculpted travertine jamb pilasters framing the OPEN portal
    poolTrim.get(160).addBox(-halfW - 0.34, yF + entH * 0.5, zFront + 0.18, 0.68, entH, 0.72, colSandstone, { groundY: yF });
    poolTrim.get(160).addBox(halfW + 0.34, yF + entH * 0.5, zFront + 0.18, 0.68, entH, 0.72, colSandstone, { groundY: yF });
    // Jamb plinth bases & capitals
    poolTrim.get(120).addBox(-halfW - 0.34, yF + 0.25, zFront + 0.22, 0.78, 0.50, 0.82, colCharcoal, { groundY: yF });
    poolTrim.get(120).addBox(halfW + 0.34, yF + 0.25, zFront + 0.22, 0.78, 0.50, 0.82, colCharcoal, { groundY: yF });
    poolTrim.get(120).addBox(-halfW - 0.34, yF + entH - 0.15, zFront + 0.22, 0.80, 0.30, 0.84, colCream, { groundY: yF });
    poolTrim.get(120).addBox(halfW + 0.34, yF + entH - 0.15, zFront + 0.22, 0.80, 0.30, 0.84, colCream, { groundY: yF });

    // Upper lintel transom beam ABOVE Y = 4.16 (never blocking doorway!)
    poolTrim.get(80).addBox(0, yF + entH + 0.24, zFront + 0.16, (halfW + 0.68) * 2, 0.48, 0.68, colCream, { groundY: yF });
    poolMetal.get(40).addBox(0, yF + entH + 0.50, zFront + 0.24, (halfW + 0.72) * 2, 0.10, 0.74, colBronze, { groundY: yF });

    // Cantilevered bronze-and-glass entrance marquee canopy projecting onto sidewalk
    poolMetal.get(80).addBox(0, yF + entH + 0.18, zFront + 1.55, 5.4, 0.16, 2.7, colIron, { groundY: yF });
    poolGlass.get(40).addBox(0, yF + entH + 0.28, zFront + 1.55, 5.0, 0.04, 2.35, colGlassTint, { groundY: yF });
    // Subtle warm-amber LED under-canopy strips
    poolGlow.get(60).addBox(0, yF + entH + 0.08, zFront + 2.55, 4.4, 0.04, 0.10, colAmber, { groundY: yF });
    poolGlow.get(60).addBox(0, yF + entH + 0.08, zFront + 1.15, 4.4, 0.04, 0.10, colAmber, { groundY: yF });
    // Diagonal canopy tension rods
    poolMetal.get(60).addTube([[-2.3, yF + entH + 0.26, zFront + 2.6], [-2.3, yF + entH + 1.25, zFront + 0.12]], 0.032, 6, colBronze, { groundY: yF });
    poolMetal.get(60).addTube([[2.3, yF + entH + 0.26, zFront + 2.6], [2.3, yF + entH + 1.25, zFront + 0.12]], 0.032, 6, colBronze, { groundY: yF });

    // Hollow interior vestibule side walls with vertical parota wood slats
    poolTrim.get(80).addBox(-halfW - 0.16, yF + entH * 0.5, zBack + depth * 0.5, 0.32, entH, depth, colWhite, { groundY: yF });
    poolTrim.get(80).addBox(halfW + 0.16, yF + entH * 0.5, zBack + depth * 0.5, 0.32, entH, depth, colWhite, { groundY: yF });
    for (let z = zBack + 0.45; z < zFront - 0.2; z += 0.36) {
      poolWood.get(56).addBox(-halfW + 0.04, yF + entH * 0.48, z, 0.06, entH - 0.45, 0.09, colWood, { groundY: yF });
      poolWood.get(56).addBox(halfW - 0.04, yF + entH * 0.48, z, 0.06, entH - 0.45, 0.09, colWood, { groundY: yF });
    }

    // Interior vestibule ceiling slab + warm-amber recessed light coves
    poolTrim.get(40).addBox(0, yF + entH + 0.08, zBack + depth * 0.5, halfW * 2 + 0.4, 0.16, depth, colCream, { groundY: yF });
    poolGlow.get(40).addBox(0, yF + entH - 0.01, zBack + depth * 0.35, 2.2, 0.03, 0.16, colAmber, { groundY: yF });
    poolGlow.get(40).addBox(0, yF + entH - 0.01, zBack + depth * 0.72, 2.2, 0.03, 0.16, colAmber, { groundY: yF });

    // Rear glazed lobby wall at Z = +21.8 (back of the 6.2m hollow vestibule)
    poolGlass.get(32).addBox(0, yF + entH * 0.5, zBack, halfW * 2 + 0.1, entH, 0.06, colGlassTint, { groundY: yF });
    poolMetal.get(120).addBox(-0.92, yF + entH * 0.5, zBack + 0.04, 0.08, entH, 0.08, colBronze, { groundY: yF });
    poolMetal.get(120).addBox(0.92, yF + entH * 0.5, zBack + 0.04, 0.08, entH, 0.08, colBronze, { groundY: yF });
    poolMetal.get(120).addBox(0, yF + 2.45, zBack + 0.04, halfW * 2, 0.08, 0.08, colBronze, { groundY: yF });
    // Brass push handles
    poolMetal.get(40).addBox(-0.14, yF + 1.12, zBack + 0.10, 0.035, 0.72, 0.035, colBronze, { groundY: yF });
    poolMetal.get(40).addBox(0.14, yF + 1.12, zBack + 0.10, 0.035, 0.72, 0.035, colBronze, { groundY: yF });

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (+Z Av. Naciones Unidas frontage, stepped 2–5 stories)
  //    Strictly leaves X in [-1.8, +1.8], Y in [0.16, 4.16], Z in [+21.8, +28.0] 100% OPEN!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "c91_south_stucco_walls");
    const poolTerra = createPrimPool(grp, matTerracotta, "c91_south_terracotta");
    const poolTrim = createPrimPool(grp, matConcrete, "c91_south_trim");
    const poolGlass = createPrimPool(grp, matGlass, "c91_south_glass");
    const poolIron = createPrimPool(grp, matBronzeIron, "c91_south_iron");

    const yF = 0.16;
    const zF = 28.0;
    const zB = 4.0;
    const massD = zF - zB; // 24.0m

    // West stepped wing (3 stories: 11.4m, X in [-25.5, -13.5])
    const wH = 11.2;
    poolWall.get(80).addBox(-19.5, yF + wH * 0.5, zB + massD * 0.5, 12.0, wH, massD, colCream, { groundY: yF });
    // Center-west stepped wing (4 stories: 14.0m, X in [-13.5, -1.8])
    const cwH = 13.8;
    poolWall.get(80).addBox(-7.65, yF + cwH * 0.5, zB + massD * 0.5, 11.7, cwH, massD, colWhite, { groundY: yF });
    // Center-east stepped wing (4 stories: 13.8m, X in [+1.8, +13.5])
    poolWall.get(80).addBox(7.65, yF + cwH * 0.5, zB + massD * 0.5, 11.7, cwH, massD, colWhite, { groundY: yF });
    // East stepped wing (2–3 stories: 9.8m, X in [+13.5, +25.5])
    const eH = 9.8;
    poolWall.get(80).addBox(19.5, yF + eH * 0.5, zB + massD * 0.5, 12.0, eH, massD, colSandstone, { groundY: yF });

    // Central bay REAR core behind the hollow vestibule (Z: 4.0..21.8 ONLY!) and UPPER bay above entrance_main (Y: 4.16..15.2)
    poolWall.get(80).addBox(0, yF + 7.5, (zB + 21.8) * 0.5, 3.6, 15.0, 21.8 - zB, colTerracotta, { groundY: yF });
    poolWall.get(80).addBox(0, yF + 4.0 + (15.2 - 4.0) * 0.5, (21.8 + zF) * 0.5, 3.6, 15.2 - 4.0, zF - 21.8, colTerracotta, { groundY: yF });

    // Molded horizontal cornices & stringcourses (centered over each wing, never crossing entrance_main!)
    poolTrim.get(100).addCorniceProfile(-19.5, yF + wH - 0.1, zF + 0.05, 12.0, 0.42, null, colCream, { groundY: yF });
    poolTrim.get(100).addCorniceProfile(-7.65, yF + cwH - 0.1, zF + 0.05, 11.7, 0.46, null, colSandstone, { groundY: yF });
    poolTrim.get(100).addCorniceProfile(7.65, yF + cwH - 0.1, zF + 0.05, 11.7, 0.46, null, colSandstone, { groundY: yF });
    poolTrim.get(100).addCorniceProfile(19.5, yF + eH - 0.1, zF + 0.05, 12.0, 0.42, null, colCream, { groundY: yF });
    poolTrim.get(100).addCorniceProfile(0.0, yF + 15.1, zF + 0.10, 4.0, 0.52, null, colCream, { groundY: yF });

    // Ground-floor dark stone wainscot plinth (split left and right of entrance_main)
    poolTrim.get(80).addBox(-13.65, yF + 0.45, zF + 0.06, 23.7, 0.90, 0.16, colCharcoal, { groundY: yF });
    poolTrim.get(80).addBox(13.65, yF + 0.45, zF + 0.06, 23.7, 0.90, 0.16, colCharcoal, { groundY: yF });

    // Ground-floor retail/arcade columns centered on left (X=-24.8..-3.8) and right (X=+3.8..+24.8) of entrance_main
    poolTrim.get(400).addArcadeRow(-14.3, yF, zF + 0.42, 5, 4.2, 3.85, 0.72, 0.46, colSandstone, { groundY: yF });
    poolTrim.get(400).addArcadeRow(14.3, yF, zF + 0.42, 5, 4.2, 3.85, 0.72, 0.46, colSandstone, { groundY: yF });

    // Recessed storefront windows & upper-story windows with wrought-iron balconies on +Z
    const addBlockWindows = (xCoords, floors, faceZ, facing, withBalconyStart = 1) => {
      for (let f = 0; f < floors; f++) {
        const wy = yF + (f === 0 ? 2.1 : 4.2 + f * 3.1);
        const wh = f === 0 ? 2.55 : 2.05;
        for (const wx of xCoords) {
          addWindowBay(poolWall, poolTrim, poolGlass, poolIron, wx, wy, faceZ, f === 0 ? 2.2 : 1.75, wh, facing, colCream, colGlassTint, colIron, f >= withBalconyStart);
        }
      }
    };
    addBlockWindows([-22.5, -18.5, -15.2], 3, zF, "+Z", 1);
    addBlockWindows([-11.2, -7.6, -4.2], 4, zF, "+Z", 1);
    addBlockWindows([4.2, 7.6, 11.2], 4, zF, "+Z", 1);
    addBlockWindows([15.2, 19.2, 23.0], 3, zF, "+Z", 1);
    // Upper tower windows directly ABOVE entrance_main (starts at floor 2, Y > 6m)
    for (let f = 1; f < 4; f++) {
      addWindowBay(poolWall, poolTrim, poolGlass, poolIron, 0, yF + 4.2 + f * 3.1, zF, 1.85, 2.05, "+Z", colSandstone, colGlassTint, colIron, true);
    }

    // Rear courtyard (-Z) facade windows
    addBlockWindows([-22.0, -16.5, -10.5, -4.5, 4.5, 10.5, 16.5, 22.0], 3, zB, "-Z", 2);

    // Side (-X and +X) facade windows
    for (let f = 0; f < 3; f++) {
      const wy = yF + (f === 0 ? 2.2 : 4.2 + f * 3.1);
      for (const wz of [8.5, 14.0, 19.5, 24.5]) {
        addWindowBay(poolWall, poolTrim, poolGlass, poolIron, -25.5, wy, wz, 1.65, 1.95, "-X", colCream, colGlassTint, colIron, f >= 1);
        addWindowBay(poolWall, poolTrim, poolGlass, poolIron, 25.5, wy, wz, 1.65, 1.95, "+X", colCream, colGlassTint, colIron, f >= 1);
      }
    }

    // Decorative terracotta vertical pilaster accents between wings
    for (const px of [-13.5, 13.5]) {
      poolTerra.get(60).addBox(px, yF + 6.4, zF + 0.14, 0.56, 12.8, 0.28, colTerracotta, { groundY: yF });
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({
      name: "South_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped (-Z block across central courtyard, 2–5 stories)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "c91_north_stucco_walls");
    const poolTerra = createPrimPool(grp, matTerracotta, "c91_north_terracotta");
    const poolTrim = createPrimPool(grp, matConcrete, "c91_north_trim");
    const poolGlass = createPrimPool(grp, matGlass, "c91_north_glass");
    const poolIron = createPrimPool(grp, matBronzeIron, "c91_north_iron");

    const yF = 0.16;
    const zF = -6.0; // courtyard face (+Z)
    const zB = -32.0; // rear street face (-Z)
    const massD = zF - zB; // 26.0m

    // West wing (2 stories: 7.8m)
    poolWall.get(80).addBox(-19.5, yF + 3.9, zB + massD * 0.5, 12.0, 7.8, massD, colSandstone, { groundY: yF });
    // Center-west wing (5 stories: 15.6m)
    poolWall.get(80).addBox(-6.5, yF + 7.8, zB + massD * 0.5, 14.0, 15.6, massD, colCream, { groundY: yF });
    // Center-east wing (4 stories: 12.6m)
    poolWall.get(80).addBox(7.0, yF + 6.3, zB + massD * 0.5, 13.0, 12.6, massD, colWhite, { groundY: yF });
    // East wing (3 stories: 9.6m)
    poolWall.get(80).addBox(19.5, yF + 4.8, zB + massD * 0.5, 12.0, 9.6, massD, colTerracotta, { groundY: yF });

    // Cornices on courtyard (+Z) face centered on each wing
    poolTrim.get(100).addCorniceProfile(-19.5, yF + 7.7, zF + 0.05, 12.0, 0.42, null, colCream, { groundY: yF });
    poolTrim.get(100).addCorniceProfile(-6.5, yF + 15.5, zF + 0.06, 14.0, 0.48, null, colWhite, { groundY: yF });
    poolTrim.get(100).addCorniceProfile(7.0, yF + 12.5, zF + 0.05, 13.0, 0.44, null, colSandstone, { groundY: yF });
    poolTrim.get(100).addCorniceProfile(19.5, yF + 9.5, zF + 0.05, 12.0, 0.42, null, colCream, { groundY: yF });

    // Courtyard (+Z) and rear (-Z) windows & balconies
    const addNWins = (xs, floors, fz, facing, balStart = 1) => {
      for (let f = 0; f < floors; f++) {
        const wy = yF + (f === 0 ? 2.0 : 4.1 + f * 2.95);
        for (const wx of xs) {
          addWindowBay(poolWall, poolTrim, poolGlass, poolIron, wx, wy, fz, 1.7, 1.95, facing, colCream, colGlassTint, colIron, f >= balStart);
        }
      }
    };
    addNWins([-22.0, -17.0], 2, zF, "+Z", 1);
    addNWins([-11.2, -6.5, -1.8], 5, zF, "+Z", 1);
    addNWins([2.5, 7.0, 11.5], 4, zF, "+Z", 1);
    addNWins([16.0, 20.0, 23.2], 3, zF, "+Z", 1);

    addNWins([-22.0, -17.0], 2, zB, "-Z", 1);
    addNWins([-11.2, -6.5, -1.8], 4, zB, "-Z", 2);
    addNWins([2.5, 7.0, 11.5], 3, zB, "-Z", 2);
    addNWins([16.0, 20.5], 3, zB, "-Z", 1);

    // Side (-X and +X) windows
    for (let f = 0; f < 2; f++) {
      const wy = yF + (f === 0 ? 2.1 : 4.4);
      for (const wz of [-28.0, -22.0, -16.0, -10.5]) {
        addWindowBay(poolWall, poolTrim, poolGlass, poolIron, -25.5, wy, wz, 1.6, 1.85, "-X", colCream, colGlassTint, colIron, f >= 1);
        addWindowBay(poolWall, poolTrim, poolGlass, poolIron, 25.5, wy, wz, 1.6, 1.85, "+X", colCream, colGlassTint, colIron, f >= 1);
      }
    }

    // Courtyard ground-floor terracotta colonnade centered across X in [-24, +24]
    poolTerra.get(320).addArcadeRow(0.0, yF, zF + 0.48, 8, 6.0, 3.6, 0.72, 0.48, colSandstone, { groundY: yF });

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({
      name: "North_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (azoteas, parapets, tile eaves, skylights, solar heaters, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolWhite = createPrimPool(grp, matStucco, "c91_azotea_elastomeric");
    const poolTerra = createPrimPool(grp, matTerracotta, "c91_azotea_terracotta");
    const poolTrim = createPrimPool(grp, matConcrete, "c91_parapets_coping");
    const poolMetal = createPrimPool(grp, matBronzeIron, "c91_hvac_solar_metal");
    const poolGlass = createPrimPool(grp, matGlass, "c91_skylight_solar_glass");

    const addAzoteaParapet = (cx, yRoof, cz, w, d, pH = 0.95, pT = 0.34, tileBorder = true) => {
      // Elastomeric warm-white waterproofed slab
      poolWhite.get(32).addBox(cx, yRoof + 0.08, cz, w - 0.1, 0.16, d - 0.1, colWhite, { groundY: yRoof });
      // 4 perimeter parapet walls + coping cap
      poolTrim.get(160).addBox(cx, yRoof + pH * 0.5, cz + d * 0.5 - pT * 0.5, w, pH, pT, colCream, { groundY: yRoof });
      poolTrim.get(160).addBox(cx, yRoof + pH * 0.5, cz - d * 0.5 + pT * 0.5, w, pH, pT, colCream, { groundY: yRoof });
      poolTrim.get(160).addBox(cx - w * 0.5 + pT * 0.5, yRoof + pH * 0.5, cz, pT, pH, d - pT * 2, colCream, { groundY: yRoof });
      poolTrim.get(160).addBox(cx + w * 0.5 - pT * 0.5, yRoof + pH * 0.5, cz, pT, pH, d - pT * 2, colCream, { groundY: yRoof });

      // Terracotta coping tile cap
      poolTerra.get(160).addBox(cx, yRoof + pH + 0.07, cz + d * 0.5 - pT * 0.5, w + 0.12, 0.14, pT + 0.14, colTerracotta, { groundY: yRoof });
      poolTerra.get(160).addBox(cx, yRoof + pH + 0.07, cz - d * 0.5 + pT * 0.5, w + 0.12, 0.14, pT + 0.14, colTerracotta, { groundY: yRoof });
      poolTerra.get(160).addBox(cx - w * 0.5 + pT * 0.5, yRoof + pH + 0.07, cz, pT + 0.14, 0.14, d, colTerracotta, { groundY: yRoof });
      poolTerra.get(160).addBox(cx + w * 0.5 - pT * 0.5, yRoof + pH + 0.07, cz, pT + 0.14, 0.14, d, colTerracotta, { groundY: yRoof });

      // Optional pitched terracotta roof eave strip along front/back
      if (tileBorder) {
        poolTerra.get(240).addPitchedTileRoof(cx, yRoof + pH * 0.3, cz + d * 0.5 - 0.8, w * 0.82, 0.72, 1.8, colTerracotta, { groundY: yRoof });
      }
    };

    const yF = 0.16;
    // South block azoteas (heights match stepped masses)
    addAzoteaParapet(-19.5, yF + 11.2, 16.0, 12.0, 24.0, 0.95, 0.34, true);
    addAzoteaParapet(-7.65, yF + 13.8, 16.0, 11.7, 24.0, 0.95, 0.34, false);
    addAzoteaParapet(7.65, yF + 13.8, 16.0, 11.7, 24.0, 0.95, 0.34, false);
    addAzoteaParapet(19.5, yF + 9.8, 16.0, 12.0, 24.0, 0.95, 0.34, true);
    addAzoteaParapet(0.0, yF + 15.2, 16.0, 3.8, 24.0, 0.85, 0.30, false);

    // North block azoteas
    addAzoteaParapet(-19.5, yF + 7.8, -19.0, 12.0, 26.0, 0.92, 0.34, true);
    addAzoteaParapet(-6.5, yF + 15.6, -19.0, 14.0, 26.0, 0.98, 0.36, false);
    addAzoteaParapet(7.0, yF + 12.6, -19.0, 13.0, 26.0, 0.95, 0.34, false);
    addAzoteaParapet(19.5, yF + 9.6, -19.0, 12.0, 26.0, 0.92, 0.34, true);

    // Skylights (warm amber glazing)
    addSkylight(poolTrim, poolGlass, -7.65, yF + 13.96, 17.5, 4.2, 5.4, 0.82);
    addSkylight(poolTrim, poolGlass, 7.65, yF + 13.96, 17.5, 4.2, 5.4, 0.82);
    addSkylight(poolTrim, poolGlass, -6.5, yF + 15.76, -19.0, 4.6, 5.8, 0.86);
    addSkylight(poolTrim, poolGlass, 7.0, yF + 12.76, -17.0, 3.8, 4.6, 0.78);

    // Solar water heaters (angled collectors + insulated tanks)
    addSolarHeater(poolMetal, poolGlass, poolWhite, -19.5, yF + 11.36, 11.5);
    addSolarHeater(poolMetal, poolGlass, poolWhite, -17.0, yF + 11.36, 11.5);
    addSolarHeater(poolMetal, poolGlass, poolWhite, 19.5, yF + 9.96, 11.5);
    addSolarHeater(poolMetal, poolGlass, poolWhite, 17.0, yF + 9.96, 11.5);
    addSolarHeater(poolMetal, poolGlass, poolWhite, -19.5, yF + 7.96, -15.0);
    addSolarHeater(poolMetal, poolGlass, poolWhite, 19.5, yF + 9.76, -15.0);

    // Traditional rooftop tinacos (on masonry stands)
    addTinaco(poolTrim, poolWhite, -21.5, yF + 11.36, 20.5);
    addTinaco(poolTrim, poolWhite, -19.2, yF + 11.36, 20.5);
    addTinaco(poolTrim, poolWhite, 21.5, yF + 9.96, 20.5);
    addTinaco(poolTrim, poolWhite, 19.2, yF + 9.96, 20.5);
    addTinaco(poolTrim, poolWhite, -21.5, yF + 7.96, -24.0);
    addTinaco(poolTrim, poolWhite, 21.5, yF + 9.76, -24.0);

    // Screened HVAC units on higher terraces (strictly <= 18.0m total height!)
    addRooftopHvac(poolTrim, poolMetal, -7.65, yF + 13.96, 10.0, 2.8, 1.9, 1.35);
    addRooftopHvac(poolTrim, poolMetal, 7.65, yF + 13.96, 10.0, 2.8, 1.9, 1.35);
    addRooftopHvac(poolTrim, poolMetal, -6.5, yF + 15.76, -12.0, 2.8, 1.9, 1.15);
    addRooftopHvac(poolTrim, poolMetal, 7.0, yF + 12.76, -24.5, 2.6, 1.8, 1.30);

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (lamps, bollards, corner signs, benches, bins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matBronzeIron, "c91_lamp_bollard_metal");
    const poolGlow = createPrimPool(grp, matOledAmber, "c91_warm_amber_leds");
    const poolWood = createPrimPool(grp, matTerracotta, "c91_bench_wood");
    const poolSign = createPrimPool(grp, matConcrete, "c91_street_sign_plaques");

    const ySw = 0.16;

    const addStreetlamp = (lx, lz, armDirZ = 1, armDirX = 0) => {
      const mt = poolMetal.get(220);
      const gl = poolGlow.get(40);
      // Base plinth & fluted shaft
      mt.addCylinder(lx, ySw, lz, 0.22, 0.18, 0.65, 10, colIron, { groundY: ySw });
      mt.addCylinder(lx, ySw + 0.65, lz, 0.11, 0.075, 5.2, 10, colIron, { groundY: ySw });
      // Curved bracket arm
      mt.addTube(
        [
          [lx, ySw + 5.75, lz],
          [lx + armDirX * 0.55, ySw + 6.18, lz + armDirZ * 0.55],
          [lx + armDirX * 1.15, ySw + 6.12, lz + armDirZ * 1.15],
        ],
        0.048,
        6,
        colBronze,
        { groundY: ySw }
      );
      // Luminaire hood & warm amber LED lens
      const hx = lx + armDirX * 1.18;
      const hz = lz + armDirZ * 1.18;
      mt.addBox(hx, ySw + 6.14, hz, 0.56, 0.14, 0.34, colIron, { groundY: ySw });
      gl.addBox(hx, ySw + 6.05, hz, 0.44, 0.04, 0.24, colAmber, { groundY: ySw });
    };

    // Streetlamps along Av. Naciones Unidas (+Z)
    for (const lx of [-24.0, -10.5, 3.5, 18.0, 26.5]) {
      addStreetlamp(lx, 34.8, 1, 0);
    }
    // Side & rear banqueta lamps
    for (const lz of [-28.0, -8.0, 12.0, 28.0]) {
      addStreetlamp(-28.9, lz, 0, -1);
      addStreetlamp(28.9, lz, 0, 1);
    }
    for (const lx of [-20.0, 0.0, 20.0]) {
      addStreetlamp(lx, -38.9, -1, 0);
    }

    // Cast-iron protective bollards flanking entrance_main and corner ramps
    const bollardCoords = [
      [-2.8, 34.8], [-1.4, 34.8], [0.0, 34.8], [1.4, 34.8], [2.8, 34.8],
      [-2.6, 29.2], [2.6, 29.2],
      [-27.0, 34.8], [27.0, 34.8], [-28.6, 32.0], [28.6, 32.0],
      [-27.0, -38.8], [27.0, -38.8],
    ];
    for (const [bx, bz] of bollardCoords) {
      poolMetal.get(90).addCylinder(bx, ySw, bz, 0.11, 0.095, 0.88, 10, colIron, { groundY: ySw });
      poolGlow.get(32).addRing(bx, ySw + 0.72, bz, 0.094, 0.102, 0.055, 10, colOrange, { groundY: ySw });
      poolMetal.get(40).addSphere(bx, ySw + 0.90, bz, 0.095, 0.06, 0.095, 5, 8, colBronze, { groundY: ySw });
    }

    // Wooden-slat & bronze street benches along promenade & central courtyard
    const benchCoords = [
      [-8.8, 31.2, 0], [8.8, 31.2, 0], [18.5, 31.2, 0],
      [-9.2, -1.0, 0], [3.2, -1.0, 0], [9.2, -1.0, 0],
    ];
    for (const [bx, bz, yaw] of benchCoords) {
      poolMetal.get(60).addBox(bx - 0.78, ySw + 0.24, bz, 0.08, 0.48, 0.48, colIron, { groundY: ySw, yaw });
      poolMetal.get(60).addBox(bx + 0.78, ySw + 0.24, bz, 0.08, 0.48, 0.48, colIron, { groundY: ySw, yaw });
      for (let s = 0; s < 3; s++) {
        poolWood.get(32).addBox(bx, ySw + 0.46, bz - 0.14 + s * 0.14, 1.85, 0.05, 0.10, colWood, { groundY: ySw, yaw });
      }
      poolWood.get(32).addBox(bx, ySw + 0.72, bz - 0.22, 1.85, 0.12, 0.05, colWood, { groundY: ySw, yaw });
      poolWood.get(32).addBox(bx, ySw + 0.88, bz - 0.24, 1.85, 0.12, 0.05, colWood, { groundY: ySw, yaw });
    }

    // Corner street-name signposts ("Av. Naciones Unidas")
    const addCornerSign = (sx, sz) => {
      poolMetal.get(60).addCylinder(sx, ySw, sz, 0.055, 0.05, 3.15, 8, colIron, { groundY: ySw });
      poolSign.get(40).addBox(sx + 0.38, ySw + 2.95, sz, 0.86, 0.24, 0.04, colCream, { groundY: ySw });
      poolSign.get(40).addBox(sx, ySw + 2.68, sz + 0.38, 0.04, 0.24, 0.86, colSandstone, { groundY: ySw });
    };
    addCornerSign(-26.8, 34.4);
    addCornerSign(26.8, 34.4);

    // Wayfinding totem near entrance_main (strictly outside portal width X in [-1.8, +1.8])
    poolMetal.get(60).addBox(3.6, ySw + 1.25, 31.4, 0.68, 2.50, 0.18, colCharcoal, { groundY: ySw });
    poolGlow.get(32).addBox(3.6, ySw + 2.10, 31.50, 0.56, 0.18, 0.03, colOrange, { groundY: ySw });
    poolSign.get(32).addBox(3.6, ySw + 1.45, 31.50, 0.56, 0.86, 0.03, colCream, { groundY: ySw });

    // Street recycling / litter bins
    for (const [rx, rz] of [[-14.2, 34.2], [14.2, 34.2], [2.2, 31.4]]) {
      poolMetal.get(80).addCylinder(rx, ySw, rz, 0.24, 0.26, 0.88, 12, colCharcoal, { groundY: ySw });
      poolMetal.get(40).addRing(rx, ySw + 0.88, rz, 0.18, 0.27, 0.08, 12, colBronze, { groundY: ySw });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // Assemble exact requiredParts hierarchy under single root node
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNodeIndices = [];
  for (const partName of entry.requiredParts) {
    if (partName === rootName) continue;
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    childNodeIndices.push(idx);
  }
  if (!entry.requiredParts.includes("entrance_main")) {
    childNodeIndices.push(nodeMap.get("entrance_main"));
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
  const manifestParts = entry.requiredParts.includes("entrance_main")
    ? [...entry.requiredParts]
    : [...entry.requiredParts, "entrance_main"];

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
    parts: manifestParts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 28.0,
        widthM: 3.6,
        heightM: 4.0,
        hollowDepthM: 6.2,
      },
    ],
    stats: {
      bytes: stats.bytes,
      kb: stats.kb,
      vertices: stats.vertices,
      triangles: stats.triangles,
      nodes: stats.nodes,
      meshes: stats.meshes,
      materials: stats.materials,
      bboxMin: stats.bboxMin.map((v) => Number(v.toFixed(4))),
      bboxMax: stats.bboxMax.map((v) => Number(v.toFixed(4))),
    },
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(
    `[BUILD OK] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.kb} KB | ` +
    `nodes=${stats.nodes} meshes=${stats.meshes} mats=${stats.materials} | ` +
    `bboxY=[${stats.bboxMin[1].toFixed(4)}, ${stats.bboxMax[1].toFixed(4)}]`
  );
}

buildC91();
