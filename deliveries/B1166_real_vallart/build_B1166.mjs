#!/usr/bin/env node
/** Procedural Guadalajara block builder for B1166 (MIT License) */

const SHARD = {
  "id": "B1166",
  "wave": 17,
  "category": "block",
  "title": "Bloque Real Vallarta Calle Wolfgang Amadeus Mozart #1166",
  "lat": 20.671575,
  "lon": -103.426141,
  "catedralOffsetM": [
    -8175.9,
    0,
    569.6
  ],
  "yawDeg": 103.1,
  "streetFrontAzimuthDeg": 103.1,
  "priority": 0,
  "targetTris": {
    "min": 7904,
    "max": 28000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 13.4,
    "heightY": 7.6,
    "depthZ": 15.3
  },
  "uiAccentHex": "#D8914E",
  "paletteHexes": [
    "#86736C",
    "#C88A5A",
    "#5B4A3F"
  ],
  "architecturalBrief": "OSM 2F Calle Wolfgang Amadeus Mozart; 0.16m banqueta, entrance_main +Z, azotea.",
  "requiredParts": [
    "banqueta_curb",
    "building_mass",
    "facade_windows",
    "entrance_main",
    "azotea_roof"
  ],
  "deliveryDir": "deliveries/B1166_real_vallart",
  "glbFile": "B1166_real_vallart.glb"
};

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function hashString(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1337;
}

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isCoolHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function toWarmHex(hex, fallback = "#C8A07A") {
  const raw = String(hex || "").trim();
  const clean = raw.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  if (isCoolHex("#" + clean)) {
    const lum = Math.round(0.35 * r + 0.45 * g + 0.2 * b);
    r = clamp(Math.round(lum + 28), 64, 224);
    g = clamp(Math.round(lum + 4), 52, 198);
    b = clamp(Math.round(lum - 24), 32, 160);
  } else if (b > r + 6) {
    const avg = Math.round((r + b) * 0.5);
    r = clamp(avg + 8, 40, 232);
    b = clamp(avg - 10, 26, 200);
  }
  const hx = (n) => n.toString(16).padStart(2, "0").toUpperCase();
  return "#" + hx(r) + hx(g) + hx(b);
}

function parseStories(brief, heightY) {
  const m = String(brief || "").match(/(\d+)\s*F\b/i);
  if (m) return clamp(parseInt(m[1], 10), 2, 10);
  return clamp(Math.round(heightY / 3.45), 2, 8);
}

function countSceneTris(groups) {
  let total = 0;
  for (const g of groups) {
    for (const p of g.primitives) {
      total += p.triangleCount;
    }
  }
  return total;
}

function addBeveledBox(mb, cx, cy, cz, sx, sy, sz, rgba, opts) {
  if (sx < 0.015 || sy < 0.015 || sz < 0.015) return;
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addWindowUnit(opts) {
  const {
    facadeFace, // "+Z", "-Z", "+X", "-X"
    uPos, y0, zPlane, w, h,
    matFrame, matGlass, matGlow, matTrim, matWood, matIron,
    cFrame, cGlass, cGlow, cTrim, cWood, cIron,
    isLit, hasBalcony, hasShutters, hasReja, hasLouvers, detailLevel,
    balconyDepth, maxOut,
  } = opts;

  const isZ = facadeFace === "+Z" || facadeFace === "-Z";
  const sign = facadeFace === "+Z" || facadeFace === "+X" ? 1 : -1;
  const frameD = 0.14;
  const sillD = Math.min(0.22, maxOut);
  const sillH = 0.09;
  const jambW = clamp(w * 0.09, 0.07, 0.14);
  const headH = clamp(h * 0.08, 0.09, 0.18);
  const cy = y0 + h * 0.5;

  const place = (u, v, nOut, su, sv, sn, mb, col, extra = {}) => {
    const off = zPlane + sign * nOut;
    if (isZ) {
      addBeveledBox(mb, u, v, off, su, sv, sn, col, extra);
    } else {
      addBeveledBox(mb, off, v, u, sn, sv, su, col, extra);
    }
  };

  // Recessed warm glazing backing slightly proud of wall plane (no z-fighting)
  const glassMat = isLit ? matGlow : matGlass;
  const glassCol = isLit ? cGlow : cGlass;
  place(uPos, cy, 0.018, w - jambW * 1.4, h - sillH - headH * 0.5, 0.03, glassMat, glassCol, { aoStrength: 0.12 });

  // Outer carved cantera jambs, sill, header lintel
  place(uPos - (w - jambW) * 0.5, cy, frameD * 0.5, jambW, h, frameD, matTrim, cTrim);
  place(uPos + (w - jambW) * 0.5, cy, frameD * 0.5, jambW, h, frameD, matTrim, cTrim);
  place(uPos, y0 + sillH * 0.5, sillD * 0.5, w + 0.16, sillH, sillD, matTrim, shadeColor(cTrim, 1.04));
  place(uPos, y0 + h - headH * 0.5, frameD * 0.5 + 0.03, w + 0.18, headH, frameD + 0.06, matTrim, shadeColor(cTrim, 1.06));

  // Inner frame + mullions
  if (detailLevel >= 1) {
    const innerW = w - jambW * 2;
    const innerH = h - sillH - headH;
    const barT = 0.045;
    // Center vertical mullion
    place(uPos, y0 + sillH + innerH * 0.5, 0.055, barT, innerH, 0.05, matFrame, cFrame);
    // Horizontal transom rail
    const transY = y0 + sillH + innerH * 0.68;
    place(uPos, transY, 0.055, innerW, barT, 0.05, matFrame, cFrame);
    if (detailLevel >= 2 && innerW >= 1.05) {
      place(uPos - innerW * 0.25, y0 + sillH + innerH * 0.5, 0.048, barT * 0.72, innerH, 0.04, matFrame, cFrame);
      place(uPos + innerW * 0.25, y0 + sillH + innerH * 0.5, 0.048, barT * 0.72, innerH, 0.04, matFrame, cFrame);
    }
    if (detailLevel >= 2) {
      // Lower sash sill rail
      place(uPos, y0 + sillH + innerH * 0.34, 0.048, innerW, barT * 0.75, 0.04, matFrame, cFrame);
    }
  }

  // Louvered wooden shutters flanking the window
  if (hasShutters && detailLevel >= 1) {
    const shW = clamp(w * 0.22, 0.22, 0.42);
    const shH = h - sillH - headH * 0.3;
    const shY = y0 + sillH + shH * 0.5;
    for (const sSide of [-1, 1]) {
      const su = uPos + sSide * (w * 0.5 + shW * 0.5 + 0.03);
      place(su, shY, 0.055, shW, shH, 0.05, matWood, cWood);
      if (detailLevel >= 2) {
        const slats = clamp(Math.floor(shH / 0.28), 3, 6);
        for (let k = 0; k < slats; k++) {
          const sy = y0 + sillH + ((k + 0.5) / slats) * shH;
          place(su, sy, 0.085, shW - 0.04, 0.035, 0.03, matWood, shadeColor(cWood, 0.86));
        }
      }
    }
  }

  // Horizontal brise-soleil louvers across upper window
  if (hasLouvers && detailLevel >= 1) {
    const louverN = clamp(Math.floor(h / 0.32), 2, 5);
    for (let k = 0; k < louverN; k++) {
      const ly = y0 + h * 0.52 + (k / louverN) * (h * 0.42);
      place(uPos, ly, 0.14, w - 0.04, 0.035, 0.14, matWood, shadeColor(cWood, 1.02));
    }
  }

  // Ground-floor wrought-iron security reja
  if (hasReja && detailLevel >= 1) {
    const innerW = w - jambW * 2;
    const bars = clamp(Math.round(innerW / 0.24), 3, 7);
    const barH = h - sillH - headH;
    const barY = y0 + sillH + barH * 0.5;
    for (let b = 0; b < bars; b++) {
      const bu = uPos - innerW * 0.44 + (bars === 1 ? 0 : (b / (bars - 1)) * innerW * 0.88);
      place(bu, barY, 0.15, 0.025, barH, 0.025, matIron, cIron);
    }
    place(uPos, y0 + sillH + 0.16, 0.15, innerW + 0.06, 0.03, 0.03, matIron, cIron);
    place(uPos, y0 + h - headH - 0.14, 0.15, innerW + 0.06, 0.03, 0.03, matIron, cIron);
  }

  // Cantilevered balcony with corbels and wrought-iron balusters
  if (hasBalcony && balconyDepth >= 0.28) {
    const bD = Math.min(balconyDepth, maxOut);
    const bW = w + 0.36;
    const slabH = 0.11;
    place(uPos, y0 - slabH * 0.5, bD * 0.5, bW, slabH, bD, matTrim, shadeColor(cTrim, 0.94));
    // Twin stone corbels underneath
    for (const cs of [-1, 1]) {
      place(uPos + cs * (bW * 0.34), y0 - slabH - 0.14, bD * 0.34, 0.14, 0.26, bD * 0.62, matTrim, shadeColor(cTrim, 0.88));
    }
    // Railings
    const railH = 0.88;
    const railTopY = y0 + railH;
    place(uPos, railTopY, bD - 0.04, bW - 0.04, 0.045, 0.05, matIron, cIron);
    place(uPos, y0 + 0.08, bD - 0.04, bW - 0.04, 0.035, 0.04, matIron, cIron);
    place(uPos - bW * 0.5 + 0.04, y0 + railH * 0.5, bD * 0.5, 0.04, 0.04, bD, matIron, cIron);
    place(uPos + bW * 0.5 - 0.04, y0 + railH * 0.5, bD * 0.5, 0.04, 0.04, bD, matIron, cIron);
    place(uPos - bW * 0.5 + 0.04, railTopY, bD * 0.5, 0.045, 0.045, bD, matIron, cIron);
    place(uPos + bW * 0.5 - 0.04, railTopY, bD * 0.5, 0.045, 0.045, bD, matIron, cIron);

    const nBal = detailLevel >= 2 ? clamp(Math.round(bW / 0.17), 5, 14) : clamp(Math.round(bW / 0.28), 4, 8);
    for (let k = 0; k < nBal; k++) {
      const bu = uPos - (bW * 0.5 - 0.08) + (k / (nBal - 1)) * (bW - 0.16);
      place(bu, y0 + railH * 0.5 + 0.02, bD - 0.04, 0.026, railH - 0.08, 0.026, matIron, cIron);
    }
    const sideBal = detailLevel >= 2 ? 2 : 1;
    for (const ss of [-1, 1]) {
      for (let k = 1; k <= sideBal; k++) {
        const bn = (k / (sideBal + 1)) * (bD - 0.06);
        place(uPos + ss * (bW * 0.5 - 0.04), y0 + railH * 0.5 + 0.02, bn, 0.026, railH - 0.08, 0.026, matIron, cIron);
      }
    }
  }
}

export function build() {
  const seed = hashString(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);
  const style = seed % 4; // 0: neocolonial, 1: modernist, 2: contemporary townhouse, 3: classical masonry

  const W = Number(SHARD.dimensionsM.widthX);
  const H = Number(SHARD.dimensionsM.heightY);
  const D = Number(SHARD.dimensionsM.depthZ);
  const hx = W * 0.5;
  const hz = D * 0.5;
  const stories = parseStories(SHARD.architecturalBrief, H);

  const curbH = 0.16;
  const sidePad = clamp(W * 0.045, 0.16, 0.55);
  const curbDepth = clamp(D * 0.15, 0.68, 2.0);
  const maxOverhangBack = Math.min(0.24, D * 0.032);
  const maxOverhangSide = Math.min(0.26, W * 0.038);
  const maxOverhangFront = curbDepth - 0.08;

  const roofDeckY = H - 0.25;
  const floor0H = stories === 2
    ? clamp((roofDeckY - curbH) * 0.52, 3.05, 4.15)
    : clamp(((roofDeckY - curbH) / stories) * 1.12, 3.15, 4.25);
  const gfTop = curbH + floor0H;
  const upperFloorH = (roofDeckY - gfTop) / Math.max(1, stories - 1);
  const parapetH = clamp(H * 0.095, 0.60, 1.02);
  const maxAllowedY = H * 1.21;

  // Target adaptive triangle budget
  const triMin = Math.max(120, SHARD.targetTris?.min ?? 7200);
  const triMax = SHARD.targetTris?.max ?? 28000;
  const targetLo = triMin + 400;
  const targetHi = Math.min(triMax - 1200, triMin + 4500);
  const targetGoal = Math.min(targetHi - 350, targetLo + Math.round((targetHi - targetLo) * 0.30));

  // Warm Zero-Blue OLED palette sanitization
  const rawPal = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
  const wallHex = toWarmHex(rawPal[0], ["#D8C7AE", "#CEB99D", "#C8B8A2", "#B89A7E"][style]);
  const accentHex = toWarmHex(rawPal[1], ["#C88A5A", "#B96C43", "#A6714A", "#C49566"][style]);
  const woodHex = toWarmHex(rawPal[2], "#5B4A3F");
  const uiHex = toWarmHex(SHARD.uiAccentHex, "#D8914E");

  const stuccoPalettes = ["#E0CCB0", "#D5BFA0", "#C9AE8B", "#C39D77", "#D9B99B", "#B89578"];
  const trimHex = style === 0 || style === 3 ? "#D8C2A4" : stuccoPalettes[seed % stuccoPalettes.length];
  const zocaloHex = style === 3 ? "#8A7662" : "#7B6855";
  const tileHex = ["#A85432", "#9D4B2D", "#B45E38", "#8F452A"][(seed >>> 3) % 4];
  const curbHex = "#9B9185";
  const paverHex = "#B0A18E";
  const ironHex = "#2A2521";
  const glassHex = "#3A3128";
  const glowHex = "#FFAE52";
  const roofMembraneHex = "#8C4A33";
  const tinacoHex = ["#3A3530", "#4A433C", "#5E483A"][(seed >>> 5) % 3];
  const hvacHex = "#8F8578";
  const foliageHex = ["#2D5A3E", "#38633B", "#466939", "#345C42"][(seed >>> 7) % 4];

  const cWall = hexToLinear(wallHex);
  const cWallAlt = shadeColor(cWall, 0.90);
  const cTrim = hexToLinear(trimHex);
  const cAccent = hexToLinear(accentHex);
  const cWood = hexToLinear(woodHex);
  const cZocalo = hexToLinear(zocaloHex);
  const cTile = hexToLinear(tileHex);
  const cCurb = hexToLinear(curbHex);
  const cPaver = hexToLinear(paverHex);
  const cIron = hexToLinear(ironHex);
  const cGlass = hexToLinear(glassHex);
  const cGlow = hexToLinear(glowHex);
  const cRoof = hexToLinear(roofMembraneHex);
  const cTinaco = hexToLinear(tinacoHex);
  const cHvac = hexToLinear(hvacHex);
  const cFoliage = hexToLinear(foliageHex);
  const cBrass = hexToLinear("#C9964B");
  const cTerraPlanter = hexToLinear("#9A5534");
  const cSoil = hexToLinear("#3B2C22");

  const scene = new GltfSceneBuilder(SHARD.id + "_RealVallarta");

  const mStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mTrim = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.86, metallicFactor: 0.03 });
  const mWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const mIron = scene.addMaterial("Wrought_Iron", { roughnessFactor: 0.48, metallicFactor: 0.78 });
  const mGlass = scene.addMaterial("Smoked_Bronze_Glass", { roughnessFactor: 0.16, metallicFactor: 0.25 });
  const mGlow = scene.addMaterial("Warm_Amber_Glow", {
    roughnessFactor: 0.22,
    metallicFactor: 0.05,
    emissiveFactor: [0.85, 0.48, 0.14],
  });
  const mTile = scene.addMaterial("Terracotta_Tile", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mCurb = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const mBrass = scene.addMaterial("Aged_Brass", { roughnessFactor: 0.34, metallicFactor: 0.88 });
  const mFoliage = scene.addMaterial("Jalisco_Foliage", { roughnessFactor: 0.88, metallicFactor: 0.0 });

  // Exact 5 required mesh groups / nodes
  const gCurb = scene.createMeshGroup("banqueta_curb");
  const gMass = scene.createMeshGroup("building_mass");
  const gWin = scene.createMeshGroup("facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof");

  const curbConc = gCurb.addPrimitive(mCurb, "curb_concrete");
  const curbTrim = gCurb.addPrimitive(mTrim, "curb_pavers");
  const curbIron = gCurb.addPrimitive(mIron, "curb_iron");
  const curbTerra = gCurb.addPrimitive(mTile, "curb_planters");
  const curbFol = gCurb.addPrimitive(mFoliage, "curb_foliage");

  const massWall = gMass.addPrimitive(mStucco, "mass_wall");
  const massTrim = gMass.addPrimitive(mTrim, "mass_trim");
  const massAccent = gMass.addPrimitive(mTile, "mass_accent");
  const massWood = gMass.addPrimitive(mWood, "mass_wood");

  const winTrim = gWin.addPrimitive(mTrim, "win_trim");
  const winFrame = gWin.addPrimitive(mIron, "win_frame");
  const winGlass = gWin.addPrimitive(mGlass, "win_glass");
  const winGlow = gWin.addPrimitive(mGlow, "win_glow");
  const winWood = gWin.addPrimitive(mWood, "win_wood");

  const entTrim = gEnt.addPrimitive(mTrim, "ent_trim");
  const entWall = gEnt.addPrimitive(mStucco, "ent_wall");
  const entWood = gEnt.addPrimitive(mWood, "ent_wood");
  const entIron = gEnt.addPrimitive(mIron, "ent_iron");
  const entGlow = gEnt.addPrimitive(mGlow, "ent_glow");
  const entBrass = gEnt.addPrimitive(mBrass, "ent_brass");

  const roofDeck = gRoof.addPrimitive(mTile, "roof_tile");
  const roofWall = gRoof.addPrimitive(mStucco, "roof_wall");
  const roofTrim = gRoof.addPrimitive(mTrim, "roof_trim");
  const roofWood = gRoof.addPrimitive(mWood, "roof_wood");
  const roofIron = gRoof.addPrimitive(mIron, "roof_iron");
  const roofFol = gRoof.addPrimitive(mFoliage, "roof_foliage");
  const roofGlow = gRoof.addPrimitive(mGlow, "roof_glow");

  // Compute unobstructed entrance_main opening on +Z
  const entW = clamp(W * 0.42, 1.65, 3.6);
  const entMaxOffset = Math.max(0, hx - entW * 0.5 - Math.max(0.55, W * 0.08));
  const entCx = W >= 11.5 && (seed % 3 === 1)
    ? clamp((rng() - 0.5) * entMaxOffset * 0.9, -entMaxOffset, entMaxOffset)
    : 0;
  const entLeft = entCx - entW * 0.5;
  const entRight = entCx + entW * 0.5;
  const entH = clamp(floor0H - 0.56, 2.40, 3.35);
  const entTop = curbH + entH;
  const entDepth = clamp(D * 0.34, 1.42, 3.5);
  const entBackZ = hz - entDepth;

  // 1. BANQUETA_CURB (raised 0.16m beveled sidewalk along +Z, minY = 0.0000)
  const curbX0 = -hx - sidePad;
  const curbX1 = hx + sidePad;
  const curbW = curbX1 - curbX0;
  const curbZ0 = hz - 0.10;
  const curbZ1 = hz + curbDepth;
  const bevelW = 0.08;
  const zBack = curbZ1 - bevelW;

  addBeveledBox(curbConc, 0, curbH * 0.5, (curbZ0 + zBack) * 0.5, curbW, curbH, zBack - curbZ0, cCurb);

  // Beveled front curb lip (0.16m -> 0.08m slope, then vertical drop to 0.0000)
  curbConc.addFlatQuad(
    [curbX0, 0.08, curbZ1], [curbX1, 0.08, curbZ1],
    [curbX1, curbH, zBack], [curbX0, curbH, zBack], shadeColor(cCurb, 1.05)
  );
  curbConc.addFlatQuad(
    [curbX0, 0.0, curbZ1], [curbX1, 0.0, curbZ1],
    [curbX1, 0.08, curbZ1], [curbX0, 0.08, curbZ1], shadeColor(cCurb, 0.85)
  );
  curbConc.addFlatQuad(
    [curbX0, 0.0, zBack], [curbX1, 0.0, zBack],
    [curbX1, 0.0, curbZ1], [curbX0, 0.0, curbZ1], shadeColor(cCurb, 0.72)
  );
  curbConc.addFlatQuad(
    [curbX1, 0.0, curbZ1], [curbX1, 0.0, zBack],
    [curbX1, curbH, zBack], [curbX1, 0.08, curbZ1], shadeColor(cCurb, 0.90)
  );
  curbConc.addFlatQuad(
    [curbX0, 0.0, zBack], [curbX0, 0.0, curbZ1],
    [curbX0, 0.08, curbZ1], [curbX0, curbH, zBack], shadeColor(cCurb, 0.90)
  );

  // Tactile warm curb edge strip
  addBeveledBox(curbTrim, 0, curbH + 0.008, zBack - 0.14, curbW - 0.08, 0.016, 0.14, shadeColor(cAccent, 0.92), { skipBottom: true });

  // Sidewalk bollards flanking entrance approach
  if (curbDepth >= 0.88) {
    for (const s of [-1, 1]) {
      const bx = entCx + s * Math.min(entW * 0.5 + 0.36, hx - 0.15);
      const bz = curbZ1 - 0.24;
      curbIron.addCylinder(bx, curbH, bz, 0.055, 0.048, 0.62, 10, cIron);
      curbIron.addSphere(bx, curbH + 0.62, bz, 0.055, 0.045, 0.055, 6, 8, shadeColor(cBrass, 0.90));
    }
  }

  // Corner sidewalk planters clear of entrance_main
  const leftPlanterRoom = entLeft - curbX0;
  const rightPlanterRoom = curbX1 - entRight;
  if (curbDepth >= 0.75) {
    for (const [room, px] of [
      [leftPlanterRoom, (curbX0 + entLeft) * 0.5],
      [rightPlanterRoom, (entRight + curbX1) * 0.5],
    ]) {
      if (room >= 0.85) {
        const pw = clamp(room * 0.54, 0.42, 0.92);
        const pd = clamp(curbDepth * 0.42, 0.36, 0.62);
        const pz = hz + curbDepth * 0.58;
        addBeveledBox(curbTerra, px, curbH + 0.20, pz, pw, 0.40, pd, cTerraPlanter);
        addBeveledBox(curbTerra, px, curbH + 0.41, pz, pw + 0.06, 0.05, pd + 0.06, shadeColor(cTerraPlanter, 1.08));
        addBeveledBox(curbIron, px, curbH + 0.42, pz, pw - 0.08, 0.025, pd - 0.08, cSoil);
        const shrubR = Math.min(pw, pd) * 0.42;
        curbFol.addCylinder(px, curbH + 0.42, pz, 0.045, 0.032, 0.24, 7, cWood);
        curbFol.addSphere(px, curbH + 0.68, pz, shrubR * 1.1, shrubR * 0.85, shrubR * 1.0, 6, 8, cFoliage);
        curbFol.addSphere(px + shrubR * 0.42, curbH + 0.62, pz, shrubR * 0.65, shrubR * 0.55, shrubR * 0.65, 5, 7, shadeColor(cFoliage, 1.10));
        curbFol.addSphere(px - shrubR * 0.40, curbH + 0.64, pz, shrubR * 0.62, shrubR * 0.52, shrubR * 0.62, 5, 7, shadeColor(cFoliage, 0.90));
      }
    }
  }

  // 2. BUILDING_MASS (split around entrance_main so lobby alcove is 100% open!)
  const zocaloH = clamp(floor0H * 0.24, 0.68, 1.02);

  // Rear ground-floor core behind vestibule (extends to y = 0.0000)
  const rearDepth = entBackZ - (-hz);
  addBeveledBox(massWall, 0, gfTop * 0.5, -hz + rearDepth * 0.5, W, gfTop, rearDepth, cWall);
  // Left ground-floor wing beside vestibule
  const leftW = entLeft - (-hx);
  if (leftW > 0.02) {
    addBeveledBox(massWall, -hx + leftW * 0.5, gfTop * 0.5, entBackZ + entDepth * 0.5, leftW, gfTop, entDepth, cWall);
  }
  // Right ground-floor wing beside vestibule
  const rightW = hx - entRight;
  if (rightW > 0.02) {
    addBeveledBox(massWall, entRight + rightW * 0.5, gfTop * 0.5, entBackZ + entDepth * 0.5, rightW, gfTop, entDepth, cWall);
  }
  // Upper spandrel wall above vestibule opening
  const spandrelH = gfTop - entTop;
  if (spandrelH > 0.05) {
    addBeveledBox(massWall, entCx, entTop + spandrelH * 0.5, entBackZ + entDepth * 0.5, entW, spandrelH, entDepth, cWall);
  }

  // Grounded stone zócalo plinth wrapping exterior (split cleanly around entrance_main!)
  const zOff = 0.04;
  addBeveledBox(massTrim, 0, zocaloH * 0.5, -hz - zOff * 0.5, W + zOff * 2, zocaloH, zOff, cZocalo);
  addBeveledBox(massTrim, -hx - zOff * 0.5, zocaloH * 0.5, 0, zOff, zocaloH, D, cZocalo);
  addBeveledBox(massTrim, hx + zOff * 0.5, zocaloH * 0.5, 0, zOff, zocaloH, D, cZocalo);
  if (leftW > 0.08) {
    addBeveledBox(massTrim, -hx + leftW * 0.5, zocaloH * 0.5, hz + zOff * 0.5, leftW, zocaloH, zOff, cZocalo);
  }
  if (rightW > 0.08) {
    addBeveledBox(massTrim, entRight + rightW * 0.5, zocaloH * 0.5, hz + zOff * 0.5, rightW, zocaloH, zOff, cZocalo);
  }

  // Upper floors massing
  const upperH = roofDeckY - gfTop;
  addBeveledBox(massWall, 0, gfTop + upperH * 0.5, 0, W, upperH, D, style === 2 ? shadeColor(cWall, 1.04) : cWall);

  // Subtle architectural stepped band / tower accent on larger multi-story blocks
  if (stories >= 4 && W >= 11 && D >= 9) {
    const bandW = W * 0.36;
    const bandD = Math.min(0.24, maxOverhangFront * 0.3);
    addBeveledBox(massAccent, entCx, gfTop + upperH * 0.5, hz + bandD * 0.45, bandW, upperH, bandD, shadeColor(cAccent, 0.94));
  }

  // Corner pilasters / quoins
  const pilW = clamp(W * 0.045, 0.24, 0.55);
  const pilD = Math.min(0.14, maxOverhangSide * 0.6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBeveledBox(massTrim, sx * (hx - pilW * 0.45), roofDeckY * 0.5, sz * (hz - pilW * 0.45), pilW + pilD, roofDeckY, pilW + pilD, cTrim);
    }
  }

  // Horizontal stringcourse belt moldings per floor
  for (let f = 1; f < stories; f++) {
    const fy = gfTop + (f - 1) * upperFloorH;
    const bh = f === 1 ? 0.24 : 0.16;
    const bd = Math.min(0.16, maxOverhangSide * 0.65);
    addBeveledBox(massTrim, 0, fy, 0, W + bd * 2, bh, D + bd * 2, shadeColor(cTrim, 1.03));
  }

  // Wrapped roofline cornice profile
  const corniceDepth = Math.min(0.22, maxOverhangBack, maxOverhangSide);
  massTrim.addCorniceProfile(0, roofDeckY - 0.34, 0, W, corniceDepth, null, shadeColor(cTrim, 1.06), {
    height: 0.36,
    wrapRect: [W, D],
  });

  // Terracotta eyebrow eave strip on front facade for neocolonial/classical styles
  if ((style === 0 || style === 3) && maxOverhangFront >= 0.42) {
    const eaveD = Math.min(0.46, maxOverhangFront * 0.62);
    const eaveY = gfTop + 0.06;
    addBeveledBox(massWood, 0, eaveY - 0.06, hz + eaveD * 0.45, W - 0.08, 0.08, eaveD, cWood);
    addBeveledBox(massAccent, 0, eaveY + 0.04, hz + eaveD * 0.48, W - 0.02, 0.12, eaveD + 0.06, cTile);
  }

  // 3. ENTRANCE_MAIN (recessed open lobby alcove on +Z, interior floor/walls/ceiling, jambs, lintel, transom)
  const entClearW = entW - 0.16;
  // Interior lobby floor (solid down to y=0.0000) & projecting beveled threshold step
  addBeveledBox(entTrim, entCx, 0.10, entBackZ + entDepth * 0.5, entW, 0.20, entDepth, shadeColor(cPaver, 0.96));
  addBeveledBox(entTrim, entCx, curbH + 0.022, hz + 0.14, entW + 0.22, 0.044, 0.28, shadeColor(cTrim, 0.98), { skipBottom: true });

  // Interior lobby side walls (wainscoting + warm plaster upper)
  const wainH = clamp(entH * 0.38, 0.95, 1.25);
  for (const side of [-1, 1]) {
    const wx = entCx + side * (entW * 0.5 - 0.04);
    addBeveledBox(entWood, wx, 0.20 + wainH * 0.5, entBackZ + entDepth * 0.5, 0.08, wainH, entDepth - 0.04, shadeColor(cWood, 0.95));
    addBeveledBox(entWall, wx, 0.20 + wainH + (entH - 0.10 - wainH) * 0.5, entBackZ + entDepth * 0.5, 0.08, entH - 0.10 - wainH, entDepth - 0.04, shadeColor(cWall, 1.06));
  }
  // Interior lobby ceiling + recessed warm emissive light strip
  addBeveledBox(entWall, entCx, entTop - 0.05, entBackZ + entDepth * 0.5, entW, 0.10, entDepth, shadeColor(cTrim, 1.08));
  addBeveledBox(entGlow, entCx, entTop - 0.12, entBackZ + entDepth * 0.52, Math.min(entClearW * 0.55, 1.2), 0.04, Math.min(entDepth * 0.35, 0.6), cGlow, { aoStrength: 0.05 });

  // Back vestibule wall with recessed double parota doors + transom
  const doorH = clamp(entH * 0.72, 2.02, 2.38);
  const doorW = clamp(entClearW * 0.80, 1.28, 2.25);
  const doorZ = entBackZ + 0.10;
  addBeveledBox(entWall, entCx, 0.20 + (entH - 0.10) * 0.5, entBackZ + 0.04, entW, entH - 0.10, 0.08, shadeColor(cWall, 0.90));
  // Door jambs & lintel inside vestibule
  addBeveledBox(entWood, entCx - doorW * 0.5 - 0.05, 0.20 + doorH * 0.5, doorZ + 0.02, 0.10, doorH, 0.12, shadeColor(cWood, 0.78));
  addBeveledBox(entWood, entCx + doorW * 0.5 + 0.05, 0.20 + doorH * 0.5, doorZ + 0.02, 0.10, doorH, 0.12, shadeColor(cWood, 0.78));
  addBeveledBox(entWood, entCx, 0.20 + doorH + 0.05, doorZ + 0.02, doorW + 0.20, 0.10, 0.12, shadeColor(cWood, 0.78));
  // Double parota door leaves + carved panels + brass handles
  const leafW = doorW * 0.5 - 0.015;
  for (const ls of [-1, 1]) {
    const lx = entCx + ls * (leafW * 0.5 + 0.012);
    addBeveledBox(entWood, lx, 0.20 + doorH * 0.5, doorZ - 0.01, leafW, doorH - 0.04, 0.07, cWood);
    for (const pyFrac of [0.24, 0.56, 0.82]) {
      addBeveledBox(entWood, lx, 0.20 + doorH * pyFrac, doorZ + 0.032, leafW * 0.68, doorH * 0.18, 0.03, shadeColor(cWood, 1.15));
    }
    // Brass push handle
    const hxPos = entCx + ls * 0.11;
    entBrass.addCylinder(hxPos, 0.96, doorZ + 0.068, 0.018, 0.018, 0.36, 8, cBrass);
  }
  // Transom window above vestibule doors
  const trH = Math.max(0.28, entTop - 0.12 - (0.20 + doorH + 0.10));
  const trY = 0.20 + doorH + 0.10 + trH * 0.5;
  addBeveledBox(entGlow, entCx, trY, doorZ, doorW, trH, 0.05, cGlow, { aoStrength: 0.08 });
  const trBars = clamp(Math.round(doorW / 0.48), 2, 5);
  for (let b = 0; b <= trBars; b++) {
    const bx = entCx - doorW * 0.5 + (b / trBars) * doorW;
    addBeveledBox(entIron, bx, trY, doorZ + 0.035, 0.032, trH, 0.04, cIron);
  }

  // Exterior entrance portal jamb pilasters + projecting lintel + canopy
  const jambPw = clamp(W * 0.055, 0.22, 0.38);
  const jambPd = 0.20;
  for (const s of [-1, 1]) {
    const jx = entCx + s * (entW * 0.5 + jambPw * 0.42);
    addBeveledBox(entTrim, jx, curbH + 0.22, hz + jambPd * 0.5, jambPw + 0.08, 0.44, jambPd + 0.08, shadeColor(cTrim, 0.90));
    addBeveledBox(entTrim, jx, curbH + entH * 0.5, hz + jambPd * 0.45, jambPw, entH, jambPd, cTrim);
    addBeveledBox(entTrim, jx, entTop - 0.08, hz + jambPd * 0.5 + 0.02, jambPw + 0.10, 0.18, jambPd + 0.10, shadeColor(cTrim, 1.07));
  }
  // Proud lintel entablature above entrance opening
  const lintelH = clamp(spandrelH * 0.52, 0.26, 0.44);
  addBeveledBox(entTrim, entCx, entTop + lintelH * 0.5, hz + 0.14, entW + jambPw * 2.1, lintelH, 0.28, shadeColor(cTrim, 1.05));
  addBeveledBox(entTrim, entCx, entTop + lintelH + 0.06, hz + 0.19, entW + jambPw * 2.4, 0.11, 0.38, shadeColor(cTrim, 1.10));

  // Projecting entrance canopy / marquise
  const canD = Math.min(curbDepth * 0.62, 1.18);
  if (canD >= 0.38) {
    const canY = entTop + 0.16;
    const canW = entW + jambPw * 1.9;
    addBeveledBox(entIron, entCx, canY, hz + canD * 0.5, canW, 0.08, canD, cIron);
    addBeveledBox(entWood, entCx, canY - 0.045, hz + canD * 0.5, canW - 0.10, 0.035, canD - 0.08, cWood);
    if (spandrelH >= 0.55) {
      for (const s of [-1, 1]) {
        const tx = entCx + s * (canW * 0.42);
        entIron.addTube(
          [[tx, canY + 0.04, hz + canD - 0.12], [tx, entTop + Math.min(spandrelH - 0.08, 0.68), hz + 0.02]],
          0.018, 6, cIron
        );
      }
    }
  }

  // Flanking farolito wall sconces & house-number plaque
  for (const s of [-1, 1]) {
    const fx = entCx + s * (entW * 0.5 + jambPw * 0.42);
    const fy = curbH + Math.min(entH * 0.72, 2.08);
    const fz = hz + jambPd + 0.14;
    addBeveledBox(entIron, fx, fy - 0.12, fz - 0.07, 0.04, 0.04, 0.14, cIron);
    entIron.addCylinder(fx, fy - 0.08, fz, 0.075, 0.095, 0.04, 6, cIron);
    entGlow.addSphere(fx, fy + 0.04, fz, 0.068, 0.085, 0.068, 6, 8, cGlow, { aoStrength: 0.04 });
    entIron.addCylinder(fx, fy + 0.11, fz, 0.105, 0.022, 0.09, 6, cIron);
  }
  const plaqueX = entCx + entW * 0.5 + jambPw * 0.42;
  addBeveledBox(entBrass, plaqueX, curbH + 1.48, hz + jambPd + 0.02, 0.24, 0.16, 0.025, cBrass);

  // 4. FACADE_WINDOWS (adaptive detail based on building size and triangle target)
  const frontBayCount = clamp(Math.floor(W / 3.4), 2, 10);
  const sideBayCount = clamp(Math.floor(D / 3.8), 1, 6);
  const rearBayCount = clamp(Math.floor(W / 4.2), 1, 6);
  const approxTotalWins =
    frontBayCount * Math.max(1, stories - 1) + 2 +
    sideBayCount * 2 * Math.max(1, stories - 1) +
    rearBayCount * Math.max(1, stories - 1);
  const baseDetailLevel = approxTotalWins > 45 ? 1 : 2;

  const drawWindow = (p) => {
    const cur = countSceneTris(scene.meshGroups);
    const roofReserve = 1400;
    if (cur > targetHi - roofReserve) return;
    const dl = cur > targetHi - 3400 ? 0 : cur > targetGoal - 1600 ? Math.min(1, p.detailLevel) : p.detailLevel;
    const allowBalcony = p.hasBalcony && cur < targetHi - 3000;
    addWindowUnit({ ...p, detailLevel: dl, hasBalcony: allowBalcony });
  };

  const commonWinArgs = {
    matFrame: winFrame, matGlass: winGlass, matGlow: winGlow, matTrim: winTrim, matWood: winWood, matIron: winFrame,
    cFrame: cIron, cGlass: cGlass, cGlow: cGlow, cTrim: cTrim, cWood: cWood, cIron: cIron,
  };

  // Ground-floor flanking windows on +Z
  const gfWinH = clamp(floor0H * 0.54, 1.45, 2.05);
  const gfWinY = zocaloH + 0.18;
  for (const [wingStart, wingEnd] of [[-hx + pilW * 0.9, entLeft - jambPw * 0.9], [entRight + jambPw * 0.9, hx - pilW * 0.9]]) {
    const span = wingEnd - wingStart;
    if (span >= 1.15) {
      const nSub = clamp(Math.floor(span / 2.9), 1, 4);
      const step = span / nSub;
      const wW = clamp(step * 0.58, 0.78, 1.85);
      for (let i = 0; i < nSub; i++) {
        const u = wingStart + (i + 0.5) * step;
        drawWindow({
          ...commonWinArgs,
          facadeFace: "+Z", uPos: u, y0: gfWinY, zPlane: hz, w: wW, h: gfWinH,
          isLit: (seed + i * 7) % 5 === 0,
          hasBalcony: false, hasShutters: false, hasReja: style === 0 || style === 3, hasLouvers: style === 1 || style === 2,
          detailLevel: baseDetailLevel, balconyDepth: 0, maxOut: maxOverhangFront,
        });
      }
    }
  }

  // Upper floors: +Z street front, -Z rear, +/-X sides
  const usableW = Math.max(2.0, W - pilW * 2.1);
  const usableD = Math.max(2.0, D - pilW * 2.1);
  for (let f = 1; f < stories; f++) {
    const fY = gfTop + (f - 1) * upperFloorH;
    const winH = clamp(upperFloorH * 0.58, 1.38, 2.15);
    const winY = fY + (style === 0 || style === 3 ? 0.52 : 0.72);
    const fStep = usableW / frontBayCount;
    const fWinW = clamp(fStep * 0.56, 0.85, 2.2);

    for (let i = 0; i < frontBayCount; i++) {
      const u = -usableW * 0.5 + (i + 0.5) * fStep;
      const isLit = ((seed + f * 13 + i * 5) % 4) === 0;
      const hasBalcony = (style === 0 || style === 2 || style === 3) && f >= 1 && (i % 2 === 0 || frontBayCount <= 3) && maxOverhangFront >= 0.36;
      drawWindow({
        ...commonWinArgs,
        facadeFace: "+Z", uPos: u, y0: winY, zPlane: hz, w: fWinW, h: winH,
        isLit,
        hasBalcony,
        hasShutters: (style === 0 || style === 3) && fStep >= fWinW + 0.75,
        hasReja: false,
        hasLouvers: style === 1 || (style === 2 && !hasBalcony),
        detailLevel: baseDetailLevel,
        balconyDepth: clamp(curbDepth * 0.52, 0.34, 0.82),
        maxOut: maxOverhangFront,
      });
    }

    // Rear (-Z) windows
    const rStep = usableW / rearBayCount;
    const rWinW = clamp(rStep * 0.50, 0.78, 1.9);
    for (let i = 0; i < rearBayCount; i++) {
      const u = -usableW * 0.5 + (i + 0.5) * rStep;
      drawWindow({
        ...commonWinArgs,
        facadeFace: "-Z", uPos: u, y0: winY + 0.14, zPlane: -hz, w: rWinW, h: winH * 0.86,
        isLit: ((seed + f * 17 + i * 11) % 6) === 0,
        hasBalcony: false, hasShutters: false, hasReja: false, hasLouvers: style === 1,
        detailLevel: Math.min(1, baseDetailLevel), balconyDepth: 0, maxOut: maxOverhangBack,
      });
    }

    // Side (+/-X) windows
    const sStep = usableD / sideBayCount;
    const sWinW = clamp(sStep * 0.46, 0.70, 1.75);
    for (const face of ["+X", "-X"]) {
      const xPlane = face === "+X" ? hx : -hx;
      for (let i = 0; i < sideBayCount; i++) {
        const u = -usableD * 0.5 + (i + 0.5) * sStep;
        drawWindow({
          ...commonWinArgs,
          facadeFace: face, uPos: u, y0: winY + 0.18, zPlane: xPlane, w: sWinW, h: winH * 0.80,
          isLit: ((seed + f * 19 + i * 7 + (face === "+X" ? 1 : 2)) % 7) === 0,
          hasBalcony: false, hasShutters: style === 0 && sStep >= sWinW + 0.72, hasReja: false, hasLouvers: style === 2,
          detailLevel: Math.min(1, baseDetailLevel), balconyDepth: 0, maxOut: maxOverhangSide,
        });
      }
    }
  }

  // 5. AZOTEA_ROOF (parapet, coping, tinaco, bulkhead/hatch, pergola, HVAC, planters)
  const parT = 0.24;
  // Walkable waterproofed terracotta roof deck slab
  addBeveledBox(roofDeck, 0, roofDeckY - 0.04, 0, W - 0.12, 0.08, D - 0.12, cRoof, { skipBottom: true });

  // 4-sided raised parapet + coping cap tiles
  const parTopY = roofDeckY + parapetH;
  addBeveledBox(roofWall, 0, roofDeckY + parapetH * 0.5, hz - parT * 0.5, W, parapetH, parT, cWallAlt);
  addBeveledBox(roofWall, 0, roofDeckY + parapetH * 0.5, -hz + parT * 0.5, W, parapetH, parT, cWallAlt);
  addBeveledBox(roofWall, hx - parT * 0.5, roofDeckY + parapetH * 0.5, 0, parT, parapetH, D - parT * 2, cWallAlt);
  addBeveledBox(roofWall, -hx + parT * 0.5, roofDeckY + parapetH * 0.5, 0, parT, parapetH, D - parT * 2, cWallAlt);
  // Stone coping cap around parapet
  const copH = 0.09;
  addBeveledBox(roofTrim, 0, parTopY + copH * 0.5, hz - parT * 0.5, W + 0.08, copH, parT + 0.08, shadeColor(cTrim, 1.06));
  addBeveledBox(roofTrim, 0, parTopY + copH * 0.5, -hz + parT * 0.5, W + 0.08, copH, parT + 0.08, shadeColor(cTrim, 1.06));
  addBeveledBox(roofTrim, hx - parT * 0.5, parTopY + copH * 0.5, 0, parT + 0.08, copH, D + 0.04, shadeColor(cTrim, 1.06));
  addBeveledBox(roofTrim, -hx + parT * 0.5, parTopY + copH * 0.5, 0, parT + 0.08, copH, D + 0.04, shadeColor(cTrim, 1.06));

  // Stair / service bulkhead (capped tightly below maxAllowedY)
  const roomAvailY = Math.max(1.0, maxAllowedY - roofDeckY);
  const bulkH = clamp(roomAvailY * 0.86, 1.05, Math.min(2.35, H * 0.19));
  const bulkW = clamp(W * 0.30, 1.35, 3.6);
  const bulkD = clamp(D * 0.28, 1.25, 3.2);
  const bulkX = -hx + parT + bulkW * 0.5 + clamp(W * 0.06, 0.2, 0.9);
  const bulkZ = -hz + parT + bulkD * 0.5 + clamp(D * 0.06, 0.2, 0.9);
  if (bulkX + bulkW * 0.5 < hx - parT && bulkZ + bulkD * 0.5 < hz - parT) {
    addBeveledBox(roofWall, bulkX, roofDeckY + bulkH * 0.5, bulkZ, bulkW, bulkH, bulkD, cWall);
    addBeveledBox(roofTrim, bulkX, roofDeckY + bulkH + 0.06, bulkZ, bulkW + 0.18, 0.12, bulkD + 0.18, cTrim);
    // Access door on +Z face of bulkhead
    const bdH = Math.min(bulkH - 0.18, 1.9);
    const bdW = Math.min(bulkW * 0.55, 0.88);
    addBeveledBox(roofWood, bulkX, roofDeckY + bdH * 0.5 + 0.04, bulkZ + bulkD * 0.5 + 0.025, bdW, bdH, 0.05, cWood);
  }

  // Signature Guadalajara Tinaco water tank (dark charcoal/olive/terracotta, Zero-Blue!)
  const tinR = clamp(Math.min(W, D) * 0.095, 0.42, 0.72);
  const tinStandH = clamp(roomAvailY * 0.26, 0.32, 0.72);
  const tinH = clamp(roomAvailY - tinStandH - 0.24, 0.65, 1.25);
  const tinX = hx - parT - tinR - clamp(W * 0.08, 0.25, 1.0);
  const tinZ = -hz + parT + tinR + clamp(D * 0.08, 0.25, 1.0);
  addBeveledBox(roofTrim, tinX, roofDeckY + tinStandH * 0.5, tinZ, tinR * 1.65, tinStandH, tinR * 1.65, shadeColor(cTrim, 0.85));
  roofIron.addCylinder(tinX, roofDeckY + tinStandH, tinZ, tinR, tinR, tinH, 16, cTinaco, { rings: 2 });
  // Ribbed tank bands
  for (const frac of [0.22, 0.52, 0.82]) {
    roofIron.addRing(tinX, roofDeckY + tinStandH + tinH * frac, tinZ, tinR - 0.01, tinR + 0.032, 0.05, 16, shadeColor(cTinaco, 1.15));
  }
  roofIron.addCylinder(tinX, roofDeckY + tinStandH + tinH, tinZ, tinR + 0.03, tinR * 0.55, 0.14, 14, shadeColor(cTinaco, 0.90));
  roofIron.addCylinder(tinX, roofDeckY + tinStandH + tinH + 0.14, tinZ, tinR * 0.32, tinR * 0.30, 0.06, 12, shadeColor(cTinaco, 1.12));
  // Copper riser pipe
  roofTrim.addCylinder(tinX - tinR * 0.95, roofDeckY, tinZ, 0.032, 0.032, tinStandH + tinH * 0.45, 8, cBrass);

  // Rooftop parota wood pergola over +Z terrace zone
  const pergW = clamp(W * 0.48, 1.9, 5.2);
  const pergD = clamp(D * 0.34, 1.4, 3.6);
  const pergH = clamp(roomAvailY * 0.82, 1.08, Math.min(2.15, H * 0.18));
  const pergX = clamp(entCx * 0.25, -hx + parT + pergW * 0.5 + 0.15, hx - parT - pergW * 0.5 - 0.15);
  const pergZ = hz - parT - pergD * 0.5 - clamp(D * 0.06, 0.15, 0.7);
  if (pergW >= 1.5 && pergD >= 1.2) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBeveledBox(roofWood, pergX + sx * (pergW * 0.5 - 0.09), roofDeckY + pergH * 0.5, pergZ + sz * (pergD * 0.5 - 0.09), 0.12, pergH, 0.12, cWood);
      }
      // Side longitudinal beams
      addBeveledBox(roofWood, pergX, roofDeckY + pergH + 0.06, pergZ + sx * (pergD * 0.5 - 0.09), pergW + 0.24, 0.13, 0.12, shadeColor(cWood, 0.92));
    }
    const rafters = clamp(Math.round(pergW / 0.36), 5, 14);
    for (let r = 0; r < rafters; r++) {
      const rx = pergX - pergW * 0.5 + (r / (rafters - 1)) * pergW;
      addBeveledBox(roofWood, rx, roofDeckY + pergH + 0.16, pergZ, 0.075, 0.085, pergD + 0.22, shadeColor(cWood, 1.08));
    }
  }

  // HVAC condenser unit on roof pad
  const hvacX = -hx + parT + 0.72;
  const hvacZ = hz - parT - 0.65;
  if (Math.hypot(hvacX - pergX, hvacZ - pergZ) > pergW * 0.45 && W >= 6.0) {
    addBeveledBox(roofTrim, hvacX, roofDeckY + 0.08, hvacZ, 0.92, 0.16, 0.56, shadeColor(cCurb, 0.90));
    addBeveledBox(roofTrim, hvacX, roofDeckY + 0.48, hvacZ, 0.80, 0.64, 0.44, cHvac);
    roofIron.addCylinder(hvacX - 0.12, roofDeckY + 0.48, hvacZ + 0.225, 0.19, 0.19, 0.03, 12, cIron);
  }

  // Rooftop planter boxes with desert/tropical Jalisco greenery
  const rpZ = hz - parT - 0.36;
  const rpCount = clamp(Math.floor(W / 4.2), 1, 4);
  for (let p = 0; p < rpCount; p++) {
    const px = -hx + parT + 0.6 + (rpCount === 1 ? (W - parT * 2 - 1.2) * 0.5 : (p / (rpCount - 1)) * Math.max(0, W - parT * 2 - 1.2));
    addBeveledBox(roofDeck, px, roofDeckY + 0.22, rpZ, 0.72, 0.44, 0.38, cTerraPlanter);
    roofFol.addSphere(px, roofDeckY + 0.58, rpZ, 0.26, 0.22, 0.22, 6, 8, cFoliage);
  }

  // 6. ADAPTIVE DETAIL PASS: hit [targetLo, targetHi] cleanly with authentic Guadalajara architecture!
  let curTris = countSceneTris(scene.meshGroups);

  // Layer A: Classic Guadalajara terracotta barrel-tile cap rows along parapet coping & front roof strip
  if (curTris < targetGoal) {
    const tileRows = clamp(Math.round((W - 0.2) / 0.34), 6, 36);
    const stepX = (W - 0.24) / tileRows;
    for (let i = 0; i < tileRows && curTris < targetGoal; i++) {
      const tx = -hx + 0.12 + (i + 0.5) * stepX;
      // Front coping barrel tiles
      roofDeck.addCylinder(tx, parTopY + copH, hz - parT * 0.5, 0.065, 0.065, parT + 0.08, 6, shadeColor(cTile, 0.94 + (i % 3) * 0.05));
      // Rotate manually via box ridges for authentic sloped roof-edge tejas
      addBeveledBox(roofDeck, tx, parTopY + copH + 0.035, -hz + parT * 0.5, stepX * 0.62, 0.065, parT + 0.10, shadeColor(cTile, 0.92 + ((i + 1) % 3) * 0.06));
      curTris = countSceneTris(scene.meshGroups);
    }
  }

  // Layer B: Cornice dentil molding blocks tucked under all 4 roofline cornices
  if (curTris < targetGoal) {
    const dentY = roofDeckY - 0.38;
    const dentS = 0.09;
    const stepDent = 0.26;
    const nxD = clamp(Math.floor(W / stepDent), 10, 64);
    for (let i = 0; i < nxD && curTris < targetGoal; i++) {
      const dx = -hx + 0.18 + (nxD === 1 ? 0 : (i / (nxD - 1)) * (W - 0.36));
      addBeveledBox(massTrim, dx, dentY, hz + 0.065, dentS, 0.12, 0.11, shadeColor(cTrim, 1.09));
      addBeveledBox(massTrim, dx, dentY, -hz - 0.065, dentS, 0.12, 0.11, shadeColor(cTrim, 1.09));
      curTris = countSceneTris(scene.meshGroups);
    }
    const nzD = clamp(Math.floor(D / stepDent), 10, 48);
    for (let i = 0; i < nzD && curTris < targetGoal; i++) {
      const dz = -hz + 0.18 + (nzD === 1 ? 0 : (i / (nzD - 1)) * (D - 0.36));
      addBeveledBox(massTrim, hx + 0.065, dentY, dz, 0.11, 0.12, dentS, shadeColor(cTrim, 1.09));
      addBeveledBox(massTrim, -hx - 0.065, dentY, dz, 0.11, 0.12, dentS, shadeColor(cTrim, 1.09));
      curTris = countSceneTris(scene.meshGroups);
    }
  }

  // Layer C: Sculpted turned balusters along parapet cresting (or iron grille cresting)
  if (curTris < targetGoal) {
    const railY = parTopY + copH + 0.36;
    addBeveledBox(roofIron, 0, railY, hz - parT * 0.5, W - 0.16, 0.04, 0.05, cIron);
    addBeveledBox(roofIron, 0, railY, -hz + parT * 0.5, W - 0.16, 0.04, 0.05, cIron);
    addBeveledBox(roofIron, hx - parT * 0.5, railY, 0, 0.05, 0.04, D - 0.16, cIron);
    addBeveledBox(roofIron, -hx + parT * 0.5, railY, 0, 0.05, 0.04, D - 0.16, cIron);
    const balStep = 0.24;
    const bxCount = clamp(Math.floor((W - 0.3) / balStep), 8, 56);
    for (let i = 0; i < bxCount && curTris < targetGoal; i++) {
      const bx = -hx + 0.20 + (i / (bxCount - 1)) * (W - 0.40);
      roofIron.addCylinder(bx, parTopY + copH, hz - parT * 0.5, 0.024, 0.018, 0.35, 6, cIron);
      roofIron.addCylinder(bx, parTopY + copH, -hz + parT * 0.5, 0.024, 0.018, 0.35, 6, cIron);
      curTris = countSceneTris(scene.meshGroups);
    }
    const bzCount = clamp(Math.floor((D - 0.3) / balStep), 8, 48);
    for (let i = 0; i < bzCount && curTris < targetGoal; i++) {
      const bz = -hz + 0.20 + (i / (bzCount - 1)) * (D - 0.40);
      roofIron.addCylinder(hx - parT * 0.5, parTopY + copH, bz, 0.024, 0.018, 0.35, 6, cIron);
      roofIron.addCylinder(-hx + parT * 0.5, parTopY + copH, bz, 0.024, 0.018, 0.35, 6, cIron);
      curTris = countSceneTris(scene.meshGroups);
    }
  }

  // Layer D: Sidewalk running-bond adoquín stone pavers along banqueta_curb
  if (curTris < targetGoal) {
    const paverW = 0.42;
    const paverD = 0.28;
    const rows = clamp(Math.floor((curbDepth - 0.36) / (paverD + 0.06)), 1, 6);
    const cols = clamp(Math.floor((curbW - 0.28) / (paverW + 0.06)), 6, 48);
    for (let r = 0; r < rows && curTris < targetGoal; r++) {
      const pz = hz + 0.16 + r * (paverD + 0.06) + paverD * 0.5;
      if (pz + paverD * 0.5 > zBack - 0.16) break;
      const stag = (r % 2) * (paverW * 0.32);
      for (let c = 0; c < cols && curTris < targetGoal; c++) {
        const px = curbX0 + 0.22 + stag + c * (paverW + 0.06);
        if (px + paverW * 0.5 > curbX1 - 0.14) continue;
        // Skip under entrance threshold
        if (pz < hz + 0.34 && px > entLeft - 0.22 && px < entRight + 0.22) continue;
        const tone = 0.90 + (((r * 13 + c * 7 + seed) % 5) * 0.045);
        addBeveledBox(curbTrim, px, curbH + 0.008, pz, paverW, 0.016, paverD, shadeColor(cPaver, tone), { skipBottom: true });
        curTris = countSceneTris(scene.meshGroups);
      }
    }
  }

  // Layer E: Azotea terracotta barrel-tile array across walkable roof deck strips
  // Ensures every shard (including compact 4.5x4.5m 2F blocks) reaches targetLo deterministically!
  if (curTris < targetLo) {
    let rowIdx = 0;
    const innerX0 = -hx + parT + 0.14;
    const innerX1 = hx - parT - 0.14;
    const innerZ0 = -hz + parT + 0.14;
    const innerZ1 = hz - parT - 0.14;
    const spanX = Math.max(1.0, innerX1 - innerX0);
    const spanZ = Math.max(1.0, innerZ1 - innerZ0);
    const maxCols = clamp(Math.floor(spanX / 0.16), 12, 48);
    const maxRows = clamp(Math.floor(spanZ / 0.16), 12, 48);
    const tileAim = Math.min(targetHi - 200, targetLo + 240);
    while (curTris < tileAim && rowIdx < maxRows * maxCols) {
      const r = Math.floor(rowIdx / maxCols);
      const c = rowIdx % maxCols;
      const rx = innerX0 + ((c + 0.5) / maxCols) * spanX;
      const rz = innerZ0 + ((r + 0.5) / maxRows) * spanZ;
      rowIdx++;
      // Keep tiles cleanly clear of bulkhead and tinaco stand footprints
      const inBulk = Math.abs(rx - bulkX) < bulkW * 0.5 + 0.10 && Math.abs(rz - bulkZ) < bulkD * 0.5 + 0.10;
      const inTin = Math.abs(rx - tinX) < tinR * 0.85 + 0.10 && Math.abs(rz - tinZ) < tinR * 0.85 + 0.10;
      if (inBulk || inTin) continue;
      const tileW = Math.max(0.06, (spanX / maxCols) * 0.72);
      const tileD = Math.max(0.06, (spanZ / maxRows) * 0.72);
      const hVar = 0.032 + ((r + c) % 2) * 0.014;
      const tShade = 0.88 + (((r * 7 + c * 11 + seed) % 7) * 0.038);
      if (curTris + 10 <= targetHi) {
        addBeveledBox(roofDeck, rx, roofDeckY + hVar * 0.5, rz, tileW, hVar, tileD, shadeColor(cTile, tShade), { skipBottom: true });
        curTris = countSceneTris(scene.meshGroups);
      } else {
        break;
      }
    }
  }

  // Layer F: Final facade terracotta celosía slat screen safety fallback if still under targetLo
  if (curTris < targetLo) {
    let idx = 0;
    const yStart = zocaloH + 0.22;
    const ySpan = Math.max(1.2, roofDeckY - 0.55 - yStart);
    const cols = clamp(Math.floor((W - 0.6) / 0.20), 12, 48);
    const rows = clamp(Math.floor(ySpan / 0.20), 12, 44);
    const aimF = Math.min(targetHi - 120, targetLo + 180);
    while (curTris < aimF && idx < cols * rows * 2) {
      const face = idx < cols * rows ? -1 : 1;
      const k = idx % (cols * rows);
      const r = Math.floor(k / cols);
      const c = k % cols;
      idx++;
      if (curTris + 12 > targetHi) break;
      const cx = -hx + 0.30 + ((c + 0.5) / cols) * Math.max(1.0, W - 0.60);
      const cy = yStart + ((r + 0.5) / rows) * ySpan;
      if (face === -1) {
        addBeveledBox(massAccent, cx, cy, -hz - 0.025, 0.08, 0.06, 0.04, shadeColor(cAccent, 0.90 + (k % 3) * 0.05));
      } else {
        const sgn = c % 2 === 0 ? 1 : -1;
        const cz = -hz + 0.30 + ((c + 0.5) / cols) * Math.max(1.0, D - 0.60);
        addBeveledBox(massAccent, sgn * (hx + 0.025), cy, cz, 0.04, 0.06, 0.08, shadeColor(cAccent, 0.92 + (k % 3) * 0.05));
      }
      curTris = countSceneTris(scene.meshGroups);
    }
  }

  // Exact 5 named root nodes matching requiredParts
  scene.addNode({ name: "banqueta_curb", mesh: gCurb.index, isRoot: true });
  scene.addNode({ name: "building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "facade_windows", mesh: gWin.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  scene.addNode({ name: "azotea_roof", mesh: gRoof.index, isRoot: true });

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
    uiAccentHex: uiHex,
    parts: SHARD.requiredParts.slice(),
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { manifest, stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { manifest, stats } = build();
  console.log(
    "Built " + manifest.id + " (" + manifest.glbFile + "): " +
    stats.triangles + " tris, " + stats.vertices + " verts, " +
    stats.kb + " KB, minY=" + stats.bboxMin[1] + "m, maxY=" + stats.bboxMax[1] + "m"
  );
}
