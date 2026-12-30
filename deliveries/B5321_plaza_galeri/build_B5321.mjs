// Pure Node ESM procedural glTF 2.0 builder for B5321 (MIT License)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B5321","wave":18,"category":"block","title":"Bloque Plaza Galerias Calle Wolfgang Amadeus Mozart #5321","lat":20.673563,"lon":-103.433583,"catedralOffsetM":[-8949.6,0,349.5],"yawDeg":103.1,"streetFrontAzimuthDeg":103.1,"priority":1,"targetTris":{"min":9206,"max":28000},"maxFileKb":4096,"dimensionsM":{"widthX":16.5,"heightY":11.2,"depthZ":15.1},"uiAccentHex":"#FF6B00","paletteHexes":["#C4C3C2","#C87D4B","#3B3734"],"architecturalBrief":"OSM 3F Calle Wolfgang Amadeus Mozart; 0.16m banqueta, entrance_main +Z, azotea.","requiredParts":["banqueta_curb","building_mass","facade_windows","entrance_main","azotea_roof"],"deliveryDir":"deliveries/B5321_plaza_galeri","glbFile":"B5321_plaza_galeri.glb"};
function makeRng(seedStr) {
let h = 2166136261 >>> 0;
for (let i = 0; i < seedStr.length; i++) {
h ^= seedStr.charCodeAt(i);
h = Math.imul(h, 16777619) >>> 0;
}
let state = h || 0x9e3779b9;
return () => {
state = (state + 0x6d2b79f5) >>> 0;
let t = Math.imul(state ^ (state >>> 15), 1 | state);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}
function toHex2(v) {
return Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0").toUpperCase();
}
function sanitizeWarmHex(hex, fallback = "#C88A5A") {
const clean = String(hex || "").replace(/^#/, "").trim();
if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
let r = parseInt(clean.slice(0, 2), 16);
let g = parseInt(clean.slice(2, 4), 16);
let b = parseInt(clean.slice(4, 6), 16);
if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
const lum = Math.round(r * 0.35 + g * 0.45 + b * 0.2);
r = clamp(lum + 26, 48, 224);
g = clamp(lum + 6, 36, 188);
b = clamp(lum - 24, 24, 128);
} else if (b > r + 8) {
r = clamp(r + 8, 0, 255);
b = clamp(b - 10, 0, r + 4);
}
return "#" + toHex2(r) + toHex2(g) + toHex2(b);
}
function blendHex(hexA, hexB, t) {
const a = sanitizeWarmHex(hexA, "#B89E82").slice(1);
const b = sanitizeWarmHex(hexB, "#D9C5A8").slice(1);
const ar = parseInt(a.slice(0, 2), 16), ag = parseInt(a.slice(2, 4), 16), ab = parseInt(a.slice(4, 6), 16);
const br = parseInt(b.slice(0, 2), 16), bg = parseInt(b.slice(2, 4), 16), bb = parseInt(b.slice(4, 6), 16);
const k = clamp(t, 0, 1);
return sanitizeWarmHex(
"#" + toHex2(ar + (br - ar) * k) + toHex2(ag + (bg - ag) * k) + toHex2(ab + (bb - ab) * k)
);
}
function countSceneTris(scene) {
let total = 0;
for (const grp of scene.meshGroups) {
for (const mb of grp.primitives) {
total += mb.triangleCount;
}
}
return Math.round(total);
}
function addPrismRib(mb, x0, y0, z0, x1, y1, z1, halfW, ribH, rgba, opts = {}) {
const dx = x1 - x0;
const dy = y1 - y0;
const dz = z1 - z0;
const len = Math.hypot(dx, dz);
if (len < 0.04) return;
const px = (-dz / len) * halfW;
const pz = (dx / len) * halfW;
const aL = [x0 - px, y0, z0 - pz];
const aC = [x0, y0 + ribH, z0];
const aR = [x0 + px, y0, z0 + pz];
const bL = [x1 - px, y1, z1 - pz];
const bC = [x1, y1 + ribH, z1];
const bR = [x1 + px, y1, z1 + pz];
mb.addFlatQuad(aL, aC, bC, bL, rgba, opts);
mb.addFlatQuad(aC, aR, bR, bC, shadeColor(rgba, 0.90), opts);
mb.addFlatQuad(bL, bC, bR, bR, shadeColor(rgba, 0.78), opts);
mb.addFlatQuad(aR, aC, aL, aL, shadeColor(rgba, 0.80), opts);
}
function addWindowAssembly(prims, cx, ySill, cz, w, h, yaw, cfg) {
const {
wallC, trimC, accentC, darkC, woodC, glassC, glowC, foliageC, terraC,
style, isGround, hasBalcony, hasShutters, isLit, hasPlanter, isFocal,
balconyDepth, bayIndex,
} = cfg;
const c = Math.cos(yaw);
const s = Math.sin(yaw);
const xf = (lx, ly, lz) => [cx + lx * c + lz * s, ySill + ly, cz - lx * s + lz * c];
const box = (mb, lx, ly, lz, sx, sy, sz, col, opts = {}) => {
const p = xf(lx, ly, lz);
mb.addBox(p[0], p[1], p[2], sx, sy, sz, col, { yaw, ...opts });
};
const frameW = clamp(w * 0.09, 0.08, 0.14);
const revealD = clamp(cfg.revealD ?? 0.14, 0.08, 0.18);
const sillH = 0.10;
const sillD = Math.min(revealD + 0.08, cfg.maxProj ?? 0.22);
box(prims.trim, 0, -sillH * 0.5, sillD * 0.42, w + frameW * 2.4, sillH, sillD, trimC);
box(prims.trim, -(w * 0.5 + frameW * 0.5), h * 0.5, revealD * 0.45, frameW, h, revealD, trimC);
box(prims.trim, +(w * 0.5 + frameW * 0.5), h * 0.5, revealD * 0.45, frameW, h, revealD, trimC);
if ((style === 0 || style === 5) && (isGround || isFocal) && w >= 1.1 && h >= 1.5) {
const archH = Math.min(w * 0.48, h * 0.34, 0.65);
const ap = xf(0, h - archH * 0.15, revealD * 0.48);
prims.trim.addArch(ap[0], ap[1], ap[2], w + frameW * 2.2, archH + frameW, revealD + 0.04, frameW * 1.1, 8, shadeColor(trimC, 1.03), {
yaw,
spandrel: true,
keystone: true,
});
} else {
const lintelH = style === 1 ? 0.18 : 0.14;
box(prims.trim, 0, h + lintelH * 0.5, sillD * 0.48, w + frameW * 2.8, lintelH, sillD + 0.03, shadeColor(trimC, 1.04));
if (style === 1 || style === 2) {
box(prims.accent, 0, h + lintelH + 0.06, sillD * 0.36, w + frameW * 1.4, 0.09, Math.max(0.08, sillD * 0.7), accentC);
}
}
const paneMat = isLit ? prims.glow : prims.glass;
const paneCol = isLit ? shadeColor(glowC, 0.55) : glassC;
box(paneMat, 0, h * 0.5, 0.035, Math.max(0.3, w - 0.06), Math.max(0.4, h - 0.06), 0.04, paneCol, { skipBottom: true });
const sashD = 0.07;
const sashZ = 0.065;
box(prims.dark, 0, 0.03, sashZ, w, 0.055, sashD, darkC);
box(prims.dark, 0, h - 0.03, sashZ, w, 0.055, sashD, darkC);
box(prims.dark, -w * 0.5 + 0.03, h * 0.5, sashZ, 0.055, h, sashD, darkC);
box(prims.dark, +w * 0.5 - 0.03, h * 0.5, sashZ, 0.055, h, sashD, darkC);
const vDivs = w >= 2.2 ? 2 : 1;
for (let i = 1; i <= vDivs; i++) {
const mx = -w * 0.5 + (w * i) / (vDivs + 1);
box(prims.dark, mx, h * 0.5, sashZ, 0.04, h - 0.08, sashD, darkC);
}
box(prims.dark, 0, h * 0.66, sashZ, w - 0.08, 0.042, sashD, darkC);
if (!cfg.skipDecor && isGround && !hasBalcony && (style === 0 || style === 1 || style === 5)) {
const barCount = clamp(Math.floor(w / 0.42), 2, 4);
for (let i = 1; i <= barCount; i++) {
const bx = -w * 0.5 + (w * i) / (barCount + 1);
const bp = xf(bx, 0.04, revealD * 0.72);
prims.dark.addCylinder(bp[0], bp[1], bp[2], 0.014, 0.014, h - 0.08, 6, darkC, { capTop: false, capBottom: false });
}
box(prims.dark, 0, h * 0.32, revealD * 0.72, w - 0.04, 0.03, 0.03, darkC);
}
if (!cfg.skipDecor && hasShutters && w >= 0.9) {
const sw = clamp(w * 0.26, 0.24, 0.42);
for (const side of [-1, 1]) {
const sx = side * (w * 0.5 + frameW + sw * 0.52);
box(prims.wood, sx, h * 0.5, revealD * 0.55, sw, h - 0.04, 0.045, shadeColor(woodC, side > 0 ? 1.0 : 0.94));
box(prims.dark, sx, h * 0.2, revealD * 0.55, sw * 0.82, 0.04, 0.055, darkC);
box(prims.dark, sx, h * 0.8, revealD * 0.55, sw * 0.82, 0.04, 0.055, darkC);
}
}
if (hasBalcony && balconyDepth >= 0.24) {
const bw = w + frameW * 3.0;
const bd = balconyDepth;
const railH = Math.min(0.95, h * 0.48);
box(prims.trim, 0, -0.09, bd * 0.5, bw, 0.14, bd, shadeColor(trimC, 0.96));
const corbN = bw >= 2.2 ? 3 : 2;
for (let i = 0; i < corbN; i++) {
const kx = corbN === 1 ? 0 : -bw * 0.36 + (bw * 0.72 * i) / (corbN - 1);
box(prims.trim, kx, -0.22, bd * 0.36, 0.14, 0.18, bd * 0.65, shadeColor(trimC, 0.88));
}
const useIron = style !== 1 || bayIndex % 2 === 1;
const railMb = useIron ? prims.dark : prims.trim;
const railCol = useIron ? darkC : trimC;
box(railMb, 0, railH, bd - 0.04, bw - 0.04, 0.055, 0.055, railCol);
box(railMb, 0, 0.06, bd - 0.04, bw - 0.04, 0.04, 0.04, railCol);
box(railMb, -bw * 0.5 + 0.03, railH, bd * 0.5, 0.055, 0.055, bd - 0.04, railCol);
box(railMb, +bw * 0.5 - 0.03, railH, bd * 0.5, 0.055, 0.055, bd - 0.04, railCol);
const nBal = clamp(Math.round(bw / 0.36), 3, 6);
for (let i = 0; i <= nBal; i++) {
const bx = -bw * 0.46 + (bw * 0.92 * i) / nBal;
const bp = xf(bx, 0.05, bd - 0.04);
railMb.addCylinder(bp[0], bp[1], bp[2], useIron ? 0.015 : 0.028, useIron ? 0.015 : 0.022, railH - 0.05, 6, railCol, { capTop: false, capBottom: false });
}
for (const side of [-1, 1]) {
const sp = xf(side * (bw * 0.5 - 0.03), 0.05, bd * 0.5);
railMb.addCylinder(sp[0], sp[1], sp[2], 0.018, 0.018, railH - 0.05, 6, railCol, { capTop: false, capBottom: false });
}
} else if (hasPlanter && sillD >= 0.16 && w >= 0.95) {
const pw = Math.min(w * 0.85, 1.45);
box(prims.terra, 0, 0.09, Math.min(sillD * 0.55, 0.14), pw, 0.16, 0.16, terraC);
const nShrub = clamp(Math.round(pw / 0.35), 2, 4);
for (let i = 0; i < nShrub; i++) {
const fx = nShrub === 1 ? 0 : -pw * 0.35 + (pw * 0.7 * i) / (nShrub - 1);
const fp = xf(fx, 0.22, Math.min(sillD * 0.55, 0.14));
prims.foliage.addSphere(fp[0], fp[1], fp[2], 0.12, 0.10, 0.10, 4, 6, shadeColor(foliageC, 0.88 + (i % 2) * 0.18));
}
}
if (style === 3 || style === 4) {
const awD = Math.min(cfg.maxProj ?? 0.34, 0.34);
box(prims.wood, 0, h + 0.18, awD * 0.5, w + 0.24, 0.06, awD, shadeColor(woodC, 0.95));
}
}
export function build() {
const rng = makeRng(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
const W = Number(SHARD.dimensionsM.widthX);
const H = Number(SHARD.dimensionsM.heightY);
const D = Number(SHARD.dimensionsM.depthZ);
const hw = W * 0.5;
const hd = D * 0.5;
const briefMatch = String(SHARD.architecturalBrief || "").match(/(\d+)\s*F/i);
const parsedFloors = briefMatch ? parseInt(briefMatch[1], 10) : Math.round(H / 3.6);
const floors = clamp(parsedFloors || 2, 1, 8);
const sidewalkH = 0.16;
const bodyH = Math.max(2.8, H - sidewalkH);
const floorH = bodyH / floors;
const style = Math.floor(rng() * 6);
const swPadX = Math.min(0.62, W * 0.065);
const swDepth = Math.min(2.15, D * 0.185);
const rearMaxProj = Math.min(0.11, D * 0.025);
const frontCurbZ = hd + swDepth;
const maxFrontProj = Math.max(0.18, swDepth - 0.18);
const maxSideProj = Math.max(0.12, swPadX - 0.05);
const maxRoofExtra = Math.min(2.05, H * 0.195);
const rawPal = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
const p0 = sanitizeWarmHex(rawPal[0] || "#B89F84", "#B89F84");
const p1 = sanitizeWarmHex(rawPal[1] || "#C88A5A", "#C88A5A");
const p2 = sanitizeWarmHex(rawPal[2] || "#4F4238", "#4F4238");
const accentUi = sanitizeWarmHex(SHARD.uiAccentHex || "#FF6B00", "#FF6B00");
const wallHex = blendHex(p0, "#D8C2A2", 0.18 + rng() * 0.16);
const accentHex = blendHex(p1, "#B85C36", 0.15 + rng() * 0.22);
const trimHex = blendHex(wallHex, "#E4D3B6", 0.45);
const darkHex = blendHex(p2, "#352C26", 0.35);
const woodHex = blendHex("#6F4226", accentHex, 0.22);
const sidewalkHex = blendHex("#6E655B", p0, 0.18);
const terraHex = blendHex("#A84B2A", accentHex, 0.24);
const foliageHex = sanitizeWarmHex("#385E36", "#385E36");
const glassHex = "#2D231B";
const glowHex = blendHex("#DF9144", accentUi, 0.22);
const wallC = hexToLinear(wallHex);
const accentC = hexToLinear(accentHex);
const trimC = hexToLinear(trimHex);
const darkC = hexToLinear(darkHex);
const woodC = hexToLinear(woodHex);
const sidewalkC = hexToLinear(sidewalkHex);
const terraC = hexToLinear(terraHex);
const foliageC = hexToLinear(foliageHex);
const glassC = hexToLinear(glassHex);
const glowC = hexToLinear(glowHex);
const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
const mStucco = scene.addMaterial("GDL_Stucco_Cantera", { roughnessFactor: 0.87, metallicFactor: 0.02 });
const mAccent = scene.addMaterial("GDL_Accent_Terracotta", { roughnessFactor: 0.78, metallicFactor: 0.04 });
const mTrim = scene.addMaterial("GDL_Trim_Limestone", { roughnessFactor: 0.80, metallicFactor: 0.02 });
const mDark = scene.addMaterial("GDL_Iron_Bronze", { roughnessFactor: 0.46, metallicFactor: 0.62 });
const mWood = scene.addMaterial("GDL_Parota_Wood", { roughnessFactor: 0.64, metallicFactor: 0.04 });
const mGlass = scene.addMaterial("GDL_Warm_Glazing", { roughnessFactor: 0.18, metallicFactor: 0.42 });
const mGlow = scene.addMaterial("GDL_Amber_OLED_Glow", {
roughnessFactor: 0.30,
metallicFactor: 0.05,
emissiveFactor: [0.76, 0.36, 0.08],
});
const mSidewalk = scene.addMaterial("GDL_Banqueta_Stone", { roughnessFactor: 0.90, metallicFactor: 0.0 });
const mFoliage = scene.addMaterial("GDL_Flora_Olive", { roughnessFactor: 0.82, metallicFactor: 0.0 });
const mTerra = scene.addMaterial("GDL_Barro_Teja", { roughnessFactor: 0.84, metallicFactor: 0.0 });
const makePartPrims = (groupName) => {
const grp = scene.createMeshGroup(groupName);
return {
groupIndex: grp.index,
stucco: grp.addPrimitive(mStucco, groupName + "_stucco"),
accent: grp.addPrimitive(mAccent, groupName + "_accent"),
trim: grp.addPrimitive(mTrim, groupName + "_trim"),
dark: grp.addPrimitive(mDark, groupName + "_dark"),
wood: grp.addPrimitive(mWood, groupName + "_wood"),
glass: grp.addPrimitive(mGlass, groupName + "_glass"),
glow: grp.addPrimitive(mGlow, groupName + "_glow"),
sw: grp.addPrimitive(mSidewalk, groupName + "_sw"),
foliage: grp.addPrimitive(mFoliage, groupName + "_foliage"),
terra: grp.addPrimitive(mTerra, groupName + "_terra"),
};
};
const pBanq = makePartPrims("banqueta_curb");
const pMass = makePartPrims("building_mass");
const pWin = makePartPrims("facade_windows");
const pEnt = makePartPrims("entrance_main");
const pRoof = makePartPrims("azotea_roof");
const entW = clamp(Math.min(W * 0.44, 4.1), 1.62, 4.1);
const maxEntOffset = Math.max(0, hw - entW * 0.5 - Math.max(0.85, W * 0.08));
const entX = W >= 18 ? Math.round((rng() * 2 - 1) * maxEntOffset * 0.35 * 10) / 10 : 0;
const entLeft = entX - entW * 0.5;
const entRight = entX + entW * 0.5;
const entH = clamp(floorH * 0.78, 2.25, 3.32);
const entDepth = clamp(Math.min(D * 0.34, 4.4), 1.35, 4.4);
const entTop = sidewalkH + entH;
const zAlcoveBack = hd - entDepth;
const totalSwW = W + swPadX * 2;
const bevelRun = clamp(swDepth * 0.22, 0.11, 0.20);
const flatZ1 = frontCurbZ - bevelRun;
pBanq.sw.addBox(0, sidewalkH * 0.5, 0, W, sidewalkH, D, shadeColor(sidewalkC, 0.78));
const apronD = flatZ1 - hd;
if (apronD > 0.05) {
pBanq.sw.addBox(0, sidewalkH * 0.5, hd + apronD * 0.5, totalSwW, sidewalkH, apronD, sidewalkC);
}
if (swPadX > 0.05) {
pBanq.sw.addBox(-(hw + swPadX * 0.5), sidewalkH * 0.5, 0, swPadX, sidewalkH, D, shadeColor(sidewalkC, 0.90));
pBanq.sw.addBox(+(hw + swPadX * 0.5), sidewalkH * 0.5, 0, swPadX, sidewalkH, D, shadeColor(sidewalkC, 0.90));
}
const curbHalfW = totalSwW * 0.5;
const curbC = shadeColor(sidewalkC, 0.88);
const rampHW = Math.min(entW * 0.55, 1.35);
const segsX = [
[-curbHalfW, entX - rampHW, sidewalkH],
[entX - rampHW, entX + rampHW, sidewalkH * 0.45],
[entX + rampHW, curbHalfW, sidewalkH],
];
for (const [xa, xb, topY] of segsX) {
if (xb - xa < 0.05) continue;
const zBackC = flatZ1;
const zFrontC = frontCurbZ;
pBanq.sw.addFlatQuad([xa, sidewalkH, zBackC], [xb, sidewalkH, zBackC], [xb, topY, zFrontC - 0.04], [xa, topY, zFrontC - 0.04], curbC);
pBanq.sw.addFlatQuad([xa, topY, zFrontC - 0.04], [xb, topY, zFrontC - 0.04], [xb, 0.0, zFrontC], [xa, 0.0, zFrontC], shadeColor(curbC, 0.82));
pBanq.sw.addFlatQuad([xa, 0.0, zBackC], [xb, 0.0, zBackC], [xb, 0.0, zFrontC], [xa, 0.0, zFrontC], shadeColor(curbC, 0.70));
}
if (entX - rampHW > -curbHalfW + 0.05) {
pBanq.sw.addFlatQuad([entX - rampHW, sidewalkH, flatZ1], [entX - rampHW, 0.0, frontCurbZ], [entX - rampHW, sidewalkH * 0.45, frontCurbZ - 0.04], [entX - rampHW, sidewalkH * 0.45, frontCurbZ - 0.04], shadeColor(curbC, 0.76));
}
if (entX + rampHW < curbHalfW - 0.05) {
pBanq.sw.addFlatQuad([entX + rampHW, sidewalkH, flatZ1], [entX + rampHW, sidewalkH * 0.45, frontCurbZ - 0.04], [entX + rampHW, 0.0, frontCurbZ], [entX + rampHW, 0.0, frontCurbZ], shadeColor(curbC, 0.76));
}
pBanq.sw.addFlatQuad([-curbHalfW, 0.0, flatZ1], [-curbHalfW, 0.0, frontCurbZ], [-curbHalfW, sidewalkH, frontCurbZ - 0.04], [-curbHalfW, sidewalkH, flatZ1], shadeColor(curbC, 0.80));
pBanq.sw.addFlatQuad([curbHalfW, 0.0, frontCurbZ], [curbHalfW, 0.0, flatZ1], [curbHalfW, sidewalkH, flatZ1], [curbHalfW, sidewalkH, frontCurbZ - 0.04], shadeColor(curbC, 0.80));
const nCurbStones = clamp(Math.round(totalSwW / 1.15), 4, 28);
const csStep = totalSwW / nCurbStones;
for (let i = 0; i < nCurbStones; i++) {
const cx = -curbHalfW + (i + 0.5) * csStep;
const isRamp = Math.abs(cx - entX) < rampHW;
if (!isRamp) {
pBanq.trim.addBox(cx, sidewalkH + 0.008, flatZ1 - 0.09, csStep - 0.04, 0.016, 0.16, shadeColor(trimC, 0.86 + (i % 2) * 0.05));
}
}
const bollardZ = flatZ1 - 0.14;
if (swDepth >= 0.95) {
const bollardOffsets = [];
if (entLeft - (-hw) >= 1.1) bollardOffsets.push(Math.max(-hw + 0.35, entLeft - 0.55));
if (hw - entRight >= 1.1) bollardOffsets.push(Math.min(hw - 0.35, entRight + 0.55));
for (const bx of bollardOffsets) {
pBanq.dark.addCylinder(bx, sidewalkH, bollardZ, 0.065, 0.052, 0.62, 8, darkC);
pBanq.dark.addRing(bx, sidewalkH + 0.44, bollardZ, 0.048, 0.072, 0.045, 8, shadeColor(darkC, 1.15));
pBanq.glow.addCylinder(bx, sidewalkH + 0.50, bollardZ, 0.042, 0.042, 0.06, 8, glowC, { capTop: false, capBottom: false });
pBanq.dark.addSphere(bx, sidewalkH + 0.63, bollardZ, 0.055, 0.035, 0.055, 4, 8, darkC);
}
}
const planterZ = hd + Math.min(swDepth * 0.48, 0.62);
const planterSlots = [];
if (entLeft - (-hw) >= 1.45 && swDepth >= 1.05) planterSlots.push(-hw + 0.55);
if (hw - entRight >= 1.45 && swDepth >= 1.05) planterSlots.push(hw - 0.55);
for (const px of planterSlots) {
pBanq.terra.addLathe(px, sidewalkH, planterZ, [[0.18, 0.0], [0.22, 0.06], [0.28, 0.38], [0.31, 0.42], [0.26, 0.44], [0.24, 0.36]], 8, terraC);
pBanq.foliage.addSphere(px, sidewalkH + 0.54, planterZ, 0.25, 0.20, 0.25, 5, 8, foliageC);
pBanq.foliage.addSphere(px + 0.12, sidewalkH + 0.62, planterZ + 0.06, 0.15, 0.14, 0.15, 4, 6, shadeColor(foliageC, 1.12));
}
const backD = zAlcoveBack - (-hd);
pMass.stucco.addBox(0, sidewalkH + bodyH * 0.5, -hd + backD * 0.5, W, bodyH, backD, wallC);
const leftW = entLeft - (-hw);
if (leftW > 0.05) {
pMass.stucco.addBox(-hw + leftW * 0.5, sidewalkH + entH * 0.5, zAlcoveBack + entDepth * 0.5, leftW, entH, entDepth, wallC);
}
const rightW = hw - entRight;
if (rightW > 0.05) {
pMass.stucco.addBox(entRight + rightW * 0.5, sidewalkH + entH * 0.5, zAlcoveBack + entDepth * 0.5, rightW, entH, entDepth, wallC);
}
const upperH = H - entTop;
if (upperH > 0.08) {
pMass.stucco.addBox(0, entTop + upperH * 0.5, zAlcoveBack + entDepth * 0.5, W, upperH, entDepth, wallC);
}
const plinthH = clamp(floorH * 0.24, 0.45, 0.85);
const plinthCol = shadeColor(darkC, 1.18);
const pThick = 0.05;
pMass.trim.addBox(0, sidewalkH + plinthH * 0.5, -hd - pThick * 0.5, W + pThick * 2, plinthH, pThick, plinthCol);
pMass.trim.addBox(-hw - pThick * 0.5, sidewalkH + plinthH * 0.5, 0, pThick, plinthH, D, plinthCol);
pMass.trim.addBox(+hw + pThick * 0.5, sidewalkH + plinthH * 0.5, 0, pThick, plinthH, D, plinthCol);
if (leftW > 0.2) pMass.trim.addBox(-hw + leftW * 0.5, sidewalkH + plinthH * 0.5, hd + pThick * 0.5, leftW, plinthH, pThick, plinthCol);
if (rightW > 0.2) pMass.trim.addBox(entRight + rightW * 0.5, sidewalkH + plinthH * 0.5, hd + pThick * 0.5, rightW, plinthH, pThick, plinthCol);
const bandD = Math.min(0.11, rearMaxProj, maxSideProj);
for (let f = 1; f < floors; f++) {
const by = sidewalkH + f * floorH;
pMass.trim.addBox(0, by, -hd - bandD * 0.45, W + bandD * 1.4, 0.16, bandD, trimC);
pMass.trim.addBox(0, by, +hd + bandD * 0.45, W + bandD * 1.4, 0.16, bandD, trimC);
pMass.trim.addBox(-hw - bandD * 0.45, by, 0, bandD, 0.16, D + bandD * 0.6, trimC);
pMass.trim.addBox(+hw + bandD * 0.45, by, 0, bandD, 0.16, D + bandD * 0.6, trimC);
if (style === 2 || style === 3) {
pMass.accent.addBox(0, by + 0.11, +hd + bandD * 0.52, W + bandD * 1.5, 0.07, bandD * 0.7, accentC);
}
}
const pilW = clamp(Math.min(W, D) * 0.07, 0.28, 0.55);
const pilD = Math.min(0.10, rearMaxProj, maxSideProj);
const pilCol = style === 3 || style === 4 ? accentC : shadeColor(trimC, 0.96);
for (const sx of [-1, 1]) {
for (const sz of [-1, 1]) {
pMass.accent.addBox(sx * (hw - pilW * 0.35), sidewalkH + bodyH * 0.5, sz * (hd + pilD * 0.4), pilW, bodyH, pilD, pilCol);
pMass.accent.addBox(sx * (hw + pilD * 0.4), sidewalkH + bodyH * 0.5, sz * (hd - pilW * 0.35), pilD, bodyH, pilW, pilCol);
}
}
if (style === 3 && W >= 8) {
pMass.accent.addBox(entX, sidewalkH + bodyH * 0.5, -hd - 0.04, Math.min(W * 0.36, 5.2), bodyH - 0.3, 0.06, accentC);
}
const corniceD = Math.max(0.10, Math.min(0.22, maxSideProj, rearMaxProj));
pMass.trim.addCorniceProfile(0, H - 0.32, 0, W, corniceD, null, shadeColor(trimC, 1.04), {
wrapRect: [W, D],
height: 0.34,
});
const floorTh = 0.04;
pEnt.trim.addBox(entX, sidewalkH + floorTh * 0.5, zAlcoveBack + entDepth * 0.5, entW - 0.02, floorTh, entDepth, shadeColor(trimC, 0.85));
pEnt.trim.addFlatQuad(
[entLeft + 0.02, sidewalkH + floorTh, hd],
[entRight - 0.02, sidewalkH + floorTh, hd],
[entRight - 0.02, sidewalkH, hd + 0.14],
[entLeft + 0.02, sidewalkH, hd + 0.14],
shadeColor(trimC, 0.90)
);
const wainH = Math.min(1.15, entH * 0.42);
for (const side of [-1, 1]) {
const wx = side < 0 ? entLeft + 0.04 : entRight - 0.04;
pEnt.wood.addBox(wx, sidewalkH + floorTh + wainH * 0.5, zAlcoveBack + entDepth * 0.5, 0.07, wainH, entDepth - 0.08, shadeColor(woodC, 1.04));
pEnt.stucco.addBox(wx, sidewalkH + floorTh + wainH + (entH - wainH - 0.08) * 0.5, zAlcoveBack + entDepth * 0.5, 0.06, Math.max(0.4, entH - wainH - 0.08), entDepth - 0.08, shadeColor(wallC, 1.06));
pEnt.dark.addBox(wx + (side < 0 ? 0.04 : -0.04), sidewalkH + floorTh + 0.06, zAlcoveBack + entDepth * 0.5, 0.02, 0.12, entDepth - 0.12, darkC);
const nRibs = entDepth >= 2.8 ? 2 : 1;
for (let r = 0; r < nRibs; r++) {
const rz = zAlcoveBack + (entDepth * (r + 1)) / (nRibs + 1);
pEnt.trim.addBox(wx + (side < 0 ? 0.045 : -0.045), sidewalkH + entH * 0.5, rz, 0.04, entH - 0.08, 0.12, trimC);
}
}
pEnt.glow.addBox(entLeft + 0.09, sidewalkH + 1.38, zAlcoveBack + entDepth * 0.52, 0.02, 0.42, 0.58, shadeColor(glowC, 0.72));
pEnt.dark.addBox(entLeft + 0.08, sidewalkH + 1.38, zAlcoveBack + entDepth * 0.52, 0.02, 0.48, 0.64, darkC);
pEnt.trim.addBox(entX, entTop - 0.05, zAlcoveBack + entDepth * 0.5, entW - 0.02, 0.08, entDepth, shadeColor(trimC, 0.92));
const nBeams = clamp(Math.round(entDepth / 0.95), 2, 4);
for (let b = 0; b < nBeams; b++) {
const bz = zAlcoveBack + (entDepth * (b + 0.5)) / nBeams;
pEnt.wood.addBox(entX, entTop - 0.11, bz, entW - 0.12, 0.07, 0.12, woodC);
}
pEnt.glow.addBox(entX, entTop - 0.095, zAlcoveBack + entDepth * 0.52, Math.min(0.45, entW * 0.22), 0.03, entDepth * 0.62, glowC);
const doorWallZ = zAlcoveBack + 0.08;
const doorH = Math.min(entH - 0.52, 2.38);
const doorW = Math.min(entW - 0.36, 2.20);
pEnt.trim.addBox(entX, sidewalkH + floorTh + (entH - 0.08) * 0.5, doorWallZ - 0.03, entW - 0.04, entH - 0.08, 0.08, shadeColor(trimC, 0.88));
pEnt.dark.addBox(entX, sidewalkH + floorTh + doorH * 0.5, doorWallZ + 0.02, doorW + 0.14, doorH + 0.08, 0.09, darkC);
for (const side of [-1, 1]) {
const leafW = doorW * 0.5 - 0.03;
const lx = entX + side * (leafW * 0.5 + 0.015);
pEnt.wood.addBox(lx, sidewalkH + floorTh + doorH * 0.5, doorWallZ + 0.035, leafW, doorH - 0.04, 0.06, shadeColor(woodC, side > 0 ? 1.0 : 0.94));
pEnt.glass.addBox(lx, sidewalkH + floorTh + doorH * 0.62, doorWallZ + 0.055, leafW * 0.64, doorH * 0.46, 0.03, glassC);
pEnt.dark.addBox(lx, sidewalkH + floorTh + 0.14, doorWallZ + 0.065, leafW * 0.90, 0.22, 0.02, darkC);
const hx = entX + side * 0.11;
pEnt.glow.addCylinder(hx, sidewalkH + floorTh + 0.86, doorWallZ + 0.11, 0.018, 0.018, 0.46, 6, shadeColor(glowC, 0.85));
}
const transH = Math.max(0.28, entH - doorH - 0.24);
if (transH > 0.18) {
pEnt.glow.addBox(entX, sidewalkH + floorTh + doorH + transH * 0.5 + 0.04, doorWallZ + 0.03, doorW + 0.08, transH, 0.04, shadeColor(glowC, 0.48));
pEnt.dark.addBox(entX, sidewalkH + floorTh + doorH + transH * 0.5 + 0.04, doorWallZ + 0.05, 0.045, transH, 0.05, darkC);
}
const jambW = clamp(W * 0.045, 0.18, 0.34);
const jambD = Math.min(0.22, maxFrontProj);
for (const side of [-1, 1]) {
const jx = side < 0 ? entLeft - jambW * 0.46 : entRight + jambW * 0.46;
pEnt.trim.addBox(jx, sidewalkH + entH * 0.5, hd + jambD * 0.42, jambW, entH, jambD, trimC);
pEnt.accent.addBox(jx, sidewalkH + 0.24, hd + jambD * 0.48, jambW + 0.06, 0.48, jambD + 0.04, shadeColor(darkC, 1.15));
pEnt.trim.addBox(jx, entTop - 0.06, hd + jambD * 0.5, jambW + 0.08, 0.14, jambD + 0.06, shadeColor(trimC, 1.06));
}
const canopyD = clamp(swDepth * 0.72, 0.48, 1.45);
if (style === 0 || style === 1 || style === 5) {
pEnt.trim.addArch(entX, entTop - 0.02, hd + jambD * 0.44, entW + jambW * 2.1, Math.min(0.72, (H - entTop) * 0.42), jambD + 0.04, jambW * 0.85, 10, shadeColor(trimC, 1.04), {
spandrel: true,
keystone: true,
});
pEnt.dark.addBox(entX, entTop - 0.04, hd + 0.04, entW - 0.04, 0.055, 0.055, darkC);
} else {
pEnt.trim.addBox(entX, entTop + 0.12, hd + jambD * 0.45, entW + jambW * 2.4, 0.24, jambD + 0.06, shadeColor(trimC, 1.04));
pEnt.accent.addBox(entX, entTop + 0.14, hd + canopyD * 0.5, entW + jambW * 2.0, 0.10, canopyD, style === 3 ? accentC : darkC);
pEnt.wood.addBox(entX, entTop + 0.075, hd + canopyD * 0.48, entW + jambW * 1.6, 0.04, canopyD * 0.90, woodC);
pEnt.glow.addBox(entX, entTop + 0.048, hd + canopyD * 0.5, entW * 0.55, 0.02, 0.14, glowC);
for (const side of [-1, 1]) {
const tx = entX + side * (entW * 0.42);
pEnt.dark.addTube(
[[tx, entTop + 0.55, hd + 0.04], [tx, entTop + 0.18, hd + canopyD * 0.82]],
0.018, 6, darkC
);
}
}
for (const side of [-1, 1]) {
const sx = side < 0 ? entLeft - jambW * 0.48 : entRight + jambW * 0.48;
const sy = sidewalkH + Math.min(2.15, entH * 0.72);
const sz = hd + jambD + 0.09;
pEnt.dark.addBox(sx, sy, hd + jambD + 0.02, 0.06, 0.14, 0.12, darkC);
pEnt.glow.addSphere(sx, sy + 0.03, sz, 0.075, 0.095, 0.075, 5, 8, glowC);
pEnt.dark.addCylinder(sx, sy + 0.12, sz, 0.09, 0.025, 0.07, 6, darkC);
}
const makeWinCfg = (opts) => ({
wallC, trimC, accentC, darkC, woodC, glassC, glowC, foliageC, terraC,
style, ...opts,
});
const triGoalLow = SHARD.targetTris.min + 520;
const triGoalTarget = SHARD.targetTris.min + 1180;
const triGoalMax = Math.min(SHARD.targetTris.max - 1400, SHARD.targetTris.min + 4300);
const safeTarget = clamp(triGoalTarget, triGoalLow, Math.max(triGoalLow, triGoalMax));
const decorCap = safeTarget - 1400;
const fMaxCols = floors >= 5 ? 4 : floors >= 3 ? 5 : 6;
const nColsF = clamp(Math.floor((W - 1.0) / Math.max(3.6, W / fMaxCols)), 1, fMaxCols);
const baySpanF = (W - 0.8) / nColsF;
for (let f = 0; f < floors; f++) {
const yBase = sidewalkH + f * floorH;
const isGround = f === 0;
const winH = clamp(floorH * (isGround ? 0.56 : 0.52), 1.35, 2.35);
const ySill = yBase + (isGround ? 0.58 : 0.72);
for (let i = 0; i < nColsF; i++) {
const bx = -hw + 0.4 + (i + 0.5) * baySpanF;
const bw = clamp(baySpanF * 0.54, 0.92, 2.25);
if (isGround && bx + bw * 0.55 > entLeft - 0.36 && bx - bw * 0.55 < entRight + 0.36) continue;
if (Math.abs(bx) + bw * 0.5 > hw - 0.36) continue;
const skipDecor = countSceneTris(scene) >= decorCap;
const isFocal = !isGround && Math.abs(bx - entX) < baySpanF * 0.6;
const hasBalcony = !isGround && !skipDecor && swDepth >= 0.95 && (isFocal || (i + f) % 2 === 0);
addWindowAssembly(pWin, bx, ySill, hd, bw, winH, 0, makeWinCfg({
isGround,
skipDecor,
hasBalcony,
balconyDepth: Math.min(0.46, maxFrontProj - 0.06),
hasShutters: !hasBalcony && !skipDecor && (style === 0 || style === 5) && baySpanF >= 2.2,
isLit: rng() < 0.24,
hasPlanter: !hasBalcony && !skipDecor && rng() < 0.35,
isFocal,
bayIndex: i,
maxProj: maxFrontProj,
}));
}
}
const rMaxCols = floors >= 5 ? 2 : floors >= 3 ? 3 : 4;
const nColsR = clamp(Math.floor((W - 1.2) / Math.max(4.6, W / rMaxCols)), 1, rMaxCols);
const baySpanR = (W - 1.0) / nColsR;
for (let f = 0; f < floors; f++) {
const yBase = sidewalkH + f * floorH;
const winH = clamp(floorH * 0.44, 1.10, 1.95);
const ySill = yBase + 0.92;
for (let i = 0; i < nColsR; i++) {
const bx = -hw + 0.5 + (i + 0.5) * baySpanR;
const bw = clamp(baySpanR * 0.44, 0.85, 1.95);
if (Math.abs(bx) + bw * 0.5 > hw - 0.45) continue;
addWindowAssembly(pWin, bx, ySill, -hd, bw, winH, Math.PI, makeWinCfg({
isGround: f === 0,
skipDecor: true,
hasBalcony: false,
balconyDepth: 0,
hasShutters: false,
isLit: rng() < 0.14,
hasPlanter: false,
isFocal: false,
bayIndex: i,
revealD: Math.min(0.08, rearMaxProj * 0.75),
maxProj: rearMaxProj,
}));
}
}
const sMaxCols = floors >= 5 ? 2 : floors >= 3 ? 3 : 4;
const nColsS = clamp(Math.floor((D - 1.2) / Math.max(4.4, D / sMaxCols)), 1, sMaxCols);
const baySpanS = (D - 1.0) / nColsS;
for (const side of [-1, 1]) {
const yawS = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
for (let f = 0; f < floors; f++) {
const yBase = sidewalkH + f * floorH;
const winH = clamp(floorH * 0.46, 1.15, 2.05);
const ySill = yBase + 0.86;
for (let i = 0; i < nColsS; i++) {
const bz = -hd + 0.5 + (i + 0.5) * baySpanS;
const bw = clamp(baySpanS * 0.46, 0.85, 1.95);
if (Math.abs(bz) + bw * 0.5 > hd - 0.45) continue;
const skipDecor = countSceneTris(scene) >= decorCap;
addWindowAssembly(pWin, side * hw, ySill, bz, bw, winH, yawS, makeWinCfg({
isGround: f === 0,
skipDecor,
hasBalcony: f > 0 && !skipDecor && side > 0 && maxSideProj >= 0.34 && i % 2 === 0,
balconyDepth: Math.min(0.36, maxSideProj - 0.04),
hasShutters: false,
isLit: rng() < 0.18,
hasPlanter: f > 0 && !skipDecor && rng() < 0.22,
isFocal: false,
bayIndex: i,
revealD: Math.min(0.09, maxSideProj * 0.7),
maxProj: maxSideProj,
}));
}
}
}
const parapetH = clamp(0.55 + rng() * 0.24, 0.50, Math.min(0.84, maxRoofExtra * 0.52));
const parapetT = clamp(Math.min(W, D) * 0.045, 0.20, 0.32);
pRoof.sw.addBox(0, H + 0.03, 0, W - parapetT * 2 + 0.04, 0.06, D - parapetT * 2 + 0.04, shadeColor(terraC, 0.65));
const copeH = 0.09;
pRoof.stucco.addBox(0, H + parapetH * 0.5, hd - parapetT * 0.5, W, parapetH, parapetT, shadeColor(wallC, 0.96));
pRoof.stucco.addBox(0, H + parapetH * 0.5, -hd + parapetT * 0.5, W, parapetH, parapetT, shadeColor(wallC, 0.94));
pRoof.stucco.addBox(-hw + parapetT * 0.5, H + parapetH * 0.5, 0, parapetT, parapetH, D - parapetT * 2, shadeColor(wallC, 0.95));
pRoof.stucco.addBox(+hw - parapetT * 0.5, H + parapetH * 0.5, 0, parapetT, parapetH, D - parapetT * 2, shadeColor(wallC, 0.95));
pRoof.trim.addBox(0, H + parapetH + copeH * 0.5, hd - parapetT * 0.5, W + 0.06, copeH, parapetT + 0.06, trimC);
pRoof.trim.addBox(0, H + parapetH + copeH * 0.5, -hd + parapetT * 0.5, W + 0.06, copeH, parapetT + 0.06, trimC);
pRoof.trim.addBox(-hw + parapetT * 0.5, H + parapetH + copeH * 0.5, 0, parapetT + 0.06, copeH, D - parapetT * 2, trimC);
pRoof.trim.addBox(+hw - parapetT * 0.5, H + parapetH + copeH * 0.5, 0, parapetT + 0.06, copeH, D - parapetT * 2, trimC);
if (style === 2 || style === 1) {
const crownW = Math.min(W * 0.42, 6.2);
const crownH = Math.min(0.42, maxRoofExtra - parapetH - copeH - 0.12);
if (crownH > 0.18) {
pRoof.accent.addBox(entX, H + parapetH + copeH + crownH * 0.5, hd - parapetT * 0.5, crownW, crownH, parapetT + 0.04, accentC);
pRoof.trim.addBox(entX, H + parapetH + copeH + crownH + 0.04, hd - parapetT * 0.5, crownW + 0.18, 0.08, parapetT + 0.10, trimC);
}
}
const inW = Math.max(2.2, W - parapetT * 2 - 0.4);
const inD = Math.max(2.2, D - parapetT * 2 - 0.4);
const stairW = clamp(inW * 0.28, 1.35, 3.2);
const stairD = clamp(inD * 0.30, 1.35, 3.1);
const stairH = Math.min(1.42, maxRoofExtra - 0.06);
const stairX = (rng() < 0.5 ? -1 : 1) * Math.max(0, inW * 0.5 - stairW * 0.5 - 0.25);
const stairZ = -inD * 0.5 + stairD * 0.5 + 0.25;
pRoof.stucco.addBox(stairX, H + 0.06 + stairH * 0.5, stairZ, stairW, stairH, stairD, shadeColor(wallC, 0.92));
pRoof.trim.addBox(stairX, H + 0.06 + stairH + 0.05, stairZ, stairW + 0.18, 0.10, stairD + 0.18, trimC);
pRoof.dark.addBox(stairX, H + 0.06 + stairH * 0.44, stairZ + stairD * 0.5 + 0.02, Math.min(0.82, stairW * 0.48), stairH * 0.78, 0.05, darkC);
const nTinacos = W * D >= 220 ? 2 : 1;
const tinBaseX = -stairX * 0.75;
const tinBaseZ = -inD * 0.5 + Math.min(1.15, inD * 0.3);
const tinStandH = Math.min(0.36, maxRoofExtra * 0.24);
const tinTankH = Math.min(0.92, maxRoofExtra - tinStandH - 0.16);
const tinR = clamp(Math.min(inW, inD) * 0.11, 0.34, 0.52);
for (let t = 0; t < nTinacos; t++) {
const tx = clamp(tinBaseX + (nTinacos > 1 ? (t - 0.5) * (tinR * 2.5) : 0), -inW * 0.5 + tinR + 0.15, inW * 0.5 - tinR - 0.15);
const tz = clamp(tinBaseZ, -inD * 0.5 + tinR + 0.15, inD * 0.5 - tinR - 0.15);
if (Math.abs(tx - stairX) < stairW * 0.5 + tinR && Math.abs(tz - stairZ) < stairD * 0.5 + tinR) continue;
for (const lx of [-0.62, 0.62]) {
for (const lz of [-0.62, 0.62]) {
pRoof.dark.addBox(tx + lx * tinR, H + 0.06 + tinStandH * 0.5, tz + lz * tinR, 0.08, tinStandH, 0.08, darkC);
}
}
pRoof.dark.addBox(tx, H + 0.06 + tinStandH, tz, tinR * 1.9, 0.06, tinR * 1.9, shadeColor(darkC, 1.1));
const tankCol = t % 2 === 0 ? shadeColor(darkC, 1.16) : shadeColor(accentC, 0.92);
pRoof.accent.addLathe(tx, H + 0.09 + tinStandH, tz, [
[tinR * 0.94, 0.0], [tinR, 0.08], [tinR, tinTankH * 0.32], [tinR * 0.95, tinTankH * 0.36],
[tinR, tinTankH * 0.40], [tinR, tinTankH * 0.72], [tinR * 0.92, tinTankH * 0.86],
[tinR * 0.48, tinTankH * 0.96], [tinR * 0.42, tinTankH], [0.06, tinTankH],
], 12, tankCol);
pRoof.dark.addTube([[tx + tinR * 0.9, H + 0.09 + tinStandH + 0.18, tz], [tx + tinR * 1.18, H + 0.09 + tinStandH + 0.18, tz], [tx + tinR * 1.18, H + 0.06, tz]], 0.025, 6, darkC);
}
const pergW = clamp(inW * 0.48, 1.6, Math.min(8.5, inW - 0.6));
const pergD = clamp(inD * 0.42, 1.4, Math.min(5.2, inD - 0.6));
const pergX = clamp(entX * 0.4, -inW * 0.5 + pergW * 0.5 + 0.1, inW * 0.5 - pergW * 0.5 - 0.1);
const pergZ = clamp(inD * 0.22, -inD * 0.5 + pergD * 0.5 + 0.1, inD * 0.5 - pergD * 0.5 - 0.1);
const pergH = Math.min(1.26, maxRoofExtra - 0.18);
for (const sx of [-0.46, 0.46]) {
for (const sz of [-0.46, 0.46]) {
pRoof.wood.addBox(pergX + sx * pergW, H + 0.06 + pergH * 0.5, pergZ + sz * pergD, 0.11, pergH, 0.11, woodC);
}
pRoof.wood.addBox(pergX + sx * pergW, H + 0.06 + pergH + 0.06, pergZ, 0.12, 0.12, pergD + 0.16, shadeColor(woodC, 1.06));
}
const nPergSlats = clamp(Math.round(pergD / 0.34), 4, 16);
for (let i = 0; i < nPergSlats; i++) {
const sz = pergZ - pergD * 0.46 + (pergD * 0.92 * i) / Math.max(1, nPergSlats - 1);
pRoof.wood.addBox(pergX, H + 0.06 + pergH + 0.14, sz, pergW + 0.18, 0.06, 0.09, shadeColor(woodC, 0.94 + (i % 2) * 0.10));
}
const hvacX = clamp(-pergX * 0.55, -inW * 0.5 + 0.7, inW * 0.5 - 0.7);
const hvacZ = clamp(inD * 0.26, -inD * 0.5 + 0.6, inD * 0.5 - 0.6);
if (Math.hypot(hvacX - pergX, hvacZ - pergZ) > pergW * 0.5 + 0.6 || inW >= 7) {
pRoof.dark.addBox(hvacX, H + 0.42, hvacZ, 0.88, 0.72, 0.52, shadeColor(darkC, 1.25));
pRoof.dark.addRing(hvacX, H + 0.44, hvacZ + 0.27, 0.16, 0.24, 0.05, 8, shadeColor(darkC, 0.9));
}
if ((style === 0 || style === 5) && D >= 6.0 && W >= 6.0) {
const tjD = Math.min(1.6, inD * 0.28);
pRoof.terra.addPitchedTileRoof(0, H + 0.08, hd - parapetT - tjD * 0.5, W - parapetT * 2.2, 0.48, tjD, terraC, {
ridgeAlong: "x",
singleSlope: false,
overhang: 0.08,
tilePitch: 0.36,
maxCourses: Math.min(18, Math.max(6, Math.round(W / 1.2))),
gableWalls: false,
});
}
const hasTejaban = (style === 0 || style === 5) && D >= 6.0 && W >= 6.0;
const tjD = hasTejaban ? Math.min(1.6, inD * 0.28) : 0;
if (countSceneTris(scene) < safeTarget) {
const rowsZ = clamp(Math.floor(inD / 0.45), 4, 24);
const tileSpan = Math.min(inW - 0.3, 18.0);
const colsX = clamp(Math.round(tileSpan / 0.42), 6, 40);
const stepX = tileSpan / colsX;
for (let r = 0; r < rowsZ && countSceneTris(scene) < safeTarget; r++) {
const rz = -inD * 0.44 + (inD * 0.88 * r) / Math.max(1, rowsZ - 1);
if (Math.abs(rz - stairZ) < stairD * 0.52) continue;
if (hasTejaban && rz > hd - parapetT - tjD - 0.2) continue;
for (let cIdx = 0; cIdx < colsX && countSceneTris(scene) < safeTarget; cIdx++) {
const rx = -tileSpan * 0.5 + (cIdx + 0.5) * stepX;
if (Math.hypot(rx - stairX, rz - stairZ) < stairW * 0.45) continue;
addPrismRib(pRoof.terra, rx, H + 0.06, rz - 0.16, rx, H + 0.08, rz + 0.16, Math.min(0.11, stepX * 0.36), 0.06, shadeColor(terraC, 0.88 + ((cIdx + r) % 3) * 0.08));
}
}
}
if (countSceneTris(scene) < safeTarget) {
const balBaseY = H + parapetH + copeH;
const balH = Math.min(0.32, maxRoofExtra - parapetH - copeH - 0.08);
if (balH >= 0.14) {
const spacing = 0.28;
const sides = [
[0, hd - parapetT * 0.5, W - 0.4, 0],
[0, -hd + parapetT * 0.5, W - 0.4, Math.PI],
[hw - parapetT * 0.5, 0, D - 0.4, Math.PI * 0.5],
[-hw + parapetT * 0.5, 0, D - 0.4, -Math.PI * 0.5],
];
for (const [cx, cz, len, yaw] of sides) {
if (countSceneTris(scene) >= safeTarget) break;
const nB = clamp(Math.floor(len / spacing), 6, 48);
pRoof.dark.addBox(cx, balBaseY + balH, cz, len, 0.035, 0.035, darkC, { yaw });
const cs = Math.cos(yaw), sn = Math.sin(yaw);
for (let i = 0; i <= nB && countSceneTris(scene) < safeTarget; i++) {
const lx = -len * 0.48 + (len * 0.96 * i) / nB;
const bx = cx + lx * cs;
const bz = cz - lx * sn;
pRoof.dark.addCylinder(bx, balBaseY, bz, 0.015, 0.015, balH, 6, darkC, { capTop: false, capBottom: false });
}
}
}
}
if (countSceneTris(scene) < safeTarget) {
const dentY = H - 0.36;
const dentD = Math.min(0.11, rearMaxProj, maxSideProj);
const sides = [
[0, hd + dentD * 0.45, W - 0.3, 0],
[0, -hd - dentD * 0.45, W - 0.3, Math.PI],
[hw + dentD * 0.45, 0, D - 0.3, Math.PI * 0.5],
[-hw - dentD * 0.45, 0, D - 0.3, -Math.PI * 0.5],
];
for (const [cx, cz, len, yaw] of sides) {
if (countSceneTris(scene) >= safeTarget) break;
const nD = clamp(Math.floor(len / 0.32), 8, 60);
const cs = Math.cos(yaw), sn = Math.sin(yaw);
for (let i = 0; i <= nD && countSceneTris(scene) < safeTarget; i++) {
const lx = -len * 0.48 + (len * 0.96 * i) / nD;
pMass.trim.addBox(cx + lx * cs, dentY, cz - lx * sn, 0.11, 0.12, dentD, shadeColor(trimC, 0.92), { yaw, skipBottom: true });
}
}
}
if (countSceneTris(scene) < safeTarget) {
const slatStep = 0.18;
const slatCount = clamp(Math.floor((bodyH - 0.8) / slatStep), 6, 36);
for (const side of [-1, 1]) {
const panelX = side < 0 ? Math.max(-hw + 0.55, entLeft - 0.65) : Math.min(hw - 0.55, entRight + 0.65);
if (Math.abs(panelX) > hw - 0.25) continue;
for (let i = 0; i < slatCount && countSceneTris(scene) < safeTarget; i++) {
const sy = sidewalkH + 0.55 + i * slatStep;
if (sy > H - 0.55) break;
pWin.wood.addBox(panelX, sy, hd + 0.08, 0.42, 0.04, 0.09, shadeColor(woodC, 0.92 + (i % 3) * 0.06), { skipBottom: true });
}
}
}
let passE = 0;
while (countSceneTris(scene) < safeTarget && passE < 680) {
const gridN = 20;
const gx = passE % gridN;
const gz = Math.floor(passE / gridN);
const sx = -inW * 0.44 + (inW * 0.88 * gx) / (gridN - 1);
const sz = -inD * 0.44 + (inD * 0.88 * gz) / 33;
passE++;
if (Math.abs(sx - stairX) < stairW * 0.54 && Math.abs(sz - stairZ) < stairD * 0.54) continue;
pRoof.terra.addCylinder(sx, H + 0.06, sz, 0.024, 0.019, 0.16, 6, shadeColor(terraC, 0.86 + ((gx + gz) % 3) * 0.09), { capTop: false, capBottom: false });
}
let passF = 0;
const maxFinY = Math.max(0.8, bodyH - 1.2);
while (countSceneTris(scene) < safeTarget && passF < 520) {
const side = passF % 4;
const k = Math.floor(passF / 4);
passF++;
const colIdx = k % 13;
const rowIdx = Math.floor(k / 13);
const fy = sidewalkH + 0.85 + (rowIdx / 9) * maxFinY;
if (fy > H - 0.5) continue;
const t = -0.44 + (0.88 * colIdx) / 12;
if (side === 0) {
const fx = t * (W - 0.8);
if (fy < entTop + 0.15 && Math.abs(fx - entX) < entW * 0.58) continue;
pWin.wood.addCylinder(fx, fy, hd + 0.055, 0.014, 0.014, 0.22, 6, shadeColor(woodC, 0.92), { capTop: false, capBottom: false });
} else if (side === 1) {
pWin.wood.addCylinder(t * (W - 0.8), fy, -hd - 0.045, 0.014, 0.014, 0.22, 6, shadeColor(woodC, 0.90), { capTop: false, capBottom: false });
} else if (side === 2) {
pWin.wood.addCylinder(hw + 0.045, fy, t * (D - 0.8), 0.014, 0.014, 0.22, 6, shadeColor(woodC, 0.90), { capTop: false, capBottom: false });
} else {
pWin.wood.addCylinder(-hw - 0.045, fy, t * (D - 0.8), 0.014, 0.014, 0.22, 6, shadeColor(woodC, 0.90), { capTop: false, capBottom: false });
}
}
const partMap = {
banqueta_curb: pBanq.groupIndex,
building_mass: pMass.groupIndex,
facade_windows: pWin.groupIndex,
entrance_main: pEnt.groupIndex,
azotea_roof: pRoof.groupIndex,
};
for (const partName of SHARD.requiredParts) {
scene.addNode({ name: partName, mesh: partMap[partName], isRoot: true });
}
const glbPath = path.join(__dirname, SHARD.glbFile);
const stats = scene.writeGlb(glbPath);
const manifest = {
id: SHARD.id,
wave: SHARD.wave,
title: SHARD.title,
category: SHARD.category,
version: "1.0.0",
license: "MIT",
authorAlias: "agyr",
glbFile: SHARD.glbFile,
builderScript: "build_" + SHARD.id + ".mjs",
lat: SHARD.lat,
lon: SHARD.lon,
catedralOffsetM: SHARD.catedralOffsetM,
yawDeg: SHARD.yawDeg,
streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
dimensionsM: SHARD.dimensionsM,
uiAccentHex: sanitizeWarmHex(SHARD.uiAccentHex || "#FF6B00", "#FF6B00"),
parts: SHARD.requiredParts,
triangles: stats.triangles,
vertices: stats.vertices,
kb: stats.kb,
};
fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
return { manifest, stats };
}
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
const res = build();
console.log(
res.manifest.id + " built: " +
res.stats.triangles + " tris, " +
res.stats.vertices + " verts, " +
res.stats.kb + " KB, minY=" + res.stats.bboxMin[1]
);
}
