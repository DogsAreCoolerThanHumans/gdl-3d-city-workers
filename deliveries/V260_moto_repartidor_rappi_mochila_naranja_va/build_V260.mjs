#!/usr/bin/env node
/**
 * Wave-11 Guadalajara Vehicle Shard Builder: V260
 * Moto Repartidor Rappi Mochila Naranja — Variante Avenida Vallarta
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

const SHARD_ID = "V260";
const BUILDER_NAME = "build_V260.mjs";
const AUTHOR_ALIAS = "agyr";
const ARCH_SUB = "moto_rappi";
const EDITION = "av_vallarta";
const SEED = 1188675839;
const PAL_HEX = ["#FF6B00","#1F1D1C","#E6DFD2","#5A554E"];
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

  const isBike = ARCH_SUB === "bicycle";
  const isScooter = ARCH_SUB === "scooter";
  const isRappi = ARCH_SUB === "moto_rappi";
  const isNocturna = EDITION === "nocturna";
  const isPatria = EDITION === "patria";
  const isTaller = EDITION === "taller";
  const isClasico = EDITION === "clasico";

  const scene = new GltfSceneBuilder(SHARD_ID + "_TwoWheeler");
  const matBody = scene.addMaterial("Carroceria_Moto_Pintura", { metallicFactor: isBike ? 0.35 : 0.62, roughnessFactor: isNocturna ? 0.24 : 0.30, doubleSided: true });
  const matMetal = scene.addMaterial("Metal_Cromo_Y_Rines", { metallicFactor: 0.88, roughnessFactor: isClasico ? 0.16 : 0.24, doubleSided: true });
  const matRubber = scene.addMaterial("Llantas_Y_Asiento", { metallicFactor: 0.05, roughnessFactor: 0.78, doubleSided: true });
  const matGlass = scene.addMaterial("Parabrisas_Y_Micas", { baseColorFactor: [0.45, 0.36, 0.24, 0.44], metallicFactor: 0.12, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matLights = scene.addMaterial("Faros_Ambar_Y_Calavera", { baseColorFactor: [1.0, 0.90, 0.65, 1.0], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: isNocturna ? [1.0, 0.64, 0.20] : [0.90, 0.52, 0.14], doubleSided: true });

  const colMain = hexToLinear(PAL_HEX[0]);
  const colDark = hexToLinear(PAL_HEX[1]);
  const colAccent = hexToLinear(PAL_HEX[2]);
  const colTrim = hexToLinear(PAL_HEX[3]);
  const colTire = hexToLinear("#1B1918");
  const colChrome = hexToLinear(isClasico ? "#F5EFE4" : "#DBD3C7");
  const colWarmLamp = hexToLinear("#FFF0C8");
  const colAmber = hexToLinear("#FFB74D");
  const colRuby = hexToLinear("#C92418");
  const colGreenP = hexToLinear("#2D6A4F");

  const rTire = isBike ? Math.min(0.34, D * 0.195) : isScooter ? Math.min(0.22, D * 0.12) : Math.min(0.30, D * 0.15);
  const wTire = isBike ? 0.056 : isScooter ? 0.105 : 0.118;
  const zFront = hd - rTire - 0.04;
  const zRear = -hd + rTire + 0.04;
  const handlebarHalf = clamp(hw * 0.96, 0.26, 0.39);
  const steerY = isBike ? H * 0.95 : isScooter ? H * 0.82 : isRappi ? H * 0.78 : H * 0.86;
  const seatY = isBike ? H * 0.78 : isScooter ? H * 0.64 : H * 0.67;

  const nodeMap = new Map();

  // 1. vehicle_chassis
  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const poolB = createPrimPool(grp, matBody, "frame_body");
    const poolM = createPrimPool(grp, matMetal, "chrome_engine_exhaust");
    const poolR = createPrimPool(grp, matRubber, "saddle_grips_cargo");
    const mbB = poolB.get(9000);
    const mbM = poolM.get(9000);
    const mbR = poolR.get(6000);

    const headZ = zFront - (isBike ? 0.18 : 0.20);
    const headY = isBike ? H * 0.74 : H * 0.72;
    const crankZ = isBike ? -0.06 : 0.06;
    const crankY = isBike ? 0.29 : 0.27;
    const seatPostZ = isBike ? -0.22 : -0.18;

    if (isBike) {
      // MiBici step-through curved tubular frame
      addTubeSafe(mbB, [[0, headY, headZ], [0, headY - 0.20, headZ - 0.06]], 0.022, 10, colMain);
      addTubeSafe(mbB, [[0, headY - 0.06, headZ - 0.02], [0, crankY + 0.12, 0.14], [0, crankY, crankZ]], 0.021, 10, colMain);
      addTubeSafe(mbB, [[0, headY - 0.18, headZ - 0.05], [0, crankY + 0.02, crankZ + 0.04]], 0.022, 10, colMain);
      addTubeSafe(mbB, [[0, crankY, crankZ], [0, seatY - 0.08, seatPostZ]], 0.020, 10, colMain);
      addTubeSafe(mbM, [[0, seatY - 0.08, seatPostZ], [0, seatY, seatPostZ - 0.02]], 0.015, 8, colChrome);
      // Curved seat stays (pair) + chain guard
      for (const sx of [-1, 1]) {
        addTubeSafe(mbB, [[sx * 0.05, rTire, zRear], [sx * 0.02, seatY - 0.14, seatPostZ]], 0.010, 7, colMain);
      }
      mbR.addBox(0.055, crankY + 0.02, (crankZ + zRear) * 0.5, 0.026, 0.08, Math.abs(crankZ - zRear) + 0.14, colDark);
      // Front basket with tubular rails & mesh ribs
      const bZ = headZ + 0.16, bY = headY - 0.04;
      addTubeSafe(mbM, [[0, headY - 0.10, headZ], [0, bY - 0.09, bZ - 0.08]], 0.010, 6, colDark);
      for (let ry = 0; ry < 4; ry++) {
        const yL = bY - 0.08 + ry * 0.055;
        const wL = 0.14 + ry * 0.014, dL = 0.11 + ry * 0.012;
        addTubeSafe(mbM, [[-wL, yL, bZ - dL], [wL, yL, bZ - dL], [wL, yL, bZ + dL], [-wL, yL, bZ + dL], [-wL, yL, bZ - dL]], 0.005, 5, colDark);
      }
      for (let rx = -3; rx <= 3; rx++) {
        const xx = rx * 0.045;
        addTubeSafe(mbM, [[xx, bY - 0.08, bZ - 0.11], [xx, bY + 0.09, bZ - 0.14]], 0.004, 5, colDark);
        addTubeSafe(mbM, [[xx, bY - 0.08, bZ + 0.11], [xx, bY + 0.09, bZ + 0.14]], 0.004, 5, colDark);
      }
      // Pedals & crank arms
      addCylX(poolM, 0, crankY, crankZ, 0.08, 0.018, 18, colDark);
      for (const sx of [-1, 1]) {
        const dy = sx > 0 ? 0.11 : -0.11;
        addTubeSafe(mbM, [[sx * 0.06, crankY, crankZ], [sx * 0.09, crankY + dy, crankZ + sx * 0.04]], 0.011, 6, colChrome);
        mbR.addBox(sx * 0.13, crankY + dy, crankZ + sx * 0.04, 0.075, 0.022, 0.065, colDark);
      }
      // Rear fender & luggage rack (high-res smooth arcs)
      addParametricPatch(poolB, 34, 10, (u, v) => {
        const ang = 0.4 + u * 2.1;
        const x = (v - 0.5) * 0.08;
        return [x, rTire + (rTire + 0.032) * Math.sin(ang), zRear + (rTire + 0.032) * Math.cos(ang)];
      }, colMain, { groundY: 0.2, uvScaleU: 1.0, uvScaleV: 0.2 });
      addParametricPatch(poolB, 28, 10, (u, v) => {
        const ang = 0.9 + u * 1.45;
        const x = (v - 0.5) * 0.076;
        return [x, rTire + (rTire + 0.030) * Math.sin(ang), zFront + (rTire + 0.030) * Math.cos(ang)];
      }, colMain, { groundY: 0.2, uvScaleU: 0.8, uvScaleV: 0.2 });
      addTubeSafe(mbM, [[-0.08, rTire * 2 + 0.06, zRear - 0.10], [0.08, rTire * 2 + 0.06, zRear - 0.10], [0.08, rTire * 2 + 0.06, zRear + 0.22], [-0.08, rTire * 2 + 0.06, zRear + 0.22]], 0.008, 6, colDark);
      for (const sx of [-1, 1]) {
        addTubeSafe(mbM, [[sx * 0.055, rTire, zRear], [sx * 0.08, rTire * 2 + 0.06, zRear - 0.08]], 0.006, 6, colDark);
        addTubeSafe(mbM, [[sx * 0.055, rTire, zRear], [sx * 0.08, rTire * 2 + 0.06, zRear + 0.16]], 0.006, 6, colDark);
      }
      // Contoured bicycle saddle
      addParametricPatch(poolR, 24, 16, (u, v) => {
        const z = seatPostZ - 0.12 + u * 0.26;
        const wS = lerp(0.085, 0.026, smoothstep(0.1, 0.95, u));
        const x = (v * 2 - 1) * wS;
        const arch = (1 - Math.pow(v * 2 - 1, 2)) * 0.026;
        return [x, seatY + arch, z];
      }, colDark, { groundY: 0.6 });
    } else if (isScooter) {
      // Classic step-through motoneta front apron shield, floorboard & bulbous rear cowls!
      addParametricPatch(poolB, 28, 22, (u, v) => {
        const y = lerp(0.24, H * 0.72, u);
        const s = v * 2 - 1;
        const wA = lerp(0.21, 0.16, u * u);
        const z = lerp(headZ + 0.22, headZ - 0.05, u) - Math.pow(Math.abs(s), 1.8) * 0.16;
        return [s * wA, y, z];
      }, (u, _v) => (isPatria && u > 0.42 && u < 0.56 ? colGreenP : colMain), { groundY: 0.2 });
      // Flat step-through floorboard
      mbR.addBox(0, 0.25, 0.04, hw * 1.15, 0.055, 0.66, colDark);
      for (let gx = -2; gx <= 2; gx++) {
        mbM.addBox(gx * 0.075, 0.285, 0.04, 0.012, 0.010, 0.56, colChrome);
      }
      // Sculpted rounded rear side cowls
      addParametricPatch(poolB, 30, 22, (u, v) => {
        const z = lerp(zRear - 0.14, -0.06, u);
        const th = v * Math.PI;
        const rx = lerp(0.14, 0.22, Math.sin(u * Math.PI));
        const ry = lerp(0.12, 0.22, Math.sin(u * Math.PI));
        return [Math.cos(th) * rx, 0.42 + Math.sin(th) * ry, z];
      }, (u, v) => (Math.abs(v - 0.5) < 0.14 ? colAccent : colMain), { groundY: 0.25 });
      // Thick scooter dual saddle
      addParametricPatch(poolR, 24, 16, (u, v) => {
        const z = lerp(-0.62, 0.02, u);
        const s = v * 2 - 1;
        const wS = lerp(0.14, 0.11, u * 0.5);
        const yTop = seatY + (1 - s * s) * 0.045 - 0.02 * Math.sin(u * Math.PI);
        return [s * wS, yTop, z];
      }, colTrim, { groundY: 0.5 });
      // Front bulbous scooter fender
      addParametricPatch(poolB, 24, 14, (u, v) => {
        const ang = 0.25 + u * 2.1;
        const s = v * 2 - 1;
        return [s * 0.11, rTire + (rTire + 0.04) * Math.sin(ang) - Math.abs(s) * 0.025, zFront + (rTire + 0.04) * Math.cos(ang)];
      }, colMain, { groundY: 0.2 });
      // Steering column fairing pod
      mbB.addBox(0, steerY - 0.02, headZ - 0.02, 0.30, 0.12, 0.16, colAccent);
      // Chrome exhaust pipe & rear luggage box/rack
      addTubeSafe(mbM, [[-0.08, 0.24, -0.18], [-0.14, 0.22, -0.45], [-0.15, 0.27, zRear - 0.08]], 0.030, 12, colChrome);
      if (isTaller || isClasico) {
        mbB.addBox(0, seatY + 0.15, zRear - 0.08, 0.30, 0.22, 0.26, colAccent);
      } else {
        addTubeSafe(mbM, [[-0.12, seatY + 0.02, zRear + 0.04], [-0.12, seatY + 0.06, zRear - 0.18], [0.12, seatY + 0.06, zRear - 0.18], [0.12, seatY + 0.02, zRear + 0.04]], 0.009, 6, colChrome);
      }
    } else {
      // Full tubular cradle motorcycle (Italika FT150 / Rappi delivery moto)
      addTubeSafe(mbM, [[0, headY, headZ], [0, headY - 0.14, headZ - 0.04], [0, crankY, -0.18]], 0.020, 8, colDark);
      for (const sx of [-1, 1]) {
        addTubeSafe(mbM, [[sx * 0.05, headY - 0.10, headZ - 0.04], [sx * 0.09, crankY + 0.04, 0.12], [sx * 0.09, crankY - 0.02, -0.22]], 0.015, 7, colDark);
        addTubeSafe(mbM, [[sx * 0.06, seatY - 0.08, -0.18], [sx * 0.08, seatY - 0.04, zRear - 0.02]], 0.012, 7, colDark);
      }
      // Sculpted teardrop fuel tank
      addParametricPatch(poolB, 28, 22, (u, v) => {
        const z = lerp(-0.08, 0.42, u);
        const th = v * Math.PI;
        const env = Math.pow(Math.sin(u * Math.PI), 0.72);
        const rx = 0.04 + env * lerp(0.10, 0.16, u);
        const ry = 0.03 + env * 0.14;
        return [Math.cos(th) * rx, seatY - 0.02 + Math.sin(th) * ry, z];
      }, (_u, v) => (Math.abs(v - 0.5) < 0.10 && isPatria ? colGreenP : Math.abs(v - 0.5) < 0.12 ? colAccent : colMain), { groundY: 0.5 });
      // Air-cooled finned engine block & cylinder head
      mbM.addBox(0, crankY + 0.06, 0.06, 0.22, 0.20, 0.28, colTrim);
      for (let fy = 0; fy < 7; fy++) {
        mbM.addBox(0, crankY + 0.15 + fy * 0.022, 0.12, 0.16, 0.010, 0.16, colChrome);
      }
      // Swept chrome exhaust header & muffler
      addTubeSafe(mbM, [
        [0.08, crankY + 0.18, 0.20],
        [0.14, crankY + 0.04, 0.18],
        [0.16, crankY - 0.04, -0.15],
        [0.17, crankY + 0.04, -0.50],
      ], 0.020, 10, colChrome);
      addTubeSafe(mbM, [[0.17, crankY + 0.04, -0.46], [0.18, crankY + 0.08, zRear - 0.06]], 0.044, 14, colDark);
      // Stepped dual moto seat
      addParametricPatch(poolR, 26, 16, (u, v) => {
        const z = lerp(-0.62, 0.02, u);
        const s = v * 2 - 1;
        const stepY = u < 0.48 ? 0.055 : 0.0;
        const arch = (1 - s * s) * 0.032;
        return [s * 0.125, seatY - 0.04 + stepY + arch, z];
      }, colDark, { groundY: 0.5 });
      // Front & rear fenders
      addParametricPatch(poolB, 24, 12, (u, v) => {
        const ang = 0.5 + u * 1.85;
        const s = v * 2 - 1;
        return [s * 0.075, rTire + (rTire + 0.036) * Math.sin(ang) - Math.abs(s) * 0.016, zFront + (rTire + 0.036) * Math.cos(ang)];
      }, colMain, { groundY: 0.2 });
      addParametricPatch(poolB, 24, 12, (u, v) => {
        const ang = 0.8 + u * 1.5;
        const s = v * 2 - 1;
        return [s * 0.085, rTire + (rTire + 0.038) * Math.sin(ang) - Math.abs(s) * 0.016, zRear + (rTire + 0.038) * Math.cos(ang)];
      }, colDark, { groundY: 0.2 });
      // Rappi orange insulated thermal backpack ("mochila naranja")!
      if (isRappi) {
        const mZ = -0.58, mY = Math.min(H - 0.24, seatY + 0.24);
        mbM.addBox(0, seatY - 0.03, mZ, 0.34, 0.03, 0.36, colDark);
        mbR.addBox(0, mY, mZ, Math.min(0.44, W * 0.54), 0.42, 0.38, colMain);
        mbB.addBox(0, mY + 0.21, mZ, Math.min(0.45, W * 0.55), 0.04, 0.39, colAccent);
        mbB.addBox(0, mY - 0.02, mZ - 0.195, Math.min(0.32, W * 0.38), 0.08, 0.02, colAccent);
      } else {
        // Rear passenger grab rail & footpegs
        addTubeSafe(mbM, [[-0.12, seatY + 0.04, -0.45], [-0.13, seatY + 0.08, -0.70], [0.13, seatY + 0.08, -0.70], [0.12, seatY + 0.04, -0.45]], 0.010, 7, colChrome);
        for (const sx of [-1, 1]) {
          addTubeSafe(mbM, [[sx * 0.10, crankY, -0.02], [sx * 0.24, crankY, -0.02]], 0.011, 6, colDark);
        }
        if (isTaller) {
          mbB.addBox(0, seatY + 0.16, -0.76, 0.32, 0.22, 0.28, colTrim);
        }
      }
      // Headlight nacelle & twin analog speedo gauges
      mbM.addBox(0, headY + 0.05, headZ + 0.06, 0.16, 0.08, 0.08, colDark);
      for (const sx of [-1, 1]) {
        mbM.addCylinder(sx * 0.045, headY + 0.09, headZ + 0.04, 0.030, 0.030, 0.034, 14, colChrome);
      }
    }

    // Handlebars, grips, levers & mirrors (all 2-wheelers!)
    addTubeSafe(mbM, [[0, headY, headZ], [0, steerY - 0.03, headZ - 0.04]], 0.016, 8, colChrome);
    addTubeSafe(mbM, [
      [-handlebarHalf, steerY, headZ - 0.14],
      [-handlebarHalf * 0.52, steerY + 0.02, headZ - 0.06],
      [0, steerY - 0.03, headZ - 0.04],
      [handlebarHalf * 0.52, steerY + 0.02, headZ - 0.06],
      [handlebarHalf, steerY, headZ - 0.14],
    ], 0.013, 8, colChrome);
    for (const sx of [-1, 1]) {
      addTubeSafe(mbR, [[sx * handlebarHalf * 0.72, steerY + 0.008, headZ - 0.10], [sx * handlebarHalf, steerY, headZ - 0.14]], 0.020, 8, colDark);
      // Mirror stalks & housings
      if (!isBike) {
        addTubeSafe(mbM, [[sx * handlebarHalf * 0.62, steerY + 0.02, headZ - 0.08], [sx * handlebarHalf * 0.85, H - 0.05, headZ - 0.08]], 0.006, 6, colChrome);
        mbM.addBox(sx * handlebarHalf * 0.90, H - 0.04, headZ - 0.08, 0.08, 0.05, 0.024, colDark);
      } else {
        mbM.addCylinder(sx * handlebarHalf * 0.65, steerY + 0.025, headZ - 0.08, 0.022, 0.022, 0.016, 12, colChrome);
      }
    }
    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  // 2..5. Split wheel halves (wheel_fl/fr = front left/right, wheel_rl/rr = rear left/right)
  const spokes = isBike ? 28 : isScooter ? 10 : 12;
  const wSpec = [
    ["wheel_fl", 0, zFront, true, true],
    ["wheel_fr", 0, zFront, false, true],
    ["wheel_rl", 0, zRear, true, false],
    ["wheel_rr", 0, zRear, false, false],
  ];
  for (const [name, wx, wz, isLeft, isFront] of wSpec) {
    const grp = scene.createMeshGroup(name);
    addHalfWheel(grp, matRubber, matMetal, matBody, name, wx, wz, rTire, wTire, isLeft, {
      bicycle: isBike,
      isFront,
      hasRotor: !isBike && (isFront || !isScooter),
      spokes,
      segs: isBike ? 64 : 60,
      rimRatio: isBike ? 0.84 : isScooter ? 0.62 : 0.68,
      colTire,
      colRim: isBike ? colTrim : colChrome,
      colFork: isScooter ? colTrim : colDark,
      colBrake: colAccent,
      forkTop: [isLeft ? 0.055 : -0.055, isBike ? H * 0.72 : H * 0.68, zFront - 0.16],
      swingPivot: [isLeft ? 0.065 : -0.065, rTire * 1.05, zRear + (isBike ? 0.44 : 0.42)],
    });
    nodeMap.set(name, scene.addNode({ name, mesh: grp.index, extras: { axleCenter: [wx, rTire, wz] } }));
  }

  // 6. cabin_glass (curved windscreen flyscreen + gauge glass + lamp glass dome)
  {
    const grp = scene.createMeshGroup("cabin_glass");
    const poolG = createPrimPool(grp, matGlass, "visor_glass");
    const vZ = zFront - (isBike ? 0.10 : 0.16);
    const vY = isBike ? H * 0.72 : isScooter ? H * 0.78 : H * 0.74;
    addParametricPatch(poolG, 14, 10, (u, v) => {
      const s = v * 2 - 1;
      const y = vY + u * (isBike ? 0.09 : 0.20);
      const z = vZ + (1 - s * s) * 0.05 - u * 0.08;
      return [s * (isBike ? 0.07 : 0.15), y, z];
    }, colWarmLamp, { groundY: 0.6, aoStrength: 0.05 });
    const mbG = poolG.get(600);
    mbG.addSphere(0, vY - (isBike ? 0.03 : 0.08), zFront - 0.02, 0.056, 0.056, 0.028, 10, 14, colWarmLamp, { aoStrength: 0.04 });
    if (!isBike) {
      for (const sx of [-1, 1]) {
        mbG.addBox(sx * handlebarHalf * 0.90, H - 0.04, zFront - 0.245, 0.072, 0.044, 0.008, colWarmLamp, { aoStrength: 0.05 });
      }
    }
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  // 7. lights_and_trim
  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const poolL = createPrimPool(grp, matLights, "emissive_lamps");
    const poolM = createPrimPool(grp, matMetal, "lamp_bezels");
    const mbL = poolL.get(2400);
    const mbM = poolM.get(2400);
    const lY = isBike ? H * 0.69 : isScooter ? H * 0.68 : H * 0.66;
    const lZ = zFront - (isBike ? 0.04 : 0.05);
    addDiscZ(poolM, 0, lY, lZ, isBike ? 0.042 : 0.072, isBike ? 0.042 : 0.072, 0.06, 20, colChrome);
    mbL.addSphere(0, lY, lZ + 0.024, isBike ? 0.034 : 0.060, isBike ? 0.034 : 0.060, 0.022, 10, 14, colWarmLamp, { aoStrength: 0.01 });
    for (const sx of [-1, 1]) {
      mbM.addCylinder(sx * 0.14, lY - 0.02, lZ - 0.06, 0.016, 0.016, 0.024, 10, colDark);
      mbL.addSphere(sx * 0.14, lY - 0.01, lZ - 0.045, 0.018, 0.018, 0.014, 8, 10, colAmber, { aoStrength: 0.01 });
      mbL.addSphere(sx * 0.11, seatY - 0.03, zRear - 0.16, 0.016, 0.016, 0.012, 8, 10, colAmber, { aoStrength: 0.01 });
    }
    mbM.addBox(0, seatY - 0.02, zRear - 0.18, 0.14, 0.055, 0.04, colDark);
    mbL.addBox(0, seatY - 0.02, zRear - 0.20, 0.12, 0.040, 0.020, colRuby, { aoStrength: 0.01 });
    // Plate holder & amber reflectors
    mbM.addBox(0, seatY - 0.12, zRear - 0.18, 0.13, 0.09, 0.012, colChrome);
    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  finalizeScene(scene, entry, nodeMap, outGlb, outManifest);
}
buildVehicle();
