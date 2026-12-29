#!/usr/bin/env node
/**
 * Wave-6 Articulated Vehicle Shard Builder: A09
 * Tapatio Tour Autobus Dos Pisos Descapotable (Guadalajara Open-Top Double-Decker Tour Bus)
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
const SHARD_ID = "A09";
const BUILDER_NAME = "build_A09.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? []);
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

/**
 * Adds a smooth parametric patch with finite-difference normals and vertical AO baking.
 */
function addPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const aoScale = opts.aoScale ?? 1.4;
  const flip = Boolean(opts.flip);
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const skipCell = opts.skipCell ?? null;

  const pts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      pts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const ids = new Int32Array(needed);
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
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / aoScale));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.25, 1.06));
      ids[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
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
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

/**
 * Adds a rounded chamfered box using subdivided corner bevels or standard box for compact details.
 */
function addBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  pool.get(24).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

/**
 * Adds a cylinder along an arbitrary axis from p0 to p1.
 */
function addCylinderBetween(pool, p0, p1, r0, r1, segs, rgba, opts = {}) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) return;
  const dir = [dx / len, dy / len, dz / len];
  const ref = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const side = norm3(...cross3(dir[0], dir[1], dir[2], ref[0], ref[1], ref[2]));
  const bin = norm3(...cross3(side[0], side[1], side[2], dir[0], dir[1], dir[2]));

  const cap0 = opts.cap0 ?? true;
  const cap1 = opts.cap1 ?? true;
  const mb = pool.get((segs + 1) * 4 + 8);
  const aoStr = opts.aoStrength ?? 0.25;
  const groundY = opts.groundY ?? 0.0;

  const s0 = mb.vertexCount;
  const s1 = s0 + segs + 1;
  const verts0 = [];
  const verts1 = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rx = side[0] * ca + bin[0] * sa;
    const ry = side[1] * ca + bin[1] * sa;
    const rz = side[2] * ca + bin[2] * sa;
    verts0.push([p0[0] + rx * r0, p0[1] + ry * r0, p0[2] + rz * r0, rx, ry, rz]);
    verts1.push([p1[0] + rx * r1, p1[1] + ry * r1, p1[2] + rz * r1, rx, ry, rz]);
  }
  for (let i = 0; i <= segs; i++) {
    const v = verts0[i];
    const f = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-Math.max(0, v[1] - groundY) / 1.2));
    mb.addVertex(v[0], v[1], v[2], v[3], v[4], v[5], i / segs, 0, shadeColor(rgba, f));
  }
  for (let i = 0; i <= segs; i++) {
    const v = verts1[i];
    const f = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-Math.max(0, v[1] - groundY) / 1.2));
    mb.addVertex(v[0], v[1], v[2], v[3], v[4], v[5], i / segs, 1, shadeColor(rgba, f));
  }
  for (let i = 0; i < segs; i++) {
    mb.addQuad(s0 + i, s1 + i, s1 + i + 1, s0 + i + 1);
  }
  if (cap0 && r0 > 1e-4) {
    const f = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-Math.max(0, p0[1] - groundY) / 1.2));
    const c = mb.addVertex(p0[0], p0[1], p0[2], -dir[0], -dir[1], -dir[2], 0.5, 0.5, shadeColor(rgba, f * 0.92));
    const rs = mb.vertexCount;
    for (let i = 0; i <= segs; i++) {
      const v = verts0[i];
      mb.addVertex(v[0], v[1], v[2], -dir[0], -dir[1], -dir[2], 0.5, 0.5, shadeColor(rgba, f * 0.92));
    }
    for (let i = 0; i < segs; i++) {
      mb.addTriangle(c, rs + i + 1, rs + i);
    }
  }
  if (cap1 && r1 > 1e-4) {
    const f = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-Math.max(0, p1[1] - groundY) / 1.2));
    const c = mb.addVertex(p1[0], p1[1], p1[2], dir[0], dir[1], dir[2], 0.5, 0.5, shadeColor(rgba, f * 0.98));
    const rs = mb.vertexCount;
    for (let i = 0; i <= segs; i++) {
      const v = verts1[i];
      mb.addVertex(v[0], v[1], v[2], dir[0], dir[1], dir[2], 0.5, 0.5, shadeColor(rgba, f * 0.98));
    }
    for (let i = 0; i < segs; i++) {
      mb.addTriangle(c, rs + i, rs + i + 1);
    }
  }
}

/**
 * Adds a smooth swept tube along a 3D polyline.
 */
function addTube(pool, pts, radius, segs, rgba, opts = {}) {
  pool.get((pts.length + 1) * (segs + 1) + 4).addTube(pts, radius, segs, rgba, opts);
}

/**
 * Adds a rounded corner passenger seat (molded coach seat with cushion, backrest, headrest, armrests).
 */
function addCoachSeat(poolSeat, poolTrim, cx, yBase, cz, facingZ, seatW, rgbaSeat, rgbaFrame, opts = {}) {
  const dir = facingZ >= 0 ? 1 : -1;
  const openTop = Boolean(opts.openTop);
  // Pedestal leg
  addBox(poolTrim, cx, yBase + 0.14, cz - dir * 0.08, seatW * 0.34, 0.28, 0.10, rgbaFrame);
  // Floor flange
  addBox(poolTrim, cx, yBase + 0.015, cz - dir * 0.08, seatW * 0.52, 0.03, 0.22, shadeColor(rgbaFrame, 0.85));
  // Lower cushion
  addBox(poolSeat, cx, yBase + 0.32, cz + dir * 0.06, seatW, 0.10, 0.44, rgbaSeat, { aoStrength: 0.20 });
  // Front knee bolster lip
  addCylinderBetween(
    poolSeat,
    [cx - seatW * 0.49, yBase + 0.31, cz + dir * 0.27],
    [cx + seatW * 0.49, yBase + 0.31, cz + dir * 0.27],
    0.052, 0.052, 8, rgbaSeat, { aoStrength: 0.20 }
  );
  // Reclined backrest
  const backH = openTop ? 0.54 : 0.62;
  addPatch(
    poolSeat,
    4,
    5,
    (u, v) => {
      const lx = (u - 0.5) * seatW;
      const ly = yBase + 0.34 + v * backH;
      const lz = cz - dir * (0.14 + v * 0.10) + (Math.cos((u - 0.5) * Math.PI) * 0.025) * dir;
      return [cx + lx, ly, lz];
    },
    (u, v) => shadeColor(rgbaSeat, 0.90 + 0.14 * v),
    { aoStrength: 0.18, flip: dir < 0 }
  );
  // Back shell plate
  addBox(poolTrim, cx, yBase + 0.34 + backH * 0.48, cz - dir * 0.22, seatW * 0.96, backH * 0.92, 0.055, shadeColor(rgbaFrame, 1.05), { aoStrength: 0.22 });
  // Sculpted headrest cap
  addCylinderBetween(
    poolSeat,
    [cx - seatW * 0.34, yBase + 0.34 + backH, cz - dir * 0.24],
    [cx + seatW * 0.34, yBase + 0.34 + backH, cz - dir * 0.24],
    0.052, 0.052, 8, shadeColor(rgbaSeat, 1.08), { aoStrength: 0.16 }
  );
  // Top grab handle
  if (!opts.noGrab) {
    addTube(
      poolTrim,
      [
        [cx - seatW * 0.28, yBase + 0.34 + backH + 0.01, cz - dir * 0.24],
        [cx - seatW * 0.22, yBase + 0.34 + backH + 0.07, cz - dir * 0.25],
        [cx + seatW * 0.22, yBase + 0.34 + backH + 0.07, cz - dir * 0.25],
        [cx + seatW * 0.28, yBase + 0.34 + backH + 0.01, cz - dir * 0.24],
      ],
      0.013, 6, opts.grabColor ?? rgbaFrame
    );
  }
  // Armrests
  for (const sx of [-1, 1]) {
    const ax = cx + sx * (seatW * 0.48);
    addBox(poolTrim, ax, yBase + 0.49, cz + dir * 0.01, 0.042, 0.04, 0.34, shadeColor(rgbaFrame, 0.92));
    addBox(poolTrim, ax, yBase + 0.40, cz - dir * 0.12, 0.036, 0.16, 0.05, shadeColor(rgbaFrame, 0.88));
  }
}

/**
 * Adds a high-detail commercial coach wheel revolved around the X axis,
 * resting strictly at Y = axleY - outerR (= 0.000).
 */
function addCoachWheel(poolTire, poolRim, poolDark, poolMetal, cx, axleY, cz, outerR, width, isOuterLeft, opts = {}) {
  const halfW = width * 0.5;
  const rimR = outerR * 0.56;
  const sideSign = isOuterLeft ? -1 : 1; // outward face along X
  const nSeg = opts.segs ?? 28;
  const profile = [
    [-halfW * 0.72, rimR],
    [-halfW * 0.94, rimR + (outerR - rimR) * 0.25],
    [-halfW, rimR + (outerR - rimR) * 0.58],
    [-halfW * 0.92, outerR * 0.97],
    [-halfW * 0.74, outerR],
    [-halfW * 0.36, outerR],
    [-halfW * 0.28, outerR - 0.012],
    [-halfW * 0.18, outerR],
    [halfW * 0.18, outerR],
    [halfW * 0.28, outerR - 0.012],
    [halfW * 0.36, outerR],
    [halfW * 0.74, outerR],
    [halfW * 0.92, outerR * 0.97],
    [halfW, rimR + (outerR - rimR) * 0.58],
    [halfW * 0.94, rimR + (outerR - rimR) * 0.25],
    [halfW * 0.72, rimR],
  ];

  // Revolve tire profile around X axis
  const mbTire = poolTire.get((profile.length + 1) * (nSeg + 1) + 16);
  const baseIdx = [];
  for (let p = 0; p < profile.length; p++) {
    const [px, pr] = profile[p];
    const row = mbTire.vertexCount;
    baseIdx.push(row);
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = axleY + pr * sa;
      const z = cz + pr * ca;
      // Normal approximate
      const pPrev = profile[Math.max(0, p - 1)];
      const pNext = profile[Math.min(profile.length - 1, p + 1)];
      const tx = pNext[0] - pPrev[0];
      const tr = pNext[1] - pPrev[1];
      let nx = -tr;
      let nr = tx;
      const nl = Math.hypot(nx, nr) || 1;
      nx /= nl;
      nr /= nl;
      const ny = nr * sa;
      const nz = nr * ca;
      const groundAO = 0.62 + 0.38 * clamp(y / (outerR * 1.4), 0, 1);
      mbTire.addVertex(
        cx + px, y, z,
        nx, ny, nz,
        i / nSeg * 4, p / profile.length,
        shadeColor(opts.tireColor, groundAO)
      );
    }
  }
  for (let p = 0; p < profile.length - 1; p++) {
    for (let i = 0; i < nSeg; i++) {
      const a = baseIdx[p] + i;
      const b = baseIdx[p] + i + 1;
      const c = baseIdx[p + 1] + i + 1;
      const d = baseIdx[p + 1] + i;
      mbTire.addQuad(a, b, c, d);
    }
  }

  // Subtle tread shoulder blocks around circumference
  const treadCount = opts.treadBlocks ?? 24;
  for (let t = 0; t < treadCount; t++) {
    const a = (TAU * t) / treadCount;
    const tr = outerR - 0.008;
    const ty = axleY + tr * Math.sin(a);
    const tz = cz + tr * Math.cos(a);
    for (const sx of [-1, 1]) {
      const bx = cx + sx * (halfW * 0.54);
      const mbT = poolTire.get(24);
      const ca = Math.cos(a), sa = Math.sin(a);
      const bw = 0.055;
      const bh = 0.011;
      const bl = 0.052;
      const pt = (lx, lr, lt) => [
        bx + lx,
        ty + lr * sa - lt * ca,
        tz + lr * ca + lt * sa,
      ];
      const p0 = pt(-bw * 0.5, 0, -bl * 0.5);
      const p1 = pt(bw * 0.5, 0, -bl * 0.5);
      const p2 = pt(bw * 0.5, 0, bl * 0.5);
      const p3 = pt(-bw * 0.5, 0, bl * 0.5);
      const q0 = pt(-bw * 0.45, bh, -bl * 0.45);
      const q1 = pt(bw * 0.45, bh, -bl * 0.45);
      const q2 = pt(bw * 0.45, bh, bl * 0.45);
      const q3 = pt(-bw * 0.45, bh, bl * 0.45);
      const col = shadeColor(opts.tireColor, 0.72 + 0.25 * clamp(ty / (outerR * 1.4), 0, 1));
      mbT.addFlatQuad(q0, q1, q2, q3, col, { aoStrength: 0.12 });
      mbT.addFlatQuad(p0, p1, q1, q0, col, { aoStrength: 0.12 });
      mbT.addFlatQuad(p2, p3, q3, q2, col, { aoStrength: 0.12 });
    }
  }

  // Aluminum Alcoa-style dish rim (revolved around X)
  const rimProfile = opts.deepDish
    ? [
        [sideSign * halfW * 0.74, rimR],
        [sideSign * halfW * 0.62, rimR * 0.94],
        [sideSign * halfW * 0.12, rimR * 0.80],
        [sideSign * halfW * 0.04, rimR * 0.44],
        [sideSign * halfW * 0.36, rimR * 0.34],
        [sideSign * halfW * 0.40, 0.08],
      ]
    : [
        [sideSign * halfW * 0.72, rimR],
        [sideSign * halfW * 0.64, rimR * 0.95],
        [sideSign * halfW * 0.46, rimR * 0.82],
        [sideSign * halfW * 0.60, rimR * 0.46],
        [sideSign * halfW * 0.74, rimR * 0.34],
        [sideSign * halfW * 0.78, 0.08],
      ];
  const orderedProf = sideSign > 0 ? rimProfile : [...rimProfile].reverse();
  const rSeg = 22;
  const mbRim = poolRim.get((orderedProf.length + 1) * (rSeg + 1) + 20);
  const rIdx = [];
  for (let p = 0; p < orderedProf.length; p++) {
    const [px, pr] = orderedProf[p];
    const row = mbRim.vertexCount;
    rIdx.push(row);
    for (let i = 0; i <= rSeg; i++) {
      const a = (TAU * i) / rSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = axleY + pr * sa;
      const z = cz + pr * ca;
      mbRim.addVertex(
        cx + px, y, z,
        sideSign * 0.85, sa * 0.35, ca * 0.35,
        i / rSeg, p / orderedProf.length,
        shadeColor(opts.rimColor, 0.86 + 0.16 * clamp(y / (outerR * 1.4), 0, 1))
      );
    }
  }
  for (let p = 0; p < orderedProf.length - 1; p++) {
    for (let i = 0; i < rSeg; i++) {
      mbRim.addQuad(rIdx[p] + i, rIdx[p] + i + 1, rIdx[p + 1] + i + 1, rIdx[p + 1] + i);
    }
  }

  // Rim face lug nuts (10) & ventilation oval accents
  const nutX = cx + sideSign * (opts.deepDish ? halfW * 0.18 : halfW * 0.66);
  const nutR = rimR * 0.39;
  for (let n = 0; n < 10; n++) {
    const a = (TAU * n) / 10;
    const ny = axleY + nutR * Math.sin(a);
    const nz = cz + nutR * Math.cos(a);
    addCylinderBetween(
      poolMetal,
      [nutX, ny, nz],
      [nutX + sideSign * 0.032, ny, nz],
      0.017, 0.015, 6, opts.chromeColor, { aoStrength: 0.1 }
    );
    // Dark ventilation hole shadow dot on rim dish
    const hvR = rimR * 0.68;
    const hy = axleY + hvR * Math.sin(a + Math.PI / 10);
    const hz = cz + hvR * Math.cos(a + Math.PI / 10);
    const vx = cx + sideSign * (opts.deepDish ? halfW * 0.25 : halfW * 0.56);
    addCylinderBetween(
      poolDark,
      [vx - sideSign * 0.012, hy, hz],
      [vx + sideSign * 0.012, hy, hz],
      0.028, 0.028, 8, opts.darkColor, { aoStrength: 0.15 }
    );
  }

  // Center hub cap & brake disc rotor behind rim
  const hubX = cx + sideSign * (opts.deepDish ? halfW * 0.34 : halfW * 0.72);
  addCylinderBetween(
    poolMetal,
    [hubX, axleY, cz],
    [hubX + sideSign * 0.055, axleY, cz],
    0.095, 0.082, 12, opts.chromeColor, { aoStrength: 0.12 }
  );
  // Brake disc rotor + caliper
  const discX = cx - sideSign * halfW * 0.22;
  addCylinderBetween(
    poolDark,
    [discX - 0.02, axleY, cz],
    [discX + 0.02, axleY, cz],
    rimR * 0.76, rimR * 0.76, 18, shadeColor(opts.darkColor, 1.3), { aoStrength: 0.2 }
  );
  addBox(poolMetal, discX, axleY + rimR * 0.52, cz - 0.11, 0.085, 0.12, 0.14, opts.accentRed, { aoStrength: 0.15 });
}

function buildA09() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.resolve(__dirname, entry.glbFile);
  const outManifest = path.resolve(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder(`shard_${entry.id}`);

  // Materials (warm Guadalajara Tapatio Tour palette, ZERO cool blue/cyan!)
  const matPaintRed = scene.addMaterial("Tapatio_Red_Gloss", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.32,
  });
  const matPaintCream = scene.addMaterial("Tapatio_Cream_Coat", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.36,
  });
  const matTrimDark = scene.addMaterial("Chassis_Charcoal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.72,
  });
  const matRubber = scene.addMaterial("Tire_Rubber_Matte", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matMetal = scene.addMaterial("Brushed_Alloy_Chrome", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.24,
  });
  const matInterior = scene.addMaterial("Leatherette_Amber_Interior", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matGlass = scene.addMaterial("Coach_Tinted_Glass", {
    baseColorFactor: [1, 1, 1, 0.72],
    metallicFactor: 0.22,
    roughnessFactor: 0.09,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matLedAmber = scene.addMaterial("Warm_LED_Amber", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.48, 0.08],
  });
  const matLedOrange = scene.addMaterial("Warm_LED_Orange", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [1.0, 0.36, 0.04],
  });
  const matHeadlamp = scene.addMaterial("Warm_Halogen_Lamp", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.12,
    emissiveFactor: [1.0, 0.86, 0.58],
  });
  const matTaillamp = scene.addMaterial("Ruby_Taillamp_LED", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.92, 0.12, 0.06],
  });

  // Palette colors (hexToLinear)
  const colCream = hexToLinear("#F2EFEA");
  const colRed = hexToLinear("#C83226");
  const colRedDark = hexToLinear("#96221A");
  const colAmber = hexToLinear("#FFB74D");
  const colCharcoal = hexToLinear("#2E2C2A");
  const colTire = hexToLinear("#242220");
  const colLeather = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colAlloy = hexToLinear("#C8C2B9");
  const colGlass = hexToLinear("#3B342D", 0.72);
  const colGlassLight = hexToLinear("#4D443B", 0.48);
  const colCanopy = hexToLinear("#EBE4D7");
  const colHeadlight = hexToLinear("#FFF1CE");
  const colRuby = hexToLinear("#DC261B");

  // Bus key dimensions (1 unit = 1m, +Z front, -Z rear, Y=0 ground)
  const halfW = 1.24; // core body half-width (total 2.48m; mirrors reach ±1.275m)
  const zFront = 6.18;
  const zRear = -6.18;
  const tireR = 0.50;
  const axleY = tireR + 0.003; // tire tread blocks rest strictly at Y = 0.000
  const zAxleF = 3.55;
  const zAxleD = -2.35; // dual drive axle
  const zAxleT = -4.00; // trailing tag axle
  const floorLowerY = 0.42;
  const deckSplitY = 2.42; // underside of upper deck
  const floorUpperY = 2.58; // walking floor of open-top upper deck
  const parapetTopY = 3.52; // upper deck side wall / handrail base
  const maxBodyY = 4.15; // roll-bar / canopy apex

  const nodeMap = new Map();

  // Wheel arch cutout helper (for lower skirt)
  const inArch = (z, y, zCenter, r = 0.59, hMax = 1.07) => {
    const dz = z - zCenter;
    if (Math.abs(dz) > r) return false;
    const dy = y - axleY;
    if (y > hMax) return false;
    return dz * dz + dy * dy < r * r;
  };

  // =========================================================================
  // 1. Lead_Module_Chassis
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const pRed = createPrimPool(grp, matPaintRed, "chassis_red");
    const pCream = createPrimPool(grp, matPaintCream, "chassis_cream");
    const pDark = createPrimPool(grp, matTrimDark, "chassis_dark");
    const pAlloy = createPrimPool(grp, matMetal, "chassis_alloy");
    const pInt = createPrimPool(grp, matInterior, "chassis_interior");
    const pOrange = createPrimPool(grp, matLedOrange, "chassis_accent");

    // Lower deck floor slab & chassis underpan
    addBox(pDark, 0, floorLowerY - 0.06, 0.0, halfW * 1.94, 0.12, 11.95, colCharcoal, { aoStrength: 0.42 });
    // Center aisle runner strip
    addBox(pInt, 0, floorLowerY + 0.012, -0.1, 0.62, 0.024, 10.6, shadeColor(colCharcoal, 1.35));

    // Left & right sculpted lower body walls (Z from -5.40 to +5.75) with wheel arch cutouts
    for (const sx of [-1, 1]) {
      const zMin = -5.40;
      const zMax = 5.75;
      const yMin = 0.34;
      const yMax = deckSplitY;
      const nu = 44;
      const nv = 14;
      addPatch(
        pRed,
        nu,
        nv,
        (u, v) => {
          const z = lerp(zMin, zMax, u);
          const y = lerp(yMin, yMax, v);
          // Subtle barrel curve outward along height
          const crown = Math.sin(v * Math.PI) * 0.032;
          // Slight nose taper near front
          const noseTaper = z > 5.15 ? 0.06 * smoothstep(5.15, zMax, z) : 0;
          const x = sx * (halfW + crown - noseTaper);
          return [x, y, z];
        },
        (u, v, p) => {
          // Cream midsection stripe, orange swoosh accent, crimson lower/upper bands
          if (p[1] > 1.05 && p[1] < 1.36) return colCream;
          if (p[1] > 0.96 && p[1] <= 1.05) return colOrange;
          if (p[1] > 2.26) return colCream;
          return colRed;
        },
        {
          flip: sx < 0,
          aoStrength: 0.32,
          skipCell: (uMid, vMid) => {
            const z = lerp(zMin, zMax, uMid);
            const y = lerp(yMin, yMax, vMid);
            // Wheel arch openings
            if (inArch(z, y, zAxleF, 0.60, 1.08)) return true;
            if (inArch(z, y, zAxleD, 0.60, 1.08)) return true;
            if (inArch(z, y, zAxleT, 0.60, 1.08)) return true;
            // Lower deck window cutouts (Z from -4.2 to +3.0, Y from 1.40 to 2.20)
            if (y > 1.40 && y < 2.20) {
              for (const wz of [-3.65, -2.15, -0.65, 0.85, 2.35]) {
                if (Math.abs(z - wz) < 0.62) return true;
              }
            }
            // Front boarding door opening on +X side
            if (sx > 0 && z > 4.25 && z < 5.15 && y > 0.36 && y < 2.18) return true;
            // Rear boarding door opening on +X side
            if (sx > 0 && z > -0.20 && z < 0.68 && y > 0.36 && y < 2.18) return true;
            return false;
          },
        }
      );

      // Decorative longitudinal livery rub-rail strips
      addBox(pCream, sx * (halfW + 0.032), 1.38, 0.15, 0.035, 0.06, 10.6, colCream);
      addBox(pOrange, sx * (halfW + 0.034), 0.99, 0.15, 0.032, 0.05, 10.6, colAmber);
      addBox(pDark, sx * (halfW + 0.025), 0.37, 0.15, 0.05, 0.08, 10.9, colCharcoal);

      // Sculpted lower-deck flared wheel arch eyebrows
      for (const zc of [zAxleF, zAxleD, zAxleT]) {
        const archPts = [];
        for (let k = 0; k <= 16; k++) {
          const a = Math.PI * (k / 16);
          archPts.push([sx * (halfW + 0.028), axleY + Math.sin(a) * 0.60, zc + Math.cos(a) * 0.60]);
        }
        addTube(pDark, archPts, 0.045, 8, colCharcoal, { aoStrength: 0.28 });
        // Inner wheel well liner box
        addBox(pDark, sx * (halfW - 0.34), axleY + 0.30, zc, 0.64, 0.60, 1.24, shadeColor(colCharcoal, 0.68), { aoStrength: 0.45 });
      }

      // Recessed luggage / engine service hatches with seams & latches between axles
      for (const hz of [1.85, 0.65, -0.85]) {
        if (sx > 0 && hz < 0.7 && hz > -0.3) continue; // skip rear door bay
        addBox(pDark, sx * (halfW + 0.018), 0.68, hz, 0.016, 0.44, 0.96, shadeColor(colRedDark, 0.85));
        addBox(pRed, sx * (halfW + 0.026), 0.68, hz, 0.014, 0.40, 0.92, colRed);
        addBox(pAlloy, sx * (halfW + 0.036), 0.56, hz, 0.018, 0.035, 0.12, colAlloy);
      }

      // Window vertical mullions on lower deck
      for (const mz of [-4.4, -2.9, -1.4, 0.1, 1.6, 3.1]) {
        addBox(pDark, sx * (halfW + 0.012), 1.80, mz, 0.06, 0.82, 0.12, colCharcoal);
      }
      // Interior lower wall lining
      addBox(pInt, sx * (halfW - 0.05), 0.90, -0.2, 0.04, 0.98, 10.6, shadeColor(colCream, 0.84));
    }

    // Sculpted aerodynamic front nose fascia (Z from 5.65 to 6.18)
    addPatch(
      pRed,
      20,
      14,
      (u, v) => {
        const s = u * 2 - 1; // -1 to +1 across X
        const x = s * (halfW - 0.06 * Math.abs(s) * Math.abs(s));
        const y = lerp(0.32, 1.38, v);
        const curve = Math.cos(s * Math.PI * 0.46) * 0.44;
        const rake = (1.0 - v) * 0.12;
        return [x, y, 5.74 + curve + rake];
      },
      (u, v, p) => {
        if (p[1] > 1.06 && p[1] < 1.28) return colCream;
        if (p[1] > 0.98 && p[1] <= 1.06) return colOrange;
        return colRed;
      },
      { aoStrength: 0.25 }
    );

    // Front lower sculpted bumper with chrome trim strip & recessed tow hooks
    addPatch(
      pDark,
      18,
      6,
      (u, v) => {
        const s = u * 2 - 1;
        const x = s * (halfW + 0.02);
        const y = lerp(0.24, 0.56, v);
        const curve = Math.cos(s * Math.PI * 0.44) * 0.46;
        return [x, y, 5.82 + curve + (v < 0.3 ? 0.02 : 0)];
      },
      colCharcoal,
      { aoStrength: 0.35 }
    );
    // Front chrome accent molding
    addTube(
      pAlloy,
      Array.from({ length: 15 }, (_, k) => {
        const s = (k / 14) * 2 - 1;
        return [s * 1.15, 0.48, 5.86 + Math.cos(s * Math.PI * 0.44) * 0.46];
      }),
      0.020, 8, colAlloy
    );
    // Front radiator grille frame & horizontal slats
    addBox(pDark, 0, 0.72, 6.23, 1.22, 0.32, 0.08, shadeColor(colCharcoal, 0.75));
    for (let g = 0; g < 5; g++) {
      addBox(pAlloy, 0, 0.60 + g * 0.06, 6.27, 1.14, 0.022, 0.03, colAlloy);
    }
    // Tapatio Tour front crest medallion (gold emblem)
    addCylinderBetween(pOrange, [0, 0.94, 6.24], [0, 0.94, 6.285], 0.11, 0.095, 16, colAmber, { aoStrength: 0.1 });
    addCylinderBetween(pRed, [0, 0.94, 6.282], [0, 0.94, 6.292], 0.075, 0.07, 14, colRed, { aoStrength: 0.1 });
    // License plate recess & plate
    addBox(pCream, 0, 0.35, 6.285, 0.34, 0.14, 0.025, colCream);
    addBox(pDark, 0, 0.35, 6.296, 0.30, 0.10, 0.012, colAmber);

    // Lower deck ceiling / upper deck structural deck slab
    addBox(pCream, 0, deckSplitY + 0.08, 0.05, halfW * 1.98, 0.16, 11.75, colCream, { aoStrength: 0.22 });
    // Lower deck interior grab poles (vertical stainless stanchions)
    for (const pz of [2.8, 0.9, -1.0, -2.9]) {
      for (const sx of [-0.36, 0.36]) {
        addCylinderBetween(pAlloy, [sx, floorLowerY, pz], [sx, deckSplitY, pz], 0.020, 0.020, 8, colAlloy);
      }
    }

    // Driver cockpit (front-left, -X side)
    addBox(pDark, -0.52, floorLowerY + 0.48, 5.18, 1.12, 0.56, 0.72, colCharcoal);
    addBox(pDark, -0.52, floorLowerY + 0.78, 5.06, 1.10, 0.08, 0.54, shadeColor(colCharcoal, 1.25));
    // Instrument cluster binnacle
    addBox(pDark, -0.62, floorLowerY + 0.85, 5.20, 0.48, 0.14, 0.20, shadeColor(colCharcoal, 0.8));
    // Steering column & tilted wheel
    addCylinderBetween(pDark, [-0.62, floorLowerY + 0.52, 5.12], [-0.62, floorLowerY + 0.84, 4.78], 0.035, 0.028, 8, colCharcoal);
    const swPts = [];
    for (let k = 0; k <= 16; k++) {
      const a = (TAU * k) / 16;
      swPts.push([-0.62 + Math.cos(a) * 0.21, floorLowerY + 0.88 + Math.sin(a) * 0.15, 4.76 - Math.sin(a) * 0.14]);
    }
    addTube(pDark, swPts, 0.018, 6, colCharcoal);
    // Driver seat
    addCoachSeat(pInt, pDark, -0.62, floorLowerY, 4.28, 1, 0.52, colLeather, colCharcoal);

    // Lower deck passenger seats (rows along both sides)
    const lowerRowsZ = [2.95, 2.05, 1.15, -0.65, -1.55, -2.45, -3.35, -4.25];
    for (const rz of lowerRowsZ) {
      addCoachSeat(pInt, pDark, -0.78, floorLowerY, rz, 1, 0.46, colLeather, colCharcoal);
      addCoachSeat(pInt, pDark, -0.30, floorLowerY, rz, 1, 0.42, colLeather, colCharcoal);
      if (rz < 0.0 || rz > 2.2) {
        addCoachSeat(pInt, pDark, 0.78, floorLowerY, rz, 1, 0.46, colLeather, colCharcoal);
      }
    }

    // Interior staircase connecting lower deck (+X mid-rear) to upper deck
    for (let st = 0; st < 10; st++) {
      const sy = floorLowerY + 0.14 + st * 0.21;
      const sz = -0.30 - st * 0.24;
      addBox(pDark, 0.78, sy, sz, 0.64, 0.045, 0.26, colCharcoal);
      addBox(pOrange, 0.78, sy + 0.025, sz + 0.12, 0.62, 0.012, 0.025, colAmber);
    }
    addTube(
      pAlloy,
      [
        [0.47, floorLowerY + 0.90, -0.18],
        [0.47, floorLowerY + 1.45, -1.25],
        [0.47, floorUpperY + 0.72, -2.55],
      ],
      0.018, 7, colAlloy
    );

    nodeMap.set("Lead_Module_Chassis", scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Articulated_Bellows_Or_Fuselage (Upper-deck open-top fuselage + folding canopy bellows)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const pRed = createPrimPool(grp, matPaintRed, "upper_red");
    const pCream = createPrimPool(grp, matPaintCream, "upper_cream");
    const pDark = createPrimPool(grp, matTrimDark, "upper_dark");
    const pInt = createPrimPool(grp, matInterior, "upper_interior");
    const pAlloy = createPrimPool(grp, matMetal, "upper_alloy");
    const pOrange = createPrimPool(grp, matLedOrange, "upper_accent");

    // Upper-deck non-slip walking deck floor
    addBox(pDark, 0, floorUpperY - 0.03, -0.05, halfW * 1.94, 0.06, 11.45, shadeColor(colCharcoal, 1.15), { aoStrength: 0.22 });
    // Central teak/terracotta aisle stripe
    addBox(pInt, 0, floorUpperY + 0.008, -0.05, 0.56, 0.016, 10.6, shadeColor(colLeather, 0.78), { aoStrength: 0.14 });

    // Sculpted upper-deck wrap-around parapet side walls (lower 0.94m solid side rails)
    for (const sx of [-1, 1]) {
      addPatch(
        pCream,
        36,
        8,
        (u, v) => {
          const z = lerp(-5.65, 5.45, u);
          const y = lerp(deckSplitY + 0.04, parapetTopY, v);
          const taperFront = z > 4.6 ? 0.08 * smoothstep(4.6, 5.45, z) : 0;
          const taperRear = z < -4.9 ? 0.06 * smoothstep(-4.9, -5.65, z) : 0;
          const curve = Math.sin(v * Math.PI * 0.65) * 0.025;
          return [sx * (halfW + curve - taperFront - taperRear), y, z];
        },
        (u, v, p) => {
          if (p[1] > 3.16) return colRed;
          if (p[1] > 3.06) return colOrange;
          return colCream;
        },
        { flip: sx < 0, aoStrength: 0.22 }
      );
      // Inner parapet wall panel
      addBox(pCream, sx * (halfW - 0.06), (floorUpperY + parapetTopY) * 0.5, -0.10, 0.06, 0.88, 10.9, shadeColor(colCream, 0.90), { aoStrength: 0.20 });
      // Rounded stainless top rail cap running full length
      addTube(
        pAlloy,
        [
          [sx * (halfW - 0.02), parapetTopY + 0.025, 5.38],
          [sx * (halfW - 0.02), parapetTopY + 0.025, 0.0],
          [sx * (halfW - 0.02), parapetTopY + 0.025, -5.55],
        ],
        0.028, 8, colAlloy
      );
      // Raised beltline decorative molding dividing lower & upper deck
      addBox(pRed, sx * (halfW + 0.036), deckSplitY + 0.14, -0.05, 0.042, 0.10, 11.45, colRedDark);
      addBox(pOrange, sx * (halfW + 0.038), deckSplitY + 0.06, -0.05, 0.036, 0.04, 11.45, colAmber);
    }

    // Aerodynamic curved upper-deck front brow / cowling (houses LED destination board)
    addPatch(
      pCream,
      20,
      10,
      (u, v) => {
        const s = u * 2 - 1;
        const x = s * (halfW - 0.05 * s * s);
        const y = lerp(deckSplitY + 0.04, parapetTopY + 0.08, v);
        const curve = Math.cos(s * Math.PI * 0.46) * 0.46;
        const lean = -v * 0.18;
        return [x, y, 5.42 + curve + lean];
      },
      (u, v, p) => {
        if (p[1] > 3.22) return colRed;
        if (p[1] > 3.12 && p[1] <= 3.22) return colOrange;
        return colCream;
      },
      { aoStrength: 0.20 }
    );

    // Sculpted accordion bellows convertible canopy (partially retracted accordion ribs at mid-front upper deck)
    const bellowsZ0 = 2.05;
    const bellowsZ1 = 3.85;
    const ribs = 14;
    const ribSegs = 18;
    addPatch(
      pCream,
      ribSegs,
      ribs * 2,
      (u, v) => {
        const s = u * 2 - 1;
        const x = s * (halfW - 0.08);
        const arch = Math.cos(s * Math.PI * 0.48);
        const zBase = lerp(bellowsZ0, bellowsZ1, v);
        const wave = Math.sin(v * ribs * Math.PI * 2);
        const rBump = wave * 0.065;
        const y = 3.68 + arch * 0.36 + rBump * 0.65;
        const z = zBase + wave * 0.028;
        return [x, y, z];
      },
      (u, v) => {
        const wave = Math.sin(v * ribs * Math.PI * 2);
        return wave > 0.2 ? colCanopy : shadeColor(colLeather, 0.78);
      },
      { aoStrength: 0.18 }
    );
    // Side accordion bellows pleated cheek seals
    for (const sx of [-1, 1]) {
      addPatch(
        pDark,
        8,
        ribs * 2,
        (u, v) => {
          const zBase = lerp(bellowsZ0, bellowsZ1, v);
          const wave = Math.sin(v * ribs * Math.PI * 2);
          const y = lerp(3.48, 3.74 + wave * 0.04, u);
          const x = sx * (halfW - 0.08 + wave * 0.032 * u);
          return [x, y, zBase];
        },
        (u, v) => (Math.sin(v * ribs * Math.PI * 2) > 0 ? colCharcoal : shadeColor(colCharcoal, 0.65)),
        { flip: sx < 0, aoStrength: 0.24 }
      );
    }

    // Upper-deck open-top passenger seating (10 rows of dual sculpted tour seats!)
    const upperRowsZ = [4.25, 3.30, 2.35, 1.40, 0.45, -0.50, -1.45, -2.40, -3.35, -4.30];
    for (const rz of upperRowsZ) {
      // Left pair
      addCoachSeat(pInt, pDark, -0.82, floorUpperY, rz, 1, 0.44, colLeather, colCharcoal, { openTop: true, grabColor: colAmber });
      addCoachSeat(pInt, pDark, -0.34, floorUpperY, rz, 1, 0.42, colLeather, colCharcoal, { openTop: true, grabColor: colAmber });
      // Right pair (leave stairwell cutout at Z ∈ [-2.7, -0.2])
      if (rz > -0.2 || rz < -2.7) {
        addCoachSeat(pInt, pDark, 0.34, floorUpperY, rz, 1, 0.42, colLeather, colCharcoal, { openTop: true, grabColor: colAmber });
        addCoachSeat(pInt, pDark, 0.82, floorUpperY, rz, 1, 0.44, colLeather, colCharcoal, { openTop: true, grabColor: colAmber });
      }
    }
    // Rear upper bench lounge row across width at Z = -5.12
    for (const bx of [-0.88, -0.44, 0.0, 0.44, 0.88]) {
      addCoachSeat(pInt, pDark, bx, floorUpperY, -5.06, 1, 0.41, colRed, colCharcoal, { openTop: true, noGrab: true });
    }

    // Stairwell protective railing around upper opening
    addTube(
      pAlloy,
      [
        [0.44, floorUpperY + 0.02, -0.15],
        [0.44, floorUpperY + 0.90, -0.15],
        [0.44, floorUpperY + 0.90, -2.65],
        [0.44, floorUpperY + 0.02, -2.65],
      ],
      0.018, 7, colAmber
    );

    // Side livery branding stripes ("TAPATIO TOUR" decorative chevron blocks)
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const cz = -3.6 + i * 1.4;
        addBox(pOrange, sx * (halfW + 0.032), 2.86, cz, 0.016, 0.14, 0.42, i % 2 === 0 ? colOrange : colAmber);
      }
    }

    nodeMap.set("Articulated_Bellows_Or_Fuselage", scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Trailing_Module_Or_Tail (Rear engine bay cowling, louvers, exhausts, rear railing)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const pRed = createPrimPool(grp, matPaintRed, "tail_red");
    const pCream = createPrimPool(grp, matPaintCream, "tail_cream");
    const pDark = createPrimPool(grp, matTrimDark, "tail_dark");
    const pAlloy = createPrimPool(grp, matMetal, "tail_alloy");
    const pOrange = createPrimPool(grp, matLedOrange, "tail_accent");

    // Rounded aerodynamic rear engine bay shell (Z from -5.40 to -6.18)
    addPatch(
      pRed,
      20,
      16,
      (u, v) => {
        const s = u * 2 - 1;
        const x = s * (halfW - 0.06 * s * s);
        const y = lerp(0.32, 3.52, v);
        const curve = Math.cos(s * Math.PI * 0.48) * 0.42;
        const taperTop = v > 0.72 ? (v - 0.72) * 0.65 : 0;
        return [x, y, -5.74 - curve + taperTop];
      },
      (u, v, p) => {
        if (p[1] > 2.38 && p[1] < 3.16) return colCream;
        if (p[1] > 1.06 && p[1] < 1.36) return colCream;
        if (p[1] > 3.06 && p[1] <= 3.16) return colOrange;
        return colRed;
      },
      { flip: true, aoStrength: 0.28 }
    );

    // Side quarter fairings blending into rear shell
    for (const sx of [-1, 1]) {
      addPatch(
        pRed,
        8,
        12,
        (u, v) => {
          const z = lerp(-5.78, -5.36, u);
          const y = lerp(0.34, 2.42, v);
          const x = sx * (halfW - 0.08 * (1 - u));
          return [x, y, z];
        },
        (u, v, p) => (p[1] > 1.06 && p[1] < 1.36 ? colCream : colRed),
        { flip: sx < 0, aoStrength: 0.30 }
      );
    }

    // Rear lower stepped bumper with rubber impact pads
    addPatch(
      pDark,
      18,
      6,
      (u, v) => {
        const s = u * 2 - 1;
        const x = s * (halfW + 0.01);
        const y = lerp(0.24, 0.56, v);
        const curve = Math.cos(s * Math.PI * 0.46) * 0.44;
        return [x, y, -5.82 - curve];
      },
      colCharcoal,
      { flip: true, aoStrength: 0.38 }
    );
    for (const sx of [-0.68, 0.68]) {
      addBox(pDark, sx, 0.40, -6.22, 0.26, 0.14, 0.08, shadeColor(colCharcoal, 0.72));
    }

    // Rear engine radiator grille louvers (recessed panel)
    addBox(pDark, 0, 1.48, -6.12, 1.42, 0.68, 0.08, shadeColor(colCharcoal, 0.70));
    for (let k = 0; k < 9; k++) {
      addBox(pAlloy, 0, 1.20 + k * 0.072, -6.165, 1.34, 0.022, 0.032, colAlloy);
    }
    // Engine service door center handle & hinges
    addBox(pAlloy, 0, 1.12, -6.19, 0.18, 0.04, 0.025, colAlloy);
    for (const hx of [-0.74, 0.74]) {
      addBox(pDark, hx, 1.48, -6.17, 0.035, 0.58, 0.025, colCharcoal);
    }

    // Dual chrome exhaust tailpipes tucked cleanly under rear bumper
    for (const ex of [-0.88, -0.74]) {
      addCylinderBetween(pAlloy, [ex, 0.24, -5.88], [ex, 0.22, -6.24], 0.038, 0.042, 12, colAlloy, { aoStrength: 0.30 });
      addCylinderBetween(pDark, [ex, 0.22, -6.22], [ex, 0.22, -6.245], 0.030, 0.030, 10, shadeColor(colCharcoal, 0.4));
    }

    // Rear upper deck crest medallion
    addCylinderBetween(pOrange, [0, 2.74, -5.98], [0, 2.74, -6.04], 0.19, 0.17, 18, colAmber, { aoStrength: 0.15 });
    addCylinderBetween(pRed, [0, 2.74, -6.036], [0, 2.74, -6.046], 0.14, 0.13, 16, colRed, { aoStrength: 0.15 });

    // Rear wrap-around safety railing on open upper deck
    const rearRailPts = [];
    for (let k = 0; k <= 16; k++) {
      const s = (k / 16) * 2 - 1;
      rearRailPts.push([s * (halfW - 0.06), parapetTopY + 0.05, -5.58 - Math.cos(s * Math.PI * 0.46) * 0.22]);
    }
    addTube(pAlloy, rearRailPts, 0.026, 8, colAlloy);
    // Vertical rear safety stanchions
    for (let k = 0; k <= 4; k++) {
      const s = (k / 4) * 2 - 1;
      const rx = s * (halfW - 0.12);
      const rz = -5.58 - Math.cos(s * Math.PI * 0.46) * 0.20;
      addCylinderBetween(pAlloy, [rx, parapetTopY - 0.12, rz], [rx, parapetTopY + 0.05, rz], 0.018, 0.018, 8, colAlloy);
    }

    // Rear license plate recess
    addBox(pCream, 0, 0.80, -6.185, 0.36, 0.15, 0.025, colCream);
    addBox(pOrange, 0, 0.80, -6.196, 0.31, 0.10, 0.012, colAmber);

    // Rear mudflaps behind trailing tag axle
    for (const sx of [-1, 1]) {
      addBox(pDark, sx * 0.96, 0.22, -4.64, 0.36, 0.28, 0.024, colTire);
    }

    nodeMap.set("Trailing_Module_Or_Tail", scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Bogies_Wheels_Or_Skids (3-axle heavy-duty coach wheels resting at Y=0.000)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const pTire = createPrimPool(grp, matRubber, "wheel_tires");
    const pRim = createPrimPool(grp, matMetal, "wheel_rims");
    const pDark = createPrimPool(grp, matTrimDark, "wheel_dark");
    const pMetal = createPrimPool(grp, matMetal, "wheel_metal");
    const pRed = createPrimPool(grp, matPaintRed, "wheel_calipers");

    const wheelOpts = {
      tireColor: colTire,
      rimColor: colAlloy,
      chromeColor: shadeColor(colAlloy, 1.08),
      darkColor: colCharcoal,
      accentRed: colRed,
      segs: 28,
      treadBlocks: 24,
    };

    // Front steered axle (single tires, outward dish)
    addCoachWheel(pTire, pRim, pDark, pMetal, -1.04, axleY, zAxleF, tireR, 0.31, true, { ...wheelOpts, deepDish: false });
    addCoachWheel(pTire, pRim, pDark, pMetal, 1.04, axleY, zAxleF, tireR, 0.31, false, { ...wheelOpts, deepDish: false });

    // Middle drive axle (DUAL tires on each side, deep dish outer rims)
    for (const sx of [-1, 1]) {
      const isLeft = sx < 0;
      addCoachWheel(pTire, pRim, pDark, pMetal, sx * 1.06, axleY, zAxleD, tireR, 0.28, isLeft, { ...wheelOpts, deepDish: true });
      addCoachWheel(pTire, pRim, pDark, pMetal, sx * 0.72, axleY, zAxleD, tireR, 0.28, isLeft, { ...wheelOpts, deepDish: false, treadBlocks: 16 });
    }

    // Rear trailing tag axle (single steered tires)
    addCoachWheel(pTire, pRim, pDark, pMetal, -1.04, axleY, zAxleT, tireR, 0.30, true, { ...wheelOpts, deepDish: false });
    addCoachWheel(pTire, pRim, pDark, pMetal, 1.04, axleY, zAxleT, tireR, 0.30, false, { ...wheelOpts, deepDish: false });

    // Structural undercarriage longitudinal C-channel frame rails
    for (const fx of [-0.46, 0.46]) {
      addBox(pDark, fx, 0.42, -0.15, 0.14, 0.20, 10.6, colCharcoal, { aoStrength: 0.48 });
    }
    // Cross-members & axle beams with air-bag suspension bellows
    for (const zc of [zAxleF, zAxleD, zAxleT]) {
      addCylinderBetween(pDark, [-0.96, axleY, zc], [0.96, axleY, zc], 0.082, 0.082, 12, colCharcoal, { aoStrength: 0.48 });
      // Air suspension springs
      for (const ax of [-0.62, 0.62]) {
        addCylinderBetween(pTire, [ax, axleY + 0.06, zc - 0.14], [ax, axleY + 0.28, zc - 0.14], 0.10, 0.10, 10, colTire);
        addCylinderBetween(pTire, [ax, axleY + 0.06, zc + 0.14], [ax, axleY + 0.28, zc + 0.14], 0.10, 0.10, 10, colTire);
      }
      // Differential pumpkin on drive axle
      if (zc === zAxleD) {
        pDark.get(180).addSphere(0, axleY, zc, 0.22, 0.20, 0.22, 10, 14, colCharcoal, { aoStrength: 0.42 });
      }
    }
    // Rear engine oil pan / transmission block tucked under deck
    addBox(pDark, 0, 0.34, -4.95, 0.92, 0.24, 1.35, shadeColor(colCharcoal, 0.78), { aoStrength: 0.48 });
    // Painted brake caliper badge accent on front axle
    for (const sx of [-1, 1]) {
      addBox(pRed, sx * 0.95, axleY + 0.16, zAxleF - 0.16, 0.04, 0.08, 0.09, colRed);
    }

    nodeMap.set("Bogies_Wheels_Or_Skids", scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cabin_Glazing_And_Doors (Panoramic windshield, side windows, doors, mirrors)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const pGlass = createPrimPool(grp, matGlass, "cabin_glass");
    const pDark = createPrimPool(grp, matTrimDark, "cabin_frames");
    const pAlloy = createPrimPool(grp, matMetal, "cabin_alloy");
    const pRed = createPrimPool(grp, matPaintRed, "cabin_doors_red");

    // Curved panoramic lower-deck front windshield
    addPatch(
      pGlass,
      20,
      10,
      (u, v) => {
        const s = u * 2 - 1;
        const x = s * (halfW - 0.06 - 0.04 * s * s);
        const y = lerp(1.36, 2.40, v);
        const curve = Math.cos(s * Math.PI * 0.46) * 0.44;
        const rake = -v * 0.14;
        return [x, y, 5.74 + curve + rake];
      },
      colGlass,
      { aoStrength: 0.12 }
    );
    // Windshield outer dark rubber gasket frame + dual A-pillars
    for (const sx of [-1, 1]) {
      addTube(
        pDark,
        [
          [sx * (halfW - 0.06), 1.34, 5.82],
          [sx * (halfW - 0.08), 2.42, 5.66],
        ],
        0.045, 8, colCharcoal
      );
    }
    // Dual articulated windshield wipers
    for (const wx of [-0.52, 0.36]) {
      addTube(
        pDark,
        [
          [wx, 1.35, 6.18],
          [wx + 0.16, 1.62, 6.14],
          [wx + 0.28, 1.92, 6.08],
        ],
        0.012, 6, colCharcoal
      );
      addBox(pDark, wx + 0.28, 1.90, 6.09, 0.025, 0.56, 0.025, colCharcoal);
    }

    // Lower deck recessed side windows
    for (const sx of [-1, 1]) {
      for (const wz of [-3.65, -2.15, -0.65, 0.85, 2.35]) {
        // Glass pane recessed slightly inside outer wall
        addBox(pGlass, sx * (halfW - 0.018), 1.80, wz, 0.016, 0.78, 1.22, colGlass, { aoStrength: 0.12 });
        // Rubber surround trim
        addBox(pDark, sx * (halfW + 0.005), 1.40, wz, 0.032, 0.045, 1.26, colCharcoal);
        addBox(pDark, sx * (halfW + 0.005), 2.20, wz, 0.032, 0.045, 1.26, colCharcoal);
      }
      // Driver side sliding window
      addBox(pGlass, sx * (halfW - 0.018), 1.80, 4.70, 0.016, 0.78, 0.92, colGlass, { aoStrength: 0.12 });
    }

    // Double-leaf pneumatic boarding doors (+X side, front & mid-rear)
    for (const dz of [4.70, 0.24]) {
      for (const leaf of [-0.21, 0.21]) {
        // Door lower panel
        addBox(pRed, halfW - 0.01, 0.86, dz + leaf, 0.036, 0.94, 0.39, colRedDark);
        // Door glazed upper panel
        addBox(pGlass, halfW - 0.01, 1.72, dz + leaf, 0.020, 0.76, 0.34, colGlass);
        // Door perimeter gasket
        addBox(pDark, halfW + 0.006, 1.28, dz + leaf + (leaf < 0 ? -0.19 : 0.19), 0.032, 1.80, 0.028, colCharcoal);
        // Door stainless grab handle
        addCylinderBetween(pAlloy, [halfW + 0.028, 1.05, dz + leaf], [halfW + 0.028, 1.45, dz + leaf], 0.011, 0.011, 6, colAlloy);
      }
      // Boarding step well recessed lights
      addBox(pDark, halfW - 0.22, 0.38, dz, 0.36, 0.04, 0.88, colCharcoal);
    }

    // Upper-deck curved clear acrylic wind deflector above front parapet
    addPatch(
      pGlass,
      18,
      6,
      (u, v) => {
        const s = u * 2 - 1;
        const x = s * (halfW - 0.06 - 0.04 * s * s);
        const y = lerp(parapetTopY + 0.02, parapetTopY + 0.34, v);
        const curve = Math.cos(s * Math.PI * 0.46) * 0.42;
        const rake = -v * 0.20;
        return [x, y, 5.26 + curve + rake];
      },
      colGlassLight,
      { aoStrength: 0.08 }
    );

    // Upper-deck side clear safety glass panels along open-top rail
    for (const sx of [-1, 1]) {
      for (const gz of [-4.2, -2.5, -0.8, 0.9]) {
        addBox(pGlass, sx * (halfW - 0.02), parapetTopY + 0.14, gz, 0.016, 0.24, 1.45, colGlassLight, { aoStrength: 0.08 });
        // Aluminum clamp brackets
        for (const cz of [gz - 0.58, gz + 0.58]) {
          addBox(pAlloy, sx * (halfW - 0.02), parapetTopY + 0.03, cz, 0.042, 0.048, 0.045, colAlloy);
        }
      }
    }

    // Dual aerodynamic coach wing mirrors on curved tubular stalks (max X = ±1.275m)
    for (const sx of [-1, 1]) {
      addTube(
        pDark,
        [
          [sx * (halfW - 0.06), 2.18, 5.65],
          [sx * 1.24, 2.22, 5.95],
          [sx * 1.24, 2.02, 5.98],
        ],
        0.018, 6, colCharcoal
      );
      addBox(pDark, sx * 1.235, 1.98, 5.98, 0.08, 0.34, 0.16, colCharcoal);
      addBox(pAlloy, sx * 1.235, 1.98, 5.90, 0.072, 0.30, 0.014, shadeColor(colAlloy, 1.08));
    }

    nodeMap.set("Cabin_Glazing_And_Doors", scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Pantograph_Rotors_Or_HVAC (HVAC pods, canopy arches, beacons, PA speakers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const pCream = createPrimPool(grp, matPaintCream, "roof_cream");
    const pDark = createPrimPool(grp, matTrimDark, "roof_dark");
    const pAlloy = createPrimPool(grp, matMetal, "roof_alloy");
    const pOrange = createPrimPool(grp, matLedOrange, "roof_amber");
    const pAmber = createPrimPool(grp, matLedAmber, "roof_beacon");

    // Twin HVAC condenser pods mounted on rear deck behind lounge bench
    for (const hx of [-0.52, 0.52]) {
      addBox(pCream, hx, 3.64, -5.60, 0.86, 0.24, 0.62, colCream, { aoStrength: 0.20 });
      addBox(pDark, hx, 3.765, -5.60, 0.66, 0.025, 0.44, shadeColor(colCharcoal, 0.82));
      // Recessed circular HVAC fan grille & spinning fan blades
      for (const fx of [-0.17, 0.17]) {
        addCylinderBetween(pAlloy, [hx + fx, 3.76, -5.60], [hx + fx, 3.79, -5.60], 0.14, 0.14, 14, colAlloy);
        for (let b = 0; b < 5; b++) {
          const a = (TAU * b) / 5;
          addBox(pDark, hx + fx + Math.cos(a) * 0.06, 3.782, -5.60 + Math.sin(a) * 0.06, 0.04, 0.012, 0.10, colCharcoal, { yaw: a });
        }
      }
    }

    // Structural tubular safety roll-bar arches over open-top upper deck
    const archPositionsZ = [3.85, 2.05, 0.15, -1.75, -3.65];
    for (let i = 0; i < archPositionsZ.length; i++) {
      const az = archPositionsZ[i];
      const topY = i <= 1 ? maxBodyY - 0.06 : 3.92;
      const pts = [];
      const steps = 16;
      for (let k = 0; k <= steps; k++) {
        const s = (k / steps) * 2 - 1;
        const ax = s * (halfW - 0.05);
        const ay = parapetTopY + Math.pow(Math.max(0, 1 - s * s), 0.35) * (topY - parapetTopY);
        pts.push([ax, ay, az]);
      }
      addTube(pAlloy, pts, 0.026, 8, colAlloy);
    }
    // Longitudinal roof side canopy frame rails linking the arches
    for (const sx of [-1, 1]) {
      addTube(
        pAlloy,
        [
          [sx * (halfW - 0.05), 3.74, 3.85],
          [sx * (halfW - 0.05), 3.74, 2.05],
          [sx * (halfW - 0.05), 3.70, 0.15],
          [sx * (halfW - 0.05), 3.70, -1.75],
          [sx * (halfW - 0.05), 3.70, -3.65],
        ],
        0.020, 7, colAlloy
      );
    }

    // Integrated solar trickle-charge panel on apex of canopy arch (Y touches 4.15m)
    addBox(pDark, 0, maxBodyY - 0.015, 2.95, 1.32, 0.03, 1.48, shadeColor(colCharcoal, 0.85));
    addBox(pOrange, 0, maxBodyY - 0.002, 2.95, 1.24, 0.008, 1.40, shadeColor(colAmber, 0.42));

    // PA tour-guide weatherproof speaker pods along upper deck rails
    for (const sx of [-1, 1]) {
      for (const sz of [1.10, -0.80, -2.70]) {
        addCylinderBetween(
          pDark,
          [sx * (halfW - 0.12), 3.64, sz - 0.08],
          [sx * (halfW - 0.12), 3.64, sz + 0.08],
          0.055, 0.068, 10, colCharcoal
        );
      }
    }

    // Twin warm amber strobe beacons on forward arch shoulders
    for (const sx of [-0.92, 0.92]) {
      addCylinderBetween(pDark, [sx, 3.92, 3.85], [sx, 3.97, 3.85], 0.065, 0.060, 12, colCharcoal);
      pAmber.get(160).addSphere(sx, 4.02, 3.85, 0.056, 0.068, 0.056, 8, 12, colAmber, { aoStrength: 0.05 });
    }

    // Dual GPS / tour-audio whip antennas at rear-mid arch
    for (const ax of [-0.34, 0.34]) {
      addCylinderBetween(pDark, [ax, 3.92, -3.65], [ax, 4.14, -3.68], 0.012, 0.006, 6, colCharcoal);
    }

    nodeMap.set("Roof_Pantograph_Rotors_Or_HVAC", scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // =========================================================================
  // 7. LED_Destination_And_Lamps (Warm LED matrix boards, headlights, taillights, markers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const pDark = createPrimPool(grp, matTrimDark, "led_housings");
    const pAlloy = createPrimPool(grp, matMetal, "lamp_bezels");
    const pAmber = createPrimPool(grp, matLedAmber, "led_amber");
    const pOrange = createPrimPool(grp, matLedOrange, "led_orange");
    const pHead = createPrimPool(grp, matHeadlamp, "headlamps_warm");
    const pRuby = createPrimPool(grp, matTaillamp, "taillamps_ruby");

    // Iconic front upper-deck amber LED destination sign housing ("TAPATIO TOUR")
    addBox(pDark, 0, 2.86, 5.84, 1.82, 0.36, 0.14, shadeColor(colCharcoal, 0.68));
    // Glowing warm dot-matrix LED bars representing route lettering & number
    for (let col = 0; col < 18; col++) {
      const lx = -0.78 + col * 0.072;
      const hBar = 0.09 + ((col * 7 + 3) % 4) * 0.032;
      addBox(pAmber, lx, 2.86, 5.915, 0.046, hBar, 0.014, colAmber, { aoStrength: 0.02 });
    }
    // Route number "01" bright orange block on right side of LED board
    addBox(pOrange, 0.68, 2.86, 5.915, 0.28, 0.22, 0.016, colOrange, { aoStrength: 0.02 });

    // Side boarding-door route LED board (+X side above front door)
    addBox(pDark, halfW + 0.018, 2.26, 4.70, 0.04, 0.18, 0.78, shadeColor(colCharcoal, 0.70));
    for (let k = 0; k < 8; k++) {
      addBox(pAmber, halfW + 0.042, 2.26, 4.38 + k * 0.092, 0.012, 0.09, 0.056, colAmber, { aoStrength: 0.02 });
    }

    // Dual-projector rounded warm halogen headlights with chrome bezels & amber DRL brows
    for (const sx of [-1, 1]) {
      const hy = 0.74;
      addBox(pDark, sx * 0.90, hy, 6.13, 0.38, 0.19, 0.08, shadeColor(colCharcoal, 0.72), { yaw: sx * -0.14 });
      for (const ox of [-0.09, 0.09]) {
        const px = sx * 0.90 + ox;
        addCylinderBetween(pAlloy, [px, hy, 6.15], [px, hy, 6.19], 0.068, 0.068, 12, colAlloy, { aoStrength: 0.05 });
        pHead.get(120).addSphere(px, hy, 6.19, 0.058, 0.058, 0.026, 8, 12, colHeadlight, { aoStrength: 0.02 });
      }
      // Amber LED DRL eyebrow / turn signal strip
      addBox(pOrange, sx * 0.90, hy + 0.11, 6.16, 0.36, 0.032, 0.028, colAmber, { yaw: sx * -0.14, aoStrength: 0.02 });
      // Front bumper round fog lamps
      addCylinderBetween(pAlloy, [sx * 0.86, 0.38, 6.14], [sx * 0.86, 0.38, 6.20], 0.062, 0.058, 12, colAlloy, { aoStrength: 0.05 });
      pHead.get(100).addSphere(sx * 0.86, 0.38, 6.20, 0.050, 0.050, 0.022, 8, 10, colHeadlight, { aoStrength: 0.02 });
    }

    // Side amber LED marker/clearance lamps along lower skirt & upper beltline
    for (const sx of [-1, 1]) {
      for (const mz of [-4.8, -3.1, -1.2, 0.8, 2.7, 4.9]) {
        addBox(pAmber, sx * (halfW + 0.036), 0.46, mz, 0.018, 0.038, 0.095, colAmber, { aoStrength: 0.02 });
        addBox(pOrange, sx * (halfW + 0.036), deckSplitY + 0.06, mz, 0.016, 0.032, 0.085, colOrange, { aoStrength: 0.02 });
      }
    }

    // Rear vertical LED taillight clusters (brake ruby, turn amber, reverse warm cream)
    for (const sx of [-1, 1]) {
      const rx = sx * 0.98;
      addBox(pDark, rx, 0.94, -6.04, 0.16, 0.62, 0.08, shadeColor(colCharcoal, 0.72), { yaw: sx * 0.14 });
      addBox(pRuby, rx, 1.12, -6.09, 0.12, 0.18, 0.028, colRuby, { yaw: sx * 0.14, aoStrength: 0.02 });
      addBox(pOrange, rx, 0.92, -6.09, 0.12, 0.14, 0.028, colAmber, { yaw: sx * 0.14, aoStrength: 0.02 });
      addBox(pHead, rx, 0.74, -6.09, 0.12, 0.10, 0.028, colHeadlight, { yaw: sx * 0.14, aoStrength: 0.02 });
    }
    // High-mount third brake light bar across upper rear transom
    addBox(pDark, 0, 3.38, -5.88, 0.92, 0.08, 0.06, shadeColor(colCharcoal, 0.72));
    addBox(pRuby, 0, 3.38, -5.92, 0.86, 0.052, 0.02, colRuby, { aoStrength: 0.02 });

    // Overhead front & rear clearance marker lights
    for (const mx of [-0.95, -0.32, 0.0, 0.32, 0.95]) {
      addBox(pAmber, mx, parapetTopY + 0.05, 5.66, 0.075, 0.036, 0.032, colAmber, { aoStrength: 0.02 });
      addBox(pRuby, mx, parapetTopY - 0.02, -5.78, 0.075, 0.036, 0.032, colRuby, { aoStrength: 0.02 });
    }

    nodeMap.set("LED_Destination_And_Lamps", scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  // Assemble root node & required children strictly matching WORK_QUEUE.json
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const orderedChildren = nonRootParts.map((partName) => {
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
    yawDeg: entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...nonRootParts],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildA09();
