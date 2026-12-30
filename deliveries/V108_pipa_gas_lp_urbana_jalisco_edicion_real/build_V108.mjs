#!/usr/bin/env node
/**
 * Wave-11 Vehicle Shard Builder: V108
 * Pipa Gas LP Urbana Jalisco — Edicion Real Vallarta (pipa)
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
const SHARD_ID = "V108";
const BUILDER_NAME = "build_V108.mjs";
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


  const R = 0.48;
  const wHalf = 0.16;
  const zF = hD * 0.62;
  const zR = -hD * 0.48;
  const xT = hW - wHalf - 0.02;
  const bodyW = hW * 0.94;
  const cabZ0 = 1.24;
  const tankR = Math.min(0.76, (H - R * 2 - 0.26) * 0.5);
  const tankY = R * 2 + tankR + 0.06;
  const tankZ0 = -hD + 1.48;
  const tankZ1 = cabZ0 - tankR - 0.14;

  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const pP = createPrimPool(grp, matPaint, "pipa_tank_cab");
    const pM = createPrimPool(grp, matMatte, "pipa_frame");
    const pC = createPrimPool(grp, matMetal, "pipa_valves_bars");

    // Heavy C-channel frame + side cyclist underrun guard bars
    for (const sx of [-0.54, 0.54]) {
      addBoxSafe(pM, sx, R + 0.14, 0, 0.18, 0.28, D * 0.92, colDark);
      addBoxSafe(pC, sx * 1.92, 0.56, -0.15, 0.05, 0.09, 2.25, colAmber);
      addBoxSafe(pC, sx * 1.92, 0.82, -0.15, 0.05, 0.09, 2.25, colAmber);
    }
    // Forward heavy truck cab
    addBoxSafe(pP, 0, 1.38, (cabZ0 + hD - 0.14) * 0.5, bodyW * 1.90, 1.76, (hD - 0.14 - cabZ0), colBody);
    addBoxSafe(pP, 0, 1.00, hD - 0.14, bodyW * 1.90, 0.80, 0.28, colTrim);
    // Horizontal cylindrical LP Gas pressure tank with hemispherical front & rear caps!
    addPatch(pP, 36, 32, (u, v) => {
      const a = v * TAU;
      let z, r;
      if (u < 0.18) {
        const th = (u / 0.18) * (Math.PI * 0.5);
        z = tankZ0 - tankR * Math.cos(th);
        r = tankR * Math.sin(th);
      } else if (u > 0.82) {
        const th = ((u - 0.82) / 0.18) * (Math.PI * 0.5);
        z = tankZ1 + tankR * Math.sin(th);
        r = tankR * Math.cos(th);
      } else {
        const t = (u - 0.18) / 0.64;
        z = lerp(tankZ0, tankZ1, t);
        r = tankR;
      }
      return [r * Math.cos(a), tankY + r * Math.sin(a), z];
    }, (_u, _v, p) => {
      if (Math.abs(p[1] - tankY) < 0.16) return colTrim;
      if (p[1] > tankY + tankR * 0.58) return colBody;
      return colBody;
    }, { flip: true, uvScaleU: 4.5, uvScaleV: 3.5 });

    // 3 Circumferential orange/amber tank cradle bands + valve dome hatch on top!
    for (const bz of [tankZ0 + 0.55, (tankZ0 + tankZ1) * 0.5, tankZ1 - 0.55]) {
      addTubeSafe(pC, Array.from({ length: 29 }, (_, i) => {
        const a = (TAU * i) / 28;
        return [(tankR + 0.025) * Math.cos(a), tankY + (tankR + 0.025) * Math.sin(a), bz];
      }), 0.036, 8, colAmber);
      addBoxSafe(pM, 0, R + 0.42, bz, 1.38, 0.34, 0.22, colDark);
    }
    pC.get(240).addCylinder(0, tankY + tankR - 0.04, (tankZ0 + tankZ1) * 0.5, 0.28, 0.26, 0.24, 18, colChrome);
    // Rear enclosed hose-reel / meter cabinet
    addBoxSafe(pP, 0, tankY - 0.34, -hD + 0.38, bodyW * 1.62, 0.92, 0.62, colTrim);
    addBoxSafe(pC, 0, tankY - 0.32, -hD + 0.06, bodyW * 1.24, 0.66, 0.06, colChrome);
    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  for (const [nm, wx, wz, isL] of [
    ["wheel_fl", xT, zF, true], ["wheel_fr", -xT, zF, false],
    ["wheel_rl", xT, zR, true], ["wheel_rr", -xT, zR, false],
  ]) {
    const grp = scene.createMeshGroup(nm);
    addWheelCar(
      createPrimPool(grp, matMatte, nm + "_t"), createPrimPool(grp, matMetal, nm + "_r"), createPrimPool(grp, matMetal, nm + "_b"),
      wx, wz, R, wHalf, isL, colTire, colChrome, colDark, colChrome, colAmber, { spokes: 8, dual: nm.includes("_r") }
    );
    nodeMap.set(nm, scene.addNode({ name: nm, mesh: grp.index }));
  }

  {
    const grp = scene.createMeshGroup("cabin_glass");
    const pG = createPrimPool(grp, matGlass, "pipa_glass");
    addBoxSafe(pG, 0, 1.72, hD - 0.12, bodyW * 1.74, 0.72, 0.04, colGlassTint);
    for (const sx of [-1, 1]) addBoxSafe(pG, sx * bodyW * 0.95, 1.70, cabZ0 + 0.88, 0.04, 0.62, 1.04, colGlassTint);
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const pC = createPrimPool(grp, matMetal, "pipa_trim");
    const pL = createPrimPool(grp, matGlow, "pipa_lights");
    addBoxSafe(pC, 0, 0.56, hD - 0.02, bodyW * 1.94, 0.28, 0.16, colDark);
    addBoxSafe(pC, 0, 0.52, -hD + 0.02, bodyW * 1.88, 0.22, 0.14, colAmber);
    // Warm orange hazard diamond placard on rear & sides!
    addBoxSafe(pC, 0, tankY - 0.28, -hD + 0.02, 0.44, 0.44, 0.04, colOrange);
    for (const sx of [-1, 1]) {
      pL.get(120).addBox(sx * bodyW * 0.76, 0.96, hD, 0.28, 0.18, 0.07, colHead, { aoStrength: 0.01 });
      pL.get(100).addBox(sx * bodyW * 0.74, 0.62, -hD + 0.02, 0.26, 0.14, 0.07, colRuby, { aoStrength: 0.01 });
      addBoxSafe(pC, sx * hW * 0.96, 1.74, hD - 0.34, 0.16, 0.42, 0.10, colDark);
    }
    // Roof warning amber strobe bar
    pL.get(140).addBox(0, H - 0.06, cabZ0 + 0.72, 0.92, 0.10, 0.22, colAmber, { aoStrength: 0.01 });
    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  buildFinal(scene, entry, nodeMap, outGlb, outManifest);
}

buildShard();
