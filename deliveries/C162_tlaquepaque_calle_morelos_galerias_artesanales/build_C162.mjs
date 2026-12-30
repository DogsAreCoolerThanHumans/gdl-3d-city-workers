#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C162
 * Tlaquepaque Calle Morelos Galerias Artesanales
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
const SHARD_ID = "C162";
const BUILDER_NAME = "build_C162.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Morelos";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? []);
  const entry = list.find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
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

function addAgavePlant(mb, cx, y0, cz, scale, colLeaf, colCenter, seed = 1) {
  const rings = [
    { count: 7, tilt: 0.42, len: 0.52 * scale, w: 0.08 * scale, h: 0.04 * scale },
    { count: 9, tilt: 0.78, len: 0.72 * scale, w: 0.11 * scale, h: 0.045 * scale },
    { count: 11, tilt: 1.12, len: 0.85 * scale, w: 0.13 * scale, h: 0.05 * scale },
  ];
  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.count; i++) {
      const a = (Math.PI * 2 * i) / ring.count + ri * 0.45 + seed * 0.31;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = -sa;
      const pz = ca;
      const tipR = Math.sin(ring.tilt) * ring.len;
      const tipY = y0 + Math.cos(ring.tilt) * ring.len;
      const midR = tipR * 0.56;
      const midY = y0 + Math.cos(ring.tilt * 0.85) * ring.len * 0.58 + 0.05 * scale;

      const bL = [cx + px * ring.w * 0.55, y0 + 0.02 * scale, cz + pz * ring.w * 0.55];
      const bR = [cx - px * ring.w * 0.55, y0 + 0.02 * scale, cz - pz * ring.w * 0.55];
      const mL = [cx + ca * midR + px * ring.w * 0.78, midY, cz + sa * midR + pz * ring.w * 0.78];
      const mR = [cx + ca * midR - px * ring.w * 0.78, midY, cz + sa * midR - pz * ring.w * 0.78];
      const tip = [cx + ca * tipR, tipY, cz + sa * tipR];

      const shade = ri === 0 ? colCenter : shadeColor(colLeaf, 0.86 + (i % 3) * 0.09);
      mb.addFlatQuad(bL, bR, mR, mL, shade, { groundY: y0, aoStrength: 0.25 });
      mb.addFlatQuad(mL, mR, tip, tip, shadeColor(shade, 1.08), { groundY: y0, aoStrength: 0.22 });
    }
  });
}

function addWroughtBalcony(poolIron, poolStone, poolBot, cx, yFloor, zWall, width, depth, outwardDirZ, colIron, colStone, colPot, colFoliage, colBloom) {
  const zOut = zWall + outwardDirZ * depth;
  const zMid = zWall + outwardDirZ * depth * 0.5;
  const mbS = poolStone.get(256);
  const mbI = poolIron.get(1600);

  // Carved stone slab + supporting corbels
  mbS.addBox(cx, yFloor - 0.10, zMid, width + 0.24, 0.20, depth + 0.14, colStone, { groundY: 0.16 });
  const corbelCount = Math.max(2, Math.round(width / 1.4) + 1);
  for (let i = 0; i < corbelCount; i++) {
    const t = corbelCount === 1 ? 0 : -0.42 + (0.84 * i) / (corbelCount - 1);
    const bx = cx + t * width;
    mbS.addBox(bx, yFloor - 0.28, zWall + outwardDirZ * (depth * 0.36), 0.18, 0.26, depth * 0.72, shadeColor(colStone, 0.90), { groundY: 0.16 });
    mbS.addBox(bx, yFloor - 0.44, zWall + outwardDirZ * (depth * 0.20), 0.16, 0.18, depth * 0.40, shadeColor(colStone, 0.84), { groundY: 0.16 });
  }

  // Wrought-iron top and bottom rails
  const rH = 1.04;
  mbI.addBox(cx, yFloor + 0.08, zOut - outwardDirZ * 0.04, width + 0.04, 0.045, 0.045, colIron, { groundY: 0.16 });
  mbI.addBox(cx, yFloor + rH, zOut - outwardDirZ * 0.04, width + 0.08, 0.055, 0.06, colIron, { groundY: 0.16 });
  for (const side of [-1, 1]) {
    const sx = cx + side * (width * 0.5);
    mbI.addBox(sx, yFloor + 0.08, zMid, 0.045, 0.045, depth, colIron, { groundY: 0.16 });
    mbI.addBox(sx, yFloor + rH, zMid, 0.055, 0.055, depth, colIron, { groundY: 0.16 });
  }

  // Balusters
  const nBars = Math.max(5, Math.round(width / 0.34));
  for (let i = 0; i <= nBars; i++) {
    const bx = cx - width * 0.5 + (width * i) / nBars;
    mbI.addBox(bx, yFloor + rH * 0.5, zOut - outwardDirZ * 0.04, 0.032, rH - 0.08, 0.032, colIron, { groundY: 0.16 });
  }
  const nSide = Math.max(2, Math.round(depth / 0.36));
  for (const side of [-1, 1]) {
    const sx = cx + side * (width * 0.5);
    for (let i = 1; i < nSide; i++) {
      const bz = zWall + outwardDirZ * ((depth * i) / nSide);
      mbI.addBox(sx, yFloor + rH * 0.5, bz, 0.032, rH - 0.08, 0.032, colIron, { groundY: 0.16 });
    }
  }

  // Terracotta flower box on balcony rail
  if (width >= 2.2) {
    const mbP = poolStone.get(128);
    const mbB = poolBot.get(512);
    const boxW = Math.min(1.3, width * 0.48);
    const fz = zOut - outwardDirZ * 0.18;
    mbP.addBox(cx, yFloor + 0.20, fz, boxW, 0.22, 0.24, colPot, { groundY: 0.16 });
    for (let c = 0; c < 3; c++) {
      const fx = cx - boxW * 0.32 + (c * boxW * 0.32);
      mbB.addSphere(fx, yFloor + 0.38, fz, 0.20, 0.16, 0.18, 4, 6, shadeColor(colFoliage, 0.90 + c * 0.08), { groundY: 0.16 });
      if (c === 1) {
        mbB.addSphere(fx, yFloor + 0.50, fz + outwardDirZ * 0.06, 0.12, 0.10, 0.12, 4, 5, colBloom, { groundY: 0.16 });
      }
    }
  }
}

function addRecessedWindow(poolFrame, poolGlass, poolStone, poolGlow, cx, yBottom, zWall, width, height, outwardDirZ, colTrim, colFrame, colGlow, lit = false) {
  const mbS = poolStone.get(384);
  const mbF = poolFrame.get(384);
  const mbG = poolGlass.get(64);
  const cy = yBottom + height * 0.5;
  const trimD = 0.18;
  const zT = zWall + outwardDirZ * (trimD * 0.45);
  const zG = zWall - outwardDirZ * 0.04;

  // Molded surround (lintel, sill, jambs)
  mbS.addBox(cx, yBottom - 0.09, zWall + outwardDirZ * 0.14, width + 0.44, 0.18, 0.34, colTrim, { groundY: 0.16 });
  mbS.addBox(cx, yBottom + height + 0.11, zWall + outwardDirZ * 0.13, width + 0.48, 0.22, 0.32, shadeColor(colTrim, 1.04), { groundY: 0.16 });
  mbS.addBox(cx, yBottom + height + 0.25, zWall + outwardDirZ * 0.17, width + 0.58, 0.10, 0.38, shadeColor(colTrim, 1.07), { groundY: 0.16 });
  mbS.addBox(cx - width * 0.5 - 0.11, cy, zT, 0.22, height, trimD, colTrim, { groundY: 0.16 });
  mbS.addBox(cx + width * 0.5 + 0.11, cy, zT, 0.22, height, trimD, colTrim, { groundY: 0.16 });

  // Window glazing / warm lit gallery interior pane
  if (lit && poolGlow) {
    poolGlow.get(32).addBox(cx, cy, zG, width - 0.06, height - 0.06, 0.04, colGlow, { groundY: 0.16 });
  } else {
    mbG.addBox(cx, cy, zG, width - 0.06, height - 0.06, 0.04, [0.35, 0.28, 0.20, 1], { groundY: 0.16 });
  }

  // Mullions & sash frame
  mbF.addBox(cx, cy, zWall + outwardDirZ * 0.01, 0.055, height, 0.06, colFrame, { groundY: 0.16 });
  mbF.addBox(cx, yBottom + height * 0.54, zWall + outwardDirZ * 0.01, width, 0.055, 0.06, colFrame, { groundY: 0.16 });
  mbF.addBox(cx, yBottom + height * 0.22, zWall + outwardDirZ * 0.01, width, 0.04, 0.05, colFrame, { groundY: 0.16 });
  for (const s of [-1, 1]) {
    mbF.addBox(cx + s * (width * 0.5 - 0.03), cy, zWall + outwardDirZ * 0.01, 0.06, height, 0.07, colFrame, { groundY: 0.16 });
  }
}

function addSolarHeater(poolMetal, poolGlass, cx, y0, cz, yaw, colFrame, colTank) {
  const mbM = poolMetal.get(512);
  const mbG = poolGlass.get(64);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // Support legs
  for (const lx of [-0.72, 0.72]) {
    const pBack = xf(lx, 0.58, -0.58);
    const pFront = xf(lx, 0.24, 0.58);
    mbM.addBox(pBack[0], pBack[1], pBack[2], 0.06, 1.16, 0.06, colFrame, { yaw, groundY: y0 });
    mbM.addBox(pFront[0], pFront[1], pFront[2], 0.06, 0.48, 0.06, colFrame, { yaw, groundY: y0 });
    const brace = xf(lx, 0.62, 0);
    mbM.addBox(brace[0], brace[1], brace[2], 0.05, 0.06, 1.24, colFrame, { yaw, groundY: y0 });
  }

  // Thermal storage tank
  const t0 = xf(-0.88, 1.26, -0.54);
  const t1 = xf(0.88, 1.26, -0.54);
  mbM.addTube([t0, t1], 0.24, 10, colTank, { groundY: y0 });

  // Collector tubes (tilted array)
  const nTubes = 10;
  for (let i = 0; i < nTubes; i++) {
    const lx = -0.68 + (1.36 * i) / (nTubes - 1);
    const top = xf(lx, 1.14, -0.44);
    const bot = xf(lx, 0.34, 0.62);
    mbG.addTube([top, bot], 0.036, 6, [0.28, 0.22, 0.16, 1], { groundY: y0 });
  }
  const header = xf(0, 0.32, 0.62);
  mbM.addBox(header[0], header[1], header[2], 1.56, 0.10, 0.10, colFrame, { yaw, groundY: y0 });
}

function addRooftopSkylight(poolFrame, poolGlass, cx, y0, cz, widthX, depthZ, height, colFrame) {
  const mbF = poolFrame.get(384);
  const mbG = poolGlass.get(128);
  const hx = widthX * 0.5;
  const hz = depthZ * 0.5;

  // Masonry/metal curb
  mbF.addBox(cx, y0 + 0.18, cz, widthX + 0.24, 0.36, depthZ + 0.24, colFrame, { groundY: y0 });

  // Hipped skylight glass faces
  const peakL = [cx - Math.max(0.2, hx - hz * 0.45), y0 + 0.36 + height, cz];
  const peakR = [cx + Math.max(0.2, hx - hz * 0.45), y0 + 0.36 + height, cz];
  const c00 = [cx - hx, y0 + 0.36, cz - hz];
  const c10 = [cx + hx, y0 + 0.36, cz - hz];
  const c11 = [cx + hx, y0 + 0.36, cz + hz];
  const c01 = [cx - hx, y0 + 0.36, cz + hz];

  const glassCol = [0.58, 0.48, 0.34, 1];
  mbG.addFlatQuad(c01, c11, peakR, peakL, glassCol, { groundY: y0, aoStrength: 0.18 });
  mbG.addFlatQuad(c10, c00, peakL, peakR, glassCol, { groundY: y0, aoStrength: 0.18 });
  mbG.addFlatQuad(c11, c10, peakR, peakR, shadeColor(glassCol, 0.92), { groundY: y0, aoStrength: 0.18 });
  mbG.addFlatQuad(c00, c01, peakL, peakL, shadeColor(glassCol, 0.92), { groundY: y0, aoStrength: 0.18 });

  // Mullion rafters
  const rafters = Math.max(3, Math.round(widthX / 1.1));
  for (let i = 0; i <= rafters; i++) {
    const t = i / rafters;
    const rx = cx - hx + t * widthX;
    const topX = clamp(rx, peakL[0], peakR[0]);
    mbF.addTube([[rx, y0 + 0.36, cz + hz], [topX, y0 + 0.37 + height, cz], [rx, y0 + 0.36, cz - hz]], 0.045, 5, colFrame, { groundY: y0 });
  }
  mbF.addTube([peakL, peakR], 0.06, 6, colFrame, { groundY: y0 });
}

function addHvacEnclosure(poolMetal, poolWall, cx, y0, cz, w, d, h, colWall, colIron) {
  const mbW = poolWall.get(384);
  const mbM = poolMetal.get(512);

  // Louvered screen walls around HVAC units
  const t = 0.16;
  mbW.addBox(cx, y0 + h * 0.5, cz - d * 0.5, w, h, t, colWall, { groundY: y0 });
  mbW.addBox(cx, y0 + h * 0.5, cz + d * 0.5, w, h, t, colWall, { groundY: y0 });
  mbW.addBox(cx - w * 0.5, y0 + h * 0.5, cz, t, h, d, colWall, { groundY: y0 });
  mbW.addBox(cx + w * 0.5, y0 + h * 0.5, cz, t, h, d, colWall, { groundY: y0 });

  // Horizontal louver bands on +Z / -Z screens
  for (let i = 0; i < 4; i++) {
    const ly = y0 + 0.30 + i * (h - 0.55) / 3;
    mbM.addBox(cx, ly, cz + d * 0.5 + 0.06, w - 0.3, 0.06, 0.10, colIron, { groundY: y0 });
    mbM.addBox(cx, ly, cz - d * 0.5 - 0.06, w - 0.3, 0.06, 0.10, colIron, { groundY: y0 });
  }

  // Twin condenser units inside enclosure
  const unitW = Math.min(1.25, w * 0.34);
  for (const side of [-1, 1]) {
    const ux = cx + side * (w * 0.24);
    mbM.addBox(ux, y0 + 0.48, cz, unitW, 0.96, Math.min(1.1, d * 0.56), shadeColor(colIron, 1.35), { groundY: y0 });
    mbM.addRing(ux, y0 + 0.96, cz, 0.28, 0.38, 0.08, 12, colIron, { groundY: y0 });
    mbM.addCylinder(ux, y0 + 0.95, cz, 0.08, 0.08, 0.06, 8, shadeColor(colIron, 1.5), { groundY: y0 });
  }
}

function addStreetLamp(poolIron, poolGlow, cx, y0, cz, armDirZ, colIron, colWarm) {
  const mbI = poolIron.get(1024);
  const mbL = poolGlow.get(256);

  // Fluted cast-iron base & pedestal
  const profile = [
    [0.24, 0.0],
    [0.24, 0.16],
    [0.18, 0.24],
    [0.16, 0.72],
    [0.20, 0.80],
    [0.12, 0.92],
    [0.10, 1.45],
    [0.13, 1.52],
    [0.075, 1.62],
    [0.055, 4.65],
    [0.095, 4.74],
    [0.06, 4.86],
    [0.0, 5.05],
  ];
  mbI.addLathe(cx, y0, cz, profile, 12, colIron, { groundY: y0 });

  // Curved bracket arm extending over sidewalk/curb
  const reach = 0.85 * armDirZ;
  const pts = [
    [cx, y0 + 4.25, cz],
    [cx, y0 + 4.55, cz + reach * 0.35],
    [cx, y0 + 4.68, cz + reach * 0.72],
    [cx, y0 + 4.50, cz + reach],
  ];
  mbI.addTube(pts, 0.032, 6, colIron, { groundY: y0 });
  // Decorative scroll strut
  mbI.addTube([
    [cx, y0 + 3.85, cz],
    [cx, y0 + 4.18, cz + reach * 0.42],
    [cx, y0 + 4.58, cz + reach * 0.62],
  ], 0.02, 5, colIron, { groundY: y0 });

  // Colonial hexagonal lantern housing
  const lx = cx;
  const lz = cz + reach;
  const ly = y0 + 4.20;
  mbI.addCylinder(lx, ly + 0.22, lz, 0.20, 0.06, 0.22, 6, colIron, { groundY: y0 });
  mbI.addCylinder(lx, ly - 0.14, lz, 0.07, 0.15, 0.08, 6, colIron, { groundY: y0 });
  mbL.addCylinder(lx, ly - 0.06, lz, 0.12, 0.16, 0.28, 6, colWarm, { groundY: y0 });
}

function addBench(poolIron, poolWood, cx, y0, cz, yaw, colIron, colWood) {
  const mbI = poolIron.get(384);
  const mbW = poolWood.get(384);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  for (const lx of [-0.78, 0.0, 0.78]) {
    const legF = xf(lx, 0.21, 0.20);
    const legB = xf(lx, 0.42, -0.20);
    mbI.addBox(legF[0], legF[1], legF[2], 0.06, 0.42, 0.06, colIron, { yaw, groundY: y0 });
    mbI.addBox(legB[0], legB[1], legB[2], 0.06, 0.84, 0.06, colIron, { yaw, groundY: y0 });
    if (lx !== 0.0) {
      const arm = xf(lx, 0.58, 0.0);
      mbI.addBox(arm[0], arm[1], arm[2], 0.055, 0.05, 0.46, colIron, { yaw, groundY: y0 });
    }
  }
  for (let i = 0; i < 4; i++) {
    const seat = xf(0, 0.44, -0.15 + i * 0.11);
    mbW.addBox(seat[0], seat[1], seat[2], 1.80, 0.045, 0.085, shadeColor(colWood, 0.92 + i * 0.04), { yaw, groundY: y0 });
  }
  for (let i = 0; i < 3; i++) {
    const back = xf(0, 0.62 + i * 0.12, -0.22);
    mbW.addBox(back[0], back[1], back[2], 1.80, 0.085, 0.042, shadeColor(colWood, 0.94 + i * 0.03), { yaw, groundY: y0 });
  }
}

function buildC162() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C162_Tlaquepaque_Calle_Morelos_Galerias_Artesanales");

  // Warm Zero-Blue OLED PBR Materials
  const matRoad = scene.addMaterial("Empedrado_Asfalto_Morelos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matSidewalk = scene.addMaterial("Banqueta_Concreto_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matStucco = scene.addMaterial("Fachadas_Tlaquepaque_Stucco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Barro_Parota_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Forjada_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Galeria_Ambar", {
    baseColorFactor: [0.42, 0.34, 0.24, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_Morelos", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.58, 0.16],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json + harmonious warm Tlaquepaque tones (zero blue/cyan!)
  const colCream = hexToLinear("#E6C79C");
  const colTerra = hexToLinear("#C8643C");
  const colAdobe = hexToLinear("#9E3B2B");
  const colUmber = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const colAsphalt = hexToLinear("#322D2A");
  const colCobbleDark = hexToLinear("#4E4239");
  const colCobbleWarm = hexToLinear("#6E594A");
  const colConcrete = hexToLinear("#CFC4B2");
  const colCurb = hexToLinear("#DDD2BF");
  const colIvory = hexToLinear("#EFE6D6");
  const colCantera = hexToLinear("#D8B88E");
  const colParota = hexToLinear("#6A4228");
  const colParotaLight = hexToLinear("#8C5B38");
  const colWhiteElasto = hexToLinear("#E8E1D4");
  const colIronDark = hexToLinear("#25201D");
  const colBronze = hexToLinear("#9B6E3F");
  const colSoil = hexToLinear("#3B2B22");
  const colFoliage = hexToLinear("#3B754B");
  const colPrimavera = hexToLinear("#F2AE36");
  // Warm rose-plum blossom tone evoking flowering trees without cool blue dominance
  const colJacarandaWarm = hexToLinear("#9A5B74");
  const colAgave = hexToLinear("#3A6E58");

  const nodeMap = new Map();

  // Dimensions: X in [-34, +34] (68m), Z in [-46, +46] (92m), Y >= 0.000
  // Calle Morelos roadway: Z in [-7.5, +7.5] (15m wide)
  // North banqueta: X in [-30.5, +30.5], Z in [-42.5, -7.5], top Y = 0.160m
  // South banqueta: X in [-30.5, +30.5], Z in [+7.5, +42.5], top Y = 0.160m

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (base road + 0.16m raised banquetas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matRoad, "morelos_roadway");
    const poolWalk = createPrimPool(grp, matSidewalk, "morelos_banquetas");
    const poolTrim = createPrimPool(grp, matIron, "morelos_drain_grates");

    // Continuous base roadway plate resting cleanly at Y = 0.0000m
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0 });

    // Subtle cobblestone-paved Calle Morelos shoulders & crosswalk stripes
    const mbR = poolRoad.get(2400);
    for (let ix = -32; ix <= 32; ix += 2.0) {
      for (const zShoulder of [-6.6, -5.6, 5.6, 6.6]) {
        const tone = (Math.abs(ix) % 4 === 0) ? colCobbleWarm : colCobbleDark;
        mbR.addBox(ix, 0.022, zShoulder, 1.88, 0.024, 0.90, shadeColor(tone, 0.94 + ((ix * 7 + 13) % 5) * 0.03), { groundY: 0.0 });
      }
    }
    // Crosswalk bars along X = 0 and X = ±29.2
    const mbW = poolWalk.get(2000);
    for (const cx of [-29.2, 0.0, 29.2]) {
      for (let z = -6.2; z <= 6.2; z += 1.55) {
        mbW.addBox(cx, 0.024, z, 2.8, 0.018, 0.56, colIvory, { groundY: 0.0 });
      }
    }
    // Central raised cobble lane divider dashes along Calle Morelos
    for (let x = -24; x <= 24; x += 6) {
      if (Math.abs(x) < 4) continue;
      mbW.addBox(x, 0.022, 0, 2.8, 0.016, 0.22, colAmber, { groundY: 0.0 });
    }
    // Outer street drainage grates
    const mbG = poolTrim.get(512);
    for (const gx of [-18, -6, 6, 18]) {
      mbG.addBox(gx, 0.020, -7.15, 1.1, 0.02, 0.42, colIronDark, { groundY: 0.0 });
      mbG.addBox(gx, 0.020, 7.15, 1.1, 0.02, 0.42, colIronDark, { groundY: 0.0 });
    }

    // Raised 0.16m Banquetas (North & South blocks)
    const addBanquetaBlock = (zCenter, depth) => {
      const mb = poolWalk.get(256);
      mb.addBox(0, 0.08, zCenter, 61.0, 0.16, depth, colConcrete, { groundY: 0.0 });
      // Decorative sandstone/cantera sidewalk paver grid strips
      const zMin = zCenter - depth * 0.5;
      const zMax = zCenter + depth * 0.5;
      for (let ix = -28; ix <= 28; ix += 4.0) {
        mb.addBox(ix, 0.163, zMin + 1.8, 3.85, 0.008, 3.4, shadeColor(colCurb, 0.96), { groundY: 0.16 });
        mb.addBox(ix, 0.163, zMax - 1.8, 3.85, 0.008, 3.4, shadeColor(colCurb, 0.96), { groundY: 0.16 });
      }
      // Beveled curb stones along all 4 sides
      const addCurbRunX = (zEdge, dirZ) => {
        const mbC = poolWalk.get(1600);
        for (let ix = -28.6; ix <= 28.6; ix += 3.2) {
          // Leave clean gaps at driveways (X = ±22 on inner edges) and corner ramps
          const isInner = Math.abs(zEdge) < 10.0;
          if (isInner && (Math.abs(ix - 22) < 2.4 || Math.abs(ix + 22) < 2.4 || Math.abs(ix) < 2.0)) continue;
          const curbCol = shadeColor(colCurb, (Math.round(ix) % 2 === 0) ? 1.02 : 0.95);
          mbC.addBox(ix, 0.08, zEdge, 3.12, 0.16, 0.24, curbCol, { groundY: 0.0 });
          mbC.addBox(ix, 0.155, zEdge + dirZ * 0.07, 3.12, 0.04, 0.14, shadeColor(colCurb, 1.06), { groundY: 0.0 });
        }
      };
      const addCurbRunZ = (xEdge, dirX) => {
        const mbC = poolWalk.get(1600);
        for (let iz = zMin + 2.8; iz <= zMax - 2.8; iz += 3.2) {
          const curbCol = shadeColor(colCurb, (Math.round(iz) % 2 === 0) ? 1.01 : 0.95);
          mbC.addBox(xEdge, 0.08, iz, 0.24, 0.16, 3.12, curbCol, { groundY: 0.0 });
          mbC.addBox(xEdge + dirX * 0.07, 0.155, iz, 0.14, 0.04, 3.12, shadeColor(colCurb, 1.05), { groundY: 0.0 });
        }
      };
      addCurbRunX(zMin + 0.12, -1);
      addCurbRunX(zMax - 0.12, 1);
      addCurbRunZ(-30.38, -1);
      addCurbRunZ(30.38, 1);
    };

    addBanquetaBlock(-25.0, 35.0);
    addBanquetaBlock(25.0, 35.0);

    // Subtle recessed plaza entry carpet on north sidewalk leading to entrance_main (X=0, Z=-7.5 -> -13.0)
    const mbP = poolWalk.get(256);
    mbP.addBox(0, 0.164, -10.25, 4.6, 0.008, 5.4, colCantera, { groundY: 0.16 });
    mbP.addBox(0, 0.165, -10.25, 3.6, 0.008, 5.2, shadeColor(colTerra, 0.94), { groundY: 0.16 });

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matSidewalk, "tactile_ramps");
    const poolDomes = createPrimPool(grp, matSidewalk, "tactile_domes");

    const addCornerRamp = (cx, cz, dirX, dirZ, w = 2.0, l = 1.65) => {
      const mbR = poolRamp.get(256);
      const mbD = poolDomes.get(1600);
      // Sloped concrete ramp surface
      const p0 = [cx - w * 0.5, 0.16, cz];
      const p1 = [cx + w * 0.5, 0.16, cz];
      const p2 = [cx + w * 0.5, 0.022, cz + dirZ * l];
      const p3 = [cx - w * 0.5, 0.022, cz + dirZ * l];
      if (dirZ > 0) {
        mbR.addFlatQuad(p0, p3, p2, p1, colCurb, { groundY: 0.0 });
      } else {
        mbR.addFlatQuad(p0, p1, p2, p3, colCurb, { groundY: 0.0 });
      }
      // Flared cheek curbs
      for (const s of [-1, 1]) {
        mbR.addBox(cx + s * (w * 0.5 + 0.14), 0.08, cz + dirZ * l * 0.45, 0.24, 0.14, l * 0.9, shadeColor(colConcrete, 0.92), { groundY: 0.0 });
      }
      // Yellow tactile warning pad with raised truncated domes
      const padZ = cz + dirZ * 0.62;
      mbD.addBox(cx, 0.125, padZ, w - 0.14, 0.032, 0.62, colAmber, { groundY: 0.0 });
      for (let ix = -2; ix <= 2; ix++) {
        for (const dz of [-0.14, 0.14]) {
          mbD.addCylinder(
            cx + ix * 0.34,
            0.14,
            padZ + dz,
            0.038,
            0.024,
            0.018,
            5,
            colOrange,
            { groundY: 0.10 }
          );
        }
      }
      // Optional side flare marker
      if (dirX !== 0) {
        mbR.addBox(cx + dirX * 1.15, 0.09, cz, 0.28, 0.16, 0.40, colAmber, { groundY: 0.0 });
      }
    };

    // 8 block corner ramps + 2 mid-block crosswalk ramps at X = 0
    const rampSpecs = [
      [-29.2, -8.9, -1, 1], [29.2, -8.9, 1, 1], [0.0, -8.9, 0, 1],
      [-29.2, -41.1, -1, -1], [29.2, -41.1, 1, -1],
      [-29.2, 8.9, -1, -1], [29.2, 8.9, 1, -1], [0.0, 8.9, 0, -1],
      [-29.2, 41.1, -1, 1], [29.2, 41.1, 1, 1],
    ];
    for (const [rx, rz, dx, dz] of rampSpecs) {
      addCornerRamp(rx, rz, dx, dz, Math.abs(rx) < 1 ? 2.8 : 2.1, 1.45);
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matSidewalk, "driveway_aprons");
    const poolCobble = createPrimPool(grp, matRoad, "driveway_cobble");

    const addDriveway = (cx, zCurb, dirIntoBlockZ, width = 3.8) => {
      const mbA = poolApron.get(256);
      const mbC = poolCobble.get(512);
      const len = 3.0;
      const zIn = zCurb + dirIntoBlockZ * len;
      // Recessed sloped concrete apron
      const q0 = [cx - width * 0.5, 0.024, zCurb];
      const q1 = [cx + width * 0.5, 0.024, zCurb];
      const q2 = [cx + width * 0.5, 0.16, zIn];
      const q3 = [cx - width * 0.5, 0.16, zIn];
      if (dirIntoBlockZ < 0) {
        mbA.addFlatQuad(q0, q1, q2, q3, shadeColor(colConcrete, 0.88), { groundY: 0.0 });
      } else {
        mbA.addFlatQuad(q0, q3, q2, q1, shadeColor(colConcrete, 0.88), { groundY: 0.0 });
      }
      // Flared wing curbs
      for (const s of [-1, 1]) {
        mbA.addBox(cx + s * (width * 0.5 + 0.24), 0.09, zCurb + dirIntoBlockZ * (len * 0.5), 0.42, 0.15, len, colCurb, { groundY: 0.0 });
      }
      // Cobblestone threshold inset strips
      for (let i = -2; i <= 2; i++) {
        mbC.addBox(cx + i * 0.68, 0.032 + 0.04, zCurb + dirIntoBlockZ * 0.85, 0.56, 0.03, 0.48, i % 2 === 0 ? colCobbleDark : colCobbleWarm, { groundY: 0.0 });
      }
      // Low carved wheel-stop apron marker blocks
      for (const s of [-1, 1]) {
        mbC.addBox(cx + s * (width * 0.42), 0.22, zIn - dirIntoBlockZ * 0.25, 0.24, 0.14, 0.24, colUmber, { groundY: 0.16 });
      }
    };

    // 4 Recessed Driveway Aprons (well clear of X=0 entrance_main & crosswalks!)
    addDriveway(-22.0, -7.5, -1, 3.8);
    addDriveway(22.0, -7.5, -1, 3.8);
    addDriveway(-22.0, 7.5, 1, 3.8);
    addDriveway(22.0, 7.5, 1, 3.8);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matSidewalk, "tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matIron, "tree_pit_grates");
    const poolBot = createPrimPool(grp, matBotanical, "jacaranda_primavera_trees");

    // Strictly off-asphalt positions on the 0.16m raised banquetas
    const treePositions = [
      // North banqueta facing Calle Morelos (avoiding X=0 entrance & X=±22 driveways)
      { x: -27.2, z: -9.5, type: "primavera" },
      { x: -15.2, z: -9.5, type: "jacaranda" },
      { x: -8.2, z: -9.5, type: "jade" },
      { x: 8.2, z: -9.5, type: "primavera" },
      { x: 15.2, z: -9.5, type: "jacaranda" },
      { x: 27.2, z: -9.5, type: "jade" },
      // South banqueta facing Calle Morelos
      { x: -27.2, z: 9.5, type: "jacaranda" },
      { x: -15.2, z: 9.5, type: "primavera" },
      { x: -8.2, z: 9.5, type: "jade" },
      { x: 8.2, z: 9.5, type: "jacaranda" },
      { x: 15.2, z: 9.5, type: "primavera" },
      { x: 27.2, z: 9.5, type: "jade" },
      // Outer North & South perimeter sidewalks for 360-degree lush canopy
      { x: -18.0, z: -40.2, type: "primavera" },
      { x: 0.0, z: -40.2, type: "jacaranda" },
      { x: 18.0, z: -40.2, type: "jade" },
      { x: -18.0, z: 40.2, type: "jacaranda" },
      { x: 0.0, z: 40.2, type: "primavera" },
      { x: 18.0, z: 40.2, type: "jade" },
    ];

    treePositions.forEach((tp, idx) => {
      // Carved stone pit ring + soil bed + bronze grate ring
      poolPit.get(512).addRing(tp.x, 0.16, tp.z, 0.88, 1.16, 0.20, 16, colCantera, { groundY: 0.16 });
      poolPit.get(128).addCylinder(tp.x, 0.162, tp.z, 0.87, 0.87, 0.03, 16, colSoil, { groundY: 0.16 });
      poolGrate.get(512).addRing(tp.x, 0.194, tp.z, 0.36, 0.84, 0.025, 16, colIronDark, { groundY: 0.16 });

      const canopyCol = tp.type === "primavera"
        ? colPrimavera
        : tp.type === "jacaranda"
          ? colJacarandaWarm
          : colFoliage;

      poolBot.get(5000).addTreeCluster(
        tp.x,
        0.16,
        tp.z,
        1,
        0.3,
        6.8 + (idx % 3) * 0.9,
        colParota,
        canopyCol,
        {
          seed: 1620 + idx * 59,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: 0.16,
        }
      );
    });

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // Helper to build one stepped colonial gallery block
  // If hasMainEntrance is true, the center bay front wall at +Z is hollowed out for entrance_main!
  const northRoofs = [];
  const southRoofs = [];

  function buildFacadeBlock(groupName, zFront, zBack, frontDirZ, hasMainEntrance, roofList) {
    const grp = scene.createMeshGroup(groupName);
    const poolStucco = createPrimPool(grp, matStucco, `${groupName}_stucco`);
    const poolTerra = createPrimPool(grp, matTerracotta, `${groupName}_terra`);
    const poolIron = createPrimPool(grp, matIron, `${groupName}_iron`);
    const poolGlass = createPrimPool(grp, matGlass, `${groupName}_glass`);
    const poolGlow = createPrimPool(grp, matWarmOled, `${groupName}_glow`);
    const poolBot = createPrimPool(grp, matBotanical, `${groupName}_foliage`);

    const zMid = (zFront + zBack) * 0.5;
    const blockDepth = Math.abs(zBack - zFront);

    // 5 authentic stepped Tlaquepaque gallery bays (total X: -26.0 .. +26.0 = 52.0m)
    const bays = [
      { cx: -20.5, w: 11.0, h: 9.2, col: colTerra, trim: colIvory, accent: colAdobe },
      { cx: -9.8, w: 10.4, h: 12.8, col: colCream, trim: colCantera, accent: colTerra },
      { cx: 0.0, w: 9.2, h: hasMainEntrance ? 15.6 : 14.8, col: colIvory, trim: colCantera, accent: colAdobe },
      { cx: 9.8, w: 10.4, h: 11.4, col: colAdobe, trim: colIvory, accent: colCream },
      { cx: 20.5, w: 11.0, h: 8.6, col: colCream, trim: colTerra, accent: colJade },
    ];

    bays.forEach((bay, bi) => {
      const mbS = poolStucco.get(1600);
      const mbT = poolTerra.get(1200);
      const zBayCenter = zMid;

      if (hasMainEntrance && bi === 2) {
        // CRITICAL: Hollow walkable entrance_main portal at center bay!
        // Opening: X in [-2.1, +2.1] (4.2m wide), Y in [0.16, 4.56] (4.4m tall), Z from -13.0 to -19.2 (6.2m deep)
        const portalW = 4.2;
        const portalH = 4.4;
        const vestibuleDepth = 6.2;
        const sideW = (bay.w - portalW) * 0.5; // 2.5m each side

        // Left & right ground-level facade masses (flanking the hollow portal)
        mbS.addBox(bay.cx - portalW * 0.5 - sideW * 0.5, 0.16 + portalH * 0.5, zFront - frontDirZ * (vestibuleDepth * 0.5), sideW, portalH, vestibuleDepth, bay.col, { groundY: 0.16 });
        mbS.addBox(bay.cx + portalW * 0.5 + sideW * 0.5, 0.16 + portalH * 0.5, zFront - frontDirZ * (vestibuleDepth * 0.5), sideW, portalH, vestibuleDepth, bay.col, { groundY: 0.16 });

        // Rear mass behind the hollow vestibule (from Z = -19.2 to zBack = -35.0)
        const rearDepth = blockDepth - vestibuleDepth;
        const zRearCenter = zBack + frontDirZ * (rearDepth * 0.5);
        mbS.addBox(bay.cx, 0.16 + (bay.h - 0.16) * 0.5, zRearCenter, bay.w, bay.h - 0.16, rearDepth, bay.col, { groundY: 0.16 });

        // Upper stories above the hollow vestibule (Y from 4.56m up to bay.h)
        const upperH = bay.h - (0.16 + portalH);
        mbS.addBox(bay.cx, 0.16 + portalH + upperH * 0.5, zFront - frontDirZ * (vestibuleDepth * 0.5), bay.w, upperH, vestibuleDepth, bay.col, { groundY: 0.16 });

        // Stone base dado only on flanking piers (NEVER across the doorway!)
        mbS.addBox(bay.cx - portalW * 0.5 - sideW * 0.5, 0.66, zFront + frontDirZ * 0.06, sideW, 1.0, 0.14, bay.trim, { groundY: 0.16 });
        mbS.addBox(bay.cx + portalW * 0.5 + sideW * 0.5, 0.66, zFront + frontDirZ * 0.06, sideW, 1.0, 0.14, bay.trim, { groundY: 0.16 });

        // Side storefront sconces flanking the entrance
        addRecessedWindow(poolIron, poolGlass, poolStucco, poolGlow, bay.cx - 3.35, 1.35, zFront + frontDirZ * 0.02, 1.25, 2.35, frontDirZ, bay.trim, colIronDark, colAmber, true);
        addRecessedWindow(poolIron, poolGlass, poolStucco, poolGlow, bay.cx + 3.35, 1.35, zFront + frontDirZ * 0.02, 1.25, 2.35, frontDirZ, bay.trim, colIronDark, colAmber, true);
      } else {
        // Solid main bay mass
        mbS.addBox(bay.cx, 0.16 + (bay.h - 0.16) * 0.5, zBayCenter, bay.w, bay.h - 0.16, blockDepth, bay.col, { groundY: 0.16 });

        // Ground-floor stone plinth dado along street front
        mbS.addBox(bay.cx, 0.66, zFront + frontDirZ * 0.06, bay.w + 0.08, 1.0, 0.14, bay.trim, { groundY: 0.16 });
        // Rear dado along outer street side
        mbS.addBox(bay.cx, 0.66, zBack - frontDirZ * 0.06, bay.w + 0.08, 1.0, 0.14, bay.trim, { groundY: 0.16 });

        // Ground-floor colonial gallery arcade (portales) projecting slightly forward
        const arcadeCount = bay.w >= 10.6 ? 3 : 2;
        const arcW = bay.w - 0.6;
        const mbArc = poolStucco.get(1800);
        mbArc.addArcadeRow(
          bay.cx,
          0.16,
          zFront + frontDirZ * 0.34,
          arcadeCount,
          arcW / arcadeCount,
          4.15,
          0.52,
          0.54,
          bay.trim,
          { yaw: frontDirZ > 0 ? 0 : Math.PI, groundY: 0.16 }
        );

        // Ground-floor recessed gallery shopfront windows behind arcade
        for (let w = 0; w < arcadeCount; w++) {
          const wx = bay.cx - arcW * 0.5 + (w + 0.5) * (arcW / arcadeCount);
          addRecessedWindow(
            poolIron,
            poolGlass,
            poolStucco,
            poolGlow,
            wx,
            1.15,
            zFront + frontDirZ * 0.02,
            Math.min(2.1, (arcW / arcadeCount) * 0.62),
            2.45,
            frontDirZ,
            bay.trim,
            colIronDark,
            colAmber,
            (w + bi) % 2 === 0
          );
        }
      }

      // Corner stone pilasters separating bays
      for (const s of [-1, 1]) {
        const px = bay.cx + s * (bay.w * 0.5 - 0.18);
        mbS.addBox(px, 0.16 + (bay.h - 0.16) * 0.5, zFront + frontDirZ * 0.10, 0.38, bay.h - 0.16, 0.24, bay.trim, { groundY: 0.16 });
        mbS.addBox(px, 0.16 + (bay.h - 0.16) * 0.5, zBack - frontDirZ * 0.10, 0.38, bay.h - 0.16, 0.24, bay.trim, { groundY: 0.16 });
      }

      // Story stringcourses & molded roofline cornice (front & back)
      const storyH = 3.55;
      const stories = Math.max(2, Math.floor((bay.h - 4.3) / storyH) + 1);
      for (let st = 1; st < stories; st++) {
        const sy = 4.65 + (st - 1) * storyH;
        mbS.addBox(bay.cx, sy, zFront + frontDirZ * 0.14, bay.w + 0.16, 0.20, 0.32, bay.trim, { groundY: 0.16 });
        mbS.addBox(bay.cx, sy, zBack - frontDirZ * 0.14, bay.w + 0.16, 0.20, 0.32, bay.trim, { groundY: 0.16 });
      }
      // Crown cornice profile wrapped around building top
      mbT.addCorniceProfile(bay.cx, bay.h - 0.32, zBayCenter, bay.w, 0.42, null, bay.trim, {
        wrapRect: [bay.w, blockDepth],
        height: 0.46,
        groundY: 0.16,
      });

      // Decorative ceramic tile frieze band below roofline
      mbT.addBox(bay.cx, bay.h - 0.56, zFront + frontDirZ * 0.08, bay.w - 0.4, 0.28, 0.12, bay.accent, { groundY: 0.16 });
      mbT.addBox(bay.cx, bay.h - 0.56, zBack - frontDirZ * 0.08, bay.w - 0.4, 0.28, 0.12, bay.accent, { groundY: 0.16 });

      // Upper-story recessed windows & wrought-iron balconies on BOTH front & back facades
      const winCount = bay.w >= 10.0 ? 3 : 2;
      for (let st = 1; st < stories; st++) {
        const wy = 4.95 + (st - 1) * storyH;
        if (wy + 2.4 > bay.h - 0.65) continue;
        for (let wi = 0; wi < winCount; wi++) {
          const wx = bay.cx - (bay.w * 0.64) * 0.5 + (winCount === 1 ? 0 : (bay.w * 0.64 * wi) / (winCount - 1));
          const isLit = (st + wi + bi) % 3 === 0;
          // Street-facing facade
          addRecessedWindow(poolIron, poolGlass, poolStucco, poolGlow, wx, wy, zFront + frontDirZ * 0.01, 1.55, 2.20, frontDirZ, bay.trim, colIronDark, colAmber, isLit);
          if (st <= 2) {
            addWroughtBalcony(poolIron, poolStucco, poolBot, wx, wy - 0.04, zFront, 2.25, 0.72, frontDirZ, colIronDark, bay.trim, colTerra, colFoliage, (bi + wi) % 2 === 0 ? colPrimavera : colJacarandaWarm);
          }
          // Outer facade
          addRecessedWindow(poolIron, poolGlass, poolStucco, poolGlow, wx, wy, zBack - frontDirZ * 0.01, 1.40, 2.00, -frontDirZ, bay.trim, colIronDark, colAmber, false);
        }
      }

      // Ground-floor outer facade arcade/windows for 360° realism
      for (let wi = 0; wi < winCount; wi++) {
        const wx = bay.cx - (bay.w * 0.64) * 0.5 + (winCount === 1 ? 0 : (bay.w * 0.64 * wi) / (winCount - 1));
        addRecessedWindow(poolIron, poolGlass, poolStucco, poolGlow, wx, 1.25, zBack - frontDirZ * 0.01, 1.85, 2.35, -frontDirZ, bay.trim, colIronDark, colAmber, wi === 1);
      }

      // Store bay roof metadata for Terracotta_White_Azoteas_Parapets
      roofList.push({
        cx: bay.cx,
        cz: zBayCenter,
        w: bay.w,
        d: blockDepth,
        y: bay.h,
        zFront,
        frontDirZ,
        accent: bay.accent,
        trim: bay.trim,
        idx: bi,
      });
    });

    nodeMap.set(groupName, scene.addNode({ name: groupName, mesh: grp.index }));
  }

  // North block faces +Z onto Calle Morelos (zFront = -13.0, zBack = -35.0)
  buildFacadeBlock("North_Facade_Block_Stepped", -13.0, -35.0, 1, true, northRoofs);
  // South block faces -Z onto Calle Morelos (zFront = +13.0, zBack = +35.0)
  buildFacadeBlock("South_Facade_Block_Stepped", 13.0, 35.0, -1, false, southRoofs);

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable gallery portal in North block at X=0, Z=-13.0, facing +Z)
  //    Width: 4.2m (>= 2.8m), Height: 4.4m (>= 3.4m), Hollow depth: 6.2m (>= 4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStucco, "portal_stone");
    const poolWood = createPrimPool(grp, matTerracotta, "portal_wood_tile");
    const poolIron = createPrimPool(grp, matIron, "portal_iron");
    const poolGlow = createPrimPool(grp, matWarmOled, "portal_lanterns");

    const mbS = poolStone.get(2000);
    const mbW = poolWood.get(1600);
    const mbI = poolIron.get(1200);
    const mbL = poolGlow.get(512);

    const zFront = -13.0;
    const portalW = 4.2;
    const portalH = 4.4;
    const depth = 6.2;

    // Sculpted cantera jamb pilasters flanking opening (CLEAR of X in [-2.1, +2.1]!)
    for (const s of [-1, 1]) {
      const px = s * (portalW * 0.5 + 0.32);
      mbS.addBox(px, 0.42, zFront + 0.16, 0.72, 0.52, 0.64, colCantera, { groundY: 0.16 });
      mbS.addBox(px, 0.16 + portalH * 0.5, zFront + 0.14, 0.54, portalH - 0.52, 0.52, colIvory, { groundY: 0.16 });
      mbS.addBox(px, 0.16 + portalH - 0.18, zFront + 0.18, 0.74, 0.32, 0.68, colCantera, { groundY: 0.16 });
    }

    // Carved stone header lintel & entablature strictly ABOVE Y = 4.56m
    mbS.addBox(0, 0.16 + portalH + 0.28, zFront + 0.20, portalW + 1.85, 0.56, 0.72, colCantera, { groundY: 0.16 });
    mbS.addBox(0, 0.16 + portalH + 0.68, zFront + 0.24, portalW + 2.15, 0.24, 0.84, colIvory, { groundY: 0.16 });
    // Center gallery plaque above marquee
    mbW.addBox(0, 0.16 + portalH + 0.32, zFront + 0.60, 2.8, 0.42, 0.08, colAdobe, { groundY: 0.16 });
    mbI.addBox(0, 0.16 + portalH + 0.32, zFront + 0.65, 2.5, 0.22, 0.04, colAmber, { groundY: 0.16 });

    // Projecting tiled colonial marquee/canopy above Y = 4.56m supported by iron brackets
    mbW.addPitchedTileRoof(0, 0.16 + portalH + 0.04, zFront + 1.05, portalW + 2.2, 0.68, 2.0, colTerra, {
      ridgeAlong: "x",
      singleSlope: false,
      overhang: 0.24,
      tilePitch: 0.38,
      groundY: 0.16,
    });
    for (const s of [-1, 1]) {
      mbI.addTube([
        [s * (portalW * 0.5 + 0.45), 3.65, zFront + 0.18],
        [s * (portalW * 0.5 + 0.45), 4.25, zFront + 1.15],
        [s * (portalW * 0.5 + 0.45), 4.58, zFront + 1.82],
      ], 0.04, 6, colIronDark, { groundY: 0.16 });
      // Hanging warm-amber entrance lantern
      const lx = s * (portalW * 0.5 + 0.52);
      mbI.addBox(lx, 4.18, zFront + 0.72, 0.04, 0.68, 0.04, colIronDark, { groundY: 0.16 });
      mbI.addCylinder(lx, 3.74, zFront + 0.72, 0.18, 0.06, 0.18, 6, colIronDark, { groundY: 0.16 });
      mbL.addCylinder(lx, 3.48, zFront + 0.72, 0.12, 0.15, 0.26, 6, colAmber, { groundY: 0.16 });
    }

    // Hollow walkable interior gallery vestibule (Z from -13.0 to -19.2)
    // Checkered terracotta/limestone floor at Y = 0.16m
    for (let ix = -2; ix <= 1; ix++) {
      for (let iz = 0; iz < 6; iz++) {
        const tx = (ix + 0.5) * 1.05;
        const tz = zFront - 0.52 - iz * 1.02;
        const tileC = (ix + iz) % 2 === 0 ? colIvory : colTerra;
        mbW.addBox(tx, 0.168, tz, 1.03, 0.016, 1.00, tileC, { groundY: 0.16 });
      }
    }
    // Exposed timber ceiling beams (vigas) inside vestibule at Y = 4.46m
    for (let iz = 0; iz < 6; iz++) {
      const bz = zFront - 0.65 - iz * 0.98;
      mbW.addBox(0, 4.42, bz, portalW + 0.1, 0.22, 0.18, colParota, { groundY: 0.16 });
    }
    // Warm amber ceiling cove glow strips
    mbL.addBox(-1.65, 4.50, zFront - depth * 0.5, 0.16, 0.08, depth - 0.8, colAmber, { groundY: 0.16 });
    mbL.addBox(1.65, 4.50, zFront - depth * 0.5, 0.16, 0.08, depth - 0.8, colAmber, { groundY: 0.16 });

    // Interior recessed gallery wall niches with ceramic urns on plinths (strictly against side walls)
    for (const s of [-1, 1]) {
      for (const dz of [1.8, 4.2]) {
        const nx = s * 1.88;
        const nz = zFront - dz;
        mbS.addBox(nx, 0.62, nz, 0.42, 0.92, 0.72, colCantera, { groundY: 0.16 });
        mbW.addLathe(
          nx,
          1.08,
          nz,
          [[0.14, 0], [0.22, 0.24], [0.19, 0.48], [0.11, 0.62], [0.14, 0.74], [0.06, 0.78]],
          12,
          dz < 3.0 ? colAdobe : colJade,
          { groundY: 1.0 }
        );
      }
    }

    // Rear feature gallery wall arch & warm lit backdrop inside vestibule at Z = -19.0
    mbW.addBox(0, 1.85, zFront - depth + 0.22, portalW - 0.4, 3.2, 0.12, shadeColor(colParota, 0.85), { groundY: 0.16 });
    mbL.addBox(0, 2.15, zFront - depth + 0.30, 1.65, 2.1, 0.06, shadeColor(colAmber, 0.82), { groundY: 0.16 });

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
      extras: {
        streetName: STREET_NAME,
        side: "+Z",
        widthM: portalW,
        heightM: portalH,
        hollowDepthM: depth,
      },
    }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolWall = createPrimPool(grp, matStucco, "azotea_walls");
    const poolTerra = createPrimPool(grp, matTerracotta, "azotea_terracotta");
    const poolMetal = createPrimPool(grp, matIron, "azotea_hvac_solar");
    const poolGlass = createPrimPool(grp, matGlass, "azotea_skylights");

    const allRoofs = [...northRoofs, ...southRoofs];
    allRoofs.forEach((rf, i) => {
      const mbW = poolWall.get(1600);
      const mbT = poolTerra.get(1800);
      const pH = 0.92;
      const pT = 0.32;

      // Elastomeric white waterproof deck slab (alternating terracotta brick terraces)
      const deckCol = rf.idx % 2 === 0 ? colWhiteElasto : shadeColor(colTerra, 0.88);
      mbW.addBox(rf.cx, rf.y + 0.06, rf.cz, rf.w - 0.3, 0.12, rf.d - 0.3, deckCol, { groundY: rf.y });

      // 4 perimeter parapet walls with terracotta coping caps
      mbW.addBox(rf.cx, rf.y + pH * 0.5, rf.cz + rf.d * 0.5 - pT * 0.5, rf.w, pH, pT, rf.trim, { groundY: rf.y });
      mbW.addBox(rf.cx, rf.y + pH * 0.5, rf.cz - rf.d * 0.5 + pT * 0.5, rf.w, pH, pT, rf.trim, { groundY: rf.y });
      mbW.addBox(rf.cx - rf.w * 0.5 + pT * 0.5, rf.y + pH * 0.5, rf.cz, pT, pH, rf.d, rf.trim, { groundY: rf.y });
      mbW.addBox(rf.cx + rf.w * 0.5 - pT * 0.5, rf.y + pH * 0.5, rf.cz, pT, pH, rf.d, rf.trim, { groundY: rf.y });
      // Coping caps
      mbT.addBox(rf.cx, rf.y + pH + 0.06, rf.cz + rf.d * 0.5 - pT * 0.5, rf.w + 0.14, 0.12, pT + 0.14, colAdobe, { groundY: rf.y });
      mbT.addBox(rf.cx, rf.y + pH + 0.06, rf.cz - rf.d * 0.5 + pT * 0.5, rf.w + 0.14, 0.12, pT + 0.14, colAdobe, { groundY: rf.y });
      mbT.addBox(rf.cx - rf.w * 0.5 + pT * 0.5, rf.y + pH + 0.06, rf.cz, pT + 0.14, 0.12, rf.d + 0.14, colAdobe, { groundY: rf.y });
      mbT.addBox(rf.cx + rf.w * 0.5 - pT * 0.5, rf.y + pH + 0.06, rf.cz, pT + 0.14, 0.12, rf.d + 0.14, colAdobe, { groundY: rf.y });

      // Decorative front terracotta barrel-tile pitched accent roof strip (teja de barro)
      mbT.addPitchedTileRoof(
        rf.cx,
        rf.y + 0.12,
        rf.zFront - rf.frontDirZ * 2.2,
        rf.w - 0.6,
        1.15,
        4.2,
        rf.idx % 2 === 0 ? colTerra : colAdobe,
        {
          ridgeAlong: "x",
          overhang: 0.25,
          tilePitch: 0.62,
          maxCourses: 14,
          groundY: rf.y,
        }
      );

      // Rooftop skylight
      if (rf.idx === 1 || rf.idx === 2 || rf.idx === 3) {
        addRooftopSkylight(poolMetal, poolGlass, rf.cx, rf.y + 0.12, rf.cz + (rf.frontDirZ * -2.2), 4.2, 3.2, 1.05, colIronDark);
      }

      // Screened HVAC enclosure
      if (rf.idx === 0 || rf.idx === 2 || rf.idx === 4) {
        addHvacEnclosure(poolMetal, poolWall, rf.cx - 2.1, rf.y + 0.12, rf.cz - rf.frontDirZ * 6.2, 3.6, 2.4, 1.35, shadeColor(colWhiteElasto, 0.92), colIronDark);
      }

      // Solar water heater array
      if (rf.idx === 1 || rf.idx === 3) {
        addSolarHeater(poolMetal, poolGlass, rf.cx + 2.2, rf.y + 0.12, rf.cz - rf.frontDirZ * 6.5, rf.frontDirZ > 0 ? 0 : Math.PI, colIronDark, colBronze);
      }

      // Classic Mexican rooftop tinaco (ribbed cylindrical tank on masonry pedestal)
      const tx = rf.cx + 2.8;
      const tz = rf.cz - rf.frontDirZ * 2.8;
      mbW.addBox(tx, rf.y + 0.42, tz, 1.25, 0.60, 1.25, colConcrete, { groundY: rf.y });
      poolMetal.get(512).addLathe(
        tx,
        rf.y + 0.72,
        tz,
        [[0.52, 0], [0.56, 0.35], [0.52, 0.65], [0.56, 0.95], [0.22, 1.22], [0.0, 1.28]],
        14,
        i % 2 === 0 ? colUmber : colIronDark,
        { groundY: rf.y + 0.7 }
      );
    });

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIron, "streetlamps_bollards");
    const poolWood = createPrimPool(grp, matTerracotta, "benches_planters");
    const poolGlow = createPrimPool(grp, matWarmOled, "lamp_globes_signs");
    const poolBot = createPrimPool(grp, matBotanical, "planter_agaves");

    // Heritage cast-iron streetlamps along Calle Morelos & outer aprons
    for (const lx of [-24.5, -12.0, 4.5, 18.5]) {
      addStreetLamp(poolIron, poolGlow, lx, 0.16, -8.35, 1, colIronDark, colAmber);
      addStreetLamp(poolIron, poolGlow, -lx, 0.16, 8.35, -1, colIronDark, colAmber);
    }
    for (const lx of [-22.0, 0.0, 22.0]) {
      addStreetLamp(poolIron, poolGlow, lx, 0.16, -41.6, -1, colIronDark, colAmber);
      addStreetLamp(poolIron, poolGlow, lx, 0.16, 41.6, 1, colIronDark, colAmber);
    }

    // Cast-iron bollards protecting corner ramps & flanking entrance_main
    const mbB = poolIron.get(1600);
    const bollardPts = [
      [-28.0, -8.3], [-3.2, -8.3], [3.2, -8.3], [28.0, -8.3],
      [-28.0, 8.3], [-3.2, 8.3], [3.2, 8.3], [28.0, 8.3],
      [-2.8, -11.6], [2.8, -11.6],
      [-28.0, -41.6], [28.0, -41.6], [-28.0, 41.6], [28.0, 41.6],
    ];
    for (const [bx, bz] of bollardPts) {
      mbB.addLathe(
        bx,
        0.16,
        bz,
        [[0.12, 0], [0.11, 0.18], [0.08, 0.24], [0.08, 0.80], [0.11, 0.88], [0.07, 0.98], [0.0, 1.04]],
        10,
        colIronDark,
        { groundY: 0.16 }
      );
    }

    // Pedestrian benches facing Calle Morelos
    for (const bx of [-11.8, 11.8]) {
      addBench(poolIron, poolWood, bx, 0.16, -11.2, 0, colIronDark, colParotaLight);
      addBench(poolIron, poolWood, bx, 0.16, 11.2, Math.PI, colIronDark, colParotaLight);
    }

    // Terracotta street planters with sculpted agave rosettes
    const planterPts = [
      [-5.2, -11.4], [5.2, -11.4], [-18.2, -11.4], [18.2, -11.4],
      [-5.2, 11.4], [5.2, 11.4], [-18.2, 11.4], [18.2, 11.4],
    ];
    planterPts.forEach(([px, pz], idx) => {
      poolWood.get(512).addLathe(
        px,
        0.16,
        pz,
        [[0.36, 0], [0.54, 0.56], [0.60, 0.64], [0.58, 0.72], [0.46, 0.72], [0.46, 0.60], [0.0, 0.60]],
        12,
        idx % 2 === 0 ? colTerra : colAdobe,
        { groundY: 0.16 }
      );
      addAgavePlant(poolBot.get(512), px, 0.76, pz, 0.82, colAgave, shadeColor(colAgave, 1.18), idx + 1);
    });

    // Traditional Calle Morelos corner signposts & gallery blade signs
    const signCorners = [
      [-28.5, -9.8, 0], [28.5, -9.8, 0],
      [-28.5, 9.8, Math.PI], [28.5, 9.8, Math.PI],
    ];
    for (const [sx, sz, yaw] of signCorners) {
      poolIron.get(128).addCylinder(sx, 0.16, sz, 0.055, 0.05, 3.1, 8, colIronDark, { groundY: 0.16 });
      poolWood.get(64).addBox(sx + 0.42, 2.95, sz, 0.92, 0.28, 0.06, colIvory, { yaw, groundY: 0.16 });
      poolGlow.get(64).addBox(sx + 0.42, 2.95, sz + (sz < 0 ? 0.036 : -0.036), 0.78, 0.16, 0.02, colOrange, { yaw, groundY: 0.16 });
    }
    // Projecting gallery blade signs along North & South blocks
    for (const bx of [-16.0, -7.0, 7.0, 16.0]) {
      poolIron.get(128).addBox(bx, 3.65, -12.15, 0.05, 0.05, 1.55, colIronDark, { groundY: 0.16 });
      poolWood.get(64).addBox(bx, 3.25, -11.75, 0.08, 0.62, 0.96, colJade, { groundY: 0.16 });
      poolGlow.get(64).addBox(bx, 3.25, -11.75, 0.10, 0.44, 0.72, colAmber, { groundY: 0.16 });
      poolIron.get(128).addBox(bx, 3.65, 12.15, 0.05, 0.05, 1.55, colIronDark, { groundY: 0.16 });
      poolWood.get(64).addBox(bx, 3.25, 11.75, 0.08, 0.62, 0.96, colAdobe, { groundY: 0.16 });
      poolGlow.get(64).addBox(bx, 3.25, 11.75, 0.10, 0.44, 0.72, colAmber, { groundY: 0.16 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // Build Root Node with all requiredParts + entrance_main (no duplicates, no mesh on root)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootRequired = entry.requiredParts.filter((p) => p !== rootName);
  const allChildNames = [...nonRootRequired];
  if (!allChildNames.includes("entrance_main")) {
    allChildNames.push("entrance_main");
  }

  const orderedChildren = allChildNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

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
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: 0,
      localZ: -13.0,
      widthM: 4.2,
      heightM: 4.4,
      hollowDepthM: 6.2,
    },
  ];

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
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...allChildNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC162();
