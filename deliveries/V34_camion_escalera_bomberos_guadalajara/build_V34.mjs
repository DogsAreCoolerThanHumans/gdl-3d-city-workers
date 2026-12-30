#!/usr/bin/env node
/**
 * Wave-7 Vehicle Shard Builder: V34
 * Camion Escalera Bomberos Guadalajara (Aerial Ladder Fire Truck)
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
const SHARD_ID = "V34";
const BUILDER_NAME = "build_V34.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? raw.queue ?? []);
  const entry = items.find((s) => s.id === id);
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

function aoForY(y, ny, groundY = 0.0, aoStr = 0.28) {
  const h = Math.max(0, y - groundY);
  const g = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 1.4));
  const d = ny < -0.3 ? 0.72 : ny > 0.55 ? 1.04 : 0.96;
  return clamp(g * d, 0.35, 1.05);
}

/**
 * Adds a box aligned to arbitrary local X-rotation (pitch) around pivot (cx, cy, cz).
 */
function addPitchedBox(pool, cx, cy, cz, sx, sy, sz, pitchRad, rgba, opts = {}) {
  const mb = pool.get(24);
  const c = Math.cos(pitchRad);
  const s = Math.sin(pitchRad);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const xform = (lx, ly, lz) => [
    cx + lx,
    cy + ly * c - lz * s,
    cz + ly * s + lz * c,
  ];
  const v000 = xform(-hx, -hy, -hz);
  const v100 = xform(hx, -hy, -hz);
  const v110 = xform(hx, hy, -hz);
  const v010 = xform(-hx, hy, -hz);
  const v001 = xform(-hx, -hy, hz);
  const v101 = xform(hx, -hy, hz);
  const v111 = xform(hx, hy, hz);
  const v011 = xform(-hx, hy, hz);

  mb.addFlatQuad(v001, v101, v111, v011, rgba, opts);
  mb.addFlatQuad(v100, v000, v010, v110, rgba, opts);
  mb.addFlatQuad(v101, v100, v110, v111, rgba, opts);
  mb.addFlatQuad(v000, v001, v011, v010, rgba, opts);
  mb.addFlatQuad(v011, v111, v110, v010, rgba, opts);
  if (!opts.skipBottom) {
    mb.addFlatQuad(v000, v100, v101, v001, rgba, opts);
  }
}

/**
 * Adds a box rotated around both Z (roll) and X (pitch) around (cx, cy, cz).
 */
function addRotatedBox(pool, cx, cy, cz, sx, sy, sz, yaw, pitch, rgba, opts = {}) {
  const mb = pool.get(24);
  const cyw = Math.cos(yaw);
  const syw = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const xform = (lx, ly, lz) => {
    // Pitch around X first, then yaw around Y
    const py = ly * cp - lz * sp;
    const pz = ly * sp + lz * cp;
    return [
      cx + lx * cyw + pz * syw,
      cy + py,
      cz - lx * syw + pz * cyw,
    ];
  };
  const v000 = xform(-hx, -hy, -hz);
  const v100 = xform(hx, -hy, -hz);
  const v110 = xform(hx, hy, -hz);
  const v010 = xform(-hx, hy, -hz);
  const v001 = xform(-hx, -hy, hz);
  const v101 = xform(hx, -hy, hz);
  const v111 = xform(hx, hy, hz);
  const v011 = xform(-hx, hy, hz);

  mb.addFlatQuad(v001, v101, v111, v011, rgba, opts);
  mb.addFlatQuad(v100, v000, v010, v110, rgba, opts);
  mb.addFlatQuad(v101, v100, v110, v111, rgba, opts);
  mb.addFlatQuad(v000, v001, v011, v010, rgba, opts);
  mb.addFlatQuad(v011, v111, v110, v010, rgba, opts);
  mb.addFlatQuad(v000, v100, v101, v001, rgba, opts);
}

/**
 * Adds a beveled cylinder/tube segment running along the X axis (for axles, wheels, drums).
 */
function addCylinderX(pool, cx, cy, cz, x0, x1, r0, r1, segs, rgba, opts = {}) {
  const cap0 = opts.cap0 ?? true;
  const cap1 = opts.cap1 ?? true;
  const aoStr = opts.aoStrength ?? 0.28;
  const uvScale = opts.uvScale ?? 1.2;
  const needed = (segs + 1) * 2 + (cap0 ? segs + 2 : 0) + (cap1 ? segs + 2 : 0);
  const mb = pool.get(needed);

  const dx = x1 - x0;
  const dr = r1 - r0;
  const len = Math.hypot(dx, dr) || 1;
  const nxSlope = -dr / len;
  const nrSlope = dx / len;

  const ring0 = mb.vertexCount;
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const y = cy + r0 * ca;
    const z = cz + r0 * sa;
    const [nx, ny, nz] = norm3(nxSlope, nrSlope * ca, nrSlope * sa);
    const f = aoForY(y, ny, 0.0, aoStr);
    mb.addVertex(cx + x0, y, z, nx, ny, nz, (i / segs) * uvScale, x0 * uvScale, shadeColor(rgba, f));
  }
  const ring1 = mb.vertexCount;
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const y = cy + r1 * ca;
    const z = cz + r1 * sa;
    const [nx, ny, nz] = norm3(nxSlope, nrSlope * ca, nrSlope * sa);
    const f = aoForY(y, ny, 0.0, aoStr);
    mb.addVertex(cx + x1, y, z, nx, ny, nz, (i / segs) * uvScale, x1 * uvScale, shadeColor(rgba, f));
  }

  for (let i = 0; i < segs; i++) {
    const a = ring0 + i;
    const b = ring0 + i + 1;
    const c = ring1 + i + 1;
    const d = ring1 + i;
    if (dx >= 0) {
      mb.addQuad(a, b, c, d);
    } else {
      mb.addQuad(a, d, c, b);
    }
  }

  if (cap0 && r0 > 1e-4) {
    const signX = dx >= 0 ? -1 : 1;
    const center = mb.addVertex(cx + x0, cy, cz, signX, 0, 0, 0.5, 0.5, shadeColor(rgba, aoForY(cy, 0, 0, aoStr)));
    const start = mb.vertexCount;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * ca;
      const z = cz + r0 * sa;
      mb.addVertex(cx + x0, y, z, signX, 0, 0, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, aoForY(y, 0, 0, aoStr)));
    }
    for (let i = 0; i < segs; i++) {
      if (signX < 0) mb.addTriangle(center, start + i + 1, start + i);
      else mb.addTriangle(center, start + i, start + i + 1);
    }
  }

  if (cap1 && r1 > 1e-4) {
    const signX = dx >= 0 ? 1 : -1;
    const center = mb.addVertex(cx + x1, cy, cz, signX, 0, 0, 0.5, 0.5, shadeColor(rgba, aoForY(cy, 0, 0, aoStr)));
    const start = mb.vertexCount;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * ca;
      const z = cz + r1 * sa;
      mb.addVertex(cx + x1, y, z, signX, 0, 0, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, aoForY(y, 0, 0, aoStr)));
    }
    for (let i = 0; i < segs; i++) {
      if (signX > 0) mb.addTriangle(center, start + i, start + i + 1);
      else mb.addTriangle(center, start + i + 1, start + i);
    }
  }
}

/**
 * Adds a lathe solid revolving around the X axis. profile = [[xLocal, radius], ...].
 */
function addLatheX(pool, cx, cy, cz, profile, segs, rgba, opts = {}) {
  const aoStr = opts.aoStrength ?? 0.25;
  const uvScale = opts.uvScale ?? 1.5;
  const rings = profile.length;
  const needed = rings * (segs + 1);
  const mb = pool.get(needed);

  const ringStarts = [];
  for (let r = 0; r < rings; r++) {
    const [px, rad] = profile[r];
    const [px0, rad0] = profile[Math.max(0, r - 1)];
    const [px1, rad1] = profile[Math.min(rings - 1, r + 1)];
    const dx = px1 - px0;
    const dr = rad1 - rad0;
    const len = Math.hypot(dx, dr) || 1;
    const nxSlope = -dr / len;
    const nrSlope = dx / len;

    const start = mb.vertexCount;
    ringStarts.push(start);
    const vCoord = (r / Math.max(1, rings - 1)) * uvScale;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + rad * ca;
      const z = cz + rad * sa;
      const [nx, ny, nz] = norm3(nxSlope, nrSlope * ca, nrSlope * sa);
      const f = aoForY(y, ny, 0.0, aoStr);
      mb.addVertex(cx + px, y, z, nx, ny, nz, (i / segs) * uvScale, vCoord, shadeColor(rgba, f));
    }
  }

  for (let r = 0; r < rings - 1; r++) {
    const r0 = ringStarts[r];
    const r1 = ringStarts[r + 1];
    for (let i = 0; i < segs; i++) {
      mb.addQuad(r0 + i, r0 + i + 1, r1 + i + 1, r1 + i);
    }
  }
}

/**
 * Adds a cylinder between two arbitrary 3D points p0 -> p1.
 */
function addStrut(pool, p0, p1, radius, segs, rgba, opts = {}) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) return;
  const tx = dx / len;
  const ty = dy / len;
  const tz = dz / len;
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(ty) > 0.92) {
    ux = 1; uy = 0; uz = 0;
  }
  const bx = ty * uz - tz * uy;
  const by = tz * ux - tx * uz;
  const bz = tx * uy - ty * ux;
  const [n1x, n1y, n1z] = norm3(bx, by, bz);
  const [n2x, n2y, n2z] = cross3(tx, ty, tz, n1x, n1y, n1z);

  const mb = pool.get((segs + 1) * 2 + (segs + 2) * 2);
  const aoStr = opts.aoStrength ?? 0.24;
  const r0 = mb.vertexCount;
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = n1x * ca + n2x * sa;
    const ny = n1y * ca + n2y * sa;
    const nz = n1z * ca + n2z * sa;
    const x = p0[0] + radius * nx;
    const y = p0[1] + radius * ny;
    const z = p0[2] + radius * nz;
    mb.addVertex(x, y, z, nx, ny, nz, i / segs, 0, shadeColor(rgba, aoForY(y, ny, 0, aoStr)));
  }
  const r1 = mb.vertexCount;
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = n1x * ca + n2x * sa;
    const ny = n1y * ca + n2y * sa;
    const nz = n1z * ca + n2z * sa;
    const x = p1[0] + radius * nx;
    const y = p1[1] + radius * ny;
    const z = p1[2] + radius * nz;
    mb.addVertex(x, y, z, nx, ny, nz, i / segs, len, shadeColor(rgba, aoForY(y, ny, 0, aoStr)));
  }
  for (let i = 0; i < segs; i++) {
    mb.addQuad(r0 + i, r0 + i + 1, r1 + i + 1, r1 + i);
  }
  if (opts.cap !== false) {
    const c0 = mb.addVertex(p0[0], p0[1], p0[2], -tx, -ty, -tz, 0.5, 0.5, shadeColor(rgba, aoForY(p0[1], -ty, 0, aoStr)));
    for (let i = 0; i < segs; i++) {
      mb.addTriangle(c0, r0 + i + 1, r0 + i);
    }
    const c1 = mb.addVertex(p1[0], p1[1], p1[2], tx, ty, tz, 0.5, 0.5, shadeColor(rgba, aoForY(p1[1], ty, 0, aoStr)));
    for (let i = 0; i < segs; i++) {
      mb.addTriangle(c1, r1 + i, r1 + i + 1);
    }
  }
}

/**
 * Adds a box to a pool directly.
 */
function addBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  pool.get(24).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

/**
 * Adds a single sculpted wheel assembly (tire + tread blocks + alloy rim + lug nuts + brake rotor/caliper).
 */
function buildSingleTire(tirePool, rimPool, rotorPool, redPool, cx, cy, cz, sideSign, tireWidth, outerR, rimR, isDualInner = false) {
  const hw = tireWidth * 0.5;
  const shoulderR = outerR - 0.045;
  const beadR = rimR + 0.015;
  // Cross-section lathe profile around X axis (winding oriented outward)
  const profile = [
    [-hw * 0.80, beadR],
    [-hw * 0.96, beadR + (shoulderR - beadR) * 0.35],
    [-hw * 1.00, beadR + (shoulderR - beadR) * 0.72],
    [-hw * 0.92, shoulderR],
    [-hw * 0.78, outerR - 0.012],
    [-hw * 0.50, outerR - 0.008],
    [0.0, outerR - 0.008],
    [hw * 0.50, outerR - 0.008],
    [hw * 0.78, outerR - 0.012],
    [hw * 0.92, shoulderR],
    [hw * 1.00, beadR + (shoulderR - beadR) * 0.72],
    [hw * 0.96, beadR + (shoulderR - beadR) * 0.35],
    [hw * 0.80, beadR],
  ];
  // Scale tread-bottom slightly down so outer lug blocks sit exactly at Y = 0.000
  const rubberColor = hexToLinear("#2A2826");
  const rubberSide = hexToLinear("#34312E");
  const rimColor = hexToLinear("#CFC8BC");
  const hubDark = hexToLinear("#2E2C2A");
  const rotorColor = hexToLinear("#6F6A63");
  const caliperRed = hexToLinear("#C83226");

  addLatheX(tirePool, cx, cy, cz, profile, 36, rubberColor, { aoStrength: 0.25, uvScale: 2.0 });

  // Sidewall raised rib ring on outer face
  addCylinderX(tirePool, cx, cy, cz, sideSign * (hw * 0.94), sideSign * (hw * 0.99), rimR + 0.08, rimR + 0.055, 28, rubberSide, { cap0: false, cap1: false });

  // 3D tread lug blocks around the circumference (outer radius reaches exactly outerR = 0.560m)
  const treadCount = 28;
  const lugW = tireWidth * 0.22;
  const lugH = 0.016;
  const lugLen = (TAU * outerR) / treadCount * 0.62;
  for (let i = 0; i < treadCount; i++) {
    const a = (TAU * i) / treadCount;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rCenter = outerR - 0.0015 - lugH * 0.5;
    const ly = cy + rCenter * ca;
    const lz = cz + rCenter * sa;
    // Center row + two shoulder rows with alternating stagger
    const offsets = [-tireWidth * 0.27, 0, tireWidth * 0.27];
    for (let r = 0; r < 3; r++) {
      const stagger = r === 1 ? (Math.PI / treadCount) : 0;
      const aa = a + stagger;
      const cca = Math.cos(aa);
      const ssa = Math.sin(aa);
      const py = cy + rCenter * cca;
      const pz = cz + rCenter * ssa;
      addPitchedBox(tirePool, cx + offsets[r], py, pz, lugW, lugH, lugLen, -aa, rubberColor, { aoStrength: 0.18, skipBottom: true });
    }
    // Keep unused variables clean
    void ly;
    void lz;
  }

  // Deep-dish commercial alloy rim
  const rimProfile = [
    [sideSign * (hw * 0.78), rimR + 0.018],
    [sideSign * (hw * 0.84), rimR + 0.014],
    [sideSign * (hw * 0.82), rimR - 0.018],
    [sideSign * (hw * 0.34), rimR - 0.032],
    [sideSign * (hw * 0.30), 0.16],
    [-sideSign * (hw * 0.50), 0.16],
    [-sideSign * (hw * 0.54), rimR - 0.025],
    [-sideSign * (hw * 0.78), rimR + 0.015],
  ];
  addLatheX(rimPool, cx, cy, cz, sideSign > 0 ? rimProfile : [...rimProfile].reverse(), 28, rimColor, { aoStrength: 0.22, uvScale: 1.5 });

  // Outer hub face plate & ventilation slots / spokes (visible on outer tires)
  if (!isDualInner) {
    const faceX = cx + sideSign * (hw * 0.48);
    // Raised center axle hub dome
    addCylinderX(rimPool, cx, cy, cz, sideSign * (hw * 0.28), sideSign * (hw * 0.74), 0.145, 0.125, 18, hubDark);
    addCylinderX(rimPool, cx, cy, cz, sideSign * (hw * 0.72), sideSign * (hw * 0.80), 0.115, 0.095, 18, rimColor);

    // 10 radial spokes + 10 lug nuts
    for (let i = 0; i < 10; i++) {
      const a = (TAU * i) / 10;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Lug nut
      const nr = 0.175;
      addCylinderX(rimPool, cx, cy + nr * ca, cz + nr * sa, sideSign * (hw * 0.32), sideSign * (hw * 0.52), 0.018, 0.016, 6, rimColor);
      // Spoke rib connecting hub to outer rim barrel
      const sr = (0.20 + rimR - 0.025) * 0.5;
      const sLen = (rimR - 0.22);
      addPitchedBox(rimPool, faceX - sideSign * 0.03, cy + sr * ca, cz + sr * sa, 0.045, sLen, 0.042, -a, rimColor, { aoStrength: 0.2 });
    }
  }

  // Internal vented brake rotor & red caliper (always included per wheel assembly)
  const rotorX = cx - sideSign * (hw * 0.16);
  addCylinderX(rotorPool, rotorX, cy, cz, -0.022, 0.022, 0.235, 0.235, 24, rotorColor, { aoStrength: 0.3 });
  // Caliper housing mounted on top-rear quadrant
  addBox(redPool, rotorX, cy + 0.14, cz - 0.13, 0.09, 0.13, 0.15, caliperRed, { aoStrength: 0.25 });
}

function buildTruck() {
  const entry = loadQueueEntry(SHARD_ID);
  const scene = new GltfSceneBuilder(`GDL_${SHARD_ID}_Bomberos_Ladder`);

  // Materials (all warm Zero-Blue OLED compliant)
  const matRedPaint = scene.addMaterial("FireRed_Paint", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.34,
  });
  const matCreamWhite = scene.addMaterial("WarmCream_Livery", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.10,
    roughnessFactor: 0.36,
  });
  const matAluminum = scene.addMaterial("Brushed_Aluminum", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.28,
  });
  const matBrass = scene.addMaterial("Warm_Brass_Gold", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.85,
    roughnessFactor: 0.26,
  });
  const matDarkTrim = scene.addMaterial("Dark_Rubber_Chassis", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.82,
  });
  const matGlass = scene.addMaterial("Smoked_Cab_Glass", {
    baseColorFactor: [0.22, 0.19, 0.16, 0.78],
    metallicFactor: 0.15,
    roughnessFactor: 0.09,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matInterior = scene.addMaterial("Cab_Interior_Trim", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.84,
  });
  const matEmissiveAmber = scene.addMaterial("Emissive_Amber_Warm", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.20,
    emissiveFactor: [0.95, 0.56, 0.12],
  });
  const matEmissiveRed = scene.addMaterial("Emissive_Red_Warm", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.22,
    emissiveFactor: [0.88, 0.16, 0.08],
  });
  const matEmissiveHead = scene.addMaterial("Emissive_Headlight_Warm", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.15,
    emissiveFactor: [0.98, 0.84, 0.58],
  });

  // Palette (linear RGBA)
  const C_RED = hexToLinear("#C83226");
  const C_RED_DARK = hexToLinear("#9A221A");
  const C_CREAM = hexToLinear("#F2EFEA");
  const C_AMBER = hexToLinear("#FFB74D");
  const C_DARK = hexToLinear("#2E2C2A");
  const C_DARK_SOFT = hexToLinear("#3E3A36");
  const C_BRASS = hexToLinear("#D8914E");
  const C_ORANGE = hexToLinear("#FF6B00");
  const C_ALU = hexToLinear("#CBC4B8");
  const C_ALU_DARK = hexToLinear("#9D968A");
  const C_STEEL = hexToLinear("#56524C");
  const C_SEAT = hexToLinear("#4A4038");
  const C_DASH = hexToLinear("#36312C");
  const C_GLASS_TINT = hexToLinear("#463E34", 0.78);
  const C_HEAD_WARM = hexToLinear("#FFE6B8");

  // -------------------------------------------------------------------------
  // 1. Chassis_Body_Shell
  // -------------------------------------------------------------------------
  const grpBody = scene.createMeshGroup("Chassis_Body_Shell");
  const bodyRed = createPrimPool(grpBody, matRedPaint, "body_red");
  const bodyCream = createPrimPool(grpBody, matCreamWhite, "body_cream");
  const bodyAlu = createPrimPool(grpBody, matAluminum, "body_alu");
  const bodyBrass = createPrimPool(grpBody, matBrass, "body_brass");
  const bodyDark = createPrimPool(grpBody, matDarkTrim, "body_dark");
  const bodyOrange = createPrimPool(grpBody, matCreamWhite, "body_orange"); // painted orange accents via COLOR_0

  // --- Dual steel C-channel chassis rails & underbody drivetrain ---
  for (const sx of [-0.46, 0.46]) {
    addBox(bodyDark, sx, 0.66, 0.0, 0.12, 0.24, 9.90, C_DARK);
    addBox(bodyDark, sx, 0.78, 0.0, 0.18, 0.03, 9.90, C_STEEL);
    addBox(bodyDark, sx, 0.54, 0.0, 0.18, 0.03, 9.90, C_STEEL);
  }
  for (const cz of [-4.4, -3.2, -1.7, -0.4, 0.9, 2.1, 3.9, 4.7]) {
    addBox(bodyDark, 0, 0.66, cz, 0.92, 0.18, 0.12, C_STEEL);
  }
  // Front & rear solid axles + differential housings
  addCylinderX(bodyDark, 0, 0.56, 3.10, -1.04, 1.04, 0.075, 0.075, 14, C_DARK);
  addBox(bodyDark, 0.10, 0.56, 3.10, 0.30, 0.26, 0.26, C_STEEL);
  addCylinderX(bodyDark, 0, 0.56, -2.45, -1.00, 1.00, 0.095, 0.095, 14, C_DARK);
  addBox(bodyDark, 0.0, 0.56, -2.45, 0.38, 0.34, 0.34, C_STEEL);
  // Driveshaft & transmission sump
  addStrut(bodyDark, [0, 0.60, 1.95], [0, 0.56, -2.40], 0.065, 10, C_STEEL);
  addBox(bodyDark, 0, 0.60, 2.35, 0.56, 0.34, 1.15, C_STEEL);
  // Under-frame fuel tank (left) & DEF/air tanks (right)
  addCylinderX(bodyAlu, -0.82, 0.62, 0.92, -0.26, 0.26, 0.20, 0.20, 14, C_ALU);
  addCylinderX(bodyDark, 0.80, 0.62, 0.92, -0.22, 0.22, 0.17, 0.17, 12, C_DARK);

  // Leaf springs on front and rear axles
  for (const sx of [-0.58, 0.58]) {
    addBox(bodyDark, sx, 0.64, 3.10, 0.08, 0.06, 1.24, C_STEEL);
    addBox(bodyDark, sx, 0.66, -2.45, 0.10, 0.08, 1.48, C_STEEL);
  }

  // --- Forward Crew Cab (Z = +1.70 to +4.95, X = ±1.21, Y = 0.72..2.92) ---
  // Lower cab body (below beltline, split cleanly around front wheel well at Z=3.10)
  addBox(bodyRed, 0, 1.18, 4.35, 2.40, 0.92, 1.20, C_RED); // front nose apron
  addBox(bodyRed, 0, 1.18, 2.08, 2.40, 0.92, 0.78, C_RED); // rear crew lower
  addBox(bodyRed, 0, 1.44, 3.10, 2.00, 0.52, 1.38, C_RED); // inner wheel well bridge
  // Cab floor sill skirt
  for (const sx of [-1.20, 1.20]) {
    addBox(bodyRed, sx, 0.88, 4.18, 0.06, 0.24, 0.86, C_RED_DARK);
    addBox(bodyRed, sx, 0.88, 2.04, 0.06, 0.24, 0.70, C_RED_DARK);
    // Diamond-plate cab boarding steps
    addBox(bodyAlu, sx * 0.99, 0.56, 4.02, 0.14, 0.04, 0.58, C_ALU);
    addBox(bodyAlu, sx * 0.99, 0.56, 2.12, 0.14, 0.04, 0.58, C_ALU);
    addBox(bodyAlu, sx * 0.97, 0.78, 4.02, 0.10, 0.035, 0.56, C_ALU);
    addBox(bodyAlu, sx * 0.97, 0.78, 2.12, 0.10, 0.035, 0.56, C_ALU);
    // Front wheel arch flared fender
    const archSegs = 14;
    for (let i = 0; i < archSegs; i++) {
      const a0 = -Math.PI * 0.42 + (Math.PI * 0.84 * i) / archSegs;
      const a1 = -Math.PI * 0.42 + (Math.PI * 0.84 * (i + 1)) / archSegs;
      const am = 0.5 * (a0 + a1);
      const rArch = 0.66;
      const fy = 0.56 + rArch * Math.cos(am);
      const fz = 3.10 + rArch * Math.sin(am);
      const segLen = rArch * (a1 - a0) * 1.12;
      addPitchedBox(bodyRed, sx * 1.01, fy, fz, 0.12, 0.065, segLen, am, C_RED_DARK);
      addPitchedBox(bodyDark, sx * 1.045, fy, fz, 0.035, 0.045, segLen, am, C_DARK);
    }
  }

  // Cab mid-belt & cream-white livery stripe (front & sides)
  addBox(bodyRed, 0, 1.56, 3.33, 2.42, 0.34, 3.24, C_RED);
  addBox(bodyCream, 0, 1.62, 3.34, 2.44, 0.18, 3.26, C_CREAM);
  addBox(bodyOrange, 0, 1.50, 3.34, 2.445, 0.055, 3.265, C_ORANGE);

  // Cab upper pillars (hollow interior for seats & glazing!)
  const pillarX = [-1.14, 1.14];
  for (const sx of pillarX) {
    // A-pillar (sloped back along windshield)
    addStrut(bodyRed, [sx, 1.68, 4.90], [sx, 2.74, 4.48], 0.065, 8, C_RED);
    // B-pillar between front door and crew door
    addBox(bodyRed, sx, 2.22, 3.32, 0.12, 1.08, 0.16, C_RED);
    // C-pillar at rear corner of cab
    addBox(bodyRed, sx, 2.22, 1.78, 0.14, 1.08, 0.20, C_RED);
    // Upper cab door header rail
    addBox(bodyRed, sx, 2.72, 3.12, 0.14, 0.18, 2.76, C_RED);
    // Chrome grab handles beside cab doors
    addStrut(bodyAlu, [sx * 1.07, 1.40, 3.55], [sx * 1.07, 2.02, 3.55], 0.018, 8, C_ALU);
    addStrut(bodyAlu, [sx * 1.07, 1.40, 2.05], [sx * 1.07, 2.02, 2.05], 0.018, 8, C_ALU);
    // Door recessed seam molding
    addBox(bodyDark, sx * 1.06, 1.38, 3.44, 0.015, 0.85, 0.02, C_DARK);
    addBox(bodyDark, sx * 1.06, 1.38, 2.74, 0.015, 0.85, 0.02, C_DARK);
    // Door paddle handles
    addBox(bodyAlu, sx * 1.07, 1.44, 3.58, 0.03, 0.09, 0.14, C_ALU);
    addBox(bodyAlu, sx * 1.07, 1.44, 2.60, 0.03, 0.09, 0.14, C_ALU);
    // Brass unit badge plate on front cab doors
    addBox(bodyBrass, sx * 1.07, 1.24, 4.02, 0.02, 0.24, 0.24, C_BRASS);
  }
  // Center windshield mullion
  addStrut(bodyDark, [0, 1.68, 4.92], [0, 2.74, 4.50], 0.042, 6, C_DARK);
  // Cab rear wall (with opening for small rear window)
  addBox(bodyRed, -0.78, 2.22, 1.74, 0.86, 1.04, 0.12, C_RED);
  addBox(bodyRed, 0.78, 2.22, 1.74, 0.86, 1.04, 0.12, C_RED);
  addBox(bodyRed, 0, 2.58, 1.74, 0.74, 0.34, 0.12, C_RED);
  addBox(bodyRed, 0, 1.88, 1.74, 0.74, 0.36, 0.12, C_RED);

  // Cab roof crown (multi-step chamfered aero cap)
  addBox(bodyCream, 0, 2.78, 3.12, 2.38, 0.12, 2.86, C_CREAM);
  addBox(bodyCream, 0, 2.86, 3.08, 2.18, 0.08, 2.56, C_CREAM);
  addBox(bodyRed, 0, 2.74, 4.52, 2.36, 0.14, 0.20, C_RED);
  // Roof raised skylight hatch surround
  addBox(bodyAlu, 0, 2.91, 2.55, 0.78, 0.05, 0.66, C_ALU);

  // Front radiator grille & horizontal chrome louver bars
  addBox(bodyDark, 0, 1.24, 4.96, 1.44, 0.56, 0.06, C_DARK);
  addBox(bodyAlu, 0, 1.24, 4.97, 1.50, 0.62, 0.04, C_ALU);
  addBox(bodyDark, 0, 1.24, 4.985, 1.38, 0.50, 0.03, C_DARK);
  for (let i = 0; i < 6; i++) {
    const gy = 1.04 + i * 0.08;
    addBox(bodyAlu, 0, gy, 5.00, 1.34, 0.032, 0.03, C_ALU);
  }
  // Center front emblem shield ("Bomberos GDL")
  addBox(bodyBrass, 0, 1.62, 4.98, 0.26, 0.22, 0.04, C_BRASS);
  addBox(bodyRed, 0, 1.62, 4.995, 0.18, 0.15, 0.03, C_RED);

  // Twin West Coast side mirrors with tubular arms (tucked neatly within X = ±1.275)
  for (const side of [-1, 1]) {
    const mx = side * 1.245;
    addBox(bodyAlu, mx, 2.18, 4.30, 0.05, 0.52, 0.18, C_ALU);
    addBox(bodyDark, mx - side * 0.015, 2.18, 4.28, 0.03, 0.46, 0.14, C_DARK);
    addStrut(bodyAlu, [side * 1.15, 2.42, 4.36], [mx, 2.42, 4.30], 0.016, 6, C_ALU);
    addStrut(bodyAlu, [side * 1.15, 1.94, 4.36], [mx, 1.94, 4.30], 0.016, 6, C_ALU);
    addStrut(bodyAlu, [side * 1.16, 2.08, 4.62], [mx, 2.02, 4.32], 0.014, 6, C_ALU);
  }

  // Vertical chrome exhaust stack behind cab (right side)
  addStrut(bodyAlu, [1.05, 0.72, 1.60], [1.05, 2.98, 1.60], 0.062, 12, C_ALU);
  addCylinderX(bodyAlu, 1.05, 2.98, 1.60, -0.02, 0.08, 0.06, 0.06, 10, C_ALU);
  addBox(bodyDark, 1.05, 1.75, 1.60, 0.16, 1.10, 0.16, C_STEEL); // perforated heat shield

  // --- Rear Apparatus Body (Z = -5.10 to +1.42, X = ±1.24, Y = 0.62..2.38) ---
  // Main structural lower & upper apparatus body shell
  addBox(bodyRed, 0, 1.50, -0.35, 2.44, 1.76, 3.22, C_RED); // front/midship section ahead of rear axle
  addBox(bodyRed, 0, 1.50, -4.18, 2.44, 1.76, 1.84, C_RED); // rear section behind rear axle
  addBox(bodyRed, 0, 1.86, -2.45, 2.44, 1.04, 1.68, C_RED); // over rear axle bridge
  addBox(bodyRed, 0, 1.10, -2.45, 1.38, 0.72, 1.68, C_RED); // inner rear wheel well core

  // Rear apparatus body horizontal cream-white & orange livery bands
  for (const side of [-1, 1]) {
    addBox(bodyCream, side * 1.225, 1.62, -1.84, 0.025, 0.18, 6.46, C_CREAM);
    addBox(bodyOrange, side * 1.23, 1.50, -1.84, 0.022, 0.055, 6.46, C_ORANGE);
    addBox(bodyCream, side * 1.225, 1.02, -0.35, 0.025, 0.08, 3.16, C_CREAM);
    addBox(bodyCream, side * 1.225, 1.02, -4.18, 0.025, 0.08, 1.78, C_CREAM);
    // Upper rub-rail trim
    addBox(bodyAlu, side * 1.235, 2.36, -1.84, 0.04, 0.07, 6.50, C_ALU);
    // Lower rub-rail skirt trim
    addBox(bodyAlu, side * 1.235, 0.65, -0.35, 0.04, 0.07, 3.16, C_ALU);
    addBox(bodyAlu, side * 1.235, 0.65, -4.18, 0.04, 0.07, 1.78, C_ALU);
    // Rear wheel arch flared fender
    const rSegs = 14;
    for (let i = 0; i < rSegs; i++) {
      const a0 = -Math.PI * 0.44 + (Math.PI * 0.88 * i) / rSegs;
      const a1 = -Math.PI * 0.44 + (Math.PI * 0.88 * (i + 1)) / rSegs;
      const am = 0.5 * (a0 + a1);
      const rArch = 0.67;
      const fy = 0.56 + rArch * Math.cos(am);
      const fz = -2.45 + rArch * Math.sin(am);
      const segLen = rArch * (a1 - a0) * 1.12;
      addPitchedBox(bodyRed, side * 1.21, fy, fz, 0.09, 0.07, segLen, am, C_RED_DARK);
      addPitchedBox(bodyDark, side * 1.245, fy, fz, 0.03, 0.045, segLen, am, C_DARK);
    }
  }

  // Roll-up slatted aluminum compartment shutter doors (both sides!)
  const bays = [
    { z: -0.02, w: 1.04, y0: 0.78, y1: 2.20 },
    { z: -1.16, w: 1.04, y0: 0.78, y1: 2.20 },
    { z: -2.45, w: 1.18, y0: 1.40, y1: 2.20 },
    { z: -3.72, w: 0.96, y0: 0.78, y1: 2.20 },
    { z: -4.64, w: 0.70, y0: 0.78, y1: 2.20 },
  ];
  for (const side of [-1, 1]) {
    for (const b of bays) {
      const cx = side * 1.23;
      const h = b.y1 - b.y0;
      const cy = 0.5 * (b.y0 + b.y1);
      // Recessed door frame
      addBox(bodyDark, cx, cy, b.z, 0.025, h + 0.04, b.w + 0.04, C_DARK);
      // Horizontal aluminum shutter slats
      const slats = Math.max(6, Math.round(h / 0.085));
      for (let s = 0; s < slats; s++) {
        const sy = b.y0 + ((s + 0.5) * h) / slats;
        addBox(bodyAlu, cx + side * 0.014, sy, b.z, 0.018, (h / slats) * 0.78, b.w - 0.04, s % 2 === 0 ? C_ALU : C_ALU_DARK);
      }
      // Pull bar handle at bottom of shutter
      addBox(bodyDark, cx + side * 0.026, b.y0 + 0.06, b.z, 0.022, 0.028, b.w - 0.14, C_DARK);
    }
  }

  // Midship Fire Pump Operator Panel (Z = +0.54..+1.34, both sides)
  for (const side of [-1, 1]) {
    const px = side * 1.235;
    addBox(bodyAlu, px, 1.46, 0.94, 0.03, 1.38, 0.78, C_STEEL);
    // Brass pressure gauges (2x3 grid)
    for (let gx = -1; gx <= 1; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        addCylinderX(bodyBrass, px + side * 0.02, 1.88 + gy * 0.16, 0.94 + gx * 0.20, -0.01, 0.02, 0.055, 0.055, 10, C_BRASS);
        addCylinderX(bodyCream, px + side * 0.028, 1.88 + gy * 0.16, 0.94 + gx * 0.20, -0.005, 0.01, 0.042, 0.042, 10, C_CREAM);
      }
    }
    // Large intake steamer coupling + 2 discharge valves
    addCylinderX(bodyBrass, px + side * 0.01, 1.08, 0.94, -0.03, 0.03, 0.11, 0.10, 12, C_BRASS);
    addCylinderX(bodyBrass, px + side * 0.01, 1.42, 0.76, -0.02, 0.025, 0.065, 0.06, 10, C_BRASS);
    addCylinderX(bodyBrass, px + side * 0.01, 1.42, 1.12, -0.02, 0.025, 0.065, 0.06, 10, C_BRASS);
    // Valve T-handles
    addBox(bodyRed, px + side * 0.025, 1.66, 0.74, 0.03, 0.03, 0.11, C_RED);
    addBox(bodyOrange, px + side * 0.025, 1.66, 0.94, 0.03, 0.03, 0.11, C_ORANGE);
    addBox(bodyBrass, px + side * 0.025, 1.66, 1.14, 0.03, 0.03, 0.11, C_BRASS);
  }

  // Stabilizer / Outrigger Jack Housings (front & rear, retracted above clearance)
  for (const jz of [1.26, -4.55]) {
    for (const side of [-1, 1]) {
      addBox(bodyDark, side * 1.18, 0.62, jz, 0.14, 0.34, 0.28, C_DARK);
      addBox(bodyOrange, side * 1.24, 0.50, jz, 0.05, 0.10, 0.30, C_ORANGE);
      addBox(bodyAlu, side * 1.18, 0.42, jz, 0.18, 0.04, 0.26, C_ALU); // jack footpad
    }
  }

  // Upper checkered deck catwalk + raised perimeter safety rails
  addBox(bodyAlu, 0, 2.40, -1.84, 2.40, 0.05, 6.46, C_ALU);
  for (const side of [-1, 1]) {
    addBox(bodyRed, side * 1.16, 2.52, -1.84, 0.07, 0.22, 6.46, C_RED);
    addBox(bodyAlu, side * 1.16, 2.66, -1.84, 0.04, 0.04, 6.46, C_ALU);
  }
  // Rear boarding access ladder climbing up tailboard (-Z face)
  for (const lx of [-0.92, -0.58]) {
    addStrut(bodyAlu, [lx, 0.72, -5.12], [lx, 2.56, -5.12], 0.022, 8, C_ALU);
  }
  for (let r = 0; r < 7; r++) {
    const ry = 0.88 + r * 0.26;
    addCylinderX(bodyAlu, -0.75, ry, -5.12, -0.17, 0.17, 0.016, 0.016, 8, C_ALU);
  }

  // Rear safety cones stowed on tailboard deck
  for (const cx of [0.82, 0.98]) {
    addBox(bodyDark, cx, 2.44, -4.86, 0.22, 0.03, 0.22, C_DARK);
    bodyOrange.get(24).addCylinder(cx, 2.455, -4.86, 0.09, 0.025, 0.36, 10, C_ORANGE);
    bodyCream.get(24).addCylinder(cx, 2.62, -4.86, 0.062, 0.048, 0.07, 10, C_CREAM);
  }

  // Rear compartment roll-up door
  addBox(bodyDark, 0, 1.48, -5.11, 1.12, 1.38, 0.04, C_DARK);
  for (let s = 0; s < 14; s++) {
    const sy = 0.84 + s * 0.092;
    addBox(bodyAlu, 0, sy, -5.13, 1.06, 0.07, 0.02, s % 2 === 0 ? C_ALU : C_ALU_DARK);
  }

  // --- Aerial Ladder Turntable, Lift Cylinders & 3-Section Truss Ladder ---
  // Heavy turntable pedestal base
  bodyDark.get(64).addCylinder(0, 2.40, -1.78, 0.78, 0.74, 0.14, 24, C_DARK);
  bodyRed.get(64).addCylinder(0, 2.54, -1.78, 0.68, 0.68, 0.16, 24, C_RED);
  bodyBrass.get(64).addCylinder(0, 2.52, -1.78, 0.72, 0.72, 0.05, 24, C_BRASS); // slew gear ring
  // Side heel cheeks rising from turntable to hold ladder pivot
  for (const side of [-1, 1]) {
    addBox(bodyRed, side * 0.44, 2.86, -1.78, 0.12, 0.46, 0.68, C_RED);
    addCylinderX(bodyBrass, side * 0.44, 3.00, -1.78, -0.09, 0.09, 0.08, 0.08, 12, C_BRASS);
  }
  // Operator control pedestal on turntable
  addBox(bodyAlu, -0.68, 2.74, -1.52, 0.34, 0.42, 0.28, C_STEEL);
  addBox(bodyDark, -0.68, 2.96, -1.52, 0.36, 0.08, 0.30, C_DARK);
  addBox(bodyOrange, -0.68, 3.04, -1.50, 0.04, 0.12, 0.04, C_ORANGE); // joystick lever

  // Dual hydraulic elevation rams
  for (const side of [-1, 1]) {
    addStrut(bodyRed, [side * 0.36, 2.66, -1.35], [side * 0.36, 2.96, -0.15], 0.068, 10, C_RED);
    addStrut(bodyAlu, [side * 0.36, 2.86, -0.55], [side * 0.36, 3.12, 0.50], 0.044, 10, C_ALU);
  }

  // Ladder cradle / rest arch behind cab roof
  for (const side of [-1, 1]) {
    addBox(bodyRed, side * 0.56, 2.68, 1.56, 0.12, 0.56, 0.16, C_RED);
  }
  addBox(bodyDark, 0, 2.96, 1.56, 1.24, 0.08, 0.18, C_DARK);

  // 3-section telescoping aluminum truss ladder (stowed slightly elevated, peak Y = 3.550m!)
  const ladderPivot = [0, 3.00, -1.85];
  const ladderEnd = [0, 3.14, 4.18];
  const lLen = Math.hypot(ladderEnd[2] - ladderPivot[2], ladderEnd[1] - ladderPivot[1]);
  const lPitch = -Math.atan2(ladderEnd[1] - ladderPivot[1], ladderEnd[2] - ladderPivot[2]);
  const cP = Math.cos(lPitch);
  const sP = Math.sin(lPitch);
  const ladPt = (lx, ly, lz) => [
    ladderPivot[0] + lx,
    ladderPivot[1] + ly * cP - lz * sP,
    ladderPivot[2] + ly * sP + lz * cP,
  ];

  // Outer base section (full length)
  const sections = [
    { halfW: 0.44, h: 0.36, z0: -0.25, z1: lLen, chordR: 0.032, mat: bodyAlu, col: C_ALU },
    { halfW: 0.36, h: 0.28, z0: 0.05, z1: lLen - 0.18, chordR: 0.024, mat: bodyAlu, col: C_ALU_DARK },
    { halfW: 0.28, h: 0.21, z0: 0.30, z1: lLen - 0.35, chordR: 0.020, mat: bodyCream, col: C_CREAM },
  ];
  for (let si = 0; si < sections.length; si++) {
    const sec = sections[si];
    const yBase = 0.0 + si * 0.02;
    const yTop = yBase + sec.h;
    for (const side of [-1, 1]) {
      const x = side * sec.halfW;
      // Bottom & top longitudinal chords
      addStrut(sec.mat, ladPt(x, yBase, sec.z0), ladPt(x, yBase, sec.z1), sec.chordR, 8, sec.col);
      addStrut(sec.mat, ladPt(x, yTop, sec.z0), ladPt(x, yTop, sec.z1), sec.chordR * 0.9, 8, sec.col);
      // Vertical posts & diagonal truss bracing
      const baysN = 10;
      const stepZ = (sec.z1 - sec.z0) / baysN;
      for (let b = 0; b <= baysN; b++) {
        const zb = sec.z0 + b * stepZ;
        addStrut(sec.mat, ladPt(x, yBase, zb), ladPt(x, yTop, zb), sec.chordR * 0.58, 6, sec.col);
        if (b < baysN) {
          const zn = zb + stepZ;
          if (b % 2 === 0) {
            addStrut(sec.mat, ladPt(x, yBase, zb), ladPt(x, yTop, zn), sec.chordR * 0.48, 6, sec.col);
          } else {
            addStrut(sec.mat, ladPt(x, yTop, zb), ladPt(x, yBase, zn), sec.chordR * 0.48, 6, sec.col);
          }
        }
      }
    }
    // Ladder rungs across inner width (only on base & mid for crisp visual rhythm)
    if (si === 0) {
      const rungCount = 19;
      for (let r = 0; r < rungCount; r++) {
        const rz = sec.z0 + 0.16 + ((sec.z1 - sec.z0 - 0.32) * r) / (rungCount - 1);
        addStrut(bodyAlu, ladPt(-sec.halfW, yBase + 0.03, rz), ladPt(sec.halfW, yBase + 0.03, rz), 0.017, 6, C_ALU);
      }
    }
  }

  // Tip deluge water monitor nozzle (brass + red, carefully capped at Y = 3.550m!)
  const tipPos = ladPt(0, 0.24, lLen - 0.32);
  addStrut(bodyBrass, tipPos, [tipPos[0], tipPos[1] + 0.13, tipPos[2]], 0.045, 10, C_BRASS);
  addCylinderX(bodyRed, tipPos[0], tipPos[1] + 0.12, tipPos[2] + 0.08, -0.05, 0.05, 0.055, 0.055, 10, C_RED);
  addStrut(bodyBrass, [tipPos[0], tipPos[1] + 0.12, tipPos[2] + 0.04], [tipPos[0], tipPos[1] + 0.13, tipPos[2] + 0.24], 0.038, 10, C_BRASS);

  // -------------------------------------------------------------------------
  // 2. Cabin_Glazing_Trim
  // -------------------------------------------------------------------------
  const grpGlass = scene.createMeshGroup("Cabin_Glazing_Trim");
  const gGlass = createPrimPool(grpGlass, matGlass, "cab_glass");
  const gTrim = createPrimPool(grpGlass, matDarkTrim, "cab_gasket");
  const gChrome = createPrimPool(grpGlass, matAluminum, "cab_chrome");

  // Split panoramic windshield (angled backward from bottom Z=4.90 to top Z=4.50)
  const wsPitch = -0.36;
  for (const wx of [-0.55, 0.55]) {
    addPitchedBox(gGlass, wx, 2.20, 4.70, 1.00, 0.94, 0.03, wsPitch, C_GLASS_TINT);
    // Gasket surround
    addPitchedBox(gTrim, wx, 2.68, 4.52, 1.06, 0.06, 0.055, wsPitch, C_DARK);
    addPitchedBox(gTrim, wx, 1.72, 4.88, 1.06, 0.06, 0.055, wsPitch, C_DARK);
    // Dual windshield wipers
    addPitchedBox(gTrim, wx + 0.10, 1.98, 4.82, 0.025, 0.48, 0.02, wsPitch, C_DARK);
    addPitchedBox(gChrome, wx + 0.10, 1.78, 4.90, 0.035, 0.06, 0.03, wsPitch, C_ALU);
  }

  // Side cab windows (front doors + rear crew doors + lower curb-view panels)
  for (const side of [-1, 1]) {
    const wx = side * 1.19;
    // Front door window
    addBox(gGlass, wx, 2.22, 4.02, 0.028, 0.88, 1.16, C_GLASS_TINT);
    addBox(gTrim, wx, 2.67, 4.02, 0.045, 0.05, 1.22, C_DARK);
    addBox(gTrim, wx, 1.77, 4.02, 0.045, 0.05, 1.22, C_DARK);
    // Crew rear door window
    addBox(gGlass, wx, 2.22, 2.52, 0.028, 0.88, 1.26, C_GLASS_TINT);
    addBox(gTrim, wx, 2.67, 2.52, 0.045, 0.05, 1.32, C_DARK);
    addBox(gTrim, wx, 1.77, 2.52, 0.045, 0.05, 1.32, C_DARK);
    // Chrome beltline molding beneath side windows
    addBox(gChrome, side * 1.21, 1.74, 3.28, 0.02, 0.035, 2.86, C_ALU);
  }
  // Rear cab observation window
  addBox(gGlass, 0, 2.22, 1.74, 0.72, 0.34, 0.03, C_GLASS_TINT);
  addBox(gTrim, 0, 2.40, 1.74, 0.78, 0.04, 0.06, C_DARK);
  addBox(gTrim, 0, 2.04, 1.74, 0.78, 0.04, 0.06, C_DARK);
  // Roof skylight hatch tinted glazing
  addBox(gGlass, 0, 2.93, 2.55, 0.68, 0.028, 0.56, C_GLASS_TINT);

  // -------------------------------------------------------------------------
  // 3. Interior_Seats_Dash
  // -------------------------------------------------------------------------
  const grpInt = scene.createMeshGroup("Interior_Seats_Dash");
  const intTrim = createPrimPool(grpInt, matInterior, "int_trim");
  const intRed = createPrimPool(grpInt, matRedPaint, "int_scba_red");
  const intAmber = createPrimPool(grpInt, matEmissiveAmber, "int_gauges");
  const intAlu = createPrimPool(grpInt, matAluminum, "int_alu");

  // Cab floor pan & central engine doghouse tunnel
  addBox(intTrim, 0, 1.02, 3.30, 2.18, 0.08, 2.98, C_DASH);
  addBox(intTrim, 0, 1.32, 3.65, 0.76, 0.54, 1.55, C_SEAT);

  // Dashboard console & instrument cluster
  addBox(intTrim, 0, 1.58, 4.54, 2.16, 0.38, 0.52, C_DASH);
  addBox(intTrim, -0.62, 1.78, 4.46, 0.66, 0.14, 0.28, C_DARK);
  // Warm amber backlit gauge dials
  for (let i = 0; i < 4; i++) {
    addBox(intAmber, -0.84 + i * 0.145, 1.78, 4.31, 0.09, 0.075, 0.02, C_AMBER);
  }
  // Center radio / siren switch panel
  addBox(intTrim, 0.0, 1.70, 4.28, 0.42, 0.18, 0.04, C_DARK);
  for (let i = 0; i < 3; i++) {
    addBox(intAmber, -0.10 + i * 0.10, 1.72, 4.25, 0.04, 0.04, 0.02, C_ORANGE);
  }
  // Steering column & large 4-spoke truck steering wheel
  addStrut(intTrim, [-0.62, 1.52, 4.44], [-0.62, 1.88, 4.10], 0.04, 8, C_DARK);
  const swC = [-0.62, 1.88, 4.08];
  const swR = 0.22;
  const swSegs = 16;
  for (let i = 0; i < swSegs; i++) {
    const a0 = (TAU * i) / swSegs;
    const a1 = (TAU * (i + 1)) / swSegs;
    const p0 = [swC[0] + swR * Math.cos(a0), swC[1] + swR * Math.sin(a0) * 0.72, swC[2] - swR * Math.sin(a0) * 0.68];
    const p1 = [swC[0] + swR * Math.cos(a1), swC[1] + swR * Math.sin(a1) * 0.72, swC[2] - swR * Math.sin(a1) * 0.68];
    addStrut(intTrim, p0, p1, 0.02, 6, C_DARK);
  }
  for (const sa of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
    addStrut(intAlu, swC, [swC[0] + swR * Math.cos(sa), swC[1] + swR * Math.sin(sa) * 0.72, swC[2] - swR * Math.sin(sa) * 0.68], 0.015, 6, C_ALU);
  }

  // Front driver & officer seats
  for (const sx of [-0.64, 0.64]) {
    addBox(intTrim, sx, 1.24, 3.68, 0.54, 0.18, 0.52, C_SEAT);
    addBox(intTrim, sx, 1.68, 3.44, 0.50, 0.74, 0.14, C_SEAT);
    addBox(intTrim, sx, 2.12, 3.43, 0.30, 0.18, 0.11, C_DARK);
    // Armrests
    addBox(intTrim, sx - 0.28, 1.48, 3.62, 0.06, 0.06, 0.36, C_DARK);
    addBox(intTrim, sx + 0.28, 1.48, 3.62, 0.06, 0.06, 0.36, C_DARK);
  }
  // 3 Rear crew SCBA jump seats with red breathing-air cylinders
  for (const sx of [-0.66, 0.0, 0.66]) {
    addBox(intTrim, sx, 1.22, 2.38, 0.48, 0.16, 0.46, C_SEAT);
    addBox(intTrim, sx, 1.64, 2.04, 0.46, 0.72, 0.14, C_SEAT);
    intRed.get(32).addCylinder(sx, 1.38, 2.15, 0.085, 0.085, 0.48, 10, C_RED);
    addBox(intAlu, sx, 1.88, 2.15, 0.08, 0.06, 0.08, C_ALU);
  }

  // -------------------------------------------------------------------------
  // 4. Four Separate Wheel Assemblies (resting EXACTLY on Y = 0.000)
  // -------------------------------------------------------------------------
  const wheelR = 0.56;
  const rimR = 0.295;
  const wheelSpecs = [
    { name: "WheelFL", x: -1.04, z: 3.10, side: -1, dual: false },
    { name: "WheelFR", x: 1.04, z: 3.10, side: 1, dual: false },
    { name: "WheelRL", x: -0.92, z: -2.45, side: -1, dual: true },
    { name: "WheelRR", x: 0.92, z: -2.45, side: 1, dual: true },
  ];

  const wheelGroups = [];
  for (const w of wheelSpecs) {
    const grp = scene.createMeshGroup(w.name);
    const tirePool = createPrimPool(grp, matDarkTrim, `${w.name}_tire`);
    const rimPool = createPrimPool(grp, matAluminum, `${w.name}_rim`);
    const rotorPool = createPrimPool(grp, matDarkTrim, `${w.name}_rotor`);
    const redPool = createPrimPool(grp, matRedPaint, `${w.name}_caliper`);

    if (!w.dual) {
      buildSingleTire(tirePool, rimPool, rotorPool, redPool, w.x, wheelR, w.z, w.side, 0.36, wheelR, rimR, false);
    } else {
      // Authentic commercial dually rear pair: outer & inner tires spaced neatly inside 2.55m width
      buildSingleTire(tirePool, rimPool, rotorPool, redPool, w.x + w.side * 0.165, wheelR, w.z, w.side, 0.28, wheelR, rimR, false);
      buildSingleTire(tirePool, rimPool, rotorPool, redPool, w.x - w.side * 0.165, wheelR, w.z, -w.side, 0.28, wheelR, rimR, true);
    }
    wheelGroups.push({ name: w.name, grp });
  }

  // -------------------------------------------------------------------------
  // 5. Headlights_Taillights_Bumper
  // -------------------------------------------------------------------------
  const grpLights = scene.createMeshGroup("Headlights_Taillights_Bumper");
  const lAlu = createPrimPool(grpLights, matAluminum, "bump_alu");
  const lDark = createPrimPool(grpLights, matDarkTrim, "bump_dark");
  const lRed = createPrimPool(grpLights, matRedPaint, "bump_red");
  const lOrange = createPrimPool(grpLights, matCreamWhite, "bump_orange");
  const lHead = createPrimPool(grpLights, matEmissiveHead, "light_head");
  const lAmber = createPrimPool(grpLights, matEmissiveAmber, "light_amber");
  const lTail = createPrimPool(grpLights, matEmissiveRed, "light_red");

  // Extended heavy-duty chrome front bumper (Z = +4.95..+5.30)
  addBox(lAlu, 0, 0.62, 5.14, 2.48, 0.36, 0.32, C_ALU);
  addBox(lAlu, -1.16, 0.62, 5.02, 0.18, 0.36, 0.24, C_ALU);
  addBox(lAlu, 1.16, 0.62, 5.02, 0.18, 0.36, 0.24, C_ALU);
  // Orange safety warning chevron strips across bumper front
  for (let i = -3; i <= 3; i++) {
    addBox(i % 2 === 0 ? lOrange : lRed, i * 0.30, 0.62, 5.305, 0.22, 0.16, 0.018, i % 2 === 0 ? C_ORANGE : C_RED);
  }
  // Twin forged tow hooks
  for (const hx of [-0.52, 0.52]) {
    addBox(lDark, hx, 0.62, 5.31, 0.08, 0.14, 0.08, C_DARK);
  }
  // Bumper recessed front intake valve & chrome air-horn trumpets
  addCylinderX(lAlu, 0.78, 0.68, 5.18, -0.06, 0.06, 0.07, 0.07, 10, C_BRASS);
  for (const hx of [-0.74, 0.74]) {
    addStrut(lAlu, [hx, 0.80, 5.02], [hx, 0.82, 5.24], 0.045, 10, C_ALU);
    addStrut(lAlu, [hx, 2.86, 4.30], [hx, 2.86, 4.62], 0.048, 10, C_ALU);
  }

  // Quad stacked warm headlights + amber turn signals
  for (const side of [-1, 1]) {
    const lx = side * 0.94;
    addBox(lDark, lx, 1.24, 4.97, 0.38, 0.34, 0.06, C_DARK);
    addBox(lHead, lx - side * 0.06, 1.28, 5.00, 0.16, 0.14, 0.03, C_HEAD_WARM);
    addBox(lHead, lx + side * 0.09, 1.28, 5.00, 0.10, 0.14, 0.03, C_HEAD_WARM);
    addBox(lAmber, lx, 1.13, 5.00, 0.30, 0.08, 0.03, C_AMBER);
    // Lower bumper fog lamps
    addBox(lHead, side * 0.84, 0.56, 5.305, 0.14, 0.09, 0.02, C_HEAD_WARM);
    // Front grille flashing warning strobes (ZERO blue: amber & fire-red only!)
    addBox(lTail, side * 0.62, 1.38, 5.01, 0.14, 0.08, 0.025, C_RED);
    addBox(lAmber, side * 0.62, 1.10, 5.01, 0.14, 0.08, 0.025, C_AMBER);
  }

  // Zero-Blue OLED Roof Emergency Lightbar (fire-red, amber, safety orange ONLY!)
  const barZ = 4.02;
  const barY = 2.98;
  addBox(lDark, 0, 2.92, barZ, 1.72, 0.05, 0.30, C_DARK);
  addBox(lAlu, -0.78, 2.89, barZ, 0.08, 0.08, 0.24, C_ALU);
  addBox(lAlu, 0.78, 2.89, barZ, 0.08, 0.08, 0.24, C_ALU);
  const barSegs = [
    { x: -0.74, w: 0.28, pool: lTail, col: C_RED },
    { x: -0.44, w: 0.28, pool: lAmber, col: C_AMBER },
    { x: -0.15, w: 0.26, pool: lHead, col: C_HEAD_WARM },
    { x: 0.15, w: 0.26, pool: lHead, col: C_HEAD_WARM },
    { x: 0.44, w: 0.28, pool: lAmber, col: C_AMBER },
    { x: 0.74, w: 0.28, pool: lTail, col: C_RED },
  ];
  for (const s of barSegs) {
    addBox(s.pool, s.x, barY, barZ, s.w, 0.12, 0.28, s.col);
  }

  // Side amber & red clearance marker lamps along apparatus body
  for (const side of [-1, 1]) {
    for (const mz of [4.62, 1.98, 0.90, -0.80, -2.45, -4.10, -4.92]) {
      const isRear = mz < -3.5;
      addBox(isRear ? lTail : lAmber, side * 1.245, 0.80, mz, 0.025, 0.05, 0.11, isRear ? C_RED : C_AMBER);
    }
    // Upper rear corner marker lamps
    addBox(lTail, side * 1.18, 2.66, -5.06, 0.09, 0.09, 0.04, C_RED);
    addBox(lAmber, side * 1.18, 2.66, 1.38, 0.09, 0.09, 0.04, C_AMBER);
  }

  // Rear chrome step bumper (Z = -5.30..-4.95) & chevron safety panel
  addBox(lAlu, 0, 0.62, -5.16, 2.48, 0.22, 0.28, C_ALU);
  for (let i = -3; i <= 3; i++) {
    addBox(i % 2 === 0 ? lOrange : lRed, i * 0.30, 0.94, -5.115, 0.24, 0.30, 0.02, i % 2 === 0 ? C_ORANGE : C_RED);
  }
  // Rear taillight stacks (brake, amber turn, warm reverse)
  for (const side of [-1, 1]) {
    const tx = side * 0.96;
    addBox(lDark, tx, 1.48, -5.11, 0.24, 0.68, 0.05, C_DARK);
    addBox(lTail, tx, 1.68, -5.14, 0.18, 0.18, 0.025, C_RED);
    addBox(lAmber, tx, 1.48, -5.14, 0.18, 0.16, 0.025, C_AMBER);
    addBox(lHead, tx, 1.28, -5.14, 0.18, 0.14, 0.025, C_HEAD_WARM);
    // Mud flaps behind rear dual tires (cleanly above ground)
    addBox(lDark, side * 0.96, 0.36, -3.14, 0.56, 0.44, 0.03, C_DARK);
  }
  // Rear license plate holder
  addBox(lAlu, 0, 0.72, -5.305, 0.32, 0.16, 0.015, C_CREAM);

  // -------------------------------------------------------------------------
  // Assemble exact requiredParts hierarchy
  // -------------------------------------------------------------------------
  const partMap = new Map([
    ["Chassis_Body_Shell", grpBody],
    ["Cabin_Glazing_Trim", grpGlass],
    ["Interior_Seats_Dash", grpInt],
    ["Headlights_Taillights_Bumper", grpLights],
    ...wheelGroups.map((w) => [w.name, w.grp]),
  ]);

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNodeIndices = [];

  for (const partName of childParts) {
    const grp = partMap.get(partName);
    if (!grp) {
      throw new Error(`Missing mesh group for required part: ${partName}`);
    }
    const idx = scene.addNode({
      name: partName,
      mesh: grp.index,
    });
    childNodeIndices.push(idx);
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

  const outGlbPath = path.join(__dirname, entry.glbFile);
  const glbStats = scene.writeGlb(outGlbPath);

  // Write manifest.json matching repository schema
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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childParts],
    stats: glbStats,
  };

  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  const kb = (glbStats.bytes / 1024).toFixed(2);
  console.log(
    `[BUILT] ${entry.id} -> ${entry.glbFile} | tris=${glbStats.triangles} | verts=${glbStats.vertices} | kb=${kb} | nodes=${glbStats.nodes}`
  );
  console.log(
    `        bboxMin=[${glbStats.bboxMin.map((n) => n.toFixed(4)).join(", ")}] bboxMax=[${glbStats.bboxMax.map((n) => n.toFixed(4)).join(", ")}]`
  );
}

buildTruck();
