#!/usr/bin/env node
/**
 * Wave-7 Interior Shard Builder: I46
 * Central Nueva Guadalajara Modulo 1 Andenes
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
const SHARD_ID = "I46";
const BUILDER_NAME = "build_I46.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Patria Oriente";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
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

function addBeveledBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  const mb = pool.get(36);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addSculptedBench(steelPool, woodPool, cx, y0, cz, yaw = 0, seats = 4) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  const seatW = 0.60;
  const gap = 0.08;
  const totalLen = seats * seatW + (seats - 1) * gap;
  const steelDark = shadeColor(hexToLinear("#4A4642"), 0.85);
  const steelMid = hexToLinear("#8A847C");
  const woodTone = hexToLinear("#D8914E");

  // Main horizontal spine beam
  const sp = xform(0, 0.34, 0);
  addBeveledBox(steelPool, sp[0], sp[1], sp[2], totalLen + 0.14, 0.08, 0.12, steelDark, { yaw });

  // Sculpted support legs with floor flanges
  const legPositions = seats >= 4 ? [-totalLen * 0.42, 0, totalLen * 0.42] : [-totalLen * 0.36, totalLen * 0.36];
  for (const lx of legPositions) {
    const foot = xform(lx, 0.02, 0);
    addBeveledBox(steelPool, foot[0], foot[1], foot[2], 0.14, 0.04, 0.56, steelDark, { yaw });
    const legF = xform(lx, 0.19, 0.16);
    const legB = xform(lx, 0.19, -0.16);
    addBeveledBox(steelPool, legF[0], legF[1], legF[2], 0.07, 0.30, 0.08, steelMid, { yaw });
    addBeveledBox(steelPool, legB[0], legB[1], legB[2], 0.07, 0.30, 0.08, steelMid, { yaw });
    const cross = xform(lx, 0.28, 0);
    addBeveledBox(steelPool, cross[0], cross[1], cross[2], 0.08, 0.05, 0.44, steelDark, { yaw });
  }

  // Individual contoured seat + backrest slats
  for (let i = 0; i < seats; i++) {
    const lx = -totalLen * 0.5 + seatW * 0.5 + i * (seatW + gap);
    for (let sl = 0; sl < 3; sl++) {
      const lz = -0.13 + sl * 0.13;
      const p = xform(lx, 0.43 + sl * 0.005, lz);
      addBeveledBox(woodPool, p[0], p[1], p[2], seatW - 0.03, 0.04, 0.105, shadeColor(woodTone, 0.92 + sl * 0.05), { yaw });
    }
    // Backrest spine posts
    for (const dx of [-0.18, 0.18]) {
      const bp = xform(lx + dx, 0.62, -0.21);
      addBeveledBox(steelPool, bp[0], bp[1], bp[2], 0.045, 0.40, 0.045, steelDark, { yaw });
    }
    // Backrest wooden slats
    for (let bs = 0; bs < 2; bs++) {
      const br = xform(lx, 0.64 + bs * 0.15, -0.185);
      addBeveledBox(woodPool, br[0], br[1], br[2], seatW - 0.03, 0.11, 0.04, shadeColor(woodTone, 0.95 + bs * 0.06), { yaw });
    }
    // Armrest dividers
    if (i < seats - 1) {
      const ax = lx + seatW * 0.5 + gap * 0.5;
      const armTop = xform(ax, 0.60, -0.02);
      const armFront = xform(ax, 0.50, 0.17);
      addBeveledBox(steelPool, armTop[0], armTop[1], armTop[2], 0.045, 0.035, 0.38, steelMid, { yaw });
      addBeveledBox(steelPool, armFront[0], armFront[1], armFront[2], 0.045, 0.20, 0.04, steelDark, { yaw });
    }
  }
}

function addStairFlight(steelPool, stonePool, railPool, xCenter, zStart, zEnd, yStart, yEnd, width, steps = 16) {
  const dz = (zEnd - zStart) / steps;
  const dy = (yEnd - yStart) / steps;
  const treadDepth = Math.abs(dz) * 1.06;
  const steelDark = hexToLinear("#4A4642");
  const stoneLight = hexToLinear("#D9D4CC");
  const nosingCol = hexToLinear("#FFB74D");
  const railCol = shadeColor(hexToLinear("#8A847C"), 1.08);

  // Treads + nosing edge strips
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const z = zStart + (i + 0.5) * dz;
    const y = yStart + (i + 1) * dy;
    addBeveledBox(stonePool, xCenter, y - 0.04, z, width, 0.08, treadDepth, shadeColor(stoneLight, 0.96 + (i % 2) * 0.04));
    const noseZ = z + (dz > 0 ? treadDepth * 0.44 : -treadDepth * 0.44);
    addBeveledBox(steelPool, xCenter, y - 0.015, noseZ, width - 0.04, 0.03, 0.045, nosingCol);
    // Riser bracket
    addBeveledBox(steelPool, xCenter - width * 0.38, y - dy * 0.55, z - dz * 0.25, 0.09, dy * 0.9, 0.08, steelDark);
    addBeveledBox(steelPool, xCenter + width * 0.38, y - dy * 0.55, z - dz * 0.25, 0.09, dy * 0.9, 0.08, steelDark);
    // Balusters every 2 steps
    if (i % 2 === 0 || i === steps - 1) {
      for (const side of [-1, 1]) {
        const bx = xCenter + side * (width * 0.48);
        addBeveledBox(railPool, bx, y + 0.52, z, 0.04, 1.04, 0.04, steelDark);
      }
    }
    if (i === 0) {
      // Starting newel anchor posts
      for (const side of [-1, 1]) {
        const bx = xCenter + side * (width * 0.48);
        addBeveledBox(railPool, bx, yStart + 0.56, zStart, 0.08, 1.12, 0.08, steelDark);
      }
    }
    if (t > 0 && t < 1 && i % 4 === 0) {
      // Mid stringer support strut
      const strutH = Math.max(0.2, y - 0.12);
      if (strutH < 3.6) {
        addBeveledBox(steelPool, xCenter, strutH * 0.5, z, 0.16, strutH, 0.16, shadeColor(steelDark, 0.92));
      }
    }
  }

  // Swept steel stringer tubes & continuous handrails along both sides
  const mbRail = railPool.get(256);
  const mbStr = steelPool.get(256);
  for (const side of [-1, 1]) {
    const rx = xCenter + side * (width * 0.48);
    const sx = xCenter + side * (width * 0.41);
    const railPts = [];
    const midRailPts = [];
    const strPts = [];
    for (let k = 0; k <= 8; k++) {
      const f = k / 8;
      const z = zStart + (zEnd - zStart) * f;
      const y = yStart + (yEnd - yStart) * f;
      railPts.push([rx, y + 1.04, z]);
      midRailPts.push([rx, y + 0.58, z]);
      strPts.push([sx, Math.max(0.095, y - 0.10), z]);
    }
    mbRail.addTube(railPts, 0.036, 8, railCol);
    mbRail.addTube(midRailPts, 0.018, 6, steelDark);
    mbStr.addTube(strPts, 0.095, 8, steelDark);
  }
}

function addGuardrailRun(railPool, glassPool, x0, z0, x1, z1, yBase, height = 1.06) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.25) return;
  const yaw = Math.atan2(dx, dz) - Math.PI * 0.5;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const steelDark = hexToLinear("#4A4642");
  const railBright = hexToLinear("#D9D4CC");
  const glassTint = hexToLinear("#8A847C", 0.34);

  // Kickplate + top rail + mid rail
  addBeveledBox(railPool, cx, yBase + 0.07, cz, len, 0.14, 0.07, steelDark, { yaw });
  const mb = railPool.get(96);
  mb.addTube([[x0, yBase + height, z0], [x1, yBase + height, z1]], 0.034, 8, railBright);
  mb.addTube([[x0, yBase + height * 0.56, z0], [x1, yBase + height * 0.56, z1]], 0.018, 6, steelDark);

  // Posts + tempered glazing panels
  const bays = Math.max(1, Math.round(len / 1.8));
  for (let i = 0; i <= bays; i++) {
    const t = i / bays;
    const px = x0 + dx * t;
    const pz = z0 + dz * t;
    addBeveledBox(railPool, px, yBase + height * 0.5, pz, 0.055, height, 0.055, steelDark, { yaw });
  }
  for (let i = 0; i < bays; i++) {
    const t = (i + 0.5) / bays;
    const px = x0 + dx * t;
    const pz = z0 + dz * t;
    const panelLen = Math.max(0.2, len / bays - 0.12);
    addBeveledBox(glassPool, px, yBase + height * 0.52, pz, panelLen, height - 0.24, 0.025, glassTint, { yaw });
  }
}

function addFlutedColumn(stonePool, steelPool, amberPool, cx, cz, yTop = 10.6) {
  const cLight = hexToLinear("#D9D4CC");
  const cMid = hexToLinear("#8A847C");
  const cDark = hexToLinear("#4A4642");
  const cGreen = hexToLinear("#2D6A4F");
  const cAmber = hexToLinear("#FFB74D");

  // Stepped octagonal/square plinth base grounded at Y=0
  addBeveledBox(stonePool, cx, 0.12, cz, 1.48, 0.24, 1.48, cDark);
  addBeveledBox(stonePool, cx, 0.42, cz, 1.24, 0.36, 1.24, cMid);
  addBeveledBox(steelPool, cx, 0.64, cz, 1.06, 0.08, 1.06, cGreen);

  // Fluted main concrete shaft
  const mb = stonePool.get(600);
  mb.addCylinder(cx, 0.68, cz, 0.48, 0.44, yTop - 1.48, 12, cLight, {
    flutes: 12,
    fluteDepth: 0.065,
    rings: 2,
    entasis: 0.025,
  });

  // Mid-height dark steel collar ring & warm amber sconce uplights
  const mbS = steelPool.get(160);
  mbS.addRing(cx, 4.2, cz, 0.42, 0.54, 0.18, 16, cDark);
  mbS.addRing(cx, yTop - 0.80, cz, 0.42, 0.62, 0.22, 16, cMid);

  // Capital abacus block
  addBeveledBox(stonePool, cx, yTop - 0.42, cz, 1.38, 0.32, 1.38, cLight);
  addBeveledBox(stonePool, cx, yTop - 0.14, cz, 1.56, 0.26, 1.56, cMid);

  // Four cardinal sconce uplight housings
  for (const [ox, oz] of [[0.52, 0], [-0.52, 0], [0, 0.52], [0, -0.52]]) {
    addBeveledBox(steelPool, cx + ox, 3.65, cz + oz, 0.18, 0.36, 0.18, cDark);
    addBeveledBox(amberPool, cx + ox * 1.12, 3.84, cz + oz * 1.12, 0.14, 0.06, 0.14, cAmber);
  }
}

function addGateCounter(stonePool, steelPool, greenPool, amberPool, cx, cz, gateNum) {
  const cLight = hexToLinear("#D9D4CC");
  const cDark = hexToLinear("#4A4642");
  const cGreen = hexToLinear("#2D6A4F");
  const cOrange = hexToLinear("#FF6B00");
  const cAmber = hexToLinear("#FFB74D");

  // Main curved-feel desk block + overhang counter
  addBeveledBox(stonePool, cx, 0.52, cz, 3.4, 1.04, 1.05, cLight);
  addBeveledBox(steelPool, cx, 0.08, cz + 0.06, 3.48, 0.16, 1.12, cDark);
  addBeveledBox(greenPool, cx, 0.52, cz + 0.535, 3.2, 0.72, 0.04, cGreen);
  addBeveledBox(steelPool, cx, 1.07, cz + 0.10, 3.64, 0.08, 1.28, cDark);

  // Orange gate badge strip
  addBeveledBox(amberPool, cx - 1.15 + (gateNum % 2) * 0.0, 0.72, cz + 0.56, 0.56, 0.18, 0.03, cOrange);

  // Two desktop monitors / check-in terminals
  for (const dx of [-0.85, 0.85]) {
    addBeveledBox(steelPool, cx + dx, 1.22, cz - 0.10, 0.12, 0.24, 0.12, cDark);
    addBeveledBox(steelPool, cx + dx, 1.44, cz - 0.04, 0.48, 0.32, 0.05, cDark);
    addBeveledBox(amberPool, cx + dx, 1.44, cz - 0.01, 0.42, 0.25, 0.02, shadeColor(cAmber, 0.88));
  }

  // Suspended departure board above counter
  for (const dx of [-1.25, 1.25]) {
    addBeveledBox(steelPool, cx + dx, 3.45, cz, 0.06, 1.9, 0.06, cDark);
  }
  addBeveledBox(steelPool, cx, 2.75, cz, 3.2, 0.72, 0.24, cDark);
  addBeveledBox(greenPool, cx, 3.04, cz + 0.13, 3.08, 0.16, 0.03, cGreen);
  addBeveledBox(amberPool, cx, 2.66, cz + 0.13, 2.94, 0.40, 0.03, shadeColor(cAmber, 0.92));
}

function addPlanterWithFicus(stonePool, woodPool, leafPool, cx, y0, cz, seed = 42) {
  const cMid = hexToLinear("#8A847C");
  const cDark = hexToLinear("#4A4642");
  const cSoil = shadeColor(hexToLinear("#4A4642"), 0.55);
  const cTrunk = hexToLinear("#6B4A31");
  const cLeaf = hexToLinear("#2D6A4F");

  // Sculpted concrete planter box
  addBeveledBox(stonePool, cx, y0 + 0.32, cz, 1.8, 0.64, 1.8, cMid);
  addBeveledBox(stonePool, cx, y0 + 0.66, cz, 1.96, 0.08, 1.96, cDark);
  addBeveledBox(stonePool, cx, y0 + 0.61, cz, 1.62, 0.04, 1.62, cSoil);

  const mbW = woodPool.get(320);
  mbW.addCylinder(cx, y0 + 0.62, cz, 0.13, 0.08, 1.35, 8, cTrunk, { rings: 2, groundY: y0 });
  const mbL = leafPool.get(1200);
  const offsets = [
    [0, 2.35, 0, 0.78, 0.56, 0.78],
    [0.42, 1.95, 0.32, 0.52, 0.42, 0.52],
    [-0.44, 2.02, 0.28, 0.50, 0.40, 0.48],
    [0.34, 2.04, -0.40, 0.48, 0.40, 0.52],
    [-0.36, 1.92, -0.36, 0.52, 0.44, 0.50],
  ];
  offsets.forEach(([ox, oy, oz, rx, ry, rz], i) => {
    const sh = 0.88 + 0.12 * Math.sin(seed + i * 2.1);
    mbL.addSphere(cx + ox, y0 + oy, cz + oz, rx, ry, rz, 6, 8, shadeColor(cLeaf, sh), { groundY: y0 });
  });
}

function addWayfindingTotem(steelPool, greenPool, amberPool, cx, y0, cz, yaw = 0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  const b = xf(0, 0.08, 0);
  addBeveledBox(steelPool, b[0], b[1], b[2], 1.12, 0.16, 0.46, hexToLinear("#4A4642"), { yaw });
  const body = xf(0, 1.48, 0);
  addBeveledBox(steelPool, body[0], body[1], body[2], 0.96, 2.64, 0.22, hexToLinear("#4A4642"), { yaw });
  const hdr = xf(0, 2.52, 0);
  addBeveledBox(greenPool, hdr[0], hdr[1], hdr[2], 0.98, 0.48, 0.24, hexToLinear("#2D6A4F"), { yaw });
  const stripe = xf(0, 2.18, 0);
  addBeveledBox(amberPool, stripe[0], stripe[1], stripe[2], 0.99, 0.12, 0.25, hexToLinear("#FF6B00"), { yaw });
  const mapF = xf(0, 1.42, 0.12);
  const mapB = xf(0, 1.42, -0.12);
  addBeveledBox(amberPool, mapF[0], mapF[1], mapF[2], 0.78, 1.12, 0.02, shadeColor(hexToLinear("#FFB74D"), 0.85), { yaw });
  addBeveledBox(amberPool, mapB[0], mapB[1], mapB[2], 0.78, 1.12, 0.02, shadeColor(hexToLinear("#FFB74D"), 0.85), { yaw });
}

function addBollard(steelPool, amberPool, cx, y0, cz) {
  const mbS = steelPool.get(160);
  mbS.addCylinder(cx, y0, cz, 0.12, 0.10, 0.88, 10, hexToLinear("#4A4642"), { groundY: y0 });
  mbS.addRing(cx, y0 + 0.72, cz, 0.095, 0.118, 0.08, 10, hexToLinear("#8A847C"), { groundY: y0 });
  const mbA = amberPool.get(80);
  mbA.addCylinder(cx, y0 + 0.80, cz, 0.098, 0.098, 0.055, 10, hexToLinear("#FF6B00"), { groundY: y0 });
}

function main() {
  const entry = loadQueueEntry(SHARD_ID);
  const scene = new GltfSceneBuilder(`${SHARD_ID}_Central_Nueva_Modulo_1`);

  // Materials — Warm Zero-Blue OLED palette ONLY
  const matConcreteLight = scene.addMaterial("Concrete_Limestone", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const matConcreteMid = scene.addMaterial("Concrete_Architectural", { roughnessFactor: 0.82, metallicFactor: 0.04 });
  const matSteelDark = scene.addMaterial("Steel_Charcoal", { roughnessFactor: 0.42, metallicFactor: 0.72 });
  const matGreenAccent = scene.addMaterial("Transit_Green_2D6A4F", { roughnessFactor: 0.48, metallicFactor: 0.18 });
  const matWoodWarm = scene.addMaterial("Warm_Timber_Slats", { roughnessFactor: 0.68, metallicFactor: 0.04 });
  const matGlassWarm = scene.addMaterial("LowIron_Warm_Glazing", {
    baseColorFactor: [0.92, 0.86, 0.76, 0.38],
    roughnessFactor: 0.12,
    metallicFactor: 0.15,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matAmberEmissive = scene.addMaterial("Warm_Amber_Cove_Emissive", {
    baseColorFactor: [1.0, 0.78, 0.40, 1.0],
    emissiveFactor: [0.95, 0.56, 0.14],
    roughnessFactor: 0.25,
    metallicFactor: 0.05,
  });
  const matOrangeAccent = scene.addMaterial("Terminal_Orange_FF6B00", {
    baseColorFactor: [1.0, 0.48, 0.08, 1.0],
    emissiveFactor: [0.55, 0.22, 0.02],
    roughnessFactor: 0.35,
    metallicFactor: 0.10,
  });
  const matFoliage = scene.addMaterial("Botanical_Ficus_Green", { roughnessFactor: 0.88, metallicFactor: 0.0 });

  // Palette helpers
  const cLight = hexToLinear("#D9D4CC");
  const cMid = hexToLinear("#8A847C");
  const cDark = hexToLinear("#4A4642");
  const cOrange = hexToLinear("#FF6B00");
  const cAmber = hexToLinear("#FFB74D");
  const cGreen = hexToLinear("#2D6A4F");

  // Shared geometry constants (44 x 14 x 38m exact envelope)
  const W = 44.0;
  const D = 38.0;
  const HW = W * 0.5; // 22.0
  const HD = D * 0.5; // 19.0
  const WALL_Z_SOUTH = 16.2; // main +Z facade
  const WALL_Z_NORTH = -15.8; // rear -Z andenes wall
  const WALL_X = 21.2; // east/west perimeter walls
  const MEZZ_Y = 5.4;
  const EAVE_Y = 10.6;
  const ROOF_PEAK_Y = 14.0;

  // Entrance main dimensions (hollow walkable portal at +Z)
  const ENT_W = 6.4;
  const ENT_H = 4.6;
  const ENT_DEPTH = 6.0;

  // Mesh groups matching exact requiredParts + entrance_main
  const gFloor = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
  const gWalls = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
  const gCols = scene.createMeshGroup("Structural_Columns_And_Arches");
  const gMezz = scene.createMeshGroup("Mezzanine_And_Stair_Core");
  const gRoof = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
  const gFix = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
  const gLight = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
  const gEnt = scene.createMeshGroup("entrance_main");

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0 (exact minY = 0.0000, rich terrazzo tile grid)
  // =========================================================================
  {
    const pLight = createPrimPool(gFloor, matConcreteLight, "floor_light");
    const pMid = createPrimPool(gFloor, matConcreteMid, "floor_mid");
    const pDark = createPrimPool(gFloor, matSteelDark, "floor_dark");
    const pGreen = createPrimPool(gFloor, matGreenAccent, "floor_green");
    const pAmber = createPrimPool(gFloor, matAmberEmissive, "floor_tactile");

    // Foundation / bottom slab plate resting strictly at Y=0.000
    addBeveledBox(pDark, 0, 0.02, 0, W, 0.04, D, shadeColor(cDark, 0.78));

    // Detailed interior terrazzo tile grid (X: -21.2..21.2, Z: -15.8..16.2)
    const nx = 22;
    const nz = 16;
    const tw = (WALL_X * 2) / nx;
    const td = (WALL_Z_SOUTH - WALL_Z_NORTH) / nz;
    for (let ix = 0; ix < nx; ix++) {
      const tx = -WALL_X + (ix + 0.5) * tw;
      for (let iz = 0; iz < nz; iz++) {
        const tz = WALL_Z_NORTH + (iz + 0.5) * td;
        const isCenterAxis = Math.abs(tx) < 3.6;
        const isCrossAxis = Math.abs(tz - 0.2) < 2.2;
        const checker = (ix + iz) % 2 === 0;
        let pool = pLight;
        let col = checker ? cLight : shadeColor(cLight, 0.93);
        if (isCenterAxis && Math.abs(tx) < 1.1) {
          pool = pGreen;
          col = shadeColor(cGreen, checker ? 1.02 : 0.94);
        } else if (isCenterAxis || isCrossAxis) {
          pool = pMid;
          col = shadeColor(cMid, checker ? 1.08 : 0.98);
        }
        addBeveledBox(pool, tx, 0.048, tz, tw - 0.04, 0.016, td - 0.04, col, { skipBottom: true });
      }
    }

    // Exterior South (+Z) 0.16m raised banqueta plaza apron flanking central flush walkway
    for (const side of [-1, 1]) {
      const apW = HW - ENT_W * 0.5 - 1.2;
      const apX = side * (ENT_W * 0.5 + 1.2 + apW * 0.5);
      addBeveledBox(pMid, apX, 0.08, (WALL_Z_SOUTH + HD) * 0.5, apW, 0.16, HD - WALL_Z_SOUTH, cMid);
      // Beveled front curb lip
      addBeveledBox(pLight, apX, 0.09, HD - 0.14, apW, 0.18, 0.28, shadeColor(cLight, 0.92));
      // Tactile warning pad at corner ramp
      addBeveledBox(pAmber, side * (ENT_W * 0.5 + 0.65), 0.06, HD - 0.65, 1.1, 0.03, 0.95, cAmber);
    }
    // Flush level accessible entry mat leading straight into entrance_main
    addBeveledBox(pDark, 0, 0.052, (WALL_Z_SOUTH + HD) * 0.5, ENT_W + 2.4, 0.025, HD - WALL_Z_SOUTH, cDark, { skipBottom: true });
    // Tactile amber guide lines from entrance_main down central nave to gates
    for (const tx of [-1.35, 1.35]) {
      for (let z = WALL_Z_NORTH + 1.5; z <= HD - 0.6; z += 1.6) {
        addBeveledBox(pAmber, tx, 0.06, z, 0.16, 0.018, 1.12, cAmber, { skipBottom: true });
      }
    }

    // Exterior North (-Z) boarding platform curb (andén edge)
    addBeveledBox(pMid, 0, 0.08, (WALL_Z_NORTH - HD) * 0.5, W, 0.16, -HD < WALL_Z_NORTH ? WALL_Z_NORTH - (-HD) : 3.2, cMid);
    for (let x = -HW + 1.0; x <= HW - 1.0; x += 2.0) {
      addBeveledBox(pAmber, x, 0.168, -HD + 0.32, 1.65, 0.022, 0.34, cAmber, { skipBottom: true });
    }
    // Outer bus-bay curb coping strip
    addBeveledBox(pDark, 0, 0.075, -HD + 0.09, W, 0.15, 0.18, cDark);
  }

  // =========================================================================
  // 2. Perimeter_Walls_With_Open_Portals (genuinely hollow open doorways)
  // =========================================================================
  {
    const pLight = createPrimPool(gWalls, matConcreteLight, "walls_light");
    const pMid = createPrimPool(gWalls, matConcreteMid, "walls_mid");
    const pDark = createPrimPool(gWalls, matSteelDark, "walls_steel");
    const pGreen = createPrimPool(gWalls, matGreenAccent, "walls_green");
    const pGlass = createPrimPool(gWalls, matGlassWarm, "walls_glass");

    const wallT = 0.52;

    // --- SOUTH (+Z) FACADE (SPLIT cleanly around entrance_main & side exits) ---
    // Upper continuous transom/frieze above entrance_main (Y = ENT_H .. EAVE_Y)
    addBeveledBox(pLight, 0, (ENT_H + EAVE_Y) * 0.5, WALL_Z_SOUTH, ENT_W, EAVE_Y - ENT_H, wallT, cLight);
    // Clerestory recessed glazing strips above entrance_main
    for (const gx of [-2.0, 0, 2.0]) {
      addBeveledBox(pGlass, gx, 7.6, WALL_Z_SOUTH, 1.7, 3.2, 0.08, cLight);
      addBeveledBox(pDark, gx, 7.6, WALL_Z_SOUTH + 0.12, 0.08, 3.2, 0.18, cDark);
    }

    // Left & right main wing walls on +Z with secondary open portals at X = ±14.8 (3.2m x 3.8m)
    for (const side of [-1, 1]) {
      // Inner bay between entrance_main edge (3.2) and flank portal inner edge (13.2)
      const inW = 10.0;
      const inX = side * (3.2 + inW * 0.5);
      // Solid dado + window mullions
      addBeveledBox(pMid, inX, 1.25, WALL_Z_SOUTH, inW, 2.5, wallT, cMid);
      addBeveledBox(pLight, inX, 5.1, WALL_Z_SOUTH, inW, 0.72, wallT + 0.14, cLight);
      addBeveledBox(pLight, inX, 9.7, WALL_Z_SOUTH, inW, 1.8, wallT, cLight);
      for (let b = 0; b < 4; b++) {
        const bx = side * (4.45 + b * 2.5);
        addBeveledBox(pGlass, bx, 3.62, WALL_Z_SOUTH, 2.1, 2.25, 0.06, cLight);
        addBeveledBox(pGlass, bx, 7.15, WALL_Z_SOUTH, 2.1, 3.35, 0.06, cLight);
        addBeveledBox(pDark, bx - 1.12, 5.7, WALL_Z_SOUTH, 0.16, 6.4, wallT + 0.08, cDark);
      }

      // Secondary flank portal transom at X = ±14.8 (opening width=3.2, height=3.8)
      const px = side * 14.8;
      addBeveledBox(pLight, px, (3.8 + EAVE_Y) * 0.5, WALL_Z_SOUTH, 3.2, EAVE_Y - 3.8, wallT, cLight);
      addBeveledBox(pGreen, px, 3.98, WALL_Z_SOUTH + 0.18, 3.6, 0.36, 0.34, cGreen);
      // Jambs
      addBeveledBox(pDark, px - 1.66, 1.9, WALL_Z_SOUTH, 0.22, 3.8, wallT + 0.12, cDark);
      addBeveledBox(pDark, px + 1.66, 1.9, WALL_Z_SOUTH, 0.22, 3.8, wallT + 0.12, cDark);

      // Outer corner bay (16.4 to 21.46)
      const outW = 5.06;
      const outX = side * (16.4 + outW * 0.5);
      addBeveledBox(pLight, outX, EAVE_Y * 0.5, WALL_Z_SOUTH, outW, EAVE_Y, wallT, cLight);
      addBeveledBox(pMid, outX, 1.15, WALL_Z_SOUTH + 0.08, outW, 2.3, wallT, cMid);
      addBeveledBox(pGlass, outX, 6.4, WALL_Z_SOUTH, 2.6, 3.4, 0.08, cLight);
    }

    // --- NORTH (-Z) ANDENES WALL (4 open boarding gate portals, 4.4m x 4.2m each) ---
    const gateCenters = [-15.0, -5.0, 5.0, 15.0];
    const gateW = 4.4;
    const gateH = 4.2;
    // Continuous upper frieze above gates (Y = 4.2 .. EAVE_Y)
    for (let i = 0; i < gateCenters.length; i++) {
      const gx = gateCenters[i];
      addBeveledBox(pLight, gx, (gateH + EAVE_Y) * 0.5, WALL_Z_NORTH, gateW, EAVE_Y - gateH, wallT, cLight);
      // Gate portal frame jambs + green transom + projecting bus canopy
      addBeveledBox(pDark, gx - gateW * 0.5 - 0.12, gateH * 0.5, WALL_Z_NORTH, 0.24, gateH, wallT + 0.14, cDark);
      addBeveledBox(pDark, gx + gateW * 0.5 + 0.12, gateH * 0.5, WALL_Z_NORTH, 0.24, gateH, wallT + 0.14, cDark);
      addBeveledBox(pGreen, gx, gateH + 0.22, WALL_Z_NORTH - 0.14, gateW + 0.5, 0.44, 0.42, cGreen);
      // Exterior boarding canopy toward -Z buses
      addBeveledBox(pDark, gx, gateH + 0.45, WALL_Z_NORTH - 1.55, gateW + 1.2, 0.22, 2.8, cDark);
      addBeveledBox(pGlass, gx, 7.6, WALL_Z_NORTH, gateW - 0.5, 2.8, 0.08, cLight);
    }
    // Solid masonry piers between gates
    const pierRanges = [
      [-WALL_X - 0.26, -17.2],
      [-12.8, -7.2],
      [-2.8, 2.8],
      [7.2, 12.8],
      [17.2, WALL_X + 0.26],
    ];
    for (const [x0, x1] of pierRanges) {
      const pw = x1 - x0;
      const px = (x0 + x1) * 0.5;
      addBeveledBox(pLight, px, EAVE_Y * 0.5, WALL_Z_NORTH, pw, EAVE_Y, wallT, cLight);
      addBeveledBox(pMid, px, 1.15, WALL_Z_NORTH + 0.06, pw, 2.3, wallT, cMid);
    }

    // --- EAST & WEST (±X) SIDE WALLS (open center portal 3.0m x 3.6m at Z=0) ---
    for (const side of [-1, 1]) {
      const wx = side * WALL_X;
      // Portal lintel at Z=0
      addBeveledBox(pLight, wx, (3.6 + EAVE_Y) * 0.5, 0.0, wallT, EAVE_Y - 3.6, 3.0, cLight);
      addBeveledBox(pGreen, wx + side * 0.16, 3.8, 0.0, 0.34, 0.36, 3.4, cGreen);
      addBeveledBox(pDark, wx, 1.8, -1.6, wallT + 0.12, 3.6, 0.22, cDark);
      addBeveledBox(pDark, wx, 1.8, 1.6, wallT + 0.12, 3.6, 0.22, cDark);

      // North & South wing bays along ±X
      for (const [z0, z1] of [[WALL_Z_NORTH, -1.5], [1.5, WALL_Z_SOUTH]]) {
        const len = z1 - z0;
        const zc = (z0 + z1) * 0.5;
        addBeveledBox(pMid, wx, 1.15, zc, wallT, 2.3, len, cMid);
        addBeveledBox(pLight, wx, 5.4, zc, wallT + 0.14, 0.62, len, cLight);
        addBeveledBox(pLight, wx, 9.75, zc, wallT, 1.7, len, cLight);
        const bays = 4;
        const bw = len / bays;
        for (let b = 0; b < bays; b++) {
          const bz = z0 + (b + 0.5) * bw;
          addBeveledBox(pGlass, wx, 3.65, bz, 0.07, 2.7, bw - 0.55, cLight);
          addBeveledBox(pGlass, wx, 7.3, bz, 0.07, 3.2, bw - 0.55, cLight);
          addBeveledBox(pDark, wx, 5.45, z0 + b * bw, wallT + 0.1, 6.5, 0.28, cDark);
        }
        addBeveledBox(pDark, wx, 5.45, z1, wallT + 0.1, 6.5, 0.28, cDark);
      }

      // Classical exterior cornice moldings running along ±X rooflines
      const mbC = pLight.get(320);
      mbC.addCorniceProfile(wx + side * 0.28, EAVE_Y - 0.35, 0.2, WALL_Z_SOUTH - WALL_Z_NORTH + 0.8, 0.44, null, cLight, {
        yaw: side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        height: 0.52,
      });
    }

    // Perimeter rooftop cornice wrap on +Z / -Z
    const mbCZ = pLight.get(400);
    mbCZ.addCorniceProfile(0, EAVE_Y - 0.35, 0.2, W - 1.2, 0.44, null, cLight, {
      wrapRect: [WALL_X * 2 + 0.6, WALL_Z_SOUTH - WALL_Z_NORTH + 0.6],
      height: 0.52,
    });
  }

  // =========================================================================
  // 3. entrance_main (TRUE OPEN walkable portal + hollow vestibule at +Z)
  // =========================================================================
  {
    const pLight = createPrimPool(gEnt, matConcreteLight, "ent_stone");
    const pDark = createPrimPool(gEnt, matSteelDark, "ent_steel");
    const pGreen = createPrimPool(gEnt, matGreenAccent, "ent_green");
    const pAmber = createPrimPool(gEnt, matAmberEmissive, "ent_amber");
    const pOrange = createPrimPool(gEnt, matOrangeAccent, "ent_orange");
    const pGlass = createPrimPool(gEnt, matGlassWarm, "ent_glass");

    // Sculpted flanking jamb piers (outside clear width ENT_W = 6.4m)
    for (const side of [-1, 1]) {
      const jx = side * (ENT_W * 0.5 + 0.55);
      addBeveledBox(pLight, jx, ENT_H * 0.5, WALL_Z_SOUTH + 0.35, 1.1, ENT_H, 1.25, cLight);
      addBeveledBox(pDark, side * (ENT_W * 0.5 + 0.08), ENT_H * 0.5, WALL_Z_SOUTH + 0.02, 0.16, ENT_H, 0.68, cDark);
      // Hollow vestibule side guide walls running inward ENT_DEPTH = 6.0m (from Z=16.2 to Z=10.2)
      addBeveledBox(pDark, side * (ENT_W * 0.5 + 0.14), 0.24, WALL_Z_SOUTH - ENT_DEPTH * 0.5, 0.28, 0.48, ENT_DEPTH, cDark);
      // Low open glass vestibule balustrade fins (keeps side sightlines clear)
      addBeveledBox(pGlass, side * (ENT_W * 0.5 + 0.12), 1.45, WALL_Z_SOUTH - ENT_DEPTH * 0.5, 0.05, 1.95, ENT_DEPTH - 0.8, cLight);
      addBeveledBox(pDark, side * (ENT_W * 0.5 + 0.12), 2.45, WALL_Z_SOUTH - ENT_DEPTH * 0.5, 0.12, 0.08, ENT_DEPTH, cDark);
    }

    // Overhead projecting marquee canopy (+Z exterior)
    const canopyZ = WALL_Z_SOUTH + 1.45;
    addBeveledBox(pDark, 0, ENT_H + 0.32, canopyZ, ENT_W + 3.2, 0.44, 2.9, cDark);
    addBeveledBox(pGreen, 0, ENT_H + 0.68, canopyZ + 1.38, ENT_W + 3.3, 0.46, 0.16, cGreen);
    addBeveledBox(pOrange, 0, ENT_H + 0.20, canopyZ + 1.42, ENT_W + 3.2, 0.14, 0.08, cOrange);
    // Warm amber downlight strips underneath marquee
    for (const lz of [WALL_Z_SOUTH + 0.7, WALL_Z_SOUTH + 1.6, WALL_Z_SOUTH + 2.4]) {
      addBeveledBox(pAmber, 0, ENT_H + 0.09, lz, ENT_W + 1.6, 0.05, 0.14, cAmber);
    }
    // Canopy tension rods anchored to upper facade
    const mbRod = pDark.get(160);
    for (const rx of [-3.6, -1.2, 1.2, 3.6]) {
      mbRod.addTube([[rx, ENT_H + 0.52, canopyZ + 1.1], [rx, ENT_H + 2.35, WALL_Z_SOUTH + 0.2]], 0.045, 8, cDark);
    }

    // Overhead sliding-door header box pinned wide open
    addBeveledBox(pDark, 0, ENT_H - 0.18, WALL_Z_SOUTH, ENT_W, 0.36, 0.56, cDark);
    // Bollards flanking the open walkway outside on the plaza apron
    for (const bx of [-4.2, -3.55, 3.55, 4.2]) {
      addBollard(pDark, pOrange, bx, 0.16, HD - 0.55);
    }
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches (fluted grid + vault arches)
  // =========================================================================
  {
    const pLight = createPrimPool(gCols, matConcreteLight, "cols_stone");
    const pDark = createPrimPool(gCols, matSteelDark, "cols_steel");
    const pAmber = createPrimPool(gCols, matAmberEmissive, "cols_sconce");

    const colXs = [-15.0, -5.0, 5.0, 15.0];
    const colZs = [-11.0, -3.0, 5.0, 13.0];

    for (const cx of colXs) {
      for (const cz of colZs) {
        addFlutedColumn(pLight, pDark, pAmber, cx, cz, EAVE_Y);
      }
    }

    // Longitudinal & transverse architectural arches connecting column grid at upper zone
    const archY = 7.4;
    const archH = 3.2;
    for (const cz of colZs) {
      // Across central nave (-5..+5) and flanking bays
      for (const [ax, aw] of [[-10, 10], [0, 10], [10, 10]]) {
        const mbA = pLight.get(600);
        mbA.addArch(ax, archY, cz, aw, archH, 0.62, 0.48, 16, shadeColor(cLight, 0.96), {
          spandrel: false,
          keystone: true,
        });
      }
    }
    for (const cx of colXs) {
      for (const [az, ad] of [[-7, 8], [1, 8], [9, 8]]) {
        const mbA = pLight.get(600);
        mbA.addArch(cx, archY, az, ad, archH, 0.62, 0.46, 14, shadeColor(cLight, 0.94), {
          yaw: Math.PI * 0.5,
          spandrel: false,
          keystone: true,
        });
      }
    }
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core (East & West galleries + South bridge + 2 stairs)
  // =========================================================================
  {
    const pLight = createPrimPool(gMezz, matConcreteLight, "mezz_stone");
    const pMid = createPrimPool(gMezz, matConcreteMid, "mezz_mid");
    const pDark = createPrimPool(gMezz, matSteelDark, "mezz_steel");
    const pGlass = createPrimPool(gMezz, matGlassWarm, "mezz_glass");

    // West & East mezzanine gallery decks (Y = 5.4m, depth Z: -10.5..+15.6)
    const deckLenZ = 26.1;
    const deckZc = 2.55;
    const deckW = 7.8;
    for (const side of [-1, 1]) {
      const dx = side * (WALL_X - 0.35 - deckW * 0.5); // centered at ±16.95, inner edge at ±13.05
      addBeveledBox(pMid, dx, MEZZ_Y - 0.22, deckZc, deckW, 0.44, deckLenZ, cMid);
      addBeveledBox(pLight, dx, MEZZ_Y - 0.01, deckZc, deckW - 0.08, 0.04, deckLenZ - 0.08, cLight);
      // Fascia lip molding facing central atrium
      const innerX = side * 13.05;
      addBeveledBox(pDark, innerX, MEZZ_Y - 0.24, deckZc, 0.16, 0.52, deckLenZ + 0.1, cDark);

      // Transverse floor beams beneath mezzanine
      for (let bz = -9.5; bz <= 14.5; bz += 4.0) {
        addBeveledBox(pDark, dx, MEZZ_Y - 0.56, bz, deckW, 0.28, 0.26, cDark);
      }

      // Guardrails along inner edge (leaving gap for stair landing at Z = -2.2..+0.6)
      addGuardrailRun(pDark, pGlass, innerX + side * 0.12, -10.4, innerX + side * 0.12, -2.2, MEZZ_Y);
      addGuardrailRun(pDark, pGlass, innerX + side * 0.12, 0.6, innerX + side * 0.12, 12.2, MEZZ_Y);
      // North end guardrail
      addGuardrailRun(pDark, pGlass, innerX, -10.4, side * (WALL_X - 0.4), -10.4, MEZZ_Y);

      // Grand open-riser staircase ascending from Y=0 (Z=+6.8) to Y=5.4 (Z=-0.8) along inner flank
      const stairX = side * 11.75;
      addStairFlight(pDark, pLight, pDark, stairX, 6.8, -0.8, 0.0, MEZZ_Y, 2.2, 18);
      // Stair top landing bridge into mezzanine
      addBeveledBox(pMid, side * 12.05, MEZZ_Y - 0.18, -0.8, 2.4, 0.36, 2.6, cMid);
      addGuardrailRun(pDark, pGlass, stairX - side * 1.12, -2.0, stairX - side * 1.12, 0.4, MEZZ_Y);
      addGuardrailRun(pDark, pGlass, stairX - side * 1.12, -2.0, side * 13.05, -2.0, MEZZ_Y);
    }

    // South overlook skybridge connecting West & East mezzanines above entrance_main (Z: 12.2..15.6)
    const brLen = 26.2;
    const brZc = 13.9;
    const brD = 3.4;
    addBeveledBox(pMid, 0, MEZZ_Y - 0.22, brZc, brLen, 0.44, brD, cMid);
    addBeveledBox(pLight, 0, MEZZ_Y - 0.01, brZc, brLen, 0.04, brD - 0.08, cLight);
    addBeveledBox(pDark, 0, MEZZ_Y - 0.24, 12.2, brLen, 0.52, 0.18, cDark);
    addGuardrailRun(pDark, pGlass, -13.05, 12.3, 13.05, 12.3, MEZZ_Y);
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs (folded ribs + central glazed lantern to Y=14)
  // =========================================================================
  {
    const pLight = createPrimPool(gRoof, matConcreteLight, "roof_light");
    const pMid = createPrimPool(gRoof, matConcreteMid, "roof_mid");
    const pDark = createPrimPool(gRoof, matSteelDark, "roof_steel");
    const pGlass = createPrimPool(gRoof, matGlassWarm, "roof_skylight");

    // Solid perimeter roof deck slabs flanking central skylight opening (X: -6..+6)
    const roofD = WALL_Z_SOUTH - WALL_Z_NORTH + 1.2;
    const roofZc = (WALL_Z_SOUTH + WALL_Z_NORTH) * 0.5;
    for (const side of [-1, 1]) {
      const slabW = (WALL_X - 6.0) + 0.6;
      const slabX = side * (6.0 + slabW * 0.5);
      addBeveledBox(pMid, slabX, EAVE_Y + 0.28, roofZc, slabW, 0.56, roofD, cMid);
      // Coffered ceiling underside ribs along Z
      for (let z = -14.0; z <= 14.0; z += 4.0) {
        addBeveledBox(pLight, slabX, EAVE_Y - 0.16, z, slabW - 0.4, 0.34, 0.44, cLight);
      }
      // Perimeter rooftop parapet coping
      addBeveledBox(pLight, side * (WALL_X + 0.15), EAVE_Y + 0.92, roofZc, 0.52, 0.78, roofD, cLight);
      // Rooftop low-profile screened HVAC units
      for (const hz of [-8.0, 4.0]) {
        addBeveledBox(pDark, side * 14.5, EAVE_Y + 1.05, hz, 3.6, 1.1, 2.8, cDark);
        addBeveledBox(pMid, side * 14.5, EAVE_Y + 1.62, hz, 3.2, 0.12, 2.4, cMid);
      }
    }
    // North & South end solid roof caps
    addBeveledBox(pMid, 0, EAVE_Y + 0.28, WALL_Z_NORTH - 0.1, 12.6, 0.56, 3.2, cMid);
    addBeveledBox(pMid, 0, EAVE_Y + 0.28, WALL_Z_SOUTH + 0.1, 12.6, 0.56, 3.2, cMid);
    addBeveledBox(pLight, 0, EAVE_Y + 0.92, WALL_Z_NORTH - 0.4, W, 0.78, 0.52, cLight);
    addBeveledBox(pLight, 0, EAVE_Y + 0.92, WALL_Z_SOUTH + 0.4, W, 0.78, 0.52, cLight);

    // Central pitched skylight lantern (X: -6.2..+6.2, Z: -13.0..+13.0, peaks at Y=14.0m)
    const skyLen = 26.0;
    const skyHalfW = 6.2;
    const ridgeY = ROOF_PEAK_Y - 0.18;
    const mbSky = pGlass.get(256);
    const mbFrame = pDark.get(800);

    // Skylight curb walls
    for (const side of [-1, 1]) {
      addBeveledBox(pDark, side * skyHalfW, EAVE_Y + 0.62, 0.2, 0.36, 0.72, skyLen, cDark);
      // Sloped warm-tinted glass sheets
      const eaveP0 = [side * skyHalfW, EAVE_Y + 0.96, 0.2 - skyLen * 0.5];
      const eaveP1 = [side * skyHalfW, EAVE_Y + 0.96, 0.2 + skyLen * 0.5];
      const ridgeP1 = [0, ridgeY, 0.2 + skyLen * 0.5];
      const ridgeP0 = [0, ridgeY, 0.2 - skyLen * 0.5];
      if (side > 0) {
        mbSky.addFlatQuad(eaveP0, eaveP1, ridgeP1, ridgeP0, cLight);
      } else {
        mbSky.addFlatQuad(ridgeP0, ridgeP1, eaveP1, eaveP0, cLight);
      }
    }
    // Skylight structural steel trusses & diagonal rafters
    const nTruss = 11;
    for (let i = 0; i <= nTruss; i++) {
      const tz = 0.2 - skyLen * 0.5 + (skyLen * i) / nTruss;
      mbFrame.addTube([[-skyHalfW, EAVE_Y + 0.96, tz], [0, ridgeY, tz], [skyHalfW, EAVE_Y + 0.96, tz]], 0.11, 8, cDark);
      mbFrame.addTube([[-skyHalfW, EAVE_Y + 0.55, tz], [skyHalfW, EAVE_Y + 0.55, tz]], 0.065, 6, cDark);
      mbFrame.addTube([[0, EAVE_Y + 0.55, tz], [0, ridgeY, tz]], 0.055, 6, cDark);
    }
    // Longitudinal ridge beam (peaks at Y = 14.0m)
    addBeveledBox(pDark, 0, ROOF_PEAK_Y - 0.14, 0.2, 0.34, 0.28, skyLen + 0.3, cDark);
    for (const side of [-1, 1]) {
      for (const f of [0.33, 0.66]) {
        const px = side * skyHalfW * f;
        const py = ridgeY - (ridgeY - (EAVE_Y + 0.96)) * f;
        addBeveledBox(pDark, px, py, 0.2, 0.14, 0.14, skyLen, cDark);
      }
    }
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures (gates, benches, kiosk, totems, foliage)
  // =========================================================================
  {
    const pStone = createPrimPool(gFix, matConcreteLight, "fix_stone");
    const pSteel = createPrimPool(gFix, matSteelDark, "fix_steel");
    const pWood = createPrimPool(gFix, matWoodWarm, "fix_wood");
    const pGreen = createPrimPool(gFix, matGreenAccent, "fix_green");
    const pAmber = createPrimPool(gFix, matAmberEmissive, "fix_amber");
    const pLeaf = createPrimPool(gFix, matFoliage, "fix_leaf");

    // 4 Boarding Gate Counters (Andenes 1–4) flanking the open boarding portals
    const gates = [
      { x: -10.8, z: -12.6, num: 1 },
      { x: -1.6, z: -12.6, num: 2 },
      { x: 1.6, z: -12.6, num: 3 },
      { x: 10.8, z: -12.6, num: 4 },
    ];
    for (const g of gates) {
      addGateCounter(pStone, pSteel, pGreen, pAmber, g.x, g.z, g.num);
    }

    // Symmetrical waiting bench islands (keeping central X = -3.8..+3.8 promenade clear!)
    const benchPositions = [
      // West seating bay
      [-8.5, -5.5, 0], [-8.5, -3.5, Math.PI],
      [-8.5, 0.5, 0], [-8.5, 2.5, Math.PI],
      [-8.5, 6.5, 0], [-8.5, 8.5, Math.PI],
      [-15.8, -5.5, 0], [-15.8, -3.5, Math.PI],
      [-15.8, 0.5, 0], [-15.8, 2.5, Math.PI],
      // East seating bay
      [8.5, -5.5, 0], [8.5, -3.5, Math.PI],
      [8.5, 0.5, 0], [8.5, 2.5, Math.PI],
      [8.5, 6.5, 0], [8.5, 8.5, Math.PI],
      [15.8, -5.5, 0], [15.8, -3.5, Math.PI],
      [15.8, 0.5, 0], [15.8, 2.5, Math.PI],
    ];
    for (const [bx, bz, yaw] of benchPositions) {
      addSculptedBench(pSteel, pWood, bx, 0.056, bz, yaw, 4);
    }

    // Central split Information Kiosks (off-axis at X = ±5.0, Z = 8.8 so main promenade stays open)
    for (const side of [-1, 1]) {
      addWayfindingTotem(pSteel, pGreen, pAmber, side * 4.8, 0.056, 9.8, side > 0 ? -0.35 : 0.35);
      addWayfindingTotem(pSteel, pGreen, pAmber, side * 12.2, 0.056, 11.2, 0);
    }

    // Queue stanchions with taut belt straps flanking gate walkways
    for (const sx of [-17.4, -12.6, -7.4, -2.6, 2.6, 7.4, 12.6, 17.4]) {
      for (const sz of [-10.2, -8.8, -7.4]) {
        const mbS = pSteel.get(120);
        mbS.addCylinder(sx, 0.056, sz, 0.14, 0.14, 0.04, 10, cDark);
        mbS.addCylinder(sx, 0.096, sz, 0.032, 0.028, 0.88, 8, cMid);
      }
      addBeveledBox(pGreen, sx, 0.88, -8.8, 0.03, 0.06, 2.8, cGreen);
    }

    // Interior concrete planters with sculptural ficus trees
    const planters = [
      [-18.8, 12.2], [18.8, 12.2],
      [-18.8, -8.8], [18.8, -8.8],
      [-4.2, 13.4], [4.2, 13.4],
    ];
    planters.forEach(([px, pz], i) => {
      addPlanterWithFicus(pStone, pWood, pLeaf, px, 0.056, pz, 100 + i * 17);
    });

    // Mezzanine lounge tables, stools & seating benches at Y = 5.4m
    for (const side of [-1, 1]) {
      for (const tz of [-6.0, -1.0, 4.0, 9.0]) {
        const tx = side * 17.4;
        const mbT = pSteel.get(140);
        mbT.addCylinder(tx, MEZZ_Y + 0.01, tz, 0.34, 0.34, 0.04, 12, cDark);
        mbT.addCylinder(tx, MEZZ_Y + 0.05, tz, 0.05, 0.05, 0.96, 8, cMid);
        mbT.addCylinder(tx, MEZZ_Y + 1.01, tz, 0.56, 0.56, 0.05, 14, hexToLinear("#D8914E"));
        for (const a of [0.6, 2.5, 4.4]) {
          const sx = tx + Math.cos(a) * 0.88;
          const sz = tz + Math.sin(a) * 0.88;
          mbT.addCylinder(sx, MEZZ_Y + 0.01, sz, 0.16, 0.16, 0.03, 8, cDark);
          mbT.addCylinder(sx, MEZZ_Y + 0.04, sz, 0.03, 0.03, 0.68, 6, cMid);
          mbT.addCylinder(sx, MEZZ_Y + 0.72, sz, 0.19, 0.19, 0.05, 10, cGreen);
        }
      }
      addSculptedBench(pSteel, pWood, side * 15.2, MEZZ_Y + 0.01, 11.4, Math.PI * 0.5, 3);
    }

    // Two exterior banqueta planters on +Z flanks
    for (const side of [-1, 1]) {
      addPlanterWithFicus(pStone, pWood, pLeaf, side * 18.8, 0.16, 17.6, 300 + side * 11);
    }
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves (recessed coves + suspended linear luminaires)
  // =========================================================================
  {
    const pAmber = createPrimPool(gLight, matAmberEmissive, "cove_amber");
    const pOrange = createPrimPool(gLight, matOrangeAccent, "cove_orange");
    const pSteel = createPrimPool(gLight, matSteelDark, "cove_housing");

    // Continuous indirect amber cove strips under East & West mezzanine edges
    for (const side of [-1, 1]) {
      const lx = side * 13.38;
      addBeveledBox(pAmber, lx, MEZZ_Y - 0.46, 2.55, 0.16, 0.08, 25.8, cAmber);
      addBeveledBox(pOrange, side * 13.02, MEZZ_Y - 0.12, 2.55, 0.05, 0.06, 25.8, cOrange);
    }
    // South skybridge under-cove strip
    addBeveledBox(pAmber, 0, MEZZ_Y - 0.46, 12.6, 25.8, 0.08, 0.18, cAmber);

    // Skylight lantern perimeter warm amber coffer strips
    for (const side of [-1, 1]) {
      addBeveledBox(pAmber, side * 6.02, EAVE_Y + 0.42, 0.2, 0.18, 0.10, 25.6, cAmber);
    }
    addBeveledBox(pAmber, 0, EAVE_Y + 0.42, -12.6, 12.0, 0.10, 0.18, cAmber);
    addBeveledBox(pAmber, 0, EAVE_Y + 0.42, 13.0, 12.0, 0.10, 0.18, cAmber);

    // Suspended linear architectural pendant luminaires hanging along concourse bays
    const pendantXs = [-10.0, 0.0, 10.0];
    const pendantZs = [-9.0, -3.0, 3.0, 9.0];
    for (const px of pendantXs) {
      const pY = px === 0 ? 8.85 : 8.65;
      const rodTop = px === 0 ? EAVE_Y + 0.55 : EAVE_Y;
      for (const pz of pendantZs) {
        addBeveledBox(pSteel, px, pY, pz, 5.4, 0.14, 0.28, cDark);
        addBeveledBox(pAmber, px, pY - 0.08, pz, 5.2, 0.04, 0.22, cAmber);
        addBeveledBox(pOrange, px, pY + 0.08, pz, 5.0, 0.03, 0.16, shadeColor(cOrange, 0.9));
        for (const dx of [-2.1, 2.1]) {
          const rh = rodTop - (pY + 0.07);
          addBeveledBox(pSteel, px + dx, pY + 0.07 + rh * 0.5, pz, 0.03, rh, 0.03, cDark);
        }
      }
    }

    // Perimeter wall sconce bars above gate portals (-Z)
    for (const gx of [-15.0, -5.0, 5.0, 15.0]) {
      addBeveledBox(pAmber, gx, 4.38, WALL_Z_NORTH + 0.34, 4.2, 0.08, 0.10, cAmber);
    }
  }

  // Build scene hierarchy with root node owning all requiredParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childGroups = [
    gFloor,
    gWalls,
    gCols,
    gMezz,
    gRoof,
    gFix,
    gLight,
    gEnt,
  ];
  const childNodeIndices = childGroups.map((g, idx) =>
    scene.addNode({
      name: g.index === idx ? scene.meshGroups[idx].name : g.name,
      mesh: g.index,
    })
  );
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

  const outGlbPath = path.resolve(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlbPath);

  const partsList = [
    rootName,
    ...childGroups.map((g) => scene.meshGroups[g.index].name),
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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: partsList,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: WALL_Z_SOUTH,
        widthM: ENT_W,
        heightM: ENT_H,
        hollowDepthM: ENT_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(
    path.resolve(__dirname, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8"
  );

  console.log(
    `[OK] ${entry.id}: ${stats.triangles} tris, ${stats.vertices} verts, ${stats.kb} KB, nodes=${stats.nodes}, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`
  );
}

main();
