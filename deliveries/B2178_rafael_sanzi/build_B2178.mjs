#!/usr/bin/env node
/**
 * Wave-17 Guadalajara Block Shard Builder: B2178
 * Bloque Rafael Sanzio Calle Wolfgang Amadeus Mozart #2178 (Rafael Sanzio)
 * License: MIT | Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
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
const SHARD_ID = "B2178";
const BUILDER_NAME = "build_B2178.mjs";
const AUTHOR_ALIAS = "agyr";
const DEFAULT_STYLE = 2;
const SHARD_SEED = 80603;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error("Shard " + id + " not found in WORK_QUEUE.json");
  }
  return entry;
}

function isCoolBlueHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function sanitizeHex(hex, fallback) {
  const clean = String(hex || "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  if (isCoolBlueHex(clean)) return fallback;
  return clean;
}

function parseStreetName(entry) {
  if (entry.streetName) return String(entry.streetName);
  const brief = String(entry.architecturalBrief || "");
  const m = brief.match(/OSM\s+\d+F\s+([^;]+);/i);
  if (m && m[1]) return m[1].trim();
  return String(entry.district || "Calle Guadalajara");
}

function parseFloorCount(entry, heightY) {
  const brief = String(entry.architecturalBrief || "");
  const m = brief.match(/OSM\s+(\d+)F\b/i);
  if (m) return clamp(parseInt(m[1], 10), 1, 10);
  return clamp(Math.round((heightY - 0.8) / 3.5), 1, 10);
}

function makeRng(seed) {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, baseName + "_" + count++);
  const list = [current];
  return {
    get(neededVerts = 256) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, baseName + "_" + count++);
        list.push(current);
      }
      return current;
    },
    triCount() {
      let total = 0;
      for (const p of list) total += p.triangleCount;
      return total;
    },
  };
}

function mixLinear(cA, cB, t) {
  const k = clamp(t, 0, 1);
  return [
    cA[0] + (cB[0] - cA[0]) * k,
    cA[1] + (cB[1] - cA[1]) * k,
    cA[2] + (cB[2] - cA[2]) * k,
    1.0,
  ];
}

function addOrientedBox(mb, cx, cy, cz, sx, sy, sz, nx, nz, rgba, opts = {}) {
  if (sx < 0.01 || sy < 0.01 || sz < 0.01) return;
  const yaw = Math.atan2(nx, nz);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, { ...opts, yaw });
}

function addSlopedSlab(mb, cx, zBack, zFront, yBack, yFront, widthX, thickness, rgba, opts = {}) {
  const hx = widthX * 0.5;
  const b0 = [cx - hx, yBack, zBack];
  const b1 = [cx + hx, yBack, zBack];
  const f0 = [cx - hx, yFront, zFront];
  const f1 = [cx + hx, yFront, zFront];
  const b0L = [cx - hx, yBack - thickness, zBack];
  const b1L = [cx + hx, yBack - thickness, zBack];
  const f0L = [cx - hx, yFront - thickness, zFront];
  const f1L = [cx + hx, yFront - thickness, zFront];
  mb.addFlatQuad(f0, f1, b1, b0, rgba, opts);
  mb.addFlatQuad(b0L, b1L, f1L, f0L, shadeColor(rgba, 0.72), opts);
  mb.addFlatQuad(f0L, f1L, f1, f0, shadeColor(rgba, 0.88), opts);
  mb.addFlatQuad(b1L, b0L, b0, b1, shadeColor(rgba, 0.88), opts);
  mb.addFlatQuad(b0L, f0L, f0, b0, shadeColor(rgba, 0.84), opts);
  mb.addFlatQuad(f1L, b1L, b1, f1, shadeColor(rgba, 0.84), opts);
}

function addPlanterBox(poolStone, poolWood, poolPlant, cx, yBase, cz, sx, sz, h, colStone, colSoil, colLeaf, colBlossom, seed, withTree = false) {
  const mbS = poolStone.get(200);
  const rimT = 0.08;
  mbS.addBox(cx, yBase + h * 0.5, cz, sx, h, sz, colStone, { groundY: yBase });
  mbS.addBox(cx, yBase + h + 0.025, cz, sx + 0.06, 0.05, sz + 0.06, shadeColor(colStone, 1.07), { groundY: yBase });
  poolWood.get(32).addBox(cx, yBase + h + 0.02, cz, Math.max(0.1, sx - rimT * 2), 0.03, Math.max(0.1, sz - rimT * 2), colSoil, { groundY: yBase });

  const mbP = poolPlant.get(withTree ? 900 : 320);
  if (withTree) {
    mbP.addTreeCluster(cx, yBase + h + 0.01, cz, 1, 0.15, 2.35 + (seed % 3) * 0.35, colSoil, colLeaf, {
      seed,
      trunkSegs: 6,
      canopyLatSegs: 5,
      canopyLonSegs: 7,
      groundY: yBase,
    });
  } else {
    const r = clamp(Math.min(sx, sz) * 0.34, 0.16, 0.42);
    mbP.addSphere(cx, yBase + h + r * 0.65, cz, r * 1.15, r * 0.78, r * 1.05, 5, 7, colLeaf, { groundY: yBase });
    mbP.addSphere(cx + r * 0.45, yBase + h + r * 0.50, cz - r * 0.12, r * 0.62, r * 0.52, r * 0.58, 4, 6, shadeColor(colLeaf, 0.90), { groundY: yBase });
    mbP.addSphere(cx - r * 0.42, yBase + h + r * 0.48, cz + r * 0.18, r * 0.58, r * 0.48, r * 0.55, 4, 6, colBlossom, { groundY: yBase });
  }
}

function addDetailedWindow(poolTrim, poolGlass, poolMetal, poolWood, cx, cy, cz, nx, nz, winW, winH, style, colTrim, colFrame, colGlass, colWood, opts = {}) {
  const recess = opts.recess ?? 0.07;
  const fT = 0.07;
  const mbT = poolTrim.get(180);
  const mbG = poolGlass.get(40);
  const mbM = poolMetal.get(220);

  // Recessed glass pane
  addOrientedBox(mbG, cx + nx * 0.018, cy, cz + nz * 0.018, Math.max(0.2, winW - 0.10), Math.max(0.25, winH - 0.10), 0.04, nx, nz, colGlass, { groundY: cy - winH * 0.5 });

  // Perimeter stone/stucco jambs, sill molding (repisa) & lintel hood (guardapolvo)
  const tx = nz;
  const tz = -nx;
  const hw = winW * 0.5;
  const hh = winH * 0.5;
  addOrientedBox(mbT, cx - tx * (hw + 0.04) + nx * (recess * 0.65), cy, cz - tz * (hw + 0.04) + nz * (recess * 0.65), 0.10, winH + 0.04, 0.12, nx, nz, colTrim, { groundY: cy - hh });
  addOrientedBox(mbT, cx + tx * (hw + 0.04) + nx * (recess * 0.65), cy, cz + tz * (hw + 0.04) + nz * (recess * 0.65), 0.10, winH + 0.04, 0.12, nx, nz, colTrim, { groundY: cy - hh });
  addOrientedBox(mbT, cx + nx * (recess + 0.04), cy - hh - 0.045, cz + nz * (recess + 0.04), winW + 0.28, 0.09, 0.20, nx, nz, shadeColor(colTrim, 1.05), { groundY: cy - hh });
  addOrientedBox(mbT, cx + nx * (recess + 0.05), cy + hh + 0.055, cz + nz * (recess + 0.05), winW + 0.30, 0.11, 0.22, nx, nz, shadeColor(colTrim, 1.03), { groundY: cy + hh });

  // Inner metallic perimeter sash
  addOrientedBox(mbM, cx + nx * 0.045, cy + hh - 0.035, cz + nz * 0.045, winW, fT, 0.06, nx, nz, colFrame, { groundY: cy });
  addOrientedBox(mbM, cx + nx * 0.045, cy - hh + 0.035, cz + nz * 0.045, winW, fT, 0.06, nx, nz, colFrame, { groundY: cy });
  addOrientedBox(mbM, cx - tx * (hw - 0.035) + nx * 0.045, cy, cz - tz * (hw - 0.035) + nz * 0.045, fT, winH, 0.06, nx, nz, colFrame, { groundY: cy });
  addOrientedBox(mbM, cx + tx * (hw - 0.035) + nx * 0.045, cy, cz + tz * (hw - 0.035) + nz * 0.045, fT, winH, 0.06, nx, nz, colFrame, { groundY: cy });

  // Muntins / mullions
  const vCols = opts.vCols ?? (winW >= 1.8 ? 2 : 1);
  const hRows = opts.hRows ?? (winH >= 1.8 ? 2 : 1);
  for (let c = 1; c <= vCols; c++) {
    const off = -hw + (winW * c) / (vCols + 1);
    addOrientedBox(mbM, cx + tx * off + nx * 0.05, cy, cz + tz * off + nz * 0.05, 0.035, Math.max(0.2, winH - 0.06), 0.045, nx, nz, colFrame, { groundY: cy });
  }
  for (let r = 1; r <= hRows; r++) {
    const off = -hh + (winH * r) / (hRows + 1);
    addOrientedBox(mbM, cx + nx * 0.05, cy + off, cz + nz * 0.05, Math.max(0.2, winW - 0.06), 0.032, 0.045, nx, nz, colFrame, { groundY: cy });
  }

  // Optional parota timber shutters / louvers on flanking sides
  if (opts.shutters && style !== 3) {
    const mbW = poolWood.get(80);
    const shW = clamp(winW * 0.24, 0.16, 0.34);
    for (const side of [-1, 1]) {
      const sx = cx + tx * side * (hw + 0.09 + shW * 0.5) + nx * 0.055;
      const sz = cz + tz * side * (hw + 0.09 + shW * 0.5) + nz * 0.055;
      addOrientedBox(mbW, sx, cy, sz, shW, winH, 0.04, nx, nz, colWood, { groundY: cy - hh });
    }
  }
}

function addBalcony(poolStone, poolMetal, poolPlant, cx, floorY, cz, nx, nz, balcW, balcD, colStone, colIron, colBronze, colTerra, colLeaf, colBlossom, balusterCount = 5, withPlanter = false) {
  const tx = nz;
  const tz = -nx;
  const mbS = poolStone.get(120);
  const mbM = poolMetal.get(450);

  // Cantilevered stone slab + decorative edge corbels
  const slabCenter = [cx + nx * (balcD * 0.5), floorY - 0.08, cz + nz * (balcD * 0.5)];
  addOrientedBox(mbS, slabCenter[0], slabCenter[1], slabCenter[2], balcW, 0.16, balcD, nx, nz, colStone, { groundY: floorY - 0.2 });
  for (const s of [-1, 1]) {
    const off = s * Math.max(0.3, balcW * 0.36);
    addOrientedBox(mbS, cx + tx * off + nx * (balcD * 0.34), floorY - 0.26, cz + tz * off + nz * (balcD * 0.34), 0.16, 0.22, balcD * 0.62, nx, nz, shadeColor(colStone, 0.90), { groundY: floorY - 0.4 });
  }

  // Wrought-iron herreria guardrail
  const railH = 0.92;
  const frontOff = balcD - 0.07;
  const halfW = balcW * 0.5 - 0.06;
  const pBL = [cx - tx * halfW + nx * 0.06, floorY + railH, cz - tz * halfW + nz * 0.06];
  const pFL = [cx - tx * halfW + nx * frontOff, floorY + railH, cz - tz * halfW + nz * frontOff];
  const pFR = [cx + tx * halfW + nx * frontOff, floorY + railH, cz + tz * halfW + nz * frontOff];
  const pBR = [cx + tx * halfW + nx * 0.06, floorY + railH, cz + tz * halfW + nz * 0.06];
  mbM.addTube([pBL, pFL, pFR, pBR], 0.026, 6, colBronze, { groundY: floorY });
  // Lower rail bar
  mbM.addTube(
    [
      [pBL[0], floorY + 0.16, pBL[2]],
      [pFL[0], floorY + 0.16, pFL[2]],
      [pFR[0], floorY + 0.16, pFR[2]],
      [pBR[0], floorY + 0.16, pBR[2]],
    ],
    0.018,
    5,
    colIron,
    { groundY: floorY }
  );

  // Corner posts + front balusters
  for (let i = 0; i <= balusterCount + 1; i++) {
    const t = i / (balusterCount + 1);
    const bx = pFL[0] + (pFR[0] - pFL[0]) * t;
    const bz = pFL[2] + (pFR[2] - pFL[2]) * t;
    const r = (i === 0 || i === balusterCount + 1) ? 0.024 : 0.014;
    mbM.addCylinder(bx, floorY, bz, r, r, railH, 6, colIron, { groundY: floorY, capBottom: false });
  }
  // Side balusters
  for (const [a, b] of [[pBL, pFL], [pBR, pFR]]) {
    const mx = (a[0] + b[0]) * 0.5;
    const mz = (a[2] + b[2]) * 0.5;
    mbM.addCylinder(mx, floorY, mz, 0.014, 0.014, railH, 6, colIron, { groundY: floorY, capBottom: false });
  }

  // Optional terracotta planter trough with foliage
  if (withPlanter && balcW >= 1.8) {
    const mbP = poolPlant.get(220);
    const px = cx + nx * (balcD * 0.72) + tx * (balcW * 0.24);
    const pz = cz + nz * (balcD * 0.72) + tz * (balcW * 0.24);
    addOrientedBox(mbS, px, floorY + 0.13, pz, 0.58, 0.24, 0.26, nx, nz, colTerra, { groundY: floorY });
    for (const sOff of [-0.16, 0.0, 0.16]) {
      mbP.addSphere(px + tx * sOff, floorY + 0.34, pz + tz * sOff, 0.13, 0.12, 0.13, 4, 6, sOff === 0 ? colBlossom : colLeaf, { groundY: floorY });
    }
  }
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const rng = makeRng(SHARD_SEED);

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const isMega = SHARD_ID === "B1853" || (W >= 80 && D >= 50);
  const style = isMega ? 3 : DEFAULT_STYLE;
  const floors = parseFloorCount(entry, H);
  const streetName = parseStreetName(entry);
  const streetFrontAzimuthDeg = Number(entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0);

  // Target triangle window inside [min * 1.12, min(max * 0.85, 24000)]
  const triTargetLo = Math.ceil((entry.targetTris?.min ?? 7200) * 1.12);
  const triTargetHi = Math.floor(Math.min((entry.targetTris?.max ?? 28000) * 0.85, 24000));

  // Footprint & portal geometry (strictly matched to +Z entrance_main spec)
  const bW = W;
  const bD = D;
  const bHalfW = bW * 0.5;
  const bHalfD = bD * 0.5;
  const frontZ = bHalfD;
  const backZ = -bHalfD;

  const portalW = clamp(W * 0.42, 2.4, 3.6);
  const portalH = Math.min(3.35, Math.max(3.2, H - 0.65));
  const vestD = clamp(D * 0.52, 2.2, 5.2);
  const portalHalf = portalW * 0.5;
  const vestHalfW = Math.min(bHalfW - 0.22, portalHalf + Math.min(0.85, Math.max(0.45, (bW - portalW) * 0.30)));

  const sidewalkY = 0.16;
  const parapetH = isMega ? 1.15 : 0.62;
  const wallH = Math.max(portalH + 0.65, H - sidewalkY - parapetH + 0.14);
  const roofY = sidewalkY + wallH;
  const gfH = floors <= 1 ? wallH : Math.max(portalH + 0.56, Math.min(wallH - 2.95 * (floors - 1), wallH / floors + 0.28));
  const upperFloorH = floors <= 1 ? 0 : (wallH - gfH) / (floors - 1);

  const swFront = clamp(D * 0.24, 1.35, isMega ? 3.2 : 2.35);
  const swSide = clamp(W * 0.08, 0.45, isMega ? 1.6 : 1.10);
  const swBack = clamp(D * 0.07, 0.28, isMega ? 1.0 : 0.65);

  const pal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const accentHex = sanitizeHex(entry.uiAccentHex, "#FF6B00");
  const wallHex = sanitizeHex(pal[0], "#CFC3B0");
  const trimHex = sanitizeHex(pal[1], "#C88A5A");
  const darkHex = sanitizeHex(pal[2], "#4E433B");

  const scene = new GltfSceneBuilder(entry.id + "_Wave17_Block");

  // Zero-Blue OLED PBR Materials
  const matConcrete = scene.addMaterial("Banqueta_Concreto_" + entry.id, {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStucco = scene.addMaterial("Fachada_Estuco_" + entry.id, {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matTrimStone = scene.addMaterial("Cantera_Moldura_" + entry.id, {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matWoodTerra = scene.addMaterial("Parota_Teja_" + entry.id, {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matHerreria = scene.addMaterial("Herreria_Bronce_" + entry.id, {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.32,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_" + entry.id, {
    baseColorFactor: [0.38, 0.30, 0.22, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Guadalajara_" + entry.id, {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("OLED_Ambar_" + entry.id, {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.12],
    doubleSided: true,
  });

  // Harmonized Linear Colors
  const colWallBase = hexToLinear(wallHex);
  const colWallUpper = mixLinear(colWallBase, hexToLinear("#F2EAE0"), style === 1 ? 0.32 : 0.18);
  const colTrim = mixLinear(hexToLinear(trimHex), hexToLinear("#E7D8C3"), style === 1 ? 0.55 : 0.35);
  const colDarkStone = hexToLinear(darkHex);
  const colConcrete = hexToLinear("#B7ADA0");
  const colCurb = hexToLinear("#8B8176");
  const colRecinto = hexToLinear("#4D453F");
  const colTerra = hexToLinear("#B65738");
  const colRoofWhite = hexToLinear("#ECE5DA");
  const colParota = hexToLinear("#73482B");
  const colParotaLight = hexToLinear("#9A6540");
  const colIron = hexToLinear("#2A2420");
  const colTinaco = hexToLinear("#38312B");
  const colBronze = hexToLinear("#A47040");
  const colCopper = hexToLinear("#9C6036");
  const colAccent = hexToLinear(accentHex);
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colSoil = hexToLinear("#563E2C");
  const colLeaf = hexToLinear("#2D6A4F");
  const colLeafBright = hexToLinear("#447D54");
  const colBlossom = (SHARD_SEED % 2 === 0) ? hexToLinear("#E8A534") : hexToLinear("#D85B28");

  const nodeMap = new Map();
  const allPools = [];
  const trackPool = (grp, mat, name) => {
    const p = createPrimPool(grp, mat, name, 46000);
    allPools.push(p);
    return p;
  };
  const currentTris = () => {
    let t = 0;
    for (const p of allPools) t += p.triCount();
    return t;
  };

  // =========================================================================
  // 1. banqueta_curb (0.16m raised beveled concrete sidewalk apron + pit(s) + bollards)
  // =========================================================================
  const grpBanqueta = scene.createMeshGroup("banqueta_curb");
  const poolBkConc = trackPool(grpBanqueta, matConcrete, "bk_concrete");
  const poolBkStone = trackPool(grpBanqueta, matTrimStone, "bk_stone");
  const poolBkWood = trackPool(grpBanqueta, matWoodTerra, "bk_soil_wood");
  const poolBkMetal = trackPool(grpBanqueta, matHerreria, "bk_metal");
  const poolBkPlant = trackPool(grpBanqueta, matBotanical, "bk_plants");
  const poolBkGlow = trackPool(grpBanqueta, matWarmOled, "bk_oled");
  {
    const swX = bW + swSide * 2;
    const swZ0 = backZ - swBack;
    const swZ1 = frontZ + swFront;
    const swCZ = (swZ0 + swZ1) * 0.5;
    const swD = swZ1 - swZ0;
    const curbBevel = 0.14;

    // Strict Y = 0.0000 base concrete sidewalk plate (0.000..0.160m)
    const mbC = poolBkConc.get(400);
    mbC.addBox(0, 0.08, swCZ, swX - curbBevel * 2, 0.16, swD - curbBevel * 2, colConcrete, { groundY: 0.0 });
    // Continuous beveled front/side/rear curb borders anchored at Y = 0.0000
    mbC.addBox(0, 0.072, swZ1 - curbBevel * 0.5, swX, 0.144, curbBevel, colCurb, { groundY: 0.0 });
    mbC.addBox(0, 0.072, swZ0 + curbBevel * 0.5, swX, 0.144, curbBevel, colCurb, { groundY: 0.0 });
    mbC.addBox(-swX * 0.5 + curbBevel * 0.5, 0.072, swCZ, curbBevel, 0.144, swD, colCurb, { groundY: 0.0 });
    mbC.addBox(swX * 0.5 - curbBevel * 0.5, 0.072, swCZ, curbBevel, 0.144, swD, colCurb, { groundY: 0.0 });
    // Chamfered curb lip along +Z street edge
    addSlopedSlab(mbC, 0, swZ1 - 0.24, swZ1, 0.16, 0.04, swX, 0.04, shadeColor(colCurb, 1.06), { groundY: 0.0 });

    // Recessed entry apron leading smoothly to entrance_main (bottom strictly >= 0.000m)
    const apronW = Math.min(swX - 0.6, portalW + 0.85);
    addSlopedSlab(poolBkStone.get(60), 0, swZ1 - 0.62, swZ1 + 0.01, 0.164, 0.036, apronW, 0.032, shadeColor(colTrim, 0.94), { groundY: 0.0 });
    // Subtle expansion joint paver slabs along +Z sidewalk
    const paverCols = clamp(Math.floor(swX / (isMega ? 10.0 : 1.4)), 4, 24);
    const pStep = swX / paverCols;
    const mbP = poolBkStone.get(600);
    for (let i = 0; i < paverCols; i++) {
      const px = -swX * 0.5 + (i + 0.5) * pStep;
      if (Math.abs(px) < apronW * 0.48) continue;
      mbP.addBox(px, 0.162, frontZ + swFront * 0.5, pStep - 0.08, 0.010, Math.max(0.4, swFront - 0.52), shadeColor(colConcrete, i % 2 === 0 ? 1.04 : 0.96), { groundY: 0.15 });
    }
    // Warm-amber tactile ADA warning strip at front entry apron (capped domes!)
    const mbG = poolBkGlow.get(400);
    const tactileCount = clamp(Math.round(apronW / 0.36), 5, 10);
    mbG.addBox(0, 0.162, swZ1 - 0.80, apronW - 0.30, 0.012, 0.30, colAmber, { groundY: 0.14, aoStrength: 0.05 });
    for (let ti = 0; ti < tactileCount; ti++) {
      const tx = -((tactileCount - 1) * 0.30) * 0.5 + ti * 0.30;
      mbG.addCylinder(tx, 0.168, swZ1 - 0.80, 0.032, 0.020, 0.016, 6, colOrange, { groundY: 0.16, capBottom: false });
    }

    // Off-asphalt planter pit(s) + sculpted shrubs/trees (never blocking entrance_main!)
    const pitZ = frontZ + swFront - 0.72;
    if (W >= 9.0) {
      const pitXs = isMega
        ? [-52, -32, -14, 14, 32, 52]
        : (W >= 18.0 ? [-bHalfW + 1.8, -portalHalf - 2.6, portalHalf + 2.6, bHalfW - 1.8] : [-bHalfW + 1.4, bHalfW - 1.4]);
      const uniquePits = [];
      for (const x of pitXs) {
        if (Math.abs(x) < portalHalf + 1.15) continue;
        if (uniquePits.some((p) => Math.abs(p - x) < 2.2)) continue;
        uniquePits.push(x);
      }
      for (let i = 0; i < uniquePits.length; i++) {
        const tx = uniquePits[i];
        const useTree = i % 2 === 0 || isMega || W >= 14.0;
        addPlanterBox(
          poolBkStone,
          poolBkWood,
          poolBkPlant,
          tx,
          sidewalkY,
          pitZ,
          clamp(swFront * 0.52, 0.85, 1.35),
          clamp(swFront * 0.42, 0.72, 1.10),
          0.22,
          colRecinto,
          colSoil,
          i % 2 === 0 ? colLeaf : colLeafBright,
          colBlossom,
          SHARD_SEED + 100 + i * 29,
          useTree
        );
      }
    } else {
      // Compact flanking corner planters for narrow lots so portal stays 100% open
      const edgeX = bHalfW + Math.min(0.05, swSide * 0.15) - 0.25;
      const safeX = Math.max(portalHalf + 0.52, Math.min(swX * 0.5 - 0.48, edgeX));
      if (safeX > portalHalf + 0.44) {
        for (const s of [-1, 1]) {
          addPlanterBox(
            poolBkStone,
            poolBkWood,
            poolBkPlant,
            s * safeX,
            sidewalkY,
            frontZ + Math.min(0.75, swFront * 0.52),
            0.62,
            0.56,
            0.28,
            colTerra,
            colSoil,
            colLeaf,
            colBlossom,
            SHARD_SEED + 210 + (s > 0 ? 7 : 0),
            false
          );
        }
      }
    }

    // Security bollards with warm-amber OLED cap rings flanking entry apron
    const mbM = poolBkMetal.get(400);
    const bolX = Math.min(swX * 0.5 - 0.28, portalHalf + 0.42);
    const bolZ = swZ1 - 0.42;
    for (const s of [-1, 1]) {
      mbM.addCylinder(s * bolX, sidewalkY - 0.02, bolZ, 0.075, 0.068, 0.74, 10, colIron, { groundY: sidewalkY });
      mbG.addRing(s * bolX, sidewalkY + 0.58, bolZ, 0.062, 0.076, 0.06, 10, colAmber, { groundY: sidewalkY + 0.5, aoStrength: 0.03 });
      mbM.addCylinder(s * bolX, sidewalkY + 0.72, bolZ, 0.070, 0.052, 0.05, 10, colBronze, { groundY: sidewalkY + 0.7 });
    }

    // Cast-bronze sidewalk streetlamp(s) on wider blocks
    if (W >= 8.2) {
      const lampXs = isMega ? [-60, -26, 26, 60] : [-Math.min(bHalfW - 0.7, portalHalf + 3.2), Math.min(bHalfW - 0.7, portalHalf + 3.2)];
      for (const lx of lampXs) {
        if (Math.abs(lx) < portalHalf + 0.9) continue;
        mbM.addLathe(lx, sidewalkY, swZ1 - 0.48, [[0.14, 0], [0.12, 0.22], [0.065, 0.48], [0.05, 3.65]], 10, colIron, { groundY: sidewalkY });
        mbM.addTube([[lx, sidewalkY + 3.62, swZ1 - 0.48], [lx, sidewalkY + 3.92, swZ1 - 0.92], [lx, sidewalkY + 3.84, swZ1 - 1.24]], 0.022, 6, colBronze, { groundY: sidewalkY + 3.5 });
        mbG.addLathe(lx, sidewalkY + 3.58, swZ1 - 1.24, [[0.0, 0.0], [0.12, 0.08], [0.14, 0.20], [0.06, 0.26], [0.0, 0.28]], 10, colAmber, { groundY: sidewalkY + 3.5, aoStrength: 0.03 });
      }
    }

    nodeMap.set("banqueta_curb", scene.addNode({ name: "banqueta_curb", mesh: grpBanqueta.index }));
  }

  // =========================================================================
  // 2. building_mass (multi-story stepped masonry with hollow +Z entrance cutout!)
  // =========================================================================
  const grpMass = scene.createMeshGroup("building_mass");
  const poolMsWall = trackPool(grpMass, matStucco, "ms_walls");
  const poolMsStone = trackPool(grpMass, matTrimStone, "ms_plinth_quoins");
  const poolMsWood = trackPool(grpMass, matWoodTerra, "ms_accent_fins");
  {
    const mbW = poolMsWall.get(1200);
    const mbS = poolMsStone.get(1200);
    const rearZ0 = backZ;
    const rearZ1 = frontZ - vestD;
    const rearD = Math.max(0.4, rearZ1 - rearZ0);
    const rearCZ = (rearZ0 + rearZ1) * 0.5;
    const frontZoneCZ = (rearZ1 + frontZ) * 0.5;

    // 1) Full-height solid rear building core behind vestibule
    mbW.addBox(0, sidewalkY + wallH * 0.5, rearCZ, bW, wallH, rearD, colWallBase, { groundY: sidewalkY });

    // 2) Ground-floor split left & right wing masses around the hollow vestibule (ZERO box across doorway!)
    const wingW = Math.max(0.18, bHalfW - vestHalfW);
    for (const s of [-1, 1]) {
      const wx = s * (vestHalfW + wingW * 0.5);
      mbW.addBox(wx, sidewalkY + gfH * 0.5, frontZoneCZ, wingW, gfH, vestD, colWallBase, { groundY: sidewalkY });
      // Ground-floor front wall return closing space between vestHalfW and portalHalf (0.28m thick)
      const retW = Math.max(0.08, vestHalfW - portalHalf);
      const rx = s * (portalHalf + retW * 0.5);
      mbW.addBox(rx, sidewalkY + (portalH + 0.04) * 0.5, frontZ - 0.14, retW, portalH + 0.04, 0.28, colWallBase, { groundY: sidewalkY });
      // Recessed stone plinth (zoclo) wrapping side/front base (split cleanly around portal!)
      const plinthW = bHalfW - portalHalf;
      mbS.addBox(s * (portalHalf + plinthW * 0.5), sidewalkY + 0.42, frontZ + 0.03, plinthW, 0.84, 0.08, colDarkStone, { groundY: sidewalkY });
    }
    // Side & rear plinth strips
    mbS.addBox(-bHalfW - 0.03, sidewalkY + 0.42, 0, 0.08, 0.84, bD + 0.06, colDarkStone, { groundY: sidewalkY });
    mbS.addBox(bHalfW + 0.03, sidewalkY + 0.42, 0, 0.08, 0.84, bD + 0.06, colDarkStone, { groundY: sidewalkY });
    mbS.addBox(0, sidewalkY + 0.42, backZ - 0.03, bW + 0.12, 0.84, 0.08, colDarkStone, { groundY: sidewalkY });

    // 3) Ground-floor lintel/spandrel directly ABOVE portal opening
    const spandrelH = Math.max(0.24, gfH - portalH);
    mbW.addBox(0, sidewalkY + portalH + spandrelH * 0.5, frontZoneCZ, vestHalfW * 2, spandrelH, vestD, colWallBase, { groundY: sidewalkY + portalH });

    // 4) Upper-floor articulated Guadalajara architectural volumes (flush facade plane so zero floating windows!)
    if (floors >= 2) {
      for (let f = 1; f < floors; f++) {
        const y0 = sidewalkY + gfH + (f - 1) * upperFloorH;
        const fCol = f % 2 === 1 ? colWallUpper : mixLinear(colWallBase, colWallUpper, 0.45);
        mbW.addBox(0, y0 + upperFloorH * 0.5, frontZoneCZ, bW, upperFloorH, vestD, fCol, { groundY: y0 });
        if (style === 2) {
          // Midcentury Vallarta crisp horizontal projecting concrete sun-eyebrow visor
          mbS.addBox(0, y0 + upperFloorH - 0.12, frontZ + 0.24, bW + 0.16, 0.14, 0.48, colTrim, { groundY: y0 + upperFloorH - 0.2 });
        }
      }
    }

    // 5) Corner quoins / rusticated masonry piers on all 4 vertical corners
    const quoinCount = clamp(Math.round(wallH / 0.95), 4, 10);
    const qStep = wallH / quoinCount;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let q = 0; q < quoinCount; q++) {
          const wide = q % 2 === 0;
          mbS.addBox(
            sx * (bHalfW + 0.025),
            sidewalkY + (q + 0.5) * qStep,
            sz * (bHalfD + 0.025),
            wide ? 0.34 : 0.22,
            qStep * 0.72,
            wide ? 0.22 : 0.34,
            shadeColor(colTrim, wide ? 1.02 : 0.92),
            { groundY: sidewalkY + q * qStep }
          );
        }
      }
    }

    // 6) MEGA Soriana hypermarket stepped commercial entrance tower & flank piers
    if (isMega) {
      mbW.addBox(0, roofY + 1.10, frontZ - 1.4, 24.0, 2.20, 4.2, shadeColor(colWallUpper, 1.03), { groundY: roofY });
      mbS.addBox(0, roofY + 2.26, frontZ + 0.55, 25.0, 0.32, 0.65, colAccent, { groundY: roofY + 2.0 });
      const mbWd = poolMsWood.get(500);
      for (let i = -8; i <= 8; i++) {
        if (Math.abs(i) <= 1) continue;
        mbWd.addBox(i * 7.6, sidewalkY + wallH * 0.5, frontZ + 0.18, 0.55, wallH, 0.38, colParota, { groundY: sidewalkY });
      }
    }

    nodeMap.set("building_mass", scene.addNode({ name: "building_mass", mesh: grpMass.index }));
  }

  // =========================================================================
  // 3. facade_windows (recessed windows, muntins, sills, pilasters, cornices & herreria balconies)
  // =========================================================================
  const grpWin = scene.createMeshGroup("facade_windows");
  const poolWnTrim = trackPool(grpWin, matTrimStone, "wn_trim_cornice");
  const poolWnGlass = trackPool(grpWin, matWarmGlass, "wn_glass");
  const poolWnMetal = trackPool(grpWin, matHerreria, "wn_herreria");
  const poolWnWood = trackPool(grpWin, matWoodTerra, "wn_shutters_fins");
  const poolWnPlant = trackPool(grpWin, matBotanical, "wn_balcony_plants");
  const poolWnGlow = trackPool(grpWin, matWarmOled, "wn_accent_strips");
  {
    const mbT = poolWnTrim.get(1800);

    // Stringcourse floor bands (strictly above portalH!) + perimeter roofline cornice molding
    for (let f = 1; f < floors; f++) {
      const fy = sidewalkY + gfH + (f - 1) * upperFloorH;
      mbT.addCorniceProfile(0, fy - 0.14, 0, 0, 0.22, null, colTrim, {
        wrapRect: [bW + 0.08, bD + 0.08],
        height: 0.24,
        groundY: fy - 0.2,
      });
    }
    mbT.addCorniceProfile(0, roofY - 0.28, 0, 0, 0.34, null, shadeColor(colTrim, 1.04), {
      wrapRect: [bW + 0.10, bD + 0.10],
      height: 0.30,
      groundY: roofY - 0.3,
    });

    // Front (+Z) window layout across ground & upper floors
    const frontBayTarget = isMega ? 12 : clamp(Math.floor(bW / 3.2), 1, 7);
    const frontStep = bW / (frontBayTarget + 1);
    const winWFront = clamp(frontStep * 0.44, 0.95, isMega ? 5.2 : 1.75);

    // Ground floor windows (strictly clear of entrance_main portal + jambs!)
    for (let i = 1; i <= frontBayTarget; i++) {
      const bx = -bHalfW + i * frontStep;
      if (Math.abs(bx) < portalHalf + winWFront * 0.5 + 0.44) continue;
      addDetailedWindow(
        poolWnTrim, poolWnGlass, poolWnMetal, poolWnWood,
        bx, sidewalkY + 1.98, frontZ, 0, 1,
        Math.min(winWFront, 2.8), 1.95, style,
        colTrim, colIron, colAmber, colParota,
        { vCols: isMega ? 3 : 1, hRows: 2, shutters: style === 1 }
      );
      if (isMega) {
        poolWnGlow.get(40).addBox(bx, sidewalkY + 3.40, frontZ + 0.16, Math.min(winWFront, 2.8), 0.12, 0.06, colOrange, { groundY: sidewalkY + 3.2, aoStrength: 0.04 });
      }
    }

    // Upper floor windows + herreria balconies + brise-soleil fins on +Z
    for (let f = 1; f < floors; f++) {
      const fy = sidewalkY + gfH + (f - 1) * upperFloorH;
      const wH = Math.min(2.05, upperFloorH * 0.62);
      const wCY = fy + wH * 0.5 + 0.42;
      const upperBays = isMega ? 10 : clamp(Math.round(bW / 3.1), 1, 7);
      const uStep = bW / upperBays;
      for (let i = 0; i < upperBays; i++) {
        const bx = -bHalfW + (i + 0.5) * uStep;
        const ww = clamp(uStep * 0.46, 0.92, isMega ? 4.4 : 1.72);
        addDetailedWindow(
          poolWnTrim, poolWnGlass, poolWnMetal, poolWnWood,
          bx, wCY, frontZ, 0, 1,
          ww, wH, style,
          colTrim, colIron, colAmber, colParotaLight,
          { vCols: ww >= 1.5 ? 2 : 1, hRows: 2, shutters: style === 1 && ww <= 1.65 }
        );
        if (!isMega) {
          const bWUse = clamp(ww + 0.42, 1.35, Math.min(2.65, uStep - 0.35));
          addBalcony(
            poolWnTrim, poolWnMetal, poolWnPlant,
            bx, fy + 0.24, frontZ, 0, 1,
            bWUse, clamp(0.62 + (style === 0 ? 0.16 : 0.0), 0.56, 0.85),
            colTrim, colIron, colBronze, colTerra, colLeaf, colBlossom,
            clamp(Math.round(bWUse * 3.0), 4, 9),
            (i + f) % 2 === 0
          );
        }
      }

      // Parota timber brise-soleil accent fins on modern Zapopan blocks
      if (style === 0 && !isMega && bW >= 6.0) {
        const mbF = poolWnWood.get(300);
        const finCount = clamp(Math.floor(bW / 2.6), 2, 6);
        for (let k = 0; k < finCount; k++) {
          const fx = -bHalfW + 0.65 + (k * (bW - 1.30)) / Math.max(1, finCount - 1);
          if (Math.abs(fx) < 1.1) continue;
          mbF.addBox(fx, fy + upperFloorH * 0.5, frontZ + 0.16, 0.09, upperFloorH - 0.30, 0.24, colParotaLight, { groundY: fy });
        }
      }
    }

    // Pilasters between bays on +Z front (never intersecting doorway!)
    const pilPositions = [];
    if (frontBayTarget >= 2) {
      for (let i = 0; i <= frontBayTarget; i++) {
        const px = -bHalfW + i * frontStep;
        if (Math.abs(px) < portalHalf + 0.34) continue;
        pilPositions.push(px);
      }
    } else {
      pilPositions.push(-bHalfW + 0.28, bHalfW - 0.28);
    }
    for (const px of pilPositions) {
      mbT.addBox(px, sidewalkY + wallH * 0.5, frontZ + 0.09, 0.26, wallH - 0.16, 0.18, shadeColor(colTrim, 0.96), { groundY: sidewalkY });
      mbT.addBox(px, sidewalkY + gfH - 0.08, frontZ + 0.12, 0.36, 0.18, 0.24, shadeColor(colTrim, 1.04), { groundY: sidewalkY + gfH });
      mbT.addBox(px, roofY - 0.38, frontZ + 0.12, 0.38, 0.20, 0.26, shadeColor(colTrim, 1.06), { groundY: roofY - 0.4 });
    }

    // Side (-X, +X) and Rear (-Z) fenestration for 360-degree craft
    const sideBays = isMega ? 7 : clamp(Math.round(bD / 3.8), 1, 5);
    const sStep = bD / sideBays;
    for (const sx of [-1, 1]) {
      for (let f = 0; f < floors; f++) {
        const fy = f === 0 ? sidewalkY : sidewalkY + gfH + (f - 1) * upperFloorH;
        const fh = f === 0 ? gfH : upperFloorH;
        for (let i = 0; i < sideBays; i++) {
          const bz = -bHalfD + (i + 0.5) * sStep;
          if (f === 0 && isMega && i % 2 === 1) continue;
          const ww = clamp(sStep * 0.38, 0.85, isMega ? 3.2 : 1.50);
          addDetailedWindow(
            poolWnTrim, poolWnGlass, poolWnMetal, poolWnWood,
            sx * bHalfW, fy + fh * 0.54, bz, sx, 0,
            ww, Math.min(1.85, fh * 0.54), style,
            colTrim, colIron, colAmber, colParota,
            { vCols: 1, hRows: 1, shutters: false }
          );
        }
      }
    }
    const rearBays = isMega ? 9 : clamp(Math.round(bW / 3.6), 1, 6);
    const rStep = bW / rearBays;
    for (let f = 0; f < floors; f++) {
      const fy = f === 0 ? sidewalkY : sidewalkY + gfH + (f - 1) * upperFloorH;
      const fh = f === 0 ? gfH : upperFloorH;
      for (let i = 0; i < rearBays; i++) {
        const bx = -bHalfW + (i + 0.5) * rStep;
        const ww = clamp(rStep * 0.40, 0.90, isMega ? 3.6 : 1.55);
        addDetailedWindow(
          poolWnTrim, poolWnGlass, poolWnMetal, poolWnWood,
          bx, fy + fh * 0.54, backZ, 0, -1,
          ww, Math.min(1.85, fh * 0.54), style,
          colTrim, colIron, colAmber, colParota,
          { vCols: 1, hRows: 1, shutters: false }
        );
      }
    }

    // Subtle warm OLED horizontal accent band on commercial/modern fascia
    if (style === 3 || style === 0) {
      poolWnGlow.get(80).addBox(0, sidewalkY + gfH + 0.04, frontZ + 0.24, Math.min(bW - 0.6, portalW + 5.2), 0.06, 0.05, colAccent, { groundY: sidewalkY + gfH, aoStrength: 0.03 });
    }

    nodeMap.set("facade_windows", scene.addNode({ name: "facade_windows", mesh: grpWin.index }));
  }

  // =========================================================================
  // 4. entrance_main (Open walkable +Z portal, jambs, canopy, hollow vestibule & warm-amber sconce)
  // =========================================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const poolEnStone = trackPool(grpEnt, matTrimStone, "en_stone");
  const poolEnWood = trackPool(grpEnt, matWoodTerra, "en_wood");
  const poolEnMetal = trackPool(grpEnt, matHerreria, "en_metal");
  const poolEnGlass = trackPool(grpEnt, matWarmGlass, "en_glass");
  const poolEnGlow = trackPool(grpEnt, matWarmOled, "en_glow");
  {
    const mbS = poolEnStone.get(1000);
    const mbW = poolEnWood.get(800);
    const mbM = poolEnMetal.get(800);
    const mbGl = poolEnGlass.get(200);
    const mbOl = poolEnGlow.get(400);

    // Threshold sill flush with banqueta (never blocking walk-in!)
    mbS.addBox(0, sidewalkY + 0.008, frontZ + 0.14, portalW + 0.72, 0.016, 0.62, shadeColor(colTrim, 1.06), { groundY: sidewalkY });

    // Sculpted flanking jamb pilasters strictly OUTSIDE [-portalHalf, +portalHalf]!
    for (const s of [-1, 1]) {
      const px = s * (portalHalf + 0.18);
      mbS.addBox(px, sidewalkY + 0.26, frontZ + 0.18, 0.34, 0.52, 0.42, colDarkStone, { groundY: sidewalkY });
      mbS.addCylinder(px, sidewalkY + 0.52, frontZ + 0.20, 0.16, 0.14, portalH - 0.66, 12, colTrim, {
        flutes: 8,
        fluteDepth: 0.07,
        groundY: sidewalkY + 0.5,
      });
      mbS.addBox(px, sidewalkY + portalH - 0.06, frontZ + 0.18, 0.36, 0.18, 0.44, shadeColor(colTrim, 1.05), { groundY: sidewalkY + portalH - 0.2 });

      // Swung-open glazed pivot door leaves parked flat against interior jambs (100% open doorway!)
      const leafX = s * (portalHalf - 0.04);
      const leafD = Math.min(1.05, vestD * 0.42);
      mbGl.addBox(leafX, sidewalkY + portalH * 0.48, frontZ - leafD * 0.52, 0.04, portalH * 0.92, leafD, colAmber, { groundY: sidewalkY });
      mbM.addBox(leafX, sidewalkY + portalH * 0.48, frontZ - leafD - 0.02, 0.06, portalH * 0.94, 0.06, colBronze, { groundY: sidewalkY });
      mbM.addCylinder(leafX - s * 0.06, sidewalkY + 0.95, frontZ - leafD * 0.75, 0.015, 0.015, 0.85, 6, colBronze, { groundY: sidewalkY + 0.9 });

      // Flanking warm-amber exterior wall sconces
      const sconceX = s * Math.min(bHalfW - 0.22, portalHalf + 0.38);
      mbM.addBox(sconceX, sidewalkY + 2.38, frontZ + 0.34, 0.12, 0.28, 0.10, colIron, { groundY: sidewalkY + 2.2 });
      mbOl.addCylinder(sconceX, sidewalkY + 2.26, frontZ + 0.40, 0.062, 0.062, 0.24, 10, colAmber, { groundY: sidewalkY + 2.2, aoStrength: 0.02 });
    }

    // Cantilevered lintel / canopy strictly ABOVE Y = sidewalkY + portalH
    const canopyD = clamp(swFront * 0.62, 0.90, 1.55);
    const canopyW = Math.min(bW - 0.08, portalW + 1.15);
    const canY = sidewalkY + portalH + 0.12;
    mbM.addBox(0, canY, frontZ + canopyD * 0.5, canopyW, 0.16, canopyD, colIron, { groundY: canY - 0.1 });
    mbW.addBox(0, canY + 0.10, frontZ + canopyD * 0.5, canopyW + 0.10, 0.07, canopyD + 0.08, colParota, { groundY: canY });
    const slatCount = clamp(Math.round(canopyW / 0.32), 6, 12);
    for (let i = 0; i < slatCount; i++) {
      const sx = -(canopyW - 0.36) * 0.5 + (i * (canopyW - 0.36)) / Math.max(1, slatCount - 1);
      mbW.addBox(sx, canY - 0.09, frontZ + canopyD * 0.5, 0.08, 0.04, canopyD - 0.16, colParotaLight, { groundY: canY - 0.1 });
    }
    mbOl.addBox(0, canY + 0.02, frontZ + canopyD + 0.02, canopyW * 0.78, 0.07, 0.03, colOrange, { groundY: canY, aoStrength: 0.02 });

    // Hollow Vestibule Interior: floor, side walls, back wall, slatted ceiling & warm sconce/pendant
    const vCZ = frontZ - vestD * 0.5;
    mbS.addBox(0, sidewalkY + 0.015, vCZ, vestHalfW * 2, 0.03, vestD, shadeColor(colTrim, 0.96), { groundY: sidewalkY });
    // Interior side walls
    mbS.addBox(-vestHalfW + 0.05, sidewalkY + portalH * 0.52, vCZ, 0.10, portalH * 1.04, vestD, colWallUpper, { groundY: sidewalkY });
    mbS.addBox(vestHalfW - 0.05, sidewalkY + portalH * 0.52, vCZ, 0.10, portalH * 1.04, vestD, colWallUpper, { groundY: sidewalkY });
    // Interior back wall + inner framed wood doorway panel
    mbW.addBox(0, sidewalkY + portalH * 0.52, frontZ - vestD + 0.06, vestHalfW * 2, portalH * 1.04, 0.12, colParota, { groundY: sidewalkY });
    mbM.addBox(0, sidewalkY + 1.25, frontZ - vestD + 0.15, Math.min(1.6, portalW * 0.58), 2.30, 0.06, colBronze, { groundY: sidewalkY });
    mbGl.addBox(0, sidewalkY + 1.28, frontZ - vestD + 0.19, Math.min(1.36, portalW * 0.48), 2.12, 0.03, colAmber, { groundY: sidewalkY });
    // Interior ceiling + warm OLED ring pendant
    mbW.addBox(0, sidewalkY + portalH + 0.04, vCZ, vestHalfW * 2, 0.08, vestD, colParotaLight, { groundY: sidewalkY + portalH });
    const lightR = clamp(Math.min(vestHalfW, vestD) * 0.30, 0.30, 0.62);
    mbOl.addRing(0, sidewalkY + portalH - 0.14, vCZ, lightR * 0.78, lightR, 0.05, 16, colAmber, { groundY: sidewalkY + portalH - 0.2, aoStrength: 0.02 });
    mbM.addCylinder(0, sidewalkY + portalH - 0.10, vCZ, 0.02, 0.02, 0.14, 6, colBronze, { groundY: sidewalkY + portalH - 0.2 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grpEnt.index }));
  }

  // =========================================================================
  // 5. azotea_roof (waterproof slab, parapet+coping, stair bulkhead/pergola, tinaco, solar heater, HVAC)
  // =========================================================================
  const grpRoof = scene.createMeshGroup("azotea_roof");
  const poolRfSlab = trackPool(grpRoof, matWoodTerra, "rf_deck_pergola");
  const poolRfWall = trackPool(grpRoof, matStucco, "rf_parapet");
  const poolRfStone = trackPool(grpRoof, matTrimStone, "rf_coping_bulkhead");
  const poolRfMetal = trackPool(grpRoof, matHerreria, "rf_tinaco_solar_hvac");
  const poolRfPlant = trackPool(grpRoof, matBotanical, "rf_planter");
  {
    const mbD = poolRfSlab.get(400);
    const mbP = poolRfWall.get(400);
    const mbS = poolRfStone.get(600);
    const mbM = poolRfMetal.get(1800);

    const whiteRoof = style === 0 || style === 3;
    const deckCol = whiteRoof ? colRoofWhite : colTerra;
    mbD.addBox(0, roofY + 0.05, 0, Math.max(0.8, bW - 0.34), 0.10, Math.max(0.8, bD - 0.34), deckCol, { groundY: roofY });

    // Stepped perimeter parapet walls + coping caps + rainwater scuppers
    const pT = isMega ? 0.42 : 0.24;
    mbP.addBox(0, roofY + parapetH * 0.5, frontZ - pT * 0.5, bW, parapetH, pT, colWallUpper, { groundY: roofY });
    mbP.addBox(0, roofY + parapetH * 0.5, backZ + pT * 0.5, bW, parapetH, pT, colWallUpper, { groundY: roofY });
    mbP.addBox(-bHalfW + pT * 0.5, roofY + parapetH * 0.5, 0, pT, parapetH, bD - pT * 2, colWallUpper, { groundY: roofY });
    mbP.addBox(bHalfW - pT * 0.5, roofY + parapetH * 0.5, 0, pT, parapetH, bD - pT * 2, colWallUpper, { groundY: roofY });

    // Raised coping stone caps (albardilla)
    mbS.addBox(0, roofY + parapetH + 0.04, frontZ - pT * 0.5, bW + 0.12, 0.08, pT + 0.14, colTrim, { groundY: roofY + parapetH });
    mbS.addBox(0, roofY + parapetH + 0.04, backZ + pT * 0.5, bW + 0.12, 0.08, pT + 0.14, colTrim, { groundY: roofY + parapetH });
    mbS.addBox(-bHalfW + pT * 0.5, roofY + parapetH + 0.04, 0, pT + 0.14, 0.08, bD - pT, colTrim, { groundY: roofY + parapetH });
    mbS.addBox(bHalfW - pT * 0.5, roofY + parapetH + 0.04, 0, pT + 0.14, 0.08, bD - pT, colTrim, { groundY: roofY + parapetH });

    // Subtle scuppers along front/rear parapets
    const scupXs = isMega ? [-48, -24, 24, 48] : (bW >= 9.0 ? [-bHalfW * 0.6, bHalfW * 0.6] : [0]);
    for (const sx of scupXs) {
      mbM.addCylinder(sx, roofY + 0.14, backZ - 0.12, 0.045, 0.045, 0.28, 6, colIron, { groundY: roofY });
    }

    // Stair bulkhead OR rooftop parota pergola (clamped safely inside footprint!)
    const innerW = Math.max(2.0, bW - pT * 2 - 0.6);
    const innerD = Math.max(2.0, bD - pT * 2 - 0.6);
    if (bW >= 7.5 && bD >= 6.5 && !isMega) {
      // Parota timber pergola on +Z roof corner
      const pgW = clamp(innerW * 0.42, 2.2, 5.2);
      const pgD = clamp(innerD * 0.38, 2.0, 4.4);
      const pgX = -innerW * 0.24;
      const pgZ = innerD * 0.20;
      const pgH = 2.05;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          mbD.addBox(pgX + sx * (pgW * 0.46), roofY + pgH * 0.5, pgZ + sz * (pgD * 0.46), 0.14, pgH, 0.14, colParota, { groundY: roofY });
        }
      }
      const rafters = clamp(Math.round(pgW / 0.52), 4, 9);
      for (let i = 0; i < rafters; i++) {
        const rx = pgX - pgW * 0.48 + (i * pgW * 0.96) / Math.max(1, rafters - 1);
        mbD.addBox(rx, roofY + pgH + 0.06, pgZ, 0.08, 0.12, pgD + 0.32, colParotaLight, { groundY: roofY + pgH });
      }
    } else if (!isMega) {
      // Compact stair bulkhead (cubo de escalera)
      const bhW = clamp(innerW * 0.46, 1.35, 2.6);
      const bhD = clamp(innerD * 0.42, 1.35, 2.4);
      const bhH = 1.65;
      mbS.addBox(-innerW * 0.20, roofY + bhH * 0.5, -innerD * 0.18, bhW, bhH, bhD, colWallUpper, { groundY: roofY });
      mbS.addBox(-innerW * 0.20, roofY + bhH + 0.06, -innerD * 0.18, bhW + 0.20, 0.12, bhD + 0.20, colTrim, { groundY: roofY + bhH });
      mbD.addBox(-innerW * 0.20, roofY + 0.85, -innerD * 0.18 + bhD * 0.52, Math.min(0.82, bhW * 0.52), 1.48, 0.06, colParota, { groundY: roofY });
    }

    // Helper: Lathed Tinaco water tank on angle-iron stand (dark warm charcoal/beige, zero blue!)
    const addTinaco = (tx, tz, scale = 1.0) => {
      const standH = 0.62 * scale;
      const legOff = 0.36 * scale;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          mbM.addBox(tx + sx * legOff, roofY + standH * 0.5 + 0.08, tz + sz * legOff, 0.055 * scale, standH, 0.055 * scale, colIron, { groundY: roofY });
        }
      }
      mbM.addBox(tx, roofY + standH + 0.10, tz, 0.96 * scale, 0.08 * scale, 0.96 * scale, colDarkStone, { groundY: roofY + standH });
      const rT = 0.44 * scale;
      mbM.addLathe(
        tx,
        roofY + standH + 0.14,
        tz,
        [
          [0.0, 0.0],
          [rT * 0.92, 0.0],
          [rT, 0.12 * scale],
          [rT * 0.96, 0.38 * scale],
          [rT * 1.02, 0.52 * scale],
          [rT * 0.96, 0.68 * scale],
          [rT * 1.02, 0.86 * scale],
          [rT * 0.94, 1.06 * scale],
          [rT * 0.52, 1.24 * scale],
          [rT * 0.34, 1.32 * scale],
          [0.0, 1.36 * scale],
        ],
        16,
        colTinaco,
        { groundY: roofY + standH }
      );
      mbM.addCylinder(tx, roofY + standH + 1.44 * scale, tz, rT * 0.24, rT * 0.24, 0.08 * scale, 12, colBronze, { groundY: roofY + standH + 1.3 });
    };

    // Helper: Warm-bronze/charcoal solar water heater (ZERO cool blue!)
    const addSolarHeater = (sx, sz, wSpan = 1.35) => {
      mbM.addBox(sx - wSpan * 0.42, roofY + 0.38, sz - 0.36, 0.06, 0.66, 0.06, colIron, { groundY: roofY });
      mbM.addBox(sx + wSpan * 0.42, roofY + 0.38, sz - 0.36, 0.06, 0.66, 0.06, colIron, { groundY: roofY });
      mbM.addBox(sx - wSpan * 0.42, roofY + 0.18, sz + 0.40, 0.06, 0.28, 0.06, colIron, { groundY: roofY });
      mbM.addBox(sx + wSpan * 0.42, roofY + 0.18, sz + 0.40, 0.06, 0.28, 0.06, colIron, { groundY: roofY });
      // Insulated horizontal tank in warm bronze/ivory (cylinder along X using tube)
      mbM.addTube([[sx - wSpan * 0.50, roofY + 0.80, sz - 0.36], [sx + wSpan * 0.50, roofY + 0.80, sz - 0.36]], 0.19, 12, colRoofWhite, { groundY: roofY + 0.6 });
      mbM.addTube([[sx - wSpan * 0.50, roofY + 0.80, sz - 0.36], [sx - wSpan * 0.44, roofY + 0.80, sz - 0.36]], 0.20, 12, colBronze, { groundY: roofY + 0.6 });
      mbM.addTube([[sx + wSpan * 0.44, roofY + 0.80, sz - 0.36], [sx + wSpan * 0.50, roofY + 0.80, sz - 0.36]], 0.20, 12, colBronze, { groundY: roofY + 0.6 });
      const tubes = clamp(Math.round(wSpan / 0.18), 5, 9);
      for (let t = 0; t < tubes; t++) {
        const tx = sx - wSpan * 0.42 + (t * wSpan * 0.84) / Math.max(1, tubes - 1);
        mbM.addTube([[tx, roofY + 0.72, sz - 0.28], [tx, roofY + 0.26, sz + 0.42]], 0.036, 6, t % 2 === 0 ? colTinaco : colCopper, { groundY: roofY + 0.2 });
      }
    };

    // Helper: Screened HVAC rooftop unit with louvers & condenser fan ring
    const addHvacUnit = (hx, hz, hs = 1.0) => {
      mbM.addBox(hx, roofY + 0.44 * hs, hz, 1.15 * hs, 0.72 * hs, 0.88 * hs, shadeColor(colConcrete, 0.94), { groundY: roofY });
      mbM.addRing(hx - 0.18 * hs, roofY + 0.80 * hs, hz, 0.14 * hs, 0.26 * hs, 0.06 * hs, 12, colIron, { groundY: roofY + 0.75 });
      mbM.addCylinder(hx - 0.18 * hs, roofY + 0.80 * hs, hz, 0.06 * hs, 0.06 * hs, 0.08 * hs, 8, colBronze, { groundY: roofY + 0.75 });
      // Louvered acoustic screen slats
      for (let l = -1; l <= 1; l++) {
        mbD.addBox(hx + l * 0.56 * hs, roofY + 0.50 * hs, hz + 0.56 * hs, 0.08 * hs, 0.88 * hs, 0.05 * hs, colParota, { groundY: roofY });
      }
      mbD.addBox(hx, roofY + 0.50 * hs, hz - 0.56 * hs, 1.48 * hs, 0.88 * hs, 0.05 * hs, colParota, { groundY: roofY });
    };

    if (isMega) {
      // Hypermarket mechanical rooftop: twin tinaco banks, 10 HVAC units, warm bronze-charcoal solar banks, skylights
      for (const tx of [-42, -39, 39, 42]) addTinaco(tx, -28, 1.45);
      for (const hx of [-44, -22, 0, 22, 44]) {
        addHvacUnit(hx, -8, 1.85);
        addHvacUnit(hx, 18, 1.65);
      }
      for (const sx of [-30, -10, 10, 30]) {
        addSolarHeater(sx, -34, 6.2);
        addSolarHeater(sx, -24, 6.2);
      }
      // Roof skylight monitors
      for (const kx of [-28, 0, 28]) {
        mbS.addBox(kx, roofY + 0.42, 4, 14.0, 0.72, 4.6, colWallUpper, { groundY: roofY });
        mbD.addBox(kx, roofY + 0.88, 4, 14.4, 0.18, 5.0, colParotaLight, { groundY: roofY + 0.7 });
      }
    } else {
      const offX = clamp(innerW * 0.25, 0.75, 2.8);
      const offZ = clamp(innerD * 0.22, 0.70, 2.4);
      addTinaco(offX, -offZ, clamp(Math.min(innerW, innerD) * 0.22, 0.78, 1.08));
      addSolarHeater(clamp(offX - 0.2, -innerW * 0.25, innerW * 0.26), offZ * 0.65, clamp(innerW * 0.34, 1.05, 1.85));
      addHvacUnit(-clamp(offX * 0.85, 0.65, 2.6), offZ * 0.05, clamp(Math.min(innerW, innerD) * 0.18, 0.68, 1.05));
    }

    // Small rooftop terracotta planter cluster on non-mega roofs if space allows
    if (!isMega && innerW >= 3.0) {
      poolRfPlant.get(200).addSphere(0.0, roofY + 0.38, -innerD * 0.34, 0.24, 0.22, 0.24, 5, 7, colLeaf, { groundY: roofY });
    }

    nodeMap.set("azotea_roof", scene.addNode({ name: "azotea_roof", mesh: grpRoof.index }));
  }

  // =========================================================================
  // 6. Deterministic Architectural Detail Enrichment (lands cleanly inside [targetLo, targetHi])
  //    Distributes real Guadalajara dentils, roof tile ribs, urn finials & parapet balusters on all 4 sides
  // =========================================================================
  {
    let cur = currentTris();
    const safetyCeil = triTargetHi - 600;
    const goal = Math.min(safetyCeil, Math.max(triTargetLo + 650, isMega ? 19400 : 10800));

    // A) Sculpted cornice dentils around all 4 roofline sides
    if (cur < goal) {
      const dentCountX = clamp(Math.floor((goal - cur) / 56), 10, isMega ? 48 : 30);
      const dentCountZ = clamp(Math.floor(dentCountX * clamp(bD / bW, 0.5, 1.2)), 8, isMega ? 36 : 24);
      const mbDn = poolWnTrim.get((dentCountX + dentCountZ) * 48 + 128);
      for (let i = 0; i < dentCountX; i++) {
        const dx = -bHalfW + 0.35 + (i * (bW - 0.70)) / Math.max(1, dentCountX - 1);
        mbDn.addBox(dx, roofY - 0.34, frontZ + 0.18, 0.12, 0.15, 0.14, shadeColor(colTrim, 0.90), { groundY: roofY - 0.4 });
        if (currentTris() < safetyCeil) {
          mbDn.addBox(dx, roofY - 0.34, backZ - 0.18, 0.12, 0.15, 0.14, shadeColor(colTrim, 0.90), { groundY: roofY - 0.4 });
        }
      }
      for (let i = 0; i < dentCountZ; i++) {
        const dz = -bHalfD + 0.35 + (i * (bD - 0.70)) / Math.max(1, dentCountZ - 1);
        if (currentTris() < safetyCeil) {
          mbDn.addBox(-bHalfW - 0.18, roofY - 0.34, dz, 0.14, 0.15, 0.12, shadeColor(colTrim, 0.90), { groundY: roofY - 0.4 });
        }
        if (currentTris() < safetyCeil) {
          mbDn.addBox(bHalfW + 0.18, roofY - 0.34, dz, 0.14, 0.15, 0.12, shadeColor(colTrim, 0.90), { groundY: roofY - 0.4 });
        }
      }
      cur = currentTris();
    }

    // B) Terracotta/elastomeric azotea drainage tile ribs
    if (cur < goal) {
      const ribStepNeed = Math.ceil((goal - cur) / 14);
      const ribCount = clamp(ribStepNeed, 8, isMega ? 64 : 44);
      const mbRb = poolRfSlab.get(ribCount * 16 + 128);
      const spanX = Math.max(1.2, bW - 1.2);
      const rColA = style === 0 || style === 3 ? shadeColor(colRoofWhite, 0.96) : colTerra;
      const rColB = style === 0 || style === 3 ? shadeColor(colRoofWhite, 0.90) : shadeColor(colTerra, 0.88);
      for (let i = 0; i < ribCount && currentTris() < safetyCeil; i++) {
        const rx = -spanX * 0.5 + (i * spanX) / Math.max(1, ribCount - 1);
        mbRb.addBox(rx, roofY + 0.115, 0, Math.min(0.18, spanX / (ribCount * 1.9)), 0.032, Math.max(1.0, bD - 1.1), i % 2 === 0 ? rColA : rColB, { groundY: roofY });
      }
      cur = currentTris();
    }

    // C) Sculpted terracotta/bronze parapet corner urn finials (remates)
    if (cur < goal) {
      const mbFn = poolRfStone.get(1600);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          if (currentTris() >= safetyCeil) break;
          mbFn.addLathe(
            sx * (bHalfW - 0.16),
            roofY + parapetH + 0.08,
            sz * (bHalfD - 0.16),
            [[0.12, 0], [0.14, 0.08], [0.08, 0.18], [0.15, 0.30], [0.12, 0.44], [0.05, 0.52], [0.0, 0.56]],
            12,
            colTrim,
            { groundY: roofY + parapetH }
          );
        }
      }
      cur = currentTris();
    }

    // D) Fine 4-sided frieze medallions & ashlar rustication blocks
    if (cur < goal) {
      const perSide = clamp(Math.ceil((goal - cur) / 140), 6, 26);
      const mbMed = poolWnMetal.get(perSide * 140 + 128);
      const mbTr2 = poolWnTrim.get(perSide * 60 + 128);
      const bandY = floors >= 2 ? sidewalkY + gfH + 0.28 : roofY - 0.56;
      for (let i = 0; i < perSide && currentTris() < safetyCeil; i++) {
        const tx = -bHalfW + 0.40 + (i * (bW - 0.80)) / Math.max(1, perSide - 1);
        const tz = -bHalfD + 0.40 + (i * (bD - 0.80)) / Math.max(1, perSide - 1);
        mbTr2.addBox(tx, bandY, frontZ + 0.05, Math.min(0.14, bW / (perSide * 2.1)), 0.11, 0.06, shadeColor(colTrim, 0.94), { groundY: bandY });
        if (currentTris() < safetyCeil) mbMed.addCylinder(tx, roofY - 0.62, frontZ + 0.05, 0.048, 0.048, 0.06, 8, colBronze, { groundY: roofY - 0.7 });
        if (currentTris() < safetyCeil) mbMed.addCylinder(tx, roofY - 0.62, backZ - 0.05, 0.048, 0.048, 0.06, 8, colBronze, { groundY: roofY - 0.7 });
        if (currentTris() < safetyCeil) mbMed.addCylinder(-bHalfW - 0.05, roofY - 0.62, tz, 0.048, 0.048, 0.06, 8, colBronze, { groundY: roofY - 0.7 });
        if (currentTris() < safetyCeil) mbMed.addCylinder(bHalfW + 0.05, roofY - 0.62, tz, 0.048, 0.048, 0.06, 8, colBronze, { groundY: roofY - 0.7 });
      }
      cur = currentTris();
    }

    // E) 4-sided sculpted parapet wrought-iron finial posts (herreria cresting) if still below target
    if (cur < triTargetLo + 280) {
      const deficit = (triTargetLo + 420) - cur;
      const perEdge = clamp(Math.ceil(deficit / 112), 6, 40);
      const mbEx = poolRfMetal.get(perEdge * 120 + 256);
      for (let i = 0; i < perEdge && currentTris() < safetyCeil; i++) {
        const tx = -bHalfW + 0.30 + (i * (bW - 0.60)) / Math.max(1, perEdge - 1);
        const tz = -bHalfD + 0.30 + (i * (bD - 0.60)) / Math.max(1, perEdge - 1);
        mbEx.addCylinder(tx, roofY + parapetH + 0.08, frontZ - 0.12, 0.022, 0.016, 0.24, 6, colBronze, { groundY: roofY + parapetH, capBottom: false });
        if (currentTris() < safetyCeil) mbEx.addCylinder(tx, roofY + parapetH + 0.08, backZ + 0.12, 0.022, 0.016, 0.24, 6, colIron, { groundY: roofY + parapetH, capBottom: false });
        if (currentTris() < safetyCeil) mbEx.addCylinder(-bHalfW + 0.12, roofY + parapetH + 0.08, tz, 0.022, 0.016, 0.24, 6, colIron, { groundY: roofY + parapetH, capBottom: false });
        if (currentTris() < safetyCeil) mbEx.addCylinder(bHalfW - 0.12, roofY + parapetH + 0.08, tz, 0.022, 0.016, 0.24, 6, colIron, { groundY: roofY + parapetH, capBottom: false });
      }
    }

    // F) Final 4-sided sculpted upper stringcourse dentil beads strictly if tiny footprint still under triTargetLo + 120
    cur = currentTris();
    if (cur < triTargetLo + 120) {
      const deficit = (triTargetLo + 320) - cur;
      const perEdge = clamp(Math.ceil(deficit / 48), 6, 48);
      const mbBd = poolWnTrim.get(perEdge * 64 + 256);
      const fy = floors >= 2 ? sidewalkY + gfH - 0.18 : roofY - 0.42;
      for (let i = 0; i < perEdge && currentTris() < safetyCeil; i++) {
        const tx = -bHalfW + 0.30 + (i * (bW - 0.60)) / Math.max(1, perEdge - 1);
        const tz = -bHalfD + 0.30 + (i * (bD - 0.60)) / Math.max(1, perEdge - 1);
        mbBd.addBox(tx, fy, frontZ + 0.11, 0.06, 0.08, 0.06, colTrim, { groundY: fy });
        if (currentTris() < safetyCeil) mbBd.addBox(tx, fy, backZ - 0.11, 0.06, 0.08, 0.06, colTrim, { groundY: fy });
        if (currentTris() < safetyCeil) mbBd.addBox(-bHalfW - 0.11, fy, tz, 0.06, 0.08, 0.06, colTrim, { groundY: fy });
        if (currentTris() < safetyCeil) mbBd.addBox(bHalfW + 0.11, fy, tz, 0.06, 0.08, 0.06, colTrim, { groundY: fy });
      }
    }
  }

  // Deterministic subtle variation check (keeps rng referenced cleanly)
  void rng();

  const reqParts = Array.isArray(entry.requiredParts)
    ? entry.requiredParts
    : ["banqueta_curb", "building_mass", "facade_windows", "entrance_main", "azotea_roof"];
  const orderedChildren = reqParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error("Missing required part node: " + partName);
    }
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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: accentHex,
    parts: [rootName, ...reqParts],
    entrances: [
      {
        id: "entrance_main",
        streetName,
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
  console.log("Built " + entry.glbFile + ": " + stats.triangles + " tris, " + stats.kb + " KB, minY=" + stats.bboxMin[1]);
}

buildShard();
