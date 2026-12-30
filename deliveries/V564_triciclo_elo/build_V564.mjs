#!/usr/bin/env node
/**
 * Procedural glTF 2.0 builder for V564: Triciclo Elotes y Tejuino GDL — Centro Historico
 * Wave 19 | MIT License | Author: agyr
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {"id":"V564","wave":19,"category":"vehicle","title":"Triciclo Elotes y Tejuino GDL — Centro Historico","lat":20.67985,"lon":-103.431335,"catedralOffsetM":[-8715.9,0,-346.5],"yawDeg":14.5,"streetFrontAzimuthDeg":14.5,"dimensionsM":{"widthX":1.05,"heightY":1.62,"depthZ":2.2},"uiAccentHex":"#D8914E","paletteHexes":["#FF6B00","#2D6A4F","#F2E6D4"],"requiredParts":["vehicle_chassis","wheel_front","wheel_rear","handlebars_and_seat","lights_and_trim"],"glbFile":"V564_triciclo_elo.glb","targetTris":{"min":8000,"max":42000},"maxFileKb":3072};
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
function buildElotesTrike(scene, shard) {
  const rng = makeRng(hashStr(shard.id + "|" + shard.title));
  const vShift = Math.round((rng() - 0.5) * 20);
  const cMain = hexToLinear(tintHex(shard.paletteHexes[0], vShift, Math.round(vShift * 0.3), -4));
  const cGreen = hexToLinear(tintHex(shard.paletteHexes[1], -vShift >> 2, vShift >> 1, 0));
  const cCream = hexToLinear(tintHex(shard.paletteHexes[2], -6, -6, -8));
  const cAccent = hexToLinear(sanitizeHex(shard.uiAccentHex, "#D8914E"));
  const cSteel = hexToLinear("#C9C0B4");
  const cDark = hexToLinear("#272421");
  const cRubber = hexToLinear("#1B1917");
  const cWood = hexToLinear("#8C592C");
  const cSeat = hexToLinear("#3B281A");
  const cClay = hexToLinear("#B65C32");
  const cCorn = hexToLinear("#E7B842");
  const cLensW = hexToLinear("#FFE3A8");
  const cLensA = hexToLinear("#FF8014");
  const cLensR = hexToLinear("#E0341A");
  const mPaint = scene.addMaterial("TrikePaint", { roughnessFactor: 0.42, metallicFactor: 0.30 });
  const mSteel = scene.addMaterial("TrikeSteel", { roughnessFactor: 0.26, metallicFactor: 0.88 });
  const mDark = scene.addMaterial("TrikeDark", { roughnessFactor: 0.52, metallicFactor: 0.58 });
  const mRubber = scene.addMaterial("TrikeRubber", { roughnessFactor: 0.88, metallicFactor: 0.04 });
  const mWood = scene.addMaterial("TrikeWood", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const mCanvas = scene.addMaterial("TrikeCanvas", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const mEmWarm = scene.addMaterial("TrikeWarm", { roughnessFactor: 0.20, metallicFactor: 0.04, emissiveFactor: [0.98, 0.74, 0.32] });
  const mEmRed = scene.addMaterial("TrikeRed", { roughnessFactor: 0.22, metallicFactor: 0.04, emissiveFactor: [0.85, 0.14, 0.06] });
  const groups = {};
  for (const p of shard.requiredParts) groups[p] = scene.createMeshGroup(p);
  const wfT = groups.wheel_front.addPrimitive(mRubber, "wf_tire");
  const wfM = groups.wheel_front.addPrimitive(mSteel, "wf_rim");
  for (const sgn of [-1, 1]) {
  addWheelAssembly(wfT, wfM, null, sgn * 0.475, 0.50, 0.30, 0.052, 0.245, 16, {
   tireCol: cRubber, rimCol: cDark, rimLipCol: cSteel, hubCol: cSteel,
   spokeCol: cSteel, spokeR: 0.005, uSegs: 32, vSegs: 10, treadCount: 22, treadAmp: 0.005,
  });
  }
  const wrT = groups.wheel_rear.addPrimitive(mRubber, "wr_tire");
  const wrM = groups.wheel_rear.addPrimitive(mSteel, "wr_rim");
  addWheelAssembly(wrT, wrM, null, 0, -0.74, 0.31, 0.050, 0.255, 18, {
  tireCol: cRubber, rimCol: cSteel, rimLipCol: cSteel, hubCol: cSteel,
  spokeCol: cSteel, spokeR: 0.0045, uSegs: 32, vSegs: 10, treadCount: 24, treadAmp: 0.005,
  });
  const chP = groups.vehicle_chassis.addPrimitive(mPaint, "ch_paint");
  const chS = groups.vehicle_chassis.addPrimitive(mSteel, "ch_steel");
  const chD = groups.vehicle_chassis.addPrimitive(mDark, "ch_dark");
  const chW = groups.vehicle_chassis.addPrimitive(mWood, "ch_wood");
  const chC = groups.vehicle_chassis.addPrimitive(mCanvas, "ch_canvas");
  addCylBetween(chD, [-0.50, 0.30, 0.50], [0.50, 0.30, 0.50], 0.020, 0.020, 10, cDark);
  for (const sgn of [-1, 1]) {
  addOBox(chD, sgn * 0.35, 0.33, 0.50, 0.042, 0.05, 0.88, cDark);
  addCurvedFender(chP, sgn * 0.475, 0.30, 0.50, 0.325, 0.085, -1.0, 0.9, 10, cGreen, 0.012);
  addCylBetween(chP, [sgn * 0.03, 0.30, -0.32], [sgn * 0.068, 0.31, -0.74], 0.013, 0.011, 8, cGreen);
  addCylBetween(chP, [sgn * 0.025, 0.72, -0.34], [sgn * 0.068, 0.31, -0.74], 0.012, 0.010, 8, cGreen);
  }
  addCylBetween(chP, [0, 0.72, 0.02], [0, 0.30, -0.32], 0.022, 0.022, 10, cGreen);
  addCylBetween(chP, [0, 0.84, 0.05], [0, 0.72, -0.34], 0.018, 0.018, 8, cGreen);
  addCylBetween(chP, [0, 0.30, -0.32], [0, 0.76, -0.34], 0.020, 0.020, 10, cGreen);
  addCylBetween(chD, [-0.055, 0.30, -0.32], [0.055, 0.30, -0.32], 0.030, 0.030, 12, cDark);
  addCylBetween(chS, [0.052, 0.30, -0.32], [0.062, 0.30, -0.32], 0.095, 0.095, 20, cSteel);
  addCylBetween(chS, [0.068, 0.30, -0.32], [0.088, 0.44, -0.25], 0.010, 0.008, 6, cSteel);
  addOBox(chD, 0.13, 0.44, -0.25, 0.095, 0.022, 0.070, cDark);
  addCylBetween(chS, [-0.068, 0.30, -0.32], [-0.088, 0.16, -0.39], 0.010, 0.008, 6, cSteel);
  addOBox(chD, -0.13, 0.16, -0.39, 0.095, 0.022, 0.070, cDark);
  addOBox(chD, 0.058, 0.35, -0.53, 0.014, 0.016, 0.44, cDark);
  addOBox(chD, 0.058, 0.25, -0.53, 0.014, 0.016, 0.44, cDark);
  addCurvedFender(chP, 0, 0.31, -0.74, 0.335, 0.082, -1.2, 0.65, 12, cGreen, 0.012);
  addBevelBox(chP, 0, 0.63, 0.50, 0.78, 0.56, 0.94, 0.020, cMain);
  addOBox(chP, 0, 0.52, 0.50, 0.794, 0.20, 0.954, cGreen);
  addOBox(chP, 0, 0.77, 0.50, 0.794, 0.14, 0.954, cCream);
  for (const sx of [-1, 1]) {
  for (const sz of [-0.46, 0.46]) addOBox(chS, sx * 0.39, 0.63, 0.50 + sz, 0.024, 0.57, 0.024, cSteel);
  }
  addBevelBox(chS, 0, 0.925, 0.50, 0.84, 0.04, 1.00, 0.008, cSteel);
  addCylBetween(chS, [-0.19, 0.945, 0.67], [-0.19, 1.18, 0.67], 0.165, 0.172, 22, cSteel);
  addCylBetween(chS, [-0.19, 1.178, 0.67], [-0.19, 1.22, 0.67], 0.175, 0.08, 20, cSteel);
  addCylBetween(chD, [-0.19, 1.22, 0.67], [-0.19, 1.248, 0.67], 0.018, 0.024, 8, cDark);
  chW.addLathe(0.21, 0.945, 0.67, [[0.115, 0], [0.150, 0.06], [0.162, 0.12], [0.155, 0.19], [0.142, 0.235]], 20, cClay);
  addCylBetween(chW, [0.21, 1.18, 0.67], [0.21, 1.205, 0.67], 0.158, 0.158, 18, cWood);
  addCylBetween(chW, [0.21, 1.20, 0.67], [0.24, 1.33, 0.69], 0.010, 0.010, 6, cWood);
  addBevelBox(chP, -0.17, 1.035, 0.22, 0.36, 0.18, 0.28, 0.016, cGreen);
  addBevelBox(chC, -0.17, 1.135, 0.22, 0.37, 0.035, 0.29, 0.008, cCream);
  for (let i = 0; i < 4; i++) {
  addCylBetween(chC, [0.09 + i * 0.068, 0.945, 0.20 + (i % 2) * 0.08], [0.09 + i * 0.068, 1.08, 0.20 + (i % 2) * 0.08], 0.025, 0.022, 10, i === 2 ? cMain : cCream);
  addCylBetween(chP, [0.09 + i * 0.068, 1.08, 0.20 + (i % 2) * 0.08], [0.09 + i * 0.068, 1.115, 0.20 + (i % 2) * 0.08], 0.014, 0.004, 8, i === 1 ? cGreen : cMain);
  }
  for (let i = 0; i < 3; i++) {
  addCylBetween(chC, [-0.08 + i * 0.08, 0.97, 0.42], [-0.08 + i * 0.08, 0.97, 0.56], 0.022, 0.018, 8, cCorn);
  }
  for (const sx of [-1, 1]) {
  for (const sz of [0.08, 0.94]) {
   addCylBetween(chS, [sx * 0.39, 0.92, sz], [sx * 0.39, 1.50, sz], 0.013, 0.013, 8, cSteel);
  }
  }
  const nStripes = 9;
  const roofZ = 1.24;
  const stD = roofZ / nStripes;
  for (let i = 0; i < nStripes; i++) {
  const sc = i % 2 === 0 ? cMain : cCream;
  const pz = 0.50 - roofZ * 0.5 + (i + 0.5) * stD;
  addOBox(chC, -0.25, 1.545, pz, 0.52, 0.020, stD + 0.004, sc, [0, 0, 0.24]);
  addOBox(chC, 0.25, 1.545, pz, 0.52, 0.020, stD + 0.004, sc, [0, 0, -0.24]);
  for (const sgn of [-1, 1]) {
   addOBox(chC, sgn * 0.495, 1.445, pz, 0.014, 0.095, stD * 0.88, i % 2 === 0 ? cGreen : cCream);
  }
  }
  addOBox(chS, 0, 1.605, 0.50, 0.04, 0.028, roofZ + 0.02, cSteel);
  const hsD = groups.handlebars_and_seat.addPrimitive(mDark, "hs_dark");
  const hsS = groups.handlebars_and_seat.addPrimitive(mSteel, "hs_steel");
  const hsR = groups.handlebars_and_seat.addPrimitive(mRubber, "hs_rubber");
  const hsL = groups.handlebars_and_seat.addPrimitive(mWood, "hs_saddle");
  addCylBetween(hsS, [0, 0.82, 0.05], [0, 1.02, 0.03], 0.016, 0.016, 10, cSteel);
  addPTube(hsS, [
  [-0.31, 1.06, -0.10], [-0.25, 1.08, -0.02], [-0.14, 1.04, 0.03],
  [0.14, 1.04, 0.03], [0.25, 1.08, -0.02], [0.31, 1.06, -0.10],
  ], 0.012, 10, cSteel);
  for (const sgn of [-1, 1]) {
  addCylBetween(hsR, [sgn * 0.25, 1.08, -0.02], [sgn * 0.315, 1.058, -0.105], 0.018, 0.018, 8, cRubber);
  addCylBetween(hsS, [sgn * 0.24, 1.075, 0.01], [sgn * 0.31, 1.065, -0.055], 0.006, 0.006, 6, cDark);
  }
  addCylBetween(hsS, [0, 0.72, -0.34], [0, 0.90, -0.36], 0.015, 0.015, 8, cSteel);
  for (const sgn of [-1, 1]) {
  addHelixSpring(hsS, [sgn * 0.05, 0.85, -0.43], [sgn * 0.05, 0.92, -0.43], 0.016, 0.004, 4, 8, 5, cSteel);
  }
  addLoftZ(hsL, [
  [-0.49, 0, 0.935, 0.11, 0.028, 0.65],
  [-0.38, 0, 0.925, 0.085, 0.026, 0.72],
  [-0.25, 0, 0.93, 0.032, 0.020, 0.82],
  ], 12, cSeat);
  const ltD = groups.lights_and_trim.addPrimitive(mDark, "lt_dark");
  const ltS = groups.lights_and_trim.addPrimitive(mSteel, "lt_steel");
  const ltW = groups.lights_and_trim.addPrimitive(mEmWarm, "lt_warm");
  const ltR = groups.lights_and_trim.addPrimitive(mEmRed, "lt_red");
  const ltC = groups.lights_and_trim.addPrimitive(mCanvas, "lt_trim");
  addCylBetween(ltD, [0, 0.82, 0.96], [0, 0.82, 1.045], 0.048, 0.058, 16, cDark);
  addOBox(ltW, 0, 0.82, 1.048, 0.075, 0.075, 0.014, cLensW);
  for (const sgn of [-1, 1]) {
  addOBox(ltW, sgn * 0.34, 0.82, 0.985, 0.085, 0.036, 0.016, cLensA);
  for (let i = 0; i < 4; i++) {
   const bz = 0.12 + i * 0.25;
   addCylBetween(ltD, [sgn * 0.45, 1.48, bz], [sgn * 0.45, 1.43, bz], 0.005, 0.005, 6, cDark);
   mbAddBulb(ltW, sgn * 0.45, 1.405, bz, 0.020, cLensW);
  }
  }
  addOBox(ltR, 0, 0.65, -1.03, 0.068, 0.048, 0.018, cLensR);
  addOBox(ltD, 0, 0.65, -0.97, 0.014, 0.030, 0.11, cDark);
  addCylBetween(ltS, [0.16, 1.06, 0.04], [0.16, 1.09, 0.04], 0.026, 0.018, 10, cAccent);
  for (const sgn of [-1, 1]) {
  addOBox(ltC, sgn * 0.402, 0.77, 0.50, 0.012, 0.10, 0.74, cAccent);
  addOBox(ltC, sgn * 0.408, 0.77, 0.50, 0.008, 0.05, 0.62, cCream);
  }
  finalizePartNodes(scene, groups, shard.requiredParts, shard);
}
function mbAddBulb(mb, x, y, z, r, col) {
  mb.addSphere(x, y, z, r, r * 1.15, r, 6, 8, col);
}

export function build() {
  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  buildElotesTrike(scene, SHARD);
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
