#!/usr/bin/env node
/**
 * Wave-5 Landmark Shard Builder: L70
 * Universidad Panamericana Campus Zapopan Portal (Calzada Circunvalacion Poniente)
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
const SHARD_ID = "L70";
const BUILDER_NAME = "build_L70.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calzada Circunvalacion Poniente";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.entries ?? []);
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

function addBeveledCurb(pool, x0, x1, z, height, depth, col, opts = {}) {
  const w = x1 - x0;
  if (w < 0.05) return;
  const cx = (x0 + x1) * 0.5;
  const mb = pool.get(96);
  mb.addBox(cx, height * 0.42, z, w, height * 0.84, depth, shadeColor(col, 0.94), opts);
  mb.addBox(cx, height * 0.92, z - depth * 0.04, w, height * 0.16, depth * 0.92, shadeColor(col, 1.03), {
    ...opts,
    skipBottom: true,
  });
}

function addTactileRamp(pool, cx, zFront, width, depth, colYellow, colConcrete) {
  const mb = pool.get(220);
  // Sloped concrete ramp apron from y=0.01 to y=0.16
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const h = 0.015 + 0.145 * ((t0 + t1) * 0.5);
    const sz = depth / steps;
    const cz = zFront + (t0 + t1) * 0.5 * depth;
    mb.addBox(cx, h * 0.5, cz, width, h, sz * 1.02, shadeColor(colConcrete, 0.96 + 0.04 * t0), {
      groundY: 0,
    });
  }
  // Yellow tactile warning dome strip
  const rows = 2;
  const cols = Math.max(4, Math.floor(width / 0.28));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dx = cx - width * 0.42 + (c / Math.max(1, cols - 1)) * (width * 0.84);
      const dz = zFront + 0.22 + r * 0.22;
      mb.addBox(dx, 0.158, dz, 0.16, 0.025, 0.14, colYellow, { groundY: 0.14, skipBottom: true });
    }
  }
}

function addWindowAssembly(poolFrame, poolGlass, poolStone, poolGlow, cx, y0, cz, w, h, facing, opts = {}) {
  const recessed = opts.recessed ?? 0.22;
  const cols = opts.cols ?? 2;
  const rows = opts.rows ?? 2;
  const colFrame = opts.colFrame;
  const colGlass = opts.colGlass;
  const colSill = opts.colSill;
  const colGlow = opts.colGlow;
  const withGlow = opts.withGlow ?? false;

  const isZ = facing === "+Z" || facing === "-Z";
  const sign = facing === "+Z" || facing === "+X" ? 1 : -1;

  const frameT = 0.09;
  const frameD = 0.16;

  // Helper to place box in local (u across window, v up, n outward)
  const place = (pool, u, v, n, su, sv, sn, rgba, pOpts = {}) => {
    const mb = pool.get(36);
    if (isZ) {
      mb.addBox(cx + u, y0 + v, cz + n * sign, su, sv, sn, rgba, pOpts);
    } else {
      mb.addBox(cx + n * sign, y0 + v, cz + u, sn, sv, su, rgba, pOpts);
    }
  };

  // Stone sill & lintel
  place(poolStone, 0, -0.09, 0.08, w + 0.34, 0.18, 0.34, colSill, { groundY: y0 - 0.18 });
  place(poolStone, 0, h + 0.10, 0.06, w + 0.30, 0.20, 0.30, shadeColor(colSill, 1.03), { groundY: y0 });

  // Side jamb trims
  place(poolStone, -w * 0.5 - 0.10, h * 0.5, 0.02, 0.20, h + 0.04, 0.24, shadeColor(colSill, 0.94));
  place(poolStone, w * 0.5 + 0.10, h * 0.5, 0.02, 0.20, h + 0.04, 0.24, shadeColor(colSill, 0.94));

  // Outer bronze frame
  place(poolFrame, 0, frameT * 0.5, -recessed + 0.05, w, frameT, frameD, colFrame);
  place(poolFrame, 0, h - frameT * 0.5, -recessed + 0.05, w, frameT, frameD, colFrame);
  place(poolFrame, -w * 0.5 + frameT * 0.5, h * 0.5, -recessed + 0.05, frameT, h, frameD, colFrame);
  place(poolFrame, w * 0.5 - frameT * 0.5, h * 0.5, -recessed + 0.05, frameT, h, frameD, colFrame);

  // Mullions
  for (let c = 1; c < cols; c++) {
    const u = -w * 0.5 + (w * c) / cols;
    place(poolFrame, u, h * 0.5, -recessed + 0.06, 0.065, h - frameT, frameD * 0.85, colFrame);
  }
  for (let r = 1; r < rows; r++) {
    const v = (h * r) / rows;
    place(poolFrame, 0, v, -recessed + 0.06, w - frameT, 0.065, frameD * 0.85, colFrame);
  }

  // Recessed warm glass pane
  place(poolGlass, 0, h * 0.5, -recessed, w - frameT * 1.4, h - frameT * 1.4, 0.04, colGlass, {
    aoStrength: 0.22,
  });

  // Optional warm interior glow strip near upper window
  if (withGlow && colGlow) {
    place(poolGlow, 0, h * 0.72, -recessed - 0.05, w * 0.74, 0.14, 0.04, colGlow, {
      aoStrength: 0.0,
    });
  }
}

function addBalcony(poolStone, poolIron, cx, y0, cz, width, depth, colStone, colIron) {
  const mbS = poolStone.get(96);
  mbS.addBox(cx, y0, cz + depth * 0.5, width, 0.22, depth, shadeColor(colStone, 1.02), { groundY: y0 - 0.1 });
  // Decorative corbels beneath slab
  const corbels = 3;
  for (let i = 0; i < corbels; i++) {
    const tx = cx - width * 0.36 + (i / (corbels - 1)) * width * 0.72;
    mbS.addBox(tx, y0 - 0.22, cz + depth * 0.28, 0.24, 0.26, depth * 0.55, shadeColor(colStone, 0.88));
    mbS.addBox(tx, y0 - 0.40, cz + depth * 0.16, 0.20, 0.18, depth * 0.34, shadeColor(colStone, 0.82));
  }

  // Wrought-iron balustrade
  const mbI = poolIron.get(520);
  const railH = 0.98;
  const zRail = cz + depth - 0.08;
  // Top & bottom rails
  mbI.addBox(cx, y0 + 0.11 + railH, zRail, width - 0.08, 0.06, 0.06, colIron);
  mbI.addBox(cx, y0 + 0.24, zRail, width - 0.08, 0.04, 0.05, colIron);
  // Side rails
  mbI.addBox(cx - width * 0.5 + 0.05, y0 + 0.11 + railH, cz + depth * 0.5, 0.06, 0.06, depth - 0.08, colIron);
  mbI.addBox(cx + width * 0.5 - 0.05, y0 + 0.11 + railH, cz + depth * 0.5, 0.06, 0.06, depth - 0.08, colIron);
  mbI.addBox(cx - width * 0.5 + 0.05, y0 + 0.24, cz + depth * 0.5, 0.05, 0.04, depth - 0.08, colIron);
  mbI.addBox(cx + width * 0.5 - 0.05, y0 + 0.24, cz + depth * 0.5, 0.05, 0.04, depth - 0.08, colIron);

  const count = Math.max(8, Math.floor(width / 0.22));
  for (let i = 0; i <= count; i++) {
    const bx = cx - width * 0.5 + 0.08 + (i / count) * (width - 0.16);
    mbI.addBox(bx, y0 + 0.11 + railH * 0.5, zRail, 0.032, railH, 0.032, colIron);
    if (i > 0 && i < count && i % 4 === 0) {
      mbI.addRing(bx, y0 + 0.58, zRail, 0.06, 0.095, 0.04, 10, colIron);
    }
  }
  const sideCount = Math.max(3, Math.floor(depth / 0.24));
  for (let i = 0; i <= sideCount; i++) {
    const bz = cz + 0.08 + (i / sideCount) * (depth - 0.16);
    mbI.addBox(cx - width * 0.5 + 0.05, y0 + 0.11 + railH * 0.5, bz, 0.032, railH, 0.032, colIron);
    mbI.addBox(cx + width * 0.5 - 0.05, y0 + 0.11 + railH * 0.5, bz, 0.032, railH, 0.032, colIron);
  }
}

function addLampPost(poolBronze, poolGlow, cx, y0, cz, height, colBronze, colGlow) {
  const mbB = poolBronze.get(240);
  // Stepped cast-iron base
  mbB.addCylinder(cx, y0, cz, 0.24, 0.18, 0.35, 12, colBronze, { groundY: y0 });
  mbB.addCylinder(cx, y0 + 0.35, cz, 0.14, 0.10, 0.55, 12, colBronze, { groundY: y0 });
  mbB.addCylinder(cx, y0 + 0.90, cz, 0.08, 0.055, height - 1.25, 10, colBronze, { groundY: y0 });
  // Lantern cage cap
  mbB.addCylinder(cx, y0 + height - 0.35, cz, 0.09, 0.22, 0.12, 10, colBronze, { groundY: y0 });
  mbB.addCylinder(cx, y0 + height + 0.18, cz, 0.28, 0.04, 0.22, 10, colBronze, { groundY: y0 });
  // Warm amber luminaire globe
  const mbG = poolGlow.get(180);
  mbG.addCylinder(cx, y0 + height - 0.23, cz, 0.17, 0.20, 0.41, 12, colGlow, { aoStrength: 0.0 });
}

function addBollard(poolBronze, poolGlow, cx, y0, cz, colBronze, colGlow) {
  const mbB = poolBronze.get(160);
  mbB.addCylinder(cx, y0, cz, 0.13, 0.12, 0.12, 12, shadeColor(colBronze, 0.92), { groundY: y0 });
  mbB.addCylinder(cx, y0 + 0.12, cz, 0.11, 0.105, 0.68, 12, colBronze, { groundY: y0 });
  mbB.addCylinder(cx, y0 + 0.89, cz, 0.115, 0.06, 0.09, 12, shadeColor(colBronze, 1.06), { groundY: y0 });
  const mbG = poolGlow.get(64);
  mbG.addCylinder(cx, y0 + 0.80, cz, 0.10, 0.10, 0.09, 12, colGlow, { aoStrength: 0.0 });
}

function addBench(poolStone, poolWood, cx, y0, cz, yaw, colStone, colWood) {
  const mbS = poolStone.get(96);
  const mbW = poolWood.get(180);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  // Stone legs
  for (const lx of [-0.95, 0.95]) {
    const [px, pz] = xform(lx, 0);
    mbS.addBox(px, y0 + 0.21, pz, 0.16, 0.42, 0.56, colStone, { yaw, groundY: y0 });
  }
  // Parota wooden seat slats
  for (let i = -2; i <= 2; i++) {
    const [px, pz] = xform(0, i * 0.105);
    mbW.addBox(px, y0 + 0.45, pz, 2.24, 0.06, 0.088, shadeColor(colWood, 0.94 + (i % 2) * 0.06), {
      yaw,
      groundY: y0,
    });
  }
  // Backrest slats
  for (let i = 0; i < 3; i++) {
    const [px, pz] = xform(0, -0.25 - i * 0.02);
    mbW.addBox(px, y0 + 0.62 + i * 0.125, pz, 2.20, 0.09, 0.055, shadeColor(colWood, 0.96 + (i % 2) * 0.05), {
      yaw,
      groundY: y0,
    });
  }
}

function addSolarHeater(poolBronze, poolGlass, poolStone, cx, y0, cz, colBronze, colGlass, colStone) {
  const mbB = poolBronze.get(200);
  const mbG = poolGlass.get(64);
  const mbS = poolStone.get(96);
  // Concrete pads
  mbS.addBox(cx - 0.65, y0 + 0.06, cz, 0.32, 0.12, 1.85, colStone, { groundY: y0 });
  mbS.addBox(cx + 0.65, y0 + 0.06, cz, 0.32, 0.12, 1.85, colStone, { groundY: y0 });
  // Support legs
  mbB.addBox(cx - 0.65, y0 + 0.35, cz - 0.58, 0.06, 0.58, 0.06, colBronze, { groundY: y0 });
  mbB.addBox(cx + 0.65, y0 + 0.35, cz - 0.58, 0.06, 0.58, 0.06, colBronze, { groundY: y0 });
  mbB.addBox(cx - 0.65, y0 + 0.18, cz + 0.62, 0.06, 0.24, 0.06, colBronze, { groundY: y0 });
  mbB.addBox(cx + 0.65, y0 + 0.18, cz + 0.62, 0.06, 0.24, 0.06, colBronze, { groundY: y0 });
  // Header tank
  const tankPts = [
    [cx - 0.85, y0 + 0.86, cz - 0.62],
    [cx + 0.85, y0 + 0.86, cz - 0.62],
  ];
  mbB.addTube(tankPts, 0.20, 12, shadeColor(colStone, 1.04), { groundY: y0 });
  // Collector tubes
  for (let i = 0; i < 8; i++) {
    const tx = cx - 0.72 + (i / 7) * 1.44;
    mbG.addTube(
      [
        [tx, y0 + 0.76, cz - 0.54],
        [tx, y0 + 0.24, cz + 0.64],
      ],
      0.042,
      8,
      colGlass,
      { groundY: y0 }
    );
  }
}

function addTinaco(poolTank, poolBase, cx, y0, cz, colTank, colBase) {
  const mbB = poolBase.get(64);
  mbB.addBox(cx, y0 + 0.18, cz, 1.26, 0.36, 1.26, colBase, { groundY: y0 });
  const mbT = poolTank.get(280);
  mbT.addLathe(
    cx,
    y0 + 0.36,
    cz,
    [
      [0.52, 0.0],
      [0.55, 0.15],
      [0.56, 0.75],
      [0.53, 1.08],
      [0.36, 1.26],
      [0.24, 1.32],
      [0.24, 1.46],
      [0.01, 1.48],
    ],
    14,
    colTank,
    { groundY: y0 }
  );
}

function addShrubRow(poolFoliage, x0, x1, y0, z, count, radius, colFoliage, seed = 1) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const px = x0 + (x1 - x0) * t;
    const wave = Math.sin(seed * 7.3 + i * 2.1) * 0.08;
    const r = radius * (0.86 + 0.22 * Math.abs(Math.cos(seed + i * 1.7)));
    const mb = poolFoliage.get(160);
    mb.addSphere(px, y0 + r * 0.62, z + wave, r * 1.15, r * 0.72, r * 0.95, 7, 10, shadeColor(colFoliage, 0.88 + (i % 3) * 0.07), {
      groundY: y0,
    });
  }
}

function buildL70() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L70_UP_Campus_Zapopan_Portal");

  // Palette from WORK_QUEUE.json (strictly warm, zero-blue)
  const colCreamCantera = hexToLinear("#E8DEC8");
  const colTravertine = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colOffWhite = hexToLinear("#F2EFE9");
  const colBasalt = hexToLinear("#4A4845");
  const colUpGreen = hexToLinear("#2D6A4F");
  const colWarmWood = hexToLinear("#8C5A34");
  const colAsphalt = hexToLinear("#4E4A45");
  const colYellowTactile = hexToLinear("#D99B26");
  const colAmberGlow = hexToLinear("#FFB74D");
  const colWarmGlass = hexToLinear("#5C4B38");
  const colFoliageDeep = hexToLinear("#385F43");
  const colFoliageBright = hexToLinear("#4E7B4F");
  const colTreeBark = hexToLinear("#5E432C");
  const colBronze = hexToLinear("#5A4A38");
  const colRoofMembrane = hexToLinear("#C9BFA9");

  // PBR Materials
  const matStone = scene.addMaterial("Cantera_Travertino_UP", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matPlaster = scene.addMaterial("Aplanado_Colonial_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Jalisco_UP", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matAsphalt = scene.addMaterial("Asfalto_Basalto_Calzada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matBronze = scene.addMaterial("Bronce_Herreria_UP", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWood = scene.addMaterial("Madera_Parota_UP", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.54,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_UP", {
    baseColorFactor: [0.44, 0.36, 0.27, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matGreen = scene.addMaterial("Verde_Institucional_UP", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.62,
  });
  const matFoliage = scene.addMaterial("Vegetacion_Campus_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
    doubleSided: true,
  });
  const matAmberEmissive = scene.addMaterial("Luminaria_Ambar_UP", {
    baseColorFactor: [1, 0.82, 0.52, 1],
    emissiveFactor: [0.95, 0.58, 0.18],
    metallicFactor: 0.0,
    roughnessFactor: 0.25,
  });

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (X in [-29, 29], Z in [-22, 22], base Y = 0.000)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolRoad = createPrimPool(grp, matAsphalt, "road_calzada");
    const poolStone = createPrimPool(grp, matStone, "plaza_stone");
    const poolTerracotta = createPrimPool(grp, matTerracotta, "plaza_inlay");
    const poolGreen = createPrimPool(grp, matGreen, "plaza_lawn");

    // Street roadbed along Calzada Circunvalacion Poniente (+Z side, Y=0.0 base)
    poolRoad.get(48).addBox(0, 0.02, 19.5, 58.0, 0.04, 5.0, colAsphalt, { groundY: 0, uvScale: 0.25 });
    // Road centerline warm dashed stripes
    for (let x = -25; x <= 25; x += 5.0) {
      poolStone.get(24).addBox(x, 0.044, 19.6, 2.4, 0.008, 0.14, colOffWhite, { aoStrength: 0.1, skipBottom: true });
    }
    // Pedestrian crosswalk zebra bars aligned with entrance_main
    for (let i = -3; i <= 3; i++) {
      poolStone.get(24).addBox(i * 0.9, 0.044, 18.2, 0.45, 0.008, 1.85, shadeColor(colOffWhite, 0.96), {
        aoStrength: 0.1,
        skipBottom: true,
      });
    }

    // Continuous raised 0.16m banqueta / plaza base deck (Z in [-22.0, +17.0])
    // Note: Keep base resting at Y = 0.000!
    poolStone.get(48).addBox(0, 0.08, -2.5, 58.0, 0.16, 39.0, shadeColor(colTravertine, 0.96), {
      groundY: 0,
      uvScale: 0.22,
    });

    // Beveled concrete curb along Calzada Circunvalacion Poniente (Z = +17.0)
    // Split for yellow tactile ramps and driveway aprons
    addBeveledCurb(poolStone, -29.0, -24.0, 17.0, 0.16, 0.30, colCreamCantera, { groundY: 0 });
    addBeveledCurb(poolStone, -18.5, -5.8, 17.0, 0.16, 0.30, colCreamCantera, { groundY: 0 });
    addBeveledCurb(poolStone, -3.4, 3.4, 17.0, 0.16, 0.30, colCreamCantera, { groundY: 0 });
    addBeveledCurb(poolStone, 5.8, 18.5, 17.0, 0.16, 0.30, colCreamCantera, { groundY: 0 });
    addBeveledCurb(poolStone, 24.0, 29.0, 17.0, 0.16, 0.30, colCreamCantera, { groundY: 0 });

    // Yellow tactile wheelchair ramps
    addTactileRamp(poolStone, -4.6, 16.05, 2.2, 0.95, colYellowTactile, colCreamCantera);
    addTactileRamp(poolStone, 4.6, 16.05, 2.2, 0.95, colYellowTactile, colCreamCantera);

    // Side driveway aprons recessed slightly at East/West edges
    poolRoad.get(48).addBox(-21.25, 0.06, 16.1, 5.2, 0.12, 1.8, shadeColor(colAsphalt, 1.08), { groundY: 0 });
    poolRoad.get(48).addBox(21.25, 0.06, 16.1, 5.2, 0.12, 1.8, shadeColor(colAsphalt, 1.08), { groundY: 0 });

    // Side curbs wrapping East, West, North perimeter
    addBeveledCurb(poolStone, -29.0, 29.0, -21.85, 0.16, 0.28, colBasalt, { groundY: 0 });

    // Ceremonial processional stone paving grid on front plaza (Z in [8.5, 16.8])
    for (let x = -22; x <= 22; x += 2.75) {
      poolTerracotta.get(24).addBox(x, 0.164, 12.6, 0.20, 0.012, 7.6, shadeColor(colTerracotta, 0.88), {
        groundY: 0.16,
        skipBottom: true,
      });
    }
    for (let z = 9.4; z <= 16.2; z += 2.2) {
      poolTerracotta.get(24).addBox(0, 0.164, z, 46.0, 0.012, 0.18, shadeColor(colTerracotta, 0.88), {
        groundY: 0.16,
        skipBottom: true,
      });
    }

    // Central basalt & cream stone runner directly leading into entrance_main
    poolStone.get(48).addBox(0, 0.168, 12.65, 5.6, 0.018, 8.3, shadeColor(colBasalt, 1.05), {
      groundY: 0.16,
      skipBottom: true,
    });
    poolStone.get(48).addBox(0, 0.174, 12.65, 4.4, 0.012, 8.1, shadeColor(colOffWhite, 0.98), {
      groundY: 0.16,
      skipBottom: true,
    });

    // Subtle stepped plinths flanking the central portal & academic wings
    for (const side of [-1, 1]) {
      poolStone.get(48).addBox(side * 14.5, 0.24, -2.0, 15.8, 0.16, 20.4, shadeColor(colCreamCantera, 0.95), {
        groundY: 0.16,
      });
      // Step riser on front plaza side
      poolStone.get(48).addBox(side * 14.5, 0.20, 8.45, 16.2, 0.08, 0.55, shadeColor(colTravertine, 0.92), {
        groundY: 0.16,
      });
    }

    // Rear courtyard lawn parterres (Z in [-11.0, -2.0])
    for (const side of [-1, 1]) {
      poolStone.get(48).addBox(side * 6.8, 0.24, -6.5, 7.2, 0.16, 6.2, colCreamCantera, { groundY: 0.16 });
      poolGreen.get(24).addBox(side * 6.8, 0.325, -6.5, 6.5, 0.04, 5.5, shadeColor(colFoliageBright, 0.92), {
        groundY: 0.30,
        skipBottom: true,
      });
    }
    // Central courtyard circular fountain basin (at X=0, Z=-6.5)
    poolStone.get(220).addRing(0, 0.16, -6.5, 1.85, 2.35, 0.48, 24, colCreamCantera, { groundY: 0.16 });
    poolStone.get(220).addRing(0, 0.16, -6.5, 0.05, 1.90, 0.18, 20, shadeColor(colBasalt, 0.92), { groundY: 0.16 });
    poolStone.get(220).addCylinder(0, 0.16, -6.5, 0.52, 0.42, 0.95, 16, colTravertine, { groundY: 0.16 });
    poolStone.get(220).addLathe(
      0,
      1.05,
      -6.5,
      [
        [0.18, 0.0],
        [0.72, 0.12],
        [0.92, 0.24],
        [0.86, 0.29],
        [0.32, 0.20],
        [0.24, 0.58],
        [0.08, 0.68],
      ],
      18,
      colOffWhite,
      { groundY: 0.16 }
    );

    // Monument campus sign plinth on front-left plaza
    poolStone.get(48).addBox(-11.2, 0.56, 14.2, 5.6, 0.80, 1.05, colBasalt, { groundY: 0.16 });
    poolStone.get(48).addBox(-11.2, 1.56, 14.2, 5.2, 1.24, 0.65, colOffWhite, { groundY: 0.96 });
    poolGreen.get(24).addBox(-11.2, 1.56, 14.54, 4.4, 0.86, 0.08, colUpGreen, { groundY: 0.96 });
    poolTerracotta.get(24).addBox(-11.2, 2.24, 14.2, 5.5, 0.16, 0.82, colTerracotta, { groundY: 0.96 });

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main — TRUE HOLLOW WALKABLE PORTAL (width=5.4m, height=5.2m, depth=9.5m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStone, "portal_stone");
    const poolWood = createPrimPool(grp, matWood, "portal_wood");
    const poolBronze = createPrimPool(grp, matBronze, "portal_bronze");
    const poolGreen = createPrimPool(grp, matGreen, "portal_green");
    const poolGlow = createPrimPool(grp, matAmberEmissive, "portal_glow");

    const openW = 5.4; // X in [-2.7, +2.7]
    const openH = 5.2; // Y in [0.16, 5.36]
    const zFront = 8.5;
    const zBack = -1.0; // depth = 9.5m
    const midZ = (zFront + zBack) * 0.5;
    const depth = zFront - zBack;

    // Walkable vestibule interior floor (flush with plaza runner)
    poolStone.get(48).addBox(0, 0.165, midZ, openW + 0.2, 0.02, depth + 0.2, shadeColor(colTravertine, 1.02), {
      groundY: 0.16,
      skipBottom: true,
    });
    // Geometric floor inlay strips inside vestibule
    for (let z = zBack + 1.0; z <= zFront - 1.0; z += 1.5) {
      poolStone.get(24).addBox(0, 0.178, z, openW - 0.6, 0.01, 0.14, colBasalt, {
        groundY: 0.16,
        skipBottom: true,
      });
    }

    // Coffered vestibule interior ceiling (Y = 5.36)
    poolStone.get(48).addBox(0, openH + 0.24, midZ, openW + 0.4, 0.24, depth + 0.4, shadeColor(colCreamCantera, 0.90), {
      groundY: 0.16,
    });
    for (let z = zBack + 0.95; z <= zFront - 0.85; z += 1.9) {
      poolWood.get(36).addBox(0, openH + 0.06, z, openW - 0.2, 0.16, 0.24, shadeColor(colWarmWood, 0.92), {
        groundY: 0.16,
      });
      // Warm amber cove lighting between coffers
      poolGlow.get(24).addBox(0, openH + 0.10, z + 0.92, openW - 1.4, 0.04, 0.12, colAmberGlow, {
        aoStrength: 0.0,
      });
    }

    // Sculpted side jamb piers lining the hollow vestibule (East/West inner walls)
    for (const side of [-1, 1]) {
      const px = side * (openW * 0.5 + 0.14);
      poolStone.get(48).addBox(px, 0.16 + openH * 0.5, midZ, 0.28, openH, depth, shadeColor(colCreamCantera, 0.96), {
        groundY: 0.16,
      });
      // Dark basalt interior dado base
      poolStone.get(48).addBox(side * (openW * 0.5 - 0.02), 0.76, midZ, 0.06, 1.20, depth - 0.2, colBasalt, {
        groundY: 0.16,
      });
      // Vertical pilasters inside vestibule
      for (let z = zBack + 0.8; z <= zFront - 0.6; z += 2.4) {
        poolStone.get(36).addBox(side * (openW * 0.5 - 0.04), 0.16 + openH * 0.5, z, 0.14, openH, 0.34, colOffWhite, {
          groundY: 0.16,
        });
      }
      // Front portal jamb columns framing entrance_main (+Z)
      poolStone.get(180).addCylinder(side * (openW * 0.5 + 0.38), 0.16, zFront + 0.22, 0.36, 0.32, openH - 0.2, 16, colOffWhite, {
        flutes: 12,
        groundY: 0.16,
      });
      poolStone.get(48).addBox(side * (openW * 0.5 + 0.38), 0.34, zFront + 0.22, 0.92, 0.36, 0.92, colBasalt, {
        groundY: 0.16,
      });
      poolStone.get(48).addBox(side * (openW * 0.5 + 0.38), openH + 0.04, zFront + 0.22, 0.96, 0.32, 0.96, colTravertine, {
        groundY: 0.16,
      });
      // Rear portal jamb trims (-Z)
      poolStone.get(48).addBox(side * (openW * 0.5 + 0.28), 0.16 + openH * 0.5, zBack - 0.08, 0.54, openH, 0.42, colOffWhite, {
        groundY: 0.16,
      });
      // Bronze directory plaques mounted flat on interior vestibule walls
      poolBronze.get(24).addBox(side * (openW * 0.5 - 0.05), 2.15, midZ + 1.2, 0.05, 1.4, 2.2, colBronze, {
        groundY: 0.16,
      });
      poolGreen.get(24).addBox(side * (openW * 0.5 - 0.075), 2.15, midZ + 1.2, 0.02, 1.16, 1.92, colUpGreen, {
        groundY: 0.16,
      });
    }

    // Deep cantilevered marquee / canopy over entrance_main (+Z)
    const canopyY = openH + 0.52;
    poolBronze.get(48).addBox(0, canopyY, zFront + 1.48, 9.2, 0.34, 2.96, colBronze, { groundY: 0.16 });
    poolWood.get(180).addBox(0, canopyY - 0.16, zFront + 1.45, 8.6, 0.08, 2.65, shadeColor(colWarmWood, 1.04), {
      groundY: 0.16,
    });
    // Canopy fascia green institutional stripe & warm amber illuminated bar
    poolGreen.get(24).addBox(0, canopyY + 0.04, zFront + 2.97, 8.4, 0.16, 0.04, colUpGreen, { groundY: 0.16 });
    poolGlow.get(24).addBox(0, canopyY - 0.19, zFront + 2.45, 7.6, 0.05, 0.14, colAmberGlow, { aoStrength: 0.0 });
    poolGlow.get(24).addBox(0, canopyY - 0.19, zFront + 1.05, 7.6, 0.05, 0.14, colAmberGlow, { aoStrength: 0.0 });
    // Sculpted keystone bracket above lintel
    poolStone.get(48).addBox(0, canopyY + 0.42, zFront + 0.34, 1.35, 0.68, 0.68, colOffWhite, { groundY: 0.16 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Primary_Architectural_Volume (Split around hollow entrance_main!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolPlaster = createPrimPool(grp, matPlaster, "main_plaster");
    const poolStone = createPrimPool(grp, matStone, "main_stone");
    const poolTerracotta = createPrimPool(grp, matTerracotta, "main_terracotta");

    // --- Central Monumental Portal Tower (X in [-7.0, 7.0], Z in [-1.0, 8.5]) ---
    // Split front/back to preserve TRUE HOLLOW opening X in [-2.7, +2.7], Y in [0.16, 5.36]
    for (const side of [-1, 1]) {
      // Left and right solid tower piers flanking entrance_main
      poolPlaster.get(48).addBox(side * 4.85, 7.41, 3.75, 4.30, 14.50, 9.50, colCreamCantera, {
        groundY: 0.16,
      });
      // Basalt lower plinth wrap on tower piers
      poolStone.get(48).addBox(side * 4.85, 0.86, 3.75, 4.52, 1.40, 9.76, colBasalt, {
        groundY: 0.16,
      });
    }
    // Upper tower lintel/spandrel block strictly ABOVE entrance_main (Y in [5.56, 14.66])
    poolPlaster.get(48).addBox(0, 10.11, 3.75, 5.42, 9.10, 9.50, colCreamCantera, {
      groundY: 0.16,
    });
    // Tower attic setback band
    poolStone.get(48).addBox(0, 14.82, 3.75, 13.8, 0.54, 9.2, colTravertine, { groundY: 0.16 });

    // --- East & West Academic Wings (X in [-22, -7] and [7, 22], Z in [-11.5, 7.5]) ---
    for (const side of [-1, 1]) {
      const wingX = side * 14.5;
      // Ground floor recessed wall behind colonnade arcade (Z in [-11.5, 4.6])
      poolPlaster.get(48).addBox(wingX, 2.76, -3.45, 15.0, 5.20, 16.1, shadeColor(colCreamCantera, 0.96), {
        groundY: 0.16,
      });
      // Ground floor basalt dado plinth
      poolStone.get(48).addBox(wingX, 0.72, -3.45, 15.24, 1.12, 16.3, colBasalt, {
        groundY: 0.16,
      });
      // Upper second floor overhanging over arcade (Z in [-11.5, 7.5], Y in [5.36, 10.80])
      poolPlaster.get(48).addBox(wingX, 8.08, -2.0, 15.0, 5.44, 19.0, colCreamCantera, {
        groundY: 0.16,
      });
      // Subtle terracotta end-bay feature walls on outer ±X facades
      poolTerracotta.get(48).addBox(side * 21.85, 5.48, -2.0, 0.44, 10.64, 18.6, shadeColor(colTerracotta, 0.92), {
        groundY: 0.16,
      });
    }

    // --- Rear Cloister Pavilion (X in [-18.5, 18.5], Z in [-17.5, -11.5], height 9.6m) ---
    poolPlaster.get(48).addBox(0, 4.88, -14.5, 37.0, 9.44, 6.0, shadeColor(colCreamCantera, 0.94), {
      groundY: 0.16,
    });
    poolStone.get(48).addBox(0, 0.72, -14.5, 37.3, 1.12, 6.26, colBasalt, {
      groundY: 0.16,
    });
    // Slightly projecting rear central pediment pavilion
    poolPlaster.get(48).addBox(0, 5.75, -14.5, 11.2, 11.18, 6.8, colOffWhite, {
      groundY: 0.16,
    });

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matStone, "facade_stone");
    const poolTerracotta = createPrimPool(grp, matTerracotta, "facade_terra");
    const poolBronze = createPrimPool(grp, matBronze, "facade_iron");
    const poolGreen = createPrimPool(grp, matGreen, "facade_green");

    // Front (+Z) ground-floor arcades along West & East academic wings
    for (const side of [-1, 1]) {
      const xStart = side === -1 ? -22.0 : 7.0;
      poolStone.get(3200).addArcadeRow(xStart, 0.32, 6.85, 4, 3.75, 4.95, 1.15, 0.74, colOffWhite, {
        segs: 14,
        groundY: 0.32,
        centered: false,
      });

      // Vertical terracotta brise-soleil louver fins on upper wing facade (+Z)
      for (let bay = 0; bay < 4; bay++) {
        const bx = xStart + bay * 3.75 + 1.875;
        // Fluted pilaster between upper bays
        if (bay > 0) {
          poolStone.get(48).addBox(xStart + bay * 3.75, 8.08, 7.62, 0.62, 5.36, 0.34, colOffWhite, {
            groundY: 0.16,
          });
        }
        // Subtle Juliet balcony under alternating bays
        if (bay === 1 || bay === 2) {
          addBalcony(poolStone, poolBronze, bx, 5.75, 7.50, 2.75, 0.85, colOffWhite, colBronze);
        }
        // Terracotta vertical sun-shading fins flanking upper windows
        for (const fOff of [-1.22, -1.04, 1.04, 1.22]) {
          poolTerracotta.get(24).addBox(bx + fOff, 8.08, 7.58, 0.10, 4.2, 0.30, colTerracotta, {
            groundY: 0.16,
          });
        }
      }

      // Fluted monumental pilasters on the central Portal Tower piers (+Z & -Z)
      for (const zP of [8.64, -1.14]) {
        for (const pOff of [3.55, 6.25]) {
          poolStone.get(180).addCylinder(side * pOff, 1.56, zP, 0.32, 0.29, 12.6, 12, colOffWhite, {
            flutes: 10,
            groundY: 0.16,
          });
          poolStone.get(36).addBox(side * pOff, 14.28, zP, 0.86, 0.32, 0.56, colTravertine, {
            groundY: 0.16,
          });
        }
      }

      // Rear courtyard colonnade framing inner quad (along rear pavilion face)
      const qStart = side === -1 ? -18.2 : 5.6;
      poolStone.get(2400).addArcadeRow(qStart, 0.16, -11.35, 3, 4.2, 4.85, 0.85, 0.65, colOffWhite, {
        segs: 12,
        groundY: 0.16,
        centered: false,
      });

      // Decorative green institutional plaque medallions on upper tower piers
      poolGreen.get(48).addCylinder(side * 4.9, 11.4, 8.62, 0.72, 0.72, 0.16, 18, colUpGreen, {
        groundY: 0.16,
      });
      poolBronze.get(48).addRing(side * 4.9, 11.38, 8.62, 0.68, 0.82, 0.18, 18, colBronze, {
        groundY: 0.16,
      });
    }

    // Grand central arch molding above entrance_main canopy (+Z and -Z)
    poolStone.get(1200).addArch(0, 6.95, 8.65, 4.35, 5.4, 0.55, 0.58, 18, colOffWhite, { groundY: 0.16 });
    poolStone.get(1200).addArch(0, 6.95, -1.15, 4.35, 5.4, 0.55, 0.58, 18, colOffWhite, { groundY: 0.16 });

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolFrame = createPrimPool(grp, matBronze, "win_frame");
    const poolGlass = createPrimPool(grp, matGlass, "win_glass");
    const poolStone = createPrimPool(grp, matStone, "win_stone");
    const poolGlow = createPrimPool(grp, matAmberEmissive, "win_glow");

    // Grand central arched loggia curtain glazing above entrance_main (+Z & -Z)
    addWindowAssembly(poolFrame, poolGlass, poolStone, poolGlow, 0, 7.25, 8.52, 3.6, 4.35, "+Z", {
      cols: 3,
      rows: 3,
      recessed: 0.28,
      withGlow: true,
      colFrame: colBronze,
      colGlass: colWarmGlass,
      colSill: colOffWhite,
      colGlow: colAmberGlow,
    });
    addWindowAssembly(poolFrame, poolGlass, poolStone, poolGlow, 0, 7.25, -1.02, 3.6, 4.35, "-Z", {
      cols: 3,
      rows: 3,
      recessed: 0.28,
      withGlow: true,
      colFrame: colBronze,
      colGlass: colWarmGlass,
      colSill: colOffWhite,
      colGlow: colAmberGlow,
    });

    // Tower side pier tall narrow windows (+Z & -Z)
    for (const side of [-1, 1]) {
      for (const fz of [8.52, -1.02]) {
        const dir = fz > 0 ? "+Z" : "-Z";
        addWindowAssembly(poolFrame, poolGlass, poolStone, poolGlow, side * 4.9, 6.95, fz, 1.55, 3.35, dir, {
          cols: 2,
          rows: 3,
          recessed: 0.24,
          withGlow: dir === "+Z",
          colFrame: colBronze,
          colGlass: colWarmGlass,
          colSill: colTravertine,
          colGlow: colAmberGlow,
        });
      }

      // Academic wing windows — front (+Z upper & ground recessed)
      const xStart = side === -1 ? -22.0 : 7.0;
      for (let bay = 0; bay < 4; bay++) {
        const bx = xStart + bay * 3.75 + 1.875;
        // Upper floor
        addWindowAssembly(poolFrame, poolGlass, poolStone, poolGlow, bx, 6.65, 7.52, 1.85, 2.85, "+Z", {
          cols: 2,
          rows: 2,
          recessed: 0.22,
          withGlow: bay % 2 === 0,
          colFrame: colBronze,
          colGlass: colWarmGlass,
          colSill: colOffWhite,
          colGlow: colAmberGlow,
        });
        // Ground floor recessed inside arcade
        addWindowAssembly(poolFrame, poolGlass, poolStone, poolGlow, bx, 1.35, 4.62, 2.15, 2.95, "+Z", {
          cols: 2,
          rows: 2,
          recessed: 0.20,
          withGlow: true,
          colFrame: colBronze,
          colGlass: colWarmGlass,
          colSill: colTravertine,
          colGlow: colAmberGlow,
        });
        // Rear courtyard-facing upper windows
        addWindowAssembly(poolFrame, poolGlass, poolStone, poolGlow, bx, 6.65, -11.52, 1.85, 2.65, "-Z", {
          cols: 2,
          rows: 2,
          recessed: 0.20,
          withGlow: bay % 2 === 1,
          colFrame: colBronze,
          colGlass: colWarmGlass,
          colSill: colOffWhite,
          colGlow: colAmberGlow,
        });
      }

      // Outer East/West flank facade windows (±X)
      const dirX = side === 1 ? "+X" : "-X";
      for (let z = -8.5; z <= 4.5; z += 4.3) {
        addWindowAssembly(poolFrame, poolGlass, poolStone, poolGlow, side * 22.08, 6.65, z, 1.95, 2.75, dirX, {
          cols: 2,
          rows: 2,
          recessed: 0.22,
          withGlow: true,
          colFrame: colBronze,
          colGlass: colWarmGlass,
          colSill: colOffWhite,
          colGlow: colAmberGlow,
        });
      }
    }

    // Rear Cloister Pavilion North exterior windows (-Z)
    for (let x = -14; x <= 14; x += 4.66) {
      addWindowAssembly(poolFrame, poolGlass, poolStone, poolGlow, x, 5.85, -17.52, 2.1, 2.45, "-Z", {
        cols: 2,
        rows: 2,
        recessed: 0.20,
        withGlow: Math.abs(x) < 6,
        colFrame: colBronze,
        colGlass: colWarmGlass,
        colSill: colOffWhite,
        colGlow: colAmberGlow,
      });
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (never crossing entrance_main opening!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolStone = createPrimPool(grp, matStone, "cornice_stone");
    const poolGreen = createPrimPool(grp, matGreen, "cornice_green");
    const poolTerracotta = createPrimPool(grp, matTerracotta, "cornice_terra");

    // Molded cornice profile wrapping Academic Wings (Y = 10.80)
    for (const side of [-1, 1]) {
      const cx = side * 14.5;
      // Front (+Z) upper cornice
      poolStone.get(180).addCorniceProfile(cx, 10.75, 7.52, 15.4, 0.56, null, colOffWhite, {
        groundY: 0.16,
      });
      // Rear (-Z) upper cornice
      poolStone.get(180).addCorniceProfile(cx, 10.75, -11.52, 15.4, 0.52, null, colOffWhite, {
        groundY: 0.16,
        yaw: Math.PI,
      });
      // Stringcourse above ground-floor arcade (Y = 5.36)
      poolStone.get(180).addCorniceProfile(cx, 5.25, 7.45, 15.4, 0.42, null, colTravertine, {
        groundY: 0.16,
      });
      // UP forest-green horizontal frieze trim
      poolGreen.get(24).addBox(cx, 10.42, 7.58, 15.1, 0.26, 0.12, colUpGreen, { groundY: 0.16 });
      // Parapet wall & terracotta coping along front & rear wing edges
      poolStone.get(36).addBox(cx, 11.42, 7.35, 15.0, 0.68, 0.40, colCreamCantera, { groundY: 0.16 });
      poolTerracotta.get(36).addBox(cx, 11.82, 7.35, 15.2, 0.14, 0.56, colTerracotta, { groundY: 0.16 });
      poolStone.get(36).addBox(cx, 11.42, -11.35, 15.0, 0.68, 0.40, colCreamCantera, { groundY: 0.16 });
      poolTerracotta.get(36).addBox(cx, 11.82, -11.35, 15.2, 0.14, 0.56, colTerracotta, { groundY: 0.16 });
    }

    // Central Portal Tower cornice (Y = 14.55)
    poolStone.get(180).addCorniceProfile(0, 14.48, 8.55, 14.4, 0.68, null, colOffWhite, { groundY: 0.16 });
    poolStone.get(180).addCorniceProfile(0, 14.48, -1.05, 14.4, 0.68, null, colOffWhite, {
      groundY: 0.16,
      yaw: Math.PI,
    });
    poolGreen.get(24).addBox(0, 14.12, 8.58, 14.2, 0.34, 0.14, colUpGreen, { groundY: 0.16 });
    poolGreen.get(24).addBox(0, 14.12, -1.08, 14.2, 0.34, 0.14, colUpGreen, { groundY: 0.16 });
    // Tower parapet & corner finials
    for (const tz of [8.32, -0.82]) {
      poolStone.get(36).addBox(0, 15.28, tz, 13.9, 0.68, 0.46, colCreamCantera, { groundY: 0.16 });
      poolTerracotta.get(36).addBox(0, 15.68, tz, 14.2, 0.16, 0.62, colTerracotta, { groundY: 0.16 });
    }
    for (const sx of [-6.95, 6.95]) {
      for (const sz of [-0.82, 8.32]) {
        poolStone.get(48).addBox(sx, 15.72, sz, 0.85, 0.92, 0.85, colOffWhite, { groundY: 0.16 });
        poolStone.get(120).addLathe(
          sx,
          16.18,
          sz,
          [
            [0.30, 0.0],
            [0.24, 0.25],
            [0.32, 0.42],
            [0.12, 0.68],
            [0.02, 0.88],
          ],
          12,
          colTerracotta,
          { groundY: 0.16 }
        );
      }
    }

    // Rear Cloister Pavilion cornice & parapet (Y = 9.60)
    poolStone.get(180).addCorniceProfile(0, 9.52, -17.52, 37.4, 0.52, null, colOffWhite, {
      groundY: 0.16,
      yaw: Math.PI,
    });
    poolTerracotta.get(36).addBox(0, 10.12, -17.35, 37.6, 0.16, 0.56, colTerracotta, { groundY: 0.16 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolStone = createPrimPool(grp, matStone, "roof_stone");
    const poolTerracotta = createPrimPool(grp, matTerracotta, "roof_tile");
    const poolBronze = createPrimPool(grp, matBronze, "roof_metal");
    const poolGlass = createPrimPool(grp, matGlass, "roof_glass");
    const poolGlow = createPrimPool(grp, matAmberEmissive, "roof_glow");

    // Elastomeric azotea flat roof decks
    for (const side of [-1, 1]) {
      poolStone.get(36).addBox(side * 14.5, 11.02, -2.0, 14.4, 0.24, 18.2, colRoofMembrane, { groundY: 0.16 });
      // Pitched terracotta tile roof crowning front ridge of each academic wing
      poolTerracotta.get(6400).addPitchedTileRoof(side * 14.5, 11.14, 2.2, 13.8, 2.25, 8.6, colTerracotta, {
        ribsX: 16,
        groundY: 0.16,
      });

      // Realistic azotea utility equipment behind pitched roofs
      addSolarHeater(poolBronze, poolGlass, poolStone, side * 12.2, 11.14, -5.8, colBronze, colWarmGlass, colBasalt);
      addSolarHeater(poolBronze, poolGlass, poolStone, side * 16.5, 11.14, -5.8, colBronze, colWarmGlass, colBasalt);
      addTinaco(poolStone, poolBronze, side * 19.6, 11.14, -8.6, colCreamCantera, colBasalt);
      addTinaco(poolStone, poolBronze, side * 19.6, 11.14, -6.8, colCreamCantera, colBasalt);

      // Screened HVAC enclosure
      poolBronze.get(96).addBox(side * 10.6, 11.74, -8.4, 2.8, 1.2, 2.2, shadeColor(colBasalt, 1.08), {
        groundY: 0.16,
      });
      for (let i = 0; i < 4; i++) {
        poolBronze.get(24).addBox(side * 10.6, 11.42 + i * 0.24, -7.28, 2.5, 0.08, 0.08, colBronze, {
          groundY: 0.16,
        });
      }
      // Pyramidal skylight over inner academic bay
      poolBronze.get(48).addBox(side * 14.5, 11.24, -8.6, 3.2, 0.22, 2.6, colBronze, { groundY: 0.16 });
      poolGlass.get(48).addGabledRoof(side * 14.5, 11.35, -8.6, 3.0, 0.65, 2.4, colWarmGlass, { groundY: 0.16 });
    }

    // Rear Cloister Pavilion pitched terracotta tile roof
    poolTerracotta.get(6400).addPitchedTileRoof(0, 9.76, -14.5, 36.2, 1.95, 5.8, shadeColor(colTerracotta, 0.96), {
      ribsX: 28,
      groundY: 0.16,
    });

    // Central Portal Tower flat deck + iconic Clock/Bell Cupola & Lantern (Y = 15.0 to 17.85m)
    poolStone.get(48).addBox(0, 15.08, 3.75, 13.0, 0.24, 8.6, colRoofMembrane, { groundY: 0.16 });
    // Octagonal cupola base drum
    poolStone.get(180).addCylinder(0, 15.16, 3.75, 2.85, 2.75, 1.05, 8, colOffWhite, { groundY: 0.16 });
    // Warm amber illuminated clock faces facing +Z and -Z
    for (const dir of [-1, 1]) {
      const cz = 3.75 + dir * 2.62;
      poolBronze.get(64).addCylinder(0, 15.65, cz, 0.56, 0.56, 0.14, 18, colBronze, { groundY: 0.16 });
      poolGlow.get(48).addCylinder(0, 15.68, cz + dir * 0.04, 0.44, 0.44, 0.08, 18, colAmberGlow, { aoStrength: 0.0 });
    }
    // Cupola arched lantern colonnade (8 slim stone columns)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const lx = Math.cos(a) * 1.95;
      const lz = 3.75 + Math.sin(a) * 1.95;
      poolStone.get(96).addCylinder(lx, 16.21, lz, 0.17, 0.15, 0.95, 10, colOffWhite, { groundY: 0.16 });
    }
    // Warm interior lantern core glow
    poolGlow.get(96).addCylinder(0, 16.25, 3.75, 0.92, 0.92, 0.85, 12, shadeColor(colAmberGlow, 0.92), {
      aoStrength: 0.0,
    });
    // Stepped terracotta cupola dome (strictly <= 18.0m total height!)
    poolTerracotta.get(480).addLathe(
      0,
      17.12,
      3.75,
      [
        [2.25, 0.0],
        [2.10, 0.16],
        [1.72, 0.36],
        [1.18, 0.52],
        [0.48, 0.62],
        [0.06, 0.72],
      ],
      16,
      colTerracotta,
      { groundY: 0.16 }
    );
    // Bronze finial spire capped cleanly at Y = 17.98m (< 18.0m)
    poolBronze.get(48).addCylinder(0, 17.78, 3.75, 0.09, 0.025, 0.20, 8, colBronze, { groundY: 0.16 });

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (strictly off-asphalt!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matStone, "prop_stone");
    const poolBronze = createPrimPool(grp, matBronze, "prop_bronze");
    const poolWood = createPrimPool(grp, matWood, "prop_wood");
    const poolFoliage = createPrimPool(grp, matFoliage, "prop_foliage");
    const poolGlow = createPrimPool(grp, matAmberEmissive, "prop_glow");
    const poolGreen = createPrimPool(grp, matGreen, "prop_green");

    // Front plaza off-asphalt tree pits along banqueta (Z = 14.8, well behind Z=17.0 curb)
    const treeSpots = [
      [-23.5, 13.6, 0.16, 8.2],
      [-15.8, 12.8, 0.16, 7.6],
      [15.8, 12.8, 0.16, 7.8],
      [23.5, 13.6, 0.16, 8.4],
      [-24.2, 1.5, 0.16, 9.0],
      [24.2, 1.5, 0.16, 9.2],
      [-24.2, -10.0, 0.16, 8.5],
      [24.2, -10.0, 0.16, 8.8],
      [-6.8, -6.5, 0.32, 7.2],
      [6.8, -6.5, 0.32, 7.4],
    ];
    for (let i = 0; i < treeSpots.length; i++) {
      const [tx, tz, baseY, h] = treeSpots[i];
      poolStone.get(220).addRing(tx, baseY, tz, 0.85, 1.18, 0.24, 16, colCreamCantera, { groundY: baseY });
      poolBronze.get(180).addRing(tx, baseY + 0.01, tz, 0.35, 0.84, 0.03, 16, colBronze, { groundY: baseY });
      const canopyCol = i % 2 === 0 ? colFoliageDeep : colFoliageBright;
      poolFoliage.get(4600).addTreeCluster(tx, baseY, tz, 2, 0.95, h, colTreeBark, canopyCol, {
        seed: 700 + i * 37,
        trunkSegs: 8,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
        groundY: baseY,
      });
    }

    // Raised botanical planter beds flanking the front portal approach
    for (const side of [-1, 1]) {
      poolStone.get(48).addBox(side * 9.8, 0.38, 10.6, 6.2, 0.44, 1.65, colTravertine, { groundY: 0.16 });
      addShrubRow(poolFoliage, side * 7.2, side * 12.4, 0.56, 10.6, 5, 0.46, colFoliageDeep, side * 3 + 10);
      // Courtyard side planters
      poolStone.get(48).addBox(side * 12.6, 0.38, -6.5, 1.4, 0.44, 5.2, colTravertine, { groundY: 0.16 });
      addShrubRow(poolFoliage, side * 12.6, side * 12.6, 0.56, -8.2, 3, 0.42, colFoliageBright, side * 5 + 2);
    }

    // Sculpted bronze & warm-amber bollards flanking entrance_main approach & plaza curb
    for (const bx of [-12.5, -10.0, -7.5, -3.4, 3.4, 7.5, 10.0, 12.5]) {
      addBollard(poolBronze, poolGlow, bx, 0.16, 15.85, colBronze, colAmberGlow);
    }
    for (const bz of [10.4, 12.2, 14.0]) {
      addBollard(poolBronze, poolGlow, -3.15, 0.16, bz, colBronze, colAmberGlow);
      addBollard(poolBronze, poolGlow, 3.15, 0.16, bz, colBronze, colAmberGlow);
    }

    // Warm-amber pedestrian streetlamps along the banqueta & rear courtyard
    const lampSpots = [
      [-19.5, 16.0, 0.16, 4.4],
      [-6.8, 16.0, 0.16, 4.4],
      [6.8, 16.0, 0.16, 4.4],
      [19.5, 16.0, 0.16, 4.4],
      [-3.8, -2.5, 0.16, 3.8],
      [3.8, -2.5, 0.16, 3.8],
      [-3.8, -10.2, 0.16, 3.8],
      [3.8, -10.2, 0.16, 3.8],
    ];
    for (const [lx, lz, ly, lh] of lampSpots) {
      addLampPost(poolBronze, poolGlow, lx, ly, lz, lh, colBronze, colAmberGlow);
    }

    // Parota wood & stone campus benches
    addBench(poolStone, poolWood, -10.2, 0.16, 12.6, 0, colTravertine, colWarmWood);
    addBench(poolStone, poolWood, 10.2, 0.16, 12.6, 0, colTravertine, colWarmWood);
    addBench(poolStone, poolWood, -4.6, 0.16, -6.5, Math.PI * 0.5, colTravertine, colWarmWood);
    addBench(poolStone, poolWood, 4.6, 0.16, -6.5, -Math.PI * 0.5, colTravertine, colWarmWood);

    // Ceremonial twin flagpoles flanking the forecourt plaza
    for (const side of [-1, 1]) {
      const fx = side * 6.4;
      const fz = 12.2;
      poolStone.get(48).addCylinder(fx, 0.16, fz, 0.42, 0.34, 0.48, 12, colBasalt, { groundY: 0.16 });
      poolBronze.get(96).addCylinder(fx, 0.64, fz, 0.08, 0.04, 10.2, 10, colOffWhite, { groundY: 0.16 });
      poolBronze.get(48).addSphere(fx, 10.92, fz, 0.11, 0.11, 0.11, 6, 8, colAmberGlow, { groundY: 0.16 });
      // Subtle campus pennant flag
      poolGreen.get(24).addBox(fx + side * 0.82, 9.65, fz, 1.56, 0.92, 0.04, side === -1 ? colUpGreen : colTerracotta, {
        groundY: 0.16,
      });
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Assemble hierarchy under single root node
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootRequired = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...nonRootRequired];
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }

  const orderedChildren = childNames.map((partName) => {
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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 8.5,
        widthM: 5.4,
        heightM: 5.2,
        hollowDepthM: 9.5,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL70();
