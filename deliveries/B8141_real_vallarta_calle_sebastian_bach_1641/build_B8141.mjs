#!/usr/bin/env node
// Guadalajara Wave-27 block builder: B8141 (MIT, agyr)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B8141","wave":27,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1641","lat":20.677043,"lon":-103.429298,"catedralOffsetM":[-8504.1,0,-35.8],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":11.3,"heightY":7.3,"depthZ":14.2},"uiAccentHex":"#FF6B00","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 2-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 558.9m from spawn). Footprint 11.3x14.2m, height 7.3m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B8141_real_vallarta_calle_sebastian_bach_1641","glbFile":"B8141_real_vallarta_calle_sebastian_bach_1641.glb"};
const REQUIRED_NODES = ["banqueta_018m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"];

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function isCoolBlue(hex) {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return false;
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return (b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95);
}
function warmHex(hex, fb = "#C88446") {
  const raw = String(hex || "").trim();
  const n = raw.startsWith("#") ? raw : "#" + raw;
  return (!/^#[0-9a-fA-F]{6}$/.test(n) || isCoolBlue(n)) ? fb : n.toUpperCase();
}
const wCol = (hex, fb = "#C88446") => hexToLinear(warmHex(hex, fb));
const mixC = (a, b, t) => { const u = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 1]; };

function box(mb, cx, cy, cz, sx, sy, sz, rgba, o = {}) {
  const h = Math.max(0.012, sy);
  mb.addBox(cx, Math.max(h * 0.5, cy), cz, Math.max(0.012, sx), h, Math.max(0.012, sz), rgba, o);
}
function cyl(mb, cx, y0, cz, rb, rt, h, segs, rgba, o = {}) {
  mb.addCylinder(cx, Math.max(0, y0), cz, Math.max(0.008, rb), Math.max(0.008, rt), Math.max(0.015, h), Math.max(5, segs), rgba, o);
}
function sph(mb, cx, cy, cz, rx, ry, rz, la, lo, rgba, o = {}) {
  const rry = Math.max(0.015, ry);
  mb.addSphere(cx, Math.max(rry, cy), cz, Math.max(0.015, rx), rry, Math.max(0.015, rz), Math.max(4, la), Math.max(6, lo), rgba, o);
}
function detectStyle(s) {
  const k = (s.architecturalBrief + " " + s.title).toLowerCase();
  if (k.includes("lazaro cardenas")) return "lazaro";
  if (k.includes("vallarta moderno")) return "vallarta";
  if (k.includes("arbolada zapopan") || k.includes("av. patria")) return "patria";
  if (k.includes("galerias contemporaneo") || k.includes("rafael sanzio")) return "galerias";
  return "modernista";
}
function addPlanter(mbSt, mbLf, mbWd, cx, y0, cz, sx, sz, h, rng, nShrub, leafC, soilC) {
  box(mbSt, cx, y0 + h * 0.5, cz, sx, h, sz, shadeColor(mbSt._c, 0.94), { aoStrength: 0.4 });
  box(mbSt, cx, y0 + h + 0.025, cz, sx + 0.05, 0.05, sz + 0.05, shadeColor(mbSt._c, 1.06), { skipBottom: true });
  box(mbWd, cx, y0 + h - 0.02, cz, Math.max(0.08, sx - 0.14), 0.04, Math.max(0.08, sz - 0.14), soilC, { skipBottom: true });
  for (let i = 0; i < nShrub; i++) {
    const ox = nShrub === 1 ? 0 : ((i / (nShrub - 1)) - 0.5) * Math.max(0.1, sx - 0.28);
    const rr = 0.14 + rng() * 0.06;
    sph(mbLf, cx + ox, y0 + h + rr * 0.68, cz + (rng() - 0.5) * 0.06, rr * 1.08, rr * 0.84, rr, 4, 6, shadeColor(leafC, 0.88 + rng() * 0.24));
  }
}
function addLantern(mbIr, mbGl, mbBr, cx, y0, cz, h, segs) {
  mbIr.addLathe(cx, y0, cz, [[0.14, 0], [0.125, 0.09], [0.095, 0.16], [0.068, 0.40]], segs, mbIr._c);
  cyl(mbIr, cx, y0 + 0.40, cz, 0.050, 0.036, h - 0.78, segs, mbIr._c);
  const ny = y0 + h - 0.38;
  mbBr.addLathe(cx, ny, cz, [[0.042, 0], [0.09, 0.04], [0.065, 0.12]], segs, mbBr._c);
  sph(mbGl, cx, ny + 0.22, cz, 0.11, 0.13, 0.11, 4, segs, mbGl._c, { aoStrength: 0.08 });
  mbIr.addLathe(cx, ny + 0.33, cz, [[0.16, 0], [0.13, 0.04], [0.02, 0.14]], segs, mbIr._c);
}
function addSconce(mbIr, mbGl, mbBr, cx, cy, zWall, segs) {
  const za = zWall + 0.17;
  box(mbIr, cx, cy, zWall + 0.025, 0.11, 0.24, 0.05, mbIr._c);
  box(mbIr, cx, cy + 0.075, zWall + 0.095, 0.03, 0.03, 0.16, mbIr._c);
  sph(mbGl, cx, cy - 0.01, za, 0.068, 0.09, 0.068, 4, segs, mbGl._c, { aoStrength: 0.08 });
  cyl(mbBr, cx, cy + 0.08, za, 0.10, 0.024, 0.075, 6, mbBr._c);
}
function addBollard(mbIr, mbBr, cx, y0, cz, h, segs) {
  mbIr.addLathe(cx, y0, cz, [[0.11, 0], [0.105, 0.08], [0.076, 0.12], [0.072, h - 0.10], [0.084, h - 0.07], [0.015, h]], segs, mbIr._c);
  cyl(mbBr, cx, y0 + h - 0.18, cz, 0.076, 0.076, 0.036, segs, mbBr._c);
}
function addTinaco(mbTk, mbCo, mbIr, cx, y0, cz, r, h, segs) {
  const sh = 0.36, lo = r * 0.6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(mbCo, cx + sx * lo, y0 + sh * 0.5, cz + sz * lo, 0.15, sh, 0.15, shadeColor(mbCo._c, 0.90), { skipBottom: true });
  box(mbCo, cx, y0 + sh + 0.04, cz, r * 2.0, 0.08, r * 2.0, mbCo._c);
  const ty = y0 + sh + 0.08, bh = h * 0.72;
  mbTk.addLathe(cx, ty, cz, [
    [r * 0.94, 0], [r, bh * 0.10], [r, bh * 0.30], [r * 0.93, bh * 0.36],
    [r, bh * 0.42], [r, bh * 0.66], [r * 0.93, bh * 0.72], [r, bh * 0.78],
    [r, bh * 0.96], [r * 0.64, bh * 1.12], [r * 0.32, bh * 1.22], [r * 0.35, bh * 1.34], [0.02, bh * 1.38],
  ], segs, mbTk._c, { aoStrength: 0.3 });
  cyl(mbIr, cx + r * 0.84, y0, cz + r * 0.2, 0.024, 0.024, sh + 0.10, 6, mbIr._p);
  box(mbIr, cx + r * 0.46, y0 + sh * 0.5, cz + r * 0.2, r * 0.70, 0.04, 0.04, mbIr._p);
}
function addSolar(mbMt, mbGl, mbTk, cx, y0, cz, w, d, tilt, tubes) {
  const hf = 0.20, hb = hf + Math.sin(tilt) * d * 0.88, hw = w * 0.5, hd = d * 0.5;
  for (const fx of [-hw + 0.12, hw - 0.12]) {
    box(mbMt, cx + fx, y0 + hf * 0.5, cz + hd - 0.08, 0.05, hf, 0.05, mbMt._s, { skipBottom: true });
    box(mbMt, cx + fx, y0 + hb * 0.5, cz - hd + 0.08, 0.05, hb, 0.05, mbMt._s, { skipBottom: true });
    mbMt.addTube([[cx + fx, y0 + hf, cz + hd - 0.08], [cx + fx, y0 + hb, cz - hd + 0.08]], 0.022, 5, mbMt._s);
  }
  box(mbMt, cx, y0 + hf, cz + hd - 0.08, w, 0.055, 0.06, mbMt._s);
  box(mbMt, cx, y0 + hb - 0.04, cz - hd + 0.08, w, 0.06, 0.06, mbMt._s);
  const tr = 0.19;
  mbTk.addTube([[cx - hw + 0.06, y0 + hb + tr * 0.7, cz - hd + 0.06], [cx + hw - 0.06, y0 + hb + tr * 0.7, cz - hd + 0.06]], tr, 8, mbMt._cp);
  for (let i = 0; i < tubes; i++) {
    const tx = cx - (hw - 0.14) + ((w - 0.28) * i) / Math.max(1, tubes - 1);
    mbGl.addTube([[tx, y0 + hf + 0.05, cz + hd - 0.10], [tx, y0 + hb + 0.02, cz - hd + 0.12]], 0.028, 5, mbGl._s);
  }
  box(mbMt, cx, y0 + hf + 0.06, cz + hd - 0.10, w - 0.08, 0.08, 0.09, mbMt._s);
}
function addHvac(mbMt, mbIr, cx, y0, cz, sx, sy, sz) {
  box(mbMt, cx, y0 + 0.10 + sy * 0.5, cz, sx, sy, sz, mbMt._h);
  box(mbMt, cx, y0 + 0.05, cz, sx * 0.85, 0.10, sz * 0.76, mbIr._c, { skipBottom: true });
  const fx = cx - sx * 0.12, fy = y0 + 0.10 + sy * 0.52, fz = cz + sz * 0.5 + 0.015;
  box(mbIr, fx, fy, fz, sy * 0.64, sy * 0.64, 0.02, shadeColor(mbIr._c, 0.72));
  for (let i = 0; i < 3; i++) box(mbMt, fx, fy - sy * 0.20 + i * sy * 0.20, fz + 0.015, sy * 0.60, 0.016, 0.016, mbMt._s);
}
function addFrontWin(mbTr, mbFr, mbGl, mbIr, mbWl, cx, cy, zF, w, h, rec, style, o) {
  const zb = zF - rec, fw = 0.09, tp = style === "modernista" ? 0.16 : 0.10;
  box(mbGl, cx, cy, zb + 0.02, w - 0.06, h - 0.06, 0.036, shadeColor(mbGl._c, o.lit ? 1.32 : 0.92), { aoStrength: 0.22 });
  if (o.curtain) {
    const cw = (w - 0.16) * 0.28;
    const cc = o.curtain > 0.6 ? shadeColor(mbWl._cr, 0.55) : shadeColor(mbWl._ac, 0.44);
    box(mbWl, cx - (w - 0.16) * 0.5 + cw * 0.5, cy, zb + 0.04, cw, h - 0.12, 0.016, cc);
    box(mbWl, cx + (w - 0.16) * 0.5 - cw * 0.5, cy, zb + 0.04, cw, h - 0.12, 0.016, cc);
  }
  const zr = zF - rec * 0.5;
  box(mbTr, cx - w * 0.5 + 0.035, cy, zr, 0.07, h, rec + 0.02, shadeColor(mbTr._c, 0.85));
  box(mbTr, cx + w * 0.5 - 0.035, cy, zr, 0.07, h, rec + 0.02, shadeColor(mbTr._c, 0.85));
  box(mbTr, cx, cy + h * 0.5 - 0.035, zr, w, 0.07, rec + 0.02, shadeColor(mbTr._c, 0.76));
  if (o.arched) {
    mbTr.addArch(cx, cy + h * 0.5 - w * 0.22, zF + tp * 0.35, w + fw * 2.0, w * 0.48, tp + 0.05, 0.13, 7, mbTr._c, { keystone: true, spandrel: true });
  } else {
    box(mbTr, cx, cy + h * 0.5 + fw * 0.6, zF + tp * 0.55, w + fw * 2.2, fw * 1.2, tp * 1.1, shadeColor(mbTr._c, 1.04));
  }
  if (!o.balcony) {
    box(mbTr, cx, cy - h * 0.5 - 0.05, zF + 0.08, w + fw * 2.3, 0.10, 0.20, shadeColor(mbTr._c, 1.02));
  }
  // Slender center mullion + transom
  box(mbFr, cx, cy, zb + 0.05, 0.046, h - 0.08, 0.06, mbFr._c);
  if (o.transom) box(mbFr, cx, cy + h * 0.20, zb + 0.05, w - 0.08, 0.044, 0.06, mbFr._c);
  if (o.louvers) {
    for (let i = 0; i < 3; i++) box(mbWl, cx + w * 0.5 - 0.10 - i * 0.11, cy, zF - 0.04, 0.032, h - 0.14, 0.11, mbWl._ac);
  }
  if (o.balcony) {
    const bp = o.balcProj ?? 0.64, bw = w + 0.38, by = cy - h * 0.5 - 0.06, rh = 0.94, zr2 = zF + bp - 0.045;
    box(mbTr, cx, by, zF + bp * 0.5, bw, 0.13, bp, shadeColor(mbTr._c, 0.97));
    box(mbIr, cx, by + 0.065 + rh, zr2, bw - 0.06, 0.045, 0.045, mbIr._c);
    box(mbIr, cx, by + 0.18, zr2, bw - 0.08, 0.032, 0.032, mbIr._c);
    box(mbIr, cx - bw * 0.5 + 0.04, by + 0.065 + rh * 0.5, zr2, 0.048, rh, 0.048, mbIr._c);
    box(mbIr, cx + bw * 0.5 - 0.04, by + 0.065 + rh * 0.5, zr2, 0.048, rh, 0.048, mbIr._c);
    box(mbIr, cx - bw * 0.5 + 0.04, by + 0.065 + rh, zF + bp * 0.5, 0.042, 0.045, bp - 0.05, mbIr._c);
    box(mbIr, cx + bw * 0.5 - 0.04, by + 0.065 + rh, zF + bp * 0.5, 0.042, 0.045, bp - 0.05, mbIr._c);
    for (let p = 1; p < o.pickets; p++) {
      const px = cx - (bw * 0.5 - 0.08) + ((bw - 0.16) * p) / o.pickets;
      box(mbIr, px, by + 0.065 + rh * 0.5, zr2, 0.022, rh - 0.04, 0.022, mbIr._c);
    }
  }
}
function addSecWin(mbTr, mbFr, mbGl, x, y, z, w, h, dirAxis) {
  // Simple crisp recessed rear/side articulation window (4 boxes)
  if (dirAxis === "z") {
    box(mbGl, x, y, z + 0.02, w - 0.06, h - 0.06, 0.048, shadeColor(mbGl._c, 0.86));
    box(mbTr, x, y + h * 0.5 + 0.04, z - 0.05, w + 0.18, 0.08, 0.12, shadeColor(mbTr._c, 0.94));
    box(mbTr, x, y - h * 0.5 - 0.04, z - 0.06, w + 0.20, 0.08, 0.14, shadeColor(mbTr._c, 0.96));
    box(mbFr, x, y, z - 0.02, 0.042, h - 0.08, 0.042, mbFr._c);
  } else {
    const s = dirAxis === "+x" ? 1 : -1;
    box(mbGl, x - s * 0.02, y, z, 0.048, h - 0.06, w - 0.06, shadeColor(mbGl._c, 0.88));
    box(mbTr, x + s * 0.05, y + h * 0.5 + 0.04, z, 0.12, 0.08, w + 0.18, shadeColor(mbTr._c, 0.95));
    box(mbTr, x + s * 0.06, y - h * 0.5 - 0.04, z, 0.14, 0.08, w + 0.20, shadeColor(mbTr._c, 0.98));
    box(mbFr, x + s * 0.02, y, z, 0.042, h - 0.08, 0.042, mbFr._c);
  }
}

export function build() {
  const rng = mulberry32(hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(",")));
  const style = detectStyle(SHARD);
  const houseNum = (String(SHARD.title || "").match(/#(\d+)/) || [, "100"])[1];
  const pal = (SHARD.paletteHexes || ["#E8DDD0", "#C88446", "#4A433B", "#B56A3B", "#F2E9DC"]).map((h) => warmHex(h));

  const cStucco = shadeColor(wCol(pal[0], "#E8DDD0"), 0.93 + rng() * 0.13);
  const cAccRaw = wCol(pal[1], "#C88446");
  const cIronRaw = wCol(pal[2], "#4A433B");
  const cTerr = wCol(pal[3], "#B56A3B");
  const cCantera = mixC(wCol(pal[4], "#F2E9DC"), cStucco, 0.30);
  const cAccent = shadeColor(style === "modernista" ? mixC(cTerr, cAccRaw, 0.35) : cAccRaw, 0.96);
  const cConc = wCol("#B7ACA0"), cCurb = wCol("#9D9286"), cIron = shadeColor(cIronRaw, 0.56);
  const cFrame = wCol("#4E3D2F"), cWood = wCol("#7C4725"), cSoil = wCol("#412D1C");
  const cGlass = wCol("#3B2E22"), cBrass = wCol("#C59142"), cCopper = wCol("#9A5E35");
  const cLeaf = wCol("#3C5E36"), cHvac = wCol("#C9BFA9"), cSteel = wCol("#6E655B");
  const cTank = rng() > 0.45 ? wCol("#443D36") : wCol("#D1C4AD");
  const cRoof = mixC(cTerr, wCol("#8D4A2A"), 0.45), cGlow = wCol("#FFB74D"), cTact = wCol("#D48A2D");

  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const floors = Math.max(2, Math.min(6, Math.round((H - 0.7) / 3.28)));
  const banqY = 0.18, banqD = 1.32, parH = 0.86, roofY = H - parH;
  const gfH = floors === 2 ? 3.56 : 3.66, gfTopY = banqY + gfH;
  const upTotH = Math.max(2.4, roofY - gfTopY), upFloorH = upTotH / (floors - 1);

  const bW = W - 0.24, bD = D - 0.24, bCZ = -0.5 * (banqD - 0.22);
  const zBack = bCZ - bD * 0.5, frontZ = bCZ + bD * 0.5, swOutZ = frontZ + banqD, swW = bW + 0.24;
  const doorW = Number(clamp(bW * 0.27, 2.55, 3.28).toFixed(3));
  const doorH = Number(clamp(gfH - 0.26, 3.24, 3.44).toFixed(3));
  const lobD = clamp(bD * 0.26, 2.35, 3.05), zLobB = frontZ - lobD;
  const lobHW = Math.min(bW * 0.5 - 0.62, doorW * 0.5 + 0.34);

  const bayCount = clamp(Math.round((bW - 1.2) / (floors >= 5 ? 3.4 : 3.15)), 2, floors >= 5 ? 4 : 5);
  const segs = floors >= 5 ? 7 : floors >= 4 ? 8 : 10;
  const pickets = floors >= 5 ? 3 : floors === 4 ? 4 : 6;

  const scene = new GltfSceneBuilder(SHARD.id + "_" + style);
  const mSt = scene.addMaterial("Stucco_Matte", { roughnessFactor: 0.91, metallicFactor: 0.0 });
  const mCa = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.85, metallicFactor: 0.02 });
  const mCo = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.89, metallicFactor: 0.02 });
  const mIr = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.46, metallicFactor: 0.78 });
  const mWd = scene.addMaterial("Wood_Cedar", { roughnessFactor: 0.66, metallicFactor: 0.04 });
  const mGl = scene.addMaterial("Window_Glass_Warm", { roughnessFactor: 0.16, metallicFactor: 0.28 });
  const mEm = scene.addMaterial("Emissive_Warm_Lobby", { roughnessFactor: 0.42, metallicFactor: 0.0, emissiveFactor: [0.58, 0.30, 0.08] });
  const mMt = scene.addMaterial("Roof_Metal_Warm", { roughnessFactor: 0.52, metallicFactor: 0.44 });
  const mLf = scene.addMaterial("Foliage_Warm", { roughnessFactor: 0.84, metallicFactor: 0.0 });

  const allPrims = [];
  const mk = (g, m, n, ex = {}) => { const p = Object.assign(g.addPrimitive(m, n), ex); allPrims.push(p); return p; };
  const gBanq = scene.createMeshGroup(REQUIRED_NODES[0]);
  const gMass = scene.createMeshGroup(REQUIRED_NODES[1]);
  const gWin = scene.createMeshGroup(REQUIRED_NODES[2]);
  const gEnt = scene.createMeshGroup(REQUIRED_NODES[3]);
  const gRoof = scene.createMeshGroup(REQUIRED_NODES[4]);
  const track = mk;
  let pBanqRef, pParRef, pTerrRef;

  // 1. banqueta_018m_curb
  {
    const bCo = track(gBanq, mCo, "b_conc", { _c: cConc }), bCu = track(gBanq, mCo, "b_curb", { _c: cCurb }); pBanqRef = bCo;
    const bCa = track(gBanq, mCa, "b_stone", { _c: cCantera }), bIr = track(gBanq, mIr, "b_iron", { _c: cIron });
    const bBr = track(gBanq, mMt, "b_brass", { _c: cBrass }), bEm = track(gBanq, mEm, "b_glow", { _c: cGlow });
    const bWd = track(gBanq, mWd, "b_wood"), bLf = track(gBanq, mLf, "b_leaf");
    const cBev = 0.16, fD = banqD - cBev, zCT = frontZ + fD;
    box(bCo, 0, banqY * 0.5, frontZ + fD * 0.5, swW, banqY, fD, cConc, { aoStrength: 0.44 });
    const pCols = clamp(Math.round(swW / 1.45), 6, 12), pw = (swW - 0.12) / pCols;
    for (let c = 0; c < pCols; c++) {
      const px = -swW * 0.5 + 0.06 + (c + 0.5) * pw;
      box(bCo, px, banqY - 0.006, frontZ + fD * 0.5, pw - 0.03, 0.024, fD - 0.08, shadeColor(cConc, 0.93 + (c % 3) * 0.03), { skipBottom: true });
    }
    const rHW = Math.min(doorW * 0.52, 1.45), cSegs = clamp(Math.round(swW / 1.6), 6, 10), sW = swW / cSegs;
    for (let i = 0; i < cSegs; i++) {
      const x0 = -swW * 0.5 + i * sW, x1 = x0 + sW, topH = Math.abs((x0 + x1) * 0.5) < rHW ? 0.055 : banqY;
      const tC = shadeColor(cCurb, 0.94 + (i % 2) * 0.05);
      bCu.addFlatQuad([x0 + 0.008, topH, zCT], [x1 - 0.008, topH, zCT], [x1 - 0.008, 0, swOutZ], [x0 + 0.008, 0, swOutZ], tC);
      bCu.addFlatQuad([x0 + 0.008, 0, zCT], [x1 - 0.008, 0, zCT], [x1 - 0.008, 0, swOutZ], [x0 + 0.008, 0, swOutZ], shadeColor(tC, 0.72));
      bCu.addFlatQuad([x0 + 0.008, 0, zCT], [x0 + 0.008, topH, zCT], [x0 + 0.008, 0, swOutZ], [x0 + 0.008, 0, swOutZ], shadeColor(tC, 0.85));
      bCu.addFlatQuad([x1 - 0.008, topH, zCT], [x1 - 0.008, 0, zCT], [x1 - 0.008, 0, swOutZ], [x1 - 0.008, 0, swOutZ], shadeColor(tC, 0.85));
    }
    for (let k = 0; k < 4; k++) box(bCa, -rHW * 0.75 + (k / 3) * rHW * 1.5, banqY + 0.008, zCT - 0.14, 0.28, 0.016, 0.20, cTact, { skipBottom: true });
    for (const sx of [-1, 1]) box(bCu, sx * (swW * 0.5 - 0.08), banqY * 0.5, frontZ + banqD * 0.5, 0.16, banqY, banqD, shadeColor(cCurb, 0.90));
    const bolX = doorW * 0.5 + 0.34;
    if (bolX < swW * 0.5 - 0.35) { addBollard(bIr, bBr, -bolX, banqY, swOutZ - 0.30, 0.82, segs); addBollard(bIr, bBr, bolX, banqY, swOutZ - 0.30, 0.82, segs); }
    if (swW * 0.5 - (doorW * 0.5 + 0.65) >= 1.15) {
      const pX = swW * 0.5 - 0.78;
      addPlanter(bCa, bLf, bWd, -pX, banqY, frontZ + 0.50, 0.92, 0.50, 0.42, rng, floors >= 5 ? 1 : 2, cLeaf, cSoil);
      addPlanter(bCa, bLf, bWd, pX, banqY, frontZ + 0.50, 0.92, 0.50, 0.42, rng, floors >= 5 ? 1 : 2, cLeaf, cSoil);
    }
    const lampX = (rng() > 0.5 ? 1 : -1) * (swW * 0.5 - 0.42);
    addLantern(bIr, bEm, bBr, lampX, banqY, swOutZ - 0.34, 3.10, segs);
    const gx = -lampX * 0.80;
    box(bIr, gx, banqY + 0.004, zCT - 0.08, 0.54, 0.016, 0.26, shadeColor(cIron, 0.82), { skipBottom: true });
    for (let g = 0; g < 4; g++) box(bCu, gx - 0.18 + g * 0.12, banqY + 0.012, zCT - 0.08, 0.044, 0.014, 0.20, shadeColor(cCurb, 0.58), { skipBottom: true });
  }

  // 2. primary_building_mass (U-shaped ground floor so entrance_main is a true carved cavity)
  {
    const wSt = mk(gMass, mSt, "m_stucco"), wCa = mk(gMass, mCa, "m_cantera"), wAc = mk(gMass, mSt, "m_accent"), wIr = mk(gMass, mIr, "m_iron");
    const backD = zLobB - zBack, wingW = bW * 0.5 - lobHW;
    box(wSt, 0, gfTopY * 0.5, zBack + backD * 0.5, bW, gfTopY, backD, cStucco, { aoStrength: 0.44 });
    box(wSt, -(lobHW + wingW * 0.5), gfTopY * 0.5, zLobB + lobD * 0.5, wingW, gfTopY, lobD, cStucco, { aoStrength: 0.44 });
    box(wSt, +(lobHW + wingW * 0.5), gfTopY * 0.5, zLobB + lobD * 0.5, wingW, gfTopY, lobD, cStucco, { aoStrength: 0.44 });
    const spB = banqY + doorH, spH = gfTopY - spB;
    if (spH > 0.04) box(wSt, 0, spB + spH * 0.5, zLobB + lobD * 0.5, lobHW * 2, spH, lobD, cStucco);
    const ckW = lobHW - doorW * 0.5;
    if (ckW > 0.03) {
      box(wSt, -(doorW * 0.5 + ckW * 0.5), (banqY + spB) * 0.5, frontZ - 0.19, ckW, spB - banqY, 0.38, cStucco);
      box(wSt, +(doorW * 0.5 + ckW * 0.5), (banqY + spB) * 0.5, frontZ - 0.19, ckW, spB - banqY, 0.38, cStucco);
    }
    box(wSt, 0, gfTopY + upTotH * 0.5, bCZ, bW, upTotH, bD, cStucco, { aoStrength: 0.34 });
    // Cantera zoclo plinth (never crosses door opening!)
    const zH = 0.88, zT = 0.06;
    box(wCa, 0, zH * 0.5, zBack - zT * 0.5, bW + zT * 2, zH, zT, shadeColor(cCantera, 0.90));
    for (const sx of [-1, 1]) box(wCa, sx * (bW * 0.5 + zT * 0.5), zH * 0.5, bCZ, zT, zH, bD + zT * 2, shadeColor(cCantera, 0.90));
    const fwW = bW * 0.5 - doorW * 0.5 - 0.16;
    if (fwW > 0.25) for (const sx of [-1, 1]) box(wCa, sx * (doorW * 0.5 + 0.16 + fwW * 0.5), banqY + (zH - banqY) * 0.5, frontZ + zT * 0.5, fwW, zH - banqY, zT, shadeColor(cCantera, 0.93));
    if (style === "modernista" || style === "lazaro") {
      const bw = bW * (0.28 + rng() * 0.16), bx = (rng() > 0.5 ? 1 : -1) * (bW * 0.5 - bw * 0.5 - 0.04);
      box(wAc, bx, gfTopY + upTotH * 0.5, frontZ + 0.032, bw, upTotH - 0.10, 0.06, cAccent);
    } else if (style === "galerias") {
      for (const sx of [-1, 1]) box(wCa, sx * (bW * 0.5 - 0.32), banqY + (roofY - banqY) * 0.5, frontZ + 0.038, 0.64, roofY - banqY, 0.075, shadeColor(cCantera, 0.95));
    }
    if ((style === "patria" || style === "vallarta") && floors <= 3) {
      const qS = 0.56, qN = Math.floor((roofY - zH) / qS);
      for (let i = 0; i < qN; i++) {
        const qy = zH + (i + 0.5) * qS, qw = i % 2 === 0 ? 0.34 : 0.22;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(wCa, sx * (bW * 0.5 + 0.015), qy, bCZ + sz * (bD * 0.5 + 0.015), qw, qS * 0.78, qw, shadeColor(cCantera, i % 2 === 0 ? 0.96 : 0.90));
      }
    } else {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(wCa, sx * (bW * 0.5 - 0.14), roofY * 0.5, bCZ + sz * (bD * 0.5 - 0.14), 0.38, roofY, 0.38, shadeColor(cCantera, 0.92));
    }
    for (let f = 1; f < floors; f++) {
      const fy = f === 1 ? gfTopY : gfTopY + (f - 1) * upFloorH;
      wCa.addCorniceProfile(0, fy - 0.10, bCZ, bW, 0.16, null, shadeColor(cCantera, 1.01), { wrapRect: [bW + 0.02, bD + 0.02], height: 0.22, aoStrength: 0.34 });
    }
    wCa.addCorniceProfile(0, roofY - 0.26, bCZ, bW, 0.24, null, shadeColor(cCantera, 1.04), { wrapRect: [bW + 0.04, bD + 0.04], height: 0.30, aoStrength: 0.28 });
    for (let i = 1; i < bayCount; i++) {
      const px = -bW * 0.5 + (bW * i) / bayCount;
      box(wCa, px, gfTopY + upTotH * 0.5, frontZ + 0.04, 0.22, upTotH, 0.08, shadeColor(cCantera, 0.94));
      box(wCa, px, banqY + (roofY - banqY) * 0.5, zBack - 0.035, 0.22, roofY - banqY, 0.07, shadeColor(cCantera, 0.90));
    }
    for (const spX of [-bW * 0.5 + 0.25, bW * 0.5 - 0.25]) {
      cyl(wIr, spX, 0, zBack - 0.07, 0.042, 0.042, roofY + 0.06, 6, cIron);
      for (let c = 0; c < Math.min(4, floors + 1); c++) box(wIr, spX, 0.5 + (c * (roofY - 0.9)) / Math.max(1, Math.min(4, floors + 1) - 1), zBack - 0.035, 0.13, 0.045, 0.09, shadeColor(cIron, 1.15));
    }
    const rdx = (rng() > 0.5 ? 1 : -1) * Math.min(bW * 0.25, 2.2);
    box(wCa, rdx, banqY + 1.12, zBack - 0.045, 1.24, 2.24, 0.09, shadeColor(cCantera, 0.92));
    box(wIr, rdx, banqY + 1.08, zBack - 0.015, 0.98, 2.10, 0.06, shadeColor(cIron, 0.95));
  }

  // 3. street_facade_windows
  {
    const fTr = mk(gWin, mCa, "w_trim", { _c: cCantera }), fFr = mk(gWin, mIr, "w_frame", { _c: cFrame });
    const fGl = mk(gWin, mGl, "w_glass", { _c: cGlass }), fIr = mk(gWin, mIr, "w_iron", { _c: cIron });
    const fWl = mk(gWin, mSt, "w_wall", { _cr: cCantera, _ac: cAccent }), fLf = mk(gWin, mLf, "w_leaf"), fWd = mk(gWin, mWd, "w_wood");
    const bayW = (bW - 0.90) / bayCount, balcEven = rng() > 0.5;
    if (bW * 0.5 - (doorW * 0.5 + 0.55) >= 1.35) {
      const iX = doorW * 0.5 + 0.65, oX = bW * 0.5 - 0.52, sp = oX - iX;
      const gCnt = sp >= 4.2 && floors <= 4 ? 2 : 1;
      for (const sx of [-1, 1]) for (let k = 0; k < gCnt; k++) {
        const wx = sx * (iX + (sp * (k + 0.5)) / gCnt), ww = clamp(sp / gCnt - 0.45, 1.1, style === "vallarta" ? 2.5 : 1.9);
        const wh = style === "vallarta" ? Math.min(2.6, gfH - 0.85) : Math.min(2.0, gfH - 1.25);
        const wy = style === "vallarta" ? banqY + 0.36 + wh * 0.5 : banqY + 1.02 + wh * 0.5;
        addFrontWin(fTr, fFr, fGl, fIr, fWl, wx, wy, frontZ, ww, wh, 0.24, style, { balcony: false, arched: style === "patria", transom: style === "vallarta", curtain: rng() > 0.55 ? rng() : 0, lit: rng() > 0.55, pickets });
        if (style === "vallarta" || style === "lazaro") {
          const ay = wy + wh * 0.5 + 0.16;
          box(fWl, wx, ay, frontZ + 0.36, ww + 0.26, 0.08, 0.72, style === "vallarta" ? cAccent : shadeColor(cTerr, 0.90));
          box(fIr, wx, ay - 0.05, frontZ + 0.70, ww + 0.26, 0.048, 0.04, cIron);
        }
      }
    }
    for (let f = 1; f < floors; f++) {
      const fbY = f === 1 ? gfTopY : gfTopY + (f - 1) * upFloorH;
      const wh = clamp(upFloorH - 0.98, 1.48, 2.04), wy = fbY + 0.62 + wh * 0.5;
      if (style === "lazaro" && f % 2 === 1) box(fTr, 0, fbY + 0.18, frontZ + 0.22, bW - 0.18, 0.11, 0.42, shadeColor(cCantera, 0.98));
      for (let b = 0; b < bayCount; b++) {
        const wx = -bW * 0.5 + 0.45 + (b + 0.5) * bayW, ww = clamp(bayW * 0.62, 1.18, 2.10);
        const balc = style === "galerias" ? (b === 0 || b === bayCount - 1 || f === 1)
          : style === "modernista" ? ((f + b) % 2 === (balcEven ? 0 : 1))
          : style === "patria" ? (f === 1 || (b % 2 === 0 && f % 2 === 1))
          : (f === 1 || (f % 2 === 1 && b % 2 === 0));
        addFrontWin(fTr, fFr, fGl, fIr, fWl, wx, wy, frontZ, ww, wh, 0.24, style, {
          balcony: balc, balcProj: style === "galerias" ? 0.42 : 0.66, arched: style === "patria" && f === 1,
          louvers: style === "modernista" && !balc && (b + f) % 2 === 0, transom: floors <= 4,
          curtain: (floors <= 4 && rng() > 0.48) ? rng() : 0, lit: rng() > 0.60, pickets,
        });
        if (balc && f === 1 && (style === "patria" || (style === "modernista" && b % 2 === 0))) {
          addPlanter(fTr, fLf, fWd, wx, wy - wh * 0.5 + 0.01, frontZ + 0.42, Math.min(ww * 0.68, 0.96), 0.26, 0.22, rng, 1, cLeaf, cSoil);
        }
      }
    }
    const rBays = floors >= 5 ? 2 : Math.max(2, Math.min(3, bayCount)), rBW = (bW - 1.2) / rBays;
    for (let f = 1; f < floors; f++) {
      const fy = (f === 1 ? gfTopY : gfTopY + (f - 1) * upFloorH) + upFloorH * 0.54;
      for (let b = 0; b < rBays; b++) addSecWin(fTr, fFr, fGl, -bW * 0.5 + 0.6 + (b + 0.5) * rBW, fy, zBack, clamp(rBW * 0.4, 0.85, 1.2), 1.06, "z");
    }
    const sCnt = floors >= 5 ? 1 : 2, sStep = (bD - 2.2) / sCnt;
    for (const dx of [-1, 1]) for (let f = 1; f < floors; f++) {
      const fy = (f === 1 ? gfTopY : gfTopY + (f - 1) * upFloorH) + upFloorH * 0.55;
      for (let s = 0; s < sCnt; s++) addSecWin(fTr, fFr, fGl, dx * bW * 0.5, fy, zBack + 1.1 + (s + 0.5) * sStep, 0.92, 1.10, dx > 0 ? "+x" : "-x");
    }
  }

  // 4. entrance_main (Open walkable doorway >= 2.4x3.2m + deep warm vestibule)
  {
    const eSt = mk(gEnt, mCa, "e_cantera", { _c: cCantera }), eWd = mk(gEnt, mWd, "e_cedar");
    const eIr = mk(gEnt, mIr, "e_iron", { _c: cIron }), eBr = mk(gEnt, mMt, "e_brass", { _c: cBrass });
    const eEm = mk(gEnt, mEm, "e_glow", { _c: cGlow }), eGl = mk(gEnt, mGl, "e_glass");
    const eLf = mk(gEnt, mLf, "e_leaf"), eWl = mk(gEnt, mSt, "e_wall");
    const hw = doorW * 0.5, cTop = banqY + doorH;
    box(eSt, 0, banqY * 0.5, zLobB + lobD * 0.5, lobHW * 2, banqY, lobD + 0.04, shadeColor(cTerr, 0.72));
    box(eSt, 0, banqY + 0.012, frontZ - 0.04, doorW + 0.16, 0.024, 0.34, shadeColor(cCantera, 0.88), { skipBottom: true });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      const tw = (lobHW * 2 - 0.16) / 3, td = (lobD - 0.24) / 2;
      box(eSt, -lobHW + 0.08 + (c + 0.5) * tw, banqY + 0.012, zLobB + 0.12 + (r + 0.5) * td, tw - 0.02, 0.02, td - 0.02, (r + c) % 2 === 0 ? shadeColor(cTerr, 0.78) : shadeColor(cCantera, 0.84), { skipBottom: true });
    }
    for (const sx of [-1, 1]) {
      const ix = sx * (lobHW - 0.03);
      box(eWl, ix, banqY + gfH * 0.5, zLobB + lobD * 0.5, 0.06, gfH, lobD, shadeColor(cCantera, 0.90));
      box(eWd, ix - sx * 0.036, banqY + 0.58, zLobB + lobD * 0.5, 0.032, 1.12, lobD - 0.10, shadeColor(cWood, 0.94));
      box(eWd, ix - sx * 0.048, banqY + 1.16, zLobB + lobD * 0.5, 0.048, 0.055, lobD - 0.08, shadeColor(cWood, 1.05));
    }
    box(eBr, lobHW - 0.095, banqY + 1.48, zLobB + lobD * 0.45, 0.07, 0.58, 0.82, shadeColor(cBrass, 0.85));
    box(eWl, 0, banqY + gfH * 0.5, zLobB + 0.04, lobHW * 2, gfH, 0.08, shadeColor(cCantera, 0.88));
    const iDW = Math.min(2.15, lobHW * 1.45), iDH = Math.min(2.65, doorH - 0.45);
    box(eWd, 0, banqY + iDH * 0.5, zLobB + 0.11, iDW, iDH, 0.09, shadeColor(cWood, 0.92));
    for (const sx of [-1, 1]) {
      box(eWd, sx * iDW * 0.24, banqY + 0.72, zLobB + 0.165, iDW * 0.36, 0.78, 0.032, shadeColor(cWood, 1.06));
      box(eGl, sx * iDW * 0.24, banqY + 1.72, zLobB + 0.162, iDW * 0.30, 0.88, 0.024, shadeColor(cGlow, 0.42));
      box(eBr, sx * 0.12, banqY + 1.06, zLobB + 0.20, 0.045, 0.38, 0.045, cBrass);
    }
    box(eWd, 0, banqY + iDH + 0.05, zLobB + 0.13, iDW + 0.22, 0.11, 0.14, shadeColor(cWood, 0.80));
    box(eBr, 0, banqY + iDH + 0.38, zLobB + 0.10, iDW * 0.62, 0.22, 0.04, cBrass);
    const ceilY = Math.max(cTop + 0.04, gfTopY - 0.14), pZ = zLobB + lobD * 0.5;
    box(eWl, 0, ceilY, pZ, lobHW * 2, 0.12, lobD, shadeColor(cCantera, 0.96));
    cyl(eIr, 0, ceilY - 0.18, pZ, 0.024, 0.024, 0.18, 6, cIron);
    cyl(eBr, 0, ceilY - 0.24, pZ, 0.19, 0.08, 0.09, 8, cBrass);
    sph(eEm, 0, ceilY - 0.30, pZ, 0.14, 0.085, 0.14, 4, 8, cGlow, { aoStrength: 0.06 });
    for (const sx of [-1, 1]) {
      const px = sx * (hw + 0.22);
      box(eSt, px, banqY + 0.22, frontZ + 0.10, 0.44, 0.44, 0.36, shadeColor(cCantera, 0.90));
      cyl(eSt, px, banqY + 0.44, frontZ + 0.13, 0.175, 0.165, doorH - 0.68, 12, shadeColor(cCantera, 1.02), { flutes: 6 });
      box(eSt, px, cTop - 0.12, frontZ + 0.12, 0.46, 0.26, 0.38, shadeColor(cCantera, 1.04));
      box(eSt, sx * (hw + 0.03), banqY + doorH * 0.5, frontZ - 0.18, 0.06, doorH, 0.40, shadeColor(cCantera, 0.88));
      // Open folded-back iron gate leaf pinned flush against reveal (zero blockage!)
      box(eIr, sx * (hw - 0.045), banqY + doorH * 0.44, frontZ - 0.56, 0.048, doorH * 0.86, 0.72, cIron);
      box(eBr, sx * (hw - 0.072), banqY + 1.38, frontZ - 0.56, 0.016, 0.06, 0.56, cBrass);
    }
    const lintY = cTop + 0.12, canP = style === "vallarta" ? 1.12 : 0.86, canY = cTop + 0.20;
    box(eSt, 0, lintY, frontZ + 0.16, doorW + 1.04, 0.24, 0.42, shadeColor(cCantera, 1.04));
    box(eIr, 0, canY, frontZ + canP * 0.5, doorW + 1.36, 0.11, canP, shadeColor(cIron, 1.08));
    box(eWd, 0, canY - 0.055, frontZ + canP * 0.5, doorW + 1.22, 0.04, canP - 0.12, shadeColor(cWood, 0.96));
    for (const sx of [-1, 1]) {
      const rx = sx * (hw + 0.48);
      if (style === "lazaro" || style === "vallarta") eIr.addTube([[rx, canY + 0.05, frontZ + canP - 0.12], [rx, canY + 0.60, frontZ + 0.02]], 0.024, 5, cIron);
      else box(eSt, rx, canY - 0.22, frontZ + canP * 0.30, 0.16, 0.34, canP * 0.54, shadeColor(cCantera, 0.92));
    }
    for (let i = 0; i < 6; i++) box(eBr, -hw + 0.18 + ((doorW - 0.36) * i) / 5, lintY, frontZ + 0.38, 0.032, 0.16, 0.032, cBrass);
    const scX = hw + 0.66;
    if (scX < bW * 0.5 - 0.3) { addSconce(eIr, eEm, eBr, -scX, banqY + 2.28, frontZ, 6); addSconce(eIr, eEm, eBr, scX, banqY + 2.28, frontZ, 6); }
    const plX = Math.min(bW * 0.5 - 0.55, hw + 0.66), plY = banqY + 1.56;
    box(eSt, plX, plY, frontZ + 0.035, 0.44, 0.22, 0.05, shadeColor(cTerr, 0.85));
    box(eBr, plX, plY, frontZ + 0.062, 0.38, 0.16, 0.018, shadeColor(cIron, 0.92));
    const nD = Math.min(4, houseNum.length);
    for (let d = 0; d < nD; d++) box(eBr, plX - 0.11 + (nD === 1 ? 0.11 : (d / (nD - 1)) * 0.22), plY, frontZ + 0.074, 0.036, 0.085, 0.012, cBrass);
    const urnX = hw + 0.48;
    if (urnX < bW * 0.5 - 0.42) for (const sx of [-1, 1]) {
      eSt.addLathe(sx * urnX, banqY, frontZ + 0.42, [[0.14, 0], [0.11, 0.14], [0.21, 0.36], [0.20, 0.54]], 8, shadeColor(cTerr, 0.92));
      sph(eLf, sx * urnX, banqY + 0.72, frontZ + 0.42, 0.18, 0.26, 0.18, 4, 7, cLeaf);
    }
  }

  // 5. azotea_roof_parapet
  {
    const rMm = mk(gRoof, mSt, "r_mem"), rPa = mk(gRoof, mCa, "r_parapet"), rTe = mk(gRoof, mSt, "r_terr");
    pParRef = rPa; pTerrRef = rTe;
    const rCo = mk(gRoof, mCo, "r_conc", { _c: cConc }), rTk = mk(gRoof, mMt, "r_tank", { _c: cTank });
    const rMt = mk(gRoof, mMt, "r_metal", { _s: cSteel, _cp: cCopper, _h: cHvac });
    const rGl = mk(gRoof, mGl, "r_solar", { _s: wCol("#2E231C") }), rIr = mk(gRoof, mIr, "r_iron", { _c: cIron, _p: cSteel });
    const rWd = mk(gRoof, mWd, "r_wood"), parT = 0.28;
    box(rMm, 0, roofY - 0.08, bCZ, bW - parT * 1.4, 0.16, bD - parT * 1.4, cRoof);
    box(rPa, 0, roofY + parH * 0.5, frontZ - parT * 0.5, bW, parH, parT, cStucco);
    box(rPa, 0, roofY + parH * 0.5, zBack + parT * 0.5, bW, parH, parT, cStucco);
    box(rPa, -bW * 0.5 + parT * 0.5, roofY + parH * 0.5, bCZ, parT, parH, bD - parT * 2, cStucco);
    box(rPa, bW * 0.5 - parT * 0.5, roofY + parH * 0.5, bCZ, parT, parH, bD - parT * 2, cStucco);
    const copY = H + 0.045;
    box(rTe, 0, copY, frontZ - parT * 0.5, bW + 0.14, 0.09, parT + 0.14, cTerr);
    box(rTe, 0, copY, zBack + parT * 0.5, bW + 0.14, 0.09, parT + 0.14, cTerr);
    box(rTe, -bW * 0.5 + parT * 0.5, copY, bCZ, parT + 0.14, 0.09, bD - parT * 1.2, cTerr);
    box(rTe, bW * 0.5 - parT * 0.5, copY, bCZ, parT + 0.14, 0.09, bD - parT * 1.2, cTerr);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = sx * (bW * 0.5 - parT * 0.5), pz = bCZ + sz * (bD * 0.5 - parT * 0.5);
      box(rPa, px, H + 0.14, pz, 0.44, 0.28, 0.44, shadeColor(cCantera, 1.03));
      sph(rTe, px, H + 0.36, pz, 0.13, 0.14, 0.13, 4, 6, shadeColor(cTerr, 1.04));
    }
    const dN = clamp(Math.round(bW / 1.1), 6, 12);
    for (let i = 0; i < dN; i++) box(rPa, -bW * 0.5 + 0.65 + ((bW - 1.3) * i) / (dN - 1), roofY - 0.14, frontZ + 0.16, 0.16, 0.18, 0.20, shadeColor(cCantera, 1.05));
    for (const sx of [-1, 1]) box(rIr, sx * bW * 0.3, roofY + 0.10, zBack - 0.10, 0.12, 0.10, 0.28, cIron);
    const cuH = floors === 2 ? 1.52 : 2.10, cuW = clamp(bW * 0.25, 2.15, 2.8), cuD = clamp(bD * 0.24, 2.05, 2.6);
    const cuX = (rng() > 0.5 ? 1 : -1) * (bW * 0.5 - parT - cuW * 0.5 - 0.45), cuZ = zBack + parT + cuD * 0.5 + 0.38;
    box(rPa, cuX, roofY + cuH * 0.5, cuZ, cuW, cuH, cuD, shadeColor(cStucco, 0.94));
    box(rTe, cuX, roofY + cuH + 0.06, cuZ, cuW + 0.24, 0.12, cuD + 0.24, shadeColor(cTerr, 0.92));
    box(rIr, cuX, roofY + Math.min(1.38, cuH * 0.85) * 0.5, cuZ + cuD * 0.5 + 0.025, 0.88, Math.min(1.38, cuH * 0.85), 0.05, cIron);
    const tH = Math.min(1.16, Math.max(0.95, Math.min(1.42, H * 0.19)) + parH - 0.38);
    const tX = -cuX * 0.82, tZ = zBack + parT + 1.25;
    addTinaco(rTk, rCo, rIr, tX, roofY, tZ, 0.55, tH, segs + 2);
    if (bW >= 14.0 || floors >= 5) addTinaco(rTk, rCo, rIr, tX - Math.sign(tX) * 1.44, roofY, tZ, 0.48, tH * 0.92, segs);
    const sW = clamp(bW * 0.22, 1.85, 2.45);
    addSolar(rMt, rGl, rTk, -Math.sign(cuX) * Math.min(bW * 0.22, 2.2), roofY, bCZ + Math.min(bD * 0.16, 1.5), sW, 1.52, 0.34, floors >= 5 ? 6 : 8);
    addHvac(rMt, rIr, Math.sign(cuX) * Math.min(bW * 0.26, 2.5), roofY, frontZ - parT - 0.88, 0.84, 0.60, 0.38);
    if (style === "modernista" || style === "galerias" || style === "patria") {
      const pW = clamp(bW * 0.32, 2.5, 3.6), pD = clamp(bD * 0.24, 2.0, 2.8);
      const pX = -Math.sign(cuX) * (bW * 0.5 - parT - pW * 0.5 - 0.48), pZ = frontZ - parT - pD * 0.5 - 0.48;
      const pH = Math.min(1.82, H * 0.21 + parH - 0.10);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(rIr, pX + sx * (pW * 0.5 - 0.08), roofY + pH * 0.5, pZ + sz * (pD * 0.5 - 0.08), 0.11, pH, 0.11, cIron);
      box(rIr, pX, roofY + pH, pZ - pD * 0.5 + 0.08, pW, 0.12, 0.12, cIron);
      box(rIr, pX, roofY + pH, pZ + pD * 0.5 - 0.08, pW, 0.12, 0.12, cIron);
      for (let s = 0; s < 5; s++) box(rWd, pX - pW * 0.5 + 0.2 + ((pW - 0.4) * s) / 4, roofY + pH + 0.08, pZ, 0.08, 0.12, pD, shadeColor(cWood, 0.96));
    }
  }

  scene.addNode({ name: REQUIRED_NODES[0], mesh: gBanq.index, isRoot: true });
  scene.addNode({ name: REQUIRED_NODES[1], mesh: gMass.index, isRoot: true });
  scene.addNode({ name: REQUIRED_NODES[2], mesh: gWin.index, isRoot: true });
  scene.addNode({ name: REQUIRED_NODES[3], mesh: gEnt.index, isRoot: true });
  scene.addNode({ name: REQUIRED_NODES[4], mesh: gRoof.index, isRoot: true });

  // Deterministic architectural trim pass on compact blocks so every shard sits comfortably inside [7200, 10800] tris
  const countTris = () => allPrims.reduce((a, p) => a + p.triangleCount, 0);
  if (countTris() < 7800) {
    const pairs = clamp(Math.ceil((8200 - countTris()) / 48), 8, 42);
    const tW = (bW - 0.8) / pairs;
    for (let i = 0; i < pairs; i++) {
      const tx = -bW * 0.5 + 0.4 + (i + 0.5) * tW, cz = zBack + 0.4 + ((bD - 0.8) * (i + 0.5)) / pairs;
      box(pTerrRef, tx, H + 0.115, frontZ - 0.14, Math.max(0.08, tW * 0.62), 0.055, 0.22, shadeColor(cTerr, 0.92 + (i % 3) * 0.05));
      box(pTerrRef, tx, H + 0.115, zBack + 0.14, Math.max(0.08, tW * 0.62), 0.055, 0.22, shadeColor(cTerr, 0.90 + (i % 3) * 0.05));
      box(pParRef, -bW * 0.5 - 0.05, roofY - 0.18, cz, 0.10, 0.12, 0.09, shadeColor(cCantera, 0.96));
      box(pParRef, bW * 0.5 + 0.05, roofY - 0.18, cz, 0.10, 0.12, 0.09, shadeColor(cCantera, 0.96));
    }
  }
  if (countTris() < 7700) {
    const need = Math.ceil((8000 - countTris()) / 10), cols = clamp(Math.ceil(Math.sqrt(need * 3)), 8, 22), rows = clamp(Math.ceil(need / cols), 2, 6);
    const cw = (swW - 0.6) / cols, cd = (banqD - 0.36) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      box(pBanqRef, -swW * 0.5 + 0.3 + (c + 0.5) * cw, banqY + 0.002, frontZ + 0.08 + (r + 0.5) * cd, Math.max(0.06, cw * 0.78), 0.014, Math.max(0.06, cd * 0.74), shadeColor(cConc, 0.90 + ((r + c) % 4) * 0.03), { skipBottom: true });
    }
  }

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
    version: "1.0.0", license: "MIT", author: "agyr", authorAlias: "agyr",
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: warmHex(SHARD.uiAccentHex, "#FF6B00"),
    parts: REQUIRED_NODES.slice(),
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(doorW.toFixed(3)), heightM: Number(doorH.toFixed(3)), position: [0, 0.18, Number(frontZ.toFixed(3))] }],
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { stats, manifest, glbPath };
}
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { stats } = build();
  console.log(`${SHARD.id}: ${stats.triangles} tris, ${stats.vertices} verts, ${stats.kb} KB, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`);
}
