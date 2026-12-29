#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V19 - Camion Repartidor Agave y Cerveza Tapatio
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Orientation: facing +Z (front bumper at +Z, rear dolly rack at -Z), centered at XZ = (0, 0),
 * tires resting cleanly on Y = 0.000 m.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "V19";
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards || []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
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
  return clamp(gFade * dir * extra, 0.24, 1.06);
}

/**
 * X-axis lathe around horizontal axle line passing through (cx, cy, cz).
 * Profile entries are [radius, xOffset] ordered so exterior outward normal points away from axle.
 * Safe against degenerate pole triangles when r0 or r1 approaches 0.
 */
function addLatheX(mb, cx, cy, cz, profileRX, segs, rgba, opts = {}) {
  const nSeg = Math.max(6, segs);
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
      const py = Math.max(0.0, cy + r0 * sa);
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(
        cx + x0,
        py,
        cz + r0 * ca,
        nxBase,
        ny,
        nz,
        accum * 0.8,
        i / nSeg,
        shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra))
      );
    }

    const row1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const py = Math.max(0.0, cy + r1 * sa);
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(
        cx + x1,
        py,
        cz + r1 * ca,
        nxBase,
        ny,
        nz,
        (accum + len) * 0.8,
        i / nSeg,
        shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra))
      );
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (!flip) {
        if (deg0) mb.addTriangle(row0 + i, row1 + i, row1 + i + 1);
        else if (deg1) mb.addTriangle(row0 + i, row1 + i, row0 + i + 1);
        else mb.addQuad(row0 + i, row1 + i, row1 + i + 1, row0 + i + 1);
      } else {
        if (deg0) mb.addTriangle(row0 + i, row1 + i + 1, row1 + i);
        else if (deg1) mb.addTriangle(row0 + i, row0 + i + 1, row1 + i);
        else mb.addQuad(row0 + i, row0 + i + 1, row1 + i + 1, row1 + i);
      }
    }
    accum += len;
  }
}

/**
 * Z-axis lathe around longitudinal line passing through (cx, cy, cz).
 * Profile entries are [radius, zOffset] with zOffset increasing from back to front.
 */
function addLatheZ(mb, cx, cy, cz, profileRZ, segs, rgba, opts = {}) {
  const nSeg = Math.max(6, segs);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;

  let accum = 0.0;
  for (let s = 0; s < profileRZ.length - 1; s++) {
    const [r0, z0] = profileRZ[s];
    const [r1, z1] = profileRZ[s + 1];
    const dr = r1 - r0;
    const dz = z1 - z0;
    const len = Math.hypot(dr, dz);
    if (len < 1e-7) continue;

    const nzBase = -dr / len;
    const nrBase = dz / len;

    const row0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = cx + r0 * ca;
      const py = Math.max(0.0, cy + r0 * sa);
      const nx = nrBase * ca;
      const ny = nrBase * sa;
      mb.addVertex(
        px,
        py,
        cz + z0,
        nx,
        ny,
        nzBase,
        i / nSeg,
        accum * 0.8,
        shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra))
      );
    }

    const row1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = cx + r1 * ca;
      const py = Math.max(0.0, cy + r1 * sa);
      const nx = nrBase * ca;
      const ny = nrBase * sa;
      mb.addVertex(
        px,
        py,
        cz + z1,
        nx,
        ny,
        nzBase,
        i / nSeg,
        (accum + len) * 0.8,
        shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra))
      );
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (deg0) mb.addTriangle(row0 + i, row1 + i + 1, row1 + i);
      else if (deg1) mb.addTriangle(row0 + i, row0 + i + 1, row1 + i);
      else mb.addQuad(row0 + i, row0 + i + 1, row1 + i + 1, row1 + i);
    }
    accum += len;
  }
}

/**
 * Vertex-sharing smooth Y-lathe for high-count cargo (bottles, kegs, casks).
 * Shares vertex rings across smooth curve segments, reducing GLB size by ~50%.
 */
function addSharedLatheY(mb, cx, y0, cz, profileRY, segs, rgba, opts = {}) {
  const nSeg = Math.max(6, segs);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const extra = opts.extraAO ?? 1.0;
  const nPts = profileRY.length;
  if (nPts < 2) return;

  // Compute averaged outward normal [nr, ny] at each profile station
  const norms = [];
  for (let s = 0; s < nPts; s++) {
    let nrSum = 0;
    let nySum = 0;
    if (s > 0) {
      const dr = profileRY[s][0] - profileRY[s - 1][0];
      const dy = profileRY[s][1] - profileRY[s - 1][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    if (s < nPts - 1) {
      const dr = profileRY[s + 1][0] - profileRY[s][0];
      const dy = profileRY[s + 1][1] - profileRY[s][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    const nl = Math.hypot(nrSum, nySum) || 1;
    norms.push([nrSum / nl, nySum / nl]);
  }

  const ringStarts = [];
  let accumV = 0;
  for (let s = 0; s < nPts; s++) {
    if (s > 0) {
      accumV += Math.hypot(
        profileRY[s][0] - profileRY[s - 1][0],
        profileRY[s][1] - profileRY[s - 1][1]
      );
    }
    const [r, py] = profileRY[s];
    const [nr, ny] = norms[s];
    const wy = y0 + py;
    const f = aoShade(wy, ny, groundY, aoStr, extra);
    const col = shadeColor(rgba, f);
    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(
        cx + r * ca,
        wy,
        cz + r * sa,
        nr * ca,
        ny,
        nr * sa,
        i / nSeg,
        accumV * 1.2,
        col
      );
    }
  }

  for (let s = 0; s < nPts - 1; s++) {
    const r0 = profileRY[s][0];
    const r1 = profileRY[s + 1][0];
    const a0 = ringStarts[s];
    const b0 = ringStarts[s + 1];
    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    if (deg0 && deg1) continue;
    for (let i = 0; i < nSeg; i++) {
      if (deg0) mb.addTriangle(a0 + i, b0 + i, b0 + i + 1);
      else if (deg1) mb.addTriangle(a0 + i, b0 + i, a0 + i + 1);
      else mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }
}

function addOrientedQuad(mb, p0, p1, p2, p3, refDir, rgba, opts = {}) {
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const n = norm3(...cross3(u, v));
  if (n[0] * refDir[0] + n[1] * refDir[1] + n[2] * refDir[2] >= 0) {
    mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
  } else {
    mb.addFlatQuad(p0, p3, p2, p1, rgba, opts);
  }
}

function addLoft(mb, rings, closedRing, rgba, opts = {}) {
  const nRings = rings.length;
  if (nRings < 2) return;
  const nPts = rings[0].length;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;

  let gx = 0, gy = 0, gz = 0, cnt = 0;
  for (const r of rings) {
    for (const p of r) {
      gx += p[0];
      gy += p[1];
      gz += p[2];
      cnt++;
    }
  }
  const gc = [gx / cnt, gy / cnt, gz / cnt];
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
      addOrientedQuad(mb, p0, p1, p2, p3, ref, rgba, opts);
    }
  }

  const addCap = (ring) => {
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) {
      cx += p[0];
      cy += p[1];
      cz += p[2];
    }
    cx /= ring.length;
    cy /= ring.length;
    cz /= ring.length;
    const n = norm3(cx - gc[0], cy - gc[1], cz - gc[2]);
    const center = mb.addVertex(
      cx,
      cy,
      cz,
      n[0],
      n[1],
      n[2],
      0,
      0,
      shadeColor(rgba, aoShade(cy, n[1], groundY, aoStr, extra))
    );
    const rim = ring.map((p) =>
      mb.addVertex(
        p[0],
        p[1],
        p[2],
        n[0],
        n[1],
        n[2],
        0,
        0,
        shadeColor(rgba, aoShade(p[1], n[1], groundY, aoStr, extra))
      )
    );
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const tn = cross3(
        [ring[i][0] - cx, ring[i][1] - cy, ring[i][2] - cz],
        [ring[j][0] - cx, ring[j][1] - cy, ring[j][2] - cz]
      );
      if (tn[0] * n[0] + tn[1] * n[1] + tn[2] * n[2] >= 0) {
        mb.addTriangle(center, rim[i], rim[j]);
      } else {
        mb.addTriangle(center, rim[j], rim[i]);
      }
    }
  };
  if (opts.capStart) addCap(rings[0]);
  if (opts.capEnd) addCap(rings[nRings - 1]);
}

function addChamferBox(mb, cx, cy, cz, sx, sy, sz, b, rgba, opts = {}) {
  const bx = Math.min(b, sx * 0.32);
  const by = Math.min(b, sy * 0.32);
  const bz = Math.min(b, sz * 0.32);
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
  addLoft(
    mb,
    [
      loop(cy - hy, hx - bx * 0.55, hz - bz * 0.55),
      loop(cy - hy + by, hx, hz),
      loop(cy + hy - by, hx, hz),
      loop(cy + hy, hx - bx * 0.55, hz - bz * 0.55),
    ],
    true,
    rgba,
    { ...opts, capStart: true, capEnd: true }
  );
}

/**
 * Heavy treaded delivery truck wheel centered at (wx, rOuter, wz), resting cleanly at Y = 0.0000 m.
 */
function addHeavyTruckWheel(mbTire, mbRim, mbSteel, wx, wz, sideSign, rOuter, width, cols, opts = {}) {
  const segs = 20; // Divisible by 4 -> bottom vertex hits exact Y = 0.0000 m
  const hw = width * 0.5;
  const rRim = rOuter * 0.55;
  const rBead = rRim * 0.95;
  const rBulge = (rOuter + rRim) * 0.53;

  // Tire carcass profile (X-lathed, exact rOuter crown so bottom rests cleanly at Y = 0.0000 m)
  const tireProf = [
    [rBead, -hw * 0.84],
    [rBulge, -hw * 1.02],
    [rOuter - 0.020, -hw * 0.90],
    [rOuter, -hw * 0.64],
    [rOuter, hw * 0.64],
    [rOuter - 0.020, hw * 0.90],
    [rBulge, hw * 1.02],
    [rBead, hw * 0.84],
    [rBead, -hw * 0.84],
  ];
  addLatheX(mbTire, wx, rOuter, wz, tireProf, segs, cols.tire, {
    groundY: 0.0,
    aoStrength: 0.38,
  });

  // Circumferential tread lugs (clamped strictly above bottom contact patch)
  const lugCount = 12;
  for (let k = 0; k < lugCount; k++) {
    const a = (TAU * k) / lugCount;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    if (sa < -0.82) continue;
    const lugR = rOuter - 0.003;
    const ly = rOuter + lugR * sa;
    const lz = wz + lugR * ca;
    for (const rowSign of [-1, 1]) {
      const lx = wx + rowSign * hw * 0.42;
      mbTire.addBox(
        lx,
        ly,
        lz,
        width * 0.34,
        0.020 + 0.034 * Math.abs(ca),
        0.020 + 0.034 * Math.abs(sa),
        shadeColor(cols.tire, 0.88),
        { groundY: 0.0, aoStrength: 0.35 }
      );
    }
  }

  // Deep-dish heavy commercial steel/aluminum wheel rim
  const rawRim = opts.isDualOuter
    ? [
        [0.085, -hw * 0.70],
        [rRim * 1.00, -hw * 0.76],
        [rRim * 0.78, -hw * 0.12],
        [rRim * 0.78, hw * 0.48],
        [rRim * 1.00, hw * 0.82],
        [rRim * 0.76, hw * 0.18],
        [0.085, hw * 0.12],
      ]
    : [
        [0.085, -hw * 0.70],
        [rRim * 1.00, -hw * 0.76],
        [rRim * 0.84, -hw * 0.16],
        [rRim * 0.88, hw * 0.24],
        [rRim * 1.00, hw * 0.76],
        [0.085, hw * 0.66],
      ];
  const rimProf = sideSign < 0
    ? rawRim.slice().reverse().map(([r, x]) => [r, -x])
    : rawRim;
  addLatheX(
    opts.isDualInner ? mbSteel : mbRim,
    wx,
    rOuter,
    wz,
    rimProf,
    14,
    opts.isDualInner ? cols.chassis : cols.aluminum,
    { groundY: 0.0, aoStrength: 0.25 }
  );

  // Outer planetary/steer hub cap, 8 lug nuts & ventilation port reliefs
  if (!opts.isDualInner) {
    const xFace = wx + sideSign * (opts.isDualOuter ? hw * 0.16 : hw * 0.56);
    const hubLen = opts.isDualOuter ? 0.14 : 0.09;
    const hubProf = sideSign > 0
      ? [
          [0.105, 0.0],
          [0.105, hubLen * 0.75],
          [0.075, hubLen],
          [0.0, hubLen],
        ]
      : [
          [0.0, -hubLen],
          [0.075, -hubLen],
          [0.105, -hubLen * 0.75],
          [0.105, 0.0],
        ];
    addLatheX(mbSteel, xFace, rOuter, wz, hubProf, 10, cols.copperDark, {
      groundY: 0.0,
      aoStrength: 0.24,
    });

    for (let b = 0; b < 8; b++) {
      const a = (TAU * b) / 8;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      mbRim.addBox(
        xFace + sideSign * 0.018,
        rOuter + 0.148 * sa,
        wz + 0.148 * ca,
        0.026,
        0.022,
        0.022,
        cols.chrome,
        { groundY: 0.0, aoStrength: 0.18 }
      );
      mbSteel.addBox(
        xFace - sideSign * 0.012,
        rOuter + 0.205 * Math.sin(a + Math.PI / 8),
        wz + 0.205 * Math.cos(a + Math.PI / 8),
        0.024,
        0.036,
        0.036,
        cols.tire,
        { groundY: 0.0, aoStrength: 0.40 }
      );
    }
  }
}

/**
 * Adds a 50L stainless steel Guadalajara craft-beer keg using shared-vertex lathe.
 */
function addStainlessKeg(mbSteel, mbBrass, cx, y0, cz, cols) {
  const kegProf = [
    [0.0, 0.00],
    [0.188, 0.00],
    [0.192, 0.04],
    [0.186, 0.15],
    [0.200, 0.185],
    [0.188, 0.22],
    [0.188, 0.31],
    [0.200, 0.345],
    [0.186, 0.38],
    [0.192, 0.49],
    [0.192, 0.53],
    [0.174, 0.50],
    [0.042, 0.495],
    [0.035, 0.522],
    [0.0, 0.522],
  ];
  addSharedLatheY(mbSteel, cx, y0, cz, kegProf, 8, cols.stainless, {
    groundY: 0.0,
    aoStrength: 0.22,
  });
  mbBrass.addCylinder(cx, y0 + 0.248, cz, 0.191, 0.191, 0.034, 8, cols.agaveGreen, {
    capTop: false,
    capBottom: false,
    groundY: 0.0,
    aoStrength: 0.18,
  });
}

/**
 * Adds a charred white-oak agave reposado barrel (barrica) with 4 hoop bands.
 */
function addAgaveOakBarrel(mbWood, mbIron, cx, y0, cz, cols) {
  const caskProf = [
    [0.0, 0.0],
    [0.178, 0.0],
    [0.202, 0.12],
    [0.216, 0.28],
    [0.202, 0.44],
    [0.178, 0.56],
    [0.0, 0.56],
  ];
  addSharedLatheY(mbWood, cx, y0, cz, caskProf, 10, cols.oakWood, {
    groundY: 0.0,
    aoStrength: 0.26,
  });
  const hoops = [
    [0.04, 0.186],
    [0.15, 0.206],
    [0.39, 0.206],
    [0.50, 0.186],
  ];
  for (const [hy, hr] of hoops) {
    mbIron.addCylinder(cx, y0 + hy, cz, hr, hr, 0.022, 10, cols.brass, {
      capTop: false,
      capBottom: false,
      groundY: 0.0,
      aoStrength: 0.22,
    });
  }
}

/**
 * Adds a slatted craft-beer / agave-soda crate with optional lathed glass bottles inside.
 */
function addBeverageCrate(mbCrate, mbGlass, mbBrass, cx, y0, cz, crateCol, cols, withBottles = true) {
  const wX = 0.36;
  const hY = 0.25;
  const dZ = 0.44;
  const wall = 0.022;

  mbCrate.addBox(cx, y0 + 0.014, cz, wX, 0.028, dZ, shadeColor(crateCol, 0.86), {
    groundY: 0.0,
    aoStrength: 0.30,
  });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mbCrate.addBox(
        cx + sx * (wX * 0.5 - 0.018),
        y0 + hY * 0.5,
        cz + sz * (dZ * 0.5 - 0.018),
        0.036,
        hY,
        0.036,
        crateCol,
        { groundY: 0.0, aoStrength: 0.26 }
      );
    }
  }
  for (const bandY of [y0 + 0.08, y0 + 0.20]) {
    for (const sx of [-1, 1]) {
      mbCrate.addBox(
        cx + sx * (wX * 0.5 - wall * 0.5),
        bandY,
        cz,
        wall,
        0.058,
        dZ - 0.04,
        crateCol,
        { groundY: 0.0, aoStrength: 0.26 }
      );
    }
  }
  for (const sz of [-1, 1]) {
    mbCrate.addBox(
      cx,
      y0 + 0.14,
      cz + sz * (dZ * 0.5 - wall * 0.5),
      wX - 0.04,
      0.16,
      wall,
      shadeColor(crateCol, 0.94),
      { groundY: 0.0, aoStrength: 0.26 }
    );
  }

  if (withBottles) {
    // 6 sculpted amber-glass craft beer bottles (2 x 3 grid) inside top open crates
    const bottleProf = [
      [0.031, 0.00],
      [0.032, 0.14],
      [0.013, 0.20],
      [0.013, 0.26],
      [0.0, 0.264],
    ];
    for (const bx of [-0.09, 0.09]) {
      for (const bz of [-0.13, 0.0, 0.13]) {
        addSharedLatheY(mbGlass, cx + bx, y0 + 0.026, cz + bz, bottleProf, 6, cols.amberBottle, {
          groundY: 0.0,
          aoStrength: 0.18,
        });
        mbBrass.addCylinder(cx + bx, y0 + 0.282, cz + bz, 0.015, 0.014, 0.012, 6, cols.goldMalt, {
          capBottom: false,
          groundY: 0.0,
          aoStrength: 0.12,
        });
      }
    }
  }
}

/**
 * Builds one tubular Guadalajara beverage hand-truck dolly (diablito repartidor)
 * mounted vertically on the rear carrier rack.
 */
function addBeverageDolly(mbFrame, mbTire, mbSteel, cx, baseY, rackZ, frameCol, cols) {
  const halfW = 0.19;
  const hTop = baseY + 1.24;

  // Left and right main vertical frame tubes + swept top P-handle loop
  for (const sx of [-1, 1]) {
    const px = cx + sx * halfW;
    mbFrame.addTube(
      [
        [px, baseY + 0.04, rackZ - 0.06],
        [px, baseY + 0.96, rackZ - 0.06],
        [px, hTop, rackZ - 0.08],
        [px, hTop + 0.05, rackZ - 0.18],
        [px, hTop - 0.14, rackZ - 0.21],
        [px, hTop - 0.22, rackZ - 0.08],
      ],
      0.017,
      6,
      frameCol,
      { groundY: 0.0, aoStrength: 0.22 }
    );
  }
  // Top horizontal handle bar
  mbFrame.addTube(
    [
      [cx - halfW, hTop, rackZ - 0.08],
      [cx + halfW, hTop, rackZ - 0.08],
    ],
    0.018,
    6,
    frameCol,
    { groundY: 0.0, aoStrength: 0.20 }
  );

  // 4 concave keg-cradle crossbars
  for (const cy of [0.24, 0.48, 0.72, 0.96]) {
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const lx = -halfW + t * (halfW * 2);
      const bowZ = 0.045 * Math.sin(Math.PI * t);
      pts.push([cx + lx, baseY + cy, rackZ - 0.06 + bowZ]);
    }
    mbFrame.addTube(pts, 0.014, 5, frameCol, { groundY: 0.0, aoStrength: 0.24 });
  }

  // Central vertical spine strap & forged steel toe-plate blade
  mbSteel.addBox(cx, baseY + 0.56, rackZ - 0.02, 0.045, 0.96, 0.012, cols.aluminum, {
    groundY: 0.0,
    aoStrength: 0.24,
  });
  mbSteel.addBox(cx, baseY + 0.025, rackZ + 0.04, 0.42, 0.016, 0.22, cols.chassis, {
    groundY: 0.0,
    aoStrength: 0.28,
  });

  // Dolly axle + twin solid rubber wheels (X-lathed)
  const wheelY = baseY + 0.14;
  const wheelZ = rackZ - 0.16;
  mbSteel.addBox(cx, wheelY, wheelZ, 0.50, 0.024, 0.024, cols.aluminum, {
    groundY: 0.0,
  });
  for (const sx of [-1, 1]) {
    const wx = cx + sx * 0.24;
    addLatheX(
      mbTire,
      wx,
      wheelY,
      wheelZ,
      [
        [0.035, -0.026],
        [0.122, -0.026],
        [0.128, 0.0],
        [0.122, 0.026],
        [0.035, 0.026],
        [0.035, -0.026],
      ],
      16,
      cols.tire,
      { groundY: 0.0, aoStrength: 0.28 }
    );
    addLatheX(
      mbFrame,
      wx,
      wheelY,
      wheelZ,
      [
        [0.0, -0.028],
        [0.068, -0.028],
        [0.068, 0.028],
        [0.0, 0.028],
      ],
      12,
      cols.goldMalt,
      { groundY: 0.0, aoStrength: 0.20 }
    );
  }
}

function buildV19() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V19_Camion_Repartidor_Agave_Cerveza");

  // PBR Material Library (100% Zero-Blue warm/authentic Guadalajara finishes)
  const matPaint = scene.addMaterial("Carroceria_Agave_Cobre", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.34,
  });
  const matChassis = scene.addMaterial("Acero_Chasis_Negro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.58,
    roughnessFactor: 0.54,
  });
  const matTire = scene.addMaterial("Caucho_Llanta_Pesada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.90,
  });
  const matAluminum = scene.addMaterial("Aluminio_Cortinas_Estribo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.32,
  });
  const matStainless = scene.addMaterial("Acero_Inoxidable_Barril", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.22,
  });
  const matChrome = scene.addMaterial("Cromo_Espejos_Escape", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.94,
    roughnessFactor: 0.16,
  });
  const matBrass = scene.addMaterial("Bronce_Cerveza_Dorada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.28,
  });
  const matOakCrate = scene.addMaterial("Madera_Roble_Cajas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.80,
  });
  const matSmokedGlass = scene.addMaterial("Cristal_Bronce_Ahumado", {
    baseColorFactor: [1, 1, 1, 0.82],
    metallicFactor: 0.18,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
  });
  const matBottleGlass = scene.addMaterial("Vidrio_Ambar_Cerveza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.18,
  });
  const matAmberGlow = scene.addMaterial("Faros_Ambar_Calido", {
    baseColorFactor: [1, 0.88, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.60, 0.18],
  });
  const matBrakeGlow = scene.addMaterial("Calaveras_Rojo_Calido", {
    baseColorFactor: [0.92, 0.22, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.24,
    emissiveFactor: [0.85, 0.14, 0.08],
  });

  // Linear Zero-Blue palette derived from WORK_QUEUE.json paletteHexes
  const cols = {
    copper: hexToLinear("#D96B27"),
    copperDark: hexToLinear("#A94C16"),
    goldMalt: hexToLinear("#E6B44C"),
    cream: hexToLinear("#F2EAD8"),
    tire: hexToLinear("#242220"),
    chassis: hexToLinear("#2E2C2A"),
    agaveGreen: hexToLinear("#2D6A4F"),
    agaveDeep: hexToLinear("#1E4B37"),
    oakWood: hexToLinear("#7A5234"),
    pineCrate: hexToLinear("#B68552"),
    aluminum: hexToLinear("#C9C5BC"),
    shutterSlat: hexToLinear("#D8D3C8"),
    stainless: hexToLinear("#D4CFC7"),
    chrome: hexToLinear("#EAE5DC"),
    brass: hexToLinear("#D8914E"),
    smokedGlass: hexToLinear("#3B3128", 0.82),
    amberBottle: hexToLinear("#6B3614"),
    interior: hexToLinear("#4A3A2C"),
    amberLamp: hexToLinear("#FFB74D"),
    headlamp: hexToLinear("#FFE4B5"),
    tailRed: hexToLinear("#C83222"),
  };

  const rWheel = 0.50;
  const zFrontAxle = 2.68;
  const zRearAxle = -1.92;

  const childNodes = [];

  // =========================================================================
  // PART 1: Truck_Chassis_And_Dual_Wheels
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Truck_Chassis_And_Dual_Wheels");
    const mbSteel = grp.addPrimitive(matChassis, "chassis_frame_and_axles");
    const mbTire = grp.addPrimitive(matTire, "heavy_treaded_tires");
    const mbRim = grp.addPrimitive(matAluminum, "commercial_wheel_rims");
    const mbChrome = grp.addPrimitive(matChrome, "chassis_tanks_and_lugs");

    // Twin heavy C-channel longitudinal ladder frame rails
    for (const sx of [-1, 1]) {
      const rx = sx * 0.42;
      mbSteel.addBox(rx, 0.62, 0.06, 0.08, 0.20, 7.96, cols.chassis, {
        groundY: 0.0,
        aoStrength: 0.36,
      });
      // Top and bottom C-flanges
      mbSteel.addBox(rx + sx * 0.03, 0.71, 0.06, 0.12, 0.025, 7.96, shadeColor(cols.chassis, 1.08), {
        groundY: 0.0,
      });
      mbSteel.addBox(rx + sx * 0.03, 0.53, 0.06, 0.12, 0.025, 7.96, shadeColor(cols.chassis, 0.88), {
        groundY: 0.0,
      });
    }

    // 9 structural crossmembers along the frame
    for (let k = 0; k < 9; k++) {
      const cz = -3.65 + k * 0.94;
      mbSteel.addBox(0, 0.62, cz, 0.78, 0.14, 0.10, shadeColor(cols.chassis, 0.94), {
        groundY: 0.0,
        aoStrength: 0.38,
      });
    }

    // Dropped front I-beam steer axle, leaf spring packs, shock absorbers & tie-rod
    mbSteel.addBox(0, rWheel - 0.04, zFrontAxle, 1.84, 0.09, 0.10, cols.chassis, { groundY: 0.0 });
    mbSteel.addBox(0, rWheel - 0.05, zFrontAxle - 0.18, 1.78, 0.035, 0.035, shadeColor(cols.chassis, 1.12), {
      groundY: 0.0,
    });
    for (const sx of [-1, 1]) {
      const lx = sx * 0.46;
      for (let leaf = 0; leaf < 4; leaf++) {
        mbSteel.addBox(
          lx,
          0.52 + leaf * 0.022,
          zFrontAxle,
          0.085,
          0.018,
          1.12 - leaf * 0.16,
          shadeColor(cols.chassis, 0.92 + leaf * 0.04),
          { groundY: 0.0 }
        );
      }
      // Steering knuckle + shock absorber
      mbSteel.addBox(sx * 0.88, rWheel, zFrontAxle, 0.16, 0.22, 0.18, cols.chassis, { groundY: 0.0 });
      mbSteel.addCylinder(sx * 0.54, 0.48, zFrontAxle + 0.12, 0.032, 0.028, 0.30, 8, cols.copperDark, {
        groundY: 0.0,
      });
    }

    // Heavy rear banjo hypoid differential housing, axle tubes, helper leaf springs & driveshaft
    mbSteel.addSphere(0, rWheel, zRearAxle, 0.22, 0.23, 0.24, 10, 14, cols.chassis, {
      groundY: 0.0,
      aoStrength: 0.40,
    });
    addLatheX(
      mbSteel,
      0,
      rWheel,
      zRearAxle,
      [
        [0.095, -0.92],
        [0.095, 0.92],
      ],
      12,
      cols.chassis,
      { groundY: 0.0, aoStrength: 0.38 }
    );
    for (const sx of [-1, 1]) {
      const lx = sx * 0.50;
      for (let leaf = 0; leaf < 5; leaf++) {
        mbSteel.addBox(
          lx,
          0.53 + leaf * 0.022,
          zRearAxle,
          0.095,
          0.019,
          1.28 - leaf * 0.16,
          shadeColor(cols.chassis, 0.90 + leaf * 0.04),
          { groundY: 0.0 }
        );
      }
    }

    // Two-piece tubular driveshaft with center carrier bearing
    mbSteel.addTube(
      [
        [0, 0.64, 1.85],
        [0, 0.58, 0.10],
        [0, rWheel + 0.02, zRearAxle + 0.22],
      ],
      0.045,
      10,
      shadeColor(cols.chassis, 1.15),
      { groundY: 0.0, aoStrength: 0.36 }
    );

    // Cylindrical brushed-aluminum diesel tank (+X side) with straps & brass cap
    addLatheZ(
      mbChrome,
      0.78,
      0.56,
      0.86,
      [
        [0.0, -0.52],
        [0.20, -0.48],
        [0.22, -0.42],
        [0.22, 0.42],
        [0.20, 0.48],
        [0.0, 0.52],
      ],
      16,
      cols.aluminum,
      { groundY: 0.0, aoStrength: 0.28 }
    );
    for (const sz of [0.56, 1.16]) {
      addLatheZ(
        mbSteel,
        0.78,
        0.56,
        sz,
        [
          [0.228, -0.025],
          [0.228, 0.025],
        ],
        16,
        cols.chassis,
        { groundY: 0.0 }
      );
    }
    mbChrome.addCylinder(0.84, 0.76, 1.12, 0.042, 0.042, 0.05, 10, cols.goldMalt, { groundY: 0.0 });

    // Twin air-brake reservoirs & battery box (-X side)
    for (const ay of [0.46, 0.68]) {
      addLatheZ(
        mbSteel,
        -0.74,
        ay,
        0.98,
        [
          [0.0, -0.32],
          [0.10, -0.28],
          [0.10, 0.28],
          [0.0, 0.32],
        ],
        12,
        cols.copperDark,
        { groundY: 0.0, aoStrength: 0.32 }
      );
    }
    addChamferBox(mbSteel, -0.78, 0.58, 1.54, 0.36, 0.26, 0.44, 0.02, cols.chassis, { groundY: 0.0 });

    // Underslung spare wheel carrier & spare tire mounted cleanly under rear-center frame (Y >= 0.28 m)
    mbTire.addCylinder(0.0, 0.30, -0.58, 0.46, 0.46, 0.24, 24, cols.tire, {
      rings: 2,
      groundY: 0.0,
      aoStrength: 0.42,
    });
    mbRim.addCylinder(0.0, 0.295, -0.58, 0.25, 0.25, 0.25, 16, cols.aluminum, {
      groundY: 0.0,
      aoStrength: 0.36,
    });
    mbSteel.addBox(0.0, 0.285, -0.58, 1.04, 0.03, 0.14, cols.chassis, { groundY: 0.0 });

    // 6 Grounded Heavy Treaded Road Wheels (2 front steer + 4 dual tandem rear)
    for (const sx of [-1, 1]) {
      addHeavyTruckWheel(mbTire, mbChrome, mbSteel, sx * 1.03, zFrontAxle, sx, rWheel, 0.29, cols, {
        isDualOuter: false,
      });
      addHeavyTruckWheel(mbTire, mbRim, mbSteel, sx * 0.75, zRearAxle, sx, rWheel, 0.27, cols, {
        isDualInner: true,
      });
      addHeavyTruckWheel(mbTire, mbChrome, mbSteel, sx * 1.07, zRearAxle, sx, rWheel, 0.27, cols, {
        isDualOuter: true,
      });
    }

    childNodes.push(scene.addNode({ name: "Truck_Chassis_And_Dual_Wheels", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: CabOver_Tilt_Cab_And_Grille
  // =========================================================================
  {
    const grp = scene.createMeshGroup("CabOver_Tilt_Cab_And_Grille");
    const mbCab = grp.addPrimitive(matPaint, "coe_tilt_cab_shell");
    const mbTrim = grp.addPrimitive(matChassis, "cab_bumper_grille_steps");
    const mbChrome = grp.addPrimitive(matChrome, "grille_bars_and_emblem");
    const mbBrass = grp.addPrimitive(matBrass, "agave_crest_trim");
    const mbGlass = grp.addPrimitive(matSmokedGlass, "cab_windshield_and_windows");

    // Sculpted compound-curved Cab-Over-Engine shell lofted across 6 vertical stations
    const cabLoop = (y, wHalf, zBack, zFront, cornerR, frontBow) => {
      const pts = [];
      const cSegs = 4;
      // Front-left to front-right rounded bow
      for (let i = 0; i <= cSegs; i++) {
        const a = (Math.PI * 0.5 * i) / cSegs;
        pts.push([
          -wHalf + cornerR * (1 - Math.cos(a)),
          y,
          zFront - cornerR * (1 - Math.sin(a)) + frontBow * Math.sin(a),
        ]);
      }
      for (let i = 0; i <= cSegs; i++) {
        const a = (Math.PI * 0.5 * i) / cSegs;
        pts.push([
          wHalf - cornerR * (1 - Math.sin(a)),
          y,
          zFront - cornerR * (1 - Math.cos(a)) + frontBow * Math.cos(a),
        ]);
      }
      // Rear-right to rear-left corners
      for (let i = 0; i <= 2; i++) {
        const a = (Math.PI * 0.5 * i) / 2;
        const rB = cornerR * 0.55;
        pts.push([wHalf - rB * (1 - Math.cos(a)), y, zBack + rB * (1 - Math.sin(a))]);
      }
      for (let i = 0; i <= 2; i++) {
        const a = (Math.PI * 0.5 * i) / 2;
        const rB = cornerR * 0.55;
        pts.push([-wHalf + rB * (1 - Math.sin(a)), y, zBack + rB * (1 - Math.cos(a))]);
      }
      return pts;
    };

    // Lower burnt-copper cab body (Y = 0.72 -> 1.62 m)
    addLoft(
      mbCab,
      [
        cabLoop(0.72, 1.14, 1.84, 4.10, 0.16, 0.04),
        cabLoop(0.84, 1.18, 1.82, 4.15, 0.18, 0.06),
        cabLoop(1.36, 1.19, 1.82, 4.16, 0.18, 0.07),
        cabLoop(1.62, 1.18, 1.82, 4.13, 0.18, 0.06),
      ],
      true,
      cols.copper,
      { groundY: 0.0, aoStrength: 0.28, capStart: true, capEnd: false }
    );

    // Golden-malt & jade-agave beltline livery bands (Y = 1.62 -> 1.74 m)
    addLoft(
      mbCab,
      [
        cabLoop(1.62, 1.182, 1.82, 4.13, 0.18, 0.06),
        cabLoop(1.68, 1.180, 1.82, 4.11, 0.18, 0.06),
      ],
      true,
      cols.goldMalt,
      { groundY: 0.0, aoStrength: 0.22 }
    );
    addLoft(
      mbCab,
      [
        cabLoop(1.68, 1.180, 1.82, 4.11, 0.18, 0.06),
        cabLoop(1.74, 1.176, 1.82, 4.09, 0.18, 0.05),
      ],
      true,
      cols.agaveGreen,
      { groundY: 0.0, aoStrength: 0.22 }
    );

    // Upper cream greenhouse pillars & rounded cab roof crown (Y = 1.74 -> 2.78 m)
    addLoft(
      mbCab,
      [
        cabLoop(1.74, 1.174, 1.82, 4.09, 0.18, 0.05),
        cabLoop(2.44, 1.12, 1.84, 3.92, 0.20, 0.04),
        cabLoop(2.64, 1.08, 1.86, 3.82, 0.22, 0.03),
        cabLoop(2.76, 0.96, 1.94, 3.68, 0.24, 0.02),
      ],
      true,
      cols.cream,
      { groundY: 0.0, aoStrength: 0.18, capStart: false, capEnd: true }
    );

    // Sculpted aerodynamic roof wind fairing (Y = 2.73 -> 3.22 m)
    addLoft(
      mbCab,
      [
        [
          [-1.02, 2.73, 3.46],
          [1.02, 2.73, 3.46],
          [1.08, 2.73, 1.94],
          [-1.08, 2.73, 1.94],
        ],
        [
          [-0.96, 2.94, 3.04],
          [0.96, 2.94, 3.04],
          [1.06, 2.98, 1.90],
          [-1.06, 2.98, 1.90],
        ],
        [
          [-0.86, 3.16, 2.46],
          [0.86, 3.16, 2.46],
          [1.02, 3.22, 1.88],
          [-1.02, 3.22, 1.88],
        ],
      ],
      true,
      cols.copper,
      { groundY: 0.0, aoStrength: 0.14, capStart: false, capEnd: true }
    );
    // Agave-green fairing center accent crest
    mbCab.addBox(0, 3.00, 2.78, 0.76, 0.06, 0.62, cols.goldMalt, { groundY: 0.0 });

    // Panoramic curved smoked-bronze front windshield with dark rubber gasket & wipers
    const wsRows = 2;
    const wsCols = 10;
    const wsRings = [];
    for (let r = 0; r <= wsRows; r++) {
      const ty = r / wsRows;
      const wy = 1.77 + ty * 0.68;
      const wzBase = 4.10 - ty * 0.17;
      const wHalf = 1.04 - ty * 0.05;
      const row = [];
      for (let c = 0; c <= wsCols; c++) {
        const u = -1 + (2 * c) / wsCols;
        const bow = 0.065 * (1 - u * u);
        row.push([u * wHalf, wy, wzBase + bow]);
      }
      wsRings.push(row);
    }
    addLoft(mbGlass, wsRings, false, cols.smokedGlass, {
      groundY: 0.0,
      aoStrength: 0.10,
      outwardFn: () => [0, 0.24, 1],
    });

    // Dual pantograph windshield wipers
    for (const wx of [-0.46, 0.34]) {
      mbTrim.addTube(
        [
          [wx, 1.76, 4.16],
          [wx + 0.18, 2.16, 4.08],
        ],
        0.012,
        5,
        cols.chassis,
        { groundY: 0.0 }
      );
      mbTrim.addBox(wx + 0.18, 2.12, 4.09, 0.022, 0.56, 0.016, cols.tire, { groundY: 0.0 });
    }

    // Side cab door windows, door seam reliefs, recessed pull handles, wheel-arch flares & stirrup steps
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.155, 2.10, 3.16, 0.04, 0.62, 1.16, cols.smokedGlass, { groundY: 0.0 });
      mbTrim.addBox(sx * 1.175, 2.10, 3.52, 0.03, 0.64, 0.035, cols.chassis, { groundY: 0.0 });
      // Recessed door handle & key escutcheon
      mbTrim.addBox(sx * 1.192, 1.38, 2.42, 0.025, 0.08, 0.18, cols.chassis, { groundY: 0.0 });
      mbChrome.addBox(sx * 1.204, 1.38, 2.42, 0.018, 0.032, 0.14, cols.chrome, { groundY: 0.0 });
      // Cab entry vertical grab handle
      mbChrome.addTube(
        [
          [sx * 1.19, 1.18, 2.18],
          [sx * 1.23, 1.22, 2.18],
          [sx * 1.23, 1.84, 2.18],
          [sx * 1.19, 1.88, 2.18],
        ],
        0.015,
        6,
        cols.chrome,
        { groundY: 0.0 }
      );

      // Sculpted semicircular front fender flare arch around front steer wheel
      const archPts = [];
      for (let i = 0; i <= 12; i++) {
        const a = (Math.PI * i) / 12;
        archPts.push([
          sx * 1.18,
          rWheel + 0.05 + 0.60 * Math.sin(a),
          zFrontAxle + 0.62 * Math.cos(a),
        ]);
      }
      mbTrim.addTube(archPts, 0.048, 6, cols.chassis, { groundY: 0.0, aoStrength: 0.34 });

      // Twin perforated aluminum entry steps below cab door (ahead of front wheel)
      for (const stepY of [0.46, 0.66]) {
        mbChrome.addBox(sx * 1.14, stepY, 3.58, 0.18, 0.035, 0.44, cols.aluminum, { groundY: 0.0 });
      }
    }

    // Cab interior silhouette visible through smoked glass (dashboard, seats, steering wheel)
    mbTrim.addBox(0, 1.56, 3.84, 2.04, 0.34, 0.42, cols.interior, { groundY: 0.0 });
    for (const seatX of [-0.58, 0.58]) {
      mbTrim.addBox(seatX, 1.38, 2.94, 0.52, 0.14, 0.50, cols.copperDark, { groundY: 0.0 });
      mbTrim.addBox(seatX, 1.78, 2.74, 0.48, 0.68, 0.14, cols.copperDark, { groundY: 0.0 });
    }
    // Steering column & lathed steering wheel ring on driver side (-X in LHD facing +Z -> Wait: facing +Z, driver left is +X!)
    mbTrim.addTube(
      [
        [0.58, 1.44, 3.74],
        [0.58, 1.74, 3.46],
      ],
      0.028,
      6,
      cols.chassis,
      { groundY: 0.0 }
    );
    const swPts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (TAU * i) / 14;
      swPts.push([
        0.58 + 0.21 * Math.cos(a),
        1.75 + 0.15 * Math.sin(a),
        3.45 + 0.14 * Math.sin(a),
      ]);
    }
    mbTrim.addTube(swPts, 0.018, 5, cols.tire, { groundY: 0.0 });

    // Recessed front radiator grille + 7 chrome horizontal bars + sculpted Agave Rosette Emblem
    mbTrim.addBox(0, 1.18, 4.18, 1.54, 0.56, 0.06, cols.tire, { groundY: 0.0 });
    mbChrome.addRing(0, 1.18, 4.21, 0.0, 0.01, 0.01, 4, cols.chrome, { groundY: 0.0 }); // anchor
    // Outer chrome grille frame
    mbChrome.addBox(0, 1.46, 4.21, 1.58, 0.036, 0.04, cols.chrome, { groundY: 0.0 });
    mbChrome.addBox(0, 0.90, 4.21, 1.58, 0.036, 0.04, cols.chrome, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbChrome.addBox(sx * 0.78, 1.18, 4.21, 0.038, 0.58, 0.04, cols.chrome, { groundY: 0.0 });
    }
    for (let g = 0; g < 6; g++) {
      const gy = 0.97 + g * 0.084;
      mbChrome.addBox(0, gy, 4.215, 1.48, 0.026, 0.035, cols.chrome, { groundY: 0.0 });
    }
    // Central Brass & Jade Agave Tapatio Medallion on grille
    addLatheZ(
      mbBrass,
      0,
      1.20,
      4.23,
      [
        [0.0, -0.02],
        [0.14, -0.02],
        [0.14, 0.015],
        [0.10, 0.03],
        [0.0, 0.035],
      ],
      16,
      cols.goldMalt,
      { groundY: 0.0 }
    );
    for (let p = 0; p < 7; p++) {
      const pa = -0.9 + (1.8 * p) / 6;
      mbCab.addBox(
        Math.sin(pa) * 0.06,
        1.20 + Math.cos(pa) * 0.06,
        4.26,
        0.022,
        0.08,
        0.018,
        cols.agaveGreen,
        { groundY: 0.0 }
      );
    }

    // Wrap-around heavy steel front bumper (Z = +3.96..+4.29 m)
    const bmpRings = [
      [
        [-1.21, 0.42, 3.88],
        [-1.16, 0.42, 4.20],
        [-0.86, 0.42, 4.28],
        [0.86, 0.42, 4.28],
        [1.16, 0.42, 4.20],
        [1.21, 0.42, 3.88],
        [1.08, 0.42, 3.88],
        [1.04, 0.42, 4.10],
        [-1.04, 0.42, 4.10],
        [-1.08, 0.42, 3.88],
      ],
      [
        [-1.22, 0.68, 3.88],
        [-1.17, 0.68, 4.21],
        [-0.86, 0.68, 4.29],
        [0.86, 0.68, 4.29],
        [1.17, 0.68, 4.21],
        [1.22, 0.68, 3.88],
        [1.08, 0.68, 3.88],
        [1.04, 0.68, 4.10],
        [-1.04, 0.68, 4.10],
        [-1.08, 0.68, 3.88],
      ],
    ];
    addLoft(mbTrim, bmpRings, true, cols.chassis, {
      groundY: 0.0,
      aoStrength: 0.34,
      capStart: true,
      capEnd: true,
    });
    // Chrome bumper rub strip, tow hooks & front Jalisco license plate
    mbChrome.addBox(0, 0.56, 4.29, 1.70, 0.045, 0.02, cols.chrome, { groundY: 0.0 });
    mbCab.addBox(0, 0.48, 4.29, 0.32, 0.14, 0.02, cols.cream, { groundY: 0.0 });
    mbCab.addBox(0, 0.52, 4.295, 0.28, 0.035, 0.01, cols.agaveGreen, { groundY: 0.0 });
    for (const sx of [-0.56, 0.56]) {
      mbTrim.addBox(sx, 0.50, 4.265, 0.07, 0.08, 0.07, cols.copperDark, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "CabOver_Tilt_Cab_And_Grille", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: Eight_Bay_Beverage_Body
  // =========================================================================
  const bayCentersZ = [0.99, -0.37, -1.73, -3.09]; // 4 bays per side = 8 beverage bays!
  const baySpanZ = 1.28;
  {
    const grp = scene.createMeshGroup("Eight_Bay_Beverage_Body");
    const mbPaint = grp.addPrimitive(matPaint, "beverage_body_livery_shell");
    const mbAlum = grp.addPrimitive(matAluminum, "extruded_aluminum_frame_and_dividers");
    const mbDark = grp.addPrimitive(matChassis, "interior_a_frame_bays_and_fenders");
    const mbBrass = grp.addPrimitive(matBrass, "brewery_medallion_reliefs");

    const zFront = 1.68;
    const zBack = -3.84;
    const bodyLen = zFront - zBack; // 5.52 m
    const zMid = (zFront + zBack) * 0.5;

    // Front headboard & full rear tail bulkhead
    addChamferBox(mbPaint, 0, 1.88, zFront - 0.05, 2.42, 2.46, 0.10, 0.04, cols.copper, {
      groundY: 0.0,
      aoStrength: 0.24,
    });
    addChamferBox(mbPaint, 0, 1.88, zBack + 0.06, 2.42, 2.46, 0.12, 0.05, cols.copper, {
      groundY: 0.0,
      aoStrength: 0.24,
    });

    // Rear tail panel cream & agave-green livery stripes + sculpted circular Agave & Cerveza crest
    mbPaint.addBox(0, 2.02, zBack - 0.005, 2.18, 1.18, 0.02, cols.cream, { groundY: 0.0 });
    mbPaint.addBox(0, 1.38, zBack - 0.008, 2.22, 0.16, 0.022, cols.agaveGreen, { groundY: 0.0 });
    mbPaint.addBox(0, 2.66, zBack - 0.008, 2.22, 0.14, 0.022, cols.goldMalt, { groundY: 0.0 });

    // Sculpted rear Agave Rosette Brewery Crest
    addLatheZ(
      mbBrass,
      0,
      2.02,
      zBack - 0.025,
      [
        [0.0, -0.025],
        [0.34, -0.020],
        [0.38, 0.0],
        [0.0, 0.0],
      ],
      20,
      cols.goldMalt,
      { groundY: 0.0 }
    );
    for (let p = 0; p < 9; p++) {
      const a = -1.15 + (2.30 * p) / 8;
      mbPaint.addBox(
        Math.sin(a) * 0.16,
        1.98 + Math.cos(a) * 0.16,
        zBack - 0.048,
        0.045,
        0.22,
        0.025,
        cols.agaveGreen,
        { groundY: 0.0 }
      );
    }

    // Central longitudinal A-frame structural spine running down the truck centerline
    mbDark.addBox(0, 1.82, zMid, 0.14, 2.22, bodyLen - 0.16, shadeColor(cols.chassis, 1.15), {
      groundY: 0.0,
      aoStrength: 0.34,
    });

    // Extruded aluminum roof crown deck & rounded longitudinal upper header rails
    addChamferBox(mbPaint, 0, 3.06, zMid, 2.44, 0.18, bodyLen + 0.02, 0.06, cols.cream, {
      groundY: 0.0,
      aoStrength: 0.14,
    });
    for (const sx of [-1, 1]) {
      mbAlum.addBox(sx * 1.19, 2.98, zMid, 0.10, 0.12, bodyLen, cols.aluminum, { groundY: 0.0 });
      // Upper copper fascia banner above the 4 side bays with raised gold lettering bars
      mbPaint.addBox(sx * 1.215, 3.04, zMid, 0.04, 0.13, bodyLen - 0.10, cols.agaveGreen, {
        groundY: 0.0,
      });
      for (let b = 0; b < 4; b++) {
        mbBrass.addBox(
          sx * 1.238,
          3.04,
          bayCentersZ[b],
          0.016,
          0.055,
          0.86,
          cols.goldMalt,
          { groundY: 0.0 }
        );
      }
    }

    // 5 vertical structural bay divider pillars & internal transverse bulkheads (forming 4 bays per side = 8 bays)
    const pillarZs = [1.65, 0.31, -1.05, -2.41, -3.77];
    for (let p = 0; p < pillarZs.length; p++) {
      const pz = pillarZs[p];
      // Transverse aluminum bay divider bulkhead
      mbAlum.addBox(0, 1.82, pz, 2.34, 2.24, 0.055, shadeColor(cols.aluminum, 0.90), {
        groundY: 0.0,
        aoStrength: 0.30,
      });
      for (const sx of [-1, 1]) {
        const lowY = Math.abs(pz - zRearAxle) < 0.85 ? 1.10 : 0.62;
        const pH = 2.96 - lowY;
        mbAlum.addBox(sx * 1.18, lowY + pH * 0.5, pz, 0.10, pH, 0.085, cols.aluminum, {
          groundY: 0.0,
          aoStrength: 0.24,
        });
      }
    }

    // Sloped A-frame lower & mid shelves inside all 8 beverage bays (tilted inward toward X = 0!)
    for (let b = 0; b < 4; b++) {
      const bz = bayCentersZ[b];
      const isWheelBay = b === 2; // Bay 3 sits over the rear dual-wheel housing
      const floorOuterY = isWheelBay ? 1.14 : 0.66;
      const floorInnerY = isWheelBay ? 1.07 : 0.59;

      for (const sx of [-1, 1]) {
        const xIn = sx * 0.08;
        const xOut = sx * 1.14;
        const z0 = bz - baySpanZ * 0.49;
        const z1 = bz + baySpanZ * 0.49;

        // Sloped lower bay floor tray + intermediate shelf tray
        const shelfLevels = isWheelBay
          ? [
              [floorInnerY, floorOuterY],
              [1.92, 1.98],
            ]
          : [
              [floorInnerY, floorOuterY],
              [1.76, 1.83],
            ];

        for (const [yIn, yOut] of shelfLevels) {
          const pIn0 = [xIn, yIn, z0];
          const pIn1 = [xIn, yIn, z1];
          const pOut1 = [xOut, yOut, z1];
          const pOut0 = [xOut, yOut, z0];
          addOrientedQuad(mbAlum, pIn0, pIn1, pOut1, pOut0, [0, 1, 0], shadeColor(cols.aluminum, 0.88), {
            groundY: 0.0,
            aoStrength: 0.34,
          });
          // Outer retention lip rail
          mbAlum.addBox(sx * 1.13, yOut + 0.025, bz, 0.035, 0.055, baySpanZ - 0.04, cols.aluminum, {
            groundY: 0.0,
          });
        }
      }
    }

    // Flared rear wheel-arch housing & heavy rubber mudflaps behind dual rear tires
    for (const sx of [-1, 1]) {
      const fPts = [];
      for (let i = 0; i <= 12; i++) {
        const a = (Math.PI * i) / 12;
        fPts.push([
          sx * 1.20,
          rWheel + 0.04 + 0.58 * Math.sin(a),
          zRearAxle + 0.64 * Math.cos(a),
        ]);
      }
      mbDark.addTube(fPts, 0.048, 6, cols.chassis, { groundY: 0.0, aoStrength: 0.36 });
      // Rear rubber mudflap with golden brewery reflector strip (bottom cleanly at Y = 0.14 m)
      mbDark.addBox(sx * 0.92, 0.33, zRearAxle - 0.64, 0.56, 0.38, 0.022, cols.tire, { groundY: 0.0 });
      mbPaint.addBox(sx * 0.92, 0.19, zRearAxle - 0.652, 0.48, 0.055, 0.012, cols.goldMalt, {
        groundY: 0.0,
      });
    }

    childNodes.push(scene.addNode({ name: "Eight_Bay_Beverage_Body", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Stacked_Crates_And_Kegs_Cargo
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Stacked_Crates_And_Kegs_Cargo");
    const mbKeg = grp.addPrimitive(matStainless, "stainless_50l_cerveza_kegs");
    const mbOak = grp.addPrimitive(matOakCrate, "oak_agave_casks_and_crates");
    const mbBrass = grp.addPrimitive(matBrass, "cask_hoops_and_bottle_caps");
    const mbBottle = grp.addPrimitive(matBottleGlass, "amber_craft_beer_bottles");

    // Bay open states:
    // +X (left side): Bay 0 OPEN (oak casks + crates), Bay 1 HALF (kegs below), Bay 2 CLOSED, Bay 3 OPEN (crates + bottles)
    // -X (right side): Bay 0 OPEN (stainless kegs + crates), Bay 1 CLOSED, Bay 2 HALF (crates over wheel arch), Bay 3 OPEN (kegs + crates)

    // 1. Bay 0 (+X): 4 Charred White-Oak Agave Barricas on lower deck + 6 bottle-filled wooden crates on upper shelf
    for (const dx of [0.36, 0.80]) {
      for (const dz of [-0.32, 0.32]) {
        addAgaveOakBarrel(mbOak, mbBrass, dx, 0.64, bayCentersZ[0] + dz, cols);
      }
    }
    for (let row = 0; row < 2; row++) {
      for (const dz of [-0.40, 0.05, 0.46].slice(0, 2)) {
        addBeverageCrate(
          mbOak,
          mbBottle,
          mbBrass,
          0.38 + row * 0.40,
          1.82,
          bayCentersZ[0] + (dz === -0.40 ? -0.26 : 0.26),
          cols.oakWood,
          cols,
          false
        );
        addBeverageCrate(
          mbOak,
          mbBottle,
          mbBrass,
          0.38 + row * 0.40,
          2.08,
          bayCentersZ[0] + (dz === -0.40 ? -0.26 : 0.26),
          cols.agaveGreen,
          cols,
          true
        );
      }
    }

    // 2. Bay 1 (+X, half-open shutter): 4 Brushed Stainless 50L Cerveza Kegs gleaming on lower deck
    for (const dx of [0.36, 0.80]) {
      for (const dz of [-0.31, 0.31]) {
        addStainlessKeg(mbKeg, mbBrass, dx, 0.64, bayCentersZ[1] + dz, cols);
      }
    }
    // Second tier of 2 stainless kegs nestled inward
    for (const dz of [-0.28, 0.28]) {
      addStainlessKeg(mbKeg, mbBrass, 0.42, 1.17, bayCentersZ[1] + dz, cols);
    }

    // 3. Bay 3 (+X, fully open): Triple-stacked craft beer & agave soda crates with 6 amber bottles per top crate
    for (const dx of [0.38, 0.78]) {
      for (const dz of [-0.27, 0.27]) {
        addBeverageCrate(mbOak, mbBottle, mbBrass, dx, 0.65, bayCentersZ[3] + dz, cols.pineCrate, cols, false);
        addBeverageCrate(mbOak, mbBottle, mbBrass, dx, 0.91, bayCentersZ[3] + dz, cols.copper, cols, false);
        addBeverageCrate(mbOak, mbBottle, mbBrass, dx, 1.17, bayCentersZ[3] + dz, cols.agaveGreen, cols, true);
        // Upper shelf crates
        addBeverageCrate(mbOak, mbBottle, mbBrass, dx, 1.82, bayCentersZ[3] + dz, cols.goldMalt, cols, false);
        addBeverageCrate(mbOak, mbBottle, mbBrass, dx, 2.08, bayCentersZ[3] + dz, cols.oakWood, cols, true);
      }
    }

    // 4. Bay 0 (-X, fully open): 6 Brushed Stainless 50L Kegs (lower deck) + 4 Agave-Green Bottle Crates (upper shelf)
    for (const dx of [-0.36, -0.80]) {
      for (const dz of [-0.31, 0.31]) {
        addStainlessKeg(mbKeg, mbBrass, dx, 0.64, bayCentersZ[0] + dz, cols);
      }
    }
    for (const dz of [-0.28, 0.28]) {
      addStainlessKeg(mbKeg, mbBrass, -0.44, 1.17, bayCentersZ[0] + dz, cols);
    }
    for (const dx of [-0.38, -0.78]) {
      for (const dz of [-0.26, 0.26]) {
        addBeverageCrate(mbOak, mbBottle, mbBrass, dx, 1.82, bayCentersZ[0] + dz, cols.agaveGreen, cols, true);
      }
    }

    // 5. Bay 2 (-X, half-open over wheel housing): 4 Pine & Copper Beverage Crates with bottles
    for (const dx of [-0.38, -0.78]) {
      for (const dz of [-0.26, 0.26]) {
        addBeverageCrate(mbOak, mbBottle, mbBrass, dx, 1.16, bayCentersZ[2] + dz, cols.pineCrate, cols, true);
      }
    }

    // 6. Bay 3 (-X, fully open): 2 Charred Oak Barricas + 2 Stainless Kegs below, 4 Bottle Crates above
    for (const dz of [-0.31, 0.31]) {
      addAgaveOakBarrel(mbOak, mbBrass, -0.38, 0.64, bayCentersZ[3] + dz, cols);
      addStainlessKeg(mbKeg, mbBrass, -0.80, 0.64, bayCentersZ[3] + dz, cols);
    }
    for (const dx of [-0.38, -0.78]) {
      for (const dz of [-0.26, 0.26]) {
        addBeverageCrate(mbOak, mbBottle, mbBrass, dx, 1.82, bayCentersZ[3] + dz, cols.copper, cols, false);
        addBeverageCrate(mbOak, mbBottle, mbBrass, dx, 2.08, bayCentersZ[3] + dz, cols.goldMalt, cols, true);
      }
    }

    childNodes.push(scene.addNode({ name: "Stacked_Crates_And_Kegs_Cargo", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: Rollup_Shutters_And_Catwalk
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Rollup_Shutters_And_Catwalk");
    const mbAlum = grp.addPrimitive(matAluminum, "rollup_shutters_and_catwalks");
    const mbDark = grp.addPrimitive(matChassis, "shutter_seals_and_catwalk_brackets");
    const mbChrome = grp.addPrimitive(matChrome, "shutter_handles_and_grab_rails");

    // Shutter bottom Y per bay [bay0, bay1, bay2, bay3] on +X and -X
    const shutterBottomPos = [2.66, 1.96, 1.16, 2.68];
    const shutterBottomNeg = [2.66, 0.68, 2.04, 2.68];

    for (const sx of [-1, 1]) {
      const bottoms = sx > 0 ? shutterBottomPos : shutterBottomNeg;
      for (let b = 0; b < 4; b++) {
        const bz = bayCentersZ[b];
        const yBot = bottoms[b];
        const yTop = 2.94;
        const slatH = 0.088;
        const nSlats = Math.max(2, Math.round((yTop - yBot) / slatH));
        const stepH = (yTop - yBot) / nSlats;

        // Articulated horizontal aluminum shutter slats
        for (let s = 0; s < nSlats; s++) {
          const sy = yBot + (s + 0.5) * stepH;
          const slatShade = s % 2 === 0 ? 1.02 : 0.94;
          mbAlum.addBox(
            sx * 1.175,
            sy,
            bz,
            0.026,
            stepH * 0.90,
            baySpanZ - 0.03,
            shadeColor(cols.shutterSlat, slatShade),
            { groundY: 0.0, aoStrength: 0.20 }
          );
        }

        // Bottom rubber weatherseal extrusion + chrome T-handle latch & web pull strap
        mbDark.addBox(sx * 1.178, yBot + 0.018, bz, 0.034, 0.036, baySpanZ - 0.02, cols.tire, {
          groundY: 0.0,
        });
        mbChrome.addBox(sx * 1.202, yBot + 0.08, bz, 0.024, 0.032, 0.18, cols.chrome, {
          groundY: 0.0,
        });
        mbDark.addBox(sx * 1.196, yBot - 0.04, bz + 0.28, 0.012, 0.10, 0.032, cols.copperDark, {
          groundY: 0.0,
        });
      }

      // Extruded ribbed aluminum driver catwalk running boards (split fore and aft of rear wheel well!)
      const catwalkSegments = [
        [1.64, -1.16], // Forward 2-bay catwalk plank
        [-2.62, -3.82], // Aft bay catwalk plank
      ];
      for (const [zA, zB] of catwalkSegments) {
        const segLen = Math.abs(zA - zB);
        const segZ = (zA + zB) * 0.5;
        mbAlum.addBox(sx * 1.19, 0.53, segZ, 0.14, 0.042, segLen, cols.aluminum, {
          groundY: 0.0,
          aoStrength: 0.30,
        });
        // Anti-slip raised tread ribs along catwalk
        for (const rxOff of [-0.04, 0.0, 0.04]) {
          mbAlum.addBox(
            sx * 1.19 + rxOff,
            0.556,
            segZ,
            0.014,
            0.012,
            segLen - 0.04,
            shadeColor(cols.aluminum, 1.08),
            { groundY: 0.0 }
          );
        }
        // Forged steel outrigger gusset brackets under catwalk
        const nBrk = Math.max(2, Math.round(segLen / 0.85));
        for (let k = 0; k <= nBrk; k++) {
          const kz = zB + ((zA - zB) * k) / nBrk;
          mbDark.addBox(sx * 0.82, 0.52, kz, 0.72, 0.05, 0.045, cols.chassis, { groundY: 0.0 });
        }
      }

      // Vertical chrome handholds mounted on bay divider pillars for safe climbing
      for (const pz of [1.65, 0.31, -1.05, -2.41, -3.77]) {
        mbChrome.addTube(
          [
            [sx * 1.22, 1.32, pz],
            [sx * 1.255, 1.36, pz],
            [sx * 1.255, 1.78, pz],
            [sx * 1.22, 1.82, pz],
          ],
          0.013,
          5,
          cols.chrome,
          { groundY: 0.0 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Rollup_Shutters_And_Catwalk", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Rear_Dolly_Rack_And_Bumper
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Rear_Dolly_Rack_And_Bumper");
    const mbSteel = grp.addPrimitive(matChassis, "rear_bumper_and_rack_cradle");
    const mbAlum = grp.addPrimitive(matAluminum, "rear_diamond_step_deck");
    const mbPaint = grp.addPrimitive(matPaint, "dolly_powdercoat_frames");
    const mbTire = grp.addPrimitive(matTire, "dolly_wheels_and_dock_buffers");

    // Heavy rear ICC step bumper & dock buffers (Z = -3.84..-4.06 m)
    mbSteel.addBox(0, 0.50, -3.95, 2.40, 0.14, 0.22, cols.chassis, {
      groundY: 0.0,
      aoStrength: 0.34,
    });
    mbAlum.addBox(0, 0.578, -3.95, 2.34, 0.022, 0.20, cols.aluminum, { groundY: 0.0 });
    // Lower underride guard bar (cleanly at Y = 0.32 m)
    mbSteel.addBox(0, 0.33, -3.92, 2.12, 0.07, 0.07, cols.chassis, { groundY: 0.0 });
    for (const sx of [-0.76, 0.76]) {
      mbSteel.addBox(sx, 0.41, -3.92, 0.07, 0.16, 0.07, cols.chassis, { groundY: 0.0 });
    }
    // Rubber loading-dock bumper pads
    for (const sx of [-1.06, 1.06]) {
      mbTire.addBox(sx, 0.50, -4.07, 0.18, 0.16, 0.06, cols.tire, { groundY: 0.0 });
    }

    // Rear dual hand-truck dolly carrier rack (Z = -3.86..-4.30 m)
    mbSteel.addBox(0, 0.64, -4.06, 1.66, 0.055, 0.24, cols.chassis, { groundY: 0.0 });
    for (const sx of [-0.80, 0.0, 0.80]) {
      mbSteel.addBox(sx, 0.62, -3.96, 0.06, 0.10, 0.24, cols.chassis, { groundY: 0.0 });
    }
    // Upper locking retention bar with spring latch hooks
    mbSteel.addTube(
      [
        [-0.82, 1.38, -3.85],
        [-0.82, 1.38, -4.11],
        [0.82, 1.38, -4.11],
        [0.82, 1.38, -3.85],
      ],
      0.018,
      6,
      cols.goldMalt,
      { groundY: 0.0 }
    );

    // Two sculpted Guadalajara tubular beverage diablitos mounted side by side!
    addBeverageDolly(mbPaint, mbTire, mbAlum, -0.44, 0.66, -4.01, cols.agaveGreen, cols);
    addBeverageDolly(mbPaint, mbTire, mbAlum, 0.44, 0.66, -4.01, cols.copper, cols);

    childNodes.push(scene.addNode({ name: "Rear_Dolly_Rack_And_Bumper", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Mirrors_Exhaust_And_Lights
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mirrors_Exhaust_And_Lights");
    const mbChrome = grp.addPrimitive(matChrome, "west_coast_mirrors_exhaust_horns");
    const mbDark = grp.addPrimitive(matChassis, "lamp_bezels_and_mirror_backs");
    const mbAmber = grp.addPrimitive(matAmberGlow, "headlamps_and_amber_markers");
    const mbRed = grp.addPrimitive(matBrakeGlow, "rear_brake_tail_lamps");

    // West-Coast C-loop tubular chrome mirrors on both cab doors (X out to +/- 1.2675 m -> widthX = 2.535 m)
    for (const sx of [-1, 1]) {
      const xDoor = sx * 1.16;
      const xOut = sx * 1.245;
      mbChrome.addTube(
        [
          [xDoor, 2.38, 3.74],
          [xOut, 2.36, 3.84],
          [xOut, 1.72, 3.84],
          [xDoor, 1.70, 3.72],
        ],
        0.014,
        6,
        cols.chrome,
        { groundY: 0.0 }
      );
      // Forward triangulation brace arm
      mbChrome.addTube(
        [
          [sx * 1.12, 2.34, 3.96],
          [xOut, 2.34, 3.84],
        ],
        0.011,
        5,
        cols.chrome,
        { groundY: 0.0 }
      );
      // Main vertical rectangular mirror + lower convex wide-angle spotter mirror
      addChamferBox(mbDark, xOut, 2.10, 3.84, 0.045, 0.40, 0.18, 0.015, cols.chassis, { groundY: 0.0 });
      mbChrome.addBox(xOut - sx * 0.005, 2.10, 3.825, 0.042, 0.36, 0.15, cols.chrome, { groundY: 0.0 });
      addChamferBox(mbDark, xOut, 1.80, 3.84, 0.045, 0.14, 0.15, 0.015, cols.chassis, { groundY: 0.0 });
      mbChrome.addBox(xOut - sx * 0.005, 1.80, 3.825, 0.042, 0.11, 0.12, cols.chrome, { groundY: 0.0 });
    }
    // Passenger curb-downward spotter mirror (-X side)
    mbChrome.addTube(
      [
        [-1.12, 2.46, 3.40],
        [-1.225, 2.48, 3.40],
      ],
      0.012,
      5,
      cols.chrome,
      { groundY: 0.0 }
    );
    mbDark.addSphere(-1.225, 2.45, 3.40, 0.04, 0.07, 0.09, 6, 8, cols.chassis, { groundY: 0.0 });

    // Vertical chrome diesel exhaust stack & perforated heat shield behind cab (-X side, Z = 1.75 m)
    mbChrome.addTube(
      [
        [-0.58, 0.56, 1.75],
        [-0.94, 0.64, 1.75],
        [-0.98, 0.92, 1.75],
        [-0.98, 3.06, 1.75],
        [-1.04, 3.21, 1.66],
      ],
      0.046,
      10,
      cols.chrome,
      { groundY: 0.0, aoStrength: 0.20 }
    );
    // Ribbed chrome muffler heat shield
    mbChrome.addCylinder(-0.98, 1.02, 1.75, 0.088, 0.088, 1.38, 14, cols.stainless, {
      rings: 4,
      groundY: 0.0,
      aoStrength: 0.18,
    });
    for (const clampY of [1.06, 1.70, 2.34]) {
      mbDark.addCylinder(-0.98, clampY, 1.75, 0.093, 0.093, 0.03, 14, cols.chassis, { groundY: 0.0 });
    }
    // Hinged exhaust rain cap at Y = 3.23 m
    mbChrome.addBox(-1.05, 3.225, 1.65, 0.10, 0.018, 0.11, cols.chrome, { groundY: 0.0 });

    // Dual roof-mounted chrome air horns atop cab roof
    for (const hx of [-0.66, 0.66]) {
      addLatheZ(
        mbChrome,
        hx,
        2.78,
        3.56,
        [
          [0.0, -0.28],
          [0.026, -0.26],
          [0.022, 0.12],
          [0.056, 0.28],
          [0.048, 0.28],
          [0.016, 0.12],
        ],
        12,
        cols.chrome,
        { groundY: 0.0 }
      );
    }

    // 5 Warm Amber torpedo clearance lamps across cab roof brow
    for (const mx of [-0.52, -0.26, 0.0, 0.26, 0.52]) {
      mbDark.addBox(mx, 2.71, 3.74, 0.055, 0.045, 0.11, cols.chrome, { groundY: 0.0 });
      mbAmber.addSphere(mx, 2.72, 3.80, 0.024, 0.022, 0.03, 6, 8, cols.amberLamp, {
        groundY: 0.0,
        aoStrength: 0.04,
      });
    }

    // Front dual-beam headlamps & wrap-around warm amber turn signals
    for (const sx of [-1, 1]) {
      mbDark.addBox(sx * 0.96, 1.06, 4.18, 0.30, 0.20, 0.06, cols.chassis, { groundY: 0.0 });
      mbChrome.addBox(sx * 0.96, 1.06, 4.20, 0.27, 0.17, 0.04, cols.chrome, { groundY: 0.0 });
      // Warm ivory low/high headlamp lenses
      mbAmber.addBox(sx * 0.91, 1.06, 4.22, 0.14, 0.13, 0.025, cols.headlamp, {
        groundY: 0.0,
        aoStrength: 0.02,
      });
      // Outer wrap-around amber turn signal lens
      mbAmber.addBox(sx * 1.11, 1.06, 4.18, 0.10, 0.14, 0.09, cols.amberLamp, {
        groundY: 0.0,
        aoStrength: 0.04,
      });
      // Bumper amber fog lamps
      mbAmber.addBox(sx * 0.92, 0.56, 4.25, 0.14, 0.07, 0.04, cols.amberLamp, {
        groundY: 0.0,
        aoStrength: 0.04,
      });
    }

    // Side amber marker LEDs along upper header rail & lower catwalks
    for (const sx of [-1, 1]) {
      for (const mz of [1.56, -1.05, -3.72]) {
        mbAmber.addBox(sx * 1.238, 2.94, mz, 0.018, 0.032, 0.075, cols.amberLamp, {
          groundY: 0.0,
          aoStrength: 0.04,
        });
      }
    }

    // Rear recessed brake, amber turn-signal & upper marker tail-light clusters (Z = -3.85 m)
    for (const sx of [-1, 1]) {
      mbDark.addBox(sx * 0.96, 0.88, -3.85, 0.36, 0.16, 0.04, cols.chassis, { groundY: 0.0 });
      mbRed.addBox(sx * 0.88, 0.88, -3.868, 0.16, 0.11, 0.025, cols.tailRed, {
        groundY: 0.0,
        aoStrength: 0.04,
      });
      mbAmber.addBox(sx * 1.05, 0.88, -3.868, 0.13, 0.11, 0.025, cols.amberLamp, {
        groundY: 0.0,
        aoStrength: 0.04,
      });
      // High rear corner clearance lights
      mbRed.addBox(sx * 1.08, 3.04, -3.855, 0.10, 0.045, 0.025, cols.tailRed, {
        groundY: 0.0,
        aoStrength: 0.04,
      });
    }

    childNodes.push(scene.addNode({ name: "Mirrors_Exhaust_And_Lights", mesh: grp.index }));
  }

  // Root node assembling all 7 child groups (8 total named nodes matching entry.requiredParts)
  scene.addNode({
    name: "CamionRepartidor_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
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
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_V19.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildV19();
