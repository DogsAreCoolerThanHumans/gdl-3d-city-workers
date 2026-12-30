#!/usr/bin/env node
/**
 * Wave-11 Guadalajara Vehicle Shard Builder: V104
 * Carrito Motorizado de Tamales y Atole — Edicion Real Vallarta
 * Pure Node ESM using ../../scripts/gltf_builder.mjs (MIT License)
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

const SHARD_ID = "V104";
const BUILDER_NAME = "build_V104.mjs";
const AUTHOR_ALIAS = "agyr";
const ARCH_SUB = "tamales";
const EDITION = "real_vallarta";
const SEED = 2316737684;
const PAL_HEX = ["#EFE8DC","#FF6B00","#B5623D","#3A3530"];
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) throw new Error("Shard " + id + " not found in WORK_QUEUE.json");
  return entry;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return !Number.isFinite(l) || l < 1e-9 ? [0, 1, 0] : [x / l, y / l, z / l];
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

function triArea2(p0, p1, p2) {
  const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
  const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  return Math.hypot(cx, cy, cz);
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

function addSafeTri(mb, pts, i0, i1, i2) {
  if (triArea2(pts[i0], pts[i1], pts[i2]) > 1e-7) mb.addTriangle(i0, i1, i2);
}

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;

  const gridPts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(needed);
  const vPos = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const k = iv * (nu + 1) + iu;
      const p = gridPts[k];
      const pu0 = gridPts[iv * (nu + 1) + iuPrev];
      const pu1 = gridPts[iv * (nu + 1) + iuNext];
      const pv0 = gridPts[ivPrev * (nu + 1) + iu];
      const pv1 = gridPts[ivNext * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.85));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.06));
      const vid = mb.addVertex(p[0], p[1], p[2], nx, ny, nz, u * uvScaleU, v * uvScaleV, shaded);
      vIds[k] = vid;
      vPos[k] = p;
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
      const ka = iv * stride + iu;
      const kb = ka + 1;
      const kc = (iv + 1) * stride + iu + 1;
      const kd = (iv + 1) * stride + iu;
      const a = vIds[ka], b = vIds[kb], c = vIds[kc], d = vIds[kd];
      const pa = vPos[ka], pb = vPos[kb], pc = vPos[kc], pd = vPos[kd];
      if (!flip) {
        if (triArea2(pa, pb, pc) > 1e-7) mb.addTriangle(a, b, c);
        if (triArea2(pa, pc, pd) > 1e-7) mb.addTriangle(a, c, d);
      } else {
        if (triArea2(pa, pd, pc) > 1e-7) mb.addTriangle(a, d, c);
        if (triArea2(pa, pc, pb) > 1e-7) mb.addTriangle(a, c, b);
      }
    }
  }
}

function addLatheX(pool, cx, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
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
    if (segLen < 1e-5) continue;

    let nxBase = -dr / segLen;
    let nrBase = dx / segLen;
    if (flip) { nxBase = -nxBase; nrBase = -nrBase; }
    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5) : rgbaOrFn;

    const start0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = lerp(aStart, aEnd, i / nSeg);
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r0 * sa, z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / Math.max(0.25, cy * 1.8), 0.22, 1.0), 0.34, 1.04);
      mb.addVertex(cx + xo0, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, s / profile.length, shadeColor(baseCol, f));
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = lerp(aStart, aEnd, i / nSeg);
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r1 * sa, z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / Math.max(0.25, cy * 1.8), 0.22, 1.0), 0.34, 1.04);
      mb.addVertex(cx + xo1, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, (s + 1) / profile.length, shadeColor(baseCol, f));
    }

    const deg0 = Math.abs(r0) < 1e-5;
    const deg1 = Math.abs(r1) < 1e-5;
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

function addCylX(pool, cx, cy, cz, r, w, segs, rgba, opts = {}) {
  const hw = w * 0.5;
  const prof = [
    [-hw, 0],
    [-hw, r],
    [hw, r],
    [hw, 0],
  ];
  addLatheX(pool, cx, cy, cz, prof, segs, rgba, opts);
}

function addTubeSafe(mb, pts, radius, segs, rgba, opts = {}) {
  const clean = [];
  for (const p of pts) {
    if (clean.length === 0) { clean.push(p); continue; }
    const prev = clean[clean.length - 1];
    if (Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]) >= 0.004) clean.push(p);
  }
  if (clean.length >= 2) mb.addTube(clean, Math.max(0.003, radius), segs, rgba, opts);
}

function addDiscZ(pool, cx, cy, cz, rx, ry, depth, segs, rgba) {
  const mb = pool.get(segs * 6 + 16);
  const hz = depth * 0.5;
  const cF = mb.addVertex(cx, cy, cz + hz, 0, 0, 1, 0.5, 0.5, rgba);
  const cB = mb.addVertex(cx, cy, cz - hz, 0, 0, -1, 0.5, 0.5, shadeColor(rgba, 0.85));
  const rf = [], rb = [], rs0 = [], rs1 = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a), sa = Math.sin(a);
    const px = cx + rx * ca, py = cy + ry * sa;
    rf.push(mb.addVertex(px, py, cz + hz, 0, 0, 1, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, rgba));
    rb.push(mb.addVertex(px, py, cz - hz, 0, 0, -1, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, 0.82)));
    const [nx, ny] = norm3(ca / rx, sa / ry, 0);
    rs0.push(mb.addVertex(px, py, cz - hz, nx, ny, 0, i / segs, 0, shadeColor(rgba, 0.90)));
    rs1.push(mb.addVertex(px, py, cz + hz, nx, ny, 0, i / segs, 1, rgba));
  }
  for (let i = 0; i < segs; i++) {
    mb.addTriangle(cF, rf[i], rf[i + 1]);
    mb.addTriangle(cB, rb[i + 1], rb[i]);
    mb.addQuad(rs0[i], rs1[i], rs1[i + 1], rs0[i + 1]);
  }
}

function addFullWheel(grp, matTire, matMetal, matAccent, nodeName, wx, wz, rTire, wTire, isLeft, opts = {}) {
  const poolTire = createPrimPool(grp, matTire, nodeName + "_tire");
  const poolMet = createPrimPool(grp, matMetal, nodeName + "_rim");
  const poolAcc = createPrimPool(grp, matAccent, nodeName + "_brake");
  const dir = isLeft ? 1 : -1;
  const hw = wTire * 0.5;
  const rRim = rTire * (opts.rimRatio ?? 0.62);
  const segs = opts.segs ?? 32;
  const isDual = Boolean(opts.dual);
  const whitewall = Boolean(opts.whitewall);
  const knobby = Boolean(opts.knobby);
  const spokes = opts.spokes ?? 6;
  const colTire = opts.colTire;
  const colSidewall = opts.colSidewall ?? colTire;
  const colRim = opts.colRim;
  const colBrake = opts.colBrake;
  const colCaliper = opts.colCaliper ?? colBrake;

  const buildSingleTire = (cxOff, width) => {
    const h = width * 0.5;
    const raw = [
      [-h * 0.84, rRim * 0.99],
      [-h * 0.98, lerp(rRim, rTire, 0.36)],
      [-h * 0.99, lerp(rRim, rTire, 0.72)],
      [-h * 0.84, rTire * 0.985],
      [-h * 0.50, rTire],
      [-h * 0.24, rTire],
      [-h * 0.18, rTire * 0.982],
      [-h * 0.10, rTire],
      [h * 0.10, rTire],
      [h * 0.18, rTire * 0.982],
      [h * 0.24, rTire],
      [h * 0.50, rTire],
      [h * 0.84, rTire * 0.985],
      [h * 1.00, lerp(rRim, rTire, 0.72)],
      [h * 1.00, lerp(rRim, rTire, 0.42)],
      [h * 0.97, lerp(rRim, rTire, 0.24)],
      [h * 0.84, rRim * 0.99],
    ];
    const prof = dir > 0 ? raw : raw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolTire, wx + cxOff, rTire, wz, prof, segs, (_s, rAvg, xAvg) => {
      if (whitewall && dir * xAvg > h * 0.92 && rAvg >= lerp(rRim, rTire, 0.22) && rAvg <= lerp(rRim, rTire, 0.52)) {
        return colSidewall;
      }
      return colTire;
    });
    if (knobby) {
      const mbT = poolTire.get(2400);
      const nLugs = 18;
      for (let k = 0; k < nLugs; k++) {
        const a = (TAU * k) / nLugs;
        const ly = rTire + (rTire - rTire * 0.985) * Math.sin(a) * 0.0;
        const cyL = rTire + (rTire - 0.008) * Math.sin(a);
        const czL = wz + (rTire - 0.008) * Math.cos(a);
        const off = ((k % 2) === 0 ? 1 : -1) * h * 0.36;
        mbT.addBox(wx + cxOff + off, cyL, czL, h * 0.55, 0.022, 0.032, shadeColor(colTire, 0.88), { groundY: 0.0 });
        void ly;
      }
    }
  };

  if (isDual) {
    const gap = wTire * 0.54;
    buildSingleTire(dir * gap * 0.5, wTire * 0.44);
    buildSingleTire(-dir * gap * 0.5, wTire * 0.44);
  } else {
    buildSingleTire(0, wTire);
  }

  const rRaw = [
    [-hw * 0.78, rRim * 0.90],
    [-hw * 0.78, rRim * 1.005],
    [hw * 0.78, rRim * 1.005],
    [hw * 0.86, rRim * 1.02],
    [hw * 0.86, rRim * 0.88],
    [hw * 0.38, rRim * 0.84],
    [hw * 0.28, rRim * 0.30],
    [hw * 0.66, rRim * 0.24],
    [hw * 0.74, rRim * 0.09],
    [hw * 0.74, 0],
  ];
  const rProf = dir > 0 ? rRaw : rRaw.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(poolMet, wx, rTire, wz, rProf, Math.min(32, segs), colRim);

  const mbM = poolMet.get(3200);
  const spokeR = Math.max(0.011, rRim * 0.085);
  for (let i = 0; i < spokes; i++) {
    const a = (TAU * i) / spokes;
    const x0 = wx + dir * hw * 0.52;
    const x1 = wx + dir * hw * 0.72;
    addTubeSafe(mbM, [
      [x0, rTire + rRim * 0.24 * Math.sin(a), wz + rRim * 0.24 * Math.cos(a)],
      [x1, rTire + rRim * 0.88 * Math.sin(a), wz + rRim * 0.88 * Math.cos(a)],
    ], spokeR, 6, colRim, { groundY: 0.04 });
    // Lug nut
    const aL = a + Math.PI / spokes;
    mbM.addBox(wx + dir * hw * 0.68, rTire + rRim * 0.16 * Math.sin(aL), wz + rRim * 0.16 * Math.cos(aL), 0.022, 0.018, 0.018, shadeColor(colRim, 1.06), { groundY: 0.05 });
  }

  // Brake rotor + caliper
  const discProf = [[-0.018, rRim * 0.24], [-0.018, rRim * 0.72], [0.018, rRim * 0.72], [0.018, rRim * 0.24], [-0.018, rRim * 0.24]];
  addLatheX(poolAcc, wx - dir * hw * 0.15, rTire, wz, discProf, 24, colBrake);
  const mbA = poolAcc.get(200);
  mbA.addBox(wx - dir * hw * 0.12, rTire + rRim * 0.18, wz - rRim * 0.58, 0.058, rRim * 0.42, rRim * 0.26, colCaliper, { groundY: 0.08 });
}

function addHalfWheel(grp, matTire, matMetal, matAccent, nodeName, wx, wz, rTire, wTire, isLeft, opts = {}) {
  const poolTire = createPrimPool(grp, matTire, nodeName + "_half_tire");
  const poolMet = createPrimPool(grp, matMetal, nodeName + "_half_rim");
  const poolAcc = createPrimPool(grp, matAccent, nodeName + "_hardware");
  const dir = isLeft ? 1 : -1;
  const hw = wTire * 0.5;
  const rRim = rTire * (opts.rimRatio ?? 0.68);
  const segs = opts.segs ?? 32;
  const spokes = opts.spokes ?? 8;
  const colTire = opts.colTire;
  const colRim = opts.colRim;
  const colFork = opts.colFork;
  const colBrake = opts.colBrake;

  const raw = [
    [0.0, rTire],
    [hw * 0.36, rTire],
    [hw * 0.78, rTire * 0.985],
    [hw * 1.0, lerp(rRim, rTire, 0.68)],
    [hw * 1.0, lerp(rRim, rTire, 0.32)],
    [hw * 0.80, rRim * 0.98],
    [0.0, rRim * 0.98],
  ];
  const prof = dir > 0 ? raw : raw.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(poolTire, wx, rTire, wz, prof, segs, colTire);

  const rimRaw = [
    [0.0, rRim * 0.86],
    [hw * 0.68, rRim * 0.86],
    [hw * 0.82, rRim * 1.0],
    [hw * 0.82, rRim * 0.84],
    [hw * 0.36, rRim * 0.80],
    [hw * 0.28, rRim * 0.20],
    [hw * 0.55, rRim * 0.14],
    [hw * 0.55, 0],
  ];
  const rimProf = dir > 0 ? rimRaw : rimRaw.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(poolMet, wx, rTire, wz, rimProf, Math.min(28, segs), colRim);

  const mbM = poolMet.get(3400);
  const spokeR = opts.bicycle ? 0.0038 : 0.0075;
  for (let i = 0; i < spokes; i++) {
    const a = (TAU * i) / spokes;
    const aRim = opts.bicycle ? a + (isLeft ? 0.26 : -0.26) : a;
    addTubeSafe(mbM, [
      [wx + dir * hw * 0.34, rTire + rRim * 0.18 * Math.sin(a), wz + rRim * 0.18 * Math.cos(a)],
      [wx + dir * hw * 0.58, rTire + rRim * 0.86 * Math.sin(aRim), wz + rRim * 0.86 * Math.cos(aRim)],
    ], spokeR, 6, colRim, { groundY: 0.02 });
  }

  // Brake disc or sprocket + fork leg / swingarm half!
  if (opts.hasRotor) {
    const dOff = dir * (hw + 0.014);
    const dProf = [[dOff - 0.006, rRim * 0.28], [dOff - 0.006, rRim * 0.64], [dOff + 0.006, rRim * 0.64], [dOff + 0.006, rRim * 0.28], [dOff - 0.006, rRim * 0.28]];
    addLatheX(poolAcc, wx, rTire, wz, dProf, 20, colBrake);
  }
  const mbA = poolAcc.get(1600);
  const xLeg = wx + dir * (hw + (opts.bicycle ? 0.024 : 0.042));
  if (opts.isFront) {
    const topP = opts.forkTop ?? [xLeg, rTire * 2.25, wz - 0.14];
    addTubeSafe(mbA, [[xLeg, rTire, wz], [xLeg, rTire + (topP[1] - rTire) * 0.55, lerp(wz, topP[2], 0.55)], topP], opts.bicycle ? 0.013 : 0.022, 8, colFork, { groundY: 0.05 });
    // Lower slider sleeve
    addTubeSafe(mbA, [[xLeg, rTire, wz], [xLeg, rTire + (topP[1] - rTire) * 0.42, lerp(wz, topP[2], 0.42)]], opts.bicycle ? 0.016 : 0.028, 8, shadeColor(colFork, 0.82), { groundY: 0.05 });
    if (opts.hasRotor) {
      mbA.addBox(xLeg - dir * 0.016, rTire + rRim * 0.26, wz - rRim * 0.48, 0.036, 0.08, 0.06, shadeColor(colBrake, 0.72), { groundY: 0.1 });
    }
  } else {
    const piv = opts.swingPivot ?? [xLeg, rTire * 1.15, wz + 0.40];
    addTubeSafe(mbA, [[xLeg, rTire, wz], [xLeg, (rTire + piv[1]) * 0.5, (wz + piv[2]) * 0.5], piv], opts.bicycle ? 0.011 : 0.021, 8, colFork, { groundY: 0.08 });
    if (!opts.bicycle) {
      // Rear shock coil strut
      const shTop = [xLeg + dir * 0.01, rTire * 1.95, wz + 0.12];
      addTubeSafe(mbA, [[xLeg + dir * 0.006, rTire + 0.03, wz + 0.04], shTop], 0.018, 8, colBrake, { groundY: 0.12 });
    }
  }
  // Axle stub
  addCylX(poolMet, wx + dir * (hw + 0.018), rTire, wz, opts.bicycle ? 0.012 : 0.018, 0.05, 10, colRim);
}

function finalizeScene(scene, entry, nodeMap, outGlb, outManifest) {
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
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    stats,
  };
  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built " + entry.glbFile + ": " + stats.triangles + " tris, " + stats.kb + " KB, minY=" + stats.bboxMin[1]);
}

function buildVehicle() {
  const entry = loadQueueEntry(SHARD_ID);
  const W = entry.dimensionsM.widthX;
  const H = entry.dimensionsM.heightY;
  const D = entry.dimensionsM.depthZ;
  const hw = W * 0.5;
  const hd = D * 0.5;
  const isTamales = ARCH_SUB === "tamales";
  const isNocturna = EDITION === "nocturna";
  const isPatria = EDITION === "patria";

  const scene = new GltfSceneBuilder(SHARD_ID + "_TrikeCart");
  const matBody = scene.addMaterial("Carroceria_Carrito_Tapatio", { metallicFactor: 0.45, roughnessFactor: 0.34, doubleSided: true });
  const matMetal = scene.addMaterial("Acero_Inox_Vaporeras_Cromo", { metallicFactor: 0.90, roughnessFactor: 0.20, doubleSided: true });
  const matRubber = scene.addMaterial("Llantas_Y_Asiento_Moto", { metallicFactor: 0.06, roughnessFactor: 0.78, doubleSided: true });
  const matGlass = scene.addMaterial("Vitrina_SneezeGuard_Ambar", { baseColorFactor: [0.46, 0.38, 0.28, 0.38], metallicFactor: 0.10, roughnessFactor: 0.07, alphaMode: "BLEND", doubleSided: true });
  const matLights = scene.addMaterial("Luces_Toldo_Y_Faros", { baseColorFactor: [1.0, 0.90, 0.65, 1.0], metallicFactor: 0.0, roughnessFactor: 0.12, emissiveFactor: isNocturna ? [1.0, 0.66, 0.22] : [0.92, 0.54, 0.16], doubleSided: true });

  const colMain = hexToLinear(PAL_HEX[0]);
  const colAccent = hexToLinear(PAL_HEX[1]);
  const colAlt = hexToLinear(PAL_HEX[2]);
  const colDark = hexToLinear(PAL_HEX[3]);
  const colSteel = hexToLinear("#DCD6CC");
  const colTire = hexToLinear("#1B1918");
  const colWarm = hexToLinear("#FFF0C8");
  const colAmber = hexToLinear("#FFB74D");
  const colRuby = hexToLinear("#C92418");
  const colGreen = hexToLinear("#2D6A4F");

  const rTire = isTamales ? 0.25 : 0.27;
  const wTire = isTamales ? 0.115 : 0.064;
  const zFront = hd - rTire - 0.10;
  const zRear = -hd + rTire + 0.10;
  const trackX = hw - wTire * 0.5 - 0.04;

  const nodeMap = new Map();

  // 1. vehicle_chassis
  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const poolB = createPrimPool(grp, matBody, "cart_body_canopy");
    const poolM = createPrimPool(grp, matMetal, "stainless_pots_poles");
    const poolR = createPrimPool(grp, matRubber, "rider_seat_trim");
    const mbB = poolB.get(9000);
    const mbM = poolM.get(9000);
    const mbR = poolR.get(3000);

    const boxZ = isTamales ? -hd + 0.72 : hd - 0.70;
    const boxD = 1.24;
    const boxW = W - 0.12;
    const boxY0 = rTire + 0.08;
    const boxY1 = 0.98;
    const boxH = boxY1 - boxY0;

    // Steel underframe chassis rails connecting front & rear
    for (const sx of [-1, 1]) {
      addTubeSafe(mbM, [[sx * 0.16, rTire + 0.06, isTamales ? zFront - 0.25 : zRear + 0.22], [sx * (trackX - 0.08), rTire + 0.06, boxZ]], 0.022, 8, colDark);
    }
    addTubeSafe(mbM, [[-trackX + 0.04, rTire, isTamales ? zRear : zFront], [trackX - 0.04, rTire, isTamales ? zRear : zFront]], 0.024, 10, colDark);

    // Insulated painted cart box with stainless countertop
    mbB.addBox(0, boxY0 + boxH * 0.5, boxZ, boxW, boxH, boxD, colMain);
    mbB.addBox(0, boxY0 + boxH * 0.34, boxZ, boxW + 0.02, 0.16, boxD + 0.02, colAccent);
    mbB.addBox(0, boxY0 + boxH * 0.16, boxZ, boxW + 0.02, 0.08, boxD + 0.02, isPatria ? colGreen : colAlt);
    mbM.addBox(0, boxY1 + 0.025, boxZ, boxW + 0.06, 0.05, boxD + 0.06, colSteel);
    // Serving side flap shelf
    mbM.addBox(boxW * 0.5 + 0.12, boxY1 - 0.14, boxZ, 0.24, 0.03, boxD * 0.85, colSteel);

    if (isTamales) {
      // Twin cylindrical stainless tamale steamer pots (vaporeras) + atole urn with spigot!
      for (const pz of [boxZ - 0.26, boxZ + 0.16]) {
        mbM.addCylinder(0.08, boxY1 + 0.05, pz, 0.21, 0.21, 0.36, 24, colSteel);
        mbM.addRing(0.08, boxY1 + 0.38, pz, 0.205, 0.225, 0.04, 24, colSteel);
        mbM.addSphere(0.08, boxY1 + 0.41, pz, 0.215, 0.065, 0.215, 10, 20, colSteel);
        mbM.addBox(0.08, boxY1 + 0.48, pz, 0.10, 0.035, 0.025, colDark);
      }
      // Atole warm brass/stainless urn
      mbM.addCylinder(-0.28, boxY1 + 0.05, boxZ + 0.32, 0.14, 0.13, 0.32, 20, colAlt);
      mbM.addSphere(-0.28, boxY1 + 0.37, boxZ + 0.32, 0.135, 0.05, 0.135, 8, 16, colSteel);
      mbM.addBox(-0.28, boxY1 + 0.12, boxZ + 0.47, 0.03, 0.04, 0.06, colDark);
      // Moto rider front section
      const rZ = zFront - 0.48;
      addTubeSafe(mbB, [[0, rTire + 0.14, rZ - 0.10], [0, 0.88, zFront - 0.22]], 0.024, 8, colAccent);
      mbR.addBox(0, 0.72, rZ - 0.08, 0.26, 0.10, 0.46, colDark);
      addTubeSafe(mbM, [[-0.30, 1.02, zFront - 0.28], [0, 0.96, zFront - 0.20], [0.30, 1.02, zFront - 0.28]], 0.015, 8, colSteel);
      for (const sx of [-1, 1]) {
        addTubeSafe(mbR, [[sx * 0.20, 1.00, zFront - 0.25], [sx * 0.30, 1.02, zFront - 0.28]], 0.022, 8, colDark);
      }
    } else {
      // Elotes y Esquites pot, esquites cups rack & condiment jars (mayo/chile/limon)!
      mbM.addCylinder(-0.14, boxY1 + 0.05, boxZ, 0.24, 0.24, 0.34, 24, colSteel);
      mbM.addSphere(-0.14, boxY1 + 0.39, boxZ, 0.245, 0.06, 0.245, 10, 20, colSteel);
      for (let j = 0; j < 4; j++) {
        const jz = boxZ - 0.36 + j * 0.24;
        mbB.addCylinder(0.26, boxY1 + 0.05, jz, 0.062, 0.062, 0.15, 14, j % 2 === 0 ? colAlt : colAccent);
      }
      // Rear bicycle rider frame, seat & handlebars
      const pZ = zRear + 0.46;
      addTubeSafe(mbB, [[0, 0.30, pZ], [0, 0.84, pZ - 0.08]], 0.020, 8, colAccent);
      addTubeSafe(mbB, [[0, 0.30, pZ], [0, 0.82, boxZ - boxD * 0.52]], 0.020, 8, colAccent);
      mbR.addBox(0, 0.88, pZ - 0.08, 0.16, 0.06, 0.26, colDark);
      addTubeSafe(mbM, [[-0.28, 0.98, boxZ - boxD * 0.54], [0, 0.96, boxZ - boxD * 0.52], [0.28, 0.98, boxZ - boxD * 0.54]], 0.013, 8, colSteel);
    }

    // 4 Corner Canopy Poles + Curved Striped Awning Roof reaching H!
    const roofY = H - 0.12;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addTubeSafe(mbM, [[sx * (boxW * 0.48), boxY1 + 0.04, boxZ + sz * (boxD * 0.48)], [sx * (boxW * 0.48), roofY, boxZ + sz * (boxD * 0.48)]], 0.014, 8, colSteel);
      }
    }
    const cZ0 = -hd + 0.08, cZ1 = hd - 0.08;
    addParametricPatch(poolB, 36, 20, (u, v) => {
      const z = lerp(cZ0, cZ1, u);
      const s = v * 2 - 1;
      const y = roofY + (1 - s * s) * 0.115;
      return [s * hw * 0.98, y, z];
    }, (_u, v) => {
      const stripe = Math.floor(v * 6);
      return stripe % 2 === 0 ? colAccent : (isPatria ? colGreen : colMain);
    }, { groundY: 1.4 });
    // Scalloped awning valance flaps along left/right edges
    for (const sx of [-1, 1]) {
      addParametricPatch(poolB, 32, 6, (u, v) => {
        const z = lerp(cZ0, cZ1, u);
        const wave = Math.sin(u * Math.PI * 10) * 0.025;
        return [sx * hw * 0.98, lerp(roofY - 0.11 + wave, roofY, v), z];
      }, (u) => (Math.floor(u * 10) % 2 === 0 ? colAccent : colMain), { groundY: 1.3 });
    }
    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  // 2..5. Wheels: tamales = split front + rear L/R; elotes = front L/R + split rear!
  const wheelCfg = isTamales
    ? [
        ["wheel_fl", 0, zFront, true, true],
        ["wheel_fr", 0, zFront, false, true],
        ["wheel_rl", trackX, zRear, true, false],
        ["wheel_rr", -trackX, zRear, false, false],
      ]
    : [
        ["wheel_fl", trackX, zFront, true, false],
        ["wheel_fr", -trackX, zFront, false, false],
        ["wheel_rl", 0, zRear, true, true],
        ["wheel_rr", 0, zRear, false, true],
      ];
  for (const [name, wx, wz, isLeft, isSplit] of wheelCfg) {
    const grp = scene.createMeshGroup(name);
    if (isSplit) {
      addHalfWheel(grp, matRubber, matMetal, matBody, name, wx, wz, rTire, wTire, isLeft, {
        bicycle: !isTamales,
        isFront: isTamales,
        hasRotor: isTamales,
        spokes: isTamales ? 12 : 18,
        segs: 52,
        colTire,
        colRim: colSteel,
        colFork: colDark,
        colBrake: colAccent,
        forkTop: [isLeft ? 0.05 : -0.05, 0.88, zFront - 0.18],
        swingPivot: [isLeft ? 0.05 : -0.05, rTire * 1.1, zRear + 0.44],
      });
    } else {
      addFullWheel(grp, matRubber, matMetal, matBody, name, wx, wz, rTire, wTire, isLeft, {
        segs: 48,
        spokes: isTamales ? 8 : 14,
        rimRatio: isTamales ? 0.60 : 0.80,
        colTire,
        colRim: colSteel,
        colBrake: colDark,
        colCaliper: colAccent,
      });
    }
    nodeMap.set(name, scene.addNode({ name, mesh: grp.index, extras: { axleCenter: [wx, rTire, wz] } }));
  }

  // 6. cabin_glass (sneeze-guard counter panes & front canopy visor)
  {
    const grp = scene.createMeshGroup("cabin_glass");
    const poolG = createPrimPool(grp, matGlass, "sneeze_guard");
    const boxZ = isTamales ? -hd + 0.72 : hd - 0.70;
    const boxW = W - 0.12;
    const mbG = poolG.get(1200);
    mbG.addBox(boxW * 0.48, 1.24, boxZ, 0.012, 0.46, 1.18, colWarm, { aoStrength: 0.04 });
    mbG.addBox(-boxW * 0.48, 1.24, boxZ, 0.012, 0.46, 1.18, colWarm, { aoStrength: 0.04 });
    mbG.addBox(0, 1.24, boxZ + 0.59, boxW * 0.96, 0.46, 0.012, colWarm, { aoStrength: 0.04 });
    // Front curved windshield visor
    addParametricPatch(poolG, 14, 8, (u, v) => {
      const s = v * 2 - 1;
      return [s * 0.24, lerp(1.04, 1.38, u), hd - 0.18 - u * 0.10 - s * s * 0.06];
    }, colWarm, { groundY: 1.0, aoStrength: 0.05 });
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  // 7. lights_and_trim
  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const poolL = createPrimPool(grp, matLights, "cart_lights");
    const poolM = createPrimPool(grp, matMetal, "cart_trim");
    const mbL = poolL.get(2800);
    const mbM = poolM.get(1600);
    const fZ = hd - 0.06;
    addDiscZ(poolM, 0, 0.78, fZ - 0.08, 0.075, 0.075, 0.06, 18, colSteel);
    mbL.addSphere(0, 0.78, fZ - 0.05, 0.064, 0.064, 0.025, 10, 12, colWarm, { aoStrength: 0.01 });
    // Warm overhead canopy string bulbs
    for (let k = -3; k <= 3; k++) {
      mbL.addSphere(0, H - 0.16, k * 0.28, 0.032, 0.032, 0.032, 8, 10, colAmber, { aoStrength: 0.01 });
    }
    for (const sx of [-1, 1]) {
      mbL.addBox(sx * (hw - 0.14), 0.72, -hd + 0.06, 0.12, 0.055, 0.022, colRuby, { aoStrength: 0.01 });
      mbL.addBox(sx * (hw - 0.14), 0.72, hd - 0.08, 0.10, 0.048, 0.022, colAmber, { aoStrength: 0.01 });
    }
    mbM.addBox(0, 0.56, hd - 0.04, W * 0.65, 0.06, 0.05, colSteel);
    mbM.addBox(0, 0.56, -hd + 0.04, W * 0.85, 0.06, 0.05, colSteel);
    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  finalizeScene(scene, entry, nodeMap, outGlb, outManifest);
}
buildVehicle();
