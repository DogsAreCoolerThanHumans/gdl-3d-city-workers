#!/usr/bin/env node
/**
 * Wave-6 Interior Shard Builder: I30
 * Estacion SITEUR Plaza Patria L3 Pasarela (Zapopan / Guadalajara)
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
const SHARD_ID = "I30";
const BUILDER_NAME = "build_I30.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Patria";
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

function addNormQuad(mb, p0, p1, p2, p3, rgba, opts = {}) {
  const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
  const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-8) return;
  mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
}

/**
 * Add a curved structural arch rib in the YZ plane at X = cx (spanning z0..z1),
 * rising from yBase at ends to yCrown at center.
 */
function addCurvedRibYZ(pool, cx, z0, z1, yBase, yCrown, ribW, ribH, segs, rgba, opts = {}) {
  const zMid = (z0 + z1) * 0.5;
  const halfSpan = (z1 - z0) * 0.5;
  const rise = yCrown - yBase;
  const hw = ribW * 0.5;
  const mb = pool.get((segs + 1) * 16 + 32);

  const rings = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const u = t * 2 - 1; // -1..1
    const z = zMid + u * halfSpan;
    const archCurve = Math.sqrt(Math.max(0, 1 - u * u * 0.96));
    const yBot = yBase + rise * archCurve * 0.85;
    const dydu = rise * 0.85 * (-0.96 * u) / Math.max(0.18, archCurve);
    const dzdu = halfSpan;
    const tLen = Math.hypot(dzdu, dydu) || 1;
    const nz = -dydu / tLen;
    const ny = dzdu / tLen;
    const localH = ribH * (1.0 + 0.18 * (1.0 - archCurve));

    rings.push({
      bl: [cx - hw, yBot, z],
      br: [cx + hw, yBot, z],
      tr: [cx + hw, yBot + ny * localH, z + nz * localH],
      tl: [cx - hw, yBot + ny * localH, z + nz * localH],
    });
  }

  for (let i = 0; i < segs; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    addNormQuad(mb, a.bl, a.br, b.br, b.bl, shadeColor(rgba, 0.92), opts); // soffit
    addNormQuad(mb, a.tl, b.tl, b.tr, a.tr, rgba, opts); // top
    addNormQuad(mb, a.bl, b.bl, b.tl, a.tl, shadeColor(rgba, 0.97), opts); // -X side
    addNormQuad(mb, a.br, a.tr, b.tr, b.br, shadeColor(rgba, 0.97), opts); // +X side
  }
  const r0 = rings[0];
  const r1 = rings[segs];
  addNormQuad(mb, r0.bl, r0.tl, r0.tr, r0.br, shadeColor(rgba, 0.9), opts);
  addNormQuad(mb, r1.bl, r1.br, r1.tr, r1.tl, shadeColor(rgba, 0.9), opts);
}

/**
 * Add a curved structural arch rib in the XY plane at Z = cz (spanning x0..x1),
 * useful for portals, transverse skylights, and colonnade arches.
 */
function addCurvedBeamXY(pool, x0, x1, cz, yBase, yCrown, beamD, beamH, segs, rgba, opts = {}) {
  const xMid = (x0 + x1) * 0.5;
  const halfSpan = (x1 - x0) * 0.5;
  const rise = yCrown - yBase;
  const hd = beamD * 0.5;
  const mb = pool.get((segs + 1) * 16 + 32);

  const rings = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const u = t * 2 - 1;
    const x = xMid + u * halfSpan;
    const archCurve = 1.0 - u * u;
    const yBot = yBase + rise * archCurve;
    rings.push({
      bf: [x, yBot, cz + hd],
      bb: [x, yBot, cz - hd],
      tb: [x, yBot + beamH, cz - hd],
      tf: [x, yBot + beamH, cz + hd],
    });
  }

  for (let i = 0; i < segs; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    addNormQuad(mb, a.bb, a.bf, b.bf, b.bb, shadeColor(rgba, 0.9), opts);
    addNormQuad(mb, a.tf, b.tf, b.tb, a.tb, rgba, opts);
    addNormQuad(mb, a.bf, b.bf, b.tf, a.tf, shadeColor(rgba, 0.98), opts);
    addNormQuad(mb, a.bb, a.tb, b.tb, b.bb, shadeColor(rgba, 0.96), opts);
  }
  addNormQuad(mb, rings[0].bb, rings[0].tb, rings[0].tf, rings[0].bf, rgba, opts);
  addNormQuad(mb, rings[segs].bb, rings[segs].bf, rings[segs].tf, rings[segs].tb, rgba, opts);
}

/**
 * Add a detailed cylindrical bollard resting at y0.
 */
function addBollard(poolSteel, poolGlow, x, y0, z, height = 0.88, colSteel, colGlow) {
  const mb = poolSteel.get(320);
  mb.addCylinder(x, y0, z, 0.11, 0.11, 0.12, 12, shadeColor(colSteel, 0.85), { groundY: y0 });
  mb.addCylinder(x, y0 + 0.12, z, 0.085, 0.078, height - 0.24, 12, colSteel, { groundY: y0 });
  mb.addCylinder(x, y0 + height - 0.06, z, 0.084, 0.068, 0.06, 12, shadeColor(colSteel, 1.08), { groundY: y0 });
  const mg = poolGlow.get(160);
  mg.addCylinder(x, y0 + height - 0.13, z, 0.082, 0.082, 0.07, 12, colGlow, { groundY: y0, aoStrength: 0.05 });
}

/**
 * Add a warm streetlamp on the Av. Patria sidewalk apron.
 */
function addStreetLamp(poolSteel, poolGlow, x, y0, z, armDirZ, colSteel, colGlow) {
  const ms = poolSteel.get(600);
  ms.addCylinder(x, y0, z, 0.22, 0.18, 0.28, 12, shadeColor(colSteel, 0.82), { groundY: y0 });
  ms.addCylinder(x, y0 + 0.28, z, 0.11, 0.075, 4.9, 10, colSteel, { groundY: y0 });
  ms.addRing(x, y0 + 0.28, z, 0.11, 0.16, 0.08, 12, shadeColor(colSteel, 1.1), { groundY: y0 });
  ms.addBox(x, y0 + 5.15, z + armDirZ * 0.55, 0.11, 0.11, 1.25, colSteel, { groundY: y0 });
  ms.addBox(x, y0 + 5.18, z + armDirZ * 1.1, 0.34, 0.10, 0.58, shadeColor(colSteel, 0.9), { groundY: y0 });
  const mg = poolGlow.get(160);
  mg.addBox(x, y0 + 5.10, z + armDirZ * 1.1, 0.26, 0.05, 0.46, colGlow, { groundY: y0, aoStrength: 0.05 });
}

/**
 * Add a sculpted parota-wood and steel passenger bench.
 */
function addBench(poolWood, poolSteel, cx, y0, cz, length = 2.6, yaw = 0, colWood, colSteel) {
  const mw = poolWood.get(512);
  const ms = poolSteel.get(512);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // Seat slats
  for (let i = 0; i < 4; i++) {
    const lz = -0.22 + i * 0.145;
    const p = xform(0, 0.46, lz);
    mw.addBox(p[0], p[1], p[2], length, 0.055, 0.115, i % 2 === 0 ? colWood : shadeColor(colWood, 0.93), { yaw, groundY: y0 });
  }
  // Backrest slats
  for (let i = 0; i < 3; i++) {
    const ly = 0.64 + i * 0.135;
    const lz = -0.27 - i * 0.025;
    const p = xform(0, ly, lz);
    mw.addBox(p[0], p[1], p[2], length - 0.08, 0.095, 0.045, i % 2 === 0 ? shadeColor(colWood, 1.03) : colWood, { yaw, groundY: y0 });
  }
  // Sculpted steel legs & armrests
  const legXs = [-length * 0.42, 0, length * 0.42];
  for (let i = 0; i < legXs.length; i++) {
    const lx = legXs[i];
    const pf = xform(lx, 0.22, 0.18);
    const pb = xform(lx, 0.22, -0.22);
    const pm = xform(lx, 0.41, -0.02);
    const pback = xform(lx, 0.72, -0.29);
    ms.addBox(pf[0], pf[1], pf[2], 0.065, 0.44, 0.065, colSteel, { yaw, groundY: y0 });
    ms.addBox(pb[0], pb[1], pb[2], 0.065, 0.44, 0.065, colSteel, { yaw, groundY: y0 });
    ms.addBox(pm[0], pm[1], pm[2], 0.07, 0.055, 0.50, colSteel, { yaw, groundY: y0 });
    ms.addBox(pback[0], pback[1], pback[2], 0.06, 0.56, 0.055, colSteel, { yaw, groundY: y0 });
    if (i !== 1) {
      const pa = xform(lx, 0.62, -0.02);
      ms.addBox(pa[0], pa[1], pa[2], 0.06, 0.045, 0.48, shadeColor(colSteel, 1.08), { yaw, groundY: y0 });
    }
  }
}

/**
 * Add an open staircase with treads, twin stringers, landings, and handrails.
 * Runs from (cx, yStart, zStart) up to (cx, yEnd, zEnd).
 */
function addStairFlight(poolConcrete, poolSteel, poolGlow, cx, zStart, zEnd, yStart, yEnd, width, steps, colConc, colSteel, colGlow) {
  const dirZ = zEnd > zStart ? 1 : -1;
  const totalZ = Math.abs(zEnd - zStart);
  const stepD = totalZ / steps;
  const stepH = (yEnd - yStart) / steps;
  const mc = poolConcrete.get(steps * 180 + 400);
  const ms = poolSteel.get(steps * 120 + 600);
  const mg = poolGlow.get(steps * 40 + 160);

  for (let i = 0; i < steps; i++) {
    const zc = zStart + dirZ * (i + 0.5) * stepD;
    const yt = yStart + (i + 1) * stepH;
    const treadCol = i % 2 === 0 ? colConc : shadeColor(colConc, 0.96);
    // Open cantilevered concrete tread with slight nosing overhang
    mc.addBox(cx, yt - 0.055, zc, width, 0.11, stepD + 0.03, treadCol, { groundY: yStart });
    // Warm amber anti-slip safety nosing strip
    const zn = zc - dirZ * (stepD * 0.46);
    mg.addBox(cx, yt - 0.002, zn, width - 0.16, 0.014, 0.032, colGlow, { groundY: yStart, aoStrength: 0.04 });
  }

  // Twin sloped steel stringer beams
  const midZ = (zStart + zEnd) * 0.5;
  const midY = (yStart + yEnd) * 0.5 - 0.16;
  const slopeLen = Math.hypot(totalZ, yEnd - yStart);
  const sideXs = [cx - width * 0.44, cx + width * 0.44];
  for (const sx of sideXs) {
    const segs = 12;
    const pts = [];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      const sy = Math.max(yStart + 0.115, yStart + (yEnd - yStart) * t - 0.14);
      pts.push([sx, sy, zStart + (zEnd - zStart) * t]);
    }
    ms.addTube(pts, 0.11, 8, colSteel, { groundY: yStart });

    // Top handrail
    const railPts = pts.map((p) => [p[0] + (sx < cx ? -0.05 : 0.05), p[1] + 1.12, p[2]]);
    ms.addTube(railPts, 0.038, 10, shadeColor(colSteel, 1.15), { groundY: yStart });

    // Mid safety rails
    const midRail1 = pts.map((p) => [p[0] + (sx < cx ? -0.05 : 0.05), p[1] + 0.72, p[2]]);
    const midRail2 = pts.map((p) => [p[0] + (sx < cx ? -0.05 : 0.05), p[1] + 0.42, p[2]]);
    ms.addTube(midRail1, 0.018, 6, colSteel, { groundY: yStart });
    ms.addTube(midRail2, 0.018, 6, colSteel, { groundY: yStart });

    // Baluster posts
    const postCount = 8;
    for (let p = 0; p <= postCount; p++) {
      const t = p / postCount;
      const py = Math.max(yStart + 0.12, yStart + (yEnd - yStart) * t);
      const pz = zStart + (zEnd - zStart) * t;
      const px = sx + (sx < cx ? -0.05 : 0.05);
      ms.addCylinder(px, py - 0.12, pz, 0.028, 0.026, 1.12, 8, colSteel, { groundY: yStart });
    }
  }
  void midZ;
  void midY;
  void slopeLen;
}

/**
 * Add a horizontal guardrail segment along X or Z.
 */
function addGuardrailSegment(poolSteel, poolGlass, x0, z0, x1, z1, y0, height, posts, colSteel, colGlass) {
  const ms = poolSteel.get(posts * 120 + 200);
  const mg = poolGlass.get(80);
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const yaw = Math.atan2(-dz, dx);
  const mx = (x0 + x1) * 0.5;
  const mz = (z0 + z1) * 0.5;

  // Top handrail & bottom shoe channel
  ms.addBox(mx, y0 + height, mz, len + 0.04, 0.055, 0.07, shadeColor(colSteel, 1.14), { yaw, groundY: y0 });
  ms.addBox(mx, y0 + 0.08, mz, len, 0.09, 0.06, colSteel, { yaw, groundY: y0 });
  // Mid rail bar
  ms.addBox(mx, y0 + height * 0.52, mz, len, 0.032, 0.032, colSteel, { yaw, groundY: y0 });
  // Warm tinted glass infill panel
  mg.addBox(mx, y0 + height * 0.52, mz, len - 0.08, height - 0.24, 0.024, colGlass, { yaw, groundY: y0 });

  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const px = x0 + dx * t;
    const pz = z0 + dz * t;
    ms.addBox(px, y0 + height * 0.5, pz, 0.058, height, 0.058, colSteel, { groundY: y0 });
    ms.addBox(px, y0 + 0.025, pz, 0.12, 0.05, 0.12, shadeColor(colSteel, 0.85), { groundY: y0 });
  }
}

/**
 * Add a SITEUR Ticket Vending Machine (TVM) kiosk.
 */
function addTicketMachine(poolSteel, poolAccent, poolGlow, cx, y0, cz, yaw, colSteel, colOrange, colAmber) {
  const ms = poolSteel.get(360);
  const ma = poolAccent.get(200);
  const mg = poolGlow.get(160);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  const base = xf(0, 0.08, 0);
  ms.addBox(base[0], base[1], base[2], 0.92, 0.16, 0.68, shadeColor(colSteel, 0.78), { yaw, groundY: y0 });
  const body = xf(0, 1.02, -0.02);
  ms.addBox(body[0], body[1], body[2], 0.86, 1.72, 0.62, colSteel, { yaw, groundY: y0 });
  const top = xf(0, 1.94, 0.02);
  ma.addBox(top[0], top[1], top[2], 0.90, 0.16, 0.68, colOrange, { yaw, groundY: y0 });
  const screen = xf(0, 1.32, 0.305);
  mg.addBox(screen[0], screen[1], screen[2], 0.52, 0.40, 0.03, colAmber, { yaw, groundY: y0, aoStrength: 0.05 });
  const bezel = xf(0, 1.32, 0.295);
  ms.addBox(bezel[0], bezel[1], bezel[2], 0.60, 0.48, 0.025, shadeColor(colSteel, 0.65), { yaw, groundY: y0 });
  const slot = xf(0, 0.72, 0.31);
  ms.addBox(slot[0], slot[1], slot[2], 0.58, 0.20, 0.05, shadeColor(colSteel, 0.7), { yaw, groundY: y0 });
  const headerGlow = xf(0, 1.94, 0.365);
  mg.addBox(headerGlow[0], headerGlow[1], headerGlow[2], 0.76, 0.06, 0.02, colAmber, { yaw, groundY: y0, aoStrength: 0.04 });
}

/**
 * Add a warm-amber wayfinding / departure totem.
 */
function addWayfindingTotem(poolSteel, poolAccent, poolGlow, cx, y0, cz, yaw, colSteel, colOrange, colAmber) {
  const ms = poolSteel.get(320);
  const ma = poolAccent.get(160);
  const mg = poolGlow.get(160);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  const base = xf(0, 0.06, 0);
  ms.addBox(base[0], base[1], base[2], 0.96, 0.12, 0.42, shadeColor(colSteel, 0.78), { yaw, groundY: y0 });
  const core = xf(0, 1.48, 0);
  ms.addBox(core[0], core[1], core[2], 0.86, 2.74, 0.22, colSteel, { yaw, groundY: y0 });
  const band = xf(0, 2.66, 0);
  ma.addBox(band[0], band[1], band[2], 0.90, 0.32, 0.25, colOrange, { yaw, groundY: y0 });
  for (const sz of [0.118, -0.118]) {
    const scr = xf(0, 1.72, sz);
    mg.addBox(scr[0], scr[1], scr[2], 0.68, 1.18, 0.02, colAmber, { yaw, groundY: y0, aoStrength: 0.04 });
    const hdr = xf(0, 2.66, sz + (sz > 0 ? 0.015 : -0.015));
    mg.addBox(hdr[0], hdr[1], hdr[2], 0.72, 0.10, 0.018, colAmber, { yaw, groundY: y0, aoStrength: 0.04 });
  }
}

function buildI30() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I30_Estacion_SITEUR_Plaza_Patria_L3_Pasarela");

  // Strictly Zero-Blue Warm Jalisco PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Travertino_L3", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matFloorStone = scene.addMaterial("Piso_Recinto_Terrazo_L3", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
  });
  const matDarkSteel = scene.addMaterial("Acero_Estructural_Grafito", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matAccentOrange = scene.addMaterial("Senaletica_L3_Naranja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.42,
  });
  const matParotaWood = scene.addMaterial("Madera_Parota_Calida", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.58,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Templado_Ambar", {
    baseColorFactor: [0.46, 0.37, 0.26, 0.72],
    metallicFactor: 0.18,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Verde_Patria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("Luminaria_OLED_Ambar_L3", {
    baseColorFactor: [1.0, 0.82, 0.42, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.14],
    doubleSided: true,
  });
  const matOrangeGlow = scene.addMaterial("Luminaria_Naranja_SITEUR", {
    baseColorFactor: [1.0, 0.56, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.40, 0.04],
    doubleSided: true,
  });

  // Palette directly from WORK_QUEUE.json (Zero-Blue)
  const colLightConc = hexToLinear("#D9D4CC");
  const colWarmStone = hexToLinear("#C9C1B4");
  const colMidStone = hexToLinear("#8A847C");
  const colDarkSteel = hexToLinear("#4A4642");
  const colCharcoal = hexToLinear("#36322E");
  const colBronze = hexToLinear("#7D6044");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colGreen = hexToLinear("#2D6A4F");
  const colFoliageLight = hexToLinear("#408560");
  const colParota = hexToLinear("#8B5A32");
  const colBark = hexToLinear("#5C3D26");
  const colWarmGlass = hexToLinear("#B69C72", 0.55);

  const nodeMap = new Map();

  // Key spatial constants (1 unit = 1m, total target ~44x14x38m)
  const HALF_W = 20.5; // Interior enclosure outer wall X: -20.5..+20.5 (41m)
  const HALF_D = 14.2; // Interior enclosure outer wall Z: -14.2..+14.2 (28.4m)
  const WALL_T = 0.58;
  const WALL_H = 11.4;
  const MEZZ_Y = 5.2;
  const PLAZA_Z_MIN = 14.2;
  const PLAZA_Z_MAX = 18.8; // Av. Patria front apron to +18.8m
  const BACK_Z_MIN = -18.8; // Rear pasarela apron to -18.8m
  const FLOOR_TOP = 0.06; // Walkable slab sits from Y=0.000 to Y=0.060

  // ---------------------------------------------------------------------------
  // 1. Walkable_Floor_Slab_Y0 (plus raised 0.16m outer banquetas & tactile ramps)
  // ---------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const pStone = createPrimPool(grp, matFloorStone, "floor_stone");
    const pConc = createPrimPool(grp, matConcrete, "floor_conc");
    const pSteel = createPrimPool(grp, matDarkSteel, "floor_steel");
    const pTactile = createPrimPool(grp, matAccentOrange, "floor_tactile");

    // Main interior walkable concourse floor grid (base Y=0.000, top Y=0.060)
    const nx = 16;
    const nz = 12;
    const tileW = (HALF_W * 2) / nx;
    const tileD = (HALF_D * 2) / nz;
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const cx = -HALF_W + (ix + 0.5) * tileW;
        const cz = -HALF_D + (iz + 0.5) * tileD;
        const isCentralAisle = Math.abs(cx) < 4.2;
        const checker = (ix + iz) % 2 === 0;
        const col = isCentralAisle
          ? (checker ? shadeColor(colLightConc, 1.02) : shadeColor(colWarmStone, 1.0))
          : (checker ? shadeColor(colMidStone, 1.08) : shadeColor(colMidStone, 0.96));
        pStone.get(40).addBox(cx, FLOOR_TOP * 0.5, cz, tileW - 0.025, FLOOR_TOP, tileD - 0.025, col, { groundY: 0.0 });
      }
    }

    // Subtle brass/steel expansion joints across the central promenade
    for (const xj of [-4.2, 4.2, -10.5, 10.5]) {
      pSteel.get(40).addBox(xj, FLOOR_TOP + 0.003, 0, 0.055, 0.006, HALF_D * 2 - 1.2, colCharcoal, { groundY: 0.0 });
    }
    for (const zj of [-8.0, 0.0, 8.0]) {
      pSteel.get(40).addBox(0, FLOOR_TOP + 0.003, zj, HALF_W * 2 - 1.2, 0.006, 0.055, colCharcoal, { groundY: 0.0 });
    }

    // Recessed perimeter drainage grates along east/west interior edges
    for (const xg of [-19.4, 19.4]) {
      for (let z = -12; z <= 12; z += 1.6) {
        pSteel.get(160).addBox(xg, FLOOR_TOP + 0.002, z, 0.28, 0.012, 1.52, shadeColor(colCharcoal, 0.92), { groundY: 0.0 });
        for (let b = -3; b <= 3; b++) {
          pSteel.get(32).addBox(xg, FLOOR_TOP + 0.010, z + b * 0.2, 0.22, 0.01, 0.045, colDarkSteel, { groundY: 0.0 });
        }
      }
    }

    // Continuous tactile guidance strips from +Z entrance_main through to -Z portal
    for (const xt of [-1.4, 1.4]) {
      for (let z = -16.8; z <= 16.8; z += 0.45) {
        if (Math.abs(z) > 13.8 && Math.abs(z) < 14.6) continue;
        pTactile.get(40).addBox(xt, FLOOR_TOP + 0.008, z, 0.34, 0.016, 0.36, colAmber, { groundY: 0.0 });
      }
    }
    // Cross tactile branches toward east/west stairs
    for (const xs of [-1, 1]) {
      for (let x = 1.8; x <= 11.2; x += 0.45) {
        pTactile.get(40).addBox(xs * x, FLOOR_TOP + 0.008, 4.8, 0.36, 0.016, 0.34, colAmber, { groundY: 0.0 });
      }
    }

    // Outer Av. Patria raised sidewalk / banqueta (0.16m) left & right of entrance ramp
    const banqLenLeft = 17.6;
    const banqD = PLAZA_Z_MAX - PLAZA_Z_MIN;
    const banqCz = (PLAZA_Z_MIN + PLAZA_Z_MAX) * 0.5;
    for (const side of [-1, 1]) {
      const bx = side * (4.4 + banqLenLeft * 0.5);
      // Sidewalk slab resting at Y=0.000, top at Y=0.16
      pConc.get(160).addBox(bx, 0.08, banqCz, banqLenLeft, 0.16, banqD, colWarmStone, { groundY: 0.0 });
      // Beveled front curb along Av. Patria (+Z = 18.8)
      pConc.get(60).addBox(bx, 0.075, PLAZA_Z_MAX + 0.08, banqLenLeft, 0.15, 0.16, shadeColor(colLightConc, 0.94), { groundY: 0.0 });
      // Yellow tactile wheelchair corner curb ramp blocks
      const rampX = side * 4.9;
      pTactile.get(60).addBox(rampX, 0.164, PLAZA_Z_MAX - 0.55, 1.35, 0.014, 0.65, colAmber, { groundY: 0.0 });
      // Side perimeter walkway strips along X = ±20.5..±22.0
      pConc.get(80).addBox(side * 21.25, 0.08, 0, 1.5, 0.16, 37.6, colWarmStone, { groundY: 0.0 });
    }
    // Central flush pedestrian drop-off apron leading into entrance_main (Y=0.000..0.060)
    pStone.get(60).addBox(0, FLOOR_TOP * 0.5, banqCz, 8.8, FLOOR_TOP, banqD + 0.16, shadeColor(colLightConc, 1.03), { groundY: 0.0 });
    // Flush sloped approach curbs flanking the central apron
    for (const side of [-1, 1]) {
      pTactile.get(40).addBox(side * 4.25, 0.11, banqCz, 0.30, 0.10, banqD - 0.2, colAmber, { groundY: 0.0 });
    }

    // Rear (-Z) Plaza Patria pasarela connector apron
    pStone.get(60).addBox(0, FLOOR_TOP * 0.5, (BACK_Z_MIN - HALF_D) * 0.5, 8.4, FLOOR_TOP, Math.abs(BACK_Z_MIN) - HALF_D, shadeColor(colLightConc, 1.0), { groundY: 0.0 });
    for (const side of [-1, 1]) {
      pConc.get(60).addBox(side * 12.6, 0.08, (BACK_Z_MIN - HALF_D) * 0.5, 16.8, 0.16, Math.abs(BACK_Z_MIN) - HALF_D, colWarmStone, { groundY: 0.0 });
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // ---------------------------------------------------------------------------
  // 2. entrance_main (TRUE OPEN Av. Patria +Z portal, width=6.4m, height=4.6m, depth=6.2m)
  // ---------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("entrance_main");
    const pConc = createPrimPool(grp, matConcrete, "ent_conc");
    const pSteel = createPrimPool(grp, matDarkSteel, "ent_steel");
    const pOrange = createPrimPool(grp, matAccentOrange, "ent_orange");
    const pWood = createPrimPool(grp, matParotaWood, "ent_wood");
    const pGlow = createPrimPool(grp, matAmberGlow, "ent_glow");

    const portalW = 6.4; // -3.2..+3.2
    const portalH = 4.6; // 0.0..4.6
    const jambX = portalW * 0.5;
    const facadeZ = HALF_D;

    // Sculpted limestone/concrete portal jambs flanking the open doorway
    for (const side of [-1, 1]) {
      pConc.get(120).addBox(side * (jambX + 0.42), portalH * 0.5, facadeZ + 0.35, 0.84, portalH, 1.35, colLightConc, { groundY: 0.0 });
      // Inner bronze/steel reveal liner
      pSteel.get(80).addBox(side * (jambX + 0.03), portalH * 0.5, facadeZ, 0.10, portalH, 0.72, colDarkSteel, { groundY: 0.0 });
      // Vertical orange SITEUR identity fin
      pOrange.get(60).addBox(side * (jambX + 0.88), portalH * 0.54, facadeZ + 0.82, 0.18, portalH * 0.92, 0.48, colOrange, { groundY: 0.0 });
      // Outer cantilevered canopy support columns
      pSteel.get(180).addCylinder(side * (jambX + 1.05), 0.16, facadeZ + 3.4, 0.16, 0.14, 4.75, 14, colDarkSteel, { groundY: 0.16 });
      pSteel.get(80).addRing(side * (jambX + 1.05), 0.16, facadeZ + 3.4, 0.16, 0.28, 0.12, 14, colCharcoal, { groundY: 0.16 });
    }

    // Upper portal transom lintel & deep marquee canopy (leaves 0..4.6m completely HOLLOW!)
    pConc.get(80).addBox(0, portalH + 0.36, facadeZ + 0.35, portalW + 1.7, 0.72, 1.35, colLightConc, { groundY: 0.0 });
    // Deep cantilevered marquee projecting outward over Av. Patria (+Z = 14.2..18.2)
    pSteel.get(160).addBox(0, 5.06, facadeZ + 2.1, 10.6, 0.38, 4.1, colDarkSteel, { groundY: 0.0 });
    pOrange.get(80).addBox(0, 5.26, facadeZ + 4.14, 10.7, 0.48, 0.16, colOrange, { groundY: 0.0 });
    // Parota wood acoustic soffit slats underneath marquee
    for (let z = facadeZ + 0.4; z <= facadeZ + 3.85; z += 0.32) {
      pWood.get(40).addBox(0, 4.86, z, 9.8, 0.06, 0.16, colParota, { groundY: 0.0 });
    }
    // Warm amber linear marquee fascia glow strip
    pGlow.get(60).addBox(0, 5.04, facadeZ + 4.23, 9.6, 0.10, 0.04, colAmber, { groundY: 0.0, aoStrength: 0.04 });

    // Hollow walkable vestibule zone (interior depth 6.2m from Z=14.2 inward to Z=8.0)
    // Open side colonnade frames and warm overhead baffle ribs (ZERO blocking walls!)
    for (const zRib of [13.0, 11.4, 9.8, 8.2]) {
      pWood.get(40).addBox(0, 4.58, zRib, 6.6, 0.14, 0.22, colParota, { groundY: 0.0 });
      pGlow.get(40).addBox(0, 4.49, zRib, 5.4, 0.04, 0.08, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }
    // Vestibule side framing piers at X = ±3.8, Z = 8.2 (wide open circulation)
    for (const side of [-1, 1]) {
      pSteel.get(120).addBox(side * 3.8, 2.35, 8.2, 0.28, 4.6, 0.32, colDarkSteel, { groundY: 0.0 });
      pSteel.get(60).addBox(side * 3.8, 4.58, 11.1, 0.24, 0.22, 6.2, colDarkSteel, { groundY: 0.0 });
    }
    // Flush recessed threshold strip at Z = 14.2 (height 0.008m so walkable)
    pSteel.get(32).addBox(0, FLOOR_TOP + 0.004, facadeZ, portalW, 0.008, 0.42, colCharcoal, { groundY: 0.0 });

    // Decorative curved steel entry arch above marquee
    addCurvedBeamXY(pSteel, -4.6, 4.6, facadeZ + 3.85, 5.25, 6.35, 0.24, 0.18, 18, colDarkSteel, { groundY: 0.0 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // ---------------------------------------------------------------------------
  // 3. Perimeter_Walls_With_Open_Portals
  // ---------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const pConc = createPrimPool(grp, matConcrete, "wall_conc");
    const pSteel = createPrimPool(grp, matDarkSteel, "wall_steel");
    const pGlass = createPrimPool(grp, matWarmGlass, "wall_glass");
    const pOrange = createPrimPool(grp, matAccentOrange, "wall_orange");

    // Helper for a pierced wall panel along X (fixed Z)
    const addWindowBayX = (cx, cz, bayW, sillY, headY) => {
      const winH = headY - sillY;
      pConc.get(40).addBox(cx, sillY * 0.5, cz, bayW, sillY, WALL_T, colWarmStone, { groundY: 0.0 });
      pConc.get(40).addBox(cx, (headY + WALL_H) * 0.5, cz, bayW, WALL_H - headY, WALL_T, colLightConc, { groundY: 0.0 });
      pGlass.get(40).addBox(cx, sillY + winH * 0.5, cz, bayW - 0.16, winH - 0.12, 0.08, colWarmGlass, { groundY: 0.0 });
      // Steel mullions
      const mullions = 3;
      for (let m = 0; m <= mullions; m++) {
        const mx = cx - (bayW * 0.5) + (m / mullions) * bayW;
        pSteel.get(32).addBox(mx, sillY + winH * 0.5, cz, 0.09, winH, 0.16, colDarkSteel, { groundY: 0.0 });
      }
      pSteel.get(32).addBox(cx, sillY + 0.04, cz, bayW, 0.09, 0.24, colDarkSteel, { groundY: 0.0 });
      pSteel.get(32).addBox(cx, headY - 0.04, cz, bayW, 0.09, 0.24, colDarkSteel, { groundY: 0.0 });
      // Exterior vertical sun-shading fins (brise-soleil)
      const outDir = cz > 0 ? 1 : -1;
      for (let f = -2; f <= 2; f++) {
        pConc.get(32).addBox(cx + f * (bayW * 0.19), sillY + winH * 0.5, cz + outDir * 0.42, 0.08, winH + 0.15, 0.36, shadeColor(colMidStone, 1.05), { groundY: 0.0 });
      }
    };

    // +Z Front Facade (Av. Patria): split cleanly around X = -3.2..+3.2, Y = 0..4.6!
    // Upper transom wall above entrance_main (Y = 4.6..11.4)
    pConc.get(80).addBox(0, (4.6 + WALL_H) * 0.5, HALF_D, 6.4, WALL_H - 4.6, WALL_T, colLightConc, { groundY: 0.0 });
    pGlass.get(40).addBox(0, 8.2, HALF_D + 0.02, 5.4, 3.6, 0.08, colWarmGlass, { groundY: 0.0 });
    for (let m = -2; m <= 2; m++) {
      pSteel.get(32).addBox(m * 1.35, 8.2, HALF_D + 0.05, 0.09, 3.6, 0.18, colDarkSteel, { groundY: 0.0 });
    }
    // Left & Right front wall bays
    for (const side of [-1, 1]) {
      pConc.get(60).addBox(side * 4.45, WALL_H * 0.5, HALF_D, 2.5, WALL_H, WALL_T, colLightConc, { groundY: 0.0 });
      addWindowBayX(side * 8.6, HALF_D, 5.8, 1.2, 9.6);
      pConc.get(60).addBox(side * 12.6, WALL_H * 0.5, HALF_D, 2.2, WALL_H, WALL_T, colLightConc, { groundY: 0.0 });
      addWindowBayX(side * 16.4, HALF_D, 5.4, 1.2, 9.6);
      pConc.get(60).addBox(side * 19.8, WALL_H * 0.5, HALF_D, 1.4, WALL_H, WALL_T, colLightConc, { groundY: 0.0 });
      // Exterior orange identity band
      pOrange.get(40).addBox(side * 11.85, 10.65, HALF_D + 0.36, 17.3, 0.34, 0.14, colOrange, { groundY: 0.0 });
    }

    // -Z Rear Facade (Plaza Patria pasarela connector portal: X = -3.0..+3.0, Y = 0..4.4 OPEN!)
    pConc.get(80).addBox(0, (4.4 + WALL_H) * 0.5, -HALF_D, 6.0, WALL_H - 4.4, WALL_T, colLightConc, { groundY: 0.0 });
    pGlass.get(40).addBox(0, 8.0, -HALF_D - 0.02, 5.2, 3.8, 0.08, colWarmGlass, { groundY: 0.0 });
    for (const side of [-1, 1]) {
      pSteel.get(60).addBox(side * 3.05, 2.2, -HALF_D, 0.16, 4.4, 0.72, colDarkSteel, { groundY: 0.0 });
      pConc.get(60).addBox(side * 4.35, WALL_H * 0.5, -HALF_D, 2.7, WALL_H, WALL_T, colLightConc, { groundY: 0.0 });
      addWindowBayX(side * 8.6, -HALF_D, 5.8, 1.2, 9.6);
      pConc.get(60).addBox(side * 12.6, WALL_H * 0.5, -HALF_D, 2.2, WALL_H, WALL_T, colLightConc, { groundY: 0.0 });
      addWindowBayX(side * 16.4, -HALF_D, 5.4, 1.2, 9.6);
      pConc.get(60).addBox(side * 19.8, WALL_H * 0.5, -HALF_D, 1.4, WALL_H, WALL_T, colLightConc, { groundY: 0.0 });
      pOrange.get(40).addBox(side * 11.85, 10.65, -HALF_D - 0.36, 17.3, 0.34, 0.14, colOrange, { groundY: 0.0 });
    }

    // +X and -X Side Walls with OPEN side portals (Z = -2.4..+2.4, Y = 0..4.0 OPEN!)
    for (const side of [-1, 1]) {
      const wx = side * HALF_W;
      // Upper transom over open side portal
      pConc.get(60).addBox(wx, (4.0 + WALL_H) * 0.5, 0, WALL_T, WALL_H - 4.0, 4.8, colLightConc, { groundY: 0.0 });
      pSteel.get(40).addBox(wx, 4.05, 0, 0.74, 0.18, 4.8, colDarkSteel, { groundY: 0.0 });
      for (const zSide of [-1, 1]) {
        pSteel.get(40).addBox(wx, 2.0, zSide * 2.42, 0.74, 4.0, 0.16, colDarkSteel, { groundY: 0.0 });
        // Solid piers + recessed glazed wing bays
        pConc.get(40).addBox(wx, WALL_H * 0.5, zSide * 3.8, WALL_T, WALL_H, 2.8, colLightConc, { groundY: 0.0 });
        pConc.get(40).addBox(wx, 0.65, zSide * 8.4, WALL_T, 1.3, 6.4, colWarmStone, { groundY: 0.0 });
        pConc.get(40).addBox(wx, 10.5, zSide * 8.4, WALL_T, 1.8, 6.4, colLightConc, { groundY: 0.0 });
        pGlass.get(40).addBox(wx, 5.45, zSide * 8.4, 0.08, 8.3, 6.2, colWarmGlass, { groundY: 0.0 });
        for (let m = -2; m <= 2; m++) {
          pSteel.get(32).addBox(wx, 5.45, zSide * 8.4 + m * 1.5, 0.18, 8.3, 0.09, colDarkSteel, { groundY: 0.0 });
        }
        // Horizontal mezzanine-height transom bar
        pSteel.get(32).addBox(wx, MEZZ_Y, zSide * 8.4, 0.22, 0.18, 6.4, colDarkSteel, { groundY: 0.0 });
        pConc.get(40).addBox(wx, WALL_H * 0.5, zSide * 13.0, WALL_T, WALL_H, 2.4, colLightConc, { groundY: 0.0 });
        // Side orange fascia strip
        pOrange.get(32).addBox(wx + side * 0.35, 10.65, zSide * 8.4, 0.14, 0.34, 11.4, colOrange, { groundY: 0.0 });
      }
      // Small side portal awning canopy
      pSteel.get(40).addBox(wx + side * 0.85, 4.35, 0, 1.75, 0.18, 5.8, colDarkSteel, { groundY: 0.0 });
      pOrange.get(32).addBox(wx + side * 1.72, 4.38, 0, 0.08, 0.22, 5.8, colOrange, { groundY: 0.0 });
    }

    // Perimeter upper cornice molding & parapet coping around roof perimeter
    const corniceY = WALL_H;
    pConc.get(400).addCorniceProfile(0, corniceY, 0, 0, 0.42, null, shadeColor(colLightConc, 1.03), {
      wrapRect: [HALF_W * 2 + 0.6, HALF_D * 2 + 0.6],
      groundY: 0.0,
    });
    for (const side of [-1, 1]) {
      pConc.get(80).addBox(side * (HALF_W + 0.12), corniceY + 0.45, 0, 0.72, 0.9, HALF_D * 2 + 0.9, colWarmStone, { groundY: 0.0 });
      pConc.get(80).addBox(0, corniceY + 0.45, side * (HALF_D + 0.12), HALF_W * 2 + 0.9, 0.9, 0.72, colWarmStone, { groundY: 0.0 });
    }

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // ---------------------------------------------------------------------------
  // 4. Structural_Columns_And_Arches
  // ---------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const pConc = createPrimPool(grp, matConcrete, "col_conc");
    const pSteel = createPrimPool(grp, matDarkSteel, "col_steel");
    const pOrange = createPrimPool(grp, matAccentOrange, "col_orange");

    // Double-row main concourse colonnade (clear central nave X = -4.2..+4.2!)
    const colXs = [-16.2, -10.5, -4.4, 4.4, 10.5, 16.2];
    const colZs = [-8.6, 8.6];
    for (const cx of colXs) {
      for (const cz of colZs) {
        // Chamfered concrete plinth base
        pConc.get(160).addCylinder(cx, FLOOR_TOP, cz, 0.56, 0.48, 0.78, 16, colLightConc, { groundY: FLOOR_TOP });
        pSteel.get(120).addRing(cx, FLOOR_TOP + 0.78, cz, 0.34, 0.50, 0.10, 16, colCharcoal, { groundY: FLOOR_TOP });
        // Fluted architectural column shaft rising to structural springline
        pConc.get(600).addCylinder(cx, FLOOR_TOP + 0.88, cz, 0.38, 0.34, 9.6, 12, colWarmStone, {
          flutes: 12,
          fluteDepth: 0.06,
          rings: 2,
          groundY: FLOOR_TOP,
        });
        // Steel mezzanine collar band
        pSteel.get(120).addRing(cx, MEZZ_Y - 0.18, cz, 0.34, 0.46, 0.32, 16, colDarkSteel, { groundY: FLOOR_TOP });
        // Capital ring & subtle orange line-3 accent collar
        pOrange.get(80).addRing(cx, 9.85, cz, 0.34, 0.42, 0.14, 16, colOrange, { groundY: FLOOR_TOP });
        pSteel.get(120).addCylinder(cx, 10.45, cz, 0.38, 0.58, 0.65, 16, colDarkSteel, { groundY: FLOOR_TOP });
      }
      // Curved transverse steel arch spanning from Z=-13.8 to Z=+13.8 across the concourse
      addCurvedRibYZ(pSteel, cx, -13.6, 13.6, 10.1, 13.25, 0.38, 0.44, 22, colDarkSteel, { groundY: 0.0 });
    }

    // Longitudinal tie beams linking the colonnade along Z = ±8.6
    for (const cz of colZs) {
      pSteel.get(80).addBox(0, 10.65, cz, HALF_W * 2 - 1.4, 0.38, 0.34, colDarkSteel, { groundY: 0.0 });
      // Interior longitudinal arches between columns
      for (let i = 0; i < colXs.length - 1; i++) {
        addCurvedBeamXY(pSteel, colXs[i] + 0.35, colXs[i + 1] - 0.35, cz, 9.35, 10.45, 0.24, 0.22, 12, shadeColor(colDarkSteel, 1.06), { groundY: 0.0 });
      }
    }

    // Perimeter interior arcade rows along north and south interior flanks
    for (const side of [-1, 1]) {
      pConc.get(1200).addArcadeRow(-12.0, FLOOR_TOP, side * 13.2, 4, 3.6, 4.9, 0.55, 0.52, colWarmStone, {
        groundY: FLOOR_TOP,
        segs: 12,
      });
      pConc.get(1200).addArcadeRow(12.0, FLOOR_TOP, side * 13.2, 4, 3.6, 4.9, 0.55, 0.52, colWarmStone, {
        groundY: FLOOR_TOP,
        segs: 12,
      });
    }

    // Sculpted diagonal steel V-struts under the mezzanine front edge
    for (const sx of [-16.2, -10.5, 10.5, 16.2]) {
      const pTopL = [sx - 1.6, MEZZ_Y - 0.2, -4.9];
      const pBot = [sx, 0.9, -8.4];
      const pTopR = [sx + 1.6, MEZZ_Y - 0.2, -4.9];
      pSteel.get(200).addTube([pBot, pTopL], 0.12, 10, colDarkSteel, { groundY: 0.0 });
      pSteel.get(200).addTube([pBot, pTopR], 0.12, 10, colDarkSteel, { groundY: 0.0 });
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // ---------------------------------------------------------------------------
  // 5. Mezzanine_And_Stair_Core
  // ---------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const pConc = createPrimPool(grp, matConcrete, "mezz_conc");
    const pSteel = createPrimPool(grp, matDarkSteel, "mezz_steel");
    const pGlass = createPrimPool(grp, matWarmGlass, "mezz_glass");
    const pWood = createPrimPool(grp, matParotaWood, "mezz_wood");
    const pOrange = createPrimPool(grp, matAccentOrange, "mezz_orange");
    const pGlow = createPrimPool(grp, matAmberGlow, "mezz_glow");

    // North L3 Pasarela elevated mezzanine deck (Z=-13.8..-4.8, X=-20.1..+20.1)
    pConc.get(200).addBox(0, MEZZ_Y - 0.22, -9.3, 40.2, 0.44, 9.0, colLightConc, { groundY: 0.0 });
    // Dark steel fascia rim along mezzanine edge
    pSteel.get(80).addBox(0, MEZZ_Y - 0.22, -4.72, 40.2, 0.48, 0.18, colDarkSteel, { groundY: 0.0 });
    pOrange.get(60).addBox(0, MEZZ_Y - 0.06, -4.62, 40.2, 0.12, 0.08, colOrange, { groundY: 0.0 });

    // Parota wood ceiling soffit panels underneath the mezzanine
    for (let x = -19.2; x <= 19.2; x += 0.9) {
      pWood.get(32).addBox(x, MEZZ_Y - 0.46, -9.3, 0.42, 0.05, 8.6, shadeColor(colParota, 0.94), { groundY: 0.0 });
    }

    // Side cantilevered viewing galleries wrapping forward along East & West walls (Z=-4.8..+7.5)
    for (const side of [-1, 1]) {
      pConc.get(120).addBox(side * 17.6, MEZZ_Y - 0.22, 1.35, 5.0, 0.44, 12.3, colLightConc, { groundY: 0.0 });
      pSteel.get(60).addBox(side * 15.05, MEZZ_Y - 0.22, 1.35, 0.18, 0.48, 12.3, colDarkSteel, { groundY: 0.0 });
      pOrange.get(40).addBox(side * 14.95, MEZZ_Y - 0.06, 1.35, 0.08, 0.12, 12.3, colOrange, { groundY: 0.0 });

      // Side gallery interior guardrail
      addGuardrailSegment(pSteel, pGlass, side * 15.1, -4.7, side * 15.1, 7.45, MEZZ_Y, 1.12, 8, colDarkSteel, colWarmGlass);
      // South end cap guardrail
      addGuardrailSegment(pSteel, pGlass, side * 15.1, 7.45, side * 20.0, 7.45, MEZZ_Y, 1.12, 4, colDarkSteel, colWarmGlass);
    }

    // Main mezzanine guardrails with openings strictly at the two stair landings (X = ±11.5)
    addGuardrailSegment(pSteel, pGlass, -15.1, -4.72, -13.1, -4.72, MEZZ_Y, 1.12, 2, colDarkSteel, colWarmGlass);
    addGuardrailSegment(pSteel, pGlass, -9.9, -4.72, 9.9, -4.72, MEZZ_Y, 1.12, 12, colDarkSteel, colWarmGlass);
    addGuardrailSegment(pSteel, pGlass, 13.1, -4.72, 15.1, -4.72, MEZZ_Y, 1.12, 2, colDarkSteel, colWarmGlass);

    // Twin open cantilevered staircases descending cleanly from Z=-4.7 (Y=5.2) to Z=+4.3 (Y=0.06)
    for (const side of [-1, 1]) {
      const sx = side * 11.5;
      addStairFlight(pConc, pSteel, pGlow, sx, 4.3, -4.7, FLOOR_TOP, MEZZ_Y, 3.0, 22, colWarmStone, colDarkSteel, colAmber);
    }

    // Accessible glass-walled elevator shaft core offset at X = -6.8, Z = -10.8 (keeps central X=-3..+3 OPEN!)
    const ex = -6.8;
    const ez = -10.8;
    for (const dx of [-1.25, 1.25]) {
      for (const dz of [-1.25, 1.25]) {
        pSteel.get(60).addBox(ex + dx, 4.25, ez + dz, 0.16, 8.5, 0.16, colDarkSteel, { groundY: 0.0 });
      }
    }
    pSteel.get(60).addBox(ex, 8.55, ez, 2.74, 0.34, 2.74, colDarkSteel, { groundY: 0.0 });
    pOrange.get(40).addBox(ex, 8.75, ez + 1.38, 2.76, 0.18, 0.08, colOrange, { groundY: 0.0 });
    // Three glass shaft walls + open doorway frame on +Z
    pGlass.get(40).addBox(ex - 1.25, 4.25, ez, 0.06, 8.2, 2.34, colWarmGlass, { groundY: 0.0 });
    pGlass.get(40).addBox(ex + 1.25, 4.25, ez, 0.06, 8.2, 2.34, colWarmGlass, { groundY: 0.0 });
    pGlass.get(40).addBox(ex, 4.25, ez - 1.25, 2.34, 8.2, 0.06, colWarmGlass, { groundY: 0.0 });
    pSteel.get(40).addBox(ex, 2.45, ez + 1.25, 2.34, 0.14, 0.14, colDarkSteel, { groundY: 0.0 });
    pGlass.get(40).addBox(ex, 5.5, ez + 1.25, 2.34, 5.9, 0.06, colWarmGlass, { groundY: 0.0 });

    // Mezzanine Station Control Booth offset symmetrically at X = +6.8, Z = -10.8
    const bx = 6.8;
    const bz = -10.8;
    pConc.get(60).addBox(bx, MEZZ_Y + 0.6, bz, 3.6, 1.2, 2.6, colWarmStone, { groundY: MEZZ_Y });
    pGlass.get(40).addBox(bx, MEZZ_Y + 1.9, bz, 3.45, 1.4, 2.45, colWarmGlass, { groundY: MEZZ_Y });
    pSteel.get(60).addBox(bx, MEZZ_Y + 2.68, bz, 3.8, 0.24, 2.8, colDarkSteel, { groundY: MEZZ_Y });
    pOrange.get(32).addBox(bx, MEZZ_Y + 2.74, bz + 1.42, 3.82, 0.14, 0.08, colOrange, { groundY: MEZZ_Y });

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // ---------------------------------------------------------------------------
  // 6. Skylight_Or_Ceiling_Ribs
  // ---------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const pConc = createPrimPool(grp, matConcrete, "roof_conc");
    const pSteel = createPrimPool(grp, matDarkSteel, "roof_steel");
    const pWood = createPrimPool(grp, matParotaWood, "roof_wood");
    const pGlass = createPrimPool(grp, matWarmGlass, "roof_glass");
    const pOrange = createPrimPool(grp, matAccentOrange, "roof_orange");

    // Solid side roof decks leaving central skylight opening Z = -3.8..+3.8
    for (const side of [-1, 1]) {
      pConc.get(80).addBox(0, 12.15, side * 9.3, HALF_W * 2 + 1.0, 0.42, 10.8, shadeColor(colMidStone, 1.04), { groundY: 0.0 });
      // Standing-seam exterior roof ribs
      for (let x = -19.8; x <= 19.8; x += 1.65) {
        pSteel.get(32).addBox(x, 12.42, side * 9.3, 0.08, 0.14, 10.5, shadeColor(colDarkSteel, 1.06), { groundY: 0.0 });
      }
      // Interior acoustic parota wood ceiling baffles beneath side decks
      for (let x = -19.2; x <= 19.2; x += 1.0) {
        pWood.get(32).addBox(x, 11.78, side * 9.2, 0.24, 0.28, 9.8, colParota, { groundY: 0.0 });
      }
    }

    // Dramatic central arched monitor skylight (X=-19..+19, Z=-3.8..+3.8, peaking at Y=13.95m!)
    const segs = 12;
    for (let x = -18.5; x <= 18.5; x += 2.3) {
      addCurvedRibYZ(pSteel, x, -4.0, 4.0, 12.05, 13.95, 0.22, 0.26, segs, colDarkSteel, { groundY: 0.0 });
    }
    // Longitudinal skylight purlins
    for (let i = -3; i <= 3; i++) {
      const z = i * 1.15;
      const u = z / 4.0;
      const y = 12.18 + 1.65 * Math.sqrt(Math.max(0, 1 - u * u * 0.92));
      pSteel.get(40).addBox(0, y, z, 38.6, 0.14, 0.14, colDarkSteel, { groundY: 0.0 });
    }
    // Warm amber translucent skylight glass vault panels
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const u0 = t0 * 2 - 1;
      const u1 = t1 * 2 - 1;
      const z0 = u0 * 3.9;
      const z1 = u1 * 3.9;
      const y0 = 12.22 + 1.52 * Math.sqrt(Math.max(0, 1 - u0 * u0 * 0.92));
      const y1 = 12.22 + 1.52 * Math.sqrt(Math.max(0, 1 - u1 * u1 * 0.92));
      addNormQuad(
        pGlass.get(20),
        [-18.8, y0, z0],
        [18.8, y0, z0],
        [18.8, y1, z1],
        [-18.8, y1, z1],
        shadeColor(colWarmGlass, 1.12),
        { groundY: 0.0, aoStrength: 0.08 }
      );
    }

    // Exterior azotea screened HVAC units & solar thermal array on north wing roof
    for (const hx of [-13.5, 13.5]) {
      pSteel.get(80).addBox(hx, 13.05, -10.2, 4.4, 1.35, 2.8, colMidStone, { groundY: 12.3 });
      pSteel.get(60).addBox(hx, 13.78, -10.2, 4.6, 0.14, 3.0, colDarkSteel, { groundY: 12.3 });
      for (let l = -1.6; l <= 1.6; l += 0.65) {
        pSteel.get(32).addBox(hx + l, 13.05, -8.76, 0.45, 0.9, 0.08, colCharcoal, { groundY: 12.3 });
      }
    }
    // Solar panels angled toward the south sun on +Z wing roof
    for (let sx = -15.5; sx <= 15.5; sx += 3.1) {
      if (Math.abs(sx) < 2.2) continue;
      pSteel.get(40).addBox(sx, 12.62, 10.6, 2.2, 0.12, 1.35, colCharcoal, { groundY: 12.3 });
      pOrange.get(32).addBox(sx, 12.71, 10.6, 2.08, 0.05, 1.24, shadeColor(colBronze, 0.95), { groundY: 12.3 });
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // ---------------------------------------------------------------------------
  // 7. Interior_Displays_Benches_Fixtures (includes off-asphalt planters & trees)
  // ---------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const pWood = createPrimPool(grp, matParotaWood, "fix_wood");
    const pSteel = createPrimPool(grp, matDarkSteel, "fix_steel");
    const pConc = createPrimPool(grp, matConcrete, "fix_conc");
    const pOrange = createPrimPool(grp, matAccentOrange, "fix_orange");
    const pGlow = createPrimPool(grp, matAmberGlow, "fix_glow");
    const pBot = createPrimPool(grp, matBotanical, "fix_bot");

    // Sculpted passenger benches flanking the open central walkway
    const benchCoords = [
      [-6.8, 6.2, 0],
      [-6.8, 1.2, 0],
      [6.8, 6.2, 0],
      [6.8, 1.2, 0],
      [-14.2, 7.6, Math.PI * 0.5],
      [14.2, 7.6, -Math.PI * 0.5],
    ];
    for (const [bx, bz, yaw] of benchCoords) {
      addBench(pWood, pSteel, bx, FLOOR_TOP, bz, 2.8, yaw, colParota, colDarkSteel);
    }

    // Mezzanine passenger benches facing the skylight atrium
    for (const mx of [-6.0, 0.0, 6.0]) {
      addBench(pWood, pSteel, mx, MEZZ_Y, -6.2, 2.4, 0, colParota, colDarkSteel);
    }

    // SITEUR automated Ticket Vending Machines (TVMs) along East & West concourse bays
    for (let i = 0; i < 3; i++) {
      const z = -9.8 + i * 1.45;
      addTicketMachine(pSteel, pOrange, pGlow, -18.2, FLOOR_TOP, z, Math.PI * 0.5, colDarkSteel, colOrange, colAmber);
      addTicketMachine(pSteel, pOrange, pGlow, 18.2, FLOOR_TOP, z, -Math.PI * 0.5, colDarkSteel, colOrange, colAmber);
    }

    // Warm-amber digital wayfinding totems
    addWayfindingTotem(pSteel, pOrange, pGlow, -4.8, FLOOR_TOP, 11.4, 0.18, colDarkSteel, colOrange, colAmber);
    addWayfindingTotem(pSteel, pOrange, pGlow, 4.8, FLOOR_TOP, 11.4, -0.18, colDarkSteel, colOrange, colAmber);
    addWayfindingTotem(pSteel, pOrange, pGlow, -4.8, FLOOR_TOP, -11.4, Math.PI - 0.18, colDarkSteel, colOrange, colAmber);
    addWayfindingTotem(pSteel, pOrange, pGlow, 4.8, FLOOR_TOP, -11.4, Math.PI + 0.18, colDarkSteel, colOrange, colAmber);

    // Cylindrical recycling bins near benches and portals
    const binPts = [[-8.6, 6.2], [8.6, 6.2], [-4.6, 13.0], [4.6, 13.0], [-14.0, 1.8], [14.0, 1.8]];
    for (const [rx, rz] of binPts) {
      pSteel.get(180).addCylinder(rx, FLOOR_TOP, rz, 0.24, 0.24, 0.88, 12, colDarkSteel, { groundY: FLOOR_TOP });
      pOrange.get(120).addRing(rx, FLOOR_TOP + 0.82, rz, 0.17, 0.25, 0.09, 12, colOrange, { groundY: FLOOR_TOP });
    }

    // Suspended overhead direction signage lightboxes across the central nave
    for (const sz of [5.8, -1.8]) {
      pSteel.get(60).addBox(0, 4.15, sz, 4.8, 0.62, 0.22, colDarkSteel, { groundY: 0.0 });
      pOrange.get(40).addBox(0, 4.48, sz, 4.84, 0.12, 0.25, colOrange, { groundY: 0.0 });
      pGlow.get(40).addBox(0, 4.14, sz + 0.12, 4.2, 0.34, 0.02, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      pGlow.get(40).addBox(0, 4.14, sz - 0.12, 4.2, 0.34, 0.02, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      for (const hx of [-2.0, 2.0]) {
        pSteel.get(60).addCylinder(hx, 4.46, sz, 0.032, 0.032, 7.6, 8, colDarkSteel, { groundY: 0.0 });
      }
    }

    // Exterior Av. Patria sidewalk bollards flanking entrance_main
    for (let bx = -12; bx <= 12; bx += 2.4) {
      if (Math.abs(bx) < 3.6) continue;
      addBollard(pSteel, pGlow, bx, 0.16, PLAZA_Z_MAX - 0.85, 0.88, colDarkSteel, colAmber);
    }

    // Exterior Av. Patria warm streetlamps
    for (const lx of [-13.5, -6.2, 6.2, 13.5]) {
      addStreetLamp(pSteel, pGlow, lx, 0.16, PLAZA_Z_MAX - 0.72, -1, colDarkSteel, colAmber);
    }

    // Raised off-asphalt botanical planter pits with sculptural trees along Av. Patria sidewalk
    const planterWells = [
      [-16.8, 16.6, 0.16, 1.0],
      [-9.8, 16.6, 0.16, 0.92],
      [9.8, 16.6, 0.16, 0.92],
      [16.8, 16.6, 0.16, 1.0],
      // Rear plaza planters
      [-14.5, -16.6, 0.16, 0.9],
      [14.5, -16.6, 0.16, 0.9],
    ];
    for (let i = 0; i < planterWells.length; i++) {
      const [px, pz, py, sc] = planterWells[i];
      pConc.get(200).addRing(px, py, pz, 0.78, 1.08, 0.34, 16, colLightConc, { groundY: py });
      pBot.get(2200).addTreeCluster(
        px,
        py + 0.14,
        pz,
        2,
        0.95 * sc,
        6.2 * sc + (i % 2) * 0.55,
        colBark,
        i % 2 === 0 ? colGreen : colFoliageLight,
        {
          seed: 3000 + i * 71,
          trunkSegs: 7,
          canopyLatSegs: 7,
          canopyLonSegs: 9,
          groundY: py,
        }
      );
    }

    // Interior recessed architectural planter beds inside the four concourse corners
    for (const [ix, iz] of [[-17.2, 11.2], [17.2, 11.2], [-17.2, -11.2], [17.2, -11.2]]) {
      pConc.get(160).addRing(ix, FLOOR_TOP, iz, 0.72, 0.96, 0.42, 14, colLightConc, { groundY: FLOOR_TOP });
      pBot.get(1400).addTreeCluster(ix, FLOOR_TOP + 0.22, iz, 2, 0.65, 3.6, colBark, colGreen, {
        seed: 3100 + Math.round((ix + iz) * 3),
        trunkSegs: 6,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: FLOOR_TOP,
      });
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // ---------------------------------------------------------------------------
  // 8. Warm_Amber_Lighting_Coves
  // ---------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const pAmber = createPrimPool(grp, matAmberGlow, "cove_amber");
    const pOrange = createPrimPool(grp, matOrangeGlow, "cove_orange");
    const pSteel = createPrimPool(grp, matDarkSteel, "cove_housing");

    // Continuous indirect warm-amber lighting coves beneath the mezzanine deck edge
    pAmber.get(60).addBox(0, MEZZ_Y - 0.46, -4.92, 39.4, 0.08, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    pSteel.get(40).addBox(0, MEZZ_Y - 0.40, -4.92, 39.6, 0.06, 0.22, colCharcoal, { groundY: 0.0 });
    for (const side of [-1, 1]) {
      pAmber.get(40).addBox(side * 15.26, MEZZ_Y - 0.46, 1.35, 0.14, 0.08, 12.1, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }

    // Ceiling skylight perimeter warm-amber indirect trough coves
    for (const side of [-1, 1]) {
      pAmber.get(60).addBox(0, 11.98, side * 4.02, 38.2, 0.09, 0.16, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      pOrange.get(40).addBox(0, 11.74, side * 8.6, 38.0, 0.06, 0.12, colOrange, { groundY: 0.0, aoStrength: 0.04 });
    }

    // Transverse rib uplight strips following every main colonnade arch
    const colXs = [-16.2, -10.5, -4.4, 4.4, 10.5, 16.2];
    for (const cx of colXs) {
      for (const side of [-1, 1]) {
        pAmber.get(32).addBox(cx, 10.45, side * 5.8, 0.10, 0.08, 3.2, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      }
      // Subtle floor-grazing uplight collars at column plinths
      for (const cz of [-8.6, 8.6]) {
        pOrange.get(80).addRing(cx, FLOOR_TOP + 0.02, cz, 0.56, 0.64, 0.04, 16, colOrange, { groundY: FLOOR_TOP, aoStrength: 0.05 });
      }
    }

    // Rear (-Z) pasarela portal warm-orange marquee trim
    pOrange.get(40).addBox(0, 4.55, -HALF_D - 0.34, 6.2, 0.12, 0.08, colOrange, { groundY: 0.0, aoStrength: 0.04 });
    pAmber.get(40).addBox(0, 4.42, -HALF_D - 0.20, 5.8, 0.06, 0.16, colAmber, { groundY: 0.0, aoStrength: 0.04 });

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Assemble root node cleanly with all requiredParts + entrance_main (no duplicate names!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const allChildNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

  const childIndices = allChildNames.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${name}`);
    }
    return idx;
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
  const azimuth = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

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
    yawDeg: entry.yawDeg ?? azimuth,
    streetFrontAzimuthDeg: azimuth,
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...allChildNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: HALF_D,
        widthM: 6.4,
        heightM: 4.6,
        hollowDepthM: 6.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI30();
