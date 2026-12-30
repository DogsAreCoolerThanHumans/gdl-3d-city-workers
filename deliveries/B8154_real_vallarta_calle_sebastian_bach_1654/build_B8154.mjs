#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {
  "id": "B8154",
  "wave": 27,
  "category": "block",
  "title": "Bloque Real Vallarta Calle Sebastian Bach #1654",
  "lat": 20.668497,
  "lon": -103.426444,
  "catedralOffsetM": [
    -8207.4,
    0,
    910.4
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
    "widthX": 16.9,
    "heightY": 17.1,
    "depthZ": 12.6
  },
  "uiAccentHex": "#C87A3B",
  "paletteHexes": [
    "#EDE4D7",
    "#D49B63",
    "#524940",
    "#C46E42",
    "#F4ECE0"
  ],
  "architecturalBrief": "Centimeter-exact 5-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 578.0m from spawn). Footprint 16.9x12.6m, height 17.1m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.",
  "requiredParts": [
    "banqueta_018m_curb",
    "primary_building_mass",
    "street_facade_windows",
    "entrance_main",
    "azotea_roof_parapet"
  ],
  "deliveryDir": "deliveries/B8154_real_vallarta_calle_sebastian_bach_1654",
  "glbFile": "B8154_real_vallarta_calle_sebastian_bach_1654.glb"
};

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seedText) {
  let s = hashString(seedText) || 1337;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function warmHex(hex, fallback = "#C87A3B") {
  const clean = String(hex || "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const wr = clamp(Math.max(r, 150), 0, 255);
    const wg = clamp(Math.round(g * 0.78 + 40), 0, 255);
    const wb = clamp(Math.min(b, wr - 35), 0, 120);
    return "#" + [wr, wg, wb].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
  }
  return clean.toUpperCase();
}

function lin(hex, a = 1.0) {
  return hexToLinear(warmHex(hex), a);
}

function pickTypology(shard) {
  const text = (shard.title + " " + (shard.architecturalBrief || "")).toLowerCase();
  if (text.includes("comercial vallarta")) return "vallarta_commercial";
  if (text.includes("lazaro cardenas")) return "chapalita_corridor";
  if (text.includes("zapopan") || text.includes("patria")) return "zapopan_arbolada";
  if (text.includes("modernista") || text.includes("sebastian bach")) return "tapatia_modernista";
  return "galerias_contempo";
}

function safeBox(mb, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  if (sx < 0.008 || sy < 0.008 || sz < 0.008) return;
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function safeCyl(mb, cx, y0, cz, rB, rT, h, segs, rgba, opts = {}) {
  if (h < 0.008 || Math.max(rB, rT) < 0.006) return;
  mb.addCylinder(cx, y0, cz, Math.max(0.006, rB), Math.max(0.006, rT), h, Math.max(4, segs), rgba, opts);
}

function buildSceneWithDetail(detailLevel) {
  const rng = makeRng(SHARD.id + "|" + SHARD.title + "|" + SHARD.paletteHexes.join(","));
  const typology = pickTypology(SHARD);

  const W = Number(SHARD.dimensionsM.widthX);
  const H = Number(SHARD.dimensionsM.heightY);
  const D = Number(SHARD.dimensionsM.depthZ);

  const lotHalfW = W * 0.5;
  const lotHalfD = D * 0.5;
  const yBase = 0.18;

  const sidewalkD = clamp(D * 0.185, 1.85, 2.55);
  const rearMargin = 0.18;
  const zBack = -lotHalfD + rearMargin;
  const zFront = lotHalfD - sidewalkD;
  const bodyD = zFront - zBack;
  const bodyCenterZ = (zFront + zBack) * 0.5;
  const bodyHalfD = bodyD * 0.5;

  const sideMargin = 0.22;
  const bodyW = Math.max(6.8, W - sideMargin * 2);
  const bodyHalfW = bodyW * 0.5;

  const nStories = clamp(Math.round((H - 0.8) / 3.25), 2, 6);
  const parapetH = nStories === 2 ? 0.78 : 0.94;
  const groundH = nStories === 2 ? 3.45 : 3.60;
  const yDeck = H - parapetH;
  const upperFloors = nStories - 1;
  const upperH = (yDeck - (yBase + groundH)) / Math.max(1, upperFloors);

  const doorW = Number(clamp(bodyW * 0.29, 2.58, 3.42).toFixed(2));
  const doorHalfW = doorW * 0.5;
  const doorH = Number((nStories === 2 ? 3.22 : 3.28).toFixed(2));
  const vestHalfW = Math.min(bodyHalfW - 0.85, doorHalfW + 0.34);
  const vestDepth = clamp(bodyD * 0.24, 2.15, 3.15);
  const vestBackZ = zFront - vestDepth;

  // Style variations derived deterministically
  const hasArchedTop = typology === "zapopan_arbolada" || (typology === "tapatia_modernista" && rng() < 0.45);
  const hasAwning = typology === "vallarta_commercial" || (typology === "chapalita_corridor" && rng() < 0.65);
  const hasCelosia = typology === "tapatia_modernista" || typology === "galerias_contempo" || rng() < 0.45;
  const balconyMode = typology === "galerias_contempo"
    ? (rng() < 0.5 ? "glass_herreria" : "cantilever_rail")
    : typology === "tapatia_modernista"
      ? (rng() < 0.5 ? "recessed_loggia" : "cantilever_rail")
      : typology === "vallarta_commercial"
        ? "cantilever_rail"
        : typology === "chapalita_corridor"
          ? (rng() < 0.5 ? "cantilever_rail" : "glass_herreria")
          : "juliet_iron";
  const canopyMode = typology === "vallarta_commercial"
    ? "flat_slab"
    : typology === "zapopan_arbolada"
      ? "corbel_stone"
      : (rng() < 0.5 ? "louver_pergola" : "flat_slab");

  const pal = (SHARD.paletteHexes || []).map((c) => warmHex(c));
  const pStucco = lin(pal[0] || "#EFE7DB");
  const pAccent = lin(pal[1] || "#C98548");
  const pDark = lin(pal[2] || "#4E463E");
  const pTerra = lin(pal[3] || "#B46B3C");
  const pTrim = lin(pal[4] || "#F4ECE0");
  const pAccentUi = lin(SHARD.uiAccentHex || "#D8914E");

  const cConcrete = lin("#9B9082");
  const cConcreteAlt = lin("#A79C8D");
  const cCurb = lin("#685E53");
  const cTactile = lin("#C88A3B");
  const cIron = lin("#2E2822");
  const cBrass = lin("#B5894C");
  const cGlass = lin("#3B332B");
  const cLitGlass = lin("#D99B52");
  const cWood = lin("#5E3D26");
  const cWoodLight = lin("#875A39");
  const cRoof = lin("#8F412B");
  const cRoofDark = lin("#763423");
  const cTinaco = rng() < 0.55 ? lin("#262320") : lin("#8D7A65");
  const cSolarFrame = lin("#4A423A");
  const cSolarTank = lin("#A3927F");
  const cSolarTube = lin("#2B2521");
  const cFoliage = lin(rng() < 0.5 ? "#2D6A4F" : "#406238");
  const cFoliageAlt = lin("#556E3E");
  const cSoil = lin("#3E2E21");
  const cPlinth = shadeColor(pDark, 1.08);
  const cWallSoft = shadeColor(pStucco, 0.96);
  const cStuccoWarm = shadeColor(pStucco, 0.92 + rng() * 0.06);

  const builder = new GltfSceneBuilder("GDL_" + SHARD.id);

  const matStucco = builder.addMaterial("GDL_Stucco", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const matStone = builder.addMaterial("GDL_Cantera", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const matMetal = builder.addMaterial("GDL_Herreria", { roughnessFactor: 0.44, metallicFactor: 0.72 });
  const matWood = builder.addMaterial("GDL_Wood", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const matGlass = builder.addMaterial("GDL_WarmGlass", { roughnessFactor: 0.16, metallicFactor: 0.25 });
  const matEmissive = builder.addMaterial("GDL_AmberGlow", {
    roughnessFactor: 0.28,
    metallicFactor: 0.05,
    emissiveFactor: [0.65, 0.36, 0.11],
  });
  const matRoof = builder.addMaterial("GDL_AzoteaImper", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const matFoliage = builder.addMaterial("GDL_Foliage", { roughnessFactor: 0.86, metallicFactor: 0.0 });

  // =========================================================================
  // 1. banqueta_018m_curb
  // =========================================================================
  const gBanq = builder.createMeshGroup("banqueta_018m_curb");
  const mBanqConc = gBanq.addPrimitive(matStone, "banq_concrete");
  const mBanqMetal = gBanq.addPrimitive(matMetal, "banq_metal");
  const mBanqPlant = gBanq.addPrimitive(matFoliage, "banq_foliage");

  // Main continuous lot base resting strictly at Y = 0.0000
  const backPadD = bodyD + rearMargin;
  safeBox(mBanqConc, 0, yBase * 0.5, zFront - backPadD * 0.5, W, yBase, backPadD, shadeColor(cConcrete, 0.92), { skipBottom: true });

  // Subdivided sidewalk slab tiles along +Z
  const slabCols = Math.max(4, Math.round(W / 2.2) + (detailLevel >= 2 ? 2 : 0));
  const slabRows = detailLevel >= 2 ? 2 : 1;
  const slabW = (W - 0.12) / slabCols;
  const swCoreD = Math.max(0.5, sidewalkD - 0.24);
  const slabD = swCoreD / slabRows;
  for (let r = 0; r < slabRows; r++) {
    const cz = zFront + 0.02 + (r + 0.5) * slabD;
    for (let c = 0; c < slabCols; c++) {
      const cx = -W * 0.5 + 0.06 + (c + 0.5) * slabW;
      const tone = (r + c) % 2 === 0 ? cConcrete : cConcreteAlt;
      safeBox(mBanqConc, cx, yBase * 0.5, cz, slabW - 0.02, yBase, slabD - 0.02, shadeColor(tone, 0.95 + rng() * 0.08), { skipBottom: true });
    }
  }

  // Beveled front curb stones along +Z edge (y = 0.0 -> 0.18)
  const curbZ = lotHalfD - 0.11;
  const curbCount = Math.max(5, Math.round(W / 1.55) + (detailLevel >= 2 ? 2 : 0));
  const curbUnitW = W / curbCount;
  for (let i = 0; i < curbCount; i++) {
    const cx = -lotHalfW + (i + 0.5) * curbUnitW;
    safeBox(mBanqConc, cx, yBase * 0.5, curbZ - 0.015, curbUnitW - 0.018, yBase, 0.19, shadeColor(cCurb, 0.94 + (i % 3) * 0.04), { skipBottom: true });
    // Upper chamfer lip
    safeBox(mBanqConc, cx, yBase - 0.022, curbZ + 0.045, curbUnitW - 0.024, 0.044, 0.09, shadeColor(cCurb, 1.08), { skipBottom: true });
  }

  // Tactile podotactil ochre warning strip near front curb
  const tacCount = Math.max(6, Math.round(W / 1.15) + (detailLevel >= 2 ? 3 : 0));
  const tacStep = (W - 0.4) / tacCount;
  for (let i = 0; i < tacCount; i++) {
    const tx = -lotHalfW + 0.2 + (i + 0.5) * tacStep;
    safeBox(mBanqConc, tx, yBase + 0.010, curbZ - 0.26, Math.min(0.68, tacStep * 0.84), 0.020, 0.26, shadeColor(cTactile, 0.94 + (i % 2) * 0.08), { skipBottom: true });
    // Subtle raised tactile ribs
    if (detailLevel >= 1 && i % 2 === 0) {
      safeBox(mBanqConc, tx, yBase + 0.025, curbZ - 0.26, Math.min(0.46, tacStep * 0.62), 0.014, 0.12, shadeColor(cTactile, 1.12), { skipBottom: true });
    }
  }

  // Sidewalk curb return skirts at X = ±lotHalfW
  safeBox(mBanqConc, -lotHalfW + 0.05, yBase * 0.5, zFront + sidewalkD * 0.5, 0.10, yBase, sidewalkD, cCurb, { skipBottom: true });
  safeBox(mBanqConc, lotHalfW - 0.05, yBase * 0.5, zFront + sidewalkD * 0.5, 0.10, yBase, sidewalkD, cCurb, { skipBottom: true });

  // Storm drain grate near curb right end (clear of entrance walkway)
  const drainX = lotHalfW - 1.15;
  const drainZ = curbZ - 0.12;
  safeBox(mBanqMetal, drainX, yBase + 0.012, drainZ, 0.78, 0.024, 0.36, shadeColor(cIron, 1.15), { skipBottom: true });
  const grateBars = 4 + (detailLevel >= 2 ? 2 : 0);
  for (let b = 0; b < grateBars; b++) {
    const bx = drainX - 0.28 + (b / Math.max(1, grateBars - 1)) * 0.56;
    safeBox(mBanqMetal, bx, yBase + 0.026, drainZ, 0.032, 0.018, 0.28, shadeColor(cIron, 0.85), { skipBottom: true });
  }

  // Sidewalk bollards flanking curb outside entrance walkway
  const bollardOffsets = [];
  if (lotHalfW > doorHalfW + 1.1) {
    bollardOffsets.push(-lotHalfW + 0.65, lotHalfW - 0.65);
    if (W > 14.0 && detailLevel >= 1) bollardOffsets.push(-doorHalfW - 1.15, doorHalfW + 1.15);
  }
  for (const bx of bollardOffsets) {
    safeCyl(mBanqMetal, bx, yBase, curbZ - 0.22, 0.095, 0.085, 0.12, 6, shadeColor(cIron, 1.1));
    safeCyl(mBanqMetal, bx, yBase + 0.12, curbZ - 0.22, 0.068, 0.064, 0.66, 6, cIron);
    safeCyl(mBanqMetal, bx, yBase + 0.78, curbZ - 0.22, 0.074, 0.042, 0.09, 6, cBrass);
  }

  // Low cantera sidewalk planter boxes flanking front wall (never blocking entrance_main)
  const planterSpace = bodyHalfW - doorHalfW - 0.55;
  if (planterSpace >= 1.15) {
    for (const side of [-1, 1]) {
      const pW = clamp(planterSpace * 0.56, 0.85, 1.85);
      const px = side * (doorHalfW + 0.52 + pW * 0.5);
      const pz = zFront + 0.38;
      // Planter curb & soil
      safeBox(mBanqConc, px, yBase + 0.22, pz, pW, 0.44, 0.56, pTerra, { skipBottom: true });
      safeBox(mBanqConc, px, yBase + 0.46, pz, pW + 0.08, 0.06, 0.64, pTrim);
      safeBox(mBanqConc, px, yBase + 0.44, pz, pW - 0.12, 0.04, 0.44, cSoil, { skipBottom: true });
      const shrubCount = clamp(Math.round(pW / 0.62) + (detailLevel >= 2 ? 2 : 0), 2, 4);
      for (let s = 0; s < shrubCount; s++) {
        const sx = px - (pW - 0.35) * 0.5 + (shrubCount === 1 ? 0 : (s / (shrubCount - 1)) * (pW - 0.35));
        const sr = 0.17 + (s % 2) * 0.05;
        mBanqPlant.addSphere(sx, yBase + 0.58 + (s % 2) * 0.06, pz + (s % 2 === 0 ? -0.04 : 0.05), sr, sr * 0.92, sr, 4, 6, s % 2 === 0 ? cFoliage : cFoliageAlt);
      }
    }
  }

  builder.addNode({ name: "banqueta_018m_curb", mesh: gBanq.index, isRoot: true });

  // =========================================================================
  // 2. primary_building_mass
  // =========================================================================
  const gMass = builder.createMeshGroup("primary_building_mass");
  const mMassStucco = gMass.addPrimitive(matStucco, "mass_stucco");
  const mMassStone = gMass.addPrimitive(matStone, "mass_cantera");
  const mMassMetal = gMass.addPrimitive(matMetal, "mass_metal");

  // Ground floor shell: split around the open recessed vestibule so NOTHING blocks entrance_main!
  const rearGroundD = vestBackZ - zBack;
  safeBox(mMassStucco, 0, yBase + groundH * 0.5, zBack + rearGroundD * 0.5, bodyW, groundH, rearGroundD, cStuccoWarm);

  const leftWingW = bodyHalfW - vestHalfW;
  if (leftWingW > 0.2) {
    safeBox(mMassStucco, -vestHalfW - leftWingW * 0.5, yBase + groundH * 0.5, vestBackZ + vestDepth * 0.5, leftWingW, groundH, vestDepth, cStuccoWarm);
    safeBox(mMassStucco, vestHalfW + leftWingW * 0.5, yBase + groundH * 0.5, vestBackZ + vestDepth * 0.5, leftWingW, groundH, vestDepth, cStuccoWarm);
  }

  // Front facade ground-floor piers closing space between vestHalfW and doorHalfW + header above doorway
  const innerPierW = vestHalfW - doorHalfW;
  if (innerPierW > 0.05) {
    safeBox(mMassStucco, -doorHalfW - innerPierW * 0.5, yBase + groundH * 0.5, zFront - 0.16, innerPierW, groundH, 0.32, cStuccoWarm);
    safeBox(mMassStucco, doorHalfW + innerPierW * 0.5, yBase + groundH * 0.5, zFront - 0.16, innerPierW, groundH, 0.32, cStuccoWarm);
  }
  const headerH = groundH - doorH;
  if (headerH > 0.08) {
    safeBox(mMassStucco, 0, yBase + doorH + headerH * 0.5, vestBackZ + vestDepth * 0.5, vestHalfW * 2, headerH, vestDepth, cStuccoWarm);
  }

  // Upper stories main stucco core (yBase + groundH .. yDeck)
  const upperTotalH = yDeck - (yBase + groundH);
  safeBox(mMassStucco, 0, yBase + groundH + upperTotalH * 0.5, bodyCenterZ, bodyW, upperTotalH, bodyD, pStucco);

  // Subtle upper-floor accent band panels across center bay or flanking bays
  for (let f = 1; f < nStories; f++) {
    const fy = yBase + groundH + (f - 1) * upperH;
    const panelColor = f % 2 === 1 ? shadeColor(pAccent, 0.88) : shadeColor(cWallSoft, 0.96);
    if (typology === "galerias_contempo" || typology === "chapalita_corridor") {
      safeBox(mMassStucco, 0, fy + upperH * 0.5, zFront + 0.03, doorW + 0.72, upperH - 0.24, 0.08, panelColor);
    }
  }

  // Ground-floor cantera plinth dado band (split around entrance_main!)
  const plinthH = 0.76;
  const sideWingFrontW = bodyHalfW - doorHalfW;
  for (const side of [-1, 1]) {
    const wx = side * (doorHalfW + sideWingFrontW * 0.5);
    safeBox(mMassStone, wx, yBase + plinthH * 0.5, zFront + 0.04, sideWingFrontW + 0.04, plinthH, 0.14, cPlinth);
    safeBox(mMassStone, wx, yBase + plinthH + 0.04, zFront + 0.06, sideWingFrontW + 0.06, 0.08, 0.18, shadeColor(pTrim, 0.92));
  }
  // Side and rear plinth bands
  for (const side of [-1, 1]) {
    safeBox(mMassStone, side * (bodyHalfW + 0.03), yBase + plinthH * 0.5, bodyCenterZ, 0.12, plinthH, bodyD + 0.04, cPlinth);
    safeBox(mMassStone, side * (bodyHalfW + 0.05), yBase + plinthH + 0.04, bodyCenterZ, 0.15, 0.08, bodyD + 0.06, shadeColor(pTrim, 0.92));
  }
  safeBox(mMassStone, 0, yBase + plinthH * 0.5, zBack - 0.03, bodyW + 0.08, plinthH, 0.12, cPlinth);

  // Horizontal stringcourse moldings at each floor slab level
  for (let f = 1; f <= nStories; f++) {
    const yLedge = f === 1 ? yBase + groundH : yBase + groundH + (f - 1) * upperH;
    const isTop = f === nStories;
    const proj = isTop ? 0.24 : 0.13;
    const ledgeH = isTop ? 0.28 : 0.16;
    mMassStone.addCorniceProfile(
      0,
      yLedge - ledgeH * 0.65,
      bodyCenterZ,
      bodyW,
      proj,
      null,
      shadeColor(pTrim, isTop ? 1.02 : 0.96),
      { height: ledgeH, wrapRect: [bodyW + 0.04, bodyD + 0.04] }
    );
  }

  // Vertical pilasters along front elevation (always framing corners & entrance bay)
  const pilXs = [-bodyHalfW + 0.18, -doorHalfW - 0.28, doorHalfW + 0.28, bodyHalfW - 0.18];
  if (bodyW >= 14.5) {
    pilXs.push(-bodyHalfW * 0.58, bodyHalfW * 0.58);
  }
  for (const px of pilXs) {
    const pw = Math.abs(px) > bodyHalfW - 0.5 ? 0.36 : 0.28;
    safeBox(mMassStone, px, yBase + (yDeck - yBase) * 0.5, zFront + 0.06, pw, yDeck - yBase, 0.14, shadeColor(pTrim, 0.93));
    // Pilaster base & capital
    safeBox(mMassStone, px, yBase + 0.24, zFront + 0.09, pw + 0.10, 0.48, 0.18, cPlinth);
    safeBox(mMassStone, px, yDeck - 0.16, zFront + 0.11, pw + 0.12, 0.22, 0.22, pTrim);
  }

  // Rusticated corner quoins on vertical edges
  const quoinH = 0.52;
  const quoinStep = nStories >= 5 ? 1.75 : nStories === 4 ? 1.45 : 1.05;
  const quoinCount = Math.max(4, Math.floor((yDeck - yBase - 0.6) / quoinStep) + (detailLevel >= 2 ? 2 : 0));
  const quoinZSet = (nStories >= 4 && detailLevel < 2) ? [1] : [-1, 1];
  for (let qi = 0; qi < quoinCount; qi++) {
    const qy = yBase + 0.92 + qi * ((yDeck - yBase - 1.3) / Math.max(1, quoinCount - 1));
    const wide = qi % 2 === 0;
    const qw = wide ? 0.46 : 0.30;
    const qd = wide ? 0.30 : 0.46;
    for (const sx of [-1, 1]) {
      for (const sz of quoinZSet) {
        const qx = sx * (bodyHalfW - qw * 0.42);
        const qz = sz > 0 ? zFront - qd * 0.42 : zBack + qd * 0.42;
        safeBox(mMassStone, qx, qy, qz, qw + 0.12, quoinH, qd + 0.12, shadeColor(pAccent, 0.90 + (qi % 2) * 0.06));
      }
    }
  }

  // Side & rear structural pilasters for finished 360-degree massing
  const sidePilCount = Math.max(2, Math.round(bodyD / 4.8));
  for (let i = 1; i < sidePilCount; i++) {
    const pz = zBack + (i / sidePilCount) * bodyD;
    for (const side of [-1, 1]) {
      safeBox(mMassStone, side * (bodyHalfW + 0.04), yBase + (yDeck - yBase) * 0.5, pz, 0.12, yDeck - yBase, 0.28, shadeColor(pTrim, 0.90));
    }
  }
  const rearPilCount = Math.max(2, Math.round(bodyW / 5.2));
  for (let i = 1; i < rearPilCount; i++) {
    const px = -bodyHalfW + (i / rearPilCount) * bodyW;
    safeBox(mMassStone, px, yBase + (yDeck - yBase) * 0.5, zBack - 0.04, 0.28, yDeck - yBase, 0.12, shadeColor(pTrim, 0.88));
  }

  // External rainwater downspouts at front-left/back-right corners
  for (const [dx, dz] of [[-bodyHalfW + 0.08, zFront + 0.12], [bodyHalfW - 0.08, zBack - 0.10]]) {
    safeCyl(mMassMetal, dx, yBase + 0.15, dz, 0.048, 0.048, yDeck - yBase - 0.15, 7, cIron);
    const clipCount = Math.max(3, nStories + 1);
    for (let k = 0; k < clipCount; k++) {
      const cy = yBase + 0.9 + (k / Math.max(1, clipCount - 1)) * (yDeck - yBase - 1.3);
      safeBox(mMassMetal, dx, cy, dz + (dz > 0 ? -0.05 : 0.05), 0.14, 0.06, 0.14, cBrass);
    }
  }

  builder.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });

  // =========================================================================
  // 3. street_facade_windows
  // =========================================================================
  const gWin = builder.createMeshGroup("street_facade_windows");
  const mWinStone = gWin.addPrimitive(matStone, "win_cantera");
  const mWinMetal = gWin.addPrimitive(matMetal, "win_herreria");
  const mWinWood = gWin.addPrimitive(matWood, "win_wood");
  const mWinGlass = gWin.addPrimitive(matGlass, "win_glass");
  const mWinLit = gWin.addPrimitive(matEmissive, "win_amber_lit");
  const mWinPlant = gWin.addPrimitive(matFoliage, "win_plants");

  function drawWindowUnit(cx, ySill, zPlane, w, h, opts = {}) {
    const faceZ = opts.faceZ ?? 1; // +1 front (+Z), -1 rear (-Z)
    const isLit = Boolean(opts.lit);
    const glassMat = isLit ? mWinLit : mWinGlass;
    const glassCol = isLit ? cLitGlass : cGlass;
    const arched = Boolean(opts.arched);
    const hasShutters = Boolean(opts.shutters);
    const mullions = opts.mullions ?? 1;

    // Recessed backing pane
    safeBox(glassMat, cx, ySill + h * 0.5, zPlane + faceZ * 0.015, w - 0.14, h - 0.14, 0.04, shadeColor(glassCol, 0.92 + rng() * 0.14));

    // Deep cantera perimeter casing
    const frameD = opts.frameD ?? 0.16;
    safeBox(mWinStone, cx - w * 0.5 + 0.05, ySill + h * 0.5, zPlane + faceZ * frameD * 0.4, 0.11, h, frameD, pTrim);
    safeBox(mWinStone, cx + w * 0.5 - 0.05, ySill + h * 0.5, zPlane + faceZ * frameD * 0.4, 0.11, h, frameD, pTrim);
    safeBox(mWinStone, cx, ySill + 0.02, zPlane + faceZ * (frameD * 0.58), w + 0.18, 0.11, frameD + 0.10, shadeColor(pTrim, 0.94));
    // Under-sill corbels
    if (opts.corbels) {
      safeBox(mWinStone, cx - w * 0.36, ySill - 0.09, zPlane + faceZ * 0.10, 0.12, 0.14, 0.16, shadeColor(pTrim, 0.88));
      safeBox(mWinStone, cx + w * 0.36, ySill - 0.09, zPlane + faceZ * 0.10, 0.12, 0.14, 0.16, shadeColor(pTrim, 0.88));
    }
    // Lintel or arched hood
    if (arched) {
      mWinStone.addArch(cx, ySill + h - 0.42, zPlane + faceZ * 0.07, w + 0.16, 0.52, frameD + 0.04, 0.14, 8, pTrim, { keystone: true, spandrel: false });
    } else {
      safeBox(mWinStone, cx, ySill + h + 0.06, zPlane + faceZ * (frameD * 0.52), w + 0.20, 0.14, frameD + 0.06, pTrim);
    }

    // Inner metallic/bronze sash mullions
    for (let m = 1; m <= mullions; m++) {
      const mx = cx - (w - 0.22) * 0.5 + (m / (mullions + 1)) * (w - 0.22);
      safeBox(mWinMetal, mx, ySill + h * 0.5, zPlane + faceZ * 0.055, 0.045, h - 0.16, 0.06, cIron);
    }
    safeBox(mWinMetal, cx, ySill + h * 0.62, zPlane + faceZ * 0.055, w - 0.18, 0.045, 0.06, cIron);
    if (h > 1.85) {
      safeBox(mWinMetal, cx, ySill + h * 0.30, zPlane + faceZ * 0.055, w - 0.18, 0.04, 0.055, cIron);
    }

    // Louvered wood shutters flanking window
    if (hasShutters) {
      const sw = clamp(w * 0.24, 0.24, 0.40);
      for (const side of [-1, 1]) {
        const sx = cx + side * (w * 0.5 + sw * 0.5 + 0.04);
        safeBox(mWinWood, sx, ySill + h * 0.5, zPlane + faceZ * 0.07, sw, h - 0.08, 0.055, cWood);
        const slatCount = nStories >= 5 && W >= 14.5 && detailLevel === 0 ? 0 : (nStories >= 4 && detailLevel < 2 ? 3 : Math.max(4, Math.min(7, Math.round(h / 0.34) + detailLevel)));
        for (let k = 0; k < slatCount; k++) {
          const ly = ySill + 0.18 + (k / Math.max(1, slatCount - 1)) * (h - 0.36);
          safeBox(mWinWood, sx, ly, zPlane + faceZ * 0.105, sw - 0.06, 0.036, 0.038, shadeColor(cWoodLight, 0.92));
        }
      }
    }
  }

  function drawBalcony(cx, yFloor, w, depth, mode, showPlanter) {
    const zOut = zFront + depth;
    const slabH = 0.16;
    // Slab & stepped support brackets
    safeBox(mWinStone, cx, yFloor + slabH * 0.5, zFront + depth * 0.5, w, slabH, depth + 0.08, pTrim);
    const nBrackets = (w > 2.4 && nStories <= 3) ? 3 : 2;
    for (let bi = 0; bi < nBrackets; bi++) {
      const bx = cx - (w * 0.36) + (bi / Math.max(1, nBrackets - 1)) * (w * 0.72);
      safeBox(mWinStone, bx, yFloor - 0.13, zFront + depth * 0.38, 0.16, 0.26, depth * 0.68, shadeColor(pTrim, 0.88));
      if (nStories <= 3 || detailLevel >= 2) {
        safeBox(mWinStone, bx, yFloor - 0.28, zFront + depth * 0.22, 0.14, 0.14, depth * 0.40, shadeColor(pTrim, 0.80));
      }
    }

    const railY = yFloor + slabH + 0.94;
    // Top & bottom wrought-iron rails
    safeBox(mWinMetal, cx, railY, zOut - 0.04, w - 0.06, 0.055, 0.065, cIron);
    safeBox(mWinMetal, cx, yFloor + slabH + 0.10, zOut - 0.04, w - 0.08, 0.04, 0.045, cIron);
    if (nStories <= 4 || detailLevel >= 2) {
      safeBox(mWinMetal, cx, railY - 0.16, zOut - 0.04, w - 0.08, 0.032, 0.04, cBrass);
    }

    const isDenseTall = nStories >= 5 && W >= 14.5 && detailLevel === 0;
    for (const side of [-1, 1]) {
      const px = cx + side * (w * 0.5 - 0.05);
      safeBox(mWinMetal, px, railY, zFront + depth * 0.5, 0.055, 0.055, depth - 0.04, cIron);
      safeBox(mWinMetal, px, yFloor + slabH + 0.10, zFront + depth * 0.5, 0.04, 0.04, depth - 0.04, cIron);
      safeBox(mWinMetal, px, yFloor + slabH + 0.48, zOut - 0.04, 0.065, 0.98, 0.065, cIron);
      if (!isDenseTall) {
        safeBox(mWinMetal, px, railY + 0.055, zOut - 0.04, 0.085, 0.045, 0.085, cBrass);
      }
      // Side spindles
      const sideBars = isDenseTall ? 0 : (nStories >= 4 && detailLevel < 2 ? 1 : Math.max(2, Math.round(depth / 0.28) + (detailLevel >= 2 ? 1 : 0)));
      for (let sb = 1; sb <= sideBars; sb++) {
        const bz = zFront + (sb / (sideBars + 1)) * (depth - 0.08);
        safeBox(mWinMetal, px, yFloor + slabH + 0.48, bz, 0.028, 0.86, 0.028, cIron);
      }
    }

    if (mode === "glass_herreria") {
      safeBox(mWinGlass, cx, yFloor + slabH + 0.48, zOut - 0.04, w - 0.22, 0.72, 0.028, shadeColor(cGlass, 1.15));
      const posts = nStories >= 5 && detailLevel < 2 ? 2 : Math.max(3, Math.round(w / 0.72) + (detailLevel >= 2 ? 1 : 0));
      for (let i = 1; i < posts; i++) {
        const px = cx - w * 0.5 + (i / posts) * w;
        safeBox(mWinMetal, px, yFloor + slabH + 0.48, zOut - 0.04, 0.036, 0.88, 0.042, cIron);
      }
    } else {
      const cap = nStories <= 2 ? 10 : nStories === 3 ? 8 : nStories === 4 ? 5 : (isDenseTall ? 3 : 4);
      const spindleCount = clamp(Math.round(w / 0.26) + detailLevel * 2, isDenseTall ? 3 : 4, cap + detailLevel * 3);
      for (let i = 0; i < spindleCount; i++) {
        const bx = cx - (w * 0.5 - 0.16) + (i / Math.max(1, spindleCount - 1)) * (w - 0.32);
        safeBox(mWinMetal, bx, yFloor + slabH + 0.48, zOut - 0.04, 0.028, 0.86, 0.028, cIron);
        if (i % 3 === 1 && detailLevel >= 2) {
          safeBox(mWinMetal, bx, yFloor + slabH + 0.66, zOut - 0.04, 0.075, 0.075, 0.032, cBrass);
        }
      }
    }

    // Optional terracotta flower box along balcony rail
    if (showPlanter) {
      const pw = Math.min(w * 0.62, 1.25);
      safeBox(mWinStone, cx, yFloor + slabH + 0.22, zOut - 0.18, pw, 0.24, 0.24, pTerra);
      const blossoms = nStories >= 4 && detailLevel < 2 ? 2 : 3;
      for (let b = 0; b < blossoms; b++) {
        const bx = cx - (pw * 0.32) + (blossoms === 1 ? 0 : (b / (blossoms - 1)) * (pw * 0.64));
        mWinPlant.addSphere(bx, yFloor + slabH + 0.40 + (b % 2) * 0.04, zOut - 0.18, 0.13, 0.10, 0.11, 4, 6, b % 2 === 0 ? cFoliage : cFoliageAlt);
      }
    }
  }

  // Ground-floor flanking storefronts/windows + optional commercial awnings
  const gWingW = bodyHalfW - doorHalfW - 0.42;
  const gBaysPerSide = gWingW >= 5.2 ? 2 : 1;
  for (const side of [-1, 1]) {
    const startX = side < 0 ? -bodyHalfW + 0.38 : doorHalfW + 0.36;
    const bayStep = gWingW / gBaysPerSide;
    for (let bi = 0; bi < gBaysPerSide; bi++) {
      const cx = startX + (bi + 0.5) * bayStep;
      const ww = clamp(bayStep * 0.70, 1.15, 2.35);
      const wh = typology === "vallarta_commercial" ? 2.25 : 1.75;
      const ySill = typology === "vallarta_commercial" ? yBase + 0.68 : yBase + 1.05;
      drawWindowUnit(cx, ySill, zFront, ww, wh, {
        lit: rng() < 0.42,
        mullions: ww > 1.7 ? 2 : 1,
        shutters: !hasAwning && ww < 1.8 && rng() < 0.6,
        corbels: true,
        arched: hasArchedTop && typology !== "vallarta_commercial",
      });
      if (hasAwning) {
        // Sloped warm fabric/terracotta awning above commercial bay
        const ay = ySill + wh + 0.18;
        safeBox(mWinWood, cx, ay + 0.16, zFront + 0.12, ww + 0.24, 0.08, 0.16, cIron);
        const awL = cx - ww * 0.5 - 0.10;
        const awR = cx + ww * 0.5 + 0.10;
        // Top slope (+Y/+Z outward)
        mWinStone.addFlatQuad(
          [awL, ay - 0.28, zFront + 0.88],
          [awR, ay - 0.28, zFront + 0.88],
          [awR, ay + 0.16, zFront + 0.06],
          [awL, ay + 0.16, zFront + 0.06],
          pTerra
        );
        // Underside slope (-Y/-Z)
        mWinStone.addFlatQuad(
          [awL, ay + 0.12, zFront + 0.06],
          [awR, ay + 0.12, zFront + 0.06],
          [awR, ay - 0.30, zFront + 0.88],
          [awL, ay - 0.30, zFront + 0.88],
          shadeColor(pTerra, 0.72)
        );
        // Front valance (+Z outward)
        mWinStone.addFlatQuad(
          [awL, ay - 0.42, zFront + 0.88],
          [awR, ay - 0.42, zFront + 0.88],
          [awR, ay - 0.28, zFront + 0.88],
          [awL, ay - 0.28, zFront + 0.88],
          pAccentUi
        );
        // Side triangles
        mWinStone.addFlatQuad(
          [awR, ay - 0.28, zFront + 0.88],
          [awR, ay - 0.42, zFront + 0.88],
          [awR, ay + 0.16, zFront + 0.06],
          [awR, ay + 0.16, zFront + 0.06],
          shadeColor(pTerra, 0.86)
        );
        mWinStone.addFlatQuad(
          [awL, ay - 0.42, zFront + 0.88],
          [awL, ay - 0.28, zFront + 0.88],
          [awL, ay + 0.16, zFront + 0.06],
          [awL, ay + 0.16, zFront + 0.06],
          shadeColor(pTerra, 0.86)
        );
        // Side awning supports
        for (const as of [-1, 1]) {
          safeBox(mWinMetal, cx + as * (ww * 0.48), ay - 0.10, zFront + 0.44, 0.036, 0.04, 0.82, cIron);
        }
      }
    }
  }

  // Upper-floor front facade bays (always aligned symmetrically around center X = 0)
  const sideUpperCount = Math.max(1, Math.min(2, Math.floor((bodyHalfW - doorHalfW - 0.25) / 2.25)));
  const totalFrontBays = 1 + sideUpperCount * 2;
  const sideSpan = bodyHalfW - doorHalfW - 0.30;
  const upperBayCenters = [0];
  for (let side of [-1, 1]) {
    const startX = side < 0 ? -bodyHalfW + 0.30 : doorHalfW + 0.26;
    const step = sideSpan / sideUpperCount;
    for (let i = 0; i < sideUpperCount; i++) {
      upperBayCenters.push(startX + (i + 0.5) * step);
    }
  }

  for (let f = 1; f < nStories; f++) {
    const yFloor = yBase + groundH + (f - 1) * upperH;
    for (let bi = 0; bi < upperBayCenters.length; bi++) {
      const cx = upperBayCenters[bi];
      const isCenter = Math.abs(cx) < 0.05;
      const bw = isCenter ? clamp(doorW * 0.72, 1.55, 2.35) : clamp((sideSpan / sideUpperCount) * 0.62, 1.15, 2.05);
      const isDoorBalcony = isCenter || (balconyMode !== "juliet_iron" && (f + bi) % 2 === 0);
      const wh = isDoorBalcony ? Math.min(2.18, upperH - 0.68) : Math.min(1.62, upperH - 1.10);
      const ySill = isDoorBalcony ? yFloor + 0.14 : yFloor + 0.90;

      drawWindowUnit(cx, ySill, zFront, bw, wh, {
        lit: rng() < 0.30,
        arched: hasArchedTop && f === nStories - 1,
        shutters: !isCenter && !hasCelosia && rng() < 0.52,
        mullions: (nStories >= 5 && W >= 14.5 && !isCenter) ? 0 : (bw > 1.75 ? 2 : 1),
        corbels: !isDoorBalcony && !(nStories >= 5 && W >= 14.5),
      });

      if (isDoorBalcony) {
        const bDepth = balconyMode === "recessed_loggia" ? 0.58 : (isCenter ? 0.88 : 0.70);
        const bW = bw + (isCenter ? 0.62 : 0.36);
        const showBalconyPlanter = nStories >= 5 && W >= 14.5
          ? (isCenter && f % 2 === 1)
          : rng() < (nStories >= 5 ? 0.25 : nStories === 4 ? 0.35 : 0.60);
        drawBalcony(cx, yFloor - 0.04, bW, bDepth, balconyMode, showBalconyPlanter);
      } else if (hasCelosia && bi === 1 && f <= nStories - 1) {
        // Decorative terracotta celosia breeze-block screen accent beside stairwell/window
        const celX = cx + (cx < 0 ? -bw * 0.5 - 0.28 : bw * 0.5 + 0.28);
        if (Math.abs(celX) < bodyHalfW - 0.32) {
          const rows = nStories >= 4 && detailLevel < 2 ? 3 : 4 + (detailLevel >= 2 ? 1 : 0);
          for (let r = 0; r < rows; r++) {
            const ry = ySill + 0.18 + (r / Math.max(1, rows - 1)) * (wh - 0.36);
            safeBox(mWinStone, celX, ry, zFront + 0.08, 0.34, 0.06, 0.14, pTerra);
          }
          safeBox(mWinStone, celX - 0.16, ySill + wh * 0.5, zFront + 0.08, 0.05, wh, 0.14, pTerra);
          safeBox(mWinStone, celX + 0.16, ySill + wh * 0.5, zFront + 0.08, 0.05, wh, 0.14, pTerra);
        }
      }
    }
  }

  // Side elevation compact windows (finished 360-degree view)
  const sideWinCols = nStories >= 5 && detailLevel < 2 ? 1 : Math.max(2, Math.min(3, Math.round(bodyD / 6.2)));
  for (let f = 1; f < nStories; f++) {
    const yFloor = yBase + groundH + (f - 1) * upperH;
    for (let c = 0; c < sideWinCols; c++) {
      const wz = zBack + ((c + 0.5) / sideWinCols) * bodyD;
      for (const side of [-1, 1]) {
        const wx = side * bodyHalfW;
        const ww = 1.05;
        const wh = 1.32;
        const ys = yFloor + 0.96;
        safeBox(mWinGlass, wx + side * 0.02, ys + wh * 0.5, wz, 0.04, wh - 0.12, ww - 0.12, rng() < 0.25 ? cLitGlass : cGlass);
        safeBox(mWinStone, wx + side * 0.06, ys - 0.02, wz, 0.14, 0.10, ww + 0.14, pTrim);
        safeBox(mWinStone, wx + side * 0.06, ys + wh + 0.04, wz, 0.14, 0.10, ww + 0.14, pTrim);
        safeBox(mWinMetal, wx + side * 0.045, ys + wh * 0.5, wz, 0.045, wh - 0.12, 0.045, cIron);
      }
    }
  }

  // Rear elevation service windows (clean architectural relief, lean on 4-6 story blocks)
  const rearWinCols = nStories >= 5 && detailLevel < 2 ? 2 : Math.max(2, Math.min(3 + (detailLevel >= 2 ? 1 : 0), Math.round(bodyW / 5.2)));
  for (let f = 0; f < nStories; f++) {
    const yFloor = f === 0 ? yBase : yBase + groundH + (f - 1) * upperH;
    const ys = yFloor + 1.15;
    for (let c = 0; c < rearWinCols; c++) {
      const wx = -bodyHalfW + ((c + 0.5) / rearWinCols) * bodyW;
      if (nStories >= 4 && detailLevel < 2) {
        safeBox(mWinGlass, wx, ys + 0.64, zBack - 0.02, 0.98, 1.16, 0.04, rng() < 0.22 ? cLitGlass : cGlass);
        safeBox(mWinStone, wx, ys + 0.02, zBack - 0.06, 1.24, 0.10, 0.14, pTrim);
        safeBox(mWinStone, wx, ys + 1.28, zBack - 0.06, 1.24, 0.10, 0.14, pTrim);
        safeBox(mWinMetal, wx, ys + 0.64, zBack - 0.045, 0.045, 1.16, 0.045, cIron);
      } else {
        drawWindowUnit(wx, ys, zBack, 1.12, 1.28, { faceZ: -1, mullions: 1, lit: rng() < 0.22, frameD: 0.12 });
      }
    }
  }

  builder.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });

  // =========================================================================
  // 4. entrance_main (open walkable recessed lobby facing +Z)
  // =========================================================================
  const gEnt = builder.createMeshGroup("entrance_main");
  const mEntStone = gEnt.addPrimitive(matStone, "ent_cantera");
  const mEntStucco = gEnt.addPrimitive(matStucco, "ent_lobby_stucco");
  const mEntMetal = gEnt.addPrimitive(matMetal, "ent_herreria");
  const mEntWood = gEnt.addPrimitive(matWood, "ent_wood");
  const mEntGlass = gEnt.addPrimitive(matGlass, "ent_glass");
  const mEntLit = gEnt.addPrimitive(matEmissive, "ent_glow");

  // Threshold sill flush on banqueta yBase = 0.18 with subtle step edge
  safeBox(mEntStone, 0, yBase + 0.012, zFront + 0.04, doorW + 0.42, 0.024, 0.44, shadeColor(cCurb, 1.12));

  // Patterned lobby alcove floor tiles inside vestibule (vestBackZ .. zFront)
  const tileCols = 4 + detailLevel;
  const tileRows = 4;
  const tw = (vestHalfW * 2) / tileCols;
  const td = vestDepth / tileRows;
  for (let r = 0; r < tileRows; r++) {
    for (let c = 0; c < tileCols; c++) {
      const tx = -vestHalfW + (c + 0.5) * tw;
      const tz = vestBackZ + (r + 0.5) * td;
      const tc = (r + c) % 2 === 0 ? pTrim : shadeColor(pTerra, 0.92);
      safeBox(mEntStone, tx, yBase + 0.015, tz, tw - 0.018, 0.03, td - 0.018, tc);
    }
  }

  // Interior lobby left & right walls + warm wood wainscoting dado
  for (const side of [-1, 1]) {
    const ix = side * (vestHalfW - 0.06);
    safeBox(mEntStucco, ix, yBase + doorH * 0.5, vestBackZ + vestDepth * 0.5, 0.12, doorH, vestDepth, pTrim);
    safeBox(mEntWood, ix - side * 0.065, yBase + 0.56, vestBackZ + vestDepth * 0.5, 0.04, 1.08, vestDepth - 0.08, cWood);
    safeBox(mEntWood, ix - side * 0.08, yBase + 1.12, vestBackZ + vestDepth * 0.5, 0.06, 0.06, vestDepth - 0.08, cWoodLight);
    safeBox(mEntStone, ix - side * 0.07, yBase + 0.07, vestBackZ + vestDepth * 0.5, 0.05, 0.14, vestDepth - 0.08, cPlinth);
  }

  // Interior mailbox bank recessed on left lobby wall
  const mbX = -vestHalfW + 0.15;
  const mbZ = vestBackZ + vestDepth * 0.52;
  safeBox(mEntMetal, mbX, yBase + 1.48, mbZ, 0.08, 0.62, 0.78, cIron);
  for (let mr = 0; mr < 3; mr++) {
    for (let mc = 0; mc < 4; mc++) {
      safeBox(mEntMetal, mbX + 0.045, yBase + 1.30 + mr * 0.18, mbZ - 0.27 + mc * 0.18, 0.025, 0.14, 0.15, cBrass);
    }
  }

  // Interior vestibule ceiling slab + coffered trim + glowing warm amber pendant lamp
  safeBox(mEntStucco, 0, yBase + doorH - 0.06, vestBackZ + vestDepth * 0.5, vestHalfW * 2, 0.12, vestDepth, pTrim);
  const ceilBeamCount = 3;
  for (let cb = 0; cb < ceilBeamCount; cb++) {
    const bz = vestBackZ + ((cb + 0.5) / ceilBeamCount) * vestDepth;
    safeBox(mEntWood, 0, yBase + doorH - 0.14, bz, vestHalfW * 2 - 0.16, 0.08, 0.12, cWood);
  }
  const lampZ = vestBackZ + vestDepth * 0.55;
  safeCyl(mEntMetal, 0, yBase + doorH - 0.42, lampZ, 0.022, 0.022, 0.30, 6, cBrass);
  mEntLit.addSphere(0, yBase + doorH - 0.50, lampZ, 0.19, 0.14, 0.19, 5, 8, cLitGlass);

  // Recessed interior back wall with framed double mahogany lobby doors, brass handles & sidelights
  const backWallZ = vestBackZ + 0.10;
  safeBox(mEntStucco, 0, yBase + doorH * 0.5, backWallZ - 0.06, vestHalfW * 2, doorH, 0.12, shadeColor(pStucco, 0.90));
  const innerDoorH = 2.42;
  const leafW = Math.min(0.95, doorW * 0.34);
  for (const side of [-1, 1]) {
    const lx = side * (leafW * 0.5 + 0.02);
    safeBox(mEntWood, lx, yBase + innerDoorH * 0.5, backWallZ + 0.04, leafW, innerDoorH, 0.08, cWood);
    // Carved raised panels + glass inset + brass kickplate & pull handle
    safeBox(mEntWood, lx, yBase + 0.58, backWallZ + 0.09, leafW - 0.22, 0.62, 0.03, cWoodLight);
    safeBox(mEntGlass, lx, yBase + 1.56, backWallZ + 0.09, leafW - 0.26, 0.98, 0.028, cGlass);
    safeBox(mEntMetal, lx, yBase + 0.12, backWallZ + 0.09, leafW - 0.08, 0.18, 0.02, cBrass);
    safeBox(mEntMetal, side * 0.10, yBase + 1.08, backWallZ + 0.14, 0.032, 0.44, 0.055, cBrass);
  }
  // Glazed sidelights inside lobby back wall
  for (const side of [-1, 1]) {
    const slx = side * (leafW + 0.26);
    if (Math.abs(slx) < vestHalfW - 0.22) {
      safeBox(mEntGlass, slx, yBase + innerDoorH * 0.5, backWallZ + 0.04, 0.34, innerDoorH - 0.24, 0.04, cLitGlass);
      safeBox(mEntMetal, slx, yBase + innerDoorH * 0.5, backWallZ + 0.065, 0.38, 0.045, 0.05, cIron);
    }
  }
  // Lobby intercom panel on right interior wall
  safeBox(mEntMetal, vestHalfW - 0.15, yBase + 1.38, vestBackZ + 0.85, 0.04, 0.26, 0.16, cIron);
  safeBox(mEntMetal, vestHalfW - 0.17, yBase + 1.40, vestBackZ + 0.85, 0.02, 0.12, 0.10, cBrass);

  // Exterior cantera stone portal surround around open doorway
  const jambW = 0.28;
  for (const side of [-1, 1]) {
    const jx = side * (doorHalfW + jambW * 0.5);
    safeBox(mEntStone, jx, yBase + doorH * 0.5, zFront + 0.12, jambW, doorH, 0.28, pTrim);
    safeBox(mEntStone, jx, yBase + 0.24, zFront + 0.17, jambW + 0.10, 0.48, 0.34, cPlinth);
    safeBox(mEntStone, jx, yBase + doorH - 0.10, zFront + 0.18, jambW + 0.12, 0.20, 0.36, shadeColor(pTrim, 1.05));
  }
  // Proud lintel & keystone
  safeBox(mEntStone, 0, yBase + doorH + 0.16, zFront + 0.16, doorW + jambW * 2 + 0.24, 0.32, 0.34, pTrim);
  safeBox(mEntStone, 0, yBase + doorH + 0.16, zFront + 0.26, 0.34, 0.44, 0.20, pAccent);

  // Upper transom grille above inner open frame (kept high >= yBase + 2.65 so doorway stays walkable!)
  const transY = yBase + 2.74;
  const transH = doorH - 2.74;
  if (transH > 0.24) {
    safeBox(mEntMetal, 0, transY + 0.03, zFront - 0.04, doorW, 0.055, 0.075, cIron);
    const barCount = Math.max(5, Math.round(doorW / 0.36) + detailLevel);
    for (let i = 0; i < barCount; i++) {
      const bx = -doorHalfW + 0.12 + (i / Math.max(1, barCount - 1)) * (doorW - 0.24);
      safeBox(mEntMetal, bx, transY + transH * 0.5, zFront - 0.04, 0.032, transH - 0.04, 0.04, cIron);
    }
    safeBox(mEntLit, 0, transY + transH * 0.5, vestBackZ + 0.15, doorW - 0.14, transH - 0.08, 0.03, cLitGlass);
  }

  // Projecting exterior entry canopy / marquis
  const canopyY = yBase + doorH + 0.22;
  const canopyW = doorW + 1.18;
  const canopyD = 1.24;
  if (canopyMode === "louver_pergola") {
    safeBox(mEntMetal, 0, canopyY, zFront + canopyD * 0.5, canopyW, 0.12, canopyD, cIron);
    const slatN = 7 + detailLevel;
    for (let s = 0; s < slatN; s++) {
      const sz = zFront + 0.12 + (s / Math.max(1, slatN - 1)) * (canopyD - 0.24);
      safeBox(mEntWood, 0, canopyY + 0.01, sz, canopyW - 0.18, 0.07, 0.065, cWoodLight);
    }
    for (const side of [-1, 1]) {
      safeBox(mEntMetal, side * (canopyW * 0.44), canopyY - 0.26, zFront + canopyD * 0.34, 0.045, 0.045, canopyD * 0.85, cIron);
    }
  } else if (canopyMode === "corbel_stone") {
    safeBox(mEntStone, 0, canopyY + 0.06, zFront + canopyD * 0.46, canopyW, 0.18, canopyD * 0.92, pTrim);
    safeBox(mEntStone, 0, canopyY + 0.18, zFront + canopyD * 0.46, canopyW + 0.12, 0.08, canopyD * 0.96, pTerra);
    for (const side of [-1, 1]) {
      safeBox(mEntStone, side * (doorHalfW + 0.18), canopyY - 0.18, zFront + 0.36, 0.20, 0.36, 0.62, pTrim);
      safeBox(mEntStone, side * (doorHalfW + 0.18), canopyY - 0.42, zFront + 0.22, 0.16, 0.20, 0.34, shadeColor(pTrim, 0.88));
    }
  } else {
    safeBox(mEntStone, 0, canopyY + 0.04, zFront + canopyD * 0.5, canopyW, 0.16, canopyD, shadeColor(pDark, 1.05));
    safeBox(mEntWood, 0, canopyY - 0.03, zFront + canopyD * 0.48, canopyW - 0.18, 0.04, canopyD - 0.16, cWoodLight);
    for (const side of [-1, 1]) {
      safeBox(mEntMetal, side * (canopyW * 0.42), canopyY + 0.28, zFront + canopyD * 0.46, 0.032, 0.032, canopyD * 0.98, cIron);
      safeBox(mEntLit, side * (doorHalfW * 0.52), canopyY - 0.055, zFront + canopyD * 0.55, 0.22, 0.03, 0.22, cLitGlass);
    }
  }

  // Dual exterior wrought-iron sconces flanking doorway
  for (const side of [-1, 1]) {
    const sx = side * (doorHalfW + jambW + 0.24);
    const sy = yBase + 2.24;
    safeBox(mEntMetal, sx, sy, zFront + 0.07, 0.12, 0.26, 0.10, cIron);
    safeBox(mEntMetal, sx, sy + 0.04, zFront + 0.20, 0.04, 0.04, 0.24, cIron);
    mEntLit.addSphere(sx, sy + 0.14, zFront + 0.28, 0.095, 0.12, 0.095, 5, 7, cLitGlass);
    safeCyl(mEntMetal, sx, sy + 0.24, zFront + 0.28, 0.12, 0.03, 0.09, 6, cIron);
  }

  // Embossed bronze address plaque near right jamb
  const plX = doorHalfW + jambW + 0.24;
  safeBox(mEntMetal, plX, yBase + 1.56, zFront + 0.055, 0.34, 0.20, 0.04, cBrass);
  safeBox(mEntMetal, plX, yBase + 1.56, zFront + 0.078, 0.28, 0.14, 0.02, cIron);

  builder.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });

  // =========================================================================
  // 5. azotea_roof_parapet
  // =========================================================================
  const gRoof = builder.createMeshGroup("azotea_roof_parapet");
  const mRoofImper = gRoof.addPrimitive(matRoof, "roof_waterproof");
  const mRoofStone = gRoof.addPrimitive(matStone, "roof_cantera");
  const mRoofMetal = gRoof.addPrimitive(matMetal, "roof_metal");
  const mRoofWood = gRoof.addPrimitive(matWood, "roof_wood");
  const mRoofPlant = gRoof.addPrimitive(matFoliage, "roof_plants");

  // Waterproofed terracotta azotea deck slab
  safeBox(mRoofImper, 0, yDeck + 0.08, bodyCenterZ, bodyW - 0.12, 0.16, bodyD - 0.12, cRoof);
  // Subtle roof drainage slopes/strips
  safeBox(mRoofImper, 0, yDeck + 0.17, bodyCenterZ, bodyW - 0.85, 0.024, bodyD - 0.85, cRoofDark);

  // Perimeter parapet walls (4 sides) + stepped cantera coping stones
  const pThick = 0.26;
  const pMidY = yDeck + parapetH * 0.5;
  safeBox(mRoofStone, 0, pMidY, zFront - pThick * 0.5, bodyW, parapetH, pThick, pStucco);
  safeBox(mRoofStone, 0, pMidY, zBack + pThick * 0.5, bodyW, parapetH, pThick, pStucco);
  safeBox(mRoofStone, -bodyHalfW + pThick * 0.5, pMidY, bodyCenterZ, pThick, parapetH, bodyD - pThick * 2, pStucco);
  safeBox(mRoofStone, bodyHalfW - pThick * 0.5, pMidY, bodyCenterZ, pThick, parapetH, bodyD - pThick * 2, pStucco);

  // Coping caps around all 4 parapet sides
  const yCap = yDeck + parapetH + 0.045;
  const capC = typology === "zapopan_arbolada" ? pTerra : pTrim;
  safeBox(mRoofStone, 0, yCap, zFront - pThick * 0.5, bodyW + 0.14, 0.09, pThick + 0.12, capC);
  safeBox(mRoofStone, 0, yCap, zBack + pThick * 0.5, bodyW + 0.14, 0.09, pThick + 0.12, capC);
  safeBox(mRoofStone, -bodyHalfW + pThick * 0.5, yCap, bodyCenterZ, pThick + 0.12, 0.09, bodyD + 0.02, capC);
  safeBox(mRoofStone, bodyHalfW - pThick * 0.5, yCap, bodyCenterZ, pThick + 0.12, 0.09, bodyD + 0.02, capC);

  // Decorative dentil blocks under front parapet cornice
  const dentilCount = Math.max(6, Math.round(bodyW / (nStories >= 4 && detailLevel < 2 ? 1.15 : 0.72)) + (detailLevel >= 2 ? 4 : 0));
  for (let d = 0; d < dentilCount; d++) {
    const dx = -bodyHalfW + 0.35 + (d / Math.max(1, dentilCount - 1)) * (bodyW - 0.70);
    safeBox(mRoofStone, dx, yDeck + parapetH - 0.10, zFront + 0.08, 0.16, 0.14, 0.14, shadeColor(pTrim, 0.96));
  }

  // Stepped central ornamental crest on front parapet
  const crestW = Math.min(bodyW * 0.38, 3.8);
  safeBox(mRoofStone, 0, yDeck + parapetH + 0.22, zFront - pThick * 0.5, crestW, 0.28, pThick + 0.04, pAccent);
  safeBox(mRoofStone, 0, yDeck + parapetH + 0.38, zFront - pThick * 0.5, crestW + 0.14, 0.07, pThick + 0.14, pTrim);

  // Rooftop stair bulkhead (cubo de escalera) toward rear corner (kept low enough for <= 1.20x heightY!)
  const maxAboveDeck = Math.min(2.05, H * 1.19 - yDeck);
  const bhH = clamp(maxAboveDeck - 0.12, 1.45, 2.02);
  const bhW = clamp(bodyW * 0.28, 2.15, 2.95);
  const bhD = clamp(bodyD * 0.24, 2.35, 3.10);
  const bhSide = rng() < 0.5 ? -1 : 1;
  const bhX = bhSide * (bodyHalfW - bhW * 0.5 - 0.55);
  const bhZ = zBack + bhD * 0.5 + 0.55;
  safeBox(mRoofImper, bhX, yDeck + 0.16 + bhH * 0.5, bhZ, bhW, bhH, bhD, cWallSoft, { skipBottom: true });
  safeBox(mRoofStone, bhX, yDeck + 0.16 + bhH + 0.06, bhZ, bhW + 0.22, 0.12, bhD + 0.22, pTrim);
  // Bulkhead service door facing +Z
  safeBox(mRoofMetal, bhX, yDeck + 0.16 + Math.min(1.55, bhH - 0.2) * 0.5, bhZ + bhD * 0.5 + 0.02, 0.86, Math.min(1.55, bhH - 0.2), 0.06, cIron);
  safeBox(mRoofMetal, bhX + 0.28, yDeck + 0.90, bhZ + bhD * 0.5 + 0.06, 0.04, 0.12, 0.04, cBrass);

  // Tinaco water tank on brick/concrete plinth (opposite rear corner)
  const tnX = -bhSide * (bodyHalfW - 1.35);
  const tnZ = zBack + 1.45;
  const tnPlinthH = clamp(maxAboveDeck - 1.62, 0.30, 0.56);
  safeBox(mRoofStone, tnX, yDeck + 0.16 + tnPlinthH * 0.5, tnZ, 1.45, tnPlinthH, 1.45, shadeColor(cCurb, 1.05), { skipBottom: true });
  for (const sx of [-0.55, 0.55]) {
    for (const sz of [-0.55, 0.55]) {
      safeBox(mRoofStone, tnX + sx, yDeck + 0.16 + tnPlinthH * 0.5, tnZ + sz, 0.22, tnPlinthH + 0.02, 0.22, pTerra, { skipBottom: true });
    }
  }
  const tnY0 = yDeck + 0.16 + tnPlinthH;
  const tinacoProfile = [
    [0.02, 0.0],
    [0.54, 0.0],
    [0.54, 0.22],
    [0.57, 0.26],
    [0.57, 0.34],
    [0.54, 0.38],
    [0.54, 0.62],
    [0.57, 0.66],
    [0.57, 0.74],
    [0.54, 0.78],
    [0.52, 0.96],
    [0.44, 1.08],
    [0.24, 1.14],
    [0.25, 1.24],
    [0.02, 1.24],
  ];
  mRoofMetal.addLathe(tnX, tnY0, tnZ, tinacoProfile, 12 + (detailLevel >= 2 ? 4 : 0), cTinaco);
  // Water supply & overflow pipes
  mRoofMetal.addTube(
    [
      [tnX + 0.52, tnY0 + 0.14, tnZ],
      [tnX + 0.78, tnY0 + 0.14, tnZ],
      [tnX + 0.78, yDeck + 0.16, tnZ],
    ],
    0.032,
    5,
    cBrass
  );

  // Solar water heater (calentador solar) near center-rear roof
  const shX = -bhSide * 0.35;
  const shZ = zFront - Math.min(2.65, bodyD * 0.32);
  const shW = 1.65;
  // Support legs
  for (const side of [-1, 1]) {
    const lx = shX + side * (shW * 0.42);
    safeBox(mRoofMetal, lx, yDeck + 0.16 + 0.52, shZ - 0.38, 0.055, 1.04, 0.055, cSolarFrame);
    safeBox(mRoofMetal, lx, yDeck + 0.16 + 0.24, shZ + 0.56, 0.055, 0.48, 0.055, cSolarFrame);
    mRoofMetal.addTube(
      [
        [lx, yDeck + 0.16 + 1.00, shZ - 0.38],
        [lx, yDeck + 0.16 + 0.42, shZ + 0.56],
      ],
      0.03,
      5,
      cSolarFrame
    );
  }
  // Horizontal insulated manifold tank
  const tankY = yDeck + 0.16 + 1.08;
  const tankSegs = 10;
  const tankStart = mRoofMetal.vertexCount;
  const tankR = 0.22;
  const tankHalfL = shW * 0.5;
  for (let i = 0; i <= tankSegs; i++) {
    const a = (Math.PI * 2 * i) / tankSegs;
    const ny = Math.cos(a);
    const nz = Math.sin(a);
    mRoofMetal.addVertex(shX - tankHalfL, tankY + ny * tankR, shZ - 0.38 + nz * tankR, 0, ny, nz, 0, i / tankSegs, cSolarTank);
    mRoofMetal.addVertex(shX + tankHalfL, tankY + ny * tankR, shZ - 0.38 + nz * tankR, 0, ny, nz, 1, i / tankSegs, cSolarTank);
  }
  for (let i = 0; i < tankSegs; i++) {
    const a = tankStart + i * 2;
    mRoofMetal.addQuad(a, a + 2, a + 3, a + 1);
  }
  // True axial circular end caps facing -X and +X
  for (const side of [-1, 1]) {
    const capX = shX + side * tankHalfL;
    const capColor = shadeColor(cSolarTank, 0.88);
    const center = mRoofMetal.addVertex(capX, tankY, shZ - 0.38, side, 0, 0, 0.5, 0.5, capColor);
    const rimStart = mRoofMetal.vertexCount;
    for (let i = 0; i <= tankSegs; i++) {
      const a = (Math.PI * 2 * i) / tankSegs;
      const ny = Math.cos(a);
      const nz = Math.sin(a);
      mRoofMetal.addVertex(capX, tankY + ny * tankR, shZ - 0.38 + nz * tankR, side, 0, 0, 0.5 + ny * 0.5, 0.5 + nz * 0.5, capColor);
    }
    for (let i = 0; i < tankSegs; i++) {
      if (side > 0) {
        mRoofMetal.addTriangle(center, rimStart + i, rimStart + i + 1);
      } else {
        mRoofMetal.addTriangle(center, rimStart + i + 1, rimStart + i);
      }
    }
  }
  // Evacuated collector tubes
  const tubeCount = 8 + (detailLevel >= 2 ? 4 : detailLevel * 2);
  for (let t = 0; t < tubeCount; t++) {
    const tx = shX - (shW * 0.44) + (t / Math.max(1, tubeCount - 1)) * (shW * 0.88);
    mRoofMetal.addTube(
      [
        [tx, tankY - 0.06, shZ - 0.30],
        [tx, yDeck + 0.16 + 0.38, shZ + 0.62],
      ],
      0.030,
      5,
      cSolarTube
    );
  }

  // Rooftop HVAC condenser units with fan grilles
  const acCount = nStories >= 4 && detailLevel >= 2 ? 3 : 2;
  for (let i = 0; i < acCount; i++) {
    const ax = bhSide * (bodyHalfW - 0.95 - i * 1.15);
    const az = zFront - 1.35;
    if (Math.abs(ax) < bodyHalfW - 0.55) {
      safeBox(mRoofMetal, ax, yDeck + 0.16 + 0.32, az, 0.78, 0.64, 0.38, shadeColor(cConcrete, 0.85), { skipBottom: true });
      safeBox(mRoofMetal, ax, yDeck + 0.16 + 0.32, az + 0.20, 0.46, 0.46, 0.035, cIron);
      safeCyl(mRoofMetal, ax, yDeck + 0.16 + 0.64, az, 0.06, 0.06, 0.04, 6, cIron);
      const acGrilles = detailLevel >= 2 ? 3 : 2;
      for (let g = 0; g < acGrilles; g++) {
        safeBox(mRoofMetal, ax, yDeck + 0.16 + 0.20 + g * 0.14, az + 0.222, 0.42, 0.024, 0.02, cBrass);
      }
    }
  }

  // Compact wooden utility pergola / laundry shade frame & rooftop potted plants
  const pgX = bhSide * Math.min(bodyHalfW - 1.45, 1.55);
  const pgZ = bodyCenterZ;
  if (bodyD >= 12.0 && Math.abs(pgX - bhX) > 1.8) {
    const pgW = 1.6;
    const pgH = Math.min(1.85, maxAboveDeck - 0.12);
    for (const sx of [-0.72, 0.72]) {
      for (const sz of [-0.72, 0.72]) {
        safeBox(mRoofWood, pgX + sx, yDeck + 0.16 + pgH * 0.5, pgZ + sz, 0.09, pgH, 0.09, cWood, { skipBottom: true });
      }
    }
    const slats = 4 + (detailLevel >= 2 ? 2 : 0);
    for (let s = 0; s < slats; s++) {
      const sz = pgZ - 0.72 + (s / Math.max(1, slats - 1)) * 1.44;
      safeBox(mRoofWood, pgX, yDeck + 0.16 + pgH, sz, pgW + 0.14, 0.07, 0.08, cWoodLight);
    }
    // Small roof planter beside pergola
    safeBox(mRoofStone, pgX - 0.55, yDeck + 0.16 + 0.16, pgZ + 0.55, 0.42, 0.32, 0.42, pTerra, { skipBottom: true });
    mRoofPlant.addSphere(pgX - 0.55, yDeck + 0.16 + 0.48, pgZ + 0.55, 0.22, 0.20, 0.22, 4, 6, cFoliage);
  }

  builder.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });

  return { builder, doorW, doorH, zFront };
}

export function build() {
  // Adaptive detail tuning so every block lands cleanly inside [7200, 10800] triangles
  let chosen = null;
  let built = null;
  for (const level of [0, 1, 2, 3, 4]) {
    const res = buildSceneWithDetail(level);
    const out = res.builder.buildGlb();
    chosen = res;
    built = out;
    if (out.stats.triangles >= 7200) break;
  }

  const glbPath = path.join(__dirname, SHARD.glbFile);
  fs.mkdirSync(__dirname, { recursive: true });
  fs.writeFileSync(glbPath, built.glb);

  const stats = built.stats;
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
    uiAccentHex: warmHex(SHARD.uiAccentHex),
    parts: SHARD.requiredParts,
    entrances: [
      {
        name: "entrance_main",
        facing: "+Z",
        widthM: Number(chosen.doorW.toFixed(2)),
        heightM: Number(chosen.doorH.toFixed(2)),
        position: [0, 0.18, Number(chosen.zFront.toFixed(3))],
      },
    ],
    stats: {
      bytes: stats.bytes,
      vertices: stats.vertices,
      triangles: stats.triangles,
      nodes: stats.nodes,
    },
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };

  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { stats } = build();
  console.log(
    SHARD.id + ": " + stats.triangles + " tris | " + stats.vertices + " verts | " + stats.kb + " KB | minY=" + stats.bboxMin[1] + " | maxY=" + stats.bboxMax[1]
  );
}
