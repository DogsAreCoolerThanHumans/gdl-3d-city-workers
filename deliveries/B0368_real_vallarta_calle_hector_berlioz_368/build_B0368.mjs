#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) Builder for Wave-10 Guadalajara Block Shard B0368
 * Title: Bloque Real Vallarta Calle Héctor Berlioz #368
 * License: MIT
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../..");
const SHARD_ID = "B0368";

function createRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeWarmHex(hex, fallback = "#D8CFC2") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  // Enforce Zero-Blue OLED friendly warm palette
  if ((b > r + 16 && b > 80) || (g > 130 && b > 130 && r < 100)) {
    const lum = Math.round(r * 0.35 + g * 0.45 + b * 0.20);
    r = Math.min(255, lum + 14);
    g = Math.min(255, lum + 8);
    b = Math.max(0, lum - 12);
  }
  const hx = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return "#" + hx(r) + hx(g) + hx(b);
}

function createPrimPool(group, matIdx, baseName, maxVerts = 46000) {
  let idx = 0;
  let mb = group.addPrimitive(matIdx, baseName + "_" + idx);
  return {
    get(minReserve = 240) {
      if (mb.vertexCount + minReserve > maxVerts) {
        idx++;
        mb = group.addPrimitive(matIdx, baseName + "_" + idx);
      }
      return mb;
    },
    get current() {
      return mb;
    },
  };
}

function loadEntry() {
  const qPath = path.join(REPO_ROOT, "WORK_QUEUE.json");
  const queue = JSON.parse(fs.readFileSync(qPath, "utf8"));
  const found = (queue.shards || []).find((s) => s.id === SHARD_ID);
  if (!found) {
    throw new Error("Shard not found in WORK_QUEUE.json: " + SHARD_ID);
  }
  return found;
}

function addFramedWindowZ(poolWall, poolMetal, poolGlass, cx, yBottom, zFace, w, h, frameDepth, outSign, wallColor, frameColor, glassColor, opts = {}) {
  const fT = 0.085;
  const d = frameDepth;
  const s = outSign >= 0 ? 1 : -1;
  const sillH = 0.09;
  const sillProj = 0.12;
  const cy = yBottom + h * 0.5;

  // Recessed glass plane
  const gm = poolGlass.get(32);
  gm.addBox(cx, cy, zFace - s * (d * 0.55), w - fT * 1.4, h - fT * 1.4, 0.04, glassColor, { aoStrength: 0.20 });

  // Outer perimeter frame (top, bottom, left, right)
  const fm = poolMetal.get(160);
  const zFrame = zFace - s * (d * 0.28);
  fm.addBox(cx, yBottom + h - fT * 0.5, zFrame, w, fT, d * 0.58, frameColor);
  fm.addBox(cx, yBottom + fT * 0.5, zFrame, w, fT, d * 0.58, frameColor);
  fm.addBox(cx - w * 0.5 + fT * 0.5, cy, zFrame, fT, h - fT * 2, d * 0.58, frameColor);
  fm.addBox(cx + w * 0.5 - fT * 0.5, cy, zFrame, fT, h - fT * 2, d * 0.58, frameColor);

  // Mullions
  const vDivs = opts.vDivs ?? (w >= 2.2 ? 2 : 1);
  for (let i = 1; i <= vDivs; i++) {
    const mx = cx - w * 0.5 + (w * i) / (vDivs + 1);
    fm.addBox(mx, cy, zFrame, 0.045, h - fT * 2, d * 0.42, shadeColor(frameColor, 0.92));
  }
  if (opts.transom !== false && h >= 1.45) {
    const ty = yBottom + h * 0.68;
    fm.addBox(cx, ty, zFrame, w - fT * 2, 0.045, d * 0.42, shadeColor(frameColor, 0.92));
  }

  // Cantera/stucco sill & lintel hood
  const wm = poolWall.get(96);
  wm.addBox(cx, yBottom - sillH * 0.45, zFace + s * (sillProj * 0.45), w + 0.22, sillH, d * 0.45 + sillProj, shadeColor(wallColor, 1.06));
  if (opts.hood !== false) {
    wm.addBox(cx, yBottom + h + 0.075, zFace + s * 0.09, w + 0.24, 0.14, 0.22, shadeColor(wallColor, 1.03));
  }
  // Side molding jambs
  wm.addBox(cx - w * 0.5 - 0.045, cy, zFace + s * 0.04, 0.09, h + 0.04, 0.10, shadeColor(wallColor, 0.95));
  wm.addBox(cx + w * 0.5 + 0.045, cy, zFace + s * 0.04, 0.09, h + 0.04, 0.10, shadeColor(wallColor, 0.95));
}

function addFramedWindowX(poolWall, poolMetal, poolGlass, xFace, yBottom, cz, w, h, frameDepth, outSign, wallColor, frameColor, glassColor) {
  const fT = 0.08;
  const d = frameDepth;
  const s = outSign >= 0 ? 1 : -1;
  const cy = yBottom + h * 0.5;
  const gm = poolGlass.get(32);
  gm.addBox(xFace - s * (d * 0.55), cy, cz, 0.04, h - fT * 1.4, w - fT * 1.4, glassColor, { aoStrength: 0.20 });

  const fm = poolMetal.get(160);
  const xFrame = xFace - s * (d * 0.28);
  fm.addBox(xFrame, yBottom + h - fT * 0.5, cz, d * 0.58, fT, w, frameColor);
  fm.addBox(xFrame, yBottom + fT * 0.5, cz, d * 0.58, fT, w, frameColor);
  fm.addBox(xFrame, cy, cz - w * 0.5 + fT * 0.5, d * 0.58, h - fT * 2, fT, frameColor);
  fm.addBox(xFrame, cy, cz + w * 0.5 - fT * 0.5, d * 0.58, h - fT * 2, fT, frameColor);
  fm.addBox(xFrame, cy, cz, d * 0.42, h - fT * 2, 0.045, shadeColor(frameColor, 0.92));

  const wm = poolWall.get(96);
  wm.addBox(xFace + s * 0.06, yBottom - 0.04, cz, 0.18, 0.09, w + 0.18, shadeColor(wallColor, 1.05));
  wm.addBox(xFace + s * 0.06, yBottom + h + 0.06, cz, 0.16, 0.12, w + 0.20, shadeColor(wallColor, 1.02));
}

function addBalcony(poolStone, poolIron, cx, ySlab, zFace, w, depth, railH, stoneColor, ironColor) {
  const sm = poolStone.get(96);
  // Cantilevered slab + beveled underside fascia
  sm.addBox(cx, ySlab - 0.09, zFace + depth * 0.5, w, 0.18, depth, shadeColor(stoneColor, 1.02));
  sm.addBox(cx, ySlab - 0.21, zFace + depth * 0.36, w - 0.10, 0.08, depth * 0.72, shadeColor(stoneColor, 0.88));
  // Support corbels
  const nCorbels = w >= 3.2 ? 3 : 2;
  for (let i = 0; i < nCorbels; i++) {
    const lx = cx - w * 0.38 + (nCorbels === 1 ? 0 : (w * 0.76 * i) / (nCorbels - 1));
    sm.addBox(lx, ySlab - 0.32, zFace + depth * 0.28, 0.14, 0.20, depth * 0.56, shadeColor(stoneColor, 0.85));
  }

  // Herreria wrought-iron railing
  const im = poolIron.get(600);
  const zRail = zFace + depth - 0.06;
  const railTopY = ySlab + railH;
  const railBotY = ySlab + 0.12;
  // Front top and bottom rails
  im.addBox(cx, railTopY, zRail, w - 0.06, 0.05, 0.05, ironColor);
  im.addBox(cx, railBotY, zRail, w - 0.06, 0.035, 0.035, ironColor);
  im.addBox(cx, railTopY - 0.16, zRail, w - 0.06, 0.025, 0.025, shadeColor(ironColor, 1.08));
  // Side rails
  const sideLen = depth - 0.08;
  im.addBox(cx - w * 0.5 + 0.05, railTopY, zFace + sideLen * 0.5, 0.045, 0.05, sideLen, ironColor);
  im.addBox(cx + w * 0.5 - 0.05, railTopY, zFace + sideLen * 0.5, 0.045, 0.05, sideLen, ironColor);
  im.addBox(cx - w * 0.5 + 0.05, railBotY, zFace + sideLen * 0.5, 0.035, 0.035, sideLen, ironColor);
  im.addBox(cx + w * 0.5 - 0.05, railBotY, zFace + sideLen * 0.5, 0.035, 0.035, sideLen, ironColor);

  // Corner posts
  for (const sx of [-1, 1]) {
    im.addBox(cx + sx * (w * 0.5 - 0.05), ySlab + railH * 0.5, zRail, 0.055, railH, 0.055, ironColor);
  }
  // Vertical pickets
  const picketSpan = w - 0.24;
  const nPickets = Math.max(4, Math.min(20, Math.round(picketSpan / 0.16)));
  for (let i = 0; i <= nPickets; i++) {
    const px = cx - picketSpan * 0.5 + (picketSpan * i) / nPickets;
    im.addBox(px, (railBotY + railTopY) * 0.5, zRail, 0.022, railTopY - railBotY, 0.022, ironColor);
    if (i < nPickets && i % 2 === 0 && picketSpan / nPickets >= 0.13) {
      const rx = px + (picketSpan / nPickets) * 0.5;
      im.addRing(rx, railTopY - 0.11, zRail, 0.025, 0.042, 0.035, 8, shadeColor(ironColor, 1.12));
    }
  }
}

function build() {
  const entry = loadEntry();
  const rng = createRng(entry.id);
  const scene = new GltfSceneBuilder(entry.id + "_Scene");

  const totalW = Number(entry.dimensionsM.widthX);
  const totalH = Number(entry.dimensionsM.heightY);
  const totalD = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(2, Number(entry.floors || 2));
  const isCommercial = String(entry.architecturalStyle || "").toLowerCase().includes("comercial");

  // Palette sanitization (Zero-Blue OLED)
  const rawPal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const primaryHex = sanitizeWarmHex(rawPal[0], "#B8A99A");
  const trimHex = sanitizeWarmHex(rawPal[1], "#EFE8DC");
  const accentHex = sanitizeWarmHex(rawPal[2], "#C88A5A");
  const stoneHex = sanitizeWarmHex(rawPal[3], "#D9C3A8");
  const ironHex = sanitizeWarmHex(rawPal[4], "#4A3F37");
  const uiAccentHex = sanitizeWarmHex(entry.uiAccentHex, "#FF6B00");

  const cPrimary = hexToLinear(primaryHex);
  const cTrim = hexToLinear(trimHex);
  const cAccent = hexToLinear(accentHex);
  const cStone = hexToLinear(stoneHex);
  const cIron = hexToLinear(ironHex);
  const cConcrete = hexToLinear("#B7AFA4");
  const cCurb = hexToLinear("#9C9489");
  const cRoof = hexToLinear(isCommercial ? "#CFC5B6" : "#B96447");
  const cGlass = hexToLinear("#2E2822");
  const cBronze = hexToLinear("#4D3B2C");
  const cWood = hexToLinear("#6E472C");
  const cSoil = hexToLinear("#4A3525");
  const cTrunk = hexToLinear("#4C3828");
  const cFoliage = hexToLinear(rng() > 0.45 ? "#2D5A38" : "#3E6B42");
  const cAmber = hexToLinear("#FFAA44");
  const cTinaco = hexToLinear("#23201D");
  const cSolar = hexToLinear("#2D251F");
  const cUiAccent = hexToLinear(uiAccentHex);

  // Materials
  const matConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const matStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const matTrim = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const matIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matGlass = scene.addMaterial("Architectural_Glass", { roughnessFactor: 0.14, metallicFactor: 0.35 });
  const matRoof = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const matFoliage = scene.addMaterial("Botanical_Foliage", { roughnessFactor: 0.78, metallicFactor: 0.0 });
  const matAmber = scene.addMaterial("Warm_Amber_Sconce", {
    roughnessFactor: 0.25,
    metallicFactor: 0.05,
    emissiveFactor: [0.95, 0.56, 0.16],
  });

  // Layout math (strictly grounded at Y = 0.000, centered at XZ = 0,0)
  const curbH = 0.16;
  const frontApron = Math.min(2.6, Math.max(1.2, totalD * 0.16));
  const sideMargin = Math.min(0.65, Math.max(0.25, totalW * 0.035));
  const backMargin = 0.30;

  const bldgW = Math.max(4.0, totalW - sideMargin * 2);
  const bldgD = Math.max(4.0, totalD - frontApron - backMargin);
  const bldgCz = -totalD * 0.5 + backMargin + bldgD * 0.5;
  const frontZ = bldgCz + bldgD * 0.5;
  const backZ = bldgCz - bldgD * 0.5;
  const leftX = -bldgW * 0.5;
  const rightX = bldgW * 0.5;

  const parapetH = 0.82;
  const roofSlabY = totalH - parapetH;
  const usableH = roofSlabY - curbH;
  const groundH = Math.min(4.05, Math.max(3.50, usableH / floors + 0.32));
  const upperFloorH = (usableH - groundH) / Math.max(1, floors - 1);

  // Walkable entrance portal specs
  const portalW = totalW < 6.0 ? Math.min(2.8, totalW * 0.5) : Math.min(3.4, Math.max(2.6, totalW * 0.15));
  const portalH = Math.max(3.2, Math.min(groundH - 0.26, groundH * 0.90));
  const vestD = Math.min(4.8, bldgD * 0.45);
  const wallT = 0.36;

  // =========================================================================
  // 1) banqueta_016m_curb
  // =========================================================================
  const grpBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const bConc = createPrimPool(grpBanqueta, matConcrete, "banq_conc");
  const bTrim = createPrimPool(grpBanqueta, matTrim, "banq_trim");
  const bIron = createPrimPool(grpBanqueta, matIron, "banq_iron");
  const bFoliage = createPrimPool(grpBanqueta, matFoliage, "banq_foliage");
  const bAmber = createPrimPool(grpBanqueta, matAmber, "banq_amber");

  // Full base concrete sidewalk pad (Y: 0.0 -> 0.16)
  bConc.get(48).addBox(0, curbH * 0.5, 0, totalW, curbH, totalD, cConcrete, { uvScale: 0.25 });

  // Beveled front street curb nose along +Z
  const curbZ = totalD * 0.5;
  const nCurbSegs = Math.max(4, Math.min(36, Math.round(totalW / 2.2)));
  const segW = totalW / nCurbSegs;
  for (let i = 0; i < nCurbSegs; i++) {
    const sx = -totalW * 0.5 + (i + 0.5) * segW;
    const isEntryRamp = Math.abs(sx) < portalW * 0.65;
    if (isEntryRamp) {
      // Subtle recessed ramp threshold aligned with entrance_main
      bTrim.get(32).addBox(sx, curbH * 0.46, curbZ - 0.14, segW - 0.04, curbH * 0.92, 0.28, shadeColor(cStone, 0.96));
    } else {
      bConc.get(32).addBox(sx, curbH * 0.52, curbZ - 0.11, segW - 0.05, curbH * 1.04, 0.22, shadeColor(cCurb, 0.95 + 0.08 * (i % 2)));
    }
  }

  // Expansion joint pavers across the front banqueta apron
  const nPaverCols = Math.max(4, Math.min(28, Math.round(totalW / 2.4)));
  const paverW = totalW / nPaverCols;
  for (let i = 0; i < nPaverCols; i++) {
    const px = -totalW * 0.5 + (i + 0.5) * paverW;
    const tone = 0.96 + ((i % 3) - 1) * 0.03;
    bConc.get(32).addBox(px, curbH + 0.008, frontZ + frontApron * 0.5, paverW - 0.06, 0.016, frontApron - 0.18, shadeColor(cConcrete, tone));
  }

  // Tactile entry walkway leading directly to entrance_main
  const walkStrips = 4;
  for (let i = 0; i < walkStrips; i++) {
    const wz = frontZ + ((i + 0.5) / walkStrips) * (frontApron - 0.22);
    bTrim.get(32).addBox(0, curbH + 0.014, wz, portalW + 0.4, 0.022, (frontApron - 0.35) / walkStrips - 0.05, shadeColor(cStone, 1.02 - i * 0.02));
  }

  // Planter pits + Guadalajara trees flanking entrance_main (never blocking doorway!)
  const clearHalfW = portalW * 0.5 + 1.05;
  const maxTreeOffset = totalW * 0.5 - 1.15;
  const treePositions = [];
  if (maxTreeOffset > clearHalfW + 0.35) {
    const tOffset = Math.min(maxTreeOffset, Math.max(clearHalfW + 0.55, totalW * 0.32));
    treePositions.push(-tOffset, tOffset);
    if (totalW >= 28.0) {
      const outer = totalW * 0.44;
      if (outer - tOffset > 5.0) {
        treePositions.push(-outer, outer);
      }
    }
  }
  const planterZ = frontZ + frontApron * 0.58;
  const planterSize = Math.min(1.35, Math.max(0.82, frontApron * 0.62));
  for (let i = 0; i < treePositions.length; i++) {
    const tx = treePositions[i];
    // Raised cantera planter curb & soil bed
    bTrim.get(160).addBox(tx, curbH + 0.09, planterZ, planterSize, 0.18, planterSize * 0.86, shadeColor(cStone, 0.94));
    bConc.get(32).addBox(tx, curbH + 0.14, planterZ, planterSize - 0.18, 0.12, planterSize * 0.86 - 0.18, cSoil);
    // Tree cluster with deterministic seed
    const treeH = Math.min(totalH * 0.68, Math.max(3.6, 3.8 + rng() * 1.6));
    bFoliage.get(1200).addTreeCluster(tx, curbH + 0.16, planterZ, 1, 0.0, treeH, cTrunk, cFoliage, {
      seed: Math.floor(rng() * 100000) + i * 73,
      trunkSegs: 7,
      canopyLatSegs: 6,
      canopyLonSegs: 8,
    });
  }

  // Bollards flanking the entry apron
  const bollardZ = curbZ - 0.42;
  const bollardXs = [-portalW * 0.5 - 0.38, portalW * 0.5 + 0.38];
  if (totalW >= 18.0) {
    bollardXs.push(-totalW * 0.5 + 0.85, totalW * 0.5 - 0.85);
  }
  for (const bx of bollardXs) {
    bIron.get(160).addCylinder(bx, curbH, bollardZ, 0.075, 0.068, 0.82, 10, cIron);
    bIron.get(120).addSphere(bx, curbH + 0.84, bollardZ, 0.072, 0.045, 0.072, 6, 10, shadeColor(cIron, 1.15));
    bAmber.get(40).addCylinder(bx, curbH + 0.68, bollardZ, 0.073, 0.073, 0.06, 10, cAmber);
  }

  // Street lamp post on right edge of curb (clear of portal)
  if (totalW >= 7.2) {
    const lx = totalW * 0.5 - 0.52;
    const lz = curbZ - 0.38;
    bIron.get(200).addCylinder(lx, curbH, lz, 0.11, 0.075, 0.65, 10, cIron);
    bIron.get(200).addCylinder(lx, curbH + 0.65, lz, 0.06, 0.042, 3.25, 10, cIron);
    bIron.get(160).addTube([[lx, curbH + 3.85, lz], [lx - 0.25, curbH + 4.18, lz], [lx - 0.55, curbH + 4.20, lz]], 0.032, 6, cIron);
    bAmber.get(120).addSphere(lx - 0.55, curbH + 4.02, lz, 0.15, 0.18, 0.15, 8, 10, cAmber);
  }

  // =========================================================================
  // 2) primary_building_mass (ground floor SPLIT around entrance_main!)
  // =========================================================================
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const mWall = createPrimPool(grpMass, matStucco, "mass_wall");
  const mTrim = createPrimPool(grpMass, matTrim, "mass_trim");

  // Ground floor plinth band (split left and right of doorway)
  const plinthH = 0.68;
  const leftBayW = bldgW * 0.5 - portalW * 0.5;
  const rightBayW = bldgW * 0.5 - portalW * 0.5;
  const leftBayCx = leftX + leftBayW * 0.5;
  const rightBayCx = rightX - rightBayW * 0.5;

  // Ground floor left and right front wall bays (genuinely hollow around portalW!)
  mWall.get(120).addBox(leftBayCx, curbH + groundH * 0.5, frontZ - wallT * 0.5, leftBayW, groundH, wallT, cPrimary);
  mWall.get(120).addBox(rightBayCx, curbH + groundH * 0.5, frontZ - wallT * 0.5, rightBayW, groundH, wallT, cPrimary);
  // Ground floor upper lintel/spandrel directly above entrance_main
  const spandrelH = groundH - portalH;
  if (spandrelH > 0.05) {
    mWall.get(48).addBox(0, curbH + portalH + spandrelH * 0.5, frontZ - wallT * 0.5, portalW, spandrelH, wallT, cPrimary);
  }

  // Plinth stone cladding on left/right front bays and side/rear walls
  mTrim.get(120).addBox(leftBayCx, curbH + plinthH * 0.5, frontZ + 0.03, leftBayW + 0.04, plinthH, 0.08, shadeColor(cStone, 0.88));
  mTrim.get(120).addBox(rightBayCx, curbH + plinthH * 0.5, frontZ + 0.03, rightBayW + 0.04, plinthH, 0.08, shadeColor(cStone, 0.88));

  // Ground floor enclosed rear & side mass (leaving vestibule cavity [-portalW/2, +portalW/2] x [frontZ - vestD, frontZ] open!)
  const rearCoreD = bldgD - vestD;
  if (rearCoreD > 0.4) {
    mWall.get(48).addBox(0, curbH + groundH * 0.5, backZ + rearCoreD * 0.5, bldgW, groundH, rearCoreD, shadeColor(cPrimary, 0.96));
  }
  // Left & right ground floor blocks flanking the hollow vestibule
  mWall.get(96).addBox(leftBayCx, curbH + groundH * 0.5, frontZ - vestD * 0.5, leftBayW, groundH, vestD, shadeColor(cPrimary, 0.95));
  mWall.get(96).addBox(rightBayCx, curbH + groundH * 0.5, frontZ - vestD * 0.5, rightBayW, groundH, vestD, shadeColor(cPrimary, 0.95));

  // Plinth wrap on sides and back
  mTrim.get(96).addBox(leftX - 0.03, curbH + plinthH * 0.5, bldgCz, 0.08, plinthH, bldgD + 0.04, shadeColor(cStone, 0.86));
  mTrim.get(96).addBox(rightX + 0.03, curbH + plinthH * 0.5, bldgCz, 0.08, plinthH, bldgD + 0.04, shadeColor(cStone, 0.86));
  mTrim.get(48).addBox(0, curbH + plinthH * 0.5, backZ - 0.03, bldgW + 0.06, plinthH, 0.08, shadeColor(cStone, 0.84));

  // Upper floor volumes (with modernist Guadalajara stepped articulation)
  for (let f = 1; f < floors; f++) {
    const fy0 = curbH + groundH + (f - 1) * upperFloorH;
    const isTopSetback = floors >= 3 && f === floors - 1;
    const stepD = isTopSetback ? 0.55 : 0.0;
    const fW = bldgW - (isTopSetback ? 0.30 : 0.0);
    const fD = bldgD - stepD;
    const fCz = bldgCz - stepD * 0.5;
    const tone = f % 2 === 1 ? 1.02 : 0.97;
    mWall.get(48).addBox(0, fy0 + upperFloorH * 0.5, fCz, fW, upperFloorH, fD, shadeColor(cPrimary, tone));

    // Accent stucco band / vertical wing on wider buildings
    if (bldgW >= 18.0) {
      const wingW = Math.min(8.5, bldgW * 0.24);
      const wingProj = 0.28;
      mWall.get(96).addBox(-bldgW * 0.28, fy0 + upperFloorH * 0.5, frontZ - stepD + wingProj * 0.5, wingW, upperFloorH - 0.06, wingProj, shadeColor(cAccent, 0.96));
      if (bldgW >= 36.0) {
        mWall.get(96).addBox(bldgW * 0.28, fy0 + upperFloorH * 0.5, frontZ - stepD + wingProj * 0.5, wingW, upperFloorH - 0.06, wingProj, shadeColor(cAccent, 0.96));
      }
    }
  }

  // Corner pilasters wrapping full building height
  const pilW = 0.42;
  for (const sx of [-1, 1]) {
    const px = sx * (bldgW * 0.5 - pilW * 0.25);
    mTrim.get(96).addBox(px, curbH + usableH * 0.5, frontZ + 0.05, pilW, usableH, 0.14, shadeColor(cTrim, 0.98));
    mTrim.get(96).addBox(px, curbH + usableH * 0.5, backZ - 0.05, pilW, usableH, 0.14, shadeColor(cTrim, 0.92));
  }

  // =========================================================================
  // 3) street_facade_windows
  // =========================================================================
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const wWall = createPrimPool(grpWin, matTrim, "win_trim");
  const wMetal = createPrimPool(grpWin, matIron, "win_iron");
  const wGlass = createPrimPool(grpWin, matGlass, "win_glass");
  const wAmber = createPrimPool(grpWin, matAmber, "win_accent");

  // Cornice / stringcourse bands between floors
  const bandY1 = curbH + groundH;
  wWall.get(220).addCorniceProfile(0, bandY1 - 0.12, bldgCz, bldgW + 0.2, 0.26, null, cTrim, {
    height: 0.28,
    wrapRect: [bldgW + 0.08, bldgD + 0.08],
  });
  for (let f = 2; f < floors; f++) {
    const fy = curbH + groundH + (f - 1) * upperFloorH;
    wWall.get(220).addCorniceProfile(0, fy - 0.10, bldgCz, bldgW + 0.18, 0.22, null, cTrim, {
      height: 0.24,
      wrapRect: [bldgW + 0.06, bldgD + 0.06],
    });
  }

  // Ground-floor flanking windows on +Z street facade (strictly outside entrance_main!)
  const gfWinY = isCommercial ? curbH + 0.42 : curbH + 0.95;
  const gfWinH = isCommercial ? Math.min(2.65, groundH - 0.85) : 1.75;
  for (const side of [-1, 1]) {
    const bayStart = side < 0 ? leftX + 0.65 : portalW * 0.5 + 0.55;
    const bayEnd = side < 0 ? -portalW * 0.5 - 0.55 : rightX - 0.65;
    const span = bayEnd - bayStart;
    if (span >= 1.25) {
      const bayCount = Math.max(1, Math.min(8, Math.floor(span / (isCommercial ? 3.2 : 2.9))));
      const step = span / bayCount;
      const winW = Math.min(isCommercial ? 2.6 : 1.9, step * 0.72);
      for (let i = 0; i < bayCount; i++) {
        const wx = bayStart + (i + 0.5) * step;
        addFramedWindowZ(wWall, wMetal, wGlass, wx, gfWinY, frontZ, winW, gfWinH, 0.22, 1, cTrim, cBronze, cGlass, {
          vDivs: isCommercial ? 2 : 1,
        });
        // Authentic Guadalajara wrought-iron ground-floor window grille (proteccion)
        if (!isCommercial) {
          const nBars = Math.max(4, Math.min(8, Math.round(winW / 0.28)));
          const gZ = frontZ + 0.08;
          const gm = wMetal.get(220);
          for (let b = 0; b <= nBars; b++) {
            const bx = wx - winW * 0.44 + (winW * 0.88 * b) / nBars;
            gm.addBox(bx, gfWinY + gfWinH * 0.5, gZ, 0.024, gfWinH - 0.12, 0.024, cIron);
          }
          gm.addBox(wx, gfWinY + gfWinH * 0.22, gZ, winW * 0.92, 0.026, 0.026, cIron);
          gm.addBox(wx, gfWinY + gfWinH * 0.78, gZ, winW * 0.92, 0.026, 0.026, cIron);
        }
        // Decorative pilaster divider between bays
        if (i > 0) {
          wWall.get(32).addBox(wx - step * 0.5, curbH + groundH * 0.5, frontZ + 0.06, 0.24, groundH - 0.12, 0.14, shadeColor(cTrim, 0.95));
        }
      }
    }
  }

  // Commercial warm-amber frieze signage band (for Comercial Avenida Zapopan)
  if (isCommercial) {
    const friezeY = curbH + groundH - 0.36;
    const fLeftW = leftBayW - 0.5;
    const fRightW = rightBayW - 0.5;
    if (fLeftW > 1.0) {
      wMetal.get(32).addBox(leftBayCx, friezeY, frontZ + 0.14, fLeftW, 0.42, 0.12, cBronze);
      wAmber.get(32).addBox(leftBayCx, friezeY, frontZ + 0.21, fLeftW * 0.85, 0.10, 0.03, cUiAccent);
    }
    if (fRightW > 1.0) {
      wMetal.get(32).addBox(rightBayCx, friezeY, frontZ + 0.14, fRightW, 0.42, 0.12, cBronze);
      wAmber.get(32).addBox(rightBayCx, friezeY, frontZ + 0.21, fRightW * 0.85, 0.10, 0.03, cUiAccent);
    }
  }

  // Upper-floor +Z street facade windows + wrought-iron balconies (herreria)
  for (let f = 1; f < floors; f++) {
    const fy0 = curbH + groundH + (f - 1) * upperFloorH;
    const isTopSetback = floors >= 3 && f === floors - 1;
    const zUpper = frontZ - (isTopSetback ? 0.55 : 0.0);
    const usableW = bldgW - 1.3;
    const nBays = Math.max(2, Math.min(18, Math.round(usableW / (isCommercial ? 3.4 : 2.9))));
    const step = usableW / nBays;
    const winW = Math.min(2.15, step * 0.66);
    const winH = Math.min(upperFloorH - 0.85, isCommercial ? 1.85 : 2.05);
    const winY = fy0 + (isCommercial ? 0.62 : 0.28);

    for (let i = 0; i < nBays; i++) {
      const wx = -usableW * 0.5 + (i + 0.5) * step;
      addFramedWindowZ(wWall, wMetal, wGlass, wx, winY, zUpper, winW, winH, 0.24, 1, cTrim, cIron, cGlass, {
        vDivs: winW >= 1.65 ? 2 : 1,
      });

      // Add cantilevered balcony on residential upper bays or center commercial bay
      const hasBalcony = !isCommercial ? (i % 2 === 0 || nBays <= 4) : (i === Math.floor(nBays / 2));
      if (hasBalcony) {
        addBalcony(wWall, wMetal, wx, fy0 + 0.12, zUpper, Math.min(step * 0.88, winW + 0.72), 0.78, 0.96, cStone, cIron);
      }

      // Vertical architectural fin / pilaster between upper bays
      if (i < nBays - 1) {
        const finX = wx + step * 0.5;
        wWall.get(32).addBox(finX, fy0 + upperFloorH * 0.5, zUpper + 0.08, 0.18, upperFloorH - 0.14, isCommercial ? 0.26 : 0.14, shadeColor(cTrim, 0.94));
      }
    }
  }

  // Side (+X, -X) and rear (-Z) facade windows for 360-degree richness
  const sideUsableD = bldgD - 2.2;
  if (sideUsableD >= 2.2) {
    const nSideBays = Math.max(1, Math.min(6, Math.round(sideUsableD / 3.8)));
    const sStep = sideUsableD / nSideBays;
    for (let f = 0; f < floors; f++) {
      const fy0 = f === 0 ? curbH : curbH + groundH + (f - 1) * upperFloorH;
      const fH = f === 0 ? groundH : upperFloorH;
      const winH = Math.min(fH - 1.15, 1.55);
      const winY = fy0 + 0.95;
      for (let i = 0; i < nSideBays; i++) {
        const wz = bldgCz - sideUsableD * 0.5 + (i + 0.5) * sStep;
        if (f === 0 && wz > frontZ - vestD - 0.5) continue; // keep side near vestibule clean
        addFramedWindowX(wWall, wMetal, wGlass, leftX, winY, wz, 1.45, winH, 0.18, -1, cTrim, cBronze, cGlass);
        addFramedWindowX(wWall, wMetal, wGlass, rightX, winY, wz, 1.45, winH, 0.18, 1, cTrim, cBronze, cGlass);
      }
    }
  }

  const backUsableW = bldgW - 2.0;
  if (backUsableW >= 2.5) {
    const nBackBays = Math.max(1, Math.min(10, Math.round(backUsableW / 4.2)));
    const bStep = backUsableW / nBackBays;
    for (let f = 0; f < floors; f++) {
      const fy0 = f === 0 ? curbH : curbH + groundH + (f - 1) * upperFloorH;
      const fH = f === 0 ? groundH : upperFloorH;
      const winH = Math.min(fH - 1.15, 1.50);
      const winY = fy0 + 0.95;
      for (let i = 0; i < nBackBays; i++) {
        const wx = -backUsableW * 0.5 + (i + 0.5) * bStep;
        addFramedWindowZ(wWall, wMetal, wGlass, wx, winY, backZ, 1.45, winH, 0.18, -1, cTrim, cBronze, cGlass, { hood: false });
      }
    }
  }

  // =========================================================================
  // 4) entrance_main (open walkable hollow vestibule aligned to +Z)
  // =========================================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const eTrim = createPrimPool(grpEnt, matTrim, "ent_trim");
  const eWall = createPrimPool(grpEnt, matStucco, "ent_wall");
  const eIron = createPrimPool(grpEnt, matIron, "ent_iron");
  const eGlass = createPrimPool(grpEnt, matGlass, "ent_glass");
  const eAmber = createPrimPool(grpEnt, matAmber, "ent_amber");

  // Sculpted portal jambs & cornice lintel framing the open doorway
  const jambW = 0.28;
  const jambD = 0.48;
  eTrim.get(64).addBox(-portalW * 0.5 - jambW * 0.5, curbH + portalH * 0.5, frontZ + 0.06, jambW, portalH, jambD, shadeColor(cStone, 1.02));
  eTrim.get(64).addBox(portalW * 0.5 + jambW * 0.5, curbH + portalH * 0.5, frontZ + 0.06, jambW, portalH, jambD, shadeColor(cStone, 1.02));
  eTrim.get(64).addBox(0, curbH + portalH + 0.18, frontZ + 0.10, portalW + jambW * 2 + 0.28, 0.36, jambD + 0.16, shadeColor(cStone, 1.05));
  // Fluted neoclassical cantera engaged columns flanking the doorway
  for (const sx of [-1, 1]) {
    const colX = sx * (portalW * 0.5 + jambW + 0.06);
    const colZ = frontZ + 0.24;
    eTrim.get(40).addBox(colX, curbH + 0.18, colZ, 0.30, 0.36, 0.30, shadeColor(cStone, 0.94));
    eTrim.get(400).addCylinder(colX, curbH + 0.36, colZ, 0.115, 0.10, portalH - 0.54, 12, shadeColor(cStone, 1.03), {
      flutes: 10,
      rings: 2,
    });
    eTrim.get(40).addBox(colX, curbH + portalH - 0.09, colZ, 0.28, 0.18, 0.28, shadeColor(cStone, 1.06));
  }

  // Cantilevered marquee canopy with bronze edge trim & warm-amber soffit strip
  const canopyD = Math.min(1.45, frontApron * 0.72);
  const canopyW = portalW + jambW * 2 + 0.90;
  const canopyY = curbH + portalH + 0.24;
  eIron.get(64).addBox(0, canopyY, frontZ + canopyD * 0.5, canopyW, 0.14, canopyD, cIron);
  eTrim.get(32).addBox(0, canopyY + 0.08, frontZ + canopyD * 0.5, canopyW - 0.12, 0.06, canopyD - 0.10, shadeColor(cTrim, 0.96));
  eAmber.get(32).addBox(0, canopyY - 0.08, frontZ + canopyD * 0.52, portalW * 0.85, 0.03, 0.18, cAmber);

  // Diagonal tension tie-rods supporting the marquee
  for (const sx of [-1, 1]) {
    const rx = sx * (canopyW * 0.42);
    eIron.get(80).addTube([[rx, canopyY + 0.04, frontZ + canopyD * 0.82], [rx, canopyY + 0.72, frontZ + 0.04]], 0.025, 6, cIron);
  }

  // Hollow walkable vestibule interior: floor, side walls, ceiling, back lobby wall
  const vestCz = frontZ - vestD * 0.5;
  eTrim.get(32).addBox(0, curbH + 0.01, vestCz, portalW + 0.04, 0.04, vestD + 0.10, shadeColor(cStone, 0.94));
  eWall.get(64).addBox(-portalW * 0.5 + 0.05, curbH + portalH * 0.5, vestCz, 0.10, portalH, vestD, shadeColor(cTrim, 0.90));
  eWall.get(64).addBox(portalW * 0.5 - 0.05, curbH + portalH * 0.5, vestCz, 0.10, portalH, vestD, shadeColor(cTrim, 0.90));
  eWall.get(32).addBox(0, curbH + portalH - 0.04, vestCz, portalW, 0.08, vestD, shadeColor(cTrim, 0.88));
  // Interior lobby back wall with recessed double wood/bronze doors
  eWall.get(32).addBox(0, curbH + portalH * 0.5, frontZ - vestD + 0.08, portalW, portalH, 0.16, shadeColor(cPrimary, 0.78));
  eIron.get(64).addBox(-portalW * 0.19, curbH + 1.25, frontZ - vestD + 0.20, portalW * 0.34, 2.40, 0.08, cWood);
  eIron.get(64).addBox(portalW * 0.19, curbH + 1.25, frontZ - vestD + 0.20, portalW * 0.34, 2.40, 0.08, cWood);
  eGlass.get(32).addBox(0, curbH + 2.75, frontZ - vestD + 0.19, portalW * 0.72, 0.55, 0.05, cGlass);
  // Brass door handles
  for (const sx of [-1, 1]) {
    eAmber.get(40).addCylinder(sx * 0.12, curbH + 0.96, frontZ - vestD + 0.26, 0.022, 0.022, 0.28, 6, cAmber);
  }

  // Interior warm ceiling downlight glow
  eAmber.get(40).addCylinder(0, curbH + portalH - 0.10, vestCz, 0.18, 0.18, 0.05, 10, cAmber);

  // Flanking exterior warm-amber entry sconces
  for (const sx of [-1, 1]) {
    const sxPos = sx * (portalW * 0.5 + jambW + 0.22);
    const syPos = curbH + 2.25;
    eIron.get(64).addBox(sxPos, syPos, frontZ + 0.08, 0.14, 0.34, 0.16, cIron);
    eAmber.get(64).addBox(sxPos, syPos, frontZ + 0.17, 0.10, 0.26, 0.06, cAmber);
  }

  // =========================================================================
  // 5) azotea_roof_parapet
  // =========================================================================
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rSlab = createPrimPool(grpRoof, matRoof, "roof_slab");
  const rTrim = createPrimPool(grpRoof, matTrim, "roof_trim");
  const rWall = createPrimPool(grpRoof, matStucco, "roof_wall");
  const rIron = createPrimPool(grpRoof, matIron, "roof_iron");
  const rSolar = createPrimPool(grpRoof, matGlass, "roof_solar");

  // Main waterproof rooftop slab
  const topSetback = floors >= 3 ? 0.55 : 0.0;
  const rW = bldgW - (floors >= 3 ? 0.30 : 0.0);
  const rD = bldgD - topSetback;
  const rCz = bldgCz - topSetback * 0.5;
  rSlab.get(48).addBox(0, roofSlabY + 0.06, rCz, rW - 0.45, 0.12, rD - 0.45, cRoof, { uvScale: 0.2 });

  // Stepped perimeter parapet wall + coping cap
  const pThick = 0.28;
  rWall.get(160).addBox(0, roofSlabY + parapetH * 0.5, rCz + rD * 0.5 - pThick * 0.5, rW, parapetH, pThick, shadeColor(cPrimary, 1.03));
  rWall.get(160).addBox(0, roofSlabY + parapetH * 0.5, rCz - rD * 0.5 + pThick * 0.5, rW, parapetH, pThick, shadeColor(cPrimary, 0.96));
  rWall.get(160).addBox(-rW * 0.5 + pThick * 0.5, roofSlabY + parapetH * 0.5, rCz, pThick, parapetH, rD - pThick * 2, shadeColor(cPrimary, 0.99));
  rWall.get(160).addBox(rW * 0.5 - pThick * 0.5, roofSlabY + parapetH * 0.5, rCz, pThick, parapetH, rD - pThick * 2, shadeColor(cPrimary, 0.99));

  // Decorative parapet coping cornice
  rTrim.get(220).addCorniceProfile(0, roofSlabY + parapetH - 0.06, rCz, rW + 0.24, 0.16, null, cTrim, {
    height: 0.16,
    wrapRect: [rW + 0.08, rD + 0.08],
  });

  // Rooftop stair bulkhead (cubo de escalera)
  const bhW = Math.min(3.4, rW * 0.34);
  const bhD = Math.min(3.6, rD * 0.36);
  const bhH = 2.15;
  const bhX = -rW * 0.24;
  const bhZ = rCz - rD * 0.18;
  rWall.get(48).addBox(bhX, roofSlabY + 0.12 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cPrimary, 0.97));
  rTrim.get(48).addBox(bhX, roofSlabY + 0.12 + bhH + 0.08, bhZ, bhW + 0.28, 0.16, bhD + 0.28, cTrim);
  rIron.get(32).addBox(bhX, roofSlabY + 0.12 + 0.98, bhZ + bhD * 0.5 + 0.03, 0.92, 1.92, 0.08, cBronze);

  // Lathed tinaco water tank on raised steel stand
  const tkX = Math.min(rW * 0.28, rW * 0.5 - 1.25);
  const tkZ = rCz - rD * 0.20;
  const standH = 1.05;
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.46, 0.46]) {
      rIron.get(48).addBox(tkX + sx, roofSlabY + 0.12 + standH * 0.5, tkZ + sz, 0.06, standH, 0.06, cIron);
    }
  }
  rIron.get(32).addBox(tkX, roofSlabY + 0.12 + standH, tkZ, 1.05, 0.07, 1.05, cIron);
  const tinacoProf = [
    [0.0, 0.0],
    [0.48, 0.0],
    [0.54, 0.12],
    [0.54, 0.52],
    [0.57, 0.56],
    [0.57, 0.62],
    [0.54, 0.66],
    [0.54, 1.06],
    [0.46, 1.24],
    [0.24, 1.32],
    [0.24, 1.44],
    [0.0, 1.44],
  ];
  rIron.get(420).addLathe(tkX, roofSlabY + 0.15 + standH, tkZ, tinacoProf, 16, cTinaco);

  // Solar water heater panels (warm obsidian/bronze glass, zero cool-blue!)
  const nPanels = rW >= 16.0 ? 3 : 2;
  const panelStartX = Math.min(rW * 0.12, rW * 0.5 - nPanels * 1.15 - 0.6);
  const panelZ = rCz + rD * 0.16;
  for (let p = 0; p < nPanels; p++) {
    const px = panelStartX + p * 1.18;
    const py = roofSlabY + 0.12;
    rIron.get(64).addBox(px, py + 0.36, panelZ - 0.35, 0.06, 0.72, 0.06, cIron);
    rIron.get(64).addBox(px, py + 0.14, panelZ + 0.35, 0.06, 0.28, 0.06, cIron);
    // Angled panel frame & dark-bronze collector glass
    rIron.get(64).addBox(px, py + 0.42, panelZ, 0.98, 0.08, 1.36, cBronze, { yaw: 0.0 });
    rSolar.get(48).addBox(px, py + 0.48, panelZ, 0.88, 0.03, 1.24, cSolar);
    // Collector ribs
    for (let r = -2; r <= 2; r++) {
      rIron.get(32).addBox(px + r * 0.17, py + 0.50, panelZ, 0.02, 0.02, 1.22, shadeColor(cBronze, 1.15));
    }
  }

  // Screened HVAC condenser unit(s)
  const hvacCount = rW >= 24.0 ? 2 : 1;
  for (let h = 0; h < hvacCount; h++) {
    const hx = -rW * 0.08 + h * 2.4;
    const hz = rCz + rD * 0.18;
    const hy = roofSlabY + 0.12;
    rIron.get(48).addBox(hx, hy + 0.42, hz, 1.12, 0.84, 0.78, shadeColor(cConcrete, 0.72));
    // Fan shroud ring on top
    rIron.get(180).addRing(hx, hy + 0.84, hz, 0.22, 0.30, 0.08, 14, cIron);
    // Louvered screen frame
    for (let l = 0; l < 4; l++) {
      rIron.get(32).addBox(hx, hy + 0.16 + l * 0.18, hz + 0.41, 1.06, 0.06, 0.04, shadeColor(cIron, 1.12));
    }
  }

  // Optional rooftop pergola beams on larger blocks
  if (rW >= 18.0) {
    const pgW = Math.min(8.0, rW * 0.28);
    const pgD = Math.min(4.2, rD * 0.26);
    const pgX = rW * 0.26;
    const pgZ = rCz + rD * 0.16;
    const pgY = roofSlabY + 0.12;
    const pgH = 2.25;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        rIron.get(48).addBox(pgX + sx * (pgW * 0.48), pgY + pgH * 0.5, pgZ + sz * (pgD * 0.48), 0.12, pgH, 0.12, cIron);
      }
    }
    const nBeams = Math.max(5, Math.min(14, Math.round(pgW / 0.65)));
    for (let b = 0; b < nBeams; b++) {
      const bx = pgX - pgW * 0.48 + (pgW * 0.96 * b) / (nBeams - 1);
      rIron.get(32).addBox(bx, pgY + pgH + 0.06, pgZ, 0.08, 0.14, pgD + 0.28, cWood);
    }
  }

  // Rooftop botanical planter shrub(s) + wrought-iron parapet crest rail
  const rFoliage = createPrimPool(grpRoof, matFoliage, "roof_foliage");
  const railZ = rCz + rD * 0.5 - pThick * 0.5;
  const railY0 = roofSlabY + parapetH + 0.08;
  rIron.get(32).addBox(0, railY0 + 0.22, railZ, rW - 0.5, 0.032, 0.032, cIron);
  const nRailPosts = Math.max(5, Math.min(28, Math.round((rW - 0.8) / 1.4)));
  for (let i = 0; i <= nRailPosts; i++) {
    const px = -(rW - 0.6) * 0.5 + ((rW - 0.6) * i) / nRailPosts;
    rIron.get(32).addBox(px, railY0 + 0.11, railZ, 0.03, 0.22, 0.03, cIron);
  }
  const rpPositions = rW < 10.5 ? [[-rW * 0.26, rCz + rD * 0.24], [rW * 0.24, rCz + rD * 0.24]] : [[rW * 0.32, rCz + rD * 0.22]];
  for (let i = 0; i < rpPositions.length; i++) {
    const [rpx, rpz] = rpPositions[i];
    rTrim.get(48).addBox(rpx, roofSlabY + 0.28, rpz, 0.82, 0.34, 0.82, shadeColor(cStone, 0.94));
    rFoliage.get(900).addTreeCluster(rpx, roofSlabY + 0.42, rpz, 1, 0.0, 1.85, cTrunk, shadeColor(cFoliage, 1.06), {
      seed: Math.floor(rng() * 100000) + 500 + i * 31,
      trunkSegs: 6,
      canopyLatSegs: 5,
      canopyLonSegs: 7,
    });
  }

  // =========================================================================
  // Assemble named glTF hierarchy
  // =========================================================================
  const rootName = SHARD_ID + "_Root";
  const childIds = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanqueta.index }),
    scene.addNode({ name: "primary_building_mass", mesh: grpMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: grpWin.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index }),
  ];

  scene.addNode({
    name: rootName,
    isRoot: true,
    children: childIds,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const outGlbPath = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlbPath);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_" + entry.id + ".mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: uiAccentHex,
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
  console.log("[BUILT] " + entry.id + " | " + stats.triangles + " tris | " + stats.kb + " KB | minY=" + stats.bboxMin[1] + " | maxY=" + stats.bboxMax[1]);
}

build();
