#!/usr/bin/env node
/**
 * Wave-8 Props Kitbash Builder: P42
 * Kit Puestos Callejeros Tacos Tortas Tejuino y Elotes (Guadalajara)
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
const SHARD_ID = "P42";
const BUILDER_NAME = "build_P42.mjs";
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
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);

  const gridPts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivP = Math.max(0, iv - 1);
    const ivN = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuP = Math.max(0, iu - 1);
      const iuN = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuP];
      const pu1 = gridPts[iv * (nu + 1) + iuN];
      const pv0 = gridPts[ivP * (nu + 1) + iu];
      const pv1 = gridPts[ivN * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 1.8));
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.04 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.06));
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
      if (!flip) mb.addQuad(a, b, c, d);
      else mb.addQuad(a, d, c, b);
    }
  }
}

function addLatheAxis(pool, cx, cy, cz, axis, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(6, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const flip = Boolean(opts.flip);

  for (let s = 0; s < profile.length - 1; s++) {
    const [a0, r0] = profile[s];
    const [a1, r1] = profile[s + 1];
    const da = a1 - a0;
    const dr = r1 - r0;
    const segLen = Math.hypot(da, dr);
    if (segLen < 1e-7) continue;

    let naBase = -dr / segLen;
    let nrBase = da / segLen;
    if (flip) {
      naBase = -naBase;
      nrBase = -nrBase;
    }

    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (a0 + a1) * 0.5) : rgbaOrFn;
    const emitRing = (aOff, r) => {
      const start = mb.vertexCount;
      for (let i = 0; i <= nSeg; i++) {
        const ang = (TAU * i) / nSeg;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        let x, y, z, nx, ny, nz;
        if (axis === "x") {
          x = cx + aOff; y = cy + r * sa; z = cz + r * ca;
          nx = naBase; ny = nrBase * sa; nz = nrBase * ca;
        } else {
          x = cx + r * ca; y = cy + r * sa; z = cz + aOff;
          nx = nrBase * ca; ny = nrBase * sa; nz = naBase;
        }
        const h = Math.max(0, y - groundY);
        const f = clamp((1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 1.4)), 0.30, 1.05);
        mb.addVertex(x, y, z, nx, ny, nz, i / nSeg, s / profile.length, shadeColor(baseCol, f));
      }
      return start;
    };

    const s0 = emitRing(a0, r0);
    const s1 = emitRing(a1, r1);
    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (!flip) {
        if (deg0) mb.addTriangle(s0 + i, s1 + i, s1 + i + 1);
        else if (deg1) mb.addTriangle(s0 + i, s1 + i, s0 + i + 1);
        else mb.addQuad(s0 + i, s1 + i, s1 + i + 1, s0 + i + 1);
      } else {
        if (deg0) mb.addTriangle(s0 + i, s1 + i + 1, s1 + i);
        else if (deg1) mb.addTriangle(s0 + i, s0 + i + 1, s1 + i);
        else mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
      }
    }
  }
}

function addBeveledSlab(pool, cx, y0, cz, sx, sy, sz, bevel, rgba, opts = {}) {
  const mb = pool.get(96);
  const bx = Math.min(bevel, sx * 0.25);
  const bz = Math.min(bevel, sz * 0.25);
  const bh = Math.min(bevel * 0.8, sy * 0.45);
  const yTop = y0 + sy;
  const yMid = yTop - bh;
  const hx = sx * 0.5;
  const hz = sz * 0.5;
  const ix = hx - bx;
  const iz = hz - bz;

  // Lower vertical wall box up to yMid
  mb.addBox(cx, y0 + (yMid - y0) * 0.5, cz, sx, yMid - y0, sz, rgba, { ...opts, skipBottom: false });
  // Top horizontal inset cap
  mb.addFlatQuad(
    [cx - ix, yTop, cz + iz],
    [cx + ix, yTop, cz + iz],
    [cx + ix, yTop, cz - iz],
    [cx - ix, yTop, cz - iz],
    shadeColor(rgba, 1.03),
    opts
  );
  // 4 sloped bevel chamfers
  const bCol = shadeColor(rgba, 0.96);
  mb.addFlatQuad([cx - hx, yMid, cz + hz], [cx + hx, yMid, cz + hz], [cx + ix, yTop, cz + iz], [cx - ix, yTop, cz + iz], bCol, opts);
  mb.addFlatQuad([cx + hx, yMid, cz - hz], [cx - hx, yMid, cz - hz], [cx - ix, yTop, cz - iz], [cx + ix, yTop, cz - iz], bCol, opts);
  mb.addFlatQuad([cx + hx, yMid, cz + hz], [cx + hx, yMid, cz - hz], [cx + ix, yTop, cz - iz], [cx + ix, yTop, cz + iz], bCol, opts);
  mb.addFlatQuad([cx - hx, yMid, cz - hz], [cx - hx, yMid, cz + hz], [cx - ix, yTop, cz + iz], [cx - ix, yTop, cz - iz], bCol, opts);
}

function addOrientedBeam(pool, p0, p1, halfW, halfH, rgba, opts = {}) {
  const mb = pool.get(32);
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) return;
  const dir = [dx / len, dy / len, dz / len];
  const ref = Math.abs(dir[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  const side = norm3(...cross3(dir[0], dir[1], dir[2], ref[0], ref[1], ref[2]));
  const up = norm3(...cross3(side[0], side[1], side[2], dir[0], dir[1], dir[2]));

  const pt = (p, s, u) => [
    p[0] + side[0] * s * halfW + up[0] * u * halfH,
    p[1] + side[1] * s * halfW + up[1] * u * halfH,
    p[2] + side[2] * s * halfW + up[2] * u * halfH,
  ];
  const a0 = pt(p0, -1, -1), a1 = pt(p0, 1, -1), a2 = pt(p0, 1, 1), a3 = pt(p0, -1, 1);
  const b0 = pt(p1, -1, -1), b1 = pt(p1, 1, -1), b2 = pt(p1, 1, 1), b3 = pt(p1, -1, 1);
  mb.addFlatQuad(a0, b0, b1, a1, rgba, opts);
  mb.addFlatQuad(a1, b1, b2, a2, shadeColor(rgba, 0.96), opts);
  mb.addFlatQuad(a2, b2, b3, a3, shadeColor(rgba, 1.04), opts);
  mb.addFlatQuad(a3, b3, b0, a0, shadeColor(rgba, 0.93), opts);
  mb.addFlatQuad(a3, a0, a1, a2, shadeColor(rgba, 0.88), opts);
  mb.addFlatQuad(b0, b3, b2, b1, shadeColor(rgba, 0.88), opts);
}

function addWagonWheel(poolMetal, poolRubber, cx, cy, cz, axis, rOuter, tireHalfW, spokeCount, colRim, colTire, groundY) {
  const tireProf = [
    [-tireHalfW * 0.95, rOuter * 0.83],
    [-tireHalfW, rOuter * 0.92],
    [-tireHalfW * 0.72, rOuter],
    [tireHalfW * 0.72, rOuter],
    [tireHalfW, rOuter * 0.92],
    [tireHalfW * 0.95, rOuter * 0.83],
    [-tireHalfW * 0.95, rOuter * 0.83],
  ];
  addLatheAxis(poolRubber, cx, cy, cz, axis, tireProf, 24, colTire, { groundY });

  const rimProf = [
    [-tireHalfW * 0.65, rOuter * 0.74],
    [-tireHalfW * 0.65, rOuter * 0.84],
    [tireHalfW * 0.65, rOuter * 0.84],
    [tireHalfW * 0.65, rOuter * 0.74],
    [-tireHalfW * 0.65, rOuter * 0.74],
  ];
  addLatheAxis(poolMetal, cx, cy, cz, axis, rimProf, 24, colRim, { groundY });

  const hubProf = [
    [-tireHalfW * 1.15, 0.0],
    [-tireHalfW * 1.15, rOuter * 0.16],
    [tireHalfW * 1.15, rOuter * 0.16],
    [tireHalfW * 1.15, 0.0],
  ];
  addLatheAxis(poolMetal, cx, cy, cz, axis, hubProf, 14, shadeColor(colRim, 0.92), { groundY });

  const mb = poolMetal.get(spokeCount * 36);
  for (let i = 0; i < spokeCount; i++) {
    const a = (TAU * i) / spokeCount;
    const ca = Math.cos(a), sa = Math.sin(a);
    const p0 = axis === "x"
      ? [cx, cy + rOuter * 0.15 * sa, cz + rOuter * 0.15 * ca]
      : [cx + rOuter * 0.15 * ca, cy + rOuter * 0.15 * sa, cz];
    const p1 = axis === "x"
      ? [cx, cy + rOuter * 0.76 * sa, cz + rOuter * 0.76 * ca]
      : [cx + rOuter * 0.76 * ca, cy + rOuter * 0.76 * sa, cz];
    mb.addTube([p0, p1], Math.max(0.006, rOuter * 0.032), 6, colRim, { groundY });
  }
}

function addBancoStool(poolMetal, poolSeat, cx, y0, cz, seatCol, metalCol, yaw = 0) {
  const seatY = y0 + 0.46;
  const mbS = poolSeat.get(160);
  const mbM = poolMetal.get(280);

  // Molded round seat cushion with slight lip
  mbS.addLathe(cx, seatY - 0.035, cz, [
    [0.0, 0.0], [0.145, 0.0], [0.168, 0.014], [0.168, 0.048], [0.148, 0.062], [0.0, 0.066],
  ], 16, seatCol, { groundY: y0 });

  // 4 splayed tubular legs + rubber feet
  for (let k = 0; k < 4; k++) {
    const a = yaw + (TAU * k) / 4 + Math.PI * 0.25;
    const ca = Math.cos(a), sa = Math.sin(a);
    const pTop = [cx + 0.115 * ca, seatY - 0.025, cz + 0.115 * sa];
    const pBot = [cx + 0.195 * ca, y0 + 0.008, cz + 0.195 * sa];
    mbM.addTube([pTop, pBot], 0.012, 6, metalCol, { groundY: y0 });
    mbS.addCylinder(pBot[0], y0, pBot[2], 0.016, 0.014, 0.024, 8, shadeColor(metalCol, 0.45), { groundY: y0 });
  }
  // Welded circular footrest ring
  mbM.addRing(cx, y0 + 0.16, cz, 0.148, 0.168, 0.018, 16, metalCol, { groundY: y0 });
}

function addCanopyLona(poolFab, poolMetal, cx, cz, yEave, wX, dZ, ridgeH, colA, colB, colMetal, groundY) {
  const halfX = wX * 0.5;
  const halfZ = dZ * 0.5;
  const mbM = poolMetal.get(520);

  // 4 corner steel tubular masts + top perimeter eaves + center ridge pole + knee braces
  const corners = [
    [-halfX + 0.18, -halfZ + 0.18],
    [halfX - 0.18, -halfZ + 0.18],
    [halfX - 0.18, halfZ - 0.18],
    [-halfX + 0.18, halfZ - 0.18],
  ];
  for (const [ox, oz] of corners) {
    mbM.addCylinder(cx + ox, groundY, cz + oz, 0.032, 0.028, yEave - groundY, 10, colMetal, { groundY });
    mbM.addCylinder(cx + ox, groundY, cz + oz, 0.088, 0.082, 0.026, 10, shadeColor(colMetal, 0.72), { groundY });
  }
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    mbM.addTube([[cx + a[0], yEave - 0.04, cz + a[1]], [cx + b[0], yEave - 0.04, cz + b[1]]], 0.022, 6, colMetal, { groundY });
    // Diagonal corner gusset braces
    const sx = Math.sign(a[0]);
    const sz = Math.sign(a[1]);
    mbM.addTube([[cx + a[0], yEave - 0.42, cz + a[1]], [cx + a[0] - sx * 0.42, yEave - 0.04, cz + a[1]]], 0.015, 6, colMetal, { groundY });
    mbM.addTube([[cx + a[0], yEave - 0.42, cz + a[1]], [cx + a[0], yEave - 0.04, cz + a[1] - sz * 0.42]], 0.015, 6, colMetal, { groundY });
  }
  // Pitched ridge beam & rafters
  const yRidge = yEave + ridgeH;
  mbM.addTube([[cx - halfX, yRidge - 0.04, cz], [cx + halfX, yRidge - 0.04, cz]], 0.024, 8, colMetal, { groundY });
  for (const tx of [-halfX + 0.18, 0, halfX - 0.18]) {
    mbM.addTube([[cx + tx, yEave - 0.04, cz - halfZ + 0.18], [cx + tx, yRidge - 0.04, cz]], 0.018, 6, colMetal, { groundY });
    mbM.addTube([[cx + tx, yEave - 0.04, cz + halfZ - 0.18], [cx + tx, yRidge - 0.04, cz]], 0.018, 6, colMetal, { groundY });
  }

  // Striped lona pitched roof with subtle fabric sag between rafters
  addParametricPatch(
    poolFab,
    24,
    12,
    (u, v) => {
      const lx = (u - 0.5) * (wX + 0.36);
      const lz = (v - 0.5) * (dZ + 0.36);
      const ridgeT = 1.0 - Math.abs(v - 0.5) * 2.0;
      const rafterSag = Math.abs(Math.sin(u * Math.PI * 2.0)) * 0.032 * (1.0 - ridgeT * 0.4);
      const y = yEave + ridgeH * ridgeT - rafterSag + 0.02;
      return [cx + lx, y, cz + lz];
    },
    (u, v) => {
      const stripe = Math.floor(u * 12) % 2 === 0;
      return stripe ? colA : colB;
    },
    { groundY, uvScaleU: 4, uvScaleV: 2 }
  );

  // Scalloped hanging valance drapes on all 4 sides
  const valanceDrop = 0.24;
  const ovX = halfX + 0.18;
  const ovZ = halfZ + 0.18;
  const sides = [
    { len: wX + 0.36, n: 18, fn: (u, v) => [cx - ovX + u * (wX + 0.36), yEave + 0.02 - v * (valanceDrop + 0.065 * Math.abs(Math.sin(u * Math.PI * 10))), cz + ovZ] },
    { len: wX + 0.36, n: 18, fn: (u, v) => [cx + ovX - u * (wX + 0.36), yEave + 0.02 - v * (valanceDrop + 0.065 * Math.abs(Math.sin(u * Math.PI * 10))), cz - ovZ] },
    { len: dZ + 0.36, n: 14, fn: (u, v) => [cx + ovX, yEave + 0.02 - v * (valanceDrop + 0.065 * Math.abs(Math.sin(u * Math.PI * 8))), cz + ovZ - u * (dZ + 0.36)] },
    { len: dZ + 0.36, n: 14, fn: (u, v) => [cx - ovX, yEave + 0.02 - v * (valanceDrop + 0.065 * Math.abs(Math.sin(u * Math.PI * 8))), cz - ovZ + u * (dZ + 0.36)] },
  ];
  for (const s of sides) {
    addParametricPatch(
      poolFab,
      s.n,
      3,
      (u, v) => {
        const p = s.fn(u, v);
        const flutter = v * 0.015 * Math.sin(u * TAU * 4);
        return [p[0], p[1], p[2] + flutter];
      },
      (u) => (Math.floor(u * 12) % 2 === 0 ? colA : colB),
      { groundY, aoStrength: 0.25 }
    );
  }
}

function addPatioUmbrella(poolFab, poolMetal, cx, y0, cz, yCanopyEdge, radius, colA, colB, colMetal) {
  const mbM = poolMetal.get(380);
  const topY = yCanopyEdge + 0.56;
  // Base plate & shaft
  mbM.addCylinder(cx, y0, cz, 0.24, 0.20, 0.06, 16, shadeColor(colMetal, 0.68), { groundY: y0 });
  mbM.addCylinder(cx, y0 + 0.06, cz, 0.030, 0.028, topY - y0 - 0.04, 12, colMetal, { groundY: y0 });
  mbM.addSphere(cx, topY + 0.04, cz, 0.055, 0.048, 0.055, 8, 12, shadeColor(colA, 1.05), { groundY: y0 });

  // Crank housing & 8 radial support ribs
  const hubY = yCanopyEdge - 0.28;
  mbM.addCylinder(cx, hubY - 0.05, cz, 0.056, 0.056, 0.10, 12, shadeColor(colMetal, 0.8), { groundY: y0 });
  const ribs = 8;
  for (let i = 0; i < ribs; i++) {
    const a = (TAU * i) / ribs;
    const ex = cx + Math.cos(a) * radius * 0.96;
    const ez = cz + Math.sin(a) * radius * 0.96;
    const mx = cx + Math.cos(a) * radius * 0.45;
    const mz = cz + Math.sin(a) * radius * 0.45;
    mbM.addTube([[cx, topY - 0.04, cz], [mx, yCanopyEdge + 0.30, mz], [ex, yCanopyEdge, ez]], 0.011, 6, colMetal, { groundY: y0 });
    mbM.addTube([[cx, hubY, cz], [mx, yCanopyEdge + 0.28, mz]], 0.009, 5, colMetal, { groundY: y0 });
  }

  // Octagonal domed canopy surface (v starts at 0.025 under finial cap to avoid zero-area pole triangles)
  addParametricPatch(
    poolFab,
    24,
    8,
    (u, v) => {
      const ang = u * TAU;
      const sector = Math.floor(u * ribs);
      const localU = u * ribs - sector;
      const scallop = 0.02 + 0.04 * Math.sin(localU * Math.PI);
      const octR = 0.92 + 0.08 * Math.abs(Math.cos(ribs * 0.5 * ang));
      const vr = 0.025 + v * 0.975;
      const r = vr * radius * octR;
      const archY = topY - Math.pow(vr, 1.38) * (topY - yCanopyEdge) - (vr > 0.88 ? (vr - 0.88) * 1.45 + scallop * 0.4 : 0);
      return [cx + Math.cos(ang) * r, archY, cz + Math.sin(ang) * r];
    },
    (u) => (Math.floor(u * ribs) % 2 === 0 ? colA : colB),
    { groundY: y0, uvScaleU: 6, uvScaleV: 2 }
  );

  // Hanging scalloped valence ring
  addParametricPatch(
    poolFab,
    24,
    2,
    (u, v) => {
      const ang = u * TAU;
      const localU = (u * ribs) % 1;
      const drop = 0.16 + 0.06 * Math.sin(localU * Math.PI);
      const r = radius * (0.93 + 0.06 * Math.abs(Math.cos(ribs * 0.5 * ang)));
      return [cx + Math.cos(ang) * r, yCanopyEdge - v * drop, cz + Math.sin(ang) * r];
    },
    (u) => (Math.floor(u * ribs) % 2 === 0 ? colA : colB),
    { groundY: y0, aoStrength: 0.24 }
  );
}

function buildP42() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("P42_Kit_Puestos_Callejeros_GDL");

  // PBR Materials (Zero-Blue OLED Warm Palette)
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Plinto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matTerracotta = scene.addMaterial("Azulejo_Terracota_Y_Madera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
    doubleSided: true,
  });
  const matLona = scene.addMaterial("Lona_Rayada_Mercado_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
    doubleSided: true,
  });
  const matStainless = scene.addMaterial("Acero_Inoxidable_Puestos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
    doubleSided: true,
  });
  const matBrass = scene.addMaterial("Bronce_Cobre_Herrajes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matFoodRubber = scene.addMaterial("Alimentos_Hule_Y_Sillas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Focos_Ambar_OLED", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.60, 0.16],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json: ["#E6C79C","#C8643C","#9E3B2B","#4B3E35","#2D6A4F","#FFB74D"]
  const colSand = hexToLinear("#E6C79C");
  const colConcrete = hexToLinear("#D5C7B2");
  const colConcreteDark = hexToLinear("#9D9081");
  const colTerra = hexToLinear("#C8643C");
  const colBrickRed = hexToLinear("#9E3B2B");
  const colEspresso = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colCream = hexToLinear("#F5ECE0");
  const colSteel = hexToLinear("#D6D2CC");
  const colSteelDark = hexToLinear("#56524E");
  const colTire = hexToLinear("#23201D");
  const colCopper = hexToLinear("#C97B42");
  const colPineapple = hexToLinear("#E6A832");
  const colLime = hexToLinear("#588B44");
  const colOrange = hexToLinear("#FF6B00");

  // Layout grid (strictly inside 18 x 3.2 x 16 m, base at Y=0.000, plinth top at Y=0.160):
  const PLINTH_Y = 0.16;
  const bays = [
    { key: "tacos", cx: -4.4, cz: -3.7, w: 6.8, d: 5.4 },
    { key: "tortas", cx: 4.4, cz: -3.7, w: 6.8, d: 5.4 },
    { key: "tejuino", cx: -4.4, cz: 3.7, w: 6.8, d: 5.4 },
    { key: "elotes", cx: 4.4, cz: 3.7, w: 6.8, d: 5.4 },
  ];

  const nodeMap = new Map();

  // =========================================================================
  // 1. Module_F_Curb_Or_Base_Plinth (0.16 m raised beveled concrete sidewalk plinths)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_F_Curb_Or_Base_Plinth");
    const poolConc = createPrimPool(grp, matConcrete, "plinth_concrete");
    const poolTerra = createPrimPool(grp, matTerracotta, "plinth_tactile");
    const poolIron = createPrimPool(grp, matStainless, "plinth_grates");

    // 4 modular 0.16 m raised beveled sidewalk plinth islands resting cleanly at Y=0.0000
    for (let bi = 0; bi < bays.length; bi++) {
      const b = bays[bi];
      addBeveledSlab(poolConc, b.cx, 0.0, b.cz, b.w, PLINTH_Y, b.d, 0.06, colConcrete, { groundY: 0.0 });

      // Sidewalk expansion joints & checkered tile relief along edges
      const mbC = poolConc.get(180);
      for (let ix = -2; ix <= 2; ix++) {
        mbC.addBox(b.cx + ix * 1.15, PLINTH_Y + 0.005, b.cz, 0.035, 0.01, b.d - 0.16, colConcreteDark, { groundY: 0.0 });
      }
      for (let iz = -1; iz <= 1; iz++) {
        mbC.addBox(b.cx, PLINTH_Y + 0.005, b.cz + iz * 1.5, b.w - 0.16, 0.01, 0.035, colConcreteDark, { groundY: 0.0 });
      }

      // Corner ochre tactile warning pads + dome blisters facing center cross walkway
      const faceZ = b.cz < 0 ? b.cz + b.d * 0.5 - 0.34 : b.cz - b.d * 0.5 + 0.34;
      const mbT = poolTerra.get(500);
      mbT.addBox(b.cx, PLINTH_Y + 0.006, faceZ, 2.2, 0.012, 0.42, shadeColor(colAmber, 0.90), { groundY: 0.0 });
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          mbT.addCylinder(b.cx + dx * 0.18, PLINTH_Y + 0.012, faceZ + dz * 0.12, 0.028, 0.018, 0.014, 6, colAmber, { groundY: 0.0 });
        }
      }

      // Cast-iron perimeter drainage grate slot on each plinth
      const drainZ = b.cz < 0 ? b.cz - b.d * 0.5 + 0.30 : b.cz + b.d * 0.5 - 0.30;
      const mbG = poolIron.get(160);
      mbG.addBox(b.cx + 1.8, PLINTH_Y + 0.006, drainZ, 1.15, 0.012, 0.24, colSteelDark, { groundY: 0.0 });
      for (let s = -4; s <= 4; s++) {
        mbG.addBox(b.cx + 1.8 + s * 0.115, PLINTH_Y + 0.015, drainZ, 0.03, 0.014, 0.20, colSteel, { groundY: 0.0 });
      }

      // 4 perimeter bollards at outer corner zones resting at Y=0.160
      const bxOff = b.w * 0.5 - 0.42;
      const bzOff = b.d * 0.5 - 0.42;
      for (const sx of [-1, 1]) {
        const mbB = poolIron.get(220);
        const px = b.cx + sx * bxOff;
        const pz = b.cz + (b.cz < 0 ? bzOff : -bzOff);
        mbB.addLathe(px, PLINTH_Y, pz, [
          [0.095, 0.0], [0.095, 0.04], [0.068, 0.06], [0.062, 0.72],
          [0.070, 0.74], [0.070, 0.80], [0.058, 0.86], [0.0, 0.885],
        ], 12, colEspresso, { groundY: PLINTH_Y });
      }
    }

    // Subtle recessed center cross-walkway concrete apron runner pads (top 0.025m, bottom 0.000m)
    const mbAp = poolConc.get(200);
    mbAp.addBox(0, 0.012, 0, 15.8, 0.024, 1.45, shadeColor(colConcreteDark, 0.92), { groundY: 0.0 });
    mbAp.addBox(0, 0.012, 0, 1.45, 0.024, 12.8, shadeColor(colConcreteDark, 0.92), { groundY: 0.0 });
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      mbAp.addBox(i * 1.9, 0.026, 0, 0.65, 0.012, 0.14, colSand, { groundY: 0.0 });
      mbAp.addBox(0, 0.026, i * 1.55, 0.14, 0.012, 0.58, colSand, { groundY: 0.0 });
    }

    nodeMap.set("Module_F_Curb_Or_Base_Plinth", scene.addNode({ name: "Module_F_Curb_Or_Base_Plinth", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Module_A_Primary_Asset (Puesto de Tacos w/ Trompo & Puesto de Tortas Ahogadas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_A_Primary_Asset");
    const poolSt = createPrimPool(grp, matStainless, "primary_stainless");
    const poolTi = createPrimPool(grp, matTerracotta, "primary_tile_wood");
    const poolFd = createPrimPool(grp, matFoodRubber, "primary_food");
    const poolBr = createPrimPool(grp, matBrass, "primary_brass");

    // --- BAY NW: TACOS AL PASTOR STALL ---
    {
      const cx = bays[0].cx;
      const cz = bays[0].cz - 0.35;
      const w = 3.55;
      const d = 1.15;
      const h = 0.92;
      const mbSt = poolSt.get(420);
      const mbTi = poolTi.get(600);

      // Stainless steel base kickplate & chassis cabinet
      mbSt.addBox(cx, PLINTH_Y + 0.05, cz, w - 0.08, 0.10, d - 0.08, colSteelDark, { groundY: PLINTH_Y });
      mbSt.addBox(cx, PLINTH_Y + h * 0.5 + 0.04, cz, w, h - 0.08, d, colSteel, { groundY: PLINTH_Y });
      // Countertop overhang with rolled front lip + customer folding tray ledge (+Z)
      addBeveledSlab(poolSt, cx, PLINTH_Y + h, cz, w + 0.14, 0.055, d + 0.18, 0.015, colSteel, { groundY: PLINTH_Y });
      mbSt.addBox(cx, PLINTH_Y + 0.80, cz + d * 0.5 + 0.20, w - 0.18, 0.036, 0.34, colSteel, { groundY: PLINTH_Y });
      for (const lx of [-1.2, 0.0, 1.2]) {
        mbSt.addTube([[cx + lx, PLINTH_Y + 0.56, cz + d * 0.5], [cx + lx, PLINTH_Y + 0.78, cz + d * 0.5 + 0.30]], 0.014, 6, colSteelDark, { groundY: PLINTH_Y });
      }

      // Decorative front terracotta & cream ceramic tiles (individual relief courses)
      const cols = 14, rows = 4;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const tx = cx - w * 0.5 + 0.16 + (c + 0.5) * ((w - 0.32) / cols);
          const ty = PLINTH_Y + 0.18 + r * 0.155;
          const tileCol = (r + c) % 3 === 0 ? colBrickRed : (r + c) % 2 === 0 ? colTerra : colCream;
          mbTi.addBox(tx, ty, cz + d * 0.5 + 0.016, 0.20, 0.135, 0.028, tileCol, { groundY: PLINTH_Y });
        }
      }

      // Side sneeze-guard stainless divider & plancha griddle hood
      mbSt.addBox(cx - 0.35, PLINTH_Y + h + 0.08, cz - 0.06, 1.18, 0.05, 0.78, colSteelDark, { groundY: PLINTH_Y });
      mbSt.addBox(cx - 0.35, PLINTH_Y + h + 0.12, cz - 0.06, 1.08, 0.03, 0.68, colEspresso, { groundY: PLINTH_Y });

      // Iconic vertical AL PASTOR TROMPO burner assembly at right end of counter!
      const tx = cx + 1.08;
      const tz = cz - 0.06;
      const ty0 = PLINTH_Y + h + 0.055;
      mbSt.addCylinder(tx, ty0, tz, 0.24, 0.20, 0.08, 20, colSteel, { groundY: PLINTH_Y });
      // Back curved stainless heat reflector shield behind spit
      addParametricPatch(poolSt, 14, 6, (u, v) => {
        const a = Math.PI + (u - 0.5) * Math.PI * 0.92;
        return [tx + Math.cos(a) * 0.25, ty0 + 0.08 + v * 0.78, tz + Math.sin(a) * 0.25];
      }, colSteel, { groundY: PLINTH_Y });
      // Vertical ceramic burner rods
      for (const ba of [-0.45, 0, 0.45]) {
        poolBr.get(64).addBox(tx + Math.sin(ba) * 0.22, ty0 + 0.44, tz - Math.cos(ba) * 0.22, 0.06, 0.58, 0.03, colOrange, { yaw: -ba, groundY: PLINTH_Y });
      }
      // Central stainless spit skewer + layered sculpted al pastor meat cone + pineapple crown!
      mbSt.addCylinder(tx, ty0 + 0.08, tz, 0.015, 0.015, 0.90, 10, colSteel, { groundY: PLINTH_Y });
      const mbFd = poolFd.get(600);
      mbFd.addLathe(tx, ty0 + 0.12, tz, [
        [0.05, 0.0], [0.10, 0.04], [0.115, 0.10], [0.14, 0.16], [0.135, 0.22],
        [0.165, 0.28], [0.160, 0.34], [0.185, 0.40], [0.175, 0.46], [0.195, 0.52],
        [0.180, 0.58], [0.135, 0.62], [0.06, 0.64], [0.0, 0.64],
      ], 20, colTerra, { groundY: PLINTH_Y });
      // Peeled golden pineapple crowned on top of trompo
      mbFd.addLathe(tx, ty0 + 0.75, tz, [
        [0.0, 0.0], [0.078, 0.018], [0.092, 0.055], [0.082, 0.095], [0.055, 0.118], [0.0, 0.124],
      ], 14, colPineapple, { groundY: PLINTH_Y });
      for (let li = 0; li < 6; li++) {
        const a = (TAU * li) / 6;
        mbFd.addBox(tx + Math.cos(a) * 0.03, ty0 + 0.89, tz + Math.sin(a) * 0.03, 0.025, 0.08, 0.014, colJade, { yaw: a, groundY: PLINTH_Y });
      }
      // Side recessed round meat pot / steamer for birria & cabeza
      mbSt.addLathe(cx - 1.25, PLINTH_Y + h + 0.055, cz - 0.05, [
        [0.0, 0.0], [0.22, 0.0], [0.24, 0.24], [0.26, 0.26], [0.22, 0.26], [0.21, 0.05], [0.0, 0.05],
      ], 18, colSteel, { groundY: PLINTH_Y });

      // Propane LP gas tank beside stall with regulator valve & copper hose
      const gx = cx + 2.15;
      const gz = cz - 0.22;
      mbSt.addLathe(gx, PLINTH_Y, gz, [
        [0.145, 0.0], [0.165, 0.06], [0.165, 0.44], [0.145, 0.52], [0.085, 0.56],
        [0.042, 0.57], [0.042, 0.63], [0.11, 0.64], [0.11, 0.72], [0.095, 0.72], [0.095, 0.66],
      ], 18, colSand, { groundY: PLINTH_Y });
      poolBr.get(96).addTube([[gx, PLINTH_Y + 0.64, gz], [gx - 0.16, PLINTH_Y + 0.70, gz + 0.04], [cx + w * 0.5 - 0.08, PLINTH_Y + 0.58, cz]], 0.010, 6, colCopper, { groundY: PLINTH_Y });
    }

    // --- BAY NE: TORTAS AHOGADAS STALL ---
    {
      const cx = bays[1].cx;
      const cz = bays[1].cz - 0.35;
      const w = 3.60;
      const d = 1.18;
      const h = 0.94;
      const mbSt = poolSt.get(380);
      const mbTi = poolTi.get(640);
      const mbFd = poolFd.get(520);

      // Cabinet base + recessed wooden framing + tiled front face
      mbTi.addBox(cx, PLINTH_Y + h * 0.5, cz, w, h, d, colEspresso, { groundY: PLINTH_Y });
      addBeveledSlab(poolSt, cx, PLINTH_Y + h, cz, w + 0.16, 0.055, d + 0.18, 0.016, colSteel, { groundY: PLINTH_Y });
      // Alternating emerald-green / cream Guadalajara talavera-inspired tile front
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 14; c++) {
          const tx = cx - w * 0.5 + 0.18 + (c + 0.5) * ((w - 0.36) / 14);
          const ty = PLINTH_Y + 0.19 + r * 0.16;
          const tileC = (r + c) % 2 === 0 ? colJade : colCream;
          mbTi.addBox(tx, ty, cz + d * 0.5 + 0.018, 0.195, 0.14, 0.028, tileC, { groundY: PLINTH_Y });
        }
      }
      // Customer serving ledge shelf + side brass rail posts
      mbTi.addBox(cx, PLINTH_Y + 0.80, cz + d * 0.5 + 0.22, w - 0.12, 0.04, 0.36, shadeColor(colSand, 0.92), { groundY: PLINTH_Y });

      // 3 iconic glazed clay CAZUELA pots for salsa de jitomate, chile de árbol, and carnitas
      const potX = [cx - 1.10, cx - 0.35, cx + 0.40];
      const potColors = [colTerra, colBrickRed, colEspresso];
      for (let p = 0; p < 3; p++) {
        const px = potX[p];
        const py = PLINTH_Y + h + 0.055;
        mbTi.addLathe(px, py, cz - 0.04, [
          [0.0, 0.0], [0.16, 0.0], [0.24, 0.07], [0.25, 0.18], [0.22, 0.24],
          [0.255, 0.26], [0.215, 0.265], [0.20, 0.18], [0.0, 0.18],
        ], 20, potColors[p], { groundY: PLINTH_Y });
        // Rich simmering sauce surface
        mbFd.addCylinder(px, py + 0.17, cz - 0.04, 0.20, 0.20, 0.02, 16, p === 0 ? colTerra : p === 1 ? colBrickRed : colAmber, { groundY: PLINTH_Y });
        // Side handles
        for (const sx of [-1, 1]) {
          mbTi.addTube([[px + sx * 0.23, py + 0.19, cz - 0.07], [px + sx * 0.28, py + 0.22, cz - 0.04], [px + sx * 0.23, py + 0.19, cz - 0.01]], 0.014, 6, potColors[p], { groundY: PLINTH_Y });
        }
      }
      // Woven basket mounded with crusty Guadalajara BIROTE salado rolls
      const bx = cx + 1.25;
      mbTi.addLathe(bx, PLINTH_Y + h + 0.055, cz - 0.04, [
        [0.0, 0.0], [0.24, 0.0], [0.32, 0.16], [0.33, 0.18], [0.29, 0.18], [0.22, 0.04], [0.0, 0.04],
      ], 16, colSand, { groundY: PLINTH_Y });
      for (let bi = 0; bi < 7; bi++) {
        const ba = (TAU * bi) / 6;
        const rx = bi === 6 ? 0 : Math.cos(ba) * 0.13;
        const rz = bi === 6 ? 0 : Math.sin(ba) * 0.13;
        const ry = bi === 6 ? 0.19 : 0.12;
        mbFd.addSphere(bx + rx, PLINTH_Y + h + 0.055 + ry, cz - 0.04 + rz, 0.095, 0.052, 0.055, 8, 12, shadeColor(colSand, 0.88 + (bi % 3) * 0.05), { groundY: PLINTH_Y });
      }
      // Side glass/steel display sneeze shield frame
      for (const sx of [-1.62, 0.0, 1.62]) {
        mbSt.addBox(cx + sx, PLINTH_Y + h + 0.30, cz + 0.38, 0.036, 0.48, 0.036, colSteel, { groundY: PLINTH_Y });
      }
      mbSt.addBox(cx, PLINTH_Y + h + 0.54, cz + 0.38, 3.28, 0.038, 0.06, colSteel, { groundY: PLINTH_Y });
    }

    nodeMap.set("Module_A_Primary_Asset", scene.addNode({ name: "Module_A_Primary_Asset", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Module_B_Corner_Or_Variant (Carrito de Tejuino & Carrito de Elotes y Esquites)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_B_Corner_Or_Variant");
    const poolSt = createPrimPool(grp, matStainless, "cart_stainless");
    const poolWood = createPrimPool(grp, matTerracotta, "cart_wood_paint");
    const poolRb = createPrimPool(grp, matFoodRubber, "cart_rubber_goods");
    const poolBr = createPrimPool(grp, matBrass, "cart_brass_copper");

    // --- BAY SW: CARRITO DE TEJUINO (Traditional Wheeled Street Cart w/ Wooden Barrel Keg) ---
    {
      const cx = bays[2].cx;
      const cz = bays[2].cz;
      const rBig = 0.32;
      const rSmall = 0.14;
      const deckY = PLINTH_Y + 0.52;

      // Two large spoked wagon wheels (axle along Z, running East-West at X = cx - 0.55)
      addWagonWheel(poolSt, poolRb, cx - 0.42, PLINTH_Y + rBig, cz - 0.56, "z", rBig, 0.038, 12, colCopper, colTire, PLINTH_Y);
      addWagonWheel(poolSt, poolRb, cx - 0.42, PLINTH_Y + rBig, cz + 0.56, "z", rBig, 0.038, 12, colCopper, colTire, PLINTH_Y);
      // Two front swivel caster pneumatic wheels at X = cx + 0.65
      addWagonWheel(poolSt, poolRb, cx + 0.62, PLINTH_Y + rSmall, cz - 0.40, "z", rSmall, 0.034, 8, colSteel, colTire, PLINTH_Y);
      addWagonWheel(poolSt, poolRb, cx + 0.62, PLINTH_Y + rSmall, cz + 0.40, "z", rSmall, 0.034, 8, colSteel, colTire, PLINTH_Y);

      const mbSt = poolSt.get(400);
      const mbW = poolWood.get(500);
      const mbBr = poolBr.get(380);
      // Undercarriage frame, axle & caster forks
      mbSt.addBox(cx - 0.42, PLINTH_Y + rBig, cz, 0.055, 0.055, 1.24, colSteelDark, { groundY: PLINTH_Y });
      mbSt.addBox(cx + 0.62, PLINTH_Y + rSmall + 0.16, cz - 0.40, 0.06, 0.32, 0.09, colSteelDark, { groundY: PLINTH_Y });
      mbSt.addBox(cx + 0.62, PLINTH_Y + rSmall + 0.16, cz + 0.40, 0.06, 0.32, 0.09, colSteelDark, { groundY: PLINTH_Y });

      // Cart body cabinet painted Guadalajara forest-green & cream trim
      mbW.addBox(cx + 0.05, deckY + 0.24, cz, 1.85, 0.48, 0.96, colJade, { groundY: PLINTH_Y });
      mbW.addBox(cx + 0.05, deckY + 0.06, cz, 1.90, 0.08, 1.02, colSand, { groundY: PLINTH_Y });
      mbW.addBox(cx + 0.05, deckY + 0.42, cz, 1.90, 0.06, 1.02, colAmber, { groundY: PLINTH_Y });
      addBeveledSlab(poolSt, cx + 0.05, deckY + 0.48, cz, 1.96, 0.05, 1.06, 0.015, colSteel, { groundY: PLINTH_Y });

      // Curved steel push-bar handle on +X side
      mbSt.addTube([[cx + 0.96, deckY + 0.36, cz - 0.38], [cx + 1.24, deckY + 0.56, cz - 0.38], [cx + 1.24, deckY + 0.56, cz + 0.38], [cx + 0.96, deckY + 0.36, cz + 0.38]], 0.018, 8, colSteel, { groundY: PLINTH_Y });

      // Traditional wooden OAK TEJUINO BARREL KEG with 4 copper hoops & brass spigot!
      const kx = cx - 0.36;
      const ky = deckY + 0.53;
      mbW.addLathe(kx, ky, cz, [
        [0.0, 0.0], [0.24, 0.0], [0.30, 0.14], [0.32, 0.32], [0.30, 0.50], [0.24, 0.64], [0.22, 0.64], [0.20, 0.58], [0.0, 0.58],
      ], 22, shadeColor(colEspresso, 1.38), { groundY: PLINTH_Y });
      for (const [hy, hr] of [[0.09, 0.285], [0.24, 0.320], [0.40, 0.320], [0.55, 0.285]]) {
        mbBr.addRing(kx, ky + hy, cz, hr, hr + 0.014, 0.032, 22, colCopper, { groundY: PLINTH_Y });
      }
      // Brass spigot + ladle sticking out top
      mbBr.addTube([[kx, ky + 0.16, cz + 0.30], [kx, ky + 0.16, cz + 0.42], [kx, ky + 0.09, cz + 0.42]], 0.016, 8, colAmber, { groundY: PLINTH_Y });
      // Crushed-ice insulated cooler chest + pyramid of green limes
      mbW.addBox(cx + 0.46, ky + 0.20, cz - 0.08, 0.62, 0.40, 0.56, colCream, { groundY: PLINTH_Y });
      mbW.addBox(cx + 0.46, ky + 0.415, cz - 0.08, 0.65, 0.04, 0.59, colBrickRed, { groundY: PLINTH_Y });
      // Basket of fresh Jalisco limes
      const mbR = poolRb.get(280);
      mbW.addCylinder(cx + 0.46, ky + 0.435, cz + 0.02, 0.13, 0.16, 0.09, 14, colSand, { groundY: PLINTH_Y });
      for (let li = 0; li < 7; li++) {
        const a = (TAU * li) / 6;
        const r = li === 6 ? 0 : 0.075;
        mbR.addSphere(cx + 0.46 + Math.cos(a) * r, ky + 0.52 + (li === 6 ? 0.05 : 0), cz + 0.02 + Math.sin(a) * r, 0.036, 0.042, 0.036, 6, 8, colLime, { groundY: PLINTH_Y });
      }
    }

    // --- BAY SE: CARRITO DE ELOTES Y ESQUITES (Stainless Steamer Cart w/ Insulated Cauldron) ---
    {
      const cx = bays[3].cx;
      const cz = bays[3].cz;
      const rBig = 0.30;
      const rSmall = 0.13;
      const deckY = PLINTH_Y + 0.50;

      addWagonWheel(poolSt, poolRb, cx + 0.42, PLINTH_Y + rBig, cz - 0.54, "z", rBig, 0.036, 12, colSteel, colTire, PLINTH_Y);
      addWagonWheel(poolSt, poolRb, cx + 0.42, PLINTH_Y + rBig, cz + 0.54, "z", rBig, 0.036, 12, colSteel, colTire, PLINTH_Y);
      addWagonWheel(poolSt, poolRb, cx - 0.62, PLINTH_Y + rSmall, cz - 0.40, "z", rSmall, 0.032, 8, colSteel, colTire, PLINTH_Y);
      addWagonWheel(poolSt, poolRb, cx - 0.62, PLINTH_Y + rSmall, cz + 0.40, "z", rSmall, 0.032, 8, colSteel, colTire, PLINTH_Y);

      const mbSt = poolSt.get(520);
      const mbW = poolWood.get(340);
      const mbR = poolRb.get(460);

      mbSt.addBox(cx + 0.42, PLINTH_Y + rBig, cz, 0.052, 0.052, 1.20, colSteelDark, { groundY: PLINTH_Y });
      mbSt.addBox(cx - 0.62, PLINTH_Y + rSmall + 0.15, cz - 0.40, 0.06, 0.30, 0.08, colSteelDark, { groundY: PLINTH_Y });
      mbSt.addBox(cx - 0.62, PLINTH_Y + rSmall + 0.15, cz + 0.40, 0.06, 0.30, 0.08, colSteelDark, { groundY: PLINTH_Y });

      // Brushed stainless steel cart body + warm orange accent apron stripe
      mbSt.addBox(cx - 0.05, deckY + 0.23, cz, 1.78, 0.46, 0.94, colSteel, { groundY: PLINTH_Y });
      mbW.addBox(cx - 0.05, deckY + 0.24, cz, 1.81, 0.16, 0.97, colTerra, { groundY: PLINTH_Y });
      mbW.addBox(cx - 0.05, deckY + 0.08, cz, 1.81, 0.06, 0.97, colAmber, { groundY: PLINTH_Y });
      addBeveledSlab(poolSt, cx - 0.05, deckY + 0.46, cz, 1.90, 0.05, 1.04, 0.015, colSteel, { groundY: PLINTH_Y });
      // Fold-out condiment shelf on +Z customer side
      mbSt.addBox(cx - 0.05, deckY + 0.36, cz + 0.64, 1.48, 0.032, 0.28, colSteel, { groundY: PLINTH_Y });
      mbSt.addTube([[cx - 0.96, deckY + 0.36, cz - 0.36], [cx - 1.24, deckY + 0.56, cz - 0.36], [cx - 1.24, deckY + 0.56, cz + 0.36], [cx - 0.96, deckY + 0.36, cz + 0.36]], 0.018, 8, colSteel, { groundY: PLINTH_Y });

      // Large insulated steamer cauldron pot for elotes + smaller esquites pot + dome lid!
      const py = deckY + 0.51;
      mbSt.addLathe(cx - 0.34, py, cz, [
        [0.0, 0.0], [0.29, 0.0], [0.31, 0.40], [0.33, 0.42], [0.30, 0.43], [0.28, 0.36], [0.0, 0.36],
      ], 22, colSteel, { groundY: PLINTH_Y });
      // Tilted dome steamer lid on pot rim
      mbSt.addLathe(cx - 0.34, py + 0.42, cz - 0.02, [
        [0.32, 0.0], [0.30, 0.05], [0.22, 0.11], [0.08, 0.14], [0.0, 0.145],
      ], 20, shadeColor(colSteel, 1.04), { groundY: PLINTH_Y });
      mbW.addSphere(cx - 0.34, py + 0.585, cz - 0.02, 0.042, 0.028, 0.042, 8, 10, colEspresso, { groundY: PLINTH_Y });
      // Smaller esquites pot
      mbSt.addLathe(cx + 0.32, py, cz - 0.14, [
        [0.0, 0.0], [0.19, 0.0], [0.20, 0.28], [0.22, 0.30], [0.18, 0.30], [0.0, 0.24],
      ], 18, colCopper, { groundY: PLINTH_Y });
      // Pyramid of cooked golden corn-on-the-cob on sticks
      for (let r = 0; r < 3; r++) {
        const count = 4 - r;
        for (let c = 0; c < count; c++) {
          const ex = cx + 0.24 + c * 0.095 + r * 0.048;
          const ey = py + 0.055 + r * 0.068;
          mbR.addSphere(ex, ey, cz + 0.22, 0.036, 0.036, 0.125, 8, 10, shadeColor(colAmber, 0.96 + (c % 2) * 0.06), { groundY: PLINTH_Y });
          mbW.addCylinder(ex, ey - 0.008, cz + 0.34, 0.008, 0.008, 0.02, 6, colSand, { groundY: PLINTH_Y });
        }
      }
    }

    nodeMap.set("Module_B_Corner_Or_Variant", scene.addNode({ name: "Module_B_Corner_Or_Variant", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Module_C_Secondary_Fixture (Bancos, Folding Tables, Trash Bins, Condiments)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_C_Secondary_Fixture");
    const poolMetal = createPrimPool(grp, matStainless, "fixture_metal");
    const poolSeat = createPrimPool(grp, matFoodRubber, "fixture_seats_props");
    const poolWood = createPrimPool(grp, matTerracotta, "fixture_wood_ceramic");

    // 12 sculpted round banco stools (3 around each stall bay!)
    const stoolLayout = [
      // Tacos bay customer stools
      [bays[0].cx - 1.15, bays[0].cz + 1.08, colBrickRed],
      [bays[0].cx, bays[0].cz + 1.08, colBrickRed],
      [bays[0].cx + 1.15, bays[0].cz + 1.08, colTerra],
      // Tortas bay customer stools
      [bays[1].cx - 1.15, bays[1].cz + 1.08, colJade],
      [bays[1].cx, bays[1].cz + 1.08, colJade],
      [bays[1].cx + 1.15, bays[1].cz + 1.08, colSand],
      // Tejuino bay seating
      [bays[2].cx - 1.85, bays[2].cz + 1.25, colJade],
      [bays[2].cx + 0.35, bays[2].cz + 1.55, colAmber],
      [bays[2].cx + 1.55, bays[2].cz + 1.25, colJade],
      // Elotes bay seating
      [bays[3].cx - 1.75, bays[3].cz + 1.30, colTerra],
      [bays[3].cx - 0.10, bays[3].cz + 1.58, colAmber],
      [bays[3].cx + 1.65, bays[3].cz + 1.30, colBrickRed],
    ];
    for (let i = 0; i < stoolLayout.length; i++) {
      const [sx, sz, col] = stoolLayout[i];
      addBancoStool(poolMetal, poolSeat, sx, PLINTH_Y, sz, col, colSteelDark, i * 0.42);
    }

    // 2 compact folding sidewalk tables (near Tejuino & Elotes customer edges)
    const tablePos = [
      [bays[2].cx + 2.05, bays[2].cz - 1.35, colCream],
      [bays[3].cx - 2.05, bays[3].cz - 1.35, colSand],
    ];
    for (const [tx, tz, topCol] of tablePos) {
      const mbM = poolMetal.get(220);
      const mbW = poolWood.get(160);
      const topY = PLINTH_Y + 0.74;
      addBeveledSlab(poolWood, tx, topY - 0.036, tz, 0.92, 0.036, 0.68, 0.012, topCol, { groundY: PLINTH_Y });
      for (const sx of [-0.36, 0.36]) {
        mbM.addTube([[tx + sx, PLINTH_Y, tz - 0.28], [tx + sx, topY - 0.04, tz + 0.28]], 0.014, 6, colSteelDark, { groundY: PLINTH_Y });
        mbM.addTube([[tx + sx, PLINTH_Y, tz + 0.28], [tx + sx, topY - 0.04, tz - 0.28]], 0.014, 6, colSteelDark, { groundY: PLINTH_Y });
      }
      // Napkin holder & salsa bottles on table
      mbM.addBox(tx, topY + 0.055, tz, 0.14, 0.11, 0.07, colSteel, { groundY: PLINTH_Y });
      mbW.addCylinder(tx + 0.18, topY, tz + 0.06, 0.032, 0.014, 0.16, 10, colBrickRed, { groundY: PLINTH_Y });
      mbW.addCylinder(tx - 0.18, topY, tz - 0.04, 0.032, 0.014, 0.16, 10, colJade, { groundY: PLINTH_Y });
    }

    // 4 stainless swing-lid street trash bins (one per stall bay)
    const binPos = [
      [bays[0].cx - 2.35, bays[0].cz + 0.90],
      [bays[1].cx + 2.35, bays[1].cz + 0.90],
      [bays[2].cx - 2.40, bays[2].cz - 1.25],
      [bays[3].cx + 2.40, bays[3].cz - 1.25],
    ];
    for (const [bx, bz] of binPos) {
      const mbM = poolMetal.get(220);
      mbM.addLathe(bx, PLINTH_Y, bz, [
        [0.0, 0.0], [0.19, 0.0], [0.22, 0.62], [0.23, 0.64], [0.22, 0.72],
        [0.18, 0.80], [0.11, 0.835], [0.0, 0.84],
      ], 16, colSteel, { groundY: PLINTH_Y });
      poolSeat.get(64).addCylinder(bx, PLINTH_Y + 0.05, bz, 0.215, 0.218, 0.04, 16, colJade, { groundY: PLINTH_Y });
    }

    // Salsa bar bowls on Tacos & Tortas counters + squeeze bottles + stacked cups & jars on carts
    const mbW = poolWood.get(520);
    const mbS = poolSeat.get(680);
    for (let i = 0; i < 4; i++) {
      const bx = bays[0].cx - 1.0 + i * 0.34;
      const bz = bays[0].cz + 0.02;
      const py = PLINTH_Y + 0.975;
      mbW.addLathe(bx, py, bz, [
        [0.0, 0.0], [0.08, 0.0], [0.11, 0.075], [0.10, 0.078], [0.075, 0.02], [0.0, 0.02],
      ], 12, colEspresso, { groundY: PLINTH_Y });
      mbS.addCylinder(bx, py + 0.04, bz, 0.09, 0.09, 0.028, 12, [colBrickRed, colJade, colTerra, colLime][i], { groundY: PLINTH_Y });
    }
    // Squeeze bottles (mayo, crema, chile, limón) on Elotes shelf & Tortas bar
    const bottleSpots = [
      [bays[3].cx - 0.55, PLINTH_Y + 0.89, bays[3].cz + 0.62, colCream],
      [bays[3].cx - 0.42, PLINTH_Y + 0.89, bays[3].cz + 0.62, colBrickRed],
      [bays[3].cx - 0.28, PLINTH_Y + 0.89, bays[3].cz + 0.62, colAmber],
      [bays[3].cx - 0.14, PLINTH_Y + 0.89, bays[3].cz + 0.62, colLime],
      [bays[1].cx - 1.45, PLINTH_Y + 0.995, bays[1].cz + 0.24, colBrickRed],
      [bays[1].cx - 1.32, PLINTH_Y + 0.995, bays[1].cz + 0.24, colTerra],
    ];
    for (const [bx, by, bz, col] of bottleSpots) {
      mbS.addLathe(bx, by, bz, [
        [0.0, 0.0], [0.036, 0.0], [0.038, 0.12], [0.028, 0.155], [0.008, 0.19], [0.0, 0.19],
      ], 10, col, { groundY: PLINTH_Y });
    }
    // Cup stacks on Tejuino & Elotes carts
    for (const [cx, cy, cz, col] of [
      [bays[2].cx + 0.82, PLINTH_Y + 1.05, bays[2].cz + 0.24, colCream],
      [bays[2].cx + 0.82, PLINTH_Y + 1.05, bays[2].cz + 0.04, colAmber],
      [bays[3].cx + 0.68, PLINTH_Y + 1.01, bays[3].cz + 0.16, colCream],
    ]) {
      for (let st = 0; st < 6; st++) {
        mbS.addCylinder(cx, cy + st * 0.038, cz, 0.042, 0.056, 0.055, 12, shadeColor(col, 0.94 + st * 0.015), { groundY: PLINTH_Y });
      }
    }

    nodeMap.set("Module_C_Secondary_Fixture", scene.addNode({ name: "Module_C_Secondary_Fixture", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Module_D_Canopy_Or_Cover (Scalloped Market Lonas + Octagonal Patio Umbrellas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_D_Canopy_Or_Cover");
    const poolFab = createPrimPool(grp, matLona, "canopy_fabric");
    const poolMetal = createPrimPool(grp, matStainless, "canopy_frame");

    // NW Tacos stall striped terracotta/cream lona canopy (peak Y = 3.08 m <= 3.2 m)
    addCanopyLona(poolFab, poolMetal, bays[0].cx, bays[0].cz - 0.08, 2.38, 4.90, 3.60, 0.68, colTerra, colCream, colSteelDark, PLINTH_Y);
    // NE Tortas Ahogadas striped jade-green/sand lona canopy (peak Y = 3.12 m)
    addCanopyLona(poolFab, poolMetal, bays[1].cx, bays[1].cz - 0.08, 2.40, 4.90, 3.60, 0.70, colJade, colSand, colSteelDark, PLINTH_Y);

    // SW Tejuino cart octagonal patio umbrella (peak Y = 3.04 m)
    addPatioUmbrella(poolFab, poolMetal, bays[2].cx - 0.05, PLINTH_Y, bays[2].cz, 2.42, 2.15, colJade, colAmber, colSteelDark);
    // SE Elotes cart octagonal patio umbrella (peak Y = 3.02 m)
    addPatioUmbrella(poolFab, poolMetal, bays[3].cx + 0.05, PLINTH_Y, bays[3].cz, 2.40, 2.10, colBrickRed, colCream, colSteelDark);

    nodeMap.set("Module_D_Canopy_Or_Cover", scene.addNode({ name: "Module_D_Canopy_Or_Cover", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Module_E_Signage_Or_Details (Overhead Menu Boards, Papel Picado, Utensils)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_E_Signage_Or_Details");
    const poolSign = createPrimPool(grp, matTerracotta, "sign_boards");
    const poolMetal = createPrimPool(grp, matStainless, "sign_brackets");
    const poolFab = createPrimPool(grp, matLona, "papel_picado");
    const poolGlow = createPrimPool(grp, matWarmOled, "sign_menu_glow");

    const stallSigns = [
      { cx: bays[0].cx, cz: bays[0].cz + 1.62, y: 2.38, bg: colBrickRed, trim: colAmber },
      { cx: bays[1].cx, cz: bays[1].cz + 1.62, y: 2.40, bg: colJade, trim: colSand },
    ];
    for (let si = 0; si < stallSigns.length; si++) {
      const s = stallSigns[si];
      const mbSg = poolSign.get(320);
      const mbMt = poolMetal.get(160);
      const mbGl = poolGlow.get(96);
      // Hanging fascia signboard with raised frame & warm backlit menu strip
      mbSg.addBox(s.cx, s.y + 0.24, s.cz + 0.05, 2.85, 0.44, 0.075, s.bg, { groundY: PLINTH_Y });
      mbSg.addBox(s.cx, s.y + 0.45, s.cz + 0.08, 2.91, 0.05, 0.09, s.trim, { groundY: PLINTH_Y });
      mbSg.addBox(s.cx, s.y + 0.03, s.cz + 0.08, 2.91, 0.05, 0.09, s.trim, { groundY: PLINTH_Y });
      // Stylized raised menu glyph blocks (zero fonts needed, crisp silhouette!)
      for (let g = 0; g < 8; g++) {
        const gx = s.cx - 1.05 + g * 0.30;
        const gh = g % 3 === 0 ? 0.16 : 0.11;
        mbGl.addBox(gx, s.y + 0.26, s.cz + 0.10, 0.18, gh, 0.025, colAmber, { groundY: PLINTH_Y });
      }
      mbMt.addTube([[s.cx - 1.25, s.y + 0.44, s.cz + 0.05], [s.cx - 1.25, s.y + 0.06, s.cz - 0.12]], 0.014, 6, colSteelDark, { groundY: PLINTH_Y });
      mbMt.addTube([[s.cx + 1.25, s.y + 0.44, s.cz + 0.05], [s.cx + 1.25, s.y + 0.06, s.cz - 0.12]], 0.014, 6, colSteelDark, { groundY: PLINTH_Y });
    }

    // Side standing A-frame chalkboard menu signs near SW & SE carts
    const aFrames = [
      [bays[2].cx - 2.15, bays[2].cz + 0.30, 0.28, colJade, colAmber],
      [bays[3].cx + 2.15, bays[3].cz + 0.30, -0.28, colTerra, colCream],
    ];
    for (const [ax, az, yaw, fc, bc] of aFrames) {
      const mbSg = poolSign.get(180);
      mbSg.addBox(ax, PLINTH_Y + 0.46, az + 0.12, 0.56, 0.88, 0.04, fc, { yaw, groundY: PLINTH_Y });
      mbSg.addBox(ax, PLINTH_Y + 0.46, az - 0.12, 0.56, 0.88, 0.04, fc, { yaw, groundY: PLINTH_Y });
      mbSg.addBox(ax, PLINTH_Y + 0.50, az + 0.15, 0.44, 0.62, 0.02, colEspresso, { yaw, groundY: PLINTH_Y });
      for (let ln = 0; ln < 4; ln++) {
        mbSg.addBox(ax, PLINTH_Y + 0.68 - ln * 0.12, az + 0.17, 0.32 - (ln % 2) * 0.08, 0.032, 0.015, bc, { yaw, groundY: PLINTH_Y });
      }
    }

    // Festive papel picado pennant garlands draped across canopy fronts & center aisle
    const flagCols = [colAmber, colBrickRed, colJade, colTerra, colCream];
    const garlands = [
      [[bays[0].cx - 2.3, 2.30, bays[0].cz + 1.66], [bays[0].cx + 2.3, 2.30, bays[0].cz + 1.66], 11],
      [[bays[1].cx - 2.3, 2.32, bays[1].cz + 1.66], [bays[1].cx + 2.3, 2.32, bays[1].cz + 1.66], 11],
      [[bays[0].cx + 2.2, 2.34, bays[0].cz + 1.2], [bays[1].cx - 2.2, 2.34, bays[1].cz + 1.2], 9],
      [[bays[2].cx + 1.8, 2.36, bays[2].cz], [bays[3].cx - 1.8, 2.36, bays[3].cz], 9],
    ];
    for (const [pA, pB, nFlags] of garlands) {
      const mbM = poolMetal.get(160);
      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const sag = Math.sin(t * Math.PI) * 0.24;
        pts.push([pA[0] + (pB[0] - pA[0]) * t, pA[1] + (pB[1] - pA[1]) * t - sag, pA[2] + (pB[2] - pA[2]) * t]);
      }
      mbM.addTube(pts, 0.008, 5, colEspresso, { groundY: PLINTH_Y });
      const mbF = poolFab.get(nFlags * 24);
      for (let f = 0; f < nFlags; f++) {
        const t0 = (f + 0.12) / nFlags;
        const t1 = (f + 0.88) / nFlags;
        const tm = (t0 + t1) * 0.5;
        const interp = (t) => [pA[0] + (pB[0] - pA[0]) * t, pA[1] + (pB[1] - pA[1]) * t - Math.sin(t * Math.PI) * 0.24, pA[2] + (pB[2] - pA[2]) * t];
        const q0 = interp(t0), q1 = interp(t1), qm = interp(tm);
        const col = flagCols[f % flagCols.length];
        mbF.addFlatQuad(q0, q1, [q1[0], q1[1] - 0.18, q1[2]], [q0[0], q0[1] - 0.18, q0[2]], col, { groundY: PLINTH_Y });
        mbF.addFlatQuad([q0[0], q0[1] - 0.18, q0[2]], [q1[0], q1[1] - 0.18, q1[2]], [qm[0], qm[1] - 0.29, qm[2]], [qm[0], qm[1] - 0.29, qm[2]], col, { groundY: PLINTH_Y });
      }
    }

    nodeMap.set("Module_E_Signage_Or_Details", scene.addNode({ name: "Module_E_Signage_Or_Details", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Module_G_Accent_Hardware (Festoon Warm OLED String Lights, Brass Fittings, Bollard Caps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_G_Accent_Hardware");
    const poolWire = createPrimPool(grp, matStainless, "hardware_cables_brackets");
    const poolBrass = createPrimPool(grp, matBrass, "hardware_brass");
    const poolGlow = createPrimPool(grp, matWarmOled, "hardware_oled_bulbs");

    // Overhead catenary festoon light strings linking all 4 stalls with 48 glowing amber bulbs!
    const strings = [
      [[bays[0].cx - 2.3, 2.50, bays[0].cz - 1.5], [bays[0].cx + 2.3, 2.50, bays[0].cz - 1.5], 8],
      [[bays[0].cx - 2.3, 2.50, bays[0].cz + 1.5], [bays[1].cx + 2.3, 2.50, bays[1].cz + 1.5], 12],
      [[bays[2].cx, 2.46, bays[2].cz], [bays[3].cx, 2.46, bays[3].cz], 10],
      [[bays[0].cx, 2.52, bays[0].cz + 1.5], [bays[2].cx, 2.46, bays[2].cz], 9],
      [[bays[1].cx, 2.52, bays[1].cz + 1.5], [bays[3].cx, 2.46, bays[3].cz], 9],
    ];
    for (const [pA, pB, nBulbs] of strings) {
      const mbW = poolWire.get(180);
      const pts = [];
      for (let k = 0; k <= 14; k++) {
        const t = k / 14;
        const sag = Math.sin(t * Math.PI) * 0.22;
        pts.push([pA[0] + (pB[0] - pA[0]) * t, pA[1] + (pB[1] - pA[1]) * t - sag, pA[2] + (pB[2] - pA[2]) * t]);
      }
      mbW.addTube(pts, 0.009, 5, colSteelDark, { groundY: PLINTH_Y });

      for (let b = 1; b <= nBulbs; b++) {
        const t = b / (nBulbs + 1);
        const bx = pA[0] + (pB[0] - pA[0]) * t;
        const by = pA[1] + (pB[1] - pA[1]) * t - Math.sin(t * Math.PI) * 0.22;
        const bz = pA[2] + (pB[2] - pA[2]) * t;
        poolBrass.get(80).addCylinder(bx, by - 0.055, bz, 0.018, 0.014, 0.045, 8, colCopper, { groundY: PLINTH_Y });
        poolGlow.get(120).addSphere(bx, by - 0.092, bz, 0.036, 0.042, 0.036, 8, 10, colAmber, { groundY: PLINTH_Y, aoStrength: 0.02 });
      }
    }

    // Center pendant warm Edison dome lamps inside Tacos & Tortas canopies
    for (const b of [bays[0], bays[1]]) {
      for (const ox of [-1.05, 1.05]) {
        const lx = b.cx + ox;
        const lz = b.cz + 0.1;
        poolWire.get(60).addCylinder(lx, 2.38, lz, 0.008, 0.008, 0.36, 6, colSteelDark, { groundY: PLINTH_Y });
        poolBrass.get(160).addLathe(lx, 2.24, lz, [
          [0.04, 0.14], [0.06, 0.12], [0.16, 0.02], [0.17, 0.0], [0.15, 0.0], [0.05, 0.11],
        ], 14, colCopper, { groundY: PLINTH_Y });
        poolGlow.get(120).addSphere(lx, 2.26, lz, 0.055, 0.062, 0.055, 8, 10, colAmber, { groundY: PLINTH_Y, aoStrength: 0.01 });
      }
    }

    // Bollard warm amber cap light rings & base bolt rings across all 4 plinths
    for (const b of bays) {
      const bxOff = b.w * 0.5 - 0.42;
      const bzOff = b.d * 0.5 - 0.42;
      for (const sx of [-1, 1]) {
        const px = b.cx + sx * bxOff;
        const pz = b.cz + (b.cz < 0 ? bzOff : -bzOff);
        poolGlow.get(96).addCylinder(px, PLINTH_Y + 0.74, pz, 0.066, 0.066, 0.055, 12, colAmber, { groundY: PLINTH_Y, aoStrength: 0.01 });
        for (let bolt = 0; bolt < 6; bolt++) {
          const a = (TAU * bolt) / 6;
          poolBrass.get(32).addCylinder(px + Math.cos(a) * 0.080, PLINTH_Y + 0.036, pz + Math.sin(a) * 0.080, 0.010, 0.010, 0.016, 6, colCopper, { groundY: PLINTH_Y });
        }
      }
    }

    nodeMap.set("Module_G_Accent_Hardware", scene.addNode({ name: "Module_G_Accent_Hardware", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childParts = entry.requiredParts.filter((p) => p !== rootName);
  const orderedChildren = childParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: orderedChildren,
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
    parts: [rootName, ...childParts],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildP42();
