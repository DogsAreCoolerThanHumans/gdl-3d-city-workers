#!/usr/bin/env node
/**
 * Wave-7 Landmark Shard Builder: L113
 * Centro Integral de Servicios Zapopan CISZ (Blvd. Panamericano, Zapopan)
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
const SHARD_ID = "L113";
const BUILDER_NAME = "build_L113.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Blvd. Panamericano";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = items.find((s) => s && s.id === id);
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

function addSegmentedSlab(pool, cx, y0, cz, wx, hy, dz, nx, nz, col, opts = {}) {
  const dx = wx / nx;
  const dzSeg = dz / nz;
  const groundY = opts.groundY ?? 0.0;
  for (let ix = 0; ix < nx; ix++) {
    const x = cx - wx * 0.5 + (ix + 0.5) * dx;
    for (let iz = 0; iz < nz; iz++) {
      const z = cz - dz * 0.5 + (iz + 0.5) * dzSeg;
      const tone = ((ix + iz) % 2 === 0) ? 1.0 : 0.96;
      const jitter = 0.98 + 0.04 * Math.sin(ix * 2.13 + iz * 3.71);
      pool.get(24).addBox(
        x,
        y0 + hy * 0.5,
        z,
        dx - 0.025,
        hy,
        dzSeg - 0.025,
        shadeColor(col, tone * jitter),
        { groundY, aoStrength: opts.aoStrength ?? 0.30, skipBottom: opts.skipBottom }
      );
    }
  }
}

function addBench(poolStone, poolWood, poolMetal, cx, y0, cz, yaw, colStone, colWood, colDark) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // Sculpted concrete legs
  for (const lx of [-0.95, 0.95]) {
    const p = xf(lx, 0.22, 0);
    poolStone.get(24).addBox(p[0], p[1], p[2], 0.22, 0.44, 0.56, shadeColor(colStone, 0.93), { yaw, groundY: y0 });
    const foot = xf(lx, 0.03, 0);
    poolMetal.get(24).addBox(foot[0], foot[1], foot[2], 0.26, 0.06, 0.60, colDark, { yaw, groundY: y0 });
  }
  // Slatted warm parota seat & backrest
  for (let i = 0; i < 4; i++) {
    const lz = -0.195 + i * 0.13;
    const p = xf(0, 0.465, lz);
    poolWood.get(24).addBox(p[0], p[1], p[2], 2.38, 0.055, 0.105, shadeColor(colWood, 0.94 + i * 0.03), { yaw, groundY: y0 });
  }
  // Bronze armrests
  for (const lx of [-1.14, 0.0, 1.14]) {
    const p = xf(lx, 0.56, -0.02);
    poolMetal.get(24).addBox(p[0], p[1], p[2], 0.05, 0.15, 0.50, colDark, { yaw, groundY: y0 });
  }
}

function addLampPost(poolMetal, poolEmissive, x, y0, z, height, colDark, colBronze, colAmber, armDirZ = 1) {
  const pm = poolMetal.get(220);
  pm.addCylinder(x, y0, z, 0.18, 0.14, 0.28, 10, colDark, { groundY: y0 });
  pm.addCylinder(x, y0 + 0.28, z, 0.11, 0.075, height - 0.55, 10, colDark, { groundY: y0, rings: 2 });
  pm.addRing(x, y0 + 0.28, z, 0.08, 0.15, 0.10, 10, colBronze, { groundY: y0 });
  // Cantilevered civic luminaire head
  const headZ = z + armDirZ * 0.42;
  pm.addBox(x, y0 + height - 0.18, z + armDirZ * 0.22, 0.14, 0.08, 0.62, colDark, { groundY: y0 });
  pm.addBox(x, y0 + height - 0.08, headZ, 0.44, 0.12, 0.68, colBronze, { groundY: y0 });
  poolEmissive.get(32).addBox(x, y0 + height - 0.15, headZ, 0.36, 0.04, 0.56, colAmber, { groundY: y0 });
}

function addBollard(poolStone, poolMetal, poolEmissive, x, y0, z, colStone, colBronze, colAmber) {
  poolStone.get(96).addCylinder(x, y0, z, 0.135, 0.125, 0.72, 10, colStone, { groundY: y0 });
  poolMetal.get(96).addCylinder(x, y0 + 0.72, z, 0.13, 0.13, 0.08, 10, colBronze, { groundY: y0 });
  poolEmissive.get(64).addCylinder(x, y0 + 0.80, z, 0.105, 0.105, 0.06, 10, colAmber, { groundY: y0 });
  poolMetal.get(64).addCylinder(x, y0 + 0.86, z, 0.132, 0.09, 0.07, 10, colBronze, { groundY: y0 });
}

function buildWindowBayGrid(poolGlass, poolFrame, poolAccent, x0, x1, y0, y1, zFace, normalSign, cols, rows, colGlass, colDark, colBronze, colAmber, accentEvery = 0) {
  const w = x1 - x0;
  const h = y1 - y0;
  const cw = w / cols;
  const rh = h / rows;
  const insetZ = zFace - normalSign * 0.48;
  const mullionZ = zFace - normalSign * 0.34;
  const depthGlass = 0.08;

  for (let ic = 0; ic < cols; ic++) {
    const cx = x0 + (ic + 0.5) * cw;
    for (let ir = 0; ir < rows; ir++) {
      const cy = y0 + (ir + 0.5) * rh;
      const gShade = 0.86 + 0.20 * ((Math.sin(ic * 3.1 + ir * 5.7) + 1) * 0.5);
      poolGlass.get(24).addBox(cx, cy, insetZ, cw - 0.16, rh - 0.18, depthGlass, shadeColor(colGlass, gShade), { groundY: 0.16, aoStrength: 0.25 });
      if (accentEvery > 0 && ((ic + ir * 2) % accentEvery === 0)) {
        poolAccent.get(24).addBox(cx, cy - rh * 0.32, insetZ + normalSign * 0.02, cw * 0.62, 0.14, 0.05, colAmber, { groundY: 0.16 });
      }
      // Subtle recessed louver/transom rail
      poolFrame.get(24).addBox(cx, cy + rh * 0.12, mullionZ, cw - 0.10, 0.06, 0.12, colBronze, { groundY: 0.16 });
    }
    // Vertical mullion
    const mx = x0 + ic * cw;
    poolFrame.get(24).addBox(mx, (y0 + y1) * 0.5, mullionZ, 0.11, h, 0.26, colDark, { groundY: 0.16 });
  }
  poolFrame.get(24).addBox(x1, (y0 + y1) * 0.5, mullionZ, 0.11, h, 0.26, colDark, { groundY: 0.16 });
  for (let ir = 0; ir <= rows; ir++) {
    const my = y0 + ir * rh;
    poolFrame.get(24).addBox((x0 + x1) * 0.5, my, mullionZ, w, 0.12, 0.28, colDark, { groundY: 0.16 });
  }
}

function buildSideWindowBayGrid(poolGlass, poolFrame, z0, z1, y0, y1, xFace, normalSign, cols, rows, colGlass, colDark, colBronze) {
  const span = z1 - z0;
  const h = y1 - y0;
  const czStep = span / cols;
  const rh = h / rows;
  const insetX = xFace - normalSign * 0.48;
  const mullionX = xFace - normalSign * 0.34;

  for (let ic = 0; ic < cols; ic++) {
    const cz = z0 + (ic + 0.5) * czStep;
    for (let ir = 0; ir < rows; ir++) {
      const cy = y0 + (ir + 0.5) * rh;
      const gShade = 0.86 + 0.20 * ((Math.sin(ic * 4.3 + ir * 2.9) + 1) * 0.5);
      poolGlass.get(24).addBox(insetX, cy, cz, 0.08, rh - 0.18, czStep - 0.16, shadeColor(colGlass, gShade), { groundY: 0.16, aoStrength: 0.25 });
      poolFrame.get(24).addBox(mullionX, cy + rh * 0.10, cz, 0.12, 0.06, czStep - 0.10, colBronze, { groundY: 0.16 });
    }
    const mz = z0 + ic * czStep;
    poolFrame.get(24).addBox(mullionX, (y0 + y1) * 0.5, mz, 0.26, h, 0.11, colDark, { groundY: 0.16 });
  }
  poolFrame.get(24).addBox(mullionX, (y0 + y1) * 0.5, z1, 0.26, h, 0.11, colDark, { groundY: 0.16 });
  for (let ir = 0; ir <= rows; ir++) {
    const my = y0 + ir * rh;
    poolFrame.get(24).addBox(mullionX, my, (z0 + z1) * 0.5, 0.28, 0.12, span, colDark, { groundY: 0.16 });
  }
}

function buildL113() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L113_Centro_Integral_De_Servicios_Zapopan_CISZ");

  // Warm Zero-Blue Civic Concrete, Bronze, Timber & Amber Materials
  const matConcreteLight = scene.addMaterial("Concreto_Arquitectonico_CISZ", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matConcreteWarm = scene.addMaterial("Piedra_Y_Plaza_CISZ", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matMetalDark = scene.addMaterial("Herreria_Y_Canceleria_CISZ", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matBronzeWood = scene.addMaterial("Parteluces_Bronce_Parota_CISZ", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.32,
    roughnessFactor: 0.42,
  });
  const matGlass = scene.addMaterial("Cristal_Templado_Ambar_CISZ", {
    baseColorFactor: [0.42, 0.34, 0.25, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Zapopan_CISZ", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matEmissiveAmber = scene.addMaterial("Acentos_OLED_Ambar_CISZ", {
    baseColorFactor: [1.0, 0.86, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.58, 0.16],
    doubleSided: true,
  });

  // Palette strictly derived from WORK_QUEUE.json (Zero-Blue OLED compliant)
  const colConcLight = hexToLinear("#DCD6CC");
  const colConcMid = hexToLinear("#A69B8D");
  const colCharcoal = hexToLinear("#524D47");
  const colCharcoalDeep = hexToLinear("#2C2926");
  const colAmberTrim = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliageLight = hexToLinear("#3F825E");
  const colOrange = hexToLinear("#FF6B00");
  const colWarmGlow = hexToLinear("#FFB74D");
  const colAsphalt = hexToLinear("#36322E");
  const colTactile = hexToLinear("#E0A43E");
  const colTrunk = hexToLinear("#5C402E");
  const colPrimavera = hexToLinear("#E5A93B");
  const colWaterWarm = hexToLinear("#4D5B4E");

  // Layout (matches dimensionsM 68 x 22 x 52 m, centered on XZ (0,0), base at Y=0.0000):
  //   Lot footprint: X in [-34, +34] (68m), Z in [-26, +26] (52m)
  //   Street apron (+Z Blvd. Panamericano): Z in [+21.0, +26.0] at Y=0.000..0.015
  //   Continuous 0.16m raised banqueta/plaza: X in [-32.4, +32.4], Z in [-24.4, +21.0]
  //   Main civic building front facade: Z = +14.0 (strictly +Z facing Blvd. Panamericano)
  //   Main building wings: X in [-25.0, +25.0], Z in [-15.5, +14.0]
  //   entrance_main: hollow walkable portal X in [-3.2, +3.2] (6.4m wide),
  //                  Y in [0.16, 5.76] (5.6m tall), Z in [+6.8, +14.0] (7.2m deep)
  //   Peak lantern crown roof: Y = 21.85m (<= 22.0m)

  const nodeMap = new Map();
  const ENTRANCE_Z = 14.0;
  const ENTRANCE_HALF_W = 3.2;
  const ENTRANCE_TOP_Y = 5.76;
  const PLAZA_Y = 0.16;
  const VESTIBULE_BACK_Z = 6.8;

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (68m x 52m grounded apron, 0.16m banqueta, tactile ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const pRoad = createPrimPool(grp, matConcreteWarm, "cisz_road_asphalt");
    const pPlaza = createPrimPool(grp, matConcreteLight, "cisz_plaza_deck");
    const pTrim = createPrimPool(grp, matBronzeWood, "cisz_plaza_trim");
    const pDark = createPrimPool(grp, matMetalDark, "cisz_plaza_metal");
    const pGlow = createPrimPool(grp, matEmissiveAmber, "cisz_plaza_tactile");
    const pFoliage = createPrimPool(grp, matBotanical, "cisz_plaza_planter_soil");

    // Base ground plate strictly at Y = 0.0000..0.0200
    pRoad.get(24).addBox(0, 0.010, 0, 68.0, 0.020, 52.0, colAsphalt, { groundY: 0.0, aoStrength: 0.18 });

    // Blvd. Panamericano crosswalk zebra bars on +Z asphalt apron (Z: +21.6..+25.4)
    for (let i = -3; i <= 3; i++) {
      pPlaza.get(24).addBox(i * 1.15, 0.028, 23.6, 0.56, 0.016, 3.2, shadeColor(colConcLight, 0.94), { groundY: 0.0 });
    }
    // Road lane edge stripe
    pPlaza.get(24).addBox(-19.5, 0.028, 25.4, 24.0, 0.016, 0.18, colTactile, { groundY: 0.0 });
    pPlaza.get(24).addBox(19.5, 0.028, 25.4, 24.0, 0.016, 0.18, colTactile, { groundY: 0.0 });

    // 0.16m raised continuous banqueta & civic plaza slab (segmented for realistic paver joints & AO)
    addSegmentedSlab(pPlaza, 0, 0.0, -1.7, 64.8, PLAZA_Y, 45.4, 18, 12, colConcLight, { groundY: 0.0, aoStrength: 0.28, skipBottom: true });

    // Beveled granite perimeter curbs (0.16m high)
    const addCurbBar = (cx, cz, sx, sz) => {
      pRoad.get(24).addBox(cx, 0.08, cz, sx, 0.16, sz, colConcMid, { groundY: 0.0 });
      pRoad.get(24).addBox(cx, 0.155, cz, sx - 0.06, 0.03, sz - 0.06, shadeColor(colConcLight, 1.02), { groundY: 0.0 });
    };
    // +Z curb split for central accessible entrance ramp (X in [-4.6, +4.6]) & drop-off driveway aprons
    addCurbBar(-18.5, 21.0, 27.8, 0.34);
    addCurbBar(18.5, 21.0, 27.8, 0.34);
    // -Z rear curb
    addCurbBar(0, -24.4, 64.8, 0.34);
    // ±X side curbs
    addCurbBar(-32.4, -1.7, 0.34, 45.4);
    addCurbBar(32.4, -1.7, 0.34, 45.4);

    // Central accessible ramp from street apron (Y=0.02, Z=22.4) up to plaza deck (Y=0.16, Z=20.8)
    pPlaza.get(24).addFlatQuad(
      [-4.6, 0.02, 22.4], [4.6, 0.02, 22.4], [4.6, PLAZA_Y, 20.8], [-4.6, PLAZA_Y, 20.8],
      colConcLight, { groundY: 0.0 }
    );
    // Yellow tactile wheelchair warning strips at +Z corners & central ramp threshold
    for (const tx of [-28.5, -2.6, 2.6, 28.5]) {
      const tw = Math.abs(tx) < 10 ? 3.8 : 2.6;
      pGlow.get(24).addBox(tx, PLAZA_Y + 0.012, 20.45, tw, 0.024, 0.52, colTactile, { groundY: PLAZA_Y });
      for (let d = -3; d <= 3; d++) {
        pTrim.get(24).addBox(tx + d * (tw * 0.12), PLAZA_Y + 0.028, 20.45, 0.08, 0.012, 0.36, colOrange, { groundY: PLAZA_Y });
      }
    }

    // Contrasting warm basalt promenade paving strips leading straight into entrance_main
    for (let iz = 0; iz < 8; iz++) {
      const pz = 14.4 + iz * 0.82;
      pRoad.get(24).addBox(0, PLAZA_Y + 0.008, pz, 7.2, 0.016, 0.42, shadeColor(colConcMid, 0.86), { groundY: PLAZA_Y });
    }
    // Flanking stepped civic plinths on West & East forecourts (leaving central X in [-5.4, +5.4] flush!)
    for (const side of [-1, 1]) {
      const sx = side * 16.0;
      pRoad.get(24).addBox(sx, PLAZA_Y + 0.10, 14.0, 21.2, 0.20, 4.4, colConcMid, { groundY: PLAZA_Y });
      pPlaza.get(24).addBox(sx, PLAZA_Y + 0.22, 13.8, 20.8, 0.12, 3.8, colConcLight, { groundY: PLAZA_Y });
      // Side civic stairs down from terrace toward central promenade
      for (let st = 0; st < 3; st++) {
        pRoad.get(24).addBox(sx, PLAZA_Y + 0.04 + st * 0.08, 16.2 + (2 - st) * 0.45, 19.6, 0.08, 0.46, shadeColor(colConcLight, 0.92 + st * 0.04), { groundY: PLAZA_Y });
      }
    }

    // West forecourt reflecting basin (shallow jade-tinted civic water court) & East sculpture plinth
    pRoad.get(24).addBox(-15.5, PLAZA_Y + 0.14, 18.0, 10.6, 0.28, 3.4, colConcMid, { groundY: PLAZA_Y });
    pFoliage.get(24).addBox(-15.5, PLAZA_Y + 0.20, 18.0, 9.8, 0.08, 2.6, colWaterWarm, { groundY: PLAZA_Y });
    for (let j = -2; j <= 2; j++) {
      pDark.get(32).addCylinder(-15.5 + j * 1.85, PLAZA_Y + 0.24, 18.0, 0.08, 0.05, 0.18, 8, colCharcoalDeep, { groundY: PLAZA_Y });
    }
    // East forecourt Zapopan civic monolith plinth + stylized sculptural arc
    pRoad.get(24).addBox(15.5, PLAZA_Y + 0.26, 18.0, 3.2, 0.52, 2.6, colConcMid, { groundY: PLAZA_Y });
    pTrim.get(320).addArch(15.5, PLAZA_Y + 0.52, 18.0, 2.2, 2.5, 0.52, 0.34, 18, colAmberTrim, { groundY: PLAZA_Y, spandrel: false });
    pDark.get(24).addBox(15.5, PLAZA_Y + 0.54, 18.0, 2.5, 0.08, 1.1, colCharcoalDeep, { groundY: PLAZA_Y });

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (Stepped CISZ wings + hollow vestibule core)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const pConc = createPrimPool(grp, matConcreteLight, "cisz_core_concrete");
    const pMid = createPrimPool(grp, matConcreteWarm, "cisz_core_warm");
    const pDark = createPrimPool(grp, matMetalDark, "cisz_core_dark");
    const pGlow = createPrimPool(grp, matEmissiveAmber, "cisz_core_cove");

    // Level 1 (Ground floor Y: 0.16 -> 5.76) — SPLIT strictly around hollow entrance_main!
    // Left Wing L1: X in [-25.0, -3.2], Z in [-15.5, +14.0]
    pConc.get(24).addBox(-14.1, 0.16 + 5.60 * 0.5, -0.75, 21.8, 5.60, 29.5, colConcLight, { groundY: PLAZA_Y });
    // Right Wing L1: X in [+3.2, +25.0], Z in [-15.5, +14.0]
    pConc.get(24).addBox(14.1, 0.16 + 5.60 * 0.5, -0.75, 21.8, 5.60, 29.5, colConcLight, { groundY: PLAZA_Y });
    // Rear Central Volume behind the 7.2m hollow vestibule: X in [-3.2, +3.2], Z in [-15.5, +6.8]
    pConc.get(24).addBox(0.0, 0.16 + 5.60 * 0.5, -4.35, 6.4, 5.60, 22.3, colConcLight, { groundY: PLAZA_Y });

    // Hollow Vestibule Interior Floor (Y=0.16), Ceiling (Y=5.76), and Warm Recessed Interior Backwall
    pMid.get(24).addBox(0.0, PLAZA_Y + 0.02, 10.4, 6.4, 0.04, 7.2, shadeColor(colConcLight, 0.94), { groundY: PLAZA_Y });
    pMid.get(24).addBox(0.0, ENTRANCE_TOP_Y - 0.10, 10.4, 6.4, 0.20, 7.2, shadeColor(colConcMid, 0.95), { groundY: PLAZA_Y });
    // Vestibule back feature wall slats & warm glow cove
    for (let i = -5; i <= 5; i++) {
      pDark.get(24).addBox(i * 0.54, 2.95, VESTIBULE_BACK_Z + 0.08, 0.16, 5.2, 0.14, colAmberTrim, { groundY: PLAZA_Y });
    }
    pGlow.get(24).addBox(0.0, ENTRANCE_TOP_Y - 0.24, 10.4, 5.2, 0.08, 0.28, colWarmGlow, { groundY: PLAZA_Y });
    pGlow.get(24).addBox(0.0, ENTRANCE_TOP_Y - 0.24, 8.6, 5.2, 0.08, 0.28, colWarmGlow, { groundY: PLAZA_Y });

    // Level 2 (Y: 5.76 -> 9.60) — full continuous civic bridge across entrance_main
    pConc.get(24).addBox(0.0, 5.76 + 3.84 * 0.5, -0.75, 50.0, 3.84, 29.5, colConcLight, { groundY: PLAZA_Y });
    // Level 3 (Y: 9.60 -> 13.40) — stepped inward slightly on ends for CISZ terraced silhouette
    pConc.get(24).addBox(0.0, 9.60 + 3.80 * 0.5, -1.25, 45.6, 3.80, 27.6, colConcLight, { groundY: PLAZA_Y });
    // Level 4 (Y: 13.40 -> 17.00) — stepped further, H-shaped civic roof massing
    pConc.get(24).addBox(-13.2, 13.40 + 3.60 * 0.5, -1.6, 17.6, 3.60, 24.4, colConcMid, { groundY: PLAZA_Y });
    pConc.get(24).addBox(13.2, 13.40 + 3.60 * 0.5, -1.6, 17.6, 3.60, 24.4, colConcMid, { groundY: PLAZA_Y });
    pConc.get(24).addBox(0.0, 13.40 + 3.60 * 0.5, -1.6, 11.2, 3.60, 22.8, colConcLight, { groundY: PLAZA_Y });
    // Level 5 Central Civic Crown Core (Y: 17.00 -> 19.60)
    pConc.get(24).addBox(0.0, 17.00 + 2.60 * 0.5, -1.8, 22.0, 2.60, 18.0, colConcLight, { groundY: PLAZA_Y });

    // Sculpted rear atrium recess pilasters (-Z)
    for (let i = -3; i <= 3; i++) {
      pMid.get(24).addBox(i * 6.2, 6.8, -15.65, 1.15, 13.2, 0.72, colConcMid, { groundY: PLAZA_Y });
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (TRUE OPEN walkable portal + cantilevered marquee + reception foyer)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const pConc = createPrimPool(grp, matConcreteLight, "ent_conc");
    const pBronze = createPrimPool(grp, matBronzeWood, "ent_bronze");
    const pDark = createPrimPool(grp, matMetalDark, "ent_dark");
    const pGlass = createPrimPool(grp, matGlass, "ent_glass");
    const pGlow = createPrimPool(grp, matEmissiveAmber, "ent_glow");

    // Sculpted portal jambs framing the 6.4m clear opening (outer faces ±3.85, inner faces strictly ±3.20)
    for (const side of [-1, 1]) {
      pConc.get(24).addBox(side * 3.55, PLAZA_Y + 2.80, ENTRANCE_Z + 0.15, 0.70, 5.60, 1.25, colConcMid, { groundY: PLAZA_Y });
      pBronze.get(24).addBox(side * 3.22, PLAZA_Y + 2.80, ENTRANCE_Z + 0.35, 0.16, 5.56, 0.85, colAmberTrim, { groundY: PLAZA_Y });
      // Retracted glass sliding door leaves tucked cleanly at outer sides (center 5.0m completely open!)
      pGlass.get(24).addBox(side * 2.82, PLAZA_Y + 1.50, ENTRANCE_Z - 0.15, 0.68, 2.96, 0.08, colConcLight, { groundY: PLAZA_Y });
      pDark.get(24).addBox(side * 2.82, PLAZA_Y + 1.50, ENTRANCE_Z - 0.15, 0.72, 0.08, 0.12, colCharcoalDeep, { groundY: PLAZA_Y });
      pDark.get(24).addBox(side * 2.48, PLAZA_Y + 1.50, ENTRANCE_Z - 0.15, 0.08, 2.96, 0.12, colCharcoalDeep, { groundY: PLAZA_Y });
    }
    // Overhead portal lintel transom ABOVE doorway (Y: 5.76..6.45)
    pDark.get(24).addBox(0.0, ENTRANCE_TOP_Y + 0.08, ENTRANCE_Z + 0.15, 8.2, 0.24, 1.15, colCharcoalDeep, { groundY: PLAZA_Y });

    // Grand cantilevered civic canopy/marquee projecting from Z = +14.0 out to Z = +18.2 (above Y=5.76)
    pConc.get(24).addBox(0.0, ENTRANCE_TOP_Y + 0.42, 16.2, 12.6, 0.62, 4.4, colConcLight, { groundY: PLAZA_Y });
    pBronze.get(24).addBox(0.0, ENTRANCE_TOP_Y + 0.08, 16.2, 12.2, 0.10, 4.1, colAmberTrim, { groundY: PLAZA_Y });
    pDark.get(24).addBox(0.0, ENTRANCE_TOP_Y + 0.75, 16.2, 12.8, 0.12, 4.55, colCharcoal, { groundY: PLAZA_Y });
    // Warm-amber OLED marquee fascia ribbon & recessed soffit downlights
    pGlow.get(24).addBox(0.0, ENTRANCE_TOP_Y + 0.36, 18.42, 11.4, 0.14, 0.06, colWarmGlow, { groundY: PLAZA_Y });
    for (let ix = -2; ix <= 2; ix++) {
      pGlow.get(24).addBox(ix * 2.1, ENTRANCE_TOP_Y + 0.02, 16.8, 0.85, 0.05, 0.35, colWarmGlow, { groundY: PLAZA_Y });
    }
    // Slender marquee support columns outside the clear walkway (at X = ±4.9, Z = +17.5)
    for (const side of [-1, 1]) {
      pDark.get(96).addCylinder(side * 4.9, PLAZA_Y, 17.5, 0.24, 0.20, 5.72, 12, colCharcoalDeep, { groundY: PLAZA_Y });
      pBronze.get(96).addRing(side * 4.9, PLAZA_Y, 17.5, 0.20, 0.30, 0.28, 12, colAmberTrim, { groundY: PLAZA_Y });
      pBronze.get(96).addRing(side * 4.9, ENTRANCE_TOP_Y - 0.24, 17.5, 0.18, 0.28, 0.18, 12, colAmberTrim, { groundY: PLAZA_Y });
    }

    // Hollow vestibule interior civic reception counter (at Z = +7.9, leaving 6.1m clear floor depth!)
    pBronze.get(24).addBox(0.0, PLAZA_Y + 0.54, 7.9, 3.8, 1.08, 0.72, colAmberTrim, { groundY: PLAZA_Y });
    pConc.get(24).addBox(0.0, PLAZA_Y + 1.10, 7.9, 3.95, 0.08, 0.86, colConcLight, { groundY: PLAZA_Y });
    pGlow.get(24).addBox(0.0, PLAZA_Y + 0.16, 8.28, 3.4, 0.08, 0.04, colWarmGlow, { groundY: PLAZA_Y });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (CISZ concrete fins, arcades, timber/bronze louvres)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const pConc = createPrimPool(grp, matConcreteLight, "col_conc");
    const pMid = createPrimPool(grp, matConcreteWarm, "col_warm");
    const pBronze = createPrimPool(grp, matBronzeWood, "col_louvres");
    const pDark = createPrimPool(grp, matMetalDark, "col_dark");

    // +Z Ground-floor civic colonnade arcades flanking entrance_main (X in [-24.5..-4.5] and [+4.5..+24.5])
    pConc.get(1600).addArcadeRow(-14.5, PLAZA_Y, 14.35, 5, 3.8, 5.4, 0.92, 0.58, colConcLight, { groundY: PLAZA_Y, segs: 12, keystone: true });
    pConc.get(1600).addArcadeRow(14.5, PLAZA_Y, 14.35, 5, 3.8, 5.4, 0.92, 0.58, colConcLight, { groundY: PLAZA_Y, segs: 12, keystone: true });

    // Vertical structural concrete fins across +Z front facade (L2–L3)
    for (let x = -24.2; x <= 24.21; x += 2.2) {
      const distC = Math.abs(x);
      // Tall accent fins above central portico
      const hFin = distC < 10.5 ? 11.2 : 7.6;
      pMid.get(24).addBox(x, 5.76 + hFin * 0.5, 14.32, 0.34, hFin, 1.05, shadeColor(colConcLight, distC < 6 ? 1.03 : 0.96), { groundY: PLAZA_Y });
    }

    // Angled warm-timber/bronze brise-soleil vertical louvres on L2–L3 (+Z & -Z)
    for (const zSign of [1, -1]) {
      const lz = zSign === 1 ? 14.12 : -15.62;
      for (let x = -23.5; x <= 23.51; x += 0.92) {
        if (Math.abs(x) < 3.4 && zSign === 1 && false) continue; // Only L2+ so open above entrance
        const shade = 0.88 + 0.18 * ((Math.sin(x * 0.7) + 1) * 0.5);
        pBronze.get(24).addBox(x, 5.76 + 3.84 * 0.5, lz, 0.11, 3.48, 0.42, shadeColor(colAmberTrim, shade), { yaw: zSign * 0.38, groundY: PLAZA_Y });
      }
    }

    // Side ±X facade sculpted concrete fins & colonnade ribs
    for (const side of [-1, 1]) {
      const fx = side * 25.25;
      for (let z = -14.0; z <= 12.5; z += 2.65) {
        pConc.get(24).addBox(fx, PLAZA_Y + 9.4 * 0.5, z, 0.95, 9.4, 0.42, colConcLight, { groundY: PLAZA_Y });
        pBronze.get(24).addBox(fx + side * 0.25, 7.68, z + 1.32, 0.38, 3.4, 0.12, colAmberTrim, { yaw: 0.35, groundY: PLAZA_Y });
      }
      // Side L1–L2 colonnade arch accents
      pMid.get(1600).addArcadeRow(side * 25.25, PLAZA_Y, -0.75, 6, 4.4, 5.4, 0.92, 0.62, colConcMid, {
        groundY: PLAZA_Y,
        yaw: side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5,
        segs: 10,
        keystone: false,
      });
    }

    // Diagonal sculptural steel bracing struts on L3 recessed corners (Zapopan contemporary civic motif)
    for (const side of [-1, 1]) {
      pDark.get(80).addTube(
        [[side * 21.8, 9.65, 13.0], [side * 19.8, 13.35, 13.0]],
        0.16, 8, colCharcoalDeep, { groundY: PLAZA_Y }
      );
      pDark.get(80).addTube(
        [[side * 19.8, 9.65, 13.0], [side * 21.8, 13.35, 13.0]],
        0.16, 8, colCharcoalDeep, { groundY: PLAZA_Y }
      );
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (4-sided curtain walls, mullions, transom bars)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const pGlass = createPrimPool(grp, matGlass, "glz_panels");
    const pFrame = createPrimPool(grp, matMetalDark, "glz_mullions");
    const pBronze = createPrimPool(grp, matBronzeWood, "glz_bronze");
    const pGlow = createPrimPool(grp, matEmissiveAmber, "glz_night_amber");

    // +Z Front Facade (strictly respecting entrance_main opening on L1!)
    // L1 flanking wings
    buildWindowBayGrid(pGlass, pFrame, pGlow, -23.6, -4.6, 0.72, 5.2, 14.32, 1, 8, 2, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 4);
    buildWindowBayGrid(pGlass, pFrame, pGlow, 4.6, 23.6, 0.72, 5.2, 14.32, 1, 8, 2, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 4);
    // L2 full curtain wall above entrance_main
    buildWindowBayGrid(pGlass, pFrame, pGlow, -23.8, 23.8, 6.1, 9.25, 14.32, 1, 18, 2, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 6);
    // L3 stepped terrace facade
    buildWindowBayGrid(pGlass, pFrame, pGlow, -21.8, 21.8, 9.95, 13.05, 12.92, 1, 16, 2, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 5);
    // L4 twin wings + central atrium glass
    buildWindowBayGrid(pGlass, pFrame, pGlow, -20.8, -5.6, 13.75, 16.65, 10.95, 1, 6, 1, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 3);
    buildWindowBayGrid(pGlass, pFrame, pGlow, 5.6, 20.8, 13.75, 16.65, 10.95, 1, 6, 1, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 3);
    buildWindowBayGrid(pGlass, pFrame, pGlow, -5.0, 5.0, 13.75, 16.65, 10.25, 1, 5, 2, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 2);

    // -Z Rear Facade
    buildWindowBayGrid(pGlass, pFrame, pGlow, -23.4, 23.4, 6.1, 9.25, -15.82, -1, 16, 2, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 5);
    buildWindowBayGrid(pGlass, pFrame, pGlow, -21.6, 21.6, 9.95, 13.05, -15.40, -1, 14, 2, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 5);

    // +X and -X Side Facades
    for (const side of [-1, 1]) {
      const fx = side * 25.32;
      buildSideWindowBayGrid(pGlass, pFrame, -14.2, 12.8, 6.1, 9.25, fx, side, 11, 2, colConcLight, colCharcoalDeep, colAmberTrim);
      buildSideWindowBayGrid(pGlass, pFrame, -13.0, 11.4, 9.95, 13.05, side * 23.12, side, 10, 2, colConcLight, colCharcoalDeep, colAmberTrim);
    }

    // L5 central clerestory crown glass on all 4 sides
    buildWindowBayGrid(pGlass, pFrame, pGlow, -9.8, 9.8, 17.35, 19.25, 7.52, 1, 8, 1, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 3);
    buildWindowBayGrid(pGlass, pFrame, pGlow, -9.8, 9.8, 17.35, 19.25, -11.12, -1, 8, 1, colConcLight, colCharcoalDeep, colAmberTrim, colWarmGlow, 3);

    // Glass & bronze terrace balustrades along L3 & L4 perimeter setbacks
    for (const side of [-1, 1]) {
      pGlass.get(24).addBox(side * 23.8, 10.15, 13.65, 1.8, 0.96, 0.06, colConcLight, { groundY: PLAZA_Y });
      pBronze.get(24).addBox(side * 23.8, 10.66, 13.65, 1.86, 0.07, 0.10, colAmberTrim, { groundY: PLAZA_Y });
    }
    pGlass.get(24).addBox(0, 13.95, 12.25, 43.2, 0.96, 0.06, colConcLight, { groundY: PLAZA_Y });
    pBronze.get(24).addBox(0, 14.46, 12.25, 43.4, 0.07, 0.10, colAmberTrim, { groundY: PLAZA_Y });

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Stepped entablatures, cantilevered brows, amber accents)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const pConc = createPrimPool(grp, matConcreteLight, "cor_conc");
    const pDark = createPrimPool(grp, matMetalDark, "cor_dark");
    const pBronze = createPrimPool(grp, matBronzeWood, "cor_bronze");
    const pGlow = createPrimPool(grp, matEmissiveAmber, "cor_glow");

    // Continuous cantilevered eaves & cornice wraps at L2, L3, L4, L5 (all strictly >= Y=5.76!)
    pConc.get(400).addCorniceProfile(0, 5.65, -0.75, 50.0, 0.65, null, colConcLight, { wrapRect: [50.4, 29.8], height: 0.55, groundY: PLAZA_Y });
    pConc.get(400).addCorniceProfile(0, 9.45, -0.75, 50.0, 0.72, null, colConcLight, { wrapRect: [50.4, 29.8], height: 0.58, groundY: PLAZA_Y });
    pConc.get(400).addCorniceProfile(0, 13.25, -1.25, 45.6, 0.70, null, colConcLight, { wrapRect: [46.0, 28.0], height: 0.58, groundY: PLAZA_Y });
    pConc.get(400).addCorniceProfile(0, 16.85, -1.6, 44.0, 0.65, null, colConcMid, { wrapRect: [44.2, 24.8], height: 0.56, groundY: PLAZA_Y });
    pConc.get(400).addCorniceProfile(0, 19.45, -1.8, 22.0, 0.62, null, colConcLight, { wrapRect: [22.4, 18.4], height: 0.52, groundY: PLAZA_Y });

    // Dark charcoal coping caps
    pDark.get(24).addBox(0, 19.98, 7.45, 23.4, 0.14, 0.42, colCharcoalDeep, { groundY: PLAZA_Y });
    pDark.get(24).addBox(0, 19.98, -11.05, 23.4, 0.14, 0.42, colCharcoalDeep, { groundY: PLAZA_Y });
    pDark.get(24).addBox(-11.5, 19.98, -1.8, 0.42, 0.14, 18.8, colCharcoalDeep, { groundY: PLAZA_Y });
    pDark.get(24).addBox(11.5, 19.98, -1.8, 0.42, 0.14, 18.8, colCharcoalDeep, { groundY: PLAZA_Y });

    // Warm-amber architectural night-ready OLED accent ribbons under cantilevered brows
    pGlow.get(24).addBox(0, 9.42, 14.52, 48.8, 0.11, 0.08, colWarmGlow, { groundY: PLAZA_Y });
    pGlow.get(24).addBox(0, 13.22, 13.10, 44.4, 0.11, 0.08, colWarmGlow, { groundY: PLAZA_Y });
    pGlow.get(24).addBox(0, 16.82, 11.12, 42.4, 0.12, 0.09, colOrange, { groundY: PLAZA_Y });
    pGlow.get(24).addBox(0, 19.42, 7.72, 21.8, 0.14, 0.09, colWarmGlow, { groundY: PLAZA_Y });
    // Rear & side accent lines
    pGlow.get(24).addBox(0, 16.82, -14.32, 42.4, 0.10, 0.08, colWarmGlow, { groundY: PLAZA_Y });
    pBronze.get(24).addBox(0, 19.55, 7.75, 22.8, 0.18, 0.22, colAmberTrim, { groundY: PLAZA_Y });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Clerestory lantern, green roof beds, HVAC, solar)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const pConc = createPrimPool(grp, matConcreteLight, "roof_conc");
    const pDark = createPrimPool(grp, matMetalDark, "roof_dark");
    const pBronze = createPrimPool(grp, matBronzeWood, "roof_bronze");
    const pGlass = createPrimPool(grp, matGlass, "roof_glass");
    const pGreen = createPrimPool(grp, matBotanical, "roof_green");
    const pGlow = createPrimPool(grp, matEmissiveAmber, "roof_glow");

    // Central raised clerestory lantern roof (Y: 19.60 -> 21.85m, <= 22.0m!)
    pDark.get(24).addBox(0, 19.60 + 1.05, -1.8, 16.4, 1.50, 9.8, colCharcoalDeep, { groundY: PLAZA_Y });
    // Lantern glazed clerestory bays
    for (let i = -3; i <= 3; i++) {
      pGlass.get(24).addBox(i * 2.15, 20.45, 3.16, 1.82, 1.12, 0.08, colConcLight, { groundY: PLAZA_Y });
      pGlass.get(24).addBox(i * 2.15, 20.45, -6.76, 1.82, 1.12, 0.08, colConcLight, { groundY: PLAZA_Y });
    }
    // Overhanging lantern roof canopy + pitched ribbed skylight frame
    pConc.get(24).addBox(0, 21.48, -1.8, 18.2, 0.34, 11.4, colConcLight, { groundY: PLAZA_Y });
    pBronze.get(24).addBox(0, 21.72, -1.8, 17.6, 0.18, 10.8, colAmberTrim, { groundY: PLAZA_Y });
    pGlow.get(24).addBox(0, 21.30, 3.85, 16.8, 0.08, 0.12, colWarmGlow, { groundY: PLAZA_Y });
    pGlow.get(24).addBox(0, 21.30, -7.45, 16.8, 0.08, 0.12, colWarmGlow, { groundY: PLAZA_Y });
    // Portal ribs over lantern
    for (let i = -4; i <= 4; i++) {
      pDark.get(24).addBox(i * 2.0, 21.80, -1.8, 0.18, 0.12, 11.6, colCharcoalDeep, { groundY: PLAZA_Y });
    }

    // Flanking stepped green-roof planter beds on L4 wings (Y = 17.00)
    for (const side of [-1, 1]) {
      const rx = side * 14.2;
      pConc.get(24).addBox(rx, 17.28, -1.6, 10.2, 0.56, 16.0, colConcMid, { groundY: PLAZA_Y });
      pGreen.get(24).addBox(rx, 17.56, -1.6, 9.4, 0.14, 15.2, colJade, { groundY: PLAZA_Y });
      // Low sculptural shrub mounds on roof garden
      for (let iz = -2; iz <= 2; iz++) {
        pGreen.get(280).addSphere(rx + (iz % 2 === 0 ? -1.8 : 1.8), 17.95, -1.6 + iz * 2.8, 1.35, 0.65, 1.25, 8, 10, iz % 2 === 0 ? colFoliageLight : colJade, { groundY: 17.56 });
      }
      // Screened HVAC penthouse units (rear side of wings)
      pDark.get(24).addBox(rx, 18.05, -11.2, 6.4, 1.4, 3.6, colCharcoal, { groundY: PLAZA_Y });
      for (let lx = -2.4; lx <= 2.41; lx += 0.6) {
        pBronze.get(24).addBox(rx + lx, 18.05, -9.35, 0.12, 1.25, 0.16, colAmberTrim, { groundY: PLAZA_Y });
      }
      // Tilted solar photovoltaic panel arrays (warm dark bronze-charcoal glass)
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const px = rx - 2.6 + col * 2.6;
          const pz = 3.2 + row * 2.2;
          pDark.get(24).addBox(px, 17.92, pz, 2.2, 0.08, 1.35, colCharcoalDeep, { groundY: PLAZA_Y });
          pBronze.get(24).addBox(px, 17.58, pz - 0.35, 0.12, 0.68, 0.12, colAmberTrim, { groundY: PLAZA_Y });
          pBronze.get(24).addBox(px, 17.42, pz + 0.35, 0.12, 0.36, 0.12, colAmberTrim, { groundY: PLAZA_Y });
        }
      }
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (Off-asphalt tree pits, Zapopan trees, lamps, bollards, benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const pStone = createPrimPool(grp, matConcreteLight, "prop_stone");
    const pWood = createPrimPool(grp, matBronzeWood, "prop_wood");
    const pDark = createPrimPool(grp, matMetalDark, "prop_metal");
    const pGlow = createPrimPool(grp, matEmissiveAmber, "prop_amber");
    const pTree = createPrimPool(grp, matBotanical, "prop_trees");

    // 14 off-asphalt concrete tree pits with cast-bronze grates & Guadalajara canopy trees
    // Strictly placed on the 0.16m banqueta/plaza, completely clear of asphalt & entrance_main axis!
    const treeCoords = [
      [-28.8, 17.8], [-22.4, 17.8], [-7.8, 18.6], [7.8, 18.6], [22.4, 17.8], [28.8, 17.8],
      [-29.2, 4.5], [-29.2, -9.5], [29.2, 4.5], [29.2, -9.5],
      [-20.5, -20.8], [-7.5, -20.8], [7.5, -20.8], [20.5, -20.8],
    ];
    for (let i = 0; i < treeCoords.length; i++) {
      const [tx, tz] = treeCoords[i];
      pStone.get(256).addRing(tx, PLAZA_Y, tz, 0.78, 1.15, 0.28, 16, colConcMid, { groundY: PLAZA_Y });
      pDark.get(256).addRing(tx, PLAZA_Y + 0.02, tz, 0.32, 0.77, 0.03, 16, colCharcoalDeep, { groundY: PLAZA_Y });

      const foliageCol = (i % 4 === 0) ? colPrimavera : (i % 3 === 0) ? colFoliageLight : colJade;
      pTree.get(5000).addTreeCluster(
        tx,
        PLAZA_Y,
        tz,
        2,
        0.85,
        7.8 + (i % 3) * 0.9,
        colTrunk,
        foliageCol,
        {
          seed: 1130 + i * 59,
          trunkSegs: 7,
          canopyLatSegs: 7,
          canopyLonSegs: 9,
          groundY: PLAZA_Y,
        }
      );
    }

    // Pedestrian warm-amber OLED lamp posts along +Z, -Z, ±X banquetas
    const lamps = [
      [-25.5, 20.1, -1], [-12.0, 20.1, -1], [-5.2, 20.1, -1],
      [5.2, 20.1, -1], [12.0, 20.1, -1], [25.5, 20.1, -1],
      [-29.6, 11.5, 0], [29.6, 11.5, 0], [-29.6, -2.5, 0], [29.6, -2.5, 0],
      [-14.5, -23.0, 1], [0.0, -23.0, 1], [14.5, -23.0, 1],
    ];
    for (const [lx, lz, dirZ] of lamps) {
      addLampPost(pDark, pGlow, lx, PLAZA_Y, lz, 4.6, colCharcoalDeep, colAmberTrim, colWarmGlow, dirZ);
    }

    // Security bollards lining the +Z drop-off curb (strictly clear of X in [-4.5, +4.5] central entrance ramp!)
    for (const side of [-1, 1]) {
      for (let k = 0; k < 10; k++) {
        const bx = side * (5.4 + k * 2.55);
        addBollard(pStone, pDark, pGlow, bx, PLAZA_Y, 20.45, colConcMid, colAmberTrim, colWarmGlow);
      }
    }

    // Sculpted concrete & parota plaza benches flanking the +Z forecourt
    const benchSpots = [
      [-11.2, 16.0, 0], [-19.6, 16.0, 0],
      [11.2, 16.0, 0], [19.6, 16.0, 0],
      [-28.2, -2.5, Math.PI * 0.5], [28.2, -2.5, -Math.PI * 0.5],
    ];
    for (const [bx, bz, yaw] of benchSpots) {
      addBench(pStone, pWood, pDark, bx, PLAZA_Y, bz, yaw, colConcMid, colAmberTrim, colCharcoalDeep);
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Build ordered children list: all non-root requiredParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childPartNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

  const orderedChildren = childPartNames.map((partName) => {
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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childPartNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: ENTRANCE_Z,
        widthM: ENTRANCE_HALF_W * 2,
        heightM: clamp(ENTRANCE_TOP_Y - PLAZA_Y, 3.4, 8.0),
        hollowDepthM: Number((ENTRANCE_Z - VESTIBULE_BACK_Z).toFixed(2)),
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL113();
