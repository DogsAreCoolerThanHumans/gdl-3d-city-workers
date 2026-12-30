import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B7569","wave":26,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1069","lat":20.678377,"lon":-103.429182,"catedralOffsetM":[-8492.1,0,-183.5],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":16.9,"heightY":17.1,"depthZ":17.4},"uiAccentHex":"#C87A3B","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 5-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 660.8m from spawn). Footprint 16.9x17.4m, height 17.1m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B7569_real_vallarta_calle_sebastian_bach_1069","glbFile":"B7569_real_vallarta_calle_sebastian_bach_1069.glb"};

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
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
function isWarmHex(hex) {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return false;
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return !((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95));
}
function wCol(hex, fb = "#C87A3B", f = 1) {
  return shadeColor(hexToLinear(isWarmHex(hex) ? hex : fb, 1), f);
}
function boxF(mb, cx, y0, cz, sx, sy, sz, rgba, opts = {}) {
  mb.addBox(cx, y0 + sy * 0.5, cz, sx, sy, sz, rgba, opts);
}
function detectStyle(title, brief) {
  const t = (title + " " + brief).toLowerCase();
  if (t.includes("vallarta moderno") || t.includes("comercial")) return "commercial_modern";
  if (t.includes("galerias contemporaneo")) return "contemporary";
  if (t.includes("zapopan") || t.includes("arbolada")) return "zapopan_arbolada";
  return "tapatia_modernista";
}
function computeLevels(H, stories) {
  const curbH = 0.18, parH = stories <= 2 ? 0.78 : stories <= 4 ? 0.86 : 0.92;
  const usable = Math.max(5.8, H - curbH - parH);
  const groundH = clamp((usable / stories) * 1.15, 3.44, 3.86);
  const upperCount = Math.max(1, stories - 1);
  const upperH = Math.max(2.55, (usable - groundH) / upperCount);
  const levels = [curbH, curbH + groundH];
  for (let i = 1; i <= upperCount; i++) levels.push(curbH + groundH + upperH * i);
  const roofY = levels[levels.length - 1];
  return { curbH, groundH, upperH, levels, roofY, parH, parTop: roofY + parH };
}
function addPlanter(mb, folC, potC, x, y0, z, rx, h, segs = 6, twoLobe = false) {
  const pH = h * 0.50, rB = Math.max(0.10, rx * 0.62), rT = Math.max(0.13, rx * 0.88);
  mb.addLathe(x, y0, z, [[0.015, 0], [rB, 0], [rT, pH * 0.82], [rT + 0.03, pH], [rT - 0.03, pH]], segs, potC, { aoStrength: 0.34 });
  mb.addSphere(x, y0 + pH + h * 0.18, z, rx * 0.74, h * 0.28, rx * 0.74, 4, segs, folC, { aoStrength: 0.26 });
  if (twoLobe) mb.addSphere(x + rx * 0.24, y0 + pH + h * 0.12, z + rx * 0.12, rx * 0.44, h * 0.20, rx * 0.44, 4, segs, shadeColor(folC, 1.07), { aoStrength: 0.26 });
}
function addWin(g, f, tr, wd, gl, pl, cx, cy, cz, w, h, yaw, c, o) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cs + lz * sn, cy + ly, cz - lx * sn + lz * cs];
  const bx = (mb, lx, ly, lz, sx, sy, sz, rgba, ex = {}) => {
    const p = xf(lx, ly, lz);
    mb.addBox(p[0], p[1], p[2], sx, sy, sz, rgba, { yaw, ...ex });
  };
  const ft = clamp(o.ft ?? 0.08, 0.055, 0.11), dp = clamp(o.dp ?? 0.18, 0.12, 0.24);
  const iw = Math.max(0.32, w - ft * 2), ih = Math.max(0.44, h - ft * 2);
  if (o.compact) {
    // Lean 5-box architectural recessed window for secondary side/rear bays
    bx(tr, 0, h * 0.5 + 0.04, dp * 0.30, w + 0.14, 0.11, dp * 0.62, shadeColor(c.cantera, 1.02));
    bx(tr, 0, -h * 0.5 - 0.04, dp * 0.38, w + 0.16, 0.09, dp * 0.78, shadeColor(c.cantera, 0.90));
    bx(g, 0, 0, 0.02, iw, ih, 0.04, c.glass, { aoStrength: 0.18 });
    if (o.lit) bx(gl, 0, ih * 0.22, 0.045, iw - 0.06, ih * 0.34, 0.018, c.glow, { aoStrength: 0.08 });
    bx(f, 0, 0, 0.075, 0.042, ih, 0.05, c.herreria);
    if (o.hDiv) bx(f, 0, 0.06, 0.075, iw, 0.036, 0.05, c.herreria);
    if (o.jambs) {
      bx(tr, -w * 0.5 + ft * 0.5, 0, dp * 0.22, ft, h, dp * 0.46, shadeColor(c.cantera, 0.95));
      bx(tr, w * 0.5 - ft * 0.5, 0, dp * 0.22, ft, h, dp * 0.46, shadeColor(c.cantera, 0.95));
    }
    return;
  }
  bx(tr, -w * 0.5 + ft * 0.5, 0, dp * 0.28, ft * 1.1, h + 0.04, dp * 0.56, c.cantera);
  bx(tr, w * 0.5 - ft * 0.5, 0, dp * 0.28, ft * 1.1, h + 0.04, dp * 0.56, c.cantera);
  bx(tr, 0, h * 0.5 + 0.05, dp * 0.36, w + 0.18, 0.12, dp * 0.72, shadeColor(c.cantera, 1.05));
  bx(tr, 0, -h * 0.5 - 0.045, dp * 0.44, w + 0.18, 0.09, dp * 0.88, shadeColor(c.cantera, 0.90));
  if (o.hood) bx(tr, 0, h * 0.5 + 0.16, dp * 0.62, w + 0.28, 0.085, dp * 1.02, shadeColor(c.cantera, 0.93));
  if (o.corbels) {
    bx(tr, -w * 0.40, -h * 0.5 - 0.14, dp * 0.36, 0.10, 0.12, dp * 0.60, shadeColor(c.cantera, 0.84));
    bx(tr, w * 0.40, -h * 0.5 - 0.14, dp * 0.36, 0.10, 0.12, dp * 0.60, shadeColor(c.cantera, 0.84));
  }
  bx(g, 0, 0, 0.02, iw, ih, 0.04, c.glass, { aoStrength: 0.18 });
  if (o.lit) bx(gl, 0, ih * 0.18, 0.046, iw - 0.04, ih * 0.38, 0.018, c.glow, { aoStrength: 0.08 });
  else if (o.curtain) bx(wd, 0, ih * 0.26, 0.044, iw - 0.04, ih * 0.28, 0.018, shadeColor(c.accent, 0.72));
  const vD = o.vDivs ?? 1, hD = o.hDivs ?? 0;
  for (let i = 1; i <= vD; i++) bx(f, -iw * 0.5 + (iw * i) / (vD + 1), 0, 0.075, 0.038, ih, 0.055, c.herreria);
  for (let j = 1; j <= hD; j++) bx(f, 0, -ih * 0.5 + (ih * j) / (hD + 1), 0.075, iw, 0.036, 0.055, c.herreria);
  if (o.louvers > 0) {
    const sp = w * 0.25, sx = (o.lSide ?? 1) * (w * 0.5 - sp * 0.5 - 0.03);
    for (let k = 0; k < o.louvers; k++) bx(wd, sx - sp * 0.5 + ((k + 0.5) * sp) / o.louvers, 0, dp * 0.62, 0.034, h - 0.06, 0.12, c.wood);
  }
  if (o.reja > 0) {
    bx(f, 0, h * 0.34, dp * 0.58, iw + 0.06, 0.032, 0.032, c.herreria);
    bx(f, 0, -h * 0.34, dp * 0.58, iw + 0.06, 0.032, 0.032, c.herreria);
    for (let b = 0; b < o.reja; b++) bx(f, -iw * 0.44 + (iw * 0.88 * b) / Math.max(1, o.reja - 1), 0, dp * 0.58, 0.026, h - 0.06, 0.028, c.herreria);
  }
  if (o.juliet > 0) {
    const pj = 0.20, rh = clamp(h * 0.36, 0.72, 0.98), by = -h * 0.5 + 0.03;
    bx(f, 0, by + rh, pj, w + 0.08, 0.045, 0.05, c.herreria);
    bx(f, 0, by + 0.06, pj, w + 0.08, 0.032, 0.04, c.herreria);
    for (let b = 0; b < o.juliet; b++) bx(f, -w * 0.44 + (w * 0.88 * b) / Math.max(1, o.juliet - 1), by + rh * 0.5, pj, 0.024, rh - 0.06, 0.024, c.herreria);
  }
  if (o.planter && pl) {
    const pW = Math.min(w * 0.84, 1.35), pY = -h * 0.5 + 0.08;
    bx(wd, 0, pY, dp * 0.62 + 0.08, pW, 0.14, 0.20, c.terracotta);
    const p = xf(0, pY + 0.13, dp * 0.62 + 0.08);
    pl.addSphere(p[0], p[1], p[2], 0.22, 0.12, 0.12, 4, 6, c.foliage, { aoStrength: 0.28 });
  }
}
function addBalcony(tr, f, tl, pl, cx, fY, zF, bW, bP, rH, styleMode, nBal, c, addPot) {
  const sH = 0.19;
  boxF(tr, cx, fY - sH * 0.5, zF + bP * 0.5, bW, sH, bP, shadeColor(c.cantera, 0.98));
  boxF(tl, cx, fY + sH * 0.48, zF + bP * 0.48, bW - 0.12, 0.032, bP - 0.10, c.terracotta);
  const nCor = bW > 3.0 ? 3 : 2;
  for (let i = 0; i < nCor; i++) {
    const ox = -bW * 0.36 + (bW * 0.72 * i) / Math.max(1, nCor - 1);
    boxF(tr, cx + ox, fY - sH * 1.4, zF + bP * 0.26, 0.14, 0.17, bP * 0.48, shadeColor(c.cantera, 0.84));
  }
  const bY = fY + sH * 0.5, fZ = zF + bP - 0.05;
  boxF(f, cx, bY + rH - 0.02, fZ, bW, 0.05, 0.07, shadeColor(c.herreria, 1.08));
  boxF(f, cx - bW * 0.48, bY + rH - 0.02, zF + bP * 0.5, 0.05, 0.05, bP, shadeColor(c.herreria, 1.08));
  boxF(f, cx + bW * 0.48, bY + rH - 0.02, zF + bP * 0.5, 0.05, 0.05, bP, shadeColor(c.herreria, 1.08));
  if (styleMode === "solid_parapet") {
    boxF(tr, cx, bY, fZ - 0.02, bW - 0.04, rH * 0.68, 0.11, shadeColor(c.accent, 0.96));
  } else if (styleMode === "horizontal_slat") {
    for (let s = 0; s < 3; s++) boxF(f, cx, bY + 0.18 + ((rH - 0.30) * s) / 2, fZ, bW - 0.06, 0.03, 0.032, c.herreria);
    boxF(f, cx, bY, fZ, 0.036, rH, 0.036, c.herreria);
  } else {
    boxF(f, cx, bY + 0.06, fZ, bW, 0.034, 0.04, c.herreria);
    for (let b = 0; b < nBal; b++) boxF(f, cx - bW * 0.45 + (bW * 0.90 * b) / Math.max(1, nBal - 1), bY + 0.06, fZ, 0.026, rH - 0.08, 0.026, c.herreria);
  }
  if (addPot && pl) addPlanter(pl, c.foliage, c.terracotta, cx - bW * 0.32, bY, zF + bP * 0.56, 0.20, 0.40, 6, false);
}

function buildScene(lod = 0) {
  const rng = makeRng(hashStr(SHARD.id + "|" + SHARD.title + "|" + SHARD.paletteHexes.join(",")));
  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const style = detectStyle(SHARD.title, SHARD.architecturalBrief);
  const mSt = String(SHARD.architecturalBrief || "").match(/(\d+)-story/i);
  const stories = mSt ? clamp(parseInt(mSt[1], 10), 2, 6) : clamp(Math.round((H - 0.7) / 3.28), 2, 6);
  const fl = computeLevels(H, stories);

  const pal = SHARD.paletteHexes || ["#EFE7DB", "#C98548", "#5C5349", "#B46B3C", "#F6EFE4"];
  const c = {
    stucco: wCol(pal[0], "#EDE4D7", 0.94 + rng() * 0.12),
    stuccoLt: wCol(pal[4], "#F5EEE3", 0.96 + rng() * 0.06),
    cantera: wCol(pal[1], "#C98548", 0.90 + rng() * 0.16),
    zocalo: wCol(pal[2], "#524940", 0.80 + rng() * 0.20),
    accent: wCol(pal[3], "#B46B3C", 0.88 + rng() * 0.18),
    concrete: wCol("#8D8274", "#8D8274", 0.92 + rng() * 0.14),
    concEdge: wCol("#746A5E", "#746A5E", 0.95),
    podo: wCol("#C98A2E", "#C98A2E", 0.95),
    herreria: wCol("#352E28", "#352E28", 0.92 + rng() * 0.16),
    glass: wCol("#3A2F26", "#3A2F26", 0.92 + rng() * 0.14),
    glow: wCol("#E8A85C", "#E8A85C", 1),
    terracotta: wCol("#A34E2E", "#A34E2E", 0.90 + rng() * 0.14),
    azotea: wCol("#8E3C2B", "#8E3C2B", 0.92 + rng() * 0.14),
    wood: wCol("#6E4225", "#6E4225", 0.92 + rng() * 0.16),
    brass: wCol("#C29248", "#C29248", 0.96),
    tinaco: rng() > 0.45 ? wCol("#C9B8A0", "#C9B8A0", 0.95) : wCol("#3F3730", "#3F3730", 1),
    solarTank: wCol("#C8B8A4", "#C8B8A4", 0.96),
    solarTube: wCol("#2C241E", "#2C241E", 1),
    foliage: wCol(rng() > 0.5 ? "#4F5D34" : "#5D693A", "#4F5D34", 0.92 + rng() * 0.14),
  };

  const banqD = clamp(D >= 14 ? 1.50 : 1.28, 1.22, 1.55);
  const rearM = 0.28, sideM = 0.30;
  const bW = Math.max(7.2, W - sideM * 2), bHW = bW * 0.5;
  const bBack = -D * 0.5 + rearM, bFront = D * 0.5 - banqD, bD = bFront - bBack, bCZ = (bBack + bFront) * 0.5;
  const doorW = clamp(Number(Math.min(3.40, bW * 0.34).toFixed(2)), 2.55, 3.40);
  const doorH = clamp(Number(Math.min(fl.groundH - 0.24, 3.40).toFixed(2)), 3.22, 3.40);
  const lobbyD = clamp(bD * 0.28, 2.50, 3.50), jambW = 0.18, lInnerW = doorW + jambW * 2, lCeilY = fl.curbH + doorH + 0.06;

  // LOD tuning parameter (0 = base, negative = richer for low-story, positive = leaner for tall/wide)
  const frontBays = clamp(Math.round(bW / (lod >= 2 ? 4.4 : lod === 1 ? 4.0 : 3.6)), 2, lod >= 1 ? 4 : 5);
  const sideBays = clamp(Math.round(bD / (lod >= 2 ? 5.6 : lod === 1 ? 4.8 : 4.2)), 2, lod >= 1 ? 3 : 4);
  const rearBays = clamp(Math.round(bW / (lod >= 2 ? 5.6 : lod === 1 ? 4.8 : 4.2)), 2, lod >= 1 ? 3 : 4);
  const balN = clamp(5 - lod, 3, 9);
  const rejaN = clamp(6 - lod, 4, 10);
  const julietN = clamp(4 - lod, 0, 8);
  const podoRows = lod <= -2 ? 2 : 1;
  const podoN = clamp(Math.round(W * (lod <= -1 ? 1.05 : lod <= 0 ? 0.80 : 0.55)), 6, 18);
  const solTubes = clamp(8 - Math.max(0, lod - 1), 6, 11);
  const compactSide = lod >= 0;
  const compactRear = lod >= 0;
  const fullFront = lod <= 0;

  const scene = new GltfSceneBuilder(SHARD.id + "_" + style);
  const mS = scene.addMaterial("Stucco_Warm", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mC = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.84, metallicFactor: 0.03 });
  const mK = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.93, metallicFactor: 0.02 });
  const mH = scene.addMaterial("Herreria_Dark", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mG = scene.addMaterial("Glass_Warm_Bronze", { roughnessFactor: 0.14, metallicFactor: 0.35 });
  const mA = scene.addMaterial("Terracotta_Azotea", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mW = scene.addMaterial("Wood_Hardwood", { roughnessFactor: 0.68, metallicFactor: 0.04 });
  const mB = scene.addMaterial("Metal_Brass_Copper", { roughnessFactor: 0.28, metallicFactor: 0.88 });
  const mL = scene.addMaterial("Warm_Glow_Emissive", { roughnessFactor: 0.35, metallicFactor: 0.05, emissiveFactor: [0.85, 0.50, 0.18] });
  const mE = scene.addMaterial("Poly_Equipment", { roughnessFactor: 0.56, metallicFactor: 0.08 });

  // 1) banqueta_018m_curb
  const gCurb = scene.createMeshGroup("banqueta_018m_curb");
  const cK = gCurb.addPrimitive(mK, "curb_conc"), cT = gCurb.addPrimitive(mC, "curb_trim"), cM = gCurb.addPrimitive(mH, "curb_metal"), cP = gCurb.addPrimitive(mE, "curb_plant");
  const cZ = D * 0.5, lip = 0.08;
  boxF(cK, 0, 0, bCZ - rearM * 0.5, W, 0.18, D - banqD, shadeColor(c.concrete, 0.90));
  boxF(cK, 0, 0, cZ - banqD * 0.5 - lip * 0.5, W, 0.18, banqD - lip, c.concrete);
  boxF(cT, 0, 0, cZ - lip * 0.5, W, 0.12, lip, shadeColor(c.concEdge, 0.96));
  boxF(cT, 0, 0.12, cZ - lip * 0.68, W, 0.06, lip * 0.64, shadeColor(c.concEdge, 1.06));
  const tileN = clamp(Math.round(W / 2.2), 4, 9);
  for (let i = 0; i < tileN; i++) boxF(cK, -W * 0.5 + (i + 0.5) * (W / tileN), 0.18, cZ - banqD * 0.5 - 0.05, W / tileN - 0.05, 0.014, banqD - 0.20, shadeColor(c.concrete, 0.93 + ((i * 23) % 7) * 0.018));
  const podoZ = cZ - 0.34;
  boxF(cT, 0, 0.18, podoZ, W - 0.24, 0.014, 0.32, c.podo);
  for (let r = 0; r < podoRows; r++) {
    const rz = podoRows === 1 ? podoZ : podoZ - 0.08 + r * 0.16;
    for (let i = 0; i < podoN; i++) boxF(cT, -W * 0.45 + (W * 0.90 * i) / Math.max(1, podoN - 1), 0.194, rz, 0.09, 0.014, 0.08, shadeColor(c.podo, 1.08));
  }
  for (const s of [-1, 1]) {
    const gx = s * (W * 0.5 - 0.90), gz = cZ - 0.22;
    boxF(cM, gx, 0.182, gz, 0.68, 0.016, 0.26, c.herreria);
    for (let b = 0; b < 4; b++) boxF(cM, gx - 0.24 + b * 0.16, 0.196, gz, 0.028, 0.012, 0.22, shadeColor(c.herreria, 1.15));
  }
  const hClear = Math.max(2.05, doorW * 0.5 + 0.85);
  const bXs = W >= 14.0 && lod <= -1 ? [-hClear, hClear, -W * 0.42, W * 0.42] : [-hClear, hClear];
  for (const bx of bXs) if (Math.abs(bx) < W * 0.46) cM.addLathe(bx, 0.18, cZ - 0.26, [[0.09, 0], [0.07, 0.08], [0.06, 0.62], [0.072, 0.72], [0.05, 0.82], [0.015, 0.86]], 8, c.herreria);
  if (W >= 11.4) {
    for (const s of [-1, 1]) {
      const px = s * (bHW - 0.85), pz = cZ - banqD + 0.56;
      if (Math.abs(px) < hClear + 0.45) continue;
      boxF(cT, px, 0.18, pz, 0.92, 0.36, 0.58, shadeColor(c.cantera, 0.92));
      boxF(cT, px, 0.54, pz, 1.00, 0.05, 0.66, shadeColor(c.cantera, 1.05));
      addPlanter(cP, c.foliage, c.terracotta, px, 0.59, pz, 0.23, 0.46, 6, lod <= -1);
    }
  }
  scene.addNode({ name: "banqueta_018m_curb", mesh: gCurb.index, isRoot: true });

  // 2) primary_building_mass (ground walls cleanly split around open entrance_main alcove)
  const gMass = scene.createMeshGroup("primary_building_mass");
  const msS = gMass.addPrimitive(mS, "mass_stucco"), msC = gMass.addPrimitive(mC, "mass_cantera"), msZ = gMass.addPrimitive(mK, "mass_zoc"), msP = gMass.addPrimitive(mH, "mass_pipe"), msW = gMass.addPrimitive(mW, "mass_wood");
  const coreD = bD - lobbyD, wingW = (bW - lInnerW) * 0.5;
  boxF(msS, 0, fl.curbH, bBack + coreD * 0.5, bW, fl.groundH, coreD, c.stucco);
  boxF(msS, -bHW + wingW * 0.5, fl.curbH, bFront - lobbyD * 0.5, wingW, fl.groundH, lobbyD, c.stucco);
  boxF(msS, bHW - wingW * 0.5, fl.curbH, bFront - lobbyD * 0.5, wingW, fl.groundH, lobbyD, c.stucco);
  boxF(msS, 0, lCeilY, bFront - lobbyD * 0.5, lInnerW, Math.max(0.18, fl.curbH + fl.groundH - lCeilY), lobbyD, c.stucco);

  const zocH = clamp(0.76 + rng() * 0.22, 0.72, 1.0);
  boxF(msZ, 0, fl.curbH, bBack - 0.04, bW + 0.14, zocH, 0.10, c.zocalo);
  boxF(msZ, -bHW - 0.04, fl.curbH, bCZ, 0.10, zocH, bD + 0.06, c.zocalo);
  boxF(msZ, bHW + 0.04, fl.curbH, bCZ, 0.10, zocH, bD + 0.06, c.zocalo);
  for (const s of [-1, 1]) {
    const wx = s * (bHW - wingW * 0.5 + 0.04);
    boxF(msZ, wx, fl.curbH, bFront + 0.04, wingW + 0.06, zocH, 0.09, c.zocalo);
    boxF(msC, wx, fl.curbH + zocH, bFront + 0.055, wingW + 0.10, 0.07, 0.13, shadeColor(c.cantera, 1.02));
  }
  const upShift = style === "contemporary" ? -0.05 : 0;
  for (let i = 1; i < stories; i++) {
    const tone = (i === stories - 1 || (stories >= 5 && i === 2)) ? c.stuccoLt : shadeColor(c.stucco, 0.96 + (i % 2) * 0.04);
    boxF(msS, 0, fl.levels[i], bCZ + upShift, bW, fl.upperH, bD - Math.abs(upShift), tone);
  }
  for (let i = 1; i <= stories; i++) {
    const top = i === stories;
    msC.addCorniceProfile(0, fl.levels[i] - (top ? 0.17 : 0.10), bCZ, bW, top ? 0.22 : 0.14, null, shadeColor(c.cantera, top ? 1.06 : 0.98), { height: top ? 0.24 : 0.15, wrapRect: [bW + 0.04, bD + 0.04] });
  }
  const totH = fl.roofY - fl.curbH, qN = clamp(Math.floor(totH / (lod <= -1 ? 1.0 : lod >= 1 ? 1.9 : 1.5)), 4, 11), qH = totH / qN;
  for (let r = 0; r < qN; r++) {
    const qy = fl.curbH + r * qH + 0.04;
    if (qy < fl.curbH + zocH) continue;
    const xl = r % 2 === 0 ? 0.42 : 0.26, zl = r % 2 === 0 ? 0.26 : 0.42;
    const qc = shadeColor(c.cantera, 0.92 + (r % 2) * 0.08);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxF(msC, sx * (bHW + 0.03 - xl * 0.5), qy, sz > 0 ? bFront + 0.03 - zl * 0.5 : bBack - 0.03 + zl * 0.5, xl, qH - 0.08, zl, qc);
  }
  const finSide = rng() > 0.5 ? 1 : -1;
  const finN = style === "commercial_modern" ? Math.min(frontBays + 1, 4) : 2;
  for (let i = 0; i < finN; i++) {
    const fx = finN === 2 ? (i === 0 ? -bHW + 0.15 : bHW - 0.15) : -bHW + 0.14 + ((bW - 0.28) * i) / Math.max(1, finN - 1);
    const y0 = Math.abs(fx) < lInnerW * 0.5 + 0.22 ? fl.levels[1] : fl.curbH;
    boxF(msC, fx, y0, bFront + 0.10, 0.24, fl.roofY - y0 + (style === "tapatia_modernista" ? 0.40 : 0.16), 0.22, i % 2 === 0 ? c.accent : c.cantera);
  }
  const upH = fl.roofY - fl.levels[1], slN = clamp(Math.round(upH * (lod <= -1 ? 0.9 : 0.55)), 4, 8);
  const bX = finSide * (bHW - Math.min(1.55, bW * 0.18));
  for (let s = 0; s < slN; s++) boxF(msW, bX, fl.levels[1] + 0.30 + ((upH - 0.6) * s) / Math.max(1, slN - 1), bFront + 0.13, 0.88, 0.08, 0.16, shadeColor(c.wood, 0.94 + (s % 2) * 0.08));
  for (const s of [-1, 1]) {
    for (let b = 1; b < sideBays; b++) {
      const sz = bBack + (bD * b) / sideBays;
      boxF(msC, s * (bHW + 0.04), fl.curbH + zocH, sz, 0.11, fl.roofY - fl.curbH - zocH, 0.32, shadeColor(c.cantera, 0.95));
    }
    const px = s * (bHW + 0.06), pz = bBack + 0.36;
    msP.addTube([[px, fl.roofY + 0.06, pz], [px, fl.curbH + 0.42, pz], [px + s * 0.10, fl.curbH + 0.08, pz]], 0.05, 6, c.herreria);
    for (let k = 0; k < 4; k++) boxF(msP, px, fl.curbH + 0.7 + ((totH - 1.1) * k) / 3, pz, 0.13, 0.06, 0.14, shadeColor(c.herreria, 1.12));
  }
  const revN = lod <= -1 ? 5 : 3;
  for (let r = 0; r < revN; r++) {
    const ry = fl.curbH + zocH + 0.24 + ((fl.groundH - zocH - 0.42) * r) / Math.max(1, revN - 1);
    boxF(msC, -bHW + wingW * 0.5, ry, bFront + 0.02, wingW - 0.16, 0.042, 0.05, shadeColor(c.stuccoLt, 0.90));
    boxF(msC, bHW - wingW * 0.5, ry, bFront + 0.02, wingW - 0.16, 0.042, 0.05, shadeColor(c.stuccoLt, 0.90));
  }
  scene.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });

  // 3) street_facade_windows
  const gWin = scene.createMeshGroup("street_facade_windows");
  const wG = gWin.addPrimitive(mG, "win_glass"), wF = gWin.addPrimitive(mH, "win_frame"), wT = gWin.addPrimitive(mC, "win_trim");
  const wWd = gWin.addPrimitive(mW, "win_wood"), wGl = gWin.addPrimitive(mL, "win_glow"), wTl = gWin.addPrimitive(mA, "win_tile"), wPl = gWin.addPrimitive(mE, "win_plant");
  const wingClr = wingW - 0.68;
  if (wingClr >= 1.0) {
    const gwW = Math.min(style === "commercial_modern" ? 2.35 : 1.72, wingClr * 0.78);
    const gwH = style === "commercial_modern" ? Math.min(2.30, fl.groundH - 0.95) : 1.70;
    const gwY = style === "commercial_modern" ? fl.curbH + 0.62 + gwH * 0.5 : fl.curbH + 1.08 + gwH * 0.5;
    for (const s of [-1, 1]) {
      const wx = s * (lInnerW * 0.5 + wingW * 0.5);
      addWin(wG, wF, wT, wWd, wGl, wPl, wx, gwY, bFront, gwW, gwH, 0, c, { hood: true, corbels: true, vDivs: 1, hDivs: 1, reja: style === "commercial_modern" ? 0 : rejaN, lit: true, planter: style !== "commercial_modern" && lod <= -1 });
      if (style === "commercial_modern") {
        boxF(wWd, wx, gwY + gwH * 0.5 + 0.28, bFront + 0.42, gwW + 0.24, 0.13, 0.78, c.accent);
        boxF(wF, wx, gwY + gwH * 0.5 + 0.24, bFront + 0.80, gwW + 0.26, 0.055, 0.05, c.herreria);
      }
    }
  }
  const balModes = style === "contemporary" ? ["horizontal_slat", "solid_parapet"] : ["vertical_herreria", "horizontal_slat"];
  const balMode = balModes[Math.floor(rng() * balModes.length)];
  const cwF = (bW - 0.88) / frontBays;
  for (let si = 1; si < stories; si++) {
    const fY = fl.levels[si], winW = clamp(cwF * 0.58, 1.15, 2.45);
    const balRow = si === 1 || (stories >= 4 && si === 3) || (style === "contemporary" && si % 2 === 1);
    for (let bi = 0; bi < frontBays; bi++) {
      const wx = -bHW + 0.44 + (bi + 0.5) * cwF;
      const isBal = balRow && (frontBays <= 3 || bi % 2 === (si % 2));
      const winH = isBal ? Math.min(2.20, fl.upperH - 0.52) : Math.min(1.60, fl.upperH - 0.96);
      const wy = isBal ? fY + 0.16 + winH * 0.5 : fY + 0.92 + winH * 0.5;
      addWin(wG, wF, wT, wWd, wGl, wPl, wx, wy, bFront, winW, winH, 0, c, {
        compact: !fullFront && !isBal && si > 1,
        jambs: true,
        hood: !isBal && lod <= 0,
        corbels: !isBal && lod <= -1,
        vDivs: 1,
        hDivs: lod <= 0 ? 1 : 0,
        hDiv: true,
        louvers: lod <= -1 && bi === 0 ? 2 : 0,
        lSide: bi % 2 === 0 ? 1 : -1,
        juliet: !isBal && julietN > 0 ? julietN : 0,
        lit: rng() > 0.65,
        curtain: rng() > 0.45,
        planter: !isBal && lod <= -1 && rng() > 0.4,
      });
      if (isBal) addBalcony(wT, wF, wTl, wPl, wx, fY + 0.10, bFront, Math.min(cwF * 0.86, winW + 0.60), clamp(banqD * 0.50, 0.56, 0.74), clamp(fl.upperH * 0.36, 0.92, 1.04), balMode, balN, c, lod <= 0 && bi % 2 === 0);
    }
  }
  const celX = finSide * (-bHW + Math.min(1.50, bW * 0.18)), celW = Math.min(1.10, cwF * 0.45);
  const celY0 = fl.levels[1] + 0.32, celH = fl.roofY - celY0 - 0.32, celRows = clamp(stories + (lod <= -1 ? 4 : 2), 5, 9);
  if (bW >= 11.8 && celH >= 2.2) {
    for (let r = 0; r < celRows; r++) boxF(wT, celX, celY0 + (celH * (r + 0.5)) / celRows - 0.03, bFront + 0.12, celW, 0.055, 0.13, shadeColor(c.terracotta, 0.94));
    for (let k = 0; k <= 3; k++) boxF(wT, celX - celW * 0.5 + (celW * k) / 3, celY0, bFront + 0.12, 0.055, celH, 0.13, shadeColor(c.terracotta, 0.88));
  }
  const cwR = (bW - 1.1) / rearBays;
  for (let si = 1; si < stories; si++) {
    const fY = fl.levels[si], winW = clamp(cwR * 0.44, 0.95, 1.80), winH = Math.min(1.36, fl.upperH - 1.04);
    for (let bi = 0; bi < rearBays; bi++) {
      addWin(wG, wF, wT, wWd, wGl, null, -bHW + 0.55 + (bi + 0.5) * cwR, fY + 1.04 + winH * 0.5, bBack, winW, winH, Math.PI, c, { compact: compactRear, jambs: lod <= 0, hDiv: lod <= 0, vDivs: 1, hDivs: lod <= -1 ? 1 : 0, lit: rng() > 0.78 });
    }
  }
  const cS = (bD - 1.2) / sideBays;
  for (const s of [-1, 1]) {
    for (let si = 1; si < stories; si++) {
      const fY = fl.levels[si], winW = clamp(cS * 0.42, 0.90, 1.68), winH = Math.min(1.34, fl.upperH - 1.04);
      for (let bi = 0; bi < sideBays; bi++) {
        addWin(wG, wF, wT, wWd, wGl, null, s * bHW, fY + 1.06 + winH * 0.5, bBack + 0.60 + (bi + 0.5) * cS, winW, winH, s > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, c, { compact: compactSide, jambs: lod <= 0, hDiv: lod <= 0, vDivs: 1, hDivs: lod <= -1 ? 1 : 0, lit: rng() > 0.78 });
      }
    }
  }
  if (lod <= -1) {
    for (const s of [-1, 1]) addWin(wG, wF, wT, wWd, wGl, null, s * bHW, fl.curbH + 1.85, bCZ, 1.26, 1.44, s > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, c, { hood: true, corbels: true, vDivs: 1, hDivs: 1, reja: Math.max(4, rejaN - 2), lit: true });
  }
  scene.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });

  // 4) entrance_main (open walkable street-aligned portal + deep warm lobby alcove)
  const gEnt = scene.createMeshGroup("entrance_main");
  const eC = gEnt.addPrimitive(mC, "ent_cantera"), eW = gEnt.addPrimitive(mW, "ent_wood"), eM = gEnt.addPrimitive(mH, "ent_metal");
  const eB = gEnt.addPrimitive(mB, "ent_brass"), eG = gEnt.addPrimitive(mG, "ent_glass"), eL = gEnt.addPrimitive(mL, "ent_glow");
  const eP = gEnt.addPrimitive(mE, "ent_plant"), eT = gEnt.addPrimitive(mA, "ent_tile");
  const abZ = bFront - lobbyD, iH = lCeilY - fl.curbH;
  boxF(eC, 0, 0, abZ + lobbyD * 0.5 + 0.04, lInnerW, fl.curbH + 0.008, lobbyD + 0.08, shadeColor(c.cantera, 0.90));
  boxF(eT, 0, fl.curbH, bFront + 0.04, doorW + 0.34, 0.014, 0.34, shadeColor(c.terracotta, 0.88));
  boxF(eB, 0, fl.curbH + 0.012, bFront + 0.02, doorW + 0.10, 0.008, 0.045, c.brass);
  for (const s of [-1, 1]) {
    const wx = s * (lInnerW * 0.5 - 0.04);
    boxF(eC, wx, fl.curbH, abZ + lobbyD * 0.5, 0.08, iH, lobbyD, shadeColor(c.stuccoLt, 0.94));
    boxF(eC, wx - s * 0.045, fl.curbH, abZ + lobbyD * 0.5, 0.03, 0.16, lobbyD - 0.04, c.zocalo);
    const nSl = lod <= -1 ? 7 : 5;
    for (let k = 0; k < nSl; k++) boxF(eW, wx - s * 0.055, fl.curbH + 0.18, abZ + 0.22 + ((lobbyD - 0.44) * k) / Math.max(1, nSl - 1), 0.03, 1.50, 0.085, shadeColor(c.wood, 0.92 + (k % 2) * 0.10));
    boxF(eB, wx - s * 0.06, fl.curbH + 1.72, abZ + lobbyD * 0.5, 0.034, 0.042, lobbyD - 0.12, c.brass);
    eL.addSphere(wx - s * 0.14, fl.curbH + 2.28, abZ + lobbyD * 0.52, 0.08, 0.10, 0.08, 5, 6, c.glow, { aoStrength: 0.05 });
  }
  boxF(eC, 0, lCeilY - 0.06, abZ + lobbyD * 0.5, lInnerW, 0.08, lobbyD, shadeColor(c.stuccoLt, 0.90));
  for (let b = 0; b < 3; b++) boxF(eW, 0, lCeilY - 0.16, abZ + 0.38 + ((lobbyD - 0.76) * b) / 2, lInnerW - 0.08, 0.10, 0.14, shadeColor(c.wood, 0.88));
  for (const lz of [abZ + lobbyD * 0.34, abZ + lobbyD * 0.72]) for (const lx of [-doorW * 0.22, doorW * 0.22]) eL.addCylinder(lx, lCeilY - 0.10, lz, 0.07, 0.07, 0.025, 8, c.glow, { aoStrength: 0.04 });

  // Back vestibule wall + double-leaf hardwood doors + sidelights + backlit transom
  boxF(eC, 0, fl.curbH, abZ + 0.08, lInnerW, iH, 0.16, shadeColor(c.cantera, 0.96));
  const vW = Math.min(doorW - 0.68, 2.00), vH = Math.min(2.36, iH - 0.70);
  const trY = fl.curbH + vH + 0.14, trH = Math.max(0.32, iH - vH - 0.26);
  boxF(eL, 0, trY, abZ + 0.17, lInnerW - 0.32, trH, 0.04, c.glow, { aoStrength: 0.06 });
  boxF(eM, 0, trY - 0.04, abZ + 0.19, lInnerW - 0.22, 0.05, 0.06, c.herreria);
  for (let m = -1; m <= 1; m++) boxF(eM, m * ((lInnerW - 0.48) / 3), trY, abZ + 0.19, 0.03, trH, 0.055, c.herreria);
  for (const s of [-1, 1]) {
    const lfW = vW * 0.5 - 0.03, lx = s * (vW * 0.25 + 0.01);
    boxF(eW, lx, fl.curbH + 0.02, abZ + 0.175, lfW, vH, 0.065, c.wood);
    boxF(eB, lx, fl.curbH + 0.02, abZ + 0.212, lfW - 0.06, 0.18, 0.016, shadeColor(c.brass, 0.88));
    boxF(eG, lx, fl.curbH + 0.38 + vH * 0.42, abZ + 0.212, lfW - 0.20, vH * 0.40, 0.02, c.glass);
    boxF(eB, s * 0.09, fl.curbH + 0.94, abZ + 0.245, 0.028, 0.58, 0.028, c.brass);
    const slW = Math.max(0.18, (lInnerW - vW - 0.42) * 0.5);
    boxF(eG, s * (vW * 0.5 + 0.08 + slW * 0.5), fl.curbH + 0.26, abZ + 0.175, slW, vH - 0.24, 0.035, c.glass);
  }

  // Exterior molded jambs, lintel, keystone, brass address plaque, marquesina canopy, lanterns & urns
  for (const s of [-1, 1]) {
    const jx = s * (doorW * 0.5 + jambW * 0.5);
    boxF(eC, jx, fl.curbH, bFront + 0.08, jambW, doorH + 0.08, 0.32, c.cantera);
    boxF(eC, jx, fl.curbH, bFront + 0.11, jambW + 0.08, 0.40, 0.40, shadeColor(c.cantera, 0.88));
    boxF(eC, jx, fl.curbH + doorH - 0.14, bFront + 0.12, jambW + 0.10, 0.18, 0.42, shadeColor(c.cantera, 1.06));
  }
  boxF(eC, 0, fl.curbH + doorH, bFront + 0.10, lInnerW + 0.26, 0.25, 0.36, shadeColor(c.cantera, 1.04));
  boxF(eC, 0, fl.curbH + doorH - 0.01, bFront + 0.27, 0.32, 0.30, 0.12, shadeColor(c.cantera, 1.10));
  boxF(eB, 0, fl.curbH + doorH + 0.06, bFront + 0.33, 0.60, 0.18, 0.035, c.brass);
  boxF(eL, 0, fl.curbH + doorH + 0.10, bFront + 0.355, 0.44, 0.09, 0.018, c.glow, { aoStrength: 0.05 });

  const canP = clamp(banqD - 0.22, 0.84, 1.22), canW = doorW + 1.24, canY = fl.curbH + doorH + 0.18;
  boxF(eM, 0, canY, bFront + canP * 0.5, canW, 0.12, canP, c.herreria);
  for (let s = 0; s < 5; s++) boxF(eW, -canW * 0.42 + (canW * 0.84 * s) / 4, canY - 0.03, bFront + canP * 0.48, 0.16, 0.038, canP - 0.14, shadeColor(c.wood, 0.96));
  boxF(eL, 0, canY - 0.034, bFront + canP * 0.54, doorW * 0.70, 0.024, 0.08, c.glow, { aoStrength: 0.05 });
  for (const s of [-1, 1]) {
    const rx = s * canW * 0.40;
    eM.addTube([[rx, canY + 0.12, bFront + canP * 0.82], [rx, canY + 0.70, bFront + 0.04]], 0.022, 6, c.herreria);
    const lx = s * (doorW * 0.5 + jambW + 0.34);
    if (Math.abs(lx) < bHW - 0.24) {
      const ly = fl.curbH + 2.24;
      boxF(eM, lx, ly - 0.08, bFront + 0.14, 0.07, 0.24, 0.22, c.herreria);
      eL.addCylinder(lx, ly, bFront + 0.22, 0.07, 0.08, 0.18, 6, c.glow, { aoStrength: 0.05 });
      eM.addLathe(lx, ly + 0.18, bFront + 0.22, [[0.10, 0], [0.04, 0.08], [0.015, 0.12]], 6, c.herreria);
      addPlanter(eP, c.foliage, c.terracotta, lx + s * 0.06, fl.curbH, bFront + 0.44, 0.23, 0.62, 6, lod <= -1);
    }
  }
  scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });

  // 5) azotea_roof_parapet
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rA = gRoof.addPrimitive(mA, "roof_azotea"), rS = gRoof.addPrimitive(mS, "roof_par"), rC = gRoof.addPrimitive(mC, "roof_cap");
  const rM = gRoof.addPrimitive(mH, "roof_metal"), rE = gRoof.addPrimitive(mE, "roof_eq"), rB = gRoof.addPrimitive(mB, "roof_brass");
  const rW = gRoof.addPrimitive(mW, "roof_wood"), rG = gRoof.addPrimitive(mG, "roof_glass");
  const pT = 0.30, pY = fl.roofY, pH = fl.parH;
  boxF(rA, 0, pY - 0.08, bCZ, bW - pT * 1.4, 0.12, bD - pT * 1.4, c.azotea);
  boxF(rS, 0, pY, bFront - pT * 0.5, bW, pH, pT, c.stuccoLt);
  boxF(rS, 0, pY, bBack + pT * 0.5, bW, pH, pT, c.stucco);
  boxF(rS, -bHW + pT * 0.5, pY, bCZ, pT, pH, bD - pT * 2, c.stucco);
  boxF(rS, bHW - pT * 0.5, pY, bCZ, pT, pH, bD - pT * 2, c.stucco);
  boxF(rC, 0, pY + pH - 0.02, bFront - pT * 0.5, bW + 0.16, 0.11, pT + 0.14, shadeColor(c.cantera, 1.04));
  boxF(rC, 0, pY + pH - 0.02, bBack + pT * 0.5, bW + 0.16, 0.11, pT + 0.14, shadeColor(c.cantera, 0.96));
  boxF(rC, -bHW + pT * 0.5, pY + pH - 0.02, bCZ, pT + 0.14, 0.11, bD + 0.04, c.cantera);
  boxF(rC, bHW - pT * 0.5, pY + pH - 0.02, bCZ, pT + 0.14, 0.11, bD + 0.04, c.cantera);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = sx * (bHW - pT * 0.5), pz = sz > 0 ? bFront - pT * 0.5 : bBack + pT * 0.5;
    boxF(rC, px, pY + pH, pz, 0.50, 0.24, 0.50, c.cantera);
    boxF(rC, px, pY + pH + 0.24, pz, 0.34, 0.10, 0.34, shadeColor(c.cantera, 1.08));
  }
  const nV = clamp(Math.round(bW / 3.0), 3, 5);
  for (let v = 0; v < nV; v++) boxF(rC, -bHW + 1.2 + ((bW - 2.4) * v) / Math.max(1, nV - 1), pY + pH * 0.36, bFront + 0.02, 0.50, 0.20, 0.07, shadeColor(c.terracotta, 0.92));
  for (const s of [-1, 1]) boxF(rC, s * (bHW + 0.10), pY + 0.08, bBack + 0.72, 0.34, 0.13, 0.16, shadeColor(c.cantera, 0.88));

  const eS = rng() > 0.5 ? 1 : -1;
  const bhW = clamp(bW * 0.26, 2.3, 3.1), bhD = clamp(bD * 0.26, 2.4, 3.2), bhH = stories <= 2 ? 1.04 : 1.65;
  const bhX = eS * (bHW - pT - bhW * 0.5 - 0.52), bhZ = bBack + pT + bhD * 0.5 + 0.52;
  boxF(rS, bhX, pY, bhZ, bhW, bhH, bhD, shadeColor(c.stucco, 0.96));
  boxF(rC, bhX, pY + bhH, bhZ, bhW + 0.22, 0.13, bhD + 0.22, shadeColor(c.cantera, 1.04));
  boxF(rM, bhX, pY + 0.06, bhZ + bhD * 0.5 + 0.02, 0.88, Math.max(0.78, bhH - 0.20), 0.06, c.herreria);
  const skX = -eS * (bHW - pT - 1.65), skZ = bBack + pT + 1.85;
  boxF(rC, skX, pY + 0.04, skZ, 1.48, 0.26, 1.48, c.cantera);
  boxF(rG, skX, pY + 0.30, skZ, 1.24, 0.16, 1.24, c.glass);

  // Ribbed tinaco(s) (matte warm beige/charcoal, zero blue)
  const tCnt = bW >= 14.5 && lod <= 0 ? 2 : 1, tSc = stories <= 2 ? 0.78 : 1.0;
  for (let t = 0; t < tCnt; t++) {
    const tx = eS * (bHW - pT - 1.32 - t * 1.55), tz = Math.min(bFront - pT - 1.45, bhZ + bhD * 0.5 + 1.28);
    const stH = stories <= 2 ? 0.32 : 0.58, tR = 0.52 * tSc;
    boxF(rC, tx, pY + 0.04, tz, tR * 2.0, 0.09, tR * 2.0, shadeColor(c.concEdge, 0.92));
    for (const lx of [-1, 1]) for (const lz of [-1, 1]) boxF(rM, tx + lx * tR * 0.70, pY + 0.13, tz + lz * tR * 0.70, 0.08, stH, 0.08, c.herreria);
    const ty = pY + 0.13 + stH;
    rE.addLathe(tx, ty, tz, [[tR * 0.95, 0], [tR * 1.02, 0.30 * tSc], [tR * 0.97, 0.55 * tSc], [tR * 1.02, 0.80 * tSc], [tR * 0.84, 0.96 * tSc], [tR * 0.36, 1.08 * tSc], [0.015, 1.12 * tSc]], 12, t === 0 ? c.tinaco : shadeColor(c.tinaco, 0.90));
    rB.addTube([[tx - tR * 0.82, ty + 0.08, tz], [tx - tR * 1.12, ty + 0.08, tz], [tx - tR * 1.12, pY + 0.06, tz]], 0.03, 6, c.brass);
  }
  // Solar water heater (tilted rack + warm champagne tank + dark bronze-obsidian evacuated tubes)
  const solX = -eS * Math.min(bHW - pT - 1.55, 2.20), solZ = bCZ + Math.min(1.5, bD * 0.12);
  const solW = clamp(solTubes * 0.19, 1.45, 2.40), rackH = stories <= 2 ? 0.60 : 0.88;
  for (const s of [-1, 1]) {
    const lx = solX + s * solW * 0.44;
    boxF(rM, lx, pY + 0.04, solZ - 0.52, 0.055, rackH, 0.055, c.herreria);
    boxF(rM, lx, pY + 0.04, solZ + 0.52, 0.055, 0.24, 0.055, c.herreria);
    rM.addTube([[lx, pY + rackH, solZ - 0.52], [lx, pY + 0.24, solZ + 0.52]], 0.026, 6, c.herreria);
  }
  rE.addTube([[solX - solW * 0.52, pY + rackH + 0.15, solZ - 0.52], [solX + solW * 0.52, pY + rackH + 0.15, solZ - 0.52]], 0.21, 10, c.solarTank);
  for (const s of [-1, 1]) rB.addSphere(solX + s * solW * 0.52, pY + rackH + 0.15, solZ - 0.52, 0.08, 0.20, 0.20, 5, 8, c.brass);
  for (let i = 0; i < solTubes; i++) {
    const tx = solX - solW * 0.44 + (solW * 0.88 * i) / Math.max(1, solTubes - 1);
    rM.addTube([[tx, pY + rackH + 0.04, solZ - 0.42], [tx, pY + 0.24, solZ + 0.54]], 0.035, 6, c.solarTube);
  }
  boxF(rB, solX, pY + 0.20, solZ + 0.54, solW * 0.96, 0.08, 0.12, c.brass);

  // HVAC outdoor unit + shade pergola
  const hx = -eS * (bHW - pT - 0.95), hz = bFront - pT - 1.05;
  boxF(rE, hx, pY + 0.06, hz, 0.80, 0.62, 0.44, shadeColor(c.concrete, 1.06));
  rM.addCylinder(hx - 0.15, pY + 0.36, hz + 0.22, 0.19, 0.19, 0.03, 10, c.herreria);
  if (style === "zapopan_arbolada" || style === "contemporary" || (bW >= 15.0 && lod <= 0)) {
    const pgW = Math.min(bW * 0.32, 4.0), pgD = Math.min(bD * 0.22, 2.5);
    const pgX = -eS * (bHW - pT - pgW * 0.5 - 0.9), pgZ = bFront - pT - pgD * 0.5 - 0.72, pgH = stories <= 2 ? 0.94 : 1.58;
    if (Math.abs(pgX - solX) > 2.0 || Math.abs(pgZ - solZ) > 1.8) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxF(rW, pgX + sx * pgW * 0.46, pY + 0.04, pgZ + sz * pgD * 0.44, 0.11, pgH, 0.11, c.wood);
      for (let r = 0; r < 5; r++) boxF(rW, pgX - pgW * 0.42 + (pgW * 0.84 * r) / 4, pY + 0.04 + pgH, pgZ, 0.065, 0.09, pgD + 0.20, shadeColor(c.wood, 0.96));
    }
  }
  scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });
  return { scene, doorW, doorH, frontZ: Number(bFront.toFixed(3)) };
}

export function build() {
  // Choose deterministic LOD so every block lands cleanly inside [7200, 10800] tris
  const lodOrder = [0, 1, -1, 2, -2, 3];
  let best = null;
  for (const lod of lodOrder) {
    const cand = buildScene(lod);
    const built = cand.scene.buildGlb();
    const tris = built.stats.triangles;
    if (!best || Math.abs(tris - 9000) < Math.abs(best.built.stats.triangles - 9000)) {
      best = { cand, built, lod };
    }
    if (tris >= 7600 && tris <= 10400) {
      best = { cand, built, lod };
      break;
    }
  }
  const glbPath = path.join(__dirname, SHARD.glbFile);
  fs.writeFileSync(glbPath, best.built.glb);
  const st = best.built.stats;
  const manifest = {
    id: SHARD.id,
    wave: SHARD.wave,
    title: SHARD.title,
    category: SHARD.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    authorAlias: "agyr",
    glbFile: SHARD.glbFile,
    builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: SHARD.uiAccentHex,
    parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(best.cand.doorW.toFixed(2)), heightM: Number(best.cand.doorH.toFixed(2)), position: [0, 0.18, best.cand.frontZ] }],
    stats: { bytes: st.bytes, vertices: st.vertices, triangles: st.triangles, nodes: st.nodes },
    triangles: st.triangles,
    vertices: st.vertices,
    kb: st.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { stats: st, glbPath, manifestPath, manifest, lod: best.lod };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log("[BUILT] " + SHARD.id + " | " + res.stats.triangles + " tris | " + res.stats.vertices + " verts | " + res.stats.kb + " KB | lod=" + res.lod + " | minY=" + res.stats.bboxMin[1] + " | maxY=" + res.stats.bboxMax[1]);
}
