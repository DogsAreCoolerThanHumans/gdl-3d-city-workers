#!/usr/bin/env node
/**
 * Procedural glTF 2.0 builder for V746: Moto Repartidor Delivery GDL — Servicio Express
 * Wave 19 | MIT License | Author: agyr
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {"id":"V746","wave":19,"category":"vehicle","title":"Moto Repartidor Delivery GDL — Servicio Express","lat":20.675858,"lon":-103.426452,"catedralOffsetM":[-8208.2,0,95.4],"yawDeg":14.5,"streetFrontAzimuthDeg":14.5,"dimensionsM":{"widthX":0.82,"heightY":1.24,"depthZ":2.08},"uiAccentHex":"#2D6A4F","paletteHexes":["#FF6B00","#1E1C1A","#D8914E"],"requiredParts":["vehicle_chassis","wheel_front","wheel_rear","handlebars_and_seat","lights_and_trim"],"glbFile":"V746_moto_reparti.glb","targetTris":{"min":8000,"max":42000},"maxFileKb":3072};
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
  h ^= s.charCodeAt(i);
  h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}
function makeRng(seed) {
  let st = (seed >>> 0) || 1;
  return () => {
  st = (st + 0x6d2b79f5) >>> 0;
  let t = Math.imul(st ^ (st >>> 15), 1 | st);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function sanitizeHex(hex, fb = "#D8914E") {
  const c = String(hex || "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(c)) return fb;
  const r = parseInt(c.slice(1, 3), 16);
  const g = parseInt(c.slice(3, 5), 16);
  const b = parseInt(c.slice(5, 7), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) return fb;
  return c.toUpperCase();
}
function tintHex(hex, dr, dg, db) {
  const c = sanitizeHex(hex);
  const r = clamp(parseInt(c.slice(1, 3), 16) + dr, 8, 250);
  const g = clamp(parseInt(c.slice(3, 5), 16) + dg, 8, 244);
  const b = clamp(parseInt(c.slice(5, 7), 16) + db, 6, Math.min(230, r + 20));
  const out = "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  return sanitizeHex(out);
}
function vNorm(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l < 1e-10 ? [0, 1, 0] : [x / l, y / l, z / l];
}
function vCross(a, b) {
  return [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
  ];
}
function vSub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function vAdd(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function aoShade(rgba, y, ny, baseAO = 1.0, aoScale = 1.2) {
  const gFade = 0.72 + 0.28 * (1 - Math.exp(-Math.max(0, y) / aoScale));
  const nShade = ny < -0.2 ? 0.70 : ny > 0.5 ? 1.05 : 0.94;
  return shadeColor(rgba, clamp(gFade * nShade * baseAO, 0.28, 1.08));
}
function rotEuler(lx, ly, lz, rx, ry, rz) {
  let x = lx, y = ly, z = lz;
  if (rx) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const ny = y * cx - z * sx;
  const nz = y * sx + z * cx;
  y = ny; z = nz;
  }
  if (ry) {
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const nx = x * cy + z * sy;
  const nz = -x * sy + z * cy;
  x = nx; z = nz;
  }
  if (rz) {
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const nx = x * cz - y * sz;
  const ny = x * sz + y * cz;
  x = nx; y = ny;
  }
  return [x, y, z];
}
function addOBox(mb, cx, cy, cz, sx, sy, sz, rgba, rot = [0, 0, 0], opts = {}) {
  const hx = Math.max(0.002, sx * 0.5);
  const hy = Math.max(0.002, sy * 0.5);
  const hz = Math.max(0.002, sz * 0.5);
  const [rx, ry, rz] = rot;
  const ao = opts.ao ?? 1.0;
  const aoScale = opts.aoScale ?? 1.0;
  const uvS = opts.uvScale ?? 1.5;
  const pt = (x, y, z) => {
  const r = rotEuler(x, y, z, rx, ry, rz);
  return [cx + r[0], cy + r[1], cz + r[2]];
  };
  const faces = [
  { v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]], n: [0, 0, 1] },
  { v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]], n: [0, 0, -1] },
  { v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]], n: [1, 0, 0] },
  { v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]], n: [-1, 0, 0] },
  { v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]], n: [0, 1, 0] },
  { v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]], n: [0, -1, 0] },
  ];
  for (const f of faces) {
  const rn = vNorm(...rotEuler(f.n[0], f.n[1], f.n[2], rx, ry, rz));
  const ids = f.v.map((p, k) => {
   const wp = pt(p[0], p[1], p[2]);
   const u = (k === 1 || k === 2 ? 1 : 0) * uvS * 0.4;
   const v = (k >= 2 ? 1 : 0) * uvS * 0.4;
   return mb.addVertex(wp[0], wp[1], wp[2], rn[0], rn[1], rn[2], u, v, aoShade(rgba, wp[1], rn[1], ao, aoScale));
  });
  mb.addQuad(ids[0], ids[1], ids[2], ids[3]);
  }
}
function addBevelBox(mb, cx, cy, cz, sx, sy, sz, bev, rgba, rot = [0, 0, 0], opts = {}) {
  const b = clamp(bev, 0.004, Math.min(sx, sy, sz) * 0.28);
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const rx = Math.max(0.004, hx - b), ry = Math.max(0.004, hy - b), rz = Math.max(0.004, hz - b);
  const [erx, ery, erz] = rot;
  const stations = [
  [-hz, rz, 0.72],
  [-rz, hy, 1.0],
  [rz, hy, 1.0],
  [hz, rz, 0.72],
  ];
  const xform = (lx, ly, lz) => {
  const r = rotEuler(lx, ly, lz, erx, ery, erz);
  return [cx + r[0], cy + r[1], cz + r[2]];
  };
  const normXf = (nx, ny, nz) => vNorm(...rotEuler(nx, ny, nz, erx, ery, erz));
  const rings = [
  { z: -hz, s: [rx, ry] },
  { z: -rz, s: [hx, hy] },
  { z: rz, s: [hx, hy] },
  { z: hz, s: [rx, ry] },
  ];
  const ao = opts.ao ?? 1.0;
  const aoScale = opts.aoScale ?? 1.0;
  const corners = (wx, wy, z) => {
  const ix = Math.max(0.003, wx - b * 0.55);
  const iy = Math.max(0.003, wy - b * 0.55);
  return [
   [wx, -iy, z], [wx, iy, z], [ix, wy, z], [-ix, wy, z],
   [-wx, iy, z], [-wx, -iy, z], [-ix, -wy, z], [ix, -wy, z],
  ];
  };
  const rPts = rings.map((r) => corners(r.s[0], r.s[1], r.z));
  const rIdx = [];
  for (let k = 0; k < rPts.length - 1; k++) {
  const aRing = rPts[k];
  const bRing = rPts[k + 1];
  for (let i = 0; i < 8; i++) {
   const ni = (i + 1) % 8;
   const p0 = xform(...aRing[i]);
   const p1 = xform(...aRing[ni]);
   const p2 = xform(...bRing[ni]);
   const p3 = xform(...bRing[i]);
   const n = vNorm(...vCross(vSub(p1, p0), vSub(p3, p0)));
   const q = [p0, p1, p2, p3].map((p, qi) =>
    mb.addVertex(p[0], p[1], p[2], n[0], n[1], n[2], qi & 1 ? 0.5 : 0, qi > 1 ? 0.5 : 0, aoShade(rgba, p[1], n[1], ao, aoScale))
   );
   mb.addQuad(q[0], q[1], q[2], q[3]);
  }
  }
  const capEnd = (ring, zVal, dir) => {
  const c = xform(0, 0, zVal);
  const n = normXf(0, 0, dir);
  const ci = mb.addVertex(c[0], c[1], c[2], n[0], n[1], n[2], 0.25, 0.25, aoShade(rgba, c[1], n[1], ao, aoScale));
  const vs = ring.map((p) => {
   const wp = xform(...p);
   return mb.addVertex(wp[0], wp[1], wp[2], n[0], n[1], n[2], (p[0] + hx) * 0.5, (p[1] + hy) * 0.5, aoShade(rgba, wp[1], n[1], ao, aoScale));
  });
  for (let i = 0; i < 8; i++) {
   const ni = (i + 1) % 8;
   if (dir > 0) mb.addTriangle(ci, vs[i], vs[ni]);
   else mb.addTriangle(ci, vs[ni], vs[i]);
  }
  };
  capEnd(rPts[0], -hz, -1);
  capEnd(rPts[rPts.length - 1], hz, 1);
  void stations; void rIdx;
}
function addCylBetween(mb, p0, p1, r0, r1, segs, rgba, opts = {}) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const ra = Math.max(0.001, r0);
  const rb = Math.max(0.001, r1);
  const nSeg = Math.max(4, segs);
  const t = [dx / len, dy / len, dz / len];
  const ref = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = vNorm(...vCross(t, ref));
  const v = vNorm(...vCross(t, u));
  const ao = opts.ao ?? 1.0;
  const aoScale = opts.aoScale ?? 1.0;
  const rings = Math.max(1, opts.rings ?? 1);
  const slopeDr = rb - ra;
  const slopeLen = Math.hypot(len, slopeDr) || 1;
  const nr = len / slopeLen;
  const nt = -slopeDr / slopeLen;
  const starts = [];
  for (let r = 0; r <= rings; r++) {
  const f = r / rings;
  const rad = ra + (rb - ra) * f;
  const cx = p0[0] + dx * f, cy = p0[1] + dy * f, cz = p0[2] + dz * f;
  starts.push(mb.vertexCount);
  for (let i = 0; i <= nSeg; i++) {
   const a = (Math.PI * 2 * i) / nSeg;
   const ca = Math.cos(a), sa = Math.sin(a);
   const rx = u[0] * ca + v[0] * sa;
   const ry = u[1] * ca + v[1] * sa;
   const rz = u[2] * ca + v[2] * sa;
   const nx = rx * nr + t[0] * nt;
   const ny = ry * nr + t[1] * nt;
   const nz = rz * nr + t[2] * nt;
   const wx = cx + rx * rad, wy = cy + ry * rad, wz = cz + rz * rad;
   mb.addVertex(wx, wy, wz, nx, ny, nz, i / nSeg, f * len, aoShade(rgba, wy, ny, ao, aoScale));
  }
  }
  for (let r = 0; r < rings; r++) {
  const a0 = starts[r], b0 = starts[r + 1];
  for (let i = 0; i < nSeg; i++) {
   mb.addQuad(a0 + i, a0 + i + 1, b0 + i + 1, b0 + i);
  }
  }
  if (opts.cap !== false) {
  const c0 = mb.addVertex(p0[0], p0[1], p0[2], -t[0], -t[1], -t[2], 0, 0, aoShade(rgba, p0[1], -t[1], ao, aoScale));
  const s0 = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
   const a = (Math.PI * 2 * i) / nSeg;
   const ca = Math.cos(a), sa = Math.sin(a);
   const wx = p0[0] + (u[0] * ca + v[0] * sa) * ra;
   const wy = p0[1] + (u[1] * ca + v[1] * sa) * ra;
   const wz = p0[2] + (u[2] * ca + v[2] * sa) * ra;
   mb.addVertex(wx, wy, wz, -t[0], -t[1], -t[2], ca * 0.5, sa * 0.5, aoShade(rgba, wy, -t[1], ao, aoScale));
  }
  for (let i = 0; i < nSeg; i++) mb.addTriangle(c0, s0 + i + 1, s0 + i);
  const c1 = mb.addVertex(p1[0], p1[1], p1[2], t[0], t[1], t[2], 0, 0, aoShade(rgba, p1[1], t[1], ao, aoScale));
  const s1 = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
   const a = (Math.PI * 2 * i) / nSeg;
   const ca = Math.cos(a), sa = Math.sin(a);
   const wx = p1[0] + (u[0] * ca + v[0] * sa) * rb;
   const wy = p1[1] + (u[1] * ca + v[1] * sa) * rb;
   const wz = p1[2] + (u[2] * ca + v[2] * sa) * rb;
   mb.addVertex(wx, wy, wz, t[0], t[1], t[2], ca * 0.5, sa * 0.5, aoShade(rgba, wy, t[1], ao, aoScale));
  }
  for (let i = 0; i < nSeg; i++) mb.addTriangle(c1, s1 + i, s1 + i + 1);
  }
}
function addPTube(mb, pts, radius, segs, rgba, opts = {}) {
  if (pts.length < 2) return;
  const r = Math.max(0.001, radius);
  const nSeg = Math.max(4, segs);
  const ao = opts.ao ?? 1.0;
  const aoScale = opts.aoScale ?? 1.0;
  const clean = [pts[0]];
  for (let k = 1; k < pts.length; k++) {
  const prev = clean[clean.length - 1];
  if (Math.hypot(pts[k][0] - prev[0], pts[k][1] - prev[1], pts[k][2] - prev[2]) > 1e-4) {
   clean.push(pts[k]);
  }
  }
  if (clean.length < 2) return;
  const rings = [];
  let prevU = null;
  let firstT = null, lastT = null;
  for (let k = 0; k < clean.length; k++) {
  const pPrev = clean[Math.max(0, k - 1)];
  const pNext = clean[Math.min(clean.length - 1, k + 1)];
  const t = vNorm(...vSub(pNext, pPrev));
  if (k === 0) firstT = t;
  if (k === clean.length - 1) lastT = t;
  let u;
  if (prevU) {
   const dot = prevU[0] * t[0] + prevU[1] * t[1] + prevU[2] * t[2];
   const px = prevU[0] - t[0] * dot, py = prevU[1] - t[1] * dot, pz = prevU[2] - t[2] * dot;
   if (Math.hypot(px, py, pz) > 1e-4) u = vNorm(px, py, pz);
  }
  if (!u) {
   const ref = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
   u = vNorm(...vCross(t, ref));
  }
  const v = vNorm(...vCross(t, u));
  prevU = u;
  const rad = typeof opts.radFn === "function" ? Math.max(0.001, opts.radFn(k / (clean.length - 1))) : r;
  const start = mb.vertexCount;
  rings.push({ start, p: clean[k], u, v, rad });
  for (let i = 0; i <= nSeg; i++) {
   const a = (Math.PI * 2 * i) / nSeg;
   const ca = Math.cos(a), sa = Math.sin(a);
   const nx = u[0] * ca + v[0] * sa;
   const ny = u[1] * ca + v[1] * sa;
   const nz = u[2] * ca + v[2] * sa;
   const wx = clean[k][0] + nx * rad;
   const wy = clean[k][1] + ny * rad;
   const wz = clean[k][2] + nz * rad;
   mb.addVertex(wx, wy, wz, nx, ny, nz, i / nSeg, k * 0.25, aoShade(rgba, wy, ny, ao, aoScale));
  }
  }
  for (let k = 0; k < rings.length - 1; k++) {
  const a0 = rings[k].start, b0 = rings[k + 1].start;
  for (let i = 0; i < nSeg; i++) {
   mb.addQuad(a0 + i, a0 + i + 1, b0 + i + 1, b0 + i);
  }
  }
  if (opts.cap !== false) {
  const rA = rings[0];
  const cA = mb.addVertex(rA.p[0], rA.p[1], rA.p[2], -firstT[0], -firstT[1], -firstT[2], 0, 0, aoShade(rgba, rA.p[1], -firstT[1], ao, aoScale));
  const sA = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
   const a = (Math.PI * 2 * i) / nSeg;
   const ca = Math.cos(a), sa = Math.sin(a);
   const wx = rA.p[0] + (rA.u[0] * ca + rA.v[0] * sa) * rA.rad;
   const wy = rA.p[1] + (rA.u[1] * ca + rA.v[1] * sa) * rA.rad;
   const wz = rA.p[2] + (rA.u[2] * ca + rA.v[2] * sa) * rA.rad;
   mb.addVertex(wx, wy, wz, -firstT[0], -firstT[1], -firstT[2], ca * 0.5, sa * 0.5, aoShade(rgba, wy, -firstT[1], ao, aoScale));
  }
  for (let i = 0; i < nSeg; i++) mb.addTriangle(cA, sA + i + 1, sA + i);
  const rB = rings[rings.length - 1];
  const cB = mb.addVertex(rB.p[0], rB.p[1], rB.p[2], lastT[0], lastT[1], lastT[2], 0, 0, aoShade(rgba, rB.p[1], lastT[1], ao, aoScale));
  const sB = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
   const a = (Math.PI * 2 * i) / nSeg;
   const ca = Math.cos(a), sa = Math.sin(a);
   const wx = rB.p[0] + (rB.u[0] * ca + rB.v[0] * sa) * rB.rad;
   const wy = rB.p[1] + (rB.u[1] * ca + rB.v[1] * sa) * rB.rad;
   const wz = rB.p[2] + (rB.u[2] * ca + rB.v[2] * sa) * rB.rad;
   mb.addVertex(wx, wy, wz, lastT[0], lastT[1], lastT[2], ca * 0.5, sa * 0.5, aoShade(rgba, wy, lastT[1], ao, aoScale));
  }
  for (let i = 0; i < nSeg; i++) mb.addTriangle(cB, sB + i, sB + i + 1);
  }
}
function addTorusX(mb, cx, cy, cz, majorR, minorR, uSegs, vSegs, rgba, opts = {}) {
  const nU = Math.max(8, uSegs);
  const nV = Math.max(6, vSegs);
  const treadN = opts.treadCount ?? 0;
  const treadAmp = opts.treadAmp ?? 0.0;
  const xStretch = opts.xStretch ?? 1.0;
  const ao = opts.ao ?? 1.0;
  const aoScale = opts.aoScale ?? 0.8;
  const start = mb.vertexCount;
  for (let i = 0; i <= nU; i++) {
  const u = (Math.PI * 2 * i) / nU;
  const cu = Math.cos(u), su = Math.sin(u);
  const lug = treadN > 0 ? Math.pow(Math.max(0, Math.cos(u * treadN)), 4) * treadAmp : 0;
  for (let j = 0; j <= nV; j++) {
   const v = (Math.PI * 2 * j) / nV;
   const cv = Math.cos(v), sv = Math.sin(v);
   const rMod = minorR + (cv > 0.25 ? lug * (cv - 0.25) / 0.75 : 0);
   const rr = majorR + rMod * cv;
   const x = cx + rMod * sv * xStretch;
   const y = cy + rr * cu;
   const z = cz + rr * su;
   const nx = sv / xStretch;
   const ny = cv * cu;
   const nz = cv * su;
   const shade = cv > 0.25 && lug > treadAmp * 0.3 ? 1.05 : 0.94;
   mb.addVertex(x, y, z, nx, ny, nz, i / nU, j / nV, aoShade(rgba, y, ny, ao * shade, aoScale));
  }
  }
  const stride = nV + 1;
  for (let i = 0; i < nU; i++) {
  for (let j = 0; j < nV; j++) {
   const a = start + i * stride + j;
   const b = a + stride;
   mb.addQuad(a, b, b + 1, a + 1);
  }
  }
}
function addTorusVec(mb, ctr, axisVec, majorR, minorR, uSegs, vSegs, rgba, opts = {}) {
  const nU = Math.max(8, uSegs);
  const nV = Math.max(6, vSegs);
  const ax = vNorm(axisVec[0], axisVec[1], axisVec[2]);
  const ref = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u0 = vNorm(...vCross(ax, ref));
  const v0 = vNorm(...vCross(ax, u0));
  const ao = opts.ao ?? 1.0;
  const aoScale = opts.aoScale ?? 1.0;
  const start = mb.vertexCount;
  for (let i = 0; i <= nU; i++) {
  const u = (Math.PI * 2 * i) / nU;
  const cu = Math.cos(u), su = Math.sin(u);
  const er = [u0[0] * cu + v0[0] * su, u0[1] * cu + v0[1] * su, u0[2] * cu + v0[2] * su];
  for (let j = 0; j <= nV; j++) {
   const v = (Math.PI * 2 * j) / nV;
   const cv = Math.cos(v), sv = Math.sin(v);
   const rr = majorR + minorR * cv;
   const x = ctr[0] + er[0] * rr + ax[0] * (minorR * sv);
   const y = ctr[1] + er[1] * rr + ax[1] * (minorR * sv);
   const z = ctr[2] + er[2] * rr + ax[2] * (minorR * sv);
   const nx = er[0] * cv + ax[0] * sv;
   const ny = er[1] * cv + ax[1] * sv;
   const nz = er[2] * cv + ax[2] * sv;
   mb.addVertex(x, y, z, nx, ny, nz, i / nU, j / nV, aoShade(rgba, y, ny, ao, aoScale));
  }
  }
  const stride = nV + 1;
  for (let i = 0; i < nU; i++) {
  for (let j = 0; j < nV; j++) {
   const a = start + i * stride + j;
   const b = a + stride;
   mb.addQuad(a, b, b + 1, a + 1);
  }
  }
}
function addWheelAssembly(mbTire, mbMetal, mbBrake, cx, cz, outerR, tireWidth, rimR, spokes, opts = {}) {
  const cy = outerR;
  const treadAmp = opts.treadAmp ?? 0.008;
  const treadCount = opts.treadCount ?? 20;
  const minorR = Math.min(outerR * 0.24, Math.max(0.022, (outerR - rimR) * 0.52));
  const majorR = outerR - minorR - treadAmp;
  const xStretch = Math.max(0.45, (tireWidth * 0.5) / Math.max(0.01, minorR));
  addTorusX(mbTire, cx, cy, cz, majorR, minorR, opts.uSegs ?? 32, opts.vSegs ?? 12, opts.tireCol, {
  treadCount, treadAmp, xStretch, aoScale: 0.55,
  });
  const rimW = tireWidth * 0.72;
  addCylBetween(mbMetal, [cx - rimW * 0.5, cy, cz], [cx + rimW * 0.5, cy, cz], rimR, rimR, 28, opts.rimCol, { cap: false });
  addTorusX(mbMetal, cx - rimW * 0.48, cy, cz, rimR, 0.011, 28, 6, opts.rimLipCol ?? opts.rimCol);
  addTorusX(mbMetal, cx + rimW * 0.48, cy, cz, rimR, 0.011, 28, 6, opts.rimLipCol ?? opts.rimCol);
  const hubW = tireWidth * 0.92 + 0.03;
  addCylBetween(mbMetal, [cx - hubW * 0.5, cy, cz], [cx + hubW * 0.5, cy, cz], 0.044, 0.044, 16, opts.hubCol ?? opts.rimCol);
  addCylBetween(mbMetal, [cx - hubW * 0.62, cy, cz], [cx + hubW * 0.62, cy, cz], 0.019, 0.019, 10, shadeColor(opts.rimCol, 0.75));
  const spkR = opts.spokeR ?? 0.008;
  for (let i = 0; i < spokes; i++) {
  const a = (Math.PI * 2 * i) / spokes;
  const xOff = (i % 2 === 0 ? 1 : -1) * hubW * 0.28;
  const sPlay = opts.splitY ? 0.14 : 0;
  if (opts.splitY) {
   for (const sgn of [-1, 1]) {
    const a2 = a + sgn * sPlay;
    addCylBetween(
     mbMetal,
     [cx + xOff * 0.5, cy + Math.cos(a) * 0.038, cz + Math.sin(a) * 0.038],
     [cx + xOff * 0.1, cy + Math.cos(a2) * (rimR - 0.008), cz + Math.sin(a2) * (rimR - 0.008)],
     spkR, spkR * 0.72, 6, opts.spokeCol ?? opts.rimCol
    );
   }
  } else {
   addCylBetween(
    mbMetal,
    [cx + xOff, cy + Math.cos(a) * 0.036, cz + Math.sin(a) * 0.036],
    [cx, cy + Math.cos(a + 0.18) * (rimR - 0.006), cz + Math.sin(a + 0.18) * (rimR - 0.006)],
    spkR, spkR * 0.85, 6, opts.spokeCol ?? opts.rimCol
   );
  }
  }
  if (mbBrake && opts.brakeSides) {
  const rotorR = rimR * 0.72;
  const innerR = rotorR * 0.62;
  for (const side of opts.brakeSides) {
   const rx = cx + side * (hubW * 0.34);
   addCylBetween(mbBrake, [rx - 0.004, cy, cz], [rx + 0.004, cy, cz], rotorR, rotorR, 24, opts.rotorCol ?? opts.rimCol);
   addCylBetween(mbMetal, [rx - 0.006, cy, cz], [rx + 0.006, cy, cz], innerR, innerR, 14, opts.hubCol ?? opts.rimCol);
   for (let k = 0; k < 6; k++) {
    const ba = (Math.PI * 2 * k) / 6;
    addOBox(mbMetal, rx, cy + Math.cos(ba) * (innerR * 0.82), cz + Math.sin(ba) * (innerR * 0.82), 0.014, 0.018, 0.018, opts.rotorCol ?? opts.rimCol);
   }
  }
  }
}
function addLoftZ(mb, stations, segs, rgba, opts = {}) {
  const nSeg = Math.max(8, segs);
  const ao = opts.ao ?? 1.0;
  const aoScale = opts.aoScale ?? 1.2;
  const ringPts = stations.map(([z, cx, cy, rx, ry, pow = 1.0]) => {
  const sx = Math.max(0.006, rx);
  const sy = Math.max(0.006, ry);
  const pts = [];
  for (let i = 0; i <= nSeg; i++) {
   const a = (Math.PI * 2 * i) / nSeg;
   const ca = Math.cos(a), sa = Math.sin(a);
   const px = cx + sx * Math.sign(ca) * Math.pow(Math.abs(ca), pow);
   const py = cy + sy * Math.sign(sa) * Math.pow(Math.abs(sa), pow);
   pts.push([px, py, z]);
  }
  return { z, cx, cy, sx, sy, pts };
  });
  const starts = [];
  for (let s = 0; s < ringPts.length; s++) {
  starts.push(mb.vertexCount);
  const cur = ringPts[s];
  const prev = ringPts[Math.max(0, s - 1)];
  const next = ringPts[Math.min(ringPts.length - 1, s + 1)];
  for (let i = 0; i <= nSeg; i++) {
   const p = cur.pts[i];
   const pi = cur.pts[(i + 1) % nSeg];
   const pm = cur.pts[(i + nSeg - 1) % nSeg];
   const tA = vSub(pi, pm);
   const tZ = vSub(next.pts[i], prev.pts[i]);
   const n = vNorm(...vCross(tA, tZ));
   const cVal = typeof opts.colorFn === "function" ? opts.colorFn(p[0], p[1], p[2], n[1]) : rgba;
   mb.addVertex(p[0], p[1], p[2], n[0], n[1], n[2], i / nSeg, s / (ringPts.length - 1), aoShade(cVal, p[1], n[1], ao, aoScale));
  }
  }
  for (let s = 0; s < ringPts.length - 1; s++) {
  const a0 = starts[s], b0 = starts[s + 1];
  for (let i = 0; i < nSeg; i++) {
   mb.addQuad(a0 + i, a0 + i + 1, b0 + i + 1, b0 + i);
  }
  }
  if (opts.cap !== false) {
  const r0 = ringPts[0];
  const c0 = mb.addVertex(r0.cx, r0.cy, r0.z, 0, 0, -1, 0.5, 0.5, aoShade(rgba, r0.cy, -0.1, ao, aoScale));
  const s0 = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
   const p = r0.pts[i];
   mb.addVertex(p[0], p[1], p[2], 0, 0, -1, (p[0] - r0.cx) * 0.5, (p[1] - r0.cy) * 0.5, aoShade(rgba, p[1], -0.1, ao, aoScale));
  }
  for (let i = 0; i < nSeg; i++) mb.addTriangle(c0, s0 + i + 1, s0 + i);
  const rN = ringPts[ringPts.length - 1];
  const cN = mb.addVertex(rN.cx, rN.cy, rN.z, 0, 0, 1, 0.5, 0.5, aoShade(rgba, rN.cy, 0.1, ao, aoScale));
  const sN = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
   const p = rN.pts[i];
   mb.addVertex(p[0], p[1], p[2], 0, 0, 1, (p[0] - rN.cx) * 0.5, (p[1] - rN.cy) * 0.5, aoShade(rgba, p[1], 0.1, ao, aoScale));
  }
  for (let i = 0; i < nSeg; i++) mb.addTriangle(cN, sN + i, sN + i + 1);
  }
}
function addCurvedFender(mb, cx, cy, cz, radius, width, startAng, endAng, segs, rgba, thickness = 0.016) {
  const hw = width * 0.5;
  const rIn = radius;
  const rOut = radius + thickness;
  for (let i = 0; i < segs; i++) {
  const a0 = startAng + ((endAng - startAng) * i) / segs;
  const a1 = startAng + ((endAng - startAng) * (i + 1)) / segs;
  const c0 = Math.cos(a0), s0 = Math.sin(a0);
  const c1 = Math.cos(a1), s1 = Math.sin(a1);
  const o0L = [cx - hw, cy + rOut * c0, cz + rOut * s0];
  const o0R = [cx + hw, cy + rOut * c0, cz + rOut * s0];
  const o1R = [cx + hw, cy + rOut * c1, cz + rOut * s1];
  const o1L = [cx - hw, cy + rOut * c1, cz + rOut * s1];
  const i0L = [cx - hw, cy + rIn * c0, cz + rIn * s0];
  const i0R = [cx + hw, cy + rIn * c0, cz + rIn * s0];
  const i1R = [cx + hw, cy + rIn * c1, cz + rIn * s1];
  const i1L = [cx - hw, cy + rIn * c1, cz + rIn * s1];
  mb.addFlatQuad(o0L, o0R, o1R, o1L, rgba, { aoStrength: 0.25 });
  mb.addFlatQuad(i0R, i0L, i1L, i1R, shadeColor(rgba, 0.72), { aoStrength: 0.35 });
  mb.addFlatQuad(o0R, i0R, i1R, o1R, shadeColor(rgba, 0.88), { aoStrength: 0.28 });
  mb.addFlatQuad(i0L, o0L, o1L, i1L, shadeColor(rgba, 0.88), { aoStrength: 0.28 });
  }
}
function addHelixSpring(mb, p0, p1, coilR, wireR, turns, segsPerTurn, tubeSegs, rgba) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const t = [dx / len, dy / len, dz / len];
  const ref = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = vNorm(...vCross(t, ref));
  const v = vNorm(...vCross(t, u));
  const total = Math.max(8, Math.round(turns * segsPerTurn));
  const pts = [];
  for (let i = 0; i <= total; i++) {
  const f = i / total;
  const a = f * turns * Math.PI * 2;
  const ca = Math.cos(a), sa = Math.sin(a);
  pts.push([
   p0[0] + dx * f + (u[0] * ca + v[0] * sa) * coilR,
   p0[1] + dy * f + (u[1] * ca + v[1] * sa) * coilR,
   p0[2] + dz * f + (u[2] * ca + v[2] * sa) * coilR,
  ]);
  }
  addPTube(mb, pts, wireR, tubeSegs, rgba);
}
function finalizePartNodes(scene, groups, requiredParts, shard) {
  const childIdxs = [];
  for (const part of requiredParts) {
  const g = groups[part];
  childIdxs.push(scene.addNode({ name: part, mesh: g.index }));
  }
  scene.addNode({
  name: shard.id + "_Root",
  children: childIdxs,
  isRoot: true,
  extras: { shardId: shard.id, wave: shard.wave, license: "MIT" },
  });
}
function buildManifest(shard, stats) {
  return {
  id: shard.id,
  wave: shard.wave,
  title: shard.title,
  category: shard.category,
  version: "1.0.0",
  license: "MIT",
  authorAlias: "agyr",
  glbFile: shard.glbFile,
  builderScript: "build_" + shard.id + ".mjs",
  lat: shard.lat,
  lon: shard.lon,
  catedralOffsetM: shard.catedralOffsetM,
  yawDeg: shard.yawDeg,
  streetFrontAzimuthDeg: shard.streetFrontAzimuthDeg,
  dimensionsM: shard.dimensionsM,
  uiAccentHex: sanitizeHex(shard.uiAccentHex, "#FF6B00"),
  parts: shard.requiredParts.slice(),
  triangles: stats.triangles,
  vertices: stats.vertices,
  kb: stats.kb,
  };
}
function buildDeliveryMoto(scene, shard) {
  const rng = makeRng(hashStr(shard.id + "|" + shard.title));
  const vShift = Math.round((rng() - 0.5) * 24);
  const cBody = hexToLinear(tintHex(shard.paletteHexes[0], vShift, Math.round(vShift * 0.4), -Math.round(vShift * 0.2)));
  const cDark = hexToLinear(tintHex(shard.paletteHexes[1], vShift >> 2, vShift >> 2, vShift >> 2));
  const cTrim = hexToLinear(tintHex(shard.paletteHexes[2], -vShift >> 1, Math.round(vShift * 0.2), 0));
  const cAccent = hexToLinear(sanitizeHex(shard.uiAccentHex, "#2D6A4F"));
  const cRubber = hexToLinear("#1B1917");
  const cSteel = hexToLinear("#B6ACA0");
  const cChrome = hexToLinear("#DCD4C9");
  const cSeat = hexToLinear("#2A231E");
  const cLensW = hexToLinear("#FFF1CC");
  const cLensA = hexToLinear("#FF8C1A");
  const cLensR = hexToLinear("#E03A1E");
  const cGlass = hexToLinear("#4D463D");
  const mPaint = scene.addMaterial("MotoPaint", { roughnessFactor: 0.34, metallicFactor: 0.35 });
  const mDark = scene.addMaterial("MotoDarkFrame", { roughnessFactor: 0.52, metallicFactor: 0.62 });
  const mSteel = scene.addMaterial("MotoSteel", { roughnessFactor: 0.28, metallicFactor: 0.88 });
  const mRubber = scene.addMaterial("MotoRubber", { roughnessFactor: 0.86, metallicFactor: 0.04 });
  const mSeat = scene.addMaterial("MotoSeat", { roughnessFactor: 0.72, metallicFactor: 0.05 });
  const mEmWarm = scene.addMaterial("LampWarm", { roughnessFactor: 0.18, metallicFactor: 0.05, emissiveFactor: [0.95, 0.76, 0.38] });
  const mEmRed = scene.addMaterial("LampRed", { roughnessFactor: 0.22, metallicFactor: 0.05, emissiveFactor: [0.85, 0.14, 0.06] });
  const mGlass = scene.addMaterial("SmokeScreen", { roughnessFactor: 0.14, metallicFactor: 0.32 });
  const groups = {};
  for (const p of shard.requiredParts) groups[p] = scene.createMeshGroup(p);
  const wfT = groups.wheel_front.addPrimitive(mRubber, "wf_tire");
  const wfM = groups.wheel_front.addPrimitive(mSteel, "wf_rim");
  const wfB = groups.wheel_front.addPrimitive(mDark, "wf_brake");
  addWheelAssembly(wfT, wfM, wfB, 0, 0.68, 0.305, 0.095, 0.215, 10, {
  tireCol: cRubber, rimCol: cDark, rimLipCol: cChrome, hubCol: cSteel,
  spokeCol: cChrome, rotorCol: cSteel, brakeSides: [1], uSegs: 36, vSegs: 12,
  treadCount: 22, treadAmp: 0.007,
  });
  const wrT = groups.wheel_rear.addPrimitive(mRubber, "wr_tire");
  const wrM = groups.wheel_rear.addPrimitive(mSteel, "wr_rim");
  const wrB = groups.wheel_rear.addPrimitive(mDark, "wr_brake");
  addWheelAssembly(wrT, wrM, wrB, 0, -0.66, 0.305, 0.115, 0.212, 10, {
  tireCol: cRubber, rimCol: cDark, rimLipCol: cChrome, hubCol: cSteel,
  spokeCol: cChrome, rotorCol: cTrim, brakeSides: [-1], uSegs: 36, vSegs: 12,
  treadCount: 22, treadAmp: 0.008,
  });
  const chP = groups.vehicle_chassis.addPrimitive(mPaint, "ch_paint");
  const chD = groups.vehicle_chassis.addPrimitive(mDark, "ch_dark");
  const chS = groups.vehicle_chassis.addPrimitive(mSteel, "ch_steel");
  const chR = groups.vehicle_chassis.addPrimitive(mRubber, "ch_rubber");
  for (const sgn of [-1, 1]) {
  addCylBetween(chS, [sgn * 0.095, 0.305, 0.68], [sgn * 0.095, 0.60, 0.565], 0.022, 0.022, 12, cSteel);
  addCylBetween(chD, [sgn * 0.095, 0.56, 0.58], [sgn * 0.095, 0.90, 0.445], 0.025, 0.026, 12, cDark);
  for (let k = 0; k < 5; k++) {
   const f = k / 5;
   addTorusVec(chR, [sgn * 0.095, 0.52 + f * 0.08, 0.595 - f * 0.03], [0, 0.93, -0.37], 0.026, 0.006, 12, 6, cRubber);
  }
  }
  addOBox(chD, 0, 0.72, 0.51, 0.24, 0.036, 0.09, cDark, [0.36, 0, 0]);
  addOBox(chD, 0, 0.89, 0.44, 0.24, 0.036, 0.09, cDark, [0.36, 0, 0]);
  addPTube(chD, [[0, 0.88, 0.42], [0, 0.80, 0.24], [0, 0.68, -0.05], [0, 0.58, -0.35], [0, 0.62, -0.78]], 0.022, 10, cDark);
  for (const sgn of [-1, 1]) {
  addPTube(chD, [[sgn * 0.04, 0.78, 0.36], [sgn * 0.09, 0.46, 0.25], [sgn * 0.09, 0.27, 0.04], [sgn * 0.095, 0.31, -0.25], [sgn * 0.095, 0.58, -0.36]], 0.017, 10, cDark);
  addCylBetween(chD, [sgn * 0.10, 0.45, -0.28], [sgn * 0.13, 0.69, -0.82], 0.014, 0.014, 8, cDark);
  addOBox(chD, sgn * 0.105, 0.31, -0.45, 0.032, 0.052, 0.46, cDark);
  addCylBetween(chS, [sgn * 0.135, 0.33, -0.62], [sgn * 0.135, 0.66, -0.52], 0.014, 0.014, 8, cChrome);
  addHelixSpring(chP, [sgn * 0.135, 0.37, -0.608], [sgn * 0.135, 0.62, -0.532], 0.027, 0.0055, 7, 10, 6, cAccent);
  addCylBetween(chD, [sgn * 0.11, 0.27, -0.05], [sgn * 0.24, 0.27, -0.05], 0.012, 0.012, 8, cDark);
  addCylBetween(chR, [sgn * 0.16, 0.27, -0.05], [sgn * 0.25, 0.27, -0.05], 0.018, 0.018, 8, cRubber);
  }
  addPTube(chD, [[-0.08, 0.24, -0.14], [-0.11, 0.15, -0.26], [0.11, 0.15, -0.26], [0.08, 0.24, -0.14]], 0.011, 8, cDark);
  addBevelBox(chS, 0, 0.33, 0.02, 0.22, 0.20, 0.32, 0.028, shadeColor(cDark, 1.35));
  for (const sgn of [-1, 1]) {
  addCylBetween(chS, [sgn * 0.105, 0.32, 0.04], [sgn * 0.135, 0.32, 0.04], 0.088, 0.078, 16, cSteel);
  }
  addCylBetween(chD, [0, 0.40, 0.08], [0, 0.59, 0.16], 0.068, 0.074, 14, shadeColor(cDark, 1.4));
  for (let i = 0; i < 8; i++) {
  const f = i / 7;
  addOBox(chS, 0, 0.42 + f * 0.14, 0.09 + f * 0.06, 0.18 + (i % 2) * 0.012, 0.008, 0.16 + (i > 4 ? 0.03 : 0), cSteel, [-0.38, 0, 0]);
  }
  addOBox(chD, 0, 0.50, -0.12, 0.15, 0.16, 0.18, cDark);
  addOBox(chD, -0.098, 0.35, -0.35, 0.022, 0.032, 0.56, cDark, [0.08, 0, 0]);
  addOBox(chD, -0.098, 0.26, -0.36, 0.022, 0.018, 0.55, shadeColor(cSteel, 0.72), [-0.05, 0, 0]);
  addPTube(chS, [[0.04, 0.47, 0.18], [0.11, 0.36, 0.26], [0.15, 0.22, 0.12], [0.16, 0.22, -0.22], [0.17, 0.28, -0.44]], 0.018, 10, cChrome);
  addCylBetween(chD, [0.17, 0.28, -0.42], [0.175, 0.36, -0.88], 0.048, 0.052, 16, cDark);
  addCylBetween(chS, [0.175, 0.36, -0.88], [0.176, 0.37, -0.92], 0.046, 0.026, 14, cChrome);
  addOBox(chS, 0.22, 0.33, -0.64, 0.012, 0.068, 0.34, cSteel, [-0.17, 0, 0]);
  addLoftZ(chP, [
  [-0.12, 0, 0.67, 0.07, 0.06, 0.8],
  [0.02, 0, 0.74, 0.135, 0.11, 0.78],
  [0.18, 0, 0.79, 0.165, 0.125, 0.74],
  [0.32, 0, 0.77, 0.13, 0.105, 0.76],
  [0.41, 0, 0.73, 0.07, 0.06, 0.82],
  ], 16, cBody);
  addCylBetween(chS, [0, 0.895, 0.22], [0, 0.915, 0.22], 0.036, 0.034, 12, cChrome);
  for (const sgn of [-1, 1]) {
  addOBox(chR, sgn * 0.155, 0.74, 0.12, 0.016, 0.09, 0.22, cRubber, [0.06, sgn * -0.14, 0]);
  addBevelBox(chP, sgn * 0.12, 0.56, -0.20, 0.055, 0.16, 0.36, 0.012, cAccent, [0.08, 0, 0]);
  }
  addCurvedFender(chP, 0, 0.305, 0.68, 0.335, 0.125, -0.95, 0.88, 14, cBody, 0.015);
  addCurvedFender(chD, 0, 0.305, -0.66, 0.34, 0.145, -1.05, 0.45, 12, cDark, 0.016);
  for (const sgn of [-1, 1]) {
  addPTube(chD, [[sgn * 0.14, 0.69, -0.45], [sgn * 0.22, 0.70, -0.52], [sgn * 0.22, 0.70, -0.98], [sgn * 0.12, 0.70, -0.98]], 0.013, 8, cDark);
  }
  for (let i = 0; i < 4; i++) {
  const rz = -0.54 - i * 0.13;
  addCylBetween(chD, [-0.22, 0.70, rz], [0.22, 0.70, rz], 0.010, 0.010, 6, cDark);
  }
  const boxW = 0.48 + (rng() * 0.04 - 0.02);
  const boxH = 0.46 + (rng() * 0.04 - 0.02);
  const boxD = 0.46;
  const boxCZ = -0.74;
  const boxCY = 0.715 + boxH * 0.5;
  addBevelBox(chP, 0, boxCY, boxCZ, boxW, boxH, boxD, 0.032, rng() > 0.3 ? cBody : cAccent);
  addBevelBox(chP, 0, boxCY + boxH * 0.36, boxCZ, boxW + 0.018, 0.085, boxD + 0.018, 0.024, shadeColor(cBody, 1.08));
  addOBox(chD, 0, boxCY + boxH * 0.28, boxCZ, boxW + 0.026, 0.018, boxD + 0.026, cDark);
  for (const sx of [-1, 1]) {
  for (const sz of [-1, 1]) {
   addOBox(chD, sx * (boxW * 0.48), boxCY, boxCZ + sz * (boxD * 0.48), 0.04, boxH * 0.96, 0.04, cDark);
  }
  addOBox(chP, sx * (boxW * 0.506), boxCY + 0.04, boxCZ, 0.012, 0.045, boxD * 0.80, cTrim);
  addOBox(chP, sx * (boxW * 0.506), boxCY - 0.06, boxCZ, 0.012, 0.028, boxD * 0.72, cLensW);
  addBevelBox(chD, sx * (boxW * 0.515), boxCY - 0.12, boxCZ, 0.03, 0.12, 0.24, 0.008, shadeColor(cAccent, 0.85));
  }
  addOBox(chP, 0, boxCY + 0.02, boxCZ - boxD * 0.506, boxW * 0.78, 0.055, 0.012, cTrim);
  addOBox(chP, 0, boxCY - 0.08, boxCZ - boxD * 0.506, boxW * 0.60, 0.026, 0.012, cLensW);
  for (const sx of [-1, 1]) {
  addOBox(chS, sx * 0.12, boxCY + boxH * 0.25, boxCZ - boxD * 0.515, 0.035, 0.065, 0.022, cChrome);
  }
  addPTube(chD, [[-0.08, boxCY + boxH * 0.41, boxCZ], [-0.07, boxCY + boxH * 0.48, boxCZ], [0.07, boxCY + boxH * 0.48, boxCZ], [0.08, boxCY + boxH * 0.41, boxCZ]], 0.011, 8, cDark);
  const hsS = groups.handlebars_and_seat.addPrimitive(mSeat, "hs_seat");
  const hsD = groups.handlebars_and_seat.addPrimitive(mDark, "hs_dark");
  const hsM = groups.handlebars_and_seat.addPrimitive(mSteel, "hs_metal");
  const hsR = groups.handlebars_and_seat.addPrimitive(mRubber, "hs_rubber");
  addLoftZ(hsS, [
  [-0.49, 0, 0.72, 0.11, 0.048, 0.65],
  [-0.36, 0, 0.73, 0.135, 0.056, 0.65],
  [-0.22, 0, 0.715, 0.125, 0.052, 0.65],
  [-0.09, 0, 0.70, 0.095, 0.044, 0.72],
  ], 14, cSeat);
  for (let i = 0; i < 6; i++) {
  addOBox(hsS, 0, 0.768 - (i > 3 ? 0.012 : 0), -0.44 + i * 0.058, 0.20, 0.012, 0.016, shadeColor(cSeat, 1.25));
  }
  addCylBetween(hsM, [-0.06, 0.90, 0.43], [-0.06, 0.96, 0.42], 0.016, 0.016, 8, cChrome);
  addCylBetween(hsM, [0.06, 0.90, 0.43], [0.06, 0.96, 0.42], 0.016, 0.016, 8, cChrome);
  addPTube(hsM, [
  [-0.36, 1.01, 0.34], [-0.26, 1.00, 0.38], [-0.12, 0.96, 0.42],
  [0.12, 0.96, 0.42], [0.26, 1.00, 0.38], [0.36, 1.01, 0.34],
  ], 0.012, 10, cChrome);
  addCylBetween(hsD, [-0.20, 0.99, 0.39], [0.20, 0.99, 0.39], 0.008, 0.008, 6, cDark);
  for (const sgn of [-1, 1]) {
  addCylBetween(hsR, [sgn * 0.26, 1.00, 0.38], [sgn * 0.375, 1.012, 0.335], 0.018, 0.018, 10, cRubber);
  addCylBetween(hsM, [sgn * 0.26, 1.00, 0.415], [sgn * 0.365, 1.005, 0.395], 0.007, 0.006, 6, cChrome);
  addOBox(hsD, sgn * 0.22, 1.015, 0.395, 0.045, 0.036, 0.034, cDark);
  addPTube(hsD, [[sgn * 0.22, 1.03, 0.39], [sgn * 0.27, 1.15, 0.40], [sgn * 0.33, 1.18, 0.39]], 0.006, 6, cDark);
  addBevelBox(hsD, sgn * 0.345, 1.185, 0.39, 0.115, 0.068, 0.026, 0.010, cDark);
  addOBox(hsM, sgn * 0.345, 1.185, 0.375, 0.095, 0.052, 0.006, cChrome);
  }
  for (const sgn of [-1, 1]) {
  addCylBetween(hsD, [sgn * 0.048, 0.94, 0.48], [sgn * 0.048, 1.00, 0.505], 0.038, 0.040, 14, cDark);
  addCylBetween(hsM, [sgn * 0.048, 0.995, 0.502], [sgn * 0.048, 1.005, 0.508], 0.035, 0.035, 12, cTrim);
  }
  const ltD = groups.lights_and_trim.addPrimitive(mDark, "lt_dark");
  const ltM = groups.lights_and_trim.addPrimitive(mSteel, "lt_chrome");
  const ltW = groups.lights_and_trim.addPrimitive(mEmWarm, "lt_warm");
  const ltR = groups.lights_and_trim.addPrimitive(mEmRed, "lt_red");
  const ltG = groups.lights_and_trim.addPrimitive(mGlass, "lt_glass");
  addCylBetween(ltD, [0, 0.84, 0.49], [0, 0.84, 0.625], 0.072, 0.092, 20, cDark);
  addTorusVec(ltM, [0, 0.84, 0.625], [0, 0, 1], 0.088, 0.012, 20, 6, cChrome);
  addOBox(ltW, 0, 0.84, 0.626, 0.13, 0.13, 0.018, cLensW);
  for (const sgn of [-1, 1]) {
  addOBox(ltD, sgn * 0.095, 0.835, 0.535, 0.016, 0.045, 0.11, cDark);
  addCylBetween(ltD, [sgn * 0.11, 0.84, 0.54], [sgn * 0.165, 0.84, 0.54], 0.008, 0.008, 6, cDark);
  addBevelBox(ltW, sgn * 0.18, 0.84, 0.54, 0.036, 0.028, 0.032, 0.006, cLensA);
  addCylBetween(ltD, [sgn * 0.12, 0.64, -0.94], [sgn * 0.175, 0.64, -0.94], 0.008, 0.008, 6, cDark);
  addBevelBox(ltW, sgn * 0.19, 0.64, -0.94, 0.036, 0.028, 0.032, 0.006, cLensA);
  addOBox(ltW, sgn * 0.116, 0.52, 0.59, 0.008, 0.032, 0.052, cLensA);
  }
  if (rng() > 0.25) {
  addOBox(ltG, 0, 1.03, 0.53, 0.28, 0.18, 0.014, cGlass, [-0.46, 0, 0]);
  addOBox(ltD, 0, 0.94, 0.56, 0.22, 0.02, 0.03, cDark);
  }
  addBevelBox(ltD, 0, 0.65, -0.99, 0.135, 0.068, 0.055, 0.012, cDark);
  addOBox(ltR, 0, 0.65, -1.018, 0.11, 0.044, 0.016, cLensR);
  addOBox(ltD, 0, 0.54, -0.99, 0.16, 0.12, 0.012, cDark, [0.22, 0, 0]);
  addOBox(ltM, 0, 0.535, -1.00, 0.145, 0.095, 0.008, cTrim, [0.22, 0, 0]);
  finalizePartNodes(scene, groups, shard.requiredParts, shard);
}

export function build() {
  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  buildDeliveryMoto(scene, SHARD);
  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);
  const manifest = buildManifest(SHARD, stats);
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  return { stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { stats } = build();
  console.log(`[BUILT] ${SHARD.id} | ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]}m | maxY=${stats.bboxMax[1]}m`);
}
