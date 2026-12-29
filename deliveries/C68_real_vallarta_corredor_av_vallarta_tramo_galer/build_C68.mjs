#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C68
 * Real Vallarta Corredor Av Vallarta Tramo Galerias Oeste (Zapopan / Guadalajara)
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
const SHARD_ID = "C68";
const BUILDER_NAME = "build_C68.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Vallarta";
const TAU = Math.PI * 2;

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
  const aoStr = opts.aoStrength ?? 0.34;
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
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.06));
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

function buildC68() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C68_Real_Vallarta_Corredor_Av_Vallarta");

  // Warm Zero-Blue Zapopan / Real Vallarta PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Y_Basalto_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcreteCantera = scene.addMaterial("Concreto_Banqueta_Y_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matFacadeStucco = scene.addMaterial("Fachadas_Real_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracottaParota = scene.addMaterial("Terracota_Teja_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.58,
    doubleSided: true,
  });
  const matSteelBronze = scene.addMaterial("Herreria_Bronce_Y_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Comercial_Ambar", {
    baseColorFactor: [0.36, 0.29, 0.21, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Y_Tactil_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.56, 0.14],
    doubleSided: true,
  });

  // Grounded palette from WORK_QUEUE.json + Zero-Blue complementary hues
  const colCream = hexToLinear("#E8DEC8");
  const colCantera = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");

  const colAsphalt = hexToLinear("#33302D");
  const colAsphaltWear = hexToLinear("#3E3A36");
  const colSidewalk = hexToLinear("#CCC2B0");
  const colCurbStone = hexToLinear("#8C8376");
  const colParota = hexToLinear("#70462A");
  const colParotaWarm = hexToLinear("#9A633E");
  const colBronze = hexToLinear("#A37345");
  const colSteelDark = hexToLinear("#262321");
  const colBrickDeep = hexToLinear("#9D5132");
  const colFoliage = hexToLinear("#3C734D");
  const colAgave = hexToLinear("#4C7D5C");
  // Warm plum-magenta jacaranda & golden-amber primavera (strictly R >= B, zero cool blue!)
  const colJacaranda = hexToLinear("#9C5B7E");
  const colJacarandaLight = hexToLinear("#B47294");
  const colPrimavera = hexToLinear("#F0AD38");
  const colAmber = hexToLinear("#FFB74D");
  const colTactileOrange = hexToLinear("#D8914E");
  const colSignOrange = hexToLinear("#FF6B00");

  // Corridor Spatial Frame (matches dimensionsM: 68 x 18 x 92 m, minY = 0.0000 m):
  //   Total parcel: X in [-34.0, +34.0] (68.0 m), Z in [-46.0, +46.0] (92.0 m)
  //   Av. Vallarta central 6-lane carriageway: Z in [-13.5, +13.5] with central camellon Z in [-1.6, +1.6]
  //   North block banqueta: X in [-31.5, +31.5], Z in [-43.5, -13.5]
  //   North building row:   X in [-29.0, +29.0], Z in [-39.0, -18.5] (5 stepped volumes)
  //   South block banqueta: X in [-31.5, +31.5], Z in [+13.5, +43.5]
  //   South building row:   X in [-29.0, +29.0], Z in [+18.5, +39.0] (5 stepped volumes)
  //   entrance_main (+Z):   localX = 0.0, localZ = +39.0 (3.60 m W x 3.90 m H open, 6.40 m deep foyer!)

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nodeMap = new Map();

  const northVols = [
    { x0: -29.0, x1: -18.2, h: 10.2, floors: 3, wall: colTerracotta, trim: colWhite, tile: true },
    { x0: -18.2, x1: -6.8, h: 13.4, floors: 4, wall: colCream, trim: colCantera, tile: false },
    { x0: -6.8, x1: 6.8, h: 15.8, floors: 5, wall: colWhite, trim: colTerracotta, tile: false },
    { x0: 6.8, x1: 18.2, h: 12.8, floors: 4, wall: colCantera, trim: colWhite, tile: false },
    { x0: 18.2, x1: 29.0, h: 9.2, floors: 2, wall: colCream, trim: colTerracotta, tile: true },
  ];

  const southVols = [
    { x0: -29.0, x1: -18.0, h: 9.6, floors: 2, wall: colCantera, trim: colTerracotta, tile: true },
    { x0: -18.0, x1: -7.4, h: 13.6, floors: 4, wall: colTerracotta, trim: colWhite, tile: false },
    { x0: -7.4, x1: 7.4, h: 16.0, floors: 5, wall: colCream, trim: colCantera, tile: false },
    { x0: 7.4, x1: 18.0, h: 13.0, floors: 4, wall: colWhite, trim: colCharcoal, tile: false },
    { x0: 18.0, x1: 29.0, h: 10.6, floors: 3, wall: colCream, trim: colTerracotta, tile: true },
  ];

  const drivewaySpec = [
    { side: "north_outer", cx: -14.0, zEdge: -43.5, zWall: -39.0, halfW: 2.35, dirZ: -1 },
    { side: "north_ave", cx: 14.0, zEdge: -13.5, zWall: -18.5, halfW: 2.35, dirZ: 1 },
    { side: "south_ave", cx: -14.0, zEdge: 13.5, zWall: 18.5, halfW: 2.35, dirZ: -1 },
    { side: "south_outer", cx: 14.0, zEdge: 43.5, zWall: 39.0, halfW: 2.35, dirZ: 1 },
  ];

  const isInDriveway = (x, z) => {
    for (const d of drivewaySpec) {
      if (Math.abs(x - d.cx) <= d.halfW + 0.3) {
        const zLo = Math.min(d.zEdge, d.zWall);
        const zHi = Math.max(d.zEdge, d.zWall);
        if (z >= zLo && z <= zHi) return d;
      }
    }
    return null;
  };

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Base Y=0.000m asphalt + camellon + 0.16m continuous sidewalks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "vallarta_asphalt_lanes");
    const poolWalk = createPrimPool(grp, matConcreteCantera, "vallarta_banqueta_016m_curbs");
    const poolMark = createPrimPool(grp, matWarmOled, "vallarta_lane_stripes_amber");
    const poolWhite = createPrimPool(grp, matFacadeStucco, "vallarta_crosswalk_stripes");

    // Full parcel asphalt base strictly resting at Y = 0.0000..0.0160 m
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0 });

    // Subtle crowned Av. Vallarta carriageway lanes (North Z:-13.5..-1.6, South Z:+1.6..+13.5)
    for (const [z0, z1] of [[-13.5, -1.6], [1.6, 13.5]]) {
      addParametricPatch(
        poolRoad,
        48,
        8,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = z0 + v * (z1 - z0);
          return [x, 0.018 + 0.020 * Math.sin(v * Math.PI), z];
        },
        (_u, v) => (v > 0.28 && v < 0.72 ? colAsphalt : colAsphaltWear),
        { groundY: 0.0, uvScaleU: 34, uvScaleV: 6 }
      );
    }

    // Center dashed lane dividers & white crosswalk zebra bars across Av. Vallarta
    const mbMk = poolMark.get(1200);
    const mbWh = poolWhite.get(2000);
    for (let x = -28; x <= 28; x += 5.6) {
      for (const lz of [-9.5, -5.5, 5.5, 9.5]) {
        mbMk.addBox(x, 0.036, lz, 2.4, 0.012, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.05 });
      }
    }
    for (const cx of [-29.0, 29.0]) {
      for (let k = 0; k < 10; k++) {
        const zBar = -12.2 + k * 1.1;
        if (Math.abs(zBar) > 1.7) {
          mbWh.addBox(cx, 0.034, zBar, 2.6, 0.012, 0.50, colWhite, { groundY: 0.0, aoStrength: 0.08 });
          mbWh.addBox(cx, 0.034, -zBar, 2.6, 0.012, 0.50, colWhite, { groundY: 0.0, aoStrength: 0.08 });
        }
      }
    }
    // Crosswalk across +Z frontage street at X = 0 approach & corners
    for (const cx of [-28.0, 28.0]) {
      mbWh.addBox(cx, 0.022, 44.75, 2.2, 0.012, 1.8, colWhite, { groundY: 0.0, aoStrength: 0.08 });
      mbWh.addBox(cx, 0.022, -44.75, 2.2, 0.012, 1.8, colWhite, { groundY: 0.0, aoStrength: 0.08 });
    }

    // Cast-iron avenue manhole covers
    for (const mx of [-18, -6, 6, 18]) {
      poolRoad.get(256).addCylinder(mx, 0.018, 7.5, 0.42, 0.40, 0.018, 12, colCharcoal, { groundY: 0.0 });
      poolRoad.get(256).addCylinder(mx, 0.018, -7.5, 0.42, 0.40, 0.018, 12, colCharcoal, { groundY: 0.0 });
    }

    // Central raised 0.16m Av. Vallarta camellon (median) island with beveled curb
    const mbWk = poolWalk.get(8000);
    mbWk.addBox(0, 0.082, 0, 51.0, 0.164, 3.0, colSidewalk, { groundY: 0.0 });
    mbWk.addBox(0, 0.084, 1.56, 51.2, 0.168, 0.16, colCurbStone, { groundY: 0.0 });
    mbWk.addBox(0, 0.084, -1.56, 51.2, 0.168, 0.16, colCurbStone, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbWk.addCylinder(sx * 25.5, 0.0, 0, 1.62, 1.56, 0.168, 16, colCurbStone, { groundY: 0.0 });
    }

    // Helper for corner ramp depression
    const blockBanquetaY = (x, z, zOuter, zInner) => {
      const zMin = Math.min(zOuter, zInner);
      const zMax = Math.max(zOuter, zInner);
      const nearSideX = Math.abs(x) > 29.0;
      const nearEndZ = Math.abs(z - zOuter) < 2.2 || Math.abs(z - zInner) < 2.2;
      if (nearSideX && nearEndZ) {
        const tx = clamp((31.5 - Math.abs(x)) / 2.5, 0, 1);
        const tz = Math.min(Math.abs(z - zMin), Math.abs(zMax - z)) / 2.2;
        return 0.022 + 0.138 * Math.min(1, (tx + clamp(tz, 0, 1)) * 0.65);
      }
      const dw = isInDriveway(x, z);
      if (dw) {
        const t = clamp(Math.abs(z - dw.zEdge) / Math.abs(dw.zWall - dw.zEdge), 0, 1);
        return 0.022 + 0.138 * t;
      }
      return 0.160 - 0.002 * (Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.05 ? 1 : 0);
    };

    // Continuous 0.16m raised banquetas around North block & South block
    const blocks = [
      { zOuter: -43.5, zBldg0: -39.0, zBldg1: -18.5, zAve: -13.5 },
      { zOuter: 43.5, zBldg0: 39.0, zBldg1: 18.5, zAve: 13.5 },
    ];
    for (const blk of blocks) {
      const zAveLo = Math.min(blk.zAve, blk.zBldg1);
      const zAveHi = Math.max(blk.zAve, blk.zBldg1);
      const zOutLo = Math.min(blk.zOuter, blk.zBldg0);
      const zOutHi = Math.max(blk.zOuter, blk.zBldg0);
      const zMidLo = Math.min(blk.zBldg0, blk.zBldg1);
      const zMidHi = Math.max(blk.zBldg0, blk.zBldg1);

      // Avenue-facing 5.0m wide sidewalk strip
      addParametricPatch(
        poolWalk,
        72,
        6,
        (u, v) => {
          const x = -31.5 + u * 63.0;
          const z = zAveLo + v * (zAveHi - zAveLo);
          return [x, blockBanquetaY(x, z, blk.zOuter, blk.zAve), z];
        },
        (u, v, p) => (p[1] < 0.145 ? colCurbStone : ((Math.floor(u * 24) + Math.floor(v * 3)) % 2 === 0 ? colSidewalk : colCantera)),
        { groundY: 0.0, uvScaleU: 31, uvScaleV: 2.5 }
      );

      // Outer 4.5m wide sidewalk strip (+Z frontage at Z = +39..+43.5!)
      addParametricPatch(
        poolWalk,
        72,
        6,
        (u, v) => {
          const x = -31.5 + u * 63.0;
          const z = zOutLo + v * (zOutHi - zOutLo);
          return [x, blockBanquetaY(x, z, blk.zOuter, blk.zAve), z];
        },
        (u, v, p) => (p[1] < 0.145 ? colCurbStone : ((Math.floor(u * 24) + Math.floor(v * 3)) % 2 === 0 ? colSidewalk : colCream)),
        { groundY: 0.0, uvScaleU: 31, uvScaleV: 2.2 }
      );

      // West (-31.5..-29.0) & East (29.0..31.5) side sidewalks
      for (const sx of [-1, 1]) {
        addParametricPatch(
          poolWalk,
          4,
          18,
          (u, v) => {
            const x = (sx < 0 ? -31.5 : 29.0) + u * 2.5;
            const z = zMidLo + v * (zMidHi - zMidLo);
            return [x, 0.160, z];
          },
          (_u, v) => (Math.floor(v * 10) % 2 === 0 ? colSidewalk : colCantera),
          { groundY: 0.0, uvScaleU: 1.2, uvScaleV: 10 }
        );
      }

      // Solid beveled curb faces along all 4 sides of each block banqueta (broken at driveways)
      const addCurbRow = (zCurb) => {
        for (let seg = -31.5; seg < 31.4; seg += 2.1) {
          const cx = seg + 1.05;
          if (Math.abs(cx) > 29.4) continue;
          if (isInDriveway(cx, zCurb)) continue;
          mbWk.addBox(cx, 0.072, zCurb, 2.08, 0.144, 0.22, colCurbStone, { groundY: 0.0 });
          mbWk.addBox(cx, 0.152, zCurb, 2.06, 0.020, 0.16, colCantera, { groundY: 0.0 });
        }
      };
      addCurbRow(blk.zOuter + (blk.zOuter < 0 ? 0.10 : -0.10));
      addCurbRow(blk.zAve + (blk.zAve < 0 ? -0.10 : 0.10));

      const sideLen = zMidHi - zMidLo + 9.0;
      const sideZc = (zMidLo + zMidHi) * 0.5;
      mbWk.addBox(-31.42, 0.080, sideZc, 0.20, 0.160, sideLen - 4.4, colCurbStone, { groundY: 0.0 });
      mbWk.addBox(31.42, 0.080, sideZc, 0.20, 0.160, sideLen - 4.4, colCurbStone, { groundY: 0.0 });

      // Solid foundation apron under building footprint so zero under-gaps exist
      mbWk.addBox(0, 0.080, sideZc, 58.2, 0.160, zMidHi - zMidLo, colSidewalk, { groundY: 0.0 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 ADA corner ramps with truncated tactile domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolBase = createPrimPool(grp, matConcreteCantera, "vallarta_ada_ramps_concrete");
    const poolTact = createPrimPool(grp, matWarmOled, "vallarta_ada_tactile_domes");
    const mbB = poolBase.get(2000);
    const mbT = poolTact.get(16000);

    const corners = [];
    for (const sx of [-1, 1]) {
      for (const cz of [-42.6, -14.4, 14.4, 42.6]) {
        corners.push([sx * 30.25, cz, sx, cz > 0 ? 1 : -1]);
      }
    }

    for (const [cx, cz] of corners) {
      // Flush sloped concrete ramp pad + tactile warning plate
      mbB.addBox(cx, 0.092, cz, 1.85, 0.032, 1.45, colCream, { groundY: 0.02 });
      mbT.addBox(cx, 0.112, cz, 1.42, 0.018, 1.12, colTactileOrange, { groundY: 0.04, aoStrength: 0.06 });
      // Sculpted grid of truncated tactile domes
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          mbT.addCylinder(
            cx + ix * 0.24,
            0.121,
            cz + iz * 0.20,
            0.036,
            0.024,
            0.016,
            6,
            colAmber,
            { groundY: 0.09, capBottom: false, aoStrength: 0.05 }
          );
        }
      }
    }

    // Tactile warning strips flanking both sides of the central camellon crosswalk refuge
    for (const sx of [-1, 1]) {
      const rx = sx * 25.0;
      mbT.addBox(rx, 0.168, 1.12, 2.2, 0.016, 0.50, colTactileOrange, { groundY: 0.15, aoStrength: 0.06 });
      mbT.addBox(rx, 0.168, -1.12, 2.2, 0.016, 0.50, colTactileOrange, { groundY: 0.15, aoStrength: 0.06 });
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 recessed vehicular cochera aprons with wing curbs & grates)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcreteCantera, "vallarta_driveway_aprons");
    const poolIron = createPrimPool(grp, matSteelBronze, "vallarta_driveway_grates");
    const mbC = poolConc.get(3000);
    const mbI = poolIron.get(4000);

    for (const dw of drivewaySpec) {
      const lenZ = Math.abs(dw.zWall - dw.zEdge);
      const zMid = (dw.zWall + dw.zEdge) * 0.5;
      // Flared wing curbs bounding the driveway apron
      for (const sx of [-1, 1]) {
        mbC.addBox(dw.cx + sx * (dw.halfW + 0.18), 0.10, zMid, 0.28, 0.15, lenZ, colCurbStone, { groundY: 0.02 });
      }
      // Grooved sloped approach concrete ribs (bottom >= Y = 0.0000m)
      for (let r = 0; r < 6; r++) {
        const t = (r + 0.5) / 6;
        const rz = dw.zEdge + (dw.zWall - dw.zEdge) * t;
        const ry = 0.040 + 0.120 * t;
        mbC.addBox(dw.cx, ry - 0.02, rz, dw.halfW * 2.0, 0.04, lenZ / 6 - 0.06, colSidewalk, { groundY: 0.0 });
      }
      // Cast-iron drainage trench grate near property line
      const grateZ = dw.zWall + (dw.zEdge - dw.zWall) * 0.20;
      mbI.addBox(dw.cx, 0.148, grateZ, dw.halfW * 1.92, 0.024, 0.36, colSteelDark, { groundY: 0.12 });
      for (let b = -6; b <= 6; b++) {
        mbI.addBox(dw.cx + b * 0.33, 0.163, grateZ, 0.14, 0.014, 0.32, colBronze, { groundY: 0.14 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (16 sidewalk tree wells + camellon planter flora!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolWell = createPrimPool(grp, matConcreteCantera, "vallarta_tree_wells_stone");
    const poolGrate = createPrimPool(grp, matSteelBronze, "vallarta_tree_grates_bronze");
    const poolTrees = createPrimPool(grp, matBotanical, "vallarta_jacaranda_primavera_canopies");

    // Strictly off-asphalt on the 0.16m raised sidewalks, clear of entrance_main (X in [-6, +6], Z = +39..+43.5) and driveways!
    const treePits = [
      // North outer banqueta (Z = -40.8)
      [-24.5, -40.8, "jacaranda"],
      [-7.2, -40.8, "primavera"],
      [7.2, -40.8, "jade"],
      [24.5, -40.8, "jacaranda"],
      // North Av. Vallarta banqueta (Z = -15.6)
      [-24.0, -15.6, "primavera"],
      [-9.5, -15.6, "jacaranda"],
      [2.0, -15.6, "primavera"],
      [24.0, -15.6, "jade"],
      // South Av. Vallarta banqueta (Z = +15.6)
      [-24.0, 15.6, "jacaranda"],
      [-2.0, 15.6, "primavera"],
      [9.5, 15.6, "jade"],
      [24.0, 15.6, "jacaranda"],
      // South outer +Z banqueta (Z = +40.8, strictly clear of entrance_main X=0!)
      [-24.5, 40.8, "primavera"],
      [-10.2, 40.8, "jacaranda"],
      [24.5, 40.8, "primavera"],
      [9.0, 40.8, "jade"],
    ];

    for (let i = 0; i < treePits.length; i++) {
      const [tx, tz, kind] = treePits[i];
      poolWell.get(400).addRing(tx, 0.16, tz, 0.72, 1.05, 0.24, 12, colCantera, { groundY: 0.16 });
      poolGrate.get(400).addRing(tx, 0.166, tz, 0.26, 0.70, 0.022, 12, colBronze, { groundY: 0.16 });

      const foliageCol =
        kind === "jacaranda"
          ? i % 2 === 0 ? colJacaranda : colJacarandaLight
          : kind === "primavera"
            ? colPrimavera
            : colFoliage;

      const isOuter = Math.abs(tz) > 35;
      poolTrees.get(6000).addTreeCluster(
        tx,
        0.16,
        tz,
        1,
        0.0,
        isOuter ? 6.6 + (i % 2) * 0.7 : 7.6 + (i % 3) * 0.8,
        colParota,
        foliageCol,
        {
          seed: 6800 + i * 71,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: 0.16,
        }
      );
    }

    // Raised curb-enclosed planter bed on the central Av. Vallarta camellon (low ornamental shrubs & agaves)
    const mbW = poolWell.get(1000);
    const mbP = poolTrees.get(6000);
    for (const bx of [-17.5, -6.0, 6.0, 17.5]) {
      mbW.addBox(bx, 0.28, 0, 8.6, 0.24, 1.9, colTerracotta, { groundY: 0.16 });
      for (let k = -3; k <= 3; k++) {
        const px = bx + k * 1.15;
        const isAgave = (k + Math.round(bx)) % 2 === 0;
        mbP.addSphere(
          px,
          isAgave ? 0.54 : 0.62,
          0,
          isAgave ? 0.42 : 0.48,
          isAgave ? 0.26 : 0.34,
          isAgave ? 0.42 : 0.46,
          5,
          7,
          isAgave ? colAgave : colJade,
          { groundY: 0.36 }
        );
      }
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // Helper: Sculpted balcony with planter trough & warm soffit cove
  const addBalcony = (pools, bx, by, bz, nx, nz) => {
    const yaw = Math.atan2(nx, nz);
    const mbSt = pools.stone.get(200);
    const mbGl = pools.glass.get(120);
    const mbBz = pools.bronze.get(900);
    const mbPl = pools.plant.get(400);
    const mbOl = pools.glow.get(120);

    mbGl.addBox(bx + nx * 0.04, by + 1.08, bz + nz * 0.04, 2.0, 2.05, 0.08, colAmber, { yaw, groundY: by });
    mbBz.addBox(bx + nx * 0.07, by + 1.08, bz + nz * 0.07, 0.07, 2.05, 0.12, colCharcoal, { yaw, groundY: by });

    mbSt.addBox(bx + nx * 0.48, by + 0.08, bz + nz * 0.48, 2.52, 0.16, 0.96, colWhite, { yaw, groundY: by });
    mbOl.addBox(bx + nx * 0.80, by - 0.01, bz + nz * 0.80, 2.0, 0.02, 0.05, colAmber, {
      yaw,
      groundY: by - 0.1,
      aoStrength: 0.04,
    });

    const plX = bx + nx * 0.72 + nz * 0.72;
    const plZ = bz + nz * 0.72 - nx * 0.72;
    mbSt.addBox(plX, by + 0.30, plZ, 0.74, 0.30, 0.30, colTerracotta, { yaw, groundY: by });
    mbPl.addSphere(plX, by + 0.54, plZ, 0.24, 0.18, 0.20, 5, 7, colFoliage, { groundY: by + 0.3 });

    const rxL = bx + nx * 0.90 - nz * 1.18;
    const rzL = bz + nz * 0.90 + nx * 1.18;
    const rxR = bx + nx * 0.90 + nz * 1.18;
    const rzR = bz + nz * 0.90 - nx * 1.18;
    mbBz.addTube([[bx + nx * 0.06 - nz * 1.18, by + 0.98, bz + nz * 0.06 + nx * 1.18], [rxL, by + 0.98, rzL], [rxR, by + 0.98, rzR], [bx + nx * 0.06 + nz * 1.18, by + 0.98, bz + nz * 0.06 - nx * 1.18]], 0.024, 5, colSteelDark, { groundY: by });
    for (let sp = -2; sp <= 2; sp++) {
      const t = (sp + 2) / 4;
      mbBz.addCylinder(rxL + (rxR - rxL) * t, by + 0.16, rzL + (rzR - rzL) * t, 0.015, 0.015, 0.82, 5, colBronze, { groundY: by, capTop: false, capBottom: false });
    }
  };

  // Helper: Recessed ground retail window or vehicular porton
  const addGroundBay = (pools, wx, wz, nx, nz, isPorton = false) => {
    const yaw = Math.atan2(nx, nz);
    if (isPorton) {
      pools.wood.get(200).addBox(wx + nx * 0.06, 1.56, wz + nz * 0.06, 4.10, 2.80, 0.14, colParota, { yaw, groundY: 0.16 });
      pools.stone.get(160).addBox(wx + nx * 0.14, 3.06, wz + nz * 0.14, 4.45, 0.24, 0.34, colCantera, { yaw, groundY: 2.9 });
    } else {
      pools.glass.get(120).addBox(wx + nx * 0.04, 1.88, wz + nz * 0.04, 2.60, 2.82, 0.08, colAmber, { yaw, groundY: 0.16 });
      pools.bronze.get(160).addBox(wx + nx * 0.42, 3.44, wz + nz * 0.42, 2.90, 0.12, 0.84, colCharcoal, { yaw, groundY: 3.1 });
      pools.stone.get(120).addBox(wx + nx * 0.10, 0.36, wz + nz * 0.10, 2.75, 0.38, 0.24, colCantera, { yaw, groundY: 0.16 });
    }
  };

  // Helper: Build a full multi-volume stepped block (North or South)
  const buildSteppedBlock = (grpName, vols, zFront, zBack, hasMainEntranceCutout) => {
    const grp = scene.createMeshGroup(grpName);
    const pools = {
      wall: createPrimPool(grp, matFacadeStucco, `${grpName}_walls`),
      stone: createPrimPool(grp, matConcreteCantera, `${grpName}_trim`),
      wood: createPrimPool(grp, matTerracottaParota, `${grpName}_wood_fins`),
      bronze: createPrimPool(grp, matSteelBronze, `${grpName}_iron`),
      glass: createPrimPool(grp, matWarmGlass, `${grpName}_glazing`),
      plant: createPrimPool(grp, matBotanical, `${grpName}_planters`),
      glow: createPrimPool(grp, matWarmOled, `${grpName}_coves`),
    };

    const zMin = Math.min(zFront, zBack);
    const zMax = Math.max(zFront, zBack);
    const depth = zMax - zMin;
    const zMid = (zMin + zMax) * 0.5;
    const frontDir = zFront > zBack ? 1 : -1;
    const backDir = -frontDir;

    // Main Entrance opening on South block +Z face at Z = +39.0: X in [-1.80, +1.80], Y in [0.16, 4.06]
    const isMainCutout = (x, y) => hasMainEntranceCutout && Math.abs(x) <= 1.82 && y <= 4.08;

    for (const vol of vols) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const isCutoutVol = hasMainEntranceCutout && vol.x0 <= 0 && vol.x1 >= 0;
      const nuX = isCutoutVol ? 21 : Math.max(8, Math.round(w * 0.75));
      const nvY = isCutoutVol ? 19 : Math.max(8, Math.round(vol.h * 0.7));

      // Front wall (with clean skipCell doorway cutout if South +Z center volume!)
      addParametricPatch(
        pools.wall,
        nuX,
        nvY,
        (u, v) => [vol.x0 + u * w, 0.16 + v * vol.h, zFront + frontDir * (0.02 * Math.max(0, Math.sin(u * w * Math.PI * 1.5)))],
        (_u, v) => (0.16 + v * vol.h < 0.95 ? colCantera : vol.wall),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          flip: frontDir < 0,
          skipCell: (uMid, vMid) => isMainCutout(vol.x0 + uMid * w, 0.16 + vMid * vol.h),
        }
      );

      // Rear wall (Av. Vallarta side for both blocks!)
      addParametricPatch(
        pools.wall,
        Math.max(8, Math.round(w * 0.75)),
        Math.max(8, Math.round(vol.h * 0.7)),
        (u, v) => [vol.x1 - u * w, 0.16 + v * vol.h, zBack + backDir * (0.02 * Math.max(0, Math.sin(u * w * Math.PI * 1.5)))],
        (_u, v) => (0.16 + v * vol.h < 0.95 ? colCantera : shadeColor(vol.wall, 0.96)),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          flip: backDir > 0,
        }
      );

      // Side partition walls between stepped volumes
      const mbSide = pools.wall.get(256);
      mbSide.addBox(vol.x0 + 0.14, 0.16 + vol.h * 0.5, zMid, 0.24, vol.h, depth, vol.wall, { groundY: 0.16 });
      mbSide.addBox(vol.x1 - 0.14, 0.16 + vol.h * 0.5, zMid, 0.24, vol.h, depth, vol.wall, { groundY: 0.16 });

      // Floor stringcourses & mitered cornice molding
      const mbSt = pools.stone.get(1800);
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (hasMainEntranceCutout && fy < 4.5 && vol.x0 <= 0 && vol.x1 >= 0) {
          // Split floor band cleanly around entrance_main doorway!
          mbSt.addBox(-4.65, fy, zFront + frontDir * 0.14, 5.5, 0.20, 0.26, vol.trim, { groundY: 3.0 });
          mbSt.addBox(4.65, fy, zFront + frontDir * 0.14, 5.5, 0.20, 0.26, vol.trim, { groundY: 3.0 });
        } else {
          mbSt.addBox(cx, fy, zFront + frontDir * 0.14, w + 0.08, 0.20, 0.26, vol.trim, { groundY: 3.0 });
        }
        mbSt.addBox(cx, fy, zBack + backDir * 0.14, w + 0.08, 0.20, 0.26, vol.trim, { groundY: 3.0 });
      }
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.34, zMid, 0, 0.40, null, vol.trim, {
        wrapRect: [w + 0.10, depth + 0.10],
        height: 0.36,
        groundY: vol.h,
      });
    }

    // Authentic Av. Vallarta ground-floor arcade colonnade (portales) along the avenue side!
    const aveZ = zBack + backDir * 0.65;
    pools.stone.get(6000).addArcadeRow(0, 0.16, aveZ, 9, 4.4, 3.85, 0.72, 0.56, colCantera, {
      segs: 8,
      groundY: 0.16,
    });

    // Vertical parota brise-soleil fins on upper central facade bays
    const mbFn = pools.wood.get(4000);
    for (const [xA, xB, yA, yB] of [[-17.2, -8.2, 4.4, 12.6], [-6.4, 6.4, 5.2, 15.2], [8.2, 17.2, 4.4, 12.4]]) {
      for (let fx = xA; fx <= xB; fx += 0.95) {
        if (Math.abs(fx) < 2.2) continue;
        mbFn.addCylinder(fx, yA, zBack + backDir * 0.18, 0.055, 0.055, yB - yA, 5, colParotaWarm, {
          groundY: yA,
          capTop: false,
          capBottom: false,
        });
      }
    }

    // Ground bays & portones aligned strictly with drivewaySpec!
    for (const bx of [-24.5, -14.0, -5.2, 5.2, 14.0, 24.5]) {
      const dwFront = isInDriveway(bx, zFront + frontDir * 1.0);
      const dwBack = isInDriveway(bx, zBack + backDir * 1.0);
      addGroundBay(pools, bx, zFront, 0, frontDir, Boolean(dwFront));
      addGroundBay(pools, bx, zBack, 0, backDir, Boolean(dwBack));
    }

    // Upper stepped balconies on both long facades
    for (const bx of [-25.0, -19.8, -14.5, -9.2, -4.4, 0.0, 4.4, 9.2, 14.5, 19.8, 25.0]) {
      const vol = vols.find((v) => bx >= v.x0 && bx <= v.x1) || vols[2];
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (hasMainEntranceCutout && Math.abs(bx) < 2.6 && fy < 5.2) continue;
        addBalcony(pools, bx, fy, zFront, 0, frontDir);
        addBalcony(pools, bx, fy, zBack, 0, backDir);
      }
    }

    // East (+29) & West (-29) end facades
    for (const [sx, vol] of [[-1, vols[0]], [1, vols[4]]]) {
      const xFace = sx * 29.0;
      addParametricPatch(
        pools.wall,
        16,
        12,
        (u, v) => [xFace, 0.16 + v * vol.h, sx > 0 ? zMax - u * depth : zMin + u * depth],
        (_u, v) => (0.16 + v * vol.h < 0.95 ? colCantera : vol.wall),
        { groundY: 0.16, uvScaleU: depth * 0.5, uvScaleV: vol.h * 0.5 }
      );
      for (const ez of [zMid - 6.0, zMid, zMid + 6.0]) {
        addGroundBay(pools, xFace, ez, sx, 0, false);
        for (let f = 1; f < vol.floors; f++) {
          addBalcony(pools, xFace, 0.16 + f * (vol.h / vol.floors), ez, sx, 0);
        }
      }
    }

    nodeMap.set(grpName, scene.addNode({ name: grpName, mesh: grp.index }));
  };

  // 5. North_Facade_Block_Stepped (Z in [-39.0, -18.5], Av. Vallarta side at -18.5)
  buildSteppedBlock("North_Facade_Block_Stepped", northVols, -39.0, -18.5, false);

  // 6. South_Facade_Block_Stepped (Z in [+18.5, +39.0], outer +Z facade at +39.0 with hollow cutout!)
  buildSteppedBlock("South_Facade_Block_Stepped", southVols, 39.0, 18.5, true);

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on South block +Z face: X=0, Z=+39.0)
  //    Clear opening: X in [-1.80, +1.80] (3.60m W >= 2.8m) x Y in [0.16, 4.06] (3.90m H >= 3.4m)
  //    Hollow walkable vestibule: X in [-5.4, +5.4], Z in [+32.6, +39.0] (6.40m D >= 4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcreteCantera, "vallarta_main_portal_stone");
    const poolWood = createPrimPool(grp, matTerracottaParota, "vallarta_main_portal_parota");
    const poolBronze = createPrimPool(grp, matSteelBronze, "vallarta_main_portal_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "vallarta_main_open_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "vallarta_main_foyer_lighting");

    const fz = 39.0;
    const mbSt = poolStone.get(4000);
    const mbWd = poolWood.get(3000);
    const mbBz = poolBronze.get(3000);
    const mbGl = poolGlass.get(1000);
    const mbGlw = poolGlow.get(2500);

    // Exterior flush travertine threshold mat
    mbSt.addBox(0.0, 0.163, fz + 0.40, 4.40, 0.012, 1.15, colWhite, { groundY: 0.16 });

    // Sculpted fluted cantera jamb pilasters flanking open doorway (inner clearance = 3.60 m!)
    for (const side of [-1, 1]) {
      mbSt.addBox(side * 1.96, 2.11, fz - 0.10, 0.30, 3.90, 0.68, colCantera, { groundY: 0.16 });
      mbSt.addCylinder(side * 2.18, 0.16, fz + 0.28, 0.30, 0.27, 3.92, 18, colWhite, {
        flutes: 10,
        fluteDepth: 0.075,
        rings: 3,
        groundY: 0.16,
      });
      // Swung-open bronze & glass pivot doors folded flush against interior jambs
      mbGl.addBox(side * 1.72, 2.02, fz - 0.80, 0.05, 3.68, 1.48, colAmber, { groundY: 0.16 });
      mbBz.addBox(side * 1.72, 2.02, fz - 1.54, 0.08, 3.72, 0.08, colBronze, { groundY: 0.16 });
      mbBz.addCylinder(side * 1.62, 1.15, fz - 1.28, 0.020, 0.020, 1.48, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered steel-and-parota marquee canopy strictly ABOVE Y = 4.08 m!
    mbBz.addBox(0.0, 4.26, fz + 0.96, 5.80, 0.32, 2.25, colSteelDark, { groundY: 4.06 });
    mbWd.addBox(0.0, 4.48, fz + 0.96, 5.98, 0.14, 2.38, colParota, { groundY: 4.2 });
    for (let s = -11; s <= 11; s++) {
      mbWd.addBox(s * 0.25, 4.09, fz + 0.96, 0.10, 0.05, 2.08, colParotaWarm, { groundY: 4.06 });
    }
    mbBz.addBox(0.0, 4.78, fz + 2.08, 4.20, 0.42, 0.10, colSteelDark, { groundY: 4.5 });
    mbGlw.addBox(0.0, 4.78, fz + 2.14, 3.92, 0.24, 0.03, colSignOrange, { groundY: 4.5, aoStrength: 0.02 });

    // Walkable 6.40m-deep hollow lobby vestibule (X: -5.4..+5.4, Z: +32.6..+39.0)
    addParametricPatch(
      poolStone,
      16,
      10,
      (u, v) => [-5.4 + u * 10.8, 0.164, 32.6 + v * 6.4],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 6)) % 2 === 0 ? colWhite : colCantera),
      { groundY: 0.16, uvScaleU: 5.4, uvScaleV: 3.2 }
    );
    // Ribbed acoustic parota vestibule ceiling (Y = 4.20..4.42m)
    addParametricPatch(
      poolWood,
      20,
      8,
      (u, v) => [-5.4 + u * 10.8, 4.22 + 0.18 * Math.sin(u * Math.PI * 8), 32.6 + v * 6.4],
      colParotaWarm,
      { groundY: 4.0, flip: true, uvScaleU: 5, uvScaleV: 3 }
    );

    // Vestibule perimeter walls (West X=-5.4, East X=+5.4, Rear Z=+32.6)
    mbSt.addBox(-5.30, 2.24, 35.8, 0.22, 4.16, 6.4, colCream, { groundY: 0.16 });
    mbSt.addBox(5.30, 2.24, 35.8, 0.22, 4.16, 6.4, colCream, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.24, 32.68, 10.8, 4.16, 0.22, colParota, { groundY: 0.16 });

    // Concierge desk (West) & visitor bench (East), central 3.6m walkway unobstructed
    mbSt.addCylinder(-3.6, 0.16, 35.5, 0.96, 0.96, 1.06, 16, colCantera, { flutes: 10, fluteDepth: 0.05, groundY: 0.16 });
    mbWd.addCylinder(-3.6, 1.22, 35.5, 1.06, 1.06, 0.07, 16, colParota, { groundY: 1.1 });
    mbWd.addBox(3.7, 0.42, 35.6, 0.90, 0.48, 2.90, colTerracotta, { groundY: 0.16 });
    mbSt.addCylinder(2.6, 0.16, 35.6, 0.50, 0.46, 0.36, 14, colWhite, { groundY: 0.16 });

    // Rear twin bronze elevator doors & warm accent cove
    for (const ex of [-1.45, 1.45]) {
      mbBz.addBox(ex, 1.56, 32.84, 1.42, 2.76, 0.12, colBronze, { groundY: 0.16 });
      mbBz.addBox(ex, 1.54, 32.91, 1.16, 2.60, 0.05, colSteelDark, { groundY: 0.16 });
    }
    mbGlw.addBox(0.0, 3.25, 32.86, 4.80, 0.07, 0.06, colAmber, { groundY: 3.1, aoStrength: 0.02 });

    // Twin warm OLED ring chandeliers inside vestibule
    for (const cz of [34.4, 37.0]) {
      mbBz.addCylinder(0.0, 3.50, cz, 0.024, 0.024, 0.72, 6, colBronze, { groundY: 3.3 });
      mbGlw.addRing(0.0, 3.44, cz, 0.72, 0.82, 0.06, 20, colAmber, { groundY: 3.3, aoStrength: 0.02 });
      mbGlw.addRing(0.0, 3.24, cz, 0.36, 0.44, 0.05, 16, colSignOrange, { groundY: 3.1, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (10 roofs, parapets, skylights, solar heaters, tinacos & screened HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerracottaParota, "vallarta_azotea_decks_tiles");
    const poolParapet = createPrimPool(grp, matFacadeStucco, "vallarta_azotea_parapets");
    const poolStone = createPrimPool(grp, matConcreteCantera, "vallarta_azotea_copings");
    const poolMetal = createPrimPool(grp, matSteelBronze, "vallarta_azotea_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matWarmGlass, "vallarta_azotea_skylights");

    const allRoofs = [
      ...northVols.map((v, i) => ({ v, zMin: -39.0, zMax: -18.5, idx: i })),
      ...southVols.map((v, i) => ({ v, zMin: 18.5, zMax: 39.0, idx: i + 5 })),
    ];

    for (const { v, zMin, zMax, idx } of allRoofs) {
      const w = v.x1 - v.x0;
      const cx = (v.x0 + v.x1) * 0.5;
      const d = zMax - zMin;
      const cz = (zMin + zMax) * 0.5;
      const ry = 0.16 + v.h;

      // Elastomeric white or terracotta waterproof deck
      poolDeck.get(120).addBox(cx, ry + 0.04, cz, w - 0.5, 0.08, d - 0.5, idx % 2 === 0 ? colWhite : colTerracotta, { groundY: ry });

      // Perimeter parapets + coping stones
      const mbP = poolParapet.get(600);
      const mbS = poolStone.get(600);
      const ph = 0.96;
      mbP.addBox(cx, ry + ph * 0.5, zMax - 0.16, w, ph, 0.28, v.wall, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, zMin + 0.16, w, ph, 0.28, v.wall, { groundY: ry });
      mbP.addBox(v.x0 + 0.16, ry + ph * 0.5, cz, 0.28, ph, d, v.wall, { groundY: ry });
      mbP.addBox(v.x1 - 0.16, ry + ph * 0.5, cz, 0.28, ph, d, v.wall, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, zMax - 0.16, w + 0.08, 0.08, 0.36, colWhite, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, zMin + 0.16, w + 0.08, 0.08, 0.36, colWhite, { groundY: ry });

      // Terracotta barrel-tile penthouse accents on lower flanking blocks
      if (v.tile) {
        poolDeck.get(2200).addPitchedTileRoof(cx, ry + 0.08, cz, w * 0.62, 1.35, d * 0.44, colBrickDeep, {
          tilePitch: 0.58,
          maxCourses: 12,
          ridgeAlong: "x",
          groundY: ry,
        });
      }

      // Glazed pyramid skylight
      mbS.addBox(cx, ry + 0.22, cz + 2.8, 2.8, 0.34, 3.0, colWhite, { groundY: ry });
      poolGlass.get(400).addLathe(cx, ry + 0.39, cz + 2.8, [[1.62, 0], [0.95, 0.42], [0.0, 0.72]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.38,
      });

      // Screened HVAC units with top fan rings
      const mbMt = poolMetal.get(2400);
      mbMt.addBox(cx - w * 0.24, ry + 0.56, cz - 3.6, 2.2, 0.96, 1.6, colCantera, { groundY: ry });
      mbMt.addRing(cx - w * 0.24, ry + 1.05, cz - 3.6, 0.22, 0.46, 0.06, 12, colSteelDark, { groundY: ry + 1.0 });
      // Louvered acoustic screen around HVAC
      for (let lx = -1.4; lx <= 1.4; lx += 0.7) {
        mbMt.addBox(cx - w * 0.24 + lx, ry + 0.62, cz - 2.4, 0.52, 1.08, 0.08, colCharcoal, { groundY: ry });
      }

      // Solar thermal water heaters (tilted collector + cylindrical tank)
      mbMt.addBox(cx + w * 0.16, ry + 0.32, cz - 5.2, 2.8, 0.12, 1.7, colCharcoal, { groundY: ry });
      mbMt.addCylinder(cx + w * 0.16, ry + 0.56, cz - 6.0, 0.28, 0.28, 1.6, 10, colWhite, { groundY: ry + 0.4 });
      mbMt.addBox(cx + w * 0.16, ry + 0.76, cz - 4.8, 2.6, 0.08, 1.4, colBronze, { yaw: 0, groundY: ry + 0.6 });

      // Elevated Tinaco water tank on steel tripod frame
      mbMt.addBox(cx + w * 0.28, ry + 0.34, cz - 1.2, 1.12, 0.52, 1.12, colSteelDark, { groundY: ry });
      mbS.addLathe(
        cx + w * 0.28,
        ry + 0.60,
        cz - 1.2,
        [[0.48, 0], [0.54, 0.36], [0.50, 0.72], [0.53, 0.98], [0.22, 1.26], [0.0, 1.32]],
        14,
        idx % 2 === 0 ? colCharcoal : colCantera,
        { groundY: ry + 0.55 }
      );
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Avenue standards, bollards, benches, bus shelter & Vallarta totems)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matSteelBronze, "vallarta_lamps_bollards_shelter");
    const poolWood = createPrimPool(grp, matTerracottaParota, "vallarta_promenade_benches");
    const poolGlass = createPrimPool(grp, matWarmGlass, "vallarta_shelter_glass");
    const poolGlow = createPrimPool(grp, matWarmOled, "vallarta_lamps_signage_amber");

    const mbMt = poolMetal.get(16000);
    const mbWd = poolWood.get(3000);
    const mbGl = poolGlass.get(800);
    const mbGlw = poolGlow.get(6000);

    // Central camellon twin-arm Av. Vallarta streetlamp standards (Y = 0.16..7.2m)
    for (const lx of [-20.0, -8.0, 4.0, 16.0]) {
      mbMt.addLathe(lx, 0.16, 0, [[0.24, 0], [0.20, 0.4], [0.13, 0.8], [0.10, 6.6]], 10, colCharcoal, { groundY: 0.16 });
      for (const sz of [-1, 1]) {
        mbMt.addTube([[lx, 6.4, 0], [lx, 6.8, sz * 1.1], [lx, 6.7, sz * 1.85]], 0.045, 6, colBronze, { groundY: 6.2 });
        mbGlw.addBox(lx, 6.62, sz * 1.92, 0.56, 0.10, 0.30, colAmber, { groundY: 6.4, aoStrength: 0.02 });
      }
    }

    // Pedestrian-scale streetlamps along outer & Av. Vallarta sidewalks (clear of entrance_main X=0!)
    const pedLamps = [
      [-26.5, -14.2], [-18.5, -14.2], [-4.5, -14.2], [7.5, -14.2], [20.5, -14.2],
      [-26.5, 14.2], [-6.5, 14.2], [5.5, 14.2], [18.5, 14.2], [26.5, 14.2],
      [-20.5, 42.2], [-5.2, 42.2], [5.2, 42.2], [20.5, 42.2],
      [-20.5, -42.2], [-4.5, -42.2], [12.0, -42.2], [20.5, -42.2],
    ];
    for (const [lx, lz] of pedLamps) {
      mbMt.addLathe(lx, 0.16, lz, [[0.18, 0], [0.16, 0.25], [0.10, 0.55], [0.08, 4.1]], 10, colSteelDark, { groundY: 0.16 });
      mbMt.addTube([[lx, 4.2, lz], [lx, 4.5, lz + (lz > 0 ? -0.45 : 0.45)]], 0.026, 6, colBronze, { groundY: 4.1 });
      mbGlw.addLathe(lx, 4.18, lz + (lz > 0 ? -0.52 : 0.52), [[0.0, 0], [0.16, 0.12], [0.19, 0.26], [0.08, 0.36], [0.0, 0.38]], 10, colAmber, { groundY: 4.1, aoStrength: 0.03 });
    }

    // Steel protective bollards around corner ADA ramps (leaving entrance_main open!)
    for (const sx of [-1, 1]) {
      for (const cz of [-42.8, -14.2, 14.2, 42.8]) {
        for (const off of [-1.2, 1.2]) {
          mbMt.addCylinder(sx * (28.5 + off * 0.1), 0.16, cz, 0.085, 0.08, 0.88, 8, colCharcoal, { groundY: 0.16 });
          mbGlw.addRing(sx * (28.5 + off * 0.1), 0.90, cz, 0.072, 0.086, 0.06, 8, colSignOrange, { groundY: 0.8, aoStrength: 0.03 });
        }
      }
    }

    // Parota-slatted promenade benches along Av. Vallarta & outer plaza
    for (const [bx, bz] of [[-18.0, 17.0], [16.5, 17.0], [-4.0, -17.0], [8.5, -17.0], [-16.0, 40.2], [6.5, 40.2]]) {
      mbWd.addBox(bx, 0.52, bz, 2.1, 0.09, 0.56, colParotaWarm, { groundY: 0.16 });
      mbWd.addBox(bx, 0.78, bz + (bz > 0 ? -0.22 : 0.22), 2.1, 0.36, 0.07, colParota, { groundY: 0.4 });
      mbMt.addBox(bx - 0.86, 0.34, bz, 0.10, 0.36, 0.50, colSteelDark, { groundY: 0.16 });
      mbMt.addBox(bx + 0.86, 0.34, bz, 0.10, 0.36, 0.50, colSteelDark, { groundY: 0.16 });
    }

    // Av. Vallarta transit bus-stop shelter on South avenue banqueta (X = +3.5, Z = +15.1)
    mbMt.addBox(3.5, 2.75, 15.1, 5.2, 0.14, 1.85, colCharcoal, { groundY: 2.6 });
    for (const sx of [-2.3, 0.0, 2.3]) {
      mbMt.addCylinder(3.5 + sx, 0.16, 15.8, 0.07, 0.07, 2.55, 8, colBronze, { groundY: 0.16 });
    }
    mbGl.addBox(3.5, 1.48, 15.84, 4.6, 2.25, 0.06, colAmber, { groundY: 0.3 });
    mbGlw.addBox(3.5, 2.66, 14.18, 4.4, 0.16, 0.08, colAmber, { groundY: 2.5, aoStrength: 0.02 });
    mbWd.addBox(3.5, 0.52, 15.45, 3.4, 0.08, 0.48, colParotaWarm, { groundY: 0.16 });

    // Av. Vallarta signage totems & retail blade signs (warm amber/jade Zero-Blue!)
    for (const [tx, tz] of [[-26.2, 14.8], [26.2, -14.8]]) {
      mbMt.addBox(tx, 1.75, tz, 0.72, 3.18, 0.22, colJade, { groundY: 0.16 });
      mbMt.addBox(tx, 0.32, tz, 0.90, 0.32, 0.36, colCantera, { groundY: 0.16 });
      mbGlw.addBox(tx, 2.86, tz + (tz > 0 ? 0.12 : -0.12), 0.56, 0.42, 0.03, colSignOrange, { groundY: 2.4, aoStrength: 0.02 });
      mbGlw.addBox(tx, 2.05, tz + (tz > 0 ? 0.12 : -0.12), 0.52, 0.90, 0.03, colAmber, { groundY: 1.5, aoStrength: 0.02 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Assemble scene hierarchy with exact unique node names
  const nonRootRequired = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootRequired.includes("entrance_main")
    ? nonRootRequired
    : [...nonRootRequired, "entrance_main"];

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
  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: 0,
      localZ: 39.0,
      widthM: 3.6,
      heightM: 3.9,
      hollowDepthM: 6.4,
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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC68();
