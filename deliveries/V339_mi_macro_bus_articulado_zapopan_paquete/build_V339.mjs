#!/usr/bin/env node
/**
 * Wave-11 Vehicle Shard Builder: V339
 * Mi Macro Bus Articulado Zapopan — Paquete Urbano (articulated)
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
const SHARD_ID = "V339";
const BUILDER_NAME = "build_V339.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) throw new Error("Shard not found in WORK_QUEUE.json: " + id);
  return entry;
}

function sanitizeHex(hex, fallback = "#D8914E") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    return fallback;
  }
  return "#" + clean.toUpperCase();
}

function hashId(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return !Number.isFinite(l) || l < 1e-9 ? [0, 1, 0] : [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / ((e1 - e0) || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function evalSpline(knots, z) {
  if (z <= knots[0][0]) return knots[0][1];
  const last = knots[knots.length - 1];
  if (z >= last[0]) return last[1];
  for (let i = 0; i < knots.length - 1; i++) {
    const [z0, v0] = knots[i];
    const [z1, v1] = knots[i + 1];
    if (z >= z0 && z <= z1) return lerp(v0, v1, smoothstep(z0, z1, z));
  }
  return last[1];
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, baseName + "_" + (count++));
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, baseName + "_" + (count++));
      }
      return current;
    },
  };
}

function triArea2(mb, i0, i1, i2) {
  const p = mb.positions;
  const a = i0 * 3, b = i1 * 3, c = i2 * 3;
  const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
  const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
}

function addTriSafe(mb, i0, i1, i2) {
  if (triArea2(mb, i0, i1, i2) >= 2e-7) mb.addTriangle(i0, i1, i2);
}

function addQuadSafe(mb, i0, i1, i2, i3) {
  addTriSafe(mb, i0, i1, i2);
  addTriSafe(mb, i0, i2, i3);
}

function addPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const mb = pool.get((nu + 1) * (nv + 1));
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const uvU = opts.uvScaleU ?? 1.0;
  const uvV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;
  const grid = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      grid[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }
  const vIds = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const iv0 = Math.max(0, iv - 1);
    const iv1 = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iu0 = Math.max(0, iu - 1);
      const iu1 = Math.min(nu, iu + 1);
      const p = grid[iv * (nu + 1) + iu];
      const pu0 = grid[iv * (nu + 1) + iu0];
      const pu1 = grid[iv * (nu + 1) + iu1];
      const pv0 = grid[iv0 * (nu + 1) + iu];
      const pv1 = grid[iv1 * (nu + 1) + iu];
      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      const h = Math.max(0, p[1] - groundY);
      const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 0.85));
      const ds = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
      const col = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2], nx, ny, nz, u * uvU, v * uvV,
        shadeColor(col, clamp(gf * ds, 0.25, 1.06))
      );
    }
  }
  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      if (!flip) addQuadSafe(mb, a, b, c, d);
      else addQuadSafe(mb, a, d, c, b);
    }
  }
}

function addLatheX(pool, cx, cy, cz, profile, segs, colFn, opts = {}) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
  const aoStr = opts.aoStrength ?? 0.22;
  const flip = Boolean(opts.flip);
  const phase = opts.phase ?? 0;
  for (let s = 0; s < profile.length - 1; s++) {
    const [x0, r0] = profile[s];
    const [x1, r1] = profile[s + 1];
    const dx = x1 - x0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr);
    if (segLen < 1e-6) continue;
    let nxB = -dr / segLen;
    let nrB = dx / segLen;
    if (flip) { nxB = -nxB; nrB = -nrB; }
    const col = typeof colFn === "function" ? colFn(s, (r0 + r1) * 0.5, (x0 + x1) * 0.5) : colFn;
    const s0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.2, 1.0), 0.3, 1.04);
      mb.addVertex(cx + x0, y, z, nxB, nrB * sa, nrB * ca, i / nSeg, s / profile.length, shadeColor(col, f));
    }
    const s1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.2, 1.0), 0.3, 1.04);
      mb.addVertex(cx + x1, y, z, nxB, nrB * sa, nrB * ca, i / nSeg, (s + 1) / profile.length, shadeColor(col, f));
    }
    const d0 = Math.abs(r0) < 1e-5;
    const d1 = Math.abs(r1) < 1e-5;
    for (let i = 0; i < nSeg; i++) {
      if (d0 && d1) continue;
      if (!flip) {
        if (d0) addTriSafe(mb, s0 + i, s1 + i, s1 + i + 1);
        else if (d1) addTriSafe(mb, s0 + i, s1 + i, s0 + i + 1);
        else addQuadSafe(mb, s0 + i, s1 + i, s1 + i + 1, s0 + i + 1);
      } else {
        if (d0) addTriSafe(mb, s0 + i, s1 + i + 1, s1 + i);
        else if (d1) addTriSafe(mb, s0 + i, s0 + i + 1, s1 + i);
        else addQuadSafe(mb, s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
      }
    }
  }
}

function addBoxSafe(pool, cx, cy, cz, sx, sy, sz, col, opts = {}) {
  if (sx < 1e-3 || sy < 1e-3 || sz < 1e-3) return;
  pool.get(24).addBox(cx, cy, cz, sx, sy, sz, col, opts);
}

function addBoxPitch(pool, cx, cy, cz, sx, sy, sz, pitch, col, opts = {}) {
  if (sx < 1e-3 || sy < 1e-3 || sz < 1e-3) return;
  const mb = pool.get(24);
  const c = Math.cos(pitch), s = Math.sin(pitch);
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const xf = (x, y, z) => [cx + x, cy + y * c - z * s, cz + y * s + z * c];
  const v000 = xf(-hx, -hy, -hz), v100 = xf(hx, -hy, -hz), v110 = xf(hx, hy, -hz), v010 = xf(-hx, hy, -hz);
  const v001 = xf(-hx, -hy, hz), v101 = xf(hx, -hy, hz), v111 = xf(hx, hy, hz), v011 = xf(-hx, hy, hz);
  mb.addFlatQuad(v001, v101, v111, v011, col, opts);
  mb.addFlatQuad(v100, v000, v010, v110, col, opts);
  mb.addFlatQuad(v101, v100, v110, v111, col, opts);
  mb.addFlatQuad(v000, v001, v011, v010, col, opts);
  mb.addFlatQuad(v011, v111, v110, v010, col, opts);
  mb.addFlatQuad(v000, v100, v101, v001, col, opts);
}

function addTubeSafe(pool, pts, radius, segs, col, opts = {}) {
  if (!pts || pts.length < 2 || radius < 0.001) return;
  const clean = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], q = clean[clean.length - 1];
    if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 5e-4) clean.push(p);
  }
  if (clean.length < 2) return;
  pool.get(clean.length * (segs + 1) + 4).addTube(clean, radius, segs, col, opts);
}

function addCylX(pool, cx, cy, cz, halfW, r, segs, col, opts = {}) {
  const nSeg = Math.max(8, segs);
  const prof = [[-halfW, 0], [-halfW, r], [halfW, r], [halfW, 0]];
  addLatheX(pool, cx, cy, cz, prof, nSeg, col, opts);
}

function addWheelCar(poolTire, poolRim, poolTrim, wx, wz, R, wHalf, isLeft, colTire, colRim, colHub, colRotor, colCaliper, opts = {}) {
  const dir = isLeft ? 1 : -1;
  const rRim = R * (opts.rimRatio ?? 0.62);
  const nTire = opts.tireSegs ?? 32;
  const nRim = opts.rimSegs ?? 24;
  const nSpokes = opts.spokes ?? 5;
  const dual = Boolean(opts.dual);
  const stripeCol = opts.sidewallStripe ?? null;

  const buildSingleTire = (cx, wh) => {
    const raw = [
      [-wh * 0.80, rRim],
      [-wh * 0.99, lerp(rRim, R, 0.36)],
      [-wh * 0.96, lerp(rRim, R, 0.84)],
      [-wh * 0.78, R],
      [-wh * 0.38, R],
      [-wh * 0.32, R * 0.986],
      [-wh * 0.25, R],
      [wh * 0.25, R],
      [wh * 0.32, R * 0.986],
      [wh * 0.38, R],
      [wh * 0.78, R],
      [wh * 0.96, lerp(rRim, R, 0.84)],
      [wh * 1.00, lerp(rRim, R, 0.50)],
      [wh * 0.99, lerp(rRim, R, 0.28)],
      [wh * 0.82, rRim],
    ];
    const prof = dir > 0 ? raw : raw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolTire, cx, R, wz, prof, nTire, (_s, rA, xA) => {
      if (stripeCol && dir * xA > wh * 0.92 && rA > lerp(rRim, R, 0.25) && rA < lerp(rRim, R, 0.55)) return stripeCol;
      return colTire;
    });
  };

  if (dual) {
    const subW = wHalf * 0.44;
    buildSingleTire(wx - dir * wHalf * 0.52, subW);
    buildSingleTire(wx + dir * wHalf * 0.52, subW);
  } else {
    buildSingleTire(wx, wHalf);
  }

  // Rim barrel + deep dish + center hub cap
  const rimRaw = [
    [-wHalf * 0.76, rRim * 0.95],
    [-wHalf * 0.76, rRim * 1.01],
    [wHalf * 0.84, rRim * 1.01],
    [wHalf * 0.90, rRim * 1.03],
    [wHalf * 0.90, rRim * 0.90],
    [wHalf * 0.44, rRim * 0.84],
    [wHalf * 0.36, rRim * 0.26],
    [wHalf * 0.66, rRim * 0.24],
    [wHalf * 0.72, rRim * 0.14],
    [wHalf * 0.72, 0.0],
  ];
  const rimProf = dir > 0 ? rimRaw : rimRaw.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(poolRim, wx, R, wz, rimProf, nRim, (_s, rA) => (rA < rRim * 0.27 ? colHub : colRim));

  // Alloy spokes (twin or single depending on variant)
  const spStyle = opts.spokeStyle ?? "single";
  const xFace = wx + dir * wHalf * 0.54;
  for (let i = 0; i < nSpokes; i++) {
    const a = (TAU * i) / nSpokes;
    if (spStyle === "twin") {
      for (const da of [-0.11, 0.11]) {
        const p0 = [xFace, R + rRim * 0.24 * Math.sin(a + da * 0.5), wz + rRim * 0.24 * Math.cos(a + da * 0.5)];
        const p1 = [xFace + dir * wHalf * 0.22, R + rRim * 0.90 * Math.sin(a + da), wz + rRim * 0.90 * Math.cos(a + da)];
        addTubeSafe(poolRim, [p0, p1], Math.max(0.008, R * 0.032), 6, colRim);
      }
    } else if (spStyle === "mesh") {
      for (const da of [-0.28, 0.28]) {
        const p0 = [xFace - dir * wHalf * 0.06, R + rRim * 0.22 * Math.sin(a), wz + rRim * 0.22 * Math.cos(a)];
        const p1 = [xFace + dir * wHalf * 0.22, R + rRim * 0.90 * Math.sin(a + da), wz + rRim * 0.90 * Math.cos(a + da)];
        addTubeSafe(poolRim, [p0, p1], Math.max(0.007, R * 0.024), 5, colRim);
      }
    } else {
      const p0 = [xFace, R + rRim * 0.22 * Math.sin(a), wz + rRim * 0.22 * Math.cos(a)];
      const p1 = [xFace + dir * wHalf * 0.22, R + rRim * 0.90 * Math.sin(a), wz + rRim * 0.90 * Math.cos(a)];
      addTubeSafe(poolRim, [p0, p1], Math.max(0.011, R * 0.052), 6, colRim);
    }
    // Lug nut
    addCylX(poolTrim, wx + dir * wHalf * 0.67, R + rRim * 0.16 * Math.sin(a), wz + rRim * 0.16 * Math.cos(a), 0.014, Math.max(0.008, R * 0.032), 8, colHub);
  }

  // Brake rotor & caliper
  const rRot = rRim * 0.68;
  const rx = wx + dir * wHalf * 0.12;
  addLatheX(poolTrim, rx, R, wz, [[-0.014, rRim * 0.22], [-0.014, rRot], [0.014, rRot], [0.014, rRim * 0.22]], 20, colRotor);
  addBoxSafe(poolTrim, rx, R + rRot * 0.68, wz - rRot * 0.45, 0.055, rRot * 0.42, rRot * 0.34, colCaliper);
}

function addWheelHalfMoto(poolTire, poolRim, poolTrim, cx, cz, R, halfW, isLeft, colTire, colRim, colHub, colRotor, colFork, forkTopY, forkTopZ, opts = {}) {
  const dir = isLeft ? 1 : -1;
  const rRim = R * (opts.rimRatio ?? 0.68);
  const nTire = opts.tireSegs ?? 36;
  const nRim = opts.rimSegs ?? 28;
  const nSpokes = opts.spokes ?? 10;

  // Half-tire profile meeting seamlessly at x=0!
  const raw = [
    [0.0, R],
    [halfW * 0.36, R],
    [halfW * 0.72, R * 0.96],
    [halfW * 0.96, lerp(rRim, R, 0.62)],
    [halfW * 1.00, lerp(rRim, R, 0.34)],
    [halfW * 0.78, rRim],
    [0.0, rRim],
  ];
  const prof = dir > 0 ? raw : raw.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(poolTire, cx, R, cz, prof, nTire, colTire);

  // Half rim barrel + center hub flange
  const rimRaw = [
    [0.0, rRim * 0.90],
    [0.0, rRim * 1.01],
    [halfW * 0.76, rRim * 1.01],
    [halfW * 0.80, rRim * 0.88],
    [halfW * 0.36, rRim * 0.84],
    [halfW * 0.30, rRim * 0.24],
    [halfW * 0.56, rRim * 0.22],
    [halfW * 0.60, 0.0],
  ];
  const rimProf = dir > 0 ? rimRaw : rimRaw.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(poolRim, cx, R, cz, rimProf, nRim, (_s, rA) => (rA < rRim * 0.25 ? colHub : colRim));

  // Crossed spokes on this half
  for (let i = 0; i < nSpokes; i++) {
    const a = (TAU * i) / nSpokes + (isLeft ? 0.14 : -0.14);
    const twist = isLeft ? 0.28 : -0.28;
    const p0 = [cx + dir * halfW * 0.34, R + rRim * 0.20 * Math.sin(a), cz + rRim * 0.20 * Math.cos(a)];
    const p1 = [cx + dir * halfW * 0.20, R + rRim * 0.90 * Math.sin(a + twist), cz + rRim * 0.90 * Math.cos(a + twist)];
    addTubeSafe(poolRim, [p0, p1], opts.spokeR ?? 0.0045, 5, colRim);
  }

  // Side fork leg / swingarm half + axle spacer + rotor half
  const fx = cx + dir * (halfW + (opts.forkGap ?? 0.032));
  addCylX(poolTrim, cx + dir * halfW * 0.70, R, cz, halfW * 0.22, 0.018, 12, colHub);
  if (opts.hasRotor) {
    const rx = cx + dir * (halfW * 0.86);
    addLatheX(poolTrim, rx, R, cz, [[-0.004, rRim * 0.35], [-0.004, rRim * 0.74], [0.004, rRim * 0.74], [0.004, rRim * 0.35]], 24, colRotor);
  }
  addTubeSafe(poolTrim, [[fx, R, cz], [fx, forkTopY, forkTopZ]], opts.forkR ?? 0.018, 8, colFork);
  if (opts.extraArmPts) {
    addTubeSafe(poolTrim, opts.extraArmPts(fx, R, cz), opts.forkR ? opts.forkR * 0.8 : 0.014, 7, colFork);
  }
}

function addWheelLight(poolTire, poolRim, poolTrim, wx, wz, R, wHalf, isLeft, colTire, colRim, colHub) {
  const dir = isLeft ? 1 : -1;
  const rRim = R * 0.74;
  const raw = [
    [-wHalf * 0.76, rRim], [-wHalf * 1.0, lerp(rRim, R, 0.45)],
    [-wHalf * 0.72, R], [wHalf * 0.72, R],
    [wHalf * 1.0, lerp(rRim, R, 0.45)], [wHalf * 0.76, rRim],
  ];
  const prof = dir > 0 ? raw : raw.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(poolTire, wx, R, wz, prof, 32, colTire);
  const rimRaw = [
    [-wHalf * 0.72, rRim * 0.90], [-wHalf * 0.72, rRim * 1.02],
    [wHalf * 0.72, rRim * 1.02], [wHalf * 0.72, rRim * 0.90],
    [wHalf * 0.42, rRim * 0.24], [wHalf * 0.64, rRim * 0.22], [wHalf * 0.64, 0.0],
  ];
  const rimProf = dir > 0 ? rimRaw : rimRaw.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(poolRim, wx, R, wz, rimProf, 24, (_s, rA) => (rA < rRim * 0.26 ? colHub : colRim));
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16;
    const xH = wx + dir * (i % 2 === 0 ? wHalf * 0.42 : -wHalf * 0.42);
    const p0 = [xH, R + rRim * 0.20 * Math.sin(a), wz + rRim * 0.20 * Math.cos(a)];
    const p1 = [wx, R + rRim * 0.92 * Math.sin(a + (i % 2 === 0 ? 0.26 : -0.26)), wz + rRim * 0.92 * Math.cos(a + (i % 2 === 0 ? 0.26 : -0.26))];
    addTubeSafe(poolTrim, [p0, p1], 0.004, 5, colRim);
  }
}

function buildFinal(scene, entry, nodeMap, outGlb, outManifest) {
  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) throw new Error("Missing required part: " + partName);
    return idx;
  });
  const rootName = entry.id + "_Root";
  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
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
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM: entry.dimensionsM,
    uiAccentHex: sanitizeHex(entry.uiAccentHex, "#FF6B00"),
    parts: [rootName, ...entry.requiredParts],
    stats,
  };
  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built " + entry.glbFile + ": " + stats.triangles + " tris, " + stats.kb + " KB, minY=" + stats.bboxMin[1]);
}

function buildShard() {
  const entry = loadEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const scene = new GltfSceneBuilder(entry.id + "_Vehicle_Scene");

  const pHex = (i, fb) => sanitizeHex(entry.paletteHexes?.[i] ?? fb, fb);
  const colBody = hexToLinear(pHex(0, "#D8914E"));
  const colTrim = hexToLinear(pHex(1, "#2A2826"));
  const colAccent = hexToLinear(pHex(2, "#EFE8DC"));
  const colDark = hexToLinear(pHex(3, "#3A3632"));
  const colTire = hexToLinear("#1B1918");
  const colChrome = hexToLinear("#EAE2D5");
  const colGold = hexToLinear("#D9A13B");
  const colGlassTint = hexToLinear("#2A251F");
  const colHead = hexToLinear("#FFF2CC");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colRuby = hexToLinear("#C9241B");
  const colGreen = hexToLinear("#2D6A4F");
  const colIvory = hexToLinear("#F2ECE0");
  const colWood = hexToLinear("#9E6B3C");
  const colSeat = hexToLinear("#2C2724");

  const tLower = entry.title.toLowerCase();
  const isNight = tLower.includes("nocturna");
  const isTaller = tLower.includes("taller");
  const isPatria = tLower.includes("patria");
  const isZapopan = tLower.includes("zapopan");
  const isChapu = tLower.includes("chapultepec") || tLower.includes("chapu");
  const isVallarta = tLower.includes("vallarta");
  const isClasico = tLower.includes("clasico");
  const isTaxi = tLower.includes("taxi") || tLower.includes("sitio");
  const isTuneado = tLower.includes("tuneado");
  const isPolice = tLower.includes("policia");
  const isBaja = tLower.includes("baja");
  const isRappi = tLower.includes("rappi");
  const isUber = tLower.includes("ubereats");
  const isLobo = tLower.includes("lobo") || tLower.includes("f-150");
  const seed = hashId(entry.id);
  const spokeStyle = isZapopan || isTuneado ? "mesh" : (isVallarta || isPatria || (seed % 3 === 1)) ? "twin" : "single";

  const matPaint = scene.addMaterial("Pintura_Carroceria_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matMatte = scene.addMaterial("Chasis_Neumaticos_Y_Molduras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Rines_Cromo_Y_Escape", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.22,
    doubleSided: true,
  });
  const matGlass = scene.addMaterial("Cristales_Entintados_Calidos", {
    baseColorFactor: [0.30, 0.26, 0.21, 0.44],
    metallicFactor: 0.14,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matGlow = scene.addMaterial("Luces_Ambar_Y_Rubi_OLED", {
    baseColorFactor: [1.0, 0.94, 0.78, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: isNight ? [0.98, 0.62, 0.20] : [0.82, 0.48, 0.14],
    doubleSided: true,
  });
  const matInterior = scene.addMaterial("Interior_Tapiceria_Y_Tablero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });

  const { widthX: W, heightY: H, depthZ: D } = entry.dimensionsM;
  const hW = W * 0.5;
  const hD = D * 0.5;
  const nodeMap = new Map();


  const isArtic = true;
  const R = 0.50;
  const wHalf = 0.17;
  const bodyW = hW * 0.96;
  const xT = hW - wHalf - 0.02;
  const zF = isArtic ? hD - 2.60 : hD - 2.20;
  const zR = isArtic ? -hD + 2.40 : -hD + 2.30;
  const zMid = isArtic ? 0.40 : null;
  const bellZ0 = -2.20;
  const bellZ1 = -0.95;

  const evalBusSection = (zStart, zEnd, nu, nv, poolP, skipWinFn) => {
    addPatch(poolP, nu, nv, (u, v) => {
      const z = zStart + u * (zEnd - zStart);
      const sSigned = -1 + v * 2;
      const sign = sSigned >= 0 ? 1 : -1, s = Math.abs(sSigned);
      const noseT = smoothstep(hD - 0.65, hD, z);
      const tailT = smoothstep(-hD + 0.35, -hD, z);
      const yTop = H - 0.22 - 0.08 * noseT;
      const df = Math.abs(z - zF), dr = Math.abs(z - zR);
      const dm = zMid !== null ? Math.abs(z - zMid) : 99;
      const dA = Math.min(df, dr, dm);
      const rA = R + 0.08;
      const yMin = dA < rA ? Math.max(0.28, R + Math.sqrt(Math.max(0, rA * rA - dA * dA)) * 0.94) : 0.28;
      const w = bodyW * (1 - 0.06 * Math.max(noseT, tailT));
      if (s <= 0.34) return [sign * w * 0.92 * (s / 0.34), yTop - 0.06 * (s / 0.34) ** 2, z];
      if (s <= 0.60) { const t = (s - 0.34) / 0.26; return [sign * lerp(w * 0.92, w, t), lerp(yTop - 0.06, 1.18, t), z]; }
      const t = (s - 0.60) / 0.40;
      return [sign * w, lerp(1.18, yMin, t), z];
    }, (_u, _v, p) => {
      if (p[1] > H - 0.48) return colAccent;
      if (Math.abs(p[1] - 1.10) < 0.14) return colTrim;
      return colBody;
    }, { skipCell: skipWinFn, uvScaleU: (zEnd - zStart) * 0.5, uvScaleV: 2.8 });
  };

  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const pP = createPrimPool(grp, matPaint, "bus_body");
    const pM = createPrimPool(grp, matMatte, "bus_underbody_bellows");
    const pI = createPrimPool(grp, matInterior, "bus_seats_ac");
    const pC = createPrimPool(grp, matMetal, "bus_trim_axles");

    if (isArtic) {
      evalBusSection(bellZ1, hD, 48, 30, pP, (um, vm) => {
        const z = bellZ1 + um * (hD - bellZ1);
        const s = Math.abs(vm * 2 - 1);
        return s > 0.37 && s < 0.58 && z > bellZ1 + 0.3 && z < hD - 0.45 && Math.abs((z % 1.9) - 0.95) < 0.72;
      });
      evalBusSection(-hD, bellZ0, 36, 30, pP, (um, vm) => {
        const z = -hD + um * (bellZ0 + hD);
        const s = Math.abs(vm * 2 - 1);
        return s > 0.37 && s < 0.58 && z > -hD + 0.85 && z < bellZ0 - 0.3 && Math.abs((z % 1.9) - 0.95) < 0.72;
      });
      // Sculpted pleated dark accordion bellows ("fuelle") joint!
      for (let k = 0; k < 8; k++) {
        const z = lerp(bellZ0, bellZ1, (k + 0.5) / 8);
        const inset = k % 2 === 0 ? 0.08 : 0.16;
        addBoxSafe(pM, 0, (0.38 + H - 0.28) * 0.5, z, bodyW * 1.94 - inset, H - 0.66, 0.16, k % 2 === 0 ? colDark : colTrim);
      }
      // Mid-axle dual wheels sculpted cleanly inside vehicle_chassis at Y = 0.0000!
      for (const [wx, isL] of [[xT, true], [-xT, false]]) {
        addWheelCar(pM, pC, pC, wx, zMid, R, wHalf, isL, colTire, colChrome, colDark, colChrome, colOrange, { spokes: 8, dual: true, tireSegs: 28, rimSegs: 20 });
      }
      // 3 Roof AC / battery condenser pods
      for (const pz of [5.4, 1.4, -5.6]) {
        addBoxSafe(pI, 0, H - 0.10, pz, bodyW * 1.24, 0.24, 2.20, colIvory);
        addBoxSafe(pM, 0, H + 0.02, pz, bodyW * 0.86, 0.06, 1.60, colDark);
      }
    } else {
      evalBusSection(-hD, hD, 52, 30, pP, (um, vm) => {
        const z = -hD + um * D;
        const s = Math.abs(vm * 2 - 1);
        return s > 0.37 && s < 0.58 && z > -hD + 0.85 && z < hD - 0.50 && Math.abs((z % 1.85) - 0.925) < 0.72;
      });
      // Twin roof AC condenser pods
      for (const pz of [2.1, -1.9]) {
        addBoxSafe(pI, 0, H - 0.10, pz, bodyW * 1.20, 0.24, 1.85, colIvory);
        addBoxSafe(pM, 0, H + 0.02, pz, bodyW * 0.80, 0.06, 1.25, colDark);
      }
    }
    // Front fascia mask + rear engine louver bulkhead + underbody chassis tray
    addBoxSafe(pP, 0, 0.82, hD - 0.08, bodyW * 1.86, 0.94, 0.20, colBody);
    addBoxSafe(pP, 0, H - 0.44, hD - 0.08, bodyW * 1.86, 0.42, 0.20, colDark);
    addBoxSafe(pP, 0, (0.34 + H - 0.24) * 0.5, -hD + 0.08, bodyW * 1.88, H - 0.58, 0.20, colBody);
    for (let lv = 0; lv < 5; lv++) addBoxSafe(pM, 0, 0.72 + lv * 0.14, -hD - 0.02, bodyW * 1.20, 0.055, 0.05, colDark);
    addBoxSafe(pM, 0, 0.34, 0, bodyW * 1.84, 0.14, D * 0.96, colDark);
    // Curb-side folding passenger doors (framed dark recesses on -X curb side)
    const doorZs = isArtic ? [6.2, 2.2, -3.4] : [3.2, -0.4];
    for (const dz of doorZs) {
      addBoxSafe(pM, -bodyW * 1.00, 1.38, dz, 0.06, 2.04, 1.12, colDark);
      addBoxSafe(pC, -bodyW * 1.015, 1.38, dz, 0.03, 1.98, 0.04, colTrim);
    }
    // Interior passenger seating rows silhouette
    for (let z = -hD + 1.4; z < hD - 1.4; z += 1.05) {
      if (isArtic && z > bellZ0 - 0.3 && z < bellZ1 + 0.3) continue;
      for (const sx of [-bodyW * 0.62, bodyW * 0.62]) {
        addBoxSafe(pI, sx, 0.96, z, 0.44, 0.48, 0.42, colOrange);
      }
    }
    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  for (const [nm, wx, wz, isL] of [
    ["wheel_fl", xT, zF, true], ["wheel_fr", -xT, zF, false],
    ["wheel_rl", xT, zR, true], ["wheel_rr", -xT, zR, false],
  ]) {
    const grp = scene.createMeshGroup(nm);
    addWheelCar(
      createPrimPool(grp, matMatte, nm + "_t"), createPrimPool(grp, matMetal, nm + "_r"), createPrimPool(grp, matMetal, nm + "_b"),
      wx, wz, R, wHalf, isL, colTire, colChrome, colDark, colChrome, colOrange, { spokes: 8, dual: nm.includes("_r"), tireSegs: 28, rimSegs: 20 }
    );
    nodeMap.set(nm, scene.addNode({ name: nm, mesh: grp.index }));
  }

  {
    const grp = scene.createMeshGroup("cabin_glass");
    const pG = createPrimPool(grp, matGlass, "bus_glass");
    // Panoramic front coach windshield
    addBoxSafe(pG, 0, 1.92, hD - 0.04, bodyW * 1.82, 1.32, 0.05, colGlassTint);
    if (isArtic) {
      for (const sx of [-1, 1]) {
        addBoxSafe(pG, sx * bodyW * 0.98, 1.94, (bellZ1 + hD) * 0.5, 0.04, 1.12, hD - bellZ1 - 0.9, colGlassTint);
        addBoxSafe(pG, sx * bodyW * 0.98, 1.94, (-hD + bellZ0) * 0.5, 0.04, 1.12, bellZ0 + hD - 1.1, colGlassTint);
      }
    } else {
      for (const sx of [-1, 1]) addBoxSafe(pG, sx * bodyW * 0.98, 1.92, 0.0, 0.04, 1.12, D - 1.4, colGlassTint);
    }
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const pC = createPrimPool(grp, matMetal, "bus_trim");
    const pL = createPrimPool(grp, matGlow, "bus_lights_led");
    // Glowing warm-AMBER LED route destination marquee!
    addBoxSafe(pC, 0, H - 0.44, hD + 0.01, bodyW * 1.44, 0.30, 0.06, colDark);
    pL.get(120).addBox(0, H - 0.44, hD + 0.035, bodyW * 1.28, 0.20, 0.03, colAmber, { aoStrength: 0.01 });
    // Heavy front & rear bumpers + side tall coach mirrors
    addBoxSafe(pC, 0, 0.44, hD + 0.02, bodyW * 1.92, 0.28, 0.14, colDark);
    addBoxSafe(pC, 0, 0.44, -hD - 0.02, bodyW * 1.92, 0.28, 0.14, colDark);
    for (const sx of [-1, 1]) {
      pL.get(120).addBox(sx * bodyW * 0.72, 0.76, hD + 0.02, 0.36, 0.16, 0.06, colHead, { aoStrength: 0.01 });
      pL.get(90).addBox(sx * bodyW * 0.88, 0.76, hD + 0.015, 0.10, 0.16, 0.06, colAmber, { aoStrength: 0.01 });
      pL.get(120).addBox(sx * bodyW * 0.80, 0.96, -hD - 0.02, 0.22, 0.46, 0.05, colRuby, { aoStrength: 0.01 });
      pL.get(80).addBox(sx * bodyW * 0.78, H - 0.34, -hD - 0.01, 0.16, 0.08, 0.04, colAmber, { aoStrength: 0.01 });
      // Tall protruding bus mirrors on arms
      addTubeSafe(pC, [[sx * bodyW * 0.92, 2.26, hD - 0.28], [sx * hW, 2.26, hD + 0.04], [sx * hW, 1.96, hD + 0.04]], 0.018, 6, colDark);
      addBoxSafe(pC, sx * hW, 1.94, hD + 0.04, 0.10, 0.38, 0.16, colDark);
    }
    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  buildFinal(scene, entry, nodeMap, outGlb, outManifest);
}

buildShard();
