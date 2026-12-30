#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) Builder for Shard B0302
 * Residencial Tapatia Modernista (Real Vallarta, Guadalajara)
 * License: MIT
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  hexToLinear,
  shadeColor,
  clamp,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD_ID = "B0302";
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

function isCoolBlueHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95);
}

function sanitizeHex(hex, fallback) {
  const s = String(hex || "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(s) || isCoolBlueHex(s)) return fallback;
  return s;
}

function hashId(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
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

function createPrimPool(grp, matIdx, baseName, maxVertsPerPrim = 46000) {
  const prims = [];
  let current = null;
  return (estimatedVerts = 24) => {
    if (!current || current.vertexCount + estimatedVerts > maxVertsPerPrim) {
      current = grp.addPrimitive(matIdx, `${baseName}_p${prims.length}`);
      prims.push(current);
    }
    return current;
  };
}

function buildShard() {
  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = queue.shards.find((s) => s.id === SHARD_ID);
  if (!entry) throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);

  const seed = hashId(entry.id);
  const rand = makeRng(seed);

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(2, Math.round(Number(entry.floors || 2)));
  const curbH = 0.16;
  const frontZ = D * 0.5;
  const backZ = -D * 0.5;
  const halfW = W * 0.5;
  const wallT = 0.28;
  const usableH = Math.max(floors * 3.1, H - curbH);
  const floorH = usableH / floors;

  // Deterministic architectural variation flags per shard
  const hasCantilever = rand() > 0.32;
  const cantileverSide = rand() > 0.5 ? 1 : -1;
  const bulkheadSide = rand() > 0.5 ? 1 : -1;
  const pergolaOnLeft = bulkheadSide > 0;
  const treeCountSidewalk = W >= 11.5 ? 2 : 1;
  const awningOverEntry = rand() > 0.35;
  const hasLouvers = rand() > 0.28;

  // Open walkable entrance_main portal dimensions
  const portalW = W < 6.0 ? Math.min(2.8, W * 0.5) : clamp(W * 0.24, 2.6, 3.4);
  const portalH = clamp(floorH * 0.88, 3.2, Math.min(3.8, floorH - 0.18));
  const vestD = Math.min(4.8, D * 0.45);
  const jambW = 0.22;
  const doorOuterW = portalW + jambW * 2;

  // Sanitized Zero-Blue OLED Guadalajara palette
  const pal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const mainStuccoHex = sanitizeHex(pal[0], "#B8A99A");
  const canteraHex = sanitizeHex(pal[1], "#E8DDD0");
  const terraHex = sanitizeHex(pal[2], "#C88A5A");
  const sandTrimHex = sanitizeHex(pal[3], "#D9C3A8");
  const darkMetalHex = sanitizeHex(pal[4], "#5B4A3F");
  const uiAccentHex = sanitizeHex(entry.uiAccentHex, "#FF6B00");

  const cStucco = hexToLinear(mainStuccoHex);
  const cCantera = hexToLinear(canteraHex);
  const cTerra = hexToLinear(terraHex);
  const cSand = hexToLinear(sandTrimHex);
  const cBronze = hexToLinear(darkMetalHex);
  const cIron = hexToLinear("#2A231E");
  const cConcrete = hexToLinear("#9A948A");
  const cConcreteDark = hexToLinear("#787269");
  const cSoil = hexToLinear("#3F2E21");
  const cTrunk = hexToLinear("#4D3627");
  const cFoliage = hexToLinear(rand() > 0.4 ? "#2D5A36" : "#3B6B38");
  const cGlass = hexToLinear("#2E2722");
  const cAmber = hexToLinear("#FFB74D");
  const cAccent = hexToLinear(uiAccentHex);
  const cWood = hexToLinear("#6B442A");
  const cSolarObs = hexToLinear("#2B221B");
  const cTinaco = hexToLinear("#CBB89D");
  const cAzotea = hexToLinear(rand() > 0.45 ? "#B66E4E" : "#D6CEC2");

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);

  // Materials
  const mStucco = scene.addMaterial("Mat_Stucco_Main", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mCantera = scene.addMaterial("Mat_Cantera_Trim", { roughnessFactor: 0.84, metallicFactor: 0.03 });
  const mConcrete = scene.addMaterial("Mat_Banqueta_Concrete", { roughnessFactor: 0.90, metallicFactor: 0.01 });
  const mIron = scene.addMaterial("Mat_Herreria_Iron", { roughnessFactor: 0.46, metallicFactor: 0.72 });
  const mGlass = scene.addMaterial("Mat_Warm_Glazing", { roughnessFactor: 0.14, metallicFactor: 0.25 });
  const mAmber = scene.addMaterial("Mat_Amber_Glow", {
    roughnessFactor: 0.35,
    metallicFactor: 0.05,
    emissiveFactor: [0.85, 0.50, 0.16],
  });
  const mWood = scene.addMaterial("Mat_Parota_Wood", { roughnessFactor: 0.68, metallicFactor: 0.02 });
  const mFoliage = scene.addMaterial("Mat_Botanical", { roughnessFactor: 0.82, metallicFactor: 0.0 });
  const mRoof = scene.addMaterial("Mat_Azotea_Waterproof", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mSolar = scene.addMaterial("Mat_Solar_BronzeObsidian", { roughnessFactor: 0.22, metallicFactor: 0.65 });

  // =========================================================================
  // 1. BANQUETA_016M_CURB (0.16m raised sidewalk apron, planter, tree, bollards)
  // =========================================================================
  const gBanq = scene.createMeshGroup("banqueta_016m_curb");
  const pBanqConc = createPrimPool(gBanq, mConcrete, "banq_conc");
  const pBanqTrim = createPrimPool(gBanq, mCantera, "banq_trim");
  const pBanqIron = createPrimPool(gBanq, mIron, "banq_iron");
  const pBanqFol = createPrimPool(gBanq, mFoliage, "banq_fol");
  const pBanqAmb = createPrimPool(gBanq, mAmber, "banq_amb");

  const swSide = 0.55;
  const swFront = 2.15;
  const swBack = 0.45;
  const swW = W + swSide * 2;
  const swD = D + swFront + swBack;
  const swCenterZ = (swFront - swBack) * 0.5;

  // Main sidewalk slab resting cleanly at Y = 0.000 up to Y = 0.160
  pBanqConc(48).addBox(0, curbH * 0.5, swCenterZ, swW, curbH, swD, cConcrete);

  // Beveled front street curb nose along +Z
  const curbEdgeZ = frontZ + swFront;
  const segCountX = Math.max(8, Math.round(swW / 1.4));
  const segW = swW / segCountX;
  for (let i = 0; i < segCountX; i++) {
    const x = -swW * 0.5 + (i + 0.5) * segW;
    const isDriveway = Math.abs(x) < portalW * 0.62;
    const curbTop = isDriveway ? curbH * 0.65 : curbH + 0.015;
    const tint = isDriveway ? shadeColor(cConcrete, 0.88) : shadeColor(cConcreteDark, 0.96 + (i % 2) * 0.04);
    pBanqConc(24).addBox(x, curbTop * 0.5, curbEdgeZ + 0.09, segW - 0.03, curbTop, 0.18, tint);
    // Subtle paving tile joint strip along front apron
    if (!isDriveway) {
      pBanqTrim(24).addBox(x, curbH + 0.006, curbEdgeZ - 0.25, segW - 0.04, 0.012, 0.42, shadeColor(cSand, 0.94));
    }
  }

  // Side curb bevels along ±X
  const segCountZ = Math.max(6, Math.round(swD / 1.8));
  const segDZ = swD / segCountZ;
  for (let i = 0; i < segCountZ; i++) {
    const z = swCenterZ - swD * 0.5 + (i + 0.5) * segDZ;
    pBanqConc(48).addBox(-swW * 0.5 - 0.07, curbH * 0.5, z, 0.14, curbH, segDZ - 0.03, shadeColor(cConcreteDark, 0.95));
    pBanqConc(48).addBox(swW * 0.5 + 0.07, curbH * 0.5, z, 0.14, curbH, segDZ - 0.03, shadeColor(cConcreteDark, 0.95));
  }

  // Entry recessed apron leading from curb straight into entrance_main
  const apronTileRows = 4;
  for (let r = 0; r < apronTileRows; r++) {
    const az = frontZ + 0.25 + (r + 0.5) * ((swFront - 0.5) / apronTileRows);
    pBanqTrim(24).addBox(0, curbH + 0.008, az, portalW + 0.5, 0.016, 0.34, shadeColor(cCantera, r % 2 === 0 ? 1.0 : 0.93));
  }

  // Planter pit(s) with sculpted Guadalajara tree(s) placed clear of entrance_main
  const planterZ = frontZ + swFront * 0.62;
  const planterOffsets = treeCountSidewalk === 2
    ? [-Math.max(portalW * 0.5 + 1.6, W * 0.34), Math.max(portalW * 0.5 + 1.6, W * 0.34)]
    : [bulkheadSide * Math.max(portalW * 0.5 + 1.35, W * 0.30)];

  for (let i = 0; i < planterOffsets.length; i++) {
    const px = planterOffsets[i];
    if (Math.abs(px) > halfW + 0.2) continue;
    const pSize = 1.25;
    // Masonry curb surround
    pBanqTrim(96).addBox(px, curbH + 0.09, planterZ + pSize * 0.5, pSize + 0.18, 0.18, 0.14, cCantera);
    pBanqTrim(96).addBox(px, curbH + 0.09, planterZ - pSize * 0.5, pSize + 0.18, 0.18, 0.14, cCantera);
    pBanqTrim(96).addBox(px - pSize * 0.5, curbH + 0.09, planterZ, 0.14, 0.18, pSize - 0.10, cCantera);
    pBanqTrim(96).addBox(px + pSize * 0.5, curbH + 0.09, planterZ, 0.14, 0.18, pSize - 0.10, cCantera);
    // Soil bed
    pBanqConc(24).addBox(px, curbH + 0.04, planterZ, pSize - 0.12, 0.08, pSize - 0.12, cSoil);
    // Sculpted tree cluster (seated at curbH + 0.06, canopy clear of facade & door)
    pBanqFol(1400).addTreeCluster(px, curbH + 0.06, planterZ + 0.06, 1, 0.0, 3.6 + (i % 2) * 0.5, cTrunk, cFoliage, {
      seed: seed + i * 71 + 19,
      trunkSegs: 10,
      canopyLatSegs: 9,
      canopyLonSegs: 12,
      groundY: curbH,
    });
  }

  // Sculpted entryway potted shrubs flanking entrance_main (clear of walkway)
  for (const sgn of [-1, 1]) {
    const potX = sgn * (portalW * 0.5 + jambW + 0.42);
    const potZ = frontZ + 0.52;
    pBanqTrim(280).addLathe(
      potX,
      curbH,
      potZ,
      [
        [0.0, 0.0],
        [0.20, 0.0],
        [0.26, 0.24],
        [0.28, 0.46],
        [0.24, 0.48],
        [0.22, 0.42],
        [0.0, 0.42],
      ],
      14,
      cTerra,
      { groundY: curbH }
    );
    pBanqFol(420).addSphere(potX, curbH + 0.72, potZ, 0.30, 0.34, 0.30, 9, 12, shadeColor(cFoliage, sgn > 0 ? 1.04 : 0.94), { groundY: curbH });
    pBanqFol(320).addSphere(potX + sgn * 0.11, curbH + 0.92, potZ + 0.06, 0.19, 0.20, 0.19, 8, 10, shadeColor(cFoliage, 1.08), { groundY: curbH });
    pBanqFol(320).addSphere(potX - sgn * 0.09, curbH + 0.88, potZ - 0.08, 0.17, 0.18, 0.17, 8, 10, shadeColor(cFoliage, 0.88), { groundY: curbH });
  }

  // Pedestrian bollards flanking the entrance walkway + low warm bollard lamps
  const bollardXs = [-portalW * 0.5 - 0.58, portalW * 0.5 + 0.58];
  for (const bx of bollardXs) {
    const bz = curbEdgeZ - 0.48;
    pBanqIron(160).addCylinder(bx, curbH, bz, 0.085, 0.075, 0.78, 10, cIron, { groundY: curbH });
    pBanqAmb(80).addCylinder(bx, curbH + 0.78, bz, 0.070, 0.070, 0.11, 10, cAmber, { groundY: curbH });
    pBanqIron(120).addCylinder(bx, curbH + 0.89, bz, 0.085, 0.04, 0.07, 10, cIron, { groundY: curbH });
    // Decorative brass collar ring
    pBanqTrim(120).addRing(bx, curbH + 0.58, bz, 0.078, 0.095, 0.04, 10, cAccent, { groundY: curbH });
  }

  // Modernist street lamp pole on one side of the sidewalk
  const lampX = -bulkheadSide * Math.min(halfW + 0.15, halfW - 0.25);
  const lampZ = curbEdgeZ - 0.42;
  if (Math.abs(lampX) > portalW * 0.5 + 0.9) {
    pBanqIron(200).addCylinder(lampX, curbH, lampZ, 0.11, 0.09, 0.42, 10, cIron, { groundY: curbH });
    pBanqIron(200).addCylinder(lampX, curbH + 0.42, lampZ, 0.06, 0.045, 3.25, 10, cIron, { groundY: curbH });
    pBanqIron(48).addBox(lampX + bulkheadSide * 0.28, curbH + 3.65, lampZ, 0.62, 0.09, 0.14, cIron);
    pBanqAmb(24).addBox(lampX + bulkheadSide * 0.44, curbH + 3.58, lampZ, 0.34, 0.05, 0.10, cAmber);
  }

  // =========================================================================
  // 2. PRIMARY_BUILDING_MASS (Split ground-floor +Z wall, stepped volumes)
  // =========================================================================
  const gMass = scene.createMeshGroup("primary_building_mass");
  const pMassStucco = createPrimPool(gMass, mStucco, "mass_stucco");
  const pMassCantera = createPrimPool(gMass, mCantera, "mass_cantera");
  const pMassBronze = createPrimPool(gMass, mIron, "mass_bronze");
  const pMassWood = createPrimPool(gMass, mWood, "mass_wood");

  const groundTopY = curbH + floorH;
  const roofBaseY = curbH + usableH;
  const leftBayW = halfW - doorOuterW * 0.5;
  const rightBayW = halfW - doorOuterW * 0.5;
  const zocaloH = 0.58;

  // Ground floor LEFT & RIGHT bays (leaving central doorway cutout completely hollow & walkable!)
  if (leftBayW > 0.2) {
    const lcx = -(doorOuterW * 0.5 + leftBayW * 0.5);
    pMassStucco(24).addBox(lcx, curbH + floorH * 0.5, frontZ - wallT * 0.5, leftBayW, floorH, wallT, cStucco);
    pMassCantera(24).addBox(lcx, curbH + zocaloH * 0.5, frontZ + 0.04, leftBayW + 0.02, zocaloH, 0.10, shadeColor(cBronze, 0.92));
  }
  if (rightBayW > 0.2) {
    const rcx = doorOuterW * 0.5 + rightBayW * 0.5;
    pMassStucco(24).addBox(rcx, curbH + floorH * 0.5, frontZ - wallT * 0.5, rightBayW, floorH, wallT, cStucco);
    pMassCantera(24).addBox(rcx, curbH + zocaloH * 0.5, frontZ + 0.04, rightBayW + 0.02, zocaloH, 0.10, shadeColor(cBronze, 0.92));
  }
  // Ground floor upper spandrel/lintel above entrance_main cutout
  const spandrelH = Math.max(0.16, floorH - portalH);
  pMassStucco(24).addBox(0, curbH + portalH + spandrelH * 0.5, frontZ - wallT * 0.5, doorOuterW + 0.04, spandrelH, wallT, cStucco);

  // Rear solid core behind vestibule (does NOT overlap vestibule space [-doorOuterW/2..+doorOuterW/2, frontZ-vestD..frontZ])
  const rearDepth = Math.max(0.6, D - vestD);
  pMassStucco(24).addBox(0, curbH + floorH * 0.5, backZ + rearDepth * 0.5, W, floorH, rearDepth, cStucco);
  // Left & right ground-floor mass flanking the hollow vestibule
  if (leftBayW > 0.2) {
    const lcx = -(doorOuterW * 0.5 + leftBayW * 0.5);
    pMassStucco(24).addBox(lcx, curbH + floorH * 0.5, frontZ - vestD * 0.5, leftBayW, floorH, vestD, cStucco);
  }
  if (rightBayW > 0.2) {
    const rcx = doorOuterW * 0.5 + rightBayW * 0.5;
    pMassStucco(24).addBox(rcx, curbH + floorH * 0.5, frontZ - vestD * 0.5, rightBayW, floorH, vestD, cStucco);
  }

  // Side & rear base zocalo (plinth) wrapping the building
  pMassCantera(24).addBox(-halfW - 0.04, curbH + zocaloH * 0.5, 0, 0.10, zocaloH, D + 0.06, shadeColor(cBronze, 0.92));
  pMassCantera(24).addBox(halfW + 0.04, curbH + zocaloH * 0.5, 0, 0.10, zocaloH, D + 0.06, shadeColor(cBronze, 0.92));
  pMassCantera(24).addBox(0, curbH + zocaloH * 0.5, backZ - 0.04, W + 0.12, zocaloH, 0.10, shadeColor(cBronze, 0.92));

  // Upper floor volumes with subtle modernista cantilevered bay / stepping
  for (let f = 1; f < floors; f++) {
    const fy0 = curbH + f * floorH;
    const fcy = fy0 + floorH * 0.5;
    const wallColor = f === floors - 1 ? shadeColor(cStucco, 1.03) : cStucco;
    // Main upper floor box
    pMassStucco(24).addBox(0, fcy, 0, W, floorH, D, wallColor);

    // Horizontal stringcourse slab molding separating floors
    pMassCantera(24).addBox(0, fy0 + 0.10, frontZ + 0.14, W + 0.28, 0.20, 0.34, cCantera);
    pMassCantera(24).addBox(-halfW - 0.08, fy0 + 0.10, 0, 0.18, 0.20, D + 0.18, shadeColor(cCantera, 0.95));
    pMassCantera(24).addBox(halfW + 0.08, fy0 + 0.10, 0, 0.18, 0.20, D + 0.18, shadeColor(cCantera, 0.95));
    pMassCantera(24).addBox(0, fy0 + 0.10, backZ - 0.08, W + 0.18, 0.20, 0.18, shadeColor(cCantera, 0.92));

    // Cantilevered modernist accent volume on upper floor
    if (hasCantilever && f === 1) {
      const cvW = Math.min(W * 0.44, 5.2);
      const cvX = cantileverSide * (halfW - cvW * 0.5 - 0.25);
      if (Math.abs(cvX) + cvW * 0.5 <= halfW + 0.05) {
        pMassStucco(24).addBox(cvX, fcy, frontZ + 0.24, cvW, floorH - 0.08, 0.52, shadeColor(cTerra, 0.96));
        pMassWood(24).addBox(cvX, fy0 + 0.04, frontZ + 0.24, cvW - 0.08, 0.08, 0.50, cWood);
      }
    }
  }

  // Top fascia cornice profile wrapping the roofline
  pMassCantera(180).addCorniceProfile(0, roofBaseY - 0.34, 0, W, 0.32, null, cCantera, {
    height: 0.36,
    wrapRect: [W + 0.12, D + 0.12],
    groundY: curbH,
  });

  // Vertical architectural corner pilasters & rhythmic stucco fins on +Z facade
  const pilasterXs = [-halfW + 0.18, halfW - 0.18];
  for (const px of pilasterXs) {
    pMassCantera(24).addBox(px, curbH + usableH * 0.5, frontZ + 0.09, 0.36, usableH, 0.20, shadeColor(cCantera, 0.98));
    // Side corner return pilaster
    const sx = px < 0 ? -halfW - 0.07 : halfW + 0.07;
    pMassCantera(24).addBox(sx, curbH + usableH * 0.5, frontZ - 0.18, 0.16, usableH, 0.36, shadeColor(cCantera, 0.94));
  }

  // Decorative recessed vertical terracotta fin blades between facade bays
  if (W >= 9.0) {
    const finOffsets = [-W * 0.28, W * 0.28];
    for (const fx of finOffsets) {
      if (Math.abs(fx) < doorOuterW * 0.5 + 0.35) continue;
      pMassBronze(24).addBox(fx, groundTopY + (usableH - floorH) * 0.5, frontZ + 0.18, 0.10, usableH - floorH, 0.34, cBronze);
    }
  }

  // Subtle decorative horizontal wood-slat accent band under roofline
  const slatCount = Math.max(8, Math.round(W / 0.85));
  const slatStep = (W - 0.8) / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const sx = -(W - 0.8) * 0.5 + (i + 0.5) * slatStep;
    pMassWood(24).addBox(sx, roofBaseY - 0.16, frontZ + 0.14, 0.08, 0.22, 0.16, cWood);
  }

  // =========================================================================
  // 3. STREET_FACADE_WINDOWS (Recessed windows, sills, herreria balconies, louvers)
  // =========================================================================
  const gWin = scene.createMeshGroup("street_facade_windows");
  const pWinFrame = createPrimPool(gWin, mIron, "win_frame");
  const pWinGlass = createPrimPool(gWin, mGlass, "win_glass");
  const pWinTrim = createPrimPool(gWin, mCantera, "win_trim");
  const pWinWood = createPrimPool(gWin, mWood, "win_wood");

  const addDetailedWindow = (cx, cy, cz, ww, wh, normalDir, withBalcony = false, withLouvers = false) => {
    const isZ = normalDir === "+Z" || normalDir === "-Z";
    const sgn = normalDir === "+Z" || normalDir === "+X" ? 1 : -1;
    const placeBox = (lx, ly, lz, sx, sy, sz, pool, color) => {
      if (isZ) {
        pool(24).addBox(cx + lx, cy + ly, cz + lz * sgn, sx, sy, sz, color);
      } else {
        pool(24).addBox(cx + lz * sgn, cy + ly, cz + lx, sz, sy, sx, color);
      }
    };

    const frameT = 0.085;
    const frameD = 0.18;
    // Recessed dark-warm glazing pane
    placeBox(0, 0, 0.02, ww - frameT * 1.4, wh - frameT * 1.4, 0.05, pWinGlass, cGlass);
    // Outer frame (top, bottom, left, right)
    placeBox(0, wh * 0.5 - frameT * 0.5, 0.07, ww, frameT, frameD, pWinFrame, cIron);
    placeBox(0, -wh * 0.5 + frameT * 0.5, 0.07, ww, frameT, frameD, pWinFrame, cIron);
    placeBox(-ww * 0.5 + frameT * 0.5, 0, 0.07, frameT, wh - frameT * 2, frameD, pWinFrame, cIron);
    placeBox(ww * 0.5 - frameT * 0.5, 0, 0.07, frameT, wh - frameT * 2, frameD, pWinFrame, cIron);
    // Center mullion & transom bar
    placeBox(0, 0, 0.07, 0.05, wh - frameT * 2, 0.10, pWinFrame, cIron);
    placeBox(0, wh * 0.18, 0.07, ww - frameT * 2, 0.045, 0.09, pWinFrame, cIron);

    // Molded cantera surround / lintel hood / sloped sill
    placeBox(0, wh * 0.5 + 0.09, 0.13, ww + 0.24, 0.16, 0.22, pWinTrim, cCantera);
    placeBox(0, -wh * 0.5 - 0.08, 0.15, ww + 0.28, 0.14, 0.28, pWinTrim, shadeColor(cCantera, 0.96));
    // Side reveal jamb trim
    placeBox(-ww * 0.5 - 0.06, 0, 0.08, 0.12, wh + 0.04, 0.14, pWinTrim, shadeColor(cSand, 0.94));
    placeBox(ww * 0.5 + 0.06, 0, 0.08, 0.12, wh + 0.04, 0.14, pWinTrim, shadeColor(cSand, 0.94));

    // Optional modernist wooden/bronze vertical louvers on one side
    if (withLouvers) {
      const nSlats = 5;
      const panelW = Math.min(0.55, ww * 0.30);
      const startX = -ww * 0.5 - panelW - 0.06;
      for (let s = 0; s < nSlats; s++) {
        const lx = startX + (s + 0.5) * (panelW / nSlats);
        placeBox(lx, 0, 0.16, 0.035, wh + 0.06, 0.09, pWinWood, cWood);
      }
    }

    // Optional wrought-iron balcony (herreria) with projecting slab & balusters
    if (withBalcony) {
      const balD = 0.72;
      const balW = ww + 0.42;
      const railH = 1.02;
      const slabY = -wh * 0.5 - 0.08;
      // Balcony slab
      placeBox(0, slabY, balD * 0.5 + 0.04, balW, 0.16, balD, pWinTrim, shadeColor(cCantera, 0.94));
      // Decorative corbel brackets beneath balcony
      placeBox(-balW * 0.38, slabY - 0.18, balD * 0.35, 0.14, 0.24, 0.44, pWinTrim, cSand);
      placeBox(balW * 0.38, slabY - 0.18, balD * 0.35, 0.14, 0.24, 0.44, pWinTrim, cSand);
      // Top & bottom iron rails
      placeBox(0, slabY + 0.08 + railH, balD + 0.02, balW - 0.06, 0.055, 0.055, pWinFrame, cIron);
      placeBox(0, slabY + 0.16, balD + 0.02, balW - 0.06, 0.04, 0.04, pWinFrame, cIron);
      // Side return rails
      placeBox(-balW * 0.5 + 0.05, slabY + 0.08 + railH, balD * 0.5 + 0.02, 0.055, 0.055, balD, pWinFrame, cIron);
      placeBox(balW * 0.5 - 0.05, slabY + 0.08 + railH, balD * 0.5 + 0.02, 0.055, 0.055, balD, pWinFrame, cIron);
      // Vertical wrought-iron balusters
      const balCount = Math.max(8, Math.round(balW / 0.17));
      for (let b = 0; b <= balCount; b++) {
        const bx = -balW * 0.5 + 0.06 + (b / balCount) * (balW - 0.12);
        const thick = b === 0 || b === balCount ? 0.055 : 0.028;
        placeBox(bx, slabY + 0.08 + railH * 0.5, balD + 0.02, thick, railH, thick, pWinFrame, cIron);
      }
      // Side balusters
      for (let b = 1; b <= 3; b++) {
        const bz = (b / 4) * balD;
        placeBox(-balW * 0.5 + 0.05, slabY + 0.08 + railH * 0.5, bz, 0.028, railH, 0.028, pWinFrame, cIron);
        placeBox(balW * 0.5 - 0.05, slabY + 0.08 + railH * 0.5, bz, 0.028, railH, 0.028, pWinFrame, cIron);
      }
    }
  };

  // Front (+Z) facade windows on all floors
  const frontBays = clamp(Math.round(W / 3.4), 2, 7);
  const frontSpacing = (W - 1.4) / frontBays;
  for (let f = 0; f < floors; f++) {
    const winY = curbH + f * floorH + floorH * (f === 0 ? 0.54 : 0.52);
    const winH = f === 0 ? Math.min(1.85, floorH * 0.52) : Math.min(2.05, floorH * 0.58);
    const winW = clamp(frontSpacing * 0.52, 1.15, 2.05);
    const isCantFloor = hasCantilever && f === 1;

    for (let i = 0; i < frontBays; i++) {
      const wx = -(W - 1.4) * 0.5 + (i + 0.5) * frontSpacing;
      // Skip ground-floor window if overlapping central entrance_main portal
      if (f === 0 && Math.abs(wx) < doorOuterW * 0.5 + winW * 0.5 + 0.25) continue;
      // Slight Z offset if on the cantilevered upper bay
      const onCant = isCantFloor && cantileverSide * wx > 0.2 && Math.abs(wx) < halfW - 0.4;
      const wz = frontZ + (onCant ? 0.48 : 0.0);
      addDetailedWindow(wx, winY, wz, winW, winH, "+Z", f >= 1 && !onCant, hasLouvers && f >= 1 && i % 2 === 0);
    }
  }

  // Side (±X) windows for 360-degree richness
  const sideBays = clamp(Math.round(D / 4.2), 2, 5);
  const sideSpacing = (D - 2.0) / sideBays;
  for (let f = 0; f < floors; f++) {
    const winY = curbH + f * floorH + floorH * 0.54;
    const winH = Math.min(1.65, floorH * 0.46);
    const winW = clamp(sideSpacing * 0.44, 1.0, 1.65);
    for (let i = 0; i < sideBays; i++) {
      const wz = -(D - 2.0) * 0.5 + (i + 0.5) * sideSpacing;
      // Keep side ground windows behind the front vestibule zone
      if (f === 0 && wz > frontZ - vestD + 0.5) continue;
      addDetailedWindow(-halfW, winY, wz, winW, winH, "-X", false, false);
      addDetailedWindow(halfW, winY, wz, winW, winH, "+X", false, false);
    }
  }

  // Rear (-Z) facade windows
  const rearBays = clamp(Math.round(W / 4.0), 2, 6);
  const rearSpacing = (W - 1.8) / rearBays;
  for (let f = 0; f < floors; f++) {
    const winY = curbH + f * floorH + floorH * 0.54;
    const winH = Math.min(1.55, floorH * 0.44);
    const winW = clamp(rearSpacing * 0.44, 1.0, 1.6);
    for (let i = 0; i < rearBays; i++) {
      const wx = -(W - 1.8) * 0.5 + (i + 0.5) * rearSpacing;
      addDetailedWindow(wx, winY, backZ, winW, winH, "-Z", false, false);
    }
  }

  // =========================================================================
  // 4. ENTRANCE_MAIN (Open walkable portal, hollow vestibule, canopy, sconces)
  // =========================================================================
  const gEnt = scene.createMeshGroup("entrance_main");
  const pEntCantera = createPrimPool(gEnt, mCantera, "ent_cantera");
  const pEntWood = createPrimPool(gEnt, mWood, "ent_wood");
  const pEntIron = createPrimPool(gEnt, mIron, "ent_iron");
  const pEntAmber = createPrimPool(gEnt, mAmber, "ent_amber");
  const pEntGlass = createPrimPool(gEnt, mGlass, "ent_glass");

  // Sculpted cantera jambs framing the walkable opening
  pEntCantera(24).addBox(-(portalW * 0.5 + jambW * 0.5), curbH + portalH * 0.5, frontZ - 0.04, jambW, portalH, 0.42, cCantera);
  pEntCantera(24).addBox(portalW * 0.5 + jambW * 0.5, curbH + portalH * 0.5, frontZ - 0.04, jambW, portalH, 0.42, cCantera);
  // Moulded jamb base plinths
  pEntCantera(24).addBox(-(portalW * 0.5 + jambW * 0.5), curbH + 0.24, frontZ + 0.04, jambW + 0.12, 0.48, 0.52, shadeColor(cBronze, 0.90));
  pEntCantera(24).addBox(portalW * 0.5 + jambW * 0.5, curbH + 0.24, frontZ + 0.04, jambW + 0.12, 0.48, 0.52, shadeColor(cBronze, 0.90));
  // Proud lintel header
  pEntCantera(24).addBox(0, curbH + portalH + 0.16, frontZ + 0.06, doorOuterW + 0.36, 0.32, 0.52, cCantera);

  // Cantilevered modernist canopy / marquee projecting over the entry
  const canD = awningOverEntry ? 1.55 : 1.25;
  const canY = curbH + portalH + 0.34;
  pEntIron(24).addBox(0, canY, frontZ + canD * 0.5, doorOuterW + 0.65, 0.16, canD, cIron);
  pEntWood(24).addBox(0, canY - 0.09, frontZ + canD * 0.5, doorOuterW + 0.45, 0.04, canD - 0.12, cWood);
  // Recessed warm-amber under-canopy linear soffit glow
  pEntAmber(24).addBox(0, canY - 0.115, frontZ + canD * 0.46, portalW * 0.78, 0.025, 0.14, cAmber);

  // Hollow walkable vestibule interior (floor, side walls, ceiling, back wall + inner lobby door)
  const vestCenterZ = frontZ - vestD * 0.5;
  // Vestibule floor (flush with curbH + 0.01)
  pEntCantera(24).addBox(0, curbH + 0.01, vestCenterZ, portalW + 0.12, 0.04, vestD, shadeColor(cSand, 0.90));
  // Interior left & right vestibule walls
  pEntCantera(24).addBox(-portalW * 0.5 - 0.08, curbH + portalH * 0.5, vestCenterZ, 0.16, portalH, vestD, shadeColor(cCantera, 0.88));
  pEntCantera(24).addBox(portalW * 0.5 + 0.08, curbH + portalH * 0.5, vestCenterZ, 0.16, portalH, vestD, shadeColor(cCantera, 0.88));
  // Vestibule ceiling soffit
  pEntWood(24).addBox(0, curbH + portalH - 0.04, vestCenterZ, portalW + 0.24, 0.08, vestD, shadeColor(cWood, 0.90));
  // Interior ceiling warm-amber light fixture
  pEntAmber(24).addBox(0, curbH + portalH - 0.10, vestCenterZ, 0.75, 0.04, 0.75, cAmber);

  // Back wall of vestibule with recessed wooden/glass inner lobby door
  const innerWallZ = frontZ - vestD + 0.08;
  pEntCantera(24).addBox(0, curbH + portalH * 0.5, innerWallZ, portalW + 0.20, portalH, 0.16, shadeColor(cStucco, 0.86));
  const innerDoorW = Math.min(1.65, portalW * 0.62);
  const innerDoorH = Math.min(2.55, portalH * 0.80);
  pEntWood(24).addBox(0, curbH + innerDoorH * 0.5, innerWallZ + 0.10, innerDoorW, innerDoorH, 0.08, cWood);
  pEntGlass(24).addBox(-innerDoorW * 0.22, curbH + innerDoorH * 0.58, innerWallZ + 0.15, innerDoorW * 0.34, innerDoorH * 0.62, 0.03, cGlass);
  pEntGlass(24).addBox(innerDoorW * 0.22, curbH + innerDoorH * 0.58, innerWallZ + 0.15, innerDoorW * 0.34, innerDoorH * 0.62, 0.03, cGlass);
  // Warm bronze door handles
  pEntIron(24).addBox(-0.10, curbH + 1.05, innerWallZ + 0.19, 0.04, 0.42, 0.06, cAccent);
  pEntIron(24).addBox(0.10, curbH + 1.05, innerWallZ + 0.19, 0.04, 0.42, 0.06, cAccent);

  // Flanking warm-amber entry wall sconces + house number plaque
  for (const sgn of [-1, 1]) {
    const sx = sgn * (portalW * 0.5 + jambW + 0.28);
    const sy = curbH + 2.15;
    pEntIron(24).addBox(sx, sy, frontZ + 0.10, 0.12, 0.26, 0.10, cIron);
    pEntAmber(120).addSphere(sx, sy + 0.04, frontZ + 0.20, 0.075, 0.09, 0.075, 8, 10, cAmber);
  }
  // Accent address plaque on right jamb side
  pEntIron(24).addBox(portalW * 0.5 + jambW + 0.34, curbH + 1.58, frontZ + 0.06, 0.44, 0.26, 0.04, cIron);
  pEntAmber(24).addBox(portalW * 0.5 + jambW + 0.34, curbH + 1.58, frontZ + 0.09, 0.34, 0.16, 0.02, cAccent);

  // =========================================================================
  // 5. AZOTEA_ROOF_PARAPET (Waterproof slab, pretil, bulkhead, pergola, tinaco, solar, HVAC)
  // =========================================================================
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const pRoofSlab = createPrimPool(gRoof, mRoof, "roof_slab");
  const pRoofTrim = createPrimPool(gRoof, mCantera, "roof_trim");
  const pRoofIron = createPrimPool(gRoof, mIron, "roof_iron");
  const pRoofWood = createPrimPool(gRoof, mWood, "roof_wood");
  const pRoofSolar = createPrimPool(gRoof, mSolar, "roof_solar");

  const parapetH = 1.02;
  const parapetT = 0.26;
  const azoteaY = roofBaseY;

  // Waterproof terracotta or elastomeric slab
  pRoofSlab(24).addBox(0, azoteaY + 0.06, 0, W - 0.12, 0.12, D - 0.12, cAzotea);

  // Perimeter parapet walls (pretil) with beveled coping cap
  const addParapetWall = (cx, cz, sx, sz) => {
    pRoofSlab(24).addBox(cx, azoteaY + parapetH * 0.5, cz, sx, parapetH, sz, shadeColor(cStucco, 0.96));
    pRoofTrim(24).addBox(cx, azoteaY + parapetH + 0.06, cz, sx + 0.08, 0.12, sz + 0.08, cCantera);
  };
  addParapetWall(0, frontZ - parapetT * 0.5, W, parapetT);
  addParapetWall(0, backZ + parapetT * 0.5, W, parapetT);
  addParapetWall(-halfW + parapetT * 0.5, 0, parapetT, D - parapetT * 2);
  addParapetWall(halfW - parapetT * 0.5, 0, parapetT, D - parapetT * 2);

  // Rooftop stair bulkhead (cubo de escalera)
  const bhW = Math.min(3.4, W * 0.34);
  const bhD = Math.min(3.6, D * 0.36);
  const bhH = 2.45;
  const bhX = bulkheadSide * Math.max(0.2, halfW - bhW * 0.5 - 1.1);
  const bhZ = -Math.max(0.2, D * 0.5 - bhD * 0.5 - 1.1);
  pRoofSlab(24).addBox(bhX, azoteaY + 0.12 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cStucco, 0.92));
  pRoofTrim(24).addBox(bhX, azoteaY + 0.12 + bhH + 0.08, bhZ, bhW + 0.24, 0.16, bhD + 0.24, cCantera);
  // Bulkhead rooftop access door facing +Z
  pRoofIron(24).addBox(bhX, azoteaY + 0.12 + 1.02, bhZ + bhD * 0.5 + 0.05, 0.96, 2.02, 0.08, cIron);

  // Elevated tinaco water tank (lathed Rotoplas-style profile) on masonry/steel stand
  const tinX = bhX + bulkheadSide * 0.1;
  const tinZ = bhZ;
  const standY = azoteaY + 0.12 + bhH + 0.16;
  for (const dx of [-0.52, 0.52]) {
    for (const dz of [-0.52, 0.52]) {
      pRoofIron(24).addBox(tinX + dx, standY + 0.38, tinZ + dz, 0.09, 0.76, 0.09, cIron);
    }
  }
  pRoofIron(24).addBox(tinX, standY + 0.78, tinZ, 1.24, 0.08, 1.24, cIron);
  pRoofTrim(420).addLathe(
    tinX,
    standY + 0.82,
    tinZ,
    [
      [0.0, 0.0],
      [0.54, 0.0],
      [0.58, 0.18],
      [0.58, 0.98],
      [0.54, 1.18],
      [0.36, 1.32],
      [0.24, 1.36],
      [0.24, 1.46],
      [0.0, 1.46],
    ],
    18,
    cTinaco,
    { groundY: standY + 0.82 }
  );

  // Modernist rooftop timber/steel pergola on terrace side
  const pgW = Math.min(4.2, W * 0.42);
  const pgD = Math.min(3.4, D * 0.34);
  const pgX = (pergolaOnLeft ? -1 : 1) * Math.max(0.2, halfW - pgW * 0.5 - 0.95);
  const pgZ = frontZ - pgD * 0.5 - 1.1;
  const pgH = 2.35;
  for (const dx of [-pgW * 0.5 + 0.12, pgW * 0.5 - 0.12]) {
    for (const dz of [-pgD * 0.5 + 0.12, pgD * 0.5 - 0.12]) {
      pRoofIron(24).addBox(pgX + dx, azoteaY + 0.12 + pgH * 0.5, pgZ + dz, 0.14, pgH, 0.14, cIron);
    }
  }
  // Perimeter steel beams
  pRoofIron(24).addBox(pgX, azoteaY + 0.12 + pgH, pgZ - pgD * 0.5 + 0.12, pgW, 0.16, 0.14, cIron);
  pRoofIron(24).addBox(pgX, azoteaY + 0.12 + pgH, pgZ + pgD * 0.5 - 0.12, pgW, 0.16, 0.14, cIron);
  const pgRafters = clamp(Math.round(pgW / 0.34), 6, 14);
  for (let i = 0; i < pgRafters; i++) {
    const rx = pgX - pgW * 0.5 + 0.22 + (i / (pgRafters - 1)) * (pgW - 0.44);
    pRoofWood(24).addBox(rx, azoteaY + 0.12 + pgH + 0.08, pgZ, 0.075, 0.12, pgD + 0.18, cWood);
  }

  // Solar water heater arrays (warm-bronze/obsidian frame, zero cool-blue!)
  const solarCount = W >= 11.0 ? 2 : 1;
  for (let s = 0; s < solarCount; s++) {
    const sx = pgX + (solarCount === 2 ? (s === 0 ? -0.95 : 0.95) : 0);
    const sz = backZ + 1.85;
    if (Math.abs(sx - bhX) < bhW * 0.5 + 0.8 && Math.abs(sz - bhZ) < bhD * 0.5 + 0.8) continue;
    // Frame legs
    pRoofIron(24).addBox(sx - 0.65, azoteaY + 0.52, sz - 0.45, 0.07, 0.82, 0.07, cIron);
    pRoofIron(24).addBox(sx + 0.65, azoteaY + 0.52, sz - 0.45, 0.07, 0.82, 0.07, cIron);
    pRoofIron(24).addBox(sx - 0.65, azoteaY + 0.26, sz + 0.45, 0.07, 0.30, 0.07, cIron);
    pRoofIron(24).addBox(sx + 0.65, azoteaY + 0.26, sz + 0.45, 0.07, 0.30, 0.07, cIron);
    // Warm bronze/obsidian absorber manifold & frame
    pRoofSolar(24).addBox(sx, azoteaY + 0.66, sz, 1.52, 0.08, 1.28, cSolarObs);
    pRoofTrim(24).addCylinder(sx - 0.72, azoteaY + 0.94, sz - 0.46, 0.21, 0.21, 1.44, 12, cAccent, { groundY: azoteaY });
    // Evacuated warm-bronze collector tubes
    for (let t = 0; t < 8; t++) {
      const tx = sx - 0.60 + (t / 7) * 1.20;
      pRoofSolar(24).addBox(tx, azoteaY + 0.71, sz + 0.06, 0.09, 0.05, 1.12, shadeColor(cBronze, 1.15));
    }
  }

  // Screened HVAC condenser unit with louvered slats
  const hvacX = bhX - bulkheadSide * (bhW * 0.5 + 1.05);
  const hvacZ = Math.min(frontZ - 2.2, bhZ + 0.4);
  if (Math.abs(hvacX) < halfW - 0.9) {
    pRoofIron(24).addBox(hvacX, azoteaY + 0.56, hvacZ, 1.15, 0.88, 0.86, shadeColor(cBronze, 0.86));
    pRoofIron(120).addRing(hvacX, azoteaY + 1.00, hvacZ, 0.20, 0.34, 0.06, 12, cIron, { groundY: azoteaY });
    for (let l = 0; l < 6; l++) {
      pRoofTrim(24).addBox(hvacX, azoteaY + 0.24 + l * 0.12, hvacZ + 0.46, 1.08, 0.04, 0.06, shadeColor(cSand, 0.90));
    }
  }

  // =========================================================================
  // Assemble named scene graph under <ID>_Root
  // =========================================================================
  const nBanq = scene.addNode({ name: "banqueta_016m_curb", mesh: gBanq.index });
  const nMass = scene.addNode({ name: "primary_building_mass", mesh: gMass.index });
  const nWin = scene.addNode({ name: "street_facade_windows", mesh: gWin.index });
  const nEnt = scene.addNode({ name: "entrance_main", mesh: gEnt.index });
  const nRoof = scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index });

  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    isRoot: true,
    children: [nBanq, nMass, nWin, nEnt, nRoof],
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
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
  console.log(`[BUILT] ${entry.id} -> ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]} | maxY=${stats.bboxMax[1]}`);
}

buildShard();
