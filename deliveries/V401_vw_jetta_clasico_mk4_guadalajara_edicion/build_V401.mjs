#!/usr/bin/env node
// Pure Node ESM procedural vehicle shard builder (MIT License)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"V401","wave":11,"category":"vehicle","title":"VW Jetta Clasico MK4 Guadalajara — Edicion Patria","lat":20.67356,"lon":-103.409901,"catedralOffsetM":[-6487.5,0,349.9],"yawDeg":122.2,"streetFrontAzimuthDeg":122.2,"priority":1,"targetTris":{"min":8500,"max":38000},"maxFileKb":3072,"dimensionsM":{"widthX":1.74,"heightY":1.44,"depthZ":4.38},"uiAccentHex":"#FF6B00","paletteHexes":["#8A2B22","#22201E","#D6CFC4","#4E4A45"],"architecturalBrief":"Realistic Mexican/Guadalajara street vehicle: VW Jetta Clasico MK4 Guadalajara — Edicion Patria. Dimensions 1.74x1.44x4.38m, grounded cleanly at Y=0.0, facing +Z forward, sculpted fenders/cabin/windshield/mirrors/bumpers/headlights and 4 separate wheel nodes (or 2 wheels for moto/bike) with baked COLOR_0 AO.","requiredParts":["vehicle_chassis","wheel_fl","wheel_fr","wheel_rl","wheel_rr","cabin_glass","lights_and_trim"],"deliveryDir":"deliveries/V401_vw_jetta_clasico_mk4_guadalajara_edicion","glbFile":"V401_vw_jetta_clasico_mk4_guadalajara_edicion.glb"};
const VARIANT = "jetta_mk4";
function makeRng(seedStr) {
let h = 2166136261 >>> 0;
for (let i = 0; i < seedStr.length; i++) {
h ^= seedStr.charCodeAt(i);
h = Math.imul(h, 16777619) >>> 0;
}
if (!h) h = 1337;
return () => {
h = (h + 0x6d2b79f5) >>> 0;
let t = Math.imul(h ^ (h >>> 15), 1 | h);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}
function safeHex(hex, fb = "#D8914E") {
const c = String(hex || "").trim();
if (!/^#[0-9a-fA-F]{6}$/.test(c)) return fb;
const r = parseInt(c.slice(1, 3), 16);
const g = parseInt(c.slice(3, 5), 16);
const b = parseInt(c.slice(5, 7), 16);
if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) return fb;
return c.toUpperCase();
}
function hexShift(hex, mul = 1.0) {
const c = safeHex(hex);
const r = Math.round(clamp(parseInt(c.slice(1, 3), 16) * mul, 0, 255));
const g = Math.round(clamp(parseInt(c.slice(3, 5), 16) * mul, 0, 255));
let b = Math.round(clamp(parseInt(c.slice(5, 7), 16) * mul, 0, 255));
if (b > r + 25 && b > 90) b = Math.max(0, r + 20);
if (g > 135 && b > 135 && r < 95) b = Math.min(b, 130);
return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}
function norm3(x, y, z) {
const l = Math.hypot(x, y, z);
return l < 1e-10 ? [0, 1, 0] : [x / l, y / l, z / l];
}
function cross3(ax, ay, az, bx, by, bz) {
return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}
function aoOf(y, ny, aoStr = 0.28, extra = 1.0) {
const h = Math.max(0, y);
const g = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 2.2));
const d = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.04 : 0.96;
return clamp(g * d * extra, 0.28, 1.06);
}
function addTri(mb, p0, p1, p2, rgba, aoStr = 0.28, extra = 1.0) {
const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
const c = cross3(e1[0], e1[1], e1[2], e2[0], e2[1], e2[2]);
if (Math.hypot(c[0], c[1], c[2]) < 1e-7) return;
const n = norm3(c[0], c[1], c[2]);
const i0 = mb.addVertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], p0[0] * 0.5, p0[2] * 0.5, shadeColor(rgba, aoOf(p0[1], n[1], aoStr, extra)));
const i1 = mb.addVertex(p1[0], p1[1], p1[2], n[0], n[1], n[2], p1[0] * 0.5, p1[2] * 0.5, shadeColor(rgba, aoOf(p1[1], n[1], aoStr, extra)));
const i2 = mb.addVertex(p2[0], p2[1], p2[2], n[0], n[1], n[2], p2[0] * 0.5, p2[2] * 0.5, shadeColor(rgba, aoOf(p2[1], n[1], aoStr, extra)));
mb.addTriangle(i0, i1, i2);
}
function addQ(mb, p0, p1, p2, p3, rgba, aoStr = 0.28, extra = 1.0) {
addTri(mb, p0, p1, p2, rgba, aoStr, extra);
addTri(mb, p0, p2, p3, rgba, aoStr, extra);
}
function addBoxRot(mb, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
const rx = opts.rx ?? 0;
const ry = opts.ry ?? 0;
const rz = opts.rz ?? 0;
const ao = opts.ao ?? 0.28;
const ex = opts.extraAO ?? 1.0;
const crx = Math.cos(rx), srx = Math.sin(rx);
const cry = Math.cos(ry), sry = Math.sin(ry);
const crz = Math.cos(rz), srz = Math.sin(rz);
const xf = (x, y, z) => {
let x1 = x * crz - y * srz, y1 = x * srz + y * crz, z1 = z;
let y2 = y1 * crx - z1 * srx, z2 = y1 * srx + z1 * crx, x2 = x1;
let x3 = x2 * cry + z2 * sry, z3 = -x2 * sry + z2 * cry, y3 = y2;
return [cx + x3, cy + y3, cz + z3];
};
const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
const v = [
xf(-hx, -hy, -hz), xf(hx, -hy, -hz), xf(hx, hy, -hz), xf(-hx, hy, -hz),
xf(-hx, -hy, hz), xf(hx, -hy, hz), xf(hx, hy, hz), xf(-hx, hy, hz),
];
addQ(mb, v[4], v[5], v[6], v[7], rgba, ao, ex);
addQ(mb, v[1], v[0], v[3], v[2], rgba, ao, ex);
addQ(mb, v[5], v[1], v[2], v[6], rgba, ao, ex);
addQ(mb, v[0], v[4], v[7], v[3], rgba, ao, ex);
addQ(mb, v[7], v[6], v[2], v[3], rgba, ao, ex);
if (!opts.skipBottom) addQ(mb, v[0], v[1], v[5], v[4], rgba, ao, ex * 0.85);
}
function addChamferBox(mb, cx, cy, cz, sx, sy, sz, ch, rgba, ao = 0.26) {
const c = Math.min(ch, sx * 0.3, sy * 0.3, sz * 0.3);
const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
const ring = (w, h) => [
[w - c, -h], [w, -h + c], [w, h - c], [w - c, h],
[-w + c, h], [-w, h - c], [-w, -h + c], [-w + c, -h],
];
const st = [
{ z: cz - hz, pts: ring(hx - c * 0.7, hy - c * 0.7) },
{ z: cz - hz + c, pts: ring(hx, hy) },
{ z: cz + hz - c, pts: ring(hx, hy) },
{ z: cz + hz, pts: ring(hx - c * 0.7, hy - c * 0.7) },
];
for (const s of st) s.pts = s.pts.map(([x, y]) => [cx + x, cy + y]);
addLoftZ(mb, st, rgba, { ao, capEnds: true });
}
function addLoftZ(mb, stations, rgba, opts = {}) {
const aoStr = opts.ao ?? 0.26;
const extra = opts.extraAO ?? 1.0;
const capEnds = opts.capEnds !== false;
const smooth = opts.smooth ?? false;
const n = stations[0].pts.length;
for (let si = 0; si < stations.length - 1; si++) {
const A = stations[si], B = stations[si + 1];
if (Math.abs(B.z - A.z) < 1e-6) continue;
for (let k = 0; k < n; k++) {
const k2 = (k + 1) % n;
const a0 = [A.pts[k][0], A.pts[k][1], A.z];
const a1 = [A.pts[k2][0], A.pts[k2][1], A.z];
const b1 = [B.pts[k2][0], B.pts[k2][1], B.z];
const b0 = [B.pts[k][0], B.pts[k][1], B.z];
if (smooth) {
const e1 = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]];
const e2 = [b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]];
const fn = cross3(e1[0], e1[1], e1[2], e2[0], e2[1], e2[2]);
if (Math.hypot(fn[0], fn[1], fn[2]) < 1e-7) continue;
const unit = norm3(fn[0], fn[1], fn[2]);
const cPt = (p, dy = 0) => [p[0], p[1] + dy, p[2]];
const pts = [a0, a1, b1, b0];
const ids = pts.map((p) => {
const nu = norm3(unit[0], unit[1], unit[2]);
return mb.addVertex(p[0], p[1], p[2], nu[0], nu[1], nu[2], p[0] * 0.5 + p[2] * 0.25, p[1] * 0.5, shadeColor(rgba, aoOf(p[1], nu[1], aoStr, extra)));
});
mb.addQuad(ids[0], ids[1], ids[2], ids[3]);
} else {
addQ(mb, a0, a1, b1, b0, rgba, aoStr, extra);
}
}
}
if (capEnds) {
const cap = (st, front) => {
let mx = 0, my = 0;
for (const p of st.pts) { mx += p[0]; my += p[1]; }
mx /= n; my /= n;
const c = [mx, my, st.z];
for (let k = 0; k < n; k++) {
const k2 = (k + 1) % n;
const p0 = [st.pts[k][0], st.pts[k][1], st.z];
const p1 = [st.pts[k2][0], st.pts[k2][1], st.z];
if (front) addTri(mb, c, p0, p1, rgba, aoStr, extra);
else addTri(mb, c, p1, p0, rgba, aoStr, extra);
}
};
cap(stations[0], false);
cap(stations[stations.length - 1], true);
}
}
function symSection(hwBot, hwMid, hwBelt, hwRoof, yBot, yMid, yBelt, yRoof, crown = 0.03) {
const b = Math.max(0.04, hwBot), m = Math.max(0.04, hwMid), bt = Math.max(0.04, hwBelt), r = Math.max(0.03, hwRoof);
return [
[0, yBot],
[b * 0.6, yBot],
[b * 0.94, yBot + (yMid - yBot) * 0.08],
[m, yBot + (yMid - yBot) * 0.36],
[m * 1.02, yMid],
[bt * 1.01, yBelt - (yBelt - yMid) * 0.25],
[bt, yBelt],
[bt * 0.94, yBelt + (yRoof - yBelt) * 0.28],
[r + (bt - r) * 0.32, yRoof - (yRoof - yBelt) * 0.22],
[r * 0.86, yRoof - crown * 0.15],
[r * 0.44, yRoof + crown * 0.68],
[0, yRoof + crown],
[-r * 0.44, yRoof + crown * 0.68],
[-r * 0.86, yRoof - crown * 0.15],
[-(r + (bt - r) * 0.32), yRoof - (yRoof - yBelt) * 0.22],
[-bt * 0.94, yBelt + (yRoof - yBelt) * 0.28],
[-bt, yBelt],
[-bt * 1.01, yBelt - (yBelt - yMid) * 0.25],
[-m * 1.02, yMid],
[-m, yBot + (yMid - yBot) * 0.36],
[-b * 0.94, yBot + (yMid - yBot) * 0.08],
[-b * 0.6, yBot],
];
}
function addLatheX(mb, cx, cy, cz, profile, segs, rgba, opts = {}) {
const nSeg = Math.max(8, segs);
const aoStr = opts.ao ?? 0.36;
const extra = opts.extraAO ?? 1.0;
const phase = opts.phase ?? 0;
for (let s = 0; s < profile.length - 1; s++) {
const [r0, x0] = profile[s];
const [r1, x1] = profile[s + 1];
const dr = r1 - r0, dx = x1 - x0;
const sl = Math.hypot(dr, dx);
if (sl < 1e-6) continue;
const flip = opts.flip ? -1 : 1;
const nRad = (dx / sl) * flip;
const nX = (-dr / sl) * flip;
const s0 = mb.vertexCount;
for (let i = 0; i <= nSeg; i++) {
const a = phase + (Math.PI * 2 * i) / nSeg;
const ca = Math.cos(a), sa = Math.sin(a);
const y = cy + r0 * ca, z = cz + r0 * sa;
const n = norm3(nX, nRad * ca, nRad * sa);
mb.addVertex(cx + x0, y, z, n[0], n[1], n[2], i / nSeg, s * 0.25, shadeColor(rgba, aoOf(y, n[1], aoStr, extra)));
}
const s1 = mb.vertexCount;
for (let i = 0; i <= nSeg; i++) {
const a = phase + (Math.PI * 2 * i) / nSeg;
const ca = Math.cos(a), sa = Math.sin(a);
const y = cy + r1 * ca, z = cz + r1 * sa;
const n = norm3(nX, nRad * ca, nRad * sa);
mb.addVertex(cx + x1, y, z, n[0], n[1], n[2], i / nSeg, (s + 1) * 0.25, shadeColor(rgba, aoOf(y, n[1], aoStr, extra)));
}
const d0 = r0 < 1e-6, d1 = r1 < 1e-6;
for (let i = 0; i < nSeg; i++) {
if (d0 && d1) continue;
if (!opts.flip) {
if (d0) mb.addTriangle(s0 + i, s1 + i + 1, s1 + i);
else if (d1) mb.addTriangle(s0 + i, s0 + i + 1, s1 + i);
else mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
} else {
if (d0) mb.addTriangle(s0 + i, s1 + i, s1 + i + 1);
else if (d1) mb.addTriangle(s0 + i, s1 + i, s0 + i + 1);
else mb.addQuad(s0 + i, s1 + i, s1 + i + 1, s0 + i + 1);
}
}
}
}
function addCylX(mb, cx, cy, cz, r, width, segs, rgba, opts = {}) {
const hw = width * 0.5;
const prof = opts.capEnds === false ? [[r, -hw], [r, hw]] : [[0, -hw], [r, -hw], [r, hw], [0, hw]];
addLatheX(mb, cx, cy, cz, prof, segs, rgba, opts);
}
function addCylZ(mb, cx, cy, cz, r0, r1, len, segs, rgba, opts = {}) {
const hl = len * 0.5;
const aoStr = opts.ao ?? 0.28;
const extra = opts.extraAO ?? 1.0;
const cap = opts.capEnds !== false;
const s0 = mb.vertexCount;
const dr = r1 - r0;
const sl = Math.hypot(dr, len) || 1;
for (let i = 0; i <= segs; i++) {
const a = (Math.PI * 2 * i) / segs;
const ca = Math.cos(a), sa = Math.sin(a);
const n = norm3(ca * len / sl, sa * len / sl, -dr / sl);
mb.addVertex(cx + r0 * ca, cy + r0 * sa, cz - hl, n[0], n[1], n[2], i / segs, 0, shadeColor(rgba, aoOf(cy + r0 * sa, n[1], aoStr, extra)));
}
const s1 = mb.vertexCount;
for (let i = 0; i <= segs; i++) {
const a = (Math.PI * 2 * i) / segs;
const ca = Math.cos(a), sa = Math.sin(a);
const n = norm3(ca * len / sl, sa * len / sl, -dr / sl);
mb.addVertex(cx + r1 * ca, cy + r1 * sa, cz + hl, n[0], n[1], n[2], i / segs, 1, shadeColor(rgba, aoOf(cy + r1 * sa, n[1], aoStr, extra)));
}
for (let i = 0; i < segs; i++) mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
if (cap) {
const cf = mb.addVertex(cx, cy, cz + hl, 0, 0, 1, 0.5, 0.5, shadeColor(rgba, aoOf(cy, 0, aoStr, extra)));
const rf = mb.vertexCount;
for (let i = 0; i <= segs; i++) {
const a = (Math.PI * 2 * i) / segs;
mb.addVertex(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a), cz + hl, 0, 0, 1, 0.5, 0.5, shadeColor(rgba, aoOf(cy, 0, aoStr, extra)));
}
for (let i = 0; i < segs; i++) mb.addTriangle(cf, rf + i, rf + i + 1);
const cb = mb.addVertex(cx, cy, cz - hl, 0, 0, -1, 0.5, 0.5, shadeColor(rgba, aoOf(cy, 0, aoStr, extra)));
const rb = mb.vertexCount;
for (let i = 0; i <= segs; i++) {
const a = (Math.PI * 2 * i) / segs;
mb.addVertex(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a), cz - hl, 0, 0, -1, 0.5, 0.5, shadeColor(rgba, aoOf(cy, 0, aoStr, extra)));
}
for (let i = 0; i < segs; i++) mb.addTriangle(cb, rb + i + 1, rb + i);
}
}
function addWheel(grp, mats, cx, cy, cz, r, w, side, opts = {}) {
const segs = opts.segs ?? 28; // divisible by 4 so cos(PI)=-1 hits Y=0.0000 exactly
const rimR = r * (opts.rimRatio ?? 0.62);
const hw = w * 0.5;
const sgn = side >= 0 ? 1 : -1;
const spk = opts.spokes ?? 6;
const treadBlocks = opts.treadBlocks ?? segs;
const dish = opts.vintage ? -0.025 * sgn : 0.015 * sgn;
const mbTire = grp.addPrimitive(mats.tire, "tire");
const mbRim = grp.addPrimitive(mats.chrome, "rim");
const mbDark = grp.addPrimitive(mats.trim, "brake");
const prof = [
[rimR * 0.96, -hw * 0.84],
[rimR * 1.04, -hw * 0.92],
[rimR + (r - rimR) * 0.48, -hw * 1.03],
[r * 0.955, -hw * 0.96],
[r * 0.992, -hw * 0.74],
[r, -hw * 0.56],
[r * 0.980, -hw * 0.44],
[r, -hw * 0.34],
[r, -hw * 0.08],
[r * 0.978, 0.0],
[r, hw * 0.08],
[r, hw * 0.34],
[r * 0.980, hw * 0.44],
[r, hw * 0.56],
[r * 0.992, hw * 0.74],
[r * 0.955, hw * 0.96],
[rimR + (r - rimR) * 0.48, hw * 1.03],
[rimR * 1.04, hw * 0.92],
[rimR * 0.96, hw * 0.84],
[rimR * 0.96, -hw * 0.84],
];
addLatheX(mbTire, cx, cy, cz, prof, segs, opts.tireCol, { ao: 0.40 });
if (treadBlocks > 0 && opts.lugs) {
const lugR = r * 0.988;
for (let i = 0; i < treadBlocks; i++) {
const a = (Math.PI * 2 * (i + 0.5)) / treadBlocks;
const ly = cy + lugR * Math.cos(a);
const lz = cz + lugR * Math.sin(a);
const lw = (Math.PI * 2 * lugR) / treadBlocks * 0.55;
addBoxRot(mbTire, cx - hw * 0.52, ly, lz, w * 0.22, r * 0.022, lw, shadeColor(opts.tireCol, 0.88), { rx: -a, ao: 0.44 });
addBoxRot(mbTire, cx + hw * 0.52, ly, lz, w * 0.22, r * 0.022, lw, shadeColor(opts.tireCol, 0.88), { rx: -a, ao: 0.44 });
}
}
const rimProf = [
[rimR * 0.12, -hw * 0.78],
[rimR * 0.86, -hw * 0.78],
[rimR * 0.96, -hw * 0.85],
[rimR * 0.98, -hw * 0.70],
[rimR * 0.88, -hw * 0.50],
[rimR * 0.88, hw * 0.55],
[rimR * 1.00, hw * 0.78],
[rimR * 0.96, hw * 0.88],
[rimR * 0.84, hw * 0.72],
[rimR * 0.84, hw * 0.16],
[rimR * 0.22, hw * 0.16],
[rimR * 0.12, -hw * 0.78],
];
const rimProfSigned = sgn >= 0 ? rimProf : rimProf.map(([rv, xv]) => [rv, -xv]).reverse();
addLatheX(mbRim, cx, cy, cz, rimProfSigned, segs, opts.rimCol, { ao: 0.24 });
addCylX(mbDark, cx + sgn * hw * 0.18, cy, cz, rimR * 0.68, w * 0.14, 16, opts.darkCol, { ao: 0.42 });
addBoxRot(mbDark, cx + sgn * hw * 0.24, cy + rimR * 0.46, cz + rimR * 0.34, w * 0.20, rimR * 0.28, rimR * 0.22, shadeColor(opts.accentCol, 0.95), { ao: 0.3 });
if (opts.vintage) {
const capProf = [
[0, sgn * hw * 0.98], [rimR * 0.28, sgn * hw * 0.95], [rimR * 0.50, sgn * hw * 0.82],
[rimR * 0.56, sgn * hw * 0.66], [rimR * 0.56, sgn * hw * 0.44],
];
addLatheX(mbRim, cx, cy, cz, sgn >= 0 ? capProf.slice().reverse() : capProf, 20, opts.rimCol, { ao: 0.18 });
for (let i = 0; i < 8; i++) {
const a = (Math.PI * 2 * i) / 8;
addBoxRot(mbDark, cx + sgn * hw * 0.55, cy + rimR * 0.68 * Math.cos(a), cz + rimR * 0.68 * Math.sin(a), w * 0.12, rimR * 0.10, rimR * 0.18, opts.darkCol, { rx: -a });
}
} else {
const hubX = cx + sgn * hw * 0.66 + dish * 0.4;
addCylX(mbRim, cx + sgn * hw * 0.58, cy, cz, rimR * 0.28, w * 0.28, 16, shadeColor(opts.rimCol, 0.92), { ao: 0.22 });
addCylX(mbDark, cx + sgn * hw * 0.72, cy, cz, rimR * 0.13, w * 0.08, 12, opts.darkCol, { ao: 0.28 });
for (let i = 0; i < spk; i++) {
const a = (Math.PI * 2 * i) / spk;
const sr = rimR * 0.52;
addBoxRot(mbRim, hubX, cy + sr * Math.cos(a), cz + sr * Math.sin(a), w * 0.16, rimR * 0.66, rimR * 0.13, opts.rimCol, { rx: -a, ao: 0.22 });
const lr = rimR * 0.19;
addCylX(mbRim, cx + sgn * hw * 0.72, cy + lr * Math.cos(a), cz + lr * Math.sin(a), r * 0.025, w * 0.12, 6, shadeColor(opts.rimCol, 0.85), { ao: 0.25 });
}
}
}
function addSplitWheelHalf(grp, mats, cy, cz, r, w, side, opts = {}) {
const segs = opts.segs ?? 36; // divisible by 4
const rimR = r * (opts.rimRatio ?? 0.66);
const hw = w * 0.5;
const sgn = side >= 0 ? 1 : -1;
const mbTire = grp.addPrimitive(mats.tire, "tire");
const mbRim = grp.addPrimitive(mats.chrome, "rim");
const mbDark = grp.addPrimitive(mats.trim, "brake");
const pts = [
[rimR * 0.92, 0.0],
[r, 0.0],
[r, hw * 0.34],
[r * 0.985, hw * 0.72],
[r * 0.94, hw * 0.96],
[rimR + (r - rimR) * 0.46, hw * 1.04],
[rimR * 1.02, hw * 0.86],
[rimR * 0.92, hw * 0.72],
[rimR * 0.92, 0.0],
];
const prof = sgn >= 0 ? pts : pts.map(([rv, xv]) => [rv, -xv]).reverse();
addLatheX(mbTire, 0, cy, cz, prof, segs, opts.tireCol, { ao: 0.38 });
const tb = opts.treadBlocks ?? 32;
const lugR = r * 0.986;
for (let i = 0; i < tb; i++) {
const a = (Math.PI * 2 * (i + 0.5)) / tb;
addBoxRot(mbTire, sgn * hw * 0.48, cy + lugR * Math.cos(a), cz + lugR * Math.sin(a), hw * 0.56, r * 0.02, (Math.PI * 2 * lugR) / tb * 0.52, shadeColor(opts.tireCol, 0.86), { rx: -a, ao: 0.42 });
}
const rPts = [
[rimR * 0.14, 0.0],
[rimR * 0.94, 0.0],
[rimR * 0.98, hw * 0.78],
[rimR * 0.88, hw * 0.80],
[rimR * 0.88, hw * 0.25],
[rimR * 0.18, hw * 0.25],
[rimR * 0.14, 0.0],
];
const rProf = sgn >= 0 ? rPts : rPts.map(([rv, xv]) => [rv, -xv]).reverse();
addLatheX(mbRim, 0, cy, cz, rProf, segs, opts.rimCol, { ao: 0.22 });
const nSpk = opts.spokes ?? 14;
for (let i = 0; i < nSpk; i++) {
const a = (Math.PI * 2 * i) / nSpk + (sgn > 0 ? 0 : Math.PI / nSpk);
const sr = rimR * 0.54;
const tr = opts.wire ? rimR * 0.022 : rimR * 0.065;
addBoxRot(mbRim, sgn * hw * 0.22, cy + sr * Math.cos(a), cz + sr * Math.sin(a), Math.max(0.008, hw * 0.14), rimR * 0.72, tr, opts.rimCol, { rx: -a, ao: 0.2 });
}
if (sgn < 0) {
addCylX(mbRim, -hw * 0.88, cy, cz, rimR * 0.62, hw * 0.16, 20, shadeColor(opts.rimCol, 0.85), { ao: 0.28 });
addBoxRot(mbDark, -hw * 0.92, cy + rimR * 0.42, cz + rimR * 0.26, hw * 0.24, rimR * 0.22, rimR * 0.18, opts.darkCol, { ao: 0.34 });
} else {
addCylX(mbDark, hw * 0.84, cy, cz, rimR * 0.46, hw * 0.18, 16, opts.darkCol, { ao: 0.36 });
}
}
function setupScene(scene, pal) {
const glassHex = "#342E28"; // warm smoked bronze-charcoal glass (Zero-Blue OLED)
const tireHex = "#1E1C1A";
const chromeHex = "#CFC7BA";
const warmLightHex = "#FFD58A";
const tailLightHex = "#D83824";
const mats = {
body: scene.addMaterial("VehicleBody", { metallicFactor: pal.bodyMetal ?? 0.30, roughnessFactor: pal.bodyRough ?? 0.34 }),
trim: scene.addMaterial("VehicleTrim", { metallicFactor: 0.12, roughnessFactor: 0.72 }),
chrome: scene.addMaterial("VehicleChrome", { metallicFactor: 0.88, roughnessFactor: 0.20 }),
tire: scene.addMaterial("VehicleTire", { metallicFactor: 0.02, roughnessFactor: 0.92 }),
glass: scene.addMaterial("VehicleGlass", { metallicFactor: 0.18, roughnessFactor: 0.08, doubleSided: true }),
lightWarm: scene.addMaterial("VehicleWarmLight", { metallicFactor: 0.05, roughnessFactor: 0.15, emissiveFactor: [0.68, 0.48, 0.20] }),
lightRed: scene.addMaterial("VehicleTailLight", { metallicFactor: 0.05, roughnessFactor: 0.18, emissiveFactor: [0.58, 0.08, 0.04] }),
};
const colors = {
primary: hexToLinear(safeHex(pal.primary, "#C45B2C")),
secondary: hexToLinear(safeHex(pal.secondary, "#E8DFD2")),
accent: hexToLinear(safeHex(pal.accent, "#FF6B00")),
dark: hexToLinear(safeHex(pal.dark, "#24211E")),
tire: hexToLinear(tireHex),
chrome: hexToLinear(chromeHex),
glass: hexToLinear(glassHex),
warm: hexToLinear(warmLightHex),
red: hexToLinear(tailLightHex),
amber: hexToLinear("#FF9224"),
wood: hexToLinear("#8C5430"),
};
const groups = {
chassis: scene.createMeshGroup("vehicle_chassis"),
wfl: scene.createMeshGroup("wheel_fl"),
wfr: scene.createMeshGroup("wheel_fr"),
wrl: scene.createMeshGroup("wheel_rl"),
wrr: scene.createMeshGroup("wheel_rr"),
glass: scene.createMeshGroup("cabin_glass"),
lights: scene.createMeshGroup("lights_and_trim"),
};
return { mats, colors, groups };
}
function finalizeNodes(scene, groups) {
scene.addNode({ name: "vehicle_chassis", mesh: groups.chassis.index, isRoot: true });
scene.addNode({ name: "wheel_fl", mesh: groups.wfl.index, isRoot: true });
scene.addNode({ name: "wheel_fr", mesh: groups.wfr.index, isRoot: true });
scene.addNode({ name: "wheel_rl", mesh: groups.wrl.index, isRoot: true });
scene.addNode({ name: "wheel_rr", mesh: groups.wrr.index, isRoot: true });
scene.addNode({ name: "cabin_glass", mesh: groups.glass.index, isRoot: true });
scene.addNode({ name: "lights_and_trim", mesh: groups.lights.index, isRoot: true });
}
function addLightbar(mbDark, mbWarm, mbRed, yBase, zPos, width, h = 0.095, d = 0.24) {
addBoxRot(mbDark, -width * 0.34, yBase + 0.03, zPos, 0.08, 0.06, d * 0.65, hexToLinear("#22201E"));
addBoxRot(mbDark, width * 0.34, yBase + 0.03, zPos, 0.08, 0.06, d * 0.65, hexToLinear("#22201E"));
addBoxRot(mbDark, 0, yBase + 0.055 + h * 0.5, zPos, width * 0.22, h * 0.92, d * 0.96, hexToLinear("#2A2622"));
addChamferBox(mbRed, -width * 0.30, yBase + 0.055 + h * 0.5, zPos, width * 0.38, h, d, 0.025, hexToLinear("#D83224"));
addChamferBox(mbWarm, width * 0.30, yBase + 0.055 + h * 0.5, zPos, width * 0.38, h, d, 0.025, hexToLinear("#FF9A24"));
addBoxRot(mbWarm, 0, yBase + 0.055 + h * 0.5, zPos + d * 0.49, width * 0.16, h * 0.55, 0.02, hexToLinear("#FFE4A8"));
}
function addCarMirrors(mbTrim, mbGlass, mbBody, halfW, y, z, scale = 1.0) {
for (const sgn of [-1, 1]) {
addBoxRot(mbTrim, sgn * (halfW + 0.035 * scale), y, z, 0.09 * scale, 0.045 * scale, 0.05 * scale, hexToLinear("#24211E"));
addChamferBox(mbBody, sgn * (halfW + 0.105 * scale), y + 0.015 * scale, z - 0.015 * scale, 0.12 * scale, 0.09 * scale, 0.095 * scale, 0.02 * scale, hexToLinear("#322E2A"));
addBoxRot(mbGlass, sgn * (halfW + 0.105 * scale), y + 0.015 * scale, z - 0.06 * scale, 0.098 * scale, 0.072 * scale, 0.012 * scale, hexToLinear("#4A423A"));
}
}
function addWheelWellArches(mbDark, halfW, yCenter, zPos, r, w) {
for (const sgn of [-1, 1]) {
const segs = 12;
const ar = r * 1.12;
for (let i = 0; i < segs; i++) {
const a0 = -0.15 + ((Math.PI + 0.30) * (i + 0.5)) / segs;
const ly = yCenter + ar * Math.sin(a0);
const lz = zPos + ar * Math.cos(a0);
const arcLen = (Math.PI * ar) / segs * 1.18;
addBoxRot(mbDark, sgn * (halfW - w * 0.18), ly, lz, 0.055, 0.055, arcLen, hexToLinear("#1E1B18"), { rx: a0 + Math.PI * 0.5, ao: 0.44 });
}
}
}
function addChassisUndercarriage(mbDark, W, L, yClear, zFront, zRear, rWheel) {
const hw = W * 0.5;
addBoxRot(mbDark, 0, yClear + 0.07, 0, W * 0.78, 0.12, L * 0.84, hexToLinear("#1D1A18"), { ao: 0.45 });
addCylX(mbDark, 0, rWheel, zFront, 0.036, W * 0.82, 10, hexToLinear("#2A2622"), { ao: 0.46 });
addCylX(mbDark, 0, rWheel, zRear, 0.042, W * 0.82, 10, hexToLinear("#2A2622"), { ao: 0.46 });
addCylZ(mbDark, 0, yClear + 0.04, 0, 0.045, 0.045, Math.abs(zFront - zRear) * 0.92, 10, hexToLinear("#2E2A25"), { ao: 0.44 });
addCylZ(mbDark, hw * 0.42, yClear + 0.05, zRear - 0.18, 0.07, 0.07, 0.46, 10, hexToLinear("#38332E"), { ao: 0.42 });
addCylZ(mbDark, hw * 0.42, yClear + 0.045, -L * 0.47, 0.032, 0.032, 0.34, 10, hexToLinear("#8C8276"), { ao: 0.35 });
}
function addPlate(mbTrim, mbWarm, cx, cy, cz, w = 0.32, h = 0.15) {
addBoxRot(mbTrim, cx, cy, cz, w + 0.03, h + 0.03, 0.02, hexToLinear("#1E1C1A"));
addBoxRot(mbWarm, cx, cy, cz + (cz >= 0 ? 0.011 : -0.011), w, h, 0.01, hexToLinear("#EFE6D6"));
}
function addDetailedCabinGlass(mbGlass, mbTrim, W, zWindBot, zWindTop, zRearTop, zRearBot, yBelt, yRoof, halfBelt, halfRoof) {
const ws = [
[-halfBelt * 0.88, yBelt + 0.02, zWindBot],
[halfBelt * 0.88, yBelt + 0.02, zWindBot],
[halfRoof * 0.86, yRoof - 0.03, zWindTop],
[-halfRoof * 0.86, yRoof - 0.03, zWindTop],
];
addQ(mbGlass, ws[0], ws[1], ws[2], ws[3], hexToLinear("#362F28"), 0.18);
const rw = [
[halfBelt * 0.84, yBelt + 0.03, zRearBot],
[-halfBelt * 0.84, yBelt + 0.03, zRearBot],
[-halfRoof * 0.82, yRoof - 0.03, zRearTop],
[halfRoof * 0.82, yRoof - 0.03, zRearTop],
];
addQ(mbGlass, rw[0], rw[1], rw[2], rw[3], hexToLinear("#332C26"), 0.20);
for (const sgn of [-1, 1]) {
const p0 = [sgn * (halfBelt * 0.96), yBelt + 0.03, zWindBot - 0.06];
const p1 = [sgn * (halfBelt * 0.95), yBelt + 0.04, zRearBot + 0.08];
const p2 = [sgn * (halfRoof * 0.97), yRoof - 0.04, zRearTop + 0.05];
const p3 = [sgn * (halfRoof * 0.97), yRoof - 0.04, zWindTop - 0.05];
if (sgn > 0) addQ(mbGlass, p1, p0, p3, p2, hexToLinear("#302923"), 0.20);
else addQ(mbGlass, p0, p1, p2, p3, hexToLinear("#302923"), 0.20);
const zB = (zWindTop + zRearTop) * 0.50;
addBoxRot(mbTrim, sgn * ((halfBelt + halfRoof) * 0.48), (yBelt + yRoof) * 0.5, zB, 0.045, yRoof - yBelt - 0.04, 0.095, hexToLinear("#1E1C1A"));
const aLen = Math.hypot(yRoof - yBelt, zWindBot - zWindTop);
const aTilt = Math.atan2(zWindBot - zWindTop, yRoof - yBelt);
addBoxRot(mbTrim, sgn * ((halfBelt * 0.90 + halfRoof * 0.88) * 0.5), (yBelt + yRoof) * 0.5, (zWindBot + zWindTop) * 0.5, 0.055, aLen * 1.02, 0.065, hexToLinear("#221F1C"), { rx: aTilt });
const cLen = Math.hypot(yRoof - yBelt, zRearTop - zRearBot);
const cTilt = Math.atan2(zRearTop - zRearBot, yRoof - yBelt);
addBoxRot(mbTrim, sgn * ((halfBelt * 0.88 + halfRoof * 0.85) * 0.5), (yBelt + yRoof) * 0.5, (zRearTop + zRearBot) * 0.5, 0.065, cLen * 1.02, 0.085, hexToLinear("#221F1C"), { rx: cTilt });
for (const zh of [zB + 0.14, zB - 0.72]) {
if (zh > zRearBot - 0.1 && zh < zWindBot - 0.25) {
addBoxRot(mbTrim, sgn * (W * 0.495), yBelt - 0.11, zh, 0.04, 0.036, 0.16, hexToLinear("#1D1B18"));
}
}
}
for (const wx of [-0.24, 0.24]) {
addBoxRot(mbTrim, wx, yBelt + 0.04, zWindBot + 0.015, 0.42, 0.022, 0.025, hexToLinear("#1A1816"), { rz: 0.11 });
}
}
function addGrilleSlats(mbChrome, mbDark, cx, cy, cz, w, h, bars = 4) {
addChamferBox(mbDark, cx, cy, cz, w, h, 0.055, 0.018, hexToLinear("#1B1917"));
for (let i = 0; i < bars; i++) {
const yy = cy - h * 0.36 + (h * 0.72 * i) / Math.max(1, bars - 1);
addBoxRot(mbChrome, cx, yy, cz + 0.028, w * 0.94, h * 0.09, 0.026, hexToLinear("#C9C0B2"));
}
addBoxRot(mbChrome, cx, cy, cz + 0.04, h * 0.28, h * 0.24, 0.026, hexToLinear("#D8D0C4"));
}
function addInteriorHints(mbDark, zStart, zEnd, yFloor, ySeatTop, width) {
addBoxRot(mbDark, 0, yFloor + 0.38, zEnd - 0.18, width * 0.82, 0.32, 0.38, hexToLinear("#221F1C"));
addCylZ(mbDark, -width * 0.24, yFloor + 0.56, zEnd - 0.36, 0.16, 0.16, 0.04, 14, hexToLinear("#1A1816"));
for (const sx of [-width * 0.24, width * 0.24]) {
addChamferBox(mbDark, sx, yFloor + 0.28, zEnd - 0.68, width * 0.28, 0.14, 0.44, 0.03, hexToLinear("#2C2824"));
addChamferBox(mbDark, sx, (yFloor + ySeatTop) * 0.52, zEnd - 0.88, width * 0.26, ySeatTop - yFloor - 0.22, 0.14, 0.03, hexToLinear("#2C2824"));
}
if (zEnd - zStart > 1.65) {
addChamferBox(mbDark, 0, yFloor + 0.26, zStart + 0.42, width * 0.78, 0.16, 0.44, 0.03, hexToLinear("#2A2622"));
addChamferBox(mbDark, 0, (yFloor + ySeatTop) * 0.50, zStart + 0.18, width * 0.76, ySeatTop - yFloor - 0.26, 0.14, 0.03, hexToLinear("#2A2622"));
}
}
function addUnderbodyRibs(mbDark, halfW, y, z0, z1, count = 16) {
for (let i = 0; i < count; i++) {
const z = z0 + ((z1 - z0) * (i + 0.5)) / count;
addBoxRot(mbDark, 0, y, z, halfW * 1.38, 0.028, 0.045, hexToLinear("#1A1816"), { ao: 0.46 });
}
}
function buildVehicle(scene, shard) {
const rng = makeRng(shard.id);
const W = shard.dimensionsM.widthX;
const H = shard.dimensionsM.heightY;
const L = shard.dimensionsM.depthZ;
const hw = W * 0.5, hl = L * 0.5;
const palList = (shard.paletteHexes || ["#C8C2B8", "#2B2927", "#D8914E"]).map((x) => safeHex(x));
const v = VARIANT;
const primaryHex = v === "taxi" ? "#F2C230" : hexShift(palList[0], 0.94 + rng() * 0.12);
const { mats, colors, groups } = setupScene(scene, {
primary: primaryHex, secondary: palList[1] || "#2B2927",
accent: palList[2] || "#D8914E", dark: "#221F1D",
bodyMetal: v === "taxi" ? 0.18 : 0.34, bodyRough: v === "taxi" ? 0.42 : 0.30,
});
const rW = clamp(H * 0.215, 0.29, 0.34);
const wW = clamp(W * 0.125, 0.19, 0.24);
const zF = hl * 0.62, zR = -hl * 0.61;
const xW = hw - wW * 0.52;
const spk = [5, 6, 7, 8][Math.floor(rng() * 4)];
const wOpts = { segs: 28, spokes: spk, rimRatio: v === "taxi" ? 0.56 : 0.63, tireCol: colors.tire, rimCol: colors.chrome, darkCol: colors.dark, accentCol: colors.accent };
addWheel(groups.wfl, mats, -xW, rW, zF, rW, wW, -1, wOpts);
addWheel(groups.wfr, mats, xW, rW, zF, rW, wW, 1, wOpts);
addWheel(groups.wrl, mats, -xW, rW, zR, rW, wW, -1, wOpts);
addWheel(groups.wrr, mats, xW, rW, zR, rW, wW, 1, wOpts);
const mbBody = groups.chassis.addPrimitive(mats.body, "body");
const mbTrim = groups.chassis.addPrimitive(mats.trim, "trim");
const mbGlass = groups.glass.addPrimitive(mats.glass, "glass");
const mbGlassTrim = groups.glass.addPrimitive(mats.trim, "gtrim");
const mbLTrim = groups.lights.addPrimitive(mats.trim, "ltrim");
const mbChr = groups.lights.addPrimitive(mats.chrome, "chr");
const mbWarm = groups.lights.addPrimitive(mats.lightWarm, "warm");
const mbRed = groups.lights.addPrimitive(mats.lightRed, "red");
const yClear = rW * 0.54;
const yBelt = H * (v === "taxi" ? 0.57 : 0.59);
const yHood = H * (v === "taxi" ? 0.52 : 0.50);
const yRoof = H * (v === "police_gdl" || v === "police_vial" || v === "taxi" ? 0.94 : 0.97);
const isFast = v === "mazda3" || v === "civic" || v === "corolla" || v === "jetta_mk7";
const st = [
{ z: -hl * 0.98, pts: symSection(hw * 0.72, hw * 0.84, hw * 0.82, hw * 0.68, yClear + 0.08, yClear + 0.24, yHood * 0.86, yHood * 0.96, 0.015) },
{ z: -hl * 0.90, pts: symSection(hw * 0.86, hw * 0.96, hw * 0.94, hw * 0.82, yClear + 0.03, yClear + 0.24, yBelt * 0.92, yBelt * 0.99, 0.02) },
{ z: -hl * 0.58, pts: symSection(hw * 0.90, hw * 0.99, hw * 0.97, hw * 0.86, yClear, yClear + 0.24, yBelt, yBelt + 0.02, 0.02) },
{ z: -hl * 0.10, pts: symSection(hw * 0.90, hw * 0.99, hw * 0.97, hw * 0.86, yClear, yClear + 0.24, yBelt, yBelt + 0.02, 0.02) },
{ z: hl * 0.36, pts: symSection(hw * 0.90, hw * 0.99, hw * 0.96, hw * 0.85, yClear, yClear + 0.24, yBelt * 0.97, yBelt * 0.99, 0.02) },
{ z: hl * 0.78, pts: symSection(hw * 0.88, hw * 0.96, hw * 0.92, hw * 0.80, yClear + 0.02, yClear + 0.22, yHood * 0.96, yHood * 1.02, 0.022) },
{ z: hl * 0.94, pts: symSection(hw * 0.78, hw * 0.88, hw * 0.84, hw * 0.72, yClear + 0.05, yClear + 0.18, yHood * 0.84, yHood * 0.92, 0.02) },
{ z: hl * 0.99, pts: symSection(hw * 0.64, hw * 0.74, hw * 0.72, hw * 0.58, yClear + 0.08, yClear + 0.16, yHood * 0.74, yHood * 0.80, 0.015) },
];
addLoftZ(mbBody, st, colors.primary, { ao: 0.25, smooth: true });
const gh = [
{ z: isFast ? -hl * 0.70 : -hl * 0.62, pts: symSection(hw * 0.82, hw * 0.84, hw * 0.82, hw * 0.68, yBelt - 0.06, yBelt + 0.04, yBelt + 0.10, yBelt + 0.14, 0.02) },
{ z: isFast ? -hl * 0.42 : -hl * 0.44, pts: symSection(hw * 0.86, hw * 0.85, hw * 0.80, hw * 0.68, yBelt - 0.04, yBelt + 0.16, yRoof - 0.14, yRoof, 0.04) },
{ z: hl * 0.06, pts: symSection(hw * 0.87, hw * 0.86, hw * 0.81, hw * 0.70, yBelt - 0.04, yBelt + 0.16, yRoof - 0.12, yRoof + 0.015, 0.045) },
{ z: hl * 0.28, pts: symSection(hw * 0.86, hw * 0.84, hw * 0.80, hw * 0.68, yBelt - 0.04, yBelt + 0.14, yRoof - 0.14, yRoof - 0.01, 0.04) },
{ z: hl * 0.42, pts: symSection(hw * 0.85, hw * 0.82, hw * 0.76, hw * 0.66, yBelt - 0.06, yBelt + 0.02, yBelt + 0.08, yBelt + 0.12, 0.02) },
];
addLoftZ(mbBody, gh, v === "police_gdl" ? colors.secondary : colors.primary, { ao: 0.22, smooth: true });
for (const sgn of [-1, 1]) {
addChamferBox(mbBody, sgn * (hw * 0.96), yClear + 0.09, 0, 0.08, 0.12, Math.abs(zF - zR) - rW * 2.1, 0.025, shadeColor(colors.primary, 0.88));
addChamferBox(mbTrim, sgn * (hw * 0.94), yClear + 0.06, 0, 0.08, 0.06, Math.abs(zF - zR) - rW * 2.0, 0.018, colors.dark);
addBoxRot(mbBody, sgn * (hw * 0.98), yBelt - 0.20, 0, 0.04, 0.05, L * 0.56, shadeColor(colors.primary, 1.06));
if (v === "taxi") {
addBoxRot(mbTrim, sgn * (hw * 0.99), yBelt - 0.16, 0, 0.025, 0.09, L * 0.58, colors.dark);
for (let i = 0; i < 12; i++) {
if (i % 2 === 0) addBoxRot(mbWarm, sgn * (hw * 0.998), yBelt - 0.16, -L * 0.26 + i * (L * 0.046), 0.016, 0.055, L * 0.036, colors.primary);
}
} else if (v === "police_gdl" || v === "police_vial") {
addBoxRot(mbTrim, sgn * (hw * 0.99), yBelt - 0.22, 0, 0.025, 0.22, L * 0.62, v === "police_vial" ? colors.secondary : colors.primary);
addBoxRot(mbWarm, sgn * (hw * 0.998), yBelt - 0.22, 0.02, 0.016, 0.07, L * 0.56, colors.accent);
}
}
addWheelWellArches(mbTrim, hw, rW, zF, rW, wW);
addWheelWellArches(mbTrim, hw, rW, zR, rW, wW);
addChassisUndercarriage(mbTrim, W, L, yClear, zF, zR, rW);
addUnderbodyRibs(mbTrim, hw, yClear + 0.02, -hl * 0.72, hl * 0.72, 16);
addInteriorHints(mbTrim, -hl * 0.42, hl * 0.34, yClear + 0.14, yBelt + 0.24, W * 0.84);
addChamferBox(mbBody, 0, yClear + 0.18, hl * 0.96, W * 0.94, 0.28, 0.18, 0.05, shadeColor(colors.primary, 0.96));
addChamferBox(mbBody, 0, yClear + 0.20, -hl * 0.95, W * 0.94, 0.30, 0.18, 0.05, shadeColor(colors.primary, 0.94));
addChamferBox(mbLTrim, 0, yClear + 0.10, hl * 0.99, W * 0.68, 0.12, 0.09, 0.02, colors.dark);
addChamferBox(mbLTrim, 0, yClear + 0.11, -hl * 0.99, W * 0.66, 0.10, 0.09, 0.02, colors.dark);
addPlate(mbLTrim, mbWarm, 0, yClear + 0.18, hl * 1.045, 0.31, 0.14);
addPlate(mbLTrim, mbWarm, 0, yClear + 0.38, -hl * 1.025, 0.31, 0.14);
addGrilleSlats(mbChr, mbLTrim, 0, yHood * 0.80, hl * 0.99, W * 0.44, 0.16, v === "mazda3" ? 5 : 4);
for (const sgn of [-1, 1]) {
addChamferBox(mbLTrim, sgn * hw * 0.64, yHood * 0.83, hl * 0.96, W * 0.23, 0.115, 0.09, 0.02, colors.dark);
addChamferBox(mbWarm, sgn * hw * 0.64, yHood * 0.83, hl * 0.985, W * 0.20, 0.088, 0.055, 0.018, colors.warm);
addBoxRot(mbWarm, sgn * hw * 0.71, yClear + 0.14, hl * 1.005, 0.11, 0.07, 0.04, colors.amber);
addChamferBox(mbLTrim, sgn * hw * 0.62, yBelt * 0.82, -hl * 0.97, W * 0.28, 0.13, 0.08, 0.02, colors.dark);
addChamferBox(mbRed, sgn * hw * 0.62, yBelt * 0.82, -hl * 0.99, W * 0.25, 0.10, 0.05, 0.015, colors.red);
addBoxRot(mbWarm, sgn * hw * 0.56, yBelt * 0.82, -hl * 1.015, 0.08, 0.045, 0.02, colors.warm);
addCylZ(mbChr, sgn * hw * 0.44, yClear + 0.08, -hl * 1.01, 0.036, 0.038, 0.16, 12, colors.chrome);
}
addBoxRot(mbRed, 0, yBelt + 0.07, -hl * 0.62, 0.36, 0.036, 0.04, colors.red);
if (v === "civic" || v === "mazda3") {
for (const sgn of [-1, 1]) addBoxRot(mbTrim, sgn * hw * 0.44, yBelt + 0.08, -hl * 0.86, 0.05, 0.13, 0.14, colors.dark);
addChamferBox(mbBody, 0, yBelt + 0.14, -hl * 0.87, W * 0.78, 0.04, 0.18, 0.015, shadeColor(colors.primary, 0.92));
}
addBoxRot(mbLTrim, 0, yRoof + 0.055, -hl * 0.28, 0.045, 0.075, 0.14, colors.dark);
if (v === "taxi") {
addChamferBox(mbLTrim, 0, yRoof + 0.06, hl * 0.08, 0.44, 0.045, 0.20, 0.015, colors.dark);
addChamferBox(mbWarm, 0, yRoof + 0.115, hl * 0.08, 0.36, 0.11, 0.15, 0.025, colors.amber);
addBoxRot(mbLTrim, 0, yRoof + 0.115, hl * 0.158, 0.26, 0.05, 0.015, colors.dark);
}
if (v === "police_gdl" || v === "police_vial") {
addLightbar(mbLTrim, mbWarm, mbRed, yRoof + 0.01, hl * 0.02, W * 0.64, 0.09, 0.22);
for (const sgn of [-1, 1]) {
addBoxRot(mbLTrim, sgn * hw * 0.30, yClear + 0.26, hl * 1.07, 0.055, 0.42, 0.08, colors.dark);
}
addBoxRot(mbLTrim, 0, yClear + 0.40, hl * 1.09, W * 0.44, 0.05, 0.05, colors.dark);
addBoxRot(mbLTrim, 0, yClear + 0.22, hl * 1.09, W * 0.44, 0.05, 0.05, colors.dark);
addCylZ(mbChr, hw * 0.28, yRoof + 0.16, -hl * 0.42, 0.008, 0.005, 0.02, 6, colors.chrome);
mbChr.addTube([[hw * 0.32, yBelt + 0.05, -hl * 0.72], [hw * 0.32, yRoof + 0.14, -hl * 0.76]], 0.009, 6, colors.chrome);
}
addDetailedCabinGlass(mbGlass, mbGlassTrim, W, hl * 0.44, hl * 0.24, isFast ? -hl * 0.36 : -hl * 0.40, isFast ? -hl * 0.71 : -hl * 0.64, yBelt, yRoof - 0.02, hw * 0.85, hw * 0.68);
addCarMirrors(mbLTrim, mbGlass, mbBody, hw * 0.96, yBelt + 0.04, hl * 0.24, 1.0);
finalizeNodes(scene, groups);
}
export function build() {
  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  buildVehicle(scene, SHARD);
  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
    version: "1.0.0", license: "MIT", authorAlias: "agyr",
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: safeHex(SHARD.uiAccentHex, "#FF6B00"),
    parts: ["vehicle_chassis","wheel_fl","wheel_fr","wheel_rl","wheel_rr","cabin_glass","lights_and_trim"],
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  return { stats, manifest };
}
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const r = build();
  console.log(`[BUILT] ${SHARD.id} | ${r.stats.triangles} tris | ${r.stats.kb} KB | minY=${r.stats.bboxMin[1]}`);
}
