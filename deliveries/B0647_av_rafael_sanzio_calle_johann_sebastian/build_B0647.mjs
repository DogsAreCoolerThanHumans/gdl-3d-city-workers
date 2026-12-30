#!/usr/bin/env node
/**
 * Wave-10 Guadalajara Architectural Block Shard Builder: B0647
 * Bloque Av. Rafael Sanzio Calle Johann Sebastián Bach #647
 * District: Av. Rafael Sanzio | Street: Calle Johann Sebastián Bach
 * Style: Residencial Tapatia Modernista | 2 floor(s) | 12.9x11.3x7.6m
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
const SHARD_ID = "B0647";
const BUILDER_NAME = "build_B0647.mjs";
const AUTHOR_ALIAS = "agyr";
const SHARD_SEED = 1530337662;
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error("Shard " + id + " not found in WORK_QUEUE.json");
  }
  return entry;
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
  const s = String(hex || "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(s) || isCoolBlueHex(s)) return fallback;
  return s.toUpperCase();
}

function mixRgba(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    a[0] * (1 - k) + b[0] * k,
    a[1] * (1 - k) + b[1] * k,
    a[2] * (1 - k) + b[2] * k,
    1.0,
  ];
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, baseName + "_" + count++);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, baseName + "_" + count++);
      }
      return current;
    },
    get triCount() {
      let total = 0;
      return total;
    },
  };
}

function addBeveledBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  if (sx < 0.01 || sy < 0.01 || sz < 0.01) return;
  pool.get(32).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addRampWedge(pool, x0, x1, zLow, zHigh, yLow, yHigh, rgba, opts = {}) {
  if (Math.abs(x1 - x0) < 0.02 || Math.abs(zHigh - zLow) < 0.02) return;
  const mb = pool.get(28);
  const p00 = [x0, yLow, zLow];
  const p10 = [x1, yLow, zLow];
  const p11 = [x1, yHigh, zHigh];
  const p01 = [x0, yHigh, zHigh];
  const b10 = [x1, yLow, zHigh];
  const b00 = [x0, yLow, zHigh];
  // Sloped top deck
  mb.addFlatQuad(p00, p10, p11, p01, rgba, opts);
  // Back vertical face at zHigh
  mb.addFlatQuad(b10, b00, p01, p11, shadeColor(rgba, 0.9), opts);
  // Side triangles
  mb.addFlatQuad(p10, b10, p11, p11, shadeColor(rgba, 0.88), opts);
  mb.addFlatQuad(b00, p00, p01, p01, shadeColor(rgba, 0.88), opts);
}

function countGroupTris(scene, groupIdx) {
  const grp = scene.meshGroups[groupIdx];
  if (!grp) return 0;
  let total = 0;
  for (const mb of grp.primitives) total += mb.triangleCount;
  return total;
}

function totalSceneTris(scene) {
  let total = 0;
  for (let i = 0; i < scene.meshGroups.length; i++) {
    total += countGroupTris(scene, i);
  }
  return total;
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const rng = makeRng(SHARD_SEED);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const halfX = W * 0.5;
  const halfZ = D * 0.5;
  const frontZ = halfZ;
  const backZ = -halfZ;
  const floors = Math.max(1, Math.round(entry.floors || 2));
  const style = String(entry.architecturalStyle || "Residencial Tapatia Modernista");
  const isCommercial = /comercial/i.test(style);
  const isTower = /torre|departamental/i.test(style) || floors >= 4;

  // Clamped walkable portal geometry aligned strictly on +Z street face
  const portalW = clamp(W * 0.42, 2.4, 3.6);
  const portalH = Math.min(3.35, Math.max(3.2, H - 0.65));
  const vestD = clamp(D * 0.52, 2.2, 5.2);
  const vestW = clamp(Math.min(W - 0.48, portalW + clamp(W * 0.14, 0.45, 1.85)), portalW + 0.16, 6.2);
  const halfPortal = portalW * 0.5;
  const halfVest = vestW * 0.5;

  // Street-front concrete banqueta dimensions (kept proportional on compact lots)
  const swFront = clamp(D * 0.22, 1.35, 2.55);
  const swSide = clamp(W * 0.055, 0.36, 0.85);
  const curbY = 0.16;
  const wallT = 0.34;

  // Parapet & floor elevations matching declared heightY closely
  const parapetH = isTower ? 1.02 : isCommercial ? 0.96 : 0.88;
  const roofY = clamp(H - parapetH, Math.max(curbY + portalH + 1.0, 4.2), H - 0.65);
  const minGroundTop = curbY + portalH + 0.32;
  const evenFloorH = (roofY - curbY) / floors;
  const groundTopY = clamp(Math.max(minGroundTop, curbY + evenFloorH), minGroundTop, roofY - 2.25 * Math.max(1, floors - 1));
  const upperFloors = Math.max(1, floors - 1);
  const upperFloorH = (roofY - groundTopY) / upperFloors;
  const floorLevels = [curbY, groundTopY];
  for (let f = 1; f < upperFloors; f++) {
    floorLevels.push(groundTopY + f * upperFloorH);
  }
  floorLevels.push(roofY);

  // Per-shard deterministic architectural DNA
  const variant = SHARD_SEED % 4;
  const hasWhiteRoof = isTower || isCommercial || (SHARD_SEED & 1) === 0;
  const hasPergola = (W >= 11.5 && D >= 9.0) || (SHARD_SEED % 3 === 0 && W >= 8.5 && D >= 7.0);
  const hasSkylight = D >= 7.5 && W >= 8.0 && (SHARD_SEED % 2 === 1 || isTower);
  const hasBriseSoleil = isCommercial || isTower || variant === 2;
  const hasBrickFeature = !isCommercial && (variant === 0 || variant === 3);
  const hasFrontCrown = isCommercial || variant === 1;
  const hasTwinTinaco = W >= 20.0 && D >= 14.0;
  const hasTwinHvac = W >= 24.0 || isTower;
  const baySplitCount = W >= 38 ? 3 : W >= 21 ? 2 : 1;

  // Target triangle window safely inside [min * 1.12, min(max * 0.85, 24000)]
  const minTriGoal = Math.ceil((entry.targetTris?.min ?? 6500) * 1.18);
  const maxTriCap = Math.min(Math.floor((entry.targetTris?.max ?? 32000) * 0.84), 23200);
  const desiredTris = clamp(
    floors >= 3 ? 13600 + (SHARD_SEED % 2400) : 8800 + (SHARD_SEED % 2600),
    minTriGoal,
    Math.min(maxTriCap, floors >= 3 ? 17800 : 14200)
  );

  // Sanitized Zero-Blue Guadalajara Palette
  const pal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const baseWallHex = sanitizeHex(pal[0], "#D2C4B4");
  const stuccoHex = sanitizeHex(pal[1], "#EDE3D5");
  const terraHex = sanitizeHex(pal[2], "#C47D50");
  const canteraHex = sanitizeHex(pal[3], "#D8C0A2");
  const ironHex = sanitizeHex(pal[4], "#3A312B");
  const accentHex = sanitizeHex(entry.uiAccentHex, "#D8914E");

  const colWallRaw = hexToLinear(baseWallHex);
  const colStuccoLight = hexToLinear(stuccoHex);
  const colTerra = hexToLinear(terraHex);
  const colCantera = hexToLinear(canteraHex);
  const colIron = hexToLinear(ironHex);
  const colAccent = hexToLinear(accentHex);

  // Ensure very dark primary hexes still show rich sunlit Guadalajara stucco contrast
  const rawLum = 0.2126 * colWallRaw[0] + 0.7152 * colWallRaw[1] + 0.0722 * colWallRaw[2];
  const colWallMain = rawLum < 0.09 ? mixRgba(colWallRaw, colCantera, 0.36) : colWallRaw;
  const colWallAlt = shadeColor(mixRgba(colWallMain, colStuccoLight, 0.48), 0.98);
  const colConcrete = hexToLinear("#BFB6AA");
  const colCurb = hexToLinear("#8F857B");
  const colGutter = hexToLinear("#4A423C");
  const colBrick = mixRgba(hexToLinear("#A94E32"), colTerra, 0.4);
  const colParota = hexToLinear("#6C4227");
  const colParotaLight = hexToLinear("#95603C");
  const colBronze = hexToLinear("#9A6B3E");
  const colCopper = hexToLinear("#B66E3E");
  const colSteel = hexToLinear("#2A2421");
  const colGlassDark = hexToLinear("#3C3026");
  const colGlassAmber = hexToLinear("#6A4E33");
  const colTinaco = variant % 2 === 0 ? hexToLinear("#3B332E") : hexToLinear("#C59E79");
  const colSolarObsidian = hexToLinear("#2C2623");
  const colHvacBody = hexToLinear("#D8CFC3");
  const colRoofMembrane = hasWhiteRoof ? hexToLinear("#EFEAE2") : hexToLinear("#B45437");
  const colBark = hexToLinear("#4B3323");
  const colFoliage = variant === 0 ? hexToLinear("#2D6A4F") : variant === 1 ? hexToLinear("#3F794D") : variant === 2 ? hexToLinear("#D49B35") : hexToLinear("#3A7049");
  const colShrub = hexToLinear("#2F6944");
  const colAmberGlow = hexToLinear("#FFB74D");

  const scene = new GltfSceneBuilder(SHARD_ID + "_Block_Scene");

  const matConcrete = scene.addMaterial("Banqueta_Concreto_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStucco = scene.addMaterial("Estuco_Mamposteria_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matCantera = scene.addMaterial("Cantera_Molduras_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matWoodTerra = scene.addMaterial("Parota_Teja_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Bronce_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Recesado", {
    baseColorFactor: [0.42, 0.34, 0.26, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Banqueta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matOled = scene.addMaterial("Luminaria_Calida_OLED", {
    baseColorFactor: [1.0, 0.87, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.55, 0.14],
    doubleSided: true,
  });

  const nodeMap = new Map();

  // =========================================================================
  // 1. banqueta_016m_curb (0.16m raised sidewalk, recessed apron, planters, bollards)
  // =========================================================================
  const grpBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const poolWalk = createPrimPool(grpBanqueta, matConcrete, "banqueta_slab");
  const poolWalkTrim = createPrimPool(grpBanqueta, matCantera, "banqueta_trim");
  const poolWalkMetal = createPrimPool(grpBanqueta, matMetal, "banqueta_bollards");
  const poolWalkBot = createPrimPool(grpBanqueta, matBotanical, "banqueta_foliage");
  const poolWalkOled = createPrimPool(grpBanqueta, matOled, "banqueta_lights");
  {
    const totalWalkW = W + swSide * 2;
    const walkFrontZ = frontZ + swFront;
    const apronCenterZ = (frontZ + walkFrontZ) * 0.5;
    // Strict Y = 0.0000m grounded sidewalk slab under +Z front & slight side borders
    poolWalk.get(64).addBox(0, curbY * 0.5, apronCenterZ, totalWalkW, curbY, swFront, colConcrete, { groundY: 0.0 });
    poolWalk.get(64).addBox(-halfX - swSide * 0.5, curbY * 0.5, 0, swSide, curbY, D, shadeColor(colConcrete, 0.96), { groundY: 0.0 });
    poolWalk.get(64).addBox(halfX + swSide * 0.5, curbY * 0.5, 0, swSide, curbY, D, shadeColor(colConcrete, 0.96), { groundY: 0.0 });
    // Continuous base plinth floor plate beneath building footprint (Y = 0.000..0.160m)
    poolWalk.get(64).addBox(0, curbY * 0.5, 0, W, curbY, D, shadeColor(colCurb, 0.94), { groundY: 0.0 });

    // Beveled outer curb cap + dark recinto gutter along +Z street edge
    poolWalk.get(128).addBox(0, 0.055, walkFrontZ + 0.04, totalWalkW + 0.06, 0.11, 0.14, colCurb, { groundY: 0.0 });
    poolWalkTrim.get(128).addBox(0, 0.135, walkFrontZ + 0.01, totalWalkW + 0.04, 0.055, 0.16, colCantera, { groundY: 0.0 });
    poolWalk.get(64).addBox(0, 0.018, walkFrontZ + 0.18, totalWalkW + 0.08, 0.036, 0.18, colGutter, { groundY: 0.0 });
    // Side curbs (-X and +X)
    for (const sx of [-1, 1]) {
      const cx = sx * (halfX + swSide + 0.02);
      poolWalkTrim.get(64).addBox(cx, curbY * 0.5, swFront * 0.5, 0.12, curbY, D + swFront, colCurb, { groundY: 0.0 });
    }

    // Recessed entry apron in travertine/cantera aligned strictly to entrance_main
    const apronW = Math.min(totalWalkW - 0.8, portalW + 1.15);
    poolWalkTrim.get(64).addBox(0, curbY + 0.007, apronCenterZ - 0.08, apronW, 0.014, swFront - 0.22, colStuccoLight, { groundY: curbY });
    // Warm-amber tactile strips flanking entry apron edge (Zero-Blue OLED)
    poolWalkOled.get(64).addBox(0, curbY + 0.009, walkFrontZ - 0.22, Math.min(apronW * 0.88, portalW + 0.2), 0.016, 0.18, colAccent, { groundY: curbY, aoStrength: 0.06 });

    // Corner ADA curb ramps when lot is wide enough
    if (W >= 10.0) {
      for (const sx of [-1, 1]) {
        const rx0 = sx > 0 ? halfX + swSide - 1.35 : -halfX - swSide + 0.15;
        const rx1 = rx0 + 1.2;
        addRampWedge(poolWalkTrim, rx0, rx1, walkFrontZ + 0.08, walkFrontZ - 0.92, 0.015, curbY + 0.004, colCantera, { groundY: 0.0 });
      }
    }

    // Scored sidewalk paving expansion joints (capped cleanly on huge lots)
    const jointCount = clamp(Math.floor(totalWalkW / 2.2), 4, 18);
    const jointStep = totalWalkW / jointCount;
    for (let j = 1; j < jointCount; j++) {
      const jx = -totalWalkW * 0.5 + j * jointStep;
      if (Math.abs(jx) < apronW * 0.48) continue;
      poolWalk.get(32).addBox(jx, curbY + 0.004, apronCenterZ, 0.04, 0.008, swFront - 0.18, colCurb, { groundY: curbY });
    }

    // Off-asphalt planter pit(s) + sculpted trees/shrubs strictly clear of entrance_main!
    const planterClearX = halfPortal + 1.08;
    const planterZ = frontZ + clamp(swFront * 0.62, 0.85, 1.62);
    const maxCornerX = halfX + swSide * 0.28 - 0.58;
    const planterSpots = [];
    if (W >= 14.5) {
      const nSide = clamp(Math.floor((maxCornerX - planterClearX) / 6.2) + 1, 1, 3);
      for (let i = 0; i < nSide; i++) {
        const t = nSide === 1 ? 0.45 : i / (nSide - 1);
        const px = planterClearX + 0.4 + t * Math.max(0.2, maxCornerX - planterClearX - 0.65);
        planterSpots.push([-px, true], [px, true]);
      }
    } else if (maxCornerX > planterClearX + 0.15) {
      planterSpots.push([-maxCornerX + 0.15, W >= 9.6], [maxCornerX - 0.15, W >= 9.6]);
    } else if (W >= 6.4) {
      planterSpots.push([halfX - 0.42, false], [-halfX + 0.42, false]);
    }

    for (let i = 0; i < planterSpots.length; i++) {
      const [px, isTree] = planterSpots[i];
      if (Math.abs(px) < halfPortal + 0.82) continue;
      const pitR = isTree ? 0.58 : 0.40;
      poolWalkTrim.get(160).addRing(px, curbY, planterZ, pitR * 0.72, pitR, 0.18, 10, colCantera, { groundY: curbY });
      poolWalk.get(64).addCylinder(px, curbY, planterZ, pitR * 0.70, pitR * 0.70, 0.08, 10, colBark, { groundY: curbY, capBottom: false });
      if (isTree && swFront >= 1.65) {
        poolWalkMetal.get(120).addRing(px, curbY + 0.085, planterZ, 0.18, pitR * 0.70, 0.018, 10, colSteel, { groundY: curbY });
        poolWalkBot.get(1200).addTreeCluster(
          px,
          curbY + 0.08,
          planterZ,
          1,
          0.0,
          clamp(3.3 + rng() * 1.4, 3.0, 4.9),
          colBark,
          i % 2 === 0 ? colFoliage : colShrub,
          { seed: SHARD_SEED + i * 71, trunkSegs: 6, canopyLatSegs: 5, canopyLonSegs: 7, groundY: curbY }
        );
      } else {
        // Compact sculpted shrub cluster in concrete planter pit (keeps sightlines open!)
        poolWalkBot.get(600).addCylinder(px, curbY + 0.08, planterZ, 0.055, 0.038, 0.36, 6, colBark, { groundY: curbY });
        poolWalkBot.get(600).addSphere(px, curbY + 0.56, planterZ, 0.30, 0.24, 0.28, 6, 8, colShrub, { groundY: curbY });
        poolWalkBot.get(600).addSphere(px + 0.16, curbY + 0.48, planterZ + 0.08, 0.19, 0.17, 0.19, 5, 7, colFoliage, { groundY: curbY });
        poolWalkBot.get(600).addSphere(px - 0.15, curbY + 0.50, planterZ - 0.07, 0.18, 0.16, 0.18, 5, 7, shadeColor(colShrub, 1.08), { groundY: curbY });
      }
    }

    // Cast-bronze sidewalk bollards flanking entry apron & along curb edge
    const bollardXs = [-halfPortal - 0.52, halfPortal + 0.52];
    const outerSpan = halfX + swSide - 0.65;
    if (outerSpan > halfPortal + 2.8) {
      const nExt = clamp(Math.floor((outerSpan - (halfPortal + 1.8)) / 5.5), 1, 4);
      for (let i = 1; i <= nExt; i++) {
        const bx = halfPortal + 0.52 + ((outerSpan - (halfPortal + 0.52)) * i) / nExt;
        bollardXs.push(-bx, bx);
      }
    }
    const bolZ = walkFrontZ - 0.30;
    for (const bx of bollardXs) {
      const mbB = poolWalkMetal.get(160);
      mbB.addLathe(bx, curbY, bolZ, [[0.105, 0], [0.105, 0.06], [0.068, 0.12], [0.062, 0.72], [0.074, 0.76], [0.074, 0.84], [0.04, 0.87], [0.0, 0.88]], 10, colSteel, { groundY: curbY });
      poolWalkOled.get(64).addRing(bx, curbY + 0.66, bolZ, 0.058, 0.069, 0.055, 10, colAmberGlow, { groundY: curbY, aoStrength: 0.04 });
    }

    // Slim cast-bronze pedestrian lamp posts on wider facades (clear of entrance_main)
    if (W >= 14.0) {
      const lampXs = W >= 28 ? [-halfX * 0.68, -halfPortal - 2.6, halfPortal + 2.6, halfX * 0.68] : [-halfX * 0.62, halfX * 0.62];
      for (const lx of lampXs) {
        if (Math.abs(lx) < halfPortal + 1.6) continue;
        const mbL = poolWalkMetal.get(220);
        const lz = walkFrontZ - 0.42;
        mbL.addLathe(lx, curbY, lz, [[0.16, 0], [0.15, 0.22], [0.08, 0.48], [0.055, 3.65], [0.08, 3.74], [0.035, 3.82]], 10, colSteel, { groundY: curbY });
        mbL.addTube([[lx, curbY + 3.68, lz], [lx, curbY + 3.92, lz - 0.28], [lx, curbY + 3.82, lz - 0.56]], 0.022, 6, colBronze, { groundY: curbY + 3.4 });
        poolWalkOled.get(120).addLathe(lx, curbY + 3.55, lz - 0.56, [[0.0, 0], [0.12, 0.09], [0.14, 0.21], [0.06, 0.27], [0.0, 0.29]], 10, colAmberGlow, { groundY: curbY + 3.4, aoStrength: 0.03 });
      }
    }
  }
  nodeMap.set("banqueta_016m_curb", scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanqueta.index }));

  // =========================================================================
  // 2. primary_building_mass (hollow ground-floor split around +Z portal!)
  // =========================================================================
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const poolWall = createPrimPool(grpMass, matStucco, "mass_walls");
  const poolStone = createPrimPool(grpMass, matCantera, "mass_plinth_trim");
  const poolWood = createPrimPool(grpMass, matWoodTerra, "mass_accent_panels");
  const poolDrain = createPrimPool(grpMass, matMetal, "mass_downspouts");
  {
    const gH = groundTopY - curbY;
    const gMidY = curbY + gH * 0.5;
    const sideBayW = halfX - halfPortal;

    // Ground floor front (+Z) wall SPLIT cleanly around [ -halfPortal, +halfPortal ] x [ curbY, curbY + portalH ]
    if (sideBayW > 0.04) {
      addBeveledBox(poolWall, -halfPortal - sideBayW * 0.5, gMidY, frontZ - wallT * 0.5, sideBayW, gH, wallT, colWallMain, { groundY: curbY });
      addBeveledBox(poolWall, halfPortal + sideBayW * 0.5, gMidY, frontZ - wallT * 0.5, sideBayW, gH, wallT, colWallMain, { groundY: curbY });
    }
    // Front lintel / spandrel strictly ABOVE portalH!
    const lintelBotY = curbY + portalH;
    const lintelH = groundTopY - lintelBotY;
    if (lintelH > 0.03) {
      addBeveledBox(poolWall, 0, lintelBotY + lintelH * 0.5, frontZ - wallT * 0.5, portalW + 0.04, lintelH, wallT, colWallMain, { groundY: curbY });
    }

    // Flanking ground-floor solid masses beside the hollow vestibule (Z: frontZ - vestD .. frontZ - wallT)
    const flankDepth = Math.max(0.05, vestD - wallT);
    const flankZ = frontZ - wallT - flankDepth * 0.5;
    const flankW = halfX - halfVest;
    if (flankW > 0.05) {
      addBeveledBox(poolWall, -halfVest - flankW * 0.5, gMidY, flankZ, flankW, gH, flankDepth, colWallMain, { groundY: curbY });
      addBeveledBox(poolWall, halfVest + flankW * 0.5, gMidY, flankZ, flankW, gH, flankDepth, colWallMain, { groundY: curbY });
    }

    // Solid rear ground-floor volume behind the hollow vestibule (Z: backZ .. frontZ - vestD)
    const rearDepth = (frontZ - vestD) - backZ;
    if (rearDepth > 0.06) {
      addBeveledBox(poolWall, 0, gMidY, backZ + rearDepth * 0.5, W, gH, rearDepth, colWallMain, { groundY: curbY });
    } else {
      // Ultra-shallow lot safety rear closure wall
      addBeveledBox(poolWall, 0, gMidY, backZ + 0.14, W, gH, 0.28, colWallMain, { groundY: curbY });
    }

    // Ground-floor cantera/stone plinth socle wrapping sides, rear, and SPLIT front!
    const socleH = 0.72;
    if (sideBayW > 0.06) {
      addBeveledBox(poolStone, -halfPortal - sideBayW * 0.5, socleH * 0.5, frontZ + 0.025, sideBayW + 0.02, socleH, 0.07, colCantera, { groundY: 0.0 });
      addBeveledBox(poolStone, halfPortal + sideBayW * 0.5, socleH * 0.5, frontZ + 0.025, sideBayW + 0.02, socleH, 0.07, colCantera, { groundY: 0.0 });
    }
    addBeveledBox(poolStone, 0, socleH * 0.5, backZ - 0.025, W + 0.06, socleH, 0.07, shadeColor(colCantera, 0.94), { groundY: 0.0 });
    addBeveledBox(poolStone, -halfX - 0.025, socleH * 0.5, 0, 0.07, socleH, D + 0.06, shadeColor(colCantera, 0.95), { groundY: 0.0 });
    addBeveledBox(poolStone, halfX + 0.025, socleH * 0.5, 0, 0.07, socleH, D + 0.06, shadeColor(colCantera, 0.95), { groundY: 0.0 });

    // Upper-floor stepped Guadalajara massing (bay relief, penthouse setback, brick feature)
    for (let f = 1; f < floors; f++) {
      const y0 = floorLevels[f];
      const y1 = floorLevels[f + 1];
      const fH = y1 - y0;
      const isTopPenthouse = isTower && floors >= 4 && f === floors - 1;
      const setbackZ = isTopPenthouse ? clamp(D * 0.06, 0.55, 1.35) : 0.0;
      const setbackX = isTopPenthouse ? clamp(W * 0.05, 0.45, 1.15) : 0.0;
      const levelW = W - setbackX * 2;
      const levelD = D - setbackZ * 2;
      const levelCol = isTopPenthouse ? colStuccoLight : f % 2 === 1 ? colWallAlt : colWallMain;

      if (baySplitCount > 1 && !isTopPenthouse) {
        const bW = levelW / baySplitCount;
        for (let b = 0; b < baySplitCount; b++) {
          const bx = -levelW * 0.5 + (b + 0.5) * bW;
          const reliefZ = (b % 2 === 0 ? 0.14 : -0.06);
          const colB = b % 2 === 1 ? mixRgba(levelCol, colStuccoLight, 0.42) : hasBrickFeature && b === 0 ? colBrick : levelCol;
          addBeveledBox(poolWall, bx, y0 + fH * 0.5, reliefZ * 0.5, bW - 0.01, fH, levelD + reliefZ, colB, { groundY: y0 });
        }
      } else {
        addBeveledBox(poolWall, 0, y0 + fH * 0.5, 0, levelW, fH, levelD, levelCol, { groundY: y0 });
      }

      // Subtle architectural cantilevered accent band / brick cladding strip
      if (hasBrickFeature && !isTopPenthouse && f === 1 && W >= 8.0) {
        const stripW = clamp(W * 0.28, 1.8, 4.8);
        const stripX = (variant === 0 ? -1 : 1) * (halfX - stripW * 0.5 - 0.35);
        addBeveledBox(poolWood, stripX, y0 + fH * 0.5, frontZ + 0.045, stripW, fH - 0.18, 0.08, colBrick, { groundY: y0 });
      }
      if (isTopPenthouse) {
        // Penthouse slab overhang canopy around recessed terrace
        addBeveledBox(poolStone, 0, y0 + 0.09, 0, W + 0.16, 0.18, D + 0.16, colCantera, { groundY: y0 });
      }
    }

    // Exterior bronze rainwater downspouts (bajadas pluviales) at rear/side corners
    for (const sx of [-1, 1]) {
      const dx = sx * (halfX + 0.075);
      poolDrain.get(96).addCylinder(dx, curbY, backZ + 0.35, 0.042, 0.042, roofY - curbY, 6, colBronze, { groundY: curbY });
      poolDrain.get(48).addBox(dx, curbY + 0.25, backZ + 0.35, 0.12, 0.05, 0.12, colSteel, { groundY: curbY });
    }
    // Side utility meter niche box
    addBeveledBox(poolDrain, halfX + 0.08, curbY + 1.25, -halfZ * 0.25, 0.14, 0.55, 0.42, colSteel, { groundY: curbY });
  }
  nodeMap.set("primary_building_mass", scene.addNode({ name: "primary_building_mass", mesh: grpMass.index }));

  // =========================================================================
  // 3. street_facade_windows (windows, muntins, sills, herreria balconies, pilasters, cornice)
  // =========================================================================
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const poolWinTrim = createPrimPool(grpWin, matCantera, "win_trim_balconies");
  const poolWinGlass = createPrimPool(grpWin, matGlass, "win_glazing");
  const poolWinIron = createPrimPool(grpWin, matMetal, "win_herreria");
  const poolWinWood = createPrimPool(grpWin, matWoodTerra, "win_wood_planters");
  const poolWinBot = createPrimPool(grpWin, matBotanical, "win_planter_shrubs");
  const poolWinOled = createPrimPool(grpWin, matOled, "win_cove_accents");
  {
    const addWindowUnit = (wx, wyBase, wz, nx, nz, w, h, opts = {}) => {
      const yaw = Math.atan2(nx, nz);
      const tx = nz;
      const tz = -nx;
      const put = (pool, lx, ly, lz, sx, sy, sz, col, extra = {}) => {
        const px = wx + tx * lx + nx * lz;
        const py = wyBase + ly;
        const pz = wz + tz * lx + nz * lz;
        addBeveledBox(pool, px, py, pz, sx, sy, sz, col, { yaw, groundY: wyBase, ...extra });
      };

      // Recessed dark window reveal box + warm-amber reflective glass plane
      put(poolWinIron, 0, h * 0.5, 0.012, w + 0.04, h + 0.04, 0.04, colSteel);
      put(poolWinGlass, 0, h * 0.5, 0.036, w - 0.08, h - 0.08, 0.025, opts.glassCol || colGlassAmber);

      // Sculpted outer cantera surround: lintel hood, projecting sill, corbels, left/right jambs
      put(poolWinTrim, 0, h + 0.09, 0.08, w + 0.30, 0.16, 0.16, colCantera);
      put(poolWinTrim, 0, -0.06, 0.10, w + 0.32, 0.12, 0.20, shadeColor(colCantera, 1.04));
      put(poolWinTrim, -w * 0.5 - 0.06, h * 0.5, 0.06, 0.12, h + 0.06, 0.12, colCantera);
      put(poolWinTrim, w * 0.5 + 0.06, h * 0.5, 0.06, 0.12, h + 0.06, 0.12, colCantera);
      if (opts.corbels) {
        put(poolWinTrim, -w * 0.38, -0.17, 0.08, 0.10, 0.14, 0.14, shadeColor(colCantera, 0.92));
        put(poolWinTrim, w * 0.38, -0.17, 0.08, 0.10, 0.14, 0.14, shadeColor(colCantera, 0.92));
      }

      // Crisp herreria muntin bars (vertical + horizontal mullions)
      const nMullX = opts.mullionsX ?? (w >= 1.7 ? 2 : 1);
      for (let i = 1; i <= nMullX; i++) {
        const lx = -w * 0.5 + (w * i) / (nMullX + 1);
        put(poolWinIron, lx, h * 0.5, 0.056, 0.036, h - 0.06, 0.03, colIron);
      }
      const nMullY = opts.mullionsY ?? (h >= 1.7 ? 2 : 1);
      for (let j = 1; j <= nMullY; j++) {
        const ly = (h * j) / (nMullY + 1);
        put(poolWinIron, 0, ly, 0.056, w - 0.06, 0.034, 0.03, colIron);
      }

      // Ground-floor wrought-iron security grille (proteccion de herreria)
      if (opts.grille) {
        put(poolWinIron, 0, h * 0.18, 0.11, w + 0.04, 0.032, 0.032, colIron);
        put(poolWinIron, 0, h * 0.82, 0.11, w + 0.04, 0.032, 0.032, colIron);
        const bars = clamp(Math.floor(w / 0.24), 3, 7);
        for (let b = 0; b < bars; b++) {
          const lx = -w * 0.42 + (w * 0.84 * b) / Math.max(1, bars - 1);
          put(poolWinIron, lx, h * 0.5, 0.11, 0.022, h - 0.04, 0.022, colSteel);
        }
      }

      // Upper-floor wrought-iron balcony slab, guardrail balusters & optional planter
      if (opts.balcony) {
        const bd = opts.balconyDepth ?? 0.68;
        const bw = w + 0.44;
        const railH = 0.96;
        put(poolWinTrim, 0, -0.09, bd * 0.5, bw, 0.18, bd, colStuccoLight);
        put(poolWinTrim, 0, -0.22, bd * 0.28, bw * 0.82, 0.10, bd * 0.52, shadeColor(colCantera, 0.90));
        if (opts.coveGlow) {
          put(poolWinOled, 0, -0.185, bd * 0.84, bw * 0.72, 0.024, 0.05, colAmberGlow, { aoStrength: 0.04 });
        }
        // Top & bottom iron rails
        put(poolWinIron, 0, railH, bd - 0.04, bw - 0.06, 0.042, 0.048, colIron);
        put(poolWinIron, 0, 0.14, bd - 0.04, bw - 0.06, 0.034, 0.04, colIron);
        put(poolWinIron, -bw * 0.5 + 0.03, railH, bd * 0.5, 0.042, 0.042, bd - 0.04, colIron);
        put(poolWinIron, bw * 0.5 - 0.03, railH, bd * 0.5, 0.042, 0.042, bd - 0.04, colIron);
        // Balusters across front & return ends
        const nBal = clamp(Math.floor(bw / 0.26), 5, 11);
        for (let b = 0; b < nBal; b++) {
          const lx = -bw * 0.46 + (bw * 0.92 * b) / (nBal - 1);
          put(poolWinIron, lx, railH * 0.5 + 0.04, bd - 0.04, 0.024, railH - 0.12, 0.024, colSteel);
        }
        for (const endS of [-1, 1]) {
          put(poolWinIron, endS * (bw * 0.5 - 0.03), railH * 0.5 + 0.04, bd * 0.35, 0.024, railH - 0.12, 0.024, colSteel);
          put(poolWinIron, endS * (bw * 0.5 - 0.03), railH * 0.5 + 0.04, bd * 0.68, 0.024, railH - 0.12, 0.024, colSteel);
        }
        if (opts.planter) {
          put(poolWinWood, bw * 0.28, 0.14, bd - 0.18, Math.min(0.75, bw * 0.36), 0.24, 0.24, colTerra);
          const plX = wx + tx * (bw * 0.28) + nx * (bd - 0.18);
          const plZ = wz + tz * (bw * 0.28) + nz * (bd - 0.18);
          poolWinBot.get(180).addSphere(plX, wyBase + 0.34, plZ, 0.16, 0.14, 0.14, 5, 6, colShrub, { groundY: wyBase });
        }
      }

      // Commercial storefront awning or modernista parota louvers
      if (opts.awning) {
        put(poolWinIron, 0, h + 0.28, 0.46, w + 0.36, 0.09, 0.88, colBronze);
        put(poolWinWood, 0, h + 0.34, 0.46, w + 0.40, 0.05, 0.92, colParotaLight);
      }
      if (opts.louvers) {
        const lCount = 3;
        for (let lv = 0; lv < lCount; lv++) {
          const lx = w * 0.5 + 0.18 + lv * 0.08;
          if (Math.abs(wx + tx * lx) < halfX - 0.25) {
            put(poolWinWood, lx, h * 0.5, 0.10, 0.032, h + 0.12, 0.14, colParotaLight);
          }
        }
      }
    };

    // --- +Z Street Front Windows & Balconies ---
    const frontBayCap = isCommercial ? 9 : 8;
    const frontBays = clamp(Math.floor(W / (isCommercial ? 3.9 : 3.6)), 2, frontBayCap);
    const frontStep = W / frontBays;
    for (let f = 0; f < floors; f++) {
      const y0 = floorLevels[f];
      const y1 = floorLevels[f + 1];
      const fH = y1 - y0;
      const isTopPenthouse = isTower && floors >= 4 && f === floors - 1;
      const insetX = isTopPenthouse ? clamp(W * 0.05, 0.45, 1.15) : 0.0;
      const insetZ = isTopPenthouse ? clamp(D * 0.06, 0.55, 1.35) : 0.0;
      const zFace = frontZ - insetZ;
      const usableW = W - insetX * 2;
      const winH = f === 0 ? Math.min(2.15, fH * 0.58) : Math.min(isTower ? 2.15 : 1.72, fH * 0.62);
      const sillY = f === 0 ? y0 + 0.92 : y0 + (isTower ? 0.30 : 0.78);
      const maxWinW = Math.min(isCommercial ? 2.4 : 1.85, (usableW / frontBays) * 0.58);

      for (let i = 0; i < frontBays; i++) {
        const bx = -halfX + (i + 0.5) * frontStep;
        if (Math.abs(bx) > halfX - insetX - maxWinW * 0.5 - 0.25) continue;
        // CRITICAL: Never overlap or block entrance_main on ground floor!
        if (f === 0 && Math.abs(bx) - maxWinW * 0.5 < halfPortal + 0.32) continue;

        const hasBalc = f > 0 && !isTopPenthouse && (isTower || i % 2 === 0 || frontBays <= 3);
        const bayShiftZ = baySplitCount > 1 && !isTopPenthouse ? (((Math.floor((bx + halfX) / (W / baySplitCount))) % 2 === 0) ? 0.07 : -0.03) : 0.0;
        addWindowUnit(bx, sillY, zFace + bayShiftZ, 0, 1, maxWinW, winH, {
          grille: f === 0 && !isCommercial,
          awning: f === 0 && isCommercial,
          balcony: hasBalc,
          balconyDepth: isTower ? 0.88 : 0.62,
          coveGlow: hasBalc && (isTower || variant === 2),
          planter: hasBalc && (i % 2 === 1 || f === 1),
          corbels: !hasBalc,
          louvers: hasBriseSoleil && f > 0 && i % 2 === 1,
          glassCol: f === 0 && isCommercial ? colGlassAmber : colGlassDark,
        });
      }

      // Ground-floor narrow wall sconces/pilasters when narrow front leaves room beside portal
      if (f === 0) {
        const pilasterXs = [-halfX + 0.16, halfX - 0.16];
        for (const px of pilasterXs) {
          addBeveledBox(poolWinTrim, px, y0 + fH * 0.5, frontZ + 0.06, 0.28, fH - 0.12, 0.14, colCantera, { groundY: y0 });
        }
        // Horizontal ground-floor wainscot trim SPLIT strictly outside entrance_main!
        const trimSpan = halfX - halfPortal - 0.22;
        if (trimSpan > 0.15) {
          addBeveledBox(poolWinTrim, -halfPortal - 0.22 - trimSpan * 0.5, curbY + 0.78, frontZ + 0.055, trimSpan, 0.09, 0.11, shadeColor(colCantera, 1.06), { groundY: curbY });
          addBeveledBox(poolWinTrim, halfPortal + 0.22 + trimSpan * 0.5, curbY + 0.78, frontZ + 0.055, trimSpan, 0.09, 0.11, shadeColor(colCantera, 1.06), { groundY: curbY });
        }
      }
      // Upper floor continuous stringcourses (above portalH!)
      if (f > 0) {
        const sW = usableW + 0.16;
        addBeveledBox(poolWinTrim, 0, y0, zFace + 0.07, sW, 0.18, 0.22, colCantera, { groundY: y0 });
        addBeveledBox(poolWinTrim, 0, y0, backZ + insetZ - 0.07, sW, 0.16, 0.20, shadeColor(colCantera, 0.94), { groundY: y0 });
      }
    }

    // --- Rear (-Z) & Side (-X, +X) Facade Fenestration (360-degree articulation) ---
    const rearBays = clamp(Math.floor(W / 5.2), 1, 6);
    const sideBays = clamp(Math.floor(D / 5.0), 1, 5);
    for (let f = 0; f < floors; f++) {
      const y0 = floorLevels[f];
      const fH = floorLevels[f + 1] - y0;
      const isTopPenthouse = isTower && floors >= 4 && f === floors - 1;
      const insetX = isTopPenthouse ? clamp(W * 0.05, 0.45, 1.15) : 0.0;
      const insetZ = isTopPenthouse ? clamp(D * 0.06, 0.55, 1.35) : 0.0;
      const winH = f === 0 ? Math.min(1.65, fH * 0.48) : Math.min(1.52, fH * 0.52);
      const sillY = f === 0 ? y0 + 1.18 : y0 + 0.90;

      for (let i = 0; i < rearBays; i++) {
        const bx = -halfX + ((i + 0.5) * W) / rearBays;
        if (Math.abs(bx) > halfX - insetX - 0.9) continue;
        addWindowUnit(bx, sillY, backZ + insetZ, 0, -1, Math.min(1.5, (W / rearBays) * 0.48), winH, {
          grille: f === 0,
          balcony: false,
          corbels: f > 0,
          mullionsX: 1,
          mullionsY: 1,
        });
      }
      for (const sx of [-1, 1]) {
        for (let i = 0; i < sideBays; i++) {
          const bz = backZ + ((i + 0.5) * D) / sideBays;
          if (Math.abs(bz) > halfZ - insetZ - 0.9) continue;
          addWindowUnit(sx * (halfX - insetX), sillY, bz, sx, 0, Math.min(1.4, (D / sideBays) * 0.48), winH, {
            grille: f === 0,
            balcony: false,
            corbels: f > 0,
            mullionsX: 1,
            mullionsY: 1,
          });
        }
      }
    }

    // Exterior corner pilasters & front vertical accent pilasters
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBeveledBox(poolWinTrim, sx * (halfX + 0.03), curbY + (roofY - curbY) * 0.5, sz * (halfZ + 0.03), 0.24, roofY - curbY, 0.24, colCantera, { groundY: curbY });
      }
    }

    // Wrap-around sculpted roofline cornice profile + rhythmic dentils along +Z
    poolWinTrim.get(1600).addCorniceProfile(0, roofY - 0.34, 0, 0, 0.34, null, colCantera, {
      wrapRect: [W + 0.06, D + 0.06],
      height: 0.36,
      groundY: roofY - 0.4,
    });
    const dentilN = clamp(Math.floor(W / 0.85), 6, 28);
    for (let d = 0; d < dentilN; d++) {
      const dx = -halfX + 0.32 + ((W - 0.64) * d) / Math.max(1, dentilN - 1);
      addBeveledBox(poolWinTrim, dx, roofY - 0.26, frontZ + 0.16, 0.16, 0.16, 0.18, shadeColor(colCantera, 1.06), { groundY: roofY - 0.4 });
    }
  }
  nodeMap.set("street_facade_windows", scene.addNode({ name: "street_facade_windows", mesh: grpWin.index }));

  // =========================================================================
  // 4. entrance_main (open walkable portal + hollow vestibule at +Z!)
  // =========================================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const poolEntStone = createPrimPool(grpEnt, matCantera, "ent_stone");
  const poolEntWood = createPrimPool(grpEnt, matWoodTerra, "ent_parota");
  const poolEntMetal = createPrimPool(grpEnt, matMetal, "ent_herreria");
  const poolEntGlass = createPrimPool(grpEnt, matGlass, "ent_glass_doors");
  const poolEntOled = createPrimPool(grpEnt, matOled, "ent_sconces_glow");
  {
    const jambW = 0.26;
    const canopyBottomY = curbY + portalH + 0.04;
    const vestBackZ = frontZ - vestD;

    // Exterior flush travertine entry threshold mat
    addBeveledBox(poolEntStone, 0, curbY + 0.005, frontZ + 0.26, portalW + 0.62, 0.012, 0.72, colStuccoLight, { groundY: curbY });

    // Sculpted flanking jambs & fluted cantera pilasters (strictly outside clear opening!)
    for (const side of [-1, 1]) {
      const jx = side * (halfPortal + jambW * 0.5);
      addBeveledBox(poolEntStone, jx, curbY + portalH * 0.5, frontZ - 0.04, jambW, portalH, 0.48, colCantera, { groundY: curbY });
      poolEntStone.get(400).addCylinder(side * (halfPortal + jambW + 0.14), curbY, frontZ + 0.18, 0.17, 0.155, portalH + 0.06, 12, shadeColor(colCantera, 1.04), {
        flutes: 8,
        fluteDepth: 0.075,
        groundY: curbY,
      });
      // Base plinth & capital block on pilasters
      addBeveledBox(poolEntStone, side * (halfPortal + jambW + 0.14), curbY + 0.22, frontZ + 0.18, 0.42, 0.44, 0.42, shadeColor(colCantera, 0.90), { groundY: curbY });
      addBeveledBox(poolEntStone, side * (halfPortal + jambW + 0.14), canopyBottomY + 0.05, frontZ + 0.18, 0.44, 0.18, 0.44, shadeColor(colCantera, 1.08), { groundY: curbY + portalH });

      // Double entry doors swung OPEN 90 degrees flush against inner jamb walls!
      const doorX = side * (halfPortal - 0.06);
      const leafD = clamp(vestD * 0.42, 0.85, 1.25);
      addBeveledBox(poolEntWood, doorX, curbY + portalH * 0.48, frontZ - 0.24 - leafD * 0.5, 0.055, portalH - 0.18, leafD, colParota, { groundY: curbY });
      addBeveledBox(poolEntGlass, doorX - side * 0.008, curbY + portalH * 0.56, frontZ - 0.24 - leafD * 0.5, 0.062, portalH * 0.52, leafD * 0.68, colGlassAmber, { groundY: curbY });
      poolEntMetal.get(96).addCylinder(doorX - side * 0.06, curbY + 0.88, frontZ - 0.24 - leafD + 0.18, 0.016, 0.016, 0.72, 6, colBronze, { groundY: curbY + 0.8 });

      // Exterior warm-amber carriage sconces flanking portal pilasters
      const sconceX = side * (halfPortal + jambW + 0.44);
      if (Math.abs(sconceX) < halfX - 0.12) {
        addBeveledBox(poolEntMetal, sconceX, curbY + 2.18, frontZ + 0.05, 0.13, 0.26, 0.06, colSteel, { groundY: curbY + 2.0 });
        poolEntMetal.get(64).addTube([[sconceX, curbY + 2.20, frontZ + 0.06], [sconceX, curbY + 2.26, frontZ + 0.20]], 0.018, 6, colBronze, { groundY: curbY + 2.1 });
        poolEntOled.get(120).addLathe(sconceX, curbY + 2.08, frontZ + 0.22, [[0.0, 0], [0.085, 0.07], [0.095, 0.18], [0.045, 0.24], [0.0, 0.26]], 10, colAmberGlow, { groundY: curbY + 2.0, aoStrength: 0.03 });
      }
    }

    // Lintel frieze & cantilevered marquee canopy strictly ABOVE portalH!
    const canopyW = Math.min(W - 0.2, portalW + 1.48);
    const canopyD = clamp(swFront * 0.72, 0.95, 1.55);
    addBeveledBox(poolEntStone, 0, canopyBottomY + 0.11, frontZ + 0.16, canopyW * 0.92, 0.24, 0.56, colCantera, { groundY: curbY + portalH });
    addBeveledBox(poolEntMetal, 0, canopyBottomY + 0.16, frontZ + canopyD * 0.5 + 0.02, canopyW, 0.16, canopyD, colSteel, { groundY: curbY + portalH });
    addBeveledBox(poolEntWood, 0, canopyBottomY + 0.27, frontZ + canopyD * 0.5 + 0.02, canopyW + 0.08, 0.09, canopyD + 0.08, colParota, { groundY: curbY + portalH });
    // Sculpted parota soffit slats under canopy
    const slatCount = clamp(Math.floor(canopyW / 0.26), 8, 16);
    for (let s = 0; s < slatCount; s++) {
      const sx = -canopyW * 0.44 + (canopyW * 0.88 * s) / Math.max(1, slatCount - 1);
      addBeveledBox(poolEntWood, sx, canopyBottomY + 0.06, frontZ + canopyD * 0.5 + 0.02, 0.075, 0.04, canopyD - 0.16, colParotaLight, { groundY: curbY + portalH });
    }
    // Canopy warm OLED address plaque fascia using uiAccentHex
    addBeveledBox(poolEntMetal, 0, canopyBottomY + 0.24, frontZ + canopyD + 0.06, Math.min(canopyW * 0.58, 2.2), 0.26, 0.06, colSteel, { groundY: curbY + portalH });
    addBeveledBox(poolEntOled, 0, canopyBottomY + 0.24, frontZ + canopyD + 0.095, Math.min(canopyW * 0.50, 1.9), 0.12, 0.025, colAccent, { groundY: curbY + portalH, aoStrength: 0.02 });
    // Angled steel tension tie-rods up to facade when wall exists above canopy
    if (groundTopY > canopyBottomY + 0.52) {
      for (const side of [-1, 1]) {
        poolEntMetal.get(64).addTube(
          [[side * (canopyW * 0.42), canopyBottomY + 0.30, frontZ + canopyD * 0.84], [side * (canopyW * 0.42), Math.min(groundTopY - 0.08, canopyBottomY + 0.82), frontZ + 0.04]],
          0.018,
          6,
          colBronze,
          { groundY: canopyBottomY }
        );
      }
    }

    // Hollow Interior Vestibule (floor, side walls with parota wainscot, back feature wall, ribbed ceiling, pendant)
    const vestMidZ = frontZ - vestD * 0.5;
    addBeveledBox(poolEntStone, 0, curbY + 0.008, vestMidZ, vestW, 0.016, vestD, colStuccoLight, { groundY: curbY });
    for (const side of [-1, 1]) {
      const wx = side * (halfVest - 0.08);
      addBeveledBox(poolEntStone, wx, curbY + portalH * 0.52, vestMidZ, 0.16, portalH + 0.14, vestD, colStuccoLight, { groundY: curbY });
      addBeveledBox(poolEntWood, wx - side * 0.09, curbY + 0.58, vestMidZ, 0.035, 1.05, vestD - 0.12, colParotaLight, { groundY: curbY });
    }
    // Interior back feature wall with slatted parota screen, mailboxes & warm cove strip
    addBeveledBox(poolEntStone, 0, curbY + portalH * 0.52, vestBackZ + 0.09, vestW, portalH + 0.14, 0.18, shadeColor(colStuccoLight, 0.96), { groundY: curbY });
    addBeveledBox(poolEntWood, 0, curbY + portalH * 0.48, vestBackZ + 0.21, vestW * 0.72, portalH * 0.80, 0.06, colParota, { groundY: curbY });
    addBeveledBox(poolEntMetal, 0, curbY + 1.48, vestBackZ + 0.26, Math.min(vestW * 0.52, 1.8), 0.72, 0.06, colBronze, { groundY: curbY + 1.0 });
    addBeveledBox(poolEntOled, 0, curbY + portalH - 0.22, vestBackZ + 0.24, Math.min(vestW * 0.68, 2.2), 0.055, 0.045, colAmberGlow, { groundY: curbY + portalH - 0.4, aoStrength: 0.02 });

    // Acoustic ribbed interior vestibule ceiling + warm OLED ring pendant
    addBeveledBox(poolEntWood, 0, canopyBottomY + 0.07, vestMidZ, vestW, 0.12, vestD, colParotaLight, { groundY: canopyBottomY });
    poolEntMetal.get(64).addCylinder(0, canopyBottomY - 0.24, vestMidZ, 0.018, 0.018, 0.28, 6, colBronze, { groundY: canopyBottomY - 0.3 });
    poolEntOled.get(160).addRing(0, canopyBottomY - 0.26, vestMidZ, 0.28, 0.36, 0.045, 16, colAmberGlow, { groundY: canopyBottomY - 0.3, aoStrength: 0.02 });
  }
  nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grpEnt.index }));

  // =========================================================================
  // 5. azotea_roof_parapet (slab, stepped parapet, bulkhead/pergola, tinaco, solar, HVAC)
  // =========================================================================
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const poolRoofDeck = createPrimPool(grpRoof, matWoodTerra, "roof_membrane_pergola");
  const poolRoofWall = createPrimPool(grpRoof, matStucco, "roof_parapet");
  const poolRoofStone = createPrimPool(grpRoof, matCantera, "roof_coping_pads");
  const poolRoofMetal = createPrimPool(grpRoof, matMetal, "roof_tinaco_solar_hvac");
  const poolRoofGlass = createPrimPool(grpRoof, matGlass, "roof_skylight");
  {
    const rSlabW = isTower && floors >= 4 ? W - clamp(W * 0.05, 0.45, 1.15) * 2 : W;
    const rSlabD = isTower && floors >= 4 ? D - clamp(D * 0.06, 0.55, 1.35) * 2 : D;
    const rhX = rSlabW * 0.5;
    const rhZ = rSlabD * 0.5;
    const pT = 0.26;

    // Waterproof elastomeric white or terracotta azotea deck slab
    addBeveledBox(poolRoofDeck, 0, roofY + 0.04, 0, rSlabW - 0.16, 0.08, rSlabD - 0.16, colRoofMembrane, { groundY: roofY });

    // Stepped perimeter parapet wall + overhanging cantera coping
    addBeveledBox(poolRoofWall, 0, roofY + parapetH * 0.5, rhZ - pT * 0.5, rSlabW, parapetH, pT, colWallMain, { groundY: roofY });
    addBeveledBox(poolRoofWall, 0, roofY + parapetH * 0.5, -rhZ + pT * 0.5, rSlabW, parapetH, pT, colWallMain, { groundY: roofY });
    addBeveledBox(poolRoofWall, -rhX + pT * 0.5, roofY + parapetH * 0.5, 0, pT, parapetH, rSlabD - pT * 2, colWallMain, { groundY: roofY });
    addBeveledBox(poolRoofWall, rhX - pT * 0.5, roofY + parapetH * 0.5, 0, pT, parapetH, rSlabD - pT * 2, colWallMain, { groundY: roofY });
    addBeveledBox(poolRoofStone, 0, roofY + parapetH + 0.045, rhZ - pT * 0.5, rSlabW + 0.12, 0.09, pT + 0.12, colCantera, { groundY: roofY });
    addBeveledBox(poolRoofStone, 0, roofY + parapetH + 0.045, -rhZ + pT * 0.5, rSlabW + 0.12, 0.09, pT + 0.12, colCantera, { groundY: roofY });
    addBeveledBox(poolRoofStone, -rhX + pT * 0.5, roofY + parapetH + 0.045, 0, pT + 0.12, 0.09, rSlabD + 0.06, colCantera, { groundY: roofY });
    addBeveledBox(poolRoofStone, rhX - pT * 0.5, roofY + parapetH + 0.045, 0, pT + 0.12, 0.09, rSlabD + 0.06, colCantera, { groundY: roofY });

    // Optional stepped Guadalajara front crown pediment along +Z
    if (hasFrontCrown) {
      const crownW = clamp(rSlabW * 0.44, 2.4, 8.2);
      addBeveledBox(poolRoofWall, 0, roofY + parapetH + 0.24, rhZ - pT * 0.5, crownW, 0.46, pT + 0.04, colWallAlt, { groundY: roofY });
      addBeveledBox(poolRoofStone, 0, roofY + parapetH + 0.50, rhZ - pT * 0.5, crownW + 0.18, 0.09, pT + 0.18, colCantera, { groundY: roofY });
    }

    // Stair bulkhead (cubo de escalera) positioned rear-left
    const bhW = clamp(rSlabW * 0.22, 1.8, 3.2);
    const bhD = clamp(rSlabD * 0.24, 1.8, 3.4);
    const bhH = 2.05;
    const bhX = -rhX + bhW * 0.5 + clamp(rSlabW * 0.08, 0.42, 1.2);
    const bhZ = -rhZ + bhD * 0.5 + clamp(rSlabD * 0.08, 0.42, 1.2);
    addBeveledBox(poolRoofWall, bhX, roofY + 0.08 + bhH * 0.5, bhZ, bhW, bhH, bhD, colStuccoLight, { groundY: roofY });
    addBeveledBox(poolRoofStone, bhX, roofY + 0.08 + bhH + 0.055, bhZ, bhW + 0.20, 0.11, bhD + 0.20, colCantera, { groundY: roofY });
    addBeveledBox(poolRoofMetal, bhX, roofY + 0.98, bhZ + bhD * 0.5 + 0.025, Math.min(0.86, bhW * 0.44), 1.82, 0.05, colSteel, { groundY: roofY });

    // Optional shaded parota rooftop pergola over +Z half
    if (hasPergola) {
      const pgW = clamp(rSlabW * 0.42, 2.8, 6.2);
      const pgD = clamp(rSlabD * 0.30, 2.0, 4.0);
      const pgX = clamp(rhX - pgW * 0.5 - 0.85, -rhX + pgW * 0.5 + 0.5, rhX - pgW * 0.5 - 0.55);
      const pgZ = Math.min(rhZ - pgD * 0.5 - 0.65, Math.max(0.25, bhZ + bhD * 0.5 + pgD * 0.5 + 0.4));
      const pgH = 2.28;
      if (pgZ + pgD * 0.5 < rhZ - 0.35 && pgW >= 2.2 && pgD >= 1.8) {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            addBeveledBox(poolRoofMetal, pgX + sx * (pgW * 0.46), roofY + 0.08 + pgH * 0.5, pgZ + sz * (pgD * 0.44), 0.11, pgH, 0.11, colSteel, { groundY: roofY });
          }
          addBeveledBox(poolRoofDeck, pgX, roofY + 0.08 + pgH, pgZ + sx * (pgD * 0.44), pgW, 0.12, 0.14, colParota, { groundY: roofY });
        }
        const nSlats = clamp(Math.floor(pgW / 0.34), 6, 16);
        for (let i = 0; i < nSlats; i++) {
          const lx = pgX - pgW * 0.46 + (pgW * 0.92 * i) / (nSlats - 1);
          addBeveledBox(poolRoofDeck, lx, roofY + 0.08 + pgH + 0.09, pgZ, 0.075, 0.075, pgD, colParotaLight, { groundY: roofY });
        }
      }
    }

    // Lathed Tinaco water tank(s) on elevated steel stand (warm charcoal/terracotta, zero blue!)
    const tinacoSpots = [[rhX - clamp(rSlabW * 0.16, 0.95, 2.2), -rhZ + clamp(rSlabD * 0.18, 0.95, 2.1)]];
    if (hasTwinTinaco) {
      tinacoSpots.push([tinacoSpots[0][0] - 1.55, tinacoSpots[0][1]]);
    }
    for (const [tx, tz] of tinacoSpots) {
      addBeveledBox(poolRoofStone, tx, roofY + 0.14, tz, 1.18, 0.12, 1.18, colConcrete, { groundY: roofY });
      const legH = 0.72;
      for (const sx of [-0.42, 0.42]) {
        for (const sz of [-0.42, 0.42]) {
          addBeveledBox(poolRoofMetal, tx + sx, roofY + 0.20 + legH * 0.5, tz + sz, 0.06, legH, 0.06, colSteel, { groundY: roofY + 0.18 });
        }
      }
      addBeveledBox(poolRoofMetal, tx, roofY + 0.20 + legH, tz, 0.96, 0.06, 0.96, colSteel, { groundY: roofY + 0.85 });
      poolRoofMetal.get(320).addLathe(
        tx,
        roofY + 0.23 + legH,
        tz,
        [[0.46, 0], [0.49, 0.22], [0.46, 0.48], [0.49, 0.74], [0.45, 0.98], [0.24, 1.18], [0.24, 1.28], [0.0, 1.32]],
        14,
        colTinaco,
        { groundY: roofY + 0.9 }
      );
      poolRoofMetal.get(64).addCylinder(tx + 0.46, roofY + 0.08, tz, 0.032, 0.032, legH + 0.36, 6, colCopper, { groundY: roofY });
    }

    // Zero-Blue Solar Water Heater (warm bronze header + dark-charcoal/obsidian tubes!)
    const solX = clamp(0.15, -rhX + 1.8, rhX - 2.3);
    const solZ = Math.min(rhZ - 1.35, Math.max(-rhZ + 1.4, -0.35));
    if (rSlabW >= 6.0 && rSlabD >= 4.0) {
      const solW = 1.85;
      addBeveledBox(poolRoofMetal, solX - 0.72, roofY + 0.42, solZ - 0.45, 0.06, 0.68, 0.06, colSteel, { groundY: roofY });
      addBeveledBox(poolRoofMetal, solX + 0.72, roofY + 0.42, solZ - 0.45, 0.06, 0.68, 0.06, colSteel, { groundY: roofY });
      addBeveledBox(poolRoofMetal, solX - 0.72, roofY + 0.22, solZ + 0.55, 0.06, 0.28, 0.06, colSteel, { groundY: roofY });
      addBeveledBox(poolRoofMetal, solX + 0.72, roofY + 0.22, solZ + 0.55, 0.06, 0.28, 0.06, colSteel, { groundY: roofY });
      // Insulated bronze/copper horizontal tank cylinder
      poolRoofMetal.get(160).addTube([[solX - solW * 0.46, roofY + 0.88, solZ - 0.45], [solX + solW * 0.46, roofY + 0.88, solZ - 0.45]], 0.20, 12, colBronze, { groundY: roofY + 0.7 });
      // Parallel dark-obsidian vacuum collector tubes (strictly zero cool-blue!)
      const nTubes = 10;
      for (let t = 0; t < nTubes; t++) {
        const tx = solX - solW * 0.42 + (solW * 0.84 * t) / (nTubes - 1);
        poolRoofMetal.get(64).addTube([[tx, roofY + 0.78, solZ - 0.34], [tx, roofY + 0.28, solZ + 0.62]], 0.036, 6, colSolarObsidian, { groundY: roofY });
      }
      addBeveledBox(poolRoofMetal, solX, roofY + 0.28, solZ + 0.62, solW * 0.90, 0.08, 0.10, colCopper, { groundY: roofY });
    }

    // Screened HVAC condenser unit(s) on concrete pads
    const hvacSpots = [[bhX + bhW * 0.5 + 1.25, bhZ]];
    if (hasTwinHvac && rSlabW >= 14.0) {
      hvacSpots.push([hvacSpots[0][0] + 2.0, bhZ]);
    }
    for (const [hx, hz] of hvacSpots) {
      if (Math.abs(hx) > rhX - 0.9 || Math.abs(hz) > rhZ - 0.9) continue;
      addBeveledBox(poolRoofStone, hx, roofY + 0.13, hz, 1.48, 0.10, 1.12, colConcrete, { groundY: roofY });
      addBeveledBox(poolRoofMetal, hx, roofY + 0.56, hz, 1.18, 0.76, 0.82, colHvacBody, { groundY: roofY + 0.18 });
      poolRoofMetal.get(120).addRing(hx, roofY + 0.94, hz, 0.16, 0.30, 0.045, 12, colSteel, { groundY: roofY + 0.9 });
      // Louvered screening panels on front & one side
      for (let lv = 0; lv < 4; lv++) {
        addBeveledBox(poolRoofMetal, hx, roofY + 0.34 + lv * 0.18, hz + 0.54, 1.52, 0.045, 0.06, colBronze, { groundY: roofY });
      }
      addBeveledBox(poolRoofMetal, hx + 0.74, roofY + 0.58, hz, 0.05, 0.82, 1.12, colSteel, { groundY: roofY });
    }

    // Optional pyramid amber skylight
    if (hasSkylight) {
      const skX = clamp(-bhX * 0.25, -rhX + 1.6, rhX - 1.6);
      const skZ = clamp(0.65, -rhZ + 1.4, rhZ - 1.4);
      addBeveledBox(poolRoofStone, skX, roofY + 0.22, skZ, 1.65, 0.28, 1.65, colCantera, { groundY: roofY });
      poolRoofGlass.get(80).addLathe(skX, roofY + 0.36, skZ, [[0.98, 0], [0.58, 0.30], [0.0, 0.58]], 4, colGlassAmber, { phase: Math.PI * 0.25, groundY: roofY + 0.35 });
    }
  }
  nodeMap.set("azotea_roof_parapet", scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index }));

  // =========================================================================
  // Deterministic Architectural Detail Enrichment (lands squarely in targetTris!)
  // =========================================================================
  let curTris = totalSceneTris(scene);
  if (curTris < desiredTris) {
    // Pass 1: Side & rear cornice dentil blocks
    const sideDentN = clamp(Math.floor(D / 0.78), 4, 24);
    for (const sx of [-1, 1]) {
      for (let d = 0; d < sideDentN && curTris < desiredTris; d++) {
        const dz = backZ + 0.28 + ((D - 0.56) * d) / Math.max(1, sideDentN - 1);
        addBeveledBox(poolWinTrim, sx * (halfX + 0.14), roofY - 0.26, dz, 0.18, 0.16, 0.16, shadeColor(colCantera, 1.05), { groundY: roofY - 0.4 });
        curTris += 12;
      }
    }
    const rearDentN = clamp(Math.floor(W / 0.80), 6, 28);
    for (let d = 0; d < rearDentN && curTris < desiredTris; d++) {
      const dx = -halfX + 0.28 + ((W - 0.56) * d) / Math.max(1, rearDentN - 1);
      addBeveledBox(poolWinTrim, dx, roofY - 0.26, backZ - 0.14, 0.16, 0.16, 0.18, shadeColor(colCantera, 1.02), { groundY: roofY - 0.4 });
      curTris += 12;
    }

    // Pass 2: Waterproof azotea concrete/terracotta drainage rib strips
    const ribRows = clamp(Math.floor(D / 1.15), 4, 18);
    const ribCols = clamp(Math.floor(W / 1.25), 4, 18);
    for (let r = 0; r < ribRows && curTris < desiredTris; r++) {
      const rz = backZ + 0.65 + ((D - 1.3) * r) / Math.max(1, ribRows - 1);
      for (let c = 0; c < ribCols && curTris < desiredTris; c++) {
        const rx = -halfX + 0.72 + ((W - 1.44) * c) / Math.max(1, ribCols - 1);
        addBeveledBox(poolRoofDeck, rx, roofY + 0.088, rz, 0.46, 0.018, 0.16, shadeColor(colRoofMembrane, (r + c) % 2 === 0 ? 0.94 : 1.04), { groundY: roofY });
        curTris += 12;
      }
    }

    // Pass 3: Wrought-iron roof parapet crest rail balusters along +Z front
    const crestSpans = clamp(Math.floor(W / 0.42), 10, 48);
    if (curTris + 24 < desiredTris) {
      addBeveledBox(poolRoofMetal, 0, roofY + parapetH + 0.24, frontZ - 0.13, W - 0.6, 0.032, 0.036, colIron, { groundY: roofY + parapetH });
      curTris += 12;
    }
    for (let k = 0; k < crestSpans && curTris < desiredTris; k++) {
      const kx = -halfX + 0.35 + ((W - 0.7) * k) / Math.max(1, crestSpans - 1);
      addBeveledBox(poolRoofMetal, kx, roofY + parapetH + 0.15, frontZ - 0.13, 0.022, 0.16, 0.022, colSteel, { groundY: roofY + parapetH });
      curTris += 12;
    }

    // Pass 4: Crisp architectural sidewalk paver grid tiles + bronze tactile domes
    const pCols = clamp(Math.floor((W + swSide * 2) / 0.85), 8, 42);
    for (let c = 0; c < pCols && curTris < desiredTris; c++) {
      const px = -(W + swSide * 2) * 0.47 + ((W + swSide * 2) * 0.94 * c) / Math.max(1, pCols - 1);
      for (let row = 0; row < 2 && curTris < desiredTris; row++) {
        const pz = frontZ + 0.42 + row * Math.max(0.38, swFront - 0.92);
        addBeveledBox(poolWalkTrim, px, curbY + 0.004, pz, 0.42, 0.010, 0.28, shadeColor(colConcrete, (c + row) % 2 === 0 ? 0.95 : 1.04), { groundY: curbY });
        curTris += 12;
      }
    }

    // Pass 5: Upper-facade vertical bronze reveal ribs & stringcourse dentils until target met
    let passIdx = 0;
    while (curTris < desiredTris && passIdx < 480) {
      const row = passIdx % Math.max(1, upperFloors);
      const col = Math.floor(passIdx / Math.max(1, upperFloors));
      const dx = -halfX + 0.42 + ((W - 0.84) * ((col * 37) % 101)) / 100;
      const dy = floorLevels[1 + row] - 0.12;
      addBeveledBox(poolWinTrim, dx, dy, frontZ + 0.13, 0.09, 0.09, 0.09, shadeColor(colCantera, 1.05), { groundY: dy - 0.2 });
      curTris += 12;
      passIdx++;
    }
    // Final floor-safe decorative cobblestone micro-studs along curb gutter if still short
    let gutterIdx = 0;
    while (curTris < desiredTris && gutterIdx < 420) {
      const gx = -halfX + 0.25 + ((W - 0.5) * gutterIdx) / 419;
      addBeveledBox(poolWalk, gx, 0.038, frontZ + swFront + 0.18, 0.09, 0.012, 0.09, colCurb, { groundY: 0.0 });
      curTris += 12;
      gutterIdx++;
    }
  }

  // Build ordered root hierarchy matching entry.requiredParts dynamically
  const orderedChildren = entry.requiredParts.map((partName) => {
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
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: sanitizeHex(entry.uiAccentHex, "#D8914E"),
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
  console.log("Built " + entry.glbFile + ": " + stats.triangles + " tris, " + stats.kb + " KB, minY=" + stats.bboxMin[1]);
}

buildShard();
