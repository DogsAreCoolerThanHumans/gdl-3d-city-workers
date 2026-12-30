#!/usr/bin/env node
/**
 * Wave-8 Vehicle Shard Builder: V55
 * Camion Reparto Gas LP Cilindros Jalisco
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
const SHARD_ID = "V55";
const BUILDER_NAME = "build_V55.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = items.find((s) => s.id === id);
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

/**
 * Axis-aligned or Y/X/Z-rotated box helper built from 6 flat quads.
 */
function addRotatedBox(mb, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  const rx = opts.rx ?? 0;
  const ry = opts.ry ?? 0;
  const rz = opts.rz ?? 0;
  const cxR = Math.cos(rx), sxR = Math.sin(rx);
  const cyR = Math.cos(ry), syR = Math.sin(ry);
  const czR = Math.cos(rz), szR = Math.sin(rz);
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;

  const xf = (lx, ly, lz) => {
    // Rotate Z, then X, then Y
    let x = lx * czR - ly * szR;
    let y = lx * szR + ly * czR;
    let z = lz;

    const y2 = y * cxR - z * sxR;
    const z2 = y * sxR + z * cxR;
    y = y2;
    z = z2;

    const x3 = x * cyR + z * syR;
    const z3 = -x * syR + z * cyR;
    return [cx + x3, cy + y, cz + z3];
  };

  const v000 = xf(-hx, -hy, -hz);
  const v100 = xf(hx, -hy, -hz);
  const v110 = xf(hx, hy, -hz);
  const v010 = xf(-hx, hy, -hz);
  const v001 = xf(-hx, -hy, hz);
  const v101 = xf(hx, -hy, hz);
  const v111 = xf(hx, hy, hz);
  const v011 = xf(-hx, hy, hz);

  mb.addFlatQuad(v001, v101, v111, v011, rgba, opts);
  mb.addFlatQuad(v100, v000, v010, v110, rgba, opts);
  mb.addFlatQuad(v101, v100, v110, v111, rgba, opts);
  mb.addFlatQuad(v000, v001, v011, v010, rgba, opts);
  mb.addFlatQuad(v011, v111, v110, v010, rgba, opts);
  if (!opts.skipBottom) {
    mb.addFlatQuad(v000, v100, v101, v001, rgba, opts);
  }
}

/**
 * Horizontal cylinder aligned along the X axis (wheels, axles, brake rotors, lug hubs).
 */
function addXAxisCylinder(mb, cx, cy, cz, xHalf, rLeft, rRight, segs, rgba, opts = {}) {
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;
  const capL = opts.capLeft ?? true;
  const capR = opts.capRight ?? true;

  const startL = mb.vertexCount;
  const startR = startL + segs + 1;
  for (let side = 0; side < 2; side++) {
    const x = cx + (side === 0 ? -xHalf : xHalf);
    const r = side === 0 ? rLeft : rRight;
    const dr = rRight - rLeft;
    const len = Math.hypot(xHalf * 2, dr) || 1;
    const nxBase = -dr / len;
    const radScale = (xHalf * 2) / len;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r * sa;
      const z = cz + r * ca;
      const h = Math.max(0, y - groundY);
      const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 0.6));
      const ds = sa < -0.25 ? 0.68 : sa > 0.55 ? 1.04 : 0.96;
      const col = shadeColor(rgba, clamp(gf * ds * extra, 0.28, 1.06));
      mb.addVertex(x, y, z, nxBase, sa * radScale, ca * radScale, i / segs, side, col);
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = startL + i;
    const b = startL + i + 1;
    const c = startR + i + 1;
    const d = startR + i;
    mb.addQuad(a, d, c, b);
  }
  if (capL && rLeft > 1e-4) {
    const center = mb.addVertex(
      cx - xHalf, cy, cz, -1, 0, 0, 0.5, 0.5,
      shadeColor(rgba, clamp(0.86 * extra, 0.28, 1.04))
    );
    const ring = mb.vertexCount;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + rLeft * sa;
      const z = cz + rLeft * ca;
      const h = Math.max(0, y - groundY);
      const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 0.6));
      mb.addVertex(cx - xHalf, y, z, -1, 0, 0, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, clamp(gf * 0.92 * extra, 0.28, 1.04)));
    }
    for (let i = 0; i < segs; i++) {
      mb.addTriangle(center, ring + i, ring + i + 1);
    }
  }
  if (capR && rRight > 1e-4) {
    const center = mb.addVertex(
      cx + xHalf, cy, cz, 1, 0, 0, 0.5, 0.5,
      shadeColor(rgba, clamp(0.86 * extra, 0.28, 1.04))
    );
    const ring = mb.vertexCount;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + rRight * sa;
      const z = cz + rRight * ca;
      const h = Math.max(0, y - groundY);
      const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 0.6));
      mb.addVertex(cx + xHalf, y, z, 1, 0, 0, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, clamp(gf * 0.92 * extra, 0.28, 1.04)));
    }
    for (let i = 0; i < segs; i++) {
      mb.addTriangle(center, ring + i + 1, ring + i);
    }
  }
}

/**
 * Horizontal lathe around the X axis at (cx, cy, cz).
 * profile = array of [dx, radius] ordered from -X to +X.
 */
function addXAxisLathe(mb, cx, cy, cz, profile, segs, rgba, opts = {}) {
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const extra = opts.extraAO ?? 1.0;
  const closed = Boolean(opts.closed);
  const ringCount = profile.length;
  const ringStarts = [];

  for (let p = 0; p < ringCount; p++) {
    const [dx, rad] = profile[p];
    const [dxPrev, rPrev] = profile[(p - 1 + ringCount) % ringCount];
    const [dxNext, rNext] = profile[(p + 1) % ringCount];
    const usePrev = closed || p > 0;
    const useNext = closed || p < ringCount - 1;
    const tx = (useNext ? dxNext : dx) - (usePrev ? dxPrev : dx);
    const tr = (useNext ? rNext : rad) - (usePrev ? rPrev : rad);
    const tlen = Math.hypot(tx, tr) || 1;
    // Outward normal in (x, r) plane
    const nxBase = -tr / tlen;
    const nrBase = tx / tlen;

    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = cx + dx;
      const y = cy + rad * sa;
      const z = cz + rad * ca;
      const h = Math.max(0, y - groundY);
      const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 0.55));
      const ds = sa < -0.3 ? 0.66 : sa > 0.55 ? 1.05 : 0.96;
      const col = shadeColor(rgba, clamp(gf * ds * extra, 0.28, 1.06));
      mb.addVertex(x, y, z, nxBase, nrBase * sa, nrBase * ca, i / segs, p / Math.max(1, ringCount - 1), col);
    }
  }

  const endP = closed ? ringCount : ringCount - 1;
  for (let p = 0; p < endP; p++) {
    const r0 = ringStarts[p];
    const r1 = ringStarts[(p + 1) % ringCount];
    for (let i = 0; i < segs; i++) {
      const a = r0 + i;
      const b = r0 + i + 1;
      const c = r1 + i + 1;
      const d = r1 + i;
      mb.addQuad(a, b, c, d);
    }
  }
}

/**
 * Horizontal cylinder aligned along the Z axis (exhaust, fuel tank caps, headlights, drive shaft).
 */
function addZAxisCylinder(mb, cx, cy, cz, zHalf, rBack, rFront, segs, rgba, opts = {}) {
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;
  const capBack = opts.capBack ?? true;
  const capFront = opts.capFront ?? true;

  const startB = mb.vertexCount;
  const startF = startB + segs + 1;
  for (let side = 0; side < 2; side++) {
    const z = cz + (side === 0 ? -zHalf : zHalf);
    const r = side === 0 ? rBack : rFront;
    const dr = rFront - rBack;
    const len = Math.hypot(zHalf * 2, dr) || 1;
    const nzBase = -dr / len;
    const radScale = (zHalf * 2) / len;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = cx + r * ca;
      const y = cy + r * sa;
      const h = Math.max(0, y - groundY);
      const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 0.65));
      const ds = sa < -0.25 ? 0.68 : sa > 0.55 ? 1.04 : 0.96;
      mb.addVertex(x, y, z, ca * radScale, sa * radScale, nzBase, i / segs, side, shadeColor(rgba, clamp(gf * ds * extra, 0.28, 1.06)));
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = startB + i;
    const b = startB + i + 1;
    const c = startF + i + 1;
    const d = startF + i;
    mb.addQuad(a, b, c, d);
  }
  if (capBack && rBack > 1e-4) {
    const center = mb.addVertex(cx, cy, cz - zHalf, 0, 0, -1, 0.5, 0.5, shadeColor(rgba, clamp(0.88 * extra, 0.28, 1.04)));
    const ring = mb.vertexCount;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(cx + rBack * ca, cy + rBack * sa, cz - zHalf, 0, 0, -1, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, clamp(0.92 * extra, 0.28, 1.04)));
    }
    for (let i = 0; i < segs; i++) {
      mb.addTriangle(center, ring + i + 1, ring + i);
    }
  }
  if (capFront && rFront > 1e-4) {
    const center = mb.addVertex(cx, cy, cz + zHalf, 0, 0, 1, 0.5, 0.5, shadeColor(rgba, clamp(0.88 * extra, 0.28, 1.04)));
    const ring = mb.vertexCount;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(cx + rFront * ca, cy + rFront * sa, cz + zHalf, 0, 0, 1, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, clamp(0.92 * extra, 0.28, 1.04)));
    }
    for (let i = 0; i < segs; i++) {
      mb.addTriangle(center, ring + i, ring + i + 1);
    }
  }
}

/**
 * Parametric surface patch with smooth averaged normals and ground AO.
 */
function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.25;
  const flip = Boolean(opts.flip);

  const pts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      pts[iv * (nu + 1) + iu] = evalPos(u, v);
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
      let [nx, ny, nz] = norm3(...cross3(
        pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2],
        pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]
      ));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      const h = Math.max(0, p[1] - groundY);
      const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 0.85));
      const ds = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
      const base = typeof evalColor === "function" ? evalColor(u, v, p) : evalColor;
      ids[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2], nx, ny, nz, u, v, shadeColor(base, clamp(gf * ds, 0.28, 1.06))
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = ids[iv * stride + iu];
      const b = ids[iv * stride + iu + 1];
      const c = ids[(iv + 1) * stride + iu + 1];
      const d = ids[(iv + 1) * stride + iu];
      if (!flip) mb.addQuad(a, b, c, d);
      else mb.addQuad(a, d, c, b);
    }
  }
}

/**
 * Add a rounded cab-over-engine shell section via Z-extruded beveled rounded rectangle profile.
 */
function addBeveledCabBox(mb, cx, y0, y1, z0, z1, halfW, bevel, segsCorner, evalColor) {
  const loop = [];
  const w = halfW - bevel;
  const h0 = y0 + bevel;
  const h1 = y1 - bevel;
  // Build rounded rect perimeter in (x, y) going CCW
  const corners = [
    [w, h0, -Math.PI * 0.5, 0],
    [w, h1, 0, Math.PI * 0.5],
    [-w, h1, Math.PI * 0.5, Math.PI],
    [-w, h0, Math.PI, Math.PI * 1.5],
  ];
  for (const [ox, oy, a0, a1] of corners) {
    for (let i = 0; i <= segsCorner; i++) {
      const a = lerp(a0, a1, i / segsCorner);
      loop.push([cx + ox + bevel * Math.cos(a), oy + bevel * Math.sin(a)]);
    }
  }

  const n = loop.length;
  const zStations = [
    [z0, 0.88],
    [z0 + 0.06, 0.99],
    [z0 + 0.14, 1.0],
    [lerp(z0, z1, 0.5), 1.0],
    [z1 - 0.16, 1.0],
    [z1 - 0.06, 0.985],
    [z1, 0.90],
  ];

  const rings = [];
  for (let s = 0; s < zStations.length; s++) {
    const [z, scale] = zStations[s];
    const cyMid = (y0 + y1) * 0.5;
    const isEnd = s === 0 || s === zStations.length - 1;
    const start = mb.vertexCount;
    rings.push(start);
    for (let i = 0; i <= n; i++) {
      const [px, py] = loop[i % n];
      const [pPrevX, pPrevY] = loop[(i - 1 + n) % n];
      const [pNextX, pNextY] = loop[(i + 1) % n];
      const x = cx + (px - cx) * scale;
      const y = cyMid + (py - cyMid) * (0.94 + 0.06 * scale);
      // Slight taper at front top nose
      const frontTilt = z > z1 - 0.25 && y > 1.55 ? -0.14 * ((y - 1.55) / (y1 - 1.55)) : 0;
      const zAdj = z + frontTilt;
      const tx = pNextX - pPrevX;
      const ty = pNextY - pPrevY;
      const tlen = Math.hypot(tx, ty) || 1;
      const nx = ty / tlen;
      const ny = -tx / tlen;
      const nz = s === 0 ? -0.35 : s === zStations.length - 1 ? 0.42 : 0;
      const col = evalColor(x, y, zAdj, s / (zStations.length - 1));
      const gf = 0.78 + 0.22 * clamp(y / 2.2, 0, 1);
      const ds = ny < -0.3 ? 0.72 : ny > 0.55 ? 1.04 : 0.96;
      mb.addVertex(x, y, zAdj, nx, ny, nz, i / n, s / (zStations.length - 1), shadeColor(col, clamp(gf * ds * (isEnd ? 0.92 : 1.0), 0.30, 1.05)));
    }
  }

  for (let s = 0; s < zStations.length - 1; s++) {
    const r0 = rings[s];
    const r1 = rings[s + 1];
    for (let i = 0; i < n; i++) {
      mb.addQuad(r0 + i, r0 + i + 1, r1 + i + 1, r1 + i);
    }
  }

  // Rear & front caps
  for (const end of [0, zStations.length - 1]) {
    const z = zStations[end][0];
    const scale = zStations[end][1];
    const nz = end === 0 ? -1 : 1;
    const cyMid = (y0 + y1) * 0.5;
    const center = mb.addVertex(
      cx, cyMid, z, 0, 0, nz, 0.5, 0.5,
      shadeColor(evalColor(cx, cyMid, z, end === 0 ? 0 : 1), 0.90)
    );
    const ring = mb.vertexCount;
    for (let i = 0; i <= n; i++) {
      const [px, py] = loop[i % n];
      const x = cx + (px - cx) * scale;
      const y = cyMid + (py - cyMid) * (0.94 + 0.06 * scale);
      const frontTilt = end !== 0 && y > 1.55 ? -0.14 * ((y - 1.55) / (y1 - 1.55)) : 0;
      mb.addVertex(
        x, y, z + frontTilt, 0, 0, nz, 0.5 + (x - cx) * 0.4, 0.5 + (y - cyMid) * 0.4,
        shadeColor(evalColor(x, y, z + frontTilt, end === 0 ? 0 : 1), 0.92)
      );
    }
    for (let i = 0; i < n; i++) {
      if (end === 0) mb.addTriangle(center, ring + i + 1, ring + i);
      else mb.addTriangle(center, ring + i, ring + i + 1);
    }
  }
}

/**
 * Add a detailed Mexican Gas LP steel cylinder (20kg / 30kg / 45kg) resting at (cx, yBase, cz).
 */
function addGasCylinder(poolPaint, poolBrass, cx, yBase, cz, radius, height, bodyColor, collarColor, yaw = 0) {
  const segs = 18;
  const r = radius;
  const h = height;
  const mb = poolPaint.get(460);
  const mbBrass = poolBrass.get(160);

  // Authentic welded LP tank profile: foot ring -> lower dome -> cylindrical body w/ center weld bead -> upper dome -> neck boss
  const profile = [
    [r * 0.80, 0.00],
    [r * 0.88, 0.00],
    [r * 0.88, 0.055],
    [r * 0.82, 0.068],
    [r * 0.96, 0.11],
    [r * 1.00, 0.17],
    [r * 1.00, h * 0.44],
    [r * 1.028, h * 0.465], // center weld seam rib
    [r * 1.00, h * 0.49],
    [r * 1.00, h * 0.72],
    [r * 0.95, h * 0.79],
    [r * 0.82, h * 0.84],
    [r * 0.56, h * 0.875],
    [r * 0.24, h * 0.885],
    [r * 0.24, h * 0.91],
    [0.01, h * 0.91],
  ];

  mb.addLathe(cx, yBase, cz, profile, segs, bodyColor, {
    groundY: yBase - 0.1,
    aoStrength: 0.28,
    capBottom: false,
    capTop: false,
  });

  // Protective steel valve collar shroud (open-front slotted guard ring)
  const collarH = Math.max(0.10, h * 0.115);
  const collarR = r * 0.56;
  const collarY0 = yBase + h * 0.865;
  mb.addRing(cx, collarY0, cz, collarR * 0.84, collarR, collarH, 16, collarColor, {
    groundY: yBase - 0.1,
    aoStrength: 0.22,
  });

  // Two vertical grip cutout ribs / collar tabs
  for (let s = 0; s < 2; s++) {
    const a = yaw + s * Math.PI;
    mb.addBox(
      cx + Math.cos(a) * (collarR * 0.92),
      collarY0 + collarH * 0.52,
      cz + Math.sin(a) * (collarR * 0.92),
      0.022,
      collarH * 0.9,
      0.06,
      collarColor,
      { yaw: a, groundY: yBase - 0.1, aoStrength: 0.2 }
    );
  }

  // Brass POL valve stem & star handwheel inside collar
  const valveY = yBase + h * 0.90;
  mbBrass.addCylinder(cx, valveY, cz, 0.020, 0.018, 0.065, 8, hexToLinear("#D8914E"), {
    groundY: yBase,
    aoStrength: 0.15,
  });
  mbBrass.addCylinder(cx, valveY + 0.036, cz, 0.014, 0.014, 0.032, 6, hexToLinear("#C77F3A"), {
    groundY: yBase,
    aoStrength: 0.15,
  });
  // Horizontal side outlet spigot
  mbBrass.addBox(
    cx + Math.cos(yaw) * 0.032,
    valveY + 0.032,
    cz + Math.sin(yaw) * 0.032,
    0.044,
    0.022,
    0.022,
    hexToLinear("#D8914E"),
    { yaw, groundY: yBase, aoStrength: 0.12 }
  );
  // Valve handwheel ring
  mbBrass.addRing(cx, valveY + 0.060, cz, 0.024, 0.040, 0.012, 10, hexToLinear("#E0A055"), {
    groundY: yBase,
    aoStrength: 0.12,
  });
}

function buildV55() {
  const entry = loadQueueEntry(SHARD_ID);
  const outDir = __dirname;
  const outGlb = path.join(outDir, entry.glbFile);
  const outManifest = path.join(outDir, "manifest.json");

  const scene = new GltfSceneBuilder();
  scene.name = "V55_Camion_Reparto_Gas_LP_Jalisco";

  // Palette (Warm Zero-Blue OLED safe)
  const colWhite = hexToLinear("#E8E5DF");
  const colWhiteWarm = hexToLinear("#DCD6CA");
  const colOrange = hexToLinear("#FF6B00");
  const colOrangeDeep = hexToLinear("#D85400");
  const colGreen = hexToLinear("#2D6A4F");
  const colGreenDark = hexToLinear("#1E4A36");
  const colCharcoal = hexToLinear("#2A2826");
  const colTire = hexToLinear("#1F1E1C");
  const colFrame = hexToLinear("#33302D");
  const colSteel = hexToLinear("#8C8780");
  const colSteelBright = hexToLinear("#C5C0B8");
  const colRim = hexToLinear("#B6B0A6");
  const colRotor = hexToLinear("#68635E");
  const colBrass = hexToLinear("#D8914E");
  const colAmber = hexToLinear("#FF9420");
  const colRed = hexToLinear("#B83B28");
  const colRuby = hexToLinear("#E03420");
  const colHalogen = hexToLinear("#FFE4B5");
  const colGlass = hexToLinear("#2B2825", 0.56);
  const colSeat = hexToLinear("#4A3D32");
  const colDash = hexToLinear("#2E2B28");
  const colDeckWood = hexToLinear("#5C4633");

  // Materials
  const matBodyPaint = scene.addMaterial("GasTruck_Body_Paint", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.36,
  });
  const matChassisMetal = scene.addMaterial("GasTruck_Chassis_Steel", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.58,
    roughnessFactor: 0.48,
  });
  const matChromeRim = scene.addMaterial("GasTruck_Rim_Steel", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.26,
  });
  const matRubber = scene.addMaterial("GasTruck_Rubber_Tire", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.86,
  });
  const matGlass = scene.addMaterial("GasTruck_Cabin_Glass", {
    baseColorFactor: [0.95, 0.92, 0.88, 0.62],
    metallicFactor: 0.15,
    roughnessFactor: 0.12,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matInterior = scene.addMaterial("GasTruck_Interior_Trim", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.76,
  });
  const matEmissiveHead = scene.addMaterial("GasTruck_Halogen_Warm", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.84, 0.56],
  });
  const matEmissiveAmber = scene.addMaterial("GasTruck_Amber_Beacon", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.22,
    emissiveFactor: [0.98, 0.52, 0.06],
  });
  const matEmissiveTail = scene.addMaterial("GasTruck_Ruby_Tail", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.24,
    emissiveFactor: [0.92, 0.18, 0.10],
  });

  // Key truck dimensions (2.38m W x 2.68m H x 6.80m L)
  const R_TIRE = 0.44;
  const Y_AXLE = R_TIRE; // Tires rest cleanly at Y = 0.000
  const Z_FRONT = 1.98;
  const Z_REAR = -1.55;
  const X_FRONT_WHEEL = 0.88;
  const X_REAR_CENTER = 0.83;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Chassis_Body_Shell
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const poolPaint = createPrimPool(grp, matBodyPaint, "chassis_paint");
    const poolSteel = createPrimPool(grp, matChassisMetal, "chassis_steel");
    const poolRim = createPrimPool(grp, matChromeRim, "chassis_brass_bright");
    const poolRub = createPrimPool(grp, matRubber, "chassis_rubber");

    const mbP = poolPaint.get(16000);
    const mbS = poolSteel.get(16000);
    const mbB = poolRim.get(12000);
    const mbR = poolRub.get(4000);

    // --- Ladder Chassis Frame Rails & Crossmembers ---
    for (const sx of [-1, 1]) {
      const fx = sx * 0.42;
      // Main C-channel rail
      mbS.addBox(fx, 0.68, -0.10, 0.10, 0.20, 6.26, colFrame, { groundY: 0.0, aoStrength: 0.42 });
      // Upper/lower flanges
      mbS.addBox(fx, 0.78, -0.10, 0.14, 0.025, 6.26, colCharcoal, { groundY: 0.0, aoStrength: 0.35 });
      mbS.addBox(fx, 0.58, -0.10, 0.14, 0.025, 6.26, colCharcoal, { groundY: 0.0, aoStrength: 0.45 });
    }
    for (let z = -3.0; z <= 2.9; z += 0.98) {
      mbS.addBox(0, 0.67, z, 0.82, 0.14, 0.08, colFrame, { groundY: 0.0, aoStrength: 0.4 });
    }

    // --- Axles, Leaf Springs, Differential & Driveshaft ---
    // Front solid I-beam axle
    addXAxisCylinder(mbS, 0, Y_AXLE, Z_FRONT, 0.80, 0.048, 0.048, 12, colFrame);
    // Rear solid axle housing + central differential pumpkin
    addXAxisCylinder(mbS, 0, Y_AXLE, Z_REAR, 0.74, 0.068, 0.068, 14, colFrame);
    mbS.addSphere(0, Y_AXLE, Z_REAR, 0.19, 0.19, 0.21, 10, 14, colFrame, { groundY: 0.0, aoStrength: 0.38 });
    // Driveshaft from transmission to rear diff
    addZAxisCylinder(mbS, 0, Y_AXLE + 0.08, 0.15, 1.52, 0.046, 0.046, 12, colSteel);
    mbS.addBox(0, 0.56, 1.58, 0.36, 0.30, 0.74, colFrame, { groundY: 0.0, aoStrength: 0.4 }); // gearbox

    // Multi-leaf springs (front & rear)
    for (const sx of [-1, 1]) {
      for (const [zAx, len, yTop] of [[Z_FRONT, 1.04, 0.57], [Z_REAR, 1.24, 0.60]]) {
        for (let l = 0; l < 4; l++) {
          mbS.addBox(sx * 0.48, yTop - l * 0.022, zAx, 0.075, 0.018, len - l * 0.16, colCharcoal, { groundY: 0.0, aoStrength: 0.38 });
        }
        // Spring shackles
        mbS.addBox(sx * 0.48, 0.62, zAx - len * 0.48, 0.09, 0.12, 0.08, colSteel);
        mbS.addBox(sx * 0.48, 0.62, zAx + len * 0.48, 0.09, 0.12, 0.08, colSteel);
      }
    }

    // --- Side Fuel Tank (Left +X), Battery Box (Right -X), Air Tanks, Exhaust & Spare Tire ---
    // Cylindrical aluminum/steel diesel fuel tank with strap bands
    addZAxisCylinder(mbB, 0.78, 0.62, 0.16, 0.56, 0.21, 0.21, 16, colSteelBright);
    for (const sz of [-0.18, 0.16, 0.50]) {
      addZAxisCylinder(mbS, 0.78, 0.62, sz, 0.025, 0.222, 0.222, 16, colCharcoal);
    }
    mbS.addCylinder(0.84, 0.81, 0.56, 0.045, 0.045, 0.05, 10, colBrass); // fuel cap
    // Battery box + air brake reservoirs on right (-X)
    mbS.addBox(-0.78, 0.64, 0.36, 0.34, 0.30, 0.48, colCharcoal, { groundY: 0.0 });
    mbS.addBox(-0.78, 0.64, 0.36, 0.36, 0.04, 0.50, colSteel);
    addZAxisCylinder(mbS, -0.78, 0.58, -0.32, 0.32, 0.12, 0.12, 12, colOrangeDeep);
    // Exhaust muffler & tailpipe exiting right side
    addZAxisCylinder(mbS, -0.62, 0.52, -0.86, 0.34, 0.09, 0.09, 12, colSteel);
    addXAxisCylinder(mbS, -0.82, 0.48, -1.16, 0.22, 0.036, 0.036, 10, colSteel);
    // Under-slung spare tire behind rear axle
    mbR.addRing(0, 0.44, -2.56, 0.22, 0.40, 0.22, 18, colTire, { groundY: 0.0 });
    mbS.addCylinder(0, 0.49, -2.56, 0.22, 0.22, 0.06, 14, colRim);

    // Side underride cyclist guard bars between axles
    for (const sx of [-1, 1]) {
      for (const yBar of [0.46, 0.62]) {
        mbS.addBox(sx * 0.99, yBar, 0.24, 0.035, 0.055, 2.28, colWhiteWarm, { groundY: 0.0 });
      }
      for (const zPost of [-0.62, 0.24, 1.02]) {
        mbS.addBox(sx * 0.94, 0.58, zPost, 0.08, 0.34, 0.04, colCharcoal);
      }
    }

    // --- Rear Mudguards & Heavy Mudflaps ---
    for (const sx of [-1, 1]) {
      const mx = sx * 0.86;
      // Curved quarter-fender arc over dual rear wheels
      const fenderPts = [];
      for (let i = 0; i <= 14; i++) {
        const a = lerp(0.18, Math.PI - 0.18, i / 14);
        fenderPts.push([mx, Y_AXLE + 0.50 * Math.sin(a), Z_REAR + 0.52 * Math.cos(a)]);
      }
      mbR.addBox(mx, 0.90, Z_REAR, 0.50, 0.04, 0.96, colCharcoal);
      for (const zs of [-0.46, 0.46]) {
        mbR.addBox(mx, 0.72, Z_REAR + zs, 0.50, 0.36, 0.035, colCharcoal);
      }
      // Hanging rubber mudflap behind rear tires
      mbR.addBox(mx, 0.38, Z_REAR - 0.54, 0.46, 0.42, 0.022, colTire, { groundY: 0.0 });
      mbP.addBox(mx, 0.26, Z_REAR - 0.556, 0.36, 0.07, 0.012, colOrange, { groundY: 0.0 });
      // Front wheel arch mudflap
      mbR.addBox(sx * 0.88, 0.38, Z_FRONT - 0.52, 0.28, 0.32, 0.022, colTire, { groundY: 0.0 });
      void fenderPts;
    }

    // --- Cab-Over-Engine (COE) Sculpted Body Shell ---
    const cabZ0 = 1.08;
    const cabZ1 = 3.22;
    const cabHalfW = 1.04;

    // Lower cab body (floor to beltline, with warm Guadalajara livery stripes)
    addBeveledCabBox(mbP, 0, 0.62, 1.66, cabZ0, cabZ1, cabHalfW, 0.09, 4, (x, y, z) => {
      if (y < 0.78) return colGreen;
      if (y < 0.92) return colOrange;
      if (y < 1.02) return colWhite;
      if (y < 1.14) return colGreenDark;
      return colWhite;
    });

    // Upper cab greenhouse pillars & roof crown
    // Rear solid cab wall (with opening left above beltline for rear window)
    mbP.addBox(0, 2.02, cabZ0 + 0.06, 2.00, 0.80, 0.12, colWhite);
    // Side rear B-pillars
    for (const sx of [-1, 1]) {
      mbP.addBox(sx * 0.96, 2.02, cabZ0 + 0.20, 0.12, 0.80, 0.28, colWhite);
      // Angled front A-pillars framing windshield
      addRotatedBox(mbP, sx * 0.96, 2.02, cabZ1 - 0.22, 0.10, 0.82, 0.14, colWhite, { rx: -0.22 });
      // Door window upper header rail
      mbP.addBox(sx * 0.96, 2.38, (cabZ0 + cabZ1) * 0.5 - 0.04, 0.12, 0.10, 1.88, colWhite);
      // Exterior door handle + recessed door seam strips
      mbS.addBox(sx * 1.045, 1.38, 1.48, 0.032, 0.055, 0.18, colCharcoal);
      mbS.addBox(sx * 1.042, 1.24, 1.32, 0.012, 0.92, 0.016, colFrame); // rear door seam
      mbS.addBox(sx * 1.042, 1.32, 2.74, 0.012, 0.72, 0.016, colFrame); // front door seam
      // Molded cab side footstep & wheel arch lip
      mbS.addBox(sx * 0.98, 0.56, 2.58, 0.18, 0.045, 0.54, colSteelBright, { groundY: 0.0 });
      mbS.addBox(sx * 0.95, 0.74, 2.58, 0.14, 0.035, 0.50, colCharcoal);
      // Flared black front wheel arch brow
      for (let i = 0; i <= 10; i++) {
        const a = lerp(0.18, Math.PI - 0.18, i / 10);
        addRotatedBox(
          mbR,
          sx * 1.02,
          Y_AXLE + 0.50 * Math.sin(a),
          Z_FRONT + 0.50 * Math.cos(a),
          0.11,
          0.06,
          0.16,
          colCharcoal,
          { rx: a - Math.PI * 0.5 }
        );
      }
      // Side orange/green diagonal livery swoosh on door panel
      addRotatedBox(mbP, sx * 1.044, 1.26, 2.02, 0.016, 0.14, 1.18, colOrange, { rx: 0.08 });
      addRotatedBox(mbP, sx * 1.044, 1.14, 2.06, 0.016, 0.06, 1.08, colGreen, { rx: 0.08 });
    }

    // Sculpted domed roof cap on cab
    addParametricPatch(
      poolPaint,
      14,
      12,
      (u, v) => {
        const x = lerp(-1.02, 1.02, u);
        const z = lerp(cabZ0 + 0.04, cabZ1 - 0.24, v);
        const edgeX = 1 - Math.pow(Math.abs(u * 2 - 1), 3.0);
        const edgeZ = 1 - Math.pow(Math.abs(v * 2 - 1), 3.2);
        const y = 2.38 + 0.11 * edgeX * edgeZ;
        return [x, y, z];
      },
      (u, v) => (v > 0.72 || Math.abs(u - 0.5) > 0.42 ? colOrange : colWhite),
      { aoStrength: 0.20 }
    );
    // Roof edge fascia ring
    mbP.addBox(0, 2.39, (cabZ0 + cabZ1 - 0.20) * 0.5, 2.00, 0.09, 1.88, colWhite);

    // Front radiator grille housing & horizontal chrome/orange louvers
    mbS.addBox(0, 1.08, cabZ1 - 0.01, 1.38, 0.56, 0.08, colCharcoal);
    for (let i = 0; i < 5; i++) {
      const gy = 0.88 + i * 0.10;
      const colBar = i === 2 ? colOrange : colSteelBright;
      mbB.addBox(0, gy, cabZ1 + 0.025, 1.28, 0.036, 0.04, colBar);
    }
    // Front brand emblem badge (warm brass hexagon)
    addZAxisCylinder(mbB, 0, 1.18, cabZ1 + 0.048, 0.018, 0.085, 0.085, 6, colBrass);
    // Lower intake grille below bumper line
    mbS.addBox(0, 0.74, cabZ1 - 0.01, 1.26, 0.16, 0.06, colFrame);

    // Behind-cab air intake snorkel on right rear corner (-X)
    mbR.addBox(-0.88, 1.98, 1.03, 0.18, 1.05, 0.14, colCharcoal);
    mbR.addBox(-0.88, 2.48, 1.02, 0.22, 0.14, 0.18, colTire);

    // --- Flatbed Cargo Deck ("Plataforma") ---
    const bedZ0 = -3.22;
    const bedZ1 = 0.96;
    const bedLen = bedZ1 - bedZ0;
    const bedZc = (bedZ0 + bedZ1) * 0.5;
    const bedHalfW = 1.09;
    const deckY = 0.94;

    // Steel side sills & front/rear perimeter frame
    for (const sx of [-1, 1]) {
      mbP.addBox(sx * (bedHalfW - 0.035), 0.86, bedZc, 0.07, 0.18, bedLen, colOrange);
      mbP.addBox(sx * (bedHalfW - 0.01), 0.86, bedZc, 0.02, 0.06, bedLen, colGreen);
    }
    mbP.addBox(0, 0.86, bedZ0 + 0.035, bedHalfW * 2, 0.18, 0.07, colOrange);
    mbP.addBox(0, 0.86, bedZ1 - 0.035, bedHalfW * 2, 0.18, 0.07, colOrange);

    // Transverse deck floor cross-beams visible underneath
    for (let z = bedZ0 + 0.22; z <= bedZ1 - 0.18; z += 0.46) {
      mbS.addBox(0, 0.82, z, bedHalfW * 2 - 0.14, 0.09, 0.06, colFrame);
    }
    // Ribbed steel/hardwood flatbed planks
    const plankCount = 11;
    for (let i = 0; i < plankCount; i++) {
      const px = lerp(-bedHalfW + 0.11, bedHalfW - 0.11, i / (plankCount - 1));
      mbP.addBox(px, deckY - 0.02, bedZc, 0.17, 0.04, bedLen - 0.10, i % 2 === 0 ? colDeckWood : shadeColor(colDeckWood, 0.90), { groundY: 0.5 });
      if (i < plankCount - 1) {
        mbS.addBox(px + 0.098, deckY - 0.01, bedZc, 0.022, 0.03, bedLen - 0.12, colSteel);
      }
    }

    // --- Front Headache Rack ("Cabecera Protectora") ---
    const hrZ = bedZ1 - 0.06;
    mbP.addBox(-bedHalfW + 0.04, 1.72, hrZ, 0.07, 1.56, 0.07, colGreen);
    mbP.addBox(bedHalfW - 0.04, 1.72, hrZ, 0.07, 1.56, 0.07, colGreen);
    // Top crossbar reaching Y = 2.66m (matches 2.68m height budget!)
    mbP.addBox(0, 2.50, hrZ, bedHalfW * 2, 0.08, 0.08, colOrange);
    mbP.addBox(0, 2.62, hrZ - 0.08, bedHalfW * 1.84, 0.05, 0.05, colGreen);
    for (const sx of [-1, 1]) {
      addRotatedBox(mbP, sx * (bedHalfW - 0.10), 2.55, hrZ - 0.04, 0.05, 0.16, 0.06, colGreen, { rx: 0.45 });
    }
    // Vertical protective grille slats & warm livery sign panel
    for (let i = 0; i < 9; i++) {
      const rx = lerp(-0.92, 0.92, i / 8);
      mbS.addBox(rx, 1.68, hrZ, 0.032, 1.48, 0.032, colCharcoal);
    }
    // Upper "GAS LP JALISCO" headboard banner plate
    mbP.addBox(0, 2.34, hrZ + 0.04, 1.96, 0.28, 0.03, colOrange);
    mbP.addBox(0, 2.34, hrZ + 0.058, 1.86, 0.20, 0.015, colWhite);
    mbP.addBox(0, 2.34, hrZ + 0.068, 1.62, 0.09, 0.012, colGreen);

    // --- Side Stake-Bed Guardrails ("Redilas") ---
    const postZs = [-3.16, -2.35, -1.54, -0.73, 0.08, 0.88];
    for (const sx of [-1, 1]) {
      const rx = sx * (bedHalfW - 0.04);
      // Lower solid kick-board panel
      mbP.addBox(rx, 1.07, bedZc, 0.045, 0.24, bedLen - 0.08, colGreen);
      mbP.addBox(sx * (bedHalfW - 0.01), 1.07, bedZc, 0.014, 0.08, bedLen - 0.10, colOrange);

      // Vertical steel stake posts
      for (const pz of postZs) {
        mbP.addBox(rx, 1.46, pz, 0.06, 1.06, 0.06, colCharcoal);
        mbP.addBox(rx, 1.99, pz, 0.074, 0.04, 0.074, colOrange); // post cap
      }

      // Three horizontal tubular steel rails
      for (const [ry, rCol] of [[1.36, colOrange], [1.62, colWhite], [1.88, colGreen]]) {
        mbP.addBox(rx, ry, bedZc, 0.052, 0.072, bedLen - 0.08, rCol);
      }
      // Diagonal brace struts at ends
      addRotatedBox(mbP, rx, 1.56, bedZ1 - 0.48, 0.04, 0.82, 0.04, colCharcoal, { rx: 0.72 });
      addRotatedBox(mbP, rx, 1.56, bedZ0 + 0.48, 0.04, 0.82, 0.04, colCharcoal, { rx: -0.72 });

      // Side warm orange diamond hazmat placard
      addRotatedBox(mbP, sx * (bedHalfW + 0.008), 1.62, -1.14, 0.016, 0.28, 0.28, colOrange, { rx: Math.PI * 0.25 });
      addRotatedBox(mbP, sx * (bedHalfW + 0.018), 1.62, -1.14, 0.010, 0.20, 0.20, colRed, { rx: Math.PI * 0.25 });
    }

    // --- Rear Loading Gate ("Puerta Trasera de Redila") ---
    const rgZ = bedZ0 + 0.06;
    mbP.addBox(0, 1.07, rgZ, bedHalfW * 2 - 0.08, 0.24, 0.05, colGreen);
    for (const [ry, rCol] of [[1.36, colOrange], [1.62, colWhite], [1.88, colGreen]]) {
      mbP.addBox(0, ry, rgZ, bedHalfW * 2 - 0.10, 0.068, 0.048, rCol);
    }
    for (const px of [-0.66, 0, 0.66]) {
      mbS.addBox(px, 1.46, rgZ, 0.05, 0.98, 0.055, colCharcoal);
    }
    // Rear locking latch handle
    mbB.addBox(0.96, 1.48, rgZ - 0.045, 0.06, 0.22, 0.04, colBrass);
    // Rear diamond hazmat placard
    addRotatedBox(mbP, 0, 1.56, rgZ - 0.04, 0.30, 0.30, 0.016, colOrange, { rz: Math.PI * 0.25 });
    addRotatedBox(mbP, 0, 1.56, rgZ - 0.05, 0.21, 0.21, 0.010, colRed, { rz: Math.PI * 0.25 });

    // --- Red Fire Extinguisher Mounted on Right Front Corner of Headache Rack ---
    mbP.addCylinder(-1.02, 1.18, hrZ + 0.06, 0.072, 0.072, 0.44, 14, colRed, { groundY: 0.9 });
    mbS.addBox(-1.02, 1.38, hrZ + 0.02, 0.16, 0.04, 0.08, colCharcoal);
    mbB.addCylinder(-1.02, 1.62, hrZ + 0.06, 0.026, 0.026, 0.07, 10, colBrass);
    mbR.addBox(-1.02, 1.68, hrZ + 0.09, 0.025, 0.03, 0.12, colCharcoal);

    // --- Cargo: 24 Authentic Mexican Gas LP Steel Cylinders (20kg / 30kg / 45kg) ---
    // Color mix strictly warm Zero-Blue OLED palette (Orange, Jalisco Green, Off-White, Brick Red)
    const cylCols = [colOrange, colGreen, colWhiteWarm, colRed];
    const colPositions = [-0.73, -0.245, 0.245, 0.73];
    const rowZs = [-2.82, -2.20, -1.58, -0.96, -0.34, 0.32];

    for (let rz = 0; rz < rowZs.length; rz++) {
      const zBase = rowZs[rz];
      for (let cxIdx = 0; cxIdx < colPositions.length; cxIdx++) {
        const xBase = colPositions[cxIdx];
        // Front row has taller 45kg/30kg cylinders; mid rows 30kg; rear row mix of 20kg & 30kg
        let rad = 0.168;
        let hCyl = 1.12;
        if (rz === 5) {
          rad = 0.180;
          hCyl = 1.28; // 45kg tall cylinders against headache rack
        } else if (rz === 0 && (cxIdx === 1 || cxIdx === 2)) {
          rad = 0.158;
          hCyl = 0.86; // 20kg compact cylinders near tailgate
        } else if ((rz + cxIdx) % 5 === 0) {
          rad = 0.162;
          hCyl = 0.94;
        }
        const jx = Math.sin(rz * 3.1 + cxIdx * 1.7) * 0.018;
        const jz = Math.cos(rz * 2.3 + cxIdx * 2.9) * 0.020;
        const yaw = ((rz * 7 + cxIdx * 5) % 8) * (Math.PI * 0.25);
        const bodyCol = cylCols[(rz * 3 + cxIdx) % cylCols.length];
        const collarCol = shadeColor(bodyCol === colWhiteWarm ? colOrange : colWhiteWarm, 0.94);

        addGasCylinder(
          poolPaint,
          poolRim,
          xBase + jx,
          deckY,
          zBase + jz,
          rad,
          hCyl,
          bodyCol,
          collarCol,
          yaw
        );
      }
    }

    // Two amber/orange cargo ratchet tie-down straps spanning across cylinder rows
    for (const zStrap of [-2.20, -0.34]) {
      mbP.addBox(0, deckY + 0.62, zStrap - 0.185, 2.08, 0.055, 0.018, colAmber, { groundY: 0.9 });
      mbS.addBox(-1.05, deckY + 0.62, zStrap - 0.185, 0.04, 0.09, 0.06, colSteelBright);
      mbS.addBox(1.05, deckY + 0.62, zStrap - 0.185, 0.04, 0.09, 0.06, colSteelBright);
    }

    nodeMap.set("Chassis_Body_Shell", scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Cabin_Glazing_Trim
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const poolGlass = createPrimPool(grp, matGlass, "cabin_glass");
    const poolTrim = createPrimPool(grp, matRubber, "cabin_rubber_trim");
    const poolSteel = createPrimPool(grp, matChassisMetal, "cabin_mirror_arms");

    const mbG = poolGlass.get(2000);
    const mbT = poolTrim.get(3000);
    const mbS = poolSteel.get(3000);

    // Curved tinted windshield
    addParametricPatch(
      poolGlass,
      14,
      6,
      (u, v) => {
        const x = lerp(-0.90, 0.90, u);
        const y = lerp(1.66, 2.34, v);
        const bow = 0.055 * (1 - Math.pow(u * 2 - 1, 2));
        const z = 3.16 - 0.14 * v + bow;
        return [x, y, z];
      },
      colGlass,
      { aoStrength: 0.05 }
    );
    // Windshield rubber gasket frame
    mbT.addBox(0, 1.66, 3.19, 1.88, 0.048, 0.06, colTire);
    mbT.addBox(0, 2.34, 3.05, 1.86, 0.048, 0.06, colTire);
    for (const sx of [-1, 1]) {
      addRotatedBox(mbT, sx * 0.91, 2.00, 3.10, 0.048, 0.72, 0.06, colTire, { rx: -0.20 });
    }
    // Dual windshield wiper arms & blades
    for (const wx of [-0.42, 0.32]) {
      addRotatedBox(mbT, wx, 1.72, 3.21, 0.024, 0.38, 0.024, colCharcoal, { rz: -0.42, rx: -0.18 });
      addRotatedBox(mbT, wx + 0.09, 1.84, 3.19, 0.44, 0.018, 0.020, colTire, { rz: -0.12 });
    }

    // Side door glazing + vent quarter-bar + rubber seals
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolGlass,
        8,
        5,
        (u, v) => {
          const z = lerp(1.40, 2.88, u);
          const y = lerp(1.68, 2.32, v);
          const zFrontTilt = u > 0.78 ? -0.12 * v * ((u - 0.78) / 0.22) : 0;
          return [sx * 1.00, y, z + zFrontTilt];
        },
        colGlass,
        { flip: sx < 0, aoStrength: 0.06 }
      );
      // Rubber window surround & vertical vent bar
      mbT.addBox(sx * 1.005, 1.67, 2.14, 0.036, 0.042, 1.54, colTire);
      mbT.addBox(sx * 1.005, 2.33, 2.08, 0.036, 0.042, 1.44, colTire);
      mbT.addBox(sx * 1.005, 2.00, 2.52, 0.034, 0.66, 0.028, colTire); // vent divider
    }

    // Rear cab window (looking toward headache rack)
    mbG.addBox(0, 2.02, 1.08, 1.38, 0.44, 0.02, colGlass);
    mbT.addBox(0, 1.80, 1.08, 1.44, 0.04, 0.05, colTire);
    mbT.addBox(0, 2.24, 1.08, 1.44, 0.04, 0.05, colTire);

    // Exterior front sun visor brow above windshield
    addRotatedBox(mbT, 0, 2.40, 3.16, 1.92, 0.06, 0.24, colOrange, { rx: 0.28 });

    // Dual tubular steel commercial side mirror brackets & wide/convex housings
    // Extreme outer edge sits cleanly at X = ±1.185 (total width 2.37m ≈ 2.38m)
    for (const sx of [-1, 1]) {
      const xMount = sx * 1.02;
      const xMirror = sx * 1.155;
      mbS.addBox((xMount + xMirror) * 0.5, 2.24, 2.86, 0.16, 0.024, 0.024, colCharcoal);
      mbS.addBox((xMount + xMirror) * 0.5, 1.78, 2.86, 0.16, 0.024, 0.024, colCharcoal);
      mbS.addBox(xMirror, 2.01, 2.86, 0.026, 0.48, 0.026, colCharcoal);
      // Main tall mirror housing
      mbT.addBox(xMirror, 2.06, 2.82, 0.060, 0.30, 0.16, colCharcoal);
      mbS.addBox(xMirror, 2.06, 2.74, 0.045, 0.26, 0.014, colSteelBright); // mirror face
      // Lower wide-angle convex blind-spot mirror
      mbT.addBox(xMirror, 1.82, 2.82, 0.055, 0.13, 0.15, colCharcoal);
      mbS.addBox(xMirror, 1.82, 2.74, 0.042, 0.10, 0.014, colSteelBright);
    }

    nodeMap.set("Cabin_Glazing_Trim", scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Interior_Seats_Dash
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const poolInt = createPrimPool(grp, matInterior, "interior_trim");
    const poolAmb = createPrimPool(grp, matEmissiveAmber, "interior_gauges_amber");

    const mbI = poolInt.get(6000);
    const mbA = poolAmb.get(500);

    // Cab floor mat
    mbI.addBox(0, 0.90, 2.10, 1.88, 0.05, 1.94, colTire, { groundY: 0.5 });

    // Sculpted dashboard shelf & instrument cluster binnacle
    mbI.addBox(0, 1.54, 2.90, 1.86, 0.34, 0.46, colDash);
    mbI.addBox(0.50, 1.68, 2.84, 0.54, 0.16, 0.30, colCharcoal); // driver gauge hood
    // Warm amber instrument dials (speedometer, tach, fuel/LP gauges)
    mbA.addBox(0.50, 1.67, 2.68, 0.42, 0.09, 0.02, colAmber, { aoStrength: 0.02 });
    // Center console / climate control amber indicator
    mbA.addBox(0.0, 1.56, 2.67, 0.22, 0.06, 0.02, colOrange, { aoStrength: 0.02 });

    // Steering column & thick rim steering wheel (left-hand drive: +X side)
    addRotatedBox(mbI, 0.50, 1.58, 2.60, 0.065, 0.065, 0.44, colCharcoal, { rx: 0.56 });
    const swCenter = [0.50, 1.72, 2.42];
    const swSegs = 20;
    const swPts = [];
    for (let i = 0; i <= swSegs; i++) {
      const a = (TAU * i) / swSegs;
      const rx = 0.21 * Math.cos(a);
      const ry = 0.21 * Math.sin(a);
      swPts.push([swCenter[0] + rx, swCenter[1] + ry * 0.84, swCenter[2] - ry * 0.54]);
    }
    mbI.addTube(swPts, 0.020, 8, colTire, { groundY: 0.9 });
    mbI.addBox(swCenter[0], swCenter[1], swCenter[2], 0.14, 0.09, 0.05, colCharcoal, { rx: 0.56 });
    mbI.addBox(swCenter[0], swCenter[1] - 0.06, swCenter[2] + 0.02, 0.04, 0.14, 0.03, colSteel, { rx: 0.56 });

    // Gear shift lever & parking brake lever
    addRotatedBox(mbI, 0.12, 1.24, 2.28, 0.028, 0.58, 0.028, colSteel, { rx: -0.18 });
    mbI.addSphere(0.12, 1.52, 2.22, 0.036, 0.042, 0.036, 8, 10, colOrange);
    addRotatedBox(mbI, -0.02, 1.12, 1.98, 0.028, 0.34, 0.028, colCharcoal, { rx: 0.48 });

    // Driver bucket seat (+X) & wide dual passenger bench (-X)
    const seats = [
      { cx: 0.50, w: 0.50 },
      { cx: -0.12, w: 0.48 },
      { cx: -0.62, w: 0.48 },
    ];
    for (const s of seats) {
      // Base pedestal
      mbI.addBox(s.cx, 1.06, 1.72, s.w - 0.08, 0.28, 0.42, colCharcoal);
      // Seat cushion
      mbI.addBox(s.cx, 1.24, 1.80, s.w, 0.11, 0.52, colSeat);
      // Seat backrest
      addRotatedBox(mbI, s.cx, 1.62, 1.54, s.w - 0.02, 0.68, 0.11, colSeat, { rx: -0.14 });
      // Headrest
      addRotatedBox(mbI, s.cx, 2.04, 1.48, 0.26, 0.18, 0.09, shadeColor(colSeat, 0.88), { rx: -0.10 });
    }

    // Inner door cards
    for (const sx of [-1, 1]) {
      mbI.addBox(sx * 0.94, 1.28, 2.08, 0.06, 0.68, 1.56, colDash);
      mbI.addBox(sx * 0.90, 1.38, 2.00, 0.08, 0.06, 0.58, colSeat); // armrest
    }

    // Overhead sun visors & interior rearview mirror
    for (const sx of [-1, 1]) {
      mbI.addBox(sx * 0.46, 2.28, 2.94, 0.64, 0.03, 0.18, colSeat);
    }
    mbI.addBox(0, 2.18, 2.92, 0.24, 0.07, 0.04, colCharcoal);

    nodeMap.set("Interior_Seats_Dash", scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // =========================================================================
  // 4-7. Wheel Assemblies (WheelFL, WheelFR, WheelRL, WheelRR)
  //      All tires rest cleanly on Y = 0.000 (axle center Y = R_TIRE = 0.44m)
  // =========================================================================
  function buildSingleWheel(name, wx, wz, isLeft) {
    const grp = scene.createMeshGroup(name);
    const poolRub = createPrimPool(grp, matRubber, `${name}_tire`);
    const poolRim = createPrimPool(grp, matChromeRim, `${name}_rim`);
    const poolSteel = createPrimPool(grp, matChassisMetal, `${name}_brake`);

    const mbT = poolRub.get(4000);
    const mbR = poolRim.get(2500);
    const mbB = poolSteel.get(2500);

    const sideSign = isLeft ? 1 : -1;
    const hw = 0.125; // tire half-width 0.125 -> total width 0.25m

    // Lathe torus-like commercial tire profile from -hw to +hw
    const tireProfile = [
      [-hw * 0.72, 0.245],
      [-hw * 0.92, 0.295],
      [-hw * 1.00, 0.365],
      [-hw * 0.94, 0.418],
      [-hw * 0.76, R_TIRE],
      [0, R_TIRE],
      [hw * 0.76, R_TIRE],
      [hw * 0.94, 0.418],
      [hw * 1.00, 0.365],
      [hw * 0.92, 0.295],
      [hw * 0.72, 0.245],
    ];
    addXAxisLathe(mbT, wx, Y_AXLE, wz, tireProfile, 28, colTire, { groundY: 0.0, aoStrength: 0.34, closed: true });

    // Sculpted radial tread blocks around circumference
    const treadCount = 24;
    for (let i = 0; i < treadCount; i++) {
      const a = (TAU * i) / treadCount;
      const ty = Y_AXLE + (R_TIRE - 0.011) * Math.sin(a);
      const tz = wz + (R_TIRE - 0.011) * Math.cos(a);
      for (const txOff of [-0.068, 0.068]) {
        addRotatedBox(mbT, wx + txOff, ty, tz, 0.072, 0.022, 0.056, colCharcoal, { rx: a - Math.PI * 0.5, groundY: 0.0 });
      }
    }

    // Steel commercial rim barrel & convex disc face
    addXAxisCylinder(mbR, wx, Y_AXLE, wz, hw * 0.76, 0.252, 0.252, 24, colRim);
    // Hub flange & axle cap protruding slightly outward
    addXAxisCylinder(mbR, wx + sideSign * 0.088, Y_AXLE, wz, 0.045, 0.115, 0.115, 16, colSteelBright);
    addXAxisCylinder(mbB, wx + sideSign * 0.125, Y_AXLE, wz, 0.028, 0.072, 0.072, 12, colCharcoal);

    // 8 wheel lug nuts + 8 ventilation cutouts ring
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const ly = Y_AXLE + 0.155 * Math.sin(a);
      const lz = wz + 0.155 * Math.cos(a);
      addXAxisCylinder(mbR, wx + sideSign * 0.098, ly, lz, 0.018, 0.018, 0.018, 6, colSteelBright);
      const vy = Y_AXLE + 0.205 * Math.sin(a + Math.PI / 8);
      const vz = wz + 0.205 * Math.cos(a + Math.PI / 8);
      addXAxisCylinder(mbB, wx + sideSign * 0.096, vy, vz, 0.010, 0.026, 0.026, 8, colFrame);
    }

    // Inner vented brake rotor & heavy commercial brake caliper
    const rotorX = wx - sideSign * 0.085;
    addXAxisCylinder(mbB, rotorX, Y_AXLE, wz, 0.022, 0.215, 0.215, 22, colRotor);
    mbB.addBox(rotorX, Y_AXLE + 0.12, wz + 0.15, 0.095, 0.13, 0.11, colRed);

    nodeMap.set(name, scene.addNode({ name, mesh: grp.index }));
  }

  function buildDualRearWheel(name, wxCenter, wz, isLeft) {
    const grp = scene.createMeshGroup(name);
    const poolRub = createPrimPool(grp, matRubber, `${name}_tire`);
    const poolRim = createPrimPool(grp, matChromeRim, `${name}_rim`);
    const poolSteel = createPrimPool(grp, matChassisMetal, `${name}_brake`);

    const mbT = poolRub.get(7000);
    const mbR = poolRim.get(3500);
    const mbB = poolSteel.get(3000);

    const sideSign = isLeft ? 1 : -1;
    const hw = 0.102; // each dual tire 0.204m wide
    const offsets = [-0.130, 0.130]; // air gap between dualies

    for (const off of offsets) {
      const tx = wxCenter + off;
      const tireProfile = [
        [-hw * 0.72, 0.245],
        [-hw * 0.92, 0.295],
        [-hw * 1.00, 0.365],
        [-hw * 0.94, 0.418],
        [-hw * 0.76, R_TIRE],
        [0, R_TIRE],
        [hw * 0.76, R_TIRE],
        [hw * 0.94, 0.418],
        [hw * 1.00, 0.365],
        [hw * 0.92, 0.295],
        [hw * 0.72, 0.245],
      ];
      addXAxisLathe(mbT, tx, Y_AXLE, wz, tireProfile, 26, colTire, { groundY: 0.0, aoStrength: 0.34, closed: true });

      const treadCount = 22;
      for (let i = 0; i < treadCount; i++) {
        const a = (TAU * i) / treadCount;
        const ty = Y_AXLE + (R_TIRE - 0.011) * Math.sin(a);
        const tz = wz + (R_TIRE - 0.011) * Math.cos(a);
        addRotatedBox(mbT, tx, ty, tz, 0.125, 0.022, 0.056, colCharcoal, { rx: a - Math.PI * 0.5, groundY: 0.0 });
      }
      addXAxisCylinder(mbR, tx, Y_AXLE, wz, hw * 0.74, 0.250, 0.250, 22, colRim);
    }

    // Center spacer ring joining dual wheels
    addXAxisCylinder(mbB, wxCenter, Y_AXLE, wz, 0.045, 0.242, 0.242, 18, colFrame);
    // Deep-dish outer rear axle hub & lug nuts
    const hubX = wxCenter + sideSign * 0.115;
    addXAxisCylinder(mbR, hubX, Y_AXLE, wz, 0.068, 0.130, 0.130, 16, colSteelBright);
    addXAxisCylinder(mbB, hubX + sideSign * 0.058, Y_AXLE, wz, 0.040, 0.088, 0.088, 12, colCharcoal);

    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const ly = Y_AXLE + 0.165 * Math.sin(a);
      const lz = wz + 0.165 * Math.cos(a);
      addXAxisCylinder(mbR, wxCenter + sideSign * 0.195, ly, lz, 0.020, 0.018, 0.018, 6, colSteelBright);
    }

    // Heavy rear brake drum/rotor inside inner tire
    const rotorX = wxCenter - sideSign * 0.22;
    addXAxisCylinder(mbB, rotorX, Y_AXLE, wz, 0.048, 0.218, 0.218, 22, colRotor);

    nodeMap.set(name, scene.addNode({ name, mesh: grp.index }));
  }

  buildSingleWheel("WheelFL", X_FRONT_WHEEL, Z_FRONT, true);
  buildSingleWheel("WheelFR", -X_FRONT_WHEEL, Z_FRONT, false);
  buildDualRearWheel("WheelRL", X_REAR_CENTER, Z_REAR, true);
  buildDualRearWheel("WheelRR", -X_REAR_CENTER, Z_REAR, false);

  // =========================================================================
  // 8. Headlights_Taillights_Bumper
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const poolSteel = createPrimPool(grp, matChassisMetal, "bumper_steel");
    const poolHead = createPrimPool(grp, matEmissiveHead, "headlights_halogen");
    const poolAmb = createPrimPool(grp, matEmissiveAmber, "beacons_amber");
    const poolTail = createPrimPool(grp, matEmissiveTail, "taillights_ruby");
    const poolPaint = createPrimPool(grp, matBodyPaint, "bumper_paint");

    const mbS = poolSteel.get(3000);
    const mbH = poolHead.get(1500);
    const mbA = poolAmb.get(1500);
    const mbT = poolTail.get(1500);
    const mbP = poolPaint.get(1500);

    // --- Heavy Commercial Front Bumper (Z front face = +3.40m -> depth 6.80m!) ---
    mbS.addBox(0, 0.56, 3.28, 2.16, 0.26, 0.22, colCharcoal, { groundY: 0.0 });
    mbP.addBox(0, 0.65, 3.39, 2.12, 0.06, 0.03, colOrange); // safety bumper stripe
    for (const sx of [-1, 1]) {
      // Corner bumper wrap
      mbS.addBox(sx * 1.04, 0.56, 3.16, 0.12, 0.25, 0.24, colCharcoal);
      // Heavy rubber bumperettes / tow hook pockets
      mbS.addBox(sx * 0.44, 0.54, 3.39, 0.12, 0.18, 0.04, colTire);
      // Round amber fog lamp in lower bumper
      addZAxisCylinder(mbS, sx * 0.78, 0.54, 3.38, 0.025, 0.064, 0.064, 14, colFrame);
      addZAxisCylinder(mbA, sx * 0.78, 0.54, 3.40, 0.012, 0.052, 0.052, 14, colAmber);
    }
    // Front license plate (Jalisco warm cream plate)
    mbP.addBox(0, 0.54, 3.40, 0.32, 0.16, 0.016, colWhite);
    mbP.addBox(0, 0.60, 3.408, 0.30, 0.032, 0.008, colGreen);

    // --- Front Quad Halogen Headlamps & Amber Turn Signals ---
    for (const sx of [-1, 1]) {
      // Headlamp housing bezel
      mbS.addBox(sx * 0.80, 1.08, 3.23, 0.34, 0.22, 0.07, colCharcoal);
      // Dual rectangular halogen lenses
      mbH.addBox(sx * 0.72, 1.08, 3.268, 0.15, 0.14, 0.025, colHalogen);
      mbH.addBox(sx * 0.88, 1.08, 3.268, 0.13, 0.14, 0.025, colHalogen);
      // Vertical amber corner turn signal
      mbA.addBox(sx * 0.99, 1.12, 3.20, 0.08, 0.26, 0.09, colAmber);
    }

    // --- Cab Roof Amber Safety Beacon Lightbar (peaks cleanly at Y = 2.68m!) ---
    mbS.addBox(0, 2.50, 2.60, 1.24, 0.055, 0.22, colCharcoal);
    for (const sx of [-1, 1]) {
      // Twin amber rotating/strobe dome pods
      addCylinderDome(mbA, sx * 0.44, 2.52, 2.60, 0.10, 0.14, colAmber);
      // Side clearance amber LED markers along roof edge
      mbA.addBox(sx * 0.78, 2.43, 3.01, 0.10, 0.045, 0.04, colAmber);
    }
    mbA.addBox(0, 2.56, 2.60, 0.54, 0.08, 0.16, colOrange);
    // Center 3 cab clearance lights
    for (const cx of [-0.24, 0, 0.24]) {
      mbA.addBox(cx, 2.44, 3.01, 0.07, 0.04, 0.036, colAmber);
    }

    // --- Rear Heavy Steel Step Bumper / Underride Guard (Z rear face = -3.40m!) ---
    mbS.addBox(0, 0.54, -3.28, 2.18, 0.16, 0.22, colCharcoal, { groundY: 0.0 });
    mbS.addBox(0, 0.62, -3.30, 2.16, 0.03, 0.24, colSteelBright); // diamond-plate step edge
    mbP.addBox(0, 0.54, -3.392, 2.14, 0.07, 0.016, colOrange);
    for (const sx of [-1, 1]) {
      // Bumper vertical drop hangers to frame rails
      mbS.addBox(sx * 0.44, 0.68, -3.24, 0.08, 0.26, 0.10, colFrame);
      // Reflective red/amber corner chevrons
      mbT.addBox(sx * 0.92, 0.54, -3.40, 0.22, 0.08, 0.012, colRuby);
    }

    // --- Dual Rear Taillight Clusters (Brake, Turn, Reverse) ---
    for (const sx of [-1, 1]) {
      const tx = sx * 0.76;
      mbS.addBox(tx, 0.76, -3.24, 0.44, 0.16, 0.08, colCharcoal);
      // Outer ruby brake lamp
      mbT.addBox(tx + sx * 0.12, 0.76, -3.285, 0.14, 0.11, 0.024, colRuby);
      // Inner amber turn lamp
      mbA.addBox(tx - sx * 0.03, 0.76, -3.285, 0.11, 0.11, 0.024, colAmber);
      // Warm white reverse lamp
      mbH.addBox(tx - sx * 0.14, 0.76, -3.285, 0.09, 0.11, 0.024, colHalogen);
    }
    // Rear license plate
    mbP.addBox(0, 0.76, -3.26, 0.32, 0.16, 0.02, colWhite);
    mbP.addBox(0, 0.82, -3.272, 0.30, 0.032, 0.008, colGreen);
    // Side amber marker lights along flatbed skirt
    for (const sx of [-1, 1]) {
      for (const mz of [-2.86, -1.14, 0.68]) {
        mbA.addBox(sx * 1.095, 0.84, mz, 0.018, 0.048, 0.09, colAmber);
      }
    }

    nodeMap.set("Headlights_Taillights_Bumper", scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  // Assemble hierarchical scene root from WORK_QUEUE.json requiredParts verbatim
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNodeIndices = entry.requiredParts
    .filter((p) => p !== rootName)
    .map((partName) => {
      const idx = nodeMap.get(partName);
      if (idx === undefined) {
        throw new Error(`Missing required part node: ${partName}`);
      }
      return idx;
    });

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
    parts: [rootName, ...entry.requiredParts.filter((p) => p !== rootName)],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

function addCylinderDome(mb, cx, y0, cz, radius, height, color) {
  const profile = [
    [radius, 0.0],
    [radius, height * 0.48],
    [radius * 0.86, height * 0.72],
    [radius * 0.56, height * 0.90],
    [radius * 0.22, height * 0.98],
    [0.01, height],
  ];
  mb.addLathe(cx, y0, cz, profile, 16, color, { groundY: y0 - 0.5, aoStrength: 0.04, capBottom: false, capTop: false });
}

buildV55();
