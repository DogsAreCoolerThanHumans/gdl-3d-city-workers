#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C120
 * Colonia Americana Calle Libertad y Robles Gil (Guadalajara, Jalisco)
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
const SHARD_ID = "C120";
const BUILDER_NAME = "build_C120.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Libertad";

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

function buildC120() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C120_Colonia_Americana_Libertad_RoblesGil");

  // Warm Zero-Blue OLED PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Calle_Libertad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Cantera_Concreto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matStucco = scene.addMaterial("Fachadas_Colonia_Americana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerraWood = scene.addMaterial("Terracota_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Forjada_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.32,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.36, 0.28, 0.20, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_Tactil", {
    baseColorFactor: [1.0, 0.84, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.58, 0.14],
    doubleSided: true,
  });

  // Palette (verbatim from C120 + warm complementary shades, zero cool-blue/cyan)
  const colCream = hexToLinear("#E3D4BE");
  const colOchre = hexToLinear("#C48A5A");
  const colBrick = hexToLinear("#7E3F2B");
  const colCharcoal = hexToLinear("#3B3734");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#D8914E");

  const colAsphalt = hexToLinear("#322E2B");
  const colCobbleA = hexToLinear("#56483E");
  const colCobbleB = hexToLinear("#6B5A4E");
  const colCurb = hexToLinear("#49423D");
  const colSidewalk = hexToLinear("#D8CAB4");
  const colSidewalkAlt = hexToLinear("#CBBBA4");
  const colIvory = hexToLinear("#ECE2D0");
  const colParota = hexToLinear("#6A4026");
  const colParotaLt = hexToLinear("#8E5936");
  const colBronze = hexToLinear("#9A6B3E");
  const colIronDark = hexToLinear("#26221F");
  const colTerraTile = hexToLinear("#964A32");
  const colFoliageLt = hexToLinear("#3E7C59");
  const colPrimavera = hexToLinear("#E8A838");
  const colJacaranda = hexToLinear("#9B5672"); // warm plum-rose (R > B, zero cool blue)
  const colTactile = hexToLinear("#FFB74D");
  const colTactileDeep = hexToLinear("#FF6B00");

  // Spatial constants (exact match to dimensionsM 68 x 18 x 92 m)
  // X in [-34.0, +34.0] (68.0 m), Z in [-46.0, +46.0] (92.0 m), Y = 0.0000 base
  // Calle Libertad (E-W): Z in [-6.5, +6.5], X in [-34.0, +34.0]
  // Calle Robles Gil (N-S): X in [+21.5, +30.5], Z in [-46.0, +46.0]
  // North Block building mass: X in [-30.0, +18.0], Z in [-40.5, -10.5]
  //   -> main street-front facade faces +Z at localZ = -10.50 m
  //   -> entrance_main at (localX = 0.0, localZ = -10.5), open W=3.40m, H=3.80m, hollow depth=6.00m
  // South Block building mass: X in [-30.0, +18.0], Z in [+10.5, +40.5]
  const SIDEWALK_H = 0.16;
  const FACADE_Z_NORTH = -10.5;
  const ENTRANCE_HALF_W = 1.7;
  const ENTRANCE_TOP_Y = 3.96;

  const nodeMap = new Map();

  // Building volumes
  const northVols = [
    { id: "N1", x0: -30.0, x1: -16.0, z0: -40.5, z1: -10.5, h: 10.8, floors: 3, wall: colCream, trim: colOchre, pitched: true },
    { id: "N2", x0: -16.0, x1: -6.0, z0: -40.5, z1: -10.5, h: 14.0, floors: 4, wall: colBrick, trim: colCream, pitched: false },
    { id: "N3", x0: -6.0, x1: 6.0, z0: -40.5, z1: -10.5, h: 16.4, floors: 5, wall: colCream, trim: colAmber, pitched: false },
    { id: "N4", x0: 6.0, x1: 18.0, z0: -40.5, z1: -10.5, h: 11.4, floors: 3, wall: colOchre, trim: colCream, pitched: true },
  ];

  const southVols = [
    { id: "S1", x0: -30.0, x1: -16.0, z0: 10.5, z1: 40.5, h: 7.8, floors: 2, wall: colBrick, trim: colCream, pitched: true },
    { id: "S2", x0: -16.0, x1: -2.0, z0: 10.5, z1: 40.5, h: 10.8, floors: 3, wall: colCream, trim: colOchre, pitched: false },
    { id: "S3", x0: -2.0, x1: 8.0, z0: 10.5, z1: 40.5, h: 13.8, floors: 4, wall: colAmber, trim: colIvory, pitched: false },
    { id: "S4", x0: 8.0, x1: 18.0, z0: 10.5, z1: 40.5, h: 10.4, floors: 3, wall: colOchre, trim: colCream, pitched: true },
  ];

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  //    Full Y=0.0000 roadway base + cobble gutters + crosswalks + 0.16m raised banquetas
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "libertad_road_asphalt");
    const poolWalk = createPrimPool(grp, matConcrete, "libertad_banqueta_016m");
    const poolIron = createPrimPool(grp, matIron, "libertad_storm_grates");

    const mbRd = poolRoad.get(6000);
    // Strict Y=0.0000 base plate spanning exactly 68 x 92 m
    mbRd.addBox(0, 0.006, 0, 68.0, 0.012, 92.0, colAsphalt, { groundY: 0.0, aoStrength: 0.12 });

    // Crowned asphalt strips along Calle Libertad (Z in [-6.5, +6.5]) and Robles Gil (X in [21.5, 30.5])
    for (let ix = -17; ix < 17; ix++) {
      const x = ix * 2.0 + 1.0;
      mbRd.addBox(x, 0.014, 0, 1.98, 0.016, 4.4, shadeColor(colAsphalt, 1.04), { groundY: 0.0, aoStrength: 0.08 });
      // Cobble gutter borders along north and south curbs of Libertad
      if (x < 21.5 || x > 30.5) {
        const gc = ix % 2 === 0 ? colCobbleA : colCobbleB;
        mbRd.addBox(x, 0.015, -6.05, 1.96, 0.018, 0.85, gc, { groundY: 0.0, aoStrength: 0.10 });
        mbRd.addBox(x, 0.015, 6.05, 1.96, 0.018, 0.85, gc, { groundY: 0.0, aoStrength: 0.10 });
      }
    }
    for (let iz = -23; iz < 23; iz++) {
      const z = iz * 2.0 + 1.0;
      if (Math.abs(z) > 6.5) {
        const gc = iz % 2 === 0 ? colCobbleA : colCobbleB;
        mbRd.addBox(21.95, 0.015, z, 0.85, 0.018, 1.96, gc, { groundY: 0.0, aoStrength: 0.10 });
        mbRd.addBox(30.05, 0.015, z, 0.85, 0.018, 1.96, gc, { groundY: 0.0, aoStrength: 0.10 });
      }
    }

    // Centerline markings and crosswalk zebra stripes at Libertad x Robles Gil
    const mbWk = poolWalk.get(14000);
    for (let x = -30; x <= 18; x += 4.0) {
      mbWk.addBox(x, 0.025, 0.0, 2.0, 0.008, 0.16, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }
    for (const cz of [-38, -32, -26, -20, -14, 14, 20, 26, 32, 38]) {
      mbWk.addBox(26.0, 0.025, cz, 0.16, 0.008, 2.0, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }
    // Crosswalks on all 4 arms of Calle Libertad & Robles Gil intersection
    for (let k = -4; k <= 4; k++) {
      mbWk.addBox(20.1, 0.026, k * 1.25, 2.4, 0.009, 0.55, colIvory, { groundY: 0.0, aoStrength: 0.04 });
      mbWk.addBox(31.9, 0.026, k * 1.25, 2.4, 0.009, 0.55, colIvory, { groundY: 0.0, aoStrength: 0.04 });
    }
    for (let k = -3; k <= 3; k++) {
      mbWk.addBox(26.0 + k * 1.15, 0.026, -7.8, 0.52, 0.009, 2.3, colIvory, { groundY: 0.0, aoStrength: 0.04 });
      mbWk.addBox(26.0 + k * 1.15, 0.026, 7.8, 0.52, 0.009, 2.3, colIvory, { groundY: 0.0, aoStrength: 0.04 });
    }

    // Manhole covers & storm drain grates
    const mbIr = poolIron.get(1500);
    for (const [mx, mz] of [[-18, 0], [0, 0], [16, 0], [26, -18], [26, 18]]) {
      mbIr.addCylinder(mx, 0.015, mz, 0.42, 0.40, 0.018, 16, colIronDark, { groundY: 0.0 });
    }

    // Helper: add tiled 0.16m sidewalk slab region with subtle alternating paver colors
    const addBanquetaSlab = (x0, x1, z0, z1, tileSize = 2.0) => {
      const nx = Math.max(1, Math.round((x1 - x0) / tileSize));
      const nz = Math.max(1, Math.round((z1 - z0) / tileSize));
      const dx = (x1 - x0) / nx;
      const dz = (z1 - z0) / nz;
      for (let ix = 0; ix < nx; ix++) {
        for (let iz = 0; iz < nz; iz++) {
          const cx = x0 + (ix + 0.5) * dx;
          const cz = z0 + (iz + 0.5) * dz;
          const col = (ix + iz) % 2 === 0 ? colSidewalk : colSidewalkAlt;
          poolWalk.get(64).addBox(cx, SIDEWALK_H * 0.5, cz, dx - 0.02, SIDEWALK_H, dz - 0.02, col, {
            groundY: 0.0,
            aoStrength: 0.18,
          });
        }
      }
    };

    // North block banquetas (around building footprint X:[-30,18], Z:[-40.5,-10.5])
    addBanquetaSlab(-33.5, 21.5, -10.5, -6.5, 2.5);   // South front (Calle Libertad)
    addBanquetaSlab(-33.5, 21.5, -44.0, -40.5, 2.5);  // North rear
    addBanquetaSlab(-33.5, -30.0, -40.5, -10.5, 2.5); // West side
    addBanquetaSlab(18.0, 21.5, -40.5, -10.5, 2.5);   // East side (Robles Gil)

    // South block banquetas (around building footprint X:[-30,18], Z:[10.5,40.5])
    addBanquetaSlab(-33.5, 21.5, 6.5, 10.5, 2.5);     // North front (Calle Libertad)
    addBanquetaSlab(-33.5, 21.5, 40.5, 44.0, 2.5);    // South rear
    addBanquetaSlab(-33.5, -30.0, 10.5, 40.5, 2.5);   // West side
    addBanquetaSlab(18.0, 21.5, 10.5, 40.5, 2.5);     // East side (Robles Gil)

    // East strip across Calle Robles Gil (X: [30.5, 34.0])
    addBanquetaSlab(30.5, 34.0, -44.0, -6.5, 2.5);
    addBanquetaSlab(30.5, 34.0, 6.5, 44.0, 2.5);

    // Beveled 0.16m outer curb edges
    const addCurbRunX = (x0, x1, z) => {
      const len = x1 - x0;
      const cx = (x0 + x1) * 0.5;
      const mb = poolWalk.get(128);
      mb.addBox(cx, 0.068, z, len, 0.136, 0.22, colCurb, { groundY: 0.0 });
      mb.addBox(cx, 0.148, z, len, 0.024, 0.16, shadeColor(colCurb, 1.12), { groundY: 0.0 });
    };
    const addCurbRunZ = (z0, z1, x) => {
      const len = z1 - z0;
      const cz = (z0 + z1) * 0.5;
      const mb = poolWalk.get(128);
      mb.addBox(x, 0.068, cz, 0.22, 0.136, len, colCurb, { groundY: 0.0 });
      mb.addBox(x, 0.148, cz, 0.16, 0.024, len, shadeColor(colCurb, 1.12), { groundY: 0.0 });
    };

    // North block curbs
    addCurbRunX(-31.5, 19.5, -6.5);
    addCurbRunX(-31.5, 19.5, -44.0);
    addCurbRunZ(-42.0, -8.5, -33.5);
    addCurbRunZ(-42.0, -8.5, 21.5);
    // South block curbs
    addCurbRunX(-31.5, 19.5, 6.5);
    addCurbRunX(-31.5, 19.5, 44.0);
    addCurbRunZ(8.5, 42.0, -33.5);
    addCurbRunZ(8.5, 42.0, 21.5);
    // East strip curbs (facing Robles Gil)
    addCurbRunZ(-44.0, -8.5, 30.5);
    addCurbRunZ(8.5, 44.0, 30.5);
    addCurbRunX(32.5, 34.0, -6.5);
    addCurbRunX(32.5, 34.0, 6.5);

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  //    8 ADA sloped corner ramps with warm-amber raised tactile warning domes
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcrete, "ada_ramp_concrete");
    const poolTact = createPrimPool(grp, matWarmOled, "ada_tactile_domes");

    const corners = [
      // Libertad x Robles Gil 4-way intersection
      { cx: 20.5, cz: -7.5, dx: 1, dz: 1 },
      { cx: 20.5, cz: 7.5, dx: 1, dz: -1 },
      { cx: 31.5, cz: -7.5, dx: -1, dz: 1 },
      { cx: 31.5, cz: 7.5, dx: -1, dz: -1 },
      // West corners of Libertad
      { cx: -32.5, cz: -7.5, dx: -1, dz: 1 },
      { cx: -32.5, cz: 7.5, dx: -1, dz: -1 },
      // Rear Robles Gil corners
      { cx: 20.5, cz: -43.0, dx: 1, dz: -1 },
      { cx: 20.5, cz: 43.0, dx: 1, dz: 1 },
    ];

    for (const c of corners) {
      const mbC = poolConc.get(400);
      const mbT = poolTact.get(2200);
      // Corner concrete apron flush to street curb transition
      mbC.addBox(c.cx, 0.088, c.cz, 2.0, 0.145, 2.0, colSidewalk, { groundY: 0.0 });
      // Tactile warning pad sloped slightly toward street corner
      const padX = c.cx + c.dx * 0.18;
      const padZ = c.cz + c.dz * 0.18;
      mbT.addBox(padX, 0.162, padZ, 1.45, 0.020, 1.25, colTactile, { groundY: 0.1, aoStrength: 0.04 });
      // Raised truncated tactile cones (5 x 4 grid per corner)
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -1.5; iz <= 1.5; iz += 1.0) {
          mbT.addCylinder(
            padX + ix * 0.25,
            0.172,
            padZ + iz * 0.26,
            0.036,
            0.024,
            0.018,
            8,
            colTactileDeep,
            { groundY: 0.15, capBottom: false, aoStrength: 0.05 }
          );
        }
      }
      // Side flare cheeks
      mbC.addBox(c.cx - c.dx * 1.08, 0.092, c.cz, 0.24, 0.14, 1.8, colCurb, { groundY: 0.0 });
      mbC.addBox(c.cx, 0.092, c.cz - c.dz * 1.08, 1.8, 0.14, 0.24, colCurb, { groundY: 0.0 });
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  //    4 recessed cochera aprons along Calle Libertad (clear of entrance_main X=0!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matConcrete, "driveway_aprons_stone");
    const poolGrate = createPrimPool(grp, matIron, "driveway_trench_grates");

    const aprons = [
      { cx: -23.0, cz: -8.5, w: 3.8, facingZ: 1 },
      { cx: 12.0, cz: -8.5, w: 3.8, facingZ: 1 },
      { cx: -23.0, cz: 8.5, w: 3.8, facingZ: -1 },
      { cx: 12.0, cz: 8.5, w: 3.8, facingZ: -1 },
    ];

    for (const ap of aprons) {
      const mbA = poolApron.get(600);
      const mbG = poolGrate.get(1200);
      // Stepped sloped concrete apron connecting road (Y=0.02) to building threshold (Y=0.16)
      for (let s = 0; s < 5; s++) {
        const t = s / 4;
        const sy = 0.04 + t * 0.12;
        const sz = ap.cz + ap.facingZ * (1.6 - t * 3.2);
        mbA.addBox(ap.cx, sy * 0.5, sz, ap.w, sy, 0.72, shadeColor(colSidewalkAlt, 0.94 + t * 0.06), {
          groundY: 0.0,
        });
      }
      // Cheek curbs flanking recessed apron
      for (const sx of [-1, 1]) {
        mbA.addBox(ap.cx + sx * (ap.w * 0.5 + 0.16), 0.09, ap.cz, 0.30, 0.15, 3.6, colCurb, { groundY: 0.0 });
      }
      // Steel trench drain grate bars near property line
      const grateZ = ap.cz - ap.facingZ * 1.45;
      mbG.addBox(ap.cx, 0.162, grateZ, ap.w - 0.1, 0.016, 0.34, colIronDark, { groundY: 0.12 });
      for (let gx = -ap.w * 0.42; gx <= ap.w * 0.42; gx += 0.32) {
        mbG.addBox(ap.cx + gx, 0.172, grateZ, 0.14, 0.014, 0.30, colBronze, { groundY: 0.12 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  //    14 off-asphalt sidewalk tree pits with Jacaranda, Primavera & Laurel canopies
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "treepit_cantera_curbs");
    const poolGrate = createPrimPool(grp, matIron, "treepit_grates");
    const poolTree = createPrimPool(grp, matBotanical, "treepit_canopies");

    // Strictly inside 0.16m banqueta footprints, clear of entrance_main (X=0, Z=-10.5) & driveways!
    const pits = [
      // North Libertad sidewalk (Z = -8.2)
      [-29.0, -8.2, "jacaranda"],
      [-14.5, -8.2, "primavera"],
      [-7.2, -8.2, "jade"],
      [7.2, -8.2, "jacaranda"],
      [16.8, -8.2, "primavera"],
      // South Libertad sidewalk (Z = +8.2)
      [-29.0, 8.2, "primavera"],
      [-14.5, 8.2, "jacaranda"],
      [-4.0, 8.2, "jade"],
      [4.5, 8.2, "primavera"],
      [16.8, 8.2, "jacaranda"],
      // Robles Gil sidewalks (X = 19.75 and X = 32.25)
      [19.75, -24.5, "jacaranda"],
      [19.75, 24.5, "primavera"],
      [32.25, -20.0, "jade"],
      [32.25, 20.0, "jacaranda"],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [px, pz, kind] = pits[i];
      // Carved stone pit collar sitting on 0.16m sidewalk
      poolPit.get(512).addRing(px, SIDEWALK_H, pz, 0.72, 1.02, 0.22, 16, colOchre, { groundY: SIDEWALK_H });
      // Dark soil disc
      poolPit.get(128).addCylinder(px, SIDEWALK_H + 0.02, pz, 0.71, 0.71, 0.06, 14, colCobbleA, { groundY: SIDEWALK_H });
      // Recessed slotted bronze grate ring
      poolGrate.get(400).addRing(px, SIDEWALK_H + 0.085, pz, 0.30, 0.70, 0.02, 14, colIronDark, { groundY: SIDEWALK_H });

      const foliageCol =
        kind === "jacaranda" ? colJacaranda :
        kind === "primavera" ? colPrimavera :
        (i % 2 === 0 ? colJade : colFoliageLt);

      poolTree.get(4500).addTreeCluster(
        px,
        SIDEWALK_H + 0.04,
        pz,
        1,
        0.0,
        7.8 + (i % 3) * 0.9,
        colParota,
        foliageCol,
        {
          seed: 1200 + i * 71,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: SIDEWALK_H,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 5. entrance_main
  //    True hollow walkable street-aligned +Z portal on Calle Libertad
  //    localX = 0.0, localZ = -10.5 | width = 3.40m | height = 3.80m | depth = 6.00m
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "entrance_main_stone");
    const poolWood = createPrimPool(grp, matTerraWood, "entrance_main_wood");
    const poolIron = createPrimPool(grp, matIron, "entrance_main_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "entrance_main_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "entrance_main_oled");

    const fz = FACADE_Z_NORTH; // -10.50 (facing +Z onto Calle Libertad)
    const mbS = poolStone.get(6000);
    const mbW = poolWood.get(3000);
    const mbI = poolIron.get(3000);
    const mbG = poolGlass.get(1000);
    const mbO = poolGlow.get(2000);

    // Threshold stone mat flush with sidewalk
    mbS.addBox(0.0, SIDEWALK_H + 0.008, fz + 0.45, 4.4, 0.016, 1.1, colIvory, { groundY: SIDEWALK_H });

    // Fluted cantera jamb pilasters flanking the 3.40m open doorway (clear X in [-1.70, +1.70])
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * 1.92, 2.08, fz - 0.14, 0.36, 3.84, 0.68, colCream, { groundY: SIDEWALK_H });
      mbS.addCylinder(sx * 2.15, SIDEWALK_H, fz + 0.24, 0.26, 0.24, 3.82, 18, colAmber, {
        flutes: 12,
        fluteDepth: 0.075,
        rings: 3,
        groundY: SIDEWALK_H,
      });
      // Swung-open pivot bronze/glass doors parked flush against interior vestibule walls (X = ±1.62)
      mbG.addBox(sx * 1.60, 2.00, fz - 0.85, 0.06, 3.58, 1.48, colAmber, { groundY: SIDEWALK_H });
      mbI.addBox(sx * 1.60, 2.00, fz - 1.56, 0.08, 3.62, 0.08, colBronze, { groundY: SIDEWALK_H });
      mbI.addCylinder(sx * 1.50, 1.15, fz - 1.32, 0.02, 0.02, 1.35, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered marquee canopy STRICTLY above Y = 4.00m
    mbI.addBox(0.0, 4.18, fz + 0.90, 5.4, 0.28, 2.1, colIronDark, { groundY: 4.0 });
    mbW.addBox(0.0, 4.36, fz + 0.90, 5.56, 0.12, 2.22, colParota, { groundY: 4.1 });
    for (let s = -9; s <= 9; s++) {
      mbW.addBox(s * 0.26, 4.01, fz + 0.88, 0.10, 0.05, 1.92, colParotaLt, { groundY: 3.98 });
    }
    // Warm amber OLED signage fascia on front edge of marquee
    mbI.addBox(0.0, 4.58, fz + 1.92, 3.8, 0.36, 0.10, colIronDark, { groundY: 4.4 });
    mbO.addBox(0.0, 4.58, fz + 1.98, 3.5, 0.20, 0.03, colTactile, { groundY: 4.4, aoStrength: 0.02 });

    // Hollow Walkable Vestibule Foyer: X in [-4.8, +4.8], Z in [-16.5, -10.5] (6.00m deep >= 4.8m!)
    for (let ix = 0; ix < 6; ix++) {
      for (let iz = 0; iz < 4; iz++) {
        const fx = -4.0 + ix * 1.6;
        const zz = fz - 0.75 - iz * 1.5;
        mbS.addBox(fx, SIDEWALK_H + 0.006, zz, 1.58, 0.014, 1.48, (ix + iz) % 2 === 0 ? colIvory : colSidewalkAlt, {
          groundY: SIDEWALK_H,
        });
      }
    }
    // Side walls, rear wall, and coffered ceiling of vestibule
    mbS.addBox(-4.72, 2.20, fz - 3.0, 0.20, 4.08, 6.0, colCream, { groundY: SIDEWALK_H });
    mbS.addBox(4.72, 2.20, fz - 3.0, 0.20, 4.08, 6.0, colCream, { groundY: SIDEWALK_H });
    mbW.addBox(0.0, 2.20, fz - 5.92, 9.6, 4.08, 0.20, colParota, { groundY: SIDEWALK_H });
    mbW.addBox(0.0, 4.24, fz - 3.0, 9.6, 0.20, 6.0, colParotaLt, { groundY: 4.0 });

    // Coffered ceiling beams
    for (let cz = fz - 1.2; cz >= fz - 5.0; cz -= 1.8) {
      mbW.addBox(0.0, 4.06, cz, 9.4, 0.16, 0.22, colParota, { groundY: 3.9 });
    }
    // Concierge desk on West & bench on East — leaving central 3.4m walkway completely clear
    mbS.addCylinder(-3.2, SIDEWALK_H, fz - 3.1, 0.85, 0.85, 1.02, 16, colAmber, { flutes: 10, groundY: SIDEWALK_H });
    mbW.addCylinder(-3.2, SIDEWALK_H + 1.02, fz - 3.1, 0.96, 0.96, 0.08, 16, colParota, { groundY: 1.1 });
    mbW.addBox(3.4, SIDEWALK_H + 0.36, fz - 3.0, 0.82, 0.44, 2.6, colBrick, { groundY: SIDEWALK_H });
    mbS.addCylinder(2.4, SIDEWALK_H, fz - 3.0, 0.48, 0.44, 0.36, 14, colIvory, { groundY: SIDEWALK_H });

    // Rear courtyard/elevator doors & warm OLED cove
    for (const ex of [-1.4, 1.4]) {
      mbI.addBox(ex, 1.56, fz - 5.76, 1.38, 2.74, 0.12, colBronze, { groundY: SIDEWALK_H });
      mbI.addBox(ex, 1.54, fz - 5.68, 1.10, 2.54, 0.06, colIronDark, { groundY: SIDEWALK_H });
    }
    mbO.addBox(0.0, 3.30, fz - 5.76, 4.8, 0.07, 0.07, colTactile, { groundY: 3.0, aoStrength: 0.02 });

    // Twin warm amber halo chandeliers inside foyer
    for (const cz of [fz - 1.8, fz - 4.2]) {
      mbI.addCylinder(0.0, 3.45, cz, 0.024, 0.024, 0.62, 8, colBronze, { groundY: 3.2 });
      mbO.addRing(0.0, 3.38, cz, 0.62, 0.72, 0.06, 22, colTactile, { groundY: 3.2, aoStrength: 0.02 });
      mbO.addRing(0.0, 3.18, cz, 0.32, 0.40, 0.05, 18, colTactileDeep, { groundY: 3.0, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Shared helper to build an articulated Colonia Americana balcony
  function addBalcony(poolStone, poolIron, poolGlass, poolWood, bx, by, bz, nx, nz) {
    const yaw = Math.atan2(nx, nz);
    const mbS = poolStone.get(256);
    const mbG = poolGlass.get(128);
    const mbI = poolIron.get(1000);
    const mbW = poolWood.get(128);

    // Recessed window / french door frame
    mbG.addBox(bx + nx * 0.05, by + 1.12, bz + nz * 0.05, 1.75, 2.08, 0.08, colAmber, { yaw, groundY: by });
    mbI.addBox(bx + nx * 0.09, by + 1.12, bz + nz * 0.09, 0.06, 2.08, 0.10, colIronDark, { yaw, groundY: by });
    // Stone sill hood molding
    mbS.addBox(bx + nx * 0.14, by + 2.28, bz + nz * 0.14, 2.05, 0.18, 0.28, colIvory, { yaw, groundY: by + 2.0 });
    // Projecting stone balcony slab
    mbS.addBox(bx + nx * 0.48, by + 0.08, bz + nz * 0.48, 2.35, 0.16, 0.94, colCream, { yaw, groundY: by });
    // Corbel brackets under slab
    for (const sx of [-0.9, 0.9]) {
      mbS.addBox(bx + nx * 0.36 + nz * sx, by - 0.14, bz + nz * 0.36 - nx * sx, 0.20, 0.28, 0.66, colOchre, { yaw, groundY: by - 0.3 });
    }
    // Wrought-iron guardrail tube + balusters
    const lx0 = bx + nx * 0.08 - nz * 1.10;
    const lz0 = bz + nz * 0.08 + nx * 1.10;
    const lx1 = bx + nx * 0.90 - nz * 1.10;
    const lz1 = bz + nz * 0.90 + nx * 1.10;
    const rx1 = bx + nx * 0.90 + nz * 1.10;
    const rz1 = bz + nz * 0.90 - nx * 1.10;
    const rx0 = bx + nx * 0.08 + nz * 1.10;
    const rz0 = bz + nz * 0.08 - nx * 1.10;
    mbI.addTube([[lx0, by + 1.02, lz0], [lx1, by + 1.02, lz1], [rx1, by + 1.02, rz1], [rx0, by + 1.02, rz0]], 0.024, 6, colIronDark, { groundY: by });
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      mbI.addCylinder(lx1 + (rx1 - lx1) * t, by + 0.16, lz1 + (rz1 - lz1) * t, 0.015, 0.015, 0.86, 5, colIronDark, {
        groundY: by,
        capTop: false,
        capBottom: false,
      });
    }
    // Parota wood shutters flanking the window
    for (const sx of [-1.05, 1.05]) {
      mbW.addBox(bx + nx * 0.12 + nz * sx, by + 1.12, bz + nz * 0.12 - nx * sx, 0.28, 2.02, 0.08, colParota, { yaw, groundY: by });
    }
  }

  function addStorefrontBay(poolGlass, poolStone, poolWood, poolIron, wx, wz, nx, nz, isPorton = false) {
    const yaw = Math.atan2(nx, nz);
    if (isPorton) {
      poolWood.get(300).addBox(wx + nx * 0.08, 1.56, wz + nz * 0.08, 3.6, 2.75, 0.14, colParota, { yaw, groundY: SIDEWALK_H });
      poolStone.get(200).addBox(wx + nx * 0.16, 3.04, wz + nz * 0.16, 4.0, 0.24, 0.34, colCream, { yaw, groundY: 2.8 });
    } else {
      poolGlass.get(150).addBox(wx + nx * 0.06, 1.82, wz + nz * 0.06, 2.35, 2.65, 0.08, colAmber, { yaw, groundY: SIDEWALK_H });
      poolStone.get(150).addBox(wx + nx * 0.12, 0.38, wz + nz * 0.12, 2.55, 0.40, 0.26, colOchre, { yaw, groundY: SIDEWALK_H });
      poolIron.get(200).addBox(wx + nx * 0.42, 3.24, wz + nz * 0.42, 2.62, 0.10, 0.82, colIronDark, { yaw, groundY: 3.0 });
    }
  }

  function buildBlockVolumes(groupName, vols, frontSignZ, isNorthBlock) {
    const grp = scene.createMeshGroup(groupName);
    const poolWall = createPrimPool(grp, matStucco, `${groupName}_walls`);
    const poolStone = createPrimPool(grp, matConcrete, `${groupName}_trim`);
    const poolWood = createPrimPool(grp, matTerraWood, `${groupName}_wood`);
    const poolIron = createPrimPool(grp, matIron, `${groupName}_iron`);
    const poolGlass = createPrimPool(grp, matWarmGlass, `${groupName}_glass`);

    for (const v of vols) {
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;
      const zFront = frontSignZ > 0 ? v.z1 : v.z0;
      const zRear = frontSignZ > 0 ? v.z0 : v.z1;

      const mbW = poolWall.get(1600);
      const mbS = poolStone.get(2400);

      // Core wall shell: split N3 front wall cleanly around entrance_main opening!
      if (isNorthBlock && v.id === "N3") {
        // Left bay: X in [-6.0, -1.70]
        const lw = -ENTRANCE_HALF_W - v.x0;
        mbW.addBox(v.x0 + lw * 0.5, SIDEWALK_H + v.h * 0.5, zFront - 0.18, lw, v.h, 0.36, v.wall, { groundY: SIDEWALK_H });
        // Right bay: X in [+1.70, +6.0]
        const rw = v.x1 - ENTRANCE_HALF_W;
        mbW.addBox(ENTRANCE_HALF_W + rw * 0.5, SIDEWALK_H + v.h * 0.5, zFront - 0.18, rw, v.h, 0.36, v.wall, { groundY: SIDEWALK_H });
        // Upper lintel wall strictly ABOVE ENTRANCE_TOP_Y (3.96m)
        const upperH = (SIDEWALK_H + v.h) - ENTRANCE_TOP_Y;
        mbW.addBox(0.0, ENTRANCE_TOP_Y + upperH * 0.5, zFront - 0.18, ENTRANCE_HALF_W * 2.0, upperH, 0.36, v.wall, { groundY: ENTRANCE_TOP_Y });
        // Rear wall + side walls leaving vestibule interior hollow!
        mbW.addBox(cx, SIDEWALK_H + v.h * 0.5, zRear + 0.18, w, v.h, 0.36, shadeColor(v.wall, 0.94), { groundY: SIDEWALK_H });
        mbW.addBox(v.x0 + 0.18, SIDEWALK_H + v.h * 0.5, cz, 0.36, v.h, d, v.wall, { groundY: SIDEWALK_H });
        mbW.addBox(v.x1 - 0.18, SIDEWALK_H + v.h * 0.5, cz, 0.36, v.h, d, v.wall, { groundY: SIDEWALK_H });
        // Solid upper mass behind vestibule (Z in [-40.5, -16.5])
        mbW.addBox(cx, SIDEWALK_H + v.h * 0.5, -28.5, w - 0.4, v.h, 24.0, v.wall, { groundY: SIDEWALK_H });
      } else {
        mbW.addBox(cx, SIDEWALK_H + v.h * 0.5, cz, w, v.h, d, v.wall, { groundY: SIDEWALK_H });
      }

      // Base stone dado plinth (split around entrance_main for N3)
      if (isNorthBlock && v.id === "N3") {
        mbS.addBox(-3.85, SIDEWALK_H + 0.42, zFront + 0.04, 4.3, 0.84, 0.16, colOchre, { groundY: SIDEWALK_H });
        mbS.addBox(3.85, SIDEWALK_H + 0.42, zFront + 0.04, 4.3, 0.84, 0.16, colOchre, { groundY: SIDEWALK_H });
      } else {
        mbS.addBox(cx, SIDEWALK_H + 0.42, zFront + frontSignZ * 0.04, w + 0.08, 0.84, 0.16, colOchre, { groundY: SIDEWALK_H });
      }

      // Floor stringcourses (never cross entrance_main opening)
      for (let f = 1; f <= v.floors; f++) {
        const fy = SIDEWALK_H + f * (v.h / v.floors);
        if (isNorthBlock && v.id === "N3" && fy < ENTRANCE_TOP_Y + 0.25) {
          mbS.addBox(-3.85, fy, zFront + 0.08, 4.35, 0.22, 0.26, v.trim, { groundY: fy - 0.2 });
          mbS.addBox(3.85, fy, zFront + 0.08, 4.35, 0.22, 0.26, v.trim, { groundY: fy - 0.2 });
        } else {
          mbS.addBox(cx, fy, zFront + frontSignZ * 0.08, w + 0.12, 0.22, 0.26, v.trim, { groundY: fy - 0.2 });
        }
        mbS.addBox(cx, fy, zRear - frontSignZ * 0.08, w + 0.12, 0.22, 0.24, v.trim, { groundY: fy - 0.2 });
      }

      // Sculpted roofline cornice wrapping perimeter
      mbS.addCorniceProfile(cx, SIDEWALK_H + v.h - 0.40, cz, 0, 0.42, null, v.trim, {
        wrapRect: [w + 0.14, d + 0.14],
        height: 0.42,
        groundY: v.h,
      });

      // Decorative colonnade pilasters on street-facing facade
      const bays = Math.max(2, Math.floor(w / 4.2));
      const bayW = w / bays;
      for (let b = 0; b <= bays; b++) {
        const px = v.x0 + b * bayW;
        if (isNorthBlock && v.id === "N3" && Math.abs(px) < 2.2) continue;
        mbS.addBox(px, SIDEWALK_H + v.h * 0.5, zFront + frontSignZ * 0.10, 0.34, v.h, 0.22, shadeColor(v.trim, 0.96), {
          groundY: SIDEWALK_H,
        });
      }

      // Ground-floor storefronts / portones & upper balconies
      for (let b = 0; b < bays; b++) {
        const bx = v.x0 + (b + 0.5) * bayW;
        const skipEntrance = isNorthBlock && v.id === "N3" && Math.abs(bx) < 2.5;
        if (!skipEntrance) {
          const isPorton = Math.abs(bx - (-23.0)) < 2.0 || Math.abs(bx - 12.0) < 2.0;
          addStorefrontBay(poolGlass, poolStone, poolWood, poolIron, bx, zFront, 0, frontSignZ, isPorton);
        }
        addStorefrontBay(poolGlass, poolStone, poolWood, poolIron, bx, zRear, 0, -frontSignZ, false);

        for (let f = 1; f < v.floors; f++) {
          const fy = SIDEWALK_H + f * (v.h / v.floors);
          if (isNorthBlock && v.id === "N3" && Math.abs(bx) < 2.4 && fy < ENTRANCE_TOP_Y + 0.9) continue;
          addBalcony(poolStone, poolIron, poolGlass, poolWood, bx, fy, zFront, 0, frontSignZ);
          addBalcony(poolStone, poolIron, poolGlass, poolWood, bx, fy, zRear, 0, -frontSignZ);
        }
      }

      // Subtle architectural arcade along the Calle Robles Gil corner facade (N4 & S4 East faces)
      if (v.x1 === 18.0) {
        poolStone.get(2200).addArcadeRow(18.22, SIDEWALK_H, cz, 4, 4.2, 3.8, 0.52, 0.52, v.trim, {
          yaw: Math.PI * 0.5,
          segs: 10,
          groundY: SIDEWALK_H,
        });
        for (const bz of [-8.0, 0.0, 8.0]) {
          for (let f = 1; f < v.floors; f++) {
            addBalcony(poolStone, poolIron, poolGlass, poolWood, 18.0, SIDEWALK_H + f * (v.h / v.floors), cz + bz, 1, 0);
          }
        }
      }
      // West side facades (N1 & S1)
      if (v.x0 === -30.0) {
        for (const bz of [-8.0, 0.0, 8.0]) {
          addStorefrontBay(poolGlass, poolStone, poolWood, poolIron, -30.0, cz + bz, -1, 0, false);
          for (let f = 1; f < v.floors; f++) {
            addBalcony(poolStone, poolIron, poolGlass, poolWood, -30.0, SIDEWALK_H + f * (v.h / v.floors), cz + bz, -1, 0);
          }
        }
      }
    }

    nodeMap.set(groupName, scene.addNode({ name: groupName, mesh: grp.index }));
  }

  // 6. North_Facade_Block_Stepped (+Z facing Calle Libertad, split around entrance_main!)
  buildBlockVolumes("North_Facade_Block_Stepped", northVols, 1, true);

  // 7. South_Facade_Block_Stepped (-Z facing Calle Libertad)
  buildBlockVolumes("South_Facade_Block_Stepped", southVols, -1, false);

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  //    Waterproofed azoteas, parapets, barrel-tile accents, skylights, solar heaters, tinacos & HVAC
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerraWood, "azotea_decks_tiles");
    const poolPar = createPrimPool(grp, matStucco, "azotea_parapets");
    const poolStone = createPrimPool(grp, matConcrete, "azotea_copings_tinacos");
    const poolMetal = createPrimPool(grp, matIron, "azotea_hvac_solar");
    const poolGlass = createPrimPool(grp, matWarmGlass, "azotea_skylights");

    const allVols = [...northVols, ...southVols];
    for (let i = 0; i < allVols.length; i++) {
      const v = allVols[i];
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;
      const ry = SIDEWALK_H + v.h;
      const ph = 0.96;

      // Elastomeric white or terracotta roof slab
      poolDeck.get(128).addBox(cx, ry + 0.04, cz, w - 0.5, 0.08, d - 0.5, i % 2 === 0 ? colIvory : colTerraTile, {
        groundY: ry,
      });

      // Perimeter parapet walls & stone copings
      const mbP = poolPar.get(600);
      const mbS = poolStone.get(1000);
      mbP.addBox(cx, ry + ph * 0.5, v.z0 + 0.16, w, ph, 0.30, v.wall, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, v.z1 - 0.16, w, ph, 0.30, v.wall, { groundY: ry });
      mbP.addBox(v.x0 + 0.16, ry + ph * 0.5, cz, 0.30, ph, d, v.wall, { groundY: ry });
      mbP.addBox(v.x1 - 0.16, ry + ph * 0.5, cz, 0.30, ph, d, v.wall, { groundY: ry });

      mbS.addBox(cx, ry + ph + 0.05, v.z0 + 0.16, w + 0.08, 0.10, 0.40, colCream, { groundY: ry + ph });
      mbS.addBox(cx, ry + ph + 0.05, v.z1 - 0.16, w + 0.08, 0.10, 0.40, colCream, { groundY: ry + ph });

      // Classic pitched terracotta barrel-tile accent pavilion on selected volumes
      if (v.pitched) {
        poolDeck.get(2500).addPitchedTileRoof(cx, ry + 0.10, cz - (cz < 0 ? 5.0 : -5.0), w * 0.65, 1.35, 7.6, colTerraTile, {
          tilePitch: 0.65,
          maxCourses: 12,
          groundY: ry,
        });
      }

      // Glass pyramid skylight
      mbS.addBox(cx, ry + 0.24, cz + 4.5, 2.6, 0.34, 2.6, colCream, { groundY: ry });
      poolGlass.get(400).addLathe(cx, ry + 0.40, cz + 4.5, [[1.65, 0], [0.95, 0.42], [0.0, 0.78]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.38,
      });

      // Solar thermal water heater + stand
      const mbM = poolMetal.get(1600);
      const sx = cx - w * 0.22;
      const sz = cz - 4.0;
      mbM.addBox(sx, ry + 0.55, sz, 2.2, 0.14, 1.5, colIronDark, { groundY: ry });
      mbM.addCylinder(sx - 1.0, ry + 0.92, sz - 0.5, 0.24, 0.24, 0.08, 12, colBronze, { groundY: ry });
      mbM.addBox(sx, ry + 0.98, sz + 0.3, 2.0, 0.10, 1.2, colCharcoal, { groundY: ry + 0.5 });

      // Tinaco water tank on raised steel frame
      const tx = cx + w * 0.24;
      const tz = cz - 4.0;
      mbM.addBox(tx, ry + 0.30, tz, 1.15, 0.52, 1.15, colIronDark, { groundY: ry });
      mbS.addLathe(tx, ry + 0.56, tz, [[0.48, 0], [0.54, 0.38], [0.48, 0.72], [0.54, 0.98], [0.18, 1.24], [0.0, 1.30]], 14, i % 2 === 0 ? colCurb : colCream, {
        groundY: ry + 0.5,
      });

      // Screened HVAC unit
      mbM.addBox(cx + w * 0.18, ry + 0.50, cz + 6.5, 1.7, 0.88, 1.2, colIvory, { groundY: ry });
      mbM.addRing(cx + w * 0.18, ry + 0.95, cz + 6.5, 0.20, 0.40, 0.05, 12, colIronDark, { groundY: ry + 0.9 });
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  //    Heritage iron streetlamps, corner bollards, street signs & benches
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIron, "streetlamps_iron");
    const poolGlow = createPrimPool(grp, matWarmOled, "streetlamps_oled");
    const poolWood = createPrimPool(grp, matTerraWood, "sidewalk_benches");

    // Streetlamp standards lining Libertad (north & south) and Robles Gil
    const lamps = [
      [-28.0, -6.95, 1], [-18.0, -6.95, 1], [-5.2, -6.95, 1], [5.2, -6.95, 1], [18.5, -6.95, 1],
      [-28.0, 6.95, -1], [-18.0, 6.95, -1], [-6.5, 6.95, -1], [6.5, 6.95, -1], [18.5, 6.95, -1],
      [21.0, -18.0, 0], [21.0, -34.0, 0], [21.0, 18.0, 0], [21.0, 34.0, 0],
      [31.0, -14.0, 0], [31.0, 14.0, 0],
    ];

    for (const [lx, lz, armDirZ] of lamps) {
      const mbI = poolIron.get(1200);
      const mbG = poolGlow.get(400);
      mbI.addLathe(lx, SIDEWALK_H, lz, [[0.20, 0], [0.18, 0.25], [0.11, 0.55], [0.08, 4.15]], 12, colIronDark, {
        groundY: SIDEWALK_H,
      });
      const tipX = armDirZ === 0 ? (lx < 26 ? lx + 0.85 : lx - 0.85) : lx;
      const tipZ = lz + armDirZ * 0.85;
      mbI.addTube([[lx, SIDEWALK_H + 4.1, lz], [(lx + tipX) * 0.5, SIDEWALK_H + 4.55, (lz + tipZ) * 0.5], [tipX, SIDEWALK_H + 4.4, tipZ]], 0.03, 8, colBronze, {
        groundY: 4.0,
      });
      mbG.addLathe(tipX, SIDEWALK_H + 4.02, tipZ, [[0.0, 0.0], [0.15, 0.12], [0.19, 0.26], [0.10, 0.36], [0.0, 0.38]], 12, colTactile, {
        groundY: 4.0,
        aoStrength: 0.03,
      });
    }

    // Pedestrian corner bollards protecting ADA ramps
    const bollards = [
      [19.2, -7.2], [20.4, -8.8], [19.2, 7.2], [20.4, 8.8],
      [31.8, -8.8], [32.8, -7.2], [31.8, 8.8], [32.8, 7.2],
      [-31.2, -7.2], [-31.2, 7.2],
    ];
    for (const [bx, bz] of bollards) {
      poolIron.get(300).addCylinder(bx, SIDEWALK_H, bz, 0.09, 0.08, 0.82, 10, colIronDark, { groundY: SIDEWALK_H });
      poolGlow.get(150).addCylinder(bx, SIDEWALK_H + 0.72, bz, 0.083, 0.083, 0.07, 10, colTactile, { groundY: SIDEWALK_H + 0.6, aoStrength: 0.04 });
    }

    // Heritage street name signpost at Calle Libertad & Robles Gil corner
    const mbS = poolIron.get(600);
    const mbSG = poolGlow.get(300);
    mbS.addCylinder(20.6, SIDEWALK_H, -9.8, 0.055, 0.055, 3.1, 10, colIronDark, { groundY: SIDEWALK_H });
    mbS.addBox(20.6, SIDEWALK_H + 2.85, -9.8, 1.05, 0.22, 0.05, colIronDark, { groundY: 2.8 });
    mbSG.addBox(20.6, SIDEWALK_H + 2.85, -9.76, 0.96, 0.14, 0.02, colTactile, { groundY: 2.8, aoStrength: 0.02 });
    mbS.addBox(20.6, SIDEWALK_H + 2.58, -9.8, 0.05, 0.22, 1.05, colIronDark, { groundY: 2.5 });
    mbSG.addBox(20.64, SIDEWALK_H + 2.58, -9.8, 0.02, 0.14, 0.96, colTactile, { groundY: 2.5, aoStrength: 0.02 });

    // Sidewalk parota benches along Libertad (clear of entrance_main X=0!)
    for (const [bx, bz] of [[-11.0, -7.8], [10.0, -7.8], [-10.0, 7.8], [10.0, 7.8]]) {
      poolWood.get(200).addBox(bx, SIDEWALK_H + 0.44, bz, 1.9, 0.08, 0.52, colParotaLt, { groundY: SIDEWALK_H });
      poolIron.get(200).addBox(bx - 0.78, SIDEWALK_H + 0.20, bz, 0.10, 0.40, 0.48, colIronDark, { groundY: SIDEWALK_H });
      poolIron.get(200).addBox(bx + 0.78, SIDEWALK_H + 0.20, bz, 0.10, 0.40, 0.48, colIronDark, { groundY: SIDEWALK_H });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // Assemble Root node with exact requiredParts + entrance_main (no duplicates!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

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
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: FACADE_Z_NORTH,
        widthM: 3.4,
        heightM: 3.8,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC120();
