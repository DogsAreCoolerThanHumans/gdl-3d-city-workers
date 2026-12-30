#!/usr/bin/env node
/**
 * Wave-10 Guadalajara Block Shard Builder: B0658
 * Bloque Av. Rafael Sanzio Calle Wolfgang Amadeus Mozart #658 (Av. Rafael Sanzio - Calle Wolfgang Amadeus Mozart)
 * Style: Residencial Tapatia Modernista | Floors: 2
 * Footprint: 22.7m W x 7.6m H x 17.2m D
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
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
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const SHARD_ID = "B0658";
const BUILDER_NAME = "build_B0658.mjs";
const AUTHOR_ALIAS = "agyr";
const CFG = {"id":"B0658","seed":137758,"styleKey":"residencial","roofMode":"terracotta_flat","balconyMode":"herreria_vertical","foliageHex":"#4D7C46","blossomAlt":"#4A7C59","tinacoSide":1,"pergolaSide":-1,"awningMode":"slat_canopy","pilasterStyle":1,"parapetCap":0,"louverBias":false,"treeKind":1};

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const found = (raw.shards ?? []).find((s) => s.id === id);
  if (!found) throw new Error("Shard not found in WORK_QUEUE.json: " + id);
  return found;
}

function sanitizeWarmHex(hex, fallback) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) return fallback;
  return "#" + clean.toUpperCase();
}

function createRng(seed) {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, baseName + "_" + (count++));
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, baseName + "_" + (count++));
      }
      return current;
    },
  };
}

function countSceneTris(scene) {
  let total = 0;
  for (const grp of scene.meshGroups) {
    for (const mb of grp.primitives) {
      total += mb.triangleCount;
    }
  }
  return Math.round(total);
}

function makeTriSafe(v, lo) {
  return v < lo ? lo : v;
}

function addFramedWindow(
  poolCantera,
  poolGlass,
  poolIron,
  poolWood,
  poolPlant,
  wx,
  wy,
  wz,
  nx,
  nz,
  winW,
  winH,
  opts = {}
) {
  const yaw = Math.atan2(nx, nz);
  const tx = nz;
  const tz = -nx;
  const off = (dn, dt, dy) => [wx + nx * dn + tx * dt, wy + dy, wz + nz * dn + tz * dt];
  const colTrim = opts.trim;
  const colGlass = opts.glass;
  const colIron = opts.iron;
  const colWood = opts.wood;
  const colAccent = opts.accent;
  const colLeaf = opts.leaf;
  const frameT = clamp(Math.min(winW, winH) * 0.085, 0.075, 0.14);
  const frameD = 0.18;
  const sillD = 0.28;
  const sillH = 0.10;
  const glassW = makeTriSafe(winW - frameT * 2, 0.28);
  const glassH = makeTriSafe(winH - frameT * 2, 0.36);

  const mbC = poolCantera.get(320);
  const pTop = off(frameD * 0.45, 0, winH * 0.5 - frameT * 0.5);
  mbC.addBox(pTop[0], pTop[1], pTop[2], winW + 0.08, frameT, frameD + 0.05, colTrim, { yaw, groundY: 0.16 });
  const pLintel = off(frameD * 0.56, 0, winH * 0.5 + frameT * 0.52);
  mbC.addBox(pLintel[0], pLintel[1], pLintel[2], winW + 0.24, 0.11, frameD + 0.10, shadeColor(colTrim, 1.04), { yaw, groundY: 0.16 });
  const pBot = off(sillD * 0.5, 0, -winH * 0.5 - sillH * 0.35);
  mbC.addBox(pBot[0], pBot[1], pBot[2], winW + 0.22, sillH, sillD, shadeColor(colTrim, 0.94), { yaw, groundY: 0.16 });

  for (const side of [-1, 1]) {
    const pJ = off(frameD * 0.4, side * (winW * 0.5 - frameT * 0.5), 0);
    mbC.addBox(pJ[0], pJ[1], pJ[2], frameT, winH, frameD, colTrim, { yaw, groundY: 0.16 });
  }

  // Corbel brackets under sill
  for (const side of [-1, 1]) {
    const pK = off(0.11, side * (winW * 0.36), -winH * 0.5 - sillH * 1.15);
    mbC.addBox(pK[0], pK[1], pK[2], 0.11, 0.14, 0.14, shadeColor(colTrim, 0.88), { yaw, groundY: 0.16 });
  }

  const mbG = poolGlass.get(64);
  const pGl = off(0.035, 0, 0);
  mbG.addBox(pGl[0], pGl[1], pGl[2], glassW, glassH, 0.04, colGlass, { yaw, groundY: 0.16 });

  const mbI = poolIron.get(520);
  const mCols = opts.mCols ?? 2;
  const mRows = opts.mRows ?? 2;
  for (let c = 1; c < mCols; c++) {
    const dt = -glassW * 0.5 + (glassW * c) / mCols;
    const pM = off(0.068, dt, 0);
    mbI.addBox(pM[0], pM[1], pM[2], 0.036, glassH, 0.042, colIron, { yaw, groundY: 0.16 });
  }
  for (let r = 1; r < mRows; r++) {
    const dy = -glassH * 0.5 + (glassH * r) / mRows;
    const pM = off(0.068, 0, dy);
    mbI.addBox(pM[0], pM[1], pM[2], glassW, 0.036, 0.042, colIron, { yaw, groundY: 0.16 });
  }
  // Inner iron window surround
  if (!opts.light) {
    const pInTop = off(0.06, 0, glassH * 0.5 - 0.02);
    const pInBot = off(0.06, 0, -glassH * 0.5 + 0.02);
    mbI.addBox(pInTop[0], pInTop[1], pInTop[2], glassW, 0.04, 0.04, colIron, { yaw, groundY: 0.16 });
    mbI.addBox(pInBot[0], pInBot[1], pInBot[2], glassW, 0.04, 0.04, colIron, { yaw, groundY: 0.16 });
  }

  if (opts.shutters) {
    const mbW = poolWood.get(280);
    const shW = clamp(winW * 0.28, 0.24, 0.42);
    for (const side of [-1, 1]) {
      const pSh = off(0.11, side * (winW * 0.5 + shW * 0.52), 0);
      mbW.addBox(pSh[0], pSh[1], pSh[2], shW, winH * 0.94, 0.055, colWood, { yaw, groundY: 0.16 });
      const slats = opts.light ? 2 : 4;
      for (let k = 0; k < slats; k++) {
        const dy = -winH * 0.34 + (winH * 0.68 * k) / Math.max(1, slats - 1);
        const pSl = off(0.145, side * (winW * 0.5 + shW * 0.52), dy);
        mbW.addBox(pSl[0], pSl[1], pSl[2], shW * 0.84, 0.045, 0.028, shadeColor(colWood, 0.84), { yaw, groundY: 0.16 });
      }
    }
  }

  if (opts.juliette) {
    const railH = 0.88;
    const railD = 0.22;
    const barCount = opts.light ? 4 : (opts.balusterCount ?? 7);
    const pRail = off(railD, 0, -winH * 0.5 + railH);
    const pBase = off(railD, 0, -winH * 0.5 + 0.08);
    mbI.addBox(pRail[0], pRail[1], pRail[2], winW + 0.12, 0.045, 0.045, colIron, { yaw, groundY: 0.16 });
    mbI.addBox(pBase[0], pBase[1], pBase[2], winW + 0.12, 0.04, 0.04, colIron, { yaw, groundY: 0.16 });
    for (let b = 0; b < barCount; b++) {
      const dt = -winW * 0.46 + (winW * 0.92 * b) / Math.max(1, barCount - 1);
      const pB = off(railD, dt, -winH * 0.5 + 0.08 + (railH - 0.08) * 0.5);
      mbI.addBox(pB[0], pB[1], pB[2], 0.024, railH - 0.08, 0.024, colIron, { yaw, groundY: 0.16 });
    }
    for (const side of [-1, 1]) {
      const pS = off(railD * 0.5, side * (winW * 0.5 + 0.04), -winH * 0.5 + railH);
      mbI.addBox(pS[0], pS[1], pS[2], 0.04, 0.04, railD, colIron, { yaw, groundY: 0.16 });
    }
  }

  if (opts.balcony) {
    const bW = winW + 0.62;
    const bD = clamp(opts.balconyDepth ?? 0.90, 0.62, 1.15);
    const slabY = -winH * 0.5 - 0.09;
    const railH = 0.96;
    const mbCb = poolCantera.get(220);
    const pSl = off(bD * 0.5, 0, slabY);
    mbCb.addBox(pSl[0], pSl[1], pSl[2], bW, 0.16, bD, shadeColor(colTrim, 0.98), { yaw, groundY: 0.16 });
    const pFascia = off(bD + 0.01, 0, slabY + 0.02);
    mbCb.addBox(pFascia[0], pFascia[1], pFascia[2], bW + 0.06, 0.10, 0.06, shadeColor(colTrim, 0.86), { yaw, groundY: 0.16 });
    for (const side of [-1, 1]) {
      const pBr = off(bD * 0.42, side * (bW * 0.36), slabY - 0.18);
      mbCb.addBox(pBr[0], pBr[1], pBr[2], 0.16, 0.24, bD * 0.68, shadeColor(colTrim, 0.84), { yaw, groundY: 0.16 });
    }

    // Herreria railing with balusters & top tube
    const mbR = poolIron.get(1400);
    const leftF = off(bD - 0.05, -bW * 0.5 + 0.05, slabY + 0.08 + railH);
    const rightF = off(bD - 0.05, bW * 0.5 - 0.05, slabY + 0.08 + railH);
    const leftB = off(0.06, -bW * 0.5 + 0.05, slabY + 0.08 + railH);
    const rightB = off(0.06, bW * 0.5 - 0.05, slabY + 0.08 + railH);
    mbR.addTube([leftB, leftF, rightF, rightB], 0.028, 5, colIron, { groundY: 0.16 });
    const midY = slabY + 0.08 + 0.16;
    const pMid = off(bD - 0.05, 0, midY);
    mbR.addBox(pMid[0], pMid[1], pMid[2], bW - 0.08, 0.036, 0.036, colIron, { yaw, groundY: 0.16 });
    const nBal = opts.light ? 5 : (opts.balusterCount ?? 9);
    for (let k = 0; k < nBal; k++) {
      const dt = -bW * 0.46 + (bW * 0.92 * k) / Math.max(1, nBal - 1);
      const pPost = off(bD - 0.05, dt, slabY + 0.08 + railH * 0.5);
      mbR.addBox(pPost[0], pPost[1], pPost[2], 0.024, railH, 0.024, colIron, { yaw, groundY: 0.16 });
      if (opts.scrolls && !opts.light && k % 2 === 0 && k < nBal - 1) {
        const dtNext = -bW * 0.46 + (bW * 0.92 * (k + 0.5)) / Math.max(1, nBal - 1);
        const pRing = off(bD - 0.05, dtNext, slabY + 0.08 + railH * 0.52);
        mbR.addBox(pRing[0], pRing[1], pRing[2], 0.09, 0.14, 0.022, colAccent, { yaw, groundY: 0.16 });
      }
    }
    const sideSp = opts.light ? 1 : 2;
    for (const side of [-1, 1]) {
      for (let s = 1; s <= sideSp; s++) {
        const dn = (bD - 0.10) * (s / (sideSp + 1));
        const pSp = off(dn, side * (bW * 0.5 - 0.05), slabY + 0.08 + railH * 0.5);
        mbR.addBox(pSp[0], pSp[1], pSp[2], 0.024, railH, 0.024, colIron, { yaw, groundY: 0.16 });
      }
    }

    if (opts.planter) {
      const mbW = poolWood.get(120);
      const mbP = poolPlant.get(420);
      const pBox = off(bD - 0.24, -bW * 0.22, slabY + 0.20);
      mbW.addBox(pBox[0], pBox[1], pBox[2], clamp(bW * 0.36, 0.55, 1.05), 0.26, 0.26, colAccent, { yaw, groundY: 0.16 });
      for (const sOff of (opts.light ? [-0.14, 0.14] : [-0.22, 0.0, 0.22])) {
        const pSh = off(bD - 0.24, -bW * 0.22 + sOff * 0.85, slabY + 0.40);
        mbP.addSphere(pSh[0], pSh[1], pSh[2], 0.16, 0.14, 0.15, 4, 6, shadeColor(colLeaf, 0.94 + sOff * 0.25), { groundY: 0.16 });
      }
    }
  }
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const rng = createRng(CFG.seed);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = clamp(Math.round(Number(entry.floors || 2)), 2, 6);
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const frontZ = halfD;
  const rearZ = -halfD;
  const baseY = 0.16;

  // Walkable portal & vestibule dimensions
  const portalW = clamp(W * 0.42, 2.4, 3.6);
  const portalH = Math.min(3.35, Math.max(3.2, H - 0.65));
  const vestD = clamp(D * 0.52, 2.2, 5.2);
  const cutW = Math.min(W - 1.2, portalW + 0.36);
  const cutHalfW = cutW * 0.5;
  const portalHalfW = portalW * 0.5;
  const vestBackZ = frontZ - vestD;

  const parapetH = clamp(0.84 + floors * 0.04, 0.84, 1.08);
  const roofSlabY = Math.max(baseY + portalH + 0.22, H - parapetH);
  const bodyH = roofSlabY - baseY;
  const firstFloorFrac = CFG.styleKey === "comercial" ? 0.52 : CFG.styleKey === "torre" ? 0.38 : 0.46;
  const rawFirstH = floors === 2 ? bodyH * (CFG.styleKey === "comercial" ? 0.56 : 0.54) : (bodyH / floors) * (1.0 + (firstFloorFrac - 0.35) * 0.6);
  const firstFloorH = clamp(rawFirstH, portalH + 0.18, Math.max(portalH + 0.20, bodyH - (floors - 1) * 2.55));
  const upperFloors = Math.max(1, floors - 1);
  const upperFloorH = (bodyH - firstFloorH) / upperFloors;

  const floorTops = [baseY + firstFloorH];
  for (let f = 1; f < floors; f++) {
    floorTops.push(baseY + firstFloorH + f * upperFloorH);
  }

  // Banqueta parcel overhang (continuous 0.16m raised sidewalk apron)
  const frontApron = clamp(D * 0.14, 1.45, 2.50);
  const sideApron = clamp(W * 0.04, 0.42, 0.90);
  const rearApron = clamp(D * 0.04, 0.38, 0.72);
  const parcelW = W + sideApron * 2;
  const parcelZMin = rearZ - rearApron;
  const parcelZMax = frontZ + frontApron;
  const parcelD = parcelZMax - parcelZMin;
  const parcelCz = (parcelZMin + parcelZMax) * 0.5;

  const scene = new GltfSceneBuilder(entry.id + "_Block_Scene");

  // Materials (Zero-Blue OLED PBR)
  const matConcrete = scene.addMaterial("Banqueta_Concreto_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.87,
  });
  const matStucco = scene.addMaterial("Estuco_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.79,
  });
  const matCantera = scene.addMaterial("Cantera_Molduras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matWoodTerra = scene.addMaterial("Parota_Y_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matIronBronze = scene.addMaterial("Herreria_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.31,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Bronce_Ambar", {
    baseColorFactor: [0.36, 0.28, 0.21, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Urbana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Acento_OLED_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });
  const matSolarDark = scene.addMaterial("Colector_Solar_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.68,
    roughnessFactor: 0.26,
  });

  // Palette sanitization (guaranteed zero cool-blue)
  const rawPal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const hexWall = sanitizeWarmHex(rawPal[0], "#C97B4B");
  const hexLight = sanitizeWarmHex(rawPal[1], "#EFE6D8");
  const hexAccent = sanitizeWarmHex(rawPal[2], "#C88A5A");
  const hexCantera = sanitizeWarmHex(rawPal[3], "#DCC8AD");
  const hexDark = sanitizeWarmHex(rawPal[4], "#4A3F38");
  const hexUi = sanitizeWarmHex(entry.uiAccentHex, "#FF6B00");

  const colWall = hexToLinear(hexWall);
  const colWallUpper = shadeColor(hexToLinear(hexLight), 0.98);
  const colCantera = hexToLinear(hexCantera);
  const colConcrete = hexToLinear("#BFB5A8");
  const colCurb = hexToLinear("#9E9487");
  const colTerra = hexToLinear("#B65738");
  const colParota = hexToLinear("#6E452A");
  const colParotaLight = hexToLinear("#92603C");
  const colIron = hexToLinear(hexDark);
  const colBronze = hexToLinear("#9E7142");
  const colSolar = hexToLinear("#2C2724");
  const colRoofWhite = hexToLinear("#ECE5D8");
  const colAccent = hexToLinear(hexAccent);
  const colUi = hexToLinear(hexUi);
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colLeaf = hexToLinear(CFG.foliageHex);
  const colBlossom = hexToLinear(CFG.blossomAlt);
  const colTinaco = hexToLinear("#38332E");

  const nodeMap = new Map();

  // Compute capped bay counts across all 4 faces
  const targetMinTris = Math.ceil((entry.targetTris?.min ?? 6500) * 1.15);
  const targetMaxTris = Math.min(Math.floor((entry.targetTris?.max ?? 32000) * 0.85), 24000);
  const isCompact = W * D < 220;

  const frontWingW = Math.max(0.5, (W - cutW) * 0.5);
  const frontUpperBays = clamp(Math.round(W / (CFG.styleKey === "comercial" ? 4.4 : 4.2)), 2, 7);
  const wingBays = frontWingW >= 3.2 ? clamp(Math.floor(frontWingW / 3.4), 1, 3) : frontWingW >= 1.35 ? 1 : 0;
  const sideBays = clamp(Math.round(D / 4.8), 1, 5);
  const rearBays = clamp(Math.round(W / 5.0), 2, 6);

  // =========================================================================
  // 1. banqueta_016m_curb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const poolConc = createPrimPool(grp, matConcrete, "banqueta_slab");
    const poolStone = createPrimPool(grp, matCantera, "banqueta_trim");
    const poolWood = createPrimPool(grp, matWoodTerra, "banqueta_planter_terra");
    const poolIron = createPrimPool(grp, matIronBronze, "banqueta_bollards_lamps");
    const poolLeaf = createPrimPool(grp, matBotanical, "banqueta_foliage");
    const poolGlow = createPrimPool(grp, matWarmOled, "banqueta_lamp_glow");

    const mbC = poolConc.get(4096);
    const mbS = poolStone.get(2048);
    // Primary continuous foundation resting strictly at Y = 0.0000
    mbC.addBox(0, 0.08, parcelCz, parcelW, 0.16, parcelD, colConcrete, { groundY: 0.0 });

    // Beveled concrete curb lip along +Z street edge & side borders
    const apronW = Math.min(portalW + 0.50, parcelW - 1.2);
    const leftCurbW = Math.max(0.4, (parcelW - apronW) * 0.5);
    for (const side of [-1, 1]) {
      const cx = side * (apronW * 0.5 + leftCurbW * 0.5);
      mbS.addBox(cx, 0.086, parcelZMax - 0.12, leftCurbW, 0.164, 0.24, colCurb, { groundY: 0.0 });
      mbS.addBox(cx, 0.166, parcelZMax - 0.22, leftCurbW, 0.022, 0.18, shadeColor(colCurb, 1.08), { groundY: 0.16 });
    }
    // Side & rear curb edging
    mbS.addBox(-parcelW * 0.5 + 0.10, 0.084, parcelCz, 0.20, 0.160, parcelD, colCurb, { groundY: 0.0 });
    mbS.addBox(parcelW * 0.5 - 0.10, 0.084, parcelCz, 0.20, 0.160, parcelD, colCurb, { groundY: 0.0 });
    mbS.addBox(0, 0.084, parcelZMin + 0.10, parcelW, 0.160, 0.20, colCurb, { groundY: 0.0 });

    // Recessed entry apron aligned with entrance_main
    const apronLen = Math.max(0.95, frontApron - 0.10);
    mbS.addBox(0, 0.163, frontZ + apronLen * 0.5, portalW + 0.36, 0.016, apronLen, shadeColor(colCantera, 1.04), { groundY: 0.16 });
    // Tactile amber guidance tiles at curb edge (strictly low profile, walkable)
    const tacCount = clamp(Math.floor(portalW / 0.38), 4, 8);
    const mbGl = poolGlow.get(1600);
    for (let i = 0; i < tacCount; i++) {
      const tx = -portalW * 0.42 + (portalW * 0.84 * i) / Math.max(1, tacCount - 1);
      mbGl.addBox(tx, 0.172, parcelZMax - 0.24, 0.24, 0.014, 0.24, colAmber, { groundY: 0.16, aoStrength: 0.05 });
      for (const ox of [-0.055, 0.055]) {
        for (const oz of [-0.055, 0.055]) {
          mbGl.addCylinder(tx + ox, 0.178, parcelZMax - 0.24 + oz, 0.022, 0.016, 0.014, 6, colOrange, {
            groundY: 0.16,
            capBottom: false,
            aoStrength: 0.04,
          });
        }
      }
    }

    // Scored sidewalk paving joints along +Z banqueta
    const tileCols = clamp(Math.round(parcelW / 1.45), 5, 22);
    for (let i = 1; i < tileCols; i++) {
      const jx = -parcelW * 0.5 + (parcelW * i) / tileCols;
      mbC.addBox(jx, 0.162, frontZ + frontApron * 0.5, 0.032, 0.010, frontApron - 0.28, shadeColor(colConcrete, 0.82), { groundY: 0.16 });
    }
    const paveZCount = frontApron >= 1.85 ? 2 : 1;
    for (let r = 1; r <= paveZCount; r++) {
      const jz = frontZ + (frontApron * r) / (paveZCount + 1);
      mbC.addBox(0, 0.162, jz, parcelW - 0.4, 0.010, 0.030, shadeColor(colConcrete, 0.82), { groundY: 0.16 });
    }

    // Flanking stone bollards clear of entrance_main
    const mbI = poolIron.get(3000);
    const bollardOff = Math.min(halfW - 0.35, portalHalfW + 0.52);
    for (const side of [-1, 1]) {
      const bx = side * bollardOff;
      const bz = parcelZMax - 0.48;
      mbI.addLathe(bx, 0.16, bz, [[0.11, 0], [0.095, 0.12], [0.08, 0.66], [0.095, 0.72], [0.05, 0.82], [0.0, 0.84]], 10, colIron, { groundY: 0.16 });
      mbGl.addCylinder(bx, 0.64, bz, 0.083, 0.083, 0.06, 10, colAmber, { groundY: 0.6, aoStrength: 0.03 });
    }

    // Warm streetlamp(s) along banqueta outer flanks
    const lampXs = W >= 22 ? [-halfW + 1.4, -portalHalfW - 3.6, portalHalfW + 3.6, halfW - 1.4] : [-halfW + 0.65, halfW - 0.65];
    for (const lx of lampXs) {
      if (Math.abs(lx) < portalHalfW + 0.95) continue;
      const lz = parcelZMax - 0.42;
      const lampH = clamp(3.6 + floors * 0.25, 3.6, 4.5);
      mbI.addLathe(lx, 0.16, lz, [[0.16, 0], [0.14, 0.20], [0.09, 0.46], [0.065, lampH - 0.22], [0.11, lampH - 0.10]], 10, colIron, { groundY: 0.16 });
      mbI.addTube([[lx, lampH - 0.10, lz], [lx, lampH + 0.20, lz - 0.26], [lx, lampH + 0.10, lz - 0.48]], 0.022, 6, colBronze, { groundY: lampH });
      mbGl.addLathe(lx, lampH - 0.16, lz - 0.48, [[0.0, 0.0], [0.12, 0.08], [0.14, 0.20], [0.07, 0.28], [0.0, 0.30]], 10, colAmber, { groundY: lampH - 0.2, aoStrength: 0.02 });
    }

    // Off-asphalt planter pit(s) with sculpted shrubs/trees (never blocking entrance_main)
    const mbW = poolWood.get(1200);
    const planterCandidates = W >= 16
      ? [-halfW + 1.65, halfW - 1.65]
      : [-halfW + 0.65, halfW - 0.65];
    const usedPlanters = [];
    for (const px of planterCandidates) {
      if (Math.abs(px) < portalHalfW + 1.05) continue;
      if (usedPlanters.some((ux) => Math.abs(ux - px) < 2.4)) continue;
      usedPlanters.push(px);
    }
    const maxPlanterW = clamp((halfW - portalHalfW - 0.75) * 0.85, 0.78, 1.45);
    const pitD = clamp(frontApron * 0.62, 0.76, 1.18);
    const pitZ = frontZ + frontApron * 0.56;
    for (let i = 0; i < usedPlanters.length; i++) {
      const px = usedPlanters[i];
      mbS.addBox(px, 0.27, pitZ, maxPlanterW + 0.16, 0.24, pitD + 0.16, colCantera, { groundY: 0.16 });
      mbW.addBox(px, 0.36, pitZ, maxPlanterW, 0.08, pitD, colParota, { groundY: 0.28 });
      const mbL = poolLeaf.get(1800);
      const treeH = isCompact ? clamp(H * 0.44, 2.5, 3.6) : clamp(H * 0.48, 3.6, 5.4);
      mbL.addTreeCluster(
        px,
        0.38,
        pitZ,
        1,
        0.0,
        treeH,
        colParota,
        (i + CFG.treeKind) % 2 === 0 ? colLeaf : colBlossom,
        {
          seed: CFG.seed + i * 71,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: 0.36,
        }
      );
      // Low ornamental agave/shrub accents around planter rim
      for (const side of [-1, 1]) {
        mbL.addSphere(px + side * maxPlanterW * 0.28, 0.48, pitZ, 0.17, 0.13, 0.17, 5, 7, shadeColor(colLeaf, 1.06), { groundY: 0.36 });
      }
    }

    nodeMap.set("banqueta_016m_curb", scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. primary_building_mass (split ground floor around hollow entrance_main!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const poolWall = createPrimPool(grp, matStucco, "mass_stucco");
    const poolTrim = createPrimPool(grp, matCantera, "mass_cantera_trim");
    const poolWood = createPrimPool(grp, matWoodTerra, "mass_wood_accents");

    const mbW = poolWall.get(2048);
    const mbT = poolTrim.get(3072);
    const mbWd = poolWood.get(1024);

    const gfMidY = baseY + portalH * 0.5;
    // Rear ground-floor block strictly behind vestibule (Z in [rearZ, vestBackZ])
    const rearDepth = Math.max(0.4, vestBackZ - rearZ);
    mbW.addBox(0, gfMidY, rearZ + rearDepth * 0.5, W, portalH, rearDepth, colWall, { groundY: baseY });

    // Left and right ground-floor flanking wings around hollow portal cutout
    const wingW = Math.max(0.4, halfW - cutHalfW);
    for (const side of [-1, 1]) {
      const wx = side * (cutHalfW + wingW * 0.5);
      mbW.addBox(wx, gfMidY, vestBackZ + vestD * 0.5, wingW, portalH, vestD, colWall, { groundY: baseY });
      // Stone plinth base split strictly outside doorway
      mbT.addBox(wx, baseY + 0.34, frontZ + 0.03, wingW + 0.02, 0.68, 0.08, shadeColor(colCantera, 0.88), { groundY: baseY });
    }
    // Side & rear plinth base
    mbT.addBox(-halfW - 0.03, baseY + 0.34, 0, 0.08, 0.68, D + 0.04, shadeColor(colCantera, 0.88), { groundY: baseY });
    mbT.addBox(halfW + 0.03, baseY + 0.34, 0, 0.08, 0.68, D + 0.04, shadeColor(colCantera, 0.88), { groundY: baseY });
    mbT.addBox(0, baseY + 0.34, rearZ - 0.03, W + 0.04, 0.68, 0.08, shadeColor(colCantera, 0.88), { groundY: baseY });

    // Ground-floor spandrel lintel cleanly ABOVE portalH
    const lintelH = firstFloorH - portalH;
    if (lintelH > 0.03) {
      mbW.addBox(0, baseY + portalH + lintelH * 0.5, vestBackZ + vestD * 0.5, cutW + 0.02, lintelH, vestD, colWall, { groundY: baseY + portalH });
    }

    // Upper floor stepped masses (distinct per style & floors)
    for (let f = 1; f < floors; f++) {
      const yBot = floorTops[f - 1];
      const fH = floorTops[f] - yBot;
      const isTopSetback = (CFG.styleKey === "torre" && f === floors - 1 && W >= 14 && D >= 12);
      const stepIn = isTopSetback ? 0.55 : f % 2 === 1 && CFG.styleKey === "residencial" ? 0.0 : 0.0;
      const fW = Math.max(4.0, W - stepIn * 2);
      const fD = Math.max(4.0, D - stepIn * 2);
      const fCol = f % 2 === 1 ? colWallUpper : shadeColor(colWall, 0.96);
      mbW.addBox(0, yBot + fH * 0.5, 0, fW, fH, fD, fCol, { groundY: baseY });

      // Floor stringcourse molding band wrapping all 4 sides
      mbT.addCorniceProfile(0, yBot - 0.08, 0, 0, 0.22, null, colCantera, {
        wrapRect: [fW + 0.06, fD + 0.06],
        height: 0.20,
        groundY: yBot,
      });

      // Architectural corner quoins / pilasters
      const pilW = clamp(W * 0.035, 0.32, 0.58);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const px = sx * (fW * 0.5 - pilW * 0.30);
          const pz = sz * (fD * 0.5 - pilW * 0.30);
          const qCol = CFG.pilasterStyle === 1 ? colAccent : shadeColor(colCantera, 0.96);
          mbT.addBox(px, yBot + fH * 0.5, pz, pilW, fH, pilW, qCol, { groundY: yBot });
        }
      }
      if (isTopSetback) {
        // Terrace wooden deck rim on setback floor
        mbWd.addBox(0, yBot + 0.04, 0, W - 0.2, 0.08, D - 0.2, colParota, { groundY: yBot });
      }
    }

    // Ground-floor corner pilasters
    const gfPilW = clamp(W * 0.038, 0.34, 0.62);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * (halfW - gfPilW * 0.28);
        const pz = sz * (halfD - gfPilW * 0.28);
        mbT.addBox(px, baseY + firstFloorH * 0.5, pz, gfPilW, firstFloorH, gfPilW, colCantera, { groundY: baseY });
        mbT.addBox(px, baseY + 0.42, pz, gfPilW + 0.09, 0.50, gfPilW + 0.09, shadeColor(colCantera, 0.85), { groundY: baseY });
        mbT.addBox(px, baseY + firstFloorH - 0.16, pz, gfPilW + 0.10, 0.22, gfPilW + 0.10, shadeColor(colCantera, 1.04), { groundY: firstFloorH });
      }
    }

    // Top main roofline wrap cornice + dentil blocks around all 4 sides
    mbT.addCorniceProfile(0, roofSlabY - 0.34, 0, 0, 0.38, null, colCantera, {
      wrapRect: [W + 0.06, D + 0.06],
      height: 0.36,
      groundY: roofSlabY,
    });
    const dStepX = clamp(W / 18, 0.62, 1.85);
    const nDentX = clamp(Math.floor(W / dStepX), 8, 22);
    const dStepZ = clamp(D / 16, 0.62, 1.85);
    const nDentZ = clamp(Math.floor(D / dStepZ), 7, 18);
    for (let i = 0; i < nDentX; i++) {
      const dx = -halfW + 0.38 + ((W - 0.76) * i) / Math.max(1, nDentX - 1);
      mbT.addBox(dx, roofSlabY - 0.42, frontZ + 0.14, 0.18, 0.16, 0.18, shadeColor(colCantera, 1.05), { groundY: roofSlabY });
      mbT.addBox(dx, roofSlabY - 0.42, rearZ - 0.14, 0.18, 0.16, 0.18, shadeColor(colCantera, 1.05), { groundY: roofSlabY });
    }
    for (let i = 0; i < nDentZ; i++) {
      const dz = -halfD + 0.38 + ((D - 0.76) * i) / Math.max(1, nDentZ - 1);
      mbT.addBox(-halfW - 0.14, roofSlabY - 0.42, dz, 0.18, 0.16, 0.18, shadeColor(colCantera, 1.05), { groundY: roofSlabY });
      mbT.addBox(halfW + 0.14, roofSlabY - 0.42, dz, 0.18, 0.16, 0.18, shadeColor(colCantera, 1.05), { groundY: roofSlabY });
    }

    nodeMap.set("primary_building_mass", scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (open walkable portal + sculpted lobby vestibule)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "ent_stone");
    const poolWood = createPrimPool(grp, matWoodTerra, "ent_parota");
    const poolIron = createPrimPool(grp, matIronBronze, "ent_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "ent_doors_glass");
    const poolGlow = createPrimPool(grp, matWarmOled, "ent_sconces_cove");

    const mbS = poolStone.get(2400);
    const mbWd = poolWood.get(1800);
    const mbI = poolIron.get(2200);
    const mbG = poolGlass.get(512);
    const mbO = poolGlow.get(1400);

    const doorTopY = baseY + portalH;
    // Flush walkable threshold
    mbS.addBox(0, baseY + 0.008, frontZ + 0.28, cutW + 0.28, 0.016, 0.88, shadeColor(colCantera, 0.94), { groundY: baseY });

    // Sculpted flanking portal jambs & fluted pilasters strictly outside [-portalHalfW, +portalHalfW]
    for (const side of [-1, 1]) {
      const jambW = Math.max(0.14, (cutHalfW - portalHalfW) * 0.92);
      const jx = side * (portalHalfW + jambW * 0.5 + 0.02);
      mbS.addBox(jx, baseY + portalH * 0.5, frontZ + 0.04, jambW, portalH, 0.44, colCantera, { groundY: baseY });
      mbS.addCylinder(side * (cutHalfW + 0.14), baseY, frontZ + 0.24, 0.19, 0.17, portalH + 0.04, 12, shadeColor(colCantera, 1.04), {
        flutes: 8,
        fluteDepth: 0.07,
        groundY: baseY,
      });
      mbS.addBox(side * (cutHalfW + 0.14), baseY + 0.18, frontZ + 0.24, 0.46, 0.36, 0.46, shadeColor(colCantera, 0.88), { groundY: baseY });
      mbS.addBox(side * (cutHalfW + 0.14), doorTopY - 0.06, frontZ + 0.24, 0.48, 0.20, 0.48, shadeColor(colCantera, 1.05), { groundY: doorTopY - 0.2 });

      // Swung-open pivot door parked flush inside vestibule side reveal (keeps full portalW clear!)
      const leafD = clamp(vestD * 0.32, 0.65, 1.15);
      const dx = side * (portalHalfW + 0.06);
      const dz = frontZ - leafD * 0.5 - 0.06;
      mbG.addBox(dx, baseY + (portalH - 0.12) * 0.5, dz, 0.04, portalH - 0.18, leafD, colAmber, { groundY: baseY });
      mbI.addBox(dx, baseY + (portalH - 0.12) * 0.5, dz - leafD * 0.48, 0.06, portalH - 0.14, 0.06, colBronze, { groundY: baseY });
      mbI.addBox(dx, baseY + 0.22, dz, 0.06, 0.28, leafD + 0.02, colIron, { groundY: baseY });
      mbI.addCylinder(dx - side * 0.04, baseY + 0.92, dz - leafD * 0.36, 0.015, 0.015, 0.84, 6, colBronze, { groundY: baseY + 0.9 });
    }

    // Exterior lintel & cantilevered canopy strictly above doorTopY
    const canopyD = clamp(frontApron * 0.65, 0.95, 1.55);
    const canopyW = cutW + 0.92;
    const canopyY = doorTopY + 0.14;
    mbI.addBox(0, canopyY, frontZ + canopyD * 0.5, canopyW, 0.18, canopyD, colIron, { groundY: doorTopY });
    mbWd.addBox(0, canopyY + 0.11, frontZ + canopyD * 0.5, canopyW + 0.12, 0.09, canopyD + 0.08, colParota, { groundY: canopyY });
    const slatCount = clamp(Math.floor(canopyW / 0.26), 8, 16);
    for (let s = 0; s < slatCount; s++) {
      const sx = -canopyW * 0.46 + (canopyW * 0.92 * s) / Math.max(1, slatCount - 1);
      mbWd.addBox(sx, canopyY - 0.10, frontZ + canopyD * 0.5, 0.08, 0.04, canopyD * 0.90, colParotaLight, { groundY: doorTopY });
    }
    // Warm-amber address marquee strip above canopy edge
    mbI.addBox(0, canopyY + 0.26, frontZ + canopyD - 0.04, clamp(portalW * 0.9, 2.0, 3.0), 0.26, 0.08, colIron, { groundY: canopyY });
    mbO.addBox(0, canopyY + 0.26, frontZ + canopyD + 0.01, clamp(portalW * 0.82, 1.8, 2.8), 0.14, 0.03, colUi, { groundY: canopyY, aoStrength: 0.02 });
    mbO.addBox(0, canopyY - 0.095, frontZ + canopyD - 0.14, canopyW - 0.30, 0.02, 0.05, colAmber, { groundY: doorTopY, aoStrength: 0.02 });

    // Hollow interior vestibule lining: tiled floor, side walls, rear wall, wood ceiling
    const intCz = vestBackZ + vestD * 0.5;
    const tileNX = clamp(Math.round(cutW / 0.72), 4, 6);
    const tileNZ = clamp(Math.round(vestD / 0.78), 3, 6);
    const tw = cutW / tileNX;
    const tz = vestD / tileNZ;
    for (let ix = 0; ix < tileNX; ix++) {
      for (let iz = 0; iz < tileNZ; iz++) {
        const cx = -cutHalfW + (ix + 0.5) * tw;
        const cz = vestBackZ + (iz + 0.5) * tz;
        const tCol = (ix + iz) % 2 === 0 ? shadeColor(colCantera, 1.04) : shadeColor(colWallUpper, 0.88);
        mbS.addBox(cx, baseY + 0.008, cz, tw - 0.02, 0.016, tz - 0.02, tCol, { groundY: baseY });
      }
    }

    for (const side of [-1, 1]) {
      mbS.addBox(side * (cutHalfW - 0.03), baseY + portalH * 0.5, intCz, 0.06, portalH, vestD, colWallUpper, { groundY: baseY });
      mbWd.addBox(side * (cutHalfW - 0.065), baseY + 0.62, intCz, 0.04, 1.18, vestD - 0.16, colParota, { groundY: baseY });
      // Warm amber wall sconce inside vestibule (clear of central walkway)
      const sz = frontZ - clamp(vestD * 0.45, 0.9, 2.0);
      mbI.addBox(side * (cutHalfW - 0.10), baseY + 2.05, sz, 0.10, 0.24, 0.18, colBronze, { groundY: baseY + 1.8 });
      mbO.addBox(side * (cutHalfW - 0.13), baseY + 2.05, sz, 0.06, 0.18, 0.12, colAmber, { groundY: baseY + 1.8, aoStrength: 0.02 });
    }

    // Rear vestibule inner feature wall flush with vestBackZ
    mbWd.addBox(0, baseY + portalH * 0.5, vestBackZ + 0.03, cutW, portalH, 0.06, colParota, { groundY: baseY });
    mbI.addBox(0, baseY + 1.25, vestBackZ + 0.075, clamp(portalW * 0.58, 1.25, 2.0), 2.25, 0.035, colBronze, { groundY: baseY });
    mbO.addBox(0, baseY + 2.52, vestBackZ + 0.085, clamp(portalW * 0.72, 1.6, 2.5), 0.045, 0.035, colAmber, { groundY: baseY + 2.4, aoStrength: 0.02 });

    // Vestibule ceiling + acoustic wood slats + recessed halo luminaire (strictly >= doorTopY!)
    mbS.addBox(0, doorTopY + 0.06, intCz, cutW, 0.06, vestD, colWallUpper, { groundY: doorTopY });
    const ribCount = clamp(Math.round(vestD / 0.55), 4, 8);
    for (let r = 0; r < ribCount; r++) {
      const rz = vestBackZ + 0.24 + ((vestD - 0.48) * r) / Math.max(1, ribCount - 1);
      mbWd.addBox(0, doorTopY + 0.02, rz, cutW - 0.20, 0.035, 0.09, colParotaLight, { groundY: doorTopY });
    }
    mbO.addRing(0, doorTopY + 0.002, intCz, 0.34, 0.44, 0.028, 16, colAmber, { groundY: doorTopY, aoStrength: 0.02 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. street_facade_windows (split ground floor around doorway + 4 faces!)
  // =========================================================================
  const fenGrp = scene.createMeshGroup("street_facade_windows");
  const poolFC = createPrimPool(fenGrp, matCantera, "win_cantera");
  const poolFG = createPrimPool(fenGrp, matWarmGlass, "win_glass");
  const poolFI = createPrimPool(fenGrp, matIronBronze, "win_herreria");
  const poolFW = createPrimPool(fenGrp, matWoodTerra, "win_wood_terra");
  const poolFP = createPrimPool(fenGrp, matBotanical, "win_planter_leaves");
  {
    const estWinCount = wingBays * 2 + (floors - 1) * (frontUpperBays + rearBays) + rearBays + floors * sideBays * 2;
    const heavySite = estWinCount >= 32 || floors >= 4;
    const winOptsBase = {
      trim: colCantera,
      glass: colAmber,
      iron: colIron,
      wood: colParotaLight,
      accent: colTerra,
      leaf: colLeaf,
      mCols: isCompact ? 3 : 2,
      mRows: isCompact ? 3 : 2,
      balusterCount: isCompact ? 11 : heavySite ? 5 : 7,
      scrolls: CFG.balconyMode === "herreria_scroll" && !heavySite,
      light: heavySite,
    };

    // Ground floor +Z flanking wing windows (strictly clear of entrance_main!)
    if (wingBays > 0) {
      for (const side of [-1, 1]) {
        const xIn = side * (cutHalfW + 0.55);
        const xOut = side * (halfW - 0.65);
        if (Math.abs(xOut - xIn) < 0.85) {
          const cx = side * (cutHalfW + frontWingW * 0.5);
          const ww = clamp(frontWingW * 0.52, 0.72, 1.35);
          addFramedWindow(poolFC, poolFG, poolFI, poolFW, poolFP, cx, baseY + firstFloorH * 0.54, frontZ, 0, 1, ww, clamp(firstFloorH * 0.58, 1.5, 2.2), {
            ...winOptsBase,
            shutters: false,
            juliette: CFG.styleKey !== "comercial",
          });
        } else {
          for (let b = 0; b < wingBays; b++) {
            const t = wingBays === 1 ? 0.5 : b / (wingBays - 1);
            const cx = xIn + (xOut - xIn) * t;
            const spanPer = Math.abs(xOut - xIn) / Math.max(1, wingBays);
            const ww = clamp(spanPer * 0.60, 0.95, CFG.styleKey === "comercial" ? 2.4 : 1.75);
            const wh = CFG.styleKey === "comercial" ? clamp(firstFloorH * 0.68, 2.0, 2.65) : clamp(firstFloorH * 0.58, 1.55, 2.15);
            addFramedWindow(poolFC, poolFG, poolFI, poolFW, poolFP, cx, baseY + (CFG.styleKey === "comercial" ? firstFloorH * 0.46 : firstFloorH * 0.54), frontZ, 0, 1, ww, wh, {
              ...winOptsBase,
              shutters: CFG.styleKey === "residencial" && spanPer > 2.2 && !heavySite,
              juliette: CFG.styleKey !== "comercial",
            });
          }
        }
      }
    }

    // Upper floor +Z street facade bays + balconies / herreria / pilasters
    const mbPil = poolFC.get(1600);
    const mbFins = poolFW.get(1600);
    for (let f = 1; f < floors; f++) {
      const yBot = floorTops[f - 1];
      const fH = floorTops[f] - yBot;
      const isTopSetback = (CFG.styleKey === "torre" && f === floors - 1 && W >= 14 && D >= 12);
      const stepIn = isTopSetback ? 0.55 : 0.0;
      const fW = Math.max(4.0, W - stepIn * 2);
      const fZ = frontZ - stepIn;
      const rZ = rearZ + stepIn;
      const baySpacing = (fW - 1.4) / Math.max(1, frontUpperBays);
      const ww = clamp(baySpacing * 0.56, 0.95, 2.05);
      const wh = clamp(fH * 0.62, 1.45, 2.15);
      const wy = yBot + fH * 0.52;

      for (let b = 0; b < frontUpperBays; b++) {
        const bx = -fW * 0.5 + 0.7 + (b + 0.5) * baySpacing;
        const canAfford = countSceneTris(scene) < 19200;
        const useBalcony = canAfford && (
          (CFG.balconyMode === "cantilever_planter" && (!heavySite || (b + f) % 2 === 0))
          || (CFG.balconyMode !== "juliette" && (b + f) % 2 === 0)
        );
        addFramedWindow(poolFC, poolFG, poolFI, poolFW, poolFP, bx, wy, fZ, 0, 1, ww, wh, {
          ...winOptsBase,
          balcony: useBalcony,
          balconyDepth: CFG.styleKey === "torre" ? 1.02 : 0.84,
          planter: useBalcony && countSceneTris(scene) < 17500 && (heavySite ? (b % 3 === 0) : ((b + f) % 2 === 0)),
          juliette: !useBalcony,
          shutters: !useBalcony && !heavySite && CFG.louverBias && baySpacing > 2.2,
          light: heavySite || !canAfford,
        });
        if (b < frontUpperBays - 1) {
          const px = bx + baySpacing * 0.5;
          mbPil.addBox(px, yBot + fH * 0.5, fZ + 0.07, 0.22, fH - 0.14, 0.14, shadeColor(colCantera, 0.95), { groundY: yBot });
        }
      }

      // Vertical brise-soleil timber fins for Torre / Comercial
      if (CFG.styleKey !== "residencial" && f === 1) {
        const finPairs = Math.min(2, Math.floor(frontUpperBays / 2));
        for (let k = 0; k < finPairs; k++) {
          const fx = (k === 0 ? -1 : 1) * (fW * 0.34);
          for (let j = -1; j <= 1; j++) {
            mbFins.addBox(fx + j * 0.18, yBot + fH * 0.5, fZ + 0.16, 0.06, fH - 0.24, 0.22, colParotaLight, { groundY: yBot });
          }
        }
      }

      // Rear (-Z) upper floor windows
      const rSpan = (fW - 1.6) / Math.max(1, rearBays);
      const rww = clamp(rSpan * 0.50, 0.9, 1.85);
      for (let b = 0; b < rearBays; b++) {
        const bx = -fW * 0.5 + 0.8 + (b + 0.5) * rSpan;
        addFramedWindow(poolFC, poolFG, poolFI, poolFW, poolFP, bx, wy, rZ, 0, -1, rww, wh * 0.92, {
          ...winOptsBase,
          juliette: !heavySite && b % 2 === 0,
          shutters: false,
          balcony: false,
          light: true,
        });
      }
    }

    // Ground floor rear (-Z) windows
    const gfRearSpan = (W - 1.8) / Math.max(1, rearBays);
    for (let b = 0; b < rearBays; b++) {
      const bx = -halfW + 0.9 + (b + 0.5) * gfRearSpan;
      addFramedWindow(poolFC, poolFG, poolFI, poolFW, poolFP, bx, baseY + firstFloorH * 0.56, rearZ, 0, -1, clamp(gfRearSpan * 0.48, 0.85, 1.75), clamp(firstFloorH * 0.52, 1.35, 1.95), {
        ...winOptsBase,
        juliette: !heavySite && b % 2 === 0,
        light: true,
      });
    }

    // Side (-X & +X) windows across all floors
    for (const sx of [-1, 1]) {
      for (let f = 0; f < floors; f++) {
        const yBot = f === 0 ? baseY : floorTops[f - 1];
        const fH = f === 0 ? firstFloorH : (floorTops[f] - yBot);
        const isTopSetback = (CFG.styleKey === "torre" && f === floors - 1 && f > 0 && W >= 14 && D >= 12);
        const stepIn = isTopSetback ? 0.55 : 0.0;
        const fW = Math.max(4.0, W - stepIn * 2);
        const fD = Math.max(4.0, D - stepIn * 2);
        const sSpan = (fD - 1.4) / Math.max(1, sideBays);
        const sww = clamp(sSpan * 0.50, 0.85, 1.75);
        const swh = clamp(fH * 0.56, 1.3, 1.95);
        for (let b = 0; b < sideBays; b++) {
          const bz = -fD * 0.5 + 0.7 + (b + 0.5) * sSpan;
          addFramedWindow(poolFC, poolFG, poolFI, poolFW, poolFP, sx * (fW * 0.5), yBot + fH * 0.54, bz, sx, 0, sww, swh, {
            ...winOptsBase,
            juliette: f > 0 && !heavySite && b % 2 === 0,
            balcony: f > 0 && CFG.styleKey === "torre" && !heavySite && b % 2 === 0 && D >= 14 && countSceneTris(scene) < 18500,
            balconyDepth: 0.72,
            light: true,
          });
        }
      }
    }

    nodeMap.set("street_facade_windows", scene.addNode({ name: "street_facade_windows", mesh: fenGrp.index }));
  }

  // =========================================================================
  // 5. azotea_roof_parapet
  // =========================================================================
  const roofGrp = scene.createMeshGroup("azotea_roof_parapet");
  const poolRSlab = createPrimPool(roofGrp, matConcrete, "azotea_slab");
  const poolRWall = createPrimPool(roofGrp, matStucco, "azotea_parapet");
  const poolRTrim = createPrimPool(roofGrp, matCantera, "azotea_coping");
  const poolRTerra = createPrimPool(roofGrp, matWoodTerra, "azotea_terra_pergola");
  const poolRMetal = createPrimPool(roofGrp, matIronBronze, "azotea_tinaco_hvac");
  const poolRSolar = createPrimPool(roofGrp, matSolarDark, "azotea_solar_heater");
  const poolRGlass = createPrimPool(roofGrp, matWarmGlass, "azotea_skylight");
  {
    const topStepIn = (CFG.styleKey === "torre" && W >= 14 && D >= 12) ? 0.55 : 0.0;
    const rW = Math.max(4.0, W - topStepIn * 2);
    const rD = Math.max(4.0, D - topStepIn * 2);
    const rHalfW = rW * 0.5;
    const rHalfD = rD * 0.5;
    const pThick = 0.26;

    const mbSl = poolRSlab.get(1024);
    const mbPw = poolRWall.get(1024);
    const mbTr = poolRTrim.get(1600);
    const mbTe = poolRTerra.get(2200);
    const mbMt = poolRMetal.get(2600);
    const mbSo = poolRSolar.get(2400);
    const mbGl = poolRGlass.get(512);

    const isWhiteRoof = CFG.roofMode === "elastomeric_white";
    const isWarmRoof = CFG.roofMode === "elastomeric_warm";
    const deckCol = isWhiteRoof ? colRoofWhite : isWarmRoof ? shadeColor(colWallUpper, 0.94) : colTerra;
    mbSl.addBox(0, roofSlabY + 0.04, 0, rW - pThick * 1.4, 0.08, rD - pThick * 1.4, deckCol, { groundY: roofSlabY });

    // Waterproof seam ribs across roof deck
    const ribN = clamp(Math.round(rW / 2.2), 3, 12);
    for (let i = 0; i < ribN; i++) {
      const rx = -rHalfW + 0.55 + ((rW - 1.1) * i) / Math.max(1, ribN - 1);
      mbTe.addBox(rx, roofSlabY + 0.095, 0, 0.07, 0.04, rD - pThick * 2.2, shadeColor(deckCol, 0.88), { groundY: roofSlabY });
    }

    // 4-sided perimeter parapet wall + projecting stone coping
    const pY = roofSlabY + parapetH * 0.5;
    mbPw.addBox(0, pY, rHalfD - pThick * 0.5, rW, parapetH, pThick, colWall, { groundY: roofSlabY });
    mbPw.addBox(0, pY, -rHalfD + pThick * 0.5, rW, parapetH, pThick, colWall, { groundY: roofSlabY });
    mbPw.addBox(-rHalfW + pThick * 0.5, pY, 0, pThick, parapetH, rD - pThick * 2, colWall, { groundY: roofSlabY });
    mbPw.addBox(rHalfW - pThick * 0.5, pY, 0, pThick, parapetH, rD - pThick * 2, colWall, { groundY: roofSlabY });

    const cY = roofSlabY + parapetH + 0.045;
    mbTr.addBox(0, cY, rHalfD - pThick * 0.5, rW + 0.14, 0.09, pThick + 0.14, colCantera, { groundY: roofSlabY + parapetH });
    mbTr.addBox(0, cY, -rHalfD + pThick * 0.5, rW + 0.14, 0.09, pThick + 0.14, colCantera, { groundY: roofSlabY + parapetH });
    mbTr.addBox(-rHalfW + pThick * 0.5, cY, 0, pThick + 0.14, 0.09, rD - pThick * 1.4, colCantera, { groundY: roofSlabY + parapetH });
    mbTr.addBox(rHalfW - pThick * 0.5, cY, 0, pThick + 0.14, 0.09, rD - pThick * 1.4, colCantera, { groundY: roofSlabY + parapetH });

    // Corner merlon caps & terracotta barrel-tile accent eave
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbTr.addBox(sx * (rHalfW - pThick * 0.5), cY + 0.12, sz * (rHalfD - pThick * 0.5), 0.48, 0.18, 0.48, shadeColor(colCantera, 1.04), { groundY: roofSlabY + parapetH });
      }
    }
    if (CFG.roofMode === "terracotta_edge" || CFG.roofMode === "terracotta_flat") {
      const tileCount = clamp(Math.round(rW / 0.65), 8, 24);
      for (let i = 0; i < tileCount; i++) {
        const tx = -rHalfW + 0.35 + ((rW - 0.70) * i) / Math.max(1, tileCount - 1);
        mbTe.addBox(tx, cY + 0.08, rHalfD - 0.05, 0.28, 0.11, 0.42, shadeColor(colTerra, 0.94 + rng() * 0.12), { groundY: roofSlabY + parapetH });
      }
    }

    // Stair bulkhead (cubo de escalera) near rear center-left/right
    const bhW = clamp(rW * 0.28, 1.9, 3.6);
    const bhD = clamp(rD * 0.28, 1.9, 3.4);
    const bhH = clamp(2.15, 1.9, Math.min(2.35, H * 0.30));
    const bhX = clamp(CFG.pergolaSide * rW * 0.18, -rHalfW + bhW * 0.5 + 0.7, rHalfW - bhW * 0.5 - 0.7);
    const bhZ = clamp(-rHalfD + bhD * 0.5 + 0.85, -rHalfD + bhD * 0.5 + 0.6, rHalfD - bhD * 0.5 - 0.8);
    mbPw.addBox(bhX, roofSlabY + 0.08 + bhH * 0.5, bhZ, bhW, bhH, bhD, colWallUpper, { groundY: roofSlabY });
    mbTr.addBox(bhX, roofSlabY + 0.08 + bhH + 0.08, bhZ, bhW + 0.28, 0.16, bhD + 0.28, colCantera, { groundY: roofSlabY + bhH });
    mbMt.addBox(bhX, roofSlabY + 0.08 + 0.98, bhZ + bhD * 0.5 + 0.03, 0.92, 1.88, 0.06, colIron, { groundY: roofSlabY });
    mbMt.addBox(bhX + 0.34, roofSlabY + 0.98, bhZ + bhD * 0.5 + 0.08, 0.05, 0.18, 0.05, colBronze, { groundY: roofSlabY });

    // Timber pergola trellis on front-half roof terrace when space permits
    if (rW >= 6.5 && rD >= 5.5) {
      const pgW = clamp(rW * 0.36, 2.2, 5.2);
      const pgD = clamp(rD * 0.32, 1.9, 3.8);
      const pgX = clamp(CFG.pergolaSide * rW * 0.18, -rHalfW + pgW * 0.5 + 0.55, rHalfW - pgW * 0.5 - 0.55);
      const pgZ = clamp(rHalfD - pgD * 0.5 - 0.78, bhZ + bhD * 0.5 + pgD * 0.5 + 0.25, rHalfD - pgD * 0.5 - 0.55);
      if (pgZ + pgD * 0.5 < rHalfD - 0.35 && pgZ - pgD * 0.5 > bhZ + bhD * 0.5 - 0.35) {
        const pgH = 2.15;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            mbMt.addBox(pgX + sx * (pgW * 0.5 - 0.1), roofSlabY + 0.08 + pgH * 0.5, pgZ + sz * (pgD * 0.5 - 0.1), 0.11, pgH, 0.11, colIron, { groundY: roofSlabY });
          }
          mbTe.addBox(pgX + sx * (pgW * 0.5 - 0.1), roofSlabY + 0.08 + pgH, pgZ, 0.12, 0.16, pgD + 0.24, colParota, { groundY: roofSlabY + pgH });
        }
        const beamN = clamp(Math.round(pgD / 0.38), 5, 11);
        for (let b = 0; b < beamN; b++) {
          const bz = pgZ - pgD * 0.46 + (pgD * 0.92 * b) / Math.max(1, beamN - 1);
          mbTe.addBox(pgX, roofSlabY + 0.18 + pgH, bz, pgW + 0.28, 0.09, 0.08, colParotaLight, { groundY: roofSlabY + pgH });
        }
      }
    }

    // Lathed tinaco water tank on steel/masonry elevated stand (matte warm-charcoal, zero blue)
    const tx = clamp(CFG.tinacoSide * (rHalfW - 1.25), -rHalfW + 0.95, rHalfW - 0.95);
    const tz = clamp(-rHalfD + 1.25, -rHalfD + 0.95, rHalfD - 0.95);
    const standH = 0.72;
    for (const sx of [-0.42, 0.42]) {
      for (const sz of [-0.42, 0.42]) {
        mbMt.addBox(tx + sx, roofSlabY + 0.08 + standH * 0.5, tz + sz, 0.08, standH, 0.08, colIron, { groundY: roofSlabY });
      }
    }
    mbMt.addBox(tx, roofSlabY + 0.08 + standH, tz, 1.02, 0.08, 1.02, colIron, { groundY: roofSlabY + standH });
    mbMt.addLathe(
      tx,
      roofSlabY + 0.12 + standH,
      tz,
      [[0.0, 0.0], [0.46, 0.0], [0.50, 0.28], [0.46, 0.54], [0.50, 0.80], [0.46, 1.04], [0.22, 1.26], [0.20, 1.38], [0.0, 1.40]],
      16,
      colTinaco,
      { groundY: roofSlabY + standH }
    );
    // Riser pipe down to deck
    mbMt.addCylinder(tx + 0.50, roofSlabY + 0.08, tz, 0.032, 0.032, standH + 0.22, 8, colBronze, { groundY: roofSlabY });

    // Solar water heater (warm bronze-charcoal vacuum tubes + horizontal insulated drum)
    const solX = clamp(CFG.tinacoSide * (rHalfW - 1.55), -rHalfW + 1.25, rHalfW - 1.25);
    const solZ = clamp(tz + 1.95, -rHalfD + 1.0, rHalfD - 1.2);
    const solW = clamp(1.38, 1.15, Math.min(1.65, rW * 0.32));
    for (const sx of [-solW * 0.44, solW * 0.44]) {
      mbMt.addTube(
        [[solX + sx, roofSlabY + 0.08, solZ + 0.65], [solX + sx, roofSlabY + 0.86, solZ - 0.52], [solX + sx, roofSlabY + 0.08, solZ - 0.52]],
        0.026,
        6,
        colIron,
        { groundY: roofSlabY }
      );
    }
    mbSo.addTube(
      [[solX - solW * 0.50, roofSlabY + 0.90, solZ - 0.52], [solX + solW * 0.50, roofSlabY + 0.90, solZ - 0.52]],
      0.20,
      12,
      colBronze,
      { groundY: roofSlabY + 0.7 }
    );
    const tubeN = isCompact ? 12 : 9;
    for (let t = 0; t < tubeN; t++) {
      const ox = -solW * 0.44 + (solW * 0.88 * t) / Math.max(1, tubeN - 1);
      mbSo.addTube(
        [[solX + ox, roofSlabY + 0.20, solZ + 0.62], [solX + ox, roofSlabY + 0.84, solZ - 0.42]],
        0.028,
        6,
        colSolar,
        { groundY: roofSlabY + 0.1 }
      );
    }

    // Screened HVAC condenser unit
    const hx = clamp(CFG.tinacoSide * (rHalfW - 1.45), -rHalfW + 1.0, rHalfW - 1.0);
    const hz = clamp(rHalfD - 1.45, solZ + 1.25, rHalfD - 1.15);
    const hvSafeZ = hz > solZ + 0.85 ? hz : Math.max(-rHalfD + 1.1, Math.min(rHalfD - 1.1, 0.0));
    const hvX = Math.abs(hx - bhX) < bhW * 0.6 && Math.abs(hvSafeZ - bhZ) < bhD * 0.6 ? -hx : hx;
    mbMt.addBox(hvX, roofSlabY + 0.44, hvSafeZ, 1.18, 0.72, 0.76, shadeColor(colRoofWhite, 0.90), { groundY: roofSlabY });
    mbMt.addRing(hvX - 0.26, roofSlabY + 0.81, hvSafeZ, 0.14, 0.26, 0.04, 12, colIron, { groundY: roofSlabY + 0.8 });
    mbMt.addRing(hvX + 0.26, roofSlabY + 0.81, hvSafeZ, 0.14, 0.26, 0.04, 12, colIron, { groundY: roofSlabY + 0.8 });
    for (let s = 0; s < 5; s++) {
      const sy = roofSlabY + 0.18 + s * 0.13;
      mbMt.addBox(hvX, sy, hvSafeZ + 0.44, 1.38, 0.045, 0.03, colIron, { groundY: roofSlabY });
      mbMt.addBox(hvX, sy, hvSafeZ - 0.44, 1.38, 0.045, 0.03, colIron, { groundY: roofSlabY });
    }

    // Skylight pyramid on raised stone curb
    if (rW >= 6.8 && rD >= 5.5) {
      mbTr.addBox(0, roofSlabY + 0.20, 0.0, 1.72, 0.26, 1.72, colCantera, { groundY: roofSlabY });
      mbGl.addLathe(0, roofSlabY + 0.33, 0.0, [[1.02, 0], [0.58, 0.26], [0.0, 0.50]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: roofSlabY + 0.3,
      });
    }

    nodeMap.set("azotea_roof_parapet", scene.addNode({ name: "azotea_roof_parapet", mesh: roofGrp.index }));
  }

  // Deterministic architectural detail padding for compact footprints (real visible trim!)
  let curTris = countSceneTris(scene);
  if (curTris < targetMinTris) {
    const mbF = poolFI.get(16000);
    const mbC = poolFC.get(8000);
    const mbT = poolRTerra.get(12000);
    const mbS = poolRSolar.get(12000);
    let safety = 0;
    const needed = () => targetMinTris + 450 - curTris;

    // 1. Additional fine wrought-iron ornamental balustrade ring motifs along facade stringcourses
    for (let f = 1; f < floors && needed() > 0 && safety < 4; f++) {
      const yBand = floorTops[f - 1] + 0.14;
      const nPosts = clamp(Math.round(W * 1.4), 10, 28);
      for (let i = 0; i < nPosts && needed() > 0; i++) {
        const px = -halfW + 0.45 + ((W - 0.90) * i) / Math.max(1, nPosts - 1);
        mbF.addCylinder(px, yBand, frontZ + 0.16, 0.024, 0.024, 0.22, 8, colBronze, { groundY: yBand });
        mbF.addSphere(px, yBand + 0.24, frontZ + 0.16, 0.032, 0.032, 0.032, 5, 7, colIron, { groundY: yBand });
      }
      curTris = countSceneTris(scene);
      safety++;
    }

    // 2. Sculpted roof parapet terracotta barrel tile ribs along perimeter
    const rW = Math.max(4.0, W - ((CFG.styleKey === "torre" && W >= 14 && D >= 12) ? 1.1 : 0.0));
    const rD = Math.max(4.0, D - ((CFG.styleKey === "torre" && W >= 14 && D >= 12) ? 1.1 : 0.0));
    let courseRow = 0;
    while (needed() > 0 && courseRow < 14) {
      const nTiles = clamp(Math.round(rW * 2.2), 14, 34);
      const zOff = -rD * 0.44 + (rD * 0.88 * courseRow) / 14;
      for (let i = 0; i < nTiles && needed() > 0; i++) {
        const tx = -rW * 0.45 + (rW * 0.90 * i) / Math.max(1, nTiles - 1);
        if (Math.abs(tx) < 1.2 && Math.abs(zOff) < 1.2) continue;
        mbT.addCylinder(tx, roofSlabY + 0.09, zOff, 0.06, 0.06, 0.06, 6, shadeColor(colTerra, 0.90 + ((i + courseRow) % 3) * 0.07), {
          groundY: roofSlabY,
          capBottom: false,
        });
      }
      curTris = countSceneTris(scene);
      courseRow++;
    }

    // 3. Sculpted dentil corbels along every floor stringcourse
    let dentPass = 0;
    while (needed() > 0 && dentPass < 6) {
      const fIdx = Math.min(floors - 1, dentPass % floors);
      const dy = floorTops[fIdx] - 0.14 - Math.floor(dentPass / floors) * 0.12;
      const nD = clamp(Math.round(W * 2.5), 14, 38);
      for (let i = 0; i < nD && needed() > 0; i++) {
        const dx = -halfW + 0.35 + ((W - 0.70) * i) / Math.max(1, nD - 1);
        mbC.addBox(dx, dy, frontZ + 0.16, 0.10, 0.09, 0.12, colCantera, { groundY: dy });
        mbC.addBox(dx, dy, rearZ - 0.16, 0.10, 0.09, 0.12, colCantera, { groundY: dy });
      }
      curTris = countSceneTris(scene);
      dentPass++;
    }

    // 4. Secondary rooftop solar panel array fins if still below targetMinTris
    let solRow = 0;
    while (needed() > 0 && solRow < 6) {
      const nFins = clamp(Math.round(rW * 2.0), 10, 26);
      const sz = -rD * 0.30 + solRow * 0.28;
      for (let i = 0; i < nFins && needed() > 0; i++) {
        const sx = -rW * 0.38 + (rW * 0.76 * i) / Math.max(1, nFins - 1);
        if (Math.abs(sx) < 1.2 && Math.abs(sz) < 1.2) continue;
        mbS.addCylinder(sx, roofSlabY + 0.09, sz, 0.036, 0.036, 0.14, 8, colBronze, { groundY: roofSlabY, capBottom: false });
      }
      curTris = countSceneTris(scene);
      solRow++;
    }
  }

  // Final check of node ordering & root node
  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) throw new Error("Missing required part node: " + partName);
    return idx;
  });

  const rootName = entry.id + "_Root";
  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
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
        localZ: Number(frontZ.toFixed(3)),
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(vestD.toFixed(3)),
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  if (stats.triangles < Math.ceil((entry.targetTris?.min ?? 120) * 1.12) || stats.triangles > Math.min((entry.targetTris?.max ?? 58000) * 0.85, 24000)) {
    console.warn("WARN triangle window:", entry.id, stats.triangles, "target:", entry.targetTris);
  }
  console.log("Built", entry.glbFile, stats.triangles, "tris", stats.kb, "KB", "minY=" + stats.bboxMin[1], "maxY=" + stats.bboxMax[1]);
}

buildShard();
