#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C125
 * Providencia Corredor Av Ruben Dario Norte (Guadalajara, Jalisco)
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
const SHARD_ID = "C125";
const BUILDER_NAME = "build_C125.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Ruben Dario";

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

  const gridPts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(needed);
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
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.05));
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

/** Add a flat slab spanning exact [x0, x1] x [y0, y1] x [z0, z1] (skips invalid tiny spans). */
function addSpanBox(pool, x0, x1, y0, y1, z0, z1, rgba, opts = {}) {
  const sx = x1 - x0;
  const sy = y1 - y0;
  const sz = z1 - z0;
  if (sx < 0.005 || sy < 0.005 || sz < 0.005) return;
  pool.get(24).addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, sx, sy, sz, rgba, opts);
}

/** Add a beveled horizontal curb bar along X or Z from y=0.012 to y=0.160. */
function addBeveledCurbX(pool, x0, x1, zCurb, outwardDir, rgba, lipRgba) {
  const len = x1 - x0;
  if (len < 0.05) return;
  const cx = (x0 + x1) * 0.5;
  const mb = pool.get(64);
  // Base vertical riser (0.012..0.125)
  mb.addBox(cx, 0.0685, zCurb - outwardDir * 0.11, len, 0.113, 0.22, rgba, { groundY: 0.0 });
  // Chamfered upper curb lip (0.125..0.160)
  const fTop = zCurb - outwardDir * 0.035;
  const bTop = zCurb - outwardDir * 0.22;
  const fBot = zCurb;
  const y0 = 0.125;
  const y1 = 0.160;
  const opts = { groundY: 0.0, aoStrength: 0.28 };
  if (outwardDir > 0) {
    mb.addFlatQuad([x0, y0, fBot], [x1, y0, fBot], [x1, y1, fTop], [x0, y1, fTop], lipRgba, opts);
    mb.addFlatQuad([x0, y1, fTop], [x1, y1, fTop], [x1, y1, bTop], [x0, y1, bTop], lipRgba, opts);
    mb.addFlatQuad([x1, y0, fBot], [x1, y1, fTop], [x1, y1, bTop], [x1, y0, bTop], rgba, opts);
    mb.addFlatQuad([x0, y0, bTop], [x0, y1, bTop], [x0, y1, fTop], [x0, y0, fBot], rgba, opts);
  } else {
    mb.addFlatQuad([x1, y0, fBot], [x0, y0, fBot], [x0, y1, fTop], [x1, y1, fTop], lipRgba, opts);
    mb.addFlatQuad([x1, y1, fTop], [x0, y1, fTop], [x0, y1, bTop], [x1, y1, bTop], lipRgba, opts);
    mb.addFlatQuad([x0, y0, fBot], [x0, y1, fTop], [x0, y1, bTop], [x0, y0, bTop], rgba, opts);
    mb.addFlatQuad([x1, y0, bTop], [x1, y1, bTop], [x1, y1, fTop], [x1, y0, fBot], rgba, opts);
  }
}

function addBeveledCurbZ(pool, z0, z1, xCurb, outwardDir, rgba, lipRgba) {
  const len = z1 - z0;
  if (len < 0.05) return;
  const cz = (z0 + z1) * 0.5;
  const mb = pool.get(64);
  mb.addBox(xCurb - outwardDir * 0.11, 0.0685, cz, 0.22, 0.113, len, rgba, { groundY: 0.0 });
  const fTop = xCurb - outwardDir * 0.035;
  const bTop = xCurb - outwardDir * 0.22;
  const fBot = xCurb;
  const y0 = 0.125;
  const y1 = 0.160;
  const opts = { groundY: 0.0, aoStrength: 0.28 };
  if (outwardDir > 0) {
    mb.addFlatQuad([fBot, y0, z1], [fBot, y0, z0], [fTop, y1, z0], [fTop, y1, z1], lipRgba, opts);
    mb.addFlatQuad([fTop, y1, z1], [fTop, y1, z0], [bTop, y1, z0], [bTop, y1, z1], lipRgba, opts);
    mb.addFlatQuad([fBot, y0, z0], [fTop, y1, z0], [bTop, y1, z0], [bTop, y0, z0], rgba, opts);
    mb.addFlatQuad([bTop, y0, z1], [bTop, y1, z1], [fTop, y1, z1], [fBot, y0, z1], rgba, opts);
  } else {
    mb.addFlatQuad([fBot, y0, z0], [fBot, y0, z1], [fTop, y1, z1], [fTop, y1, z0], lipRgba, opts);
    mb.addFlatQuad([fTop, y1, z0], [fTop, y1, z1], [bTop, y1, z1], [bTop, y1, z0], lipRgba, opts);
    mb.addFlatQuad([fBot, y0, z1], [fTop, y1, z1], [bTop, y1, z1], [bTop, y0, z1], rgba, opts);
    mb.addFlatQuad([bTop, y0, z0], [bTop, y1, z0], [fTop, y1, z0], [fBot, y0, z0], rgba, opts);
  }
}

function buildC125() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C125_Providencia_Corredor_Av_Ruben_Dario_Norte");

  // Warm Zero-Blue Providencia PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Ruben_Dario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matStone = scene.addMaterial("Travertino_Cantera_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matFacade = scene.addMaterial("Fachadas_Providencia_Estuco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matParotaTerra = scene.addMaterial("Parota_Y_Teja_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.58,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Y_Bronce_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Bronce_Ambar", {
    baseColorFactor: [0.36, 0.30, 0.22, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_Providencia", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.60, 0.15],
    doubleSided: true,
  });

  // Strictly Zero-Blue Linear Palette (seeded from WORK_QUEUE.json paletteHexes)
  const colCream = hexToLinear("#EAE1D2");
  const colIvory = hexToLinear("#F2ECE0");
  const colSand = hexToLinear("#C8B398");
  const colCantera = hexToLinear("#D6BD9B");
  const colParota = hexToLinear("#8A5A3B");
  const colParotaDark = hexToLinear("#633E27");
  const colTerra = hexToLinear("#B65C3C");
  const colTerraDark = hexToLinear("#8F452C");
  const colCharcoal = hexToLinear("#46423D");
  const colIronDark = hexToLinear("#2C2926");
  const colAsphalt = hexToLinear("#383532");
  const colAsphaltEdge = hexToLinear("#433F3A");
  const colBronze = hexToLinear("#9D7448");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3E7B57");
  const colSoil = hexToLinear("#4B3A2C");
  const colAmber = hexToLinear("#FFB74D");
  const colAmberDeep = hexToLinear("#E69128");
  const colPrimavera = hexToLinear("#EFA934");
  const colOrange = hexToLinear("#FF6B00");
  // Warm plum-lilac Jacaranda blossom tones (R ~= B, strictly non-cool-blue)
  const colJacaranda = hexToLinear("#9A6CA4");
  const colJacarandaLite = hexToLinear("#AF82B5");

  // Parcel Geometry Constants: 68.0m (X: -34..+34) x 92.0m (Z: -46..+46)
  // Two stepped Providencia blocks flanking Av. Ruben Dario (Z: -9.2..+9.2 with 3.6m camellon!)
  //   North block building footprint: X in [-27.2, +27.2], Z in [-36.0, -14.0]
  //   South block building footprint: X in [-27.2, +27.2], Z in [+14.0, +36.0]
  //   entrance_main on South block +Z facade at (localX = 0.0, localZ = +36.0):
  //     Clear aperture: X in [-1.90, +1.90] (3.80m W) x Y in [0.16, 4.36] (4.20m H)
  //     Hollow walkable foyer: X in [-5.2, +5.2], Z in [+29.8, +36.0] (6.20m D)
  const X_BLD = 27.2;
  const X_SWK = 30.2;
  const X_LOT = 34.0;
  const Z_LOT = 46.0;
  const Z_OUT = 41.0;
  const Z_BFAC = 36.0;
  const Z_BIN = 14.0;
  const Z_CURB = 9.2;
  const Z_MED = 1.8;
  const SWK_Y = 0.16;

  // Driveway apron X intervals (4.4m wide each, diagonal harmony across corridor)
  const driveways = [
    { id: "n_south", x0: -21.7, x1: -17.3, zEdge: -Z_CURB, zWall: -Z_BIN, outDir: 1 },
    { id: "n_north", x0: 17.3, x1: 21.7, zEdge: -Z_OUT, zWall: -Z_BFAC, outDir: -1 },
    { id: "s_north", x0: 17.3, x1: 21.7, zEdge: Z_CURB, zWall: Z_BIN, outDir: -1 },
    { id: "s_south", x0: -21.7, x1: -17.3, zEdge: Z_OUT, zWall: Z_BFAC, outDir: 1 },
  ];

  // Corner ADA ramp quadrants (2.8m x 2.8m flush corner cutouts at all 8 block corners)
  const RAMP_SZ = 2.8;
  const cornerRamps = [
    // North block corners
    { x0: -X_SWK, x1: -X_SWK + RAMP_SZ, z0: -Z_OUT, z1: -Z_OUT + RAMP_SZ, sx: -1, sz: -1 },
    { x0: X_SWK - RAMP_SZ, x1: X_SWK, z0: -Z_OUT, z1: -Z_OUT + RAMP_SZ, sx: 1, sz: -1 },
    { x0: -X_SWK, x1: -X_SWK + RAMP_SZ, z0: -Z_CURB - RAMP_SZ, z1: -Z_CURB, sx: -1, sz: 1 },
    { x0: X_SWK - RAMP_SZ, x1: X_SWK, z0: -Z_CURB - RAMP_SZ, z1: -Z_CURB, sx: 1, sz: 1 },
    // South block corners
    { x0: -X_SWK, x1: -X_SWK + RAMP_SZ, z0: Z_CURB, z1: Z_CURB + RAMP_SZ, sx: -1, sz: -1 },
    { x0: X_SWK - RAMP_SZ, x1: X_SWK, z0: Z_CURB, z1: Z_CURB + RAMP_SZ, sx: 1, sz: -1 },
    { x0: -X_SWK, x1: -X_SWK + RAMP_SZ, z0: Z_OUT - RAMP_SZ, z1: Z_OUT, sx: -1, sz: 1 },
    { x0: X_SWK - RAMP_SZ, x1: X_SWK, z0: Z_OUT - RAMP_SZ, z1: Z_OUT, sx: 1, sz: 1 },
  ];

  // Architectural volume definitions (both blocks step 2 to 5 stories)
  const northVolumes = [
    { name: "n_west_cafe", x0: -27.2, x1: -14.8, h: 7.4, floors: 2, wall: colCream, trim: colSand, plinth: colCharcoal, roof: "terra", arcadeS: false, portonS: -19.5 },
    { name: "n_midw_suites", x0: -14.8, x1: -6.6, h: 13.4, floors: 4, wall: colSand, trim: colIvory, plinth: colCantera, roof: "white", finsS: true },
    { name: "n_center_galerias", x0: -6.6, x1: 6.6, h: 16.2, floors: 5, wall: colCream, trim: colCharcoal, plinth: colCharcoal, roof: "white", penthouse: true, arcadeS: true, portalS: true },
    { name: "n_mide_lofts", x0: 6.6, x1: 14.8, h: 10.4, floors: 3, wall: colParota, trim: colCream, plinth: colSand, roof: "terra", finsS: true },
    { name: "n_east_corner", x0: 14.8, x1: 27.2, h: 13.2, floors: 4, wall: colIvory, trim: colCantera, plinth: colCharcoal, roof: "white", portonN: 19.5, terraceTop: true },
  ];

  const southVolumes = [
    { name: "s_west_residencia", x0: -27.2, x1: -14.8, h: 10.4, floors: 3, wall: colCream, trim: colCantera, plinth: colCharcoal, roof: "terra", portonS: -19.5 },
    { name: "s_midw_offices", x0: -14.8, x1: -6.6, h: 13.4, floors: 4, wall: colSand, trim: colIvory, plinth: colCharcoal, roof: "white", finsN: true },
    { name: "s_center_rubendario", x0: -6.6, x1: 6.6, h: 16.3, floors: 5, wall: colIvory, trim: colBronze, plinth: colCharcoal, roof: "white", penthouse: true, arcadeN: true, mainEntranceS: true },
    { name: "s_mide_bistro", x0: 6.6, x1: 15.0, h: 7.5, floors: 2, wall: colTerra, trim: colCream, plinth: colCantera, roof: "terra", pitchedRoofEave: true, arcadeN: true },
    { name: "s_east_corner", x0: 15.0, x1: 27.2, h: 13.6, floors: 4, wall: colCream, trim: colSand, plinth: colCharcoal, roof: "white", portonN: 19.5, terraceTop: true },
  ];

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Y=0.000 Asphalt + Markings + 0.16m Banquetas + Camellon + Beveled Curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "rd_asphalt_lanes");
    const poolWalk = createPrimPool(grp, matStone, "rd_banqueta_016m");
    const poolCurb = createPrimPool(grp, matStone, "rd_beveled_curbs");
    const poolAmber = createPrimPool(grp, matStone, "rd_lane_markings");
    const poolIron = createPrimPool(grp, matMetal, "rd_manholes");
    const poolSoil = createPrimPool(grp, matBotanical, "rd_camellon_turf");

    // Continuous parcel asphalt base resting strictly at Y = 0.0000 m
    addSpanBox(poolRoad, -X_LOT, X_LOT, 0.0, 0.012, -Z_LOT, Z_LOT, colAsphalt, { groundY: 0.0 });

    // Subtle crowned Av. Ruben Dario wearing-course strips (north & south carriageways)
    for (const [za, zb] of [[-Z_CURB, -Z_MED], [Z_MED, Z_CURB]]) {
      addParametricPatch(
        poolRoad,
        48,
        8,
        (u, v) => {
          const x = -X_LOT + u * (X_LOT * 2);
          const z = za + v * (zb - za);
          const crown = 0.014 * Math.sin(v * Math.PI);
          return [x, 0.012 + crown, z];
        },
        (u, v) => (v < 0.12 || v > 0.88 ? colAsphaltEdge : colAsphalt),
        { groundY: 0.0, uvScaleU: 34, uvScaleV: 4 }
      );
    }

    // Pedestrian Crosswalks (warm ivory zebra stripes) & dashed amber lane dividers
    const mbMk = poolAmber.get(6000);
    for (const cx of [-26.0, 26.0]) {
      // Across Av. Ruben Dario carriageways
      for (const zStart of [-8.6, 2.3]) {
        for (let k = 0; k < 7; k++) {
          mbMk.addBox(cx, 0.025, zStart + k * 0.90, 2.6, 0.012, 0.44, colIvory, { groundY: 0.0 });
        }
      }
      // Across outer north & south perimeter streets
      for (const zStart of [-45.3, 41.6]) {
        for (let k = 0; k < 5; k++) {
          mbMk.addBox(cx, 0.023, zStart + k * 0.85, 2.5, 0.012, 0.42, colIvory, { groundY: 0.0 });
        }
      }
    }
    // Crosswalks across West & East side lanes at corners
    for (const sx of [-1, 1]) {
      const cx = sx * 32.1;
      for (const zc of [-39.4, -10.8, 10.8, 39.4]) {
        for (let k = -2; k <= 2; k++) {
          mbMk.addBox(cx, 0.023, zc + k * 0.65, 2.6, 0.012, 0.36, colIvory, { groundY: 0.0 });
        }
      }
    }
    // Dashed amber lane centerlines along Av. Ruben Dario
    for (let x = -22.0; x <= 22.0; x += 4.4) {
      mbMk.addBox(x, 0.026, -5.5, 2.2, 0.010, 0.14, colAmber, { groundY: 0.0 });
      mbMk.addBox(x, 0.026, 5.5, 2.2, 0.010, 0.14, colAmber, { groundY: 0.0 });
    }
    // Cast-iron utility manhole covers flush on asphalt
    for (const [mx, mz] of [[-12.0, -5.5], [12.0, -5.5], [-12.0, 5.5], [12.0, 5.5], [0.0, 43.4], [0.0, -43.4]]) {
      poolIron.get(160).addCylinder(mx, 0.016, mz, 0.44, 0.42, 0.020, 14, colIronDark, { groundY: 0.0 });
    }

    // Helper: add clean scored concrete banqueta slabs segmented around driveways & corner ramps
    const addScoredWalk = (x0, x1, z0, z1, baseCol = colCream) => {
      const w = x1 - x0;
      const d = z1 - z0;
      if (w < 0.08 || d < 0.08) return;
      const nx = Math.max(1, Math.min(20, Math.round(w / 2.2)));
      const nz = Math.max(1, Math.min(10, Math.round(d / 2.2)));
      const dx = w / nx;
      const dz = d / nz;
      const mb = poolWalk.get(nx * nz * 24 + 64);
      for (let ix = 0; ix < nx; ix++) {
        for (let iz = 0; iz < nz; iz++) {
          const sx0 = x0 + ix * dx + 0.008;
          const sx1 = x0 + (ix + 1) * dx - 0.008;
          const sz0 = z0 + iz * dz + 0.008;
          const sz1 = z0 + (iz + 1) * dz - 0.008;
          const tone = (ix + iz) % 2 === 0 ? baseCol : colCantera;
          mb.addBox((sx0 + sx1) * 0.5, SWK_Y * 0.5, (sz0 + sz1) * 0.5, sx1 - sx0, SWK_Y, sz1 - sz0, tone, {
            groundY: 0.0,
            aoStrength: 0.24,
          });
        }
      }
      // Subtle sub-base fill so 1.6cm joint seams show recessed travertine mortar instead of empty dark gap
      addSpanBox(poolWalk, x0, x1, 0.012, SWK_Y - 0.012, z0, z1, colCharcoal, { groundY: 0.0 });
    };

    // North Block Banquetas (skip corner quadrants & driveway cuts!)
    // North strip: Z in [-41.0, -36.0], driveway at [17.3, 21.7]
    addScoredWalk(-X_SWK + RAMP_SZ, 17.3, -Z_OUT, -Z_BFAC);
    addScoredWalk(21.7, X_SWK - RAMP_SZ, -Z_OUT, -Z_BFAC);
    // South strip (Av. Ruben Dario North side): Z in [-14.0, -9.2], driveway at [-21.7, -17.3]
    addScoredWalk(-X_SWK + RAMP_SZ, -21.7, -Z_BIN, -Z_CURB);
    addScoredWalk(-17.3, X_SWK - RAMP_SZ, -Z_BIN, -Z_CURB);
    // West & East strips
    addScoredWalk(-X_SWK, -X_BLD, -Z_OUT + RAMP_SZ, -Z_CURB - RAMP_SZ);
    addScoredWalk(X_BLD, X_SWK, -Z_OUT + RAMP_SZ, -Z_CURB - RAMP_SZ);
    // Inner corner aprons filling behind corner ramps next to building walls
    addScoredWalk(-X_SWK + RAMP_SZ - 0.0, -X_BLD, -Z_OUT, -Z_OUT + RAMP_SZ, colSand);
    addScoredWalk(X_BLD, X_SWK - RAMP_SZ, -Z_OUT, -Z_OUT + RAMP_SZ, colSand);
    addScoredWalk(-X_SWK + RAMP_SZ, -X_BLD, -Z_CURB - RAMP_SZ, -Z_CURB, colSand);
    addScoredWalk(X_BLD, X_SWK - RAMP_SZ, -Z_CURB - RAMP_SZ, -Z_CURB, colSand);

    // South Block Banquetas (skip corner quadrants & driveway cuts!)
    // North strip (Av. Ruben Dario South side): Z in [9.2, 14.0], driveway at [17.3, 21.7]
    addScoredWalk(-X_SWK + RAMP_SZ, 17.3, Z_CURB, Z_BIN);
    addScoredWalk(21.7, X_SWK - RAMP_SZ, Z_CURB, Z_BIN);
    // South strip (+Z frontage, seamless apron to entrance_main!): Z in [36.0, 41.0], driveway at [-21.7, -17.3]
    addScoredWalk(-X_SWK + RAMP_SZ, -21.7, Z_BFAC, Z_OUT);
    addScoredWalk(-17.3, -4.4, Z_BFAC, Z_OUT);
    // Dedicated travertine plaza apron centered strictly on entrance_main (X: -4.4..+4.4, Z: +36..+41)
    addScoredWalk(-4.4, 4.4, Z_BFAC, Z_OUT, colIvory);
    addScoredWalk(4.4, X_SWK - RAMP_SZ, Z_BFAC, Z_OUT);
    // West & East strips
    addScoredWalk(-X_SWK, -X_BLD, Z_CURB + RAMP_SZ, Z_OUT - RAMP_SZ);
    addScoredWalk(X_BLD, X_SWK, Z_CURB + RAMP_SZ, Z_OUT - RAMP_SZ);
    // Inner corner aprons filling behind corner ramps next to building walls
    addScoredWalk(-X_SWK + RAMP_SZ, -X_BLD, Z_CURB, Z_CURB + RAMP_SZ, colSand);
    addScoredWalk(X_BLD, X_SWK - RAMP_SZ, Z_CURB, Z_CURB + RAMP_SZ, colSand);
    addScoredWalk(-X_SWK + RAMP_SZ, -X_BLD, Z_OUT - RAMP_SZ, Z_OUT, colSand);
    addScoredWalk(X_BLD, X_SWK - RAMP_SZ, Z_OUT - RAMP_SZ, Z_OUT, colSand);

    // Beveled outer curbs around all 4 sidewalk sides of North & South blocks (leaving cuts at corners & driveways)
    // North block beveled curbs
    addBeveledCurbX(poolCurb, -X_SWK + RAMP_SZ, 17.3, -Z_OUT, -1, colCharcoal, colSand);
    addBeveledCurbX(poolCurb, 21.7, X_SWK - RAMP_SZ, -Z_OUT, -1, colCharcoal, colSand);
    addBeveledCurbX(poolCurb, -X_SWK + RAMP_SZ, -21.7, -Z_CURB, 1, colCharcoal, colSand);
    addBeveledCurbX(poolCurb, -17.3, X_SWK - RAMP_SZ, -Z_CURB, 1, colCharcoal, colSand);
    addBeveledCurbZ(poolCurb, -Z_OUT + RAMP_SZ, -Z_CURB - RAMP_SZ, -X_SWK, -1, colCharcoal, colSand);
    addBeveledCurbZ(poolCurb, -Z_OUT + RAMP_SZ, -Z_CURB - RAMP_SZ, X_SWK, 1, colCharcoal, colSand);
    // South block beveled curbs
    addBeveledCurbX(poolCurb, -X_SWK + RAMP_SZ, 17.3, Z_CURB, -1, colCharcoal, colSand);
    addBeveledCurbX(poolCurb, 21.7, X_SWK - RAMP_SZ, Z_CURB, -1, colCharcoal, colSand);
    addBeveledCurbX(poolCurb, -X_SWK + RAMP_SZ, -21.7, Z_OUT, 1, colCharcoal, colSand);
    addBeveledCurbX(poolCurb, -17.3, X_SWK - RAMP_SZ, Z_OUT, 1, colCharcoal, colSand);
    addBeveledCurbZ(poolCurb, Z_CURB + RAMP_SZ, Z_OUT - RAMP_SZ, -X_SWK, -1, colCharcoal, colSand);
    addBeveledCurbZ(poolCurb, Z_CURB + RAMP_SZ, Z_OUT - RAMP_SZ, X_SWK, 1, colCharcoal, colSand);

    // Central Landscaped Av. Ruben Dario Camellon (3 segments around pedestrian crosswalk cuts at X=+-26)
    for (const [xa, xb] of [[-30.2, -27.5], [-24.5, 24.5], [27.5, 30.2]]) {
      addBeveledCurbX(poolCurb, xa, xb, -Z_MED, -1, colCharcoal, colCantera);
      addBeveledCurbX(poolCurb, xa, xb, Z_MED, 1, colCharcoal, colCantera);
      addBeveledCurbZ(poolCurb, -Z_MED + 0.22, Z_MED - 0.22, xa, -1, colCharcoal, colCantera);
      addBeveledCurbZ(poolCurb, -Z_MED + 0.22, Z_MED - 0.22, xb, 1, colCharcoal, colCantera);
      // Raised green turf / garden soil bed inside camellon curb
      addSpanBox(poolSoil, xa + 0.20, xb - 0.20, 0.012, 0.148, -Z_MED + 0.20, Z_MED - 0.20, xb - xa > 10 ? colJade : colSand, {
        groundY: 0.0,
      });
    }
    // Pedestrian refuge strips inside camellon crosswalk openings at X = +-26
    for (const rx of [-26.0, 26.0]) {
      addSpanBox(poolWalk, rx - 1.48, rx + 1.48, 0.012, 0.048, -Z_MED, Z_MED, colIvory, { groundY: 0.0 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 Beveled ADA Corner Ramps + Amber Tactile Warning Plates + 2 Camellon Strips)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matStone, "ada_corner_concrete");
    const poolTact = createPrimPool(grp, matWarmOled, "ada_tactile_plates");

    const addTactilePad = (cx, yBase, cz, widthX, depthZ, yaw = 0) => {
      const mb = poolTact.get(900);
      mb.addBox(cx, yBase + 0.012, cz, widthX, 0.024, depthZ, colAmber, { yaw, groundY: yBase, aoStrength: 0.05 });
      const cols = Math.max(3, Math.round(widthX / 0.22));
      const rows = Math.max(2, Math.round(depthZ / 0.22));
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      for (let ix = 0; ix < cols; ix++) {
        for (let iz = 0; iz < rows; iz++) {
          const lx = -widthX * 0.40 + (ix / (cols - 1)) * widthX * 0.80;
          const lz = -depthZ * 0.36 + (iz / (rows - 1)) * depthZ * 0.72;
          mb.addCylinder(
            cx + lx * c + lz * s,
            yBase + 0.024,
            cz - lx * s + lz * c,
            0.032,
            0.020,
            0.018,
            6,
            colOrange,
            { groundY: yBase + 0.02, capBottom: false, aoStrength: 0.05 }
          );
        }
      }
    };

    for (const r of cornerRamps) {
      // Smoothly sloped 2-direction ramp quadrant descending from 0.160m inner edge to 0.020m street gutter
      addParametricPatch(
        poolConc,
        10,
        10,
        (u, v) => {
          const x = r.x0 + u * (r.x1 - r.x0);
          const z = r.z0 + v * (r.z1 - r.z0);
          const tx = r.sx > 0 ? 1.0 - u : u;
          const tz = r.sz > 0 ? 1.0 - v : v;
          const h = 0.022 + 0.138 * clamp(Math.min(1.0, (tx + tz) * 0.62), 0.0, 1.0);
          return [x, h, z];
        },
        (u, v, p) => (p[1] < 0.06 ? colSand : colIvory),
        { groundY: 0.0, uvScaleU: 2, uvScaleV: 2 }
      );
      // Vertical perimeter skirt grounding the ramp slab cleanly onto asphalt
      addSpanBox(poolConc, r.x0, r.x1, 0.012, 0.026, r.z0, r.z1, colCharcoal, { groundY: 0.0 });

      // Tactile warning strip aligned toward the main street crossing
      const midX = (r.x0 + r.x1) * 0.5;
      const midZ = (r.z0 + r.z1) * 0.5;
      addTactilePad(midX, 0.052, r.sz > 0 ? r.z1 - 0.58 : r.z0 + 0.58, 1.65, 0.62, 0);
      addTactilePad(r.sx > 0 ? r.x1 - 0.58 : r.x0 + 0.58, 0.052, midZ, 0.62, 1.35, 0);
    }

    // Two Camellon pedestrian refuge tactile warning strips at X = +-26.0
    for (const rx of [-26.0, 26.0]) {
      addTactilePad(rx, 0.048, -1.25, 2.2, 0.52, 0);
      addTactilePad(rx, 0.048, 1.25, 2.2, 0.52, 0);
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 Sloped Cochera Curb Cuts + Flared Wings + Cast-Iron Trench Drains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matStone, "driveway_concrete_aprons");
    const poolGrate = createPrimPool(grp, matMetal, "driveway_trench_drains");

    for (const dw of driveways) {
      const zMin = Math.min(dw.zEdge, dw.zWall);
      const zMax = Math.max(dw.zEdge, dw.zWall);
      // Recessed sloped concrete driveway pad descending from 0.160m at wall to 0.018m at gutter
      addParametricPatch(
        poolApron,
        14,
        10,
        (u, v) => {
          const x = dw.x0 + u * (dw.x1 - dw.x0);
          const z = zMin + v * (zMax - zMin);
          const tWall = dw.outDir > 0 ? (zMax - z) / (zMax - zMin) : (z - zMin) / (zMax - zMin);
          const sideFlare = Math.min(1.0, Math.min(u, 1.0 - u) * 5.0);
          const y = 0.020 + 0.140 * clamp(tWall * 0.85 + 0.15 * (1.0 - sideFlare), 0.0, 1.0);
          return [x, y, z];
        },
        (u, v) => (u < 0.14 || u > 0.86 ? colSand : colIvory),
        { groundY: 0.0, uvScaleU: 3, uvScaleV: 3 }
      );
      // Flared triangular cheek curbs on left & right sides of driveway recess
      for (const sx of [dw.x0, dw.x1]) {
        const inward = sx === dw.x0 ? 1 : -1;
        const mbC = poolApron.get(48);
        mbC.addBox(sx + inward * 0.10, 0.088, (zMin + zMax) * 0.5, 0.20, 0.148, zMax - zMin, colCharcoal, { groundY: 0.0 });
      }
      // Depressed gutter lip at street edge
      addSpanBox(poolApron, dw.x0, dw.x1, 0.012, 0.036, dw.zEdge - 0.18, dw.zEdge + 0.18, colCharcoal, { groundY: 0.0 });

      // Cast-iron linear drainage trench grate near building facade
      const drainZ = dw.zWall + dw.outDir * 0.90;
      const mbG = poolGrate.get(400);
      addSpanBox(poolApron, dw.x0 + 0.22, dw.x1 - 0.22, 0.02, 0.125, drainZ - 0.20, drainZ + 0.20, colIronDark, { groundY: 0.0 });
      for (let bx = dw.x0 + 0.34; bx <= dw.x1 - 0.34; bx += 0.28) {
        mbG.addBox(bx, 0.138, drainZ, 0.12, 0.024, 0.32, colIronDark, { groundY: 0.12 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (22 Off-Asphalt Stone Pits + Jacaranda, Primavera & Jade Canopy)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolWell = createPrimPool(grp, matStone, "tree_pit_copings");
    const poolGrate = createPrimPool(grp, matMetal, "tree_pit_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "jacaranda_primavera_canopies");

    const treePits = [
      // Central Camellon (6 grand trees alternating Jacaranda & Primavera!)
      { x: -20.0, z: 0.0, y: 0.148, species: "jacaranda", h: 9.8, r: 1.05 },
      { x: -12.0, z: 0.0, y: 0.148, species: "primavera", h: 9.2, r: 1.05 },
      { x: -4.0, z: 0.0, y: 0.148, species: "jacaranda", h: 10.2, r: 1.05 },
      { x: 4.0, z: 0.0, y: 0.148, species: "primavera", h: 9.6, r: 1.05 },
      { x: 12.0, z: 0.0, y: 0.148, species: "jacaranda", h: 9.9, r: 1.05 },
      { x: 20.0, z: 0.0, y: 0.148, species: "primavera", h: 9.0, r: 1.05 },
      // North block, South banqueta (clear of driveway at X=-19.5 & corner ramps)
      { x: -11.5, z: -11.4, y: SWK_Y, species: "primavera", h: 8.2, r: 0.90 },
      { x: -5.0, z: -11.4, y: SWK_Y, species: "jacaranda", h: 8.6, r: 0.90 },
      { x: 5.0, z: -11.4, y: SWK_Y, species: "jade", h: 7.8, r: 0.90 },
      { x: 21.0, z: -11.4, y: SWK_Y, species: "jacaranda", h: 8.5, r: 0.90 },
      // South block, North banqueta (clear of driveway at X=+19.5 & corner ramps)
      { x: -21.0, z: 11.4, y: SWK_Y, species: "jacaranda", h: 8.4, r: 0.90 },
      { x: -5.0, z: 11.4, y: SWK_Y, species: "jade", h: 7.9, r: 0.90 },
      { x: 5.0, z: 11.4, y: SWK_Y, species: "primavera", h: 8.6, r: 0.90 },
      { x: 11.5, z: 11.4, y: SWK_Y, species: "jacaranda", h: 8.1, r: 0.90 },
      // South block, South banqueta (clear of entrance_main X=0 & driveway X=-19.5)
      { x: -11.5, z: 38.8, y: SWK_Y, species: "primavera", h: 8.3, r: 0.90 },
      { x: -5.2, z: 38.8, y: SWK_Y, species: "jacaranda", h: 8.7, r: 0.90 },
      { x: 5.2, z: 38.8, y: SWK_Y, species: "jacaranda", h: 8.7, r: 0.90 },
      { x: 21.0, z: 38.8, y: SWK_Y, species: "jade", h: 8.0, r: 0.90 },
      // North block, North banqueta (clear of driveway X=+19.5)
      { x: -21.0, z: -38.8, y: SWK_Y, species: "jade", h: 8.0, r: 0.90 },
      { x: -5.2, z: -38.8, y: SWK_Y, species: "primavera", h: 8.5, r: 0.90 },
      { x: 5.2, z: -38.8, y: SWK_Y, species: "jacaranda", h: 8.6, r: 0.90 },
      { x: 11.5, z: -38.8, y: SWK_Y, species: "primavera", h: 8.2, r: 0.90 },
    ];

    for (let i = 0; i < treePits.length; i++) {
      const p = treePits[i];
      // Cantera coping border ring & dark soil bed
      poolWell.get(512).addRing(p.x, p.y, p.z, p.r * 0.72, p.r, 0.22, 16, colCantera, { groundY: p.y });
      poolTrees.get(64).addCylinder(p.x, p.y, p.z, p.r * 0.71, p.r * 0.71, 0.04, 12, colSoil, { groundY: p.y });
      // Perforated cast-bronze radial tree grate
      poolGrate.get(256).addRing(p.x, p.y + 0.04, p.z, p.r * 0.34, p.r * 0.70, 0.018, 12, colBronze, { groundY: p.y });

      const foliage = p.species === "jacaranda"
        ? (i % 2 === 0 ? colJacaranda : colJacarandaLite)
        : p.species === "primavera"
          ? colPrimavera
          : colFoliage;

      poolTrees.get(3200).addTreeCluster(p.x, p.y + 0.02, p.z, 1, 0.0, p.h, colParotaDark, foliage, {
        seed: 1250 + i * 71,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: p.y,
      });
    }

    // Low ornamental agave/bougainvillea shrubs between central camellon trees
    const mbSh = poolTrees.get(2400);
    for (const sx of [-23.0, -16.0, -8.0, 0.0, 8.0, 16.0, 23.0]) {
      for (const sz of [-0.95, 0.95]) {
        mbSh.addSphere(sx, 0.34, sz, 0.42, 0.28, 0.36, 5, 7, sx % 16 === 0 ? colJade : colFoliage, { groundY: 0.148 });
      }
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // Shared Helpers for Building Volumes (North & South Stepped Blocks)
  // =========================================================================
  function buildBlockVolumes(groupName, volumes, zNorth, zSouth, isSouthBlock) {
    const grp = scene.createMeshGroup(groupName);
    const poolWall = createPrimPool(grp, matFacade, `${groupName}_walls`);
    const poolStone = createPrimPool(grp, matStone, `${groupName}_trim`);
    const poolWood = createPrimPool(grp, matParotaTerra, `${groupName}_wood`);
    const poolMetal = createPrimPool(grp, matMetal, `${groupName}_iron`);
    const poolGlass = createPrimPool(grp, matGlass, `${groupName}_glass`);
    const poolPlant = createPrimPool(grp, matBotanical, `${groupName}_planters`);
    const poolGlow = createPrimPool(grp, matWarmOled, `${groupName}_coves`);

    const depth = zSouth - zNorth;
    const zMid = (zNorth + zSouth) * 0.5;

    const addBalcony = (bx, by, bz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      // Recessed glazing door
      poolGlass.get(24).addBox(bx + nx * 0.04, by + 1.12, bz + nz * 0.04, 1.92, 2.08, 0.08, colAmber, { yaw, groundY: by });
      poolMetal.get(48).addBox(bx + nx * 0.07, by + 1.12, bz + nz * 0.07, 0.08, 2.08, 0.10, colIronDark, { yaw, groundY: by });
      // Cantilevered travertine slab + warm OLED under-cove
      poolStone.get(24).addBox(bx + nx * 0.46, by + 0.08, bz + nz * 0.46, 2.40, 0.16, 0.90, colIvory, { yaw, groundY: by });
      poolGlow.get(24).addBox(bx + nx * 0.78, by - 0.01, bz + nz * 0.78, 1.90, 0.02, 0.05, colAmber, { yaw, groundY: by - 0.1, aoStrength: 0.03 });
      // Wrought-iron balustrade top rail + balusters
      const mbR = poolMetal.get(480);
      const rOff = 0.86;
      const hw = 1.12;
      const bxL = bx + nx * 0.06 - nz * hw;
      const bzL = bz + nz * 0.06 + nx * hw;
      const rxL = bx + nx * rOff - nz * hw;
      const rzL = bz + nz * rOff + nx * hw;
      const rxR = bx + nx * rOff + nz * hw;
      const rzR = bz + nz * rOff - nx * hw;
      const bxR = bx + nx * 0.06 + nz * hw;
      const bzR = bz + nz * 0.06 - nx * hw;
      mbR.addTube([[bxL, by + 0.98, bzL], [rxL, by + 0.98, rzL], [rxR, by + 0.98, rzR], [bxR, by + 0.98, bzR]], 0.025, 5, colIronDark, { groundY: by });
      for (let sp = -3; sp <= 3; sp++) {
        const t = (sp + 3) / 6;
        mbR.addCylinder(rxL + (rxR - rxL) * t, by + 0.16, rzL + (rzR - rzL) * t, 0.016, 0.016, 0.82, 5, colIronDark, { groundY: by, capTop: false, capBottom: false });
      }
      // Corner terracotta planter box with foliage
      const plX = bx + nx * 0.72 + nz * 0.74;
      const plZ = bz + nz * 0.72 - nx * 0.74;
      poolWood.get(24).addBox(plX, by + 0.30, plZ, 0.68, 0.28, 0.28, colTerra, { yaw, groundY: by });
      poolPlant.get(160).addSphere(plX, by + 0.52, plZ, 0.24, 0.19, 0.20, 5, 7, colFoliage, { groundY: by + 0.3 });
    };

    const addRecessedWindow = (wx, wy, wz, nx, nz, winW = 1.95, winH = 1.92) => {
      const yaw = Math.atan2(nx, nz);
      // Stone outer surround jambs, sill & lintel for genuine recessed depth
      const mbS = poolStone.get(96);
      mbS.addBox(wx + nx * 0.09, wy - winH * 0.5 - 0.07, wz + nz * 0.09, winW + 0.26, 0.12, 0.24, colIvory, { yaw, groundY: wy - 1.0 });
      mbS.addBox(wx + nx * 0.09, wy + winH * 0.5 + 0.08, wz + nz * 0.09, winW + 0.28, 0.14, 0.22, colIvory, { yaw, groundY: wy + 1.0 });
      mbS.addBox(wx + nx * 0.07 - nz * (winW * 0.5 + 0.06), wy, wz + nz * 0.07 + nx * (winW * 0.5 + 0.06), 0.12, winH, 0.18, colIvory, { yaw, groundY: wy });
      mbS.addBox(wx + nx * 0.07 + nz * (winW * 0.5 + 0.06), wy, wz + nz * 0.07 - nx * (winW * 0.5 + 0.06), 0.12, winH, 0.18, colIvory, { yaw, groundY: wy });
      // Glass pane + bronze central mullion
      poolGlass.get(24).addBox(wx + nx * 0.02, wy, wz + nz * 0.02, winW, winH, 0.06, colAmber, { yaw, groundY: wy });
      poolMetal.get(24).addBox(wx + nx * 0.05, wy, wz + nz * 0.05, 0.06, winH, 0.08, colIronDark, { yaw, groundY: wy });
      poolMetal.get(24).addBox(wx + nx * 0.05, wy + 0.25, wz + nz * 0.05, winW, 0.05, 0.08, colIronDark, { yaw, groundY: wy });
    };

    const addStorefrontBay = (wx, wz, nx, nz, isPorton = false) => {
      const yaw = Math.atan2(nx, nz);
      if (isPorton) {
        // Parota-slatted Providencia vehicular cochera porton
        poolWood.get(160).addBox(wx + nx * 0.05, 1.56, wz + nz * 0.05, 3.85, 2.80, 0.12, colParota, { yaw, groundY: SWK_Y });
        for (let sx = -1.6; sx <= 1.6; sx += 0.40) {
          poolMetal.get(24).addBox(wx + nx * 0.12 + nz * sx, 1.56, wz + nz * 0.12 - nx * sx, 0.05, 2.74, 0.05, colIronDark, { yaw, groundY: SWK_Y });
        }
        poolStone.get(24).addBox(wx + nx * 0.14, 3.06, wz + nz * 0.14, 4.25, 0.24, 0.32, colCharcoal, { yaw, groundY: 2.9 });
      } else {
        // Ground-floor Providencia boutique / cafe storefront with bronze canopy
        poolGlass.get(24).addBox(wx + nx * 0.04, 1.88, wz + nz * 0.04, 2.65, 2.75, 0.08, colAmber, { yaw, groundY: SWK_Y });
        poolMetal.get(48).addBox(wx + nx * 0.07, 1.88, wz + nz * 0.07, 0.07, 2.75, 0.10, colIronDark, { yaw, groundY: SWK_Y });
        poolMetal.get(24).addBox(wx + nx * 0.48, 3.36, wz + nz * 0.48, 2.90, 0.12, 0.92, colCharcoal, { yaw, groundY: 3.2 });
        poolGlow.get(24).addBox(wx + nx * 0.48, 3.28, wz + nz * 0.48, 2.50, 0.03, 0.12, colAmber, { yaw, groundY: 3.2, aoStrength: 0.03 });
        poolStone.get(24).addBox(wx + nx * 0.12, 0.34, wz + nz * 0.12, 2.82, 0.36, 0.22, colCantera, { yaw, groundY: SWK_Y });
      }
    };

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const floorH = vol.h / vol.floors;
      const yTop = SWK_Y + vol.h;

      // ---- Core Walls (strictly split around mainEntranceS aperture so doorway is 100% HOLLOW!) ----
      if (vol.mainEntranceS) {
        // South (+Z) facade split into left bay, right bay, and upper transom above Y=4.36m!
        addSpanBox(poolWall, vol.x0, -1.90, SWK_Y, 4.36, zSouth - 0.34, zSouth, vol.wall, { groundY: SWK_Y });
        addSpanBox(poolWall, 1.90, vol.x1, SWK_Y, 4.36, zSouth - 0.34, zSouth, vol.wall, { groundY: SWK_Y });
        addSpanBox(poolWall, vol.x0, vol.x1, 4.36, yTop, zSouth - 0.34, zSouth, vol.wall, { groundY: SWK_Y });
        // Plinth bands left & right of entrance_main ONLY
        addSpanBox(poolStone, vol.x0, -1.92, SWK_Y, 0.96, zSouth - 0.02, zSouth + 0.08, vol.plinth, { groundY: SWK_Y });
        addSpanBox(poolStone, 1.92, vol.x1, SWK_Y, 0.96, zSouth - 0.02, zSouth + 0.08, vol.plinth, { groundY: SWK_Y });
        // Rear (-Z) wall, West/East party walls, leaving X in [-5.2,+5.2], Z in [29.8,36.0] hollow for foyer!
        addSpanBox(poolWall, vol.x0, vol.x1, SWK_Y, yTop, zNorth, zNorth + 0.34, vol.wall, { groundY: SWK_Y });
        addSpanBox(poolWall, vol.x0, vol.x0 + 0.34, SWK_Y, yTop, zNorth, zSouth, vol.wall, { groundY: SWK_Y });
        addSpanBox(poolWall, vol.x1 - 0.34, vol.x1, SWK_Y, yTop, zNorth, zSouth, vol.wall, { groundY: SWK_Y });
        // Inner core behind foyer (Z: zNorth..29.75) + upper floors above lobby ceiling (Y: 4.36..yTop)
        addSpanBox(poolWall, vol.x0 + 0.34, vol.x1 - 0.34, SWK_Y, yTop, zNorth + 0.34, 29.75, vol.wall, { groundY: SWK_Y });
        addSpanBox(poolWall, vol.x0 + 0.34, vol.x1 - 0.34, 4.36, yTop, 29.75, zSouth - 0.34, vol.wall, { groundY: 4.36 });
        addSpanBox(poolWall, vol.x0 + 0.34, -5.25, SWK_Y, 4.36, 29.75, zSouth - 0.34, vol.wall, { groundY: SWK_Y });
        addSpanBox(poolWall, 5.25, vol.x1 - 0.34, SWK_Y, 4.36, 29.75, zSouth - 0.34, vol.wall, { groundY: SWK_Y });
      } else {
        // Solid structural mass shell for secondary stepped volumes
        addSpanBox(poolWall, vol.x0, vol.x1, SWK_Y, yTop, zNorth, zSouth, vol.wall, { groundY: SWK_Y });
        addSpanBox(poolStone, vol.x0 - 0.04, vol.x1 + 0.04, SWK_Y, 0.96, zNorth - 0.06, zSouth + 0.06, vol.plinth, { groundY: SWK_Y });
      }

      // ---- Inter-floor horizontal stringcourses & molded cornice wrap ----
      const mbSt = poolStone.get(2000);
      for (let f = 1; f < vol.floors; f++) {
        const fy = SWK_Y + f * floorH;
        // Skip crossing the entrance_main aperture on ground-level transition if too low
        if (!vol.mainEntranceS || fy >= 4.45) {
          mbSt.addBox(cx, fy, zSouth + 0.09, w + 0.14, 0.18, 0.24, vol.trim, { groundY: fy });
        } else {
          addSpanBox(poolStone, vol.x0, -2.02, fy - 0.09, fy + 0.09, zSouth - 0.04, zSouth + 0.21, vol.trim, { groundY: fy });
          addSpanBox(poolStone, 2.02, vol.x1, fy - 0.09, fy + 0.09, zSouth - 0.04, zSouth + 0.21, vol.trim, { groundY: fy });
        }
        mbSt.addBox(cx, fy, zNorth - 0.09, w + 0.14, 0.18, 0.24, vol.trim, { groundY: fy });
      }
      mbSt.addCorniceProfile(cx, yTop - 0.34, zMid, 0, 0.40, null, colIvory, {
        wrapRect: [w + 0.12, depth + 0.12],
        height: 0.34,
        groundY: vol.h,
      });

      // ---- Vertical Parota brise-soleil fins ----
      if (vol.finsS || vol.finsN) {
        const fz = vol.finsS ? zSouth + 0.24 : zNorth - 0.24;
        const mbFn = poolWood.get(1600);
        for (let fx = vol.x0 + 0.8; fx <= vol.x1 - 0.8; fx += 0.82) {
          mbFn.addCylinder(fx, SWK_Y + floorH + 0.2, fz, 0.055, 0.055, vol.h - floorH - 0.6, 6, colParota, {
            groundY: SWK_Y + floorH,
            capTop: false,
            capBottom: false,
          });
        }
      }

      // ---- Ground-floor colonnade arcades (portales) on boulevard side ----
      if (vol.arcadeS) {
        const bays = Math.max(2, Math.floor((w - 1.2) / 3.4));
        const bayW = (w - 0.6) / bays;
        poolStone.get(2200).addArcadeRow(cx, SWK_Y, zSouth + 0.65, bays, bayW, Math.min(4.2, floorH + 0.5), 0.72, 0.48, colCantera, {
          segs: 10,
          groundY: SWK_Y,
          keystone: true,
        });
        poolStone.get(48).addBox(cx, SWK_Y + Math.min(4.2, floorH + 0.5), zSouth + 0.35, w, 0.22, 0.90, colSand, { groundY: 3.6 });
      }
      if (vol.arcadeN) {
        const bays = Math.max(2, Math.floor((w - 1.2) / 3.4));
        const bayW = (w - 0.6) / bays;
        poolStone.get(2200).addArcadeRow(cx, SWK_Y, zNorth - 0.65, bays, bayW, Math.min(4.2, floorH + 0.5), 0.72, 0.48, colCantera, {
          yaw: Math.PI,
          segs: 10,
          groundY: SWK_Y,
          keystone: true,
        });
        poolStone.get(48).addBox(cx, SWK_Y + Math.min(4.2, floorH + 0.5), zNorth - 0.35, w, 0.22, 0.90, colSand, { groundY: 3.6 });
      }

      // ---- Ground-floor storefronts & vehicular portones ----
      const bayCount = Math.max(2, Math.round(w / 4.2));
      for (let bi = 0; bi < bayCount; bi++) {
        const bx = vol.x0 + (bi + 0.5) * (w / bayCount);
        // South (+Z) face
        if (vol.mainEntranceS && Math.abs(bx) < 3.4) {
          // Leave open for entrance_main
        } else if (vol.portonS !== undefined && Math.abs(bx - vol.portonS) < 3.6) {
          // Dedicated porton placed precisely below
        } else if (!vol.arcadeS) {
          addStorefrontBay(bx, zSouth, 0, 1, false);
        }
        // North (-Z) face
        if (vol.portonN !== undefined && Math.abs(bx - vol.portonN) < 3.6) {
          // Dedicated porton placed precisely below
        } else if (!vol.arcadeN) {
          addStorefrontBay(bx, zNorth, 0, -1, false);
        }
      }
      if (vol.portonS !== undefined) addStorefrontBay(vol.portonS, zSouth, 0, 1, true);
      if (vol.portonN !== undefined) addStorefrontBay(vol.portonN, zNorth, 0, -1, true);

      // ---- Upper-floor recessed windows & alternating wrought-iron balconies ----
      const winCount = Math.max(2, Math.round(w / 3.8));
      for (let f = 1; f < vol.floors; f++) {
        const fy = SWK_Y + f * floorH;
        for (let wi = 0; wi < winCount; wi++) {
          const wx = vol.x0 + (wi + 0.5) * (w / winCount);
          const hasBalc = (f + wi) % 2 === 0;
          if (vol.mainEntranceS && f === 1 && Math.abs(wx) < 2.6) {
            addRecessedWindow(wx, Math.max(fy + floorH * 0.55, 5.92), zSouth, 0, 1, 2.20, 1.15);
          } else if (hasBalc) {
            addBalcony(wx, fy, zSouth, 0, 1);
          } else {
            addRecessedWindow(wx, fy + floorH * 0.52, zSouth, 0, 1);
          }

          if ((f + wi + 1) % 2 === 0) {
            addBalcony(wx, fy, zNorth, 0, -1);
          } else {
            addRecessedWindow(wx, fy + floorH * 0.52, zNorth, 0, -1);
          }
        }
      }

      // ---- Corner East/West end facades facing side streets ----
      if (vol.x0 <= -X_BLD + 0.1 || vol.x1 >= X_BLD - 0.1) {
        const isEast = vol.x1 >= X_BLD - 0.1;
        const fx = isEast ? vol.x1 : vol.x0;
        const nx = isEast ? 1 : -1;
        for (const wz of [zNorth + 4.4, zMid, zSouth - 4.4]) {
          addStorefrontBay(fx, wz, nx, 0, false);
          for (let f = 1; f < vol.floors; f++) {
            const fy = SWK_Y + f * floorH;
            if (f % 2 === 1 && Math.abs(wz - zMid) < 1.0) {
              addBalcony(fx, fy, wz, nx, 0);
            } else {
              addRecessedWindow(fx, fy + floorH * 0.52, wz, nx, 0);
            }
          }
        }
      }
    }

    // Small architectural boulevard vestibule accent on North Block facing Av. Ruben Dario (Z=-14.0)
    if (!isSouthBlock) {
      poolGlow.get(48).addBox(0.0, 4.48, zSouth + 0.72, 4.2, 0.16, 0.08, colAmber, { groundY: 4.3, aoStrength: 0.03 });
      poolWood.get(48).addBox(0.0, 4.32, zSouth + 0.45, 4.6, 0.14, 0.85, colParota, { groundY: 4.2 });
    }

    nodeMap.set(groupName, scene.addNode({ name: groupName, mesh: grp.index }));
  }

  // =========================================================================
  // 5. North_Facade_Block_Stepped
  // =========================================================================
  buildBlockVolumes("North_Facade_Block_Stepped", northVolumes, -Z_BFAC, -Z_BIN, false);

  // =========================================================================
  // 6. South_Facade_Block_Stepped
  // =========================================================================
  buildBlockVolumes("South_Facade_Block_Stepped", southVolumes, Z_BIN, Z_BFAC, true);

  // =========================================================================
  // 7. entrance_main (TRUE OPEN +Z Walkable Lobby Foyer on South Block at localX = 0.0, localZ = +36.0!)
  //    Aperture: X in [-1.90, +1.90] (3.80m W >= 2.8m) x Y in [0.16, 4.36] (4.20m H >= 3.4m)
  //    Hollow walkable foyer: X in [-5.2, +5.2], Z in [+29.8, +36.0] (6.20m D >= 4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStone, "ent_portal_travertine");
    const poolWood = createPrimPool(grp, matParotaTerra, "ent_foyer_parota");
    const poolBronze = createPrimPool(grp, matMetal, "ent_portal_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "ent_open_pivot_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "ent_foyer_oled");

    const fz = Z_BFAC; // +36.00 m
    const mbSt = poolStone.get(2400);
    const mbWd = poolWood.get(1800);
    const mbBz = poolBronze.get(1200);
    const mbGl = poolGlass.get(240);
    const mbOl = poolGlow.get(1200);

    // Flush travertine welcome threshold carpet extending onto apron
    mbSt.addBox(0.0, SWK_Y + 0.005, fz + 0.45, 4.60, 0.010, 1.30, colIvory, { groundY: SWK_Y });

    // Sculpted flanking fluted cantera pilasters & stone jambs (clear aperture = 3.80m!)
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 2.04, 2.26, fz - 0.16, 0.28, 4.20, 0.56, colIvory, { groundY: SWK_Y });
      mbSt.addCylinder(sx * 2.30, SWK_Y, fz + 0.28, 0.29, 0.26, 4.22, 18, colCantera, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        groundY: SWK_Y,
      });
      // Swung-open bronze & warm-glass pivot doors parked cleanly flush along inner doorway jambs
      mbGl.addBox(sx * 1.84, 2.05, fz - 0.85, 0.06, 3.74, 1.36, colAmber, { groundY: SWK_Y });
      mbBz.addBox(sx * 1.84, 2.05, fz - 1.54, 0.08, 3.78, 0.08, colBronze, { groundY: SWK_Y });
      mbBz.addCylinder(sx * 1.76, 1.25, fz - 1.28, 0.020, 0.020, 1.45, 8, colBronze, { groundY: 1.1 });
    }

    // Cantilevered bronze & parota-slat marquee strictly ABOVE Y = 4.36 m!
    mbBz.addBox(0.0, 4.54, fz + 0.95, 5.60, 0.28, 2.15, colIronDark, { groundY: 4.36 });
    mbWd.addBox(0.0, 4.74, fz + 0.95, 5.80, 0.12, 2.28, colParota, { groundY: 4.5 });
    for (let s = -11; s <= 11; s++) {
      mbWd.addBox(s * 0.24, 4.38, fz + 0.95, 0.10, 0.05, 1.98, colParotaDark, { groundY: 4.36 });
    }
    // Warm amber OLED signage band on marquee front edge
    mbBz.addBox(0.0, 4.96, fz + 2.04, 3.80, 0.36, 0.10, colCharcoal, { groundY: 4.7 });
    mbOl.addBox(0.0, 4.96, fz + 2.10, 3.52, 0.18, 0.03, colAmber, { groundY: 4.7, aoStrength: 0.02 });

    // Hollow Walkable Lobby Foyer (X: -5.2..+5.2, Z: +29.8..+36.0, 6.2m deep)
    addParametricPatch(
      poolStone,
      16,
      12,
      (u, v) => [-5.2 + u * 10.4, SWK_Y + 0.008, fz - v * 6.2],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 6)) % 2 === 0 ? colIvory : colCantera),
      { groundY: SWK_Y, uvScaleU: 5, uvScaleV: 3 }
    );
    // Acoustic wave-ribbed parota ceiling (Y = 4.08..4.34 m)
    addParametricPatch(
      poolWood,
      20,
      10,
      (u, v) => [-5.2 + u * 10.4, 4.18 + 0.14 * Math.sin(u * Math.PI * 8), 29.8 + v * 6.2],
      colParota,
      { groundY: 3.9, uvScaleU: 5, uvScaleV: 3, flip: true }
    );
    // Foyer interior side & rear walls
    mbSt.addBox(-5.12, 2.26, 32.9, 0.20, 4.20, 6.2, colCream, { groundY: SWK_Y });
    mbSt.addBox(5.12, 2.26, 32.9, 0.20, 4.20, 6.2, colCream, { groundY: SWK_Y });
    mbWd.addBox(0.0, 2.26, 29.88, 10.4, 4.20, 0.20, colParotaDark, { groundY: SWK_Y });

    // Concierge desk (West X = -3.4) & lounge bench/table (East X = +3.5), keeping central 3.8m aisle open!
    mbSt.addCylinder(-3.5, SWK_Y, 32.6, 0.96, 0.96, 1.04, 16, colCantera, { flutes: 10, fluteDepth: 0.06, groundY: SWK_Y });
    mbWd.addCylinder(-3.5, SWK_Y + 1.04, 32.6, 1.06, 1.06, 0.08, 16, colParota, { groundY: 1.1 });
    mbWd.addBox(3.6, SWK_Y + 0.24, 32.8, 0.88, 0.46, 2.75, colTerra, { groundY: SWK_Y });
    mbSt.addCylinder(2.55, SWK_Y, 32.8, 0.50, 0.46, 0.36, 14, colIvory, { groundY: SWK_Y });

    // Rear twin bronze elevator doors & warm accent cove
    for (const ex of [-1.40, 1.40]) {
      mbBz.addBox(ex, 1.54, 30.05, 1.40, 2.72, 0.12, colBronze, { groundY: SWK_Y });
      mbBz.addBox(ex, 1.52, 30.12, 1.14, 2.54, 0.05, colIronDark, { groundY: SWK_Y });
    }
    mbOl.addBox(0.0, 3.22, 30.06, 4.70, 0.08, 0.06, colAmber, { groundY: 3.1, aoStrength: 0.02 });

    // Twin concentric amber OLED ring chandeliers
    for (const cz of [31.5, 34.1]) {
      mbBz.addCylinder(0.0, 3.52, cz, 0.024, 0.024, 0.64, 6, colBronze, { groundY: 3.4 });
      mbOl.addRing(0.0, 3.48, cz, 0.68, 0.78, 0.06, 18, colAmber, { groundY: 3.3, aoStrength: 0.02 });
      mbOl.addRing(0.0, 3.32, cz, 0.34, 0.42, 0.05, 16, colOrange, { groundY: 3.2, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (10 Multi-Level Roofs, Parapets, Teja Eaves, Solar, HVAC, Tinacos & Penthouses)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matParotaTerra, "azotea_decks_tejas");
    const poolParapet = createPrimPool(grp, matFacade, "azotea_parapets");
    const poolStone = createPrimPool(grp, matStone, "azotea_copings_curbs");
    const poolMetal = createPrimPool(grp, matMetal, "azotea_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matGlass, "azotea_skylights");
    const poolPlant = createPrimPool(grp, matBotanical, "azotea_terrace_greens");

    const allRoofs = [
      ...northVolumes.map((v) => ({ ...v, zN: -Z_BFAC, zS: -Z_BIN })),
      ...southVolumes.map((v) => ({ ...v, zN: Z_BIN, zS: Z_BFAC })),
    ];

    for (let i = 0; i < allRoofs.length; i++) {
      const r = allRoofs[i];
      const w = r.x1 - r.x0;
      const d = r.zS - r.zN;
      const cx = (r.x0 + r.x1) * 0.5;
      const cz = (r.zN + r.zS) * 0.5;
      const ry = SWK_Y + r.h;
      const ph = 0.96;

      // Elastomeric white or terracotta waterproofed roof deck
      addSpanBox(poolDeck, r.x0 + 0.25, r.x1 - 0.25, ry, ry + 0.08, r.zN + 0.25, r.zS - 0.25, r.roof === "white" ? colIvory : colTerra, {
        groundY: ry,
      });

      // Perimeter parapet walls + proud travertine coping caps
      const mbP = poolParapet.get(160);
      const mbS = poolStone.get(240);
      mbP.addBox(cx, ry + ph * 0.5, r.zS - 0.16, w, ph, 0.30, r.wall, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, r.zN + 0.16, w, ph, 0.30, r.wall, { groundY: ry });
      mbP.addBox(r.x0 + 0.16, ry + ph * 0.5, cz, 0.30, ph, d - 0.30, r.wall, { groundY: ry });
      mbP.addBox(r.x1 - 0.16, ry + ph * 0.5, cz, 0.30, ph, d - 0.30, r.wall, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.04, r.zS - 0.16, w + 0.08, 0.08, 0.40, colIvory, { groundY: ry + ph });
      mbS.addBox(cx, ry + ph + 0.04, r.zN + 0.16, w + 0.08, 0.08, 0.40, colIvory, { groundY: ry + ph });
      mbS.addBox(r.x0 + 0.16, ry + ph + 0.04, cz, 0.40, 0.08, d + 0.08, colIvory, { groundY: ry + ph });
      mbS.addBox(r.x1 - 0.16, ry + ph + 0.04, cz, 0.40, 0.08, d + 0.08, colIvory, { groundY: ry + ph });

      // Pitched terracotta barrel-tile accent pavilion on lower terracotta roofs
      if (r.roof === "terra" && !r.pitchedRoofEave) {
        poolDeck.get(900).addPitchedTileRoof(cx, ry + 0.10, cz - d * 0.18, Math.min(w - 1.8, 7.6), 1.45, 6.2, colTerra, {
          tilePitch: 0.56,
          maxCourses: 12,
          groundY: ry,
          overhang: 0.35,
        });
      }
      if (r.pitchedRoofEave) {
        poolDeck.get(1200).addPitchedTileRoof(cx, ry + 0.12, cz, w - 1.4, 1.85, d - 6.0, colTerraDark, {
          tilePitch: 0.55,
          maxCourses: 14,
          groundY: ry,
          overhang: 0.45,
        });
      }

      // 5-story tower stairhead/elevator penthouse keeping total height cleanly <= 17.95 m!
      if (r.penthouse) {
        const pw = 5.4;
        const pd = 6.2;
        const pH = 1.38;
        addSpanBox(poolParapet, cx - pw * 0.5, cx + pw * 0.5, ry + 0.08, ry + 0.08 + pH, cz - pd * 0.5 - 3.6, cz + pd * 0.5 - 3.6, colCream, {
          groundY: ry,
        });
        addSpanBox(poolStone, cx - pw * 0.5 - 0.15, cx + pw * 0.5 + 0.15, ry + 0.08 + pH, ry + 0.22 + pH, cz - pd * 0.5 - 3.75, cz + pd * 0.5 - 3.45, colCharcoal, {
          groundY: ry + pH,
        });
        // Rooftop amber-glazed skylight atrium on south side of penthouse
        mbS.addBox(cx, ry + 0.24, cz + 4.4, 3.6, 0.36, 3.6, colIvory, { groundY: ry });
        poolGlass.get(200).addLathe(cx, ry + 0.42, cz + 4.4, [[2.15, 0], [1.35, 0.50], [0.0, 0.92]], 4, colAmber, {
          phase: Math.PI * 0.25,
          groundY: ry + 0.4,
        });
      } else if (!r.pitchedRoofEave) {
        // Curb-mounted pyramid skylight on middle roofs
        mbS.addBox(cx, ry + 0.22, cz + 4.8, 2.5, 0.32, 2.5, colIvory, { groundY: ry });
        poolGlass.get(160).addLathe(cx, ry + 0.38, cz + 4.8, [[1.48, 0], [0.92, 0.36], [0.0, 0.68]], 4, colAmber, {
          phase: Math.PI * 0.25,
          groundY: ry + 0.35,
        });
      }

      // Tilted solar water heaters (dark collector panels + insulated cream tanks)
      const mbMt = poolMetal.get(600);
      const sx0 = cx - w * 0.26;
      for (const offZ of [-6.8, -4.4]) {
        const tz = cz + offZ;
        if (Math.abs(tz - cz) > d * 0.42) continue;
        mbMt.addBox(sx0, ry + 0.52, tz, 2.2, 0.08, 1.45, colCharcoal, { groundY: ry });
        mbMt.addBox(sx0 - 0.85, ry + 0.28, tz, 0.08, 0.48, 1.25, colBronze, { groundY: ry });
        mbMt.addBox(sx0 + 0.85, ry + 0.28, tz, 0.08, 0.48, 1.25, colBronze, { groundY: ry });
        mbS.addBox(sx0, ry + 0.86, tz - 0.68, 1.8, 0.34, 0.36, colSand, { groundY: ry + 0.7 });
      }

      // Screened HVAC chiller unit with circular shroud
      const hx = cx + w * 0.24;
      const hz = cz + 0.6;
      mbMt.addBox(hx, ry + 0.52, hz, 1.85, 0.90, 1.35, colSand, { groundY: ry });
      mbMt.addRing(hx, ry + 0.97, hz, 0.22, 0.44, 0.06, 12, colIronDark, { groundY: ry + 0.9 });

      // Matte charcoal/cantera elevated water tank (tinaco) — strictly zero blue!
      const tx = cx + w * 0.24;
      const tz = cz - 5.2;
      mbMt.addBox(tx, ry + 0.26, tz, 1.15, 0.42, 1.15, colIronDark, { groundY: ry });
      mbS.addLathe(
        tx,
        ry + 0.47,
        tz,
        [[0.50, 0], [0.54, 0.38], [0.50, 0.68], [0.54, 0.95], [0.22, 1.24], [0.0, 1.30]],
        12,
        i % 2 === 0 ? colCharcoal : colCantera,
        { groundY: ry + 0.45 }
      );

      // Rooftop terrace planter troughs on stepped corner buildings
      if (r.terraceTop) {
        for (const px of [r.x0 + 2.2, cx, r.x1 - 2.2]) {
          mbS.addBox(px, ry + 0.34, r.zS - 1.4, 2.0, 0.48, 0.72, colTerra, { groundY: ry });
          poolPlant.get(180).addSphere(px, ry + 0.80, r.zS - 1.4, 0.52, 0.36, 0.32, 5, 7, colJade, { groundY: ry + 0.5 });
        }
      }
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (29 Sculpted Lamps + Anti-Parking Bollards + Street Blades + 9 Parota Benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "urban_furniture_metal");
    const poolWood = createPrimPool(grp, matParotaTerra, "urban_benches_parota");
    const poolGlow = createPrimPool(grp, matWarmOled, "urban_lamp_globes");
    const poolStone = createPrimPool(grp, matStone, "urban_sign_bollards");

    const addStreetlamp = (lx, lz, y0, armYaw, twinArm = false) => {
      const mbM = poolMetal.get(320);
      const mbG = poolGlow.get(180);
      mbM.addLathe(lx, y0, lz, [[0.20, 0], [0.19, 0.28], [0.12, 0.65], [0.09, 4.6], [0.11, 4.72]], 10, colIronDark, { groundY: y0 });
      const arms = twinArm ? [armYaw, armYaw + Math.PI] : [armYaw];
      for (const yaw of arms) {
        const dx = Math.sin(yaw);
        const dz = Math.cos(yaw);
        mbM.addTube(
          [
            [lx, y0 + 4.45, lz],
            [lx + dx * 0.55, y0 + 4.86, lz + dz * 0.55],
            [lx + dx * 1.12, y0 + 4.78, lz + dz * 1.12],
          ],
          0.030,
          6,
          colBronze,
          { groundY: y0 + 4.4 }
        );
        // Luminaire hood & warm amber OLED diffuser
        mbM.addCylinder(lx + dx * 1.12, y0 + 4.66, lz + dz * 1.12, 0.24, 0.14, 0.14, 10, colCharcoal, { groundY: y0 + 4.6 });
        mbG.addSphere(lx + dx * 1.12, y0 + 4.60, lz + dz * 1.12, 0.17, 0.10, 0.17, 5, 8, colAmber, { groundY: y0 + 4.5, aoStrength: 0.03 });
      }
    };

    // 5 Twin-arm Camellon avenue standards (between camellon trees)
    for (const lx of [-16.0, -8.0, 0.0, 8.0, 16.0]) {
      addStreetlamp(lx, 0.0, 0.148, 0.0, true);
    }
    // 24 Single-arm Banqueta standards along all 4 east-west curbs (clear of driveways, trees, ramps & entrance_main!)
    for (const lx of [-24.8, -14.8, -8.2, 8.2, 15.8, 24.8]) {
      addStreetlamp(lx, -9.65, SWK_Y, 0.0, false);       // N-south curb shining toward +Z
      addStreetlamp(lx, 40.45, SWK_Y, Math.PI, false);   // S-south curb shining inward
    }
    for (const lx of [-24.8, -15.8, -8.2, 8.2, 14.8, 24.8]) {
      addStreetlamp(lx, 9.65, SWK_Y, Math.PI, false);    // S-north curb shining toward -Z
      addStreetlamp(lx, -40.45, SWK_Y, 0.0, false);      // N-north curb shining inward
    }

    // Architectural stone & bronze bollards with warm amber reflective collar
    const addBollard = (bx, bz, y0 = SWK_Y) => {
      poolStone.get(96).addCylinder(bx, y0, bz, 0.11, 0.095, 0.72, 10, colCharcoal, { groundY: y0 });
      poolGlow.get(48).addRing(bx, y0 + 0.62, bz, 0.096, 0.104, 0.06, 10, colAmberDeep, { groundY: y0 + 0.6, aoStrength: 0.03 });
      poolMetal.get(48).addCylinder(bx, y0 + 0.72, bz, 0.095, 0.06, 0.10, 10, colBronze, { groundY: y0 + 0.7 });
    };

    // Flanking entrance_main plaza apron (wide 6.4m clear center approach!)
    for (const bx of [-4.2, -3.2, 3.2, 4.2]) {
      addBollard(bx, 40.35);
    }
    // Flanking all 4 driveway cuts
    for (const dw of driveways) {
      addBollard(dw.x0 - 0.45, dw.zEdge + (dw.outDir > 0 ? -0.45 : 0.45));
      addBollard(dw.x1 + 0.45, dw.zEdge + (dw.outDir > 0 ? -0.45 : 0.45));
    }
    // Flanking camellon pedestrian crosswalk refuge openings
    for (const rx of [-24.1, -27.9, 24.1, 27.9]) {
      addBollard(rx, -1.15, 0.148);
      addBollard(rx, 1.15, 0.148);
    }

    // Providencia Street-Name Signpost Totems (Av. Ruben Dario & cross-street blades)
    for (const [sx, sz] of [[-26.8, -10.0], [26.8, -10.0], [-26.8, 10.0], [26.8, 10.0], [-26.8, 40.2], [26.8, 40.2]]) {
      const mbM = poolMetal.get(160);
      mbM.addCylinder(sx, SWK_Y, sz, 0.065, 0.055, 3.35, 10, colIronDark, { groundY: SWK_Y });
      mbM.addBox(sx + (sx < 0 ? 0.56 : -0.56), SWK_Y + 3.05, sz, 1.12, 0.24, 0.06, colCharcoal, { groundY: 3.0 });
      mbM.addBox(sx, SWK_Y + 2.74, sz + (sz < 0 ? -0.52 : 0.52), 0.06, 0.24, 1.04, colCharcoal, { groundY: 2.7 });
      poolGlow.get(48).addBox(sx + (sx < 0 ? 0.56 : -0.56), SWK_Y + 3.18, sz, 1.04, 0.04, 0.08, colAmber, { groundY: 3.1, aoStrength: 0.03 });
    }

    // 9 Parota-slatted Providencia Promenade Benches (clear of main walkways, driveways & entrance_main!)
    const benchPositions = [
      { x: -8.4, z: -13.0 }, { x: 8.4, z: -13.0 }, { x: 16.2, z: -13.0 },
      { x: -16.2, z: 13.0 }, { x: -8.4, z: 13.0 }, { x: 8.4, z: 13.0 },
      { x: -8.4, z: 37.0 }, { x: 8.4, z: 37.0 }, { x: 15.8, z: 37.0 },
    ];
    for (const b of benchPositions) {
      for (const sOff of [-0.18, 0.0, 0.18]) {
        poolWood.get(24).addBox(b.x, SWK_Y + 0.44, b.z + sOff, 1.85, 0.06, 0.13, colParota, { groundY: SWK_Y });
      }
      poolWood.get(24).addBox(b.x, SWK_Y + 0.72, b.z + (b.z > 20 ? -0.24 : b.z < 0 ? -0.24 : 0.24), 1.85, 0.24, 0.06, colParotaDark, { groundY: SWK_Y + 0.4 });
      poolMetal.get(48).addBox(b.x - 0.74, SWK_Y + 0.22, b.z, 0.09, 0.42, 0.50, colIronDark, { groundY: SWK_Y });
      poolMetal.get(48).addBox(b.x + 0.74, SWK_Y + 0.22, b.z, 0.09, 0.42, 0.50, colIronDark, { groundY: SWK_Y });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Assemble Single Root Node with ALL Non-Root Required Parts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootReq = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootReq.includes("entrance_main")
    ? nonRootReq
    : [...nonRootReq, "entrance_main"];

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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: Z_BFAC,
        widthM: 3.8,
        heightM: 4.2,
        hollowDepthM: 6.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC125();
