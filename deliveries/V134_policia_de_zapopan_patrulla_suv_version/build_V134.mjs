#!/usr/bin/env node
/**
 * Wave-11 Guadalajara Vehicle Shard Builder: V134
 * Policia de Zapopan Patrulla SUV — Version Nocturna
 * Archetype: suv_van_combi (suv_police)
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
const SHARD_ID = "V134";
const BUILDER_NAME = "build_V134.mjs";
const ARCHETYPE = "suv_van_combi";
const SUBTYPE = "suv_police";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) throw new Error("Shard " + id + " not found in WORK_QUEUE.json");
  return entry;
}

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function isCoolBlueHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function safeHex(hex, fallback = "#D8914E") {
  if (!hex || typeof hex !== "string") return fallback;
  const clean = hex.trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return isCoolBlueHex(clean) ? fallback : clean;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function evalSpline1D(knots, z) {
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
  let current = grp.addPrimitive(materialIndex, baseName + "_" + count++);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, baseName + "_" + count++);
      }
      return current;
    },
  };
}

function triAreaCross(mb, a, b, c) {
  const p = mb.positions;
  const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
  const ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az;
  const vx = p[c * 3] - ax, vy = p[c * 3 + 1] - ay, vz = p[c * 3 + 2] - az;
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
}

function addSafeTri(mb, a, b, c) {
  if (a === b || b === c || a === c) return;
  if (triAreaCross(mb, a, b, c) >= 1e-7) mb.addTriangle(a, b, c);
}

function addSafeQuad(mb, a, b, c, d) {
  addSafeTri(mb, a, b, c);
  addSafeTri(mb, a, c, d);
}

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const uvU = opts.uvScaleU ?? 1.0;
  const uvV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;

  const pts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      pts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const ids = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const iv0 = Math.max(0, iv - 1);
    const iv1 = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iu0 = Math.max(0, iu - 1);
      const iu1 = Math.min(nu, iu + 1);
      const p = pts[iv * (nu + 1) + iu];
      const pu0 = pts[iv * (nu + 1) + iu0];
      const pu1 = pts[iv * (nu + 1) + iu1];
      const pv0 = pts[iv0 * (nu + 1) + iu];
      const pv1 = pts[iv1 * (nu + 1) + iu];
      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      const h = Math.max(0, p[1] - groundY);
      const ao = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.85));
      const ds = ny < -0.25 ? 0.68 : ny > 0.52 ? 1.04 : 0.96;
      const base = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      ids[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2], nx, ny, nz, u * uvU, v * uvV,
        shadeColor(base, clamp(ao * ds, 0.25, 1.06))
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
      const a = ids[iv * stride + iu];
      const b = ids[iv * stride + iu + 1];
      const c = ids[(iv + 1) * stride + iu + 1];
      const d = ids[(iv + 1) * stride + iu];
      if (!flip) addSafeQuad(mb, a, b, c, d);
      else addSafeQuad(mb, a, d, c, b);
    }
  }
}

function addLatheX(pool, cx, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(12, Math.round(segs / 4) * 4);
  const mb = pool.get(profile.length * (nSeg + 1) * 2 + 8);
  const aoStr = opts.aoStrength ?? 0.24;
  const flip = Boolean(opts.flip);
  const aStart = opts.aStart ?? 0;
  const aEnd = opts.aEnd ?? TAU;

  for (let s = 0; s < profile.length - 1; s++) {
    const [xo0, r0] = profile[s];
    const [xo1, r1] = profile[s + 1];
    const dx = xo1 - xo0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr);
    if (segLen < 1e-6) continue;
    if (Math.abs(r0) < 1e-6 && Math.abs(r1) < 1e-6) continue;

    let nxB = -dr / segLen;
    let nrB = dx / segLen;
    if (flip) { nxB = -nxB; nrB = -nrB; }
    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5) : rgbaOrFn;

    const st0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = aStart + ((aEnd - aStart) * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.20, 1.0), 0.30, 1.04);
      mb.addVertex(cx + xo0, y, z, nxB, nrB * sa, nrB * ca, i / nSeg, s / profile.length, shadeColor(baseCol, f));
    }
    const st1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = aStart + ((aEnd - aStart) * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.20, 1.0), 0.30, 1.04);
      mb.addVertex(cx + xo1, y, z, nxB, nrB * sa, nrB * ca, i / nSeg, (s + 1) / profile.length, shadeColor(baseCol, f));
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (!flip) {
        if (deg0) addSafeTri(mb, st0 + i, st1 + i, st1 + i + 1);
        else if (deg1) addSafeTri(mb, st0 + i, st1 + i, st0 + i + 1);
        else addSafeQuad(mb, st0 + i, st1 + i, st1 + i + 1, st0 + i + 1);
      } else {
        if (deg0) addSafeTri(mb, st0 + i, st1 + i + 1, st1 + i);
        else if (deg1) addSafeTri(mb, st0 + i, st0 + i + 1, st1 + i);
        else addSafeQuad(mb, st0 + i, st0 + i + 1, st1 + i + 1, st1 + i);
      }
    }
  }
}

function addLatheZ(pool, cx, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(12, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2 + 8);
  const aoStr = opts.aoStrength ?? 0.24;
  for (let s = 0; s < profile.length - 1; s++) {
    const [zo0, r0] = profile[s];
    const [zo1, r1] = profile[s + 1];
    const dz = zo1 - zo0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dz, dr);
    if (segLen < 1e-6 || (Math.abs(r0) < 1e-6 && Math.abs(r1) < 1e-6)) continue;
    const nzB = -dr / segLen;
    const nrB = dz / segLen;
    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (zo0 + zo1) * 0.5) : rgbaOrFn;
    const st0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r0 * sa;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 1.4, 0.22, 1.0), 0.30, 1.04);
      mb.addVertex(cx + r0 * ca, y, cz + zo0, nrB * ca, nrB * sa, nzB, i / nSeg, s / profile.length, shadeColor(baseCol, f));
    }
    const st1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r1 * sa;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 1.4, 0.22, 1.0), 0.30, 1.04);
      mb.addVertex(cx + r1 * ca, y, cz + zo1, nrB * ca, nrB * sa, nzB, i / nSeg, (s + 1) / profile.length, shadeColor(baseCol, f));
    }
    const deg0 = Math.abs(r0) < 1e-6, deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0) addSafeTri(mb, st0 + i, st1 + i + 1, st1 + i);
      else if (deg1) addSafeTri(mb, st0 + i, st0 + i + 1, st1 + i);
      else addSafeQuad(mb, st0 + i, st0 + i + 1, st1 + i + 1, st1 + i);
    }
  }
}

function addTubeSafe(pool, ptsRaw, radius, segs, rgba, opts = {}) {
  const pts = [];
  for (const p of ptsRaw) {
    if (pts.length === 0 || Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1], p[2] - pts[pts.length - 1][2]) > 1e-5) {
      pts.push(p);
    }
  }
  if (pts.length < 2) return;
  const nSeg = Math.max(5, segs);
  const mb = pool.get(pts.length * (nSeg + 1) + 4 * nSeg);
  const aoStr = opts.aoStrength ?? 0.26;
  const groundY = opts.groundY ?? 0.0;
  const cap = opts.cap !== false;
  const rings = [];

  for (let k = 0; k < pts.length; k++) {
    const p = pts[k];
    const prev = pts[Math.max(0, k - 1)];
    const next = pts[Math.min(pts.length - 1, k + 1)];
    const t = norm3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]);
    const ref = Math.abs(t[1]) > 0.90 ? [1, 0, 0] : [0, 1, 0];
    const side = norm3(...cross3(t[0], t[1], t[2], ref[0], ref[1], ref[2]));
    const bi = norm3(...cross3(side[0], side[1], side[2], t[0], t[1], t[2]));
    const start = mb.vertexCount;
    rings.push({ start, p, t, side, bi });
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = side[0] * ca + bi[0] * sa;
      const ny = side[1] * ca + bi[1] * sa;
      const nz = side[2] * ca + bi[2] * sa;
      const y = p[1] + ny * radius;
      const f = clamp((1 - aoStr) + aoStr * (1 - Math.exp(-Math.max(0, y - groundY) / 0.9)), 0.28, 1.04);
      mb.addVertex(p[0] + nx * radius, y, p[2] + nz * radius, nx, ny, nz, i / nSeg, k * 0.3, shadeColor(rgba, f));
    }
  }
  for (let k = 0; k < rings.length - 1; k++) {
    const a0 = rings[k].start;
    const b0 = rings[k + 1].start;
    for (let i = 0; i < nSeg; i++) addSafeQuad(mb, a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
  }
  if (cap) {
    const r0 = rings[0];
    const c0 = mb.addVertex(r0.p[0], r0.p[1], r0.p[2], -r0.t[0], -r0.t[1], -r0.t[2], 0.5, 0.5, shadeColor(rgba, 0.85));
    for (let i = 0; i < nSeg; i++) addSafeTri(mb, c0, r0.start + i + 1, r0.start + i);
    const r1 = rings[rings.length - 1];
    const c1 = mb.addVertex(r1.p[0], r1.p[1], r1.p[2], r1.t[0], r1.t[1], r1.t[2], 0.5, 0.5, shadeColor(rgba, 0.95));
    for (let i = 0; i < nSeg; i++) addSafeTri(mb, c1, r1.start + i, r1.start + i + 1);
  }
}

function addBoxSafe(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  const mb = pool.get(32);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addBoxTiltX(pool, cx, cy, cz, sx, sy, sz, pitchX, rgba, opts = {}) {
  const mb = pool.get(32);
  const cp = Math.cos(pitchX), sp = Math.sin(pitchX);
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const xf = (lx, ly, lz) => [cx + lx, cy + ly * cp - lz * sp, cz + ly * sp + lz * cp];
  const v000 = xf(-hx, -hy, -hz), v100 = xf(hx, -hy, -hz), v110 = xf(hx, hy, -hz), v010 = xf(-hx, hy, -hz);
  const v001 = xf(-hx, -hy, hz), v101 = xf(hx, -hy, hz), v111 = xf(hx, hy, hz), v011 = xf(-hx, hy, hz);
  mb.addFlatQuad(v001, v101, v111, v011, rgba, opts);
  mb.addFlatQuad(v100, v000, v010, v110, rgba, opts);
  mb.addFlatQuad(v101, v100, v110, v111, rgba, opts);
  mb.addFlatQuad(v000, v001, v011, v010, rgba, opts);
  mb.addFlatQuad(v011, v111, v110, v010, rgba, opts);
  mb.addFlatQuad(v000, v100, v101, v001, rgba, opts);
}

function buildWheel4(scene, nodeMap, nodeName, wx, wz, isLeft, R_TIRE, W_TIRE, mats, cols, spokeCount, opts = {}) {
  const grp = scene.createMeshGroup(nodeName);
  const pTire = createPrimPool(grp, mats.trim, nodeName + "_tire");
  const pRim = createPrimPool(grp, mats.metal, nodeName + "_rim");
  const dir = isLeft ? 1 : -1;
  const wh = W_TIRE * 0.5;
  const rRim = R_TIRE * (opts.rimRatio ?? 0.62);
  const tSegs = opts.tireSegs ?? 32;
  const rSegs = opts.rimSegs ?? 24;
  const isDual = Boolean(opts.dual);
  const whitewall = Boolean(opts.whitewall);

  const addSingleTireRim = (ox, halfW) => {
    const prof = [
      [-halfW * 0.80, rRim],
      [-halfW * 0.99, lerp(rRim, R_TIRE, 0.36)],
      [-halfW * 0.97, lerp(rRim, R_TIRE, 0.82)],
      [-halfW * 0.72, R_TIRE],
      [-halfW * 0.24, R_TIRE],
      [-halfW * 0.17, R_TIRE - 0.006],
      [-halfW * 0.10, R_TIRE],
      [halfW * 0.10, R_TIRE],
      [halfW * 0.17, R_TIRE - 0.006],
      [halfW * 0.24, R_TIRE],
      [halfW * 0.72, R_TIRE],
      [halfW * 0.98, lerp(rRim, R_TIRE, 0.82)],
      [halfW * 1.00, lerp(rRim, R_TIRE, 0.36)],
      [halfW * 0.80, rRim],
    ];
    const pDir = dir > 0 ? prof : prof.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(pTire, wx + ox, R_TIRE, wz, pDir, tSegs, (_s, rAvg, xAvg) => {
      if (whitewall && dir * xAvg > halfW * 0.90 && rAvg >= rRim * 1.06 && rAvg <= lerp(rRim, R_TIRE, 0.55)) return cols.ivory;
      return cols.tire;
    });
    const rimP = [
      [-halfW * 0.74, rRim * 0.94],
      [-halfW * 0.74, rRim * 1.01],
      [halfW * 0.76, rRim * 1.01],
      [halfW * 0.86, rRim * 1.04],
      [halfW * 0.86, rRim * 0.91],
      [halfW * 0.36, rRim * 0.84],
      [halfW * 0.22, rRim * 0.30],
      [halfW * 0.62, rRim * 0.28],
      [halfW * 0.68, rRim * 0.14],
      [halfW * 0.68, 0.0],
    ];
    const rDir = dir > 0 ? rimP : rimP.slice().reverse().map(([x, r]) => [-x, r]);
    const rimCol = opts.rimCol ?? cols.alloy;
    addLatheX(pRim, wx + ox, R_TIRE, wz, rDir, rSegs, (_s, rAvg) => (rAvg < rRim * 0.30 ? shadeColor(rimCol, 0.78) : rimCol));
    // Spokes
    const xHub = wx + ox + dir * (halfW * 0.44);
    const xRim = wx + ox + dir * (halfW * 0.72);
    for (let k = 0; k < spokeCount; k++) {
      const a = (TAU * k) / spokeCount;
      addTubeSafe(pRim, [
        [xHub, R_TIRE + rRim * 0.24 * Math.sin(a), wz + rRim * 0.24 * Math.cos(a)],
        [xRim, R_TIRE + rRim * 0.89 * Math.sin(a), wz + rRim * 0.89 * Math.cos(a)],
      ], Math.max(0.008, R_TIRE * 0.040), 5, rimCol, { groundY: 0.05 });
    }
    // Lug nuts
    for (let l = 0; l < 5; l++) {
      const la = (TAU * l) / 5;
      pRim.get(28).addBox(
        wx + ox + dir * (halfW * 0.62),
        R_TIRE + rRim * 0.20 * Math.sin(la),
        wz + rRim * 0.20 * Math.cos(la),
        0.016, 0.016, 0.016, shadeColor(cols.alloy, 1.05), { groundY: 0.05 }
      );
    }
  };

  if (isDual) {
    addSingleTireRim(dir * wh * 0.56, wh * 0.44);
    addSingleTireRim(-dir * wh * 0.56, wh * 0.44);
  } else {
    addSingleTireRim(0, wh);
  }

  // Brake rotor + caliper inside wheel
  const rDisc = rRim * 0.72;
  addLatheX(pRim, wx - dir * (wh * 0.26), R_TIRE, wz, [
    [-0.018, rRim * 0.24], [-0.018, rDisc], [0.012, rDisc], [0.012, rRim * 0.24],
  ], 18, shadeColor(cols.alloy, 0.72));
  addBoxSafe(pTire, wx - dir * (wh * 0.16), R_TIRE + rDisc * 0.72, wz + rDisc * 0.52, 0.055, rDisc * 0.42, rDisc * 0.34, opts.caliperCol ?? cols.accent, { groundY: 0.08 });

  if (!opts.skipNode) {
    nodeMap.set(nodeName, scene.addNode({ name: nodeName, mesh: grp.index, extras: { axleCenter: [wx, R_TIRE, wz] } }));
  }
  return grp;
}

function buildSplitWheelHalf(scene, nodeMap, nodeName, sideSign, wz, R_TIRE, W_TIRE, mats, cols, spokeCount, opts = {}) {
  const grp = scene.createMeshGroup(nodeName);
  const pTire = createPrimPool(grp, mats.trim, nodeName + "_tire");
  const pRim = createPrimPool(grp, mats.metal, nodeName + "_rim");
  const wh = W_TIRE * 0.5;
  const rRim = R_TIRE * (opts.rimRatio ?? 0.68);
  const rMid = lerp(rRim, R_TIRE, 0.52);

  // One seamless side half from x=0 to x=sideSign*wh
  const profPos = [
    [0.0, R_TIRE],
    [wh * 0.42, R_TIRE],
    [wh * 0.80, lerp(rRim, R_TIRE, 0.90)],
    [wh * 1.00, rMid],
    [wh * 0.86, rRim],
    [wh * 0.52, rRim],
    [0.0, rRim],
  ];
  const prof = sideSign > 0 ? profPos : profPos.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(pTire, 0, R_TIRE, wz, prof, 36, cols.tire);

  // Rim half + hub half
  const rimPos = [
    [0.0, rRim * 0.98],
    [wh * 0.78, rRim * 0.98],
    [wh * 0.86, rRim * 0.88],
    [wh * 0.42, rRim * 0.84],
    [wh * 0.36, rRim * 0.24],
    [wh * 0.72, rRim * 0.22],
    [wh * 0.72, 0.0],
  ];
  const rProf = sideSign > 0 ? rimPos : rimPos.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(pRim, 0, R_TIRE, wz, rProf, 28, cols.alloy);

  // Radial or wire spokes on this half
  const xHub = sideSign * wh * 0.42;
  const xRim = sideSign * wh * 0.66;
  for (let k = 0; k < spokeCount; k++) {
    const a = (TAU * k) / spokeCount + (sideSign > 0 ? 0 : Math.PI / spokeCount);
    const a1 = a + (opts.wire ? sideSign * 0.22 : 0);
    addTubeSafe(pRim, [
      [xHub, R_TIRE + rRim * 0.20 * Math.sin(a), wz + rRim * 0.20 * Math.cos(a)],
      [xRim, R_TIRE + rRim * 0.90 * Math.sin(a1), wz + rRim * 0.90 * Math.cos(a1)],
    ], opts.wire ? 0.0045 : 0.009, 5, cols.alloy, { groundY: 0.04 });
  }

  // Brake rotor on left (sideSign > 0) or sprocket on right (sideSign < 0)
  const rDisc = rRim * (sideSign > 0 ? 0.56 : 0.42);
  addLatheX(pRim, sideSign * (wh + 0.018), R_TIRE, wz, [
    [-0.006, rRim * 0.20], [-0.006, rDisc], [0.006, rDisc], [0.006, rRim * 0.20],
  ], 20, sideSign > 0 ? shadeColor(cols.alloy, 0.85) : cols.darkMetal);

  // Attach fork leg (front) or swingarm beam (rear) so each half node is rich & strictly within widthX
  const armX = sideSign * (wh + (opts.armGap ?? 0.036));
  if (opts.isFront && opts.forkTop) {
    addTubeSafe(pRim, [
      [armX, R_TIRE, wz],
      [armX * 0.92, opts.forkTop[1], opts.forkTop[2]],
    ], opts.forkR ?? 0.016, 8, opts.forkCol ?? cols.alloy, { groundY: 0.08 });
    addTubeSafe(pRim, [[0, R_TIRE, wz], [armX, R_TIRE, wz]], 0.012, 6, cols.darkMetal, { groundY: 0.1 });
  } else if (!opts.isFront && opts.pivot) {
    addTubeSafe(pRim, [
      [armX, R_TIRE, wz],
      [armX * 1.05, opts.pivot[1], opts.pivot[2]],
    ], opts.armR ?? 0.015, 7, opts.armCol ?? cols.darkMetal, { groundY: 0.1 });
    addTubeSafe(pRim, [[0, R_TIRE, wz], [armX, R_TIRE, wz]], 0.012, 6, cols.darkMetal, { groundY: 0.1 });
  }

  nodeMap.set(nodeName, scene.addNode({ name: nodeName, mesh: grp.index, extras: { axleCenter: [sideSign * wh * 0.5, R_TIRE, wz] } }));
}

function addZeroBlueLightbar(pMetal, pGlow, yBase, zPos, barW, cols) {
  const hw = barW * 0.5;
  addBoxSafe(pMetal, 0, yBase, zPos, barW * 1.02, 0.035, 0.22, cols.darkMetal, { groundY: yBase - 0.1 });
  addBoxSafe(pMetal, -hw * 0.68, yBase - 0.03, zPos, 0.05, 0.05, 0.14, cols.darkMetal, { groundY: yBase - 0.1 });
  addBoxSafe(pMetal, hw * 0.68, yBase - 0.03, zPos, 0.05, 0.05, 0.14, cols.darkMetal, { groundY: yBase - 0.1 });
  // Zero-Blue OLED lightbar: Ruby Red (-X), Warm Amber (mid), Warm Ivory (center), Emerald Green (+X)!
  addBoxSafe(pGlow, -hw * 0.66, yBase + 0.048, zPos, barW * 0.28, 0.068, 0.19, cols.ruby, { aoStrength: 0.01 });
  addBoxSafe(pGlow, -hw * 0.24, yBase + 0.048, zPos, barW * 0.16, 0.068, 0.19, cols.amber, { aoStrength: 0.01 });
  addBoxSafe(pGlow, 0, yBase + 0.048, zPos, barW * 0.18, 0.068, 0.19, cols.halogen, { aoStrength: 0.01 });
  addBoxSafe(pGlow, hw * 0.24, yBase + 0.048, zPos, barW * 0.16, 0.068, 0.19, cols.amber, { aoStrength: 0.01 });
  addBoxSafe(pGlow, hw * 0.66, yBase + 0.048, zPos, barW * 0.28, 0.068, 0.19, cols.emerald, { aoStrength: 0.01 });
}

function addDetailedInterior(pInt, pMetal, pTrim, zMin, zMax, yFloor, wIn, seatRows, isBus, cols) {
  // Floor pan
  addParametricPatch(pTrim, 12, 8, (u, v) => [lerp(-wIn * 0.5, wIn * 0.5, v), yFloor, lerp(zMin, zMax, u)], shadeColor(cols.darkMetal, 0.68), { groundY: yFloor, uvScaleU: 2, uvScaleV: 1.5 });
  const seatCol = shadeColor(cols.interior, 0.92);
  const headCol = shadeColor(cols.interior, 0.72);
  if (isBus) {
    // Driver seat + dash + farebox
    addBoxSafe(pInt, wIn * 0.28, yFloor + 0.34, zMax - 0.85, 0.48, 0.16, 0.48, seatCol);
    addBoxSafe(pInt, wIn * 0.28, yFloor + 0.66, zMax - 1.04, 0.46, 0.54, 0.12, seatCol);
    addBoxSafe(pTrim, 0, yFloor + 0.56, zMax - 0.34, wIn * 0.96, 0.42, 0.50, cols.darkMetal);
    addTubeSafe(pMetal, [[wIn * 0.28, yFloor + 0.64, zMax - 0.42], [wIn * 0.28, yFloor + 0.86, zMax - 0.62]], 0.025, 6, cols.darkMetal);
    for (let k = 0; k < 12; k++) {
      const a0 = (TAU * k) / 12, a1 = (TAU * (k + 1)) / 12;
      addTubeSafe(pMetal, [
        [wIn * 0.28 + 0.19 * Math.cos(a0), yFloor + 0.86 + 0.16 * Math.sin(a0), zMax - 0.62 - 0.09 * Math.sin(a0)],
        [wIn * 0.28 + 0.19 * Math.cos(a1), yFloor + 0.86 + 0.16 * Math.sin(a1), zMax - 0.62 - 0.09 * Math.sin(a1)],
      ], 0.016, 5, cols.darkMetal);
    }
    // Passenger seat rows + vertical amber handrails
    const step = (zMax - zMin - 2.3) / Math.max(1, seatRows);
    for (let r = 0; r < seatRows; r++) {
      const zr = zMin + 0.75 + r * step;
      for (const sx of [-1, 1]) {
        const xS = sx * wIn * 0.31;
        addBoxSafe(pInt, xS, yFloor + 0.38, zr, wIn * 0.32, 0.10, 0.40, seatCol);
        addBoxSafe(pInt, xS, yFloor + 0.66, zr - 0.18, wIn * 0.32, 0.50, 0.08, r % 2 === 0 ? cols.accent : headCol);
      }
      if (r % 2 === 0) {
        addTubeSafe(pMetal, [[wIn * 0.12, yFloor, zr + 0.22], [wIn * 0.12, yFloor + 1.82, zr + 0.22]], 0.018, 6, cols.amber);
        addTubeSafe(pMetal, [[-wIn * 0.12, yFloor, zr + 0.22], [-wIn * 0.12, yFloor + 1.82, zr + 0.22]], 0.018, 6, cols.amber);
      }
    }
    // Overhead longitudinal grab rails
    for (const sx of [-1, 1]) {
      addTubeSafe(pMetal, [[sx * wIn * 0.16, yFloor + 1.78, zMin + 0.6], [sx * wIn * 0.16, yFloor + 1.78, zMax - 1.2]], 0.016, 6, cols.amber);
    }
    return;
  }
  // Standard car/SUV/pickup cabin interior
  const dashZ = zMax - 0.24;
  addBoxSafe(pTrim, 0, yFloor + 0.46, dashZ, wIn * 0.96, 0.26, 0.34, cols.darkMetal);
  addBoxSafe(pTrim, 0, yFloor + 0.20, lerp(zMin, zMax, 0.52), Math.min(0.24, wIn * 0.18), 0.22, (zMax - zMin) * 0.56, shadeColor(cols.darkMetal, 0.85));
  // Steering wheel on left (+X)
  const swX = wIn * 0.26, swY = yFloor + 0.55, swZ = dashZ - 0.24;
  addTubeSafe(pMetal, [[swX, yFloor + 0.46, dashZ - 0.05], [swX, swY, swZ]], 0.022, 6, cols.darkMetal);
  const swPts = [];
  for (let k = 0; k <= 12; k++) {
    const a = (TAU * k) / 12;
    swPts.push([swX + 0.15 * Math.cos(a), swY + 0.14 * Math.sin(a), swZ - 0.05 * Math.sin(a)]);
  }
  addTubeSafe(pMetal, swPts, 0.014, 5, cols.darkMetal, { cap: false });
  // Front bucket seats
  const fz = lerp(zMin, zMax, 0.55);
  for (const sx of [-1, 1]) {
    const bx = sx * wIn * 0.27;
    addBoxSafe(pInt, bx, yFloor + 0.20, fz, wIn * 0.34, 0.11, 0.44, seatCol);
    addBoxTiltX(pInt, bx, yFloor + 0.46, fz - 0.19, wIn * 0.32, 0.46, 0.10, -0.22, seatCol);
    addBoxSafe(pInt, bx, yFloor + 0.74, fz - 0.24, wIn * 0.16, 0.14, 0.09, headCol);
  }
  if (seatRows >= 2) {
    const rz = zMin + 0.36;
    addBoxSafe(pInt, 0, yFloor + 0.21, rz, wIn * 0.86, 0.12, 0.42, seatCol);
    addBoxTiltX(pInt, 0, yFloor + 0.46, rz - 0.18, wIn * 0.86, 0.46, 0.10, -0.18, seatCol);
    for (const hx of [-wIn * 0.28, 0, wIn * 0.28]) {
      addBoxSafe(pInt, hx, yFloor + 0.73, rz - 0.23, 0.18, 0.12, 0.08, headCol);
    }
  }
}

function initSceneAndPalette(entry) {
  const seed = hashStr(entry.id + ":" + entry.title);
  const varId = seed % 5;
  const pal = (entry.paletteHexes ?? []).map((h, i) => safeHex(h, i === 0 ? "#D8914E" : i === 1 ? "#2A2826" : i === 2 ? "#EFE8DC" : "#5A554E"));
  const p0 = hexToLinear(pal[0] ?? "#D8914E");
  const p1 = hexToLinear(pal[1] ?? "#2A2826");
  const p2 = hexToLinear(pal[2] ?? "#EFE8DC");
  const p3 = hexToLinear(pal[3] ?? "#5A554E");
  const tint = 0.94 + ((seed % 11) * 0.012);
  const cols = {
    primary: shadeColor(p0, tint),
    secondary: p1,
    trim: p2,
    detail: p3,
    tire: hexToLinear("#181615"),
    darkMetal: hexToLinear("#262422"),
    alloy: hexToLinear("#D8D2C8"),
    bronze: hexToLinear("#B6854A"),
    ivory: hexToLinear("#F2ECE2"),
    interior: shadeColor(hexToLinear("#3B332E"), 0.88 + (varId % 3) * 0.08),
    wood: hexToLinear("#9C6839"),
    amber: hexToLinear("#FFB74D"),
    orange: hexToLinear("#FF6B00"),
    halogen: hexToLinear("#FFF2CE"),
    ruby: hexToLinear("#D82218"),
    emerald: hexToLinear("#2D6A4F"),
    accent: hexToLinear(safeHex(entry.uiAccentHex, "#FF6B00")),
  };
  const isSport = SUBTYPE === "sedan_tuned" || SUBTYPE === "sedan_sport" || SUBTYPE === "vocho_baja";
  const isComm = ARCHETYPE === "bus_tanker" || SUBTYPE === "redilas" || SUBTYPE === "garrafones" || SUBTYPE === "van";
  const scene = new GltfSceneBuilder(entry.id + "_GDL_Vehicle");
  const mats = {
    paint: scene.addMaterial("Pintura_Carroceria_GDL", {
      baseColorFactor: [1, 1, 1, 1],
      metallicFactor: isSport ? 0.72 : isComm ? 0.36 : 0.56,
      roughnessFactor: isSport ? 0.18 : isComm ? 0.36 : 0.25,
      doubleSided: true,
    }),
    trim: scene.addMaterial("Chasis_Neumaticos_Molduras", {
      baseColorFactor: [1, 1, 1, 1],
      metallicFactor: 0.08,
      roughnessFactor: 0.78,
      doubleSided: true,
    }),
    metal: scene.addMaterial("Aleacion_Cromo_Y_Escape", {
      baseColorFactor: [1, 1, 1, 1],
      metallicFactor: 0.90,
      roughnessFactor: 0.18,
      doubleSided: true,
    }),
    interior: scene.addMaterial("Cabina_Asientos_Y_Tablero", {
      baseColorFactor: [1, 1, 1, 1],
      metallicFactor: 0.04,
      roughnessFactor: 0.74,
      doubleSided: true,
    }),
    glass: scene.addMaterial("Cristal_Templado_Ambar_Suave", {
      baseColorFactor: [0.30, 0.26, 0.22, 0.44],
      metallicFactor: 0.14,
      roughnessFactor: 0.07,
      alphaMode: "BLEND",
      doubleSided: true,
    }),
    emissive: scene.addMaterial("Faros_Calaveras_Y_Senalizacion", {
      baseColorFactor: [1.0, 0.92, 0.74, 1.0],
      metallicFactor: 0.0,
      roughnessFactor: 0.14,
      emissiveFactor: [0.95, 0.56, 0.15],
      doubleSided: true,
    }),
  };
  return { scene, mats, cols, seed, varId };
}

function finalizeAndWrite(entry, scene, nodeMap) {
  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) throw new Error("Missing required part node: " + partName);
    return idx;
  });
  const rootName = entry.id + "_Root";
  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
  });
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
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
    uiAccentHex: safeHex(entry.uiAccentHex, "#FF6B00"),
    parts: [rootName, ...entry.requiredParts],
    stats,
  };
  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built " + entry.glbFile + ": " + JSON.stringify(stats));
}

function buildVehicle() {
  const entry = loadQueueEntry(SHARD_ID);
  const { widthX: W, heightY: H, depthZ: D } = entry.dimensionsM;
  const { scene, mats, cols, varId } = initSceneAndPalette(entry);
  const nodeMap = new Map();
  const isCombi = SUBTYPE === "combi";
  const isVan = SUBTYPE === "van";
  const isPolice = SUBTYPE === "suv_police";

  const hw = W * 0.5, hd = D * 0.5;
  const R_TIRE = isCombi ? 0.315 : isVan ? 0.345 : 0.365;
  const W_TIRE = isCombi ? 0.195 : 0.235;
  const Z_F = D * (isCombi ? 0.285 : isVan ? 0.335 : 0.305);
  const Z_R = -D * (isCombi ? 0.285 : isVan ? 0.325 : 0.305);
  const X_TRK = hw - W_TIRE * 0.52;
  const spokes = isCombi ? 6 : [5, 6, 7, 8, 10][varId];

  buildWheel4(scene, nodeMap, "wheel_fl", X_TRK, Z_F, true, R_TIRE, W_TIRE, mats, cols, spokes, { rimRatio: 0.60, whitewall: isCombi, rimCol: isPolice ? cols.darkMetal : cols.alloy });
  buildWheel4(scene, nodeMap, "wheel_fr", -X_TRK, Z_F, false, R_TIRE, W_TIRE, mats, cols, spokes, { rimRatio: 0.60, whitewall: isCombi, rimCol: isPolice ? cols.darkMetal : cols.alloy });
  buildWheel4(scene, nodeMap, "wheel_rl", X_TRK, Z_R, true, R_TIRE, W_TIRE, mats, cols, spokes, { rimRatio: 0.60, whitewall: isCombi, rimCol: isPolice ? cols.darkMetal : cols.alloy });
  buildWheel4(scene, nodeMap, "wheel_rr", -X_TRK, Z_R, false, R_TIRE, W_TIRE, mats, cols, spokes, { rimRatio: 0.60, whitewall: isCombi, rimCol: isPolice ? cols.darkMetal : cols.alloy });

  const grpC = scene.createMeshGroup("vehicle_chassis");
  const pPaint = createPrimPool(grpC, mats.paint, "suv_body");
  const pTrim = createPrimPool(grpC, mats.trim, "suv_trim");
  const pMetal = createPrimPool(grpC, mats.metal, "suv_metal");
  const pInt = createPrimPool(grpC, mats.interior, "suv_interior");

  const yBelt = H * (isCombi ? 0.56 : isVan ? 0.52 : 0.60);
  const ySill = isCombi ? 0.24 : 0.23;
  const roofKnots = isCombi ? [
    [-hd, 0.34], [-hd * 0.96, H * 0.94], [-hd * 0.85, H * 0.98], [hd * 0.82, H * 0.98],
    [hd * 0.92, H * 0.90], [hd * 0.98, yBelt], [hd, 0.30],
  ] : isVan ? [
    [-hd, 0.34], [-hd * 0.97, H * 0.96], [-hd * 0.88, H], [hd * 0.42, H * 0.98],
    [hd * 0.64, yBelt + 0.08], [hd * 0.94, yBelt - 0.14], [hd, 0.30],
  ] : [
    [-hd, 0.36], [-hd * 0.95, H * 0.94], [-hd * 0.80, H * 0.96], [hd * 0.05, H * 0.98],
    [hd * 0.32, yBelt + 0.06], [hd * 0.86, yBelt - 0.04], [hd * 0.97, 0.48], [hd, 0.28],
  ];
  const evalWell = (z, base) => {
    for (const az of [Z_F, Z_R]) {
      const dz = z - az;
      const rw = R_TIRE + 0.065;
      if (Math.abs(dz) < rw) return Math.max(base, R_TIRE + Math.sqrt(Math.max(0, rw * rw - dz * dz)) * 0.92);
    }
    return base;
  };
  const evalBody = (z, sSigned) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);
    const yR = evalSpline1D(roofKnots, z);
    const yS = evalWell(z, ySill);
    const yB = isCombi ? Math.min(yBelt, Math.max(yS + 0.02, yR - 0.02)) : Math.min(yBelt, Math.max(yS + 0.02, yR - 0.02));
    const wB = hw * 0.97 * (1 - 0.08 * Math.pow(Math.abs(z) / hd, 4));
    const wR = isCombi || isVan ? wB * 0.92 : wB * 0.80;
    if (s <= 0.36) {
      const t = s / 0.36;
      return [sign * wR * t, yR + 0.025 * (1 - t * t), z];
    }
    if (s <= 0.60) {
      const t = (s - 0.36) / 0.24;
      return [sign * lerp(wR, wB, t), lerp(yR, yB, t), z];
    }
    const t = (s - 0.60) / 0.40;
    return [sign * (wB - (t > 0.8 ? 0.04 : 0)), lerp(yB, yS, t), z];
  };
  const winFront0 = isCombi ? hd * 0.84 : isVan ? hd * 0.42 : hd * 0.06;
  const winFront1 = isCombi ? hd * 0.97 : isVan ? hd * 0.64 : hd * 0.32;
  const isWin = (uMid, vMid) => {
    const z = lerp(-hd, hd, uMid);
    const s = Math.abs(vMid * 2 - 1);
    if (z > winFront0 && z < winFront1 && s < 0.34) return true;
    if (z > -hd * 0.97 && z < -hd * 0.82 && s < 0.30 && !isVan) return true;
    if (!isVan && z > -hd * 0.78 && z < (isCombi ? hd * 0.78 : hd * 0.22) && s > 0.40 && s < 0.58) return true;
    if (isVan && z > hd * 0.14 && z < hd * 0.46 && s > 0.40 && s < 0.58) return true;
    return false;
  };
  addParametricPatch(pPaint, 64, 34, (u, v) => evalBody(lerp(-hd, hd, u), -1 + 2 * v), (_u, v, p) => {
    if (isCombi) return p[1] > yBelt ? cols.primary : cols.secondary;
    if (isPolice && p[2] > -hd * 0.35 && p[2] < hd * 0.30) return cols.secondary;
    if (isVan && Math.abs(v - 0.5) > 0.32 && p[1] > 0.72 && p[1] < 0.92) return cols.orange;
    return cols.primary;
  }, { skipCell: isWin, uvScaleU: 4.5, uvScaleV: 2.8 });

  // Underbody & wheel liners & running boards
  addParametricPatch(pTrim, 18, 10, (u, v) => [lerp(-hw * 0.86, hw * 0.86, v), ySill - 0.015, lerp(-hd * 0.94, hd * 0.94, u)], cols.darkMetal);
  for (const sx of [-1, 1]) {
    for (const az of [Z_F, Z_R]) {
      addParametricPatch(pTrim, 14, 6, (u, v) => {
        const a = u * Math.PI;
        return [sx * lerp(hw * 0.54, hw * 0.94, v), R_TIRE + Math.sin(a) * (R_TIRE + 0.06), az + Math.cos(a) * (R_TIRE + 0.065)];
      }, cols.darkMetal, { flip: sx < 0 });
    }
    if (!isCombi) {
      addBoxSafe(pTrim, sx * hw * 0.95, ySill + 0.02, 0, 0.14, 0.055, D * 0.44, cols.darkMetal);
    }
    // Roof rails & mirrors
    addTubeSafe(pMetal, [[sx * hw * 0.68, H * 0.96, -hd * 0.70], [sx * hw * 0.68, H * 0.96, hd * (isCombi ? 0.60 : 0.08)]], 0.018, 6, isCombi ? cols.alloy : cols.darkMetal);
    addTubeSafe(pTrim, [[sx * hw * 0.90, yBelt + 0.08, hd * (isCombi ? 0.78 : 0.24)], [sx * hw * 1.01, yBelt + 0.10, hd * (isCombi ? 0.76 : 0.22)]], 0.018, 6, cols.darkMetal);
    addBoxSafe(pTrim, sx * hw * 1.01, yBelt + 0.12, hd * (isCombi ? 0.76 : 0.22), 0.08, 0.14, 0.10, cols.darkMetal);
  }
  // Roof luggage/utility rack bars for Combi & Van
  if (isCombi || isVan) {
    for (let z = -hd * 0.64; z <= hd * (isCombi ? 0.48 : 0.04); z += 0.46) {
      addBoxSafe(pInt, 0, H * 0.985, z, hw * 1.32, 0.028, 0.08, isCombi ? cols.wood : cols.darkMetal);
    }
  }
  if (isCombi) {
    // Classic VW Combi V-trim & spare wheel nose mount
    addTubeSafe(pMetal, [[-hw * 0.78, yBelt, hd * 0.985], [0, yBelt - 0.18, hd * 1.00], [hw * 0.78, yBelt, hd * 0.985]], 0.020, 6, cols.alloy);
    addLatheZ(pTrim, 0, 0.68, hd * 0.97, [[0, 0.06], [0, 0.29], [0.10, 0.29], [0.10, 0.06]], 24, cols.tire);
    addLatheZ(pMetal, 0, 0.68, hd * 1.00, [[0.06, 0.0], [0.06, 0.16], [0.10, 0.14], [0.10, 0.0]], 20, cols.ivory);
  }
  // Bumpers, grille & pushbar
  addBoxSafe(pTrim, 0, 0.34, hd * 0.99, W * 0.92, 0.22, 0.10, isCombi ? cols.ivory : cols.darkMetal);
  addBoxSafe(pTrim, 0, 0.34, -hd * 0.99, W * 0.92, 0.22, 0.10, isCombi ? cols.ivory : cols.darkMetal);
  if (!isCombi) {
    addBoxSafe(pTrim, 0, yBelt - 0.22, hd * 0.985, W * 0.58, 0.22, 0.06, cols.darkMetal);
    for (let g = 0; g < 3; g++) {
      addBoxSafe(pMetal, 0, yBelt - 0.28 + g * 0.06, hd * 1.005, W * 0.54, 0.015, 0.02, cols.alloy);
    }
  }
  if (isPolice) {
    for (const sx of [-1, 1]) {
      addBoxSafe(pMetal, sx * hw * 0.34, 0.56, hd * 1.04, 0.07, 0.52, 0.09, cols.darkMetal);
    }
    addTubeSafe(pMetal, [[-hw * 0.40, 0.68, hd * 1.06], [hw * 0.40, 0.68, hd * 1.06]], 0.028, 8, cols.darkMetal);
    addTubeSafe(pMetal, [[-hw * 0.40, 0.42, hd * 1.06], [hw * 0.40, 0.42, hd * 1.06]], 0.028, 8, cols.darkMetal);
  }
  addTubeSafe(pMetal, [[-hw * 0.54, ySill + 0.06, -hd * 0.88], [-hw * 0.54, ySill + 0.06, -hd * 1.02]], 0.036, 10, cols.alloy);
  addDetailedInterior(pInt, pMetal, pTrim, -hd * 0.72, hd * (isCombi ? 0.80 : 0.38), ySill + 0.14, hw * 1.56, 2, false, cols);
  nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grpC.index }));

  // cabin_glass
  const grpG = scene.createMeshGroup("cabin_glass");
  const pGlass = createPrimPool(grpG, mats.glass, "suv_glass");
  addParametricPatch(pGlass, 18, 10, (u, v) => evalBody(lerp(winFront0, winFront1, u), lerp(-0.34, 0.34, v)), cols.halogen);
  if (!isVan) {
    addParametricPatch(pGlass, 16, 10, (u, v) => evalBody(lerp(-hd * 0.97, -hd * 0.82, u), lerp(-0.30, 0.30, v)), cols.halogen);
    for (const sx of [-1, 1]) {
      addParametricPatch(pGlass, 28, 8, (u, v) => evalBody(lerp(-hd * 0.78, isCombi ? hd * 0.78 : hd * 0.22, u), sx * lerp(0.40, 0.58, v)), cols.halogen);
    }
  } else {
    for (const sx of [-1, 1]) {
      addParametricPatch(pGlass, 14, 8, (u, v) => evalBody(lerp(hd * 0.14, hd * 0.46, u), sx * lerp(0.40, 0.58, v)), cols.halogen);
    }
  }
  nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grpG.index }));

  // lights_and_trim
  const grpL = scene.createMeshGroup("lights_and_trim");
  const pLgM = createPrimPool(grpL, mats.metal, "suv_lamp_trim");
  const pLgE = createPrimPool(grpL, mats.emissive, "suv_lamps");
  for (const sx of [-1, 1]) {
    if (isCombi) {
      pLgM.get(200).addCylinder(sx * hw * 0.64, 0.66, hd * 0.97, 0.105, 0.105, 0.05, 16, cols.alloy);
      pLgE.get(200).addSphere(sx * hw * 0.64, 0.66, hd * 1.00, 0.090, 0.090, 0.032, 8, 12, cols.halogen, { aoStrength: 0.01 });
      addBoxSafe(pLgE, sx * hw * 0.72, 0.52, -hd * 0.99, 0.14, 0.22, 0.04, cols.ruby, { aoStrength: 0.01 });
    } else {
      addBoxSafe(pLgE, sx * hw * 0.68, yBelt - 0.18, hd * 0.97, 0.28, 0.11, 0.06, cols.halogen, { aoStrength: 0.01 });
      addBoxSafe(pLgE, sx * hw * 0.85, yBelt - 0.18, hd * 0.94, 0.08, 0.10, 0.06, cols.amber, { aoStrength: 0.01 });
      addBoxSafe(pLgE, sx * hw * 0.76, yBelt - 0.08, -hd * 0.975, 0.22, 0.28, 0.05, cols.ruby, { aoStrength: 0.01 });
    }
  }
  if (isPolice) {
    addZeroBlueLightbar(pLgM, pLgE, H * 0.99, hd * 0.02, W * 0.68, cols);
  } else if (isVan) {
    addBoxSafe(pLgE, 0, H + 0.01, hd * 0.42, 0.42, 0.065, 0.14, cols.amber, { aoStrength: 0.01 });
  }
  addBoxSafe(pLgM, 0, 0.34, hd * 1.01, 0.30, 0.14, 0.02, cols.ivory);
  addBoxSafe(pLgM, 0, 0.34, -hd * 1.01, 0.30, 0.14, 0.02, cols.ivory);
  nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grpL.index }));

  finalizeAndWrite(entry, scene, nodeMap);
}

buildVehicle();
