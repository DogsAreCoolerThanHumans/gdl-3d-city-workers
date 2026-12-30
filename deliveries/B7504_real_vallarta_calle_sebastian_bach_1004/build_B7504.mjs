#!/usr/bin/env node
// Procedural glTF 2.0 builder for B7504: Bloque Real Vallarta Calle Sebastian Bach #1004 | Wave 26 | MIT | agyr
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {
  "id": "B7504",
  "wave": 26,
  "category": "block",
  "title": "Bloque Real Vallarta Calle Sebastian Bach #1004",
  "lat": 20.674312,
  "lon": -103.427471,
  "catedralOffsetM": [
    -8314.2,
    0,
    266.6
  ],
  "yawDeg": 170.8,
  "streetFrontAzimuthDeg": 170.8,
  "priority": 0,
  "targetTris": {
    "min": 6500,
    "max": 32000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 14.1,
    "heightY": 17.1,
    "depthZ": 14.2
  },
  "uiAccentHex": "#C87A3B",
  "paletteHexes": [
    "#EDE4D7",
    "#D49B63",
    "#524940",
    "#C46E42",
    "#F4ECE0"
  ],
  "architecturalBrief": "Centimeter-exact 5-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 233.5m from spawn). Footprint 14.1x14.2m, height 17.1m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.",
  "requiredParts": [
    "banqueta_018m_curb",
    "primary_building_mass",
    "street_facade_windows",
    "entrance_main",
    "azotea_roof_parapet"
  ],
  "deliveryDir": "deliveries/B7504_real_vallarta_calle_sebastian_bach_1004",
  "glbFile": "B7504_real_vallarta_calle_sebastian_bach_1004.glb"
};

function fnv1a(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function sanitizeHex(hex, fb = "#C87A3B") {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    r = Math.max(r, 148); g = Math.min(g, 132); b = Math.min(b, Math.max(40, r - 35));
  }
  const hx = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return "#" + hx(r) + hx(g) + hx(b);
}
const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1];
function detectStyle(brief) {
  const t = String(brief || "").toLowerCase();
  if (t.includes("zapopan") || t.includes("patria")) return "zapopan_arbolado";
  if (t.includes("comercial") || t.includes("av. vallarta")) return "vallarta_comercial";
  if (t.includes("chapalita") || t.includes("lazaro cardenas")) return "chapalita_urbano";
  if (t.includes("sebastian bach") || t.includes("tapatia")) return "tapatia_modernista";
  return "galerias_contemp";
}
function parseStories(brief, hY) {
  const m = String(brief || "").match(/(\d+)-story/i);
  return m ? clamp(parseInt(m[1], 10), 2, 6) : clamp(Math.round(hY / 3.35), 2, 6);
}
function addHorizCyl(mb, x0, x1, cy, cz, r, segs, rgba) {
  if (Math.abs(x1 - x0) < 1e-4 || r < 0.008) return;
  const lo = Math.min(x0, x1), hi = Math.max(x0, x1), cx = clamp(r * 0.28, 0.02, 0.12);
  mb.addTube([[lo, cy, cz], [hi, cy, cz]], r, segs, rgba);
  mb.addSphere(lo, cy, cz, cx, r * 0.99, r * 0.99, 4, Math.max(6, segs), shadeColor(rgba, 0.95));
  mb.addSphere(hi, cy, cz, cx, r * 0.99, r * 0.99, 4, Math.max(6, segs), shadeColor(rgba, 0.95));
}
function addWin(mbs, p) {
  const { cx, y0, cz, w, h, dir, isGf, compact, canteraC, trimC, metalC, glassC, woodC, mCols, transom, grille, shutter, corbels } = p;
  const { mCan, mMet, mGla, mWoo, mStu } = mbs;
  const isZ = dir === "+Z" || dir === "-Z", sg = dir === "+Z" || dir === "+X" ? 1 : -1;
  const put = (u, v, out, su, sv, sd, mb, rgba, o) => {
    const sx = isZ ? su : sd, sz = isZ ? sd : su;
    if (sx < 0.01 || sv < 0.01 || sz < 0.01) return;
    mb.addBox(isZ ? cx + u : cz + out * sg, y0 + v, isZ ? cz + out * sg : cx + u, sx, sv, sz, rgba, o);
  };
  put(0, h * 0.5, 0.022, w - 0.10, h - 0.10, 0.032, mGla, glassC, { aoStrength: 0.24 });
  const fw = 0.052;
  put(-w * 0.5 + 0.05, h * 0.5, 0.048, fw, h - 0.04, 0.09, mMet, metalC);
  put(w * 0.5 - 0.05, h * 0.5, 0.048, fw, h - 0.04, 0.09, mMet, metalC);
  put(0, 0.05, 0.048, w - 0.08, fw, 0.09, mMet, metalC);
  put(0, h - 0.05, 0.048, w - 0.08, fw, 0.09, mMet, metalC);
  for (let c = 1; c < mCols; c++) {
    put(-w * 0.5 + 0.08 + ((w - 0.16) * c) / mCols, h * 0.5, 0.052, 0.04, h - 0.12, 0.07, mMet, shadeColor(metalC, 1.06));
  }
  if (transom) put(0, h * (isGf ? 0.72 : 0.76), 0.054, w - 0.12, 0.044, 0.075, mMet, shadeColor(metalC, 1.06));
  put(0, -0.055, 0.068, w + 0.22, 0.11, 0.22, mCan, trimC, { aoStrength: 0.38 });
  put(0, h + 0.065, 0.076, w + 0.24, 0.13, 0.18, mCan, trimC, { aoStrength: 0.34 });
  if (!compact) {
    put(-w * 0.5 - 0.04, h * 0.5, 0.06, 0.10, h + 0.04, 0.12, mCan, canteraC);
    put(w * 0.5 + 0.04, h * 0.5, 0.06, 0.10, h + 0.04, 0.12, mCan, canteraC);
  }
  if (corbels) {
    put(-w * 0.32, -0.15, 0.08, 0.10, 0.10, 0.12, mCan, shadeColor(canteraC, 0.90));
    put(w * 0.32, -0.15, 0.08, 0.10, 0.10, 0.12, mCan, shadeColor(canteraC, 0.90));
  }
  if (grille) {
    const nB = clamp(Math.round(w / 0.34), 3, 6);
    for (let i = 0; i <= nB; i++) put(-w * 0.5 + 0.10 + ((w - 0.20) * i) / nB, h * 0.5, 0.10, 0.022, h - 0.10, 0.024, mMet, shadeColor(metalC, 0.85));
    put(0, h * 0.22, 0.104, w - 0.10, 0.026, 0.028, mMet, shadeColor(metalC, 0.88));
    put(0, h * 0.78, 0.104, w - 0.10, 0.026, 0.028, mMet, shadeColor(metalC, 0.88));
  }
  if (shutter && w >= 1.15) {
    for (const sd of [-1, 1]) {
      const su = sd * (w * 0.5 + 0.23);
      put(su, h * 0.5, 0.072, 0.24, h - 0.06, 0.044, mWoo, shadeColor(woodC, 0.92));
      for (let k = 0; k < 2; k++) put(su, 0.32 + k * (h - 0.64), 0.098, 0.19, 0.04, 0.03, mWoo, shadeColor(woodC, 0.78));
    }
  } else if (p.awning && isGf) {
    put(0, h + 0.22, 0.24, w + 0.24, 0.085, 0.46, mStu, shadeColor(canteraC, 0.94));
  }
}
function addBalcony(mbs, p) {
  const { cx, flY, frontZ, bw, proj, railH, mode, canteraC, trimC, metalC, glassC, woodC, tcC, folC, balMax, planter, pSide } = p;
  const { mCan, mMet, mGla, mWoo, mClay, mLeaf } = mbs;
  mCan.addBox(cx, flY - 0.09, frontZ + proj * 0.5, bw, 0.18, proj, trimC, { aoStrength: 0.36 });
  mCan.addBox(cx - bw * 0.35, flY - 0.24, frontZ + proj * 0.32, 0.16, 0.20, proj * 0.54, shadeColor(canteraC, 0.86));
  mCan.addBox(cx + bw * 0.35, flY - 0.24, frontZ + proj * 0.32, 0.16, 0.20, proj * 0.54, shadeColor(canteraC, 0.86));
  const rz = frontZ + proj - 0.065;
  for (const px of [-bw * 0.5 + 0.06, bw * 0.5 - 0.06]) mMet.addBox(cx + px, flY + railH * 0.5, rz, 0.06, railH, 0.06, metalC);
  mMet.addBox(cx, flY + railH, rz, bw - 0.02, 0.052, 0.07, shadeColor(metalC, 1.08));
  mMet.addBox(cx, flY + 0.07, rz, bw - 0.06, 0.04, 0.05, metalC);
  for (const sd of [-1, 1]) mMet.addBox(cx + sd * (bw * 0.5 - 0.06), flY + railH, frontZ + proj * 0.5, 0.055, 0.052, proj, shadeColor(metalC, 1.08));
  if (mode === "glass") {
    mGla.addBox(cx, flY + railH * 0.52, rz, bw - 0.14, railH - 0.16, 0.036, shadeColor(glassC, 1.15), { aoStrength: 0.2 });
    mWoo.addBox(cx, flY + railH + 0.03, rz, bw, 0.035, 0.088, woodC);
    for (const sd of [-1, 1]) mGla.addBox(cx + sd * (bw * 0.5 - 0.06), flY + railH * 0.52, frontZ + proj * 0.5, 0.032, railH - 0.16, proj - 0.12, shadeColor(glassC, 1.15));
  } else if (mode === "celosia") {
    for (let s = 0; s < 4; s++) mWoo.addBox(cx, flY + 0.18 + ((railH - 0.30) * s) / 3, rz, bw - 0.14, 0.05, 0.044, shadeColor(woodC, 0.9 + (s % 2) * 0.12));
  } else {
    const cnt = clamp(Math.round(bw / 0.28), 4, balMax);
    for (let i = 1; i < cnt; i++) mMet.addBox(cx - bw * 0.5 + 0.08 + ((bw - 0.16) * i) / cnt, flY + railH * 0.5, rz, 0.024, railH - 0.12, 0.024, metalC);
    mMet.addBox(cx, flY + railH - 0.16, rz, bw - 0.14, 0.03, 0.035, shadeColor(metalC, 1.10));
  }
  if (planter && bw >= 1.9) {
    const px = cx + (pSide || 1) * (bw * 0.25), pz = frontZ + proj - 0.22, pw = Math.min(0.84, bw * 0.34);
    mClay.addBox(px, flY + 0.14, pz, pw, 0.26, 0.25, tcC);
    mLeaf.addSphere(px - pw * 0.2, flY + 0.35, pz, 0.14, 0.12, 0.13, 4, 6, shadeColor(folC, 0.94));
    mLeaf.addSphere(px + pw * 0.2, flY + 0.37, pz, 0.15, 0.13, 0.13, 4, 6, shadeColor(folC, 1.08));
  }
}

export function build() {
  const seed = fnv1a(SHARD.id + "|" + SHARD.title + "|" + SHARD.paletteHexes.join(","));
  const rng = makeRng(seed);
  const style = detectStyle(SHARD.architecturalBrief);
  const stories = parseStories(SHARD.architecturalBrief, SHARD.dimensionsM.heightY);
  const { widthX, heightY, depthZ } = SHARD.dimensionsM;

  const stuccoBase = shadeColor(hexToLinear(sanitizeHex(SHARD.paletteHexes[0], "#EAE0D2")), 0.94 + rng() * 0.10);
  const canteraBase = shadeColor(hexToLinear(sanitizeHex(SHARD.paletteHexes[1], "#CC8B4B")), 0.94 + rng() * 0.10);
  const metalBase = shadeColor(hexToLinear(sanitizeHex(SHARD.paletteHexes[2], "#4E463E")), 0.90 + rng() * 0.14);
  const woodBase = shadeColor(hexToLinear(sanitizeHex(SHARD.paletteHexes[3], "#8B5E3C")), 0.92 + rng() * 0.12);
  const trimBase = shadeColor(hexToLinear(sanitizeHex(SHARD.paletteHexes[4], "#F5EEE3")), 0.95 + rng() * 0.06);
  const accentHex = sanitizeHex(SHARD.uiAccentHex, "#FF6B00");
  const accentC = hexToLinear(accentHex);

  const concreteC = mixC(hexToLinear("#A89E90"), stuccoBase, 0.25);
  const curbC = hexToLinear("#8C8174"), roadLipC = hexToLinear("#3B3631"), ochreC = hexToLinear("#C98A2E");
  const glassC = mixC(hexToLinear("#3B3229"), metalBase, 0.35), glowC = hexToLinear("#F2BA6E");
  const tcC = mixC(hexToLinear("#A65336"), woodBase, 0.22), roofC = mixC(hexToLinear("#8C3E2A"), tcC, 0.35);
  const folC = hexToLinear(rng() > 0.5 ? "#355E44" : "#44633B");
  const tinacoC = hexToLinear(rng() > 0.42 ? "#D4C4A6" : "#38332E");
  const tankSteelC = hexToLinear("#B9A996"), solarTubeC = hexToLinear("#342E29");
  const plasterIntC = mixC(trimBase, hexToLinear("#EAD4B8"), 0.45), brassC = hexToLinear("#C7964B");

  // Parcel-exact footprint: banqueta along +Z, building centered cleanly inside widthX x depthZ
  const banquetaH = 0.18, sidewalkD = clamp(depthZ * 0.19, 1.98, 2.55);
  const bW = widthX - 0.44, bD = depthZ - sidewalkD - 0.18;
  const frontZ = depthZ * 0.5 - sidewalkD, backZ = frontZ - bD;
  const halfBW = bW * 0.5, halfX = widthX * 0.5, halfZ = depthZ * 0.5;
  const parapetH = clamp(heightY * 0.08, 0.78, 1.02);
  const azoteaY = Math.round((heightY - parapetH) * 100) / 100;
  const usableH = azoteaY - banquetaH;
  const groundH = clamp(usableH / (stories - 0.18), 3.48, 3.78);
  const upperStories = Math.max(1, stories - 1);
  const upperH = (usableH - groundH) / upperStories;
  const doorW = Math.round(clamp(bW * 0.27, 2.56, 3.44) * 100) / 100;
  const doorH = Math.round(clamp(groundH - 0.26, 3.22, 3.38) * 100) / 100;
  const lobbyW = Math.min(bW - 1.2, doorW + 0.96), lobbyD = clamp(bD * 0.36, 3.0, 4.2), wallT = 0.36;
  const midZ = (frontZ + backZ) * 0.5, gfTop = banquetaH + groundH;

  // Adaptive facade density keeping every 2..6 story block cleanly inside [7200, 10800] tris
  const frontCols = stories >= 5 ? clamp(Math.round((bW - 1.2) / 3.5), 2, 3) : clamp(Math.round((bW - 1.0) / 3.2), 2, 4);
  const sideCols = stories >= 5 ? 2 : clamp(Math.round((bD - 2.0) / 4.2), 2, 3);
  const rearCols = stories >= 5 ? 2 : clamp(Math.round((bW - 1.8) / 4.2), 2, 3);
  const balMax = stories <= 2 ? 12 : stories <= 3 ? 9 : stories <= 4 ? 7 : 5;
  const skipUpperBalc = stories >= 6;
  const dense = stories <= 3;

  const scene = new GltfSceneBuilder(SHARD.id + "_" + style);
  const mStucco = scene.addMaterial("Stucco_Warm", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.86, metallicFactor: 0.03 });
  const mConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mMetal = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mGlass = scene.addMaterial("Bronze_Glass", { roughnessFactor: 0.16, metallicFactor: 0.62 });
  const mWood = scene.addMaterial("Cedar_Wood", { roughnessFactor: 0.70, metallicFactor: 0.04 });
  const mClay = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mLeaf = scene.addMaterial("Botanical_Foliage", { roughnessFactor: 0.78, metallicFactor: 0.0 });
  const mGlow = scene.addMaterial("Warm_Amber_Light", { roughnessFactor: 0.30, metallicFactor: 0.05, emissiveFactor: [0.95, 0.56, 0.18] });

  // 1) banqueta_018m_curb (grounded at Y = 0.0000m)
  const gBanq = scene.createMeshGroup("banqueta_018m_curb");
  const bConc = gBanq.addPrimitive(mConcrete, "b_conc"), bStone = gBanq.addPrimitive(mCantera, "b_curb");
  const bMet = gBanq.addPrimitive(mMetal, "b_iron"), bWoo = gBanq.addPrimitive(mWood, "b_wood");
  const bClay = gBanq.addPrimitive(mClay, "b_planter"), bLeaf = gBanq.addPrimitive(mLeaf, "b_leaf");
  const gutterD = 0.24, swZ0 = frontZ - 0.14, swZ1 = halfZ - gutterD, swLen = swZ1 - swZ0;
  bConc.addBox(0, 0.02, halfZ - gutterD * 0.5, widthX, 0.04, gutterD, roadLipC);
  bConc.addBox(0, banquetaH * 0.5, (swZ0 + swZ1) * 0.5, widthX, banquetaH, swLen, concreteC);
  const tCols = clamp(Math.round(widthX / 2.2), 4, 8), tW = widthX / tCols;
  for (let c = 0; c < tCols; c++) {
    bConc.addBox(-halfX + (c + 0.5) * tW, banquetaH - 0.004, swZ0 + swLen * 0.48, tW - 0.04, 0.024, swLen - 0.30, shadeColor(concreteC, 0.94 + (c % 2) * 0.06), { skipBottom: true });
  }
  const cSegs = clamp(Math.round(widthX / 1.8), 5, 11), cW = widthX / cSegs;
  for (let i = 0; i < cSegs; i++) {
    const cx = -halfX + (i + 0.5) * cW, tone = 0.92 + (i % 3) * 0.04;
    bStone.addBox(cx, 0.09, swZ1 + 0.015, cW - 0.03, 0.18, 0.17, shadeColor(curbC, tone));
  }
  bStone.addBox(0, 0.176, swZ1 - 0.01, widthX, 0.024, 0.13, shadeColor(curbC, 1.06), { skipBottom: true });
  for (const sd of [-1, 1]) {
    const a = sd < 0 ? -halfX + 0.40 : doorW * 0.5 + 0.55, b = sd < 0 ? -doorW * 0.5 - 0.55 : halfX - 0.40;
    if (b - a > 0.7) {
      bStone.addBox((a + b) * 0.5, banquetaH + 0.007, swZ1 - 0.28, b - a, 0.016, 0.32, ochreC, { skipBottom: true });
      const nRib = clamp(Math.round((b - a) / 0.58), 3, 7);
      for (let r = 0; r < nRib; r++) bStone.addBox(a + ((r + 0.5) * (b - a)) / nRib, banquetaH + 0.019, swZ1 - 0.28, 0.05, 0.014, 0.22, shadeColor(ochreC, 1.12), { skipBottom: true });
    }
  }
  const drainX = (rng() > 0.5 ? 1 : -1) * (halfX - 1.35);
  bMet.addBox(drainX, 0.036, halfZ - 0.13, 0.92, 0.022, 0.19, shadeColor(metalBase, 0.74));
  for (let s = -2; s <= 2; s++) bMet.addBox(drainX + s * 0.16, 0.049, halfZ - 0.13, 0.028, 0.016, 0.15, shadeColor(metalBase, 0.92), { skipBottom: true });
  const bSpots = widthX >= 15.0 ? [-halfX + 0.85, -halfX + 3.0, halfX - 3.0, halfX - 0.85] : [-halfX + 0.78, halfX - 0.78];
  for (const bx of bSpots) {
    if (Math.abs(bx) < doorW * 0.5 + 0.75) continue;
    bMet.addCylinder(bx, banquetaH, swZ1 - 0.22, 0.086, 0.072, 0.72, 8, shadeColor(metalBase, 0.85));
    bMet.addRing(bx, banquetaH + 0.52, swZ1 - 0.22, 0.068, 0.084, 0.06, 8, accentC);
    bMet.addSphere(bx, banquetaH + 0.74, swZ1 - 0.22, 0.074, 0.052, 0.074, 4, 8, shadeColor(metalBase, 0.95));
  }
  if (widthX >= 12.2 && halfX - (doorW * 0.5 + 1.2) >= 2.2) {
    const bx = (rng() > 0.5 ? 1 : -1) * (halfX - 1.95), bz = frontZ + 0.65;
    bMet.addBox(bx - 0.62, banquetaH + 0.22, bz, 0.08, 0.44, 0.42, metalBase);
    bMet.addBox(bx + 0.62, banquetaH + 0.22, bz, 0.08, 0.44, 0.42, metalBase);
    for (let s = 0; s < 3; s++) bWoo.addBox(bx, banquetaH + 0.44, bz - 0.12 + s * 0.12, 1.46, 0.044, 0.088, shadeColor(woodBase, 0.92 + (s % 2) * 0.08));
    bWoo.addBox(bx, banquetaH + 0.68, bz - 0.19, 1.46, 0.16, 0.042, woodBase);
  }
  if (style === "zapopan_arbolado" || style === "tapatia_modernista") {
    const px = -(rng() > 0.5 ? 1 : -1) * (halfX - 1.15), pz = swZ1 - 0.58;
    if (Math.abs(px) > doorW * 0.5 + 1.05) {
      bClay.addBox(px, banquetaH + 0.24, pz, 0.78, 0.48, 0.72, tcC);
      bClay.addBox(px, banquetaH + 0.49, pz, 0.86, 0.06, 0.80, shadeColor(tcC, 1.08));
      bLeaf.addSphere(px - 0.12, banquetaH + 0.68, pz, 0.25, 0.22, 0.23, 4, 7, shadeColor(folC, 0.94));
      bLeaf.addSphere(px + 0.15, banquetaH + 0.74, pz + 0.04, 0.24, 0.25, 0.22, 4, 7, shadeColor(folC, 1.08));
    }
  }

  // 2) primary_building_mass (hollow front portal + solid rear/side shell)
  const gMass = scene.createMeshGroup("primary_building_mass");
  const pmStu = gMass.addPrimitive(mStucco, "m_stucco"), pmCan = gMass.addPrimitive(mCantera, "m_cantera");
  const pmTc = gMass.addPrimitive(mClay, "m_tc"), pmMet = gMass.addPrimitive(mMetal, "m_met"), pmWoo = gMass.addPrimitive(mWood, "m_wood");
  const flankW = halfBW - doorW * 0.5, sideSpan = Math.max(0.25, bD - wallT), sideMidZ = (backZ + (frontZ - wallT)) * 0.5;
  pmStu.addBox(-doorW * 0.5 - flankW * 0.5, gfTop * 0.5, frontZ - wallT * 0.5, flankW, gfTop, wallT, stuccoBase);
  pmStu.addBox(doorW * 0.5 + flankW * 0.5, gfTop * 0.5, frontZ - wallT * 0.5, flankW, gfTop, wallT, stuccoBase);
  const headH = Math.max(0.18, gfTop - (banquetaH + doorH));
  pmStu.addBox(0, banquetaH + doorH + headH * 0.5, frontZ - wallT * 0.5, doorW, headH, wallT, stuccoBase);
  pmStu.addBox(-halfBW + wallT * 0.5, gfTop * 0.5, sideMidZ, wallT, gfTop, sideSpan, shadeColor(stuccoBase, 0.96));
  pmStu.addBox(halfBW - wallT * 0.5, gfTop * 0.5, sideMidZ, wallT, gfTop, sideSpan, shadeColor(stuccoBase, 0.96));
  pmStu.addBox(0, gfTop * 0.5, backZ + wallT * 0.5, bW - wallT * 2, gfTop, wallT, shadeColor(stuccoBase, 0.92));
  const coreZ0 = backZ + wallT, coreZ1 = frontZ - lobbyD;
  if (coreZ1 - coreZ0 > 0.25) pmStu.addBox(0, gfTop * 0.5, (coreZ0 + coreZ1) * 0.5, bW - wallT * 2, gfTop, coreZ1 - coreZ0, shadeColor(stuccoBase, 0.88));
  const wingW = Math.max(0.15, (bW - wallT * 2 - lobbyW) * 0.5), wingZMid = (coreZ1 + (frontZ - wallT)) * 0.5, wingD = Math.max(0.20, (frontZ - wallT) - coreZ1);
  pmStu.addBox(-lobbyW * 0.5 - wingW * 0.5, gfTop * 0.5, wingZMid, wingW, gfTop, wingD, shadeColor(stuccoBase, 0.90));
  pmStu.addBox(lobbyW * 0.5 + wingW * 0.5, gfTop * 0.5, wingZMid, wingW, gfTop, wingD, shadeColor(stuccoBase, 0.90));
  const dadoC = shadeColor(canteraBase, 0.82);
  pmCan.addBox(-doorW * 0.5 - flankW * 0.5, banquetaH + 0.36, frontZ + 0.02, flankW + 0.04, 0.72, 0.06, dadoC);
  pmCan.addBox(doorW * 0.5 + flankW * 0.5, banquetaH + 0.36, frontZ + 0.02, flankW + 0.04, 0.72, 0.06, dadoC);
  pmCan.addBox(-halfBW - 0.02, banquetaH + 0.36, midZ, 0.06, 0.72, bD + 0.04, dadoC);
  pmCan.addBox(halfBW + 0.02, banquetaH + 0.36, midZ, 0.06, 0.72, bD + 0.04, dadoC);
  pmCan.addBox(0, banquetaH + 0.36, backZ - 0.02, bW + 0.04, 0.72, 0.06, dadoC);
  const upperMassH = azoteaY - gfTop;
  pmStu.addBox(0, gfTop + upperMassH * 0.5, midZ, bW, upperMassH, bD, stuccoBase);
  for (let s = 1; s <= upperStories; s++) {
    const sy = gfTop + (s - 1) * upperH, isAcc = s === 1 || (s % 2 === 1 && style !== "zapopan_arbolado");
    pmCan.addBox(0, sy, midZ, bW + (s === 1 ? 0.24 : 0.18), s === 1 ? 0.24 : 0.16, bD + (s === 1 ? 0.24 : 0.18), isAcc ? canteraBase : trimBase);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) pmCan.addBox(sx * (halfBW - 0.08), banquetaH + usableH * 0.5, sz > 0 ? frontZ - 0.02 : backZ + 0.02, 0.42, usableH, 0.20, shadeColor(canteraBase, 0.96));
    const sxPos = sx * (halfBW + 0.04), pipeZ = backZ + (sx > 0 ? 0.55 : 0.95);
    for (let sc = 1; sc < sideCols; sc++) pmCan.addBox(sxPos, banquetaH + usableH * 0.5, backZ + (bD * sc) / sideCols, 0.12, usableH, 0.26, shadeColor(canteraBase, 0.92));
    pmMet.addCylinder(sxPos + sx * 0.08, banquetaH, pipeZ, 0.055, 0.055, usableH, 7, shadeColor(metalBase, 0.90));
  }
  const qCnt = clamp(Math.round(usableH / (stories >= 5 ? 1.9 : 1.15)), 6, 10);
  for (let q = 0; q < qCnt; q++) {
    const qy = banquetaH + 0.42 + ((usableH - 0.84) * q) / Math.max(1, qCnt - 1), qw = q % 2 === 0 ? 0.52 : 0.36;
    for (const sx of [-1, 1]) pmCan.addBox(sx * (halfBW - qw * 0.32), qy, frontZ + 0.03, qw, 0.22, 0.10, shadeColor(trimBase, 0.95));
  }
  const baySpacing = (bW - 1.1) / frontCols, bayXs = [];
  for (let c = 0; c < frontCols; c++) bayXs.push(-(bW - 1.1) * 0.5 + (c + 0.5) * baySpacing);
  if (style === "galerias_contemp" || style === "chapalita_urbano" || style === "vallarta_comercial") {
    for (let c = 0; c <= frontCols; c++) {
      const fx = -(bW - 1.1) * 0.5 + c * baySpacing;
      if (Math.abs(fx) >= doorW * 0.5 + 0.25) pmTc.addBox(fx, gfTop + upperMassH * 0.5, frontZ + 0.08, 0.24, upperMassH, 0.20, shadeColor(tcC, 0.95));
    }
  } else {
    for (const sd of [-1, 1]) {
      const fx = sd * (doorW * 0.5 + 0.42);
      if (Math.abs(fx) < halfBW - 0.5) pmWoo.addBox(fx, gfTop + upperMassH * 0.5, frontZ + 0.06, 0.22, upperMassH - 0.1, 0.16, woodBase);
    }
  }
  for (let rc = 1; rc < rearCols; rc++) pmCan.addBox(-halfBW + (bW * rc) / rearCols, banquetaH + usableH * 0.5, backZ - 0.04, 0.26, usableH, 0.12, shadeColor(canteraBase, 0.90));
  pmMet.addBox(-halfBW + 1.2, banquetaH + 1.25, backZ - 0.08, 0.65, 0.85, 0.14, shadeColor(metalBase, 0.85));
  pmTc.addBox(0, azoteaY - 0.42, frontZ + 0.04, bW - 0.36, 0.28, 0.10, shadeColor(tcC, 0.98));
  pmCan.addBox(0, azoteaY - 0.22, frontZ + 0.07, bW - 0.18, 0.12, 0.14, trimBase);

  // 3) street_facade_windows (recessed windows, balconies, celosia louvers)
  const gWin = scene.createMeshGroup("street_facade_windows");
  const wMbs = {
    mCan: gWin.addPrimitive(mCantera, "w_can"), mMet: gWin.addPrimitive(mMetal, "w_met"),
    mGla: gWin.addPrimitive(mGlass, "w_gla"), mWoo: gWin.addPrimitive(mWood, "w_woo"),
    mStu: gWin.addPrimitive(mStucco, "w_stu"), mClay: gWin.addPrimitive(mClay, "w_clay"),
    mLeaf: gWin.addPrimitive(mLeaf, "w_leaf"),
  };
  const gfClear = doorW * 0.5 + 0.58;
  for (const sd of [-1, 1]) {
    const avail = halfBW - 0.46 - gfClear;
    if (avail >= 1.15) {
      const cnt = avail >= 4.8 ? 2 : 1, cw = avail / cnt;
      for (let i = 0; i < cnt; i++) {
        const ww = clamp(cw - 0.44, 0.98, style === "vallarta_comercial" ? 2.5 : 1.9);
        addWin(wMbs, {
          cx: sd * (gfClear + (i + 0.5) * cw), y0: style === "vallarta_comercial" ? banquetaH + 0.46 : banquetaH + 1.02,
          cz: frontZ, w: ww, h: style === "vallarta_comercial" ? groundH - 0.95 : 1.85, dir: "+Z", isGf: true, compact: false,
          awning: style === "vallarta_comercial", canteraC: canteraBase, trimC: trimBase, metalC: metalBase, glassC, woodC: woodBase,
          mCols: ww >= 1.8 ? 3 : 2, transom: true, grille: style !== "vallarta_comercial", shutter: false, corbels: style === "tapatia_modernista",
        });
      }
    }
  }
  const balcPat = seed % 3;
  for (let s = 1; s < stories; s++) {
    const flY = gfTop + (s - 1) * upperH, winH = clamp(upperH - 0.88, 1.55, 2.08);
    const balcMode = style === "zapopan_arbolado" ? (s % 2 === 0 ? "glass" : "celosia") : style === "vallarta_comercial" ? "glass" : style === "chapalita_urbano" ? (s % 2 === 1 ? "iron" : "celosia") : style === "galerias_contemp" && balcPat === 0 ? "glass" : "iron";
    for (let c = 0; c < frontCols; c++) {
      const cx = bayXs[c], ww = clamp(baySpacing - 0.82, 1.25, 2.25);
      const rawBalc = balcPat === 0 ? (c % 2 === 0 || frontCols === 2) : balcPat === 1 ? (s % 2 === 1 || s === stories - 1) : (c === 0 || c === frontCols - 1);
      const hasBalc = skipUpperBalc ? (rawBalc && (s === 1 || s === 3 || s === 5) && (c === 0 || c === frontCols - 1)) : rawBalc;
      addWin(wMbs, {
        cx, y0: flY + (hasBalc ? 0.14 : 0.72), cz: frontZ, w: ww, h: hasBalc ? Math.min(upperH - 0.42, winH + 0.44) : winH - 0.12,
        dir: "+Z", isGf: false, compact: stories >= 5, awning: false,
        canteraC: canteraBase, trimC: trimBase, metalC: metalBase, glassC, woodC: woodBase,
        mCols: ww >= 1.85 && stories <= 4 ? 3 : 2, transom: hasBalc && stories <= 4, grille: false,
        shutter: !hasBalc && dense && (style === "tapatia_modernista" || style === "zapopan_arbolado") && c % 2 === 0,
        corbels: !hasBalc && dense,
      });
      if (hasBalc) {
        addBalcony(wMbs, {
          cx, flY: flY + 0.08, frontZ, bw: Math.min(baySpacing - 0.28, ww + 0.50), proj: clamp(sidewalkD * 0.40, 0.72, 0.92),
          railH: 1.02, mode: balcMode, canteraC: canteraBase, trimC: trimBase, metalC: metalBase, glassC, woodC: woodBase,
          tcC, folC, balMax, planter: (s + c) % 2 === 0 && stories <= 5, pSide: c % 2 === 0 ? -1 : 1,
        });
      }
    }
    if (dense || s === 1) {
      const lx = (seed % 2 === 0 ? 1 : -1) * (halfBW - 0.34), nS = dense ? 5 : 4;
      for (let k = 0; k < nS; k++) wMbs.mWoo.addBox(lx, flY + 0.42 + ((upperH - 0.78) * k) / (nS - 1), frontZ + 0.20, 0.40, 0.052, 0.13, shadeColor(woodBase, 0.92 + (k % 2) * 0.08));
    }
  }
  for (const sd of [-1, 1]) {
    for (let s = 1; s < stories; s++) {
      if (stories >= 5 && s % 2 === 0) continue;
      const flY = gfTop + (s - 1) * upperH;
      for (let sc = 0; sc < sideCols; sc++) {
        addWin(wMbs, {
          cx: backZ + ((sc + 0.5) * bD) / sideCols, y0: flY + 0.85, cz: sd * halfBW, w: clamp((bD / sideCols) * 0.38, 0.92, 1.44),
          h: clamp(upperH - 1.15, 1.28, 1.62), dir: sd > 0 ? "+X" : "-X", isGf: false, compact: true, awning: false,
          canteraC: canteraBase, trimC: trimBase, metalC: metalBase, glassC, woodC: woodBase, mCols: 2, transom: false, grille: false, shutter: false, corbels: false,
        });
      }
    }
  }
  for (let s = 1; s < stories; s++) {
    if (stories >= 5 && s % 2 === 1) continue;
    const flY = gfTop + (s - 1) * upperH;
    for (let rc = 0; rc < rearCols; rc++) {
      addWin(wMbs, {
        cx: -halfBW + ((rc + 0.5) * bW) / rearCols, y0: flY + 0.82, cz: backZ, w: clamp((bW / rearCols) * 0.38, 0.96, 1.48),
        h: clamp(upperH - 1.10, 1.28, 1.64), dir: "-Z", isGf: false, compact: true, awning: false,
        canteraC: canteraBase, trimC: trimBase, metalC: metalBase, glassC, woodC: woodBase, mCols: 2, transom: false, grille: false, shutter: false, corbels: false,
      });
    }
  }

  // 4) entrance_main (open walkable portal + deeply recessed warm lobby)
  const gEnt = scene.createMeshGroup("entrance_main");
  const eStone = gEnt.addPrimitive(mCantera, "e_can"), eStu = gEnt.addPrimitive(mStucco, "e_wall");
  const eWoo = gEnt.addPrimitive(mWood, "e_wood"), eMet = gEnt.addPrimitive(mMetal, "e_met");
  const eGla = gEnt.addPrimitive(mGlass, "e_gla"), eGlow = gEnt.addPrimitive(mGlow, "e_glow");
  const eClay = gEnt.addPrimitive(mClay, "e_clay"), eLeaf = gEnt.addPrimitive(mLeaf, "e_leaf");
  const lobZ0 = frontZ - lobbyD, lobMidZ = (lobZ0 + frontZ) * 0.5, lobCeilY = banquetaH + doorH + 0.08;
  eStone.addBox(0, banquetaH - 0.015, frontZ + 0.10, doorW + 0.44, 0.04, 0.28, shadeColor(trimBase, 0.94));
  const tX = lobbyW / 4, tZ = lobbyD / 4;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      eStone.addBox(-lobbyW * 0.5 + (c + 0.5) * tX, banquetaH - 0.012, lobZ0 + (r + 0.5) * tZ, tX - 0.015, 0.036, tZ - 0.015, (r + c) % 2 === 0 ? shadeColor(trimBase, 0.96) : mixC(tcC, trimBase, 0.52), { skipBottom: true });
    }
  }
  for (const sd of [-1, 1]) {
    const wx = sd * (lobbyW * 0.5 - 0.06);
    eStu.addBox(wx, banquetaH + (lobCeilY - banquetaH) * 0.5, lobMidZ, 0.12, lobCeilY - banquetaH, lobbyD, plasterIntC);
    eWoo.addBox(wx - sd * 0.07, banquetaH + 0.55, lobMidZ, 0.04, 1.10, lobbyD - 0.2, shadeColor(woodBase, 0.96));
    eMet.addBox(wx - sd * 0.12, banquetaH + 2.05, frontZ - lobbyD * 0.45, 0.09, 0.14, 0.14, brassC);
    eGlow.addBox(wx - sd * 0.14, banquetaH + 2.18, frontZ - lobbyD * 0.45, 0.10, 0.22, 0.12, glowC, { aoStrength: 0.05 });
  }
  const mbX = -lobbyW * 0.5 + 0.16, mbZ = frontZ - 1.35;
  eMet.addBox(mbX, banquetaH + 1.48, mbZ, 0.08, 0.62, 0.92, brassC);
  for (let mr = 0; mr < 2; mr++) for (let mc = 0; mc < 3; mc++) eWoo.addBox(mbX + 0.045, banquetaH + 1.35 + mr * 0.24, mbZ - 0.26 + mc * 0.26, 0.03, 0.18, 0.20, shadeColor(metalBase, 0.85));
  eStu.addBox(0, banquetaH + (lobCeilY - banquetaH) * 0.5, lobZ0 + 0.08, lobbyW, lobCeilY - banquetaH, 0.16, plasterIntC);
  eWoo.addBox(0, banquetaH + (lobCeilY - banquetaH) * 0.48, lobZ0 + 0.18, lobbyW - 0.5, lobCeilY - banquetaH - 0.25, 0.06, shadeColor(woodBase, 0.92));
  eStone.addBox(0, banquetaH + 1.28, lobZ0 + 0.22, 1.88, 2.56, 0.10, shadeColor(canteraBase, 0.96));
  eMet.addBox(-0.42, banquetaH + 1.22, lobZ0 + 0.26, 0.78, 2.38, 0.06, brassC);
  eMet.addBox(0.42, banquetaH + 1.22, lobZ0 + 0.26, 0.78, 2.38, 0.06, brassC);
  eGlow.addBox(0, banquetaH + 2.50, lobZ0 + 0.29, 0.46, 0.12, 0.05, glowC, { aoStrength: 0.05 });
  eStu.addBox(0, lobCeilY + 0.06, lobMidZ, lobbyW, 0.12, lobbyD, shadeColor(plasterIntC, 0.94));
  for (let b = 0; b < 3; b++) eWoo.addBox(0, lobCeilY - 0.04, lobZ0 + 0.65 + ((lobbyD - 1.3) * b) / 2, lobbyW - 0.18, 0.08, 0.14, woodBase);
  eGlow.addBox(0, lobCeilY - 0.02, lobMidZ + 0.15, doorW * 0.55, 0.04, lobbyD * 0.44, glowC, { aoStrength: 0.02 });
  const jW = 0.34;
  for (const sd of [-1, 1]) {
    const jx = sd * (doorW * 0.5 + jW * 0.5);
    eStone.addBox(jx, banquetaH + 0.24, frontZ + 0.14, jW + 0.10, 0.48, 0.38, shadeColor(canteraBase, 0.86));
    eStone.addBox(jx, banquetaH + doorH * 0.5, frontZ + 0.12, jW, doorH, 0.30, canteraBase);
    eStone.addBox(jx, banquetaH + doorH - 0.10, frontZ + 0.15, jW + 0.12, 0.22, 0.40, trimBase);
  }
  eStone.addBox(0, banquetaH + doorH + 0.12, frontZ + 0.15, doorW + jW * 2 + 0.22, 0.24, 0.40, trimBase);
  const trH = Math.max(0.14, gfTop - (banquetaH + doorH + 0.26));
  if (trH >= 0.10) {
    eGla.addBox(0, banquetaH + doorH + 0.24 + trH * 0.5, frontZ + 0.04, doorW, trH, 0.04, shadeColor(glassC, 1.15));
    for (let m = -1; m <= 1; m++) eMet.addBox(m * (doorW * 0.26), banquetaH + doorH + 0.24 + trH * 0.5, frontZ + 0.06, 0.04, trH, 0.06, brassC);
  }
  const canD = Math.min(1.40, sidewalkD * 0.66), canY = banquetaH + doorH + 0.20, canW = doorW + jW * 2 + 0.72;
  eStone.addBox(0, canY + 0.09, frontZ + canD * 0.5, canW, 0.18, canD, shadeColor(canteraBase, 0.96));
  eMet.addBox(0, canY + 0.17, frontZ + canD - 0.04, canW + 0.04, 0.06, 0.10, metalBase);
  for (let k = 0; k < 4; k++) eWoo.addBox(0, canY - 0.02, frontZ + 0.20 + ((canD - 0.36) * k) / 3, canW - 0.24, 0.04, 0.12, shadeColor(woodBase, 0.96));
  for (const sd of [-1, 1]) {
    const rx = sd * (canW * 0.38);
    eMet.addTube([[rx, canY + 0.16, frontZ + canD - 0.14], [rx, canY + 0.60, frontZ + 0.04]], 0.024, 6, metalBase);
    const lx = sd * (doorW * 0.5 + 0.08), lz = frontZ - wallT - Math.min(1.02, doorW * 0.42) * 0.5, lW = Math.min(1.02, doorW * 0.42);
    eWoo.addBox(lx, banquetaH + (doorH - 0.08) * 0.5, lz, 0.075, doorH - 0.08, lW, woodBase);
    eGla.addBox(lx, banquetaH + (doorH - 0.08) * 0.62, lz, 0.086, (doorH - 0.08) * 0.48, lW * 0.62, shadeColor(glassC, 1.1));
    eMet.addBox(lx - sd * 0.065, banquetaH + 1.18, frontZ - wallT - lW + 0.16, 0.04, 0.62, 0.04, brassC);
    const scX = sd * (doorW * 0.5 + jW + 0.28);
    eMet.addBox(scX, banquetaH + 2.38, frontZ + 0.14, 0.10, 0.14, 0.18, metalBase);
    eGlow.addBox(scX, banquetaH + 2.52, frontZ + 0.20, 0.14, 0.24, 0.14, glowC, { aoStrength: 0.05 });
    eMet.addBox(scX, banquetaH + 2.66, frontZ + 0.20, 0.20, 0.05, 0.20, metalBase);
    const px = sd * (doorW * 0.5 + jW + 0.34);
    if (Math.abs(px) < halfBW - 0.30) {
      eClay.addLathe(px, banquetaH, frontZ + 0.48, [[0.14, 0], [0.22, 0.12], [0.26, 0.36], [0.22, 0.50], [0.27, 0.56], [0.16, 0.56]], 10, tcC);
      eLeaf.addSphere(px, banquetaH + 0.74, frontZ + 0.48, 0.24, 0.27, 0.24, 5, 8, folC);
    }
  }
  eMet.addBox(0, canY + 0.09, frontZ + canD + 0.015, 0.72, 0.14, 0.03, brassC);

  // 5) azotea_roof_parapet (waterproof roof, parapet, tinaco, solar heater)
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rMem = gRoof.addPrimitive(mClay, "r_mem"), rCan = gRoof.addPrimitive(mCantera, "r_can");
  const rStu = gRoof.addPrimitive(mStucco, "r_stu"), rMet = gRoof.addPrimitive(mMetal, "r_met");
  const rTank = gRoof.addPrimitive(mConcrete, "r_tank"), rWoo = gRoof.addPrimitive(mWood, "r_woo");
  rMem.addBox(0, azoteaY - 0.06, midZ, bW - 0.20, 0.16, bD - 0.20, roofC);
  rCan.addCorniceProfile(0, azoteaY - 0.16, midZ, bW, 0.17, null, trimBase, { height: 0.28, wrapRect: [bW, bD] });
  const pThick = 0.28, pTopY = azoteaY + parapetH;
  rStu.addBox(0, azoteaY + parapetH * 0.5, frontZ - pThick * 0.5, bW, parapetH, pThick, stuccoBase);
  rStu.addBox(0, azoteaY + parapetH * 0.5, backZ + pThick * 0.5, bW, parapetH, pThick, stuccoBase);
  rStu.addBox(-halfBW + pThick * 0.5, azoteaY + parapetH * 0.5, midZ, pThick, parapetH, bD - pThick * 2, stuccoBase);
  rStu.addBox(halfBW - pThick * 0.5, azoteaY + parapetH * 0.5, midZ, pThick, parapetH, bD - pThick * 2, stuccoBase);
  rCan.addBox(0, pTopY + 0.045, frontZ - pThick * 0.5, bW + 0.10, 0.09, pThick + 0.10, trimBase);
  rCan.addBox(0, pTopY + 0.045, backZ + pThick * 0.5, bW + 0.10, 0.09, pThick + 0.10, trimBase);
  rCan.addBox(-halfBW + pThick * 0.5, pTopY + 0.045, midZ, pThick + 0.10, 0.09, bD - pThick * 1.4, trimBase);
  rCan.addBox(halfBW - pThick * 0.5, pTopY + 0.045, midZ, pThick + 0.10, 0.09, bD - pThick * 1.4, trimBase);
  const dentils = clamp(Math.round(bW / 1.05), 6, 14);
  for (let d = 0; d < dentils; d++) rCan.addBox(-halfBW + 0.5 + ((bW - 1.0) * d) / (dentils - 1), azoteaY - 0.10, frontZ + 0.10, 0.18, 0.14, 0.14, shadeColor(canteraBase, 0.95));
  for (const sd of [-1, 1]) rMet.addBox(sd * (halfBW + 0.08), azoteaY + 0.10, backZ + 0.72, 0.24, 0.10, 0.16, shadeColor(metalBase, 0.85));
  const bhH = stories <= 2 ? 0.56 : 1.50, bhX = (rng() > 0.5 ? 1 : -1) * Math.min(halfBW - 1.85, 2.2), bhZ = backZ + 2.05;
  const bhW = Math.min(2.8, bW * 0.30), bhD = Math.min(2.6, bD * 0.26);
  rStu.addBox(bhX, azoteaY + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(stuccoBase, 0.95));
  rCan.addBox(bhX, azoteaY + bhH + 0.08, bhZ, bhW + 0.22, 0.14, bhD + 0.22, trimBase);
  if (bhH > 1.0) rMet.addBox(bhX, azoteaY + 0.74, bhZ + bhD * 0.5 + 0.03, 0.82, 1.44, 0.06, metalBase);
  const tinSide = bhX > 0 ? -1 : 1, tinCnt = stories >= 5 ? 2 : 1, tinBaseH = stories <= 2 ? 0.26 : 0.42, tinSc = stories <= 2 ? 0.88 : 1.0;
  for (let t = 0; t < tinCnt; t++) {
    const tx = tinSide * Math.min(halfBW - 1.45, 2.1) + (tinCnt === 2 ? (t === 0 ? -0.78 : 0.78) : 0);
    const tz = backZ + 1.85 + t * 0.22, y0 = azoteaY + tinBaseH;
    rTank.addBox(tx, azoteaY + tinBaseH * 0.5, tz, 1.16, tinBaseH, 1.16, curbC);
    rTank.addLathe(tx, y0, tz, [[0.52 * tinSc, 0], [0.56 * tinSc, 0.10], [0.56 * tinSc, 0.36 * tinSc], [0.59 * tinSc, 0.40 * tinSc], [0.56 * tinSc, 0.44 * tinSc], [0.56 * tinSc, 0.76 * tinSc], [0.59 * tinSc, 0.80 * tinSc], [0.54 * tinSc, 1.08 * tinSc], [0.44 * tinSc, 1.22 * tinSc], [0.24 * tinSc, 1.28 * tinSc], [0.24 * tinSc, 1.38 * tinSc], [0.02, 1.40 * tinSc]], 12, tinacoC);
    rMet.addTube([[tx + 0.54 * tinSc, y0 + 0.14, tz], [tx + 0.78 * tinSc, y0 + 0.14, tz], [tx + 0.78 * tinSc, azoteaY + 0.06, tz]], 0.028, 6, metalBase);
  }
  const solX = -tinSide * 0.35, solZ = Math.min(frontZ - 2.35, midZ + 0.5), solW = clamp(bW * 0.22, 1.45, 1.95), tankY = azoteaY + (stories <= 2 ? 1.12 : 1.32);
  for (const sx of [-solW * 0.42, solW * 0.42]) {
    rMet.addTube([[solX + sx, azoteaY + 0.02, solZ - 0.55], [solX + sx, tankY - 0.18, solZ - 0.46]], 0.026, 6, metalBase);
    rMet.addTube([[solX + sx, azoteaY + 0.02, solZ + 0.80], [solX + sx, tankY - 0.20, solZ - 0.46]], 0.022, 6, metalBase);
  }
  addHorizCyl(rTank, solX - solW * 0.5, solX + solW * 0.5, tankY, solZ - 0.46, 0.24, 10, tankSteelC);
  rMet.addBox(solX, azoteaY + 0.20, solZ + 0.80, solW * 0.96, 0.10, 0.12, metalBase);
  const tubeCnt = stories <= 2 ? 10 : 8;
  for (let i = 0; i < tubeCnt; i++) {
    const ux = solX - solW * 0.44 + ((solW * 0.88) * i) / (tubeCnt - 1);
    rMet.addTube([[ux, azoteaY + 0.22, solZ + 0.78], [ux, tankY - 0.12, solZ - 0.36]], 0.032, 6, solarTubeC);
  }
  for (let a = 0; a < (stories >= 4 ? 2 : 1); a++) {
    const ax = -bhX * 0.55 + a * 1.15, az = frontZ - 1.55;
    if (Math.abs(ax) < halfBW - 1.0 && Math.abs(az - solZ) > 1.2) {
      rTank.addBox(ax, azoteaY + 0.36, az, 0.84, 0.62, 0.36, shadeColor(trimBase, 0.90));
      rMet.addRing(ax - 0.16, azoteaY + 0.36, az + 0.19, 0.08, 0.20, 0.03, 10, metalBase);
      for (let l = 0; l < 3; l++) rMet.addBox(ax + 0.22, azoteaY + 0.22 + l * 0.13, az + 0.19, 0.22, 0.025, 0.03, metalBase);
    }
  }
  if (bW >= 12.0 && bD >= 11.0 && stories <= 5) {
    const pgW = 3.0, pgD = 2.4, pgX = halfBW - 2.3, pgZ = frontZ - 2.1, pgH = stories <= 2 ? 1.52 : 1.90;
    for (const sx of [-pgW * 0.46, pgW * 0.46]) for (const sz of [-pgD * 0.46, pgD * 0.46]) rWoo.addBox(pgX + sx, azoteaY + pgH * 0.5, pgZ + sz, 0.12, pgH, 0.12, woodBase);
    rWoo.addBox(pgX, azoteaY + pgH, pgZ - pgD * 0.46, pgW + 0.2, 0.13, 0.13, shadeColor(woodBase, 0.90));
    rWoo.addBox(pgX, azoteaY + pgH, pgZ + pgD * 0.46, pgW + 0.2, 0.13, 0.13, shadeColor(woodBase, 0.90));
    for (let k = 0; k < 6; k++) rWoo.addBox(pgX - pgW * 0.45 + (pgW * 0.90 * k) / 5, azoteaY + pgH + 0.09, pgZ, 0.08, 0.09, pgD + 0.18, shadeColor(woodBase, 1.05));
  }

  // Adaptive ornament pass to place every block squarely inside [7400, 10600] tris
  const targetTri = 8150 + (seed % 1150);
  const countTris = () => scene.meshGroups.reduce((s, g) => s + g.primitives.reduce((a, m) => a + m.triangleCount, 0), 0);
  let def = targetTri - countTris();
  if (def > 100) {
    const nPost = clamp(Math.floor(def / 12), 4, 150), fP = Math.ceil(nPost * 0.5), sP = Math.floor((nPost - fP) * 0.5);
    for (let i = 0; i < fP; i++) rMet.addBox(-halfBW + 0.4 + ((bW - 0.8) * i) / Math.max(1, fP - 1), pTopY + 0.19, frontZ - pThick * 0.5, 0.032, 0.22, 0.032, metalBase);
    rMet.addBox(0, pTopY + 0.30, frontZ - pThick * 0.5, bW - 0.5, 0.034, 0.042, shadeColor(metalBase, 1.08));
    for (const sd of [-1, 1]) for (let i = 0; i < sP; i++) rMet.addBox(sd * (halfBW - pThick * 0.5), pTopY + 0.19, backZ + 0.5 + ((bD - 1.0) * i) / Math.max(1, sP - 1), 0.032, 0.22, 0.032, metalBase);
    def = targetTri - countTris();
  }
  if (def > 100) {
    const nTile = clamp(Math.floor(def / 10), 4, 260), cols = Math.max(2, Math.floor(Math.sqrt(nTile))), rows = Math.ceil(nTile / cols);
    let placed = 0;
    for (let r = 0; r < rows && placed < nTile; r++) {
      for (let c = 0; c < cols && placed < nTile; c++) {
        rMem.addBox(-halfBW + 0.65 + ((bW - 1.3) * (c + 0.5)) / cols, azoteaY + 0.032, backZ + 0.65 + ((bD - 1.3) * (r + 0.5)) / rows, 0.28, 0.025, 0.28, shadeColor(roofC, 0.90 + ((r + c) % 2) * 0.12), { skipBottom: true });
        placed++;
      }
    }
    def = targetTri - countTris();
  }
  if (def > 100) {
    const nB = clamp(Math.floor(def / 12), 4, 140);
    for (let i = 0; i < nB; i++) rCan.addBox(-halfBW + 0.4 + ((bW - 0.8) * i) / Math.max(1, nB - 1), pTopY + 0.11, backZ + pThick * 0.5, 0.14, 0.04, 0.22, shadeColor(tcC, 0.96));
  }

  scene.addNode({ name: "banqueta_018m_curb", mesh: gBanq.index, isRoot: true });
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
    dimensionsM: SHARD.dimensionsM, uiAccentHex: accentHex, parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(doorW.toFixed(2)), heightM: Number(doorH.toFixed(2)), position: [0, 0.18, Number(frontZ.toFixed(3))] }],
    stats: { bytes: stats.bytes, kb: stats.kb, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes, meshes: stats.meshes, materials: stats.materials, bboxMin: stats.bboxMin, bboxMax: stats.bboxMax },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { stats } = build();
  console.log(`[BUILT] ${SHARD.id} | ${stats.triangles} tris | ${stats.vertices} verts | ${stats.kb} KB | ${stats.nodes} nodes | minY=${stats.bboxMin[1]}m | maxY=${stats.bboxMax[1]}m`);
}
