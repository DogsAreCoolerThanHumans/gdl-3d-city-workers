#!/usr/bin/env node
/**
 * Procedural glTF 2.0 builder for B5699 (Bloque Plaza Galerias Avenida Piotr Ilich Tchaikovsky #5699)
 * License: MIT | Author Alias: agyr | Zero-Blue OLED Guadalajara Architecture
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {
  "id": "B5699",
  "wave": 18,
  "category": "block",
  "title": "Bloque Plaza Galerias Avenida Piotr Ilich Tchaikovsky #5699",
  "lat": 20.6754,
  "lon": -103.434149,
  "catedralOffsetM": [
    -9008.5,
    0,
    146.1
  ],
  "yawDeg": 9.1,
  "streetFrontAzimuthDeg": 9.1,
  "priority": 1,
  "targetTris": {
    "min": 8195,
    "max": 28000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 20.1,
    "heightY": 8,
    "depthZ": 16.9
  },
  "uiAccentHex": "#FFB74D",
  "paletteHexes": [
    "#D0CBC0",
    "#C87D4B",
    "#3B3734"
  ],
  "architecturalBrief": "OSM 2F Avenida Piotr Ilich Tchaikovsky; 0.16m banqueta, entrance_main +Z, azotea.",
  "requiredParts": [
    "banqueta_curb",
    "building_mass",
    "facade_windows",
    "entrance_main",
    "azotea_roof"
  ],
  "deliveryDir": "deliveries/B5699_plaza_galeri",
  "glbFile": "B5699_plaza_galeri.glb"
};

const CURB_Y = 0.16;

function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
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

function sanitizeWarmHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    r = clamp(Math.round(lum * 1.12 + 24), 52, 224);
    g = clamp(Math.round(lum * 0.90 + 10), 42, 192);
    b = clamp(Math.round(lum * 0.64), 28, 140);
  }
  return "#" + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function blendHex(hexA, hexB, t) {
  const a = sanitizeWarmHex(hexA).slice(1);
  const b = sanitizeWarmHex(hexB).slice(1);
  const mix = (i) => {
    const va = parseInt(a.slice(i, i + 2), 16);
    const vb = parseInt(b.slice(i, i + 2), 16);
    return clamp(Math.round(va + (vb - va) * t), 0, 255).toString(16).padStart(2, "0");
  };
  return sanitizeWarmHex("#" + mix(0) + mix(2) + mix(4));
}

function parseStories(brief, heightY) {
  const m = String(brief || "").match(/OSM\s+(\d+)F/i);
  if (m) return clamp(parseInt(m[1], 10), 1, 10);
  return clamp(Math.round(heightY / 3.4), 1, 10);
}

function countSceneTris(scene) {
  let total = 0;
  for (const g of scene.meshGroups) {
    for (const mb of g.primitives) total += mb.triangleCount;
  }
  return total;
}

export function build() {
  const W = Number(SHARD.dimensionsM.widthX);
  const H = Number(SHARD.dimensionsM.heightY);
  const D = Number(SHARD.dimensionsM.depthZ);
  const halfW = W * 0.5;
  const halfD = D * 0.5;

  const seed = hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);
  const stories = parseStories(SHARD.architecturalBrief, H);

  const STYLES = ["colonial_tapatio", "art_deco_vallarta", "modernist_gdl", "contemporary_mixed"];
  const style = STYLES[seed % STYLES.length];

  const pal = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
  const wallHex = sanitizeWarmHex(pal[0] || "#C8B8A2", "#C8B8A2");
  const trimHex = sanitizeWarmHex(pal[1] || "#C88A5A", "#C88A5A");
  const darkHex = sanitizeWarmHex(pal[2] || "#4A4038", "#4A4038");
  const uiAccent = sanitizeWarmHex(SHARD.uiAccentHex || "#FFB74D", "#FFB74D");

  const cWall = hexToLinear(blendHex(wallHex, "#D4C2A6", 0.14));
  const cWallAlt = shadeColor(cWall, 0.91);
  const cTrim = hexToLinear(blendHex(trimHex, "#D89A62", 0.22));
  const cCantera = hexToLinear(blendHex(wallHex, "#C4A480", 0.45));
  const cDark = hexToLinear(blendHex(darkHex, "#3A312A", 0.35));
  const cWood = hexToLinear(blendHex(trimHex, "#6E3F22", 0.52));
  const cTerracotta = hexToLinear(blendHex("#A84B2A", trimHex, 0.22));
  const cCurb = hexToLinear("#787066");
  const cCurbDark = hexToLinear("#5C554D");
  const cTactile = hexToLinear("#B67B34");
  const cGlass = hexToLinear("#2C231D");
  const cGlassLit = hexToLinear("#C9883E");
  const cBrass = hexToLinear("#D99B48");
  const cFoliage = hexToLinear(rng() > 0.45 ? "#355C3B" : "#49693E");
  const cTinaco = hexToLinear("#332A24");
  const cHvac = hexToLinear("#6E655B");
  const cLobbyWall = hexToLinear(blendHex(wallHex, "#E0C9A8", 0.35));
  const cLobbyFloor = hexToLinear("#8B7E6E");

  const triMin = Math.max(120, Number(SHARD.targetTris?.min ?? 7200));
  const triMax = Number(SHARD.targetTris?.max ?? 28000);
  const triGoalLow = triMin + 460;
  const triGoalHigh = Math.min(triMax - 1250, triMin + 4200);

  // Strict bounding caps (guaranteed <= 1.23x dimensionsM on all axes)
  const sidePad = clamp(W * 0.045, 0.18, 0.50);
  const rearPad = clamp(D * 0.025, 0.08, 0.24);
  const sidewalkD = clamp(D * 0.16, 0.72, 2.05);
  const maxRoofTop = H + Math.min(1.62, H * 0.185);
  const balcProj = clamp(Math.min(sidewalkD * 0.48, D * 0.075), 0.24, 0.62);
  const sideProj = Math.min(0.14, sidePad * 0.75);

  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");

  const matWall = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.89, metallicFactor: 0.02 });
  const matTrim = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.03 });
  const matDark = scene.addMaterial("Bronze_Iron", { roughnessFactor: 0.46, metallicFactor: 0.58 });
  const matWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.66, metallicFactor: 0.04 });
  const matGlass = scene.addMaterial("Smoked_Bronze_Glass", { roughnessFactor: 0.16, metallicFactor: 0.42 });
  const matGlassLit = scene.addMaterial("Warm_Interior_Glass", {
    roughnessFactor: 0.26,
    metallicFactor: 0.14,
    emissiveFactor: [0.22, 0.10, 0.024],
  });
  const matTile = scene.addMaterial("Jalisco_Terracotta", { roughnessFactor: 0.81, metallicFactor: 0.02 });
  const matCurb = scene.addMaterial("Banqueta_Basalt", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const matFoliage = scene.addMaterial("Botanical_Olive", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const matBrass = scene.addMaterial("Warm_Brass", {
    roughnessFactor: 0.28,
    metallicFactor: 0.80,
    emissiveFactor: [0.16, 0.08, 0.02],
  });

  const grpCurb = scene.createMeshGroup("banqueta_curb");
  const grpMass = scene.createMeshGroup("building_mass");
  const grpWin = scene.createMeshGroup("facade_windows");
  const grpEnt = scene.createMeshGroup("entrance_main");
  const grpRoof = scene.createMeshGroup("azotea_roof");
  const allGroups = [grpCurb, grpMass, grpWin, grpEnt, grpRoof];

  const curbStone = grpCurb.addPrimitive(matCurb, "curb_stone");
  const curbTrim = grpCurb.addPrimitive(matTrim, "curb_trim");
  const curbIron = grpCurb.addPrimitive(matDark, "curb_iron");
  const curbTile = grpCurb.addPrimitive(matTile, "curb_tile");
  const curbFoliage = grpCurb.addPrimitive(matFoliage, "curb_foliage");

  const massWall = grpMass.addPrimitive(matWall, "mass_wall");
  const massTrim = grpMass.addPrimitive(matTrim, "mass_trim");
  const massDark = grpMass.addPrimitive(matDark, "mass_dark");
  const massTile = grpMass.addPrimitive(matTile, "mass_tile");

  const winFrame = grpWin.addPrimitive(matDark, "win_frame");
  const winGlass = grpWin.addPrimitive(matGlass, "win_glass");
  const winLit = grpWin.addPrimitive(matGlassLit, "win_lit");
  const winTrim = grpWin.addPrimitive(matTrim, "win_trim");
  const winWood = grpWin.addPrimitive(matWood, "win_wood");

  const entTrim = grpEnt.addPrimitive(matTrim, "ent_trim");
  const entWall = grpEnt.addPrimitive(matWall, "ent_wall");
  const entWood = grpEnt.addPrimitive(matWood, "ent_wood");
  const entDark = grpEnt.addPrimitive(matDark, "ent_dark");
  const entGlass = grpEnt.addPrimitive(matGlass, "ent_glass");
  const entLit = grpEnt.addPrimitive(matGlassLit, "ent_lit");
  const entBrass = grpEnt.addPrimitive(matBrass, "ent_brass");

  const roofWall = grpRoof.addPrimitive(matWall, "roof_wall");
  const roofTrim = grpRoof.addPrimitive(matTrim, "roof_trim");
  const roofTile = grpRoof.addPrimitive(matTile, "roof_tile");
  const roofDark = grpRoof.addPrimitive(matDark, "roof_dark");
  const roofWood = grpRoof.addPrimitive(matWood, "roof_wood");
  const roofGlass = grpRoof.addPrimitive(matGlass, "roof_glass");
  const roofFoliage = grpRoof.addPrimitive(matFoliage, "roof_foliage");

  const curTris = () => countSceneTris(scene);

  // Entrance dimensions (carved open recessed lobby alcove on +Z)
  const gfAvg = (H - CURB_Y) / stories;
  const gfH = clamp(gfAvg * (stories >= 3 ? 1.12 : 1.04), 2.85, Math.min(4.05, H - CURB_Y - 2.4));
  const upperStart = CURB_Y + gfH;
  const upperTotalH = Math.max(2.0, H - upperStart);
  const upperStories = Math.max(1, stories - 1);
  const floorH = upperTotalH / upperStories;

  const doorW = clamp(W * 0.34, 1.50, Math.min(3.85, W - 1.50));
  const maxDoorOff = Math.max(0, halfW - doorW * 0.5 - 0.95);
  const doorX = W >= 11 ? clamp((rng() - 0.5) * W * 0.16, -maxDoorOff, maxDoorOff) : 0.0;
  const doorH = clamp(gfH - 0.42, 2.30, 3.28);
  const alcoveD = clamp(D * 0.28, 1.12, Math.min(3.60, D - 1.35));
  const alcoveBackZ = halfD - alcoveD;

  // ---------------------------------------------------------------------------
  // 1. BANQUETA_CURB (Y = 0.0000 .. 0.1600 m, beveled nose along +Z)
  // ---------------------------------------------------------------------------
  const swW = W + sidePad * 2;
  const swZMin = -halfD - rearPad;
  const swZMax = halfD + sidewalkD;
  const swLenZ = swZMax - swZMin;
  const swCZ = (swZMin + swZMax) * 0.5;
  const bevelRun = 0.10;
  const bevelH = 0.045;
  const riserH = CURB_Y - bevelH;

  // Main base pad flush at y = 0.0000
  curbStone.addBox(0, riserH * 0.5, swCZ, swW, riserH, swLenZ, cCurb, { aoStrength: 0.32 });
  // Top deck pulled back slightly for beveled front edge
  const deckZMax = swZMax - bevelRun;
  const deckLenZ = deckZMax - swZMin;
  const deckCZ = (swZMin + deckZMax) * 0.5;
  curbStone.addBox(0, riserH + bevelH * 0.5, deckCZ, swW - 0.08, bevelH, deckLenZ, shadeColor(cCurb, 1.04), { skipBottom: true });

  // Beveled front (+Z) and side (±X) curb slopes
  const xL = -swW * 0.5, xR = swW * 0.5;
  const xLi = xL + 0.04, xRi = xR - 0.04;
  curbStone.addFlatQuad([xL, riserH, swZMax], [xR, riserH, swZMax], [xRi, CURB_Y, deckZMax], [xLi, CURB_Y, deckZMax], shadeColor(cCurb, 1.12));
  curbStone.addFlatQuad([xR, riserH, swZMax], [xR, riserH, swZMin], [xRi, CURB_Y, swZMin], [xRi, CURB_Y, deckZMax], shadeColor(cCurb, 0.96));
  curbStone.addFlatQuad([xL, riserH, swZMin], [xL, riserH, swZMax], [xLi, CURB_Y, deckZMax], [xLi, CURB_Y, swZMin], shadeColor(cCurb, 0.96));
  curbStone.addFlatQuad([xR, riserH, swZMin], [xL, riserH, swZMin], [xLi, CURB_Y, swZMin], [xRi, CURB_Y, swZMin], shadeColor(cCurb, 0.88));

  // Subtle warm ochre tactile warning strip along +Z edge
  const tacZ = deckZMax - 0.14;
  curbTrim.addBox(0, CURB_Y + 0.009, tacZ, swW - 0.24, 0.018, 0.14, cTactile, { skipBottom: true });
  // Entry curb-cut apron accent aligned with doorX
  curbTrim.addBox(doorX, CURB_Y + 0.010, halfD + sidewalkD * 0.45, doorW + 0.50, 0.02, Math.max(0.28, sidewalkD * 0.65), cCantera, { skipBottom: true });

  // Expansion joint strips across sidewalk apron
  const nJoints = clamp(Math.floor(W / 2.2), 2, 16);
  for (let i = 0; i <= nJoints; i++) {
    const jx = -halfW + (W * i) / nJoints;
    curbStone.addBox(jx, CURB_Y + 0.006, halfD + sidewalkD * 0.48, 0.035, 0.012, Math.max(0.32, sidewalkD - 0.22), cCurbDark, { skipBottom: true });
  }

  // Sidewalk bollards near street edge flanking entrance
  const bPositions = [];
  const bolZ = deckZMax - 0.26;
  const bolGap = doorW * 0.5 + 0.42;
  if (doorX - bolGap > -halfW) bPositions.push(doorX - bolGap);
  if (doorX + bolGap < halfW) bPositions.push(doorX + bolGap);
  for (const bx of bPositions) {
    curbIron.addCylinder(bx, CURB_Y, bolZ, 0.068, 0.056, 0.66, 8, cDark);
    curbTrim.addCylinder(bx, CURB_Y + 0.58, bolZ, 0.072, 0.072, 0.05, 8, cBrass);
    curbIron.addSphere(bx, CURB_Y + 0.67, bolZ, 0.056, 0.04, 0.056, 4, 8, cDark);
  }

  // ---------------------------------------------------------------------------
  // 2. BUILDING_MASS (hollow ground-floor front opening + multi-story mass)
  // ---------------------------------------------------------------------------
  // Core behind the recessed lobby alcove
  massWall.addBox(0, CURB_Y + gfH * 0.5, (-halfD + alcoveBackZ) * 0.5, W, gfH, alcoveBackZ + halfD, cWall, { skipBottom: true });

  // Left ground-floor wing flanking entrance_main
  const leftW = (doorX - doorW * 0.5) - (-halfW);
  if (leftW > 0.08) {
    massWall.addBox(-halfW + leftW * 0.5, CURB_Y + gfH * 0.5, alcoveBackZ + alcoveD * 0.5, leftW, gfH, alcoveD, cWall, { skipBottom: true });
  }
  // Right ground-floor wing flanking entrance_main
  const rightW = halfW - (doorX + doorW * 0.5);
  if (rightW > 0.08) {
    massWall.addBox(halfW - rightW * 0.5, CURB_Y + gfH * 0.5, alcoveBackZ + alcoveD * 0.5, rightW, gfH, alcoveD, cWall, { skipBottom: true });
  }
  // Header wall segment above the recessed lobby opening
  const headerH = gfH - doorH;
  if (headerH > 0.06) {
    massWall.addBox(doorX, CURB_Y + doorH + headerH * 0.5, alcoveBackZ + alcoveD * 0.5, doorW, headerH, alcoveD, cWall);
  }

  // Upper floors mass (optional subtle setback on top floor for contemporary/art deco styles)
  const hasSetback = upperStories >= 3 && (style === "art_deco_vallarta" || style === "contemporary_mixed") && W > 8 && D > 7;
  if (hasSetback) {
    const mainUpperH = upperTotalH - floorH;
    massWall.addBox(0, upperStart + mainUpperH * 0.5, 0, W, mainUpperH, D, cWall);
    const sb = clamp(Math.min(W, D) * 0.05, 0.25, 0.85);
    massWall.addBox(0, H - floorH * 0.5, -sb * 0.5, W - sb * 1.4, floorH, D - sb, cWallAlt);
    massTrim.addCorniceProfile(0, H - floorH - 0.14, 0, W, Math.min(0.24, sidewalkD * 0.28), null, cTrim, { wrapRect: [W + 0.02, D + 0.02], height: 0.26 });
  } else {
    massWall.addBox(0, upperStart + upperTotalH * 0.5, 0, W, upperTotalH, D, cWall);
  }

  // Ground-floor stone wainscot (zoclo) split cleanly around entrance opening
  const zocloH = clamp(gfH * 0.26, 0.65, 1.05);
  const zocloD = 0.06;
  if (leftW > 0.2) {
    massTrim.addBox(-halfW + leftW * 0.5, CURB_Y + zocloH * 0.5, halfD + zocloD * 0.45, leftW + 0.02, zocloH, zocloD, cCantera, { skipBottom: true });
  }
  if (rightW > 0.2) {
    massTrim.addBox(halfW - rightW * 0.5, CURB_Y + zocloH * 0.5, halfD + zocloD * 0.45, rightW + 0.02, zocloH, zocloD, cCantera, { skipBottom: true });
  }
  massTrim.addBox(0, CURB_Y + zocloH * 0.5, -halfD - zocloD * 0.45, W + 0.06, zocloH, zocloD, cCantera, { skipBottom: true });
  massTrim.addBox(-halfW - zocloD * 0.45, CURB_Y + zocloH * 0.5, 0, zocloD, zocloH, D + 0.06, cCantera, { skipBottom: true });
  massTrim.addBox(halfW + zocloD * 0.45, CURB_Y + zocloH * 0.5, 0, zocloD, zocloH, D + 0.06, cCantera, { skipBottom: true });

  // Horizontal stringcourse moldings separating stories + proud roofline cornice wrap
  const moldD = clamp(Math.min(sideProj, sidewalkD * 0.22), 0.09, 0.22);
  for (let s = 0; s < upperStories; s++) {
    const sy = upperStart + s * floorH;
    massTrim.addBox(0, sy, 0, W + moldD * 1.4, 0.14, D + moldD * 1.4, cTrim);
  }
  // Roofline cornice wrap around building perimeter
  const topW = hasSetback ? W - clamp(Math.min(W, D) * 0.05, 0.25, 0.85) * 1.4 : W;
  const topD = hasSetback ? D - clamp(Math.min(W, D) * 0.05, 0.25, 0.85) : D;
  const topZ = hasSetback ? -clamp(Math.min(W, D) * 0.05, 0.25, 0.85) * 0.5 : 0;
  massTrim.addCorniceProfile(0, H - 0.34, topZ, topW, Math.min(0.24, sidePad + 0.04), null, cTrim, {
    wrapRect: [topW + 0.02, topD + 0.02],
    height: 0.34,
  });

  // Corner pilasters wrapping full height (accented per architectural style)
  const pilW = clamp(W * 0.05, 0.24, 0.56);
  const pilProj = Math.min(0.09, sideProj * 0.72);
  const pilH = hasSetback ? H - floorH - CURB_Y : H - CURB_Y;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (halfW - pilW * 0.35);
      const pz = sz * (halfD - pilW * 0.35);
      massTrim.addBox(px, CURB_Y + pilH * 0.5, pz, pilW + pilProj, pilH, pilW + pilProj, style === "modernist_gdl" ? cWallAlt : cCantera, { skipBottom: true });
      massTrim.addBox(px, CURB_Y + 0.32, pz, pilW + pilProj + 0.08, 0.64, pilW + pilProj + 0.08, shadeColor(cCantera, 0.90), { skipBottom: true });
      if (style === "art_deco_vallarta") {
        massDark.addBox(px, CURB_Y + pilH * 0.5, pz + sz * (pilW * 0.5 + pilProj * 0.45), 0.06, pilH - 0.6, 0.04, cDark);
      }
    }
  }

  // Colonial terracotta eave skirt along front upper facade
  if (style === "colonial_tapatio") {
    const skirtY = H - 0.46;
    const nSkirt = clamp(Math.round(W / 0.42), 8, 34);
    const stepX = (W - 0.2) / nSkirt;
    for (let i = 0; i < nSkirt; i++) {
      const tx = -halfW + 0.1 + (i + 0.5) * stepX;
      massTile.addCylinder(tx, skirtY, halfD + 0.14, 0.09, 0.075, 0.36, 6, shadeColor(cTerracotta, 0.88 + rng() * 0.2), { phase: 0.2 });
    }
  }

  // Rainwater downspout on front-right or front-left corner
  const pipeX = doorX >= 0 ? -halfW + 0.24 : halfW - 0.24;
  massDark.addCylinder(pipeX, CURB_Y, halfD + 0.07, 0.048, 0.048, pilH - 0.32, 8, cDark);
  for (let py = CURB_Y + 0.8; py < pilH - 0.2; py += 2.2) {
    massDark.addRing(pipeX, py, halfD + 0.07, 0.045, 0.072, 0.06, 8, cBrass);
  }

  // ---------------------------------------------------------------------------
  // 3. ENTRANCE_MAIN (open recessed lobby alcove on +Z, never blocked)
  // ---------------------------------------------------------------------------
  const lobbyFloorTop = CURB_Y + 0.04;
  // Interior lobby floor & threshold slab
  entTrim.addBox(doorX, CURB_Y + 0.02, alcoveBackZ + alcoveD * 0.5 + 0.04, doorW + 0.08, 0.04, alcoveD + 0.08, cLobbyFloor);
  // Interior side wall linings (pulled 0.03m inward so zero z-fighting with main wall opening)
  entWall.addBox(doorX - doorW * 0.5 + 0.04, CURB_Y + doorH * 0.5, alcoveBackZ + alcoveD * 0.5, 0.08, doorH, alcoveD - 0.02, cLobbyWall);
  entWall.addBox(doorX + doorW * 0.5 - 0.04, CURB_Y + doorH * 0.5, alcoveBackZ + alcoveD * 0.5, 0.08, doorH, alcoveD - 0.02, cLobbyWall);
  // Interior ceiling soffit + recessed warm ceiling downlight
  entWall.addBox(doorX, CURB_Y + doorH - 0.04, alcoveBackZ + alcoveD * 0.5, doorW - 0.02, 0.08, alcoveD - 0.02, shadeColor(cLobbyWall, 0.90));
  entBrass.addRing(doorX, CURB_Y + doorH - 0.11, alcoveBackZ + alcoveD * 0.55, 0.10, 0.16, 0.04, 10, cBrass);
  entLit.addCylinder(doorX, CURB_Y + doorH - 0.10, alcoveBackZ + alcoveD * 0.55, 0.10, 0.10, 0.025, 10, cGlassLit);

  // Recessed back portal wall (at alcoveBackZ) holding double parota door + glazed transom + sidelights
  const backZ = alcoveBackZ + 0.05;
  const innerW = doorW - 0.16;
  const transomH = clamp(doorH * 0.22, 0.42, 0.68);
  const leafH = doorH - 0.08 - transomH - 0.08;
  const leafW = clamp(innerW * 0.58, 0.85, 1.85);
  const sidelightW = Math.max(0.0, (innerW - leafW) * 0.5);

  entTrim.addBox(doorX, lobbyFloorTop + (doorH - 0.08) * 0.5, backZ - 0.04, doorW - 0.08, doorH - 0.08, 0.08, cLobbyWall);
  // Double wood door leaves with raised panels & brass pull bars
  for (const s of [-1, 1]) {
    const lx = doorX + s * (leafW * 0.25);
    const lw = leafW * 0.48;
    entWood.addBox(lx, lobbyFloorTop + leafH * 0.5, backZ + 0.03, lw, leafH, 0.07, cWood);
    entWood.addBox(lx, lobbyFloorTop + leafH * 0.26, backZ + 0.07, lw * 0.72, leafH * 0.34, 0.035, shadeColor(cWood, 0.84));
    entWood.addBox(lx, lobbyFloorTop + leafH * 0.70, backZ + 0.07, lw * 0.72, leafH * 0.34, 0.035, shadeColor(cWood, 0.84));
    entBrass.addCylinder(doorX + s * 0.09, lobbyFloorTop + 0.88, backZ + 0.11, 0.018, 0.018, 0.44, 6, cBrass);
  }
  // Door jamb frame & transom rail
  entDark.addBox(doorX, lobbyFloorTop + leafH + 0.04, backZ + 0.05, innerW, 0.08, 0.10, cDark);
  entLit.addBox(doorX, lobbyFloorTop + leafH + 0.08 + transomH * 0.5, backZ + 0.02, innerW - 0.08, transomH - 0.04, 0.04, cGlassLit);
  // Transom mullions
  const nTMul = clamp(Math.round(innerW / 0.48), 2, 7);
  for (let i = 1; i < nTMul; i++) {
    const mx = doorX - innerW * 0.5 + (innerW * i) / nTMul;
    entDark.addBox(mx, lobbyFloorTop + leafH + 0.08 + transomH * 0.5, backZ + 0.05, 0.035, transomH, 0.06, cDark);
  }
  // Sidelights flanking double door
  if (sidelightW > 0.18) {
    for (const s of [-1, 1]) {
      const sx = doorX + s * (leafW * 0.5 + sidelightW * 0.5);
      entDark.addBox(doorX + s * (leafW * 0.5 + 0.02), lobbyFloorTop + leafH * 0.5, backZ + 0.05, 0.045, leafH, 0.09, cDark);
      entGlass.addBox(sx, lobbyFloorTop + leafH * 0.5 + 0.25, backZ + 0.02, sidelightW - 0.06, Math.max(0.5, leafH - 0.6), 0.03, cGlass);
      entWood.addBox(sx, lobbyFloorTop + 0.26, backZ + 0.03, sidelightW - 0.02, 0.52, 0.06, shadeColor(cWood, 0.88));
    }
  }

  // Exterior carved portal surround on +Z framing the open alcove
  const jW = clamp(doorW * 0.11, 0.18, 0.34);
  const jD = clamp(sidewalkD * 0.24, 0.16, 0.30);
  for (const s of [-1, 1]) {
    const jx = doorX + s * (doorW * 0.5 + jW * 0.48);
    entTrim.addBox(jx, CURB_Y + (doorH + 0.22) * 0.5, halfD + jD * 0.45, jW, doorH + 0.22, jD, cCantera, { skipBottom: true });
    entTrim.addBox(jx, CURB_Y + 0.24, halfD + jD * 0.52, jW + 0.08, 0.48, jD + 0.08, shadeColor(cCantera, 0.88), { skipBottom: true });
    entTrim.addBox(jx, CURB_Y + doorH + 0.08, halfD + jD * 0.55, jW + 0.10, 0.14, jD + 0.10, shadeColor(cCantera, 1.06));
  }
  // Lintel / arch hood over entrance_main
  if (style === "colonial_tapatio" && doorH >= 2.55) {
    const archH = clamp(headerH + 0.35, 0.52, 0.90);
    entTrim.addArch(doorX, CURB_Y + doorH - 0.10, halfD + jD * 0.42, doorW + jW * 2.1, archH, jD * 0.95, clamp(jW * 0.85, 0.16, 0.28), 14, cCantera, {
      keystone: true,
      spandrel: false,
    });
  } else {
    entTrim.addBox(doorX, CURB_Y + doorH + 0.18, halfD + jD * 0.50, doorW + jW * 2.24, 0.24, jD + 0.10, cTrim);
    // Cantilevered marquee / marquesina canopy
    const canopyD = clamp(sidewalkD * 0.54, 0.40, 1.02);
    entDark.addBox(doorX, CURB_Y + doorH + 0.22, halfD + canopyD * 0.5, doorW + jW * 2.4, 0.11, canopyD, style === "modernist_gdl" ? cWood : cDark);
    entTrim.addBox(doorX, CURB_Y + doorH + 0.29, halfD + canopyD * 0.5, doorW + jW * 2.48, 0.05, canopyD + 0.05, cBrass);
  }

  // Flanking warm brass entrance sconces
  for (const s of [-1, 1]) {
    const sx = doorX + s * (doorW * 0.5 + jW + 0.16);
    if (Math.abs(sx) < halfW - 0.18) {
      const sy = CURB_Y + Math.min(2.15, doorH * 0.78);
      entDark.addBox(sx, sy, halfD + 0.09, 0.10, 0.22, 0.08, cDark);
      entBrass.addCylinder(sx, sy - 0.06, halfD + 0.18, 0.055, 0.072, 0.18, 8, cBrass);
      entLit.addSphere(sx, sy + 0.03, halfD + 0.18, 0.058, 0.085, 0.058, 6, 8, cGlassLit);
    }
  }

  // ---------------------------------------------------------------------------
  // 4. FACADE_WINDOWS (recessed windows, mullions, shutters, balconies)
  // ---------------------------------------------------------------------------
  function placeWindow(fx, fy, fz, winW, winH, faceNormal, opts = {}) {
    const isZ = faceNormal === "+Z" || faceNormal === "-Z";
    const sgn = (faceNormal === "+Z" || faceNormal === "+X") ? 1 : -1;
    const isLit = Boolean(opts.lit);
    const hasBalc = Boolean(opts.balcony);
    const hasShutters = Boolean(opts.shutters);
    const frameT = 0.075;
    const proj = 0.085;
    const glassMat = isLit ? winLit : winGlass;
    const glassCol = isLit ? cGlassLit : cGlass;

    const place = (mb, lx, ly, lz, sx, sy, sz, col) => {
      if (isZ) mb.addBox(fx + lx, fy + ly, fz + sgn * lz, sx, sy, sz, col);
      else mb.addBox(fx + sgn * lz, fy + ly, fz + lx, sz, sy, sx, col);
    };

    // Dark recessed glass pane & perimeter metal frame
    place(glassMat, 0, 0, 0.018, winW - 0.06, winH - 0.06, 0.032, glassCol);
    place(winFrame, -winW * 0.5 + frameT * 0.5, 0, 0.045, frameT, winH, 0.08, cDark);
    place(winFrame, winW * 0.5 - frameT * 0.5, 0, 0.045, frameT, winH, 0.08, cDark);
    place(winFrame, 0, winH * 0.5 - frameT * 0.5, 0.045, winW, frameT, 0.08, cDark);
    place(winFrame, 0, -winH * 0.5 + frameT * 0.5, 0.045, winW, frameT, 0.08, cDark);

    // Interior mullions
    place(winFrame, 0, 0, 0.048, 0.042, winH - frameT, 0.06, cDark);
    place(winFrame, 0, winH * 0.14, 0.048, winW - frameT, 0.038, 0.06, cDark);

    // Carved stone/cantera surround, projecting sill & header lintel
    const trW = 0.095;
    place(winTrim, -winW * 0.5 - trW * 0.45, 0, proj * 0.48, trW, winH + 0.08, proj, cCantera);
    place(winTrim, winW * 0.5 + trW * 0.45, 0, proj * 0.48, trW, winH + 0.08, proj, cCantera);
    place(winTrim, 0, winH * 0.5 + 0.075, proj * 0.62, winW + trW * 2.25, 0.15, proj + 0.04, cTrim);
    place(winTrim, 0, -winH * 0.5 - 0.06, proj * 0.85, winW + trW * 2.35, 0.12, proj + 0.09, shadeColor(cTrim, 0.94));

    if (hasShutters) {
      const shW = clamp(winW * 0.28, 0.22, 0.42);
      for (const s of [-1, 1]) {
        place(winWood, s * (winW * 0.5 + trW + shW * 0.5 + 0.01), 0, 0.06, shW, winH - 0.04, 0.048, cWood);
      }
    }

    if (hasBalc) {
      const bW = winW + 0.42;
      const bD = Math.min(balcProj, opts.maxProj ?? balcProj);
      const bY = -winH * 0.5 - 0.12;
      place(winTrim, 0, bY, bD * 0.5, bW, 0.11, bD, shadeColor(cCantera, 0.92));
      // Decorative corbel brackets under balcony slab
      for (const s of [-1, 1]) {
        place(winTrim, s * (bW * 0.36), bY - 0.12, bD * 0.34, 0.11, 0.18, bD * 0.68, cTrim);
      }
      // Top & bottom wrought-iron balcony rails
      const railH = 0.86;
      place(winFrame, 0, bY + railH, bD - 0.04, bW - 0.06, 0.045, 0.055, cDark);
      place(winFrame, 0, bY + 0.14, bD - 0.04, bW - 0.06, 0.036, 0.045, cDark);
      for (const s of [-1, 1]) {
        place(winFrame, s * (bW * 0.5 - 0.04), bY + railH * 0.5, bD * 0.5, 0.045, railH, bD - 0.06, cDark);
      }
      // Front balusters
      const nBal = clamp(Math.floor(bW / 0.19), 5, 11);
      for (let bi = 0; bi < nBal; bi++) {
        const bx = -(bW * 0.46) + (bW * 0.92 * bi) / (nBal - 1);
        const cx = isZ ? fx + bx : fx + sgn * (bD - 0.04);
        const cz = isZ ? fz + sgn * (bD - 0.04) : fz + bx;
        winFrame.addCylinder(cx, fy + bY + 0.06, cz, 0.016, 0.016, railH - 0.06, 5, cDark);
      }
    }
  }

  // Balanced facade window grids (capped so huge blocks never exceed triMax)
  const frontCols = clamp(Math.round(W / 3.4), 2, Math.min(upperStories >= 4 ? 6 : 8, Math.max(2, Math.floor(W / 2.2))));
  const sideCols = clamp(Math.round(D / 3.8), 1, Math.min(upperStories >= 4 ? 3 : 5, Math.max(1, Math.floor(D / 2.4))));
  const winWBase = clamp((W / frontCols) * 0.44, 0.85, 1.55);
  const winW = Math.min(winWBase, W / frontCols - 0.72);
  const sideWinW = clamp((D / sideCols) * 0.42, 0.82, 1.48);

  const balconySpots = [];
  const frontWinCenters = [];
  const sideWinCenters = [];

  // Ground-floor flanking windows on +Z
  for (let i = 0; i < frontCols; i++) {
    const wx = -halfW + (W * (i + 0.5)) / frontCols;
    if (Math.abs(wx - doorX) < doorW * 0.5 + winW * 0.55 + 0.42) continue;
    if (Math.abs(wx) > halfW - winW * 0.5 - 0.45) continue;
    placeWindow(wx, CURB_Y + gfH * 0.55, halfD, winW, Math.min(1.65, gfH * 0.52), "+Z", {
      lit: rng() > 0.55,
      shutters: style === "colonial_tapatio",
    });
    frontWinCenters.push({ x: wx, y: CURB_Y + gfH * 0.55, w: winW, h: Math.min(1.65, gfH * 0.52) });
  }

  // Upper-floor windows on +Z (front hero), -Z (rear), +X / -X (sides)
  const upperWinH = clamp(floorH * 0.52, 1.25, 1.95);
  for (let s = 0; s < upperStories; s++) {
    const isTopSetback = hasSetback && s === upperStories - 1;
    const sb = isTopSetback ? clamp(Math.min(W, D) * 0.05, 0.25, 0.85) : 0;
    const fW = isTopSetback ? W - sb * 1.4 : W;
    const fD = isTopSetback ? D - sb : D;
    const fzFront = isTopSetback ? halfD - sb : halfD;
    const fzBack = -halfD;
    const fxSide = fW * 0.5;
    const fy = upperStart + s * floorH + floorH * 0.52;

    const colsHere = isTopSetback ? Math.max(1, frontCols - 1) : frontCols;
    for (let i = 0; i < colsHere; i++) {
      const wx = -fW * 0.5 + (fW * (i + 0.5)) / colsHere;
      const wHere = Math.min(winW, fW / colsHere - 0.65);
      if (wHere < 0.65) continue;
      const wantBalc = !isTopSetback && (i % 2 === 0 || colsHere <= 3) && style !== "modernist_gdl";
      placeWindow(wx, fy, fzFront, wHere, upperWinH, "+Z", {
        lit: rng() > 0.60,
        balcony: wantBalc,
        shutters: style === "colonial_tapatio" && i % 2 === 1,
        maxProj: balcProj,
      });
      if (wantBalc) {
        balconySpots.push({ x: wx, y: fy - upperWinH * 0.5 - 0.12, z: fzFront, w: wHere + 0.42, d: balcProj, side: "+Z" });
      }
      frontWinCenters.push({ x: wx, y: fy, w: wHere, h: upperWinH, z: fzFront });
    }

    // Rear facade windows (-Z)
    const rearCols = Math.max(1, Math.min(colsHere, upperStories >= 4 ? 3 : 5));
    for (let i = 0; i < rearCols; i++) {
      const wx = -fW * 0.5 + (fW * (i + 0.5)) / rearCols;
      const wHere = Math.min(winW, fW / rearCols - 0.72);
      if (wHere < 0.65) continue;
      placeWindow(wx, fy, fzBack, wHere, upperWinH * 0.90, "-Z", {
        lit: rng() > 0.72,
        maxProj: rearPad * 0.6,
      });
    }

    // Side facade windows (±X)
    const sCols = Math.max(1, Math.min(sideCols, isTopSetback ? 3 : 4));
    for (let i = 0; i < sCols; i++) {
      const wz = (isTopSetback ? -sb * 0.5 : 0) - fD * 0.5 + (fD * (i + 0.5)) / sCols;
      const wHere = Math.min(sideWinW, fD / sCols - 0.65);
      if (wHere < 0.65) continue;
      for (const sx of [-1, 1]) {
        placeWindow(sx * fxSide, fy, wz, wHere, upperWinH * 0.92, sx > 0 ? "+X" : "-X", {
          lit: rng() > 0.70,
          maxProj: sideProj,
        });
        sideWinCenters.push({ x: sx * fxSide, y: fy, z: wz, w: wHere, h: upperWinH * 0.92, sx });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. AZOTEA_ROOF (parapet, coping, tinaco, pergola, solar heater, HVAC)
  // ---------------------------------------------------------------------------
  const rW = topW;
  const rD = topD;
  const rZ = topZ;
  const parapetH = clamp(H * 0.062, 0.44, 0.74);
  const parapetT = clamp(Math.min(rW, rD) * 0.055, 0.22, 0.34);

  // Raised roof slab deck (avoids z-fighting with building_mass top at y = H)
  roofWall.addBox(0, H + 0.03, rZ, rW - 0.04, 0.06, rD - 0.04, shadeColor(cCurb, 1.05));

  // Perimeter parapet walls & stone coping caps
  for (const s of [-1, 1]) {
    roofWall.addBox(0, H + parapetH * 0.5, rZ + s * (rD * 0.5 - parapetT * 0.5), rW, parapetH, parapetT, cWallAlt);
    roofTrim.addBox(0, H + parapetH + 0.045, rZ + s * (rD * 0.5 - parapetT * 0.5), rW + 0.08, 0.09, parapetT + 0.09, cCantera);
    roofWall.addBox(s * (rW * 0.5 - parapetT * 0.5), H + parapetH * 0.5, rZ, parapetT, parapetH, rD - parapetT * 2, cWallAlt);
    roofTrim.addBox(s * (rW * 0.5 - parapetT * 0.5), H + parapetH + 0.045, rZ, parapetT + 0.09, 0.09, rD - parapetT * 1.4, cCantera);
  }
  // Art Deco stepped front crown
  if (style === "art_deco_vallarta") {
    const crownW = Math.min(rW * 0.52, doorW + 2.4);
    roofTrim.addBox(doorX * 0.5, H + parapetH + 0.24, rZ + rD * 0.5 - parapetT * 0.5, crownW, 0.38, parapetT + 0.04, cTrim);
    roofTrim.addBox(doorX * 0.5, H + parapetH + 0.48, rZ + rD * 0.5 - parapetT * 0.5, crownW * 0.62, 0.16, parapetT + 0.06, cCantera);
  }

  // Interior safe bounds on azotea deck
  const rDeckXMin = -rW * 0.5 + parapetT + 0.52;
  const rDeckXMax = rW * 0.5 - parapetT - 0.52;
  const rDeckZMin = rZ - rD * 0.5 + parapetT + 0.52;
  const rDeckZMax = rZ + rD * 0.5 - parapetT - 0.52;
  const availH = Math.max(0.85, maxRoofTop - H - 0.08);

  // Ribbed dark warm-charcoal tinaco water tank on masonry pedestal
  const tinacoX = clamp(rDeckXMin + 0.45, rDeckXMin, rDeckXMax);
  const tinacoZ = clamp(rDeckZMin + 0.45, rDeckZMin, rDeckZMax);
  const pedH = clamp(availH * 0.22, 0.18, 0.34);
  const tankR = clamp(Math.min(rW, rD) * 0.11, 0.36, 0.56);
  const tankH = clamp(availH * 0.56, 0.62, 0.96);
  roofWall.addBox(tinacoX, H + 0.06 + pedH * 0.5, tinacoZ, tankR * 2.05, pedH, tankR * 2.05, cCantera);
  const tBaseY = H + 0.06 + pedH;
  roofDark.addCylinder(tinacoX, tBaseY, tinacoZ, tankR, tankR, tankH, 14, cTinaco, { rings: 2 });
  for (let ri = 1; ri <= 3; ri++) {
    roofDark.addRing(tinacoX, tBaseY + tankH * (ri * 0.22), tinacoZ, tankR - 0.01, tankR + 0.032, 0.045, 14, shadeColor(cTinaco, 1.18));
  }
  roofDark.addLathe(tinacoX, tBaseY + tankH, tinacoZ, [
    [tankR, 0], [tankR * 0.88, 0.09], [tankR * 0.44, 0.14], [tankR * 0.36, 0.20], [0.02, 0.20],
  ], 14, shadeColor(cTinaco, 0.92));

  // Parota timber pergola frame over front-right rooftop corner (if room allows)
  const pergW = clamp(rW * 0.40, 1.35, 3.8);
  const pergD = clamp(rD * 0.38, 1.35, 3.4);
  const pergX = clamp(rDeckXMax - pergW * 0.5 + 0.1, rDeckXMin + pergW * 0.4, rDeckXMax - pergW * 0.4);
  const pergZ = clamp(rDeckZMax - pergD * 0.5 + 0.1, rDeckZMin + pergD * 0.4, rDeckZMax - pergD * 0.4);
  const pergH = clamp(availH * 0.88, 0.95, 1.50);
  if (rW >= 4.2 && rD >= 4.2) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        roofWood.addBox(pergX + sx * (pergW * 0.44), H + 0.06 + pergH * 0.5, pergZ + sz * (pergD * 0.44), 0.11, pergH, 0.11, cWood);
      }
    }
    for (const sz of [-1, 1]) {
      roofWood.addBox(pergX, H + 0.06 + pergH, pergZ + sz * (pergD * 0.44), pergW + 0.22, 0.12, 0.12, shadeColor(cWood, 0.90));
    }
    const nRafters = clamp(Math.round(pergW / 0.34), 4, 12);
    for (let i = 0; i < nRafters; i++) {
      const rx = pergX - pergW * 0.48 + (pergW * 0.96 * i) / (nRafters - 1);
      roofWood.addBox(rx, H + 0.06 + pergH + 0.075, pergZ, 0.055, 0.075, pergD + 0.20, shadeColor(cWood, 1.06));
    }
  }

  // HVAC condenser unit on roof deck
  const hvacX = clamp(rDeckXMax - 0.55, rDeckXMin, rDeckXMax);
  const hvacZ = clamp(rDeckZMin + 0.55, rDeckZMin, rDeckZMax);
  roofDark.addBox(hvacX, H + 0.34, hvacZ, 0.82, 0.56, 0.52, cHvac);
  roofDark.addRing(hvacX - 0.12, H + 0.62, hvacZ, 0.14, 0.21, 0.05, 10, cDark);
  for (let i = 0; i < 4; i++) {
    roofDark.addBox(hvacX + 0.24, H + 0.20 + i * 0.09, hvacZ + 0.27, 0.26, 0.025, 0.03, cDark);
  }

  // Warm solar water heater manifold (graphite/amber tubes, zero blue!)
  const solX = clamp(0, rDeckXMin + 0.4, rDeckXMax - 0.4);
  const solZ = clamp(rDeckZMin + 0.72, rDeckZMin, rDeckZMax);
  if (rW >= 5.0 && rD >= 4.4) {
    roofTrim.addCylinder(solX, H + 0.62, solZ - 0.30, 0.16, 0.16, 0.04, 10, cBrass);
    roofDark.addBox(solX, H + 0.58, solZ - 0.30, 1.15, 0.28, 0.28, shadeColor(cHvac, 0.86));
    const nTubes = 6;
    for (let ti = 0; ti < nTubes; ti++) {
      const tx = solX - 0.48 + (0.96 * ti) / (nTubes - 1);
      roofGlass.addTube([[tx, H + 0.50, solZ - 0.22], [tx, H + 0.16, solZ + 0.42]], 0.032, 6, cGlass);
    }
  }

  // Corner roof stone finials / cap accents
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fx = sx * (rW * 0.5 - parapetT * 0.5);
      const fz = rZ + sz * (rD * 0.5 - parapetT * 0.5);
      const baseY = H + parapetH + 0.09;
      roofTrim.addCylinder(fx, baseY, fz, 0.11, 0.075, 0.22, 8, cCantera);
      roofTrim.addSphere(fx, baseY + 0.28, fz, 0.085, 0.095, 0.085, 5, 8, cTrim);
    }
  }

  // ---------------------------------------------------------------------------
  // 6. ADAPTIVE DETERMINISTIC DETAIL PASS (hits Wave-18 targetTris cleanly)
  // ---------------------------------------------------------------------------
  // Tier A: Terracotta barrel-tile coping ribs along front & side parapets
  if (curTris() < triGoalLow) {
    const nFrontTiles = clamp(Math.floor(rW / 0.28), 8, 60);
    for (let i = 0; i < nFrontTiles && curTris() < triGoalLow; i++) {
      const tx = -rW * 0.48 + (rW * 0.96 * i) / Math.max(1, nFrontTiles - 1);
      roofTile.addCylinder(tx, H + parapetH + 0.08, rZ + rD * 0.5 - parapetT * 0.5, 0.072, 0.056, parapetT + 0.14, 7, shadeColor(cTerracotta, 0.90 + (i % 3) * 0.06));
      if (curTris() < triGoalLow) {
        roofTile.addCylinder(tx, H + parapetH + 0.08, rZ - rD * 0.5 + parapetT * 0.5, 0.072, 0.056, parapetT + 0.12, 7, shadeColor(cTerracotta, 0.86 + (i % 3) * 0.05));
      }
    }
  }

  // Tier B: Sidewalk terracotta planters with ribbed rims & sculptural agave/shrub lobes
  const planterXs = [];
  const pLeft = doorX - doorW * 0.5 - jW - 0.48;
  const pRight = doorX + doorW * 0.5 + jW + 0.48;
  if (pLeft > -halfW + 0.24) planterXs.push(pLeft);
  if (pRight < halfW - 0.24) planterXs.push(pRight);
  if (planterXs.length === 0 && W >= 4.2) {
    planterXs.push(-halfW + 0.36, halfW - 0.36);
  }
  const pRad = clamp(sidewalkD * 0.22, 0.14, 0.24);
  const pZ = halfD + clamp(sidewalkD * 0.44, pRad + 0.10, Math.max(pRad + 0.10, sidewalkD - bevelRun - pRad - 0.08));
  for (const px of planterXs) {
    if (curTris() >= triGoalLow) break;
    curbTile.addCylinder(px, CURB_Y, pZ, pRad * 0.72, pRad, 0.42, 12, cTerracotta);
    curbTrim.addRing(px, CURB_Y + 0.37, pZ, pRad * 0.74, pRad * 1.08, 0.065, 12, shadeColor(cTerracotta, 1.12));
    for (let li = 0; li < 6; li++) {
      const a = (Math.PI * 2 * li) / 6;
      curbFoliage.addSphere(px + Math.cos(a) * pRad * 0.45, CURB_Y + 0.56, pZ + Math.sin(a) * pRad * 0.45, pRad * 0.52, pRad * 0.68, pRad * 0.52, 6, 8, shadeColor(cFoliage, 0.88 + li * 0.04));
    }
    curbFoliage.addSphere(px, CURB_Y + 0.70, pZ, pRad * 0.58, pRad * 0.82, pRad * 0.58, 6, 8, shadeColor(cFoliage, 1.08));
  }

  // Tier C: Turned wrought-iron collars & finials on balcony balusters + celosia louvers
  for (const b of balconySpots) {
    if (curTris() >= triGoalLow) break;
    const nFin = clamp(Math.floor(b.w / 0.22), 5, 11);
    for (let k = 0; k < nFin && curTris() < triGoalLow; k++) {
      const bx = b.x - b.w * 0.44 + (b.w * 0.88 * k) / Math.max(1, nFin - 1);
      winFrame.addSphere(bx, b.y + 0.50, b.z + b.d - 0.04, 0.028, 0.038, 0.028, 5, 6, cBrass);
      winFrame.addSphere(bx, b.y + 0.88, b.z + b.d - 0.04, 0.026, 0.032, 0.026, 5, 6, cDark);
    }
  }

  // Tier D: Cornice dentil moldings wrapped along +Z and -Z rooflines
  if (curTris() < triGoalLow) {
    const dentStep = 0.34;
    const nDent = clamp(Math.floor(topW / dentStep), 8, 56);
    for (let i = 0; i < nDent && curTris() < triGoalLow; i++) {
      const dx = -topW * 0.47 + (topW * 0.94 * i) / Math.max(1, nDent - 1);
      massTrim.addCylinder(dx, H - 0.34, topZ + topD * 0.5 + 0.09, 0.045, 0.055, 0.14, 6, cCantera);
      if (curTris() < triGoalLow) {
        massTrim.addCylinder(dx, H - 0.34, topZ - topD * 0.5 - 0.09, 0.045, 0.055, 0.14, 6, cCantera);
      }
    }
  }

  // Tier E: Facade vertical parota celosia / louver screen strips beside front/side windows
  let louverPass = 0;
  while (curTris() < triGoalLow && louverPass < 10) {
    const list = louverPass % 2 === 0 ? frontWinCenters : sideWinCenters;
    if (list.length === 0) {
      louverPass++;
      continue;
    }
    for (const w of list) {
      if (curTris() >= triGoalLow) break;
      const offsetBand = (louverPass >= 2 ? 0.05 : 0.03) + Math.floor(louverPass / 2) * 0.015;
      const nSlats = 5;
      for (let k = 0; k < nSlats && curTris() < triGoalLow; k++) {
        const ySlat = w.y - w.h * 0.38 + (w.h * 0.76 * k) / (nSlats - 1);
        if (louverPass % 2 === 0) {
          const zSlat = (w.z ?? halfD) + clamp(offsetBand, 0.055, 0.14);
          winWood.addCylinder(w.x - w.w * 0.44, ySlat, zSlat, 0.014, 0.014, w.h * 0.10, 6, shadeColor(cWood, 0.90 + k * 0.03));
          winWood.addCylinder(w.x + w.w * 0.44, ySlat, zSlat, 0.014, 0.014, w.h * 0.10, 6, shadeColor(cWood, 0.90 + k * 0.03));
        } else {
          const xSlat = w.x + w.sx * clamp(offsetBand, 0.055, 0.11);
          winWood.addCylinder(xSlat, ySlat, w.z - w.w * 0.42, 0.014, 0.014, w.h * 0.10, 6, shadeColor(cWood, 0.92 + k * 0.02));
        }
      }
    }
    louverPass++;
  }

  // Tier F: Rooftop masonry coping studs, planter urns & terrace louvers (smooth shared-vertex cylinders/spheres)
  let roofRow = 0;
  while (curTris() < triGoalLow && roofRow < 24) {
    const spanX = Math.max(0.6, rDeckXMax - rDeckXMin);
    const spanZ = Math.max(0.6, rDeckZMax - rDeckZMin);
    const rzRow = rDeckZMin + ((roofRow + 0.5) * spanZ) / 24;
    const nCols = clamp(Math.floor(spanX / 0.38), 5, 18);
    for (let ci = 0; ci < nCols && curTris() < triGoalLow; ci++) {
      const rx = rDeckXMin + (spanX * ci) / Math.max(1, nCols - 1);
      const vMode = (roofRow + ci) % 3;
      if (vMode === 0) {
        roofTile.addCylinder(rx, H + 0.06, rzRow, 0.06, 0.08, 0.16, 8, shadeColor(cTerracotta, 0.88 + (ci % 4) * 0.04));
        roofFoliage.addSphere(rx, H + 0.28, rzRow, 0.085, 0.095, 0.085, 6, 8, shadeColor(cFoliage, 0.88 + (roofRow % 4) * 0.05));
      } else if (vMode === 1) {
        roofTrim.addCylinder(rx, H + 0.06, rzRow, 0.055, 0.045, 0.12, 8, cCantera);
        roofDark.addRing(rx, H + 0.12, rzRow, 0.032, 0.068, 0.04, 8, cDark);
      } else {
        roofWood.addCylinder(rx, H + 0.06, rzRow, 0.042, 0.042, 0.10, 8, cWood);
        roofTrim.addSphere(rx, H + 0.19, rzRow, 0.048, 0.052, 0.048, 5, 8, cBrass);
      }
    }
    roofRow++;
  }

  // Final safety cap check note: triGoalHigh leaves large headroom under triMax
  void triGoalHigh;

  const nodeCurb = scene.addNode({ name: "banqueta_curb", mesh: grpCurb.index });
  const nodeMass = scene.addNode({ name: "building_mass", mesh: grpMass.index });
  const nodeWin = scene.addNode({ name: "facade_windows", mesh: grpWin.index });
  const nodeEnt = scene.addNode({ name: "entrance_main", mesh: grpEnt.index });
  const nodeRoof = scene.addNode({ name: "azotea_roof", mesh: grpRoof.index });

  scene.addNode({
    name: SHARD.id + "_Root",
    children: [nodeCurb, nodeMass, nodeWin, nodeEnt, nodeRoof],
    isRoot: true,
  });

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
    uiAccentHex: uiAccent,
    parts: SHARD.requiredParts,
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");

  return { stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { stats } = build();
  console.log("[BUILT] " + SHARD.id + ": " + stats.triangles + " tris, " + stats.kb + " KB, minY=" + stats.bboxMin[1]);
}
