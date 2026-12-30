#!/usr/bin/env node
/**
 * Wave-11 Guadalajara Vehicle Shard Builder: V256
 * Policia Vial Jalisco Patrulla Pickup — Variante Avenida Vallarta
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

const SHARD_ID = "V256";
const BUILDER_NAME = "build_V256.mjs";
const AUTHOR_ALIAS = "agyr";
const ARCH_SUB = "patrol_pickup";
const EDITION = "av_vallarta";
const SEED = 3536998046;
const PAL_HEX = ["#EFEAE0","#D8914E","#FF6B00","#262422"];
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

  const isPickup = ARCH_SUB === "pickup" || ARCH_SUB === "pickup_heavy" || ARCH_SUB === "patrol_pickup";
  const isPatrolP = ARCH_SUB === "patrol_pickup";
  const isPatrolS = ARCH_SUB === "patrol_suv";
  const isPatrol = isPatrolP || isPatrolS;
  const isRedilas = ARCH_SUB === "redilas";
  const isWaterVan = ARCH_SUB === "water_van";
  const isCargoVan = ARCH_SUB === "cargo_van";
  const isVan = isCargoVan || isWaterVan;
  const isNocturna = EDITION === "nocturna";
  const isClasico = EDITION === "clasico";
  const isPatria = EDITION === "patria";
  const isTaller = EDITION === "taller";

  const scene = new GltfSceneBuilder(SHARD_ID + "_Utility");
  const matPaint = scene.addMaterial("Pintura_Carroceria_Utilitaria", { metallicFactor: isRedilas || isWaterVan ? 0.36 : 0.56, roughnessFactor: isNocturna ? 0.24 : 0.30, doubleSided: true });
  const matTrim = scene.addMaterial("Chasis_Llantas_Y_Caja", { metallicFactor: 0.12, roughnessFactor: 0.74, doubleSided: true });
  const matChrome = scene.addMaterial("Acero_Cromo_Y_Estribos", { metallicFactor: 0.88, roughnessFactor: isClasico ? 0.16 : 0.24, doubleSided: true });
  const matGlass = scene.addMaterial("Cristales_Cabina_SUV", { baseColorFactor: [0.24, 0.20, 0.16, 0.42], metallicFactor: 0.12, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matLights = scene.addMaterial("Faros_Y_Torreta_ZeroBlue", { baseColorFactor: [1.0, 0.90, 0.66, 1.0], metallicFactor: 0.0, roughnessFactor: 0.12, emissiveFactor: isNocturna ? [1.0, 0.66, 0.22] : [0.92, 0.54, 0.15], doubleSided: true });

  const colMain = hexToLinear(PAL_HEX[0]);
  const colDark = hexToLinear(PAL_HEX[1]);
  const colAccent = hexToLinear(PAL_HEX[2]);
  const colTrim = hexToLinear(PAL_HEX[3]);
  const colTire = hexToLinear("#1A1817");
  const colChrome = hexToLinear("#D8D0C4");
  const colWarm = hexToLinear("#FFF0C8");
  const colAmber = hexToLinear("#FFB74D");
  const colRuby = hexToLinear("#D11E16");
  const colGreenP = hexToLinear("#2D6A4F");
  const colIvory = hexToLinear("#EFE9DD");
  const colWood = hexToLinear("#8E5B32");
  const colJug = hexToLinear("#D4DFC8"); // Zero-blue pale sage/amber-ivory jug tint!

  const rTire = isRedilas ? 0.39 : isVan ? 0.35 : isPickup ? 0.38 : 0.355;
  const wTire = isRedilas ? 0.28 : isPickup ? 0.26 : 0.235;
  const zFront = hd * (isVan ? 0.66 : 0.63);
  const zRear = -hd * (isRedilas || isWaterVan ? 0.58 : 0.60);
  const xTrack = hw - wTire * 0.5 - 0.04;
  const sillBase = isPickup || isRedilas ? 0.30 : 0.25;
  const roofMax = isPatrol ? H - 0.14 : isVan ? H - 0.06 : H - 0.04;
  const beltY = sillBase + (roofMax - sillBase) * (isVan ? 0.50 : 0.54);
  const wBodyHalf = hw - 0.05;

  const isOpenRear = isPickup || isRedilas || isWaterVan;
  const cabBackZ = isRedilas ? hd * 0.18 : isWaterVan ? hd * 0.22 : isPickup ? -0.18 : -hd;
  const cabBodyKnots = isVan ? [
    [-hd, 0.48], [-hd * 0.96, roofMax * 0.98], [hd * 0.42, roofMax],
    [hd * 0.68, beltY + 0.06], [hd * 0.94, beltY - 0.08], [hd, 0.42],
  ] : isPickup || isRedilas ? [
    [cabBackZ - 0.04, beltY - 0.04], [cabBackZ + 0.02, roofMax * 0.98],
    [hd * 0.36, roofMax], [hd * 0.56, beltY + 0.04], [hd * 0.94, beltY - 0.02], [hd, 0.44],
  ] : [
    [-hd, 0.50], [-hd * 0.95, roofMax * 0.96], [hd * 0.22, roofMax],
    [hd * 0.44, beltY + 0.04], [hd * 0.92, beltY - 0.04], [hd, 0.42],
  ];
  const zMinShell = isOpenRear ? cabBackZ - 0.04 : -hd;

  const evalWellY = (z) => {
    const rW = rTire + 0.06;
    const df = z - zFront;
    if (Math.abs(df) < rW) return Math.max(sillBase, rTire + Math.sqrt(Math.max(0, rW * rW - df * df)) * 0.92);
    const dr = z - zRear;
    if (Math.abs(dr) < rW) return Math.max(sillBase, rTire + Math.sqrt(Math.max(0, rW * rW - dr * dr)) * 0.92);
    return sillBase;
  };

  const evalCab = (z, sSigned) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);
    const yRoof = evalSpline1D(cabBodyKnots, z);
    const yB = isVan ? lerp(beltY + 0.06, beltY - 0.08, smoothstep(hd * 0.5, hd, z)) : beltY;
    const ySill = evalWellY(z);
    const wR = wBodyHalf * (isVan ? 0.88 : 0.84);
    const endT = 1 - 0.06 * Math.pow(Math.max(0, z / hd), 4);
    let xAbs = 0, y = yRoof;
    if (s <= 0.35) {
      const t = s / 0.35;
      xAbs = wR * endT * t;
      y = yRoof + 0.025 * (1 - t * t);
    } else if (s <= 0.62) {
      const t = (s - 0.35) / 0.27;
      xAbs = lerp(wR, wBodyHalf * 0.98, t) * endT;
      y = lerp(yRoof, yB, t);
    } else {
      const t = (s - 0.62) / 0.38;
      const flare = (Math.exp(-Math.pow((z - zFront) / 0.45, 2)) + Math.exp(-Math.pow((z - zRear) / 0.45, 2))) * 0.036 * Math.sin(t * Math.PI);
      xAbs = (wBodyHalf * 0.98 + flare - (t > 0.80 ? 0.04 : 0)) * endT;
      y = lerp(yB, ySill, t);
    }
    return [sign * xAbs, y, z];
  };

  const zWs0 = isVan ? hd * 0.43 : isRedilas ? hd * 0.38 : isPickup ? hd * 0.37 : hd * 0.23;
  const zWs1 = isVan ? hd * 0.67 : isRedilas ? hd * 0.56 : isPickup ? hd * 0.55 : hd * 0.43;
  const zSw0 = isOpenRear ? cabBackZ + 0.14 : -hd * 0.86;
  const zSw1 = zWs1 - 0.06;

  const isWinCell = (uMid, vMid) => {
    const z = lerp(zMinShell, hd, uMid);
    const s = Math.abs(vMid * 2 - 1);
    if (z > zWs0 && z < zWs1 && s < 0.32) return true;
    if (!isOpenRear && z < -hd * 0.92 && s < 0.30 && vMid > 0.15 && vMid < 0.85) return false;
    if (z > zSw0 && z < zSw1 && s > 0.39 && s < 0.59) {
      if (isCargoVan && z < hd * 0.14) return false;
      if (Math.abs(z - hd * 0.06) < 0.05) return false;
      return true;
    }
    return false;
  };

  const nodeMap = new Map();

  // 1. vehicle_chassis
  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const poolP = createPrimPool(grp, matPaint, "utility_body");
    const poolT = createPrimPool(grp, matTrim, "utility_frame_bed");
    const poolC = createPrimPool(grp, matChrome, "utility_chrome_racks");

    addParametricPatch(poolP, 58, 30, (u, v) => evalCab(lerp(zMinShell, hd, u), v * 2 - 1), (_u, v, p) => {
      const s = Math.abs(v * 2 - 1);
      if (isPatrol && p[2] > cabBackZ + 0.25 && p[2] < hd * 0.3 && s > 0.68) return colAccent;
      if (isPatria && s > 0.72 && s < 0.78) return colGreenP;
      if (isPatria && s >= 0.78 && s < 0.83) return colIvory;
      if (s > 0.86) return colDark;
      return colMain;
    }, { groundY: 0.0, uvScaleU: 4.5, uvScaleV: 2.8, skipCell: isWinCell });

    const mbP = poolP.get(4000);
    const mbT = poolT.get(8000);
    const mbC = poolC.get(6000);

    // Frame rails + floorpan + wheel-well liners
    for (const sx of [-1, 1]) {
      mbT.addBox(sx * 0.44, sillBase + 0.06, 0, 0.12, 0.14, D - 0.36, colDark);
      for (const az of [zFront, zRear]) {
        addParametricPatch(poolT, 12, 6, (u, v) => {
          const ang = Math.PI * u;
          return [sx * (xTrack - wTire * 0.85 + v * wTire * 1.4), rTire + Math.sin(ang) * (rTire + 0.03), az + Math.cos(ang) * (rTire + 0.04)];
        }, colTire, { groundY: 0.18 });
      }
      // Side step bars / running boards
      if (!isRedilas) {
        mbC.addBox(sx * (wBodyHalf - 0.02), sillBase - 0.02, isOpenRear ? 0.42 : 0, 0.15, 0.045, isOpenRear ? 1.8 : 2.1, colChrome);
      }
      // Big truck side mirrors (strictly within W!)
      addTubeSafe(mbT, [[sx * (wBodyHalf - 0.06), beltY + 0.05, zWs1 - 0.10], [sx * (hw - 0.05), beltY + 0.10, zWs1 - 0.14]], 0.018, 6, colDark);
      mbT.addBox(sx * (hw - 0.05), beltY + 0.14, zWs1 - 0.15, 0.08, 0.18, 0.07, colDark);
      mbC.addBox(sx * (wBodyHalf + 0.005), beltY - 0.08, hd * 0.16, 0.03, 0.035, 0.16, colChrome);
    }

    // Interior cab seats + dashboard (visible through glass)
    mbT.addBox(0, beltY - 0.05, zWs1 - 0.16, W * 0.72, 0.24, 0.34, colDark);
    for (const sx of [-1, 1]) {
      mbT.addBox(sx * 0.38, sillBase + 0.32, zWs1 - 0.56, 0.48, 0.16, 0.48, colTrim);
      mbT.addBox(sx * 0.38, sillBase + 0.66, zWs1 - 0.74, 0.46, 0.56, 0.14, colTrim);
    }

    // Rear open structures: pickup bed / redilas wooden slats / garrafones water racks!
    if (isPickup) {
      const bedZ0 = -hd + 0.08, bedZ1 = cabBackZ;
      const bedLen = bedZ1 - bedZ0;
      const bedZc = (bedZ0 + bedZ1) * 0.5;
      mbT.addBox(0, sillBase + 0.28, bedZc, W * 0.88, 0.14, bedLen, colDark);
      for (const sx of [-1, 1]) {
        mbP.addBox(sx * (wBodyHalf - 0.09), (sillBase + 0.28 + beltY) * 0.5, bedZc, 0.14, beltY - sillBase - 0.16, bedLen, colMain);
        mbT.addBox(sx * (wBodyHalf - 0.09), beltY + 0.04, bedZc, 0.16, 0.04, bedLen, colDark);
        // Tubular roll bar (work/patrol pickups)
        addTubeSafe(mbC, [[sx * (wBodyHalf - 0.14), beltY + 0.04, bedZ1 - 0.12], [sx * (wBodyHalf - 0.22), roofMax - 0.04, bedZ1 - 0.14]], 0.026, 8, colDark);
        addTubeSafe(mbC, [[sx * (wBodyHalf - 0.22), roofMax - 0.04, bedZ1 - 0.14], [sx * (wBodyHalf - 0.16), beltY + 0.04, bedZ1 - 0.90]], 0.022, 8, colDark);
      }
      addTubeSafe(mbC, [[-(wBodyHalf - 0.22), roofMax - 0.04, bedZ1 - 0.14], [wBodyHalf - 0.22, roofMax - 0.04, bedZ1 - 0.14]], 0.026, 8, colDark);
      // Tailgate
      mbP.addBox(0, (sillBase + 0.30 + beltY) * 0.5, bedZ0 + 0.06, W * 0.86, beltY - sillBase - 0.20, 0.10, colMain);
      // Traffic cones in Policia Vial bed
      if (isPatrolP) {
        for (let k = -1; k <= 1; k++) {
          mbP.addCylinder(k * 0.38, sillBase + 0.36, bedZc - 0.22, 0.12, 0.03, 0.42, 10, colAccent);
          mbT.addBox(k * 0.38, sillBase + 0.37, bedZc - 0.22, 0.26, 0.03, 0.26, colDark);
        }
      }
    } else if (isRedilas) {
      const bedZ0 = -hd + 0.08, bedZ1 = cabBackZ - 0.04;
      const bedLen = bedZ1 - bedZ0;
      const bedZc = (bedZ0 + bedZ1) * 0.5;
      const deckY = rTire * 2 + 0.12;
      mbT.addBox(0, deckY, bedZc, W * 0.94, 0.10, bedLen, colWood);
      // Tall painted timber stake-bed slats (redilas!)
      for (const sx of [-1, 1]) {
        for (let st = 0; st < 5; st++) {
          const zS = lerp(bedZ0 + 0.08, bedZ1 - 0.08, st / 4);
          mbT.addBox(sx * (hw - 0.07), (deckY + H - 0.08) * 0.5, zS, 0.06, H - 0.12 - deckY, 0.07, colDark);
        }
        for (let pl = 0; pl < 6; pl++) {
          const yP = lerp(deckY + 0.14, H - 0.16, pl / 5);
          mbP.addBox(sx * (hw - 0.05), yP, bedZc, 0.04, 0.13, bedLen, pl % 2 === 0 ? colWood : colMain);
        }
      }
      for (let pl = 0; pl < 5; pl++) {
        const yP = lerp(deckY + 0.14, H - 0.24, pl / 4);
        mbP.addBox(0, yP, bedZ0 + 0.05, W * 0.92, 0.13, 0.05, colWood);
      }
      // Market produce crates stacked inside bed
      for (let r = 0; r < 2; r++) {
        for (let c = -1; c <= 1; c++) {
          mbP.addBox(c * 0.52, deckY + 0.28 + r * 0.34, bedZc + (r - 0.5) * 0.55, 0.44, 0.30, 0.48, r % 2 === 0 ? colAccent : colTrim);
        }
      }
    } else if (isWaterVan) {
      const bedZ0 = -hd + 0.08, bedZ1 = cabBackZ - 0.04;
      const bedLen = bedZ1 - bedZ0;
      const bedZc = (bedZ0 + bedZ1) * 0.5;
      const deckY = rTire * 2 + 0.06;
      mbT.addBox(0, deckY, bedZc, W * 0.92, 0.10, bedLen, colDark);
      mbP.addBox(0, (deckY + H - 0.10) * 0.5, bedZc, W * 0.22, H - 0.12 - deckY, bedLen - 0.12, colMain);
      // Horizontal bottle racks stacked with garrafones (zero-blue sage/ivory jugs!)
      for (let lvl = 0; lvl < 3; lvl++) {
        const yShelf = deckY + 0.10 + lvl * 0.46;
        mbC.addBox(0, yShelf, bedZc, W * 0.92, 0.03, bedLen - 0.04, colChrome);
        for (const sx of [-1, 1]) {
          for (let j = 0; j < 4; j++) {
            const zJ = lerp(bedZ0 + 0.36, bedZ1 - 0.36, j / 3);
            mbP.addCylinder(sx * 0.56, yShelf + 0.02, zJ, 0.145, 0.135, 0.36, 12, colJug);
            mbP.addCylinder(sx * 0.56, yShelf + 0.38, zJ, 0.045, 0.045, 0.05, 8, colAccent);
          }
        }
      }
      // Protective side safety bars
      for (const sx of [-1, 1]) {
        addTubeSafe(mbC, [[sx * (hw - 0.06), deckY + 0.52, bedZ0 + 0.1], [sx * (hw - 0.06), deckY + 0.52, bedZ1 - 0.1]], 0.018, 6, colAccent);
      }
    } else if (isCargoVan) {
      // Mobile Guitar Workshop Van: roof rack, ladder, side awning tube, rear double-door seam
      for (const sx of [-1, 1]) {
        addTubeSafe(mbC, [[sx * 0.66, roofMax + 0.05, -hd + 0.35], [sx * 0.66, roofMax + 0.05, hd * 0.25]], 0.018, 8, colChrome);
      }
      for (let b = 0; b < 5; b++) {
        const zb = lerp(-hd + 0.45, hd * 0.18, b / 4);
        mbC.addBox(0, roofMax + 0.05, zb, 1.36, 0.03, 0.04, colChrome);
      }
      mbC.addBox(0, beltY + 0.10, -hd + 0.02, 0.03, 1.45, 0.03, colDark);
      mbP.addBox(hw - 0.02, roofMax - 0.10, -0.45, 0.09, 0.11, 2.40, colAccent);
      // Sliding door rail
      mbT.addBox(-hw + 0.03, beltY - 0.04, -0.58, 0.03, 0.04, 1.25, colDark);
    } else {
      // SUV roof rails & rear spoiler
      for (const sx of [-1, 1]) {
        addTubeSafe(mbC, [[sx * (wBodyHalf * 0.68), roofMax + 0.04, -hd + 0.38], [sx * (wBodyHalf * 0.68), roofMax + 0.04, hd * 0.12]], 0.018, 8, colDark);
      }
      mbP.addBox(0, roofMax - 0.02, -hd + 0.12, W * 0.68, 0.05, 0.18, colDark);
    }

    // Front & rear heavy bumpers + grille bars
    mbT.addBox(0, sillBase + 0.18, hd - 0.06, W * 0.90, 0.24, 0.18, colDark);
    mbT.addBox(0, sillBase + 0.18, -hd + 0.06, W * 0.90, 0.22, 0.16, colDark);
    mbT.addBox(0, beltY - 0.22, hd - 0.03, W * 0.56, 0.32, 0.06, colDark);
    for (let g = 0; g < 4; g++) {
      mbC.addBox(0, beltY - 0.34 + g * 0.08, hd - 0.01, W * 0.54, 0.022, 0.03, colChrome);
    }
    if (isPatrol) {
      for (const sx of [-1, 1]) {
        mbT.addBox(sx * 0.38, sillBase + 0.38, hd + 0.01, 0.08, 0.54, 0.12, colDark);
      }
      mbT.addBox(0, sillBase + 0.58, hd + 0.04, 0.86, 0.06, 0.06, colDark);
      mbT.addBox(0, sillBase + 0.34, hd + 0.04, 0.86, 0.06, 0.06, colDark);
      mbT.addBox(0, roofMax + 0.04, isPatrolP ? 0.38 : 0.18, 1.16, 0.05, 0.20, colDark);
    }
    if (isTaller && !isPatrol && !isCargoVan) {
      mbC.addBox(0, roofMax + 0.05, -0.25, 1.05, 0.04, 0.95, colDark);
    }
    // Dual/single exhaust
    addTubeSafe(mbC, [[-0.50, sillBase + 0.06, -hd + 0.42], [-0.50, sillBase + 0.06, -hd + 0.02]], 0.038, 12, colChrome);

    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  // 2..5. Heavy Utility Wheels resting at Y = 0.0000
  const spokes = isRedilas ? 6 : 5 + (SEED % 4);
  for (const [name, wx, wz, isLeft] of [
    ["wheel_fl", xTrack, zFront, true],
    ["wheel_fr", -xTrack, zFront, false],
    ["wheel_rl", xTrack, zRear, true],
    ["wheel_rr", -xTrack, zRear, false],
  ]) {
    const grp = scene.createMeshGroup(name);
    addFullWheel(grp, matTrim, matChrome, matPaint, name, wx, wz, rTire, wTire, isLeft, {
      segs: 36,
      spokes,
      dual: isRedilas && wz < 0,
      knobby: isPickup,
      rimRatio: isRedilas ? 0.54 : 0.58,
      colTire,
      colRim: isPatrol ? colDark : colChrome,
      colBrake: colTrim,
      colCaliper: colAccent,
    });
    nodeMap.set(name, scene.addNode({ name, mesh: grp.index, extras: { axleCenter: [wx, rTire, wz] } }));
  }

  // 6. cabin_glass
  {
    const grp = scene.createMeshGroup("cabin_glass");
    const poolG = createPrimPool(grp, matGlass, "cab_glass");
    addParametricPatch(poolG, 16, 12, (u, v) => {
      const p = evalCab(lerp(zWs0 - 0.02, zWs1 + 0.02, u), lerp(-0.33, 0.33, v));
      return [p[0], p[1] - 0.015, p[2] - 0.01];
    }, colWarm, { groundY: 0.9, aoStrength: 0.04 });
    for (const sx of [-1, 1]) {
      addParametricPatch(poolG, 18, 8, (u, v) => {
        const z1 = isCargoVan ? hd * 0.14 : zSw0;
        const p = evalCab(lerp(z1, zSw1, u), sx * lerp(0.38, 0.60, v));
        return [p[0] - sx * 0.016, p[1], p[2]];
      }, colWarm, { groundY: 0.9, aoStrength: 0.04 });
    }
    if (!isOpenRear) {
      poolG.get(120).addBox(0, (beltY + roofMax) * 0.5, -hd + 0.025, W * 0.72, (roofMax - beltY) * 0.72, 0.02, colWarm, { aoStrength: 0.04 });
    } else {
      poolG.get(120).addBox(0, (beltY + roofMax) * 0.5, cabBackZ - 0.01, W * 0.70, (roofMax - beltY) * 0.68, 0.02, colWarm, { aoStrength: 0.04 });
    }
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  // 7. lights_and_trim (STRICT ZERO-BLUE! Patrol lightbar uses warm amber/red/ivory!)
  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const poolL = createPrimPool(grp, matLights, "utility_lamps");
    const poolC = createPrimPool(grp, matChrome, "utility_bezels");
    const mbL = poolL.get(2800);
    const mbC = poolC.get(2000);
    const hlY = beltY - 0.16;
    for (const sx of [-1, 1]) {
      mbC.addBox(sx * (hw - 0.28), hlY, hd - 0.03, 0.28, 0.16, 0.06, colChrome);
      mbL.addBox(sx * (hw - 0.27), hlY + 0.02, hd - 0.01, 0.22, 0.10, 0.04, colWarm, { aoStrength: 0.01 });
      mbL.addBox(sx * (hw - 0.27), hlY - 0.06, hd - 0.01, 0.18, 0.045, 0.04, colAmber, { aoStrength: 0.01 });
      mbL.addBox(sx * (hw - 0.34), sillBase + 0.20, hd - 0.01, 0.11, 0.07, 0.04, colAmber, { aoStrength: 0.01 });
      // Rear vertical taillight bars
      mbL.addBox(sx * (hw - 0.16), beltY - 0.08, -hd + 0.02, 0.12, 0.32, 0.05, colRuby, { aoStrength: 0.01 });
      mbL.addBox(sx * (hw - 0.16), beltY - 0.16, -hd + 0.01, 0.10, 0.08, 0.05, colAmber, { aoStrength: 0.01 });
    }
    // Roof amber clearance markers on trucks/vans
    if (isVan || isRedilas || isPickup) {
      for (const mx of [-0.44, -0.22, 0, 0.22, 0.44]) {
        mbL.addSphere(mx, roofMax + 0.02, isVan ? hd * 0.44 : hd * 0.38, 0.026, 0.018, 0.026, 6, 8, colAmber, { aoStrength: 0.01 });
      }
    }
    if (isPatrol) {
      const barZ = isPatrolP ? 0.38 : 0.18;
      mbL.addBox(-0.36, roofMax + 0.09, barZ, 0.34, 0.075, 0.17, colRuby, { aoStrength: 0.01 });
      mbL.addBox(0.0, roofMax + 0.09, barZ, 0.30, 0.075, 0.17, colWarm, { aoStrength: 0.01 });
      mbL.addBox(0.36, roofMax + 0.09, barZ, 0.34, 0.075, 0.17, colAmber, { aoStrength: 0.01 });
    }
    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  finalizeScene(scene, entry, nodeMap, outGlb, outManifest);
}
buildVehicle();
