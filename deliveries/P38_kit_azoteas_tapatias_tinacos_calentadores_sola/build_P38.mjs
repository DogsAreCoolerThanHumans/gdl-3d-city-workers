#!/usr/bin/env node
/**
 * Wave-5 Props Kitbash Shard Builder: P38
 * Kit Azoteas Tapatias: Tinacos, Calentadores Solares y HVAC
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
const SHARD_ID = "P38";
const BUILDER_NAME = "build_P38.mjs";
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

function aoShade(rgba, y, ny, groundY = 0.0, aoStrength = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const groundFade = (1.0 - aoStrength) + aoStrength * (1.0 - Math.exp(-h / 2.2));
  const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(groundFade * dirShade * extra, 0.28, 1.06));
}

/**
 * Adds a capped cylinder between arbitrary 3D points p0 -> p1 with guaranteed outward normals.
 */
function addSegmentCyl(pool, p0, p1, r0, r1, segs, rgba, opts = {}) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) return;

  const ax = dx / len;
  const ay = dy / len;
  const az = dz / len;
  const ref = Math.abs(ay) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const [ux, uy, uz] = norm3(...cross3(ref[0], ref[1], ref[2], ax, ay, az));
  const [vx, vy, vz] = norm3(...cross3(ax, ay, az, ux, uy, uz));

  const nSeg = Math.max(4, segs);
  const cap0 = opts.cap0 ?? true;
  const cap1 = opts.cap1 ?? true;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.32;
  const extra = opts.extraAO ?? 1.0;

  const needed = (nSeg + 1) * 2 + (cap0 ? nSeg + 2 : 0) + (cap1 ? nSeg + 2 : 0);
  const mb = pool.get(needed);

  const s0 = mb.vertexCount;
  const dr = r1 - r0;
  const slopeLen = Math.hypot(len, dr) || 1;
  const nRad = len / slopeLen;
  const nAx = -dr / slopeLen;

  for (let i = 0; i <= nSeg; i++) {
    const a = (TAU * i) / nSeg;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rx = ux * ca + vx * sa;
    const ry = uy * ca + vy * sa;
    const rz = uz * ca + vz * sa;
    const [nx, ny, nz] = norm3(rx * nRad + ax * nAx, ry * nRad + ay * nAx, rz * nRad + az * nAx);
    const x = p0[0] + rx * r0;
    const y = p0[1] + ry * r0;
    const z = p0[2] + rz * r0;
    mb.addVertex(x, y, z, nx, ny, nz, (i / nSeg) * 2.0, 0.0, aoShade(rgba, y, ny, groundY, aoStr, extra));
  }
  const s1 = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
    const a = (TAU * i) / nSeg;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rx = ux * ca + vx * sa;
    const ry = uy * ca + vy * sa;
    const rz = uz * ca + vz * sa;
    const [nx, ny, nz] = norm3(rx * nRad + ax * nAx, ry * nRad + ay * nAx, rz * nRad + az * nAx);
    const x = p1[0] + rx * r1;
    const y = p1[1] + ry * r1;
    const z = p1[2] + rz * r1;
    mb.addVertex(x, y, z, nx, ny, nz, (i / nSeg) * 2.0, len * 0.6, aoShade(rgba, y, ny, groundY, aoStr, extra));
  }

  for (let i = 0; i < nSeg; i++) {
    mb.addQuad(s0 + i, s1 + i, s1 + i + 1, s0 + i + 1);
  }

  if (cap0 && r0 > 1e-5) {
    const cIdx = mb.addVertex(p0[0], p0[1], p0[2], -ax, -ay, -az, 0.5, 0.5, aoShade(rgba, p0[1], -ay, groundY, aoStr, extra));
    const rim = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = p0[0] + (ux * ca + vx * sa) * r0;
      const y = p0[1] + (uy * ca + vy * sa) * r0;
      const z = p0[2] + (uz * ca + vz * sa) * r0;
      mb.addVertex(x, y, z, -ax, -ay, -az, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, aoShade(rgba, y, -ay, groundY, aoStr, extra));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(cIdx, rim + i, rim + i + 1);
    }
  }

  if (cap1 && r1 > 1e-5) {
    const cIdx = mb.addVertex(p1[0], p1[1], p1[2], ax, ay, az, 0.5, 0.5, aoShade(rgba, p1[1], ay, groundY, aoStr, extra));
    const rim = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = p1[0] + (ux * ca + vx * sa) * r1;
      const y = p1[1] + (uy * ca + vy * sa) * r1;
      const z = p1[2] + (uz * ca + vz * sa) * r1;
      mb.addVertex(x, y, z, ax, ay, az, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, aoShade(rgba, y, ay, groundY, aoStr, extra));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(cIdx, rim + i + 1, rim + i);
    }
  }
}

/**
 * Adds a horizontal/tilted strut box between p0 and p1 with square cross-section w x h.
 */
function addStrutBox(pool, p0, p1, w, h, rgba, opts = {}) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) return;

  const ax = dx / len;
  const ay = dy / len;
  const az = dz / len;
  const ref = Math.abs(ay) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const [ux, uy, uz] = norm3(...cross3(ref[0], ref[1], ref[2], ax, ay, az));
  const [vx, vy, vz] = norm3(...cross3(ax, ay, az, ux, uy, uz));

  const hw = w * 0.5;
  const hh = h * 0.5;
  const pt = (base, su, sv) => [
    base[0] + ux * su + vx * sv,
    base[1] + uy * su + vy * sv,
    base[2] + uz * su + vz * sv,
  ];

  const a00 = pt(p0, -hw, -hh);
  const a10 = pt(p0, hw, -hh);
  const a11 = pt(p0, hw, hh);
  const a01 = pt(p0, -hw, hh);
  const b00 = pt(p1, -hw, -hh);
  const b10 = pt(p1, hw, -hh);
  const b11 = pt(p1, hw, hh);
  const b01 = pt(p1, -hw, hh);

  const mb = pool.get(28);
  mb.addFlatQuad(a00, b00, b10, a10, rgba, opts);
  mb.addFlatQuad(a10, b10, b11, a11, rgba, opts);
  mb.addFlatQuad(a11, b11, b01, a01, rgba, opts);
  mb.addFlatQuad(a01, b01, b00, a00, rgba, opts);
  mb.addFlatQuad(a01, a00, a10, a11, rgba, opts);
  mb.addFlatQuad(b11, b10, b00, b01, rgba, opts);
}

/**
 * Adds a vertical toroid/ring lying flat in XZ or upright in XY/ZY plane.
 */
function addUprightRing(pool, cx, cy, cz, rMaj, rMin, majSegs, minSegs, axis, rgba, opts = {}) {
  const needed = (majSegs + 1) * (minSegs + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.3;

  const baseIdx = mb.vertexCount;
  for (let i = 0; i <= majSegs; i++) {
    const u = (TAU * i) / majSegs;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    for (let j = 0; j <= minSegs; j++) {
      const v = (TAU * j) / minSegs;
      const cv = Math.cos(v);
      const sv = Math.sin(v);
      const rad = rMaj + rMin * cv;
      let px, py, pz, nx, ny, nz;
      if (axis === "y") {
        px = cx + rad * cu;
        py = cy + rMin * sv;
        pz = cz + rad * su;
        nx = cv * cu;
        ny = sv;
        nz = cv * su;
      } else if (axis === "z") {
        px = cx + rad * cu;
        py = cy + rad * su;
        pz = cz + rMin * sv;
        nx = cv * cu;
        ny = cv * su;
        nz = sv;
      } else {
        px = cx + rMin * sv;
        py = cy + rad * su;
        pz = cz + rad * cu;
        nx = sv;
        ny = cv * su;
        nz = cv * cu;
      }
      mb.addVertex(px, py, pz, nx, ny, nz, i / majSegs, j / minSegs, aoShade(rgba, py, ny, groundY, aoStr));
    }
  }
  const stride = minSegs + 1;
  for (let i = 0; i < majSegs; i++) {
    for (let j = 0; j < minSegs; j++) {
      const a = baseIdx + i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      mb.addQuad(a, b, c, d);
    }
  }
}

/**
 * Adds a smooth tilted ribbed cylinder (for horizontal solar heater tank & end caps).
 */
function addTiltedLatheAlongX(pool, cx, cy, cz, profile, segs, rgba, opts = {}) {
  const nSeg = Math.max(8, segs);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  for (let s = 0; s < profile.length - 1; s++) {
    const [x0, r0] = profile[s];
    const [x1, r1] = profile[s + 1];
    if (Math.abs(x1 - x0) < 1e-5 && Math.abs(r1 - r0) < 1e-5) continue;
    const dx = x1 - x0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr) || 1;
    const nxAxial = -dr / segLen;
    const nrRadial = dx / segLen;

    const mb = pool.get((nSeg + 1) * 2);
    const v0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = cx + x0;
      const py = cy + r0 * ca;
      const pz = cz + r0 * sa;
      const [nx, ny, nz] = norm3(nxAxial, nrRadial * ca, nrRadial * sa);
      mb.addVertex(px, py, pz, nx, ny, nz, i / nSeg, s * 0.25, aoShade(rgba, py, ny, groundY, aoStr));
    }
    const v1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = cx + x1;
      const py = cy + r1 * ca;
      const pz = cz + r1 * sa;
      const [nx, ny, nz] = norm3(nxAxial, nrRadial * ca, nrRadial * sa);
      mb.addVertex(px, py, pz, nx, ny, nz, i / nSeg, (s + 1) * 0.25, aoShade(rgba, py, ny, groundY, aoStr));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addQuad(v0 + i, v0 + i + 1, v1 + i + 1, v1 + i);
    }
  }
}

/**
 * Adds a beveled concrete curb slab resting from y0 to y0+h.
 */
function addBeveledPlinth(pool, cx, y0, cz, sx, h, sz, bevel, rgba, opts = {}) {
  const mb = pool.get(64);
  const hx = sx * 0.5;
  const hz = sz * 0.5;
  const b = Math.min(bevel, hx * 0.2, hz * 0.2, h * 0.45);
  const yMid = y0 + h - b;
  const yTop = y0 + h;

  mb.addBox(cx, y0 + (h - b) * 0.5, cz, sx, h - b, sz, rgba, opts);
  // Top face
  mb.addFlatQuad(
    [cx - hx + b, yTop, cz + hz - b],
    [cx + hx - b, yTop, cz + hz - b],
    [cx + hx - b, yTop, cz - hz + b],
    [cx - hx + b, yTop, cz - hz + b],
    rgba,
    opts
  );
  // Four beveled edges
  mb.addFlatQuad(
    [cx - hx, yMid, cz + hz],
    [cx + hx, yMid, cz + hz],
    [cx + hx - b, yTop, cz + hz - b],
    [cx - hx + b, yTop, cz + hz - b],
    rgba,
    opts
  );
  mb.addFlatQuad(
    [cx + hx, yMid, cz - hz],
    [cx - hx, yMid, cz - hz],
    [cx - hx + b, yTop, cz - hz + b],
    [cx + hx - b, yTop, cz - hz + b],
    rgba,
    opts
  );
  mb.addFlatQuad(
    [cx + hx, yMid, cz + hz],
    [cx + hx, yMid, cz - hz],
    [cx + hx - b, yTop, cz - hz + b],
    [cx + hx - b, yTop, cz + hz - b],
    rgba,
    opts
  );
  mb.addFlatQuad(
    [cx - hx, yMid, cz - hz],
    [cx - hx, yMid, cz + hz],
    [cx - hx + b, yTop, cz + hz - b],
    [cx - hx - (-b), yTop, cz - hz + b],
    rgba,
    opts
  );
}

/**
 * Adds a rotomolded ribbed Tinaco Tapatio (water tank) with vented screw-on lid & lugs.
 */
function addRibbedTinaco(poolBody, poolDark, poolMetal, cx, y0, cz, radius, height, bodyCol, lidCol, segs = 28) {
  const r = radius;
  const h = height;
  const profile = [
    [0.0, 0.0],
    [r * 0.94, 0.0],
    [r * 0.99, h * 0.03],
    [r * 0.99, h * 0.14],
    [r * 1.03, h * 0.16],
    [r * 1.03, h * 0.21],
    [r * 0.985, h * 0.23],
    [r * 0.985, h * 0.34],
    [r * 1.035, h * 0.36],
    [r * 1.035, h * 0.42],
    [r * 0.98, h * 0.44],
    [r * 0.98, h * 0.56],
    [r * 1.035, h * 0.58],
    [r * 1.035, h * 0.64],
    [r * 0.975, h * 0.66],
    [r * 0.975, h * 0.76],
    [r * 0.92, h * 0.83],
    [r * 0.78, h * 0.89],
    [r * 0.48, h * 0.93],
    [r * 0.36, h * 0.945],
    [r * 0.36, h * 0.99],
    [r * 0.31, h * 0.99],
  ];
  poolBody.get(profile.length * (segs + 1) * 2).addLathe(cx, y0, cz, profile, segs, bodyCol, { groundY: y0, aoStrength: 0.36 });

  // Vertical reinforcing flutes around lower/mid barrel
  const fluteCount = 12;
  for (let i = 0; i < fluteCount; i++) {
    const a = (TAU * i) / fluteCount;
    const fx = cx + Math.cos(a) * r * 0.995;
    const fz = cz + Math.sin(a) * r * 0.995;
    addSegmentCyl(poolBody, [fx, y0 + h * 0.08, fz], [fx, y0 + h * 0.72, fz], 0.022, 0.022, 6, shadeColor(bodyCol, 0.94), { groundY: y0 });
  }

  // Molded brand band ring around middle
  poolDark.get(segs * 10).addRing(cx, y0 + h * 0.46, cz, r * 0.99, r * 1.028, h * 0.075, segs, lidCol, { groundY: y0 });

  // Screw-on lid with raised grip ribs & locking tab
  const lidProfile = [
    [r * 0.32, h * 0.96],
    [r * 0.39, h * 0.96],
    [r * 0.40, h * 1.015],
    [r * 0.38, h * 1.035],
    [r * 0.24, h * 1.052],
    [r * 0.08, h * 1.058],
    [0.0, h * 1.058],
  ];
  poolDark.get(lidProfile.length * (segs + 1) * 2).addLathe(cx, y0, cz, lidProfile, 22, lidCol, { groundY: y0, aoStrength: 0.28 });

  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    const px = cx + Math.cos(a) * r * 0.39;
    const pz = cz + Math.sin(a) * r * 0.39;
    poolDark.get(28).addBox(px, y0 + h * 0.998, pz, 0.045, 0.055, 0.045, shadeColor(lidCol, 0.85), { yaw: -a, groundY: y0 });
  }

  // Bulkhead inlet/outlet flange on +Z and +X sides
  addSegmentCyl(poolMetal, [cx, y0 + h * 0.12, cz + r * 0.92], [cx, y0 + h * 0.12, cz + r * 1.08], 0.055, 0.045, 10, shadeColor(lidCol, 0.9), { groundY: y0 });
  addSegmentCyl(poolMetal, [cx + r * 0.84, y0 + h * 0.78, cz], [cx + r * 1.01, y0 + h * 0.78, cz], 0.036, 0.032, 10, shadeColor(lidCol, 0.9), { groundY: y0 });

  // Breather vent gooseneck on tank shoulder
  const bx = cx - r * 0.56;
  const bz = cz - r * 0.22;
  const ventPts = [
    [bx, y0 + h * 0.87, bz],
    [bx, y0 + h * 1.08, bz],
    [bx - 0.04, y0 + h * 1.13, bz],
    [bx - 0.10, y0 + h * 1.11, bz],
    [bx - 0.11, y0 + h * 1.04, bz],
  ];
  poolMetal.get(180).addTube(ventPts, 0.018, 8, shadeColor(bodyCol, 0.88), { groundY: y0 });
}

/**
 * Adds a complete evacuated-tube solar water heater facing +Z (South in Guadalajara).
 */
function addSolarHeater(pools, cx, y0, cz, tubeCount, tubeLen, tankR, cols, opts = {}) {
  const { frame, tank, glass, copper, rubber, accent, metal } = pools;
  const tiltDeg = opts.tiltDeg ?? 21.0;
  const tilt = (tiltDeg * Math.PI) / 180;
  const spacing = opts.spacing ?? 0.115;
  const width = (tubeCount - 1) * spacing + 0.34;
  const hw = width * 0.5;
  const tankY = y0 + 1.48 + (opts.extraHeight ?? 0);
  const tankZ = cz - 0.68;
  const footFrontZ = cz + Math.cos(tilt) * tubeLen - 0.55;
  const footBackZ = tankZ - 0.28;
  const footFrontY = tankY - Math.sin(tilt) * tubeLen - 0.08;

  // Rear & front A-frame truss legs at left, right, and center
  const legXs = tubeCount >= 16 ? [cx - hw + 0.08, cx, cx + hw - 0.08] : [cx - hw + 0.08, cx + hw - 0.08];
  for (const lx of legXs) {
    // Foot base pads
    frame.get(28).addBox(lx, y0 + 0.025, footBackZ, 0.16, 0.05, 0.16, cols.darkSteel, { groundY: y0 });
    frame.get(28).addBox(lx, y0 + 0.025, footFrontZ, 0.16, 0.05, 0.16, cols.darkSteel, { groundY: y0 });
    // Vertical rear post to tank cradle
    addStrutBox(frame, [lx, y0 + 0.04, footBackZ], [lx, tankY - tankR * 0.72, tankZ], 0.048, 0.048, cols.steel, { groundY: y0 });
    // Front tilted chord (supports bottom tube cradle)
    addStrutBox(frame, [lx, y0 + 0.04, footFrontZ], [lx, tankY - tankR * 0.65, tankZ + 0.08], 0.048, 0.048, cols.steel, { groundY: y0 });
    // Front short vertical post to bottom rail
    addStrutBox(frame, [lx, y0 + 0.04, footFrontZ], [lx, Math.max(y0 + 0.18, footFrontY), footFrontZ], 0.044, 0.044, cols.steel, { groundY: y0 });
    // Horizontal bottom tie
    addStrutBox(frame, [lx, y0 + 0.07, footBackZ], [lx, y0 + 0.07, footFrontZ], 0.04, 0.04, cols.steel, { groundY: y0 });
    // Diagonal brace
    addStrutBox(frame, [lx, y0 + 0.07, footBackZ], [lx, Math.max(y0 + 0.25, footFrontY + 0.22), (footBackZ + footFrontZ) * 0.52], 0.032, 0.032, cols.emerald, { groundY: y0 });
    // Tank cradle saddle
    addUprightRing(frame, lx, tankY, tankZ, tankR + 0.012, 0.018, 16, 6, "x", cols.darkSteel, { groundY: y0 });
  }

  // Cross X-bracing between outer legs
  const lx0 = legXs[0];
  const lx1 = legXs[legXs.length - 1];
  addStrutBox(frame, [lx0, y0 + 0.12, footBackZ], [lx1, tankY - tankR - 0.12, tankZ - 0.06], 0.026, 0.026, cols.emerald, { groundY: y0 });
  addStrutBox(frame, [lx1, y0 + 0.12, footBackZ], [lx0, tankY - tankR - 0.12, tankZ - 0.06], 0.026, 0.026, cols.emerald, { groundY: y0 });

  // Horizontal bottom tube manifold rail & cup holders
  const railZ = tankZ + Math.cos(tilt) * tubeLen;
  const railY = tankY - Math.sin(tilt) * tubeLen;
  addStrutBox(frame, [cx - hw, railY - 0.03, railZ], [cx + hw, railY - 0.03, railZ], 0.075, 0.06, cols.emerald, { groundY: y0 });
  // Reflective backing plate just underneath tubes
  const backPts = [
    [cx - hw + 0.06, tankY - 0.10, tankZ + 0.08],
    [cx + hw - 0.06, tankY - 0.10, tankZ + 0.08],
    [cx + hw - 0.06, railY - 0.02, railZ - 0.04],
    [cx - hw + 0.06, railY - 0.02, railZ - 0.04],
  ];
  metal.get(8).addFlatQuad(backPts[0], backPts[1], backPts[2], backPts[3], cols.aluminum, { groundY: y0 });

  // Insulated horizontal cylindrical tank
  const thw = hw + 0.04;
  const tankProfile = [
    [-thw - 0.05, 0.0],
    [-thw - 0.04, tankR * 0.68],
    [-thw, tankR * 0.96],
    [-thw + 0.05, tankR],
    [0.0, tankR],
    [thw - 0.05, tankR],
    [thw, tankR * 0.96],
    [thw + 0.04, tankR * 0.68],
    [thw + 0.05, 0.0],
  ];
  addTiltedLatheAlongX(tank, cx, tankY, tankZ, tankProfile, 26, cols.tankBody, { groundY: y0 });

  // Decorative brand/seam rings on tank
  addUprightRing(accent, cx - thw * 0.62, tankY, tankZ, tankR + 0.005, 0.012, 24, 6, "x", cols.emerald, { groundY: y0 });
  addUprightRing(accent, cx + thw * 0.62, tankY, tankZ, tankR + 0.005, 0.012, 24, 6, "x", cols.orange, { groundY: y0 });

  // Breather vent stack on top of tank
  addSegmentCyl(metal, [cx + thw * 0.25, tankY + tankR * 0.92, tankZ], [cx + thw * 0.25, tankY + tankR + 0.42, tankZ], 0.022, 0.02, 10, cols.copper, { groundY: y0 });
  addSegmentCyl(rubber, [cx + thw * 0.25, tankY + tankR + 0.41, tankZ], [cx + thw * 0.25, tankY + tankR + 0.46, tankZ], 0.028, 0.026, 10, cols.orange, { groundY: y0 });

  // Evacuated borosilicate dark-bronze glass tubes with silicone dust rings & copper tips
  for (let i = 0; i < tubeCount; i++) {
    const tx = cx - ((tubeCount - 1) * spacing) * 0.5 + i * spacing;
    const topP = [tx, tankY - tankR * 0.42, tankZ + tankR * 0.52];
    const botP = [tx, railY + 0.02, railZ - 0.02];
    // Outer dark bronze-obsidian evacuated tube (ZERO blue!)
    addSegmentCyl(glass, topP, botP, 0.032, 0.032, 10, cols.solarGlass, { groundY: y0, aoStrength: 0.18 });
    // Subtle inner copper heat-pipe glow stripe near top collar
    const midTop = [
      topP[0],
      topP[1] + (botP[1] - topP[1]) * 0.14,
      topP[2] + (botP[2] - topP[2]) * 0.14,
    ];
    addSegmentCyl(copper, topP, midTop, 0.0345, 0.0345, 10, cols.copper, { groundY: y0 });
    // Silicone dust boot ring at tank entry
    addSegmentCyl(rubber, [topP[0], topP[1] + 0.02, topP[2] - 0.02], [topP[0], topP[1] - 0.03, topP[2] + 0.03], 0.042, 0.042, 10, cols.rubber, { groundY: y0 });
    // Bottom protective cup seat
    addSegmentCyl(rubber, botP, [botP[0], botP[1] - 0.045, botP[2] + 0.04], 0.041, 0.038, 10, cols.darkSteel, { groundY: y0 });
  }

  // Side copper cold-in / hot-out plumbing loops down to plinth
  const inX = cx - thw - 0.06;
  const outX = cx + thw + 0.06;
  copper.get(220).addTube(
    [[inX + 0.04, tankY - 0.08, tankZ], [inX - 0.12, tankY - 0.08, tankZ], [inX - 0.12, y0 + 0.08, tankZ], [inX - 0.12, y0 + 0.08, tankZ + 0.45]],
    0.022, 8, cols.copper, { groundY: y0 }
  );
  copper.get(220).addTube(
    [[outX - 0.04, tankY + 0.06, tankZ], [outX + 0.14, tankY + 0.06, tankZ], [outX + 0.14, y0 + 0.08, tankZ], [outX + 0.14, y0 + 0.08, tankZ + 0.45]],
    0.022, 8, cols.orange, { groundY: y0 }
  );

  // Optional pressurized expansion tank on corner variant
  if (opts.expansionTank) {
    addSegmentCyl(tank, [cx - hw * 0.55, tankY + tankR + 0.18, tankZ], [cx + hw * 0.15, tankY + tankR + 0.18, tankZ], 0.14, 0.14, 18, cols.aluminum, { groundY: y0 });
    addSegmentCyl(metal, [cx - hw * 0.35, tankY + tankR * 0.85, tankZ], [cx - hw * 0.35, tankY + tankR + 0.08, tankZ], 0.025, 0.025, 8, cols.copper, { groundY: y0 });
    addSegmentCyl(metal, [cx - hw * 0.05, tankY + tankR * 0.85, tankZ], [cx - hw * 0.05, tankY + tankR + 0.08, tankZ], 0.025, 0.025, 8, cols.copper, { groundY: y0 });
  }
}

/**
 * Adds a commercial dual-fan rooftop HVAC condenser / package unit.
 */
function addCommercialHvac(pools, cx, y0, cz, sx, sy, sz, cols) {
  const { body, dark, metal, copper, accent } = pools;
  // Rubber anti-vibration skid rails
  const railZOff = sz * 0.36;
  for (const rz of [cz - railZOff, cz + railZOff]) {
    dark.get(28).addBox(cx, y0 + 0.06, rz, sx + 0.16, 0.12, 0.16, cols.rubber, { groundY: y0 });
    metal.get(28).addBox(cx, y0 + 0.15, rz, sx + 0.08, 0.06, 0.18, cols.darkSteel, { groundY: y0 });
  }

  const baseY = y0 + 0.18;
  // Main cabinet shell
  body.get(28).addBox(cx, baseY + sy * 0.5, cz, sx, sy, sz, cols.hvacCream, { groundY: y0 });
  // Corner trim pilasters
  for (const dx of [-1, 1]) {
    for (const dz of [-1, 1]) {
      dark.get(28).addBox(cx + dx * (sx * 0.5 - 0.04), baseY + sy * 0.5, cz + dz * (sz * 0.5 - 0.04), 0.11, sy + 0.02, 0.11, cols.darkSteel, { groundY: y0 });
    }
  }
  // Top stepped lid rim
  dark.get(28).addBox(cx, baseY + sy + 0.04, cz, sx + 0.08, 0.08, sz + 0.08, cols.steel, { groundY: y0 });
  // Bottom drip pan trim
  dark.get(28).addBox(cx, baseY + 0.05, cz, sx + 0.06, 0.10, sz + 0.06, cols.emerald, { groundY: y0 });

  // Recessed louvered condenser grilles along +Z and -Z faces
  const grilleY0 = baseY + 0.24;
  const grilleY1 = baseY + sy - 0.20;
  const slatCount = 12;
  for (const side of [-1, 1]) {
    const gz = cz + side * (sz * 0.5 + 0.012);
    dark.get(28).addBox(cx, (grilleY0 + grilleY1) * 0.5, gz - side * 0.008, sx - 0.34, grilleY1 - grilleY0, 0.025, cols.charcoal, { groundY: y0 });
    for (let i = 0; i < slatCount; i++) {
      const ly = grilleY0 + ((i + 0.5) / slatCount) * (grilleY1 - grilleY0);
      metal.get(28).addBox(cx, ly, gz + side * 0.014, sx - 0.38, 0.032, 0.04, cols.aluminum, { groundY: y0 });
    }
  }
  // Side service louver grilles on -X face
  for (let i = 0; i < slatCount; i++) {
    const ly = grilleY0 + ((i + 0.5) / slatCount) * (grilleY1 - grilleY0);
    metal.get(28).addBox(cx - sx * 0.5 - 0.016, ly, cz, 0.04, 0.032, sz - 0.36, cols.aluminum, { groundY: y0 });
  }

  // Right (+X) electrical access panel door + disconnect handle
  dark.get(28).addBox(cx + sx * 0.5 + 0.015, baseY + sy * 0.52, cz, 0.03, sy * 0.72, sz * 0.56, cols.hvacCream, { groundY: y0 });
  accent.get(28).addBox(cx + sx * 0.5 + 0.04, baseY + sy * 0.62, cz + sz * 0.16, 0.04, 0.16, 0.10, cols.orange, { groundY: y0 });

  // Twin top axial condenser fans with flared shrouds, blades, concentric guards & spokes
  const fanR = Math.min(sx * 0.21, sz * 0.36);
  const fanY = baseY + sy + 0.08;
  for (const fxOff of [-sx * 0.25, sx * 0.25]) {
    const fx = cx + fxOff;
    // Recessed dark cavity disc
    dark.get(40).addCylinder(fx, fanY, cz, fanR * 0.94, fanR * 0.94, 0.04, 24, cols.charcoal, { groundY: y0 });
    // Flared shroud ring
    const shroudProf = [
      [fanR * 0.92, 0.0],
      [fanR * 1.08, 0.0],
      [fanR * 1.12, 0.14],
      [fanR * 1.02, 0.20],
      [fanR * 0.92, 0.14],
      [fanR * 0.92, 0.0],
    ];
    metal.get(240).addLathe(fx, fanY, cz, shroudProf, 24, cols.darkSteel, { groundY: y0 });

    // Fan hub + 5 pitched blades
    metal.get(32).addCylinder(fx, fanY + 0.04, cz, 0.11, 0.09, 0.11, 14, cols.aluminum, { groundY: y0 });
    for (let b = 0; b < 5; b++) {
      const a = (TAU * b) / 5 + 0.2;
      const bx = fx + Math.cos(a) * fanR * 0.50;
      const bz = cz + Math.sin(a) * fanR * 0.50;
      metal.get(28).addBox(bx, fanY + 0.09, bz, fanR * 0.68, 0.022, 0.14, cols.steel, { yaw: -a + 0.18, groundY: y0 });
    }

    // Concentric wire guard rings
    for (const frac of [0.35, 0.62, 0.88]) {
      addUprightRing(dark, fx, fanY + 0.21, cz, fanR * frac, 0.011, 20, 6, "y", cols.charcoal, { groundY: y0 });
    }
    for (let s = 0; s < 4; s++) {
      const a = (TAU * s) / 4;
      addSegmentCyl(
        dark,
        [fx - Math.cos(a) * fanR * 0.96, fanY + 0.21, cz - Math.sin(a) * fanR * 0.96],
        [fx + Math.cos(a) * fanR * 0.96, fanY + 0.21, cz + Math.sin(a) * fanR * 0.96],
        0.01, 0.01, 6, cols.charcoal, { groundY: y0 }
      );
    }
  }

  // Insulated copper refrigerant suction/liquid lines exiting -X/+Z side to plinth boot
  copper.get(200).addTube(
    [[cx + sx * 0.36, baseY + 0.38, cz + sz * 0.5], [cx + sx * 0.36, baseY + 0.38, cz + sz * 0.5 + 0.24], [cx + sx * 0.36, y0 + 0.06, cz + sz * 0.5 + 0.24], [cx + sx * 0.36, y0 + 0.06, cz + sz * 0.5 + 0.65]],
    0.032, 8, cols.copper, { groundY: y0 }
  );
  copper.get(200).addTube(
    [[cx + sx * 0.26, baseY + 0.30, cz + sz * 0.5], [cx + sx * 0.26, baseY + 0.30, cz + sz * 0.5 + 0.18], [cx + sx * 0.26, y0 + 0.05, cz + sz * 0.5 + 0.18], [cx + sx * 0.26, y0 + 0.05, cz + sz * 0.5 + 0.65]],
    0.022, 8, cols.darkSteel, { groundY: y0 }
  );
}

/**
 * Adds a compact mini-split outdoor condenser unit facing +Z.
 */
function addMiniSplit(pools, cx, y0, cz, cols) {
  const { body, dark, metal, copper, accent } = pools;
  const sx = 0.94;
  const sy = 0.72;
  const sz = 0.38;
  body.get(28).addBox(cx, y0 + sy * 0.5, cz, sx, sy, sz, cols.hvacCream, { groundY: y0 });
  dark.get(28).addBox(cx, y0 + sy + 0.015, cz, sx + 0.03, 0.03, sz + 0.03, cols.steel, { groundY: y0 });
  dark.get(28).addBox(cx, y0 + 0.02, cz, sx + 0.03, 0.04, sz + 0.03, cols.darkSteel, { groundY: y0 });

  // Recessed circular fan grille on front-left
  const fx = cx - 0.16;
  const fy = y0 + sy * 0.52;
  const fz = cz + sz * 0.5 + 0.008;
  addSegmentCyl(dark, [fx, fy, cz + sz * 0.45], [fx, fy, fz + 0.01], 0.23, 0.23, 18, cols.charcoal, { groundY: y0 });
  addUprightRing(metal, fx, fy, fz + 0.02, 0.24, 0.015, 20, 6, "z", cols.darkSteel, { groundY: y0 });
  for (const r of [0.10, 0.17, 0.22]) {
    addUprightRing(dark, fx, fy, fz + 0.028, r, 0.007, 16, 5, "z", cols.charcoal, { groundY: y0 });
  }
  for (let b = 0; b < 3; b++) {
    const a = (TAU * b) / 3 + 0.3;
    metal.get(28).addBox(fx + Math.cos(a) * 0.10, fy + Math.sin(a) * 0.10, fz + 0.015, 0.18, 0.055, 0.015, cols.aluminum, { groundY: y0 });
  }

  // Right vertical trim stripe & service valve cover
  accent.get(28).addBox(cx + 0.29, y0 + sy * 0.52, cz + sz * 0.5 + 0.012, 0.09, sy * 0.56, 0.018, cols.emerald, { groundY: y0 });
  // Service copper valves exiting right side
  addSegmentCyl(copper, [cx + sx * 0.5, y0 + 0.22, cz], [cx + sx * 0.5 + 0.10, y0 + 0.22, cz], 0.02, 0.02, 8, cols.copper, { groundY: y0 });
  addSegmentCyl(copper, [cx + sx * 0.5, y0 + 0.14, cz], [cx + sx * 0.5 + 0.10, y0 + 0.14, cz], 0.014, 0.014, 8, cols.copper, { groundY: y0 });
  // Side condenser louvers on -X
  for (let i = 0; i < 7; i++) {
    const ly = y0 + 0.12 + i * 0.08;
    metal.get(28).addBox(cx - sx * 0.5 - 0.01, ly, cz, 0.025, 0.02, sz * 0.72, cols.aluminum, { groundY: y0 });
  }
}

/**
 * Adds a potted Guadalajara terracotta rooftop succulent/agave accent.
 */
function addRooftopPlanter(poolPot, poolLeaf, cx, y0, cz, scale, potCol, leafCol, soilCol) {
  const r = 0.28 * scale;
  const h = 0.42 * scale;
  const prof = [
    [0.0, 0.0],
    [r * 0.65, 0.0],
    [r * 0.88, h * 0.78],
    [r * 0.98, h * 0.84],
    [r * 1.04, h * 0.98],
    [r * 0.90, h],
    [r * 0.78, h * 0.88],
    [0.0, h * 0.86],
  ];
  poolPot.get(prof.length * 40).addLathe(cx, y0, cz, prof, 20, potCol, { groundY: y0 });
  poolPot.get(32).addCylinder(cx, y0 + h * 0.82, cz, r * 0.76, r * 0.76, 0.05, 14, soilCol, { groundY: y0 });

  // Layered agave rosette fronds
  const rings = [
    { count: 7, len: 0.42 * scale, tilt: 0.42, baseY: y0 + h * 0.88 },
    { count: 5, len: 0.34 * scale, tilt: 0.78, baseY: y0 + h * 0.92 },
  ];
  for (let ri = 0; ri < rings.length; ri++) {
    const ring = rings[ri];
    for (let i = 0; i < ring.count; i++) {
      const a = (TAU * i) / ring.count + ri * 0.55;
      const p0 = [cx + Math.cos(a) * 0.05, ring.baseY, cz + Math.sin(a) * 0.05];
      const p1 = [
        cx + Math.cos(a) * Math.cos(ring.tilt) * ring.len,
        ring.baseY + Math.sin(ring.tilt) * ring.len,
        cz + Math.sin(a) * Math.cos(ring.tilt) * ring.len,
      ];
      addSegmentCyl(poolLeaf, p0, p1, 0.048 * scale, 0.008 * scale, 6, shadeColor(leafCol, 0.9 + ri * 0.14), { groundY: y0 });
    }
  }
}

/**
 * Adds a warm bulkhead service lamp on a short gooseneck pipe.
 */
function addBulkheadLamp(poolMetal, poolGlow, px, py, pz, dirX, dirZ, metalCol, glowCol) {
  const tipX = px + dirX * 0.32;
  const tipZ = pz + dirZ * 0.32;
  const pts = [
    [px, py, pz],
    [px + dirX * 0.14, py + 0.16, pz + dirZ * 0.14],
    [tipX, py + 0.14, tipZ],
    [tipX, py + 0.02, tipZ],
  ];
  poolMetal.get(120).addTube(pts, 0.018, 8, metalCol, { groundY: 0.0 });
  poolMetal.get(32).addCylinder(tipX, py - 0.02, tipZ, 0.095, 0.055, 0.09, 14, metalCol, { groundY: 0.0 });
  poolGlow.get(64).addSphere(tipX, py - 0.06, tipZ, 0.068, 0.075, 0.068, 8, 12, glowCol, { groundY: 0.0, aoStrength: 0.05 });
  // Protective wire ring around warm bulb
  addUprightRing(poolMetal, tipX, py - 0.07, tipZ, 0.082, 0.007, 14, 5, "y", metalCol, { groundY: 0.0 });
}

function buildP38() {
  const entry = loadQueueEntry(SHARD_ID);
  const outDir = __dirname;
  const outGlb = path.join(outDir, entry.glbFile);
  const outManifest = path.join(outDir, "manifest.json");

  const scene = new GltfSceneBuilder(`GDL_${entry.id}`);

  // Strictly Zero-Blue OLED warm palette derived from entry.paletteHexes
  const cols = {
    stucco: hexToLinear("#D8CFC0"),
    concrete: hexToLinear("#C5BCAE"),
    concreteDark: hexToLinear("#9E9588"),
    hvacCream: hexToLinear("#DED6C8"),
    steel: hexToLinear("#6B655E"),
    darkSteel: hexToLinear("#46423D"),
    charcoal: hexToLinear("#2C2926"),
    rubber: hexToLinear("#24211E"),
    aluminum: hexToLinear("#ABA499"),
    terracotta: hexToLinear("#B86B43"),
    brick: hexToLinear("#A35736"),
    copper: hexToLinear("#C87747"),
    brass: hexToLinear("#D49B4B"),
    emerald: hexToLinear("#2D6A4F"),
    emeraldDark: hexToLinear("#214F3B"),
    amber: hexToLinear("#FFB74D"),
    orange: hexToLinear("#FF6B00"),
    tinacoBeige: hexToLinear("#E2DACB"),
    tinacoTerra: hexToLinear("#B86B43"),
    tankBody: hexToLinear("#DFD7C8"),
    solarGlass: hexToLinear("#382C22"),
    soil: hexToLinear("#4E3B2B"),
    agave: hexToLinear("#3E6B4C"),
    skylightAmber: hexToLinear("#E8BA7B"),
  };

  // PBR Materials (strictly warm, zero blue/cyan)
  const matConcrete = scene.addMaterial("Mat_Concrete_Plinth", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const matTerracotta = scene.addMaterial("Mat_Terracotta_Masonry", { roughnessFactor: 0.84, metallicFactor: 0.0 });
  const matPoly = scene.addMaterial("Mat_Tinaco_Poly", { roughnessFactor: 0.56, metallicFactor: 0.04 });
  const matSteel = scene.addMaterial("Mat_Galv_Steel", { roughnessFactor: 0.42, metallicFactor: 0.72 });
  const matDarkSteel = scene.addMaterial("Mat_Dark_Frame", { roughnessFactor: 0.52, metallicFactor: 0.55 });
  const matCopper = scene.addMaterial("Mat_Copper_Brass", { roughnessFactor: 0.30, metallicFactor: 0.88 });
  const matSolarGlass = scene.addMaterial("Mat_Solar_BronzeGlass", { roughnessFactor: 0.14, metallicFactor: 0.35 });
  const matRubber = scene.addMaterial("Mat_Elastomeric_Rubber", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const matAccentGreen = scene.addMaterial("Mat_Emerald_Powder", { roughnessFactor: 0.46, metallicFactor: 0.25 });
  const matSkylight = scene.addMaterial("Mat_Warm_Skylight", {
    roughnessFactor: 0.22,
    metallicFactor: 0.05,
    emissiveFactor: [0.16, 0.10, 0.04],
  });
  const matEmissiveAmber = scene.addMaterial("Mat_Emissive_Amber", {
    roughnessFactor: 0.28,
    metallicFactor: 0.05,
    emissiveFactor: [0.95, 0.56, 0.14],
  });
  const matEmissiveOrange = scene.addMaterial("Mat_Emissive_Orange", {
    roughnessFactor: 0.30,
    metallicFactor: 0.05,
    emissiveFactor: [0.95, 0.34, 0.04],
  });

  const nodeMap = new Map();

  // =========================================================================
  // 1. Module_F_Curb_Or_Base_Plinth
  // Exact 22x22m Y=0.0 reference grid with 0.16m raised concrete azotea curbs
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_F_Curb_Or_Base_Plinth");
    const pConc = createPrimPool(grp, matConcrete, "plinth_conc");
    const pDark = createPrimPool(grp, matRubber, "plinth_dark");
    const pTerra = createPrimPool(grp, matTerracotta, "plinth_terra");
    const pAccent = createPrimPool(grp, matAccentGreen, "plinth_accent");
    const pAmber = createPrimPool(grp, matEmissiveAmber, "plinth_amber");

    // Thin Y=0.0 reference aisle apron spanning exact 22.0 x 22.0 m
    pDark.get(28).addBox(0, 0.02, 0, 22.0, 0.04, 22.0, cols.charcoal, { groundY: 0.0 });

    // Four 0.16m raised concrete azotea quadrant pads (NW, NE, SW, SE) with beveled curbs
    const quadCenters = [
      [-5.65, -5.65, "NW"],
      [5.65, -5.65, "NE"],
      [-5.65, 5.65, "SW"],
      [5.65, 5.65, "SE"],
    ];
    for (const [qx, qz, tag] of quadCenters) {
      addBeveledPlinth(pConc, qx, 0.0, qz, 9.7, 0.16, 9.7, 0.045, cols.concrete, { groundY: 0.0 });
      // Subtle recessed elastomeric membrane deck tile inside each quadrant
      const tileCol = tag === "NW" || tag === "SE" ? cols.stucco : cols.concreteDark;
      pConc.get(28).addBox(qx, 0.165, qz, 8.9, 0.014, 8.9, shadeColor(tileCol, 0.96), { groundY: 0.16 });
      // Perimeter expansion-joint corner markers
      for (const dx of [-4.65, 4.65]) {
        for (const dz of [-4.65, 4.65]) {
          pAccent.get(28).addBox(qx + dx, 0.168, qz + dz, 0.34, 0.02, 0.34, cols.emerald, { groundY: 0.16 });
        }
      }
      // Terracotta curb drip edge strips facing center aisle
      const sxSign = qx < 0 ? 1 : -1;
      const szSign = qz < 0 ? 1 : -1;
      pTerra.get(28).addBox(qx + sxSign * 4.82, 0.10, qz, 0.10, 0.12, 9.5, cols.terracotta, { groundY: 0.0 });
      pTerra.get(28).addBox(qx, 0.10, qz + szSign * 4.82, 9.5, 0.12, 0.10, cols.terracotta, { groundY: 0.0 });
    }

    // Center aisle amber tactile crosswalk strips along X=0 and Z=0
    for (let k = -9.5; k <= 9.5; k += 1.9) {
      if (Math.abs(k) < 0.8) continue;
      pAmber.get(28).addBox(0, 0.046, k, 0.24, 0.012, 0.65, cols.amber, { groundY: 0.0 });
      pAmber.get(28).addBox(k, 0.046, 0, 0.65, 0.012, 0.24, cols.amber, { groundY: 0.0 });
    }

    // Clay brick masonry plinth riser under the 2500L cistern (NW quadrant)
    for (let r = 0; r < 5; r++) {
      const yRow = 0.16 + r * 0.12;
      const col = r % 2 === 0 ? cols.brick : shadeColor(cols.terracotta, 0.92);
      pTerra.get(28).addBox(-3.15, yRow + 0.06, -7.25, 2.35 - r * 0.02, 0.11, 2.35 - r * 0.02, col, { groundY: 0.16 });
    }
    pConc.get(28).addBox(-3.15, 0.80, -7.25, 2.42, 0.08, 2.42, cols.concrete, { groundY: 0.16 });

    // Concrete equipment pads inside SW HVAC bay
    addBeveledPlinth(pConc, -5.65, 0.16, 4.95, 5.2, 0.18, 3.0, 0.04, cols.concreteDark, { groundY: 0.16 });
    addBeveledPlinth(pConc, -7.65, 0.16, 8.35, 2.2, 0.14, 1.3, 0.03, cols.concreteDark, { groundY: 0.16 });

    // Low perimeter curb border around entire 22x22m kit sheet
    for (const s of [-1, 1]) {
      pConc.get(28).addBox(0, 0.075, s * 10.90, 22.0, 0.15, 0.20, cols.concreteDark, { groundY: 0.0 });
      pConc.get(28).addBox(s * 10.90, 0.075, 0, 0.20, 0.15, 21.6, cols.concreteDark, { groundY: 0.0 });
    }

    nodeMap.set("Module_F_Curb_Or_Base_Plinth", scene.addNode({ name: "Module_F_Curb_Or_Base_Plinth", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Module_A_Primary_Asset
  // Tinacos Tapatios: Twin 1100L on elevated steel rack + 2500L cistern + piping
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_A_Primary_Asset");
    const pPoly = createPrimPool(grp, matPoly, "tinaco_poly");
    const pDark = createPrimPool(grp, matDarkSteel, "tinaco_dark");
    const pSteel = createPrimPool(grp, matSteel, "tinaco_steel");
    const pCopper = createPrimPool(grp, matCopper, "tinaco_copper");
    const pGreen = createPrimPool(grp, matAccentGreen, "tinaco_green");

    // Elevated welded angle-iron stand for twin 1100L tinacos (NW front-left)
    const rackX = -6.75;
    const rackZ = -3.85;
    const rackW = 3.55;
    const rackD = 1.65;
    const rackTopY = 1.48;
    const baseY = 0.16;

    // 6 vertical legs with baseplates
    const legXs = [rackX - rackW * 0.48, rackX, rackX + rackW * 0.48];
    const legZs = [rackZ - rackD * 0.46, rackZ + rackD * 0.46];
    for (const lx of legXs) {
      for (const lz of legZs) {
        pDark.get(28).addBox(lx, baseY + 0.025, lz, 0.16, 0.05, 0.16, cols.charcoal, { groundY: baseY });
        addStrutBox(pSteel, [lx, baseY + 0.04, lz], [lx, rackTopY, lz], 0.065, 0.065, cols.steel, { groundY: baseY });
      }
      // Front-to-back tie bars
      addStrutBox(pSteel, [lx, rackTopY, legZs[0]], [lx, rackTopY, legZs[1]], 0.06, 0.06, cols.darkSteel, { groundY: baseY });
      addStrutBox(pSteel, [lx, baseY + 0.45, legZs[0]], [lx, baseY + 0.45, legZs[1]], 0.04, 0.04, cols.darkSteel, { groundY: baseY });
    }
    // Longitudinal rails & deck slats
    for (const lz of legZs) {
      addStrutBox(pSteel, [legXs[0], rackTopY, lz], [legXs[2], rackTopY, lz], 0.065, 0.065, cols.darkSteel, { groundY: baseY });
    }
    for (let i = 0; i < 8; i++) {
      const sz = legZs[0] + (i / 7) * (legZs[1] - legZs[0]);
      addStrutBox(pDark, [legXs[0], rackTopY + 0.035, sz], [legXs[2], rackTopY + 0.035, sz], 0.05, 0.04, cols.charcoal, { groundY: baseY });
    }
    // Diagonal X-bracing on front/back/ends
    addStrutBox(pGreen, [legXs[0], baseY + 0.08, legZs[1]], [legXs[1], rackTopY - 0.06, legZs[1]], 0.028, 0.028, cols.emerald, { groundY: baseY });
    addStrutBox(pGreen, [legXs[1], baseY + 0.08, legZs[1]], [legXs[0], rackTopY - 0.06, legZs[1]], 0.028, 0.028, cols.emerald, { groundY: baseY });
    addStrutBox(pGreen, [legXs[1], baseY + 0.08, legZs[0]], [legXs[2], rackTopY - 0.06, legZs[0]], 0.028, 0.028, cols.emerald, { groundY: baseY });
    addStrutBox(pGreen, [legXs[2], baseY + 0.08, legZs[0]], [legXs[1], rackTopY - 0.06, legZs[0]], 0.028, 0.028, cols.emerald, { groundY: baseY });

    // Twin 1100L tinacos on elevated deck
    addRibbedTinaco(pPoly, pDark, pCopper, rackX - 0.88, rackTopY + 0.055, rackZ, 0.60, 1.56, cols.tinacoBeige, cols.darkSteel, 28);
    addRibbedTinaco(pPoly, pDark, pCopper, rackX + 0.88, rackTopY + 0.055, rackZ, 0.60, 1.56, cols.tinacoTerra, cols.charcoal, 28);

    // Hero 2500L cistern tinaco on raised brick plinth (-3.15, 0.84, -7.25)
    addRibbedTinaco(pPoly, pDark, pCopper, -3.15, 0.84, -7.25, 0.86, 2.08, cols.tinacoBeige, cols.emeraldDark, 32);

    // Auxiliary compact 750L tinaco directly on masonry pad (-7.9, 0.16, -7.3)
    addBeveledPlinth(pDark, -7.95, 0.16, -7.35, 1.25, 0.18, 1.25, 0.025, cols.concreteDark, { groundY: 0.16 });
    addRibbedTinaco(pPoly, pDark, pCopper, -7.95, 0.34, -7.35, 0.50, 1.28, cols.tinacoBeige, cols.darkSteel, 24);

    // Complete copper distribution manifold connecting twin 1100L tanks & 2500L cistern
    const manY = rackTopY + 0.24;
    const manZ = rackZ + 0.72;
    pCopper.get(220).addTube(
      [[rackX - 0.88, manY, manZ], [rackX + 0.88, manY, manZ], [rackX + 2.25, manY, manZ], [rackX + 2.25, 0.42, manZ], [rackX + 2.25, 0.42, -7.25], [-3.98, 0.42, -7.25], [-3.98, 1.08, -7.25]],
      0.032, 10, cols.copper, { groundY: baseY }
    );
    // Risers down from each tank outlet to manifold
    pCopper.get(160).addTube([[rackX - 0.88, manY, rackZ + 0.55], [rackX - 0.88, manY, manZ]], 0.028, 8, cols.copper, { groundY: baseY });
    pCopper.get(160).addTube([[rackX + 0.88, manY, rackZ + 0.55], [rackX + 0.88, manY, manZ]], 0.028, 8, cols.copper, { groundY: baseY });
    // Supply drop from main manifold to plinth floor
    pCopper.get(160).addTube([[rackX, manY, manZ], [rackX, 0.28, manZ], [rackX, 0.28, manZ + 1.15]], 0.026, 8, cols.copper, { groundY: baseY });
    // Feed line from 750L tank
    pCopper.get(180).addTube([[-7.44, 0.50, -7.35], [-5.25, 0.50, -7.35], [-5.25, 0.50, -3.85]], 0.024, 8, cols.copper, { groundY: baseY });

    nodeMap.set("Module_A_Primary_Asset", scene.addNode({ name: "Module_A_Primary_Asset", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Module_B_Corner_Or_Variant
  // Calentadores Solares: 18-tube hero gravity + 12-tube pressurized corner
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_B_Corner_Or_Variant");
    const pools = {
      frame: createPrimPool(grp, matDarkSteel, "solar_frame"),
      tank: createPrimPool(grp, matPoly, "solar_tank"),
      glass: createPrimPool(grp, matSolarGlass, "solar_glass"),
      copper: createPrimPool(grp, matCopper, "solar_copper"),
      rubber: createPrimPool(grp, matRubber, "solar_rubber"),
      accent: createPrimPool(grp, matAccentGreen, "solar_accent"),
      metal: createPrimPool(grp, matSteel, "solar_metal"),
    };

    // Hero 18-tube gravity-fed solar water heater (NE back row, facing +Z)
    addSolarHeater(pools, 4.95, 0.16, -7.15, 18, 1.85, 0.28, cols, { tiltDeg: 21, spacing: 0.125, extraHeight: 0.10 });

    // Second 15-tube unit in front-left of NE bay
    addSolarHeater(pools, 3.35, 0.16, -3.35, 15, 1.72, 0.25, cols, { tiltDeg: 22, spacing: 0.12, extraHeight: 0.0 });

    // Compact 12-tube pressurized corner variant with expansion tank (NE front-right)
    addSolarHeater(pools, 7.85, 0.16, -3.45, 12, 1.68, 0.24, cols, {
      tiltDeg: 22,
      spacing: 0.118,
      expansionTank: true,
      extraHeight: 0.06,
    });

    // Shared insulated rooftop solar collector header manifold connecting the bay
    pools.copper.get(200).addTube(
      [[2.10, 0.30, -1.75], [9.15, 0.30, -1.75], [9.15, 0.30, -7.15], [6.85, 0.30, -7.15]],
      0.030, 8, cols.copper, { groundY: 0.16 }
    );
    pools.accent.get(28).addBox(8.65, 0.62, -7.15, 0.38, 0.52, 0.18, cols.darkSteel, { groundY: 0.16 });
    pools.accent.get(28).addBox(8.65, 0.68, -7.05, 0.26, 0.16, 0.02, cols.orange, { groundY: 0.16 });

    nodeMap.set("Module_B_Corner_Or_Variant", scene.addNode({ name: "Module_B_Corner_Or_Variant", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Module_C_Secondary_Fixture
  // Commercial dual-fan HVAC package unit, stacked mini-splits & exhaust dome
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_C_Secondary_Fixture");
    const pools = {
      body: createPrimPool(grp, matPoly, "hvac_body"),
      dark: createPrimPool(grp, matDarkSteel, "hvac_dark"),
      metal: createPrimPool(grp, matSteel, "hvac_metal"),
      copper: createPrimPool(grp, matCopper, "hvac_copper"),
      accent: createPrimPool(grp, matAccentGreen, "hvac_accent"),
    };

    // Hero dual-fan commercial HVAC rooftop package unit on SW main pad
    addCommercialHvac(pools, -5.65, 0.34, 4.95, 3.65, 1.72, 1.65, cols);

    // Pair of stacked mini-split outdoor condensers on steel rack (-7.65, 0.30, 8.35)
    const msX = -7.65;
    const msZ = 8.35;
    for (const dx of [-0.62, 0.62]) {
      for (const dz of [-0.28, 0.28]) {
        addStrutBox(pools.dark, [msX + dx, 0.30, msZ + dz], [msX + dx, 2.02, msZ + dz], 0.055, 0.055, cols.darkSteel, { groundY: 0.30 });
      }
      addStrutBox(pools.dark, [msX + dx, 1.15, msZ - 0.30], [msX + dx, 1.15, msZ + 0.30], 0.05, 0.05, cols.darkSteel, { groundY: 0.30 });
      addStrutBox(pools.dark, [msX + dx, 1.98, msZ - 0.30], [msX + dx, 1.98, msZ + 0.30], 0.05, 0.05, cols.darkSteel, { groundY: 0.30 });
    }
    addMiniSplit(pools, msX, 0.30, msZ, cols);
    addMiniSplit(pools, msX, 1.18, msZ, cols);

    // Second standalone mini-split on wall-style L-bracket (-5.3, 0.30, 8.35)
    for (const dx of [-0.36, 0.36]) {
      addStrutBox(pools.dark, [-5.30 + dx, 0.16, 8.35 - 0.22], [-5.30 + dx, 0.56, 8.35 - 0.22], 0.05, 0.05, cols.darkSteel, { groundY: 0.16 });
      addStrutBox(pools.dark, [-5.30 + dx, 0.54, 8.35 - 0.24], [-5.30 + dx, 0.54, 8.35 + 0.24], 0.05, 0.05, cols.darkSteel, { groundY: 0.16 });
    }
    addMiniSplit(pools, -5.30, 0.56, 8.35, cols);

    // Commercial mushroom kitchen/exhaust ventilator hood (-3.05, 0.16, 8.05)
    const ex = -3.05;
    const ez = 8.05;
    pools.metal.get(28).addBox(ex, 0.42, ez, 1.15, 0.52, 1.15, cols.darkSteel, { groundY: 0.16 });
    pools.metal.get(28).addBox(ex, 0.70, ez, 1.24, 0.06, 1.24, cols.aluminum, { groundY: 0.16 });
    const mushProf = [
      [0.34, 0.0],
      [0.34, 0.32],
      [0.44, 0.36],
      [0.72, 0.44],
      [0.82, 0.50],
      [0.78, 0.64],
      [0.58, 0.80],
      [0.30, 0.90],
      [0.0, 0.93],
    ];
    pools.metal.get(mushProf.length * 48).addLathe(ex, 0.73, ez, mushProf, 26, cols.aluminum, { groundY: 0.16 });
    pools.dark.get(40).addRing(ex, 0.95, ez, 0.38, 0.44, 0.12, 20, cols.charcoal, { groundY: 0.16 });

    nodeMap.set("Module_C_Secondary_Fixture", scene.addNode({ name: "Module_C_Secondary_Fixture", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Module_D_Canopy_Or_Cover
  // Acoustic louver screen wall (SW), terracotta shade canopy (SE) & skylight
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_D_Canopy_Or_Cover");
    const pGreen = createPrimPool(grp, matAccentGreen, "canopy_green");
    const pDark = createPrimPool(grp, matDarkSteel, "canopy_dark");
    const pTerra = createPrimPool(grp, matTerracotta, "canopy_terra");
    const pConc = createPrimPool(grp, matConcrete, "canopy_conc");
    const pGlass = createPrimPool(grp, matSkylight, "canopy_skylight");

    // L-shaped architectural louver equipment screen wrapping SW HVAC bay (-X & -Z sides)
    const screenPostPositions = [
      [-9.65, 2.25], [-7.55, 2.25], [-5.45, 2.25], [-3.35, 2.25], [-1.65, 2.25],
      [-9.65, 4.35], [-9.65, 6.45], [-9.65, 8.65],
    ];
    const scrH = 2.38;
    for (const [px, pz] of screenPostPositions) {
      pDark.get(28).addBox(px, 0.18, pz, 0.18, 0.04, 0.18, cols.charcoal, { groundY: 0.16 });
      pDark.get(28).addBox(px, 0.16 + scrH * 0.5, pz, 0.10, scrH, 0.10, cols.darkSteel, { groundY: 0.16 });
    }
    // Top coping caps & louver blades along Z=2.25 (-X to -1.65)
    pDark.get(28).addBox(-5.65, 0.16 + scrH + 0.03, 2.25, 8.18, 0.06, 0.16, cols.charcoal, { groundY: 0.16 });
    for (let i = 0; i < 11; i++) {
      const ly = 0.42 + i * 0.19;
      pGreen.get(28).addBox(-5.65, ly, 2.25, 7.90, 0.055, 0.12, i % 2 === 0 ? cols.emerald : cols.emeraldDark, { groundY: 0.16 });
    }
    // Top coping & louver blades along X=-9.65 (Z=2.25 to 8.65)
    pDark.get(28).addBox(-9.65, 0.16 + scrH + 0.03, 5.45, 0.16, 0.06, 6.58, cols.charcoal, { groundY: 0.16 });
    for (let i = 0; i < 11; i++) {
      const ly = 0.42 + i * 0.19;
      pGreen.get(28).addBox(-9.65, ly, 5.45, 0.12, 0.055, 6.28, i % 2 === 0 ? cols.emerald : cols.emeraldDark, { groundY: 0.16 });
    }

    // Corrugated terracotta shade canopy pergola (SE quadrant)
    const cx = 5.45;
    const cz = 5.05;
    const cw = 5.4;
    const cd = 3.8;
    const chFront = 3.25;
    const chBack = 3.68;
    const colPositions = [
      [cx - cw * 0.46, cz + cd * 0.45, chFront],
      [cx + cw * 0.46, cz + cd * 0.45, chFront],
      [cx - cw * 0.46, cz - cd * 0.45, chBack],
      [cx + cw * 0.46, cz - cd * 0.45, chBack],
    ];
    for (const [px, pz, ph] of colPositions) {
      pDark.get(28).addBox(px, 0.20, pz, 0.26, 0.08, 0.26, cols.charcoal, { groundY: 0.16 });
      addSegmentCyl(pDark, [px, 0.16, pz], [px, ph, pz], 0.068, 0.064, 12, cols.darkSteel, { groundY: 0.16 });
    }
    // Perimeter beams & angled rafters
    addStrutBox(pDark, [cx - cw * 0.48, chFront, cz + cd * 0.45], [cx + cw * 0.48, chFront, cz + cd * 0.45], 0.11, 0.14, cols.darkSteel, { groundY: 0.16 });
    addStrutBox(pDark, [cx - cw * 0.48, chBack, cz - cd * 0.45], [cx + cw * 0.48, chBack, cz - cd * 0.45], 0.11, 0.14, cols.darkSteel, { groundY: 0.16 });
    for (let i = 0; i <= 5; i++) {
      const rx = cx - cw * 0.48 + (i / 5) * cw * 0.96;
      addStrutBox(pDark, [rx, chBack + 0.06, cz - cd * 0.52], [rx, chFront + 0.06, cz + cd * 0.52], 0.07, 0.10, cols.steel, { groundY: 0.16 });
    }
    // Corrugated terracotta metal roof deck ribs
    const ribCount = 24;
    for (let i = 0; i < ribCount; i++) {
      const rx = cx - cw * 0.5 + ((i + 0.5) / ribCount) * cw;
      const ribH = i % 2 === 0 ? 0.075 : 0.04;
      addStrutBox(
        pTerra,
        [rx, chBack + 0.14 + ribH * 0.5, cz - cd * 0.55],
        [rx, chFront + 0.14 + ribH * 0.5, cz + cd * 0.55],
        (cw / ribCount) * 0.96,
        ribH,
        i % 2 === 0 ? cols.terracotta : shadeColor(cols.terracotta, 0.88),
        { groundY: 0.16 }
      );
    }
    // Knee braces on columns
    for (const [px, pz, ph] of colPositions) {
      const dx = px < cx ? 0.55 : -0.55;
      addStrutBox(pGreen, [px, ph - 0.65, pz], [px + dx, ph, pz], 0.04, 0.04, cols.emerald, { groundY: 0.16 });
    }

    // Translucent warm-amber fiberglass skylight hatch curb (escotilla de azotea) in SE front bay
    const sx = 3.25;
    const sz = 8.45;
    addBeveledPlinth(pConc, sx, 0.16, sz, 1.95, 0.42, 1.45, 0.04, cols.stucco, { groundY: 0.16 });
    pDark.get(28).addBox(sx, 0.61, sz, 2.04, 0.06, 1.54, cols.darkSteel, { groundY: 0.16 });
    // Gently domed warm skylight bubble
    pGlass.get(260).addSphere(sx, 0.62, sz, 0.90, 0.34, 0.64, 10, 18, cols.skylightAmber, { groundY: 0.62, aoStrength: 0.08 });
    // Mullion cross straps
    addStrutBox(pDark, [sx - 0.92, 0.84, sz], [sx + 0.92, 0.84, sz], 0.04, 0.03, cols.darkSteel, { groundY: 0.62 });

    nodeMap.set("Module_D_Canopy_Or_Cover", scene.addNode({ name: "Module_D_Canopy_Or_Cover", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Module_E_Signage_Or_Details
  // Caged roof ladder, utility parapet wall, cable trays, vent stacks, hose & planters
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_E_Signage_Or_Details");
    const pConc = createPrimPool(grp, matConcrete, "det_conc");
    const pDark = createPrimPool(grp, matDarkSteel, "det_dark");
    const pSteel = createPrimPool(grp, matSteel, "det_steel");
    const pTerra = createPrimPool(grp, matTerracotta, "det_terra");
    const pGreen = createPrimPool(grp, matAccentGreen, "det_green");
    const pCopper = createPrimPool(grp, matCopper, "det_copper");
    const pOrange = createPrimPool(grp, matEmissiveOrange, "det_orange");

    // Utility parapet wall stub in SE bay back-right for electrical boxes & caged ladder
    const wx = 8.95;
    const wz = 5.65;
    addBeveledPlinth(pConc, wx, 0.16, wz, 0.34, 2.85, 5.4, 0.04, cols.stucco, { groundY: 0.16 });
    pTerra.get(28).addBox(wx, 3.04, wz, 0.44, 0.08, 5.5, cols.terracotta, { groundY: 0.16 });

    // Heavy-duty caged roof access ladder (escalera marina) bolted to parapet wall
    const lz = wz + 1.55;
    const lx = wx - 0.36;
    for (const dz of [-0.26, 0.26]) {
      addStrutBox(pDark, [lx, 0.16, lz + dz], [lx, 3.45, lz + dz], 0.048, 0.048, cols.darkSteel, { groundY: 0.16 });
      // Wall mounting brackets
      for (const by of [0.85, 1.85, 2.75]) {
        addStrutBox(pDark, [wx - 0.16, by, lz + dz], [lx, by, lz + dz], 0.04, 0.04, cols.charcoal, { groundY: 0.16 });
      }
    }
    // Rungs
    for (let r = 0; r < 10; r++) {
      const ry = 0.42 + r * 0.28;
      addSegmentCyl(pSteel, [lx, ry, lz - 0.25], [lx, ry, lz + 0.25], 0.018, 0.018, 8, cols.aluminum, { groundY: 0.16 });
    }
    // Safety hoop rings & vertical cage straps
    for (const hy of [1.85, 2.38, 2.92]) {
      addUprightRing(pGreen, lx - 0.32, hy, lz, 0.36, 0.016, 18, 6, "y", cols.emerald, { groundY: 0.16 });
    }
    for (let s = 0; s < 5; s++) {
      const a = Math.PI * 0.5 + (Math.PI * s) / 4;
      const sx = lx - 0.32 + Math.sin(a) * 0.36;
      const sz = lz + Math.cos(a) * 0.36;
      addSegmentCyl(pGreen, [sx, 1.85, sz], [sx, 2.92, sz], 0.012, 0.012, 6, cols.emerald, { groundY: 0.16 });
    }

    // Electrical disconnect boxes & conduit runs mounted on utility wall
    for (let i = 0; i < 3; i++) {
      const bz = wz - 1.55 + i * 0.92;
      pDark.get(28).addBox(wx - 0.26, 1.38, bz, 0.18, 0.52, 0.38, cols.steel, { groundY: 0.16 });
      pOrange.get(28).addBox(wx - 0.36, 1.48, bz + 0.14, 0.04, 0.14, 0.06, cols.orange, { groundY: 0.16 });
      pSteel.get(160).addTube(
        [[wx - 0.26, 1.64, bz], [wx - 0.26, 2.45, bz], [wx - 0.26, 2.45, bz - 0.45]],
        0.018, 8, cols.aluminum, { groundY: 0.16 }
      );
    }

    // Galvanized cable tray bridge running across back of SE canopy
    pSteel.get(28).addBox(5.65, 2.15, 7.65, 6.4, 0.06, 0.42, cols.aluminum, { groundY: 0.16 });
    for (let tx = 2.85; tx <= 8.45; tx += 1.4) {
      pDark.get(28).addBox(tx, 1.15, 7.65, 0.07, 1.98, 0.07, cols.darkSteel, { groundY: 0.16 });
    }

    // Terracotta clay roof vent stacks & cast-iron soil goosenecks
    for (let i = 0; i < 3; i++) {
      const vx = 5.45 + i * 1.15;
      const vz = 8.65;
      const vh = 0.78 + (i % 2) * 0.34;
      pTerra.get(60).addCylinder(vx, 0.16, vz, 0.14, 0.11, vh, 16, cols.terracotta, { groundY: 0.16 });
      pTerra.get(48).addRing(vx, 0.16 + vh - 0.04, vz, 0.09, 0.15, 0.09, 16, cols.brick, { groundY: 0.16 });
    }
    // Rainwater drain hopper (bajante pluvial)
    pDark.get(28).addBox(1.55, 0.56, 8.65, 0.36, 0.32, 0.36, cols.darkSteel, { groundY: 0.16 });
    pCopper.get(120).addTube([[1.55, 0.42, 8.65], [1.55, 0.22, 8.65], [1.55, 0.22, 9.65]], 0.048, 10, cols.copper, { groundY: 0.16 });

    // Coiled orange/terracotta maintenance hose on bracket
    addUprightRing(pTerra, wx - 0.26, 0.85, wz + 0.55, 0.22, 0.025, 20, 8, "x", cols.orange, { groundY: 0.16 });
    addUprightRing(pTerra, wx - 0.30, 0.85, wz + 0.55, 0.17, 0.022, 18, 7, "x", cols.terracotta, { groundY: 0.16 });

    // Stencil signage plaque mounted on front of SE canopy beam
    pDark.get(28).addBox(5.45, 3.25, 7.05, 2.25, 0.34, 0.06, cols.charcoal, { groundY: 0.16 });
    pOrange.get(28).addBox(5.45, 3.25, 7.09, 2.05, 0.18, 0.02, cols.orange, { groundY: 0.16 });

    // Authentic Guadalajara azotea terracotta succulent planters
    addRooftopPlanter(pTerra, pGreen, 1.85, 0.16, 2.35, 1.05, cols.terracotta, cols.agave, cols.soil);
    addRooftopPlanter(pTerra, pGreen, 8.45, 0.16, 2.35, 0.92, cols.brick, cols.emerald, cols.soil);
    addRooftopPlanter(pTerra, pGreen, -1.85, 0.16, -2.05, 0.96, cols.terracotta, cols.agave, cols.soil);

    nodeMap.set("Module_E_Signage_Or_Details", scene.addNode({ name: "Module_E_Signage_Or_Details", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Module_G_Accent_Hardware
  // Warm amber/orange vapor-tight lamps, brass valves, gauges & warning beacons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_G_Accent_Hardware");
    const pMetal = createPrimPool(grp, matDarkSteel, "acc_metal");
    const pCopper = createPrimPool(grp, matCopper, "acc_copper");
    const pGreen = createPrimPool(grp, matAccentGreen, "acc_green");
    const pAmber = createPrimPool(grp, matEmissiveAmber, "acc_amber");
    const pOrange = createPrimPool(grp, matEmissiveOrange, "acc_orange");

    // Four warm Zero-Blue corner service lamp stanchions framing the central aisle
    const lampPosts = [
      [-1.18, -1.18, 0.707, 0.707],
      [1.18, -1.18, -0.707, 0.707],
      [-1.18, 1.18, 0.707, -0.707],
      [1.18, 1.18, -0.707, -0.707],
    ];
    for (const [lx, lz, dx, dz] of lampPosts) {
      pMetal.get(28).addBox(lx, 0.20, lz, 0.22, 0.08, 0.22, cols.charcoal, { groundY: 0.16 });
      addSegmentCyl(pMetal, [lx, 0.16, lz], [lx, 2.38, lz], 0.036, 0.03, 10, cols.darkSteel, { groundY: 0.16 });
      addBulkheadLamp(pMetal, pAmber, lx, 2.38, lz, dx, dz, cols.charcoal, cols.amber);
    }

    // Wall-mounted warm service lamp above SE electrical boxes
    addBulkheadLamp(pMetal, pAmber, 8.76, 2.45, 5.15, -1, 0, cols.charcoal, cols.amber);

    // Warm orange warning beacon atop SW commercial HVAC cabinet
    addSegmentCyl(pMetal, [-4.15, 2.32, 5.55], [-4.15, 2.52, 5.55], 0.03, 0.03, 10, cols.charcoal, { groundY: 2.32 });
    pOrange.get(64).addSphere(-4.15, 2.60, 5.55, 0.085, 0.10, 0.085, 8, 12, cols.orange, { groundY: 2.32, aoStrength: 0.05 });

    // Gate valve wheels & brass pressure gauges on the NW Tinaco manifold
    const valvePts = [
      [-7.62, 1.72, -3.13],
      [-5.86, 1.72, -3.13],
      [-4.50, 0.42, -5.15],
    ];
    for (const [vx, vy, vz] of valvePts) {
      addSegmentCyl(pCopper, [vx, vy, vz], [vx, vy + 0.12, vz], 0.02, 0.016, 8, cols.brass, { groundY: 0.16 });
      addUprightRing(pGreen, vx, vy + 0.13, vz, 0.075, 0.012, 14, 6, "y", cols.emerald, { groundY: 0.16 });
      // Brass pressure gauge (manometro) dial beside valve
      addSegmentCyl(pCopper, [vx + 0.12, vy, vz], [vx + 0.12, vy + 0.09, vz], 0.012, 0.012, 6, cols.brass, { groundY: 0.16 });
      addSegmentCyl(pAmber, [vx + 0.12, vy + 0.13, vz - 0.025], [vx + 0.12, vy + 0.13, vz + 0.025], 0.048, 0.048, 14, cols.amber, { groundY: 0.16 });
    }

    // Orange ball-valve levers on solar heater outlet lines
    for (const [vx, vy, vz] of [
      [3.35 + 1.15, 0.30, -1.75],
      [7.85 + 0.92, 0.30, -1.75],
      [6.85, 0.30, -7.15],
    ]) {
      pCopper.get(28).addBox(vx, vy, vz, 0.08, 0.08, 0.08, cols.brass, { groundY: 0.16 });
      pOrange.get(28).addBox(vx + 0.06, vy + 0.06, vz, 0.14, 0.024, 0.03, cols.orange, { groundY: 0.16 });
    }

    nodeMap.set("Module_G_Accent_Hardware", scene.addNode({ name: "Module_G_Accent_Hardware", mesh: grp.index }));
  }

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
    yawDeg: entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...nonRootParts],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildP38();
