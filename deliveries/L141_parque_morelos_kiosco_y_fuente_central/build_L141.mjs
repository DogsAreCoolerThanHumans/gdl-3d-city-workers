#!/usr/bin/env node
/**
 * Wave-8 Landmark Shard Builder: L141
 * Parque Morelos Kiosco y Fuente Central (Guadalajara, Jalisco)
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
const SHARD_ID = "L141";
const BUILDER_NAME = "build_L141.mjs";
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

function addOctagonPrism(mb, cx, y0, cz, rBottom, rTop, height, rgba, opts = {}) {
  mb.addCylinder(cx, y0, cz, rBottom, rTop, height, 8, rgba, {
    phase: Math.PI / 8,
    ...opts,
  });
}

function addMoldedUrn(mb, cx, y0, cz, scale, rgba, opts = {}) {
  const prof = [
    [0.0, 0.0],
    [0.26 * scale, 0.0],
    [0.26 * scale, 0.14 * scale],
    [0.14 * scale, 0.24 * scale],
    [0.12 * scale, 0.36 * scale],
    [0.28 * scale, 0.56 * scale],
    [0.32 * scale, 0.78 * scale],
    [0.22 * scale, 0.96 * scale],
    [0.28 * scale, 1.06 * scale],
    [0.18 * scale, 1.12 * scale],
    [0.0, 1.16 * scale],
  ];
  mb.addLathe(cx, y0, cz, prof, 10, rgba, opts);
}

function addLampPost(poolIron, poolGlow, x, y0, z, height, colIron, colBrass, colGlow, dualArm = true) {
  const iron = poolIron.get(320);
  const glow = poolGlow.get(160);
  const baseProf = [
    [0.0, 0.0],
    [0.26, 0.0],
    [0.24, 0.18],
    [0.18, 0.28],
    [0.19, 0.72],
    [0.14, 0.86],
    [0.11, 1.05],
    [0.065, height - 0.55],
    [0.10, height - 0.45],
    [0.05, height - 0.30],
    [0.0, height - 0.26],
  ];
  iron.addLathe(x, y0, z, baseProf, 8, colIron, { groundY: 0.0 });
  iron.addCylinder(x, y0 + 0.86, z, 0.12, 0.12, 0.08, 8, colBrass, { groundY: 0.0 });

  if (dualArm) {
    for (const sgn of [-1, 1]) {
      const pts = [
        [x, y0 + height - 0.65, z],
        [x + sgn * 0.28, y0 + height - 0.42, z],
        [x + sgn * 0.56, y0 + height - 0.52, z],
        [x + sgn * 0.62, y0 + height - 0.38, z],
      ];
      iron.addTube(pts, 0.032, 5, colIron, { groundY: 0.0 });
      iron.addCylinder(x + sgn * 0.62, y0 + height - 0.38, z, 0.11, 0.14, 0.08, 8, colBrass, { groundY: 0.0 });
      glow.addSphere(x + sgn * 0.62, y0 + height - 0.16, z, 0.17, 0.20, 0.17, 6, 8, colGlow, {
        aoStrength: 0.05,
        groundY: 0.0,
      });
      iron.addCylinder(x + sgn * 0.62, y0 + height + 0.02, z, 0.17, 0.02, 0.12, 8, colIron, { groundY: 0.0 });
    }
  } else {
    iron.addCylinder(x, y0 + height - 0.26, z, 0.13, 0.16, 0.08, 8, colBrass, { groundY: 0.0 });
    glow.addSphere(x, y0 + height - 0.02, z, 0.20, 0.24, 0.20, 6, 8, colGlow, {
      aoStrength: 0.05,
      groundY: 0.0,
    });
    iron.addCylinder(x, y0 + height + 0.18, z, 0.21, 0.02, 0.14, 8, colIron, { groundY: 0.0 });
  }
}

function addParkBench(poolWood, poolIron, cx, y0, cz, yaw, colWood, colIron) {
  const iron = poolIron.get(160);
  const wood = poolWood.get(180);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * c + lz * s,
    y0 + ly,
    cz - lx * s + lz * c,
  ];
  // 3 cast-iron leg frames
  for (const lx of [-0.88, 0.0, 0.88]) {
    const pF = xform(lx, 0.22, 0.24);
    const pB = xform(lx, 0.22, -0.24);
    const pSeat = xform(lx, 0.44, 0.0);
    const pBack = xform(lx, 0.72, -0.26);
    iron.addBox(pF[0], pF[1], pF[2], 0.06, 0.44, 0.07, colIron, { yaw, groundY: 0.0 });
    iron.addBox(pB[0], pB[1], pB[2], 0.06, 0.44, 0.07, colIron, { yaw, groundY: 0.0 });
    iron.addBox(pSeat[0], pSeat[1], pSeat[2], 0.06, 0.06, 0.54, colIron, { yaw, groundY: 0.0 });
    iron.addBox(pBack[0], pBack[1], pBack[2], 0.055, 0.56, 0.06, colIron, { yaw, groundY: 0.0 });
    if (lx !== 0.0) {
      const pArm = xform(lx, 0.62, 0.02);
      iron.addBox(pArm[0], pArm[1], pArm[2], 0.06, 0.05, 0.48, colIron, { yaw, groundY: 0.0 });
    }
  }
  // Seat slats
  for (let i = 0; i < 4; i++) {
    const lz = -0.18 + i * 0.13;
    const p = xform(0, 0.48, lz);
    wood.addBox(p[0], p[1], p[2], 1.98, 0.04, 0.095, shadeColor(colWood, 0.94 + i * 0.03), {
      yaw,
      groundY: 0.0,
    });
  }
  // Backrest slats
  for (let i = 0; i < 3; i++) {
    const ly = 0.62 + i * 0.14;
    const p = xform(0, ly, -0.22);
    wood.addBox(p[0], p[1], p[2], 1.98, 0.095, 0.038, shadeColor(colWood, 0.92 + i * 0.04), {
      yaw,
      groundY: 0.0,
    });
  }
}

function addBollard(poolStone, poolIron, poolGlow, x, y0, z, colStone, colIron, colGlow, lit = false) {
  const stone = poolStone.get(120);
  const iron = poolIron.get(80);
  const prof = [
    [0.0, 0.0],
    [0.20, 0.0],
    [0.19, 0.14],
    [0.15, 0.22],
    [0.14, 0.72],
    [0.17, 0.78],
    [0.12, 0.88],
    [0.0, 0.92],
  ];
  stone.addLathe(x, y0, z, prof, 8, colStone, { groundY: 0.0 });
  iron.addCylinder(x, y0 + 0.72, z, 0.148, 0.148, 0.05, 8, colIron, { groundY: 0.0 });
  if (lit) {
    const glow = poolGlow.get(40);
    glow.addCylinder(x, y0 + 0.64, z, 0.146, 0.146, 0.07, 8, colGlow, {
      aoStrength: 0.05,
      groundY: 0.0,
    });
  }
}

function addTactileRamp(poolRamp, cx, cz, widthX, depthZ, colYellow) {
  const mb = poolRamp.get(180);
  mb.addFlatQuad(
    [cx - widthX * 0.5, 0.014, cz + depthZ * 0.5],
    [cx + widthX * 0.5, 0.014, cz + depthZ * 0.5],
    [cx + widthX * 0.5, 0.16, cz - depthZ * 0.5],
    [cx - widthX * 0.5, 0.16, cz - depthZ * 0.5],
    colYellow,
    { groundY: 0.0 }
  );
  // Subtle tactile domes strip at curb transition
  const nCols = Math.max(4, Math.floor(widthX / 0.28));
  for (let i = 0; i < nCols; i++) {
    const tx = cx - widthX * 0.44 + (i / (nCols - 1)) * widthX * 0.88;
    mb.addBox(tx, 0.045, cz + depthZ * 0.34, 0.08, 0.025, 0.18, shadeColor(colYellow, 1.06), {
      groundY: 0.0,
    });
  }
}

function addRadialPavingPatch(poolStone, cx, y0, cz, rIn, rOut, segs, rings, colA, colB) {
  const mb = poolStone.get((segs + 1) * (rings + 1) + 16);
  const start = mb.vertexCount;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const rad = rIn + (rOut - rIn) * t;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const x = cx + Math.cos(a) * rad;
      const z = cz + Math.sin(a) * rad;
      const check = (r + Math.floor(i / 2)) % 2 === 0;
      const col = check ? colA : colB;
      mb.addVertex(x, y0 + (check ? 0.004 : 0.0), z, 0, 1, 0, x * 0.25, z * 0.25, col);
    }
  }
  const stride = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < segs; i++) {
      const a = start + r * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mb.addQuad(a, d, c, b);
    }
  }
}

function buildL141() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L141_Parque_Morelos_Kiosco_y_Fuente_Central");

  // Warm Zero-Blue Guadalajara Materials (Palette: #DFC5A2, #C9A173, #8E4B32, #3A3632, #2D6A4F, #FFB74D)
  const matCantera = scene.addMaterial("Cantera_Parque_Morelos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matSandstone = scene.addMaterial("Adoquin_Y_Piedra_Morelos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.84,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Teja_Morelos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Y_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.32,
  });
  const matBrass = scene.addMaterial("Bronce_Envejecido_Kiosco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.24,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Pabellon", {
    baseColorFactor: [0.42, 0.33, 0.22, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Arbolado_Parque_Morelos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWater = scene.addMaterial("Agua_Fuente_Esmeralda", {
    baseColorFactor: [0.24, 0.34, 0.26, 1],
    metallicFactor: 0.35,
    roughnessFactor: 0.08,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.62, 0.16],
    doubleSided: true,
  });

  // Linear Colors (Zero-Blue OLED palette)
  const colCantera = hexToLinear("#DFC5A2");
  const colCanteraLight = hexToLinear("#EAE0CE");
  const colCanteraDark = hexToLinear("#C9A173");
  const colTerracotta = hexToLinear("#8E4B32");
  const colBrickWarm = hexToLinear("#A95D3E");
  const colAsphalt = hexToLinear("#332F2C");
  const colRecinto = hexToLinear("#49433E");
  const colIron = hexToLinear("#3A3632");
  const colBrass = hexToLinear("#B68548");
  const colWood = hexToLinear("#78492A");
  const colJade = hexToLinear("#2D6A4F");
  const colLeafMid = hexToLinear("#3F6E4C");
  const colLeafWarm = hexToLinear("#567D4B");
  const colPrimavera = hexToLinear("#E0A640");
  const colTrunk = hexToLinear("#4A3423");
  const colSoil = hexToLinear("#4A3A2B");
  const colAmber = hexToLinear("#FFB74D");
  const colTactile = hexToLinear("#D99A2B");
  const colWater = hexToLinear("#2D5642");

  // Shared Coordinate Constants (56m X x 52m Z, base strictly Y = 0.000m)
  // Kiosco center: (0, y, -4.5)
  // Fuente Central center: (0, y, +9.2)
  // Main street-front entrance portal (+Z Calzada Independencia Norte): Z = +20.0m
  const KIOSCO_X = 0.0;
  const KIOSCO_Z = -4.5;
  const KIOSCO_R = 6.2;
  const KIOSCO_FLOOR_Y = 1.28;
  const FOUNT_X = 0.0;
  const FOUNT_Z = 9.2;
  const ENTRANCE_Z = 20.0;
  const ENTRANCE_OPEN_W = 4.4;
  const ENTRANCE_OPEN_H = 4.04; // 0.16..4.20m
  const ENTRANCE_DEPTH = 5.2;   // Z: +20.0..+14.8m

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (Grounded Y=0.000, 0.16m banqueta, tactile ramps,
  //    radial paving, stepped Kiosco plinth, tiered Fuente Central, planters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolBase = createPrimPool(grp, matSandstone, "plaza_apron_stone");
    const poolCantera = createPrimPool(grp, matCantera, "plaza_cantera_steps");
    const poolBrass = createPrimPool(grp, matBrass, "plaza_fountain_brass");
    const poolWater = createPrimPool(grp, matWater, "fountain_water_surface");
    const poolSoil = createPrimPool(grp, matFoliage, "planter_soil_beds");
    const poolGlow = createPrimPool(grp, matWarmOled, "fountain_amber_uplights");

    // Street apron base plate resting cleanly at Y = 0.0000m (56m x 52m)
    poolBase.get(64).addBox(0, 0.008, 0, 56.0, 0.016, 52.0, colAsphalt, { groundY: 0.0 });

    // South Calzada Independencia Norte road lane strip (Z: +21.6..+26.0)
    poolBase.get(64).addBox(0, 0.018, 23.8, 56.0, 0.02, 4.4, shadeColor(colAsphalt, 0.92), { groundY: 0.0 });
    // Warm dashed lane markings along Calzada Independencia Norte
    for (let x = -22; x <= 22; x += 6) {
      poolCantera.get(32).addBox(x, 0.029, 24.0, 3.0, 0.006, 0.14, shadeColor(colCantera, 0.92), { groundY: 0.0 });
    }
    // Crosswalk zebra stripes aligned with entrance_main
    for (let i = -3; i <= 3; i++) {
      poolCantera.get(32).addBox(i * 0.72, 0.029, 22.8, 0.40, 0.006, 2.2, shadeColor(colCanteraLight, 0.92), { groundY: 0.0 });
    }

    // Continuous raised 0.16m concrete/cantera park plaza slab (banqueta)
    // X in [-26.2, +26.2] (52.4m), Z in [-24.2, +21.6] (45.8m)
    poolBase.get(64).addBox(0, 0.08, -1.3, 52.4, 0.16, 45.8, colCantera, { groundY: 0.0 });

    // Beveled perimeter curb ring around the raised 0.16m plaza
    const curbPieces = [
      [0, 21.6, 52.8, 0.36],
      [0, -24.2, 52.8, 0.36],
      [-26.2, -1.3, 0.36, 46.1],
      [26.2, -1.3, 0.36, 46.1],
    ];
    for (const [cx, cz, sx, sz] of curbPieces) {
      poolCantera.get(32).addBox(cx, 0.09, cz, sx, 0.18, sz, colCanteraDark, { groundY: 0.0 });
    }

    // Tactile yellow wheelchair corner ramps at +Z corners & flanking entrance_main
    addTactileRamp(poolCantera, -24.0, 21.75, 2.6, 0.95, colTactile);
    addTactileRamp(poolCantera, 24.0, 21.75, 2.6, 0.95, colTactile);
    addTactileRamp(poolCantera, -3.6, 21.75, 1.8, 0.85, colTactile);
    addTactileRamp(poolCantera, 3.6, 21.75, 1.8, 0.85, colTactile);

    // Decorative radial stone paving around Kiosco & Fuente Central
    addRadialPavingPatch(poolBase, KIOSCO_X, 0.162, KIOSCO_Z, 7.6, 13.8, 48, 6, colCanteraLight, colCanteraDark);
    addRadialPavingPatch(poolBase, FOUNT_X, 0.162, FOUNT_Z, 5.2, 8.6, 40, 4, colCanteraLight, colRecinto);

    // Cross-axial promenade runner tiles (N-S and E-W)
    for (let z = -22; z <= 20; z += 1.2) {
      const check = Math.round(z) % 2 === 0;
      poolBase.get(32).addBox(-2.0, 0.165, z, 0.35, 0.012, 1.12, check ? colRecinto : colCanteraDark, { groundY: 0.0 });
      poolBase.get(32).addBox(2.0, 0.165, z, 0.35, 0.012, 1.12, check ? colRecinto : colCanteraDark, { groundY: 0.0 });
    }
    for (let x = -24; x <= 24; x += 1.5) {
      if (Math.abs(x) < 7.8) continue;
      const check = Math.round(x) % 2 === 0;
      poolBase.get(32).addBox(x, 0.165, KIOSCO_Z - 2.0, 1.4, 0.012, 0.35, check ? colRecinto : colCanteraDark, { groundY: 0.0 });
      poolBase.get(32).addBox(x, 0.165, KIOSCO_Z + 2.0, 1.4, 0.012, 0.35, check ? colRecinto : colCanteraDark, { groundY: 0.0 });
    }

    // 4 Corner Raised Planting Beds (Jardineras) for trees & landscaping
    const planterRects = [
      [-15.5, 9.2, 12.0, 10.0],
      [15.5, 9.2, 12.0, 10.0],
      [-16.5, -16.8, 12.0, 9.0],
      [16.5, -16.8, 12.0, 9.0],
    ];
    for (const [px, pz, wx, dz] of planterRects) {
      // Raised soil pad
      poolSoil.get(32).addBox(px, 0.25, pz, wx - 0.5, 0.18, dz - 0.5, colSoil, { groundY: 0.0 });
      // Stone curb walls
      poolCantera.get(32).addBox(px, 0.26, pz + dz * 0.5, wx + 0.3, 0.20, 0.36, colCanteraDark, { groundY: 0.0 });
      poolCantera.get(32).addBox(px, 0.26, pz - dz * 0.5, wx + 0.3, 0.20, 0.36, colCanteraDark, { groundY: 0.0 });
      poolCantera.get(32).addBox(px - wx * 0.5, 0.26, pz, 0.36, 0.20, dz, colCanteraDark, { groundY: 0.0 });
      poolCantera.get(32).addBox(px + wx * 0.5, 0.26, pz, 0.36, 0.20, dz, colCanteraDark, { groundY: 0.0 });
      // Subtle molded cap trim on curb
      poolCantera.get(32).addBox(px, 0.38, pz + dz * 0.5, wx + 0.42, 0.06, 0.44, colCanteraLight, { groundY: 0.0 });
      poolCantera.get(32).addBox(px, 0.38, pz - dz * 0.5, wx + 0.42, 0.06, 0.44, colCanteraLight, { groundY: 0.0 });
      poolCantera.get(32).addBox(px - wx * 0.5, 0.38, pz, 0.44, 0.06, dz + 0.12, colCanteraLight, { groundY: 0.0 });
      poolCantera.get(32).addBox(px + wx * 0.5, 0.38, pz, 0.44, 0.06, dz + 0.12, colCanteraLight, { groundY: 0.0 });
      // Lush low lawn mound inside bed
      poolSoil.get(64).addBox(px, 0.34, pz, wx - 0.7, 0.08, dz - 0.7, colJade, { groundY: 0.0 });
    }

    // Stepped Octagonal Kiosco Plinth (Y: 0.16..1.28m)
    const stepCount = 4;
    for (let s = 0; s < stepCount; s++) {
      const yStep = 0.16 + s * 0.28;
      const rStep = 8.0 - s * 0.48;
      addOctagonPrism(poolCantera.get(180), KIOSCO_X, yStep, KIOSCO_Z, rStep, rStep, 0.28, s % 2 === 0 ? colCantera : colCanteraLight, {
        groundY: 0.0,
      });
      // Slight bullnose step lip
      addOctagonPrism(poolCantera.get(180), KIOSCO_X, yStep + 0.24, KIOSCO_Z, rStep + 0.06, rStep + 0.06, 0.045, colCanteraLight, {
        groundY: 0.0,
      });
    }
    // Front (+Z) grand approach stairs into the Kiosco with side cheek walls
    for (let s = 0; s < 5; s++) {
      const sy = 0.16 + s * 0.224;
      const sz = KIOSCO_Z + 8.3 - s * 0.45;
      poolCantera.get(32).addBox(KIOSCO_X, sy + 0.112, sz, 3.8, 0.224, 0.52, s % 2 === 0 ? colCanteraLight : colCantera, {
        groundY: 0.0,
      });
    }
    for (const sgn of [-1, 1]) {
      poolCantera.get(32).addBox(KIOSCO_X + sgn * 2.15, 0.65, KIOSCO_Z + 7.2, 0.46, 0.98, 2.5, colCanteraDark, { groundY: 0.0 });
      poolCantera.get(32).addBox(KIOSCO_X + sgn * 2.15, 1.18, KIOSCO_Z + 7.2, 0.56, 0.10, 2.6, colCanteraLight, { groundY: 0.0 });
      addMoldedUrn(poolCantera.get(280), KIOSCO_X + sgn * 2.15, 1.23, KIOSCO_Z + 8.15, 0.65, colTerracotta, { groundY: 0.0 });
    }

    // Fuente Central (Tiered circular stone & bronze fountain at Z = +9.2m)
    const basinOuterProf = [
      [3.9, 0.16],
      [4.95, 0.16],
      [5.05, 0.34],
      [4.88, 0.44],
      [4.92, 0.86],
      [5.12, 0.94],
      [5.12, 1.08],
      [4.62, 1.08],
      [4.56, 0.94],
      [4.52, 0.32],
      [3.9, 0.32],
    ];
    poolCantera.get(1600).addLathe(FOUNT_X, 0.0, FOUNT_Z, basinOuterProf, 48, colCantera, { groundY: 0.0 });
    // Inner basin floor
    poolBase.get(240).addCylinder(FOUNT_X, 0.16, FOUNT_Z, 4.55, 4.55, 0.18, 44, shadeColor(colRecinto, 0.82), { groundY: 0.0 });
    // Reflective jade-emerald water disk
    poolWater.get(240).addCylinder(FOUNT_X, 0.72, FOUNT_Z, 4.50, 4.50, 0.04, 44, colWater, { groundY: 0.0 });

    // Multi-tier sculpted bronze/cantera center fountain pedestal & scalloped bowls
    const tierProf = [
      [0.0, 0.32],
      [1.35, 0.32],
      [1.22, 0.56],
      [0.82, 0.82],
      [0.68, 1.42],
      [2.15, 1.66],
      [2.32, 1.92],
      [2.12, 2.02],
      [1.82, 1.88],
      [0.54, 1.72],
      [0.44, 2.48],
      [1.28, 2.66],
      [1.38, 2.86],
      [1.20, 2.94],
      [0.98, 2.82],
      [0.34, 2.70],
      [0.26, 3.45],
      [0.68, 3.60],
      [0.72, 3.74],
      [0.24, 3.76],
      [0.14, 4.18],
      [0.0, 4.38],
    ];
    poolBrass.get(2600).addLathe(FOUNT_X, 0.0, FOUNT_Z, tierProf, 48, colBrass, { groundY: 0.0 });

    // Decorative bronze nozzle arcs & uplight amber rings inside the fountain
    for (let i = 0; i < 16; i++) {
      const a = (TAU * i) / 16;
      const nx = FOUNT_X + Math.cos(a) * 3.1;
      const nz = FOUNT_Z + Math.sin(a) * 3.1;
      poolBrass.get(80).addCylinder(nx, 0.34, nz, 0.06, 0.04, 0.44, 8, colBrass, { groundY: 0.0 });
      poolGlow.get(80).addSphere(nx, 0.78, nz, 0.075, 0.075, 0.075, 6, 8, colAmber, { aoStrength: 0.05, groundY: 0.0 });
    }
    poolGlow.get(240).addRing(FOUNT_X, 1.88, FOUNT_Z, 1.98, 2.08, 0.06, 36, colAmber, { aoStrength: 0.05, groundY: 0.0 });

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (TRUE OPEN walkable portal aligned to +Z Calzada Independencia Norte)
  //    Width = 4.4m (X in [-2.2, +2.2]), Height = 4.04m (Y in [0.16, 4.20]),
  //    Hollow walkable depth = 5.2m (Z in [+20.0, +14.8])
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolWall = createPrimPool(grp, matCantera, "entrance_main_stone");
    const poolTrim = createPrimPool(grp, matTerracotta, "entrance_main_terracotta");
    const poolIron = createPrimPool(grp, matIron, "entrance_main_iron");
    const poolBrass = createPrimPool(grp, matBrass, "entrance_main_brass");
    const poolGlow = createPrimPool(grp, matWarmOled, "entrance_main_lights");

    const halfOpen = ENTRANCE_OPEN_W * 0.5; // 2.2m
    const zFront = ENTRANCE_Z;              // +20.0m
    const zBack = ENTRANCE_Z - ENTRANCE_DEPTH; // +14.8m
    const zMid = (zFront + zBack) * 0.5;    // +17.4m
    const wingOuterX = 9.4;
    const wingW = wingOuterX - halfOpen;    // 7.2m
    const wallTopY = 6.2;

    // Split front wall: Left wing bay (NO blocking of X in [-2.2, +2.2]!)
    poolWall.get(64).addBox(-(halfOpen + wingW * 0.5), 0.16 + 2.5, zMid, wingW, 5.0, ENTRANCE_DEPTH, colCantera, { groundY: 0.0 });
    // Right wing bay
    poolWall.get(64).addBox(halfOpen + wingW * 0.5, 0.16 + 2.5, zMid, wingW, 5.0, ENTRANCE_DEPTH, colCantera, { groundY: 0.0 });

    // Sculpted terracotta wainscot base on left & right wings
    poolTrim.get(64).addBox(-(halfOpen + wingW * 0.5), 0.62, zMid, wingW + 0.14, 0.92, ENTRANCE_DEPTH + 0.14, colTerracotta, { groundY: 0.0 });
    poolTrim.get(64).addBox(halfOpen + wingW * 0.5, 0.62, zMid, wingW + 0.14, 0.92, ENTRANCE_DEPTH + 0.14, colTerracotta, { groundY: 0.0 });

    // Upper lintel / transom bridge strictly ABOVE the doorway (Y in [4.20, 6.20])
    poolWall.get(64).addBox(0, 4.20 + 1.0, zMid, ENTRANCE_OPEN_W + 2.2, 2.0, ENTRANCE_DEPTH, colCanteraLight, { groundY: 0.0 });
    // Arch frame molding on +Z front and -Z park-facing side of the portal opening
    poolWall.get(240).addArch(0, 0.16, zFront - 0.15, ENTRANCE_OPEN_W + 1.1, 4.04, 0.6, 0.55, 16, colCanteraDark, {
      keystone: true,
      spandrel: false,
      groundY: 0.0,
    });
    poolWall.get(240).addArch(0, 0.16, zBack + 0.15, ENTRANCE_OPEN_W + 1.1, 4.04, 0.6, 0.55, 16, colCanteraDark, {
      keystone: true,
      spandrel: false,
      groundY: 0.0,
    });

    // Hollow vestibule interior floor runner & brass threshold strip
    poolWall.get(32).addBox(0, 0.166, zMid, ENTRANCE_OPEN_W, 0.012, ENTRANCE_DEPTH, colRecinto, { groundY: 0.0 });
    poolBrass.get(32).addBox(0, 0.172, zFront - 0.05, ENTRANCE_OPEN_W, 0.012, 0.18, colBrass, { groundY: 0.0 });

    // Coffered ceiling ribs inside the hollow vestibule (Y = 4.18m)
    for (let i = 0; i < 4; i++) {
      const rz = zBack + 0.7 + i * 1.25;
      poolTrim.get(32).addBox(0, 4.10, rz, ENTRANCE_OPEN_W + 0.1, 0.22, 0.24, colTerracotta, { groundY: 0.0 });
    }
    // Warm-amber recessed ceiling cove strips inside the vestibule
    for (const sgn of [-1, 1]) {
      poolGlow.get(32).addBox(sgn * (halfOpen - 0.16), 4.06, zMid, 0.12, 0.08, ENTRANCE_DEPTH - 0.4, colAmber, {
        aoStrength: 0.05,
        groundY: 0.0,
      });
    }

    // Sculpted flanking entrance jambs / paired fluted pilasters
    for (const sgn of [-1, 1]) {
      const px = sgn * (halfOpen + 0.58);
      poolWall.get(220).addCylinder(px, 0.16, zFront + 0.28, 0.34, 0.29, 4.4, 12, colCanteraLight, {
        flutes: 8,
        entasis: 0.025,
        groundY: 0.0,
      });
      poolWall.get(32).addBox(px, 0.36, zFront + 0.28, 0.86, 0.40, 0.86, colCanteraDark, { groundY: 0.0 });
      poolWall.get(32).addBox(px, 4.62, zFront + 0.28, 0.88, 0.24, 0.88, colCanteraDark, { groundY: 0.0 });
      // Inner vestibule piers
      poolWall.get(220).addCylinder(px, 0.16, zBack - 0.22, 0.30, 0.26, 4.4, 10, colCanteraLight, {
        flutes: 8,
        groundY: 0.0,
      });
    }

    // Cantilevered bronze-and-glass street-facing canopy/marquee over entrance_main
    const canopyY = 4.26;
    poolIron.get(32).addBox(0, canopyY, zFront + 0.85, ENTRANCE_OPEN_W + 2.4, 0.16, 1.85, colIron, { groundY: 0.0 });
    poolBrass.get(32).addBox(0, canopyY + 0.08, zFront + 1.75, ENTRANCE_OPEN_W + 2.5, 0.08, 0.12, colBrass, { groundY: 0.0 });
    poolGlow.get(32).addBox(0, canopyY - 0.09, zFront + 0.85, ENTRANCE_OPEN_W + 1.4, 0.04, 1.1, colAmber, {
      aoStrength: 0.05,
      groundY: 0.0,
    });
    // Canopy tie-rods
    for (const sgn of [-1, 1]) {
      poolIron.get(40).addTube(
        [[sgn * (halfOpen + 0.85), canopyY + 0.06, zFront + 1.55], [sgn * (halfOpen + 0.85), 5.65, zFront + 0.05]],
        0.04,
        5,
        colIron,
        { groundY: 0.0 }
      );
    }

    // Triangular classical pediment crowning entrance_main
    poolWall.get(64).addGabledRoof(0, wallTopY, zFront - 0.65, ENTRANCE_OPEN_W + 3.2, 1.35, 1.8, colCanteraLight, {
      ridgeAlong: "z",
      overhang: 0.35,
      thickness: 0.22,
      gableRgba: colCantera,
      groundY: 0.0,
    });
    // Warm-amber brass sign frieze plaque above lintel
    poolIron.get(32).addBox(0, 5.15, zFront + 0.08, 3.8, 0.56, 0.12, colIron, { groundY: 0.0 });
    poolGlow.get(32).addBox(0, 5.15, zFront + 0.15, 3.4, 0.12, 0.04, colAmber, { aoStrength: 0.05, groundY: 0.0 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Primary_Architectural_Volume (Kiosco drum/base floor, East/West
  //    Colonial Pavilions, and North curved Exedra wall)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolCantera = createPrimPool(grp, matCantera, "primary_cantera");
    const poolTerra = createPrimPool(grp, matTerracotta, "primary_terracotta");
    const poolBrass = createPrimPool(grp, matBrass, "primary_brass");

    // Kiosco main octagonal platform floor deck (Y = 1.28..1.38)
    addOctagonPrism(poolCantera.get(180), KIOSCO_X, KIOSCO_FLOOR_Y - 0.04, KIOSCO_Z, KIOSCO_R + 0.15, KIOSCO_R + 0.15, 0.10, colCanteraLight, {
      groundY: 0.0,
    });
    // Star mosaic inlay on Kiosco deck
    addRadialPavingPatch(poolTerra, KIOSCO_X, KIOSCO_FLOOR_Y + 0.064, KIOSCO_Z, 0.5, 4.4, 16, 3, colTerracotta, colCanteraLight);
    poolBrass.get(80).addRing(KIOSCO_X, KIOSCO_FLOOR_Y + 0.062, KIOSCO_Z, 4.35, 4.55, 0.025, 24, colBrass, { groundY: 0.0 });

    // Flanking Colonial Portal Pavilions (-X and +X)
    for (const sgn of [-1, 1]) {
      const px = sgn * 18.8;
      const pz = KIOSCO_Z;
      // Plinth base
      poolCantera.get(40).addBox(px, 0.36, pz, 7.6, 0.40, 12.6, colCanteraDark, { groundY: 0.0 });
      // Main volume wall behind the open colonnade
      const wallBackX = px + sgn * 2.1;
      poolCantera.get(40).addBox(wallBackX, 2.75, pz, 2.2, 4.4, 11.4, colCantera, { groundY: 0.0 });
      // Terracotta lower dado band
      poolTerra.get(40).addBox(wallBackX, 0.96, pz, 2.32, 0.85, 11.55, colTerracotta, { groundY: 0.0 });
      // End walls enclosing gallery ends
      for (const zSgn of [-1, 1]) {
        poolCantera.get(40).addBox(px, 2.75, pz + zSgn * 5.6, 6.4, 4.4, 0.9, colCantera, { groundY: 0.0 });
      }
    }

    // North Curved Exedra Seating Wall behind the Kiosco
    const exedraR = 16.5;
    const exedraSegs = 14;
    for (let i = 0; i < exedraSegs; i++) {
      const a0 = Math.PI + 0.42 + (i / exedraSegs) * (Math.PI - 0.84);
      const a1 = Math.PI + 0.42 + ((i + 1) / exedraSegs) * (Math.PI - 0.84);
      const aMid = (a0 + a1) * 0.5;
      const wx = Math.cos(aMid) * exedraR;
      const wz = KIOSCO_Z + Math.sin(aMid) * exedraR;
      const segLen = 2 * exedraR * Math.sin((a1 - a0) * 0.5) + 0.14;
      const yaw = -aMid + Math.PI * 0.5;
      poolCantera.get(40).addBox(wx, 0.96, wz, segLen, 1.60, 0.65, colCantera, { yaw, groundY: 0.0 });
      poolCantera.get(40).addBox(wx, 1.82, wz, segLen + 0.06, 0.16, 0.82, colCanteraLight, { yaw, groundY: 0.0 });
      // Built-in stone bench ledge facing south toward the Kiosco
      const bx = Math.cos(aMid) * (exedraR - 0.58);
      const bz = KIOSCO_Z + Math.sin(aMid) * (exedraR - 0.58);
      poolCantera.get(40).addBox(bx, 0.44, bz, segLen * 0.96, 0.54, 0.58, colCanteraDark, { yaw, groundY: 0.0 });
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (Paired fluted Kiosco columns, ornate
  //    wrought-iron balustrade, scrolled brackets, east/west arcade galleries)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolCantera = createPrimPool(grp, matCantera, "colonade_cantera");
    const poolIron = createPrimPool(grp, matIron, "colonade_ironwork");
    const poolBrass = createPrimPool(grp, matBrass, "colonade_brass");

    // 8 Corner Paired Fluted Columns on the Octagonal Kiosco
    const colBaseY = KIOSCO_FLOOR_Y + 0.06;
    const colH = 4.65;
    const colPts = [];
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (TAU * i) / 8;
      const cx = KIOSCO_X + Math.cos(a) * KIOSCO_R;
      const cz = KIOSCO_Z + Math.sin(a) * KIOSCO_R;
      colPts.push([cx, cz, a]);

      // Molded Attic column pedestal & base
      poolCantera.get(64).addBox(cx, colBaseY + 0.44, cz, 0.92, 0.88, 0.92, colCanteraDark, { yaw: -a, groundY: 0.0 });
      poolCantera.get(64).addBox(cx, colBaseY + 0.94, cz, 1.02, 0.14, 1.02, colCanteraLight, { yaw: -a, groundY: 0.0 });

      // Main fluted column shaft with subtle entasis
      poolIron.get(320).addCylinder(cx, colBaseY + 1.01, cz, 0.24, 0.19, colH - 1.25, 16, colIron, {
        flutes: 10,
        entasis: 0.018,
        groundY: 0.0,
      });
      // Brass astragal collar & decorative Corinthian-style stepped capital
      poolBrass.get(80).addCylinder(cx, colBaseY + 1.01, cz, 0.29, 0.26, 0.16, 12, colBrass, { groundY: 0.0 });
      poolBrass.get(80).addCylinder(cx, colBaseY + colH - 0.34, cz, 0.21, 0.34, 0.32, 12, colBrass, { groundY: 0.0 });
      poolCantera.get(40).addBox(cx, colBaseY + colH + 0.02, cz, 0.82, 0.16, 0.82, colCanteraLight, { yaw: -a, groundY: 0.0 });
    }

    // Ornate Wrought-Iron Balustrade + Scrolled Arch Brackets around the Kiosco
    // Leave the +Z front bay (between indices 1 and 2? Let's compute mid-angle!) open for the stairs.
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      const [x0, z0] = colPts[i];
      const [x1, z1] = colPts[next];
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const isFrontStairBay = mz > KIOSCO_Z + 4.8 && Math.abs(mx - KIOSCO_X) < 1.5;

      const dx = x1 - x0;
      const dz = z1 - z0;
      const span = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);

      // Decorative upper iron spandrel arch connecting all 8 column tops
      const archY = colBaseY + colH - 1.08;
      poolIron.get(180).addArch(mx, archY, mz, span, 1.08, 0.18, 0.11, 12, colIron, {
        yaw,
        spandrel: false,
        groundY: 0.0,
      });

      if (!isFrontStairBay) {
        // Bottom & top balustrade rails
        poolIron.get(40).addBox(mx, colBaseY + 0.18, mz, span - 0.4, 0.08, 0.10, colIron, { yaw, groundY: 0.0 });
        poolIron.get(40).addBox(mx, colBaseY + 1.02, mz, span - 0.4, 0.08, 0.14, colBrass, { yaw, groundY: 0.0 });
        // Turned vertical balusters
        const nBal = 11;
        for (let b = 1; b < nBal; b++) {
          const t = b / nBal;
          const bx = x0 + dx * t;
          const bz = z0 + dz * t;
          poolIron.get(48).addCylinder(bx, colBaseY + 0.22, bz, 0.028, 0.028, 0.78, 6, colIron, { groundY: 0.0 });
          if (b % 2 === 0) {
            poolBrass.get(36).addSphere(bx, colBaseY + 0.60, bz, 0.048, 0.055, 0.048, 5, 6, colBrass, { groundY: 0.0 });
          }
        }
      }
    }

    // Classical Arcade Galleries on East & West Pavilions (facing the central park)
    for (const sgn of [-1, 1]) {
      const gx = sgn * 16.5;
      poolCantera.get(950).addArcadeRow(gx, 0.56, KIOSCO_Z, 3, 3.4, 4.1, 0.75, 0.55, colCanteraLight, {
        yaw: Math.PI * 0.5,
        segs: 12,
        keystone: true,
        groundY: 0.0,
      });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (Arched glazing in entrance wings,
  //    east/west pavilion niches, and Kiosco lantern clerestory windows)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matGlass, "recessed_amber_glass");
    const poolFrame = createPrimPool(grp, matIron, "recessed_iron_frames");
    const poolCantera = createPrimPool(grp, matCantera, "window_stone_surrounds");

    // Entrance wing arched windows on +Z front and -Z park-facing facades
    const wingCentersX = [-5.8, 5.8];
    for (const wx of wingCentersX) {
      for (const zDir of [1, -1]) {
        const wz = ENTRANCE_Z - (zDir === 1 ? 0.06 : ENTRANCE_DEPTH - 0.06);
        poolCantera.get(220).addArch(wx, 1.35, wz, 2.3, 2.6, 0.36, 0.28, 12, colCanteraDark, {
          keystone: true,
          spandrel: false,
          groundY: 0.0,
        });
        poolGlass.get(40).addBox(wx, 2.45, wz - zDir * 0.14, 1.85, 2.25, 0.06, colAmber, { groundY: 0.0 });
        // Iron mullions
        poolFrame.get(40).addBox(wx, 2.45, wz - zDir * 0.09, 0.07, 2.25, 0.08, colIron, { groundY: 0.0 });
        poolFrame.get(40).addBox(wx, 2.15, wz - zDir * 0.09, 1.85, 0.06, 0.08, colIron, { groundY: 0.0 });
        poolFrame.get(40).addBox(wx, 2.95, wz - zDir * 0.09, 1.85, 0.06, 0.08, colIron, { groundY: 0.0 });
        // Window sill
        poolCantera.get(32).addBox(wx, 1.30, wz + zDir * 0.10, 2.45, 0.14, 0.42, colCanteraLight, { groundY: 0.0 });
      }
    }

    // East & West Pavilion back-wall recessed arched windows
    for (const sgn of [-1, 1]) {
      const wx = sgn * 19.75;
      for (let i = -1; i <= 1; i++) {
        const wz = KIOSCO_Z + i * 3.4;
        poolGlass.get(40).addBox(wx, 2.55, wz, 0.08, 2.4, 1.75, colAmber, { groundY: 0.0 });
        poolFrame.get(40).addBox(wx - sgn * 0.06, 2.55, wz, 0.08, 2.4, 0.08, colIron, { groundY: 0.0 });
        poolFrame.get(40).addBox(wx - sgn * 0.06, 2.55, wz, 0.08, 0.08, 1.75, colIron, { groundY: 0.0 });
      }
    }

    // Octagonal clerestory glazing ring around the Kiosco cupola lantern base
    const lanternY = 9.95;
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (TAU * i) / 8;
      const lx = KIOSCO_X + Math.cos(a) * 1.48;
      const lz = KIOSCO_Z + Math.sin(a) * 1.48;
      const yaw = -a + Math.PI * 0.5;
      poolGlass.get(40).addBox(lx, lanternY + 0.65, lz, 0.88, 1.22, 0.08, colAmber, { yaw, groundY: 0.0 });
      poolFrame.get(40).addBox(lx, lanternY + 0.65, lz, 0.07, 1.26, 0.14, colIron, { yaw, groundY: 0.0 });
      poolFrame.get(40).addBox(lx, lanternY + 0.65, lz, 0.96, 0.08, 0.14, colIron, { yaw, groundY: 0.0 });
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Molded entablatures, dentils, warm-amber
  //    OLED cornice accent strips, decorative parapet urns)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolCantera = createPrimPool(grp, matCantera, "cornice_cantera");
    const poolBrass = createPrimPool(grp, matBrass, "cornice_brass");
    const poolTerra = createPrimPool(grp, matTerracotta, "cornice_terracotta");
    const poolGlow = createPrimPool(grp, matWarmOled, "cornice_amber_strips");

    // Kiosco octagonal stepped entablature & projecting cornice (Y = 6.00..6.86)
    const entabY = 6.00;
    addOctagonPrism(poolCantera.get(180), KIOSCO_X, entabY, KIOSCO_Z, KIOSCO_R + 0.42, KIOSCO_R + 0.42, 0.34, colCantera, {
      groundY: 0.0,
    });
    addOctagonPrism(poolTerra.get(180), KIOSCO_X, entabY + 0.34, KIOSCO_Z, KIOSCO_R + 0.56, KIOSCO_R + 0.64, 0.24, colTerracotta, {
      groundY: 0.0,
    });
    addOctagonPrism(poolCantera.get(180), KIOSCO_X, entabY + 0.58, KIOSCO_Z, KIOSCO_R + 0.78, KIOSCO_R + 0.84, 0.24, colCanteraLight, {
      groundY: 0.0,
    });
    // Continuous warm-amber LED cove accent ring beneath Kiosco eaves
    addOctagonPrism(poolGlow.get(180), KIOSCO_X, entabY + 0.28, KIOSCO_Z, KIOSCO_R + 0.48, KIOSCO_R + 0.48, 0.06, colAmber, {
      aoStrength: 0.05,
      groundY: 0.0,
    });
    // Decorative brass dentil blocks around all 8 sides
    for (let i = 0; i < 8; i++) {
      const a0 = Math.PI / 8 + (TAU * i) / 8;
      const a1 = Math.PI / 8 + (TAU * ((i + 1) % 8)) / 8;
      const yaw = Math.atan2(-(Math.sin(a1) - Math.sin(a0)), Math.cos(a1) - Math.cos(a0));
      for (let d = 0; d < 7; d++) {
        const t = (d + 0.5) / 7;
        const dx = KIOSCO_X + (Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * t) * (KIOSCO_R + 0.60);
        const dz = KIOSCO_Z + (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * t) * (KIOSCO_R + 0.60);
        poolBrass.get(32).addBox(dx, entabY + 0.52, dz, 0.18, 0.14, 0.16, colBrass, { yaw, groundY: 0.0 });
      }
    }

    // Wrap-around cornice profile around the +Z entrance gatehouse
    poolCantera.get(320).addCorniceProfile(0, 5.12, ENTRANCE_Z - ENTRANCE_DEPTH * 0.5, 18.8, 0.45, null, colCanteraLight, {
      wrapRect: [18.8, ENTRANCE_DEPTH],
      height: 0.52,
      groundY: 0.0,
    });
    // Warm-amber accent strip on entrance cornice
    poolGlow.get(32).addBox(0, 5.08, ENTRANCE_Z + 0.08, 19.0, 0.06, 0.08, colAmber, { aoStrength: 0.05, groundY: 0.0 });

    // Corner sculpted terracotta urns atop entrance wings
    for (const ux of [-8.8, -3.1, 3.1, 8.8]) {
      addMoldedUrn(poolTerra.get(280), ux, 5.66, ENTRANCE_Z - 0.5, 0.62, colTerracotta, { groundY: 0.0 });
    }

    // Wrap-around cornice profiles on East & West Colonial Pavilions
    for (const sgn of [-1, 1]) {
      poolCantera.get(320).addCorniceProfile(sgn * 18.8, 4.82, KIOSCO_Z, 7.2, 0.42, null, colCanteraLight, {
        wrapRect: [7.2, 12.2],
        height: 0.48,
        groundY: 0.0,
      });
      poolGlow.get(32).addBox(sgn * 15.2, 4.78, KIOSCO_Z, 0.08, 0.06, 12.0, colAmber, { aoStrength: 0.05, groundY: 0.0 });
    }

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Iconic ribbed octagonal Kiosco ogee
  //    cupola dome rising to ~13.7m, lantern, finial, terracotta tile roofs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolRoof = createPrimPool(grp, matTerracotta, "roof_terracotta_tiles");
    const poolDome = createPrimPool(grp, matIron, "roof_cupola_patina");
    const poolBrass = createPrimPool(grp, matBrass, "roof_cupola_brass");
    const poolGlow = createPrimPool(grp, matWarmOled, "roof_lantern_glow");

    // Sculpted Octagonal Ogee Cupola Dome atop Kiosco (Y = 6.82..10.25m)
    const domeProf = [
      [6.92, 6.82],
      [6.65, 7.12],
      [5.95, 7.56],
      [5.05, 8.08],
      [4.12, 8.58],
      [3.18, 9.04],
      [2.32, 9.48],
      [1.82, 9.88],
      [1.76, 10.06],
    ];
    poolDome.get(600).addLathe(KIOSCO_X, 0.0, KIOSCO_Z, domeProf, 8, shadeColor(colIron, 1.06), {
      phase: Math.PI / 8,
      groundY: 0.0,
    });
    // Standing-seam brass ribs running up the 8 octagonal ridges
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (TAU * i) / 8;
      const pts = domeProf.map(([r, y]) => [KIOSCO_X + Math.cos(a) * (r + 0.05), y, KIOSCO_Z + Math.sin(a) * (r + 0.05)]);
      poolBrass.get(240).addTube(pts, 0.065, 5, colBrass, { groundY: 0.0 });
    }

    // Lantern collar & upper ogee cap (Y = 10.02..13.70m)
    poolDome.get(160).addCylinder(KIOSCO_X, 10.02, KIOSCO_Z, 1.88, 1.72, 0.24, 8, colIron, { phase: Math.PI / 8, groundY: 0.0 });
    // Interior warm lantern glow core visible through clerestory glazing
    poolGlow.get(120).addCylinder(KIOSCO_X, 10.26, KIOSCO_Z, 1.18, 1.18, 1.06, 8, colAmber, { aoStrength: 0.05, groundY: 0.0 });
    const upperCapProf = [
      [1.76, 11.24],
      [1.92, 11.32],
      [1.48, 11.68],
      [0.98, 12.12],
      [0.52, 12.48],
      [0.24, 12.74],
      [0.0, 12.84],
    ];
    poolDome.get(400).addLathe(KIOSCO_X, 0.0, KIOSCO_Z, upperCapProf, 8, shadeColor(colIron, 1.12), {
      phase: Math.PI / 8,
      groundY: 0.0,
    });
    // Tall turned brass finial spire reaching Y = 13.75m
    const spireProf = [
      [0.24, 12.72],
      [0.14, 12.86],
      [0.20, 13.02],
      [0.10, 13.18],
      [0.06, 13.48],
      [0.0, 13.75],
    ];
    poolBrass.get(220).addLathe(KIOSCO_X, 0.0, KIOSCO_Z, spireProf, 10, colBrass, { groundY: 0.0 });

    // Pitched Terracotta Barrel-Tile Roofs (Teja de Barro) on East & West Pavilions
    for (const sgn of [-1, 1]) {
      poolRoof.get(2600).addPitchedTileRoof(sgn * 18.8, 5.26, KIOSCO_Z, 6.8, 1.75, 11.8, colTerracotta, {
        ridgeAlong: "z",
        overhang: 0.48,
        tilePitch: 0.46,
        maxCourses: 26,
        groundY: 0.0,
      });
    }

    // Terracotta barrel-tile roofs on the flanking +Z Entrance Wings
    for (const sgn of [-1, 1]) {
      poolRoof.get(1600).addPitchedTileRoof(sgn * 5.8, 5.62, ENTRANCE_Z - ENTRANCE_DEPTH * 0.5, 6.8, 1.25, 4.9, colTerracotta, {
        ridgeAlong: "x",
        overhang: 0.36,
        tilePitch: 0.48,
        maxCourses: 18,
        groundY: 0.0,
      });
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (Off-asphalt tree clusters in planters,
  //    classic dual-globe lamp posts, parota park benches, lit bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolCantera = createPrimPool(grp, matCantera, "plaza_bollards_stone");
    const poolIron = createPrimPool(grp, matIron, "plaza_lamps_iron");
    const poolBrass = createPrimPool(grp, matBrass, "plaza_lamps_brass");
    const poolWood = createPrimPool(grp, matTerracotta, "plaza_benches_wood");
    const poolGlow = createPrimPool(grp, matWarmOled, "plaza_lamps_glow");
    const poolTree = createPrimPool(grp, matFoliage, "plaza_trees_botanical");

    // Cast-iron & cantera bollards along Calzada Independencia Norte edge (+Z)
    for (let x = -22.5; x <= 22.5; x += 3.0) {
      if (Math.abs(x) < 2.8) continue;
      addBollard(poolCantera, poolIron, poolGlow, x, 0.16, 21.15, colCanteraDark, colIron, colAmber, Math.abs(Math.round(x)) % 6 === 0);
    }

    // Dual-globe historic Guadalajara streetlamps flanking promenades & fountain
    const lampCoords = [
      [-3.5, 13.8, true],
      [3.5, 13.8, true],
      [-7.2, 9.2, true],
      [7.2, 9.2, true],
      [-3.5, 4.4, true],
      [3.5, 4.4, true],
      [-9.8, -4.5, true],
      [9.8, -4.5, true],
      [-9.8, -12.5, true],
      [9.8, -12.5, true],
      [-18.0, 21.0, false],
      [18.0, 21.0, false],
      [-12.0, 21.0, false],
      [12.0, 21.0, false],
    ];
    for (const [lx, lz, dual] of lampCoords) {
      addLampPost(poolIron, poolGlow, lx, 0.16, lz, dual ? 4.4 : 4.8, colIron, colBrass, colAmber, dual);
    }

    // Park benches arranged radially around Fuente Central & flanking avenues
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8 + Math.PI / 8;
      const bx = FOUNT_X + Math.cos(a) * 6.95;
      const bz = FOUNT_Z + Math.sin(a) * 6.95;
      addParkBench(poolWood, poolIron, bx, 0.16, bz, -a + Math.PI * 0.5, colWood, colIron);
    }
    for (const sgn of [-1, 1]) {
      addParkBench(poolWood, poolIron, sgn * 11.2, 0.16, -2.0, sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, colWood, colIron);
      addParkBench(poolWood, poolIron, sgn * 11.2, 0.16, -7.0, sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, colWood, colIron);
    }

    // Botanical Tree Clusters strictly INSIDE the 4 raised off-asphalt planters!
    const treeGroups = [
      { cx: -15.5, cz: 9.2, count: 3, rad: 3.4, h: 9.4, col: colJade, seed: 1411 },
      { cx: 15.5, cz: 9.2, count: 3, rad: 3.4, h: 9.6, col: colLeafMid, seed: 1412 },
      { cx: -16.5, cz: -16.8, count: 3, rad: 3.4, h: 10.2, col: colPrimavera, seed: 1413 },
      { cx: 16.5, cz: -16.8, count: 3, rad: 3.4, h: 10.0, col: colLeafWarm, seed: 1414 },
    ];
    for (const tg of treeGroups) {
      poolTree.get(24000).addTreeCluster(tg.cx, 0.34, tg.cz, tg.count, tg.rad, tg.h, colTrunk, tg.col, {
        seed: tg.seed,
        planter: false,
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 11,
        groundY: 0.0,
      });
    }

    // Accent ornamental trees in low stone planters flanking the entrance wings & north exedra
    for (const [sx, sz, seed] of [[-12.2, 17.5, 1421], [12.2, 17.5, 1422], [-10.5, -21.2, 1423], [10.5, -21.2, 1424]]) {
      poolCantera.get(160).addRing(sx, 0.16, sz, 0.9, 1.15, 0.42, 16, colCanteraDark, { groundY: 0.0 });
      poolTree.get(5200).addTreeCluster(sx, 0.52, sz, 1, 0.4, 3.8, colTrunk, sz < 0 ? colPrimavera : colJade, {
        seed,
        planter: false,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 10,
        groundY: 0.0,
      });
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Assemble exact required root hierarchy
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNodeIndices = [];
  for (const part of entry.requiredParts) {
    if (part === rootName) continue;
    const idx = nodeMap.get(part);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${part}`);
    }
    childNodeIndices.push(idx);
  }
  if (!entry.requiredParts.includes("entrance_main") && nodeMap.has("entrance_main")) {
    childNodeIndices.push(nodeMap.get("entrance_main"));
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

  const partsList = [rootName];
  for (const part of entry.requiredParts) {
    if (part !== rootName) partsList.push(part);
  }
  if (!partsList.includes("entrance_main")) {
    partsList.push("entrance_main");
  }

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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: partsList,
    entrances: [
      {
        id: "entrance_main",
        streetName: "Calzada Independencia Norte",
        side: "+Z",
        localX: 0,
        localZ: ENTRANCE_Z,
        widthM: ENTRANCE_OPEN_W,
        heightM: ENTRANCE_OPEN_H,
        hollowDepthM: ENTRANCE_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[OK] Built ${entry.id} -> ${entry.glbFile} (${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]})`
  );
}

buildL141();
