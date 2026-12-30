#!/usr/bin/env node
/**
 * Wave-10 Guadalajara Block Shard Builder: B0367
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
const SHARD_ID = "B0367";
const BUILDER_NAME = "build_B0367.mjs";
const AUTHOR_ALIAS = "agyr";
const WARM_ACCENTS = ["#FF6B00", "#D8914E", "#FFB74D", "#2D6A4F"];

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function isCoolBlueHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function sanitizeHex(hex, fallback) {
  const s = String(hex || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s) && !isCoolBlueHex(s)) return s.toUpperCase();
  return fallback;
}

function makeRng(seed) {
  let state = (Math.floor(seed) >>> 0) || 1337;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

function countSceneTris(scene) {
  let sum = 0;
  for (const g of scene.meshGroups) {
    for (const p of g.primitives) sum += p.triangleCount;
  }
  return sum;
}

function addFramedOpening(
  pools,
  wx,
  wy,
  wz,
  ow,
  oh,
  nx,
  nz,
  cols,
  isStorefront,
  hasBalcony,
  hasGrille,
  archVariant,
  trimCol,
  metalCol,
  glassCol,
  accentCol,
  woodCol,
  foliageCol,
  opts = {}
) {
  const yaw = Math.atan2(nx, nz);
  const tx = nz;
  const tz = -nx;
  const mbSt = pools.stone.get(400);
  const mbMt = pools.metal.get(900);
  const mbGl = pools.glass.get(200);
  const mbWd = pools.wood.get(300);
  const mbPl = pools.plant.get(600);
  const mbOl = pools.glow.get(120);

  const groundY = opts.groundY ?? 0.0;
  const frameD = isStorefront ? 0.20 : 0.16;
  const trimW = isStorefront ? 0.14 : 0.12;
  const hw = ow * 0.5;
  const hh = oh * 0.5;

  const at = (lx, ly, lz) => [wx + tx * lx + nx * lz, wy + ly, wz + tz * lx + nz * lz];

  // Recessed interior dark backing plane + tinted warm amber-bronze glazing
  const bkP = at(0, 0, -0.02);
  mbGl.addBox(bkP[0], bkP[1], bkP[2], Math.max(0.18, ow - trimW * 1.1), Math.max(0.24, oh - trimW * 1.1), 0.04, glassCol, {
    yaw,
    groundY,
  });

  // Sculpted stone/cantera surround: jambs, sill, lintel/hood molding
  const jlP = at(-hw + trimW * 0.5, 0, frameD * 0.4);
  const jrP = at(hw - trimW * 0.5, 0, frameD * 0.4);
  mbSt.addBox(jlP[0], jlP[1], jlP[2], trimW, oh + 0.06, frameD, trimCol, { yaw, groundY });
  mbSt.addBox(jrP[0], jrP[1], jrP[2], trimW, oh + 0.06, frameD, trimCol, { yaw, groundY });

  const sillD = isStorefront ? 0.22 : 0.28;
  const sillP = at(0, -hh - 0.05, sillD * 0.48);
  mbSt.addBox(sillP[0], sillP[1], sillP[2], ow + 0.22, 0.11, sillD, shadeColor(trimCol, 1.03), { yaw, groundY });

  const headP = at(0, hh + 0.06, frameD * 0.52);
  mbSt.addBox(headP[0], headP[1], headP[2], ow + 0.24, 0.13, frameD + 0.08, shadeColor(trimCol, 1.05), { yaw, groundY });

  if (!isStorefront && archVariant && ow >= 0.95) {
    // Classic Guadalajara stepped hood lintel with central keystone
    const hoodP = at(0, hh + 0.18, frameD * 0.65);
    mbSt.addBox(hoodP[0], hoodP[1], hoodP[2], ow + 0.34, 0.09, frameD + 0.14, shadeColor(trimCol, 1.07), { yaw, groundY });
    const keyP = at(0, hh + 0.10, frameD * 0.85);
    mbSt.addBox(keyP[0], keyP[1], keyP[2], 0.16, 0.24, 0.12, accentCol, { yaw, groundY });
  }

  // Mullions and transom muntins inside opening
  const innerW = Math.max(0.20, ow - trimW * 1.8);
  const innerH = Math.max(0.26, oh - trimW * 1.6);
  const nCols = Math.max(1, cols);
  for (let c = 1; c < nCols; c++) {
    const mx = -innerW * 0.5 + (innerW * c) / nCols;
    const mp = at(mx, 0, 0.03);
    mbMt.addBox(mp[0], mp[1], mp[2], isStorefront ? 0.055 : 0.04, innerH, 0.07, metalCol, { yaw, groundY });
  }
  const nRows = isStorefront ? 2 : oh > 1.75 ? 3 : 2;
  for (let r = 1; r < nRows; r++) {
    const my = -innerH * 0.5 + (innerH * r) / nRows;
    const mp = at(0, my, 0.03);
    mbMt.addBox(mp[0], mp[1], mp[2], innerW, isStorefront ? 0.05 : 0.038, 0.07, metalCol, { yaw, groundY });
  }

  if (isStorefront) {
    // Ground-floor commercial kickplate + projecting bronze awning canopy + warm OLED cove strip
    const kickP = at(0, -hh + 0.22, 0.06);
    mbSt.addBox(kickP[0], kickP[1], kickP[2], innerW + 0.06, 0.42, 0.14, shadeColor(trimCol, 0.86), { yaw, groundY });
    const awnD = opts.awningDepth ?? 0.92;
    const awnP = at(0, hh + 0.24, awnD * 0.5 + 0.04);
    mbMt.addBox(awnP[0], awnP[1], awnP[2], ow + 0.28, 0.11, awnD, metalCol, { yaw, groundY: wy + hh });
    const edgeP = at(0, hh + 0.24, awnD + 0.06);
    mbWd.addBox(edgeP[0], edgeP[1], edgeP[2], ow + 0.30, 0.14, 0.06, accentCol, { yaw, groundY: wy + hh });
    const coveP = at(0, hh + 0.16, awnD * 0.65);
    mbOl.addBox(coveP[0], coveP[1], coveP[2], Math.max(0.3, ow - 0.15), 0.025, 0.06, hexToLinear("#FFB74D"), {
      yaw,
      groundY: wy + hh,
      aoStrength: 0.03,
    });
  } else if (hasBalcony && ow >= 1.05) {
    // Cantilevered Guadalajara stone balcony slab with herreria guardrail + planter trough
    const bd = clamp(opts.balconyDepth ?? 0.72, 0.48, 0.92);
    const slabW = ow + 0.56;
    const slabP = at(0, -hh - 0.10, bd * 0.5 + 0.04);
    mbSt.addBox(slabP[0], slabP[1], slabP[2], slabW, 0.18, bd, shadeColor(trimCol, 1.02), { yaw, groundY: wy - hh });

    // Corbel brackets underneath slab
    for (const side of [-1, 1]) {
      const corP = at(side * (slabW * 0.36), -hh - 0.26, bd * 0.42);
      mbSt.addBox(corP[0], corP[1], corP[2], 0.14, 0.22, bd * 0.72, shadeColor(trimCol, 0.90), { yaw, groundY: wy - hh });
    }

    // Herreria top/bottom tubular rails + balusters
    const railH = 0.88;
    const rx = slabW * 0.5 - 0.06;
    const bL = at(-rx, -hh + railH, 0.06);
    const fL = at(-rx, -hh + railH, bd - 0.05);
    const fR = at(rx, -hh + railH, bd - 0.05);
    const bR = at(rx, -hh + railH, 0.06);
    mbMt.addTube([bL, fL, fR, bR], 0.022, 6, metalCol, { groundY: wy - hh });

    const bL2 = at(-rx, -hh + 0.14, 0.06);
    const fL2 = at(-rx, -hh + 0.14, bd - 0.05);
    const fR2 = at(rx, -hh + 0.14, bd - 0.05);
    const bR2 = at(rx, -hh + 0.14, 0.06);
    mbMt.addTube([bL2, fL2, fR2, bR2], 0.016, 5, metalCol, { groundY: wy - hh });

    const nBal = clamp(Math.round(slabW / 0.26), 4, 10);
    for (let i = 0; i <= nBal; i++) {
      const lx = -rx + (2 * rx * i) / nBal;
      const bp = at(lx, -hh, bd - 0.05);
      mbMt.addCylinder(bp[0], bp[1], bp[2], 0.014, 0.014, railH, 6, metalCol, { groundY: wy - hh });
    }
    for (const side of [-1, 1]) {
      for (const lz of [bd * 0.35, bd * 0.65]) {
        const sp = at(side * rx, -hh, lz);
        mbMt.addCylinder(sp[0], sp[1], sp[2], 0.014, 0.014, railH, 6, metalCol, { groundY: wy - hh });
      }
    }

    // Small terracotta planter box with foliage lobe on balcony corner
    if (opts.withPlanter !== false) {
      const plP = at(rx * 0.56, -hh + 0.14, bd - 0.22);
      const pw = Math.min(0.68, slabW * 0.34);
      mbWd.addBox(plP[0], plP[1], plP[2], pw, 0.24, 0.26, accentCol, { yaw, groundY: wy - hh });
      for (const off of [-0.16, 0.16]) {
        const fp = at(rx * 0.56 + off, -hh + 0.36, bd - 0.22);
        mbPl.addSphere(fp[0], fp[1], fp[2], 0.15, 0.14, 0.15, 5, 6, foliageCol, { groundY: wy - hh });
      }
    }
  } else if (hasGrille) {
    // Traditional Guadalajara wrought-iron window security grille (herreria)
    const gZ = 0.13;
    const bars = clamp(Math.round(ow / 0.22), 3, 7);
    for (let i = 1; i < bars; i++) {
      const lx = -hw + (ow * i) / bars;
      const gp = at(lx, 0, gZ);
      mbMt.addCylinder(gp[0], gp[1] - hh + 0.04, gp[2], 0.012, 0.012, oh - 0.08, 6, metalCol, { groundY });
    }
    for (const ry of [-hh * 0.55, 0.0, hh * 0.55]) {
      const hp = at(0, ry, gZ);
      mbMt.addBox(hp[0], hp[1], hp[2], ow - 0.08, 0.024, 0.028, metalCol, { yaw, groundY });
    }
  } else if (opts.withShutters) {
    // Paired parota timber accent shutters flanking residential upper windows
    const shW = clamp(ow * 0.26, 0.20, 0.36);
    for (const side of [-1, 1]) {
      const sp = at(side * (hw + shW * 0.5 + 0.06), 0, 0.09);
      mbWd.addBox(sp[0], sp[1], sp[2], shW, oh - 0.08, 0.05, woodCol, { yaw, groundY });
    }
  }
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder(`${entry.id}_GDL_Block`);
  const widthX = clamp(Number(entry.dimensionsM?.widthX ?? 14), 4.0, 120.0);
  const heightY = clamp(Number(entry.dimensionsM?.heightY ?? 7.6), 4.0, 48.0);
  const depthZ = clamp(Number(entry.dimensionsM?.depthZ ?? 14), 4.0, 90.0);
  const floors = clamp(Math.round(Number(entry.floors ?? 2)), 1, 8);
  const style = String(entry.architecturalStyle || "Residencial Tapatia Modernista");
  const isCommercial = /comercial/i.test(style);
  const halfW = widthX * 0.5;
  const halfD = depthZ * 0.5;
  const frontZ = halfD;
  const backZ = -halfD;

  // Deterministic per-shard architectural variation seed
  const numPart = parseInt(String(entry.id).replace(/[^0-9]/g, ""), 10) || 100;
  const seed = numPart * 97 + Math.round(Math.abs(Number(entry.lat ?? 20.67)) * 10000);
  const rand = makeRng(seed);

  const hasOverhang = !isCommercial && rand() > 0.42 && depthZ >= 7.0;
  const overhangDepth = hasOverhang ? clamp(0.28 + rand() * 0.22, 0.26, 0.50) : 0.0;
  const roofIsTerra = isCommercial ? rand() > 0.75 : rand() > 0.38;
  const hasPergola = (!isCommercial && widthX >= 6.5 && depthZ >= 6.8 && rand() > 0.30) || (isCommercial && widthX >= 14 && rand() > 0.7);
  const archVariant = rand() > 0.45;
  const hasSideFins = isCommercial || rand() > 0.55;
  const useShutters = !isCommercial && rand() > 0.52;
  const tinacoCount = widthX * depthZ > 220 ? 2 : 1;
  const acCount = isCommercial ? clamp(Math.round(widthX / 12), 1, 3) : widthX * depthZ > 320 ? 2 : 1;
  const solarCount = widthX >= 9.0 && depthZ >= 7.0 ? (widthX * depthZ > 280 ? 2 : 1) : 1;

  // Strictly Zero-Blue Guadalajara / Zapopan PBR Material Palette
  const p = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const hexWall = sanitizeHex(p[0], isCommercial ? "#B5ADA0" : "#C5A888");
  const hexTrim = sanitizeHex(p[1], "#EFE6D8");
  const hexAccent = sanitizeHex(p[2], isCommercial ? "#D8914E" : "#C87D55");
  const hexStone = sanitizeHex(p[3], "#C7B299");
  const hexDark = sanitizeHex(p[4], "#4A3E36");
  const uiAccentHex = sanitizeHex(entry.uiAccentHex, WARM_ACCENTS[numPart % WARM_ACCENTS.length]);

  const matConcrete = scene.addMaterial("Concreto_Banqueta_Recinto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStucco = scene.addMaterial("Aplanado_Guadalajara_Stucco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matCantera = scene.addMaterial("Cantera_Y_Molduras_Tapatias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.70,
  });
  const matWoodTerra = scene.addMaterial("Parota_Y_Barro_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matHerreria = scene.addMaterial("Herreria_Y_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.38, 0.31, 0.23, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Arbolado_Y_Jardinera_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminaria_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  const colWall = hexToLinear(hexWall);
  const colWallAlt = shadeColor(colWall, 0.90);
  const colTrim = hexToLinear(hexTrim);
  const colAccent = hexToLinear(hexAccent);
  const colStone = hexToLinear(hexStone);
  const colDark = hexToLinear(hexDark);
  const colCurb = hexToLinear("#8C8277");
  const colConcrete = hexToLinear("#B6ACA0");
  const colRecinto = hexToLinear("#4D443E");
  const colParota = hexToLinear("#70472C");
  const colParotaLight = hexToLinear("#9A6540");
  const colTerra = hexToLinear("#B8593A");
  const colBronze = hexToLinear("#966B3E");
  const colTinaco = hexToLinear("#322C28");
  const colSolar = hexToLinear("#5C432E");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colFoliagePool = [
    hexToLinear("#2D6A4F"),
    hexToLinear("#40794F"),
    hexToLinear("#D8914E"),
    hexToLinear("#C95B2B"),
  ];
  const colFoliage = colFoliagePool[numPart % 2];
  const colTreeCanopy = colFoliagePool[numPart % colFoliagePool.length];
  const colUiAccent = hexToLinear(uiAccentHex);

  // Exact structural levels & open hollow portal dimensions
  const curbH = 0.16;
  const parapetH = clamp(0.76 + (floors >= 3 ? 0.14 : 0.08), 0.72, 0.98);
  const roofDeckY = Math.max(4.1, heightY - parapetH);
  const portalW = clamp(widthX * 0.42, 2.4, 3.6);
  const portalH = Math.min(3.35, Math.max(3.2, heightY - 0.65));
  const vestD = clamp(depthZ * 0.52, 2.2, 5.2);
  const vestW = Math.min(widthX - 0.50, portalW + 1.5);
  const wallT = 0.34;

  const groundTopY = Math.min(roofDeckY - (floors - 1) * 2.5, Math.max(curbH + portalH + 0.32, (roofDeckY - curbH) / floors + curbH));
  const upperFloors = Math.max(1, floors - 1);
  const upperFloorH = (roofDeckY - groundTopY) / upperFloors;

  const curbFront = clamp(depthZ * 0.18, 1.55, 2.50);
  const sidePad = clamp(Math.min(widthX, depthZ) * 0.08, 0.36, 1.15);
  const backPad = 0.28;

  const nodeMap = new Map();

  // =========================================================================
  // 1. banqueta_016m_curb (0.16m raised sidewalk apron, curb, planter pit & lamp)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const poolConc = createPrimPool(grp, matConcrete, "banqueta_slab");
    const poolStone = createPrimPool(grp, matCantera, "banqueta_trim_planters");
    const poolMetal = createPrimPool(grp, matHerreria, "banqueta_bollards_lamps");
    const poolGlow = createPrimPool(grp, matWarmOled, "banqueta_lamp_globes");
    const poolLeaf = createPrimPool(grp, matFoliage, "banqueta_tree_foliage");

    const mbC = poolConc.get(4000);
    const mbS = poolStone.get(4000);
    const mbM = poolMetal.get(4000);
    const mbG = poolGlow.get(1500);
    const mbF = poolLeaf.get(6000);

    // Non-overlapping 0.16m raised concrete apron around building (+Z front, ±X sides, -Z back strip)
    const totalSideW = widthX + sidePad * 2;
    mbC.addBox(0, curbH * 0.5, frontZ + curbFront * 0.5, totalSideW, curbH, curbFront, colConcrete, { groundY: 0.0 });
    mbC.addBox(-halfW - sidePad * 0.5, curbH * 0.5, -backPad * 0.5, sidePad, curbH, depthZ + backPad, colConcrete, { groundY: 0.0 });
    mbC.addBox(halfW + sidePad * 0.5, curbH * 0.5, -backPad * 0.5, sidePad, curbH, depthZ + backPad, colConcrete, { groundY: 0.0 });
    mbC.addBox(0, curbH * 0.5, backZ - backPad * 0.5, widthX, curbH, backPad, colCurb, { groundY: 0.0 });

    // Beveled outer recinto curb face (0.000 -> 0.156m)
    mbS.addBox(0, 0.078, frontZ + curbFront - 0.09, totalSideW + 0.04, 0.156, 0.18, colRecinto, { groundY: 0.0 });
    mbS.addBox(0, 0.152, frontZ + curbFront - 0.12, totalSideW + 0.02, 0.020, 0.10, shadeColor(colRecinto, 1.18), { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * (halfW + sidePad - 0.07), 0.078, (frontZ + curbFront - backPad + backZ) * 0.5, 0.14, 0.156, depthZ + curbFront + backPad, colRecinto, { groundY: 0.0 });
    }

    // Scored concrete sidewalk paver expansion-joint relief along +Z street front (capped!)
    const nColsP = clamp(Math.round(totalSideW / 1.4), 4, 24);
    const pStepX = totalSideW / nColsP;
    const nRowsP = clamp(Math.round(curbFront / 0.85), 2, 3);
    const pStepZ = (curbFront - 0.20) / nRowsP;
    for (let ix = 0; ix < nColsP; ix++) {
      const px = -totalSideW * 0.5 + (ix + 0.5) * pStepX;
      for (let iz = 0; iz < nRowsP; iz++) {
        const pz = frontZ + 0.04 + (iz + 0.5) * pStepZ;
        const tone = (ix + iz) % 2 === 0 ? colConcrete : shadeColor(colConcrete, 0.94);
        mbC.addBox(px, curbH + 0.004, pz, Math.max(0.3, pStepX - 0.05), 0.008, Math.max(0.25, pStepZ - 0.05), tone, { groundY: curbH });
      }
    }

    // Recessed entry walkway apron + warm-amber tactile ADA threshold pad
    const apronW = Math.min(widthX, portalW + 0.85);
    mbS.addBox(0, curbH + 0.010, frontZ + curbFront * 0.45, apronW, 0.014, curbFront * 0.86, colTrim, { groundY: curbH });
    mbG.addBox(0, curbH + 0.014, frontZ + curbFront - 0.42, Math.min(apronW - 0.2, 2.2), 0.012, 0.34, colAmber, {
      groundY: curbH,
      aoStrength: 0.04,
    });
    const nDomes = clamp(Math.round(Math.min(apronW - 0.3, 2.0) / 0.28), 4, 8);
    for (let i = 0; i < nDomes; i++) {
      const dx = -((nDomes - 1) * 0.22) * 0.5 + i * 0.22;
      mbG.addCylinder(dx, curbH + 0.018, frontZ + curbFront - 0.42, 0.032, 0.020, 0.014, 6, colOrange, {
        groundY: curbH,
        capBottom: false,
      });
    }

    // Sidewalk planter pit(s) + sculpted botanical shrubs/trees strictly clear of entrance_main
    const outerClearStart = portalW * 0.5 + 0.95;
    const availSide = (halfW + sidePad) - outerClearStart;
    const pitPositions = [];
    if (availSide >= 0.45) {
      const tx = Math.min(halfW + sidePad - 0.55, outerClearStart + availSide * 0.48);
      pitPositions.push([-tx, frontZ + curbFront * 0.62, widthX >= 11.0 ? 5.2 : 3.2]);
      pitPositions.push([tx, frontZ + curbFront * 0.62, widthX >= 11.0 ? 5.6 : 3.4]);
    } else if (sidePad >= 0.35) {
      pitPositions.push([-halfW - sidePad * 0.48, frontZ + curbFront * 0.68, 2.9]);
      pitPositions.push([halfW + sidePad * 0.48, frontZ + curbFront * 0.68, 2.9]);
    }
    if (widthX >= 22.0) {
      const midX = outerClearStart + (halfW - outerClearStart) * 0.48;
      if (Math.abs(midX - pitPositions[0][0]) > 3.2) {
        pitPositions.push([-midX, frontZ + curbFront * 0.62, 5.4]);
        pitPositions.push([midX, frontZ + curbFront * 0.62, 5.0]);
      }
    }

    const usePits = pitPositions.slice(0, 4);
    for (let i = 0; i < usePits.length; i++) {
      const [px, pz, treeH] = usePits[i];
      const wellR = widthX < 8.0 ? 0.36 : 0.56;
      mbS.addRing(px, curbH, pz, wellR * 0.72, wellR, 0.22, 12, colStone, { groundY: curbH });
      mbM.addRing(px, curbH + 0.01, pz, wellR * 0.28, wellR * 0.70, 0.018, 12, colDark, { groundY: curbH });
      if (widthX < 7.5) {
        // Compact architectural agave/shrub in narrow lot planter
        mbF.addTreeCluster(px, curbH + 0.02, pz, 1, 0.0, 2.2, colParota, colTreeCanopy, {
          seed: seed + i * 31,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: curbH,
        });
      } else {
        mbF.addTreeCluster(px, curbH + 0.02, pz, 1, 0.0, Math.max(2.4, Math.min(treeH, heightY * 0.72, depthZ * 0.56)), colParota, colTreeCanopy, {
          seed: seed + i * 53,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: curbH,
        });
      }
    }

    // Cast-bronze sidewalk bollards flanking entry apron + heritage lamp post(s)
    const bolOffset = Math.min(halfW + sidePad - 0.25, portalW * 0.5 + 0.58);
    for (const side of [-1, 1]) {
      const bx = side * bolOffset;
      const bz = frontZ + curbFront - 0.32;
      mbM.addLathe(bx, curbH, bz, [[0.11, 0], [0.095, 0.14], [0.075, 0.72], [0.09, 0.82], [0.0, 0.88]], 10, colBronze, { groundY: curbH });
      mbG.addRing(bx, curbH + 0.68, bz, 0.072, 0.086, 0.06, 10, colAmber, { groundY: curbH + 0.6, aoStrength: 0.04 });
    }

    const lampXs = widthX >= 18.0 ? [-halfW * 0.62, halfW * 0.62] : [halfW * 0.52];
    for (const lx of lampXs) {
      const safeX = Math.abs(lx) < portalW * 0.5 + 0.8 ? Math.sign(lx || 1) * Math.min(halfW + sidePad - 0.3, portalW * 0.5 + 0.9) : lx;
      const lz = frontZ + curbFront - 0.26;
      mbM.addLathe(safeX, curbH, lz, [[0.16, 0], [0.14, 0.22], [0.085, 0.45], [0.062, 3.6]], 10, colDark, { groundY: curbH });
      mbM.addTube([[safeX, curbH + 3.62, lz], [safeX, curbH + 3.92, lz - 0.32], [safeX, curbH + 3.84, lz - 0.62]], 0.022, 6, colBronze, { groundY: curbH + 3.5 });
      mbG.addLathe(safeX, curbH + 3.50, lz - 0.62, [[0.0, 0.0], [0.12, 0.09], [0.15, 0.22], [0.08, 0.32], [0.0, 0.34]], 10, colAmber, {
        groundY: curbH + 3.4,
        aoStrength: 0.03,
      });
    }

    nodeMap.set("banqueta_016m_curb", scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. primary_building_mass (hollow ground floor split around entrance_main!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const poolWall = createPrimPool(grp, matStucco, "mass_stucco_walls");
    const poolTrim = createPrimPool(grp, matCantera, "mass_stone_plinth_trim");
    const poolWood = createPrimPool(grp, matWoodTerra, "mass_accent_cladding");

    const mbW = poolWall.get(8000);
    const mbT = poolTrim.get(6000);
    const mbA = poolWood.get(4000);

    const bayLeftW = Math.max(0.25, (widthX - portalW) * 0.5);
    const bayRightW = bayLeftW;
    const bayCenterX = portalW * 0.5 + bayLeftW * 0.5;
    const plinthH = 0.88;

    // Ground-floor +Z front facade wall EXPLICITLY SPLIT into 3 pieces around entrance_main cutout!
    // Left bay: X in [-halfW, -portalW/2], Y in [0, groundTopY]
    mbW.addBox(-bayCenterX, groundTopY * 0.5, frontZ - wallT * 0.5, bayLeftW, groundTopY, wallT, colWall, { groundY: 0.0 });
    // Right bay: X in [+portalW/2, +halfW], Y in [0, groundTopY]
    mbW.addBox(bayCenterX, groundTopY * 0.5, frontZ - wallT * 0.5, bayRightW, groundTopY, wallT, colWall, { groundY: 0.0 });
    // Upper lintel/spandrel: X in [-portalW/2, +portalW/2], Y in [curbH + portalH, groundTopY]
    const lintelBot = curbH + portalH;
    const lintelH = Math.max(0.18, groundTopY - lintelBot);
    mbW.addBox(0, lintelBot + lintelH * 0.5, frontZ - wallT * 0.5, portalW + 0.04, lintelH, wallT, colWall, { groundY: lintelBot });

    // Split ground-floor stone plinth base (rodapie) strictly clear of portal opening!
    mbT.addBox(-bayCenterX, plinthH * 0.5, frontZ + 0.04, bayLeftW + 0.04, plinthH, 0.14, colStone, { groundY: 0.0 });
    mbT.addBox(bayCenterX, plinthH * 0.5, frontZ + 0.04, bayRightW + 0.04, plinthH, 0.14, colStone, { groundY: 0.0 });

    // Ground-floor flanking wings outside vestibule cavity + solid rear mass behind vestibule!
    const vestBackZ = frontZ - vestD - 0.06;
    const wingW = Math.max(0.12, (widthX - vestW) * 0.5);
    const wingLen = Math.max(0.20, frontZ - wallT - vestBackZ);
    if (wingW > 0.14 && wingLen > 0.14) {
      for (const side of [-1, 1]) {
        mbW.addBox(side * (vestW * 0.5 + wingW * 0.5), groundTopY * 0.5, vestBackZ + wingLen * 0.5, wingW, groundTopY, wingLen, colWall, {
          groundY: 0.0,
        });
      }
    }
    const rearD = Math.max(0.45, vestBackZ - backZ);
    mbW.addBox(0, groundTopY * 0.5, backZ + rearD * 0.5, widthX, groundTopY, rearD, colWall, { groundY: 0.0 });

    // Ground-floor rear & side stone plinth bands
    mbT.addBox(0, plinthH * 0.5, backZ - 0.04, widthX + 0.12, plinthH, 0.12, colStone, { groundY: 0.0 });
    for (const side of [-1, 1]) {
      mbT.addBox(side * (halfW + 0.04), plinthH * 0.5, 0, 0.12, plinthH, depthZ + 0.08, colStone, { groundY: 0.0 });
    }

    // Upper floors stepped architectural massing (floors 1..floors-1), flush at frontZ/backZ
    for (let f = 1; f < floors; f++) {
      const y0 = groundTopY + (f - 1) * upperFloorH;
      const isTop = f === floors - 1;
      const fColor = f % 2 === 1 ? (isCommercial ? colWallAlt : colWall) : colWall;

      // Subtle floor belt relief keeping parapet/cornice/dentils flush
      const setback = 0.0;
      const fW = widthX;
      const fD = depthZ;
      mbW.addBox(0, y0 + upperFloorH * 0.5, 0, fW, upperFloorH, fD, fColor, { groundY: y0 });

      // Floor-line stringcourse / cornice ledge around building perimeter
      mbT.addBox(0, y0, 0, fW + 0.28, 0.18, fD + 0.28, colTrim, { groundY: y0 });

      // Subtle projecting modernist canopy eyebrow along street front when variant enables overhang
      if (hasOverhang && f === 1) {
        mbT.addBox(0, y0 + upperFloorH - 0.10, frontZ + overhangDepth * 0.48, Math.min(widthX - 0.4, fW - 0.2), 0.16, overhangDepth, colTrim, {
          groundY: y0 + upperFloorH - 0.2,
        });
        mbA.addBox(0, y0 + upperFloorH - 0.18, frontZ + overhangDepth * 0.42, Math.min(widthX - 0.6, fW - 0.4), 0.05, overhangDepth * 0.85, colParota, {
          groundY: y0 + upperFloorH - 0.2,
        });
      }

      // Optional accent cladding frieze along top floor or side bay
      if (isTop && isCommercial) {
        mbA.addBox(0, y0 + upperFloorH - 0.32, frontZ + 0.06, fW + 0.16, 0.42, 0.14, colAccent, { groundY: y0 });
      }
      if (!isCommercial && f === 1 && widthX >= 10) {
        mbA.addBox(halfW * 0.58, y0 + upperFloorH * 0.5, frontZ + 0.05, Math.min(2.6, widthX * 0.22), upperFloorH - 0.24, 0.08, colParota, {
          groundY: y0,
        });
      }
    }

    // Corner chamfer pilasters & rusticated stone quoins running full height
    const nQuoin = clamp(Math.round(heightY / 0.85), 6, 12);
    const qH = (roofDeckY - plinthH) / nQuoin;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * (halfW - 0.04);
        const pz = sz * (halfD - 0.04);
        mbT.addBox(px + sx * 0.06, roofDeckY * 0.5, pz + sz * 0.06, 0.36, roofDeckY, 0.36, shadeColor(colTrim, 0.96), { groundY: 0.0 });
        for (let q = 0; q < nQuoin; q++) {
          const qy = plinthH + (q + 0.5) * qH;
          const isWide = q % 2 === 0;
          mbT.addBox(
            px + sx * 0.08,
            qy,
            pz + sz * 0.08,
            isWide ? 0.48 : 0.38,
            Math.max(0.18, qH - 0.10),
            isWide ? 0.38 : 0.48,
            colStone,
            { groundY: qy }
          );
        }
      }
    }

    // Classical/Modernist perimeter cornice wrap right under parapet
    mbT.addCorniceProfile(0, roofDeckY - 0.34, 0, 0, 0.38, null, colTrim, {
      wrapRect: [widthX + 0.12, depthZ + 0.12],
      height: 0.36,
      groundY: roofDeckY - 0.4,
    });

    // Subtle facade rustication shadow bands on ground floor flanking walls (split around doorway!)
    const nBands = 4;
    for (let b = 0; b < nBands; b++) {
      const by = plinthH + 0.32 + b * 0.58;
      if (by >= groundTopY - 0.22) continue;
      mbT.addBox(-bayCenterX, by, frontZ + 0.025, Math.max(0.2, bayLeftW - 0.12), 0.07, 0.05, shadeColor(colWall, 0.85), { groundY: by });
      mbT.addBox(bayCenterX, by, frontZ + 0.025, Math.max(0.2, bayRightW - 0.12), 0.07, 0.05, shadeColor(colWall, 0.85), { groundY: by });
    }

    nodeMap.set("primary_building_mass", scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // =========================================================================
  // 3. street_facade_windows (windows, muntins, pilasters, balconies, dentils)
  // =========================================================================
  const winGrp = scene.createMeshGroup("street_facade_windows");
  const winPools = {
    stone: createPrimPool(winGrp, matCantera, "win_stone_trim"),
    metal: createPrimPool(winGrp, matHerreria, "win_herreria"),
    glass: createPrimPool(winGrp, matGlass, "win_glass"),
    wood: createPrimPool(winGrp, matWoodTerra, "win_parota_planters"),
    plant: createPrimPool(winGrp, matFoliage, "win_foliage"),
    glow: createPrimPool(winGrp, matWarmOled, "win_warm_coves"),
  };

  {
    const frontBayStep = isCommercial ? 3.8 : 3.4;
    const nFrontBays = clamp(Math.floor((widthX - 1.0) / frontBayStep), 2, 6);
    const frontStep = (widthX - 1.2) / Math.max(1, nFrontBays);

    // +Z Street Facade Windows, Storefronts & Balconies
    for (let f = 0; f < floors; f++) {
      const fY0 = f === 0 ? curbH : groundTopY + (f - 1) * upperFloorH;
      const fH = f === 0 ? groundTopY - curbH : upperFloorH;
      const wz = frontZ;
      const ow = clamp(frontStep * (isCommercial ? 0.72 : 0.56), 0.92, isCommercial ? 2.8 : 2.15);
      const oh = clamp(f === 0 && isCommercial ? fH * 0.72 : fH * 0.58, 1.20, isCommercial && f === 0 ? 2.65 : 1.92);
      const wy = f === 0 && isCommercial ? fY0 + 0.05 + oh * 0.5 : fY0 + fH * 0.54;

      if (f === 0) {
        // Ground floor: ONLY place bays cleanly OUTSIDE the entrance_main cutout!
        const leftAvail = halfW - portalW * 0.5 - 0.35;
        const rightAvail = leftAvail;
        if (leftAvail >= 0.85) {
          const nSideBays = clamp(Math.floor(leftAvail / (isCommercial ? 3.6 : 3.3)), 1, 3);
          const sStep = leftAvail / nSideBays;
          for (const side of [-1, 1]) {
            for (let b = 0; b < nSideBays; b++) {
              const bx = side * (portalW * 0.5 + 0.22 + (b + 0.5) * sStep);
              const bw = clamp(sStep * 0.74, 0.56, isCommercial ? 2.8 : 2.0);
              addFramedOpening(
                winPools, bx, wy, wz, bw, oh, 0, 1, bw > 1.8 ? 3 : 2,
                isCommercial, false, !isCommercial, archVariant,
                colTrim, colDark, colAmber, colAccent, colParota, colFoliage,
                { groundY: fY0, awningDepth: 0.85 }
              );
            }
          }
        }
        // Flanking ground-floor pilasters (strictly outside portal cutout!)
        const mbP = winPools.stone.get(1500);
        for (const side of [-1, 1]) {
          mbP.addBox(side * (portalW * 0.5 + 0.24), fY0 + fH * 0.5, wz + 0.08, 0.24, fH, 0.20, shadeColor(colTrim, 0.98), { groundY: fY0 });
        }
      } else {
        // Upper floors across full width
        for (let b = 0; b < nFrontBays; b++) {
          const bx = -((widthX - 1.2) * 0.5) + (b + 0.5) * frontStep;
          const isBalconyBay = !isCommercial && (b % 2 === 0 || nFrontBays <= 2);
          addFramedOpening(
            winPools, bx, wy, wz, ow, oh, 0, 1, ow > 1.6 ? 3 : 2,
            false, isBalconyBay, !isBalconyBay && b % 2 === 1 && !useShutters, archVariant,
            colTrim, colDark, colAmber, colTerra, colParotaLight, colFoliage,
            {
              groundY: fY0,
              balconyDepth: clamp(0.62 + (f === 1 ? 0.12 : 0.0), 0.50, 0.86),
              withPlanter: widthX >= 6.0 || b === 0,
              withShutters: useShutters && !isBalconyBay,
            }
          );
        }

        // Commercial continuous bronze fascia light bar & parota brise-soleil louvers
        if (hasSideFins && widthX >= 7.0) {
          const mbFin = winPools.wood.get(2500);
          const nFins = clamp(Math.floor(widthX / 1.15), 4, 16);
          const fSpan = widthX - 1.6;
          for (let i = 0; i < nFins; i++) {
            const fx = -fSpan * 0.5 + (i / Math.max(1, nFins - 1)) * fSpan;
            if (Math.abs(fx) < 1.2 && f === 1 && !isCommercial) continue;
            mbFin.addBox(fx, fY0 + fH * 0.52, wz + 0.14, 0.07, fH - 0.35, 0.22, colParotaLight, { groundY: fY0 });
          }
        }
        if (isCommercial && f === 1) {
          const mbGlw = winPools.glow.get(200);
          mbGlw.addBox(0, fY0 + fH - 0.16, wz + 0.15, Math.min(widthX - 1.2, 24.0), 0.07, 0.05, colUiAccent, {
            groundY: fY0,
            aoStrength: 0.03,
          });
        }
      }
    }

    // -Z Rear Facade Fenestration
    const nRearBays = clamp(Math.floor((widthX - 1.4) / 4.2), 1, 5);
    const rStep = (widthX - 1.6) / nRearBays;
    for (let f = 0; f < floors; f++) {
      const fY0 = f === 0 ? curbH : groundTopY + (f - 1) * upperFloorH;
      const fH = f === 0 ? groundTopY - curbH : upperFloorH;
      const wy = fY0 + fH * 0.54;
      const ow = clamp(rStep * 0.45, 0.85, 1.85);
      const oh = clamp(fH * 0.50, 1.10, 1.65);
      for (let b = 0; b < nRearBays; b++) {
        const bx = -((widthX - 1.6) * 0.5) + (b + 0.5) * rStep;
        addFramedOpening(
          winPools, bx, wy, backZ, ow, oh, 0, -1, 2,
          false, false, f === 0, archVariant,
          colTrim, colDark, colAmber, colStone, colParota, colFoliage,
          { groundY: fY0, withShutters: useShutters && f > 0 }
        );
      }
    }

    // -X & +X Side Facade Fenestration
    const nSideZ = clamp(Math.floor((depthZ - 1.6) / 4.0), 1, 4);
    const zStep = (depthZ - 1.8) / nSideZ;
    for (const sx of [-1, 1]) {
      for (let f = 0; f < floors; f++) {
        const fY0 = f === 0 ? curbH : groundTopY + (f - 1) * upperFloorH;
        const fH = f === 0 ? groundTopY - curbH : upperFloorH;
        const wy = fY0 + fH * 0.54;
        const ow = clamp(zStep * 0.44, 0.82, 1.75);
        const oh = clamp(fH * 0.48, 1.05, 1.60);
        for (let b = 0; b < nSideZ; b++) {
          const bz = -((depthZ - 1.8) * 0.5) + (b + 0.5) * zStep;
          addFramedOpening(
            winPools, sx * halfW, wy, bz, ow, oh, sx, 0, 2,
            false, f > 0 && !isCommercial && b % 2 === 0 && widthX >= 6.0, f === 0, archVariant,
            colTrim, colDark, colAmber, colAccent, colParotaLight, colFoliage,
            { groundY: fY0, balconyDepth: 0.54, withPlanter: false }
          );
        }
      }
    }

    // Sculpted roofline cornice dentil molding blocks (front + back + sides, strictly capped!)
    const mbDn = winPools.stone.get(4000);
    const nDentX = clamp(Math.round(widthX / 0.65), 8, 28);
    const dStepX = (widthX - 0.3) / nDentX;
    for (let i = 0; i <= nDentX; i++) {
      const dx = -((widthX - 0.3) * 0.5) + i * dStepX;
      mbDn.addBox(dx, roofDeckY - 0.24, frontZ + 0.16, 0.16, 0.16, 0.14, shadeColor(colTrim, 1.06), { groundY: roofDeckY - 0.3 });
      mbDn.addBox(dx, roofDeckY - 0.24, backZ - 0.16, 0.16, 0.16, 0.14, shadeColor(colTrim, 1.02), { groundY: roofDeckY - 0.3 });
    }
    const nDentZ = clamp(Math.round(depthZ / 0.72), 6, 20);
    const dStepZ = (depthZ - 0.3) / nDentZ;
    for (let i = 0; i <= nDentZ; i++) {
      const dz = -((depthZ - 0.3) * 0.5) + i * dStepZ;
      mbDn.addBox(halfW + 0.16, roofDeckY - 0.24, dz, 0.14, 0.16, 0.16, shadeColor(colTrim, 1.03), { groundY: roofDeckY - 0.3 });
      mbDn.addBox(-halfW - 0.16, roofDeckY - 0.24, dz, 0.14, 0.16, 0.16, shadeColor(colTrim, 1.03), { groundY: roofDeckY - 0.3 });
    }

    nodeMap.set("street_facade_windows", scene.addNode({ name: "street_facade_windows", mesh: winGrp.index }));
  }

  // =========================================================================
  // 4. entrance_main (open walkable portal + hollow vestibule at +Z front)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolSt = createPrimPool(grp, matCantera, "ent_stone_vestibule");
    const poolWd = createPrimPool(grp, matWoodTerra, "ent_wood_doors_soffit");
    const poolMt = createPrimPool(grp, matHerreria, "ent_bronze_hardware");
    const poolGl = createPrimPool(grp, matGlass, "ent_glass_doors");
    const poolGw = createPrimPool(grp, matWarmOled, "ent_amber_sconces");

    const mbS = poolSt.get(4000);
    const mbW = poolWd.get(4000);
    const mbM = poolMt.get(4000);
    const mbGl = poolGl.get(1500);
    const mbGw = poolGw.get(2000);

    const floorY = curbH;
    const clearTopY = floorY + portalH;
    const halfP = portalW * 0.5;
    const halfV = vestW * 0.5;

    // Flush travertine threshold mat spanning doorway at Y = 0.160m
    mbS.addBox(0, floorY - 0.08, frontZ - vestD * 0.5, vestW, 0.16, vestD + 0.35, colTrim, { groundY: 0.0 });

    // Sculpted flanking portal jamb pilasters & fluted columns (strictly outside ±portalW/2!)
    for (const side of [-1, 1]) {
      mbS.addBox(side * (halfP + 0.10), floorY + portalH * 0.5, frontZ - 0.06, 0.20, portalH, 0.44, colTrim, { groundY: floorY });
      mbS.addCylinder(side * (halfP + 0.24), floorY, frontZ + 0.16, 0.16, 0.145, portalH, 16, colStone, {
        flutes: 8,
        fluteDepth: 0.07,
        rings: 2,
        groundY: floorY,
      });
      // Column base plinth & capital strictly above base
      mbS.addBox(side * (halfP + 0.24), floorY + 0.12, frontZ + 0.16, 0.38, 0.24, 0.38, shadeColor(colTrim, 0.94), { groundY: floorY });
      mbS.addBox(side * (halfP + 0.24), clearTopY - 0.08, frontZ + 0.16, 0.38, 0.16, 0.38, colTrim, { groundY: clearTopY - 0.2 });

      // Swung-open bronze & glass pivot door leaves parked flush inside side jambs!
      const doorLen = Math.min(1.18, vestD * 0.42);
      const dx = side * (halfP - 0.04);
      mbGl.addBox(dx, floorY + portalH * 0.49, frontZ - doorLen * 0.5 - 0.06, 0.045, portalH - 0.18, doorLen, colAmber, { groundY: floorY });
      mbM.addBox(dx, floorY + portalH * 0.49, frontZ - doorLen - 0.06, 0.065, portalH - 0.14, 0.065, colBronze, { groundY: floorY });
      mbM.addCylinder(dx - side * 0.05, floorY + 0.85, frontZ - doorLen * 0.72, 0.016, 0.016, 0.95, 8, colBronze, { groundY: floorY + 0.8 });
    }

    // Projecting marquee canopy STRICTLY above clearTopY!
    const canD = clamp(curbFront * 0.72, 1.05, 1.65);
    const canW = Math.min(widthX + 0.10, portalW + 1.35);
    mbM.addBox(0, clearTopY + 0.14, frontZ + canD * 0.5, canW, 0.20, canD, colDark, { groundY: clearTopY });
    mbW.addBox(0, clearTopY + 0.28, frontZ + canD * 0.5, canW + 0.12, 0.10, canD + 0.10, colParota, { groundY: clearTopY });
    const nSlats = clamp(Math.round(canW / 0.24), 8, 18);
    for (let s = 0; s < nSlats; s++) {
      const sx = -canW * 0.46 + (canW * 0.92 * s) / Math.max(1, nSlats - 1);
      mbW.addBox(sx, clearTopY + 0.025, frontZ + canD * 0.48, 0.08, 0.04, canD * 0.88, colParotaLight, { groundY: clearTopY });
    }
    mbGw.addBox(0, clearTopY + 0.16, frontZ + canD + 0.015, canW * 0.76, 0.06, 0.025, colUiAccent, {
      groundY: clearTopY,
      aoStrength: 0.02,
    });

    // Twin warm-amber exterior wall sconces flanking entrance_main
    for (const side of [-1, 1]) {
      const sx = side * Math.min(halfW - 0.18, halfP + 0.46);
      mbM.addBox(sx, floorY + 2.15, frontZ + 0.07, 0.14, 0.28, 0.10, colBronze, { groundY: floorY + 2.0 });
      mbGw.addLathe(sx, floorY + 2.04, frontZ + 0.18, [[0.0, 0.0], [0.075, 0.08], [0.09, 0.20], [0.05, 0.28], [0.0, 0.30]], 10, colAmber, {
        groundY: floorY + 2.0,
        aoStrength: 0.02,
      });
    }

    // Hollow Walkable Interior Vestibule: floor tiles, side walls, back feature wall, ceiling & halo light
    const nTX = clamp(Math.round(vestW / 0.75), 3, 6);
    const nTZ = clamp(Math.round(vestD / 0.75), 3, 6);
    const tW = vestW / nTX;
    const tD = vestD / nTZ;
    for (let ix = 0; ix < nTX; ix++) {
      for (let iz = 0; iz < nTZ; iz++) {
        const tx = -halfV + (ix + 0.5) * tW;
        const tz = frontZ - (iz + 0.5) * tD;
        const tc = (ix + iz) % 2 === 0 ? colTrim : shadeColor(colStone, 1.04);
        mbS.addBox(tx, floorY + 0.006, tz, tW - 0.02, 0.012, tD - 0.02, tc, { groundY: floorY });
      }
    }

    const vH = portalH + 0.22;
    mbS.addBox(-halfV + 0.08, floorY + vH * 0.5, frontZ - vestD * 0.5, 0.16, vH, vestD, shadeColor(colTrim, 0.94), { groundY: floorY });
    mbS.addBox(halfV - 0.08, floorY + vH * 0.5, frontZ - vestD * 0.5, 0.16, vH, vestD, shadeColor(colTrim, 0.94), { groundY: floorY });
    mbW.addBox(0, floorY + vH * 0.5, frontZ - vestD + 0.08, vestW, vH, 0.16, colParota, { groundY: floorY });
    // Vestibule ceiling strictly above portal opening
    mbW.addBox(0, clearTopY + 0.14, frontZ - vestD * 0.5, vestW, 0.16, vestD, colParotaLight, { groundY: clearTopY });

    // Subtle interior rear door frame + glowing ceiling halo pendant inside vestibule
    mbM.addBox(0, floorY + 1.25, frontZ - vestD + 0.18, Math.min(1.4, vestW * 0.42), 2.35, 0.08, colBronze, { groundY: floorY });
    mbGw.addBox(0, floorY + 2.62, frontZ - vestD + 0.20, Math.min(1.8, vestW * 0.56), 0.05, 0.05, colAmber, {
      groundY: floorY + 2.5,
      aoStrength: 0.02,
    });
    const chZ = frontZ - vestD * 0.5;
    mbM.addCylinder(0, clearTopY - 0.22, chZ, 0.02, 0.02, 0.28, 6, colBronze, { groundY: clearTopY - 0.2 });
    mbGw.addRing(0, clearTopY - 0.26, chZ, Math.min(0.42, vestW * 0.12), Math.min(0.50, vestW * 0.15), 0.05, 16, colAmber, {
      groundY: clearTopY - 0.26,
      aoStrength: 0.02,
    });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_roof_parapet (slab, parapet, bulkhead/pergola, tinaco, solar, HVAC)
  // =========================================================================
  const roofGrp = scene.createMeshGroup("azotea_roof_parapet");
  const poolRoofDeck = createPrimPool(roofGrp, matWoodTerra, "azotea_deck_terra");
  const poolRoofPar = createPrimPool(roofGrp, matStucco, "azotea_parapet_wall");
  const poolRoofSt = createPrimPool(roofGrp, matCantera, "azotea_coping_stone");
  const poolRoofMt = createPrimPool(roofGrp, matHerreria, "azotea_tinaco_solar_hvac");
  const poolRoofGl = createPrimPool(roofGrp, matGlass, "azotea_skylight");

  {
    const mbD = poolRoofDeck.get(5000);
    const mbP = poolRoofPar.get(3000);
    const mbS = poolRoofSt.get(4000);
    const mbM = poolRoofMt.get(8000);
    const mbGl = poolRoofGl.get(1500);

    const roofColor = roofIsTerra ? colTerra : shadeColor(colTrim, 1.02);
    mbD.addBox(0, roofDeckY + 0.05, 0, widthX - 0.20, 0.10, depthZ - 0.20, roofColor, { groundY: roofDeckY });

    // Perimeter stepped parapet wall with overhanging cantera coping cap
    const pT = 0.26;
    mbP.addBox(0, roofDeckY + parapetH * 0.5, frontZ - pT * 0.5, widthX, parapetH, pT, colWall, { groundY: roofDeckY });
    mbP.addBox(0, roofDeckY + parapetH * 0.5, backZ + pT * 0.5, widthX, parapetH, pT, colWall, { groundY: roofDeckY });
    mbP.addBox(-halfW + pT * 0.5, roofDeckY + parapetH * 0.5, 0, pT, parapetH, depthZ - pT * 2, colWall, { groundY: roofDeckY });
    mbP.addBox(halfW - pT * 0.5, roofDeckY + parapetH * 0.5, 0, pT, parapetH, depthZ - pT * 2, colWall, { groundY: roofDeckY });

    mbS.addBox(0, roofDeckY + parapetH + 0.05, frontZ - pT * 0.5, widthX + 0.14, 0.09, pT + 0.12, colTrim, { groundY: roofDeckY + parapetH });
    mbS.addBox(0, roofDeckY + parapetH + 0.05, backZ + pT * 0.5, widthX + 0.14, 0.09, pT + 0.12, colTrim, { groundY: roofDeckY + parapetH });
    mbS.addBox(-halfW + pT * 0.5, roofDeckY + parapetH + 0.05, 0, pT + 0.12, 0.09, depthZ + 0.04, colTrim, { groundY: roofDeckY + parapetH });
    mbS.addBox(halfW - pT * 0.5, roofDeckY + parapetH + 0.05, 0, pT + 0.12, 0.09, depthZ + 0.04, colTrim, { groundY: roofDeckY + parapetH });

    // Raised stepped decorative parapet crest centered on +Z facade
    const crestW = Math.min(widthX * 0.45, 7.5);
    mbP.addBox(0, roofDeckY + parapetH + 0.24, frontZ - pT * 0.5, crestW, 0.34, pT + 0.02, shadeColor(colWall, 1.04), { groundY: roofDeckY + parapetH });
    mbS.addBox(0, roofDeckY + parapetH + 0.44, frontZ - pT * 0.5, crestW + 0.18, 0.08, pT + 0.16, colAccent, { groundY: roofDeckY + parapetH });

    // Roof stair access bulkhead (cubo de escalera) positioned safely inside footprint
    const bhW = clamp(widthX * 0.24, 1.75, 3.6);
    const bhD = clamp(depthZ * 0.24, 1.95, 3.8);
    const bhH = clamp(1.55 + (isCommercial ? 0.25 : 0.15), 1.45, 2.05);
    const bhX = clamp(-halfW + bhW * 0.5 + 0.9, -halfW + bhW * 0.5 + 0.35, 0);
    const bhZ = clamp(-halfD + bhD * 0.5 + 0.9, -halfD + bhD * 0.5 + 0.35, -0.5);
    mbP.addBox(bhX, roofDeckY + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(colWall, 0.96), { groundY: roofDeckY });
    mbS.addBox(bhX, roofDeckY + bhH + 0.06, bhZ, bhW + 0.18, 0.12, bhD + 0.18, colTrim, { groundY: roofDeckY + bhH });
    mbD.addBox(bhX, roofDeckY + 0.98, bhZ + bhD * 0.5 + 0.04, Math.min(0.88, bhW * 0.48), 1.76, 0.08, colParota, { groundY: roofDeckY });

    // Optional rooftop parota-slat terrace pergola
    if (hasPergola) {
      const pgW = clamp(widthX * 0.36, 2.4, 6.2);
      const pgD = clamp(depthZ * 0.34, 2.2, 4.8);
      const pgH = 1.95;
      const pgX = clamp(halfW - pgW * 0.5 - 0.85, 0, halfW - pgW * 0.5 - 0.4);
      const pgZ = clamp(halfD - pgD * 0.5 - 1.15, -halfD + pgD * 0.5 + 0.5, halfD - pgD * 0.5 - 0.6);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          mbM.addBox(pgX + sx * (pgW * 0.46), roofDeckY + pgH * 0.5, pgZ + sz * (pgD * 0.46), 0.11, pgH, 0.11, colDark, { groundY: roofDeckY });
        }
      }
      mbD.addBox(pgX, roofDeckY + pgH + 0.07, pgZ - pgD * 0.46, pgW + 0.25, 0.14, 0.12, colParota, { groundY: roofDeckY + pgH });
      mbD.addBox(pgX, roofDeckY + pgH + 0.07, pgZ + pgD * 0.46, pgW + 0.25, 0.14, 0.12, colParota, { groundY: roofDeckY + pgH });
      const nRafters = clamp(Math.round(pgW / 0.45), 6, 14);
      for (let r = 0; r < nRafters; r++) {
        const rx = pgX - pgW * 0.48 + (pgW * 0.96 * r) / Math.max(1, nRafters - 1);
        mbD.addBox(rx, roofDeckY + pgH + 0.17, pgZ, 0.08, 0.08, pgD + 0.22, colParotaLight, { groundY: roofDeckY + pgH });
      }
    }

    // Lathed corrugated tinaco water tank(s) on elevated steel stand
    for (let t = 0; t < tinacoCount; t++) {
      const tx = clamp(halfW - 1.25 - t * 1.55, -halfW + 1.0, halfW - 0.95);
      const tz = clamp(-halfD + 1.35, -halfD + 0.9, halfD - 0.9);
      const standH = 0.58;
      mbM.addBox(tx, roofDeckY + standH * 0.5, tz, 1.05, standH, 1.05, colDark, { groundY: roofDeckY });
      mbM.addLathe(
        tx,
        roofDeckY + standH,
        tz,
        [[0.46, 0.0], [0.50, 0.25], [0.47, 0.50], [0.50, 0.78], [0.47, 1.00], [0.22, 1.22], [0.18, 1.32], [0.0, 1.35]],
        16,
        colTinaco,
        { groundY: roofDeckY + standH }
      );
      mbM.addTube([[tx + 0.48, roofDeckY + standH + 0.22, tz], [tx + 0.62, roofDeckY + standH + 0.22, tz], [tx + 0.62, roofDeckY + 0.08, tz]], 0.032, 6, colBronze, {
        groundY: roofDeckY,
      });
    }

    // Zero-Blue Solar Water Heater(s) (warm bronze/charcoal collector tubes + insulated tank!)
    for (let s = 0; s < solarCount; s++) {
      const sx = clamp(0.4 + (s - (solarCount - 1) * 0.5) * 2.2, -halfW + 1.2, halfW - 1.2);
      const sz = clamp(-halfD + 1.55 + (widthX < 8.5 ? 2.2 : 0.0), -halfD + 1.2, halfD - 1.2);
      const bankW = 1.45;
      mbM.addBox(sx - bankW * 0.42, roofDeckY + 0.36, sz - 0.45, 0.07, 0.72, 0.07, colDark, { groundY: roofDeckY });
      mbM.addBox(sx + bankW * 0.42, roofDeckY + 0.36, sz - 0.45, 0.07, 0.72, 0.07, colDark, { groundY: roofDeckY });
      mbM.addBox(sx - bankW * 0.42, roofDeckY + 0.14, sz + 0.55, 0.07, 0.28, 0.07, colDark, { groundY: roofDeckY });
      mbM.addBox(sx + bankW * 0.42, roofDeckY + 0.14, sz + 0.55, 0.07, 0.28, 0.07, colDark, { groundY: roofDeckY });
      // Insulated warm bronze cylinder tank
      mbM.addTube([[sx - bankW * 0.48, roofDeckY + 0.78, sz - 0.45], [sx + bankW * 0.48, roofDeckY + 0.78, sz - 0.45]], 0.19, 12, colBronze, {
        groundY: roofDeckY + 0.5,
      });
      // Warm bronze-charcoal evacuated tubes (STRICTLY zero cool-blue!)
      const nTubes = 8;
      for (let ti = 0; ti < nTubes; ti++) {
        const tx = sx - bankW * 0.44 + (bankW * 0.88 * ti) / (nTubes - 1);
        mbM.addTube([[tx, roofDeckY + 0.68, sz - 0.38], [tx, roofDeckY + 0.20, sz + 0.58]], 0.036, 6, colSolar, {
          groundY: roofDeckY + 0.18,
        });
      }
    }

    // Screened HVAC Condenser Unit(s) with fan shroud ring + skylight pyramid
    for (let h = 0; h < acCount; h++) {
      const hx = clamp(-halfW + 1.35 + h * 1.9, -halfW + 1.1, halfW - 1.1);
      const hz = clamp(0.85, -halfD + 1.1, halfD - 1.1);
      mbS.addBox(hx, roofDeckY + 0.40, hz, 1.35, 0.72, 0.92, colTrim, { groundY: roofDeckY });
      mbM.addRing(hx - 0.28, roofDeckY + 0.76, hz, 0.18, 0.32, 0.06, 14, colDark, { groundY: roofDeckY + 0.72 });
      mbM.addRing(hx + 0.28, roofDeckY + 0.76, hz, 0.18, 0.32, 0.06, 14, colDark, { groundY: roofDeckY + 0.72 });
      for (let lv = 0; lv < 4; lv++) {
        mbM.addBox(hx, roofDeckY + 0.20 + lv * 0.14, hz + 0.48, 1.20, 0.035, 0.04, colDark, { groundY: roofDeckY });
      }
    }

    // Low rooftop skylight curb + amber glass pyramid
    const skX = clamp(0.2, -halfW + 1.3, halfW - 1.3);
    const skZ = clamp(0.2, -halfD + 1.3, halfD - 1.3);
    if (widthX >= 6.0 && depthZ >= 6.0) {
      mbS.addBox(skX, roofDeckY + 0.18, skZ, 1.65, 0.28, 1.65, colTrim, { groundY: roofDeckY });
      mbGl.addLathe(skX, roofDeckY + 0.32, skZ, [[1.05, 0.0], [0.55, 0.28], [0.0, 0.52]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: roofDeckY + 0.3,
      });
    }

    nodeMap.set("azotea_roof_parapet", scene.addNode({ name: "azotea_roof_parapet", mesh: roofGrp.index }));
  }

  // =========================================================================
  // Deterministic Architectural Detail Enrichment (tiny footprints stay crisp!)
  // =========================================================================
  const triMinGoal = Math.ceil((entry.targetTris?.min ?? 6500) * 1.15);
  const triMaxGoal = Math.min(Math.floor((entry.targetTris?.max ?? 32000) * 0.84), 23500);

  if (countSceneTris(scene) < triMinGoal) {
    // 1. Add sculpted terracotta barrel-tile coping & azotea drainage rib courses
    const mbD = poolRoofDeck.get(16000);
    const spanX = Math.max(2.2, widthX - 1.1);
    const spanZ = Math.max(2.2, depthZ - 1.1);
    const nCourses = clamp(Math.round(spanZ / 0.36), 12, 34);
    const cStep = spanZ / nCourses;
    for (let i = 0; i < nCourses && countSceneTris(scene) < triMinGoal + 1000; i++) {
      const rz = -spanZ * 0.5 + (i + 0.5) * cStep;
      const tone = roofIsTerra ? shadeColor(colTerra, 0.90 + (i % 3) * 0.07) : shadeColor(colTrim, 0.95 + (i % 2) * 0.04);
      mbD.addTube([[-spanX * 0.5, roofDeckY + 0.11, rz], [spanX * 0.5, roofDeckY + 0.11, rz]], 0.055, 6, tone, { groundY: roofDeckY + 0.1 });
    }
    // Side-parapet coping turned stone balusters (zero overlap with front/back finials)
    const mbCap = poolRoofSt.get(16000);
    const capStep = 0.34;
    const nCaps = clamp(Math.floor(depthZ / capStep), 10, 36);
    for (let i = 0; i < nCaps && countSceneTris(scene) < triMinGoal + 1100; i++) {
      const cz = -halfD + 0.32 + ((depthZ - 0.64) * i) / Math.max(1, nCaps - 1);
      mbCap.addCylinder(-halfW + 0.13, roofDeckY + parapetH + 0.09, cz, 0.045, 0.036, 0.16, 8, colAccent, { groundY: roofDeckY + parapetH });
      mbCap.addCylinder(halfW - 0.13, roofDeckY + parapetH + 0.09, cz, 0.045, 0.036, 0.16, 8, colAccent, { groundY: roofDeckY + parapetH });
    }
    // Front/back coping herreria finials & recessed facade medallions if still below min goal
    const mbHr = poolRoofMt.get(18000);
    let pass = 0;
    while (countSceneTris(scene) < triMinGoal + 900 && pass < 2) {
      const yOff = roofDeckY + parapetH + 0.10;
      const nFin = clamp(Math.floor((widthX - 0.5) / 0.24), 12, 42);
      for (let i = 0; i < nFin && countSceneTris(scene) < triMinGoal + 1000; i++) {
        const fx = -halfW + 0.28 + ((widthX - 0.56) * i) / Math.max(1, nFin - 1);
        const fz = pass === 0 ? frontZ - 0.13 : backZ + 0.13;
        const fy = pass === 0 && Math.abs(fx) <= crestW * 0.5 + 0.08 ? roofDeckY + parapetH + 0.48 : yOff;
        mbHr.addLathe(fx, fy, fz, [[0.032, 0], [0.052, 0.08], [0.022, 0.18], [0.042, 0.24], [0.0, 0.30]], 8, colBronze, { groundY: fy });
      }
      pass++;
    }
    // 3. Extra cornice molding medallions / rosette buttons if still under target
    const mbWinSt = winPools.stone.get(16000);
    let ringPass = 0;
    while (countSceneTris(scene) < triMinGoal + 800 && ringPass < 4) {
      const ry = curbH + 0.95 + ringPass * ((roofDeckY - curbH - 1.2) / 3.5);
      const count = 24;
      for (let i = 0; i < count && countSceneTris(scene) < triMinGoal + 900; i++) {
        const rx = -halfW + 0.32 + ((widthX - 0.64) * i) / (count - 1);
        if (ry < groundTopY && Math.abs(rx) < portalW * 0.5 + 0.38) continue;
        mbWinSt.addSphere(rx, ry, frontZ + 0.05, 0.045, 0.045, 0.032, 5, 6, colTrim, { groundY: ry });
        mbWinSt.addSphere(rx, ry, backZ - 0.05, 0.045, 0.045, 0.032, 5, 6, colTrim, { groundY: ry });
      }
      ringPass++;
    }
  }

  // Final defensive check: warn if somehow outside window
  const finalTriCheck = countSceneTris(scene);
  if (finalTriCheck > triMaxGoal) {
    console.warn(`Note: ${entry.id} triangles ${finalTriCheck} > target soft ceiling ${triMaxGoal}`);
  }

  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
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
  const streetAz = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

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
    yawDeg: entry.yawDeg ?? streetAz,
    streetFrontAzimuthDeg: streetAz,
    dimensionsM: { widthX, heightY, depthZ },
    uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: frontZ,
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(vestD.toFixed(3)),
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}: ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]}`);
}

buildShard();
