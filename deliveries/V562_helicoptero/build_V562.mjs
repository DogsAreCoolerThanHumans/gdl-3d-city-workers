#!/usr/bin/env node
/**
 * Procedural glTF 2.0 builder for V562: Helicoptero Halcon Zapopan — Centro Historico
 * Wave 19 | MIT License | Author: agyr
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {"id":"V562","wave":19,"category":"vehicle","title":"Helicoptero Halcon Zapopan — Centro Historico","lat":20.684697,"lon":-103.460352,"catedralOffsetM":[-11732.7,0,-883.2],"yawDeg":34,"streetFrontAzimuthDeg":34,"dimensionsM":{"widthX":3.2,"heightY":3.45,"depthZ":11.8},"uiAccentHex":"#2D6A4F","paletteHexes":["#22201E","#E6DFD4","#FF6B00"],"requiredParts":["aircraft_fuselage","main_rotor","tail_rotor","landing_skids","cockpit_glass"],"glbFile":"V562_helicoptero.glb","targetTris":{"min":8000,"max":42000},"maxFileKb":3072};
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
function addAirfoilBlade(mb, rootP, tipP, cRoot, cTip, tRoot, tTip, pitchRad, chordSegs, spanSegs, rgba, opts = {}) {
  const axis = vNorm(...vSub(tipP, rootP));
  const upRef = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const chordDir0 = vNorm(...vCross(axis, upRef));
  const thickDir0 = vNorm(...vCross(chordDir0, axis));
  const cp = Math.cos(pitchRad), sp = Math.sin(pitchRad);
  const cDir = [
  chordDir0[0] * cp + thickDir0[0] * sp,
  chordDir0[1] * cp + thickDir0[1] * sp,
  chordDir0[2] * cp + thickDir0[2] * sp,
  ];
  const tDir = [
  -chordDir0[0] * sp + thickDir0[0] * cp,
  -chordDir0[1] * sp + thickDir0[1] * cp,
  -chordDir0[2] * sp + thickDir0[2] * cp,
  ];
  const nC = Math.max(8, chordSegs);
  const nS = Math.max(2, spanSegs);
  const stripeStart = opts.stripeStart ?? 0.84;
  const stripeCol = opts.stripeCol ?? rgba;
  const tipCol = opts.tipCol ?? rgba;
  const ringData = [];
  for (let s = 0; s <= nS; s++) {
  const f = s / nS;
  const ctr = [
   rootP[0] + (tipP[0] - rootP[0]) * f,
   rootP[1] + (tipP[1] - rootP[1]) * f,
   rootP[2] + (tipP[2] - rootP[2]) * f,
  ];
  const chord = cRoot + (cTip - cRoot) * f;
  const thick = tRoot + (tTip - tRoot) * f;
  const col = f >= 0.92 ? tipCol : f >= stripeStart ? stripeCol : rgba;
  const pts = [];
  for (let i = 0; i <= nC; i++) {
   const a = (Math.PI * 2 * i) / nC;
   const u = Math.cos(a) * 0.5;
   const camber = 0.06 * Math.sin(Math.max(0, 0.5 - u) * Math.PI);
   const tScale = Math.sin(a) * 0.5 * (0.72 + 0.28 * (u + 0.5));
   pts.push([
    ctr[0] + cDir[0] * (u * chord) + tDir[0] * ((tScale + camber) * thick),
    ctr[1] + cDir[1] * (u * chord) + tDir[1] * ((tScale + camber) * thick),
    ctr[2] + cDir[2] * (u * chord) + tDir[2] * ((tScale + camber) * thick),
   ]);
  }
  ringData.push({ ctr, pts, col });
  }
  const starts = [];
  for (let s = 0; s <= nS; s++) {
  starts.push(mb.vertexCount);
  const cur = ringData[s];
  const prev = ringData[Math.max(0, s - 1)];
  const next = ringData[Math.min(nS, s + 1)];
  for (let i = 0; i <= nC; i++) {
   const p = cur.pts[i];
   const pi = cur.pts[(i + 1) % nC];
   const pm = cur.pts[(i + nC - 1) % nC];
   const tA = vSub(pi, pm);
   const tS = vSub(next.pts[i], prev.pts[i]);
   const n = vNorm(...vCross(tS, tA));
   mb.addVertex(p[0], p[1], p[2], n[0], n[1], n[2], i / nC, s / nS, aoShade(cur.col, p[1], n[1], 1.0, 2.2));
  }
  }
  for (let s = 0; s < nS; s++) {
  const a0 = starts[s], b0 = starts[s + 1];
  for (let i = 0; i < nC; i++) {
   mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
  }
  }
  for (const [endIdx, dirSign] of [[0, -1], [nS, 1]]) {
  const rd = ringData[endIdx];
  const nx = axis[0] * dirSign, ny = axis[1] * dirSign, nz = axis[2] * dirSign;
  const ci = mb.addVertex(rd.ctr[0], rd.ctr[1], rd.ctr[2], nx, ny, nz, 0.5, 0.5, aoShade(rd.col, rd.ctr[1], ny, 1.0, 2.2));
  const vs = rd.pts.map((p) => mb.addVertex(p[0], p[1], p[2], nx, ny, nz, 0.5, 0.5, aoShade(rd.col, p[1], ny, 1.0, 2.2)));
  for (let i = 0; i < nC; i++) {
   if (dirSign > 0) mb.addTriangle(ci, vs[i], vs[i + 1]);
   else mb.addTriangle(ci, vs[i + 1], vs[i]);
  }
  }
}
function buildHelicopter(scene, shard) {
  const rng = makeRng(hashStr(shard.id + "|" + shard.title));
  const vShift = Math.round((rng() - 0.5) * 16);
  const cDark = hexToLinear(tintHex(shard.paletteHexes[0], vShift >> 1, vShift >> 2, vShift >> 2));
  const cIvory = hexToLinear(tintHex(shard.paletteHexes[1], -4, -4, -6));
  const cOrange = hexToLinear(tintHex(shard.paletteHexes[2], vShift, Math.round(vShift * 0.3), -4));
  const cGreen = hexToLinear(sanitizeHex(shard.uiAccentHex, "#2D6A4F"));
  const cSteel = hexToLinear("#B7AFA4");
  const cTi = hexToLinear("#6E665C");
  const cSeat = hexToLinear("#322C27");
  const cGlass = hexToLinear("#3B3630");
  const cLensW = hexToLinear("#FFF1CC");
  const cLensA = hexToLinear("#FF8414");
  const cLensR = hexToLinear("#DC3218");
  const mHull = scene.addMaterial("HeliHull", { roughnessFactor: 0.34, metallicFactor: 0.42 });
  const mTrim = scene.addMaterial("HeliTrim", { roughnessFactor: 0.38, metallicFactor: 0.32 });
  const mMetal = scene.addMaterial("HeliMetal", { roughnessFactor: 0.28, metallicFactor: 0.86 });
  const mBlade = scene.addMaterial("HeliBlade", { roughnessFactor: 0.46, metallicFactor: 0.25 });
  const mGlass = scene.addMaterial("HeliGlass", { roughnessFactor: 0.12, metallicFactor: 0.38 });
  const mEmWarm = scene.addMaterial("HeliBeaconW", { roughnessFactor: 0.18, metallicFactor: 0.05, emissiveFactor: [0.95, 0.72, 0.28] });
  const mEmRed = scene.addMaterial("HeliBeaconR", { roughnessFactor: 0.20, metallicFactor: 0.05, emissiveFactor: [0.92, 0.16, 0.06] });
  const groups = {};
  for (const p of shard.requiredParts) groups[p] = scene.createMeshGroup(p);
  const fuH = groups.aircraft_fuselage.addPrimitive(mHull, "fu_hull");
  const fuT = groups.aircraft_fuselage.addPrimitive(mTrim, "fu_trim");
  const fuM = groups.aircraft_fuselage.addPrimitive(mMetal, "fu_metal");
  const fuW = groups.aircraft_fuselage.addPrimitive(mEmWarm, "fu_beacon_w");
  const fuR = groups.aircraft_fuselage.addPrimitive(mEmRed, "fu_beacon_r");
  const hullStations = [
  [-0.15, 0, 1.56, 0.30, 0.26, 0.85],
  [0.25, 0, 1.52, 0.46, 0.39, 0.80],
  [0.75, 0, 1.49, 0.68, 0.56, 0.74],
  [1.25, 0, 1.45, 0.88, 0.72, 0.68],
  [1.95, 0, 1.42, 0.96, 0.78, 0.64],
  [2.75, 0, 1.40, 0.96, 0.78, 0.64],
  [3.55, 0, 1.36, 0.89, 0.71, 0.68],
  [4.15, 0, 1.27, 0.78, 0.60, 0.72],
  [4.65, 0, 1.18, 0.59, 0.44, 0.79],
  [5.05, 0, 1.10, 0.38, 0.28, 0.86],
  [5.35, 0, 1.04, 0.16, 0.12, 0.95],
  ];
  addLoftZ(fuH, hullStations, 28, cDark, {
  colorFn: (x, y, z) => {
   if (y > 1.72) return cIvory;
   if (y > 1.16 && y < 1.34 && Math.abs(x) > 0.42 && z > 0.5 && z < 4.5) return cOrange;
   if (y > 1.04 && y <= 1.16 && Math.abs(x) > 0.40 && z > 0.8 && z < 4.2) return cGreen;
   return cDark;
  },
  aoScale: 2.2,
  });
  addLoftZ(fuH, [
  [-0.10, 0, 1.98, 0.36, 0.24, 0.72],
  [0.50, 0, 2.22, 0.57, 0.35, 0.62],
  [1.20, 0, 2.33, 0.67, 0.41, 0.60],
  [1.95, 0, 2.34, 0.68, 0.42, 0.60],
  [2.55, 0, 2.26, 0.59, 0.35, 0.62],
  [3.05, 0, 2.16, 0.44, 0.24, 0.68],
  ], 22, cIvory, {
  colorFn: (_x, y) => (y > 2.48 ? cDark : cIvory),
  aoScale: 2.4,
  });
  for (const sgn of [-1, 1]) {
  addBevelBox(fuT, sgn * 0.62, 2.20, 2.08, 0.28, 0.34, 0.82, 0.036, cDark);
  addTorusVec(fuM, [sgn * 0.62, 2.20, 2.49], [0, 0, 1], 0.115, 0.020, 14, 6, cTi);
  for (let g = 0; g < 6; g++) {
   addOBox(fuM, sgn * 0.62, 2.09 + g * 0.042, 2.495, 0.19, 0.015, 0.028, cTi);
  }
  addOBox(fuM, sgn * 0.96, 1.46, 2.38, 0.016, 0.92, 0.022, cTi);
  addOBox(fuM, sgn * 0.96, 1.46, 1.38, 0.016, 0.84, 0.022, cTi);
  addOBox(fuM, sgn * 0.965, 1.24, 2.02, 0.022, 0.032, 0.14, cSteel);
  addOBox(fuT, sgn * 0.935, 1.88, 1.82, 0.024, 0.026, 1.42, cTi);
  addOBox(fuT, sgn * 0.955, 1.25, 2.65, 0.014, 0.16, 0.65, cOrange);
  addOBox(fuM, sgn * 0.945, 1.02, 2.15, 0.018, 0.035, 1.20, cDark);
  for (let h = 0; h < 3; h++) {
   addOBox(fuM, sgn * 0.72, 1.44 + h * 0.22, 0.62, 0.028, 0.032, 0.075, cTi);
  }
  addBevelBox(fuT, sgn * 0.34, 1.26, 3.05, 0.36, 0.12, 0.40, 0.02, cSeat);
  addBevelBox(fuT, sgn * 0.34, 1.54, 2.86, 0.34, 0.46, 0.10, 0.02, cSeat, [-0.14, 0, 0]);
  addBevelBox(fuT, sgn * 0.34, 1.82, 2.82, 0.20, 0.14, 0.09, 0.016, cDark);
  addCylBetween(fuM, [sgn * 0.32, 1.24, 3.38], [sgn * 0.32, 1.48, 3.30], 0.014, 0.014, 8, cTi);
  }
  addOBox(fuT, 0, 1.44, 3.78, 0.88, 0.22, 0.34, cDark);
  for (let m = -1; m <= 1; m++) {
  addOBox(fuW, m * 0.24, 1.45, 3.60, 0.16, 0.11, 0.016, cLensA);
  }
  for (let l = 0; l < 8; l++) {
  addOBox(fuM, 0, 2.52, 0.75 + l * 0.10, 0.56, 0.016, 0.035, cTi);
  }
  addCylBetween(fuM, [0, 2.26, 0.42], [0, 2.24, -0.35], 0.22, 0.19, 24, cTi);
  addCylBetween(fuM, [0, 2.24, -0.35], [0, 2.23, -0.44], 0.17, 0.15, 22, cDark);
  addTorusVec(fuM, [0, 2.23, -0.42], [0, 0, 1], 0.16, 0.018, 16, 6, cSteel);
  for (let v = 0; v < 6; v++) {
  const va = (Math.PI * 2 * v) / 6;
  addOBox(fuM, Math.cos(va) * 0.08, 2.23 + Math.sin(va) * 0.08, -0.38, 0.10, 0.014, 0.06, cTi, [0, 0, va]);
  }
  addLoftZ(fuH, [
  [-5.25, 0, 1.98, 0.14, 0.22, 0.72],
  [-4.50, 0, 1.92, 0.17, 0.24, 0.72],
  [-3.70, 0, 1.85, 0.22, 0.28, 0.73],
  [-2.80, 0, 1.78, 0.26, 0.30, 0.74],
  [-1.80, 0, 1.70, 0.32, 0.33, 0.75],
  [-0.85, 0, 1.62, 0.39, 0.36, 0.77],
  [0.05, 0, 1.56, 0.44, 0.38, 0.78],
  ], 20, cDark, {
  colorFn: (_x, y, z) => (z < -3.0 && z > -4.2 ? cOrange : y > 1.82 ? cIvory : cDark),
  aoScale: 2.2,
  });
  addOBox(fuT, 0, 2.02, -2.55, 0.16, 0.10, 4.90, cIvory, [0.075, 0, 0]);
  for (const sgn of [-1, 1]) {
  addOBox(fuM, sgn * 0.28, 1.76, -2.20, 0.020, 0.028, 3.60, cTi, [0.07, 0, 0]);
  for (let p = 0; p < 3; p++) {
   addOBox(fuT, sgn * 0.30, 1.72 + p * 0.07, -1.10 - p * 1.15, 0.014, 0.14, 0.24, cTi);
  }
  }
  for (const sgn of [-1, 1]) {
  addAirfoilBlade(
   fuT, [sgn * 0.18, 1.83, -3.55], [sgn * 1.08, 1.84, -3.72],
   0.56, 0.38, 0.08, 0.055, 0.04, 10, 4, cOrange, { stripeStart: 0.78, stripeCol: cIvory, tipCol: cDark }
  );
  addBevelBox(fuH, sgn * 1.08, 1.90, -3.72, 0.045, 0.48, 0.42, 0.010, cDark, [0, 0, sgn * -0.06]);
  addOBox(fuM, sgn * 0.65, 1.87, -3.65, 0.022, 0.08, 0.36, cTi);
  }
  addAirfoilBlade(
  fuH, [0, 2.02, -4.90], [0, 2.98, -5.45],
  0.88, 0.46, 0.12, 0.07, 0.0, 12, 4, cDark, { stripeStart: 0.70, stripeCol: cOrange, tipCol: cIvory }
  );
  addAirfoilBlade(
  fuH, [0, 1.86, -4.85], [0, 1.24, -5.30],
  0.58, 0.28, 0.09, 0.05, 0.0, 10, 4, cDark, { stripeStart: 0.65, stripeCol: cOrange, tipCol: cOrange }
  );
  addPTube(fuM, [[0, 1.26, -5.25], [0, 1.02, -5.56], [0, 1.22, -5.46]], 0.022, 10, cTi);
  addOBox(fuM, 0, 2.52, 2.95, 0.024, 0.34, 0.14, cSteel, [-0.55, 0, 0]);
  addOBox(fuM, 0, 0.56, 3.85, 0.022, 0.24, 0.12, cSteel, [0.55, 0, 0]);
  addCylBetween(fuM, [0, 2.15, -1.65], [0, 2.58, -1.80], 0.014, 0.008, 8, cSteel);
  addCylBetween(fuM, [0, 2.08, -3.15], [0, 2.38, -3.22], 0.012, 0.007, 8, cSteel);
  addCylBetween(fuM, [0, 1.48, -2.10], [0, 1.16, -2.25], 0.012, 0.008, 8, cSteel);
  addCylBetween(fuM, [0, 2.12, -0.75], [0, 2.24, -0.75], 0.068, 0.056, 14, cIvory);
  addCylBetween(fuM, [0, 0.82, 4.30], [0, 0.68, 4.30], 0.16, 0.14, 18, cDark);
  for (const sgn of [-1, 1]) addOBox(fuM, sgn * 0.19, 0.62, 4.31, 0.03, 0.16, 0.08, cTi);
  fuH.addSphere(0, 0.56, 4.32, 0.18, 0.18, 0.18, 10, 14, cDark);
  addCylBetween(fuM, [-0.05, 0.56, 4.44], [-0.05, 0.56, 4.535], 0.068, 0.065, 16, cTi);
  addTorusVec(fuM, [-0.05, 0.56, 4.535], [0, 0, 1], 0.062, 0.012, 12, 6, cSteel);
  addCylBetween(fuM, [0.065, 0.56, 4.44], [0.065, 0.56, 4.53], 0.042, 0.040, 14, cTi);
  addOBox(fuW, -0.05, 0.56, 4.54, 0.075, 0.075, 0.014, cLensA);
  addOBox(fuW, 0.065, 0.56, 4.535, 0.045, 0.045, 0.012, cLensW);
  addCylBetween(fuM, [0.56, 0.86, 3.55], [0.84, 0.72, 3.58], 0.028, 0.024, 10, cDark);
  addCylBetween(fuH, [0.88, 0.72, 3.40], [0.88, 0.72, 3.74], 0.125, 0.145, 20, cDark);
  addTorusVec(fuM, [0.88, 0.72, 3.74], [0, 0, 1], 0.135, 0.014, 12, 6, cSteel);
  for (let f = 0; f < 5; f++) addOBox(fuM, 0.88, 0.72, 3.44 + f * 0.045, 0.27, 0.27, 0.010, cTi);
  addOBox(fuW, 0.88, 0.72, 3.748, 0.16, 0.16, 0.018, cLensW);
  if (rng() > 0.2) {
  addPTube(fuM, [[0.62, 2.02, 2.00], [1.06, 2.02, 2.00], [1.14, 1.98, 2.00]], 0.036, 12, cSteel);
  addCylBetween(fuH, [1.00, 2.02, 1.88], [1.00, 2.02, 2.12], 0.11, 0.11, 16, cOrange);
  }
  addBevelBox(fuR, -1.09, 1.88, -3.72, 0.055, 0.06, 0.09, 0.01, cLensR);
  addBevelBox(fuT, 1.09, 1.88, -3.72, 0.055, 0.06, 0.09, 0.01, cGreen);
  fuW.addSphere(0, 3.00, -5.45, 0.055, 0.065, 0.055, 8, 12, cLensA);
  fuR.addSphere(0, 0.62, 1.80, 0.052, 0.048, 0.052, 8, 12, cLensR);
  addCylBetween(fuM, [0, 1.04, 5.30], [0, 1.04, 5.60], 0.014, 0.008, 10, cSteel);
  const glG = groups.cockpit_glass.addPrimitive(mGlass, "gl_panes");
  const glF = groups.cockpit_glass.addPrimitive(mHull, "gl_mullions");
  addLoftZ(glG, [
  [3.52, 0, 1.38, 0.905, 0.725, 0.66],
  [4.00, 0, 1.30, 0.825, 0.640, 0.69],
  [4.48, 0, 1.21, 0.680, 0.515, 0.75],
  [4.92, 0, 1.13, 0.475, 0.355, 0.82],
  ], 20, cGlass);
  for (const sgn of [-1, 1]) {
  addBevelBox(glG, sgn * 0.945, 1.56, 2.95, 0.055, 0.56, 0.92, 0.018, cGlass);
  addBevelBox(glG, sgn * 0.945, 1.56, 1.88, 0.055, 0.52, 0.82, 0.018, cGlass);
  addCylBetween(glF, [sgn * 0.72, 1.55, 3.60], [sgn * 0.42, 1.50, 4.95], 0.028, 0.026, 10, cDark);
  addCylBetween(glF, [sgn * 0.72, 1.02, 3.60], [sgn * 0.42, 1.02, 4.95], 0.028, 0.026, 10, cDark);
  addCylBetween(glF, [sgn * 0.14, 1.46, 4.55], [sgn * 0.36, 1.20, 4.88], 0.012, 0.010, 6, cDark);
  }
  addCylBetween(glF, [0, 1.94, 3.55], [0, 1.48, 4.92], 0.032, 0.028, 10, cDark);
  const skM = groups.landing_skids.addPrimitive(mMetal, "sk_tubes");
  const skD = groups.landing_skids.addPrimitive(mHull, "sk_pads");
  const skidR = 0.052;
  const skidY = skidR;
  for (const sgn of [-1, 1]) {
  const sx = sgn * 1.16;
  addCylBetween(skM, [sx, skidY, 0.55], [sx, skidY, 3.55], skidR, skidR, 20, cSteel);
  addPTube(skM, [
   [sx, skidY, 3.55], [sx, skidY + 0.05, 3.82],
   [sx, skidY + 0.18, 4.02], [sx, skidY + 0.36, 4.14],
  ], skidR * 0.96, 14, cSteel);
  addCylBetween(skM, [sx, skidY, 0.44], [sx, skidY, 0.56], 0.032, skidR, 12, cDark);
  for (const pz of [0.95, 2.05, 3.20]) {
   addOBox(skD, sx, 0.018, pz, 0.13, 0.036, 0.28, cDark);
  }
  addOBox(skD, sgn * 1.06, 0.36, 2.35, 0.16, 0.028, 0.85, cTi);
  for (let t = 0; t < 10; t++) {
   addOBox(skM, sgn * 1.06, 0.378, 1.98 + t * 0.082, 0.145, 0.010, 0.020, cSteel);
  }
  }
  for (const cz of [1.15, 3.10]) {
  addPTube(skM, [
   [-1.16, skidY + 0.02, cz], [-0.94, 0.46, cz],
   [-0.58, 0.72, cz], [0.58, 0.72, cz],
   [0.94, 0.46, cz], [1.16, skidY + 0.02, cz],
  ], 0.044, 18, cSteel);
  for (const sgn of [-1, 1]) {
   addTorusVec(skD, [sgn * 1.16, skidY + 0.02, cz], [0, 0, 1], 0.054, 0.014, 12, 6, cDark);
   addOBox(skD, sgn * 1.16, skidY + 0.04, cz, 0.14, 0.09, 0.16, cDark);
   addOBox(skD, sgn * 0.56, 0.71, cz, 0.12, 0.10, 0.16, cDark);
   addTorusVec(skD, [sgn * 0.90, 0.48, cz], [sgn * 0.36, 0.26, 0], 0.050, 0.012, 10, 6, cTi);
  }
  }
  const mrM = groups.main_rotor.addPrimitive(mMetal, "mr_hub");
  const mrB = groups.main_rotor.addPrimitive(mBlade, "mr_blades");
  const mastZ = 1.98;
  addCylBetween(mrM, [0, 2.52, mastZ], [0, 2.86, mastZ], 0.24, 0.16, 24, cTi);
  for (let b = 0; b < 12; b++) {
  const ba = (Math.PI * 2 * b) / 12;
  addCylBetween(mrM, [Math.cos(ba) * 0.21, 2.58, mastZ + Math.sin(ba) * 0.21], [Math.cos(ba) * 0.21, 2.63, mastZ + Math.sin(ba) * 0.21], 0.014, 0.014, 6, cSteel);
  }
  addCylBetween(mrM, [0, 2.84, mastZ], [0, 3.22, mastZ], 0.092, 0.088, 24, cSteel);
  addTorusVec(mrM, [0, 2.95, mastZ], [0, 1, 0], 0.21, 0.022, 18, 6, cDark);
  addTorusVec(mrM, [0, 3.01, mastZ], [0, 1, 0], 0.20, 0.020, 18, 6, cSteel);
  addCylBetween(mrM, [0, 3.10, mastZ], [0, 3.28, mastZ], 0.20, 0.19, 24, cTi);
  mrM.addSphere(0, 3.28, mastZ, 0.19, 0.10, 0.19, 10, 16, cDark);
  const bladeR = 3.25;
  const phase0 = 0.66 + (rng() * 0.22);
  for (let b = 0; b < 4; b++) {
  const ang = phase0 + (Math.PI * 0.5 * b);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const px = -sa, pz = ca;
  const pGrip = [ca * 0.42, 3.17, mastZ + sa * 0.42];
  const pTip = [ca * bladeR, 3.24, mastZ + sa * bladeR];
  addCylBetween(mrM, [ca * 0.18, 3.02, mastZ + sa * 0.18], [ca * 0.24, 3.16, mastZ + sa * 0.24], 0.013, 0.013, 8, cSteel);
  addCylBetween(mrM, [ca * 0.14, 3.16, mastZ + sa * 0.14], pGrip, 0.068, 0.056, 14, cTi);
  addCylBetween(mrM, [ca * 0.36, 3.11, mastZ + sa * 0.36], [ca * 0.36, 3.23, mastZ + sa * 0.36], 0.022, 0.022, 10, cOrange);
  addCylBetween(mrM, [ca * 0.28 + px * 0.065, 3.16, mastZ + sa * 0.28 + pz * 0.065], [ca * 0.40 + px * 0.045, 3.17, mastZ + sa * 0.40 + pz * 0.045], 0.016, 0.016, 8, cDark);
  if (b % 2 === 0) {
   addPTube(mrM, [[ca * 0.14, 2.95, mastZ + sa * 0.14], [ca * 0.24, 3.05, mastZ + sa * 0.24], [ca * 0.15, 3.13, mastZ + sa * 0.15]], 0.011, 6, cSteel);
  }
  addAirfoilBlade(mrB, pGrip, pTip, 0.28, 0.24, 0.048, 0.030, 0.11, 14, 8, cDark, {
   stripeStart: 0.80, stripeCol: cOrange, tipCol: cIvory,
  });
  addCylBetween(mrM, [ca * 0.46 + px * 0.13, 3.175, mastZ + sa * 0.46 + pz * 0.13], [ca * 3.10 + px * 0.11, 3.24, mastZ + sa * 3.10 + pz * 0.11], 0.008, 0.007, 6, cSteel);
  }
  const trM = groups.tail_rotor.addPrimitive(mMetal, "tr_hub");
  const trB = groups.tail_rotor.addPrimitive(mBlade, "tr_blades");
  const trZ = -5.18;
  const trY = 2.06;
  addCylBetween(trM, [-0.14, trY, trZ], [-0.36, trY, trZ], 0.095, 0.072, 20, cTi);
  addCylBetween(trM, [-0.35, trY, trZ], [-0.42, trY, trZ], 0.056, 0.046, 16, cDark);
  addTorusVec(trM, [-0.38, trY, trZ], [1, 0, 0], 0.068, 0.013, 12, 6, cSteel);
  for (let b = 0; b < 4; b++) {
  const ta = 0.45 + b * Math.PI * 0.5 + (b % 2 === 1 ? 0.22 : 0);
  const xOff = b < 2 ? -0.34 : -0.39;
  const trTip = [xOff, trY + Math.cos(ta) * 0.56, trZ + Math.sin(ta) * 0.56];
  addCylBetween(trM, [-0.41, trY, trZ], [xOff, trY + Math.cos(ta) * 0.11, trZ + Math.sin(ta) * 0.11], 0.009, 0.009, 6, cSteel);
  addAirfoilBlade(trB, [xOff, trY + Math.cos(ta) * 0.08, trZ + Math.sin(ta) * 0.08], trTip, 0.11, 0.095, 0.022, 0.015, 0.10, 10, 5, cDark, {
   stripeStart: 0.72, stripeCol: cOrange, tipCol: cIvory,
  });
  }
  finalizePartNodes(scene, groups, shard.requiredParts, shard);
}

export function build() {
  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  buildHelicopter(scene, SHARD);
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
