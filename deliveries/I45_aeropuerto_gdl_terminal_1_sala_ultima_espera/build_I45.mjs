#!/usr/bin/env node
/**
 * Wave-7 Interior Shard Builder: I45
 * Aeropuerto GDL Terminal 1 Sala Ultima Espera (Carretera a Chapala)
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
const SHARD_ID = "I45";
const BUILDER_NAME = "build_I45.mjs";
const AUTHOR_ALIAS = "agyr";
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

function addWallWithOpenings(pool, axis, fixedCoord, spanStart, spanEnd, y0, y1, thickness, openings, color, opts = {}) {
  // openings: array of { s0, s1, hTop } sorted or arbitrary inside [spanStart, spanEnd]
  const sorted = openings
    .filter((o) => o.s1 > spanStart && o.s0 < spanEnd)
    .map((o) => ({
      s0: clamp(o.s0, spanStart, spanEnd),
      s1: clamp(o.s1, spanStart, spanEnd),
      hTop: clamp(o.hTop, y0, y1),
    }))
    .sort((a, b) => a.s0 - b.s0);

  const placeBox = (s0, s1, by0, by1) => {
    const len = s1 - s0;
    const h = by1 - by0;
    if (len < 0.02 || h < 0.02) return;
    const sc = (s0 + s1) * 0.5;
    const yc = (by0 + by1) * 0.5;
    const mb = pool.get(32);
    if (axis === "X") {
      mb.addBox(sc, yc, fixedCoord, len, h, thickness, color, opts);
    } else {
      mb.addBox(fixedCoord, yc, sc, thickness, h, len, color, opts);
    }
  };

  let cur = spanStart;
  for (const op of sorted) {
    if (op.s0 > cur) {
      placeBox(cur, op.s0, y0, y1);
    }
    if (op.hTop < y1) {
      placeBox(op.s0, op.s1, op.hTop, y1);
    }
    cur = Math.max(cur, op.s1);
  }
  if (cur < spanEnd) {
    placeBox(cur, spanEnd, y0, y1);
  }
}

function addSegmentedArch(pool, cx, y0, cz, width, height, depth, thickness, segs, color, opts = {}) {
  const halfW = width * 0.5;
  const rInner = Math.max(0.2, halfW - thickness);
  const springY = y0 + Math.max(0.1, height - halfW);
  const yaw = opts.yaw ?? 0.0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);

  const xform = (lx, ly, lz) => [cx + lx * c + lz * s, ly, cz - lx * s + lz * c];

  const mb = pool.get(segs * 16 + 32);
  const hz = depth * 0.5;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const ix0 = Math.cos(a0) * rInner;
    const iy0 = springY + Math.sin(a0) * rInner;
    const ox0 = Math.cos(a0) * halfW;
    const oy0 = springY + Math.sin(a0) * halfW;
    const ix1 = Math.cos(a1) * rInner;
    const iy1 = springY + Math.sin(a1) * rInner;
    const ox1 = Math.cos(a1) * halfW;
    const oy1 = springY + Math.sin(a1) * halfW;

    const fI0 = xform(ix0, iy0, hz);
    const fO0 = xform(ox0, oy0, hz);
    const fO1 = xform(ox1, oy1, hz);
    const fI1 = xform(ix1, iy1, hz);

    const bI0 = xform(ix0, iy0, -hz);
    const bO0 = xform(ox0, oy0, -hz);
    const bO1 = xform(ox1, oy1, -hz);
    const bI1 = xform(ix1, iy1, -hz);

    mb.addFlatQuad(fI0, fO0, fO1, fI1, color, opts);
    mb.addFlatQuad(bO0, bI0, bI1, bO1, color, opts);
    mb.addFlatQuad(fO0, bO0, bO1, fO1, shadeColor(color, 1.04), opts);
    mb.addFlatQuad(bI0, fI0, fI1, bI1, shadeColor(color, 0.84), opts);
  }
}

function addCurvedVaultRib(pool, zPos, halfSpan, eaveY, ridgeY, segs, ribWidth, ribDepth, color, opts = {}) {
  const mb = pool.get(segs * 28 + 16);
  const hz = ribDepth * 0.5;
  const evalY = (x) => {
    const t = clamp(x / halfSpan, -1, 1);
    return eaveY + (ridgeY - eaveY) * Math.cos(t * Math.PI * 0.5);
  };
  for (let i = 0; i < segs; i++) {
    const x0 = -halfSpan + (2 * halfSpan * i) / segs;
    const x1 = -halfSpan + (2 * halfSpan * (i + 1)) / segs;
    const y0 = evalY(x0);
    const y1 = evalY(x1);
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const h = ribWidth * 0.5;

    const p0t = [x0 + nx * h, y0 + ny * h, zPos + hz];
    const p1t = [x1 + nx * h, y1 + ny * h, zPos + hz];
    const p0b = [x0 - nx * h, y0 - ny * h, zPos + hz];
    const p1b = [x1 - nx * h, y1 - ny * h, zPos + hz];

    const q0t = [x0 + nx * h, y0 + ny * h, zPos - hz];
    const q1t = [x1 + nx * h, y1 + ny * h, zPos - hz];
    const q0b = [x0 - nx * h, y0 - ny * h, zPos - hz];
    const q1b = [x1 - nx * h, y1 - ny * h, zPos - hz];

    mb.addFlatQuad(p0b, p1b, p1t, p0t, color, opts);
    mb.addFlatQuad(q1b, q0b, q0t, q1t, color, opts);
    mb.addFlatQuad(p0t, p1t, q1t, q0t, shadeColor(color, 1.05), opts);
    mb.addFlatQuad(q0b, q1b, p1b, p0b, shadeColor(color, 0.85), opts);
    if (i === 0) mb.addFlatQuad(q0b, p0b, p0t, q0t, color, opts);
    if (i === segs - 1) mb.addFlatQuad(p1b, q1b, q1t, p1t, color, opts);
  }
}

function addVaultSurfacePanel(pool, x0, x1, z0, z1, halfSpan, eaveY, ridgeY, segsX, segsZ, thickness, color, opts = {}) {
  const mb = pool.get((segsX * segsZ) * 16 + 32);
  const evalY = (x) => {
    const t = clamp(x / halfSpan, -1, 1);
    return eaveY + (ridgeY - eaveY) * Math.cos(t * Math.PI * 0.5);
  };
  const evalNorm = (x) => {
    const eps = 0.05;
    const dy = evalY(x + eps) - evalY(x - eps);
    const len = Math.hypot(2 * eps, dy) || 1;
    return [-dy / len, (2 * eps) / len];
  };

  for (let iz = 0; iz < segsZ; iz++) {
    const za = z0 + ((z1 - z0) * iz) / segsZ;
    const zb = z0 + ((z1 - z0) * (iz + 1)) / segsZ;
    for (let ix = 0; ix < segsX; ix++) {
      const xa = x0 + ((x1 - x0) * ix) / segsX;
      const xb = x0 + ((x1 - x0) * (ix + 1)) / segsX;
      const ya = evalY(xa);
      const yb = evalY(xb);
      const [nxa, nya] = evalNorm(xa);
      const [nxb, nyb] = evalNorm(xb);

      const tA0 = [xa + nxa * thickness, ya + nya * thickness, za];
      const tB0 = [xb + nxb * thickness, yb + nyb * thickness, za];
      const tB1 = [xb + nxb * thickness, yb + nyb * thickness, zb];
      const tA1 = [xa + nxa * thickness, ya + nya * thickness, zb];

      const bA0 = [xa, ya, za];
      const bB0 = [xb, yb, za];
      const bB1 = [xb, yb, zb];
      const bA1 = [xa, ya, zb];

      mb.addFlatQuad(tA1, tB1, tB0, tA0, shadeColor(color, 1.03), opts);
      mb.addFlatQuad(bA0, bB0, bB1, bA1, shadeColor(color, 0.9), opts);
    }
  }
}

function addAirportBenchRow(poolSeat, poolMetal, cx, cz, seats, yaw, colSeat, colFrame, colTrim) {
  const seatW = 0.62;
  const gap = 0.06;
  const pitch = seatW + gap;
  const totalLen = seats * pitch;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * c + lz * s, ly, cz - lx * s + lz * c];

  // Central horizontal support beam
  const bm = poolMetal.get(32);
  bm.addBox(cx, 0.36, cz, totalLen - 0.16, 0.08, 0.12, colFrame, { yaw });

  // End & intermediate sculpted legs anchored cleanly at Y=0.0
  const legCount = Math.max(2, Math.ceil(seats / 2) + 1);
  for (let i = 0; i < legCount; i++) {
    const lx = -totalLen * 0.42 + (totalLen * 0.84 * i) / (legCount - 1);
    const baseP = xform(lx, 0.03, 0);
    const strutP = xform(lx, 0.21, 0);
    const padF = xform(lx, 0.015, 0.26);
    const padB = xform(lx, 0.015, -0.26);
    const ml = poolMetal.get(160);
    ml.addBox(baseP[0], baseP[1], baseP[2], 0.08, 0.06, 0.60, colFrame, { yaw });
    ml.addCylinder(strutP[0], 0.06, strutP[2], 0.035, 0.042, 0.30, 8, colFrame);
    ml.addCylinder(padF[0], 0.0, padF[2], 0.048, 0.044, 0.03, 8, colTrim);
    ml.addCylinder(padB[0], 0.0, padB[2], 0.048, 0.044, 0.03, 8, colTrim);
  }

  // Individual contoured tandem seats + armrests
  for (let i = 0; i < seats; i++) {
    const lx = -totalLen * 0.5 + (i + 0.5) * pitch;
    const ms = poolSeat.get(160);
    const pPan = xform(lx, 0.44, 0.03);
    const pEdge = xform(lx, 0.425, 0.24);
    const pBack = xform(lx, 0.68, -0.20);
    const pTop = xform(lx, 0.88, -0.24);
    ms.addBox(pPan[0], pPan[1], pPan[2], seatW - 0.04, 0.065, 0.44, colSeat, { yaw });
    ms.addBox(pEdge[0], pEdge[1], pEdge[2], seatW - 0.05, 0.06, 0.08, shadeColor(colSeat, 0.92), { yaw });
    ms.addBox(pBack[0], pBack[1], pBack[2], seatW - 0.05, 0.34, 0.065, colSeat, { yaw });
    ms.addBox(pTop[0], pTop[1], pTop[2], seatW - 0.08, 0.09, 0.055, shadeColor(colSeat, 1.05), { yaw });

    // Armrests between seats and on ends
    const armPositions = i === seats - 1 ? [-pitch * 0.5, pitch * 0.5] : [-pitch * 0.5];
    for (const axOff of armPositions) {
      const pArm = xform(lx + axOff, 0.61, 0.01);
      const pPost = xform(lx + axOff, 0.49, -0.02);
      const ma = poolMetal.get(64);
      ma.addBox(pArm[0], pArm[1], pArm[2], 0.045, 0.035, 0.36, colTrim, { yaw });
      ma.addBox(pPost[0], pPost[1], pPost[2], 0.035, 0.24, 0.08, colFrame, { yaw });
    }
  }
}

function addOpenStaircase(poolStone, poolMetal, poolWood, xCenter, zStart, zDir, yBottom, yTop, width, steps, landingZ) {
  // Single flight or split flight with mid-landing
  const halfSteps = Math.floor(steps / 2);
  const stepRise = (yTop - yBottom) / steps;
  const runPerStep = 0.31;
  const yMid = yBottom + stepRise * halfSteps;
  const ms = poolStone.get(steps * 48 + 200);
  const mm = poolMetal.get(steps * 32 + 250);
  const mw = poolWood.get(160);

  // Lower flight
  for (let i = 0; i < halfSteps; i++) {
    const ty = yBottom + (i + 0.5) * stepRise;
    const tz = zStart + zDir * (i + 0.5) * runPerStep;
    ms.addBox(xCenter, ty, tz, width, stepRise * 0.72, runPerStep + 0.03, hexToLinear("#D9D4CC"), { aoStrength: 0.28 });
    ms.addBox(xCenter, ty + stepRise * 0.35, tz + zDir * runPerStep * 0.44, width, 0.025, 0.045, hexToLinear("#4A4642"));
  }
  const lowEndZ = zStart + zDir * halfSteps * runPerStep;
  const railPtsL1 = [];
  const railPtsR1 = [];
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const rz = zStart + zDir * (halfSteps * runPerStep) * t;
    const ry = yBottom + (yMid - yBottom) * t + 0.96;
    railPtsL1.push([xCenter - width * 0.5, ry, rz]);
    railPtsR1.push([xCenter + width * 0.5, ry, rz]);
    mm.addCylinder(xCenter - width * 0.5, ry - 0.96, rz, 0.028, 0.028, 0.96, 8, hexToLinear("#4A4642"));
    mm.addCylinder(xCenter + width * 0.5, ry - 0.96, rz, 0.028, 0.028, 0.96, 8, hexToLinear("#4A4642"));
  }
  mw.addTube(railPtsL1, 0.038, 8, hexToLinear("#A67C52"));
  mw.addTube(railPtsR1, 0.038, 8, hexToLinear("#A67C52"));

  // Stringers lower
  const strPtsL1 = [
    [xCenter - width * 0.48, yBottom + 0.08, zStart],
    [xCenter - width * 0.48, yMid - 0.06, lowEndZ],
  ];
  const strPtsR1 = [
    [xCenter + width * 0.48, yBottom + 0.08, zStart],
    [xCenter + width * 0.48, yMid - 0.06, lowEndZ],
  ];
  mm.addTube(strPtsL1, 0.09, 8, hexToLinear("#4A4642"));
  mm.addTube(strPtsR1, 0.09, 8, hexToLinear("#4A4642"));

  // Intermediate landing deck
  const lDepth = 1.9;
  const lzCenter = lowEndZ + zDir * (lDepth * 0.5);
  ms.addBox(xCenter, yMid - 0.14, lzCenter, width + 0.2, 0.28, lDepth, hexToLinear("#8A847C"));
  mm.addCylinder(xCenter - width * 0.42, 0, lzCenter, 0.12, 0.14, yMid - 0.28, 12, hexToLinear("#4A4642"));
  mm.addCylinder(xCenter + width * 0.42, 0, lzCenter, 0.12, 0.14, yMid - 0.28, 12, hexToLinear("#4A4642"));

  // Landing end guardrail
  const endZ = lowEndZ + zDir * (lDepth - 0.06);
  mm.addBox(xCenter, yMid + 0.52, endZ, width + 0.12, 0.96, 0.06, hexToLinear("#4A4642"));
  mw.addBox(xCenter, yMid + 1.02, endZ, width + 0.18, 0.055, 0.10, hexToLinear("#A67C52"));

  // Upper flight continuing in same direction from landing edge
  const upStartZ = landingZ ?? (lowEndZ + zDir * lDepth);
  const upSteps = steps - halfSteps;
  for (let i = 0; i < upSteps; i++) {
    const ty = yMid + (i + 0.5) * stepRise;
    const tz = upStartZ + zDir * (i + 0.5) * runPerStep;
    ms.addBox(xCenter, ty, tz, width, stepRise * 0.72, runPerStep + 0.03, hexToLinear("#D9D4CC"), { aoStrength: 0.28 });
    ms.addBox(xCenter, ty + stepRise * 0.35, tz + zDir * runPerStep * 0.44, width, 0.025, 0.045, hexToLinear("#4A4642"));
  }
  const upEndZ = upStartZ + zDir * upSteps * runPerStep;
  const railPtsL2 = [];
  const railPtsR2 = [];
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const rz = upStartZ + zDir * (upSteps * runPerStep) * t;
    const ry = yMid + (yTop - yMid) * t + 0.96;
    railPtsL2.push([xCenter - width * 0.5, ry, rz]);
    railPtsR2.push([xCenter + width * 0.5, ry, rz]);
    mm.addCylinder(xCenter - width * 0.5, ry - 0.96, rz, 0.028, 0.028, 0.96, 8, hexToLinear("#4A4642"));
    mm.addCylinder(xCenter + width * 0.5, ry - 0.96, rz, 0.028, 0.028, 0.96, 8, hexToLinear("#4A4642"));
  }
  mw.addTube(railPtsL2, 0.038, 8, hexToLinear("#A67C52"));
  mw.addTube(railPtsR2, 0.038, 8, hexToLinear("#A67C52"));

  mm.addTube([
    [xCenter - width * 0.48, yMid + 0.04, upStartZ],
    [xCenter - width * 0.48, yTop - 0.06, upEndZ],
  ], 0.09, 8, hexToLinear("#4A4642"));
  mm.addTube([
    [xCenter + width * 0.48, yMid + 0.04, upStartZ],
    [xCenter + width * 0.48, yTop - 0.06, upEndZ],
  ], 0.09, 8, hexToLinear("#4A4642"));
}

function addGuardrailRun(poolMetal, poolGlass, poolWood, x0, z0, x1, z1, yBase, height = 1.08, posts = 4) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const yaw = Math.atan2(-dz, dx);

  const mm = poolMetal.get(posts * 48 + 96);
  const mg = poolGlass.get(32);
  const mw = poolWood.get(32);

  // Base shoe rail
  mm.addBox(cx, yBase + 0.05, cz, len, 0.10, 0.08, hexToLinear("#4A4642"), { yaw });
  // Vertical stanchions
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const px = x0 + dx * t;
    const pz = z0 + dz * t;
    mm.addCylinder(px, yBase + 0.06, pz, 0.03, 0.03, height - 0.06, 8, hexToLinear("#4A4642"));
  }
  // Tempered warm-tinted balustrade glass panel
  mg.addBox(cx, yBase + height * 0.52, cz, Math.max(0.1, len - 0.08), height - 0.22, 0.025, hexToLinear("#D8C9B4", 0.30), { yaw });
  // Tension cable rail + warm wood handrail cap
  mm.addBox(cx, yBase + height * 0.72, cz, len, 0.018, 0.018, hexToLinear("#8A847C"), { yaw });
  mw.addBox(cx, yBase + height, cz, len + 0.06, 0.055, 0.10, hexToLinear("#A67C52"), { yaw });
}

function buildI45() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I45_Aeropuerto_GDL_Terminal_1_Sala_Ultima_Espera");

  // Strictly Zero-Blue Warm Guadalajara PBR Materials
  const matTerrazzo = scene.addMaterial("Terrazzo_Cantera_Floor", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.42,
  });
  const matConcrete = scene.addMaterial("Architectural_Concrete_Taupe", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.80,
  });
  const matSteel = scene.addMaterial("Dark_Bronze_Steel", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.38,
  });
  const matWood = scene.addMaterial("Warm_Oak_Timber", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.56,
  });
  const matGlass = scene.addMaterial("Warm_Bronze_Glazing", {
    baseColorFactor: [0.90, 0.82, 0.68, 0.34],
    metallicFactor: 0.18,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("Warm_Amber_LED_Cove", {
    baseColorFactor: [1.0, 0.74, 0.34, 1.0],
    emissiveFactor: [0.96, 0.60, 0.16],
    metallicFactor: 0.0,
    roughnessFactor: 0.25,
  });
  const matOrangeAccent = scene.addMaterial("GDL_Terracotta_Orange_Accent", {
    baseColorFactor: [1, 1, 1, 1],
    emissiveFactor: [0.35, 0.14, 0.02],
    metallicFactor: 0.08,
    roughnessFactor: 0.34,
  });
  const matFoliage = scene.addMaterial("Jalisco_Botanical_Green", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.78,
  });
  const matSeatFabric = scene.addMaterial("Terminal_Seat_Shell", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.62,
  });

  // Palette helpers
  const colStone = hexToLinear("#D9D4CC");
  const colStoneAlt = hexToLinear("#CCC5BA");
  const colTaupe = hexToLinear("#8A847C");
  const colDark = hexToLinear("#4A4642");
  const colEspresso = hexToLinear("#383430");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colGreen = hexToLinear("#2D6A4F");
  const colWood = hexToLinear("#A67C52");
  const colTrunk = hexToLinear("#5C4332");
  const colPlaster = hexToLinear("#E5DDD0");

  // Dimensional constants fitting exact 44x14x38m envelope
  const wallX = 20.0; // X span walls: -20 to +20 (overhangs to +-22)
  const wallZ = 16.6; // Z span walls: -16.6 to +16.6 (sidewalk/apron to +19, roof to +-19)
  const wallH = 10.6;
  const eaveY = 10.4;
  const ridgeY = 13.9;
  const mezzY = 4.6;

  // ---------------------------------------------------------------------------
  // 1. Walkable_Floor_Slab_Y0
  // ---------------------------------------------------------------------------
  const grpFloor = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
  const pFloorTer = createPrimPool(grpFloor, matTerrazzo, "floor_terrazzo");
  const pFloorCon = createPrimPool(grpFloor, matConcrete, "floor_concrete");
  const pFloorAcc = createPrimPool(grpFloor, matOrangeAccent, "floor_tactile");
  const pFloorGrn = createPrimPool(grpFloor, matFoliage, "floor_ext_trees");
  const pFloorWood = createPrimPool(grpFloor, matWood, "floor_ext_trunks");

  // Subdivided main interior walkable terrazzo surface strictly at Y = 0.000
  const nxTiles = 16;
  const nzTiles = 14;
  const tileW = (wallX * 2) / nxTiles;
  const tileD = (wallZ * 2) / nzTiles;
  for (let iz = 0; iz < nzTiles; iz++) {
    for (let ix = 0; ix < nxTiles; ix++) {
      const x0 = -wallX + ix * tileW;
      const x1 = x0 + tileW;
      const z0 = -wallZ + iz * tileD;
      const z1 = z0 + tileD;
      const xc = (x0 + x1) * 0.5;
      const zc = (z0 + z1) * 0.5;
      const isCentralSpine = Math.abs(xc) < 3.6;
      const isCrossAxis = Math.abs(zc) < 2.8;
      const checker = (ix + iz) % 2 === 0;
      const tileCol = isCentralSpine
        ? (checker ? hexToLinear("#DFD9D0") : hexToLinear("#D4CEC3"))
        : isCrossAxis
          ? hexToLinear("#CFC8BC")
          : (checker ? colStone : colStoneAlt);
      const mf = pFloorTer.get(16);
      mf.addFlatQuad([x0, 0.0, z1], [x1, 0.0, z1], [x1, 0.0, z0], [x0, 0.0, z0], tileCol, { uvScale: 0.35, aoStrength: 0.08 });
    }
  }

  // Subtle brass/dark-bronze expansion strips framing the central concourse spine
  const pFloorStl = createPrimPool(grpFloor, matSteel, "floor_inlay_steel");
  for (const sx of [-3.6, 3.6]) {
    const ms = pFloorStl.get(16);
    ms.addBox(sx, 0.004, 0, 0.14, 0.008, wallZ * 2 - 0.8, colDark);
    const ma = pFloorAcc.get(16);
    ma.addBox(sx > 0 ? sx - 0.22 : sx + 0.22, 0.003, 0, 0.08, 0.006, wallZ * 2 - 1.2, colAmber);
  }
  for (const sz of [-2.8, 2.8]) {
    const ms = pFloorStl.get(16);
    ms.addBox(-11.8, 0.004, sz, 15.8, 0.008, 0.14, colDark);
    ms.addBox(11.8, 0.004, sz, 15.8, 0.008, 0.14, colDark);
  }

  // Outer perimeter base apron / 0.16m raised banqueta sidewalks
  const mc = pFloorCon.get(512);
  // Lay clean flat apron quads at Y=0.0 around all 4 sides
  mc.addFlatQuad([-22, 0.0, -16.6], [22, 0.0, -16.6], [22, 0.0, -19.0], [-22, 0.0, -19.0], colTaupe, { aoStrength: 0.1 });
  mc.addFlatQuad([-22, 0.0, 19.0], [22, 0.0, 19.0], [22, 0.0, 16.6], [-22, 0.0, 16.6], colTaupe, { aoStrength: 0.1 });
  mc.addFlatQuad([-22, 0.0, 16.6], [-20, 0.0, 16.6], [-20, 0.0, -16.6], [-22, 0.0, -16.6], colTaupe, { aoStrength: 0.1 });
  mc.addFlatQuad([20, 0.0, 16.6], [22, 0.0, 16.6], [22, 0.0, -16.6], [20, 0.0, -16.6], colTaupe, { aoStrength: 0.1 });

  // Raised 0.16m beveled banqueta curbs on +Z street side flanking recessed entrance apron
  mc.addBox(-12.6, 0.08, 17.85, 18.8, 0.16, 2.2, colStoneAlt);
  mc.addBox(12.6, 0.08, 17.85, 18.8, 0.16, 2.2, colStoneAlt);
  // Side raised 0.16m walkways on East/West outside portals
  mc.addBox(-21.05, 0.08, -9.8, 1.9, 0.16, 13.6, colStoneAlt);
  mc.addBox(-21.05, 0.08, 9.8, 1.9, 0.16, 13.6, colStoneAlt);
  mc.addBox(21.05, 0.08, -9.8, 1.9, 0.16, 13.6, colStoneAlt);
  mc.addBox(21.05, 0.08, 9.8, 1.9, 0.16, 13.6, colStoneAlt);
  // North raised apron curbs outside gate portals
  mc.addBox(-17.8, 0.08, -17.85, 8.4, 0.16, 2.2, colStoneAlt);
  mc.addBox(17.8, 0.08, -17.85, 8.4, 0.16, 2.2, colStoneAlt);
  mc.addBox(-7.2, 0.08, -17.85, 5.6, 0.16, 2.2, colStoneAlt);
  mc.addBox(7.2, 0.08, -17.85, 5.6, 0.16, 2.2, colStoneAlt);

  // Tactile yellow wheelchair warning strips along +Z recessed entrance apron & ramps
  const mt = pFloorAcc.get(256);
  for (let i = 0; i < 20; i++) {
    mt.addBox(-12.6 + (i - 9.5) * 0.85, 0.168, 18.80, 0.42, 0.016, 0.24, colAmber);
    mt.addBox(12.6 + (i - 9.5) * 0.85, 0.168, 18.80, 0.42, 0.016, 0.24, colAmber);
  }
  // Barrier-free curb ramp transitions flanking entrance_main
  mc.addFlatQuad([-3.2, 0.0, 18.95], [-3.2, 0.16, 16.75], [-3.8, 0.16, 16.75], [-3.8, 0.0, 18.95], colTaupe);
  mc.addFlatQuad([3.8, 0.0, 18.95], [3.8, 0.16, 16.75], [3.2, 0.16, 16.75], [3.2, 0.0, 18.95], colTaupe);

  // Exterior sidewalk planter boxes with ornamental ficus trees (strictly in sidewalk pits!)
  for (const px of [-15.2, 15.2]) {
    mc.addBox(px, 0.44, 17.7, 2.6, 0.56, 1.5, colDark);
    mc.addBox(px, 0.72, 17.7, 2.8, 0.08, 1.7, colStone);
    const mtSoil = pFloorWood.get(32);
    mtSoil.addBox(px, 0.66, 17.7, 2.3, 0.10, 1.25, colTrunk);
    const mfTree = pFloorGrn.get(2400);
    mfTree.addTreeCluster(px, 0.68, 17.7, 2, 1.05, 3.6, colTrunk, colGreen);
  }

  // Exterior curb bollards flanking the +Z entrance apron (well outside 6.4m clear opening)
  for (const bx of [-4.2, -5.8, -7.4, 4.2, 5.8, 7.4]) {
    const mb = pFloorStl.get(120);
    mb.addCylinder(bx, 0.16, 18.55, 0.095, 0.085, 0.92, 12, colDark);
    const mring = pFloorAcc.get(64);
    mring.addCylinder(bx, 0.90, 18.55, 0.098, 0.098, 0.08, 12, colAmber);
  }

  // ---------------------------------------------------------------------------
  // 2. entrance_main (Open walkable +Z street-aligned portal, 6.4m W x 4.8m H x 5.6m D)
  // ---------------------------------------------------------------------------
  const grpEntrance = scene.createMeshGroup("entrance_main");
  const pEntStl = createPrimPool(grpEntrance, matSteel, "ent_steel");
  const pEntStn = createPrimPool(grpEntrance, matConcrete, "ent_stone");
  const pEntGls = createPrimPool(grpEntrance, matGlass, "ent_glass");
  const pEntAmb = createPrimPool(grpEntrance, matAmberGlow, "ent_amber");
  const pEntOrg = createPrimPool(grpEntrance, matOrangeAccent, "ent_orange");

  // Sculpted chamfered jamb piers flanking the 6.4m clear opening (x = +-3.65 -> inner clear +-3.2)
  for (const side of [-1, 1]) {
    const jx = side * 3.65;
    pEntStn.get(64).addBox(jx, 2.6, 16.4, 0.9, 5.2, 1.4, colStone);
    pEntStl.get(64).addBox(jx - side * 0.42, 2.4, 16.4, 0.14, 4.8, 1.5, colDark);
    pEntStl.get(64).addBox(jx, 0.35, 16.4, 0.98, 0.70, 1.52, colEspresso);
    // Vestibule side framing walls defining 5.6m hollow walkable depth (z: 11.0..16.6)
    pEntStl.get(64).addBox(side * 3.55, 2.4, 13.8, 0.24, 4.8, 5.2, colDark);
    pEntGls.get(64).addBox(side * 3.42, 2.55, 13.8, 0.05, 4.1, 4.8, hexToLinear("#DECDB4", 0.34));
    // Vertical vestibule mullions
    for (const mz of [11.6, 12.8, 14.0, 15.2]) {
      pEntStl.get(32).addBox(side * 3.42, 2.4, mz, 0.10, 4.8, 0.10, colDark);
    }
    // Parked-open sliding glass door leaves tucked cleanly into jamb pocket
    pEntStl.get(32).addBox(side * 3.30, 1.9, 16.1, 0.12, 3.8, 0.65, colDark);
    pEntGls.get(32).addBox(side * 3.28, 1.9, 16.1, 0.04, 3.5, 0.56, hexToLinear("#D9C8AF", 0.36));
  }

  // Overhead lintel, marquee canopy (projecting to z=+18.8) & vestibule soffit (clear >= 4.8m!)
  pEntStl.get(64).addBox(0, 5.25, 15.0, 8.6, 0.90, 8.0, colDark);
  pEntStn.get(64).addBox(0, 5.55, 15.2, 8.8, 0.36, 8.2, colStoneAlt);
  // Warm terracotta-orange Terminal 1 airport accent fascia band
  pEntOrg.get(32).addBox(0, 5.22, 19.04, 8.6, 0.36, 0.14, colOrange);
  pEntAmb.get(32).addBox(0, 5.02, 19.02, 7.6, 0.10, 0.10, colAmber);
  // Cantilever canopy diagonal tension rods anchored back to upper facade
  for (const rx of [-3.4, 3.4]) {
    pEntStl.get(120).addTube([
      [rx, 5.65, 18.6],
      [rx, 8.6, 16.65],
    ], 0.055, 10, colDark);
    pEntStl.get(32).addCylinder(rx, 5.55, 18.6, 0.11, 0.11, 0.22, 10, colEspresso);
  }
  // Recessed vestibule warm-amber ceiling cove ribs
  for (let i = 0; i < 4; i++) {
    const lz = 11.8 + i * 1.65;
    pEntAmb.get(32).addBox(0, 4.78, lz, 6.2, 0.07, 0.24, colAmber);
    pEntStl.get(32).addBox(0, 4.82, lz, 6.6, 0.08, 0.44, colEspresso);
  }
  // Glass transom above opening
  pEntGls.get(32).addBox(0, 6.9, 16.6, 6.4, 2.4, 0.08, hexToLinear("#DFCBB0", 0.36));
  for (const tx of [-1.6, 0, 1.6]) {
    pEntStl.get(32).addBox(tx, 6.9, 16.6, 0.12, 2.4, 0.22, colDark);
  }

  // ---------------------------------------------------------------------------
  // 3. Perimeter_Walls_With_Open_Portals
  // ---------------------------------------------------------------------------
  const grpWalls = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
  const pWallStn = createPrimPool(grpWalls, matConcrete, "wall_stone");
  const pWallStl = createPrimPool(grpWalls, matSteel, "wall_steel");
  const pWallGls = createPrimPool(grpWalls, matGlass, "wall_glass");
  const pWallOrg = createPrimPool(grpWalls, matOrangeAccent, "wall_accent");

  // South (+Z) wall with main hollow portal [-3.2, +3.2] H=4.8m
  addWallWithOpenings(pWallStn, "X", wallZ, -wallX, wallX, 0.0, 2.2, 0.65, [{ s0: -3.2, s1: 3.2, hTop: 4.8 }], colTaupe);
  addWallWithOpenings(pWallStn, "X", wallZ, -wallX, wallX, 8.2, wallH, 0.65, [], colStone);
  // North (-Z) airside wall with 3 open boarding portals
  const northOps = [
    { s0: -13.8, s1: -10.2, hTop: 4.2 },
    { s0: -3.4, s1: 3.4, hTop: 4.6 },
    { s0: 10.2, s1: 13.8, hTop: 4.2 },
  ];
  addWallWithOpenings(pWallStn, "X", -wallZ, -wallX, wallX, 0.0, 2.2, 0.65, northOps, colTaupe);
  addWallWithOpenings(pWallStn, "X", -wallZ, -wallX, wallX, 8.2, wallH, 0.65, [], colStone);
  // East (+X) and West (-X) walls with open concourse portals [-2.6, +2.6] H=4.6m
  const sideOps = [{ s0: -2.6, s1: 2.6, hTop: 4.6 }];
  addWallWithOpenings(pWallStn, "Z", wallX, -wallZ, wallZ, 0.0, 2.2, 0.65, sideOps, colTaupe);
  addWallWithOpenings(pWallStn, "Z", wallX, -wallZ, wallZ, 8.2, wallH, 0.65, [], colStone);
  addWallWithOpenings(pWallStn, "Z", -wallX, -wallZ, wallZ, 0.0, 2.2, 0.65, sideOps, colTaupe);
  addWallWithOpenings(pWallStn, "Z", -wallX, -wallZ, wallZ, 8.2, wallH, 0.65, [], colStone);

  // Mid-height curtain-wall glazing (Y=2.2..8.2) & mullions along all 4 facades
  const addCurtainBay = (axis, fixed, s0, s1, y0, y1, panels) => {
    const len = s1 - s0;
    const h = y1 - y0;
    const yc = (y0 + y1) * 0.5;
    const sc = (s0 + s1) * 0.5;
    const mg = pWallGls.get(32);
    if (axis === "X") {
      mg.addBox(sc, yc, fixed, len, h, 0.08, hexToLinear("#DFCBB0", 0.32));
    } else {
      mg.addBox(fixed, yc, sc, 0.08, h, len, hexToLinear("#DFCBB0", 0.32));
    }
    // Horizontal transoms
    for (const ty of [y0, y0 + h * 0.33, y0 + h * 0.66, y1]) {
      const mm = pWallStl.get(32);
      if (axis === "X") {
        mm.addBox(sc, ty, fixed, len, 0.14, 0.24, colDark);
      } else {
        mm.addBox(fixed, ty, sc, 0.24, 0.14, len, colDark);
      }
    }
    // Vertical mullions
    for (let i = 0; i <= panels; i++) {
      const sp = s0 + (len * i) / panels;
      const mm = pWallStl.get(32);
      if (axis === "X") {
        mm.addBox(sp, yc, fixed, 0.14, h, 0.28, colDark);
      } else {
        mm.addBox(fixed, yc, sp, 0.28, h, 0.14, colDark);
      }
    }
  };

  // South bays (skip entrance_main)
  addCurtainBay("X", wallZ, -19.6, -4.1, 2.2, 8.2, 6);
  addCurtainBay("X", wallZ, 4.1, 19.6, 2.2, 8.2, 6);
  // North bays (skip all 3 gate portals at lower level)
  addCurtainBay("X", -wallZ, -19.6, -13.9, 2.2, 8.2, 2);
  addCurtainBay("X", -wallZ, -10.1, -3.5, 2.2, 8.2, 3);
  addCurtainBay("X", -wallZ, 3.5, 10.1, 2.2, 8.2, 3);
  addCurtainBay("X", -wallZ, 13.9, 19.6, 2.2, 8.2, 2);
  // Transom glass above north portals
  addCurtainBay("X", -wallZ, -13.8, -10.2, 4.3, 8.2, 2);
  addCurtainBay("X", -wallZ, -3.4, 3.4, 4.7, 8.2, 3);
  addCurtainBay("X", -wallZ, 10.2, 13.8, 4.3, 8.2, 2);
  // East & West bays (skip side concourse portals)
  for (const fx of [-wallX, wallX]) {
    addCurtainBay("Z", fx, -16.2, -2.7, 2.2, 8.2, 5);
    addCurtainBay("Z", fx, 2.7, 16.2, 2.2, 8.2, 5);
    addCurtainBay("Z", fx, -2.6, 2.6, 4.7, 8.2, 2);
  }

  // Sculpted portal frames around North, East, West open doorways
  for (const np of northOps) {
    const cx = (np.s0 + np.s1) * 0.5;
    const w = np.s1 - np.s0;
    pWallStl.get(64).addBox(np.s0 - 0.18, np.hTop * 0.5, -wallZ, 0.36, np.hTop, 0.92, colDark);
    pWallStl.get(64).addBox(np.s1 + 0.18, np.hTop * 0.5, -wallZ, 0.36, np.hTop, 0.92, colDark);
    pWallStl.get(64).addBox(cx, np.hTop + 0.22, -wallZ, w + 0.72, 0.44, 0.96, colDark);
    pWallOrg.get(32).addBox(cx, np.hTop + 0.48, -wallZ + 0.48, w + 0.5, 0.16, 0.08, colOrange);
  }
  for (const fx of [-wallX, wallX]) {
    pWallStl.get(64).addBox(fx, 2.3, -2.78, 0.92, 4.6, 0.36, colDark);
    pWallStl.get(64).addBox(fx, 2.3, 2.78, 0.92, 4.6, 0.36, colDark);
    pWallStl.get(64).addBox(fx, 4.82, 0, 0.96, 0.44, 5.92, colDark);
    pWallOrg.get(32).addBox(fx > 0 ? fx - 0.48 : fx + 0.48, 5.08, 0, 0.08, 0.16, 5.6, colOrange);
  }

  // Exterior corner masonry piers & parapet cornice moldings
  for (const sx of [-wallX, wallX]) {
    for (const sz of [-wallZ, wallZ]) {
      pWallStn.get(64).addBox(sx, wallH * 0.5, sz, 1.35, wallH, 1.35, colDark);
      pWallStn.get(64).addBox(sx, 0.65, sz, 1.55, 1.3, 1.55, colEspresso);
    }
  }
  pWallStl.get(64).addBox(0, wallH + 0.35, wallZ, 41.4, 0.7, 0.9, colDark);
  pWallStl.get(64).addBox(0, wallH + 0.35, -wallZ, 41.4, 0.7, 0.9, colDark);
  pWallStl.get(64).addBox(wallX, wallH + 0.35, 0, 0.9, 0.7, 34.4, colDark);
  pWallStl.get(64).addBox(-wallX, wallH + 0.35, 0, 0.9, 0.7, 34.4, colDark);

  // ---------------------------------------------------------------------------
  // 4. Structural_Columns_And_Arches
  // ---------------------------------------------------------------------------
  const grpStruct = scene.createMeshGroup("Structural_Columns_And_Arches");
  const pColStl = createPrimPool(grpStruct, matSteel, "col_steel");
  const pColStn = createPrimPool(grpStruct, matConcrete, "col_stone");

  const colXs = [-11.5, 11.5];
  const colZs = [-12.0, -4.0, 4.0, 12.0];
  for (const cx of colXs) {
    for (const cz of colZs) {
      // Chamfered octagonal stone plinth anchored cleanly at Y=0.0
      pColStn.get(180).addCylinder(cx, 0.0, cz, 0.68, 0.62, 0.58, 8, colEspresso);
      pColStn.get(180).addCylinder(cx, 0.58, cz, 0.56, 0.52, 0.16, 12, colTaupe);
      // Tapered architectural steel-concrete column shaft
      pColStl.get(280).addCylinder(cx, 0.74, cz, 0.44, 0.36, 7.66, 18, colStone);
      // Bolted bronze collar rings
      for (const ry of [2.2, 4.6, 7.2, 8.2]) {
        pColStl.get(180).addCylinder(cx, ry, cz, 0.45, 0.45, 0.16, 16, colDark);
      }
      // Four diagonal branching tree-struts supporting the vaulted roof trusses
      const branchDirs = [
        [2.6, 11.8, 0],
        [-2.6, 11.2, 0],
        [0, 11.4, 2.5],
        [0, 11.4, -2.5],
      ];
      for (const [dx, topY, dz] of branchDirs) {
        const sX = cx < 0 ? -dx : dx;
        pColStl.get(160).addTube([
          [cx, 7.6, cz],
          [cx + sX * 0.55, 9.6, cz + dz * 0.55],
          [cx + sX, topY, cz + dz],
        ], 0.11, 10, colDark);
      }
    }
  }

  // Soaring longitudinal arcade arches along X = +-11.5
  for (const cx of colXs) {
    for (let i = 0; i < colZs.length - 1; i++) {
      const zMid = (colZs[i] + colZs[i + 1]) * 0.5;
      addSegmentedArch(pColStl, cx, 5.2, zMid, 8.0, 5.6, 0.52, 0.38, 16, colDark, { yaw: Math.PI * 0.5 });
      addSegmentedArch(pColStn, cx, 5.2, zMid, 7.2, 5.2, 0.32, 0.24, 14, colStoneAlt, { yaw: Math.PI * 0.5 });
    }
  }

  // Dramatic transverse soaring steel arches spanning the 23m central atrium
  for (const cz of colZs) {
    addSegmentedArch(pColStl, 0, 1.5, cz, 23.0, 11.6, 0.58, 0.44, 28, colDark);
    // Horizontal tension tie rod with central king-post & web struts
    pColStl.get(64).addTube([[-11.2, 9.8, cz], [11.2, 9.8, cz]], 0.065, 8, colEspresso);
    pColStl.get(64).addTube([[0, 9.8, cz], [0, 13.0, cz]], 0.055, 8, colEspresso);
    for (const tx of [-5.5, 5.5]) {
      pColStl.get(64).addTube([[tx, 9.8, cz], [tx, 12.1, cz]], 0.045, 8, colEspresso);
    }
  }

  // Perimeter pilasters aligned with wall bays
  for (const pz of [-12.0, -4.0, 4.0, 12.0]) {
    for (const px of [-wallX + 0.5, wallX - 0.5]) {
      pColStn.get(64).addBox(px, 5.2, pz, 0.68, 10.4, 0.72, colDark);
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Mezzanine_And_Stair_Core
  // ---------------------------------------------------------------------------
  const grpMezz = scene.createMeshGroup("Mezzanine_And_Stair_Core");
  const pMzStn = createPrimPool(grpMezz, matConcrete, "mezz_stone");
  const pMzStl = createPrimPool(grpMezz, matSteel, "mezz_steel");
  const pMzWood = createPrimPool(grpMezz, matWood, "mezz_wood");
  const pMzGls = createPrimPool(grpMezz, matGlass, "mezz_glass");
  const pMzTer = createPrimPool(grpMezz, matTerrazzo, "mezz_terrazzo");

  // East & West elevated mezzanine lounge decks at Y = 4.6m (clear of central 25m atrium!)
  for (const side of [-1, 1]) {
    const mx = side * 16.0;
    const deckW = 6.8;
    const deckL = 24.4;
    // Slab deck + stone fascia
    pMzStn.get(64).addBox(mx, mezzY - 0.24, -1.8, deckW, 0.48, deckL, colTaupe);
    pMzTer.get(64).addBox(mx, mezzY + 0.01, -1.8, deckW - 0.2, 0.02, deckL - 0.2, colStone);
    pMzStl.get(64).addBox(side * 12.56, mezzY - 0.20, -1.8, 0.16, 0.52, deckL + 0.1, colDark);
    // Underside structural I-beam ribs
    for (const bz of [-12.0, -8.0, -4.0, 0.0, 4.0, 8.0]) {
      pMzStl.get(32).addBox(mx, mezzY - 0.62, bz, deckW - 0.2, 0.30, 0.24, colDark);
      // Support perimeter mezzanine columns anchored at Y=0.0
      if (Math.abs(bz) > 2.8) {
        pMzStl.get(96).addCylinder(side * 12.85, 0.0, bz, 0.16, 0.16, mezzY - 0.48, 12, colEspresso);
        pMzStl.get(96).addCylinder(side * 18.8, 0.0, bz, 0.16, 0.16, mezzY - 0.48, 12, colEspresso);
      }
    }
    // Guardrails along atrium inner edge and south front edge
    addGuardrailRun(pMzStl, pMzGls, pMzWood, side * 12.66, -13.9, side * 12.66, 10.3, mezzY, 1.10, 12);
    addGuardrailRun(pMzStl, pMzGls, pMzWood, side * 12.66, 10.3, side * 19.3, 10.3, mezzY, 1.10, 4);
  }

  // North skybridge observation catwalk connecting West & East mezzanines (keeps ground jetbridge open!)
  const brZ = -14.2;
  pMzStn.get(64).addBox(0, mezzY - 0.22, brZ, 25.4, 0.44, 3.6, colTaupe);
  pMzTer.get(64).addBox(0, mezzY + 0.01, brZ, 25.2, 0.02, 3.4, colStoneAlt);
  pMzStl.get(64).addBox(0, mezzY - 0.22, brZ + 1.84, 25.4, 0.48, 0.14, colDark);
  addGuardrailRun(pMzStl, pMzGls, pMzWood, -12.66, brZ + 1.72, 12.66, brZ + 1.72, mezzY, 1.10, 14);
  addGuardrailRun(pMzStl, pMzGls, pMzWood, -12.66, brZ - 1.72, 12.66, brZ - 1.72, mezzY, 1.10, 14);

  // Open sculptural staircases from Y=0.0 to Y=4.6 on both sides (zStart=+13.6 heading north to mezz edge? No, land at z=+10.3!)
  addOpenStaircase(pMzTer, pMzStl, pMzWood, -15.4, 15.8, -1, 0.0, mezzY, 2.2, 16, 12.8);
  addOpenStaircase(pMzTer, pMzStl, pMzWood, 15.4, 15.8, -1, 0.0, mezzY, 2.2, 16, 12.8);

  // ---------------------------------------------------------------------------
  // 6. Skylight_Or_Ceiling_Ribs
  // ---------------------------------------------------------------------------
  const grpRoof = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
  const pRfStl = createPrimPool(grpRoof, matSteel, "roof_steel");
  const pRfWood = createPrimPool(grpRoof, matWood, "roof_coffer_wood");
  const pRfStn = createPrimPool(grpRoof, matConcrete, "roof_deck");
  const pRfGls = createPrimPool(grpRoof, matGlass, "roof_skylight_glass");

  const roofHalfSpan = 21.8;
  // Curved structural roof ribs every 3.6m along Z
  for (let i = 0; i <= 10; i++) {
    const rz = -18.0 + i * 3.6;
    addCurvedVaultRib(pRfStl, rz, roofHalfSpan, eaveY, ridgeY, 24, 0.44, 0.30, colDark);
  }

  // Longitudinal steel purlins running full length of vault
  for (const px of [-19.5, -15.5, -11.5, -7.4, -3.7, 0.0, 3.7, 7.4, 11.5, 15.5, 19.5]) {
    const t = clamp(px / roofHalfSpan, -1, 1);
    const py = eaveY + (ridgeY - eaveY) * Math.cos(t * Math.PI * 0.5) + 0.18;
    pRfStl.get(32).addBox(px, py, 0, 0.22, 0.24, 36.8, colEspresso);
  }

  // Outer wing coffered ceiling panels (warm stone outer / acoustic oak wood interior soffit)
  addVaultSurfacePanel(pRfWood, -roofHalfSpan, -7.4, -18.4, 18.4, roofHalfSpan, eaveY - 0.05, ridgeY - 0.05, 8, 10, 0.14, colWood);
  addVaultSurfacePanel(pRfWood, 7.4, roofHalfSpan, -18.4, 18.4, roofHalfSpan, eaveY - 0.05, ridgeY - 0.05, 8, 10, 0.14, colWood);
  addVaultSurfacePanel(pRfStn, -roofHalfSpan, -7.4, -18.4, 18.4, roofHalfSpan, eaveY + 0.18, ridgeY + 0.18, 8, 10, 0.18, colTaupe);
  addVaultSurfacePanel(pRfStn, 7.4, roofHalfSpan, -18.4, 18.4, roofHalfSpan, eaveY + 0.18, ridgeY + 0.18, 8, 10, 0.18, colTaupe);

  // Central vaulted skylight glazing lantern (X in [-7.4, +7.4])
  addVaultSurfacePanel(pRfGls, -7.4, 7.4, -18.2, 18.2, roofHalfSpan, eaveY + 0.16, ridgeY + 0.16, 10, 10, 0.04, hexToLinear("#EADDC4", 0.32));

  // Guadalajara sun-control louvered timber baffles beneath central skylight
  for (let i = 0; i < 20; i++) {
    const bz = -16.8 + i * 1.76;
    const my = eaveY + (ridgeY - eaveY) * Math.cos((0 / roofHalfSpan) * Math.PI * 0.5) - 0.36;
    pRfWood.get(32).addBox(0, my - 0.25, bz, 13.8, 0.12, 0.20, shadeColor(colWood, 0.92));
  }

  // Screened low-profile rooftop HVAC mechanical enclosures tucked inside parapet
  for (const hx of [-15.5, 15.5]) {
    pRfStn.get(64).addBox(hx, 12.1, -10.5, 3.8, 0.9, 5.2, colTaupe);
    pRfStl.get(64).addBox(hx, 12.55, -10.5, 4.0, 0.12, 5.4, colDark);
    for (let i = 0; i < 4; i++) {
      pRfStl.get(48).addCylinder(hx, 12.6, -12.1 + i * 1.1, 0.42, 0.42, 0.18, 12, colEspresso);
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Interior_Displays_Benches_Fixtures
  // ---------------------------------------------------------------------------
  const grpFix = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
  const pFxSeat = createPrimPool(grpFix, matSeatFabric, "fix_seats");
  const pFxStl = createPrimPool(grpFix, matSteel, "fix_steel");
  const pFxWood = createPrimPool(grpFix, matWood, "fix_wood");
  const pFxStn = createPrimPool(grpFix, matConcrete, "fix_stone");
  const pFxOrg = createPrimPool(grpFix, matOrangeAccent, "fix_orange");
  const pFxGrn = createPrimPool(grpFix, matFoliage, "fix_foliage");

  // 8 modular tandem waiting bench banks flanking the unobstructed 8m central concourse
  const benchSpecs = [
    { x: -7.2, z: -8.2, seats: 5, yaw: 0 },
    { x: -7.2, z: -6.2, seats: 5, yaw: Math.PI },
    { x: -7.2, z: 5.8, seats: 5, yaw: 0 },
    { x: -7.2, z: 7.8, seats: 5, yaw: Math.PI },
    { x: 7.2, z: -8.2, seats: 5, yaw: 0 },
    { x: 7.2, z: -6.2, seats: 5, yaw: Math.PI },
    { x: 7.2, z: 5.8, seats: 5, yaw: 0 },
    { x: 7.2, z: 7.8, seats: 5, yaw: Math.PI },
  ];
  for (const b of benchSpecs) {
    addAirportBenchRow(pFxSeat, pFxStl, b.x, b.z, b.seats, b.yaw, hexToLinear("#5C5650"), colDark, colTaupe);
  }

  // Additional smaller gate waiting banks near East/West flanks
  for (const side of [-1, 1]) {
    addAirportBenchRow(pFxSeat, pFxStl, side * 15.8, -6.5, 4, Math.PI * 0.5, hexToLinear("#2D6A4F"), colDark, colTaupe);
    addAirportBenchRow(pFxSeat, pFxStl, side * 15.8, 0.5, 4, Math.PI * 0.5, hexToLinear("#2D6A4F"), colDark, colTaupe);
  }

  // Boarding Gate Podiums / Check-In Desks near North airside portals
  for (const gx of [-12.0, 12.0]) {
    pFxWood.get(64).addBox(gx, 0.55, -13.0, 3.2, 1.1, 0.85, colWood);
    pFxStn.get(64).addBox(gx, 1.12, -13.0, 3.4, 0.08, 1.02, colStone);
    pFxOrg.get(32).addBox(gx, 0.55, -12.56, 3.0, 0.16, 0.04, colOrange);
    // Dual check-in monitors
    for (const mxOff of [-0.75, 0.75]) {
      pFxStl.get(32).addBox(gx + mxOff, 1.32, -12.88, 0.08, 0.34, 0.08, colEspresso);
      pFxStl.get(32).addBox(gx + mxOff, 1.54, -12.88, 0.62, 0.38, 0.05, colDark);
    }
    // Queue stanchion posts flanking gate
    for (const sxOff of [-2.1, -1.05, 1.05, 2.1]) {
      const qx = gx + sxOff;
      pFxStl.get(64).addCylinder(qx, 0.0, -10.8, 0.15, 0.14, 0.04, 10, colEspresso);
      pFxStl.get(64).addCylinder(qx, 0.04, -10.8, 0.025, 0.025, 0.90, 8, colTaupe);
    }
    pFxOrg.get(32).addBox(gx - 1.575, 0.84, -10.8, 1.02, 0.06, 0.02, colOrange);
    pFxOrg.get(32).addBox(gx + 1.575, 0.84, -10.8, 1.02, 0.06, 0.02, colOrange);
  }

  // FIDS Flight Information Display Totems flanking central concourse
  for (const fx of [-4.6, 4.6]) {
    for (const fz of [0.0, -11.4]) {
      pFxStl.get(64).addBox(fx, 1.32, fz, 1.48, 2.64, 0.36, colDark);
      pFxStl.get(32).addBox(fx, 0.06, fz, 1.66, 0.12, 0.56, colEspresso);
      pFxOrg.get(32).addBox(fx, 2.52, fz, 1.50, 0.18, 0.38, colOrange);
    }
  }

  // Suspended Wayfinding Gate Signs hung cleanly from ceiling arches
  for (const sg of [
    { x: 0, y: 6.8, z: 4.0, w: 6.4 },
    { x: 0, y: 6.8, z: -4.0, w: 6.4 },
    { x: 0, y: 6.8, z: -12.0, w: 5.2 },
  ]) {
    pFxStl.get(32).addBox(sg.x, sg.y, sg.z, sg.w, 0.86, 0.22, colDark);
    pFxOrg.get(32).addBox(sg.x, sg.y + 0.38, sg.z, sg.w - 0.1, 0.10, 0.25, colOrange);
    for (const rxOff of [-sg.w * 0.4, sg.w * 0.4]) {
      pFxStl.get(48).addCylinder(sg.x + rxOff, sg.y + 0.43, sg.z, 0.025, 0.025, 3.0, 8, colEspresso);
    }
  }

  // Indoor architectural stone planters with Jalisco palms/ficus trees
  const planterCoords = [
    [-17.2, -13.5], [17.2, -13.5],
    [-10.2, 12.2], [10.2, 12.2],
    [-17.2, 6.2], [17.2, 6.2],
  ];
  for (const [px, pz] of planterCoords) {
    pFxStn.get(96).addCylinder(px, 0.0, pz, 0.92, 0.98, 0.72, 14, colDark);
    pFxStn.get(96).addCylinder(px, 0.72, pz, 1.04, 1.04, 0.10, 14, colStone);
    pFxWood.get(32).addCylinder(px, 0.62, pz, 0.84, 0.84, 0.08, 12, colTrunk);
    pFxGrn.get(1900).addTreeCluster(px, 0.68, pz, 2, 1.15, 3.8, colTrunk, colGreen);
  }

  // Recycling / Waste Station Trios near seating zones
  for (const [bx, bz] of [[-10.6, 0.0], [10.6, 0.0], [-5.4, -14.8], [5.4, -14.8]]) {
    const binCols = [colDark, colGreen, colOrange];
    for (let i = 0; i < 3; i++) {
      const ox = bx + (i - 1) * 0.46;
      pFxStl.get(48).addBox(ox, 0.46, bz, 0.40, 0.92, 0.40, colEspresso);
      pFxOrg.get(32).addBox(ox, 0.94, bz, 0.42, 0.06, 0.42, binCols[i]);
    }
  }

  // Mezzanine Bistro Tables & Stools on East and West decks (Y = 4.6m)
  for (const side of [-1, 1]) {
    for (const tz of [-10.0, -5.5, -1.0, 3.5, 7.5]) {
      const tx = side * 15.8;
      pFxStl.get(64).addCylinder(tx, mezzY, tz, 0.28, 0.24, 0.04, 10, colEspresso);
      pFxStl.get(64).addCylinder(tx, mezzY + 0.04, tz, 0.045, 0.045, 0.72, 8, colDark);
      pFxWood.get(64).addCylinder(tx, mezzY + 0.76, tz, 0.46, 0.46, 0.05, 14, colWood);
      for (const sa of [0, Math.PI * 0.66, Math.PI * 1.33]) {
        const sx = tx + Math.cos(sa) * 0.72;
        const sz = tz + Math.sin(sa) * 0.72;
        pFxStl.get(48).addCylinder(sx, mezzY, sz, 0.16, 0.16, 0.03, 8, colEspresso);
        pFxStl.get(48).addCylinder(sx, mezzY + 0.03, sz, 0.03, 0.03, 0.56, 8, colDark);
        pFxSeat.get(48).addCylinder(sx, mezzY + 0.59, sz, 0.19, 0.19, 0.05, 10, colOrange);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Warm_Amber_Lighting_Coves
  // ---------------------------------------------------------------------------
  const grpLight = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
  const pLtAmb = createPrimPool(grpLight, matAmberGlow, "light_amber_cove");
  const pLtStl = createPrimPool(grpLight, matSteel, "light_fixture_steel");

  // Continuous ceiling rib warm-amber indirect lighting coves
  for (let i = 0; i <= 10; i++) {
    const rz = -18.0 + i * 3.6;
    pLtAmb.get(32).addBox(-14.2, eaveY + 1.05, rz, 10.6, 0.08, 0.16, colAmber);
    pLtAmb.get(32).addBox(14.2, eaveY + 1.05, rz, 10.6, 0.08, 0.16, colAmber);
  }

  // Mezzanine fascia warm-amber linear coves (underside & edge wash)
  for (const side of [-1, 1]) {
    pLtAmb.get(32).addBox(side * 12.66, mezzY - 0.50, -1.8, 0.12, 0.08, 24.0, colAmber);
    pLtAmb.get(32).addBox(side * 12.50, mezzY + 0.06, -1.8, 0.08, 0.08, 24.0, colAmber);
  }
  pLtAmb.get(32).addBox(0, mezzY - 0.46, brZ + 1.72, 24.8, 0.08, 0.12, colAmber);

  // Column up-light warm-amber collar rings
  for (const cx of colXs) {
    for (const cz of colZs) {
      pLtAmb.get(96).addCylinder(cx, 7.12, cz, 0.47, 0.47, 0.08, 16, colAmber);
      pLtAmb.get(96).addCylinder(cx, 0.72, cz, 0.54, 0.54, 0.07, 12, colAmber);
    }
  }

  // Suspended central atrium halo ring chandeliers
  for (const hz of [-8.0, 0.0, 8.0]) {
    pLtStl.get(220).addRing(0, 8.70, hz, 1.85, 2.08, 0.18, 28, colDark);
    pLtAmb.get(220).addRing(0, 8.64, hz, 1.88, 2.04, 0.08, 28, colAmber);
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4;
      const rx = Math.cos(a) * 1.96;
      const rz = hz + Math.sin(a) * 1.96;
      pLtStl.get(48).addCylinder(rx, 8.88, rz, 0.02, 0.02, 4.3, 8, colEspresso);
    }
  }

  // Warm-amber glowing FIDS flight display panels
  for (const fx of [-4.6, 4.6]) {
    for (const fz of [0.0, -11.4]) {
      pLtAmb.get(32).addBox(fx, 1.48, fz + 0.19, 1.24, 1.66, 0.03, colAmber);
      pLtAmb.get(32).addBox(fx, 1.48, fz - 0.19, 1.24, 1.66, 0.03, colAmber);
    }
  }

  // Under-counter amber toe-kick light bars on gate desks
  for (const gx of [-12.0, 12.0]) {
    pLtAmb.get(32).addBox(gx, 0.10, -12.56, 2.9, 0.08, 0.06, colAmber);
  }

  // Build hierarchical GLTF nodes matching requiredParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNodeIndices = [];
  const namedGroups = [
    ["Walkable_Floor_Slab_Y0", grpFloor],
    ["Perimeter_Walls_With_Open_Portals", grpWalls],
    ["Structural_Columns_And_Arches", grpStruct],
    ["Mezzanine_And_Stair_Core", grpMezz],
    ["Skylight_Or_Ceiling_Ribs", grpRoof],
    ["Interior_Displays_Benches_Fixtures", grpFix],
    ["Warm_Amber_Lighting_Coves", grpLight],
    ["entrance_main", grpEntrance],
  ];

  for (const [nodeName, grp] of namedGroups) {
    childNodeIndices.push(scene.addNode({ name: nodeName, mesh: grp.index }));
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
    parts: [
      rootName,
      ...namedGroups.map(([name]) => name),
    ],
    entrances: [
      {
        id: "entrance_main",
        streetName: "Carretera a Chapala",
        side: "+Z",
        localX: 0,
        localZ: wallZ,
        widthM: 6.4,
        heightM: 4.8,
        hollowDepthM: 5.6,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.id}: ${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`);
}

buildI45();
