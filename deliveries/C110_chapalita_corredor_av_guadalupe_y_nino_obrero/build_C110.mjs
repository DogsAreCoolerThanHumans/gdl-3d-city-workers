#!/usr/bin/env node
/**
 * Wave-6 Urban Corridor Shard Builder: C110
 * Chapalita Corredor Av Guadalupe y Nino Obrero (Guadalajara / Zapopan, Jalisco)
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
const SHARD_ID = "C110";
const BUILDER_NAME = "build_C110.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Guadalupe";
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
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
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
      const groundFade = 1.0 - aoStr + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol =
        typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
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
      if (!flip) mb.addQuad(a, b, c, d);
      else mb.addQuad(a, d, c, b);
    }
  }
}

function buildC110() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C110_Chapalita_Corredor_Av_Guadalupe_Nino_Obrero");

  // Warm Zero-Blue OLED PBR Materials (Chapalita palette)
  const matAsphalt = scene.addMaterial("Asfalto_Avenida_Guadalupe", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcreteStone = scene.addMaterial("Banqueta_Concreto_Cantera_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matStuccoFacade = scene.addMaterial("Fachadas_Estuco_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerracottaWood = scene.addMaterial("Teja_Terracota_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matWroughtIron = scene.addMaterial("Herreria_Y_Postes_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ventanas_Ambar", {
    baseColorFactor: [0.36, 0.29, 0.21, 1],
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
  const matWarmOled = scene.addMaterial("Senalizacion_Luminarias_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.55, 0.12],
    doubleSided: true,
  });

  // Zero-Blue Linear Palette (strictly R >= B for warm tones, deep emerald foliage)
  const colCream = hexToLinear("#EAE1D2");
  const colSand = hexToLinear("#C8B398");
  const colTerracotta = hexToLinear("#8A5A3B");
  const colBrickLight = hexToLinear("#B36A47");
  const colCharcoal = hexToLinear("#46423D");
  const colAsphaltDark = hexToLinear("#2D2A27");
  const colIronDark = hexToLinear("#23201D");
  const colConcrete = hexToLinear("#C9C0B1");
  const colConcreteCurb = hexToLinear("#9A9082");
  const colWhiteRoof = hexToLinear("#F1EADF");
  const colParota = hexToLinear("#6F4529");
  const colBronze = hexToLinear("#D8914E");
  const colEmerald = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3F7852");
  const colJacaranda = hexToLinear("#9A6B8E"); // warm plum-lilac (R=154 > B=142, zero-blue safe)
  const colPrimavera = hexToLinear("#F0B23A");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colRubyLens = hexToLinear("#C9281D");

  // Corridor Spatial Layout (68m X x 92m Z, Y resting strictly at 0.0000 m):
  //   Full roadbed X in [-34.0, +34.0], Z in [-46.0, +46.0]
  //   Av. Guadalupe East-West boulevard: Z in [-9.0, +9.0] with central 3.6m camellon island (Z in [-1.8, +1.8], X in [-27.5, +27.5])
  //   Av. Nino Obrero flanking cross-streets: X in [-34.0, -30.5] and [+30.5, +34.0]
  //   Rear service lanes: Z in [-46.0, -42.5] and [+42.5, +46.0]
  //   North Raised Banqueta (0.160m): X in [-30.5, +30.5], Z in [-42.5, -9.0]
  //   South Raised Banqueta (0.160m): X in [-30.5, +30.5], Z in [+9.0, +42.5]
  //   North Block Footprint: X in [-27.0, +27.0], Z in [-39.0, -13.5] -> hero +Z facade at Z = -13.50 m
  //   South Block Footprint: X in [-27.0, +27.0], Z in [+13.5, +39.0] -> facing -Z onto Av. Guadalupe
  //   entrance_main: TRUE OPEN walkable portal on North Hero Tower at (localX = 0.0, localZ = -13.5), facing +Z!
  //     Clear aperture: X in [-1.80, +1.80] (3.60m >= 2.8m) x Y in [0.16, 4.20] (4.04m >= 3.4m)
  //     Hollow lobby depth: Z in [-19.50, -13.50] (6.00m >= 4.8m)!

  const ENTRANCE_Z = -13.5;
  const ENTRANCE_HALF_W = 1.80;
  const ENTRANCE_TOP_Y = 4.20;
  const LOBBY_BACK_Z = -19.5;
  const BANQUETA_Y = 0.160;

  const isCornerZone = (x, z) =>
    Math.abs(x) > 27.6 &&
    ((Math.abs(z) > 8.8 && Math.abs(z) < 12.2) || Math.abs(z) > 39.4);

  const drivewayCoords = [
    { x: -21.0, zSide: -1, dir: 1, zCurb: -9.0, zInner: -13.5 },
    { x: 21.0, zSide: -1, dir: 1, zCurb: -9.0, zInner: -13.5 },
    { x: -21.0, zSide: 1, dir: -1, zCurb: 9.0, zInner: 13.5 },
    { x: 21.0, zSide: 1, dir: -1, zCurb: 9.0, zInner: 13.5 },
  ];

  const isDrivewayCut = (x, z) => {
    for (const d of drivewayCoords) {
      if (Math.abs(x - d.x) < 2.25) {
        if (d.zSide < 0 && z >= -12.8 && z <= -9.0) return d;
        if (d.zSide > 0 && z <= 12.8 && z >= 9.0) return d;
      }
    }
    return null;
  };

  const banquetaHeightAt = (x, z) => {
    if (isCornerZone(x, z)) {
      const tx = clamp((30.5 - Math.abs(x)) / 2.9, 0, 1);
      const az = Math.abs(z);
      const tz = az < 20 ? clamp((az - 9.0) / 3.2, 0, 1) : clamp((42.5 - az) / 3.1, 0, 1);
      return 0.022 + (BANQUETA_Y - 0.022) * clamp((tx + tz) * 0.65, 0, 1);
    }
    const dw = isDrivewayCut(x, z);
    if (dw) {
      const distFromCurb = Math.abs(z - dw.zCurb);
      return 0.024 + (BANQUETA_Y - 0.024) * clamp(distFromCurb / 3.4, 0, 1);
    }
    return BANQUETA_Y;
  };

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Y=0.0 asphalt bed + markings + 0.16m raised banquetas & camellon curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "c110_road_asphalt");
    const poolWalk = createPrimPool(grp, matConcreteStone, "c110_banqueta_curbs");
    const poolMark = createPrimPool(grp, matStuccoFacade, "c110_road_markings");

    // Continuous grounded road base strictly resting at Y = 0.0000
    const mbRd = poolRoad.get(200);
    mbRd.addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphaltDark, { groundY: 0.0 });

    // Crowned Av. Guadalupe East-West traffic lanes (Z: -9.0..-1.8 and +1.8..+9.0)
    for (const sgn of [-1, 1]) {
      addParametricPatch(
        poolRoad,
        40,
        8,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = sgn < 0 ? -9.0 + v * 7.2 : 1.8 + v * 7.2;
          return [x, 0.018 + 0.022 * Math.sin(v * Math.PI), z];
        },
        (u, v) => (v < 0.08 || v > 0.92 ? colCharcoal : colAsphaltDark),
        { groundY: 0.0, uvScaleU: 34, uvScaleV: 3.6, flip: sgn > 0 }
      );
    }

    // Pedestrian zebra crosswalks & dashed lane markings (warm ivory + amber, zero-blue)
    const mbMk = poolMark.get(2400);
    for (const cx of [-29.0, 29.0]) {
      for (const sgn of [-1, 1]) {
        for (let k = 0; k < 6; k++) {
          mbMk.addBox(cx, 0.036, sgn * (2.6 + k * 1.05), 2.8, 0.014, 0.48, colCream, { groundY: 0.0 });
        }
      }
    }
    // Crosswalk bars across Niño Obrero end lanes
    for (const sx of [-1, 1]) {
      for (const cz of [-10.8, 10.8, -40.8, 40.8]) {
        for (let k = 0; k < 3; k++) {
          mbMk.addBox(sx * (31.2 + k * 0.92), 0.028, cz, 0.44, 0.014, 2.2, colCream, { groundY: 0.0 });
        }
      }
    }
    for (let dx = -24; dx <= 24; dx += 4.8) {
      for (const lz of [-5.4, 5.4]) {
        mbMk.addBox(dx, 0.042, lz, 2.2, 0.010, 0.14, colAmber, { groundY: 0.0 });
      }
    }

    // North & South 0.160m Raised Concrete Banquetas (wrapped around each block)
    const buildBanquetaBlock = (zSign) => {
      const zMin = zSign < 0 ? -42.5 : 9.0;
      const zMax = zSign < 0 ? -9.0 : 42.5;
      const zBlockMin = zSign < 0 ? -39.0 : 13.5;
      const zBlockMax = zSign < 0 ? -13.5 : 39.0;
      const zMain0 = zSign < 0 ? -13.5 : 9.0;
      const zMain1 = zSign < 0 ? -9.0 : 13.5;
      const zRear0 = zSign < 0 ? -42.5 : 39.0;
      const zRear1 = zSign < 0 ? -39.0 : 42.5;

      // Main Av. Guadalupe frontage banqueta (4.5m wide)
      addParametricPatch(
        poolWalk,
        72,
        10,
        (u, v) => {
          const x = -30.5 + u * 61.0;
          const z = zMain0 + v * (zMain1 - zMain0);
          return [x, banquetaHeightAt(x, z), z];
        },
        (u, v, p) => {
          if (p[1] < 0.142) return colSand;
          const isCurbBand = (zSign < 0 && v > 0.88) || (zSign > 0 && v < 0.12);
          if (isCurbBand) return colConcreteCurb;
          return (Math.floor(u * 30) + Math.floor(v * 5)) % 2 === 0 ? colConcrete : colCream;
        },
        { groundY: 0.0, uvScaleU: 30, uvScaleV: 2.2 }
      );

      // Rear service banqueta (3.5m wide)
      addParametricPatch(
        poolWalk,
        56,
        6,
        (u, v) => {
          const x = -30.5 + u * 61.0;
          const z = zRear0 + v * (zRear1 - zRear0);
          return [x, banquetaHeightAt(x, z), z];
        },
        (u, v, p) => (p[1] < 0.142 ? colSand : colConcrete),
        { groundY: 0.0, uvScaleU: 28, uvScaleV: 1.8 }
      );

      // West & East Niño Obrero side banquetas (3.5m wide)
      for (const sx of [-1, 1]) {
        const x0 = sx < 0 ? -30.5 : 27.0;
        addParametricPatch(
          poolWalk,
          6,
          28,
          (u, v) => {
            const x = x0 + u * 3.5;
            const z = zBlockMin + v * (zBlockMax - zBlockMin);
            return [x, banquetaHeightAt(x, z), z];
          },
          (u, v) => ((Math.floor(u * 3) + Math.floor(v * 14)) % 2 === 0 ? colConcrete : colCream),
          { groundY: 0.0, uvScaleU: 1.8, uvScaleV: 12 }
        );
      }

      // Beveled 0.160m Outer Perimeter Curb Segments (leaving clean breaks for driveway cuts & corner ramps)
      const mbCb = poolWalk.get(1800);
      const curbZMain = zSign < 0 ? -9.08 : 9.08;
      const curbZRear = zSign < 0 ? -42.42 : 42.42;
      const mainSegs = [
        [-27.6, -23.3],
        [-18.7, 18.7],
        [23.3, 27.6],
      ];
      for (const [xa, xb] of mainSegs) {
        const len = xb - xa;
        const cx = (xa + xb) * 0.5;
        mbCb.addBox(cx, 0.078, curbZMain, len, 0.156, 0.22, colConcreteCurb, { groundY: 0.0 });
        mbCb.addBox(cx, 0.152, curbZMain - zSign * 0.03, len, 0.022, 0.16, colCream, { groundY: 0.08 });
      }
      mbCb.addBox(0, 0.078, curbZRear, 55.2, 0.156, 0.22, colConcreteCurb, { groundY: 0.0 });
      for (const sx of [-1, 1]) {
        const cx = sx * 30.42;
        const zMid = (zBlockMin + zBlockMax) * 0.5;
        const zLen = (zBlockMax - zBlockMin) - 0.8;
        mbCb.addBox(cx, 0.078, zMid, 0.22, 0.156, zLen, colConcreteCurb, { groundY: 0.0 });
      }
      // Subtle solid fill under building footprint to eliminate underside leaks
      mbCb.addBox(0, 0.078, (zBlockMin + zBlockMax) * 0.5, 54.0, 0.156, zBlockMax - zBlockMin, colConcrete, { groundY: 0.0 });
    };

    buildBanquetaBlock(-1);
    buildBanquetaBlock(1);

    // Central Chapalita Camellon Median Island (0.160m raised landscaped median along Av. Guadalupe!)
    const mbCam = poolWalk.get(1600);
    mbCam.addBox(0, 0.080, 0, 54.0, 0.160, 3.60, colConcreteCurb, { groundY: 0.0 });
    mbCam.addBox(0, 0.162, 0, 53.2, 0.024, 2.90, colFoliage, { groundY: 0.12 });
    // Rounded end caps for camellon
    for (const sx of [-1, 1]) {
      mbCam.addCylinder(sx * 27.0, 0.016, 0, 1.80, 1.74, 0.144, 18, colConcreteCurb, { groundY: 0.0 });
      mbCam.addCylinder(sx * 27.0, 0.152, 0, 1.48, 1.46, 0.022, 18, colCream, { groundY: 0.12 });
    }
    // Pedestrian cut-through paving slab aligned with entrance_main (X = 0)
    mbCam.addBox(0, 0.164, 0, 4.20, 0.024, 3.64, colCream, { groundY: 0.10 });

    nodeMap.set(
      "Sidewalk_Banqueta_016m_BeveledCurb",
      scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index })
    );
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 ADA Tactile Corner Ramps + Camellon Cross-Pads)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolBase = createPrimPool(grp, matConcreteStone, "c110_ramp_wings");
    const poolTact = createPrimPool(grp, matWarmOled, "c110_tactile_domes");
    const mbBs = poolBase.get(2000);
    const mbTc = poolTact.get(16000);

    const corners = [
      [-29.1, -10.4, -1, 1],
      [29.1, -10.4, 1, 1],
      [-29.1, 10.4, -1, -1],
      [29.1, 10.4, 1, -1],
      [-29.1, -41.0, -1, -1],
      [29.1, -41.0, 1, -1],
      [-29.1, 41.0, -1, 1],
      [29.1, 41.0, 1, 1],
    ];

    for (const [cx, cz, sx, sz] of corners) {
      // Sloped concrete wing curb flare
      mbBs.addBox(cx, 0.088, cz, 2.35, 0.044, 2.15, colSand, { groundY: 0.02 });
      // Yellow/Amber Tactile Warning Strip (Warm #FFB74D + #FF6B00 domes)
      const padX = cx;
      const padZ = cz + sz * 0.25;
      mbTc.addBox(padX, 0.084, padZ, 1.56, 0.032, 0.92, colAmber, { groundY: 0.02, aoStrength: 0.06 });
      for (let ix = -3; ix <= 3; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          mbTc.addCylinder(
            padX + ix * 0.21,
            0.098,
            padZ + iz * 0.17,
            0.034,
            0.022,
            0.022,
            8,
            colOrange,
            { groundY: 0.08, capBottom: false }
          );
        }
      }
      // Side street curb ramp tactile strip facing Niño Obrero
      const sideX = cx + sx * 0.55;
      mbTc.addBox(sideX, 0.088, cz - sz * 0.55, 0.72, 0.032, 1.32, colAmber, { groundY: 0.02, aoStrength: 0.06 });
      for (let ix = -1; ix <= 1; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          mbTc.addCylinder(
            sideX + ix * 0.20,
            0.102,
            cz - sz * 0.55 + iz * 0.23,
            0.032,
            0.020,
            0.020,
            7,
            colOrange,
            { groundY: 0.08, capBottom: false }
          );
        }
      }
    }

    // Two Camellon pedestrian crossing tactile edge strips at X = ±1.75
    for (const cx of [-1.75, 1.75]) {
      for (const cz of [-1.52, 1.52]) {
        mbTc.addBox(cx, 0.168, cz, 1.10, 0.020, 0.44, colAmber, { groundY: 0.12, aoStrength: 0.05 });
        for (let ix = -2; ix <= 2; ix++) {
          mbTc.addCylinder(cx + ix * 0.20, 0.178, cz, 0.032, 0.022, 0.018, 7, colOrange, {
            groundY: 0.16,
            capBottom: false,
          });
        }
      }
    }

    nodeMap.set(
      "Wheelchair_Tactile_Corner_Ramps",
      scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index })
    );
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 Recessed Vehicular Aprons, Flared Wings, Drain Grates & Wheel-Stops)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcreteStone, "c110_driveway_concrete");
    const poolIron = createPrimPool(grp, matWroughtIron, "c110_driveway_drains");
    const mbC = poolConc.get(2200);
    const mbI = poolIron.get(3200);

    for (const dw of drivewayCoords) {
      const zMid = (dw.zCurb + dw.zInner) * 0.5;
      const zSpan = Math.abs(dw.zInner - dw.zCurb);

      // Sloped concrete driveway apron
      addParametricPatch(
        poolConc,
        12,
        8,
        (u, v) => {
          const x = dw.x - 2.15 + u * 4.30;
          const z = dw.zCurb + (dw.zInner - dw.zCurb) * v;
          const y = 0.026 + (BANQUETA_Y - 0.026) * Math.pow(v, 0.85);
          return [x, y + 0.004, z];
        },
        (u, v) => (Math.floor(u * 6) % 2 === 0 ? colConcrete : colSand),
        { groundY: 0.0, uvScaleU: 2.2, uvScaleV: 2.2, flip: dw.zSide < 0 }
      );

      // Flared curb transition cheeks left & right
      for (const sx of [-1, 1]) {
        mbC.addBox(dw.x + sx * 2.26, 0.095, zMid, 0.28, 0.145, zSpan * 0.92, colConcreteCurb, { groundY: 0.02 });
        // Tapered bronze driveway bollard flanking entry
        mbI.addCylinder(dw.x + sx * 2.55, BANQUETA_Y, dw.zCurb + (dw.zSide < 0 ? -0.65 : 0.65), 0.085, 0.072, 0.78, 12, colCharcoal, { groundY: BANQUETA_Y });
      }

      // Linear cast-iron trench drain grate parallel to property line
      const drainZ = dw.zInner + (dw.zSide < 0 ? 0.55 : -0.55);
      mbI.addBox(dw.x, BANQUETA_Y + 0.006, drainZ, 4.10, 0.018, 0.34, colIronDark, { groundY: 0.12 });
      for (let k = -8; k <= 8; k++) {
        mbI.addBox(dw.x + k * 0.22, BANQUETA_Y + 0.018, drainZ, 0.09, 0.012, 0.28, colBronze, { groundY: 0.14 });
      }
    }

    nodeMap.set(
      "Recessed_Driveway_Aprons",
      scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index })
    );
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (Strictly inside 0.16m Banquetas & Central Camellon!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolWell = createPrimPool(grp, matConcreteStone, "c110_tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matWroughtIron, "c110_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "c110_jacaranda_primavera_trees");

    // Sidewalk tree pits (strictly clear of X=0 entrance_main, X=±21 driveways, and corner ramps!)
    const sidewalkPits = [
      // North banqueta along Av. Guadalupe (Z = -10.8)
      { x: -14.2, z: -10.8, kind: "jacaranda", h: 9.0 },
      { x: -6.8, z: -10.8, kind: "primavera", h: 8.6 },
      { x: 6.8, z: -10.8, kind: "jacaranda", h: 9.2 },
      { x: 14.2, z: -10.8, kind: "primavera", h: 8.4 },
      // South banqueta along Av. Guadalupe (Z = +10.8)
      { x: -14.2, z: 10.8, kind: "primavera", h: 8.8 },
      { x: -6.8, z: 10.8, kind: "jacaranda", h: 9.4 },
      { x: 6.8, z: 10.8, kind: "primavera", h: 8.6 },
      { x: 14.2, z: 10.8, kind: "jacaranda", h: 9.0 },
      // Side banquetas along Niño Obrero
      { x: -28.8, z: -26.0, kind: "ficus", h: 8.2 },
      { x: 28.8, z: -26.0, kind: "jacaranda", h: 8.6 },
      { x: -28.8, z: 26.0, kind: "primavera", h: 8.4 },
      { x: 28.8, z: 26.0, kind: "ficus", h: 8.2 },
    ];

    // Central raised camellon planter trees (Av. Guadalupe iconic tree canopy!)
    const camellonTrees = [
      { x: -22.5, z: 0.0, kind: "jacaranda", h: 9.6 },
      { x: -14.0, z: 0.0, kind: "primavera", h: 9.0 },
      { x: -6.2, z: 0.0, kind: "jacaranda", h: 10.0 },
      { x: 6.2, z: 0.0, kind: "primavera", h: 9.2 },
      { x: 14.0, z: 0.0, kind: "jacaranda", h: 9.8 },
      { x: 22.5, z: 0.0, kind: "ficus", h: 8.8 },
    ];

    const colForKind = (kind) =>
      kind === "jacaranda" ? colJacaranda : kind === "primavera" ? colPrimavera : colEmerald;

    for (let i = 0; i < sidewalkPits.length; i++) {
      const pit = sidewalkPits[i];
      poolWell.get(500).addRing(pit.x, BANQUETA_Y, pit.z, 0.78, 1.06, 0.22, 16, colSand, { groundY: BANQUETA_Y });
      poolGrate.get(500).addRing(pit.x, BANQUETA_Y + 0.01, pit.z, 0.34, 0.77, 0.024, 16, colCharcoal, { groundY: BANQUETA_Y });
      poolTrees.get(4000).addTreeCluster(
        pit.x,
        BANQUETA_Y,
        pit.z,
        1,
        0.0,
        pit.h,
        colParota,
        colForKind(pit.kind),
        {
          seed: 1100 + i * 71,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 9,
          groundY: BANQUETA_Y,
        }
      );
    }

    for (let i = 0; i < camellonTrees.length; i++) {
      const tr = camellonTrees[i];
      poolWell.get(400).addRing(tr.x, BANQUETA_Y, tr.z, 0.68, 0.96, 0.24, 16, colConcreteCurb, { groundY: BANQUETA_Y });
      poolTrees.get(4000).addTreeCluster(
        tr.x,
        BANQUETA_Y,
        tr.z,
        1,
        0.0,
        tr.h,
        colParota,
        colForKind(tr.kind),
        {
          seed: 2200 + i * 59,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 9,
          groundY: BANQUETA_Y,
        }
      );
    }

    // Low ornamental agave/hedge shrubs along central camellon median (strictly on 0.16m camellon!)
    const mbPl = poolTrees.get(3000);
    for (let sx = -24.8; sx <= 24.8; sx += 2.6) {
      if (Math.abs(sx) < 3.4) continue; // clear pedestrian crossing at X=0
      if (camellonTrees.some((t) => Math.abs(t.x - sx) < 1.3)) continue;
      mbPl.addSphere(sx, 0.44, 0.0, 0.64, 0.28, 0.72, 5, 7, colEmerald, { groundY: 0.16 });
    }

    nodeMap.set(
      "OffAsphalt_TreePits_Jacaranda_Primavera",
      scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index })
    );
  }

  // Helper: Stepped architectural volumes for North & South Chapalita blocks
  const northVolumes = [
    { name: "N1_Cafe_Arcade", x0: -27.0, x1: -16.2, z0: -39.0, z1: -13.5, h: 10.2, floors: 3, col: colCream, trim: colSand, teja: true },
    { name: "N2_Sand_Residences", x0: -16.2, x1: -7.2, z0: -39.0, z1: -13.5, h: 13.4, floors: 4, col: colSand, trim: colCream, teja: false },
    { name: "N3_Chapalita_Hero", x0: -7.2, x1: 7.2, z0: -39.0, z1: -13.5, h: 16.5, floors: 5, col: colCream, trim: colTerracotta, teja: false, isHero: true },
    { name: "N4_Brick_Suites", x0: 7.2, x1: 16.5, z0: -39.0, z1: -13.5, h: 13.0, floors: 4, col: colBrickLight, trim: colCream, teja: false },
    { name: "N5_Villa_Chapalita", x0: 16.5, x1: 27.0, z0: -39.0, z1: -13.5, h: 7.4, floors: 2, col: colCream, trim: colTerracotta, teja: true },
  ];

  const southVolumes = [
    { name: "S1_Portales_West", x0: -27.0, x1: -16.5, z0: 13.5, z1: 39.0, h: 9.8, floors: 3, col: colSand, trim: colCream, teja: true },
    { name: "S2_Terracotta_Mix", x0: -16.5, x1: -6.0, z0: 13.5, z1: 39.0, h: 13.2, floors: 4, col: colBrickLight, trim: colCream, teja: false },
    { name: "S3_Plaza_Gallery", x0: -6.0, x1: 6.8, z0: 13.5, z1: 39.0, h: 15.2, floors: 4, col: colCream, trim: colCharcoal, teja: false },
    { name: "S4_Travertine_Block", x0: 6.8, x1: 17.2, z0: 13.5, z1: 39.0, h: 10.6, floors: 3, col: colSand, trim: colTerracotta, teja: false },
    { name: "S5_Corner_Bakery", x0: 17.2, x1: 27.0, z0: 13.5, z1: 39.0, h: 7.2, floors: 2, col: colCream, trim: colTerracotta, teja: true },
  ];

  const populateFacadeBlock = (grpName, volumes, streetSideZSign, skipHeroEntrance) => {
    const grp = scene.createMeshGroup(grpName);
    const poolWall = createPrimPool(grp, matStuccoFacade, `${grpName}_walls`);
    const poolTrim = createPrimPool(grp, matConcreteStone, `${grpName}_trim`);
    const poolWood = createPrimPool(grp, matTerracottaWood, `${grpName}_wood_louvers`);
    const poolIron = createPrimPool(grp, matWroughtIron, `${grpName}_balcony_iron`);
    const poolGlass = createPrimPool(grp, matWarmGlass, `${grpName}_windows`);
    const poolGlow = createPrimPool(grp, matWarmOled, `${grpName}_coves`);

    const addBalcony = (bx, by, bz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const mbTr = poolTrim.get(160);
      const mbGl = poolGlass.get(120);
      const mbIr = poolIron.get(800);
      const mbOw = poolGlow.get(80);

      // Recessed window frame + tall French balcony glass door
      mbGl.addBox(bx + nx * 0.04, by + 1.18, bz + nz * 0.04, 1.85, 2.15, 0.08, colAmber, { yaw, groundY: by });
      mbIr.addBox(bx + nx * 0.08, by + 1.18, bz + nz * 0.08, 0.06, 2.15, 0.10, colIronDark, { yaw, groundY: by });
      mbTr.addBox(bx + nx * 0.46, by + 0.08, bz + nz * 0.46, 2.38, 0.16, 0.90, colCream, { yaw, groundY: by });
      mbOw.addBox(bx + nx * 0.78, by - 0.01, bz + nz * 0.78, 1.92, 0.024, 0.05, colAmber, {
        yaw,
        groundY: by - 0.1,
        aoStrength: 0.03,
      });

      const lx = -nz * 1.12;
      const lz = nx * 1.12;
      const rx = nz * 1.12;
      const rz = -nx * 1.12;
      mbIr.addTube(
        [
          [bx + nx * 0.08 + lx, by + 1.00, bz + nz * 0.08 + lz],
          [bx + nx * 0.88 + lx, by + 1.00, bz + nz * 0.88 + lz],
          [bx + nx * 0.88 + rx, by + 1.00, bz + nz * 0.88 + rz],
          [bx + nx * 0.08 + rx, by + 1.00, bz + nz * 0.08 + rz],
        ],
        0.022,
        6,
        colIronDark,
        { groundY: by }
      );
      for (let sp = -3; sp <= 3; sp++) {
        const t = sp / 3;
        mbIr.addCylinder(
          bx + nx * 0.88 + nz * (t * 1.06),
          by + 0.16,
          bz + nz * 0.88 - nx * (t * 1.06),
          0.014,
          0.014,
          0.84,
          5,
          colIronDark,
          { groundY: by, capTop: false, capBottom: false }
        );
      }
    };

    const addGroundShopBay = (wx, wz, nx, nz, isGarage = false) => {
      const yaw = Math.atan2(nx, nz);
      if (isGarage) {
        poolWood.get(180).addBox(wx + nx * 0.06, 1.56, wz + nz * 0.06, 3.80, 2.76, 0.12, colParota, { yaw, groundY: BANQUETA_Y });
        poolTrim.get(140).addBox(wx + nx * 0.14, 3.04, wz + nz * 0.14, 4.18, 0.24, 0.34, colCream, { yaw, groundY: 2.9 });
      } else {
        poolGlass.get(120).addBox(wx + nx * 0.05, 1.82, wz + nz * 0.05, 2.45, 2.68, 0.08, colAmber, { yaw, groundY: BANQUETA_Y });
        poolIron.get(180).addBox(wx + nx * 0.45, 3.26, wz + nz * 0.45, 2.75, 0.12, 0.88, colCharcoal, { yaw, groundY: 3.1 });
        poolTrim.get(120).addBox(wx + nx * 0.12, 0.34, wz + nz * 0.12, 2.60, 0.36, 0.22, colSand, { yaw, groundY: BANQUETA_Y });
      }
    };

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const zFront = streetSideZSign > 0 ? vol.z1 : vol.z0;
      const zBack = streetSideZSign > 0 ? vol.z0 : vol.z1;

      const mbW = poolWall.get(1200);
      const mbTr = poolTrim.get(2200);

      // Front street-facing wall: SPLIT cleanly around entrance_main on N3 Hero!
      if (skipHeroEntrance && vol.isHero) {
        const leftW = -ENTRANCE_HALF_W - vol.x0;
        const leftCx = vol.x0 + leftW * 0.5;
        const rightW = vol.x1 - ENTRANCE_HALF_W;
        const rightCx = ENTRANCE_HALF_W + rightW * 0.5;
        const upperH = vol.h - (ENTRANCE_TOP_Y - BANQUETA_Y);
        const upperCy = ENTRANCE_TOP_Y + upperH * 0.5;

        // Left & right full-height wall bays (NO polygon inside X in [-1.80, +1.80], Y in [0.16, 4.20]!)
        mbW.addBox(leftCx, BANQUETA_Y + vol.h * 0.5, zFront - 0.15, leftW, vol.h, 0.30, vol.col, { groundY: BANQUETA_Y });
        mbW.addBox(rightCx, BANQUETA_Y + vol.h * 0.5, zFront - 0.15, rightW, vol.h, 0.30, vol.col, { groundY: BANQUETA_Y });
        // Upper transom/wall strictly ABOVE Y = 4.20 m
        mbW.addBox(0.0, upperCy, zFront - 0.15, ENTRANCE_HALF_W * 2.0, upperH, 0.30, vol.col, { groundY: ENTRANCE_TOP_Y });
      } else {
        mbW.addBox(cx, BANQUETA_Y + vol.h * 0.5, zFront - streetSideZSign * 0.15, w, vol.h, 0.30, vol.col, { groundY: BANQUETA_Y });
      }

      // Solid back wall, left/right party walls, plinth bands (respecting entrance opening!)
      mbW.addBox(cx, BANQUETA_Y + vol.h * 0.5, zBack + streetSideZSign * 0.15, w, vol.h, 0.30, shadeColor(vol.col, 0.95), { groundY: BANQUETA_Y });
      mbW.addBox(vol.x0 + 0.15, BANQUETA_Y + vol.h * 0.5, cz, 0.30, vol.h, d - 0.2, vol.col, { groundY: BANQUETA_Y });
      mbW.addBox(vol.x1 - 0.15, BANQUETA_Y + vol.h * 0.5, cz, 0.30, vol.h, d - 0.2, vol.col, { groundY: BANQUETA_Y });

      // Stone dado wainscot band (split around entrance_main!)
      if (skipHeroEntrance && vol.isHero) {
        const lw = -ENTRANCE_HALF_W - vol.x0;
        mbTr.addBox(vol.x0 + lw * 0.5, BANQUETA_Y + 0.55, zFront + 0.04, lw, 1.10, 0.10, colCharcoal, { groundY: BANQUETA_Y });
        const rw = vol.x1 - ENTRANCE_HALF_W;
        mbTr.addBox(ENTRANCE_HALF_W + rw * 0.5, BANQUETA_Y + 0.55, zFront + 0.04, rw, 1.10, 0.10, colCharcoal, { groundY: BANQUETA_Y });
      } else {
        mbTr.addBox(cx, BANQUETA_Y + 0.55, zFront + streetSideZSign * 0.04, w, 1.10, 0.10, colCharcoal, { groundY: BANQUETA_Y });
      }

      // Floor stringcourse bands & molded roofline cornice wrap
      for (let f = 1; f <= vol.floors; f++) {
        const fy = BANQUETA_Y + f * (vol.h / vol.floors);
        if (skipHeroEntrance && vol.isHero && fy < ENTRANCE_TOP_Y + 0.25) continue;
        mbTr.addBox(cx, fy, zFront + streetSideZSign * 0.12, w + 0.08, 0.20, 0.28, colCream, { groundY: fy });
        mbTr.addBox(cx, fy, zBack - streetSideZSign * 0.12, w + 0.08, 0.20, 0.28, colCream, { groundY: fy });
      }
      mbTr.addCorniceProfile(cx, BANQUETA_Y + vol.h - 0.36, cz, 0, 0.42, null, colCream, {
        wrapRect: [w + 0.08, d + 0.08],
        height: 0.38,
        groundY: vol.h,
      });

      // Classical arcade row on corner/plaza hero ground-floor wings (strictly clear of entrance_main!)
      if (vol.name === "N1_Cafe_Arcade" || vol.name === "S3_Plaza_Gallery") {
        const bayCount = 3;
        const bayW = (w - 0.6) / bayCount;
        mbTr.addArcadeRow(cx, BANQUETA_Y, zFront + streetSideZSign * 0.25, bayCount, bayW, 3.35, 0.48, 0.52, colCream, {
          segs: 12,
          keystone: true,
          groundY: BANQUETA_Y,
        });
      }

      // Parota vertical brise-soleil timber louvers on Hero/mid-rise upper floors
      if (vol.floors >= 4) {
        const mbWd = poolWood.get(1800);
        for (let fx = vol.x0 + 0.8; fx <= vol.x1 - 0.8; fx += 0.90) {
          if (skipHeroEntrance && vol.isHero && Math.abs(fx) < 2.2) continue;
          const yStart = vol.isHero ? 5.2 : BANQUETA_Y + vol.h / vol.floors + 0.4;
          mbWd.addCylinder(fx, yStart, zFront + streetSideZSign * 0.20, 0.052, 0.052, vol.h - yStart, 6, colParota, {
            groundY: yStart,
            capTop: false,
            capBottom: false,
          });
        }
      }

      // Populate upper balconies & ground bays on street and rear sides
      const bayCount = Math.max(2, Math.floor(w / 4.2));
      for (let bi = 0; bi < bayCount; bi++) {
        const bx = vol.x0 + ((bi + 0.5) / bayCount) * w;
        const isGarage = Math.abs(bx - (-21.0)) < 2.6 || Math.abs(bx - 21.0) < 2.6;
        if (!(skipHeroEntrance && vol.isHero && Math.abs(bx) < 3.0)) {
          addGroundShopBay(bx, zFront, 0, streetSideZSign, isGarage);
        }
        addGroundShopBay(bx, zBack, 0, -streetSideZSign, false);

        for (let f = 1; f < vol.floors; f++) {
          const fy = BANQUETA_Y + f * (vol.h / vol.floors);
          if (skipHeroEntrance && vol.isHero && Math.abs(bx) < 2.6 && fy < 5.2) continue;
          addBalcony(bx, fy, zFront, 0, streetSideZSign);
          addBalcony(bx, fy, zBack, 0, -streetSideZSign);
        }
      }
    }

    // Populate end facades (-X = -27.0 and +X = +27.0) along Niño Obrero
    const endPairs = [
      [-1, volumes[0]],
      [1, volumes[volumes.length - 1]],
    ];
    for (const [sx, vol] of endPairs) {
      const ex = sx * 27.0;
      for (let z = vol.z0 + 4.2; z <= vol.z1 - 4.2; z += 5.4) {
        addGroundShopBay(ex, z, sx, 0, false);
        for (let f = 1; f < vol.floors; f++) {
          addBalcony(ex, BANQUETA_Y + f * (vol.h / vol.floors), z, sx, 0);
        }
      }
    }

    nodeMap.set(grpName, scene.addNode({ name: grpName, mesh: grp.index }));
  };

  // =========================================================================
  // 5. North_Facade_Block_Stepped (faces +Z onto Av. Guadalupe; split around entrance_main!)
  // =========================================================================
  populateFacadeBlock("North_Facade_Block_Stepped", northVolumes, 1, true);

  // =========================================================================
  // 6. South_Facade_Block_Stepped (faces -Z onto Av. Guadalupe, +Z rear finished)
  // =========================================================================
  populateFacadeBlock("South_Facade_Block_Stepped", southVolumes, -1, false);

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on North Hero at localX=0, localZ=-13.5, facing +Z!)
  //    Width = 3.60m (>=2.8m), Height = 4.04m (>=3.4m), Hollow Depth = 6.00m (>=4.8m)!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcreteStone, "c110_entrance_stone");
    const poolWood = createPrimPool(grp, matTerracottaWood, "c110_entrance_parota");
    const poolIron = createPrimPool(grp, matWroughtIron, "c110_entrance_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c110_entrance_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "c110_entrance_lights");

    const mbSt = poolStone.get(4000);
    const mbWd = poolWood.get(3000);
    const mbIr = poolIron.get(3200);
    const mbGl = poolGlass.get(1200);
    const mbOw = poolGlow.get(3000);

    // Threshold granite apron flush with banqueta (Y = 0.163)
    mbSt.addBox(0.0, 0.163, ENTRANCE_Z + 0.45, 4.60, 0.014, 1.30, colCream, { groundY: 0.16 });

    // Sculpted flanking jambs & fluted cantera columns (clear opening between jambs = 3.60m!)
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 1.96, 2.18, ENTRANCE_Z - 0.12, 0.30, 4.04, 0.68, colCream, { groundY: 0.16 });
      mbSt.addCylinder(sx * 2.26, 0.16, ENTRANCE_Z + 0.28, 0.30, 0.26, 4.08, 20, colSand, {
        flutes: 10,
        fluteDepth: 0.075,
        rings: 3,
        groundY: 0.16,
      });
      // Swung-open bronze & warm-glass pivot doors parked flush against inner vestibule jambs
      mbGl.addBox(sx * 1.72, 2.08, ENTRANCE_Z - 0.90, 0.06, 3.76, 1.48, colAmber, { groundY: 0.16 });
      mbIr.addBox(sx * 1.72, 2.08, ENTRANCE_Z - 1.62, 0.08, 3.80, 0.08, colBronze, { groundY: 0.16 });
      mbIr.addCylinder(sx * 1.64, 1.15, ENTRANCE_Z - 1.36, 0.020, 0.020, 1.45, 8, colBronze, { groundY: 1.0 });
    }

    // Overhanging brushed-bronze & parota-slat marquee strictly ABOVE Y = 4.28 m!
    mbIr.addBox(0.0, 4.46, ENTRANCE_Z + 1.05, 5.60, 0.34, 2.30, colCharcoal, { groundY: 4.24 });
    mbWd.addBox(0.0, 4.68, ENTRANCE_Z + 1.05, 5.76, 0.14, 2.42, colParota, { groundY: 4.40 });
    for (let s = -10; s <= 10; s++) {
      mbWd.addBox(s * 0.25, 4.28, ENTRANCE_Z + 1.02, 0.10, 0.05, 2.06, colTerracotta, { groundY: 4.22 });
    }
    mbIr.addBox(0.0, 4.98, ENTRANCE_Z + 2.18, 4.10, 0.42, 0.10, colIronDark, { groundY: 4.7 });
    mbOw.addBox(0.0, 4.98, ENTRANCE_Z + 2.24, 3.80, 0.24, 0.03, colOrange, { groundY: 4.7, aoStrength: 0.02 });

    // Hollow 6.0m-deep furnished walkable lobby vestibule (X in [-4.5, +4.5], Z in [-19.5, -13.5])
    addParametricPatch(
      poolStone,
      16,
      12,
      (u, v) => [-4.5 + u * 9.0, 0.163, LOBBY_BACK_Z + v * 6.0],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 8)) % 2 === 0 ? colCream : colSand),
      { groundY: 0.16, uvScaleU: 4.5, uvScaleV: 3.0 }
    );
    // Acoustic ribbed parota ceiling (Y = 4.22..4.42 m)
    addParametricPatch(
      poolWood,
      18,
      8,
      (u, v) => [-4.5 + u * 9.0, 4.24 + 0.14 * Math.sin(u * Math.PI * 8), ENTRANCE_Z - v * 6.0],
      colParota,
      { groundY: 4.0, uvScaleU: 4.5, uvScaleV: 3.0 }
    );

    // Side & rear lobby interior walls
    mbSt.addBox(-4.42, 2.30, (ENTRANCE_Z + LOBBY_BACK_Z) * 0.5, 0.18, 4.28, 6.0, colCream, { groundY: 0.16 });
    mbSt.addBox(4.42, 2.30, (ENTRANCE_Z + LOBBY_BACK_Z) * 0.5, 0.18, 4.28, 6.0, colCream, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.30, LOBBY_BACK_Z + 0.10, 9.0, 4.28, 0.20, colParota, { groundY: 0.16 });

    // Concierge desk on West (X = -3.1) & lounge bench on East (X = +3.1) — central 3.6m path wide open!
    mbSt.addCylinder(-3.1, 0.16, -16.6, 0.88, 0.88, 1.06, 16, colSand, { flutes: 10, fluteDepth: 0.05, groundY: 0.16 });
    mbWd.addCylinder(-3.1, 1.22, -16.6, 0.98, 0.98, 0.07, 16, colParota, { groundY: 1.1 });
    mbWd.addBox(3.2, 0.42, -16.5, 0.82, 0.48, 2.60, colTerracotta, { groundY: 0.16 });
    mbSt.addCylinder(2.2, 0.16, -16.5, 0.48, 0.45, 0.38, 14, colCream, { groundY: 0.16 });

    // Rear bronze elevator portals & illuminated warm cove strip
    for (const ex of [-1.35, 1.35]) {
      mbIr.addBox(ex, 1.54, LOBBY_BACK_Z + 0.24, 1.38, 2.72, 0.12, colBronze, { groundY: 0.16 });
      mbIr.addBox(ex, 1.52, LOBBY_BACK_Z + 0.32, 1.12, 2.54, 0.05, colIronDark, { groundY: 0.16 });
    }
    mbOw.addBox(0.0, 3.24, LOBBY_BACK_Z + 0.26, 4.60, 0.07, 0.06, colAmber, { groundY: 3.1, aoStrength: 0.02 });

    // Twin warm OLED halo chandeliers hanging inside lobby
    for (const cz of [-15.2, -17.8]) {
      mbIr.addCylinder(0.0, 3.45, cz, 0.024, 0.024, 0.78, 8, colBronze, { groundY: 3.4 });
      mbOw.addRing(0.0, 3.40, cz, 0.62, 0.72, 0.06, 20, colAmber, { groundY: 3.3, aoStrength: 0.02 });
      mbOw.addRing(0.0, 3.22, cz, 0.32, 0.40, 0.05, 18, colOrange, { groundY: 3.1, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (10 Rooftop Decks, Barrel-Tile Roofs, Skylights, Solar Heaters, Tinacos & HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matStuccoFacade, "c110_azotea_decks");
    const poolTeja = createPrimPool(grp, matTerracottaWood, "c110_azotea_terracotta");
    const poolStone = createPrimPool(grp, matConcreteStone, "c110_azotea_copings");
    const poolMetal = createPrimPool(grp, matWroughtIron, "c110_azotea_mep_solar");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c110_azotea_skylights");

    const allVols = [...northVolumes, ...southVolumes];
    for (let i = 0; i < allVols.length; i++) {
      const vol = allVols[i];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const ry = BANQUETA_Y + vol.h;

      const mbDk = poolDeck.get(1000);
      const mbCp = poolStone.get(1000);
      const mbMt = poolMetal.get(2400);
      const mbTj = poolTeja.get(2600);

      // Flat waterproofed elastomeric white/terracotta azotea slab
      mbDk.addBox(cx, ry + 0.05, cz, w - 0.3, 0.10, d - 0.3, vol.teja ? colBrickLight : colWhiteRoof, { groundY: ry });

      // Parapet walls + stone coping cap
      const ph = vol.isHero ? 1.05 : 0.92;
      mbDk.addBox(cx, ry + ph * 0.5, vol.z0 + 0.15, w, ph, 0.28, vol.col, { groundY: ry });
      mbDk.addBox(cx, ry + ph * 0.5, vol.z1 - 0.15, w, ph, 0.28, vol.col, { groundY: ry });
      mbDk.addBox(vol.x0 + 0.15, ry + ph * 0.5, cz, 0.28, ph, d - 0.3, vol.col, { groundY: ry });
      mbDk.addBox(vol.x1 - 0.15, ry + ph * 0.5, cz, 0.28, ph, d - 0.3, vol.col, { groundY: ry });
      mbCp.addBox(cx, ry + ph + 0.05, vol.z0 + 0.15, w + 0.08, 0.09, 0.38, colCream, { groundY: ry });
      mbCp.addBox(cx, ry + ph + 0.05, vol.z1 - 0.15, w + 0.08, 0.09, 0.38, colCream, { groundY: ry });

      // Pitched Guadalajara terracotta barrel-tile accent pavilion on low Chapalita villas
      if (vol.teja) {
        mbTj.addPitchedTileRoof(cx, ry + 0.12, cz + (i % 2 === 0 ? 4.2 : -4.2), w - 2.0, 1.85, 8.8, colTerracotta, {
          tilePitch: 0.72,
          maxCourses: 12,
          groundY: ry,
        });
      } else {
        // Pyramidal amber glass skylight over central stairwell core
        mbCp.addBox(cx, ry + 0.24, cz, 3.0, 0.38, 3.4, colCream, { groundY: ry });
        poolGlass.get(600).addLathe(cx, ry + 0.43, cz, [[1.75, 0], [1.10, 0.42], [0.0, 0.78]], 4, colAmber, {
          phase: Math.PI * 0.25,
          groundY: ry + 0.4,
        });
      }

      // Warm-charcoal/bronze solar water heater (zero-blue collector tubes + horizontal tank)
      const shX = cx - w * 0.22;
      const shZ = cz - 5.2;
      mbMt.addBox(shX, ry + 0.52, shZ, 2.2, 0.12, 1.8, colCharcoal, { groundY: ry });
      mbMt.addBox(shX, ry + 0.85, shZ - 0.6, 2.1, 0.44, 0.44, colBronze, { groundY: ry + 0.6 });
      for (let t = -3; t <= 3; t++) {
        mbMt.addCylinder(shX + t * 0.26, ry + 0.12, shZ + 0.45, 0.045, 0.045, 0.72, 6, colIronDark, { groundY: ry });
      }

      // Rotoplas-style ribbed dark tinaco water tank on steel base
      const tnX = cx + w * 0.24;
      const tnZ = cz - 5.0;
      mbMt.addBox(tnX, ry + 0.32, tnZ, 1.25, 0.52, 1.25, colIronDark, { groundY: ry });
      mbMt.addLathe(
        tnX,
        ry + 0.58,
        tnZ,
        [[0.52, 0], [0.56, 0.35], [0.51, 0.65], [0.55, 0.96], [0.22, 1.24], [0.0, 1.30]],
        14,
        i % 2 === 0 ? colCharcoal : colTerracotta,
        { groundY: ry + 0.55 }
      );

      // Screened HVAC chiller unit with top fan ring
      const hvX = cx + w * 0.22;
      const hvZ = cz + 5.8;
      mbMt.addBox(hvX, ry + 0.54, hvZ, 2.0, 0.96, 1.4, colSand, { groundY: ry });
      mbMt.addRing(hvX, ry + 1.02, hvZ, 0.24, 0.46, 0.06, 14, colIronDark, { groundY: ry + 1.0 });

      // Parota shade pergola rafters on Hero roof
      if (vol.isHero) {
        for (const px of [-3.6, 3.6]) {
          for (const pz of [-2.2, 2.2]) {
            mbMt.addCylinder(cx + px, ry + 0.10, cz + 7.2 + pz, 0.09, 0.09, 1.25, 8, colIronDark, { groundY: ry });
          }
        }
        for (let r = -5; r <= 5; r++) {
          mbTj.addBox(cx + r * 0.68, ry + 1.38, cz + 7.2, 0.12, 0.16, 4.8, colParota, { groundY: ry + 1.2 });
        }
      }
    }

    nodeMap.set(
      "Terracotta_White_Azoteas_Parapets",
      scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index })
    );
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Boulevard Lamps, Bollards, Benches, Totems & Amber Signals)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matWroughtIron, "c110_street_metal");
    const poolWood = createPrimPool(grp, matTerracottaWood, "c110_street_benches");
    const poolGlow = createPrimPool(grp, matWarmOled, "c110_street_luminaires");
    const poolStone = createPrimPool(grp, matConcreteStone, "c110_street_signs");

    const mbMt = poolMetal.get(10000);
    const mbWd = poolWood.get(2400);
    const mbOw = poolGlow.get(6000);
    const mbSt = poolStone.get(1200);

    // Double-arm boulevard streetlamps along central Av. Guadalupe camellon
    for (const lx of [-18.5, -10.2, 10.2, 18.5]) {
      mbMt.addLathe(lx, BANQUETA_Y, 0.0, [[0.24, 0], [0.22, 0.28], [0.13, 0.60], [0.09, 5.4]], 14, colIronDark, { groundY: BANQUETA_Y });
      for (const sgn of [-1, 1]) {
        mbMt.addTube([[lx, 5.45, 0.0], [lx, 6.0, sgn * 0.9], [lx, 5.85, sgn * 1.75]], 0.036, 7, colBronze, { groundY: 5.4 });
        mbOw.addSphere(lx, 5.66, sgn * 1.75, 0.22, 0.16, 0.22, 8, 12, colAmber, { groundY: 5.5, aoStrength: 0.02 });
      }
    }

    // Single-arm pedestrian streetlamps along North & South banquetas (clear of entrance_main X=0 & driveways X=±21!)
    const sideLampXs = [-25.8, -16.8, -9.2, -4.4, 4.4, 9.2, 16.8, 25.8];
    for (const lx of sideLampXs) {
      for (const sgn of [-1, 1]) {
        const lz = sgn * 9.85;
        mbMt.addLathe(lx, BANQUETA_Y, lz, [[0.18, 0], [0.16, 0.24], [0.10, 0.50], [0.075, 4.2]], 12, colIronDark, { groundY: BANQUETA_Y });
        mbMt.addTube([[lx, 4.28, lz], [lx, 4.72, lz - sgn * 0.55], [lx, 4.58, lz - sgn * 1.05]], 0.028, 7, colBronze, { groundY: 4.2 });
        mbOw.addLathe(
          lx,
          4.24,
          lz - sgn * 1.05,
          [[0.0, 0.0], [0.16, 0.12], [0.20, 0.26], [0.10, 0.36], [0.0, 0.38]],
          12,
          colAmber,
          { groundY: 4.2, aoStrength: 0.02 }
        );
      }
    }

    // Perimeter security bollards flanking entrance_main plaza edges & corners (leaving >=4.4m clear path at entrance_main!)
    const bollardPts = [
      [-3.2, -10.2], [-2.5, -10.2], [2.5, -10.2], [3.2, -10.2],
      [-26.8, -9.8], [26.8, -9.8], [-26.8, 9.8], [26.8, 9.8],
      [-29.2, -12.6], [29.2, -12.6], [-29.2, 12.6], [29.2, 12.6],
    ];
    for (const [bx, bz] of bollardPts) {
      mbMt.addCylinder(bx, BANQUETA_Y, bz, 0.088, 0.078, 0.84, 10, colCharcoal, { groundY: BANQUETA_Y });
      mbOw.addCylinder(bx, BANQUETA_Y + 0.72, bz, 0.082, 0.082, 0.06, 10, colAmber, { groundY: BANQUETA_Y + 0.7, aoStrength: 0.02 });
    }

    // Parota-slatted sidewalk benches along wide North & South promenades
    for (const bx of [-11.6, -4.8, 4.8, 11.6]) {
      for (const sgn of [-1, 1]) {
        const bz = sgn * 12.1;
        mbWd.addBox(bx, BANQUETA_Y + 0.44, bz, 2.1, 0.08, 0.56, colParota, { groundY: BANQUETA_Y });
        mbWd.addBox(bx, BANQUETA_Y + 0.76, bz + sgn * 0.24, 2.1, 0.34, 0.08, colParota, { groundY: BANQUETA_Y });
        mbMt.addBox(bx - 0.86, BANQUETA_Y + 0.22, bz, 0.10, 0.42, 0.50, colIronDark, { groundY: BANQUETA_Y });
        mbMt.addBox(bx + 0.86, BANQUETA_Y + 0.22, bz, 0.10, 0.42, 0.50, colIronDark, { groundY: BANQUETA_Y });
      }
    }

    // Av. Guadalupe / Av. Niño Obrero corner signage totems & intersection traffic signal masts
    for (const [sx, sz] of [[-28.0, -9.8], [28.0, 9.8]]) {
      mbMt.addBox(sx, BANQUETA_Y + 1.45, sz, 0.18, 2.90, 0.18, colIronDark, { groundY: BANQUETA_Y });
      mbSt.addBox(sx, BANQUETA_Y + 2.52, sz, 1.38, 0.36, 0.10, colEmerald, { groundY: 2.3 });
      mbOw.addBox(sx, BANQUETA_Y + 2.52, sz + (sz < 0 ? 0.06 : -0.06), 1.24, 0.12, 0.02, colAmber, { groundY: 2.3, aoStrength: 0.02 });
      // Side perpendicular street plate (Niño Obrero)
      mbSt.addBox(sx, BANQUETA_Y + 2.10, sz, 0.10, 0.32, 1.28, colEmerald, { groundY: 2.0 });
    }

    // Mast-arm warm traffic signals at West & East intersections
    for (const sx of [-1, 1]) {
      const mx = sx * 29.8;
      const mz = sx < 0 ? 11.4 : -11.4;
      mbMt.addCylinder(mx, BANQUETA_Y, mz, 0.14, 0.11, 5.8, 12, colCharcoal, { groundY: BANQUETA_Y });
      mbMt.addTube([[mx, 5.65, mz], [mx, 5.75, mz * 0.42]], 0.065, 8, colCharcoal, { groundY: 5.5 });
      const hx = mx;
      const hz = mz * 0.42;
      mbMt.addBox(hx, 5.20, hz, 0.38, 1.12, 0.30, colIronDark, { groundY: 4.6 });
      mbOw.addSphere(hx - sx * 0.19, 5.52, hz, 0.08, 0.11, 0.11, 7, 10, colRubyLens, { groundY: 5.0, aoStrength: 0.02 });
      mbOw.addSphere(hx - sx * 0.19, 5.20, hz, 0.08, 0.11, 0.11, 7, 10, colAmber, { groundY: 5.0, aoStrength: 0.02 });
      mbOw.addSphere(hx - sx * 0.19, 4.88, hz, 0.08, 0.11, 0.11, 7, 10, colEmerald, { groundY: 4.6, aoStrength: 0.02 });
    }

    nodeMap.set(
      "Streetlamps_Bollards_Signage",
      scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index })
    );
  }

  // Assemble root node & children cleanly (no duplicates!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childPartNames = entry.requiredParts.filter((p) => p !== rootName);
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
        localZ: ENTRANCE_Z,
        widthM: ENTRANCE_HALF_W * 2,
        heightM: Number((ENTRANCE_TOP_Y - BANQUETA_Y).toFixed(2)),
        hollowDepthM: Number((ENTRANCE_Z - LOBBY_BACK_Z).toFixed(2)),
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC110();
