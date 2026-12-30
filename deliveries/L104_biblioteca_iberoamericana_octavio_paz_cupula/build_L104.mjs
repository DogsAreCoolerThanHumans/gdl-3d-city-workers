#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L104
 * Biblioteca Iberoamericana Octavio Paz Cupula (Plaza Universidad, Centro Historico, Guadalajara)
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
const SHARD_ID = "L104";
const BUILDER_NAME = "build_L104.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Plaza Universidad";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? []);
  const entry = items.find((s) => s && s.id === id);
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 4.2));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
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
    for (let iu = 0; iu < nu; iu++) {
      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      const pA = gridPts[iv * stride + iu];
      const pB = gridPts[iv * stride + iu + 1];
      const pC = gridPts[(iv + 1) * stride + iu + 1];
      const pD = gridPts[(iv + 1) * stride + iu];
      const area1 = Math.hypot(...cross3(pB[0] - pA[0], pB[1] - pA[1], pB[2] - pA[2], pC[0] - pA[0], pC[1] - pA[1], pC[2] - pA[2]));
      const area2 = Math.hypot(...cross3(pC[0] - pA[0], pC[1] - pA[1], pC[2] - pA[2], pD[0] - pA[0], pD[1] - pA[1], pD[2] - pA[2]));
      if (area1 > 1e-7 && area2 > 1e-7) {
        if (!flip) {
          mb.addQuad(a, b, c, d);
        } else {
          mb.addQuad(a, d, c, b);
        }
      } else if (area1 > 1e-7) {
        if (!flip) mb.addTriangle(a, b, c);
        else mb.addTriangle(a, c, b);
      } else if (area2 > 1e-7) {
        if (!flip) mb.addTriangle(a, c, d);
        else mb.addTriangle(a, d, c);
      }
    }
  }
}

function addBalustrade(pool, x0, y0, z0, length, height, yaw, colStone, colTrim, opts = {}) {
  const mb = pool.get(400);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    x0 + lx * c + lz * s,
    y0 + ly,
    z0 - lx * s + lz * c,
  ];
  // Bottom plinth & top coping rail
  mb.addBox(x0, y0 + 0.11, z0, length, 0.22, 0.34, shadeColor(colStone, 0.92), { yaw, ...opts });
  const railPos = xform(0, height - 0.10, 0);
  mb.addBox(railPos[0], railPos[1], railPos[2], length + 0.08, 0.20, 0.40, colTrim, { yaw, ...opts });

  // Turned balusters
  const count = Math.max(2, Math.floor(length / 0.46));
  const step = length / count;
  const prof = [
    [0.095, 0.0],
    [0.085, 0.10],
    [0.055, 0.20],
    [0.105, 0.36],
    [0.090, 0.48],
    [0.052, 0.62],
    [0.082, height - 0.42],
  ];
  for (let i = 0; i < count; i++) {
    const lx = -length * 0.5 + (i + 0.5) * step;
    const p = xform(lx, 0.22, 0);
    pool.get(160).addLathe(p[0], p[1], p[2], prof, 8, colStone, opts);
  }
}

function addUrnFinial(pool, cx, y0, cz, scale, colStone, colAccent) {
  const prof = [
    [0.32 * scale, 0.0],
    [0.32 * scale, 0.18 * scale],
    [0.24 * scale, 0.28 * scale],
    [0.14 * scale, 0.48 * scale],
    [0.30 * scale, 0.78 * scale],
    [0.34 * scale, 1.05 * scale],
    [0.26 * scale, 1.28 * scale],
    [0.16 * scale, 1.42 * scale],
    [0.20 * scale, 1.54 * scale],
    [0.10 * scale, 1.72 * scale],
    [0.0, 1.98 * scale],
  ];
  pool.get(260).addLathe(cx, y0, cz, prof, 12, colStone, { aoStrength: 0.28 });
  pool.get(100).addSphere(cx, y0 + 2.02 * scale, cz, 0.12 * scale, 0.15 * scale, 0.12 * scale, 6, 8, colAccent, { aoStrength: 0.18 });
}

function addWroughtBalcony(poolStone, poolIron, cx, y0, cz, width, depth, yaw, colStone, colIron) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * c + lz * s,
    y0 + ly,
    cz - lx * s + lz * c,
  ];
  const mbS = poolStone.get(240);
  mbS.addBox(cx, y0 - 0.10, cz, width + 0.2, 0.20, depth, colStone, { yaw });
  // Carved corbel brackets
  for (const bx of [-width * 0.38, 0, width * 0.38]) {
    const bp = xform(bx, -0.34, -depth * 0.12);
    mbS.addBox(bp[0], bp[1], bp[2], 0.20, 0.36, depth * 0.74, shadeColor(colStone, 0.90), { yaw });
  }
  const mbI = poolIron.get(520);
  const railH = 0.96;
  const fz = depth * 0.44;
  // Front top and bottom rails
  const fTop = xform(0, railH, fz);
  const fBot = xform(0, 0.12, fz);
  mbI.addBox(fTop[0], fTop[1], fTop[2], width, 0.055, 0.055, colIron, { yaw });
  mbI.addBox(fBot[0], fBot[1], fBot[2], width, 0.045, 0.045, colIron, { yaw });
  // Side rails
  for (const side of [-1, 1]) {
    const sTop = xform(side * width * 0.5, railH, 0);
    const sBot = xform(side * width * 0.5, 0.12, 0);
    mbI.addBox(sTop[0], sTop[1], sTop[2], 0.055, 0.055, depth, colIron, { yaw });
    mbI.addBox(sBot[0], sBot[1], sBot[2], 0.045, 0.045, depth, colIron, { yaw });
    // Corner posts
    const cp = xform(side * width * 0.5, railH * 0.52, fz);
    mbI.addBox(cp[0], cp[1], cp[2], 0.065, railH, 0.065, colIron, { yaw });
  }
  // Vertical pickets
  const nBars = Math.max(4, Math.floor(width / 0.18));
  for (let i = 1; i < nBars; i++) {
    const lx = -width * 0.5 + (i / nBars) * width;
    const p = xform(lx, railH * 0.54, fz);
    mbI.addBox(p[0], p[1], p[2], 0.032, railH - 0.12, 0.032, colIron, { yaw });
  }
}

function addClassicalLamp(poolIron, poolGlass, poolOled, cx, y0, cz, colIron, colBrass, colAmber) {
  const mbI = poolIron.get(340);
  // Flared octagonal base pedestal
  const baseProf = [
    [0.24, 0.0],
    [0.24, 0.14],
    [0.19, 0.24],
    [0.18, 0.68],
    [0.13, 0.80],
    [0.09, 1.05],
    [0.062, 3.25],
    [0.11, 3.38],
    [0.065, 3.55],
  ];
  mbI.addLathe(cx, y0, cz, baseProf, 10, colIron, { aoStrength: 0.30 });
  // Decorative cross arm & finial cap
  mbI.addBox(cx, y0 + 3.45, cz, 0.52, 0.05, 0.05, colBrass);
  mbI.addCylinder(cx, y0 + 3.55, cz, 0.16, 0.08, 0.14, 8, colIron);
  // Warm lantern globe
  poolGlass.get(180).addSphere(cx, y0 + 3.88, cz, 0.22, 0.26, 0.22, 8, 12, shadeColor(colAmber, 0.92), { aoStrength: 0.05 });
  poolOled.get(140).addSphere(cx, y0 + 3.88, cz, 0.14, 0.18, 0.14, 6, 10, colAmber, { aoStrength: 0.0 });
  // Lantern hood & tip finial
  mbI.addCylinder(cx, y0 + 4.10, cz, 0.26, 0.04, 0.20, 8, colIron);
  mbI.addSphere(cx, y0 + 4.33, cz, 0.045, 0.065, 0.045, 6, 8, colBrass);
}

function addPlazaBench(poolStone, poolWood, poolIron, cx, y0, cz, yaw, colStone, colWood, colIron) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * c + lz * s,
    y0 + ly,
    cz - lx * s + lz * c,
  ];
  const mbS = poolStone.get(140);
  const mbW = poolWood.get(160);
  const mbI = poolIron.get(140);
  // Two carved stone / iron end legs
  for (const lx of [-0.95, 0.95]) {
    const leg = xform(lx, 0.22, 0);
    mbS.addBox(leg[0], leg[1], leg[2], 0.18, 0.44, 0.56, shadeColor(colStone, 0.94), { yaw });
    const arm = xform(lx, 0.58, 0);
    mbI.addBox(arm[0], arm[1], arm[2], 0.06, 0.28, 0.52, colIron, { yaw });
  }
  // Timber seat slats
  for (let i = 0; i < 4; i++) {
    const lz = -0.18 + i * 0.12;
    const p = xform(0, 0.46, lz);
    mbW.addBox(p[0], p[1], p[2], 2.15, 0.05, 0.09, shadeColor(colWood, 0.92 + (i % 2) * 0.08), { yaw });
  }
  // Backrest slats
  for (let i = 0; i < 2; i++) {
    const ly = 0.68 + i * 0.16;
    const p = xform(0, ly, -0.24);
    mbW.addBox(p[0], p[1], p[2], 2.15, 0.11, 0.045, shadeColor(colWood, 0.96 + i * 0.04), { yaw });
  }
}

function buildL104() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L104_Biblioteca_Iberoamericana_Octavio_Paz_Cupula");

  // Warm Zero-Blue Guadalajara Colonial / Baroque PBR Materials
  const matCanteraLight = scene.addMaterial("Cantera_Dorada_Clara", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matCanteraWarm = scene.addMaterial("Cantera_Ocre_Talla", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Cupula", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matIronBrass = scene.addMaterial("Herreria_Forjada_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matTimber = scene.addMaterial("Madera_Parota_Porton", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.54,
  });
  const matAmberGlass = scene.addMaterial("Cristal_Ambar_Vitral", {
    baseColorFactor: [0.46, 0.34, 0.20, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Plaza_Universidad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_OLED", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.58, 0.16],
    doubleSided: true,
  });

  // Palette derived verbatim from WORK_QUEUE.json (strictly Zero-Blue)
  const colCream = hexToLinear("#DFC5A2");
  const colOchre = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDarkStone = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  // Supporting warm heritage tones
  const colSidewalk = hexToLinear("#CFC3B2");
  const colPavingDark = hexToLinear("#7E7164");
  const colPavingLight = hexToLinear("#E7D8C3");
  const colTactile = hexToLinear("#D8914E");
  const colRoofAzotea = hexToLinear("#9D5A40");
  const colWood = hexToLinear("#633E24");
  const colBrass = hexToLinear("#A87946");
  const colFoliageAlt = hexToLinear("#3E7B57");
  const colTrunk = hexToLinear("#4D3423");

  // Exact Spatial Coordinate System (1 unit = 1m, +X East, +Y Up, +Z South -> Plaza Universidad)
  //   Parcel: X in [-19.0, +19.0] (38.0m), Z in [-21.0, +21.0] (42.0m), minY = 0.0000m
  //   0.16m raised banqueta/plaza apron: full perimeter with beveled curbs & yellow tactile ramps
  //   Main Library Building: X in [-13.6, +13.6] (27.2m), Z in [-15.5, +12.5] (28.0m)
  //   Front +Z facade wall plane: STRICTLY Z = +12.50m
  //   Main portal (entrance_main): X in [-2.0, +2.0] (4.0m >= 2.8m), Y in [0.32, 4.92] (4.6m >= 3.4m),
  //     hollow walkable vestibule depth = 6.0m (Z = +12.50m -> +6.50m, >= 4.8m)!
  //   Signature octagonal Cupula centered at (0, Y, -1.5), soaring cleanly to Y = 23.8m!

  const BLDG_W = 27.2;
  const BLDG_HX = BLDG_W * 0.5; // 13.6
  const FRONT_Z = 12.5;
  const BACK_Z = -15.5;
  const BLDG_D = FRONT_Z - BACK_Z; // 28.0
  const BLDG_CZ = (FRONT_Z + BACK_Z) * 0.5; // -1.5
  const WALL_BASE_Y = 0.32;
  const EAVE_Y = 11.4;
  const CUPOLA_CZ = -1.5;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (Y = 0.0000m base, 0.16m raised banqueta & steps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolStone = createPrimPool(grp, matCanteraLight, "plaza_stone");
    const poolTrim = createPrimPool(grp, matCanteraWarm, "plaza_trim");
    const poolIron = createPrimPool(grp, matIronBrass, "plaza_grates");

    // Outer ground base slab resting cleanly at Y = 0.0000m
    poolStone.get(64).addBox(0, 0.08, 0, 38.0, 0.16, 42.0, colDarkStone, { groundY: 0.0 });

    // Raised 0.16m Plaza Universidad banqueta deck (inset slightly for crisp beveled curb edges)
    addParametricPatch(
      poolStone,
      38,
      42,
      (u, v) => {
        const x = -18.7 + u * 37.4;
        const z = -20.7 + v * 41.4;
        const jitter = 0.004 * Math.sin(u * Math.PI * 19) * Math.sin(v * Math.PI * 21);
        return [x, 0.16 + jitter, z];
      },
      (u, v) => {
        const gx = Math.floor(u * 19);
        const gz = Math.floor(v * 21);
        const inBorder = gx === 0 || gx === 18 || gz === 0 || gz === 20;
        if (inBorder) return colPavingDark;
        const inForecourt = v > 0.78 && Math.abs(u - 0.5) < 0.36;
        if (inForecourt) {
          return (gx + gz) % 2 === 0 ? colPavingLight : colSidewalk;
        }
        return (gx + gz) % 3 === 0 ? shadeColor(colSidewalk, 0.94) : colSidewalk;
      },
      { groundY: 0.0, uvScaleU: 19, uvScaleV: 21 }
    );

    // Beveled perimeter curb apron at Y = 0.00..0.16m
    const curbMb = poolTrim.get(180);
    curbMb.addBox(0, 0.08, 20.85, 38.0, 0.16, 0.32, colOchre, { groundY: 0.0 });
    curbMb.addBox(0, 0.08, -20.85, 38.0, 0.16, 0.32, colOchre, { groundY: 0.0 });
    curbMb.addBox(-18.85, 0.08, 0, 0.32, 0.16, 42.0, colOchre, { groundY: 0.0 });
    curbMb.addBox(18.85, 0.08, 0, 0.32, 0.16, 42.0, colOchre, { groundY: 0.0 });

    // Yellow tactile wheelchair corner ramps on +Z front corners (Plaza Universidad)
    for (const sx of [-1, 1]) {
      const rx = sx * 16.4;
      const rz = 20.15;
      poolTrim.get(120).addBox(rx, 0.168, rz, 2.6, 0.016, 1.15, colTactile, { groundY: 0.0 });
      for (let d = 0; d < 10; d++) {
        const dx = rx - 1.0 + d * 0.22;
        poolTrim.get(80).addBox(dx, 0.180, rz + 0.18, 0.08, 0.012, 0.72, shadeColor(colTactile, 1.08), { groundY: 0.0 });
      }
    }

    // Elevated building stone plinth (Y = 0.16..0.32m)
    poolStone.get(120).addBox(0, 0.24, BLDG_CZ, BLDG_W + 2.6, 0.16, BLDG_D + 2.6, colCream, { groundY: 0.16 });

    // Grand front stair flight on +Z leading up to entrance_main plinth
    const stairMb = poolTrim.get(180);
    stairMb.addBox(0, 0.20, FRONT_Z + 1.85, 11.2, 0.08, 0.85, shadeColor(colCream, 0.96), { groundY: 0.16 });
    stairMb.addBox(0, 0.24, FRONT_Z + 1.40, 10.6, 0.16, 0.72, colCream, { groundY: 0.16 });
    // Stair cheek walls
    for (const sx of [-1, 1]) {
      stairMb.addBox(sx * 5.65, 0.42, FRONT_Z + 1.60, 0.56, 0.52, 1.55, colOchre, { groundY: 0.16 });
      stairMb.addBox(sx * 5.65, 0.70, FRONT_Z + 1.60, 0.68, 0.08, 1.68, colCream, { groundY: 0.16 });
    }

    // Decorative Plaza Universidad radial paving medallion in front of entrance
    poolTrim.get(120).addRing(0, 0.161, FRONT_Z + 5.2, 2.2, 3.0, 0.014, 24, colOchre, { groundY: 0.16 });
    poolTrim.get(120).addRing(0, 0.162, FRONT_Z + 5.2, 0.8, 1.35, 0.016, 20, colTerra, { groundY: 0.16 });

    // Drainage grates flanking front stair plinth
    for (const sx of [-1, 1]) {
      const gx = sx * 9.5;
      poolIron.get(80).addBox(gx, 0.168, FRONT_Z + 2.8, 1.4, 0.018, 0.42, colDarkStone, { groundY: 0.16 });
      for (let k = -5; k <= 5; k++) {
        poolIron.get(40).addBox(gx + k * 0.11, 0.178, FRONT_Z + 2.8, 0.03, 0.012, 0.36, colBrass, { groundY: 0.16 });
      }
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (hollow front portal wall + nave body)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matCanteraLight, "primary_wall");
    const poolTrim = createPrimPool(grp, matCanteraWarm, "primary_trim");

    const wallH = EAVE_Y - WALL_BASE_Y; // 11.08m
    const wallCy = WALL_BASE_Y + wallH * 0.5;
    const fWallThick = 1.2;
    const portalHalfW = 2.0; // 4.0m clear opening >= 2.8m
    const portalTopY = WALL_BASE_Y + 4.6; // 4.92m -> 4.6m height >= 3.4m

    // Rear solid masonry volume behind the vestibule (Z: -15.5..+6.5 -> 22.0m deep)
    const rearD = (FRONT_Z - 6.0) - BACK_Z; // 22.0m
    const rearCz = BACK_Z + rearD * 0.5; // -4.5
    poolWall.get(120).addBox(0, wallCy, rearCz, BLDG_W, wallH, rearD, colCream, { groundY: WALL_BASE_Y });

    // Front +Z flanking wing blocks (Z: +6.5..+12.5 -> 6.0m deep vestibule zone)
    const wingW = BLDG_HX - portalHalfW; // 11.6m each
    for (const sx of [-1, 1]) {
      const wx = sx * (portalHalfW + wingW * 0.5); // ±7.8
      poolWall.get(120).addBox(wx, wallCy, FRONT_Z - 3.0, wingW, wallH, 6.0, colCream, { groundY: WALL_BASE_Y });
    }

    // Upper transom wall ABOVE the open entrance_main portal (Y: 4.92..11.40, Z: +6.5..+12.5)
    const upperH = EAVE_Y - portalTopY; // 6.48m
    const upperCy = portalTopY + upperH * 0.5;
    poolWall.get(120).addBox(0, upperCy, FRONT_Z - 3.0, portalHalfW * 2 + 0.08, upperH, 6.0, colCream, { groundY: WALL_BASE_Y });

    // Rusticated stone zocalo base plinth wrapping left/right/rear exterior (NOT blocking entrance_main!)
    const zocaloH = 1.45;
    const zCy = WALL_BASE_Y + zocaloH * 0.5;
    const zMb = poolTrim.get(180);
    // Front zocalo split left & right around portal opening
    for (const sx of [-1, 1]) {
      zMb.addBox(sx * (portalHalfW + wingW * 0.5 + 0.12), zCy, FRONT_Z + 0.08, wingW + 0.24, zocaloH, 0.34, colOchre, { groundY: WALL_BASE_Y });
    }
    // Rear & side zocalo bands
    zMb.addBox(0, zCy, BACK_Z - 0.08, BLDG_W + 0.36, zocaloH, 0.34, colOchre, { groundY: WALL_BASE_Y });
    for (const sx of [-1, 1]) {
      zMb.addBox(sx * (BLDG_HX + 0.08), zCy, BLDG_CZ, 0.34, zocaloH, BLDG_D + 0.36, colOchre, { groundY: WALL_BASE_Y });
    }

    // Corner quoins (stepped alternating stone blocks) on all 4 corners
    for (const sx of [-1, 1]) {
      for (const sz of [FRONT_Z, BACK_Z]) {
        const zSign = sz > 0 ? 1 : -1;
        for (let row = 0; row < 12; row++) {
          const qy = WALL_BASE_Y + 0.55 + row * 0.88;
          if (qy > EAVE_Y - 0.4) break;
          const longX = row % 2 === 0;
          const qxLen = longX ? 1.15 : 0.72;
          const qzLen = longX ? 0.72 : 1.15;
          poolTrim.get(64).addBox(
            sx * (BLDG_HX - qxLen * 0.5 + 0.18),
            qy,
            sz - zSign * (qzLen * 0.5 - 0.18),
            qxLen,
            0.52,
            qzLen,
            row % 2 === 0 ? shadeColor(colOchre, 1.03) : shadeColor(colOchre, 0.94),
            { groundY: WALL_BASE_Y }
          );
        }
      }
    }

    // Rear -Z semicircular apse sanctuary projection
    poolWall.get(220).addCylinder(0, WALL_BASE_Y, BACK_Z + 0.2, 6.2, 6.2, wallH - 0.8, 20, shadeColor(colCream, 0.97), { groundY: WALL_BASE_Y });
    poolTrim.get(180).addCylinder(0, WALL_BASE_Y, BACK_Z + 0.2, 6.45, 6.45, zocaloH, 20, colOchre, { groundY: WALL_BASE_Y });

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (TRUE OPEN walkable portal facing +Z Plaza Universidad)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCanteraWarm, "ent_stone");
    const poolWood = createPrimPool(grp, matTimber, "ent_wood");
    const poolIron = createPrimPool(grp, matIronBrass, "ent_iron");
    const poolOled = createPrimPool(grp, matWarmOled, "ent_oled");

    // Vestibule floor at Y = 0.32m (depth Z: +6.50..+12.50 = 6.0m hollow walkable space)
    poolStone.get(100).addBox(0, 0.325, FRONT_Z - 3.0, 4.0, 0.01, 6.0, colPavingLight, { groundY: 0.32 });
    // Inlaid geometric floor border inside foyer
    for (const sx of [-1, 1]) {
      poolStone.get(64).addBox(sx * 1.65, 0.332, FRONT_Z - 3.0, 0.38, 0.01, 5.8, colTerra, { groundY: 0.32 });
    }

    // Coffered vestibule ceiling ribs (high above head at Y = 4.92m)
    const ceilMb = poolStone.get(160);
    for (let z = FRONT_Z - 0.8; z >= FRONT_Z - 5.4; z -= 1.5) {
      ceilMb.addBox(0, WALL_BASE_Y + 4.46, z, 4.0, 0.28, 0.28, shadeColor(colOchre, 0.90), { groundY: WALL_BASE_Y });
    }

    // Sculpted inner foyer side walls & open wooden double doors folded flush against sidewalls
    for (const sx of [-1, 1]) {
      // Lower stone wainscot
      poolStone.get(80).addBox(sx * 1.94, WALL_BASE_Y + 0.65, FRONT_Z - 3.0, 0.14, 1.30, 5.8, colOchre, { groundY: WALL_BASE_Y });
      // Open carved parota door leaves folded FLAT against interior vestibule walls (clear 3.7m+ walkway!)
      poolWood.get(140).addBox(sx * 1.84, WALL_BASE_Y + 1.95, FRONT_Z - 1.35, 0.14, 3.85, 1.90, colWood, { groundY: WALL_BASE_Y });
      // Brass door studs / bosses
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          poolIron.get(64).addSphere(
            sx * 1.75,
            WALL_BASE_Y + 0.65 + r * 0.88,
            FRONT_Z - 0.65 - c * 0.68,
            0.035, 0.035, 0.035,
            4, 6, colBrass, { aoStrength: 0.15 }
          );
        }
      }
      // Warm interior vestibule wall sconces
      poolIron.get(100).addBox(sx * 1.82, WALL_BASE_Y + 2.75, FRONT_Z - 3.6, 0.18, 0.42, 0.18, colDarkStone);
      poolOled.get(100).addSphere(sx * 1.72, WALL_BASE_Y + 2.86, FRONT_Z - 3.6, 0.11, 0.16, 0.11, 6, 8, colAmber, { aoStrength: 0.0 });
    }

    // Proud sculpted baroque arched stone portal framing entrance_main on +Z facade
    poolStone.get(600).addArch(0, WALL_BASE_Y, FRONT_Z + 0.36, 5.2, 5.35, 0.78, 0.60, 20, colOchre, {
      keystone: true,
      spandrel: false,
      groundY: WALL_BASE_Y,
    });

    // Flanking paired fluted baroque portal columns standing cleanly outside X = ±2.45m
    for (const sx of [-1, 1]) {
      for (const ox of [2.52, 3.62]) {
        const cx = sx * ox;
        const cz = FRONT_Z + 0.56;
        // Pedestal plinth
        poolStone.get(80).addBox(cx, WALL_BASE_Y + 0.55, cz, 0.82, 1.10, 0.82, shadeColor(colOchre, 0.94), { groundY: WALL_BASE_Y });
        poolStone.get(80).addBox(cx, WALL_BASE_Y + 1.14, cz, 0.94, 0.14, 0.94, colCream, { groundY: WALL_BASE_Y });
        // Fluted column shaft
        poolStone.get(460).addCylinder(cx, WALL_BASE_Y + 1.21, cz, 0.31, 0.27, 4.15, 24, colCream, {
          flutes: 12,
          fluteDepth: 0.075,
          entasis: 0.025,
          rings: 3,
          groundY: WALL_BASE_Y,
        });
        // Stepped Corinthian-style capital
        const capProf = [
          [0.27, 0.0],
          [0.34, 0.12],
          [0.38, 0.32],
          [0.44, 0.44],
          [0.46, 0.54],
        ];
        poolStone.get(180).addLathe(cx, WALL_BASE_Y + 5.36, cz, capProf, 12, colOchre, { groundY: WALL_BASE_Y });
      }
    }

    // Proud entablature marquee / broken pediment ABOVE doorway (Y: 5.90..7.35m)
    poolStone.get(180).addBox(0, WALL_BASE_Y + 5.90, FRONT_Z + 0.58, 8.6, 0.68, 1.02, colOchre, { groundY: WALL_BASE_Y });
    poolStone.get(140).addCorniceProfile(0, WALL_BASE_Y + 6.24, FRONT_Z + 0.06, 8.9, 0.62, null, colCream, {
      height: 0.48,
      zOffset: 0.96,
      groundY: WALL_BASE_Y,
    });

    // Warm-amber night-ready marquee cove strip tucked cleanly underneath the portal entablature
    poolOled.get(80).addBox(0, WALL_BASE_Y + 5.54, FRONT_Z + 0.68, 7.6, 0.06, 0.10, colAmber, { aoStrength: 0.0 });

    // Ornate carved foyer end-portal trim at back of vestibule (Z = +6.52m)
    poolWood.get(120).addBox(0, WALL_BASE_Y + 2.15, FRONT_Z - 5.92, 2.8, 3.9, 0.14, shadeColor(colWood, 0.88), { groundY: WALL_BASE_Y });
    poolStone.get(120).addArch(0, WALL_BASE_Y, FRONT_Z - 5.76, 3.6, 4.15, 0.28, 0.36, 16, colOchre, { keystone: true, spandrel: false });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (+Z baroque crest, side arcades, pilasters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matCanteraWarm, "facade_stone");
    const poolCream = createPrimPool(grp, matCanteraLight, "facade_cream");
    const poolIron = createPrimPool(grp, matIronBrass, "facade_iron");
    const poolOled = createPrimPool(grp, matWarmOled, "facade_oled");

    // Front +Z upper baroque niche framing above portal entablature (Y: 6.9..10.4m)
    poolStone.get(220).addArch(0, 6.95, FRONT_Z + 0.34, 3.2, 3.35, 0.65, 0.42, 18, colOchre, {
      keystone: true,
      spandrel: false,
      groundY: WALL_BASE_Y,
    });
    // Sculpted crest shield & warm amber backlit rose medallion
    poolCream.get(140).addCylinder(0, 7.65, FRONT_Z + 0.35, 0.92, 0.92, 0.22, 16, colCream);
    poolOled.get(120).addRing(0, 7.82, FRONT_Z + 0.40, 0.56, 0.72, 0.08, 16, colAmber, { aoStrength: 0.0 });

    // Front +Z towering baroque espadaña / pediment gable above main cornice
    const gableMb = poolStone.get(180);
    gableMb.addBox(0, EAVE_Y + 1.55, FRONT_Z - 0.15, 9.6, 2.8, 0.95, colOchre, { groundY: WALL_BASE_Y });
    gableMb.addBox(0, EAVE_Y + 3.45, FRONT_Z - 0.15, 5.8, 1.45, 0.92, colCream, { groundY: WALL_BASE_Y });
    gableMb.addArch(0, EAVE_Y + 0.45, FRONT_Z + 0.18, 2.6, 2.75, 0.58, 0.38, 16, colCream, { keystone: true, spandrel: false });
    // Scroll volutes flanking the espadaña gable
    for (const sx of [-1, 1]) {
      const volPts = [
        [sx * 4.8, EAVE_Y + 2.8, FRONT_Z - 0.05],
        [sx * 6.4, EAVE_Y + 2.1, FRONT_Z - 0.05],
        [sx * 7.5, EAVE_Y + 0.75, FRONT_Z - 0.05],
      ];
      poolStone.get(180).addTube(volPts, 0.32, 10, colCream, { groundY: WALL_BASE_Y });
      addUrnFinial(poolCream, sx * 4.75, EAVE_Y + 2.95, FRONT_Z - 0.15, 0.85, colCream, colBrass);
    }
    // Central cross / crest finial on front gable
    poolIron.get(100).addBox(0, EAVE_Y + 4.85, FRONT_Z - 0.15, 0.14, 1.45, 0.14, colDarkStone);
    poolIron.get(100).addBox(0, EAVE_Y + 5.15, FRONT_Z - 0.15, 0.86, 0.12, 0.12, colBrass);

    // Front +Z engaged pilasters flanking bays
    const frontPilasterX = [-12.6, -9.2, -5.8, 5.8, 9.2, 12.6];
    for (const px of frontPilasterX) {
      poolStone.get(100).addBox(px, WALL_BASE_Y + 5.4, FRONT_Z + 0.18, 0.78, 10.6, 0.42, colOchre, { groundY: WALL_BASE_Y });
      poolCream.get(80).addBox(px, WALL_BASE_Y + 10.55, FRONT_Z + 0.24, 0.96, 0.36, 0.56, colCream, { groundY: WALL_BASE_Y });
      poolCream.get(80).addBox(px, WALL_BASE_Y + 5.35, FRONT_Z + 0.24, 0.92, 0.28, 0.52, colCream, { groundY: WALL_BASE_Y });
    }

    // Lateral (±X) colonial arcade rows (portales) along ground level
    for (const sx of [-1, 1]) {
      const ax = sx * (BLDG_HX + 0.36);
      const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      poolStone.get(1400).addArcadeRow(ax, WALL_BASE_Y, BLDG_CZ, 6, 4.1, 4.6, 0.58, 0.52, colOchre, {
        yaw,
        segs: 12,
        keystone: true,
        groundY: WALL_BASE_Y,
      });
      // Upper-tier lateral pilasters aligned with arcade piers
      for (let i = 0; i <= 6; i++) {
        const pz = BLDG_CZ - 12.3 + i * 4.1;
        poolStone.get(100).addBox(sx * (BLDG_HX + 0.18), 8.2, pz, 0.40, 5.8, 0.68, colOchre, { groundY: WALL_BASE_Y });
        poolCream.get(80).addBox(sx * (BLDG_HX + 0.24), 10.95, pz, 0.52, 0.32, 0.84, colCream, { groundY: WALL_BASE_Y });
      }
    }

    // Wrought-iron Juliet balconies on upper front +Z bays
    for (const bx of [-7.5, -10.9, 7.5, 10.9]) {
      addWroughtBalcony(poolCream, poolIron, bx, 6.25, FRONT_Z + 0.45, 2.25, 0.88, 0, colCream, colDarkStone);
      // Molded triangular pediments over upper front windows
      poolStone.get(100).addBox(bx, 9.65, FRONT_Z + 0.26, 2.35, 0.28, 0.54, colOchre, { groundY: WALL_BASE_Y });
      poolCream.get(100).addGabledRoof(bx, 9.78, FRONT_Z + 0.24, 2.45, 0.48, 0.58, colCream, {
        ridgeAlong: "z",
        overhang: 0.08,
        thickness: 0.10,
        gableWalls: true,
        ridgeCap: false,
      });
    }

    // Upper side balconies on ±X facades
    for (const sx of [-1, 1]) {
      const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (let i = 0; i < 6; i++) {
        const bz = BLDG_CZ - 10.25 + i * 4.1;
        addWroughtBalcony(poolCream, poolIron, sx * (BLDG_HX + 0.40), 6.25, bz, 1.95, 0.72, yaw, colCream, colDarkStone);
      }
    }

    // Rear -Z pilasters flanking the apse
    for (const px of [-12.4, -8.8, 8.8, 12.4]) {
      poolStone.get(100).addBox(px, WALL_BASE_Y + 5.4, BACK_Z - 0.18, 0.72, 10.6, 0.40, colOchre, { groundY: WALL_BASE_Y });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (recessed amber glazing + dark iron mullions)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matAmberGlass, "glazing_panes");
    const poolStone = createPrimPool(grp, matCanteraWarm, "glazing_frames");
    const poolIron = createPrimPool(grp, matIronBrass, "glazing_mullions");
    const poolOled = createPrimPool(grp, matWarmOled, "glazing_glow");

    const addWindowBay = (cx, y0, cz, w, h, yaw, warmGlow = false) => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const xform = (lx, ly, lz) => [
        cx + lx * c + lz * s,
        y0 + ly,
        cz - lx * s + lz * c,
      ];
      // Outer molded stone surround (proud)
      const frameZ = 0.08;
      const mbS = poolStone.get(220);
      mbS.addBox(...xform(-w * 0.5 - 0.14, h * 0.5, frameZ), 0.28, h + 0.28, 0.26, colOchre, { yaw });
      mbS.addBox(...xform(w * 0.5 + 0.14, h * 0.5, frameZ), 0.28, h + 0.28, 0.26, colOchre, { yaw });
      mbS.addBox(...xform(0, h + 0.14, frameZ + 0.04), w + 0.62, 0.28, 0.34, colCream, { yaw });
      mbS.addBox(...xform(0, -0.10, frameZ + 0.05), w + 0.58, 0.22, 0.36, colCream, { yaw });

      // Recessed amber glass pane
      poolGlass.get(80).addBox(...xform(0, h * 0.5, -0.02), w, h, 0.06, shadeColor(colAmber, 0.55), { yaw });
      if (warmGlow) {
        poolOled.get(64).addBox(...xform(0, h * 0.5, -0.055), w * 0.78, h * 0.78, 0.02, shadeColor(colAmber, 0.85), { yaw, aoStrength: 0.0 });
      }

      // Wrought-iron vertical & horizontal mullions
      const mbI = poolIron.get(160);
      mbI.addBox(...xform(0, h * 0.5, 0.04), 0.055, h, 0.055, colDarkStone, { yaw });
      for (const fy of [0.33, 0.66]) {
        mbI.addBox(...xform(0, h * fy, 0.04), w, 0.048, 0.048, colDarkStone, { yaw });
      }
      mbI.addBox(...xform(-w * 0.25, h * 0.5, 0.03), 0.035, h, 0.035, colDarkStone, { yaw });
      mbI.addBox(...xform(w * 0.25, h * 0.5, 0.03), 0.035, h, 0.035, colDarkStone, { yaw });
    };

    // Front +Z ground & upper windows (flanking the open entrance_main!)
    for (const bx of [-10.9, -7.5, 7.5, 10.9]) {
      addWindowBay(bx, 2.05, FRONT_Z + 0.04, 1.55, 2.55, 0, true);
      addWindowBay(bx, 6.45, FRONT_Z + 0.04, 1.65, 2.85, 0, true);
    }

    // Side ±X ground arched windows (inside arcade) & upper clerestory windows
    for (const sx of [-1, 1]) {
      const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (let i = 0; i < 6; i++) {
        const bz = BLDG_CZ - 10.25 + i * 4.1;
        addWindowBay(sx * (BLDG_HX + 0.04), 1.85, bz, 1.45, 2.25, yaw, false);
        addWindowBay(sx * (BLDG_HX + 0.04), 6.45, bz, 1.55, 2.70, yaw, i % 2 === 0);
      }
    }

    // Rear -Z windows
    for (const bx of [-10.6, 10.6]) {
      addWindowBay(bx, 2.05, BACK_Z - 0.04, 1.55, 2.55, Math.PI, false);
      addWindowBay(bx, 6.45, BACK_Z - 0.04, 1.55, 2.75, Math.PI, true);
    }

    // Rear apse radial tall amber windows
    for (const angDeg of [-55, -20, 20, 55]) {
      const a = Math.PI + (angDeg * Math.PI) / 180;
      const wx = Math.sin(a) * 6.22;
      const wz = BACK_Z + 0.2 + Math.cos(a) * 6.22;
      addWindowBay(wx, 5.2, wz, 1.25, 3.4, a, true);
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (wrapped cornices, balustrades, urns, OLED cove)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolCream = createPrimPool(grp, matCanteraLight, "cornice_cream");
    const poolOchre = createPrimPool(grp, matCanteraWarm, "cornice_ochre");
    const poolOled = createPrimPool(grp, matWarmOled, "cornice_oled");

    // Continuous wrapped upper entablature cornice around entire building roofline
    poolCream.get(600).addCorniceProfile(0, EAVE_Y - 0.72, BLDG_CZ, 1, 0.68, null, colCream, {
      wrapRect: [BLDG_W + 0.06, BLDG_D + 0.06],
      height: 0.78,
      groundY: WALL_BASE_Y,
    });

    // Mid-level belt course molding wrapping sides & rear (front +Z split left/right around portal!)
    const beltY = 5.65;
    poolOchre.get(200).addBox(0, beltY, BACK_Z - 0.14, BLDG_W + 0.5, 0.34, 0.38, colOchre);
    for (const sx of [-1, 1]) {
      poolOchre.get(160).addBox(sx * (BLDG_HX + 0.14), beltY, BLDG_CZ, 0.38, 0.34, BLDG_D + 0.5, colOchre);
      // Front belt course kept strictly outside portal opening (X: ±4.6..±13.8)
      poolOchre.get(120).addBox(sx * 9.2, beltY, FRONT_Z + 0.14, 9.2, 0.34, 0.38, colOchre);
    }

    // Carved stone balustrade parapet around the roofline
    addBalustrade(poolCream, 0, EAVE_Y + 0.06, BACK_Z + 0.22, BLDG_W - 1.2, 1.12, Math.PI, colCream, colOchre);
    for (const sx of [-1, 1]) {
      addBalustrade(poolCream, sx * (BLDG_HX - 0.22), EAVE_Y + 0.06, BLDG_CZ, BLDG_D - 1.2, 1.12, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, colCream, colOchre);
      // Front parapet wings flanking central espadaña gable
      addBalustrade(poolCream, sx * 9.3, EAVE_Y + 0.06, FRONT_Z - 0.22, 8.0, 1.12, 0, colCream, colOchre);
    }

    // Rooftop corner urn finials & intermediate parapet pedestals
    const cornerXs = [-BLDG_HX + 0.32, BLDG_HX - 0.32];
    const cornerZs = [FRONT_Z - 0.32, BACK_Z + 0.32];
    for (const cx of cornerXs) {
      for (const cz of cornerZs) {
        poolOchre.get(100).addBox(cx, EAVE_Y + 0.68, cz, 0.96, 1.36, 0.96, colOchre);
        addUrnFinial(poolCream, cx, EAVE_Y + 1.36, cz, 0.92, colCream, colBrass);
      }
    }
    for (const sx of [-1, 1]) {
      for (const pz of [BLDG_CZ - 8.2, BLDG_CZ, BLDG_CZ + 8.2]) {
        poolOchre.get(80).addBox(sx * (BLDG_HX - 0.26), EAVE_Y + 0.62, pz, 0.72, 1.24, 0.72, colOchre);
        addUrnFinial(poolCream, sx * (BLDG_HX - 0.26), EAVE_Y + 1.24, pz, 0.68, colCream, colBrass);
      }
    }

    // Subtle warm-amber night-ready architectural cove strips tucked cleanly under main roofline cornice
    for (const sx of [-1, 1]) {
      poolOled.get(64).addBox(sx * (BLDG_HX + 0.44), EAVE_Y - 0.78, BLDG_CZ, 0.08, 0.06, BLDG_D - 1.6, colAmber, { aoStrength: 0.0 });
      poolOled.get(64).addBox(sx * 9.3, EAVE_Y - 0.78, FRONT_Z + 0.44, 7.6, 0.06, 0.08, colAmber, { aoStrength: 0.0 });
    }
    poolOled.get(64).addBox(0, EAVE_Y - 0.78, BACK_Z - 0.44, BLDG_W - 1.6, 0.06, 0.08, colAmber, { aoStrength: 0.0 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Iconic Biblioteca Octavio Paz Cupula -> 23.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolRoof = createPrimPool(grp, matTerracotta, "azotea_terra");
    const poolStone = createPrimPool(grp, matCanteraLight, "cupula_cream");
    const poolOchre = createPrimPool(grp, matCanteraWarm, "cupula_ochre");
    const poolGlass = createPrimPool(grp, matAmberGlass, "cupula_glass");
    const poolIron = createPrimPool(grp, matIronBrass, "cupula_iron");
    const poolOled = createPrimPool(grp, matWarmOled, "cupula_oled");

    // Terracotta / elastomeric flat azotea deck
    poolRoof.get(120).addBox(0, EAVE_Y + 0.02, BLDG_CZ, BLDG_W - 0.8, 0.14, BLDG_D - 0.8, colRoofAzotea, { groundY: WALL_BASE_Y });

    // Low colonial roof skylights & apse half-dome cap
    for (const sx of [-1, 1]) {
      poolGlass.get(100).addBox(sx * 9.2, EAVE_Y + 0.42, BLDG_CZ + 6.4, 2.8, 0.28, 3.6, shadeColor(colAmber, 0.50));
      poolIron.get(120).addBox(sx * 9.2, EAVE_Y + 0.24, BLDG_CZ + 6.4, 3.0, 0.18, 3.8, colDarkStone);
      // Screened HVAC / mechanical louver boxes tucked back on azotea
      poolStone.get(100).addBox(sx * 9.4, EAVE_Y + 0.65, BLDG_CZ - 8.2, 2.6, 1.15, 2.8, shadeColor(colSidewalk, 0.90));
      poolIron.get(120).addBox(sx * 9.4, EAVE_Y + 1.25, BLDG_CZ - 8.2, 2.4, 0.10, 2.6, colDarkStone);
    }

    // Semicircular apse terracotta roof dome over -Z projection
    poolRoof.get(280).addSphere(0, EAVE_Y - 0.6, BACK_Z + 0.2, 6.0, 2.8, 6.0, 10, 20, colTerra, { aoStrength: 0.28 });

    // ---- Octagonal Cupola Base & Drum (Y: 11.4..16.2m) ----
    const DRUM_BASE_Y = EAVE_Y + 0.05; // 11.45m
    const DRUM_TOP_Y = 16.05;
    const DRUM_R = 6.2;

    // Stepped octagonal base plinth
    poolOchre.get(240).addCylinder(0, DRUM_BASE_Y, CUPOLA_CZ, 7.2, 7.0, 0.95, 8, colOchre, { phase: Math.PI / 8, groundY: EAVE_Y });
    poolStone.get(220).addCylinder(0, DRUM_BASE_Y + 0.95, CUPOLA_CZ, 6.85, 6.85, 0.40, 8, colCream, { phase: Math.PI / 8, groundY: EAVE_Y });

    // Main octagonal drum wall
    poolStone.get(320).addCylinder(0, DRUM_BASE_Y + 1.35, CUPOLA_CZ, DRUM_R, DRUM_R, 3.30, 8, colCream, { phase: Math.PI / 8, groundY: EAVE_Y });

    // 8 Drum clerestory arched windows + paired flanking pilasters + buttress scrolls
    for (let i = 0; i < 8; i++) {
      const faceAng = (i * TAU) / 8;
      const cornerAng = faceAng + Math.PI / 8;

      // Arched drum window on each octagonal face
      const wr = DRUM_R * Math.cos(Math.PI / 8) + 0.14;
      const wx = Math.sin(faceAng) * wr;
      const wz = CUPOLA_CZ + Math.cos(faceAng) * wr;
      poolOchre.get(180).addArch(wx, DRUM_BASE_Y + 1.75, wz, 1.95, 2.35, 0.34, 0.24, 12, colOchre, {
        yaw: faceAng,
        keystone: true,
        spandrel: false,
      });
      poolGlass.get(80).addBox(wx * 0.97, DRUM_BASE_Y + 2.82, CUPOLA_CZ + (wz - CUPOLA_CZ) * 0.97, 1.42, 1.95, 0.08, shadeColor(colAmber, 0.62), { yaw: faceAng });
      poolOled.get(64).addBox(wx * 0.955, DRUM_BASE_Y + 2.82, CUPOLA_CZ + (wz - CUPOLA_CZ) * 0.955, 1.15, 1.62, 0.04, colAmber, { yaw: faceAng, aoStrength: 0.0 });

      // Buttress scroll & paired fluted colonnette at every octagonal corner
      const cr = DRUM_R + 0.24;
      const cx = Math.sin(cornerAng) * cr;
      const cz = CUPOLA_CZ + Math.cos(cornerAng) * cr;
      poolOchre.get(180).addCylinder(cx, DRUM_BASE_Y + 1.35, cz, 0.34, 0.30, 3.25, 12, colOchre, { groundY: EAVE_Y });
      // Curved flying scroll buttress linking corner to roof deck
      const sPts = [
        [Math.sin(cornerAng) * (DRUM_R + 0.32), DRUM_BASE_Y + 3.2, CUPOLA_CZ + Math.cos(cornerAng) * (DRUM_R + 0.32)],
        [Math.sin(cornerAng) * (DRUM_R + 1.05), DRUM_BASE_Y + 2.1, CUPOLA_CZ + Math.cos(cornerAng) * (DRUM_R + 1.05)],
        [Math.sin(cornerAng) * (DRUM_R + 1.45), DRUM_BASE_Y + 0.6, CUPOLA_CZ + Math.cos(cornerAng) * (DRUM_R + 1.45)],
      ];
      poolStone.get(140).addTube(sPts, 0.22, 8, colCream, { groundY: EAVE_Y });
      // Corner pinnacle urn on drum rim
      addUrnFinial(poolStone, Math.sin(cornerAng) * (DRUM_R + 0.24), DRUM_TOP_Y + 0.62, CUPOLA_CZ + Math.cos(cornerAng) * (DRUM_R + 0.24), 0.60, colCream, colBrass);
    }

    // Stepped drum entablature cornice & warm amber halo cove
    const drumCorniceProf = [
      [5.75, 0.0],
      [6.45, 0.0],
      [6.55, 0.22],
      [6.82, 0.42],
      [6.85, 0.62],
      [5.90, 0.62],
    ];
    poolStone.get(400).addLathe(0, DRUM_TOP_Y, CUPOLA_CZ, drumCorniceProf, 16, colCream, { groundY: EAVE_Y });
    poolOled.get(140).addRing(0, DRUM_TOP_Y - 0.06, CUPOLA_CZ, 6.28, 6.46, 0.07, 24, colAmber, { aoStrength: 0.0 });

    // ---- Iconic Ribbed Octagonal Cupola Dome Shell (Y: 16.65..21.15m) ----
    const DOME_BASE_Y = DRUM_TOP_Y + 0.60; // 16.65m
    const DOME_H = 4.55;
    const DOME_R_BOT = 5.75;
    const DOME_R_TOP = 1.25;

    addParametricPatch(
      poolRoof,
      48,
      20,
      (u, v) => {
        const theta = u * TAU;
        // Soft octagonal faceted profile typical of Guadalajara Baroque domes
        const octFacet = 0.96 + 0.04 * Math.cos(8 * theta);
        const phi = v * (Math.PI * 0.48);
        const r = (DOME_R_TOP + (DOME_R_BOT - DOME_R_TOP) * Math.pow(Math.cos(phi), 0.88)) * octFacet;
        const y = DOME_BASE_Y + DOME_H * Math.pow(Math.sin(phi), 0.92);
        return [Math.sin(theta) * r, y, CUPOLA_CZ + Math.cos(theta) * r];
      },
      (u, v) => {
        // Alternating warm terracotta & ochre ceramic tile bands (Azulejo-inspired Guadalajara palette)
        const stripe = Math.floor(u * 16) % 2 === 0;
        const band = Math.floor(v * 6) % 2 === 0;
        if (v > 0.86) return colCream;
        if (stripe && band) return shadeColor(colTerra, 1.06);
        if (stripe) return colTerra;
        return shadeColor(colOchre, 0.98);
      },
      { groundY: DRUM_BASE_Y, uvScaleU: 8, uvScaleV: 4 }
    );

    // 8 Proud carved stone meridian ribs ascending the cupola dome
    for (let i = 0; i < 8; i++) {
      const ang = (i * TAU) / 8 + Math.PI / 8;
      const ribPts = [];
      for (let s = 0; s <= 12; s++) {
        const v = s / 12;
        const phi = v * (Math.PI * 0.48);
        const r = DOME_R_TOP + (DOME_R_BOT - DOME_R_TOP) * Math.pow(Math.cos(phi), 0.88) + 0.14;
        const y = DOME_BASE_Y + DOME_H * Math.pow(Math.sin(phi), 0.92);
        ribPts.push([Math.sin(ang) * r, y, CUPOLA_CZ + Math.cos(ang) * r]);
      }
      poolStone.get(220).addTube(ribPts, 0.18, 8, colCream, { groundY: DRUM_BASE_Y });
    }

    // ---- Ornate Lantern Tower (Linternilla) & Finial (Y: 21.1..23.8m) ----
    const LANT_Y = DOME_BASE_Y + DOME_H - 0.1; // 21.10m
    poolStone.get(180).addCylinder(0, LANT_Y, CUPOLA_CZ, 1.48, 1.48, 0.34, 8, colCream, { phase: Math.PI / 8 });
    poolOchre.get(180).addCylinder(0, LANT_Y + 0.34, CUPOLA_CZ, 1.02, 1.02, 1.25, 8, colOchre, { phase: Math.PI / 8 });
    poolOled.get(120).addCylinder(0, LANT_Y + 0.44, CUPOLA_CZ, 1.05, 1.05, 0.92, 8, colAmber, { phase: Math.PI / 8, aoStrength: 0.0 });
    // 8 miniature colonnettes around the lantern
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + Math.PI / 8;
      poolStone.get(90).addCylinder(
        Math.sin(a) * 1.22, LANT_Y + 0.34, CUPOLA_CZ + Math.cos(a) * 1.22,
        0.10, 0.09, 1.25, 8, colCream
      );
    }
    // Lantern dome cap & finial cross reaching Y = 23.85m
    poolRoof.get(160).addSphere(0, LANT_Y + 1.62, CUPOLA_CZ, 1.28, 0.68, 1.28, 8, 16, colTerra);
    poolIron.get(100).addSphere(0, LANT_Y + 2.38, CUPOLA_CZ, 0.16, 0.16, 0.16, 6, 8, colBrass);
    poolIron.get(80).addBox(0, LANT_Y + 2.68, CUPOLA_CZ, 0.08, 0.72, 0.08, colBrass);
    poolIron.get(80).addBox(0, LANT_Y + 2.78, CUPOLA_CZ, 0.44, 0.07, 0.07, colBrass);

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (off-street planters, trees, lamps, benches, bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolTree = createPrimPool(grp, matBotanical, "plaza_trees");
    const poolStone = createPrimPool(grp, matCanteraWarm, "plaza_planters_bollards");
    const poolWood = createPrimPool(grp, matTimber, "plaza_bench_wood");
    const poolIron = createPrimPool(grp, matIronBrass, "plaza_lamps_iron");
    const poolGlass = createPrimPool(grp, matAmberGlass, "plaza_lamp_glass");
    const poolOled = createPrimPool(grp, matWarmOled, "plaza_lamp_oled");

    // Raised stone tree pits strictly on the 0.16m Plaza Universidad apron
    const treeSpots = [
      [-15.2, 16.5, 4.8, 101],
      [15.2, 16.5, 5.2, 202],
      [-16.2, 4.5, 5.0, 303],
      [16.2, 4.5, 4.6, 404],
      [-16.2, -9.5, 5.3, 505],
      [16.2, -9.5, 4.9, 606],
    ];
    for (const [tx, tz, th, seed] of treeSpots) {
      // Square raised cantera tree curb pit
      poolStone.get(160).addBox(tx, 0.34, tz, 2.55, 0.36, 2.55, colOchre, { groundY: 0.16 });
      poolStone.get(100).addBox(tx, 0.42, tz, 2.15, 0.24, 2.15, colDarkStone, { groundY: 0.16 });
      poolTree.get(2200).addTreeCluster(
        tx, 0.44, tz,
        1, 0.0, th,
        colTrunk,
        seed % 2 === 0 ? colJade : colFoliageAlt,
        {
          seed,
          trunkSegs: 8,
          canopyLatSegs: 7,
          canopyLonSegs: 10,
          groundY: 0.16,
        }
      );
    }

    // Colonial boulevard streetlamps along Plaza Universidad (+Z) and side walkways
    const lampSpots = [
      [-10.2, 18.2],
      [-4.6, 18.2],
      [4.6, 18.2],
      [10.2, 18.2],
      [-16.4, 11.2],
      [16.4, 11.2],
      [-16.4, -2.5],
      [16.4, -2.5],
      [-14.2, -18.4],
      [14.2, -18.4],
    ];
    for (const [lx, lz] of lampSpots) {
      addClassicalLamp(poolIron, poolGlass, poolOled, lx, 0.16, lz, colDarkStone, colBrass, colAmber);
    }

    // Sculpted stone & wrought-iron plaza benches flanking forecourt
    addPlazaBench(poolStone, poolWood, poolIron, -8.8, 0.16, 15.8, Math.PI, colCream, colWood, colDarkStone);
    addPlazaBench(poolStone, poolWood, poolIron, 8.8, 0.16, 15.8, Math.PI, colCream, colWood, colDarkStone);
    addPlazaBench(poolStone, poolWood, poolIron, -16.4, 0.16, 0.8, Math.PI * 0.5, colCream, colWood, colDarkStone);
    addPlazaBench(poolStone, poolWood, poolIron, 16.4, 0.16, 0.8, -Math.PI * 0.5, colCream, colWood, colDarkStone);

    // Turned stone & bronze perimeter bollards along +Z curb edge (leaving tactile ramps & central entrance clear!)
    const bollardProf = [
      [0.16, 0.0],
      [0.16, 0.14],
      [0.12, 0.24],
      [0.11, 0.62],
      [0.14, 0.72],
      [0.09, 0.82],
      [0.0, 0.90],
    ];
    for (const bx of [-13.4, -11.4, -9.4, -7.4, -5.4, -3.4, 3.4, 5.4, 7.4, 9.4, 11.4, 13.4]) {
      poolStone.get(180).addLathe(bx, 0.16, 19.65, bollardProf, 10, colOchre, { groundY: 0.16 });
      poolIron.get(80).addRing(bx, 0.68, 19.65, 0.115, 0.132, 0.055, 10, colBrass);
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // Hierarchy Assembly: exact requiredParts + entrance_main under single root
  // =========================================================================
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partOrder = [
    ...entry.requiredParts.filter((p) => p !== rootName),
    "entrance_main",
  ];
  const uniquePartOrder = [...new Set(partOrder)];
  const childNodeIndices = uniquePartOrder.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing required child node: ${name}`);
    }
    return idx;
  });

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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...uniquePartOrder],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: FRONT_Z,
        widthM: 4.0,
        heightM: 4.6,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(
    `[OK] Built ${entry.id} (${entry.title}): ${stats.triangles} tris, ${stats.kb} KB, ` +
    `${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`
  );
}

buildL104();
