#!/usr/bin/env node
/**
 * Procedural glTF 2.0 builder for V747: Moto Naked Urbana Chapultepec — Servicio Express
 * Wave 19 | MIT License | Author: agyr
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {"id":"V747","wave":19,"category":"vehicle","title":"Moto Naked Urbana Chapultepec — Servicio Express","lat":20.678902,"lon":-103.43407,"catedralOffsetM":[-9000.3,0,-241.6],"yawDeg":104.5,"streetFrontAzimuthDeg":104.5,"dimensionsM":{"widthX":0.84,"heightY":1.18,"depthZ":2.12},"uiAccentHex":"#FF6B00","paletteHexes":["#2B2623","#C85A28","#D8914E"],"requiredParts":["vehicle_chassis","wheel_front","wheel_rear","handlebars_and_seat","lights_and_trim"],"glbFile":"V747_moto_naked_u.glb","targetTris":{"min":8000,"max":42000},"maxFileKb":3072};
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
function buildNakedMoto(scene, shard) {
  const rng = makeRng(hashStr(shard.id + "|" + shard.title));
  const vShift = Math.round((rng() - 0.5) * 24);
  const cDark = hexToLinear(tintHex(shard.paletteHexes[0], vShift >> 1, vShift >> 2, vShift >> 2));
  const cBody = hexToLinear(tintHex(shard.paletteHexes[1], vShift, Math.round(vShift * 0.4), -Math.round(vShift * 0.2)));
  const cGold = hexToLinear(tintHex(shard.paletteHexes[2], Math.round(vShift * 0.4), 0, -4));
  const cAccent = hexToLinear(sanitizeHex(shard.uiAccentHex, "#FF6B00"));
  const cRubber = hexToLinear("#181614");
  const cSteel = hexToLinear("#BEB4A8");
  const cChrome = hexToLinear("#E0D7CA");
  const cSeat = hexToLinear("#25201D");
  const cLensW = hexToLinear("#FFF2D0");
  const cLensA = hexToLinear("#FF8414");
  const cLensR = hexToLinear("#E0341A");
  const mPaint = scene.addMaterial("NakedPaint", { roughnessFactor: 0.28, metallicFactor: 0.48 });
  const mDark = scene.addMaterial("NakedDark", { roughnessFactor: 0.48, metallicFactor: 0.65 });
  const mGold = scene.addMaterial("NakedGold", { roughnessFactor: 0.26, metallicFactor: 0.85 });
  const mSteel = scene.addMaterial("NakedSteel", { roughnessFactor: 0.24, metallicFactor: 0.90 });
  const mRubber = scene.addMaterial("NakedRubber", { roughnessFactor: 0.88, metallicFactor: 0.04 });
  const mSeat = scene.addMaterial("NakedSeat", { roughnessFactor: 0.78, metallicFactor: 0.04 });
  const mEmWarm = scene.addMaterial("NakedLampW", { roughnessFactor: 0.16, metallicFactor: 0.05, emissiveFactor: [0.98, 0.80, 0.42] });
  const mEmRed = scene.addMaterial("NakedLampR", { roughnessFactor: 0.20, metallicFactor: 0.05, emissiveFactor: [0.90, 0.15, 0.06] });
  const groups = {};
  for (const p of shard.requiredParts) groups[p] = scene.createMeshGroup(p);
  const wfT = groups.wheel_front.addPrimitive(mRubber, "wf_tire");
  const wfM = groups.wheel_front.addPrimitive(mSteel, "wf_rim");
  const wfB = groups.wheel_front.addPrimitive(mGold, "wf_brake");
  addWheelAssembly(wfT, wfM, wfB, 0, 0.71, 0.31, 0.125, 0.222, 5, {
  tireCol: cRubber, rimCol: cDark, rimLipCol: cAccent, hubCol: cSteel,
  spokeCol: cDark, rotorCol: cSteel, brakeSides: [-1, 1], splitY: true,
  spokeR: 0.011, uSegs: 36, vSegs: 12, treadCount: 24, treadAmp: 0.005,
  });
  const wrT = groups.wheel_rear.addPrimitive(mRubber, "wr_tire");
  const wrM = groups.wheel_rear.addPrimitive(mSteel, "wr_rim");
  const wrB = groups.wheel_rear.addPrimitive(mGold, "wr_brake");
  addWheelAssembly(wrT, wrM, wrB, 0, -0.70, 0.315, 0.185, 0.222, 5, {
  tireCol: cRubber, rimCol: cDark, rimLipCol: cAccent, hubCol: cSteel,
  spokeCol: cDark, rotorCol: cGold, brakeSides: [-1, 1], splitY: true,
  spokeR: 0.012, uSegs: 36, vSegs: 14, treadCount: 24, treadAmp: 0.005,
  });
  const chP = groups.vehicle_chassis.addPrimitive(mPaint, "ch_paint");
  const chD = groups.vehicle_chassis.addPrimitive(mDark, "ch_dark");
  const chG = groups.vehicle_chassis.addPrimitive(mGold, "ch_gold");
  const chS = groups.vehicle_chassis.addPrimitive(mSteel, "ch_steel");
  for (const sgn of [-1, 1]) {
  addCylBetween(chS, [sgn * 0.105, 0.31, 0.71], [sgn * 0.105, 0.56, 0.60], 0.024, 0.024, 12, cChrome);
  addCylBetween(chG, [sgn * 0.105, 0.54, 0.608], [sgn * 0.105, 0.87, 0.465], 0.029, 0.030, 14, cGold);
  addBevelBox(chG, sgn * 0.102, 0.35, 0.56, 0.038, 0.082, 0.056, 0.008, cGold);
  }
  addBevelBox(chD, 0, 0.68, 0.54, 0.26, 0.04, 0.10, 0.008, cDark, [0.36, 0, 0]);
  addBevelBox(chD, 0, 0.86, 0.46, 0.26, 0.04, 0.10, 0.008, cDark, [0.36, 0, 0]);
  for (const sgn of [-1, 1]) {
  addPTube(chP, [
   [sgn * 0.06, 0.84, 0.42], [sgn * 0.16, 0.74, 0.24],
   [sgn * 0.145, 0.56, -0.02], [sgn * 0.125, 0.40, -0.22],
  ], 0.016, 10, cBody);
  addPTube(chP, [
   [sgn * 0.06, 0.68, 0.38], [sgn * 0.15, 0.56, 0.20],
   [sgn * 0.13, 0.43, -0.04], [sgn * 0.125, 0.40, -0.22],
  ], 0.015, 10, cBody);
  addCylBetween(chP, [sgn * 0.155, 0.72, 0.22], [sgn * 0.145, 0.56, 0.16], 0.010, 0.010, 6, cBody);
  addCylBetween(chP, [sgn * 0.145, 0.56, 0.16], [sgn * 0.145, 0.56, -0.02], 0.010, 0.010, 6, cBody);
  addCylBetween(chP, [sgn * 0.145, 0.56, -0.02], [sgn * 0.13, 0.43, -0.04], 0.010, 0.010, 6, cBody);
  addCylBetween(chD, [sgn * 0.12, 0.58, -0.20], [sgn * 0.10, 0.88, -0.84], 0.014, 0.012, 8, cDark);
  addCylBetween(chD, [sgn * 0.12, 0.42, -0.22], [sgn * 0.105, 0.76, -0.62], 0.013, 0.011, 8, cDark);
  addBevelBox(chD, sgn * 0.14, 0.315, -0.46, 0.036, 0.072, 0.50, 0.008, cDark);
  addOBox(chS, sgn * 0.15, 0.36, -0.22, 0.016, 0.08, 0.12, cSteel);
  addCylBetween(chS, [sgn * 0.155, 0.34, -0.24], [sgn * 0.245, 0.34, -0.24], 0.011, 0.011, 8, cChrome);
  }
  addCylBetween(chS, [0, 0.36, -0.34], [0, 0.62, -0.20], 0.018, 0.018, 10, cChrome);
  addHelixSpring(chP, [0, 0.39, -0.32], [0, 0.58, -0.22], 0.038, 0.007, 6, 12, 6, cAccent);
  addBevelBox(chD, 0, 0.36, 0.04, 0.29, 0.26, 0.36, 0.032, shadeColor(cDark, 1.32));
  for (const sgn of [-1, 1]) {
  addCylBetween(chS, [sgn * 0.135, 0.35, 0.06], [sgn * 0.175, 0.35, 0.06], 0.092, 0.080, 16, shadeColor(cGold, 0.85));
  }
  addBevelBox(chD, 0, 0.54, 0.14, 0.25, 0.18, 0.16, 0.022, shadeColor(cDark, 1.45), [-0.36, 0, 0]);
  addBevelBox(chD, 0, 0.49, 0.34, 0.32, 0.22, 0.045, 0.008, cDark, [-0.26, 0, 0]);
  for (let i = 0; i < 9; i++) {
  addOBox(chS, 0, 0.40 + i * 0.022, 0.366 - i * 0.006, 0.29, 0.007, 0.012, cSteel, [-0.26, 0, 0]);
  }
  addLoftZ(chP, [
  [-0.14, 0, 0.21, 0.13, 0.055, 0.72],
  [0.08, 0, 0.20, 0.155, 0.068, 0.68],
  [0.29, 0, 0.23, 0.12, 0.05, 0.75],
  ], 14, cDark);
  for (const sgn of [-1, 1]) {
  addPTube(chG, [
   [sgn * 0.065, 0.50, 0.22], [sgn * 0.085, 0.36, 0.31],
   [sgn * 0.095, 0.19, 0.18], [0.06 + sgn * 0.04, 0.19, -0.14],
   [0.17, 0.28, -0.34],
  ], 0.019, 10, cGold);
  }
  addCylBetween(chS, [0.17, 0.28, -0.34], [0.21, 0.46, -0.68], 0.042, 0.060, 18, cSteel);
  addCylBetween(chD, [0.21, 0.46, -0.68], [0.216, 0.488, -0.73], 0.058, 0.036, 16, cDark);
  addLoftZ(chP, [
  [-0.16, 0, 0.72, 0.085, 0.065, 0.75],
  [0.00, 0, 0.80, 0.17, 0.12, 0.68],
  [0.18, 0, 0.86, 0.205, 0.135, 0.62],
  [0.34, 0, 0.83, 0.165, 0.12, 0.66],
  [0.44, 0, 0.76, 0.09, 0.07, 0.76],
  ], 18, cBody);
  addCylBetween(chS, [0, 0.99, 0.19], [0, 1.008, 0.19], 0.042, 0.040, 14, cChrome);
  for (const sgn of [-1, 1]) {
  addBevelBox(chP, sgn * 0.195, 0.70, 0.30, 0.055, 0.18, 0.30, 0.014, cBody, [-0.28, sgn * -0.18, sgn * -0.10]);
  addOBox(chG, sgn * 0.215, 0.72, 0.33, 0.022, 0.10, 0.18, cAccent, [-0.28, sgn * -0.18, sgn * -0.10]);
  }
  addLoftZ(chP, [
  [-0.95, 0, 0.92, 0.035, 0.035, 0.75],
  [-0.78, 0, 0.88, 0.095, 0.058, 0.62],
  [-0.56, 0, 0.81, 0.145, 0.075, 0.62],
  [-0.42, 0, 0.74, 0.125, 0.068, 0.68],
  ], 16, cBody);
  addCurvedFender(chD, 0, 0.31, 0.71, 0.335, 0.145, -0.82, 0.78, 14, cDark, 0.014);
  addCurvedFender(chD, 0, 0.315, -0.70, 0.34, 0.195, -0.35, 0.88, 12, cDark, 0.014);
  const hsS = groups.handlebars_and_seat.addPrimitive(mSeat, "hs_seat");
  const hsD = groups.handlebars_and_seat.addPrimitive(mDark, "hs_dark");
  const hsM = groups.handlebars_and_seat.addPrimitive(mSteel, "hs_metal");
  const hsR = groups.handlebars_and_seat.addPrimitive(mRubber, "hs_rubber");
  const hsW = groups.handlebars_and_seat.addPrimitive(mEmWarm, "hs_tft");
  addLoftZ(hsS, [
  [-0.46, 0, 0.75, 0.11, 0.045, 0.62],
  [-0.31, 0, 0.725, 0.14, 0.048, 0.62],
  [-0.14, 0, 0.735, 0.105, 0.044, 0.72],
  ], 14, cSeat);
  addLoftZ(hsS, [
  [-0.84, 0, 0.905, 0.075, 0.036, 0.62],
  [-0.65, 0, 0.875, 0.115, 0.042, 0.62],
  [-0.50, 0, 0.845, 0.108, 0.040, 0.65],
  ], 12, shadeColor(cSeat, 1.15));
  addOBox(hsM, 0, 0.895, 0.445, 0.11, 0.052, 0.045, cGold);
  addPTube(hsD, [
  [-0.37, 0.945, 0.36], [-0.27, 0.95, 0.40], [-0.14, 0.925, 0.435],
  [0.14, 0.925, 0.435], [0.27, 0.95, 0.40], [0.37, 0.945, 0.36],
  ], 0.014, 10, cDark);
  for (const sgn of [-1, 1]) {
  addCylBetween(hsR, [sgn * 0.265, 0.948, 0.40], [sgn * 0.368, 0.945, 0.36], 0.018, 0.018, 10, cRubber);
  addCylBetween(hsM, [sgn * 0.368, 0.945, 0.36], [sgn * 0.385, 0.944, 0.353], 0.017, 0.017, 10, cGold);
  addCylBetween(hsM, [sgn * 0.27, 0.946, 0.432], [sgn * 0.37, 0.935, 0.415], 0.007, 0.006, 6, cChrome);
  addOBox(hsD, sgn * 0.38, 1.005, 0.355, 0.014, 0.105, 0.024, cDark);
  addBevelBox(hsD, sgn * 0.37, 1.065, 0.355, 0.026, 0.062, 0.088, 0.007, cDark, [0, Math.PI * 0.5, 0]);
  addOBox(hsM, sgn * 0.37, 1.065, 0.340, 0.068, 0.044, 0.006, cChrome);
  }
  addBevelBox(hsD, 0, 0.985, 0.515, 0.155, 0.088, 0.036, 0.008, cDark, [-0.52, 0, 0]);
  addOBox(hsW, 0, 0.992, 0.502, 0.125, 0.060, 0.008, cLensA, [-0.52, 0, 0]);
  const ltD = groups.lights_and_trim.addPrimitive(mDark, "lt_dark");
  const ltM = groups.lights_and_trim.addPrimitive(mSteel, "lt_steel");
  const ltW = groups.lights_and_trim.addPrimitive(mEmWarm, "lt_warm");
  const ltR = groups.lights_and_trim.addPrimitive(mEmRed, "lt_red");
  addLoftZ(ltD, [
  [0.48, 0, 0.82, 0.11, 0.085, 0.65],
  [0.57, 0, 0.79, 0.105, 0.092, 0.62],
  [0.66, 0, 0.74, 0.075, 0.062, 0.72],
  ], 16, cDark);
  for (const sgn of [-1, 1]) {
  addCylBetween(ltW, [sgn * 0.042, 0.765, 0.635], [sgn * 0.042, 0.765, 0.655], 0.026, 0.024, 12, cLensW);
  addTorusVec(ltW, [sgn * 0.042, 0.765, 0.655], [0, 0, 1], 0.031, 0.005, 16, 6, cLensA);
  addBevelBox(ltW, sgn * 0.13, 0.75, 0.56, 0.042, 0.018, 0.024, 0.004, cLensA);
  addBevelBox(ltW, sgn * 0.105, 0.78, -0.92, 0.042, 0.018, 0.022, 0.004, cLensA);
  }
  addOBox(ltR, 0, 0.89, -0.955, 0.125, 0.026, 0.018, cLensR, [-0.18, 0, 0]);
  addOBox(ltD, 0, 0.80, -0.93, 0.036, 0.19, 0.022, cDark, [-0.62, 0, 0]);
  addOBox(ltM, 0, 0.71, -1.00, 0.16, 0.10, 0.010, cChrome, [-0.45, 0, 0]);
  for (const sgn of [-1, 1]) {
  addOBox(ltM, sgn * 0.155, 0.86, 0.19, 0.010, 0.028, 0.16, cGold, [0.10, sgn * -0.10, 0]);
  }
  finalizePartNodes(scene, groups, shard.requiredParts, shard);
}

export function build() {
  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  buildNakedMoto(scene, SHARD);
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
