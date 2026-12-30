#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C82
 * Parque Metropolitano Acceso Independencia Norte (Av. Independencia)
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
const SHARD_ID = "C82";
const BUILDER_NAME = "build_C82.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Independencia";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? raw.queue ?? []);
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

function addWindowBay(poolWall, poolFrame, poolGlass, cx, yBottom, cz, w, h, side, opts = {}) {
  // side: "+Z", "-Z", "+X", "-X"
  const recess = opts.recess ?? 0.22;
  const frameT = opts.frameT ?? 0.08;
  const sillH = opts.sillH ?? 0.14;
  const sillProj = opts.sillProj ?? 0.14;
  const colSill = opts.colSill;
  const colFrame = opts.colFrame;
  const colGlass = opts.colGlass;
  const withMullions = opts.withMullions ?? true;
  const withShutter = opts.withShutter ?? false;
  const colShutter = opts.colShutter ?? colFrame;

  const isZ = side === "+Z" || side === "-Z";
  const sign = side === "+Z" || side === "+X" ? 1 : -1;
  const cy = yBottom + h * 0.5;

  if (isZ) {
    // Glass slightly recessed inside wall plane
    poolGlass.get(32).addBox(cx, cy, cz - sign * (recess * 0.55), w - frameT * 1.6, h - frameT * 1.6, 0.06, colGlass, { groundY: 0.0 });
    // Frame perimeter
    poolFrame.get(160).addBox(cx, yBottom + h - frameT * 0.5, cz - sign * (recess * 0.25), w, frameT, recess * 0.65, colFrame);
    poolFrame.get(160).addBox(cx, yBottom + frameT * 0.5, cz - sign * (recess * 0.25), w, frameT, recess * 0.65, colFrame);
    poolFrame.get(160).addBox(cx - w * 0.5 + frameT * 0.5, cy, cz - sign * (recess * 0.25), frameT, h, recess * 0.65, colFrame);
    poolFrame.get(160).addBox(cx + w * 0.5 - frameT * 0.5, cy, cz - sign * (recess * 0.25), frameT, h, recess * 0.65, colFrame);
    if (withMullions) {
      poolFrame.get(80).addBox(cx, cy, cz - sign * (recess * 0.35), 0.055, h - frameT * 1.2, 0.08, colFrame);
      poolFrame.get(80).addBox(cx, cy + h * 0.12, cz - sign * (recess * 0.35), w - frameT * 1.2, 0.055, 0.08, colFrame);
    }
    // Sill & Lintel molding
    poolWall.get(80).addBox(cx, yBottom - sillH * 0.5, cz + sign * (sillProj * 0.5), w + 0.22, sillH, recess + sillProj, colSill);
    poolWall.get(80).addBox(cx, yBottom + h + 0.12, cz + sign * (sillProj * 0.35), w + 0.28, 0.18, recess + sillProj * 0.7, colSill);
    if (withShutter) {
      const shW = w * 0.24;
      poolFrame.get(64).addBox(cx - w * 0.5 - shW * 0.52, cy, cz + sign * 0.04, shW, h, 0.05, colShutter);
      poolFrame.get(64).addBox(cx + w * 0.5 + shW * 0.52, cy, cz + sign * 0.04, shW, h, 0.05, colShutter);
    }
  } else {
    poolGlass.get(32).addBox(cx - sign * (recess * 0.55), cy, cz, 0.06, h - frameT * 1.6, w - frameT * 1.6, colGlass, { groundY: 0.0 });
    poolFrame.get(160).addBox(cx - sign * (recess * 0.25), yBottom + h - frameT * 0.5, cz, recess * 0.65, frameT, w, colFrame);
    poolFrame.get(160).addBox(cx - sign * (recess * 0.25), yBottom + frameT * 0.5, cz, recess * 0.65, frameT, w, colFrame);
    poolFrame.get(160).addBox(cx - sign * (recess * 0.25), cy, cz - w * 0.5 + frameT * 0.5, recess * 0.65, h, frameT, colFrame);
    poolFrame.get(160).addBox(cx - sign * (recess * 0.25), cy, cz + w * 0.5 - frameT * 0.5, recess * 0.65, h, frameT, colFrame);
    if (withMullions) {
      poolFrame.get(80).addBox(cx - sign * (recess * 0.35), cy, cz, 0.08, h - frameT * 1.2, 0.055, colFrame);
      poolFrame.get(80).addBox(cx - sign * (recess * 0.35), cy + h * 0.12, cz, 0.08, 0.055, w - frameT * 1.2, colFrame);
    }
    poolWall.get(80).addBox(cx + sign * (sillProj * 0.5), yBottom - sillH * 0.5, cz, recess + sillProj, sillH, w + 0.22, colSill);
    poolWall.get(80).addBox(cx + sign * (sillProj * 0.35), yBottom + h + 0.12, cz, recess + sillProj * 0.7, 0.18, w + 0.28, colSill);
  }
}

function addBalcony(poolStone, poolIron, cx, yFloor, cz, width, depth, railH, side, colStone, colIron) {
  const isZ = side === "+Z" || side === "-Z";
  const sign = side === "+Z" || side === "+X" ? 1 : -1;
  const slabT = 0.16;

  if (isZ) {
    const zCenter = cz + sign * (depth * 0.5);
    poolStone.get(64).addBox(cx, yFloor - slabT * 0.5, zCenter, width, slabT, depth, colStone);
    // Corbel brackets under slab
    const corbelCount = Math.max(2, Math.floor(width / 1.4));
    for (let i = 0; i < corbelCount; i++) {
      const t = corbelCount === 1 ? 0.5 : i / (corbelCount - 1);
      const bx = cx - width * 0.4 + t * width * 0.8;
      poolStone.get(32).addBox(bx, yFloor - slabT - 0.16, cz + sign * (depth * 0.38), 0.14, 0.32, depth * 0.65, shadeColor(colStone, 0.92));
    }
    // Iron rails
    const zFront = cz + sign * (depth - 0.04);
    poolIron.get(120).addBox(cx, yFloor + railH, zFront, width, 0.055, 0.055, colIron);
    poolIron.get(120).addBox(cx, yFloor + 0.12, zFront, width, 0.04, 0.04, colIron);
    poolIron.get(80).addBox(cx - width * 0.5 + 0.03, yFloor + railH, zCenter, 0.055, 0.055, depth, colIron);
    poolIron.get(80).addBox(cx + width * 0.5 - 0.03, yFloor + railH, zCenter, 0.055, 0.055, depth, colIron);
    // Vertical balusters
    const balCount = Math.max(5, Math.floor(width / 0.24));
    for (let i = 0; i <= balCount; i++) {
      const bx = cx - width * 0.5 + 0.04 + (i / balCount) * (width - 0.08);
      poolIron.get(32).addBox(bx, yFloor + railH * 0.5, zFront, 0.028, railH, 0.028, colIron);
    }
    // Side balusters
    const sideCount = 3;
    for (let i = 1; i < sideCount; i++) {
      const bz = cz + sign * (i / sideCount) * depth;
      poolIron.get(32).addBox(cx - width * 0.5 + 0.03, yFloor + railH * 0.5, bz, 0.028, railH, 0.028, colIron);
      poolIron.get(32).addBox(cx + width * 0.5 - 0.03, yFloor + railH * 0.5, bz, 0.028, railH, 0.028, colIron);
    }
  } else {
    const xCenter = cx + sign * (depth * 0.5);
    poolStone.get(64).addBox(xCenter, yFloor - slabT * 0.5, cz, depth, slabT, width, colStone);
    const xFront = cx + sign * (depth - 0.04);
    poolIron.get(120).addBox(xFront, yFloor + railH, cz, 0.055, 0.055, width, colIron);
    poolIron.get(120).addBox(xFront, yFloor + 0.12, cz, 0.04, 0.04, width, colIron);
    poolIron.get(80).addBox(xCenter, yFloor + railH, cz - width * 0.5 + 0.03, depth, 0.055, 0.055, colIron);
    poolIron.get(80).addBox(xCenter, yFloor + railH, cz + width * 0.5 - 0.03, depth, 0.055, 0.055, colIron);
    const balCount = Math.max(5, Math.floor(width / 0.24));
    for (let i = 0; i <= balCount; i++) {
      const bz = cz - width * 0.5 + 0.04 + (i / balCount) * (width - 0.08);
      poolIron.get(32).addBox(xFront, yFloor + railH * 0.5, bz, 0.028, railH, 0.028, colIron);
    }
  }
}

function addRooftopAzoteaDetails(poolWall, poolTerracotta, poolMetal, poolGlass, x0, x1, z0, z1, yRoof, cols, seed = 0) {
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const parapetH = 0.95;
  const parapetT = 0.34;
  const copingH = 0.12;

  // Waterproof elastomeric rooftop floor
  poolWall.get(32).addBox(cx, yRoof + 0.04, cz, w - 0.1, 0.08, d - 0.1, cols.elastomeric, { groundY: yRoof });

  // Perimeter parapet walls with terracotta coping
  poolWall.get(120).addBox(cx, yRoof + parapetH * 0.5, z0 + parapetT * 0.5, w, parapetH, parapetT, cols.parapet);
  poolWall.get(120).addBox(cx, yRoof + parapetH * 0.5, z1 - parapetT * 0.5, w, parapetH, parapetT, cols.parapet);
  poolWall.get(120).addBox(x0 + parapetT * 0.5, yRoof + parapetH * 0.5, cz, parapetT, parapetH, d - parapetT * 2, cols.parapet);
  poolWall.get(120).addBox(x1 - parapetT * 0.5, yRoof + parapetH * 0.5, cz, parapetT, parapetH, d - parapetT * 2, cols.parapet);

  poolTerracotta.get(120).addBox(cx, yRoof + parapetH + copingH * 0.5, z0 + parapetT * 0.5, w + 0.14, copingH, parapetT + 0.16, cols.terracotta);
  poolTerracotta.get(120).addBox(cx, yRoof + parapetH + copingH * 0.5, z1 - parapetT * 0.5, w + 0.14, copingH, parapetT + 0.16, cols.terracotta);
  poolTerracotta.get(120).addBox(x0 + parapetT * 0.5, yRoof + parapetH + copingH * 0.5, cz, parapetT + 0.16, copingH, d + 0.14, cols.terracotta);
  poolTerracotta.get(120).addBox(x1 - parapetT * 0.5, yRoof + parapetH + copingH * 0.5, cz, parapetT + 0.16, copingH, d + 0.14, cols.terracotta);

  // Pitched terracotta tile accent band on front edge
  if (w >= 8 && d >= 6) {
    poolTerracotta.get(1800).addPitchedTileRoof(cx, yRoof + 0.15, z1 - 1.9, Math.min(w - 2.0, 10.5), 1.35, 3.0, cols.tile, {
      ribCount: Math.min(18, Math.max(8, Math.floor(w / 0.7))),
      groundY: yRoof,
    });
  }

  // Skylight lantern
  if (w >= 7 && d >= 7) {
    const skX = cx + ((seed % 2 === 0 ? -1 : 1) * Math.min(w * 0.18, 2.2));
    const skZ = cz - 0.8;
    const skW = 3.2;
    const skD = 2.2;
    poolWall.get(64).addBox(skX, yRoof + 0.35, skZ, skW + 0.25, 0.55, skD + 0.25, cols.parapet);
    poolGlass.get(32).addBox(skX, yRoof + 0.72, skZ, skW, 0.24, skD, cols.skylight);
    for (let i = -2; i <= 2; i++) {
      poolMetal.get(32).addBox(skX + i * (skW / 5), yRoof + 0.78, skZ, 0.06, 0.28, skD + 0.06, cols.metal);
    }
  }

  // Solar water heater bank
  const shCount = w >= 12 ? 2 : 1;
  for (let i = 0; i < shCount; i++) {
    const hx = x0 + 2.4 + i * 2.8;
    const hz = z0 + 2.6;
    if (hx + 1.2 < x1 - 1.5 && hz + 1.2 < z1 - 2.0) {
      // Frame legs
      poolMetal.get(64).addBox(hx - 0.75, yRoof + 0.52, hz - 0.35, 0.08, 0.9, 0.08, cols.metal);
      poolMetal.get(64).addBox(hx + 0.75, yRoof + 0.52, hz - 0.35, 0.08, 0.9, 0.08, cols.metal);
      poolMetal.get(64).addBox(hx - 0.75, yRoof + 0.24, hz + 0.55, 0.08, 0.36, 0.08, cols.metal);
      poolMetal.get(64).addBox(hx + 0.75, yRoof + 0.24, hz + 0.55, 0.08, 0.36, 0.08, cols.metal);
      // Storage tank (horizontal cylinder approx via rotated rings / tube)
      poolMetal.get(160).addTube(
        [[hx - 0.85, yRoof + 1.02, hz - 0.35], [hx + 0.85, yRoof + 1.02, hz - 0.35]],
        0.26, 12, cols.tank, { capEnds: true }
      );
      // Collector tubes
      for (let t = -3; t <= 3; t++) {
        poolMetal.get(80).addTube(
          [[hx + t * 0.22, yRoof + 0.88, hz - 0.25], [hx + t * 0.22, yRoof + 0.32, hz + 0.78]],
          0.055, 8, cols.collector, { capEnds: true }
        );
      }
    }
  }

  // Tinaco water tank on masonry pedestal
  const tx = x1 - 2.4;
  const tz = z0 + 2.4;
  if (tx - 0.9 > x0 + 1.2 && tz + 0.9 < z1 - 1.5) {
    poolWall.get(32).addBox(tx, yRoof + 0.38, tz, 1.35, 0.65, 1.35, cols.parapet);
    poolMetal.get(220).addCylinder(tx, yRoof + 0.70, tz, 0.58, 0.56, 1.18, 16, cols.tinaco, { groundY: yRoof + 0.70 });
    poolMetal.get(120).addRing(tx, yRoof + 1.05, tz, 0.56, 0.61, 0.08, 16, shadeColor(cols.tinaco, 0.88));
    poolMetal.get(120).addRing(tx, yRoof + 1.48, tz, 0.55, 0.60, 0.08, 16, shadeColor(cols.tinaco, 0.88));
    poolMetal.get(90).addCylinder(tx, yRoof + 1.88, tz, 0.24, 0.20, 0.14, 12, shadeColor(cols.tinaco, 1.12));
  }

  // Screened HVAC unit with louver slats
  const hvX = cx + 2.2;
  const hvZ = cz + 0.2;
  if (hvX + 1.1 < x1 - 1.8 && hvX - 1.1 > x0 + 1.8 && hvZ + 1.0 < z1 - 2.2) {
    poolMetal.get(80).addBox(hvX, yRoof + 0.58, hvZ, 1.85, 0.98, 1.25, cols.hvac);
    for (let s = 0; s < 4; s++) {
      poolWall.get(40).addBox(hvX, yRoof + 0.28 + s * 0.28, hvZ - 0.82, 2.25, 0.08, 0.06, cols.parapet);
      poolWall.get(40).addBox(hvX, yRoof + 0.28 + s * 0.28, hvZ + 0.82, 2.25, 0.08, 0.06, cols.parapet);
    }
    poolMetal.get(120).addRing(hvX - 0.42, yRoof + 1.07, hvZ, 0.20, 0.34, 0.06, 14, cols.metal);
    poolMetal.get(120).addRing(hvX + 0.42, yRoof + 1.07, hvZ, 0.20, 0.34, 0.06, 14, cols.metal);
  }
}

function buildC82() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C82_Parque_Metropolitano_Acceso_Independencia_Norte");

  // Warm Zero-Blue Guadalajara / Zapopan PBR Material Palette
  const matAsphalt = scene.addMaterial("Asfalto_Av_Independencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Concreto_016m", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matCantera = scene.addMaterial("Cantera_Dorada_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matFacadeStucco = scene.addMaterial("Fachada_Estuco_Guadalajara", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Teja_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Y_Bronce_Urbano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.62,
    roughnessFactor: 0.42,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Bronce_Arquitectonico", {
    baseColorFactor: [0.32, 0.27, 0.21, 0.90],
    metallicFactor: 0.18,
    roughnessFactor: 0.18,
    alphaMode: "OPAQUE",
  });
  const matBotanical = scene.addMaterial("Flora_Parque_Metropolitano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.84,
  });
  const matWarmEmissive = scene.addMaterial("Luminaria_Ambar_Calida", {
    baseColorFactor: [1.0, 0.76, 0.36, 1.0],
    emissiveFactor: [0.95, 0.56, 0.18],
    metallicFactor: 0.0,
    roughnessFactor: 0.25,
  });

  // Color constants (strictly derived from WORK_QUEUE paletteHexes + warm Zero-Blue neutrals)
  const colCream = hexToLinear("#E8DEC8");
  const colCantera = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colIvory = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colForest = hexToLinear("#2D6A4F");
  const colAccent = hexToLinear("#D8914E");
  const colAmber = hexToLinear("#FFB74D");
  const colAsphalt = hexToLinear("#3F3D3A");
  const colAsphaltAlt = hexToLinear("#4E4A45");
  const colConcrete = hexToLinear("#CBBFA9");
  const colConcreteLight = hexToLinear("#DCD2BF");
  const colCurb = hexToLinear("#B4A791");
  const colBronze = hexToLinear("#3E362E");
  const colIron = hexToLinear("#2E2A26");
  const colBark = hexToLinear("#5C4230");
  const colFoliageA = hexToLinear("#2D6A4F");
  const colFoliageB = hexToLinear("#3D7A55");
  const colPrimavera = hexToLinear("#D99B38");
  const colJacarandaWarm = hexToLinear("#8E5E72"); // muted warm plum-rose (zero cool-blue!)
  const colTabachin = hexToLinear("#BA4E33");
  const colGlass = hexToLinear("#4A3E31");
  const colElastomeric = hexToLinear("#EAE3D5");
  const colTinaco = hexToLinear("#44403B");
  const colTile = hexToLinear("#A85634");
  const colSoil = hexToLinear("#5A4634");
  const colWood = hexToLinear("#7D5636");

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Ground asphalt + continuous 0.16m raised sidewalks & plaza)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "c82_asphalt_roadway");
    const poolWalk = createPrimPool(grp, matConcrete, "c82_banqueta_016m");
    const poolStone = createPrimPool(grp, matCantera, "c82_plaza_cantera");

    // Full shard base roadway slab resting strictly at Y = 0.000
    // X: -34..34 (68m), Z: -46..46 (92m)
    poolRoad.get(64).addBox(0, 0.0, 0, 68.0, 0.0001, 92.0, colAsphalt, { skipBottom: true, aoStrength: 0.05 });

    // Better: real thin base slab so minY is cleanly 0.0000 and no degenerate side normals
    // Add roadbed markings on Av. Independencia (+Z: 34..46) and North access (-Z: -46..-36)
    const mbRoad = poolRoad.get(400);
    // Subtle asphalt paving blocks / texture bands
    for (let x = -30; x <= 30; x += 6) {
      mbRoad.addBox(x, 0.006, 40.0, 5.6, 0.012, 11.4, x % 12 === 0 ? colAsphalt : colAsphaltAlt, { skipBottom: true, aoStrength: 0.08 });
      mbRoad.addBox(x, 0.006, -41.0, 5.6, 0.012, 9.4, x % 12 === 0 ? colAsphaltAlt : colAsphalt, { skipBottom: true, aoStrength: 0.08 });
    }
    // Dashed warm-ivory lane stripes on Av. Independencia (Z = 40.0)
    for (let x = -30; x <= 30; x += 5.0) {
      mbRoad.addBox(x, 0.018, 40.0, 2.4, 0.008, 0.16, colIvory, { skipBottom: true, aoStrength: 0.02 });
    }
    // Crosswalk zebra bars at central entrance (X = -4..4) and flanks (X = ±26)
    for (const cx of [-26, 0, 26]) {
      const barCount = cx === 0 ? 7 : 5;
      for (let i = 0; i < barCount; i++) {
        const bx = cx - (barCount - 1) * 0.45 + i * 0.90;
        mbRoad.addBox(bx, 0.018, 39.8, 0.46, 0.008, 8.6, shadeColor(colIvory, 0.94), { skipBottom: true, aoStrength: 0.02 });
      }
    }
    // Curbside asphalt gutter strips along Z = +34.2 and Z = -36.2
    mbRoad.addBox(0, 0.01, 34.4, 68.0, 0.014, 0.8, shadeColor(colAsphalt, 0.85), { skipBottom: true });
    mbRoad.addBox(0, 0.01, -36.4, 68.0, 0.014, 0.8, shadeColor(colAsphalt, 0.85), { skipBottom: true });

    // Raised 0.16m concrete sidewalk deck (banqueta): X: -33.2..+33.2 (66.4m), Z: -35.6..+33.6 (69.2m)
    const walkH = 0.16;
    const wMinX = -33.2, wMaxX = 33.2;
    const wMinZ = -35.6, wMaxZ = 33.6;
    const wCx = 0, wCz = (wMinZ + wMaxZ) * 0.5;
    const wSx = wMaxX - wMinX, wSz = wMaxZ - wMinZ;

    // Main 0.16m sidewalk platform
    poolWalk.get(256).addBox(wCx, walkH * 0.5, wCz, wSx, walkH, wSz, colConcrete, { groundY: 0.0, aoStrength: 0.20 });

    // Beveled concrete curb strips on all 4 sides of the banqueta
    const curbW = 0.28;
    const curbProfile = [
      [0.0, 0.0],
      [curbW, 0.0],
      [curbW, walkH - 0.04],
      [curbW - 0.05, walkH + 0.004],
      [0.0, walkH + 0.004],
    ];
    // +Z curb (facing Av. Independencia)
    poolWalk.get(160).addCorniceProfile(wCx, 0.0, wMaxZ, wSx, curbW, curbProfile, colCurb, { axis: "x", groundY: 0.0 });
    // -Z curb (facing north service lane)
    poolWalk.get(160).addCorniceProfile(wCx, 0.0, wMinZ - curbW, wSx, curbW, curbProfile, colCurb, { axis: "x", groundY: 0.0 });
    // -X curb
    poolWalk.get(160).addBox(wMinX - curbW * 0.5, walkH * 0.5, wCz, curbW, walkH, wSz, colCurb, { groundY: 0.0 });
    // +X curb
    poolWalk.get(160).addBox(wMaxX + curbW * 0.5, walkH * 0.5, wCz, curbW, walkH, wSz, colCurb, { groundY: 0.0 });

    // Subtle concrete scoring pavers along Av. Independencia sidewalk (+Z: 28..33.6) and North sidewalk (-Z: -35.6..-32)
    for (let x = -30; x <= 30; x += 3.0) {
      poolWalk.get(80).addBox(x, walkH + 0.008, 30.8, 2.86, 0.016, 4.9, (Math.abs(x) / 3) % 2 === 0 ? colConcreteLight : colConcrete, { skipBottom: true, aoStrength: 0.1 });
      poolWalk.get(80).addBox(x, walkH + 0.008, -33.8, 2.86, 0.016, 3.2, (Math.abs(x) / 3) % 2 === 0 ? colConcrete : colConcreteLight, { skipBottom: true, aoStrength: 0.1 });
    }

    // Central park-access cantera promenade pavers leading from entrance_main (+Z=28) north through central plaza (Z=-10)
    for (let z = -10; z <= 32; z += 2.2) {
      for (let x = -4.0; x <= 4.0; x += 2.0) {
        const isBorder = Math.abs(x) >= 3.9;
        poolStone.get(40).addBox(x, walkH + 0.012, z, 1.88, 0.02, 2.06, isBorder ? colTerracotta : (Math.round(z) % 4 === 0 ? colCantera : colCream), { skipBottom: true, aoStrength: 0.08 });
      }
    }
    // East-West central plaza decorative stone bands (Z: -8..+8)
    for (let x = -28; x <= 28; x += 2.8) {
      poolStone.get(40).addBox(x, walkH + 0.01, -1.0, 2.66, 0.018, 12.6, Math.abs(x) < 6 ? colCantera : colConcreteLight, { skipBottom: true, aoStrength: 0.10 });
    }
    // Central plaza circular stone medallion at (0, 0.16, -1.0)
    poolStone.get(180).addRing(0, walkH + 0.01, -1.0, 1.6, 2.6, 0.03, 24, colTerracotta, { groundY: walkH });
    poolStone.get(180).addRing(0, walkH + 0.01, -1.0, 2.6, 3.6, 0.025, 24, colCantera, { groundY: walkH });
    poolStone.get(180).addCylinder(0, walkH, -1.0, 1.55, 1.55, 0.028, 24, colCream, { groundY: walkH });

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (Warm amber-ochre tactile pads & sloped curb aprons)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcrete, "c82_ramp_concrete");
    const poolTactile = createPrimPool(grp, matTerracotta, "c82_ramp_tactile_pads");

    const addRamp = (rx, rz, dirZ) => {
      // dirZ: +1 faces +Z, -1 faces -Z
      const rampW = 2.4;
      const rampD = 1.4;
      // Sloped concrete ramp quad
      const yTop = 0.165;
      const yBot = 0.015;
      const zTop = rz - dirZ * (rampD * 0.5);
      const zBot = rz + dirZ * (rampD * 0.5);
      const mb = poolConc.get(120);
      mb.addFlatQuad(
        [rx - rampW * 0.5, yTop, zTop],
        [rx + rampW * 0.5, yTop, zTop],
        [rx + rampW * 0.5, yBot, zBot],
        [rx - rampW * 0.5, yBot, zBot],
        colConcreteLight,
        { groundY: 0.0 }
      );
      // Flared cheek wings
      mb.addBox(rx - rampW * 0.5 - 0.22, 0.085, rz, 0.44, 0.16, rampD, colCurb, { groundY: 0.0 });
      mb.addBox(rx + rampW * 0.5 + 0.22, 0.085, rz, 0.44, 0.16, rampD, colCurb, { groundY: 0.0 });
      // Warm amber tactile warning plate
      const tpZ = rz - dirZ * 0.18;
      poolTactile.get(64).addBox(rx, 0.115, tpZ, rampW - 0.18, 0.04, 0.62, colAccent, { groundY: 0.0 });
      // Truncated dome tactile blisters
      for (let ix = -4; ix <= 4; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          poolTactile.get(32).addCylinder(rx + ix * 0.22, 0.135, tpZ + iz * 0.17, 0.036, 0.024, 0.028, 6, colAmber, { groundY: 0.10 });
        }
      }
    };

    // Av. Independencia (+Z) crosswalk & corner ramps
    addRamp(-29.5, 33.4, 1);
    addRamp(-26.0, 33.4, 1);
    addRamp(-3.8, 33.4, 1);
    addRamp(3.8, 33.4, 1);
    addRamp(26.0, 33.4, 1);
    addRamp(29.5, 33.4, 1);
    // North edge (-Z) corner ramps
    addRamp(-29.5, -35.4, -1);
    addRamp(29.5, -35.4, -1);
    addRamp(0.0, -35.4, -1);

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (Cochera sloped aprons & stone cheek curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matConcrete, "c82_driveway_aprons");
    const poolStone = createPrimPool(grp, matCantera, "c82_apron_cheeks");

    const addApron = (ax, az, dirZ, width = 4.2) => {
      const depth = 2.6;
      const mb = poolApron.get(160);
      const yTop = 0.165;
      const yBot = 0.015;
      const zIn = az - dirZ * (depth * 0.5);
      const zOut = az + dirZ * (depth * 0.5);
      mb.addFlatQuad(
        [ax - width * 0.5, yTop, zIn],
        [ax + width * 0.5, yTop, zIn],
        [ax + width * 0.5, yBot, zOut],
        [ax - width * 0.5, yBot, zOut],
        shadeColor(colConcrete, 0.90),
        { groundY: 0.0 }
      );
      // Tire track textured strips
      mb.addBox(ax - 0.9, 0.08, az, 0.65, 0.04, depth * 0.9, colAsphaltAlt, { groundY: 0.0 });
      mb.addBox(ax + 0.9, 0.08, az, 0.65, 0.04, depth * 0.9, colAsphaltAlt, { groundY: 0.0 });
      // Stone cheek curbs
      poolStone.get(64).addBox(ax - width * 0.5 - 0.24, 0.095, az, 0.48, 0.19, depth + 0.2, colCantera, { groundY: 0.0 });
      poolStone.get(64).addBox(ax + width * 0.5 + 0.24, 0.095, az, 0.48, 0.19, depth + 0.2, colCantera, { groundY: 0.0 });
    };

    // East & West driveways on Av. Independencia (+Z) and north service lane (-Z)
    addApron(-20.5, 32.5, 1, 4.4);
    addApron(20.5, 32.5, 1, 4.4);
    addApron(-20.5, -34.5, -1, 4.4);
    addApron(20.5, -34.5, -1, 4.4);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (Strictly inside sidewalks/plaza!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matCantera, "c82_tree_pits_stone");
    const poolGrate = createPrimPool(grp, matBronzeIron, "c82_tree_grates");
    const poolSoil = createPrimPool(grp, matAsphalt, "c82_tree_soil");
    const poolFlora = createPrimPool(grp, matBotanical, "c82_jacaranda_primavera_trees");

    // 18 Off-asphalt tree pits along +Z banqueta, central plaza, and -Z banqueta
    // Strictly clear of entrance_main (X=-5.2..+5.2) and driveways (X=±20.5)
    const treeSpecs = [
      // South Av. Independencia banqueta (Z = +30.6)
      { x: -29.8, z: 30.6, type: "primavera", h: 9.2 },
      { x: -13.2, z: 30.6, type: "jacaranda", h: 9.8 },
      { x: -7.8, z: 30.6, type: "green", h: 8.6 },
      { x: 7.8, z: 30.6, type: "green", h: 8.9 },
      { x: 13.2, z: 30.6, type: "primavera", h: 9.5 },
      { x: 29.8, z: 30.6, type: "jacaranda", h: 9.6 },
      // Central Park Plaza flanking promenade (Z = -1..+6)
      { x: -23.5, z: 1.5, type: "jacaranda", h: 10.2 },
      { x: -14.5, z: -2.0, type: "green", h: 9.4 },
      { x: -8.6, z: 2.8, type: "primavera", h: 8.8 },
      { x: 8.6, z: 2.8, type: "primavera", h: 9.1 },
      { x: 14.5, z: -2.0, type: "green", h: 9.6 },
      { x: 23.5, z: 1.5, type: "tabachin", h: 9.4 },
      // North edge banqueta (Z = -33.4)
      { x: -29.2, z: -33.4, type: "green", h: 9.0 },
      { x: -13.5, z: -33.4, type: "primavera", h: 9.5 },
      { x: -7.2, z: -33.4, type: "jacaranda", h: 9.2 },
      { x: 7.2, z: -33.4, type: "jacaranda", h: 9.0 },
      { x: 13.5, z: -33.4, type: "tabachin", h: 9.3 },
      { x: 29.2, z: -33.4, type: "green", h: 8.8 },
    ];

    for (let i = 0; i < treeSpecs.length; i++) {
      const t = treeSpecs[i];
      // Stone curb ring on top of 0.16m banqueta
      poolPit.get(180).addRing(t.x, 0.16, t.z, 0.85, 1.18, 0.24, 16, colCantera, { groundY: 0.16 });
      // Cast-bronze tree grate
      poolGrate.get(180).addRing(t.x, 0.168, t.z, 0.34, 0.84, 0.025, 16, colBronze, { groundY: 0.16 });
      // Soil mound inside grate
      poolSoil.get(96).addCylinder(t.x, 0.16, t.z, 0.35, 0.26, 0.08, 12, colSoil, { groundY: 0.16 });

      const foliageCol =
        t.type === "primavera" ? colPrimavera :
        t.type === "jacaranda" ? colJacarandaWarm :
        t.type === "tabachin" ? colTabachin :
        (i % 2 === 0 ? colFoliageA : colFoliageB);

      poolFlora.get(4000).addTreeCluster(
        t.x, 0.18, t.z,
        i % 3 === 0 ? 2 : 1, 1.15, t.h,
        colBark,
        foliageCol,
        {
          seed: 820 + i * 37,
          trunkSegs: 6,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: 0.16,
        }
      );

      // Base planter shrubs
      for (let s = 0; s < 3; s++) {
        const ang = (s * Math.PI * 2) / 3 + i * 0.4;
        poolFlora.get(220).addSphere(
          t.x + Math.cos(ang) * 0.72, 0.42, t.z + Math.sin(ang) * 0.72,
          0.32, 0.22, 0.30, 6, 8,
          s % 2 === 0 ? colForest : colFoliageB,
          { groundY: 0.16 }
        );
      }
    }

    // Long landscaped planter hedges framing central plaza
    for (const sideX of [-16.0, 16.0]) {
      poolPit.get(80).addBox(sideX, 0.36, -6.2, 8.6, 0.40, 1.55, colCantera, { groundY: 0.16 });
      for (let k = -3.4; k <= 3.4; k += 1.1) {
        poolFlora.get(260).addSphere(sideX + k, 0.76, -6.2, 0.62, 0.36, 0.56, 7, 9, k % 2.2 === 0 ? colForest : colFoliageB, { groundY: 0.16 });
      }
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 5. entrance_main (TRUE OPEN walkable monumental park portal on +Z Av. Independencia)
  //    Opening: width 6.4m (X: -3.2..+3.2), height 5.2m (Y: 0.16..5.36), hollow depth 12.0m (Z: +16..+28)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "c82_portal_cantera");
    const poolTerra = createPrimPool(grp, matTerracotta, "c82_portal_terracotta");
    const poolBronze = createPrimPool(grp, matBronzeIron, "c82_portal_bronze");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "c82_portal_lanterns");

    const portalZFront = 28.0;
    const portalZBack = 16.0;
    const portalDepth = portalZFront - portalZBack; // 12.0m hollow walkable vestibule
    const portalMidZ = (portalZFront + portalZBack) * 0.5;
    const openHalfW = 3.2; // 6.4m clear hollow width
    const pierW = 2.0; // X: ±3.2..±5.2
    const pierH = 7.4;

    // Left and Right sculpted portal flank piers (leaving X: -3.2..+3.2 completely hollow!)
    for (const sign of [-1, 1]) {
      const px = sign * (openHalfW + pierW * 0.5);
      // Hollow vestibule thick side walls (full 12m depth)
      poolStone.get(160).addBox(px, 0.16 + pierH * 0.5, portalMidZ, pierW, pierH, portalDepth, colCantera, { groundY: 0.16 });
      // Front sculpted plinth base
      poolTerra.get(80).addBox(px, 0.16 + 0.45, portalZFront + 0.25, pierW + 0.28, 0.90, 0.52, colTerracotta, { groundY: 0.16 });
      // Fluted front decorative pilasters framing the opening
      poolStone.get(320).addCylinder(sign * (openHalfW + 0.42), 0.16, portalZFront + 0.12, 0.34, 0.30, 5.2, 12, colIvory, { flutes: 10, groundY: 0.16 });
      poolStone.get(320).addCylinder(sign * (openHalfW + pierW - 0.36), 0.16, portalZFront + 0.12, 0.32, 0.28, 5.2, 12, colIvory, { flutes: 10, groundY: 0.16 });
      // Interior pilaster ribs along hollow passage
      for (const rz of [25.0, 22.0, 19.0]) {
        poolStone.get(120).addBox(sign * (openHalfW - 0.08), 0.16 + 2.6, rz, 0.22, 5.2, 0.36, colIvory, { groundY: 0.16 });
      }
      // Warm amber wall sconces flanking the opening
      const sconceZ = portalZFront + 0.48;
      poolBronze.get(80).addBox(sign * (openHalfW + 1.05), 3.15, sconceZ, 0.18, 0.42, 0.24, colBronze);
      poolGlow.get(96).addSphere(sign * (openHalfW + 1.05), 3.22, sconceZ + 0.12, 0.15, 0.22, 0.15, 8, 10, colAmber);
    }

    // Upper transom/lintel bridge strictly ABOVE Y = 5.36 (leaving Y: 0.16..5.36 100% hollow & walkable!)
    poolStone.get(160).addBox(0, 5.36 + 1.10, portalMidZ, (openHalfW + pierW) * 2, 2.20, portalDepth, colCantera, { groundY: 0.16 });
    // Sculpted terracotta frieze & crown cornice above portal
    poolTerra.get(120).addBox(0, 6.20, portalZFront + 0.18, (openHalfW + pierW) * 2 + 0.4, 0.52, 0.36, colTerracotta);
    poolStone.get(180).addCorniceProfile(0, 7.56, portalZFront + 0.35, (openHalfW + pierW + 0.3) * 2, 0.65, null, colIvory, { axis: "x" });
    // Back (-Z) cornice facing central park plaza
    poolStone.get(180).addCorniceProfile(0, 7.56, portalZBack - 0.35, (openHalfW + pierW + 0.3) * 2, 0.55, null, colIvory, { axis: "x" });

    // Monumental front arch ornament strictly above Y=5.36 framing the portal head
    poolStone.get(420).addArch(0, 2.20, portalZFront + 0.22, openHalfW * 2, 3.8, 0.55, 0.52, 18, colIvory, { groundY: 0.16 });

    // Cantilevered bronze & timber entry canopy marquee over Av. Independencia side
    const marqueeY = 5.18;
    poolBronze.get(120).addBox(0, marqueeY, portalZFront + 1.35, 7.6, 0.22, 2.7, colBronze);
    poolTerra.get(80).addBox(0, marqueeY + 0.12, portalZFront + 1.35, 7.2, 0.08, 2.4, colWood);
    // Tension tie-rods holding marquee
    for (const sx of [-3.2, 3.2]) {
      poolBronze.get(80).addTube([[sx, marqueeY + 0.1, portalZFront + 2.3], [sx, 6.8, portalZFront + 0.1]], 0.04, 8, colBronze, { capEnds: true });
    }

    // Hollow vestibule coffered ceiling ribs & warm interior downlights
    for (let z = 17.5; z <= 26.5; z += 3.0) {
      poolBronze.get(64).addBox(0, 5.30, z, openHalfW * 2, 0.18, 0.28, colWood);
      poolGlow.get(64).addCylinder(0, 5.20, z + 1.5, 0.18, 0.18, 0.06, 10, colAmber);
    }

    // Recessed warm-brass "PARQUE METROPOLITANO" fascia plaque on transom
    poolBronze.get(64).addBox(0, 6.32, portalZFront + 0.42, 6.2, 0.68, 0.10, colBronze);
    poolGlow.get(48).addBox(0, 6.32, portalZFront + 0.48, 5.4, 0.12, 0.04, colAmber);

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (Left & Right wings flanking entrance_main, facing Av. Independencia)
  // =========================================================================
  const southRoofs = [];
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matFacadeStucco, "c82_south_stucco");
    const poolStone = createPrimPool(grp, matCantera, "c82_south_cantera");
    const poolTerra = createPrimPool(grp, matTerracotta, "c82_south_terracotta");
    const poolIron = createPrimPool(grp, matBronzeIron, "c82_south_iron");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c82_south_glass");

    // Four stepped buildings flanking the hollow central entrance_main (X: -5.2..+5.2 stays completely open!)
    const southBuildings = [
      { x0: -28.0, x1: -17.0, z0: 10.5, z1: 27.6, floors: 3, col: colCream, accent: colTerracotta },
      { x0: -17.0, x1: -5.2, z0: 11.2, z1: 28.0, floors: 4, col: colIvory, accent: colCantera },
      { x0: 5.2, x1: 17.0, z0: 11.2, z1: 28.0, floors: 4, col: colCantera, accent: colTerracotta },
      { x0: 17.0, x1: 28.0, z0: 10.5, z1: 27.6, floors: 2, col: colCream, accent: colAccent },
    ];

    for (let bi = 0; bi < southBuildings.length; bi++) {
      const b = southBuildings[bi];
      const w = b.x1 - b.x0;
      const d = b.z1 - b.z0;
      const cx = (b.x0 + b.x1) * 0.5;
      const cz = (b.z0 + b.z1) * 0.5;
      const h = 0.16 + b.floors * 3.35;
      southRoofs.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, yRoof: h, seed: bi + 1 });

      // Main stepped building mass
      poolWall.get(160).addBox(cx, 0.16 + (h - 0.16) * 0.5, cz, w, h - 0.16, d, b.col, { groundY: 0.16 });
      // Stone dado / socle base along ground floor
      poolStone.get(120).addBox(cx, 0.16 + 0.58, b.z1 + 0.08, w + 0.1, 1.16, 0.22, colCharcoal, { groundY: 0.16 });
      poolStone.get(120).addBox(cx, 0.16 + 0.58, b.z0 - 0.08, w + 0.1, 1.16, 0.22, colCharcoal, { groundY: 0.16 });

      // Horizontal floor stringcourses & top cornice
      for (let f = 1; f < b.floors; f++) {
        const fy = 0.16 + f * 3.35;
        poolStone.get(120).addBox(cx, fy, b.z1 + 0.12, w + 0.22, 0.22, 0.28, b.accent);
        poolStone.get(120).addBox(cx, fy, b.z0 - 0.12, w + 0.22, 0.22, 0.28, b.accent);
      }
      poolStone.get(180).addCorniceProfile(cx, h - 0.1, b.z1 + 0.18, w + 0.3, 0.42, null, colIvory, { axis: "x" });
      poolStone.get(180).addCorniceProfile(cx, h - 0.1, b.z0 - 0.18, w + 0.3, 0.42, null, colIvory, { axis: "x" });

      // Recessed ground-floor arcade arches facing Av. Independencia (+Z)
      const bayCount = Math.max(2, Math.floor(w / 3.2));
      const bayW = (w - 0.8) / bayCount;
      poolStone.get(600).addArcadeRow(cx, 0.16, b.z1 + 0.18, bayCount, bayW, 3.2, 0.42, 0.46, colCantera, { groundY: 0.16 });

      // Windows & wrought-iron balconies on upper stories (+Z and -Z facades)
      for (let f = 1; f < b.floors; f++) {
        const fy = 0.16 + f * 3.35 + 0.65;
        for (let j = 0; j < bayCount; j++) {
          const wx = b.x0 + 0.4 + (j + 0.5) * bayW;
          addWindowBay(poolStone, poolIron, poolGlass, wx, fy, b.z1, 1.48, 1.95, "+Z", {
            colSill: colIvory,
            colFrame: colBronze,
            colGlass,
            withShutter: f % 2 === 1,
            colShutter: b.accent,
          });
          addWindowBay(poolStone, poolIron, poolGlass, wx, fy, b.z0, 1.48, 1.95, "-Z", {
            colSill: colIvory,
            colFrame: colBronze,
            colGlass,
          });
          if (f === 1 || (f === 2 && j % 2 === 0)) {
            addBalcony(poolStone, poolIron, wx, fy - 0.08, b.z1, 2.05, 0.86, 0.96, "+Z", colCantera, colIron);
          }
        }
      }

      // Outer side facade windows (-X for leftmost, +X for rightmost)
      if (bi === 0 || bi === 3) {
        const side = bi === 0 ? "-X" : "+X";
        const sx = bi === 0 ? b.x0 : b.x1;
        for (let f = 1; f < b.floors; f++) {
          const fy = 0.16 + f * 3.35 + 0.65;
          for (let sz = b.z0 + 3.0; sz <= b.z1 - 3.0; sz += 4.2) {
            addWindowBay(poolStone, poolIron, poolGlass, sx, fy, sz, 1.45, 1.85, side, {
              colSill: colIvory,
              colFrame: colBronze,
              colGlass,
            });
          }
        }
      }
      // Accent terracotta vertical pilaster strips
      for (let j = 0; j <= bayCount; j++) {
        const px = b.x0 + 0.4 + j * bayW;
        poolTerra.get(40).addBox(px, 0.16 + (h - 0.16) * 0.5, b.z1 + 0.06, 0.24, h - 0.3, 0.14, b.accent);
      }
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({
      name: "South_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped (Stepped 2-to-5-story park-edge block with central colonnade)
  // =========================================================================
  const northRoofs = [];
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matFacadeStucco, "c82_north_stucco");
    const poolStone = createPrimPool(grp, matCantera, "c82_north_cantera");
    const poolTerra = createPrimPool(grp, matTerracotta, "c82_north_terracotta");
    const poolIron = createPrimPool(grp, matBronzeIron, "c82_north_iron");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c82_north_glass");

    const northBuildings = [
      { x0: -28.0, x1: -15.5, z0: -31.8, z1: -12.0, floors: 4, col: colCantera, accent: colTerracotta },
      { x0: -15.5, x1: -4.2, z0: -31.8, z1: -11.0, floors: 5, col: colCream, accent: colAccent },
      { x0: 4.2, x1: 15.5, z0: -31.8, z1: -11.0, floors: 4, col: colIvory, accent: colTerracotta },
      { x0: 15.5, x1: 28.0, z0: -31.8, z1: -12.0, floors: 3, col: colCream, accent: colCantera },
    ];

    for (let bi = 0; bi < northBuildings.length; bi++) {
      const b = northBuildings[bi];
      const w = b.x1 - b.x0;
      const d = b.z1 - b.z0;
      const cx = (b.x0 + b.x1) * 0.5;
      const cz = (b.z0 + b.z1) * 0.5;
      const h = Math.min(15.8, 0.16 + b.floors * 3.12); // Keeps parapet/rooftop strictly <= 18.0m
      northRoofs.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, yRoof: h, seed: bi + 10 });

      poolWall.get(160).addBox(cx, 0.16 + (h - 0.16) * 0.5, cz, w, h - 0.16, d, b.col, { groundY: 0.16 });
      poolStone.get(120).addBox(cx, 0.16 + 0.60, b.z1 + 0.08, w + 0.1, 1.20, 0.22, colCharcoal, { groundY: 0.16 });
      poolStone.get(120).addBox(cx, 0.16 + 0.60, b.z0 - 0.08, w + 0.1, 1.20, 0.22, colCharcoal, { groundY: 0.16 });

      for (let f = 1; f < b.floors; f++) {
        const fy = 0.16 + f * 3.12;
        if (fy < h - 0.4) {
          poolStone.get(120).addBox(cx, fy, b.z1 + 0.12, w + 0.22, 0.22, 0.28, b.accent);
          poolStone.get(120).addBox(cx, fy, b.z0 - 0.12, w + 0.22, 0.22, 0.28, b.accent);
        }
      }
      poolStone.get(180).addCorniceProfile(cx, h - 0.1, b.z1 + 0.18, w + 0.3, 0.42, null, colIvory, { axis: "x" });
      poolStone.get(180).addCorniceProfile(cx, h - 0.1, b.z0 - 0.18, w + 0.3, 0.42, null, colIvory, { axis: "x" });

      const bayCount = Math.max(2, Math.floor(w / 3.3));
      const bayW = (w - 0.8) / bayCount;
      // Ground-floor colonnade facing central park plaza (+Z)
      poolStone.get(600).addArcadeRow(cx, 0.16, b.z1 + 0.20, bayCount, bayW, 3.1, 0.44, 0.48, colCantera, { groundY: 0.16 });

      for (let f = 1; f < b.floors; f++) {
        const fy = 0.16 + f * 3.20 + 0.62;
        if (fy + 1.9 > h - 0.2) continue;
        for (let j = 0; j < bayCount; j++) {
          const wx = b.x0 + 0.4 + (j + 0.5) * bayW;
          addWindowBay(poolStone, poolIron, poolGlass, wx, fy, b.z1, 1.50, 1.88, "+Z", {
            colSill: colIvory,
            colFrame: colBronze,
            colGlass,
            withShutter: f === 1,
            colShutter: b.accent,
          });
          addWindowBay(poolStone, poolIron, poolGlass, wx, fy, b.z0, 1.50, 1.88, "-Z", {
            colSill: colIvory,
            colFrame: colBronze,
            colGlass,
          });
          if (f === 1 || (f === 3 && j % 2 === 1)) {
            addBalcony(poolStone, poolIron, wx, fy - 0.08, b.z1, 2.0, 0.84, 0.94, "+Z", colCantera, colIron);
          }
        }
      }

      if (bi === 0 || bi === 3) {
        const side = bi === 0 ? "-X" : "+X";
        const sx = bi === 0 ? b.x0 : b.x1;
        for (let f = 1; f < b.floors; f++) {
          const fy = 0.16 + f * 3.20 + 0.62;
          if (fy + 1.9 > h - 0.2) continue;
          for (let sz = b.z0 + 3.0; sz <= b.z1 - 3.0; sz += 4.2) {
            addWindowBay(poolStone, poolIron, poolGlass, sx, fy, sz, 1.45, 1.80, side, {
              colSill: colIvory,
              colFrame: colBronze,
              colGlass,
            });
          }
        }
      }
      for (let j = 0; j <= bayCount; j++) {
        const px = b.x0 + 0.4 + j * bayW;
        poolTerra.get(40).addBox(px, 0.16 + (h - 0.16) * 0.5, b.z1 + 0.06, 0.24, h - 0.3, 0.14, b.accent);
      }
    }

    // Central arched park-edge bridge connecting the north wings above X: -4.2..+4.2
    poolStone.get(160).addBox(0, 6.2, -22.0, 8.4, 2.0, 14.0, colCantera);
    poolTerra.get(100).addBox(0, 7.25, -22.0, 8.8, 0.25, 14.4, colTerracotta);
    poolStone.get(400).addArch(0, 1.6, -15.0, 8.4, 4.2, 0.6, 0.55, 18, colIvory, { groundY: 0.16 });
    poolStone.get(400).addArch(0, 1.6, -29.0, 8.4, 4.2, 0.6, 0.55, 18, colIvory, { groundY: 0.16 });

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({
      name: "North_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (Parapets, clay tile accents, skylights, solar heaters, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolWall = createPrimPool(grp, matFacadeStucco, "c82_azotea_stucco");
    const poolTerra = createPrimPool(grp, matTerracotta, "c82_azotea_terracotta");
    const poolMetal = createPrimPool(grp, matBronzeIron, "c82_azotea_mechanical");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c82_azotea_skylights");

    const azCols = {
      elastomeric: colElastomeric,
      parapet: colIvory,
      terracotta: colTerracotta,
      tile: colTile,
      metal: colBronze,
      tank: colCharcoal,
      collector: shadeColor(colCharcoal, 0.78),
      tinaco: colTinaco,
      hvac: shadeColor(colCantera, 0.85),
      skylight: colGlass,
    };

    for (const r of [...southRoofs, ...northRoofs]) {
      addRooftopAzoteaDetails(poolWall, poolTerra, poolMetal, poolGlass, r.x0, r.x1, r.z0, r.z1, r.yRoof, azCols, r.seed);
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Streetlamps, warm amber globes, bollards, benches, wayfinding totem)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolBronze = createPrimPool(grp, matBronzeIron, "c82_lamps_bollards");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "c82_lamp_globes");
    const poolStone = createPrimPool(grp, matCantera, "c82_bench_stone");
    const poolTerra = createPrimPool(grp, matTerracotta, "c82_signage_wood");

    // Streetlamp standards along Av. Independencia (+Z = 32.8), central plaza, and north edge (-Z = -34.8)
    const lampPositions = [
      [-28.0, 32.8, false], [-16.0, 32.8, true], [-5.8, 32.8, true], [5.8, 32.8, true], [16.0, 32.8, true], [28.0, 32.8, false],
      [-18.0, 4.0, true], [-6.2, -1.0, false], [6.2, -1.0, false], [18.0, 4.0, true],
      [-24.0, -34.8, false], [-8.0, -34.8, false], [8.0, -34.8, false], [24.0, -34.8, false],
    ];

    for (const [lx, lz, twin] of lampPositions) {
      // Base pedestal & tapered shaft
      poolBronze.get(96).addCylinder(lx, 0.16, lz, 0.22, 0.16, 0.65, 10, colBronze, { groundY: 0.16 });
      poolBronze.get(96).addCylinder(lx, 0.81, lz, 0.10, 0.06, 4.4, 10, colIron, { groundY: 0.16 });
      poolBronze.get(64).addRing(lx, 2.2, lz, 0.07, 0.11, 0.08, 10, colAccent);
      if (twin) {
        for (const sx of [-1, 1]) {
          poolBronze.get(80).addTube([[lx, 4.95, lz], [lx + sx * 0.65, 5.25, lz], [lx + sx * 0.85, 5.10, lz]], 0.035, 8, colIron, { capEnds: true });
          poolGlow.get(96).addSphere(lx + sx * 0.85, 4.92, lz, 0.16, 0.21, 0.16, 8, 10, colAmber);
          poolBronze.get(64).addCylinder(lx + sx * 0.85, 5.10, lz, 0.19, 0.06, 0.10, 10, colBronze);
        }
      } else {
        poolGlow.get(96).addSphere(lx, 5.36, lz, 0.18, 0.23, 0.18, 8, 10, colAmber);
        poolBronze.get(64).addCylinder(lx, 5.56, lz, 0.22, 0.05, 0.11, 10, colBronze);
      }
    }

    // Protective bollards framing entrance_main & corner ramps
    const bollardXs = [-31.4, -27.8, -5.0, -3.6, 3.6, 5.0, 27.8, 31.4];
    for (const bx of bollardXs) {
      poolBronze.get(80).addCylinder(bx, 0.16, 32.9, 0.12, 0.10, 0.82, 10, colBronze, { groundY: 0.16 });
      poolGlow.get(64).addRing(bx, 0.82, 32.9, 0.095, 0.112, 0.06, 10, colAmber);
    }

    // Park-access benches along central plaza & sidewalk
    const benchPositions = [
      [-11.5, 29.2, 0], [11.5, 29.2, 0],
      [-11.5, 4.4, 0], [11.5, 4.4, 0],
      [-11.5, -6.2, 0], [11.5, -6.2, 0],
    ];
    for (const [bx, bz] of benchPositions) {
      poolStone.get(64).addBox(bx - 0.85, 0.38, bz, 0.18, 0.44, 0.56, colCantera, { groundY: 0.16 });
      poolStone.get(64).addBox(bx + 0.85, 0.38, bz, 0.18, 0.44, 0.56, colCantera, { groundY: 0.16 });
      for (let s = 0; s < 3; s++) {
        poolTerra.get(32).addBox(bx, 0.62, bz - 0.18 + s * 0.18, 2.05, 0.06, 0.13, colWood);
      }
      poolTerra.get(32).addBox(bx, 0.90, bz - 0.24, 2.05, 0.18, 0.06, colWood);
    }

    // Wayfinding Totem & Street-Name Blade Signs ("Av. Independencia" / "Parque Metropolitano")
    const totemX = 6.8;
    const totemZ = 31.6;
    poolStone.get(64).addBox(totemX, 0.36, totemZ, 0.96, 0.40, 0.42, colCantera, { groundY: 0.16 });
    poolBronze.get(64).addBox(totemX, 1.56, totemZ, 0.78, 2.05, 0.22, colBronze, { groundY: 0.16 });
    poolTerra.get(48).addBox(totemX, 2.05, totemZ + 0.12, 0.64, 0.52, 0.04, colAccent);
    poolGlow.get(48).addBox(totemX, 1.55, totemZ + 0.12, 0.56, 0.10, 0.04, colAmber);

    // Street blade sign post at SE corner
    poolBronze.get(64).addCylinder(31.8, 0.16, 32.0, 0.06, 0.05, 3.1, 8, colIron, { groundY: 0.16 });
    poolTerra.get(40).addBox(31.4, 3.05, 32.0, 1.15, 0.26, 0.06, colTerracotta);
    poolTerra.get(40).addBox(31.8, 2.75, 31.55, 0.06, 0.26, 1.05, colForest);

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // Assemble Root node with exact requiredParts + entrance_main (no duplicate names, no mesh on root)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const allChildPartNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

  const orderedChildren = allChildPartNames.map((partName) => {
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

  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: 0,
      localZ: 28,
      widthM: 6.4,
      heightM: 5.2,
      hollowDepthM: 12.0,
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
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...allChildPartNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC82();
