#!/usr/bin/env node
/**
 * Wave-8 Interior Shard Builder: I52
 * Mercado Via Libertad Corredor Cultural (Guadalajara, Jalisco)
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
const SHARD_ID = "I52";
const BUILDER_NAME = "build_I52.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Colonias";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? raw.queue ?? []);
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

function hash01(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Add a framed, recessed rectangular wall bay with stepped sill, brick lintel,
 * and optional dark-bronze muntin grid.
 */
function addWindowOpeningPanel(poolWall, poolTrim, poolMetal, poolGlass, cx, y0, cz, w, h, side, cTrim, cBrick, cMetal, cGlass) {
  // side: "+Z", "-Z", "+X", "-X"
  const isZ = side === "+Z" || side === "-Z";
  const sign = (side === "+Z" || side === "+X") ? 1 : -1;
  const depth = 0.24;
  const off = sign * depth * 0.5;

  if (isZ) {
    // Sill & lintel
    poolTrim.get(120).addBox(cx, y0 + 0.08, cz + sign * 0.16, w + 0.34, 0.16, 0.34, cTrim, { groundY: 0 });
    poolTrim.get(120).addBox(cx, y0 + h + 0.12, cz + sign * 0.14, w + 0.38, 0.24, 0.32, cBrick, { groundY: 0 });
    // Jamb piers
    poolTrim.get(120).addBox(cx - w * 0.5 - 0.11, y0 + h * 0.5, cz + sign * 0.1, 0.22, h, 0.26, cTrim, { groundY: 0 });
    poolTrim.get(120).addBox(cx + w * 0.5 + 0.11, y0 + h * 0.5, cz + sign * 0.1, 0.22, h, 0.26, cTrim, { groundY: 0 });
    // Recessed warm glass pane
    poolGlass.get(40).addBox(cx, y0 + h * 0.5 + 0.04, cz - off * 0.25, w - 0.04, h - 0.08, 0.06, cGlass, { groundY: 0 });
    // Mullions
    const cols = Math.max(2, Math.round(w / 0.85));
    for (let i = 0; i <= cols; i++) {
      const mx = cx - w * 0.5 + (w * i) / cols;
      poolMetal.get(30).addBox(mx, y0 + h * 0.5 + 0.04, cz + sign * 0.02, 0.05, h - 0.04, 0.07, cMetal, { groundY: 0 });
    }
    const rows = Math.max(2, Math.round(h / 1.0));
    for (let j = 0; j <= rows; j++) {
      const my = y0 + 0.08 + ((h - 0.1) * j) / rows;
      poolMetal.get(30).addBox(cx, my, cz + sign * 0.02, w, 0.05, 0.07, cMetal, { groundY: 0 });
    }
  } else {
    poolTrim.get(120).addBox(cx + sign * 0.16, y0 + 0.08, cz, 0.34, 0.16, w + 0.34, cTrim, { groundY: 0 });
    poolTrim.get(120).addBox(cx + sign * 0.14, y0 + h + 0.12, cz, 0.32, 0.24, w + 0.38, cBrick, { groundY: 0 });
    poolTrim.get(120).addBox(cx + sign * 0.1, y0 + h * 0.5, cz - w * 0.5 - 0.11, 0.26, h, 0.22, cTrim, { groundY: 0 });
    poolTrim.get(120).addBox(cx + sign * 0.1, y0 + h * 0.5, cz + w * 0.5 + 0.11, 0.26, h, 0.22, cTrim, { groundY: 0 });
    poolGlass.get(40).addBox(cx - off * 0.25, y0 + h * 0.5 + 0.04, cz, 0.06, h - 0.08, w - 0.04, cGlass, { groundY: 0 });
    const cols = Math.max(2, Math.round(w / 0.85));
    for (let i = 0; i <= cols; i++) {
      const mz = cz - w * 0.5 + (w * i) / cols;
      poolMetal.get(30).addBox(cx + sign * 0.02, y0 + h * 0.5 + 0.04, mz, 0.07, h - 0.04, 0.05, cMetal, { groundY: 0 });
    }
    const rows = Math.max(2, Math.round(h / 1.0));
    for (let j = 0; j <= rows; j++) {
      const my = y0 + 0.08 + ((h - 0.1) * j) / rows;
      poolMetal.get(30).addBox(cx + sign * 0.02, my, cz, 0.07, 0.05, w, cMetal, { groundY: 0 });
    }
  }
}

/**
 * Add an ornate arched wrought-iron Juliet balcony grille.
 */
function addJulietBalcony(poolMetal, poolTrim, cx, y0, cz, w, isZ, sign, cMetal, cTrim) {
  const depth = 0.52;
  const railH = 1.02;
  const bars = Math.max(6, Math.round(w / 0.24));
  if (isZ) {
    poolTrim.get(40).addBox(cx, y0 + 0.06, cz + sign * (depth * 0.5), w + 0.28, 0.14, depth, cTrim, { groundY: 0 });
    const zFront = cz + sign * (depth - 0.04);
    poolMetal.get(40).addBox(cx, y0 + railH, zFront, w + 0.08, 0.06, 0.06, cMetal, { groundY: 0 });
    poolMetal.get(40).addBox(cx, y0 + 0.22, zFront, w + 0.04, 0.04, 0.04, cMetal, { groundY: 0 });
    poolMetal.get(40).addBox(cx - w * 0.5, y0 + railH, cz + sign * (depth * 0.5), 0.06, 0.06, depth, cMetal, { groundY: 0 });
    poolMetal.get(40).addBox(cx + w * 0.5, y0 + railH, cz + sign * (depth * 0.5), 0.06, 0.06, depth, cMetal, { groundY: 0 });
    for (let i = 0; i <= bars; i++) {
      const bx = cx - w * 0.5 + (w * i) / bars;
      poolMetal.get(30).addBox(bx, y0 + railH * 0.5 + 0.06, zFront, 0.032, railH - 0.12, 0.032, cMetal, { groundY: 0 });
    }
  } else {
    poolTrim.get(40).addBox(cx + sign * (depth * 0.5), y0 + 0.06, cz, depth, 0.14, w + 0.28, cTrim, { groundY: 0 });
    const xFront = cx + sign * (depth - 0.04);
    poolMetal.get(40).addBox(xFront, y0 + railH, cz, 0.06, 0.06, w + 0.08, cMetal, { groundY: 0 });
    poolMetal.get(40).addBox(xFront, y0 + 0.22, cz, 0.04, 0.04, w + 0.04, cMetal, { groundY: 0 });
    poolMetal.get(40).addBox(cx + sign * (depth * 0.5), y0 + railH, cz - w * 0.5, depth, 0.06, 0.06, cMetal, { groundY: 0 });
    poolMetal.get(40).addBox(cx + sign * (depth * 0.5), y0 + railH, cz + w * 0.5, depth, 0.06, 0.06, cMetal, { groundY: 0 });
    for (let i = 0; i <= bars; i++) {
      const bz = cz - w * 0.5 + (w * i) / bars;
      poolMetal.get(30).addBox(xFront, y0 + railH * 0.5 + 0.06, bz, 0.032, railH - 0.12, 0.032, cMetal, { groundY: 0 });
    }
  }
}

/**
 * Add an ornate wall-mounted brass lantern sconce with glowing warm amber globe.
 */
function addWallSconce(poolMetal, poolAmber, x, y, z, nx, nz, cMetal, cAmber) {
  poolMetal.get(40).addBox(x + nx * 0.1, y, z + nz * 0.1, nx !== 0 ? 0.22 : 0.12, 0.28, nz !== 0 ? 0.22 : 0.12, cMetal, { groundY: 0 });
  poolMetal.get(40).addBox(x + nx * 0.28, y + 0.02, z + nz * 0.28, nx !== 0 ? 0.24 : 0.06, 0.06, nz !== 0 ? 0.24 : 0.06, cMetal, { groundY: 0 });
  const gx = x + nx * 0.36;
  const gz = z + nz * 0.36;
  poolAmber.get(160).addSphere(gx, y + 0.18, gz, 0.13, 0.18, 0.13, 8, 10, cAmber, { groundY: 0, aoStrength: 0.08 });
  poolMetal.get(80).addCylinder(gx, y + 0.34, gz, 0.16, 0.04, 0.12, 8, cMetal, { groundY: 0 });
  poolMetal.get(40).addCylinder(gx, y - 0.02, gz, 0.05, 0.11, 0.08, 8, cMetal, { groundY: 0 });
}

/**
 * Add a suspended bronze & warm amber pendant chandelier.
 */
function addPendantChandelier(poolMetal, poolBrass, poolAmber, cx, yCeil, yLamp, cz, radius, cMetal, cBrass, cAmber) {
  const dropLen = Math.max(0.4, yCeil - yLamp);
  poolMetal.get(60).addCylinder(cx, yLamp + 0.45, cz, 0.032, 0.032, dropLen - 0.45, 8, cMetal, { groundY: 0 });
  poolBrass.get(90).addRing(cx, yLamp, cz, radius - 0.07, radius + 0.03, 0.1, 18, cBrass, { groundY: 0 });
  poolMetal.get(60).addCylinder(cx, yLamp + 0.08, cz, 0.14, 0.08, 0.42, 10, cMetal, { groundY: 0 });
  // 6 radiating arms + warm amber globes
  const arms = 6;
  for (let i = 0; i < arms; i++) {
    const a = (TAU * i) / arms;
    const ax = cx + Math.cos(a) * radius;
    const az = cz + Math.sin(a) * radius;
    poolMetal.get(40).addTube(
      [
        [cx, yLamp + 0.25, cz],
        [cx + Math.cos(a) * radius * 0.55, yLamp + 0.16, cz + Math.sin(a) * radius * 0.55],
        [ax, yLamp + 0.08, az],
      ],
      0.022,
      6,
      cMetal,
      { groundY: 0 }
    );
    poolBrass.get(40).addCylinder(ax, yLamp - 0.04, az, 0.05, 0.08, 0.06, 8, cBrass, { groundY: 0 });
    poolAmber.get(180).addSphere(ax, yLamp - 0.16, az, 0.11, 0.14, 0.11, 8, 10, cAmber, { groundY: 0, aoStrength: 0.05 });
  }
  // Central larger warm globe
  poolAmber.get(200).addSphere(cx, yLamp - 0.12, cz, 0.18, 0.2, 0.18, 8, 12, cAmber, { groundY: 0, aoStrength: 0.05 });
}

/**
 * Add an artisanal parota wood & wrought-iron bench centered at (cx, y0, cz).
 */
function addPublicBench(poolWood, poolMetal, cx, y0, cz, length, rotY, cWood, cMetal) {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const xf = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  // Seat slats
  for (let i = -2; i <= 2; i++) {
    const [sx, sz] = xf(0, i * 0.11);
    poolWood.get(40).addBox(sx, y0 + 0.44, sz, length, 0.055, 0.09, shadeColor(cWood, 0.96 + (i % 2) * 0.05), { yaw: rotY, groundY: y0 });
  }
  // Backrest slats
  for (let j = 0; j < 2; j++) {
    const [bx, bz] = xf(0, -0.27 - j * 0.03);
    poolWood.get(40).addBox(bx, y0 + 0.72 + j * 0.15, bz, length, 0.11, 0.045, shadeColor(cWood, 0.92 + j * 0.06), { yaw: rotY, groundY: y0 });
  }
  // Sculpted iron legs & armrests
  const legXs = [-length * 0.42, 0, length * 0.42];
  for (const lx of legXs) {
    const [pxF, pzF] = xf(lx, 0.22);
    const [pxB, pzB] = xf(lx, -0.24);
    poolMetal.get(30).addBox(pxF, y0 + 0.21, pzF, 0.055, 0.42, 0.065, cMetal, { yaw: rotY, groundY: y0 });
    poolMetal.get(30).addBox(pxB, y0 + 0.44, pzB, 0.055, 0.88, 0.065, cMetal, { yaw: rotY, groundY: y0 });
    const [pxM, pzM] = xf(lx, -0.01);
    poolMetal.get(30).addBox(pxM, y0 + 0.40, pzM, 0.05, 0.055, 0.52, cMetal, { yaw: rotY, groundY: y0 });
    if (lx !== 0) {
      poolMetal.get(30).addBox(pxM, y0 + 0.62, pzM, 0.055, 0.045, 0.50, cMetal, { yaw: rotY, groundY: y0 });
    }
  }
}

/**
 * Add an artisan ceramic vase/pot via addLathe.
 */
function addCeramicVessel(poolCeramic, cx, y0, cz, scale, cColor) {
  const profile = [
    [0.0, 0.0],
    [0.18 * scale, 0.0],
    [0.24 * scale, 0.08 * scale],
    [0.34 * scale, 0.26 * scale],
    [0.30 * scale, 0.46 * scale],
    [0.16 * scale, 0.60 * scale],
    [0.19 * scale, 0.72 * scale],
    [0.15 * scale, 0.72 * scale],
  ];
  poolCeramic.get(240).addLathe(cx, y0, cz, profile, 12, cColor, { groundY: 0, aoStrength: 0.28 });
}

function buildI52() {
  const entry = loadQueueEntry(SHARD_ID);
  const outDir = __dirname;
  const outGlb = path.join(outDir, entry.glbFile);
  const outManifest = path.join(outDir, "manifest.json");

  const scene = new GltfSceneBuilder(`${entry.id}_Mercado_Via_Libertad`);

  // Palette from WORK_QUEUE.json (strictly warm, zero cool-blue/cyan)
  const pal = entry.paletteHexes;
  const cCantera = hexToLinear(pal[0]);        // #E3D4BE warm cream plaster/cantera
  const cParota = hexToLinear(pal[1]);         // #C48A5A warm sandstone / parota wood
  const cTerracotta = hexToLinear(pal[2]);     // #7E3F2B deep clay / brick
  const cBronze = hexToLinear(pal[3]);         // #3B3734 dark bronze / wrought iron
  const cAgave = hexToLinear(pal[4]);          // #2D6A4F deep botanical green
  const cBrass = hexToLinear(pal[5]);          // #D8914E warm amber / brass
  const cAccent = hexToLinear(entry.uiAccentHex); // #FF6B00 warm orange accent

  const cTerrazzo = hexToLinear("#D5C7B2");
  const cTerrazzoAlt = hexToLinear("#C7B49B");
  const cSidewalk = hexToLinear("#BDB2A3");
  const cAsphalt = hexToLinear("#46423E");
  const cTactile = hexToLinear("#D99E2B");
  const cSkylightGlass = hexToLinear("#F2E5CF", 0.72);
  const cWindowGlass = hexToLinear("#E6D2B2", 0.78);
  const cWarmAmberGlow = hexToLinear("#FFB255");
  const cWarmOrangeGlow = hexToLinear("#FF8426");
  const cSoil = hexToLinear("#5C4636");

  // PBR Materials
  const mCantera = scene.addMaterial("Cantera_Plaster", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mBrick = scene.addMaterial("Terracotta_Brick", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.68, metallicFactor: 0.04 });
  const mBronze = scene.addMaterial("Dark_Bronze_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mBrass = scene.addMaterial("Brushed_Brass_Amber", { roughnessFactor: 0.34, metallicFactor: 0.82 });
  const mTerrazzo = scene.addMaterial("Terrazzo_Floor", { roughnessFactor: 0.56, metallicFactor: 0.05 });
  const mConcrete = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.90, metallicFactor: 0.01 });
  const mFoliage = scene.addMaterial("Botanical_Foliage", { roughnessFactor: 0.78, metallicFactor: 0.01 });
  const mGlass = scene.addMaterial("Warm_Skylight_Glass", {
    roughnessFactor: 0.18,
    metallicFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
    emissiveFactor: [0.16, 0.12, 0.07],
  });
  const mAmberEmissive = scene.addMaterial("Warm_Amber_Cove_LED", {
    roughnessFactor: 0.25,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.52, 0.12],
  });
  const mOrangeEmissive = scene.addMaterial("Warm_Orange_Accent_LED", {
    roughnessFactor: 0.28,
    metallicFactor: 0.0,
    emissiveFactor: [0.90, 0.36, 0.04],
  });

  const nodeMap = new Map();

  // Key architectural constants (total footprint: 44m X x 38m Z x 14m Y)
  const W_HALF = 19.2;       // Exterior wall X = +-19.2 (38.4m hall width)
  const Z_FRONT = 14.5;      // Calle Colonias +Z facade
  const Z_BACK = -15.2;      // Rear -Z facade (29.7m hall depth)
  const WALL_T = 0.65;       // Thick masonry perimeter wall
  const HALL_H = 9.8;        // Main eave height
  const MEZZ_Y = 4.6;        // Mezzanine deck top Y
  const ENTRANCE_W = 5.4;    // Open main doorway width
  const ENTRANCE_H = 4.6;    // Open main doorway clear height
  const VESTIBULE_D = 5.6;   // Hollow walkable vestibule depth

  // -------------------------------------------------------------------------
  // 1. Walkable_Floor_Slab_Y0 (floor at Y=0.0, raised 0.16m banquetas, curbs)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const pTerrazzo = createPrimPool(grp, mTerrazzo, "floor_terrazzo");
    const pBrick = createPrimPool(grp, mBrick, "floor_inlay");
    const pBrass = createPrimPool(grp, mBrass, "floor_brass");
    const pConc = createPrimPool(grp, mConcrete, "banqueta");
    const pTact = createPrimPool(grp, mCantera, "tactile_ramp");
    const pMetal = createPrimPool(grp, mBronze, "bollards");
    const pSoil = createPrimPool(grp, mConcrete, "pit_soil");
    const pFol = createPrimPool(grp, mFoliage, "ext_trees");
    const pWood = createPrimPool(grp, mWood, "ext_trunks");

    // Street asphalt strip along +Z (Calle Colonias, Z: 17.5..19.0, top Y=0.000)
    // Placed right at Y=0.000..0.025 (wait: bottom at Y=0.000 for exact minY = 0.0000)
    pConc.get(40).addBox(0, 0.01, 18.25, 44.0, 0.02, 1.5, cAsphalt, { groundY: 0, aoStrength: 0.2 });

    // Road curb white/amber painted stripes along Calle Colonias
    for (let x = -20.0; x <= 20.0; x += 2.5) {
      pTact.get(30).addBox(x, 0.024, 17.65, 1.3, 0.008, 0.14, x % 5 === 0 ? cTactile : shadeColor(cCantera, 0.85), { groundY: 0 });
    }

    // Interior walkable floor slab base (X: -19.5..19.5, Z: -15.5..14.6, Y: 0.0..0.04)
    pTerrazzo.get(40).addBox(0, 0.02, -0.45, 39.0, 0.04, 30.1, cTerrazzo, { groundY: 0, uvScale: 0.25, aoStrength: 0.12 });

    // Decorative tile carpet along the interior floor (Y top = 0.048, smooth & walkable)
    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = -4; iz <= 4; iz++) {
        const cx = ix * 3.2;
        const cz = iz * 3.0 - 0.5;
        const isMainAxis = Math.abs(ix) <= 0 || Math.abs(iz) === 0;
        const isAlt = (Math.abs(ix) + Math.abs(iz)) % 2 === 0;
        const col = isMainAxis
          ? shadeColor(cCantera, isAlt ? 1.02 : 0.94)
          : isAlt ? cTerrazzoAlt : shadeColor(cTerrazzo, 0.98);
        pTerrazzo.get(40).addBox(cx, 0.044, cz, 3.12, 0.012, 2.92, col, { groundY: 0, aoStrength: 0.1, skipBottom: true });
      }
    }

    // Central cultural corridor runner framing lines in terracotta & brass
    for (const side of [-1, 1]) {
      pBrick.get(40).addBox(side * 2.55, 0.048, -0.35, 0.28, 0.012, 29.6, cTerracotta, { groundY: 0, skipBottom: true });
      pBrass.get(40).addBox(side * 2.75, 0.050, -0.35, 0.07, 0.012, 29.6, cBrass, { groundY: 0, skipBottom: true });
      pBrick.get(40).addBox(0, 0.048, side * 2.1, 38.2, 0.012, 0.24, cTerracotta, { groundY: 0, skipBottom: true });
    }

    // Raised 0.16m exterior sidewalks (banquetas) framing all 4 sides
    // Front Calle Colonias banqueta (Z: 14.5..17.5), SPLIT around flush accessible ramp at X: [-3.2, +3.2]
    pConc.get(60).addBox(-12.6, 0.08, 16.0, 18.8, 0.16, 3.0, cSidewalk, { groundY: 0, uvScale: 0.35 });
    pConc.get(60).addBox(12.6, 0.08, 16.0, 18.8, 0.16, 3.0, cSidewalk, { groundY: 0, uvScale: 0.35 });
    // Center entry plaza flush apron at Y=0.0..0.04 (keeps entrance_main completely flat & unobstructed!)
    pTerrazzo.get(40).addBox(0, 0.02, 16.0, 6.4, 0.04, 3.0, shadeColor(cCantera, 0.96), { groundY: 0 });
    // Beveled curbs along +Z sidewalk edge
    pTact.get(40).addBox(-12.6, 0.12, 17.48, 18.8, 0.12, 0.18, shadeColor(cCantera, 0.88), { groundY: 0 });
    pTact.get(40).addBox(12.6, 0.12, 17.48, 18.8, 0.12, 0.18, shadeColor(cCantera, 0.88), { groundY: 0 });
    // Sloped transition curb aprons & yellow tactile wheelchair strips flanking entrance_main
    for (const side of [-1, 1]) {
      pTact.get(40).addBox(side * 3.0, 0.048, 16.9, 1.4, 0.024, 0.65, cTactile, { groundY: 0 });
      for (let r = 0; r < 6; r++) {
        pTact.get(24).addBox(side * 3.0, 0.062, 16.65 + r * 0.1, 1.25, 0.014, 0.04, shadeColor(cTactile, 1.08), { groundY: 0 });
      }
      // Corner tactile pads
      pTact.get(40).addBox(side * 19.6, 0.165, 16.85, 1.5, 0.02, 0.65, cTactile, { groundY: 0.16 });
    }

    // Side & rear 0.16m raised banquetas
    pConc.get(40).addBox(-20.75, 0.08, -0.45, 2.5, 0.16, 30.1, cSidewalk, { groundY: 0, uvScale: 0.35 });
    pConc.get(40).addBox(20.75, 0.08, -0.45, 2.5, 0.16, 30.1, cSidewalk, { groundY: 0, uvScale: 0.35 });
    // Rear banqueta split around rear portal apron
    pConc.get(40).addBox(-12.5, 0.08, -17.25, 19.0, 0.16, 3.5, cSidewalk, { groundY: 0, uvScale: 0.35 });
    pConc.get(40).addBox(12.5, 0.08, -17.25, 19.0, 0.16, 3.5, cSidewalk, { groundY: 0, uvScale: 0.35 });
    pTerrazzo.get(40).addBox(0, 0.02, -17.25, 6.0, 0.04, 3.5, shadeColor(cCantera, 0.94), { groundY: 0 });

    // Sculpted bronze bollards along Calle Colonias curb (keeping entrance_main X:[-3.4,3.4] clear)
    for (const bx of [-16.8, -12.6, -8.4, -4.2, 4.2, 8.4, 12.6, 16.8]) {
      pMetal.get(160).addCylinder(bx, 0.16, 17.05, 0.11, 0.095, 0.88, 12, cBronze, { groundY: 0.16 });
      pBrass.get(80).addCylinder(bx, 0.92, 17.05, 0.098, 0.098, 0.06, 12, cBrass, { groundY: 0.16 });
      pMetal.get(100).addSphere(bx, 1.05, 17.05, 0.095, 0.075, 0.095, 6, 10, cBronze, { groundY: 0.16 });
    }

    // Off-asphalt sidewalk tree pits + lush urban trees along Calle Colonias
    const pitXs = [-15.2, -9.8, 9.8, 15.2];
    for (let i = 0; i < pitXs.length; i++) {
      const tx = pitXs[i];
      const tz = 16.15;
      pTact.get(120).addRing(tx, 0.16, tz, 0.65, 0.92, 0.22, 16, cCantera, { groundY: 0.16 });
      pSoil.get(60).addCylinder(tx, 0.16, tz, 0.64, 0.64, 0.12, 12, cSoil, { groundY: 0.16 });
      pFol.get(2800).addTreeCluster(
        tx,
        0.26,
        tz,
        2,
        0.65,
        5.2 + (i % 2) * 0.6,
        cParota,
        shadeColor(cAgave, 0.95 + (i % 2) * 0.12),
        { seed: 520 + i * 37, trunkSegs: 8, canopyLatSegs: 7, canopyLonSegs: 10, groundY: 0.16 }
      );
      void pWood;
    }

    // Rear corner botanical planters on raised banqueta
    for (const sx of [-16.0, 16.0]) {
      pTact.get(120).addRing(sx, 0.16, -17.1, 0.68, 0.96, 0.24, 16, cTerracotta, { groundY: 0.16 });
      pSoil.get(60).addCylinder(sx, 0.16, -17.1, 0.66, 0.66, 0.14, 12, cSoil, { groundY: 0.16 });
      pFol.get(2800).addTreeCluster(
        sx,
        0.28,
        -17.1,
        2,
        0.62,
        5.4,
        cParota,
        cAgave,
        { seed: 820 + (sx > 0 ? 19 : 0), trunkSegs: 8, canopyLatSegs: 7, canopyLonSegs: 10, groundY: 0.16 }
      );
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. entrance_main (TRUE OPEN walkable portal on +Z Calle Colonias facade)
  //    Width: 5.4m (X: -2.7..+2.7), Height: 4.6m (Y: 0..4.6), Depth: 5.6m (Z: 9.0..14.6)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("entrance_main");
    const pCantera = createPrimPool(grp, mCantera, "ent_cantera");
    const pBrick = createPrimPool(grp, mBrick, "ent_brick");
    const pWood = createPrimPool(grp, mWood, "ent_wood");
    const pBronze = createPrimPool(grp, mBronze, "ent_bronze");
    const pBrass = createPrimPool(grp, mBrass, "ent_brass");
    const pAmber = createPrimPool(grp, mAmberEmissive, "ent_amber");

    const halfW = ENTRANCE_W * 0.5; // 2.7m
    // Sculpted flanking jamb pilasters (strictly outside X: [-2.7, +2.7])
    for (const side of [-1, 1]) {
      const px = side * (halfW + 0.58);
      pCantera.get(80).addBox(px, 0.35, Z_FRONT + 0.15, 1.24, 0.70, 1.15, shadeColor(cCantera, 0.85), { groundY: 0 });
      pCantera.get(120).addCylinder(px, 0.70, Z_FRONT + 0.45, 0.36, 0.31, 4.1, 16, cCantera, { flutes: 12, groundY: 0 });
      pBrick.get(80).addBox(px, 2.75, Z_FRONT - 0.1, 1.05, 4.1, 0.72, cTerracotta, { groundY: 0 });
      pCantera.get(80).addBox(px, 4.92, Z_FRONT + 0.15, 1.32, 0.32, 1.22, cCantera, { groundY: 0 });
      pBrass.get(60).addBox(px, 5.14, Z_FRONT + 0.25, 1.38, 0.10, 1.28, cBrass, { groundY: 0 });
      // Brass lantern sconce on each jamb facing Calle Colonias
      addWallSconce(pBronze, pAmber, px, 3.05, Z_FRONT + 0.72, 0, 1, cBronze, cWarmAmberGlow);
    }

    // Hollow arched portal header ABOVE clear doorway height (Y: 4.6..8.2)
    pBrick.get(120).addBox(0, 5.15, Z_FRONT, ENTRANCE_W + 2.4, 1.1, WALL_T + 0.36, cTerracotta, { groundY: 0 });
    pCantera.get(400).addArch(0, ENTRANCE_H + 0.2, Z_FRONT + 0.05, ENTRANCE_W + 0.4, 3.0, WALL_T + 0.42, 0.52, 20, cCantera, { groundY: 0 });
    // Ornate keystone
    pBrass.get(80).addBox(0, ENTRANCE_H + 3.05, Z_FRONT + 0.32, 0.68, 0.85, 0.42, cBrass, { groundY: 0 });

    // Projecting dark-bronze & timber marquee canopy over Calle Colonias sidewalk (Z: 14.5..17.0)
    const canopyY = 4.95;
    pBronze.get(80).addBox(0, canopyY, Z_FRONT + 1.28, 7.6, 0.24, 2.55, cBronze, { groundY: 0 });
    pBrass.get(60).addBox(0, canopyY + 0.13, Z_FRONT + 2.52, 7.68, 0.08, 0.12, cBrass, { groundY: 0 });
    pBrass.get(60).addBox(0, canopyY - 0.13, Z_FRONT + 2.52, 7.68, 0.06, 0.12, cBrass, { groundY: 0 });
    // Warm amber soffit glow strip under marquee
    pAmber.get(40).addBox(0, canopyY - 0.135, Z_FRONT + 1.2, 6.2, 0.04, 0.18, cWarmAmberGlow, { groundY: 0, aoStrength: 0.04 });
    // Slatted parota timber marquee underside ribs
    for (let sx = -3.3; sx <= 3.31; sx += 0.55) {
      pWood.get(30).addBox(sx, canopyY - 0.11, Z_FRONT + 1.28, 0.18, 0.08, 2.35, cParota, { groundY: 0 });
    }
    // Suspension tie-rods anchoring marquee to facade
    for (const sx of [-3.1, -1.05, 1.05, 3.1]) {
      pBronze.get(40).addTube(
        [
          [sx, canopyY + 0.1, Z_FRONT + 2.25],
          [sx, canopyY + 1.85, Z_FRONT + 0.28],
        ],
        0.036,
        8,
        cBronze,
        { groundY: 0 }
      );
    }

    // Hollow walkable interior vestibule tunnel ribs (Z: 9.0..14.5, clear width 5.4m, clear height 4.6m)
    const vestSteps = 4;
    for (let i = 0; i < vestSteps; i++) {
      const vz = Z_FRONT - 0.4 - i * ((VESTIBULE_D - 0.8) / (vestSteps - 1));
      // Coffered vestibule framing ribs strictly outside clear opening
      pWood.get(40).addBox(0, ENTRANCE_H + 0.24, vz, ENTRANCE_W + 0.6, 0.34, 0.32, cParota, { groundY: 0 });
      pAmber.get(30).addBox(0, ENTRANCE_H + 0.06, vz, ENTRANCE_W - 0.3, 0.04, 0.12, cWarmAmberGlow, { groundY: 0, aoStrength: 0.04 });
      for (const side of [-1, 1]) {
        pCantera.get(40).addBox(side * (halfW + 0.22), ENTRANCE_H * 0.5, vz, 0.36, ENTRANCE_H, 0.34, cCantera, { groundY: 0 });
      }
    }
    // Vestibule ceiling soffit deck (above clear height Y=4.76)
    pWood.get(40).addBox(0, ENTRANCE_H + 0.48, Z_FRONT - VESTIBULE_D * 0.5, ENTRANCE_W + 1.0, 0.18, VESTIBULE_D, shadeColor(cParota, 0.86), { groundY: 0 });

    // Sculpted crest pediment above entrance on +Z facade
    pCantera.get(80).addCorniceProfile(-4.6, 8.9, Z_FRONT + 0.2, 9.2, 0.55, null, cCantera, { groundY: 0 });
    pBrick.get(80).addBox(0, 10.1, Z_FRONT, 8.4, 1.9, WALL_T + 0.22, cTerracotta, { groundY: 0 });
    pBrass.get(80).addRing(0, 10.0, Z_FRONT + 0.42, 0.55, 0.78, 0.14, 18, cBrass, { groundY: 0 });
    pAmber.get(60).addCylinder(0, 10.02, Z_FRONT + 0.40, 0.52, 0.52, 0.08, 16, cWarmOrangeGlow, { groundY: 0, aoStrength: 0.05 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Perimeter_Walls_With_Open_Portals
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const pCantera = createPrimPool(grp, mCantera, "wall_cantera");
    const pBrick = createPrimPool(grp, mBrick, "wall_brick");
    const pBronze = createPrimPool(grp, mBronze, "wall_metal");
    const pBrass = createPrimPool(grp, mBrass, "wall_brass");
    const pGlass = createPrimPool(grp, mGlass, "wall_glass");

    const halfEnt = ENTRANCE_W * 0.5; // 2.7m
    const frontWingW = W_HALF - halfEnt; // 16.5m each side

    // FRONT (+Z) facade wings (left and right of entrance_main — NO geometry blocking X:[-2.7, 2.7], Y:[0, 4.6])
    for (const side of [-1, 1]) {
      const cx = side * (halfEnt + frontWingW * 0.5);
      // Basalt/brick wainscot plinth
      pBrick.get(40).addBox(cx, 0.65, Z_FRONT, frontWingW, 1.3, WALL_T + 0.14, cTerracotta, { groundY: 0 });
      // Main plaster wall
      pCantera.get(40).addBox(cx, 1.3 + (HALL_H - 1.3) * 0.5, Z_FRONT, frontWingW, HALL_H - 1.3, WALL_T, cCantera, { groundY: 0 });
      // Upper parapet wall
      pBrick.get(40).addBox(cx, HALL_H + 0.48, Z_FRONT, frontWingW, 0.96, WALL_T + 0.08, cTerracotta, { groundY: 0 });
      // Molding cornice (centered at cx)
      pCantera.get(160).addCorniceProfile(cx, HALL_H - 0.15, Z_FRONT + 0.25, frontWingW, 0.42, null, cCantera, { groundY: 0 });
      // Stringcourse at mezzanine level
      pBrick.get(40).addBox(cx, MEZZ_Y, Z_FRONT + 0.34, frontWingW, 0.28, 0.22, cTerracotta, { groundY: 0 });

      // Stepped pilasters dividing 3 bays per wing
      for (const pxOff of [3.5, 8.8, 14.1, 18.8]) {
        const px = side * pxOff;
        pCantera.get(40).addBox(px, HALL_H * 0.5, Z_FRONT + 0.34, 0.72, HALL_H, 0.28, shadeColor(cCantera, 0.92), { groundY: 0 });
        pBrick.get(40).addBox(px, HALL_H + 0.55, Z_FRONT + 0.32, 0.88, 1.15, 0.36, cTerracotta, { groundY: 0 });
        pBrass.get(30).addBox(px, HALL_H + 1.18, Z_FRONT + 0.32, 0.96, 0.12, 0.44, cBrass, { groundY: 0 });
      }

      // Ground-floor & upper-floor recessed windows + Juliet balconies
      for (const wxOff of [6.15, 11.45, 16.45]) {
        const wx = side * wxOff;
        addWindowOpeningPanel(pCantera, pCantera, pBronze, pGlass, wx, 1.55, Z_FRONT + WALL_T * 0.5, 2.8, 2.55, "+Z", cCantera, cTerracotta, cBronze, cWindowGlass);
        addWindowOpeningPanel(pCantera, pCantera, pBronze, pGlass, wx, 5.45, Z_FRONT + WALL_T * 0.5, 2.8, 2.85, "+Z", cCantera, cTerracotta, cBronze, cWindowGlass);
        addJulietBalcony(pBronze, pCantera, wx, 5.42, Z_FRONT + WALL_T * 0.5, 3.05, true, 1, cBronze, cCantera);
      }
    }

    // REAR (-Z) facade split around open rear cultural portal (X: [-2.4, +2.4], Y: [0, 4.4])
    const rearHalf = 2.4;
    const rearWingW = W_HALF - rearHalf;
    // Upper transom above rear portal
    pCantera.get(40).addBox(0, 4.4 + (HALL_H - 4.4) * 0.5, Z_BACK, rearHalf * 2, HALL_H - 4.4, WALL_T, cCantera, { groundY: 0 });
    pBrick.get(40).addBox(0, HALL_H + 0.45, Z_BACK, rearHalf * 2 + 1.6, 0.9, WALL_T + 0.1, cTerracotta, { groundY: 0 });
    pCantera.get(280).addArch(0, 4.4, Z_BACK, rearHalf * 2 + 0.2, 2.4, WALL_T + 0.3, 0.44, 16, cTerracotta, { groundY: 0 });

    for (const side of [-1, 1]) {
      const cx = side * (rearHalf + rearWingW * 0.5);
      pBrick.get(40).addBox(cx, 0.65, Z_BACK, rearWingW, 1.3, WALL_T + 0.14, cTerracotta, { groundY: 0 });
      pCantera.get(40).addBox(cx, 1.3 + (HALL_H - 1.3) * 0.5, Z_BACK, rearWingW, HALL_H - 1.3, WALL_T, cCantera, { groundY: 0 });
      pBrick.get(40).addBox(cx, HALL_H + 0.45, Z_BACK, rearWingW, 0.9, WALL_T + 0.08, cTerracotta, { groundY: 0 });
      pCantera.get(40).addBox(cx, HALL_H - 0.12, Z_BACK - 0.26, rearWingW, 0.28, 0.38, cCantera, { groundY: 0 });
      for (const wxOff of [6.0, 11.4, 16.4]) {
        const wx = side * wxOff;
        addWindowOpeningPanel(pCantera, pCantera, pBronze, pGlass, wx, 1.6, Z_BACK - WALL_T * 0.5, 2.6, 2.5, "-Z", cCantera, cTerracotta, cBronze, cWindowGlass);
        addWindowOpeningPanel(pCantera, pCantera, pBronze, pGlass, wx, 5.45, Z_BACK - WALL_T * 0.5, 2.6, 2.8, "-Z", cCantera, cTerracotta, cBronze, cWindowGlass);
      }
    }

    // SIDE (+/- X) facades, each split around an open cross-corridor portal (Z: [-2.2, +2.2], Y: [0, 4.2])
    const sideHalfPortal = 2.2;
    const zCenter = (Z_FRONT + Z_BACK) * 0.5;
    const sideLenN = (Z_FRONT - sideHalfPortal);
    const sideLenS = (Math.abs(Z_BACK) - sideHalfPortal);

    for (const sx of [-1, 1]) {
      const wx = sx * W_HALF;
      // Portal header
      pCantera.get(40).addBox(wx, 4.2 + (HALL_H - 4.2) * 0.5, 0, WALL_T, HALL_H - 4.2, sideHalfPortal * 2, cCantera, { groundY: 0 });
      pBrick.get(40).addBox(wx, HALL_H + 0.45, 0, WALL_T + 0.08, 0.9, sideHalfPortal * 2 + 1.4, cTerracotta, { groundY: 0 });
      // Side portal masonry jambs
      for (const zs of [-1, 1]) {
        pBrick.get(40).addBox(wx + sx * 0.12, 2.1, zs * (sideHalfPortal + 0.34), WALL_T + 0.28, 4.2, 0.68, cTerracotta, { groundY: 0 });
      }
      // +Z side wing
      const czP = sideHalfPortal + sideLenN * 0.5;
      pBrick.get(40).addBox(wx, 0.65, czP, WALL_T + 0.14, 1.3, sideLenN, cTerracotta, { groundY: 0 });
      pCantera.get(40).addBox(wx, 1.3 + (HALL_H - 1.3) * 0.5, czP, WALL_T, HALL_H - 1.3, sideLenN, cCantera, { groundY: 0 });
      pBrick.get(40).addBox(wx, HALL_H + 0.45, czP, WALL_T + 0.08, 0.9, sideLenN, cTerracotta, { groundY: 0 });
      // -Z side wing
      const czN = -sideHalfPortal - sideLenS * 0.5;
      pBrick.get(40).addBox(wx, 0.65, czN, WALL_T + 0.14, 1.3, sideLenS, cTerracotta, { groundY: 0 });
      pCantera.get(40).addBox(wx, 1.3 + (HALL_H - 1.3) * 0.5, czN, WALL_T, HALL_H - 1.3, sideLenS, cCantera, { groundY: 0 });
      pBrick.get(40).addBox(wx, HALL_H + 0.45, czN, WALL_T + 0.08, 0.9, sideLenS, cTerracotta, { groundY: 0 });

      // Side pilasters & tall arched windows
      for (const wz of [-11.5, -5.8, 5.8, 11.2]) {
        addWindowOpeningPanel(pCantera, pCantera, pBronze, pGlass, wx + sx * WALL_T * 0.5, 1.6, wz, 2.7, 2.5, sx > 0 ? "+X" : "-X", cCantera, cTerracotta, cBronze, cWindowGlass);
        addWindowOpeningPanel(pCantera, pCantera, pBronze, pGlass, wx + sx * WALL_T * 0.5, 5.45, wz, 2.7, 2.8, sx > 0 ? "+X" : "-X", cCantera, cTerracotta, cBronze, cWindowGlass);
        addJulietBalcony(pBronze, pCantera, wx + sx * WALL_T * 0.5, 5.42, wz, 2.9, false, sx, cBronze, cCantera);
      }

      // Corner brick quoins & stepped turret caps
      for (const cz of [Z_FRONT, Z_BACK]) {
        pBrick.get(40).addBox(wx, HALL_H + 0.9, cz, 1.35, 1.85, 1.35, cTerracotta, { groundY: 0 });
        pCantera.get(40).addBox(wx, HALL_H + 1.88, cz, 1.52, 0.22, 1.52, cCantera, { groundY: 0 });
        pBrass.get(30).addBox(wx, HALL_H + 2.02, cz, 1.1, 0.14, 1.1, cBrass, { groundY: 0 });
      }
    }
    void zCenter;

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Structural_Columns_And_Arches
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const pCantera = createPrimPool(grp, mCantera, "col_cantera");
    const pBrick = createPrimPool(grp, mBrick, "col_brick");
    const pBrass = createPrimPool(grp, mBrass, "col_brass");
    const pBronze = createPrimPool(grp, mBronze, "col_bronze");

    const colXs = [-12.8, -6.4, 6.4, 12.8];
    const colZs = [-11.0, -5.5, 0.0, 5.5, 11.0];

    for (const cx of colXs) {
      for (const cz of colZs) {
        // Skip interior columns right inside the front vestibule opening
        if (Math.abs(cx) < 7.0 && cz > 9.0) {
          // Keep nave flanking columns at X = +-6.4, Z = 11.0 (they frame the vestibule!)
        }
        const isNave = Math.abs(cx) < 8.0;
        const colH = isNave ? 8.6 : 4.25;
        const rBase = isNave ? 0.42 : 0.32;
        const rTop = isNave ? 0.36 : 0.28;

        // Chamfered plinth & molded base
        pBronze.get(40).addBox(cx, 0.22, cz, rBase * 2.55, 0.44, rBase * 2.55, cBronze, { groundY: 0 });
        pCantera.get(40).addBox(cx, 0.56, cz, rBase * 2.3, 0.24, rBase * 2.3, cCantera, { groundY: 0 });
        pBrass.get(60).addRing(cx, 0.68, cz, rBase * 0.78, rBase * 1.12, 0.10, 16, cBrass, { groundY: 0 });

        // Fluted neoclassical column shaft
        pCantera.get(380).addCylinder(cx, 0.78, cz, rBase, rTop, colH - 1.25, 16, cCantera, {
          flutes: 14,
          fluteDepth: 0.08,
          entasis: 0.025,
          rings: 2,
          groundY: 0,
        });

        // Astragal ring, capital & abacus
        pBrass.get(60).addRing(cx, colH - 0.50, cz, rTop * 0.82, rTop * 1.16, 0.09, 16, cBrass, { groundY: 0 });
        pCantera.get(120).addCylinder(cx, colH - 0.42, cz, rTop * 1.05, rTop * 1.48, 0.32, 12, shadeColor(cCantera, 1.03), { groundY: 0 });
        pBrick.get(40).addBox(cx, colH - 0.04, cz, rTop * 2.9, 0.18, rTop * 2.9, cTerracotta, { groundY: 0 });
      }
    }

    // Longitudinal colonnade arches along central nave X = +-6.4 (lower and upper tiers)
    for (const cx of [-6.4, 6.4]) {
      for (let i = 0; i < colZs.length - 1; i++) {
        const zMid = (colZs[i] + colZs[i + 1]) * 0.5;
        const span = colZs[i + 1] - colZs[i];
        // Rotate arch around Y by 90 deg so it spans along Z? GltfSceneBuilder addArch spans along X; use opts.yaw
        pBrick.get(360).addArch(cx, 4.1, zMid, span - 0.4, 2.2, 0.62, 0.38, 16, cTerracotta, { yaw: Math.PI * 0.5, groundY: 0 });
        pCantera.get(360).addArch(cx, 7.6, zMid, span - 0.4, 1.9, 0.52, 0.34, 16, cCantera, { yaw: Math.PI * 0.5, groundY: 0 });
        // Keystone accent
        pBrass.get(40).addBox(cx, 6.18, zMid, 0.72, 0.38, 0.36, cBrass, { groundY: 0 });
        pBrass.get(40).addBox(cx, 9.40, zMid, 0.62, 0.34, 0.34, cBrass, { groundY: 0 });
      }
    }

    // Transverse arcade arches connecting nave columns to outer columns across aisles
    for (const cz of colZs) {
      for (const side of [-1, 1]) {
        pBrick.get(320).addArch(side * 9.6, 4.15, cz, 5.7, 1.85, 0.52, 0.36, 14, cTerracotta, { groundY: 0 });
        pCantera.get(320).addArch(side * 15.8, 4.15, cz, 5.4, 1.75, 0.48, 0.34, 14, cCantera, { groundY: 0 });
      }
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Mezzanine_And_Stair_Core
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const pCantera = createPrimPool(grp, mCantera, "mezz_slab");
    const pWood = createPrimPool(grp, mWood, "mezz_wood");
    const pBronze = createPrimPool(grp, mBronze, "mezz_iron");
    const pBrass = createPrimPool(grp, mBrass, "mezz_brass");

    const deckT = 0.36;
    const deckCy = MEZZ_Y - deckT * 0.5;

    // West (-X) and East (+X) mezzanine decks (X: +-6.4 .. +-18.9, Z: -14.9 .. +14.2)
    for (const side of [-1, 1]) {
      pCantera.get(40).addBox(side * 12.65, deckCy, -0.35, 12.5, deckT, 29.1, shadeColor(cCantera, 0.96), { groundY: 0 });
      // Parota wood flooring trim on mezzanine top
      pWood.get(40).addBox(side * 12.65, MEZZ_Y + 0.02, -0.35, 12.3, 0.04, 28.9, shadeColor(cParota, 0.9), { groundY: 0, skipBottom: true });

      // Ornamental iron guardrail along central atrium edge (X = side * 6.55)
      const rx = side * 6.55;
      pWood.get(40).addBox(rx, MEZZ_Y + 1.06, -0.35, 0.14, 0.08, 28.8, cParota, { groundY: 0 });
      pBronze.get(40).addBox(rx, MEZZ_Y + 0.18, -0.35, 0.06, 0.05, 28.8, cBronze, { groundY: 0 });
      pBronze.get(40).addBox(rx, MEZZ_Y + 0.96, -0.35, 0.06, 0.04, 28.8, cBronze, { groundY: 0 });

      for (let z = -14.4; z <= 13.8; z += 0.42) {
        const isPost = Math.abs(z % 2.1) < 0.25;
        pBronze.get(24).addBox(rx, MEZZ_Y + 0.56, z, isPost ? 0.085 : 0.032, 0.96, isPost ? 0.085 : 0.032, cBronze, { groundY: 0 });
        if (isPost) {
          pBrass.get(60).addSphere(rx, MEZZ_Y + 1.15, z, 0.065, 0.075, 0.065, 6, 8, cBrass, { groundY: 0 });
        }
      }
    }

    // Rear (-Z) connecting mezzanine bridge across the nave (X: -6.4..+6.4, Z: -14.9..-10.6)
    pCantera.get(40).addBox(0, deckCy, -12.75, 12.8, deckT, 4.3, cCantera, { groundY: 0 });
    pWood.get(40).addBox(0, MEZZ_Y + 0.02, -12.75, 12.6, 0.04, 4.1, shadeColor(cParota, 0.9), { groundY: 0, skipBottom: true });
    // Rear bridge balustrade facing +Z atrium
    pWood.get(40).addBox(0, MEZZ_Y + 1.06, -10.75, 12.8, 0.08, 0.14, cParota, { groundY: 0 });
    pBronze.get(40).addBox(0, MEZZ_Y + 0.18, -10.75, 12.8, 0.05, 0.06, cBronze, { groundY: 0 });
    for (let x = -6.2; x <= 6.21; x += 0.42) {
      pBronze.get(24).addBox(x, MEZZ_Y + 0.56, -10.75, 0.032, 0.96, 0.032, cBronze, { groundY: 0 });
    }

    // Two symmetric open architectural staircases ascending from Y=0.0 (Z=+1.5) to Y=4.6 (Z=-8.5)
    // Placed along the side aisles (X = +-9.6) so central promenade stays wide open!
    const numSteps = 22;
    const stairStartZ = 1.5;
    const stairEndZ = -8.5;
    const stairW = 2.0;
    const stepRise = MEZZ_Y / numSteps;
    const stepRun = (stairStartZ - stairEndZ) / numSteps;

    for (const side of [-1, 1]) {
      const sx = side * 9.6;
      // Twin diagonal steel stringers
      for (const railSide of [-1, 1]) {
        const rx = sx + railSide * (stairW * 0.5 - 0.06);
        pBronze.get(60).addTube(
          [
            [rx, 0.1, stairStartZ],
            [rx, MEZZ_Y - 0.12, stairEndZ],
          ],
          0.09,
          8,
          cBronze,
          { groundY: 0 }
        );
        // Sloped timber handrail
        pWood.get(60).addTube(
          [
            [rx, 1.05, stairStartZ],
            [rx, MEZZ_Y + 1.05, stairEndZ],
          ],
          0.055,
          8,
          cParota,
          { groundY: 0 }
        );
      }

      // Cantilevered parota treads, brass nosings, and balusters
      for (let i = 0; i < numSteps; i++) {
        const y = (i + 1) * stepRise;
        const z = stairStartZ - (i + 0.5) * stepRun;
        pWood.get(30).addBox(sx, y - 0.035, z, stairW, 0.07, stepRun + 0.05, cParota, { groundY: 0 });
        pBrass.get(24).addBox(sx, y - 0.008, z + stepRun * 0.48, stairW - 0.08, 0.02, 0.04, cBrass, { groundY: 0 });
        if (i % 2 === 0) {
          for (const railSide of [-1, 1]) {
            const bx = sx + railSide * (stairW * 0.5 - 0.06);
            pBronze.get(24).addBox(bx, y + 0.5, z, 0.034, 1.0, 0.034, cBronze, { groundY: 0 });
          }
        }
      }
      // Mid-landing support column at Z=-3.5
      pBronze.get(60).addCylinder(sx, 0, -3.5, 0.14, 0.12, MEZZ_Y * 0.48, 12, cBronze, { groundY: 0 });
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Skylight_Or_Ceiling_Ribs (peaking at Y=14.0m exact)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const pBronze = createPrimPool(grp, mBronze, "roof_steel");
    const pTerracotta = createPrimPool(grp, mBrick, "roof_tile");
    const pWood = createPrimPool(grp, mWood, "roof_coffer");
    const pGlass = createPrimPool(grp, mGlass, "skylight_glass");
    const pBrass = createPrimPool(grp, mBrass, "roof_brass");
    const pCantera = createPrimPool(grp, mCantera, "roof_parapet");

    // Solid side-aisle azotea roof slabs (X: +-6.2 .. +-19.5, Y = 9.95m)
    for (const side of [-1, 1]) {
      pTerracotta.get(40).addBox(side * 12.85, 10.05, -0.35, 13.3, 0.34, 30.2, cTerracotta, { groundY: 9.8 });
      // Interior coffered parota ceiling panels underneath side roofs
      for (let bx = 0; bx < 3; bx++) {
        for (let bz = -3; bz <= 3; bz++) {
          const cx = side * (8.4 + bx * 3.8);
          const cz = bz * 3.9 - 0.3;
          pWood.get(30).addBox(cx, 9.76, cz, 3.35, 0.14, 3.45, shadeColor(cParota, 0.85), { groundY: 0 });
          pWood.get(30).addBox(cx, 9.64, cz, 2.55, 0.10, 2.65, shadeColor(cParota, 0.72), { groundY: 0 });
        }
      }
      // Low-profile exterior solar thermal panels on azotea
      for (let sz = -9.0; sz <= 9.0; sz += 6.0) {
        pBronze.get(40).addBox(side * 14.5, 10.55, sz, 3.4, 0.18, 2.2, shadeColor(cBronze, 1.15), { groundY: 10.2 });
        pBrass.get(30).addBox(side * 14.5, 10.66, sz, 3.1, 0.04, 1.9, shadeColor(cBrass, 0.65), { groundY: 10.2 });
      }
    }

    // Front & rear flat nave gable end roof decks closing the gap to the clerestory monitor
    pTerracotta.get(40).addBox(0, 10.05, 13.2, 13.0, 0.34, 3.2, cTerracotta, { groundY: 9.8 });
    pTerracotta.get(40).addBox(0, 10.05, -13.9, 13.0, 0.34, 3.2, cTerracotta, { groundY: 9.8 });

    // Raised clerestory skylight monitor over central nave (X: -6.2..+6.2, Z: -12.3..+11.6, Y: 10.1..14.0m)
    const skyBaseY = 10.1;
    const skyEaveY = 11.45;
    const skyRidgeY = 14.0;
    const skyHalfX = 6.2;
    const skyLenZ = 23.9;
    const skyCenterZ = -0.35;

    // Clerestory vertical glazed louver walls
    for (const side of [-1, 1]) {
      pGlass.get(40).addBox(side * skyHalfX, (skyBaseY + skyEaveY) * 0.5, skyCenterZ, 0.08, skyEaveY - skyBaseY, skyLenZ, cSkylightGlass, { groundY: 0 });
      pBronze.get(40).addBox(side * skyHalfX, skyEaveY, skyCenterZ, 0.28, 0.26, skyLenZ + 0.4, cBronze, { groundY: 0 });
      pBronze.get(40).addBox(side * skyHalfX, skyBaseY + 0.1, skyCenterZ, 0.32, 0.24, skyLenZ + 0.4, cBronze, { groundY: 0 });
    }
    // End clerestory tympanums
    for (const endZ of [-12.3, 11.6]) {
      pGlass.get(40).addBox(0, (skyBaseY + skyEaveY) * 0.5, endZ, skyHalfX * 2, skyEaveY - skyBaseY, 0.08, cSkylightGlass, { groundY: 0 });
      pBronze.get(40).addBox(0, skyEaveY, endZ, skyHalfX * 2 + 0.2, 0.26, 0.28, cBronze, { groundY: 0 });
    }

    // Sloped translucent gabled skylight glazing planes
    const slopeDx = skyHalfX;
    const slopeDy = skyRidgeY - skyEaveY;
    const slopeLen = Math.hypot(slopeDx, slopeDy);
    const slopeAng = Math.atan2(slopeDy, slopeDx);
    for (const side of [-1, 1]) {
      const mx = side * slopeDx * 0.5;
      const my = (skyEaveY + skyRidgeY) * 0.5;
      // Add sloped glass strips along Z
      const segsZ = 8;
      const segLen = skyLenZ / segsZ;
      for (let i = 0; i < segsZ; i++) {
        const z0 = -12.3 + i * segLen;
        const z1 = z0 + segLen;
        pGlass.get(20).addFlatQuad(
          [side * skyHalfX, skyEaveY, z0],
          [0, skyRidgeY, z0],
          [0, skyRidgeY, z1],
          [side * skyHalfX, skyEaveY, z1],
          cSkylightGlass,
          { groundY: 0, aoStrength: 0.06 }
        );
      }
      void mx; void my; void slopeLen; void slopeAng;
    }

    // Ridge monitor cap beam (peaks strictly at Y = 14.00m)
    pBronze.get(40).addBox(0, skyRidgeY - 0.10, skyCenterZ, 0.42, 0.20, skyLenZ + 0.6, cBronze, { groundY: 0 });
    pBrass.get(30).addBox(0, skyRidgeY - 0.24, skyCenterZ, 0.24, 0.08, skyLenZ + 0.4, cBrass, { groundY: 0 });

    // Exposed architectural steel roof trusses every 3.4m across the skylight nave
    const trussCount = 8;
    for (let i = 0; i < trussCount; i++) {
      const tz = -12.2 + (i * 23.7) / (trussCount - 1);
      // Lower horizontal tie-beam
      pBronze.get(40).addBox(0, skyBaseY - 0.15, tz, skyHalfX * 2 + 0.4, 0.22, 0.22, cBronze, { groundY: 0 });
      // Upper diagonal rafters
      for (const side of [-1, 1]) {
        pBronze.get(40).addTube(
          [
            [side * skyHalfX, skyEaveY, tz],
            [0, skyRidgeY - 0.12, tz],
          ],
          0.11,
          8,
          cBronze,
          { groundY: 0 }
        );
        // Vertical clerestory stanchion
        pBronze.get(40).addBox(side * skyHalfX, (skyBaseY + skyEaveY) * 0.5, tz, 0.22, skyEaveY - skyBaseY + 0.3, 0.22, cBronze, { groundY: 0 });
        // Web diagonal struts
        pBronze.get(40).addTube(
          [
            [side * 3.1, skyBaseY - 0.15, tz],
            [side * 3.1, (skyEaveY + skyRidgeY) * 0.5 - 0.08, tz],
          ],
          0.065,
          6,
          cBronze,
          { groundY: 0 }
        );
        pBronze.get(40).addTube(
          [
            [0, skyBaseY - 0.15, tz],
            [side * 3.1, (skyEaveY + skyRidgeY) * 0.5 - 0.08, tz],
          ],
          0.055,
          6,
          cBronze,
          { groundY: 0 }
        );
      }
      // Central king post
      pBronze.get(40).addBox(0, (skyBaseY + skyRidgeY) * 0.5 - 0.1, tz, 0.14, skyRidgeY - skyBaseY - 0.15, 0.14, cBronze, { groundY: 0 });
      pBrass.get(30).addBox(0, skyBaseY - 0.15, tz, 0.34, 0.34, 0.34, cBrass, { groundY: 0 });
    }

    // Rainwater copper-trimmed downspouts tucked inside wall corners
    for (const sx of [-1, 1]) {
      for (const sz of [-14.7, 14.0]) {
        pCantera.get(30).addCylinder(sx * 18.6, 0.0, sz, 0.11, 0.11, 9.8, 10, shadeColor(cBronze, 1.15), { groundY: 0 });
      }
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Interior_Displays_Benches_Fixtures
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const pWood = createPrimPool(grp, mWood, "fix_wood");
    const pBrick = createPrimPool(grp, mBrick, "fix_brick");
    const pCantera = createPrimPool(grp, mCantera, "fix_cantera");
    const pBronze = createPrimPool(grp, mBronze, "fix_bronze");
    const pBrass = createPrimPool(grp, mBrass, "fix_brass");
    const pFol = createPrimPool(grp, mFoliage, "fix_foliage");

    // Public parota-wood & wrought-iron benches lining the central cultural promenade
    // (Positioned at X = +-4.1, leaving central 6.4m sightline wide open!)
    for (const bz of [-8.2, -3.0, 3.0, 8.2]) {
      for (const side of [-1, 1]) {
        addPublicBench(pWood, pBronze, side * 4.4, 0.045, bz, 2.25, side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, cParota, cBronze);
      }
    }

    // Flanking indoor botanical planters along the promenade edge (X = +-4.6, Z = +-5.5)
    const planterCoords = [
      [-4.6, -5.5], [4.6, -5.5],
      [-4.6, 5.5], [4.6, 5.5],
    ];
    for (let i = 0; i < planterCoords.length; i++) {
      const [px, pz] = planterCoords[i];
      pCantera.get(120).addRing(px, 0.045, pz, 0.55, 0.78, 0.62, 16, cCantera, { groundY: 0 });
      pBrick.get(80).addRing(px, 0.64, pz, 0.52, 0.82, 0.08, 16, cTerracotta, { groundY: 0 });
      pWood.get(40).addCylinder(px, 0.08, pz, 0.53, 0.53, 0.44, 12, cSoil, { groundY: 0 });
      pFol.get(2200).addTreeCluster(
        px,
        0.52,
        pz,
        2,
        0.48,
        3.2 + (i % 2) * 0.4,
        cParota,
        shadeColor(cAgave, 0.96 + (i % 2) * 0.14),
        { seed: 910 + i * 29, trunkSegs: 7, canopyLatSegs: 7, canopyLonSegs: 9, groundY: 0.4 }
      );
    }

    // Artisan market stalls tucked cleanly inside the outer side aisles (X = +-15.4)
    const stallZs = [-11.5, -6.2, 6.2, 11.2];
    const canopyCols = [cTerracotta, cAgave, cBrass, shadeColor(cParota, 0.82)];
    for (const side of [-1, 1]) {
      const sx = side * 15.6;
      for (let i = 0; i < stallZs.length; i++) {
        const sz = stallZs[i];
        const colCanopy = canopyCols[(i + (side > 0 ? 1 : 0)) % canopyCols.length];
        // Stall brick & wood counter
        pBrick.get(40).addBox(sx, 0.52, sz, 1.15, 0.96, 3.6, shadeColor(cTerracotta, 0.94), { groundY: 0 });
        pWood.get(40).addBox(sx, 1.04, sz, 1.38, 0.09, 3.85, cParota, { groundY: 0 });
        // Rear wooden shelving display unit
        const backX = sx + side * 1.45;
        pWood.get(40).addBox(backX, 1.35, sz, 0.48, 2.6, 3.5, shadeColor(cParota, 0.82), { groundY: 0 });
        for (const shY of [0.85, 1.45, 2.05]) {
          pWood.get(30).addBox(backX - side * 0.18, shY, sz, 0.42, 0.06, 3.4, cParota, { groundY: 0 });
        }
        // Overhead steel canopy posts & pitched awning
        for (const pz of [-1.7, 1.7]) {
          pBronze.get(30).addCylinder(sx - side * 0.52, 1.05, sz + pz, 0.045, 0.04, 1.85, 8, cBronze, { groundY: 0 });
        }
        pBrick.get(40).addBox(sx + side * 0.2, 2.95, sz, 2.2, 0.14, 3.9, colCanopy, { groundY: 0 });

        // Ceramic pottery vessels displayed on counter & shelves
        for (let v = -1; v <= 1; v++) {
          const vz = sz + v * 0.95;
          const vCol = v === 0 ? cCantera : v < 0 ? cTerracotta : cAgave;
          addCeramicVessel(v === 0 ? pCantera : v < 0 ? pBrick : pFol, sx, 1.08, vz, 0.55 + hash01(i * 11 + v) * 0.28, vCol);
        }
      }
    }

    // Mezzanine café tables & stools along the -X and +X upper galleries (X = +-8.2)
    for (const side of [-1, 1]) {
      for (const tz of [-11.5, -6.5, 4.5, 9.5]) {
        const tx = side * 8.1;
        // Lathed café table base
        pBronze.get(90).addCylinder(tx, MEZZ_Y + 0.04, tz, 0.28, 0.18, 0.08, 12, cBronze, { groundY: MEZZ_Y });
        pBronze.get(60).addCylinder(tx, MEZZ_Y + 0.12, tz, 0.05, 0.05, 0.72, 10, cBronze, { groundY: MEZZ_Y });
        pWood.get(90).addCylinder(tx, MEZZ_Y + 0.84, tz, 0.52, 0.52, 0.06, 16, cParota, { groundY: MEZZ_Y });
        // Two stools per table
        for (const dz of [-0.72, 0.72]) {
          pBronze.get(60).addCylinder(tx, MEZZ_Y + 0.04, tz + dz, 0.18, 0.12, 0.06, 10, cBronze, { groundY: MEZZ_Y });
          pBronze.get(50).addCylinder(tx, MEZZ_Y + 0.10, tz + dz, 0.035, 0.035, 0.44, 8, cBronze, { groundY: MEZZ_Y });
          pBrass.get(60).addCylinder(tx, MEZZ_Y + 0.54, tz + dz, 0.20, 0.20, 0.05, 12, cBrass, { groundY: MEZZ_Y });
        }
      }
    }

    // Cultural corridor framed exhibition easels along rear bridge overlook & near entry flanks
    for (const side of [-1, 1]) {
      const ex = side * 4.5;
      const ez = 11.4;
      pBronze.get(40).addBox(ex, 1.35, ez, 0.12, 2.6, 0.12, cBronze, { groundY: 0 });
      pWood.get(40).addBox(ex, 1.75, ez, 1.15, 1.45, 0.09, cCantera, { groundY: 0 });
      pBrass.get(40).addBox(ex, 1.75, ez + 0.05, 0.96, 1.24, 0.04, cAccent, { groundY: 0 });
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Amber_Lighting_Coves
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const pAmber = createPrimPool(grp, mAmberEmissive, "light_amber");
    const pOrange = createPrimPool(grp, mOrangeEmissive, "light_orange");
    const pBronze = createPrimPool(grp, mBronze, "light_bronze");
    const pBrass = createPrimPool(grp, mBrass, "light_brass");

    // Continuous warm amber indirect LED cove strips beneath mezzanine slab edges
    for (const side of [-1, 1]) {
      pAmber.get(30).addBox(side * 6.55, MEZZ_Y - 0.36, -0.35, 0.14, 0.06, 28.6, cWarmAmberGlow, { groundY: 0, aoStrength: 0.02 });
      pOrange.get(30).addBox(side * 12.65, MEZZ_Y - 0.38, -0.35, 0.16, 0.05, 28.4, cWarmOrangeGlow, { groundY: 0, aoStrength: 0.02 });
    }
    // Rear bridge underside cove strip
    pAmber.get(30).addBox(0, MEZZ_Y - 0.36, -10.75, 12.4, 0.06, 0.14, cWarmAmberGlow, { groundY: 0, aoStrength: 0.02 });

    // Clerestory skylight warm amber uplight coves (running along X = +-6.0, Y = 10.2m)
    for (const side of [-1, 1]) {
      pAmber.get(30).addBox(side * 5.95, 10.22, -0.35, 0.16, 0.09, 23.4, cWarmAmberGlow, { groundY: 0, aoStrength: 0.02 });
    }

    // 4 grand suspended wrought-iron & amber-glass chandeliers down the central nave
    for (const cz of [-8.4, -2.8, 2.8, 8.4]) {
      addPendantChandelier(pBronze, pBrass, pAmber, 0, 10.05, 7.35, cz, 0.92, cBronze, cBrass, cWarmAmberGlow);
    }

    // Smaller aisle pendant lamps hanging beneath mezzanine ceiling along X = +-13.0
    for (const side of [-1, 1]) {
      for (const lz of [-8.5, -2.8, 2.8, 8.5]) {
        pBronze.get(30).addCylinder(side * 13.0, 3.65, lz, 0.02, 0.02, 0.65, 6, cBronze, { groundY: 0 });
        pBrass.get(50).addCylinder(side * 13.0, 3.56, lz, 0.18, 0.08, 0.14, 10, cBrass, { groundY: 0 });
        pAmber.get(120).addSphere(side * 13.0, 3.45, lz, 0.14, 0.16, 0.14, 7, 10, cWarmAmberGlow, { groundY: 0, aoStrength: 0.02 });
      }
    }

    // Wall sconces flanking the interior nave columns & side/rear open portals
    for (const cz of [-11.0, -5.5, 0.0, 5.5, 11.0]) {
      for (const side of [-1, 1]) {
        addWallSconce(pBronze, pAmber, side * 6.02, 2.85, cz, -side, 0, cBronze, cWarmAmberGlow);
      }
    }
    // Rear portal exterior sconces
    for (const side of [-1, 1]) {
      addWallSconce(pBronze, pAmber, side * 3.0, 2.95, Z_BACK - 0.42, 0, -1, cBronze, cWarmAmberGlow);
      addWallSconce(pBronze, pAmber, sxSign(side) * (W_HALF + 0.42), 2.95, 2.9, side, 0, cBronze, cWarmAmberGlow);
      addWallSconce(pBronze, pAmber, sxSign(side) * (W_HALF + 0.42), 2.95, -2.9, side, 0, cBronze, cWarmAmberGlow);
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Assemble root node cleanly (NO duplicate names, NO mesh on root)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const allChildParts = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

  const orderedChildren = allChildParts.map((partName) => {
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
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...allChildParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: Z_FRONT,
        widthM: ENTRANCE_W,
        heightM: ENTRANCE_H,
        hollowDepthM: VESTIBULE_D,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

function sxSign(v) {
  return v >= 0 ? 1 : -1;
}

buildI52();
