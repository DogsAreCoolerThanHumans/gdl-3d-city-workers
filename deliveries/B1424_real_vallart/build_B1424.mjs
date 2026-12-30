#!/usr/bin/env node
/**
 * Wave-17 Guadalajara Block Shard Builder: B1424
 * Bloque Real Vallarta Calle Wolfgang Amadeus Mozart #1424 (Real Vallarta)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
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
const SHARD_ID = "B1424";
const BUILDER_NAME = "build_B1424.mjs";
const AUTHOR_ALIAS = "agyr";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  return entry;
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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

function sanitizeWarmHex(hex, fallback) {
  const clean = String(hex || "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  if (isCoolBlueHex(clean)) return fallback;
  return clean.toUpperCase();
}

function mixLinear(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
    1.0,
  ];
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let idx = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${idx++}`);
  const all = [current];
  return {
    get(neededVerts = 256) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${idx++}`);
        all.push(current);
      }
      return current;
    },
    primitives: all,
  };
}

function countGroupTris(grpObj) {
  let sum = 0;
  for (const p of grpObj.pools) {
    for (const mb of p.primitives) sum += mb.triangleCount;
  }
  return sum;
}

function extractStreetName(entry) {
  if (entry.streetName && String(entry.streetName).trim()) {
    return String(entry.streetName).trim();
  }
  const brief = String(entry.architecturalBrief || "");
  const m = brief.match(/OSM\s+\d+F\s+([^;]+);/i);
  if (m && m[1].trim()) return m[1].trim();
  return String(entry.district || "Calle Guadalajara");
}

function parseFloorCount(entry, H) {
  const m = String(entry.architecturalBrief || "").match(/OSM\s+(\d+)F/i);
  if (m) return clamp(parseInt(m[1], 10), 2, 8);
  return clamp(Math.round(H / 3.65), 2, 8);
}

function addFramedWindow(poolStone, poolWood, poolGlass, poolIron, opts) {
  const {
    cx, cy, cz, w, h, nx, nz,
    colTrim, colSill, colFrame, colGlass, colIron,
    style = 0, balcony = false, balconyDepth = 0.56,
    muntinCols = 2, muntinRows = 2, groundY = 0.0,
    withShutters = false, shutterCol = null,
    balusterCount = 5,
  } = opts;
  const yaw = Math.atan2(nx, nz);
  const tx = nz;
  const tz = -nx;
  const at = (ox, oy, oz) => [cx + tx * ox + nx * oz, cy + oy, cz + tz * ox + nz * oz];

  const hw = w * 0.5;
  const hh = h * 0.5;
  const frameT = Math.min(0.11, w * 0.085);
  const revealD = 0.14;

  // Recessed tinted glass pane slightly proud of outer facade to prevent z-fighting
  const gp = at(0, 0, 0.035);
  poolGlass.get(36).addBox(gp[0], gp[1], gp[2], Math.max(0.28, w - frameT * 1.4), Math.max(0.35, h - frameT * 1.4), 0.04, colGlass, { yaw, groundY });

  // Outer perimeter stone/cantera jambs, header & sill molding
  const jL = at(-hw + frameT * 0.45, 0, revealD * 0.45);
  const jR = at(hw - frameT * 0.45, 0, revealD * 0.45);
  const hd = at(0, hh - frameT * 0.35, revealD * 0.60);
  const mbSt = poolStone.get(220);
  mbSt.addBox(jL[0], jL[1], jL[2], frameT * 1.15, h, revealD, colTrim, { yaw, groundY });
  mbSt.addBox(jR[0], jR[1], jR[2], frameT * 1.15, h, revealD, colTrim, { yaw, groundY });
  mbSt.addBox(hd[0], hd[1], hd[2], w + frameT * 1.9, frameT * 1.35, revealD + 0.08, colTrim, { yaw, groundY });

  if (style === 1) {
    // Classic Guadalajara cornice hood pediment cap
    const cap = at(0, hh + frameT * 0.85, revealD * 0.82);
    mbSt.addBox(cap[0], cap[1], cap[2], w + frameT * 2.8, frameT * 0.95, revealD + 0.16, colSill, { yaw, groundY });
  } else if (style === 2) {
    // Keystone accent at header center
    const ks = at(0, hh + frameT * 0.15, revealD * 0.95);
    mbSt.addBox(ks[0], ks[1], ks[2], frameT * 1.7, frameT * 2.1, revealD * 0.75, shadeColor(colSill, 1.04), { yaw, groundY });
  }

  // Sill molding (or projecting balcony slab)
  if (balcony) {
    const sl = at(0, -hh - 0.06, balconyDepth * 0.52);
    mbSt.addBox(sl[0], sl[1], sl[2], w + 0.48, 0.14, balconyDepth + 0.12, colSill, { yaw, groundY });
    // Corbel brackets under balcony
    const cOff = Math.min(w * 0.36, 0.62);
    for (const side of [-1, 1]) {
      const cb = at(side * cOff, -hh - 0.22, balconyDepth * 0.38);
      mbSt.addBox(cb[0], cb[1], cb[2], 0.12, 0.22, balconyDepth * 0.68, shadeColor(colTrim, 0.92), { yaw, groundY });
    }
    // Wrought-iron herreria railing
    const mbIr = poolIron.get(520);
    const railH = Math.min(0.92, Math.max(0.68, h * 0.44));
    const railW = w + 0.38;
    const hrw = railW * 0.5;
    const pBL = at(-hrw, -hh + railH, 0.05);
    const pFL = at(-hrw, -hh + railH, balconyDepth);
    const pFR = at(hrw, -hh + railH, balconyDepth);
    const pBR = at(hrw, -hh + railH, 0.05);
    mbIr.addTube([pBL, pFL, pFR, pBR], 0.022, 6, colIron, { groundY });
    const botL = at(-hrw, -hh + 0.10, balconyDepth);
    const botR = at(hrw, -hh + 0.10, balconyDepth);
    mbIr.addTube([botL, botR], 0.016, 5, colIron, { groundY });
    const nBal = Math.max(3, balusterCount);
    for (let i = 0; i < nBal; i++) {
      const frac = nBal === 1 ? 0.5 : i / (nBal - 1);
      const ox = -hrw + frac * railW;
      const bp = at(ox, -hh + 0.06, balconyDepth);
      mbIr.addCylinder(bp[0], bp[1], bp[2], 0.012, 0.012, railH - 0.06, 5, colIron, {
        groundY, capTop: false, capBottom: false,
      });
    }
    // Mid horizontal tie or cross bar
    const mL = at(-hrw, -hh + railH * 0.52, balconyDepth);
    const mR = at(hrw, -hh + railH * 0.52, balconyDepth);
    mbIr.addTube([mL, mR], 0.012, 5, shadeColor(colIron, 1.15), { groundY });
  } else {
    const sill = at(0, -hh - frameT * 0.35, revealD * 0.78);
    mbSt.addBox(sill[0], sill[1], sill[2], w + frameT * 2.2, frameT * 1.1, revealD + 0.14, colSill, { yaw, groundY });
  }

  // Interior timber/bronze muntin mullions
  const mbWd = poolWood.get(220);
  const innerW = Math.max(0.28, w - frameT * 1.6);
  const innerH = Math.max(0.35, h - frameT * 1.6);
  for (let c = 1; c < muntinCols; c++) {
    const ox = -innerW * 0.5 + (innerW * c) / muntinCols;
    const mp = at(ox, 0, 0.065);
    mbWd.addBox(mp[0], mp[1], mp[2], 0.042, innerH, 0.045, colFrame, { yaw, groundY });
  }
  for (let r = 1; r < muntinRows; r++) {
    const oy = -innerH * 0.5 + (innerH * r) / muntinRows;
    const mp = at(0, oy, 0.065);
    mbWd.addBox(mp[0], mp[1], mp[2], innerW, 0.042, 0.045, colFrame, { yaw, groundY });
  }

  // Optional louvered wooden shutters flanking window
  if (withShutters) {
    const shCol = shutterCol ?? colFrame;
    const shW = clamp(w * 0.28, 0.20, 0.38);
    for (const side of [-1, 1]) {
      const sp = at(side * (hw + shW * 0.5 + 0.06), 0, 0.085);
      mbWd.addBox(sp[0], sp[1], sp[2], shW, h * 0.94, 0.045, shCol, { yaw, groundY });
    }
  }
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const seed = hashString(entry.id + ":" + (entry.district || "") + ":" + (entry.architecturalBrief || ""));
  const rng = createRng(seed);

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const halfW = W * 0.5;
  const frontZ = D * 0.5;
  const backZ = -D * 0.5;

  const floors = parseFloorCount(entry, H);
  const baseY = 0.16;
  const roofY = H;
  const portalW = Number(clamp(W * 0.42, 2.4, 3.6).toFixed(2));
  const portalH = Number(Math.min(3.35, Math.max(3.2, H - 0.65)).toFixed(2));
  const vestD = Number(clamp(D * 0.52, 2.2, 5.2).toFixed(2));
  const portalTopY = baseY + portalH;
  const gfTopY = Math.max(portalTopY + 0.26, Number((baseY + (roofY - baseY) / floors).toFixed(3)));
  const gfH = gfTopY - baseY;
  const upperFloors = Math.max(1, floors - 1);
  const ufH = (roofY - gfTopY) / upperFloors;

  const targetMinTris = Math.ceil((entry.targetTris?.min ?? 7200) * 1.15);
  const targetMaxTris = Math.min(Math.floor((entry.targetTris?.max ?? 28000) * 0.84), 23800);
  const aimTris = clamp(Math.round(targetMinTris + 1600 + rng() * 2400), targetMinTris + 600, targetMaxTris - 1200);

  const styleVariant = seed % 4;
  const roofVariant = (seed >>> 3) % 4;
  const canopyVariant = (seed >>> 6) % 3;

  // Sanitized Zero-Blue Palette derived from WORK_QUEUE entry
  const rawPal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const hexMain = sanitizeWarmHex(rawPal[0], "#D9C3A8");
  const hexAccent = sanitizeWarmHex(rawPal[1], "#C88A5A");
  const hexDark = sanitizeWarmHex(rawPal[2], "#5B4A3F");
  const accentUiHex = sanitizeWarmHex(entry.uiAccentHex, "#FF6B00");

  const colMain = mixLinear(hexToLinear(hexMain), hexToLinear("#DFCBB2"), 0.16);
  const colMainAlt = shadeColor(colMain, 0.92);
  const colAccent = hexToLinear(hexAccent);
  const colDark = hexToLinear(hexDark);
  const colCantera = hexToLinear("#D7B68F");
  const colTravertine = hexToLinear("#ECE2D2");
  const colIvory = hexToLinear("#F2E9DB");
  const colTerracotta = hexToLinear("#B65736");
  const colParota = hexToLinear("#6E4428");
  const colParotaLight = hexToLinear("#96603B");
  const colConcrete = hexToLinear("#CBBFAE");
  const colRecinto = hexToLinear("#47413C");
  const colIron = hexToLinear("#25211E");
  const colBronze = hexToLinear("#9E6F40");
  const colAmber = hexToLinear("#FFB74D");
  const colUi = hexToLinear(accentUiHex);
  const foliageSwatches = ["#2D6A4F", "#3B704D", "#4D7046", "#D97B29"];
  const colFoliage = hexToLinear(foliageSwatches[(seed >>> 9) % foliageSwatches.length]);
  const colShrub = hexToLinear(seed % 2 === 0 ? "#3E6F49" : "#2D6A4F");
  const colTinaco = hexToLinear(seed % 3 === 0 ? "#2E2A26" : "#C6B49B");
  const colRoofMembrane = (roofVariant === 0 || roofVariant === 2) ? colTerracotta : colIvory;

  const scene = new GltfSceneBuilder(`${entry.id}_GDL_Block_Scene`);

  // Zero-Blue OLED PBR Materials
  const matBanqueta = scene.addMaterial("Banqueta_Concreto_Recinto", {
    baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84,
  });
  const matStucco = scene.addMaterial("Estuco_Mamposteria_GDL", {
    baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78, doubleSided: true,
  });
  const matCantera = scene.addMaterial("Cantera_Moldura_Tapatia", {
    baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.72,
  });
  const matWoodTerra = scene.addMaterial("Parota_Teja_Barro", {
    baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.62, doubleSided: true,
  });
  const matHerreria = scene.addMaterial("Herreria_Bronce_Forjado", {
    baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.34, 0.27, 0.19, 1], metallicFactor: 0.26, roughnessFactor: 0.10, doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Banqueta_GDL", {
    baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80, doubleSided: true,
  });
  const matOledAmber = scene.addMaterial("Luminaria_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.50, 1], metallicFactor: 0.0, roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.56, 0.14], doubleSided: true,
  });

  const nodeMap = new Map();
  const groupRefs = {};

  // Sidewalk geometry margins scaled tightly to footprint
  const sideMargin = clamp(W * 0.08, 0.35, 1.35);
  const rearMargin = clamp(D * 0.06, 0.30, 0.90);
  const frontApron = clamp(Math.min(W, D) * 0.26, 1.45, 2.85);
  const swW = W + sideMargin * 2;
  const swFrontZ = frontZ + frontApron;
  const swBackZ = backZ - rearMargin;
  const swD = swFrontZ - swBackZ;
  const swCenterZ = (swFrontZ + swBackZ) * 0.5;
  const curbH = 0.16;

  // =========================================================================
  // 1. banqueta_curb (0.16m raised concrete sidewalk, curb, entry ramp, planter pits & lighting)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_curb");
    const poolSw = createPrimPool(grp, matBanqueta, "sw_concrete");
    const poolSt = createPrimPool(grp, matCantera, "sw_curb_planters");
    const poolIr = createPrimPool(grp, matHerreria, "sw_bollards_lamps");
    const poolBt = createPrimPool(grp, matBotanical, "sw_foliage");
    const poolGl = createPrimPool(grp, matOledAmber, "sw_sconces_tactile");
    groupRefs.banqueta_curb = { grp, pools: [poolSw, poolSt, poolIr, poolBt, poolGl] };

    // Continuous base slab strictly resting at Y = 0.0000 -> 0.1600
    const mbSw = poolSw.get(2000);
    mbSw.addBox(0, curbH * 0.5, swCenterZ, swW, curbH, swD, colConcrete, { groundY: 0.0 });

    // Beveled outer recinto curb stones along +Z, -Z, -X, +X
    const mbSt = poolSt.get(2400);
    const leftEdgeW = Math.max(0.4, (swW - (portalW + 0.5)) * 0.5);
    const entryApronW = Math.min(swW - 0.5, portalW + 0.5);
    mbSt.addBox(-swW * 0.5 + leftEdgeW * 0.5, 0.082, swFrontZ + 0.07, leftEdgeW, 0.164, 0.16, colRecinto, { groundY: 0.0 });
    mbSt.addBox(swW * 0.5 - leftEdgeW * 0.5, 0.082, swFrontZ + 0.07, leftEdgeW, 0.164, 0.16, colRecinto, { groundY: 0.0 });
    // Slight recessed chamfered coping strip
    mbSt.addBox(0, 0.08, swBackZ - 0.06, swW + 0.12, 0.16, 0.14, colRecinto, { groundY: 0.0 });
    mbSt.addBox(-swW * 0.5 - 0.06, 0.08, swCenterZ, 0.14, 0.16, swD + 0.14, colRecinto, { groundY: 0.0 });
    mbSt.addBox(swW * 0.5 + 0.06, 0.08, swCenterZ, 0.14, 0.16, swD + 0.14, colRecinto, { groundY: 0.0 });

    // Recessed entry/driveway apron aligned to entrance_main (sloped threshold Y=0.02..0.16)
    const mbRamp = poolSw.get(400);
    mbRamp.addFlatQuad(
      [-entryApronW * 0.5, 0.022, swFrontZ + 0.16],
      [entryApronW * 0.5, 0.022, swFrontZ + 0.16],
      [entryApronW * 0.5, 0.162, frontZ + frontApron * 0.45],
      [-entryApronW * 0.5, 0.162, frontZ + frontApron * 0.45],
      shadeColor(colTravertine, 0.94),
      { groundY: 0.0 }
    );
    // Warm amber tactile warning pad inside apron curb
    const mbTc = poolGl.get(900);
    const padCols = Math.min(8, Math.max(4, Math.round(entryApronW * 1.8)));
    mbTc.addBox(0, 0.036, swFrontZ + 0.02, Math.min(entryApronW - 0.25, 2.2), 0.018, 0.34, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    for (let i = 0; i < padCols; i++) {
      const tx = -(Math.min(entryApronW - 0.45, 2.0) * 0.5) + (i / Math.max(1, padCols - 1)) * Math.min(entryApronW - 0.45, 2.0);
      mbTc.addCylinder(tx, 0.044, swFrontZ + 0.02, 0.032, 0.022, 0.018, 6, colUi, { groundY: 0.04, capBottom: false });
    }

    // Scored travertine sidewalk paving tiles along +Z front apron
    const nTilesX = clamp(Math.round(swW / 1.4), 4, 18);
    const tileW = swW / nTilesX;
    for (let i = 0; i < nTilesX; i++) {
      const tx = -swW * 0.5 + (i + 0.5) * tileW;
      const tone = i % 2 === 0 ? colConcrete : shadeColor(colTravertine, 0.90);
      mbSw.addBox(tx, 0.163, frontZ + frontApron * 0.26, tileW - 0.06, 0.008, frontApron * 0.46, tone, { groundY: 0.16 });
    }

    // Off-asphalt planter pit(s) + sculpted botanical shrub/tree (never blocking entrance_main!)
    const planterClearX = portalW * 0.5 + 0.62;
    const maxPlanterX = swW * 0.5 - 0.48;
    const treeH = clamp(Math.min(H * 0.48, Math.max(2.6, Math.min(W, D) * 0.52)), 2.5, 5.4);
    const hasWideFront = maxPlanterX > planterClearX + 0.12;
    const planterZ = swFrontZ - Math.min(0.75, frontApron * 0.42);
    const pitPositions = hasWideFront
      ? (W >= 18
        ? [[-maxPlanterX + 0.35, planterZ], [-Math.max(planterClearX + 0.6, maxPlanterX * 0.48), planterZ], [Math.max(planterClearX + 0.6, maxPlanterX * 0.48), planterZ], [maxPlanterX - 0.35, planterZ]]
        : [[-Math.min(maxPlanterX, planterClearX + 0.72), planterZ], [Math.min(maxPlanterX, planterClearX + 0.72), planterZ]])
      : [[-swW * 0.5 + 0.36, swFrontZ - 0.42], [swW * 0.5 - 0.36, swFrontZ - 0.42]];

    const mbIr = poolIr.get(1600);
    const mbBt = poolBt.get(3800);
    for (let i = 0; i < pitPositions.length; i++) {
      const [px, pz] = pitPositions[i];
      const pitR = hasWideFront ? clamp(Math.min(frontApron * 0.24, 0.62), 0.34, 0.62) : 0.28;
      // Recessed stone soil rim
      mbSt.addRing(px, 0.16, pz, pitR * 0.70, pitR, 0.18, 10, colCantera, { groundY: 0.16 });
      mbSt.addCylinder(px, 0.16, pz, pitR * 0.68, pitR * 0.68, 0.08, 10, colParota, { groundY: 0.16 });
      if (hasWideFront && (i === 0 || i === pitPositions.length - 1 || W >= 22)) {
        mbBt.addTreeCluster(px, 0.20, pz, 1, 0.35, treeH * (i % 2 === 0 ? 1.0 : 0.86), colParota, i % 2 === 0 ? colFoliage : colShrub, {
          seed: seed + i * 97,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: 0.16,
        });
      } else {
        // Compact sculpted shrub inside curb planter pit
        const sr = clamp(pitR * 0.82, 0.22, 0.42);
        mbBt.addSphere(px, 0.36 + sr * 0.6, pz, sr, sr * 0.92, sr, 5, 7, i % 2 === 0 ? colShrub : colFoliage, { groundY: 0.22 });
        mbBt.addSphere(px + sr * 0.35, 0.34 + sr * 0.4, pz - sr * 0.2, sr * 0.55, sr * 0.55, sr * 0.55, 4, 6, shadeColor(colFoliage, 1.08), { groundY: 0.22 });
      }
    }

    // Cast-iron bollards & pedestrian street lamp flanking entry apron (clear of portal)
    const bolX = Math.min(swW * 0.5 - 0.16, entryApronW * 0.5 + 0.22);
    for (const side of [-1, 1]) {
      const bx = side * bolX;
      mbIr.addLathe(bx, 0.16, swFrontZ - 0.22, [[0.10, 0], [0.09, 0.14], [0.075, 0.72], [0.09, 0.80], [0.0, 0.86]], 10, colIron, { groundY: 0.16 });
      poolGl.get(160).addRing(bx, 0.70, swFrontZ - 0.22, 0.072, 0.085, 0.05, 10, colAmber, { groundY: 0.68, aoStrength: 0.04 });
    }
    if (W >= 8.5) {
      const lx = Math.min(swW * 0.5 - 0.32, Math.max(portalW * 0.5 + 1.4, W * 0.38));
      const lSide = seed % 2 === 0 ? 1 : -1;
      mbIr.addLathe(lSide * lx, 0.16, swFrontZ - 0.28, [[0.16, 0], [0.13, 0.32], [0.075, 0.60], [0.055, 3.65]], 10, colIron, { groundY: 0.16 });
      mbIr.addTube([[lSide * lx, 3.72, swFrontZ - 0.28], [lSide * lx, 4.02, swFrontZ - 0.65], [lSide * lx, 3.92, swFrontZ - 0.96]], 0.022, 6, colBronze, { groundY: 3.6 });
      poolGl.get(220).addLathe(lSide * lx, 3.58, swFrontZ - 0.96, [[0.0, 0.0], [0.13, 0.12], [0.16, 0.26], [0.08, 0.34], [0.0, 0.36]], 10, colAmber, { groundY: 3.5, aoStrength: 0.02 });
    }

    nodeMap.set("banqueta_curb", scene.addNode({ name: "banqueta_curb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. building_mass (Stepped Guadalajara massing, hollow ground-floor +Z split around entrance_main!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("building_mass");
    const poolWall = createPrimPool(grp, matStucco, "mass_walls");
    const poolStone = createPrimPool(grp, matCantera, "mass_plinth_trim");
    const poolAcc = createPrimPool(grp, matWoodTerra, "mass_accents");
    groupRefs.building_mass = { grp, pools: [poolWall, poolStone, poolAcc] };

    const mbW = poolWall.get(3000);
    const mbS = poolStone.get(2000);
    const mbA = poolAcc.get(1200);

    const wallT = clamp(Math.min(W, D) * 0.06, 0.26, 0.42);
    const vestW = Math.min(W - wallT * 2.1, portalW + 0.60);
    const actualVestD = Math.min(D - wallT * 1.6, vestD);
    const bayW = Math.max(0.28, (W - portalW) * 0.5);
    const sideCoreW = Math.max(0.0, (W - vestW) * 0.5);
    const backCoreD = Math.max(0.0, D - actualVestD);

    // Grounded masonry foundation skirting (Y = 0.00..0.16) under walls (not crossing portal!)
    mbS.addBox(0, 0.08, backZ + backCoreD * 0.5, W, 0.16, Math.max(0.4, backCoreD), colDark, { groundY: 0.0 });
    mbS.addBox(-halfW + bayW * 0.5, 0.08, frontZ - actualVestD * 0.5, bayW, 0.16, actualVestD, colDark, { groundY: 0.0 });
    mbS.addBox(halfW - bayW * 0.5, 0.08, frontZ - actualVestD * 0.5, bayW, 0.16, actualVestD, colDark, { groundY: 0.0 });

    // Ground-floor +Z street wall STRICTLY SPLIT around entrance_main cutout (ZERO solid box across doorway!)
    mbW.addBox(-halfW + bayW * 0.5, baseY + gfH * 0.5, frontZ - wallT * 0.5, bayW, gfH, wallT, colMain, { groundY: baseY });
    mbW.addBox(halfW - bayW * 0.5, baseY + gfH * 0.5, frontZ - wallT * 0.5, bayW, gfH, wallT, colMain, { groundY: baseY });
    // Upper lintel/spandrel directly above entrance_main (Y in [portalTopY, gfTopY])
    const spandrelH = Math.max(0.16, gfTopY - portalTopY);
    mbW.addBox(0, portalTopY + spandrelH * 0.5, frontZ - wallT * 0.5, portalW + 0.08, spandrelH, wallT, colMain, { groundY: portalTopY });

    // Ground-floor interior solid volumes behind/beside the hollow vestibule (keeping vestibule 100% open!)
    if (sideCoreW > 0.08) {
      mbW.addBox(-halfW + sideCoreW * 0.5, baseY + gfH * 0.5, frontZ - wallT - (actualVestD - wallT) * 0.5, sideCoreW, gfH, Math.max(0.2, actualVestD - wallT), colMain, { groundY: baseY });
      mbW.addBox(halfW - sideCoreW * 0.5, baseY + gfH * 0.5, frontZ - wallT - (actualVestD - wallT) * 0.5, sideCoreW, gfH, Math.max(0.2, actualVestD - wallT), colMain, { groundY: baseY });
    }
    if (backCoreD > 0.08) {
      mbW.addBox(0, baseY + gfH * 0.5, backZ + backCoreD * 0.5, W, gfH, backCoreD, colMain, { groundY: baseY });
    }

    // Ground-floor protective stone dado/wainscot split around doorway on +Z and wrapping sides/rear
    const dadoH = Math.min(0.95, gfH * 0.25);
    mbS.addBox(-halfW + bayW * 0.5, baseY + dadoH * 0.5, frontZ + 0.025, bayW, dadoH, 0.06, colDark, { groundY: baseY });
    mbS.addBox(halfW - bayW * 0.5, baseY + dadoH * 0.5, frontZ + 0.025, bayW, dadoH, 0.06, colDark, { groundY: baseY });
    mbS.addBox(0, baseY + dadoH * 0.5, backZ - 0.025, W + 0.04, dadoH, 0.06, colDark, { groundY: baseY });
    mbS.addBox(-halfW - 0.025, baseY + dadoH * 0.5, 0, 0.06, dadoH, D + 0.04, colDark, { groundY: baseY });
    mbS.addBox(halfW + 0.025, baseY + dadoH * 0.5, 0, 0.06, dadoH, D + 0.04, colDark, { groundY: baseY });

    // Upper floor massing (Y >= gfTopY) with subtle Guadalajara stepped articulation
    for (let f = 0; f < upperFloors; f++) {
      const y0 = gfTopY + f * ufH;
      const isTopStep = f === upperFloors - 1 && (styleVariant === 2 || styleVariant === 3) && D >= 9.0;
      const stepBack = isTopStep ? clamp(D * 0.06, 0.3, 0.9) : 0.0;
      const flW = isTopStep ? W - 0.08 : W;
      const flD = D - stepBack;
      const flCz = -stepBack * 0.5;
      const flCol = (f % 2 === 1) ? colMainAlt : colMain;
      mbW.addBox(0, y0 + ufH * 0.5, flCz, flW, ufH, flD, flCol, { groundY: y0 });

      // Subtle architectural projecting bay or vertical accent fin wall on wider fronts
      if (W >= 12.0 && styleVariant !== 0) {
        const finW = clamp(W * 0.28, 3.2, 7.6);
        const sideSign = (styleVariant === 1) ? -1 : 1;
        const finX = styleVariant === 3 ? 0 : sideSign * (W * 0.24);
        mbW.addBox(finX, y0 + ufH * 0.5, frontZ - stepBack + 0.09, finW, ufH - 0.08, 0.18, shadeColor(colAccent, 0.96), { groundY: y0 });
      }
      // Subtle floor slab stringcourse lip on sides/rear
      mbS.addBox(0, y0 + 0.08, flCz, flW + 0.12, 0.16, flD + 0.12, colCantera, { groundY: y0 });
    }

    // Accent vertical corner quoins on neoclassical/casona variants
    if (styleVariant === 0 || styleVariant === 2) {
      const nQuoins = clamp(Math.round(H / 0.95), 6, 12);
      const qH = (H - baseY - 0.4) / nQuoins;
      for (let q = 0; q < nQuoins; q++) {
        const qy = baseY + 0.2 + (q + 0.5) * qH;
        const qw = q % 2 === 0 ? 0.34 : 0.22;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            mbA.addBox(sx * (halfW + 0.02), qy, sz * (frontZ + 0.02), qw, qH * 0.72, qw, shadeColor(colCantera, q % 2 === 0 ? 1.02 : 0.95), { groundY: baseY });
          }
        }
      }
    }

    // Top crowning wall frieze wrap just under azotea parapet
    mbS.addCorniceProfile(0, roofY - 0.34, 0, W, 0.30, null, colTravertine, {
      wrapRect: [W + 0.08, D + 0.08],
      height: 0.34,
      groundY: roofY - 0.4,
    });

    nodeMap.set("building_mass", scene.addNode({ name: "building_mass", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open walkable portal aligned to +Z with hollow vestibule, canopy & sconce)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolSt = createPrimPool(grp, matCantera, "ent_jambs_floor");
    const poolWd = createPrimPool(grp, matWoodTerra, "ent_doors_ceiling");
    const poolIr = createPrimPool(grp, matHerreria, "ent_canopy_hardware");
    const poolGl = createPrimPool(grp, matGlass, "ent_transom_leaves");
    const poolOl = createPrimPool(grp, matOledAmber, "ent_sconces_glow");
    groupRefs.entrance_main = { grp, pools: [poolSt, poolWd, poolIr, poolGl, poolOl] };

    const mbS = poolSt.get(1800);
    const mbWd = poolWd.get(1400);
    const mbIr = poolIr.get(1400);
    const mbGl = poolGl.get(400);
    const mbOl = poolOl.get(600);

    const hp = portalW * 0.5;
    const actualVestD = Math.min(D - 0.45, vestD);
    const vestBackZ = frontZ - actualVestD;
    const vestInnerW = Math.min(W - 0.56, portalW + 0.50);

    // Sculpted side jamb piers flanking portal opening (strictly outside [-hp, +hp])
    for (const side of [-1, 1]) {
      const px = side * (hp + 0.14);
      mbS.addBox(px, baseY + portalH * 0.5, frontZ + 0.04, 0.28, portalH, 0.42, colTravertine, { groundY: baseY });
      mbS.addBox(px, baseY + 0.22, frontZ + 0.08, 0.34, 0.44, 0.50, colDark, { groundY: baseY });
      mbS.addBox(px, portalTopY - 0.10, frontZ + 0.08, 0.34, 0.20, 0.48, colCantera, { groundY: portalTopY - 0.2 });

      // Swung-open recessed parota & bronze-glass door leaf parked flush inside vestibule
      const leafD = Math.min(1.05, actualVestD * 0.42);
      const leafX = side * (hp - 0.05);
      mbWd.addBox(leafX, baseY + portalH * 0.48, frontZ - leafD * 0.55, 0.07, portalH * 0.94, leafD, colParota, { groundY: baseY });
      mbGl.addBox(leafX - side * 0.04, baseY + portalH * 0.58, frontZ - leafD * 0.55, 0.02, portalH * 0.50, leafD * 0.72, colAmber, { groundY: baseY });
      mbIr.addCylinder(leafX - side * 0.07, baseY + 0.95, frontZ - leafD * 0.85, 0.018, 0.018, 0.65, 6, colBronze, { groundY: baseY + 0.9 });
    }

    // Lintel architrave & sculpted canopy STRICTLY ABOVE portalTopY!
    mbS.addBox(0, portalTopY + 0.14, frontZ + 0.08, portalW + 0.72, 0.28, 0.48, colTravertine, { groundY: portalTopY });
    const canopyD = clamp(frontApron * 0.58, 0.72, 1.48);
    if (canopyVariant === 0) {
      // Parota-slat & bronze-fascia marquee canopy
      mbIr.addBox(0, portalTopY + 0.30, frontZ + canopyD * 0.5, portalW + 1.05, 0.16, canopyD, colIron, { groundY: portalTopY });
      const nSlats = clamp(Math.round((portalW + 0.8) / 0.22), 8, 18);
      for (let s = 0; s < nSlats; s++) {
        const sx = -(portalW + 0.7) * 0.5 + (s / (nSlats - 1)) * (portalW + 0.7);
        mbWd.addBox(sx, portalTopY + 0.20, frontZ + canopyD * 0.48, 0.08, 0.05, canopyD * 0.90, colParotaLight, { groundY: portalTopY });
      }
    } else if (canopyVariant === 1) {
      // Stepped cantera pediment hood with terracotta roof trim
      mbS.addBox(0, portalTopY + 0.32, frontZ + canopyD * 0.46, portalW + 1.15, 0.22, canopyD * 0.92, colCantera, { groundY: portalTopY });
      mbWd.addBox(0, portalTopY + 0.46, frontZ + canopyD * 0.44, portalW + 1.24, 0.10, canopyD * 0.98, colTerracotta, { groundY: portalTopY + 0.3 });
    } else {
      // Brushed bronze glass overhang supported by tension rods
      mbIr.addBox(0, portalTopY + 0.26, frontZ + canopyD * 0.5, portalW + 0.95, 0.09, canopyD, colBronze, { groundY: portalTopY });
      mbGl.addBox(0, portalTopY + 0.28, frontZ + canopyD * 0.5, portalW + 0.80, 0.04, canopyD * 0.88, colAmber, { groundY: portalTopY });
      for (const side of [-1, 1]) {
        mbIr.addTube([[side * (hp + 0.35), portalTopY + 0.30, frontZ + canopyD * 0.86], [side * (hp + 0.35), portalTopY + 0.78, frontZ + 0.05]], 0.018, 6, colIron, { groundY: portalTopY });
      }
    }

    // Hollow walkable vestibule interior: floor, left wall, right wall, back wall, ceiling
    mbS.addBox(0, baseY + 0.012, frontZ - actualVestD * 0.5, vestInnerW, 0.024, actualVestD + 0.12, colTravertine, { groundY: baseY });
    mbS.addBox(0, baseY + 0.018, frontZ + 0.18, portalW + 0.20, 0.028, 0.38, colCantera, { groundY: baseY });
    mbS.addBox(-vestInnerW * 0.5 + 0.05, baseY + portalH * 0.5, frontZ - actualVestD * 0.5, 0.10, portalH + 0.08, actualVestD, colIvory, { groundY: baseY });
    mbS.addBox(vestInnerW * 0.5 - 0.05, baseY + portalH * 0.5, frontZ - actualVestD * 0.5, 0.10, portalH + 0.08, actualVestD, colIvory, { groundY: baseY });
    mbWd.addBox(0, baseY + portalH * 0.5, vestBackZ + 0.05, vestInnerW, portalH + 0.08, 0.10, colParota, { groundY: baseY });
    mbWd.addBox(0, portalTopY + 0.06, frontZ - actualVestD * 0.5, vestInnerW, 0.12, actualVestD, colParotaLight, { groundY: portalTopY });

    // Subtle interior wainscoting rails + decorative recessed entry door at rear of vestibule
    mbIr.addBox(0, baseY + 1.18, vestBackZ + 0.13, Math.min(1.65, vestInnerW * 0.55), 2.15, 0.06, colBronze, { groundY: baseY });
    mbWd.addBox(0, baseY + 1.15, vestBackZ + 0.17, Math.min(1.42, vestInnerW * 0.46), 2.02, 0.04, shadeColor(colParota, 0.78), { groundY: baseY });

    // Warm-amber exterior flanking sconces + interior ceiling OLED pendant light
    for (const side of [-1, 1]) {
      const sx = side * (hp + 0.18);
      mbIr.addBox(sx, baseY + 2.38, frontZ + 0.30, 0.12, 0.24, 0.10, colIron, { groundY: baseY + 2.2 });
      mbOl.addBox(sx, baseY + 2.38, frontZ + 0.36, 0.08, 0.18, 0.05, colAmber, { groundY: baseY + 2.2, aoStrength: 0.02 });
    }
    mbOl.addRing(0, portalTopY - 0.14, frontZ - actualVestD * 0.52, 0.28, 0.36, 0.05, 16, colAmber, { groundY: portalTopY - 0.3, aoStrength: 0.02 });
    mbIr.addCylinder(0, portalTopY - 0.09, frontZ - actualVestD * 0.52, 0.018, 0.018, 0.16, 6, colBronze, { groundY: portalTopY - 0.2 });

    // Address plaque glowing accent band above canopy
    mbIr.addBox(0, portalTopY + 0.58, frontZ + 0.07, 0.92, 0.22, 0.06, colIron, { groundY: portalTopY + 0.4 });
    mbOl.addBox(0, portalTopY + 0.58, frontZ + 0.105, 0.80, 0.12, 0.02, colUi, { groundY: portalTopY + 0.4, aoStrength: 0.02 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. facade_windows (Recessed framed windows, muntins, pilasters, balconies, stringcourses!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("facade_windows");
    const poolSt = createPrimPool(grp, matCantera, "win_stone_trim");
    const poolWd = createPrimPool(grp, matWoodTerra, "win_frames_shutters");
    const poolGl = createPrimPool(grp, matGlass, "win_glass");
    const poolIr = createPrimPool(grp, matHerreria, "win_herreria");
    groupRefs.facade_windows = { grp, pools: [poolSt, poolWd, poolGl, poolIr] };

    const mbSt = poolSt.get(3200);
    const frontClearHalf = portalW * 0.5 + 0.34;
    const bayW = Math.max(0.28, (W - portalW) * 0.5);

    // Ground-floor stringcourse band SPLIT around portal (never crossing doorway) + upper floor bands
    mbSt.addBox(0, gfTopY + 0.07, frontZ + 0.11, W + 0.14, 0.16, 0.22, colTravertine, { groundY: gfTopY });
    for (let f = 1; f < upperFloors; f++) {
      const fy = gfTopY + f * ufH;
      mbSt.addBox(0, fy + 0.06, frontZ + 0.09, W + 0.12, 0.14, 0.18, colTravertine, { groundY: fy });
    }

    // Pilasters framing +Z facade (split cleanly around ground-floor portal!)
    const nPilasters = clamp(Math.round(W / 3.8) + 1, 2, 10);
    for (let i = 0; i < nPilasters; i++) {
      const px = -halfW + 0.20 + (i / Math.max(1, nPilasters - 1)) * (W - 0.40);
      if (Math.abs(px) > frontClearHalf) {
        mbSt.addBox(px, baseY + gfH * 0.5, frontZ + 0.065, 0.22, gfH, 0.13, colCantera, { groundY: baseY });
      }
      mbSt.addBox(px, gfTopY + (roofY - gfTopY) * 0.5, frontZ + 0.065, 0.22, roofY - gfTopY - 0.1, 0.13, colCantera, { groundY: gfTopY });
    }

    // +Z Ground-floor windows on left/right bays (strictly clear of portal!)
    const sideSpace = halfW - frontClearHalf - 0.15;
    if (sideSpace >= 1.25) {
      const gfWinCols = clamp(Math.floor(sideSpace / 2.9), 1, 3);
      const gfWinW = clamp(sideSpace / gfWinCols - 0.72, 0.95, 1.85);
      const gfWinH = clamp(gfH * 0.54, 1.35, 2.05);
      for (const side of [-1, 1]) {
        for (let k = 0; k < gfWinCols; k++) {
          const cx = side * (frontClearHalf + 0.12 + ((k + 0.5) / gfWinCols) * sideSpace);
          addFramedWindow(poolSt, poolWd, poolGl, poolIr, {
            cx, cy: baseY + Math.max(1.65, gfH * 0.52), cz: frontZ,
            w: gfWinW, h: gfWinH, nx: 0, nz: 1,
            colTrim: colTravertine, colSill: colCantera, colFrame: colParota,
            colGlass: colAmber, colIron, style: styleVariant % 3,
            balcony: false, muntinCols: 2, muntinRows: 2, groundY: baseY,
            withShutters: (styleVariant === 0 && gfWinW <= 1.35), shutterCol: colAccent,
          });
        }
      }
    }

    // +Z Upper-floor windows & wrought-iron balconies across full width (capped for huge footprints!)
    const frontCols = clamp(Math.floor(W / 3.4), 1, 9);
    const fStep = W / frontCols;
    const ufWinW = clamp(fStep * 0.44, 1.05, 1.95);
    const ufWinH = clamp(ufH * 0.58, 1.45, 2.15);
    for (let f = 0; f < upperFloors; f++) {
      const wy = gfTopY + f * ufH + ufH * 0.50;
      for (let i = 0; i < frontCols; i++) {
        const cx = -halfW + (i + 0.5) * fStep;
        addFramedWindow(poolSt, poolWd, poolGl, poolIr, {
          cx, cy: wy, cz: frontZ,
          w: ufWinW, h: ufWinH, nx: 0, nz: 1,
          colTrim: colTravertine, colSill: colCantera, colFrame: colParota,
          colGlass: colAmber, colIron, style: styleVariant % 3,
          balcony: true, balconyDepth: clamp(Math.min(frontApron * 0.30, 0.62), 0.44, 0.62),
          muntinCols: 2, muntinRows: 3, groundY: gfTopY + f * ufH,
          withShutters: (styleVariant === 2 && ufWinW <= 1.45), shutterCol: colAccent,
          balusterCount: W < 10 ? 7 : 5,
        });
      }
    }

    // -Z Rear facade fenestration (capped!)
    const rearCols = clamp(Math.floor(W / 4.2), 1, 7);
    const rStep = W / rearCols;
    const rWinW = clamp(rStep * 0.38, 0.95, 1.75);
    for (let f = 0; f < floors; f++) {
      const fy0 = f === 0 ? baseY : gfTopY + (f - 1) * ufH;
      const fh = f === 0 ? gfH : ufH;
      for (let i = 0; i < rearCols; i++) {
        const cx = -halfW + (i + 0.5) * rStep;
        addFramedWindow(poolSt, poolWd, poolGl, poolIr, {
          cx, cy: fy0 + fh * 0.52, cz: backZ,
          w: rWinW, h: clamp(fh * 0.48, 1.25, 1.85), nx: 0, nz: -1,
          colTrim: colTravertine, colSill: colCantera, colFrame: colParota,
          colGlass: colAmber, colIron, style: 0, balcony: false,
          muntinCols: 2, muntinRows: 2, groundY: fy0,
        });
      }
    }

    // -X & +X Side facade fenestration (capped!)
    const sideCols = clamp(Math.floor(D / 4.4), 1, 5);
    const sStep = D / sideCols;
    const sWinW = clamp(sStep * 0.36, 0.92, 1.65);
    for (const sx of [-1, 1]) {
      for (let f = 0; f < floors; f++) {
        const fy0 = f === 0 ? baseY : gfTopY + (f - 1) * ufH;
        const fh = f === 0 ? gfH : ufH;
        for (let i = 0; i < sideCols; i++) {
          const cz = backZ + (i + 0.5) * sStep;
          addFramedWindow(poolSt, poolWd, poolGl, poolIr, {
            cx: sx * halfW, cy: fy0 + fh * 0.52, cz,
            w: sWinW, h: clamp(fh * 0.48, 1.25, 1.85), nx: sx, nz: 0,
            colTrim: colTravertine, colSill: colCantera, colFrame: colParota,
            colGlass: colAmber, colIron, style: 0,
            balcony: f > 0 && sideCols <= 3 && D >= 6.5,
            balconyDepth: 0.46, muntinCols: 2, muntinRows: 2, groundY: fy0,
          });
        }
      }
    }

    // Sculpted cornice dentil blocks beneath roofline along all 4 sides
    const nDentX = clamp(Math.round(W / 0.65), 8, 28);
    const nDentZ = clamp(Math.round(D / 0.65), 8, 24);
    const mbDn = poolSt.get(4000);
    for (let i = 0; i < nDentX; i++) {
      const dx = -halfW + 0.18 + (i / Math.max(1, nDentX - 1)) * (W - 0.36);
      mbDn.addBox(dx, roofY - 0.40, frontZ + 0.10, 0.14, 0.14, 0.16, colTravertine, { groundY: roofY - 0.5 });
      mbDn.addBox(dx, roofY - 0.40, backZ - 0.10, 0.14, 0.14, 0.16, colTravertine, { groundY: roofY - 0.5 });
    }
    for (let i = 0; i < nDentZ; i++) {
      const dz = backZ + 0.18 + (i / Math.max(1, nDentZ - 1)) * (D - 0.36);
      mbDn.addBox(-halfW - 0.10, roofY - 0.40, dz, 0.16, 0.14, 0.14, colTravertine, { groundY: roofY - 0.5 });
      mbDn.addBox(halfW + 0.10, roofY - 0.40, dz, 0.16, 0.14, 0.14, colTravertine, { groundY: roofY - 0.5 });
    }

    nodeMap.set("facade_windows", scene.addNode({ name: "facade_windows", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_roof (Waterproof slab, parapet + coping, bulkhead/pergola, tinaco, solar heater, HVAC!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_roof");
    const poolSlab = createPrimPool(grp, matWoodTerra, "roof_slab_pergola");
    const poolWall = createPrimPool(grp, matStucco, "roof_parapet_bulkhead");
    const poolStone = createPrimPool(grp, matCantera, "roof_coping");
    const poolMetal = createPrimPool(grp, matHerreria, "roof_tinaco_solar_hvac");
    const poolGlass = createPrimPool(grp, matGlass, "roof_skylight");
    groupRefs.azotea_roof = { grp, pools: [poolSlab, poolWall, poolStone, poolMetal, poolGlass] };

    const mbSl = poolSlab.get(2000);
    const mbWp = poolWall.get(1800);
    const mbCp = poolStone.get(1600);
    const mbMt = poolMetal.get(3800);
    const mbGl = poolGlass.get(800);

    const parH = clamp(0.72 + (seed % 3) * 0.12, 0.72, 1.02);
    const parT = 0.24;

    // Waterproof terracotta or elastomeric white rooftop slab
    mbSl.addBox(0, roofY + 0.04, 0, W - 0.18, 0.08, D - 0.18, colRoofMembrane, { groundY: roofY });

    // Stepped perimeter parapet walls + cantera coping caps
    mbWp.addBox(0, roofY + parH * 0.5, frontZ - parT * 0.5, W, parH, parT, colMain, { groundY: roofY });
    mbWp.addBox(0, roofY + parH * 0.5, backZ + parT * 0.5, W, parH, parT, colMain, { groundY: roofY });
    mbWp.addBox(-halfW + parT * 0.5, roofY + parH * 0.5, 0, parT, parH, Math.max(0.4, D - parT * 2), colMain, { groundY: roofY });
    mbWp.addBox(halfW - parT * 0.5, roofY + parH * 0.5, 0, parT, parH, Math.max(0.4, D - parT * 2), colMain, { groundY: roofY });

    mbCp.addBox(0, roofY + parH + 0.045, frontZ - parT * 0.5, W + 0.08, 0.09, parT + 0.10, colTravertine, { groundY: roofY + parH });
    mbCp.addBox(0, roofY + parH + 0.045, backZ + parT * 0.5, W + 0.08, 0.09, parT + 0.10, colTravertine, { groundY: roofY + parH });
    mbCp.addBox(-halfW + parT * 0.5, roofY + parH + 0.045, 0, parT + 0.10, 0.09, D + 0.08, colTravertine, { groundY: roofY + parH });
    mbCp.addBox(halfW - parT * 0.5, roofY + parH + 0.045, 0, parT + 0.10, 0.09, D + 0.08, colTravertine, { groundY: roofY + parH });

    // Front stepped crest parapet accent on street side
    const crestW = Math.min(W * 0.56, 8.2);
    mbWp.addBox(0, roofY + parH + 0.18, frontZ - parT * 0.5, crestW, 0.32, parT, colAccent, { groundY: roofY + parH });
    mbCp.addBox(0, roofY + parH + 0.37, frontZ - parT * 0.5, crestW + 0.14, 0.07, parT + 0.10, colTravertine, { groundY: roofY + parH + 0.3 });

    // Parapet drainage gargoyle/scupper spouts
    for (const sx of [-1, 1]) {
      mbMt.addBox(sx * (halfW + 0.08), roofY + 0.18, frontZ - 0.55, 0.24, 0.08, 0.10, colIron, { groundY: roofY });
    }

    // Stair bulkhead OR rooftop parota pergola (scaled cleanly to footprint)
    if (W >= 8.0 && D >= 6.8 && roofVariant % 2 === 0) {
      const bhW = clamp(W * 0.22, 1.8, 3.8);
      const bhD = clamp(D * 0.24, 1.8, 3.6);
      const bhH = 2.05;
      const bhX = -halfW + bhW * 0.5 + 0.8;
      const bhZ = backZ + bhD * 0.5 + 0.8;
      mbWp.addBox(bhX, roofY + bhH * 0.5, bhZ, bhW, bhH, bhD, colMainAlt, { groundY: roofY });
      mbCp.addBox(bhX, roofY + bhH + 0.05, bhZ, bhW + 0.22, 0.10, bhD + 0.22, colTravertine, { groundY: roofY + bhH });
      mbSl.addBox(bhX + bhW * 0.5 + 0.03, roofY + 0.96, bhZ, 0.06, 1.85, 0.82, colParota, { groundY: roofY });
    } else {
      const pgW = clamp(W * 0.42, 1.6, 5.2);
      const pgD = clamp(D * 0.34, 1.4, 3.6);
      const pgH = 1.95;
      const pgX = -halfW + pgW * 0.5 + 0.55;
      const pgZ = frontZ - pgD * 0.5 - 0.72;
      for (const px of [-pgW * 0.46, pgW * 0.46]) {
        for (const pz of [-pgD * 0.44, pgD * 0.44]) {
          mbMt.addBox(pgX + px, roofY + pgH * 0.5, pgZ + pz, 0.10, pgH, 0.10, colIron, { groundY: roofY });
        }
      }
      const nBeams = clamp(Math.round(pgW / 0.45), 4, 10);
      for (let b = 0; b < nBeams; b++) {
        const bx = pgX - pgW * 0.48 + (b / Math.max(1, nBeams - 1)) * pgW * 0.96;
        mbSl.addBox(bx, roofY + pgH + 0.04, pgZ, 0.07, 0.10, pgD + 0.18, colParotaLight, { groundY: roofY + pgH });
      }
    }

    // Lathed tinaco water tank on elevated steel tripod stand
    const tnX = clamp(halfW - 1.05, 0.35, halfW - 0.80);
    const tnZ = clamp(backZ + 1.15, backZ + 0.78, -0.35);
    const standH = 0.62;
    mbMt.addBox(tnX, roofY + 0.06, tnZ, 1.02, 0.06, 1.02, colIron, { groundY: roofY });
    for (const lx of [-0.36, 0.36]) {
      for (const lz of [-0.36, 0.36]) {
        mbMt.addCylinder(tnX + lx, roofY + 0.08, tnZ + lz, 0.032, 0.028, standH, 6, colIron, { groundY: roofY });
      }
    }
    mbMt.addBox(tnX, roofY + standH + 0.06, tnZ, 0.96, 0.06, 0.96, colBronze, { groundY: roofY + standH });
    poolWall.get(800).addLathe(tnX, roofY + standH + 0.08, tnZ, [
      [0.0, 0.0], [0.42, 0.0], [0.46, 0.12], [0.46, 0.42], [0.43, 0.50], [0.46, 0.58], [0.46, 0.94], [0.36, 1.08], [0.16, 1.12], [0.16, 1.24], [0.0, 1.25],
    ], 16, colTinaco, { groundY: roofY + standH });

    // Solar water heater (strictly warm bronze/charcoal/copper — ZERO cool blue!)
    const shX = clamp(halfW - 1.35, -0.6, halfW - 0.92);
    const shZ = clamp(0.65, backZ + 2.1, frontZ - 0.95);
    const shW = clamp(Math.min(W * 0.28, 1.55), 0.95, 1.55);
    mbMt.addCylinder(shX - shW * 0.42, roofY + 0.08, shZ - 0.22, 0.03, 0.03, 0.68, 6, colIron, { groundY: roofY });
    mbMt.addCylinder(shX + shW * 0.42, roofY + 0.08, shZ - 0.22, 0.03, 0.03, 0.68, 6, colIron, { groundY: roofY });
    // Horizontal insulated bronze-charcoal tank cylinder approximated via rotated tubes/box + caps
    mbMt.addBox(shX, roofY + 0.78, shZ - 0.22, shW, 0.34, 0.34, shadeColor(colBronze, 0.92), { groundY: roofY + 0.6 });
    const nTubes = clamp(Math.round(shW / 0.16), 5, 10);
    for (let t = 0; t < nTubes; t++) {
      const tx = shX - shW * 0.44 + (t / Math.max(1, nTubes - 1)) * shW * 0.88;
      mbMt.addTube([[tx, roofY + 0.66, shZ - 0.10], [tx, roofY + 0.22, shZ + 0.62]], 0.034, 6, colIron, { groundY: roofY + 0.1 });
    }
    mbMt.addBox(shX, roofY + 0.20, shZ + 0.62, shW, 0.06, 0.08, colBronze, { groundY: roofY + 0.1 });

    // Screened HVAC unit
    const hvX = clamp(-halfW + 1.05, -halfW + 0.75, -0.35);
    const hvZ = clamp(backZ + 1.05, backZ + 0.75, -0.30);
    mbMt.addBox(hvX, roofY + 0.36, hvZ, 0.88, 0.62, 0.56, shadeColor(colIvory, 0.86), { groundY: roofY });
    mbMt.addRing(hvX - 0.16, roofY + 0.66, hvZ, 0.12, 0.22, 0.04, 12, colIron, { groundY: roofY + 0.6 });
    // Louvered warm parota privacy screen around HVAC
    for (let l = 0; l < 4; l++) {
      mbSl.addBox(hvX, roofY + 0.22 + l * 0.15, hvZ + 0.38, 1.08, 0.07, 0.04, colParota, { groundY: roofY });
    }

    // Small glazed skylight pyramid near center if space permits
    if (W >= 6.0 && D >= 6.0) {
      mbCp.addBox(0, roofY + 0.16, 0.1, 1.45, 0.20, 1.45, colTravertine, { groundY: roofY });
      mbGl.addLathe(0, roofY + 0.26, 0.1, [[0.92, 0.0], [0.46, 0.28], [0.0, 0.50]], 4, colAmber, { phase: Math.PI * 0.25, groundY: roofY + 0.24 });
    }

    nodeMap.set("azotea_roof", scene.addNode({ name: "azotea_roof", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Deterministic Architectural Detail Enrichment (Guarantees exact Wave-17 triangle band!)
  // =========================================================================
  const getTotalTris = () =>
    countGroupTris(groupRefs.banqueta_curb) +
    countGroupTris(groupRefs.building_mass) +
    countGroupTris(groupRefs.entrance_main) +
    countGroupTris(groupRefs.facade_windows) +
    countGroupTris(groupRefs.azotea_roof);

  let currentTris = getTotalTris();
  const parTopCoping = roofY + clamp(0.72 + (seed % 3) * 0.12, 0.72, 1.02) + 0.08;

  if (currentTris < aimTris) {
    // 6a. Rooftop terracotta barrel-tile accent ribs / elastomeric deck ribs
    const roofPool = groupRefs.azotea_roof.pools[0];
    const mbRibs = roofPool.get(16000);
    const ribCourses = clamp(Math.ceil((aimTris - currentTris) / 96), 4, 28);
    const spanX = Math.max(2.0, W - 0.9);
    const spanZ = Math.max(1.8, D - 0.9);
    for (let r = 0; r < ribCourses && getTotalTris() < aimTris; r++) {
      const rz = -spanZ * 0.46 + (r / Math.max(1, ribCourses - 1)) * spanZ * 0.92;
      const nSegs = 6;
      const segW = (spanX * 0.90) / nSegs;
      for (let s = 0; s < nSegs; s++) {
        const rx = -spanX * 0.45 + (s + 0.5) * segW;
        mbRibs.addBox(rx, roofY + 0.095, rz, segW * 0.88, 0.032, 0.08, shadeColor(colRoofMembrane, 0.92 + ((r + s) % 3) * 0.04), { groundY: roofY });
      }
    }
    currentTris = getTotalTris();
  }

  if (currentTris < aimTris) {
    // 6b. Wrought-iron herreria parapet cresting finials mounted flush on coping cap
    const irPool = groupRefs.facade_windows.pools[3];
    const nFin = clamp(Math.round(W / 0.65), 8, 22);
    for (const fz of [frontZ - 0.12, backZ + 0.12]) {
      if (getTotalTris() >= aimTris) break;
      const mbGr = irPool.get(4000);
      for (let i = 0; i < nFin && getTotalTris() < aimTris; i++) {
        const fx = -halfW + 0.30 + (i / Math.max(1, nFin - 1)) * (W - 0.60);
        mbGr.addCylinder(fx, parTopCoping, fz, 0.016, 0.010, 0.24, 6, colIron, { groundY: parTopCoping, capBottom: false });
        mbGr.addSphere(fx, parTopCoping + 0.25, fz, 0.026, 0.030, 0.026, 4, 6, colBronze, { groundY: parTopCoping });
      }
    }
    currentTris = getTotalTris();
  }

  if (currentTris < aimTris) {
    // 6c. Crisp sculpted travertine stone rustication courses along -X/+X corner piers
    const stPool = groupRefs.facade_windows.pools[0];
    const courses = clamp(Math.ceil((aimTris - currentTris) / 72), 4, 34);
    for (let c = 0; c < courses && getTotalTris() < aimTris; c++) {
      const mbRust = stPool.get(2000);
      const ry = baseY + 0.24 + (c / courses) * (H - baseY - 0.85);
      for (const sx of [-1, 1]) {
        for (let b = 0; b < 3; b++) {
          const z = backZ + 0.22 + b * 0.24;
          mbRust.addBox(sx * (halfW + 0.015), ry, z, 0.04, 0.08, 0.16, shadeColor(colCantera, 0.94 + (c % 2) * 0.06), { groundY: baseY });
        }
      }
    }
    currentTris = getTotalTris();
  }

  if (currentTris < aimTris) {
    // 6d. Flush courtyard/sidewalk stone pavers tucked cleanly along +Z/-Z banqueta aprons
    const swPool = groupRefs.banqueta_curb.pools[0];
    const cols = 16;
    const rows = clamp(Math.ceil((aimTris - currentTris) / (cols * 12)), 2, 18);
    for (let r = 0; r < rows && getTotalTris() < aimTris; r++) {
      const mbPv = swPool.get(6000);
      const pz = frontZ + frontApron * 0.54 + (r / Math.max(1, rows - 1)) * Math.max(0.28, frontApron * 0.34);
      for (let ix = 0; ix < cols && getTotalTris() < aimTris; ix++) {
        const px = -swW * 0.45 + (ix / (cols - 1)) * swW * 0.90;
        if (Math.abs(px) < portalW * 0.5 + 0.35) continue;
        mbPv.addBox(px, 0.164, pz, Math.min(0.26, (swW * 0.78) / cols), 0.008, 0.072, shadeColor(colConcrete, 0.88 + ((r + ix) % 3) * 0.05), { groundY: 0.16 });
      }
    }
  }

  // Assemble root hierarchy strictly matching entry.requiredParts
  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) throw new Error(`Missing required part node: ${partName}`);
    return idx;
  });

  const rootName = `${entry.id}_Root`;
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
    uiAccentHex: accentUiHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: extractStreetName(entry),
        side: "+Z",
        localX: 0,
        localZ: Number(frontZ.toFixed(2)),
        widthM: portalW,
        heightM: portalH,
        hollowDepthM: vestD,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}: tris=${stats.triangles} kb=${stats.kb} minY=${stats.bboxMin[1]} maxY=${stats.bboxMax[1]}`);
}

buildShard();
