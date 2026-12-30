#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C90
 * Camino Real Bloque Av Patria y Calle Naciones Unidas (Zapopan, Guadalajara)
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
const SHARD_ID = "C90";
const BUILDER_NAME = "build_C90.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Patria";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const arr = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? []);
  const entry = arr.find((s) => s && s.id === id);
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

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addBoxP(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  pool.get(24).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addCylP(pool, cx, y0, cz, rb, rt, h, segs, rgba, opts = {}) {
  const rings = Math.max(1, opts.rings ?? 1);
  const flutes = opts.flutes ?? 0;
  const nSeg = Math.max(3, flutes > 0 ? flutes * 2 : segs);
  const est = (rings + 1) * (nSeg + 1) + (nSeg + 2) * 2;
  pool.get(est).addCylinder(cx, y0, cz, rb, rt, h, segs, rgba, opts);
}

function addSphereP(pool, cx, cy, cz, rx, ry, rz, latSegs, lonSegs, rgba, opts = {}) {
  const est = (latSegs + 1) * (lonSegs + 1);
  pool.get(est).addSphere(cx, cy, cz, rx, ry, rz, latSegs, lonSegs, rgba, opts);
}

function addQuadP(pool, p0, p1, p2, p3, rgba, opts = {}) {
  pool.get(4).addFlatQuad(p0, p1, p2, p3, rgba, opts);
}

function addCorniceP(pool, x0, y0, z0, length, depth, profile2D, rgba, opts = {}) {
  const est = (profile2D ? profile2D.length : 8) * 10 + 16;
  pool.get(est).addCorniceProfile(x0, y0, z0, length, depth, profile2D, rgba, opts);
}

function addArchP(pool, cx, y0, cz, width, height, depth, thickness, segs, rgba, opts = {}) {
  const est = (segs + 1) * 16 + 48;
  pool.get(est).addArch(cx, y0, cz, width, height, depth, thickness, segs, rgba, opts);
}

function addTubeP(pool, points, radius, segs, rgba, opts = {}) {
  const est = points.length * (segs + 1) + 16;
  pool.get(est).addTube(points, radius, segs, rgba, opts);
}

function main() {
  const entry = loadQueueEntry(SHARD_ID);
  const scene = new GltfSceneBuilder(`GDL_${entry.id}_CaminoReal`);

  // Materials (Zero-Blue warm Guadalajara palette)
  const matAsphalt = scene.addMaterial("Asphalt_WarmCharcoal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.92,
  });
  const matConcrete = scene.addMaterial("Concrete_Banqueta_Matte", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStucco = scene.addMaterial("Stucco_WarmSand_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matTerracotta = scene.addMaterial("Terracotta_Brick_Tile", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matGlazing = scene.addMaterial("Glazing_WarmBronze", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.48,
    roughnessFactor: 0.22,
  });
  const matIron = scene.addMaterial("WroughtIron_Steel_Dark", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.36,
  });
  const matFoliage = scene.addMaterial("Foliage_Organic_Matte", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.90,
  });
  const matWarmGlow = scene.addMaterial("Luminaire_WarmAmber", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.30,
    emissiveFactor: [0.95, 0.56, 0.18],
  });

  // Color tokens (all warm / Zero-Blue OLED safe)
  const C = {
    asphalt: hexToLinear("#4A4845"),
    asphaltDark: hexToLinear("#3B3936"),
    lanePaint: hexToLinear("#E5DFD2"),
    laneAmber: hexToLinear("#D8914E"),
    concrete: hexToLinear("#CFC8BC"),
    concreteLight: hexToLinear("#DDD6C9"),
    curb: hexToLinear("#B8B0A2"),
    tactileYellow: hexToLinear("#E0A92E"),
    tactileRim: hexToLinear("#C49022"),
    soil: hexToLinear("#5A4332"),
    cream: hexToLinear("#E8DEC8"),
    sand: hexToLinear("#D6C5AA"),
    offWhite: hexToLinear("#F2EFE9"),
    terracotta: hexToLinear("#B86B43"),
    terracottaDark: hexToLinear("#8F4E2E"),
    cantera: hexToLinear("#D4C2A6"),
    canteraTrim: hexToLinear("#C4AE8E"),
    bronzeGlass: hexToLinear("#453E35"),
    bronzeDark: hexToLinear("#322C25"),
    iron: hexToLinear("#2C2926"),
    steel: hexToLinear("#66615B"),
    timber: hexToLinear("#7E5032"),
    bark: hexToLinear("#56402E"),
    leafGreen: hexToLinear("#2D6A4F"),
    leafWarm: hexToLinear("#437D54"),
    jacaranda: hexToLinear("#8D5F82"),
    jacarandaLight: hexToLinear("#A47699"),
    primavera: hexToLinear("#E3B23C"),
    primaveraLight: hexToLinear("#F0C758"),
    hvacBody: hexToLinear("#B5AEA2"),
    tinaco: hexToLinear("#3E3A36"),
    solarTube: hexToLinear("#48423B"),
    solarTank: hexToLinear("#E3DDD1"),
    amberGlow: hexToLinear("#FFB74D"),
    accentOrange: hexToLinear("#FF6B00"),
  };

  // Layout constants (68m X x 92m Z, Y=0.000 asphalt base, 0.16m raised sidewalks)
  const HALF_X = 34.0;
  const HALF_Z = 46.0;
  const SIDEWALK_Y = 0.16;
  const ROAD_TOP_Y = 0.02;

  // Inner street (Calle Naciones Unidas running E-W through center): Z in [-9, +9]
  // Outer streets: South (Av. Patria) Z in [+38, +46]; North Z in [-46, -38]
  // Sidewalk blocks:
  //   South block sidewalk: X in [-34, +34], Z in [+9, +38]
  //   North block sidewalk: X in [-34, +34], Z in [-38, -9]
  // Building footprints (inset from sidewalk curbs for wide pedestrian promenades):
  //   South block buildings: X in [-29, +29], Z in [+13.5, +32.0]  (main facade at Z=+32.0 facing +Z)
  //   North block buildings: X in [-29, +29], Z in [-32.0, -13.5]

  const ENT_W = 4.4;
  const ENT_H = 4.2;
  const ENT_Z = 32.0;
  const ENT_DEPTH = 6.4;

  // Required part mesh groups
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partGroups = new Map();
  for (const name of entry.requiredParts) {
    if (name === rootName) continue;
    partGroups.set(name, scene.createMeshGroup(name));
  }
  const entGroup = scene.createMeshGroup("entrance_main");

  // ------------------------------------------------------------------
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // ------------------------------------------------------------------
  {
    const g = partGroups.get("Sidewalk_Banqueta_016m_BeveledCurb");
    const asphaltPool = createPrimPool(g, matAsphalt, "asphalt", 46000);
    const concPool = createPrimPool(g, matConcrete, "banqueta", 46000);
    const paintPool = createPrimPool(g, matStucco, "road_paint", 46000);

    // Base roadbed slabs resting cleanly at Y = 0.000
    addBoxP(asphaltPool, 0, ROAD_TOP_Y * 0.5, 0, HALF_X * 2, ROAD_TOP_Y, 18.0, C.asphalt, { uvScale: 0.15, aoStrength: 0.18 });
    addBoxP(asphaltPool, 0, ROAD_TOP_Y * 0.5, 42.0, HALF_X * 2, ROAD_TOP_Y, 8.0, C.asphalt, { uvScale: 0.15, aoStrength: 0.18 });
    addBoxP(asphaltPool, 0, ROAD_TOP_Y * 0.5, -42.0, HALF_X * 2, ROAD_TOP_Y, 8.0, C.asphalt, { uvScale: 0.15, aoStrength: 0.18 });

    // Subtle aggregate wear strips on asphalt
    for (const rz of [-5.8, -2.0, 2.0, 5.8, 40.5, 43.8, -40.5, -43.8]) {
      addBoxP(asphaltPool, 0, ROAD_TOP_Y + 0.003, rz, HALF_X * 2 - 0.8, 0.006, 1.35, C.asphaltDark, { skipBottom: true, aoStrength: 0.10 });
    }

    // Center dashed lane markings (warm amber double center on central road, cream dashes on perimeter)
    for (let x = -31.5; x <= 31.5; x += 4.5) {
      addBoxP(paintPool, x, ROAD_TOP_Y + 0.008, -0.22, 2.4, 0.012, 0.14, C.laneAmber, { skipBottom: true, aoStrength: 0.05 });
      addBoxP(paintPool, x, ROAD_TOP_Y + 0.008, 0.22, 2.4, 0.012, 0.14, C.laneAmber, { skipBottom: true, aoStrength: 0.05 });
      addBoxP(paintPool, x, ROAD_TOP_Y + 0.008, 42.0, 2.1, 0.012, 0.12, C.lanePaint, { skipBottom: true, aoStrength: 0.05 });
      addBoxP(paintPool, x, ROAD_TOP_Y + 0.008, -42.0, 2.1, 0.012, 0.12, C.lanePaint, { skipBottom: true, aoStrength: 0.05 });
    }

    // Crosswalk zebra stripes near East & West ends of central street
    for (const cx of [-29.0, 29.0]) {
      for (let z = -7.8; z <= 7.8; z += 1.2) {
        addBoxP(paintPool, cx, ROAD_TOP_Y + 0.009, z, 2.8, 0.014, 0.56, C.lanePaint, { skipBottom: true, aoStrength: 0.05 });
      }
    }

    // Raised 0.16m concrete sidewalks (banquetas) for South block (Z in [9, 38]) and North block (Z in [-38, -9])
    const buildSidewalkBlock = (zMin, zMax) => {
      const zMid = (zMin + zMax) * 0.5;
      const dZ = zMax - zMin;
      // Main core slab (Y = 0.000 to 0.160)
      addBoxP(concPool, 0, SIDEWALK_Y * 0.5, zMid, HALF_X * 2, SIDEWALK_Y, dZ, C.concrete, { uvScale: 0.35, aoStrength: 0.22 });

      // Decorative scored concrete paving tile bands on top (Y = 0.160 to 0.172)
      const tileW = 2.0;
      const nX = Math.floor((HALF_X * 2 - 2.0) / tileW);
      const startX = -HALF_X + 1.0 + tileW * 0.5;
      for (let i = 0; i < nX; i++) {
        const tx = startX + i * tileW;
        const tone = (i % 2 === 0) ? C.concreteLight : C.concrete;
        addBoxP(concPool, tx, SIDEWALK_Y + 0.004, zMax - 1.5, tileW - 0.06, 0.008, 2.4, tone, { skipBottom: true, aoStrength: 0.08 });
        addBoxP(concPool, tx, SIDEWALK_Y + 0.004, zMin + 1.5, tileW - 0.06, 0.008, 2.4, tone, { skipBottom: true, aoStrength: 0.08 });
      }

      // Segmented beveled curb stones along Z = zMin and Z = zMax edges
      const curbSeg = 1.6;
      const curbCount = Math.floor((HALF_X * 2 - 0.4) / curbSeg);
      const curbStart = -HALF_X + 0.2 + curbSeg * 0.5;
      for (const edgeSign of [-1, 1]) {
        const edgeZ = edgeSign < 0 ? zMin : zMax;
        for (let i = 0; i < curbCount; i++) {
          const cx = curbStart + i * curbSeg;
          // Leave clean gaps at corner wheelchair ramps (|x| > 31.2)
          if (Math.abs(cx) > 31.2) continue;
          // Leave clean gap for South entrance_main curb cut feel? Keep curb intact in front of pedestrian plaza
          const inZ = edgeZ - edgeSign * 0.14;
          const outZ = edgeZ + edgeSign * 0.04;
          const col = (i % 3 === 0) ? shadeColor(C.curb, 0.94) : C.curb;
          // Vertical lower face + beveled chamfered lip
          addBoxP(concPool, cx, 0.065, inZ, curbSeg - 0.03, 0.13, 0.28, col, { aoStrength: 0.28 });
          addBoxP(concPool, cx, 0.15, inZ - edgeSign * 0.02, curbSeg - 0.03, 0.045, 0.24, shadeColor(col, 1.05), { aoStrength: 0.15 });
          // Bevel slope quad facing street
          const x0 = cx - (curbSeg - 0.03) * 0.5;
          const x1 = cx + (curbSeg - 0.03) * 0.5;
          const yLow = 0.02;
          const yHigh = 0.172;
          if (edgeSign > 0) {
            addQuadP(concPool, [x0, yLow, outZ], [x1, yLow, outZ], [x1, yHigh, inZ], [x0, yHigh, inZ], col, { aoStrength: 0.2 });
          } else {
            addQuadP(concPool, [x1, yLow, outZ], [x0, yLow, outZ], [x0, yHigh, inZ], [x1, yHigh, inZ], col, { aoStrength: 0.2 });
          }
        }
      }
    };

    buildSidewalkBlock(9.0, 38.0);
    buildSidewalkBlock(-38.0, -9.0);
  }

  // ------------------------------------------------------------------
  // 2. Wheelchair_Tactile_Corner_Ramps
  // ------------------------------------------------------------------
  {
    const g = partGroups.get("Wheelchair_Tactile_Corner_Ramps");
    const concPool = createPrimPool(g, matConcrete, "ramp_conc", 46000);
    const tacPool = createPrimPool(g, matStucco, "ramp_tactile", 46000);

    // 8 beveled corner curb ramps with yellow tactile dome grids
    const corners = [
      { x: -32.2, z: 9.0, dirZ: -1 },
      { x: 32.2, z: 9.0, dirZ: -1 },
      { x: -32.2, z: 38.0, dirZ: 1 },
      { x: 32.2, z: 38.0, dirZ: 1 },
      { x: -32.2, z: -9.0, dirZ: 1 },
      { x: 32.2, z: -9.0, dirZ: 1 },
      { x: -32.2, z: -38.0, dirZ: -1 },
      { x: 32.2, z: -38.0, dirZ: -1 },
    ];

    for (const cr of corners) {
      const w = 2.4;
      const d = 1.6;
      const zRoad = cr.z;
      const zTop = cr.z - cr.dirZ * d;
      const x0 = cr.x - w * 0.5;
      const x1 = cr.x + w * 0.5;

      // Sloped concrete ramp surface
      if (cr.dirZ > 0) {
        addQuadP(concPool, [x0, ROAD_TOP_Y + 0.012, zRoad], [x1, ROAD_TOP_Y + 0.012, zRoad], [x1, SIDEWALK_Y + 0.012, zTop], [x0, SIDEWALK_Y + 0.012, zTop], C.concreteLight, { aoStrength: 0.14 });
        // Flared side wings
        addQuadP(concPool, [x0 - 0.55, SIDEWALK_Y + 0.005, zRoad], [x0, ROAD_TOP_Y + 0.012, zRoad], [x0, SIDEWALK_Y + 0.012, zTop], [x0 - 0.55, SIDEWALK_Y + 0.005, zTop], C.curb, { aoStrength: 0.18 });
        addQuadP(concPool, [x1, ROAD_TOP_Y + 0.012, zRoad], [x1 + 0.55, SIDEWALK_Y + 0.005, zRoad], [x1 + 0.55, SIDEWALK_Y + 0.005, zTop], [x1, SIDEWALK_Y + 0.012, zTop], C.curb, { aoStrength: 0.18 });
      } else {
        addQuadP(concPool, [x1, ROAD_TOP_Y + 0.012, zRoad], [x0, ROAD_TOP_Y + 0.012, zRoad], [x0, SIDEWALK_Y + 0.012, zTop], [x1, SIDEWALK_Y + 0.012, zTop], C.concreteLight, { aoStrength: 0.14 });
        addQuadP(concPool, [x0, ROAD_TOP_Y + 0.012, zRoad], [x0 - 0.55, SIDEWALK_Y + 0.005, zRoad], [x0 - 0.55, SIDEWALK_Y + 0.005, zTop], [x0, SIDEWALK_Y + 0.012, zTop], C.curb, { aoStrength: 0.18 });
        addQuadP(concPool, [x1 + 0.55, SIDEWALK_Y + 0.005, zRoad], [x1, ROAD_TOP_Y + 0.012, zRoad], [x1, SIDEWALK_Y + 0.012, zTop], [x1 + 0.55, SIDEWALK_Y + 0.005, zTop], C.curb, { aoStrength: 0.18 });
      }

      // Yellow tactile warning pad at lower half of ramp
      const padZ = cr.z - cr.dirZ * 0.45;
      addBoxP(tacPool, cr.x, SIDEWALK_Y * 0.45, padZ, w - 0.24, 0.024, 0.68, C.tactileYellow, { aoStrength: 0.12 });
      // Dome stud matrix (6 x 12 raised truncated domes per ramp)
      for (let rz = 0; rz < 5; rz++) {
        for (let rx = 0; rx < 11; rx++) {
          const sx = cr.x - (w - 0.5) * 0.5 + rx * ((w - 0.5) / 10);
          const sz = padZ - 0.26 + rz * 0.13;
          addCylP(tacPool, sx, SIDEWALK_Y * 0.45 + 0.012, sz, 0.028, 0.018, 0.018, 6, C.tactileRim, { capBottom: false, aoStrength: 0.1 });
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 3. Recessed_Driveway_Aprons
  // ------------------------------------------------------------------
  {
    const g = partGroups.get("Recessed_Driveway_Aprons");
    const concPool = createPrimPool(g, matConcrete, "apron_conc", 46000);
    const ironPool = createPrimPool(g, matIron, "apron_drain", 46000);

    const aprons = [
      { x: -18.0, z: 38.0, dirZ: 1, w: 4.8 },
      { x: 18.0, z: 38.0, dirZ: 1, w: 4.8 },
      { x: -18.0, z: -38.0, dirZ: -1, w: 4.8 },
      { x: 18.0, z: -38.0, dirZ: -1, w: 4.8 },
    ];

    for (const ap of aprons) {
      const d = 2.6;
      const zOut = ap.z;
      const zIn = ap.z - ap.dirZ * d;
      const x0 = ap.x - ap.w * 0.5;
      const x1 = ap.x + ap.w * 0.5;

      // Recessed sloped concrete apron pad
      if (ap.dirZ > 0) {
        addQuadP(concPool, [x0, ROAD_TOP_Y + 0.015, zOut], [x1, ROAD_TOP_Y + 0.015, zOut], [x1, SIDEWALK_Y + 0.016, zIn], [x0, SIDEWALK_Y + 0.016, zIn], C.curb, { aoStrength: 0.18 });
      } else {
        addQuadP(concPool, [x1, ROAD_TOP_Y + 0.015, zOut], [x0, ROAD_TOP_Y + 0.015, zOut], [x0, SIDEWALK_Y + 0.016, zIn], [x1, SIDEWALK_Y + 0.016, zIn], C.curb, { aoStrength: 0.18 });
      }

      // Low sloped curb cheek returns
      for (const s of [-1, 1]) {
        const bx = ap.x + s * (ap.w * 0.5 + 0.12);
        addBoxP(concPool, bx, SIDEWALK_Y * 0.5 + 0.01, (zOut + zIn) * 0.5, 0.24, SIDEWALK_Y, d, shadeColor(C.curb, 0.9), { aoStrength: 0.22 });
      }

      // Grooved traction ribs along the apron
      for (let i = -2; i <= 2; i++) {
        const rz = ap.z - ap.dirZ * (0.55 + (i + 2) * 0.40);
        const h = ROAD_TOP_Y + 0.02 + ((i + 2) / 4) * (SIDEWALK_Y - ROAD_TOP_Y - 0.01);
        addBoxP(concPool, ap.x, h, rz, ap.w - 0.3, 0.02, 0.10, shadeColor(C.concrete, 0.92), { aoStrength: 0.14 });
      }

      // Trench drain grate near sidewalk backline
      const gz = ap.z - ap.dirZ * (d + 0.28);
      addBoxP(ironPool, ap.x, SIDEWALK_Y + 0.008, gz, ap.w, 0.022, 0.30, C.iron, { aoStrength: 0.2 });
      for (let sx = -ap.w * 0.45; sx <= ap.w * 0.45; sx += 0.24) {
        addBoxP(ironPool, ap.x + sx, SIDEWALK_Y + 0.021, gz, 0.06, 0.012, 0.26, C.steel, { skipBottom: true, aoStrength: 0.1 });
      }
    }
  }

  // ------------------------------------------------------------------
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  // ------------------------------------------------------------------
  {
    const g = partGroups.get("OffAsphalt_TreePits_Jacaranda_Primavera");
    const stonePool = createPrimPool(g, matConcrete, "pit_stone", 46000);
    const barkPool = createPrimPool(g, matStucco, "tree_bark", 46000);
    const folPool = createPrimPool(g, matFoliage, "tree_canopy", 46000);
    const rand = seededRand(902026);

    // Placed strictly inside raised 0.16m sidewalks, well clear of asphalt & entrance_main
    const trees = [
      // South block Av. Patria frontage (Z = 35.4)
      { x: -26.5, z: 35.4, kind: "jacaranda", h: 7.4 },
      { x: -11.5, z: 35.4, kind: "primavera", h: 6.8 },
      { x: -6.2, z: 35.4, kind: "jacaranda", h: 7.1 },
      { x: 6.2, z: 35.4, kind: "primavera", h: 6.9 },
      { x: 11.5, z: 35.4, kind: "jacaranda", h: 7.6 },
      { x: 26.5, z: 35.4, kind: "primavera", h: 6.7 },
      // South block Calle Naciones Unidas frontage (Z = 11.2)
      { x: -21.0, z: 11.2, kind: "primavera", h: 6.5 },
      { x: -7.0, z: 11.2, kind: "jacaranda", h: 7.2 },
      { x: 7.0, z: 11.2, kind: "jacaranda", h: 7.0 },
      { x: 21.0, z: 11.2, kind: "primavera", h: 6.6 },
      // North block Calle Naciones Unidas frontage (Z = -11.2)
      { x: -21.0, z: -11.2, kind: "jacaranda", h: 7.3 },
      { x: -7.0, z: -11.2, kind: "primavera", h: 6.7 },
      { x: 7.0, z: -11.2, kind: "primavera", h: 6.9 },
      { x: 21.0, z: -11.2, kind: "jacaranda", h: 7.4 },
      // North block outer frontage (Z = -35.4)
      { x: -26.0, z: -35.4, kind: "primavera", h: 6.8 },
      { x: 0.0, z: -35.4, kind: "jacaranda", h: 7.8 },
      { x: 26.0, z: -35.4, kind: "primavera", h: 6.6 },
    ];

    for (let ti = 0; ti < trees.length; ti++) {
      const tr = trees[ti];
      const pit = 1.9;
      // Beveled stone tree pit collar
      const frameThick = 0.16;
      const frameH = 0.11;
      const fy = SIDEWALK_Y + frameH * 0.5;
      addBoxP(stonePool, tr.x, fy, tr.z + pit * 0.5, pit + frameThick, frameH, frameThick, C.curb, { aoStrength: 0.25 });
      addBoxP(stonePool, tr.x, fy, tr.z - pit * 0.5, pit + frameThick, frameH, frameThick, C.curb, { aoStrength: 0.25 });
      addBoxP(stonePool, tr.x + pit * 0.5, fy, tr.z, frameThick, frameH, pit - frameThick, C.curb, { aoStrength: 0.25 });
      addBoxP(stonePool, tr.x - pit * 0.5, fy, tr.z, frameThick, frameH, pit - frameThick, C.curb, { aoStrength: 0.25 });
      // Soil bed inside pit
      addBoxP(barkPool, tr.x, SIDEWALK_Y + 0.025, tr.z, pit - frameThick, 0.05, pit - frameThick, C.soil, { aoStrength: 0.35 });

      // Main sculpted trunk with slight organic lean
      const leanX = (rand() - 0.5) * 0.25;
      const leanZ = (rand() - 0.5) * 0.25;
      const trunkPts = [
        [tr.x, SIDEWALK_Y + 0.02, tr.z],
        [tr.x + leanX * 0.4, SIDEWALK_Y + tr.h * 0.22, tr.z + leanZ * 0.4],
        [tr.x + leanX, SIDEWALK_Y + tr.h * 0.44, tr.z + leanZ],
      ];
      addTubeP(barkPool, trunkPts, 0.20, 8, C.bark, { aoStrength: 0.36 });

      // Root flare buttresses
      for (let b = 0; b < 4; b++) {
        const a = b * (TAU / 4) + rand() * 0.35;
        addCylP(
          barkPool,
          tr.x + Math.cos(a) * 0.17,
          SIDEWALK_Y + 0.02,
          tr.z + Math.sin(a) * 0.17,
          0.11,
          0.05,
          0.42,
          5,
          shadeColor(C.bark, 0.9),
          { capBottom: false, aoStrength: 0.35 }
        );
      }

      // 4 primary branches
      const fork = trunkPts[2];
      const baseColor = tr.kind === "jacaranda" ? C.jacaranda : C.primavera;
      const lightColor = tr.kind === "jacaranda" ? C.jacarandaLight : C.primaveraLight;

      for (let bi = 0; bi < 4; bi++) {
        const ang = bi * (TAU / 4) + rand() * 0.45;
        const reach = 1.4 + rand() * 0.55;
        const bx = fork[0] + Math.cos(ang) * reach;
        const bz = fork[2] + Math.sin(ang) * reach;
        const by = SIDEWALK_Y + tr.h * (0.64 + rand() * 0.14);
        addTubeP(
          barkPool,
          [
            fork,
            [(fork[0] + bx) * 0.5, (fork[1] + by) * 0.5 + 0.2, (fork[2] + bz) * 0.5],
            [bx, by, bz],
          ],
          0.095,
          6,
          shadeColor(C.bark, 1.05),
          { aoStrength: 0.28 }
        );

        // Blossom & foliage puffs around each branch tip
        const puffs = 3;
        for (let pi = 0; pi < puffs; pi++) {
          const pa = rand() * TAU;
          const pr = rand() * 0.72;
          const px = bx + Math.cos(pa) * pr;
          const pz = bz + Math.sin(pa) * pr;
          const py = by + 0.25 + rand() * 0.65;
          const rx = 0.85 + rand() * 0.52;
          const ry = 0.55 + rand() * 0.34;
          const rz = 0.85 + rand() * 0.52;
          const col = pi === 0
            ? lightColor
            : (pi === 1 ? baseColor : (rand() > 0.35 ? baseColor : C.leafWarm));
          addSphereP(folPool, px, py, pz, rx, ry, rz, 6, 8, shadeColor(col, 0.92 + rand() * 0.14), { aoStrength: 0.24 });
        }
      }

      // Crown top canopy cluster
      addSphereP(folPool, fork[0], SIDEWALK_Y + tr.h * 0.82, fork[2], 1.65, 0.95, 1.55, 6, 9, lightColor, { aoStrength: 0.20 });
      // Under-canopy leaf layer for natural botanical depth
      addSphereP(folPool, fork[0] + 0.35, SIDEWALK_Y + tr.h * 0.62, fork[2] - 0.25, 1.15, 0.52, 1.05, 5, 7, C.leafGreen, { aoStrength: 0.30 });
    }
  }

  // Helper: detailed architectural window module on a Z-facing or -Z-facing facade
  function addWindowUnit(stuccoPool, glassPool, ironPool, cx, cy, zWall, w, h, faceSign, hasBalcony = false) {
    const out = faceSign;
    // Recessed glass pane
    addBoxP(glassPool, cx, cy, zWall - out * 0.08, w - 0.18, h - 0.18, 0.08, C.bronzeGlass, { aoStrength: 0.22 });
    // Mullion crossbars
    addBoxP(ironPool, cx, cy, zWall - out * 0.02, w - 0.14, 0.06, 0.07, C.iron, { aoStrength: 0.2 });
    addBoxP(ironPool, cx, cy, zWall - out * 0.02, 0.06, h - 0.14, 0.07, C.iron, { aoStrength: 0.2 });
    // Frame surround (cantera trim)
    addBoxP(stuccoPool, cx, cy + h * 0.5 + 0.06, zWall + out * 0.06, w + 0.24, 0.14, 0.22, C.canteraTrim, { aoStrength: 0.24 });
    addBoxP(stuccoPool, cx, cy - h * 0.5 - 0.07, zWall + out * 0.10, w + 0.30, 0.14, 0.28, C.cantera, { aoStrength: 0.26 });
    addBoxP(stuccoPool, cx - w * 0.5 - 0.06, cy, zWall + out * 0.04, 0.12, h + 0.02, 0.18, C.canteraTrim, { aoStrength: 0.22 });
    addBoxP(stuccoPool, cx + w * 0.5 + 0.06, cy, zWall + out * 0.04, 0.12, h + 0.02, 0.18, C.canteraTrim, { aoStrength: 0.22 });

    // Optional wrought-iron Juliet / cantilevered balcony
    if (hasBalcony) {
      const bz = zWall + out * 0.42;
      const by = cy - h * 0.5 - 0.12;
      addBoxP(stuccoPool, cx, by, bz, w + 0.52, 0.16, 0.86, C.cantera, { aoStrength: 0.28 });
      // Side corbels
      addBoxP(stuccoPool, cx - w * 0.45, by - 0.18, zWall + out * 0.26, 0.18, 0.26, 0.48, C.canteraTrim, { aoStrength: 0.3 });
      addBoxP(stuccoPool, cx + w * 0.45, by - 0.18, zWall + out * 0.26, 0.18, 0.26, 0.48, C.canteraTrim, { aoStrength: 0.3 });
      // Top & bottom iron rails
      const frontZ = zWall + out * 0.80;
      addBoxP(ironPool, cx, by + 0.96, frontZ, w + 0.46, 0.06, 0.06, C.iron, { aoStrength: 0.18 });
      addBoxP(ironPool, cx, by + 0.16, frontZ, w + 0.46, 0.05, 0.05, C.iron, { aoStrength: 0.22 });
      // Side returns
      for (const s of [-1, 1]) {
        addBoxP(ironPool, cx + s * (w * 0.5 + 0.21), by + 0.96, bz, 0.05, 0.06, 0.78, C.iron, { aoStrength: 0.18 });
      }
      // Vertical balusters
      const count = 8;
      for (let i = 0; i <= count; i++) {
        const bx = cx - (w * 0.5 + 0.18) + (i / count) * (w + 0.36);
        addBoxP(ironPool, bx, by + 0.56, frontZ, 0.04, 0.80, 0.04, C.iron, { aoStrength: 0.2 });
      }
    }
  }

  // Helper: build stepped facade massing volumes for North or South block
  const blockDefs = [
    // X range [x0, x1], floors, heightY, color
    { x0: -29.0, x1: -14.5, floors: 3, h: 9.8, color: C.cream },
    { x0: -14.5, x1: -2.2, floors: 4, h: 12.8, color: C.sand },
    { x0: -2.2, x1: 14.5, floors: 5, h: 15.4, color: C.offWhite },
    { x0: 14.5, x1: 29.0, floors: 2, h: 7.0, color: C.terracotta },
  ];

  // For South block center massing, split cleanly around the hollow entrance_main portal (X in [-2.2, +2.2], Z in [25.6, 32.0])
  const southBlockDefs = [
    { x0: -29.0, x1: -14.5, floors: 3, h: 9.8, color: C.sand },
    { x0: -14.5, x1: 14.5, floors: 5, h: 15.4, color: C.cream, hasMainEntrance: true },
    { x0: 14.5, x1: 29.0, floors: 4, h: 12.6, color: C.offWhite },
  ];

  const corniceProfile = [
    [0.0, 0.0],
    [0.10, 0.08],
    [0.16, 0.18],
    [0.24, 0.22],
    [0.34, 0.34],
    [0.42, 0.44],
    [0.42, 0.56],
    [0.0, 0.56],
  ];

  // ------------------------------------------------------------------
  // 5. North_Facade_Block_Stepped  (Z in [-32.0, -13.5])
  // ------------------------------------------------------------------
  {
    const g = partGroups.get("North_Facade_Block_Stepped");
    const stuccoPool = createPrimPool(g, matStucco, "n_stucco", 46000);
    const terraPool = createPrimPool(g, matTerracotta, "n_terra", 46000);
    const glassPool = createPrimPool(g, matGlazing, "n_glass", 46000);
    const ironPool = createPrimPool(g, matIron, "n_iron", 46000);

    const zFront = -13.5; // faces +Z (toward central street)
    const zBack = -32.0;  // faces -Z (toward north perimeter street)
    const dZ = zFront - zBack; // 18.5
    const zMid = (zFront + zBack) * 0.5;

    for (const seg of blockDefs) {
      const w = seg.x1 - seg.x0;
      const cx = (seg.x0 + seg.x1) * 0.5;
      const wallPool = seg.color === C.terracotta ? terraPool : stuccoPool;

      // Ground plinth resting on sidewalk Y = 0.16
      addBoxP(stuccoPool, cx, SIDEWALK_Y + 0.55, zMid, w + 0.12, 1.1, dZ + 0.12, C.cantera, { uvScale: 0.35, aoStrength: 0.35 });
      // Main structural volume
      addBoxP(wallPool, cx, SIDEWALK_Y + seg.h * 0.5, zMid, w, seg.h, dZ, seg.color, { uvScale: 0.25, aoStrength: 0.30 });

      // Floor stringcourses + stepped roofline cornice
      for (let f = 1; f < seg.floors; f++) {
        const fy = SIDEWALK_Y + f * 3.25;
        addBoxP(stuccoPool, cx, fy, zFront + 0.10, w + 0.16, 0.22, 0.24, C.canteraTrim, { aoStrength: 0.25 });
        addBoxP(stuccoPool, cx, fy, zBack - 0.10, w + 0.16, 0.22, 0.24, C.canteraTrim, { aoStrength: 0.25 });
      }
      addCorniceP(stuccoPool, cx, SIDEWALK_Y + seg.h - 0.35, zFront, w + 0.2, 0.45, corniceProfile, C.cantera, { aoStrength: 0.22 });
      addCorniceP(stuccoPool, cx, SIDEWALK_Y + seg.h - 0.35, zBack, w + 0.2, 0.45, corniceProfile, C.cantera, { yaw: Math.PI, aoStrength: 0.22 });

      // Ground-floor arched storefront colonnade on +Z street face
      const nBays = Math.max(2, Math.floor(w / 4.2));
      const bayW = w / nBays;
      for (let b = 0; b < nBays; b++) {
        const bx = seg.x0 + (b + 0.5) * bayW;
        addArchP(stuccoPool, bx, SIDEWALK_Y + 0.02, zFront + 0.12, bayW - 0.45, 3.05, 0.32, 0.28, 10, C.canteraTrim, { aoStrength: 0.28 });
        addBoxP(glassPool, bx, SIDEWALK_Y + 1.45, zFront - 0.04, bayW - 0.72, 2.55, 0.10, C.bronzeDark, { aoStrength: 0.32 });
      }

      // Upper-story recessed windows & balconies on both +Z and -Z faces
      for (let f = 1; f < seg.floors; f++) {
        const wy = SIDEWALK_Y + f * 3.25 + 1.55;
        if (wy + 1.1 > SIDEWALK_Y + seg.h) continue;
        for (let b = 0; b < nBays; b++) {
          const bx = seg.x0 + (b + 0.5) * bayW;
          addWindowUnit(stuccoPool, glassPool, ironPool, bx, wy, zFront, 1.55, 1.85, 1, f >= 1 && (b % 2 === 0));
          addWindowUnit(stuccoPool, glassPool, ironPool, bx, wy, zBack, 1.45, 1.75, -1, f === 2 && (b % 2 === 1));
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 6. South_Facade_Block_Stepped  (Z in [+13.5, +32.0])
  //    Main facade at Z = +32.0 facing +Z (Av. Patria) — SPLIT for hollow entrance_main!
  // ------------------------------------------------------------------
  {
    const g = partGroups.get("South_Facade_Block_Stepped");
    const stuccoPool = createPrimPool(g, matStucco, "s_stucco", 46000);
    const terraPool = createPrimPool(g, matTerracotta, "s_terra", 46000);
    const glassPool = createPrimPool(g, matGlazing, "s_glass", 46000);
    const ironPool = createPrimPool(g, matIron, "s_iron", 46000);

    const zFront = ENT_Z; // +32.0 facing +Z (Av. Patria)
    const zBack = 13.5;   // faces -Z (Calle Naciones Unidas)
    const dZ = zFront - zBack; // 18.5
    const zMid = (zFront + zBack) * 0.5;

    for (const seg of southBlockDefs) {
      const w = seg.x1 - seg.x0;
      const cx = (seg.x0 + seg.x1) * 0.5;
      const wallPool = seg.color === C.terracotta ? terraPool : stuccoPool;

      if (!seg.hasMainEntrance) {
        addBoxP(stuccoPool, cx, SIDEWALK_Y + 0.55, zMid, w + 0.12, 1.1, dZ + 0.12, C.cantera, { uvScale: 0.35, aoStrength: 0.35 });
        addBoxP(wallPool, cx, SIDEWALK_Y + seg.h * 0.5, zMid, w, seg.h, dZ, seg.color, { uvScale: 0.25, aoStrength: 0.30 });
      } else {
        // Split center massing around the TRUE HOLLOW walkable vestibule:
        // Opening X in [-ENT_W/2, +ENT_W/2], Y in [SIDEWALK_Y, SIDEWALK_Y + ENT_H], Z in [zFront - ENT_DEPTH, zFront]
        const halfEnt = ENT_W * 0.5;
        const leftW = (-halfEnt) - seg.x0;
        const rightW = seg.x1 - halfEnt;
        const leftCx = seg.x0 + leftW * 0.5;
        const rightCx = halfEnt + rightW * 0.5;
        const rearD = dZ - ENT_DEPTH;
        const rearZMid = zBack + rearD * 0.5;
        const upperH = seg.h - ENT_H;
        const upperCy = SIDEWALK_Y + ENT_H + upperH * 0.5;
        const frontVestZMid = zFront - ENT_DEPTH * 0.5;

        // Left & right plinths and main wings (full depth)
        addBoxP(stuccoPool, leftCx, SIDEWALK_Y + 0.55, zMid, leftW, 1.1, dZ + 0.12, C.cantera, { uvScale: 0.35, aoStrength: 0.35 });
        addBoxP(stuccoPool, rightCx, SIDEWALK_Y + 0.55, zMid, rightW, 1.1, dZ + 0.12, C.cantera, { uvScale: 0.35, aoStrength: 0.35 });
        addBoxP(wallPool, leftCx, SIDEWALK_Y + seg.h * 0.5, zMid, leftW, seg.h, dZ, seg.color, { uvScale: 0.25, aoStrength: 0.30 });
        addBoxP(wallPool, rightCx, SIDEWALK_Y + seg.h * 0.5, zMid, rightW, seg.h, dZ, seg.color, { uvScale: 0.25, aoStrength: 0.30 });

        // Rear solid core behind vestibule (Z in [13.5, 25.6])
        addBoxP(wallPool, 0, SIDEWALK_Y + seg.h * 0.5, rearZMid, ENT_W, seg.h, rearD, seg.color, { uvScale: 0.25, aoStrength: 0.30 });
        // Upper lintel / floors directly above vestibule (Y in [SIDEWALK_Y + ENT_H, SIDEWALK_Y + seg.h])
        addBoxP(wallPool, 0, upperCy, frontVestZMid, ENT_W, upperH, ENT_DEPTH, seg.color, { uvScale: 0.25, aoStrength: 0.28 });
        // Center terracotta accent pier band above portal
        addBoxP(terraPool, 0, SIDEWALK_Y + ENT_H + upperH * 0.5, zFront + 0.06, ENT_W + 0.6, upperH - 0.8, 0.24, C.terracotta, { aoStrength: 0.22 });
      }

      // Floor stringcourses (keep ground-floor stringcourse clear of entrance_main opening)
      for (let f = 1; f < seg.floors; f++) {
        const fy = SIDEWALK_Y + f * 3.25;
        if (seg.hasMainEntrance && f === 1) {
          // Skip central doorway span
          const halfEnt = ENT_W * 0.5 + 0.1;
          const lw = (-halfEnt) - seg.x0;
          const rw = seg.x1 - halfEnt;
          addBoxP(stuccoPool, seg.x0 + lw * 0.5, fy, zFront + 0.10, lw, 0.22, 0.24, C.canteraTrim, { aoStrength: 0.25 });
          addBoxP(stuccoPool, halfEnt + rw * 0.5, fy, zFront + 0.10, rw, 0.22, 0.24, C.canteraTrim, { aoStrength: 0.25 });
        } else {
          addBoxP(stuccoPool, cx, fy, zFront + 0.10, w + 0.16, 0.22, 0.24, C.canteraTrim, { aoStrength: 0.25 });
        }
        addBoxP(stuccoPool, cx, fy, zBack - 0.10, w + 0.16, 0.22, 0.24, C.canteraTrim, { aoStrength: 0.25 });
      }

      // Roofline cornices
      addCorniceP(stuccoPool, cx, SIDEWALK_Y + seg.h - 0.35, zFront, w + 0.2, 0.45, corniceProfile, C.cantera, { aoStrength: 0.22 });
      addCorniceP(stuccoPool, cx, SIDEWALK_Y + seg.h - 0.35, zBack, w + 0.2, 0.45, corniceProfile, C.cantera, { yaw: Math.PI, aoStrength: 0.22 });

      // Ground-floor arched storefront bays (skip center portal opening!)
      const nBays = Math.max(2, Math.floor(w / 4.2));
      const bayW = w / nBays;
      for (let b = 0; b < nBays; b++) {
        const bx = seg.x0 + (b + 0.5) * bayW;
        // Back side (-Z) always gets storefronts
        addArchP(stuccoPool, bx, SIDEWALK_Y + 0.02, zBack - 0.12, bayW - 0.45, 3.05, 0.32, 0.28, 10, C.canteraTrim, { yaw: Math.PI, aoStrength: 0.28 });
        addBoxP(glassPool, bx, SIDEWALK_Y + 1.45, zBack + 0.04, bayW - 0.72, 2.55, 0.10, C.bronzeDark, { aoStrength: 0.32 });

        // Front side (+Z) skips entrance_main span
        if (!(seg.hasMainEntrance && Math.abs(bx) < ENT_W * 0.5 + 1.4)) {
          addArchP(stuccoPool, bx, SIDEWALK_Y + 0.02, zFront + 0.12, bayW - 0.45, 3.05, 0.32, 0.28, 10, C.canteraTrim, { aoStrength: 0.28 });
          addBoxP(glassPool, bx, SIDEWALK_Y + 1.45, zFront - 0.04, bayW - 0.72, 2.55, 0.10, C.bronzeDark, { aoStrength: 0.32 });
        }
      }

      // Upper-story windows & wrought-iron balconies on +Z and -Z faces
      for (let f = 1; f < seg.floors; f++) {
        const wy = SIDEWALK_Y + f * 3.25 + 1.55;
        if (wy + 1.1 > SIDEWALK_Y + seg.h) continue;
        for (let b = 0; b < nBays; b++) {
          const bx = seg.x0 + (b + 0.5) * bayW;
          const isCenterPortalCol = seg.hasMainEntrance && Math.abs(bx) < 1.2;
          addWindowUnit(stuccoPool, glassPool, ironPool, bx, wy, zFront, 1.55, 1.85, 1, f >= 2 || isCenterPortalCol || (b % 2 === 0));
          addWindowUnit(stuccoPool, glassPool, ironPool, bx, wy, zBack, 1.45, 1.75, -1, f === 2 && (b % 2 === 1));
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 7. entrance_main (TRUE HOLLOW walkable vestibule on +Z Av. Patria facade)
  // ------------------------------------------------------------------
  {
    const stonePool = createPrimPool(entGroup, matStucco, "ent_stone", 46000);
    const ironPool = createPrimPool(entGroup, matIron, "ent_iron", 46000);
    const glowPool = createPrimPool(entGroup, matWarmGlow, "ent_glow", 46000);
    const glassPool = createPrimPool(entGroup, matGlazing, "ent_glass", 46000);

    const halfW = ENT_W * 0.5;
    const zOut = ENT_Z;
    const zIn = ENT_Z - ENT_DEPTH;
    const zMid = (zOut + zIn) * 0.5;

    // Exterior carved cantera jambs & stepped lintel surround
    for (const s of [-1, 1]) {
      addBoxP(stonePool, s * (halfW + 0.28), SIDEWALK_Y + ENT_H * 0.5, zOut + 0.22, 0.56, ENT_H, 0.54, C.cantera, { aoStrength: 0.28 });
      addBoxP(stonePool, s * (halfW + 0.30), SIDEWALK_Y + 0.45, zOut + 0.26, 0.68, 0.90, 0.66, C.canteraTrim, { aoStrength: 0.32 });
    }
    addBoxP(stonePool, 0, SIDEWALK_Y + ENT_H + 0.34, zOut + 0.26, ENT_W + 1.32, 0.68, 0.64, C.cantera, { aoStrength: 0.22 });

    // Projecting cantilevered steel-and-timber marquee canopy over Av. Patria sidewalk
    addBoxP(ironPool, 0, SIDEWALK_Y + ENT_H + 0.08, zOut + 1.35, ENT_W + 1.8, 0.20, 2.5, C.iron, { aoStrength: 0.22 });
    addBoxP(stonePool, 0, SIDEWALK_Y + ENT_H + 0.00, zOut + 1.35, ENT_W + 1.5, 0.08, 2.2, C.timber, { aoStrength: 0.20 });
    // Warm-amber soffit downlights under canopy
    for (const lx of [-1.6, 0, 1.6]) {
      addCylP(glowPool, lx, SIDEWALK_Y + ENT_H - 0.06, zOut + 1.35, 0.14, 0.14, 0.04, 10, C.amberGlow, { aoStrength: 0.05 });
    }
    // Canopy tension tie rods
    for (const s of [-1, 1]) {
      addTubeP(
        ironPool,
        [
          [s * (halfW + 0.45), SIDEWALK_Y + ENT_H + 1.85, zOut + 0.10],
          [s * (halfW + 0.45), SIDEWALK_Y + ENT_H + 0.18, zOut + 2.30],
        ],
        0.04,
        6,
        C.iron,
        { aoStrength: 0.18 }
      );
    }

    // Hollow walkable vestibule interior: floor, side wainscot walls, ceiling coffers, rear wall
    addBoxP(stonePool, 0, SIDEWALK_Y + 0.03, zMid, ENT_W - 0.02, 0.06, ENT_DEPTH, C.cream, { uvScale: 0.5, aoStrength: 0.25 });
    for (const s of [-1, 1]) {
      addBoxP(stonePool, s * (halfW - 0.08), SIDEWALK_Y + ENT_H * 0.5, zMid, 0.16, ENT_H, ENT_DEPTH, C.sand, { aoStrength: 0.30 });
      addBoxP(stonePool, s * (halfW - 0.14), SIDEWALK_Y + 0.60, zMid, 0.08, 1.20, ENT_DEPTH, C.canteraTrim, { aoStrength: 0.34 });
    }
    // Coffered vestibule ceiling + warm linear amber cove
    addBoxP(stonePool, 0, SIDEWALK_Y + ENT_H - 0.08, zMid, ENT_W, 0.16, ENT_DEPTH, C.offWhite, { aoStrength: 0.28 });
    for (let z = zIn + 1.2; z < zOut - 0.6; z += 1.6) {
      addBoxP(ironPool, 0, SIDEWALK_Y + ENT_H - 0.20, z, ENT_W - 0.25, 0.12, 0.14, C.iron, { aoStrength: 0.25 });
      addBoxP(glowPool, 0, SIDEWALK_Y + ENT_H - 0.17, z + 0.72, ENT_W - 1.2, 0.04, 0.12, C.amberGlow, { aoStrength: 0.05 });
    }
    // Rear lobby glazed double-door wall at zIn (back of hollow 6.4m vestibule)
    addBoxP(glassPool, 0, SIDEWALK_Y + ENT_H * 0.5, zIn + 0.06, ENT_W - 0.2, ENT_H - 0.1, 0.12, C.bronzeGlass, { aoStrength: 0.30 });
    addBoxP(ironPool, 0, SIDEWALK_Y + 1.25, zIn + 0.14, 0.10, 2.50, 0.08, C.iron, { aoStrength: 0.25 });
    addBoxP(ironPool, 0, SIDEWALK_Y + 2.50, zIn + 0.14, ENT_W - 0.2, 0.10, 0.08, C.iron, { aoStrength: 0.25 });
    // Brushed brass/amber door handles
    addCylP(glowPool, -0.22, SIDEWALK_Y + 0.95, zIn + 0.22, 0.03, 0.03, 0.45, 6, C.laneAmber, { aoStrength: 0.15 });
    addCylP(glowPool, 0.22, SIDEWALK_Y + 0.95, zIn + 0.22, 0.03, 0.03, 0.45, 6, C.laneAmber, { aoStrength: 0.15 });
  }

  // ------------------------------------------------------------------
  // 8. Terracotta_White_Azoteas_Parapets
  // ------------------------------------------------------------------
  {
    const g = partGroups.get("Terracotta_White_Azoteas_Parapets");
    const whitePool = createPrimPool(g, matStucco, "roof_white", 46000);
    const terraPool = createPrimPool(g, matTerracotta, "roof_terra", 46000);
    const ironPool = createPrimPool(g, matIron, "roof_mep", 46000);
    const glassPool = createPrimPool(g, matGlazing, "roof_sky", 46000);

    const buildAzotea = (seg, zMin, zMax) => {
      const w = seg.x1 - seg.x0;
      const cx = (seg.x0 + seg.x1) * 0.5;
      const d = zMax - zMin;
      const zMid = (zMin + zMax) * 0.5;
      const yRoof = SIDEWALK_Y + seg.h;
      const isTerra = seg.color === C.terracotta || seg.floors <= 3;

      // Waterproofed deck
      addBoxP(isTerra ? terraPool : whitePool, cx, yRoof + 0.08, zMid, w - 0.2, 0.16, d - 0.2, isTerra ? C.terracotta : C.offWhite, { uvScale: 0.3, aoStrength: 0.15 });

      // Perimeter parapet walls with cap coping
      const pH = 0.92;
      const pT = 0.28;
      addBoxP(whitePool, cx, yRoof + pH * 0.5, zMax - pT * 0.5, w, pH, pT, C.offWhite, { aoStrength: 0.20 });
      addBoxP(whitePool, cx, yRoof + pH * 0.5, zMin + pT * 0.5, w, pH, pT, C.offWhite, { aoStrength: 0.20 });
      addBoxP(whitePool, seg.x0 + pT * 0.5, yRoof + pH * 0.5, zMid, pT, pH, d - pT * 2, C.offWhite, { aoStrength: 0.20 });
      addBoxP(whitePool, seg.x1 - pT * 0.5, yRoof + pH * 0.5, zMid, pT, pH, d - pT * 2, C.offWhite, { aoStrength: 0.20 });
      // Terracotta cap coping
      addBoxP(terraPool, cx, yRoof + pH + 0.06, zMax - pT * 0.5, w + 0.06, 0.10, pT + 0.08, C.terracottaDark, { aoStrength: 0.16 });
      addBoxP(terraPool, cx, yRoof + pH + 0.06, zMin + pT * 0.5, w + 0.06, 0.10, pT + 0.08, C.terracottaDark, { aoStrength: 0.16 });

      // Skylight curb + warm bronze glazing
      const skyX = cx - w * 0.18;
      const skyZ = zMid - 2.2;
      addBoxP(whitePool, skyX, yRoof + 0.32, skyZ, 3.6, 0.44, 2.4, C.canteraTrim, { aoStrength: 0.22 });
      addBoxP(glassPool, skyX, yRoof + 0.58, skyZ, 3.3, 0.10, 2.1, C.bronzeGlass, { aoStrength: 0.15 });
      for (let m = -1; m <= 1; m++) {
        addBoxP(ironPool, skyX + m * 0.9, yRoof + 0.64, skyZ, 0.06, 0.06, 2.1, C.iron, { aoStrength: 0.12 });
      }

      // Solar water heater (angled steel rack, insulated horizontal tank, collector tubes)
      const solX = cx + w * 0.20;
      const solZ = zMid + 2.4;
      addBoxP(ironPool, solX, yRoof + 0.52, solZ - 0.5, 2.2, 0.85, 0.08, C.steel, { aoStrength: 0.22 });
      addBoxP(ironPool, solX, yRoof + 0.26, solZ + 0.6, 2.2, 0.34, 0.08, C.steel, { aoStrength: 0.22 });
      addCylP(whitePool, solX - 1.05, yRoof + 1.05, solZ - 0.5, 0.24, 0.24, 2.1, 10, C.solarTank, { aoStrength: 0.18 });
      // Collector bed tilted toward South (+Z)
      const tx0 = solX - 0.95;
      const tx1 = solX + 0.95;
      addQuadP(glassPool, [tx0, yRoof + 0.35, solZ + 0.72], [tx1, yRoof + 0.35, solZ + 0.72], [tx1, yRoof + 1.02, solZ - 0.45], [tx0, yRoof + 1.02, solZ - 0.45], C.solarTube, { aoStrength: 0.15 });

      // Tinaco water tank on masonry pedestal
      const tnX = cx - w * 0.28;
      const tnZ = zMid + 3.2;
      addBoxP(whitePool, tnX, yRoof + 0.52, tnZ, 1.35, 0.88, 1.35, C.cantera, { aoStrength: 0.28 });
      addCylP(ironPool, tnX, yRoof + 0.96, tnZ, 0.56, 0.56, 1.05, 12, C.tinaco, { aoStrength: 0.22 });
      addCylP(ironPool, tnX, yRoof + 2.01, tnZ, 0.58, 0.50, 0.16, 12, C.iron, { aoStrength: 0.18 });

      // Screened HVAC condenser enclosure
      const hvX = cx + w * 0.16;
      const hvZ = zMid - 3.6;
      addBoxP(whitePool, hvX, yRoof + 0.62, hvZ, 2.4, 1.08, 1.6, C.hvacBody, { aoStrength: 0.26 });
      addCylP(ironPool, hvX - 0.55, yRoof + 1.16, hvZ, 0.42, 0.42, 0.14, 10, C.iron, { aoStrength: 0.20 });
      addCylP(ironPool, hvX + 0.55, yRoof + 1.16, hvZ, 0.42, 0.42, 0.14, 10, C.iron, { aoStrength: 0.20 });
      // Louver screen slats around HVAC
      for (let ly = 0.35; ly <= 1.05; ly += 0.22) {
        addBoxP(ironPool, hvX, yRoof + ly, hvZ + 0.98, 2.8, 0.06, 0.05, C.steel, { aoStrength: 0.18 });
      }
    };

    for (const seg of blockDefs) {
      buildAzotea(seg, -32.0, -13.5);
    }
    for (const seg of southBlockDefs) {
      buildAzotea(seg, 13.5, 32.0);
    }
  }

  // ------------------------------------------------------------------
  // 9. Streetlamps_Bollards_Signage
  // ------------------------------------------------------------------
  {
    const g = partGroups.get("Streetlamps_Bollards_Signage");
    const ironPool = createPrimPool(g, matIron, "prop_iron", 46000);
    const woodPool = createPrimPool(g, matStucco, "prop_wood", 46000);
    const glowPool = createPrimPool(g, matWarmGlow, "prop_glow", 46000);

    // Sculpted streetlamp standards along Av. Patria & Calle Naciones Unidas
    const lamps = [
      { x: -22.0, z: 37.1, yaw: Math.PI },
      { x: -8.8, z: 37.1, yaw: Math.PI },
      { x: 8.8, z: 37.1, yaw: Math.PI },
      { x: 22.0, z: 37.1, yaw: Math.PI },
      { x: -24.5, z: 9.8, yaw: 0 },
      { x: 0.0, z: 9.8, yaw: 0 },
      { x: 24.5, z: 9.8, yaw: 0 },
      { x: -24.5, z: -9.8, yaw: Math.PI },
      { x: 0.0, z: -9.8, yaw: Math.PI },
      { x: 24.5, z: -9.8, yaw: Math.PI },
      { x: -20.0, z: -37.1, yaw: 0 },
      { x: 20.0, z: -37.1, yaw: 0 },
    ];

    for (const lp of lamps) {
      // Base pedestal & tapered shaft
      addCylP(ironPool, lp.x, SIDEWALK_Y, lp.z, 0.19, 0.15, 0.72, 10, C.iron, { aoStrength: 0.30 });
      addCylP(ironPool, lp.x, SIDEWALK_Y + 0.72, lp.z, 0.12, 0.065, 5.2, 10, C.iron, { aoStrength: 0.22 });
      // Arm curving over roadway
      const dir = Math.cos(lp.yaw) >= 0 ? -1 : 1;
      const armPts = [
        [lp.x, SIDEWALK_Y + 5.75, lp.z],
        [lp.x, SIDEWALK_Y + 6.18, lp.z + dir * 0.45],
        [lp.x, SIDEWALK_Y + 6.32, lp.z + dir * 1.15],
      ];
      addTubeP(ironPool, armPts, 0.045, 6, C.iron, { aoStrength: 0.18 });
      // Luminaire hood & warm-amber diffuser
      addBoxP(ironPool, lp.x, SIDEWALK_Y + 6.30, lp.z + dir * 1.28, 0.34, 0.14, 0.56, C.iron, { aoStrength: 0.18 });
      addBoxP(glowPool, lp.x, SIDEWALK_Y + 6.21, lp.z + dir * 1.28, 0.26, 0.06, 0.44, C.amberGlow, { aoStrength: 0.05 });
    }

    // Security bollards around corners & framing entrance_main
    const bollards = [
      [-3.4, 34.0], [-4.8, 34.0], [3.4, 34.0], [4.8, 34.0],
      [-30.5, 37.1], [-29.0, 37.1], [29.0, 37.1], [30.5, 37.1],
      [-30.5, 9.8], [-29.0, 9.8], [29.0, 9.8], [30.5, 9.8],
      [-30.5, -9.8], [-29.0, -9.8], [29.0, -9.8], [30.5, -9.8],
      [-30.5, -37.1], [-29.0, -37.1], [29.0, -37.1], [30.5, -37.1],
    ];
    for (const [bx, bz] of bollards) {
      addCylP(ironPool, bx, SIDEWALK_Y, bz, 0.11, 0.095, 0.86, 10, C.iron, { aoStrength: 0.28 });
      addCylP(glowPool, bx, SIDEWALK_Y + 0.72, bz, 0.102, 0.102, 0.06, 10, C.accentOrange, { aoStrength: 0.1 });
      addSphereP(ironPool, bx, SIDEWALK_Y + 0.88, bz, 0.095, 0.055, 0.095, 4, 8, C.steel, { aoStrength: 0.18 });
    }

    // Slatted timber-and-iron sidewalk benches
    const benches = [
      { x: -14.8, z: 34.4, yaw: 0 },
      { x: 14.8, z: 34.4, yaw: 0 },
      { x: -14.0, z: 11.8, yaw: Math.PI },
      { x: 14.0, z: 11.8, yaw: Math.PI },
      { x: -14.0, z: -11.8, yaw: 0 },
      { x: 14.0, z: -11.8, yaw: 0 },
    ];
    for (const bn of benches) {
      for (const s of [-0.72, 0.0, 0.72]) {
        addBoxP(ironPool, bn.x + s, SIDEWALK_Y + 0.24, bn.z, 0.08, 0.44, 0.50, C.iron, { aoStrength: 0.28 });
      }
      for (let slat = -2; slat <= 2; slat++) {
        addBoxP(woodPool, bn.x, SIDEWALK_Y + 0.47, bn.z + slat * 0.10, 1.85, 0.045, 0.075, C.timber, { aoStrength: 0.22 });
      }
      const backSign = Math.cos(bn.yaw) >= 0 ? -1 : 1;
      for (let bsl = 0; bsl < 2; bsl++) {
        addBoxP(woodPool, bn.x, SIDEWALK_Y + 0.68 + bsl * 0.15, bn.z + backSign * 0.24, 1.85, 0.10, 0.04, C.timber, { aoStrength: 0.20 });
      }
    }

    // Corner street-name signage posts (warm forest green blades, zero blue)
    const signs = [
      { x: -31.2, z: 36.2 },
      { x: 31.2, z: 10.6 },
      { x: -31.2, z: -10.6 },
    ];
    for (const sg of signs) {
      addCylP(ironPool, sg.x, SIDEWALK_Y, sg.z, 0.06, 0.05, 3.15, 8, C.iron, { aoStrength: 0.25 });
      addBoxP(woodPool, sg.x + 0.35, SIDEWALK_Y + 2.92, sg.z, 0.85, 0.20, 0.04, C.leafGreen, { aoStrength: 0.18 });
      addBoxP(woodPool, sg.x, SIDEWALK_Y + 2.68, sg.z + 0.35, 0.04, 0.20, 0.85, C.leafGreen, { aoStrength: 0.18 });
    }
  }

  // Assemble scene graph with ONE root node and NO duplicate node names
  const childNodeIndices = [];
  for (const name of entry.requiredParts) {
    if (name === rootName) continue;
    const grp = partGroups.get(name);
    childNodeIndices.push(scene.addNode({ name, mesh: grp.index }));
  }
  childNodeIndices.push(scene.addNode({ name: "entrance_main", mesh: entGroup.index }));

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

  // Write GLB & manifest.json
  const glbPath = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(glbPath);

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
    parts: [...entry.requiredParts, "entrance_main"],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: ENT_Z,
        widthM: ENT_W,
        heightM: ENT_H,
        hollowDepthM: ENT_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[BUILD ${entry.id}] tris=${stats.triangles} verts=${stats.vertices} kb=${stats.kb} nodes=${stats.nodes} ` +
    `minY=${stats.bboxMin[1]} maxY=${stats.bboxMax[1]} ` +
    `span=${manifest.dimensionsM.widthX}x${manifest.dimensionsM.heightY}x${manifest.dimensionsM.depthZ}m`
  );
}

main();
