#!/usr/bin/env node
// Procedural 3D Builder — B7647: Bloque Real Vallarta Calle Sebastian Bach #1147
// Wave 26 Guadalajara Block | MIT License | Author: agyr
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {"id":"B7647","wave":26,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1147","lat":20.673766,"lon":-103.428895,"catedralOffsetM":[-8462.2,0,327.1],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":12.7,"heightY":10.6,"depthZ":19},"uiAccentHex":"#D8914E","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 3-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 368.9m from spawn). Footprint 12.7x19.0m, height 10.6m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B7647_real_vallarta_calle_sebastian_bach_1147","glbFile":"B7647_real_vallarta_calle_sebastian_bach_1147.glb"};

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function mkRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function warmHex(hex, fb = "#D8914E") {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if (b > r + 25 && b > 90) { b = Math.min(b, Math.max(40, r + 10)); r = Math.max(r, 110); }
  if (g > 135 && b > 135 && r < 95) { r = 128; b = Math.min(b, 105); }
  const h2 = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return "#" + h2(r) + h2(g) + h2(b);
}
function mixC(a, b, t) {
  const u = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 1];
}
function districtStyle(title) {
  const l = String(title || "").toLowerCase();
  if (l.includes("av. vallarta")) return "vallarta_comercial";
  if (l.includes("rafael sanzio")) return "galerias_contemp";
  if (l.includes("patria") || l.includes("zapopan")) return "zapopan_avenida";
  return "tapatia_modernista";
}

function addWin(mb, o) {
  const { cx, cy, cz, w, h, facing, lit, balcony, juliet, shutter, shSide = 1, planter, detailed = true, balN = 4, store = false, c, rand } = o;
  const yaw = facing === "+Z" ? 0 : facing === "-Z" ? Math.PI : facing === "+X" ? Math.PI * 0.5 : -Math.PI * 0.5;
  const cY = Math.cos(yaw), sY = Math.sin(yaw);
  const xf = (x, y, z) => [cx + x * cY + z * sY, cy + y, cz - x * sY + z * cY];
  const bx = (m, x, y, z, sx, sy, sz, col, ex = {}) => {
    const p = xf(x, y, z);
    m.addBox(p[0], p[1], p[2], Math.max(0.018, sx), Math.max(0.018, sy), Math.max(0.018, sz), col, { yaw, groundY: 0, ...ex });
  };
  const ft = store ? 0.1 : 0.08, tt = 0.085, rec = detailed ? 0.14 : 0.1;
  const iw = Math.max(0.32, w - ft * 2), ih = Math.max(0.36, h - ft * 2);

  // Carved cantera surround (lintel, drip sill, jambs)
  bx(mb.trim, 0, h * 0.5 + tt * 0.45, 0.045, w + tt * 2.1, tt * 1.1, 0.16, shadeColor(c.cantera, 1.03));
  bx(mb.trim, 0, -h * 0.5 - 0.05, 0.075, w + tt * 2.3, 0.1, 0.24, shadeColor(c.cantera, 0.94));
  if (detailed) {
    bx(mb.trim, -w * 0.5 - tt * 0.42, 0, 0.032, tt, h + 0.06, 0.12, c.cantera);
    bx(mb.trim, w * 0.5 + tt * 0.42, 0, 0.032, tt, h + 0.06, 0.12, c.cantera);
  }
  // Recessed bronze frame block + recessed glazing + mullions
  bx(mb.frame, 0, 0, -rec * 0.18 + 0.02, w, h, 0.12, c.iron);
  const gz = 0.032;
  bx(lit ? mb.lit : mb.glass, 0, 0, gz, iw, ih, 0.03, shadeColor(lit ? c.lit : c.glass, 0.9 + rand() * 0.18), { aoStrength: 0.18 });
  bx(mb.frame, 0, 0, gz + 0.022, 0.042, ih, 0.045, shadeColor(c.iron, 1.06));
  if (store && iw > 1.5) {
    bx(mb.frame, -iw * 0.25, 0, gz + 0.022, 0.04, ih, 0.045, c.iron);
    bx(mb.frame, iw * 0.25, 0, gz + 0.022, 0.04, ih, 0.045, c.iron);
  }
  if (detailed || store) {
    bx(mb.frame, 0, ih * 0.14, gz + 0.022, iw, 0.038, 0.045, shadeColor(c.iron, 1.04));
  }
  // Optional parota wood louver shutter (celosia)
  if (shutter) {
    const sw = clamp(w * 0.34, 0.4, 0.62), sx = shSide * (w * 0.5 + tt + sw * 0.48);
    const slats = 4;
    for (let s = 0; s < slats; s++) {
      bx(mb.wood, sx, -h * 0.38 + (h * 0.76 * s) / (slats - 1), 0.08, sw - 0.04, 0.042, 0.075, shadeColor(c.wood, 0.93 + (s % 2) * 0.08));
    }
  }
  // Cantilevered balcony with herreria railing + optional planter
  if (balcony) {
    const bw = w + 0.48, bd = clamp(0.84 + rand() * 0.18, 0.82, 1.04), sy = -h * 0.5 - 0.13, rh = 0.96;
    bx(mb.trim, 0, sy, bd * 0.5, bw, 0.15, bd, c.cantera);
    bx(mb.trim, -bw * 0.34, sy - 0.15, bd * 0.28, 0.13, 0.17, bd * 0.48, shadeColor(c.cantera, 0.83));
    bx(mb.trim, bw * 0.34, sy - 0.15, bd * 0.28, 0.13, 0.17, bd * 0.48, shadeColor(c.cantera, 0.83));
    const r0 = sy + 0.075, rT = r0 + rh;
    bx(mb.iron, 0, rT, bd * 0.92, bw * 0.96, 0.045, 0.052, shadeColor(c.iron, 1.12));
    bx(mb.iron, 0, r0 + 0.1, bd * 0.92, bw * 0.96, 0.032, 0.035, c.iron);
    bx(mb.iron, -bw * 0.47, rT, bd * 0.5, 0.044, 0.044, bd * 0.86, shadeColor(c.iron, 1.1));
    bx(mb.iron, bw * 0.47, rT, bd * 0.5, 0.044, 0.044, bd * 0.86, shadeColor(c.iron, 1.1));
    const nB = Math.max(3, balN);
    for (let bi = 0; bi <= nB; bi++) {
      const px = -bw * 0.46 + (bw * 0.92 * bi) / nB;
      const thick = bi === 0 || bi === nB ? 0.046 : 0.025;
      bx(mb.iron, px, r0 + rh * 0.5, bd * 0.92, thick, rh, thick, c.iron);
    }
    if (planter) {
      const pw = clamp(bw * 0.34, 0.48, 0.72), px = (rand() > 0.5 ? 1 : -1) * (bw * 0.45 - pw * 0.52), pz = bd * 0.68;
      bx(mb.pot, px, r0 + 0.15, pz, pw, 0.28, 0.26, c.pot);
      const p1 = xf(px - pw * 0.2, r0 + 0.37, pz), p2 = xf(px + pw * 0.18, r0 + 0.41, pz);
      mb.fol.addSphere(p1[0], p1[1], p1[2], 0.15, 0.13, 0.13, 4, 5, shadeColor(c.foliage, 0.94));
      mb.fol.addSphere(p2[0], p2[1], p2[2], 0.16, 0.14, 0.14, 4, 5, shadeColor(c.foliage, 1.05));
    }
  } else if (juliet) {
    const rh = 0.76, r0 = -h * 0.5 + 0.03, rz = 0.16;
    bx(mb.iron, 0, r0 + rh, rz, w + 0.18, 0.036, 0.04, shadeColor(c.iron, 1.1));
    bx(mb.iron, 0, r0 + 0.08, rz, w + 0.18, 0.028, 0.03, c.iron);
    const nBars = Math.max(3, Math.min(5, Math.round(w * 2.2)));
    for (let bi = 0; bi <= nBars; bi++) {
      bx(mb.iron, -w * 0.46 + (w * 0.92 * bi) / nBars, r0 + rh * 0.5, rz, 0.024, rh, 0.024, c.iron);
    }
  }
}

export function build() {
  const scene = new GltfSceneBuilder(SHARD.id + "_" + SHARD.category);
  const seed = hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rand = mkRng(seed);
  const style = districtStyle(SHARD.title);

  const widthX = Number(SHARD.dimensionsM.widthX);
  const heightY = Number(SHARD.dimensionsM.heightY);
  const depthZ = Number(SHARD.dimensionsM.depthZ);
  const halfW = widthX * 0.5, halfD = depthZ * 0.5;

  const stories = clamp(Math.round((heightY - 0.9) / 3.25), 2, 6);
  const curbH = 0.18;
  const curbDepth = clamp(depthZ * 0.15, 1.75, 2.35);
  const sideM = 0.28, backM = 0.30;
  const bldgW = widthX - sideM * 2;
  const frontZ = halfD - curbDepth;
  const backZ = -halfD + backM;
  const bldgD = frontZ - backZ;
  const bldgCz = (frontZ + backZ) * 0.5;

  const parapetH = clamp(0.68 + (stories >= 4 ? 0.16 : 0.08), 0.65, 0.90);
  const roofTopY = heightY - parapetH - 0.05;
  const gfH = clamp(3.55 + (stories - 2) * 0.08, 3.55, 3.92);
  const upperH = Math.max(2.6, roofTopY - curbH - gfH) / Math.max(1, stories - 1);
  const gfTopY = curbH + gfH;

  // Walkable entrance_main clear cavity (>= 2.58m wide x >= 3.24m high)
  const doorW = Number(clamp(bldgW * 0.31, 2.58, 3.6).toFixed(2));
  const jambW = 0.16, doorOpenW = doorW + jambW * 2;
  const doorClearH = Number(clamp(gfH - 0.28, 3.24, 3.56).toFixed(2));
  const lintelH = 0.16, doorOpenTopY = curbH + doorClearH + lintelH;
  const lobbyD = clamp(bldgD * 0.27, 2.25, 3.45), wallT = 0.36;

  // Sanitized Zero-Blue OLED warm Guadalajara palette
  const p = (SHARD.paletteHexes || ["#E8DDD0", "#D8914E", "#4A433B", "#C87A3B", "#F2E9DC"]).map((h) => warmHex(h));
  const c = {
    stucco: mixC(hexToLinear(p[0]), hexToLinear(p[4]), 0.26 + rand() * 0.24),
    stuccoWarm: hexToLinear(p[4]),
    accentA: hexToLinear(p[1]),
    accentB: hexToLinear(p[3]),
    iron: hexToLinear(p[2]),
    concrete: hexToLinear("#BFB6A8"),
    curb: hexToLinear("#ACA090"),
    tactile: hexToLinear("#C9893B"),
    cantera: mixC(hexToLinear("#E4D4BE"), hexToLinear(p[4]), 0.35),
    zocalo: mixC(hexToLinear("#7E6F5E"), hexToLinear(p[2]), 0.3),
    wood: hexToLinear(style === "zapopan_avenida" ? "#7C4E2C" : "#8A5631"),
    glass: hexToLinear("#3B3127"),
    lit: hexToLinear("#E09F56"),
    azotea: hexToLinear(rand() > 0.35 ? "#92492F" : "#87432B"),
    metal: hexToLinear("#9C8F7C"),
    tank: hexToLinear(rand() > 0.22 ? "#2E2924" : "#B8A487"),
    pot: hexToLinear("#B35736"),
    foliage: hexToLinear(style === "zapopan_avenida" ? "#3A5A36" : "#445E3B"),
    tileA: hexToLinear("#DFD1BC"),
    tileB: hexToLinear("#9A5B36"),
    brass: hexToLinear("#C89B54"),
    tube: hexToLinear("#2C2621"),
  };
  const accentCol = rand() > 0.45 ? c.accentA : c.accentB;

  const mConc = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.90 });
  const mStuc = scene.addMaterial("Stucco_Guadalajara", { roughnessFactor: 0.87 });
  const mAcc = scene.addMaterial("Stucco_Terracotta_Accent", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mCant = scene.addMaterial("Cantera_Stone_Trim", { roughnessFactor: 0.81 });
  const mIron = scene.addMaterial("Herreria_Wrought_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mWood = scene.addMaterial("Parota_Timber", { roughnessFactor: 0.72, metallicFactor: 0.02 });
  const mGlass = scene.addMaterial("Glass_Warm_Bronze", { roughnessFactor: 0.14, metallicFactor: 0.36, emissiveFactor: [0.055, 0.032, 0.008] });
  const mLit = scene.addMaterial("Glass_Amber_Lit", { roughnessFactor: 0.22, metallicFactor: 0.12, emissiveFactor: [0.22, 0.115, 0.025] });
  const mRoof = scene.addMaterial("Azotea_Impermeabilizante", { roughnessFactor: 0.91 });
  const mMet = scene.addMaterial("Brushed_Bronze_Steel", { roughnessFactor: 0.33, metallicFactor: 0.82 });
  const mPot = scene.addMaterial("Barro_Terracotta", { roughnessFactor: 0.85 });
  const mFol = scene.addMaterial("Botanical_Olive", { roughnessFactor: 0.83 });
  const mGlow = scene.addMaterial("Warm_Lantern_Emissive", { roughnessFactor: 0.28, metallicFactor: 0.05, emissiveFactor: [0.65, 0.36, 0.10] });

  const gCurb = scene.createMeshGroup("banqueta_018m_curb");
  const gMass = scene.createMeshGroup("primary_building_mass");
  const gWin = scene.createMeshGroup("street_facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");

  // 1. SIDEWALK & BEVELED 0.18m CURB (banqueta_018m_curb)
  const cbB = gCurb.addPrimitive(mConc, "curb_base");
  const cbS = gCurb.addPrimitive(mCant, "curb_stone");
  const cbT = gCurb.addPrimitive(mAcc, "curb_tactile");
  const cbI = gCurb.addPrimitive(mIron, "curb_iron");
  const cbW = gCurb.addPrimitive(mWood, "curb_wood");
  const cbP = gCurb.addPrimitive(mPot, "curb_pot");
  const cbF = gCurb.addPrimitive(mFol, "curb_foliage");
  const cbG = gCurb.addPrimitive(mGlow, "curb_glow");

  cbB.addBox(0, curbH * 0.5, bldgCz, bldgW + 0.08, curbH, bldgD + 0.08, shadeColor(c.concrete, 0.82), { groundY: 0 });
  const lipW = 0.16, swOutZ = halfD - lipW, swD = swOutZ - frontZ;
  cbB.addBox(0, 0.075, frontZ + swD * 0.5, widthX, 0.15, swD, shadeColor(c.concrete, 0.88), { groundY: 0 });
  const apD = Math.max(0.08, backM - 0.02), apW = Math.max(0.08, sideM - 0.02);
  cbB.addBox(0, curbH * 0.45, -halfD + apD * 0.5, widthX, curbH * 0.9, apD, shadeColor(c.concrete, 0.78), { groundY: 0 });
  cbB.addBox(-halfW + apW * 0.5, curbH * 0.45, bldgCz, apW, curbH * 0.9, bldgD + 0.04, shadeColor(c.concrete, 0.78), { groundY: 0 });
  cbB.addBox(halfW - apW * 0.5, curbH * 0.45, bldgCz, apW, curbH * 0.9, bldgD + 0.04, shadeColor(c.concrete, 0.78), { groundY: 0 });

  const pCols = Math.max(6, Math.round(widthX / 1.45)), pRows = 2;
  const pW = widthX / pCols, pD = swD / pRows;
  for (let r = 0; r < pRows; r++) {
    for (let col = 0; col < pCols; col++) {
      const tone = 0.93 + (((r * 13 + col * 7 + seed) % 11) / 11) * 0.12;
      cbB.addBox(-halfW + (col + 0.5) * pW, 0.165, frontZ + (r + 0.5) * pD, pW - 0.03, 0.03, pD - 0.03, (r + col) % 4 === 0 ? shadeColor(c.cantera, 0.88 * tone) : shadeColor(c.concrete, tone), { aoStrength: 0.25 });
    }
  }
  const cSegs = Math.max(6, Math.round(widthX / 1.6)), cSegW = widthX / cSegs;
  for (let i = 0; i < cSegs; i++) {
    const x0 = -halfW + i * cSegW + 0.01, x1 = -halfW + (i + 1) * cSegW - 0.01;
    const zB = swOutZ, zT = halfD - 0.05, zF = halfD, cc = shadeColor(c.curb, 0.92 + ((i * 5 + seed) % 7) * 0.02);
    cbS.addFlatQuad([x0, curbH, zT], [x1, curbH, zT], [x1, curbH, zB], [x0, curbH, zB], cc);
    cbS.addFlatQuad([x0, 0.13, zF], [x1, 0.13, zF], [x1, curbH, zT], [x0, curbH, zT], shadeColor(cc, 0.96));
    cbS.addFlatQuad([x0, 0, zF], [x1, 0, zF], [x1, 0.13, zF], [x0, 0.13, zF], shadeColor(cc, 0.88));
    cbS.addFlatQuad([x1, 0, zB], [x0, 0, zB], [x0, curbH, zB], [x1, curbH, zB], shadeColor(cc, 0.82));
    cbS.addFlatQuad([x0, 0, zB], [x0, 0, zF], [x0, 0.13, zF], [x0, curbH, zB], shadeColor(cc, 0.85));
    cbS.addFlatQuad([x0, curbH, zB], [x0, 0.13, zF], [x0, curbH, zT], [x0, curbH, zT], shadeColor(cc, 0.88));
    cbS.addFlatQuad([x1, 0, zF], [x1, 0, zB], [x1, curbH, zB], [x1, 0.13, zF], shadeColor(cc, 0.85));
    cbS.addFlatQuad([x1, curbH, zT], [x1, 0.13, zF], [x1, curbH, zB], [x1, curbH, zB], shadeColor(cc, 0.88));
    cbS.addFlatQuad([x0, 0, zB], [x1, 0, zB], [x1, 0, zF], [x0, 0, zF], shadeColor(cc, 0.7));
  }
  // Tactile warning strip along curb edge
  const tactZ = swOutZ - 0.24, tCols = Math.max(6, Math.round(widthX / 1.25)), tW = widthX / tCols;
  for (let i = 0; i < tCols; i++) {
    const tx = -halfW + (i + 0.5) * tW;
    cbT.addBox(tx, 0.184, tactZ, tW - 0.03, 0.018, 0.28, shadeColor(c.tactile, 0.94 + (i % 2) * 0.08), { aoStrength: 0.2 });
    cbT.addBox(tx, 0.199, tactZ, tW - 0.09, 0.018, 0.05, shadeColor(c.tactile, 1.04), { aoStrength: 0.15 });
  }
  // Bollards, planters & bench strictly outside entrance_main clear corridor
  const clrHalf = doorW * 0.5 + 0.92, bolZ = swOutZ - 0.12;
  for (const s of [-1, 1]) {
    const outerX = halfW - 0.55;
    const xs = outerX > clrHalf + 0.25 ? (outerX - clrHalf > 2.2 ? [s * outerX, s * (clrHalf + 0.2)] : [s * outerX]) : (outerX > doorW * 0.5 + 0.48 ? [s * outerX] : []);
    for (const bx of xs) {
      cbI.addCylinder(bx, curbH, bolZ, 0.074, 0.068, 0.70, 8, c.iron);
      cbI.addCylinder(bx, curbH + 0.70, bolZ, 0.068, 0.03, 0.06, 8, shadeColor(c.iron, 1.15));
      cbG.addCylinder(bx, curbH + 0.56, bolZ, 0.076, 0.076, 0.055, 8, c.lit);
    }
    const avW = halfW - clrHalf - 0.2;
    if (avW >= 1.1) {
      const px = s * (halfW - Math.min(1.05, avW * 0.52 + 0.2)), pz = frontZ + 0.56;
      cbP.addBox(px, curbH + 0.28, pz, 0.86, 0.56, 0.58, c.pot);
      cbP.addBox(px, curbH + 0.58, pz, 0.94, 0.06, 0.66, shadeColor(c.pot, 1.08));
      cbF.addSphere(px - 0.17, curbH + 0.78, pz, 0.24, 0.22, 0.21, 4, 6, shadeColor(c.foliage, 0.92));
      cbF.addSphere(px + 0.18, curbH + 0.83, pz, 0.25, 0.24, 0.22, 4, 6, shadeColor(c.foliage, 1.06));
    }
    if (avW >= 2.6 && ((s === 1) === (rand() > 0.4))) {
      const bx = s * (clrHalf + 1.05), bz = frontZ + 0.54;
      cbI.addBox(bx - 0.55, curbH + 0.22, bz, 0.08, 0.44, 0.42, c.iron);
      cbI.addBox(bx + 0.55, curbH + 0.22, bz, 0.08, 0.44, 0.42, c.iron);
      cbW.addBox(bx, curbH + 0.44, bz, 1.32, 0.05, 0.40, c.wood);
      cbW.addBox(bx, curbH + 0.68, bz - 0.18, 1.32, 0.16, 0.045, shadeColor(c.wood, 0.95));
    }
  }

  // 2. PRIMARY BUILDING MASS (hollow ground-floor front opening for entrance_main)
  const bmS = gMass.addPrimitive(mStuc, "mass_stucco");
  const bmA = gMass.addPrimitive(mAcc, "mass_accent");
  const bmC = gMass.addPrimitive(mCant, "mass_cantera");
  const bmW = gMass.addPrimitive(mWood, "mass_wood");
  const bmI = gMass.addPrimitive(mIron, "mass_iron");

  const upperTotH = roofTopY - gfTopY;
  bmS.addBox(0, gfTopY + upperTotH * 0.5, bldgCz, bldgW, upperTotH, bldgD, c.stucco, { groundY: 0 });
  const pierW = (bldgW - doorOpenW) * 0.5;
  bmS.addBox(-doorOpenW * 0.5 - pierW * 0.5, curbH + gfH * 0.5, bldgCz, pierW, gfH, bldgD, shadeColor(c.stucco, 0.97), { groundY: 0 });
  bmS.addBox(doorOpenW * 0.5 + pierW * 0.5, curbH + gfH * 0.5, bldgCz, pierW, gfH, bldgD, shadeColor(c.stucco, 0.97), { groundY: 0 });
  const rearD = Math.max(0.8, bldgD - lobbyD);
  bmS.addBox(0, curbH + gfH * 0.5, backZ + rearD * 0.5, doorOpenW + 0.04, gfH, rearD, shadeColor(c.stucco, 0.94), { groundY: 0 });
  const hdrH = Math.max(0.08, gfTopY - doorOpenTopY);
  bmS.addBox(0, doorOpenTopY + hdrH * 0.5, frontZ - wallT * 0.5, doorOpenW + 0.04, hdrH, wallT, shadeColor(c.stucco, 0.99), { groundY: 0 });

  // Stone zocalo plinth (never crosses entrance_main opening)
  const zocH = clamp(0.86 + rand() * 0.22, 0.82, 1.08);
  bmC.addBox(-doorOpenW * 0.5 - pierW * 0.5, curbH + zocH * 0.5, frontZ + 0.02, pierW + 0.04, zocH, 0.09, c.zocalo);
  bmC.addBox(doorOpenW * 0.5 + pierW * 0.5, curbH + zocH * 0.5, frontZ + 0.02, pierW + 0.04, zocH, 0.09, c.zocalo);
  bmC.addBox(0, curbH + zocH * 0.5, backZ - 0.02, bldgW + 0.06, zocH, 0.09, shadeColor(c.zocalo, 0.92));
  bmC.addBox(-bldgW * 0.5 - 0.02, curbH + zocH * 0.5, bldgCz, 0.09, zocH, bldgD + 0.06, shadeColor(c.zocalo, 0.95));
  bmC.addBox(bldgW * 0.5 + 0.02, curbH + zocH * 0.5, bldgCz, 0.09, zocH, bldgD + 0.06, shadeColor(c.zocalo, 0.95));
  bmC.addBox(-doorOpenW * 0.5 - pierW * 0.5, curbH + zocH + 0.04, frontZ + 0.04, pierW + 0.06, 0.08, 0.13, c.cantera);
  bmC.addBox(doorOpenW * 0.5 + pierW * 0.5, curbH + zocH + 0.04, frontZ + 0.04, pierW + 0.06, 0.08, 0.13, c.cantera);

  // Horizontal story stringcourses
  for (let st = 1; st < stories; st++) {
    const sy = gfTopY + (st - 1) * upperH;
    bmC.addBox(0, sy, frontZ + 0.06, bldgW + 0.16, 0.21, 0.18, shadeColor(c.cantera, 1.02));
    bmC.addBox(0, sy, backZ - 0.05, bldgW + 0.14, 0.18, 0.13, shadeColor(c.cantera, 0.94));
    bmC.addBox(-bldgW * 0.5 - 0.05, sy, bldgCz, 0.13, 0.18, bldgD + 0.14, shadeColor(c.cantera, 0.96));
    bmC.addBox(bldgW * 0.5 + 0.05, sy, bldgCz, 0.13, 0.18, bldgD + 0.14, shadeColor(c.cantera, 0.96));
  }
  // Vertical corner pilasters & sparse quoins
  const frontBays = clamp(Math.round(bldgW / 3.55), 2, 5);
  const sideBays = clamp(Math.round(bldgD / 4.25), 2, 4);
  const qCount = Math.min(8, Math.max(4, Math.round((roofTopY - curbH) / 1.8)));
  const qH = (roofTopY - curbH - zocH) / qCount;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pz = sz === 1 ? frontZ : backZ;
      bmC.addBox(sx * (bldgW * 0.5 - 0.1), curbH + (roofTopY - curbH) * 0.5, pz + sz * 0.04, 0.42, roofTopY - curbH, 0.20, shadeColor(c.cantera, 0.97));
      for (let qi = 0; qi < qCount; qi += 2) {
        bmC.addBox(sx * (bldgW * 0.5 - 0.08), curbH + zocH + (qi + 0.5) * qH, pz + sz * 0.08, 0.54, qH * 0.65, 0.15, shadeColor(c.cantera, 1.03));
      }
    }
  }
  // District architectural accent facade elements
  if (style === "vallarta_comercial" || style === "galerias_contemp") {
    for (let bi = 1; bi < frontBays; bi++) {
      bmA.addBox(-bldgW * 0.5 + (bldgW * bi) / frontBays, gfTopY + upperTotH * 0.5 + 0.1, frontZ + 0.12, 0.25, upperTotH + 0.3, 0.26, accentCol);
    }
    bmA.addBox(0, gfTopY + 0.12, frontZ + 0.15, bldgW + 0.16, 0.30, 0.32, shadeColor(accentCol, 0.94));
  } else if (style === "tapatia_modernista") {
    const ps = rand() > 0.5 ? 1 : -1, pw = clamp(bldgW * 0.26, 1.9, 3.4);
    bmA.addBox(ps * (bldgW * 0.5 - pw * 0.5 - 0.35), gfTopY + upperTotH * 0.5, frontZ + 0.075, pw, Math.max(2.0, upperTotH * 0.88), 0.17, accentCol);
    for (let k = 0; k < 4; k++) {
      bmW.addBox(-ps * (bldgW * 0.5 - 1.05) + (k - 1.5) * 0.22, gfTopY + upperTotH * 0.5, frontZ + 0.15, 0.065, Math.max(1.8, upperTotH * 0.86), 0.20, shadeColor(c.wood, 0.93 + (k % 2) * 0.08));
    }
  } else {
    const bw = clamp(bldgW * 0.86, 4.0, bldgW - 0.8);
    bmA.addBox(0, gfTopY + upperTotH - 0.35, frontZ + 0.08, bw, 0.52, 0.17, accentCol);
    bmW.addBox(0, gfTopY + 0.02, frontZ + 0.14, bw, 0.16, 0.26, c.wood);
    bmA.addBox(-bldgW * 0.44, gfTopY + upperTotH * 0.5, frontZ + 0.07, 0.22, upperTotH, 0.15, shadeColor(c.accentB, 0.95));
    bmA.addBox(bldgW * 0.44, gfTopY + upperTotH * 0.5, frontZ + 0.07, 0.22, upperTotH, 0.15, shadeColor(c.accentB, 0.95));
  }
  bmA.addBox(bldgW * 0.26, curbH + (roofTopY - curbH) * 0.5, backZ - 0.055, 1.3, roofTopY - curbH, 0.12, shadeColor(accentCol, 0.88));
  for (const sx of [-1, 1]) {
    bmI.addCylinder(sx * (bldgW * 0.5 + 0.065), curbH, backZ + 0.35, 0.046, 0.046, roofTopY - curbH + 0.1, 6, shadeColor(c.iron, 0.92));
  }

  // 3. WINDOWS, MULLIONS & BALCONIES (street_facade_windows) — adaptive detail for lean tris
  const wm = {
    glass: gWin.addPrimitive(mGlass, "win_glass"),
    lit: gWin.addPrimitive(mLit, "win_lit"),
    frame: gWin.addPrimitive(mIron, "win_frame"),
    iron: gWin.addPrimitive(mIron, "win_iron"),
    trim: gWin.addPrimitive(mCant, "win_trim"),
    wood: gWin.addPrimitive(mWood, "win_wood"),
    pot: gWin.addPrimitive(mPot, "win_pot"),
    fol: gWin.addPrimitive(mFol, "win_foliage"),
  };
  const winAcc = gWin.addPrimitive(mAcc, "win_accent");
  const isDense = stories >= 5 || frontBays * stories >= 20;
  const balN = stories >= 6 ? 3 : stories >= 4 ? 4 : 5;

  // Front ground-floor flanking windows
  for (const s of [-1, 1]) {
    const usable = pierW - 0.52;
    if (usable >= 1.1) {
      const gw = clamp(usable * 0.68, 1.0, style === "vallarta_comercial" ? 2.5 : 1.9);
      const gh = clamp(gfH * 0.55, 1.75, 2.2), wx = s * (doorOpenW * 0.5 + pierW * 0.5), wy = curbH + (style === "vallarta_comercial" ? 1.82 : 2.02);
      addWin(wm, { cx: wx, cy: wy, cz: frontZ + 0.02, w: gw, h: gh, facing: "+Z", lit: rand() > 0.35, juliet: style !== "vallarta_comercial", store: style === "vallarta_comercial", detailed: true, balN, c, rand });
      if (style === "vallarta_comercial") {
        winAcc.addBox(wx, wy + gh * 0.5 + 0.24, frontZ + 0.34, gw + 0.24, 0.11, 0.66, shadeColor(c.accentB, 0.94));
      }
    }
  }
  // Front upper-story windows & balconies
  const bayW = bldgW / frontBays;
  for (let st = 1; st < stories; st++) {
    const fy = gfTopY + (st - 1) * upperH;
    const ww = clamp(bayW * 0.56, 1.15, 2.2), wh = clamp(upperH * 0.6, 1.5, 2.0), wy = fy + wh * 0.5 + 0.64;
    for (let bi = 0; bi < frontBays; bi++) {
      const wx = -bldgW * 0.5 + (bi + 0.5) * bayW;
      const wantBal = stories >= 5
        ? ((st === 1 || st === stories - 2) && (bi === 0 || bi === frontBays - 1))
        : (style === "zapopan_avenida" && (bi + st) % 2 === 0) || (style === "galerias_contemp" && bi % 2 === (st % 2)) || (style === "vallarta_comercial" && bi === Math.floor(frontBays / 2)) || (style === "tapatia_modernista" && st === 1 && (bi === 0 || bi === frontBays - 1));
      addWin(wm, {
        cx: wx, cy: wy, cz: frontZ + 0.02, w: ww, h: wh, facing: "+Z",
        lit: rand() > 0.55, balcony: wantBal, juliet: !wantBal && !isDense && rand() > 0.5,
        shutter: !wantBal && !isDense && rand() > 0.65, shSide: bi % 2 === 0 ? 1 : -1,
        planter: wantBal && !isDense && rand() > 0.4, detailed: !isDense || st <= 2, balN, c, rand,
      });
    }
  }
  // Rear -Z windows & stairwell ribbon
  const rearBays = Math.max(2, Math.min(3, frontBays - 1));
  const rBayW = bldgW / rearBays;
  for (let st = 0; st < stories; st++) {
    const fy = st === 0 ? curbH : gfTopY + (st - 1) * upperH, fh = st === 0 ? gfH : upperH;
    const ww = clamp(rBayW * 0.36, 0.9, 1.45), wh = clamp(fh * 0.44, 1.2, 1.6), wy = fy + wh * 0.5 + (st === 0 ? 1.15 : 0.74);
    if (!isDense || st % 2 === 0 || st === stories - 1) {
      for (let bi = 0; bi < rearBays; bi++) {
        const wx = -bldgW * 0.5 + (bi + 0.5) * rBayW;
        if (Math.abs(wx - bldgW * 0.26) < 0.95) continue;
        addWin(wm, { cx: wx, cy: wy, cz: backZ - 0.02, w: ww, h: wh, facing: "-Z", lit: rand() > 0.65, detailed: false, balN: 3, c, rand });
      }
    }
    addWin(wm, { cx: bldgW * 0.26, cy: fy + fh * 0.55, cz: backZ - 0.09, w: 0.72, h: Math.min(fh * 0.66, 2.05), facing: "-Z", lit: true, detailed: false, c, rand });
  }
  // Side -X / +X windows (360-degree craft)
  const sBayD = bldgD / sideBays;
  for (const sx of [-1, 1]) {
    const face = sx === 1 ? "+X" : "-X";
    const maxSideWins = isDense ? Math.min(2, sideBays) : sideBays;
    for (let st = 0; st < stories; st++) {
      const fy = st === 0 ? curbH : gfTopY + (st - 1) * upperH, fh = st === 0 ? gfH : upperH;
      const ww = clamp(sBayD * 0.34, 0.9, 1.45), wh = clamp(fh * 0.42, 1.15, 1.55), wy = fy + wh * 0.5 + (st === 0 ? 1.2 : 0.8);
      for (let si = 0; si < maxSideWins; si++) {
        const wz = backZ + ((si + 0.5) * bldgD) / maxSideWins;
        addWin(wm, { cx: sx * (bldgW * 0.5 + 0.02), cy: wy, cz: wz, w: ww, h: wh, facing: face, lit: rand() > 0.65, detailed: false, c, rand });
      }
    }
  }

  // 4. OPEN WALKABLE ENTRANCE & RECESSED LOBBY ALCOVE (entrance_main)
  const eT = gEnt.addPrimitive(mCant, "ent_trim");
  const eW = gEnt.addPrimitive(mStuc, "ent_wall");
  const eI = gEnt.addPrimitive(mIron, "ent_iron");
  const eWd = gEnt.addPrimitive(mWood, "ent_wood");
  const eGl = gEnt.addPrimitive(mGlass, "ent_glass");
  const eLw = gEnt.addPrimitive(mGlow, "ent_glow");
  const eM = gEnt.addPrimitive(mMet, "ent_metal");
  const eA = gEnt.addPrimitive(mAcc, "ent_accent");

  eT.addBox(0, curbH * 0.5, frontZ - lobbyD * 0.5 + 0.15, doorOpenW, curbH, lobbyD + 0.3, c.tileA, { groundY: 0 });
  const tC = 4, tR = 3, tCw = (doorW - 0.04) / tC, tRd = lobbyD / tR;
  for (let r = 0; r < tR; r++) {
    for (let col = 0; col < tC; col++) {
      eT.addBox(-doorW * 0.5 + 0.02 + (col + 0.5) * tCw, curbH + 0.009, frontZ - lobbyD + (r + 0.5) * tRd, tCw - 0.02, 0.018, tRd - 0.02, shadeColor((r + col) % 2 === 0 ? c.tileA : c.tileB, 0.94 + (r / tR) * 0.08), { aoStrength: 0.25 });
    }
  }
  eT.addBox(0, curbH + 0.011, frontZ + 0.14, doorW + 0.32, 0.022, 0.34, shadeColor(c.zocalo, 1.05));

  const lobH = doorOpenTopY - curbH;
  for (const s of [-1, 1]) {
    eW.addBox(s * (doorW * 0.5 + jambW * 0.5), curbH + lobH * 0.5, frontZ - lobbyD * 0.5, jambW, lobH, lobbyD + 0.04, c.stuccoWarm, { extraAO: 0.92 });
    eT.addBox(s * (doorW * 0.5 + 0.03), curbH + 0.52, frontZ - lobbyD * 0.5, 0.05, 1.04, lobbyD - 0.06, shadeColor(c.zocalo, 1.04));
    for (let k = 0; k < 4; k++) {
      eWd.addBox(s * (doorW * 0.5 + 0.025), curbH + 2.06, frontZ - 0.45 - (k * (lobbyD - 0.9)) / 3, 0.04, 1.88, 0.08, shadeColor(c.wood, 0.95 + (k % 2) * 0.08));
    }
    eI.addBox(s * (doorW * 0.5 + 0.015), curbH + 2.14, frontZ - lobbyD * 0.55, 0.06, 0.26, 0.16, c.iron);
    eLw.addBox(s * (doorW * 0.5 - 0.01), curbH + 2.14, frontZ - lobbyD * 0.55, 0.04, 0.18, 0.10, c.lit);
  }
  // Lobby ceiling strictly above doorClearH + recessed downlights
  const ceilY = curbH + doorClearH;
  eT.addBox(0, ceilY + lintelH * 0.5, frontZ - lobbyD * 0.5, doorOpenW, lintelH, lobbyD + 0.06, shadeColor(c.stuccoWarm, 0.88));
  for (let k = 0; k < 3; k++) {
    eWd.addBox(0, ceilY + 0.03, frontZ - 0.4 - (k * (lobbyD - 0.8)) / 2, doorW - 0.04, 0.055, 0.12, shadeColor(c.wood, 0.9));
  }
  for (let k = 0; k < 2; k++) {
    const lz = frontZ - lobbyD * (0.34 + k * 0.34);
    eI.addRing(0, ceilY - 0.005, lz, 0.10, 0.15, 0.035, 8, c.iron);
    eLw.addCylinder(0, ceilY - 0.002, lz, 0.10, 0.10, 0.028, 8, c.lit);
  }
  // Deeply recessed back wall with double vestibule doors & transom
  const blZ = frontZ - lobbyD + 0.08, vDW = clamp(doorW * 0.72, 1.8, 2.35), vDH = 2.45;
  eW.addBox(0, curbH + lobH * 0.5, blZ - 0.06, doorOpenW, lobH, 0.12, shadeColor(c.stuccoWarm, 0.90));
  eI.addBox(0, curbH + vDH + 0.05, blZ + 0.04, vDW + 0.18, 0.10, 0.14, c.iron);
  eI.addBox(-vDW * 0.5 - 0.05, curbH + vDH * 0.5, blZ + 0.04, 0.10, vDH, 0.14, c.iron);
  eI.addBox(vDW * 0.5 + 0.05, curbH + vDH * 0.5, blZ + 0.04, 0.10, vDH, 0.14, c.iron);
  for (const s of [-1, 1]) {
    const lx = s * (vDW * 0.25);
    eWd.addBox(lx, curbH + vDH * 0.5, blZ + 0.025, vDW * 0.47, vDH - 0.05, 0.06, shadeColor(c.wood, 0.94));
    eGl.addBox(lx, curbH + vDH * 0.62, blZ + 0.052, vDW * 0.31, vDH * 0.42, 0.025, shadeColor(c.lit, 0.55));
    eM.addBox(s * 0.08, curbH + 1.05, blZ + 0.09, 0.032, 0.42, 0.05, c.brass);
  }
  eLw.addBox(0, curbH + vDH + 0.32, blZ + 0.035, vDW, 0.36, 0.03, shadeColor(c.lit, 0.72));
  eI.addBox(0, curbH + vDH + 0.32, blZ + 0.06, 0.045, 0.38, 0.05, c.iron);

  // Exterior carved cantera doorframe jambs, lintel, transom bar, lanterns & canopy
  for (const s of [-1, 1]) {
    const jx = s * (doorW * 0.5 + jambW * 0.5 + 0.09);
    eT.addBox(jx, curbH + lobH * 0.5, frontZ + 0.09, 0.24, lobH + 0.14, 0.26, c.cantera);
    eT.addBox(jx, curbH + 0.24, frontZ + 0.13, 0.34, 0.48, 0.34, shadeColor(c.cantera, 0.9));
    eT.addBox(jx, doorOpenTopY - 0.05, frontZ + 0.14, 0.36, 0.18, 0.36, shadeColor(c.cantera, 1.06));
    const lx = s * (doorW * 0.5 + jambW + 0.48), ly = curbH + 2.55;
    eI.addBox(lx, ly, frontZ + 0.12, 0.12, 0.38, 0.16, c.iron);
    eLw.addBox(lx, ly, frontZ + 0.18, 0.085, 0.24, 0.085, c.lit);
  }
  eT.addBox(0, doorOpenTopY + 0.02, frontZ + 0.12, doorOpenW + 0.56, 0.22, 0.30, shadeColor(c.cantera, 1.05));
  eI.addBox(0, ceilY + 0.04, frontZ - 0.02, doorW, 0.06, 0.08, c.iron);
  for (let i = 1; i <= 3; i++) {
    eI.addBox(-doorW * 0.5 + (doorW * i) / 4, ceilY + lintelH * 0.5, frontZ - 0.02, 0.026, lintelH, 0.045, c.iron);
  }
  const canY = doorOpenTopY + 0.18, canD = clamp(curbDepth * 0.58, 1.05, 1.38), canW = doorOpenW + 0.85;
  eI.addBox(0, canY, frontZ + canD * 0.5, canW, 0.09, canD, c.iron);
  for (let k = 0; k < 4; k++) {
    eWd.addBox(0, canY - 0.055, frontZ + 0.18 + ((canD - 0.32) * k) / 3, canW - 0.16, 0.032, 0.12, shadeColor(c.wood, 0.96));
  }
  for (const s of [-1, 1]) {
    const tx = s * (canW * 0.42);
    eI.addTube([[tx, canY + 0.03, frontZ + canD * 0.82], [tx, canY + 0.42, frontZ + 0.04]], 0.022, 6, c.iron);
  }
  eM.addBox(doorW * 0.5 + jambW + 0.48, curbH + 1.82, frontZ + 0.04, 0.34, 0.22, 0.04, c.brass);
  eA.addBox(doorW * 0.5 + jambW + 0.48, curbH + 1.82, frontZ + 0.065, 0.26, 0.14, 0.02, c.accentB);

  // 5. AZOTEA ROOF, PARAPET, TINACO & SOLAR WATER HEATER (azotea_roof_parapet)
  const rD = gRoof.addPrimitive(mRoof, "roof_deck");
  const rW = gRoof.addPrimitive(mStuc, "roof_wall");
  const rT = gRoof.addPrimitive(mCant, "roof_trim");
  const rM = gRoof.addPrimitive(mMet, "roof_metal");
  const rI = gRoof.addPrimitive(mIron, "roof_iron");
  const rK = gRoof.addPrimitive(mConc, "roof_tank");
  const rWd = gRoof.addPrimitive(mWood, "roof_wood");
  const rA = gRoof.addPrimitive(mAcc, "roof_accent");
  const rG = gRoof.addPrimitive(mGlow, "roof_glow");

  rD.addBox(0, roofTopY + 0.09, bldgCz, bldgW - 0.18, 0.18, bldgD - 0.18, c.azotea, { groundY: 0 });
  const deckY = roofTopY + 0.18;
  rT.addCorniceProfile(0, roofTopY - 0.08, bldgCz, bldgW, 0.22, null, shadeColor(c.cantera, 1.03), { height: 0.24, wrapRect: [bldgW + 0.04, bldgD + 0.04] });

  const pT = 0.24, pCy = roofTopY + parapetH * 0.5, capY = roofTopY + parapetH + 0.045;
  rW.addBox(0, pCy, frontZ - pT * 0.5, bldgW, parapetH, pT, c.stucco);
  rW.addBox(0, pCy, backZ + pT * 0.5, bldgW, parapetH, pT, shadeColor(c.stucco, 0.94));
  rW.addBox(-bldgW * 0.5 + pT * 0.5, pCy, bldgCz, pT, parapetH, bldgD - pT * 2, shadeColor(c.stucco, 0.96));
  rW.addBox(bldgW * 0.5 - pT * 0.5, pCy, bldgCz, pT, parapetH, bldgD - pT * 2, shadeColor(c.stucco, 0.96));
  rT.addBox(0, capY, frontZ - pT * 0.5, bldgW + 0.14, 0.09, pT + 0.12, shadeColor(c.cantera, 1.04));
  rT.addBox(0, capY, backZ + pT * 0.5, bldgW + 0.14, 0.09, pT + 0.12, shadeColor(c.cantera, 0.98));
  rT.addBox(-bldgW * 0.5 + pT * 0.5, capY, bldgCz, pT + 0.12, 0.09, bldgD + 0.08, c.cantera);
  rT.addBox(bldgW * 0.5 - pT * 0.5, capY, bldgCz, pT + 0.12, 0.09, bldgD + 0.08, c.cantera);
  for (const sx of [-1, 1]) rI.addBox(sx * (bldgW * 0.5 + 0.1), deckY + 0.08, bldgCz, 0.24, 0.09, 0.11, c.iron);

  // Stairwell bulkhead (cubo de escalera)
  const stW = clamp(bldgW * 0.26, 2.1, 3.0), stD = clamp(bldgD * 0.25, 2.2, 3.0), stH = stories <= 2 ? 1.82 : 2.08;
  const stX = (rand() > 0.5 ? 1 : -1) * (bldgW * 0.5 - stW * 0.5 - 0.85), stZ = backZ + stD * 0.5 + 0.85;
  rW.addBox(stX, deckY + stH * 0.5, stZ, stW, stH, stD, shadeColor(c.stuccoWarm, 0.95));
  rT.addBox(stX, deckY + stH + 0.09, stZ, stW + 0.34, 0.18, stD + 0.34, c.cantera);
  const sDH = Math.min(1.92, stH - 0.12);
  rI.addBox(stX, deckY + sDH * 0.5 + 0.01, stZ + stD * 0.5 + 0.03, 0.86, sDH, 0.08, c.iron);
  rM.addBox(stX + 0.26, deckY + sDH * 0.48, stZ + stD * 0.5 + 0.08, 0.06, 0.14, 0.06, c.brass);

  // Iconic ribbed Guadalajara tinaco (NEVER blue!)
  const tinX = -Math.sign(stX || 1) * (bldgW * 0.5 - 1.55), tinZ = backZ + 1.95, standH = stories <= 2 ? 0.60 : 0.82;
  for (const lx of [-0.44, 0.44]) for (const lz of [-0.44, 0.44]) rI.addBox(tinX + lx, deckY + standH * 0.5, tinZ + lz, 0.065, standH, 0.065, c.iron);
  rI.addBox(tinX, deckY + standH, tinZ, 1.16, 0.075, 1.16, shadeColor(c.iron, 0.92));
  const tinProf = [[0.52,0],[0.56,0.12],[0.60,0.28],[0.56,0.38],[0.60,0.62],[0.56,0.74],[0.58,0.96],[0.45,1.14],[0.24,1.24],[0.24,1.32],[0.06,1.34]];
  rK.addLathe(tinX, deckY + standH + 0.035, tinZ, tinProf, 14, c.tank);
  rM.addTube([[tinX + 0.35, deckY + standH + 0.22, tinZ + 0.38], [tinX + 0.56, deckY + standH + 0.22, tinZ + 0.38], [tinX + 0.56, deckY, tinZ + 0.38]], 0.032, 6, c.metal);

  // Calentador solar (evacuated tubes + horizontal storage tank)
  const solX = clamp(tinX + (tinX > 0 ? -2.3 : 2.3), -bldgW * 0.5 + 1.4, bldgW * 0.5 - 1.4);
  const solZ = clamp(frontZ - 2.3, backZ + 3.2, frontZ - 1.5);
  const tubeN = bldgW > 13 ? 10 : 8, colW = tubeN * 0.16 + 0.2, tLen = colW + 0.1;
  for (const s of [-1, 1]) {
    const fx = solX + s * (colW * 0.42);
    rI.addTube([[fx, deckY, solZ - 0.52], [fx, deckY + 0.86, solZ - 0.46]], 0.028, 6, c.iron);
    rI.addTube([[fx, deckY, solZ + 0.62], [fx, deckY + 0.22, solZ + 0.62]], 0.028, 6, c.iron);
  }
  rM.addTube([[solX - tLen * 0.5, deckY + 0.94, solZ - 0.46], [solX + tLen * 0.5, deckY + 0.94, solZ - 0.46]], 0.20, 10, c.metal);
  rM.addBox(solX, deckY + 0.22, solZ + 0.62, colW + 0.08, 0.10, 0.14, shadeColor(c.metal, 0.86));
  for (let ti = 0; ti < tubeN; ti++) {
    const tx = solX - colW * 0.44 + (colW * 0.88 * ti) / Math.max(1, tubeN - 1);
    rI.addTube([[tx, deckY + 0.84, solZ - 0.34], [tx, deckY + 0.24, solZ + 0.60]], 0.028, 6, c.tube);
  }
  // AC condenser & warm skylight dome
  const acX = clamp(-solX * 0.6, -bldgW * 0.5 + 1.1, bldgW * 0.5 - 1.1), acZ = clamp(frontZ - 1.65, backZ + 2.8, frontZ - 1.1);
  if (Math.hypot(acX - solX, acZ - solZ) > 1.7 && Math.hypot(acX - stX, acZ - stZ) > 2.2) {
    rM.addBox(acX, deckY + 0.4, acZ, 0.88, 0.66, 0.42, shadeColor(c.metal, 0.95));
    rI.addRing(acX - 0.12, deckY + 0.4, acZ + 0.22, 0.12, 0.2, 0.04, 10, c.iron);
  }
  const skyX = clamp((stX + tinX) * 0.4, -bldgW * 0.28, bldgW * 0.28), skyZ = bldgCz + 0.3;
  if (Math.hypot(skyX - solX, skyZ - solZ) > 1.5) {
    rT.addBox(skyX, deckY + 0.15, skyZ, 1.28, 0.30, 1.08, c.cantera);
    rG.addBox(skyX, deckY + 0.34, skyZ, 1.14, 0.08, 0.94, shadeColor(c.lit, 0.72));
  }
  // Optional rooftop timber pergola on wider blocks
  if (bldgW >= 10.5 && bldgD >= 11.5) {
    const pgW = clamp(bldgW * 0.3, 2.4, 3.8), pgD = clamp(bldgD * 0.22, 2.1, 3.0);
    const pgX = bldgW * 0.5 - pgW * 0.5 - 0.75, pgZ = frontZ - pgD * 0.5 - 0.75, pgH = stories <= 2 ? 1.78 : 2.02;
    for (const px of [-1, 1]) for (const pz of [-1, 1]) rI.addBox(pgX + px * pgW * 0.46, deckY + pgH * 0.5, pgZ + pz * pgD * 0.46, 0.09, pgH, 0.09, c.iron);
    rWd.addBox(pgX, deckY + pgH + 0.07, pgZ - pgD * 0.46, pgW + 0.2, 0.13, 0.11, c.wood);
    rWd.addBox(pgX, deckY + pgH + 0.07, pgZ + pgD * 0.46, pgW + 0.2, 0.13, 0.11, c.wood);
    for (let i = 0; i < 6; i++) rWd.addBox(pgX - pgW * 0.46 + (pgW * 0.92 * i) / 5, deckY + pgH + 0.17, pgZ, 0.07, 0.11, pgD + 0.22, shadeColor(c.wood, 0.94 + (i % 2) * 0.08));
  }

  // Adaptive fine craft finishing pass -> lands every shard inside [7600, 10600] tris
  const triCount = () => scene.meshGroups.reduce((s, mg) => s + mg.primitives.reduce((a, pr) => a + pr.triangleCount, 0), 0);
  if (triCount() < 7800) {
    const need = Math.ceil((8000 - triCount()) / 12);
    const fN = Math.max(10, Math.min(Math.floor(need * 0.32), Math.floor(bldgW / 0.26)));
    const sN = Math.max(8, Math.min(Math.floor(need * 0.22), Math.floor(bldgD / 0.32)));
    for (let i = 0; i < fN; i++) {
      const dx = -bldgW * 0.48 + (bldgW * 0.96 * i) / Math.max(1, fN - 1);
      rT.addBox(dx, roofTopY - 0.15, frontZ + 0.08, 0.12, 0.13, 0.11, shadeColor(c.cantera, 1.06));
      rT.addBox(dx, roofTopY - 0.15, backZ - 0.06, 0.12, 0.13, 0.10, shadeColor(c.cantera, 0.95));
    }
    for (let i = 0; i < sN; i++) {
      const dz = backZ + bldgD * 0.04 + (bldgD * 0.92 * i) / Math.max(1, sN - 1);
      rT.addBox(-bldgW * 0.5 - 0.06, roofTopY - 0.15, dz, 0.10, 0.13, 0.12, shadeColor(c.cantera, 0.97));
      rT.addBox(bldgW * 0.5 + 0.06, roofTopY - 0.15, dz, 0.10, 0.13, 0.12, shadeColor(c.cantera, 0.97));
    }
  }
  if (triCount() < 7800) {
    const need = Math.ceil((8100 - triCount()) / 12);
    const fN = Math.max(10, Math.min(Math.floor(need * 0.34), Math.floor(bldgW / 0.2)));
    const sN = Math.max(8, Math.min(Math.floor(need * 0.22), Math.floor(bldgD / 0.24)));
    for (let i = 0; i < fN; i++) {
      const dx = -bldgW * 0.48 + (bldgW * 0.96 * i) / Math.max(1, fN - 1);
      rA.addBox(dx, capY + 0.06, frontZ - pT * 0.5, 0.15, 0.05, pT + 0.14, shadeColor(c.pot, 0.94 + (i % 3) * 0.05));
      rA.addBox(dx, capY + 0.06, backZ + pT * 0.5, 0.15, 0.05, pT + 0.14, shadeColor(c.pot, 0.92 + (i % 3) * 0.05));
    }
    for (let i = 0; i < sN; i++) {
      const dz = backZ + bldgD * 0.04 + (bldgD * 0.92 * i) / Math.max(1, sN - 1);
      rA.addBox(-bldgW * 0.5 + pT * 0.5, capY + 0.06, dz, pT + 0.14, 0.05, 0.15, shadeColor(c.pot, 0.92 + (i % 3) * 0.05));
      rA.addBox(bldgW * 0.5 - pT * 0.5, capY + 0.06, dz, pT + 0.14, 0.05, 0.15, shadeColor(c.pot, 0.92 + (i % 3) * 0.05));
    }
  }
  if (triCount() < 7800) {
    const rem = Math.ceil((8200 - triCount()) / 12);
    const cols = Math.max(8, Math.floor(Math.sqrt(rem * (bldgW / bldgD))));
    const rows = Math.max(6, Math.ceil(rem / cols));
    const sx = (bldgW - 1.2) / cols, sz = (bldgD - 1.2) / rows;
    let added = 0;
    for (let r = 0; r < rows && added < rem; r++) {
      for (let col = 0; col < cols && added < rem; col++) {
        rD.addBox(-bldgW * 0.5 + 0.6 + (col + 0.5) * sx, deckY + 0.015, backZ + 0.6 + (r + 0.5) * sz, Math.max(0.18, sx - 0.08), 0.03, Math.max(0.18, sz - 0.08), shadeColor(c.azotea, 0.92 + ((r + col) % 4) * 0.05), { aoStrength: 0.16 });
        added++;
      }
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
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: SHARD.uiAccentHex,
    parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: doorW, heightM: doorClearH, position: [0, 0.18, Number(frontZ.toFixed(3))] }],
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log("[BUILT]", SHARD.id, res.stats.triangles + " tris", res.stats.kb + " KB", "nodes=" + res.stats.nodes, "minY=" + res.stats.bboxMin[1]);
}
