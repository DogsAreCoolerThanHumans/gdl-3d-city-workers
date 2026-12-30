#!/usr/bin/env node
/**
 * Wave-8 Vehicle Shard Builder: V59
 * Motocicleta Chopper Custom Club GDL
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
const SHARD_ID = "V59";
const BUILDER_NAME = "build_V59.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.shards ?? [];
  const entry = list.find((s) => s && s.id === id);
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

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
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

function aoShade(y, ny, rgba, aoStr = 0.28) {
  const h = Math.max(0, y);
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.55));
  const dShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
  return shadeColor(rgba, clamp(gFade * dShade, 0.26, 1.06));
}

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const mb = pool.get((nu + 1) * (nv + 1));
  const flip = Boolean(opts.flip);
  const aoStr = opts.aoStrength ?? 0.26;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;

  const pts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      pts[iv * (nu + 1) + iu] = evalPos(u, v);
    }
  }

  const ids = new Int32Array((nu + 1) * (nv + 1));
  const stride = nu + 1;
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const iv0 = Math.max(0, iv - 1);
    const iv1 = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iu0 = Math.max(0, iu - 1);
      const iu1 = Math.min(nu, iu + 1);
      const p = pts[iv * stride + iu];
      const pu0 = pts[iv * stride + iu0];
      const pu1 = pts[iv * stride + iu1];
      const pv0 = pts[iv0 * stride + iu];
      const pv1 = pts[iv1 * stride + iu];
      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const c = typeof evalColor === "function" ? evalColor(u, v, p) : evalColor;
      ids[iv * stride + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        aoShade(p[1], ny, c, aoStr)
      );
    }
  }

  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = ids[iv * stride + iu];
      const b = ids[iv * stride + iu + 1];
      const c = ids[(iv + 1) * stride + iu + 1];
      const d = ids[(iv + 1) * stride + iu];
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

/**
 * Add a capped tube along a 3D polyline with optional variable radius function or number.
 */
function addSolidTube(pool, points, radiusFn, segs, rgba, opts = {}) {
  if (!points || points.length < 2) return;
  const nSeg = Math.max(4, segs);
  const kCount = points.length;
  const capStart = opts.capStart !== false;
  const capEnd = opts.capEnd !== false;
  const extraVerts = (capStart ? nSeg + 2 : 0) + (capEnd ? nSeg + 2 : 0);
  const mb = pool.get(kCount * (nSeg + 1) + extraVerts);
  const aoStr = opts.aoStrength ?? 0.28;

  const getR = (k, t) => (typeof radiusFn === "function" ? radiusFn(t, k) : radiusFn);
  const rings = [];
  const centers = [];
  const tangents = [];
  const sides = [];
  const binorms = [];

  for (let k = 0; k < kCount; k++) {
    const t = k / (kCount - 1);
    const p = points[k];
    const prev = points[Math.max(0, k - 1)];
    const next = points[Math.min(kCount - 1, k + 1)];
    const tg = norm3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]);
    const upRef = Math.abs(tg[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const sd = norm3(...cross3(tg[0], tg[1], tg[2], upRef[0], upRef[1], upRef[2]));
    const bn = norm3(...cross3(sd[0], sd[1], sd[2], tg[0], tg[1], tg[2]));
    const r = getR(k, t);

    centers.push(p);
    tangents.push(tg);
    sides.push(sd);
    binorms.push(bn);

    const start = mb.vertexCount;
    rings.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = sd[0] * ca + bn[0] * sa;
      const ny = sd[1] * ca + bn[1] * sa;
      const nz = sd[2] * ca + bn[2] * sa;
      const x = p[0] + nx * r;
      const y = p[1] + ny * r;
      const z = p[2] + nz * r;
      const col = typeof rgba === "function" ? rgba(t, i / nSeg, [x, y, z]) : rgba;
      mb.addVertex(x, y, z, nx, ny, nz, i / nSeg, t, aoShade(y, ny, col, aoStr));
    }
  }

  for (let k = 0; k < kCount - 1; k++) {
    const a0 = rings[k];
    const b0 = rings[k + 1];
    for (let i = 0; i < nSeg; i++) {
      mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }

  if (capStart) {
    const p = centers[0];
    const tg = tangents[0];
    const sd = sides[0];
    const bn = binorms[0];
    const r = getR(0, 0);
    const col = typeof rgba === "function" ? rgba(0, 0, p) : rgba;
    const cId = mb.addVertex(p[0], p[1], p[2], -tg[0], -tg[1], -tg[2], 0.5, 0.5, aoShade(p[1], -tg[1], col, aoStr));
    const rs = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = p[0] + (sd[0] * ca + bn[0] * sa) * r;
      const y = p[1] + (sd[1] * ca + bn[1] * sa) * r;
      const z = p[2] + (sd[2] * ca + bn[2] * sa) * r;
      mb.addVertex(x, y, z, -tg[0], -tg[1], -tg[2], 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, aoShade(y, -tg[1], col, aoStr));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(cId, rs + i + 1, rs + i);
    }
  }

  if (capEnd) {
    const last = kCount - 1;
    const p = centers[last];
    const tg = tangents[last];
    const sd = sides[last];
    const bn = binorms[last];
    const r = getR(last, 1);
    const col = typeof rgba === "function" ? rgba(1, 0, p) : rgba;
    const cId = mb.addVertex(p[0], p[1], p[2], tg[0], tg[1], tg[2], 0.5, 0.5, aoShade(p[1], tg[1], col, aoStr));
    const rs = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = p[0] + (sd[0] * ca + bn[0] * sa) * r;
      const y = p[1] + (sd[1] * ca + bn[1] * sa) * r;
      const z = p[2] + (sd[2] * ca + bn[2] * sa) * r;
      mb.addVertex(x, y, z, tg[0], tg[1], tg[2], 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, aoShade(y, tg[1], col, aoStr));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(cId, rs + i, rs + i + 1);
    }
  }
}

/**
 * Add a cylinder oriented between two 3D points p0 and p1.
 */
function addRod(pool, p0, p1, r0, r1, segs, rgba, opts = {}) {
  const pts = [p0, p1];
  addSolidTube(pool, pts, (t) => lerp(r0, r1, t), segs, rgba, opts);
}

/**
 * Add a horizontal box oriented along local (cx, cy, cz) with optional pitch around X.
 */
function addOrientedBox(pool, cx, cy, cz, sx, sy, sz, rgba, pitchX = 0, yawY = 0, rollZ = 0) {
  const mb = pool.get(24);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const cp = Math.cos(pitchX), sp = Math.sin(pitchX);
  const cyw = Math.cos(yawY), syw = Math.sin(yawY);
  const cr = Math.cos(rollZ), sr = Math.sin(rollZ);

  const xf = (x, y, z) => {
    // roll Z
    const x1 = x * cr - y * sr;
    const y1 = x * sr + y * cr;
    const z1 = z;
    // pitch X
    const x2 = x1;
    const y2 = y1 * cp - z1 * sp;
    const z2 = y1 * sp + z1 * cp;
    // yaw Y
    return [
      cx + x2 * cyw + z2 * syw,
      cy + y2,
      cz - x2 * syw + z2 * cyw,
    ];
  };

  const v000 = xf(-hx, -hy, -hz);
  const v100 = xf(hx, -hy, -hz);
  const v110 = xf(hx, hy, -hz);
  const v010 = xf(-hx, hy, -hz);
  const v001 = xf(-hx, -hy, hz);
  const v101 = xf(hx, -hy, hz);
  const v111 = xf(hx, hy, hz);
  const v011 = xf(-hx, hy, hz);

  mb.addFlatQuad(v001, v101, v111, v011, rgba, { aoStrength: 0.25 });
  mb.addFlatQuad(v100, v000, v010, v110, rgba, { aoStrength: 0.25 });
  mb.addFlatQuad(v101, v100, v110, v111, rgba, { aoStrength: 0.25 });
  mb.addFlatQuad(v000, v001, v011, v010, rgba, { aoStrength: 0.25 });
  mb.addFlatQuad(v011, v111, v110, v010, rgba, { aoStrength: 0.25 });
  mb.addFlatQuad(v000, v100, v101, v001, rgba, { aoStrength: 0.25 });
}

/**
 * Sample a smooth polyline via cubic Catmull-Rom interpolation.
 */
function sampleCurve(ctrl, segsPerSpan = 8) {
  const out = [];
  const n = ctrl.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? segsPerSpan + 1 : segsPerSpan;
    for (let s = 0; s < steps; s++) {
      const t = s / segsPerSpan;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      const z = 0.5 * ((2 * p1[2]) + (-p0[2] + p2[2]) * t + (2 * p0[2] - 5 * p1[2] + 4 * p2[2] - p3[2]) * t2 + (-p0[2] + 3 * p1[2] - 3 * p2[2] + p3[2]) * t3);
      out.push([x, y, z]);
    }
  }
  return out;
}

/**
 * Add an X-axis lathe (revolved around an axis parallel to +X passing through (xOffset, cy, cz)).
 * Profile points: [radius, xLocal].
 */
function addLatheX(pool, xOffset, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(6, segs);
  const flip = Boolean(opts.flip);
  const aoStr = opts.aoStrength ?? 0.28;
  const mb = pool.get(profile.length * 2 * (nSeg + 1));

  for (let s = 0; s < profile.length - 1; s++) {
    const [r0, lx0] = profile[s];
    const [r1, lx1] = profile[s + 1];
    const dr = r1 - r0;
    const dx = lx1 - lx0;
    const len = Math.hypot(dr, dx);
    if (len < 1e-6) continue;

    let nr = dx / len;
    let nx = -dr / len;
    if (flip) {
      nr = -nr;
      nx = -nx;
    }

    const v0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const ny = nr * sa;
      const nz = nr * ca;
      const col = typeof rgbaOrFn === "function" ? rgbaOrFn(s / (profile.length - 1), i / nSeg, a, y, z) : rgbaOrFn;
      mb.addVertex(xOffset + lx0, y, z, nx, ny, nz, i / nSeg, s / (profile.length - 1), aoShade(y, ny, col, aoStr));
    }
    const v1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const ny = nr * sa;
      const nz = nr * ca;
      const col = typeof rgbaOrFn === "function" ? rgbaOrFn((s + 1) / (profile.length - 1), i / nSeg, a, y, z) : rgbaOrFn;
      mb.addVertex(xOffset + lx1, y, z, nx, ny, nz, i / nSeg, (s + 1) / (profile.length - 1), aoShade(y, ny, col, aoStr));
    }

    const deg0 = Math.abs(r0) < 1e-5;
    const deg1 = Math.abs(r1) < 1e-5;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (!flip) {
        if (deg0) mb.addTriangle(v0 + i, v1 + i, v1 + i + 1);
        else if (deg1) mb.addTriangle(v0 + i, v1 + i, v0 + i + 1);
        else mb.addQuad(v0 + i, v1 + i, v1 + i + 1, v0 + i + 1);
      } else {
        if (deg0) mb.addTriangle(v0 + i, v1 + i + 1, v1 + i);
        else if (deg1) mb.addTriangle(v0 + i, v0 + i + 1, v1 + i);
        else mb.addQuad(v0 + i, v0 + i + 1, v1 + i + 1, v1 + i);
      }
    }
  }
}

/**
 * Add a cylindrical cap disc perpendicular to the X axis (used for hub faces, brake rotors, pulley).
 */
function addDiscX(pool, cx, cy, cz, rIn, rOut, widthX, segs, rgba, opts = {}) {
  const hw = widthX * 0.5;
  const prof = rIn > 0.002
    ? [
        [rIn, -hw],
        [rOut, -hw],
        [rOut, hw],
        [rIn, hw],
        [rIn, -hw],
      ]
    : [
        [0, -hw],
        [rOut, -hw],
        [rOut, hw],
        [0, hw],
      ];
  addLatheX(pool, cx, cy, cz, prof, segs, rgba, opts);
}

/**
 * Build one half (left side = -1, right side = +1) of a custom spoked chopper wheel
 * centered at (0, radius, centerZ) so it rests cleanly at Y = 0.000.
 */
function buildHalfWheel(grp, mats, side, cfg) {
  const s = side; // -1 = left, +1 = right
  const {
    name,
    centerZ,
    outerR,
    rimR,
    halfW,
    tireSegs,
    spokeCount,
    hasRotor,
    rotorR,
    hasPulley,
    pulleyR,
    rubberCol,
    treadCol,
    chromeCol,
    steelCol,
    darkCol,
    accentCol,
    copperCol,
  } = cfg;

  const pRubber = createPrimPool(grp, mats.rubber, `${name}_rubber`);
  const pChrome = createPrimPool(grp, mats.chrome, `${name}_chrome`);
  const pSteel = createPrimPool(grp, mats.steel, `${name}_steel`);
  const pPaint = createPrimPool(grp, mats.paint, `${name}_paint`);

  const cy = outerR;
  const cz = centerZ;

  // Profile runs from center seam (x=0) outward to sidewall (x=s*halfW) down to rim bead
  // Note: for s = +1, profile increases in X; for s = -1, reverse flip to preserve outward normals.
  const tireProf = [];
  const crownSteps = 7;
  for (let i = 0; i <= crownSteps; i++) {
    const t = i / crownSteps; // 0 = center seam, 1 = shoulder
    const lx = s * halfW * (t * 0.96);
    const r = outerR - (outerR - (rimR + 0.055)) * Math.pow(t, 2.2);
    tireProf.push([r, lx]);
  }
  // Sidewall bulge + tuck into rim lip
  tireProf.push([rimR + 0.048, s * halfW * 1.03]);
  tireProf.push([rimR + 0.025, s * halfW * 0.98]);
  tireProf.push([rimR + 0.004, s * halfW * 0.80]);
  tireProf.push([rimR - 0.002, 0]);

  addLatheX(
    pRubber,
    0, cy, cz,
    tireProf,
    tireSegs,
    (u, v, ang) => {
      // Sculpted tread shading bands on the crown
      const isCrown = u < 0.56;
      if (isCrown) {
        const chevron = Math.sin(ang * (tireSegs * 0.5) + u * 16.0);
        if (chevron > 0.58) return shadeColor(treadCol, 0.72);
        return shadeColor(rubberCol, 0.95 + 0.08 * Math.cos(ang * 8));
      }
      // Subtle classic pinstripe / whitewall-cream accent ring on chopper sidewall
      if (u > 0.67 && u < 0.74) {
        return shadeColor(hexToLinear("#E8DEC8"), 0.88);
      }
      return shadeColor(rubberCol, 0.92);
    },
    { flip: s < 0, aoStrength: 0.22 }
  );

  // Sculpted tread lugs around the outer crown half (ensures visible 3D tire tread silhouette)
  const lugCount = Math.round(tireSegs * 0.5);
  for (let i = 0; i < lugCount; i++) {
    const a = (TAU * i) / lugCount + (s > 0 ? 0.06 : 0);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const lx = s * halfW * 0.42;
    const rLug = outerR - 0.006;
    const py = cy + sa * rLug;
    const pz = cz + ca * rLug;
    addOrientedBox(pRubber, lx, py, pz, halfW * 0.58, 0.007, 0.022, treadCol, a, 0, s * 0.14);
  }

  // Chrome deep-dish rim barrel half + rolled lip
  const rimProf = [
    [rimR - 0.018, 0],
    [rimR + 0.005, s * halfW * 0.74],
    [rimR + 0.012, s * halfW * 0.82],
    [rimR - 0.004, s * halfW * 0.86],
    [rimR - 0.022, s * halfW * 0.72],
    [rimR - 0.028, s * halfW * 0.26],
    [rimR - 0.028, 0],
  ];
  addLatheX(pChrome, 0, cy, cz, rimProf, Math.round(tireSegs * 0.75), chromeCol, {
    flip: s < 0,
    aoStrength: 0.18,
  });

  // Hub flange & axle cap on this side
  const hubX = s * (halfW * 0.44);
  const hubR = 0.056;
  const hubProf = [
    [0.022, 0],
    [hubR, s * halfW * 0.28],
    [hubR, s * halfW * 0.52],
    [hubR + 0.016, s * halfW * 0.56],
    [0.024, s * halfW * 0.62],
    [0.018, s * halfW * 0.94],
    [0, s * halfW * 0.94],
  ];
  addLatheX(pChrome, 0, cy, cz, hubProf, 24, chromeCol, {
    flip: s < 0,
    aoStrength: 0.22,
  });

  // Laced tangential wire spokes (authentic custom chopper look)
  for (let i = 0; i < spokeCount; i++) {
    const aHub = (TAU * i) / spokeCount;
    const twist = (i % 2 === 0 ? 1 : -1) * 0.42;
    const aRim = aHub + twist;
    const hx = hubX * (i % 2 === 0 ? 1.05 : 0.68);
    const hy = cy + Math.sin(aHub) * (hubR * 0.92);
    const hz = cz + Math.cos(aHub) * (hubR * 0.92);
    const rx = s * halfW * 0.16;
    const ry = cy + Math.sin(aRim) * (rimR - 0.022);
    const rz = cz + Math.cos(aRim) * (rimR - 0.022);
    addRod(pChrome, [hx, hy, hz], [rx, ry, rz], 0.0028, 0.0028, 5, chromeCol, {
      capStart: false,
      capEnd: false,
      aoStrength: 0.12,
    });
    // Brass/copper spoke nipple at rim seat
    addRod(
      pPaint,
      [lerp(hx, rx, 0.88), lerp(hy, ry, 0.88), lerp(hz, rz, 0.88)],
      [rx, ry, rz],
      0.0046,
      0.0042,
      6,
      accentCol,
      { capStart: false, capEnd: false, aoStrength: 0.12 }
    );
  }

  // Drilled floating brake rotor & caliper
  if (hasRotor) {
    const rx = s * (halfW * 0.72);
    addDiscX(pSteel, rx, cy, cz, rotorR * 0.56, rotorR, 0.006, 32, steelCol, {
      aoStrength: 0.2,
    });
    // Inner copper/orange anodized rotor carrier ring
    addDiscX(pPaint, rx, cy, cz, hubR * 0.88, rotorR * 0.58, 0.009, 24, copperCol, {
      aoStrength: 0.2,
    });
    // Rotor floating bobbin pins
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const py = cy + Math.sin(a) * (rotorR * 0.57);
      const pz = cz + Math.cos(a) * (rotorR * 0.57);
      addDiscX(pChrome, rx, py, pz, 0, 0.009, 0.014, 8, darkCol, { aoStrength: 0.15 });
    }
    // Brake caliper mounted to trailing/upper quadrant
    const calA = Math.PI * 0.72;
    const calY = cy + Math.sin(calA) * (rotorR - 0.018);
    const calZ = cz + Math.cos(calA) * (rotorR - 0.018);
    addOrientedBox(pPaint, rx + s * 0.014, calY, calZ, 0.042, 0.072, 0.088, darkCol, -0.35);
    addOrientedBox(pPaint, rx + s * 0.032, calY, calZ, 0.012, 0.038, 0.056, accentCol, -0.35);
  }

  // Toothed belt-drive rear pulley sprocket (left side of rear chopper wheel)
  if (hasPulley) {
    const px = s * (halfW * 0.74);
    addDiscX(pSteel, px, cy, cz, pulleyR * 0.76, pulleyR, 0.024, 36, darkCol, {
      aoStrength: 0.22,
    });
    addDiscX(pChrome, px + s * 0.008, cy, cz, hubR * 0.9, pulleyR * 0.78, 0.016, 28, chromeCol, {
      aoStrength: 0.2,
    });
    // Cutout spokes on pulley
    for (let i = 0; i < 5; i++) {
      const a = (TAU * i) / 5;
      const y1 = cy + Math.sin(a) * (pulleyR * 0.72);
      const z1 = cz + Math.cos(a) * (pulleyR * 0.72);
      addRod(pPaint, [px + s * 0.014, cy, cz], [px + s * 0.014, y1, z1], 0.016, 0.012, 6, copperCol);
    }
    // Outer belt teeth
    const toothCount = 32;
    for (let i = 0; i < toothCount; i++) {
      const a = (TAU * i) / toothCount;
      const ty = cy + Math.sin(a) * (pulleyR + 0.005);
      const tz = cz + Math.cos(a) * (pulleyR + 0.005);
      addOrientedBox(pSteel, px, ty, tz, 0.024, 0.010, 0.012, steelCol, a);
    }
  }
}

/**
 * Build Chassis_Body_Shell: frame, forks, teardrop tank, fenders, V-twin engine, dual drag exhaust pipes, oil tank, kickstand.
 */
function buildChassisBody(grp, mats, col) {
  const pPaint = createPrimPool(grp, mats.paint, "chassis_paint");
  const pChrome = createPrimPool(grp, mats.chrome, "chassis_chrome");
  const pSteel = createPrimPool(grp, mats.steel, "chassis_steel");
  const pDark = createPrimPool(grp, mats.dark, "chassis_dark");
  const pBronze = createPrimPool(grp, mats.bronze, "chassis_bronze");

  const fZ = 0.86;
  const fY = 0.33;
  const rZ = -0.78;
  const rY = 0.31;

  // Steering neck center (raked chopper geometry)
  const neckTop = [0, 0.86, 0.44];
  const neckBot = [0, 0.70, 0.54];
  addRod(pDark, neckBot, neckTop, 0.036, 0.036, 16, col.frameDark);
  addRod(pChrome, [0, 0.85, 0.446], [0, 0.88, 0.428], 0.042, 0.042, 16, col.chrome);
  addRod(pChrome, [0, 0.69, 0.546], [0, 0.72, 0.528], 0.042, 0.042, 16, col.chrome);

  // Main upper backbone tube (neck -> seat post)
  const backbone = sampleCurve([
    [0, 0.82, 0.45],
    [0, 0.78, 0.24],
    [0, 0.65, -0.08],
    [0, 0.52, -0.34],
  ], 6);
  addSolidTube(pDark, backbone, 0.026, 12, col.frameDark);

  // Double-cradle front downtubes + bottom rails to rear axle plates
  for (const s of [-1, 1]) {
    const downRail = sampleCurve([
      [s * 0.032, 0.74, 0.50],
      [s * 0.095, 0.54, 0.42],
      [s * 0.115, 0.25, 0.28],
      [s * 0.125, 0.21, -0.06],
      [s * 0.135, 0.21, -0.36],
      [s * 0.155, rY - 0.02, rZ],
    ], 7);
    addSolidTube(pDark, downRail, 0.021, 10, col.frameDark);

    // Hardtail upper seat stays
    const seatStay = sampleCurve([
      [s * 0.085, 0.56, -0.26],
      [s * 0.145, 0.46, -0.50],
      [s * 0.155, rY + 0.015, rZ],
    ], 6);
    addSolidTube(pDark, seatStay, 0.019, 10, col.frameDark);

    // Rear axle mount triangular gusset plates
    addOrientedBox(pChrome, s * 0.155, rY, rZ, 0.016, 0.09, 0.11, col.chrome, 0.18);
  }

  // Cross-braces
  addRod(pDark, [-0.115, 0.24, 0.24], [0.115, 0.24, 0.24], 0.018, 0.018, 10, col.frameDark);
  addRod(pDark, [-0.13, 0.21, -0.34], [0.13, 0.21, -0.34], 0.020, 0.020, 10, col.frameDark);
  addRod(pDark, [-0.09, 0.56, -0.26], [0.09, 0.56, -0.26], 0.020, 0.020, 10, col.frameDark);

  // Raked telescopic front fork assembly
  const forkSpan = 0.105;
  for (const s of [-1, 1]) {
    const topP = [s * forkSpan, 0.90, 0.46];
    const midP = [s * forkSpan, 0.62, 0.66];
    const botP = [s * forkSpan, fY, fZ];
    // Upper chrome stanchion tube
    addRod(pChrome, topP, midP, 0.023, 0.023, 14, col.chrome);
    // Lower brushed slider leg
    addRod(pSteel, [s * forkSpan, 0.66, 0.632], botP, 0.031, 0.029, 14, col.steel);
    // Fork cap nut
    addRod(pChrome, topP, [s * forkSpan, 0.922, 0.445], 0.026, 0.022, 12, col.chrome);
  }
  // Upper and lower triple tree clamps
  addOrientedBox(pChrome, 0, 0.855, 0.485, 0.265, 0.028, 0.092, col.chrome, -0.60);
  addOrientedBox(pChrome, 0, 0.695, 0.595, 0.275, 0.034, 0.102, col.chrome, -0.60);

  // Sculpted teardrop custom fuel tank (smooth parametric closed loft)
  addParametricPatch(
    pPaint,
    30,
    24,
    (u, v) => {
      // u along length: 0 = front (z=+0.42), 1 = rear (z=-0.16)
      // v around cross-section: 0..1 full loop
      const z = lerp(0.42, -0.16, u);
      const env = Math.pow(Math.sin(Math.PI * u), 0.72);
      const taper = lerp(1.0, 0.48, smoothstep(0.28, 1.0, u));
      const halfWidth = 0.19 * env * taper + 0.008;
      const heightR = 0.135 * env * lerp(1.0, 0.62, u) + 0.008;
      const centerY = lerp(0.84, 0.66, u) + Math.sin(Math.PI * u) * 0.04;
      const ang = v * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      // Slight flat underside & crisp shoulder crease
      const yOff = sa >= 0 ? sa * heightR : sa * heightR * 0.42;
      const xOff = ca * halfWidth * (1.0 + 0.08 * smoothstep(-0.2, 0.6, sa));
      return [xOff, centerY + yOff, z];
    },
    (u, v, p) => {
      const ang = v * TAU;
      const sa = Math.sin(ang);
      // Classic Club GDL two-tone cream/terracotta scallop + burnt orange pinstripe
      const isTop = sa > 0.72;
      const isStripe = Math.abs(sa - 0.54) < 0.055 || (u > 0.14 && u < 0.82 && Math.abs(sa - 0.25) < 0.032);
      if (isStripe) return col.orange;
      if (isTop || (u > 0.24 && u < 0.72 && sa > 0.30 && sa < 0.52)) return col.cream;
      return col.copper;
    },
    { flip: true, aoStrength: 0.24 }
  );

  // Center chrome tank console strap + raised fuel cap
  const tankStrap = sampleCurve([
    [0, 0.90, 0.36],
    [0, 0.96, 0.22],
    [0, 0.91, 0.06],
    [0, 0.79, -0.09],
  ], 6);
  addSolidTube(pChrome, tankStrap, 0.022, 10, col.chrome);
  addRod(pChrome, [0.055, 0.935, 0.21], [0.055, 0.962, 0.21], 0.034, 0.030, 16, col.chrome);
  addRod(pDark, [0.055, 0.962, 0.21], [0.055, 0.970, 0.21], 0.022, 0.022, 12, col.orange);

  // Swept front fender hugging front tire
  addParametricPatch(
    pPaint,
    18,
    12,
    (u, v) => {
      // u along arc, v across width
      const ang = lerp(Math.PI * 0.22, Math.PI * 0.84, u);
      const vt = v * 2 - 1;
      const rF = fY + 0.024 - vt * vt * 0.028;
      const x = vt * 0.082;
      const y = fY + Math.sin(ang) * rF;
      const z = fZ + Math.cos(ang) * rF;
      return [x, y, z];
    },
    (u, v) => {
      const vt = Math.abs(v * 2 - 1);
      if (vt < 0.14) return col.cream;
      if (vt < 0.22) return col.orange;
      return col.copper;
    },
    { flip: true, aoStrength: 0.24 }
  );
  // Front fender inner liner for thickness
  addParametricPatch(
    pDark,
    18,
    8,
    (u, v) => {
      const ang = lerp(Math.PI * 0.22, Math.PI * 0.84, u);
      const vt = v * 2 - 1;
      const rF = fY + 0.017 - vt * vt * 0.028;
      return [vt * 0.080, fY + Math.sin(ang) * rF, fZ + Math.cos(ang) * rF];
    },
    col.frameDark,
    { flip: false, aoStrength: 0.35 }
  );
  // Front fender mounting stays
  for (const s of [-1, 1]) {
    addRod(pChrome, [s * forkSpan, fY + 0.09, fZ - 0.06], [s * 0.082, fY + 0.22, fZ + 0.24], 0.008, 0.008, 8, col.chrome);
    addRod(pChrome, [s * forkSpan, fY + 0.09, fZ - 0.06], [s * 0.082, fY + 0.18, fZ - 0.26], 0.008, 0.008, 8, col.chrome);
  }

  // Deep bobbed rear fender hugging massive wide rear tire (extends to z = -1.16)
  addParametricPatch(
    pPaint,
    24,
    14,
    (u, v) => {
      const ang = lerp(Math.PI * 0.30, Math.PI * 1.04, u);
      const vt = v * 2 - 1;
      const rF = rY + 0.030 - Math.pow(Math.abs(vt), 2.2) * 0.055;
      const x = vt * 0.148;
      const y = rY + Math.sin(ang) * rF;
      const z = rZ + Math.cos(ang) * rF;
      return [x, y, z];
    },
    (u, v) => {
      const vt = Math.abs(v * 2 - 1);
      if (vt < 0.14) return col.cream;
      if (vt < 0.21) return col.orange;
      return col.copper;
    },
    { flip: true, aoStrength: 0.22 }
  );
  addParametricPatch(
    pDark,
    24,
    10,
    (u, v) => {
      const ang = lerp(Math.PI * 0.30, Math.PI * 1.04, u);
      const vt = v * 2 - 1;
      const rF = rY + 0.022 - Math.pow(Math.abs(vt), 2.2) * 0.055;
      return [vt * 0.145, rY + Math.sin(ang) * rF, rZ + Math.cos(ang) * rF];
    },
    col.frameDark,
    { flip: false, aoStrength: 0.35 }
  );
  // Chrome rear fender struts
  for (const s of [-1, 1]) {
    const strut = sampleCurve([
      [s * 0.142, 0.56, -0.50],
      [s * 0.156, 0.62, -0.74],
      [s * 0.154, 0.57, -0.98],
    ], 5);
    addSolidTube(pChrome, strut, 0.012, 10, col.chrome);
  }

  // ---- Air-cooled 45-degree V-Twin Engine ----
  // Lower crankcase
  addLatheX(pSteel, 0, 0.34, 0.04, [
    [0, -0.11],
    [0.105, -0.11],
    [0.125, -0.08],
    [0.125, 0.08],
    [0.105, 0.11],
    [0, 0.11],
  ], 24, col.steel, { aoStrength: 0.30 });

  // Transmission housing behind crankcase
  addOrientedBox(pSteel, 0, 0.33, -0.14, 0.19, 0.16, 0.18, col.steel, 0);
  // Left primary belt drive cover (polished chrome teardrop)
  const primPts = sampleCurve([
    [-0.145, 0.34, 0.05],
    [-0.155, 0.34, -0.12],
    [-0.145, 0.33, -0.24],
  ], 5);
  addSolidTube(pChrome, primPts, (t) => lerp(0.088, 0.068, t), 16, col.chrome);
  addDiscX(pChrome, -0.20, 0.33, -0.24, 0, 0.064, 0.032, 20, col.copper);

  // Two finned V-Twin cylinders angled at +/- 22.5 degrees
  const cylAngles = [0.39, -0.39];
  for (const ang of cylAngles) {
    const dirY = Math.cos(ang);
    const dirZ = Math.sin(ang);
    const baseY = 0.42;
    const baseZ = 0.04;
    const topY = baseY + dirY * 0.24;
    const topZ = baseZ + dirZ * 0.24;
    // Cylinder core barrel
    addRod(pDark, [0, baseY, baseZ], [0, topY, topZ], 0.068, 0.068, 16, col.frameDark);
    // 8 crisp horizontal cooling fins per cylinder
    for (let f = 0; f < 8; f++) {
      const t = 0.08 + (f / 7) * 0.72;
      const fy = lerp(baseY, topY, t);
      const fz = lerp(baseZ, topZ, t);
      const finR = lerp(0.088, 0.098, f / 7);
      addOrientedBox(pSteel, 0, fy, fz, finR * 1.95, 0.011, finR * 1.85, f % 2 === 0 ? col.steel : col.chrome, ang);
    }
    // Chrome rocker box head cover
    addOrientedBox(pChrome, 0, topY + dirY * 0.028, topZ + dirZ * 0.028, 0.165, 0.056, 0.145, col.chrome, ang);
    // Twin pushrod tubes on right (+X) side
    for (const pr of [-0.028, 0.028]) {
      addRod(
        pChrome,
        [0.088, baseY + 0.02, baseZ + pr],
        [0.088, topY - 0.01, topZ + dirZ * 0.01 + pr * 0.9],
        0.010,
        0.010,
        8,
        col.chrome
      );
    }
  }

  // Right-side oval chrome air cleaner / carburetor scoop
  addLatheX(pChrome, 0.145, 0.56, 0.04, [
    [0, -0.02],
    [0.082, -0.01],
    [0.088, 0.022],
    [0.070, 0.044],
    [0, 0.046],
  ], 22, (u) => (u > 0.65 && u < 0.85 ? col.orange : col.chrome));

  // ---- Dual swept drag exhaust pipes on right (+X) side ----
  const upperPipe = sampleCurve([
    [0.06, 0.61, 0.16],
    [0.19, 0.56, 0.15],
    [0.21, 0.36, 0.04],
    [0.20, 0.30, -0.22],
    [0.20, 0.29, -0.66],
    [0.20, 0.29, -1.04],
  ], 8);
  addSolidTube(pChrome, upperPipe, 0.027, 14, (t) => (t < 0.22 ? col.bronze : col.chrome));
  // Hollow black exhaust tip bore
  addRod(pDark, [0.20, 0.29, -1.01], [0.20, 0.29, -1.044], 0.021, 0.021, 12, col.frameDark);

  const lowerPipe = sampleCurve([
    [0.06, 0.60, -0.07],
    [0.18, 0.51, -0.10],
    [0.205, 0.27, -0.16],
    [0.20, 0.21, -0.34],
    [0.20, 0.21, -0.68],
    [0.20, 0.21, -1.02],
  ], 8);
  addSolidTube(pChrome, lowerPipe, 0.027, 14, (t) => (t < 0.22 ? col.bronze : col.chrome));
  addRod(pDark, [0.20, 0.21, -0.99], [0.20, 0.21, -1.024], 0.021, 0.021, 12, col.frameDark);

  // Oil tank barrel under the seat
  addLatheX(pDark, 0, 0.45, -0.34, [
    [0, -0.12],
    [0.088, -0.12],
    [0.092, -0.09],
    [0.092, 0.09],
    [0.088, 0.12],
    [0, 0.12],
  ], 20, col.frameDark);
  addDiscX(pChrome, 0.124, 0.45, -0.34, 0, 0.062, 0.014, 16, col.chrome);

  // Tucked left-side kickstand
  const stand = sampleCurve([
    [-0.14, 0.20, -0.04],
    [-0.16, 0.16, -0.22],
    [-0.18, 0.17, -0.36],
  ], 4);
  addSolidTube(pChrome, stand, 0.011, 8, col.chrome);
}

/**
 * Build Cabin_Glazing_Trim: smoked café flyscreen windshield, chrome mounting trim, teardrop mirrors, tank badges.
 */
function buildGlazingTrim(grp, mats, col) {
  const pGlass = createPrimPool(grp, mats.glass, "trim_glass");
  const pChrome = createPrimPool(grp, mats.chrome, "trim_chrome");
  const pPaint = createPrimPool(grp, mats.paint, "trim_paint");

  // Curved smoked flyscreen windshield above headlight
  addParametricPatch(
    pGlass,
    18,
    12,
    (u, v) => {
      const vt = v * 2 - 1; // -1..1 width
      const w = lerp(0.145, 0.115, u);
      const x = vt * w;
      const arch = Math.cos(vt * Math.PI * 0.42);
      const y = lerp(0.86, 1.07, u) + arch * 0.025 * u;
      const z = lerp(0.65, 0.50, u) + arch * 0.055;
      return [x, y, z];
    },
    col.glassTint,
    { flip: true, aoStrength: 0.12 }
  );

  // Outer chrome trim frame hugging windshield edges
  const leftEdge = [];
  const rightEdge = [];
  const topEdge = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const w = lerp(0.145, 0.115, u);
    const arch = Math.cos(Math.PI * 0.42);
    leftEdge.push([-w, lerp(0.86, 1.07, u) + arch * 0.025 * u, lerp(0.65, 0.50, u) + arch * 0.055]);
    rightEdge.push([w, lerp(0.86, 1.07, u) + arch * 0.025 * u, lerp(0.65, 0.50, u) + arch * 0.055]);
  }
  for (let j = 0; j <= 10; j++) {
    const vt = (j / 10) * 2 - 1;
    const arch = Math.cos(vt * Math.PI * 0.42);
    topEdge.push([vt * 0.115, 1.07 + arch * 0.025, 0.50 + arch * 0.055]);
  }
  addSolidTube(pChrome, leftEdge, 0.006, 8, col.chrome);
  addSolidTube(pChrome, rightEdge, 0.006, 8, col.chrome);
  addSolidTube(pChrome, topEdge, 0.006, 8, col.chrome);

  // Twin windshield mounting brackets from upper triple tree
  for (const s of [-1, 1]) {
    addRod(pChrome, [s * 0.10, 0.855, 0.50], [s * 0.135, 0.90, 0.625], 0.008, 0.007, 8, col.chrome);
  }

  // Wide chrome teardrop side mirrors (reaching +/-0.46m wide, peak ~1.24m high)
  for (const s of [-1, 1]) {
    const stalk = sampleCurve([
      [s * 0.34, 1.155, 0.30],
      [s * 0.40, 1.21, 0.31],
      [s * 0.435, 1.215, 0.305],
    ], 5);
    addSolidTube(pChrome, stalk, 0.006, 8, col.chrome);
    // Mirror housing ellipsoid
    const mb = pChrome.get(200);
    mb.addSphere(s * 0.425, 1.212, 0.298, 0.035, 0.028, 0.016, 8, 12, col.chrome, { aoStrength: 0.12 });
    const mg = pGlass.get(120);
    mg.addSphere(s * 0.425, 1.212, 0.289, 0.030, 0.022, 0.008, 6, 10, col.mirrorTint, { aoStrength: 0.08 });
  }

  // Club GDL winged tank emblem medallions (left & right sides of teardrop tank)
  for (const s of [-1, 1]) {
    const mx = s * 0.172;
    addDiscX(pPaint, mx, 0.80, 0.18, 0, 0.044, 0.012, 18, col.emerald);
    addDiscX(pChrome, mx + s * 0.004, 0.80, 0.18, 0.036, 0.048, 0.010, 18, col.chrome);
    addOrientedBox(pChrome, mx + s * 0.006, 0.80, 0.18, 0.008, 0.016, 0.13, col.orange, 0.12);
  }
}

/**
 * Build Interior_Seats_Dash: leather solo saddle, pillion pad, sissy bar, ape-hanger bars, grips, levers, gauge pods, forward pegs.
 */
function buildSeatsDash(grp, mats, col) {
  const pLeather = createPrimPool(grp, mats.leather, "seat_leather");
  const pChrome = createPrimPool(grp, mats.chrome, "dash_chrome");
  const pDark = createPrimPool(grp, mats.dark, "dash_dark");
  const pPaint = createPrimPool(grp, mats.paint, "dash_paint");

  // Sculpted solo chopper leather saddle with diamond-stitch tone bands
  addParametricPatch(
    pLeather,
    22,
    18,
    (u, v) => {
      // u: 0 = tank nose (z=-0.06), 1 = lumbar kick-up (z=-0.50)
      const z = lerp(-0.06, -0.50, u);
      const env = Math.pow(Math.sin(Math.PI * (0.1 + u * 0.84)), 0.55);
      const hw = lerp(0.068, 0.155, smoothstep(0.0, 0.55, u)) * (1.0 - 0.16 * smoothstep(0.75, 1.0, u));
      const ang = v * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const kick = 0.095 * Math.pow(smoothstep(0.55, 1.0, u), 1.6);
      const baseY = lerp(0.60, 0.55, Math.sin(u * Math.PI * 0.8)) + kick;
      const hR = (0.042 + 0.018 * env);
      const yOff = sa >= 0 ? sa * hR * 0.72 : sa * hR * 0.36;
      return [ca * hw, baseY + yOff, z];
    },
    (u, v) => {
      const ang = v * TAU;
      const sa = Math.sin(ang);
      if (sa > 0.25) {
        // Subtle diamond-stitch leather relief shading
        const stitch = Math.sin(u * 34 + v * 28) * Math.sin(u * 34 - v * 28);
        return stitch > 0.52 ? shadeColor(col.leather, 0.76) : shadeColor(col.leather, 1.04);
      }
      return shadeColor(col.leather, 0.82);
    },
    { flip: true, aoStrength: 0.26 }
  );

  // Small passenger pillion pad behind solo seat
  addOrientedBox(pLeather, 0, 0.655, -0.66, 0.185, 0.052, 0.24, col.leather, -0.22);

  // Classic tall chrome sissy bar + padded backrest
  for (const s of [-1, 1]) {
    const bar = sampleCurve([
      [s * 0.145, 0.59, -0.82],
      [s * 0.125, 0.86, -0.94],
      [s * 0.075, 1.12, -1.03],
      [0, 1.21, -1.06],
    ], 7);
    addSolidTube(pChrome, bar, 0.011, 10, col.chrome);
  }
  addOrientedBox(pLeather, 0, 0.90, -0.94, 0.22, 0.12, 0.048, col.leather, -0.34);
  addOrientedBox(pChrome, 0, 0.90, -0.964, 0.23, 0.13, 0.012, col.chrome, -0.34);

  // Ape-hanger handlebars with chrome risers
  for (const s of [-1, 1]) {
    addRod(pChrome, [s * 0.052, 0.865, 0.455], [s * 0.052, 0.955, 0.425], 0.014, 0.014, 10, col.chrome);
    const barHalf = sampleCurve([
      [0, 0.955, 0.425],
      [s * 0.14, 0.955, 0.42],
      [s * 0.22, 1.07, 0.37],
      [s * 0.30, 1.16, 0.32],
      [s * 0.45, 1.135, 0.25],
    ], 8);
    addSolidTube(pChrome, barHalf, 0.0135, 12, col.chrome);

    // Textured rubber handgrip (outer reach ~0.46m)
    addRod(pDark, [s * 0.33, 1.154, 0.306], [s * 0.455, 1.134, 0.248], 0.0185, 0.0185, 12, col.frameDark);
    // Chrome bar-end cap
    addRod(pChrome, [s * 0.455, 1.134, 0.248], [s * 0.460, 1.133, 0.246], 0.0195, 0.015, 10, col.chrome);

    // Control switch housing + brake/clutch lever
    addOrientedBox(pDark, s * 0.30, 1.158, 0.322, 0.044, 0.044, 0.048, col.frameDark, 0.18);
    const lever = sampleCurve([
      [s * 0.31, 1.152, 0.352],
      [s * 0.37, 1.142, 0.338],
      [s * 0.425, 1.130, 0.308],
    ], 4);
    addSolidTube(pChrome, lever, 0.0055, 8, col.chrome);
  }

  // Twin round chrome speedometer & tachometer gauge pods
  for (const s of [-1, 1]) {
    const gx = s * 0.056;
    const gy = 0.94;
    const gz = 0.49;
    addRod(pChrome, [gx, gy - 0.018, gz + 0.025], [gx, gy + 0.022, gz - 0.028], 0.039, 0.042, 20, col.chrome);
    // Gauge dial face with warm orange needle
    addRod(pDark, [gx, gy + 0.020, gz - 0.025], [gx, gy + 0.024, gz - 0.030], 0.035, 0.035, 20, col.frameDark);
    addOrientedBox(pPaint, gx + s * 0.008, gy + 0.026, gz - 0.032, 0.005, 0.026, 0.004, col.orange, -0.68, 0, s * 0.5);
  }

  // Forward footpegs & control pedals
  for (const s of [-1, 1]) {
    addRod(pChrome, [s * 0.115, 0.25, 0.28], [s * 0.245, 0.245, 0.29], 0.014, 0.014, 10, col.chrome);
    addRod(pDark, [s * 0.215, 0.246, 0.29], [s * 0.295, 0.242, 0.29], 0.018, 0.018, 12, col.frameDark);
    // Pedal arm
    addRod(pChrome, [s * 0.22, 0.25, 0.29], [s * 0.22, 0.31, 0.35], 0.008, 0.008, 8, col.chrome);
    addOrientedBox(pDark, s * 0.22, 0.315, 0.36, 0.046, 0.014, 0.028, col.frameDark, 0.4);
  }
}

/**
 * Build Headlights_Taillights_Bumper: chrome bullet headlamp, amber signals, rear taillight & plate, low highway crash bar.
 */
function buildLightsAndBumper(grp, mats, col) {
  const pChrome = createPrimPool(grp, mats.chrome, "lights_chrome");
  const pDark = createPrimPool(grp, mats.dark, "lights_dark");
  const pHead = createPrimPool(grp, mats.headlight, "lights_head");
  const pAmber = createPrimPool(grp, mats.amber, "lights_amber");
  const pTail = createPrimPool(grp, mats.taillight, "lights_tail");

  // Main round chrome bullet headlight nacelle
  const hY = 0.805;
  const hZ = 0.62;
  const mb = pChrome.get(300);
  mb.addSphere(0, hY, hZ - 0.02, 0.088, 0.088, 0.115, 10, 20, col.chrome, { aoStrength: 0.18 });
  // Headlight bezel ring
  addRod(pChrome, [0, hY, hZ + 0.035], [0, hY, hZ + 0.078], 0.092, 0.088, 24, col.chrome);
  // Warm amber-white emissive lens dome
  const hl = pHead.get(200);
  hl.addSphere(0, hY, hZ + 0.070, 0.078, 0.078, 0.026, 8, 18, col.headlight, { aoStrength: 0.05 });

  // Front amber bullet turn signals on lower triple tree stalks
  for (const s of [-1, 1]) {
    addRod(pChrome, [s * 0.125, 0.695, 0.59], [s * 0.20, 0.695, 0.61], 0.008, 0.008, 8, col.chrome);
    const tc = pChrome.get(160);
    tc.addSphere(s * 0.205, 0.695, 0.605, 0.024, 0.024, 0.032, 8, 12, col.chrome, { aoStrength: 0.15 });
    const ta = pAmber.get(120);
    ta.addSphere(s * 0.205, 0.695, 0.628, 0.020, 0.020, 0.014, 6, 12, col.amber, { aoStrength: 0.05 });
  }

  // Rear taillight bar & arched license plate bracket (reaches z = -1.19m exact)
  addOrientedBox(pChrome, 0, 0.50, -1.075, 0.14, 0.044, 0.042, col.chrome, -0.45);
  addOrientedBox(pTail, 0, 0.50, -1.095, 0.118, 0.028, 0.020, col.taillight, -0.45);
  // Rear license plate holder
  addOrientedBox(pDark, 0, 0.39, -1.145, 0.165, 0.095, 0.014, col.frameDark, -0.42);
  addOrientedBox(pChrome, 0, 0.39, -1.154, 0.152, 0.082, 0.008, col.cream, -0.42);
  // Outer rear trailing bumper guard tip at z = -1.186
  addOrientedBox(pChrome, 0, 0.34, -1.178, 0.17, 0.018, 0.022, col.chrome, -0.2);

  // Rear amber turn signals on fender struts
  for (const s of [-1, 1]) {
    addRod(pChrome, [s * 0.155, 0.55, -0.96], [s * 0.215, 0.55, -0.97], 0.008, 0.008, 8, col.chrome);
    const tc = pChrome.get(160);
    tc.addSphere(s * 0.22, 0.55, -0.965, 0.022, 0.022, 0.030, 8, 12, col.chrome, { aoStrength: 0.15 });
    const ta = pAmber.get(120);
    ta.addSphere(s * 0.22, 0.55, -0.988, 0.018, 0.018, 0.012, 6, 12, col.amber, { aoStrength: 0.05 });
  }

  // Low chrome engine highway crash bar (bumper) framing the front downtubes
  const crashBar = sampleCurve([
    [0, 0.56, 0.44],
    [0.24, 0.54, 0.41],
    [0.34, 0.40, 0.36],
    [0.28, 0.24, 0.31],
    [0, 0.21, 0.30],
    [-0.28, 0.24, 0.31],
    [-0.34, 0.40, 0.36],
    [-0.24, 0.54, 0.41],
    [0, 0.56, 0.44],
  ], 6);
  addSolidTube(pChrome, crashBar, 0.016, 12, col.chrome);
  // Rubber anti-slip highway pads on crash bar
  for (const s of [-1, 1]) {
    addRod(pDark, [s * 0.315, 0.45, 0.375], [s * 0.335, 0.35, 0.348], 0.021, 0.021, 10, col.frameDark);
  }
}

function main() {
  const entry = loadQueueEntry(SHARD_ID);
  const scene = new GltfSceneBuilder(`${entry.id}_${entry.title}`);

  // Linear PBR color palette (strictly warm, zero cool-blue/cyan)
  const col = {
    cream: hexToLinear("#E8DEC8"),
    sand: hexToLinear("#D6C5AA"),
    copper: hexToLinear("#B86B43"),
    ivory: hexToLinear("#F2EFE9"),
    darkGray: hexToLinear("#4A4845"),
    frameDark: hexToLinear("#262422"),
    rubber: hexToLinear("#211F1D"),
    tread: hexToLinear("#181715"),
    emerald: hexToLinear("#2D6A4F"),
    orange: hexToLinear("#FF6B00"),
    chrome: hexToLinear("#D6D0C6"),
    steel: hexToLinear("#9A958E"),
    bronze: hexToLinear("#A87E52"),
    leather: hexToLinear("#6E4229"),
    glassTint: hexToLinear("#3E3226", 0.46),
    mirrorTint: hexToLinear("#C2BBB0", 0.85),
    headlight: hexToLinear("#FFE6BE"),
    amber: hexToLinear("#FF8A1F"),
    taillight: hexToLinear("#D9381E"),
  };

  const mats = {
    paint: scene.addMaterial("Chopper_Paint_Copper", {
      metallicFactor: 0.32,
      roughnessFactor: 0.28,
    }),
    chrome: scene.addMaterial("Chopper_Chrome", {
      metallicFactor: 0.94,
      roughnessFactor: 0.16,
    }),
    steel: scene.addMaterial("Chopper_Brushed_Steel", {
      metallicFactor: 0.82,
      roughnessFactor: 0.34,
    }),
    bronze: scene.addMaterial("Chopper_Heat_Bronze", {
      metallicFactor: 0.88,
      roughnessFactor: 0.26,
    }),
    dark: scene.addMaterial("Chopper_Frame_Dark", {
      metallicFactor: 0.28,
      roughnessFactor: 0.62,
    }),
    rubber: scene.addMaterial("Chopper_Tire_Rubber", {
      metallicFactor: 0.02,
      roughnessFactor: 0.88,
    }),
    leather: scene.addMaterial("Chopper_Saddle_Leather", {
      metallicFactor: 0.04,
      roughnessFactor: 0.78,
    }),
    glass: scene.addMaterial("Chopper_Smoked_Flyscreen", {
      metallicFactor: 0.15,
      roughnessFactor: 0.12,
      alphaMode: "BLEND",
      doubleSided: true,
    }),
    headlight: scene.addMaterial("Chopper_Headlight_Warm", {
      metallicFactor: 0.1,
      roughnessFactor: 0.15,
      emissiveFactor: [1.0, 0.86, 0.60],
    }),
    amber: scene.addMaterial("Chopper_Amber_Signal", {
      metallicFactor: 0.1,
      roughnessFactor: 0.22,
      emissiveFactor: [1.0, 0.46, 0.08],
    }),
    taillight: scene.addMaterial("Chopper_Taillight_Red", {
      metallicFactor: 0.1,
      roughnessFactor: 0.2,
      emissiveFactor: [0.95, 0.22, 0.08],
    }),
  };

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNodeIndices = [];

  const addPart = (partName, buildFn) => {
    const grp = scene.createMeshGroup(partName);
    buildFn(grp);
    const nodeIdx = scene.addNode({ name: partName, mesh: grp.index });
    childNodeIndices.push(nodeIdx);
  };

  addPart("Chassis_Body_Shell", (g) => buildChassisBody(g, mats, col));
  addPart("Cabin_Glazing_Trim", (g) => buildGlazingTrim(g, mats, col));
  addPart("Interior_Seats_Dash", (g) => buildSeatsDash(g, mats, col));

  const frontWheelCfg = {
    centerZ: 0.86,
    outerR: 0.33,
    rimR: 0.245,
    halfW: 0.068,
    tireSegs: 44,
    spokeCount: 18,
    hasRotor: true,
    rotorR: 0.155,
    hasPulley: false,
    pulleyR: 0,
    rubberCol: col.rubber,
    treadCol: col.tread,
    chromeCol: col.chrome,
    steelCol: col.steel,
    darkCol: col.frameDark,
    accentCol: col.orange,
    copperCol: col.copper,
  };

  const rearWheelCfg = {
    centerZ: -0.78,
    outerR: 0.31,
    rimR: 0.205,
    halfW: 0.132,
    tireSegs: 48,
    spokeCount: 20,
    hasRotor: false,
    rotorR: 0.145,
    hasPulley: false,
    pulleyR: 0.165,
    rubberCol: col.rubber,
    treadCol: col.tread,
    chromeCol: col.chrome,
    steelCol: col.steel,
    darkCol: col.frameDark,
    accentCol: col.orange,
    copperCol: col.copper,
  };

  addPart("WheelFL", (g) => buildHalfWheel(g, mats, -1, { ...frontWheelCfg, name: "WheelFL" }));
  addPart("WheelFR", (g) => buildHalfWheel(g, mats, 1, { ...frontWheelCfg, name: "WheelFR" }));
  addPart("WheelRL", (g) => buildHalfWheel(g, mats, -1, { ...rearWheelCfg, name: "WheelRL", hasPulley: true }));
  addPart("WheelRR", (g) => buildHalfWheel(g, mats, 1, { ...rearWheelCfg, name: "WheelRR", hasRotor: true }));
  addPart("Headlights_Taillights_Bumper", (g) => buildLightsAndBumper(g, mats, col));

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

  const glbPath = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(glbPath);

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
    parts: entry.requiredParts,
    stats,
  };

  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  console.log(`[OK] ${entry.id} built: ${stats.triangles} tris, ${stats.vertices} verts, ${stats.kb} KB, nodes=${stats.nodes}`);
  console.log(`     bboxMin=${JSON.stringify(stats.bboxMin)} bboxMax=${JSON.stringify(stats.bboxMax)}`);
}

main();
