#!/usr/bin/env node
/**
 * Standalone Procedural glTF 2.0 (.glb) Builder for Guadalajara Shard B0132
 * License: MIT | Zero external dependencies beyond ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  clamp,
  hexToLinear,
  shadeColor,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD_ID = "B0132";
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

function mulberry32(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashId(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function sanitizeWarmHex(hex, fallback) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Zero-Blue OLED guard: replace cool-blue/cyan tones with warm fallback
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    return fallback;
  }
  return "#" + clean.toUpperCase();
}

function createPrimPool(group, matIdx, baseName, maxVerts = 46000) {
  let cur = null;
  let seq = 0;
  const next = () => {
    cur = group.addPrimitive(matIdx, `${baseName}_${seq++}`);
    return cur;
  };
  return {
    get(reserveVerts = 500) {
      if (!cur || cur.vertexCount + reserveVerts > maxVerts) {
        return next();
      }
      return cur;
    },
  };
}

function buildShard(entry) {
  const seed = hashId(entry.id);
  const rng = mulberry32(seed);

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(1, Math.round(entry.floors || 2));
  const isCommercial = /comercial|avenida/i.test(String(entry.architecturalStyle || ""));

  // Palette sanitization (Zero-Blue OLED compliant)
  const rawPal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const primaryHex = sanitizeWarmHex(rawPal[0], "#B8A99A");
  const trimHex = sanitizeWarmHex(rawPal[1], "#E8DDD0");
  const accentHex = sanitizeWarmHex(rawPal[2], "#C88A5A");
  const stoneHex = sanitizeWarmHex(rawPal[3], "#D9C3A8");
  const darkHex = sanitizeWarmHex(rawPal[4], "#4E4239");
  const uiAccentHex = sanitizeWarmHex(entry.uiAccentHex, "#FF6B00");

  const cPrimary = hexToLinear(primaryHex);
  const cPrimaryAlt = shadeColor(cPrimary, 0.90 + rng() * 0.08);
  const cTrim = hexToLinear(trimHex);
  const cAccent = hexToLinear(accentHex);
  const cStone = hexToLinear(stoneHex);
  const cDark = hexToLinear(darkHex);
  const cConcrete = hexToLinear("#9A958B");
  const cCurb = hexToLinear("#B0AA9E");
  const cSoil = hexToLinear("#4D3B2B");
  const cBark = hexToLinear("#4E3524");
  const cFoliage = hexToLinear(rng() > 0.45 ? "#2D5A3C" : "#3E6B42");
  const cIron = hexToLinear("#2A2622");
  const cBronze = hexToLinear("#7A593C");
  const cGlass = hexToLinear("#28211C");
  const cRoofSlab = hexToLinear(isCommercial ? "#DED7CB" : "#A95E3E");
  const cTinaco = hexToLinear("#23201D");
  const cAmberGlow = hexToLinear(uiAccentHex === "#2D6A4F" ? "#FFB74D" : uiAccentHex);
  const cTactile = hexToLinear("#C9963A");
  const cHvac = hexToLinear("#8B877E");

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);
  const matStucco = scene.addMaterial("GDL_Stucco_Primary", { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.88, metallicFactor: 0.0 });
  const matStone = scene.addMaterial("GDL_Cantera_Trim", { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.82, metallicFactor: 0.0 });
  const matConcrete = scene.addMaterial("GDL_Banqueta_Concrete", { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.92, metallicFactor: 0.0 });
  const matIron = scene.addMaterial("GDL_Herreria_Iron", { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matGlass = scene.addMaterial("GDL_Window_BronzeGlass", { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.14, metallicFactor: 0.35 });
  const matRoof = scene.addMaterial("GDL_Azotea_Waterproof", { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.86, metallicFactor: 0.0 });
  const matFoliage = scene.addMaterial("GDL_Botanical_Foliage", { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.84, metallicFactor: 0.0 });
  const matEmissive = scene.addMaterial("GDL_Warm_Amber_Sconce", {
    baseColorFactor: [1, 0.82, 0.45, 1],
    emissiveFactor: [0.95, 0.52, 0.14],
    roughnessFactor: 0.25,
    metallicFactor: 0.1,
  });

  // Footprint layout: building fills most of W x D; banqueta extends along +Z street front
  const curbH = 0.16;
  const sideMargin = clamp(W * 0.03, 0.25, 0.75);
  const frontApron = clamp(D * 0.16, 1.35, 2.65);
  const rearMargin = clamp(D * 0.025, 0.18, 0.55);

  const bW = Math.max(4.5, W - sideMargin * 0.4);
  const bD = Math.max(3.6, D - frontApron * 0.45 - rearMargin * 0.2);
  const bHalfW = bW * 0.5;
  const bHalfD = bD * 0.5;
  // Center building slightly toward -Z so +Z banqueta apron sits flush inside/along front
  const bCenterZ = -frontApron * 0.12;
  const frontZ = bCenterZ + bHalfD;
  const backZ = bCenterZ - bHalfD;
  const sidewalkFrontZ = frontZ + frontApron;
  const sidewalkBackZ = backZ - rearMargin;
  const sidewalkW = bW + sideMargin * 2;
  const sidewalkCenterZ = (sidewalkFrontZ + sidewalkBackZ) * 0.5;
  const sidewalkD = sidewalkFrontZ - sidewalkBackZ;

  // Height breakdown (base rests strictly at Y = 0.000)
  const parapetH = isCommercial ? 0.92 : 0.72;
  const bodyTopY = Math.max(3.8, H - parapetH);
  const availBodyH = bodyTopY - curbH;
  const floor1H = floors === 1
    ? availBodyH
    : clamp(availBodyH * (isCommercial ? 0.54 : 0.51), 3.45, Math.max(3.65, availBodyH - 2.6));
  const upperH = floors > 1 ? availBodyH - floor1H : 0;
  const wallT = 0.34;

  // Walkable entrance portal dimensions (aligned to +Z)
  const portalW = W < 6.0
    ? Math.min(2.8, W * 0.5)
    : clamp(Math.min(isCommercial ? 3.8 : 3.0, bW * 0.32), 2.6, 3.8);
  const portalH = clamp(floor1H - 0.28, 3.2, Math.min(4.2, floor1H - 0.18));
  const vestD = Math.min(4.8, bD * 0.45);
  const portalHalfW = portalW * 0.5;
  const portalTopY = curbH + portalH;

  // =========================================================================
  // 1. banqueta_016m_curb
  // =========================================================================
  const grpBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const poolCon = createPrimPool(grpBanqueta, matConcrete, "banq_concrete");
  const poolStnB = createPrimPool(grpBanqueta, matStone, "banq_stone");
  const poolIrnB = createPrimPool(grpBanqueta, matIron, "banq_iron");
  const poolFolB = createPrimPool(grpBanqueta, matFoliage, "banq_foliage");
  const poolGlowB = createPrimPool(grpBanqueta, matEmissive, "banq_glow");

  // Main raised 0.16m sidewalk slab grounded strictly at Y = 0.000
  poolCon.get(30).addBox(0, curbH * 0.5, sidewalkCenterZ, sidewalkW, curbH, sidewalkD, cConcrete, { uvScale: 0.35 });

  // Segmented beveled curb stones along +Z street front
  const curbSegTarget = Math.max(6, Math.round(sidewalkW / 1.4));
  const curbSegW = sidewalkW / curbSegTarget;
  for (let i = 0; i < curbSegTarget; i++) {
    const sx = -sidewalkW * 0.5 + (i + 0.5) * curbSegW;
    const isDrive = Math.abs(sx) < portalHalfW + 0.35;
    const ch = isDrive ? curbH * 0.62 : curbH;
    const cz = sidewalkFrontZ + 0.09;
    poolStnB.get(30).addBox(sx, ch * 0.5, cz, curbSegW - 0.03, ch, 0.18, shadeColor(cCurb, i % 2 === 0 ? 1.0 : 0.94));
    // Subtle top bevel strip
    poolStnB.get(24).addBox(sx, ch + 0.012, cz - 0.02, curbSegW - 0.03, 0.024, 0.12, shadeColor(cCurb, 1.06));
  }

  // Tactile warning strip (línea podotáctil) in front of entrance_main
  const tacStartZ = sidewalkFrontZ - 0.42;
  const tacCols = Math.max(6, Math.round((portalW + 0.4) / 0.28));
  for (let i = 0; i < tacCols; i++) {
    const tx = -((portalW + 0.4) * 0.5) + (i + 0.5) * ((portalW + 0.4) / tacCols);
    poolStnB.get(24).addBox(tx, curbH + 0.016, tacStartZ, 0.16, 0.032, 0.28, cTactile);
    poolStnB.get(24).addBox(tx, curbH + 0.034, tacStartZ - 0.06, 0.06, 0.018, 0.06, shadeColor(cTactile, 1.08));
    poolStnB.get(24).addBox(tx, curbH + 0.034, tacStartZ + 0.06, 0.06, 0.018, 0.06, shadeColor(cTactile, 1.08));
  }

  // Recessed entry apron pavers leading from curb to entrance_main
  const paverRows = 3;
  const paverCols = 4;
  const apronD = frontApron - 0.55;
  for (let r = 0; r < paverRows; r++) {
    for (let c = 0; c < paverCols; c++) {
      const px = -portalHalfW + ((c + 0.5) / paverCols) * portalW;
      const pz = frontZ + 0.16 + ((r + 0.5) / paverRows) * apronD;
      poolStnB.get(24).addBox(
        px,
        curbH + 0.008,
        pz,
        (portalW / paverCols) - 0.05,
        0.016,
        (apronD / paverRows) - 0.05,
        shadeColor(cStone, (r + c) % 2 === 0 ? 1.0 : 0.92)
      );
    }
  }

  // Steel bollards flanking entrance apron
  const bollardXOff = Math.min(sidewalkW * 0.5 - 0.35, portalHalfW + 0.55);
  for (const side of [-1, 1]) {
    const bx = side * bollardXOff;
    const bz = sidewalkFrontZ - 0.26;
    poolIrnB.get(60).addCylinder(bx, curbH, bz, 0.075, 0.062, 0.82, 10, cIron);
    poolIrnB.get(60).addCylinder(bx, curbH + 0.82, bz, 0.068, 0.042, 0.08, 10, shadeColor(cBronze, 1.1));
    poolGlowB.get(32).addCylinder(bx, curbH + 0.72, bz, 0.066, 0.066, 0.055, 10, cAmberGlow);
  }

  // Off-asphalt planter pit(s) + Guadalajara tree cluster(s) placed cleanly clear of entrance_main
  const clearSpacePerSide = sidewalkW * 0.5 - (portalHalfW + 0.75);
  const planterSides = clearSpacePerSide >= 0.75 ? [-1, 1] : [1];
  for (const side of planterSides) {
    const px = side * (portalHalfW + 0.75 + Math.max(0.42, clearSpacePerSide * 0.48));
    const clampedPx = clamp(px, -sidewalkW * 0.5 + 0.75, sidewalkW * 0.5 - 0.75);
    const pz = sidewalkFrontZ - clamp(frontApron * 0.48, 0.55, 0.95);
    const pSzX = clamp(Math.min(1.5, clearSpacePerSide * 0.75), 0.72, 1.6);
    const pSzZ = clamp(frontApron * 0.56, 0.72, 1.15);

    // Concrete planter rim (4 sides)
    const rimH = 0.24;
    const rimT = 0.11;
    poolStnB.get(24).addBox(clampedPx, curbH + rimH * 0.5, pz + pSzZ * 0.5, pSzX, rimH, rimT, cStone);
    poolStnB.get(24).addBox(clampedPx, curbH + rimH * 0.5, pz - pSzZ * 0.5, pSzX, rimH, rimT, cStone);
    poolStnB.get(24).addBox(clampedPx - pSzX * 0.5 + rimT * 0.5, curbH + rimH * 0.5, pz, rimT, rimH, pSzZ - rimT, cStone);
    poolStnB.get(24).addBox(clampedPx + pSzX * 0.5 - rimT * 0.5, curbH + rimH * 0.5, pz, rimT, rimH, pSzZ - rimT, cStone);
    // Soil bed
    poolCon.get(24).addBox(clampedPx, curbH + 0.08, pz, pSzX - rimT * 2, 0.16, pSzZ - rimT * 2, cSoil);

    const treeH = clamp(H * (0.48 + rng() * 0.14), 3.4, 5.8);
    poolFolB.get(1800).addTreeCluster(
      clampedPx,
      curbH + 0.14,
      pz,
      isCommercial && W > 20 ? 2 : 1,
      isCommercial && W > 20 ? 0.45 : 0.0,
      treeH,
      cBark,
      cFoliage,
      {
        seed: seed + (side < 0 ? 101 : 202),
        planter: false,
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 10,
        groundY: curbH,
      }
    );
  }

  // Pedestrian street lamp post on left front corner
  const lampX = -sidewalkW * 0.5 + 0.38;
  const lampZ = sidewalkFrontZ - 0.32;
  poolIrnB.get(120).addCylinder(lampX, curbH, lampZ, 0.11, 0.075, 0.65, 10, cIron);
  poolIrnB.get(120).addCylinder(lampX, curbH + 0.65, lampZ, 0.06, 0.042, 3.15, 10, cIron);
  poolIrnB.get(40).addBox(lampX + 0.22, curbH + 3.75, lampZ, 0.52, 0.06, 0.08, cIron);
  poolIrnB.get(40).addBox(lampX + 0.45, curbH + 3.68, lampZ, 0.26, 0.08, 0.20, shadeColor(cIron, 1.15));
  poolGlowB.get(24).addBox(lampX + 0.45, curbH + 3.63, lampZ, 0.20, 0.04, 0.14, cAmberGlow);

  // Additional street lamps for wide blocks
  if (W >= 18) {
    const lampX2 = sidewalkW * 0.5 - 0.38;
    poolIrnB.get(120).addCylinder(lampX2, curbH, lampZ, 0.11, 0.075, 0.65, 10, cIron);
    poolIrnB.get(120).addCylinder(lampX2, curbH + 0.65, lampZ, 0.06, 0.042, 3.15, 10, cIron);
    poolIrnB.get(40).addBox(lampX2 - 0.22, curbH + 3.75, lampZ, 0.52, 0.06, 0.08, cIron);
    poolIrnB.get(40).addBox(lampX2 - 0.45, curbH + 3.68, lampZ, 0.26, 0.08, 0.20, shadeColor(cIron, 1.15));
    poolGlowB.get(24).addBox(lampX2 - 0.45, curbH + 3.63, lampZ, 0.20, 0.04, 0.14, cAmberGlow);
  }

  // =========================================================================
  // 2. primary_building_mass (ground front wall SPLIT around entrance_main!)
  // =========================================================================
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const poolWall = createPrimPool(grpMass, matStucco, "mass_wall");
  const poolTrim = createPrimPool(grpMass, matStone, "mass_stone");

  const leftWallW = bHalfW - portalHalfW;
  const rightWallW = bHalfW - portalHalfW;
  const plinthH = 0.68;

  // Ground floor LEFT & RIGHT front walls (around hollow entrance_main doorway)
  if (leftWallW > 0.08) {
    const lx = -bHalfW + leftWallW * 0.5;
    poolWall.get(24).addBox(lx, curbH + floor1H * 0.5, frontZ - wallT * 0.5, leftWallW, floor1H, wallT, cPrimary);
    poolTrim.get(24).addBox(lx, curbH + plinthH * 0.5, frontZ + 0.025, leftWallW, plinthH, 0.05, cDark);
  }
  if (rightWallW > 0.08) {
    const rx = portalHalfW + rightWallW * 0.5;
    poolWall.get(24).addBox(rx, curbH + floor1H * 0.5, frontZ - wallT * 0.5, rightWallW, floor1H, wallT, cPrimary);
    poolTrim.get(24).addBox(rx, curbH + plinthH * 0.5, frontZ + 0.025, rightWallW, plinthH, 0.05, cDark);
  }
  // Ground floor LINTEL / SPANDREL above doorway
  const spandrelH = floor1H - portalH;
  if (spandrelH > 0.04) {
    poolWall.get(24).addBox(0, portalTopY + spandrelH * 0.5, frontZ - wallT * 0.5, portalW, spandrelH, wallT, cPrimary);
  }

  // Ground floor side walls, rear wall, and recessed solid rear mass behind vestibule
  poolWall.get(24).addBox(-bHalfW + wallT * 0.5, curbH + floor1H * 0.5, bCenterZ, wallT, floor1H, bD, cPrimaryAlt);
  poolWall.get(24).addBox(bHalfW - wallT * 0.5, curbH + floor1H * 0.5, bCenterZ, wallT, floor1H, bD, cPrimaryAlt);
  poolWall.get(24).addBox(0, curbH + floor1H * 0.5, backZ + wallT * 0.5, bW, floor1H, wallT, cPrimaryAlt);
  // Side & rear plinth zoclos
  poolTrim.get(24).addBox(-bHalfW - 0.025, curbH + plinthH * 0.5, bCenterZ, 0.05, plinthH, bD + 0.04, cDark);
  poolTrim.get(24).addBox(bHalfW + 0.025, curbH + plinthH * 0.5, bCenterZ, 0.05, plinthH, bD + 0.04, cDark);
  poolTrim.get(24).addBox(0, curbH + plinthH * 0.5, backZ - 0.025, bW + 0.04, plinthH, 0.05, cDark);

  // Inner solid core behind the hollow vestibule (so building isn't an empty shell behind doorway)
  const coreBackZ = frontZ - vestD;
  const coreD = coreBackZ - (backZ + wallT);
  if (coreD > 0.25) {
    poolWall.get(24).addBox(0, curbH + floor1H * 0.5, (coreBackZ + backZ + wallT) * 0.5, bW - wallT * 2, floor1H, coreD, cPrimaryAlt);
  }
  // Ground floor slab around vestibule sides
  if (leftWallW > wallT) {
    poolWall.get(24).addBox(
      -(portalHalfW + (leftWallW - wallT) * 0.5),
      curbH + floor1H * 0.5,
      frontZ - vestD * 0.5,
      leftWallW - wallT,
      floor1H,
      vestD,
      cPrimaryAlt
    );
  }
  if (rightWallW > wallT) {
    poolWall.get(24).addBox(
      portalHalfW + (rightWallW - wallT) * 0.5,
      curbH + floor1H * 0.5,
      frontZ - vestD * 0.5,
      rightWallW - wallT,
      floor1H,
      vestD,
      cPrimaryAlt
    );
  }

  // Upper floor(s) massing with stepped architectural articulation
  if (upperH > 0.1) {
    const upperY0 = curbH + floor1H;
    const upperStep = isCommercial ? 0.18 : 0.08 + rng() * 0.12;
    const uW = bW + (rng() > 0.5 ? 0.0 : -upperStep);
    const uD = bD - upperStep;
    const uZ = bCenterZ - upperStep * 0.5;
    poolWall.get(24).addBox(0, upperY0 + upperH * 0.5, uZ, uW, upperH, uD, cPrimary);

    // Subtle stepped projecting volume on wider facades
    if (bW >= 12.0) {
      const bayW = bW * (0.28 + rng() * 0.12);
      const bayX = rng() > 0.5 ? bW * 0.24 : -bW * 0.24;
      poolWall.get(24).addBox(bayX, upperY0 + upperH * 0.5, uZ + uD * 0.5 + 0.16, bayW, upperH - 0.08, 0.34, shadeColor(cAccent, 0.96));
    }

    // Horizontal stringcourse belt band between floors
    poolTrim.get(24).addBox(0, upperY0 + 0.09, frontZ + 0.09, bW + 0.26, 0.22, 0.22, cTrim);
    poolTrim.get(24).addBox(0, upperY0 + 0.09, backZ - 0.09, bW + 0.26, 0.22, 0.22, cTrim);
    poolTrim.get(24).addBox(-bHalfW - 0.09, upperY0 + 0.09, bCenterZ, 0.22, 0.22, bD + 0.26, cTrim);
    poolTrim.get(24).addBox(bHalfW + 0.09, upperY0 + 0.09, bCenterZ, 0.22, 0.22, bD + 0.26, cTrim);
  }

  // Upper cornice molding below parapet
  poolTrim.get(24).addBox(0, bodyTopY + 0.08, frontZ + 0.14, bW + 0.34, 0.18, 0.32, cTrim);
  poolTrim.get(24).addBox(0, bodyTopY + 0.08, backZ - 0.14, bW + 0.34, 0.18, 0.32, cTrim);
  poolTrim.get(24).addBox(-bHalfW - 0.14, bodyTopY + 0.08, bCenterZ, 0.32, 0.18, bD + 0.34, cTrim);
  poolTrim.get(24).addBox(bHalfW + 0.14, bodyTopY + 0.08, bCenterZ, 0.32, 0.18, bD + 0.34, cTrim);

  // Corner pilasters framing the facade
  const pilW = clamp(bW * 0.04, 0.28, 0.52);
  for (const sx of [-1, 1]) {
    const px = sx * (bHalfW - pilW * 0.35);
    poolTrim.get(24).addBox(px, curbH + availBodyH * 0.5, frontZ + 0.06, pilW, availBodyH, 0.16, cStone);
    poolTrim.get(24).addBox(px, curbH + availBodyH * 0.5, backZ - 0.06, pilW, availBodyH, 0.16, cStone);
  }

  // =========================================================================
  // 3. street_facade_windows (recessed windows, frames, sills, herrería balconies)
  // =========================================================================
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const poolWTrim = createPrimPool(grpWin, matStone, "win_trim");
  const poolWGlass = createPrimPool(grpWin, matGlass, "win_glass");
  const poolWIron = createPrimPool(grpWin, matIron, "win_iron");

  const addWindowUnit = (wx, wy, wz, winW, winH, face = "+Z", withBalcony = false) => {
    const isZ = face === "+Z" || face === "-Z";
    const sgn = face === "+Z" || face === "+X" ? 1 : -1;
    const frameT = 0.09;
    const frameD = 0.16;

    const place = (dx, dy, dz, sx, sy, sz, pool, color) => {
      if (isZ) {
        pool.get(24).addBox(wx + dx, wy + dy, wz + sgn * dz, sx, sy, sz, color);
      } else {
        pool.get(24).addBox(wx + sgn * dz, wy + dy, wz + dx, sz, sy, sx, color);
      }
    };

    // Deep glass pane
    place(0, 0, 0.015, winW - frameT * 1.4, winH - frameT * 1.4, 0.05, poolWGlass, cGlass);
    // Outer stone frame (4 bars)
    place(0, winH * 0.5 - frameT * 0.5, 0.05, winW, frameT, frameD, poolWTrim, cTrim);
    place(0, -winH * 0.5 + frameT * 0.5, 0.05, winW, frameT, frameD, poolWTrim, cTrim);
    place(-winW * 0.5 + frameT * 0.5, 0, 0.05, frameT, winH, frameD, poolWTrim, cTrim);
    place(winW * 0.5 - frameT * 0.5, 0, 0.05, frameT, winH, frameD, poolWTrim, cTrim);

    // Molded projecting sill (repisón) + lintel cap
    place(0, -winH * 0.5 - 0.055, 0.11, winW + 0.18, 0.09, 0.24, poolWTrim, cStone);
    place(0, winH * 0.5 + 0.075, 0.10, winW + 0.22, 0.13, 0.22, poolWTrim, cStone);

    // Iron mullions (cross grid)
    place(0, 0, 0.055, 0.045, winH - frameT * 1.6, 0.04, poolWIron, cIron);
    place(0, winH * 0.10, 0.055, winW - frameT * 1.6, 0.04, 0.04, poolWIron, cIron);
    place(0, -winH * 0.18, 0.055, winW - frameT * 1.6, 0.038, 0.04, poolWIron, cIron);

    // Optional wrought-iron balcony / Juliette railing (herrería)
    if (withBalcony) {
      const balW = winW + 0.36;
      const balD = isCommercial ? 0.26 : 0.56;
      const balY = wy - winH * 0.5 - 0.08;
      // Balcony slab & brackets
      place(0, -winH * 0.5 - 0.11, balD * 0.5, balW, 0.11, balD, poolWTrim, cStone);
      place(-balW * 0.36, -winH * 0.5 - 0.24, balD * 0.34, 0.12, 0.16, balD * 0.65, poolWTrim, cDark);
      place(balW * 0.36, -winH * 0.5 - 0.24, balD * 0.34, 0.12, 0.16, balD * 0.65, poolWTrim, cDark);
      // Top and bottom railing bars
      const railH = 0.94;
      place(0, -winH * 0.5 - 0.05 + railH, balD - 0.04, balW, 0.055, 0.055, poolWIron, cIron);
      place(0, -winH * 0.5 - 0.05 + 0.08, balD - 0.04, balW, 0.045, 0.045, poolWIron, cIron);
      // Side return bars
      place(-balW * 0.5 + 0.03, -winH * 0.5 - 0.05 + railH, balD * 0.5, 0.045, 0.05, balD, poolWIron, cIron);
      place(balW * 0.5 - 0.03, -winH * 0.5 - 0.05 + railH, balD * 0.5, 0.045, 0.05, balD, poolWIron, cIron);
      // Vertical balusters
      const nBal = Math.max(8, Math.round(balW / 0.14));
      for (let bi = 0; bi <= nBal; bi++) {
        const bx = -balW * 0.5 + 0.04 + (bi / nBal) * (balW - 0.08);
        place(bx, -winH * 0.5 - 0.05 + railH * 0.5, balD - 0.04, 0.026, railH, 0.026, poolWIron, cIron);
      }
      // Subtle center decorative ring/diamond
      place(0, -winH * 0.5 - 0.05 + railH * 0.52, balD - 0.04, 0.22, 0.22, 0.032, poolWIron, cBronze);
    }
  };

  // Ground floor +Z windows strictly OUTSIDE entrance_main opening
  const gfWinY = curbH + floor1H * 0.56;
  const gfWinH = clamp(floor1H * 0.52, 1.45, 2.15);
  const gfWinW = isCommercial ? 2.1 : 1.38;
  for (const side of [-1, 1]) {
    const zoneStart = portalHalfW + 0.55;
    const zoneEnd = bHalfW - pilW - 0.35;
    const avail = zoneEnd - zoneStart;
    if (avail >= 0.85) {
      const count = Math.max(1, Math.min(4, Math.floor(avail / (gfWinW + 0.7))));
      const actualW = Math.min(gfWinW, avail / count - 0.35);
      if (actualW >= 0.65) {
        for (let i = 0; i < count; i++) {
          const wx = side * (zoneStart + ((i + 0.5) / count) * avail);
          addWindowUnit(wx, gfWinY, frontZ + 0.01, actualW, gfWinH, "+Z", false);
        }
      }
    }
  }

  // Upper floor +Z facade windows & balconies
  if (upperH > 1.2) {
    const uWinY = curbH + floor1H + upperH * 0.50;
    const uWinH = clamp(upperH * 0.58, 1.55, 2.15);
    const maxBays = Math.max(2, Math.min(8, Math.floor((bW - 1.4) / 2.6)));
    const spanW = bW - pilW * 2 - 0.8;
    const uWinW = clamp(spanW / maxBays - 0.95, 1.15, isCommercial ? 2.3 : 1.58);
    const frontFaceZ = frontZ - (isCommercial ? 0.17 : 0.07) + 0.01;
    for (let i = 0; i < maxBays; i++) {
      const wx = -spanW * 0.5 + ((i + 0.5) / maxBays) * spanW;
      addWindowUnit(wx, uWinY, frontFaceZ, uWinW, uWinH, "+Z", true);
    }
    // Decorative vertical pilasters between upper bays
    for (let i = 1; i < maxBays; i++) {
      const px = -spanW * 0.5 + (i / maxBays) * spanW;
      poolWTrim.get(24).addBox(px, curbH + floor1H + upperH * 0.5, frontFaceZ + 0.04, 0.22, upperH - 0.22, 0.12, cTrim);
    }
  }

  // Side (+X, -X) and rear (-Z) fenestration for 360° richness
  const sideBays = Math.max(1, Math.min(5, Math.floor((bD - 2.0) / 3.4)));
  for (let i = 0; i < sideBays; i++) {
    const wz = backZ + 1.2 + ((i + 0.5) / sideBays) * Math.max(1.0, bD - 2.4);
    addWindowUnit(-bHalfW - 0.01, gfWinY, wz, 1.15, 1.35, "-X", false);
    addWindowUnit(bHalfW + 0.01, gfWinY, wz, 1.15, 1.35, "+X", false);
    if (upperH > 1.2) {
      const uWinY = curbH + floor1H + upperH * 0.52;
      addWindowUnit(-bHalfW - 0.01, uWinY, wz, 1.25, 1.48, "-X", i % 2 === 0);
      addWindowUnit(bHalfW + 0.01, uWinY, wz, 1.25, 1.48, "+X", i % 2 === 0);
    }
  }

  const rearBays = Math.max(2, Math.min(6, Math.floor((bW - 1.6) / 3.2)));
  for (let i = 0; i < rearBays; i++) {
    const wx = -bHalfW + 0.9 + ((i + 0.5) / rearBays) * Math.max(1.0, bW - 1.8);
    if (upperH > 1.2) {
      const uWinY = curbH + floor1H + upperH * 0.52;
      addWindowUnit(wx, uWinY, backZ - 0.01, 1.22, 1.45, "-Z", false);
    }
    if (i % 2 === 0) {
      addWindowUnit(wx, gfWinY, backZ - 0.01, 1.1, 1.25, "-Z", false);
    }
  }

  // Commercial horizontal sunshade louvers on Avenida Patria / Zapopan blocks
  if (isCommercial) {
    const finCount = Math.max(8, Math.round(bW / 1.8));
    for (let i = 0; i < finCount; i++) {
      const fx = -bHalfW + 0.6 + ((i + 0.5) / finCount) * (bW - 1.2);
      poolWIron.get(24).addBox(fx, bodyTopY - 0.35, frontZ + 0.28, 0.08, 0.92, 0.36, cBronze);
    }
  }

  // =========================================================================
  // 4. entrance_main (open hollow walkable portal aligned to +Z)
  // =========================================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const poolEStn = createPrimPool(grpEnt, matStone, "ent_stone");
  const poolEIrn = createPrimPool(grpEnt, matIron, "ent_iron");
  const poolEGls = createPrimPool(grpEnt, matGlass, "ent_glass");
  const poolEGlow = createPrimPool(grpEnt, matEmissive, "ent_glow");

  // Sculpted stone jambs flanking the open doorway
  const jambW = 0.26;
  const jambD = 0.48;
  for (const sx of [-1, 1]) {
    const jx = sx * (portalHalfW + jambW * 0.5 - 0.02);
    poolEStn.get(24).addBox(jx, curbH + portalH * 0.5, frontZ + 0.04, jambW, portalH, jambD, cStone);
    // Base plinth cap & impost block
    poolEStn.get(24).addBox(jx, curbH + 0.22, frontZ + 0.08, jambW + 0.08, 0.44, jambD + 0.08, cDark);
    poolEStn.get(24).addBox(jx, portalTopY - 0.14, frontZ + 0.08, jambW + 0.08, 0.22, jambD + 0.08, cTrim);

    // Warm-amber entry sconce on each jamb
    const sconceX = sx * (portalHalfW + jambW + 0.12);
    const sconceY = curbH + Math.min(2.35, portalH * 0.68);
    poolEIrn.get(24).addBox(sconceX, sconceY, frontZ + 0.16, 0.16, 0.34, 0.16, cIron);
    poolEGlow.get(24).addBox(sconceX, sconceY, frontZ + 0.20, 0.10, 0.24, 0.10, cAmberGlow);
  }

  // Sculpted doorway lintel & projecting canopy / marquee
  poolEStn.get(24).addBox(0, portalTopY + 0.14, frontZ + 0.08, portalW + jambW * 2 + 0.12, 0.28, jambD + 0.14, cTrim);
  const marqueeD = clamp(frontApron * 0.58, 0.85, 1.45);
  poolEIrn.get(24).addBox(0, portalTopY + 0.16, frontZ + marqueeD * 0.5 + 0.12, portalW + 0.95, 0.14, marqueeD, cIron);
  poolEStn.get(24).addBox(0, portalTopY + 0.25, frontZ + marqueeD * 0.5 + 0.12, portalW + 0.88, 0.06, marqueeD - 0.08, cBronze);
  // Warm amber downlight strip under marquee
  poolEGlow.get(24).addBox(0, portalTopY + 0.08, frontZ + marqueeD * 0.5, portalW * 0.72, 0.03, 0.14, cAmberGlow);

  // Diagonal tension rods supporting marquee
  for (const sx of [-1, 1]) {
    poolEIrn.get(36).addTube(
      [
        [sx * (portalHalfW + 0.28), portalTopY + 0.62, frontZ + 0.04],
        [sx * (portalHalfW + 0.28), portalTopY + 0.22, frontZ + marqueeD - 0.12],
      ],
      0.025,
      8,
      cIron
    );
  }

  // Hollow walkable vestibule enclosure (floor, side walls, back wall, ceiling)
  const vestCenterZ = frontZ - vestD * 0.5;
  // Floor flush with curbH = 0.16
  poolEStn.get(24).addBox(0, curbH * 0.5, vestCenterZ, portalW + 0.08, curbH, vestD, shadeColor(cStone, 0.86));
  // Left & right interior side walls
  poolEStn.get(24).addBox(-portalHalfW - 0.06, curbH + portalH * 0.5, vestCenterZ, 0.12, portalH, vestD, shadeColor(cTrim, 0.92));
  poolEStn.get(24).addBox(portalHalfW + 0.06, curbH + portalH * 0.5, vestCenterZ, 0.12, portalH, vestD, shadeColor(cTrim, 0.92));
  // Ceiling
  poolEStn.get(24).addBox(0, portalTopY + 0.05, vestCenterZ, portalW + 0.16, 0.10, vestD, shadeColor(cTrim, 0.84));
  // Interior back wall with recessed bronze/glass double door
  const vestBackZ = frontZ - vestD;
  poolEStn.get(24).addBox(0, curbH + portalH * 0.5, vestBackZ - 0.08, portalW + 0.2, portalH, 0.16, shadeColor(cDark, 1.05));
  poolEGls.get(24).addBox(-portalW * 0.22, curbH + 1.18, vestBackZ + 0.02, portalW * 0.36, 2.28, 0.05, cGlass);
  poolEGls.get(24).addBox(portalW * 0.22, curbH + 1.18, vestBackZ + 0.02, portalW * 0.36, 2.28, 0.05, cGlass);
  poolEIrn.get(24).addBox(0, curbH + 1.18, vestBackZ + 0.035, 0.06, 2.34, 0.07, cBronze);
  poolEGlow.get(24).addBox(0, portalTopY - 0.08, vestCenterZ + 0.2, 0.85, 0.04, 0.24, cAmberGlow);

  // =========================================================================
  // 5. azotea_roof_parapet (waterproof slab, parapet, bulkhead, tinaco, solar, HVAC)
  // =========================================================================
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const poolRSlab = createPrimPool(grpRoof, matRoof, "roof_slab");
  const poolRStn = createPrimPool(grpRoof, matStone, "roof_stone");
  const poolRIrn = createPrimPool(grpRoof, matIron, "roof_iron");
  const poolRGls = createPrimPool(grpRoof, matGlass, "roof_glass");

  // Waterproof rooftop slab
  poolRSlab.get(24).addBox(0, bodyTopY + 0.09, bCenterZ, bW - 0.1, 0.18, bD - 0.1, cRoofSlab, { uvScale: 0.35 });

  // Stepped perimeter parapet walls with coping caps
  const paraT = 0.28;
  const copingH = 0.09;
  const paraY = bodyTopY + parapetH * 0.5;
  poolRStn.get(24).addBox(0, paraY, frontZ - paraT * 0.5, bW, parapetH, paraT, cPrimary);
  poolRStn.get(24).addBox(0, paraY, backZ + paraT * 0.5, bW, parapetH, paraT, cPrimaryAlt);
  poolRStn.get(24).addBox(-bHalfW + paraT * 0.5, paraY, bCenterZ, paraT, parapetH, bD - paraT * 2, cPrimaryAlt);
  poolRStn.get(24).addBox(bHalfW - paraT * 0.5, paraY, bCenterZ, paraT, parapetH, bD - paraT * 2, cPrimaryAlt);

  // Coping caps
  const copY = bodyTopY + parapetH + copingH * 0.5;
  poolRStn.get(24).addBox(0, copY, frontZ - paraT * 0.5, bW + 0.12, copingH, paraT + 0.12, cTrim);
  poolRStn.get(24).addBox(0, copY, backZ + paraT * 0.5, bW + 0.12, copingH, paraT + 0.12, cTrim);
  poolRStn.get(24).addBox(-bHalfW + paraT * 0.5, copY, bCenterZ, paraT + 0.12, copingH, bD, cTrim);
  poolRStn.get(24).addBox(bHalfW - paraT * 0.5, copY, bCenterZ, paraT + 0.12, copingH, bD, cTrim);

  // Rooftop stair bulkhead (cubo de escalera)
  const bhW = clamp(bW * 0.24, 1.8, 3.1);
  const bhD = clamp(bD * 0.24, 1.7, 2.9);
  const bhH = 1.45;
  const bhX = -bHalfW + paraT + bhW * 0.5 + 0.45;
  const bhZ = backZ + paraT + bhD * 0.5 + 0.4;
  poolRStn.get(24).addBox(bhX, bodyTopY + 0.18 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cTrim, 0.96));
  poolRStn.get(24).addBox(bhX, bodyTopY + 0.18 + bhH + 0.06, bhZ, bhW + 0.24, 0.12, bhD + 0.24, cStone);
  poolRIrn.get(24).addBox(bhX + bhW * 0.5 + 0.02, bodyTopY + 0.18 + bhH * 0.45, bhZ, 0.05, bhH * 0.78, 0.85, cIron);

  // Lathed Tinaco water tank on steel stand
  const tinX = clamp(bHalfW - paraT - 1.15, bhX + bhW * 0.5 + 0.85, bHalfW - 0.85);
  const tinZ = backZ + paraT + 1.05;
  const standH = 0.75;
  const tinBaseY = bodyTopY + 0.18 + standH;
  // 4 stand legs + top ring
  for (const lx of [-0.36, 0.36]) {
    for (const lz of [-0.36, 0.36]) {
      poolRIrn.get(24).addBox(tinX + lx, bodyTopY + 0.18 + standH * 0.5, tinZ + lz, 0.06, standH, 0.06, cIron);
    }
  }
  poolRIrn.get(24).addBox(tinX, tinBaseY, tinZ, 0.88, 0.06, 0.88, cIron);
  // Lathed ribbed tinaco profile
  const tinProfile = [
    [0.02, 0.0],
    [0.52, 0.0],
    [0.55, 0.15],
    [0.55, 0.45],
    [0.51, 0.50],
    [0.55, 0.55],
    [0.55, 0.90],
    [0.51, 0.95],
    [0.54, 1.00],
    [0.44, 1.24],
    [0.24, 1.32],
    [0.24, 1.40],
    [0.02, 1.42],
  ];
  poolRIrn.get(400).addLathe(tinX, tinBaseY + 0.03, tinZ, tinProfile, 18, cTinaco);
  // Downfeed pipe
  poolRIrn.get(48).addCylinder(tinX + 0.32, bodyTopY + 0.18, tinZ + 0.32, 0.035, 0.035, standH + 0.18, 8, cBronze);

  // Solar water heater collector (warm bronze/obsidian frame — zero cool-blue!)
  const solX = clamp(0.1, bhX + bhW * 0.5 + 0.9, tinX - 1.15);
  const solZ = bCenterZ + clamp(bD * 0.12, 0.1, 1.4);
  const solY = bodyTopY + 0.18;
  // Support frame legs
  for (const sx of [-0.62, 0.62]) {
    poolRIrn.get(24).addBox(solX + sx, solY + 0.46, solZ - 0.42, 0.05, 0.92, 0.05, cIron);
    poolRIrn.get(24).addBox(solX + sx, solY + 0.18, solZ + 0.46, 0.05, 0.36, 0.05, cIron);
  }
  // Insulated header tank (horizontal cylinder)
  poolRIrn.get(80).addTube(
    [[solX - 0.72, solY + 0.95, solZ - 0.42], [solX + 0.72, solY + 0.95, solZ - 0.42]],
    0.19,
    12,
    shadeColor(cBronze, 1.08)
  );
  // Evacuated collector tubes
  const tubeCount = 10;
  for (let ti = 0; ti < tubeCount; ti++) {
    const tx = solX - 0.62 + (ti / (tubeCount - 1)) * 1.24;
    poolRGls.get(48).addTube(
      [[tx, solY + 0.88, solZ - 0.32], [tx, solY + 0.24, solZ + 0.48]],
      0.036,
      8,
      shadeColor(cGlass, 0.85)
    );
  }

  // Screened HVAC condenser unit with louvered slats & top fan grille
  const hvacX = clamp(bHalfW - paraT - 1.1, -bHalfW + 1.0, bHalfW - 0.9);
  const hvacZ = clamp(bCenterZ + bD * 0.18, backZ + 1.4, frontZ - 1.0);
  const hvacY = bodyTopY + 0.18;
  poolRStn.get(24).addBox(hvacX, hvacY + 0.42, hvacZ, 1.12, 0.84, 0.88, cHvac);
  // Louvered slats on front and back
  for (let li = 0; li < 6; li++) {
    const ly = hvacY + 0.14 + li * 0.11;
    poolRIrn.get(24).addBox(hvacX, ly, hvacZ + 0.45, 0.94, 0.035, 0.04, cIron);
    poolRIrn.get(24).addBox(hvacX, ly, hvacZ - 0.45, 0.94, 0.035, 0.04, cIron);
  }
  // Top fan ring + cross guard
  poolRIrn.get(80).addRing(hvacX, hvacY + 0.84, hvacZ, 0.24, 0.34, 0.06, 16, cIron);
  poolRIrn.get(24).addBox(hvacX, hvacY + 0.88, hvacZ, 0.56, 0.03, 0.04, cIron);
  poolRIrn.get(24).addBox(hvacX, hvacY + 0.88, hvacZ, 0.04, 0.03, 0.56, cIron);

  // Decorative pergola beams on wider rooftops (widthX >= 14m)
  if (bW >= 14.0) {
    const pgX = 0;
    const pgZ = frontZ - paraT - 1.35;
    const pgW = clamp(bW * 0.32, 3.2, 6.2);
    const pgD = 1.85;
    for (const sx of [-1, 1]) {
      poolRIrn.get(24).addBox(pgX + sx * pgW * 0.48, bodyTopY + 0.18 + 0.65, pgZ - pgD * 0.42, 0.10, 1.3, 0.10, cBronze);
      poolRIrn.get(24).addBox(pgX + sx * pgW * 0.48, bodyTopY + 0.18 + 0.65, pgZ + pgD * 0.42, 0.10, 1.3, 0.10, cBronze);
    }
    const nBeams = Math.max(6, Math.round(pgW / 0.45));
    for (let bi = 0; bi < nBeams; bi++) {
      const bx = pgX - pgW * 0.5 + ((bi + 0.5) / nBeams) * pgW;
      poolRIrn.get(24).addBox(bx, bodyTopY + 0.18 + 1.32, pgZ, 0.06, 0.10, pgD, cBronze);
    }
  }

  // Rooftop perimeter safety rail segments & detail drains for rich silhouette
  const drainPts = [
    [-bHalfW + 0.75, frontZ - 0.75],
    [bHalfW - 0.75, frontZ - 0.75],
    [-bHalfW + 0.75, backZ + 0.75],
    [bHalfW - 0.75, backZ + 0.75],
  ];
  for (const [dx, dz] of drainPts) {
    poolRIrn.get(36).addCylinder(dx, bodyTopY + 0.18, dz, 0.11, 0.11, 0.04, 10, cIron);
  }

  // Assemble hierarchical glTF nodes under <ID>_Root
  const rootName = `${entry.id}_Root`;
  const nBanq = scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanqueta.index });
  const nMass = scene.addNode({ name: "primary_building_mass", mesh: grpMass.index });
  const nWin = scene.addNode({ name: "street_facade_windows", mesh: grpWin.index });
  const nEnt = scene.addNode({ name: "entrance_main", mesh: grpEnt.index });
  const nRoof = scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index });

  scene.addNode({
    name: rootName,
    isRoot: true,
    children: [nBanq, nMass, nWin, nEnt, nRoof],
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const glbPath = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(glbPath);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: Number(frontZ.toFixed(3)),
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(vestD.toFixed(3)),
      },
    ],
    stats,
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`[BUILT] ${entry.id}: tris=${stats.triangles} kb=${stats.kb}`);
}

function main() {
  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (queue.shards || []).find((s) => s.id === SHARD_ID);
  if (!entry) {
    throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);
  }
  buildShard(entry);
}

main();
