#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C88
 * Plaza Galerias Perimetro Oeste Calle Beethoven (Zapopan / Guadalajara)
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
const SHARD_ID = "C88";
const BUILDER_NAME = "build_C88.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Beethoven";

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

// Deterministic hash for subtle architectural variation
function hash2(a, b) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Helper: solid wall panel on Z plane (front/back)
function addBoxP(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  pool.get(32).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addCylP(pool, cx, y0, cz, rB, rT, h, segs, rgba, opts = {}) {
  const nSeg = opts.flutes ? opts.flutes * 2 : segs;
  const rings = opts.rings ?? 1;
  const est = (rings + 1) * (nSeg + 1) + 2 * (nSeg + 2);
  pool.get(est).addCylinder(cx, y0, cz, rB, rT, h, segs, rgba, opts);
}

function addSphereP(pool, cx, cy, cz, rx, ry, rz, latS, lonS, rgba, opts = {}) {
  const est = (latS + 1) * (lonS + 1) + 4;
  pool.get(est).addSphere(cx, cy, cz, rx, ry, rz, latS, lonS, rgba, opts);
}

function addArchP(pool, cx, y0, cz, width, height, depth, thickness, segs, rgba, opts = {}) {
  pool.get(segs * 16 + 64).addArch(cx, y0, cz, width, height, depth, thickness, segs, rgba, opts);
}

function addArcadeRowP(pool, x0, y0, z0, count, bayWidth, height, depth, pierWidth, rgba, opts = {}) {
  pool.get(count * 320 + 64).addArcadeRow(x0, y0, z0, count, bayWidth, height, depth, pierWidth, rgba, opts);
}

function addCorniceP(pool, x0, y0, z0, length, depth, profile2D, rgba, opts = {}) {
  pool.get(160).addCorniceProfile(x0, y0, z0, length, depth, profile2D, rgba, opts);
}

function addPitchedRoofP(pool, cx, y0, cz, wx, rh, dz, rgba, opts = {}) {
  pool.get(2400).addPitchedTileRoof(cx, y0, cz, wx, rh, dz, rgba, opts);
}

// Wrought-iron balcony with slab, vertical pickets, handrails & brackets
function addBalcony(stonePool, metalPool, cx, yFloor, zWall, width, depth, facingSignZ, stoneCol, ironCol) {
  const zMid = zWall + facingSignZ * (depth * 0.5);
  const zFront = zWall + facingSignZ * (depth - 0.06);
  // Concrete slab
  addBoxP(stonePool, cx, yFloor - 0.09, zMid, width, 0.18, depth, stoneCol);
  // Decorative support brackets
  const bCount = Math.max(2, Math.round(width / 1.4) + 1);
  for (let i = 0; i < bCount; i++) {
    const bx = cx - width * 0.42 + (width * 0.84 * i) / Math.max(1, bCount - 1);
    addBoxP(stonePool, bx, yFloor - 0.24, zWall + facingSignZ * (depth * 0.35), 0.12, 0.18, depth * 0.65, shadeColor(stoneCol, 0.86));
  }
  // Top and bottom rails
  const railH = 1.02;
  addBoxP(metalPool, cx, yFloor + railH, zFront, width, 0.055, 0.06, ironCol);
  addBoxP(metalPool, cx, yFloor + 0.10, zFront, width, 0.04, 0.04, ironCol);
  // Side rails
  for (const sx of [-1, 1]) {
    const xSide = cx + sx * (width * 0.5 - 0.03);
    addBoxP(metalPool, xSide, yFloor + railH, zMid, 0.05, 0.055, depth, ironCol);
    addBoxP(metalPool, xSide, yFloor + 0.10, zMid, 0.04, 0.04, depth, ironCol);
    // Side pickets
    const sPickets = Math.max(2, Math.round(depth / 0.22));
    for (let j = 1; j < sPickets; j++) {
      const zp = zWall + facingSignZ * ((depth * j) / sPickets);
      addBoxP(metalPool, xSide, yFloor + railH * 0.5, zp, 0.025, railH, 0.025, ironCol);
    }
  }
  // Front vertical pickets
  const nPickets = Math.max(4, Math.round(width / 0.28));
  for (let i = 0; i <= nPickets; i++) {
    const px = cx - width * 0.48 + (width * 0.96 * i) / nPickets;
    const isPost = i === 0 || i === nPickets || i % 6 === 0;
    const w = isPost ? 0.048 : 0.024;
    addBoxP(metalPool, px, yFloor + railH * 0.5, zFront, w, railH, w, ironCol);
  }
}

// Recessed window assembly on Z-facing wall
function addRecessedWindowZ(stonePool, glassPool, metalPool, glowPool, cx, cy, zWall, w, h, facingSignZ, sillCol, frameCol, glassCol, amberCol, hasBalcony, balconyDepth = 0.85, balconyIronCol = frameCol) {
  const recess = 0.22;
  const zFrame = zWall - facingSignZ * 0.10;
  const zGlass = zWall - facingSignZ * recess;
  // Glazing plane
  addBoxP(glassPool, cx, cy, zGlass, w - 0.14, h - 0.14, 0.06, glassCol);
  // Subtle warm interior light strip behind select windows
  if (hash2(cx * 3.1, cy * 5.7) > 0.62) {
    addBoxP(glowPool, cx, cy + h * 0.08, zGlass - facingSignZ * 0.05, w - 0.34, h * 0.36, 0.02, amberCol);
  }
  // Outer jambs & header stone trim
  const trimW = 0.16;
  const trimD = 0.28;
  const zTrim = zWall + facingSignZ * 0.04;
  addBoxP(stonePool, cx - w * 0.5 - trimW * 0.5, cy, zTrim, trimW, h + 0.12, trimD, sillCol);
  addBoxP(stonePool, cx + w * 0.5 + trimW * 0.5, cy, zTrim, trimW, h + 0.12, trimD, sillCol);
  // Lintel / header molding
  addBoxP(stonePool, cx, cy + h * 0.5 + 0.11, zTrim + facingSignZ * 0.05, w + trimW * 2.4, 0.22, trimD + 0.10, shadeColor(sillCol, 1.04));
  // Sill
  addBoxP(stonePool, cx, cy - h * 0.5 - 0.08, zTrim + facingSignZ * 0.06, w + trimW * 2.2, 0.16, trimD + 0.14, shadeColor(sillCol, 0.96));
  // Dark bronze mullions
  addBoxP(metalPool, cx, cy, zFrame, 0.06, h - 0.08, 0.07, frameCol);
  addBoxP(metalPool, cx, cy + h * 0.16, zFrame, w - 0.08, 0.055, 0.07, frameCol);
  addBoxP(metalPool, cx - w * 0.25, cy, zFrame, 0.04, h - 0.08, 0.05, frameCol);
  addBoxP(metalPool, cx + w * 0.25, cy, zFrame, 0.04, h - 0.08, 0.05, frameCol);
  // Frame perimeter
  addBoxP(metalPool, cx, cy + h * 0.5 - 0.04, zFrame, w, 0.08, 0.08, frameCol);
  addBoxP(metalPool, cx, cy - h * 0.5 + 0.04, zFrame, w, 0.08, 0.08, frameCol);
  addBoxP(metalPool, cx - w * 0.5 + 0.04, cy, zFrame, 0.08, h, 0.08, frameCol);
  addBoxP(metalPool, cx + w * 0.5 - 0.04, cy, zFrame, 0.08, h, 0.08, frameCol);

  if (hasBalcony) {
    addBalcony(stonePool, metalPool, cx, cy - h * 0.5, zWall, w + 0.44, balconyDepth, facingSignZ, sillCol, balconyIronCol);
  }
}

// Recessed window assembly on X-facing wall
function addRecessedWindowX(stonePool, glassPool, metalPool, glowPool, xWall, cy, cz, w, h, facingSignX, sillCol, frameCol, glassCol, amberCol) {
  const recess = 0.22;
  const xFrame = xWall - facingSignX * 0.10;
  const xGlass = xWall - facingSignX * recess;
  addBoxP(glassPool, xGlass, cy, cz, 0.06, h - 0.14, w - 0.14, glassCol);
  if (hash2(cz * 4.3, cy * 6.1) > 0.65) {
    addBoxP(glowPool, xGlass - facingSignX * 0.05, cy + h * 0.08, cz, 0.02, h * 0.36, w - 0.34, amberCol);
  }
  const trimW = 0.16;
  const trimD = 0.28;
  const xTrim = xWall + facingSignX * 0.04;
  addBoxP(stonePool, xTrim, cy, cz - w * 0.5 - trimW * 0.5, trimD, h + 0.12, trimW, sillCol);
  addBoxP(stonePool, xTrim, cy, cz + w * 0.5 + trimW * 0.5, trimD, h + 0.12, trimW, sillCol);
  addBoxP(stonePool, xTrim + facingSignX * 0.05, cy + h * 0.5 + 0.11, cz, trimD + 0.10, 0.22, w + trimW * 2.4, shadeColor(sillCol, 1.04));
  addBoxP(stonePool, xTrim + facingSignX * 0.06, cy - h * 0.5 - 0.08, cz, trimD + 0.14, 0.16, w + trimW * 2.2, shadeColor(sillCol, 0.96));
  addBoxP(metalPool, xFrame, cy, cz, 0.07, h - 0.08, 0.06, frameCol);
  addBoxP(metalPool, xFrame, cy + h * 0.16, cz, 0.07, 0.055, w - 0.08, frameCol);
}

// Detailed Jacaranda or Primavera tree with branching trunk & layered canopy
function addDetailedTree(trunkPool, foliagePool, cx, y0, cz, scale, isJacaranda, seed, colTrunk, colLeafA, colLeafB, colBlossomA, colBlossomB) {
  const h = 4.6 * scale;
  const rBase = 0.24 * scale;
  // Root flare
  addCylP(trunkPool, cx, y0, cz, rBase * 1.45, rBase, 0.55 * scale, 10, shadeColor(colTrunk, 0.85), { rings: 2 });
  // Main trunk
  addCylP(trunkPool, cx, y0 + 0.50 * scale, cz, rBase, rBase * 0.62, h * 0.52, 10, colTrunk, { rings: 3 });

  const yFork = y0 + 0.50 * scale + h * 0.44;
  const nBranches = 5;
  for (let i = 0; i < nBranches; i++) {
    const ang = (i / nBranches) * Math.PI * 2 + seed * 1.3;
    const tilt = 0.45 + 0.22 * hash2(seed, i);
    const bLen = (1.65 + 0.45 * hash2(i, seed)) * scale;
    const bx = cx + Math.cos(ang) * bLen * tilt;
    const bz = cz + Math.sin(ang) * bLen * tilt;
    const by = yFork + bLen * 0.72;
    // Branch via tube
    const mb = trunkPool.get(120);
    mb.addTube([
      [cx, yFork, cz],
      [cx + Math.cos(ang) * bLen * tilt * 0.52, yFork + bLen * 0.42, cz + Math.sin(ang) * bLen * tilt * 0.52],
      [bx, by, bz],
    ], rBase * 0.34, 7, shadeColor(colTrunk, 0.94));

    // Clustered organic canopy puffs around branch tip
    const baseCol = isJacaranda
      ? (i % 2 === 0 ? colBlossomA : colBlossomB)
      : (i % 2 === 0 ? colLeafA : colLeafB);
    const puffR = (1.35 + 0.35 * hash2(seed + 2.1, i)) * scale;
    addSphereP(foliagePool, bx, by + 0.35 * scale, bz, puffR * 1.15, puffR * 0.78, puffR * 1.08, 5, 8, baseCol);

    // Secondary offset puff for silhouette richness
    const ang2 = ang + 0.55;
    const px2 = bx + Math.cos(ang2) * 0.72 * scale;
    const pz2 = bz + Math.sin(ang2) * 0.72 * scale;
    const py2 = by + (0.15 + 0.3 * hash2(i + 5, seed)) * scale;
    const col2 = isJacaranda
      ? (hash2(i, seed + 3) > 0.35 ? colBlossomA : colLeafA)
      : (hash2(i, seed + 4) > 0.35 ? colBlossomB : colLeafB);
    addSphereP(foliagePool, px2, py2, pz2, puffR * 0.86, puffR * 0.64, puffR * 0.82, 5, 7, shadeColor(col2, 1.04));
  }
  // Crown dome puff
  const crownCol = isJacaranda ? colBlossomA : colLeafA;
  addSphereP(foliagePool, cx, yFork + 2.15 * scale, cz, 1.95 * scale, 1.15 * scale, 1.85 * scale, 6, 9, shadeColor(crownCol, 1.06));
}

// Rooftop solar heater unit (angled collector panel + insulated cylindrical tank)
function addSolarHeater(metalPool, glassPool, ceramicPool, cx, yBase, cz, yaw = 0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, yBase + ly, cz - lx * s + lz * c];

  const colSteel = hexToLinear("#524D47");
  const colPanel = hexToLinear("#383430");
  const colTank = hexToLinear("#DCD6CC");

  // Legs
  for (const lx of [-0.75, 0.75]) {
    const pBack = xf(lx, 0.55, -0.55);
    const pFront = xf(lx, 0.22, 0.55);
    addBoxP(metalPool, pBack[0], pBack[1], pBack[2], 0.07, 1.1, 0.07, colSteel, { yaw });
    addBoxP(metalPool, pFront[0], pFront[1], pFront[2], 0.07, 0.44, 0.07, colSteel, { yaw });
  }
  // Insulated horizontal tank
  const pt = xf(0, 1.18, -0.52);
  addBoxP(ceramicPool, pt[0], pt[1], pt[2], 1.72, 0.44, 0.44, colTank, { yaw });
  // Solar collector bank
  const pp = xf(0, 0.62, 0.12);
  addBoxP(glassPool, pp[0], pp[1], pp[2], 1.65, 0.10, 1.18, colPanel, { yaw });
}

// Rooftop tinaco water tank on raised plinth
function addTinaco(stonePool, tankPool, cx, yBase, cz, colPlinth, colTank) {
  addBoxP(stonePool, cx, yBase + 0.22, cz, 1.35, 0.44, 1.35, colPlinth);
  addCylP(tankPool, cx, yBase + 0.44, cz, 0.56, 0.56, 1.15, 14, colTank, { rings: 2 });
  addCylP(tankPool, cx, yBase + 1.59, cz, 0.56, 0.46, 0.22, 14, shadeColor(colTank, 0.92));
  addCylP(tankPool, cx, yBase + 1.81, cz, 0.22, 0.22, 0.09, 10, shadeColor(colTank, 0.80));
}

// Screened HVAC chiller unit enclosure
function addHvacEnclosure(metalPool, louverPool, cx, yBase, cz, wx, h, dz, colFrame, colLouver) {
  // Base pad
  addBoxP(metalPool, cx, yBase + 0.10, cz, wx + 0.2, 0.20, dz + 0.2, shadeColor(colFrame, 0.92));
  // Inner unit body
  addBoxP(metalPool, cx, yBase + 0.20 + h * 0.42, cz, wx - 0.5, h * 0.84, dz - 0.5, shadeColor(colFrame, 0.72));
  // Louvered screen walls around perimeter
  const slatCount = Math.max(4, Math.floor(h / 0.26));
  for (let i = 0; i < slatCount; i++) {
    const sy = yBase + 0.28 + i * (h / slatCount);
    addBoxP(louverPool, cx, sy, cz + dz * 0.5, wx, 0.11, 0.09, colLouver);
    addBoxP(louverPool, cx, sy, cz - dz * 0.5, wx, 0.11, 0.09, colLouver);
    addBoxP(louverPool, cx + wx * 0.5, sy, cz, 0.09, 0.11, dz, colLouver);
    addBoxP(louverPool, cx - wx * 0.5, sy, cz, 0.09, 0.11, dz, colLouver);
  }
  // Corner posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBoxP(metalPool, cx + sx * wx * 0.5, yBase + h * 0.5, cz + sz * dz * 0.5, 0.14, h, 0.14, colFrame);
    }
  }
  // Top fan rings
  const nFans = Math.max(1, Math.round(wx / 2.2));
  for (let f = 0; f < nFans; f++) {
    const fx = cx - (wx - 1.6) * 0.5 + (nFans === 1 ? 0 : ((wx - 1.6) * f) / (nFans - 1));
    addCylP(metalPool, fx, yBase + h * 0.84 + 0.20, cz, 0.52, 0.48, 0.24, 14, shadeColor(colFrame, 1.05));
    addCylP(louverPool, fx, yBase + h * 0.84 + 0.44, cz, 0.40, 0.40, 0.05, 12, shadeColor(colLouver, 0.65));
  }
}

// Sculpted perimeter streetlamp standard
function addStreetlamp(metalPool, glowPool, cx, yBase, cz, armAngleYaw, colPole, colAmber) {
  // Base pedestal
  addCylP(metalPool, cx, yBase, cz, 0.24, 0.19, 0.42, 10, colPole);
  addCylP(metalPool, cx, yBase + 0.42, cz, 0.17, 0.12, 0.65, 10, shadeColor(colPole, 1.08), { rings: 2 });
  // Main tapered shaft
  addCylP(metalPool, cx, yBase + 1.07, cz, 0.11, 0.068, 4.95, 10, colPole, { rings: 2 });
  // Decorative collar ring
  addCylP(metalPool, cx, yBase + 5.75, cz, 0.11, 0.11, 0.12, 10, shadeColor(colPole, 1.15));

  // Curved swan-neck arm via tube
  const ca = Math.cos(armAngleYaw);
  const sa = Math.sin(armAngleYaw);
  const armLen = 1.25;
  const mb = metalPool.get(160);
  mb.addTube([
    [cx, yBase + 5.85, cz],
    [cx + ca * 0.28, yBase + 6.45, cz + sa * 0.28],
    [cx + ca * 0.82, yBase + 6.72, cz + sa * 0.82],
    [cx + ca * armLen, yBase + 6.52, cz + sa * armLen],
  ], 0.042, 8, colPole);

  // Luminaire hood & warm amber diffuser
  const lx = cx + ca * armLen;
  const lz = cz + sa * armLen;
  addCylP(metalPool, lx, yBase + 6.32, lz, 0.30, 0.14, 0.22, 12, shadeColor(colPole, 0.92));
  addCylP(glowPool, lx, yBase + 6.20, lz, 0.19, 0.24, 0.13, 12, colAmber);
}

// Sculpted cast-iron/stone bollard
function addBollard(stonePool, metalPool, glowPool, cx, yBase, cz, colStone, colIron, colAmber) {
  addCylP(stonePool, cx, yBase, cz, 0.16, 0.15, 0.14, 10, colStone);
  addCylP(metalPool, cx, yBase + 0.14, cz, 0.11, 0.10, 0.68, 12, colIron);
  addCylP(glowPool, cx, yBase + 0.72, cz, 0.105, 0.105, 0.08, 12, colAmber);
  addCylP(metalPool, cx, yBase + 0.80, cz, 0.115, 0.085, 0.12, 12, shadeColor(colIron, 1.1));
}

// Pedestrian bench (slatted warm wood + dark bronze legs)
function addBench(woodPool, metalPool, cx, yBase, cz, yaw, colWood, colIron) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, yBase + ly, cz - lx * s + lz * c];

  for (const lx of [-0.72, 0.72]) {
    const pL = xf(lx, 0.22, 0);
    addBoxP(metalPool, pL[0], pL[1], pL[2], 0.08, 0.44, 0.48, colIron, { yaw });
    const pBack = xf(lx, 0.62, -0.22);
    addBoxP(metalPool, pBack[0], pBack[1], pBack[2], 0.07, 0.48, 0.06, colIron, { yaw });
  }
  for (let i = 0; i < 4; i++) {
    const pS = xf(0, 0.46, -0.18 + i * 0.12);
    addBoxP(woodPool, pS[0], pS[1], pS[2], 1.85, 0.05, 0.09, shadeColor(colWood, 0.94 + i * 0.03), { yaw });
  }
  for (let i = 0; i < 3; i++) {
    const pB = xf(0, 0.64 + i * 0.12, -0.21);
    addBoxP(woodPool, pB[0], pB[1], pB[2], 1.85, 0.09, 0.045, shadeColor(colWood, 0.98 + i * 0.02), { yaw });
  }
}

function buildC88() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C88_Plaza_Galerias_Perimetro_Oeste_Calle_Beethoven");

  // Warm Zero-Blue Guadalajara PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Beethoven", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matFacade = scene.addMaterial("Fachadas_Estuco_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matMetal = scene.addMaterial("Herreria_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.65,
    roughnessFactor: 0.42,
  });
  const matGlass = scene.addMaterial("Cristal_Bronce_Tinted", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.35,
    roughnessFactor: 0.14,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matFoliage = scene.addMaterial("Vegetacion_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.86,
  });
  const matAmberGlow = scene.addMaterial("Luminaria_Ambar_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    emissiveFactor: [0.95, 0.56, 0.16],
    metallicFactor: 0.05,
    roughnessFactor: 0.25,
  });

  // Palette colors from WORK_QUEUE.json + warm derived tones (ZERO blue/cyan)
  const colCream = hexToLinear("#DCD6CC");
  const colWarmStone = hexToLinear("#A69B8D");
  const colDarkBronze = hexToLinear("#524D47");
  const colTerracotta = hexToLinear("#D8914E");
  const colDeepGreen = hexToLinear("#2D6A4F");
  const colAmberOrange = hexToLinear("#FF6B00");

  const colAsphalt = hexToLinear("#3B3834");
  const colLaneMark = hexToLinear("#D8C8AE");
  const colSidewalk = hexToLinear("#CFC8BC");
  const colCurb = hexToLinear("#B7AFA2");
  const colTactileYellow = hexToLinear("#E3A334");
  const colCantera = hexToLinear("#CBBAA4");
  const colWarmStuccoA = hexToLinear("#E3DDD2");
  const colWarmStuccoB = hexToLinear("#D5CBBB");
  const colWarmStuccoC = hexToLinear("#C8B9A4");
  const colRoofMembrane = hexToLinear("#E5E0D7");
  const colClayTile = hexToLinear("#B85B32");
  const colGlassWarm = hexToLinear("#4A443C");
  const colAmberLight = hexToLinear("#FFB74D");
  const colWood = hexToLinear("#7D5636");
  const colTrunk = hexToLinear("#4A3525");
  const colSoil = hexToLinear("#3F3227");
  const colLeafA = hexToLinear("#2D6A4F");
  const colLeafB = hexToLinear("#457E53");
  const colJacarandaA = hexToLinear("#A87B9C"); // Warm mauve-lilac (R > B, zero cool blue)
  const colJacarandaB = hexToLinear("#96688A");
  const colTinaco = hexToLinear("#3B3835");

  // Required non-root parts + entrance_main
  const grpSidewalk = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
  const grpRamps = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
  const grpDriveways = scene.createMeshGroup("Recessed_Driveway_Aprons");
  const grpTrees = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
  const grpNorth = scene.createMeshGroup("North_Facade_Block_Stepped");
  const grpSouth = scene.createMeshGroup("South_Facade_Block_Stepped");
  const grpEntrance = scene.createMeshGroup("entrance_main");
  const grpAzoteas = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
  const grpStreetFurn = scene.createMeshGroup("Streetlamps_Bollards_Signage");

  // Primitive pools (strictly <= 46,000 verts per prim => Uint16 indices)
  const swAsphalt = createPrimPool(grpSidewalk, matAsphalt, "sw_asphalt");
  const swConcrete = createPrimPool(grpSidewalk, matConcrete, "sw_concrete");
  const swAccent = createPrimPool(grpSidewalk, matTerracotta, "sw_accent");

  const rmConcrete = createPrimPool(grpRamps, matConcrete, "rm_concrete");
  const rmTactile = createPrimPool(grpRamps, matTerracotta, "rm_tactile");

  const dwAsphalt = createPrimPool(grpDriveways, matAsphalt, "dw_asphalt");
  const dwConcrete = createPrimPool(grpDriveways, matConcrete, "dw_concrete");
  const dwMetal = createPrimPool(grpDriveways, matMetal, "dw_metal");
  const dwYellow = createPrimPool(grpDriveways, matTerracotta, "dw_yellow");

  const trStone = createPrimPool(grpTrees, matConcrete, "tr_stone");
  const trSoil = createPrimPool(grpTrees, matAsphalt, "tr_soil");
  const trMetal = createPrimPool(grpTrees, matMetal, "tr_metal");
  const trTrunk = createPrimPool(grpTrees, matTerracotta, "tr_trunk");
  const trFoliage = createPrimPool(grpTrees, matFoliage, "tr_foliage");

  const nFacade = createPrimPool(grpNorth, matFacade, "n_facade");
  const nStone = createPrimPool(grpNorth, matConcrete, "n_stone");
  const nMetal = createPrimPool(grpNorth, matMetal, "n_metal");
  const nGlass = createPrimPool(grpNorth, matGlass, "n_glass");
  const nGlow = createPrimPool(grpNorth, matAmberGlow, "n_glow");
  const nAccent = createPrimPool(grpNorth, matTerracotta, "n_accent");

  const sFacade = createPrimPool(grpSouth, matFacade, "s_facade");
  const sStone = createPrimPool(grpSouth, matConcrete, "s_stone");
  const sMetal = createPrimPool(grpSouth, matMetal, "s_metal");
  const sGlass = createPrimPool(grpSouth, matGlass, "s_glass");
  const sGlow = createPrimPool(grpSouth, matAmberGlow, "s_glow");
  const sAccent = createPrimPool(grpSouth, matTerracotta, "s_accent");
  const sGreen = createPrimPool(grpSouth, matFoliage, "s_green");

  const enStone = createPrimPool(grpEntrance, matConcrete, "en_stone");
  const enFacade = createPrimPool(grpEntrance, matFacade, "en_facade");
  const enMetal = createPrimPool(grpEntrance, matMetal, "en_metal");
  const enGlass = createPrimPool(grpEntrance, matGlass, "en_glass");
  const enGlow = createPrimPool(grpEntrance, matAmberGlow, "en_glow");
  const enAccent = createPrimPool(grpEntrance, matTerracotta, "en_accent");

  const azMembrane = createPrimPool(grpAzoteas, matFacade, "az_membrane");
  const azTile = createPrimPool(grpAzoteas, matTerracotta, "az_tile");
  const azStone = createPrimPool(grpAzoteas, matConcrete, "az_stone");
  const azMetal = createPrimPool(grpAzoteas, matMetal, "az_metal");
  const azGlass = createPrimPool(grpAzoteas, matGlass, "az_glass");

  const sfMetal = createPrimPool(grpStreetFurn, matMetal, "sf_metal");
  const sfStone = createPrimPool(grpStreetFurn, matConcrete, "sf_stone");
  const sfWood = createPrimPool(grpStreetFurn, matTerracotta, "sf_wood");
  const sfGlow = createPrimPool(grpStreetFurn, matAmberGlow, "sf_glow");
  const sfGreen = createPrimPool(grpStreetFurn, matFoliage, "sf_green");

  // =========================================================================
  // 1. SIDEWALKS (0.16m raised banqueta + beveled curbs + asphalt perimeter)
  // =========================================================================
  // Outer asphalt deck sits cleanly at Y = 0.000 (spanning exact 68m x 92m)
  const deckH = 0.06;
  addBoxP(swAsphalt, 0, deckH * 0.5, 0, 68.0, deckH, 92.0, colAsphalt, { aoStrength: 0.16, uvScale: 0.15 });
  // Ensure base bottom exactly at Y = 0.000
  // Av. Beethoven lane markings (+Z carriageway, Z = +38.0 .. +46.0)
  for (let x = -30; x <= 30; x += 6) {
    addBoxP(swConcrete, x, 0.068, 41.8, 2.8, 0.016, 0.18, colLaneMark, { aoStrength: 0.1 });
  }
  // Zebra crosswalk at X = 0 facing entrance_main
  for (let i = -3; i <= 3; i++) {
    addBoxP(swConcrete, i * 0.85, 0.070, 41.8, 0.45, 0.018, 6.2, colLaneMark, { aoStrength: 0.1 });
  }
  // Raised concrete banqueta core: X: [-30.4, +30.4] (60.8m), Z: [-41.4, +37.4] (78.8m)
  // Height rises from Y = 0.00 to Y = 0.16m (exact 0.16m banqueta standard)
  const bw = 60.8;
  const bd = 78.8;
  const bzMid = -2.0; // -41.4 to +37.4
  addBoxP(swConcrete, 0, 0.08, bzMid, bw - 0.36, 0.16, bd - 0.36, colSidewalk, { uvScale: 0.25 });
  // Sidewalk top perimeter expansion tiles
  const curbY = 0.16;
  const curbZNorth = -41.4;
  const curbZSouth = 37.4;
  const curbXWest = -30.4;
  const curbXEast = 30.4;

  // Beveled curb strips on all 4 sides (sloped chamfer from Y=0.00 to Y=0.16)
  const bevelMb = swConcrete.get(400);
  const addBevelEdge = (p0, p1, p2, p3, col) => {
    bevelMb.addFlatQuad(p0, p1, p2, p3, col, { uvScale: 0.5 });
  };
  // South curb (+Z)
  addBevelEdge([curbXWest, 0.0, curbZSouth + 0.14], [curbXEast, 0.0, curbZSouth + 0.14], [curbXEast, curbY, curbZSouth - 0.18], [curbXWest, curbY, curbZSouth - 0.18], colCurb);
  // North curb (-Z)
  addBevelEdge([curbXEast, 0.0, curbZNorth - 0.14], [curbXWest, 0.0, curbZNorth - 0.14], [curbXWest, curbY, curbZNorth + 0.18], [curbXEast, curbY, curbZNorth + 0.18], colCurb);
  // West curb (-X)
  addBevelEdge([curbXWest - 0.14, 0.0, curbZNorth], [curbXWest - 0.14, 0.0, curbZSouth], [curbXWest + 0.18, curbY, curbZSouth], [curbXWest + 0.18, curbY, curbZNorth], colCurb);
  // East curb (+X)
  addBevelEdge([curbXEast + 0.14, 0.0, curbZSouth], [curbXEast + 0.14, 0.0, curbZNorth], [curbXEast - 0.18, curbY, curbZNorth], [curbXEast - 0.18, curbY, curbZSouth], colCurb);

  // Subtle decorative terracotta & cream promenade paving bands along South plaza and center breezeway
  for (let x = -27; x <= 27; x += 3.0) {
    addBoxP(swAccent, x, 0.165, 34.4, 2.7, 0.01, 2.4, hash2(x, 1) > 0.5 ? shadeColor(colWarmStone, 1.02) : shadeColor(colCantera, 0.96), { aoStrength: 0.14 });
    addBoxP(swAccent, x, 0.165, 0.0, 2.7, 0.01, 4.8, hash2(x, 2) > 0.5 ? shadeColor(colCream, 0.94) : shadeColor(colCantera, 0.92), { aoStrength: 0.14 });
  }
  // Entrance plaza welcome carpet leading from crosswalk into entrance_main
  for (let iz = 0; iz < 5; iz++) {
    addBoxP(swAccent, 0, 0.168, 31.8 + iz * 1.15, 5.8, 0.012, 0.95, iz % 2 === 0 ? shadeColor(colTerracotta, 0.84) : colCream, { aoStrength: 0.12 });
  }
  // Crisp curb joint ribs
  for (let x = -28; x <= 28; x += 2.0) {
    addBoxP(swConcrete, x, 0.166, curbZSouth - 0.25, 0.04, 0.012, 0.45, shadeColor(colCurb, 0.82), { aoStrength: 0.1 });
    addBoxP(swConcrete, x, 0.166, curbZNorth + 0.25, 0.04, 0.012, 0.45, shadeColor(colCurb, 0.82), { aoStrength: 0.1 });
  }

  // =========================================================================
  // 2. WHEELCHAIR TACTILE CORNER RAMPS (All 4 corners + mid-block crossing)
  // =========================================================================
  const addTactileRamp = (cx, cz, width, depth, yaw) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const xf = (lx, ly, lz) => [cx + lx * c + lz * s, ly, cz - lx * s + lz * c];
    // Concrete ramp apron slab
    const pBase = xf(0, 0.095, 0);
    addBoxP(rmConcrete, pBase[0], pBase[1], pBase[2], width, 0.15, depth, shadeColor(colSidewalk, 1.06), { yaw });
    // Flared side cheeks
    for (const sx of [-1, 1]) {
      const pWing = xf(sx * (width * 0.5 + 0.22), 0.115, 0);
      addBoxP(rmConcrete, pWing[0], pWing[1], pWing[2], 0.44, 0.12, depth, shadeColor(colCurb, 0.94), { yaw });
    }
    // Yellow tactile dome pad (grid of raised tactile truncations)
    const pPad = xf(0, 0.174, -depth * 0.16);
    addBoxP(rmTactile, pPad[0], pPad[1], pPad[2], width - 0.16, 0.022, 0.68, colTactileYellow, { yaw });
    const cols = Math.max(5, Math.floor((width - 0.28) / 0.26));
    const rows = 3;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const lx = -(width - 0.42) * 0.5 + ((width - 0.42) * k) / Math.max(1, cols - 1);
        const lz = -depth * 0.16 - 0.22 + (0.44 * r) / Math.max(1, rows - 1);
        const pd = xf(lx, 0.19, lz);
        addCylP(rmTactile, pd[0], pd[1] - 0.01, pd[2], 0.028, 0.020, 0.024, 5, shadeColor(colTactileYellow, 1.08));
      }
    }
  };
  // 4 corner ramps + central Av. Beethoven crossing ramps
  addTactileRamp(-28.4, 36.2, 2.2, 1.5, 0);
  addTactileRamp(28.4, 36.2, 2.2, 1.5, 0);
  addTactileRamp(-28.4, -40.2, 2.2, 1.5, Math.PI);
  addTactileRamp(28.4, -40.2, 2.2, 1.5, Math.PI);
  addTactileRamp(-29.2, 34.4, 2.0, 1.4, -Math.PI * 0.5);
  addTactileRamp(29.2, 34.4, 2.0, 1.4, Math.PI * 0.5);
  // Central crossing flanking entrance_main
  addTactileRamp(0, 36.5, 3.6, 1.5, 0);

  // =========================================================================
  // 3. RECESSED DRIVEWAY APRONS (West, East, North service entries)
  // =========================================================================
  const addDrivewayApron = (cx, cz, width, depth, yaw) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const xf = (lx, ly, lz) => [cx + lx * c + lz * s, ly, cz - lx * s + lz * c];
    // Recessed asphalt throat
    const pThroat = xf(0, 0.055, 0);
    addBoxP(dwAsphalt, pThroat[0], pThroat[1], pThroat[2], width, 0.09, depth, shadeColor(colAsphalt, 1.08), { yaw });
    // Painted amber/yellow curb noses
    for (const sx of [-1, 1]) {
      const pNose = xf(sx * (width * 0.5 + 0.16), 0.14, depth * 0.12);
      addBoxP(dwYellow, pNose[0], pNose[1], pNose[2], 0.32, 0.18, depth * 0.72, colTactileYellow, { yaw });
      const pWall = xf(sx * (width * 0.5 + 0.38), 0.28, -depth * 0.22);
      addBoxP(dwConcrete, pWall[0], pWall[1], pWall[2], 0.28, 0.32, depth * 0.48, shadeColor(colWarmStone, 0.94), { yaw });
    }
    // Linear drainage trench grate
    const pDrain = xf(0, 0.095, -depth * 0.38);
    addBoxP(dwMetal, pDrain[0], pDrain[1], pDrain[2], width - 0.12, 0.04, 0.34, colDarkBronze, { yaw });
    const nBars = Math.floor(width / 0.26);
    for (let i = 0; i < nBars; i++) {
      const lx = -(width - 0.32) * 0.5 + ((width - 0.32) * i) / Math.max(1, nBars - 1);
      const pb = xf(lx, 0.118, -depth * 0.38);
      addBoxP(dwMetal, pb[0], pb[1], pb[2], 0.05, 0.02, 0.32, shadeColor(colDarkBronze, 1.12), { yaw });
    }
  };
  addDrivewayApron(-29.0, -18.5, 5.6, 3.0, -Math.PI * 0.5);
  addDrivewayApron(29.0, -18.5, 5.6, 3.0, Math.PI * 0.5);
  addDrivewayApron(0, -40.0, 6.4, 3.0, Math.PI);

  // =========================================================================
  // 4. OFF-ASPHALT TREE PITS (Jacaranda & Primavera on banqueta ONLY!)
  // =========================================================================
  const treeSpots = [
    // South Av. Beethoven sidewalk frontage (clear of entrance_main)
    { x: -23.0, z: 35.1, j: true, s: 1.05 },
    { x: -14.2, z: 35.1, j: false, s: 0.98 },
    { x: -6.8, z: 35.1, j: true, s: 0.92 },
    { x: 6.8, z: 35.1, j: true, s: 0.92 },
    { x: 14.2, z: 35.1, j: false, s: 1.00 },
    { x: 23.0, z: 35.1, j: true, s: 1.08 },
    // West sidewalk
    { x: -28.8, z: 22.0, j: false, s: 0.95 },
    { x: -28.8, z: 8.5, j: true, s: 1.02 },
    { x: -28.8, z: -6.5, j: false, s: 0.98 },
    { x: -28.8, z: -30.5, j: true, s: 1.04 },
    // East sidewalk
    { x: 28.8, z: 22.0, j: true, s: 0.96 },
    { x: 28.8, z: 8.5, j: false, s: 1.04 },
    { x: 28.8, z: -6.5, j: true, s: 0.98 },
    { x: 28.8, z: -30.5, j: false, s: 1.02 },
    // Central promenade planters
    { x: -18.0, z: 0.0, j: true, s: 0.88 },
    { x: 18.0, z: 0.0, j: false, s: 0.88 },
  ];

  treeSpots.forEach((t, idx) => {
    const pw = 2.05;
    const pd = 2.05;
    // Raised stone tree-well border resting cleanly on 0.16m banqueta
    addBoxP(trStone, t.x, 0.25, t.z + pd * 0.5 - 0.10, pw, 0.20, 0.20, colCantera);
    addBoxP(trStone, t.x, 0.25, t.z - pd * 0.5 + 0.10, pw, 0.20, 0.20, colCantera);
    addBoxP(trStone, t.x + pw * 0.5 - 0.10, 0.25, t.z, 0.20, 0.20, pd - 0.40, colCantera);
    addBoxP(trStone, t.x - pw * 0.5 + 0.10, 0.25, t.z, 0.20, 0.20, pd - 0.40, colCantera);
    // Soil bed
    addBoxP(trSoil, t.x, 0.20, t.z, pw - 0.42, 0.10, pd - 0.42, colSoil);
    // Cast-iron protective tree grate bars
    for (let g = -2; g <= 2; g++) {
      if (g === 0) continue;
      addBoxP(trMetal, t.x + g * 0.30, 0.255, t.z, 0.045, 0.025, pd - 0.48, colDarkBronze);
      addBoxP(trMetal, t.x, 0.255, t.z + g * 0.30, pw - 0.48, 0.025, 0.045, colDarkBronze);
    }
    addDetailedTree(
      trTrunk, trFoliage,
      t.x, 0.24, t.z, t.s, t.j, idx * 1.7 + 0.4,
      colTrunk, colLeafA, colLeafB, colJacarandaA, colJacarandaB
    );
  });

  // =========================================================================
  // 5. NORTH FACADE BLOCK STEPPED (Z: -36.5 .. -5.5, X: -26.5 .. +26.5)
  // =========================================================================
  const nZFront = -5.5;
  const nZBack = -36.5;
  const nDepth = nZFront - nZBack; // 31m
  const nZMid = (nZFront + nZBack) * 0.5;

  const northWings = [
    { x0: -26.5, x1: -9.5, h: 13.6, stories: 4, col: colWarmStuccoA, accent: colTerracotta },
    { x0: -9.5, x1: 9.5, h: 16.4, stories: 5, col: colWarmStuccoB, accent: colDeepGreen },
    { x0: 9.5, x1: 26.5, h: 10.6, stories: 3, col: colWarmStuccoC, accent: colTerracotta },
  ];

  northWings.forEach((w, wIdx) => {
    const ww = w.x1 - w.x0;
    const cx = (w.x0 + w.x1) * 0.5;
    // Main masonry mass resting on banqueta (Y = 0.16)
    addBoxP(nFacade, cx, 0.16 + w.h * 0.5, nZMid, ww, w.h, nDepth, w.col, { uvScale: 0.22 });
    // Stone base plinth
    addBoxP(nStone, cx, 0.16 + 0.45, nZMid, ww + 0.28, 0.90, nDepth + 0.28, colCantera);
    // Horizontal cornice bands at floor divisions
    for (let s = 1; s < w.stories; s++) {
      const fy = 0.16 + s * 3.25;
      addCorniceP(nStone, w.x0 - 0.18, fy, nZFront + 0.24, ww + 0.36, 0.32, null, colCream);
      addCorniceP(nStone, w.x0 - 0.18, fy, nZBack - 0.24, ww + 0.36, 0.32, null, colCream, { yaw: Math.PI });
    }
    // Top roof cornice
    addCorniceP(nStone, w.x0 - 0.24, 0.16 + w.h, nZFront + 0.32, ww + 0.48, 0.44, null, colCream);
    addCorniceP(nStone, w.x0 - 0.24, 0.16 + w.h, nZBack - 0.32, ww + 0.48, 0.44, null, colCream, { yaw: Math.PI });

    // Ground floor arcade along central promenade (+Z face of North block)
    const nBays = Math.max(3, Math.floor(ww / 3.8));
    const bayW = ww / nBays;
    addArcadeRowP(nStone, w.x0, 0.16, nZFront + 0.72, nBays, bayW, 4.1, 1.45, 0.58, colCantera);

    // Upper floor recessed windows & balconies on both +Z and -Z faces
    for (let s = 1; s < w.stories; s++) {
      const wy = 0.16 + s * 3.25 + 1.55;
      for (let b = 0; b < nBays; b++) {
        const bx = w.x0 + (b + 0.5) * bayW;
        const hasBalc = (s % 2 === 1 && b % 2 === wIdx % 2);
        addRecessedWindowZ(nStone, nGlass, nMetal, nGlow, bx, wy, nZFront, Math.min(2.1, bayW * 0.56), 1.95, 1, colCream, colDarkBronze, colGlassWarm, colAmberLight, hasBalc, 0.85, colDarkBronze);
        addRecessedWindowZ(nStone, nGlass, nMetal, nGlow, bx, wy, nZBack, Math.min(2.0, bayW * 0.54), 1.85, -1, colCream, colDarkBronze, colGlassWarm, colAmberLight, false);
        // Pilaster strips between bays
        if (b < nBays - 1) {
          addBoxP(nAccent, w.x0 + (b + 1) * bayW, wy, nZFront + 0.10, 0.26, 3.05, 0.20, shadeColor(w.accent, 0.88));
        }
      }
    }
    // Ground floor storefronts inside arcade
    for (let b = 0; b < nBays; b++) {
      const bx = w.x0 + (b + 0.5) * bayW;
      addRecessedWindowZ(nStone, nGlass, nMetal, nGlow, bx, 2.05, nZFront - 0.02, bayW * 0.68, 2.75, 1, colCantera, colDarkBronze, colGlassWarm, colAmberLight, false);
    }
  });
  // Side windows on West & East elevations of North block
  for (let z = nZBack + 4.5; z <= nZFront - 4.5; z += 5.2) {
    for (let s = 1; s < 4; s++) {
      const wy = 0.16 + s * 3.25 + 1.55;
      addRecessedWindowX(nStone, nGlass, nMetal, nGlow, -26.5, wy, z, 2.0, 1.85, -1, colCream, colDarkBronze, colGlassWarm, colAmberLight);
    }
    for (let s = 1; s < 3; s++) {
      const wy = 0.16 + s * 3.25 + 1.55;
      addRecessedWindowX(nStone, nGlass, nMetal, nGlow, 26.5, wy, z, 2.0, 1.85, 1, colCream, colDarkBronze, colGlassWarm, colAmberLight);
    }
  }

  // =========================================================================
  // 6. SOUTH FACADE BLOCK STEPPED (Z: +5.5 .. +31.0, X: -26.5 .. +26.5)
  //    CRITICAL: TRUE HOLLOW WALKABLE OPENING at X: [-2.6, +2.6], Y: [0.16, 4.56]
  //    connecting +Z Av. Beethoven frontage cleanly through vestibule!
  // =========================================================================
  const sZFront = 31.0; // Av. Beethoven street frontage (+Z)
  const sZBack = 5.5;
  const sDepth = sZFront - sZBack; // 25.5m
  const sZMid = (sZFront + sZBack) * 0.5;
  const portalHalfW = 2.6; // Total clear width = 5.2m >= 2.8m
  const portalH = 4.4;     // Total clear height = 4.4m >= 3.4m
  const vestDepth = 7.5;   // Hollow vestibule depth = 7.5m >= 4.8m

  // Left (West) wing mass: X: -26.5 .. -2.6 (width = 23.9m)
  const swLeftW = 23.9;
  const swLeftCx = -14.55;
  addBoxP(sFacade, swLeftCx, 0.16 + 12.8 * 0.5, sZMid, swLeftW, 12.8, sDepth, colWarmStuccoB, { uvScale: 0.22 });
  addBoxP(sStone, swLeftCx, 0.16 + 0.42, sZMid, swLeftW + 0.24, 0.84, sDepth + 0.24, colCantera);

  // Right (East) wing mass: X: +2.6 .. +26.5 (width = 23.9m)
  const swRightW = 23.9;
  const swRightCx = 14.55;
  addBoxP(sFacade, swRightCx, 0.16 + 10.2 * 0.5, sZMid, swRightW, 10.2, sDepth, colWarmStuccoA, { uvScale: 0.22 });
  addBoxP(sStone, swRightCx, 0.16 + 0.42, sZMid, swRightW + 0.24, 0.84, sDepth + 0.24, colCantera);

  // Center bridge OVER the hollow entrance vestibule (Y >= 0.16 + 4.4 = 4.56m)
  // Rear solid section behind vestibule (Z: 5.5 .. 23.5) closes the corridor cleanly above ground
  addBoxP(sFacade, 0, 0.16 + 15.2 * 0.5, (sZBack + (sZFront - vestDepth)) * 0.5, portalHalfW * 2, 15.2, sDepth - vestDepth, colWarmStuccoC, { uvScale: 0.22 });
  // Upper transom/bridge spanning directly ABOVE the hollow opening (Z: 23.5 .. 31.0, Y: 4.56 .. 15.36)
  const bridgeH = 15.2 - portalH;
  addBoxP(sFacade, 0, 0.16 + portalH + bridgeH * 0.5, sZFront - vestDepth * 0.5, portalHalfW * 2, bridgeH, vestDepth, colWarmStuccoC, { uvScale: 0.22 });

  // Horizontal cornices on Left & Right wings (NEVER crossing portal opening below Y=4.56!)
  for (let s = 1; s < 4; s++) {
    const fy = 0.16 + s * 3.2;
    addCorniceP(sStone, -26.7, fy, sZFront + 0.22, 24.1, 0.30, null, colCream);
    addCorniceP(sStone, -26.7, fy, sZBack - 0.22, 24.1, 0.30, null, colCream, { yaw: Math.PI });
  }
  for (let s = 1; s < 3; s++) {
    const fy = 0.16 + s * 3.2;
    addCorniceP(sStone, 2.6, fy, sZFront + 0.22, 24.1, 0.30, null, colCream);
    addCorniceP(sStone, 2.6, fy, sZBack - 0.22, 24.1, 0.30, null, colCream, { yaw: Math.PI });
  }
  // Upper center tower cornice (well above portal at Y=6.4, 9.6, 12.8, 15.36)
  for (const fy of [6.56, 9.76, 12.96, 15.36]) {
    addCorniceP(sStone, -2.75, fy, sZFront + 0.26, 5.5, 0.38, null, colCream);
  }
  // Top roof cornices for left & right wings
  addCorniceP(sStone, -26.75, 0.16 + 12.8, sZFront + 0.30, 24.15, 0.42, null, colCream);
  addCorniceP(sStone, 2.6, 0.16 + 10.2, sZFront + 0.30, 24.15, 0.42, null, colCream);

  // Upper windows on center tower above entrance_main
  for (const wy of [7.95, 11.15, 14.05]) {
    addRecessedWindowZ(sStone, sGlass, sMetal, sGlow, 0, wy, sZFront, 3.0, 2.15, 1, colCream, colDarkBronze, colGlassWarm, colAmberLight, wy < 12, 0.90, colDarkBronze);
  }

  // Left wing windows, balconies & retail awnings facing Av. Beethoven (+Z)
  for (let b = 0; b < 5; b++) {
    const bx = -24.1 + b * 4.75;
    // Ground floor retail glazing + forest green awning
    addRecessedWindowZ(sStone, sGlass, sMetal, sGlow, bx, 2.1, sZFront, 3.3, 2.85, 1, colCantera, colDarkBronze, colGlassWarm, colAmberLight, false);
    addBoxP(sGreen, bx, 3.82, sZFront + 0.92, 3.6, 0.22, 1.75, b % 2 === 0 ? colDeepGreen : shadeColor(colTerracotta, 0.85));
    // Upper stories
    for (let s = 1; s < 4; s++) {
      const wy = 0.16 + s * 3.2 + 1.52;
      addRecessedWindowZ(sStone, sGlass, sMetal, sGlow, bx, wy, sZFront, 2.15, 1.92, 1, colCream, colDarkBronze, colGlassWarm, colAmberLight, s === 1 || (s === 2 && b % 2 === 0), 0.85, colDarkBronze);
      addRecessedWindowZ(sStone, sGlass, sMetal, sGlow, bx, wy, sZBack, 2.10, 1.85, -1, colCream, colDarkBronze, colGlassWarm, colAmberLight, false);
    }
    // Vertical terracotta accent pilaster
    addBoxP(sAccent, bx + 2.38, 6.5, sZFront + 0.10, 0.28, 12.2, 0.20, shadeColor(colTerracotta, 0.88));
  }

  // Right wing windows, balconies & retail awnings facing Av. Beethoven (+Z)
  for (let b = 0; b < 5; b++) {
    const bx = 5.1 + b * 4.75;
    addRecessedWindowZ(sStone, sGlass, sMetal, sGlow, bx, 2.1, sZFront, 3.3, 2.85, 1, colCantera, colDarkBronze, colGlassWarm, colAmberLight, false);
    addBoxP(sGreen, bx, 3.82, sZFront + 0.92, 3.6, 0.22, 1.75, b % 2 === 1 ? colDeepGreen : shadeColor(colTerracotta, 0.85));
    for (let s = 1; s < 3; s++) {
      const wy = 0.16 + s * 3.2 + 1.52;
      addRecessedWindowZ(sStone, sGlass, sMetal, sGlow, bx, wy, sZFront, 2.15, 1.92, 1, colCream, colDarkBronze, colGlassWarm, colAmberLight, s === 1, 0.85, colDarkBronze);
      addRecessedWindowZ(sStone, sGlass, sMetal, sGlow, bx, wy, sZBack, 2.10, 1.85, -1, colCream, colDarkBronze, colGlassWarm, colAmberLight, false);
    }
    addBoxP(sAccent, bx - 2.38, 5.2, sZFront + 0.10, 0.28, 9.6, 0.20, shadeColor(colTerracotta, 0.88));
  }

  // Side windows on West & East elevations of South block
  for (let z = sZBack + 4.0; z <= sZFront - 4.0; z += 5.0) {
    for (let s = 1; s < 4; s++) {
      addRecessedWindowX(sStone, sGlass, sMetal, sGlow, -26.5, 0.16 + s * 3.2 + 1.52, z, 2.0, 1.85, -1, colCream, colDarkBronze, colGlassWarm, colAmberLight);
    }
    for (let s = 1; s < 3; s++) {
      addRecessedWindowX(sStone, sGlass, sMetal, sGlow, 26.5, 0.16 + s * 3.2 + 1.52, z, 2.0, 1.85, 1, colCream, colDarkBronze, colGlassWarm, colAmberLight);
    }
  }

  // =========================================================================
  // 7. ENTRANCE_MAIN (True hollow walkable portal facing +Z Av. Beethoven)
  // =========================================================================
  // Fluted paired stone jamb pilasters framing opening at X = ±2.82
  for (const sx of [-1, 1]) {
    const px = sx * (portalHalfW + 0.28);
    // Pilaster base plinth
    addBoxP(enStone, px, 0.16 + 0.38, sZFront + 0.28, 0.72, 0.76, 0.78, shadeColor(colCantera, 0.90));
    // Fluted column shaft
    addCylP(enStone, px, 0.92, sZFront + 0.32, 0.26, 0.24, portalH - 0.88, 12, colCream, { flutes: 12, rings: 2 });
    // Column capital
    addBoxP(enStone, px, 0.16 + portalH - 0.08, sZFront + 0.32, 0.68, 0.26, 0.70, shadeColor(colCream, 1.05));
    // Side flanking deep green signage pilaster accent
    addBoxP(enAccent, sx * (portalHalfW + 0.82), 0.16 + portalH * 0.5, sZFront + 0.16, 0.28, portalH, 0.24, colDeepGreen);
  }
  // Sculpted architrave lintel & header band above opening (Y >= 4.56m)
  addBoxP(enStone, 0, 0.16 + portalH + 0.30, sZFront + 0.34, portalHalfW * 2 + 1.75, 0.60, 0.82, colCantera);
  addArchP(enStone, 0, 0.16 + portalH - 0.15, sZFront + 0.28, portalHalfW * 2 - 0.2, 1.15, 0.58, 0.38, 14, shadeColor(colCream, 1.02));
  // Cantilevered architectural marquee canopy (Z: 31.0 .. 34.3)
  addBoxP(enMetal, 0, 0.16 + portalH + 0.20, sZFront + 1.65, portalHalfW * 2 + 1.9, 0.26, 3.3, colDarkBronze);
  // Warm amber fascia edge band on canopy
  addBoxP(enAccent, 0, 0.16 + portalH + 0.20, sZFront + 3.31, portalHalfW * 2 + 1.92, 0.18, 0.06, colAmberOrange);
  // Diagonal steel tie-rods supporting canopy
  for (const sx of [-1, 1]) {
    const mbTie = enMetal.get(80);
    mbTie.addTube([
      [sx * (portalHalfW + 0.35), 0.16 + portalH + 1.95, sZFront + 0.10],
      [sx * (portalHalfW + 0.35), 0.16 + portalH + 0.28, sZFront + 2.85],
    ], 0.036, 8, colDarkBronze);
  }
  // Recessed warm amber soffit downlights under canopy
  for (let lx = -2.2; lx <= 2.2; lx += 1.46) {
    addCylP(enGlow, lx, 0.16 + portalH + 0.04, sZFront + 1.85, 0.16, 0.16, 0.04, 10, colAmberLight);
  }

  // Hollow Walkable Interior Vestibule (X: -2.6..+2.6, Z: 23.5..31.0, Y: 0.16..4.56m)
  // Raised warm polished stone floor strip inside vestibule
  addBoxP(enStone, 0, 0.17, sZFront - vestDepth * 0.5, portalHalfW * 2, 0.02, vestDepth, shadeColor(colCream, 0.92));
  // Brass/bronze threshold bar at entrance
  addBoxP(enMetal, 0, 0.184, sZFront, portalHalfW * 2, 0.015, 0.18, colTerracotta);
  // Paneled interior left & right vestibule walls
  for (const sx of [-1, 1]) {
    const wx = sx * (portalHalfW - 0.08);
    addBoxP(enFacade, wx, 0.16 + portalH * 0.5, sZFront - vestDepth * 0.5, 0.16, portalH, vestDepth, shadeColor(colWarmStuccoA, 0.92));
    // Interior wall vertical pilasters + warm cove sconces
    for (let z = sZFront - 1.5; z >= sZFront - vestDepth + 1.2; z -= 2.4) {
      addBoxP(enStone, wx - sx * 0.10, 0.16 + portalH * 0.5, z, 0.10, portalH - 0.2, 0.24, colCantera);
      addBoxP(enGlow, wx - sx * 0.15, 2.55, z, 0.05, 0.42, 0.18, colAmberLight);
    }
  }
  // Rear wall closing vestibule at Z = 23.5 with framed bronze double-door glazing accent
  addBoxP(enGlass, 0, 0.16 + 1.85, sZFront - vestDepth + 0.08, 3.6, 3.4, 0.08, colGlassWarm);
  addBoxP(enMetal, 0, 0.16 + 1.85, sZFront - vestDepth + 0.12, 0.12, 3.4, 0.10, colDarkBronze);
  addBoxP(enMetal, 0, 0.16 + 3.55, sZFront - vestDepth + 0.12, 3.8, 0.14, 0.12, colDarkBronze);
  // Coffered vestibule ceiling ribs + warm amber cove strips
  for (let z = sZFront - 0.8; z >= sZFront - vestDepth + 0.6; z -= 1.6) {
    addBoxP(enStone, 0, 0.16 + portalH - 0.12, z, portalHalfW * 2 - 0.1, 0.24, 0.22, colCantera);
  }
  addBoxP(enGlow, 0, 0.16 + portalH - 0.04, sZFront - vestDepth * 0.5, 0.65, 0.04, vestDepth - 0.8, colAmberLight);

  // =========================================================================
  // 8. TERRACOTTA & WHITE AZOTEAS / PARAPETS (All stepped roofs)
  // =========================================================================
  const roofZones = [
    // North block wings
    { cx: -18.0, cz: nZMid, wx: 17.0, dz: nDepth, y: 0.16 + 13.6, skirt: true },
    { cx: 0.0, cz: nZMid, wx: 19.0, dz: nDepth, y: 0.16 + 16.4, skirt: false },
    { cx: 18.0, cz: nZMid, wx: 17.0, dz: nDepth, y: 0.16 + 10.6, skirt: true },
    // South block wings + center tower
    { cx: -14.55, cz: sZMid, wx: 23.9, dz: sDepth, y: 0.16 + 12.8, skirt: true },
    { cx: 14.55, cz: sZMid, wx: 23.9, dz: sDepth, y: 0.16 + 10.2, skirt: true },
    { cx: 0.0, cz: sZMid, wx: 5.2, dz: sDepth, y: 0.16 + 15.2, skirt: false },
  ];

  roofZones.forEach((rz, idx) => {
    // Elastomeric reflective white/cream roof slab
    addBoxP(azMembrane, rz.cx, rz.y + 0.08, rz.cz, rz.wx - 0.2, 0.16, rz.dz - 0.2, colRoofMembrane, { uvScale: 0.15 });
    // Continuous perimeter parapets with stone coping caps
    const ph = 0.88;
    const pt = 0.34;
    addBoxP(azStone, rz.cx, rz.y + ph * 0.5, rz.cz + rz.dz * 0.5 - pt * 0.5, rz.wx, ph, pt, colCream);
    addBoxP(azStone, rz.cx, rz.y + ph * 0.5, rz.cz - rz.dz * 0.5 + pt * 0.5, rz.wx, ph, pt, colCream);
    addBoxP(azStone, rz.cx - rz.wx * 0.5 + pt * 0.5, rz.y + ph * 0.5, rz.cz, pt, ph, rz.dz, colCream);
    addBoxP(azStone, rz.cx + rz.wx * 0.5 - pt * 0.5, rz.y + ph * 0.5, rz.cz, pt, ph, rz.dz, colCream);
    // Coping cap trim
    addBoxP(azTile, rz.cx, rz.y + ph + 0.05, rz.cz + rz.dz * 0.5 - pt * 0.5, rz.wx + 0.14, 0.10, pt + 0.14, colClayTile);
    addBoxP(azTile, rz.cx, rz.y + ph + 0.05, rz.cz - rz.dz * 0.5 + pt * 0.5, rz.wx + 0.14, 0.10, pt + 0.14, colClayTile);
    // Terracotta pitched tile accent mansard / penthouse roof on select wings
    if (rz.skirt && idx < 4) {
      addPitchedRoofP(azTile, rz.cx, rz.y + 0.16, rz.cz - rz.dz * 0.26, Math.min(8.5, rz.wx * 0.48), 1.35, 6.2, colClayTile);
    }
    // Skylight frame on wider roofs
    if (rz.wx >= 14) {
      const sw = 4.6;
      const sd = 6.2;
      addBoxP(azMetal, rz.cx, rz.y + 0.36, rz.cz + rz.dz * 0.18, sw, 0.42, sd, colDarkBronze);
      addBoxP(azGlass, rz.cx, rz.y + 0.60, rz.cz + rz.dz * 0.18, sw - 0.3, 0.14, sd - 0.3, colGlassWarm);
      for (let m = -1.6; m <= 1.6; m += 1.06) {
        addBoxP(azMetal, rz.cx + m, rz.y + 0.68, rz.cz + rz.dz * 0.18, 0.08, 0.08, sd - 0.2, colDarkBronze);
      }
      // Screened HVAC unit
      addHvacEnclosure(azMetal, azStone, rz.cx - rz.wx * 0.26, rz.y + 0.16, rz.cz + rz.dz * 0.08, 3.8, 1.55, 2.8, colDarkBronze, colWarmStone);
      // Pair of tinacos
      addTinaco(azStone, azMetal, rz.cx + rz.wx * 0.30, rz.y + 0.16, rz.cz + rz.dz * 0.28, colCantera, colTinaco);
      addTinaco(azStone, azMetal, rz.cx + rz.wx * 0.30 - 1.55, rz.y + 0.16, rz.cz + rz.dz * 0.28, colCantera, colTinaco);
      // Solar heater array
      addSolarHeater(azMetal, azGlass, azMembrane, rz.cx - 1.8, rz.y + 0.16, rz.cz - rz.dz * 0.04, 0);
      addSolarHeater(azMetal, azGlass, azMembrane, rz.cx + 0.8, rz.y + 0.16, rz.cz - rz.dz * 0.04, 0);
    }
  });

  // =========================================================================
  // 9. STREETLAMPS, BOLLARDS, BENCHES & SIGNAGE
  // =========================================================================
  // Perimeter streetlamps
  const lampSpecs = [
    // South Av. Beethoven frontage facing street (+Z)
    { x: -26.0, z: 36.2, yaw: Math.PI * 0.5 },
    { x: -10.5, z: 36.2, yaw: Math.PI * 0.5 },
    { x: 10.5, z: 36.2, yaw: Math.PI * 0.5 },
    { x: 26.0, z: 36.2, yaw: Math.PI * 0.5 },
    // West sidewalk
    { x: -29.4, z: 15.0, yaw: Math.PI },
    { x: -29.4, z: -13.0, yaw: Math.PI },
    // East sidewalk
    { x: 29.4, z: 15.0, yaw: 0 },
    { x: 29.4, z: -13.0, yaw: 0 },
    // Central promenade
    { x: -10.0, z: 1.8, yaw: -Math.PI * 0.5 },
    { x: 10.0, z: 1.8, yaw: -Math.PI * 0.5 },
  ];
  lampSpecs.forEach((l) => addStreetlamp(sfMetal, sfGlow, l.x, 0.16, l.z, l.yaw, colDarkBronze, colAmberLight));

  // Protective bollards along entrance_main plaza apron & corners
  for (let bx = -5.2; bx <= 5.2; bx += 2.6) {
    if (Math.abs(bx) < 0.2) continue;
    addBollard(sfStone, sfMetal, sfGlow, bx, 0.16, 36.4, colCantera, colDarkBronze, colAmberLight);
  }
  for (const cx of [-27.2, 27.2]) {
    addBollard(sfStone, sfMetal, sfGlow, cx, 0.16, 36.2, colCantera, colDarkBronze, colAmberLight);
    addBollard(sfStone, sfMetal, sfGlow, cx, 0.16, -40.2, colCantera, colDarkBronze, colAmberLight);
  }

  // Benches along South plaza & central promenade
  for (const bx of [-18.5, -10.5, 10.5, 18.5]) {
    addBench(sfWood, sfMetal, bx, 0.16, 32.8, Math.PI, colWood, colDarkBronze);
  }
  for (const bx of [-12.0, -4.0, 4.0, 12.0]) {
    addBench(sfWood, sfMetal, bx, 0.16, -2.2, 0, colWood, colDarkBronze);
  }

  // Wayfinding monolith totem & Av. Beethoven street sign
  const addTotem = (cx, cz, yaw) => {
    addBoxP(sfStone, cx, 0.16 + 0.22, cz, 1.05, 0.44, 0.44, colCantera, { yaw });
    addBoxP(sfGreen, cx, 0.16 + 1.55, cz, 0.88, 2.25, 0.22, colDeepGreen, { yaw });
    addBoxP(sfWood, cx, 0.16 + 2.52, cz, 0.90, 0.16, 0.24, colAmberOrange, { yaw });
    addBoxP(sfGlow, cx, 0.16 + 1.85, cz, 0.62, 0.10, 0.25, colAmberLight, { yaw });
  };
  addTotem(-4.4, 34.0, 0);
  addTotem(4.4, 34.0, 0);

  // Street name pole at SW corner (Av. Beethoven)
  addCylP(sfMetal, -27.2, 0.16, 34.8, 0.06, 0.055, 3.15, 8, colDarkBronze);
  addBoxP(sfGreen, -26.55, 3.12, 34.8, 1.35, 0.28, 0.08, colDeepGreen);
  addBoxP(sfStone, -26.55, 3.12, 34.84, 1.24, 0.18, 0.02, colCream);

  // =========================================================================
  // 10. ASSEMBLE SCENE GRAPH & EXPORT GLB + MANIFEST
  // =========================================================================
  const nonRootParts = [
    { name: "Sidewalk_Banqueta_016m_BeveledCurb", grp: grpSidewalk },
    { name: "Wheelchair_Tactile_Corner_Ramps", grp: grpRamps },
    { name: "Recessed_Driveway_Aprons", grp: grpDriveways },
    { name: "OffAsphalt_TreePits_Jacaranda_Primavera", grp: grpTrees },
    { name: "North_Facade_Block_Stepped", grp: grpNorth },
    { name: "South_Facade_Block_Stepped", grp: grpSouth },
    { name: "entrance_main", grp: grpEntrance },
    { name: "Terracotta_White_Azoteas_Parapets", grp: grpAzoteas },
    { name: "Streetlamps_Bollards_Signage", grp: grpStreetFurn },
  ];

  const childNodeIndices = nonRootParts.map(({ name, grp }) =>
    scene.addNode({ name, mesh: grp.index })
  );

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...nonRootParts.map((p) => p.name)],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: sZFront,
        widthM: portalHalfW * 2,
        heightM: portalH,
        hollowDepthM: vestDepth,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[BUILD OK] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.kb} KB | ${stats.nodes} nodes | minY=${stats.bboxMin[1]}m | maxY=${stats.bboxMax[1]}m`
  );
}

buildC88();
