#!/usr/bin/env node
// Parametric Guadalajara Block Builder — B8037 (MIT License)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B8037","wave":27,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1537","lat":20.667081,"lon":-103.427715,"catedralOffsetM":[-8339.6,0,1067.2],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":16.9,"heightY":10.6,"depthZ":15.8},"uiAccentHex":"#D8914E","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 3-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 764.0m from spawn). Footprint 16.9x15.8m, height 10.6m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B8037_real_vallarta_calle_sebastian_bach_1537","glbFile":"B8037_real_vallarta_calle_sebastian_bach_1537.glb"};

const r3 = (v) => Math.round(v * 1000) / 1000;
const isCoolBlue = (hex) => {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return false;
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return (b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95);
};
const safeHex = (hex, fb = "#D8914E") => {
  const c = String(hex || "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(c)) return fb;
  if (!isCoolBlue(c)) return c.toUpperCase();
  const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
  const nr = clamp(Math.round(Math.max(r, b * 0.85, 110)), 0, 255);
  const ng = clamp(Math.round(Math.min(g, 130 + nr * 0.25)), 0, 255);
  const nb = clamp(Math.round(Math.min(b, nr - 28, 120)), 0, 255);
  return "#" + [nr, ng, nb].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
};
const lin = (hex, fb = "#D8914E") => hexToLinear(safeHex(hex, fb));
const hashSeed = (s) => {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h || 1337;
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
const box = (mb, cx, cy, cz, sx, sy, sz, c, o) =>
  mb.addBox(cx, cy, cz, Math.max(0.012, sx), Math.max(0.012, sy), Math.max(0.012, sz), c, o);
const cyl = (mb, cx, y0, cz, rb, rt, h, segs, c, o) =>
  mb.addCylinder(cx, y0, cz, Math.max(0.01, rb), Math.max(0.01, rt), Math.max(0.015, h), Math.max(5, Math.round(segs)), c, o);
const rod = (mb, p0, p1, r, segs, c, o) => {
  if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) < 0.025) return;
  mb.addTube([p0, p1], Math.max(0.01, r), Math.max(4, segs), c, o);
};
function horizCylX(mb, x0, x1, cy, cz, r, segs, rgba, groundY = 0) {
  const n = Math.max(6, Math.round(segs)), rad = Math.max(0.012, r);
  const xa = Math.min(x0, x1), xb = Math.max(x0, x1), len = Math.max(0.02, xb - xa);
  const s0 = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ca = Math.cos(a), sa = Math.sin(a), y = cy + rad * ca;
    const f = clamp(0.7 + 0.3 * (1 - Math.exp(-Math.max(0, y - groundY) / 3.4)), 0.35, 1.03);
    mb.addVertex(xa, y, cz + rad * sa, 0, ca, sa, 0, i / n, shadeColor(rgba, f));
  }
  const s1 = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ca = Math.cos(a), sa = Math.sin(a), y = cy + rad * ca;
    const f = clamp(0.7 + 0.3 * (1 - Math.exp(-Math.max(0, y - groundY) / 3.4)), 0.35, 1.03);
    mb.addVertex(xb, y, cz + rad * sa, 0, ca, sa, len * 0.5, i / n, shadeColor(rgba, f));
  }
  for (let i = 0; i < n; i++) mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
  const c0 = mb.addVertex(xa, cy, cz, -1, 0, 0, 0, 0, shadeColor(rgba, 0.88)), e0 = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n;
    mb.addVertex(xa, cy + rad * Math.cos(a), cz + rad * Math.sin(a), -1, 0, 0, Math.cos(a) * 0.5, Math.sin(a) * 0.5, shadeColor(rgba, 0.88));
  }
  for (let i = 0; i < n; i++) mb.addTriangle(c0, e0 + i + 1, e0 + i);
  const c1 = mb.addVertex(xb, cy, cz, 1, 0, 0, 0, 0, shadeColor(rgba, 0.94)), e1 = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n;
    mb.addVertex(xb, cy + rad * Math.cos(a), cz + rad * Math.sin(a), 1, 0, 0, Math.cos(a) * 0.5, Math.sin(a) * 0.5, shadeColor(rgba, 0.94));
  }
  for (let i = 0; i < n; i++) mb.addTriangle(c1, e1 + i, e1 + i + 1);
}
const countTris = (scene) => scene.meshGroups.reduce((a, g) => a + g.primitives.reduce((b, p) => b + p.triangleCount, 0), 0);
const pickStyle = (title, rng) => {
  const t = String(title || "").toLowerCase();
  if (t.includes("patria") || t.includes("zapopan sur")) return rng() < 0.55 ? "arborada_clasico" : "modernista_tapatio";
  if (t.includes("vallarta") && !t.includes("rafael") && !t.includes("bach")) return rng() < 0.65 ? "corredor_comercial" : "residencial_contemporaneo";
  if (t.includes("lazaro cardenas") || t.includes("chapalita")) return rng() < 0.65 ? "corredor_comercial" : "arborada_clasico";
  if (t.includes("sebastian bach")) return rng() < 0.72 ? "modernista_tapatio" : "residencial_contemporaneo";
  if (t.includes("rafael sanzio")) return rng() < 0.72 ? "residencial_contemporaneo" : "modernista_tapatio";
  return ["modernista_tapatio", "corredor_comercial", "residencial_contemporaneo", "arborada_clasico"][Math.floor(rng() * 4)];
};

function drawWindow(wS, wT, wI, wG, wL, wW, wF, cx, cy, zW, w, h, style, rng, o) {
  const sgn = o.sgn ?? 1, inset = o.inset ?? 0.14, cmp = Boolean(o.cmp);
  const gZ = zW - sgn * inset, fZ = zW - sgn * (inset * 0.45), tZ = zW + sgn * 0.04;
  const ft = clamp(Math.min(w, h) * 0.065, 0.06, 0.11);
  box(wG, cx, cy, gZ, w - 0.06, h - 0.06, 0.05, shadeColor(o.cGlass, o.lit ? 0.90 : 0.76));
  if (o.lit) box(wL, cx, cy - h * 0.02, gZ + sgn * 0.015, w - 0.18, h - 0.22, 0.03, shadeColor(o.cLit, 0.92 + rng() * 0.14));
  box(wT, cx - w * 0.5 + ft * 0.5, cy, fZ, ft, h, inset + 0.07, shadeColor(o.cTrim, 0.96));
  box(wT, cx + w * 0.5 - ft * 0.5, cy, fZ, ft, h, inset + 0.07, shadeColor(o.cTrim, 0.96));
  box(wT, cx, cy - h * 0.5 - 0.045, tZ + sgn * 0.05, w + 0.18, 0.09, inset + 0.20, shadeColor(o.cTrim, 1.03));
  box(wT, cx, cy + h * 0.5 + 0.045, fZ + sgn * 0.02, w + 0.14, 0.09, inset + 0.12, o.cTrim);
  if (o.arch) {
    wT.addArch(cx, cy + h * 0.5 - 0.22, tZ - sgn * 0.02, w + 0.14, Math.min(0.62, w * 0.34 + 0.20), 0.16, 0.13, cmp ? 6 : 8, shadeColor(o.cTrim, 1.02), { spandrel: true, keystone: !cmp });
  } else if (o.hood !== false) {
    const hd = style === "corredor_comercial" ? 0.30 : 0.22;
    box(wS, cx, cy + h * 0.5 + 0.12, zW + sgn * (hd * 0.5), w + 0.26, 0.085, hd, shadeColor(o.cWall, 0.90));
  }
  const mZ = gZ + sgn * 0.032;
  box(wI, cx, cy, mZ, 0.052, h - 0.08, 0.052, o.cIron);
  box(wI, cx, cy + h * 0.19, mZ, w - 0.08, 0.046, 0.052, o.cIron);
  if (!cmp && w > 1.85) {
    box(wI, cx - w * 0.24, cy, mZ, 0.04, h - 0.08, 0.046, o.cIron);
    box(wI, cx + w * 0.24, cy, mZ, 0.04, h - 0.08, 0.046, o.cIron);
  }
  if (o.shutters && !cmp && w >= 1.1) {
    const sw = clamp(w * 0.22, 0.26, 0.40);
    for (const side of [-1, 1]) {
      const sx = cx + side * (w * 0.5 + sw * 0.5 + 0.05);
      box(wW, sx, cy, zW + sgn * 0.05, sw, h, 0.045, shadeColor(o.cWood, 0.94));
      for (let k = 0; k < 3; k++) box(wW, sx, cy - h * 0.30 + k * h * 0.30, zW + sgn * 0.078, sw - 0.06, 0.042, 0.025, shadeColor(o.cWood, 0.76));
    }
  }
  if (o.balcony && sgn > 0) {
    const bw = w + 0.42, bd = style === "modernista_tapatio" ? 0.84 : style === "residencial_contemporaneo" ? 0.90 : 0.68;
    const dY = cy - h * 0.5 - 0.09, dCz = zW + bd * 0.5, rH = 0.94, rB = dY + 0.08, rT = rB + rH, fR = zW + bd - 0.055;
    box(wT, cx, dY, dCz, bw, 0.16, bd, shadeColor(o.cTrim, 0.97));
    if (!cmp) box(wW, cx, dY - 0.085, dCz - 0.04, bw - 0.10, 0.032, bd - 0.10, shadeColor(o.cWood, 0.78));
    for (const side of [-1, 1]) box(wT, cx + side * (bw * 0.36), dY - 0.18, zW + bd * 0.30, 0.14, 0.22, bd * 0.56, shadeColor(o.cTrim, 0.84));
    if (o.balStyle === "solid_terracotta") {
      box(wS, cx, rB + rH * 0.40, fR, bw - 0.06, rH * 0.80, 0.10, shadeColor(o.cTerr, 0.95));
      box(wT, cx, rB + rH * 0.82, fR, bw + 0.02, 0.08, 0.14, shadeColor(o.cTrim, 1.02));
      for (const side of [-1, 1]) box(wS, cx + side * (bw * 0.5 - 0.055), rB + rH * 0.40, dCz, 0.10, rH * 0.80, bd - 0.06, shadeColor(o.cTerr, 0.92));
      box(wI, cx, rT, fR, bw, 0.045, 0.052, o.cIron);
    } else if (o.balStyle === "wood_slats") {
      box(wI, cx, rT, fR, bw - 0.04, 0.045, 0.052, o.cIron);
      for (const side of [-1, 1]) box(wI, cx + side * (bw * 0.5 - 0.04), rB + rH * 0.5, fR, 0.05, rH, 0.05, o.cIron);
      const ns = cmp ? 3 : 5;
      for (let i = 0; i < ns; i++) box(wW, cx, rB + 0.16 + (i / Math.max(1, ns - 1)) * (rH - 0.26), fR, bw - 0.10, 0.07, 0.035, shadeColor(o.cWood, 0.92 + (i % 2) * 0.08));
    } else {
      box(wI, cx, rT, fR, bw, 0.045, 0.055, o.cIron);
      box(wI, cx, rB + 0.06, fR, bw - 0.04, 0.035, 0.045, o.cIron);
      for (const side of [-1, 1]) {
        const px = cx + side * (bw * 0.5 - 0.04);
        box(wI, px, rB + rH * 0.5, fR, 0.048, rH, 0.048, o.cIron);
        box(wI, px, rT, dCz, 0.044, 0.044, bd - 0.04, o.cIron);
      }
      const np = clamp(o.pickets ?? 4, 3, cmp ? 4 : 8);
      for (let i = 0; i < np; i++) box(wI, cx - (bw * 0.5 - 0.18) + (i / Math.max(1, np - 1)) * (bw - 0.36), rB + rH * 0.5, fR, 0.026, rH - 0.08, 0.026, o.cIron);
    }
    if (o.pot && !cmp) {
      const px = cx + (o.potSide ?? 1) * (bw * 0.30), pz = zW + bd * 0.48;
      cyl(wS, px, rB, pz, 0.10, 0.15, 0.22, 7, shadeColor(o.cTerr, 0.96));
      wF.addSphere(px, rB + 0.31, pz, 0.20, 0.17, 0.19, 4, 6, shadeColor(o.cFoliage, 0.95));
    }
  }
}

export function build() {
  const rng = makeRng(hashSeed(`${SHARD.id}|${SHARD.title}|${(SHARD.paletteHexes || []).join(",")}`));
  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const hwP = W * 0.5, hdP = D * 0.5, CURB = 0.18;
  const stories = clamp(Math.round((H - 0.8) / 3.275), 2, 6);
  const swD = clamp(D * 0.17, 1.55, 2.25);
  // Inset building footprint slightly so cornices/pilasters/sills remain inside parcel W x D -> exact XZ center (0,0)
  const bW = Math.max(5.8, W - 0.84), hw = bW * 0.5;
  const backZ = -hdP + 0.44, frontZ = hdP - swD, bD = frontZ - backZ, bCz = (backZ + frontZ) * 0.5;
  const gH = clamp(3.58 + (stories - 2) * 0.04, 3.58, 3.76);
  const f1Y = CURB + gH, roofY = H - 0.42, uStories = Math.max(1, stories - 1), uH = (roofY - f1Y) / uStories;
  const parH = clamp(0.86 + rng() * 0.10, 0.84, 0.96), parTop = roofY + parH;
  const doorW = r3(clamp(bW < 10 ? bW * 0.34 : bW * 0.21, 2.58, 3.58));
  const doorH = r3(clamp(gH - 0.38, 3.24, 3.36));
  const alcD = clamp(bD * 0.27, 2.15, 3.05), alcBZ = frontZ - alcD;

  const pal = (SHARD.paletteHexes || ["#EAE0D2", "#CC8B4B", "#4E463E", "#8B5E3C", "#F5EEE3"]).map((x) => safeHex(x));
  const cStucco = lin(pal[0], "#EAE0D2"), cCantera = lin(pal[1], "#CC8B4B"), cIron = lin(pal[2], "#4E463E");
  const cTerr = lin(pal[3], "#8B5E3C"), cCream = lin(pal[4], "#F5EEE3"), cAcc = lin(SHARD.uiAccentHex, "#D8914E");
  const cConc = lin("#B6ABA0"), cConcD = lin("#8F8478"), cTact = lin("#C9923A");
  const cGlass = lin("#3B3128"), cLit = lin("#DFA056"), cWood = lin("#6E482C"), cCopper = lin("#B8743E");
  const cRoof = lin(rng() < 0.5 ? "#9D5538" : "#8D6D56"), cTinaco = lin(rng() < 0.55 ? "#38322C" : "#C9B398");
  const cFol = lin(rng() < 0.5 ? "#435E37" : "#4E6A3A"), cSoil = lin("#4A3728");

  const style = pickStyle(SHARD.title, rng);
  const wallTint = style === "modernista_tapatio" && rng() < 0.35 ? shadeColor(cCream, 0.96) : shadeColor(cStucco, 0.95 + rng() * 0.08);
  const accentWall = style === "modernista_tapatio" ? shadeColor(cTerr, 0.98) : shadeColor(cCantera, 0.96);

  const scene = new GltfSceneBuilder(`${SHARD.id}_Block`);
  const mConc = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const mCant = scene.addMaterial("Cantera_Piedra", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mStuc = scene.addMaterial("Stucco_Guadalajara", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mIrn = scene.addMaterial("Herreria_Bronce", { roughnessFactor: 0.42, metallicFactor: 0.72 });
  const mWd = scene.addMaterial("Madera_Parota", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const mGls = scene.addMaterial("Vidrio_Ahumado", { roughnessFactor: 0.18, metallicFactor: 0.45 });
  const mLt = scene.addMaterial("Ambar_Emisivo", { roughnessFactor: 0.35, metallicFactor: 0.05, emissiveFactor: [0.36, 0.21, 0.07] });
  const mRf = scene.addMaterial("Azotea_Membrana", { roughnessFactor: 0.90, metallicFactor: 0.03 });
  const mFl = scene.addMaterial("Vegetacion_Olivo", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mCp = scene.addMaterial("Cobre_Solar", { roughnessFactor: 0.34, metallicFactor: 0.82 });

  // Adaptive compactness factor from facade size
  const nBays = bW < 10.0 ? 2 : bW < 13.4 ? 3 : bW < 16.0 ? 4 : 5;
  const setbackTop = style === "residencial_contemporaneo" && stories >= 4;
  const maxWinStory = setbackTop ? stories - 1 : stories;
  const upperSlots = nBays * Math.max(1, maxWinStory - 1);
  const cmp = upperSlots >= 10;

  // 1) banqueta_018m_curb (exact parcel [-W/2,+W/2] x [0,0.18] x [-D/2,+D/2])
  const gCurb = scene.createMeshGroup("banqueta_018m_curb");
  const cc = gCurb.addPrimitive(mConc, "c_conc"), ct = gCurb.addPrimitive(mCant, "c_cant");
  const ci = gCurb.addPrimitive(mIrn, "c_iron"), cw = gCurb.addPrimitive(mWd, "c_wood"), cf = gCurb.addPrimitive(mFl, "c_fol");
  const bev = 0.10, fz = hdP, fzT = fz - bev;
  box(cc, 0, CURB * 0.5, -hdP + (D - bev) * 0.5, W, CURB, D - bev, cConc);
  ct.addFlatQuad([-hwP, 0, fz], [hwP, 0, fz], [hwP, CURB, fzT], [-hwP, CURB, fzT], shadeColor(cConcD, 1.04));
  ct.addFlatQuad([hwP, 0, fz], [hwP, 0, fzT], [hwP, CURB, fzT], [hwP, CURB, fzT], cConcD);
  ct.addFlatQuad([-hwP, 0, fzT], [-hwP, 0, fz], [-hwP, CURB, fzT], [-hwP, CURB, fzT], cConcD);
  box(ct, 0, 0.012, fz - 0.12, W, 0.024, 0.24, shadeColor(cConcD, 0.85));
  const nCS = clamp(Math.round(W / (cmp ? 2.4 : 1.6)), 5, 10);
  for (let i = 0; i < nCS; i++) box(ct, -hwP + (i + 0.5) * (W / nCS), CURB + 0.008, fzT - 0.11, W / nCS - 0.025, 0.016, 0.22, shadeColor(cConcD, 1.02 + (i % 2) * 0.04));
  const ap0 = frontZ + 0.02, ap1 = fzT - 0.23, apZ = Math.max(0.4, ap1 - ap0);
  const nCol = clamp(Math.round(W / (cmp ? 2.1 : 1.35)), 4, 12), nRow = cmp ? 1 : 2;
  for (let r = 0; r < nRow; r++) {
    for (let c = 0; c < nCol; c++) {
      box(cc, -hwP + (c + 0.5) * (W / nCol), CURB + 0.006, ap0 + (r + 0.5) * (apZ / nRow), W / nCol - 0.035, 0.012, apZ / nRow - 0.035, shadeColor(cConc, 0.94 + ((r * 3 + c * 5) % 4) * 0.03));
    }
  }
  const tactZ = fzT - 0.34, tN = clamp(Math.round((W - 0.8) / (cmp ? 1.4 : 0.72)), 6, 18), tW = (W - 0.8) / tN;
  for (let i = 0; i < tN; i++) box(ct, -(W - 0.8) * 0.5 + (i + 0.5) * tW, CURB + 0.012, tactZ, tW - 0.02, 0.016, 0.30, cTact);
  const drainX = clamp(hwP - 1.35, doorW * 0.5 + 1.0, hwP - 0.85);
  box(ci, drainX, 0.028, fz - 0.14, 0.90, 0.028, 0.24, cIron);
  for (let i = 0; i < 4; i++) box(ci, drainX - 0.30 + i * 0.20, 0.045, fz - 0.14, 0.042, 0.014, 0.20, shadeColor(cIron, 0.72));
  const clrX = doorW * 0.5 + 0.78, bolZ = fzT - 0.60;
  for (const side of [-1, 1]) {
    const bx = side * (hwP - 0.62);
    if (Math.abs(bx) > clrX + 0.2) {
      cyl(ci, bx, CURB, bolZ, 0.085, 0.070, 0.72, 7, cIron);
      cyl(ct, bx, CURB + 0.55, bolZ, 0.08, 0.08, 0.08, 7, cAcc);
    }
    const avW = hw - clrX - 0.20;
    if (avW >= 0.75) {
      const plW = clamp(avW * 0.58, 0.68, 1.50), plX = side * (clrX + plW * 0.5 + 0.18), plZ = frontZ + clamp(swD * 0.36, 0.48, 0.70);
      if (Math.abs(plX) + plW * 0.5 <= hwP - 0.22) {
        box(ct, plX, CURB + 0.20, plZ, plW, 0.40, 0.54, shadeColor(cTerr, 0.96));
        box(ct, plX, CURB + 0.41, plZ, plW + 0.08, 0.06, 0.62, shadeColor(cCantera, 1.02));
        box(ct, plX, CURB + 0.37, plZ, plW - 0.14, 0.05, 0.38, cSoil);
        const ns = plW > 1.1 && !cmp ? 3 : 2;
        for (let k = 0; k < ns; k++) cf.addSphere(plX + (ns === 2 ? (k ? 0.19 : -0.19) : (k - 1) * 0.34), CURB + 0.62, plZ, 0.21, 0.18, 0.20, 4, 6, shadeColor(cFol, 0.88 + k * 0.09));
      }
    }
  }
  if (W >= 15.2) {
    const bs = rng() < 0.5 ? -1 : 1, bx = bs * clamp(hwP - 2.3, clrX + 1.7, hwP - 1.5), bz = frontZ + clamp(swD * 0.58, 0.86, 1.22);
    for (const dx of [-0.60, 0.60]) box(ci, bx + dx, CURB + 0.22, bz, 0.07, 0.44, 0.42, cIron);
    for (let s = 0; s < 3; s++) box(cw, bx, CURB + 0.44, bz - 0.12 + s * 0.12, 1.44, 0.04, 0.095, shadeColor(cWood, 0.92 + (s % 2) * 0.08));
    box(cw, bx, CURB + 0.68, bz - 0.19, 1.44, 0.18, 0.04, shadeColor(cWood, 0.96));
  }

  // 2) primary_building_mass (TRUE open cavity for entrance_main!)
  const gMass = scene.createMeshGroup("primary_building_mass");
  const mS = gMass.addPrimitive(mStuc, "m_stuc"), mT = gMass.addPrimitive(mCant, "m_cant");
  const mI = gMass.addPrimitive(mIrn, "m_iron"), mW = gMass.addPrimitive(mWd, "m_wood");
  box(mS, 0, CURB + gH * 0.5, backZ + (alcBZ - backZ) * 0.5, bW, gH, alcBZ - backZ, wallTint);
  const wingW = hw - doorW * 0.5, wingCz = alcBZ + alcD * 0.5;
  for (const side of [-1, 1]) {
    const wx = side * (doorW * 0.5 + wingW * 0.5);
    box(mS, wx, CURB + gH * 0.5, wingCz, wingW, gH, alcD, wallTint);
    box(mT, wx, CURB + 0.44, frontZ + 0.04, wingW + 0.04, 0.88, 0.10, shadeColor(cCantera, 0.90));
    box(mT, wx, CURB + 0.92, frontZ + 0.06, wingW + 0.08, 0.09, 0.14, shadeColor(cCantera, 1.03));
    box(mT, side * (hw + 0.03), CURB + 0.44, bCz, 0.08, 0.88, bD + 0.06, shadeColor(cCantera, 0.88));
  }
  box(mT, 0, CURB + 0.44, backZ - 0.03, bW + 0.06, 0.88, 0.08, shadeColor(cCantera, 0.84));
  const lintH = Math.max(0.18, gH - doorH);
  box(mS, 0, CURB + doorH + lintH * 0.5, wingCz, doorW + 0.02, lintH, alcD, shadeColor(wallTint, 0.98));

  const upH = roofY - f1Y, mainUpH = setbackTop ? upH - uH : upH;
  box(mS, 0, f1Y + mainUpH * 0.5, bCz, bW, mainUpH, bD, wallTint);
  if (setbackTop) {
    const sbZ = 1.15, sbD = Math.max(4.5, bD - sbZ), topY = f1Y + mainUpH;
    box(mS, 0, topY + uH * 0.5, backZ + sbD * 0.5, bW - 0.36, uH, sbD, shadeColor(cCream, 0.95));
    box(mT, 0, topY + 0.46, frontZ - 0.14, bW - 0.1, 0.92, 0.22, shadeColor(cCantera, 0.96));
    box(mT, 0, topY + 0.95, frontZ - 0.14, bW + 0.04, 0.08, 0.28, shadeColor(cCantera, 1.04));
    const np = clamp(Math.round((bW - 2) / 1.4), 4, 8);
    for (let i = 0; i < np; i++) box(mW, -(bW - 2.2) * 0.5 + (i / Math.max(1, np - 1)) * (bW - 2.2), topY + uH - 0.12, frontZ - sbZ * 0.5, 0.09, 0.13, sbZ + 0.12, cWood);
    box(mW, 0, topY + uH - 0.20, frontZ - 0.14, bW - 1.2, 0.11, 0.15, shadeColor(cWood, 0.86));
  }
  for (let s = 1; s < stories; s++) {
    const fy = s === 1 ? f1Y : f1Y + (s - 1) * uH;
    box(mT, 0, fy, bCz, bW + 0.22, s === 1 ? 0.24 : 0.16, bD + 0.22, s === 1 ? accentWall : cCantera);
  }
  const pilW = clamp(bW * 0.045, 0.34, 0.54), pilH = (setbackTop ? mainUpH : upH) + gH;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(mT, sx * (hw - pilW * 0.32), CURB + pilH * 0.5, sz > 0 ? frontZ - pilW * 0.18 : backZ + pilW * 0.18, pilW * 0.85, pilH, pilW * 0.62, shadeColor(cCantera, 0.96));
    cyl(mI, sx * (hw + 0.07), CURB, backZ + 0.65, 0.052, 0.052, roofY - CURB, 6, cIron);
  }
  const nQ = cmp ? Math.min(6, stories + 1) : clamp(Math.floor(pilH / 0.92), 5, 12);
  for (const sx of [-1, 1]) {
    for (let q = 1; q < nQ; q++) box(mT, sx * (hw - 0.08), CURB + 1.0 + (q / nQ) * (pilH - 1.2), frontZ + 0.06, q % 2 ? 0.28 : 0.40, 0.28, 0.13, shadeColor(cCantera, q % 2 ? 0.91 : 1.01));
  }
  if (style === "modernista_tapatio") {
    box(mS, (rng() < 0.5 ? -1 : 1) * (hw - 0.16), CURB + (gH + mainUpH) * 0.5 + 0.2, frontZ + 0.20, 0.24, gH + mainUpH + 0.4, 0.46, accentWall);
  } else if (style === "corredor_comercial") {
    const nF = clamp(Math.round(bW / 3.8), 3, 5);
    for (let i = 0; i < nF; i++) {
      const fx = -hw + 0.55 + (i / Math.max(1, nF - 1)) * (bW - 1.1);
      if (Math.abs(fx) >= doorW * 0.55) box(mT, fx, f1Y + mainUpH * 0.5, frontZ + 0.15, 0.18, mainUpH, 0.30, shadeColor(cCantera, 0.90));
    }
  }
  const nSP = cmp ? 1 : 2;
  for (const sx of [-1, 1]) for (let p = 1; p <= nSP; p++) box(mT, sx * (hw + 0.045), CURB + pilH * 0.5, backZ + (p / (nSP + 1)) * bD, 0.12, pilH, 0.34, shadeColor(cCantera, 0.90));
  mT.addCorniceProfile(0, roofY - 0.28, bCz, bW, style === "arborada_clasico" ? 0.32 : 0.26, null, shadeColor(cCantera, 1.03), { wrapRect: [bW + 0.10, bD + 0.10], height: 0.34 });

  // 3) street_facade_windows
  const gWin = scene.createMeshGroup("street_facade_windows");
  const wS = gWin.addPrimitive(mStuc, "w_stuc"), wT = gWin.addPrimitive(mCant, "w_cant");
  const wI = gWin.addPrimitive(mIrn, "w_iron"), wG = gWin.addPrimitive(mGls, "w_glass");
  const wL = gWin.addPrimitive(mLt, "w_lit"), wW = gWin.addPrimitive(mWd, "w_wood"), wF = gWin.addPrimitive(mFl, "w_fol");
  const wArg = { cWall: wallTint, cTrim: cCantera, cIron, cGlass, cLit, cWood, cFoliage: cFol, cTerr, cmp };

  for (const side of [-1, 1]) {
    const fl = side < 0 ? -hw + 0.38 : doorW * 0.5 + 0.36, fr = side < 0 ? -doorW * 0.5 - 0.36 : hw - 0.38;
    const sp = fr - fl;
    if (sp < 1.1) continue;
    const nGF = sp > 5.4 && !cmp ? 2 : 1, bw = sp / nGF;
    for (let i = 0; i < nGF; i++) {
      const wx = fl + (i + 0.5) * bw, store = style === "corredor_comercial" && sp > 2.1;
      const ww = clamp(bw * (store ? 0.78 : 0.62), 0.94, store ? 3.1 : 2.0), wh = store ? 2.50 : 2.00;
      const wy = store ? CURB + 0.62 + wh * 0.5 : CURB + 1.02 + wh * 0.5;
      drawWindow(wS, wT, wI, wG, wL, wW, wF, wx, wy, frontZ, ww, wh, style, rng, {
        ...wArg, lit: store ? rng() < 0.78 : rng() < 0.42, arch: style === "arborada_clasico" && !store, shutters: !store && style === "arborada_clasico", inset: 0.16,
      });
      if (store) {
        box(wW, wx, wy + wh * 0.5 + 0.14, frontZ + 0.32, ww + 0.22, 0.085, 0.64, shadeColor(cTerr, 0.90));
        box(wI, wx, wy + wh * 0.5 + 0.10, frontZ + 0.62, ww + 0.22, 0.05, 0.06, cIron);
      } else {
        const nb = cmp ? 3 : clamp(Math.round(ww / 0.32), 4, 6);
        for (let b = 0; b < nb; b++) box(wI, wx - ww * 0.44 + (b / Math.max(1, nb - 1)) * ww * 0.88, wy, frontZ + 0.11, 0.025, wh - 0.08, 0.025, cIron);
        box(wI, wx, wy, frontZ + 0.11, ww + 0.04, 0.032, 0.032, cIron);
      }
    }
  }

  const bMarg = clamp(bW * 0.075, 0.64, 0.96), bSpan = (bW - bMarg * 2) / nBays;
  const celBay = (style === "modernista_tapatio" || style === "residencial_contemporaneo") && nBays >= 3 ? (rng() < 0.5 ? 0 : nBays - 1) : -1;
  for (let s = 1; s < maxWinStory; s++) {
    const sy = f1Y + (s - 1) * uH, winH = clamp(uH * 0.62, 1.70, 2.04), wy = sy + uH * 0.49;
    for (let b = 0; b < nBays; b++) {
      const bx = -bW * 0.5 + bMarg + (b + 0.5) * bSpan, winW = clamp(bSpan * 0.58, 1.12, 2.20);
      if (b === celBay) {
        box(wG, bx, wy, frontZ - 0.12, winW, winH + 0.12, 0.05, cGlass);
        box(wL, bx, wy, frontZ - 0.095, winW * 0.72, winH * 0.80, 0.03, shadeColor(cLit, 0.72));
        box(wT, bx - winW * 0.5 - 0.045, wy, frontZ, 0.09, winH + 0.22, 0.20, cCantera);
        box(wT, bx + winW * 0.5 + 0.045, wy, frontZ, 0.09, winH + 0.22, 0.20, cCantera);
        const cols = cmp ? 3 : 4, rows = cmp ? 3 : 5, cw = winW / cols, ch = (winH + 0.08) / rows;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const cx = bx - winW * 0.5 + (c + 0.5) * cw, cy = wy - (winH + 0.08) * 0.5 + (r + 0.5) * ch;
          box(wS, cx, cy - ch * 0.34, frontZ + 0.075, cw - 0.025, ch * 0.22, 0.10, shadeColor(cTerr, 0.94));
          if ((r + c) % 2 === 0) box(wS, cx - cw * 0.34, cy, frontZ + 0.075, cw * 0.22, ch - 0.02, 0.10, shadeColor(cTerr, 1.02));
        }
        continue;
      }
      const balStyle = style === "residencial_contemporaneo" ? (rng() < 0.5 ? "wood_slats" : "solid_terracotta") : style === "modernista_tapatio" ? (rng() < 0.45 ? "solid_terracotta" : "iron") : "iron";
      const hasBal = cmp ? ((s + b) % 2 === 0) : (style === "corredor_comercial" ? ((s + b) % 2 === 0) : (rng() < 0.72 || b === Math.floor(nBays * 0.5)));
      drawWindow(wS, wT, wI, wG, wL, wW, wF, bx, wy, frontZ, winW, winH, style, rng, {
        ...wArg, lit: rng() < 0.46, balcony: hasBal, balStyle, arch: style === "arborada_clasico" && s === maxWinStory - 1,
        shutters: style === "arborada_clasico" && !hasBal, pot: hasBal && rng() < 0.45, potSide: rng() < 0.5 ? -1 : 1,
        pickets: cmp ? 3 : clamp(Math.round(winW * 3.0), 4, 7), inset: 0.14,
      });
    }
  }
  if (setbackTop) {
    const sbZ = 1.15, py = f1Y + mainUpH + uH * 0.48, pb = Math.max(2, nBays - 1), ps = (bW - 2.2) / pb;
    for (let b = 0; b < pb; b++) drawWindow(wS, wT, wI, wG, wL, wW, wF, -(bW - 2.2) * 0.5 + (b + 0.5) * ps, py, frontZ - sbZ, clamp(ps * 0.62, 1.1, 1.9), clamp(uH * 0.58, 1.60, 1.90), style, rng, { ...wArg, lit: rng() < 0.55, balcony: false, cmp: true });
  }
  const nSW = cmp ? 1 : 2, sideFloors = Math.min(maxWinStory - 1, cmp ? 3 : 4);
  for (const sx of [-1, 1]) {
    for (let s = 0; s < sideFloors; s++) {
      const wy = f1Y + Math.round((s / Math.max(1, sideFloors)) * (maxWinStory - 1)) * uH + uH * 0.52;
      for (let i = 0; i < nSW; i++) {
        const wz = backZ + bD * ((i + 0.5) / nSW);
        box(wG, sx * (hw - 0.04), wy, wz, 0.07, 1.22, 1.16, cGlass);
        box(wT, sx * (hw + 0.05), wy - 0.64, wz, 0.16, 0.08, 1.32, cCantera);
        box(wT, sx * (hw + 0.04), wy + 0.64, wz, 0.14, 0.08, 1.28, cCantera);
        box(wI, sx * (hw + 0.01), wy, wz, 0.04, 1.16, 0.05, cIron);
      }
    }
  }
  const nRW = cmp ? 2 : clamp(Math.round(bW / 4.8), 2, 3), rearStep = Math.max(1, Math.floor(maxWinStory / 3));
  for (let s = 0; s < maxWinStory; s += rearStep) {
    const wy = s === 0 ? CURB + 1.95 : f1Y + (s - 1) * uH + uH * 0.50;
    for (let i = 0; i < nRW; i++) {
      const rx = -hw + 1.2 + ((i + 0.5) / nRW) * (bW - 2.4);
      box(wG, rx, wy, backZ + 0.04, 1.10, 1.16, 0.07, cGlass);
      box(wT, rx, wy - 0.62, backZ - 0.05, 1.28, 0.08, 0.16, cCantera);
      box(wT, rx, wy + 0.62, backZ - 0.04, 1.24, 0.08, 0.14, cCantera);
      box(wI, rx, wy, backZ - 0.01, 0.05, 1.10, 0.04, cIron);
    }
  }

  // 4) entrance_main (open walkable doorway + warm recessed lobby alcove)
  const gEnt = scene.createMeshGroup("entrance_main");
  const eT = gEnt.addPrimitive(mCant, "e_cant"), eS = gEnt.addPrimitive(mStuc, "e_stuc");
  const eI = gEnt.addPrimitive(mIrn, "e_iron"), eW = gEnt.addPrimitive(mWd, "e_wood");
  const eG = gEnt.addPrimitive(mGls, "e_glass"), eL = gEnt.addPrimitive(mLt, "e_lit");
  const lMidZ = alcBZ + alcD * 0.5, lFloor = CURB + 0.032, lCeil = CURB + doorH + 0.14;
  box(eT, 0, CURB + 0.016, lMidZ, doorW + 0.16, 0.032, alcD + 0.12, shadeColor(cCantera, 1.04));
  const tn = cmp ? 3 : 4, tWid = (doorW - 0.12) / tn, tDep = (alcD - 0.10) / tn;
  for (let r = 0; r < tn; r++) for (let c = 0; c < tn; c++) box(eS, -(doorW - 0.12) * 0.5 + (c + 0.5) * tWid, lFloor + 0.007, alcBZ + 0.06 + (r + 0.5) * tDep, tWid - 0.025, 0.014, tDep - 0.025, shadeColor((r + c) % 2 ? cCantera : cCream, 0.96));
  box(eI, 0, lFloor + 0.01, frontZ - 0.04, doorW - 0.24, 0.012, 0.12, cAcc);
  for (const side of [-1, 1]) {
    box(eS, side * (doorW * 0.5 - 0.035), CURB + (lCeil - CURB) * 0.5, lMidZ, 0.07, lCeil - CURB, alcD, shadeColor(cCream, 0.92));
    const ns = cmp ? 4 : 7;
    for (let k = 0; k < ns; k++) box(eW, side * (doorW * 0.5 - 0.08), CURB + 0.62, alcBZ + 0.20 + (k / Math.max(1, ns - 1)) * (alcD - 0.40), 0.035, 1.15, 0.16, shadeColor(cWood, 0.92 + (k % 2) * 0.08));
    box(eW, side * (doorW * 0.5 - 0.085), CURB + 1.22, lMidZ, 0.05, 0.06, alcD - 0.16, shadeColor(cWood, 0.78));
    box(eI, side * (doorW * 0.5 - 0.085), CURB + 2.15, lMidZ, 0.04, 0.26, 0.14, cIron);
    box(eL, side * (doorW * 0.5 - 0.115), CURB + 2.15, lMidZ, 0.06, 0.20, 0.10, cLit);
  }
  box(eI, doorW * 0.5 - 0.09, CURB + 1.56, alcBZ + alcD * 0.36, 0.05, 0.52, 0.62, cIron);
  box(eT, doorW * 0.5 - 0.12, CURB + 1.56, alcBZ + alcD * 0.36, 0.02, 0.42, 0.50, shadeColor(cAcc, 0.92));
  box(eS, 0, lCeil, lMidZ, doorW + 0.04, 0.10, alcD + 0.04, shadeColor(cCream, 0.88));
  for (let b = 0; b < 2; b++) {
    const bz = alcBZ + alcD * (0.30 + b * 0.40);
    box(eW, 0, lCeil - 0.075, bz, doorW - 0.12, 0.06, 0.12, shadeColor(cWood, 0.84));
    box(eL, 0, lCeil - 0.055, bz - 0.20, 0.28, 0.03, 0.22, cLit);
  }
  const bvZ = alcBZ + 0.07, inW = clamp(doorW * 0.64, 1.55, 2.20), inH = 2.46;
  box(eS, 0, CURB + (lCeil - CURB) * 0.5, bvZ, doorW, lCeil - CURB, 0.14, shadeColor(cCream, 0.90));
  box(eI, 0, lFloor + inH * 0.5, bvZ + 0.08, inW + 0.16, inH + 0.08, 0.07, cIron);
  for (const side of [-1, 1]) {
    const lw = inW * 0.48, lx = side * (lw * 0.5 + 0.02);
    box(eW, lx, lFloor + inH * 0.5, bvZ + 0.10, lw, inH, 0.055, shadeColor(cWood, 0.94));
    box(eG, lx, lFloor + inH * 0.60, bvZ + 0.12, lw * 0.66, inH * 0.52, 0.03, cGlass);
    box(eL, lx, lFloor + inH * 0.60, bvZ + 0.108, lw * 0.56, inH * 0.44, 0.02, shadeColor(cLit, 0.88));
    box(eT, side * 0.10, lFloor + 1.15, bvZ + 0.155, 0.035, 0.50, 0.04, cAcc);
  }
  const slW = (doorW - inW - 0.34) * 0.5;
  if (slW > 0.18) for (const side of [-1, 1]) {
    const lx = side * (inW * 0.5 + 0.14 + slW * 0.5);
    box(eI, lx, lFloor + inH * 0.5, bvZ + 0.085, slW + 0.06, inH, 0.055, cIron);
    box(eL, lx, lFloor + inH * 0.5, bvZ + 0.095, slW - 0.04, inH - 0.18, 0.028, shadeColor(cLit, 0.82));
  }
  const jW = 0.28;
  for (const side of [-1, 1]) {
    const jx = side * (doorW * 0.5 + jW * 0.5);
    box(eT, jx, CURB + (doorH + 0.30) * 0.5, frontZ + 0.09, jW, doorH + 0.30, 0.24, shadeColor(cCantera, 1.02));
    box(eT, jx, CURB + 0.24, frontZ + 0.12, jW + 0.08, 0.48, 0.30, shadeColor(cCantera, 0.88));
    const fx = jx + side * 0.15, fy = CURB + 2.40;
    box(eI, fx, fy, frontZ + 0.26, 0.05, 0.12, 0.22, cIron);
    box(eL, fx, fy + 0.08, frontZ + 0.36, 0.14, 0.22, 0.14, cLit);
    box(eI, fx, fy + 0.22, frontZ + 0.36, 0.20, 0.05, 0.20, cIron);
  }
  const trB = CURB + doorH, trT = Math.min(f1Y - 0.06, trB + 0.34), trH = Math.max(0.18, trT - trB);
  box(eI, 0, trB + trH * 0.5, frontZ + 0.03, doorW + 0.08, trH, 0.14, cIron);
  box(eL, 0, trB + trH * 0.5, frontZ + 0.06, doorW - 0.16, trH - 0.08, 0.04, shadeColor(cLit, 0.90));
  const nTB = clamp(Math.round(doorW / 0.52), 4, 7);
  for (let i = 0; i < nTB; i++) box(eI, -doorW * 0.44 + (i / Math.max(1, nTB - 1)) * doorW * 0.88, trB + trH * 0.5, frontZ + 0.105, 0.03, trH, 0.035, cIron);
  box(eT, 0, trT + 0.07, frontZ + 0.14, 0.62, 0.20, 0.06, shadeColor(cAcc, 0.96));
  box(eI, 0, trT + 0.07, frontZ + 0.17, 0.50, 0.12, 0.025, cIron);
  const canD = clamp(swD - 0.48, 0.84, 1.34), canW = doorW + 1.0, canY = Math.min(f1Y - 0.12, trT + 0.18);
  if (style === "arborada_clasico") {
    eT.addArch(0, trB - 0.02, frontZ + 0.24, doorW + 0.84, 0.50, 0.40, 0.17, 8, shadeColor(cCantera, 1.03), { spandrel: true, keystone: true });
    box(eT, 0, canY + 0.16, frontZ + canD * 0.42, canW, 0.16, canD * 0.84, shadeColor(cCantera, 1.0));
  } else {
    box(eS, 0, canY, frontZ + canD * 0.5, canW, 0.16, canD, shadeColor(cIron, 0.96));
    box(eW, 0, canY - 0.085, frontZ + canD * 0.5, canW - 0.18, 0.035, canD - 0.16, shadeColor(cWood, 0.86));
    for (const dx of [-canW * 0.28, 0, canW * 0.28]) box(eL, dx, canY - 0.095, frontZ + canD * 0.55, 0.18, 0.022, 0.18, cLit);
    for (const side of [-1, 1]) rod(eI, [side * canW * 0.42, canY + 0.08, frontZ + canD * 0.80], [side * canW * 0.42, Math.min(f1Y + 0.26, canY + 0.60), frontZ + 0.04], 0.022, 5, cIron);
  }

  // 5) azotea_roof_parapet
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rR = gRoof.addPrimitive(mRf, "r_mem"), rT = gRoof.addPrimitive(mCant, "r_cant"), rS = gRoof.addPrimitive(mStuc, "r_stuc");
  const rI = gRoof.addPrimitive(mIrn, "r_iron"), rC = gRoof.addPrimitive(mCp, "r_cop"), rG = gRoof.addPrimitive(mGls, "r_gls"), rL = gRoof.addPrimitive(mLt, "r_lit");
  box(rR, 0, roofY, bCz, bW - 0.24, 0.12, bD - 0.24, cRoof);
  const nMS = clamp(Math.round(bD / 3.2), 3, 5);
  for (let i = 0; i < nMS; i++) box(rR, 0, roofY + 0.068, backZ + 0.45 + ((i + 0.5) / nMS) * (bD - 0.9), bW - 0.70, 0.016, 0.14, shadeColor(cRoof, 0.86));
  const pT = 0.28;
  box(rS, 0, roofY + parH * 0.5, frontZ - pT * 0.5, bW, parH, pT, wallTint);
  box(rS, 0, roofY + parH * 0.5, backZ + pT * 0.5, bW, parH, pT, shadeColor(wallTint, 0.94));
  box(rS, -hw + pT * 0.5, roofY + parH * 0.5, bCz, pT, parH, bD - pT * 2, shadeColor(wallTint, 0.95));
  box(rS, hw - pT * 0.5, roofY + parH * 0.5, bCz, pT, parH, bD - pT * 2, shadeColor(wallTint, 0.95));
  box(rT, 0, parTop + 0.05, frontZ - pT * 0.5, bW + 0.12, 0.10, pT + 0.12, shadeColor(cCantera, 1.04));
  box(rT, 0, parTop + 0.05, backZ + pT * 0.5, bW + 0.12, 0.10, pT + 0.12, cCantera);
  box(rT, -hw + pT * 0.5, parTop + 0.05, bCz, pT + 0.12, 0.10, bD, shadeColor(cCantera, 1.02));
  box(rT, hw - pT * 0.5, parTop + 0.05, bCz, pT + 0.12, 0.10, bD, shadeColor(cCantera, 1.02));
  if (style === "arborada_clasico" || style === "modernista_tapatio") {
    const crW = clamp(bW * 0.34, 2.2, 5.2);
    box(rS, 0, parTop + 0.24, frontZ - pT * 0.5, crW, 0.34, pT + 0.04, accentWall);
    box(rT, 0, parTop + 0.44, frontZ - pT * 0.5, crW + 0.20, 0.10, pT + 0.14, shadeColor(cCantera, 1.04));
  }
  for (const sx of [-1, 1]) for (const f of [0.30, 0.70]) box(rI, sx * (hw + 0.08), roofY + 0.12, backZ + bD * f, 0.24, 0.09, 0.12, cIron);

  const maxEqTop = Math.min(roofY + 1.54, H + 1.16);
  const cH = clamp(maxEqTop - roofY - 0.08, 1.18, 1.46), cW = clamp(bW * 0.26, 2.1, 3.5), cD = clamp(bD * 0.24, 2.0, 3.1);
  const cSide = rng() < 0.5 ? -1 : 1, cX = cSide * (hw - cW * 0.5 - 0.62), cZ = backZ + cD * 0.5 + 0.72;
  box(rS, cX, roofY + 0.06 + cH * 0.5, cZ, cW, cH, cD, shadeColor(wallTint, 0.94));
  box(rT, cX, roofY + 0.08 + cH, cZ, cW + 0.22, 0.10, cD + 0.22, shadeColor(cCantera, 1.03));
  box(rI, cX, roofY + 0.06 + cH * 0.44, cZ + cD * 0.5 + 0.025, 0.88, Math.min(1.04, cH * 0.80), 0.05, cIron);

  const tinX = -cSide * clamp(hw - 1.5, 1.35, hw - 1.25), tinZ = backZ + 1.85;
  const stH = clamp((maxEqTop - roofY - 0.92) * 0.75, 0.28, 0.46), tinBase = roofY + 0.06 + stH;
  const tinH = clamp(maxEqTop - tinBase - 0.12, 0.72, 0.94), tinR = clamp(Math.min(bW, bD) * 0.058, 0.45, 0.60);
  box(rT, tinX, roofY + 0.06 + stH * 0.5, tinZ, tinR * 2.15, stH, tinR * 2.15, shadeColor(cCantera, 0.86));
  rI.addLathe(tinX, tinBase, tinZ, [
    [tinR, 0], [tinR, tinH * 0.22], [tinR * 0.95, tinH * 0.27], [tinR * 1.02, tinH * 0.34],
    [tinR * 1.02, tinH * 0.62], [tinR * 0.95, tinH * 0.67], [tinR * 0.86, tinH * 0.84],
    [tinR * 0.42, tinH * 0.94], [tinR * 0.42, tinH], [0.04, tinH + 0.04],
  ], cmp ? 10 : 14, cTinaco, { groundY: roofY });
  cyl(rC, tinX + tinR * 0.82, roofY + 0.06, tinZ + tinR * 0.42, 0.032, 0.032, stH + tinH * 0.55, 6, cCopper);
  cyl(rI, tinX - tinR * 0.78, roofY + 0.06, tinZ + tinR * 0.36, 0.028, 0.028, stH + tinH * 0.42, 6, cIron);

  const solW = clamp(bW * 0.24, 1.85, 2.70), solX = -cSide * clamp(hw * 0.30, 0.80, hw - solW * 0.5 - 0.65);
  const solZ = clamp(bCz + 0.65, backZ + 3.1, frontZ - 1.85), solDY = roofY + 0.06 + clamp(maxEqTop - roofY - 0.42, 0.78, 1.02);
  const solDZ = solZ - 0.45, solLY = roofY + 0.24, solLZ = solZ + 0.66;
  for (const fx of [solX - solW * 0.44, solX + solW * 0.44]) {
    rod(rI, [fx, roofY + 0.06, solDZ], [fx, solDY, solDZ], 0.03, 5, cIron);
    rod(rI, [fx, roofY + 0.06, solLZ], [fx, solLY, solLZ], 0.03, 5, cIron);
    rod(rI, [fx, solLY, solLZ], [fx, solDY, solDZ], 0.028, 5, cIron);
  }
  box(rI, solX, solLY - 0.02, solLZ, solW, 0.06, 0.08, cIron);
  horizCylX(rC, solX - solW * 0.5, solX + solW * 0.5, solDY, solDZ, 0.21, cmp ? 10 : 12, shadeColor(cCream, 0.90), roofY);
  const nTb = cmp ? 7 : 10;
  for (let i = 0; i < nTb; i++) rod(rG, [solX - solW * 0.44 + (i / (nTb - 1)) * solW * 0.88, solDY - 0.12, solDZ + 0.10], [solX - solW * 0.44 + (i / (nTb - 1)) * solW * 0.88, solLY, solLZ], 0.032, 5, shadeColor(cGlass, 0.88));

  const skyX = cSide * clamp(hw * 0.18, 0.6, hw - 1.8), skyZ = clamp(bCz + 0.8, backZ + 2.8, frontZ - 1.9);
  box(rT, skyX, roofY + 0.22, skyZ, 1.80, 0.30, 1.40, shadeColor(cCantera, 0.98));
  box(rL, skyX, roofY + 0.40, skyZ, 1.56, 0.08, 1.18, shadeColor(cLit, 0.72));
  for (let i = -1; i <= 1; i++) box(rI, skyX + i * 0.45, roofY + 0.45, skyZ, 0.04, 0.04, 1.22, cIron);
  const ax = cSide * (hw - 0.95), az = frontZ - 1.22;
  box(rI, ax, roofY + 0.10, az, 0.86, 0.08, 0.42, shadeColor(cIron, 0.82));
  box(rS, ax, roofY + 0.43, az, 0.80, 0.58, 0.34, shadeColor(cCream, 0.88));
  box(rI, ax - 0.12, roofY + 0.43, az + 0.18, 0.38, 0.40, 0.03, shadeColor(cIron, 0.75));

  // Adaptive architectural enrichment to hit ~[7800, 9900] tris cleanly on every 2..6 story block
  const TARGET = 8750;
  let rem = TARGET - countTris(scene);
  if (rem > 240) {
    const nD = clamp(Math.floor(Math.min(rem - 120, 1200) / 24), 4, 34);
    for (let i = 0; i < nD; i++) {
      const dx = -hw + 0.30 + (i / Math.max(1, nD - 1)) * (bW - 0.60);
      box(mT, dx, roofY - 0.32, frontZ + 0.13, 0.13, 0.13, 0.15, shadeColor(cCantera, 1.05));
      box(mT, dx, roofY - 0.32, backZ - 0.13, 0.13, 0.13, 0.15, shadeColor(cCantera, 0.96));
    }
  }
  rem = TARGET - countTris(scene);
  if (rem > 360) {
    const nE = clamp(Math.floor(Math.min(rem - 160, 1440) / 48), 4, 20);
    const fs = (bW - 0.6) / nE, ss = (bD - 0.6) / nE;
    for (let i = 0; i < nE; i++) {
      const fx = -(bW - 0.6) * 0.5 + (i + 0.5) * fs, sz = backZ + 0.3 + (i + 0.5) * ss;
      box(rT, fx, parTop + 0.115, frontZ - pT * 0.5, fs * 0.72, 0.035, pT + 0.10, shadeColor(cCantera, 0.96 + (i % 2) * 0.08));
      box(rT, fx, parTop + 0.115, backZ + pT * 0.5, fs * 0.72, 0.035, pT + 0.10, shadeColor(cCantera, 0.94 + (i % 2) * 0.07));
      box(rT, -hw + pT * 0.5, parTop + 0.115, sz, pT + 0.10, 0.035, ss * 0.72, shadeColor(cCantera, 0.95 + (i % 2) * 0.07));
      box(rT, hw - pT * 0.5, parTop + 0.115, sz, pT + 0.10, 0.035, ss * 0.72, shadeColor(cCantera, 0.95 + (i % 2) * 0.07));
    }
  }
  rem = TARGET - countTris(scene);
  if (rem > 240) {
    const nDomes = Math.min(Math.floor((rem - 100) / 12), 180);
    const cols = Math.max(6, Math.min(36, Math.floor(Math.sqrt(nDomes * 2.5)))), rows = Math.max(2, Math.floor(nDomes / cols));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      box(ct, -(W - 1.2) * 0.5 + (c / Math.max(1, cols - 1)) * (W - 1.2), CURB + 0.025, fzT - 0.44 + (r / Math.max(1, rows - 1)) * 0.22, 0.045, 0.015, 0.045, shadeColor(cTact, 1.08));
    }
  }
  rem = TARGET - countTris(scene);
  if (rem > 140) {
    const totalP = Math.min(Math.floor((rem - 48) / 12), 220);
    const nF = Math.max(6, Math.floor(totalP * 0.52)), nS = Math.max(3, Math.floor((totalP - nF) * 0.25));
    const rB = parTop + 0.10, rH = 0.22, fSp = bW - 0.5;
    box(rI, 0, rB + rH, backZ + pT * 0.5, bW - 0.4, 0.032, 0.038, cIron);
    for (const sx of [-1, 1]) box(rI, sx * (hw - pT * 0.5), rB + rH, bCz, 0.038, 0.032, bD - 0.4, cIron);
    for (let i = 0; i < nF; i++) box(rI, -fSp * 0.5 + (i / Math.max(1, nF - 1)) * fSp, rB + rH * 0.5, backZ + pT * 0.5, 0.026, rH, 0.026, cIron);
    for (let i = 0; i < nS; i++) {
      const pz = backZ + 0.4 + (i / Math.max(1, nS - 1)) * (bD - 0.8);
      box(rI, -hw + pT * 0.5, rB + rH * 0.5, pz, 0.026, rH, 0.026, cIron);
      box(rI, hw - pT * 0.5, rB + rH * 0.5, pz, 0.026, rH, 0.026, cIron);
    }
  }
  rem = TARGET - countTris(scene);
  if (rem > 60) {
    const nRib = Math.min(Math.floor((rem - 12) / 24), 40);
    for (let i = 0; i < nRib; i++) {
      const rx = -hw + 0.4 + (i / Math.max(1, nRib - 1)) * (bW - 0.8);
      box(rI, rx, parTop - 0.14, frontZ + 0.02, 0.03, 0.14, 0.03, cIron);
      box(mT, rx, CURB + 0.45, backZ - 0.06, 0.08, 0.72, 0.05, shadeColor(cCantera, 0.90));
    }
  }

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
    glbFile: SHARD.glbFile, builderScript: `build_${SHARD.id}.mjs`,
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: safeHex(SHARD.uiAccentHex),
    parts: SHARD.requiredParts.slice(),
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: doorW, heightM: doorH, position: [0, 0.18, r3(frontZ)] }],
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(`Built ${SHARD.id} -> ${res.stats.triangles} tris | ${res.stats.kb} KB | minY=${res.stats.bboxMin[1]}`);
}
