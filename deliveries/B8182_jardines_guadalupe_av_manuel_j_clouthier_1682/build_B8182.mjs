#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B8182","wave":27,"category":"block","title":"Bloque Jardines Guadalupe Av. Manuel J. Clouthier #1682","lat":20.670906,"lon":-103.436271,"catedralOffsetM":[-9229.1,0,643.7],"yawDeg":158.4,"streetFrontAzimuthDeg":158.4,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":18.3,"heightY":10.6,"depthZ":12.6},"uiAccentHex":"#D8914E","paletteHexes":["#E6D9C7","#D8914E","#5A4E42","#C06D3E","#F0E6D8"],"architecturalBrief":"Centimeter-exact 3-story Comercial Residencial Clouthier block on Av. Manuel J. Clouthier (Jardines Guadalupe, 1174.2m from spawn). Footprint 18.3x12.6m, height 10.6m, aligned to streetFrontAzimuthDeg=158.4 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B8182_jardines_guadalupe_av_manuel_j_clouthier_1682","glbFile":"B8182_jardines_guadalupe_av_manuel_j_clouthier_1682.glb"};
const hashStr = (s) => {
let h = 2166136261 >>> 0;
for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
return h >>> 0;
};
const makeRng = (seed) => {
let s = (seed >>> 0) || 1;
return () => {
s = (s + 0x6d2b79f5) >>> 0;
let t = Math.imul(s ^ (s >>> 15), 1 | s);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
};
const warmHex = (hex, fb = "#C88446") => {
const c = String(hex || "").replace(/^#/, "").trim();
if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
const nr = clamp(Math.max(r, Math.round(g * 0.85), 110), 0, 255);
const ng = clamp(Math.round(g * 0.88), 0, 255);
const nb = clamp(Math.min(b, nr - 28, 92), 0, 255);
return "#" + [nr, ng, nb].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}
return "#" + c.toUpperCase();
};
const detectStyle = (t, b) => {
const x = (String(t || "") + " " + String(b || "")).toLowerCase();
if (x.includes("vallarta moderno")) return "vallarta";
if (x.includes("galerias contemporaneo")) return "galerias";
if (x.includes("arbolada zapopan")) return "zapopan";
if (x.includes("clouthier")) return "clouthier";
if (x.includes("lazaro cardenas")) return "lazaro";
return "tapatia";
};
const bayXs = (span, n, margin) => {
if (n <= 0) return [];
if (n === 1) return [0];
const inner = Math.max(0.5, span - margin * 2);
return Array.from({ length: n }, (_, i) => -inner * 0.5 + (inner * (i + 0.5)) / n);
};
function beveledSlab(mb, cx, y0, cz, sx, sy, sz, bevel, rgba, opts = {}) {
const b = clamp(bevel, 0.01, Math.min(sx * 0.18, sz * 0.18, sy * 0.35));
const lh = Math.max(0.01, sy - b);
mb.addBox(cx, y0 + lh * 0.5, cz, sx, lh, sz, rgba, opts);
const hx0 = sx * 0.5, hz0 = sz * 0.5;
const hx1 = Math.max(0.01, hx0 - b), hz1 = Math.max(0.01, hz0 - b);
const y1 = y0 + lh, y2 = y0 + sy;
const b00 = [cx - hx0, y1, cz + hz0], b10 = [cx + hx0, y1, cz + hz0];
const b11 = [cx + hx0, y1, cz - hz0], b01 = [cx - hx0, y1, cz - hz0];
const t00 = [cx - hx1, y2, cz + hz1], t10 = [cx + hx1, y2, cz + hz1];
const t11 = [cx + hx1, y2, cz - hz1], t01 = [cx - hx1, y2, cz - hz1];
const eC = shadeColor(rgba, 0.94);
mb.addFlatQuad(b00, b10, t10, t00, eC, opts);
mb.addFlatQuad(b10, b11, t11, t10, eC, opts);
mb.addFlatQuad(b11, b01, t01, t11, eC, opts);
mb.addFlatQuad(b01, b00, t00, t01, eC, opts);
mb.addFlatQuad(t00, t10, t11, t01, shadeColor(rgba, 1.04), opts);
}
function addCorbel(mb, x, yTop, zWall, dir, w, h, d, rgba, opts = {}, steps = 2) {
for (let i = 0; i < steps; i++) {
const sh = h / steps, sd = d * (1 - (i / steps) * 0.54);
mb.addBox(x, yTop - (i + 0.5) * sh, zWall + dir * sd * 0.5, w, sh * 0.98, Math.max(0.04, sd), shadeColor(rgba, 1 - i * 0.06), opts);
}
}
function addLantern(mbIron, mbGlow, x, y, zWall, dirZ, metalC, glowC, opts = {}) {
const za = zWall + dirZ * 0.24;
mbIron.addBox(x, y, zWall + dirZ * 0.025, 0.13, 0.20, 0.05, metalC, opts);
mbIron.addTube([[x, y + 0.04, zWall + dirZ * 0.03], [x, y + 0.11, zWall + dirZ * 0.14], [x, y + 0.09, za]], 0.017, 5, metalC, opts);
mbIron.addLathe(x, y - 0.04, za, [[0, 0.20], [0.06, 0.14], [0.15, 0.09], [0.10, 0.07], [0.09, 0.03]], 8, shadeColor(metalC, 1.08), opts);
mbGlow.addSphere(x, y - 0.07, za, 0.078, 0.098, 0.078, 4, 6, glowC, opts);
mbIron.addCylinder(x, y - 0.19, za, 0.022, 0.068, 0.048, 6, metalC, opts);
}
function addPlanter(mbPot, mbFol, x, y0, z, r, h, potC, folC, rng, opts = {}) {
const prof = [[r * 0.68, 0], [r * 0.98, h * 0.55], [r * 1.06, h * 0.88], [r * 1.06, h], [r * 0.85, h], [r * 0.82, h * 0.80]];
mbPot.addLathe(x, y0, z, prof, 8, potC, opts);
for (let i = 0; i < 3; i++) {
const a = (Math.PI * 2 * i) / 3 + rng() * 0.5;
const d = i === 0 ? 0 : r * 0.34;
const rx = r * (0.42 + rng() * 0.14);
mbFol.addSphere(x + Math.cos(a) * d, y0 + h + (i === 0 ? rx * 0.62 : rx * 0.34), z + Math.sin(a) * d, rx, rx * 0.72, rx, 4, 6, shadeColor(folC, 0.86 + rng() * 0.26), opts);
}
}
function addWindow(mb, mbG, mbGL, mbM, mbF, o) {
const isZ = o.axis === "z";
const fT = o.shop ? 0.13 : 0.10, fP = o.shop ? 0.14 : 0.12;
const pBox = (t, lx, ly, lz, sx, sy, sz, c) =>
isZ
? t.addBox(o.cx + lx, ly, o.cz + o.sign * lz, sx, sy, sz, c, { groundY: 0 })
: t.addBox(o.cx + o.sign * lz, ly, o.cz + lx, sz, sy, sx, c, { groundY: 0 });
const hw = o.w * 0.5;
pBox(mb, -(hw + fT * 0.5), o.yb + o.h * 0.5, fP * 0.45, fT, o.h, fP, o.fC);
pBox(mb, +(hw + fT * 0.5), o.yb + o.h * 0.5, fP * 0.45, fT, o.h, fP, o.fC);
if (!o.balc) pBox(mb, 0, o.yb - 0.055, fP * 0.72, o.w + fT * 2 + 0.08, 0.11, fP * 1.45, shadeColor(o.fC, 1.04));
pBox(mb, 0, o.yb + o.h + 0.075, fP * 0.62, o.w + fT * 2 + 0.12, 0.15, fP * 1.24, shadeColor(o.fC, 1.04));
pBox(o.lit ? mbGL : mbG, 0, o.yb + o.h * 0.5, 0.022, o.w - 0.02, o.h - 0.02, 0.032, o.lit ? o.glC : o.gC);
pBox(mbM, 0, o.yb + o.h * 0.5, 0.05, 0.045, o.h, 0.045, o.mC);
if (o.rich || o.balc || o.shop) {
pBox(mbM, 0, o.yb + o.h * (o.shop ? 0.74 : 0.66), 0.05, o.w, 0.045, 0.045, o.mC);
}
if (o.shop) {
pBox(mbM, -o.w * 0.25, o.yb + o.h * 0.5, 0.075, 0.026, o.h, 0.026, o.mC);
pBox(mbM, +o.w * 0.25, o.yb + o.h * 0.5, 0.075, 0.026, o.h, 0.026, o.mC);
}
if (o.shut && !o.balc) {
const sw = Math.min(0.28, o.w * 0.22);
for (const s of [-1, 1]) pBox(mbM, s * (hw + fT + sw * 0.52), o.yb + o.h * 0.5, 0.068, sw, o.h * 0.96, 0.04, o.shC);
}
if (o.awn && isZ) {
const aw = o.w + fT * 2 + 0.14, ad = 0.58, ay = o.yb + o.h + 0.22;
const z0 = o.cz + o.sign * 0.04, z1 = o.cz + o.sign * (0.04 + ad);
mb.addFlatQuad([o.cx - aw * 0.5, ay + 0.20, z0], [o.cx - aw * 0.5, ay - 0.05, z1], [o.cx + aw * 0.5, ay - 0.05, z1], [o.cx + aw * 0.5, ay + 0.20, z0], o.awC, { groundY: 0 });
mb.addBox(o.cx, ay - 0.11, z1 - o.sign * 0.02, aw, 0.12, 0.04, shadeColor(o.awC, 0.86), { groundY: 0 });
}
if (o.balc && isZ) {
const bw = o.w + fT * 2 + 0.40, bd = o.bd, yt = o.yb + 0.01, zf = o.cz + o.sign * (bd - 0.05);
mb.addBox(o.cx, yt - 0.07, o.cz + o.sign * bd * 0.5, bw, 0.14, bd, o.slC, { groundY: 0 });
addCorbel(mb, o.cx - Math.max(0.30, bw * 0.34), yt - 0.14, o.cz, o.sign, 0.16, 0.30, bd * 0.70, shadeColor(o.fC, 0.92), { groundY: 0 }, 2);
addCorbel(mb, o.cx + Math.max(0.30, bw * 0.34), yt - 0.14, o.cz, o.sign, 0.16, 0.30, bd * 0.70, shadeColor(o.fC, 0.92), { groundY: 0 }, 2);
const rh = 0.96;
mbM.addBox(o.cx, yt + rh, zf, bw - 0.04, 0.055, 0.055, o.mC, { groundY: 0 });
mbM.addBox(o.cx, yt + 0.08, zf, bw - 0.06, 0.04, 0.04, o.mC, { groundY: 0 });
for (const s of [-1, 1]) {
const sx = o.cx + s * (bw * 0.5 - 0.045);
mbM.addBox(sx, yt + rh, o.cz + o.sign * (bd * 0.5 - 0.02), 0.048, 0.052, bd - 0.04, o.mC, { groundY: 0 });
mbM.addBox(sx, yt + rh * 0.5, zf, 0.048, rh, 0.048, o.mC, { groundY: 0 });
}
if (o.mod) {
for (const f of [0.36, 0.68]) mbM.addBox(o.cx, yt + rh * f, zf, bw - 0.10, 0.028, 0.028, shadeColor(o.mC, 1.12), { groundY: 0 });
} else {
const nb = Math.max(2, o.nb);
for (let i = 0; i < nb; i++) {
const bx = o.cx - bw * 0.40 + (i * bw * 0.80) / Math.max(1, nb - 1);
mbM.addBox(bx, yt + rh * 0.5, zf, 0.026, rh - 0.08, 0.026, o.mC, { groundY: 0 });
}
}
if (o.pl) {
const pw = Math.min(bw * 0.56, 1.02);
mb.addBox(o.cx, yt + 0.11, zf - o.sign * 0.13, pw, 0.20, 0.20, o.plC, { groundY: 0 });
mbF.addSphere(o.cx, yt + 0.30, zf - o.sign * 0.13, pw * 0.36, 0.14, 0.14, 4, 6, o.folC, { groundY: 0 });
}
}
}
export function build() {
const seed = hashStr(SHARD.id + "|" + SHARD.title);
const rng = makeRng(seed);
const style = detectStyle(SHARD.title, SHARD.architecturalBrief);
const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
const halfW = W * 0.5, halfD = D * 0.5, frontZ = halfD, backZ = -halfD;
const CURB_H = 0.18, curbD = clamp(D * 0.145, 1.45, 1.95), sideApron = clamp(W * 0.032, 0.24, 0.36), rearApron = 0.24;
const stories = clamp(Math.round((H - 0.7) / 3.3), 2, 6);
const parapetH = stories <= 2 ? 0.68 : stories === 3 ? 0.82 : 0.92;
const roofDeckY = Number((H - parapetH).toFixed(4));
const usableH = roofDeckY - CURB_H;
const groundStoryH = stories === 2 ? 3.68 : clamp(3.68 + (stories - 2) * 0.06, 3.68, 3.92);
const upperStoryH = (usableH - groundStoryH) / (stories - 1);
const floor1Top = CURB_H + groundStoryH;
const doorW = Number(clamp(2.74 + rng() * 0.56, 2.74, Math.min(3.38, W * 0.34)).toFixed(3));
const doorHalfW = doorW * 0.5;
const doorH = Number(clamp(3.32 + (stories - 2) * 0.055, 3.32, 3.56).toFixed(3));
const doorTopY = CURB_H + doorH;
const lobbyHalfW = Math.min(halfW - 0.65, doorHalfW + 0.55);
const lobbyDepth = clamp(D * 0.34, 3.4, 5.0), wallT = 0.42;
const pal = (SHARD.paletteHexes || ["#E8DDD0", "#D8914E", "#4A433B", "#C87A3B", "#F2E9DC"]).map((h) => warmHex(h));
const stuccoC = hexToLinear(pal[0]), accentC = hexToLinear(pal[1]), ironC = hexToLinear(pal[2]);
const terraC = hexToLinear(pal[3]), trimC = hexToLinear(pal[4]);
const concC = hexToLinear("#BFB3A2"), concEdgeC = hexToLinear("#9A8E7E"), warnC = hexToLinear("#C98A3A");
const zocC = shadeColor(hexToLinear("#8C7D6B"), 0.88 + rng() * 0.14);
const cantC = shadeColor(trimC, 0.90), glassC = hexToLinear("#4A3D31"), litC = hexToLinear("#E6A85C");
const woodC = hexToLinear("#6B3F22"), brassC = hexToLinear("#C89B4B"), glowC = hexToLinear("#FFCC7A");
const folC = hexToLinear(rng() > 0.45 ? "#2D6A4F" : "#446B38");
const roofRedC = hexToLinear(rng() > 0.3 ? "#A64B32" : "#B87246");
const tinacoC = hexToLinear(rng() > 0.5 ? "#C9AE8A" : "#3E342C");
const steelC = hexToLinear("#BFB6A8"), tubeC = hexToLinear("#2C231D"), hvacC = hexToLinear("#D5CAB9");
const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
const mConc = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.91, metallicFactor: 0.02 });
const mStuc = scene.addMaterial("Stucco_GDL", { roughnessFactor: 0.88, metallicFactor: 0.02 });
const mCant = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.83, metallicFactor: 0.03 });
const mIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
const mWood = scene.addMaterial("Madera_Parota", { roughnessFactor: 0.64, metallicFactor: 0.06 });
const mGls = scene.addMaterial("Glass_Bronze", { roughnessFactor: 0.16, metallicFactor: 0.66 });
const mGLit = scene.addMaterial("Glass_WarmLit", { roughnessFactor: 0.22, metallicFactor: 0.25, emissiveFactor: [0.42, 0.26, 0.10] });
const mGlow = scene.addMaterial("Lantern_AmberGlow", { roughnessFactor: 0.20, metallicFactor: 0.10, emissiveFactor: [0.95, 0.58, 0.20] });
const mStl = scene.addMaterial("Metal_WarmSteel", { roughnessFactor: 0.34, metallicFactor: 0.76 });
const mFol = scene.addMaterial("Foliage_Zapopan", { roughnessFactor: 0.86, metallicFactor: 0.02 });
const g0 = { groundY: 0 }, gC = { groundY: CURB_H }, gR = { groundY: roofDeckY };
const gCurb = scene.createMeshGroup("banqueta_018m_curb");
const cBase = gCurb.addPrimitive(mConc, "curb_concrete"), cIron = gCurb.addPrimitive(mIron, "curb_iron");
const cPot = gCurb.addPrimitive(mCant, "curb_planters"), cFol = gCurb.addPrimitive(mFol, "curb_foliage");
const swL = -halfW - sideApron, swX = (halfW + sideApron) * 2, swF = frontZ + curbD;
cBase.addBox(0, CURB_H * 0.42, (frontZ - 0.05 + swF) * 0.5, swX, CURB_H * 0.84, swF - frontZ + 0.05, shadeColor(concEdgeC, 0.88), g0);
const cols = clamp(Math.round(swX / (stories <= 2 ? 1.15 : 1.85)), 6, 14), rows = stories <= 2 ? 3 : 2, tW = swX / cols, tD = (curbD - 0.22) / rows;
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
beveledSlab(cBase, swL + (c + 0.5) * tW, CURB_H * 0.72, frontZ + (r + 0.5) * tD, tW - 0.024, CURB_H * 0.28, tD - 0.024, 0.016, shadeColor(concC, 0.94 + ((r * 5 + c * 9 + seed) % 6) * 0.02), g0);
}
const cSegs = clamp(Math.round(swX / (stories <= 2 ? 1.3 : 2.2)), 5, 13), cSegW = swX / cSegs;
for (let i = 0; i < cSegs; i++) {
const cx = swL + (i + 0.5) * cSegW;
beveledSlab(cBase, cx, 0, swF - 0.11, cSegW - 0.018, Math.abs(cx) < doorHalfW * 0.4 && seed % 3 === 0 ? CURB_H * 0.92 : CURB_H, 0.22, 0.032, shadeColor(concEdgeC, 0.94 + (i % 2) * 0.05), g0);
}
for (let i = 0; i < 4; i++) beveledSlab(cPot, -0.96 + i * 0.64, CURB_H - 0.005, swF - 0.36, 0.56, 0.018, 0.26, 0.012, warnC, g0);
cBase.addBox(0, CURB_H * 0.5, backZ - rearApron * 0.5, W + sideApron * 2, CURB_H, rearApron + 0.04, concEdgeC, g0);
cBase.addBox(-halfW - sideApron * 0.5, CURB_H * 0.5, 0, sideApron + 0.04, CURB_H, D, concEdgeC, g0);
cBase.addBox(+halfW + sideApron * 0.5, CURB_H * 0.5, 0, sideApron + 0.04, CURB_H, D, concEdgeC, g0);
const drainX = Math.min(halfW - 0.65, doorHalfW + 1.5);
cIron.addBox(drainX, CURB_H * 0.5, swF - 0.09, 0.68, CURB_H * 0.94, 0.14, shadeColor(ironC, 0.85), g0);
for (let g = 0; g < 4; g++) cIron.addBox(drainX - 0.21 + g * 0.14, CURB_H + 0.006, swF - 0.24, 0.04, 0.014, 0.22, ironC, g0);
const bProf = [[0.092, 0], [0.092, 0.12], [0.068, 0.62], [0.080, 0.68], [0.042, 0.76], [0, 0.78]];
const bSeg = stories <= 2 ? 12 : 8;
const clearX = doorHalfW + 1.02;
if (halfW > clearX + 0.55) {
const potX = Math.min(halfW - 0.45, clearX + 0.58), potR = clamp(curbD * 0.19, 0.26, 0.34);
for (const s of [-1, 1]) {
addPlanter(cPot, cFol, s * potX, CURB_H, frontZ + curbD * 0.48, potR, 0.45, terraC, folC, rng, gC);
cIron.addLathe(s * (doorHalfW + 0.92), CURB_H, swF - 0.30, bProf, bSeg, ironC, gC);
if (stories <= 2 && halfW > doorHalfW + 2.4) cIron.addLathe(s * (halfW - 0.48), CURB_H, swF - 0.30, bProf, bSeg, ironC, gC);
}
} else {
for (const s of [-1, 1]) {
cIron.addLathe(s * (halfW - 0.12), CURB_H, swF - 0.30, bProf, bSeg, ironC, gC);
addPlanter(cPot, cFol, s * (halfW - 0.42), CURB_H, frontZ + 0.46, 0.24, 0.40, terraC, folC, rng, gC);
}
}
cPot.addBox(-halfW + 0.65, CURB_H + 0.12, backZ - 0.10, 0.88, 0.24, 0.22, terraC, gC);
cFol.addSphere(-halfW + 0.65, CURB_H + 0.30, backZ - 0.10, 0.26, 0.15, 0.14, 4, 6, folC, gC);
const gMass = scene.createMeshGroup("primary_building_mass");
const mS = gMass.addPrimitive(mStuc, "mass_stucco"), mC = gMass.addPrimitive(mCant, "mass_cantera"), mA = gMass.addPrimitive(mStuc, "mass_accent");
const rearD = D - lobbyDepth;
mS.addBox(0, (floor1Top + CURB_H * 0.5) * 0.5, backZ + rearD * 0.5, W, floor1Top - CURB_H * 0.5, rearD, stuccoC, g0);
mC.addBox(0, CURB_H * 0.5, backZ + rearD * 0.5, W, CURB_H, rearD, zocC, g0);
const wingW = Math.max(0.25, halfW - lobbyHalfW);
for (const s of [-1, 1]) {
mS.addBox(s * (lobbyHalfW + wingW * 0.5), CURB_H + groundStoryH * 0.5, frontZ - lobbyDepth * 0.5, wingW, groundStoryH, lobbyDepth, stuccoC, g0);
mC.addBox(s * (lobbyHalfW + wingW * 0.5), CURB_H * 0.5, frontZ - lobbyDepth * 0.5, wingW, CURB_H, lobbyDepth, zocC, g0);
if (lobbyHalfW - doorHalfW > 0.02) mS.addBox(s * (doorHalfW + (lobbyHalfW - doorHalfW) * 0.5), CURB_H + groundStoryH * 0.5, frontZ - wallT * 0.5, lobbyHalfW - doorHalfW, groundStoryH, wallT, stuccoC, g0);
}
const spandrelH = floor1Top - doorTopY;
if (spandrelH > 0.02) mS.addBox(0, doorTopY + spandrelH * 0.5, frontZ - wallT * 0.5, lobbyHalfW * 2, spandrelH, wallT, stuccoC, g0);
const upperH = roofDeckY - floor1Top;
mS.addBox(0, floor1Top + upperH * 0.5, 0, W, upperH, D, shadeColor(stuccoC, style === "galerias" ? 0.94 : 0.96), g0);
const zocH = clamp(0.88 + rng() * 0.26, 0.86, 1.15);
for (const s of [-1, 1]) {
const zw = halfW - doorHalfW - 0.04;
if (zw > 0.1) {
mC.addBox(s * (doorHalfW + 0.04 + zw * 0.5), CURB_H + zocH * 0.5, frontZ + 0.035, zw, zocH, 0.07, zocC, g0);
mC.addBox(s * (doorHalfW + 0.04 + zw * 0.5), CURB_H + zocH + 0.04, frontZ + 0.055, zw + 0.02, 0.08, 0.11, cantC, g0);
}
}
mC.addBox(0, CURB_H + zocH * 0.5, backZ - 0.03, W + 0.06, zocH, 0.06, zocC, g0);
mC.addBox(-halfW - 0.03, CURB_H + zocH * 0.5, 0, 0.06, zocH, D + 0.06, zocC, g0);
mC.addBox(+halfW + 0.03, CURB_H + zocH * 0.5, 0, 0.06, zocH, D + 0.06, zocC, g0);
mC.addCorniceProfile(0, floor1Top - 0.18, 0, W, 0.18, null, cantC, { wrapRect: [W, D], height: 0.22, groundY: 0 });
for (let fl = 2; fl < stories; fl++) {
const fy = floor1Top + (fl - 1) * upperStoryH;
const bp = style === "vallarta" || style === "zapopan" ? 0.16 : 0.11;
mC.addBox(0, fy, frontZ + bp * 0.45, W + 0.14, 0.13, bp, fl % 2 === 0 ? cantC : accentC, g0);
mC.addBox(0, fy, backZ - 0.045, W + 0.08, 0.11, 0.09, shadeColor(cantC, 0.94), g0);
mC.addBox(-halfW - 0.045, fy, 0, 0.09, 0.11, D + 0.08, shadeColor(cantC, 0.94), g0);
mC.addBox(+halfW + 0.045, fy, 0, 0.09, 0.11, D + 0.08, shadeColor(cantC, 0.94), g0);
}
const useQuoins = style === "tapatia" || style === "clouthier" || style === "zapopan";
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
if (useQuoins) {
const nQ = Math.min(12, stories * 2 + 2), qS = usableH / nQ;
for (let q = 0; q < nQ; q++) {
const qw = q % 2 === 0 ? 0.42 : 0.26, qd = q % 2 === 0 ? 0.26 : 0.42;
mC.addBox(sx * (halfW - qw * 0.5 + 0.05), CURB_H + (q + 0.5) * qS, sz * (halfD - qd * 0.5 + 0.05), qw, qS * 0.84, qd, shadeColor(cantC, q % 2 === 0 ? 1.02 : 0.93), g0);
}
} else {
mA.addBox(sx * (halfW + 0.03), CURB_H + usableH * 0.5, sz * (halfD + 0.03), 0.32, usableH, 0.32, shadeColor(accentC, 0.95), g0);
}
}
const upperBays = W < 10.6 ? 2 : W < 14.5 ? 3 : W < 18.2 ? 4 : 5;
const frontXs = bayXs(W, upperBays, 1.05);
const sideBays = D < 13.5 ? 2 : D < 17.5 ? 3 : 4;
const sideZs = bayXs(D, sideBays, 1.25);
const rearBays = Math.max(2, upperBays - 1);
const rearXs = bayXs(W, rearBays, 1.35);
for (let i = 0; i < upperBays - 1; i++) {
const px = (frontXs[i] + frontXs[i + 1]) * 0.5;
const fp = style === "vallarta" || style === "galerias" ? 0.20 : 0.12;
mA.addBox(px, floor1Top + upperH * 0.5, frontZ + fp * 0.5, style === "lazaro" ? 0.22 : 0.15, upperH, fp, style === "galerias" || style === "vallarta" ? accentC : cantC, g0);
}
for (let i = 0; i < sideBays - 1; i++) {
const pz = (sideZs[i] + sideZs[i + 1]) * 0.5;
mC.addBox(-halfW - 0.04, CURB_H + usableH * 0.5, pz, 0.08, usableH, 0.22, shadeColor(cantC, 0.95), g0);
mC.addBox(+halfW + 0.04, CURB_H + usableH * 0.5, pz, 0.08, usableH, 0.22, shadeColor(cantC, 0.95), g0);
}
mA.addBox(0, roofDeckY - 0.26, frontZ + 0.06, W - 0.4, 0.34, 0.12, terraC, g0);
const gEnt = scene.createMeshGroup("entrance_main");
const eC = gEnt.addPrimitive(mCant, "ent_cantera"), eW = gEnt.addPrimitive(mStuc, "ent_walls");
const eWd = gEnt.addPrimitive(mWood, "ent_wood"), eI = gEnt.addPrimitive(mIron, "ent_iron");
const eB = gEnt.addPrimitive(mStl, "ent_brass"), eG = gEnt.addPrimitive(mGlow, "ent_glow");
const lBackZ = frontZ - lobbyDepth + 0.14;
beveledSlab(eC, 0, CURB_H, frontZ - 0.08, doorW + 0.28, 0.03, 0.54, 0.014, shadeColor(cantC, 0.95), gC);
eB.addBox(0, CURB_H + 0.025, frontZ + 0.17, doorW, 0.02, 0.06, brassC, gC);
const lCols = 3, lRows = 3, lfW = (lobbyHalfW * 2 - 0.08) / lCols, lfD = (lobbyDepth - 0.20) / lRows;
for (let r = 0; r < lRows; r++) for (let c = 0; c < lCols; c++) {
eC.addBox(-lobbyHalfW + 0.04 + (c + 0.5) * lfW, CURB_H + 0.012, lBackZ + (r + 0.5) * lfD, lfW - 0.016, 0.024, lfD - 0.016, (r + c) % 2 === 0 ? shadeColor(trimC, 0.88) : shadeColor(terraC, 0.78), gC);
}
for (const s of [-1, 1]) {
eW.addBox(s * (lobbyHalfW - 0.035), CURB_H + doorH * 0.5, (frontZ - 0.10 + lBackZ) * 0.5, 0.07, doorH, lobbyDepth - 0.20, shadeColor(trimC, 0.92), gC);
eWd.addBox(s * (lobbyHalfW - 0.085), CURB_H + 0.58, (frontZ - 0.25 + lBackZ) * 0.5, 0.04, 1.12, lobbyDepth - 0.45, shadeColor(woodC, 0.92), gC);
for (const tz of [0.35, 0.72]) {
const sz = lBackZ + (frontZ - lBackZ) * tz;
eB.addBox(s * (lobbyHalfW - 0.095), CURB_H + 2.15, sz, 0.04, 0.20, 0.12, brassC, gC);
eG.addSphere(s * (lobbyHalfW - 0.16), CURB_H + 2.18, sz, 0.06, 0.09, 0.06, 4, 6, glowC, gC);
}
}
eW.addBox(0, doorTopY + 0.05, (frontZ - 0.05 + lBackZ) * 0.5, lobbyHalfW * 2, 0.10, lobbyDepth - 0.10, shadeColor(trimC, 0.98), gC);
for (let b = 0; b < 3; b++) eWd.addBox(0, doorTopY - 0.035, lBackZ + 0.75 + (b * (lobbyDepth - 1.5)) / 2, lobbyHalfW * 2 - 0.18, 0.07, 0.16, shadeColor(woodC, 0.85), gC);
for (const lz of [lBackZ + lobbyDepth * 0.36, lBackZ + lobbyDepth * 0.68]) for (const lx of [-doorHalfW * 0.42, doorHalfW * 0.42]) {
eG.addCylinder(lx, doorTopY - 0.02, lz, 0.07, 0.07, 0.018, 8, glowC, gC);
}
eW.addBox(0, CURB_H + doorH * 0.5, lBackZ + 0.04, lobbyHalfW * 2 - 0.10, doorH, 0.08, shadeColor(stuccoC, 0.88), gC);
const inDW = Math.min(2.05, doorW * 0.72), inDH = 2.45;
eWd.addBox(0, CURB_H + inDH * 0.5, lBackZ + 0.11, inDW, inDH, 0.08, woodC, gC);
for (const s of [-1, 1]) {
eWd.addBox(s * inDW * 0.24, CURB_H + 1.25, lBackZ + 0.16, inDW * 0.34, 1.48, 0.03, shadeColor(woodC, 1.18), gC);
eB.addCylinder(s * 0.14, CURB_H + 1.05, lBackZ + 0.19, 0.024, 0.024, 0.28, 6, brassC, gC);
}
const mailX = lobbyHalfW - 0.48;
eB.addBox(mailX, CURB_H + 1.42, lBackZ + 0.13, 0.64, 0.88, 0.08, shadeColor(brassC, 0.88), gC);
for (let mr = 0; mr < 2; mr++) for (let mc = 0; mc < 2; mc++) eI.addBox(mailX - 0.15 + mc * 0.30, CURB_H + 1.24 + mr * 0.34, lBackZ + 0.178, 0.25, 0.24, 0.015, ironC, gC);
eWd.addBox(-(lobbyHalfW - 0.48), CURB_H + 1.56, lBackZ + 0.12, 0.56, 0.74, 0.05, shadeColor(woodC, 0.76), gC);
for (const s of [-1, 1]) {
const lx = s * (doorHalfW + 0.12), lz = frontZ - wallT - 0.62;
eWd.addBox(lx, CURB_H + 1.38, lz, 0.07, 2.72, 1.05, woodC, gC);
eI.addBox(lx - s * 0.042, CURB_H + 2.02, lz, 0.02, 0.72, 0.70, ironC, gC);
}
const jambW = 0.26, jambP = 0.24;
for (const s of [-1, 1]) {
const jx = s * (doorHalfW + jambW * 0.5);
eC.addBox(jx, CURB_H + doorH * 0.5, frontZ + jambP * 0.42, jambW, doorH, jambP, cantC, gC);
eC.addBox(jx, CURB_H + 0.26, frontZ + jambP * 0.56, jambW + 0.09, 0.52, jambP + 0.09, zocC, gC);
eC.addBox(jx, doorTopY - 0.08, frontZ + jambP * 0.58, jambW + 0.11, 0.18, jambP + 0.11, shadeColor(cantC, 1.05), gC);
eC.addBox(s * (doorHalfW + 0.03), CURB_H + doorH * 0.5, frontZ - wallT * 0.5, 0.06, doorH, wallT, shadeColor(cantC, 0.90), gC);
}
const portalW = doorW + jambW * 2 + 0.18;
eC.addBox(0, doorTopY + 0.14, frontZ + jambP * 0.55, portalW, 0.28, jambP + 0.12, shadeColor(cantC, 1.03), gC);
for (let i = 0; i < 4; i++) eI.addBox(-doorHalfW + 0.34 + (i * (doorW - 0.68)) / 3, doorTopY + 0.14, frontZ + 0.02, 0.025, 0.18, 0.03, ironC, gC);
const canD = clamp(curbD * 0.58, 0.85, 1.12), canW = portalW + 0.68, canY = Math.min(floor1Top - 0.08, doorTopY + 0.34);
beveledSlab(eC, 0, canY, frontZ + canD * 0.5, canW, 0.18, canD, 0.04, shadeColor(cantC, 1.02), gC);
eI.addBox(0, canY + 0.16, frontZ + canD - 0.03, canW + 0.04, 0.08, 0.08, ironC, gC);
for (const s of [-1, 1]) {
addCorbel(eC, s * canW * 0.40, canY, frontZ, 1, 0.16, 0.32, canD * 0.72, shadeColor(cantC, 0.90), gC, 2);
eI.addTube([[s * canW * 0.36, Math.min(floor1Top + 0.35, canY + 0.62), frontZ + 0.04], [s * canW * 0.36, canY + 0.15, frontZ + canD - 0.12]], 0.017, 5, ironC, gC);
addLantern(eI, eG, s * (doorHalfW + jambW + 0.26), CURB_H + 2.38, frontZ, 1, ironC, glowC, gC);
}
for (const lx of [-doorHalfW * 0.45, 0, doorHalfW * 0.45]) eG.addCylinder(lx, canY - 0.018, frontZ + canD * 0.55, 0.06, 0.06, 0.02, 8, glowC, gC);
eB.addBox(0, canY + 0.32, frontZ + 0.06, 0.70, 0.24, 0.05, brassC, gC);
const gWin = scene.createMeshGroup("street_facade_windows");
const wF = gWin.addPrimitive(mCant, "win_frames"), wG = gWin.addPrimitive(mGls, "win_glass");
const wGL = gWin.addPrimitive(mGLit, "win_glass_lit"), wM = gWin.addPrimitive(mIron, "win_herreria"), wFl = gWin.addPrimitive(mFol, "win_foliage");
const balcD = clamp(curbD * 0.45, 0.62, 0.86), isMod = style === "galerias" || style === "lazaro" || (seed % 3 === 1);
const totalFrontUpper = (stories - 1) * upperBays;
const nb = stories <= 2 ? 13 : totalFrontUpper <= 5 ? 9 : totalFrontUpper <= 9 ? 5 : totalFrontUpper <= 15 ? 3 : 2;
const wBase = { axis: "z", sign: 1, fC: cantC, mC: ironC, gC: glassC, glC: litC, balc: false, bd: 0, nb: 0, pl: false, plC: terraC, folC, shut: false, shC: woodC, awn: false, awC: terraC, mod: true, shop: false, rich: false, slC: cantC };
const flankAvail = halfW - (doorHalfW + jambW + 0.62);
if (flankAvail >= 1.15) {
const gw = Math.min(2.2, flankAvail - 0.35), gh = Math.min(2.3, groundStoryH - 1.05);
const gx = doorHalfW + jambW + 0.62 + gw * 0.5 + Math.max(0, (flankAvail - gw - 0.35) * 0.35);
for (const s of [-1, 1]) addWindow(wF, wG, wGL, wM, wFl, { ...wBase, cx: s * gx, yb: CURB_H + 0.68, cz: frontZ, w: gw, h: gh, lit: rng() > 0.35, awn: style === "vallarta" || style === "clouthier" || (seed % 2 === 0), mod: isMod, shop: true, rich: true });
}
const bayStep = upperBays > 1 ? (W - 2.1) / upperBays : W - 2.1;
const upW = clamp(bayStep * 0.54, 1.32, 2.04), upH = clamp(upperStoryH * 0.64, 1.54, 2.08);
for (let fl = 1; fl < stories; fl++) {
const fY = floor1Top + (fl - 1) * upperStoryH;
const balcFloor = fl === 1 || (stories === 3 && fl === 2) || (stories >= 4 && fl === 3 && upperBays <= 3);
for (let bi = 0; bi < frontXs.length; bi++) {
const balc = balcFloor && (upperBays <= 3 || bi % 2 === 0 || fl === 1);
addWindow(wF, wG, wGL, wM, wFl, { ...wBase, cx: frontXs[bi], yb: balc ? fY + 0.14 : fY + 0.68, cz: frontZ, w: upW, h: balc ? Math.min(2.36, upperStoryH - 0.52) : upH, lit: rng() > 0.58, balc, bd: balcD, nb, pl: balc && (stories <= 3 || bi === 0), shut: !balc && stories <= 3 && (style === "tapatia" || style === "zapopan"), mod: stories <= 2 ? false : isMod, rich: stories <= 4, slC: shadeColor(cantC, 0.96) });
}
}
const sWinW = clamp(((D - 2.5) / sideBays) * 0.42, 1.05, 1.62), sWinH = clamp(upperStoryH * 0.48, 1.18, 1.60);
for (let fl = 1; fl < stories; fl++) {
if (stories >= 6 && fl % 2 === 0) continue;
const fY = floor1Top + (fl - 1) * upperStoryH;
for (let si = 0; si < sideZs.length; si++) {
if (stories >= 4 && sideBays >= 3 && si % 2 === 1) continue;
for (const s of [-1, 1]) addWindow(wF, wG, wGL, wM, wFl, { ...wBase, cx: s * halfW, yb: fY + 0.86, cz: sideZs[si], w: sWinW, h: sWinH, axis: "x", sign: s, lit: rng() > 0.72, shut: stories <= 2, shop: stories <= 2, rich: stories <= 2 });
}
}
const rWinW = clamp(((W - 2.7) / rearBays) * 0.44, 1.15, 1.62);
for (let fl = 1; fl < stories; fl++) {
if (stories >= 5 && fl % 2 === 0) continue;
const fY = floor1Top + (fl - 1) * upperStoryH;
for (let ri = 0; ri < rearXs.length; ri++) {
if (stories >= 5 && rearBays >= 3 && ri % 2 === 1) continue;
addWindow(wF, wG, wGL, wM, wFl, { ...wBase, cx: rearXs[ri], yb: fY + 0.84, cz: backZ, w: rWinW, h: sWinH, sign: -1, lit: rng() > 0.74, shut: stories <= 2, shop: stories <= 2, rich: stories <= 2 });
}
}
const gRoof = scene.createMeshGroup("azotea_roof_parapet");
const rDk = gRoof.addPrimitive(mStuc, "roof_deck"), rSt = gRoof.addPrimitive(mCant, "roof_parapet");
const rMt = gRoof.addPrimitive(mStl, "roof_metal"), rIr = gRoof.addPrimitive(mIron, "roof_iron");
const rGl = gRoof.addPrimitive(mGls, "roof_solar"), rTn = gRoof.addPrimitive(mWood, "roof_tinaco");
rDk.addBox(0, roofDeckY - 0.08, 0, W - 0.10, 0.16, D - 0.10, roofRedC, gR);
const pT = 0.26, pIW = W - pT * 2, pID = D - pT * 2;
rSt.addBox(0, roofDeckY + parapetH * 0.5, frontZ - pT * 0.5, W, parapetH, pT, stuccoC, gR);
rSt.addBox(0, roofDeckY + parapetH * 0.5, backZ + pT * 0.5, W, parapetH, pT, stuccoC, gR);
rSt.addBox(-halfW + pT * 0.5, roofDeckY + parapetH * 0.5, 0, pT, parapetH, pID, stuccoC, gR);
rSt.addBox(+halfW - pT * 0.5, roofDeckY + parapetH * 0.5, 0, pT, parapetH, pID, stuccoC, gR);
rDk.addBox(0, roofDeckY + 0.07, frontZ - pT - 0.07, pIW, 0.14, 0.14, shadeColor(roofRedC, 0.85), gR);
rDk.addBox(0, roofDeckY + 0.07, backZ + pT + 0.07, pIW, 0.14, 0.14, shadeColor(roofRedC, 0.85), gR);
rSt.addCorniceProfile(0, roofDeckY + parapetH - 0.16, 0, W, 0.14, null, cantC, { wrapRect: [W, D], height: 0.18, groundY: roofDeckY });
const cW = pT + 0.14;
rSt.addBox(0, roofDeckY + parapetH + 0.045, frontZ - pT * 0.5, W + 0.16, 0.09, cW, shadeColor(cantC, 1.05), gR);
rSt.addBox(0, roofDeckY + parapetH + 0.045, backZ + pT * 0.5, W + 0.16, 0.09, cW, shadeColor(cantC, 1.05), gR);
rSt.addBox(-halfW + pT * 0.5, roofDeckY + parapetH + 0.045, 0, cW, 0.09, pID, shadeColor(cantC, 1.05), gR);
rSt.addBox(+halfW - pT * 0.5, roofDeckY + parapetH + 0.045, 0, cW, 0.09, pID, shadeColor(cantC, 1.05), gR);
for (const s of [-1, 1]) for (const fz of [-D * 0.25, D * 0.25]) rIr.addBox(s * (halfW + 0.09), roofDeckY + 0.16, fz, 0.22, 0.12, 0.14, ironC, gR);
const sSide = seed % 2 === 0 ? -1 : 1, stW = clamp(W * 0.26, 2.2, 3.0), stD = clamp(D * 0.26, 2.5, 3.4), stH = stories <= 2 ? 1.56 : 1.76;
const stX = sSide * (halfW - pT - stW * 0.5 - 0.65), stZ = backZ + pT + stD * 0.5 + 0.55;
rSt.addBox(stX, roofDeckY + stH * 0.5, stZ, stW, stH, stD, stuccoC, gR);
beveledSlab(rSt, stX, roofDeckY + stH, stZ, stW + 0.24, 0.12, stD + 0.24, 0.03, cantC, gR);
rIr.addBox(stX, roofDeckY + Math.min(1.42, stH - 0.14) * 0.5, stZ + stD * 0.5 + 0.025, 0.88, Math.min(1.42, stH - 0.14), 0.05, ironC, gR);
for (let lv = 0; lv < 3; lv++) rIr.addBox(stX - sSide * (stW * 0.5 + 0.02), roofDeckY + stH - 0.30 - lv * 0.12, stZ, 0.04, 0.05, 0.70, ironC, gR);
const tnX = -sSide * Math.min(halfW - 1.75, Math.max(1.85, W * 0.26)), tnZ = backZ + pT + 1.55, sH = stories <= 2 ? 0.52 : 0.70, lO = 0.42;
for (const lx of [-lO, lO]) for (const lz of [-lO, lO]) rIr.addBox(tnX + lx, roofDeckY + sH * 0.5, tnZ + lz, 0.075, sH, 0.075, ironC, gR);
rIr.addBox(tnX, roofDeckY + sH, tnZ, lO * 2 + 0.16, 0.08, lO * 2 + 0.16, ironC, gR);
const tnProf = [[0.52, 0], [0.54, 0.18], [0.49, 0.24], [0.54, 0.32], [0.54, 0.56], [0.49, 0.62], [0.53, 0.80], [0.36, 0.96], [0.24, 1.02], [0.24, 1.12], [0, 1.14]];
rTn.addLathe(tnX, roofDeckY + sH + 0.04, tnZ, tnProf, stories <= 2 ? 22 : 12, tinacoC, gR);
rMt.addTube([[tnX + 0.52, roofDeckY + sH + 0.16, tnZ], [tnX + 0.70, roofDeckY + sH + 0.16, tnZ], [tnX + 0.70, roofDeckY + 0.04, tnZ]], 0.03, 5, brassC, gR);
const solX = -sSide * Math.min(halfW - 1.95, Math.max(1.2, W * 0.16)), solZ = Math.min(frontZ - pT - 1.85, tnZ + 3.0);
const solW = 1.70, tankY = roofDeckY + 1.02, tankZ = solZ - 0.56;
for (const fx of [-solW * 0.44, solW * 0.44]) {
rMt.addBox(solX + fx, roofDeckY + 0.50, tankZ, 0.06, 1.00, 0.06, ironC, gR);
rMt.addBox(solX + fx, roofDeckY + 0.18, solZ + 0.62, 0.06, 0.36, 0.06, ironC, gR);
rMt.addBox(solX + fx, roofDeckY + 0.04, solZ + 0.04, 0.10, 0.06, 1.32, ironC, gR);
}
rMt.addBox(solX, roofDeckY + 0.34, solZ + 0.62, solW + 0.08, 0.06, 0.09, ironC, gR);
rMt.addTube([[solX - solW * 0.5, tankY, tankZ], [solX, tankY, tankZ], [solX + solW * 0.5, tankY, tankZ]], 0.22, stories <= 2 ? 18 : 10, steelC, gR);
for (const s of [-1, 1]) rMt.addSphere(solX + s * solW * 0.5, tankY, tankZ, 0.06, 0.22, 0.22, stories <= 2 ? 6 : 4, stories <= 2 ? 10 : 6, shadeColor(steelC, 0.90), gR);
const nTubes = stories <= 2 ? 14 : 10;
for (let ti = 0; ti < nTubes; ti++) {
const tx = solX - solW * 0.44 + (ti * solW * 0.88) / (nTubes - 1);
rGl.addTube([[tx, tankY - 0.06, tankZ + 0.08], [tx, roofDeckY + 0.36, solZ + 0.60]], 0.036, stories <= 2 ? 10 : 6, tubeC, gR);
}
rMt.addTube([[solX + solW * 0.5, tankY, tankZ], [solX + solW * 0.66, tankY, tankZ], [solX + solW * 0.66, roofDeckY + 0.06, tankZ]], 0.024, 5, brassC, gR);
const hX = sSide * Math.min(halfW - 1.55, Math.max(1.2, W * 0.24)), hZ = Math.min(frontZ - pT - 1.25, 1.45);
for (let u = 0; u < 2; u++) {
const hz = hZ - u * 1.15;
rMt.addBox(hX, roofDeckY + 0.06, hz, 0.86, 0.12, 0.52, ironC, gR);
rMt.addBox(hX, roofDeckY + 0.44, hz, 0.92, 0.64, 0.42, hvacC, gR);
rIr.addCylinder(hX - 0.16, roofDeckY + 0.44, hz + 0.21, 0.21, 0.21, 0.03, stories <= 2 ? 16 : 10, ironC, gR);
for (let lv = 0; lv < 3; lv++) rMt.addBox(hX - 0.16, roofDeckY + 0.32 + lv * 0.11, hz + 0.225, 0.42, 0.025, 0.02, shadeColor(ironC, 1.15), gR);
}
if (stories <= 2 || style === "zapopan" || style === "galerias" || seed % 4 === 0) {
const pgX = -sSide * Math.min(halfW - 2.0, W * 0.20), pgZ = Math.min(frontZ - pT - 1.35, halfD - 2.1);
const pgW = Math.min(2.5, W * 0.28), pgD = Math.min(2.1, D * 0.24), pgH = 1.48;
for (const px of [-pgW * 0.46, pgW * 0.46]) {
for (const pz of [-pgD * 0.44, pgD * 0.44]) rIr.addBox(pgX + px, roofDeckY + pgH * 0.5, pgZ + pz, 0.09, pgH, 0.09, ironC, gR);
rTn.addBox(pgX + px, roofDeckY + pgH + 0.06, pgZ, 0.11, 0.12, pgD + 0.16, woodC, gR);
}
const nSl = stories <= 2 ? 8 : 5;
for (let k = 0; k < nSl; k++) rTn.addBox(pgX, roofDeckY + pgH + 0.16, pgZ - pgD * 0.44 + (k * pgD * 0.88) / (nSl - 1), pgW + 0.26, 0.07, 0.09, shadeColor(woodC, 1.08), gR);
}
const ladX = stX - sSide * (stW * 0.5 + 0.24);
for (const lz of [-0.18, 0.18]) rIr.addBox(ladX, roofDeckY + 0.72, stZ + lz, 0.035, 1.44, 0.035, ironC, gR);
for (let rg = 0; rg < 5; rg++) rIr.addBox(ladX, roofDeckY + 0.22 + rg * 0.27, stZ, 0.03, 0.03, 0.36, ironC, gR);
scene.addNode({ name: "banqueta_018m_curb", mesh: gCurb.index, isRoot: true });
scene.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
scene.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });
scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });
const glbPath = path.join(__dirname, SHARD.glbFile);
const stats = scene.writeGlb(glbPath);
const manifest = {
id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
version: "1.0.0", license: "MIT", author: "agyr", authorAlias: "agyr",
glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
dimensionsM: SHARD.dimensionsM, uiAccentHex: warmHex(SHARD.uiAccentHex),
parts: SHARD.requiredParts,
entrances: [{ name: "entrance_main", facing: "+Z", widthM: doorW, heightM: doorH, position: [0, 0.18, Number(frontZ.toFixed(4))] }],
stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
};
const manifestPath = path.join(__dirname, "manifest.json");
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
return { glbPath, manifestPath, stats, manifest };
}
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
const res = build();
console.log(`[OK] ${SHARD.id} -> ${SHARD.glbFile} | ${res.stats.triangles} tris | ${res.stats.vertices} verts | ${res.stats.kb} KB | ${res.stats.nodes} nodes | minY=${res.stats.bboxMin[1]}m | maxY=${res.stats.bboxMax[1]}m`);
}
