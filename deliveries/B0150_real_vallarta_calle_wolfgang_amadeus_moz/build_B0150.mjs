#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Builder — B0150: Bloque Real Vallarta Calle Wolfgang Amadeus Mozart #150
 * Style: Residencial Tapatia Modernista (2 floors)
 * Street: Calle Wolfgang Amadeus Mozart (Real Vallarta)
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
const SHARD_ID = "B0150";
const WORK_QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

function loadEntry() {
  const raw = JSON.parse(fs.readFileSync(WORK_QUEUE_PATH, "utf8"));
  const found = (raw.shards || []).find((s) => s.id === SHARD_ID);
  if (!found) {
    throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);
  }
  return found;
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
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

function sanitizeWarmHex(hex, fallback = "#D9C3A8") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    return fallback;
  }
  return "#" + clean.toUpperCase();
}

function createPrimPool(grp, matIdx, baseName, maxVertsPerPrim = 46000) {
  const prims = [];
  let current = grp.addPrimitive(matIdx, `${baseName}_0`);
  prims.push(current);
  return {
    get(needVerts = 256) {
      if (current.vertexCount + needVerts > maxVertsPerPrim) {
        current = grp.addPrimitive(matIdx, `${baseName}_${prims.length}`);
        prims.push(current);
      }
      return current;
    },
    get current() {
      return current;
    },
    count: () => prims.length,
  };
}

function addFramedWindowZ(poolGlass, poolTrim, poolMetal, cx, yBot, zWall, w, h, trimColor, glassColor, metalColor, signZ, withSill = true, withLouver = false) {
  const frameT = 0.085;
  const frameD = 0.14;
  const sillD = 0.22;
  const recessZ = zWall - signZ * 0.05;
  const outZ = zWall + signZ * 0.03;

  // Recessed glass pane
  poolGlass.get(24).addBox(cx, yBot + h * 0.5, recessZ, w - frameT * 1.4, h - frameT * 1.4, 0.04, glassColor, { aoStrength: 0.2 });

  // Outer frame jambs + head + bottom
  poolTrim.get(120).addBox(cx - w * 0.5 + frameT * 0.5, yBot + h * 0.5, outZ, frameT, h, frameD, trimColor);
  poolTrim.get(120).addBox(cx + w * 0.5 - frameT * 0.5, yBot + h * 0.5, outZ, frameT, h, frameD, trimColor);
  poolTrim.get(120).addBox(cx, yBot + h - frameT * 0.5, outZ, w + 0.06, frameT * 1.25, frameD + 0.04, shadeColor(trimColor, 1.04));
  poolTrim.get(120).addBox(cx, yBot + frameT * 0.5, outZ, w, frameT, frameD, trimColor);

  // Header brow molding
  poolTrim.get(30).addBox(cx, yBot + h + 0.08, zWall + signZ * 0.09, w + 0.22, 0.09, 0.18, shadeColor(trimColor, 0.96));

  // Projecting sill
  if (withSill) {
    poolTrim.get(48).addBox(cx, yBot - 0.045, zWall + signZ * 0.08, w + 0.24, 0.09, sillD, shadeColor(trimColor, 0.92));
    poolTrim.get(48).addBox(cx - w * 0.36, yBot - 0.11, zWall + signZ * 0.07, 0.12, 0.09, 0.14, shadeColor(trimColor, 0.85));
    poolTrim.get(48).addBox(cx + w * 0.36, yBot - 0.11, zWall + signZ * 0.07, 0.12, 0.09, 0.14, shadeColor(trimColor, 0.85));
  }

  // Mullions (herreria crossbars)
  const mullZ = recessZ + signZ * 0.035;
  poolMetal.get(96).addBox(cx, yBot + h * 0.5, mullZ, 0.04, h - frameT * 1.5, 0.04, metalColor);
  poolMetal.get(96).addBox(cx, yBot + h * 0.52, mullZ, w - frameT * 1.5, 0.04, 0.04, metalColor);
  if (h > 1.35) {
    poolMetal.get(48).addBox(cx, yBot + h * 0.28, mullZ, w - frameT * 1.5, 0.03, 0.03, metalColor);
    poolMetal.get(48).addBox(cx, yBot + h * 0.76, mullZ, w - frameT * 1.5, 0.03, 0.03, metalColor);
  }

  // Subtle decorative louvers on modernist windows
  if (withLouver) {
    const slats = 5;
    for (let s = 0; s < slats; s++) {
      const sy = yBot + 0.16 + ((h - 0.32) * s) / Math.max(1, slats - 1);
      poolMetal.get(24).addBox(cx + w * 0.28, sy, zWall + signZ * 0.055, w * 0.32, 0.028, 0.055, shadeColor(metalColor, 1.08));
    }
  }
}

function addFramedWindowX(poolGlass, poolTrim, poolMetal, xWall, yBot, cz, w, h, trimColor, glassColor, metalColor, signX) {
  const frameT = 0.08;
  const frameD = 0.13;
  const recessX = xWall - signX * 0.04;
  const outX = xWall + signX * 0.03;

  poolGlass.get(24).addBox(recessX, yBot + h * 0.5, cz, 0.04, h - frameT * 1.4, w - frameT * 1.4, glassColor, { aoStrength: 0.2 });
  poolTrim.get(120).addBox(outX, yBot + h * 0.5, cz - w * 0.5 + frameT * 0.5, frameD, h, frameT, trimColor);
  poolTrim.get(120).addBox(outX, yBot + h * 0.5, cz + w * 0.5 - frameT * 0.5, frameD, h, frameT, trimColor);
  poolTrim.get(120).addBox(outX, yBot + h - frameT * 0.5, cz, frameD + 0.03, frameT * 1.2, w + 0.06, shadeColor(trimColor, 1.04));
  poolTrim.get(120).addBox(outX, yBot - 0.04, cz, 0.20, 0.09, w + 0.20, shadeColor(trimColor, 0.92));

  const mullX = recessX + signX * 0.03;
  poolMetal.get(48).addBox(mullX, yBot + h * 0.5, cz, 0.035, h - frameT * 1.5, 0.035, metalColor);
  poolMetal.get(48).addBox(mullX, yBot + h * 0.5, cz, 0.035, 0.035, w - frameT * 1.5, metalColor);
}

function addBalcony(poolStone, poolMetal, cx, ySlab, zWall, bw, bd, stoneColor, metalColor) {
  const slabH = 0.14;
  const railH = 0.98;
  const cz = zWall + bd * 0.5;

  // Cantilevered balcony slab + underside drip lip
  poolStone.get(48).addBox(cx, ySlab + slabH * 0.5, cz, bw, slabH, bd, stoneColor);
  poolStone.get(48).addBox(cx, ySlab - 0.04, zWall + bd * 0.42, bw - 0.16, 0.08, bd * 0.84, shadeColor(stoneColor, 0.88));

  // Corbel brackets underneath
  const brackets = bw > 2.4 ? 3 : 2;
  for (let i = 0; i < brackets; i++) {
    const bx = brackets === 1 ? cx : cx - bw * 0.36 + (bw * 0.72 * i) / (brackets - 1);
    poolStone.get(24).addBox(bx, ySlab - 0.14, zWall + bd * 0.32, 0.14, 0.24, bd * 0.56, shadeColor(stoneColor, 0.82));
  }

  // Wrought-iron top/bottom rails
  const yRailBot = ySlab + slabH + 0.08;
  const yRailTop = ySlab + slabH + railH;
  const zFront = zWall + bd - 0.04;
  poolMetal.get(96).addBox(cx, yRailTop, zFront, bw - 0.04, 0.055, 0.055, metalColor);
  poolMetal.get(96).addBox(cx, yRailBot, zFront, bw - 0.04, 0.04, 0.04, metalColor);
  poolMetal.get(96).addBox(cx - bw * 0.5 + 0.03, yRailTop, cz, 0.05, 0.05, bd, metalColor);
  poolMetal.get(96).addBox(cx + bw * 0.5 - 0.03, yRailTop, cz, 0.05, 0.05, bd, metalColor);
  poolMetal.get(96).addBox(cx - bw * 0.5 + 0.03, yRailBot, cz, 0.04, 0.04, bd, metalColor);
  poolMetal.get(96).addBox(cx + bw * 0.5 - 0.03, yRailBot, cz, 0.04, 0.04, bd, metalColor);

  // Corner newel posts
  for (const sx of [-1, 1]) {
    poolMetal.get(24).addBox(cx + sx * (bw * 0.5 - 0.03), ySlab + slabH + railH * 0.5, zFront, 0.065, railH, 0.065, shadeColor(metalColor, 0.92));
  }

  // Vertical balusters
  const count = Math.max(7, Math.floor((bw - 0.16) / 0.15));
  for (let i = 0; i <= count; i++) {
    const bx = cx - bw * 0.5 + 0.08 + ((bw - 0.16) * i) / count;
    poolMetal.get(24).addBox(bx, ySlab + slabH + railH * 0.5, zFront, 0.028, railH - 0.06, 0.028, metalColor);
  }
  const sideCount = Math.max(3, Math.floor(bd / 0.18));
  for (const sx of [-1, 1]) {
    for (let i = 1; i < sideCount; i++) {
      const bz = zWall + (bd * i) / sideCount;
      poolMetal.get(24).addBox(cx + sx * (bw * 0.5 - 0.03), ySlab + slabH + railH * 0.5, bz, 0.028, railH - 0.06, 0.028, metalColor);
    }
  }

  // Mid decorative horizontal ribbon
  poolMetal.get(24).addBox(cx, ySlab + slabH + railH * 0.68, zFront, bw - 0.08, 0.032, 0.032, shadeColor(metalColor, 1.15));
}

function main() {
  const entry = loadEntry();
  const rng = makeRng(hashSeed(entry.id + ":" + (entry.osmId || "")));

  const W = Number(entry.dimensionsM?.widthX || 12.0);
  const H = Number(entry.dimensionsM?.heightY || 7.6);
  const D = Number(entry.dimensionsM?.depthZ || 12.0);
  const floors = Math.max(2, Number(entry.floors || 2));

  const banquetaH = 0.16;
  const parapetH = 0.92 + rng() * 0.18;
  const bodyH = Math.max(4.6, H - banquetaH - parapetH);
  const floorH = bodyH / floors;

  const sidewalkD = clamp(D * 0.16, 1.25, 2.05);
  const sideApronW = 0.35;
  const halfW = W * 0.5;
  const halfD = D * 0.5;

  const bW = Math.max(4.6, W - sideApronW * 2);
  const bHalfW = bW * 0.5;
  const zBack = -halfD;
  const zCurb = halfD;
  const zFront = halfD - sidewalkD;
  const bD = zFront - zBack;
  const bCenterZ = (zBack + zFront) * 0.5;

  const pal = (entry.paletteHexes || []).map((h) => sanitizeWarmHex(h, "#D9C3A8"));
  const stuccoHex = pal[0] || "#C8B8A6";
  const creamHex = pal[1] || "#E8DDD0";
  const terracottaHex = pal[2] || "#C88A5A";
  const canteraHex = pal[3] || "#D9C3A8";
  const herreriaHex = pal[4] || "#5B4A3F";
  const accentHex = sanitizeWarmHex(entry.uiAccentHex || "#D8914E", "#D8914E");

  const cStucco = hexToLinear(stuccoHex);
  const cStuccoUpper = shadeColor(cStucco, 0.94 + rng() * 0.10);
  const cCream = hexToLinear(creamHex);
  const cTerracotta = hexToLinear(terracottaHex);
  const cCantera = hexToLinear(canteraHex);
  const cHerreria = hexToLinear(herreriaHex);
  const cConcrete = hexToLinear("#B9B0A4");
  const cCurb = hexToLinear("#A89E91");
  const cSoil = hexToLinear("#5A4232");
  const cGlass = hexToLinear("#3B322A");
  const cAmber = hexToLinear("#FFB74D");
  const cAccent = hexToLinear(accentHex);
  const cTrunk = hexToLinear("#5C3D28");
  const cFoliage = hexToLinear("#2D6A4F");
  const cRoofSlab = rng() > 0.45 ? shadeColor(cTerracotta, 0.85) : shadeColor(cCream, 0.92);
  const cTinaco = hexToLinear("#3D3530");
  const cSolar = hexToLinear("#2F2620");
  const cBronze = hexToLinear("#8B6947");
  const cWood = hexToLinear("#7A5234");
  const cInterior = shadeColor(cCream, 0.88);
  const cFloorTile = shadeColor(cCantera, 0.78);

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);

  const mConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mStucco = scene.addMaterial("Guadalajara_Stucco", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mHerreria = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mGlass = scene.addMaterial("Window_Glass_WarmDark", { roughnessFactor: 0.14, metallicFactor: 0.35 });
  const mTimber = scene.addMaterial("Parota_Timber", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const mFoliage = scene.addMaterial("Urban_Foliage", { roughnessFactor: 0.86, metallicFactor: 0.0, doubleSided: true });
  const mEmissive = scene.addMaterial("Warm_Amber_Sconce", {
    roughnessFactor: 0.35,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.62, 0.22],
  });
  const mRoof = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const mMetalUnit = scene.addMaterial("Bronze_Equipment", { roughnessFactor: 0.38, metallicFactor: 0.65 });

  // Portal geometry (open walkable entrance_main on +Z facade)
  const portalW = W < 6.0 ? Math.min(2.8, W * 0.5) : clamp(W * 0.22, 2.6, 3.6);
  const portalH = clamp(floorH * 0.88, 3.2, Math.min(3.55, floorH - 0.12));
  const vestD = Math.min(4.8, Math.max(D * 0.45, Math.min(2.8, bD - 0.6)));
  const clampedVestD = clamp(vestD, Math.min(2.2, bD - 0.5), Math.min(4.8, bD - 0.45));
  const wallT = 0.32;

  // =========================================================================
  // 1) banqueta_016m_curb
  // =========================================================================
  const gBanq = scene.createMeshGroup("banqueta_016m_curb");
  const pBanq = createPrimPool(gBanq, mConcrete, "banq_conc");
  const pBanqCantera = createPrimPool(gBanq, mCantera, "banq_cantera");
  const pBanqMetal = createPrimPool(gBanq, mHerreria, "banq_metal");
  const pBanqTree = createPrimPool(gBanq, mFoliage, "banq_tree");
  const pBanqGlow = createPrimPool(gBanq, mEmissive, "banq_glow");

  // Main 0.16m raised sidewalk apron along +Z front
  pBanq.get(48).addBox(0, banquetaH * 0.5, zFront + sidewalkD * 0.5, W, banquetaH, sidewalkD, cConcrete);

  // Subtle side aprons along -X and +X resting at Y = 0
  pBanq.get(48).addBox(-halfW + sideApronW * 0.5, banquetaH * 0.5, bCenterZ, sideApronW, banquetaH, bD, shadeColor(cConcrete, 0.96));
  pBanq.get(48).addBox(halfW - sideApronW * 0.5, banquetaH * 0.5, bCenterZ, sideApronW, banquetaH, bD, shadeColor(cConcrete, 0.96));

  // Beveled curb stones along +Z edge (split for entry ramp apron)
  const curbSegW = 0.95;
  const nCurbSegs = Math.max(4, Math.floor(W / curbSegW));
  const actualSegW = W / nCurbSegs;
  for (let i = 0; i < nCurbSegs; i++) {
    const sx = -halfW + actualSegW * (i + 0.5);
    const inRamp = Math.abs(sx) < portalW * 0.62;
    const ch = inRamp ? banquetaH * 0.52 : banquetaH + 0.02;
    pBanqCantera.get(24).addBox(sx, ch * 0.5, zCurb - 0.11, actualSegW - 0.03, ch, 0.22, inRamp ? shadeColor(cCurb, 0.92) : cCurb);
  }

  // Sidewalk paver expansion grid tiles
  const paverCols = Math.max(6, Math.floor(W / 1.15));
  const paverRows = 2;
  const pTileW = (W - 0.24) / paverCols;
  const pTileD = (sidewalkD - 0.34) / paverRows;
  for (let r = 0; r < paverRows; r++) {
    for (let c = 0; c < paverCols; c++) {
      const tx = -halfW + 0.12 + pTileW * (c + 0.5);
      const tz = zFront + 0.10 + pTileD * (r + 0.5);
      const shade = ((r + c) % 2 === 0 ? 1.01 : 0.95);
      pBanq.get(24).addBox(tx, banquetaH + 0.008, tz, pTileW - 0.035, 0.016, pTileD - 0.035, shadeColor(cConcrete, shade));
    }
  }

  // Recessed entry apron mat directly in front of entrance_main
  pBanqCantera.get(24).addBox(0, banquetaH + 0.014, zFront + Math.min(sidewalkD * 0.42, 0.85), portalW + 0.4, 0.028, Math.min(sidewalkD * 0.72, 1.3), shadeColor(cCantera, 0.88));

  // Off-asphalt planter pit(s) + sculpted tree/shrub (never blocking entrance_main)
  const sideSpace = halfW - portalW * 0.5 - 0.85;
  const planterSides = sideSpace > 1.8 ? [-1, 1] : [rng() > 0.5 ? 1 : -1];
  for (let pi = 0; pi < planterSides.length; pi++) {
    const s = planterSides[pi];
    const pitW = clamp(sideSpace * 0.46, 0.95, 1.65);
    const pitD = clamp(sidewalkD * 0.54, 0.75, 1.10);
    const px = s * clamp(portalW * 0.5 + 1.15 + pitW * 0.45, portalW * 0.5 + 1.0, halfW - pitW * 0.65);
    const pz = zCurb - pitD * 0.5 - 0.28;

    // Raised stone planter rim (4 walls)
    const rimH = 0.24;
    const rimT = 0.10;
    pBanqCantera.get(96).addBox(px, banquetaH + rimH * 0.5, pz + pitD * 0.5 - rimT * 0.5, pitW, rimH, rimT, cCantera);
    pBanqCantera.get(96).addBox(px, banquetaH + rimH * 0.5, pz - pitD * 0.5 + rimT * 0.5, pitW, rimH, rimT, cCantera);
    pBanqCantera.get(96).addBox(px - pitW * 0.5 + rimT * 0.5, banquetaH + rimH * 0.5, pz, rimT, rimH, pitD - rimT * 2, cCantera);
    pBanqCantera.get(96).addBox(px + pitW * 0.5 - rimT * 0.5, banquetaH + rimH * 0.5, pz, rimT, rimH, pitD - rimT * 2, cCantera);

    // Soil bed
    pBanq.get(24).addBox(px, banquetaH + 0.08, pz, pitW - rimT * 2, 0.14, pitD - rimT * 2, cSoil);

    // Tree or lush shrub cluster seated on planter soil
    const treeH = clamp(2.8 + rng() * 1.4, 2.6, 4.4);
    pBanqTree.get(900).addTreeCluster(
      px,
      banquetaH + 0.12,
      pz,
      1,
      0.0,
      treeH,
      cTrunk,
      shadeColor(cFoliage, 0.92 + rng() * 0.18),
      { seed: hashSeed(entry.id) + pi * 97, trunkSegs: 6, canopyLatSegs: 5, canopyLonSegs: 7 }
    );
  }

  // Pedestrian bollards flanking the entry apron
  for (const s of [-1, 1]) {
    const bx = s * (portalW * 0.5 + 0.42);
    const bz = zCurb - 0.34;
    pBanqMetal.get(160).addCylinder(bx, banquetaH, bz, 0.085, 0.072, 0.14, 16, shadeColor(cHerreria, 0.90));
    pBanqMetal.get(160).addCylinder(bx, banquetaH + 0.14, bz, 0.072, 0.065, 0.64, 16, cHerreria);
    pBanqMetal.get(96).addCylinder(bx, banquetaH + 0.78, bz, 0.082, 0.055, 0.09, 16, shadeColor(cBronze, 1.05));
    pBanqGlow.get(96).addCylinder(bx, banquetaH + 0.68, bz, 0.068, 0.068, 0.07, 16, cAmber);
  }

  // Sculpted street lamp post on +Z sidewalk corner
  const lampSide = -planterSides[0];
  const lx = lampSide * Math.max(portalW * 0.5 + 0.95, halfW - 0.55);
  const lz = zCurb - 0.38;
  pBanqMetal.get(256).addCylinder(lx, banquetaH, lz, 0.13, 0.085, 0.48, 16, cHerreria, { flutes: 8 });
  pBanqMetal.get(160).addCylinder(lx, banquetaH + 0.48, lz, 0.068, 0.044, 3.02, 16, cHerreria);
  pBanqMetal.get(96).addRing(lx, banquetaH + 1.55, lz, 0.055, 0.085, 0.06, 16, cBronze);
  pBanqMetal.get(64).addBox(lx, banquetaH + 3.50, lz + 0.18, 0.08, 0.07, 0.42, cHerreria);
  pBanqGlow.get(256).addSphere(lx, banquetaH + 3.40, lz + 0.35, 0.15, 0.17, 0.15, 10, 14, cAmber);
  pBanqMetal.get(96).addCylinder(lx, banquetaH + 3.54, lz + 0.35, 0.19, 0.04, 0.12, 16, cHerreria);

  // =========================================================================
  // 2) primary_building_mass (ground wall split around hollow entrance_main!)
  // =========================================================================
  const gMass = scene.createMeshGroup("primary_building_mass");
  const pMass = createPrimPool(gMass, mStucco, "mass_stucco");
  const pMassCantera = createPrimPool(gMass, mCantera, "mass_cantera");
  const pMassRoof = createPrimPool(gMass, mRoof, "mass_floor");

  const yBase = banquetaH;
  const yFloor1Top = yBase + floorH;
  const yRoof = yBase + bodyH;
  const plinthH = 0.62;

  // Ground-floor interior base slab
  pMassRoof.get(24).addBox(0, yBase + 0.02, bCenterZ, bW - 0.04, 0.04, bD - 0.04, cFloorTile);

  // Split +Z ground-floor front wall into left bay, right bay, and upper lintel/spandrel
  const leftBayW = bHalfW - portalW * 0.5;
  const rightBayW = bHalfW - portalW * 0.5;
  if (leftBayW > 0.08) {
    pMass.get(24).addBox(-bHalfW + leftBayW * 0.5, yBase + floorH * 0.5, zFront - wallT * 0.5, leftBayW, floorH, wallT, cStucco);
    pMassCantera.get(24).addBox(-bHalfW + leftBayW * 0.5, yBase + plinthH * 0.5, zFront + 0.02, leftBayW + 0.02, plinthH, 0.08, cCantera);
  }
  if (rightBayW > 0.08) {
    pMass.get(24).addBox(bHalfW - rightBayW * 0.5, yBase + floorH * 0.5, zFront - wallT * 0.5, rightBayW, floorH, wallT, cStucco);
    pMassCantera.get(24).addBox(bHalfW - rightBayW * 0.5, yBase + plinthH * 0.5, zFront + 0.02, rightBayW + 0.02, plinthH, 0.08, cCantera);
  }
  const spandrelH = floorH - portalH;
  if (spandrelH > 0.05) {
    pMass.get(24).addBox(0, yBase + portalH + spandrelH * 0.5, zFront - wallT * 0.5, portalW + 0.04, spandrelH, wallT, cStucco);
  }

  // Remaining ground-floor solid shell behind front wall (leaving vestibule cavity completely clear!)
  const behindVestZ0 = zFront - clampedVestD;
  const behindVestD = behindVestZ0 - zBack;
  if (behindVestD > 0.3) {
    pMass.get(24).addBox(0, yBase + floorH * 0.5, zBack + behindVestD * 0.5, bW, floorH, behindVestD, cStucco);
  }
  // Left & right ground-floor wings alongside the hollow vestibule
  if (leftBayW > 0.08) {
    pMass.get(24).addBox(-bHalfW + leftBayW * 0.5, yBase + floorH * 0.5, zFront - wallT - (clampedVestD - wallT) * 0.5, leftBayW, floorH, clampedVestD - wallT, cStucco);
  }
  if (rightBayW > 0.08) {
    pMass.get(24).addBox(bHalfW - rightBayW * 0.5, yBase + floorH * 0.5, zFront - wallT - (clampedVestD - wallT) * 0.5, rightBayW, floorH, clampedVestD - wallT, cStucco);
  }

  // Side plinth bands along -X and +X
  pMassCantera.get(48).addBox(-bHalfW - 0.015, yBase + plinthH * 0.5, bCenterZ, 0.05, plinthH, bD, cCantera);
  pMassCantera.get(48).addBox(bHalfW + 0.015, yBase + plinthH * 0.5, bCenterZ, 0.05, plinthH, bD, cCantera);
  pMassCantera.get(24).addBox(0, yBase + plinthH * 0.5, zBack - 0.015, bW, plinthH, 0.05, cCantera);

  // Upper floor(s) massing with slight modernist cantilever/projection variation
  const cantilever = rng() > 0.4 ? 0.18 : 0.06;
  for (let f = 1; f < floors; f++) {
    const yf0 = yBase + f * floorH;
    const isTop = f === floors - 1;
    const proj = isTop ? cantilever : 0.0;
    const fD = bD + proj;
    const fCenterZ = bCenterZ + proj * 0.5;
    pMass.get(24).addBox(0, yf0 + floorH * 0.5, fCenterZ, bW, floorH, fD, f % 2 === 1 ? cStuccoUpper : cStucco);
  }

  // Modernist stepped accent pier / vertical volume relief
  const accentW = clamp(bW * 0.14, 0.75, 1.85);
  const accentSide = rng() > 0.5 ? 1 : -1;
  const accentX = accentSide * (bHalfW - accentW * 0.5 - 0.12);
  pMassCantera.get(24).addBox(accentX, yBase + bodyH * 0.5, zFront + cantilever * 0.5 + 0.06, accentW, bodyH, 0.14, shadeColor(cAccent, 0.85));

  // Corner quoins / vertical pilasters
  for (const sx of [-1, 1]) {
    const px = sx * (bHalfW - 0.14);
    pMassCantera.get(24).addBox(px, yBase + bodyH * 0.5, zFront + 0.05, 0.34, bodyH, 0.14, cCantera);
    pMassCantera.get(24).addBox(px, yBase + bodyH * 0.5, zBack - 0.05, 0.34, bodyH, 0.14, cCantera);
  }

  // Horizontal stringcourse belt separating ground and upper floors
  pMassCantera.get(48).addBox(0, yFloor1Top, zFront + 0.10, bW + 0.24, 0.18, 0.28, cCantera);
  pMassCantera.get(48).addBox(-bHalfW - 0.05, yFloor1Top, bCenterZ, 0.14, 0.16, bD + 0.12, cCantera);
  pMassCantera.get(48).addBox(bHalfW + 0.05, yFloor1Top, bCenterZ, 0.14, 0.16, bD + 0.12, cCantera);
  pMassCantera.get(48).addBox(0, yFloor1Top, zBack - 0.05, bW + 0.18, 0.16, 0.14, cCantera);

  // Upper cornice / roof fascia band
  pMassCantera.get(48).addBox(0, yRoof - 0.10, zFront + cantilever + 0.14, bW + 0.34, 0.24, 0.36, shadeColor(cCantera, 1.04));

  // =========================================================================
  // 3) street_facade_windows (recessed windows, herreria balconies, side/rear)
  // =========================================================================
  const gWin = scene.createMeshGroup("street_facade_windows");
  const pWinGlass = createPrimPool(gWin, mGlass, "win_glass");
  const pWinTrim = createPrimPool(gWin, mCantera, "win_trim");
  const pWinMetal = createPrimPool(gWin, mHerreria, "win_metal");

  // Ground-floor +Z windows left and right of entrance_main
  const winW = 1.32;
  const winH = 1.72;
  const yGroundWin = yBase + 1.05;
  for (const sx of [-1, 1]) {
    const bayMin = portalW * 0.5 + 0.45;
    const bayMax = bHalfW - 0.48;
    const baySpan = bayMax - bayMin;
    if (baySpan >= 1.15) {
      const nBay = Math.max(1, Math.floor(baySpan / 2.65));
      for (let i = 0; i < nBay; i++) {
        const cx = sx * (bayMin + baySpan * ((i + 0.5) / nBay));
        const ww = Math.min(winW, baySpan / nBay - 0.35);
        addFramedWindowZ(pWinGlass, pWinTrim, pWinMetal, cx, yGroundWin, zFront, ww, winH, cCantera, cGlass, cHerreria, 1, true, rng() > 0.45);
      }
    }
  }

  // Upper-floor +Z windows & balconies across full facade
  const upperFrontZ = zFront + cantilever;
  const upperBays = clamp(Math.floor(bW / 2.85), 2, 10);
  const uBaySpan = (bW - 1.1) / upperBays;
  for (let f = 1; f < floors; f++) {
    const yf = yBase + f * floorH;
    const yWinBot = yf + 0.92;
    const uWinH = Math.min(1.88, floorH - 1.35);
    for (let i = 0; i < upperBays; i++) {
      const cx = -bHalfW + 0.55 + uBaySpan * (i + 0.5);
      const ww = clamp(uBaySpan * 0.56, 1.05, 1.85);
      const isCenterOrAlt = (i === Math.floor(upperBays / 2)) || (upperBays >= 4 && i % 2 === 0);
      addFramedWindowZ(pWinGlass, pWinTrim, pWinMetal, cx, yWinBot, upperFrontZ, ww, uWinH, cCantera, cGlass, cHerreria, 1, !isCenterOrAlt, i % 2 === 1);
      if (isCenterOrAlt) {
        addBalcony(pWinTrim, pWinMetal, cx, yf + 0.04, upperFrontZ, ww + 0.55, 0.72, cCantera, cHerreria);
      }
    }
  }

  // Side facade (-X and +X) fenestration
  const sideBays = clamp(Math.floor(bD / 3.4), 1, 8);
  const sSpan = (bD - 1.4) / sideBays;
  for (const sx of [-1, 1]) {
    const xW = sx * bHalfW;
    for (let f = 0; f < floors; f++) {
      const yf = yBase + f * floorH;
      for (let i = 0; i < sideBays; i++) {
        const cz = zBack + 0.7 + sSpan * (i + 0.5);
        addFramedWindowX(pWinGlass, pWinTrim, pWinMetal, xW, yf + 1.18, cz, 1.15, 1.38, cCantera, cGlass, cHerreria, sx);
      }
    }
  }

  // Rear facade (-Z) fenestration
  const rearBays = clamp(Math.floor(bW / 3.6), 1, 8);
  const rSpan = (bW - 1.2) / rearBays;
  for (let f = 0; f < floors; f++) {
    const yf = yBase + f * floorH;
    for (let i = 0; i < rearBays; i++) {
      const cx = -bHalfW + 0.6 + rSpan * (i + 0.5);
      addFramedWindowZ(pWinGlass, pWinTrim, pWinMetal, cx, yf + 1.2, zBack, 1.1, 1.3, cCantera, cGlass, cHerreria, -1, true, false);
    }
  }

  // =========================================================================
  // 4) entrance_main (open walkable hollow vestibule aligned to +Z)
  // =========================================================================
  const gEnt = scene.createMeshGroup("entrance_main");
  const pEntCantera = createPrimPool(gEnt, mCantera, "ent_cantera");
  const pEntTimber = createPrimPool(gEnt, mTimber, "ent_timber");
  const pEntMetal = createPrimPool(gEnt, mHerreria, "ent_metal");
  const pEntGlow = createPrimPool(gEnt, mEmissive, "ent_glow");
  const pEntInterior = createPrimPool(gEnt, mStucco, "ent_interior");
  const pEntFloor = createPrimPool(gEnt, mRoof, "ent_floor");

  const jambW = 0.24;
  const jambD = 0.36;
  const zVestBack = zFront - clampedVestD;

  // Sculpted outer jamb piers + fluted pilasters flanking portalW opening without blocking it!
  for (const sx of [-1, 1]) {
    const jx = sx * (portalW * 0.5 + jambW * 0.5);
    pEntCantera.get(48).addBox(jx, yBase + portalH * 0.5, zFront + 0.06, jambW, portalH, jambD, cCantera);
    pEntCantera.get(24).addBox(jx, yBase + 0.28, zFront + 0.09, jambW + 0.08, 0.56, jambD + 0.08, shadeColor(cCantera, 0.88));
    pEntCantera.get(24).addBox(jx, yBase + portalH - 0.14, zFront + 0.09, jambW + 0.10, 0.24, jambD + 0.08, shadeColor(cCantera, 1.05));
    // Fluted accent column seated on jamb plinth
    pEntCantera.get(320).addCylinder(jx + sx * 0.10, yBase + 0.56, zFront + 0.22, 0.095, 0.082, portalH - 0.80, 12, shadeColor(cCantera, 1.03), { flutes: 10, rings: 3 });
  }

  // Upper architrave lintel + projecting modernist canopy/marquee
  const canopyD = clamp(sidewalkD * 0.58, 0.78, 1.28);
  const canopyW = portalW + 1.15;
  pEntCantera.get(48).addBox(0, yBase + portalH + 0.14, zFront + 0.08, portalW + jambW * 2 + 0.22, 0.28, 0.42, cCantera);
  pEntTimber.get(48).addBox(0, yBase + portalH + 0.10, zFront + canopyD * 0.5, canopyW, 0.16, canopyD, cWood);
  pEntMetal.get(48).addBox(0, yBase + portalH + 0.18, zFront + canopyD * 0.5, canopyW + 0.08, 0.06, canopyD + 0.08, cHerreria);

  // Subtle underside soffit ribs & warm-amber downlights
  for (let r = -1; r <= 1; r++) {
    const rx = r * (portalW * 0.34);
    pEntTimber.get(24).addBox(rx, yBase + portalH + 0.01, zFront + canopyD * 0.48, 0.07, 0.04, canopyD - 0.12, shadeColor(cWood, 0.85));
    pEntGlow.get(96).addCylinder(rx, yBase + portalH - 0.005, zFront + canopyD * 0.55, 0.08, 0.08, 0.03, 18, cAmber);
  }

  // Hollow walkable vestibule: floor, left wall, right wall, ceiling, back wall with sculpted double-door
  pEntFloor.get(24).addBox(0, yBase + 0.025, zFront - clampedVestD * 0.5, portalW + 0.04, 0.05, clampedVestD, cFloorTile);
  pEntInterior.get(24).addBox(-portalW * 0.5 - 0.06, yBase + portalH * 0.5, zFront - clampedVestD * 0.5, 0.12, portalH, clampedVestD, cInterior);
  pEntInterior.get(24).addBox(portalW * 0.5 + 0.06, yBase + portalH * 0.5, zFront - clampedVestD * 0.5, 0.12, portalH, clampedVestD, cInterior);
  pEntInterior.get(24).addBox(0, yBase + portalH + 0.06, zFront - clampedVestD * 0.5, portalW + 0.24, 0.12, clampedVestD, shadeColor(cCream, 0.95));
  pEntInterior.get(24).addBox(0, yBase + portalH * 0.5, zVestBack - 0.06, portalW + 0.24, portalH, 0.12, shadeColor(cInterior, 0.92));

  // Interior double wooden doors + bronze handles on back wall of vestibule
  const doorW = Math.min(portalW * 0.72, 1.95);
  const doorH = Math.min(portalH * 0.78, 2.38);
  pEntTimber.get(48).addBox(0, yBase + doorH * 0.5, zVestBack + 0.04, doorW, doorH, 0.08, cWood);
  pEntMetal.get(24).addBox(0, yBase + doorH * 0.5, zVestBack + 0.09, 0.04, doorH, 0.03, cHerreria);
  for (const sx of [-1, 1]) {
    pEntMetal.get(48).addCylinder(sx * 0.12, yBase + 0.98, zVestBack + 0.12, 0.025, 0.025, 0.28, 6, cBronze);
    pEntTimber.get(24).addBox(sx * (doorW * 0.26), yBase + doorH * 0.34, zVestBack + 0.09, doorW * 0.36, doorH * 0.42, 0.03, shadeColor(cWood, 0.84));
    pEntTimber.get(24).addBox(sx * (doorW * 0.26), yBase + doorH * 0.76, zVestBack + 0.09, doorW * 0.36, doorH * 0.28, 0.03, shadeColor(cWood, 0.88));
  }

  // Warm-amber exterior entry sconces on left & right jambs
  for (const sx of [-1, 1]) {
    const sxPos = sx * (portalW * 0.5 + jambW * 0.5);
    const syPos = yBase + 2.05;
    pEntMetal.get(48).addBox(sxPos, syPos, zFront + 0.28, 0.14, 0.34, 0.14, cHerreria);
    pEntGlow.get(48).addBox(sxPos, syPos, zFront + 0.30, 0.09, 0.22, 0.12, cAmber);
  }

  // =========================================================================
  // 5) azotea_roof_parapet (slab, stepped parapet, stair bulkhead, tinaco, solar, HVAC)
  // =========================================================================
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const pRoofSlab = createPrimPool(gRoof, mRoof, "roof_slab");
  const pRoofParapet = createPrimPool(gRoof, mCantera, "roof_parapet");
  const pRoofStucco = createPrimPool(gRoof, mStucco, "roof_stucco");
  const pRoofMetal = createPrimPool(gRoof, mMetalUnit, "roof_metal");
  const pRoofTimber = createPrimPool(gRoof, mTimber, "roof_timber");

  const rD = bD + cantilever;
  const rCenterZ = bCenterZ + cantilever * 0.5;
  const pThick = 0.26;

  // Waterproof rooftop slab
  pRoofSlab.get(24).addBox(0, yRoof + 0.06, rCenterZ, bW, 0.12, rD, cRoofSlab);

  // Perimeter parapet walls + beveled coping caps
  pRoofStucco.get(24).addBox(0, yRoof + 0.12 + parapetH * 0.5, zFront + cantilever - pThick * 0.5, bW, parapetH, pThick, cStucco);
  pRoofStucco.get(24).addBox(0, yRoof + 0.12 + parapetH * 0.5, zBack + pThick * 0.5, bW, parapetH, pThick, cStucco);
  pRoofStucco.get(24).addBox(-bHalfW + pThick * 0.5, yRoof + 0.12 + parapetH * 0.5, rCenterZ, pThick, parapetH, rD - pThick * 2, cStucco);
  pRoofStucco.get(24).addBox(bHalfW - pThick * 0.5, yRoof + 0.12 + parapetH * 0.5, rCenterZ, pThick, parapetH, rD - pThick * 2, cStucco);

  const yCoping = yRoof + 0.12 + parapetH + 0.05;
  pRoofParapet.get(24).addBox(0, yCoping, zFront + cantilever - pThick * 0.5, bW + 0.14, 0.10, pThick + 0.12, cCantera);
  pRoofParapet.get(24).addBox(0, yCoping, zBack + pThick * 0.5, bW + 0.14, 0.10, pThick + 0.12, cCantera);
  pRoofParapet.get(24).addBox(-bHalfW + pThick * 0.5, yCoping, rCenterZ, pThick + 0.12, 0.10, rD - pThick * 2, cCantera);
  pRoofParapet.get(24).addBox(bHalfW - pThick * 0.5, yCoping, rCenterZ, pThick + 0.12, 0.10, rD - pThick * 2, cCantera);

  // Rooftop stair bulkhead (cubo de escalera) toward rear corner
  const bhW = clamp(bW * 0.28, 2.0, 3.6);
  const bhD = clamp(rD * 0.26, 2.0, 3.4);
  const bhH = 1.95;
  const bhX = -bHalfW + bhW * 0.5 + 0.85;
  const bhZ = zBack + bhD * 0.5 + 0.85;
  pRoofStucco.get(24).addBox(bhX, yRoof + 0.12 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cStucco, 0.96));
  pRoofParapet.get(24).addBox(bhX, yRoof + 0.12 + bhH + 0.06, bhZ, bhW + 0.24, 0.12, bhD + 0.24, cCantera);
  pRoofTimber.get(24).addBox(bhX + bhW * 0.5 + 0.03, yRoof + 0.12 + 0.92, bhZ, 0.06, 1.65, 0.88, cWood);

  // Lathed tinaco water tank on elevated stand
  const tinX = clamp(bHalfW - 1.35, bhX + bhW * 0.5 + 1.1, bHalfW - 0.95);
  const tinZ = zBack + 1.35;
  const standH = 0.85;
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.42, 0.42]) {
      pRoofMetal.get(24).addBox(tinX + sx, yRoof + 0.12 + standH * 0.5, tinZ + sz, 0.06, standH, 0.06, cHerreria);
    }
  }
  pRoofMetal.get(24).addBox(tinX, yRoof + 0.12 + standH, tinZ, 0.96, 0.06, 0.96, cHerreria);
  const tinProfile = [
    [0.01, 0.0],
    [0.54, 0.0],
    [0.58, 0.18],
    [0.56, 0.45],
    [0.59, 0.72],
    [0.56, 0.98],
    [0.44, 1.24],
    [0.24, 1.36],
    [0.24, 1.48],
    [0.01, 1.48],
  ];
  pRoofMetal.get(640).addLathe(tinX, yRoof + 0.12 + standH + 0.03, tinZ, tinProfile, 24, cTinaco);
  // Rooftop plumbing vent pipe beside tinaco
  pRoofMetal.get(96).addCylinder(tinX - 0.72, yRoof + 0.12, tinZ + 0.35, 0.06, 0.06, 1.05, 12, cHerreria);
  pRoofMetal.get(96).addCylinder(tinX - 0.72, yRoof + 1.15, tinZ + 0.35, 0.11, 0.03, 0.14, 12, cBronze);

  // Solar water heater panels (warm-bronze/obsidian frame, zero cool-blue!)
  const solX = clamp(0.25, -bHalfW + 1.6, bHalfW - 1.8);
  const solZ = rCenterZ - 0.35;
  const solCount = bW > 12 ? 3 : 2;
  for (let i = 0; i < solCount; i++) {
    const px = solX + (i - (solCount - 1) * 0.5) * 1.15;
    pRoofMetal.get(24).addBox(px, yRoof + 0.46, solZ, 0.92, 0.08, 1.45, cBronze);
    pRoofMetal.get(24).addBox(px, yRoof + 0.51, solZ, 0.80, 0.04, 1.30, cSolar);
    pRoofMetal.get(48).addBox(px - 0.36, yRoof + 0.28, solZ - 0.45, 0.05, 0.32, 0.05, cHerreria);
    pRoofMetal.get(48).addBox(px + 0.36, yRoof + 0.28, solZ - 0.45, 0.05, 0.32, 0.05, cHerreria);
    // Warm-bronze collector tubes
    for (let t = -2; t <= 2; t++) {
      pRoofMetal.get(64).addCylinder(px + t * 0.14, yRoof + 0.52, solZ - 0.58, 0.025, 0.025, 0.04, 10, cBronze);
    }
  }

  // Screened HVAC condenser unit with fan shroud
  const hvacX = clamp(bHalfW - 1.35, -bHalfW + 1.4, bHalfW - 1.0);
  const hvacZ = zFront - 1.65;
  pRoofMetal.get(24).addBox(hvacX, yRoof + 0.48, hvacZ, 1.05, 0.72, 0.85, shadeColor(cConcrete, 0.86));
  pRoofMetal.get(160).addRing(hvacX, yRoof + 0.84, hvacZ, 0.24, 0.34, 0.06, 20, cHerreria);
  pRoofMetal.get(96).addCylinder(hvacX, yRoof + 0.83, hvacZ, 0.10, 0.10, 0.07, 16, cBronze);
  // Louver screen slats around HVAC
  for (let s = 0; s < 4; s++) {
    pRoofTimber.get(24).addBox(hvacX, yRoof + 0.28 + s * 0.17, hvacZ + 0.52, 1.28, 0.05, 0.04, cWood);
  }

  // Lightweight timber pergola trellis on +Z front terrace zone
  if (bW >= 7.5 && rD >= 5.5) {
    const pergW = clamp(bW * 0.42, 2.8, 5.2);
    const pergD = clamp(rD * 0.24, 1.8, 2.8);
    const pergX = clamp(-bHalfW + pergW * 0.5 + 1.1, -bHalfW + 1.0, bHalfW - pergW * 0.5 - 1.0);
    const pergZ = zFront + cantilever - pergD * 0.5 - 0.85;
    const pergH = 1.65;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pRoofTimber.get(24).addBox(pergX + sx * (pergW * 0.46), yRoof + 0.12 + pergH * 0.5, pergZ + sz * (pergD * 0.44), 0.10, pergH, 0.10, cWood);
      }
    }
    const slats = clamp(Math.floor(pergW / 0.42), 5, 12);
    for (let i = 0; i < slats; i++) {
      const rx = pergX - pergW * 0.46 + (pergW * 0.92 * i) / Math.max(1, slats - 1);
      pRoofTimber.get(24).addBox(rx, yRoof + 0.12 + pergH + 0.05, pergZ, 0.06, 0.10, pergD, shadeColor(cWood, 1.08));
    }
  }

  // Assemble hierarchical glTF nodes under <ID>_Root
  const childNodes = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: gBanq.index }),
    scene.addNode({ name: "primary_building_mass", mesh: gMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: gWin.index }),
    scene.addNode({ name: "entrance_main", mesh: gEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index }),
  ];

  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: childNodes,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
  });

  const outGlb = path.resolve(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlb);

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
    uiAccentHex: accentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: Number(zFront.toFixed(3)),
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(clampedVestD.toFixed(3)),
      },
    ],
    stats,
  };

  fs.writeFileSync(path.resolve(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile} | tris=${stats.triangles} | kb=${stats.kb} | minY=${stats.bboxMin[1]}`);
}

main();
