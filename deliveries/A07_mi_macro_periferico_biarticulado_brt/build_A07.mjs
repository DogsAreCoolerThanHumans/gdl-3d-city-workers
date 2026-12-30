#!/usr/bin/env node
/**
 * Wave-6 Articulated Transit Shard Builder: A07
 * Mi Macro Periferico Biarticulado BRT (25 m 3-section, 4-axle)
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
const SHARD_ID = "A07";
const BUILDER_NAME = "build_A07.mjs";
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

function aoForY(y, ny, aoStr = 0.28, extra = 1.0) {
  const h = Math.max(0, y);
  const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.85));
  const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return clamp(groundFade * dirShade * extra, 0.26, 1.06);
}

/**
 * Add a parametric surface patch with smooth analytical-neighborhood normals and baked AO.
 */
function addPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const mb = pool.get((nu + 1) * (nv + 1));
  const aoStr = opts.aoStrength ?? 0.26;
  const extraAO = opts.extraAO ?? 1.0;
  const uvU = opts.uvScaleU ?? 1.0;
  const uvV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;

  const stride = nu + 1;
  const pts = new Array(stride * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      pts[iv * stride + iu] = evalPos(u, v);
    }
  }

  const ids = new Int32Array(stride * (nv + 1));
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
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p) : evalColor;
      const shade = aoForY(p[1], ny, aoStr, extraAO);
      ids[iv * stride + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvU, v * uvV,
        shadeColor(baseCol, shade)
      );
    }
  }

  for (let iv = 0; iv < nv; iv++) {
    const vm = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const um = (iu + 0.5) / nu;
      if (skipCell && skipCell(um, vm, iu, iv)) continue;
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

function addBox(pool, cx, cy, cz, sx, sy, sz, col, opts = {}) {
  pool.get(24).addBox(cx, cy, cz, sx, sy, sz, col, opts);
}

/**
 * Chamfered extruded box along Z using a rounded rectangular profile.
 */
function addRoundedBoxZ(pool, cx, cy, z0, z1, sx, sy, bevel, col, opts = {}) {
  const segsZ = opts.segsZ ?? 2;
  const cornerSegs = opts.cornerSegs ?? 3;
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const r = Math.min(bevel, hx * 0.45, hy * 0.45);
  const ring = [];
  const corners = [
    [hx - r, hy - r, 0],
    [-hx + r, hy - r, Math.PI * 0.5],
    [-hx + r, -hy + r, Math.PI],
    [hx - r, -hy + r, Math.PI * 1.5],
  ];
  for (const [ox, oy, a0] of corners) {
    for (let i = 0; i <= cornerSegs; i++) {
      const a = a0 + (Math.PI * 0.5 * i) / cornerSegs;
      ring.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
    }
  }
  const nR = ring.length;
  const mb = pool.get((segsZ + 1) * nR + nR * 2 + 2);
  const aoStr = opts.aoStrength ?? 0.25;
  const rows = [];
  for (let iz = 0; iz <= segsZ; iz++) {
    const t = iz / segsZ;
    const z = lerp(z0, z1, t);
    const start = mb.vertexCount;
    for (let ir = 0; ir < nR; ir++) {
      const [px, py, nx, ny] = ring[ir];
      const shade = aoForY(cy + py, ny, aoStr);
      mb.addVertex(cx + px, cy + py, z, nx, ny, 0, ir / nR, t, shadeColor(col, shade));
    }
    rows.push(start);
  }
  for (let iz = 0; iz < segsZ; iz++) {
    const r0 = rows[iz];
    const r1 = rows[iz + 1];
    for (let ir = 0; ir < nR; ir++) {
      const next = (ir + 1) % nR;
      mb.addQuad(r0 + ir, r0 + next, r1 + next, r1 + ir);
    }
  }
  if (!opts.openCaps) {
    // -Z cap
    const cBack = mb.addVertex(cx, cy, z0, 0, 0, -1, 0.5, 0.5, shadeColor(col, aoForY(cy, 0, aoStr)));
    const bStart = mb.vertexCount;
    for (let ir = 0; ir < nR; ir++) {
      const [px, py] = ring[ir];
      mb.addVertex(cx + px, cy + py, z0, 0, 0, -1, px / sx + 0.5, py / sy + 0.5, shadeColor(col, aoForY(cy + py, 0, aoStr)));
    }
    for (let ir = 0; ir < nR; ir++) {
      const next = (ir + 1) % nR;
      mb.addTriangle(cBack, bStart + next, bStart + ir);
    }
    // +Z cap
    const cFront = mb.addVertex(cx, cy, z1, 0, 0, 1, 0.5, 0.5, shadeColor(col, aoForY(cy, 0, aoStr)));
    const fStart = mb.vertexCount;
    for (let ir = 0; ir < nR; ir++) {
      const [px, py] = ring[ir];
      mb.addVertex(cx + px, cy + py, z1, 0, 0, 1, px / sx + 0.5, py / sy + 0.5, shadeColor(col, aoForY(cy + py, 0, aoStr)));
    }
    for (let ir = 0; ir < nR; ir++) {
      const next = (ir + 1) % nR;
      mb.addTriangle(cFront, fStart + ir, fStart + next);
    }
  }
}

/**
 * Lathe profile around the X axis (ideal for wheels, tires, rims, hubs, brake discs).
 */
function addLatheX(pool, cx, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get((profile.length - 1) * (nSeg + 1) * 2);
  const aoStr = opts.aoStrength ?? 0.24;
  const flip = Boolean(opts.flip);

  for (let s = 0; s < profile.length - 1; s++) {
    const [x0, r0] = profile[s];
    const [x1, r1] = profile[s + 1];
    const dx = x1 - x0;
    const dr = r1 - r0;
    const len = Math.hypot(dx, dr);
    if (len < 1e-7) continue;

    let nxB = -dr / len;
    let nrB = dx / len;
    if (flip) {
      nxB = -nxB;
      nrB = -nrB;
    }
    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5) : rgbaOrFn;

    const st0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const sh = aoForY(y, nrB * sa, aoStr);
      mb.addVertex(cx + x0, y, z, nxB, nrB * sa, nrB * ca, i / nSeg, s / profile.length, shadeColor(baseCol, sh));
    }
    const st1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const sh = aoForY(y, nrB * sa, aoStr);
      mb.addVertex(cx + x1, y, z, nxB, nrB * sa, nrB * ca, i / nSeg, (s + 1) / profile.length, shadeColor(baseCol, sh));
    }
    for (let i = 0; i < nSeg; i++) {
      if (!flip) {
        mb.addQuad(st0 + i, st1 + i, st1 + i + 1, st0 + i + 1);
      } else {
        mb.addQuad(st0 + i, st0 + i + 1, st1 + i + 1, st1 + i);
      }
    }
  }
}

/**
 * Add a cylinder along any axis segment (p0 -> p1) with radial end caps.
 */
function addRod(pool, p0, p1, r0, r1, segs, col, opts = {}) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return;
  const ax = dx / len, ay = dy / len, az = dz / len;
  const ref = Math.abs(ay) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const [ux, uy, uz] = norm3(...cross3(ay, az, ax, ref[1], ref[2], ref[0]));
  const [tx, ty, tz] = norm3(...cross3(ax, ay, az, ref[0], ref[1], ref[2]));
  const [bx, by, bz] = norm3(...cross3(ax, ay, az, tx, ty, tz));
  void ux; void uy; void uz;

  const nS = Math.max(6, segs);
  const mb = pool.get((nS + 1) * 2 + nS * 2 + 2);
  const aoStr = opts.aoStrength ?? 0.24;
  const s0 = mb.vertexCount;
  for (let i = 0; i <= nS; i++) {
    const a = (TAU * i) / nS;
    const ca = Math.cos(a), sa = Math.sin(a);
    const nx = tx * ca + bx * sa;
    const ny = ty * ca + by * sa;
    const nz = tz * ca + bz * sa;
    const px = p0[0] + nx * r0;
    const py = p0[1] + ny * r0;
    const pz = p0[2] + nz * r0;
    mb.addVertex(px, py, pz, nx, ny, nz, i / nS, 0, shadeColor(col, aoForY(py, ny, aoStr)));
  }
  const s1 = mb.vertexCount;
  for (let i = 0; i <= nS; i++) {
    const a = (TAU * i) / nS;
    const ca = Math.cos(a), sa = Math.sin(a);
    const nx = tx * ca + bx * sa;
    const ny = ty * ca + by * sa;
    const nz = tz * ca + bz * sa;
    const px = p1[0] + nx * r1;
    const py = p1[1] + ny * r1;
    const pz = p1[2] + nz * r1;
    mb.addVertex(px, py, pz, nx, ny, nz, i / nS, 1, shadeColor(col, aoForY(py, ny, aoStr)));
  }
  for (let i = 0; i < nS; i++) {
    mb.addQuad(s0 + i, s1 + i, s1 + i + 1, s0 + i + 1);
  }
  if (!opts.openCaps) {
    const c0 = mb.addVertex(p0[0], p0[1], p0[2], -ax, -ay, -az, 0.5, 0.5, shadeColor(col, aoForY(p0[1], -ay, aoStr)));
    const p0s = mb.vertexCount;
    for (let i = 0; i < nS; i++) {
      const a = (TAU * i) / nS;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = p0[0] + (tx * ca + bx * sa) * r0;
      const py = p0[1] + (ty * ca + by * sa) * r0;
      const pz = p0[2] + (tz * ca + bz * sa) * r0;
      mb.addVertex(px, py, pz, -ax, -ay, -az, ca * 0.5 + 0.5, sa * 0.5 + 0.5, shadeColor(col, aoForY(py, -ay, aoStr)));
    }
    for (let i = 0; i < nS; i++) {
      mb.addTriangle(c0, p0s + i, p0s + ((i + 1) % nS));
    }
    const c1 = mb.addVertex(p1[0], p1[1], p1[2], ax, ay, az, 0.5, 0.5, shadeColor(col, aoForY(p1[1], ay, aoStr)));
    const p1s = mb.vertexCount;
    for (let i = 0; i < nS; i++) {
      const a = (TAU * i) / nS;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = p1[0] + (tx * ca + bx * sa) * r1;
      const py = p1[1] + (ty * ca + by * sa) * r1;
      const pz = p1[2] + (tz * ca + bz * sa) * r1;
      mb.addVertex(px, py, pz, ax, ay, az, ca * 0.5 + 0.5, sa * 0.5 + 0.5, shadeColor(col, aoForY(py, ay, aoStr)));
    }
    for (let i = 0; i < nS; i++) {
      mb.addTriangle(c1, p1s + ((i + 1) % nS), p1s + i);
    }
  }
}

function addWheelWellArch(pool, side, zCenter, rArch, depthX, xOuter, yCenter, col) {
  const segs = 16;
  const mb = pool.get((segs + 1) * 4);
  const xInner = xOuter - side * depthX;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const z0 = zCenter + Math.cos(a0) * rArch;
    const y0 = Math.max(0.35, yCenter + Math.sin(a0) * rArch);
    const z1 = zCenter + Math.cos(a1) * rArch;
    const y1 = Math.max(0.35, yCenter + Math.sin(a1) * rArch);
    // Arch inner liner facing inward toward the tire
    const p0 = [xOuter, y0, z0];
    const p1 = [xInner, y0, z0];
    const p2 = [xInner, y1, z1];
    const p3 = [xOuter, y1, z1];
    if (side > 0) {
      mb.addFlatQuad(p0, p3, p2, p1, col, { aoStrength: 0.48 });
    } else {
      mb.addFlatQuad(p0, p1, p2, p3, col, { aoStrength: 0.48 });
    }
  }
}

function buildInteriorSeats(seatPool, polePool, floorPool, z0, z1, yFloor, halfW, opts = {}) {
  const isLead = Boolean(opts.isLead);
  const skipDoorZones = opts.doorZones ?? [];
  const inDoor = (z) => skipDoorZones.some(([a, b]) => z >= a - 0.15 && z <= b + 0.15);

  // Dark textured low-floor cabin floor deck
  addBox(floorPool, 0, yFloor - 0.04, (z0 + z1) * 0.5, halfW * 2 - 0.10, 0.08, z1 - z0, shadeColor(hexToLinear("#2A2826"), 0.85));

  // Transverse seating rows along both walls, facing inward or forward
  const zStart = z0 + 0.45;
  const zEnd = isLead ? z1 - 2.0 : z1 - 0.45;
  for (let z = zStart; z <= zEnd; z += 0.88) {
    if (inDoor(z)) continue;
    for (const side of [-1, 1]) {
      const seatX = side * (halfW - 0.36);
      // Seat pedestal
      addBox(floorPool, seatX, yFloor + 0.20, z, 0.36, 0.40, 0.10, hexToLinear("#2A2826"));
      // Seat cushion
      addBox(seatPool, seatX, yFloor + 0.43, z, 0.44, 0.08, 0.42, hexToLinear("#FF6B00"));
      // Seat backrest
      addBox(seatPool, seatX + side * 0.14, yFloor + 0.72, z, 0.09, 0.52, 0.42, shadeColor(hexToLinear("#2D6A4F"), 1.05));
      // Second inward seat (occasional BRT priority bay)
      if (Math.abs(z) % 2.6 < 0.8 && !opts.singleRowOnly) {
        const innerX = side * (halfW - 0.80);
        addBox(seatPool, innerX, yFloor + 0.43, z, 0.38, 0.08, 0.40, shadeColor(hexToLinear("#D8914E"), 0.95));
        addBox(seatPool, innerX + side * 0.13, yFloor + 0.70, z, 0.08, 0.48, 0.40, hexToLinear("#2D6A4F"));
      }
    }
  }

  // Twin overhead horizontal grab rails + vertical stanchions
  for (const side of [-1, 1]) {
    const rx = side * 0.48;
    addRod(polePool, [rx, yFloor + 1.98, zStart], [rx, yFloor + 1.98, zEnd], 0.022, 0.022, 8, hexToLinear("#D8914E"));
    for (let z = zStart + 0.6; z <= zEnd - 0.4; z += 1.95) {
      addRod(polePool, [rx, yFloor, z], [rx, yFloor + 2.00, z], 0.022, 0.022, 8, hexToLinear("#D8914E"));
    }
  }
}

function buildModuleSideShell(bodyPool, accentPool, darkPool, z0, z1, opts = {}) {
  const halfW = opts.halfW ?? 1.25;
  const yBot = opts.yBot ?? 0.35;
  const yBelt = opts.yBelt ?? 1.22;
  const yWinTop = opts.yWinTop ?? 2.62;
  const yRoof = opts.yRoof ?? 3.04;
  const wheelZList = opts.wheelZList ?? [];
  const doorZonesL = opts.doorZonesL ?? [];
  const doorZonesR = opts.doorZonesR ?? [];
  const ivory = hexToLinear("#E8E5DF");
  const orange = hexToLinear("#FF6B00");
  const green = hexToLinear("#2D6A4F");
  const charcoal = hexToLinear("#2A2826");

  const inWheelCut = (z, y) => {
    for (const wz of wheelZList) {
      const dz = z - wz;
      const dy = y - 0.50;
      if (Math.abs(dz) < 0.60 && dy > -0.35 && Math.hypot(dz, dy) < 0.60) return true;
    }
    return false;
  };
  const inDoorZone = (side, z) => {
    const list = side < 0 ? doorZonesL : doorZonesR;
    return list.some(([a, b]) => z >= a && z <= b);
  };

  for (const side of [-1, 1]) {
    const nu = Math.max(24, Math.round((z1 - z0) * 5));
    const nv = 12;
    // Lower painted body skirt (below window belt)
    addPatch(
      bodyPool, nu, nv,
      (u, v) => {
        const z = lerp(z0, z1, u);
        const y = lerp(yBot, yBelt, v);
        // Subtle inward lower tumblehome for authentic modern BRT styling
        const bulge = Math.sin(v * Math.PI * 0.85) * 0.025;
        const x = side * (halfW - 0.03 + bulge);
        return [x, y, z];
      },
      (u, v, p) => {
        const y = p[1];
        if (y < yBot + 0.14) return charcoal;
        if (y < yBot + 0.34) return orange;
        if (y < yBot + 0.48) return green;
        return ivory;
      },
      {
        flip: side > 0,
        skipCell: (um, vm) => {
          const z = lerp(z0, z1, um);
          const y = lerp(yBot, yBelt, vm);
          return inWheelCut(z, y) || inDoorZone(side, z);
        },
        uvScaleU: (z1 - z0) * 0.25,
        uvScaleV: 1.0,
      }
    );

    // Upper header cantrail above windows
    addPatch(
      accentPool, nu, 4,
      (u, v) => {
        const z = lerp(z0, z1, u);
        const y = lerp(yWinTop, yRoof, v);
        const crown = Math.pow(v, 1.8) * 0.12;
        const x = side * (halfW - crown);
        return [x, y, z];
      },
      (u, v) => (v > 0.62 ? orange : v > 0.28 ? ivory : charcoal),
      { flip: side > 0, uvScaleU: (z1 - z0) * 0.25, uvScaleV: 0.4 }
    );

    // Side rub rail strip at belt height
    addBox(darkPool, side * (halfW + 0.005), yBelt - 0.03, (z0 + z1) * 0.5, 0.028, 0.05, z1 - z0, charcoal);

    // Wheel arch flares (sculpted orange/charcoal fenders)
    for (const wz of wheelZList) {
      addWheelWellArch(darkPool, side, wz, 0.60, 0.42, side * (halfW - 0.005), 0.50, charcoal);
      // Raised fender lip arc
      const segs = 14;
      for (let i = 0; i < segs; i++) {
        const a0 = (Math.PI * i) / segs;
        const a1 = (Math.PI * (i + 1)) / segs;
        const zA = wz + Math.cos(a0) * 0.62;
        const yA = Math.max(0.36, 0.50 + Math.sin(a0) * 0.62);
        const zB = wz + Math.cos(a1) * 0.62;
        const yB = Math.max(0.36, 0.50 + Math.sin(a1) * 0.62);
        addRod(accentPool, [side * (halfW + 0.012), yA, zA], [side * (halfW + 0.012), yB, zB], 0.032, 0.032, 6, orange);
      }
    }
  }

  // Smooth curved roof skin
  addPatch(
    bodyPool, Math.max(12, Math.round((z1 - z0) * 2)), 10,
    (u, v) => {
      const z = lerp(z0, z1, u);
      const xNorm = v * 2 - 1;
      const x = xNorm * (halfW - 0.12);
      const y = yRoof + (1 - xNorm * xNorm) * 0.08;
      return [x, y, z];
    },
    ivory,
    { flip: true }
  );

  // Underbody flat floor pan closing bottom of chassis cleanly
  addBox(darkPool, 0, yBot - 0.02, (z0 + z1) * 0.5, (halfW - 0.06) * 2, 0.06, z1 - z0 - 0.04, charcoal);
}

function buildModuleGlazing(glassPool, framePool, z0, z1, opts = {}) {
  const halfW = opts.halfW ?? 1.25;
  const yBelt = opts.yBelt ?? 1.22;
  const yWinTop = opts.yWinTop ?? 2.62;
  const doorZonesL = opts.doorZonesL ?? [];
  const doorZonesR = opts.doorZonesR ?? [];
  const charcoal = hexToLinear("#2A2826");
  const glassTint = hexToLinear("#252320");
  const orange = hexToLinear("#FF6B00");
  const amber = hexToLinear("#D8914E");

  const inDoor = (side, z) => (side < 0 ? doorZonesL : doorZonesR).some(([a, b]) => z >= a && z <= b);

  for (const side of [-1, 1]) {
    // Structural vertical mullions between large flush glass panes
    const bayStep = 1.62;
    const zCount = Math.max(2, Math.round((z1 - z0) / bayStep));
    for (let i = 0; i <= zCount; i++) {
      const z = lerp(z0 + 0.04, z1 - 0.04, i / zCount);
      addBox(framePool, side * (halfW - 0.015), (yBelt + yWinTop) * 0.5, z, 0.04, yWinTop - yBelt, 0.09, charcoal);
    }

    // Continuous flush panoramic window glass panes between doors
    for (let i = 0; i < zCount; i++) {
      const za = lerp(z0 + 0.04, z1 - 0.04, i / zCount);
      const zb = lerp(z0 + 0.04, z1 - 0.04, (i + 1) / zCount);
      const zm = (za + zb) * 0.5;
      if (inDoor(side, zm)) continue;
      const paneW = (zb - za) - 0.08;
      if (paneW < 0.25) continue;
      addBox(glassPool, side * (halfW - 0.024), (yBelt + yWinTop) * 0.5, zm, 0.018, yWinTop - yBelt - 0.06, paneW, glassTint);
      // Upper hopper transom divider bar
      addBox(framePool, side * (halfW - 0.010), yWinTop - 0.34, zm, 0.026, 0.035, paneW, charcoal);
    }

    // Full-height BRT platform double-leaf boarding doors
    const doors = side < 0 ? doorZonesL : doorZonesR;
    for (const [da, db] of doors) {
      const dm = (da + db) * 0.5;
      const dw = db - da;
      const yDoorBot = 0.38;
      const yDoorTop = 2.58;
      // Outer gasket frame
      addBox(framePool, side * (halfW - 0.012), (yDoorBot + yDoorTop) * 0.5, da + 0.03, 0.05, yDoorTop - yDoorBot, 0.06, charcoal);
      addBox(framePool, side * (halfW - 0.012), (yDoorBot + yDoorTop) * 0.5, db - 0.03, 0.05, yDoorTop - yDoorBot, 0.06, charcoal);
      addBox(framePool, side * (halfW - 0.012), yDoorTop, dm, 0.05, 0.06, dw, charcoal);
      addBox(framePool, side * (halfW - 0.012), yDoorBot, dm, 0.05, 0.06, dw, orange);
      // Center seam between left/right door leaves
      addBox(framePool, side * (halfW - 0.010), (yDoorBot + yDoorTop) * 0.5, dm, 0.045, yDoorTop - yDoorBot, 0.05, charcoal);
      // Dual leaves with recessed glazing & solid lower kick panel
      for (const leaf of [-1, 1]) {
        const lz = dm + leaf * (dw * 0.245);
        const lw = dw * 0.44;
        addBox(framePool, side * (halfW - 0.022), yDoorBot + 0.42, lz, 0.032, 0.80, lw, orange);
        addBox(glassPool, side * (halfW - 0.028), (yDoorBot + 0.82 + yDoorTop - 0.08) * 0.5, lz, 0.020, yDoorTop - yDoorBot - 0.90, lw - 0.06, glassTint);
        // Interior grab handle visible through door glass
        addRod(framePool, [side * (halfW - 0.14), yDoorBot + 0.88, lz], [side * (halfW - 0.14), yDoorBot + 1.56, lz], 0.018, 0.018, 6, amber);
      }
    }
  }
}

function buildBellowsAssembly(rubberPool, steelPool, z0, z1, opts = {}) {
  const halfW = opts.halfW ?? 1.24;
  const yBot = opts.yBot ?? 0.36;
  const yTop = opts.yTop ?? 2.98;
  const pleats = opts.pleats ?? 14;
  const charcoal = hexToLinear("#2A2826");
  const ribDark = shadeColor(charcoal, 0.72);
  const steel = hexToLinear("#A8A298");
  const orange = hexToLinear("#FF6B00");

  // Internal turntable articulation floor deck
  addBox(steelPool, 0, yBot + 0.04, (z0 + z1) * 0.5, halfW * 1.92, 0.08, z1 - z0 + 0.12, steel);
  // Central turntable circular pivot plate
  steelPool.get(72).addCylinder(0, yBot + 0.075, (z0 + z1) * 0.5, 0.92, 0.92, 0.025, 24, shadeColor(steel, 0.92));

  // Corrugated accordion bellows shell (sides + roof + lower skirt)
  const segsZ = pleats * 2;
  const depth = 0.095;
  const evalRadiusOff = (u) => {
    const k = u * segsZ;
    return ((Math.round(k) % 2) === 0 ? 0.0 : -depth);
  };

  for (const side of [-1, 1]) {
    addPatch(
      rubberPool, segsZ, 8,
      (u, v) => {
        const z = lerp(z0, z1, u);
        const y = lerp(yBot + 0.02, yTop - 0.08, v);
        const inOff = evalRadiusOff(u);
        const x = side * (halfW - 0.02 + inOff);
        return [x, y, z];
      },
      (u) => ((Math.round(u * segsZ) % 2) === 0 ? charcoal : ribDark),
      { flip: side > 0, aoStrength: 0.38 }
    );
  }

  // Corrugated bellows roof
  addPatch(
    rubberPool, segsZ, 8,
    (u, v) => {
      const z = lerp(z0, z1, u);
      const xn = v * 2 - 1;
      const inOff = evalRadiusOff(u);
      const x = xn * (halfW - 0.06);
      const y = yTop - 0.08 + (1 - xn * xn) * 0.07 + inOff * 0.7;
      return [x, y, z];
    },
    (u) => ((Math.round(u * segsZ) % 2) === 0 ? charcoal : ribDark),
    { flip: true, aoStrength: 0.30 }
  );

  // Twin steel hinge framing collars at each end of the bellows joint
  for (const zEnd of [z0 + 0.03, z1 - 0.03]) {
    addBox(steelPool, 0, yTop - 0.05, zEnd, halfW * 1.98, 0.09, 0.08, orange);
    for (const side of [-1, 1]) {
      addBox(steelPool, side * (halfW - 0.02), (yBot + yTop) * 0.5, zEnd, 0.07, yTop - yBot, 0.08, steel);
    }
  }
}

function buildWheelUnit(tirePool, rimPool, metalPool, cx, cy, cz, side, isDual = false) {
  const R = 0.50; // Exact ground contact: cy = 0.50 => minY = 0.0000
  const tireW = 0.27;
  const rubber = hexToLinear("#262422");
  const sidewall = hexToLinear("#2E2C29");
  const alloy = hexToLinear("#B8B2A8");
  const lugCol = hexToLinear("#D8914E");
  const rotorCol = hexToLinear("#6C6760");
  const caliperCol = hexToLinear("#B83B28");

  const offsets = isDual ? [0, -side * 0.31] : [0];
  for (const off of offsets) {
    const wx = cx + off;
    const hw = tireW * 0.5;
    const prof = [
      [-hw * 0.80, 0.29],
      [-hw * 0.98, 0.34],
      [-hw, 0.42],
      [-hw * 0.94, 0.485],
      [-hw * 0.72, R],
      [-hw * 0.28, R],
      [-hw * 0.16, R - 0.012],
      [0, R],
      [hw * 0.16, R - 0.012],
      [hw * 0.28, R],
      [hw * 0.72, R],
      [hw * 0.94, 0.485],
      [hw, 0.42],
      [hw * 0.98, 0.34],
      [hw * 0.80, 0.29],
    ];
    addLatheX(
      tirePool, wx, cy, cz, prof, 28,
      (seg) => (seg >= 3 && seg <= 10 ? rubber : sidewall),
      { aoStrength: 0.26 }
    );

    // Molded tread lugs on outer circumference for crisp close-up realism
    const lugs = 20;
    for (let i = 0; i < lugs; i++) {
      const a = (TAU * i) / lugs;
      const ly = cy + Math.sin(a) * (R - 0.008);
      const lz = cz + Math.cos(a) * (R - 0.008);
      if (ly < 0.02) continue; // preserve clean exact Y = 0.000 contact plane
      addBox(tirePool, wx, ly, lz, tireW * 0.62, 0.014, 0.028, shadeColor(rubber, 0.82), { yaw: 0 });
    }
  }

  // Outer sculpted aluminum alloy rim dish
  const rimProf = [
    [-side * 0.06, 0.13],
    [side * 0.04, 0.14],
    [side * 0.08, 0.22],
    [side * 0.05, 0.285],
    [side * 0.115, 0.305],
    [side * 0.125, 0.285],
  ];
  addLatheX(rimPool, cx, cy, cz, rimProf, 20, alloy, { flip: side < 0, aoStrength: 0.18 });

  // Center hubcap + 10 radial lug bolts
  addLatheX(
    rimPool, cx + side * 0.055, cy, cz,
    [
      [0, 0.09],
      [side * 0.04, 0.085],
      [side * 0.055, 0.06],
      [side * 0.058, 0.004],
    ],
    14,
    shadeColor(alloy, 0.85),
    { flip: side < 0, aoStrength: 0.14 }
  );
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10;
    const ly = cy + Math.sin(a) * 0.15;
    const lz = cz + Math.cos(a) * 0.15;
    addRod(rimPool, [cx + side * 0.065, ly, lz], [cx + side * 0.095, ly, lz], 0.014, 0.014, 6, lugCol);
  }

  // Ventilated brake rotor & terracotta caliper behind wheel hub
  const rx = cx - side * 0.18;
  addLatheX(
    metalPool, rx, cy, cz,
    [
      [-0.018, 0.11],
      [-0.018, 0.24],
      [0.018, 0.24],
      [0.018, 0.11],
    ],
    16,
    rotorCol,
    { aoStrength: 0.32 }
  );
  addBox(metalPool, rx, cy + 0.18, cz - 0.11, 0.09, 0.11, 0.08, caliperCol);
}

function buildRoofPod(fairingPool, metalPool, z0, z1, width, yBase, height, opts = {}) {
  const ivory = hexToLinear("#E8E5DF");
  const orange = hexToLinear("#FF6B00");
  const charcoal = hexToLinear("#2A2826");
  const steel = hexToLinear("#9A958E");

  addRoundedBoxZ(fairingPool, 0, yBase + height * 0.5, z0, z1, width, height, 0.09, opts.color ?? ivory, { segsZ: 2, cornerSegs: 3 });

  // Orange side fairing accent stripe
  for (const side of [-1, 1]) {
    addBox(fairingPool, side * (width * 0.5 + 0.008), yBase + height * 0.36, (z0 + z1) * 0.5, 0.02, height * 0.24, (z1 - z0) - 0.24, orange);
  }

  // Twin recessed condenser fan grilles on top if HVAC unit
  if (opts.hasFans) {
    const nFans = opts.fans ?? 2;
    for (let i = 0; i < nFans; i++) {
      const fz = lerp(z0 + 0.55, z1 - 0.55, nFans === 1 ? 0.5 : i / (nFans - 1));
      const fy = yBase + height;
      metalPool.get(64).addCylinder(0, fy - 0.01, fz, 0.34, 0.34, 0.025, 18, charcoal);
      for (let b = 0; b < 6; b++) {
        const a = (TAU * b) / 6;
        addBox(metalPool, Math.cos(a) * 0.14, fy + 0.015, fz + Math.sin(a) * 0.14, 0.26, 0.012, 0.07, steel, { yaw: -a });
      }
      metalPool.get(32).addCylinder(0, fy + 0.01, fz, 0.055, 0.055, 0.03, 10, orange);
    }
  }
}

function buildMatrixTextBars(ledPool, cx, cy, cz, width, height, facingZ, rows, cols, patternFn, colOn, colBg) {
  addBox(ledPool, cx, cy, cz, width + 0.08, height + 0.06, 0.05, colBg);
  const cellW = (width - 0.08) / cols;
  const cellH = (height - 0.04) / rows;
  const zFace = cz + facingZ * 0.028;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!patternFn(r, c)) continue;
      const px = cx - (width - 0.08) * 0.5 + (c + 0.5) * cellW;
      const py = cy + (height - 0.04) * 0.5 - (r + 0.5) * cellH;
      addBox(ledPool, px, py, zFace, cellW * 0.72, cellH * 0.72, 0.012, colOn);
    }
  }
}

function build() {
  const entry = loadQueueEntry(SHARD_ID);
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${SHARD_ID}_Root`;
  const scene = new GltfSceneBuilder(`GDL ${SHARD_ID} ${entry.title}`);

  // Materials (zero cool blue anywhere — warm Guadalajara OLED palette)
  const matBody = scene.addMaterial("BRT_Ivory_Body", { roughnessFactor: 0.34, metallicFactor: 0.08 });
  const matAccent = scene.addMaterial("BRT_Orange_Green_Trim", { roughnessFactor: 0.38, metallicFactor: 0.12 });
  const matRubber = scene.addMaterial("BRT_Rubber_Charcoal", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const matMetal = scene.addMaterial("BRT_Alloy_Steel", { roughnessFactor: 0.28, metallicFactor: 0.82 });
  const matGlass = scene.addMaterial("BRT_Tinted_Glazing", { roughnessFactor: 0.08, metallicFactor: 0.25, alphaMode: "BLEND", baseColorFactor: [0.16, 0.15, 0.14, 0.72] });
  const matLedWarm = scene.addMaterial("BRT_LED_Warm_Amber", { roughnessFactor: 0.22, metallicFactor: 0.05, emissiveFactor: [1.0, 0.52, 0.12] });
  const matLedHead = scene.addMaterial("BRT_Headlamp_Warm", { roughnessFactor: 0.15, metallicFactor: 0.05, emissiveFactor: [1.0, 0.86, 0.58] });
  const matLedTail = scene.addMaterial("BRT_Taillamp_Crimson", { roughnessFactor: 0.20, metallicFactor: 0.05, emissiveFactor: [0.85, 0.16, 0.10] });
  const matSeat = scene.addMaterial("BRT_Interior_Fabric", { roughnessFactor: 0.78, metallicFactor: 0.02 });

  const ivory = hexToLinear("#E8E5DF");
  const orange = hexToLinear("#FF6B00");
  const green = hexToLinear("#2D6A4F");
  const charcoal = hexToLinear("#2A2826");
  const amber = hexToLinear("#D8914E");
  const crimson = hexToLinear("#B83B28");
  const headWarm = hexToLinear("#FFE0A8");
  const glassTint = hexToLinear("#24211E");

  // Module longitudinal boundaries (exact 25.00m span: -12.50 to +12.50, front = +Z)
  const leadZ0 = 3.30, leadZ1 = 12.18;
  const bel1Z0 = 1.70, bel1Z1 = 3.30;
  const midZ0 = -4.20, midZ1 = 1.70;
  const bel2Z0 = -5.80, bel2Z1 = -4.20;
  const rearZ0 = -12.22, rearZ1 = -5.80;

  const halfW = 1.25;
  const yFloor = 0.36;
  const yBelt = 1.22;
  const yWinTop = 2.62;
  const yRoof = 3.04;

  // Platform BRT boarding doors (high-level left median doors + curbside right boarding doors)
  const leadDoorsL = [[5.85, 7.25], [9.55, 10.95]];
  const leadDoorsR = [[10.05, 11.15]];
  const midDoorsL = [[-2.70, -1.30]];
  const midDoorsR = [];
  const rearDoorsL = [[-10.45, -9.05]];
  const rearDoorsR = [[-10.35, -9.25]];

  // Axle Z coordinates (4 axles, exact R = 0.50m resting on Y = 0.000)
  const axleZs = [
    { z: 9.10, dual: false },
    { z: 4.55, dual: true },
    { z: -1.25, dual: true },
    { z: -8.50, dual: true },
  ];

  // Create one mesh group per required non-root part
  const partsOrder = entry.requiredParts.filter((p) => p !== rootName);
  const groups = {};
  for (const partName of partsOrder) {
    groups[partName] = scene.createMeshGroup(partName);
  }

  // 1. Lead_Module_Chassis
  {
    const g = groups.Lead_Module_Chassis;
    const pBody = createPrimPool(g, matBody, "lead_body");
    const pAcc = createPrimPool(g, matAccent, "lead_accent");
    const pDark = createPrimPool(g, matRubber, "lead_dark");
    const pMetal = createPrimPool(g, matMetal, "lead_metal");
    const pSeat = createPrimPool(g, matSeat, "lead_seat");

    buildModuleSideShell(pBody, pAcc, pDark, leadZ0, leadZ1, {
      halfW, yBot: 0.35, yBelt, yWinTop, yRoof,
      wheelZList: [9.10, 4.55],
      doorZonesL: leadDoorsL,
      doorZonesR: leadDoorsR,
    });

    // Sculpted aerodynamic rounded front nose cap (Z: 12.18 -> 12.50)
    addPatch(
      pBody, 18, 10,
      (u, v) => {
        const xn = u * 2 - 1;
        const y = lerp(0.35, yBelt + 0.04, v);
        const noseCurve = Math.cos(xn * Math.PI * 0.44) * 0.30 * Math.sin(v * Math.PI * 0.65 + 0.35);
        const x = xn * halfW;
        const z = 12.18 + noseCurve;
        return [x, y, z];
      },
      (u, v) => (v < 0.22 ? charcoal : v < 0.46 ? orange : v < 0.56 ? green : ivory),
      { aoStrength: 0.22 }
    );

    // Front brow fairing above windshield
    addPatch(
      pAcc, 16, 6,
      (u, v) => {
        const xn = u * 2 - 1;
        const y = lerp(yWinTop - 0.04, yRoof + 0.06, v);
        const z = 12.18 + Math.cos(xn * Math.PI * 0.44) * lerp(0.18, 0.02, v);
        const x = xn * (halfW - v * 0.12);
        return [x, y, z];
      },
      (u, v) => (v > 0.55 ? orange : charcoal),
      { aoStrength: 0.18 }
    );

    // Front lower bumper valance & twin tow hooks
    addRoundedBoxZ(pDark, 0, 0.48, 12.12, 12.50, 2.46, 0.26, 0.08, charcoal, { segsZ: 1, cornerSegs: 3 });
    for (const side of [-1, 1]) {
      addBox(pMetal, side * 0.62, 0.42, 12.48, 0.14, 0.06, 0.06, amber);
    }

    // Rear bulkhead of lead module facing bellows 1
    addBox(pDark, 0, (yFloor + yRoof) * 0.5, leadZ0 + 0.04, halfW * 1.92, yRoof - yFloor - 0.12, 0.08, charcoal);

    // Twin aerodynamic side-view mirrors on tubular brackets (reaching ±1.29m exactly)
    for (const side of [-1, 1]) {
      addRod(pMetal, [side * 1.18, 2.38, 11.88], [side * 1.27, 2.30, 12.18], 0.018, 0.018, 8, charcoal);
      addRod(pMetal, [side * 1.18, 1.98, 11.90], [side * 1.27, 2.02, 12.18], 0.018, 0.018, 8, charcoal);
      addRoundedBoxZ(pDark, side * 1.25, 2.15, 12.08, 12.24, 0.08, 0.36, 0.03, charcoal, { segsZ: 1, cornerSegs: 2 });
    }

    // Driver cab dashboard, steering wheel, and operator seat
    addBox(pDark, 0, 0.94, 11.65, 2.18, 0.46, 0.58, charcoal);
    addBox(pAcc, -0.58, 1.12, 11.58, 0.68, 0.18, 0.34, amber);
    // Steering column + angled wheel rim
    addRod(pMetal, [-0.58, 0.85, 11.55], [-0.58, 1.26, 11.24], 0.032, 0.028, 8, charcoal);
    for (let i = 0; i < 12; i++) {
      const a0 = (TAU * i) / 12;
      const a1 = (TAU * (i + 1)) / 12;
      addRod(
        pDark,
        [-0.58 + Math.cos(a0) * 0.19, 1.28 + Math.sin(a0) * 0.12, 11.22 + Math.sin(a0) * 0.12],
        [-0.58 + Math.cos(a1) * 0.19, 1.28 + Math.sin(a1) * 0.12, 11.22 + Math.sin(a1) * 0.12],
        0.018, 0.018, 6, charcoal
      );
    }
    // Driver seat
    addBox(pSeat, -0.58, 0.72, 10.88, 0.50, 0.12, 0.48, orange);
    addBox(pSeat, -0.58, 1.10, 10.68, 0.46, 0.68, 0.10, green);

    // Lead passenger interior
    buildInteriorSeats(pSeat, pMetal, pDark, leadZ0 + 0.1, leadZ1, yFloor, halfW, {
      isLead: true,
      doorZones: [...leadDoorsL, ...leadDoorsR],
    });
  }

  // 2. Articulated_Bellows_Or_Fuselage (Both pleated bellows + Center module body & interior)
  {
    const g = groups.Articulated_Bellows_Or_Fuselage;
    const pBody = createPrimPool(g, matBody, "center_body");
    const pAcc = createPrimPool(g, matAccent, "center_accent");
    const pDark = createPrimPool(g, matRubber, "bellows_rubber");
    const pMetal = createPrimPool(g, matMetal, "bellows_steel");
    const pSeat = createPrimPool(g, matSeat, "center_seat");

    buildBellowsAssembly(pDark, pMetal, bel1Z0, bel1Z1, { halfW: 1.23, yBot: 0.36, yTop: 2.98, pleats: 14 });
    buildBellowsAssembly(pDark, pMetal, bel2Z0, bel2Z1, { halfW: 1.23, yBot: 0.36, yTop: 2.98, pleats: 14 });

    // Center module body shell (between front and rear bellows)
    buildModuleSideShell(pBody, pAcc, pDark, midZ0, midZ1, {
      halfW, yBot: 0.35, yBelt, yWinTop, yRoof,
      wheelZList: [-1.25],
      doorZonesL: midDoorsL,
      doorZonesR: midDoorsR,
    });

    // Center module passenger interior
    buildInteriorSeats(pSeat, pMetal, pDark, midZ0 + 0.1, midZ1 - 0.1, yFloor, halfW, {
      doorZones: midDoorsL,
    });
  }

  // 3. Trailing_Module_Or_Tail
  {
    const g = groups.Trailing_Module_Or_Tail;
    const pBody = createPrimPool(g, matBody, "rear_body");
    const pAcc = createPrimPool(g, matAccent, "rear_accent");
    const pDark = createPrimPool(g, matRubber, "rear_dark");
    const pMetal = createPrimPool(g, matMetal, "rear_metal");
    const pSeat = createPrimPool(g, matSeat, "rear_seat");

    buildModuleSideShell(pBody, pAcc, pDark, rearZ0, rearZ1, {
      halfW, yBot: 0.35, yBelt, yWinTop, yRoof,
      wheelZList: [-8.50],
      doorZonesL: rearDoorsL,
      doorZonesR: rearDoorsR,
    });

    // Sculpted rear fascia cap (Z: -12.22 -> -12.50)
    addPatch(
      pBody, 16, 10,
      (u, v) => {
        const xn = u * 2 - 1;
        const y = lerp(0.35, yRoof + 0.04, v);
        const curve = Math.cos(xn * Math.PI * 0.42) * 0.24 * Math.sin(v * Math.PI * 0.72 + 0.28);
        const x = xn * lerp(halfW, halfW - 0.10, smoothstep(0.75, 1.0, v));
        return [x, y, -12.22 - curve];
      },
      (u, v) => {
        if (v < 0.18) return charcoal;
        if (v < 0.34) return orange;
        if (v < 0.42) return green;
        if (v > 0.86) return orange;
        return ivory;
      },
      { flip: true, aoStrength: 0.26 }
    );

    // Rear lower bumper & twin exhaust shrouds
    addRoundedBoxZ(pDark, 0, 0.48, -12.50, -12.16, 2.46, 0.26, 0.08, charcoal, { segsZ: 1, cornerSegs: 3 });
    for (const side of [-1, 1]) {
      addRod(pMetal, [side * 0.78, 0.40, -12.38], [side * 0.78, 0.40, -12.48], 0.045, 0.048, 10, hexToLinear("#8C8780"));
    }

    // Engine bay horizontal louvers on rear fascia
    for (let i = 0; i < 6; i++) {
      const ly = 0.68 + i * 0.085;
      addBox(pDark, 0, ly, -12.44, 1.38, 0.036, 0.06, charcoal);
    }

    // Trailing module passenger interior
    buildInteriorSeats(pSeat, pMetal, pDark, rearZ0 + 0.75, rearZ1 - 0.1, yFloor, halfW, {
      doorZones: [...rearDoorsL, ...rearDoorsR],
    });
  }

  // 4. Bogies_Wheels_Or_Skids (4 axles, 8 wheel positions, dual rear tires on axles 2–4, exact minY = 0.000)
  {
    const g = groups.Bogies_Wheels_Or_Skids;
    const pTire = createPrimPool(g, matRubber, "wheel_tires");
    const pRim = createPrimPool(g, matMetal, "wheel_rims");
    const pMetal = createPrimPool(g, matMetal, "axle_hardware");
    const pDark = createPrimPool(g, matRubber, "chassis_rails");

    // Longitudinal chassis I-beam rails per module
    const spans = [[leadZ0, leadZ1 - 0.3], [midZ0, midZ1], [rearZ0 + 0.4, rearZ1]];
    for (const [za, zb] of spans) {
      for (const side of [-1, 1]) {
        addBox(pDark, side * 0.56, 0.42, (za + zb) * 0.5, 0.14, 0.18, zb - za, charcoal);
      }
    }

    for (const ax of axleZs) {
      // Axle beam housing
      addRod(pMetal, [-1.05, 0.50, ax.z], [1.05, 0.50, ax.z], 0.085, 0.085, 12, shadeColor(charcoal, 0.90));
      // Differential pumpkin on drive axles
      if (ax.dual) {
        pMetal.get(40).addCylinder(0, 0.36, ax.z, 0.18, 0.18, 0.28, 12, shadeColor(charcoal, 0.85));
      }
      // Twin pneumatic air suspension bellows + shock absorbers
      for (const side of [-1, 1]) {
        pDark.get(32).addCylinder(side * 0.62, 0.52, ax.z + 0.18, 0.11, 0.11, 0.24, 10, charcoal);
        pDark.get(32).addCylinder(side * 0.62, 0.52, ax.z - 0.18, 0.11, 0.11, 0.24, 10, charcoal);
        addRod(pMetal, [side * 0.72, 0.50, ax.z], [side * 0.72, 0.82, ax.z], 0.032, 0.032, 8, amber);
        // Wheel hub & tire resting strictly at Y = 0.000
        buildWheelUnit(pTire, pRim, pMetal, side * 1.10, 0.50, ax.z, side, ax.dual);
      }
    }
  }

  // 5. Cabin_Glazing_And_Doors
  {
    const g = groups.Cabin_Glazing_And_Doors;
    const pGlass = createPrimPool(g, matGlass, "cabin_glass");
    const pFrame = createPrimPool(g, matRubber, "window_frames");

    // Panoramic curved raked front windshield
    addPatch(
      pGlass, 16, 6,
      (u, v) => {
        const xn = u * 2 - 1;
        const y = lerp(yBelt + 0.02, yWinTop - 0.02, v);
        const z = 12.20 + Math.cos(xn * Math.PI * 0.44) * lerp(0.27, 0.16, v);
        return [xn * (halfW - 0.04), y, z];
      },
      glassTint,
      { aoStrength: 0.10 }
    );
    // Dual articulated windshield wiper arms & blades
    for (const wx of [-0.46, 0.46]) {
      addRod(pFrame, [wx, yBelt + 0.04, 12.46], [wx + 0.26, yBelt + 0.62, 12.39], 0.014, 0.010, 6, charcoal);
      addRod(pFrame, [wx + 0.12, yBelt + 0.26, 12.44], [wx + 0.42, yBelt + 0.90, 12.34], 0.012, 0.010, 6, charcoal);
    }

    // Side glazing + full-height boarding doors for all 3 modules
    buildModuleGlazing(pGlass, pFrame, leadZ0, leadZ1, { halfW, yBelt, yWinTop, doorZonesL: leadDoorsL, doorZonesR: leadDoorsR });
    buildModuleGlazing(pGlass, pFrame, midZ0, midZ1, { halfW, yBelt, yWinTop, doorZonesL: midDoorsL, doorZonesR: midDoorsR });
    buildModuleGlazing(pGlass, pFrame, rearZ0, rearZ1, { halfW, yBelt, yWinTop, doorZonesL: rearDoorsL, doorZonesR: rearDoorsR });

    // Rear panoramic window recess
    addBox(pGlass, 0, 2.08, -12.42, 1.94, 0.88, 0.04, glassTint);
    addBox(pFrame, 0, 2.54, -12.41, 2.02, 0.06, 0.06, charcoal);
    addBox(pFrame, 0, 1.62, -12.41, 2.02, 0.06, 0.06, charcoal);
  }

  // 6. Roof_Pantograph_Rotors_Or_HVAC (Sleek aerodynamic BRT roof fairings, 3 HVAC units, CNG pods, hatches)
  {
    const g = groups.Roof_Pantograph_Rotors_Or_HVAC;
    const pFair = createPrimPool(g, matBody, "roof_fairings");
    const pAcc = createPrimPool(g, matAccent, "roof_accents");
    const pMetal = createPrimPool(g, matMetal, "roof_hardware");
    const pDark = createPrimPool(g, matRubber, "roof_vents");

    // Lead module HVAC + CNG battery shroud
    buildRoofPod(pFair, pMetal, 8.20, 10.95, 1.98, 3.04, 0.28, { hasFans: true, fans: 2, color: ivory });
    buildRoofPod(pAcc, pMetal, 4.30, 7.60, 1.88, 3.04, 0.24, { hasFans: false, color: orange });

    // Center module low-profile HVAC unit
    buildRoofPod(pFair, pMetal, -2.90, 0.55, 1.96, 3.04, 0.27, { hasFans: true, fans: 2, color: ivory });

    // Trailing module HVAC + rear cooling shroud
    buildRoofPod(pFair, pMetal, -10.80, -7.20, 1.98, 3.04, 0.28, { hasFans: true, fans: 2, color: ivory });

    // Side roof aerodynamic fairing rails running cleanly along each module
    for (const [za, zb] of [[leadZ0 + 0.1, leadZ1 - 0.5], [midZ0 + 0.1, midZ1 - 0.1], [rearZ0 + 0.5, rearZ1 - 0.1]]) {
      for (const side of [-1, 1]) {
        addBox(pAcc, side * 1.06, 3.12, (za + zb) * 0.5, 0.08, 0.16, zb - za, orange);
      }
    }

    // Emergency roof escape hatches (4 across the 3 modules)
    for (const hz of [11.35, 3.85, 1.05, -6.50]) {
      addBox(pDark, 0, 3.11, hz, 0.72, 0.05, 0.72, charcoal);
      addBox(pFair, 0, 3.145, hz, 0.64, 0.025, 0.64, ivory);
      addBox(pAcc, 0, 3.165, hz, 0.22, 0.015, 0.06, orange);
    }

    // GPS dome & twin flexible roof whip antennas
    pMetal.get(36).addCylinder(0, 3.06, 11.78, 0.11, 0.09, 0.06, 14, charcoal);
    addRod(pMetal, [0.42, 3.08, 11.60], [0.42, 3.31, 11.55], 0.009, 0.005, 6, charcoal);
    addRod(pMetal, [-0.42, 3.08, -11.40], [-0.42, 3.31, -11.45], 0.009, 0.005, 6, charcoal);
  }

  // 7. LED_Destination_And_Lamps (Warm Zero-Blue OLED amber LED boards, headlamps, DRLs, tail lights, markers)
  {
    const g = groups.LED_Destination_And_Lamps;
    const pAmber = createPrimPool(g, matLedWarm, "led_amber_boards");
    const pHead = createPrimPool(g, matLedHead, "led_headlamps");
    const pTail = createPrimPool(g, matLedTail, "led_taillamps");
    const pDark = createPrimPool(g, matRubber, "lamp_housings");

    // Front header warm amber dot-matrix LED destination sign ("T01 PERIFERICO")
    buildMatrixTextBars(
      pAmber, 0, 2.81, 12.28, 1.56, 0.24, 1, 5, 28,
      (r, c) => {
        if (c < 3) return r === 0 || c === 1; // T
        if (c >= 4 && c <= 6) return (r === 0 || r === 4 || c === 4 || c === 6); // 0
        if (c === 8) return true; // 1
        if (c >= 11 && c <= 26) return ((r === 1 || r === 3) && (c % 2 === 1)) || (r === 2 && (c % 3 !== 0));
        return false;
      },
      amber, charcoal
    );

    // Side route LED indicator boards on left & right of lead module
    for (const side of [-1, 1]) {
      addBox(pDark, side * (halfW - 0.01), 2.79, 10.25, 0.04, 0.22, 0.88, charcoal);
      addBox(pAmber, side * (halfW + 0.012), 2.79, 10.25, 0.015, 0.14, 0.72, orange);
    }

    // Rear header LED route number panel ("T01")
    buildMatrixTextBars(
      pAmber, 0, 2.78, -12.34, 0.76, 0.24, -1, 5, 13,
      (r, c) => {
        if (c <= 2) return r === 0 || c === 1;
        if (c >= 5 && c <= 7) return (r === 0 || r === 4 || c === 5 || c === 7);
        if (c >= 10 && c <= 11) return c === 10;
        return false;
      },
      amber, charcoal
    );

    // Front projector headlamps + warm DRL eyebrows + fog lamps
    for (const side of [-1, 1]) {
      addRoundedBoxZ(pDark, side * 0.90, 0.74, 12.22, 12.44, 0.42, 0.18, 0.04, charcoal, { segsZ: 1, cornerSegs: 2 });
      addBox(pHead, side * 0.86, 0.74, 12.445, 0.26, 0.10, 0.02, headWarm);
      addBox(pAmber, side * 0.90, 0.85, 12.435, 0.36, 0.032, 0.02, orange);
      addBox(pHead, side * 0.96, 0.47, 12.485, 0.12, 0.06, 0.02, headWarm);
    }

    // Rear vertical LED tail-lamp stacks + high-mount stop bar
    for (const side of [-1, 1]) {
      addBox(pDark, side * 1.06, 1.18, -12.38, 0.16, 0.74, 0.08, charcoal);
      addBox(pTail, side * 1.06, 1.32, -12.425, 0.10, 0.28, 0.02, crimson);
      addBox(pAmber, side * 1.06, 1.06, -12.425, 0.10, 0.14, 0.02, orange);
      addBox(pHead, side * 1.06, 0.90, -12.425, 0.10, 0.08, 0.02, headWarm);
    }
    addBox(pTail, 0, 2.94, -12.29, 0.72, 0.055, 0.04, crimson);

    // Side amber roof & skirt clearance marker lights running full 25 m length
    for (const side of [-1, 1]) {
      for (const mz of [-11.8, -8.5, -5.0, -2.5, 0.6, 2.5, 5.2, 8.2, 11.4]) {
        addBox(pAmber, side * (halfW - 0.02), 2.92, mz, 0.025, 0.045, 0.11, amber);
        if (Math.abs(mz - 9.1) > 0.7 && Math.abs(mz - 4.55) > 0.7 && Math.abs(mz + 1.25) > 0.7 && Math.abs(mz + 8.5) > 0.7) {
          addBox(pAmber, side * (halfW + 0.008), 0.50, mz, 0.02, 0.042, 0.10, orange);
        }
      }
    }
  }

  // Register named child nodes once, then register root node once with extras
  const childIndices = [];
  for (const partName of partsOrder) {
    const idx = scene.addNode({
      name: partName,
      mesh: groups[partName].index,
    });
    childIndices.push(idx);
  }

  scene.addNode({
    name: rootName,
    children: childIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const outGlbPath = path.resolve(__dirname, entry.glbFile);
  const info = scene.writeGlb(outGlbPath);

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
    parts: [rootName, ...partsOrder],
    stats: {
      bytes: info.bytes,
      kb: Number((info.bytes / 1024).toFixed(2)),
      vertices: info.vertices,
      triangles: info.triangles,
      nodes: info.nodes,
      meshes: info.meshes,
      materials: info.materials,
      bboxMin: info.bboxMin,
      bboxMax: info.bboxMax,
    },
  };

  fs.writeFileSync(path.resolve(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.id}: ${info.triangles} tris, ${(info.bytes / 1024).toFixed(2)} KB, minY=${info.bboxMin[1]}, maxY=${info.bboxMax[1]}`);
}

build();
