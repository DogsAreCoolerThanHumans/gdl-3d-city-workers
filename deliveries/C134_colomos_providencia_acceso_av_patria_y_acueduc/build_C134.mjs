#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C134
 * Colomos Providencia Acceso Av Patria y Acueducto (Zapopan / Guadalajara)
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
const SHARD_ID = "C134";
const BUILDER_NAME = "build_C134.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Patria";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = list.find((s) => s && s.id === id);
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

function addBeveledSlab(pool, cx, y0, cz, sx, sy, sz, bevel, rgba, opts = {}) {
  const mb = pool.get(160);
  const hx = sx * 0.5;
  const hz = sz * 0.5;
  const b = Math.min(bevel, hx * 0.25, hz * 0.25, sy * 0.5);
  const yTop = y0 + sy;
  const yMid = yTop - b;

  // Lower vertical plinth
  mb.addBox(cx, y0 + (yMid - y0) * 0.5, cz, sx, yMid - y0, sz, shadeColor(rgba, 0.94), {
    ...opts,
    skipBottom: opts.skipBottom ?? true,
  });

  // Top flat deck
  const iw = sx - b * 2;
  const id = sz - b * 2;
  mb.addFlatQuad(
    [cx - iw * 0.5, yTop, cz + id * 0.5],
    [cx + iw * 0.5, yTop, cz + id * 0.5],
    [cx + iw * 0.5, yTop, cz - id * 0.5],
    [cx - iw * 0.5, yTop, cz - id * 0.5],
    rgba,
    opts
  );

  // Four 45-degree beveled curb chamfers
  const bCol = shadeColor(rgba, 0.98);
  mb.addFlatQuad(
    [cx - hx, yMid, cz + hz],
    [cx + hx, yMid, cz + hz],
    [cx + iw * 0.5, yTop, cz + id * 0.5],
    [cx - iw * 0.5, yTop, cz + id * 0.5],
    bCol,
    opts
  );
  mb.addFlatQuad(
    [cx + hx, yMid, cz - hz],
    [cx - hx, yMid, cz - hz],
    [cx - iw * 0.5, yTop, cz - id * 0.5],
    [cx + iw * 0.5, yTop, cz - id * 0.5],
    bCol,
    opts
  );
  mb.addFlatQuad(
    [cx + hx, yMid, cz + hz],
    [cx + hx, yMid, cz - hz],
    [cx + iw * 0.5, yTop, cz - id * 0.5],
    [cx + iw * 0.5, yTop, cz + id * 0.5],
    bCol,
    opts
  );
  mb.addFlatQuad(
    [cx - hx, yMid, cz - hz],
    [cx - hx, yMid, cz + hz],
    [cx - iw * 0.5, yTop, cz + id * 0.5],
    [cx - iw * 0.5, yTop, cz - id * 0.5],
    bCol,
    opts
  );
}

function addWindowBay(poolMasonry, poolGlass, poolIron, cx, cy, cz, w, h, side, opts = {}) {
  const depth = opts.depth ?? 0.22;
  const frameCol = opts.frameCol;
  const glassCol = opts.glassCol;
  const ironCol = opts.ironCol;
  const hasBalcony = Boolean(opts.balcony);
  const sgn = side === "+Z" ? 1 : -1;

  const mm = poolMasonry.get(320);
  const mg = poolGlass.get(120);
  const mi = poolIron.get(360);

  // Recessed dark glazing pane
  mg.addBox(cx, cy, cz + sgn * (0.04 - depth * 0.5), w - 0.18, h - 0.18, 0.06, glassCol, { groundY: 0.0 });

  // Mullion crossbars
  mi.addBox(cx, cy, cz + sgn * 0.02, 0.055, h - 0.12, 0.07, ironCol, { groundY: 0.0 });
  mi.addBox(cx, cy + h * 0.12, cz + sgn * 0.02, w - 0.12, 0.055, 0.07, ironCol, { groundY: 0.0 });

  // Outer sculpted jambs, sill & lintel
  mm.addBox(cx - w * 0.5 + 0.07, cy, cz + sgn * 0.06, 0.14, h + 0.08, 0.18, frameCol, { groundY: 0.0 });
  mm.addBox(cx + w * 0.5 - 0.07, cy, cz + sgn * 0.06, 0.14, h + 0.08, 0.18, frameCol, { groundY: 0.0 });
  mm.addBox(cx, cy + h * 0.5 + 0.08, cz + sgn * 0.10, w + 0.24, 0.16, 0.26, shadeColor(frameCol, 1.04), { groundY: 0.0 });
  mm.addBox(cx, cy - h * 0.5 - 0.06, cz + sgn * 0.11, w + 0.22, 0.12, 0.28, shadeColor(frameCol, 0.94), { groundY: 0.0 });

  // Optional wrought-iron balcony with projecting stone slab & balusters
  if (hasBalcony) {
    const bDepth = opts.balconyDepth ?? 0.92;
    const bY = cy - h * 0.5 - 0.10;
    const bCz = cz + sgn * (bDepth * 0.5 + 0.02);
    mm.addBox(cx, bY, bCz, w + 0.42, 0.16, bDepth, shadeColor(frameCol, 0.96), { groundY: 0.0 });
    // Supporting corbels
    for (const dx of [-w * 0.42, w * 0.42]) {
      mm.addBox(cx + dx, bY - 0.16, cz + sgn * (bDepth * 0.36), 0.14, 0.22, bDepth * 0.65, shadeColor(frameCol, 0.88), { groundY: 0.0 });
    }
    const rY = bY + 1.02;
    const frontZ = cz + sgn * (bDepth - 0.04);
    // Top & bottom wrought-iron rails
    mi.addBox(cx, rY, frontZ, w + 0.38, 0.055, 0.055, ironCol, { groundY: 0.0 });
    mi.addBox(cx, bY + 0.16, frontZ, w + 0.38, 0.045, 0.045, ironCol, { groundY: 0.0 });
    // Side rails
    for (const dx of [-(w * 0.5 + 0.18), w * 0.5 + 0.18]) {
      mi.addBox(cx + dx, rY, bCz, 0.055, 0.055, bDepth, ironCol, { groundY: 0.0 });
      mi.addBox(cx + dx, bY + 0.16, bCz, 0.045, 0.045, bDepth, ironCol, { groundY: 0.0 });
    }
    // Vertical iron balusters
    const nBal = Math.max(5, Math.round((w + 0.3) / 0.20));
    for (let i = 0; i <= nBal; i++) {
      const bx = cx - (w * 0.5 + 0.16) + ((w + 0.32) * i) / nBal;
      mi.addBox(bx, bY + 0.59, frontZ, 0.032, 0.86, 0.032, ironCol, { groundY: 0.0 });
    }
    // Side balusters
    for (const dx of [-(w * 0.5 + 0.18), w * 0.5 + 0.18]) {
      for (let k = 1; k <= 3; k++) {
        const bz = cz + sgn * ((bDepth - 0.06) * k) / 4;
        mi.addBox(dx + cx, bY + 0.59, bz, 0.032, 0.86, 0.032, ironCol, { groundY: 0.0 });
      }
    }
  }
}

function addWindowBayX(poolMasonry, poolGlass, poolIron, cx, cy, cz, wZ, h, sideX, opts = {}) {
  const sgn = sideX === "+X" ? 1 : -1;
  const frameCol = opts.frameCol;
  const glassCol = opts.glassCol;
  const ironCol = opts.ironCol;
  const mm = poolMasonry.get(240);
  const mg = poolGlass.get(120);
  const mi = poolIron.get(180);

  mg.addBox(cx - sgn * 0.06, cy, cz, 0.06, h - 0.18, wZ - 0.18, glassCol, { groundY: 0.0 });
  mi.addBox(cx + sgn * 0.02, cy, cz, 0.07, h - 0.12, 0.055, ironCol, { groundY: 0.0 });
  mi.addBox(cx + sgn * 0.02, cy + h * 0.12, cz, 0.07, 0.055, wZ - 0.12, ironCol, { groundY: 0.0 });
  mm.addBox(cx + sgn * 0.06, cy, cz - wZ * 0.5 + 0.07, 0.18, h + 0.08, 0.14, frameCol, { groundY: 0.0 });
  mm.addBox(cx + sgn * 0.06, cy, cz + wZ * 0.5 - 0.07, 0.18, h + 0.08, 0.14, frameCol, { groundY: 0.0 });
  mm.addBox(cx + sgn * 0.10, cy + h * 0.5 + 0.08, cz, 0.26, 0.16, wZ + 0.22, shadeColor(frameCol, 1.04), { groundY: 0.0 });
  mm.addBox(cx + sgn * 0.11, cy - h * 0.5 - 0.06, cz, 0.28, 0.12, wZ + 0.20, shadeColor(frameCol, 0.94), { groundY: 0.0 });
}

function addSolarHeater(poolFrame, poolGlass, cx, y0, cz, yaw, frameCol, glassCol, tankCol) {
  const mf = poolFrame.get(360);
  const mg = poolGlass.get(120);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // Support legs
  for (const lx of [-0.72, 0.72]) {
    const legF = xf(lx, 0.22, 0.52);
    const legB = xf(lx, 0.55, -0.52);
    mf.addBox(legF[0], legF[1], legF[2], 0.06, 0.44, 0.06, frameCol, { yaw, groundY: y0 });
    mf.addBox(legB[0], legB[1], legB[2], 0.06, 1.10, 0.06, frameCol, { yaw, groundY: y0 });
  }
  // Angled collector frame & panel (10 vacuum-style ribs)
  const pBase = xf(0, 0.72, 0);
  mf.addBox(pBase[0], pBase[1], pBase[2], 1.62, 0.08, 1.25, shadeColor(frameCol, 1.1), { yaw, groundY: y0 });
  for (let t = 0; t < 8; t++) {
    const lx = -0.66 + t * 0.188;
    const tp = xf(lx, 0.80, 0);
    mg.addBox(tp[0], tp[1], tp[2], 0.09, 0.09, 1.18, glassCol, { yaw, groundY: y0 });
  }
  // Horizontal insulated cylindrical water tank
  const tankP = xf(0, 1.18, -0.44);
  const nSeg = 12;
  const rTank = 0.24;
  const halfLen = 0.84;
  for (let i = 0; i < nSeg; i++) {
    const a0 = (i / nSeg) * Math.PI * 2;
    const a1 = ((i + 1) / nSeg) * Math.PI * 2;
    const p0 = xf(-halfLen, 1.18 + Math.sin(a0) * rTank, -0.44 + Math.cos(a0) * rTank);
    const p1 = xf(halfLen, 1.18 + Math.sin(a0) * rTank, -0.44 + Math.cos(a0) * rTank);
    const p2 = xf(halfLen, 1.18 + Math.sin(a1) * rTank, -0.44 + Math.cos(a1) * rTank);
    const p3 = xf(-halfLen, 1.18 + Math.sin(a1) * rTank, -0.44 + Math.cos(a1) * rTank);
    mf.addFlatQuad(p0, p1, p2, p3, tankCol, { groundY: y0 });
  }
  // Tank end caps
  const cL = xf(-halfLen, 1.18, -0.44);
  const cR = xf(halfLen, 1.18, -0.44);
  for (let i = 0; i < nSeg; i++) {
    const a0 = (i / nSeg) * Math.PI * 2;
    const a1 = ((i + 1) / nSeg) * Math.PI * 2;
    const l0 = xf(-halfLen, 1.18 + Math.sin(a0) * rTank, -0.44 + Math.cos(a0) * rTank);
    const l1 = xf(-halfLen, 1.18 + Math.sin(a1) * rTank, -0.44 + Math.cos(a1) * rTank);
    mf.addFlatQuad(cL, l1, l0, l0, shadeColor(tankCol, 0.92), { groundY: y0 });
    const r0 = xf(halfLen, 1.18 + Math.sin(a0) * rTank, -0.44 + Math.cos(a0) * rTank);
    const r1 = xf(halfLen, 1.18 + Math.sin(a1) * rTank, -0.44 + Math.cos(a1) * rTank);
    mf.addFlatQuad(cR, r0, r1, r1, shadeColor(tankCol, 0.92), { groundY: y0 });
  }
  // Subtle pedestal under tank center
  mf.addBox(tankP[0], y0 + 0.06, tankP[2], 1.56, 0.12, 1.15, shadeColor(frameCol, 0.85), { yaw, groundY: y0 });
}

function addTinacoUnit(poolStone, poolTank, cx, y0, cz, tankCol, stoneCol) {
  const ms = poolStone.get(180);
  const mt = poolTank.get(400);
  // Concrete pedestal
  ms.addBox(cx, y0 + 0.35, cz, 1.38, 0.70, 1.38, stoneCol, { groundY: y0 });
  ms.addBox(cx, y0 + 0.72, cz, 1.48, 0.08, 1.48, shadeColor(stoneCol, 1.05), { groundY: y0 });
  // Ribbed water tank
  mt.addLathe(
    cx,
    y0 + 0.76,
    cz,
    [
      [0.52, 0.0],
      [0.54, 0.25],
      [0.51, 0.30],
      [0.54, 0.55],
      [0.51, 0.60],
      [0.54, 0.92],
      [0.50, 1.08],
      [0.28, 1.18],
      [0.22, 1.24],
      [0.0, 1.24],
    ],
    14,
    tankCol,
    { groundY: y0 }
  );
}

function addScreenedHvac(poolFrame, cx, y0, cz, w, h, d, screenCol, metalCol) {
  const mf = poolFrame.get(480);
  // Base curb
  mf.addBox(cx, y0 + 0.10, cz, w + 0.24, 0.20, d + 0.24, shadeColor(screenCol, 0.88), { groundY: y0 });
  // Inner unit body
  mf.addBox(cx, y0 + 0.20 + h * 0.48, cz, w - 0.30, h * 0.88, d - 0.30, metalCol, { groundY: y0 });
  // Top fan shroud rings
  const nFans = Math.max(1, Math.floor(w / 1.5));
  for (let i = 0; i < nFans; i++) {
    const fx = cx - (w - 1.2) * 0.5 + (nFans === 1 ? 0 : ((w - 1.2) * i) / (nFans - 1));
    mf.addRing(fx, y0 + 0.20 + h * 0.92, cz, 0.24, 0.36, 0.12, 12, shadeColor(metalCol, 0.80), { groundY: y0 });
  }
  // Louvered architectural screen slats around perimeter
  const nSlats = 4;
  for (let s = 0; s < nSlats; s++) {
    const sy = y0 + 0.30 + ((h - 0.08) * s) / Math.max(1, nSlats - 1);
    mf.addBox(cx, sy, cz + d * 0.5, w, 0.11, 0.06, screenCol, { groundY: y0 });
    mf.addBox(cx, sy, cz - d * 0.5, w, 0.11, 0.06, screenCol, { groundY: y0 });
    mf.addBox(cx - w * 0.5, sy, cz, 0.06, 0.11, d, screenCol, { groundY: y0 });
    mf.addBox(cx + w * 0.5, sy, cz, 0.06, 0.11, d, screenCol, { groundY: y0 });
  }
  // Corner posts
  for (const dx of [-w * 0.5, w * 0.5]) {
    for (const dz of [-d * 0.5, d * 0.5]) {
      mf.addBox(cx + dx, y0 + 0.20 + h * 0.5, cz + dz, 0.10, h, 0.10, shadeColor(screenCol, 0.84), { groundY: y0 });
    }
  }
}

function addSkylight(poolFrame, poolGlass, cx, y0, cz, w, d, frameCol, glassCol) {
  const mf = poolFrame.get(220);
  const mg = poolGlass.get(160);
  const curbH = 0.28;
  const ridgeH = 0.52;
  // Curb frame
  mf.addBox(cx, y0 + curbH * 0.5, cz + d * 0.5 - 0.08, w, curbH, 0.16, frameCol, { groundY: y0 });
  mf.addBox(cx, y0 + curbH * 0.5, cz - d * 0.5 + 0.08, w, curbH, 0.16, frameCol, { groundY: y0 });
  mf.addBox(cx - w * 0.5 + 0.08, y0 + curbH * 0.5, cz, 0.16, curbH, d, frameCol, { groundY: y0 });
  mf.addBox(cx + w * 0.5 - 0.08, y0 + curbH * 0.5, cz, 0.16, curbH, d, frameCol, { groundY: y0 });

  // Glazed hipped ridge pyramid
  const yB = y0 + curbH;
  const yT = yB + ridgeH;
  const rx = Math.max(0.2, w * 0.28);
  const hw = w * 0.5 - 0.06;
  const hd = d * 0.5 - 0.06;
  mg.addFlatQuad([cx - hw, yB, cz + hd], [cx + hw, yB, cz + hd], [cx + rx, yT, cz], [cx - rx, yT, cz], glassCol, { groundY: y0 });
  mg.addFlatQuad([cx + hw, yB, cz - hd], [cx - hw, yB, cz - hd], [cx - rx, yT, cz], [cx + rx, yT, cz], glassCol, { groundY: y0 });
  mg.addFlatQuad([cx + hw, yB, cz + hd], [cx + hw, yB, cz - hd], [cx + rx, yT, cz], [cx + rx, yT, cz], shadeColor(glassCol, 0.92), { groundY: y0 });
  mg.addFlatQuad([cx - hw, yB, cz - hd], [cx - hw, yB, cz + hd], [cx - rx, yT, cz], [cx - rx, yT, cz], shadeColor(glassCol, 0.92), { groundY: y0 });

  // Ridge mullion cap
  mf.addBox(cx, yT + 0.03, cz, rx * 2 + 0.12, 0.07, 0.09, shadeColor(frameCol, 0.85), { groundY: y0 });
}

function buildC134() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C134_Colomos_Providencia_Acceso_Av_Patria_y_Acueducto");

  // Warm Zero-Blue PBR Materials (using WORK_QUEUE.json paletteHexes)
  const matRoad = scene.addMaterial("Asfalto_Basalto_Av_Patria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matMasonry = scene.addMaterial("Fachadas_Providencia_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracottaWood = scene.addMaterial("Teja_Terracota_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Bronce_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Colomos_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_OLED", {
    baseColorFactor: [1.0, 0.85, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.60, 0.15],
    doubleSided: true,
  });
  const matForestSign = scene.addMaterial("Senaletica_Verde_Colomos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.42,
  });

  // Strict Zero-Blue Linear Palette
  const colLimestone = hexToLinear("#EAE1D2");
  const colCantera = hexToLinear("#C8B398");
  const colParota = hexToLinear("#8A5A3B");
  const colParotaDark = hexToLinear("#633D26");
  const colAsphalt = hexToLinear("#46423D");
  const colAsphaltDark = hexToLinear("#322E2B");
  const colConcrete = hexToLinear("#D5CAB8");
  const colCurb = hexToLinear("#C2B5A0");
  const colForest = hexToLinear("#2D6A4F");
  const colForestLight = hexToLinear("#3F8260");
  const colAmber = hexToLinear("#FFB74D");
  const colOchreRamp = hexToLinear("#E5A933");
  const colOrange = hexToLinear("#D8914E");
  const colTerracotta = hexToLinear("#B65C3B");
  const colAzoteaWhite = hexToLinear("#EAE3D7");
  const colIron = hexToLinear("#2B2622");
  const colBronze = hexToLinear("#8F6740");
  const colPrimavera = hexToLinear("#E8A830");
  const colJacaranda = hexToLinear("#946A7E");
  const colTrunk = hexToLinear("#4F3624");
  const colSoil = hexToLinear("#523C2C");
  const colGlass = hexToLinear("#5C4936");
  const colTinaco = hexToLinear("#6B645A");

  // Exact Spatial Layout: 68.0m X (-34..+34) x 92.0m Z (-46..+46), Y=0.000 base
  //   Av. Patria Central Boulevard: Z in [-11.5, +11.5]
  //     Northbound lanes: Z in [-11.5, -2.5]
  //     Planted Camellon Median: Z in [-2.5, +2.5]
  //     Southbound lanes: Z in [+2.5, +11.5]
  //   North Banqueta (0.16m): Z in [-17.5, -11.5]
  //   North Stepped Block: X in [-29.0, +29.0], Z in [-40.5, -17.5]
  //   North Edge Access Lane: Z in [-46.0, -40.5]
  //   South Banqueta (0.16m): Z in [+11.5, +17.5]
  //   South Stepped Block: X in [-29.0, +29.0], Z in [+17.5, +36.0]
  //     -> +Z street-front main facade strictly at Z = +36.00m
  //     -> TRUE OPEN hollow entrance_main at (localX=0, localZ=+36.0):
  //        width = 4.2m (X in [-2.1, +2.1]), height = 4.4m (Y in [0.16, 4.56]), depth = 6.4m (Z: +36.0 -> +29.6)
  //   South Outer +Z Promenade / Av. Patria Access Banqueta (0.16m): Z in [+36.0, +42.0]
  //   South Outer Roadway Apron: Z in [+42.0, +46.0]
  //   West / East Cross-Street Acueducto Edges: X in [-34.0, -29.0] and [+29.0, +34.0]

  const nodeMap = new Map();
  const buildGroupNode = (name, buildFn) => {
    const grp = scene.createMeshGroup(name);
    buildFn(grp);
    const idx = scene.addNode({ name, mesh: grp.index });
    nodeMap.set(name, idx);
    return idx;
  };

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  buildGroupNode("Sidewalk_Banqueta_016m_BeveledCurb", (grp) => {
    const pRoad = createPrimPool(grp, matRoad, "road_asphalt");
    const pConc = createPrimPool(grp, matConcrete, "banqueta_concrete");
    const pAmber = createPrimPool(grp, matWarmOled, "road_amber_marks");

    // Continuous Y=0.000 base roadway slab covering full 68x92m footprint
    pRoad.get(64).addBox(0, 0.006, 0, 68.0, 0.012, 92.0, colAsphaltDark, { groundY: 0.0 });

    // Subtle crowned Av. Patria asphalt carriageways (northbound & southbound)
    for (const zc of [-7.0, 7.0]) {
      pRoad.get(160).addBox(0, 0.022, zc, 68.0, 0.020, 8.8, colAsphalt, { groundY: 0.0 });
      // Dashed lane dividers along X
      for (let x = -28; x <= 28; x += 7) {
        pAmber.get(64).addBox(x, 0.036, zc, 2.8, 0.008, 0.14, colAmber, { groundY: 0.0 });
      }
    }

    // Outer Av. Patria access lane (+Z) and rear lane (-Z) asphalt bands
    pRoad.get(120).addBox(0, 0.020, 44.0, 68.0, 0.016, 4.0, colAsphalt, { groundY: 0.0 });
    pRoad.get(120).addBox(0, 0.020, -43.25, 68.0, 0.016, 5.5, colAsphalt, { groundY: 0.0 });

    // Pedestrian crosswalk zebra stripes across Av. Patria (West, Center, East)
    const mk = pConc.get(2400);
    for (const cx of [-30.0, 0.0, 30.0]) {
      for (let z = -10.8; z <= -3.2; z += 1.05) {
        mk.addBox(cx, 0.036, z, 2.8, 0.012, 0.48, colLimestone, { groundY: 0.0 });
      }
      for (let z = 3.2; z <= 10.8; z += 1.05) {
        mk.addBox(cx, 0.036, z, 2.8, 0.012, 0.48, colLimestone, { groundY: 0.0 });
      }
    }
    // Crosswalk stripes on outer +Z frontage road
    for (const cx of [-26.0, 0.0, 26.0]) {
      for (let z = 42.6; z <= 45.4; z += 0.90) {
        mk.addBox(cx, 0.034, z, 2.4, 0.010, 0.40, colLimestone, { groundY: 0.0 });
      }
    }

    // Raised 0.16m central Bosque Los Colomos Camellon median segments (with crosswalk gaps)
    addBeveledSlab(pConc, -15.5, 0.0, 0.0, 25.0, 0.16, 4.8, 0.05, colCurb, { groundY: 0.0 });
    addBeveledSlab(pConc, 15.5, 0.0, 0.0, 25.0, 0.16, 4.8, 0.05, colCurb, { groundY: 0.0 });
    // Center pedestrian refuge island
    addBeveledSlab(pConc, 0.0, 0.0, 0.0, 3.2, 0.16, 4.8, 0.05, colCurb, { groundY: 0.0 });

    // Raised 0.16m North Banqueta promenade (Z in [-17.5, -11.5])
    addBeveledSlab(pConc, 0.0, 0.0, -14.5, 62.0, 0.16, 6.0, 0.05, colConcrete, { groundY: 0.0 });
    // North block base pad under North stepped buildings (0.16m)
    addBeveledSlab(pConc, 0.0, 0.0, -29.0, 60.0, 0.16, 23.0, 0.04, colCurb, { groundY: 0.0 });

    // Raised 0.16m South Banqueta promenade (Z in [+11.5, +17.5])
    addBeveledSlab(pConc, 0.0, 0.0, 14.5, 62.0, 0.16, 6.0, 0.05, colConcrete, { groundY: 0.0 });
    // South block base pad (0.16m)
    addBeveledSlab(pConc, 0.0, 0.0, 26.75, 60.0, 0.16, 18.5, 0.04, colCurb, { groundY: 0.0 });
    // Outer +Z Av. Patria frontage promenade (Z in [+36.0, +42.0])
    addBeveledSlab(pConc, 0.0, 0.0, 39.0, 62.0, 0.16, 6.0, 0.05, colConcrete, { groundY: 0.0 });

    // Concrete paving joint grid lines for architectural crispness
    const jt = pConc.get(4000);
    for (let x = -28; x <= 28; x += 4.0) {
      jt.addBox(x, 0.163, -14.5, 0.04, 0.008, 5.8, shadeColor(colConcrete, 0.86), { groundY: 0.0 });
      jt.addBox(x, 0.163, 14.5, 0.04, 0.008, 5.8, shadeColor(colConcrete, 0.86), { groundY: 0.0 });
      jt.addBox(x, 0.163, 39.0, 0.04, 0.008, 5.8, shadeColor(colConcrete, 0.86), { groundY: 0.0 });
    }
    // Longitudinal curb bands
    for (const zBand of [-11.65, -17.35, 11.65, 17.35, 41.85]) {
      jt.addBox(0, 0.164, zBand, 61.6, 0.008, 0.28, shadeColor(colCantera, 0.94), { groundY: 0.0 });
    }

    // West & East Acueducto corner perimeter curb edging strips (0.16m)
    for (const sx of [-1, 1]) {
      addBeveledSlab(pConc, sx * 30.2, 0.0, -29.0, 1.8, 0.16, 23.0, 0.04, colCurb, { groundY: 0.0 });
      addBeveledSlab(pConc, sx * 30.2, 0.0, 26.75, 1.8, 0.16, 18.5, 0.04, colCurb, { groundY: 0.0 });
    }
  });

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  buildGroupNode("Wheelchair_Tactile_Corner_Ramps", (grp) => {
    const pRamp = createPrimPool(grp, matConcrete, "tactile_ramp_base");
    const pDome = createPrimPool(grp, matWarmOled, "tactile_yellow_domes");

    const addTactileRamp = (cx, cz, w, d, dirZ) => {
      const mr = pRamp.get(120);
      const md = pDome.get(900);
      const hw = w * 0.5;
      const hd = d * 0.5;
      const yLow = 0.025;
      const yHigh = 0.165;
      const zLow = cz + dirZ * hd;
      const zHigh = cz - dirZ * hd;

      // Sloped concrete ramp surface
      if (dirZ > 0) {
        mr.addFlatQuad([cx - hw, yLow, zLow], [cx + hw, yLow, zLow], [cx + hw, yHigh, zHigh], [cx - hw, yHigh, zHigh], colConcrete, { groundY: 0.0 });
        mr.addFlatQuad([cx - hw, yHigh, zHigh], [cx - hw, yLow, zLow], [cx - hw, yHigh, zLow - dirZ * 0.01], [cx - hw, yHigh, zHigh], shadeColor(colConcrete, 0.88), { groundY: 0.0 });
      } else {
        mr.addFlatQuad([cx + hw, yLow, zLow], [cx - hw, yLow, zLow], [cx - hw, yHigh, zHigh], [cx + hw, yHigh, zHigh], colConcrete, { groundY: 0.0 });
      }

      // Warm-ochre tactile plate backing
      const pz = cz + dirZ * (hd * 0.42);
      md.addBox(cx, 0.105, pz, w - 0.16, 0.022, 0.68, colOchreRamp, { groundY: 0.0 });

      // Array of truncated tactile warning domes
      const cols = Math.max(5, Math.round((w - 0.30) / 0.24));
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        const dz = pz - 0.20 + r * 0.20;
        const dy = 0.118 + (dirZ > 0 ? (2 - r) : r) * 0.012;
        for (let c = 0; c < cols; c++) {
          const dx = cx - (w - 0.40) * 0.5 + ((w - 0.40) * c) / Math.max(1, cols - 1);
          md.addCylinder(dx, dy, dz, 0.036, 0.026, 0.018, 6, colOchreRamp, { groundY: 0.0, capBottom: false });
        }
      }
    };

    // North & South boulevard curb ramps at West, Center, East crossings
    for (const cx of [-30.0, 0.0, 30.0]) {
      addTactileRamp(cx, -12.1, 2.6, 1.4, 1);
      addTactileRamp(cx, 12.1, 2.6, 1.4, -1);
    }
    // Outer +Z Av. Patria frontage curb ramps
    for (const cx of [-26.0, 0.0, 26.0]) {
      addTactileRamp(cx, 41.3, 2.5, 1.4, 1);
    }
    // Central camellon refuge island ramps
    addTactileRamp(0.0, -1.8, 2.4, 1.2, -1);
    addTactileRamp(0.0, 1.8, 2.4, 1.2, 1);
  });

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  buildGroupNode("Recessed_Driveway_Aprons", (grp) => {
    const pApron = createPrimPool(grp, matConcrete, "driveway_apron_concrete");
    const pDrain = createPrimPool(grp, matBronzeIron, "driveway_drain_grates");

    const addApron = (cx, curbZ, dirIntoBlock) => {
      const ma = pApron.get(400);
      const md = pDrain.get(420);
      const w = 5.4;
      const d = 2.6;
      const hw = w * 0.5;
      const zRoad = curbZ;
      const zTop = curbZ + dirIntoBlock * d;

      // Recessed sloped concrete slab
      if (dirIntoBlock < 0) {
        ma.addFlatQuad([cx - hw, 0.028, zRoad], [cx + hw, 0.028, zRoad], [cx + hw, 0.162, zTop], [cx - hw, 0.162, zTop], shadeColor(colConcrete, 0.90), { groundY: 0.0 });
      } else {
        ma.addFlatQuad([cx + hw, 0.028, zRoad], [cx - hw, 0.028, zRoad], [cx - hw, 0.162, zTop], [cx + hw, 0.162, zTop], shadeColor(colConcrete, 0.90), { groundY: 0.0 });
      }
      // Flared low masonry cheek walls
      for (const sx of [-1, 1]) {
        ma.addBox(cx + sx * (hw + 0.18), 0.11, curbZ + dirIntoBlock * (d * 0.5), 0.36, 0.18, d + 0.1, colCurb, { groundY: 0.0 });
      }
      // Anti-slip traction grooves across the ramp
      for (let k = 1; k <= 6; k++) {
        const t = k / 7;
        const gz = zRoad + dirIntoBlock * (d * t);
        const gy = 0.032 + 0.128 * t;
        ma.addBox(cx, gy, gz, w - 0.3, 0.012, 0.09, shadeColor(colAsphalt, 1.1), { groundY: 0.0 });
      }
      // Bronze slotted trench drain at apron toe
      const drainZ = zRoad + dirIntoBlock * 0.25;
      md.addBox(cx, 0.036, drainZ, w - 0.2, 0.024, 0.28, colIron, { groundY: 0.0 });
      for (let sx = -2.2; sx <= 2.2; sx += 0.32) {
        md.addBox(cx + sx, 0.049, drainZ, 0.08, 0.010, 0.24, colBronze, { groundY: 0.0 });
      }
    };

    // Two driveway aprons on North Banqueta, two on South Banqueta, one on outer +Z frontage
    addApron(-18.5, -11.6, -1);
    addApron(18.5, -11.6, -1);
    addApron(-18.5, 11.6, 1);
    addApron(18.5, 11.6, 1);
    addApron(18.5, 41.9, -1);
  });

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  // =========================================================================
  buildGroupNode("OffAsphalt_TreePits_Jacaranda_Primavera", (grp) => {
    const pPit = createPrimPool(grp, matConcrete, "tree_pit_curbs");
    const pSoil = createPrimPool(grp, matTerracottaWood, "tree_pit_soil");
    const pBio = createPrimPool(grp, matBotanical, "colomos_trees_canopies");

    const addTreePit = (cx, cz, pitW, pitD, foliageCol, height, seed) => {
      const mp = pPit.get(320);
      const ms = pSoil.get(80);
      const mb = pBio.get(1800);

      const hw = pitW * 0.5;
      const hd = pitD * 0.5;
      const curbH = 0.26;
      const curbT = 0.18;

      // Stone tree-pit curb border resting on the 0.16m banqueta
      mp.addBox(cx, 0.16 + curbH * 0.5, cz + hd - curbT * 0.5, pitW, curbH, curbT, colCantera, { groundY: 0.16 });
      mp.addBox(cx, 0.16 + curbH * 0.5, cz - hd + curbT * 0.5, pitW, curbH, curbT, colCantera, { groundY: 0.16 });
      mp.addBox(cx - hw + curbT * 0.5, 0.16 + curbH * 0.5, cz, curbT, curbH, pitD, colCantera, { groundY: 0.16 });
      mp.addBox(cx + hw - curbT * 0.5, 0.16 + curbH * 0.5, cz, curbT, curbH, pitD, colCantera, { groundY: 0.16 });
      // Dark mulch/soil bed
      ms.addBox(cx, 0.20, cz, pitW - curbT * 2, 0.08, pitD - curbT * 2, colSoil, { groundY: 0.16 });

      // Multi-bough sculptural tree strictly inside off-asphalt pit
      mb.addTreeCluster(cx, 0.24, cz, 1, 0.5, height, colTrunk, foliageCol, {
        seed,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.16,
      });
    };

    // North Banqueta tree pits (Z = -14.2, strictly off asphalt)
    const northXs = [-25.0, -9.5, 0.0, 9.5, 25.0];
    northXs.forEach((x, idx) => {
      const col = idx % 3 === 0 ? colJacaranda : idx % 3 === 1 ? colPrimavera : colForest;
      addTreePit(x, -13.6, 2.3, 2.3, col, 6.8 + (idx % 2) * 1.1, 1340 + idx * 17);
    });

    // South Banqueta tree pits (Z = +13.6, strictly off asphalt)
    const southXs = [-25.0, -9.5, 0.0, 9.5, 25.0];
    southXs.forEach((x, idx) => {
      const col = idx % 3 === 0 ? colPrimavera : idx % 3 === 1 ? colForestLight : colJacaranda;
      addTreePit(x, 13.6, 2.3, 2.3, col, 6.6 + (idx % 2) * 1.2, 2340 + idx * 23);
    });

    // Central Bosque Los Colomos Camellon median planters & lush pines/jacarandas (strictly on 0.16m raised median)
    const medXs = [-22.5, -14.5, -6.5, 6.5, 14.5, 22.5];
    medXs.forEach((x, idx) => {
      const col = idx % 3 === 0 ? colForest : idx % 3 === 1 ? colJacaranda : colPrimavera;
      addTreePit(x, 0.0, 3.0, 2.8, col, 8.2 + (idx % 3) * 0.9, 3340 + idx * 31);
    });

    // Outer +Z Av. Patria promenade tree pits (flanking entrance_main cleanly — NEVER blocking X in [-3.5, +3.5]!)
    const outerXs = [-20.5, -11.5, 10.5, 22.5];
    outerXs.forEach((x, idx) => {
      const col = idx % 2 === 0 ? colForestLight : colPrimavera;
      addTreePit(x, 39.2, 2.2, 2.2, col, 6.4 + (idx % 2) * 0.9, 4340 + idx * 19);
    });

    // Low ornamental Colomos agave/shrub borders along median ends
    const ms = pBio.get(1600);
    for (const mx of [-26.2, -18.5, -10.5, 10.5, 18.5, 26.2]) {
      for (const sz of [-1.45, 1.45]) {
        ms.addSphere(mx, 0.42, sz, 0.65, 0.28, 0.52, 5, 8, colForestLight, { groundY: 0.16 });
      }
    }
  });

  // Helper to build a stepped facade building mass with windows, balconies, cornices & arcade
  const buildSteppedBuilding = (pMas, pGlass, pIron, pWood, cfg) => {
    const {
      cx, cz, w, d, h, wallCol, trimCol, ironCol,
      frontSide, stories, hasArcade, hasSideWindows,
    } = cfg;
    const baseY = 0.16;
    const mm = pMas.get(600);
    const mw = pWood.get(300);

    // Main core volume resting cleanly on 0.16m banqueta
    mm.addBox(cx, baseY + h * 0.5, cz, w, h, d, wallCol, { groundY: baseY });

    // Base stone plinth dado band
    mm.addBox(cx, baseY + 0.55, cz, w + 0.18, 1.10, d + 0.18, shadeColor(trimCol, 0.90), { groundY: baseY });

    // Perimeter roofline cornice molding
    mm.addCorniceProfile(cx, baseY + h - 0.58, cz, w, 0.34, null, trimCol, {
      wrapRect: [w + 0.08, d + 0.08],
      height: 0.58,
      groundY: baseY,
    });

    // Floor belt courses
    const floorH = h / stories;
    for (let f = 1; f < stories; f++) {
      const fy = baseY + f * floorH;
      mm.addBox(cx, fy, cz, w + 0.22, 0.18, d + 0.22, shadeColor(trimCol, 1.02), { groundY: baseY });
    }

    // Optional ground-floor Guadalajara colonia arcade fronting the boulevard
    const sgn = frontSide === "+Z" ? 1 : -1;
    const fZ = cz + sgn * (d * 0.5);
    const bZ = cz - sgn * (d * 0.5);

    if (hasArcade) {
      const nBays = Math.max(2, Math.floor((w - 1.2) / 3.4));
      const bayW = (w - 0.6) / nBays;
      const arcH = Math.min(4.2, floorH + 0.2);
      mm.addArcadeRow(cx, baseY, fZ + sgn * 0.65, nBays, bayW, arcH, 0.95, 0.52, trimCol, {
        groundY: baseY,
        segs: 12,
        keystone: true,
        cornice: true,
      });
      // Timber soffit beam under arcade
      mw.addBox(cx, baseY + arcH - 0.22, fZ + sgn * 0.32, w - 0.4, 0.16, 1.1, colParotaDark, { groundY: baseY });
    }

    // Front & back window rows with wrought-iron balconies on upper stories
    const cols = Math.max(2, Math.floor((w - 1.6) / 3.2));
    const stepX = cols === 1 ? 0 : (w - 3.0) / (cols - 1);
    for (let f = 0; f < stories; f++) {
      const wy = baseY + f * floorH + floorH * 0.52;
      const winH = Math.min(2.15, floorH * 0.60);
      const winW = Math.min(1.65, (w / cols) * 0.55);
      for (let c = 0; c < cols; c++) {
        const wx = cols === 1 ? cx : cx - (w - 3.0) * 0.5 + c * stepX;
        if (!(f === 0 && hasArcade)) {
          addWindowBay(pMas, pGlass, pIron, wx, wy, fZ, winW, winH, frontSide, {
            frameCol: trimCol,
            glassCol: colGlass,
            ironCol,
            balcony: f >= 1 && (c + f) % 2 === 0,
            balconyDepth: 0.86,
          });
        }
        // Back facade windows
        addWindowBay(pMas, pGlass, pIron, wx, wy, bZ, winW * 0.92, winH * 0.92, frontSide === "+Z" ? "-Z" : "+Z", {
          frameCol: trimCol,
          glassCol: colGlass,
          ironCol,
          balcony: false,
        });
      }
    }

    // Optional side elevation windows
    if (hasSideWindows) {
      const zCols = Math.max(2, Math.floor((d - 2.0) / 3.8));
      for (let f = 1; f < stories; f++) {
        const wy = baseY + f * floorH + floorH * 0.52;
        for (let k = 0; k < zCols; k++) {
          const wz = cz - (d - 3.6) * 0.5 + (zCols === 1 ? 0 : ((d - 3.6) * k) / (zCols - 1));
          addWindowBayX(pMas, pGlass, pIron, cx - w * 0.5, wy, wz, 1.4, 1.85, "-X", {
            frameCol: trimCol,
            glassCol: colGlass,
            ironCol,
          });
          addWindowBayX(pMas, pGlass, pIron, cx + w * 0.5, wy, wz, 1.4, 1.85, "+X", {
            frameCol: trimCol,
            glassCol: colGlass,
            ironCol,
          });
        }
      }
    }

    // Parota wood vertical sun-louvers accent panel on corner bays
    if (stories >= 3) {
      for (let l = 0; l < 6; l++) {
        const lx = cx + w * 0.5 - 1.2 - l * 0.18;
        mw.addBox(lx, baseY + floorH * 1.5 + (h - floorH * 1.5) * 0.45, fZ + sgn * 0.24, 0.08, (h - floorH * 1.5) * 0.82, 0.20, colParota, { groundY: baseY });
      }
    }
  };

  // North stepped block specs (shared with azoteas)
  const northBlocks = [
    { cx: -21.0, cz: -29.0, w: 15.0, d: 21.0, h: 10.6, stories: 3, wallCol: colLimestone, trimCol: colCantera, hasArcade: true, hasSideWindows: true },
    { cx: -7.5, cz: -28.0, w: 12.0, d: 20.0, h: 15.8, stories: 5, wallCol: shadeColor(colCantera, 1.06), trimCol: colLimestone, hasArcade: true, hasSideWindows: false },
    { cx: 5.5, cz: -29.5, w: 14.0, d: 21.0, h: 12.8, stories: 4, wallCol: colLimestone, trimCol: colCantera, hasArcade: true, hasSideWindows: false },
    { cx: 20.5, cz: -28.5, w: 16.0, d: 20.5, h: 8.4, stories: 2, wallCol: shadeColor(colLimestone, 0.94), trimCol: colCantera, hasArcade: false, hasSideWindows: true },
  ];

  // =========================================================================
  // 5. North_Facade_Block_Stepped
  // =========================================================================
  buildGroupNode("North_Facade_Block_Stepped", (grp) => {
    const pMas = createPrimPool(grp, matMasonry, "north_masonry");
    const pGlass = createPrimPool(grp, matWarmGlass, "north_glass");
    const pIron = createPrimPool(grp, matBronzeIron, "north_iron");
    const pWood = createPrimPool(grp, matTerracottaWood, "north_parota");

    for (const b of northBlocks) {
      buildSteppedBuilding(pMas, pGlass, pIron, pWood, {
        ...b,
        frontSide: "+Z",
        ironCol: colIron,
      });
    }
  });

  // South stepped block specs (leaving central portal volume separate for hollow entrance_main!)
  const southWings = [
    { cx: -20.5, cz: 26.8, w: 15.0, d: 18.4, h: 8.4, stories: 2, wallCol: colLimestone, trimCol: colCantera, hasArcade: true, hasSideWindows: true },
    { cx: 20.5, cz: 26.8, w: 15.0, d: 18.4, h: 11.4, stories: 3, wallCol: shadeColor(colCantera, 1.04), trimCol: colLimestone, hasArcade: true, hasSideWindows: true },
  ];
  // Central South block flanking bays + upper stories (Z in [17.6, 36.0], X in [-13.0, +13.0])
  // Ground floor portal opening at Z=+36.0: X in [-2.1, +2.1] (4.2m wide), Y in [0.16, 4.56] (4.4m high), hollow depth Z: +36.0 -> +29.6 (6.4m deep)

  // =========================================================================
  // 6. South_Facade_Block_Stepped
  // =========================================================================
  buildGroupNode("South_Facade_Block_Stepped", (grp) => {
    const pMas = createPrimPool(grp, matMasonry, "south_masonry");
    const pGlass = createPrimPool(grp, matWarmGlass, "south_glass");
    const pIron = createPrimPool(grp, matBronzeIron, "south_iron");
    const pWood = createPrimPool(grp, matTerracottaWood, "south_parota");

    for (const b of southWings) {
      buildSteppedBuilding(pMas, pGlass, pIron, pWood, {
        ...b,
        frontSide: "-Z",
        ironCol: colIron,
      });
    }

    // Central stepped Providencia tower block (4 stories, h = 14.4m, X in [-13.0, +13.0], Z in [17.6, 36.0])
    // SPLIT on ground floor so entrance_main (X in [-2.1, +2.1], Z in [29.6, 36.0], Y in [0.16, 4.56]) is 100% HOLLOW!
    const baseY = 0.16;
    const mm = pMas.get(1600);
    const mw = pWood.get(400);

    // Rear solid core behind the hollow vestibule (Z in [17.6, 29.6], full height 14.4m)
    mm.addBox(0, baseY + 7.2, 23.6, 26.0, 14.4, 12.0, colLimestone, { groundY: baseY });
    // Left ground-floor wing flanking vestibule (X in [-13.0, -2.1], Z in [29.6, 36.0], Y in [0.16, 4.56])
    mm.addBox(-7.55, baseY + 2.2, 32.8, 10.9, 4.4, 6.4, colLimestone, { groundY: baseY });
    // Right ground-floor wing flanking vestibule (X in [+2.1, +13.0], Z in [29.6, 36.0], Y in [0.16, 4.56])
    mm.addBox(7.55, baseY + 2.2, 32.8, 10.9, 4.4, 6.4, colLimestone, { groundY: baseY });
    // Upper mass spanning over the vestibule (Y in [4.56, 14.56], Z in [29.6, 36.0], X in [-13.0, +13.0])
    mm.addBox(0, baseY + 9.4, 32.8, 26.0, 10.0, 6.4, colLimestone, { groundY: baseY });

    // Base plinth dado (SPLIT around portal opening on +Z!)
    mm.addBox(-7.55, baseY + 0.55, 35.95, 10.9, 1.10, 0.24, shadeColor(colCantera, 0.90), { groundY: baseY });
    mm.addBox(7.55, baseY + 0.55, 35.95, 10.9, 1.10, 0.24, shadeColor(colCantera, 0.90), { groundY: baseY });

    // Perimeter roofline cornice molding
    mm.addCorniceProfile(0, baseY + 14.4 - 0.62, 26.8, 26.0, 0.36, null, colCantera, {
      wrapRect: [26.08, 18.48],
      height: 0.62,
      groundY: baseY,
    });

    // Upper floor belt courses (strictly at Y >= 4.56m so portal stays clear!)
    for (const fy of [4.56, 7.86, 11.16]) {
      mm.addBox(0, fy, 26.8, 26.26, 0.20, 18.66, shadeColor(colCantera, 1.03), { groundY: baseY });
    }

    // Windows & balconies on South central block (+Z frontage & -Z boulevard frontage)
    const upperYs = [6.20, 9.50, 12.80];
    const xCols = [-10.0, -5.0, 0.0, 5.0, 10.0];
    for (let f = 0; f < upperYs.length; f++) {
      for (let c = 0; c < xCols.length; c++) {
        const wx = xCols[c];
        addWindowBay(pMas, pGlass, pIron, wx, upperYs[f], 36.0, 1.72, 2.10, "+Z", {
          frameCol: colCantera,
          glassCol: colGlass,
          ironCol: colIron,
          balcony: (c + f) % 2 === 0,
          balconyDepth: 0.90,
        });
        addWindowBay(pMas, pGlass, pIron, wx, upperYs[f], 17.6, 1.72, 2.10, "-Z", {
          frameCol: colCantera,
          glassCol: colGlass,
          ironCol: colIron,
          balcony: (c + f) % 2 === 1,
          balconyDepth: 0.90,
        });
      }
    }
    // Ground-floor flanking windows on +Z (strictly outside portal X in [-2.1, +2.1])
    for (const wx of [-9.6, -5.2, 5.2, 9.6]) {
      addWindowBay(pMas, pGlass, pIron, wx, baseY + 2.35, 36.0, 2.10, 2.40, "+Z", {
        frameCol: colCantera,
        glassCol: colGlass,
        ironCol: colIron,
        balcony: false,
      });
    }
    // Ground-floor arcade on -Z side facing Av. Patria boulevard
    mm.addArcadeRow(0, baseY, 17.0, 7, 3.6, 4.2, 0.95, 0.52, colCantera, {
      groundY: baseY,
      segs: 12,
      keystone: true,
      cornice: true,
    });
    mw.addBox(0, baseY + 3.98, 17.35, 25.2, 0.16, 1.1, colParotaDark, { groundY: baseY });
  });

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on +Z facade at X=0, Z=+36.0)
  // =========================================================================
  buildGroupNode("entrance_main", (grp) => {
    const pStone = createPrimPool(grp, matMasonry, "portal_cantera_jambs");
    const pWood = createPrimPool(grp, matTerracottaWood, "portal_parota_canopy");
    const pBronze = createPrimPool(grp, matBronzeIron, "portal_bronze_trim");
    const pOled = createPrimPool(grp, matWarmOled, "portal_amber_coves");

    const ms = pStone.get(1600);
    const mw = pWood.get(600);
    const mb = pBronze.get(600);
    const mo = pOled.get(400);

    const baseY = 0.16;
    const portalW = 4.2; // X in [-2.1, +2.1]
    const portalH = 4.4; // Y in [0.16, 4.56]
    const vestDepth = 6.4; // Z from +36.0 back to +29.6

    // Sculpted flanking cantera pilasters (outside X = +-2.1)
    for (const sx of [-1, 1]) {
      const px = sx * (portalW * 0.5 + 0.36);
      ms.addBox(px, baseY + portalH * 0.5, 36.18, 0.72, portalH, 0.62, colCantera, { groundY: baseY });
      // Pilaster pedestal base & capital
      ms.addBox(px, baseY + 0.38, 36.22, 0.92, 0.76, 0.76, shadeColor(colCantera, 0.90), { groundY: baseY });
      ms.addBox(px, baseY + portalH - 0.22, 36.24, 0.94, 0.44, 0.78, shadeColor(colCantera, 1.06), { groundY: baseY });
      // Vertical bronze accent inlay strip
      mb.addBox(sx * (portalW * 0.5 + 0.06), baseY + portalH * 0.5, 36.42, 0.08, portalH - 0.3, 0.12, colBronze, { groundY: baseY });
    }

    // Upper sculpted entablature lintel & keystone (strictly above Y = 4.56m!)
    ms.addBox(0, baseY + portalH + 0.36, 36.22, portalW + 1.8, 0.72, 0.68, colCantera, { groundY: baseY });
    ms.addBox(0, baseY + portalH + 0.28, 36.56, 0.64, 0.90, 0.28, shadeColor(colCantera, 1.08), { groundY: baseY });

    // Projecting architectural parota-and-bronze marquee canopy at Y = 4.65m
    mw.addBox(0, baseY + portalH + 0.16, 37.35, portalW + 2.4, 0.24, 2.7, colParota, { groundY: baseY });
    mb.addBox(0, baseY + portalH + 0.22, 38.68, portalW + 2.52, 0.30, 0.12, colIron, { groundY: baseY });
    // Two warm-amber OLED underside marquee strip lights
    mo.addBox(-1.35, baseY + portalH + 0.02, 37.25, 0.14, 0.06, 2.0, colAmber, { groundY: baseY });
    mo.addBox(1.35, baseY + portalH + 0.02, 37.25, 0.14, 0.06, 2.0, colAmber, { groundY: baseY });
    // Overhead diagonal tension tie rods
    for (const sx of [-1, 1]) {
      mb.addTube([[sx * 2.2, baseY + portalH + 1.25, 36.05], [sx * 2.2, baseY + portalH + 0.28, 38.25]], 0.04, 6, colIron, { groundY: baseY });
    }

    // HOLLOW WALKABLE VESTIBULE INTERIOR (Z: +36.0 -> +29.6, X: -2.1 -> +2.1, Y: 0.16 -> 4.56)
    // Interior travertine floor flush at Y = 0.16
    ms.addBox(0, baseY + 0.02, 32.8, portalW + 0.1, 0.04, vestDepth, shadeColor(colLimestone, 1.04), { groundY: baseY });
    // Recessed parota-wood inner ceiling with warm-amber perimeter coves
    mw.addBox(0, baseY + portalH - 0.08, 32.8, portalW + 0.1, 0.16, vestDepth, colParotaDark, { groundY: baseY });
    for (const sx of [-1, 1]) {
      mo.addBox(sx * (portalW * 0.5 - 0.22), baseY + portalH - 0.20, 32.8, 0.12, 0.06, vestDepth - 0.8, colAmber, { groundY: baseY });
      // Interior paneled side walls
      mw.addBox(sx * (portalW * 0.5 - 0.04), baseY + portalH * 0.45, 32.8, 0.08, portalH * 0.88, vestDepth - 0.1, shadeColor(colParota, 0.92), { groundY: baseY });
      // Horizontal bronze dado rail inside vestibule
      mb.addBox(sx * (portalW * 0.5 - 0.09), baseY + 1.15, 32.8, 0.04, 0.08, vestDepth - 0.2, colBronze, { groundY: baseY });
    }
    // Rear lobby decorative arched recess wall at Z = +29.6
    ms.addBox(0, baseY + portalH * 0.5, 29.62, portalW + 0.1, portalH, 0.14, shadeColor(colCantera, 0.95), { groundY: baseY });
    mb.addBox(0, baseY + 1.35, 29.74, 1.9, 2.7, 0.08, colIron, { groundY: baseY });
    mo.addBox(0, baseY + 3.05, 29.76, 2.2, 0.20, 0.08, colAmber, { groundY: baseY });
  });

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  buildGroupNode("Terracotta_White_Azoteas_Parapets", (grp) => {
    const pAzotea = createPrimPool(grp, matConcrete, "azotea_elastomeric_parapets");
    const pTile = createPrimPool(grp, matTerracottaWood, "azotea_terracotta_teja");
    const pFrame = createPrimPool(grp, matBronzeIron, "azotea_metal_hvac");
    const pGlass = createPrimPool(grp, matWarmGlass, "azotea_skylight_glass");

    const allRoofs = [
      ...northBlocks.map((b) => ({ ...b, y: 0.16 + b.h })),
      { cx: -20.5, cz: 26.8, w: 15.0, d: 18.4, y: 0.16 + 8.4 },
      { cx: 0.0, cz: 26.8, w: 26.0, d: 18.4, y: 0.16 + 14.4 },
      { cx: 20.5, cz: 26.8, w: 15.0, d: 18.4, y: 0.16 + 11.4 },
    ];

    allRoofs.forEach((r, idx) => {
      const ma = pAzotea.get(600);
      const mt = pTile.get(1800);
      const pH = 0.92;
      const pT = 0.32;

      // White elastomeric roof deck
      ma.addBox(r.cx, r.y + 0.06, r.cz, r.w - 0.6, 0.12, r.d - 0.6, colAzoteaWhite, { groundY: r.y });

      // Four perimeter parapets + stone cap copings
      ma.addBox(r.cx, r.y + pH * 0.5, r.cz + r.d * 0.5 - pT * 0.5, r.w, pH, pT, colLimestone, { groundY: r.y });
      ma.addBox(r.cx, r.y + pH * 0.5, r.cz - r.d * 0.5 + pT * 0.5, r.w, pH, pT, colLimestone, { groundY: r.y });
      ma.addBox(r.cx - r.w * 0.5 + pT * 0.5, r.y + pH * 0.5, r.cz, pT, pH, r.d, colLimestone, { groundY: r.y });
      ma.addBox(r.cx + r.w * 0.5 - pT * 0.5, r.y + pH * 0.5, r.cz, pT, pH, r.d, colLimestone, { groundY: r.y });

      ma.addBox(r.cx, r.y + pH + 0.06, r.cz + r.d * 0.5 - pT * 0.5, r.w + 0.18, 0.12, pT + 0.16, colCantera, { groundY: r.y });
      ma.addBox(r.cx, r.y + pH + 0.06, r.cz - r.d * 0.5 + pT * 0.5, r.w + 0.18, 0.12, pT + 0.16, colCantera, { groundY: r.y });
      ma.addBox(r.cx - r.w * 0.5 + pT * 0.5, r.y + pH + 0.06, r.cz, pT + 0.16, 0.12, r.d + 0.18, colCantera, { groundY: r.y });
      ma.addBox(r.cx + r.w * 0.5 - pT * 0.5, r.y + pH + 0.06, r.cz, pT + 0.16, 0.12, r.d + 0.18, colCantera, { groundY: r.y });

      // Terracotta barrel-tile pitched accent pavilion on alternate rooftops
      if (idx % 2 === 0) {
        mt.addPitchedTileRoof(r.cx, r.y + 0.12, r.cz - r.d * 0.22, Math.min(8.5, r.w * 0.58), 1.35, Math.min(6.4, r.d * 0.34), colTerracotta, {
          ridgeAlong: "x",
          tilePitch: 0.42,
          maxCourses: 18,
          overhang: 0.35,
          groundY: r.y,
        });
      }

      // Framed glass skylight
      addSkylight(pFrame, pGlass, r.cx + r.w * 0.18, r.y + 0.12, r.cz + r.d * 0.12, 3.6, 2.8, colIron, colGlass);

      // Solar water heaters
      addSolarHeater(pFrame, pGlass, r.cx - r.w * 0.24, r.y + 0.12, r.cz + r.d * 0.18, 0.0, colIron, colGlass, colAzoteaWhite);

      // Tinaco water tank on pedestal
      addTinacoUnit(pAzotea, pFrame, r.cx - r.w * 0.28, r.y + 0.12, r.cz - r.d * 0.26, colTinaco, colConcrete);

      // Screened HVAC unit
      addScreenedHvac(pFrame, r.cx + r.w * 0.20, r.y + 0.12, r.cz - r.d * 0.22, 3.2, 1.35, 2.2, colCantera, colAsphalt);
    });
  });

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  // =========================================================================
  buildGroupNode("Streetlamps_Bollards_Signage", (grp) => {
    const pMetal = createPrimPool(grp, matBronzeIron, "streetlamp_bronze_iron");
    const pWood = createPrimPool(grp, matTerracottaWood, "bench_parota_wood");
    const pSign = createPrimPool(grp, matForestSign, "colomos_green_signage");
    const pOled = createPrimPool(grp, matWarmOled, "streetlamp_amber_globes");

    const addStreetlamp = (cx, cz, doubleArm = true, yaw = 0) => {
      const mm = pMetal.get(520);
      const mo = pOled.get(280);
      const y0 = 0.16;
      const h = 5.6;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

      // Sculpted cast-iron stepped base & tapered column
      mm.addLathe(
        cx,
        y0,
        cz,
        [
          [0.24, 0.0],
          [0.22, 0.35],
          [0.16, 0.48],
          [0.14, 1.10],
          [0.10, 1.25],
          [0.075, h],
        ],
        10,
        colIron,
        { groundY: y0 }
      );

      // Curved bracket arms + warm-amber OLED globes
      const dirs = doubleArm ? [-1, 1] : [1];
      for (const d of dirs) {
        const arm = [
          xf(0, h - 0.55, 0),
          xf(d * 0.45, h - 0.15, 0),
          xf(d * 0.95, h - 0.05, 0),
          xf(d * 1.18, h - 0.25, 0),
        ];
        mm.addTube(arm, 0.036, 6, colBronze, { groundY: y0 });
        const gp = xf(d * 1.18, h - 0.48, 0);
        mo.addSphere(gp[0], gp[1], gp[2], 0.20, 0.22, 0.20, 6, 10, colAmber, { groundY: y0 });
        mm.addCylinder(gp[0], gp[1] + 0.18, gp[2], 0.22, 0.06, 0.14, 10, colIron, { groundY: y0 });
      }
      // Top decorative finial
      mm.addSphere(cx, y0 + h + 0.10, cz, 0.10, 0.16, 0.10, 6, 8, colBronze, { groundY: y0 });
    };

    // Boulevard median double-arm streetlamps
    for (const x of [-25.5, -10.5, 10.5, 25.5]) {
      addStreetlamp(x, 0.0, true, Math.PI * 0.5);
    }
    // North & South banqueta pedestrian lamps
    for (const x of [-17.5, -4.5, 4.5, 17.5]) {
      addStreetlamp(x, -12.4, false, Math.PI * 0.5);
      addStreetlamp(x, 12.4, false, -Math.PI * 0.5);
    }
    // Outer +Z frontage streetlamps flanking entrance_main
    for (const x of [-16.0, -5.8, 5.8, 16.0]) {
      addStreetlamp(x, 40.8, false, -Math.PI * 0.5);
    }

    // Cast-iron & bronze bollards protecting corners and entrance_main apron
    const addBollard = (cx, cz) => {
      const mm = pMetal.get(160);
      mm.addLathe(
        cx,
        0.16,
        cz,
        [
          [0.11, 0.0],
          [0.10, 0.14],
          [0.085, 0.78],
          [0.105, 0.84],
          [0.075, 0.90],
          [0.0, 0.93],
        ],
        8,
        colIron,
        { groundY: 0.16 }
      );
      pOled.get(60).addRing(cx, 0.88, cz, 0.082, 0.094, 0.04, 8, colAmber, { groundY: 0.16 });
    };

    for (const cx of [-28.2, -27.0, 27.0, 28.2]) {
      addBollard(cx, -12.2);
      addBollard(cx, 12.2);
      addBollard(cx, 41.2);
    }
    // Flanking bollards along entrance_main promenade (strictly outside X in [-2.6, +2.6])
    for (const bx of [-4.2, -3.0, 3.0, 4.2]) {
      addBollard(bx, 41.0);
    }

    // Parota wood & bronze street benches
    const addBench = (cx, cz, yaw = 0) => {
      const mw = pWood.get(180);
      const mm = pMetal.get(200);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * c + lz * s, 0.16 + ly, cz - lx * s + lz * c];

      // Legs
      for (const lx of [-0.82, 0.82]) {
        const lp = xf(lx, 0.22, 0);
        mm.addBox(lp[0], lp[1], lp[2], 0.09, 0.44, 0.56, colIron, { yaw, groundY: 0.16 });
        const bp = xf(lx, 0.62, -0.24);
        mm.addBox(bp[0], bp[1], bp[2], 0.08, 0.44, 0.08, colIron, { yaw, groundY: 0.16 });
      }
      // Seat slats
      for (let k = -1; k <= 1; k++) {
        const sp = xf(0, 0.46, k * 0.16);
        mw.addBox(sp[0], sp[1], sp[2], 1.92, 0.055, 0.12, colParota, { yaw, groundY: 0.16 });
      }
      // Backrest slats
      for (const ly of [0.64, 0.80]) {
        const bp = xf(0, ly, -0.22);
        mw.addBox(bp[0], bp[1], bp[2], 1.92, 0.11, 0.05, colParota, { yaw, groundY: 0.16 });
      }
    };

    for (const bx of [-14.0, -5.0, 5.0, 14.0]) {
      addBench(bx, -15.4, 0);
      addBench(bx, 15.4, Math.PI);
    }
    for (const bx of [-14.5, 14.5]) {
      addBench(bx, 38.4, 0);
    }

    // Bosque Los Colomos forest-green (#2D6A4F) wayfinding monolith totems & street name blades
    const addTotem = (cx, cz, yaw = 0) => {
      const ms = pSign.get(220);
      const mm = pMetal.get(160);
      const mo = pOled.get(120);
      mm.addBox(cx, 0.28, cz, 0.96, 0.24, 0.42, colIron, { yaw, groundY: 0.16 });
      ms.addBox(cx, 1.56, cz, 0.82, 2.32, 0.28, colForest, { yaw, groundY: 0.16 });
      // Warm amber illuminated header cap & directional divider
      mo.addBox(cx, 2.52, cz, 0.86, 0.12, 0.31, colAmber, { yaw, groundY: 0.16 });
      mm.addBox(cx, 2.74, cz, 0.88, 0.08, 0.34, colBronze, { yaw, groundY: 0.16 });
    };

    addTotem(-22.0, -15.2, 0);
    addTotem(22.0, 15.2, Math.PI);
    addTotem(-6.8, 38.0, 0);
    addTotem(6.8, 38.0, 0);

    // Street-corner signpost for Av. Patria y Acueducto
    for (const [sx, sz] of [[-28.8, -12.6], [28.8, 12.6]]) {
      const mm = pMetal.get(140);
      const ms = pSign.get(120);
      mm.addCylinder(sx, 0.16, sz, 0.055, 0.045, 3.2, 8, colIron, { groundY: 0.16 });
      ms.addBox(sx + 0.42, 3.05, sz, 0.95, 0.24, 0.06, colForest, { groundY: 0.16 });
      ms.addBox(sx, 2.76, sz + 0.42, 0.06, 0.24, 0.95, colForest, { groundY: 0.16 });
    }
  });

  // Strict Root node: exactly one root, no mesh, contains every required part + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const orderedChildNames = [
    ...entry.requiredParts.filter((p) => p !== rootName),
    ...(entry.requiredParts.includes("entrance_main") ? [] : ["entrance_main"]),
  ];
  const childNodeIndices = orderedChildNames.map((n) => {
    const idx = nodeMap.get(n);
    if (idx === undefined) throw new Error(`Missing built node for part: ${n}`);
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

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
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...orderedChildNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 36,
        widthM: 4.2,
        heightM: 4.4,
        hollowDepthM: 6.4,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.id}: ${stats.triangles} tris, ${stats.kb} KB, nodes=${stats.nodes}, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`);
}

buildC134();
