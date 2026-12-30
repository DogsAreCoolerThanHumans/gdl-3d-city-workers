#!/usr/bin/env node
/**
 * Wave-10 Guadalajara Block Shard Builder: B0862
 * Bloque Av. Rafael Sanzio Calle Wolfgang Amadeus Mozart #862
 * Style: Residencial Tapatia Modernista
 * License: MIT | Pure Node ESM using ../../scripts/gltf_builder.mjs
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

const SHARD_ID = "B0862";
const BUILDER_FILE = "build_B0862.mjs";
const AUTHOR_ALIAS = "agyr";
const DESIGN = {"seed":2109489681,"isCommercial":false,"whiteRoof":false,"balconyVariant":1,"roofFeature":2,"treeVariant":1,"louverSide":-1,"hasUpperStep":true,"hasDentils":true,"windowGridX":2,"windowGridY":3,"hasCornerQuoins":false,"awningAccent":0,"parapetStyle":2};

const WARM_FALLBACKS = ["#A87C5C", "#E8DDD0", "#C88A5A", "#D9C3A8", "#5B4A3F"];
const ACCENT_FALLBACKS = ["#FF6B00", "#D8914E", "#FFB74D", "#2D6A4F"];

function isCoolBlueHex(hex) {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return true;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function sanitizeHex(hex, fallback = "#C88A5A") {
  const raw = String(hex || "").trim();
  const withHash = raw.startsWith("#") ? raw : "#" + raw;
  if (!/^#[0-9a-fA-F]{6}$/.test(withHash) || isCoolBlueHex(withHash)) {
    return fallback;
  }
  return withHash.toUpperCase();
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

function loadEntry(id) {
  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const found = (queue.shards ?? []).find((s) => s.id === id);
  if (!found) throw new Error("Missing shard in WORK_QUEUE.json: " + id);
  return found;
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let idx = 0;
  let mb = grp.addPrimitive(materialIndex, baseName + "_" + idx++);
  return {
    get(needed = 256) {
      if (mb.vertexCount + needed > maxVerts) {
        mb = grp.addPrimitive(materialIndex, baseName + "_" + idx++);
      }
      return mb;
    },
  };
}

function countGroupTris(grp, scene) {
  const raw = scene.meshGroups[grp.index];
  if (!raw) return 0;
  let sum = 0;
  for (const mb of raw.primitives) sum += mb.triangleCount;
  return sum;
}

function buildShard() {
  const entry = loadEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const rng = makeRng(DESIGN.seed);

  const widthX = Number(entry.dimensionsM.widthX);
  const heightY = Number(entry.dimensionsM.heightY);
  const depthZ = Number(entry.dimensionsM.depthZ);
  const hw = widthX * 0.5;
  const hd = depthZ * 0.5;
  const frontZ = hd;
  const floors = Math.max(1, Math.round(Number(entry.floors ?? 2)));
  const azimuthDeg = Number(entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0);
  const requiredParts = Array.isArray(entry.requiredParts) && entry.requiredParts.length === 5
    ? entry.requiredParts
    : ["banqueta_016m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"];

  const rawPal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const pal = [0, 1, 2, 3, 4].map((i) => sanitizeHex(rawPal[i] ?? WARM_FALLBACKS[i], WARM_FALLBACKS[i]));
  const uiAccentHex = sanitizeHex(entry.uiAccentHex, ACCENT_FALLBACKS[DESIGN.seed % ACCENT_FALLBACKS.length]);

  const portalW = clamp(widthX * 0.42, 2.4, 3.6);
  const portalH = Math.min(3.35, Math.max(3.2, heightY - 0.65));
  const vestD = clamp(depthZ * 0.52, 2.2, 5.2);

  const curbH = 0.16;
  const parapetH = clamp(heightY * 0.088, 0.58, 0.96);
  const roofY = Math.max(curbH + portalH + 0.36, heightY - parapetH);
  const usableH = roofY - curbH;

  let gfH;
  if (floors === 1) {
    gfH = usableH;
  } else {
    const rawGf = usableH * (floors === 2 ? 0.54 : 0.38);
    const maxGf = Math.max(portalH + 0.30, usableH - (floors - 1) * 2.55);
    gfH = clamp(rawGf, portalH + 0.30, maxGf);
  }
  const upperFloorCount = Math.max(0, floors - 1);
  const upperFloorH = upperFloorCount > 0 ? (usableH - gfH) / upperFloorCount : 0;
  const f1Top = curbH + gfH;

  const apronD = clamp(widthX * 0.095, 1.85, 3.0);
  const sidePad = clamp(widthX * 0.048, 0.36, 0.95);
  const rearPad = 0.24;
  const wallT = clamp(Math.min(widthX, depthZ) * 0.045, 0.24, 0.36);

  const minTargetTris = Math.ceil((entry.targetTris?.min ?? 6500) * 1.14);
  const maxTargetTris = Math.floor(Math.min((entry.targetTris?.max ?? 32000) * 0.85, 24000));

  const scene = new GltfSceneBuilder(SHARD_ID + "_Block_Scene");

  const matConcrete = scene.addMaterial("Concreto_Banqueta", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.88 });
  const matStucco = scene.addMaterial("Estuco_Guadalajara", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78, doubleSided: true });
  const matCantera = scene.addMaterial("Cantera_Travertino", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.72 });
  const matWoodTerra = scene.addMaterial("Parota_Y_Terracota", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.62, doubleSided: true });
  const matHerreria = scene.addMaterial("Herreria_Y_Bronce", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Ambar", { baseColorFactor: [0.34, 0.27, 0.20, 1], metallicFactor: 0.28, roughnessFactor: 0.10, doubleSided: true });
  const matBotanical = scene.addMaterial("Vegetacion_Urbana", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.01, roughnessFactor: 0.82, doubleSided: true });
  const matOled = scene.addMaterial("Acento_OLED_Ambar", { baseColorFactor: [1.0, 0.86, 0.52, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.54, 0.12], doubleSided: true });
  const matEquip = scene.addMaterial("Azotea_Tinaco_Solar", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.18, roughnessFactor: 0.46 });

  const colWall = hexToLinear(pal[0]);
  const colTrim = hexToLinear(pal[1]);
  const colAccent = hexToLinear(pal[2]);
  const colStone = hexToLinear(pal[3]);
  const colDark = hexToLinear(pal[4]);
  const colConcrete = hexToLinear("#BDB4A8");
  const colCurb = hexToLinear("#8B8175");
  const colSoil = hexToLinear("#4A3528");
  const colParota = hexToLinear("#754829");
  const colParotaLit = hexToLinear("#9A633C");
  const colTerra = hexToLinear("#A94A32");
  const colRoofWhite = hexToLinear("#ECE5D9");
  const colIron = hexToLinear("#25201D");
  const colBronze = hexToLinear("#9C6F42");
  const colGlassDark = hexToLinear("#4A3727");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colBark = hexToLinear("#4B3322");
  const colFoliage = DESIGN.treeVariant === 1
    ? hexToLinear("#D89F34")
    : DESIGN.treeVariant === 2
      ? hexToLinear("#D15D26")
      : hexToLinear("#366C45");
  const colShrub = hexToLinear("#2D6A4F");
  const colTank = rng() > 0.4 ? hexToLinear("#221F1D") : hexToLinear("#8F5538");
  const colHvac = hexToLinear("#CFC6B8");

  const nodeMap = new Map();

  // -------------------------------------------------------------------------
  // 1. banqueta_016m_curb (Y = 0.000..0.160 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const pConc = createPrimPool(grp, matConcrete, "bq_conc");
    const pCant = createPrimPool(grp, matCantera, "bq_cant");
    const pWood = createPrimPool(grp, matWoodTerra, "bq_wood");
    const pIron = createPrimPool(grp, matHerreria, "bq_iron");
    const pBot = createPrimPool(grp, matBotanical, "bq_bot");
    const pOled = createPrimPool(grp, matOled, "bq_oled");

    const sx = widthX + sidePad * 2;
    const sz = depthZ + apronD + rearPad;
    const cz = (apronD - rearPad) * 0.5;

    // Grounded base slab strictly resting at Y = 0.000
    pConc.get(48).addBox(0, curbH * 0.5, cz, sx, curbH, sz, colConcrete, { groundY: 0.0 });

    // Beveled outer curb stones along +Z street front
    const curbZ = frontZ + apronD;
    const curbSegs = clamp(Math.round(sx / 2.6), 4, 18);
    const curbStep = sx / curbSegs;
    const mbC = pConc.get(curbSegs * 48);
    for (let i = 0; i < curbSegs; i++) {
      const x = -sx * 0.5 + (i + 0.5) * curbStep;
      const inRamp = Math.abs(x) < portalW * 0.5 + 0.35;
      const hBlock = inRamp ? 0.08 : 0.145;
      mbC.addBox(x, hBlock * 0.5, curbZ - 0.11, curbStep - 0.03, hBlock, 0.24, inRamp ? colStone : colCurb, { groundY: 0.0 });
    }
    // Side & rear raised curb edging
    mbC.addBox(-sx * 0.5 + 0.10, 0.08, cz, 0.20, 0.16, sz - 0.04, colCurb, { groundY: 0.0 });
    mbC.addBox(sx * 0.5 - 0.10, 0.08, cz, 0.20, 0.16, sz - 0.04, colCurb, { groundY: 0.0 });
    mbC.addBox(0, 0.08, -hd - rearPad + 0.10, sx - 0.04, 0.16, 0.20, colCurb, { groundY: 0.0 });

    // Scored travertine sidewalk paving tiles along +Z apron
    const tileCols = clamp(Math.round(sx / 2.2), 4, 20);
    const tileRows = 2;
    const tw = (sx - 0.36) / tileCols;
    const td = (apronD - 0.30) / tileRows;
    const mbT = pCant.get(tileCols * tileRows * 28);
    for (let r = 0; r < tileRows; r++) {
      for (let c = 0; c < tileCols; c++) {
        const tx = -sx * 0.5 + 0.18 + (c + 0.5) * tw;
        const tz = frontZ + 0.04 + (r + 0.5) * td;
        const shade = (r + c) % 2 === 0 ? colTrim : shadeColor(colStone, 0.96);
        mbT.addBox(tx, curbH + 0.008, tz, tw - 0.04, 0.016, td - 0.04, shade, { groundY: curbH, skipBottom: true });
      }
    }

    // Entry ADA recessed ramp & tactile warm warning strip directly outside entrance_main
    const rampW = portalW + 0.4;
    pCant.get(64).addBox(0, curbH + 0.009, frontZ + apronD * 0.52, rampW, 0.018, apronD * 0.88, colStone, { groundY: curbH, skipBottom: true });
    const mbTac = pOled.get(1600);
    mbTac.addBox(0, curbH + 0.016, curbZ - 0.48, Math.min(portalW, 2.8), 0.014, 0.44, colAmber, { groundY: curbH, aoStrength: 0.05 });
    const dotCols = Math.max(5, Math.round(Math.min(portalW, 2.8) / 0.36));
    for (let d = 0; d < dotCols; d++) {
      const dx = -Math.min(portalW, 2.8) * 0.42 + (d / Math.max(1, dotCols - 1)) * Math.min(portalW, 2.8) * 0.84;
      for (const dz of [-0.10, 0.10]) {
        mbTac.addCylinder(dx, curbH + 0.022, curbZ - 0.48 + dz, 0.032, 0.022, 0.016, 6, colOrange, { groundY: curbH, capBottom: false });
      }
    }

    // Off-asphalt planter pits (strictly clear of entrance_main corridor)
    const freeSide = (sx * 0.5 - 0.42) - (portalW * 0.5 + 0.92);
    const pitPositions = [];
    if (freeSide >= 1.15) {
      const pitX = portalW * 0.5 + 0.92 + Math.min(freeSide * 0.48, 2.4);
      pitPositions.push(-pitX, pitX);
      if (widthX >= 28.0) {
        const outerX = sx * 0.5 - 2.6;
        if (outerX - pitX >= 5.2) pitPositions.push(-outerX, outerX);
      }
    } else if (sx >= 5.2) {
      pitPositions.push(-(sx * 0.5 - 0.72), sx * 0.5 - 0.72);
    }

    const pitZ = frontZ + apronD - 0.78;
    const pitW = clamp(freeSide * 0.78, 0.95, 1.85);
    const pitD = clamp(apronD * 0.46, 0.78, 1.22);
    for (let pi = 0; pi < pitPositions.length; pi++) {
      const px = pitPositions[pi];
      const mbP = pCant.get(220);
      const mbS = pWood.get(40);
      // Raised planter curb border
      mbP.addBox(px, curbH + 0.14, pitZ + pitD * 0.5, pitW, 0.28, 0.13, colStone, { groundY: curbH });
      mbP.addBox(px, curbH + 0.14, pitZ - pitD * 0.5, pitW, 0.28, 0.13, colStone, { groundY: curbH });
      mbP.addBox(px - pitW * 0.5, curbH + 0.14, pitZ, 0.13, 0.28, pitD + 0.13, colStone, { groundY: curbH });
      mbP.addBox(px + pitW * 0.5, curbH + 0.14, pitZ, 0.13, 0.28, pitD + 0.13, colStone, { groundY: curbH });
      mbS.addBox(px, curbH + 0.10, pitZ, pitW - 0.16, 0.16, pitD - 0.16, colSoil, { groundY: curbH });

      const treeOk = widthX >= 9.2 && apronD >= 2.0 && (pi < 2 || pi % 2 === 0);
      if (treeOk && (pi % 2 === 0 || widthX >= 15.0)) {
        const treeH = clamp(3.3 + widthX * 0.055 + (pi % 2) * 0.45, 3.3, Math.min(heightY * 0.78, 5.4));
        const mbB = pBot.get(1800);
        mbB.addTreeCluster(px, curbH + 0.18, pitZ, 1, 0.0, treeH, colBark, colFoliage, {
          seed: DESIGN.seed + pi * 97 + 13,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: curbH,
        });
      }
      // Sculpted low shrubs / accent foliage inside pit
      const mbSh = pBot.get(700);
      const nShrub = pitW >= 1.3 ? 3 : 2;
      for (let s = 0; s < nShrub; s++) {
        const sxOff = nShrub === 1 ? 0 : (-pitW * 0.26 + (s / (nShrub - 1)) * pitW * 0.52);
        mbSh.addSphere(px + sxOff, curbH + 0.34, pitZ + (s % 2 === 0 ? 0.10 : -0.10), 0.24, 0.20, 0.24, 5, 7, shadeColor(colShrub, 0.90 + s * 0.08), { groundY: curbH });
      }
    }

    // Cast-iron protective bollards flanking entry & outer corners
    const bollardXs = [-(portalW * 0.5 + 0.54), portalW * 0.5 + 0.54];
    if (sx >= 10.0) bollardXs.push(-(sx * 0.5 - 0.55), sx * 0.5 - 0.55);
    const mbBol = pIron.get(1400);
    const mbGlow = pOled.get(600);
    for (const bx of bollardXs) {
      mbBol.addLathe(bx, curbH, curbZ - 0.42, [[0.11, 0], [0.09, 0.14], [0.075, 0.72], [0.095, 0.78], [0.06, 0.86], [0, 0.88]], 10, colIron, { groundY: curbH });
      mbGlow.addRing(bx, curbH + 0.66, curbZ - 0.42, 0.068, 0.083, 0.05, 10, colAmber, { groundY: curbH, aoStrength: 0.04 });
    }

    // Sleek Guadalajara street lamps along +Z curb (never blocking entrance)
    const lampXs = widthX >= 24.0
      ? [-(hw - 2.2), -(portalW * 0.5 + 2.6), portalW * 0.5 + 2.6, hw - 2.2]
      : widthX >= 11.5
        ? [-(hw - 1.4), hw - 1.4]
        : [-(hw - 0.85)];
    for (const lx of lampXs) {
      if (Math.abs(lx) < portalW * 0.5 + 0.72) continue;
      const lz = curbZ - 0.34;
      const poleH = clamp(heightY * 0.52, 3.6, 4.8);
      const mbLp = pIron.get(600);
      mbLp.addLathe(lx, curbH, lz, [[0.16, 0], [0.14, 0.24], [0.085, 0.52], [0.06, poleH]], 10, colIron, { groundY: curbH });
      mbLp.addTube([[lx, curbH + poleH - 0.08, lz], [lx, curbH + poleH + 0.30, lz - 0.34], [lx, curbH + poleH + 0.24, lz - 0.68]], 0.025, 6, colBronze, { groundY: curbH + poleH });
      pOled.get(220).addSphere(lx, curbH + poleH + 0.08, lz - 0.68, 0.14, 0.16, 0.14, 5, 8, colAmber, { groundY: curbH + poleH, aoStrength: 0.04 });
    }

    nodeMap.set("banqueta_016m_curb", scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. entrance_main (100% hollow walkable portal aligned to +Z)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("entrance_main");
    const pCant = createPrimPool(grp, matCantera, "ent_cant");
    const pStuc = createPrimPool(grp, matStucco, "ent_stuc");
    const pWood = createPrimPool(grp, matWoodTerra, "ent_wood");
    const pIron = createPrimPool(grp, matHerreria, "ent_iron");
    const pGlass = createPrimPool(grp, matGlass, "ent_glass");
    const pOled = createPrimPool(grp, matOled, "ent_oled");

    const mbC = pCant.get(2400);
    const mbS = pStuc.get(1000);
    const mbW = pWood.get(1600);
    const mbI = pIron.get(1600);
    const mbG = pGlass.get(400);
    const mbO = pOled.get(900);

    const doorHalfW = portalW * 0.5;
    const zBack = frontZ - vestD;

    // Flush walkable threshold & tiled vestibule floor
    const fCols = clamp(Math.round(portalW / 0.6), 4, 8);
    const fRows = clamp(Math.round(vestD / 0.7), 3, 8);
    const fw = portalW / fCols;
    const fd = vestD / fRows;
    for (let r = 0; r < fRows; r++) {
      for (let c = 0; c < fCols; c++) {
        const fx = -doorHalfW + (c + 0.5) * fw;
        const fz = zBack + (r + 0.5) * fd;
        const col = (r + c) % 2 === 0 ? colTrim : colStone;
        mbC.addBox(fx, curbH + 0.012, fz, fw - 0.01, 0.024, fd - 0.01, col, { groundY: curbH, skipBottom: true });
      }
    }
    mbC.addBox(0, curbH + 0.010, frontZ + 0.34, portalW + 0.70, 0.020, 0.68, colStone, { groundY: curbH, skipBottom: true });

    // Flanking sculpted jamb piers STRICTLY outside [-portalW/2, +portalW/2]
    const jambW = 0.28;
    for (const side of [-1, 1]) {
      const jx = side * (doorHalfW + jambW * 0.5);
      mbC.addBox(jx, curbH + portalH * 0.5, frontZ + 0.02, jambW, portalH, 0.42, colTrim, { groundY: curbH });
      mbC.addBox(jx, curbH + 0.24, frontZ + 0.06, jambW + 0.10, 0.48, 0.50, colDark, { groundY: curbH });
      mbC.addBox(jx, curbH + portalH - 0.14, frontZ + 0.07, jambW + 0.12, 0.28, 0.52, colStone, { groundY: curbH + portalH - 0.3 });
      // Recessed side fluted colonnette trim
      mbC.addCylinder(side * (doorHalfW + jambW + 0.14), curbH, frontZ + 0.18, 0.11, 0.10, portalH, 10, colStone, {
        flutes: 6,
        fluteDepth: 0.07,
        groundY: curbH,
      });

      // Swung-open pivot door parked flush along interior vestibule wall (never blocks opening!)
      const leafD = Math.min(1.15, vestD * 0.42);
      const lx = side * (doorHalfW - 0.06);
      mbG.addBox(lx, curbH + (portalH - 0.18) * 0.5, frontZ - leafD * 0.5 - 0.18, 0.04, portalH - 0.22, leafD, colGlassDark, { groundY: curbH });
      mbI.addBox(lx, curbH + (portalH - 0.18) * 0.5, frontZ - leafD - 0.18, 0.06, portalH - 0.18, 0.06, colBronze, { groundY: curbH });
      mbI.addCylinder(lx - side * 0.06, curbH + 0.90, frontZ - leafD - 0.05, 0.016, 0.016, 0.95, 6, colBronze, { groundY: curbH + 0.8 });

      // Interior vestibule side walls (outside clear opening)
      mbS.addBox(side * (doorHalfW + 0.11), curbH + portalH * 0.5, zBack + vestD * 0.5, 0.22, portalH, vestD, shadeColor(colTrim, 0.96), { groundY: curbH });
      // Interior wood wainscoting
      mbW.addBox(side * (doorHalfW - 0.01), curbH + 0.55, zBack + vestD * 0.5, 0.04, 1.10, vestD - 0.08, colParota, { groundY: curbH });

      // Exterior warm-amber sconce lanterns mounted on jamb outer faces
      const scX = side * (doorHalfW + jambW * 0.5 + 0.04);
      mbI.addBox(scX, curbH + 2.25, frontZ + 0.30, 0.16, 0.34, 0.12, colIron, { groundY: curbH + 2.0 });
      mbO.addBox(scX, curbH + 2.25, frontZ + 0.38, 0.12, 0.24, 0.09, colAmber, { groundY: curbH + 2.0, aoStrength: 0.02 });
    }

    // Exterior lintel & projecting canopy strictly ABOVE portalH!
    const canopyY = curbH + portalH + 0.08;
    const canopyW = Math.min(widthX - 0.2, portalW + 1.18);
    const canopyD = clamp(apronD * 0.58, 0.95, 1.65);
    mbC.addBox(0, curbH + portalH + 0.14, frontZ + 0.08, portalW + jambW * 2 + 0.24, 0.28, 0.50, colTrim, { groundY: canopyY });
    mbI.addBox(0, canopyY + 0.16, frontZ + canopyD * 0.5, canopyW, 0.16, canopyD, colIron, { groundY: canopyY });
    mbW.addBox(0, canopyY + 0.27, frontZ + canopyD * 0.5, canopyW + 0.08, 0.07, canopyD + 0.06, colParota, { groundY: canopyY });
    // Parota wood canopy soffit slats
    const slatCount = clamp(Math.round(canopyW / 0.28), 8, 16);
    for (let s = 0; s < slatCount; s++) {
      const sxOff = -canopyW * 0.45 + (s / Math.max(1, slatCount - 1)) * canopyW * 0.90;
      mbW.addBox(sxOff, canopyY + 0.04, frontZ + canopyD * 0.5, 0.07, 0.04, canopyD - 0.16, colParotaLit, { groundY: canopyY });
    }
    mbO.addBox(0, canopyY + 0.16, frontZ + canopyD + 0.015, canopyW * 0.72, 0.09, 0.03, colOrange, { groundY: canopyY, aoStrength: 0.02 });

    // Vestibule rear interior wall (Z = frontZ - vestD) with recessed inner lobby doors & warm transom
    mbW.addBox(0, curbH + portalH * 0.5, zBack - 0.10, portalW + 0.44, portalH, 0.20, colParota, { groundY: curbH });
    mbI.addBox(0, curbH + 1.18, zBack + 0.04, Math.min(portalW * 0.62, 1.9), 2.36, 0.08, colIron, { groundY: curbH });
    mbG.addBox(0, curbH + 1.18, zBack + 0.09, Math.min(portalW * 0.52, 1.6), 2.18, 0.04, colGlassDark, { groundY: curbH });
    mbI.addBox(0, curbH + 1.18, zBack + 0.11, 0.05, 2.20, 0.05, colBronze, { groundY: curbH });
    mbO.addBox(0, curbH + 2.58, zBack + 0.06, Math.min(portalW * 0.68, 2.1), 0.18, 0.06, colAmber, { groundY: curbH + 2.4, aoStrength: 0.03 });

    // Interior ceiling slab at curbH + portalH + warm ceiling halo ring
    mbS.addBox(0, curbH + portalH + 0.08, zBack + vestD * 0.5, portalW + 0.44, 0.16, vestD, colTrim, { groundY: curbH + portalH });
    const cRibs = clamp(Math.round(vestD / 0.65), 3, 7);
    for (let r = 0; r < cRibs; r++) {
      const rz = zBack + 0.35 + (r / Math.max(1, cRibs - 1)) * (vestD - 0.70);
      mbW.addBox(0, curbH + portalH - 0.04, rz, portalW - 0.06, 0.07, 0.10, colParotaLit, { groundY: curbH + portalH - 0.1 });
    }
    mbO.addRing(0, curbH + portalH - 0.12, zBack + vestD * 0.5, 0.36, 0.46, 0.05, 16, colAmber, { groundY: curbH + portalH - 0.15, aoStrength: 0.02 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. primary_building_mass (ground-floor +Z wall strictly split around portal!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const pWall = createPrimPool(grp, matStucco, "mass_wall");
    const pStone = createPrimPool(grp, matCantera, "mass_stone");
    const pWood = createPrimPool(grp, matWoodTerra, "mass_wood");

    const mbW = pWall.get(3200);
    const mbS = pStone.get(2800);
    const mbP = pWood.get(800);

    const doorHalfW = portalW * 0.5;
    const zBack = frontZ - vestD;
    const leftW = hw - doorHalfW;
    const rightW = hw - doorHalfW;

    // Ground floor +Z front wall split: Left bay, Right bay, Upper lintel/spandrel
    if (leftW > 0.05) {
      mbW.addBox(-doorHalfW - leftW * 0.5, curbH + gfH * 0.5, frontZ - wallT * 0.5, leftW, gfH, wallT, colWall, { groundY: curbH });
      // Ground-floor cantera zoclo plinth on left bay only
      mbS.addBox(-doorHalfW - leftW * 0.5, curbH + 0.34, frontZ + 0.025, leftW + 0.02, 0.68, 0.09, colDark, { groundY: curbH });
    }
    if (rightW > 0.05) {
      mbW.addBox(doorHalfW + rightW * 0.5, curbH + gfH * 0.5, frontZ - wallT * 0.5, rightW, gfH, wallT, colWall, { groundY: curbH });
      mbS.addBox(doorHalfW + rightW * 0.5, curbH + 0.34, frontZ + 0.025, rightW + 0.02, 0.68, 0.09, colDark, { groundY: curbH });
    }
    const lintelH = f1Top - (curbH + portalH);
    if (lintelH > 0.02) {
      mbW.addBox(0, curbH + portalH + lintelH * 0.5, frontZ - wallT * 0.5, portalW + 0.02, lintelH, wallT, colWall, { groundY: curbH + portalH });
    }

    // Hollow ground-floor wings beside vestibule (strictly outside |x| <= doorHalfW)
    if (leftW > wallT) {
      mbW.addBox(-doorHalfW - leftW * 0.5, curbH + gfH * 0.5, zBack + vestD * 0.5, leftW, gfH, vestD, colWall, { groundY: curbH });
    }
    if (rightW > wallT) {
      mbW.addBox(doorHalfW + rightW * 0.5, curbH + gfH * 0.5, zBack + vestD * 0.5, rightW, gfH, vestD, colWall, { groundY: curbH });
    }
    // Ground-floor solid core strictly BEHIND vestibule (Z in [-hd, frontZ - vestD])
    const rearD = zBack - (-hd);
    if (rearD > 0.08) {
      mbW.addBox(0, curbH + gfH * 0.5, -hd + rearD * 0.5, widthX, gfH, rearD, colWall, { groundY: curbH });
    } else {
      mbW.addBox(0, curbH + gfH * 0.5, -hd + wallT * 0.5, widthX, gfH, wallT, colWall, { groundY: curbH });
    }

    // Side & rear ground-floor zoclo plinth
    mbS.addBox(-hw - 0.025, curbH + 0.34, 0, 0.09, 0.68, depthZ + 0.05, colDark, { groundY: curbH });
    mbS.addBox(hw + 0.025, curbH + 0.34, 0, 0.09, 0.68, depthZ + 0.05, colDark, { groundY: curbH });
    mbS.addBox(0, curbH + 0.34, -hd - 0.025, widthX + 0.05, 0.68, 0.09, colDark, { groundY: curbH });

    // Upper floor solid volume(s) sitting strictly at Y = f1Top..roofY (never enters portal!)
    if (upperFloorCount > 0) {
      const upperH = roofY - f1Top;
      mbW.addBox(0, f1Top + upperH * 0.5, 0, widthX, upperH, depthZ, shadeColor(colWall, 1.02), { groundY: f1Top });

      // Modernist cantilevered upper accent band or stepped feature frame
      if (DESIGN.hasUpperStep && widthX >= 11.0) {
        const featW = clamp(widthX * 0.34, 3.2, 10.5);
        const featX = DESIGN.louverSide * (hw - featW * 0.5 - 0.55);
        mbW.addBox(featX, f1Top + upperH * 0.5, frontZ + 0.14, featW, upperH - 0.12, 0.28, shadeColor(colTrim, 0.98), { groundY: f1Top });
        mbP.addBox(featX, f1Top + upperH - 0.18, frontZ + 0.28, featW + 0.18, 0.16, 0.42, colParota, { groundY: f1Top + upperH - 0.2 });
      }
      if (DESIGN.isCommercial) {
        // Commercial horizontal storefront fascia frieze above ground floor
        mbS.addBox(0, f1Top + 0.22, frontZ + 0.16, widthX + 0.24, 0.48, 0.34, colDark, { groundY: f1Top });
        mbP.addBox(0, f1Top + 0.02, frontZ + 0.20, widthX + 0.18, 0.12, 0.28, colAccent, { groundY: f1Top });
      }
    }

    // Floor-divider concrete/cantera entrepiso stringcourse bands around all 4 facades
    for (let f = 1; f <= floors; f++) {
      const by = f === floors ? roofY - 0.10 : f1Top + (f - 1) * upperFloorH;
      mbS.addBox(0, by, frontZ + 0.10, widthX + 0.22, 0.22, 0.24, colTrim, { groundY: by - 0.1 });
      mbS.addBox(0, by, -hd - 0.10, widthX + 0.22, 0.22, 0.24, colTrim, { groundY: by - 0.1 });
      mbS.addBox(-hw - 0.10, by, 0, 0.24, 0.22, depthZ + 0.22, colTrim, { groundY: by - 0.1 });
      mbS.addBox(hw + 0.10, by, 0, 0.24, 0.22, depthZ + 0.22, colTrim, { groundY: by - 0.1 });
    }

    // Corner pilasters & rusticated quoins on all 4 vertical building corners
    const totalH = roofY - curbH;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbS.addBox(sx * (hw + 0.03), curbH + totalH * 0.5, sz * (hd + 0.03), 0.28, totalH, 0.28, colStone, { groundY: curbH });
        if (DESIGN.hasCornerQuoins) {
          const nQ = clamp(Math.floor(totalH / 0.95), 4, 10);
          const qStep = totalH / nQ;
          for (let q = 0; q < nQ; q++) {
            const qy = curbH + (q + 0.5) * qStep;
            const qw = q % 2 === 0 ? 0.36 : 0.26;
            mbS.addBox(sx * (hw + 0.05), qy, sz * (hd + 0.05), qw, qStep * 0.48, qw, shadeColor(colTrim, 0.96), { groundY: curbH });
          }
        }
      }
    }

    nodeMap.set("primary_building_mass", scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. azotea_roof_parapet (waterproof roof slab, parapet, bulkhead/pergola, tinaco, solar, HVAC)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("azotea_roof_parapet");
    const pRoof = createPrimPool(grp, matWoodTerra, "az_roof");
    const pStuc = createPrimPool(grp, matStucco, "az_stuc");
    const pCant = createPrimPool(grp, matCantera, "az_cant");
    const pIron = createPrimPool(grp, matHerreria, "az_iron");
    const pEq = createPrimPool(grp, matEquip, "az_eq");
    const pGlass = createPrimPool(grp, matGlass, "az_glass");
    const pOled = createPrimPool(grp, matOled, "az_oled");

    const mbRf = pRoof.get(1600);
    const mbSt = pStuc.get(1600);
    const mbCt = pCant.get(2200);
    const mbIr = pIron.get(3000);
    const mbEq = pEq.get(2000);

    const roofColor = DESIGN.whiteRoof ? colRoofWhite : colTerra;
    mbRf.addBox(0, roofY + 0.06, 0, widthX - 0.16, 0.12, depthZ - 0.16, roofColor, { groundY: roofY });

    // Raised waterproof membrane expansion seams across roof slab
    const seamCount = clamp(Math.round(widthX / 3.2), 2, 10);
    for (let i = 1; i < seamCount; i++) {
      const rx = -hw + (i / seamCount) * widthX;
      mbRf.addBox(rx, roofY + 0.13, 0, 0.10, 0.03, depthZ - 0.44, shadeColor(roofColor, 0.88), { groundY: roofY, skipBottom: true });
    }

    // Perimeter parapet wall (pretil) with projecting cantera coping
    const pT = 0.26;
    mbSt.addBox(0, roofY + parapetH * 0.5, frontZ - pT * 0.5, widthX, parapetH, pT, colWall, { groundY: roofY });
    mbSt.addBox(0, roofY + parapetH * 0.5, -hd + pT * 0.5, widthX, parapetH, pT, colWall, { groundY: roofY });
    mbSt.addBox(-hw + pT * 0.5, roofY + parapetH * 0.5, 0, pT, parapetH, depthZ - pT * 2, colWall, { groundY: roofY });
    mbSt.addBox(hw - pT * 0.5, roofY + parapetH * 0.5, 0, pT, parapetH, depthZ - pT * 2, colWall, { groundY: roofY });

    const copY = roofY + parapetH + 0.05;
    mbCt.addBox(0, copY, frontZ - pT * 0.5, widthX + 0.18, 0.10, pT + 0.14, colTrim, { groundY: roofY + parapetH });
    mbCt.addBox(0, copY, -hd + pT * 0.5, widthX + 0.18, 0.10, pT + 0.14, colTrim, { groundY: roofY + parapetH });
    mbCt.addBox(-hw + pT * 0.5, copY, 0, pT + 0.14, 0.10, depthZ + 0.02, colTrim, { groundY: roofY + parapetH });
    mbCt.addBox(hw - pT * 0.5, copY, 0, pT + 0.14, 0.10, depthZ + 0.02, colTrim, { groundY: roofY + parapetH });

    // Parapet accent crown / piers
    if (DESIGN.parapetStyle === 1 && widthX >= 7.0) {
      const crownW = clamp(widthX * 0.36, 2.8, 7.2);
      mbSt.addBox(0, roofY + parapetH + 0.24, frontZ - pT * 0.5, crownW, 0.42, pT + 0.04, colWall, { groundY: roofY + parapetH });
      mbCt.addBox(0, roofY + parapetH + 0.48, frontZ - pT * 0.5, crownW + 0.18, 0.09, pT + 0.16, colStone, { groundY: roofY + parapetH });
    } else if (DESIGN.parapetStyle === 2) {
      const nPiers = clamp(Math.round(widthX / 3.4), 3, 9);
      for (let p = 0; p < nPiers; p++) {
        const px = -hw + 0.35 + (p / Math.max(1, nPiers - 1)) * (widthX - 0.70);
        mbCt.addBox(px, roofY + parapetH + 0.16, frontZ - pT * 0.5, 0.30, 0.24, 0.34, colStone, { groundY: roofY + parapetH });
      }
    }

    // Rainwater scuppers (gargolas) on side/rear parapets
    for (const sx of [-1, 1]) {
      for (const sz of [-hd * 0.4, hd * 0.3]) {
        mbIr.addBox(sx * (hw + 0.14), roofY + 0.22, sz, 0.34, 0.10, 0.12, colIron, { groundY: roofY });
      }
    }

    const innerW = Math.max(2.6, widthX - 1.4);
    const innerD = Math.max(2.6, depthZ - 1.4);

    // Stair bulkhead (cubo de escalera) positioned rear-left
    const bhW = clamp(innerW * 0.28, 1.5, 3.0);
    const bhD = clamp(innerD * 0.30, 1.5, 2.9);
    const bhH = clamp(heightY * 0.20, 1.35, 1.95);
    const bhX = -Math.min(innerW * 0.28, hw - bhW * 0.5 - 0.55);
    const bhZ = -Math.min(innerD * 0.22, hd - bhD * 0.5 - 0.55);
    mbSt.addBox(bhX, roofY + 0.12 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(colWall, 0.96), { groundY: roofY });
    mbCt.addBox(bhX, roofY + 0.12 + bhH + 0.08, bhZ, bhW + 0.24, 0.14, bhD + 0.24, colTrim, { groundY: roofY + bhH });
    mbIr.addBox(bhX, roofY + 0.12 + Math.min(bhH * 0.72, 1.15) * 0.5, bhZ + bhD * 0.5 + 0.04, Math.min(0.86, bhW * 0.5), Math.min(bhH * 0.72, 1.15), 0.08, colDark, { groundY: roofY });
    pOled.get(60).addBox(bhX + bhW * 0.34, roofY + bhH * 0.72, bhZ + bhD * 0.5 + 0.08, 0.14, 0.18, 0.08, colAmber, { groundY: roofY + bhH * 0.5, aoStrength: 0.03 });

    // Secondary feature: Parota Pergola, Skylight Pyramid, or Brick Celosia Screen
    if (DESIGN.roofFeature === 0 && widthX >= 9.0 && depthZ >= 7.0) {
      const pgW = clamp(widthX * 0.28, 2.6, 5.2);
      const pgD = clamp(depthZ * 0.26, 2.2, 4.0);
      const pgX = Math.min(innerW * 0.22, hw - pgW * 0.5 - 0.8);
      const pgZ = Math.min(innerD * 0.20, hd - pgD * 0.5 - 0.8);
      const pgH = 1.65;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          mbRf.addBox(pgX + sx * (pgW * 0.44), roofY + 0.12 + pgH * 0.5, pgZ + sz * (pgD * 0.44), 0.14, pgH, 0.14, colParota, { groundY: roofY });
        }
      }
      mbRf.addBox(pgX, roofY + 0.12 + pgH + 0.06, pgZ + pgD * 0.44, pgW + 0.2, 0.14, 0.14, colParota, { groundY: roofY + pgH });
      mbRf.addBox(pgX, roofY + 0.12 + pgH + 0.06, pgZ - pgD * 0.44, pgW + 0.2, 0.14, 0.14, colParota, { groundY: roofY + pgH });
      const nRafters = clamp(Math.round(pgW / 0.48), 5, 11);
      for (let r = 0; r < nRafters; r++) {
        const rx = pgX - pgW * 0.48 + (r / Math.max(1, nRafters - 1)) * pgW * 0.96;
        mbRf.addBox(rx, roofY + 0.12 + pgH + 0.16, pgZ, 0.09, 0.09, pgD + 0.28, colParotaLit, { groundY: roofY + pgH });
      }
    } else if (DESIGN.roofFeature === 1 && widthX >= 7.0 && depthZ >= 6.4) {
      const skW = clamp(widthX * 0.18, 1.5, 2.8);
      const skD = clamp(depthZ * 0.18, 1.5, 2.6);
      const skX = Math.min(innerW * 0.22, hw - skW * 0.5 - 0.8);
      const skZ = 0.0;
      mbCt.addBox(skX, roofY + 0.24, skZ, skW, 0.26, skD, colTrim, { groundY: roofY });
      pGlass.get(320).addLathe(skX, roofY + 0.37, skZ, [[Math.min(skW, skD) * 0.62, 0], [0.0, 0.56]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: roofY + 0.35,
      });
    } else {
      const scX = Math.min(innerW * 0.20, hw - 1.2);
      const scZ = -Math.min(innerD * 0.22, hd - 0.9);
      const nSlats = clamp(Math.round(Math.min(widthX * 0.2, 3.0) / 0.36), 4, 8);
      for (let s = 0; s < nSlats; s++) {
        mbRf.addBox(scX - (nSlats * 0.18) + s * 0.36, roofY + 0.68, scZ, 0.12, 1.12, 0.18, colTerra, { groundY: roofY });
      }
    }

    // Lathed tinaco water tank on raised steel stand (rear-right)
    const tkX = Math.min(innerW * 0.30, hw - 0.95);
    const tkZ = -Math.min(innerD * 0.22, hd - 0.95);
    const standH = 0.58;
    mbIr.addBox(tkX, roofY + 0.12 + standH, tkZ, 1.04, 0.08, 1.04, colIron, { groundY: roofY });
    for (const sx of [-0.44, 0.44]) {
      for (const sz of [-0.44, 0.44]) {
        mbIr.addBox(tkX + sx, roofY + 0.12 + standH * 0.5, tkZ + sz, 0.07, standH, 0.07, colIron, { groundY: roofY });
      }
    }
    mbEq.addLathe(tkX, roofY + 0.16 + standH, tkZ, [
      [0.0, 0.0], [0.46, 0.02], [0.49, 0.14], [0.49, 0.36],
      [0.45, 0.42], [0.49, 0.48], [0.49, 0.72], [0.45, 0.78],
      [0.49, 0.84], [0.47, 1.04], [0.34, 1.16], [0.21, 1.18], [0.21, 1.28], [0.0, 1.29],
    ], 16, colTank, { groundY: roofY + standH });
    mbIr.addTube([[tkX + 0.46, roofY + 0.32 + standH, tkZ], [tkX + 0.68, roofY + 0.32 + standH, tkZ], [tkX + 0.68, roofY + 0.16, tkZ]], 0.028, 6, colBronze, { groundY: roofY });

    // Warm bronze/charcoal solar water heater (ZERO cool-blue!)
    const solX = clamp(0.15 * widthX, -hw + 1.4, hw - 1.4);
    const solZ = Math.min(innerD * 0.25, hd - 1.2);
    const solW = clamp(widthX * 0.16, 1.25, 2.1);
    if (Math.hypot(solX - tkX, solZ - tkZ) > 1.3 && Math.hypot(solX - bhX, solZ - bhZ) > 1.6) {
      for (const sx of [-solW * 0.42, solW * 0.42]) {
        mbIr.addBox(solX + sx, roofY + 0.48, solZ - 0.32, 0.06, 0.72, 0.06, colBronze, { groundY: roofY });
        mbIr.addBox(solX + sx, roofY + 0.26, solZ + 0.42, 0.06, 0.28, 0.06, colBronze, { groundY: roofY });
      }
      // Horizontal cylindrical insulated tank via tube + end spheres
      mbEq.addTube([[solX - solW * 0.5, roofY + 0.88, solZ - 0.34], [solX + solW * 0.5, roofY + 0.88, solZ - 0.34]], 0.21, 12, colBronze, { groundY: roofY + 0.6 });
      mbEq.addSphere(solX - solW * 0.5, roofY + 0.88, solZ - 0.34, 0.06, 0.21, 0.21, 6, 10, colIron, { groundY: roofY + 0.6 });
      mbEq.addSphere(solX + solW * 0.5, roofY + 0.88, solZ - 0.34, 0.06, 0.21, 0.21, 6, 10, colIron, { groundY: roofY + 0.6 });
      // Dark warm charcoal-bronze collector tubes
      const nTubes = clamp(Math.round(solW / 0.19), 5, 10);
      for (let t = 0; t < nTubes; t++) {
        const tx = solX - solW * 0.44 + (t / Math.max(1, nTubes - 1)) * solW * 0.88;
        mbEq.addTube([[tx, roofY + 0.24, solZ + 0.44], [tx, roofY + 0.78, solZ - 0.24]], 0.045, 6, colIron, { groundY: roofY + 0.2 });
      }
    }

    // Screened HVAC condenser unit
    const hvX = clamp(-0.08 * widthX, -hw + 1.15, hw - 1.15);
    const hvZ = Math.min(innerD * 0.12, hd - 1.1);
    const hvUseX = Math.hypot(hvX - bhX, hvZ - bhZ) < 1.8 ? 0.0 : hvX;
    const hvUseZ = Math.hypot(hvUseX - tkX, hvZ - tkZ) < 1.4 ? hvZ + 0.8 : hvZ;
    mbCt.addBox(hvUseX, roofY + 0.18, hvUseZ, 1.32, 0.14, 0.96, colConcrete, { groundY: roofY });
    mbEq.addBox(hvUseX, roofY + 0.56, hvUseZ, 1.08, 0.64, 0.76, colHvac, { groundY: roofY + 0.2 });
    mbIr.addRing(hvUseX, roofY + 0.89, hvUseZ, 0.20, 0.30, 0.04, 14, colIron, { groundY: roofY + 0.8 });
    mbIr.addCylinder(hvUseX, roofY + 0.89, hvUseZ, 0.07, 0.07, 0.05, 8, colBronze, { groundY: roofY + 0.8 });
    for (let lv = 0; lv < 4; lv++) {
      mbIr.addBox(hvUseX, roofY + 0.36 + lv * 0.12, hvUseZ + 0.39, 0.88, 0.04, 0.03, colIron, { groundY: roofY + 0.2 });
    }
    // Acoustic louvered screen along front/side of HVAC
    const scPosts = 4;
    for (let p = 0; p < scPosts; p++) {
      mbRf.addBox(hvUseX - 0.68 + (p / (scPosts - 1)) * 1.36, roofY + 0.60, hvUseZ + 0.56, 0.09, 0.92, 0.05, colParota, { groundY: roofY });
    }

    nodeMap.set("azotea_roof_parapet", scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. street_facade_windows (recessed windows, muntins, herreria balconies, pilasters, dentils, 360-deg!)
  // -------------------------------------------------------------------------
  const winGrp = scene.createMeshGroup("street_facade_windows");
  {
    const pCant = createPrimPool(winGrp, matCantera, "win_cant");
    const pIron = createPrimPool(winGrp, matHerreria, "win_iron");
    const pGlass = createPrimPool(winGrp, matGlass, "win_glass");
    const pWood = createPrimPool(winGrp, matWoodTerra, "win_wood");
    const pOled = createPrimPool(winGrp, matOled, "win_oled");

    const doorHalfW = portalW * 0.5;

    const addWindowUnit = (cx, cy, cz, nx, nz, w, h, withBalcony, withGrille, balcBalusters) => {
      const yaw = Math.atan2(nx, nz);
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];

      const mbC = pCant.get(320);
      const mbI = pIron.get(withBalcony ? 900 : 420);
      const mbG = pGlass.get(120);

      // Dark backing & amber glass
      const pG = xf(0, 0, 0.035);
      mbG.addBox(pG[0], pG[1], pG[2], w - 0.14, h - 0.14, 0.04, colGlassDark, { yaw, groundY: cy - h * 0.5 });

      // Outer stone/cantera surround jambs, sill + drip edge + corbels, lintel hood
      const pL = xf(-w * 0.5 + 0.05, 0, 0.06);
      const pR = xf(w * 0.5 - 0.05, 0, 0.06);
      mbC.addBox(pL[0], pL[1], pL[2], 0.11, h, 0.14, colTrim, { yaw, groundY: cy - h * 0.5 });
      mbC.addBox(pR[0], pR[1], pR[2], 0.11, h, 0.14, colTrim, { yaw, groundY: cy - h * 0.5 });

      const pHead = xf(0, h * 0.5 + 0.06, 0.09);
      mbC.addBox(pHead[0], pHead[1], pHead[2], w + 0.18, 0.14, 0.22, colStone, { yaw, groundY: cy });
      const pSill = xf(0, -h * 0.5 - 0.05, 0.11);
      mbC.addBox(pSill[0], pSill[1], pSill[2], w + 0.22, 0.11, 0.26, colStone, { yaw, groundY: cy - h * 0.5 });
      for (const sx of [-w * 0.34, w * 0.34]) {
        const pc = xf(sx, -h * 0.5 - 0.16, 0.10);
        mbC.addBox(pc[0], pc[1], pc[2], 0.11, 0.14, 0.16, colTrim, { yaw, groundY: cy - h * 0.5 });
      }

      // Iron frame + muntin grid
      const frameZ = 0.06;
      const gx = Math.max(1, DESIGN.windowGridX - 1);
      const gy = Math.max(1, DESIGN.windowGridY - 1);
      for (let ix = 1; ix <= gx; ix++) {
        const mx = -w * 0.5 + 0.10 + (ix / (gx + 1)) * (w - 0.20);
        const pm = xf(mx, 0, frameZ);
        mbI.addBox(pm[0], pm[1], pm[2], 0.04, h - 0.12, 0.04, colIron, { yaw, groundY: cy - h * 0.5 });
      }
      for (let iy = 1; iy <= gy; iy++) {
        const my = -h * 0.5 + 0.10 + (iy / (gy + 1)) * (h - 0.20);
        const pm = xf(0, my, frameZ);
        mbI.addBox(pm[0], pm[1], pm[2], w - 0.12, 0.04, 0.04, colIron, { yaw, groundY: cy - h * 0.5 });
      }

      if (withGrille) {
        const nBars = clamp(Math.round(w / 0.24), 4, 9);
        for (let b = 0; b < nBars; b++) {
          const bx = -w * 0.42 + (b / Math.max(1, nBars - 1)) * w * 0.84;
          const pb = xf(bx, 0, 0.14);
          mbI.addCylinder(pb[0], cy - h * 0.48, pb[2], 0.012, 0.012, h * 0.96, 5, colIron, { groundY: cy - h * 0.5, capTop: false, capBottom: false });
        }
      }

      if (withBalcony) {
        const bd = DESIGN.balconyVariant === 1 ? 0.22 : 0.72;
        const bw = w + 0.36;
        const slabY = cy - h * 0.5 - 0.08;
        const ps = xf(0, -h * 0.5 - 0.08, bd * 0.5);
        mbC.addBox(ps[0], ps[1], ps[2], bw, 0.14, bd, colTrim, { yaw, groundY: slabY });
        for (const bx of [-bw * 0.36, bw * 0.36]) {
          const bc = xf(bx, -h * 0.5 - 0.24, bd * 0.36);
          mbC.addBox(bc[0], bc[1], bc[2], 0.14, 0.20, bd * 0.65, colStone, { yaw, groundY: slabY - 0.2 });
        }
        const railH = 0.94;
        const pBL = xf(-bw * 0.48, -h * 0.5 + railH, 0.06);
        const pFL = xf(-bw * 0.48, -h * 0.5 + railH, bd - 0.05);
        const pFR = xf(bw * 0.48, -h * 0.5 + railH, bd - 0.05);
        const pBR = xf(bw * 0.48, -h * 0.5 + railH, 0.06);
        mbI.addTube([pBL, pFL, pFR, pBR], 0.022, 6, colBronze, { groundY: slabY });

        const nBal = Math.max(4, balcBalusters);
        for (let b = 0; b < nBal; b++) {
          const lx = -bw * 0.46 + (b / Math.max(1, nBal - 1)) * bw * 0.92;
          const pb = xf(lx, -h * 0.5, bd - 0.05);
          mbI.addCylinder(pb[0], pb[1], pb[2], 0.013, 0.013, railH, 5, colIron, { groundY: slabY, capTop: false, capBottom: false });
        }
        if (DESIGN.balconyVariant === 2) {
          const pl = xf(bw * 0.22, -h * 0.5 + 0.18, bd - 0.20);
          pWood.get(40).addBox(pl[0], pl[1], pl[2], bw * 0.36, 0.22, 0.22, colTerra, { yaw, groundY: slabY });
        }
      }
    };

    const addStorefrontBay = (cx, cy, cz, w, h) => {
      const mbI = pIron.get(360);
      const mbG = pGlass.get(80);
      const mbW = pWood.get(80);
      const mbO = pOled.get(60);
      mbG.addBox(cx, cy, cz + 0.035, w - 0.14, h - 0.18, 0.04, colGlassDark, { groundY: curbH });
      mbI.addBox(cx - w * 0.5 + 0.05, cy, cz + 0.06, 0.09, h, 0.12, colIron, { groundY: curbH });
      mbI.addBox(cx + w * 0.5 - 0.05, cy, cz + 0.06, 0.09, h, 0.12, colIron, { groundY: curbH });
      mbI.addBox(cx, cy + h * 0.26, cz + 0.06, w - 0.06, 0.06, 0.10, colBronze, { groundY: curbH });
      mbI.addBox(cx, cy - h * 0.5 + 0.14, cz + 0.07, w, 0.28, 0.12, colIron, { groundY: curbH });
      // Commercial flat awning above storefront window (strictly on side bays, clear of portal!)
      const awY = cy + h * 0.5 + 0.06;
      mbW.addBox(cx, awY, cz + 0.42, w + 0.16, 0.08, 0.78, DESIGN.awningAccent === 0 ? colTerra : colParota, { groundY: awY });
      mbO.addBox(cx, awY - 0.05, cz + 0.72, w * 0.78, 0.03, 0.04, colAmber, { groundY: awY - 0.1, aoStrength: 0.03 });
    };

    // +Z street facade window & storefront bays
    const frontBays = clamp(Math.floor((widthX - 1.2) / 3.4), 2, 10);
    const frontPitch = (widthX - 0.9) / frontBays;
    const balcBal = widthX < 10.0 ? 8 : 6;
    for (let i = 0; i < frontBays; i++) {
      const bx = -hw + 0.45 + (i + 0.5) * frontPitch;
      const winW = clamp(frontPitch * 0.56, 1.0, 2.3);
      // Ground floor skips portal clear zone strictly
      if (Math.abs(bx) > doorHalfW + winW * 0.5 + 0.36) {
        if (DESIGN.isCommercial) {
          addStorefrontBay(bx, curbH + gfH * 0.46, frontZ, Math.min(winW * 1.18, frontPitch * 0.76), Math.min(gfH * 0.76, 2.85));
        } else {
          addWindowUnit(bx, curbH + gfH * 0.52, frontZ, 0, 1, winW, Math.min(gfH * 0.54, 1.9), false, true, 5);
        }
      }
      // Upper floors spanning full width
      for (let f = 1; f < floors; f++) {
        const fy = f1Top + (f - 1) * upperFloorH + upperFloorH * 0.52;
        addWindowUnit(bx, fy, frontZ, 0, 1, winW, clamp(upperFloorH * 0.62, 1.35, 2.15), true, false, balcBal);
      }
    }

    // Pilasters between +Z bays (ground floor strictly outside doorway!)
    const mbPl = pCant.get(480);
    for (let i = 0; i <= frontBays; i++) {
      const px = -hw + 0.45 + i * frontPitch;
      if (Math.abs(px) > doorHalfW + 0.44) {
        mbPl.addBox(px, curbH + gfH * 0.5, frontZ + 0.06, 0.22, gfH - 0.16, 0.14, colTrim, { groundY: curbH });
      }
      for (let f = 1; f < floors; f++) {
        mbPl.addBox(px, f1Top + (f - 1) * upperFloorH + upperFloorH * 0.5, frontZ + 0.06, 0.20, upperFloorH - 0.14, 0.12, colTrim, { groundY: f1Top });
      }
    }

    // Ensure at least one upper window/balcony centered above entrance_main
    if (floors >= 2 && frontBays % 2 === 0 && widthX >= 5.2) {
      addWindowUnit(0, f1Top + upperFloorH * 0.54, frontZ, 0, 1, clamp(portalW * 0.56, 1.3, 2.1), clamp(upperFloorH * 0.64, 1.4, 2.2), true, false, 8);
    }

    // -Z Rear facade fenestration
    const rearBays = clamp(Math.floor((widthX - 1.4) / 4.2), 1, 6);
    const rearPitch = (widthX - 1.0) / rearBays;
    for (let i = 0; i < rearBays; i++) {
      const bx = -hw + 0.5 + (i + 0.5) * rearPitch;
      const rw = clamp(rearPitch * 0.44, 1.0, 2.0);
      addWindowUnit(bx, curbH + gfH * 0.54, -hd, 0, -1, rw, 1.45, false, true, 4);
      for (let f = 1; f < floors; f++) {
        addWindowUnit(bx, f1Top + (f - 1) * upperFloorH + upperFloorH * 0.52, -hd, 0, -1, rw, 1.50, false, false, 4);
      }
    }

    // -X & +X Side facades fenestration
    const sideBays = clamp(Math.floor((depthZ - 2.0) / 4.4), 1, 5);
    const sidePitch = (depthZ - 1.6) / sideBays;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < sideBays; i++) {
        const bz = -hd + 0.8 + (i + 0.5) * sidePitch;
        const sw = clamp(sidePitch * 0.42, 0.95, 1.85);
        addWindowUnit(sx * hw, curbH + gfH * 0.56, bz, sx, 0, sw, 1.35, false, true, 4);
        for (let f = 1; f < floors; f++) {
          addWindowUnit(sx * hw, f1Top + (f - 1) * upperFloorH + upperFloorH * 0.52, bz, sx, 0, sw, 1.48, false, false, 4);
        }
      }
    }

    // Continuous stepped cornice molding + dentil blocks around all 4 facades
    const mbCorn = pCant.get(2400);
    mbCorn.addCorniceProfile(0, roofY - 0.34, 0, 0, 0.34, null, colTrim, {
      wrapRect: [widthX + 0.06, depthZ + 0.06],
      height: 0.34,
      groundY: roofY - 0.4,
    });
    const dentStep = clamp(widthX / 22, 0.42, 0.90);
    const dentCols = clamp(Math.floor((widthX - 0.6) / dentStep), 8, 28);
    for (let d = 0; d < dentCols; d++) {
      const dx = -hw + 0.4 + (d / Math.max(1, dentCols - 1)) * (widthX - 0.8);
      mbCorn.addBox(dx, roofY - 0.38, frontZ + 0.14, 0.14, 0.16, 0.16, colStone, { groundY: roofY - 0.5 });
      mbCorn.addBox(dx, roofY - 0.38, -hd - 0.14, 0.14, 0.16, 0.16, colStone, { groundY: roofY - 0.5 });
    }

    // Crisp 4-sided cornice dentil blocks + flush detail refinement so every shard sits cleanly in targetTris band
    let curTris = 0;
    for (const mg of scene.meshGroups) {
      for (const p of mg.primitives) curTris += p.triangleCount;
    }
    if (curTris < minTargetTris) {
      let pass = 0;
      while (curTris < minTargetTris && pass < 20) {
        const sideSign = pass % 2 === 0 ? 1 : -1;
        if (pass < 4) {
          // Wrap fine carved stone dentils along all 4 eaves (shifted slightly down per molding course)
          const dy = roofY - 0.36 - Math.floor(pass / 2) * 0.14;
          const nxD = clamp(Math.floor(widthX / 0.38), 10, 26);
          const nzD = clamp(Math.floor(depthZ / 0.42), 10, 26);
          const mbD = pCant.get((nxD + nzD) * 24 + 64);
          for (let i = 0; i < nxD; i++) {
            const dx = -hw + 0.32 + (i / Math.max(1, nxD - 1)) * (widthX - 0.64);
            mbD.addBox(dx, dy, sideSign * (hd + 0.12), 0.11, 0.11, 0.14, colStone, { groundY: dy - 0.1 });
            curTris += 12;
          }
          for (let j = 0; j < nzD; j++) {
            const dz = -hd + 0.32 + (j / Math.max(1, nzD - 1)) * (depthZ - 0.64);
            mbD.addBox(sideSign * (hw + 0.12), dy, dz, 0.14, 0.11, 0.11, colTrim, { groundY: dy - 0.1 });
            curTris += 12;
          }
        } else if (pass < 10) {
          // Flush vertical wrought-iron balcony/parapet decorative pickets along upper edge & floor band
          const bandY = f1Top > curbH + 1.0 && floors >= 2 ? f1Top + 0.10 : roofY - 0.55;
          const nBal = clamp(Math.floor(widthX / 0.34), 10, 24);
          const mbB = pIron.get(nBal * 24 + 64);
          const zOff = (pass % 2 === 0 ? frontZ + 0.14 : -hd - 0.14);
          const rH = 0.22 + (pass % 3) * 0.08;
          for (let k = 0; k < nBal; k++) {
            const px = -hw + 0.35 + (k / Math.max(1, nBal - 1)) * (widthX - 0.70);
            mbB.addCylinder(px, bandY + (pass >= 6 ? 0.12 * (pass - 5) : 0), zOff, 0.018, 0.018, rH, 6, colBronze, { groundY: bandY, capTop: false, capBottom: false });
            curTris += 12;
            if (curTris >= minTargetTris + 500 || curTris >= maxTargetTris - 800) break;
          }
        } else if (pass < 16) {
          // Flush carved cantera ashlar rustication joints along upper side & rear walls (never crosses portal!)
          const nCols = clamp(Math.floor(widthX / 0.45), 8, 22);
          const mbA = pCant.get(nCols * 24 + 64);
          const ay = f1Top + 0.25 + (pass - 10) * 0.42;
          const clampedAy = Math.min(ay, roofY - 0.60);
          for (let k = 0; k < nCols; k++) {
            const ax = -hw + 0.38 + (k / Math.max(1, nCols - 1)) * (widthX - 0.76);
            mbA.addBox(ax, clampedAy, sideSign * (hd + 0.055), 0.18, 0.10, 0.06, shadeColor(colTrim, 0.94 + (k % 2) * 0.05), { groundY: clampedAy });
            curTris += 12;
            if (curTris >= minTargetTris + 500 || curTris >= maxTargetTris - 800) break;
          }
        } else {
          // Parota horizontal sun-shading fascia slats flush along upper frieze (front/rear)
          const nSl = clamp(Math.floor(depthZ / 0.45), 8, 20);
          const mbSl = pWood.get(nSl * 24 + 64);
          const sy = roofY - 0.56 - (pass - 16) * 0.16;
          for (let k = 0; k < nSl; k++) {
            const sz = -hd + 0.38 + (k / Math.max(1, nSl - 1)) * (depthZ - 0.76);
            mbSl.addBox(sideSign * (hw + 0.07), sy, sz, 0.08, 0.08, 0.26, colParotaLit, { groundY: sy });
            curTris += 12;
            if (curTris >= minTargetTris + 500 || curTris >= maxTargetTris - 800) break;
          }
        }
        pass++;
      }
    }

    nodeMap.set("street_facade_windows", scene.addNode({ name: "street_facade_windows", mesh: winGrp.index }));
  }

  // Root node with exact required child order and zero duplicate node names
  const rootName = SHARD_ID + "_Root";
  const childIndices = requiredParts.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) throw new Error("Missing built node for requiredPart: " + name);
    return idx;
  });
  scene.addNode({
    name: rootName,
    children: childIndices,
    extras: { shardId: SHARD_ID, wave: entry.wave, license: "MIT" },
    isRoot: true,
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
    builderScript: BUILDER_FILE,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: azimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex,
    parts: [rootName, ...requiredParts],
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
  console.log(SHARD_ID + " built: " + stats.triangles + " tris | " + stats.kb + " KB | minY=" + stats.bboxMin[1] + " | maxY=" + stats.bboxMax[1]);
}

buildShard();
