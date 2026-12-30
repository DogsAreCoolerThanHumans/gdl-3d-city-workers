#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L102
 * Hospital Civil Antiguo Fray Antonio Alcalde (Guadalajara, Jalisco)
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
const SHARD_ID = "L102";
const BUILDER_NAME = "build_L102.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Hospital";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = items.find((s) => s && s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 45000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 1024) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

function detHash(i, salt = 0) {
  const s = Math.sin((i + 1) * 12.9898 + (salt + 1) * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Adds a double-sided stone wall segment running along X (or Z when rotated).
 */
function addWallPanel(pool, cx, y0, cz, length, height, thickness, col, opts = {}) {
  const mb = pool.get(64);
  mb.addBox(cx, y0 + height * 0.5, cz, length, height, thickness, col, opts);
}

/**
 * Adds a sculpted colonial arched window with recessed dark glazing, frame,
 * sill, lintel/pediment, and optional wrought-iron balcony railing.
 */
function addColonialWindow(stonePool, glassPool, ironPool, accentPool, cx, y0, cz, yaw, opts = {}) {
  const w = opts.width ?? 1.75;
  const h = opts.height ?? 2.95;
  const hasBalcony = Boolean(opts.balcony);
  const hasPediment = opts.pediment !== false;
  const stoneCol = opts.stoneCol;
  const trimCol = opts.trimCol;
  const glassCol = opts.glassCol;
  const shutterCol = opts.shutterCol;
  const ironCol = opts.ironCol;
  const amberCol = opts.amberCol;

  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    y0 + ly,
    cz - lx * sy + lz * cy,
  ];

  // Recessed glazing plane + wood frame mullions
  const mbGlass = glassPool.get(220);
  const gp = xf(0, h * 0.5, -0.14);
  mbGlass.addBox(gp[0], gp[1], gp[2], w - 0.18, h - 0.22, 0.08, glassCol, { yaw, aoStrength: 0.25 });

  // Green heritage shutter leaves flanking the window
  if (opts.shutters !== false) {
    const sw = 0.28;
    const spL = xf(-(w * 0.5 - sw * 0.45), h * 0.5, -0.06);
    const spR = xf(w * 0.5 - sw * 0.45, h * 0.5, -0.06);
    mbGlass.addBox(spL[0], spL[1], spL[2], sw, h - 0.28, 0.09, shutterCol, { yaw, aoStrength: 0.3 });
    mbGlass.addBox(spR[0], spR[1], spR[2], sw, h - 0.28, 0.09, shutterCol, { yaw, aoStrength: 0.3 });
  }

  // Mullion crossbars
  const mbIron = ironPool.get(320);
  const vMul = xf(0, h * 0.5, -0.08);
  mbIron.addBox(vMul[0], vMul[1], vMul[2], 0.06, h - 0.26, 0.08, ironCol, { yaw });
  const hMul1 = xf(0, h * 0.38, -0.08);
  const hMul2 = xf(0, h * 0.72, -0.08);
  mbIron.addBox(hMul1[0], hMul1[1], hMul1[2], w - 0.2, 0.06, 0.08, ironCol, { yaw });
  mbIron.addBox(hMul2[0], hMul2[1], hMul2[2], w - 0.2, 0.06, 0.08, ironCol, { yaw });

  // Stone surround jambs, sill, and head architrave
  const mbStone = stonePool.get(380);
  const jambL = xf(-(w * 0.5 + 0.08), h * 0.5, 0.06);
  const jambR = xf(w * 0.5 + 0.08, h * 0.5, 0.06);
  mbStone.addBox(jambL[0], jambL[1], jambL[2], 0.22, h + 0.06, 0.32, trimCol, { yaw });
  mbStone.addBox(jambR[0], jambR[1], jambR[2], 0.22, h + 0.06, 0.32, trimCol, { yaw });

  const sill = xf(0, -0.09, 0.16);
  mbStone.addBox(sill[0], sill[1], sill[2], w + 0.54, 0.18, 0.44, shadeColor(trimCol, 0.94), { yaw });

  const lintel = xf(0, h + 0.11, 0.14);
  mbStone.addBox(lintel[0], lintel[1], lintel[2], w + 0.50, 0.22, 0.40, trimCol, { yaw });

  if (hasPediment) {
    // Low neoclassical hood cap / triangular pediment
    const cap = xf(0, h + 0.31, 0.22);
    mbStone.addBox(cap[0], cap[1], cap[2], w + 0.66, 0.14, 0.50, shadeColor(trimCol, 1.04), { yaw });
    if (opts.triangular) {
      const pL = xf(-(w * 0.5 + 0.3), h + 0.36, 0.40);
      const pR = xf(w * 0.5 + 0.3, h + 0.36, 0.40);
      const pT = xf(0, h + 0.80, 0.40);
      const bL = xf(-(w * 0.5 + 0.3), h + 0.36, 0.04);
      const bR = xf(w * 0.5 + 0.3, h + 0.36, 0.04);
      const bT = xf(0, h + 0.80, 0.04);
      mbStone.addFlatQuad(pL, pR, pT, pT, stoneCol, { yaw });
      mbStone.addFlatQuad(bR, bL, bT, bT, stoneCol, { yaw });
      mbStone.addFlatQuad(pL, pT, bT, bL, trimCol, { yaw });
      mbStone.addFlatQuad(pT, pR, bR, bT, trimCol, { yaw });
    }
  }

  // Optional wrought-iron projecting balcony
  if (hasBalcony) {
    const slab = xf(0, -0.14, 0.42);
    mbStone.addBox(slab[0], slab[1], slab[2], w + 0.72, 0.22, 0.88, shadeColor(stoneCol, 0.92), { yaw });
    // Two sculpted corbel brackets
    for (const side of [-1, 1]) {
      const br = xf(side * (w * 0.38), -0.44, 0.34);
      mbStone.addBox(br[0], br[1], br[2], 0.20, 0.42, 0.56, trimCol, { yaw });
    }
    const railH = 0.96;
    const frontZ = 0.78;
    const halfW = (w + 0.58) * 0.5;
    const topFront = xf(0, railH, frontZ);
    const botFront = xf(0, 0.14, frontZ);
    mbIron.addBox(topFront[0], topFront[1], topFront[2], halfW * 2, 0.06, 0.06, ironCol, { yaw });
    mbIron.addBox(botFront[0], botFront[1], botFront[2], halfW * 2, 0.05, 0.05, ironCol, { yaw });
    for (const side of [-1, 1]) {
      const sideTop = xf(side * halfW, railH, frontZ * 0.5);
      const sideBot = xf(side * halfW, 0.14, frontZ * 0.5);
      mbIron.addBox(sideTop[0], sideTop[1], sideTop[2], 0.05, 0.06, frontZ, ironCol, { yaw });
      mbIron.addBox(sideBot[0], sideBot[1], sideBot[2], 0.05, 0.05, frontZ, ironCol, { yaw });
    }
    // Baluster pickets
    const pickets = 9;
    for (let i = 0; i <= pickets; i++) {
      const px = -halfW + (halfW * 2 * i) / pickets;
      const pk = xf(px, (railH + 0.12) * 0.5, frontZ);
      mbIron.addBox(pk[0], pk[1], pk[2], 0.036, railH - 0.10, 0.036, ironCol, { yaw });
    }
    for (const side of [-1, 1]) {
      for (let j = 1; j <= 3; j++) {
        const pz = (frontZ * j) / 4;
        const pk = xf(side * halfW, (railH + 0.12) * 0.5, pz);
        mbIron.addBox(pk[0], pk[1], pk[2], 0.036, railH - 0.10, 0.036, ironCol, { yaw });
      }
    }
  }

  // Optional warm-amber sill accent light strip for key bays
  if (opts.accentLight && accentPool) {
    const mbAcc = accentPool.get(32);
    const lp = xf(0, -0.18, 0.30);
    mbAcc.addBox(lp[0], lp[1], lp[2], w * 0.65, 0.04, 0.06, amberCol, { yaw, aoStrength: 0.05 });
  }
}

/**
 * Adds a sculpted Guadalajara heritage wrought-iron streetlamp with warm-amber lantern globe.
 */
function addHeritageLamp(ironPool, amberPool, x, y0, z, height = 4.6, ironCol, amberCol) {
  const mbIron = ironPool.get(360);
  // Stepped pedestal base
  mbIron.addLathe(x, y0, z, [
    [0.24, 0.0],
    [0.24, 0.18],
    [0.18, 0.32],
    [0.16, 0.90],
    [0.12, 1.08],
    [0.085, 1.25],
    [0.055, height - 0.65],
    [0.11, height - 0.55],
    [0.06, height - 0.45],
  ], 10, ironCol);
  // Lantern crown cap
  mbIron.addLathe(x, y0 + height - 0.08, z, [
    [0.24, 0.0],
    [0.16, 0.12],
    [0.04, 0.24],
    [0.0, 0.36],
  ], 8, shadeColor(ironCol, 1.08));
  // Lantern cage bars
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + Math.PI / 4;
    const rx = Math.cos(a) * 0.17;
    const rz = Math.sin(a) * 0.17;
    mbIron.addBox(x + rx, y0 + height - 0.27, z + rz, 0.025, 0.40, 0.025, ironCol);
  }
  // Warm-amber glowing lantern globe
  const mbAmber = amberPool.get(160);
  mbAmber.addSphere(x, y0 + height - 0.27, z, 0.145, 0.19, 0.145, 7, 10, amberCol, { aoStrength: 0.05 });
}

/**
 * Adds a sculpted wooden-slat wrought-iron park bench.
 */
function addPlazaBench(ironPool, woodPool, x, y0, z, yaw, ironCol, woodCol) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * cy + lz * sy, y0 + ly, z - lx * sy + lz * cy];

  const mbIron = ironPool.get(220);
  for (const sx of [-0.78, 0.0, 0.78]) {
    const legF = xf(sx, 0.22, 0.20);
    const legB = xf(sx, 0.42, -0.20);
    mbIron.addBox(legF[0], legF[1], legF[2], 0.06, 0.44, 0.07, ironCol, { yaw });
    mbIron.addBox(legB[0], legB[1], legB[2], 0.06, 0.84, 0.07, ironCol, { yaw });
    const brace = xf(sx, 0.42, 0.0);
    mbIron.addBox(brace[0], brace[1], brace[2], 0.06, 0.05, 0.46, ironCol, { yaw });
    if (sx !== 0.0) {
      const arm = xf(sx, 0.62, 0.02);
      mbIron.addBox(arm[0], arm[1], arm[2], 0.06, 0.05, 0.44, ironCol, { yaw });
    }
  }
  const mbWood = woodPool.get(220);
  for (let i = 0; i < 4; i++) {
    const sz = -0.14 + i * 0.105;
    const p = xf(0, 0.46, sz);
    mbWood.addBox(p[0], p[1], p[2], 1.88, 0.045, 0.085, shadeColor(woodCol, 0.92 + 0.05 * i), { yaw });
  }
  for (let i = 0; i < 3; i++) {
    const py = 0.60 + i * 0.115;
    const p = xf(0, py, -0.22);
    mbWood.addBox(p[0], p[1], p[2], 1.88, 0.09, 0.045, shadeColor(woodCol, 0.95 + 0.04 * i), { yaw });
  }
}

/**
 * Adds a sculpted stone bollard with cap ring.
 */
function addBollard(stonePool, accentPool, x, y0, z, stoneCol, accentCol) {
  const mb = stonePool.get(160);
  mb.addLathe(x, y0, z, [
    [0.19, 0.0],
    [0.18, 0.10],
    [0.14, 0.16],
    [0.135, 0.72],
    [0.155, 0.77],
    [0.125, 0.84],
    [0.06, 0.92],
    [0.0, 0.95],
  ], 10, stoneCol);
  if (accentPool) {
    const mbAcc = accentPool.get(64);
    mbAcc.addRing(x, y0 + 0.64, z, 0.132, 0.146, 0.055, 10, accentCol, { aoStrength: 0.06 });
  }
}

/**
 * Adds a classic colonial stone parapet urn finial.
 */
function addParapetUrn(stonePool, x, y0, z, col, scale = 1.0) {
  const mb = stonePool.get(240);
  mb.addLathe(x, y0, z, [
    [0.30 * scale, 0.0],
    [0.30 * scale, 0.16 * scale],
    [0.16 * scale, 0.28 * scale],
    [0.13 * scale, 0.44 * scale],
    [0.27 * scale, 0.66 * scale],
    [0.28 * scale, 0.88 * scale],
    [0.18 * scale, 1.06 * scale],
    [0.23 * scale, 1.18 * scale],
    [0.12 * scale, 1.24 * scale],
    [0.08 * scale, 1.38 * scale],
    [0.0, 1.48 * scale],
  ], 10, col);
}

/**
 * Adds a rooftop solar water heater (warm earth/copper tank + angled collector frame).
 */
function addSolarHeater(metalPool, glassPool, x, y0, z, yaw, metalCol, collectorCol) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * cy + lz * sy, y0 + ly, z - lx * sy + lz * cy];

  const mbM = metalPool.get(240);
  for (const sx of [-0.65, 0.65]) {
    const legF = xf(sx, 0.24, 0.55);
    const legB = xf(sx, 0.52, -0.55);
    mbM.addBox(legF[0], legF[1], legF[2], 0.05, 0.48, 0.05, metalCol, { yaw });
    mbM.addBox(legB[0], legB[1], legB[2], 0.05, 1.04, 0.05, metalCol, { yaw });
  }
  const tank = xf(0, 1.12, -0.52);
  // Horizontal cylindrical tank via tube
  mbM.addTube(
    [xf(-0.82, 1.12, -0.52), xf(0.82, 1.12, -0.52)],
    0.22,
    10,
    shadeColor(metalCol, 1.18),
    { yaw }
  );
  // Collector tubes
  const mbG = glassPool.get(360);
  for (let i = 0; i < 6; i++) {
    const lx = -0.68 + (i * 1.36) / 5;
    mbG.addTube(
      [xf(lx, 0.36, 0.60), xf(lx, 1.02, -0.44)],
      0.036,
      6,
      collectorCol
    );
  }
  mbM.addBox(tank[0], tank[1] - 0.1, tank[2] + 0.02, 1.5, 0.06, 0.12, metalCol, { yaw });
}

/**
 * Adds a rooftop terracotta-tan tinaco water tank on low masonry plinth.
 */
function addTinaco(stonePool, tankPool, x, y0, z, stoneCol, tankCol) {
  const mbS = stonePool.get(64);
  mbS.addBox(x, y0 + 0.35, z, 1.35, 0.70, 1.35, stoneCol);
  const mbT = tankPool.get(220);
  mbT.addLathe(x, y0 + 0.70, z, [
    [0.54, 0.0],
    [0.56, 0.25],
    [0.55, 0.85],
    [0.50, 1.08],
    [0.36, 1.24],
    [0.24, 1.28],
    [0.24, 1.36],
    [0.0, 1.38],
  ], 12, tankCol);
}

/**
 * Adds a screened rooftop HVAC louver enclosure.
 */
function addHvacUnit(metalPool, trimPool, x, y0, z, sx, sy, sz, metalCol, trimCol) {
  const mbM = metalPool.get(360);
  mbM.addBox(x, y0 + sy * 0.5, z, sx, sy, sz, metalCol);
  // Top grille frame
  mbM.addRing(x, y0 + sy, z, Math.min(sx, sz) * 0.22, Math.min(sx, sz) * 0.32, 0.14, 12, shadeColor(metalCol, 0.86));
  const mbT = trimPool.get(240);
  const louvers = 5;
  for (let i = 0; i < louvers; i++) {
    const ly = y0 + sy * 0.18 + (i * sy * 0.68) / (louvers - 1);
    mbT.addBox(x, ly, z + sz * 0.5 + 0.04, sx + 0.06, 0.055, 0.08, trimCol);
    mbT.addBox(x, ly, z - sz * 0.5 - 0.04, sx + 0.06, 0.055, 0.08, trimCol);
  }
}

function buildL102() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L102_Hospital_Civil_Antiguo_Fray_Antonio_Alcalde");

  // Palette from WORK_QUEUE.json (strictly warm Zero-Blue Guadalajara heritage tones)
  const colCream = hexToLinear("#DFC5A2");     // Warm Jalisco cantera cream
  const colOchre = hexToLinear("#C9A173");     // Deep honey cantera trim
  const colTerra = hexToLinear("#8E4B32");     // Terracotta barrel-tile / brick
  const colBasalt = hexToLinear("#3A3632");    // Charcoal basalt & wrought iron
  const colGreen = hexToLinear("#2D6A4F");     // Botanical courtyard / UI accent
  const colAmber = hexToLinear("#FFB74D");     // Warm-amber night emissive accent
  const colTactile = hexToLinear("#D8914E");   // Warm ochre tactile ramp
  const colConcrete = hexToLinear("#BFA98E");  // Warm weathered concrete banqueta
  const colDarkGlass = hexToLinear("#2B2621"); // Deep tinted warm-bronze glazing
  const colWood = hexToLinear("#6E4427");      // Colonial cedar / bench wood
  const colBark = hexToLinear("#4A3423");      // Tree trunk bark
  const colSoil = hexToLinear("#4E3C2B");      // Tree pit soil

  // PBR Materials
  const matCantera = scene.addMaterial("Cantera_Crema_Alcalde", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matTrim = scene.addMaterial("Cantera_Ocre_Molduras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matTerracotta = scene.addMaterial("Teja_Y_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matIronBasalt = scene.addMaterial("Herreria_Y_Basalto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.56,
  });
  const matGlazing = scene.addMaterial("Cristal_Bronce_Y_Carpinteria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.34,
  });
  const matBotanical = scene.addMaterial("Jardines_Verde_Botanico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.88,
  });
  const matAmberEmissive = scene.addMaterial("Iluminacion_Ambar_Nocturna", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.25,
    emissiveFactor: [0.95, 0.58, 0.18],
  });
  const matWood = scene.addMaterial("Madera_Colonial_Cedro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.74,
  });

  // Create one mesh group per required non-root part + entrance_main
  const grpPlaza = scene.createMeshGroup("Plaza_Plinth_And_Steps");
  const grpVolume = scene.createMeshGroup("Primary_Architectural_Volume");
  const grpFacade = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
  const grpGlazing = scene.createMeshGroup("Recessed_Glazing_And_Frames");
  const grpCornice = scene.createMeshGroup("Cornice_And_Parapet_Trim");
  const grpRoof = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
  const grpProps = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
  const grpEntrance = scene.createMeshGroup("entrance_main");

  // Dimensions (exact match to WORK_QUEUE.json: 68 x 20 x 58 m)
  // X: [-34, +34], Z: [-29, +29], Y: [0, 20]
  const podiumY = 0.60;
  const frontZ = 20.0;      // South main facade along Calle Hospital (+Z)
  const backZ = -22.0;      // North rear facade (-Z)
  const sideX = 28.0;       // East/West outer facades (+/-X)
  const wingDepth = 7.2;    // Perimeter wings depth -> inner courtyard walls
  const floor1Top = 5.60;   // Ground floor top (height 5.0m above podium)
  const floor2Top = 10.60;  // Upper floor top (height 5.0m)
  const parapetTop = 12.10; // Parapet top around roof deck

  // Hollow main entrance opening on +Z facade (X = 0, Z = frontZ)
  const doorW = 4.8;
  const doorH = 5.4;
  const vestDepth = 7.2;

  // =========================================================================
  // 1. PLAZA_PLINTH_AND_STEPS (Grounded Y=0.000, 0.16m raised banqueta, steps)
  // =========================================================================
  {
    const concretePool = createPrimPool(grpPlaza, matCantera, "plaza_concrete");
    const stonePool = createPrimPool(grpPlaza, matTrim, "plaza_stone");
    const basaltPool = createPrimPool(grpPlaza, matIronBasalt, "plaza_basalt");
    const tactilePool = createPrimPool(grpPlaza, matAmberEmissive, "plaza_tactile");
    const greenPool = createPrimPool(grpPlaza, matBotanical, "plaza_green");

    // Continuous base apron at Y = 0.000 covering 68m x 58m (strictly grounded)
    const mbBase = concretePool.get(256);
    mbBase.addBox(0, 0.08, 0, 68.0, 0.16, 58.0, colConcrete, { aoStrength: 0.28 });

    // Beveled perimeter curb strips around the 0.16m raised banqueta
    const mbCurb = basaltPool.get(512);
    mbCurb.addBox(0, 0.08, 28.92, 68.0, 0.16, 0.24, shadeColor(colBasalt, 1.35));
    mbCurb.addBox(0, 0.08, -28.92, 68.0, 0.16, 0.24, shadeColor(colBasalt, 1.35));
    mbCurb.addBox(33.92, 0.08, 0, 0.24, 0.16, 57.6, shadeColor(colBasalt, 1.35));
    mbCurb.addBox(-33.92, 0.08, 0, 0.24, 0.16, 57.6, shadeColor(colBasalt, 1.35));

    // Tactile wheelchair corner ramps (warm ochre, zero blue) at all 4 corners + center crosswalk
    const mbTac = tactilePool.get(640);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const rx = sx * 31.8;
        const rz = sz * 27.6;
        mbTac.addBox(rx, 0.165, rz, 2.2, 0.025, 1.1, colTactile, { aoStrength: 0.08 });
        // Tactile warning domes grid
        for (let ix = -3; ix <= 3; ix++) {
          for (let iz = -1; iz <= 1; iz++) {
            mbTac.addBox(rx + ix * 0.28, 0.184, rz + iz * 0.28, 0.10, 0.018, 0.10, shadeColor(colTactile, 1.08));
          }
        }
      }
    }
    // Center pedestrian crosswalk tactile pad facing Calle Hospital
    mbTac.addBox(0, 0.165, 28.1, 6.2, 0.025, 0.9, colTactile, { aoStrength: 0.08 });

    // Monumental ashlar paving grid lines on the south forecourt plaza (Z: 20.0 -> 27.5)
    const mbPave = stonePool.get(2000);
    for (let ix = -12; ix <= 12; ix++) {
      const px = ix * 2.4;
      const tone = shadeColor(colCream, 0.90 + 0.08 * detHash(ix, 1));
      mbPave.addBox(px, 0.175, 23.6, 2.28, 0.03, 6.8, tone, { aoStrength: 0.18 });
    }
    // Subtle dark mortar divider bands
    for (let iz = 0; iz < 3; iz++) {
      const pz = 21.4 + iz * 2.2;
      mbPave.addBox(0, 0.188, pz, 59.0, 0.018, 0.14, shadeColor(colBasalt, 1.25));
    }

    // Stepped stone podium under the entire Hospital Civil footprint (Y: 0.16 -> 0.60)
    mbPave.addBox(0, 0.30, -1.0, 57.6, 0.28, 43.6, shadeColor(colOchre, 0.90));
    mbPave.addBox(0, 0.52, -1.0, 56.6, 0.16, 42.6, colCream);

    // Grand south entrance ceremonial staircase (leading straight into entrance_main at X=0)
    const steps = 4;
    for (let s = 0; s < steps; s++) {
      const sy = 0.16 + ((s + 1) * (podiumY - 0.16)) / steps;
      const stepH = (podiumY - 0.16) / steps;
      const szDepth = 2.6 - s * 0.52;
      const sw = 11.4 - s * 0.55;
      mbPave.addBox(0, sy - stepH * 0.5, frontZ + szDepth * 0.5 + 0.12, sw, stepH, szDepth, shadeColor(colOchre, 0.96 + s * 0.02));
    }
    // Side stair cheek walls
    for (const side of [-1, 1]) {
      mbPave.addBox(side * 6.0, 0.42, frontZ + 1.45, 0.65, 0.52, 2.9, colOchre);
      mbCurb.addBox(side * 6.0, 0.72, frontZ + 1.45, 0.78, 0.09, 3.05, shadeColor(colBasalt, 1.25));
    }

    // Central courtyard sunken garden beds & cross paths (inside inner walls)
    const mbGarden = greenPool.get(512);
    // Courtyard paving at Y = podiumY
    mbPave.addBox(0, podiumY - 0.04, -1.0, 41.6, 0.08, 27.6, shadeColor(colConcrete, 0.96));
    // Four symmetrical botanical garden quadrants
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const gx = sx * 9.8;
        const gz = -1.0 + sz * 6.8;
        // Raised stone garden curb
        mbPave.addBox(gx, podiumY + 0.12, gz, 12.6, 0.24, 8.2, colOchre);
        // Lush botanical lawn top
        mbGarden.addBox(gx, podiumY + 0.22, gz, 11.8, 0.08, 7.4, colGreen, { aoStrength: 0.2 });
      }
    }
    // Central octagonal courtyard fountain basin
    const mbFount = stonePool.get(400);
    mbFount.addLathe(0, podiumY, -1.0, [
      [3.4, 0.0],
      [3.4, 0.18],
      [3.1, 0.24],
      [3.0, 0.78],
      [3.22, 0.88],
      [2.85, 0.92],
      [2.75, 0.30],
      [1.1, 0.30],
      [1.0, 1.45],
      [1.55, 1.65],
      [1.35, 1.78],
      [0.45, 1.85],
      [0.32, 2.55],
      [0.65, 2.75],
      [0.48, 2.86],
      [0.0, 3.10],
    ], 12, colOchre);
  }

  // =========================================================================
  // 2. PRIMARY_ARCHITECTURAL_VOLUME (Hollow front wall leaving entrance_main open!)
  // =========================================================================
  {
    const wallPool = createPrimPool(grpVolume, matCantera, "vol_cantera");
    const basePool = createPrimPool(grpVolume, matIronBasalt, "vol_dado");
    const wallH = floor2Top - podiumY; // 10.0m total outer wall height

    // --- SOUTH FRONT FACADE (+Z at Z = frontZ = 20.0) ---
    // Split into Left wing, Right wing, and Upper lintel wall ABOVE the hollow portal!
    const halfDoor = doorW * 0.5; // 2.4m
    const wingSpanW = sideX - halfDoor; // 25.6m each side
    const leftWingCx = -(halfDoor + wingSpanW * 0.5);
    const rightWingCx = halfDoor + wingSpanW * 0.5;
    const frontWallThick = 1.2;

    // Left & Right front outer walls
    addWallPanel(wallPool, leftWingCx, podiumY, frontZ - frontWallThick * 0.5, wingSpanW, wallH, frontWallThick, colCream);
    addWallPanel(wallPool, rightWingCx, podiumY, frontZ - frontWallThick * 0.5, wingSpanW, wallH, frontWallThick, colCream);
    // Upper transom/spandrel wall STRICTLY ABOVE the doorway (Y = podiumY + doorH .. floor2Top)
    addWallPanel(wallPool, 0, podiumY + doorH, frontZ - frontWallThick * 0.5, doorW, wallH - doorH, frontWallThick, colCream);

    // Inner south wing massing (split left/right of the hollow 4.8m x 7.2m vestibule!)
    const innerFrontZ = frontZ - wingDepth; // 12.8
    const solidDepth = wingDepth - frontWallThick; // 6.0
    const solidCz = frontZ - frontWallThick - solidDepth * 0.5;
    addWallPanel(wallPool, leftWingCx, podiumY, solidCz, wingSpanW, wallH, solidDepth, shadeColor(colCream, 0.96));
    addWallPanel(wallPool, rightWingCx, podiumY, solidCz, wingSpanW, wallH, solidDepth, shadeColor(colCream, 0.96));
    // Upper floor solid bridge ABOVE the hollow vestibule ceiling (Y = podiumY + doorH .. floor2Top)
    addWallPanel(wallPool, 0, podiumY + doorH, solidCz, doorW, wallH - doorH, solidDepth, shadeColor(colCream, 0.96));

    // --- NORTH REAR WING (-Z) ---
    addWallPanel(wallPool, 0, podiumY, backZ + wingDepth * 0.5, sideX * 2, wallH, wingDepth, shadeColor(colCream, 0.95));

    // --- EAST (+X) & WEST (-X) SIDE WINGS ---
    const sideWingLen = frontZ - wingDepth - (backZ + wingDepth); // 27.6m
    const sideWingCz = (frontZ + backZ) * 0.5; // -1.0
    addWallPanel(wallPool, sideX - wingDepth * 0.5, podiumY, sideWingCz, wingDepth, wallH, sideWingLen, shadeColor(colCream, 0.97));
    addWallPanel(wallPool, -sideX + wingDepth * 0.5, podiumY, sideWingCz, wingDepth, wallH, sideWingLen, shadeColor(colCream, 0.97));

    // Basalt rusticated base dado strip (Y: podiumY .. podiumY + 1.05) — SPLIT around entrance_main!
    const mbDado = basePool.get(512);
    mbDado.addBox(leftWingCx, podiumY + 0.52, frontZ + 0.06, wingSpanW + 0.16, 1.04, 0.16, shadeColor(colBasalt, 1.28));
    mbDado.addBox(rightWingCx, podiumY + 0.52, frontZ + 0.06, wingSpanW + 0.16, 1.04, 0.16, shadeColor(colBasalt, 1.28));
    // Rear & side dado strips
    mbDado.addBox(0, podiumY + 0.52, backZ - 0.06, sideX * 2 + 0.24, 1.04, 0.16, shadeColor(colBasalt, 1.28));
    mbDado.addBox(sideX + 0.06, podiumY + 0.52, sideWingCz, 0.16, 1.04, frontZ - backZ + 0.24, shadeColor(colBasalt, 1.28));
    mbDado.addBox(-sideX - 0.06, podiumY + 0.52, sideWingCz, 0.16, 1.04, frontZ - backZ + 0.24, shadeColor(colBasalt, 1.28));

    // Subtle courtyard inner facade pilasters dividing the central patio
    const mbInner = wallPool.get(1024);
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      mbInner.addBox(i * 5.2, podiumY + wallH * 0.5, innerFrontZ - 0.12, 0.65, wallH, 0.28, colOchre);
      mbInner.addBox(i * 5.2, podiumY + wallH * 0.5, backZ + wingDepth + 0.12, 0.65, wallH, 0.28, colOchre);
    }
    for (let j = -2; j <= 2; j++) {
      const pz = -1.0 + j * 5.2;
      mbInner.addBox(sideX - wingDepth - 0.12, podiumY + wallH * 0.5, pz, 0.28, wallH, 0.65, colOchre);
      mbInner.addBox(-sideX + wingDepth + 0.12, podiumY + wallH * 0.5, pz, 0.28, wallH, 0.65, colOchre);
    }
  }

  // =========================================================================
  // 3. ENTRANCE_MAIN (True hollow walkable portal facing +Z Calle Hospital)
  // =========================================================================
  {
    const stonePool = createPrimPool(grpEntrance, matTrim, "ent_stone");
    const creamPool = createPrimPool(grpEntrance, matCantera, "ent_cream");
    const ironPool = createPrimPool(grpEntrance, matIronBasalt, "ent_iron");
    const amberPool = createPrimPool(grpEntrance, matAmberEmissive, "ent_amber");
    const woodPool = createPrimPool(grpEntrance, matWood, "ent_wood");

    const mbStone = stonePool.get(3200);
    const mbCream = creamPool.get(1200);
    const mbIron = ironPool.get(900);
    const mbAmber = amberPool.get(400);
    const mbWood = woodPool.get(400);

    // Interior hollow vestibule floor (Y = podiumY, extending 7.2m deep from frontZ into courtyard!)
    mbStone.addBox(0, podiumY - 0.04, frontZ - vestDepth * 0.5 + 0.2, doorW + 0.4, 0.08, vestDepth + 0.4, shadeColor(colOchre, 0.90));
    // Vestibule side paneled walls (inner faces at X = +/- doorW/2)
    for (const side of [-1, 1]) {
      mbCream.addBox(side * (doorW * 0.5 + 0.18), podiumY + doorH * 0.5, frontZ - vestDepth * 0.5, 0.36, doorH, vestDepth, shadeColor(colCream, 0.94));
      // Decorative wainscot panels along vestibule walls
      mbWood.addBox(side * (doorW * 0.5 + 0.01), podiumY + 0.85, frontZ - vestDepth * 0.5, 0.06, 1.50, vestDepth - 0.6, colWood);
      // Interior wall sconce warm-amber lamps
      for (const lz of [frontZ - 2.0, frontZ - 5.2]) {
        mbIron.addBox(side * (doorW * 0.5 - 0.06), podiumY + 3.1, lz, 0.12, 0.26, 0.12, colBasalt);
        mbAmber.addSphere(side * (doorW * 0.5 - 0.12), podiumY + 3.25, lz, 0.09, 0.13, 0.09, 6, 8, colAmber, { aoStrength: 0.05 });
      }
    }
    // Coffered vestibule ceiling slab (Y = podiumY + doorH)
    mbCream.addBox(0, podiumY + doorH + 0.15, frontZ - vestDepth * 0.5, doorW + 0.6, 0.30, vestDepth + 0.2, shadeColor(colOchre, 0.92));
    for (let k = 0; k < 4; k++) {
      const bz = frontZ - 1.1 - k * 1.75;
      mbStone.addBox(0, podiumY + doorH - 0.10, bz, doorW, 0.22, 0.30, colOchre);
    }

    // Monumental exterior sculpted jambs & proud archivolts around the open portal
    for (const side of [-1, 1]) {
      // Paired fluted neoclassical Tuscan columns flanking the grand doorway
      for (const cxOff of [side * 3.15, side * 4.45]) {
        // Pedestal block
        mbStone.addBox(cxOff, podiumY + 0.55, frontZ + 0.68, 0.96, 1.10, 0.96, colOchre);
        // Fluted column shaft
        mbStone.addCylinder(cxOff, podiumY + 1.10, frontZ + 0.68, 0.38, 0.33, 5.20, 16, colCream, {
          flutes: 14,
          fluteDepth: 0.075,
          entasis: 0.025,
          rings: 3,
        });
        // Classical capital
        mbStone.addLathe(cxOff, podiumY + 6.30, frontZ + 0.68, [
          [0.32, 0.0],
          [0.38, 0.10],
          [0.44, 0.24],
          [0.48, 0.42],
          [0.50, 0.55],
        ], 14, colOchre);
        mbStone.addBox(cxOff, podiumY + 6.95, frontZ + 0.68, 0.98, 0.22, 0.98, colOchre);
      }
      // Sculpted inner door jamb pier
      mbStone.addBox(side * (doorW * 0.5 + 0.26), podiumY + doorH * 0.5, frontZ + 0.16, 0.52, doorH, 0.58, colOchre);
    }

    // Grand semicircular arch framing above the lintel (leaving the doorway cleanly hollow below!)
    mbStone.addArch(0, podiumY + 2.8, frontZ + 0.18, doorW + 1.04, 3.05, 0.72, 0.52, 20, colOchre, {
      spandrel: false,
      keystone: true,
    });

    // Wrought-iron fanlight grille inside the upper lunette (strictly above clear height Y = podiumY + 3.9m)
    mbIron.addBox(0, podiumY + doorH - 0.12, frontZ - 0.06, doorW, 0.12, 0.12, colBasalt);
    for (let i = -5; i <= 5; i++) {
      const a = Math.PI * 0.5 + (i * Math.PI * 0.42) / 5;
      const x1 = Math.cos(a) * (doorW * 0.46);
      const y1 = podiumY + doorH - 0.12 + Math.sin(a) * 1.15;
      mbIron.addTube([[0, podiumY + doorH - 0.12, frontZ - 0.06], [x1, Math.min(y1, podiumY + doorH + 0.85), frontZ - 0.06]], 0.032, 6, colBasalt);
    }

    // Projecting neoclassical portico entablature & marquee canopy
    mbStone.addBox(0, podiumY + 7.45, frontZ + 0.62, 10.6, 0.82, 1.95, colOchre);
    mbStone.addCorniceProfile(0, podiumY + 7.86, frontZ + 0.62, 11.2, 0.58, null, shadeColor(colOchre, 1.06), {
      height: 0.62,
      zOffset: 0.90,
    });

    // Grand triangular pediment crowning the Hospital Civil Antiguo main facade
    const pedW = 11.0;
    const pedBaseY = podiumY + 8.48;
    const pedPeakY = pedBaseY + 2.45;
    mbCream.addFlatQuad([-pedW * 0.5, pedBaseY, frontZ + 1.38], [pedW * 0.5, pedBaseY, frontZ + 1.38], [0, pedPeakY, frontZ + 1.38], [0, pedPeakY, frontZ + 1.38], colCream);
    mbCream.addFlatQuad([pedW * 0.5, pedBaseY, frontZ - 0.10], [-pedW * 0.5, pedBaseY, frontZ - 0.10], [0, pedPeakY, frontZ - 0.10], [0, pedPeakY, frontZ - 0.10], colCream);
    mbStone.addFlatQuad([-pedW * 0.5 - 0.3, pedBaseY, frontZ + 1.56], [0, pedPeakY + 0.25, frontZ + 1.56], [0, pedPeakY + 0.25, frontZ - 0.18], [-pedW * 0.5 - 0.3, pedBaseY, frontZ - 0.18], shadeColor(colOchre, 1.05));
    mbStone.addFlatQuad([0, pedPeakY + 0.25, frontZ + 1.56], [pedW * 0.5 + 0.3, pedBaseY, frontZ + 1.56], [pedW * 0.5 + 0.3, pedBaseY, frontZ - 0.18], [0, pedPeakY + 0.25, frontZ - 0.18], shadeColor(colOchre, 1.05));

    // Heritage relief medallion inside the pediment tympanum
    mbStone.addRing(0, pedBaseY + 0.72, frontZ + 1.44, 0.52, 0.74, 0.16, 16, colTerra, { aoStrength: 0.15 });
    // Warm-amber night cove strip beneath the portico cornice
    mbAmber.addBox(0, podiumY + 7.05, frontZ + 1.25, 9.6, 0.08, 0.12, colAmber, { aoStrength: 0.04 });
    // Side marquee pendant glow lanterns flanking entrance_main
    for (const side of [-1, 1]) {
      mbIron.addBox(side * 2.85, podiumY + 3.45, frontZ + 0.45, 0.16, 0.32, 0.16, colBasalt);
      mbAmber.addSphere(side * 2.85, podiumY + 3.18, frontZ + 0.45, 0.16, 0.22, 0.16, 7, 10, colAmber, { aoStrength: 0.04 });
    }
  }

  // =========================================================================
  // 4. SCULPTED_FACADE_OR_COLONADE (Rusticated quoins, pilasters, courtyard arcade)
  // =========================================================================
  {
    const stonePool = createPrimPool(grpFacade, matTrim, "fac_stone");
    const creamPool = createPrimPool(grpFacade, matCantera, "fac_cream");
    const mbStone = stonePool.get(6000);
    const mbCream = creamPool.get(4000);

    // Corner rusticated quoins on all 4 exterior building corners
    const qHeight = 0.46;
    const qCount = Math.floor((floor2Top - podiumY) / 0.58);
    for (const sx of [-1, 1]) {
      for (const sz of [frontZ, backZ]) {
        const zSign = sz === frontZ ? 1 : -1;
        for (let i = 0; i < qCount; i++) {
          const isLong = i % 2 === 0;
          const qx = isLong ? 1.05 : 0.62;
          const qz = isLong ? 0.62 : 1.05;
          const qy = podiumY + 0.35 + i * 0.58;
          mbStone.addBox(sx * (sideX - qx * 0.42), qy, sz + zSign * 0.08, qx, qHeight, qz * 0.35, shadeColor(colOchre, 0.94 + 0.06 * (i % 2)));
        }
      }
    }

    // Exterior classical pilasters dividing the south front facade bays (+Z)
    for (const side of [-1, 1]) {
      for (const bx of [6.4, 11.2, 16.0, 20.8, 25.6]) {
        const px = side * bx;
        // Pilaster base
        mbStone.addBox(px, podiumY + 0.65, frontZ + 0.16, 0.88, 1.30, 0.34, colOchre);
        // Pilaster shaft
        mbCream.addBox(px, podiumY + 5.15, frontZ + 0.14, 0.66, 7.90, 0.28, shadeColor(colCream, 1.03));
        // Capital molding
        mbStone.addBox(px, floor2Top - 0.55, frontZ + 0.20, 0.94, 0.44, 0.40, colOchre);
      }
    }

    // Exterior classical pilasters on East/West facades (+/-X)
    for (const sx of [-1, 1]) {
      for (let j = -3; j <= 3; j++) {
        const pz = -1.0 + j * 5.8;
        mbStone.addBox(sx * (sideX + 0.16), podiumY + 0.65, pz, 0.34, 1.30, 0.88, colOchre);
        mbCream.addBox(sx * (sideX + 0.14), podiumY + 5.15, pz, 0.28, 7.90, 0.66, shadeColor(colCream, 1.03));
        mbStone.addBox(sx * (sideX + 0.20), floor2Top - 0.55, pz, 0.40, 0.44, 0.94, colOchre);
      }
    }

    // Exterior classical pilasters on North rear facade (-Z)
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue;
      const px = i * 4.8;
      mbStone.addBox(px, podiumY + 0.65, backZ - 0.16, 0.88, 1.30, 0.34, colOchre);
      mbCream.addBox(px, podiumY + 5.15, backZ - 0.14, 0.66, 7.90, 0.28, shadeColor(colCream, 1.02));
      mbStone.addBox(px, floor2Top - 0.55, backZ - 0.20, 0.94, 0.44, 0.40, colOchre);
    }

    // Sculpted interior cloister arcade (*portales*) lining the central courtyard!
    const arcPool = createPrimPool(grpFacade, matTrim, "fac_arcade");
    const mbArc = arcPool.get(16000);
    // North courtyard arcade (facing +Z into patio)
    mbArc.addArcadeRow(0, podiumY, backZ + wingDepth + 1.15, 10, 3.8, 4.6, 0.62, 0.52, colOchre, { segs: 12, keystone: true });
    // South courtyard arcade (split left and right of central vestibule exit!)
    mbArc.addArcadeRow(-11.4, podiumY, frontZ - wingDepth - 1.15, 4, 3.8, 4.6, 0.62, 0.52, colOchre, { segs: 12, keystone: true });
    mbArc.addArcadeRow(11.4, podiumY, frontZ - wingDepth - 1.15, 4, 3.8, 4.6, 0.62, 0.52, colOchre, { segs: 12, keystone: true });
    // East & West courtyard arcades
    mbArc.addArcadeRow(sideX - wingDepth - 1.15, podiumY, -1.0, 6, 3.9, 4.6, 0.62, 0.52, colOchre, { yaw: Math.PI * 0.5, segs: 12, keystone: true });
    mbArc.addArcadeRow(-sideX + wingDepth + 1.15, podiumY, -1.0, 6, 3.9, 4.6, 0.62, 0.52, colOchre, { yaw: Math.PI * 0.5, segs: 12, keystone: true });
  }

  // =========================================================================
  // 5. RECESSED_GLAZING_AND_FRAMES (Windows, shutters, wrought-iron balconies)
  // =========================================================================
  {
    const stonePool = createPrimPool(grpGlazing, matTrim, "win_stone");
    const glassPool = createPrimPool(grpGlazing, matGlazing, "win_glass");
    const ironPool = createPrimPool(grpGlazing, matIronBasalt, "win_iron");
    const accentPool = createPrimPool(grpGlazing, matAmberEmissive, "win_amber");

    const winOpts = {
      stoneCol: colCream,
      trimCol: colOchre,
      glassCol: colDarkGlass,
      shutterCol: shadeColor(colGreen, 0.72),
      ironCol: colBasalt,
      amberCol: colAmber,
    };

    // South front facade (+Z) two tiers of colonial windows & upper wrought-iron balconies
    const frontXs = [-23.2, -18.4, -13.6, -8.8, 8.8, 13.6, 18.4, 23.2];
    for (const fx of frontXs) {
      // Ground floor window
      addColonialWindow(stonePool, glassPool, ironPool, accentPool, fx, podiumY + 1.35, frontZ + 0.08, 0, {
        ...winOpts,
        width: 1.72,
        height: 2.95,
        balcony: false,
        triangular: false,
        accentLight: Math.abs(fx) < 15,
      });
      // Upper floor window with wrought-iron balcony
      addColonialWindow(stonePool, glassPool, ironPool, accentPool, fx, floor1Top + 0.55, frontZ + 0.08, 0, {
        ...winOpts,
        width: 1.78,
        height: 3.10,
        balcony: true,
        triangular: Math.abs(fx) === 8.8 || Math.abs(fx) === 18.4,
      });
    }

    // Center upper window directly above entrance_main pediment balcony zone
    addColonialWindow(stonePool, glassPool, ironPool, accentPool, 0, floor1Top + 0.75, frontZ + 0.08, 0, {
      ...winOpts,
      width: 2.15,
      height: 3.15,
      balcony: false,
      triangular: true,
      accentLight: true,
    });

    // East (+X) and West (-X) facade windows
    const sideZs = [-15.5, -9.7, -3.9, 1.9, 7.7, 13.5];
    for (const sx of [-1, 1]) {
      const yaw = sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      for (const sz of sideZs) {
        addColonialWindow(stonePool, glassPool, ironPool, accentPool, sx * (sideX + 0.06), podiumY + 1.35, sz, yaw, {
          ...winOpts,
          width: 1.65,
          height: 2.85,
          balcony: false,
        });
        addColonialWindow(stonePool, glassPool, ironPool, accentPool, sx * (sideX + 0.06), floor1Top + 0.55, sz, yaw, {
          ...winOpts,
          width: 1.70,
          height: 2.95,
          balcony: true,
          triangular: false,
        });
      }
    }

    // North rear facade (-Z) windows
    const backXs = [-21.6, -16.8, -12.0, -7.2, -2.4, 2.4, 7.2, 12.0, 16.8, 21.6];
    for (const bx of backXs) {
      addColonialWindow(stonePool, glassPool, ironPool, accentPool, bx, podiumY + 1.35, backZ - 0.06, Math.PI, {
        ...winOpts,
        width: 1.62,
        height: 2.80,
        balcony: false,
      });
      addColonialWindow(stonePool, glassPool, ironPool, accentPool, bx, floor1Top + 0.55, backZ - 0.06, Math.PI, {
        ...winOpts,
        width: 1.65,
        height: 2.90,
        balcony: true,
      });
    }
  }

  // =========================================================================
  // 6. CORNICE_AND_PARAPET_TRIM (Mitered classical cornices, belt courses, urns)
  // =========================================================================
  {
    const trimPool = createPrimPool(grpCornice, matTrim, "corn_trim");
    const creamPool = createPrimPool(grpCornice, matCantera, "corn_cream");
    const amberPool = createPrimPool(grpCornice, matAmberEmissive, "corn_amber");
    const mbTrim = trimPool.get(3500);
    const mbCream = creamPool.get(2500);
    const mbAmber = amberPool.get(800);

    // Mid-height belt course (floor1Top) split cleanly at entrance_main? It's above doorH (6.0m > 5.6m wait! doorH is 5.4 -> podiumY+doorH = 6.0m!)
    // CRITICAL: Keep the front belt course SPLIT around X in [-3.1, +3.1] so it never blocks the hollow entrance_main opening!
    mbTrim.addBox(-15.65, floor1Top - 0.12, frontZ + 0.16, 25.1, 0.36, 0.38, colOchre);
    mbTrim.addBox(15.65, floor1Top - 0.12, frontZ + 0.16, 25.1, 0.36, 0.38, colOchre);
    // Rear & side continuous belt courses
    mbTrim.addBox(0, floor1Top - 0.12, backZ - 0.16, sideX * 2 + 0.4, 0.36, 0.38, colOchre);
    mbTrim.addBox(sideX + 0.16, floor1Top - 0.12, -1.0, 0.38, 0.36, frontZ - backZ + 0.4, colOchre);
    mbTrim.addBox(-sideX - 0.16, floor1Top - 0.12, -1.0, 0.38, 0.36, frontZ - backZ + 0.4, colOchre);

    // Full wrap-around upper classical cornice profile at floor2Top
    mbTrim.addCorniceProfile(0, floor2Top - 0.35, -1.0, 56, 0.62, null, shadeColor(colOchre, 1.05), {
      height: 0.72,
      wrapRect: [sideX * 2 + 0.25, frontZ - backZ + 0.25],
    });

    // Stepped masonry roof parapets (Y = floor2Top + 0.35 -> parapetTop)
    const pH = parapetTop - (floor2Top + 0.35);
    mbCream.addBox(0, floor2Top + 0.35 + pH * 0.5, frontZ - 0.32, sideX * 2, pH, 0.64, colCream);
    mbCream.addBox(0, floor2Top + 0.35 + pH * 0.5, backZ + 0.32, sideX * 2, pH, 0.64, colCream);
    mbCream.addBox(sideX - 0.32, floor2Top + 0.35 + pH * 0.5, -1.0, 0.64, pH, frontZ - backZ - 1.28, colCream);
    mbCream.addBox(-sideX + 0.32, floor2Top + 0.35 + pH * 0.5, -1.0, 0.64, pH, frontZ - backZ - 1.28, colCream);

    // Parapet coping cap stone
    mbTrim.addBox(0, parapetTop + 0.09, frontZ - 0.32, sideX * 2 + 0.4, 0.18, 0.86, colOchre);
    mbTrim.addBox(0, parapetTop + 0.09, backZ + 0.32, sideX * 2 + 0.4, 0.18, 0.86, colOchre);
    mbTrim.addBox(sideX - 0.32, parapetTop + 0.09, -1.0, 0.86, 0.18, frontZ - backZ + 0.4, colOchre);
    mbTrim.addBox(-sideX + 0.32, parapetTop + 0.09, -1.0, 0.86, 0.18, frontZ - backZ + 0.4, colOchre);

    // Classic colonial stone urn finials along the roof parapet corners and south facade piers
    const urnXs = [-27.6, -20.8, -11.2, 11.2, 20.8, 27.6];
    for (const ux of urnXs) {
      addParapetUrn(trimPool, ux, parapetTop + 0.18, frontZ - 0.32, colOchre, 0.92);
      addParapetUrn(trimPool, ux, parapetTop + 0.18, backZ + 0.32, colOchre, 0.85);
    }
    for (const sx of [-1, 1]) {
      for (const uz of [-12.0, -1.0, 10.0]) {
        addParapetUrn(trimPool, sx * (sideX - 0.32), parapetTop + 0.18, uz, colOchre, 0.85);
      }
    }

    // Warm-amber architectural cornice uplight grazing strip along south facade
    mbAmber.addBox(-17.0, floor2Top - 0.38, frontZ + 0.32, 20.5, 0.07, 0.08, colAmber, { aoStrength: 0.04 });
    mbAmber.addBox(17.0, floor2Top - 0.38, frontZ + 0.32, 20.5, 0.07, 0.08, colAmber, { aoStrength: 0.04 });
  }

  // =========================================================================
  // 7. ROOF_CUPOLA_OR_AZOTEA_DETAIL (Terracotta barrel tiles, iconic central cupola to 20m, azotea props)
  // =========================================================================
  {
    const tilePool = createPrimPool(grpRoof, matTerracotta, "roof_tile");
    const stonePool = createPrimPool(grpRoof, matTrim, "roof_stone");
    const creamPool = createPrimPool(grpRoof, matCantera, "roof_cream");
    const metalPool = createPrimPool(grpRoof, matIronBasalt, "roof_metal");
    const glassPool = createPrimPool(grpRoof, matGlazing, "roof_glass");
    const amberPool = createPrimPool(grpRoof, matAmberEmissive, "roof_amber");
    const mbTile = tilePool.get(20000);
    const mbStone = stonePool.get(6000);
    const mbCream = creamPool.get(4000);
    const mbAmber = amberPool.get(800);

    // Pitched terracotta barrel-tile roofs crowning the 4 cloister wings
    // South wing
    mbTile.addPitchedTileRoof(0, floor2Top, frontZ - wingDepth * 0.5, 55.2, 2.35, 6.2, colTerra, {
      ridgeAlong: "x",
      overhang: 0.25,
      tilePitch: 0.95,
      maxCourses: 30,
    });
    // North wing
    mbTile.addPitchedTileRoof(0, floor2Top, backZ + wingDepth * 0.5, 55.2, 2.35, 6.2, colTerra, {
      ridgeAlong: "x",
      overhang: 0.25,
      tilePitch: 0.95,
      maxCourses: 30,
    });
    // East & West wings
    mbTile.addPitchedTileRoof(sideX - wingDepth * 0.5, floor2Top, -1.0, 6.2, 2.25, 28.0, colTerra, {
      ridgeAlong: "z",
      overhang: 0.25,
      tilePitch: 1.05,
      maxCourses: 26,
    });
    mbTile.addPitchedTileRoof(-sideX + wingDepth * 0.5, floor2Top, -1.0, 6.2, 2.25, 28.0, colTerra, {
      ridgeAlong: "z",
      overhang: 0.25,
      tilePitch: 1.05,
      maxCourses: 26,
    });

    // Iconic central **Hospital Civil Antiguo Capilla / Rotunda Cupola** (reaches exact Y = 20.0m!)
    const cupZ = backZ + wingDepth * 0.5; // Placed centered above the monumental north chapel axis
    // Square neoclassical drum base resting on the north wing roof
    mbCream.addBox(0, floor2Top + 1.55, cupZ, 8.6, 3.1, 8.6, colCream);
    mbStone.addBox(0, floor2Top + 3.22, cupZ, 9.2, 0.44, 9.2, colOchre);

    // Cylindrical octagonal drum with pilasters & warm-amber clerestory windows
    mbCream.addCylinder(0, floor2Top + 3.44, cupZ, 3.65, 3.60, 2.25, 16, colCream, { rings: 2 });
    const mbGlass = glassPool.get(1000);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const wx = Math.cos(a) * 3.66;
      const wz = cupZ + Math.sin(a) * 3.66;
      mbGlass.addBox(wx, floor2Top + 4.55, wz, 0.92, 1.32, 0.14, colDarkGlass, { yaw: -a + Math.PI * 0.5 });
      mbAmber.addBox(wx, floor2Top + 4.55, wz, 0.58, 0.96, 0.16, colAmber, { yaw: -a + Math.PI * 0.5, aoStrength: 0.05 });
      // Fluted drum pilaster between windows
      const pa = a + TAU / 16;
      mbStone.addBox(Math.cos(pa) * 3.74, floor2Top + 4.55, cupZ + Math.sin(pa) * 3.74, 0.46, 2.25, 0.40, colOchre, { yaw: -pa + Math.PI * 0.5 });
    }
    mbStone.addRing(0, floor2Top + 5.69, cupZ, 3.40, 4.05, 0.42, 20, colOchre);

    // Ribbed terracotta hemispherical dome (Y = 16.71 -> 18.65)
    mbTile.addLathe(0, floor2Top + 6.11, cupZ, [
      [3.58, 0.0],
      [3.50, 0.45],
      [3.22, 0.92],
      [2.72, 1.35],
      [2.05, 1.72],
      [1.22, 1.98],
      [0.72, 2.12],
    ], 20, shadeColor(colTerra, 1.06));
    // Structural cantera dome ribs
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const pts = [];
      for (let s = 0; s <= 6; s++) {
        const t = s / 6;
        const r = 3.60 * Math.cos(t * Math.PI * 0.44);
        const ry = floor2Top + 6.11 + 2.12 * Math.sin(t * Math.PI * 0.48);
        pts.push([Math.cos(a) * r, ry, cupZ + Math.sin(a) * r]);
      }
      mbStone.addTube(pts, 0.12, 6, colOchre);
    }

    // Crown lantern pavilion + finial cross (reaches exact Y = 20.00m!)
    const lantY = floor2Top + 8.23; // 18.83m
    mbCream.addCylinder(0, lantY, cupZ, 0.72, 0.72, 0.72, 12, colCream);
    mbAmber.addCylinder(0, lantY + 0.14, cupZ, 0.56, 0.56, 0.42, 10, colAmber, { aoStrength: 0.04 });
    mbStone.addLathe(0, lantY + 0.72, cupZ, [
      [0.84, 0.0],
      [0.62, 0.16],
      [0.24, 0.34],
      [0.08, 0.45],
      [0.0, 0.45],
    ], 12, colOchre);
    // Wrought-iron finial cross reaching Y = 20.00m
    const mbIron = metalPool.get(200);
    mbIron.addBox(0, 19.65, cupZ, 0.08, 0.70, 0.08, colBasalt);
    mbIron.addBox(0, 19.78, cupZ, 0.42, 0.07, 0.07, colBasalt);

    // Corner azotea utility decks (solar heaters, tinacos, screened HVAC units, skylights)
    for (const sx of [-1, 1]) {
      for (const sz of [frontZ - 3.6, backZ + 3.6]) {
        mbStone.addBox(sx * 24.4, floor2Top + 0.18, sz, 5.2, 0.36, 4.8, shadeColor(colConcrete, 0.92));
      }
    }
    // Solar water heaters on NW & NE flat azotea decks
    addSolarHeater(metalPool, glassPool, -24.4, floor2Top + 0.36, backZ + 3.6, 0, shadeColor(colBasalt, 1.3), shadeColor(colDarkGlass, 1.2));
    addSolarHeater(metalPool, glassPool, 24.4, floor2Top + 0.36, backZ + 3.6, 0, shadeColor(colBasalt, 1.3), shadeColor(colDarkGlass, 1.2));
    // Terracotta-earth tinacos (zero blue!)
    addTinaco(stonePool, tilePool, -25.4, floor2Top + 0.36, frontZ - 3.6, colConcrete, shadeColor(colTerra, 0.92));
    addTinaco(stonePool, tilePool, -23.4, floor2Top + 0.36, frontZ - 3.6, colConcrete, shadeColor(colOchre, 0.85));
    // Screened HVAC enclosures on SE corner azotea
    addHvacUnit(metalPool, stonePool, 24.4, floor2Top + 0.36, frontZ - 3.6, 2.2, 1.25, 1.8, shadeColor(colBasalt, 1.35), colOchre);

    // Two subtle bronze-glazed courtyard stair skylights
    for (const sx of [-13.5, 13.5]) {
      mbStone.addBox(sx, floor2Top + 0.45, frontZ - wingDepth * 0.5, 3.2, 0.48, 2.4, colOchre);
      mbGlass.addBox(sx, floor2Top + 0.72, frontZ - wingDepth * 0.5, 2.8, 0.12, 2.0, colDarkGlass);
    }
  }

  // =========================================================================
  // 8. PLAZA_BOLLARDS_TREES_LAMPS (Off-asphalt tree pits, lamps, benches, bollards)
  // =========================================================================
  {
    const ironPool = createPrimPool(grpProps, matIronBasalt, "prop_iron");
    const amberPool = createPrimPool(grpProps, matAmberEmissive, "prop_amber");
    const stonePool = createPrimPool(grpProps, matTrim, "prop_stone");
    const woodPool = createPrimPool(grpProps, matWood, "prop_wood");
    const barkPool = createPrimPool(grpProps, matWood, "prop_bark");
    const leafPool = createPrimPool(grpProps, matBotanical, "prop_leaf");

    // Heritage wrought-iron streetlamps along Calle Hospital (+Z sidewalk) & plaza flanks
    const lampXs = [-25.0, -16.0, -7.8, 7.8, 16.0, 25.0];
    for (const lx of lampXs) {
      addHeritageLamp(ironPool, amberPool, lx, 0.16, 26.8, 4.7, colBasalt, colAmber);
    }
    // Side street lamps
    for (const sx of [-1, 1]) {
      for (const lz of [-18.0, -4.0, 10.0]) {
        addHeritageLamp(ironPool, amberPool, sx * 31.6, 0.16, lz, 4.5, colBasalt, colAmber);
      }
    }

    // Sculpted stone bollards along the Calle Hospital curb apron (leaving crosswalk open!)
    const bollardXs = [-28, -22, -18, -14, -10, -5.2, 5.2, 10, 14, 18, 22, 28];
    for (const bx of bollardXs) {
      addBollard(stonePool, amberPool, bx, 0.16, 27.6, colOchre, colAmber);
    }

    // Park benches on the south forecourt plaza facing Calle Hospital & courtyard fountain
    for (const bx of [-12.0, -20.5, 12.0, 20.5]) {
      addPlazaBench(ironPool, woodPool, bx, 0.16, 23.2, 0, colBasalt, colWood);
    }
    // Courtyard benches facing the central fountain
    for (const sx of [-1, 1]) {
      addPlazaBench(ironPool, woodPool, sx * 5.2, podiumY, -1.0, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, colBasalt, colWood);
    }

    // Off-asphalt sidewalk tree pits & lush botanical tree clusters (strictly inside pits/planters!)
    const treeSpecs = [
      { x: -24.5, z: 24.4, seed: 1021, h: 7.4 },
      { x: 24.5, z: 24.4, seed: 1022, h: 7.8 },
      { x: -31.2, z: 18.0, seed: 1023, h: 7.0 },
      { x: 31.2, z: 18.0, seed: 1024, h: 7.2 },
      { x: -31.2, z: -12.0, seed: 1025, h: 6.9 },
      { x: 31.2, z: -12.0, seed: 1026, h: 7.1 },
    ];
    for (const ts of treeSpecs) {
      // Raised stone tree pit curb + dark soil bed
      const mbPit = stonePool.get(200);
      mbPit.addRing(ts.x, 0.16, ts.z, 1.05, 1.32, 0.24, 12, colOchre);
      const mbSoil = barkPool.get(64);
      mbSoil.addCylinder(ts.x, 0.16, ts.z, 1.04, 1.04, 0.20, 10, colSoil);
      // Botanical tree cluster
      const mbTree = leafPool.get(4200);
      mbTree.addTreeCluster(ts.x, 0.34, ts.z, 1, 0.0, ts.h, colBark, colGreen, {
        seed: ts.seed,
        planter: false,
        trunkSegs: 8,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
      });
    }

    // Courtyard botanical trees (inside raised stone garden beds!)
    const courtTrees = [
      { x: -9.8, z: 5.8, seed: 2021, h: 6.8 },
      { x: 9.8, z: 5.8, seed: 2022, h: 7.0 },
      { x: -9.8, z: -7.8, seed: 2023, h: 6.6 },
      { x: 9.8, z: -7.8, seed: 2024, h: 6.9 },
    ];
    for (const ct of courtTrees) {
      const mbTree = leafPool.get(4200);
      mbTree.addTreeCluster(ct.x, podiumY + 0.24, ct.z, 1, 0.0, ct.h, colBark, shadeColor(colGreen, 1.08), {
        seed: ct.seed,
        planter: false,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
      });
    }
  }

  // Register named nodes (every non-root part + entrance_main) under single root L102_Root
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNodeIndices = [
    scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grpPlaza.index }),
    scene.addNode({ name: "Primary_Architectural_Volume", mesh: grpVolume.index }),
    scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grpFacade.index }),
    scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grpGlazing.index }),
    scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grpCornice.index }),
    scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grpRoof.index }),
    scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grpProps.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEntrance.index }),
  ];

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
  const parts = [
    rootName,
    "Plaza_Plinth_And_Steps",
    "Primary_Architectural_Volume",
    "Sculpted_Facade_Or_Colonade",
    "Recessed_Glazing_And_Frames",
    "Cornice_And_Parapet_Trim",
    "Roof_Cupola_Or_Azotea_Detail",
    "Plaza_Bollards_Trees_Lamps",
    "entrance_main",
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
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: frontZ,
        widthM: doorW,
        heightM: doorH,
        hollowDepthM: vestDepth,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile} (${stats.triangles} tris, ${stats.kb} KB, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]})`);
}

buildL102();
