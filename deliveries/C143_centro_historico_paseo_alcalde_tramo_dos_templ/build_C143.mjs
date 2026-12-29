#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C143
 * Centro Historico Paseo Alcalde Tramo Dos Templos (Guadalajara, Jalisco)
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
const SHARD_ID = "C143";
const BUILDER_NAME = "build_C143.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Paseo Fray Antonio Alcalde";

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

/**
 * Add a sloped convex wedge / apron quad prism with nonzero thickness.
 * Front edge zF at yF -> back edge zB at yB (or along X when axis="x").
 */
function addSlopedSlab(mb, x0, x1, z0, z1, y00, y10, y11, y01, col, opts = {}) {
  const base = opts.baseY ?? 0.012;
  const p00T = [x0, y00, z0];
  const p10T = [x1, y10, z0];
  const p11T = [x1, y11, z1];
  const p01T = [x0, y01, z1];
  const p00B = [x0, base, z0];
  const p10B = [x1, base, z0];
  const p11B = [x1, base, z1];
  const p01B = [x0, base, z1];

  mb.addFlatQuad(p01T, p11T, p10T, p00T, col, opts); // +Y sloped top
  if (y01 - base > 0.008 || y11 - base > 0.008) {
    mb.addFlatQuad(p01B, p11B, p11T, p01T, shadeColor(col, 0.88), opts); // +Z
  }
  if (y00 - base > 0.008 || y10 - base > 0.008) {
    mb.addFlatQuad(p10B, p00B, p00T, p10T, shadeColor(col, 0.88), opts); // -Z
  }
  if (y10 - base > 0.008 || y11 - base > 0.008) {
    mb.addFlatQuad(p11B, p10B, p10T, p11T, shadeColor(col, 0.86), opts); // +X
  }
  if (y00 - base > 0.008 || y01 - base > 0.008) {
    mb.addFlatQuad(p00B, p01B, p01T, p00T, shadeColor(col, 0.86), opts); // -X
  }
}

/**
 * Deterministic PRNG for organic tree bough variation (reproducible builds).
 */
function mulberry32(seed) {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build a lush single-stem Guadalajara canopy tree (Jacaranda warm-blossom variant or Primavera / Ficus)
 * with flared trunk, secondary branches, and multi-tiered irregular foliage/blossom crown.
 */
function addPlazaTree(poolWood, poolFoliage, tx, y0, tz, height, seed, trunkCol, primaryCol, accentCol) {
  const rand = mulberry32(seed);
  const mbW = poolWood.get(400);
  const mbF = poolFoliage.get(900);

  const h = height * (0.90 + 0.18 * rand());
  const trunkH = h * (0.42 + 0.06 * rand());
  const rBot = clamp(h * 0.044, 0.18, 0.42);
  const rTop = rBot * 0.54;

  // Flared root collar & curved main trunk
  mbW.addLathe(
    tx,
    y0,
    tz,
    [
      [rBot * 1.32, 0.0],
      [rBot * 1.05, 0.42],
      [rBot * 0.86, trunkH * 0.45],
      [rTop, trunkH],
    ],
    6,
    shadeColor(trunkCol, 0.90 + 0.14 * rand()),
    { groundY: y0 }
  );

  const boughs = 4;
  const spreadR = h * (0.28 + 0.06 * rand());
  for (let b = 0; b < boughs; b++) {
    const ba = (Math.PI * 2 * b) / boughs + (rand() - 0.5) * 0.45;
    const reach = spreadR * (0.68 + 0.34 * rand());
    const startY = y0 + trunkH * (0.72 + 0.22 * rand());
    const midY = y0 + trunkH + h * (0.14 + 0.06 * rand());
    const endY = y0 + trunkH + h * (0.24 + 0.14 * rand());
    const mx = tx + Math.cos(ba) * reach * 0.55;
    const mz = tz + Math.sin(ba) * reach * 0.55;
    const ex = tx + Math.cos(ba) * reach;
    const ez = tz + Math.sin(ba) * reach;

    mbW.addTube(
      [[tx, startY, tz], [mx, midY, mz], [ex, endY, ez]],
      rTop * 0.44,
      4,
      shadeColor(trunkCol, 0.95),
      { groundY: y0 }
    );

    const lobeR = spreadR * (0.50 + 0.18 * rand());
    const lobeCol = b % 2 === 0 ? primaryCol : accentCol;
    mbF.addSphere(
      ex,
      endY + lobeR * 0.26,
      ez,
      lobeR * (0.95 + 0.15 * rand()),
      lobeR * (0.58 + 0.14 * rand()),
      lobeR * (0.95 + 0.15 * rand()),
      5,
      6,
      shadeColor(lobeCol, 0.86 + 0.22 * rand()),
      { groundY: y0 }
    );
  }

  // Central layered upper crown
  const crownR = spreadR * (0.64 + 0.10 * rand());
  mbF.addSphere(
    tx,
    y0 + h - crownR * 0.62,
    tz,
    crownR * 1.18,
    crownR * 0.64,
    crownR * 1.12,
    5,
    6,
    shadeColor(primaryCol, 1.04),
    { groundY: y0 }
  );
}

function buildC143() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C143_Paseo_Alcalde_Tramo_Dos_Templos");

  // Warm Zero-Blue Guadalajara Centro Historico PBR Materials
  const matRoad = scene.addMaterial("Calzada_Basalto_Asfalto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matCantera = scene.addMaterial("Cantera_Y_Banquetas_Alcalde", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matStucco = scene.addMaterial("Fachadas_Estuco_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matTerracottaWood = scene.addMaterial("Teja_Barro_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matIronBronze = scene.addMaterial("Herreria_Forjada_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Historico", {
    baseColorFactor: [0.34, 0.27, 0.19, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_Alcalde", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.56, 0.14],
    doubleSided: true,
  });
  const matJadeSign = scene.addMaterial("Senaletica_Verde_Jade_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.34,
  });

  // Palette from WORK_QUEUE.json (#DFC5A2, #C9A173, #8E4B32, #3A3632, #2D6A4F, #FFB74D) + harmonious warm tones
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraWarm = hexToLinear("#C9A173");
  const colTerracotta = hexToLinear("#8E4B32");
  const colTerracottaBright = hexToLinear("#A85838");
  const colBasalt = hexToLinear("#3A3632");
  const colAsphalt = hexToLinear("#2C2926");
  const colCobbleWarm = hexToLinear("#635246");
  const colCobbleDark = hexToLinear("#4A3F38");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colTactile = hexToLinear("#E69D2E");
  const colIvory = hexToLinear("#F2E8D8");
  const colOchre = hexToLinear("#D5AE78");
  const colRoseStucco = hexToLinear("#C58468");
  const colParota = hexToLinear("#643D24");
  const colParotaLight = hexToLinear("#8C5736");
  const colBronze = hexToLinear("#9E7142");
  const colIron = hexToLinear("#26221F");
  const colSoil = hexToLinear("#4A3628");
  const colFoliageDeep = hexToLinear("#2D6A4F");
  const colFoliageMid = hexToLinear("#457E53");
  const colPrimavera = hexToLinear("#F0B038");
  const colPrimaveraWarm = hexToLinear("#FFB74D");
  // Warm plum-rose jacaranda blossom shade (strictly R > B for Zero-Blue OLED hygiene)
  const colJacarandaRose = hexToLinear("#A65E72");
  const colJacarandaLight = hexToLinear("#BE7484");
  const colConcreteWalk = hexToLinear("#D3C5B0");
  const colConcreteAlt = hexToLinear("#C4B49C");

  // =========================================================================
  // Spatial Layout (68m X x 92m Z x <=18m Y, grounded strictly at Y = 0.0000m):
  //   X in [-34.0, +34.0], Z in [-46.0, +46.0]
  //   - Front (+Z) Paseo Alcalde Roadway:       Z in [+40.5, +46.0] (5.5m)
  //   - South Block Front (+Z) Banqueta:        Z in [+36.0, +40.5] (4.5m, Y=0.16m)
  //   - South_Facade_Block_Stepped:             X in [-26.5, +26.5], Z in [+14.5, +36.0]
  //     -> entrance_main open portal at (0.0, +36.0), facing +Z!
  //        Clear opening: X in [-2.0, +2.0] (4.0m), Y in [0.16, 4.76] (4.6m)
  //        Hollow walkable vestibule: X in [-4.5, +4.5], Z in [+28.8, +36.0] (7.2m deep)
  //   - South Central Paseo Esplanade:          Z in [+5.5, +14.5]  (9.0m, Y=0.16m)
  //   - Central Historic Calzada (Road):        Z in [-5.5, +5.5]   (11.0m)
  //   - North Central Paseo Esplanade:          Z in [-14.5, -5.5]  (9.0m, Y=0.16m)
  //   - North_Facade_Block_Stepped:             X in [-26.5, +26.5], Z in [-36.0, -14.5]
  //   - North Block Rear (-Z) Banqueta:         Z in [-40.5, -36.0] (4.5m, Y=0.16m)
  //   - Rear (-Z) Cross-Street Roadway:         Z in [-46.0, -40.5] (5.5m)
  //   - West Side Lane (-X): X in [-34.0, -30.5], Banqueta: [-30.5, -26.5]
  //   - East Side Lane (+X): X in [+30.5, +34.0], Banqueta: [+26.5, +30.5]
  // =========================================================================

  const nodeMap = new Map();

  // Shared architectural volume specs (5 stepped volumes per block)
  const southVolumes = [
    { name: "s_west_casona", x0: -26.5, x1: -16.0, z0: 14.5, z1: 36.0, h: 9.8, floors: 3, col: colOchre, trim: colCanteraLight, whiteRoof: false, pitched: true },
    { name: "s_west_portal", x0: -16.0, x1: -7.2, z0: 14.5, z1: 36.0, h: 12.8, floors: 4, col: colIvory, trim: colCanteraWarm, whiteRoof: true, pitched: false },
    { name: "s_center_alcalde", x0: -7.2, x1: 7.2, z0: 14.5, z1: 36.0, h: 15.6, floors: 5, col: colCanteraLight, trim: colIvory, whiteRoof: true, pitched: false, hasMainPortal: true },
    { name: "s_east_portal", x0: 7.2, x1: 16.0, z0: 14.5, z1: 36.0, h: 13.2, floors: 4, col: colRoseStucco, trim: colCanteraLight, whiteRoof: false, pitched: false },
    { name: "s_east_casona", x0: 16.0, x1: 26.5, z0: 14.5, z1: 36.0, h: 10.2, floors: 3, col: colCanteraWarm, trim: colIvory, whiteRoof: false, pitched: true },
  ];

  const northVolumes = [
    { name: "n_west_casona", x0: -26.5, x1: -16.0, z0: -36.0, z1: -14.5, h: 9.6, floors: 3, col: colIvory, trim: colCanteraWarm, whiteRoof: false, pitched: true },
    { name: "n_west_arcade", x0: -16.0, x1: -7.2, z0: -36.0, z1: -14.5, h: 13.0, floors: 4, col: colRoseStucco, trim: colCanteraLight, whiteRoof: true, pitched: false },
    { name: "n_center_dos_templos", x0: -7.2, x1: 7.2, z0: -36.0, z1: -14.5, h: 15.4, floors: 5, col: colCanteraWarm, trim: colIvory, whiteRoof: true, pitched: false, hasMirador: true },
    { name: "n_east_arcade", x0: 7.2, x1: 16.0, z0: -36.0, z1: -14.5, h: 12.6, floors: 4, col: colOchre, trim: colCanteraLight, whiteRoof: true, pitched: false },
    { name: "n_east_casona", x0: 16.0, x1: 26.5, z0: -36.0, z1: -14.5, h: 10.0, floors: 3, col: colCanteraLight, trim: colTerracotta, whiteRoof: false, pitched: true },
  ];

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Road Base Y=0.000 + Raised 0.16m Banquetas & Beveled Curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRd = createPrimPool(grp, matRoad, "alcalde_roadways_cobble");
    const poolWalk = createPrimPool(grp, matCantera, "alcalde_banquetas_016m_curbs");
    const poolIron = createPrimPool(grp, matIronBronze, "alcalde_drain_manholes");

    // Continuous base slab strictly anchored at Y = 0.0000m .. 0.0120m
    poolRd.get(64).addBox(0, 0.006, 0, 68.0, 0.012, 92.0, colAsphalt, { groundY: 0.0 });

    // Central Historic Calzada (Z: -5.5 .. +5.5) with cobble gutters and crowned asphalt lanes
    addParametricPatch(
      poolRd,
      44,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 5.5 - v * 11.0;
        const gutter = v < 0.16 || v > 0.84;
        const bump = gutter
          ? 0.014 * Math.abs(Math.sin(u * Math.PI * 36) * Math.sin(v * Math.PI * 6))
          : 0.018 * Math.sin(v * Math.PI);
        return [x, 0.012 + bump, z];
      },
      (u, v) => {
        if (v < 0.16 || v > 0.84) {
          return (Math.floor(u * 36) + Math.floor(v * 6)) % 2 === 0 ? colCobbleDark : colCobbleWarm;
        }
        return colAsphalt;
      },
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 5.5 }
    );

    // Front (+Z) Paseo Alcalde Roadway (Z: +40.5 .. +46.0) & Rear (-Z) Roadway (Z: -46.0 .. -40.5)
    for (const zStart of [46.0, -40.5]) {
      addParametricPatch(
        poolRd,
        36,
        6,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = zStart - v * 5.5;
          const cobble = v < 0.25 || v > 0.78;
          const bump = cobble
            ? 0.014 * Math.abs(Math.sin(u * Math.PI * 32) * Math.sin(v * Math.PI * 4))
            : 0.012 * Math.sin(v * Math.PI);
          return [x, 0.012 + bump, z];
        },
        (u, v) => {
          if (v < 0.25 || v > 0.78) {
            return (Math.floor(u * 32) + Math.floor(v * 4)) % 2 === 0 ? colCobbleDark : colCobbleWarm;
          }
          return colAsphalt;
        },
        { groundY: 0.0, uvScaleU: 34, uvScaleV: 2.75 }
      );
    }

    // Side East/West Cobble Access Lanes (X: -34..-30.5 and +30.5..+34.0, Z: -40.5..+40.5)
    for (const xStart of [-34.0, 30.5]) {
      addParametricPatch(
        poolRd,
        4,
        24,
        (u, v) => {
          const x = xStart + u * 3.5;
          const z = 40.5 - v * 81.0;
          const bump = 0.014 * Math.abs(Math.sin(u * Math.PI * 4) * Math.sin(v * Math.PI * 20));
          return [x, 0.012 + bump, z];
        },
        (u, v) => ((Math.floor(u * 4) + Math.floor(v * 20)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
        { groundY: 0.0, uvScaleU: 1.75, uvScaleV: 40.5 }
      );
    }

    // Road Crosswalks, Dashed Centerlines & Cast-Iron Manholes
    const mbW = poolWalk.get(4000);
    const mbIr = poolIron.get(1000);
    for (const cx of [-27.0, 0.0, 27.0]) {
      for (let k = -4; k <= 4; k++) {
        mbW.addBox(cx, 0.032, k * 1.05, 2.8, 0.014, 0.48, colIvory, { groundY: 0.0 });
      }
      for (let k = 0; k < 5; k++) {
        mbW.addBox(cx, 0.028, 41.35 + k * 0.92, 3.0, 0.014, 0.44, colIvory, { groundY: 0.0 });
      }
      if (cx !== 0.0) {
        for (let k = 0; k < 5; k++) {
          mbW.addBox(cx, 0.028, -41.35 - k * 0.92, 2.8, 0.014, 0.44, colIvory, { groundY: 0.0 });
        }
      }
    }
    for (let dx = -22; dx <= 22; dx += 5.5) {
      if (Math.abs(dx) < 2.2) continue;
      mbW.addBox(dx, 0.034, 0.0, 2.2, 0.010, 0.16, colAmber, { groundY: 0.0 });
    }
    for (const [mx, mz] of [[-14, 2.4], [14, -2.4], [-10, 43.2], [10, 43.2], [0, -43.2]]) {
      mbIr.addCylinder(mx, 0.016, mz, 0.44, 0.42, 0.022, 12, colIron, { groundY: 0.0 });
    }

    // Cutout predicate so wheelchair ramps and recessed driveway aprons sit visibly recessed without z-fighting
    const isRecessedCutout = (x, z) => {
      const ax = Math.abs(x);
      const az = Math.abs(z);
      // 8 corner wheelchair ramps (2.7m x 2.7m at each block corner)
      if (ax > 27.85 && (az > 37.85 || (az > 5.5 && az < 8.15))) return true;
      // 4 mid-block crosswalk ramps at X = 0
      if (ax < 1.52 && (az > 39.05 || (az > 5.5 && az < 6.95))) return true;
      // 4 front/rear driveway aprons at X = ±19.5
      if (Math.abs(ax - 19.5) < 2.38 && az > 37.90) return true;
      // 4 side driveway aprons at Z = ±25.0
      if (ax > 28.30 && Math.abs(az - 25.0) < 1.92) return true;
      return false;
    };

    // Helper: continuous raised 0.160m concrete/cantera sidewalk deck with recessed ramp/apron cutouts
    const addWalkPatch = (x0, x1, z0, z1, nu, nv, borderEdge = "none") => {
      addParametricPatch(
        poolWalk,
        nu,
        nv,
        (u, v) => {
          const x = x0 + u * (x1 - x0);
          const z = z1 - v * (z1 - z0);
          const groove = (Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.05 || Math.abs(Math.sin(z * Math.PI * 0.5)) < 0.05) ? -0.003 : 0.0;
          return [x, 0.160 + groove, z];
        },
        (u, v, p) => {
          const x = p[0];
          const z = p[2];
          if (borderEdge === "zSouth" && v < 0.12) return colBasalt;
          if (borderEdge === "zNorth" && v > 0.88) return colBasalt;
          const checker = (Math.floor(x * 0.5) + Math.floor(z * 0.5)) % 2 === 0;
          if (Math.abs(z) > 6.6 && Math.abs(z) < 8.0) return checker ? colCanteraLight : colCanteraWarm;
          return checker ? colConcreteWalk : colConcreteAlt;
        },
        {
          groundY: 0.0,
          uvScaleU: (x1 - x0) * 0.4,
          uvScaleV: (z1 - z0) * 0.4,
          skipCell: (uMid, vMid) => isRecessedCutout(x0 + uMid * (x1 - x0), z1 - vMid * (z1 - z0)),
        }
      );
    };

    const addCurbX = (x0, x1, zFace, zDir) => {
      const len = x1 - x0;
      const cx = (x0 + x1) * 0.5;
      mbW.addBox(cx, 0.068, zFace - zDir * 0.14, len, 0.120, 0.28, colBasalt, { groundY: 0.0 });
      if (zDir > 0) {
        addSlopedSlab(mbW, x0, x1, zFace - 0.28, zFace - 0.02, 0.160, 0.160, 0.128, 0.128, colCanteraWarm, { baseY: 0.120, groundY: 0.0 });
      } else {
        addSlopedSlab(mbW, x0, x1, zFace + 0.02, zFace + 0.28, 0.128, 0.128, 0.160, 0.160, colCanteraWarm, { baseY: 0.120, groundY: 0.0 });
      }
    };

    const addCurbZ = (z0, z1, xFace, xDir) => {
      const len = z1 - z0;
      const cz = (z0 + z1) * 0.5;
      mbW.addBox(xFace - xDir * 0.14, 0.068, cz, 0.28, 0.120, len, colBasalt, { groundY: 0.0 });
      if (xDir > 0) {
        addSlopedSlab(mbW, xFace - 0.28, xFace - 0.02, z0, z1, 0.160, 0.128, 0.128, 0.160, colCanteraWarm, { baseY: 0.120, groundY: 0.0 });
      } else {
        addSlopedSlab(mbW, xFace + 0.02, xFace + 0.28, z0, z1, 0.128, 0.160, 0.160, 0.128, colCanteraWarm, { baseY: 0.120, groundY: 0.0 });
      }
    };

    // --- South Block Banqueta & Esplanade (X: -30.5..+30.5, Z: +5.5..+40.5) ---
    mbW.addBox(0, 0.080, 25.25, 53.0, 0.160, 21.5, colConcreteWalk, { groundY: 0.0 });
    addWalkPatch(-30.5, 30.5, 36.0, 40.5, 42, 6, "zSouth");
    addWalkPatch(-30.5, 30.5, 5.5, 14.5, 42, 8, "zNorth");
    addWalkPatch(-30.5, -26.5, 14.5, 36.0, 4, 16);
    addWalkPatch(26.5, 30.5, 14.5, 36.0, 4, 16);
    addCurbX(-27.8, -21.9, 40.5, 1);
    addCurbX(-17.1, -1.6, 40.5, 1);
    addCurbX(1.6, 17.1, 40.5, 1);
    addCurbX(21.9, 27.8, 40.5, 1);
    addCurbX(-27.8, -1.6, 5.5, -1);
    addCurbX(1.6, 27.8, 5.5, -1);
    addCurbZ(8.2, 22.6, -30.5, -1);
    addCurbZ(27.4, 37.8, -30.5, -1);
    addCurbZ(8.2, 22.6, 30.5, 1);
    addCurbZ(27.4, 37.8, 30.5, 1);

    // --- North Block Banqueta & Esplanade (X: -30.5..+30.5, Z: -40.5..-5.5) ---
    mbW.addBox(0, 0.080, -25.25, 53.0, 0.160, 21.5, colConcreteWalk, { groundY: 0.0 });
    addWalkPatch(-30.5, 30.5, -40.5, -36.0, 42, 6, "zNorth");
    addWalkPatch(-30.5, 30.5, -14.5, -5.5, 42, 8, "zSouth");
    addWalkPatch(-30.5, -26.5, -36.0, -14.5, 4, 16);
    addWalkPatch(26.5, 30.5, -36.0, -14.5, 4, 16);
    addCurbX(-27.8, -21.9, -40.5, -1);
    addCurbX(-17.1, -1.6, -40.5, -1);
    addCurbX(1.6, 17.1, -40.5, -1);
    addCurbX(21.9, 27.8, -40.5, -1);
    addCurbX(-27.8, -1.6, -5.5, 1);
    addCurbX(1.6, 27.8, -5.5, 1);
    addCurbZ(-37.8, -27.4, -30.5, -1);
    addCurbZ(-22.6, -8.2, -30.5, -1);
    addCurbZ(-37.8, -27.4, 30.5, 1);
    addCurbZ(-22.6, -8.2, 30.5, 1);

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 Block Corners + 4 Mid-Block Crosswalk Ramps, Yellow Tactile Domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolBase = createPrimPool(grp, matCantera, "alcalde_ada_ramps_concrete");
    const mbR = poolBase.get(6000);

    const addCornerRamp = (cx, cz, dirX, dirZ) => {
      // Concrete curb-drop ramp platform at corner
      const x0 = cx - 1.35;
      const x1 = cx + 1.35;
      const z0 = cz - 1.35;
      const z1 = cz + 1.35;
      const yNW = (dirX < 0 && dirZ < 0) ? 0.020 : 0.160;
      const yNE = (dirX > 0 && dirZ < 0) ? 0.020 : 0.160;
      const ySE = (dirX > 0 && dirZ > 0) ? 0.020 : 0.160;
      const ySW = (dirX < 0 && dirZ > 0) ? 0.020 : 0.160;
      addSlopedSlab(mbR, x0, x1, z0, z1, yNW, yNE, ySE, ySW, colConcreteWalk, { baseY: 0.012, groundY: 0.0 });

      const tx = cx + dirX * 0.35;
      const tz = cz + dirZ * 0.35;
      const yaw = Math.atan2(dirX, dirZ);
      mbR.addBox(tx, 0.088, tz, 1.56, 0.024, 0.88, colAmber, { yaw, groundY: 0.0 });

      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      for (const lx of [-0.54, -0.18, 0.18, 0.54]) {
        for (const lz of [-0.18, 0.18]) {
          const dx = tx + lx * c + lz * s;
          const dz = tz - lx * s + lz * c;
          mbR.addCylinder(dx, 0.098, dz, 0.044, 0.028, 0.022, 5, colTactile, {
            groundY: 0.08,
            capBottom: false,
          });
        }
      }
      mbR.addBox(tx - c * 0.84, 0.115, tz + s * 0.84, 0.12, 0.055, 0.96, colIvory, { yaw, groundY: 0.0 });
      mbR.addBox(tx + c * 0.84, 0.115, tz - s * 0.84, 0.12, 0.055, 0.96, colIvory, { yaw, groundY: 0.0 });
    };

    const addMidblockRamp = (cx, zCurb, faceDirZ) => {
      const zIn = zCurb - faceDirZ * 1.45;
      const z0 = Math.min(zCurb, zIn);
      const z1 = Math.max(zCurb, zIn);
      const y0 = faceDirZ > 0 ? 0.160 : 0.022;
      const y1 = faceDirZ > 0 ? 0.022 : 0.160;
      addSlopedSlab(mbR, cx - 1.50, cx + 1.50, z0, z1, y0, y0, y1, y1, colConcreteWalk, { baseY: 0.012, groundY: 0.0 });
      const tz = zCurb - faceDirZ * 0.55;
      mbR.addBox(cx, 0.082, tz, 2.50, 0.022, 0.72, colAmber, { groundY: 0.0 });
      for (let ix = -3; ix <= 3; ix++) {
        for (const iz of [-0.17, 0.17]) {
          mbR.addCylinder(cx + ix * 0.34, 0.092, tz + iz, 0.040, 0.026, 0.020, 5, colTactile, {
            groundY: 0.08,
            capBottom: false,
          });
        }
      }
      mbR.addBox(cx - 1.58, 0.112, tz, 0.16, 0.068, 1.45, colIvory, { groundY: 0.0 });
      mbR.addBox(cx + 1.58, 0.112, tz, 0.16, 0.068, 1.45, colIvory, { groundY: 0.0 });
    };

    // 4 South Block Corners + 4 North Block Corners
    for (const sx of [-1, 1]) {
      addCornerRamp(sx * 29.15, 39.15, sx, 1);
      addCornerRamp(sx * 29.15, 6.85, sx, -1);
      addCornerRamp(sx * 29.15, -6.85, sx, 1);
      addCornerRamp(sx * 29.15, -39.15, sx, -1);
    }
    // 4 Mid-block crosswalk tactile ramps
    addMidblockRamp(0.0, 40.5, 1);
    addMidblockRamp(0.0, 5.5, -1);
    addMidblockRamp(0.0, -5.5, 1);
    addMidblockRamp(0.0, -40.5, -1);

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (8 Recessed Sloped Driveway Aprons w/ Flared Wings & Trench Drains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matCantera, "alcalde_driveway_aprons");
    const poolIron = createPrimPool(grp, matIronBronze, "alcalde_apron_trench_drains");
    const mbA = poolApron.get(3000);
    const mbI = poolIron.get(2000);

    const addApronZ = (cx, zCurb, faceDirZ) => {
      const zIn = zCurb - faceDirZ * 2.6;
      const z0 = Math.min(zCurb, zIn);
      const z1 = Math.max(zCurb, zIn);
      const y0 = faceDirZ > 0 ? 0.160 : 0.022;
      const y1 = faceDirZ > 0 ? 0.022 : 0.160;
      addSlopedSlab(mbA, cx - 1.90, cx + 1.90, z0, z1, y0, y0, y1, y1, colCobbleWarm, { baseY: 0.012, groundY: 0.0 });
      for (const side of [-1, 1]) {
        const wx0 = side < 0 ? cx - 2.40 : cx + 1.90;
        const wx1 = side < 0 ? cx - 1.90 : cx + 2.40;
        const yL = side < 0 ? 0.160 : (faceDirZ > 0 ? 0.022 : 0.160);
        const yR = side < 0 ? (faceDirZ > 0 ? 0.022 : 0.160) : 0.160;
        addSlopedSlab(mbA, wx0, wx1, z0, z1, faceDirZ > 0 ? 0.160 : yL, faceDirZ > 0 ? 0.160 : yR, faceDirZ > 0 ? yR : 0.160, faceDirZ > 0 ? yL : 0.160, colCanteraLight, { baseY: 0.012, groundY: 0.0 });
        mbA.addBox(cx + side * 2.48, 0.145, (z0 + z1) * 0.5, 0.18, 0.18, 2.65, colBasalt, { groundY: 0.0 });
      }
      const gz = zCurb - faceDirZ * 2.80;
      mbA.addBox(cx, 0.090, gz, 3.80, 0.144, 0.36, colBasalt, { groundY: 0.0 });
      for (let k = -4; k <= 4; k++) {
        mbI.addBox(cx + k * 0.40, 0.166, gz, 0.18, 0.018, 0.28, colIron, { groundY: 0.15 });
      }
      mbA.addBox(cx, 0.032, zCurb + faceDirZ * 0.12, 4.10, 0.022, 0.22, colCanteraWarm, { groundY: 0.0 });
    };

    const addApronX = (xCurb, cz, faceDirX) => {
      const xIn = xCurb - faceDirX * 2.2;
      const x0 = Math.min(xCurb, xIn);
      const x1 = Math.max(xCurb, xIn);
      const yL = faceDirX > 0 ? 0.160 : 0.022;
      const yR = faceDirX > 0 ? 0.022 : 0.160;
      addSlopedSlab(mbA, x0, x1, cz - 1.90, cz + 1.90, yL, yR, yR, yL, colCobbleWarm, { baseY: 0.012, groundY: 0.0 });
      for (const side of [-1, 1]) {
        mbA.addBox((x0 + x1) * 0.5, 0.140, cz + side * 2.15, 2.25, 0.175, 0.36, colBasalt, { groundY: 0.0 });
      }
      const gx = xCurb - faceDirX * 2.40;
      mbA.addBox(gx, 0.090, cz, 0.36, 0.144, 3.80, colBasalt, { groundY: 0.0 });
      for (let k = -4; k <= 4; k++) {
        mbI.addBox(gx, 0.166, cz + k * 0.40, 0.28, 0.018, 0.18, colIron, { groundY: 0.15 });
      }
    };

    addApronZ(-19.5, 40.5, 1);
    addApronZ(19.5, 40.5, 1);
    addApronZ(-19.5, -40.5, -1);
    addApronZ(19.5, -40.5, -1);
    addApronX(-30.5, 25.0, -1);
    addApronX(30.5, 25.0, 1);
    addApronX(-30.5, -25.0, -1);
    addApronX(30.5, -25.0, 1);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (20 Raised-Curb Off-Asphalt Tree Pits + Sculpted Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolCurb = createPrimPool(grp, matCantera, "alcalde_tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matIronBronze, "alcalde_tree_grates");
    const poolWood = createPrimPool(grp, matTerracottaWood, "alcalde_tree_trunks");
    const poolLeaves = createPrimPool(grp, matBotanical, "alcalde_jacaranda_primavera_canopy");

    const treePits = [
      { x: -12.5, z: 38.3, h: 7.4, kind: "primavera" },
      { x: -6.2, z: 38.3, h: 7.8, kind: "jacaranda" },
      { x: 6.2, z: 38.3, h: 7.8, kind: "jacaranda" },
      { x: 12.5, z: 38.3, h: 7.4, kind: "primavera" },
      { x: -23.0, z: 9.1, h: 9.2, kind: "jacaranda" },
      { x: -13.5, z: 9.1, h: 8.8, kind: "primavera" },
      { x: -5.2, z: 9.1, h: 9.0, kind: "jacaranda" },
      { x: 5.2, z: 9.1, h: 9.0, kind: "primavera" },
      { x: 13.5, z: 9.1, h: 8.8, kind: "jacaranda" },
      { x: 23.0, z: 9.1, h: 9.2, kind: "primavera" },
      { x: -23.0, z: -9.1, h: 9.2, kind: "primavera" },
      { x: -13.5, z: -9.1, h: 8.8, kind: "jacaranda" },
      { x: -5.2, z: -9.1, h: 9.0, kind: "primavera" },
      { x: 5.2, z: -9.1, h: 9.0, kind: "jacaranda" },
      { x: 13.5, z: -9.1, h: 8.8, kind: "primavera" },
      { x: 23.0, z: -9.1, h: 9.2, kind: "jacaranda" },
      { x: -12.5, z: -38.3, h: 7.4, kind: "jacaranda" },
      { x: -6.2, z: -38.3, h: 7.8, kind: "primavera" },
      { x: 6.2, z: -38.3, h: 7.8, kind: "primavera" },
      { x: 12.5, z: -38.3, h: 7.4, kind: "jacaranda" },
    ];

    for (let i = 0; i < treePits.length; i++) {
      const p = treePits[i];
      const mbC = poolCurb.get(240);
      const mbG = poolGrate.get(300);
      const mbS = poolWood.get(120);

      mbC.addRing(p.x, 0.16, p.z, 0.92, 1.18, 0.22, 8, i % 2 === 0 ? colCanteraLight : colCanteraWarm, { groundY: 0.16 });
      mbS.addCylinder(p.x, 0.16, p.z, 0.92, 0.92, 0.05, 8, colSoil, { groundY: 0.16, capBottom: false });
      mbG.addRing(p.x, 0.215, p.z, 0.42, 0.90, 0.022, 8, colIron, { groundY: 0.16 });
      for (const ang of [0, Math.PI * 0.5]) {
        mbG.addBox(p.x, 0.225, p.z, 1.72, 0.020, 0.045, colBronze, { yaw: ang, groundY: 0.16 });
      }

      if (p.kind === "jacaranda") {
        addPlazaTree(poolWood, poolLeaves, p.x, 0.20, p.z, p.h, 1430 + i * 71, colParota, colJacarandaRose, colJacarandaLight);
      } else {
        addPlazaTree(poolWood, poolLeaves, p.x, 0.20, p.z, p.h, 2430 + i * 83, colParota, colPrimavera, colFoliageMid);
      }
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // Helper to build a rich 360-deg stepped Centro Historico block (North or South)
  function buildSteppedBlock(groupName, volumes, blockOpts) {
    const grp = scene.createMeshGroup(groupName);
    const poolWall = createPrimPool(grp, matStucco, `${groupName}_walls`);
    const poolStone = createPrimPool(grp, matCantera, `${groupName}_cantera_trim`);
    const poolWood = createPrimPool(grp, matTerracottaWood, `${groupName}_parota_doors`);
    const poolIron = createPrimPool(grp, matIronBronze, `${groupName}_ironwork_rails`);
    const poolGlass = createPrimPool(grp, matWarmGlass, `${groupName}_windows_glass`);
    const poolPlant = createPrimPool(grp, matBotanical, `${groupName}_balcony_greens`);

    const isSouth = blockOpts.isSouth;
    const zSouthFace = volumes[0].z1; // +36.0 for South, -14.5 for North
    const zNorthFace = volumes[0].z0; // +14.5 for South, -36.0 for North
    const plazaSideZ = isSouth ? zNorthFace : zSouthFace; // Z=+14.5 for South, Z=-14.5 for North
    const plazaOutDir = isSouth ? -1 : 1; // Facing central Paseo Alcalde calzada!

    // Helper: recessed framed window with stone surround, sill, lintel & mullions
    const addWindow = (wx, wy, wz, nx, nz, w = 1.50, h = 2.25) => {
      const yaw = Math.atan2(nx, nz);
      const mbS = poolStone.get(240);
      const mbG = poolGlass.get(60);
      const mbI = poolIron.get(180);

      // Glass recessed slightly behind frame
      mbG.addBox(wx + nx * 0.03, wy, wz + nz * 0.03, w - 0.14, h - 0.14, 0.06, colAmber, { yaw, groundY: wy - 1.2 });
      // Cross mullions
      mbI.addBox(wx + nx * 0.07, wy, wz + nz * 0.07, 0.05, h - 0.14, 0.06, colIron, { yaw, groundY: wy - 1.2 });
      mbI.addBox(wx + nx * 0.07, wy + 0.18, wz + nz * 0.07, w - 0.14, 0.05, 0.06, colIron, { yaw, groundY: wy - 1.2 });
      // Left/Right jambs, stone sill, and proud lintel hood
      const tx = nz;
      const tz = -nx;
      mbS.addBox(wx + nx * 0.10 + tx * (w * 0.5), wy, wz + nz * 0.10 + tz * (w * 0.5), 0.16, h + 0.08, 0.22, colCanteraLight, { yaw, groundY: wy - 1.2 });
      mbS.addBox(wx + nx * 0.10 - tx * (w * 0.5), wy, wz + nz * 0.10 - tz * (w * 0.5), 0.16, h + 0.08, 0.22, colCanteraLight, { yaw, groundY: wy - 1.2 });
      mbS.addBox(wx + nx * 0.14, wy - h * 0.5 - 0.06, wz + nz * 0.14, w + 0.30, 0.14, 0.30, colCanteraWarm, { yaw, groundY: wy - 1.2 });
      mbS.addBox(wx + nx * 0.16, wy + h * 0.5 + 0.09, wz + nz * 0.16, w + 0.36, 0.20, 0.34, colCanteraWarm, { yaw, groundY: wy + 1.0 });
    };

    // Helper: wrought-iron balcony with carved stone slab corbels, handrail & vertical balusters
    const addBalcony = (bx, by, bz, nx, nz, width = 2.15) => {
      const yaw = Math.atan2(nx, nz);
      const mbS = poolStone.get(220);
      const mbG = poolGlass.get(60);
      const mbI = poolIron.get(520);
      const mbP = poolPlant.get(160);
      const tx = nz;
      const tz = -nx;

      // French door glass + transom
      mbG.addBox(bx + nx * 0.04, by + 1.18, bz + nz * 0.04, width - 0.55, 2.26, 0.06, colAmber, { yaw, groundY: by });
      mbS.addBox(bx + nx * 0.12, by + 2.40, bz + nz * 0.12, width - 0.10, 0.20, 0.28, colCanteraLight, { yaw, groundY: by + 2.0 });
      // Stone slab deck & twin scrolled corbel brackets
      mbS.addBox(bx + nx * 0.44, by + 0.08, bz + nz * 0.44, width, 0.16, 0.88, colCanteraWarm, { yaw, groundY: by });
      for (const s of [-0.36, 0.36]) {
        mbS.addBox(bx + nx * 0.28 + tx * (width * s), by - 0.12, bz + nz * 0.28 + tz * (width * s), 0.16, 0.28, 0.56, colCanteraLight, { yaw, groundY: by - 0.2 });
      }
      // Wrought-iron balustrade railing
      const hw = width * 0.46;
      const pBL = [bx + nx * 0.08 - tx * hw, by + 1.02, bz + nz * 0.08 - tz * hw];
      const pFL = [bx + nx * 0.82 - tx * hw, by + 1.02, bz + nz * 0.82 - tz * hw];
      const pFR = [bx + nx * 0.82 + tx * hw, by + 1.02, bz + nz * 0.82 + tz * hw];
      const pBR = [bx + nx * 0.08 + tx * hw, by + 1.02, bz + nz * 0.08 + tz * hw];
      mbI.addTube([pBL, pFL, pFR, pBR], 0.024, 4, colIron, { groundY: by });
      for (let i = -2; i <= 2; i++) {
        const px = bx + nx * 0.82 + tx * ((hw * i) / 2);
        const pz = bz + nz * 0.82 + tz * ((hw * i) / 2);
        mbI.addCylinder(px, by + 0.16, pz, 0.016, 0.016, 0.86, 4, colIron, { groundY: by, capTop: false, capBottom: false });
      }
      // Terracotta balcony planter box
      const plX = bx + nx * 0.64 + tx * (width * 0.26);
      const plZ = bz + nz * 0.64 + tz * (width * 0.26);
      mbS.addBox(plX, by + 0.28, plZ, 0.56, 0.24, 0.24, colTerracotta, { yaw, groundY: by });
      mbP.addSphere(plX, by + 0.47, plZ, 0.22, 0.14, 0.16, 4, 5, colFoliageMid, { groundY: by + 0.3 });
    };

    // Helper: ground-floor colonial storefront or parota vehicular porton
    const addGroundOpening = (ox, oz, nx, nz, isVehicular = false) => {
      const yaw = Math.atan2(nx, nz);
      const mbW = poolWood.get(240);
      const mbS = poolStone.get(260);
      const mbG = poolGlass.get(100);
      const mbI = poolIron.get(160);
      if (isVehicular) {
        mbW.addBox(ox + nx * 0.06, 1.82, oz + nz * 0.06, 3.60, 3.30, 0.12, colParota, { yaw, groundY: 0.16 });
        mbI.addBox(ox + nx * 0.13, 1.82, oz + nz * 0.13, 0.08, 3.30, 0.06, colBronze, { yaw, groundY: 0.16 });
        mbS.addBox(ox + nx * 0.15, 3.58, oz + nz * 0.15, 4.10, 0.28, 0.34, colCanteraLight, { yaw, groundY: 3.3 });
      } else {
        mbG.addBox(ox + nx * 0.05, 1.98, oz + nz * 0.05, 2.20, 3.20, 0.08, colAmber, { yaw, groundY: 0.16 });
        mbW.addBox(ox + nx * 0.46, 3.66, oz + nz * 0.46, 2.58, 0.14, 0.92, colTerracotta, { yaw, groundY: 3.4 });
        mbS.addBox(ox + nx * 0.12, 0.40, oz + nz * 0.12, 2.40, 0.48, 0.24, colBasalt, { yaw, groundY: 0.16 });
        mbI.addBox(ox + nx * 0.09, 1.98, oz + nz * 0.09, 0.06, 3.20, 0.06, colIron, { yaw, groundY: 0.16 });
      }
    };

    for (let vi = 0; vi < volumes.length; vi++) {
      const vol = volumes[vi];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const mbWl = poolWall.get(1800);
      const mbSt = poolStone.get(2200);

      // Base rusticated stone plinth (zoclo) band at ground level — SPLIT around entrance_main!
      const zFaceMain = vol.z1;
      const zFaceBack = vol.z0;
      const wallThick = 0.26;
      const midY = 0.16 + vol.h * 0.5;

      // +Z Facade Wall
      if (vol.hasMainPortal) {
        // STRICT HOLLOW CUTOUT for entrance_main: X in [-2.0, +2.0], Y in [0.16, 4.76]
        const leftW = -2.0 - vol.x0;
        const rightW = vol.x1 - 2.0;
        mbWl.addBox(vol.x0 + leftW * 0.5, midY, zFaceMain - wallThick * 0.5, leftW, vol.h, wallThick, vol.col, { groundY: 0.16 });
        mbWl.addBox(2.0 + rightW * 0.5, midY, zFaceMain - wallThick * 0.5, rightW, vol.h, wallThick, vol.col, { groundY: 0.16 });
        const transomH = vol.h - 4.60;
        mbWl.addBox(0.0, 4.76 + transomH * 0.5, zFaceMain - wallThick * 0.5, 4.0, transomH, wallThick, vol.col, { groundY: 4.6 });
        // Split zoclo plinth around entrance_main opening!
        mbSt.addBox(vol.x0 + leftW * 0.5, 0.66, zFaceMain + 0.04, leftW, 1.00, 0.10, colCanteraWarm, { groundY: 0.16 });
        mbSt.addBox(2.0 + rightW * 0.5, 0.66, zFaceMain + 0.04, rightW, 1.00, 0.10, colCanteraWarm, { groundY: 0.16 });
      } else {
        mbWl.addBox(cx, midY, zFaceMain - wallThick * 0.5, w, vol.h, wallThick, vol.col, { groundY: 0.16 });
        mbSt.addBox(cx, 0.66, zFaceMain + 0.04, w, 1.00, 0.10, colCanteraWarm, { groundY: 0.16 });
      }

      // -Z Facade Wall
      mbWl.addBox(cx, midY, zFaceBack + wallThick * 0.5, w, vol.h, wallThick, shadeColor(vol.col, 0.96), { groundY: 0.16 });
      mbSt.addBox(cx, 0.66, zFaceBack - 0.04, w, 1.00, 0.10, colCanteraWarm, { groundY: 0.16 });

      // Internal party / side walls (left & right of volume) — NOTE: for South center, walls are at X=±7.2, outside vestibule X=±4.5!
      mbWl.addBox(vol.x0 + wallThick * 0.5, midY, cz, wallThick, vol.h, d, vol.col, { groundY: 0.16 });
      mbWl.addBox(vol.x1 - wallThick * 0.5, midY, cz, wallThick, vol.h, d, vol.col, { groundY: 0.16 });

      // End facade plinths (-X / +X)
      if (vi === 0) mbSt.addBox(vol.x0 - 0.04, 0.66, cz, 0.10, 1.00, d, colCanteraWarm, { groundY: 0.16 });
      if (vi === volumes.length - 1) mbSt.addBox(vol.x1 + 0.04, 0.66, cz, 0.10, 1.00, d, colCanteraWarm, { groundY: 0.16 });

      // Horizontal floor stringcourses (skip crossing the open ground-floor portal at Y < 4.76!)
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (vol.hasMainPortal && fy < 4.9) {
          const leftW = -2.35 - vol.x0;
          const rightW = vol.x1 - 2.35;
          mbSt.addBox(vol.x0 + leftW * 0.5, fy, zFaceMain + 0.10, leftW, 0.22, 0.24, vol.trim, { groundY: fy - 1 });
          mbSt.addBox(2.35 + rightW * 0.5, fy, zFaceMain + 0.10, rightW, 0.22, 0.24, vol.trim, { groundY: fy - 1 });
        } else {
          mbSt.addBox(cx, fy, zFaceMain + 0.10, w + 0.06, 0.22, 0.24, vol.trim, { groundY: fy - 1 });
        }
        mbSt.addBox(cx, fy, zFaceBack - 0.10, w + 0.06, 0.22, 0.24, vol.trim, { groundY: fy - 1 });
      }

      // Classical molded cornice profile wrapping each stepped roofline
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.34, cz, 0, 0.44, null, vol.trim, {
        wrapRect: [w + 0.10, d + 0.10],
        height: 0.36,
        groundY: vol.h,
      });

      // Vertical fluted pilasters articulating facade bays
      const bayCount = w > 12 ? 4 : 3;
      for (let p = 0; p <= bayCount; p++) {
        const px = vol.x0 + (w * p) / bayCount;
        // Skip pilaster blocking entrance_main
        if (vol.hasMainPortal && Math.abs(px) < 2.5) continue;
        if (Math.abs(px - vol.x0) < 0.2 && vi > 0) continue;
        mbSt.addBox(px, 0.16 + vol.h * 0.5, zFaceMain + 0.09, 0.42, vol.h - 0.36, 0.18, vol.trim, { groundY: 0.16 });
        mbSt.addBox(px, 0.16 + vol.h * 0.5, zFaceBack - 0.09, 0.42, vol.h - 0.36, 0.18, vol.trim, { groundY: 0.16 });
      }

      // Upper-floor windows & wrought-iron balconies on +Z and -Z facades
      const bXs = [];
      for (let b = 0; b < bayCount; b++) {
        bXs.push(vol.x0 + ((b + 0.5) * w) / bayCount);
      }
      for (const bx of bXs) {
        // Ground-floor openings (vehicular porton at X = ±19.5 on outer streets)
        const isOuterSouth = isSouth && (Math.abs(bx - (-19.5)) < 2.6 || Math.abs(bx - 19.5) < 2.6);
        const isOuterNorth = !isSouth && (Math.abs(bx - (-19.5)) < 2.6 || Math.abs(bx - 19.5) < 2.6);
        if (!vol.hasMainPortal && !(isSouth && Math.abs(bx) < 2.8)) {
          if (isSouth && Math.abs(bx - (-19.5)) > 2.6 && Math.abs(bx - 19.5) > 2.6) {
            addGroundOpening(bx, zFaceMain, 0, 1, false);
          } else if (isOuterNorth) {
            // Skip duplicate on plaza side; put vehicular gate on rear -Z!
          }
        }
        if (isOuterSouth) addGroundOpening(bx > 0 ? 19.5 : -19.5, zFaceMain, 0, 1, true);
        if (isOuterNorth) addGroundOpening(bx > 0 ? 19.5 : -19.5, zFaceBack, 0, -1, true);

        // Upper story balconies (alternating rich Guadalajara rhythm) & recessed windows
        for (let f = 1; f < vol.floors; f++) {
          const fy = 0.16 + f * (vol.h / vol.floors);
          // Skip entrance_main marquee zone (Y < 5.6 near X=0 on South +Z)
          if (vol.hasMainPortal && Math.abs(bx) < 2.8 && fy < 5.8) continue;
          if ((f + vi) % 2 === 1) {
            addBalcony(bx, fy, zFaceMain, 0, 1);
            addBalcony(bx, fy, zFaceBack, 0, -1);
          } else {
            addWindow(bx, fy + 1.50, zFaceMain, 0, 1);
            addWindow(bx, fy + 1.50, zFaceBack, 0, -1);
          }
        }
      }

      // On South central portal volume, add extra flanking ground bays outside X=±2.8
      if (vol.hasMainPortal) {
        for (const fx of [-4.9, 4.9]) {
          addGroundOpening(fx, zFaceMain, 0, 1, false);
          addBalcony(fx, 0.16 + vol.h / vol.floors, zFaceMain, 0, 1);
        }
      }
    }

    // --- Ground-Floor Colonial Portales (Arcades) Facing Central Paseo Alcalde Plaza! ---
    const mbArc = poolStone.get(4500);
    const arcZ = plazaSideZ + plazaOutDir * 1.15;
    mbArc.addArcadeRow(0.0, 0.16, arcZ, 12, 4.2, 4.35, 0.56, 0.58, colCanteraLight, {
      segs: 8,
      groundY: 0.16,
      keystone: true,
    });
    // Covered arcade deck soffit & upper balustrade terrace above portales!
    mbArc.addBox(0.0, 4.54, plazaSideZ + plazaOutDir * 0.65, 50.8, 0.24, 1.60, colCanteraWarm, { groundY: 4.3 });
    const mbRail = poolIron.get(1200);
    const rZ = plazaSideZ + plazaOutDir * 1.32;
    mbRail.addTube([[-25.2, 5.56, rZ], [25.2, 5.56, rZ]], 0.032, 4, colIron, { groundY: 4.6 });
    for (let x = -25.0; x <= 25.0; x += 2.5) {
      mbRail.addCylinder(x, 4.66, rZ, 0.024, 0.024, 0.90, 4, colIron, { groundY: 4.6, capTop: false, capBottom: false });
    }

    // --- West (-26.5) & East (+26.5) Side Facade Openings & Vehicular Service Gates ---
    const zBays = [plazaSideZ - plazaOutDir * 4.5, plazaSideZ - plazaOutDir * 16.5];
    const zGate = isSouth ? 25.0 : -25.0;
    addGroundOpening(-26.5, zGate, -1, 0, true);
    addGroundOpening(26.5, zGate, 1, 0, true);
    for (const zb of zBays) {
      addGroundOpening(-26.5, zb, -1, 0, false);
      addGroundOpening(26.5, zb, 1, 0, false);
    }
    for (const zb of [zGate - 4.8, zGate, zGate + 4.8]) {
      for (let f = 1; f < 3; f++) {
        const fy = 0.16 + f * 3.3;
        addBalcony(-26.5, fy, zb, -1, 0, 2.0);
        addBalcony(26.5, fy, zb, 1, 0, 2.0);
      }
    }

    nodeMap.set(groupName, scene.addNode({ name: groupName, mesh: grp.index }));
  }

  // =========================================================================
  // 5. North_Facade_Block_Stepped
  // =========================================================================
  buildSteppedBlock("North_Facade_Block_Stepped", northVolumes, { isSouth: false });

  // =========================================================================
  // 6. South_Facade_Block_Stepped
  // =========================================================================
  buildSteppedBlock("South_Facade_Block_Stepped", southVolumes, { isSouth: true });

  // =========================================================================
  // 7. Terracotta_White_Azoteas_Parapets (Both Blocks: White/Terracotta Roofs, Parapets, Skylights, Solar, Tinacos, HVAC & Mirador)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolRoof = createPrimPool(grp, matTerracottaWood, "alcalde_azoteas_decks_tejas");
    const poolPara = createPrimPool(grp, matStucco, "alcalde_azoteas_parapets");
    const poolStone = createPrimPool(grp, matCantera, "alcalde_azoteas_copings_mirador");
    const poolMetal = createPrimPool(grp, matIronBronze, "alcalde_azoteas_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matWarmGlass, "alcalde_azoteas_skylights");

    const allVols = [...southVolumes, ...northVolumes];
    for (let i = 0; i < allVols.length; i++) {
      const vol = allVols[i];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const ry = 0.16 + vol.h;

      // Elastomeric white or terracotta waterproofed flat azotea deck
      addParametricPatch(
        poolRoof,
        8,
        8,
        (u, v) => [
          vol.x0 + 0.28 + u * (w - 0.56),
          ry + 0.04 + 0.05 * Math.hypot(u - 0.5, v - 0.5),
          vol.z0 + 0.28 + v * (d - 0.56),
        ],
        vol.whiteRoof ? colIvory : colTerracotta,
        { groundY: ry, uvScaleU: w * 0.25, uvScaleV: d * 0.25 }
      );

      // Perimeter masonry parapets & cantera coping stones
      const mbP = poolPara.get(600);
      const mbS = poolStone.get(1000);
      const ph = 0.92;
      mbP.addBox(cx, ry + ph * 0.5, vol.z1 - 0.15, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, vol.z0 + 0.15, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(vol.x0 + 0.15, ry + ph * 0.5, cz, 0.28, ph, d - 0.5, vol.col, { groundY: ry });
      mbP.addBox(vol.x1 - 0.15, ry + ph * 0.5, cz, 0.28, ph, d - 0.5, vol.col, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, vol.z1 - 0.15, w + 0.08, 0.10, 0.36, colCanteraLight, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, vol.z0 + 0.15, w + 0.08, 0.10, 0.36, colCanteraLight, { groundY: ry });
      mbS.addBox(vol.x0 + 0.15, ry + ph + 0.05, cz, 0.36, 0.10, d - 0.4, colCanteraLight, { groundY: ry });
      mbS.addBox(vol.x1 - 0.15, ry + ph + 0.05, cz, 0.36, 0.10, d - 0.4, colCanteraLight, { groundY: ry });

      // Pitched terracotta barrel-tile (teja de barro) colonial roof caps on outer casonas
      if (vol.pitched) {
        poolRoof.get(1600).addPitchedTileRoof(
          cx,
          ry + 0.08,
          cz + (cz > 0 ? 4.8 : -4.8),
          w - 1.4,
          1.45,
          6.8,
          colTerracottaBright,
          { ridgeAlong: "x", tilePitch: 0.78, maxCourses: 10, overhang: 0.25, groundY: ry }
        );
      }

      // Warm amber hipped glass skylight on stone curb
      mbS.addBox(cx, ry + 0.22, cz - 1.6, 2.9, 0.36, 3.2, colCanteraLight, { groundY: ry });
      poolGlass.get(400).addLathe(cx, ry + 0.40, cz - 1.6, [[1.75, 0], [1.05, 0.46], [0.0, 0.84]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.38,
      });

      // Warm bronze-tube Solar Water Heater on tilted steel frame (Zero-Blue!)
      const mbM = poolMetal.get(1200);
      const sx = cx - w * 0.25;
      const sz = cz + 3.4;
      mbM.addBox(sx - 0.7, ry + 0.42, sz, 0.08, 0.80, 0.08, colIron, { groundY: ry });
      mbM.addBox(sx + 0.7, ry + 0.42, sz, 0.08, 0.80, 0.08, colIron, { groundY: ry });
      mbM.addBox(sx, ry + 0.78, sz - 0.42, 2.0, 0.10, 1.35, colBronze, { yaw: 0.0, groundY: ry + 0.4 });
      for (let t = -2; t <= 2; t++) {
        mbM.addCylinder(sx + t * 0.34, ry + 0.65, sz - 0.38, 0.045, 0.045, 0.65, 5, colParota, { groundY: ry + 0.4 });
      }
      mbM.addCylinder(sx, ry + 0.90, sz + 0.15, 0.26, 0.26, 0.28, 8, colIvory, { groundY: ry + 0.8 });
      mbM.addBox(sx, ry + 1.04, sz + 0.15, 1.92, 0.34, 0.34, colCanteraWarm, { groundY: ry + 0.9 });

      // Classic Guadalajara Tinaco rooftop water tank on masonry pedestal
      const tx = cx + w * 0.26;
      const tz = cz + 3.4;
      mbS.addBox(tx, ry + 0.26, tz, 1.30, 0.44, 1.30, colBasalt, { groundY: ry });
      mbM.addLathe(
        tx,
        ry + 0.48,
        tz,
        [[0.52, 0], [0.56, 0.42], [0.52, 0.74], [0.56, 1.02], [0.24, 1.28], [0.0, 1.35]],
        10,
        i % 2 === 0 ? colIron : colCanteraWarm,
        { groundY: ry + 0.45 }
      );

      // Screened HVAC enclosure + twin condenser fans
      const hx = cx + w * 0.24;
      const hz = cz - 5.2;
      mbP.addBox(hx, ry + 0.48, hz - 1.15, 3.0, 0.92, 0.16, vol.trim, { groundY: ry });
      mbP.addBox(hx, ry + 0.48, hz + 1.15, 3.0, 0.92, 0.16, vol.trim, { groundY: ry });
      mbM.addBox(hx, ry + 0.42, hz, 2.2, 0.76, 1.1, colConcreteAlt, { groundY: ry });
      for (const fx of [-0.55, 0.55]) {
        mbM.addRing(hx + fx, ry + 0.81, hz, 0.20, 0.36, 0.05, 8, colIron, { groundY: ry + 0.78 });
      }

      // Dos Templos-inspired recessed stepped cantera mirador pediment at North block peak (maxY = 17.74m <= 18.0m!)
      if (vol.hasMirador) {
        const my = ry + 0.92;
        mbS.addBox(cx, my + 0.42, vol.z1 - 0.30, 4.4, 0.84, 0.52, colCanteraLight, { groundY: ry });
        mbS.addArch(cx, my + 0.02, vol.z1 - 0.30, 1.85, 0.98, 0.58, 0.22, 8, colCanteraWarm, { keystone: true, groundY: my });
        mbS.addLathe(cx, my + 0.84, vol.z1 - 0.30, [[0.26, 0], [0.20, 0.16], [0.09, 0.32], [0.0, 0.42]], 8, colBronze, { groundY: my + 0.8 });
      }
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Streetlamps_Bollards_Signage (Heritage Lamps, Bollards, Benches, Wayfinding Totems & Urns)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIronBronze, "alcalde_lamps_bollards_frames");
    const poolOled = createPrimPool(grp, matWarmOled, "alcalde_lamp_globes_warm");
    const poolWood = createPrimPool(grp, matTerracottaWood, "alcalde_benches_slats");
    const poolStone = createPrimPool(grp, matCantera, "alcalde_benches_urns_stone");
    const poolSign = createPrimPool(grp, matJadeSign, "alcalde_wayfinding_plaques");

    const mbI = poolIron.get(10000);
    const mbO = poolOled.get(4000);
    const mbW = poolWood.get(2500);
    const mbS = poolStone.get(2500);
    const mbJ = poolSign.get(1200);

    // Heritage Guadalajara cast-iron streetlamp standard with scrolled arm & warm amber globe
    const addStreetlamp = (lx, lz, armDirZ = 0) => {
      mbI.addLathe(
        lx,
        0.16,
        lz,
        [[0.22, 0], [0.20, 0.24], [0.13, 0.52], [0.10, 0.72], [0.075, 4.10], [0.12, 4.26], [0.07, 4.38]],
        8,
        colIron,
        { groundY: 0.16 }
      );
      if (armDirZ === 0) {
        for (const sx of [-1, 1]) {
          mbI.addTube([[lx, 4.24, lz], [lx + sx * 0.42, 4.55, lz], [lx + sx * 0.56, 4.42, lz]], 0.026, 4, colBronze, { groundY: 4.1 });
          mbO.addSphere(lx + sx * 0.56, 4.20, lz, 0.20, 0.24, 0.20, 5, 7, colAmber, { groundY: 4.0, aoStrength: 0.03 });
          mbI.addLathe(lx + sx * 0.56, 4.40, lz, [[0.18, 0], [0.08, 0.14], [0.0, 0.24]], 6, colIron, { groundY: 4.2 });
        }
      } else {
        mbI.addTube([[lx, 4.24, lz], [lx, 4.56, lz + armDirZ * 0.48], [lx, 4.44, lz + armDirZ * 0.68]], 0.026, 4, colBronze, { groundY: 4.1 });
        mbO.addSphere(lx, 4.22, lz + armDirZ * 0.68, 0.20, 0.24, 0.20, 5, 7, colAmber, { groundY: 4.0, aoStrength: 0.03 });
        mbI.addLathe(lx, 4.42, lz + armDirZ * 0.68, [[0.18, 0], [0.08, 0.14], [0.0, 0.24]], 6, colIron, { groundY: 4.2 });
      }
    };

    for (const lx of [-24.5, -15.5, -7.8, 7.8, 15.5, 24.5]) {
      addStreetlamp(lx, 39.7, 1);
      addStreetlamp(lx, -39.7, -1);
    }
    for (const lx of [-18.5, -9.2, 9.2, 18.5]) {
      addStreetlamp(lx, 6.8, 0);
      addStreetlamp(lx, -6.8, 0);
    }

    // Cast-iron heritage bollards with bronze rings & warm reflector bands along Paseo curbs
    const bollardPts = [];
    for (let x = -26.0; x <= 26.0; x += 6.5) {
      if (Math.abs(x) < 3.6) continue;
      bollardPts.push([x, 40.0], [x, -40.0], [x, 6.0], [x, -6.0]);
    }
    bollardPts.push([-3.4, 40.0], [3.4, 40.0]);
    for (const [bx, bz] of bollardPts) {
      mbI.addLathe(bx, 0.16, bz, [[0.11, 0], [0.095, 0.18], [0.08, 0.72], [0.10, 0.78], [0.07, 0.88], [0.0, 0.94]], 7, colIron, { groundY: 0.16 });
      mbO.addRing(bx, 0.68, bz, 0.081, 0.087, 0.055, 7, colAmber, { groundY: 0.6, aoStrength: 0.03 });
    }

    // Classic Paseo Alcalde benches (cantera pedestals + parota slats + wrought-iron armrests)
    for (const [bx, bz] of [
      [-17.8, 12.2], [-9.2, 12.2], [9.2, 12.2], [17.8, 12.2],
      [-17.8, -12.2], [-9.2, -12.2], [9.2, -12.2], [17.8, -12.2],
      [-9.6, 37.5], [9.6, 37.5],
    ]) {
      mbS.addBox(bx - 0.82, 0.36, bz, 0.14, 0.40, 0.56, colCanteraWarm, { groundY: 0.16 });
      mbS.addBox(bx + 0.82, 0.36, bz, 0.14, 0.40, 0.56, colCanteraWarm, { groundY: 0.16 });
      for (const sz of [-0.18, 0.0, 0.18]) {
        mbW.addBox(bx, 0.58, bz + sz, 2.04, 0.05, 0.14, colParotaLight, { groundY: 0.16 });
      }
      mbW.addBox(bx, 0.86, bz - 0.24, 2.04, 0.28, 0.05, colParota, { groundY: 0.5 });
      mbI.addBox(bx - 0.96, 0.72, bz, 0.05, 0.28, 0.50, colIron, { groundY: 0.5 });
      mbI.addBox(bx + 0.96, 0.72, bz, 0.05, 0.28, 0.50, colIron, { groundY: 0.5 });
    }

    // 4 Heritage Wayfinding Totems ("Paseo Fray Antonio Alcalde" / "Tramo Dos Templos") — Zero-Blue Jade & Amber
    for (const [sx, sz, yaw] of [[-4.8, 39.2, 0], [4.8, 39.2, 0], [-3.8, 12.6, 0], [3.8, -12.6, Math.PI]]) {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      mbS.addBox(sx, 0.32, sz, 1.02, 0.32, 0.42, colBasalt, { yaw, groundY: 0.16 });
      mbI.addBox(sx, 1.56, sz, 0.86, 2.16, 0.18, colIron, { yaw, groundY: 0.4 });
      mbJ.addBox(sx, 1.66, sz + c * 0.098, 0.72, 1.48, 0.04, colJade, { yaw, groundY: 0.8 });
      mbJ.addBox(sx, 1.66, sz - c * 0.098, 0.72, 1.48, 0.04, colJade, { yaw, groundY: 0.8 });
      mbO.addBox(sx, 2.50, sz, 0.76, 0.12, 0.22, colAmber, { yaw, groundY: 2.3, aoStrength: 0.03 });
      // Stepped bronze finial cap
      mbI.addBox(sx, 2.66, sz, 0.96, 0.12, 0.28, colBronze, { yaw, groundY: 2.5 });
      mbS.addBox(sx + s * 0.0, 2.75, sz, 0.62, 0.08, 0.20, colCanteraLight, { yaw, groundY: 2.6 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // =========================================================================
  // 9. entrance_main (Open +Z Paseo Alcalde Portal & Hollow 7.2m Walkable Vestibule at localX=0, localZ=+36.0)
  //    Clear walkable opening: X in [-2.00, +2.00] (4.00m >= 2.8m) x Y in [0.16, 4.76] (4.60m >= 3.4m)
  //    Hollow walkable vestibule: X in [-4.50, +4.50], Z in [+28.8, +36.0] (7.20m >= 4.8m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "alcalde_portal_cantera_vestibule");
    const poolWood = createPrimPool(grp, matTerracottaWood, "alcalde_portal_parota_ceiling");
    const poolIron = createPrimPool(grp, matIronBronze, "alcalde_portal_bronze_marquee");
    const poolGlass = createPrimPool(grp, matWarmGlass, "alcalde_portal_open_gates");
    const poolGlow = createPrimPool(grp, matWarmOled, "alcalde_portal_warm_oled");

    const mbS = poolStone.get(6000);
    const mbW = poolWood.get(3000);
    const mbI = poolIron.get(4000);
    const mbG = poolGlass.get(1000);
    const mbO = poolGlow.get(3000);

    const fz = 36.0;

    // Exterior Cantera Portal Threshold & Flanking Sculpted Pilasters/Columns (clear width = 4.00m!)
    mbS.addBox(0.0, 0.164, fz + 0.45, 4.90, 0.014, 1.30, colCanteraLight, { groundY: 0.16 });
    for (const side of [-1, 1]) {
      mbS.addBox(side * 2.16, 2.46, fz - 0.06, 0.30, 4.60, 0.68, colCanteraLight, { groundY: 0.16 });
      mbS.addBox(side * 2.46, 0.44, fz + 0.34, 0.68, 0.56, 0.68, colBasalt, { groundY: 0.16 });
      mbS.addCylinder(side * 2.46, 0.72, fz + 0.34, 0.27, 0.24, 3.84, 18, colCanteraWarm, {
        flutes: 10,
        fluteDepth: 0.075,
        rings: 3,
        groundY: 0.72,
      });
      mbS.addBox(side * 2.46, 4.66, fz + 0.34, 0.68, 0.28, 0.68, colCanteraLight, { groundY: 4.5 });

      // Swung-open wrought-iron & amber-glass vestibule gates parked flush against inner jambs (clear center!)
      const gx = side * 1.92;
      mbG.addBox(gx, 2.38, fz - 0.85, 0.06, 4.30, 1.56, colAmber, { groundY: 0.16 });
      mbI.addBox(gx, 2.38, fz - 1.62, 0.08, 4.34, 0.08, colBronze, { groundY: 0.16 });
      mbI.addCylinder(gx - side * 0.08, 1.15, fz - 1.32, 0.020, 0.020, 1.25, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered Bronze & Parota Marquee Canopy strictly ABOVE Y = 4.78m!
    mbI.addBox(0.0, 5.02, fz + 0.92, 6.10, 0.34, 2.15, colIron, { groundY: 4.8 });
    mbW.addBox(0.0, 5.24, fz + 0.92, 6.26, 0.12, 2.28, colParota, { groundY: 5.0 });
    for (let s = -11; s <= 11; s++) {
      mbW.addBox(s * 0.25, 4.82, fz + 0.92, 0.11, 0.06, 1.98, colParotaLight, { groundY: 4.78 });
    }
    mbI.addBox(0.0, 5.52, fz + 1.96, 4.40, 0.38, 0.12, colIron, { groundY: 5.2 });
    mbO.addBox(0.0, 5.52, fz + 2.04, 4.10, 0.20, 0.03, colAmber, { groundY: 5.2, aoStrength: 0.02 });
    // Sculpted keystone ornament over marquee
    mbS.addBox(0.0, 5.95, fz + 0.18, 1.10, 0.56, 0.34, colCanteraLight, { groundY: 5.6 });

    // --- Hollow 7.20m-Deep Walkable Vestibule (X: -4.5..+4.5, Z: +28.8..+36.0, Y: 0.16..4.85) ---
    // Patterned cantera & terracotta interior floor at Y = 0.162m
    addParametricPatch(
      poolStone,
      18,
      14,
      (u, v) => [-4.5 + u * 9.0, 0.162, 36.0 - v * 7.2],
      (u, v) => ((Math.floor(u * 9) + Math.floor(v * 7)) % 2 === 0 ? colCanteraLight : colTerracotta),
      { groundY: 0.16, uvScaleU: 4.5, uvScaleV: 3.6 }
    );
    // Interior coffered parota beam ceiling (Y = 4.70..4.95m)
    addParametricPatch(
      poolWood,
      16,
      12,
      (u, v) => [-4.5 + u * 9.0, 4.76 + 0.08 * Math.sin(u * Math.PI * 6), 28.8 + v * 7.2],
      colParotaLight,
      { groundY: 4.5, uvScaleU: 4.5, uvScaleV: 3.6 }
    );
    for (let bz = 30.0; bz <= 35.0; bz += 1.65) {
      mbW.addBox(0.0, 4.66, bz, 8.9, 0.18, 0.24, colParota, { groundY: 4.5 });
    }

    // Vestibule perimeter interior side walls (West X=-4.5, East X=+4.5) & rear wall (Z=+28.8)
    mbS.addBox(-4.42, 2.46, 32.4, 0.22, 4.60, 7.2, colIvory, { groundY: 0.16 });
    mbS.addBox(4.42, 2.46, 32.4, 0.22, 4.60, 7.2, colIvory, { groundY: 0.16 });
    mbS.addBox(0.0, 2.46, 28.88, 9.0, 4.60, 0.22, colIvory, { groundY: 0.16 });
    // Interior stone wainscot baseboards
    mbS.addBox(-4.28, 0.62, 32.4, 0.08, 0.92, 7.1, colCanteraWarm, { groundY: 0.16 });
    mbS.addBox(4.28, 0.62, 32.4, 0.08, 0.92, 7.1, colCanteraWarm, { groundY: 0.16 });
    // Sculpted rear double interior parota portal & glowing transom at Z = +29.02
    mbS.addArch(0.0, 0.16, 29.04, 3.80, 4.10, 0.26, 0.42, 12, colCanteraLight, { keystone: true, groundY: 0.16 });
    mbW.addBox(-0.72, 1.56, 29.00, 1.38, 2.80, 0.10, colParota, { groundY: 0.16 });
    mbW.addBox(0.72, 1.56, 29.00, 1.38, 2.80, 0.10, colParota, { groundY: 0.16 });
    mbO.addBox(0.0, 3.22, 29.02, 2.80, 0.16, 0.06, colAmber, { groundY: 3.0, aoStrength: 0.02 });
    // Twin concentric amber OLED pendant halos inside vestibule (high headroom Y >= 3.88m!)
    for (const cz of [31.2, 33.8]) {
      mbI.addCylinder(0.0, 4.02, cz, 0.022, 0.022, 0.72, 6, colBronze, { groundY: 3.9 });
      mbO.addRing(0.0, 3.96, cz, 0.62, 0.72, 0.06, 20, colAmber, { groundY: 3.9, aoStrength: 0.02 });
    }
    // Flanking stone urns along interior walls (clear of center 4.0m walkway)
    for (const sx of [-3.4, 3.4]) {
      for (const uz of [30.8, 34.0]) {
        mbS.addLathe(sx, 0.16, uz, [[0.32, 0], [0.24, 0.40], [0.38, 0.72], [0.32, 0.90]], 12, colTerracotta, { groundY: 0.16 });
      }
      // Warm interior wall sconces
      mbI.addBox(sx > 0 ? 4.28 : -4.28, 2.50, 32.4, 0.14, 0.32, 0.16, colBronze, { groundY: 2.3 });
      mbO.addBox(sx > 0 ? 4.22 : -4.22, 2.58, 32.4, 0.10, 0.22, 0.12, colAmber, { groundY: 2.3, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Root node assembled cleanly from WORK_QUEUE.json requiredParts + entrance_main (zero duplicates)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childPartNames = [...nonRootParts];
  if (!childPartNames.includes("entrance_main")) {
    childPartNames.push("entrance_main");
  }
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
        localZ: 36,
        widthM: 4.0,
        heightM: 4.6,
        hollowDepthM: 7.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC143();
