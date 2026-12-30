#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C141
 * Valle Real Acceso Av Santa Margarita Poniente (Zapopan, Guadalajara)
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
const SHARD_ID = "C141";
const BUILDER_NAME = "build_C141.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Santa Margarita";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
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

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.36;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;

  const gridPts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuPrev];
      const pu1 = gridPts[iv * (nu + 1) + iuNext];
      const pv0 = gridPts[ivPrev * (nu + 1) + iu];
      const pv1 = gridPts[ivNext * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.26, 1.06));
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

function buildC141() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C141_Valle_Real_Av_Santa_Margarita_Poniente");

  // Warm Zero-Blue PBR Materials inspired by Valle Real / Santa Margarita Poniente
  const matAsphalt = scene.addMaterial("Asfalto_Santa_Margarita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Cantera_ValleReal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matFacade = scene.addMaterial("Fachadas_ValleReal_Stepped", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matWoodTerra = scene.addMaterial("Parota_Y_Teja_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.60,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Y_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.40, 0.32, 0.22, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Primavera_Jade", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Acentos_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.54, 0.12],
    doubleSided: true,
  });

  // Strictly Warm Zero-Blue Linear Palette (matching entry.paletteHexes)
  const colStoneLight = hexToLinear("#DCD6CC");
  const colWarmTaupe = hexToLinear("#A69B8D");
  const colCharcoal = hexToLinear("#524D47");
  const colAsphalt = hexToLinear("#36322E");
  const colOchre = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#437D54");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EAE3D7");
  const colTerracotta = hexToLinear("#B65C3A");
  const colParota = hexToLinear("#6B4226");
  const colParotaLight = hexToLinear("#94603C");
  const colIron = hexToLinear("#2A2623");
  const colBronze = hexToLinear("#9A6F40");
  const colPrimavera = hexToLinear("#EBA93A");
  const colTabachin = hexToLinear("#D95E26");

  // Exact Spatial Layout: 68.0m (X: -34..+34) x 18.0m (Y: 0..18) x 92.0m (Z: -46..+46)
  // Av. Santa Margarita carriageway: Z in [-8.0, +8.0], landscaped median Z in [-1.0, +1.0]
  // North block (Z: -42.0..-12.4) with banqueta apron Z: -45.6..-42.0 & -12.4..-8.0
  // South block (Z: +12.4..+42.0) with banqueta apron Z: +8.0..+12.4 & +42.0..+45.6
  // Open street-aligned entrance_main on +Z facade at (localX = 0.0, localZ = +42.0)
  // Clear opening: X in [-1.8, +1.8] (3.6m >= 2.8m) x Y in [0.16, 4.16] (4.0m >= 3.4m)
  // Hollow vestibule depth: Z in [+36.2, +42.0] (5.8m >= 4.8m)

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Roadway base at Y=0.000 + 0.16m banquetas & beveled curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "santa_margarita_asphalt");
    const poolWalk = createPrimPool(grp, matConcrete, "valle_real_banquetas_016m");
    const poolMed = createPrimPool(grp, matBotanical, "central_camellon_turf");
    const poolMark = createPrimPool(grp, matWarmOled, "road_lane_markings");

    // Continuous asphalt base slab resting strictly at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned Av. Santa Margarita carriageway strips (North & South of central median)
    for (const [z0, z1] of [[-8.0, -1.0], [1.0, 8.0]]) {
      addParametricPatch(
        poolRoad,
        80,
        10,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = z1 - v * (z1 - z0);
          const crown = 0.018 * Math.sin(v * Math.PI);
          return [x, 0.016 + crown, z];
        },
        (u, v) => ((Math.floor(u * 34) + Math.floor(v * 6)) % 2 === 0 ? colAsphalt : shadeColor(colCharcoal, 0.85)),
        { groundY: 0.0, uvScaleU: 34, uvScaleV: 3.5 }
      );
    }

    // Centerline dashed warm-amber lane markings on both carriageways
    const mbMk = poolMark.get(2000);
    for (let i = -7; i <= 7; i++) {
      const mx = i * 4.4;
      mbMk.addBox(mx, 0.036, -4.5, 2.0, 0.010, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      mbMk.addBox(mx, 0.036, 4.5, 2.0, 0.010, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }

    // Pedestrian crosswalk zebra stripes across Av. Santa Margarita at West & East ends
    const mbCw = poolWalk.get(3000);
    for (const cx of [-29.0, 0.0, 29.0]) {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 7; k++) {
          const cz = side * (1.7 + k * 0.92);
          mbCw.addBox(cx, 0.034, cz, 2.8, 0.012, 0.42, colIvory, { groundY: 0.0 });
        }
      }
    }

    // Landscaped Central Camellon Median (X: -26.5..+26.5, Z: -1.0..+1.0, Y: 0.16m curb)
    mbCw.addBox(0, 0.085, 0, 53.0, 0.155, 2.0, colWarmTaupe, { groundY: 0.0 });
    mbCw.addBox(0, 0.085, 0.94, 53.0, 0.162, 0.14, colCharcoal, { groundY: 0.0 });
    mbCw.addBox(0, 0.085, -0.94, 53.0, 0.162, 0.14, colCharcoal, { groundY: 0.0 });
    addParametricPatch(
      poolMed,
      40,
      4,
      (u, v) => [-26.0 + u * 52.0, 0.164 + 0.04 * Math.sin(v * Math.PI), -0.80 + v * 1.60],
      colJade,
      { groundY: 0.16, uvScaleU: 26, uvScaleV: 1 }
    );

    // Helper for raised 0.160m concrete sidewalk slab with beveled stone curb
    const addBanquetaPlate = (cx, cz, sx, sz, curbSides = []) => {
      const mb = poolWalk.get(512);
      mb.addBox(cx, 0.082, cz, sx, 0.156, sz, colStoneLight, { groundY: 0.0 });
      // Subtle expansion-joint grid stripes
      const cols = Math.max(2, Math.round(sx / 6));
      for (let c = 1; c < cols; c++) {
        const jx = cx - sx * 0.5 + (c * sx) / cols;
        mb.addBox(jx, 0.161, cz, 0.04, 0.004, sz - 0.12, colWarmTaupe, { groundY: 0.16 });
      }
      // Beveled curbs along street edges
      for (const side of curbSides) {
        if (side === "+Z") mb.addBox(cx, 0.084, cz + sz * 0.5 - 0.09, sx, 0.162, 0.18, colCharcoal, { groundY: 0.0 });
        if (side === "-Z") mb.addBox(cx, 0.084, cz - sz * 0.5 + 0.09, sx, 0.162, 0.18, colCharcoal, { groundY: 0.0 });
        if (side === "+X") mb.addBox(cx + sx * 0.5 - 0.09, 0.084, cz, 0.18, 0.162, sz, colCharcoal, { groundY: 0.0 });
        if (side === "-X") mb.addBox(cx - sx * 0.5 + 0.09, 0.084, cz, 0.18, 0.162, sz, colCharcoal, { groundY: 0.0 });
      }
    };

    // North Block Banquetas (surrounding North_Facade_Block_Stepped Z: -42.0..-12.4)
    addBanquetaPlate(0, -10.2, 65.6, 4.4, ["+Z", "+X", "-X"]); // Avenue-front sidewalk
    addBanquetaPlate(0, -43.8, 65.6, 3.6, ["-Z", "+X", "-X"]); // Rear sidewalk
    addBanquetaPlate(-31.6, -27.2, 2.4, 29.6, ["-X"]);
    addBanquetaPlate(31.6, -27.2, 2.4, 29.6, ["+X"]);

    // South Block Banquetas (surrounding South_Facade_Block_Stepped Z: +12.4..+42.0)
    addBanquetaPlate(0, 10.2, 65.6, 4.4, ["-Z", "+X", "-X"]); // Avenue-front sidewalk
    addBanquetaPlate(0, 43.8, 65.6, 3.6, ["+Z", "+X", "-X"]); // Front +Z sidewalk leading to entrance_main
    addBanquetaPlate(-31.6, 27.2, 2.4, 29.6, ["-X"]);
    addBanquetaPlate(31.6, 27.2, 2.4, 29.6, ["+X"]);

    // Paver pattern strips along both Av. Santa Margarita sidewalks for high-craft realism
    for (const sz of [-11.8, 11.8]) {
      addParametricPatch(
        poolWalk,
        64,
        4,
        (u, v) => [-31.0 + u * 62.0, 0.163 + 0.004 * ((Math.floor(u * 32) + Math.floor(v * 2)) % 2), sz - 0.5 + v * 1.0],
        (u, v) => ((Math.floor(u * 32) + Math.floor(v * 2)) % 2 === 0 ? colWarmTaupe : colIvory),
        { groundY: 0.16, uvScaleU: 31, uvScaleV: 1 }
      );
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (ADA Yellow/Amber Tactile Pads & Sloped Ramps at all corners & crosswalks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcrete, "ada_ramp_concrete");
    const poolTact = createPrimPool(grp, matWarmOled, "ada_tactile_domes");

    const addAdaRamp = (cx, cz, dirZ, dirX = 0) => {
      const mbC = poolConc.get(256);
      const mbT = poolTact.get(1600);
      // Sloped concrete ramp surface connecting Y=0.16m sidewalk to Y=0.02m street edge
      const w = 1.80;
      const d = 1.40;
      const yHigh = 0.162;
      const yLow = 0.020;
      if (dirZ !== 0) {
        const zHigh = cz - dirZ * (d * 0.5);
        const zLow = cz + dirZ * (d * 0.5);
        mbC.addFlatQuad(
          [cx - w * 0.5, yLow, zLow],
          [cx + w * 0.5, yLow, zLow],
          [cx + w * 0.5, yHigh, zHigh],
          [cx - w * 0.5, yHigh, zHigh],
          colIvory,
          { groundY: 0.0 }
        );
        // Yellow/amber tactile warning tile strip
        mbT.addBox(cx, 0.092, cz + dirZ * 0.25, 1.48, 0.022, 0.62, colAmber, { groundY: 0.0, aoStrength: 0.04 });
        for (let ix = -3; ix <= 3; ix++) {
          for (let iz = -1; iz <= 1; iz++) {
            mbT.addCylinder(cx + ix * 0.20, 0.104, cz + dirZ * 0.25 + iz * 0.18, 0.032, 0.020, 0.018, 8, colOrange, {
              groundY: 0.08,
              capBottom: false,
            });
          }
        }
      } else if (dirX !== 0) {
        mbT.addBox(cx, 0.100, cz, 0.62, 0.022, 1.48, colAmber, { groundY: 0.0, aoStrength: 0.04 });
        for (let ix = -1; ix <= 1; ix++) {
          for (let iz = -3; iz <= 3; iz++) {
            mbT.addCylinder(cx + ix * 0.18, 0.112, cz + iz * 0.20, 0.032, 0.020, 0.018, 8, colOrange, {
              groundY: 0.08,
              capBottom: false,
            });
          }
        }
      }
    };

    // Avenue crosswalk ramps (North & South sides)
    for (const rx of [-29.0, 0.0, 29.0]) {
      addAdaRamp(rx, -8.7, 1);
      addAdaRamp(rx, 8.7, -1);
    }
    // Outer corner ramps on North (-Z) and South (+Z) parcel edges
    for (const rx of [-29.0, 29.0]) {
      addAdaRamp(rx, -44.8, -1);
      addAdaRamp(rx, 44.8, 1);
    }
    // Entrance_main crosswalk ramp along +Z edge
    addAdaRamp(0.0, 44.8, 1);
    // Side street curb tactile strips
    addAdaRamp(-32.2, -10.2, 0, -1);
    addAdaRamp(32.2, -10.2, 0, 1);
    addAdaRamp(-32.2, 10.2, 0, -1);
    addAdaRamp(32.2, 10.2, 0, 1);

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (Cocheras cut into 0.16m curb with steel trench drains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcrete, "driveway_aprons_concrete");
    const poolGrate = createPrimPool(grp, matBronzeIron, "driveway_trench_grates");
    const poolWarn = createPrimPool(grp, matWarmOled, "driveway_curb_reflectors");

    const aprons = [
      { cx: -18.5, cz: -10.2, dirZ: 1 },
      { cx: 18.5, cz: -10.2, dirZ: 1 },
      { cx: -18.5, cz: 10.2, dirZ: -1 },
      { cx: 18.5, cz: 10.2, dirZ: -1 },
      { cx: -19.0, cz: -43.8, dirZ: -1 },
      { cx: 19.0, cz: 43.8, dirZ: 1 },
    ];

    for (const ap of aprons) {
      const mbC = poolConc.get(400);
      const mbG = poolGrate.get(1200);
      const mbW = poolWarn.get(200);
      const w = 4.6;
      const d = 2.6;
      // Sloped driveway apron slab
      const zStreet = ap.cz + ap.dirZ * 1.45;
      const zLot = ap.cz - ap.dirZ * 1.45;
      mbC.addFlatQuad(
        [ap.cx - w * 0.5, 0.022, zStreet],
        [ap.cx + w * 0.5, 0.022, zStreet],
        [ap.cx + w * 0.5, 0.164, zLot],
        [ap.cx - w * 0.5, 0.164, zLot],
        colWarmTaupe,
        { groundY: 0.0 }
      );
      // Flared side curb cheeks
      for (const sx of [-1, 1]) {
        mbC.addBox(ap.cx + sx * (w * 0.5 + 0.14), 0.10, ap.cz, 0.24, 0.16, d, colCharcoal, { groundY: 0.0 });
        mbW.addBox(ap.cx + sx * (w * 0.5 + 0.14), 0.185, zStreet - ap.dirZ * 0.15, 0.14, 0.03, 0.14, colOrange, {
          groundY: 0.16,
          aoStrength: 0.04,
        });
      }
      // Steel trench drain grate across apron throat
      const gz = ap.cz - ap.dirZ * 0.85;
      mbG.addBox(ap.cx, 0.148, gz, w - 0.10, 0.024, 0.34, colIron, { groundY: 0.12 });
      for (let s = -7; s <= 7; s++) {
        mbG.addBox(ap.cx + s * 0.28, 0.164, gz, 0.08, 0.016, 0.30, colBronze, { groundY: 0.14 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (Strictly inside sidewalks & central camellón!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolWell = createPrimPool(grp, matConcrete, "tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matBronzeIron, "tree_pit_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "primavera_jacaranda_canopies");

    const pits = [
      // North Av. Santa Margarita sidewalk (Z = -10.0)
      [-24.5, -10.0, 0.16], [-11.5, -10.0, 0.16], [-4.5, -10.0, 0.16], [4.5, -10.0, 0.16], [11.5, -10.0, 0.16], [24.5, -10.0, 0.16],
      // South Av. Santa Margarita sidewalk (Z = +10.0)
      [-24.5, 10.0, 0.16], [-11.5, 10.0, 0.16], [-4.5, 10.0, 0.16], [4.5, 10.0, 0.16], [11.5, 10.0, 0.16], [24.5, 10.0, 0.16],
      // Central Camellón median (Z = 0.0)
      [-20.0, 0.0, 0.16], [-10.0, 0.0, 0.16], [10.0, 0.0, 0.16], [20.0, 0.0, 0.16],
      // Outer +Z front sidewalk (strictly clear of entrance_main X = 0!)
      [-22.0, 43.6, 0.16], [-10.5, 43.6, 0.16], [10.5, 43.6, 0.16], [22.0, 43.6, 0.16],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [tx, tz, ty] = pits[i];
      const isMedian = Math.abs(tz) < 0.5;
      const isFrontEdge = tz > 40.0;
      const rOut = isMedian ? 0.72 : 0.94;
      const rIn = isMedian ? 0.52 : 0.68;

      poolWell.get(512).addRing(tx, ty, tz, rIn, rOut, 0.20, 16, colWarmTaupe, { groundY: ty });
      poolGrate.get(512).addRing(tx, ty + 0.01, tz, 0.24, rIn - 0.02, 0.02, 16, colIron, { groundY: ty });

      // Warm zero-blue palette canopies (Primavera gold, Jade foliage, warm Tabachín accent)
      const canopyCol = i % 4 === 0 ? colPrimavera : i % 4 === 2 ? colTabachin : i % 2 === 0 ? colJade : colFoliage;
      poolTrees.get(4000).addTreeCluster(
        tx,
        ty,
        tz,
        1,
        0.5,
        isMedian ? 6.8 + (i % 2) * 0.8 : isFrontEdge ? 5.6 + (i % 2) * 0.5 : 7.6 + (i % 3) * 0.9,
        colParota,
        canopyCol,
        {
          seed: 1410 + i * 37,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: ty,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // Helper to build a stepped 2-to-5-story authentic Valle Real block with optional +Z portal cutout
  const northVolumes = [
    { x0: -30.4, x1: -15.6, z0: -42.0, z1: -12.4, h: 10.6, floors: 3, col: colStoneLight, trim: colWarmTaupe, pitched: true },
    { x0: -15.6, x1: -0.6, z0: -42.0, z1: -12.4, h: 15.4, floors: 5, col: colIvory, trim: colCharcoal, pitched: false },
    { x0: -0.6, x1: 15.2, z0: -42.0, z1: -12.4, h: 13.4, floors: 4, col: colOchre, trim: colStoneLight, pitched: false },
    { x0: 15.2, x1: 30.4, z0: -42.0, z1: -12.4, h: 9.8, floors: 3, col: colWarmTaupe, trim: colIvory, pitched: true },
  ];

  const southVolumes = [
    { x0: -30.4, x1: -15.2, z0: 12.4, z1: 42.0, h: 11.2, floors: 3, col: colWarmTaupe, trim: colIvory, pitched: true },
    { x0: -15.2, x1: 0.0, z0: 12.4, z1: 42.0, h: 15.2, floors: 5, col: colStoneLight, trim: colCharcoal, pitched: false },
    { x0: 0.0, x1: 15.6, z0: 12.4, z1: 42.0, h: 15.6, floors: 5, col: colIvory, trim: colOchre, pitched: false },
    { x0: 15.6, x1: 30.4, z0: 12.4, z1: 42.0, h: 10.2, floors: 3, col: colTerracotta, trim: colStoneLight, pitched: true },
  ];

  function populateBlock(grp, volumes, aveFaceSide, hasMainEntranceCutout) {
    const poolWall = createPrimPool(grp, matFacade, "block_walls");
    const poolTrim = createPrimPool(grp, matConcrete, "block_stone_trim");
    const poolWood = createPrimPool(grp, matWoodTerra, "block_parota_fins");
    const poolIron = createPrimPool(grp, matBronzeIron, "block_wrought_iron_balconies");
    const poolGlass = createPrimPool(grp, matWarmGlass, "block_recessed_windows");
    const poolGlow = createPrimPool(grp, matWarmOled, "block_amber_coves");

    // Entrance cutout strictly on South block +Z face at Z = +42.0, X in [-1.85, +1.85], Y in [0.16, 4.18]
    const isPortalCut = (x, y) => hasMainEntranceCutout && Math.abs(x) <= 1.85 && y <= 4.18;

    const addBalcony = (bx, by, bz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const mbTr = poolTrim.get(180);
      const mbGl = poolGlass.get(120);
      const mbIr = poolIron.get(800);
      const mbOl = poolGlow.get(80);

      mbGl.addBox(bx + nx * 0.04, by + 1.12, bz + nz * 0.04, 1.92, 2.08, 0.08, colAmber, { yaw, groundY: by });
      mbIr.addBox(bx + nx * 0.07, by + 1.12, bz + nz * 0.07, 0.06, 2.08, 0.12, colIron, { yaw, groundY: by });
      mbTr.addBox(bx + nx * 0.46, by + 0.08, bz + nz * 0.46, 2.40, 0.16, 0.92, colStoneLight, { yaw, groundY: by });
      mbOl.addBox(bx + nx * 0.80, by - 0.01, bz + nz * 0.80, 1.96, 0.02, 0.05, colAmber, {
        yaw,
        groundY: by - 0.1,
        aoStrength: 0.03,
      });

      const rxL = bx + nx * 0.88 - nz * 1.12;
      const rzL = bz + nz * 0.88 + nx * 1.12;
      const rxR = bx + nx * 0.88 + nz * 1.12;
      const rzR = bz + nz * 0.88 - nx * 1.12;
      const bxL = bx + nx * 0.06 - nz * 1.12;
      const bzL = bz + nz * 0.06 + nx * 1.12;
      const bxR = bx + nx * 0.06 + nz * 1.12;
      const bzR = bz + nz * 0.06 - nx * 1.12;

      mbIr.addTube(
        [[bxL, by + 1.00, bzL], [rxL, by + 1.00, rzL], [rxR, by + 1.00, rzR], [bxR, by + 1.00, bzR]],
        0.024,
        6,
        colIron,
        { groundY: by }
      );
      for (let sp = -3; sp <= 3; sp++) {
        const t = (sp + 3) / 6;
        mbIr.addCylinder(rxL + (rxR - rxL) * t, by + 0.16, rzL + (rzR - rzL) * t, 0.015, 0.015, 0.84, 6, colBronze, {
          groundY: by,
          capTop: false,
          capBottom: false,
        });
      }
    };

    for (let vi = 0; vi < volumes.length; vi++) {
      const vol = volumes[vi];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const aveZ = aveFaceSide === "+Z" ? vol.z1 : vol.z0;
      const outerZ = aveFaceSide === "+Z" ? vol.z0 : vol.z1;
      const aveNz = aveFaceSide === "+Z" ? 1 : -1;
      const outerNz = -aveNz;

      // Avenue-facing facade wall (with crisp recessed shadow ribs)
      addParametricPatch(
        poolWall,
        Math.max(18, Math.round(w * 2)),
        Math.max(16, Math.round(vol.h * 1.4)),
        (u, v) => {
          const x = aveFaceSide === "+Z" ? vol.x0 + u * w : vol.x1 - u * w;
          const y = 0.16 + v * vol.h;
          return [x, y, aveZ + aveNz * 0.025 * Math.max(0, Math.sin(u * w * Math.PI * 1.6))];
        },
        (u, v) => (0.16 + v * vol.h < 1.1 ? colCharcoal : vol.col),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      // Outer facade wall (-Z on North block, +Z on South block with HOLLOW entrance_main opening!)
      const skipFn = (uMid, vMid) => {
        if (!hasMainEntranceCutout) return false;
        const x = outerNz > 0 ? vol.x0 + uMid * w : vol.x1 - uMid * w;
        const y = 0.16 + vMid * vol.h;
        return isPortalCut(x, y);
      };
      addParametricPatch(
        poolWall,
        Math.max(24, Math.round(w * 2.5)),
        Math.max(18, Math.round(vol.h * 1.6)),
        (u, v) => {
          const x = outerNz > 0 ? vol.x0 + u * w : vol.x1 - u * w;
          const y = 0.16 + v * vol.h;
          return [x, y, outerZ + outerNz * 0.022 * Math.max(0, Math.sin(u * w * Math.PI * 1.6))];
        },
        (u, v) => (0.16 + v * vol.h < 1.1 ? colCharcoal : shadeColor(vol.col, 0.96)),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5, skipCell: skipFn }
      );

      // East & West volume return walls
      const mbW = poolWall.get(300);
      mbW.addBox(vol.x0 + 0.12, 0.16 + vol.h * 0.5, cz, 0.24, vol.h, d, vol.col, { groundY: 0.16 });
      mbW.addBox(vol.x1 - 0.12, 0.16 + vol.h * 0.5, cz, 0.24, vol.h, d, vol.col, { groundY: 0.16 });

      // Floor slab stringcourses & classical cornice wrap
      const mbTr = poolTrim.get(1800);
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        mbTr.addBox(cx, fy, aveZ + aveNz * 0.12, w + 0.08, 0.20, 0.28, vol.trim, { groundY: 2.0 });
        mbTr.addBox(cx, fy, outerZ + outerNz * 0.12, w + 0.08, 0.20, 0.28, vol.trim, { groundY: 2.0 });
      }
      mbTr.addCorniceProfile(cx, 0.16 + vol.h - 0.36, cz, 0, 0.42, null, vol.trim, {
        wrapRect: [w + 0.10, d + 0.10],
        height: 0.38,
        groundY: vol.h,
      });

      // Ground-floor Guadalajara arcade (portales) along Av. Santa Margarita frontage
      const nBays = Math.max(3, Math.floor(w / 4.2));
      mbTr.addArcadeRow(cx, 0.16, aveZ + aveNz * 0.42, nBays, (w - 0.6) / nBays, 3.6, 0.55, 0.52, colStoneLight, {
        yaw: aveNz > 0 ? 0 : Math.PI,
        segs: 12,
        groundY: 0.16,
      });

      // Vertical Parota brise-soleil louvers on mid-tier volumes
      if (vol.floors >= 4) {
        const mbFn = poolWood.get(1800);
        for (let fx = vol.x0 + 1.2; fx <= vol.x1 - 1.2; fx += 0.92) {
          if (hasMainEntranceCutout && Math.abs(fx) < 2.8) continue;
          mbFn.addCylinder(fx, 4.0, aveZ + aveNz * 0.26, 0.055, 0.055, vol.h - 4.4, 6, colParotaLight, {
            groundY: 4.0,
            capTop: false,
            capBottom: false,
          });
        }
      }

      // Wrought-iron balconies on upper floors (both Avenue & Outer facades)
      const bayCols = 2;
      for (let b = 0; b < bayCols; b++) {
        const bx = vol.x0 + ((b + 0.5) * w) / bayCols;
        for (let f = 1; f < vol.floors; f++) {
          const fy = 0.16 + f * (vol.h / vol.floors);
          addBalcony(bx, fy, aveZ, 0, aveNz);
          if (!(hasMainEntranceCutout && Math.abs(bx) < 3.2 && fy < 5.0)) {
            addBalcony(bx, fy, outerZ, 0, outerNz);
          }
        }
      }

      // Side facade recessed windows on outermost East/West walls
      if (vi === 0 || vi === volumes.length - 1) {
        const sideX = vi === 0 ? vol.x0 : vol.x1;
        const sideNx = vi === 0 ? -1 : 1;
        for (let z = vol.z0 + 4.5; z <= vol.z1 - 4.5; z += 6.2) {
          for (let f = 1; f < vol.floors; f++) {
            addBalcony(sideX, 0.16 + f * (vol.h / vol.floors), z, sideNx, 0);
          }
        }
      }
    }
  }

  // =========================================================================
  // 5. North_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    populateBlock(grp, northVolumes, "+Z", false);
    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (with open +Z portal cutout at X=0, Z=+42.0 for entrance_main)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    populateBlock(grp, southVolumes, "-Z", true);
    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 7. entrance_main (True Open +Z Portal + 5.8m-Deep Furnished Walkable Vestibule at localX=0, localZ=+42.0)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "entrance_main_stone");
    const poolWood = createPrimPool(grp, matWoodTerra, "entrance_main_parota");
    const poolBronze = createPrimPool(grp, matBronzeIron, "entrance_main_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "entrance_main_glass");
    const poolGlow = createPrimPool(grp, matWarmOled, "entrance_main_lighting");

    const fz = 42.0;
    const mbSt = poolStone.get(4000);
    const mbWd = poolWood.get(3000);
    const mbBz = poolBronze.get(3500);
    const mbGl = poolGlass.get(1000);
    const mbOl = poolGlow.get(2500);

    // Threshold plate flush with 0.16m banqueta
    mbSt.addBox(0.0, 0.163, fz + 0.35, 4.40, 0.012, 1.10, colIvory, { groundY: 0.16 });

    // Sculpted flanking jambs & fluted pilasters (clear walkable aperture X in [-1.80, +1.80] = 3.60m!)
    for (const side of [-1, 1]) {
      const jx = side * 1.94;
      mbSt.addBox(jx, 2.26, fz - 0.10, 0.24, 4.20, 0.68, colStoneLight, { groundY: 0.16 });
      mbSt.addCylinder(side * 2.18, 0.16, fz + 0.28, 0.28, 0.25, 4.20, 20, colWarmTaupe, {
        flutes: 10,
        fluteDepth: 0.075,
        rings: 3,
        groundY: 0.16,
      });
      // Swung-open bronze & glass pivot doors parked flush against interior vestibule walls
      const dx = side * 1.72;
      mbGl.addBox(dx, 2.10, fz - 0.85, 0.05, 3.84, 1.50, colAmber, { groundY: 0.16 });
      mbBz.addBox(dx, 2.10, fz - 1.60, 0.07, 3.88, 0.07, colBronze, { groundY: 0.16 });
      mbBz.addCylinder(dx - side * 0.08, 1.18, fz - 1.32, 0.018, 0.018, 1.50, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered Marquee Canopy strictly above Y = 4.22m (clear height >= 4.0m!)
    mbBz.addBox(0.0, 4.38, fz + 0.90, 5.40, 0.30, 2.20, colIron, { groundY: 4.18 });
    mbWd.addBox(0.0, 4.58, fz + 0.90, 5.56, 0.12, 2.30, colParota, { groundY: 4.3 });
    for (let s = -10; s <= 10; s++) {
      mbWd.addBox(s * 0.25, 4.22, fz + 0.90, 0.10, 0.05, 2.00, colParotaLight, { groundY: 4.18 });
    }
    mbBz.addBox(0.0, 4.86, fz + 1.96, 3.80, 0.36, 0.10, colIron, { groundY: 4.6 });
    mbOl.addBox(0.0, 4.86, fz + 2.02, 3.50, 0.20, 0.03, colOrange, { groundY: 4.6, aoStrength: 0.02 });

    // Hollow 5.8m-Deep Walkable Vestibule (X: -4.8..+4.8, Z: +36.2..+42.0)
    addParametricPatch(
      poolStone,
      16,
      12,
      (u, v) => [-4.8 + u * 9.6, 0.162, 42.0 - v * 5.8],
      (u, v) => ((Math.floor(u * 8) + Math.floor(v * 6)) % 2 === 0 ? colIvory : colStoneLight),
      { groundY: 0.16, uvScaleU: 4.8, uvScaleV: 2.9 }
    );
    // Acoustic wave-ribbed parota ceiling (Y = 4.25..4.48m)
    addParametricPatch(
      poolWood,
      20,
      8,
      (u, v) => [-4.8 + u * 9.6, 4.30 + 0.16 * Math.sin(u * Math.PI * 7), 36.2 + v * 5.8],
      colParotaLight,
      { groundY: 4.1, uvScaleU: 5, uvScaleV: 3 }
    );
    // Vestibule perimeter walls (west, east, rear)
    mbSt.addBox(-4.72, 2.28, 39.1, 0.18, 4.24, 5.8, colStoneLight, { groundY: 0.16 });
    mbSt.addBox(4.72, 2.28, 39.1, 0.18, 4.24, 5.8, colStoneLight, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.28, 36.28, 9.6, 4.24, 0.18, colParota, { groundY: 0.16 });

    // Concierge desk on West & lounge bench on East (leaving central 3.6m corridor clear!)
    mbSt.addCylinder(-3.2, 0.16, 38.9, 0.88, 0.88, 1.04, 16, colWarmTaupe, { flutes: 10, fluteDepth: 0.06, groundY: 0.16 });
    mbWd.addCylinder(-3.2, 1.20, 38.9, 0.98, 0.98, 0.07, 16, colParota, { groundY: 1.1 });
    mbWd.addBox(3.4, 0.42, 39.0, 0.84, 0.48, 2.60, colTerracotta, { groundY: 0.16 });

    // Twin bronze elevator doors at rear wall Z = 36.42
    for (const ex of [-1.40, 1.40]) {
      mbBz.addBox(ex, 1.54, 36.42, 1.38, 2.72, 0.12, colBronze, { groundY: 0.16 });
      mbBz.addBox(ex, 1.52, 36.50, 1.12, 2.54, 0.05, colIron, { groundY: 0.16 });
    }
    mbOl.addBox(0.0, 3.22, 36.44, 4.60, 0.06, 0.06, colAmber, { groundY: 3.1, aoStrength: 0.02 });

    // Twin concentric amber halo chandeliers
    for (const cz of [37.8, 40.2]) {
      mbBz.addCylinder(0.0, 3.55, cz, 0.024, 0.024, 0.72, 8, colBronze, { groundY: 3.4 });
      mbOl.addRing(0.0, 3.50, cz, 0.62, 0.72, 0.06, 20, colAmber, { groundY: 3.4, aoStrength: 0.02 });
      mbOl.addRing(0.0, 3.34, cz, 0.32, 0.40, 0.05, 16, colOrange, { groundY: 3.2, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (Pitched barrel-tile & elastomeric white azoteas, solar heaters, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolRoof = createPrimPool(grp, matWoodTerra, "azoteas_terracotta_tiles");
    const poolConc = createPrimPool(grp, matConcrete, "azoteas_white_parapets");
    const poolMetal = createPrimPool(grp, matBronzeIron, "azoteas_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matWarmGlass, "azoteas_skylights");

    const allVols = [...northVolumes, ...southVolumes];
    for (let vi = 0; vi < allVols.length; vi++) {
      const vol = allVols[vi];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const ry = 0.16 + vol.h;

      // Elastomeric ivory waterproofed roof deck
      poolConc.get(120).addBox(cx, ry + 0.06, cz, w - 0.30, 0.12, d - 0.30, colIvory, { groundY: ry });

      // Perimeter parapets + travertine coping caps
      const ph = 0.90;
      const mbP = poolConc.get(600);
      mbP.addBox(cx, ry + ph * 0.5, vol.z1 - 0.16, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, vol.z0 + 0.16, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(vol.x0 + 0.16, ry + ph * 0.5, cz, 0.28, ph, d - 0.30, vol.col, { groundY: ry });
      mbP.addBox(vol.x1 - 0.16, ry + ph * 0.5, cz, 0.28, ph, d - 0.30, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph + 0.04, vol.z1 - 0.16, w + 0.08, 0.08, 0.38, colIvory, { groundY: ry });
      mbP.addBox(cx, ry + ph + 0.04, vol.z0 + 0.16, w + 0.08, 0.08, 0.38, colIvory, { groundY: ry });

      if (vol.pitched) {
        // Sculpted terracotta barrel-tile accent pavilion roof
        poolRoof.get(2200).addPitchedTileRoof(cx, ry + 0.12, cz, w - 2.6, 1.35, d - 12.0, colTerracotta, {
          ridgeAlong: "x",
          overhang: 0.35,
          tilePitch: 0.65,
          maxCourses: 18,
          groundY: ry,
        });
      } else {
        // Pyramid glass skylight
        mbP.addBox(cx, ry + 0.22, cz + 2.5, 3.4, 0.34, 3.6, colStoneLight, { groundY: ry });
        poolGlass.get(400).addLathe(cx, ry + 0.38, cz + 2.5, [[1.85, 0], [1.15, 0.45], [0.0, 0.85]], 4, colAmber, {
          phase: Math.PI * 0.25,
          groundY: ry + 0.36,
        });
      }

      // Warm zero-blue solar water heater rack
      const mbMt = poolMetal.get(1000);
      mbMt.addBox(cx - 2.6, ry + 0.46, cz - 7.0, 3.8, 0.08, 1.6, colBronze, { groundY: ry });
      mbMt.addCylinder(cx - 2.6, ry + 0.68, cz - 7.6, 0.22, 0.22, 0.45, 10, colIron, { groundY: ry + 0.5 });

      // Screened HVAC chiller enclosure
      mbMt.addBox(cx + 3.0, ry + 0.52, cz - 6.8, 2.2, 0.92, 1.4, colStoneLight, { groundY: ry });
      mbMt.addRing(cx + 3.0, ry + 0.98, cz - 6.8, 0.25, 0.48, 0.06, 14, colIron, { groundY: ry + 0.9 });

      // Cylindrical rooftop tinaco water tank
      mbMt.addBox(cx + 3.0, ry + 0.28, cz + 7.2, 1.25, 0.48, 1.25, colIron, { groundY: ry });
      mbP.addLathe(cx + 3.0, ry + 0.52, cz + 7.2, [[0.52, 0], [0.56, 0.42], [0.52, 0.78], [0.56, 1.05], [0.18, 1.32], [0.0, 1.38]], 14, colCharcoal, {
        groundY: ry + 0.5,
      });
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Warm-amber streetlamps, bollards, benches & Av. Santa Margarita totems)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matBronzeIron, "streetlamps_bollards_metal");
    const poolWood = createPrimPool(grp, matWoodTerra, "promenade_benches_parota");
    const poolGlow = createPrimPool(grp, matWarmOled, "streetlamps_signage_amber");

    const mbMt = poolMetal.get(8000);
    const mbWd = poolWood.get(2000);
    const mbOl = poolGlow.get(3000);

    // Dual-arm cast-bronze streetlamps along Central Camellón
    for (const lx of [-24.0, -14.0, -4.0, 4.0, 14.0, 24.0]) {
      mbMt.addLathe(lx, 0.16, 0.0, [[0.24, 0], [0.20, 0.28], [0.12, 0.60], [0.08, 5.2]], 12, colIron, { groundY: 0.16 });
      for (const sz of [-1, 1]) {
        mbMt.addTube([[lx, 5.22, 0.0], [lx, 5.65, sz * 0.75], [lx, 5.52, sz * 1.45]], 0.030, 8, colBronze, { groundY: 5.1 });
        mbOl.addLathe(lx, 5.18, sz * 1.45, [[0.0, 0], [0.16, 0.10], [0.20, 0.24], [0.10, 0.34], [0.0, 0.36]], 12, colAmber, {
          groundY: 5.0,
          aoStrength: 0.03,
        });
      }
    }

    // Pedestrian sidewalk lamps along North & South Av. Santa Margarita edges
    for (const lx of [-26.5, -14.5, 0.0, 14.5, 26.5]) {
      for (const sz of [-1, 1]) {
        const lz = sz * 8.6;
        mbMt.addLathe(lx, 0.16, lz, [[0.20, 0], [0.16, 0.22], [0.09, 0.45], [0.07, 4.0]], 10, colIron, { groundY: 0.16 });
        mbOl.addSphere(lx, 4.28, lz, 0.18, 0.22, 0.18, 8, 10, colAmber, { groundY: 4.0, aoStrength: 0.03 });
      }
    }

    // Safety bollards at crosswalk corners & entrance_main plaza
    const bollards = [
      [-28.0, -8.5], [-29.8, -8.5], [28.0, -8.5], [29.8, -8.5],
      [-28.0, 8.5], [-29.8, 8.5], [28.0, 8.5], [29.8, 8.5],
      [-3.4, 44.2], [-2.2, 44.2], [2.2, 44.2], [3.4, 44.2],
    ];
    for (const [bx, bz] of bollards) {
      mbMt.addCylinder(bx, 0.16, bz, 0.10, 0.09, 0.88, 10, colIron, { groundY: 0.16 });
      mbOl.addRing(bx, 0.88, bz, 0.088, 0.104, 0.06, 10, colOrange, { groundY: 0.8, aoStrength: 0.04 });
    }

    // Parota-slatted avenue benches
    for (const bx of [-21.5, -7.8, 7.8, 21.5]) {
      for (const sz of [-1, 1]) {
        const bz = sz * 11.4;
        mbWd.addBox(bx, 0.56, bz, 2.0, 0.09, 0.54, colParotaLight, { groundY: 0.16 });
        mbMt.addBox(bx - 0.82, 0.34, bz, 0.10, 0.34, 0.50, colIron, { groundY: 0.16 });
        mbMt.addBox(bx + 0.82, 0.34, bz, 0.10, 0.34, 0.50, colIron, { groundY: 0.16 });
      }
    }

    // Two Valle Real / Av. Santa Margarita illuminated wayfinding totems
    for (const [sx, sz] of [[-25.6, 0.0], [25.6, 0.0]]) {
      mbMt.addBox(sx, 1.85, sz, 0.42, 3.38, 1.15, colIron, { groundY: 0.16 });
      mbOl.addBox(sx, 2.35, sz + 0.59, 0.28, 1.45, 0.04, colOrange, { groundY: 1.6, aoStrength: 0.02 });
      mbOl.addBox(sx, 2.35, sz - 0.59, 0.28, 1.45, 0.04, colAmber, { groundY: 1.6, aoStrength: 0.02 });
      mbWd.addBox(sx, 3.58, sz, 0.52, 0.12, 1.25, colOchre, { groundY: 3.4 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Build exact root node hierarchy matching WORK_QUEUE.json requiredParts + entrance_main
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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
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
        localZ: 42.0,
        widthM: 3.6,
        heightM: 4.0,
        hollowDepthM: 5.8,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC141();
