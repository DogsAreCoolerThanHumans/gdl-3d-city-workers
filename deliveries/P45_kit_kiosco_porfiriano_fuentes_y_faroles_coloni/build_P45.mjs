#!/usr/bin/env node
/**
 * Wave-8 Props Kitbash Shard Builder: P45
 * Kit Kiosco Porfiriano Fuentes y Faroles Coloniales (Guadalajara)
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
const SHARD_ID = "P45";
const BUILDER_NAME = "build_P45.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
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

function catenaryPoints(p0, p1, sag, segs = 12) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = p0[0] + (p1[0] - p0[0]) * t;
    const z = p0[2] + (p1[2] - p0[2]) * t;
    const yBase = p0[1] + (p1[1] - p0[1]) * t;
    const y = yBase - sag * 4 * t * (1 - t);
    pts.push([x, y, z]);
  }
  return pts;
}

function addTaperedSlab(mb, p0, p1, width, height, rgba, opts = {}) {
  const dx = p1[0] - p0[0];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dz);
  if (len < 1e-5) return;
  const cx = (p0[0] + p1[0]) * 0.5;
  const cy = (p0[1] + p1[1]) * 0.5;
  const cz = (p0[2] + p1[2]) * 0.5;
  const yaw = Math.atan2(-dz, dx);
  mb.addBox(cx, cy, cz, len, height, width, rgba, { ...opts, yaw });
}

function addScrollArm(poolIron, x0, y0, z0, dirX, dirZ, reach, rise, radius, rgba) {
  const len = Math.hypot(dirX, dirZ) || 1;
  const ux = dirX / len;
  const uz = dirZ / len;
  const pts = [];
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const s = Math.sin(t * Math.PI * 1.15);
    const r = reach * (t + 0.08 * Math.sin(t * TAU));
    const y = y0 + rise * (t * 0.68 + 0.32 * s) - 0.14 * Math.sin(t * Math.PI);
    pts.push([x0 + ux * r, y, z0 + uz * r]);
  }
  poolIron.get(pts.length * 10).addTube(pts, radius, 8, rgba, { groundY: 0.0 });

  // Lower S-scroll brace
  const bracePts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const r = reach * 0.72 * t;
    const y = y0 - rise * 0.45 * (1 - t) + 0.12 * Math.sin(t * TAU);
    bracePts.push([x0 + ux * r, y, z0 + uz * r]);
  }
  poolIron.get(bracePts.length * 10).addTube(bracePts, radius * 0.72, 6, shadeColor(rgba, 0.92), { groundY: 0.0 });
}

function addColonialLanternHead(poolIron, poolGlow, poolBrass, cx, y0, cz, scale = 1.0, cIron, cBrass, cGlow) {
  const h = 0.66 * scale;
  const rBot = 0.11 * scale;
  const rMid = 0.21 * scale;
  const rTop = 0.25 * scale;

  // Base collar
  poolBrass.get(220).addLathe(cx, y0, cz, [
    [0.02 * scale, 0.0],
    [rBot * 0.9, 0.0],
    [rBot * 1.15, 0.05 * scale],
    [rBot * 0.78, 0.10 * scale],
    [rBot, 0.14 * scale],
  ], 10, cBrass, { groundY: 0.0 });

  // Warm glowing amber inner globe
  poolGlow.get(260).addSphere(
    cx,
    y0 + 0.34 * scale,
    cz,
    rMid * 0.68,
    0.19 * scale,
    rMid * 0.68,
    8,
    12,
    cGlow,
    { groundY: 0.0, aoStrength: 0.10 }
  );

  // Hexagonal iron corner struts
  const mbIron = poolIron.get(400);
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    mbIron.addTube([
      [cx + rBot * ca, y0 + 0.12 * scale, cz + rBot * sa],
      [cx + rMid * ca, y0 + 0.48 * scale, cz + rMid * sa],
      [cx + rTop * ca, y0 + 0.52 * scale, cz + rTop * sa],
    ], 0.013 * scale, 5, cIron, { groundY: 0.0 });
  }

  // Lower & upper hexagonal trim rings
  mbIron.addRing(cx, y0 + 0.11 * scale, cz, rBot * 0.82, rBot * 1.06, 0.025 * scale, 6, cIron, { groundY: 0.0 });
  mbIron.addRing(cx, y0 + 0.48 * scale, cz, rMid * 0.84, rTop * 1.06, 0.032 * scale, 6, cIron, { groundY: 0.0 });

  // Stepped colonial lantern cap & finial
  mbIron.addLathe(cx, y0 + 0.51 * scale, cz, [
    [rTop * 1.12, 0.0],
    [rTop * 1.12, 0.03 * scale],
    [rTop * 0.72, 0.12 * scale],
    [rTop * 0.34, 0.17 * scale],
    [rTop * 0.22, 0.22 * scale],
    [rTop * 0.30, 0.25 * scale],
    [0.04 * scale, h - 0.51 * scale + 0.14 * scale],
    [0.01 * scale, h - 0.51 * scale + 0.24 * scale],
  ], 6, shadeColor(cIron, 1.08), { groundY: 0.0 });
}

function addColonialLampPost(poolIron, poolGlow, poolBrass, cx, y0, cz, variant, cIron, cBrass, cGlow) {
  const isTriple = variant === "triple";
  const isDouble = variant === "double";
  const postH = isTriple ? 4.35 : isDouble ? 3.85 : 2.85;

  // Ornate lathed cast-iron pedestal base
  const baseProf = [
    [0.34, 0.0],
    [0.34, 0.10],
    [0.28, 0.16],
    [0.26, 0.32],
    [0.20, 0.44],
    [0.18, 0.82],
    [0.23, 0.90],
    [0.15, 0.98],
    [0.12, 1.18],
    [0.16, 1.24],
    [0.095, 1.32],
  ];
  poolIron.get(520).addLathe(cx, y0, cz, baseProf, 12, cIron, { groundY: 0.0 });

  // Fluted main shaft
  poolIron.get(460).addCylinder(
    cx,
    y0 + 1.30,
    cz,
    0.092,
    0.060,
    postH - 1.30,
    16,
    shadeColor(cIron, 1.04),
    { flutes: 8, fluteDepth: 0.09, rings: 3, groundY: 0.0 }
  );

  // Brass collar bands along shaft
  for (const frac of [0.42, 0.72, 0.95]) {
    const ry = y0 + postH * frac;
    const rr = 0.088 - frac * 0.024;
    poolBrass.get(160).addRing(cx, ry, cz, rr * 0.86, rr * 1.28, 0.045, 12, cBrass, { groundY: 0.0 });
  }

  // Capital crown
  poolIron.get(220).addLathe(cx, y0 + postH - 0.14, cz, [
    [0.065, 0.0],
    [0.14, 0.08],
    [0.15, 0.14],
    [0.10, 0.22],
    [0.06, 0.30],
  ], 12, cIron, { groundY: 0.0 });

  if (variant === "single") {
    addColonialLanternHead(poolIron, poolGlow, poolBrass, cx, y0 + postH + 0.10, cz, 1.08, cIron, cBrass, cGlow);
  } else {
    const arms = isTriple ? 3 : 2;
    const armReach = isTriple ? 0.72 : 0.64;
    const armRise = isTriple ? 0.42 : 0.38;
    for (let i = 0; i < arms; i++) {
      const ang = (TAU * i) / arms + (isDouble ? 0 : Math.PI * 0.5);
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      addScrollArm(poolIron, cx, y0 + postH - 0.12, cz, dx, dz, armReach, armRise, 0.028, cIron);
      addColonialLanternHead(
        poolIron,
        poolGlow,
        poolBrass,
        cx + dx * armReach,
        y0 + postH - 0.12 + armRise * 0.68,
        cz + dz * armReach,
        isTriple ? 0.92 : 0.96,
        cIron,
        cBrass,
        cGlow
      );
    }
    if (isTriple) {
      addColonialLanternHead(poolIron, poolGlow, poolBrass, cx, y0 + postH + 0.14, cz, 1.02, cIron, cBrass, cGlow);
    }
  }
}

function addPorfirianBench(poolIron, poolWood, poolBrass, cx, y0, cz, yaw, cIron, cWood, cBrass) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    y0 + ly,
    cz - lx * sy + lz * cy,
  ];
  const length = 2.05;
  const sideXs = [-0.88, 0.0, 0.88];

  // Three cast-iron curved bench leg frames
  for (let li = 0; li < sideXs.length; li++) {
    const lx = sideXs[li];
    const isEnd = li !== 1;
    const mbI = poolIron.get(380);
    // Front leg
    mbI.addTube([
      xform(lx, 0.0, 0.25),
      xform(lx, 0.18, 0.22),
      xform(lx, 0.42, 0.24),
      ...(isEnd ? [xform(lx, 0.62, 0.20), xform(lx, 0.66, -0.02), xform(lx, 0.62, -0.22)] : []),
    ], isEnd ? 0.026 : 0.022, 7, cIron, { groundY: 0.0 });
    // Rear leg + backrest spine
    mbI.addTube([
      xform(lx, 0.0, -0.25),
      xform(lx, 0.22, -0.19),
      xform(lx, 0.42, -0.22),
      xform(lx, 0.68, -0.28),
      xform(lx, 0.88, -0.32),
    ], isEnd ? 0.026 : 0.022, 7, cIron, { groundY: 0.0 });
    // Seat support rail
    mbI.addTube([
      xform(lx, 0.42, 0.26),
      xform(lx, 0.41, 0.0),
      xform(lx, 0.42, -0.22),
    ], 0.022, 6, cIron, { groundY: 0.0 });
    // Decorative leg scroll hoop
    if (isEnd) {
      mbI.addTube([
        xform(lx, 0.14, 0.16),
        xform(lx, 0.26, 0.0),
        xform(lx, 0.14, -0.14),
      ], 0.016, 6, shadeColor(cIron, 1.12), { groundY: 0.0 });
      const footF = xform(lx, 0.025, 0.25);
      const footB = xform(lx, 0.025, -0.25);
      mbI.addBox(footF[0], footF[1], footF[2], 0.07, 0.05, 0.09, cIron, { yaw, groundY: 0.0 });
      mbI.addBox(footB[0], footB[1], footB[2], 0.07, 0.05, 0.09, cIron, { yaw, groundY: 0.0 });
    }
  }

  // Under-seat iron cross-tie
  const tie = xform(0, 0.22, 0.0);
  poolIron.get(80).addBox(tie[0], tie[1], tie[2], 1.78, 0.032, 0.032, cIron, { yaw, groundY: 0.0 });

  // Seat timber slats
  const seatCount = 6;
  for (let i = 0; i < seatCount; i++) {
    const t = i / (seatCount - 1);
    const lz = -0.19 + t * 0.44;
    const ly = 0.435 + (i === 5 ? -0.01 : 0.01 * Math.sin(t * Math.PI));
    const p = xform(0, ly, lz);
    poolWood.get(60).addBox(p[0], p[1], p[2], length, 0.032, 0.062, shadeColor(cWood, 0.90 + 0.14 * (i % 2)), {
      yaw,
      groundY: 0.0,
    });
    // Brass carriage bolts
    for (const bx of sideXs) {
      const bp = xform(bx, ly + 0.018, lz);
      poolBrass.get(28).addBox(bp[0], bp[1], bp[2], 0.018, 0.01, 0.018, cBrass, { yaw, groundY: 0.0 });
    }
  }

  // Backrest timber slats
  const backCount = 4;
  for (let i = 0; i < backCount; i++) {
    const t = i / (backCount - 1);
    const ly = 0.56 + t * 0.30;
    const lz = -0.24 - t * 0.08;
    const p = xform(0, ly, lz);
    poolWood.get(60).addBox(p[0], p[1], p[2], length, 0.068, 0.028, shadeColor(cWood, 0.92 + 0.12 * (i % 2)), {
      yaw,
      groundY: 0.0,
    });
  }
}

function addClassicalUrn(poolStone, poolGreen, poolTerra, cx, y0, cz, scale, cCantera, cGreen, cTerra) {
  // Square stone plinth pedestal
  poolStone.get(120).addBox(cx, y0 + 0.18 * scale, cz, 0.88 * scale, 0.36 * scale, 0.88 * scale, shadeColor(cCantera, 0.90), { groundY: 0.0 });
  poolStone.get(120).addBox(cx, y0 + 0.40 * scale, cz, 0.96 * scale, 0.09 * scale, 0.96 * scale, shadeColor(cCantera, 1.04), { groundY: 0.0 });

  // Lathed terracotta/cantera amphora urn
  const urnProf = [
    [0.02 * scale, 0.0],
    [0.28 * scale, 0.0],
    [0.30 * scale, 0.07 * scale],
    [0.14 * scale, 0.16 * scale],
    [0.12 * scale, 0.30 * scale],
    [0.22 * scale, 0.42 * scale],
    [0.42 * scale, 0.62 * scale],
    [0.44 * scale, 0.78 * scale],
    [0.38 * scale, 0.90 * scale],
    [0.46 * scale, 0.98 * scale],
    [0.40 * scale, 1.02 * scale],
    [0.34 * scale, 0.88 * scale],
  ];
  poolTerra.get(520).addLathe(cx, y0 + 0.44 * scale, cz, urnProf, 16, cTerra, { groundY: 0.0 });

  // Sculpted agave / boxwood foliage crown inside urn
  const foliageY = y0 + 1.38 * scale;
  poolGreen.get(340).addSphere(cx, foliageY + 0.18 * scale, cz, 0.36 * scale, 0.28 * scale, 0.36 * scale, 7, 10, cGreen, { groundY: 0.0 });
  const leafCount = 12;
  for (let i = 0; i < leafCount; i++) {
    const a = (TAU * i) / leafCount;
    const tilt = i % 2 === 0 ? 0.56 : 0.34;
    const rOut = 0.56 * scale * (0.8 + 0.3 * (i % 2));
    const hOut = 0.62 * scale * (1.0 - tilt * 0.45);
    const mbG = poolGreen.get(160);
    mbG.addTube([
      [cx + Math.cos(a) * 0.08 * scale, foliageY, cz + Math.sin(a) * 0.08 * scale],
      [cx + Math.cos(a) * rOut * 0.58, foliageY + hOut * 0.68, cz + Math.sin(a) * rOut * 0.58],
      [cx + Math.cos(a) * rOut, foliageY + hOut, cz + Math.sin(a) * rOut],
    ], 0.055 * scale, 5, shadeColor(cGreen, 0.88 + 0.22 * (i % 2)), { groundY: 0.0 });
  }
}

function buildP45() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("P45_Kit_Kiosco_Porfiriano_Fuentes_Faroles");

  // Strict Zero-Blue OLED Guadalajara palette
  const cCream = hexToLinear("#DFC5A2");
  const cOchre = hexToLinear("#C9A173");
  const cTerra = hexToLinear("#8E4B32");
  const cIron = hexToLinear("#3A3632");
  const cGreen = hexToLinear("#2D6A4F");
  const cAmber = hexToLinear("#FFB74D");
  const cAccent = hexToLinear("#D8914E");
  const cConcrete = shadeColor(cCream, 0.78);
  const cWood = shadeColor(cTerra, 0.84);
  const cWater = shadeColor(cGreen, 0.72);

  // PBR Materials
  const matCantera = scene.addMaterial("Cantera_Crema_Porfiriana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matTerra = scene.addMaterial("Terracota_Y_Madera_Colonial", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.70,
  });
  const matIron = scene.addMaterial("Hierro_Forjado_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.38,
  });
  const matVerdigris = scene.addMaterial("Bronce_Verde_Y_Follaje", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.32,
    roughnessFactor: 0.56,
  });
  const matBrass = scene.addMaterial("Bronce_Dorado_Porfiriano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.28,
  });
  const matAmberGlow = scene.addMaterial("Farol_Ambar_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.62, 0.18],
  });
  const matWater = scene.addMaterial("Agua_Mineral_Verde_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.14,
  });

  // Create one mesh group for every NON-root requiredPart
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partNames = entry.requiredParts.filter((p) => p !== rootName);
  const groups = {};
  for (const pn of partNames) {
    groups[pn] = scene.createMeshGroup(pn);
  }

  // Helper to get pooled primitives per module
  const pools = (pn) => ({
    stone: createPrimPool(groups[pn], matCantera, `${pn}_stone`),
    terra: createPrimPool(groups[pn], matTerra, `${pn}_terra`),
    iron: createPrimPool(groups[pn], matIron, `${pn}_iron`),
    green: createPrimPool(groups[pn], matVerdigris, `${pn}_green`),
    brass: createPrimPool(groups[pn], matBrass, `${pn}_brass`),
    glow: createPrimPool(groups[pn], matAmberGlow, `${pn}_glow`),
    water: createPrimPool(groups[pn], matWater, `${pn}_water`),
  });

  const pA = pools("Module_A_Primary_Asset");
  const pB = pools("Module_B_Corner_Or_Variant");
  const pC = pools("Module_C_Secondary_Fixture");
  const pD = pools("Module_D_Canopy_Or_Cover");
  const pE = pools("Module_E_Signage_Or_Details");
  const pF = pools("Module_F_Curb_Or_Base_Plinth");
  const pG = pools("Module_G_Accent_Hardware");

  // Layout anchors on 20m x 20m grid ([-10, 10] in X & Z)
  const KX = -3.1, KZ = -2.4; // Kiosco Porfiriano center
  const FX = 5.4, FZ = -2.4;  // Fuente Colonial center

  // =========================================================================
  // 1) Module_F_Curb_Or_Base_Plinth (Y = 0.0000 base concrete/cantera curbs)
  // =========================================================================
  // Raised 0.16m modular plaza pads cleanly grounded at Y = 0.0
  // Main outer curb perimeter frame (exact 19.6m x 19.6m footprint)
  pF.stone.get(400).addBox(0, 0.08, -9.65, 19.6, 0.16, 0.30, cConcrete, { groundY: 0.0 });
  pF.stone.get(400).addBox(0, 0.08, 9.65, 19.6, 0.16, 0.30, cConcrete, { groundY: 0.0 });
  pF.stone.get(400).addBox(-9.65, 0.08, 0, 0.30, 0.16, 19.0, cConcrete, { groundY: 0.0 });
  pF.stone.get(400).addBox(9.65, 0.08, 0, 0.30, 0.16, 19.0, cConcrete, { groundY: 0.0 });

  // Reference tile deck pads (0.16m raised banqueta level)
  // Back-left Kiosco terrace pad
  pF.stone.get(180).addCylinder(KX, 0.0, KZ, 5.15, 5.05, 0.16, 8, cConcrete, { phase: Math.PI / 8, groundY: 0.0 });
  pF.terra.get(180).addRing(KX, 0.0, KZ, 5.02, 5.26, 0.16, 8, shadeColor(cOchre, 0.90), { phase: Math.PI / 8, groundY: 0.0 });

  // Back-right Fuente terrace pad
  pF.stone.get(180).addCylinder(FX, 0.0, FZ, 3.85, 3.76, 0.16, 8, cConcrete, { phase: Math.PI / 8, groundY: 0.0 });
  pF.terra.get(180).addRing(FX, 0.0, FZ, 3.72, 3.96, 0.16, 8, shadeColor(cOchre, 0.92), { phase: Math.PI / 8, groundY: 0.0 });

  // Front streetscape kit display apron (Z = 3.2 to 9.4)
  pF.stone.get(120).addBox(0, 0.08, 6.2, 18.8, 0.16, 5.8, shadeColor(cConcrete, 0.96), { groundY: 0.0 });

  // Raised curb edge trim bands in warm ochre/cantera along apron front & back
  pF.stone.get(120).addBox(0, 0.085, 9.18, 18.8, 0.17, 0.22, cOchre, { groundY: 0.0 });
  pF.stone.get(120).addBox(0, 0.085, 3.22, 18.8, 0.17, 0.22, cOchre, { groundY: 0.0 });

  // Yellow/amber tactile curb warning strips at front corners
  for (const sx of [-7.8, 7.8]) {
    for (let ti = 0; ti < 6; ti++) {
      const tx = sx + (ti - 2.5) * 0.24;
      pF.terra.get(40).addBox(tx, 0.168, 9.02, 0.16, 0.016, 0.34, cAccent, { groundY: 0.0 });
    }
  }

  // Subtle plaza paving grid joints across the front display strip
  for (let gx = -8; gx <= 8; gx += 2) {
    pF.terra.get(40).addBox(gx, 0.162, 6.2, 0.04, 0.008, 5.6, shadeColor(cCream, 0.70), { groundY: 0.0 });
  }
  for (let gz = 4.2; gz <= 8.2; gz += 2.0) {
    pF.terra.get(40).addBox(0, 0.162, gz, 18.4, 0.008, 0.04, shadeColor(cCream, 0.70), { groundY: 0.0 });
  }

  // Display plinth pads for faroles, benches, canopy, and corner markers
  const lampCoords = [
    [-4.2, 4.4, "triple"],
    [-0.2, 4.4, "double"],
    [3.4, 4.4, "single"],
  ];
  for (const [lx, lz] of lampCoords) {
    pF.stone.get(120).addCylinder(lx, 0.0, lz, 0.62, 0.56, 0.22, 8, shadeColor(cCream, 0.94), { groundY: 0.0 });
  }

  // Canopy base curb plinth pad (front-left)
  pF.stone.get(120).addBox(-6.9, 0.08, 6.2, 4.2, 0.16, 3.8, shadeColor(cCream, 0.90), { groundY: 0.0 });

  // Corner obelisk plinth bases (back corners)
  for (const [ox, oz] of [[-8.4, -8.2], [8.4, -8.2]]) {
    pF.stone.get(120).addBox(ox, 0.09, oz, 1.35, 0.18, 1.35, cConcrete, { groundY: 0.0 });
  }

  // Connecting stepped walkway slabs between Kiosco & Fuente
  pF.stone.get(80).addBox(1.4, 0.08, -2.4, 3.2, 0.16, 2.2, shadeColor(cCream, 0.88), { groundY: 0.0 });
  pF.stone.get(80).addBox(KX, 0.08, 2.2, 2.4, 0.16, 2.2, shadeColor(cCream, 0.88), { groundY: 0.0 });
  pF.stone.get(80).addBox(FX, 0.08, 1.8, 2.2, 0.16, 2.4, shadeColor(cCream, 0.88), { groundY: 0.0 });

  // =========================================================================
  // 2) Module_A_Primary_Asset (Kiosco Porfiriano octagonal podium & columns)
  // =========================================================================
  const kioscoFloorY = 1.12;
  const colTopY = 4.26;
  const kioscoR = 3.55;
  const stairBays = new Set([0, 2, 4, 6]); // +X, +Z, -X, -Z cardinal stair approaches

  // Stepped octagonal podium
  pA.stone.get(600).addLathe(KX, 0.16, KZ, [
    [4.42, 0.0],
    [4.42, 0.18],
    [4.12, 0.22],
    [4.04, 0.42],
    [3.88, 0.48],
    [3.86, 0.82],
    [4.04, 0.88],
    [4.04, 0.96],
    [3.82, 0.96],
  ], 8, cCream, { phase: Math.PI / 8, groundY: 0.0 });

  // Podium top floor slab & inlaid geometric rosette tiles
  pA.stone.get(200).addCylinder(KX, 0.96, KZ, 3.84, 3.84, 0.16, 8, shadeColor(cCream, 1.02), { phase: Math.PI / 8, groundY: 0.0 });
  pA.terra.get(160).addCylinder(KX, 1.122, KZ, 2.45, 2.45, 0.015, 8, cOchre, { phase: Math.PI / 8, groundY: 0.0 });
  pA.terra.get(160).addCylinder(KX, 1.132, KZ, 1.45, 1.45, 0.015, 8, cTerra, { phase: Math.PI / 8, groundY: 0.0 });
  pA.stone.get(160).addCylinder(KX, 1.142, KZ, 0.72, 0.72, 0.015, 16, cCream, { groundY: 0.0 });

  // Radial tile bands in floor
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    const tx = KX + Math.cos(a) * 1.9;
    const tz = KZ + Math.sin(a) * 1.9;
    pA.stone.get(40).addBox(tx, 1.132, tz, 1.5, 0.012, 0.14, shadeColor(cCream, 1.04), { yaw: -a, groundY: 0.0 });
  }

  // Lower podium recessed terracotta panels & arched ventilation grilles
  for (let i = 0; i < 8; i++) {
    const midA = (TAU * (i + 0.5)) / 8;
    const rFace = 3.74;
    const px = KX + Math.cos(midA) * rFace;
    const pz = KZ + Math.sin(midA) * rFace;
    pA.terra.get(60).addBox(px, 0.62, pz, 0.08, 0.42, 1.48, shadeColor(cTerra, 0.94), { yaw: -midA, groundY: 0.0 });
    // Arched bronze vent grille on non-stair sides
    if (!stairBays.has(i)) {
      const gx = KX + Math.cos(midA) * (rFace + 0.04);
      const gz = KZ + Math.sin(midA) * (rFace + 0.04);
      for (let bi = -2; bi <= 2; bi++) {
        const ox = -Math.sin(midA) * (bi * 0.16);
        const oz = Math.cos(midA) * (bi * 0.16);
        pA.iron.get(40).addCylinder(gx + ox, 0.44, gz + oz, 0.018, 0.018, 0.34, 6, cIron, { groundY: 0.0 });
      }
    }
  }

  // 4 cardinal stone stair flights leading up to the Kiosco podium
  for (let si = 0; si < 4; si++) {
    const a = (Math.PI * 0.5) * si;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const stepCount = 5;
    for (let st = 0; st < stepCount; st++) {
      const frac = st / stepCount;
      const dist = 4.65 - st * 0.24;
      const sh = (st + 1) * (0.96 / stepCount);
      const sx = KX + ca * dist;
      const sz = KZ + sa * dist;
      pA.stone.get(60).addBox(sx, 0.16 + sh * 0.5, sz, 0.32, sh, 1.92 - st * 0.04, shadeColor(cOchre, 0.92 + frac * 0.12), {
        yaw: -a,
        groundY: 0.0,
      });
    }
    // Flanking carved stair cheek walls
    for (const side of [-1, 1]) {
      const nx = -sa * side * 1.08;
      const nz = ca * side * 1.08;
      pA.stone.get(60).addBox(KX + ca * 4.22 + nx, 0.58, KZ + sa * 4.22 + nz, 1.15, 0.84, 0.26, cCream, {
        yaw: -a,
        groundY: 0.0,
      });
      pA.stone.get(60).addBox(KX + ca * 4.74 + nx, 0.52, KZ + sa * 4.74 + nz, 0.36, 0.72, 0.34, shadeColor(cCream, 1.04), {
        yaw: -a,
        groundY: 0.0,
      });
    }
  }

  // 8 Fluted Porfirian Cast-Iron Columns on Stone Pedestals
  const colPositions = [];
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + Math.PI / 8;
    const cx = KX + Math.cos(a) * kioscoR;
    const cz = KZ + Math.sin(a) * kioscoR;
    colPositions.push([cx, cz, a]);

    // Square cantera plinth pedestal
    pA.stone.get(60).addBox(cx, kioscoFloorY + 0.18, cz, 0.54, 0.36, 0.54, cCream, { yaw: -a, groundY: 0.0 });
    pA.stone.get(60).addBox(cx, kioscoFloorY + 0.38, cz, 0.62, 0.08, 0.62, shadeColor(cOchre, 1.05), { yaw: -a, groundY: 0.0 });

    // Turned cast-iron column base
    pA.iron.get(320).addLathe(cx, kioscoFloorY + 0.42, cz, [
      [0.24, 0.0],
      [0.24, 0.06],
      [0.18, 0.12],
      [0.20, 0.20],
      [0.15, 0.30],
      [0.16, 0.36],
      [0.13, 0.42],
    ], 12, cIron, { groundY: 0.0 });

    // Fluted column shaft (entasis)
    pA.iron.get(520).addCylinder(
      cx,
      kioscoFloorY + 0.82,
      cz,
      0.125,
      0.105,
      colTopY - (kioscoFloorY + 0.82) - 0.32,
      16,
      shadeColor(cIron, 1.05),
      { flutes: 12, fluteDepth: 0.08, entasis: 0.012, rings: 3, groundY: 0.0 }
    );

    // Ornate Corinthian-inspired capital
    pA.iron.get(320).addLathe(cx, colTopY - 0.34, cz, [
      [0.11, 0.0],
      [0.15, 0.05],
      [0.13, 0.10],
      [0.21, 0.22],
      [0.25, 0.28],
      [0.26, 0.34],
    ], 12, cIron, { groundY: 0.0 });
    pA.stone.get(60).addBox(cx, colTopY + 0.04, cz, 0.56, 0.09, 0.56, shadeColor(cCream, 1.04), { yaw: -a, groundY: 0.0 });
  }

  // Wrought-iron balustrade across the 4 non-stair bays + angled stair handrails
  for (let i = 0; i < 8; i++) {
    const [x0, z0] = colPositions[i];
    const [x1, z1] = colPositions[(i + 1) % 8];
    const isStair = stairBays.has((i + 1) % 8);
    if (!isStair) {
      const railBotY = kioscoFloorY + 0.20;
      const railTopY = kioscoFloorY + 0.94;
      addTaperedSlab(pA.iron.get(60), [x0, railBotY, z0], [x1, railBotY, z1], 0.06, 0.05, cIron, { groundY: 0.0 });
      addTaperedSlab(pA.iron.get(60), [x0, railTopY, z0], [x1, railTopY, z1], 0.08, 0.055, cIron, { groundY: 0.0 });
      addTaperedSlab(pA.iron.get(60), [x0, railTopY - 0.18, z0], [x1, railTopY - 0.18, z1], 0.045, 0.035, shadeColor(cIron, 1.08), { groundY: 0.0 });

      const balCount = 9;
      for (let b = 1; b < balCount; b++) {
        const t = b / balCount;
        const bx = x0 + (x1 - x0) * t;
        const bz = z0 + (z1 - z0) * t;
        pA.iron.get(80).addCylinder(bx, railBotY, bz, 0.016, 0.016, railTopY - railBotY, 6, cIron, { groundY: 0.0 });
        if (b % 2 === 0) {
          pA.brass.get(40).addSphere(bx, (railBotY + railTopY) * 0.5, bz, 0.036, 0.048, 0.036, 6, 8, cAccent, { groundY: 0.0 });
        }
      }
      // Central decorative ring medallion in rail
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      pA.iron.get(160).addRing(mx, kioscoFloorY + 0.44, mz, 0.18, 0.22, 0.035, 12, cIron, { groundY: 0.0 });
    }
  }

  // Interior perimeter acoustic column ring seat bench (curved)
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 1) {
      const midA = (TAU * (i + 0.5)) / 8;
      const sx = KX + Math.cos(midA) * 2.95;
      const sz = KZ + Math.sin(midA) * 2.95;
      pA.terra.get(60).addBox(sx, kioscoFloorY + 0.42, sz, 0.38, 0.06, 1.45, cWood, { yaw: -midA, groundY: 0.0 });
      pA.iron.get(60).addBox(sx, kioscoFloorY + 0.21, sz - 0.35 * Math.cos(midA), 0.32, 0.38, 0.08, cIron, { yaw: -midA, groundY: 0.0 });
      pA.iron.get(60).addBox(sx, kioscoFloorY + 0.21, sz + 0.35 * Math.cos(midA), 0.32, 0.38, 0.08, cIron, { yaw: -midA, groundY: 0.0 });
    }
  }

  // =========================================================================
  // 3) Module_D_Canopy_Or_Cover (Kiosco Porfirian dome, cupola & pergola)
  // =========================================================================
  // Octagonal frieze architrave & entablature spanning all 8 column bays
  for (let i = 0; i < 8; i++) {
    const [x0, z0] = colPositions[i];
    const [x1, z1] = colPositions[(i + 1) % 8];
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const span = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(-(z1 - z0), x1 - x0);

    // Arched spandrel ironwork between adjacent columns
    pD.iron.get(640).addArch(mx, colTopY - 0.72, mz, span - 0.16, 0.80, 0.16, 0.13, 12, cIron, {
      yaw,
      spandrel: false,
      keystone: true,
      groundY: 0.0,
    });

    // Upper entablature frieze beam
    pD.green.get(80).addBox(mx, colTopY + 0.28, mz, span + 0.18, 0.42, 0.36, shadeColor(cGreen, 0.90), { yaw, groundY: 0.0 });
    // Warm cream dentil molding course
    const dentils = 8;
    for (let d = 0; d < dentils; d++) {
      const t = (d + 0.5) / dentils;
      const dx = x0 + (x1 - x0) * t;
      const dz = z0 + (z1 - z0) * t;
      pD.brass.get(40).addBox(dx, colTopY + 0.50, dz, 0.14, 0.09, 0.44, cAccent, { yaw, groundY: 0.0 });
    }
    // Overhanging eave cornice lip
    pD.iron.get(80).addBox(mx, colTopY + 0.58, mz, span + 0.42, 0.12, 0.62, cIron, { yaw, groundY: 0.0 });
  }

  // Main Porfirian bell/ogee octagonal dome (Y = 4.86 to 6.52)
  const domeProf = [
    [4.12, 0.0],
    [4.05, 0.12],
    [3.88, 0.28],
    [3.52, 0.52],
    [2.98, 0.80],
    [2.32, 1.08],
    [1.64, 1.32],
    [1.06, 1.50],
    [0.72, 1.62],
    [0.72, 1.72],
  ];
  pD.green.get(1200).addLathe(KX, colTopY + 0.58, KZ, domeProf, 8, shadeColor(cGreen, 0.92), {
    phase: Math.PI / 8,
    groundY: 0.0,
  });

  // Interior coffered dome underside shell (warm cream/ochre)
  pD.stone.get(700).addLathe(KX, colTopY + 0.56, KZ, [
    [3.78, 0.0],
    [3.42, 0.22],
    [2.82, 0.56],
    [2.05, 0.92],
    [1.18, 1.24],
    [0.32, 1.40],
  ], 8, shadeColor(cCream, 0.96), { phase: Math.PI / 8, flipNormals: true, groundY: 0.0 });

  // 8 Exterior sculpted standing-seam dome ribs curving to cupola
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + Math.PI / 8;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ribPts = domeProf.map(([r, y]) => [KX + ca * (r + 0.04), colTopY + 0.58 + y, KZ + sa * (r + 0.04)]);
    pD.brass.get(320).addTube(ribPts, 0.048, 6, cAccent, { groundY: 0.0 });
  }

  // Cupola lantern drum + onion crown + finial spire (peaks at Y = 7.42m <= 7.5m)
  const cupolaY = colTopY + 2.28; // 6.54m
  pD.iron.get(400).addCylinder(KX, cupolaY, KZ, 0.72, 0.70, 0.42, 8, cIron, { phase: Math.PI / 8, groundY: 0.0 });
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    pD.glow.get(40).addBox(
      KX + Math.cos(a) * 0.67,
      cupolaY + 0.21,
      KZ + Math.sin(a) * 0.67,
      0.06,
      0.24,
      0.24,
      cAmber,
      { yaw: -a, groundY: 0.0 }
    );
  }
  pD.brass.get(520).addLathe(KX, cupolaY + 0.40, KZ, [
    [0.82, 0.0],
    [0.82, 0.06],
    [0.64, 0.14],
    [0.36, 0.26],
    [0.14, 0.36],
    [0.18, 0.42],
    [0.06, 0.52],
    [0.08, 0.56],
    [0.02, 0.72],
    [0.005, 0.86],
  ], 12, cAccent, { groundY: 0.0 });

  // Standalone modular colonial market/kiosk canopy (front-left kit pad: -6.9, 0.16, 6.2)
  const CX = -6.9, CZ = 6.2;
  const canPosts = [
    [CX - 1.65, CZ - 1.35],
    [CX + 1.65, CZ - 1.35],
    [CX + 1.65, CZ + 1.35],
    [CX - 1.65, CZ + 1.35],
  ];
  for (const [px, pz] of canPosts) {
    pD.stone.get(60).addBox(px, 0.34, pz, 0.32, 0.36, 0.32, cCream, { groundY: 0.0 });
    pD.iron.get(160).addCylinder(px, 0.52, pz, 0.065, 0.052, 2.38, 10, cIron, { groundY: 0.0 });
    pD.brass.get(80).addRing(px, 2.78, pz, 0.048, 0.082, 0.06, 10, cAccent, { groundY: 0.0 });
  }
  // Pitched terracotta barrel-tile canopy roof
  pD.terra.get(1800).addPitchedTileRoof(CX, 2.90, CZ, 3.85, 0.92, 3.25, cTerra, {
    ridgeAlong: "x",
    overhang: 0.28,
    thickness: 0.12,
    tilePitch: 0.30,
    maxCourses: 16,
    gableWalls: true,
    gableRgba: shadeColor(cOchre, 0.92),
    groundY: 0.0,
  });
  // Perimeter wrought-iron fascia valance under canopy eaves
  addTaperedSlab(pD.iron.get(60), [CX - 1.85, 2.86, CZ + 1.48], [CX + 1.85, 2.86, CZ + 1.48], 0.06, 0.18, cIron, { groundY: 0.0 });
  addTaperedSlab(pD.iron.get(60), [CX - 1.85, 2.86, CZ - 1.48], [CX + 1.85, 2.86, CZ - 1.48], 0.06, 0.18, cIron, { groundY: 0.0 });

  // =========================================================================
  // 4) Module_B_Corner_Or_Variant (Fuente Colonial Cantera + wall niche)
  // =========================================================================
  const fBaseY = 0.16;
  // Large scalloped octagonal outer basin wall
  pB.stone.get(1200).addLathe(FX, fBaseY, FZ, [
    [3.22, 0.0],
    [3.22, 0.14],
    [3.04, 0.18],
    [2.98, 0.62],
    [3.16, 0.68],
    [3.16, 0.78],
    [2.82, 0.78],
    [2.72, 0.64],
    [2.68, 0.18],
    [0.02, 0.18],
  ], 16, cCream, { groundY: 0.0 });

  // Basin exterior carved relief panels on 8 octagonal faces
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + Math.PI / 8;
    const rx = FX + Math.cos(a) * 3.01;
    const rz = FZ + Math.sin(a) * 3.01;
    pB.terra.get(60).addBox(rx, fBaseY + 0.40, rz, 0.06, 0.28, 1.12, shadeColor(cTerra, 0.90), { yaw: -a, groundY: 0.0 });
    pB.brass.get(40).addSphere(rx + Math.cos(a) * 0.04, fBaseY + 0.40, rz + Math.sin(a) * 0.04, 0.05, 0.09, 0.09, 6, 8, cAccent, { groundY: 0.0 });
  }

  // Reflective warm emerald-bronze water surface (ZERO BLUE!)
  pB.water.get(400).addCylinder(FX, fBaseY + 0.56, FZ, 2.70, 2.70, 0.04, 24, cWater, { groundY: 0.0 });
  for (const rRip of [0.92, 1.54, 2.16]) {
    pB.water.get(220).addRing(FX, fBaseY + 0.59, FZ, rRip, rRip + 0.045, 0.018, 24, shadeColor(cOchre, 0.85), { groundY: 0.0 });
  }

  // 3-tier sculpted central fountain pedestal & scalloped shell bowls
  const fPedProf = [
    [0.98, 0.0],
    [0.98, 0.18],
    [0.78, 0.28],
    [0.52, 0.56],
    [0.44, 0.86],
    [0.58, 1.02],
    [1.38, 1.24], // Lower broad shell bowl
    [1.46, 1.38],
    [1.36, 1.44],
    [1.18, 1.28],
    [0.42, 1.22],
    [0.34, 1.62],
    [0.44, 1.76],
    [0.88, 1.98], // Middle bowl
    [0.94, 2.10],
    [0.85, 2.14],
    [0.70, 2.02],
    [0.28, 1.96],
    [0.22, 2.34],
    [0.46, 2.52], // Upper crown bowl
    [0.48, 2.62],
    [0.36, 2.64],
    [0.16, 2.56],
    [0.20, 2.78],
    [0.12, 2.94],
    [0.02, 3.06],
  ];
  pB.stone.get(1600).addLathe(FX, fBaseY + 0.18, FZ, fPedProf, 20, shadeColor(cOchre, 1.02), { groundY: 0.0 });

  // Water pools in upper fountain bowls
  pB.water.get(160).addCylinder(FX, fBaseY + 1.42, FZ, 1.28, 1.28, 0.03, 18, shadeColor(cWater, 1.15), { groundY: 0.0 });
  pB.water.get(160).addCylinder(FX, fBaseY + 2.18, FZ, 0.78, 0.78, 0.03, 16, shadeColor(cWater, 1.22), { groundY: 0.0 });

  // 4 cardinal bronze corner spout pedestals + arcing water jets
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI * 0.5) * i + Math.PI * 0.25;
    const sx = FX + Math.cos(a) * 3.02;
    const sz = FZ + Math.sin(a) * 3.02;
    pB.stone.get(80).addBox(sx, fBaseY + 0.48, sz, 0.54, 0.96, 0.54, shadeColor(cCream, 1.02), { yaw: -a, groundY: 0.0 });
    pB.brass.get(100).addCylinder(sx - Math.cos(a) * 0.24, fBaseY + 0.82, sz - Math.sin(a) * 0.24, 0.06, 0.04, 0.24, 8, cAccent, { groundY: 0.0 });
    // Graceful arcing water jet tube toward central bowl
    const jetPts = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const rr = 2.74 - t * 1.46;
      const y = fBaseY + 0.90 + Math.sin(t * Math.PI) * 0.58 - t * 0.30;
      jetPts.push([FX + Math.cos(a) * rr, y, FZ + Math.sin(a) * rr]);
    }
    pB.water.get(160).addTube(jetPts, 0.028, 6, shadeColor(cAmber, 0.95), { groundY: 0.0 });
  }

  // Secondary variant: Colonial corner wall drinking fountain (beberero) at (7.8, 0.16, 4.6)
  const BX = 7.8, BZ = 4.6;
  pB.stone.get(200).addBox(BX, 0.16 + 0.92, BZ, 1.38, 1.84, 0.38, cCream, { groundY: 0.0 });
  pB.stone.get(500).addArch(BX, 0.16 + 0.72, BZ + 0.16, 1.12, 1.04, 0.28, 0.16, 12, shadeColor(cOchre, 1.04), {
    spandrel: true,
    keystone: true,
    groundY: 0.0,
  });
  pB.stone.get(320).addLathe(BX, 0.16 + 0.54, BZ + 0.34, [
    [0.08, 0.0],
    [0.16, 0.14],
    [0.44, 0.34],
    [0.46, 0.42],
    [0.36, 0.42],
    [0.14, 0.22],
  ], 12, cOchre, { groundY: 0.0 });
  pB.brass.get(80).addTube([[BX, 1.30, BZ + 0.18], [BX, 1.30, BZ + 0.38], [BX, 1.22, BZ + 0.42]], 0.024, 6, cAccent, { groundY: 0.0 });

  // =========================================================================
  // 5) Module_C_Secondary_Fixture (Faroles, Bancas, Bolardos)
  // =========================================================================
  for (const [lx, lz, variant] of lampCoords) {
    addColonialLampPost(pC.iron, pC.glow, pC.brass, lx, 0.22, lz, variant, cIron, cAccent, cAmber);
  }

  // Wall-mounted colonial bracket lantern on a cantera stub pier
  const WX = 5.4, WZ = 4.4;
  pC.stone.get(120).addBox(WX, 0.16 + 1.35, WZ, 0.52, 2.70, 0.52, cCream, { groundY: 0.0 });
  pC.stone.get(60).addBox(WX, 0.16 + 2.74, WZ, 0.62, 0.10, 0.62, cOchre, { groundY: 0.0 });
  addScrollArm(pC.iron, WX, 2.15, WZ + 0.24, 0, 1, 0.58, 0.34, 0.026, cIron);
  addColonialLanternHead(pC.iron, pC.glow, pC.brass, WX, 2.15 + 0.24, WZ + 0.82, 0.88, cIron, cAccent, cAmber);

  // Two ornate Porfirian wrought-iron & cedar park benches
  addPorfirianBench(pC.iron, pC.terra, pC.brass, -2.0, 0.16, 7.2, 0.0, cIron, cWood, cAccent);
  addPorfirianBench(pC.iron, pC.terra, pC.brass, 2.2, 0.16, 7.2, 0.0, cIron, cWood, cAccent);

  // Four turned cast-iron colonial bollards along the front curb apron
  const bollardXs = [-5.0, -1.6, 1.8, 5.2];
  for (const bx of bollardXs) {
    pC.iron.get(320).addLathe(bx, 0.16, 8.65, [
      [0.16, 0.0],
      [0.16, 0.08],
      [0.12, 0.12],
      [0.10, 0.56],
      [0.13, 0.64],
      [0.09, 0.72],
      [0.11, 0.80],
      [0.08, 0.90],
      [0.02, 0.96],
    ], 12, cIron, { groundY: 0.0 });
    pC.brass.get(60).addRing(bx, 0.82, 8.65, 0.082, 0.115, 0.04, 12, cAccent, { groundY: 0.0 });
  }

  // =========================================================================
  // 6) Module_E_Signage_Or_Details (Totems, Urns, Trash Bin, Corner Obelisks)
  // =========================================================================
  // Two wayfinding colonial signage totems
  for (const tx of [-0.2, 4.4]) {
    const tz = 7.95;
    pE.stone.get(80).addBox(tx, 0.16 + 0.18, tz, 0.96, 0.36, 0.38, cCream, { groundY: 0.0 });
    pE.iron.get(80).addBox(tx - 0.38, 0.16 + 1.15, tz, 0.08, 1.72, 0.08, cIron, { groundY: 0.0 });
    pE.iron.get(80).addBox(tx + 0.38, 0.16 + 1.15, tz, 0.08, 1.72, 0.08, cIron, { groundY: 0.0 });
    pE.terra.get(80).addBox(tx, 0.16 + 1.48, tz, 0.72, 0.92, 0.07, shadeColor(cTerra, 0.92), { groundY: 0.0 });
    pE.brass.get(60).addBox(tx, 0.16 + 1.78, tz + 0.045, 0.48, 0.08, 0.02, cAccent, { groundY: 0.0 });
    pE.stone.get(60).addBox(tx, 0.16 + 1.56, tz + 0.045, 0.56, 0.05, 0.02, cCream, { groundY: 0.0 });
    pE.stone.get(60).addBox(tx, 0.16 + 1.44, tz + 0.045, 0.52, 0.05, 0.02, cCream, { groundY: 0.0 });
    pE.stone.get(60).addBox(tx, 0.16 + 1.32, tz + 0.045, 0.46, 0.05, 0.02, cCream, { groundY: 0.0 });
    pE.iron.get(240).addArch(tx, 0.16 + 1.92, tz, 0.88, 0.38, 0.10, 0.08, 10, cIron, {
      spandrel: false,
      keystone: true,
      groundY: 0.0,
    });
  }

  // Two carved classical botanical urns flanking the front Kiosco approach
  addClassicalUrn(pE.stone, pE.green, pE.terra, -7.2, 0.16, 1.4, 1.0, cCream, cGreen, cTerra);
  addClassicalUrn(pE.stone, pE.green, pE.terra, 1.2, 0.16, 1.4, 1.0, cCream, cGreen, cTerra);

  // Two smaller urns framing the Fuente back terrace
  addClassicalUrn(pE.stone, pE.green, pE.terra, 2.5, 0.16, -6.4, 0.82, cCream, cGreen, cTerra);
  addClassicalUrn(pE.stone, pE.green, pE.terra, 8.2, 0.16, -6.4, 0.82, cCream, cGreen, cTerra);

  // Wrought-iron & wood-slat plaza waste receptacle at (6.8, 0.16, 6.8)
  const RX = 6.8, RZ = 6.8;
  pE.iron.get(240).addLathe(RX, 0.16, RZ, [
    [0.24, 0.0],
    [0.24, 0.06],
    [0.28, 0.08],
    [0.32, 0.84],
    [0.36, 0.88],
    [0.36, 0.94],
    [0.22, 0.98],
  ], 12, cIron, { groundY: 0.0 });
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    pE.terra.get(40).addBox(
      RX + Math.cos(a) * 0.30,
      0.16 + 0.48,
      RZ + Math.sin(a) * 0.30,
      0.035,
      0.68,
      0.075,
      shadeColor(cWood, 0.90 + 0.12 * (i % 2)),
      { yaw: -a, groundY: 0.0 }
    );
  }

  // Two corner carved cantera obelisk markers at back corners
  for (const [ox, oz] of [[-8.4, -8.2], [8.4, -8.2]]) {
    pE.stone.get(160).addBox(ox, 0.18 + 0.56, oz, 0.88, 1.12, 0.88, cCream, { groundY: 0.0 });
    pE.stone.get(160).addBox(ox, 0.18 + 1.16, oz, 1.02, 0.10, 1.02, cOchre, { groundY: 0.0 });
    pE.stone.get(180).addCylinder(ox, 0.18 + 1.21, oz, 0.38, 0.18, 2.35, 4, shadeColor(cCream, 1.02), { phase: Math.PI / 4, groundY: 0.0 });
    pE.brass.get(120).addCylinder(ox, 0.18 + 3.56, oz, 0.18, 0.01, 0.36, 4, cAccent, { phase: Math.PI / 4, groundY: 0.0 });
  }

  // =========================================================================
  // 7) Module_G_Accent_Hardware (Swag chains, rosettes, warm amber accents)
  // =========================================================================
  // Catenary wrought-iron swag chains between front bollards
  for (let i = 0; i < bollardXs.length - 1; i++) {
    const pts = catenaryPoints([bollardXs[i], 0.82, 8.65], [bollardXs[i + 1], 0.82, 8.65], 0.24, 14);
    pG.iron.get(220).addTube(pts, 0.018, 6, cIron, { groundY: 0.0 });
    // Center brass medallion drop link
    const mid = pts[Math.floor(pts.length / 2)];
    pG.brass.get(60).addSphere(mid[0], mid[1] - 0.02, mid[2], 0.042, 0.042, 0.042, 6, 8, cAccent, { groundY: 0.0 });
  }

  // Warm amber corner orb lights flanking the 4 Kiosco stair cheek walls
  for (let si = 0; si < 4; si++) {
    const a = (Math.PI * 0.5) * si;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (const side of [-1, 1]) {
      const nx = -sa * side * 1.08;
      const nz = ca * side * 1.08;
      const px = KX + ca * 4.74 + nx;
      const pz = KZ + sa * 4.74 + nz;
      pG.brass.get(80).addCylinder(px, 0.88, pz, 0.12, 0.08, 0.14, 10, cAccent, { groundY: 0.0 });
      pG.glow.get(220).addSphere(px, 1.12, pz, 0.13, 0.14, 0.13, 8, 10, cAmber, { groundY: 0.0, aoStrength: 0.1 });
    }
  }

  // Brass corner scroll rosettes and column necking accents on Kiosco
  for (let i = 0; i < colPositions.length; i++) {
    const [cx, cz] = colPositions[i];
    pG.brass.get(120).addRing(cx, colTopY - 0.36, cz, 0.115, 0.155, 0.05, 12, cAccent, { groundY: 0.0 });
    pG.brass.get(120).addRing(cx, kioscoFloorY + 0.82, cz, 0.130, 0.172, 0.05, 12, cAccent, { groundY: 0.0 });
    // Warm amber uplight bead at column cornice
    pG.glow.get(120).addSphere(cx, colTopY + 0.10, cz, 0.075, 0.075, 0.075, 6, 8, cAmber, { groundY: 0.0, aoStrength: 0.1 });
  }

  // Brass central compass rose inlay at the main Kiosco entry landing
  pG.brass.get(180).addRing(KX, 0.165, 2.2, 0.56, 0.68, 0.015, 16, cAccent, { groundY: 0.0 });
  pG.brass.get(120).addCylinder(KX, 0.165, 2.2, 0.22, 0.22, 0.018, 8, cAccent, { groundY: 0.0 });

  // Under-eave warm amber pendant lantern inside the Kiosco dome
  pG.iron.get(80).addCylinder(KX, colTopY + 1.15, KZ, 0.018, 0.018, 0.85, 6, cIron, { groundY: 0.0 });
  addColonialLanternHead(pG.iron, pG.glow, pG.brass, KX, colTopY + 0.52, KZ, 1.38, cIron, cAccent, cAmber);

  // Assemble scene hierarchy strictly matching requiredParts
  const childNodeIndices = [];
  for (const pn of partNames) {
    const idx = scene.addNode({
      name: pn,
      mesh: groups[pn].index,
    });
    childNodeIndices.push(idx);
  }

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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  console.log(
    `[BUILT] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.vertices} verts | ${stats.kb} KB | ${stats.nodes} nodes | minY=${stats.bboxMin[1]}m | maxY=${stats.bboxMax[1]}m`
  );
}

buildP45();
