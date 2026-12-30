#!/usr/bin/env node
/**
 * Wave-8 Vehicle Shard Builder: V50
 * Camion Volteo Obra Publica Jalisco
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
const SHARD_ID = "V50";
const BUILDER_NAME = "build_V50.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : raw.shards ?? [];
  const entry = items.find((s) => s && s.id === id);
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

function lerp(a, b, t) {
  return a + (b - a) * t;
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

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);

  const gridPts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuPrev];
      const pu1 = gridPts[iv * (nu + 1) + iuNext];
      const pv0 = gridPts[ivPrev * (nu + 1) + iu];
      const pv1 = gridPts[ivNext * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 1.2));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.05));
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

/**
 * Axis-aligned lathe along the X axis (wheels, brake rotors, hubs).
 */
function addLatheX(pool, cx, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
  const aoStr = opts.aoStrength ?? 0.24;
  const flip = Boolean(opts.flip);

  for (let s = 0; s < profile.length - 1; s++) {
    const [xo0, r0] = profile[s];
    const [xo1, r1] = profile[s + 1];
    const dx = xo1 - xo0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr);
    if (segLen < 1e-7) continue;

    let nxBase = -dr / segLen;
    let nrBase = dx / segLen;
    if (flip) {
      nxBase = -nxBase;
      nrBase = -nrBase;
    }

    const baseCol =
      typeof rgbaOrFn === "function"
        ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5)
        : rgbaOrFn;

    const start0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.9, 0.22, 1.0), 0.30, 1.04);
      mb.addVertex(
        cx + xo0, y, z,
        nxBase, nrBase * sa, nrBase * ca,
        i / nSeg, s / profile.length,
        shadeColor(baseCol, f)
      );
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.9, 0.22, 1.0), 0.30, 1.04);
      mb.addVertex(
        cx + xo1, y, z,
        nxBase, nrBase * sa, nrBase * ca,
        i / nSeg, (s + 1) / profile.length,
        shadeColor(baseCol, f)
      );
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (!flip) {
        if (deg0) mb.addTriangle(start0 + i, start1 + i, start1 + i + 1);
        else if (deg1) mb.addTriangle(start0 + i, start1 + i, start0 + i + 1);
        else mb.addQuad(start0 + i, start1 + i, start1 + i + 1, start0 + i + 1);
      } else {
        if (deg0) mb.addTriangle(start0 + i, start1 + i + 1, start1 + i);
        else if (deg1) mb.addTriangle(start0 + i, start0 + i + 1, start1 + i);
        else mb.addQuad(start0 + i, start0 + i + 1, start1 + i + 1, start1 + i);
      }
    }
  }
}

/**
 * Cylinder along the X axis (axles, hinge pins, mirror arms).
 */
function addCylX(pool, cx, cy, cz, r, len, segs, rgba, opts = {}) {
  const half = len * 0.5;
  addLatheX(
    pool,
    cx,
    cy,
    cz,
    [
      [-half, 0],
      [-half, r],
      [half, r],
      [half, 0],
    ],
    segs,
    rgba,
    opts
  );
}

/**
 * Cylinder along the Z axis (fuel tanks, air tanks, driveshaft, tow pins).
 */
function addCylZ(pool, cx, cy, cz, r, len, segs, rgba, opts = {}) {
  const nSeg = Math.max(8, segs);
  const half = len * 0.5;
  const mb = pool.get((nSeg + 2) * 6);
  const aoStr = opts.aoStrength ?? 0.28;
  const z0 = cz - half;
  const z1 = cz + half;

  const s0 = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
    const a = (TAU * i) / nSeg;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const y = cy + r * sa;
    const f = clamp((1 - aoStr) + aoStr * clamp(y / 1.2, 0.22, 1.0), 0.30, 1.04);
    mb.addVertex(cx + r * ca, y, z0, ca, sa, 0, i / nSeg, 0, shadeColor(rgba, f));
  }
  const s1 = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
    const a = (TAU * i) / nSeg;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const y = cy + r * sa;
    const f = clamp((1 - aoStr) + aoStr * clamp(y / 1.2, 0.22, 1.0), 0.30, 1.04);
    mb.addVertex(cx + r * ca, y, z1, ca, sa, 0, i / nSeg, 1, shadeColor(rgba, f));
  }
  for (let i = 0; i < nSeg; i++) {
    mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
  }

  if (opts.cap !== false) {
    // Front cap (+Z)
    const cF = mb.addVertex(cx, cy, z1, 0, 0, 1, 0.5, 0.5, rgba);
    const ringF = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(cx + r * ca, cy + r * sa, z1, 0, 0, 1, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, rgba);
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(cF, ringF + i, ringF + i + 1);
    }
    // Back cap (-Z)
    const cB = mb.addVertex(cx, cy, z0, 0, 0, -1, 0.5, 0.5, shadeColor(rgba, 0.88));
    const ringB = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(cx + r * ca, cy + r * sa, z0, 0, 0, -1, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, 0.88));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(cB, ringB + i + 1, ringB + i);
    }
  }
}

/**
 * Adds a rotated rectangular lug/rib oriented radially around the X axis.
 */
function addRadialLugX(mb, cx, cy, cz, xCenter, xWidth, rInner, rOuter, angle, arcThick, rgba) {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const tx = -sa;
  const ty = ca;
  const hx = xWidth * 0.5;
  const ht = arcThick * 0.5;

  const pt = (dx, r, dt) => [
    xCenter + dx,
    cy + r * sa + dt * ty,
    cz + r * ca + dt * tx,
  ];

  const p000 = pt(-hx, rInner, -ht);
  const p100 = pt(hx, rInner, -ht);
  const p110 = pt(hx, rOuter, -ht);
  const p010 = pt(-hx, rOuter, -ht);
  const p001 = pt(-hx, rInner, ht);
  const p101 = pt(hx, rInner, ht);
  const p111 = pt(hx, rOuter, ht);
  const p011 = pt(-hx, rOuter, ht);

  const opts = { aoStrength: 0.25, groundY: 0.0 };
  mb.addFlatQuad(p010, p110, p111, p011, rgba, opts); // outer face
  mb.addFlatQuad(p001, p101, p111, p011, rgba, opts); // front tang
  mb.addFlatQuad(p100, p000, p010, p110, rgba, opts); // rear tang
  mb.addFlatQuad(p101, p100, p110, p111, rgba, opts); // +X side
  mb.addFlatQuad(p000, p001, p011, p010, rgba, opts); // -X side
}

/**
 * Adds a pitched/tilted beam between two 3D points with rectangular cross-section.
 */
function addStrut(mb, p0, p1, halfW, halfH, rgba, opts = {}) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return;
  const f = [dx / len, dy / len, dz / len];
  const upRef = Math.abs(f[1]) > 0.92 ? [0, 0, 1] : [0, 1, 0];
  const r = norm3(...cross3(upRef[0], upRef[1], upRef[2], f[0], f[1], f[2]));
  const u = norm3(...cross3(f[0], f[1], f[2], r[0], r[1], r[2]));

  const c = (base, sr, su) => [
    base[0] + r[0] * sr * halfW + u[0] * su * halfH,
    base[1] + r[1] * sr * halfW + u[1] * su * halfH,
    base[2] + r[2] * sr * halfW + u[2] * su * halfH,
  ];

  const a0 = c(p0, -1, -1);
  const a1 = c(p0, 1, -1);
  const a2 = c(p0, 1, 1);
  const a3 = c(p0, -1, 1);
  const b0 = c(p1, -1, -1);
  const b1 = c(p1, 1, -1);
  const b2 = c(p1, 1, 1);
  const b3 = c(p1, -1, 1);

  mb.addFlatQuad(a0, a1, b1, b0, rgba, opts);
  mb.addFlatQuad(a1, a2, b2, b1, rgba, opts);
  mb.addFlatQuad(a2, a3, b3, b2, rgba, opts);
  mb.addFlatQuad(a3, a0, b0, b3, rgba, opts);
  mb.addFlatQuad(a3, a2, a1, a0, rgba, opts);
  mb.addFlatQuad(b0, b1, b2, b3, rgba, opts);
}

/**
 * Adds a smooth beveled/tapered horizontal box (great for fenders, cab hoods, bumpers).
 */
function addBevelBox(mb, cx, cy, cz, sx, sy, sz, bevel, rgba, opts = {}) {
  const b = Math.min(bevel, sx * 0.25, sy * 0.25, sz * 0.25);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;

  // Core spans
  mb.addBox(cx, cy, cz, sx - 2 * b, sy, sz - 2 * b, rgba, opts);
  mb.addBox(cx, cy, cz, sx, sy - 2 * b, sz - 2 * b, rgba, opts);
  mb.addBox(cx, cy, cz, sx - 2 * b, sy - 2 * b, sz, rgba, opts);

  // 4 vertical chamfers
  for (const sxn of [-1, 1]) {
    for (const szn of [-1, 1]) {
      const p0 = [cx + sxn * (hx - b), cy - hy + b, cz + szn * hz];
      const p1 = [cx + sxn * hx, cy - hy + b, cz + szn * (hz - b)];
      const p2 = [cx + sxn * hx, cy + hy - b, cz + szn * (hz - b)];
      const p3 = [cx + sxn * (hx - b), cy + hy - b, cz + szn * hz];
      if (sxn * szn > 0) mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
      else mb.addFlatQuad(p1, p0, p3, p2, rgba, opts);
    }
  }
  // 4 top/bottom X-edge chamfers
  for (const syn of [-1, 1]) {
    for (const szn of [-1, 1]) {
      const p0 = [cx - hx + b, cy + syn * hy, cz + szn * (hz - b)];
      const p1 = [cx + hx - b, cy + syn * hy, cz + szn * (hz - b)];
      const p2 = [cx + hx - b, cy + syn * (hy - b), cz + szn * hz];
      const p3 = [cx - hx + b, cy + syn * (hy - b), cz + szn * hz];
      if (syn * szn > 0) mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
      else mb.addFlatQuad(p1, p0, p3, p2, rgba, opts);
    }
  }
  // 4 top/bottom Z-edge chamfers
  for (const syn of [-1, 1]) {
    for (const sxn of [-1, 1]) {
      const p0 = [cx + sxn * (hx - b), cy + syn * hy, cz - hz + b];
      const p1 = [cx + sxn * (hx - b), cy + syn * hy, cz + hz - b];
      const p2 = [cx + sxn * hx, cy + syn * (hy - b), cz + hz - b];
      const p3 = [cx + sxn * hx, cy + syn * (hy - b), cz - hz + b];
      if (syn * sxn < 0) mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
      else mb.addFlatQuad(p1, p0, p3, p2, rgba, opts);
    }
  }
}

function buildV50() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V50_Camion_Volteo_Obra_Publica_Jalisco");

  // Palette colors strictly from WORK_QUEUE + warm zero-blue mechanical neutrals
  const colCream = hexToLinear("#D8CFC0");        // Main cab & dump bed warm off-white
  const colCreamShade = shadeColor(colCream, 0.90);
  const colGunmetal = hexToLinear("#6B655E");     // Chassis steel, rims, interior vinyl
  const colGunmetalDark = shadeColor(colGunmetal, 0.45);
  const colChassis = hexToLinear("#383430");      // Dark oiled steel frame rails & axles
  const colTire = hexToLinear("#252320");         // Deep vulcanized tire rubber
  const colGravel = hexToLinear("#B86B43");       // Tezontle / terracotta gravel load
  const colGravelDark = shadeColor(colGravel, 0.72);
  const colGreen = hexToLinear("#2D6A4F");        // Jalisco Obra Publica forest green
  const colGreenDark = shadeColor(colGreen, 0.76);
  const colAmber = hexToLinear("#FFB74D");        // Warm amber beacons & marker lights
  const colOrange = hexToLinear("#FF6B00");       // Safety orange stripes, tow hooks, PTO
  const colChrome = hexToLinear("#C9C2B8");       // Warm brushed steel / chrome stacks & rims
  const colGlass = hexToLinear("#3D3730", 0.58);  // Warm smoked bronze-charcoal glazing
  const colGasket = hexToLinear("#2A2622");       // Black-warm rubber window trim
  const colHeadlight = hexToLinear("#FFF1CC");    // Warm halogen sealed-beam glow
  const colTaillight = hexToLinear("#D62828");    // Deep ruby brake/tail lamp
  const colDash = hexToLinear("#3E3934");         // Dashboard matte charcoal-brown
  const colSeat = hexToLinear("#5C564F");         // Heavy-duty gray-warm vinyl seats

  // PBR Materials (zero blue/cyan emissives)
  const matPaint = scene.addMaterial("Pintura_Crema_Obra_Publica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.46,
    doubleSided: true,
  });
  const matGreenLivery = scene.addMaterial("Franja_Verde_Jalisco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.40,
    doubleSided: true,
  });
  const matSteel = scene.addMaterial("Acero_Chasis_Y_Volteo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.58,
    roughnessFactor: 0.56,
    doubleSided: true,
  });
  const matChrome = scene.addMaterial("Acero_Cromado_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.20,
    doubleSided: true,
  });
  const matRubber = scene.addMaterial("Hule_Neumaticos_Y_Molduras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.84,
    doubleSided: true,
  });
  const matGravel = scene.addMaterial("Grava_Tezontle_Jalisco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.94,
    doubleSided: true,
  });
  const matGlass = scene.addMaterial("Cristal_Polarizado_Bronce", {
    baseColorFactor: [1, 1, 1, 0.58],
    metallicFactor: 0.12,
    roughnessFactor: 0.10,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matInterior = scene.addMaterial("Interiores_Vinil_Tablero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("Baliza_Ambar_Calida", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.10,
    roughnessFactor: 0.22,
    emissiveFactor: [0.85, 0.50, 0.10],
    doubleSided: true,
  });
  const matHeadGlow = scene.addMaterial("Faro_Halogeno_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.10,
    roughnessFactor: 0.14,
    emissiveFactor: [0.95, 0.86, 0.62],
    doubleSided: true,
  });
  const matTailGlow = scene.addMaterial("Calavera_Rubi_Freno", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.22,
    emissiveFactor: [0.78, 0.10, 0.08],
    doubleSided: true,
  });

  // Key dimensional constants matching 2.5 x 3.15 x 7.8 m
  const WHEEL_R = 0.54;
  const Z_FRONT_AXLE = 2.38;
  const Z_REAR_AXLE = -2.18;
  const X_FRONT_WHEEL = 1.00;
  const X_REAR_CENTER = 0.86; // Dual rear tire center; outer face at ~1.20m

  const nodeMap = new Map();

  // =========================================================================
  // 1. Chassis_Body_Shell
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const pPaint = createPrimPool(grp, matPaint, "v50_paint");
    const pGreen = createPrimPool(grp, matGreenLivery, "v50_green");
    const pSteel = createPrimPool(grp, matSteel, "v50_steel");
    const pChrome = createPrimPool(grp, matChrome, "v50_chrome");
    const pRubber = createPrimPool(grp, matRubber, "v50_rubber");
    const pGravel = createPrimPool(grp, matGravel, "v50_gravel");
    const pAmber = createPrimPool(grp, matAmberGlow, "v50_amber_roof");

    const mbP = pPaint.get(20000);
    const mbG = pGreen.get(12000);
    const mbS = pSteel.get(20000);
    const mbC = pChrome.get(8000);
    const mbR = pRubber.get(6000);
    const mbA = pAmber.get(2000);

    // --- 1a. Heavy Ladder Frame Rails, Crossmembers, Axles & Suspension ---
    for (const sx of [-1, 1]) {
      // Main C-channel longitudinal rail
      mbS.addBox(sx * 0.43, 0.90, 0.02, 0.11, 0.28, 7.22, colChassis, { aoStrength: 0.40 });
      // Upper and lower rail flanges
      mbS.addBox(sx * 0.47, 1.03, 0.02, 0.14, 0.035, 7.22, colChassis, { aoStrength: 0.35 });
      mbS.addBox(sx * 0.47, 0.77, 0.02, 0.14, 0.035, 7.22, colChassis, { aoStrength: 0.45 });

      // Front leaf spring packs & shackles
      for (let i = 0; i < 4; i++) {
        mbS.addBox(sx * 0.43, 0.67 + i * 0.026, Z_FRONT_AXLE, 0.09, 0.022, 1.05 - i * 0.16, colGunmetalDark, { aoStrength: 0.38 });
      }
      // Rear heavy multi-leaf spring packs
      for (let i = 0; i < 5; i++) {
        mbS.addBox(sx * 0.43, 0.66 + i * 0.028, Z_REAR_AXLE, 0.10, 0.024, 1.24 - i * 0.16, colGunmetalDark, { aoStrength: 0.38 });
      }
      // U-bolt brackets tying springs to axles
      mbS.addBox(sx * 0.43, 0.59, Z_FRONT_AXLE, 0.13, 0.12, 0.15, colChassis);
      mbS.addBox(sx * 0.43, 0.59, Z_REAR_AXLE, 0.14, 0.14, 0.18, colChassis);

      // Rear heavy dump mud flaps + mounting brackets
      mbS.addBox(sx * 0.88, 1.08, -2.92, 0.58, 0.06, 0.05, colChassis);
      mbR.addBox(sx * 0.88, 0.64, -2.94, 0.58, 0.86, 0.024, colTire);
      mbG.addBox(sx * 0.88, 0.38, -2.955, 0.52, 0.18, 0.014, colGreen);
    }
    // Crossmembers
    for (const cz of [-3.40, -2.85, -1.35, -0.35, 0.65, 1.65, 2.95, 3.55]) {
      mbS.addBox(0, 0.90, cz, 0.86, 0.22, 0.12, colChassis, { aoStrength: 0.40 });
    }
    // Front & rear axle beams
    addCylX(pSteel, 0, WHEEL_R, Z_FRONT_AXLE, 0.075, 1.94, 14, colChassis);
    addCylX(pSteel, 0, WHEEL_R, Z_REAR_AXLE, 0.095, 1.88, 16, colChassis);
    // Rear differential pumpkin
    mbS.addSphere(0, WHEEL_R, Z_REAR_AXLE, 0.24, 0.24, 0.26, 12, 16, colChassis);
    // Driveshaft & center bearing
    addCylZ(pSteel, 0, 0.64, -0.35, 0.062, 3.55, 12, colGunmetalDark);
    mbS.addBox(0, 0.72, 0.42, 0.24, 0.16, 0.14, colChassis);
    // Transmission housing & engine oil pan
    mbS.addBox(0, 0.76, 1.55, 0.52, 0.40, 0.92, colGunmetalDark);
    mbS.addBox(0, 0.70, 2.55, 0.66, 0.44, 1.12, colChassis);

    // Dual cylindrical aluminum diesel tanks & mounting straps + cab entry steps
    for (const sx of [-1, 1]) {
      addCylZ(pChrome, sx * 0.88, 0.78, 1.18, 0.26, 1.02, 18, colChrome);
      for (const sz of [0.88, 1.48]) {
        addCylZ(pRubber, sx * 0.88, 0.78, sz, 0.272, 0.06, 18, colTire);
      }
      // Step plates integrated beside fuel tanks
      mbS.addBox(sx * 1.06, 0.56, 1.24, 0.22, 0.04, 0.88, colGunmetal);
      mbS.addBox(sx * 1.06, 0.82, 1.24, 0.20, 0.04, 0.86, colGunmetal);
      mbS.addBox(sx * 1.02, 0.70, 0.82, 0.04, 0.30, 0.04, colChassis);
      mbS.addBox(sx * 1.02, 0.70, 1.66, 0.04, 0.30, 0.04, colChassis);
      // Air brake reservoir tank tucked inside rail
      addCylZ(pSteel, sx * 0.66, 0.66, 0.05, 0.13, 0.68, 12, colChassis);
    }

    // --- 1b. Conventional Sculpted Cab Shell (Z = 0.68 .. 1.94) ---
    // Lower cab body (beveled)
    addBevelBox(mbP, 0, 1.48, 1.31, 2.16, 0.88, 1.26, 0.06, colCream, { aoStrength: 0.28 });
    // Cab beltline green stripe + orange pinstripe
    mbG.addBox(0, 1.56, 1.31, 2.185, 0.22, 1.27, colGreen);
    mbP.addBox(0, 1.43, 1.31, 2.19, 0.045, 1.275, colOrange);
    // Cab lower rocker panel green
    mbG.addBox(0, 1.12, 1.31, 2.175, 0.16, 1.265, colGreenDark);

    // Upper cab pillars & roof crown (leaves hollow opening for windows & interior!)
    // Rear cab wall with lower solid & upper header framing rear window
    mbP.addBox(0, 1.98, 0.72, 2.14, 0.18, 0.09, colCream);
    mbP.addBox(0, 2.52, 0.72, 2.14, 0.24, 0.09, colCream);
    mbP.addBox(0.84, 2.25, 0.72, 0.46, 0.46, 0.09, colCream);
    mbP.addBox(-0.84, 2.25, 0.72, 0.46, 0.46, 0.09, colCream);
    // B-pillars & A-pillars (angled slightly back)
    for (const sx of [-1, 1]) {
      mbP.addBox(sx * 1.03, 2.28, 0.76, 0.10, 0.72, 0.14, colCream);
      addStrut(mbP, [sx * 1.02, 1.88, 1.90], [sx * 0.99, 2.60, 1.72], 0.055, 0.055, colCream);
      // Door vertical divider bar
      mbP.addBox(sx * 1.03, 2.25, 1.34, 0.05, 0.64, 0.045, colCreamShade);
      // Recessed door handle
      mbC.addBox(sx * 1.095, 1.62, 0.98, 0.03, 0.06, 0.16, colChrome);
      // Exterior chrome grab handle behind door
      addStrut(mbC, [sx * 1.11, 1.32, 0.72], [sx * 1.11, 2.02, 0.72], 0.018, 0.018, colChrome);
      mbC.addBox(sx * 1.08, 1.34, 0.72, 0.07, 0.035, 0.035, colChrome);
      mbC.addBox(sx * 1.08, 2.00, 0.72, 0.07, 0.035, 0.035, colChrome);
    }
    // Center windshield mullion
    addStrut(mbP, [0, 1.88, 1.91], [0, 2.60, 1.73], 0.035, 0.045, colCreamShade);

    // Sculpted crowned cab roof
    addParametricPatch(
      pPaint,
      16,
      10,
      (u, v) => {
        const x = lerp(-1.06, 1.06, u);
        const z = lerp(0.68, 1.82, v);
        const nx = (u - 0.5) * 2;
        const nz = (v - 0.5) * 2;
        const crownY = 2.62 + 0.095 * (1 - nx * nx * 0.85) * (1 - nz * nz * 0.55);
        return [x, crownY, z];
      },
      colCream,
      { aoStrength: 0.20 }
    );
    // Roof inner headliner (so looking inside doesn't show gaps)
    mbP.addBox(0, 2.61, 1.24, 2.04, 0.04, 1.06, colGunmetalDark);
    // Aerodynamic front sun visor over windshield
    mbG.addBox(0, 2.59, 1.89, 2.08, 0.09, 0.24, colGreen);
    mbP.addBox(0, 2.63, 1.86, 2.10, 0.03, 0.20, colOrange);

    // Roof safety equipment: 5 warm amber marker pods, twin chrome air horns, rotating amber beacon lightbar
    for (const lx of [-0.74, -0.37, 0, 0.37, 0.74]) {
      mbS.addBox(lx, 2.71, 1.66, 0.09, 0.04, 0.08, colGunmetalDark);
      mbA.addSphere(lx, 2.735, 1.68, 0.04, 0.032, 0.045, 8, 10, colAmber, { aoStrength: 0.02 });
    }
    for (const sx of [-1, 1]) {
      addCylZ(pChrome, sx * 0.56, 2.76, 1.38, 0.032, 0.54, 12, colChrome);
      addCylZ(pChrome, sx * 0.56, 2.76, 1.65, 0.056, 0.08, 12, colChrome);
      mbC.addBox(sx * 0.56, 2.71, 1.28, 0.05, 0.06, 0.06, colChrome);
    }
    // Warm Amber Public Works Lightbar (strictly <= 3.15m height!)
    mbS.addBox(0, 2.74, 1.18, 1.18, 0.06, 0.24, colGunmetalDark);
    mbA.addBox(-0.34, 2.83, 1.18, 0.42, 0.12, 0.20, colAmber, { aoStrength: 0.02 });
    mbA.addBox(0.34, 2.83, 1.18, 0.42, 0.12, 0.20, colAmber, { aoStrength: 0.02 });
    mbP.addBox(0, 2.83, 1.18, 0.24, 0.125, 0.21, colCream);
    mbA.addSphere(-0.42, 2.91, 1.18, 0.09, 0.06, 0.09, 8, 12, colOrange, { aoStrength: 0.02 });
    mbA.addSphere(0.42, 2.91, 1.18, 0.09, 0.06, 0.09, 8, 12, colOrange, { aoStrength: 0.02 });

    // --- 1c. Conventional Tapered Hood & Front Radiator Grille (Z = 1.94 .. 3.60) ---
    addParametricPatch(
      pPaint,
      18,
      14,
      (u, v) => {
        // v=0 at cowl (Z=1.94), v=1 at nose (Z=3.58)
        const z = lerp(1.94, 3.58, v);
        const halfW = lerp(0.68, 0.56, v * 0.85);
        const sideT = (u - 0.5) * 2; // -1..1
        const x = sideT * halfW;
        const absT = Math.abs(sideT);
        const topBase = lerp(1.88, 1.72, v);
        const shoulderDrop = absT > 0.72 ? Math.pow((absT - 0.72) / 0.28, 1.6) * 0.22 : 0;
        const centerRidge = Math.max(0, 1 - Math.abs(sideT) / 0.28) * 0.055;
        const y = topBase - shoulderDrop + centerRidge;
        return [x, y, z];
      },
      (u, v) => {
        if (Math.abs(u - 0.5) < 0.06 && v > 0.1 && v < 0.92) return colGreen;
        return colCream;
      },
      { aoStrength: 0.24 }
    );
    // Hood side skirts
    for (const sx of [-1, 1]) {
      addParametricPatch(
        pPaint,
        12,
        6,
        (u, v) => {
          const z = lerp(1.94, 3.58, u);
          const halfW = lerp(0.68, 0.56, u * 0.85);
          const yTop = lerp(1.66, 1.50, u);
          const yBot = 1.06;
          return [sx * halfW, lerp(yBot, yTop, v), z];
        },
        (u, v) => (v > 0.52 && v < 0.72 ? colGreen : v > 0.44 && v <= 0.52 ? colOrange : colCream),
        { flip: sx > 0, aoStrength: 0.26 }
      );
      // Recessed dark engine side vents / louvers
      for (let i = 0; i < 4; i++) {
        mbS.addBox(sx * 0.655, 1.46 - i * 0.075, 2.38, 0.03, 0.04, 0.42, colGunmetalDark);
      }
      // Chrome hood hold-down latches
      mbR.addBox(sx * 0.58, 1.38, 3.38, 0.06, 0.18, 0.05, colTire);
    }

    // Front radiator grille frame & horizontal chrome slats (Z = 3.58)
    mbC.addBox(0, 1.36, 3.585, 1.06, 0.74, 0.08, colChrome);
    mbS.addBox(0, 1.36, 3.56, 0.94, 0.62, 0.06, colGunmetalDark);
    for (let g = 0; g < 7; g++) {
      mbC.addBox(0, 1.10 + g * 0.086, 3.605, 0.94, 0.028, 0.045, colChrome);
    }
    // Central vertical Jalisco emblem bar
    mbG.addBox(0, 1.36, 3.62, 0.10, 0.64, 0.04, colGreen);
    mbP.addBox(0, 1.36, 3.635, 0.05, 0.24, 0.03, colOrange);

    // Sculpted Front Fenders arching cleanly over front wheels (Z = 1.76 .. 3.04)
    for (const sx of [-1, 1]) {
      const fNu = 16;
      const fNv = 6;
      addParametricPatch(
        pPaint,
        fNu,
        fNv,
        (u, v) => {
          const ang = lerp(-0.18 * Math.PI, 1.12 * Math.PI, u);
          const rArch = 0.63;
          const z = Z_FRONT_AXLE + Math.cos(ang) * rArch;
          const y = WHEEL_R + Math.sin(ang) * rArch + 0.06;
          const x = sx * lerp(0.58, 1.16, v);
          const lipDrop = v > 0.85 ? (v - 0.85) * 0.35 : 0;
          return [x, Math.max(0.72, y - lipDrop), z];
        },
        colCream,
        { flip: sx > 0, aoStrength: 0.30 }
      );
      // Black rubber wheel arch flare lip
      for (let i = 0; i < 14; i++) {
        const a0 = lerp(-0.10 * Math.PI, 1.08 * Math.PI, i / 14);
        const a1 = lerp(-0.10 * Math.PI, 1.08 * Math.PI, (i + 1) / 14);
        const p0 = [sx * 1.16, Math.max(0.70, WHEEL_R + Math.sin(a0) * 0.66), Z_FRONT_AXLE + Math.cos(a0) * 0.64];
        const p1 = [sx * 1.16, Math.max(0.70, WHEEL_R + Math.sin(a1) * 0.66), Z_FRONT_AXLE + Math.cos(a1) * 0.64];
        addStrut(mbR, p0, p1, 0.032, 0.045, colTire);
      }
      // Front fender forward corner extension down to bumper
      mbP.addBox(sx * 0.88, 1.04, 3.30, 0.56, 0.34, 0.52, colCream);
    }

    // --- 1d. Vertical Chrome Exhaust Stack behind Cab (Passenger Side -X) ---
    addCylX(pSteel, -0.78, 1.06, 0.62, 0.055, 0.42, 12, colChassis);
    const exhPipe = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = lerp(1.06, 3.04, t);
      const z = t > 0.86 ? 0.62 - Math.pow((t - 0.86) / 0.14, 1.8) * 0.18 : 0.62;
      exhPipe.push([-1.02, y, z]);
    }
    mbC.addTube(exhPipe, 0.056, 12, colChrome, { groundY: 1.0 });
    // Perforated heat shield sleeve
    mbS.addCylinder(-1.02, 1.24, 0.62, 0.078, 0.078, 1.08, 14, colGunmetal);
    // Support bracket to cab
    mbS.addBox(-0.98, 2.18, 0.65, 0.16, 0.04, 0.08, colChassis);

    // --- 1e. Front Telescopic Hydraulic Hoist Cylinder ---
    mbS.addBox(0, 1.02, 0.54, 0.32, 0.22, 0.24, colChassis);
    mbC.addCylinder(0, 1.08, 0.54, 0.11, 0.105, 0.46, 16, colOrange);
    mbC.addCylinder(0, 1.54, 0.54, 0.088, 0.084, 0.42, 16, colChrome);
    mbC.addCylinder(0, 1.96, 0.54, 0.068, 0.066, 0.40, 16, colChrome);
    mbS.addBox(0, 2.38, 0.52, 0.30, 0.16, 0.18, colChassis);

    // --- 1f. Heavy Ribbed Dump Bed (Caja de Volteo) Z = -3.72 .. +0.46 ---
    const bedZ0 = -3.72;
    const bedZ1 = 0.46;
    const bedLen = bedZ1 - bedZ0;
    const bedMidZ = (bedZ0 + bedZ1) * 0.5;
    const bedW = 2.36; // ±1.18m

    // Under-bed longitudinal sub-frame runners & cross-ribs
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * 0.43, 1.13, bedMidZ, 0.10, 0.16, bedLen - 0.12, colChassis);
    }
    for (let i = 0; i < 9; i++) {
      const cz = lerp(bedZ0 + 0.18, bedZ1 - 0.18, i / 8);
      mbS.addBox(0, 1.17, cz, bedW - 0.08, 0.12, 0.09, colGunmetalDark);
    }

    // Thick steel bed floor
    mbS.addBox(0, 1.26, bedMidZ, bedW, 0.09, bedLen, colGunmetalDark);

    // Dump bed left & right walls + 7 structural vertical ribs + Jalisco livery bands
    for (const sx of [-1, 1]) {
      mbP.addBox(sx * 1.13, 1.91, bedMidZ, 0.10, 1.24, bedLen, colCream, { aoStrength: 0.28 });
      // Interior dark wear plate liner
      mbS.addBox(sx * 1.07, 1.91, bedMidZ, 0.03, 1.18, bedLen - 0.14, colGunmetalDark);
      // Heavy top tubular rail & sloped bottom dirt-shedding rail
      mbP.addBox(sx * 1.15, 2.53, bedMidZ, 0.14, 0.09, bedLen + 0.02, colCreamShade);
      mbS.addBox(sx * 1.16, 1.31, bedMidZ, 0.14, 0.12, bedLen + 0.02, colGunmetal);

      // Jalisco Obra Publica forest green center stripe
      mbG.addBox(sx * 1.185, 1.94, bedMidZ, 0.02, 0.34, bedLen - 0.08, colGreen);
      // Safety orange conspicuity stripe along lower rail
      for (let k = 0; k < 10; k++) {
        const sz = lerp(bedZ0 + 0.28, bedZ1 - 0.28, k / 9);
        mbP.addBox(sx * 1.232, 1.32, sz, 0.015, 0.065, 0.26, k % 2 === 0 ? colOrange : colCream);
      }

      // 7 flared exterior vertical steel ribs
      for (let r = 0; r < 7; r++) {
        const rz = lerp(bedZ0 + 0.14, bedZ1 - 0.14, r / 6);
        mbP.addBox(sx * 1.20, 1.91, rz, 0.075, 1.18, 0.11, colCreamShade);
        mbG.addBox(sx * 1.242, 1.94, rz, 0.015, 0.34, 0.11, colGreenDark);
      }

      // Rear dump hinge pivot pins
      addCylX(pSteel, sx * 0.43, 1.06, bedZ0 + 0.12, 0.065, 0.24, 12, colOrange);
    }

    // Front headboard wall of dump bed
    mbP.addBox(0, 1.96, bedZ1 - 0.05, bedW, 1.34, 0.10, colCream);
    mbS.addBox(0, 1.96, bedZ1 - 0.11, bedW - 0.12, 1.26, 0.03, colGunmetalDark);
    for (const rx of [-0.78, -0.26, 0.26, 0.78]) {
      mbP.addBox(rx, 1.96, bedZ1 + 0.03, 0.10, 1.26, 0.08, colCreamShade);
    }

    // Forward cab protector canopy / Visera de Cabina (angled, clears roof beacon cleanly <= 3.10m)
    mbP.addBox(0, 2.74, bedZ1 + 0.38, bedW - 0.08, 0.08, 0.88, colCreamShade);
    for (const sx of [-1, 1]) {
      addStrut(mbG, [sx * 1.14, 2.54, bedZ1 - 0.04], [sx * 1.14, 2.75, bedZ1 + 0.78], 0.06, 0.09, colGreen);
    }
    mbG.addBox(0, 2.74, bedZ1 + 0.82, bedW - 0.08, 0.10, 0.06, colGreen);

    // Rear Heavy Ribbed Tailgate (Z = -3.72)
    mbP.addBox(0, 1.90, bedZ0 + 0.04, bedW - 0.14, 1.20, 0.09, colCream);
    // Horizontal & vertical tailgate reinforcement ribs
    for (const ry of [1.38, 1.90, 2.42]) {
      mbP.addBox(0, ry, bedZ0 - 0.02, bedW - 0.10, 0.10, 0.07, colCreamShade);
    }
    for (const rx of [-0.92, -0.32, 0.32, 0.92]) {
      mbP.addBox(rx, 1.90, bedZ0 - 0.02, 0.09, 1.14, 0.07, colCreamShade);
    }
    // Jalisco green center banner on tailgate
    mbG.addBox(0, 1.90, bedZ0 - 0.058, 1.72, 0.34, 0.02, colGreen);
    // Diagonal rear hazard chevrons (orange/cream)
    for (let k = -4; k <= 4; k++) {
      mbP.addBox(k * 0.22, 1.38, bedZ0 - 0.062, 0.14, 0.075, 0.015, Math.abs(k) % 2 === 0 ? colOrange : colCream);
    }
    // Upper hinge pins & lower tailgate latches
    for (const sx of [-1, 1]) {
      addCylX(pSteel, sx * 1.16, 2.48, bedZ0 + 0.04, 0.05, 0.14, 10, colChassis);
      mbS.addBox(sx * 1.04, 1.28, bedZ0 - 0.04, 0.09, 0.18, 0.08, colOrange);
    }
    // Angled rear apron / gravel chute lip
    addParametricPatch(
      pSteel,
      10,
      2,
      (u, v) => [lerp(-1.14, 1.14, u), lerp(1.25, 1.12, v), lerp(bedZ0, bedZ0 - 0.16, v)],
      colGunmetalDark,
      { aoStrength: 0.35 }
    );

    // --- 1g. Sculpted Tezontle / Gravel Mound Inside Dump Bed ---
    addParametricPatch(
      pGravel,
      24,
      26,
      (u, v) => {
        const x = lerp(-1.05, 1.05, u);
        const z = lerp(bedZ0 + 0.10, bedZ1 - 0.12, v);
        const nx = (u - 0.5) * 2;
        const nz = (v - 0.5) * 2;
        const dome = Math.max(0, 1 - nx * nx * 0.78 - nz * nz * 0.65);
        const ripple =
          0.07 * Math.sin(u * 17 + v * 11) +
          0.045 * Math.cos(u * 29 - v * 23) +
          0.028 * Math.sin(u * 41 + v * 37);
        const y = 2.02 + dome * 0.68 + ripple * (0.35 + dome * 0.65);
        return [x, y, z];
      },
      (u, v, p) => {
        const n = 0.5 + 0.5 * Math.sin(u * 23 + v * 19);
        const base = lerp(0.76, 1.0, clamp((p[1] - 2.0) / 0.7, 0, 1));
        return [
          lerp(colGravelDark[0], colGravel[0], n) * base,
          lerp(colGravelDark[1], colGravel[1], n) * base,
          lerp(colGravelDark[2], colGravel[2], n) * base,
          1,
        ];
      },
      { aoStrength: 0.30, flip: true }
    );

    nodeMap.set("Chassis_Body_Shell", scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Cabin_Glazing_Trim
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const pGlass = createPrimPool(grp, matGlass, "v50_glass");
    const pRubber = createPrimPool(grp, matRubber, "v50_trim");
    const pChrome = createPrimPool(grp, matChrome, "v50_mirrors_chrome");
    const pSteel = createPrimPool(grp, matSteel, "v50_rear_guard");

    const mbT = pRubber.get(6000);
    const mbC = pChrome.get(6000);
    const mbS = pSteel.get(4000);

    // Two-piece panoramic windshield (warm smoked bronze glass)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        pGlass,
        8,
        6,
        (u, v) => {
          const x = sx < 0 ? lerp(-0.96, -0.04, u) : lerp(0.04, 0.96, u);
          const y = lerp(1.90, 2.54, v);
          const z = lerp(1.905, 1.725, v);
          return [x, y, z];
        },
        colGlass,
        { aoStrength: 0.05 }
      );
      // Windshield rubber gaskets
      addStrut(mbT, [sx * 0.97, 1.90, 1.91], [sx * 0.97, 2.54, 1.73], 0.028, 0.028, colGasket);
      addStrut(mbT, [sx * 0.04, 1.90, 1.91], [sx * 0.97, 1.90, 1.91], 0.028, 0.028, colGasket);
      addStrut(mbT, [sx * 0.04, 2.54, 1.73], [sx * 0.97, 2.54, 1.73], 0.028, 0.028, colGasket);

      // Twin windshield wipers
      const wx = sx * 0.44;
      addStrut(mbT, [wx, 1.91, 1.93], [wx - 0.14, 2.20, 1.84], 0.012, 0.014, colGasket);
      addStrut(mbT, [wx - 0.24, 2.08, 1.88], [wx + 0.08, 2.34, 1.80], 0.010, 0.016, colGasket);

      // Side door glass + rubber window surround
      addParametricPatch(
        pGlass,
        8,
        5,
        (u, v) => {
          const z = lerp(0.84, 1.74, u);
          const y = lerp(1.92, 2.50, v);
          return [sx * 1.035, y, z];
        },
        colGlass,
        { flip: sx > 0, aoStrength: 0.05 }
      );
      mbT.addBox(sx * 1.045, 1.91, 1.30, 0.03, 0.04, 0.94, colGasket);
      mbT.addBox(sx * 1.045, 2.51, 1.28, 0.03, 0.04, 0.90, colGasket);
      // Rain visor / wind deflector
      mbT.addBox(sx * 1.08, 2.48, 1.26, 0.06, 0.05, 0.88, colGasket);

      // West Coast heavy-duty towing side mirrors (strictly within ±1.25m X!)
      addStrut(mbC, [sx * 1.04, 2.44, 1.66], [sx * 1.21, 2.44, 1.66], 0.014, 0.014, colChrome);
      addStrut(mbC, [sx * 1.04, 1.92, 1.66], [sx * 1.21, 1.92, 1.66], 0.014, 0.014, colChrome);
      addStrut(mbC, [sx * 1.21, 1.92, 1.66], [sx * 1.21, 2.44, 1.66], 0.014, 0.014, colChrome);
      addStrut(mbC, [sx * 1.04, 1.94, 1.48], [sx * 1.21, 1.94, 1.66], 0.012, 0.012, colChrome);
      // Main vertical mirror housing
      mbC.addBox(sx * 1.21, 2.20, 1.64, 0.045, 0.40, 0.16, colChrome);
      mbT.addBox(sx * 1.21, 2.20, 1.62, 0.052, 0.36, 0.04, colGasket);
      // Convex spot mirror below
      mbS.addSphere(sx * 1.20, 1.88, 1.65, 0.055, 0.055, 0.032, 8, 10, colChrome);
    }

    // Rear cab window + protective horizontal safety bars
    addParametricPatch(
      pGlass,
      6,
      4,
      (u, v) => [lerp(-0.58, 0.58, u), lerp(2.08, 2.40, v), 0.715],
      colGlass,
      { flip: true, aoStrength: 0.08 }
    );
    mbT.addBox(0, 2.08, 0.70, 1.18, 0.04, 0.05, colGasket);
    mbT.addBox(0, 2.40, 0.70, 1.18, 0.04, 0.05, colGasket);
    for (const by of [2.16, 2.24, 2.32]) {
      mbS.addBox(0, by, 0.67, 1.16, 0.022, 0.022, colGunmetalDark);
    }

    nodeMap.set("Cabin_Glazing_Trim", scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Interior_Seats_Dash
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const pInt = createPrimPool(grp, matInterior, "v50_interior");
    const pGreen = createPrimPool(grp, matGreenLivery, "v50_int_accent");
    const pAmber = createPrimPool(grp, matAmberGlow, "v50_int_gauges");

    const mbI = pInt.get(16000);
    const mbG = pGreen.get(4000);
    const mbA = pAmber.get(2000);

    // Cab interior floor mat & rear inner trim panel
    mbI.addBox(0, 1.18, 1.32, 1.98, 0.06, 1.14, colGasket);
    mbI.addBox(0, 1.56, 0.78, 1.96, 0.72, 0.06, colDash);

    // Wrap-around commercial truck dashboard
    mbI.addBox(0, 1.72, 1.69, 1.96, 0.34, 0.34, colDash);
    mbI.addBox(0, 1.88, 1.66, 1.92, 0.06, 0.38, shadeColor(colDash, 0.85));
    // Driver gauge binnacle & illuminated warm amber dials
    mbI.addBox(0.50, 1.84, 1.54, 0.62, 0.16, 0.12, colGasket);
    for (let d = 0; d < 5; d++) {
      mbA.addSphere(0.30 + d * 0.10, 1.83, 1.48, 0.032, 0.032, 0.015, 8, 10, colAmber, { aoStrength: 0.02 });
    }
    // Center console switch panel & CB radio
    mbI.addBox(0, 1.62, 1.50, 0.34, 0.32, 0.18, colGasket);
    mbA.addBox(0, 1.68, 1.40, 0.16, 0.05, 0.02, colOrange, { aoStrength: 0.02 });
    // Hydraulic dump PTO control lever & manual gear shifter on floor
    addStrut(mbI, [0.06, 1.22, 1.38], [0.06, 1.68, 1.28], 0.016, 0.016, colChrome);
    mbI.addSphere(0.06, 1.70, 1.27, 0.034, 0.034, 0.034, 8, 10, colGasket);
    addStrut(mbI, [-0.14, 1.22, 1.32], [-0.14, 1.58, 1.26], 0.014, 0.014, colChrome);
    mbA.addSphere(-0.14, 1.60, 1.25, 0.032, 0.032, 0.032, 8, 10, colOrange, { aoStrength: 0.02 });

    // Large 4-spoke steering column & wheel on LEFT (+X, Mexico LHD)
    addStrut(mbI, [0.50, 1.48, 1.66], [0.50, 1.80, 1.42], 0.036, 0.036, colGasket);
    const wheelPts = [];
    const wx = 0.50, wy = 1.80, wz = 1.42, wr = 0.22;
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      const cx = Math.cos(a) * wr;
      const cy = Math.sin(a) * wr;
      // Tilt wheel back toward driver
      wheelPts.push([wx + cx, wy + cy * 0.78, wz + cy * 0.62]);
    }
    mbI.addTube(wheelPts, 0.022, 8, colGasket, { aoStrength: 0.15 });
    for (const [sx, sy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
      addStrut(
        mbI,
        [wx, wy, wz],
        [wx + sx * wr * 0.9, wy + sy * wr * 0.70, wz + sy * wr * 0.56],
        0.016, 0.012, colGunmetalDark
      );
    }
    mbI.addSphere(wx, wy, wz, 0.06, 0.055, 0.04, 8, 12, colGasket);

    // Twin High-Back Air-Ride Bucket Seats (Driver +X, Passenger -X)
    for (const sx of [-1, 1]) {
      const scx = sx * 0.52;
      // Pedestal suspension base
      mbI.addBox(scx, 1.32, 1.12, 0.34, 0.26, 0.34, colGasket);
      // Lower cushion + side bolsters
      mbI.addBox(scx, 1.48, 1.15, 0.50, 0.14, 0.50, colSeat);
      mbI.addBox(scx - 0.22, 1.54, 1.15, 0.09, 0.10, 0.46, shadeColor(colSeat, 0.85));
      mbI.addBox(scx + 0.22, 1.54, 1.15, 0.09, 0.10, 0.46, shadeColor(colSeat, 0.85));
      // Reclined backrest + Jalisco green accent band
      addStrut(mbI, [scx, 1.52, 0.94], [scx, 2.12, 0.86], 0.23, 0.08, colSeat);
      addStrut(mbG, [scx, 1.72, 0.91], [scx, 1.92, 0.89], 0.16, 0.086, colGreen);
      // Sculpted headrest
      mbI.addBox(scx, 2.24, 0.86, 0.28, 0.19, 0.12, colSeat);
      // Armrests
      mbI.addBox(scx - sx * 0.28, 1.72, 1.10, 0.07, 0.07, 0.32, colGasket);
    }

    // Overhead interior rearview mirror & dual sun visors
    mbI.addBox(0, 2.45, 1.68, 0.26, 0.09, 0.04, colGasket);
    addStrut(mbI, [0, 2.58, 1.70], [0, 2.47, 1.68], 0.012, 0.012, colChrome);
    mbI.addBox(0.52, 2.54, 1.71, 0.46, 0.025, 0.18, colDash);
    mbI.addBox(-0.52, 2.54, 1.71, 0.46, 0.025, 0.18, colDash);

    nodeMap.set("Interior_Seats_Dash", scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Wheel Builder (Single Front Steer + Dual Rear Tandem with 3D Tread Lugs & Brake Rotors!)
  // =========================================================================
  function buildHeavyTruckTire(pRubber, pSteel, pChrome, cx, cy, cz, tireW, isOuterLeft) {
    const rOuter = WHEEL_R;     // 0.540m -> exact Y=0.000 ground contact!
    const rRim = 0.295;
    const hw = tireW * 0.5;

    // Lathe tire carcass profile (strictly max radius = 0.540m)
    const tireProfile = [
      [-hw * 0.82, rRim],
      [-hw * 0.96, rRim + 0.08],
      [-hw, rRim + 0.16],
      [-hw * 0.95, rOuter - 0.025],
      [-hw * 0.84, rOuter],
      [-hw * 0.40, rOuter],
      [-hw * 0.34, rOuter - 0.014], // Circumferential rain groove
      [-hw * 0.26, rOuter],
      [0, rOuter],
      [hw * 0.26, rOuter],
      [hw * 0.34, rOuter - 0.014],  // Circumferential rain groove
      [hw * 0.40, rOuter],
      [hw * 0.84, rOuter],
      [hw * 0.95, rOuter - 0.025],
      [hw, rRim + 0.16],
      [hw * 0.96, rRim + 0.08],
      [hw * 0.82, rRim],
    ];
    addLatheX(pRubber, cx, cy, cz, tireProfile, 36, colTire, { aoStrength: 0.22 });

    // 3D tread lugs around circumference (kept <= 0.540m outer radius)
    const mbR = pRubber.get(5000);
    const nLugs = 28;
    for (let i = 0; i < nLugs; i++) {
      const a = (TAU * i) / nLugs;
      // Outer shoulder lugs
      addRadialLugX(mbR, cx, cy, cz, cx - hw * 0.62, hw * 0.40, rOuter - 0.018, rOuter, a, 0.052, colTire);
      addRadialLugX(mbR, cx, cy, cz, cx + hw * 0.62, hw * 0.40, rOuter - 0.018, rOuter, a + TAU / (nLugs * 2), 0.052, colTire);
      // Center rib block
      addRadialLugX(mbR, cx, cy, cz, cx, hw * 0.38, rOuter - 0.014, rOuter, a + 0.04, 0.046, colTire);
    }

    // Steel rim barrel
    const rimDir = isOuterLeft ? 1 : -1;
    const rimProfile = [
      [-hw * 0.78, rRim],
      [-hw * 0.78, rRim - 0.03],
      [-hw * 0.35, rRim - 0.045],
      [rimDir * hw * 0.18, rRim - 0.05],
      [rimDir * hw * 0.32, 0.16],
      [rimDir * hw * 0.42, 0.12],
      [rimDir * hw * 0.42, 0.0],
    ];
    addLatheX(pSteel, cx, cy, cz, rimProfile, 24, colGunmetal, { flip: !isOuterLeft, aoStrength: 0.25 });

    // 10 Lug nuts on wheel hub circle
    const mbC = pChrome.get(1000);
    const nutX = cx + rimDir * hw * 0.36;
    for (let l = 0; l < 10; l++) {
      const la = (TAU * l) / 10;
      const ny = cy + 0.175 * Math.sin(la);
      const nz = cz + 0.175 * Math.cos(la);
      mbC.addSphere(nutX, ny, nz, 0.018, 0.018, 0.018, 6, 8, colChrome);
    }
  }

  function buildWheelAssembly(partName, xCenter, zAxle, isLeft, isDual) {
    const grp = scene.createMeshGroup(partName);
    const pRubber = createPrimPool(grp, matRubber, `${partName}_tire`);
    const pSteel = createPrimPool(grp, matSteel, `${partName}_rim`);
    const pChrome = createPrimPool(grp, matChrome, `${partName}_hub`);
    const pGreen = createPrimPool(grp, matGreenLivery, `${partName}_cap`);
    const pOrange = createPrimPool(grp, matAmberGlow, `${partName}_caliper`);

    const sideSign = isLeft ? 1 : -1;

    if (!isDual) {
      // Single front steering tire
      buildHeavyTruckTire(pRubber, pSteel, pChrome, xCenter, WHEEL_R, zAxle, 0.30, isLeft);
      // Protruding front steering hub cap painted Jalisco green with chrome ring
      addCylX(pGreen, xCenter + sideSign * 0.09, WHEEL_R, zAxle, 0.105, 0.12, 16, colGreen);
      addCylX(pChrome, xCenter + sideSign * 0.14, WHEEL_R, zAxle, 0.072, 0.05, 14, colChrome);
      // Ventilated inner brake rotor & orange caliper
      const rotorX = xCenter - sideSign * 0.16;
      addLatheX(
        pSteel,
        rotorX,
        WHEEL_R,
        zAxle,
        [
          [-0.022, 0.11],
          [-0.022, 0.235],
          [0.022, 0.235],
          [0.022, 0.11],
        ],
        20,
        colChrome
      );
      pOrange.get(200).addBox(rotorX, WHEEL_R + 0.16, zAxle - 0.14, 0.09, 0.15, 0.13, colOrange, { aoStrength: 0.2 });
    } else {
      // Authentic DUAL rear dump truck tires!
      const innerX = xCenter - sideSign * 0.18;
      const outerX = xCenter + sideSign * 0.18;
      buildHeavyTruckTire(pRubber, pSteel, pChrome, innerX, WHEEL_R, zAxle, 0.29, !isLeft);
      buildHeavyTruckTire(pRubber, pSteel, pChrome, outerX, WHEEL_R, zAxle, 0.29, isLeft);
      // Heavy rear axle hub shaft & cap
      addCylX(pSteel, outerX + sideSign * 0.04, WHEEL_R, zAxle, 0.13, 0.16, 16, colChassis);
      addCylX(pGreen, outerX + sideSign * 0.11, WHEEL_R, zAxle, 0.095, 0.06, 14, colGreen);
      // Inner brake drum / rotor assembly
      const drumX = innerX - sideSign * 0.18;
      addCylX(pSteel, drumX, WHEEL_R, zAxle, 0.235, 0.14, 22, colGunmetalDark);
      pOrange.get(200).addBox(drumX, WHEEL_R + 0.18, zAxle + 0.12, 0.11, 0.14, 0.12, colOrange, { aoStrength: 0.2 });
    }

    nodeMap.set(partName, scene.addNode({ name: partName, mesh: grp.index }));
  }

  buildWheelAssembly("WheelFL", X_FRONT_WHEEL, Z_FRONT_AXLE, true, false);
  buildWheelAssembly("WheelFR", -X_FRONT_WHEEL, Z_FRONT_AXLE, false, false);
  buildWheelAssembly("WheelRL", X_REAR_CENTER, Z_REAR_AXLE, true, true);
  buildWheelAssembly("WheelRR", -X_REAR_CENTER, Z_REAR_AXLE, false, true);

  // =========================================================================
  // 5. Headlights_Taillights_Bumper
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const pChrome = createPrimPool(grp, matChrome, "v50_bumper_chrome");
    const pSteel = createPrimPool(grp, matSteel, "v50_bumper_steel");
    const pGreen = createPrimPool(grp, matGreenLivery, "v50_bumper_accent");
    const pHead = createPrimPool(grp, matHeadGlow, "v50_headlights");
    const pTail = createPrimPool(grp, matTailGlow, "v50_taillights");
    const pAmber = createPrimPool(grp, matAmberGlow, "v50_markers_amber");

    const mbC = pChrome.get(6000);
    const mbS = pSteel.get(6000);
    const mbG = pGreen.get(2000);
    const mbH = pHead.get(3000);
    const mbT = pTail.get(3000);
    const mbA = pAmber.get(3000);

    // --- 5a. Heavy Curved Steel Front Bumper (Z = 3.68 .. 3.88, width 2.44m) ---
    addBevelBox(mbC, 0, 0.64, 3.77, 2.42, 0.36, 0.22, 0.035, colChrome, { aoStrength: 0.30 });
    mbS.addBox(0, 0.64, 3.66, 2.38, 0.30, 0.08, colChassis);
    // Central step cutout & Jalisco license plate
    mbG.addBox(0, 0.56, 3.885, 0.34, 0.17, 0.02, colGreen);
    mbH.addBox(0, 0.56, 3.896, 0.28, 0.11, 0.015, colCream);
    // Twin orange recovery tow hooks
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * 0.48, 0.64, 3.89, 0.075, 0.12, 0.10, colOrange);
      mbS.addBox(sx * 0.48, 0.62, 3.93, 0.055, 0.09, 0.04, colOrange);
      // Recessed warm halogen fog lamps in bumper corners
      mbS.addBox(sx * 0.88, 0.62, 3.865, 0.22, 0.11, 0.05, colGunmetalDark);
      mbH.addBox(sx * 0.88, 0.62, 3.885, 0.18, 0.08, 0.025, colHeadlight, { aoStrength: 0.02 });
      // Corner amber turn signal / clearance pod on bumper wing
      mbA.addBox(sx * 1.15, 0.64, 3.84, 0.09, 0.14, 0.07, colAmber, { aoStrength: 0.02 });
    }

    // --- 5b. Dual Rectangular Halogen Headlamps in Chrome Bezels (Fenders) ---
    for (const sx of [-1, 1]) {
      const hx = sx * 0.88;
      // Outer housing bezel
      mbC.addBox(hx, 1.00, 3.56, 0.40, 0.19, 0.10, colChrome);
      // Dual sealed beams
      for (const ox of [-0.095, 0.095]) {
        mbH.addBox(hx + ox, 1.00, 3.61, 0.15, 0.13, 0.028, colHeadlight, { aoStrength: 0.02 });
      }
      // Side fender-top amber turn signal marker
      mbA.addBox(sx * 1.04, 1.24, 3.16, 0.10, 0.08, 0.16, colAmber, { aoStrength: 0.02 });
    }

    // --- 5c. Rear Heavy Underride Bumper, Hitch & Triple-Bay Taillights (Z = -3.86) ---
    mbS.addBox(0, 0.66, -3.72, 2.34, 0.20, 0.16, colChassis);
    // Vertical drop brackets to frame rails
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * 0.43, 0.78, -3.62, 0.12, 0.24, 0.18, colChassis);
      // Reflective hazard stripes
      mbS.addBox(sx * 0.78, 0.66, -3.805, 0.46, 0.07, 0.015, colOrange);
      // Triple-bay ruby brake / amber turn / warm reverse cluster
      mbS.addBox(sx * 0.94, 0.92, -3.70, 0.42, 0.16, 0.10, colGunmetalDark);
      mbT.addSphere(sx * 1.06, 0.92, -3.755, 0.056, 0.056, 0.026, 8, 12, colTaillight, { aoStrength: 0.02 });
      mbA.addSphere(sx * 0.94, 0.92, -3.755, 0.052, 0.052, 0.026, 8, 12, colAmber, { aoStrength: 0.02 });
      mbH.addSphere(sx * 0.82, 0.92, -3.755, 0.048, 0.048, 0.024, 8, 12, colHeadlight, { aoStrength: 0.02 });

      // Rubber dock bumpers
      mbS.addBox(sx * 0.54, 0.66, -3.83, 0.12, 0.16, 0.08, colTire);

      // Side amber LED marker lamps along dump bed lower rail
      for (const mz of [-3.40, -1.62, 0.16]) {
        mbA.addBox(sx * 1.24, 1.32, mz, 0.022, 0.045, 0.11, colAmber, { aoStrength: 0.02 });
      }
    }
    // Central pintle tow hitch hook
    mbS.addBox(0, 0.66, -3.84, 0.14, 0.16, 0.12, colOrange);
    addCylZ(pChrome, 0, 0.66, -3.90, 0.036, 0.12, 10, colChrome);

    nodeMap.set(
      "Headlights_Taillights_Bumper",
      scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index })
    );
  }

  // Assemble root strictly matching entry.requiredParts
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childIndices = nonRootParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...nonRootParts],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildV50();
