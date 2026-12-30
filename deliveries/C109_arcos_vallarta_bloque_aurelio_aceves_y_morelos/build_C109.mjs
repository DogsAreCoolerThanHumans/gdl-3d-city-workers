#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C109
 * Arcos Vallarta Bloque Aurelio Aceves y Morelos (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs (zero external deps).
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
const SHARD_ID = "C109";
const BUILDER_NAME = "build_C109.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Aurelio Aceves";
const STREET_FRONT_AZIMUTH_DEG = 90.0;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? []);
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

/**
 * Add a recessed window bay with frame, sill, mullions, tinted glazing,
 * and optional wrought-iron balcony + curved brackets.
 * Facing direction:
 *   dir = "+Z" | "-Z" | "+X" | "-X"
 */
function addWindowBay(pools, cx, yBottom, cz, width, height, dir, opts = {}) {
  const {
    colFrame,
    colSill,
    colGlass,
    colIron,
    colShutter = null,
    balcony = false,
    archTop = false,
    groundY = 0.16,
  } = opts;

  const isZ = dir === "+Z" || dir === "-Z";
  const sign = dir === "+Z" || dir === "+X" ? 1 : -1;
  const mbS = pools.stone.get(512);
  const mbG = pools.glass.get(128);
  const mbI = pools.iron.get(768);
  const cy = yBottom + height * 0.5;
  const frameDepth = 0.22;
  const jambW = 0.14;

  const place = (mb, lx, ly, lz, sx, sy, sz, col, extraOpts = {}) => {
    if (isZ) {
      mb.addBox(cx + lx, ly, cz + sign * lz, sx, sy, sz, col, { groundY, ...extraOpts });
    } else {
      mb.addBox(cx + sign * lz, ly, cz + lx, sz, sy, sx, col, { groundY, ...extraOpts });
    }
  };

  // Recessed tinted glass pane
  place(mbG, 0, cy, -0.06, width - jambW * 1.4, height - 0.18, 0.04, colGlass);

  // Side stone jambs
  place(mbS, -(width * 0.5 - jambW * 0.5), cy, 0.05, jambW, height, frameDepth, colFrame);
  place(mbS, width * 0.5 - jambW * 0.5, cy, 0.05, jambW, height, frameDepth, colFrame);

  // Projecting sill
  place(mbS, 0, yBottom - 0.06, 0.12, width + 0.28, 0.12, 0.34, colSill);
  // Sill corbels
  place(mbS, -(width * 0.38), yBottom - 0.16, 0.11, 0.14, 0.12, 0.22, shadeColor(colSill, 0.88));
  place(mbS, width * 0.38, yBottom - 0.16, 0.11, 0.14, 0.12, 0.22, shadeColor(colSill, 0.88));

  // Lintel / header molding
  place(mbS, 0, yBottom + height + 0.09, 0.11, width + 0.26, 0.18, 0.30, colSill);
  if (archTop) {
    place(mbS, 0, yBottom + height + 0.24, 0.13, width * 0.42, 0.16, 0.26, shadeColor(colSill, 1.04));
  }

  // Mullions (vertical center + horizontal transom)
  place(mbI, 0, cy, 0.01, 0.045, height - 0.14, 0.05, colIron);
  place(mbI, 0, yBottom + height * 0.62, 0.01, width - jambW * 1.2, 0.045, 0.05, colIron);
  place(mbI, 0, yBottom + height * 0.30, 0.01, width - jambW * 1.2, 0.035, 0.04, colIron);

  // Optional louvered wooden shutters
  if (colShutter) {
    const sw = Math.min(0.42, width * 0.26);
    place(mbI, -(width * 0.5 + sw * 0.52), cy, 0.09, sw, height - 0.08, 0.05, colShutter);
    place(mbI, width * 0.5 + sw * 0.52, cy, 0.09, sw, height - 0.08, 0.05, colShutter);
  }

  // Optional wrought-iron balcony
  if (balcony) {
    const balW = width + 0.54;
    const balD = 0.78;
    const balH = 0.96;
    // Slab
    place(mbS, 0, yBottom - 0.05, balD * 0.5, balW, 0.14, balD, colSill);
    // Support corbels under slab
    for (const sx of [-balW * 0.38, 0, balW * 0.38]) {
      place(mbS, sx, yBottom - 0.21, balD * 0.36, 0.16, 0.20, balD * 0.62, shadeColor(colSill, 0.85));
    }
    // Top and bottom iron rails
    place(mbI, 0, yBottom + balH, balD - 0.05, balW - 0.04, 0.045, 0.05, colIron);
    place(mbI, 0, yBottom + 0.10, balD - 0.05, balW - 0.04, 0.04, 0.045, colIron);
    // Side rails
    place(mbI, -(balW * 0.5 - 0.04), yBottom + balH, balD * 0.5, 0.045, 0.045, balD, colIron);
    place(mbI, balW * 0.5 - 0.04, yBottom + balH, balD * 0.5, 0.045, 0.045, balD, colIron);
    // Corner posts
    place(mbI, -(balW * 0.5 - 0.04), yBottom + balH * 0.5, balD - 0.05, 0.055, balH, 0.055, colIron);
    place(mbI, balW * 0.5 - 0.04, yBottom + balH * 0.5, balD - 0.05, 0.055, balH, 0.055, colIron);

    // Front balusters
    const count = Math.max(5, Math.floor(balW / 0.18));
    for (let i = 1; i < count; i++) {
      const bx = -balW * 0.5 + (balW * i) / count;
      place(mbI, bx, yBottom + balH * 0.52, balD - 0.05, 0.026, balH - 0.10, 0.026, colIron);
    }
    // Decorative mid ring strip
    place(mbI, 0, yBottom + balH * 0.78, balD - 0.05, balW - 0.08, 0.03, 0.035, shadeColor(colIron, 1.15));
  }
}

/**
 * Add a sloped ADA wheelchair corner ramp with warm yellow truncated dome tactile mat.
 */
function addCornerRamp(poolConc, poolYellow, cornerX, cornerZ, dirX, dirZ) {
  const mbC = poolConc.get(256);
  const mbY = poolYellow.get(1024);
  const colRamp = hexToLinear("#C5B9A7");
  const colCurbWing = hexToLinear("#AFA392");
  const colYellow = hexToLinear("#D89A2B");
  const colDome = hexToLinear("#E5AE3A");

  // Main sloped ramp plane from sidewalk (Y=0.16) to street (Y=0.005)
  const w = 1.9;
  const run = 1.85;
  const yTop = 0.16;
  const yBot = 0.008;

  // Center of ramp along X/Z
  if (dirZ !== 0 && dirX === 0) {
    const zTop = cornerZ - dirZ * run;
    const zBot = cornerZ;
    const x0 = cornerX - w * 0.5;
    const x1 = cornerX + w * 0.5;
    const p0 = [x0, yTop, zTop];
    const p1 = [x1, yTop, zTop];
    const p2 = [x1, yBot, zBot];
    const p3 = [x0, yBot, zBot];
    if (dirZ > 0) {
      mbC.addFlatQuad(p3, p2, p1, p0, colRamp, { groundY: 0.0 });
    } else {
      mbC.addFlatQuad(p0, p1, p2, p3, colRamp, { groundY: 0.0 });
    }
    // Flanking flared curb wings
    for (const s of [-1, 1]) {
      const wx = cornerX + s * (w * 0.5 + 0.35);
      mbC.addBox(wx, 0.08, zTop + dirZ * (run * 0.5), 0.7, 0.16, run, colCurbWing, { groundY: 0.0 });
    }
    // Tactile yellow warning mat sloping slightly near the bottom edge
    const matZ = cornerZ - dirZ * 0.42;
    const matY = yBot + (yTop - yBot) * (0.42 / run) + 0.012;
    mbY.addBox(cornerX, matY, matZ, w - 0.16, 0.022, 0.62, colYellow, { groundY: 0.0 });
    // Truncated domes grid (6 x 3 = 18 domes)
    for (let ix = -2.5; ix <= 2.5; ix += 1.0) {
      for (let iz = -1; iz <= 1; iz += 1) {
        const dx = cornerX + ix * 0.26;
        const dz = matZ + iz * 0.18;
        const dy = yBot + (yTop - yBot) * (Math.abs(cornerZ - dz) / run) + 0.022;
        mbY.addCylinder(dx, dy, dz, 0.032, 0.020, 0.018, 6, colDome, { groundY: 0.0, capBottom: false });
      }
    }
  } else {
    const xTop = cornerX - dirX * run;
    const xBot = cornerX;
    const z0 = cornerZ - w * 0.5;
    const z1 = cornerZ + w * 0.5;
    const p0 = [xTop, yTop, z0];
    const p1 = [xTop, yTop, z1];
    const p2 = [xBot, yBot, z1];
    const p3 = [xBot, yBot, z0];
    if (dirX > 0) {
      mbC.addFlatQuad(p0, p1, p2, p3, colRamp, { groundY: 0.0 });
    } else {
      mbC.addFlatQuad(p3, p2, p1, p0, colRamp, { groundY: 0.0 });
    }
    for (const s of [-1, 1]) {
      const wz = cornerZ + s * (w * 0.5 + 0.35);
      mbC.addBox(xTop + dirX * (run * 0.5), 0.08, wz, run, 0.16, 0.7, colCurbWing, { groundY: 0.0 });
    }
    const matX = cornerX - dirX * 0.42;
    const matY = yBot + (yTop - yBot) * (0.42 / run) + 0.012;
    mbY.addBox(matX, matY, cornerZ, 0.62, 0.022, w - 0.16, colYellow, { groundY: 0.0 });
    for (let iz = -2.5; iz <= 2.5; iz += 1.0) {
      for (let ix = -1; ix <= 1; ix += 1) {
        const dx = matX + ix * 0.18;
        const dz = cornerZ + iz * 0.26;
        const dy = yBot + (yTop - yBot) * (Math.abs(cornerX - dx) / run) + 0.022;
        mbY.addCylinder(dx, dy, dz, 0.032, 0.020, 0.018, 6, colDome, { groundY: 0.0, capBottom: false });
      }
    }
  }
}

/**
 * Add a streetlamp standard with fluted base, shaft, bracket arm, and warm amber OLED lantern.
 */
function addStreetlamp(poolIron, poolOled, x, y0, z, armAngleRad = 0) {
  const mbI = poolIron.get(512);
  const mbL = poolOled.get(128);
  const colBronze = hexToLinear("#3B3734");
  const colBronzeLit = hexToLinear("#564C44");
  const colAmber = hexToLinear("#FFAD42");

  // Molded octagonal base plinth
  mbI.addCylinder(x, y0, z, 0.24, 0.20, 0.35, 8, colBronze, { groundY: y0 });
  mbI.addCylinder(x, y0 + 0.35, z, 0.20, 0.12, 0.55, 8, colBronzeLit, { groundY: y0 });
  // Tapered shaft
  mbI.addCylinder(x, y0 + 0.90, z, 0.095, 0.062, 3.65, 10, colBronze, { groundY: y0 });
  // Collar rings
  mbI.addCylinder(x, y0 + 2.2, z, 0.11, 0.11, 0.08, 10, colBronzeLit, { groundY: y0 });
  mbI.addCylinder(x, y0 + 4.45, z, 0.12, 0.09, 0.14, 10, colBronzeLit, { groundY: y0 });

  // Horizontal bracket arm toward street
  const ax = Math.cos(armAngleRad);
  const az = Math.sin(armAngleRad);
  const lx = x + ax * 0.72;
  const lz = z + az * 0.72;
  mbI.addTube(
    [
      [x, y0 + 4.35, z],
      [x + ax * 0.28, y0 + 4.62, z + az * 0.28],
      [x + ax * 0.58, y0 + 4.68, z + az * 0.58],
      [lx, y0 + 4.54, lz],
    ],
    0.036,
    6,
    colBronze,
    { groundY: y0 }
  );
  // Decorative brace scroll
  mbI.addTube(
    [
      [x, y0 + 4.02, z],
      [x + ax * 0.24, y0 + 4.30, z + az * 0.24],
      [x + ax * 0.45, y0 + 4.58, z + az * 0.45],
    ],
    0.022,
    5,
    colBronzeLit,
    { groundY: y0 }
  );

  // Hexagonal lantern hood + warm amber OLED diffuser
  mbI.addCylinder(lx, y0 + 4.44, lz, 0.24, 0.08, 0.14, 6, colBronze, { groundY: y0 });
  mbL.addCylinder(lx, y0 + 4.18, lz, 0.14, 0.19, 0.26, 6, colAmber, { groundY: y0 });
  mbI.addCylinder(lx, y0 + 4.12, lz, 0.10, 0.15, 0.06, 6, colBronze, { groundY: y0 });
}

/**
 * Add a warm timber-and-iron Guadalajara sidewalk bench.
 */
function addBench(poolWood, poolIron, cx, y0, cz, yaw = 0) {
  const mbW = poolWood.get(256);
  const mbI = poolIron.get(256);
  const colWood = hexToLinear("#8B5A38");
  const colIron = hexToLinear("#3B3734");
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // 3 cast-iron leg frames
  for (const lx of [-0.78, 0.0, 0.78]) {
    const pF = xf(lx, 0.23, 0.20);
    const pB = xf(lx, 0.23, -0.20);
    const pBack = xf(lx, 0.62, -0.24);
    mbI.addBox(pF[0], pF[1], pF[2], 0.06, 0.46, 0.07, colIron, { yaw, groundY: y0 });
    mbI.addBox(pB[0], pB[1], pB[2], 0.06, 0.46, 0.07, colIron, { yaw, groundY: y0 });
    mbI.addBox(pBack[0], pBack[1], pBack[2], 0.05, 0.44, 0.06, colIron, { yaw, groundY: y0 });
    const pArm = xf(lx, 0.56, 0.02);
    mbI.addBox(pArm[0], pArm[1], pArm[2], 0.05, 0.04, 0.48, colIron, { yaw, groundY: y0 });
  }
  // Seat slats (4)
  for (let i = 0; i < 4; i++) {
    const lz = -0.17 + i * 0.115;
    const p = xf(0, 0.46, lz);
    mbW.addBox(p[0], p[1], p[2], 1.86, 0.045, 0.09, shadeColor(colWood, 0.94 + i * 0.03), { yaw, groundY: y0 });
  }
  // Backrest slats (3)
  for (let i = 0; i < 3; i++) {
    const ly = 0.58 + i * 0.12;
    const p = xf(0, ly, -0.22);
    mbW.addBox(p[0], p[1], p[2], 1.86, 0.09, 0.04, shadeColor(colWood, 0.92 + i * 0.04), { yaw, groundY: y0 });
  }
}

/**
 * Add rooftop solar water heater (tilted thermal collector + horizontal tank on A-frame).
 */
function addSolarHeater(poolSteel, poolDark, cx, y0, cz, yaw = 0) {
  const mbS = poolSteel.get(256);
  const mbD = poolDark.get(128);
  const colFrame = hexToLinear("#5C5652");
  const colTank = hexToLinear("#E3D4BE");
  const colPanel = hexToLinear("#2C2624");
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // A-frame legs
  for (const lx of [-0.72, 0.72]) {
    const pB = xf(lx, 0.52, -0.58);
    const pF = xf(lx, 0.16, 0.62);
    mbS.addBox(pB[0], pB[1], pB[2], 0.06, 1.04, 0.06, colFrame, { yaw, groundY: y0 });
    mbS.addBox(pF[0], pF[1], pF[2], 0.06, 0.32, 0.06, colFrame, { yaw, groundY: y0 });
  }
  // Tilted dark collector tubes / slab
  const pPan = xf(0, 0.62, 0.08);
  mbD.addBox(pPan[0], pPan[1], pPan[2], 1.56, 0.08, 1.38, colPanel, { yaw, groundY: y0 });
  for (let i = -3; i <= 3; i++) {
    const pt = xf(i * 0.21, 0.68, 0.08);
    mbS.addBox(pt[0], pt[1], pt[2], 0.04, 0.05, 1.34, shadeColor(colFrame, 1.15), { yaw, groundY: y0 });
  }
  // Insulated horizontal cylindrical tank
  const pT = xf(0, 1.08, -0.58);
  mbS.addBox(pT[0], pT[1], pT[2], 1.62, 0.44, 0.44, colTank, { yaw, groundY: y0 });
}

/**
 * Add screened louvered HVAC mechanical unit on azotea.
 */
function addHvacUnit(poolFrame, poolDark, cx, y0, cz, sx = 2.4, sy = 1.35, sz = 1.8) {
  const mbF = poolFrame.get(256);
  const mbD = poolDark.get(256);
  const colScreen = hexToLinear("#8C7D6B");
  const colDark = hexToLinear("#332F2C");

  // Concrete pad
  mbF.addBox(cx, y0 + 0.09, cz, sx + 0.36, 0.18, sz + 0.36, hexToLinear("#B7AD9F"), { groundY: y0 });
  // Core housing
  mbD.addBox(cx, y0 + 0.18 + sy * 0.48, cz, sx - 0.12, sy - 0.08, sz - 0.12, colDark, { groundY: y0 });
  // Louvered perimeter slats
  const slats = 4;
  for (let i = 0; i < slats; i++) {
    const ly = y0 + 0.34 + i * ((sy - 0.25) / slats);
    mbF.addBox(cx, ly, cz + sz * 0.5, sx + 0.04, 0.09, 0.08, colScreen, { groundY: y0 });
    mbF.addBox(cx, ly, cz - sz * 0.5, sx + 0.04, 0.09, 0.08, colScreen, { groundY: y0 });
    mbF.addBox(cx + sx * 0.5, ly, cz, 0.08, 0.09, sz + 0.04, colScreen, { groundY: y0 });
    mbF.addBox(cx - sx * 0.5, ly, cz, 0.08, 0.09, sz + 0.04, colScreen, { groundY: y0 });
  }
  // Corner posts
  for (const sxSign of [-1, 1]) {
    for (const szSign of [-1, 1]) {
      mbF.addBox(cx + sxSign * sx * 0.5, y0 + 0.18 + sy * 0.5, cz + szSign * sz * 0.5, 0.12, sy, 0.12, shadeColor(colScreen, 0.86), { groundY: y0 });
    }
  }
  // Top grille rings
  mbD.addCylinder(cx - sx * 0.22, y0 + 0.18 + sy - 0.02, cz, 0.36, 0.36, 0.08, 12, colDark, { groundY: y0 });
  mbD.addCylinder(cx + sx * 0.22, y0 + 0.18 + sy - 0.02, cz, 0.36, 0.36, 0.08, 12, colDark, { groundY: y0 });
}

/**
 * Add a skylight pyramid/box frame on the azotea.
 */
function addSkylight(poolFrame, poolGlass, cx, y0, cz, sx, sz, h = 0.72) {
  const mbF = poolFrame.get(128);
  const mbG = poolGlass.get(128);
  const colFrame = hexToLinear("#3B3734");
  const colCurb = hexToLinear("#D9CEBE");
  const colGlass = hexToLinear("#B88B58");

  // Curb base
  mbF.addBox(cx, y0 + 0.14, cz, sx + 0.24, 0.28, sz + 0.24, colCurb, { groundY: y0 });
  // Four sloped glass faces meeting at ridge
  const yBase = y0 + 0.28;
  const yPeak = yBase + h;
  const hx = sx * 0.5;
  const hz = sz * 0.5;
  const p0 = [cx - hx, yBase, cz + hz];
  const p1 = [cx + hx, yBase, cz + hz];
  const p2 = [cx + hx, yBase, cz - hz];
  const p3 = [cx - hx, yBase, cz - hz];
  const pk = [cx, yPeak, cz];
  mbG.addFlatQuad(p0, p1, pk, pk, colGlass, { groundY: y0 });
  mbG.addFlatQuad(p1, p2, pk, pk, shadeColor(colGlass, 0.94), { groundY: y0 });
  mbG.addFlatQuad(p2, p3, pk, pk, shadeColor(colGlass, 0.88), { groundY: y0 });
  mbG.addFlatQuad(p3, p0, pk, pk, shadeColor(colGlass, 0.96), { groundY: y0 });
  // Ridge cap / corner mullions
  mbF.addTube([p0, pk], 0.035, 5, colFrame, { groundY: y0 });
  mbF.addTube([p1, pk], 0.035, 5, colFrame, { groundY: y0 });
  mbF.addTube([p2, pk], 0.035, 5, colFrame, { groundY: y0 });
  mbF.addTube([p3, pk], 0.035, 5, colFrame, { groundY: y0 });
}

function buildC109() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C109_Arcos_Vallarta_Bloque_Aurelio_Aceves_y_Morelos");

  // Warm Zero-Blue OLED PBR Materials
  const matRoad = scene.addMaterial("Asfalto_Y_Basalto_Arcos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matSidewalk = scene.addMaterial("Concreto_Banqueta_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matMasonry = scene.addMaterial("Fachada_Cantera_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.42, 0.33, 0.24, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWood = scene.addMaterial("Madera_Parota_Bancas_Puertas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.58,
  });
  const matWarmOled = scene.addMaterial("Luminaria_OLED_Ambar_Calida", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (strictly warm, zero cool-blue/cyan)
  const colCantera = hexToLinear("#E3D4BE");
  const colCanteraDark = shadeColor(colCantera, 0.86);
  const colOchre = hexToLinear("#C48A5A");
  const colTerracotta = hexToLinear("#7E3F2B");
  const colTerraRoof = hexToLinear("#A45235");
  const colWhiteRoof = hexToLinear("#DDD4C5");
  const colBasalt = hexToLinear("#3B3734");
  const colAsphalt = hexToLinear("#2E2A28");
  const colStripeWarm = hexToLinear("#D8C9AE");
  const colSidewalk = hexToLinear("#CFC6B8");
  const colCurb = hexToLinear("#B7AA98");
  const colGreen = hexToLinear("#2D6A4F");
  const colGreenLit = hexToLinear("#3F7D5B");
  const colPrimavera = hexToLinear("#D8A82E");
  const colJacarandaWarm = hexToLinear("#8E515E"); // warm rose-plum, R > B (zero cool blue)
  const colAmber = hexToLinear("#D8914E");
  const colParota = hexToLinear("#7A4D2F");
  const colGlassWarm = hexToLinear("#9A7B56");
  const colSoil = hexToLinear("#4D3B2C");
  const colCreamPlaster = hexToLinear("#E9DEC9");
  const colWarmBrick = hexToLinear("#944D36");

  // Footprint constants (strictly inside 68m x 92m)
  const HALF_X = 34.0;
  const HALF_Z = 46.0;
  const SW_MIN_X = -28.5;
  const SW_MAX_X = 28.5;
  const SW_MIN_Z = -37.5;
  const SW_MAX_Z = 33.5;
  const SW_Y = 0.16;

  // Entrance constants (+Z front facade of South block)
  const FRONT_Z = 27.5;
  const ENT_W = 4.0;
  const ENT_H = 4.6;
  const ENT_DEPTH = 7.0; // Z from 27.5 inward to 20.5

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const mbR = grp.addPrimitive(matRoad, "road_asphalt_base");
    const poolS = createPrimPool(grp, matSidewalk, "banqueta_concrete_curbs");

    // Continuous asphalt road bed across full 68m x 92m footprint (resting at Y=0.000!)
    mbR.addBox(0, 0.005, 0, HALF_X * 2, 0.01, HALF_Z * 2, colAsphalt, { groundY: 0.0, uvScale: 0.15 });

    // Subtle crown lanes & crosswalk stripes along +Z Calle Aurelio Aceves
    for (let x = -30; x <= 30; x += 6.0) {
      mbR.addBox(x, 0.014, 39.8, 2.8, 0.006, 0.16, colStripeWarm, { groundY: 0.0 });
      mbR.addBox(x, 0.014, -41.8, 2.8, 0.006, 0.16, colStripeWarm, { groundY: 0.0 });
    }
    // Pedestrian crosswalk zebra bars near East/West ends of Calle Aurelio Aceves
    for (const cz of [35.2, 36.8, 38.4, 40.0, 41.6, 43.2]) {
      mbR.addBox(-26.0, 0.015, cz, 3.2, 0.006, 0.55, colStripeWarm, { groundY: 0.0 });
      mbR.addBox(26.0, 0.015, cz, 3.2, 0.006, 0.55, colStripeWarm, { groundY: 0.0 });
    }
    // Side street dashed centerlines
    for (let z = -34; z <= 32; z += 6.0) {
      mbR.addBox(-31.25, 0.014, z, 0.15, 0.006, 2.6, colStripeWarm, { groundY: 0.0 });
      mbR.addBox(31.25, 0.014, z, 0.15, 0.006, 2.6, colStripeWarm, { groundY: 0.0 });
    }

    // Main raised 0.16m concrete sidewalk slab (banqueta) covering block perimeter + interior plaza base
    const swW = SW_MAX_X - SW_MIN_X; // 57.0
    const swD = SW_MAX_Z - SW_MIN_Z; // 71.0
    const swCZ = (SW_MIN_Z + SW_MAX_Z) * 0.5; // -2.0
    poolS.get(256).addBox(0, SW_Y * 0.5, swCZ, swW - 0.36, SW_Y, swD - 0.36, colSidewalk, { groundY: 0.0, uvScale: 0.25 });

    // Beveled perimeter curbstones along all 4 sides (leaving gaps for corner ramps & driveway aprons)
    const addCurbSegment = (x0, z0, x1, z1, isX) => {
      const mb = poolS.get(128);
      const len = isX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
      const segs = Math.max(1, Math.round(len / 1.4));
      for (let i = 0; i < segs; i++) {
        const t = (i + 0.5) / segs;
        const px = x0 + (x1 - x0) * t;
        const pz = z0 + (z1 - z0) * t;
        const sl = len / segs - 0.025;
        const shade = 0.94 + ((i % 3) * 0.03);
        if (isX) {
          mb.addBox(px, 0.068, pz, sl, 0.136, 0.26, shadeColor(colCurb, shade), { groundY: 0.0 });
          mb.addBox(px, 0.148, pz + (pz > 0 ? -0.05 : 0.05), sl, 0.024, 0.18, shadeColor(colSidewalk, shade), { groundY: 0.0 });
        } else {
          mb.addBox(px, 0.068, pz, 0.26, 0.136, sl, shadeColor(colCurb, shade), { groundY: 0.0 });
          mb.addBox(px + (px > 0 ? -0.05 : 0.05), 0.148, pz, 0.18, 0.024, sl, shadeColor(colSidewalk, shade), { groundY: 0.0 });
        }
      }
    };

    // South curb (+Z = 33.5)
    addCurbSegment(-25.8, SW_MAX_Z, 25.8, SW_MAX_Z, true);
    // North curb (-Z = -37.5) with gap for north driveway apron X ∈ [-15, -9.8]
    addCurbSegment(-25.8, SW_MIN_Z, -15.2, SW_MIN_Z, true);
    addCurbSegment(-9.6, SW_MIN_Z, 25.8, SW_MIN_Z, true);
    // West curb (-X = -28.5) with gap for west driveway apron Z ∈ [-18.5, -13.0]
    addCurbSegment(SW_MIN_X, -34.8, SW_MIN_X, -18.7, false);
    addCurbSegment(SW_MIN_X, -12.8, SW_MIN_X, 30.8, false);
    // East curb (+X = +28.5) with gap for east driveway apron Z ∈ [10.0, 15.6]
    addCurbSegment(SW_MAX_X, -34.8, SW_MAX_X, 9.8, false);
    addCurbSegment(SW_MAX_X, 15.8, SW_MAX_X, 30.8, false);

    // Subtle expansion joint scoring pavers along front +Z Calle Aurelio Aceves sidewalk
    const mbP = poolS.get(4096);
    for (let x = -25.5; x <= 25.5; x += 2.2) {
      for (let z = 28.4; z <= 32.8; z += 1.5) {
        const checker = ((Math.round(x) + Math.round(z)) % 2 === 0) ? 1.02 : 0.96;
        mbP.addBox(x, SW_Y + 0.004, z, 2.12, 0.008, 1.42, shadeColor(colSidewalk, checker), { groundY: 0.0 });
      }
    }

    // Central courtyard plaza paving (between South block Z=2.5 and North block Z=-3.5)
    for (let x = -22.5; x <= 22.5; x += 2.5) {
      for (let z = -3.0; z <= 2.0; z += 2.5) {
        const cVar = ((Math.abs(Math.round(x)) + Math.abs(Math.round(z))) % 2 === 0) ? 1.03 : 0.94;
        poolS.get(64).addBox(x, SW_Y + 0.008, z, 2.42, 0.016, 2.42, shadeColor(colCantera, cVar), { groundY: 0.0 });
      }
    }
    // Central octagonal fountain/planter centerpiece in courtyard
    const mbF = poolS.get(512);
    mbF.addRing(0, SW_Y, -0.5, 1.65, 2.15, 0.52, 8, colCanteraDark, { groundY: SW_Y });
    mbF.addCylinder(0, SW_Y + 0.12, -0.5, 1.62, 1.62, 0.36, 8, colAmber, { groundY: SW_Y });
    mbF.addLathe(
      0,
      SW_Y + 0.42,
      -0.5,
      [[0.55, 0], [0.42, 0.35], [0.22, 0.65], [0.68, 0.85], [0.62, 0.98], [0.16, 1.08], [0.10, 1.45], [0.0, 1.56]],
      12,
      colCantera,
      { groundY: SW_Y }
    );

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matSidewalk, "ada_ramp_concrete");
    const poolYellow = createPrimPool(grp, matMasonry, "ada_tactile_yellow_domes");

    // 4 block corners — dual directional ramps at each corner (8 total)
    const corners = [
      [SW_MIN_X + 1.5, SW_MAX_Z, 0, 1],
      [SW_MIN_X, SW_MAX_Z - 1.5, -1, 0],
      [SW_MAX_X - 1.5, SW_MAX_Z, 0, 1],
      [SW_MAX_X, SW_MAX_Z - 1.5, 1, 0],
      [SW_MIN_X + 1.5, SW_MIN_Z, 0, -1],
      [SW_MIN_X, SW_MIN_Z + 1.5, -1, 0],
      [SW_MAX_X - 1.5, SW_MIN_Z, 0, -1],
      [SW_MAX_X, SW_MIN_Z + 1.5, 1, 0],
    ];
    for (const [cx, cz, dx, dz] of corners) {
      addCornerRamp(poolConc, poolYellow, cx, cz, dx, dz);
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolC = createPrimPool(grp, matSidewalk, "driveway_apron_concrete");
    const poolI = createPrimPool(grp, matIron, "driveway_grate_doors");
    const poolW = createPrimPool(grp, matWood, "driveway_garage_slats");

    const buildApron = (cx, cz, side) => {
      const mbC = poolC.get(512);
      const mbI = poolI.get(512);
      const mbW = poolW.get(512);
      const w = 5.0;
      const run = 2.6;
      const colApron = hexToLinear("#B8ACA0");
      const colGrate = hexToLinear("#3B3734");
      const colDoor = hexToLinear("#6B4229");

      if (side === "-X" || side === "+X") {
        const sgn = side === "+X" ? 1 : -1;
        const xOuter = cx;
        const xInner = cx - sgn * run;
        const p0 = [xInner, SW_Y, cz - w * 0.5];
        const p1 = [xInner, SW_Y, cz + w * 0.5];
        const p2 = [xOuter, 0.015, cz + w * 0.5];
        const p3 = [xOuter, 0.015, cz - w * 0.5];
        if (sgn > 0) mbC.addFlatQuad(p0, p1, p2, p3, colApron, { groundY: 0.0 });
        else mbC.addFlatQuad(p3, p2, p1, p0, colApron, { groundY: 0.0 });

        // Flared curb cheek walls
        for (const sz of [-1, 1]) {
          mbC.addBox(cx - sgn * run * 0.5, 0.09, cz + sz * (w * 0.5 + 0.18), run, 0.18, 0.36, colCurb, { groundY: 0.0 });
        }
        // Storm drain grate bars along curb cut
        for (let i = -10; i <= 10; i++) {
          mbI.addBox(cx - sgn * 0.28, 0.024, cz + i * 0.22, 0.38, 0.025, 0.06, colGrate, { groundY: 0.0 });
        }
        // Recessed driveway bay leading to louvered garage gate
        const xGate = sgn * 23.6;
        mbI.addBox(xGate, 1.9, cz, 0.24, 3.4, 4.4, colGrate, { groundY: SW_Y });
        for (let gy = 0.45; gy <= 3.35; gy += 0.24) {
          mbW.addBox(xGate + sgn * 0.10, gy, cz, 0.08, 0.16, 4.1, shadeColor(colDoor, 0.92 + (gy * 0.03)), { groundY: SW_Y });
        }
      } else {
        // North (-Z) driveway apron
        const zOuter = cz;
        const zInner = cz + run;
        const p0 = [cx - w * 0.5, SW_Y, zInner];
        const p1 = [cx + w * 0.5, SW_Y, zInner];
        const p2 = [cx + w * 0.5, 0.015, zOuter];
        const p3 = [cx - w * 0.5, 0.015, zOuter];
        mbC.addFlatQuad(p0, p1, p2, p3, colApron, { groundY: 0.0 });
        for (const sx of [-1, 1]) {
          mbC.addBox(cx + sx * (w * 0.5 + 0.18), 0.09, cz + run * 0.5, 0.36, 0.18, run, colCurb, { groundY: 0.0 });
        }
        for (let i = -10; i <= 10; i++) {
          mbI.addBox(cx + i * 0.22, 0.024, cz + 0.28, 0.06, 0.025, 0.38, colGrate, { groundY: 0.0 });
        }
        mbI.addBox(cx, 1.9, -31.6, 4.4, 3.4, 0.24, colGrate, { groundY: SW_Y });
        for (let gy = 0.45; gy <= 3.35; gy += 0.24) {
          mbW.addBox(cx, gy, -31.7, 4.1, 0.16, 0.08, shadeColor(colDoor, 0.92 + (gy * 0.03)), { groundY: SW_Y });
        }
      }
    };

    buildApron(SW_MAX_X, 12.8, "+X");
    buildApron(SW_MIN_X, -15.75, "-X");
    buildApron(-12.4, SW_MIN_Z, "-Z");

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matSidewalk, "tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matIron, "tree_pit_grates");
    const poolTree = createPrimPool(grp, matBotanical, "trees_jacaranda_primavera");

    // Strictly off-asphalt inside sidewalk / plaza, clear of entrance_main (X=0, Z=27.5..33.5) & driveways
    const trees = [
      // South +Z Calle Aurelio Aceves sidewalk (Z = 31.2)
      [-22.0, 31.2, "green"], [-14.0, 31.2, "primavera"], [-6.8, 31.2, "jacaranda"],
      [6.8, 31.2, "jacaranda"], [14.0, 31.2, "primavera"], [22.0, 31.2, "green"],
      // North -Z sidewalk (Z = -35.0)
      [-21.5, -35.0, "primavera"], [-3.5, -35.0, "green"], [7.5, -35.0, "jacaranda"], [18.5, -35.0, "green"],
      // West -X sidewalk (X = -26.2)
      [-26.2, 22.0, "jacaranda"], [-26.2, 6.0, "green"], [-26.2, -5.0, "primavera"], [-26.2, -26.5, "green"],
      // East +X sidewalk (X = +26.2)
      [26.2, 23.0, "green"], [26.2, 2.0, "primavera"], [26.2, -12.0, "jacaranda"], [26.2, -26.5, "green"],
      // Courtyard plaza planters
      [-12.5, -0.5, "primavera"], [12.5, -0.5, "jacaranda"],
    ];

    for (let i = 0; i < trees.length; i++) {
      const [tx, tz, kind] = trees[i];
      const mbP = poolPit.get(512);
      const mbG = poolGrate.get(512);

      // Raised cantera/concrete tree pit curb + soil disk
      mbP.addRing(tx, SW_Y, tz, 0.78, 1.06, 0.22, 12, colCanteraDark, { groundY: SW_Y });
      mbP.addCylinder(tx, SW_Y + 0.02, tz, 0.77, 0.77, 0.08, 10, colSoil, { groundY: SW_Y });
      // Cast-iron concentric tree grate
      mbG.addRing(tx, SW_Y + 0.11, tz, 0.34, 0.74, 0.025, 12, colBasalt, { groundY: SW_Y });

      const foliageCol =
        kind === "primavera"
          ? colPrimavera
          : kind === "jacaranda"
            ? colJacarandaWarm
            : (i % 2 === 0 ? colGreen : colGreenLit);

      poolTree.get(6000).addTreeCluster(
        tx,
        SW_Y + 0.06,
        tz,
        2,
        0.85,
        7.6 + (i % 4) * 0.75,
        colParota,
        foliageCol,
        {
          seed: 1090 + i * 37,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 6,
          groundY: SW_Y,
        }
      );

      // Small agave / ornamental shrub tufts around courtyard & front sidewalk pits
      if (i % 2 === 0) {
        const mbSh = poolTree.get(256);
        for (let b = 0; b < 5; b++) {
          const ang = (b * Math.PI * 2) / 5 + i * 0.3;
          const bx = tx + Math.cos(ang) * 0.54;
          const bz = tz + Math.sin(ang) * 0.54;
          mbSh.addCylinder(bx, SW_Y + 0.10, bz, 0.10, 0.03, 0.38, 5, colGreen, { groundY: SW_Y });
        }
      }
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // 5. South_Facade_Block_Stepped (Faces +Z Calle Aurelio Aceves; HOLLOW opening at X ∈ [-2, +2], Y ∈ [0.16, 4.76], Z ∈ [20.5, 27.5])
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const pools = {
      stone: createPrimPool(grp, matMasonry, "south_masonry_facade"),
      glass: createPrimPool(grp, matGlass, "south_window_glass"),
      iron: createPrimPool(grp, matIron, "south_wrought_iron"),
      wood: createPrimPool(grp, matWood, "south_wood_doors"),
    };

    // Stepped wings of South block (Z from 2.5 to 27.5):
    //   West Wing:   X ∈ [-23.5, -10.5], 4 stories (top = 13.6m)
    //   Center Tower: X ∈ [-10.5, +10.5], 5 stories (top = 16.4m) — HOLLOW ground floor lobby opening at X ∈ [-2, 2], Z ∈ [20.5, 27.5]!
    //   East Wing:   X ∈ [+10.5, +23.5], 3 stories (top = 10.8m)
    const mbS = pools.stone.get(2048);

    // --- Center Tower (X ∈ [-10.5, 10.5], Z ∈ [2.5, 27.5], H = 16.4m) ---
    // Split ground floor around hollow vestibule X ∈ [-2.0, +2.0], Y ∈ [0.16, 4.76], Z ∈ [20.5, 27.5]
    // Left ground mass: X ∈ [-10.5, -2.0], Z ∈ [2.5, 27.5]
    mbS.addBox(-6.25, SW_Y + 2.30, 15.0, 8.5, 4.60, 25.0, colCantera, { groundY: SW_Y });
    // Right ground mass: X ∈ [+2.0, +10.5], Z ∈ [2.5, 27.5]
    mbS.addBox(6.25, SW_Y + 2.30, 15.0, 8.5, 4.60, 25.0, colCantera, { groundY: SW_Y });
    // Back ground mass behind vestibule: X ∈ [-2.0, +2.0], Z ∈ [2.5, 20.5]
    mbS.addBox(0, SW_Y + 2.30, 11.5, 4.0, 4.60, 18.0, colCantera, { groundY: SW_Y });

    // Upper stories of Center Tower (Y ∈ [4.76, 16.40]) solid above the hollow entrance
    const ctUpperH = 16.40 - 4.76; // 11.64m
    mbS.addBox(0, 4.76 + ctUpperH * 0.5, 15.0, 21.0, ctUpperH, 25.0, colCreamPlaster, { groundY: SW_Y });
    // Corner pilasters & horizontal stringcourses (above Y=4.76 only, never blocking entrance!)
    for (const px of [-10.35, -3.1, 3.1, 10.35]) {
      mbS.addBox(px, 4.76 + ctUpperH * 0.5, FRONT_Z + 0.14, 0.55, ctUpperH, 0.28, colCanteraDark, { groundY: SW_Y });
    }
    mbS.addCorniceProfile(-10.6, 4.76, FRONT_Z + 0.16, 21.2, 0.38, null, colCanteraDark, { groundY: SW_Y });
    mbS.addCorniceProfile(-10.6, 8.65, FRONT_Z + 0.14, 21.2, 0.34, null, colCanteraDark, { groundY: SW_Y });
    mbS.addCorniceProfile(-10.6, 12.55, FRONT_Z + 0.14, 21.2, 0.34, null, colCanteraDark, { groundY: SW_Y });
    mbS.addCorniceProfile(-10.6, 16.15, FRONT_Z + 0.22, 21.2, 0.52, null, colCantera, { groundY: SW_Y });

    // West Wing (X ∈ [-23.5, -10.5], Z ∈ [2.5, 27.5], H = 13.6m)
    mbS.addBox(-17.0, SW_Y + 6.72, 15.0, 13.0, 13.44, 25.0, colOchre, { groundY: SW_Y });
    mbS.addBox(-17.0, SW_Y + 2.15, 15.0, 13.06, 4.30, 25.06, colCanteraDark, { groundY: SW_Y });
    mbS.addCorniceProfile(-23.6, 4.50, FRONT_Z + 0.16, 13.1, 0.36, null, colCantera, { groundY: SW_Y });
    mbS.addCorniceProfile(-23.6, 9.10, FRONT_Z + 0.14, 13.1, 0.30, null, colCantera, { groundY: SW_Y });
    mbS.addCorniceProfile(-23.6, 13.40, FRONT_Z + 0.20, 13.1, 0.46, null, colCantera, { groundY: SW_Y });

    // East Wing (X ∈ [+10.5, +23.5], Z ∈ [2.5, 27.5], H = 10.8m)
    mbS.addBox(17.0, SW_Y + 5.32, 15.0, 13.0, 10.64, 25.0, colTerracotta, { groundY: SW_Y });
    mbS.addBox(17.0, SW_Y + 2.15, 15.0, 13.06, 4.30, 25.06, colCanteraDark, { groundY: SW_Y });
    mbS.addCorniceProfile(10.5, 4.50, FRONT_Z + 0.16, 13.1, 0.36, null, colCantera, { groundY: SW_Y });
    mbS.addCorniceProfile(10.5, 7.65, FRONT_Z + 0.14, 13.1, 0.30, null, colCantera, { groundY: SW_Y });
    mbS.addCorniceProfile(10.5, 10.60, FRONT_Z + 0.20, 13.1, 0.46, null, colCantera, { groundY: SW_Y });

    // Ground-floor arched storefront arcades along +Z flanks (strictly clear of X ∈ [-2.5, +2.5]!)
    pools.stone.get(1500).addArcadeRow(-22.8, SW_Y, FRONT_Z + 0.35, 3, 3.8, 3.9, 0.65, 0.62, colCantera, { groundY: SW_Y, segs: 12 });
    pools.stone.get(1500).addArcadeRow(11.3, SW_Y, FRONT_Z + 0.35, 3, 3.8, 3.9, 0.65, 0.62, colCantera, { groundY: SW_Y, segs: 12 });
    // Storefront glass backing inside flanking arcades
    for (const ax of [-20.9, -17.1, -13.3, 13.2, 17.0, 20.8]) {
      pools.glass.get(64).addBox(ax, SW_Y + 1.85, FRONT_Z + 0.04, 2.7, 3.4, 0.06, colGlassWarm, { groundY: SW_Y });
      pools.iron.get(64).addBox(ax, SW_Y + 1.85, FRONT_Z + 0.07, 0.05, 3.4, 0.06, colBasalt, { groundY: SW_Y });
      pools.iron.get(64).addBox(ax, SW_Y + 2.4, FRONT_Z + 0.07, 2.7, 0.05, 0.06, colBasalt, { groundY: SW_Y });
    }
    // Flanking ground windows on Center Tower left/right of entrance_main
    for (const wx of [-7.6, -4.8, 4.8, 7.6]) {
      addWindowBay(pools, wx, SW_Y + 1.0, FRONT_Z + 0.03, 1.85, 2.65, "+Z", {
        colFrame: colCanteraDark,
        colSill: colCantera,
        colGlass: colGlassWarm,
        colIron: colBasalt,
        archTop: true,
        groundY: SW_Y,
      });
    }

    // Upper-floor windows & wrought-iron balconies on +Z front facade
    // Center Tower: 3 upper floors (Y = 5.4, 9.2, 13.0)
    for (const [wy, hasBal] of [[5.4, true], [9.2, true], [13.0, false]]) {
      for (const wx of [-8.0, -4.8, -1.6, 1.6, 4.8, 8.0]) {
        addWindowBay(pools, wx, wy, FRONT_Z + 0.03, 1.65, 2.45, "+Z", {
          colFrame: colCanteraDark,
          colSill: colCantera,
          colGlass: colGlassWarm,
          colIron: colBasalt,
          colShutter: colTerracotta,
          balcony: hasBal,
          archTop: wy > 12,
          groundY: SW_Y,
        });
      }
    }
    // West Wing upper floors (Y = 5.3, 9.8)
    for (const [wy, hasBal] of [[5.3, true], [9.8, false]]) {
      for (const wx of [-21.0, -17.0, -13.0]) {
        addWindowBay(pools, wx, wy, FRONT_Z + 0.03, 1.75, 2.45, "+Z", {
          colFrame: colCantera,
          colSill: colCanteraDark,
          colGlass: colGlassWarm,
          colIron: colBasalt,
          balcony: hasBal,
          groundY: SW_Y,
        });
      }
    }
    // East Wing upper floor (Y = 5.3, 8.0)
    for (const wy of [5.3, 8.0]) {
      for (const wx of [13.2, 17.0, 20.8]) {
        addWindowBay(pools, wx, wy, FRONT_Z + 0.03, 1.65, 1.95, "+Z", {
          colFrame: colCantera,
          colSill: colCanteraDark,
          colGlass: colGlassWarm,
          colIron: colBasalt,
          balcony: wy < 6.0,
          groundY: SW_Y,
        });
      }
    }

    // Courtyard (-Z) rear facade windows for South block (at Z = 2.5)
    for (const wx of [-19.5, -14.5, -7.5, -2.5, 2.5, 7.5, 14.5, 19.5]) {
      const maxFloors = Math.abs(wx) < 10 ? 3 : (wx < 0 ? 2 : 1);
      for (let f = 0; f < maxFloors; f++) {
        addWindowBay(pools, wx, 5.2 + f * 3.6, 2.47, 1.65, 2.25, "-Z", {
          colFrame: colCantera,
          colSill: colCanteraDark,
          colGlass: colGlassWarm,
          colIron: colBasalt,
          balcony: f === 0,
          groundY: SW_Y,
        });
      }
    }

    // Side facades (-X at -23.5, +X at +23.5) windows
    for (const wz of [6.5, 11.5, 16.5, 21.5]) {
      for (const wy of [5.3, 9.6]) {
        addWindowBay(pools, -23.53, wy, wz, 1.65, 2.25, "-X", {
          colFrame: colCantera,
          colSill: colCanteraDark,
          colGlass: colGlassWarm,
          colIron: colBasalt,
          balcony: wy < 6.5,
          groundY: SW_Y,
        });
      }
      if (Math.abs(wz - 12.8) > 3.2) {
        addWindowBay(pools, 23.53, 5.3, wz, 1.65, 2.25, "+X", {
          colFrame: colCantera,
          colSill: colCanteraDark,
          colGlass: colGlassWarm,
          colIron: colBasalt,
          balcony: true,
          groundY: SW_Y,
        });
      }
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 6. entrance_main (True Hollow Walkable Portal on +Z Facade, Calle Aurelio Aceves)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbS = grp.addPrimitive(matMasonry, "entrance_main_cantera_portal");
    const mbI = grp.addPrimitive(matIron, "entrance_main_bronze_trim");
    const mbW = grp.addPrimitive(matWood, "entrance_main_parota_soffit");
    const mbG = grp.addPrimitive(matGlass, "entrance_main_lobby_glazing");
    const mbL = grp.addPrimitive(matWarmOled, "entrance_main_amber_oled");

    const zFront = FRONT_Z; // 27.5
    const zBack = FRONT_Z - ENT_DEPTH; // 20.5
    const zMid = (zFront + zBack) * 0.5; // 24.0
    const hw = ENT_W * 0.5; // 2.0

    // Walkable travertine vestibule floor at Y = SW_Y (0.16)
    mbS.addBox(0, SW_Y + 0.008, zMid, ENT_W, 0.016, ENT_DEPTH, colCreamPlaster, { groundY: SW_Y });
    // Bronze threshold strip at front edge
    mbI.addBox(0, SW_Y + 0.018, zFront - 0.08, ENT_W - 0.08, 0.02, 0.18, colBasalt, { groundY: SW_Y });

    // Sculpted side interior vestibule walls (lining X = ±2.0, hollow interior!)
    mbS.addBox(-hw - 0.08, SW_Y + ENT_H * 0.5, zMid, 0.16, ENT_H, ENT_DEPTH, colCantera, { groundY: SW_Y });
    mbS.addBox(hw + 0.08, SW_Y + ENT_H * 0.5, zMid, 0.16, ENT_H, ENT_DEPTH, colCantera, { groundY: SW_Y });
    // Dark granite wainscot inside vestibule
    mbI.addBox(-hw + 0.03, SW_Y + 0.55, zMid, 0.06, 1.1, ENT_DEPTH - 0.4, colBasalt, { groundY: SW_Y });
    mbI.addBox(hw - 0.03, SW_Y + 0.55, zMid, 0.06, 1.1, ENT_DEPTH - 0.4, colBasalt, { groundY: SW_Y });

    // Warm coffered parota wood ceiling inside vestibule at Y = SW_Y + ENT_H (4.76)
    mbW.addBox(0, SW_Y + ENT_H - 0.05, zMid, ENT_W + 0.04, 0.10, ENT_DEPTH, colParota, { groundY: SW_Y });
    for (let z = zBack + 1.2; z < zFront; z += 1.8) {
      mbW.addBox(0, SW_Y + ENT_H - 0.16, z, ENT_W - 0.1, 0.14, 0.16, shadeColor(colParota, 0.80), { groundY: SW_Y });
      // Warm amber OLED recessed downlight inside each coffer bay
      mbL.addBox(0, SW_Y + ENT_H - 0.10, z - 0.7, 0.85, 0.03, 0.18, colAmber, { groundY: SW_Y });
    }

    // Rear lobby glazed bronze double-door partition at zBack (20.5)
    mbG.addBox(0, SW_Y + ENT_H * 0.48, zBack + 0.08, ENT_W - 0.1, ENT_H - 0.18, 0.06, colGlassWarm, { groundY: SW_Y });
    for (const dx of [-1.85, -0.95, 0, 0.95, 1.85]) {
      mbI.addBox(dx, SW_Y + ENT_H * 0.48, zBack + 0.12, 0.08, ENT_H - 0.12, 0.10, colBasalt, { groundY: SW_Y });
    }
    mbI.addBox(0, SW_Y + 2.8, zBack + 0.12, ENT_W - 0.1, 0.10, 0.10, colBasalt, { groundY: SW_Y });

    // Exterior grand fluted cantera jamb pilasters framing opening (X = ±2.32, strictly outside X ∈ [-2.0, +2.0]!)
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * 2.34, SW_Y + 0.42, zFront + 0.24, 0.68, 0.84, 0.56, colCanteraDark, { groundY: SW_Y });
      mbS.addCylinder(sx * 2.34, SW_Y + 0.84, zFront + 0.26, 0.25, 0.23, ENT_H - 1.15, 16, colCantera, {
        flutes: 8,
        groundY: SW_Y,
      });
      mbS.addBox(sx * 2.34, SW_Y + ENT_H - 0.20, zFront + 0.24, 0.72, 0.40, 0.58, colCanteraDark, { groundY: SW_Y });
      // Interior warm bronze wall sconces inside vestibule
      mbI.addBox(sx * (hw - 0.06), SW_Y + 2.35, zFront - 1.4, 0.10, 0.26, 0.16, colBasalt, { groundY: SW_Y });
      mbL.addBox(sx * (hw - 0.11), SW_Y + 2.35, zFront - 1.4, 0.06, 0.20, 0.12, colAmber, { groundY: SW_Y });
    }

    // Upper transom arch lintel + projecting marquee canopy ABOVE Y = SW_Y + ENT_H (4.76)
    mbS.addBox(0, SW_Y + ENT_H + 0.32, zFront + 0.26, ENT_W + 1.45, 0.62, 0.58, colCanteraDark, { groundY: SW_Y });
    mbS.addBox(0, SW_Y + ENT_H + 0.32, zFront + 0.56, 0.58, 0.72, 0.16, colCantera, { groundY: SW_Y }); // keystone
    // Projecting bronze & parota marquee canopy over Calle Aurelio Aceves sidewalk
    mbI.addBox(0, SW_Y + ENT_H + 0.08, zFront + 1.35, ENT_W + 1.6, 0.22, 2.35, colBasalt, { groundY: SW_Y });
    mbW.addBox(0, SW_Y + ENT_H - 0.02, zFront + 1.30, ENT_W + 1.3, 0.08, 2.15, colParota, { groundY: SW_Y });
    // Warm amber OLED strip under canopy edge
    mbL.addBox(0, SW_Y + ENT_H - 0.05, zFront + 2.12, ENT_W + 0.9, 0.04, 0.18, colAmber, { groundY: SW_Y });
    // Brass address plaque on marquee fascia
    mbL.addBox(0, SW_Y + ENT_H + 0.10, zFront + 2.54, 1.45, 0.14, 0.04, colAmber, { groundY: SW_Y });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped (Z ∈ [-31.5, -3.5], stepped 2-to-5 story authentic block)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const pools = {
      stone: createPrimPool(grp, matMasonry, "north_masonry_facade"),
      glass: createPrimPool(grp, matGlass, "north_window_glass"),
      iron: createPrimPool(grp, matIron, "north_wrought_iron"),
      wood: createPrimPool(grp, matWood, "north_wood_trim"),
    };
    const mbS = pools.stone.get(2048);

    // 3 stepped wings facing both courtyard plaza (+Z at -3.5) and north street (-Z at -31.5):
    //   West Wing:   X ∈ [-23.5, -7.5], top = 8.6m (2 stories)
    //   Center Wing: X ∈ [-7.5, +9.5],  top = 13.8m (4 stories)
    //   East Corner Tower: X ∈ [+9.5, +23.5], top = 16.6m (5 stories)
    mbS.addBox(-15.5, SW_Y + 4.22, -17.5, 16.0, 8.44, 28.0, colWarmBrick, { groundY: SW_Y });
    mbS.addBox(-15.5, SW_Y + 2.0, -17.5, 16.06, 4.0, 28.06, colCanteraDark, { groundY: SW_Y });
    mbS.addCorniceProfile(-23.6, 4.30, -3.34, 16.1, 0.34, null, colCantera, { groundY: SW_Y });
    mbS.addCorniceProfile(-23.6, 8.40, -3.30, 16.1, 0.44, null, colCantera, { groundY: SW_Y });

    mbS.addBox(1.0, SW_Y + 6.82, -17.5, 17.0, 13.64, 28.0, colCantera, { groundY: SW_Y });
    mbS.addBox(1.0, SW_Y + 2.0, -17.5, 17.06, 4.0, 28.06, colOchre, { groundY: SW_Y });
    mbS.addCorniceProfile(-7.6, 4.30, -3.34, 17.1, 0.36, null, colCanteraDark, { groundY: SW_Y });
    mbS.addCorniceProfile(-7.6, 9.0, -3.36, 17.1, 0.32, null, colCanteraDark, { groundY: SW_Y });
    mbS.addCorniceProfile(-7.6, 13.60, -3.30, 17.1, 0.48, null, colCantera, { groundY: SW_Y });

    mbS.addBox(16.5, SW_Y + 8.22, -17.5, 14.0, 16.44, 28.0, colCreamPlaster, { groundY: SW_Y });
    mbS.addBox(16.5, SW_Y + 2.0, -17.5, 14.06, 4.0, 28.06, colTerracotta, { groundY: SW_Y });
    mbS.addCorniceProfile(9.5, 4.30, -3.34, 14.1, 0.36, null, colCantera, { groundY: SW_Y });
    mbS.addCorniceProfile(9.5, 8.5, -3.36, 14.1, 0.32, null, colCantera, { groundY: SW_Y });
    mbS.addCorniceProfile(9.5, 12.6, -3.36, 14.1, 0.32, null, colCantera, { groundY: SW_Y });
    mbS.addCorniceProfile(9.5, 16.40, -3.30, 14.1, 0.50, null, colCantera, { groundY: SW_Y });

    // Courtyard ground arcade along +Z face of North block (Z = -3.15)
    pools.stone.get(1500).addArcadeRow(-6.5, SW_Y, -3.15, 4, 3.7, 3.8, 0.60, 0.58, colCantera, { groundY: SW_Y, segs: 10 });

    // Windows facing courtyard plaza (+Z at -3.5)
    for (const wx of [-20.0, -15.5, -11.0]) {
      addWindowBay(pools, wx, 5.1, -3.47, 1.65, 2.25, "+Z", {
        colFrame: colCantera, colSill: colCanteraDark, colGlass: colGlassWarm, colIron: colBasalt, balcony: true, groundY: SW_Y,
      });
    }
    for (const wy of [5.2, 9.7]) {
      for (const wx of [-4.5, 1.0, 6.5]) {
        addWindowBay(pools, wx, wy, -3.47, 1.65, 2.35, "+Z", {
          colFrame: colCanteraDark, colSill: colCantera, colGlass: colGlassWarm, colIron: colBasalt, colShutter: colOchre, balcony: wy < 6, groundY: SW_Y,
        });
      }
    }
    for (const wy of [5.2, 9.2, 13.2]) {
      for (const wx of [12.5, 16.5, 20.5]) {
        addWindowBay(pools, wx, wy, -3.47, 1.65, 2.30, "+Z", {
          colFrame: colCanteraDark, colSill: colCantera, colGlass: colGlassWarm, colIron: colBasalt, balcony: wy < 10, groundY: SW_Y,
        });
      }
    }

    // North street (-Z at -31.5) windows & balconies
    for (const wx of [-20.0, -16.0]) {
      addWindowBay(pools, wx, 5.1, -31.53, 1.65, 2.25, "-Z", {
        colFrame: colCantera, colSill: colCanteraDark, colGlass: colGlassWarm, colIron: colBasalt, balcony: true, groundY: SW_Y,
      });
    }
    for (const wy of [5.2, 9.7]) {
      for (const wx of [-4.5, 1.0, 6.5]) {
        addWindowBay(pools, wx, wy, -31.53, 1.65, 2.35, "-Z", {
          colFrame: colCanteraDark, colSill: colCantera, colGlass: colGlassWarm, colIron: colBasalt, balcony: wy < 6, groundY: SW_Y,
        });
      }
    }
    for (const wy of [5.2, 9.2, 13.2]) {
      for (const wx of [12.5, 16.5, 20.5]) {
        addWindowBay(pools, wx, wy, -31.53, 1.65, 2.30, "-Z", {
          colFrame: colCanteraDark, colSill: colCantera, colGlass: colGlassWarm, colIron: colBasalt, balcony: wy < 10, groundY: SW_Y,
        });
      }
    }

    // East (+X at 23.5) and West (-X at -23.5) side windows
    for (const wz of [-26.5, -20.5, -14.5, -8.5]) {
      if (Math.abs(wz - (-15.75)) > 3.2) {
        addWindowBay(pools, -23.53, 5.1, wz, 1.65, 2.20, "-X", {
          colFrame: colCantera, colSill: colCanteraDark, colGlass: colGlassWarm, colIron: colBasalt, groundY: SW_Y,
        });
      }
      for (const wy of [5.2, 9.2, 13.2]) {
        addWindowBay(pools, 23.53, wy, wz, 1.65, 2.25, "+X", {
          colFrame: colCanteraDark, colSill: colCantera, colGlass: colGlassWarm, colIron: colBasalt, balcony: wy < 6, groundY: SW_Y,
        });
      }
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolM = createPrimPool(grp, matMasonry, "azotea_parapets_decks");
    const poolI = createPrimPool(grp, matIron, "azotea_hvac_solar_frames");
    const poolG = createPrimPool(grp, matGlass, "azotea_skylight_glass");

    const addRoofDeck = (cx, cz, sx, sz, ry, colDeck, parapetH = 0.85) => {
      const mbM = poolM.get(512);
      // Elastomeric/terracotta roof membrane slab
      mbM.addBox(cx, ry + 0.08, cz, sx - 0.35, 0.16, sz - 0.35, colDeck, { groundY: ry });
      // Perimeter masonry parapets + coping caps
      const pw = 0.34;
      mbM.addBox(cx, ry + parapetH * 0.5, cz + sz * 0.5 - pw * 0.5, sx, parapetH, pw, colCantera, { groundY: ry });
      mbM.addBox(cx, ry + parapetH * 0.5, cz - sz * 0.5 + pw * 0.5, sx, parapetH, pw, colCantera, { groundY: ry });
      mbM.addBox(cx + sx * 0.5 - pw * 0.5, ry + parapetH * 0.5, cz, pw, parapetH, sz, colCantera, { groundY: ry });
      mbM.addBox(cx - sx * 0.5 + pw * 0.5, ry + parapetH * 0.5, cz, pw, parapetH, sz, colCantera, { groundY: ry });
      // Coping lip
      mbM.addBox(cx, ry + parapetH + 0.05, cz + sz * 0.5 - pw * 0.5, sx + 0.16, 0.10, pw + 0.12, colTerracotta, { groundY: ry });
      mbM.addBox(cx, ry + parapetH + 0.05, cz - sz * 0.5 + pw * 0.5, sx + 0.16, 0.10, pw + 0.12, colTerracotta, { groundY: ry });
      mbM.addBox(cx + sx * 0.5 - pw * 0.5, ry + parapetH + 0.05, cz, pw + 0.12, 0.10, sz + 0.16, colTerracotta, { groundY: ry });
      mbM.addBox(cx - sx * 0.5 + pw * 0.5, ry + parapetH + 0.05, cz, pw + 0.12, 0.10, sz + 0.16, colTerracotta, { groundY: ry });
    };

    // South block stepped rooftops
    addRoofDeck(-17.0, 15.0, 13.0, 25.0, 13.60, colWhiteRoof, 0.80);
    addRoofDeck(0.0, 15.0, 21.0, 25.0, 16.40, colTerraRoof, 0.88);
    addRoofDeck(17.0, 15.0, 13.0, 25.0, 10.80, colWhiteRoof, 0.78);

    // North block stepped rooftops
    addRoofDeck(-15.5, -17.5, 16.0, 28.0, 8.60, colTerraRoof, 0.76);
    addRoofDeck(1.0, -17.5, 17.0, 28.0, 13.80, colWhiteRoof, 0.82);
    addRoofDeck(16.5, -17.5, 14.0, 28.0, 16.60, colWhiteRoof, 0.85);

    // Pitched clay-tile accent gable roofs over key corner towers
    poolM.get(2500).addPitchedTileRoof(0.0, 16.52, 23.2, 8.6, 1.15, 6.2, colTerraRoof, { groundY: 16.4, ribStep: 0.78 });
    poolM.get(2500).addPitchedTileRoof(16.5, 16.72, -26.8, 7.2, 1.05, 5.8, colTerraRoof, { groundY: 16.6, ribStep: 0.78 });

    // Skylights
    addSkylight(poolI, poolG, 0.0, 16.56, 12.2, 4.6, 5.8, 0.76);
    addSkylight(poolI, poolG, 1.0, 13.96, -15.5, 4.2, 5.2, 0.72);
    addSkylight(poolI, poolG, -15.5, 8.76, -18.5, 3.8, 4.6, 0.65);

    // Rooftop solar water heaters
    const heaters = [
      [-17.2, 13.76, 10.5, 0], [-17.2, 13.76, 15.0, 0],
      [17.0, 10.96, 12.0, 0], [17.0, 10.96, 17.5, 0],
      [-15.5, 8.76, -11.5, 0], [-15.5, 8.76, -24.5, 0],
      [1.0, 13.96, -25.0, 0], [16.5, 16.76, -12.5, 0],
    ];
    for (const [hx, hy, hz, yaw] of heaters) {
      addSolarHeater(poolM, poolI, hx, hy, hz, yaw);
    }

    // Screened HVAC units
    addHvacUnit(poolM, poolI, -6.5, 16.56, 9.0, 2.8, 1.15, 2.1);
    addHvacUnit(poolM, poolI, 6.5, 16.56, 9.0, 2.8, 1.15, 2.1);
    addHvacUnit(poolM, poolI, -17.0, 13.76, 21.0, 2.4, 1.25, 1.9);
    addHvacUnit(poolM, poolI, 17.0, 10.96, 7.2, 2.5, 1.2, 1.9);
    addHvacUnit(poolM, poolI, 1.0, 13.96, -7.8, 2.6, 1.2, 2.0);
    addHvacUnit(poolM, poolI, 16.5, 16.76, -19.2, 2.4, 1.15, 1.8);

    // Classic Guadalajara tinacos (lathed water tanks on masonry plinths)
    const tinacos = [
      [-15.5, 13.76, 6.2], [15.5, 10.96, 21.5],
      [-19.5, 8.76, -7.2], [4.8, 13.96, -26.2], [13.5, 16.76, -7.5],
    ];
    for (const [tx, ty, tz] of tinacos) {
      poolM.get(128).addBox(tx, ty + 0.25, tz, 1.25, 0.50, 1.25, colCanteraDark, { groundY: ty });
      poolI.get(256).addLathe(
        tx,
        ty + 0.50,
        tz,
        [[0.48, 0], [0.52, 0.35], [0.49, 0.65], [0.52, 0.90], [0.22, 1.16], [0.0, 1.22]],
        14,
        colBasalt,
        { groundY: ty }
      );
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolI = createPrimPool(grp, matIron, "street_iron_furniture");
    const poolW = createPrimPool(grp, matWood, "street_wood_benches");
    const poolL = createPrimPool(grp, matWarmOled, "street_amber_lamps");
    const poolM = createPrimPool(grp, matMasonry, "street_sign_plaques");

    // Streetlamp standards along all 4 sidewalks (pointing toward road)
    const lamps = [
      // South +Z Calle Aurelio Aceves
      [-18.0, 32.4, Math.PI * 0.5], [-10.0, 32.4, Math.PI * 0.5],
      [10.0, 32.4, Math.PI * 0.5], [18.0, 32.4, Math.PI * 0.5],
      // North -Z
      [-18.0, -36.4, -Math.PI * 0.5], [0.5, -36.4, -Math.PI * 0.5], [14.0, -36.4, -Math.PI * 0.5],
      // West -X
      [-27.4, 15.0, Math.PI], [-27.4, -1.0, Math.PI], [-27.4, -22.5, Math.PI],
      // East +X
      [27.4, 18.0, 0], [27.4, -4.5, 0], [27.4, -21.0, 0],
    ];
    for (const [lx, lz, ang] of lamps) {
      addStreetlamp(poolI, poolL, lx, SW_Y, lz, ang);
    }

    // Cast-iron bollards near corner ramps & flanking entrance_main
    const bollards = [
      [-2.8, 32.5], [2.8, 32.5], [-4.2, 32.5], [4.2, 32.5],
      [-25.4, 32.5], [-23.8, 32.5], [23.8, 32.5], [25.4, 32.5],
      [-27.5, 30.2], [27.5, 30.2], [-27.5, -34.2], [27.5, -34.2],
      [-25.2, -36.5], [25.2, -36.5],
    ];
    for (const [bx, bz] of bollards) {
      const mbI = poolI.get(128);
      mbI.addCylinder(bx, SW_Y, bz, 0.11, 0.085, 0.86, 10, colBasalt, { groundY: SW_Y });
      mbI.addSphere(bx, SW_Y + 0.90, bz, 0.095, 0.075, 0.095, 6, 8, colAmber, { groundY: SW_Y });
    }

    // Sidewalk & courtyard benches
    addBench(poolW, poolI, -11.2, SW_Y, 29.8, 0);
    addBench(poolW, poolI, 11.2, SW_Y, 29.8, 0);
    addBench(poolW, poolI, -6.2, SW_Y, -0.5, 0);
    addBench(poolW, poolI, 6.2, SW_Y, -0.5, 0);
    addBench(poolW, poolI, -25.0, SW_Y, 13.0, Math.PI * 0.5);
    addBench(poolW, poolI, 25.0, SW_Y, -16.5, -Math.PI * 0.5);

    // Street name signposts at SE & SW corners ("Calle Aurelio Aceves" / "Av. Morelos")
    const signs = [
      [25.6, 31.6], [-25.6, 31.6], [25.6, -35.6], [-25.6, -35.6],
    ];
    for (const [sx, sz] of signs) {
      const mbI = poolI.get(128);
      const mbM = poolM.get(128);
      mbI.addCylinder(sx, SW_Y, sz, 0.055, 0.045, 2.85, 8, colBasalt, { groundY: SW_Y });
      mbM.addBox(sx + 0.42, SW_Y + 2.66, sz, 0.86, 0.24, 0.05, colTerracotta, { groundY: SW_Y });
      mbM.addBox(sx, SW_Y + 2.40, sz + 0.42, 0.05, 0.24, 0.86, colCantera, { groundY: SW_Y });
    }

    // Warm pedestrian waste bins
    for (const [wx, wz] of [[-18.8, 30.8], [18.8, 30.8], [-5.5, 2.0], [5.5, 2.0]]) {
      const mbI = poolI.get(128);
      mbI.addCylinder(wx, SW_Y, wz, 0.22, 0.26, 0.82, 10, colBasalt, { groundY: SW_Y });
      mbI.addRing(wx, SW_Y + 0.82, wz, 0.18, 0.27, 0.08, 10, colTerracotta, { groundY: SW_Y });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Assemble exact requiredParts + entrance_main under single root node
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childPartNames = [...nonRootParts];
  if (!childPartNames.includes("entrance_main")) {
    childPartNames.push("entrance_main");
  }

  const orderedChildren = childPartNames.map((partName) => {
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

  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: 0,
      localZ: FRONT_Z,
      widthM: ENT_W,
      heightM: ENT_H,
      hollowDepthM: ENT_DEPTH,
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
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: STREET_FRONT_AZIMUTH_DEG,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childPartNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC109();
