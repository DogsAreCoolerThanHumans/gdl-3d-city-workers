#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Generator — B0243 (Bloque Real Vallarta Calle Wolfgang Amadeus Mozart #243)
 * Style: Residencial Tapatia Modernista | License: MIT | Author: agyr
 * Standalone Wave-10 Guadalajara block shard.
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
const SHARD_ID = "B0243";

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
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
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 20 && b > 85) || (g > 130 && b > 130 && r < 95)) {
    return fallback;
  }
  return "#" + clean.toUpperCase();
}

function createPrimPool(group, matIdx, baseName, maxVerts = 46000) {
  const pools = [];
  let cur = null;
  const next = () => {
    const mb = group.addPrimitive(matIdx, baseName + "_p" + pools.length);
    pools.push(mb);
    cur = mb;
    return mb;
  };
  return (estimatedVerts = 128) => {
    if (!cur || cur.vertexCount + estimatedVerts > maxVerts) {
      next();
    }
    return cur;
  };
}

function loadEntry() {
  const qPath = path.resolve(__dirname, "../../WORK_QUEUE.json");
  const q = JSON.parse(fs.readFileSync(qPath, "utf8"));
  const found = (q.shards || []).find((s) => s.id === SHARD_ID);
  if (!found) {
    throw new Error("Shard " + SHARD_ID + " not found in WORK_QUEUE.json");
  }
  return found;
}

function addWindowAssembly(pool, trimPool, glassPool, ironPool, opts) {
  const {
    cx, y0, cz, w, h, depth, yaw,
    stuccoC, trimC, glassC, ironC,
    hasBalcony, rng, sideSign,
  } = opts;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    y0 + ly,
    cz - lx * sy + lz * cy,
  ];
  const mTrim = trimPool(256);
  const mGlass = glassPool(64);
  const mIron = ironPool(256);
  const mStucco = pool(96);

  // Outer stone surround (left, right, top lintel, bottom sill)
  const frameT = 0.14;
  const frameD = Math.max(0.16, depth);
  const pL = xform(-w * 0.5 - frameT * 0.5, h * 0.5, frameD * 0.25);
  const pR = xform(w * 0.5 + frameT * 0.5, h * 0.5, frameD * 0.25);
  mTrim.addBox(pL[0], pL[1], pL[2], frameT, h + frameT * 0.5, frameD, trimC, { yaw });
  mTrim.addBox(pR[0], pR[1], pR[2], frameT, h + frameT * 0.5, frameD, trimC, { yaw });

  const pTop = xform(0, h + frameT * 0.65, frameD * 0.4);
  mTrim.addBox(pTop[0], pTop[1], pTop[2], w + frameT * 2.8, frameT * 1.25, frameD + 0.12, shadeColor(trimC, 1.04), { yaw });

  const sillProj = hasBalcony ? 0.85 : 0.24;
  const pBot = xform(0, -0.06, frameD * 0.35 + (sillProj - 0.16) * 0.4);
  mTrim.addBox(pBot[0], pBot[1], pBot[2], w + frameT * 2.8, 0.12, sillProj + 0.14, shadeColor(trimC, 0.94), { yaw });

  // Recessed glass plane and inner reveal walls
  const backZ = -0.04;
  const pGlass = xform(0, h * 0.5, backZ);
  mGlass.addBox(pGlass[0], pGlass[1], pGlass[2], w - 0.04, h - 0.04, 0.05, glassC, { yaw });

  // Mullions (vertical center + horizontal transom)
  const vDivs = w >= 1.9 ? 2 : 1;
  for (let d = 1; d <= vDivs; d++) {
    const lx = -w * 0.5 + (w * d) / (vDivs + 1);
    const pm = xform(lx, h * 0.5, backZ + 0.06);
    mIron.addBox(pm[0], pm[1], pm[2], 0.045, h - 0.02, 0.06, ironC, { yaw });
  }
  const pTrans = xform(0, h * 0.66, backZ + 0.06);
  mIron.addBox(pTrans[0], pTrans[1], pTrans[2], w - 0.02, 0.045, 0.06, ironC, { yaw });

  // Horizontal outer frame rails
  const pFH1 = xform(0, 0.03, backZ + 0.06);
  const pFH2 = xform(0, h - 0.03, backZ + 0.06);
  mIron.addBox(pFH1[0], pFH1[1], pFH1[2], w, 0.05, 0.06, ironC, { yaw });
  mIron.addBox(pFH2[0], pFH2[1], pFH2[2], w, 0.05, 0.06, ironC, { yaw });

  // Subtle decorative apron panel under non-balcony windows
  if (!hasBalcony && rng() > 0.35) {
    const pApr = xform(0, -0.34, 0.05);
    mStucco.addBox(pApr[0], pApr[1], pApr[2], w * 0.88, 0.32, 0.08, shadeColor(stuccoC, 0.90), { yaw });
  }

  // Wrought-iron balcony railing (herreria)
  if (hasBalcony) {
    const balW = w + frameT * 2.2;
    const balD = 0.72;
    const railH = 0.94;
    const fz = frameD * 0.35 + balD * 0.76;

    // Support corbels under balcony slab
    const corbCount = 2;
    for (let c = 0; c < corbCount; c++) {
      const cxOff = (c === 0 ? -1 : 1) * (balW * 0.34);
      const pc = xform(cxOff, -0.22, fz * 0.55);
      mTrim.addBox(pc[0], pc[1], pc[2], 0.14, 0.24, balD * 0.7, shadeColor(trimC, 0.86), { yaw });
    }

    // Top and bottom rails (front + sides)
    const pTF = xform(0, railH, fz);
    const pBF = xform(0, 0.10, fz);
    mIron.addBox(pTF[0], pTF[1], pTF[2], balW, 0.045, 0.05, ironC, { yaw });
    mIron.addBox(pBF[0], pBF[1], pBF[2], balW, 0.04, 0.045, ironC, { yaw });

    const sideZMid = fz * 0.5;
    for (const s of [-1, 1]) {
      const sx = s * balW * 0.5;
      const pTS = xform(sx, railH, sideZMid);
      const pBS = xform(sx, 0.10, sideZMid);
      mIron.addBox(pTS[0], pTS[1], pTS[2], 0.045, 0.045, fz, ironC, { yaw });
      mIron.addBox(pBS[0], pBS[1], pBS[2], 0.045, 0.04, fz, ironC, { yaw });
      // Corner post
      const pPost = xform(sx, railH * 0.5, fz);
      mIron.addBox(pPost[0], pPost[1], pPost[2], 0.055, railH, 0.055, ironC, { yaw });
    }

    // Vertical balusters along front
    const nBal = Math.max(5, Math.floor(balW / 0.16));
    for (let b = 1; b < nBal; b++) {
      const lx = -balW * 0.5 + (balW * b) / nBal;
      const pb = xform(lx, (railH + 0.10) * 0.5, fz);
      mIron.addBox(pb[0], pb[1], pb[2], 0.024, railH - 0.10, 0.024, ironC, { yaw });
      if (sideSign > 0 && b % 2 === 1) {
        const pr = xform(lx, railH * 0.55, fz);
        mIron.addBox(pr[0], pr[1], pr[2], 0.05, 0.12, 0.024, shadeColor(ironC, 1.15), { yaw });
      }
    }
    // Side balusters
    const nSideBal = 3;
    for (const s of [-1, 1]) {
      const sx = s * balW * 0.5;
      for (let b = 1; b <= nSideBal; b++) {
        const lz = (fz * b) / (nSideBal + 1);
        const pb = xform(sx, (railH + 0.10) * 0.5, lz);
        mIron.addBox(pb[0], pb[1], pb[2], 0.024, railH - 0.10, 0.024, ironC, { yaw });
      }
    }
  }
}

function buildShard() {
  const entry = loadEntry();
  const seed = hashString(entry.id);
  const rng = makeRng(seed);

  const W = entry.dimensionsM.widthX;
  const H = entry.dimensionsM.heightY;
  const D = entry.dimensionsM.depthZ;
  const floors = Math.max(2, entry.floors || 2);
  const halfW = W * 0.5;
  const halfD = D * 0.5;

  const pal = (entry.paletteHexes || []).map((h) => sanitizeWarmHex(h));
  const primaryHex = pal[0] || "#B89A82";
  const stuccoHex = pal[1] || "#E8DDD0";
  const terraHex = pal[2] || "#C88A5A";
  const canteraHex = pal[3] || "#D9C3A8";
  const ironHex = pal[4] || "#5B4A3F";
  const accentHex = sanitizeWarmHex(entry.uiAccentHex, "#FF6B00");

  const stuccoC = hexToLinear(primaryHex);
  const creamC = hexToLinear(stuccoHex);
  const terraC = hexToLinear(terraHex);
  const canteraC = hexToLinear(canteraHex);
  const ironC = hexToLinear(ironHex);
  const concreteC = hexToLinear("#9A9288");
  const curbC = hexToLinear("#8B8379");
  const darkWoodC = hexToLinear("#4A2E1F");
  const glassC = hexToLinear("#38312B");
  const warmGlowC = hexToLinear("#FFB74D");
  const accentC = hexToLinear(accentHex);
  const tankC = hexToLinear("#2A2622");
  const solarFrameC = hexToLinear("#4A3A2E");
  const solarPanelC = hexToLinear("#2E2620");
  const soilC = hexToLinear("#4A3628");
  const trunkC = hexToLinear("#4A3526");
  const foliageC = hexToLinear(rng() > 0.45 ? "#355E3B" : "#4A6B3A");

  const scene = new GltfSceneBuilder(entry.id + "_Scene");

  // PBR Materials
  const mStucco = scene.addMaterial("Stucco_Primary", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mCream = scene.addMaterial("Stucco_Cream", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const mConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const mTerra = scene.addMaterial("Terracotta_Azotea", { roughnessFactor: 0.85, metallicFactor: 0.02 });
  const mIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mGlass = scene.addMaterial("Smoked_Bronze_Glass", { roughnessFactor: 0.14, metallicFactor: 0.35 });
  const mWood = scene.addMaterial("Timber_Door", { roughnessFactor: 0.72, metallicFactor: 0.05 });
  const mGlow = scene.addMaterial("Warm_Amber_Sconce", {
    roughnessFactor: 0.25,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.56, 0.18],
  });
  const mSolar = scene.addMaterial("Solar_Bronze_Panel", { roughnessFactor: 0.22, metallicFactor: 0.65 });
  const mFoliage = scene.addMaterial("Botanical_Foliage", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const mBark = scene.addMaterial("Tree_Bark", { roughnessFactor: 0.92, metallicFactor: 0.0 });

  // Vertical layout parameters
  const curbH = 0.16;
  const plinthH = 0.42;
  const gfTop = curbH + 3.72; // ~3.88m
  const upperFloorH = (H - gfTop) / Math.max(1, floors - 1);
  const roofY = H;
  const frontZ = halfD;
  const backZ = -halfD;

  // Walkable portal dimensions (always >= 2.6m wide, >= 3.2m tall)
  const portalW = Math.min(3.1, Math.max(2.6, Number((2.65 + rng() * 0.4).toFixed(2))));
  const portalH = Math.min(3.38, Math.max(3.2, gfTop - curbH - 0.34));
  const vestD = Math.min(4.8, Number((D * 0.45).toFixed(2)));
  const wallT = 0.36;

  // =========================================================================
  // 1. banqueta_016m_curb
  // =========================================================================
  const gBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const pConc = createPrimPool(gBanqueta, mConcrete, "banq_conc");
  const pCantB = createPrimPool(gBanqueta, mCantera, "banq_cant");
  const pIronB = createPrimPool(gBanqueta, mIron, "banq_iron");
  const pGlowB = createPrimPool(gBanqueta, mGlow, "banq_glow");
  const pBarkB = createPrimPool(gBanqueta, mBark, "banq_bark");
  const pLeafB = createPrimPool(gBanqueta, mFoliage, "banq_leaf");

  const sideMargin = 0.72;
  const frontApronD = 2.65;
  const backMargin = 0.35;
  const apronW = W + sideMargin * 2;
  const apronZFront = frontZ + frontApronD;
  const apronZBack = backZ - backMargin;
  const apronD = apronZFront - apronZBack;
  const apronCenterZ = (apronZFront + apronZBack) * 0.5;

  // Main continuous 0.16m sidewalk slab resting cleanly at Y=0.000
  const mbConc = pConc(256);
  mbConc.addBox(0, curbH * 0.5, apronCenterZ, apronW, curbH, apronD, concreteC, { uvScale: 0.35 });

  // Beveled front curb stone blocks along +Z street edge
  const curbSegW = 1.4;
  const nCurbs = Math.max(4, Math.floor(apronW / curbSegW));
  const stepCurb = apronW / nCurbs;
  for (let i = 0; i < nCurbs; i++) {
    const cx = -apronW * 0.5 + (i + 0.5) * stepCurb;
    const isEntryBay = Math.abs(cx) < portalW * 0.5 + 0.35;
    const cH = isEntryBay ? 0.08 : curbH + 0.02;
    const tone = (i % 2 === 0 ? 1.02 : 0.96);
    mbConc.addBox(cx, cH * 0.5, apronZFront + 0.12, stepCurb - 0.03, cH, 0.24, shadeColor(curbC, tone), { uvScale: 0.5 });
  }

  // Tactile sidewalk scoring slabs along +Z front apron
  const nTiles = Math.max(6, Math.floor(apronW / 1.5));
  const tileW = apronW / nTiles;
  for (let i = 0; i < nTiles; i++) {
    const cx = -apronW * 0.5 + (i + 0.5) * tileW;
    mbConc.addBox(cx, curbH + 0.008, frontZ + 0.85, tileW - 0.06, 0.016, 1.38, shadeColor(concreteC, i % 2 === 0 ? 1.03 : 0.95));
    mbConc.addBox(cx, curbH + 0.008, frontZ + 2.02, tileW - 0.06, 0.016, 0.86, shadeColor(concreteC, i % 2 === 0 ? 0.98 : 1.04));
  }

  // Recessed entry apron pavers leading straight into entrance_main
  const mbCantB = pCantB(128);
  const paverCount = 4;
  for (let p = 0; p < paverCount; p++) {
    const pz = frontZ + 0.38 + p * 0.56;
    mbCantB.addBox(0, curbH + 0.016, pz, portalW + 0.5, 0.022, 0.44, shadeColor(canteraC, p % 2 === 0 ? 1.05 : 0.96));
  }

  // Bollards flanking the entry apron (never blocking entrance_main)
  const mbIronB = pIronB(256);
  const mbGlowB = pGlowB(96);
  for (const s of [-1, 1]) {
    const bx = s * (portalW * 0.5 + 0.85);
    const bz = apronZFront - 0.42;
    mbIronB.addCylinder(bx, curbH, bz, 0.085, 0.075, 0.82, 10, ironC);
    mbIronB.addRing(bx, curbH + 0.68, bz, 0.078, 0.095, 0.06, 10, accentC);
    mbGlowB.addCylinder(bx, curbH + 0.74, bz, 0.068, 0.068, 0.08, 10, warmGlowC);
  }

  // Street lamp on one side of the apron
  const lampSide = (seed % 2 === 0) ? 1 : -1;
  const lampX = lampSide * (halfW - 0.35);
  const lampZ = apronZFront - 0.48;
  mbIronB.addCylinder(lampX, curbH, lampZ, 0.14, 0.10, 0.55, 10, ironC);
  mbIronB.addCylinder(lampX, curbH + 0.55, lampZ, 0.065, 0.048, 3.35, 10, ironC);
  mbIronB.addBox(lampX, curbH + 3.92, lampZ - 0.18, 0.08, 0.08, 0.52, ironC);
  mbGlowB.addSphere(lampX, curbH + 3.84, lampZ - 0.42, 0.14, 0.18, 0.14, 6, 8, warmGlowC);
  mbIronB.addCylinder(lampX, curbH + 4.00, lampZ - 0.42, 0.22, 0.05, 0.16, 8, ironC);

  // Off-asphalt planter pit(s) + sculpted Guadalajara tree(s) never blocking entrance_main
  const planterXList = W >= 15.0
    ? [-(halfW - 1.35), (halfW - 1.35)]
    : [(-lampSide) * (halfW - 1.25)];
  const mbBarkB = pBarkB(2048);
  const mbLeafB = pLeafB(2048);
  for (let pi = 0; pi < planterXList.length; pi++) {
    const px = planterXList[pi];
    const pz = apronZFront - 0.92;
    const pSize = 1.48;
    // Planter stone curb border
    mbCantB.addBox(px, curbH + 0.12, pz + pSize * 0.5, pSize + 0.2, 0.24, 0.16, canteraC);
    mbCantB.addBox(px, curbH + 0.12, pz - pSize * 0.5, pSize + 0.2, 0.24, 0.16, canteraC);
    mbCantB.addBox(px - pSize * 0.5, curbH + 0.12, pz, 0.16, 0.24, pSize, canteraC);
    mbCantB.addBox(px + pSize * 0.5, curbH + 0.12, pz, 0.16, 0.24, pSize, canteraC);
    // Soil bed
    mbBarkB.addBox(px, curbH + 0.08, pz, pSize - 0.12, 0.16, pSize - 0.12, soilC);
    // Tree seated cleanly inside planter
    mbLeafB.addTreeCluster(px, curbH + 0.16, pz, 1, 0.2, 3.6 + rng() * 1.1, trunkC, foliageC, {
      seed: seed + pi * 97 + 19,
      trunkSegs: 8,
      canopyLatSegs: 8,
      canopyLonSegs: 12,
    });
    // Ornamental shrub accents at base of planter
    mbLeafB.addSphere(px - 0.36, curbH + 0.34, pz + 0.32, 0.28, 0.22, 0.26, 6, 8, shadeColor(foliageC, 0.92));
    mbLeafB.addSphere(px + 0.34, curbH + 0.30, pz - 0.30, 0.24, 0.19, 0.24, 6, 8, shadeColor(foliageC, 1.06));
  }
  // Additional ornamental planter urns flanking the main entrance
  for (const s of [-1, 1]) {
    const ux = s * (portalW * 0.5 + 0.56);
    const uz = frontZ + 0.56;
    mbCantB.addLathe(ux, curbH, uz, [
      [0.0, 0.0],
      [0.18, 0.0],
      [0.24, 0.28],
      [0.27, 0.48],
      [0.29, 0.56],
      [0.23, 0.56],
      [0.21, 0.46],
      [0.0, 0.46],
    ], 14, shadeColor(canteraC, 0.95));
    mbLeafB.addSphere(ux, curbH + 0.68, uz, 0.28, 0.26, 0.28, 8, 10, shadeColor(foliageC, 1.04));
    mbLeafB.addSphere(ux + 0.12, curbH + 0.80, uz + 0.08, 0.16, 0.15, 0.16, 6, 8, shadeColor(foliageC, 1.12));
  }

  // =========================================================================
  // 2. primary_building_mass
  // =========================================================================
  const gMass = scene.createMeshGroup("primary_building_mass");
  const pMassS = createPrimPool(gMass, mStucco, "mass_stucco");
  const pMassCr = createPrimPool(gMass, mCream, "mass_cream");
  const pMassCa = createPrimPool(gMass, mCantera, "mass_cantera");
  const pMassT = createPrimPool(gMass, mTerra, "mass_terra");

  const mbMS = pMassS(512);
  const mbMCr = pMassCr(512);
  const mbMCa = pMassCa(512);
  const mbMT = pMassT(128);

  const gfH = gfTop - curbH;
  const sideBayW = (W - portalW) * 0.5;
  const leftBayCx = -halfW + sideBayW * 0.5;
  const rightBayCx = halfW - sideBayW * 0.5;

  // Ground floor +Z front wall split strictly around the entrance_main cutout
  mbMS.addBox(leftBayCx, curbH + gfH * 0.5, frontZ - wallT * 0.5, sideBayW, gfH, wallT, stuccoC, { uvScale: 0.35 });
  mbMS.addBox(rightBayCx, curbH + gfH * 0.5, frontZ - wallT * 0.5, sideBayW, gfH, wallT, stuccoC, { uvScale: 0.35 });
  const lintelH = Math.max(0.28, gfH - portalH);
  mbMS.addBox(0, curbH + portalH + lintelH * 0.5, frontZ - wallT * 0.5, portalW + 0.04, lintelH, wallT, stuccoC, { uvScale: 0.35 });

  // Ground floor plinth base strip (split around doorway!)
  mbMCa.addBox(leftBayCx, curbH + plinthH * 0.5, frontZ + 0.03, sideBayW, plinthH, 0.14, shadeColor(canteraC, 0.90));
  mbMCa.addBox(rightBayCx, curbH + plinthH * 0.5, frontZ + 0.03, sideBayW, plinthH, 0.14, shadeColor(canteraC, 0.90));

  // Ground floor side & rear structural enclosure behind vestibule
  const mainBodyD = D - vestD;
  const mainBodyCz = backZ + mainBodyD * 0.5;
  mbMS.addBox(0, curbH + gfH * 0.5, mainBodyCz, W, gfH, mainBodyD, shadeColor(stuccoC, 0.97), { uvScale: 0.32 });

  // Side walls flanking the hollow vestibule zone on ground floor
  const vestHalfW = portalW * 0.5;
  const vestFlankW = halfW - vestHalfW;
  const vestCz = frontZ - wallT - (vestD - wallT) * 0.5;
  const vestInnerD = Math.max(0.4, vestD - wallT);
  mbMS.addBox(-halfW + vestFlankW * 0.5, curbH + gfH * 0.5, vestCz, vestFlankW, gfH, vestInnerD, stuccoC, { uvScale: 0.32 });
  mbMS.addBox(halfW - vestFlankW * 0.5, curbH + gfH * 0.5, vestCz, vestFlankW, gfH, vestInnerD, stuccoC, { uvScale: 0.32 });

  // Ground floor plinth wrap on side & back walls
  mbMCa.addBox(halfW + 0.03, curbH + plinthH * 0.5, 0, 0.12, plinthH, D + 0.06, shadeColor(canteraC, 0.88));
  mbMCa.addBox(-halfW - 0.03, curbH + plinthH * 0.5, 0, 0.12, plinthH, D + 0.06, shadeColor(canteraC, 0.88));
  mbMCa.addBox(0, curbH + plinthH * 0.5, backZ - 0.03, W + 0.12, plinthH, 0.12, shadeColor(canteraC, 0.85));

  // Stepped modernist upper volume (subtle cantilever or setback per shard seed)
  const upperSetback = (seed % 3 === 0) ? 0.35 : (seed % 3 === 1 ? -0.22 : 0.0);
  const upperD = D - Math.max(0, upperSetback);
  const upperFrontZ = frontZ - upperSetback;
  const upperCz = (upperFrontZ + backZ) * 0.5;
  const upperTotalH = H - gfTop;

  mbMCr.addBox(0, gfTop + upperTotalH * 0.5, upperCz, W, upperTotalH, upperD, creamC, { uvScale: 0.32 });

  // Projecting horizontal floor-slab belt between ground & upper floors (split above doorway? No, above portalH)
  mbMCa.addBox(0, gfTop + 0.12, frontZ + 0.18, W + 0.36, 0.24, 0.52, shadeColor(canteraC, 1.02));
  mbMCa.addBox(halfW + 0.08, gfTop + 0.12, 0, 0.22, 0.22, D + 0.24, shadeColor(canteraC, 0.96));
  mbMCa.addBox(-halfW - 0.08, gfTop + 0.12, 0, 0.22, 0.22, D + 0.24, shadeColor(canteraC, 0.96));
  mbMCa.addBox(0, gfTop + 0.12, backZ - 0.08, W + 0.24, 0.22, 0.22, shadeColor(canteraC, 0.92));

  // Subtle architectural accent fin / pilaster volume on one corner for Modernista character
  const finSide = (seed % 2 === 0) ? -1 : 1;
  mbMT.addBox(finSide * (halfW - 0.65), gfTop + upperTotalH * 0.5, upperFrontZ + 0.12, 0.85, upperTotalH + 0.35, 0.26, shadeColor(terraC, 0.95));
  mbMT.addBox(finSide * (halfW - 0.65), curbH + gfH * 0.5, frontZ + 0.06, 0.85, gfH, 0.16, shadeColor(terraC, 0.90));

  // =========================================================================
  // 3. entrance_main (HOLLOW WALKABLE PORTAL ALIGNED TO +Z)
  // =========================================================================
  const gEnt = scene.createMeshGroup("entrance_main");
  const pEntCa = createPrimPool(gEnt, mCantera, "ent_cantera");
  const pEntIr = createPrimPool(gEnt, mIron, "ent_iron");
  const pEntWd = createPrimPool(gEnt, mWood, "ent_wood");
  const pEntGl = createPrimPool(gEnt, mGlow, "ent_glow");
  const pEntCr = createPrimPool(gEnt, mCream, "ent_cream");

  const mbECa = pEntCa(256);
  const mbEIr = pEntIr(256);
  const mbEWd = pEntWd(128);
  const mbEGl = pEntGl(128);
  const mbECr = pEntCr(128);

  // Sculpted stone portal jambs flanking the opening
  const jambW = 0.28;
  const jambD = 0.58;
  for (const s of [-1, 1]) {
    mbECa.addBox(s * (vestHalfW + jambW * 0.5), curbH + portalH * 0.5, frontZ + 0.06, jambW, portalH, jambD, canteraC);
    // Base block and capital accent
    mbECa.addBox(s * (vestHalfW + jambW * 0.5), curbH + 0.22, frontZ + 0.10, jambW + 0.10, 0.44, jambD + 0.10, shadeColor(canteraC, 0.88));
    mbECa.addBox(s * (vestHalfW + jambW * 0.5), curbH + portalH - 0.10, frontZ + 0.10, jambW + 0.12, 0.20, jambD + 0.10, shadeColor(canteraC, 1.05));
  }

  // Sculpted stone lintel / header above the portal
  mbECa.addBox(0, curbH + portalH + 0.18, frontZ + 0.10, portalW + jambW * 2 + 0.24, 0.36, jambD + 0.14, shadeColor(canteraC, 1.02));
  // Address plaque accent above lintel
  mbEIr.addBox(0, curbH + portalH + 0.18, frontZ + jambD * 0.5 + 0.12, 0.65, 0.22, 0.04, ironC);

  // Projecting modernista steel & warm-wood canopy / marquee
  const canopyD = 1.38;
  const canopyW = portalW + jambW * 2 + 0.85;
  const canopyY = curbH + portalH + 0.34;
  mbEIr.addBox(0, canopyY, frontZ + canopyD * 0.5, canopyW, 0.12, canopyD, ironC);
  mbEWd.addBox(0, canopyY - 0.065, frontZ + canopyD * 0.48, canopyW - 0.16, 0.04, canopyD - 0.12, shadeColor(darkWoodC, 1.15));
  // Diagonal steel tie-rods supporting canopy
  for (const s of [-1, 1]) {
    const sx = s * (canopyW * 0.42);
    mbEIr.addTube(
      [[sx, canopyY + 0.04, frontZ + canopyD * 0.82], [sx, canopyY + 0.72, frontZ + 0.06]],
      0.025,
      6,
      ironC
    );
  }

  // Recessed hollow walkable vestibule interior (floor, side walls, ceiling, back door)
  const vestBackZ = frontZ - vestD;
  // Vestibule stone floor slightly raised (+0.02m above curbH)
  mbECa.addBox(0, curbH + 0.01, (frontZ + vestBackZ) * 0.5, portalW + 0.04, 0.02, vestD + 0.2, shadeColor(canteraC, 0.94));
  // Side interior walls
  mbECr.addBox(-vestHalfW - 0.04, curbH + portalH * 0.5, (frontZ + vestBackZ) * 0.5, 0.08, portalH + 0.04, vestD, shadeColor(creamC, 0.92));
  mbECr.addBox(vestHalfW + 0.04, curbH + portalH * 0.5, (frontZ + vestBackZ) * 0.5, 0.08, portalH + 0.04, vestD, shadeColor(creamC, 0.92));
  // Vestibule ceiling soffit
  mbECr.addBox(0, curbH + portalH + 0.02, (frontZ + vestBackZ) * 0.5, portalW + 0.12, 0.08, vestD + 0.08, shadeColor(creamC, 0.88));
  // Back vestibule wall with recessed double wood entry door
  mbECr.addBox(0, curbH + portalH * 0.5, vestBackZ + 0.04, portalW + 0.12, portalH + 0.04, 0.12, shadeColor(creamC, 0.84));
  const doorW = Math.min(portalW - 0.36, 2.2);
  const doorH = Math.min(portalH - 0.28, 2.65);
  mbEWd.addBox(0, curbH + doorH * 0.5, vestBackZ + 0.12, doorW, doorH, 0.08, darkWoodC);
  // Door panel framing & handles
  mbEIr.addBox(0, curbH + doorH * 0.5, vestBackZ + 0.17, 0.04, doorH - 0.08, 0.03, ironC);
  for (const s of [-1, 1]) {
    mbEWd.addBox(s * doorW * 0.26, curbH + doorH * 0.5, vestBackZ + 0.165, doorW * 0.36, doorH * 0.72, 0.03, shadeColor(darkWoodC, 1.18));
    mbEIr.addBox(s * 0.12, curbH + 1.12, vestBackZ + 0.20, 0.035, 0.32, 0.05, accentC);
  }

  // Warm amber entry sconces flanking exterior portal & vestibule ceiling light
  for (const s of [-1, 1]) {
    const sx = s * (vestHalfW + jambW + 0.24);
    mbEIr.addBox(sx, curbH + 2.25, frontZ + 0.12, 0.14, 0.30, 0.14, ironC);
    mbEGl.addBox(sx, curbH + 2.25, frontZ + 0.16, 0.09, 0.20, 0.10, warmGlowC);
  }
  // Overhead recessed vestibule glow
  mbEGl.addCylinder(0, curbH + portalH - 0.04, frontZ - vestD * 0.45, 0.18, 0.18, 0.04, 12, warmGlowC);

  // =========================================================================
  // 4. street_facade_windows
  // =========================================================================
  const gWin = scene.createMeshGroup("street_facade_windows");
  const pWinSt = createPrimPool(gWin, mStucco, "win_stucco");
  const pWinTr = createPrimPool(gWin, mCantera, "win_trim");
  const pWinGl = createPrimPool(gWin, mGlass, "win_glass");
  const pWinIr = createPrimPool(gWin, mIron, "win_iron");

  const mbWTr = pWinTr(512);
  const mbWSt = pWinSt(256);

  // Ground floor windows on left & right bays (strictly avoiding entrance_main)
  const gfWinW = Math.min(2.1, Math.max(1.25, sideBayW * 0.56));
  const gfWinH = 1.65;
  const gfWinY = curbH + 1.15;
  if (sideBayW >= 2.2) {
    for (const s of [-1, 1]) {
      const nSideWins = sideBayW >= 6.4 ? 2 : 1;
      for (let i = 0; i < nSideWins; i++) {
        const bayStart = s < 0 ? -halfW + 0.45 : vestHalfW + 0.55;
        const bayEnd = s < 0 ? -vestHalfW - 0.55 : halfW - 0.45;
        const span = Math.max(0.5, bayEnd - bayStart);
        const wx = bayStart + (span * (i + 0.5)) / nSideWins;
        addWindowAssembly(pWinSt, pWinTr, pWinGl, pWinIr, {
          cx: wx,
          y0: gfWinY,
          cz: frontZ,
          w: Math.min(gfWinW, span / nSideWins - 0.55),
          h: gfWinH,
          depth: 0.22,
          yaw: 0,
          stuccoC,
          trimC: canteraC,
          glassC,
          ironC,
          hasBalcony: false,
          rng,
          sideSign: 1,
        });
      }
    }
  }

  // Upper floor +Z street facade windows with wrought-iron balconies
  const nUpperWins = clamp(Math.floor(W / 3.4), 2, 6);
  const uSpan = W - 1.6;
  const uWinW = Math.min(2.2, Math.max(1.35, (uSpan / nUpperWins) * 0.62));
  const uWinH = Math.min(2.05, upperFloorH - 1.15);
  for (let fl = 1; fl < floors; fl++) {
    const flY = gfTop + (fl - 1) * upperFloorH + 0.72;
    for (let i = 0; i < nUpperWins; i++) {
      const wx = -uSpan * 0.5 + (uSpan * (i + 0.5)) / nUpperWins;
      addWindowAssembly(pWinSt, pWinTr, pWinGl, pWinIr, {
        cx: wx,
        y0: flY,
        cz: upperFrontZ,
        w: uWinW,
        h: uWinH,
        depth: 0.24,
        yaw: 0,
        stuccoC: creamC,
        trimC: canteraC,
        glassC,
        ironC,
        hasBalcony: true,
        rng,
        sideSign: 1,
      });
    }
    // Pilasters between upper bays
    for (let p = 0; p <= nUpperWins; p++) {
      const px = -uSpan * 0.5 + (uSpan * p) / nUpperWins;
      mbWTr.addBox(px, gfTop + upperFloorH * (fl - 0.5), upperFrontZ + 0.08, 0.26, upperFloorH - 0.16, 0.16, shadeColor(canteraC, 0.96));
    }
  }

  // Side (+X, -X) and rear (-Z) windows for complete 360-degree craft
  const nSideWins = clamp(Math.floor(D / 5.2), 2, 5);
  for (const side of [-1, 1]) {
    const wx = side * halfW;
    const yaw = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    for (let i = 0; i < nSideWins; i++) {
      const wz = -halfD + 2.2 + ((D - 4.4) * (i + 0.5)) / nSideWins;
      if (Math.abs(wz - frontZ) < vestD + 0.8 && i === nSideWins - 1) continue;
      addWindowAssembly(pWinSt, pWinTr, pWinGl, pWinIr, {
        cx: wx,
        y0: gfTop + 0.88,
        cz: wz,
        w: 1.35,
        h: Math.min(1.65, upperFloorH - 1.3),
        depth: 0.18,
        yaw,
        stuccoC: creamC,
        trimC: canteraC,
        glassC,
        ironC,
        hasBalcony: false,
        rng,
        sideSign: -1,
      });
    }
  }

  // Rear (-Z) facade windows
  const nRearWins = clamp(Math.floor(W / 4.2), 2, 5);
  for (let i = 0; i < nRearWins; i++) {
    const wx = -uSpan * 0.5 + (uSpan * (i + 0.5)) / nRearWins;
    addWindowAssembly(pWinSt, pWinTr, pWinGl, pWinIr, {
      cx: wx,
      y0: gfTop + 0.88,
      cz: backZ,
      w: 1.45,
      h: Math.min(1.55, upperFloorH - 1.35),
      depth: 0.18,
      yaw: Math.PI,
      stuccoC: creamC,
      trimC: canteraC,
      glassC,
      ironC,
      hasBalcony: false,
      rng,
      sideSign: -1,
    });
  }

  // Horizontal stringcourse molding above upper floor windows
  mbWSt.addBox(0, roofY - 0.16, upperFrontZ + 0.14, W + 0.24, 0.22, 0.34, shadeColor(canteraC, 1.04));

  // =========================================================================
  // 5. azotea_roof_parapet
  // =========================================================================
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const pRfTe = createPrimPool(gRoof, mTerra, "rf_terra");
  const pRfCa = createPrimPool(gRoof, mCantera, "rf_cantera");
  const pRfCr = createPrimPool(gRoof, mCream, "rf_cream");
  const pRfIr = createPrimPool(gRoof, mIron, "rf_iron");
  const pRfSo = createPrimPool(gRoof, mSolar, "rf_solar");

  const mbRT = pRfTe(256);
  const mbRCa = pRfCa(256);
  const mbRCr = pRfCr(256);
  const mbRIr = pRfIr(512);
  const mbRSo = pRfSo(256);

  // Waterproof terracotta azotea slab
  mbRT.addBox(0, roofY + 0.08, upperCz, W - 0.16, 0.16, upperD - 0.16, terraC, { uvScale: 0.35 });

  // Stepped perimeter parapet walls with stone coping
  const parT = 0.26;
  const parH = 0.92;
  const frontParH = parH + 0.28;
  // +Z front stepped parapet
  mbRCr.addBox(0, roofY + frontParH * 0.5, upperFrontZ - parT * 0.5, W, frontParH, parT, creamC);
  mbRCa.addBox(0, roofY + frontParH + 0.07, upperFrontZ - parT * 0.5, W + 0.18, 0.14, parT + 0.14, shadeColor(canteraC, 1.04));
  // -Z back parapet
  mbRCr.addBox(0, roofY + parH * 0.5, backZ + parT * 0.5, W, parH, parT, shadeColor(creamC, 0.95));
  mbRCa.addBox(0, roofY + parH + 0.06, backZ + parT * 0.5, W + 0.14, 0.12, parT + 0.12, canteraC);
  // ±X side parapets
  for (const s of [-1, 1]) {
    mbRCr.addBox(s * (halfW - parT * 0.5), roofY + parH * 0.5, upperCz, parT, parH, upperD - parT * 2, shadeColor(creamC, 0.96));
    mbRCa.addBox(s * (halfW - parT * 0.5), roofY + parH + 0.06, upperCz, parT + 0.12, 0.12, upperD, canteraC);
  }
  // Decorative cornice wrapping upper roofline
  mbRCa.addCorniceProfile(0, roofY - 0.36, upperCz, W, 0.32, null, shadeColor(canteraC, 1.05), {
    height: 0.42,
    wrapRect: [W + 0.04, upperD + 0.04],
  });

  // Rooftop stair bulkhead (cubo de escalera) positioned toward rear-side
  const bhSide = (seed % 2 === 0) ? -1 : 1;
  const bhW = Math.min(3.2, W * 0.28);
  const bhD = Math.min(3.4, upperD * 0.30);
  const bhH = 2.45;
  const bhX = bhSide * (halfW - bhW * 0.5 - 1.1);
  const bhZ = backZ + bhD * 0.5 + 1.1;
  mbRCr.addBox(bhX, roofY + 0.16 + bhH * 0.5, bhZ, bhW, bhH, bhD, creamC);
  mbRCa.addBox(bhX, roofY + 0.16 + bhH + 0.08, bhZ, bhW + 0.22, 0.16, bhD + 0.22, canteraC);
  // Bulkhead roof access door & louver
  mbRIr.addBox(bhX, roofY + 0.16 + 1.05, bhZ + bhD * 0.5 + 0.03, 0.92, 2.02, 0.06, ironC);
  mbRIr.addBox(bhX - bhSide * (bhW * 0.5 + 0.03), roofY + 0.16 + 1.65, bhZ, 0.05, 0.55, 0.85, ironC);

  // Lathed tinaco water tank on elevated steel frame
  const tkX = -bhSide * (halfW - 1.9);
  const tkZ = backZ + 2.05;
  const standH = 1.05;
  mbRIr.addBox(tkX, roofY + 0.16 + standH, tkZ, 1.38, 0.08, 1.38, ironC);
  for (const sx of [-0.62, 0.62]) {
    for (const sz of [-0.62, 0.62]) {
      mbRIr.addBox(tkX + sx, roofY + 0.16 + standH * 0.5, tkZ + sz, 0.07, standH, 0.07, ironC);
    }
  }
  mbRIr.addLathe(tkX, roofY + 0.16 + standH + 0.04, tkZ, [
    [0.0, 0.0],
    [0.54, 0.0],
    [0.58, 0.18],
    [0.58, 0.92],
    [0.54, 1.12],
    [0.24, 1.24],
    [0.24, 1.36],
    [0.0, 1.36],
  ], 24, tankC);
  // Rooftop vent pipes & plumbing risers
  for (let vp = 0; vp < 2; vp++) {
    mbRIr.addCylinder(tkX + (vp === 0 ? -0.9 : 0.9), roofY + 0.16, tkZ - 0.55, 0.055, 0.055, 0.95 + vp * 0.25, 10, ironC);
    mbRIr.addCylinder(tkX + (vp === 0 ? -0.9 : 0.9), roofY + 1.11 + vp * 0.25, tkZ - 0.55, 0.10, 0.03, 0.12, 10, ironC);
  }

  // Rooftop modernista pergola frame over front-side terrace
  const pergW = Math.min(4.2, W * 0.36);
  const pergD = Math.min(3.4, upperD * 0.28);
  const pergH = 2.35;
  const pergX = bhSide * (halfW - pergW * 0.5 - 1.0);
  const pergZ = upperFrontZ - pergD * 0.5 - 1.2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mbRIr.addBox(pergX + sx * (pergW * 0.48), roofY + 0.16 + pergH * 0.5, pergZ + sz * (pergD * 0.48), 0.12, pergH, 0.12, ironC);
    }
  }
  for (const sz of [-1, 1]) {
    mbRIr.addBox(pergX, roofY + 0.16 + pergH, pergZ + sz * (pergD * 0.48), pergW + 0.24, 0.14, 0.12, ironC);
  }
  const nRafters = Math.max(6, Math.floor(pergW / 0.52));
  for (let rf = 0; rf <= nRafters; rf++) {
    const rx = pergX - pergW * 0.5 + (pergW * rf) / nRafters;
    mbRSo.addBox(rx, roofY + 0.16 + pergH + 0.09, pergZ, 0.065, 0.12, pergD + 0.36, shadeColor(solarFrameC, 1.15));
  }

  // Solar water heater panels (warm-bronze/obsidian frame, zero cool-blue!)
  const solX = 0;
  const solZ = Math.min(upperFrontZ - 2.6, upperCz + 0.6);
  const nPanels = W >= 14.0 ? 2 : 1;
  for (let i = 0; i < nPanels; i++) {
    const px = nPanels === 1 ? solX : (i === 0 ? -1.45 : 1.45);
    // Support struts
    mbRIr.addBox(px - 0.65, roofY + 0.16 + 0.36, solZ - 0.55, 0.06, 0.72, 0.06, ironC);
    mbRIr.addBox(px + 0.65, roofY + 0.16 + 0.36, solZ - 0.55, 0.06, 0.72, 0.06, ironC);
    mbRIr.addBox(px - 0.65, roofY + 0.16 + 0.18, solZ + 0.55, 0.06, 0.36, 0.06, ironC);
    mbRIr.addBox(px + 0.65, roofY + 0.16 + 0.18, solZ + 0.55, 0.06, 0.36, 0.06, ironC);
    // Warm obsidian-bronze collector panel inclined toward +Z
    const pY0 = roofY + 0.16 + 0.36;
    const pY1 = roofY + 0.16 + 0.86;
    mbRSo.addFlatQuad(
      [px - 0.78, pY0, solZ + 0.68],
      [px + 0.78, pY0, solZ + 0.68],
      [px + 0.78, pY1, solZ - 0.68],
      [px - 0.78, pY1, solZ - 0.68],
      solarPanelC
    );
    mbRSo.addFlatQuad(
      [px - 0.78, pY1 - 0.05, solZ - 0.68],
      [px + 0.78, pY1 - 0.05, solZ - 0.68],
      [px + 0.78, pY0 - 0.05, solZ + 0.68],
      [px - 0.78, pY0 - 0.05, solZ + 0.68],
      solarFrameC
    );
    // Horizontal header cylinder tank along X
    mbRSo.addTube(
      [[px - 0.78, pY1 + 0.14, solZ - 0.72], [px + 0.78, pY1 + 0.14, solZ - 0.72]],
      0.18,
      14,
      solarFrameC
    );
  }

  // Screened HVAC condenser unit
  const hvacX = -bhSide * (halfW - 2.1);
  const hvacZ = upperCz - 0.4;
  mbRIr.addBox(hvacX, roofY + 0.16 + 0.52, hvacZ, 1.15, 0.92, 0.78, shadeColor(concreteC, 0.78));
  mbRIr.addBox(hvacX, roofY + 0.16 + 0.98, hvacZ, 1.22, 0.08, 0.84, ironC);
  for (let lv = 0; lv < 5; lv++) {
    mbRIr.addBox(hvacX, roofY + 0.16 + 0.25 + lv * 0.14, hvacZ + 0.41, 0.96, 0.04, 0.04, ironC);
  }
  // Louvered privacy screen flanking HVAC
  mbRIr.addBox(hvacX + bhSide * 0.82, roofY + 0.16 + 0.62, hvacZ, 0.08, 1.24, 1.28, shadeColor(ironC, 1.05));

  // =========================================================================
  // Scene Graph Hierarchy (Root + exact requiredParts)
  // =========================================================================
  const rootName = entry.id + "_Root";
  const childNodes = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: gBanqueta.index }),
    scene.addNode({ name: "primary_building_mass", mesh: gMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: gWin.index }),
    scene.addNode({ name: "entrance_main", mesh: gEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index }),
  ];

  scene.addNode({
    name: rootName,
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const glbPath = path.resolve(__dirname, entry.glbFile);
  const stats = scene.writeGlb(glbPath);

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
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: frontZ,
        widthM: portalW,
        heightM: portalH,
        hollowDepthM: vestD,
      },
    ],
    stats,
  };

  fs.writeFileSync(
    path.resolve(__dirname, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n"
  );

  console.log(
    "Built " + entry.id + " | " + stats.triangles + " tris | " +
    stats.kb + " KB | minY=" + stats.bboxMin[1] + " | maxY=" + stats.bboxMax[1]
  );
}

buildShard();
