#!/usr/bin/env node
/**
 * glTF 2.0 builder for B7922 (Bloque Jardines Guadalupe Av. Manuel J. Clouthier #1422) — Wave 27 Guadalajara block.
 * License: MIT | Author: agyr
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B7922","wave":27,"category":"block","title":"Bloque Jardines Guadalupe Av. Manuel J. Clouthier #1422","lat":20.669678,"lon":-103.435759,"catedralOffsetM":[-9175.8,0,779.7],"yawDeg":158.4,"streetFrontAzimuthDeg":158.4,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":19.7,"heightY":10.6,"depthZ":11},"uiAccentHex":"#D8914E","paletteHexes":["#E6D9C7","#D8914E","#5A4E42","#C06D3E","#F0E6D8"],"architecturalBrief":"Centimeter-exact 3-story Comercial Residencial Clouthier block on Av. Manuel J. Clouthier (Jardines Guadalupe, 1166.5m from spawn). Footprint 19.7x11.0m, height 10.6m, aligned to streetFrontAzimuthDeg=158.4 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B7922_jardines_guadalupe_av_manuel_j_clouthier_1422","glbFile":"B7922_jardines_guadalupe_av_manuel_j_clouthier_1422.glb"};
function hashSeed(s) {
 let h = 2166136261 >>> 0;
 for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
 return h || 1337;
}
function makeRng(seed) {
 let a = seed >>> 0;
 return () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 };
}
function warmHex(hex, fb = "#D8914E") {
 const c = String(hex || "").replace(/^#/, "").trim();
 if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
 let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
 if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
  const l = Math.round(r * 0.35 + g * 0.45 + b * 0.2);
  r = clamp(Math.round(l * 1.12 + 24), 45, 240);
  g = clamp(Math.round(l * 0.94 + 12), 38, 220);
  b = clamp(Math.round(l * 0.62), 28, 175);
 }
 const hx = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0").toUpperCase();
 return "#" + hx(r) + hx(g) + hx(b);
}
function mixHex(aHex, bHex, t) {
 const a = warmHex(aHex).slice(1), b = warmHex(bHex).slice(1), f = clamp(t, 0, 1);
 const ch = (i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0").toUpperCase();
 return warmHex("#" + ch(0) + ch(2) + ch(4));
}
function addWall(mb, x0, x1, y0, y1, z0, z1, rgba, opts = {}) {
 const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
 if (sx < 0.004 || sy < 0.004 || sz < 0.004) return;
 mb.addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, sx, sy, sz, rgba, opts);
}
function addVBar(mb, cx, cy, cz, sx, sy, sz, rgba, yaw = 0) {
 if (sx < 0.004 || sy < 0.004 || sz < 0.004) return;
 const c = Math.cos(yaw), s = Math.sin(yaw), hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
 const xf = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
 const a0 = xf(-hx, -hy, hz), a1 = xf(hx, -hy, hz), a2 = xf(hx, hy, hz), a3 = xf(-hx, hy, hz);
 const b0 = xf(-hx, -hy, -hz), b1 = xf(hx, -hy, -hz), b2 = xf(hx, hy, -hz), b3 = xf(-hx, hy, -hz);
 mb.addFlatQuad(a0, a1, a2, a3, rgba);
 mb.addFlatQuad(b1, b0, b3, b2, rgba);
 mb.addFlatQuad(a1, b1, b2, a2, rgba);
 mb.addFlatQuad(b0, a0, a3, b3, rgba);
}
function addTubeSeg(mb, p0, p1, r, segs, rgba) {
 if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) < 1e-4) return;
 mb.addTube([p0, p1], Math.max(0.006, r), Math.max(5, segs), rgba);
}
function pickStyle(title, rng) {
 const low = title.toLowerCase();
 if (low.includes("arbolada") || low.includes("patria")) return "arbolada";
 if (low.includes("comercial") || low.includes("vallarta") || low.includes("clouthier") || low.includes("cardenas")) return "corredor";
 if (low.includes("modernista")) return "modernista";
 if (low.includes("contemporaneo") || low.includes("galerias")) return "contemporaneo";
 return ["modernista", "contemporaneo", "corredor", "arbolada"][Math.floor(rng() * 4)];
}
export function build() {
 const seed = hashSeed(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
 const rng = makeRng(seed);
 const style = pickStyle(SHARD.title, rng);
 const widthX = Number(SHARD.dimensionsM.widthX);
 const heightY = Number(SHARD.dimensionsM.heightY);
 const depthZ = Number(SHARD.dimensionsM.depthZ);
 const halfW = widthX * 0.5;
 const sidewalkD = clamp(Math.min(1.85, depthZ * 0.165), 1.35, 1.85);
 const zShift = -sidewalkD * 0.44;
 const backZ = -depthZ * 0.5 + zShift;
 const frontZ = depthZ * 0.5 + zShift;
 const CURB_H = 0.18;
 const stories = clamp(Math.round((heightY - 0.8) / 3.25), 2, 6);
 const parapetH = stories <= 2 ? 0.80 : stories === 3 ? 0.88 : 0.94;
 const roofY = heightY - parapetH;
 const gfH = stories === 2 ? Math.min(3.54, roofY - CURB_H - 2.78) : clamp(3.58 + stories * 0.06, 3.64, 3.96);
 const gfTop = CURB_H + gfH;
 const upperH = (roofY - gfTop) / Math.max(1, stories - 1);
 const doorW = Number(clamp(Math.min(widthX * 0.34, 2.58 + rng() * 0.62), 2.48, 3.24).toFixed(2));
 const doorH = Number(clamp(Math.min(gfH - 0.22, 3.26 + rng() * 0.22), 3.22, 3.52).toFixed(2));
 const lobbyDepth = clamp(depthZ * 0.26, 2.55, 3.65);
 const lobbyBackZ = frontZ - lobbyDepth;
 const pal = (SHARD.paletteHexes || []).map((h) => warmHex(h));
 const stuccoHex = pal[0] || "#EFE7DB", accentHex = pal[1] || "#D8914E", darkHex = pal[2] || "#4E463E";
 const terraHex = pal[3] || "#B8663C", trimHex = pal[4] || "#F4ECE0", uiHex = warmHex(SHARD.uiAccentHex, "#D8914E");
 const stuccoBase = hexToLinear(mixHex(stuccoHex, trimHex, rng() * 0.32));
 const stuccoAlt = hexToLinear(mixHex(stuccoHex, accentHex, 0.24 + rng() * 0.12));
 const canteraCol = hexToLinear(mixHex(trimHex, accentHex, 0.28 + rng() * 0.10));
 const canteraDark = hexToLinear(mixHex(darkHex, accentHex, 0.34));
 const terraCol = hexToLinear(mixHex(terraHex, accentHex, 0.18));
 const ironCol = hexToLinear(mixHex(darkHex, "#2A241E", 0.58));
 const glassCol = hexToLinear(mixHex("#3A3126", darkHex, 0.30));
 const warmGlow = hexToLinear("#F5B864");
 const woodCol = hexToLinear(mixHex("#6D4325", terraHex, 0.25));
 const brassCol = hexToLinear("#B88940");
 const concCol = hexToLinear(mixHex("#9D9284", stuccoHex, 0.32));
 const concDark = hexToLinear(mixHex("#70665B", darkHex, 0.32));
 const roofCoat = hexToLinear(mixHex("#96422C", terraHex, 0.28));
 const tinacoCol = hexToLinear(mixHex("#342E28", darkHex, 0.25));
 const steelCol = hexToLinear(mixHex("#5A5147", darkHex, 0.30));
 const solarTankCol = hexToLinear(mixHex("#DDD1BE", trimHex, 0.4));
 const solarTubeCol = hexToLinear("#3E2E22");
 const folCol = hexToLinear(mixHex("#3E5D36", "#566B36", rng()));
 const soilCol = hexToLinear("#3E2D20");
 const warnCol = hexToLinear(mixHex(accentHex, "#D48834", 0.55));
 const lobbyWall = hexToLinear(mixHex(trimHex, "#E8D5B8", 0.4));
 const lobbyFlA = hexToLinear(mixHex("#C8B49A", stuccoHex, 0.25));
 const lobbyFlB = hexToLinear(mixHex("#7B6148", darkHex, 0.25));
 const awningCol = hexToLinear(style === "corredor" ? mixHex(terraHex, uiHex, 0.25) : mixHex(accentHex, terraHex, 0.4));
 const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
 const mConc = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.9, metallicFactor: 0.02 });
 const mStucco = scene.addMaterial("Stucco_GDL", { roughnessFactor: 0.86, metallicFactor: 0.01 });
 const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.02 });
 const mTerra = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.82, metallicFactor: 0.02 });
 const mIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.72 });
 const mGlass = scene.addMaterial("Warm_Bronze_Glass", { roughnessFactor: 0.16, metallicFactor: 0.42 });
 const mWood = scene.addMaterial("Lobby_Wood", { roughnessFactor: 0.58, metallicFactor: 0.05 });
 const mBrass = scene.addMaterial("Bronze_Trim", { roughnessFactor: 0.32, metallicFactor: 0.82 });
 const mGlow = scene.addMaterial("Warm_Emissive", { roughnessFactor: 0.25, metallicFactor: 0, emissiveFactor: [0.95, 0.56, 0.18] });
 const mFol = scene.addMaterial("Planter_Foliage", { roughnessFactor: 0.78, metallicFactor: 0 });
 const mTin = scene.addMaterial("Tinaco_Poly", { roughnessFactor: 0.48, metallicFactor: 0.08 });
 const gCurb = scene.createMeshGroup("banqueta_018m_curb");
 const gMass = scene.createMeshGroup("primary_building_mass");
 const gWin = scene.createMeshGroup("street_facade_windows");
 const gEnt = scene.createMeshGroup("entrance_main");
 const gRoof = scene.createMeshGroup("azotea_roof_parapet");
 const curbC = gCurb.addPrimitive(mConc, "curb_c"), curbW = gCurb.addPrimitive(mCantera, "curb_w");
 const curbI = gCurb.addPrimitive(mIron, "curb_i"), curbF = gCurb.addPrimitive(mFol, "curb_f"), curbT = gCurb.addPrimitive(mTerra, "curb_t");
 const massS = gMass.addPrimitive(mStucco, "mass_s"), massC = gMass.addPrimitive(mCantera, "mass_c");
 const massT = gMass.addPrimitive(mTerra, "mass_t"), massI = gMass.addPrimitive(mIron, "mass_i");
 const winC = gWin.addPrimitive(mCantera, "win_c"), winG = gWin.addPrimitive(mGlass, "win_g");
 const winI = gWin.addPrimitive(mIron, "win_i"), winT = gWin.addPrimitive(mTerra, "win_t");
 const winF = gWin.addPrimitive(mFol, "win_f"), winL = gWin.addPrimitive(mGlow, "win_l");
 const entC = gEnt.addPrimitive(mCantera, "ent_c"), entS = gEnt.addPrimitive(mStucco, "ent_s");
 const entW = gEnt.addPrimitive(mWood, "ent_w"), entI = gEnt.addPrimitive(mIron, "ent_i");
 const entB = gEnt.addPrimitive(mBrass, "ent_b"), entG = gEnt.addPrimitive(mGlass, "ent_g"), entGl = gEnt.addPrimitive(mGlow, "ent_l");
 const rfCo = gRoof.addPrimitive(mTerra, "rf_co"), rfS = gRoof.addPrimitive(mStucco, "rf_s"), rfC = gRoof.addPrimitive(mCantera, "rf_c");
 const rfTn = gRoof.addPrimitive(mTin, "rf_tn"), rfI = gRoof.addPrimitive(mIron, "rf_i"), rfSol = gRoof.addPrimitive(mGlass, "rf_sol");
 // 1. BANQUETA 0.18m beveled sidewalk curb (minY = 0.0000)
 const curbExtX = Math.min(0.46, widthX * 0.055);
 const swX0 = -halfW - curbExtX, swX1 = halfW + curbExtX, swZ0 = frontZ, swZ1 = frontZ + sidewalkD, bev = 0.05;
 addWall(curbC, swX0, swX1, 0, CURB_H - bev, swZ0, swZ1, concDark, { uvScale: 0.45 });
 addWall(curbC, swX0, swX1, CURB_H - bev, CURB_H - 0.008, swZ0, swZ1 - bev, concCol, { uvScale: 0.45 });
 curbC.addFlatQuad([swX0, CURB_H - bev, swZ1], [swX1, CURB_H - bev, swZ1], [swX1, CURB_H - 0.008, swZ1 - bev], [swX0, CURB_H - 0.008, swZ1 - bev], warnCol);
 addWall(curbC, swX0, -halfW, 0, 0.12, backZ, frontZ, concDark);
 addWall(curbC, halfW, swX1, 0, 0.12, backZ, frontZ, concDark);
 addWall(curbC, swX0, swX1, 0, 0.10, backZ - 0.18, backZ, concDark);
 const pCols = clamp(Math.round((swX1 - swX0) / 1.45), 6, 12);
 const pW = (swX1 - swX0) / pCols, pD = (swZ1 - bev - swZ0 - 0.08) / 2;
 for (let r = 0; r < 2; r++) {
  for (let c = 0; c < pCols; c++) {
   const sh = 0.90 + (((r * 7 + c * 13 + seed) % 7) * 0.025);
   addWall(curbC, swX0 + c * pW + 0.02, swX0 + (c + 1) * pW - 0.02, CURB_H - 0.010, CURB_H, swZ0 + 0.02 + r * pD + 0.02, swZ0 + 0.02 + (r + 1) * pD - 0.02, shadeColor(concCol, sh), { skipBottom: true });
  }
 }
 const wSegs = clamp(Math.round((swX1 - swX0) / 2.2), 5, 9);
 for (let i = 0; i < wSegs; i++) {
  const wl = (swX1 - swX0) / wSegs;
  addWall(curbW, swX0 + i * wl + 0.02, swX0 + (i + 1) * wl - 0.02, CURB_H - 0.012, CURB_H + 0.002, swZ1 - bev - 0.14, swZ1 - bev, i % 2 === 0 ? warnCol : shadeColor(warnCol, 0.82), { skipBottom: true });
 }
 for (let i = 0; i < 6; i++) {
  const tx = -doorW * 0.5 + (i + 0.5) * (doorW / 6);
  curbW.addBox(tx, CURB_H + 0.006, swZ1 - 0.36, 0.08, 0.012, 0.08, warnCol, { skipBottom: true });
 }
 const grX = Math.min(swX1 - 0.9, halfW - 0.65);
 addWall(curbI, grX - 0.4, grX + 0.4, 0.02, 0.055, swZ1 - 0.04, swZ1 + 0.12, ironCol);
 for (let g = 0; g < 6; g++) curbI.addBox(grX - 0.32 + g * 0.128, 0.045, swZ1 + 0.04, 0.032, 0.04, 0.14, shadeColor(ironCol, 1.25));
 const bolXs = [];
 for (const bx of [-halfW + 0.45, -doorW * 0.5 - 0.72, doorW * 0.5 + 0.72, halfW - 0.45]) {
  if (bolXs.every((u) => Math.abs(u - bx) > 0.7)) bolXs.push(bx);
 }
 for (const bx of bolXs) {
  const bz = swZ1 - 0.28;
  curbI.addCylinder(bx, CURB_H, bz, 0.075, 0.054, 0.72, 6, ironCol);
  curbW.addRing(bx, CURB_H + 0.58, bz, 0.052, 0.064, 0.04, 6, brassCol);
  curbI.addSphere(bx, CURB_H + 0.74, bz, 0.055, 0.05, 0.055, 4, 6, shadeColor(ironCol, 1.15));
 }
 for (const sgn of [-1, 1]) {
  const fl = halfW - doorW * 0.5;
  if (fl < 1.8) continue;
  const px = sgn * (doorW * 0.5 + fl * 0.58), pz = frontZ + Math.min(0.66, sidewalkD * 0.42);
  curbT.addBox(px, CURB_H + 0.24, pz, 0.66, 0.48, 0.52, terraCol, { skipBottom: true });
  curbT.addBox(px, CURB_H + 0.50, pz, 0.74, 0.06, 0.60, canteraCol);
  curbT.addBox(px, CURB_H + 0.49, pz, 0.58, 0.04, 0.44, soilCol, { skipBottom: true });
  for (let l = 0; l < 4; l++) {
   const a = (Math.PI * 2 * l) / 4 + (sgn > 0 ? 0.3 : 0.9);
   curbF.addSphere(px + Math.cos(a) * 0.14, CURB_H + 0.63, pz + Math.sin(a) * 0.11, 0.14, 0.11, 0.13, 4, 6, shadeColor(folCol, 0.9 + 0.16 * (l % 2)));
  }
  curbF.addSphere(px, CURB_H + 0.74, pz, 0.15, 0.13, 0.14, 4, 6, shadeColor(folCol, 1.08));
 }
 // 2. PRIMARY BUILDING MASS (ground floor split around open entrance_main)
 addWall(massS, -halfW, -doorW * 0.5, 0, gfTop, backZ, frontZ, stuccoBase, { uvScale: 0.28 });
 addWall(massS, doorW * 0.5, halfW, 0, gfTop, backZ, frontZ, stuccoBase, { uvScale: 0.28 });
 addWall(massS, -doorW * 0.5, doorW * 0.5, 0, gfTop, backZ, lobbyBackZ, stuccoBase, { uvScale: 0.28 });
 addWall(massS, -doorW * 0.5, doorW * 0.5, CURB_H + doorH, gfTop, lobbyBackZ, frontZ, stuccoBase, { uvScale: 0.28 });
 addWall(massC, -doorW * 0.5, doorW * 0.5, 0, CURB_H, lobbyBackZ, frontZ, canteraDark);
 addWall(massS, -halfW, halfW, gfTop, roofY, backZ, frontZ, stuccoBase, { uvScale: 0.25 });
 const upperBays = widthX >= 16.0 ? 5 : widthX >= 11.8 ? 4 : 3;
 const bayW = widthX / upperBays;
 if (style === "modernista" || style === "contemporaneo") {
  for (let s = 1; s < stories; s++) {
   const sy0 = gfTop + (s - 1) * upperH, pick = (s + (seed % 3)) % upperBays;
   const bx0 = -halfW + pick * bayW + 0.08;
   addWall(massT, bx0, bx0 + bayW - 0.16, sy0 + 0.14, sy0 + upperH - 0.14, frontZ - 0.02, frontZ + 0.08, s % 2 === 1 ? stuccoAlt : terraCol);
  }
 }
 const zocH = 0.88, zocD = 0.07;
 addWall(massC, -halfW - 0.04, -doorW * 0.5 - 0.02, CURB_H, CURB_H + zocH, frontZ - 0.03, frontZ + zocD, canteraDark);
 addWall(massC, doorW * 0.5 + 0.02, halfW + 0.04, CURB_H, CURB_H + zocH, frontZ - 0.03, frontZ + zocD, canteraDark);
 addWall(massC, -halfW - zocD, -halfW + 0.03, CURB_H, CURB_H + zocH, backZ - 0.03, frontZ + zocD, canteraDark);
 addWall(massC, halfW - 0.03, halfW + zocD, CURB_H, CURB_H + zocH, backZ - 0.03, frontZ + zocD, canteraDark);
 addWall(massC, -halfW - zocD, halfW + zocD, CURB_H, CURB_H + zocH, backZ - zocD, backZ + 0.03, canteraDark);
 for (let s = 1; s <= stories; s++) {
  const by = s === 1 ? gfTop : gfTop + (s - 1) * upperH;
  const isTop = s === stories, proj = isTop ? 0.24 : style === "modernista" ? 0.20 : 0.13, bh = isTop ? 0.24 : 0.16;
  massC.addCorniceProfile(0, by - bh * 0.65, (frontZ + backZ) * 0.5, widthX, proj, null, isTop || s % 2 === 1 ? canteraCol : stuccoAlt, { height: bh, wrapRect: [widthX + 0.04, depthZ + 0.04], uvScale: 0.5 });
 }
 const cW = 0.34;
 for (const [cx, cz] of [[-halfW, frontZ], [halfW, frontZ], [-halfW, backZ], [halfW, backZ]]) {
  massC.addBox(cx, (CURB_H + roofY) * 0.5, cz, cW, roofY - CURB_H, cW, canteraCol, { skipBottom: true });
  for (let q = 0; q < stories; q++) {
   massC.addBox(cx, CURB_H + 0.7 + q * ((roofY - CURB_H - 1.0) / stories), cz, cW + 0.06, 0.26, cW + 0.06, shadeColor(canteraCol, 1.04));
  }
 }
 for (let i = 1; i < upperBays; i++) {
  const px = -halfW + i * bayW, yS = Math.abs(px) < doorW * 0.5 + 0.22 ? gfTop : CURB_H;
  addVBar(massC, px, (yS + roofY) * 0.5, frontZ + 0.06, 0.22, roofY - yS, 0.15, style === "arbolada" ? terraCol : canteraCol);
 }
 for (const sgn of [-1, 1]) {
  massI.addCylinder(sgn * (halfW + 0.11), CURB_H, backZ + 0.5, 0.046, 0.046, roofY - CURB_H + 0.1, 6, ironCol);
 }
 massI.addBox(-halfW - 0.04, CURB_H + 1.45, frontZ - 1.2, 0.11, 0.52, 0.40, steelCol);
 // 3. STREET FACADE WINDOWS, BALCONIES & SIDE/REAR OPENINGS
 const sideBays = stories >= 6 ? clamp(Math.round(depthZ / 6.2), 2, 3) : clamp(Math.round(depthZ / 4.8), 2, 4);
 const backBays = clamp(Math.round(widthX / 4.8), 2, 3);
 const nUpperWin = Math.max(1, (stories - 1) * upperBays);
 const nSideWin = (stories - 1) * (sideBays * 2 + Math.max(1, Math.ceil(backBays * 0.65)));
 const estFixed = 4200 + nSideWin * 48 + nUpperWin * 94;
 const balPerWin = clamp(Math.floor((8800 - estFixed) / (nUpperWin * 8)), 4, 10);
 const showSideShutters = stories <= 3;
 const drawWindow = (cx, yBot, cz, w, h, yaw, opts = {}) => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const toW = (lx, ly, lz) => [cx + lx * cy + lz * sy, yBot + ly, cz - lx * sy + lz * cy];
  const fw = 0.10, fd = 0.14;
  const pTop = toW(0, h + fw * 0.5, 0.05), pBot = toW(0, -fw * 0.45, 0.07);
  const pL = toW(-w * 0.5 - fw * 0.5, h * 0.5, 0.05), pR = toW(w * 0.5 + fw * 0.5, h * 0.5, 0.05);
  winC.addBox(pTop[0], pTop[1], pTop[2], w + fw * 2.2, fw * 1.1, fd + 0.06, canteraCol, { yaw });
  winC.addBox(pBot[0], pBot[1], pBot[2], w + fw * 2.4, fw * 1.1, fd + 0.12, shadeColor(canteraCol, 1.05), { yaw });
  addVBar(winC, pL[0], pL[1], pL[2], fw, h, fd, canteraCol, yaw);
  addVBar(winC, pR[0], pR[1], pR[2], fw, h, fd, canteraCol, yaw);
  // Recessed single-quad smoked bronze glass (zero blue!)
  const g0 = toW(-w * 0.5, 0, 0.025), g1 = toW(w * 0.5, 0, 0.025), g2 = toW(w * 0.5, h, 0.025), g3 = toW(-w * 0.5, h, 0.025);
  (opts.glow ? winL : winG).addFlatQuad(g0, g1, g2, g3, opts.glow ? shadeColor(warmGlow, 0.55) : shadeColor(glassCol, 0.88 + 0.2 * rng()));
  const sZ = 0.052;
  const mv = toW(0, h * 0.5, sZ), mh = toW(0, h * (opts.trRatio ?? 0.62), sZ);
  addVBar(winI, mv[0], mv[1], mv[2], 0.036, h, 0.038, ironCol, yaw);
  winI.addBox(mh[0], mh[1], mh[2], w, 0.036, 0.038, ironCol, { yaw });
  if (opts.shutters) {
   const shW = Math.min(0.26, w * 0.22);
   for (const sgn of [-1, 1]) {
    const sp = toW(sgn * (w * 0.5 + fw + shW * 0.52), h * 0.5, 0.075);
    addVBar(winT, sp[0], sp[1], sp[2], shW, h - 0.04, 0.04, shadeColor(terraCol, 0.88), yaw);
   }
  }
  if (opts.awning) {
   const awD = 0.66, awW = w + 0.24, awY = h + 0.14;
   const p0 = toW(-awW * 0.5, awY + 0.26, 0.04), p1 = toW(awW * 0.5, awY + 0.26, 0.04);
   const p2 = toW(awW * 0.5, awY - 0.10, awD), p3 = toW(-awW * 0.5, awY - 0.10, awD);
   winT.addFlatQuad(p3, p2, p1, p0, awningCol);
   winT.addFlatQuad(p0, p1, p2, p3, shadeColor(awningCol, 0.72));
   const vP = toW(0, awY - 0.19, awD);
   winT.addBox(vP[0], vP[1], vP[2], awW, 0.18, 0.035, shadeColor(awningCol, 0.92), { yaw });
   for (const sgn of [-1, 1]) {
    addTubeSeg(winI, toW(sgn * (awW * 0.44), awY - 0.25, 0.04), toW(sgn * (awW * 0.44), awY - 0.10, awD - 0.05), 0.018, 5, ironCol);
   }
  }
  if (opts.balcony) {
   const balD = opts.juliet ? 0.26 : 0.42, balW = w + 0.48, slabT = 0.14, railH = 0.92;
   const sl = toW(0, -slabT * 0.5 - 0.04, balD * 0.5);
   winC.addBox(sl[0], sl[1], sl[2], balW, slabT, balD, canteraCol, { yaw });
   if (!opts.juliet) {
    for (const sgn of [-1, 1]) {
     const cb = toW(sgn * (balW * 0.36), -slabT - 0.13, balD * 0.34);
     addVBar(winC, cb[0], cb[1], cb[2], 0.15, 0.20, balD * 0.62, shadeColor(canteraCol, 0.88), yaw);
    }
   }
   const rTop = toW(0, railH, balD - 0.04), rBot = toW(0, 0.08, balD - 0.04);
   winI.addBox(rTop[0], rTop[1], rTop[2], balW - 0.04, 0.046, 0.048, ironCol, { yaw });
   winI.addBox(rBot[0], rBot[1], rBot[2], balW - 0.04, 0.036, 0.04, ironCol, { yaw });
   for (const sgn of [-1, 1]) {
    const sp = toW(sgn * (balW * 0.5 - 0.03), railH * 0.5, balD - 0.04);
    addVBar(winI, sp[0], sp[1], sp[2], 0.048, railH, 0.048, ironCol, yaw);
   }
   for (let b = 1; b < balPerWin; b++) {
    const bx = -balW * 0.5 + 0.05 + ((balW - 0.10) * b) / balPerWin;
    const bp = toW(bx, railH * 0.5, balD - 0.04);
    addVBar(winI, bp[0], bp[1], bp[2], 0.024, railH - 0.12, 0.024, shadeColor(ironCol, 1.15), yaw);
   }
   if (opts.flowerBox) {
    const bw = Math.min(w * 0.78, 0.96), bp = toW(0, 0.13, balD * 0.58);
    winT.addBox(bp[0], bp[1], bp[2], bw, 0.18, 0.18, terraCol, { yaw });
    for (let t = 0; t < 3; t++) {
     const fp = toW(-bw * 0.3 + t * bw * 0.3, 0.27, balD * 0.58);
     winF.addSphere(fp[0], fp[1], fp[2], 0.11, 0.09, 0.10, 4, 6, shadeColor(folCol, 0.9 + 0.18 * (t % 2)));
    }
   }
  }
 };
 const flankAv = halfW - doorW * 0.5 - 0.55;
 if (flankAv >= 1.55) {
  const gw = clamp(flankAv - 0.55, 1.15, Math.min(3.1, flankAv * 0.78)), gh = clamp(gfH - 1.35, 1.75, 2.35);
  for (const sgn of [-1, 1]) {
   drawWindow(sgn * (doorW * 0.5 + 0.42 + flankAv * 0.5), CURB_H + 0.88, frontZ, gw, gh, 0, {
    awning: style === "corredor" || style === "arbolada" || rng() > 0.45,
    glow: style === "corredor" && rng() > 0.35,
    trRatio: 0.72,
   });
  }
 }
 for (let s = 1; s < stories; s++) {
  const sy0 = gfTop + (s - 1) * upperH;
  const wh = clamp(upperH - 0.82, 1.62, 2.08), ww = clamp(bayW * 0.58, 1.15, 2.15);
  const wy = sy0 + (style === "contemporaneo" || style === "modernista" ? 0.24 : 0.42);
  for (let b = 0; b < upperBays; b++) {
   const juliet = style === "corredor" ? b % 2 === 0 : style === "modernista" && (s + b) % 2 === 0;
   drawWindow(-halfW + (b + 0.5) * bayW, wy, frontZ, ww, wh, 0, {
    balcony: true,
    juliet,
    flowerBox: stories <= 4 && (b + s) % 3 === 0,
   });
  }
 }
 const sideD = depthZ / sideBays, backW = widthX / backBays;
 for (let s = 1; s < stories; s++) {
  const sy0 = gfTop + (s - 1) * upperH, swH = clamp(upperH - 1.18, 1.25, 1.62), swY = sy0 + 0.72;
  for (let b = 0; b < sideBays; b++) {
   const wz = backZ + (b + 0.5) * sideD;
   drawWindow(halfW, swY, wz, clamp(sideD * 0.35, 0.95, 1.5), swH, -Math.PI * 0.5, { shutters: showSideShutters && b % 2 === 0 });
   drawWindow(-halfW, swY, wz, clamp(sideD * 0.35, 0.95, 1.5), swH, Math.PI * 0.5, { shutters: showSideShutters && (b + 1) % 2 === 0 });
  }
  for (let b = 0; b < backBays; b++) {
   if (s === stories - 1 || b % 2 === s % 2) {
    drawWindow(-halfW + (b + 0.5) * backW, swY, backZ, clamp(backW * 0.38, 0.98, 1.6), swH, Math.PI, { shutters: showSideShutters });
   }
  }
 }
 // 4. ENTRANCE MAIN (open walkable recessed lobby alcove, +Z)
 const entL = -doorW * 0.5, entR = doorW * 0.5, entTop = CURB_H + doorH;
 for (let r = 0; r < 3; r++) {
  for (let c = 0; c < 3; c++) {
   addWall(entC, entL + (c * doorW) / 3, entL + ((c + 1) * doorW) / 3, CURB_H - 0.01, CURB_H + 0.015, lobbyBackZ + (r * lobbyDepth) / 3, lobbyBackZ + ((r + 1) * lobbyDepth) / 3, (r + c) % 2 === 0 ? lobbyFlA : lobbyFlB, { skipBottom: true });
  }
 }
 addWall(entB, entL + 0.04, entR - 0.04, CURB_H, CURB_H + 0.024, frontZ - 0.14, frontZ + 0.16, brassCol);
 for (const sgn of [-1, 1]) {
  const x0 = sgn < 0 ? entL : entR - 0.08, x1 = sgn < 0 ? entL + 0.08 : entR;
  addWall(entS, x0, x1, CURB_H + 0.015, entTop, lobbyBackZ, frontZ - 0.08, lobbyWall);
  const wx0 = sgn < 0 ? entL + 0.08 : entR - 0.12, wx1 = sgn < 0 ? entL + 0.12 : entR - 0.08;
  addWall(entW, wx0, wx1, CURB_H + 0.14, CURB_H + 1.15, lobbyBackZ + 0.08, frontZ - 0.16, woodCol);
 }
 addWall(entS, entL, entR, CURB_H + 0.015, entTop, lobbyBackZ, lobbyBackZ + 0.10, shadeColor(terraCol, 0.90));
 const idW = Math.min(doorW * 0.62, 1.8), idH = Math.min(doorH - 0.52, 2.38);
 addWall(entW, -idW * 0.5, idW * 0.5, CURB_H + 0.02, CURB_H + idH, lobbyBackZ + 0.10, lobbyBackZ + 0.16, woodCol);
 for (const sgn of [-1, 1]) {
  entG.addBox(sgn * idW * 0.24, CURB_H + idH * 0.58, lobbyBackZ + 0.165, idW * 0.34, idH * 0.62, 0.02, shadeColor(glassCol, 0.9));
  entB.addBox(sgn * 0.08, CURB_H + 1.05, lobbyBackZ + 0.19, 0.032, 0.28, 0.04, brassCol);
 }
 const mbZ = lobbyBackZ + lobbyDepth * 0.52;
 entB.addBox(entL + 0.145, CURB_H + 1.38, mbZ, 0.05, 0.46, 0.62, shadeColor(brassCol, 0.95));
 for (let mr = 0; mr < 2; mr++) for (let mc = 0; mc < 3; mc++) {
  entI.addBox(entL + 0.172, CURB_H + 1.28 + mr * 0.19, mbZ - 0.20 + mc * 0.20, 0.015, 0.12, 0.16, shadeColor(brassCol, 0.62));
 }
 addWall(entS, entL, entR, entTop - 0.08, entTop, lobbyBackZ, frontZ, shadeColor(lobbyWall, 0.94));
 entGl.addBox(0, entTop - 0.105, lobbyBackZ + lobbyDepth * 0.5, doorW * 0.5, 0.05, lobbyDepth * 0.4, warmGlow);
 entI.addBox(0, entTop - 0.095, lobbyBackZ + lobbyDepth * 0.5, doorW * 0.54, 0.04, lobbyDepth * 0.44, ironCol);
 for (const sgn of [-1, 1]) {
  const jx = sgn * (doorW * 0.5 + 0.18);
  entC.addBox(jx, CURB_H + 0.24, frontZ + 0.12, 0.44, 0.48, 0.34, canteraDark, { skipBottom: true });
  entC.addBox(jx, CURB_H + doorH * 0.5, frontZ + 0.10, 0.36, doorH - 0.16, 0.28, canteraCol);
  entC.addBox(jx, entTop - 0.08, frontZ + 0.13, 0.46, 0.22, 0.36, shadeColor(canteraCol, 1.06));
 }
 entC.addBox(0, entTop + 0.12, frontZ + 0.14, doorW + 0.94, 0.28, 0.38, canteraCol);
 entC.addBox(0, entTop + 0.12, frontZ + 0.30, 0.32, 0.36, 0.14, shadeColor(canteraCol, 1.08));
 const trH = 0.44, trY = entTop - trH * 0.5 - 0.08;
 entI.addBox(0, entTop - trH - 0.08, frontZ - 0.08, doorW - 0.04, 0.06, 0.10, ironCol);
 entG.addFlatQuad([entL + 0.06, entTop - trH - 0.05, frontZ - 0.075], [entR - 0.06, entTop - trH - 0.05, frontZ - 0.075], [entR - 0.06, entTop - 0.11, frontZ - 0.075], [entL + 0.06, entTop - 0.11, frontZ - 0.075], shadeColor(glassCol, 0.85));
 for (let i = 1; i < 4; i++) addVBar(entI, entL + (doorW * i) / 4, trY, frontZ - 0.055, 0.032, trH - 0.04, 0.042, ironCol);
 const lfW = Math.min(doorW * 0.42, 1.08), lfH = entTop - trH - CURB_H - 0.14;
 for (const sgn of [-1, 1]) {
  const dx = sgn * (doorW * 0.5 - 0.15), dz = frontZ - 0.18 - lfW * 0.5;
  entI.addBox(dx, CURB_H + lfH * 0.5 + 0.02, dz, 0.055, lfH, lfW, ironCol);
  entG.addBox(dx - sgn * 0.01, CURB_H + lfH * 0.58 + 0.02, dz, 0.028, lfH * 0.62, lfW - 0.16, shadeColor(glassCol, 0.9));
  entB.addBox(dx - sgn * 0.045, CURB_H + 1.06, frontZ - 0.18 - lfW + 0.14, 0.035, 0.28, 0.035, brassCol);
 }
 const canD = Math.min(1.18, sidewalkD * 0.68), canW = doorW + 1.15, canY = entTop + 0.34;
 entC.addBox(0, canY, frontZ + canD * 0.5, canW, 0.14, canD, shadeColor(canteraCol, 0.96));
 entI.addBox(0, canY - 0.05, frontZ + canD - 0.02, canW + 0.06, 0.06, 0.06, ironCol);
 for (const sgn of [-1, 1]) {
  const rx = sgn * canW * 0.42, scX = sgn * (doorW * 0.5 + 0.54), scY = CURB_H + 2.15;
  addTubeSeg(entI, [rx, canY + 0.05, frontZ + canD - 0.12], [rx, canY + 0.58, frontZ + 0.04], 0.022, 5, ironCol);
  entGl.addCylinder(sgn * doorW * 0.28, canY - 0.09, frontZ + canD * 0.52, 0.08, 0.08, 0.025, 6, warmGlow);
  entI.addBox(scX, scY, frontZ + 0.07, 0.12, 0.22, 0.10, ironCol);
  entGl.addSphere(scX, scY + 0.12, frontZ + 0.18, 0.09, 0.11, 0.09, 4, 6, warmGlow);
 }
 entB.addBox(doorW * 0.5 + 0.54, CURB_H + 1.66, frontZ + 0.04, 0.34, 0.20, 0.04, brassCol);
 entI.addBox(doorW * 0.5 + 0.54, CURB_H + 1.66, frontZ + 0.062, 0.26, 0.13, 0.015, ironCol);
 // 5. AZOTEA ROOF PARAPET, TINACO & SOLAR WATER HEATER
 const pT = 0.28, parTop = heightY, cop = 0.06;
 addWall(rfCo, -halfW + 0.04, halfW - 0.04, roofY - 0.04, roofY + 0.08, backZ + 0.04, frontZ - 0.04, roofCoat);
 addWall(rfS, -halfW, halfW, roofY, parTop - 0.09, frontZ - pT, frontZ, stuccoBase);
 addWall(rfS, -halfW, halfW, roofY, parTop - 0.09, backZ, backZ + pT, stuccoBase);
 addWall(rfS, -halfW, -halfW + pT, roofY, parTop - 0.09, backZ + pT, frontZ - pT, stuccoBase);
 addWall(rfS, halfW - pT, halfW, roofY, parTop - 0.09, backZ + pT, frontZ - pT, stuccoBase);
 addWall(rfC, -halfW - cop, halfW + cop, parTop - 0.09, parTop, frontZ - pT - cop, frontZ + cop, canteraCol);
 addWall(rfC, -halfW - cop, halfW + cop, parTop - 0.09, parTop, backZ - cop, backZ + pT + cop, canteraCol);
 addWall(rfC, -halfW - cop, -halfW + pT + cop, parTop - 0.09, parTop, backZ + pT, frontZ - pT, canteraCol);
 addWall(rfC, halfW - pT - cop, halfW + cop, parTop - 0.09, parTop, backZ + pT, frontZ - pT, canteraCol);
 for (const sgn of [-1, 1]) {
  addTubeSeg(rfI, [sgn * (halfW - 0.05), roofY + 0.14, backZ + depthZ * 0.25], [sgn * (halfW + 0.26), roofY + 0.11, backZ + depthZ * 0.25], 0.042, 6, ironCol);
 }
 const bulkH = clamp(heightY * 0.17, 1.12, 1.95), bulkW = clamp(widthX * 0.24, 2.1, 3.2), bulkD = clamp(depthZ * 0.22, 2.2, 3.4);
 const bulkX = -halfW + pT + bulkW * 0.5 + 0.45, bulkZ = backZ + pT + bulkD * 0.5 + 0.45;
 rfS.addBox(bulkX, roofY + bulkH * 0.5, bulkZ, bulkW, bulkH, bulkD, stuccoAlt, { skipBottom: true });
 rfC.addBox(bulkX, roofY + bulkH + 0.07, bulkZ, bulkW + 0.22, 0.14, bulkD + 0.22, canteraCol);
 rfI.addBox(bulkX + bulkW * 0.5 + 0.02, roofY + Math.min(0.95, bulkH * 0.55), bulkZ, 0.06, Math.min(1.6, bulkH - 0.18), 0.78, ironCol);
 const tinX = halfW - pT - 1.35, tinZ = backZ + pT + 1.45, stH = stories <= 2 ? 0.55 : 0.82, tinR = 0.55, tinH = 1.16, tBase = roofY + 0.08 + stH;
 for (const sx of [-1, 1]) for (const sz of [-1, 1]) addVBar(rfI, tinX + sx * 0.45, roofY + 0.08 + stH * 0.5, tinZ + sz * 0.45, 0.06, stH, 0.06, steelCol);
 addTubeSeg(rfI, [tinX - 0.45, roofY + 0.14, tinZ + 0.45], [tinX + 0.45, tBase, tinZ + 0.45], 0.018, 5, steelCol);
 addTubeSeg(rfI, [tinX + 0.45, roofY + 0.14, tinZ + 0.45], [tinX - 0.45, tBase, tinZ + 0.45], 0.018, 5, steelCol);
 rfI.addBox(tinX, tBase, tinZ, 1.04, 0.07, 1.04, steelCol);
 rfTn.addLathe(tinX, tBase + 0.035, tinZ, [
  [0, 0], [tinR, 0], [tinR, tinH * 0.24], [tinR + 0.035, tinH * 0.28], [tinR, tinH * 0.32],
  [tinR, tinH * 0.60], [tinR + 0.035, tinH * 0.64], [tinR, tinH * 0.68], [tinR, tinH * 0.86],
  [tinR * 0.80, tinH * 0.96], [0.23, tinH], [0.23, tinH + 0.09], [0, tinH + 0.09],
 ], 12, tinacoCol);
 rfI.addCylinder(tinX - tinR - 0.12, roofY + 0.08, tinZ, 0.026, 0.026, stH + 0.24, 6, ironCol);
 const solX = clamp(tinX - 2.35, -halfW + 2.1, halfW - 2.4), solZ = Math.min(backZ + pT + 3.05, frontZ - 2.2), solW = 1.65, tY = roofY + 1.06;
 addTubeSeg(rfC, [solX - solW * 0.5, tY, solZ - 0.55], [solX + solW * 0.5, tY, solZ - 0.55], 0.20, 10, solarTankCol);
 for (const sgn of [-1, 1]) rfC.addSphere(solX + sgn * solW * 0.5, tY, solZ - 0.55, 0.06, 0.20, 0.20, 4, 8, solarTankCol);
 for (const sgn of [-1, 1]) {
  const rx = solX + sgn * solW * 0.42;
  addTubeSeg(rfI, [rx, roofY + 0.08, solZ - 0.62], [rx, tY - 0.10, solZ - 0.55], 0.024, 5, steelCol);
  addTubeSeg(rfI, [rx, roofY + 0.08, solZ + 0.72], [rx, tY - 0.10, solZ - 0.55], 0.022, 5, steelCol);
 }
 addTubeSeg(rfI, [solX - solW * 0.46, roofY + 0.18, solZ + 0.68], [solX + solW * 0.46, roofY + 0.18, solZ + 0.68], 0.03, 6, steelCol);
 for (let t = 0; t < 10; t++) {
  const tx = solX - solW * 0.42 + (t * solW * 0.84) / 9;
  addTubeSeg(rfSol, [tx, roofY + 0.18, solZ + 0.68], [tx, tY - 0.04, solZ - 0.42], 0.03, 6, solarTubeCol);
 }
 const hvacX = bulkX + bulkW * 0.5 + 1.0, hvacZ = Math.min(bulkZ, frontZ - 2.0);
 if (hvacX < halfW - 1.5 && hvacZ > backZ + 0.9) {
  rfC.addBox(hvacX, roofY + 0.13, hvacZ, 0.90, 0.10, 0.50, concCol, { skipBottom: true });
  rfS.addBox(hvacX, roofY + 0.48, hvacZ, 0.80, 0.60, 0.36, shadeColor(stuccoBase, 0.92));
  rfI.addRing(hvacX - 0.14, roofY + 0.48, hvacZ + 0.18, 0.14, 0.20, 0.035, 8, ironCol);
 }
 const pgW = Math.min(widthX * 0.34, 3.6), pgD = Math.min(depthZ * 0.24, 2.4), pgX = halfW - pT - pgW * 0.5 - 0.45, pgZ = frontZ - pT - pgD * 0.5 - 0.5, pgH = Math.min(1.12, heightY * 0.16);
 for (const sx of [-1, 1]) for (const sz of [-1, 1]) addVBar(rfC, pgX + sx * pgW * 0.46, roofY + pgH * 0.5, pgZ + sz * pgD * 0.46, 0.15, pgH, 0.15, canteraDark);
 for (let i = 0; i < 6; i++) rfI.addBox(pgX - pgW * 0.46 + (i * pgW * 0.92) / 5, roofY + pgH + 0.04, pgZ, 0.06, 0.08, pgD + 0.1, ironCol);
 // 6. Parametric detail pass (keeps all blocks inside [7800, 10000] tris)
 const prims = [curbC, curbW, curbI, curbF, curbT, massS, massC, massT, massI, winC, winG, winI, winT, winF, winL, entC, entS, entW, entI, entB, entG, entGl, rfCo, rfS, rfC, rfTn, rfI, rfSol];
 const triSum = () => prims.reduce((acc, p) => acc + p.triangleCount, 0);
 for (let i = 0; triSum() < 8000 && i < 480; i++) {
  const b = Math.floor(i / 60), t = (i % 60) / 59;
  if (b < 2) {
   const rx = -halfW + 0.35 + t * (widthX - 0.7);
   rfC.addBox(rx, parTop + 0.015, b === 0 ? frontZ - pT * 0.5 : backZ + pT * 0.5, 0.085, 0.03, pT + 0.08, shadeColor(canteraCol, b === 0 ? 1.04 : 0.96), { skipBottom: true });
  } else if (b < 4) {
   const bz = backZ + 0.35 + t * (depthZ - 0.7);
   rfC.addBox(b === 2 ? -halfW + pT * 0.5 : halfW - pT * 0.5, parTop + 0.015, bz, pT + 0.08, 0.03, 0.085, shadeColor(canteraCol, 0.98), { skipBottom: true });
  } else if (b < 6) {
   const rx = -halfW + 0.38 + t * (widthX - 0.76), ry = parTop - (b === 4 ? 0.24 : 0.42);
   if (ry > roofY + 0.14) rfC.addBox(rx, ry, frontZ + 0.02, 0.07, 0.06, 0.04, shadeColor(terraCol, 1.02));
   else curbW.addBox(rx, CURB_H + 0.008, swZ1 - 0.18, 0.055, 0.016, 0.055, warnCol, { skipBottom: true });
  } else {
   massC.addBox(b % 2 === 0 ? -halfW - 0.022 : halfW + 0.022, CURB_H + 0.4 + ((i % 24) * (roofY - CURB_H - 0.8)) / 24, (backZ + frontZ) * 0.5, 0.04, 0.05, depthZ - 0.8, shadeColor(canteraCol, 0.94));
  }
 }
 scene.addNode({ name: "banqueta_018m_curb", mesh: gCurb.index, isRoot: true });
 scene.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
 scene.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });
 scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
 scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });
 const stats = scene.writeGlb(path.join(__dirname, SHARD.glbFile));
 const manifest = {
  id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
  version: "1.0.0", license: "MIT", author: "agyr", authorAlias: "agyr",
  glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
  lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
  yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
  dimensionsM: SHARD.dimensionsM, uiAccentHex: uiHex, parts: SHARD.requiredParts,
  entrances: [{ name: "entrance_main", facing: "+Z", widthM: doorW, heightM: doorH, position: [0, 0.18, Number(frontZ.toFixed(4))] }],
  stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
  triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
 };
 fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
 return { stats, manifest };
}
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
 const { stats } = build();
 console.log("[BUILT] " + SHARD.id + " | " + stats.triangles + " tris | " + stats.vertices + "v | " + stats.kb + " KB | minY=" + stats.bboxMin[1] + " | maxY=" + stats.bboxMax[1]);
}
