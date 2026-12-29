#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C80
 * Estancia Corredor Av Guadalupe Tramo Patria (Zapopan, Jalisco)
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
const SHARD_ID = "C80";
const BUILDER_NAME = "build_C80.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Guadalupe";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const len = Math.hypot(x, y, z);
  if (!Number.isFinite(len) || len < 1e-9) return [0, 1, 0];
  return [x / len, y / len, z / len];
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

function addBeveledCurbStrip(mb, x0, x1, zFace, sideSignZ, height, rgba, opts = {}) {
  // Beveled trapezoidal concrete curb facing asphalt toward sideSignZ (+1 south, -1 north)
  const w = x1 - x0;
  if (w < 0.15) return;
  const lip = 0.06;
  const back = 0.22;
  const yBot = 0.015;
  const yTop = height;
  const zBack = zFace - sideSignZ * back;
  const zTopEdge = zFace - sideSignZ * lip;
  const p0 = [x0, yBot, zFace];
  const p1 = [x1, yBot, zFace];
  const p2 = [x1, yTop, zTopEdge];
  const p3 = [x0, yTop, zTopEdge];
  const p4 = [x0, yTop, zBack];
  const p5 = [x1, yTop, zBack];
  const p6 = [x0, yBot, zBack];
  const p7 = [x1, yBot, zBack];

  if (sideSignZ > 0) {
    mb.addFlatQuad(p0, p1, p2, p3, shadeColor(rgba, 0.90), opts);
    mb.addFlatQuad(p3, p2, p5, p4, rgba, opts);
    mb.addFlatQuad(p6, p0, p3, p4, shadeColor(rgba, 0.85), opts);
    mb.addFlatQuad(p1, p7, p5, p2, shadeColor(rgba, 0.85), opts);
  } else {
    mb.addFlatQuad(p1, p0, p3, p2, shadeColor(rgba, 0.90), opts);
    mb.addFlatQuad(p2, p3, p4, p5, rgba, opts);
    mb.addFlatQuad(p0, p6, p4, p3, shadeColor(rgba, 0.85), opts);
    mb.addFlatQuad(p7, p1, p2, p5, shadeColor(rgba, 0.85), opts);
  }
}

function addBeveledCurbStripZ(mb, z0, z1, xFace, sideSignX, height, rgba, opts = {}) {
  const d = z1 - z0;
  if (d < 0.15) return;
  const lip = 0.06;
  const back = 0.22;
  const yBot = 0.015;
  const yTop = height;
  const xBack = xFace - sideSignX * back;
  const xTopEdge = xFace - sideSignX * lip;
  const p0 = [xFace, yBot, z0];
  const p1 = [xFace, yBot, z1];
  const p2 = [xTopEdge, yTop, z1];
  const p3 = [xTopEdge, yTop, z0];
  const p4 = [xBack, yTop, z0];
  const p5 = [xBack, yTop, z1];
  const p6 = [xBack, yBot, z0];
  const p7 = [xBack, yBot, z1];

  if (sideSignX > 0) {
    mb.addFlatQuad(p1, p0, p3, p2, shadeColor(rgba, 0.90), opts);
    mb.addFlatQuad(p2, p3, p4, p5, rgba, opts);
    mb.addFlatQuad(p0, p6, p4, p3, shadeColor(rgba, 0.85), opts);
    mb.addFlatQuad(p7, p1, p2, p5, shadeColor(rgba, 0.85), opts);
  } else {
    mb.addFlatQuad(p0, p1, p2, p3, shadeColor(rgba, 0.90), opts);
    mb.addFlatQuad(p3, p2, p5, p4, rgba, opts);
    mb.addFlatQuad(p6, p0, p3, p4, shadeColor(rgba, 0.85), opts);
    mb.addFlatQuad(p1, p7, p5, p2, shadeColor(rgba, 0.85), opts);
  }
}

function buildC80() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C80_Estancia_Corredor_Av_Guadalupe_Tramo_Patria");

  // Warm Zero-Blue OLED Guadalajara / La Estancia PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Basalto_Guadalupe", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matCanteraConc = scene.addMaterial("Concreto_Cantera_Banqueta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matStucco = scene.addMaterial("Estuco_Mamposteria_Estancia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Parota_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Acero_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.42, 0.34, 0.25, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Tactil_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.95, 0.56, 0.12],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json paletteHexes + warm Zero-Blue accents
  const colCream = hexToLinear("#E8DEC8");
  const colCantera = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colTerraDark = hexToLinear("#8F4E2E");
  const colElastWhite = hexToLinear("#F2EFE9");
  const colBasalt = hexToLinear("#4A4845");
  const colAsphaltDark = hexToLinear("#363330");
  const colAsphaltMid = hexToLinear("#413E3A");
  const colCurbGrey = hexToLinear("#B9B0A0");
  const colIronDark = hexToLinear("#2A2724");
  const colBronze = hexToLinear("#9A6E40");
  const colParota = hexToLinear("#70472A");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#3B7A57");
  const colFoliage = hexToLinear("#3D6E48");
  const colPrimavera = hexToLinear("#E9AC3A");
  // Warm sunset-lit mauve blossom (R=143, G=95, B=122) — evokes Jacaranda without cool blue
  const colJacaranda = hexToLinear("#8F5F7A");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colSoil = hexToLinear("#5C4532");

  // Corridor coordinate plan: X in [-34.0, +34.0] (68m), Z in [-46.0, +46.0] (92m), minY = 0.0000m
  //   North frontage lane:    Z in [-46.0, -40.8]
  //   North block banqueta:   X in [-30.4, +30.4], Z in [-40.8, -10.8] (top Y = 0.160m)
  //   North building row:     X in [-27.2, +27.2], Z in [-36.4, -15.4]
  //   Av. Guadalupe northway: Z in [-10.8,  -1.8]
  //   Central camellon:       X in [-30.4, +30.4], Z in [ -1.8,  +1.8] (top Y = 0.180m)
  //   Av. Guadalupe southway: Z in [ +1.8, +10.8]
  //   South block banqueta:   X in [-30.4, +30.4], Z in [+10.8, +39.2] (top Y = 0.160m)
  //   South building row:     X in [-27.2, +27.2], Z in [+15.4, +34.5]
  //     -> +Z main facade strictly at Z = +34.50 m
  //     -> entrance_main open walkable portal: X in [-1.80, +1.80] (3.60m), Y in [0.16, 4.00] (3.84m)
  //     -> hollow vestibule/foyer behind: X in [-5.4, +5.4], Z in [+28.1, +34.5] (6.40m deep)
  //   South frontage lane:    Z in [+39.2, +46.0]
  //   Cross-street aprons:    X in [-34.0, -30.4] and [+30.4, +34.0]

  const nodeMap = new Map();

  const drivewaySouthFrontX = [-20.5, 20.5]; // at Z = +39.2
  const drivewaySouthMidX = [-20.5, 20.5];   // at Z = +10.8
  const drivewayNorthMidX = [-19.5, 19.5];   // at Z = -10.8
  const drivewayHalfW = 2.15;
  const rampCutHalfW = 1.65;

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Road bed Y=0.000, 0.16m raised banquetas, beveled curbs, camellon)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "c80_asphalt_bed");
    const poolWalk = createPrimPool(grp, matCanteraConc, "c80_banqueta_curbs");
    const poolMark = createPrimPool(grp, matStucco, "c80_lane_markings");
    const poolOled = createPrimPool(grp, matWarmOled, "c80_amber_road_studs");
    const poolSoil = createPrimPool(grp, matTerracotta, "c80_camellon_bed");

    // Full 68x92m base slab anchored precisely at Y = 0.0000 .. 0.0150 m
    const mbRd = poolRoad.get(256);
    mbRd.addBox(0, 0.0075, 0, 68.0, 0.015, 92.0, colAsphaltDark, { groundY: 0.0, uvScale: 0.15 });

    // Subtle crowned Av. Guadalupe main carriageway lanes (northway & southway)
    for (const [zA, zB] of [[-10.8, -1.8], [1.8, 10.8]]) {
      addParametricPatch(
        poolRoad,
        44,
        10,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = zA + v * (zB - zA);
          const crown = 0.022 * Math.sin(v * Math.PI);
          return [x, 0.016 + crown, z];
        },
        (u, v) => (v < 0.08 || v > 0.92 ? colBasalt : colAsphaltMid),
        { groundY: 0.0, uvScaleU: 18, uvScaleV: 3 }
      );
    }

    // South & North frontage road subtle crowns (Z: 39.2..46.0 and -46.0..-40.8)
    for (const [zA, zB] of [[-46.0, -40.8], [39.2, 46.0]]) {
      addParametricPatch(
        poolRoad,
        40,
        8,
        (u, v) => [-34.0 + u * 68.0, 0.016 + 0.018 * Math.sin(v * Math.PI), zA + v * (zB - zA)],
        colAsphaltMid,
        { groundY: 0.0, uvScaleU: 16, uvScaleV: 2 }
      );
    }

    // Crosswalk zebra stripes across Av. Guadalupe & frontage lanes
    const mbMk = poolMark.get(2500);
    for (const cx of [-29.0, 0.0, 29.0]) {
      for (const zStart of [-10.0, 2.5]) {
        for (let k = 0; k < 7; k++) {
          mbMk.addBox(cx, 0.036, zStart + k * 1.15, 2.4, 0.010, 0.48, colElastWhite, { groundY: 0.0, aoStrength: 0.12 });
        }
      }
      if (cx !== 0.0) {
        for (let k = 0; k < 5; k++) {
          mbMk.addBox(cx, 0.032, 40.4 + k * 1.05, 2.3, 0.010, 0.46, colElastWhite, { groundY: 0.0, aoStrength: 0.12 });
        }
      }
    }
    // Dashed lane dividers along Av. Guadalupe & south frontage lane
    const mbOl = poolOled.get(1000);
    for (let x = -30; x <= 30; x += 6.0) {
      for (const lz of [-6.3, 6.3, 42.6]) {
        mbMk.addBox(x, 0.038, lz, 2.4, 0.008, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.06 });
      }
      mbOl.addCylinder(x + 3.0, 0.034, -6.3, 0.065, 0.05, 0.018, 6, colOrange, { groundY: 0.0, capBottom: false });
      mbOl.addCylinder(x + 3.0, 0.034, 6.3, 0.065, 0.05, 0.018, 6, colOrange, { groundY: 0.0, capBottom: false });
    }

    // Manhole covers along street drainage channels
    for (const [mx, mz] of [[-22, -9.2], [-8, -9.2], [8, -9.2], [22, -9.2], [-22, 9.2], [0, 9.2], [22, 9.2], [-14, 41.2], [14, 41.2]]) {
      poolRoad.get(200).addCylinder(mx, 0.018, mz, 0.40, 0.38, 0.018, 12, colBasalt, { groundY: 0.0 });
    }

    // Raised 0.160m North & South Concrete Banquetas (with recessed tile joint shading)
    const mbWk = poolWalk.get(4000);
    const buildBanquetaPatch = (x0, x1, z0, z1, nu, nv) => {
      addParametricPatch(
        poolWalk,
        nu,
        nv,
        (u, v) => {
          const x = x0 + u * (x1 - x0);
          const z = z0 + v * (z1 - z0);
          const jx = Math.abs(Math.sin(x * 0.52)) < 0.05 ? 0.004 : 0.0;
          const jz = Math.abs(Math.sin(z * 0.52)) < 0.05 ? 0.004 : 0.0;
          return [x, 0.160 - Math.max(jx, jz), z];
        },
        (u, v, p) => {
          const nearCurb = Math.abs(p[2] - z0) < 0.8 || Math.abs(p[2] - z1) < 0.8 || Math.abs(p[0] - x0) < 0.8 || Math.abs(p[0] - x1) < 0.8;
          if (nearCurb) return colCurbGrey;
          return (Math.floor((p[0] + 40) * 0.5) + Math.floor((p[2] + 50) * 0.5)) % 2 === 0 ? colCantera : colCream;
        },
        { groundY: 0.0, uvScaleU: 16, uvScaleV: 8 }
      );
    };

    // North Block Perimeter Banquetas (around footprint X:-27.2..27.2, Z:-36.4..-15.4)
    buildBanquetaPatch(-30.4, 30.4, -15.4, -10.8, 36, 6);
    buildBanquetaPatch(-30.4, 30.4, -40.8, -36.4, 36, 6);
    buildBanquetaPatch(-30.4, -27.2, -36.4, -15.4, 4, 14);
    buildBanquetaPatch(27.2, 30.4, -36.4, -15.4, 4, 14);

    // South Block Perimeter Banquetas (around footprint X:-27.2..27.2, Z:+15.4..+34.5)
    buildBanquetaPatch(-30.4, 30.4, 10.8, 15.4, 36, 6);
    buildBanquetaPatch(-30.4, 30.4, 34.5, 39.2, 36, 6);
    buildBanquetaPatch(-30.4, -27.2, 15.4, 34.5, 4, 14);
    buildBanquetaPatch(27.2, 30.4, 15.4, 34.5, 4, 14);

    // Solid side skirt backing under raised sidewalks so corners never show gaps
    mbWk.addBox(0, 0.080, -25.8, 60.4, 0.145, 29.6, colCurbGrey, { groundY: 0.0 });
    mbWk.addBox(0, 0.080, 25.0, 60.4, 0.145, 28.0, colCurbGrey, { groundY: 0.0 });

    // Entrance_main welcome apron flush at Y = 0.163m on +Z
    mbWk.addBox(0, 0.162, 36.85, 8.6, 0.012, 4.7, colCream, { groundY: 0.16 });

    // Helper: emit beveled curbs along X interval excluding driveway aprons & corner ramps
    const addCurbWithGaps = (xMin, xMax, zFace, sideSignZ, gaps) => {
      const sorted = gaps.slice().sort((a, b) => a[0] - b[0]);
      let cur = xMin;
      for (const [g0, g1] of sorted) {
        if (g0 > cur + 0.18) {
          addBeveledCurbStrip(mbWk, cur, g0, zFace, sideSignZ, 0.162, colCurbGrey, { groundY: 0.0 });
        }
        cur = Math.max(cur, g1);
      }
      if (xMax > cur + 0.18) {
        addBeveledCurbStrip(mbWk, cur, xMax, zFace, sideSignZ, 0.162, colCurbGrey, { groundY: 0.0 });
      }
    };

    const southFrontGaps = [
      [-30.4, -30.4 + 2.4],
      [30.4 - 2.4, 30.4],
      ...drivewaySouthFrontX.map((cx) => [cx - drivewayHalfW, cx + drivewayHalfW]),
      [-rampCutHalfW, rampCutHalfW],
    ];
    const southMidGaps = [
      [-30.4, -30.4 + 2.4],
      [30.4 - 2.4, 30.4],
      ...drivewaySouthMidX.map((cx) => [cx - drivewayHalfW, cx + drivewayHalfW]),
      [-rampCutHalfW, rampCutHalfW],
    ];
    const northMidGaps = [
      [-30.4, -30.4 + 2.4],
      [30.4 - 2.4, 30.4],
      ...drivewayNorthMidX.map((cx) => [cx - drivewayHalfW, cx + drivewayHalfW]),
      [-rampCutHalfW, rampCutHalfW],
    ];
    const northBackGaps = [
      [-30.4, -30.4 + 2.4],
      [30.4 - 2.4, 30.4],
    ];

    addCurbWithGaps(-30.4, 30.4, 39.2, 1, southFrontGaps);
    addCurbWithGaps(-30.4, 30.4, 10.8, -1, southMidGaps);
    addCurbWithGaps(-30.4, 30.4, -10.8, 1, northMidGaps);
    addCurbWithGaps(-30.4, 30.4, -40.8, -1, northBackGaps);

    // Side beveled curbs along X = ±30.4 (trimmed clear of corner ADA ramps)
    addBeveledCurbStripZ(mbWk, -38.4, -13.2, -30.4, -1, 0.162, colCurbGrey, { groundY: 0.0 });
    addBeveledCurbStripZ(mbWk, -38.4, -13.2, 30.4, 1, 0.162, colCurbGrey, { groundY: 0.0 });
    addBeveledCurbStripZ(mbWk, 13.2, 36.8, -30.4, -1, 0.162, colCurbGrey, { groundY: 0.0 });
    addBeveledCurbStripZ(mbWk, 13.2, 36.8, 30.4, 1, 0.162, colCurbGrey, { groundY: 0.0 });

    // Central Av. Guadalupe Landscaped Camellon (X: -27.2..+27.2 split by X=0 crosswalk cut-through)
    const camellonSegments = [[-27.2, -2.0], [2.0, 27.2]];
    const mbSl = poolSoil.get(1500);
    for (const [cx0, cx1] of camellonSegments) {
      const cw = cx1 - cx0;
      const cmx = (cx0 + cx1) * 0.5;
      mbWk.addBox(cmx, 0.095, 0, cw, 0.17, 3.6, colCurbGrey, { groundY: 0.0 });
      mbSl.addBox(cmx, 0.185, 0, cw - 0.55, 0.05, 3.05, colSoil, { groundY: 0.16 });
      addBeveledCurbStrip(mbWk, cx0, cx1, 1.8, 1, 0.185, colCantera, { groundY: 0.0 });
      addBeveledCurbStrip(mbWk, cx0, cx1, -1.8, -1, 0.185, colCantera, { groundY: 0.0 });
      addBeveledCurbStripZ(mbWk, -1.8, 1.8, cx0, -1, 0.185, colCantera, { groundY: 0.0 });
      addBeveledCurbStripZ(mbWk, -1.8, 1.8, cx1, 1, 0.185, colCantera, { groundY: 0.0 });
      // Jade-accent median border tiles
      mbMk.addBox(cmx, 0.195, 1.56, cw - 0.6, 0.024, 0.14, colJade, { groundY: 0.18 });
      mbMk.addBox(cmx, 0.195, -1.56, cw - 0.6, 0.024, 0.14, colJade, { groundY: 0.18 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 corner ramps + 5 midblock crosswalk ramps + warm yellow-amber tactile domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matCanteraConc, "c80_ada_ramps");
    const poolTact = createPrimPool(grp, matWarmOled, "c80_ada_tactile_domes");

    const addTactileRamp = (cx, cz, dirX, dirZ, widthM = 2.1, depthM = 1.9, yTop = 0.162) => {
      const mbR = poolRamp.get(256);
      const mbT = poolTact.get(1600);
      const yaw = Math.atan2(dirX, dirZ);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, ly, cz - lx * sy + lz * cy];

      const hw = widthM * 0.5;
      const hd = depthM * 0.5;
      const flare = 0.55;
      const yLow = 0.022;

      // Main sloped concrete ramp slab from back (z=-hd, y=yTop) down to curb lip (z=+hd, y=yLow)
      mbR.addFlatQuad(xf(-hw, yLow, hd), xf(hw, yLow, hd), xf(hw, yTop, -hd), xf(-hw, yTop, -hd), colElastWhite, { groundY: 0.0 });
      // Side flared concrete wings
      mbR.addFlatQuad(xf(-hw - flare, yTop, hd), xf(-hw, yLow, hd), xf(-hw, yTop, -hd), xf(-hw, yTop, -hd), colCurbGrey, { groundY: 0.0 });
      mbR.addFlatQuad(xf(hw, yLow, hd), xf(hw + flare, yTop, hd), xf(hw, yTop, -hd), xf(hw, yTop, -hd), colCurbGrey, { groundY: 0.0 });
      // Subtle amber backing plate seated flat on ramp slope
      mbT.addFlatQuad(
        xf(-hw * 0.80, yLow + 0.036, hd * 0.82),
        xf(hw * 0.80, yLow + 0.036, hd * 0.82),
        xf(hw * 0.80, yLow + 0.088, hd * 0.10),
        xf(-hw * 0.80, yLow + 0.088, hd * 0.10),
        colAmber,
        { groundY: 0.0, aoStrength: 0.05 }
      );
      // Truncated yellow-amber tactile dome array (7 x 4)
      for (let ix = -3; ix <= 3; ix++) {
        for (let iz = 0; iz < 4; iz++) {
          const tz = hd * (0.20 + iz * 0.18);
          const tx = ix * (widthM * 0.105);
          const tSlope = clamp((hd - tz) / depthM, 0, 1);
          const dy = yLow + (yTop - yLow) * tSlope + 0.012;
          const pt = xf(tx, dy, tz);
          mbT.addCylinder(pt[0], pt[1], pt[2], 0.034, 0.021, 0.016, 6, colOrange, { groundY: 0.0, capBottom: false, aoStrength: 0.04 });
        }
      }
    };

    // 8 block corner wheelchair ramps
    for (const sx of [-1, 1]) {
      addTactileRamp(sx * 29.2, 38.25, 0, 1);
      addTactileRamp(sx * 29.2, 11.75, 0, -1);
      addTactileRamp(sx * 29.2, -11.75, 0, 1);
      addTactileRamp(sx * 29.2, -39.85, 0, -1);
    }
    // Central crosswalk ramps (entrance_main frontage + both sides of Av. Guadalupe + camellon)
    addTactileRamp(0.0, 38.25, 0, 1, 2.8, 1.85);
    addTactileRamp(0.0, 11.75, 0, -1, 2.6, 1.85);
    addTactileRamp(0.0, -11.75, 0, 1, 2.6, 1.85);
    addTactileRamp(-1.1, 0.0, -1, 0, 2.4, 1.6, 0.182);
    addTactileRamp(1.1, 0.0, 1, 0, 2.4, 1.6, 0.182);

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (6 recessed vehicular cocheras with sloped aprons, drain grates, wheel stops)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matCanteraConc, "c80_driveway_aprons");
    const poolIron = createPrimPool(grp, matIron, "c80_trench_drains");
    const poolAccent = createPrimPool(grp, matWarmOled, "c80_driveway_markers");

    const addDrivewayApron = (cx, czCurb, dirZ) => {
      const mbC = poolConc.get(400);
      const mbI = poolIron.get(1200);
      const mbA = poolAccent.get(256);
      const hw = drivewayHalfW - 0.12;
      const depth = 2.8;
      const yLow = 0.022;
      const yTop = 0.162;

      const zOuter = czCurb;
      const zInner = czCurb - dirZ * depth;
      const pL0 = [cx - hw, yLow, zOuter];
      const pR0 = [cx + hw, yLow, zOuter];
      const pR1 = [cx + hw, yTop, zInner];
      const pL1 = [cx - hw, yTop, zInner];

      if (dirZ > 0) {
        mbC.addFlatQuad(pL0, pR0, pR1, pL1, colBasalt, { groundY: 0.0 });
        mbC.addFlatQuad([cx - hw - 0.55, yTop, zOuter], pL0, pL1, pL1, colCurbGrey, { groundY: 0.0 });
        mbC.addFlatQuad(pR0, [cx + hw + 0.55, yTop, zOuter], pR1, pR1, colCurbGrey, { groundY: 0.0 });
      } else {
        mbC.addFlatQuad(pR0, pL0, pL1, pR1, colBasalt, { groundY: 0.0 });
        mbC.addFlatQuad(pL0, [cx - hw - 0.55, yTop, zOuter], pL1, pL1, colCurbGrey, { groundY: 0.0 });
        mbC.addFlatQuad([cx + hw + 0.55, yTop, zOuter], pR0, pR1, pR1, colCurbGrey, { groundY: 0.0 });
      }

      // Recessed storm trench drain grate near property line
      const zGrate = czCurb - dirZ * (depth + 0.45);
      mbI.addBox(cx, 0.158, zGrate, hw * 1.95, 0.022, 0.36, colIronDark, { groundY: 0.14 });
      for (let g = -7; g <= 7; g++) {
        mbI.addBox(cx + g * 0.24, 0.172, zGrate, 0.08, 0.012, 0.30, colBasalt, { groundY: 0.15 });
      }

      // Concrete curb-return bollards & amber edge studs marking apron flares
      for (const s of [-1, 1]) {
        mbC.addCylinder(cx + s * (hw + 0.38), 0.16, czCurb - dirZ * 0.72, 0.085, 0.075, 0.62, 10, colCurbGrey, { groundY: 0.16 });
        mbA.addCylinder(cx + s * (hw + 0.38), 0.66, czCurb - dirZ * 0.72, 0.079, 0.079, 0.06, 10, colAmber, { groundY: 0.6, aoStrength: 0.03 });
        mbC.addBox(cx + s * 0.9, 0.21, czCurb - dirZ * (depth + 1.15), 0.95, 0.10, 0.20, colCantera, { groundY: 0.16 });
      }
    };

    for (const cx of drivewaySouthFrontX) addDrivewayApron(cx, 39.2, 1);
    for (const cx of drivewaySouthMidX) addDrivewayApron(cx, 10.8, -1);
    for (const cx of drivewayNorthMidX) addDrivewayApron(cx, -10.8, 1);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (Strictly inside sidewalks & central camellon!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolCurb = createPrimPool(grp, matCanteraConc, "c80_tree_pit_curbs");
    const poolIron = createPrimPool(grp, matIron, "c80_tree_root_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "c80_jacaranda_primavera_canopies");

    // 18 off-asphalt tree pits (strictly clear of X=0 entrance_main, driveways, and asphalt!)
    const pits = [
      // Central camellon (Z = 0.0, top Y = 0.185m)
      { x: -23.0, z: 0.0, y: 0.185, sp: "jacaranda", h: 9.2 },
      { x: -13.5, z: 0.0, y: 0.185, sp: "primavera", h: 8.6 },
      { x: -5.2, z: 0.0, y: 0.185, sp: "ficus", h: 8.2 },
      { x: 5.2, z: 0.0, y: 0.185, sp: "jacaranda", h: 9.0 },
      { x: 13.5, z: 0.0, y: 0.185, sp: "primavera", h: 8.8 },
      { x: 23.0, z: 0.0, y: 0.185, sp: "ficus", h: 8.4 },
      // South +Z frontage banqueta (Z = +37.3, clear of X in [-8, +8] entrance_main & ±20.5 driveways!)
      { x: -25.6, z: 37.3, y: 0.160, sp: "primavera", h: 7.4 },
      { x: -13.2, z: 37.3, y: 0.160, sp: "jacaranda", h: 7.8 },
      { x: 13.2, z: 37.3, y: 0.160, sp: "primavera", h: 7.6 },
      { x: 25.6, z: 37.3, y: 0.160, sp: "jacaranda", h: 7.5 },
      // South -Z Av. Guadalupe banqueta (Z = +12.9)
      { x: -25.8, z: 12.9, y: 0.160, sp: "ficus", h: 7.5 },
      { x: -12.8, z: 12.9, y: 0.160, sp: "jacaranda", h: 8.0 },
      { x: 12.8, z: 12.9, y: 0.160, sp: "primavera", h: 7.7 },
      { x: 25.8, z: 12.9, y: 0.160, sp: "ficus", h: 7.4 },
      // North +Z Av. Guadalupe banqueta (Z = -12.9)
      { x: -25.4, z: -12.9, y: 0.160, sp: "jacaranda", h: 7.8 },
      { x: -10.8, z: -12.9, y: 0.160, sp: "primavera", h: 7.6 },
      { x: 10.8, z: -12.9, y: 0.160, sp: "ficus", h: 7.9 },
      { x: 25.4, z: -12.9, y: 0.160, sp: "jacaranda", h: 7.4 },
    ];

    for (let i = 0; i < pits.length; i++) {
      const p = pits[i];
      poolCurb.get(300).addRing(p.x, p.y, p.z, 0.78, 1.04, 0.16, 12, colCantera, { groundY: p.y });
      poolIron.get(300).addRing(p.x, p.y + 0.015, p.z, 0.34, 0.77, 0.025, 12, colIronDark, { groundY: p.y });
      for (let spoke = 0; spoke < 6; spoke++) {
        const ang = (Math.PI * spoke) / 3;
        poolIron.get(64).addBox(
          p.x + Math.cos(ang) * 0.54,
          p.y + 0.028,
          p.z + Math.sin(ang) * 0.54,
          0.42,
          0.018,
          0.04,
          colBasalt,
          { yaw: -ang, groundY: p.y }
        );
      }

      const canopyCol = p.sp === "jacaranda" ? colJacaranda : p.sp === "primavera" ? colPrimavera : colFoliage;
      poolTrees.get(4000).addTreeCluster(
        p.x,
        p.y + 0.01,
        p.z,
        1,
        0.4,
        p.h,
        colParota,
        canopyCol,
        {
          seed: 8001 + i * 71,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: p.y,
        }
      );
      // Ornamental agave rosette tucking along pit edge on camellon
      if (Math.abs(p.z) < 0.5) {
        const mbA = poolTrees.get(400);
        for (const sx of [-1.45, 1.45]) {
          for (let leaf = 0; leaf < 6; leaf++) {
            const ang = (Math.PI * 2 * leaf) / 6 + 0.25;
            mbA.addTube(
              [
                [p.x + sx, p.y + 0.02, 0.0],
                [p.x + sx + Math.cos(ang) * 0.24, p.y + 0.30, Math.sin(ang) * 0.24],
                [p.x + sx + Math.cos(ang) * 0.44, p.y + 0.52, Math.sin(ang) * 0.44],
              ],
              0.036,
              4,
              colJadeLight,
              { groundY: p.y }
            );
          }
        }
      }
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // Helper to place recessed windows, balconies, and ground bays on stepped blocks
  function createFacadeHelper(poolWall, poolStone, poolTerra, poolIron, poolGlass, poolPlant, poolGlow) {
    const addRecessedWindow = (wx, wy, wz, w, h, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const mbS = poolStone.get(240);
      const mbI = poolIron.get(160);
      const mbG = poolGlass.get(120);
      // Sill + lintel + side jambs
      mbS.addBox(wx + nx * 0.14, wy - h * 0.5 - 0.06, wz + nz * 0.14, w + 0.28, 0.14, 0.30, colCantera, { yaw, groundY: 0.16 });
      mbS.addBox(wx + nx * 0.10, wy + h * 0.5 + 0.08, wz + nz * 0.10, w + 0.26, 0.16, 0.24, colCream, { yaw, groundY: 0.16 });
      mbS.addBox(wx + nx * 0.08 - nz * (w * 0.5 + 0.06), wy, wz + nz * 0.08 + nx * (w * 0.5 + 0.06), 0.12, h + 0.04, 0.20, colCantera, { yaw, groundY: 0.16 });
      mbS.addBox(wx + nx * 0.08 + nz * (w * 0.5 + 0.06), wy, wz + nz * 0.08 - nx * (w * 0.5 + 0.06), 0.12, h + 0.04, 0.20, colCantera, { yaw, groundY: 0.16 });
      // Glazing pane + mullion cross
      mbG.addBox(wx + nx * 0.02, wy, wz + nz * 0.02, w, h, 0.06, colAmber, { yaw, groundY: 0.16 });
      mbI.addBox(wx + nx * 0.06, wy, wz + nz * 0.06, 0.06, h, 0.08, colIronDark, { yaw, groundY: 0.16 });
      mbI.addBox(wx + nx * 0.06, wy + 0.15, wz + nz * 0.06, w, 0.05, 0.08, colIronDark, { yaw, groundY: 0.16 });
    };

    const addBalcony = (bx, by, bz, nx, nz, width = 2.6) => {
      const yaw = Math.atan2(nx, nz);
      const mbS = poolStone.get(180);
      const mbI = poolIron.get(700);
      const mbG = poolGlass.get(120);
      const mbP = poolPlant.get(400);
      const mbOl = poolGlow.get(80);
      const mbT = poolTerra.get(120);

      // Door glazing recessed behind balcony
      mbG.addBox(bx + nx * 0.03, by + 1.12, bz + nz * 0.03, width * 0.72, 2.08, 0.07, colAmber, { yaw, groundY: by });
      mbI.addBox(bx + nx * 0.06, by + 1.12, bz + nz * 0.06, 0.07, 2.08, 0.09, colIronDark, { yaw, groundY: by });

      // Cantilevered slab + warm under-cove strip
      mbS.addBox(bx + nx * 0.52, by + 0.08, bz + nz * 0.52, width, 0.16, 1.02, colCantera, { yaw, groundY: by });
      mbOl.addBox(bx + nx * 0.85, by - 0.01, bz + nz * 0.85, width * 0.80, 0.03, 0.05, colAmber, { yaw, groundY: by - 0.1, aoStrength: 0.04 });

      // Wrought-iron top rail + end returns + balusters
      const hw = width * 0.46;
      const pBL = [bx + nx * 0.06 - nz * hw, by + 1.00, bz + nz * 0.06 + nx * hw];
      const pFL = [bx + nx * 0.96 - nz * hw, by + 1.00, bz + nz * 0.96 + nx * hw];
      const pFR = [bx + nx * 0.96 + nz * hw, by + 1.00, bz + nz * 0.96 - nx * hw];
      const pBR = [bx + nx * 0.06 + nz * hw, by + 1.00, bz + nz * 0.06 - nx * hw];
      mbI.addTube([pBL, pFL, pFR, pBR], 0.025, 5, colIronDark, { groundY: by });
      const nSpindles = Math.max(5, Math.round(width * 2.5));
      for (let s = 0; s <= nSpindles; s++) {
        const t = s / nSpindles;
        mbI.addCylinder(
          pFL[0] + (pFR[0] - pFL[0]) * t,
          by + 0.16,
          pFL[2] + (pFR[2] - pFL[2]) * t,
          0.014,
          0.014,
          0.84,
          5,
          colIronDark,
          { groundY: by, capBottom: false, capTop: false }
        );
      }
      // Terracotta balcony planter box + foliage clusters
      const plX = bx + nx * 0.78 + nz * (hw * 0.55);
      const plZ = bz + nz * 0.78 - nx * (hw * 0.55);
      mbT.addBox(plX, by + 0.30, plZ, 0.74, 0.28, 0.30, colTerracotta, { yaw, groundY: by });
      mbP.addSphere(plX - nz * 0.16, by + 0.52, plZ + nx * 0.16, 0.18, 0.15, 0.18, 4, 6, colFoliage, { groundY: by + 0.3 });
      mbP.addSphere(plX + nz * 0.16, by + 0.55, plZ - nx * 0.16, 0.19, 0.16, 0.18, 4, 6, colJadeLight, { groundY: by + 0.3 });
    };

    const addShopfrontOrPorton = (wx, wz, nx, nz, isPorton = false, width = 3.2) => {
      const yaw = Math.atan2(nx, nz);
      if (isPorton) {
        poolTerra.get(200).addBox(wx + nx * 0.06, 1.56, wz + nz * 0.06, width, 2.80, 0.12, colParota, { yaw, groundY: 0.16 });
        poolIron.get(180).addBox(wx + nx * 0.10, 1.56, wz + nz * 0.10, width + 0.12, 2.86, 0.08, colIronDark, { yaw, groundY: 0.16 });
        poolStone.get(120).addBox(wx + nx * 0.16, 3.06, wz + nz * 0.16, width + 0.44, 0.22, 0.32, colCantera, { yaw, groundY: 2.9 });
      } else {
        poolGlass.get(100).addBox(wx + nx * 0.04, 1.82, wz + nz * 0.04, width, 2.65, 0.08, colAmber, { yaw, groundY: 0.16 });
        poolIron.get(160).addBox(wx + nx * 0.46, 3.26, wz + nz * 0.46, width + 0.35, 0.12, 0.90, colJade, { yaw, groundY: 3.1 });
        poolStone.get(100).addBox(wx + nx * 0.12, 0.34, wz + nz * 0.12, width + 0.12, 0.36, 0.24, colCantera, { yaw, groundY: 0.16 });
        poolGlow.get(80).addBox(wx + nx * 0.65, 3.16, wz + nz * 0.65, width * 0.84, 0.04, 0.08, colAmber, { yaw, groundY: 3.0, aoStrength: 0.04 });
      }
    };

    const addBuildingShell = (vol, zMin, zMax, hasSouthPortalHole = false) => {
      const w = vol.x1 - vol.x0;
      const d = zMax - zMin;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (zMin + zMax) * 0.5;
      const y0 = 0.16;
      const mbW = poolWall.get(1200);
      const mbS = poolStone.get(1200);

      if (!hasSouthPortalHole) {
        mbW.addBox(cx, y0 + vol.h * 0.5, cz, w, vol.h, d, vol.col, { groundY: y0, skipBottom: true });
      } else {
        // Split central flagship building cleanly around open entrance_main portal on +Z (X in [-1.80, +1.80], Y in [0.16, 4.00], Z in [28.1, 34.5])
        const pHalfW = 1.80;
        const pTopY = 4.00;
        const leftW = (vol.x1 - vol.x0) * 0.5 - pHalfW;
        const rightW = leftW;
        const foyBackZ = 28.1;
        const frontBandD = zMax - foyBackZ; // 6.4m hollow zone depth
        const backD = foyBackZ - zMin;

        // Solid rear body behind foyer (Z: zMin .. 28.1)
        mbW.addBox(cx, y0 + vol.h * 0.5, zMin + backD * 0.5, w, vol.h, backD, vol.col, { groundY: y0, skipBottom: true });
        // Left & right full-height wings flanking the 10.8m-wide hollow foyer (wait: walls leave X in [-5.4, +5.4] hollow for foyer!)
        const foyHalfW = 5.4;
        const wingW = (w * 0.5) - foyHalfW;
        if (wingW > 0.2) {
          mbW.addBox(vol.x0 + wingW * 0.5, y0 + vol.h * 0.5, foyBackZ + frontBandD * 0.5, wingW, vol.h, frontBandD, vol.col, { groundY: y0, skipBottom: true });
          mbW.addBox(vol.x1 - wingW * 0.5, y0 + vol.h * 0.5, foyBackZ + frontBandD * 0.5, wingW, vol.h, frontBandD, vol.col, { groundY: y0, skipBottom: true });
        }
        // Front facade left & right piers flanking the open doorway (X in [-5.4..-1.80] and [+1.80..+5.4], Z: 34.1..34.5, Y: 0.16..4.00)
        const pierW = foyHalfW - pHalfW; // 3.60m
        mbW.addBox(-pHalfW - pierW * 0.5, y0 + (pTopY - y0) * 0.5, zMax - 0.22, pierW, pTopY - y0, 0.44, vol.col, { groundY: y0 });
        mbW.addBox(pHalfW + pierW * 0.5, y0 + (pTopY - y0) * 0.5, zMax - 0.22, pierW, pTopY - y0, 0.44, vol.col, { groundY: y0 });
        // Upper mass cleanly ABOVE Y = 4.00 across central X in [-5.4, +5.4], Z in [28.1, 34.5]
        const upperH = vol.h - (pTopY - y0);
        mbW.addBox(cx, pTopY + upperH * 0.5, foyBackZ + frontBandD * 0.5, foyHalfW * 2, upperH, frontBandD, vol.col, { groundY: pTopY });
        // Prevent unused-var hint
        void leftW;
        void rightW;
      }

      // Ground-floor cantera plinth base wrapping sides (leaving front doorway open if hasSouthPortalHole)
      if (!hasSouthPortalHole) {
        mbS.addBox(cx, y0 + 0.42, zMax + 0.06, w + 0.10, 0.84, 0.16, colCantera, { groundY: y0 });
      } else {
        const segW = (w * 0.5) - 1.82;
        mbS.addBox(vol.x0 + segW * 0.5, y0 + 0.42, zMax + 0.06, segW, 0.84, 0.16, colCantera, { groundY: y0 });
        mbS.addBox(vol.x1 - segW * 0.5, y0 + 0.42, zMax + 0.06, segW, 0.84, 0.16, colCantera, { groundY: y0 });
      }
      mbS.addBox(cx, y0 + 0.42, zMin - 0.06, w + 0.10, 0.84, 0.16, colCantera, { groundY: y0 });

      // Floor stringcourse bands (keep clear of entrance_main opening!)
      for (let f = 1; f < vol.floors; f++) {
        const fy = y0 + f * (vol.h / vol.floors);
        if (!(hasSouthPortalHole && fy < 4.15)) {
          mbS.addBox(cx, fy, zMax + 0.10, w + 0.12, 0.18, 0.24, colCream, { groundY: 2.0 });
        } else {
          const segW = (w * 0.5) - 1.86;
          mbS.addBox(vol.x0 + segW * 0.5, fy, zMax + 0.10, segW, 0.18, 0.24, colCream, { groundY: 2.0 });
          mbS.addBox(vol.x1 - segW * 0.5, fy, zMax + 0.10, segW, 0.18, 0.24, colCream, { groundY: 2.0 });
        }
        mbS.addBox(cx, fy, zMin - 0.10, w + 0.12, 0.18, 0.24, colCream, { groundY: 2.0 });
      }

      // Mitered classical roofline cornice around entire volume perimeter
      mbS.addCorniceProfile(cx, y0 + vol.h - 0.38, cz, 0, 0.40, null, colCantera, {
        wrapRect: [w + 0.12, d + 0.12],
        height: 0.40,
        groundY: vol.h,
      });
    };

    return { addRecessedWindow, addBalcony, addShopfrontOrPorton, addBuildingShell };
  }

  // Stepped 2-to-5-story massing definitions for North and South blocks
  const northVolumes = [
    { name: "north_west_3s", x0: -27.2, x1: -14.4, h: 10.2, floors: 3, col: colCream, whiteRoof: false },
    { name: "north_midw_5s", x0: -14.4, x1: 0.6, h: 16.0, floors: 5, col: colCantera, whiteRoof: true },
    { name: "north_mide_4s", x0: 0.6, x1: 14.6, h: 13.0, floors: 4, col: colTerracotta, whiteRoof: true },
    { name: "north_east_2s", x0: 14.6, x1: 27.2, h: 7.4, floors: 2, col: colElastWhite, whiteRoof: false },
  ];
  const southVolumes = [
    { name: "south_west_2s", x0: -27.2, x1: -15.4, h: 7.4, floors: 2, col: colCream, whiteRoof: false },
    { name: "south_midw_4s", x0: -15.4, x1: -8.0, h: 13.0, floors: 4, col: colCantera, whiteRoof: true },
    { name: "south_flagship_5s", x0: -8.0, x1: 8.0, h: 16.0, floors: 5, col: colElastWhite, whiteRoof: true, portal: true },
    { name: "south_east_3s", x0: 8.0, x1: 27.2, h: 10.4, floors: 3, col: colTerracotta, whiteRoof: false },
  ];

  // =========================================================================
  // 5. North_Facade_Block_Stepped (X: -27.2..+27.2, Z: -36.4..-15.4)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "c80_north_walls");
    const poolStone = createPrimPool(grp, matCanteraConc, "c80_north_trim");
    const poolTerra = createPrimPool(grp, matTerracotta, "c80_north_terra");
    const poolIron = createPrimPool(grp, matIron, "c80_north_iron");
    const poolGlass = createPrimPool(grp, matGlass, "c80_north_glass");
    const poolPlant = createPrimPool(grp, matBotanical, "c80_north_plants");
    const poolGlow = createPrimPool(grp, matWarmOled, "c80_north_coves");
    const fh = createFacadeHelper(poolWall, poolStone, poolTerra, poolIron, poolGlass, poolPlant, poolGlow);

    for (const vol of northVolumes) {
      fh.addBuildingShell(vol, -36.4, -15.4, false);
      const w = vol.x1 - vol.x0;
      const bays = Math.max(2, Math.floor(w / 4.2));
      for (let b = 0; b < bays; b++) {
        const bx = vol.x0 + ((b + 0.5) / bays) * w;
        const isPorton = Math.abs(bx - (-19.5)) < 2.2 || Math.abs(bx - 19.5) < 2.2;
        fh.addShopfrontOrPorton(bx, -15.4, 0, 1, isPorton, isPorton ? 3.5 : 2.8);
        fh.addShopfrontOrPorton(bx, -36.4, 0, -1, false, 2.5);
        for (let f = 1; f < vol.floors; f++) {
          const fy = 0.16 + f * (vol.h / vol.floors);
          if ((b + f) % 2 === 0) {
            fh.addBalcony(bx, fy, -15.4, 0, 1, 2.45);
          } else {
            fh.addRecessedWindow(bx, fy + 1.55, -15.4, 1.85, 1.65, 0, 1);
          }
          fh.addRecessedWindow(bx, fy + 1.55, -36.4, 1.75, 1.55, 0, -1);
        }
      }
    }

    // Ground-floor colonial/contemporary arcade along mid-east volume facing Av. Guadalupe
    poolStone.get(2400).addArcadeRow(7.6, 0.16, -14.7, 3, 4.4, 4.0, 1.35, 0.52, colCantera, { groundY: 0.16, segs: 12 });

    // Vertical terracotta/parota brise-soleil fins on the 5-story tower (X: -14.4..0.6)
    const mbFin = poolTerra.get(1600);
    for (let fx = -13.6; fx <= -0.2; fx += 0.90) {
      mbFin.addBox(fx, 9.8, -15.16, 0.10, 12.2, 0.34, colParota, { groundY: 3.6 });
    }

    // Side end walls windows/balconies (-X = -27.2, +X = +27.2)
    for (const z of [-32.0, -25.9, -19.8]) {
      fh.addShopfrontOrPorton(-27.2, z, -1, 0, false, 2.6);
      fh.addShopfrontOrPorton(27.2, z, 1, 0, false, 2.6);
      for (let f = 1; f < 3; f++) fh.addBalcony(-27.2, 0.16 + f * 3.4, z, -1, 0, 2.2);
      fh.addRecessedWindow(27.2, 5.2, z, 1.9, 1.7, 1, 0);
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (X: -27.2..+27.2, Z: +15.4..+34.5; +Z portal cleanly open!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "c80_south_walls");
    const poolStone = createPrimPool(grp, matCanteraConc, "c80_south_trim");
    const poolTerra = createPrimPool(grp, matTerracotta, "c80_south_terra");
    const poolIron = createPrimPool(grp, matIron, "c80_south_iron");
    const poolGlass = createPrimPool(grp, matGlass, "c80_south_glass");
    const poolPlant = createPrimPool(grp, matBotanical, "c80_south_plants");
    const poolGlow = createPrimPool(grp, matWarmOled, "c80_south_coves");
    const fh = createFacadeHelper(poolWall, poolStone, poolTerra, poolIron, poolGlass, poolPlant, poolGlow);

    for (const vol of southVolumes) {
      fh.addBuildingShell(vol, 15.4, 34.5, Boolean(vol.portal));
      const w = vol.x1 - vol.x0;
      const bays = Math.max(2, Math.floor(w / 4.2));
      for (let b = 0; b < bays; b++) {
        const bx = vol.x0 + ((b + 0.5) / bays) * w;
        const isFrontPorton = Math.abs(bx - (-20.5)) < 2.2 || Math.abs(bx - 20.5) < 2.2;
        // +Z frontage bays (strictly keep clear of entrance_main X in [-3.4, +3.4]!)
        if (!(vol.portal && Math.abs(bx) < 3.4)) {
          fh.addShopfrontOrPorton(bx, 34.5, 0, 1, isFrontPorton, isFrontPorton ? 3.5 : 2.8);
        }
        // -Z boulevard-facing bays
        const isMidPorton = Math.abs(bx - (-20.5)) < 2.2 || Math.abs(bx - 20.5) < 2.2;
        fh.addShopfrontOrPorton(bx, 15.4, 0, -1, isMidPorton, isMidPorton ? 3.5 : 2.8);

        for (let f = 1; f < vol.floors; f++) {
          const fy = 0.16 + f * (vol.h / vol.floors);
          // Skip balconies directly obstructing entrance_main marquee on level 1 (Y < 5.0)
          if (!(vol.portal && Math.abs(bx) < 2.8 && fy < 5.0)) {
            if ((b + f) % 2 === 1) {
              fh.addBalcony(bx, fy, 34.5, 0, 1, 2.5);
            } else {
              fh.addRecessedWindow(bx, fy + 1.55, 34.5, 1.9, 1.68, 0, 1);
            }
          }
          if ((b + f) % 2 === 0) {
            fh.addBalcony(bx, fy, 15.4, 0, -1, 2.5);
          } else {
            fh.addRecessedWindow(bx, fy + 1.55, 15.4, 1.9, 1.68, 0, -1);
          }
        }
      }
    }

    // Colonnaded arcade along central flagship -Z face overlooking Av. Guadalupe
    poolStone.get(2400).addArcadeRow(0.0, 0.16, 14.7, 4, 3.8, 4.1, 1.35, 0.50, colCantera, { groundY: 0.16, segs: 12 });

    // Vertical jade & bronze architectural brise-soleil fins flanking central flagship upper stories
    const mbFin = poolTerra.get(1600);
    for (let fx = -7.4; fx <= 7.4; fx += 0.92) {
      if (Math.abs(fx) < 2.3) continue;
      mbFin.addBox(fx, 10.6, 34.74, 0.10, 10.6, 0.32, colParota, { groundY: 5.2 });
    }

    // Side end walls (-X = -27.2, +X = +27.2)
    for (const z of [19.4, 24.9, 30.4]) {
      fh.addShopfrontOrPorton(-27.2, z, -1, 0, false, 2.5);
      fh.addShopfrontOrPorton(27.2, z, 1, 0, false, 2.5);
      fh.addRecessedWindow(-27.2, 5.2, z, 1.85, 1.7, -1, 0);
      for (let f = 1; f < 3; f++) fh.addBalcony(27.2, 0.16 + f * 3.45, z, 1, 0, 2.2);
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal at localX = 0.0, localZ = +34.50, side = "+Z"!)
  //    Clear opening: X in [-1.80, +1.80] (3.60m), Y in [0.16, 4.00] (3.84m)
  //    Hollow walkable foyer: X in [-5.4, +5.4], Z in [+28.1, +34.5] (6.40m deep)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCanteraConc, "c80_portal_stone");
    const poolWood = createPrimPool(grp, matTerracotta, "c80_portal_parota");
    const poolIron = createPrimPool(grp, matIron, "c80_portal_bronze_iron");
    const poolGlass = createPrimPool(grp, matGlass, "c80_portal_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "c80_portal_lighting");

    const fz = 34.5;
    const mbS = poolStone.get(2500);
    const mbW = poolWood.get(1600);
    const mbI = poolIron.get(1600);
    const mbG = poolGlass.get(600);
    const mbO = poolGlow.get(1600);

    // Fluted cantera jamb pilasters flanking open doorway (clear gap 3.60m!)
    for (const sx of [-1, 1]) {
      mbS.addCylinder(sx * 2.12, 0.16, fz + 0.28, 0.28, 0.25, 3.88, 20, colCantera, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        groundY: 0.16,
      });
      mbS.addBox(sx * 1.90, 2.08, fz - 0.10, 0.20, 3.84, 0.62, colCream, { groundY: 0.16 });
      // Swung-open pivot doors parked parallel to interior jambs
      mbG.addBox(sx * 1.66, 2.00, fz - 0.85, 0.05, 3.64, 1.48, colAmber, { groundY: 0.16 });
      mbI.addBox(sx * 1.66, 2.00, fz - 1.56, 0.08, 3.68, 0.08, colBronze, { groundY: 0.16 });
      mbI.addCylinder(sx * 1.56, 1.15, fz - 1.32, 0.02, 0.02, 1.45, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered jade-and-parota entrance marquee strictly ABOVE Y = 4.04m
    mbI.addBox(0.0, 4.22, fz + 0.95, 5.8, 0.32, 2.35, colJade, { groundY: 4.0 });
    mbW.addBox(0.0, 4.44, fz + 0.95, 5.95, 0.12, 2.48, colParota, { groundY: 4.2 });
    for (let s = -11; s <= 11; s++) {
      mbW.addBox(s * 0.24, 4.05, fz + 0.95, 0.09, 0.05, 2.15, colTerracotta, { groundY: 4.0 });
    }
    mbI.addBox(0.0, 4.74, fz + 2.08, 4.2, 0.38, 0.12, colIronDark, { groundY: 4.5 });
    mbO.addBox(0.0, 4.74, fz + 2.15, 3.9, 0.22, 0.03, colOrange, { groundY: 4.5, aoStrength: 0.02 });

    // Hollow 6.40m-deep vestibule interior (X: -5.4..+5.4, Z: +28.1..+34.5)
    addParametricPatch(
      poolStone,
      16,
      12,
      (u, v) => [-5.4 + u * 10.8, 0.162, 34.5 - v * 6.4],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 6)) % 2 === 0 ? colCream : colCantera),
      { groundY: 0.16, uvScaleU: 5.4, uvScaleV: 3.2 }
    );
    // Acoustic ribbed parota ceiling at Y = 4.18..4.34m
    addParametricPatch(
      poolWood,
      18,
      8,
      (u, v) => [-5.4 + u * 10.8, 4.18 + 0.14 * Math.sin(u * Math.PI * 8), 28.1 + v * 6.4],
      colParota,
      { groundY: 4.0, uvScaleU: 5, uvScaleV: 3 }
    );
    // Interior side & rear walls
    mbS.addBox(-5.30, 2.18, 31.3, 0.20, 4.04, 6.4, colCream, { groundY: 0.16 });
    mbS.addBox(5.30, 2.18, 31.3, 0.20, 4.04, 6.4, colCream, { groundY: 0.16 });
    mbW.addBox(0.0, 2.18, 28.2, 10.8, 4.04, 0.20, colParota, { groundY: 0.16 });

    // Concierge desk on West (X=-3.6) & lounge bench on East (X=+3.6) — central walkway unobstructed
    mbS.addCylinder(-3.6, 0.16, 31.0, 0.96, 0.96, 1.04, 16, colCantera, { flutes: 10, fluteDepth: 0.06, groundY: 0.16 });
    mbW.addCylinder(-3.6, 1.20, 31.0, 1.08, 1.08, 0.08, 16, colParota, { groundY: 1.1 });
    mbW.addBox(3.7, 0.42, 31.2, 0.88, 0.48, 2.8, colTerracotta, { groundY: 0.16 });
    mbS.addCylinder(2.6, 0.16, 31.2, 0.52, 0.48, 0.38, 12, colCantera, { groundY: 0.16 });

    // Rear twin brushed-bronze elevator portals + warm cove light strip
    for (const ex of [-1.4, 1.4]) {
      mbI.addBox(ex, 1.56, 28.34, 1.42, 2.74, 0.10, colBronze, { groundY: 0.16 });
      mbI.addBox(ex, 1.54, 28.40, 1.14, 2.58, 0.05, colIronDark, { groundY: 0.16 });
    }
    mbO.addBox(0.0, 3.30, 28.36, 4.8, 0.07, 0.05, colAmber, { groundY: 3.1, aoStrength: 0.03 });

    // Twin concentric OLED ring chandeliers suspended inside vestibule
    for (const cz of [29.8, 32.5]) {
      mbI.addCylinder(0.0, 3.45, cz, 0.024, 0.024, 0.72, 6, colBronze, { groundY: 3.4 });
      mbO.addRing(0.0, 3.38, cz, 0.68, 0.78, 0.06, 20, colAmber, { groundY: 3.3, aoStrength: 0.02 });
      mbO.addRing(0.0, 3.18, cz, 0.34, 0.42, 0.05, 16, colOrange, { groundY: 3.1, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (8 roofs: parapets, skylights, solar heaters, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerracotta, "c80_azotea_decks");
    const poolPar = createPrimPool(grp, matStucco, "c80_azotea_parapets");
    const poolStone = createPrimPool(grp, matCanteraConc, "c80_azotea_copings");
    const poolIron = createPrimPool(grp, matIron, "c80_azotea_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matGlass, "c80_azotea_skylights");
    const poolGlow = createPrimPool(grp, matWarmOled, "c80_azotea_solar_copper");

    const allRoofs = [
      ...northVolumes.map((v) => ({ ...v, zMin: -36.4, zMax: -15.4 })),
      ...southVolumes.map((v) => ({ ...v, zMin: 15.4, zMax: 34.5 })),
    ];

    for (let i = 0; i < allRoofs.length; i++) {
      const rv = allRoofs[i];
      const w = rv.x1 - rv.x0;
      const d = rv.zMax - rv.zMin;
      const cx = (rv.x0 + rv.x1) * 0.5;
      const cz = (rv.zMin + rv.zMax) * 0.5;
      const ry = 0.16 + rv.h;
      const ph = 0.92;

      const mbP = poolPar.get(600);
      const mbS = poolStone.get(600);
      const mbI = poolIron.get(1600);
      const mbT = poolDeck.get(1800);
      const mbG = poolGlass.get(300);
      const mbO = poolGlow.get(600);

      // Elastomeric white or terracotta waterproofed deck slab
      mbT.addBox(cx, ry + 0.04, cz, w - 0.5, 0.08, d - 0.5, rv.whiteRoof ? colElastWhite : colTerracotta, { groundY: ry });

      // Stepped perimeter parapet walls & beveled coping stones
      mbP.addBox(cx, ry + ph * 0.5, rv.zMax - 0.16, w, ph, 0.28, rv.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, rv.zMin + 0.16, w, ph, 0.28, rv.col, { groundY: ry });
      mbP.addBox(rv.x0 + 0.16, ry + ph * 0.5, cz, 0.28, ph, d, rv.col, { groundY: ry });
      mbP.addBox(rv.x1 - 0.16, ry + ph * 0.5, cz, 0.28, ph, d, rv.col, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, rv.zMax - 0.16, w + 0.08, 0.08, 0.36, colCantera, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, rv.zMin + 0.16, w + 0.08, 0.08, 0.36, colCantera, { groundY: ry });

      // Pitched terracotta barrel-tile accent eave roofs on 2- and 3-story blocks
      if (rv.floors <= 3 && w >= 10) {
        mbT.addPitchedTileRoof(cx - w * 0.22, ry + 0.08, cz + d * 0.26, w * 0.44, 0.72, 4.4, colTerraDark, {
          tilePitch: 0.48,
          maxCourses: 10,
          overhang: 0.25,
          ridgeAlong: "x",
          groundY: ry,
        });
      }

      // Framed pyramidal skylight
      mbS.addBox(cx, ry + 0.20, cz, 2.6, 0.34, 2.6, colCantera, { groundY: ry });
      mbG.addLathe(cx, ry + 0.36, cz, [[1.55, 0], [0.95, 0.38], [0.0, 0.72]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.35,
      });

      // Solar thermal water heater (warm bronze tank + evacuated collector tubes)
      const sx = cx + w * 0.24;
      const sz = cz - d * 0.24;
      mbI.addBox(sx - 0.72, ry + 0.56, sz, 0.08, 1.05, 0.08, colIronDark, { groundY: ry });
      mbI.addBox(sx + 0.72, ry + 0.56, sz, 0.08, 1.05, 0.08, colIronDark, { groundY: ry });
      mbI.addTube([[sx - 0.86, ry + 1.15, sz], [sx + 0.86, ry + 1.15, sz]], 0.24, 12, colElastWhite, { groundY: ry + 0.9 });
      mbO.addBox(sx, ry + 0.74, sz + 0.62, 1.65, 0.08, 1.35, colBronze, { groundY: ry + 0.5 });

      // Tinaco water tank on masonry plinth
      const tx = cx - w * 0.26;
      const tz = cz - d * 0.22;
      mbS.addBox(tx, ry + 0.30, tz, 1.32, 0.52, 1.32, colCurbGrey, { groundY: ry });
      mbI.addLathe(tx, ry + 0.56, tz, [[0.50, 0], [0.54, 0.38], [0.50, 0.72], [0.54, 0.98], [0.22, 1.18], [0.0, 1.24]], 12, colIronDark, { groundY: ry + 0.5 });

      // Screened HVAC unit enclosure with circular fan shroud
      const hx = cx + (i % 2 === 0 ? -w * 0.16 : w * 0.16);
      const hz = cz + d * 0.22;
      mbP.addBox(hx, ry + 0.54, hz, 2.2, 0.96, 1.5, colCream, { groundY: ry });
      mbI.addRing(hx - 0.45, ry + 1.03, hz, 0.22, 0.38, 0.06, 12, colIronDark, { groundY: ry + 1.0 });
      mbI.addRing(hx + 0.45, ry + 1.03, hz, 0.22, 0.38, 0.06, 12, colIronDark, { groundY: ry + 1.0 });
      // Louvered roof access stair penthouse on 4- and 5-story buildings (stays <= 17.9m!)
      if (rv.floors >= 4) {
        const px = cx - w * 0.14;
        const pz = cz - d * 0.05;
        mbP.addBox(px, ry + 0.88, pz, 2.8, 1.65, 3.0, rv.col, { groundY: ry });
        mbS.addBox(px, ry + 1.72, pz, 3.0, 0.12, 3.2, colCantera, { groundY: ry + 1.5 });
      }
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Lamps, jade gantry sign, bollards, benches, transit shelter, bike racks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIron, "c80_lamps_bollards_gantry");
    const poolSign = createPrimPool(grp, matStucco, "c80_jade_sign_plates");
    const poolWood = createPrimPool(grp, matTerracotta, "c80_benches_shelter");
    const poolGlow = createPrimPool(grp, matWarmOled, "c80_warm_luminaires");
    const poolGlass = createPrimPool(grp, matGlass, "c80_shelter_glass");

    const mbI = poolIron.get(8000);
    const mbSg = poolSign.get(2000);
    const mbW = poolWood.get(2500);
    const mbG = poolGlow.get(3500);
    const mbGl = poolGlass.get(800);

    // Double-arm boulevard streetlamps on central camellon (Z = 0.0)
    for (const lx of [-18.2, -9.4, 9.4, 18.2]) {
      mbI.addLathe(lx, 0.185, 0.0, [[0.22, 0], [0.18, 0.40], [0.11, 0.80], [0.08, 6.2]], 10, colIronDark, { groundY: 0.18 });
      for (const sz of [-1, 1]) {
        mbI.addTube([[lx, 6.22, 0.0], [lx, 6.65, sz * 0.9], [lx, 6.48, sz * 1.9]], 0.036, 6, colIronDark, { groundY: 6.1 });
        mbI.addBox(lx, 6.46, sz * 2.02, 0.46, 0.10, 0.62, colBasalt, { groundY: 6.3 });
        mbG.addBox(lx, 6.39, sz * 2.02, 0.36, 0.04, 0.48, colAmber, { groundY: 6.2, aoStrength: 0.02 });
      }
    }

    // Single-arm pedestrian streetlamps along outer sidewalks (clear of entrance_main!)
    const sideLamps = [
      [-26.5, 38.6, 1], [-14.0, 38.6, 1], [-6.2, 38.6, 1], [6.2, 38.6, 1], [14.0, 38.6, 1], [26.5, 38.6, 1],
      [-17.2, 11.4, -1], [-3.8, 11.4, -1], [6.5, 11.4, -1], [17.2, 11.4, -1],
      [-16.2, -11.4, 1], [-6.2, -11.4, 1], [6.2, -11.4, 1], [16.2, -11.4, 1],
    ];
    for (const [lx, lz, sz] of sideLamps) {
      mbI.addLathe(lx, 0.16, lz, [[0.18, 0], [0.15, 0.32], [0.085, 0.6], [0.068, 4.4]], 8, colIronDark, { groundY: 0.16 });
      mbI.addTube([[lx, 4.42, lz], [lx, 4.82, lz + sz * 0.55], [lx, 4.70, lz + sz * 1.15]], 0.028, 6, colBronze, { groundY: 4.3 });
      mbG.addLathe(lx, 4.36, lz + sz * 1.15, [[0.0, 0], [0.15, 0.12], [0.19, 0.24], [0.09, 0.34], [0.0, 0.36]], 10, colAmber, { groundY: 4.3, aoStrength: 0.02 });
    }

    // Cantilevered green Guadalajara arterial gantry sign on southway (Av. Guadalupe / Av. Patria)
    mbI.addCylinder(-27.8, 0.16, 11.4, 0.24, 0.20, 6.4, 12, colBasalt, { groundY: 0.16 });
    mbI.addTube([[-27.8, 5.8, 11.4], [-27.8, 6.0, 6.2]], 0.11, 8, colBasalt, { groundY: 5.7 });
    mbI.addTube([[-27.8, 6.4, 11.4], [-27.8, 6.0, 6.2]], 0.075, 6, colBasalt, { groundY: 5.9 });
    mbSg.addBox(-27.8, 5.95, 7.6, 0.14, 1.45, 3.8, colJade, { groundY: 5.2 });
    mbSg.addBox(-27.88, 5.95, 7.6, 0.04, 1.30, 3.62, colElastWhite, { groundY: 5.2 });
    mbSg.addBox(-27.91, 5.95, 7.6, 0.04, 1.18, 3.48, colJade, { groundY: 5.2 });
    mbSg.addBox(-27.94, 6.18, 7.6, 0.03, 0.16, 2.2, colElastWhite, { groundY: 5.8 });
    mbSg.addBox(-27.94, 5.78, 7.6, 0.03, 0.14, 1.6, colElastWhite, { groundY: 5.5 });
    mbG.addBox(-28.0, 6.72, 7.6, 0.12, 0.05, 3.2, colAmber, { groundY: 6.5, aoStrength: 0.02 });

    // Corner street-name blade posts ("Av. Guadalupe" & cross street)
    for (const [sx, sz] of [[28.4, 38.4], [-28.4, 38.4], [28.4, 11.5], [-28.4, -11.5]]) {
      mbI.addCylinder(sx, 0.16, sz, 0.055, 0.05, 3.1, 8, colIronDark, { groundY: 0.16 });
      mbSg.addBox(sx + 0.36, 2.95, sz, 0.72, 0.22, 0.04, colJade, { groundY: 2.8 });
      mbSg.addBox(sx, 2.70, sz + 0.36, 0.04, 0.22, 0.72, colJade, { groundY: 2.6 });
    }

    // Jade-banded cast-iron pedestrian bollards protecting crosswalks & entrance_main plaza
    const bollards = [
      [-4.6, 38.4], [-3.2, 38.4], [3.2, 38.4], [4.6, 38.4],
      [-27.4, 38.4], [27.4, 38.4], [-27.4, 11.5], [27.4, 11.5],
      [-27.4, -11.5], [27.4, -11.5], [-1.8, 11.5], [1.8, 11.5], [-1.8, -11.5], [1.8, -11.5],
    ];
    for (const [bx, bz] of bollards) {
      mbI.addLathe(bx, 0.16, bz, [[0.10, 0], [0.09, 0.15], [0.075, 0.78], [0.088, 0.85], [0.0, 0.90]], 10, colIronDark, { groundY: 0.16 });
      mbSg.addCylinder(bx, 0.62, bz, 0.079, 0.079, 0.08, 10, colJadeLight, { groundY: 0.6 });
      mbG.addCylinder(bx, 0.72, bz, 0.078, 0.078, 0.04, 10, colAmber, { groundY: 0.7, aoStrength: 0.02 });
    }

    // Transit bus-stop shelter on South Av. Guadalupe curb (X = -8.0, Z = +12.3)
    const bsX = -8.0;
    const bsZ = 12.2;
    for (const ox of [-2.2, 0.0, 2.2]) {
      mbI.addBox(bsX + ox, 1.38, bsZ + 0.65, 0.11, 2.44, 0.11, colIronDark, { groundY: 0.16 });
    }
    mbGl.addBox(bsX, 1.40, bsZ + 0.65, 4.3, 2.1, 0.05, colAmber, { groundY: 0.25 });
    mbI.addBox(bsX, 2.66, bsZ + 0.15, 5.2, 0.14, 1.85, colJade, { groundY: 2.5 });
    mbW.addBox(bsX, 2.74, bsZ + 0.15, 5.0, 0.06, 1.72, colParota, { groundY: 2.6 });
    mbG.addBox(bsX, 2.57, bsZ + 0.15, 4.2, 0.04, 0.14, colAmber, { groundY: 2.5, aoStrength: 0.02 });
    mbW.addBox(bsX, 0.56, bsZ + 0.28, 3.0, 0.08, 0.48, colTerracotta, { groundY: 0.16 });

    // Timber-slatted benches, waste bins & bicycle U-racks
    for (const [bx, bz] of [[-17.2, 35.8], [17.2, 35.8], [9.5, 13.6], [-18.2, -13.6], [17.2, -13.6]]) {
      mbW.addBox(bx, 0.52, bz, 2.1, 0.08, 0.54, colParota, { groundY: 0.16 });
      mbW.addBox(bx, 0.84, bz - 0.22, 2.1, 0.36, 0.07, colParota, { groundY: 0.5 });
      for (const lx of [-0.88, 0.88]) {
        mbI.addBox(bx + lx, 0.34, bz, 0.09, 0.36, 0.52, colIronDark, { groundY: 0.16 });
      }
      mbI.addCylinder(bx + 1.45, 0.16, bz, 0.20, 0.22, 0.78, 10, colBasalt, { groundY: 0.16 });
      mbSg.addRing(bx + 1.45, 0.76, bz, 0.16, 0.23, 0.08, 10, colJade, { groundY: 0.7 });
    }
    // Bicycle U-rack cluster on frontage promenade
    for (let r = 0; r < 4; r++) {
      const rx = 8.4 + r * 0.85;
      mbI.addTube([[rx, 0.16, 35.8], [rx, 0.86, 35.8], [rx, 0.86, 36.45], [rx, 0.16, 36.45]], 0.025, 6, colIronDark, { groundY: 0.16 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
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
        localZ: 34.5,
        widthM: 3.6,
        heightM: 3.84,
        hollowDepthM: 6.4,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC80();
