#!/usr/bin/env node
// Procedural glTF 2.0 Builder — B8219 (Bloque Real Vallarta Calle Sebastian Bach #1719) | MIT License | Author: agyr
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B8219","wave":27,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1719","lat":20.672562,"lon":-103.428156,"catedralOffsetM":[-8385.4,0,460.4],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":19.7,"heightY":17.1,"depthZ":15.8},"uiAccentHex":"#C87A3B","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 5-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 314.1m from spawn). Footprint 19.7x15.8m, height 17.1m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"glbFile":"B8219_real_vallarta_calle_sebastian_bach_1719.glb"};

function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h || 1;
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
function safeHex(hex, fb = "#C87A3B") {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) { r = Math.min(255, Math.max(r, 155)); g = Math.min(g, 130); b = Math.min(b, 85); }
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}
const wl = (hex, m = 1, a = 1) => shadeColor(hexToLinear(safeHex(hex), a), m);
function detectStyle(brief) {
  const b = String(brief || "").toLowerCase();
  if (b.includes("corredor comercial") || b.includes("vallarta moderno")) return "comercial";
  if (b.includes("galerias contemporaneo")) return "contemporaneo";
  if (b.includes("arbolada zapopan")) return "arbolada";
  return "modernista";
}
function detectFloors(brief, H) {
  const m = String(brief || "").match(/(\d+)-story/i);
  return m ? clamp(parseInt(m[1], 10), 2, 6) : clamp(Math.round((H - 0.8) / 3.25), 2, 6);
}

export function build() {
  const W = SHARD.dimensionsM.widthX, H = SHARD.dimensionsM.heightY, D = SHARD.dimensionsM.depthZ;
  const rng = makeRng(hashStr(SHARD.id + "|" + SHARD.title + "|" + SHARD.paletteHexes.join(",")));
  const style = detectStyle(SHARD.architecturalBrief);
  const floors = detectFloors(SHARD.architecturalBrief, H);
  const upperFloors = Math.max(1, floors - 1);
  const frontBays = W >= 16.5 ? 4 : W >= 12.0 ? 3 : 2;
  const upperWinCount = upperFloors * frontBays;
  const isCompact = floors <= 2;
  const isDense = upperWinCount >= 10;
  const isUltraDense = upperWinCount >= 16;
  const isLowWin = !isCompact && upperWinCount <= 5;

  // Palette (sanitized warm Guadalajara Zero-Blue OLED)
  const pal = SHARD.paletteHexes || ["#EDE4D7", "#D49B63", "#524940", "#C46E42", "#F4ECE0"];
  const ts = 0.94 + rng() * 0.12;
  const stucco = wl(pal[0], ts), stuccoAlt = wl(pal[0], ts * 0.89);
  const cantera = wl(pal[1], 0.94 + rng() * 0.11), iron = wl(pal[2], 0.92 + rng() * 0.14);
  const accentWall = wl(pal[3], 0.95 + rng() * 0.10), trim = wl(pal[4], 0.96 + rng() * 0.06);
  const accentUi = wl(SHARD.uiAccentHex, 0.95);
  const conc = wl("#9E9282", 0.96 + rng() * 0.07), concDark = wl("#6E6356", 0.96 + rng() * 0.07);
  const curbLip = wl("#ABA08E"), tactile = wl("#D4963A", 0.96);
  const plinth = wl(style === "arbolada" ? "#685543" : "#5A4E43", 0.94 + rng() * 0.08);
  const wood = wl(style === "arbolada" ? "#7D4E2E" : "#8A5632", 0.94 + rng() * 0.10);
  const glassDark = wl("#2E2620"), glassWarm = wl("#6B4726"), litPane = wl("#E4A14C");
  const lobbyGlow = wl("#F4BC68"), marbleA = wl("#E7DAC8"), marbleB = wl("#8F5B3C", 0.95);
  const terra = wl(rng() > 0.45 ? "#9B4E34" : "#8A412D", 0.95 + rng() * 0.08);
  const roofMem = wl(rng() > 0.65 ? "#C9BBA6" : rng() > 0.35 ? "#914A35" : "#A25838", 0.96);
  const olive = wl(rng() > 0.5 ? "#3E5D34" : "#4A6938", 0.95 + rng() * 0.09);
  const blossom = wl(rng() > 0.5 ? "#B84C3B" : "#D4783A"), soil = wl("#3D2E22");
  const tankCol = wl(rng() > 0.62 ? "#B9A07D" : rng() > 0.32 ? "#2F2823" : "#5E3F2E");
  const steel = wl("#8E8375"), brass = wl("#C79144"), tube = wl("#2B221C");

  // Footprint & vertical datum (exact minY=0.0000m, tight XZ center around (0,0))
  const banqH = 0.18;
  const curbDepth = clamp(D * 0.12, 1.18, 1.72);
  const zCurbEdge = D * 0.5;
  const zFront = zCurbEdge - curbDepth;
  const zBack = -D * 0.5 + 0.16;
  const bDepth = zFront - zBack, bCenterZ = (zFront + zBack) * 0.5, halfW = W * 0.5;

  const gfH = floors === 2 ? 3.58 : floors === 3 ? 3.68 : floors === 4 ? 3.78 : floors === 5 ? 3.92 : 4.04;
  const parapetH = floors <= 2 ? 0.68 : floors <= 4 ? 0.80 : 0.88;
  const deckTarget = H - parapetH - 0.15;
  const floorH = (deckTarget - banqH - gfH) / upperFloors;
  const gfTopY = banqH + gfH, roofDeckY = gfTopY + upperFloors * floorH;

  // Walkable open entrance_main (>=2.4m wide, >=3.2m tall)
  const doorW = Number(clamp(W * (style === "comercial" ? 0.30 : 0.27), 2.56, 3.60).toFixed(2));
  const doorH = Number(clamp(gfH - 0.32, 3.24, 3.60).toFixed(2));
  const lobbyDepth = clamp(bDepth * 0.19, 1.95, 3.05);
  const doorTopY = banqH + doorH, innerHalfW = doorW * 0.5;
  const wallGapHalfW = innerHalfW + 0.11; // keeps wainscot/baseboard completely outside clear doorW opening
  const sideWingW = halfW - wallGapHalfW;

  const balMode = Math.floor(rng() * 4);
  const canMode = Math.floor(rng() * 3);
  const mulMode = Math.floor(rng() * 3);
  const tinSide = rng() > 0.5 ? -1 : 1;
  const hasSetback = floors >= 4 && bDepth >= 14.0;
  const cylSegs = isCompact ? 10 : isDense ? 7 : 8;
  const sLat = isCompact ? 5 : 4, sLon = isCompact ? 7 : 5;

  const scene = new GltfSceneBuilder(SHARD.id);
  const mStucco = scene.addMaterial("Stucco_Warm", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mConc = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const mIron = scene.addMaterial("Herreria_Bronze", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mWood = scene.addMaterial("Timber_Warm", { roughnessFactor: 0.74, metallicFactor: 0.04 });
  const mGlass = scene.addMaterial("Glass_Warm_Smoked", { roughnessFactor: 0.16, metallicFactor: 0.32 });
  const mGlow = scene.addMaterial("Emissive_Amber", { roughnessFactor: 0.28, metallicFactor: 0.0, emissiveFactor: [0.68, 0.39, 0.12] });
  const mWinGlow = scene.addMaterial("Emissive_Window_Warm", { roughnessFactor: 0.26, metallicFactor: 0.04, emissiveFactor: [0.34, 0.19, 0.06] });
  const mTerra = scene.addMaterial("Terracotta_Azotea", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mFol = scene.addMaterial("Foliage_Olive", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mMetal = scene.addMaterial("Roof_Metal_Tank", { roughnessFactor: 0.38, metallicFactor: 0.56 });

  const mkGrp = (name) => {
    const grp = scene.createMeshGroup(name);
    scene.addNode({ name, mesh: grp.index, isRoot: true });
    return {
      stucco: grp.addPrimitive(mStucco, name + "_st"), cantera: grp.addPrimitive(mCantera, name + "_ca"),
      concrete: grp.addPrimitive(mConc, name + "_co"), iron: grp.addPrimitive(mIron, name + "_ir"),
      wood: grp.addPrimitive(mWood, name + "_wd"), glass: grp.addPrimitive(mGlass, name + "_gl"),
      glow: grp.addPrimitive(mGlow, name + "_gw"), winGlow: grp.addPrimitive(mWinGlow, name + "_wg"),
      terra: grp.addPrimitive(mTerra, name + "_tr"), foliage: grp.addPrimitive(mFol, name + "_fl"),
      metal: grp.addPrimitive(mMetal, name + "_mt"),
    };
  };
  const gBanq = mkGrp("banqueta_018m_curb");
  const gMass = mkGrp("primary_building_mass");
  const gWin = mkGrp("street_facade_windows");
  const gEnt = mkGrp("entrance_main");
  const gRoof = mkGrp("azotea_roof_parapet");

  const addShrub = (m, cx, y0, cz, sc, blooms = true, rich = false) => {
    const r = 0.23 * sc, h = 0.35 * sc;
    m.foliage.addSphere(cx, y0 + h * 0.58, cz, r * 1.12, h * 0.65, r * 1.02, sLat, sLon, olive);
    const lobes = rich ? 4 : isDense ? 2 : 3;
    for (let i = 0; i < lobes; i++) {
      const a = (Math.PI * 2 * i) / lobes + 0.45, lr = r * 0.68;
      m.foliage.addSphere(cx + Math.cos(a) * r * 0.58, y0 + h * (0.48 + (i % 2) * 0.20), cz + Math.sin(a) * r * 0.54, lr, lr * 0.78, lr * 0.90, 4, 5, shadeColor(olive, 0.89 + (i % 3) * 0.10));
    }
    if (blooms) m.foliage.addSphere(cx + r * 0.32, y0 + h * 0.82, cz + r * 0.26, 0.08 * sc, 0.07 * sc, 0.08 * sc, 4, 5, blossom);
  };

  // --- 1. BANQUETA 0.18m CURB (minY = 0.0000m) ---
  {
    const subD = curbDepth + 0.08, subCz = zCurbEdge - subD * 0.5;
    gBanq.concrete.addBox(0, 0.078, subCz, W, 0.156, subD - 0.04, concDark, { uvScale: 0.4 });
    const curbSegs = isCompact ? clamp(Math.round(W / 1.45), 8, 12) : clamp(Math.round(W / 1.55), 6, 11);
    const segW = W / curbSegs, lipD = 0.19, lipCz = zCurbEdge - lipD * 0.5;
    for (let i = 0; i < curbSegs; i++) {
      const cx = -halfW + (i + 0.5) * segW, tone = shadeColor(curbLip, 0.94 + ((i * 37) % 11) * 0.012);
      if (Math.abs(cx) < 0.95) {
        gBanq.concrete.addBox(cx, 0.045, lipCz, segW - 0.02, 0.09, lipD, tone);
        gBanq.concrete.addFlatQuad([cx - (segW - 0.02) * 0.5, 0.09, zCurbEdge], [cx + (segW - 0.02) * 0.5, 0.09, zCurbEdge], [cx + (segW - 0.02) * 0.5, banqH, zCurbEdge - lipD], [cx - (segW - 0.02) * 0.5, banqH, zCurbEdge - lipD], shadeColor(tone, 1.02));
      } else {
        gBanq.concrete.addBox(cx, 0.076, lipCz, segW - 0.02, 0.152, lipD, tone);
        gBanq.concrete.addBox(cx, 0.166, lipCz - 0.02, segW - 0.02, 0.028, lipD - 0.04, shadeColor(tone, 1.05));
      }
    }
    const pCols = isCompact ? clamp(Math.round(W / 1.35), 7, 11) : isDense ? 6 : 8;
    const pRows = 2, pStartZ = zFront - 0.04, pSpanZ = zCurbEdge - lipD - pStartZ;
    const pW = W / pCols, pD = pSpanZ / pRows;
    for (let r = 0; r < pRows; r++) {
      for (let c = 0; c < pCols; c++) {
        gBanq.concrete.addBox(-halfW + (c + 0.5) * pW, 0.168, pStartZ + (r + 0.5) * pD, pW - 0.03, 0.024, pD - 0.03, shadeColor(conc, 0.92 + ((r * 7 + c * 13) % 9) * 0.02), { uvScale: 0.65 });
      }
    }
    const tacCount = isCompact ? clamp(Math.round(W / 1.35), 8, 12) : 6;
    const tacStep = (W - 0.6) / tacCount, tacZ = zCurbEdge - lipD - 0.18;
    for (let i = 0; i < tacCount; i++) gBanq.terra.addBox(-(W - 0.6) * 0.5 + (i + 0.5) * tacStep, 0.184, tacZ, tacStep * 0.88, 0.012, 0.16, tactile);

    for (const side of [-1, 1]) {
      const gx = side * Math.min(halfW - 1.1, innerHalfW + 1.05), gz = zCurbEdge - 0.09;
      gBanq.iron.addBox(gx, 0.010, gz, 0.72, 0.020, 0.16, shadeColor(iron, 0.82));
      const bars = isCompact ? 5 : 3;
      for (let b = 0; b < bars; b++) gBanq.metal.addBox(gx - 0.28 + (b / Math.max(1, bars - 1)) * 0.56, 0.024, gz, 0.032, 0.014, 0.13, steel);
    }
    const bolPerSide = 1;
    for (const side of [-1, 1]) {
      for (let i = 0; i < bolPerSide; i++) {
        const bx = side * (innerHalfW + 0.62 + i * 2.1);
        if (Math.abs(bx) > halfW - 0.55) continue;
        const bz = zCurbEdge - 0.36;
        gBanq.iron.addLathe(bx, banqH, bz, [[0.13, 0], [0.12, 0.09], [0.08, 0.14], [0.072, 0.62], [0.094, 0.70], [0.075, 0.81], [0, 0.89]], isCompact ? 8 : 7, iron);
        gBanq.glow.addRing(bx, banqH + 0.64, bz, 0.068, 0.082, 0.045, isCompact ? 8 : 7, brass);
      }
    }
    const pOff = Math.max(innerHalfW + 1.48, halfW - 0.92), pZ = zFront + clamp(curbDepth * 0.48, 0.52, 0.82);
    for (const side of [-1, 1]) {
      const px = side * pOff;
      if (pOff > halfW - 0.42 || pOff < innerHalfW + 0.68) continue;
      if (isCompact && W >= 10.5 && side === -1) {
        gBanq.cantera.addBox(px, banqH + 0.21, pZ, 0.96, 0.42, 0.78, cantera);
        gBanq.terra.addBox(px, banqH + 0.43, pZ, 1.04, 0.06, 0.86, terra);
        gBanq.concrete.addBox(px, banqH + 0.41, pZ, 0.80, 0.04, 0.62, soil);
        gBanq.wood.addCylinder(px, banqH + 0.42, pZ, 0.085, 0.055, 1.65, 7, wood);
        gBanq.foliage.addSphere(px, banqH + 2.34, pZ, 0.68, 0.52, 0.60, sLat, sLon, olive);
        gBanq.foliage.addSphere(px + 0.34, banqH + 2.15, pZ + 0.14, 0.44, 0.36, 0.42, 4, 5, shadeColor(olive, 1.08));
        gBanq.foliage.addSphere(px - 0.32, banqH + 2.22, pZ - 0.16, 0.42, 0.34, 0.40, 4, 5, shadeColor(olive, 0.90));
      } else {
        gBanq.cantera.addBox(px, banqH + 0.20, pZ, 0.88, 0.40, 0.64, cantera);
        gBanq.terra.addBox(px, banqH + 0.42, pZ, 0.96, 0.06, 0.72, terra);
        gBanq.concrete.addBox(px, banqH + 0.40, pZ, 0.74, 0.04, 0.50, soil);
        addShrub(gBanq, px - 0.15, banqH + 0.42, pZ, 1.02, true, false);
        addShrub(gBanq, px + 0.18, banqH + 0.42, pZ, 0.84, isCompact && W < 12.0, false);
      }
    }
    if (isCompact) {
      for (const side of [-1, 1]) {
        const bx = side * (innerHalfW + 1.85), bz = zFront + 0.36;
        if (Math.abs(bx) + 0.72 < pOff - 0.55) {
          gBanq.cantera.addBox(bx - 0.44, banqH + 0.21, bz, 0.14, 0.42, 0.36, plinth);
          gBanq.cantera.addBox(bx + 0.44, banqH + 0.21, bz, 0.14, 0.42, 0.36, plinth);
          for (let s = 0; s < 3; s++) gBanq.wood.addBox(bx, banqH + 0.44, bz - 0.11 + s * 0.11, 1.18, 0.045, 0.09, wood);
        }
      }
    }
    if ((isCompact && W < 11.0) || isLowWin) {
      for (const side of [-1, 1]) {
        const ux = side * (innerHalfW + 0.68), uz = zFront + 0.32;
        gBanq.terra.addLathe(ux, banqH, uz, [[0.14, 0], [0.16, 0.08], [0.11, 0.20], [0.22, 0.46], [0.19, 0.58], [0.22, 0.64], [0, 0.64]], 9, terra);
        addShrub(gBanq, ux, banqH + 0.64, uz, 0.68, true, true);
      }
    }
  }

  // --- 2. PRIMARY BUILDING MASS (open portal pocket behind entrance_main) ---
  {
    const backD = bDepth - lobbyDepth, backCz = zBack + backD * 0.5;
    gMass.stucco.addBox(0, gfTopY * 0.5, backCz, W, gfTopY, backD, stucco, { uvScale: 0.28 });
    const wingCz = zFront - lobbyDepth * 0.5, wingX = wallGapHalfW + sideWingW * 0.5;
    gMass.stucco.addBox(-wingX, gfTopY * 0.5, wingCz, sideWingW, gfTopY, lobbyDepth, stucco, { uvScale: 0.28 });
    gMass.stucco.addBox(wingX, gfTopY * 0.5, wingCz, sideWingW, gfTopY, lobbyDepth, stucco, { uvScale: 0.28 });
    const headerH = gfTopY - doorTopY;
    if (headerH > 0.02) gMass.stucco.addBox(0, doorTopY + headerH * 0.5, wingCz, wallGapHalfW * 2, headerH, lobbyDepth, stucco, { uvScale: 0.35 });

    const upH = roofDeckY - gfTopY;
    if (hasSetback) {
      const lH = upH * 0.72, tH = upH - lH, sbW = W - 0.55, sbD = bDepth - 0.75;
      gMass.stucco.addBox(0, gfTopY + lH * 0.5, bCenterZ, W, lH, bDepth, stucco, { uvScale: 0.25 });
      gMass.stucco.addBox(0, gfTopY + lH + tH * 0.5, zFront - sbD * 0.5 - 0.15, sbW, tH, sbD, stuccoAlt, { uvScale: 0.25 });
    } else {
      gMass.stucco.addBox(0, gfTopY + upH * 0.5, bCenterZ, W, upH, bDepth, stucco, { uvScale: 0.25 });
    }

    const zocloH = clamp(gfH * 0.26, 0.78, 1.05);
    gMass.cantera.addBox(-wingX, zocloH * 0.5 + banqH * 0.5, zFront + 0.03, sideWingW + 0.04, zocloH - banqH * 0.5, 0.09, plinth);
    gMass.cantera.addBox(wingX, zocloH * 0.5 + banqH * 0.5, zFront + 0.03, sideWingW + 0.04, zocloH - banqH * 0.5, 0.09, plinth);
    gMass.cantera.addBox(0, zocloH * 0.5, zBack - 0.03, W + 0.10, zocloH, 0.09, plinth);
    gMass.cantera.addBox(-halfW - 0.03, zocloH * 0.5, bCenterZ, 0.09, zocloH, bDepth + 0.06, plinth);
    gMass.cantera.addBox(halfW + 0.03, zocloH * 0.5, bCenterZ, 0.09, zocloH, bDepth + 0.06, plinth);
    gMass.cantera.addBox(-wingX, zocloH + 0.04, zFront + 0.055, sideWingW + 0.06, 0.075, 0.13, cantera);
    gMass.cantera.addBox(wingX, zocloH + 0.04, zFront + 0.055, sideWingW + 0.06, 0.075, 0.13, cantera);

    gMass.cantera.addCorniceProfile(0, gfTopY - 0.22, bCenterZ, W, 0.20, null, cantera, { wrapRect: [W + 0.04, bDepth + 0.04], height: 0.26 });
    const bandProf = [[0, 0], [0.10, 0], [0.13, 0.08], [0.10, 0.15], [0, 0.15]];
    for (let f = 1; f < upperFloors; f++) {
      if (isDense && f % 2 === 0) continue;
      gMass.cantera.addCorniceProfile(0, gfTopY + f * floorH - 0.07, bCenterZ, W, 0.13, bandProf, f % 2 === 1 ? trim : cantera, { wrapRect: [W + 0.02, bDepth + 0.02], height: 0.15 });
    }
    gMass.cantera.addCorniceProfile(0, roofDeckY - 0.20, bCenterZ, W, 0.24, null, trim, { wrapRect: [W + 0.04, bDepth + 0.04], height: 0.28 });

    if (style === "modernista" || style === "arbolada") {
      const qStep = isCompact ? 0.62 : isDense ? 1.55 : 1.05;
      const qRows = Math.max(4, Math.floor((roofDeckY - zocloH - 0.4) / qStep));
      for (let i = 0; i < qRows; i++) {
        const qy = zocloH + 0.30 + i * qStep;
        if (qy > roofDeckY - 0.45) break;
        const qw = i % 2 === 0 ? 0.42 : 0.28, qh = qStep * 0.64, qT = i % 2 === 0 ? cantera : shadeColor(cantera, 0.91);
        for (const sx of [-1, 1]) {
          gMass.cantera.addBox(sx * (halfW - qw * 0.32), qy, zFront + 0.045, qw, qh, 0.11, qT);
          gMass.cantera.addBox(sx * (halfW - qw * 0.32), qy, zBack - 0.045, qw, qh, 0.11, qT);
          if (!isDense) {
            gMass.cantera.addBox(sx * (halfW + 0.045), qy, zFront - 0.28, 0.11, qh, qw, qT);
            gMass.cantera.addBox(sx * (halfW + 0.045), qy, zBack + 0.28, 0.11, qh, qw, qT);
          }
        }
      }
    } else {
      const finCount = W >= 15 ? 4 : 2;
      for (let i = 0; i < finCount; i++) {
        const fx = -halfW + 0.18 + (i / (finCount - 1)) * (W - 0.36);
        if (Math.abs(fx) < wallGapHalfW + 0.20) continue;
        gMass.terra.addBox(fx, gfTopY + upH * 0.5, zFront + 0.10, 0.22, upH, 0.22, accentWall);
      }
      for (const sx of [-1, 1]) {
        gMass.cantera.addBox(sx * (halfW - 0.10), banqH + (roofDeckY - banqH) * 0.5, zFront + 0.07, 0.26, roofDeckY - banqH, 0.16, cantera);
        gMass.cantera.addBox(sx * (halfW - 0.10), banqH + (roofDeckY - banqH) * 0.5, zBack - 0.07, 0.26, roofDeckY - banqH, 0.16, cantera);
      }
    }
    if (style === "comercial" || style === "contemporaneo") {
      gMass.terra.addBox(0, gfTopY + 0.12, zFront + 0.055, W - 0.3, 0.34, 0.10, style === "comercial" ? accentUi : accentWall);
    }
    const sidePil = isCompact ? 3 : 2;
    for (const sx of [-1, 1]) {
      for (let i = 0; i <= sidePil; i++) {
        gMass.stucco.addBox(sx * (halfW + 0.045), zocloH + (roofDeckY - zocloH) * 0.5, zBack + 0.4 + (i / sidePil) * (bDepth - 0.8), 0.09, roofDeckY - zocloH, 0.28, shadeColor(stuccoAlt, 0.96));
      }
    }
    const rearPil = W >= 14 ? 3 : 2;
    for (let i = 1; i < rearPil; i++) {
      gMass.stucco.addBox(-halfW + (i / rearPil) * W, zocloH + (roofDeckY - zocloH) * 0.5, zBack - 0.045, 0.28, roofDeckY - zocloH, 0.09, shadeColor(stuccoAlt, 0.96));
    }
    for (const sx of [-1, 1]) {
      const dx = sx * (halfW - 0.26), dz = zBack - 0.11;
      gMass.metal.addCylinder(dx, banqH + 0.02, dz, 0.048, 0.048, roofDeckY - banqH, 6, iron);
      const cc = clamp(floors, 3, 5);
      for (let c = 0; c < cc; c++) gMass.iron.addBox(dx, banqH + 0.6 + (c / (cc - 1)) * (roofDeckY - banqH - 1.1), zBack - 0.06, 0.14, 0.055, 0.12, iron);
      gMass.metal.addBox(dx, banqH + 0.08, dz - 0.06, 0.10, 0.10, 0.16, iron);
    }
    if (style === "arbolada" || style === "contemporaneo" || isCompact) {
      const lc = isCompact ? 10 : 5;
      for (let i = 0; i < lc; i++) {
        const ly = gfTopY + 0.45 + (i / lc) * (upH - 0.8);
        gMass.wood.addBox(halfW + 0.08, ly, zFront - 1.65, 0.08, 0.06, 1.35, wood);
        gMass.wood.addBox(-halfW - 0.08, ly, zFront - 1.65, 0.08, 0.06, 1.35, wood);
      }
    }
  }

  // --- 3. STREET FACADE WINDOWS & BALCONIES (adaptive detail keeps [7200..10800] tris) ---
  {
    const addWin = (cx, y0, cz, ww, wh, yaw, opts = {}) => {
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];
      const box = (mb, lx, ly, lz, sx, sh, sz, col) => { const p = xf(lx, ly, lz); mb.addBox(p[0], p[1], p[2], sx, sh, sz, col, { yaw }); };
      const faceQuad = (mb, lx, ly, lz, qw, qh, col) => {
        const hw = qw * 0.5, hh = qh * 0.5;
        mb.addFlatQuad(xf(lx - hw, ly - hh, lz), xf(lx + hw, ly - hh, lz), xf(lx + hw, ly + hh, lz), xf(lx - hw, ly + hh, lz), col);
      };
      const isLit = Boolean(opts.lit), lean = Boolean(opts.lean), fT = lean ? 0.075 : 0.085, fD = lean ? 0.14 : 0.18;

      if (lean) {
        // Crisp recessed dark frame backing + outward glass face + sill + lintel + center mullion
        box(gWin.iron, 0, wh * 0.5, 0.045, ww, wh, 0.09, iron);
        faceQuad(isLit ? gWin.winGlow : gWin.glass, 0, wh * 0.5, 0.095, ww - fT * 2, wh - fT * 2, isLit ? litPane : glassDark);
        box(gWin.cantera, 0, -0.055, 0.10, ww + 0.22, 0.11, 0.22, cantera);
        box(gWin.cantera, 0, wh + 0.065, 0.09, ww + 0.20, 0.13, 0.19, trim);
        box(gWin.iron, 0, wh * 0.5, 0.108, 0.04, wh - fT * 2, 0.032, iron);
        if (opts.crossMul) box(gWin.iron, 0, wh * 0.62, 0.108, ww - fT * 2, 0.038, 0.032, iron);
      } else {
        faceQuad(isLit ? gWin.winGlow : gWin.glass, 0, wh * 0.5, 0.025, ww - fT * 1.4, wh - fT * 1.4, isLit ? litPane : glassDark);
        if (!isLit) faceQuad(gWin.stucco, -ww * 0.34, wh * 0.5, 0.032, ww * 0.18, wh * 0.86, shadeColor(stuccoAlt, 0.82));
        box(gWin.iron, -ww * 0.5 + fT * 0.5, wh * 0.5, fD * 0.5, fT, wh, fD, iron);
        box(gWin.iron, ww * 0.5 - fT * 0.5, wh * 0.5, fD * 0.5, fT, wh, fD, iron);
        box(gWin.iron, 0, wh - fT * 0.5, fD * 0.5, ww, fT, fD, iron);
        box(gWin.iron, 0, fT * 0.5, fD * 0.5, ww, fT, fD, iron);
        box(gWin.cantera, 0, -0.055, fD * 0.65, ww + 0.24, 0.11, fD + 0.12, cantera);
        box(gWin.cantera, 0, wh + 0.075, fD * 0.55, ww + 0.22, 0.15, fD + 0.10, trim);
        if (mulMode === 0) {
          box(gWin.iron, 0, wh * 0.5, 0.068, 0.045, wh - fT * 1.4, 0.055, iron);
          box(gWin.iron, 0, wh * 0.60, 0.068, ww - fT * 1.4, 0.042, 0.055, iron);
        } else if (mulMode === 1 && ww >= 1.3) {
          box(gWin.iron, -ww * 0.17, wh * 0.5, 0.068, 0.04, wh - fT * 1.4, 0.055, iron);
          box(gWin.iron, ww * 0.17, wh * 0.5, 0.068, 0.04, wh - fT * 1.4, 0.055, iron);
        } else {
          box(gWin.iron, 0, wh * 0.72, 0.068, ww - fT * 1.4, 0.045, 0.055, iron);
          box(gWin.iron, 0, wh * 0.36, 0.068, 0.042, wh * 0.72, 0.055, iron);
        }
      }

      if (opts.grille) {
        const gb = isCompact ? 6 : 3;
        for (let b = 0; b < gb; b++) box(gWin.iron, -ww * 0.38 + (b / Math.max(1, gb - 1)) * (ww * 0.76), wh * 0.5, fD + 0.02, 0.026, wh - 0.10, 0.026, iron);
        box(gWin.iron, 0, wh * 0.30, fD + 0.02, ww - 0.08, 0.028, 0.032, iron);
      }

      if (opts.balcony) {
        const balD = opts.juliet ? 0.28 : clamp(curbDepth * 0.55, 0.60, 0.86);
        const balW = ww + 0.42, rH = 0.96;
        box(gWin.cantera, 0, -0.09, balD * 0.5 + 0.02, balW, 0.16, balD, cantera);
        if (!isUltraDense) {
          box(gWin.cantera, 0, -0.18, balD * 0.42, balW - 0.14, 0.055, balD * 0.82, shadeColor(cantera, 0.86));
          for (const s of [-1, 1]) box(gWin.cantera, s * (balW * 0.36), -0.28, balD * 0.30, 0.15, 0.22, balD * 0.55, shadeColor(cantera, 0.90));
        }
        box(gWin.iron, 0, rH, balD - 0.03, balW - 0.06, 0.055, 0.065, iron);
        for (const s of [-1, 1]) box(gWin.iron, s * (balW * 0.5 - 0.04), rH * 0.5, balD * 0.5, 0.05, rH, balD - 0.06, iron);
        if (isDense && !opts.juliet) {
          // Clean contemporary glazed/masonry low parapet + top iron rail + slim balusters
          box(gWin.stucco, 0, 0.30, balD - 0.04, balW - 0.12, 0.44, 0.08, shadeColor(stuccoAlt, 0.94));
          const nb = isUltraDense ? 2 : 3;
          for (let b = 0; b < nb; b++) {
            const bx = -(balW * 0.32) + (b / Math.max(1, nb - 1)) * (balW * 0.64);
            box(gWin.iron, bx, 0.72, balD - 0.04, 0.03, 0.48, 0.03, iron);
          }
        } else {
          box(gWin.iron, 0, 0.11, balD - 0.03, balW - 0.06, 0.04, 0.045, iron);
          const nb = isCompact ? clamp(Math.round(balW / 0.24), 7, 11) : clamp(Math.round(balW / 0.36), 4, 6);
          for (let b = 0; b < nb; b++) box(gWin.iron, -(balW * 0.5 - 0.14) + (b / Math.max(1, nb - 1)) * (balW - 0.28), rH * 0.5 + 0.04, balD - 0.03, 0.028, rH - 0.10, 0.028, iron);
          if (isCompact) box(gWin.iron, 0, rH * 0.76, balD - 0.03, balW - 0.08, 0.032, 0.038, iron);
        }
        if (opts.flowerBox && !opts.juliet) {
          box(gWin.terra, 0, 0.20, balD - 0.14, Math.min(balW * 0.54, 0.94), 0.20, 0.22, terra);
          const sp = xf(0, 0.34, balD - 0.14);
          gWin.foliage.addSphere(sp[0], sp[1], sp[2], 0.25, 0.15, 0.15, 4, 5, olive);
          if (isCompact) { const bp = xf(0.14, 0.40, balD - 0.12); gWin.foliage.addSphere(bp[0], bp[1], bp[2], 0.08, 0.07, 0.08, 4, 5, blossom); }
        }
      }

      if (opts.awning) {
        const awD = 0.72, awCol = style === "comercial" ? accentUi : terra;
        gWin.terra.addFlatQuad(xf(-ww * 0.52, wh + 0.16, 0.04), xf(-ww * 0.52, wh - 0.22, awD), xf(ww * 0.52, wh - 0.22, awD), xf(ww * 0.52, wh + 0.16, 0.04), awCol);
        gWin.terra.addFlatQuad(xf(-ww * 0.52, wh + 0.16, 0.04), xf(ww * 0.52, wh + 0.16, 0.04), xf(ww * 0.52, wh - 0.22, awD), xf(-ww * 0.52, wh - 0.22, awD), shadeColor(awCol, 0.72));
        box(gWin.terra, 0, wh - 0.29, awD, ww * 1.04, 0.15, 0.04, shadeColor(awCol, 0.85));
        for (const s of [-1, 1]) box(gWin.iron, s * (ww * 0.48), wh - 0.22, awD * 0.5, 0.035, 0.035, awD, iron);
      }
    };

    if (sideWingW >= 2.20) {
      const gwW = clamp(sideWingW - 1.20, 1.25, 2.55);
      const gwH = style === "comercial" ? clamp(gfH - 1.05, 2.0, 2.55) : clamp(gfH - 1.55, 1.65, 2.15);
      const gwY = style === "comercial" ? banqH + 0.62 : banqH + 1.05;
      for (const side of [-1, 1]) {
        addWin(side * (wallGapHalfW + sideWingW * 0.5), gwY, zFront, gwW, gwH, 0.0, {
          lit: rng() > 0.35, grille: style !== "comercial",
          awning: style === "comercial" || (style === "modernista" && isCompact),
        });
      }
    }

    const bayStep = (W - 1.8) / frontBays;
    const uWW = clamp(bayStep * 0.48, 1.28, 2.25), uWH = clamp(floorH * 0.68, 1.48, 2.12);
    for (let f = 0; f < upperFloors; f++) {
      const fy = gfTopY + f * floorH, winY = fy + (floorH - uWH) * 0.45;
      for (let b = 0; b < frontBays; b++) {
        const bx = -(W - 1.8) * 0.5 + (b + 0.5) * bayStep;
        const isMid = Math.abs(bx) < bayStep * 0.55;
        let hasBal = false;
        if (isUltraDense) hasBal = (f + b) % 2 === 0;
        else if (balMode === 0) hasBal = true;
        else if (balMode === 1) hasBal = (f + b) % 2 === 0;
        else if (balMode === 2) hasBal = isMid || (frontBays === 2 && f % 2 === 0);
        else hasBal = f % 2 === 0;
        const juliet = (balMode === 3 && f >= 2) || (isUltraDense && f >= 3 && b % 2 === 1);
        addWin(bx, winY, zFront, uWW, uWH, 0.0, {
          lit: rng() > 0.58, balcony: hasBal, juliet,
          flowerBox: hasBal && !juliet && ((isCompact && (frontBays < 3 || b % 2 === 0)) || (!isCompact && !isDense && (f + b) % 2 === 0) || (isDense && f === 0 && b % 2 === 0)),
          lean: isUltraDense ? f >= 1 : isDense ? f >= 2 : false,
          crossMul: !isUltraDense,
        });
      }
    }

    const rearBays = isUltraDense ? 2 : W >= 15.0 ? 3 : 2;
    const rearStep = (W - 2.4) / rearBays;
    for (let f = 0; f < upperFloors; f++) {
      if (isDense && f % 2 === 1) continue;
      const fy = gfTopY + f * floorH;
      for (let b = 0; b < rearBays; b++) {
        addWin(-(W - 2.4) * 0.5 + (b + 0.5) * rearStep, fy + floorH * 0.28, zBack, clamp(rearStep * 0.38, 1.05, 1.75), clamp(floorH * 0.48, 1.15, 1.55), Math.PI, {
          lit: rng() > 0.72, grille: isCompact && f === 0, lean: true,
        });
      }
    }
    const sideRows = isCompact ? 1 : isDense ? 2 : Math.min(3, upperFloors);
    for (const sx of [-1, 1]) {
      const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (let r = 0; r < sideRows; r++) {
        const fIdx = isCompact ? 0 : Math.min(upperFloors - 1, Math.round((r / Math.max(1, sideRows - 1)) * (upperFloors - 1)));
        addWin(sx * halfW, gfTopY + fIdx * floorH + floorH * 0.32, bCenterZ + (r % 2 === 0 ? -bDepth * 0.16 : bDepth * 0.14), 1.18, clamp(floorH * 0.44, 1.08, 1.45), yaw, {
          lit: rng() > 0.65, grille: isCompact, lean: true,
        });
      }
    }
    if (isCompact) {
      const pw = W - 1.2, bc = clamp(Math.round(pw / 1.05), 8, 13);
      gWin.wood.addBox(0, gfTopY + 0.08, zFront + 0.44, pw, 0.10, 0.09, wood);
      for (let i = 0; i < bc; i++) gWin.wood.addBox(-pw * 0.5 + (i / (bc - 1)) * pw, gfTopY + 0.06, zFront + 0.24, 0.075, 0.12, 0.48, shadeColor(wood, 0.92 + (i % 3) * 0.04));
      const lvCount = frontBays >= 3 ? 2 : 4;
      for (let b = 0; b < frontBays; b++) {
        const bx = -(W - 1.8) * 0.5 + (b + 0.5) * bayStep, wy = gfTopY + (floorH - uWH) * 0.45 + uWH * 0.5;
        for (const s of [-1, 1]) {
          for (let lv = 0; lv < lvCount; lv++) gWin.wood.addBox(bx + s * (uWW * 0.5 + 0.20), wy - uWH * 0.30 + lv * (uWH * 0.60 / Math.max(1, lvCount - 1)), zFront + 0.08, 0.28, 0.06, 0.06, shadeColor(wood, 0.90 + lv * 0.04));
        }
      }
    } else if (isLowWin) {
      const pw = W - 1.2, bc = 9;
      gWin.wood.addBox(0, gfTopY + 0.08, zFront + 0.44, pw, 0.10, 0.09, wood);
      for (let i = 0; i < bc; i++) gWin.wood.addBox(-pw * 0.5 + (i / (bc - 1)) * pw, gfTopY + 0.06, zFront + 0.24, 0.075, 0.12, 0.48, shadeColor(wood, 0.92 + (i % 3) * 0.04));
    }
  }

  // --- 4. ENTRANCE MAIN (true clear walkable +Z doorway & recessed warm lobby) ---
  {
    const backZ = zFront - lobbyDepth, midZ = zFront - lobbyDepth * 0.5;
    const pocketW = wallGapHalfW * 2;
    gEnt.concrete.addBox(0, 0.078, midZ, pocketW, 0.156, lobbyDepth, concDark);

    const tCols = isCompact ? 6 : 4, tRows = isCompact ? 4 : 3, tw = pocketW / tCols, td = lobbyDepth / tRows;
    for (let r = 0; r < tRows; r++) {
      for (let c = 0; c < tCols; c++) {
        gEnt.cantera.addBox(-wallGapHalfW + (c + 0.5) * tw, 0.168, backZ + (r + 0.5) * td, tw - 0.016, 0.024, td - 0.016, (r + c) % 2 === 0 ? marbleA : marbleB, { uvScale: 0.9 });
      }
    }
    gEnt.metal.addBox(0, 0.181, zFront - 0.06, doorW - 0.04, 0.008, 0.16, brass);

    // Interior side walls, baseboards, wainscot slats, sconces strictly outside [-doorW/2, +doorW/2]
    for (const side of [-1, 1]) {
      gEnt.stucco.addBox(side * (wallGapHalfW + 0.03), banqH + doorH * 0.5, midZ, 0.06, doorH, lobbyDepth, shadeColor(stuccoAlt, 1.04));
      gEnt.cantera.addBox(side * (innerHalfW + 0.05), banqH + 0.08, midZ - 0.06, 0.035, 0.16, lobbyDepth - 0.16, plinth);
      const slats = isCompact ? 9 : 6;
      for (let s = 0; s < slats; s++) {
        gEnt.wood.addBox(side * (innerHalfW + 0.05), banqH + 0.62, backZ + 0.22 + (s / (slats - 1)) * (lobbyDepth - 0.44), 0.03, 0.94, 0.08, shadeColor(wood, 0.92 + (s % 2) * 0.08));
      }
      gEnt.wood.addBox(side * (innerHalfW + 0.05), banqH + 1.12, midZ - 0.06, 0.045, 0.05, lobbyDepth - 0.18, shadeColor(wood, 0.85));
      gEnt.metal.addBox(side * (innerHalfW + 0.06), banqH + 2.08, midZ, 0.045, 0.22, 0.11, brass);
      gEnt.glow.addSphere(side * (innerHalfW + 0.01), banqH + 2.18, midZ, 0.075, 0.095, 0.075, 4, 6, lobbyGlow);
    }

    // Back wall of recessed lobby with inner vestibule glass doors & mailbox bank
    gEnt.stucco.addBox(0, banqH + doorH * 0.5, backZ + 0.05, pocketW, doorH, 0.10, shadeColor(stuccoAlt, 0.96));
    const iDW = Math.min(doorW - 0.65, 2.05), iDH = Math.min(doorH - 0.55, 2.55);
    gEnt.iron.addBox(0, banqH + iDH * 0.5, backZ + 0.12, iDW + 0.16, iDH, 0.08, iron);
    for (const s of [-1, 1]) {
      gEnt.glass.addFlatQuad([s * iDW * 0.24 - iDW * 0.20, banqH + 0.10, backZ + 0.175], [s * iDW * 0.24 + iDW * 0.20, banqH + 0.10, backZ + 0.175], [s * iDW * 0.24 + iDW * 0.20, banqH + iDH - 0.10, backZ + 0.175], [s * iDW * 0.24 - iDW * 0.20, banqH + iDH - 0.10, backZ + 0.175], glassWarm);
      gEnt.metal.addCylinder(s * 0.12, banqH + 0.95, backZ + 0.21, 0.018, 0.018, 0.44, 6, brass);
      gEnt.glow.addBox(s * (iDW * 0.5 + 0.16), banqH + iDH * 0.5, backZ + 0.115, 0.07, iDH * 0.86, 0.04, lobbyGlow);
    }
    const mbX = innerHalfW + 0.01, mbZ = backZ + 0.55;
    gEnt.metal.addBox(mbX, banqH + 1.38, mbZ, 0.14, 0.56, 0.50, iron);
    for (let mr = 0; mr < 2; mr++) for (let mc = 0; mc < 2; mc++) gEnt.metal.addBox(mbX - 0.078, banqH + 1.24 + mr * 0.24, mbZ - 0.12 + mc * 0.24, 0.016, 0.18, 0.20, steel);

    // Interior ceiling strictly at/above doorTopY so clear doorway height = full doorH
    gEnt.stucco.addBox(0, doorTopY + 0.04, midZ, pocketW, 0.08, lobbyDepth, shadeColor(trim, 0.94));
    for (let i = 0; i < 3; i++) gEnt.wood.addBox(0, doorTopY + 0.005, backZ + (i + 0.5) * (lobbyDepth / 3), pocketW - 0.16, 0.05, 0.11, shadeColor(wood, 0.88));
    for (const lx of [-innerHalfW * 0.44, innerHalfW * 0.44]) {
      for (const lz of [backZ + lobbyDepth * 0.34, backZ + lobbyDepth * 0.72]) {
        gEnt.iron.addRing(lx, doorTopY - 0.018, lz, 0.055, 0.095, 0.022, cylSegs, iron);
        gEnt.glow.addCylinder(lx, doorTopY - 0.012, lz, 0.052, 0.052, 0.016, cylSegs, lobbyGlow);
      }
    }

    // Monumental exterior portal frame (outside [-doorW/2, +doorW/2] and above doorTopY)
    const jW = 0.26, jD = 0.28;
    for (const side of [-1, 1]) {
      gEnt.cantera.addBox(side * (innerHalfW + jW * 0.5), banqH + doorH * 0.5, zFront + jD * 0.45, jW, doorH, jD, cantera);
      const colX = side * (innerHalfW + jW + 0.14);
      gEnt.cantera.addCylinder(colX, banqH + 0.24, zFront + 0.18, 0.13, 0.115, doorH - 0.44, isCompact ? 10 : 8, shadeColor(cantera, 1.05), { flutes: isCompact ? 6 : 0 });
      gEnt.cantera.addBox(colX, banqH + 0.12, zFront + 0.18, 0.34, 0.24, 0.34, plinth);
      gEnt.cantera.addBox(colX, doorTopY - 0.10, zFront + 0.18, 0.34, 0.20, 0.34, trim);
      const lanX = side * (innerHalfW + jW + 0.50), lanY = banqH + Math.min(2.38, doorH - 0.72);
      gEnt.iron.addBox(lanX, lanY, zFront + 0.10, 0.10, 0.24, 0.12, iron);
      gEnt.iron.addTube([[lanX, lanY + 0.02, zFront + 0.14], [lanX, lanY + 0.02, zFront + 0.30]], 0.024, 5, iron);
      gEnt.glow.addSphere(lanX, lanY + 0.08, zFront + 0.30, 0.095, 0.12, 0.095, 4, 6, lobbyGlow);
      gEnt.iron.addCylinder(lanX, lanY + 0.19, zFront + 0.30, 0.13, 0.025, 0.09, 6, iron);
    }

    const lintelW = doorW + (jW + 0.34) * 2;
    gEnt.cantera.addBox(0, doorTopY + 0.14, zFront + 0.18, lintelW, 0.28, 0.36, trim);
    gEnt.glass.addFlatQuad([-innerHalfW + 0.04, doorTopY + 0.02, zFront + 0.01], [innerHalfW - 0.04, doorTopY + 0.02, zFront + 0.01], [innerHalfW - 0.04, doorTopY + 0.16, zFront + 0.01], [-innerHalfW + 0.04, doorTopY + 0.16, zFront + 0.01], glassWarm);
    for (let i = 0; i < 6; i++) gEnt.iron.addBox(-(innerHalfW - 0.16) + (i / 5) * (doorW - 0.32), doorTopY + 0.09, zFront + 0.025, 0.032, 0.16, 0.035, iron);

    const canW = lintelW + 0.44, canD = clamp(curbDepth * 0.72, 0.85, 1.18), canY = doorTopY + 0.26;
    if (canMode === 0) {
      gEnt.iron.addBox(0, canY, zFront + canD * 0.5, canW, 0.10, canD, iron);
      gEnt.glow.addBox(0, canY - 0.056, zFront + canD * 0.5, canW - 0.26, 0.022, canD - 0.22, lobbyGlow);
      gEnt.metal.addBox(0, canY + 0.055, zFront + canD - 0.04, canW + 0.04, 0.04, 0.08, accentUi);
      for (const s of [-1, 1]) gEnt.iron.addTube([[s * canW * 0.42, canY + 0.05, zFront + canD * 0.82], [s * canW * 0.42, Math.min(gfTopY - 0.06, canY + 0.42), zFront + 0.04]], 0.022, 5, iron);
    } else if (canMode === 1) {
      gEnt.cantera.addBox(0, canY + 0.04, zFront + canD * 0.46, canW, 0.16, canD * 0.92, cantera);
      gEnt.glow.addBox(0, canY - 0.045, zFront + canD * 0.42, canW - 0.35, 0.022, canD * 0.62, lobbyGlow);
      for (const s of [-1, 1]) gEnt.cantera.addBox(s * (innerHalfW + 0.18), canY - 0.12, zFront + canD * 0.28, 0.16, 0.20, canD * 0.54, plinth);
    } else {
      gEnt.iron.addBox(0, canY + 0.02, zFront + canD * 0.5, canW, 0.08, canD, iron);
      for (let i = 0; i < 8; i++) gEnt.wood.addBox(-(canW * 0.45) + (i / 7) * (canW * 0.90), canY + 0.08, zFront + canD * 0.5, 0.075, 0.07, canD - 0.08, wood);
      gEnt.glow.addBox(0, canY - 0.028, zFront + canD * 0.5, canW - 0.32, 0.022, canD - 0.28, lobbyGlow);
    }
    gEnt.metal.addBox(innerHalfW + jW + 0.46, banqH + 1.42, zFront + 0.06, 0.16, 0.28, 0.055, iron);
    gEnt.glow.addBox(innerHalfW + jW + 0.46, banqH + 1.48, zFront + 0.09, 0.08, 0.06, 0.015, lobbyGlow);
    gEnt.metal.addBox(-innerHalfW - jW - 0.46, banqH + 1.72, zFront + 0.06, 0.38, 0.22, 0.04, brass);
    for (let i = 0; i < 4; i++) gEnt.iron.addBox(-innerHalfW - jW - 0.57 + i * 0.075, banqH + 1.72, zFront + 0.086, 0.036, 0.11, 0.014, iron);
  }

  // --- 5. AZOTEA ROOF PARAPET (waterproof deck, stairwell, tinaco, solar heater) ---
  {
    const dW = hasSetback ? W - 0.55 : W, dD = hasSetback ? bDepth - 0.75 : bDepth;
    const dCz = hasSetback ? zFront - dD * 0.5 - 0.15 : bCenterZ, dHW = dW * 0.5;
    const dZF = dCz + dD * 0.5, dZB = dCz - dD * 0.5, pT = 0.24;
    gRoof.terra.addBox(0, roofDeckY + 0.05, dCz, dW - 0.20, 0.10, dD - 0.20, roofMem, { uvScale: 0.35 });
    const fC = shadeColor(roofMem, 0.80);
    gRoof.terra.addBox(0, roofDeckY + 0.13, dZF - pT - 0.06, dW - 0.45, 0.08, 0.14, fC);
    gRoof.terra.addBox(0, roofDeckY + 0.13, dZB + pT + 0.06, dW - 0.45, 0.08, 0.14, fC);
    gRoof.terra.addBox(-dHW + pT + 0.06, roofDeckY + 0.13, dCz, 0.14, 0.08, dD - 0.45, fC);
    gRoof.terra.addBox(dHW - pT - 0.06, roofDeckY + 0.13, dCz, 0.14, 0.08, dD - 0.45, fC);

    const pwCy = roofDeckY + parapetH * 0.5, cY = roofDeckY + parapetH + 0.045;
    gRoof.stucco.addBox(0, pwCy, dZF - pT * 0.5, dW, parapetH, pT, stuccoAlt);
    gRoof.stucco.addBox(0, pwCy, dZB + pT * 0.5, dW, parapetH, pT, stuccoAlt);
    gRoof.stucco.addBox(-dHW + pT * 0.5, pwCy, dCz, pT, parapetH, dD - pT * 2, stuccoAlt);
    gRoof.stucco.addBox(dHW - pT * 0.5, pwCy, dCz, pT, parapetH, dD - pT * 2, stuccoAlt);
    gRoof.cantera.addBox(0, cY, dZF - pT * 0.5, dW + 0.12, 0.09, 0.34, trim);
    gRoof.cantera.addBox(0, cY, dZB + pT * 0.5, dW + 0.12, 0.09, 0.34, trim);
    gRoof.cantera.addBox(-dHW + pT * 0.5, cY, dCz, 0.34, 0.09, dD - 0.24, trim);
    gRoof.cantera.addBox(dHW - pT * 0.5, cY, dCz, 0.34, 0.09, dD - 0.24, trim);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) gRoof.cantera.addBox(sx * (dHW - 0.18), roofDeckY + parapetH + 0.14, dCz + sz * (dD * 0.5 - 0.18), 0.42, 0.14, 0.42, cantera);
      gRoof.metal.addCylinder(sx * (dHW - 0.45), roofDeckY + 0.22, dZB - 0.06, 0.055, 0.055, 0.20, 6, iron);
    }

    const sW = clamp(dW * 0.26, 2.25, 3.05), sD = clamp(dD * 0.26, 2.55, 3.45), sH = Math.min(2.05, Math.max(1.50, H * 0.21));
    const sX = -tinSide * Math.min(dHW - sW * 0.5 - 0.9, 2.35), sZ = dZB + sD * 0.5 + 1.05;
    gRoof.stucco.addBox(sX, roofDeckY + 0.10 + sH * 0.5, sZ, sW, sH, sD, stucco);
    gRoof.cantera.addBox(sX, roofDeckY + 0.10 + sH + 0.09, sZ, sW + 0.34, 0.18, sD + 0.34, trim);
    gRoof.iron.addBox(sX, roofDeckY + 0.10 + Math.min(1.5, sH - 0.35) * 0.5, sZ + sD * 0.5 + 0.03, 0.92, Math.min(1.5, sH - 0.35), 0.06, iron);
    gRoof.metal.addBox(sX + 0.34, roofDeckY + 0.85, sZ + sD * 0.5 + 0.075, 0.06, 0.09, 0.04, brass);
    gRoof.glass.addBox(sX, roofDeckY + 0.10 + sH + 0.21, sZ, 0.86, 0.07, 0.86, glassWarm);
    gRoof.iron.addBox(sX, roofDeckY + 0.10 + sH + 0.19, sZ, 0.98, 0.05, 0.98, iron);

    const tinX = tinSide * Math.min(dHW - 1.35, 2.45), tinZ = dZB + 2.05, stH = clamp(H * 0.03, 0.28, 0.56), rL = 0.56;
    for (const lx of [-1, 1]) for (const lz of [-1, 1]) {
      gRoof.cantera.addBox(tinX + lx * rL, roofDeckY + 0.14, tinZ + lz * rL, 0.22, 0.08, 0.22, plinth);
      gRoof.iron.addBox(tinX + lx * rL, roofDeckY + 0.18 + stH * 0.5, tinZ + lz * rL, 0.065, stH, 0.065, iron);
    }
    gRoof.iron.addBox(tinX, roofDeckY + 0.18 + stH + 0.03, tinZ, rL * 2 + 0.14, 0.06, rL * 2 + 0.14, iron);
    const tBY = roofDeckY + 0.18 + stH + 0.06;
    gRoof.metal.addLathe(tinX, tBY, tinZ, [[0, 0], [0.54, 0], [0.56, 0.12], [0.54, 0.28], [0.56, 0.44], [0.54, 0.60], [0.56, 0.76], [0.46, 0.94], [0.24, 1.05], [0.24, 1.14], [0, 1.14]], isCompact ? 14 : 9, tankCol);
    gRoof.metal.addTube([[tinX + 0.48, tBY + 0.10, tinZ], [tinX + 0.76, tBY + 0.10, tinZ], [tinX + 0.76, roofDeckY + 0.12, tinZ]], 0.028, 5, steel);
    gRoof.metal.addTube([[tinX, tBY + 1.08, tinZ + 0.26], [tinX, tBY + 1.08, tinZ + 0.60], [tinX, roofDeckY + 0.12, tinZ + 0.60]], 0.024, 5, brass);

    const solX = -tinSide * Math.min(dHW - 1.55, 1.85), solZ = dZF - 2.45, solW = 1.65, tY = roofDeckY + 1.12;
    for (const s of [-1, 1]) {
      const fx = solX + s * solW * 0.42;
      gRoof.iron.addBox(fx, roofDeckY + 0.60, solZ - 0.55, 0.055, 1.00, 0.055, iron);
      gRoof.iron.addBox(fx, roofDeckY + 0.28, solZ + 0.68, 0.055, 0.36, 0.055, iron);
      gRoof.iron.addTube([[fx, tY - 0.12, solZ - 0.55], [fx, roofDeckY + 0.36, solZ + 0.68]], 0.028, 4, iron);
    }
    const solSegs = isCompact ? 12 : 8, xL = solX - solW * 0.5, xR = solX + solW * 0.5;
    for (let i = 0; i < solSegs; i++) {
      const a0 = (Math.PI * 2 * i) / solSegs, a1 = (Math.PI * 2 * (i + 1)) / solSegs, rT = 0.22;
      gRoof.metal.addFlatQuad([xL, tY + rT * Math.sin(a0), solZ - 0.55 + rT * Math.cos(a0)], [xR, tY + rT * Math.sin(a0), solZ - 0.55 + rT * Math.cos(a0)], [xR, tY + rT * Math.sin(a1), solZ - 0.55 + rT * Math.cos(a1)], [xL, tY + rT * Math.sin(a1), solZ - 0.55 + rT * Math.cos(a1)], steel);
      gRoof.metal.addFlatQuad([xL, tY, solZ - 0.55], [xL, tY + rT * Math.sin(a0), solZ - 0.55 + rT * Math.cos(a0)], [xL, tY + rT * Math.sin(a1), solZ - 0.55 + rT * Math.cos(a1)], [xL, tY + rT * Math.sin(a1), solZ - 0.55 + rT * Math.cos(a1)], shadeColor(steel, 0.85));
      gRoof.metal.addFlatQuad([xR, tY, solZ - 0.55], [xR, tY + rT * Math.sin(a1), solZ - 0.55 + rT * Math.cos(a1)], [xR, tY + rT * Math.sin(a0), solZ - 0.55 + rT * Math.cos(a0)], [xR, tY + rT * Math.sin(a0), solZ - 0.55 + rT * Math.cos(a0)], shadeColor(steel, 0.85));
    }
    gRoof.iron.addBox(solX, roofDeckY + 0.36, solZ + 0.68, solW - 0.08, 0.075, 0.08, iron);
    const tc = isCompact ? 12 : isDense ? 8 : 10;
    for (let t = 0; t < tc; t++) gRoof.metal.addTube([[solX - solW * 0.44 + (t / Math.max(1, tc - 1)) * solW * 0.88, tY - 0.08, solZ - 0.42], [solX - solW * 0.44 + (t / Math.max(1, tc - 1)) * solW * 0.88, roofDeckY + 0.38, solZ + 0.64]], 0.032, 5, tube);

    const acX = tinSide * Math.min(dHW - 1.35, 1.95), acZ = dZF - 2.35;
    gRoof.cantera.addBox(acX, roofDeckY + 0.14, acZ, 1.12, 0.08, 0.68, plinth);
    gRoof.metal.addBox(acX, roofDeckY + 0.54, acZ, 0.96, 0.72, 0.48, shadeColor(steel, 1.05));
    gRoof.iron.addRing(acX - 0.16, roofDeckY + 0.88, acZ, 0.18, 0.24, 0.045, cylSegs, iron);
    for (let g = 0; g < 4; g++) gRoof.iron.addBox(acX + 0.22, roofDeckY + 0.32 + g * 0.14, acZ + 0.255, 0.38, 0.025, 0.03, iron);

    for (const s of [-1, 1]) {
      const vx = s * (dHW - 0.85), vz = dZB + 0.85;
      gRoof.metal.addCylinder(vx, roofDeckY + 0.10, vz, 0.06, 0.06, 0.75, 6, iron);
      gRoof.metal.addCylinder(vx, roofDeckY + 0.85, vz, 0.12, 0.03, 0.08, 6, steel);
    }
    if ((dW >= 10.5 || isLowWin) && !isUltraDense) {
      for (const s of [-1, 1]) {
        const rpX = s * Math.max(1.35, dHW - 1.65), rpZ = dZF - 1.05;
        gRoof.terra.addBox(rpX, roofDeckY + 0.26, rpZ, 1.25, 0.34, 0.58, terra);
        gRoof.concrete.addBox(rpX, roofDeckY + 0.44, rpZ, 1.12, 0.04, 0.46, soil);
        addShrub(gRoof, rpX - 0.22, roofDeckY + 0.44, rpZ, 0.90, true, isLowWin);
        if ((isCompact && frontBays < 3) || isLowWin) addShrub(gRoof, rpX + 0.26, roofDeckY + 0.44, rpZ, 0.80, true, false);
      }
    }
    if (isCompact && dD >= 9.5) {
      const pgW = Math.min(3.8, dW * 0.38), pgD = Math.min(2.6, dD * 0.25), pgZ = dZF - pgD * 0.5 - 1.2, pgH = Math.min(1.48, Math.max(1.22, H * 0.20));
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) gRoof.wood.addBox(sx * pgW * 0.46, roofDeckY + 0.10 + pgH * 0.5, pgZ + sz * pgD * 0.44, 0.11, pgH, 0.11, wood);
        gRoof.wood.addBox(sx * pgW * 0.46, roofDeckY + 0.10 + pgH + 0.05, pgZ, 0.12, 0.12, pgD, wood);
      }
      for (let i = 0; i < 7; i++) gRoof.wood.addBox(0, roofDeckY + 0.10 + pgH + 0.13, pgZ - pgD * 0.44 + (i / 6) * pgD * 0.88, pgW + 0.24, 0.06, 0.09, shadeColor(wood, 1.06));
      for (let i = 0; i < 4; i++) gRoof.terra.addBox(0, roofDeckY + 0.11, dZB + 1.8 + i * 1.1, 0.65, 0.03, 0.55, shadeColor(terra, 1.08));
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
    dimensionsM: SHARD.dimensionsM, uiAccentHex: SHARD.uiAccentHex, parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: doorW, heightM: doorH, position: [0, 0.18, Number(zFront.toFixed(4))] }],
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { id: SHARD.id, stats, glbPath, manifestPath };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log("[BUILT] " + res.id + " | " + res.stats.triangles + " tris | " + res.stats.vertices + " verts | " + res.stats.kb + " KB | minY=" + res.stats.bboxMin[1] + "m | maxY=" + res.stats.bboxMax[1] + "m");
}
