#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V10 - Camioneta de Redilas Tianguis con Fruta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Sculpted classic Mexican market stake-bed pickup facing +Z:
 *   - Grounded strictly at Y = 0.000 m with X-lathed heavy-duty tires (dual rear wheels)
 *   - Rounded vintage marigold/terracotta cab, lofted hood, domed ivory roof, curved fenders
 *   - Chrome slatted grille, round bezel headlamps, bumper with overriders, gooseneck mirrors
 *   - Slatted hardwood redilas stake-bed rails, headboard copete, iron brackets & hinged gate
 *   - Stacked slatted wooden crates & woven palm baskets brimming with limes, mangoes, oranges & tomatoes
 *   - Arched tubular steel hoop frame draped with a catenary-rippled warm canvas tarp & tie-downs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V10_camioneta_redilas_tianguis.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const TAU = Math.PI * 2;

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l < 1e-10 ? [0, 1, 0] : [x / l, y / l, z / l];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function aoShade(y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 2.2));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir * extra, 0.25, 1.06);
}

/**
 * Lathe a closed or open [radius, xOffset] profile around the X axis at (cx, cy, cz).
 * When segs is a multiple of 4, sin(3*PI/2) = -1 hits exact minY = cy - maxR.
 */
function addLatheX(mb, cx, cy, cz, profileRX, segs, rgba, opts = {}) {
  const nSeg = Math.max(8, segs);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.36;
  const extra = opts.extraAO ?? 1.0;
  const flip = Boolean(opts.flipNormals);

  let accum = 0.0;
  for (let s = 0; s < profileRX.length - 1; s++) {
    const [r0, x0] = profileRX[s];
    const [r1, x1] = profileRX[s + 1];
    const dr = r1 - r0;
    const dx = x1 - x0;
    const len = Math.hypot(dr, dx);
    if (len < 1e-7) continue;

    // For CCW [x, r] exterior profile: outward normal is (-dr/len, (dx/len)*sin(a), (dx/len)*cos(a))
    let nxBase = -dr / len;
    let nrBase = dx / len;
    if (flip) {
      nxBase = -nxBase;
      nrBase = -nrBase;
    }

    const row0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const px = cx + x0;
      const py = cy + r0 * sa;
      const pz = cz + r0 * ca;
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      const f = aoShade(py, ny, groundY, aoStr, extra);
      mb.addVertex(px, py, pz, nxBase, ny, nz, accum * 0.8, i / nSeg, shadeColor(rgba, f));
    }
    const row1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const px = cx + x1;
      const py = cy + r1 * sa;
      const pz = cz + r1 * ca;
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      const f = aoShade(py, ny, groundY, aoStr, extra);
      mb.addVertex(px, py, pz, nxBase, ny, nz, (accum + len) * 0.8, i / nSeg, shadeColor(rgba, f));
    }
    for (let i = 0; i < nSeg; i++) {
      if (!flip) {
        mb.addQuad(row0 + i, row1 + i, row1 + i + 1, row0 + i + 1);
      } else {
        mb.addQuad(row0 + i, row0 + i + 1, row1 + i + 1, row1 + i);
      }
    }
    accum += len;
  }
}

/**
 * Add an outward-facing quad whose winding is aligned to reference direction refDir.
 */
function addOrientedQuad(mb, p0, p1, p2, p3, refDir, rgba, opts = {}) {
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const n = norm3(...cross3(u, v));
  const dot = n[0] * refDir[0] + n[1] * refDir[1] + n[2] * refDir[2];
  if (dot >= 0) {
    mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
  } else {
    mb.addFlatQuad(p0, p3, p2, p1, rgba, opts);
  }
}

/**
 * Loft a sequence of 3D rings with outward smooth or flat normals.
 */
function addLoft(mb, rings, closedRing, rgba, opts = {}) {
  const nRings = rings.length;
  if (nRings < 2) return;
  const nPts = rings[0].length;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;
  const flat = Boolean(opts.flat);
  const capStart = Boolean(opts.capStart);
  const capEnd = Boolean(opts.capEnd);
  const flip = Boolean(opts.flip);

  // Compute global loft centroid for robust outward orientation on closed shells
  let gx = 0, gy = 0, gz = 0, cnt = 0;
  for (const r of rings) {
    for (const p of r) {
      gx += p[0]; gy += p[1]; gz += p[2]; cnt++;
    }
  }
  const gc = [gx / cnt, gy / cnt, gz / cnt];

  if (flat) {
    const segLimit = closedRing ? nPts : nPts - 1;
    for (let k = 0; k < nRings - 1; k++) {
      for (let i = 0; i < segLimit; i++) {
        const j = (i + 1) % nPts;
        const p0 = rings[k][i];
        const p1 = rings[k][j];
        const p2 = rings[k + 1][j];
        const p3 = rings[k + 1][i];
        const mid = [
          (p0[0] + p1[0] + p2[0] + p3[0]) * 0.25,
          (p0[1] + p1[1] + p2[1] + p3[1]) * 0.25,
          (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25,
        ];
        const ref = opts.outwardFn
          ? opts.outwardFn(mid, k, i)
          : [mid[0] - gc[0], mid[1] - gc[1], mid[2] - gc[2]];
        addOrientedQuad(mb, p0, p1, p2, p3, flip ? [-ref[0], -ref[1], -ref[2]] : ref, rgba, opts);
      }
    }
  } else {
    const segLimit = closedRing ? nPts : nPts - 1;
    const cols = segLimit + 1;
    const grid = [];
    for (let k = 0; k < nRings; k++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        const i = c % nPts;
        const p = rings[k][i];
        const pPrevI = rings[k][closedRing ? (i - 1 + nPts) % nPts : Math.max(0, i - 1)];
        const pNextI = rings[k][closedRing ? (i + 1) % nPts : Math.min(nPts - 1, i + 1)];
        const pPrevK = rings[Math.max(0, k - 1)][i];
        const pNextK = rings[Math.min(nRings - 1, k + 1)][i];
        const ti = [pNextI[0] - pPrevI[0], pNextI[1] - pPrevI[1], pNextI[2] - pPrevI[2]];
        const tk = [pNextK[0] - pPrevK[0], pNextK[1] - pPrevK[1], pNextK[2] - pPrevK[2]];
        let n = norm3(...cross3(ti, tk));
        const ref = opts.outwardFn
          ? opts.outwardFn(p, k, i)
          : [p[0] - gc[0], p[1] - gc[1], p[2] - gc[2]];
        if (n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2] < 0) {
          n = [-n[0], -n[1], -n[2]];
        }
        if (flip) n = [-n[0], -n[1], -n[2]];
        const f = aoShade(p[1], n[1], groundY, aoStr, extra);
        row.push(mb.addVertex(p[0], p[1], p[2], n[0], n[1], n[2], c / segLimit, k / (nRings - 1), shadeColor(rgba, f)));
      }
      grid.push(row);
    }
    for (let k = 0; k < nRings - 1; k++) {
      for (let i = 0; i < segLimit; i++) {
        const a = grid[k][i];
        const b = grid[k][i + 1];
        const c = grid[k + 1][i + 1];
        const d = grid[k + 1][i];
        const p0 = rings[k][i];
        const p1 = rings[k][(i + 1) % nPts];
        const p2 = rings[k + 1][(i + 1) % nPts];
        const tn = cross3(
          [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]],
          [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]]
        );
        const mid = [
          (p0[0] + p1[0] + p2[0]) / 3,
          (p0[1] + p1[1] + p2[1]) / 3,
          (p0[2] + p1[2] + p2[2]) / 3,
        ];
        const ref = opts.outwardFn
          ? opts.outwardFn(mid, k, i)
          : [mid[0] - gc[0], mid[1] - gc[1], mid[2] - gc[2]];
        const sign = flip ? -1 : 1;
        if ((tn[0] * ref[0] + tn[1] * ref[1] + tn[2] * ref[2]) * sign >= 0) {
          mb.addQuad(a, b, c, d);
        } else {
          mb.addQuad(a, d, c, b);
        }
      }
    }
  }

  const addCap = (ring, outwardDir) => {
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) {
      cx += p[0]; cy += p[1]; cz += p[2];
    }
    cx /= ring.length; cy /= ring.length; cz /= ring.length;
    const n = norm3(outwardDir[0], outwardDir[1], outwardDir[2]);
    const f = aoShade(cy, n[1], groundY, aoStr, extra);
    const centerIdx = mb.addVertex(cx, cy, cz, n[0], n[1], n[2], 0, 0, shadeColor(rgba, f));
    const rim = ring.map((p) => {
      const ff = aoShade(p[1], n[1], groundY, aoStr, extra);
      return mb.addVertex(p[0], p[1], p[2], n[0], n[1], n[2], (p[0] - cx) * 0.5, (p[2] - cz) * 0.5, shadeColor(rgba, ff));
    });
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const p0 = ring[i], p1 = ring[j];
      const tn = cross3(
        [p0[0] - cx, p0[1] - cy, p0[2] - cz],
        [p1[0] - cx, p1[1] - cy, p1[2] - cz]
      );
      if (tn[0] * n[0] + tn[1] * n[1] + tn[2] * n[2] >= 0) {
        mb.addTriangle(centerIdx, rim[i], rim[j]);
      } else {
        mb.addTriangle(centerIdx, rim[j], rim[i]);
      }
    }
  };

  if (capStart) {
    const r0 = rings[0];
    let cx = 0, cy = 0, cz = 0;
    for (const p of r0) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= r0.length; cy /= r0.length; cz /= r0.length;
    addCap(r0, [cx - gc[0], cy - gc[1], cz - gc[2]]);
  }
  if (capEnd) {
    const r1 = rings[nRings - 1];
    let cx = 0, cy = 0, cz = 0;
    for (const p of r1) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= r1.length; cy /= r1.length; cz /= r1.length;
    addCap(r1, [cx - gc[0], cy - gc[1], cz - gc[2]]);
  }
}

/**
 * Chamfered rounded-edge box for automotive panels, bumpers, doors, crates & trims.
 */
function addChamferBox(mb, cx, cy, cz, sx, sy, sz, b, rgba, opts = {}) {
  const bx = Math.min(b, sx * 0.35);
  const by = Math.min(b, sy * 0.35);
  const bz = Math.min(b, sz * 0.35);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;

  const loop = (y, rx, rz) => [
    [cx - rx + bx, y, cz + rz],
    [cx + rx - bx, y, cz + rz],
    [cx + rx, y, cz + rz - bz],
    [cx + rx, y, cz - rz + bz],
    [cx + rx - bx, y, cz - rz],
    [cx - rx + bx, y, cz - rz],
    [cx - rx, y, cz - rz + bz],
    [cx - rx, y, cz + rz - bz],
  ];

  const rings = [
    loop(cy - hy, hx - bx * 0.55, hz - bz * 0.55),
    loop(cy - hy + by, hx, hz),
    loop(cy + hy - by, hx, hz),
    loop(cy + hy, hx - bx * 0.55, hz - bz * 0.55),
  ];
  addLoft(mb, rings, true, rgba, { ...opts, flat: true, capStart: true, capEnd: true });
}

/**
 * Extrude a closed 2D [z, y] polygon along X from x0 to x1 with outward faces.
 */
function addExtrudeX(mb, polyZY, x0, x1, rgba, opts = {}) {
  let cz = 0, cy = 0;
  for (const [z, y] of polyZY) {
    cz += z; cy += y;
  }
  cz /= polyZY.length; cy /= polyZY.length;
  const cx = (x0 + x1) * 0.5;
  const rings = [
    polyZY.map(([z, y]) => [x0, y, z]),
    polyZY.map(([z, y]) => [x1, y, z]),
  ];
  addLoft(mb, rings, true, rgba, {
    ...opts,
    flat: true,
    capStart: true,
    capEnd: true,
    outwardFn: (mid, k, i) => {
      const a = polyZY[i];
      const b = polyZY[(i + 1) % polyZY.length];
      const dz = b[0] - a[0];
      const dy = b[1] - a[1];
      // Check perpendicular pointing away from polygon centroid
      let nz = dy, ny = -dz;
      const mz = (a[0] + b[0]) * 0.5 - cz;
      const my = (a[1] + b[1]) * 0.5 - cy;
      if (nz * mz + ny * my < 0) {
        nz = -nz; ny = -ny;
      }
      return [0, ny, nz];
    },
  });
  void cx;
}

/**
 * Build a heavy-duty X-lathed vintage steel-wheel tire with sidewall profile, lug bolts & tread blocks.
 */
function addHeavyTireX(mbRubber, mbSteel, mbChrome, wx, wz, sideSign, rOuter, width, opts = {}) {
  const segs = opts.segs ?? 24; // multiple of 4 ensures exact Y = 0.000 contact
  const rRim = rOuter * 0.54;
  const rBead = rRim * 0.96;
  const rMid = (rOuter + rRim) * 0.52;
  const hw = width * 0.5;
  const colTire = opts.colTire;
  const colRim = opts.colRim;
  const colHub = opts.colHub;

  // Closed CCW cross-section in [r, xOffset] plane
  const profile = [
    [rBead, -hw * 0.85],
    [rMid, -hw * 1.02],
    [rOuter - 0.02, -hw * 0.92],
    [rOuter, -hw * 0.70],
    [rOuter, hw * 0.70],
    [rOuter - 0.02, hw * 0.92],
    [rMid, hw * 1.02],
    [rBead, hw * 0.85],
    [rBead, -hw * 0.85],
  ];
  addLatheX(mbRubber, wx, rOuter, wz, profile, segs, colTire, { groundY: 0.0, aoStrength: 0.36 });

  // Deep-dish heavy truck rim barrel (X-lathed)
  const rimProfile = opts.isDualOuter
    ? [
        [0.08, -hw * 0.70],
        [rBead, -hw * 0.72],
        [rRim * 1.00, -hw * 0.76],
        [rRim * 0.82, -hw * 0.08],
        [rRim * 0.82, hw * 0.48],
        [rRim * 1.00, hw * 0.80],
        [rRim * 0.80, hw * 0.20],
        [0.08, hw * 0.12],
      ]
    : [
        [0.08, -hw * 0.68],
        [rRim * 0.99, -hw * 0.72],
        [rRim * 0.84, 0.0],
        [rRim * 0.99, hw * 0.72],
        [0.08, hw * 0.68],
      ];
  const profOriented = sideSign < 0
    ? rimProfile.slice().reverse().map(([r, x]) => [r, -x])
    : rimProfile;
  addLatheX(mbSteel, wx, rOuter, wz, profOriented, 16, colRim, { groundY: 0.0, aoStrength: 0.25 });

  // Center axle hub dome + 6 lug nuts (outer wheels only when dual)
  if (!opts.isDualInner) {
    const hubX = wx + sideSign * (opts.isDualOuter ? hw * 0.18 : hw * 0.42);
    mbChrome.addBox(hubX, rOuter, wz, 0.085, 0.11, 0.11, colHub, { groundY: 0.0, aoStrength: 0.22 });
    for (let b = 0; b < 6; b++) {
      const a = (TAU * b) / 6;
      const ly = rOuter + 0.118 * Math.sin(a);
      const lz = wz + 0.118 * Math.cos(a);
      mbChrome.addBox(hubX + sideSign * 0.024, ly, lz, 0.024, 0.022, 0.022, colHub, { groundY: 0.0 });
    }
  }

  // Shoulder tread ribs around tire crown above ground contact
  const lugCount = 16;
  for (let t = 0; t < lugCount; t++) {
    const a = (TAU * t) / lugCount;
    const ly = rOuter + (rOuter - 0.012) * Math.sin(a);
    if (ly < 0.06) continue;
    const lz = wz + (rOuter - 0.012) * Math.cos(a);
    mbRubber.addBox(wx, ly, lz, width * 0.84, 0.022, 0.036, shadeColor(colTire, 0.86), { groundY: 0.0 });
  }
}

/**
 * Low-poly 12-triangle faceted fruit ovoid (keeps crate piles lush within vehicle tri budgets).
 */
function addLowFruit(mb, cx, cy, cz, rx, ry, rz, rgba) {
  const c = shadeColor(rgba, aoShade(cy, 0.6, 0.7, 0.22));
  const cd = shadeColor(rgba, aoShade(cy - ry, -0.5, 0.7, 0.26));
  const top = mb.addVertex(cx, cy + ry, cz, 0, 1, 0, 0.5, 1, c);
  const bot = mb.addVertex(cx, cy - ry, cz, 0, -1, 0, 0.5, 0, cd);
  const n = 5;
  const ring = [];
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ring.push(mb.addVertex(cx + rx * ca, cy, cz + rz * sa, ca, 0.15, sa, i / n, 0.5, c));
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    mb.addTriangle(top, ring[j], ring[i]);
    mb.addTriangle(bot, ring[i], ring[j]);
  }
}

/**
 * Slatted wooden market crate (reja de madera) with corner posts & gap slats.
 */
function addFruitCrate(mbWood, cx, y0, cz, sx, sy, sz, yaw, colWood) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];
  const hx = sx * 0.5;
  const hz = sz * 0.5;

  // Bottom deck slab
  const pb = xf(0, 0.012, 0);
  mbWood.addBox(pb[0], pb[1], pb[2], sx - 0.02, 0.024, sz - 0.02, shadeColor(colWood, 0.80), { yaw, groundY: 0.5 });
  // 4 corner hardwood posts
  for (const sxSign of [-1, 1]) {
    for (const szSign of [-1, 1]) {
      const p = xf(sxSign * (hx - 0.022), sy * 0.5, szSign * (hz - 0.022));
      mbWood.addBox(p[0], p[1], p[2], 0.036, sy, 0.036, shadeColor(colWood, 0.88), { yaw, groundY: 0.5 });
    }
  }
  // 3 tiers of perimeter horizontal slats
  const slatTiers = [0.06, sy * 0.50, sy - 0.042];
  for (let t = 0; t < slatTiers.length; t++) {
    const ly = slatTiers[t];
    const tone = shadeColor(colWood, t === 2 ? 1.06 : t === 1 ? 0.96 : 0.90);
    for (const szSign of [-1, 1]) {
      const p = xf(0, ly, szSign * (hz - 0.010));
      mbWood.addBox(p[0], p[1], p[2], sx, 0.048, 0.016, tone, { yaw, groundY: 0.5 });
    }
    for (const sxSign of [-1, 1]) {
      const p = xf(sxSign * (hx - 0.010), ly, 0);
      mbWood.addBox(p[0], p[1], p[2], 0.016, 0.048, sz, tone, { yaw, groundY: 0.5 });
    }
  }
}

/**
 * Fill top of a crate with a mounded pile of low-poly fruit ovoids.
 */
function addFruitPile(mbFruit, cx, yBase, cz, sx, sz, yaw, rFruit, ryRatio, colList, count, rng) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const rxSpan = sx * 0.39;
  const rzSpan = sz * 0.39;
  for (let i = 0; i < count; i++) {
    const lx = (rng() * 2 - 1) * rxSpan;
    const lz = (rng() * 2 - 1) * rzSpan;
    const dist = Math.hypot(lx / rxSpan, lz / rzSpan);
    const crown = Math.max(0, 1.0 - dist * dist * 0.65);
    const ly = yBase + crown * rFruit * 1.45 + (rng() * 0.025);
    const wx = cx + lx * c + lz * s;
    const wz = cz - lx * s + lz * c;
    const scale = 0.90 + rng() * 0.24;
    const col = colList[Math.floor(rng() * colList.length)];
    addLowFruit(
      mbFruit, wx, ly, wz,
      rFruit * scale, rFruit * ryRatio * scale, rFruit * (ryRatio > 1.05 ? 1.15 : 1.0) * scale,
      col
    );
  }
}

function buildCamionetaRedilas() {
  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = queue.shards.find((s) => s.id === "V10");
  if (!entry) throw new Error("Missing V10 entry in WORK_QUEUE.json");

  const scene = new GltfSceneBuilder("V10_Camioneta_Redilas_Tianguis");
  const rng = makeRng(102026);

  // PBR Materials (Zero-Blue OLED friendly palette)
  const matCabPaint = scene.addMaterial("Carroceria_Calabaza_Esmalte", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.34,
  });
  const matCreamPaint = scene.addMaterial("Techo_Crema_Vintage", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.38,
  });
  const matChrome = scene.addMaterial("Cromo_Parrilla_Defensa", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.90,
    roughnessFactor: 0.18,
  });
  const matSteel = scene.addMaterial("Chasis_Acero_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.48,
    roughnessFactor: 0.56,
  });
  const matRubber = scene.addMaterial("Llantas_Hule_Mate", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.88,
  });
  const matTimber = scene.addMaterial("Madera_Redilas_Pino", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matCanvas = scene.addMaterial("Lona_Toldo_Tianguis", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.92,
    doubleSided: true,
  });
  const matGlass = scene.addMaterial("Cristal_Bronce_Cabina", {
    baseColorFactor: [0.34, 0.30, 0.24, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.10,
  });
  const matProduce = scene.addMaterial("Fruta_Fresca_Tianguis", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.48,
  });
  const matAmberGlow = scene.addMaterial("Faros_Ambar_Vintage", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.62, 0.14],
  });
  const matRedGlow = scene.addMaterial("Calaveras_Rojo_Rubi", {
    baseColorFactor: [0.96, 0.22, 0.16, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.90, 0.16, 0.10],
  });

  // Palette (Zero-Blue)
  const colMarigold = hexToLinear("#E06D1E");
  const colTerracotta = hexToLinear("#C95216");
  const colCream = hexToLinear("#D8C4A0");
  const colTarpWarm = hexToLinear("#D6BE92");
  const colTarpFlap = hexToLinear("#C8AE80");
  const colWoodDark = hexToLinear("#5A381C");
  const colWoodMid = hexToLinear("#6B4423");
  const colWoodWarm = hexToLinear("#8B5C30");
  const colCrateLight = hexToLinear("#B68A56");
  const colBasket = hexToLinear("#BA955E");
  const colTire = hexToLinear("#383430");
  const colChassis = hexToLinear("#34302C");
  const colRim = hexToLinear("#D8C4A0");
  const colChrome = hexToLinear("#DFD8CE");
  const colBrass = hexToLinear("#C8963E");
  const colLime1 = hexToLinear("#2D6A4F");
  const colLime2 = hexToLinear("#437F3E");
  const colMango1 = hexToLinear("#E8B73F");
  const colMango2 = hexToLinear("#DC9E28");
  const colOrange1 = hexToLinear("#E06D1E");
  const colOrange2 = hexToLinear("#EC8524");
  const colTomato = hexToLinear("#C8281E");
  const colAmber = hexToLinear("#FFB74D");
  const colRed = hexToLinear("#C8281E");
  const colRope = hexToLinear("#C9B080");

  // Shared key dimensions: widthX ~2.15, heightY ~2.65, depthZ ~5.40 (Z: -2.70 .. +2.70)
  const wheelR = 0.42;
  const zFrontAxle = 1.66;
  const zRearAxle = -1.32;
  const xFrontTrack = 0.85;
  const xRearInner = 0.62;
  const xRearOuter = 0.89;
  const bedFloorY = 0.90;

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Heavy_Duty_Wheels (Chassis ladder frame, suspension, exhaust, spare & 6 tires)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Heavy_Duty_Wheels");
    const mbRub = grp.addPrimitive(matRubber, "heavy_duty_tires");
    const mbStl = grp.addPrimitive(matSteel, "ladder_frame_and_rims");
    const mbChr = grp.addPrimitive(matChrome, "hubs_lugs_exhaust_tip");
    const mbCab = grp.addPrimitive(matCreamPaint, "vintage_cream_rims");

    // Front single heavy tires (left & right)
    addHeavyTireX(mbRub, mbCab, mbChr, -xFrontTrack, zFrontAxle, -1, wheelR, 0.25, {
      colTire, colRim, colHub: colChrome, segs: 24,
    });
    addHeavyTireX(mbRub, mbCab, mbChr, xFrontTrack, zFrontAxle, 1, wheelR, 0.25, {
      colTire, colRim, colHub: colChrome, segs: 24,
    });

    // Rear dual heavy-duty wheels (2 per side = 4 rear tires)
    for (const sx of [-1, 1]) {
      addHeavyTireX(mbRub, mbCab, mbChr, sx * xRearInner, zRearAxle, sx, wheelR, 0.22, {
        colTire, colRim: shadeColor(colRim, 0.88), colHub: colSteelColor(colChassis), segs: 24, isDualInner: true,
      });
      addHeavyTireX(mbRub, mbCab, mbChr, sx * xRearOuter, zRearAxle, sx, wheelR, 0.22, {
        colTire, colRim, colHub: colChrome, segs: 24, isDualOuter: true,
      });
    }

    // Twin ladder frame steel rails & crossmembers
    for (const sx of [-0.42, 0.42]) {
      addChamferBox(mbStl, sx, 0.54, -0.02, 0.11, 0.17, 4.92, 0.02, colChassis, { groundY: 0.0 });
    }
    for (const cz of [-2.25, -1.32, -0.25, 0.82, 1.66, 2.38]) {
      mbStl.addBox(0, 0.54, cz, 0.90, 0.13, 0.12, shadeColor(colChassis, 0.90), { groundY: 0.0 });
    }
    // Front solid axle, rear heavy differential axle & driveshaft
    mbStl.addTube([[-xFrontTrack, wheelR, zFrontAxle], [xFrontTrack, wheelR, zFrontAxle]], 0.055, 8, colChassis, { groundY: 0.0 });
    mbStl.addTube([[-xRearOuter, wheelR, zRearAxle], [xRearOuter, wheelR, zRearAxle]], 0.068, 8, colChassis, { groundY: 0.0 });
    mbStl.addSphere(0, wheelR, zRearAxle, 0.19, 0.18, 0.19, 6, 8, colChassis, { groundY: 0.0 });
    mbStl.addTube([[0, 0.54, 1.25], [0, wheelR + 0.04, zRearAxle + 0.16]], 0.048, 6, shadeColor(colChassis, 1.18), { groundY: 0.0 });

    // Multi-leaf rear suspension springs + U-bolts
    for (const sx of [-0.56, 0.56]) {
      const leafPts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const z = zRearAxle - 0.58 + t * 1.16;
        const sag = 0.08 * Math.sin(Math.PI * t);
        leafPts.push([sx, wheelR + 0.16 - sag, z]);
      }
      mbStl.addTube(leafPts, 0.032, 5, colChassis, { groundY: 0.0 });
      const fLeaf = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        fLeaf.push([sx * 0.95, wheelR + 0.14 - 0.05 * Math.sin(Math.PI * t), zFrontAxle - 0.44 + t * 0.88]);
      }
      mbStl.addTube(fLeaf, 0.028, 5, colChassis, { groundY: 0.0 });
    }

    // Side-mounted cylindrical fuel tank aligned longitudinally under bed skirt
    mbStl.addTube([[0.69, 0.56, -0.45], [0.69, 0.56, 0.25]], 0.17, 12, shadeColor(colChassis, 1.25), { groundY: 0.0 });
    mbStl.addSphere(0.69, 0.56, -0.45, 0.165, 0.165, 0.05, 5, 8, shadeColor(colChassis, 1.25), { groundY: 0.0 });
    mbStl.addSphere(0.69, 0.56, 0.25, 0.165, 0.165, 0.05, 5, 8, shadeColor(colChassis, 1.25), { groundY: 0.0 });
    for (const tz of [-0.28, 0.08]) {
      mbStl.addBox(0.69, 0.56, tz, 0.36, 0.36, 0.03, colChassis, { groundY: 0.0 });
    }
    mbStl.addTube([
      [-0.36, 0.48, 0.90],
      [-0.48, 0.44, -0.18],
      [-0.50, 0.42, -1.68],
      [-0.84, 0.36, -2.06],
    ], 0.032, 6, shadeColor(colChassis, 1.3), { groundY: 0.0 });
    mbChr.addCylinder(-0.50, 0.42, -0.82, 0.072, 0.072, 0.05, 6, colChrome, { groundY: 0.0 });
    mbStl.addBox(-0.50, 0.44, -0.58, 0.16, 0.14, 0.56, shadeColor(colChassis, 1.25), { groundY: 0.0 });

    // Rear heavy rubber mudflaps hanging behind dual tires
    for (const sx of [-1, 1]) {
      mbRub.addBox(sx * 0.78, 0.46, -1.96, 0.48, 0.46, 0.025, colTire, { groundY: 0.0 });
      mbStl.addBox(sx * 0.78, 0.70, -1.96, 0.50, 0.04, 0.04, colChassis, { groundY: 0.0 });
    }

    // Slung spare tire mounted flat under rear bed overhang
    mbRub.addLathe(0, 0.42, -2.14, [
      [0.20, 0.0], [0.36, 0.0], [0.39, 0.04], [0.39, 0.16], [0.36, 0.20], [0.20, 0.20], [0.20, 0.0],
    ], 14, colTire, { groundY: 0.0, aoStrength: 0.40 });

    childNodes.push(scene.addNode({ name: "Heavy_Duty_Wheels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Pickup_Cab_And_Hood (Vintage rounded steel cab, lofted hood, fenders, chrome & glass)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pickup_Cab_And_Hood");
    const mbCab = grp.addPrimitive(matCabPaint, "vintage_marigold_cab");
    const mbCream = grp.addPrimitive(matCreamPaint, "vintage_cream_roof_trim");
    const mbChr = grp.addPrimitive(matChrome, "chrome_grille_bumper_mirrors");
    const mbStl = grp.addPrimitive(matSteel, "step_boards_pillars_wipers");
    const mbGls = grp.addPrimitive(matGlass, "cab_tinted_glass");
    const mbAmb = grp.addPrimitive(matAmberGlow, "headlamps_and_signals");
    const mbRed = grp.addPrimitive(matRedGlow, "rear_taillights");

    // Sculpted vintage lower cab & firewall shell (extruded side profile Z = 0.14 .. 1.38)
    const cabSidePoly = [
      [0.14, 0.62],
      [1.36, 0.62],
      [1.38, 1.34],
      [1.30, 1.44],
      [0.16, 1.44],
      [0.14, 1.30],
    ];
    addExtrudeX(mbCab, cabSidePoly, -0.88, 0.88, colMarigold, { groundY: 0.0, aoStrength: 0.26 });

    // Rounded cream vintage upper greenhouse cab roof (lofted dome from Y=1.42 -> 2.18)
    const roofRings = [
      [[-0.84, 1.42, 0.16], [0.84, 1.42, 0.16], [0.84, 1.42, 1.28], [-0.84, 1.42, 1.28]],
      [[-0.80, 1.68, 0.18], [0.80, 1.68, 0.18], [0.80, 1.68, 1.20], [-0.80, 1.68, 1.20]],
      [[-0.75, 1.98, 0.20], [0.75, 1.98, 0.20], [0.75, 1.98, 1.06], [-0.75, 1.98, 1.06]],
      [[-0.69, 2.11, 0.25], [0.69, 2.11, 0.25], [0.69, 2.11, 1.00], [-0.69, 2.11, 1.00]],
      [[-0.48, 2.18, 0.36], [0.48, 2.18, 0.36], [0.48, 2.18, 0.90], [-0.48, 2.18, 0.90]],
    ];
    addLoft(mbCream, roofRings.slice(2), true, colCream, { groundY: 0.0, aoStrength: 0.20, capEnd: true });
    addChamferBox(mbCab, 0, 1.68, 0.18, 1.60, 0.56, 0.09, 0.02, colMarigold, { groundY: 0.0 });
    mbGls.addBox(0, 1.72, 0.15, 0.92, 0.34, 0.04, colTire, { groundY: 0.0 });
    mbChr.addBox(0, 1.72, 0.135, 0.96, 0.37, 0.015, colChrome, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbCream.addTube([[sx * 0.80, 1.42, 1.24], [sx * 0.74, 1.98, 1.03]], 0.044, 6, colCream, { groundY: 0.0 });
      mbCream.addTube([[sx * 0.80, 1.42, 0.22], [sx * 0.75, 1.98, 0.23]], 0.052, 6, colCream, { groundY: 0.0 });
      mbChr.addTube([[sx * 0.78, 1.44, 0.95], [sx * 0.76, 1.94, 0.91]], 0.018, 5, colChrome, { groundY: 0.0 });
      mbGls.addFlatQuad(
        [sx * 0.77, 1.44, 0.26],
        [sx * 0.77, 1.44, 1.18],
        [sx * 0.73, 1.96, 0.99],
        [sx * 0.73, 1.96, 0.26],
        colTire,
        { groundY: 0.0, aoStrength: 0.18 }
      );
      mbChr.addTube([[sx * 0.76, 1.98, 0.22], [sx * 0.76, 1.99, 1.04]], 0.016, 5, colChrome, { groundY: 0.0 });
    }
    mbGls.addFlatQuad([-0.74, 1.46, 1.25], [0.74, 1.46, 1.25], [0.70, 1.95, 1.06], [-0.70, 1.95, 1.06], colTire, { groundY: 0.0 });
    mbChr.addTube([[0, 1.45, 1.26], [0, 1.96, 1.07]], 0.015, 5, colChrome, { groundY: 0.0 });
    mbChr.addTube([[-0.76, 1.44, 1.26], [0.76, 1.44, 1.26]], 0.022, 6, colChrome, { groundY: 0.0 });
    mbChr.addTube([[-0.72, 1.96, 1.07], [0.72, 1.96, 1.07]], 0.022, 6, colChrome, { groundY: 0.0 });
    for (const wx of [-0.32, 0.22]) {
      mbStl.addTube([[wx, 1.46, 1.28], [wx + 0.16, 1.72, 1.18]], 0.012, 4, colChassis, { groundY: 0.0 });
    }
    mbStl.addBox(0, 1.28, 0.44, 1.38, 0.42, 0.42, shadeColor(colWoodDark, 0.90), { groundY: 0.0 });
    mbStl.addBox(0, 1.36, 1.08, 1.38, 0.18, 0.24, shadeColor(colChassis, 1.15), { groundY: 0.0 });
    mbStl.addTube([[0.36, 1.42, 0.96], [0.36, 1.56, 0.80]], 0.018, 5, colChassis, { groundY: 0.0 });
    const steerPts = [];
    for (let i = 0; i <= 12; i++) {
      const a = (TAU * i) / 12;
      steerPts.push([0.36 + 0.15 * Math.cos(a), 1.57 + 0.15 * Math.sin(a) * 0.72, 0.80 - 0.15 * Math.sin(a) * 0.68]);
    }
    mbStl.addTube(steerPts, 0.016, 5, colChassis, { groundY: 0.0 });

    const hoodRing = (z, w, yBot, yEdge, yCrown) => [
      [-w, yBot, z],
      [w, yBot, z],
      [w, yEdge, z],
      [w * 0.72, yCrown - 0.04, z],
      [0, yCrown, z],
      [-w * 0.72, yCrown - 0.04, z],
      [-w, yEdge, z],
    ];
    addLoft(mbCab, [
      hoodRing(1.32, 0.84, 0.72, 1.30, 1.45),
      hoodRing(1.68, 0.81, 0.72, 1.29, 1.43),
      hoodRing(2.08, 0.76, 0.72, 1.24, 1.37),
      hoodRing(2.40, 0.70, 0.72, 1.15, 1.27),
      hoodRing(2.50, 0.62, 0.72, 1.04, 1.12),
    ], true, colMarigold, { groundY: 0.0, aoStrength: 0.24, capEnd: true });
    mbChr.addTube([[0, 1.46, 1.36], [0, 1.39, 2.08], [0, 1.28, 2.40]], 0.022, 6, colChrome, { groundY: 0.0 });
    mbChr.addSphere(0, 1.29, 2.44, 0.045, 0.032, 0.085, 6, 8, colChrome, { groundY: 0.0 });

    for (const sx of [-1, 1]) {
      const fRings = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const a = -0.18 + t * (Math.PI + 0.36);
        const zc = zFrontAxle + 0.56 * Math.cos(a);
        const yc = wheelR + 0.54 * Math.sin(a);
        const xIn = sx * 0.58;
        const xOut = sx * (0.98 + 0.03 * Math.sin(Math.PI * t));
        fRings.push([
          [xIn, Math.max(0.54, yc - 0.08), zc],
          [xOut * 0.96, Math.max(0.54, yc - 0.08), zc],
          [xOut, yc + 0.06, zc],
          [xOut * 0.88, yc + 0.14, zc],
          [xIn, yc + 0.15, zc],
        ]);
      }
      addLoft(mbCab, fRings, true, colTerracotta, { groundY: 0.0, aoStrength: 0.28, capStart: true, capEnd: true });
      mbCab.addTube([[sx * 0.69, 0.99, 2.12], [sx * 0.69, 0.99, 2.48]], 0.155, 14, colMarigold, { groundY: 0.0, aoStrength: 0.22 });
      // Chrome round bezel ring
      const bezPts = [];
      for (let i = 0; i <= 18; i++) {
        const a = (TAU * i) / 18;
        bezPts.push([sx * 0.69 + 0.145 * Math.cos(a), 0.99 + 0.145 * Math.sin(a), 2.50]);
      }
      mbChr.addTube(bezPts, 0.024, 6, colChrome, { groundY: 0.0 });
      // Glowing warm round headlamp lens
      mbAmb.addSphere(sx * 0.69, 0.99, 2.49, 0.125, 0.125, 0.042, 8, 12, colAmber, { groundY: 0.0, aoStrength: 0.05 });
      // Bullet amber turn signal indicator below headlamp
      mbChr.addSphere(sx * 0.69, 0.77, 2.48, 0.058, 0.052, 0.045, 6, 8, colChrome, { groundY: 0.0 });
      mbAmb.addSphere(sx * 0.69, 0.77, 2.515, 0.044, 0.040, 0.024, 6, 8, colAmber, { groundY: 0.0, aoStrength: 0.05 });

      // Side door cream beltline spear trim + chrome door lever handle
      addChamferBox(mbCream, sx * 0.90, 1.18, 0.76, 0.04, 0.09, 1.18, 0.01, colCream, { groundY: 0.0 });
      mbChr.addBox(sx * 0.91, 1.24, 0.42, 0.045, 0.04, 0.17, colChrome, { groundY: 0.0 });
      mbStl.addBox(sx * 0.895, 1.04, 0.30, 0.018, 0.78, 0.018, colChassis, { groundY: 0.0 });

      // Steel running step boards between front fender & bed
      addChamferBox(mbStl, sx * 0.94, 0.47, 0.66, 0.24, 0.048, 0.96, 0.012, colChassis, { groundY: 0.0 });
      mbChr.addBox(sx * 0.96, 0.498, 0.66, 0.18, 0.012, 0.86, shadeColor(colChrome, 0.80), { groundY: 0.0 });

      // Heavy gooseneck tubular chrome wing mirrors (spanning widthX = 2.15 m!)
      mbChr.addTube([
        [sx * 0.88, 1.44, 1.10],
        [sx * 1.04, 1.46, 1.10],
        [sx * 1.04, 1.82, 1.08],
        [sx * 0.78, 1.88, 1.06],
      ], 0.013, 5, colChrome, { groundY: 0.0 });
      addChamferBox(mbChr, sx * 1.055, 1.66, 1.08, 0.04, 0.28, 0.16, 0.012, colChrome, { groundY: 0.0 });
      mbGls.addBox(sx * 1.055, 1.66, 1.062, 0.025, 0.24, 0.13, colTire, { groundY: 0.0 });
    }

    // Recessed dark radiator cavity + vintage chrome horizontal slatted grille
    mbStl.addBox(0, 0.91, 2.46, 1.14, 0.42, 0.09, colChassis, { groundY: 0.0 });
    // Chrome surround frame
    mbChr.addTube([[-0.56, 0.72, 2.51], [0.56, 0.72, 2.51], [0.58, 1.12, 2.51], [-0.58, 1.12, 2.51], [-0.56, 0.72, 2.51]], 0.032, 6, colChrome, { groundY: 0.0 });
    for (let g = 0; g < 4; g++) {
      const gy = 0.77 + g * 0.095;
      addChamferBox(mbChr, 0, gy, 2.52, 1.08, 0.032, 0.045, 0.008, colChrome, { groundY: 0.0 });
    }
    mbChr.addBox(0, 0.91, 2.535, 0.12, 0.12, 0.03, colBrass, { groundY: 0.0 });

    // Rounded vintage chrome front bumper with twin overrider guards (Z = +2.68 m)
    const bPts = [
      [-0.99, 0.56, 2.42],
      [-0.95, 0.56, 2.63],
      [-0.50, 0.56, 2.67],
      [0.50, 0.56, 2.67],
      [0.95, 0.56, 2.63],
      [0.99, 0.56, 2.42],
    ];
    mbChr.addTube(bPts, 0.088, 10, colChrome, { groundY: 0.0 });
    for (const sx of [-0.46, 0.46]) {
      addChamferBox(mbChr, sx, 0.62, 2.66, 0.08, 0.24, 0.12, 0.02, colChrome, { groundY: 0.0 });
    }
    // Front warm cream plate
    mbCream.addBox(0, 0.55, 2.705, 0.30, 0.15, 0.015, colCream, { groundY: 0.0 });

    // Rear steel channel bumper & vintage round ruby taillights + amber reverse lights
    addChamferBox(mbStl, 0, 0.62, -2.62, 1.98, 0.16, 0.14, 0.025, colChassis, { groundY: 0.0 });
    mbCream.addBox(0, 0.62, -2.695, 0.30, 0.14, 0.015, colCream, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbStl.addBox(sx * 0.78, 0.79, -2.59, 0.22, 0.11, 0.09, colChassis, { groundY: 0.0 });
      mbRed.addSphere(sx * 0.82, 0.79, -2.635, 0.044, 0.044, 0.022, 6, 8, colRed, { groundY: 0.0, aoStrength: 0.05 });
      mbAmb.addSphere(sx * 0.73, 0.79, -2.635, 0.036, 0.036, 0.022, 6, 8, colAmber, { groundY: 0.0, aoStrength: 0.05 });
    }

    // Cab roof marker amber clearance lamps (classic 5-lamp row)
    for (let m = -2; m <= 2; m++) {
      const mx = m * 0.24;
      mbAmb.addSphere(mx, 2.135, 0.99, 0.028, 0.020, 0.036, 5, 6, colAmber, { groundY: 1.5, aoStrength: 0.05 });
    }

    childNodes.push(scene.addNode({ name: "Pickup_Cab_And_Hood", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Timber_Redilas_Bed_Rails (Stake-bed deck, cross-beams, slatted hardwood redilas & gate)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Timber_Redilas_Bed_Rails");
    const mbWood = grp.addPrimitive(matTimber, "redilas_timber_rails");
    const mbStl = grp.addPrimitive(matSteel, "stake_pockets_hinges_bolts");
    const mbAmb = grp.addPrimitive(matAmberGlow, "side_marker_reflectors");

    // Heavy transverse steel cross-sills under bed deck (Z: -2.56 .. +0.08)
    for (const cz of [-2.48, -2.02, -1.56, -1.04, -0.52, -0.02]) {
      mbStl.addBox(0, 0.74, cz, 2.02, 0.14, 0.09, colChassis, { groundY: 0.0 });
    }
    // Longitudinal timber sub-stringers
    for (const sx of [-0.66, 0.0, 0.66]) {
      mbWood.addBox(sx, 0.84, -1.24, 0.10, 0.08, 2.66, colWoodDark, { groundY: 0.0 });
    }
    // Individual bed deck hardwood planks with slight warm tone variation
    const nPlanks = 12;
    const deckW = 2.04;
    const plankW = deckW / nPlanks;
    for (let p = 0; p < nPlanks; p++) {
      const px = -deckW * 0.5 + (p + 0.5) * plankW;
      const shade = 0.88 + (p % 3) * 0.09;
      mbWood.addBox(px, bedFloorY, -1.24, plankW - 0.012, 0.055, 2.68, shadeColor(colWoodMid, shade), { groundY: 0.0 });
    }
    // Outer painted steel rub-rail perimeter frame
    for (const sx of [-1, 1]) {
      addChamferBox(mbStl, sx * 1.03, 0.88, -1.24, 0.055, 0.14, 2.70, 0.01, colTerracotta, { groundY: 0.0 });
    }
    addChamferBox(mbStl, 0, 0.88, -2.58, 2.08, 0.14, 0.055, 0.01, colTerracotta, { groundY: 0.0 });
    addChamferBox(mbStl, 0, 0.88, 0.09, 2.08, 0.14, 0.055, 0.01, colTerracotta, { groundY: 0.0 });

    // Side marker amber reflectors along rub rails
    for (const sx of [-1, 1]) {
      for (const mz of [-2.42, -1.24, -0.06]) {
        mbAmb.addBox(sx * 1.062, 0.88, mz, 0.014, 0.055, 0.10, colAmber, { groundY: 0.0, aoStrength: 0.05 });
      }
    }

    // 5 vertical hardwood stake posts per side seated in iron pocket brackets
    const sideStakeZs = [-2.48, -1.86, -1.24, -0.62, 0.00];
    for (const sx of [-1, 1]) {
      for (const sz of sideStakeZs) {
        // Iron stake pocket
        mbStl.addBox(sx * 1.01, 0.90, sz, 0.085, 0.13, 0.09, colChassis, { groundY: 0.0 });
        // Vertical stake post
        addChamferBox(mbWood, sx * 0.99, 1.48, sz, 0.065, 1.16, 0.065, 0.01, colWoodDark, { groundY: 0.4 });
      }
      // 7 horizontal slatted redilas planks per side
      for (let r = 0; r < 7; r++) {
        const ry = 1.04 + r * 0.155;
        const tone = r % 2 === 0 ? colWoodWarm : colWoodMid;
        mbWood.addBox(sx * 0.945, ry, -1.24, 0.032, 0.105, 2.66, shadeColor(tone, 0.94 + r * 0.02), { groundY: 0.4 });
        // Tiny carriage bolt heads where slats meet stakes
        for (const sz of sideStakeZs) {
          mbStl.addBox(sx * 1.028, ry, sz, 0.020, 0.024, 0.024, colChassis, { groundY: 0.4 });
        }
      }
      // Slatted corner gusset strap irons at top rail
      for (const sz of [-2.48, 0.00]) {
        mbStl.addBox(sx * 0.99, 1.98, sz, 0.082, 0.09, 0.082, colChassis, { groundY: 0.8 });
      }
    }

    // Front headboard (copete) protecting rear cab window (Z = +0.04)
    for (const fx of [-0.72, -0.24, 0.24, 0.72]) {
      mbStl.addBox(fx, 0.90, 0.05, 0.085, 0.12, 0.085, colChassis, { groundY: 0.0 });
      mbWood.addBox(fx, 1.54, 0.04, 0.062, 1.24, 0.062, colWoodDark, { groundY: 0.4 });
    }
    for (let r = 0; r < 7; r++) {
      const ry = 1.04 + r * 0.165;
      mbWood.addBox(0, ry, -0.01, 1.94, 0.108, 0.032, shadeColor(colWoodWarm, 0.92 + r * 0.02), { groundY: 0.4 });
    }

    // Rear hinged slatted tailgate (Z = -2.53) with iron strap hinges & latch chains
    for (const rx of [-0.74, -0.25, 0.25, 0.74]) {
      mbWood.addBox(rx, 1.38, -2.53, 0.060, 0.94, 0.060, colWoodDark, { groundY: 0.4 });
      mbStl.addBox(rx, 0.95, -2.58, 0.075, 0.18, 0.03, colChassis, { groundY: 0.4 });
    }
    for (let r = 0; r < 5; r++) {
      const ry = 1.04 + r * 0.165;
      mbWood.addBox(0, ry, -2.49, 1.94, 0.108, 0.032, shadeColor(colWoodMid, 0.95 + r * 0.03), { groundY: 0.4 });
    }
    // Tailgate diagonal chains & lever latches
    for (const sx of [-1, 1]) {
      mbStl.addTube([[sx * 0.96, 1.78, -2.46], [sx * 0.96, 1.66, -2.56], [sx * 0.93, 1.48, -2.52]], 0.014, 5, colBrass, { groundY: 0.6 });
      mbStl.addBox(sx * 0.98, 1.72, -2.53, 0.08, 0.12, 0.06, colChassis, { groundY: 0.6 });
    }

    childNodes.push(scene.addNode({ name: "Timber_Redilas_Bed_Rails", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Fruit_Crates_And_Cargo (Slatted crates, woven baskets, limes/mangoes/oranges/tomatoes)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Fruit_Crates_And_Cargo");
    const mbWood = grp.addPrimitive(matTimber, "wooden_market_crates");
    const mbFruit = grp.addPrimitive(matProduce, "fresh_tianguis_produce");
    const mbMetal = grp.addPrimitive(matChrome, "market_scale_brass");

    const deckTop = bedFloorY + 0.03;
    const cw = 0.56;
    const ch = 0.34;
    const cd = 0.44;

    // Ground layer of 12 crates arranged across the truck bed (3 wide x 4 deep)
    const fruitSets = [
      { cols: [colLime1, colLime2], r: 0.044, ry: 0.95, n: 20 },
      { cols: [colMango1, colMango2], r: 0.056, ry: 0.78, n: 14 },
      { cols: [colOrange1, colOrange2], r: 0.050, ry: 0.96, n: 16 },
      { cols: [colTomato, shadeColor(colTomato, 0.85)], r: 0.046, ry: 0.92, n: 16 },
    ];

    const colXs = [-0.60, 0.0, 0.60];
    const rowZs = [-0.30, -0.82, -1.34, -1.84];
    let idx = 0;
    for (let r = 0; r < rowZs.length; r++) {
      for (let c = 0; c < colXs.length; c++) {
        const yaw = (rng() - 0.5) * 0.06;
        const jx = (rng() - 0.5) * 0.02;
        const jz = (rng() - 0.5) * 0.02;
        const x = colXs[c] + jx;
        const z = rowZs[r] + jz;
        const tone = shadeColor(colCrateLight, 0.90 + rng() * 0.22);
        addFruitCrate(mbWood, x, deckTop, z, cw, ch, cd, yaw, tone);
        if (r === 3) {
          const fs0 = fruitSets[(idx + r) % fruitSets.length];
          addFruitPile(mbFruit, x, deckTop + ch - 0.04, z, cw, cd, yaw, fs0.r, fs0.ry, fs0.cols, Math.floor(fs0.n * 0.75), rng);
        }
        idx++;
      }
    }

    // Second stacked layer of overflowing market crates (visible prominently over redilas slats!)
    const stackSpecs = [
      { x: -0.58, z: -0.34, yaw: 0.04, f: 0 },
      { x: 0.02, z: -0.30, yaw: -0.05, f: 1 },
      { x: 0.58, z: -0.36, yaw: 0.03, f: 2 },
      { x: -0.56, z: -0.92, yaw: -0.06, f: 2 },
      { x: 0.00, z: -0.88, yaw: 0.05, f: 0 },
      { x: 0.57, z: -0.90, yaw: -0.04, f: 3 },
      { x: -0.54, z: -1.46, yaw: 0.06, f: 1 },
      { x: 0.54, z: -1.48, yaw: -0.03, f: 0 },
      { x: 0.00, z: -1.52, yaw: 0.02, f: 2 },
    ];
    for (const st of stackSpecs) {
      const yBase = deckTop + ch + 0.005;
      addFruitCrate(mbWood, st.x, yBase, st.z, cw * 0.96, ch, cd * 0.96, st.yaw, shadeColor(colCrateLight, 0.94 + rng() * 0.16));
      const fset = fruitSets[st.f];
      addFruitPile(mbFruit, st.x, yBase + ch - 0.05, st.z, cw * 0.94, cd * 0.94, st.yaw, fset.r, fset.ry, fset.cols, fset.n, rng);
    }

    // Two woven round palm market baskets (chiquihuites) nested cleanly inside rear tailgate
    for (const [bx, bz, fi] of [[-0.54, -2.14, 1], [0.06, -2.16, 0]]) {
      mbWood.addLathe(bx, deckTop, bz, [
        [0.15, 0.0], [0.19, 0.02], [0.22, 0.22], [0.24, 0.42], [0.21, 0.44], [0.19, 0.40], [0.17, 0.20], [0.14, 0.04],
      ], 14, colBasket, { groundY: 0.6, aoStrength: 0.28 });
      const fset = fruitSets[fi];
      addFruitPile(mbFruit, bx, deckTop + 0.37, bz, 0.36, 0.36, 0.1, fset.r, fset.ry, fset.cols, fset.n, rng);
    }

    // Burlap produce sack nested inside rear right corner + brass hanging balance scale
    mbWood.addSphere(0.56, deckTop + 0.22, -2.16, 0.21, 0.25, 0.18, 6, 10, colCream, { groundY: 0.6 });
    mbWood.addLathe(0.56, deckTop + 0.42, -2.16, [
      [0.08, 0.0], [0.05, 0.07], [0.09, 0.13], [0.02, 0.13],
    ], 8, colTarpFlap, { groundY: 0.8 });
    mbMetal.addTube([[0.90, 1.98, -2.38], [0.82, 1.88, -2.38]], 0.008, 4, colBrass, { groundY: 1.2 });
    mbMetal.addCylinder(0.82, 1.72, -2.38, 0.04, 0.04, 0.16, 8, colBrass, { groundY: 1.2 });
    mbMetal.addLathe(0.82, 1.54, -2.38, [
      [0.0, 0.0], [0.13, 0.02], [0.15, 0.06], [0.13, 0.06], [0.0, 0.02],
    ], 8, colBrass, { groundY: 1.2 });

    childNodes.push(scene.addNode({ name: "Fruit_Crates_And_Cargo", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Awning_Tarp_Frame (Tubular steel hoops, purlins, draped canvas tarp & rope ties)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Awning_Tarp_Frame");
    const mbStl = grp.addPrimitive(matSteel, "hoop_frame_tubing");
    const mbCanvas = grp.addPrimitive(matCanvas, "draped_canvas_tarp");
    const mbRope = grp.addPrimitive(matTimber, "rope_tiedowns");

    // 4 arched tubular steel hoops rising from top stake rail (Y=1.98 -> peak Y=2.62)
    const hoopZs = [0.00, -0.82, -1.66, -2.48];
    const hoopPtsFn = (z) => {
      const pts = [];
      const n = 14;
      for (let i = 0; i <= n; i++) {
        const u = i / n; // 0 = -X, 1 = +X
        const theta = Math.PI * (1 - u);
        const x = 0.99 * Math.cos(theta);
        const s = Math.sin(theta);
        const y = 1.98 + 0.62 * Math.pow(s, 0.62);
        pts.push([x, y, z]);
      }
      return pts;
    };

    for (const hz of hoopZs) {
      mbStl.addTube(hoopPtsFn(hz), 0.022, 5, shadeColor(colChassis, 1.35), { groundY: 1.5 });
      for (const sx of [-1, 1]) {
        mbStl.addCylinder(sx * 0.99, 1.96, hz, 0.036, 0.034, 0.14, 6, colChassis, { groundY: 1.5 });
      }
    }
    // 3 longitudinal purlin steel rods spanning all 4 hoops
    for (const px of [-0.74, 0.0, 0.74]) {
      const py = 1.98 + 0.62 * Math.pow(Math.sqrt(Math.max(0.05, 1 - (px / 0.99) ** 2)), 0.62) - 0.015;
      mbStl.addTube([[px, py, 0.04], [px, py, -2.52]], 0.017, 5, shadeColor(colChassis, 1.35), { groundY: 1.5 });
    }

    // Lofted warm canvas tarp with subtle catenary sag between hoops and flared side valances
    const zSlices = 16;
    const zStart = 0.10;
    const zEnd = -2.56;
    const tarpRings = [];
    for (let k = 0; k <= zSlices; k++) {
      const tz = k / zSlices;
      const z = zStart + (zEnd - zStart) * tz;
      let minDist = 1.0;
      for (const hz of hoopZs) {
        minDist = Math.min(minDist, Math.abs(z - hz) / 0.42);
      }
      const sag = 0.042 * Math.sin(clamp(minDist, 0, 1) * Math.PI * 0.5);
      const ring = [];
      const uCount = 14;
      for (let i = 0; i <= uCount; i++) {
        const u = i / uCount;
        const theta = Math.PI * (1 - u);
        const sideFactor = Math.abs(u - 0.5) * 2;
        const ripple = 0.012 * Math.sin(tz * Math.PI * 8 + u * 6);
        const x = (1.02 + 0.025 * sideFactor * sideFactor) * Math.cos(theta);
        const s = Math.sin(theta);
        const y = 2.00 + 0.648 * Math.pow(s, 0.60) - sag * (0.4 + 0.6 * s) + ripple;
        ring.push([x, y, z]);
      }
      tarpRings.push(ring);
    }
    addLoft(mbCanvas, tarpRings, false, colTarpWarm, {
      groundY: 1.5,
      aoStrength: 0.24,
      outwardFn: (p) => [p[0] * 0.6, p[1] - 1.85, 0],
    });

    // Side draped scalloped canvas valances & rope tie-downs
    for (const sx of [-1, 1]) {
      const valRings = [];
      for (let k = 0; k <= 14; k++) {
        const tz = k / 14;
        const z = zStart + (zEnd - zStart) * tz;
        const wave = 0.028 * Math.sin(tz * TAU * 3.0);
        const xTop = sx * 1.035;
        const xBot = sx * (1.06 + 0.015 * Math.cos(tz * TAU * 3.0));
        valRings.push([
          [xTop, 2.02, z],
          [xBot, 1.82 + wave, z],
        ]);
      }
      addLoft(mbCanvas, valRings, false, colTarpFlap, {
        groundY: 1.4,
        aoStrength: 0.22,
        outwardFn: () => [sx, 0.1, 0],
      });
      for (const rz of [-0.15, -0.82, -1.66, -2.35]) {
        mbRope.addTube([
          [sx * 1.045, 1.92, rz],
          [sx * 1.035, 1.68, rz + 0.06],
          [sx * 0.99, 1.50, rz + 0.12],
        ], 0.008, 4, colRope, { groundY: 1.0 });
      }
    }

    // Warm terracotta stripe painted along awning valance border
    for (const sx of [-1, 1]) {
      mbRope.addBox(sx * 1.052, 1.99, -1.23, 0.018, 0.042, 2.66, colMarigold, { groundY: 1.5 });
    }

    childNodes.push(scene.addNode({ name: "Awning_Tarp_Frame", mesh: grp.index }));
  }

  // Root assembly
  scene.addNode({
    name: "RedilasTruck_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "roomies-wave2-swarm",
    glbFile: entry.glbFile,
    builderScript: "build_V10.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V10_camioneta_redilas_tianguis.glb:", JSON.stringify(stats));
}

function colSteelColor(c) {
  return shadeColor(c, 1.15);
}

buildCamionetaRedilas();
