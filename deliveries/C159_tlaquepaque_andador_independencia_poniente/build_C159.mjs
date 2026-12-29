#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C159
 * Tlaquepaque Andador Independencia Poniente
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
const SHARD_ID = "C159";
const BUILDER_NAME = "build_C159.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Andador Independencia";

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

  const stride = nu + 1;
  const gridPts = new Array(stride * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * stride + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(stride * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const p = gridPts[iv * stride + iu];
      const pu0 = gridPts[iv * stride + iuPrev];
      const pu1 = gridPts[iv * stride + iuNext];
      const pv0 = gridPts[ivPrev * stride + iu];
      const pv1 = gridPts[ivNext * stride + iu];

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
      vIds[iv * stride + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
      );
    }
  }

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

function addWallSpanWithOpening(pool, x0, x1, y0, y1, zFace, thickness, rgba, opening = null, opts = {}) {
  const cz = zFace;
  const side = opts.normalDir ?? 1;
  const zCenter = cz - side * thickness * 0.5;
  const addSolid = (xa, xb, ya, yb) => {
    const w = xb - xa;
    const h = yb - ya;
    if (w < 0.04 || h < 0.04) return;
    pool.get(64).addBox((xa + xb) * 0.5, (ya + yb) * 0.5, zCenter, w, h, thickness, rgba, opts);
  };
  if (!opening) {
    addSolid(x0, x1, y0, y1);
    return;
  }
  const ox0 = clamp(opening.x0, x0, x1);
  const ox1 = clamp(opening.x1, x0, x1);
  const oy0 = clamp(opening.y0, y0, y1);
  const oy1 = clamp(opening.y1, y0, y1);
  addSolid(x0, ox0, y0, y1);
  addSolid(ox1, x1, y0, y1);
  addSolid(ox0, ox1, y0, oy0);
  addSolid(ox0, ox1, oy1, y1);
}

function buildC159() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C159_Tlaquepaque_Andador_Independencia_Poniente");

  // Warm Zero-Blue Tlaquepaque Colonial-Artisan PBR Materials
  const matRoadPorphyry = scene.addMaterial("Empedrado_Y_Asfalto_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.87,
  });
  const matCanteraWalk = scene.addMaterial("Cantera_Y_Banqueta_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matCasonaStucco = scene.addMaterial("Fachadas_Casonas_Independencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matTejaParota = scene.addMaterial("Teja_De_Barro_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matHerreriaBronze = scene.addMaterial("Herreria_Forjada_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matAmberGlass = scene.addMaterial("Cristal_Colonial_Ambar", {
    baseColorFactor: [0.36, 0.28, 0.20, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Jacaranda_Primavera_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Y_Tactil_Ambar", {
    baseColorFactor: [1.0, 0.84, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.56, 0.12],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json paletteHexes + warm Zero-Blue Tlaquepaque hues
  const colOchre = hexToLinear("#E6C79C");
  const colTerracotta = hexToLinear("#C8643C");
  const colOxblood = hexToLinear("#9E3B2B");
  const colEspresso = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  const colAsphalt = hexToLinear("#332D29");
  const colCobbleDark = hexToLinear("#56463C");
  const colCobbleWarm = hexToLinear("#7B6454");
  const colCobbleRose = hexToLinear("#8B6352");
  const colRecinto = hexToLinear("#433C38");
  const colConcrete = hexToLinear("#CFC2B0");
  const colCantera = hexToLinear("#D8B88E");
  const colIvory = hexToLinear("#ECE3D4");
  const colParota = hexToLinear("#694127");
  const colParotaLight = hexToLinear("#8F5B37");
  const colClayRoof = hexToLinear("#B65232");
  const colClayDark = hexToLinear("#8D3A24");
  const colIron = hexToLinear("#241F1C");
  const colBronze = hexToLinear("#9E6F3E");
  const colSoil = hexToLinear("#473528");
  const colFoliage = hexToLinear("#3D744E");
  const colPrimavera = hexToLinear("#F0B038");
  const colLilacJacaranda = hexToLinear("#9B5A8E"); // Warm plum-lilac (zero cool-blue!)
  const colLilacSoft = hexToLinear("#B273A0");
  const colTabachin = hexToLinear("#D95826");
  const colTactileYellow = hexToLinear("#F2AE30");
  const colSafetyOrange = hexToLinear("#FF6B00");

  // Corridor Geometry Plan (68.0m X x 18.0m Y x 92.0m Z, centered on (0,0), minY=0.0000m):
  //   X in [-34.0, +34.0]: Side roads [-34..-30.5] & [+30.5..+34], Banquetas [-30.5..-27.2] & [+27.2..+30.5],
  //                        Building blocks [-27.2..+27.2] (54.4m wide, 5 stepped volumes per block).
  //   Z in [-46.0, +46.0]:
  //     North road:     [-46.0, -40.2] | North outer banqueta: [-40.2, -36.0]
  //     North block:    [-36.0, -11.0] (25.0m deep, arcades facing central Andador at Z=-11.0)
  //     North Andador:  [-11.0,  -6.2] (4.8m wide raised promenade banqueta)
  //     Central Andador: [ -6.2,  +6.2] (12.4m wide porphyry cobble pedestrian/service corridor)
  //     South Andador:  [ +6.2, +11.0] (4.8m wide raised promenade banqueta)
  //     South block:    [+11.0, +36.0] (25.0m deep, arcades facing Andador at Z=+11.0)
  //     South outer banqueta: [+36.0, +40.2] | South road: [+40.2, +46.0]
  //   entrance_main: Open +Z hero portal on South_Facade_Block_Stepped at (localX=0, localZ=+36.0),
  //     4.20m clear width (X in [-2.10, +2.10]) x 4.10m clear height (Y in [0.16, 4.26]) -> 8.4m deep vestibule (Z=36.0..27.6).

  const BLOCK_X0 = -27.2;
  const BLOCK_X1 = 27.2;
  const ISLAND_X0 = -30.5;
  const ISLAND_X1 = 30.5;
  const SIDEWALK_Y = 0.160;
  const ROAD_TOP_Y = 0.012;

  const DRIVEWAY_XS = [-16.2, 16.2];
  const DRIVEWAY_HALF_W = 2.15;

  const isInDrivewayOuter = (x) =>
    DRIVEWAY_XS.some((dx) => Math.abs(x - dx) < DRIVEWAY_HALF_W);

  const isInCornerCutZ = (x, z) => {
    const nearXEdge = Math.abs(x) > ISLAND_X1 - 2.35;
    const nearOuterZ = Math.abs(z) > 40.2 - 1.95;
    const nearInnerZ = Math.abs(z) > 6.2 && Math.abs(z) < 6.2 + 1.95;
    return nearXEdge && (nearOuterZ || nearInnerZ);
  };

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Base Roadway + Empedrado + 0.16m Banquetas + Beveled Curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matRoadPorphyry, "tlaquepaque_road_empedrado");
    const poolWalk = createPrimPool(grp, matCanteraWalk, "tlaquepaque_banqueta_016m");
    const poolIron = createPrimPool(grp, matHerreriaBronze, "tlaquepaque_drains_manholes");
    const poolMark = createPrimPool(grp, matWarmOled, "tlaquepaque_center_stripes");

    // Solid base ground plate strictly anchored at Y = 0.0000m (top at 0.0120m)
    poolRoad.get(64).addBox(0, ROAD_TOP_Y * 0.5, 0, 68.0, ROAD_TOP_Y, 92.0, colAsphalt, { groundY: 0.0 });

    // Central Andador Independencia porphyry herringbone/cobblestone promenade (Z: -6.2..+6.2, X: -34..+34)
    addParametricPatch(
      poolRoad,
      80,
      14,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 6.2 - v * 12.4;
        const crown = 0.022 * Math.sin(v * Math.PI);
        const cobble = 0.012 * Math.abs(Math.sin(u * Math.PI * 52) * Math.sin(v * Math.PI * 14));
        const gutter = Math.min(v, 1 - v) < 0.08 ? -0.006 : 0.0;
        return [x, ROAD_TOP_Y + 0.008 + crown + cobble + gutter, z];
      },
      (u, v) => {
        const edgeBand = Math.abs(v - 0.5) > 0.42;
        const centerRunner = Math.abs(v - 0.5) < 0.09;
        if (edgeBand) return colRecinto;
        if (centerRunner) return ((Math.floor(u * 68) % 2 === 0) ? colCantera : colCobbleRose);
        const k = (Math.floor(u * 52) + Math.floor(v * 14)) % 3;
        return k === 0 ? colCobbleDark : k === 1 ? colCobbleWarm : colCobbleRose;
      },
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 6.2 }
    );

    // Outer North & South asphalt lanes with cobble gutter shoulders (Z: -46..-40.2 and +40.2..+46)
    for (const sz of [-1, 1]) {
      addParametricPatch(
        poolRoad,
        68,
        8,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = sz > 0 ? 46.0 - v * 5.8 : -40.2 - v * 5.8;
          const shoulder = v > 0.78 || v < 0.16;
          const yOff = shoulder
            ? 0.010 * Math.abs(Math.sin(u * Math.PI * 34))
            : 0.016 * Math.sin(v * Math.PI);
          return [x, ROAD_TOP_Y + 0.005 + yOff, z];
        },
        (u, v) => (v > 0.78 || v < 0.16 ? colCobbleDark : colAsphalt),
        { groundY: 0.0, uvScaleU: 34, uvScaleV: 2.9 }
      );
    }

    // West & East cross-street lanes (X: -34..-30.5 and +30.5..+34, spanning blocks)
    for (const sx of [-1, 1]) {
      for (const [za, zb] of [[-40.2, -6.2], [6.2, 40.2]]) {
        addParametricPatch(
          poolRoad,
          6,
          30,
          (u, v) => {
            const x = (sx < 0 ? -34.0 : 30.5) + u * 3.5;
            const z = zb - v * (zb - za);
            const cob = 0.008 * Math.abs(Math.sin(u * 4 * Math.PI) * Math.sin(v * 22 * Math.PI));
            return [x, ROAD_TOP_Y + 0.005 + cob, z];
          },
          (u, v) => ((Math.floor(u * 4) + Math.floor(v * 22)) % 2 === 0 ? colCobbleDark : colAsphalt),
          { groundY: 0.0, uvScaleU: 1.8, uvScaleV: 17 }
        );
      }
    }

    // Cantera speed-table pedestrian crosswalks & dashed warm-amber lane stripes
    const mbWk = poolWalk.get(8000);
    const mbMk = poolMark.get(1500);
    for (const cx of [-29.0, 0.0, 29.0]) {
      for (let k = 0; k < 6; k++) {
        mbWk.addBox(cx, 0.036, 40.9 + k * 0.82, 2.5, 0.012, 0.42, colIvory, { groundY: 0.0 });
        mbWk.addBox(cx, 0.036, -40.9 - k * 0.82, 2.5, 0.012, 0.42, colIvory, { groundY: 0.0 });
      }
    }
    // Central Andador pedestrian crossing bands at East/West ends & hero mid-axis
    for (const cx of [-28.8, 0.0, 28.8]) {
      for (let k = -5; k <= 5; k++) {
        mbWk.addBox(cx, 0.044, k * 1.05, 2.2, 0.012, 0.48, colIvory, { groundY: 0.0 });
      }
    }
    for (let d = -6; d <= 6; d++) {
      if (Math.abs(d * 4.4) < 1.5) continue;
      mbMk.addBox(d * 4.4, 0.033, 43.1, 2.0, 0.008, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      mbMk.addBox(d * 4.4, 0.033, -43.1, 2.0, 0.008, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }

    // Cast-iron manholes & storm grates along outer roads
    const mbIr = poolIron.get(1800);
    for (const mx of [-20.0, -4.0, 12.0, 24.0]) {
      mbIr.addCylinder(mx, 0.018, 42.2, 0.42, 0.40, 0.022, 14, colIron, { groundY: 0.0 });
      mbIr.addCylinder(-mx, 0.018, -42.2, 0.42, 0.40, 0.022, 14, colIron, { groundY: 0.0 });
    }

    // Build continuous 0.160m raised sidewalks (banquetas) around North & South blocks
    const addBanquetaSlab = (xA, xB, zA, zB, nu, nv, cutCheck) => {
      addParametricPatch(
        poolWalk,
        nu,
        nv,
        (u, v) => {
          const x = xA + u * (xB - xA);
          const z = zB - v * (zB - zA);
          const joint = (Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.05 || Math.abs(Math.sin(z * Math.PI * 0.5)) < 0.05) ? -0.004 : 0.0;
          return [x, SIDEWALK_Y + joint, z];
        },
        (u, v, p) => {
          const border = Math.abs(p[2]) > 39.65 || (Math.abs(p[2]) > 6.2 && Math.abs(p[2]) < 6.80) || Math.abs(p[0]) > 29.95;
          if (border) return colRecinto;
          const tile = (Math.floor(p[0] * 0.5) + Math.floor(p[2] * 0.5)) % 2 === 0;
          return tile ? colConcrete : colCantera;
        },
        {
          groundY: 0.0,
          uvScaleU: (xB - xA) * 0.4,
          uvScaleV: (zB - zA) * 0.4,
          skipCell: cutCheck
            ? (uMid, vMid) => cutCheck(xA + uMid * (xB - xA), zB - vMid * (zB - zA))
            : null,
        }
      );
    };

    // North Block Banquetas (Z: -40.2..-36.0 outer, -11.0..-6.2 inner, ±X side strips)
    addBanquetaSlab(ISLAND_X0, ISLAND_X1, -40.2, -36.0, 62, 6, (x, z) => (isInDrivewayOuter(x) && z < -37.2) || isInCornerCutZ(x, z));
    addBanquetaSlab(ISLAND_X0, ISLAND_X1, -11.0, -6.2, 62, 6, (x, z) => isInCornerCutZ(x, z));
    addBanquetaSlab(ISLAND_X0, BLOCK_X0, -36.0, -11.0, 4, 24, (x, z) => Math.abs(z - (-23.5)) < 2.15 && x < -28.0);
    addBanquetaSlab(BLOCK_X1, ISLAND_X1, -36.0, -11.0, 4, 24, null);

    // South Block Banquetas (Z: +6.2..+11.0 inner, +36.0..+40.2 outer, ±X side strips)
    addBanquetaSlab(ISLAND_X0, ISLAND_X1, 6.2, 11.0, 62, 6, (x, z) => isInCornerCutZ(x, z));
    addBanquetaSlab(ISLAND_X0, ISLAND_X1, 36.0, 40.2, 62, 6, (x, z) => (isInDrivewayOuter(x) && z > 37.2) || isInCornerCutZ(x, z));
    addBanquetaSlab(ISLAND_X0, BLOCK_X0, 11.0, 36.0, 4, 24, null);
    addBanquetaSlab(BLOCK_X1, ISLAND_X1, 11.0, 36.0, 4, 24, (x, z) => Math.abs(z - 23.5) < 2.15 && x > 28.0);

    // Block ground pads directly beneath North & South building footprints (Y = 0.0..0.160m)
    mbWk.addBox(0, SIDEWALK_Y * 0.5, -23.5, BLOCK_X1 - BLOCK_X0, SIDEWALK_Y, 25.0, colCantera, { groundY: 0.0 });
    mbWk.addBox(0, SIDEWALK_Y * 0.5, 23.5, BLOCK_X1 - BLOCK_X0, SIDEWALK_Y, 25.0, colCantera, { groundY: 0.0 });

    // Beveled stone curbs (vertical face + 45-deg chamfer cap + solid backing riser) along all straight edges
    const addBeveledCurbX = (x0, x1, zOuter, faceDir) => {
      const len = x1 - x0;
      if (len < 0.25) return;
      const cx = (x0 + x1) * 0.5;
      const s = faceDir; // +1 faces +Z, -1 faces -Z
      mbWk.addBox(cx, 0.056, zOuter - s * 0.14, len, 0.112, 0.28, colRecinto, { groundY: 0.0 });
      mbWk.addBox(cx, 0.136, zOuter - s * 0.16, len, 0.048, 0.20, colCantera, { groundY: 0.05 });
      const p0 = [x0, 0.112, zOuter];
      const p1 = [x1, 0.112, zOuter];
      const p2 = [x1, 0.160, zOuter - s * 0.06];
      const p3 = [x0, 0.160, zOuter - s * 0.06];
      if (s > 0) mbWk.addFlatQuad(p0, p1, p2, p3, colCantera, { groundY: 0.0 });
      else mbWk.addFlatQuad(p1, p0, p3, p2, colCantera, { groundY: 0.0 });
    };

    const addBeveledCurbZ = (z0, z1, xOuter, faceDir) => {
      const len = z1 - z0;
      if (len < 0.25) return;
      const cz = (z0 + z1) * 0.5;
      const s = faceDir; // +1 faces +X, -1 faces -X
      mbWk.addBox(xOuter - s * 0.14, 0.056, cz, 0.28, 0.112, len, colRecinto, { groundY: 0.0 });
      mbWk.addBox(xOuter - s * 0.16, 0.136, cz, 0.20, 0.048, len, colCantera, { groundY: 0.05 });
      const p0 = [xOuter, 0.112, z0];
      const p1 = [xOuter, 0.112, z1];
      const p2 = [xOuter - s * 0.06, 0.160, z1];
      const p3 = [xOuter - s * 0.06, 0.160, z0];
      if (s < 0) mbWk.addFlatQuad(p0, p1, p2, p3, colCantera, { groundY: 0.0 });
      else mbWk.addFlatQuad(p1, p0, p3, p2, colCantera, { groundY: 0.0 });
    };

    // Outer North & South curbs (split cleanly around corner ramps and driveways at X = ±16.2)
    for (const [zOuter, dir] of [[-40.2, -1], [40.2, 1]]) {
      addBeveledCurbX(ISLAND_X0 + 2.35, -16.2 - DRIVEWAY_HALF_W, zOuter, dir);
      addBeveledCurbX(-16.2 + DRIVEWAY_HALF_W, 16.2 - DRIVEWAY_HALF_W, zOuter, dir);
      addBeveledCurbX(16.2 + DRIVEWAY_HALF_W, ISLAND_X1 - 2.35, zOuter, dir);
    }
    // Inner Andador curbs (split around corner ramps at X = ±28.15)
    addBeveledCurbX(ISLAND_X0 + 2.35, ISLAND_X1 - 2.35, -6.2, 1);
    addBeveledCurbX(ISLAND_X0 + 2.35, ISLAND_X1 - 2.35, 6.2, -1);

    // Side street curbs (split around side driveways on North -X and South +X)
    addBeveledCurbZ(-38.25, -23.5 - DRIVEWAY_HALF_W, ISLAND_X0, -1);
    addBeveledCurbZ(-23.5 + DRIVEWAY_HALF_W, -8.15, ISLAND_X0, -1);
    addBeveledCurbZ(-38.25, -8.15, ISLAND_X1, 1);
    addBeveledCurbZ(8.15, 38.25, ISLAND_X0, -1);
    addBeveledCurbZ(8.15, 23.5 - DRIVEWAY_HALF_W, ISLAND_X1, 1);
    addBeveledCurbZ(23.5 + DRIVEWAY_HALF_W, 38.25, ISLAND_X1, 1);

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 Block Corners = 16 Sculpted Tactile ADA Curb Ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConcrete = createPrimPool(grp, matCanteraWalk, "tlaquepaque_ramp_concrete");
    const poolTactile = createPrimPool(grp, matWarmOled, "tlaquepaque_tactile_domes");

    const mbC = poolConcrete.get(6000);
    const mbT = poolTactile.get(16000);

    // Helper for a sloped ADA ramp facing outward along (nx, nz) from inner top (0.160m) to gutter (0.020m)
    const addCornerRamp = (cx, cz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, ly, cz - lx * sy + lz * cy];
      const hw = 0.78;
      const run = 1.65;
      // Sloped concrete deck
      const tL = xf(-hw, SIDEWALK_Y, 0);
      const tR = xf(hw, SIDEWALK_Y, 0);
      const bR = xf(hw, 0.022, run);
      const bL = xf(-hw, 0.022, run);
      mbC.addFlatQuad(bL, bR, tR, tL, colIvory, { groundY: 0.0 });
      // Flared cheek wings
      const cw = 0.34;
      mbC.addFlatQuad(xf(-hw - cw, SIDEWALK_Y, 0), tL, bL, xf(-hw - cw, 0.022, run * 0.5), colConcrete, { groundY: 0.0 });
      mbC.addFlatQuad(tR, xf(hw + cw, SIDEWALK_Y, 0), xf(hw + cw, 0.022, run * 0.5), bR, colConcrete, { groundY: 0.0 });
      // Yellow tactile warning pad flush along lower apron
      const padZ = run - 0.38;
      const padY = 0.022 + (SIDEWALK_Y - 0.022) * (0.38 / run);
      mbT.addBox(cx + nx * padZ, padY + 0.008, cz + nz * padZ, 1.42, 0.020, 0.62, colTactileYellow, {
        yaw,
        groundY: 0.0,
        aoStrength: 0.05,
      });
      // Truncated dome grid (4 x 3 tactile domes per ramp)
      for (const lx of [-0.45, -0.15, 0.15, 0.45]) {
        for (let iz = -1; iz <= 1; iz++) {
          const lz = padZ + iz * 0.19;
          const dy = 0.022 + (SIDEWALK_Y - 0.022) * clamp((run - lz) / run, 0.05, 1.0);
          const p = xf(lx, dy + 0.015, lz);
          mbT.addCylinder(p[0], p[1], p[2], 0.036, 0.022, 0.018, 5, colSafetyOrange, {
            groundY: 0.02,
            capBottom: false,
            aoStrength: 0.04,
          });
        }
      }
    };

    // Place dual-direction tactile corner ramps + smooth corner landing pads at all 8 block corners
    const corners = [
      [-1, -40.2, -1], [1, -40.2, -1],
      [-1, -6.2, 1],   [1, -6.2, 1],
      [-1, 6.2, -1],   [1, 6.2, -1],
      [-1, 40.2, 1],   [1, 40.2, 1],
    ];
    for (const [sx, zCurb, zDir] of corners) {
      const xCurb = sx * ISLAND_X1;
      const landingCx = xCurb - sx * 1.18;
      const landingCz = zCurb - zDir * 0.98;
      mbC.addBox(landingCx, SIDEWALK_Y * 0.5, landingCz, 2.35, SIDEWALK_Y, 1.95, colConcrete, { groundY: 0.0 });
      // Z-facing ramp toward main/Andador crossing
      addCornerRamp(xCurb - sx * 1.18, zCurb - zDir * 1.65, 0, zDir);
      // X-facing ramp toward side-street crossing
      addCornerRamp(xCurb - sx * 1.65, zCurb - zDir * 0.98, sx, 0);
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (6 Dropped Curb Cochera & Delivery Aprons with Trench Drains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matCanteraWalk, "tlaquepaque_driveway_aprons");
    const poolIron = createPrimPool(grp, matHerreriaBronze, "tlaquepaque_trench_drains");

    const mbA = poolApron.get(3000);
    const mbI = poolIron.get(3000);

    const addDrivewayApron = (cx, cz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, ly, cz - lx * sy + lz * cy];
      const hw = DRIVEWAY_HALF_W - 0.12;
      const run = 2.85;
      // Sloped ribbed ramp from street gutter (0.020m) up to building threshold (0.160m)
      const strips = 6;
      for (let i = 0; i < strips; i++) {
        const t0 = i / strips;
        const t1 = (i + 1) / strips;
        const y0 = 0.020 + (SIDEWALK_Y - 0.020) * t0;
        const y1 = 0.020 + (SIDEWALK_Y - 0.020) * t1;
        const z0 = (1.0 - t0) * run;
        const z1 = (1.0 - t1) * run;
        const p0 = xf(-hw, y0, z0);
        const p1 = xf(hw, y0, z0);
        const p2 = xf(hw, y1, z1);
        const p3 = xf(-hw, y1, z1);
        mbA.addFlatQuad(p0, p1, p2, p3, i % 2 === 0 ? colRecinto : colCobbleDark, { groundY: 0.0 });
      }
      // Flared triangular cheek transitions
      const flW = 0.55;
      mbA.addFlatQuad(xf(-hw - flW, SIDEWALK_Y, 0.05), xf(-hw, SIDEWALK_Y, 0.05), xf(-hw, 0.022, run), xf(-hw - flW, 0.022, run * 0.45), colConcrete, { groundY: 0.0 });
      mbA.addFlatQuad(xf(hw, SIDEWALK_Y, 0.05), xf(hw + flW, SIDEWALK_Y, 0.05), xf(hw + flW, 0.022, run * 0.45), xf(hw, 0.022, run), colConcrete, { groundY: 0.0 });
      // Linear cast-iron trench drain across inner threshold
      const tr = xf(0, SIDEWALK_Y - 0.008, 0.30);
      mbI.addBox(tr[0], tr[1], tr[2], hw * 1.92, 0.020, 0.28, colIron, { yaw, groundY: 0.14 });
      for (let k = -5; k <= 5; k++) {
        const bar = xf(k * 0.33, SIDEWALK_Y + 0.004, 0.30);
        mbI.addBox(bar[0], bar[1], bar[2], 0.09, 0.014, 0.26, colBronze, { yaw, groundY: 0.15 });
      }
      // Low bronze wheel-guard botaguas at curb throat
      for (const s of [-1, 1]) {
        const gp = xf(s * (hw + 0.10), 0.15, run - 0.22);
        mbI.addCylinder(gp[0], gp[1], gp[2], 0.11, 0.07, 0.48, 8, colIron, { groundY: 0.15 });
      }
    };

    // 4 Outer North/South Cochera aprons aligned with building vehicular portones at X = ±16.2
    addDrivewayApron(-16.2, -37.2, 0, -1);
    addDrivewayApron(16.2, -37.2, 0, -1);
    addDrivewayApron(-16.2, 37.2, 0, 1);
    addDrivewayApron(16.2, 37.2, 0, 1);
    // 2 Side delivery aprons (North -X and South +X)
    addDrivewayApron(-27.6, -23.5, -1, 0);
    addDrivewayApron(27.6, 23.5, 1, 0);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (18 Off-Asphalt Tree Pits + Clay Macetones)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolStone = createPrimPool(grp, matCanteraWalk, "tlaquepaque_tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matHerreriaBronze, "tlaquepaque_tree_pit_grates");
    const poolClay = createPrimPool(grp, matTejaParota, "tlaquepaque_macetones");
    const poolTrees = createPrimPool(grp, matBotanical, "tlaquepaque_jacaranda_primavera");

    // Strictly inside 0.16m raised banquetas, clear of asphalt, ramps, driveways, and entrance_main (X=0, Z=+36)!
    const treePits = [
      // South inner Andador promenade banqueta (Z = +7.8, inside [6.2, 11.0])
      [-21.2, 7.8], [-12.2, 7.8], [-4.2, 7.8], [4.2, 7.8], [12.2, 7.8], [21.2, 7.8],
      // North inner Andador promenade banqueta (Z = -7.8, inside [-11.0, -6.2])
      [-21.2, -7.8], [-12.2, -7.8], [-4.2, -7.8], [4.2, -7.8], [12.2, -7.8], [21.2, -7.8],
      // South outer front banqueta (Z = +38.4, inside [36.0, 40.2], clear of X=±16.2 and X=0!)
      [-22.6, 38.4], [-9.2, 38.4], [9.2, 38.4], [22.6, 38.4],
      // North outer rear banqueta (Z = -38.4, inside [-40.2, -36.0])
      [-22.6, -38.4], [-9.2, -38.4], [9.2, -38.4], [22.6, -38.4],
    ];

    for (let i = 0; i < treePits.length; i++) {
      const [tx, tz] = treePits[i];
      const isOuter = Math.abs(tz) > 30;
      poolStone.get(256).addRing(tx, SIDEWALK_Y, tz, 0.72, 0.96, 0.20, 12, colCantera, { groundY: SIDEWALK_Y });
      poolGrate.get(256).addRing(tx, SIDEWALK_Y + 0.015, tz, 0.30, 0.71, 0.02, 12, colIron, { groundY: SIDEWALK_Y });
      poolClay.get(128).addCylinder(tx, SIDEWALK_Y, tz, 0.68, 0.68, 0.03, 10, colSoil, { groundY: SIDEWALK_Y, capBottom: false });

      const paletteChoice = i % 4;
      const canopyCol = paletteChoice === 0
        ? colLilacJacaranda
        : paletteChoice === 1
          ? colPrimavera
          : paletteChoice === 2
            ? colFoliage
            : colLilacSoft;

      poolTrees.get(1400).addTreeCluster(
        tx,
        SIDEWALK_Y,
        tz,
        1,
        0.0,
        isOuter ? 7.6 + (i % 2) * 0.7 : 7.0 + (i % 3) * 0.6,
        colEspresso,
        canopyCol,
        {
          seed: 1590 + i * 71,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: SIDEWALK_Y,
        }
      );
    }

    // 8 Iconic Tlaquepaque glazed terracotta sidewalk macetones (urn planters) with jade & tabachin shrubs
    const urnCoords = [
      [-16.8, 9.2], [-8.2, 9.2], [8.2, 9.2], [16.8, 9.2],
      [-16.8, -9.2], [-8.2, -9.2], [8.2, -9.2], [16.8, -9.2],
    ];
    for (let i = 0; i < urnCoords.length; i++) {
      const [ux, uz] = urnCoords[i];
      poolClay.get(400).addLathe(
        ux,
        SIDEWALK_Y,
        uz,
        [[0.26, 0.0], [0.22, 0.14], [0.46, 0.42], [0.48, 0.68], [0.36, 0.84], [0.42, 0.92], [0.32, 0.92]],
        12,
        i % 2 === 0 ? colTerracotta : colOxblood,
        { groundY: SIDEWALK_Y }
      );
      poolTrees.get(256).addSphere(ux, SIDEWALK_Y + 1.04, uz, 0.42, 0.30, 0.42, 5, 7, i % 3 === 0 ? colTabachin : colJade, {
        groundY: SIDEWALK_Y + 0.7,
      });
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // Shared Volume Definitions & Architectural Helpers for North & South Blocks
  // =========================================================================
  const northVolumes = [
    { x0: -27.2, x1: -16.8, z0: -36.0, z1: -11.0, h: 9.4,  floors: 3, wall: colTerracotta, trim: colOchre,   roof: "tile" },
    { x0: -16.8, x1: -6.2,  z0: -36.0, z1: -11.0, h: 12.6, floors: 4, wall: colOchre,      trim: colOxblood, roof: "tile" },
    { x0: -6.2,  x1: 6.2,   z0: -36.0, z1: -11.0, h: 14.8, floors: 5, wall: colOxblood,    trim: colIvory,   roof: "white", setbackTop: true },
    { x0: 6.2,   x1: 16.8,  z0: -36.0, z1: -11.0, h: 10.2, floors: 3, wall: colOchre,      trim: colCantera, roof: "tile" },
    { x0: 16.8,  x1: 27.2,  z0: -36.0, z1: -11.0, h: 13.0, floors: 4, wall: colTerracotta, trim: colIvory,   roof: "white" },
  ];

  const southVolumes = [
    { x0: -27.2, x1: -16.8, z0: 11.0, z1: 36.0, h: 8.4,  floors: 2, wall: colOchre,      trim: colOxblood, roof: "tile" },
    { x0: -16.8, x1: -6.2,  z0: 11.0, z1: 36.0, h: 12.8, floors: 4, wall: colTerracotta, trim: colIvory,   roof: "white" },
    { x0: -6.2,  x1: 6.2,   z0: 11.0, z1: 36.0, h: 15.2, floors: 5, wall: colOchre,      trim: colOxblood, roof: "white", setbackTop: true, isHero: true },
    { x0: 6.2,   x1: 16.8,  z0: 11.0, z1: 36.0, h: 10.6, floors: 3, wall: colOxblood,    trim: colCantera, roof: "tile" },
    { x0: 16.8,  x1: 27.2,  z0: 11.0, z1: 36.0, h: 13.0, floors: 4, wall: colOchre,      trim: colJade,    roof: "tile" },
  ];

  const addWindowWithBalcony = (pools, bx, by, bz, nx, nz, hasBalcony, shutterCol) => {
    const yaw = Math.atan2(nx, nz);
    const { poolStone, poolWood, poolIron, poolGlass, poolPlant } = pools;

    // Recessed window surround + dark warm interior pane + glazing + timber shutters
    const mbSt = poolStone.get(280);
    const mbGl = poolGlass.get(120);
    const mbWd = poolWood.get(280);
    const mbIr = poolIron.get(850);

    // Molded cantera surround, lintel, sill & louvered colonial shutters
    const fw = hasBalcony ? 1.56 : 1.32;
    const fh = hasBalcony ? 2.28 : 1.65;
    const cy = by + (hasBalcony ? 1.24 : 1.38);
    mbSt.addBox(bx + nx * 0.08, cy + fh * 0.5 + 0.08, bz + nz * 0.08, fw + 0.34, 0.16, 0.24, colIvory, { yaw, groundY: by });
    mbSt.addBox(bx + nx * 0.06, cy - fh * 0.5 - 0.06, bz + nz * 0.06, fw + 0.28, 0.12, 0.22, colCantera, { yaw, groundY: by, skipBottom: true });
    for (const s of [-1, 1]) {
      const sx = bx + nx * 0.08 + nz * s * (fw * 0.5 + 0.24);
      const sz = bz + nz * 0.08 - nx * s * (fw * 0.5 + 0.24);
      mbWd.addBox(sx, cy, sz, 0.38, fh, 0.07, shutterCol, { yaw, groundY: by, skipBottom: true });
    }
    mbGl.addBox(bx + nx * 0.03, cy, bz + nz * 0.03, fw, fh, 0.06, colAmber, { yaw, groundY: by, skipBottom: true });
    mbIr.addBox(bx + nx * 0.06, cy, bz + nz * 0.06, 0.05, fh, 0.05, colIron, { yaw, groundY: by, skipBottom: true });

    if (!hasBalcony) return;

    // Projecting stone balcony slab + wrought-iron railing + clay planter
    const slabD = 0.86;
    mbSt.addBox(bx + nx * (slabD * 0.5), by + 0.08, bz + nz * (slabD * 0.5), 2.16, 0.16, slabD, colCantera, { yaw, groundY: by });
    const rxL = bx + nx * 0.80 - nz * 0.98;
    const rzL = bz + nz * 0.80 + nx * 0.98;
    const rxR = bx + nx * 0.80 + nz * 0.98;
    const rzR = bz + nz * 0.80 - nx * 0.98;
    const bxL = bx + nx * 0.05 - nz * 0.98;
    const bzL = bz + nz * 0.05 + nx * 0.98;
    const bxR = bx + nx * 0.05 + nz * 0.98;
    const bzR = bz + nz * 0.05 - nx * 0.98;

    mbIr.addTube(
      [[bxL, by + 0.96, bzL], [rxL, by + 0.96, rzL], [rxR, by + 0.96, rzR], [bxR, by + 0.96, bzR]],
      0.025,
      4,
      colBronze,
      { groundY: by }
    );
    // Wrought-iron balusters
    for (let sp = -2; sp <= 2; sp++) {
      const t = (sp + 2) / 4;
      mbIr.addCylinder(rxL + (rxR - rxL) * t, by + 0.16, rzL + (rzR - rzL) * t, 0.016, 0.016, 0.80, 4, colIron, {
        groundY: by,
        capTop: false,
        capBottom: false,
      });
    }
    // Terracotta flower trough + small shrub
    const px = bx + nx * 0.64;
    const pz = bz + nz * 0.64;
    mbWd.addBox(px, by + 0.26, pz, 0.88, 0.22, 0.26, colTerracotta, { yaw, groundY: by, skipBottom: true });
    poolPlant.get(160).addSphere(px, by + 0.45, pz, 0.34, 0.18, 0.16, 4, 6, colTabachin, { groundY: by + 0.3 });
  };

  const addGroundStorefrontOrPorton = (pools, wx, wz, nx, nz, kind = "shop") => {
    const yaw = Math.atan2(nx, nz);
    const { poolStone, poolWood, poolIron, poolGlass } = pools;
    if (kind === "porton") {
      poolWood.get(320).addBox(wx + nx * 0.06, 1.72, wz + nz * 0.06, 3.85, 3.10, 0.14, colParota, { yaw, groundY: SIDEWALK_Y });
      for (const s of [-1.25, -0.42, 0.42, 1.25]) {
        poolIron.get(160).addBox(wx + nx * 0.14 + nz * s, 1.72, wz + nz * 0.14 - nx * s, 0.06, 3.04, 0.06, colIron, { yaw, groundY: SIDEWALK_Y });
      }
      poolStone.get(200).addBox(wx + nx * 0.12, 3.38, wz + nz * 0.12, 4.30, 0.26, 0.32, colIvory, { yaw, groundY: 3.2 });
    } else {
      poolStone.get(160).addBox(wx + nx * 0.10, 0.44, wz + nz * 0.10, 2.35, 0.56, 0.22, colCantera, { yaw, groundY: SIDEWALK_Y });
      poolGlass.get(120).addBox(wx + nx * 0.04, 1.96, wz + nz * 0.04, 2.12, 2.48, 0.08, colAmber, { yaw, groundY: SIDEWALK_Y });
      poolWood.get(160).addBox(wx + nx * 0.09, 3.34, wz + nz * 0.09, 2.48, 0.22, 0.24, colEspresso, { yaw, groundY: 3.0 });
      // Angled terracotta/cream striped artisan fabric awning (toldo)
      const awningTop = [wx + nx * 0.12, 3.30, wz + nz * 0.12];
      const awningFront = [wx + nx * 1.18, 2.74, wz + nz * 1.18];
      const hx = 1.24;
      const p0 = [awningTop[0] - nz * hx, awningTop[1], awningTop[2] + nx * hx];
      const p1 = [awningTop[0] + nz * hx, awningTop[1], awningTop[2] - nx * hx];
      const p2 = [awningFront[0] + nz * hx, awningFront[1], awningFront[2] - nx * hx];
      const p3 = [awningFront[0] - nz * hx, awningFront[1], awningFront[2] + nx * hx];
      poolWood.get(120).addFlatQuad(p0, p1, p2, p3, kind === "awning_jade" ? colJade : colOxblood, { groundY: 2.5 });
      poolWood.get(64).addBox(wx + nx * 1.18, 2.66, wz + nz * 1.18, 2.48, 0.16, 0.06, colIvory, { yaw, groundY: 2.5 });
    }
  };

  const populateBlock = (grpName, volumes, blockSign) => {
    // blockSign = -1 for North block (arcade faces +Z toward Z=-11, outer street faces -Z at Z=-36)
    // blockSign = +1 for South block (arcade faces -Z toward Z=+11, outer street faces +Z at Z=+36)
    const grp = scene.createMeshGroup(grpName);
    const pools = {
      poolWall: createPrimPool(grp, matCasonaStucco, `${grpName}_walls`),
      poolStone: createPrimPool(grp, matCanteraWalk, `${grpName}_cantera_trim`),
      poolWood: createPrimPool(grp, matTejaParota, `${grpName}_parota_toldos`),
      poolIron: createPrimPool(grp, matHerreriaBronze, `${grpName}_herreria`),
      poolGlass: createPrimPool(grp, matAmberGlass, `${grpName}_glazing`),
      poolPlant: createPrimPool(grp, matBotanical, `${grpName}_balcony_plants`),
    };

    const zAndador = blockSign < 0 ? -11.0 : 11.0;
    const zOuter = blockSign < 0 ? -36.0 : 36.0;
    const zAndadorNorm = -blockSign; // North arcade faces +Z (+1), South arcade faces -Z (-1)
    const zOuterNorm = blockSign;    // North outer faces -Z (-1), South outer faces +Z (+1)

    for (let vi = 0; vi < volumes.length; vi++) {
      const vol = volumes[vi];
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const d = vol.z1 - vol.z0;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const baseH = vol.setbackTop ? vol.h - 2.6 : vol.h;
      const floorH = vol.h / vol.floors;
      const yTop = SIDEWALK_Y + baseH;

      // Ground-level recessed Andador wall behind the colonnade arcade (set back 2.2m for true walkable portal!)
      const zRecessed = zAndador - zAndadorNorm * 2.2;
      pools.poolWall.get(256).addBox(cx, SIDEWALK_Y + floorH * 0.5, zRecessed, w, floorH, 0.36, shadeColor(vol.wall, 0.90), { groundY: SIDEWALK_Y });
      // Arcade soffit ceiling & dark quarry floor strip at Y = 0.165m
      pools.poolStone.get(128).addBox(cx, SIDEWALK_Y + 0.008, zAndador - zAndadorNorm * 1.1, w, 0.016, 2.25, colCantera, { groundY: SIDEWALK_Y });
      pools.poolWood.get(128).addBox(cx, SIDEWALK_Y + floorH - 0.12, zAndador - zAndadorNorm * 1.1, w, 0.18, 2.35, colParota, { groundY: floorH });

      // Colonial Tlaquepaque arched Portales facing central Andador Independencia (Z = ±11.0)!
      const nBays = w > 11.5 ? 4 : 3;
      const bayW = w / nBays;
      pools.poolStone.get(1600).addArcadeRow(
        cx,
        SIDEWALK_Y,
        zAndador - zAndadorNorm * 0.25,
        nBays,
        bayW,
        floorH,
        0.52,
        0.54,
        vol.trim === colOxblood ? colCantera : colIvory,
        { segs: 10, groundY: SIDEWALK_Y, keystone: true }
      );

      // Upper Andador-facing front wall (above arcade lintel)
      const upperH = Math.max(0.5, baseH - floorH);
      pools.poolWall.get(128).addBox(cx, SIDEWALK_Y + floorH + upperH * 0.5, zAndador - zAndadorNorm * 0.18, w, upperH, 0.36, vol.wall, { groundY: floorH });

      // Outer street-facing facade wall (SPLIT physically for hero entrance_main on South Vol S3 at Z=+36.0!)
      const opening = vol.isHero
        ? { x0: -2.10, x1: 2.10, y0: SIDEWALK_Y, y1: 4.26 }
        : null;
      addWallSpanWithOpening(
        pools.poolWall,
        vol.x0,
        vol.x1,
        SIDEWALK_Y,
        yTop,
        zOuter,
        0.38,
        vol.wall,
        opening,
        { normalDir: zOuterNorm, groundY: SIDEWALK_Y }
      );

      // Interior rear fill mass behind facades (strictly stops clear of entrance_main vestibule Z=27.6..36.0 & Andador arcade 2.2m!)
      const massZ0 = blockSign < 0 ? zOuter + 0.38 : zAndador + 2.38;
      const massZ1 = blockSign < 0 ? zAndador - 2.38 : (vol.isHero ? 27.6 : zOuter - 0.38);
      const massD = massZ1 - massZ0;
      const massCz = (massZ0 + massZ1) * 0.5;
      pools.poolWall.get(256).addBox(cx, SIDEWALK_Y + baseH * 0.5, massCz, w - 0.08, baseH, massD, shadeColor(vol.wall, 0.94), { groundY: SIDEWALK_Y });

      // If hero South volume, wrap upper storeys above vestibule (Y >= 5.20m) seamlessly out to Z=+35.6
      if (vol.isHero) {
        const overH = Math.max(0.5, yTop - 5.20);
        pools.poolWall.get(128).addBox(cx, 5.20 + overH * 0.5, 31.6, w - 0.08, overH, 8.0, vol.wall, { groundY: 5.0 });
        // Solid flank blocks around 8.8m-wide hollow foyer (X in [-4.4, +4.4])
        for (const s of [-1, 1]) {
          pools.poolWall.get(128).addBox(s * 5.28, SIDEWALK_Y + 2.52, 31.6, 1.76, 5.04, 8.0, shadeColor(vol.wall, 0.95), { groundY: SIDEWALK_Y });
        }
      }

      // Stepped top penthouse setback volume on center hero towers
      if (vol.setbackTop) {
        const penW = w - 2.2;
        const penD = d - 4.2;
        const penH = 2.6;
        pools.poolWall.get(128).addBox(cx, yTop + penH * 0.5, cz, penW, penH, penD, colIvory, { groundY: yTop });
        pools.poolStone.get(256).addCorniceProfile(cx, yTop + penH - 0.28, cz, 0, 0.34, null, colCantera, {
          wrapRect: [penW + 0.08, penD + 0.08],
          height: 0.32,
          groundY: yTop + penH,
        });
      }

      // Wainscot plinth band & classical stringcourse cornice moldings along both facades
      const mbS = pools.poolStone.get(900);
      if (!vol.isHero) {
        mbS.addBox(cx, SIDEWALK_Y + 0.45, zOuter + zOuterNorm * 0.08, w + 0.04, 0.90, 0.16, colOxblood, { groundY: SIDEWALK_Y });
      } else {
        // Split wainscot strictly around hero doorway X in [-2.10, +2.10]
        mbS.addBox(-4.15, SIDEWALK_Y + 0.45, zOuter + zOuterNorm * 0.08, 4.10, 0.90, 0.16, colOxblood, { groundY: SIDEWALK_Y });
        mbS.addBox(4.15, SIDEWALK_Y + 0.45, zOuter + zOuterNorm * 0.08, 4.10, 0.90, 0.16, colOxblood, { groundY: SIDEWALK_Y });
      }

      for (let f = 1; f < (vol.setbackTop ? vol.floors - 1 : vol.floors); f++) {
        const fy = SIDEWALK_Y + f * floorH;
        mbS.addBox(cx, fy, zAndador + zAndadorNorm * 0.08, w + 0.10, 0.20, 0.22, colIvory, { groundY: fy });
        if (!(vol.isHero && fy < 4.5)) {
          mbS.addBox(cx, fy, zOuter + zOuterNorm * 0.08, w + 0.10, 0.20, 0.22, colIvory, { groundY: fy });
        }
      }
      // Roofline wrap cornice
      mbS.addCorniceProfile(cx, yTop - 0.32, cz, 0, 0.38, null, colIvory, {
        wrapRect: [w + 0.08, d + 0.08],
        height: 0.36,
        groundY: yTop,
      });

      // Vertical corner fluted pilasters (classic Jalisco casona rhythm)
      for (const px of [vol.x0 + 0.34, vol.x1 - 0.34]) {
        if (vol.isHero && Math.abs(px) < 3.0) continue;
        mbS.addBox(px, SIDEWALK_Y + baseH * 0.5, zOuter + zOuterNorm * 0.06, 0.48, baseH, 0.14, colIvory, { groundY: SIDEWALK_Y });
        mbS.addBox(px, SIDEWALK_Y + baseH * 0.5, zAndador + zAndadorNorm * 0.06, 0.48, baseH, 0.14, colIvory, { groundY: SIDEWALK_Y });
      }

      // Ground storefronts behind Andador arcade + outer street bays / vehicular portones
      const shutterCol = vi % 2 === 0 ? colJade : colEspresso;
      for (let bi = 0; bi < nBays; bi++) {
        const bx = vol.x0 + (bi + 0.5) * bayW;
        // Storefront deep inside arcade
        addGroundStorefrontOrPorton(pools, bx, zRecessed + zAndadorNorm * 0.18, 0, zAndadorNorm, bi % 2 === 0 ? "shop" : "awning_jade");
        // Outer street ground bays (keep driveway portones at X = ±16.2 and keep clear of hero entrance_main X ∈ [-3.2, +3.2]!)
        const isDrive = DRIVEWAY_XS.some((dx) => Math.abs(bx - dx) < 2.2);
        if (vol.isHero && Math.abs(bx) < 3.2) continue;
        if (!isDrive) {
          addGroundStorefrontOrPorton(pools, bx, zOuter, 0, zOuterNorm, bi % 2 === 0 ? "shop" : "awning_jade");
        }
      }
      // Explicit vehicular porton exactly aligned to driveway apron at X = ±16.2 on outer street
      for (const dx of DRIVEWAY_XS) {
        if (dx > vol.x0 && dx < vol.x1) {
          addGroundStorefrontOrPorton(pools, dx, zOuter, 0, zOuterNorm, "porton");
        }
      }

      // Upper-story recessed windows & wrought-iron balconies on BOTH Andador and Outer facades
      const upperFloors = vol.setbackTop ? vol.floors - 1 : vol.floors;
      for (let f = 1; f < upperFloors; f++) {
        const fy = SIDEWALK_Y + f * floorH;
        for (let bi = 0; bi < nBays; bi++) {
          const bx = vol.x0 + (bi + 0.5) * bayW;
          const balconyAnd = f === 1 || (bi % 2 === 1 && f <= 3);
          const balconyOut = !(vol.isHero && Math.abs(bx) < 2.4 && f === 1) && (f === 1 || bi === 1);
          addWindowWithBalcony(pools, bx, fy, zAndador, 0, zAndadorNorm, balconyAnd, shutterCol);
          if (!(vol.isHero && Math.abs(bx) < 2.5 && fy < 5.2)) {
            addWindowWithBalcony(pools, bx, fy, zOuter, 0, zOuterNorm, balconyOut, shutterCol);
          }
        }
      }

      // Center hero pediment crest on Vol N3 & S3
      if (vol.setbackTop) {
        const crestY = yTop + 0.1;
        mbS.addArch(cx, crestY, zAndador + zAndadorNorm * 0.14, 3.8, 1.45, 0.34, 0.32, 10, colIvory, {
          groundY: crestY,
          spandrel: false,
          keystone: true,
        });
        if (!vol.isHero) {
          mbS.addArch(cx, crestY, zOuter + zOuterNorm * 0.14, 3.8, 1.45, 0.34, 0.32, 10, colIvory, {
            groundY: crestY,
            spandrel: false,
            keystone: true,
          });
        }
      }
    }

    // Articulated Side Facades (X = -27.2 West & X = +27.2 East facing cross-streets)
    for (const [sx, vol] of [[-1, volumes[0]], [1, volumes[volumes.length - 1]]]) {
      const xFace = sx * 27.2;
      const sideH = vol.h;
      const fH = sideH / vol.floors;
      const isSideDrive = (blockSign < 0 && sx < 0) || (blockSign > 0 && sx > 0);
      const zCenters = blockSign < 0 ? [-31.0, -23.5, -16.0] : [16.0, 23.5, 31.0];
      for (const zc of zCenters) {
        if (isSideDrive && Math.abs(Math.abs(zc) - 23.5) < 1.0) {
          addGroundStorefrontOrPorton(pools, xFace, zc, sx, 0, "porton");
        } else {
          addGroundStorefrontOrPorton(pools, xFace, zc, sx, 0, "shop");
        }
        for (let f = 1; f < vol.floors; f++) {
          addWindowWithBalcony(pools, xFace, SIDEWALK_Y + f * fH, zc, sx, 0, f === 1, colJade);
        }
      }
    }

    nodeMap.set(grpName, scene.addNode({ name: grpName, mesh: grp.index }));
  };

  // =========================================================================
  // 5. North_Facade_Block_Stepped
  // =========================================================================
  populateBlock("North_Facade_Block_Stepped", northVolumes, -1);

  // =========================================================================
  // 6. South_Facade_Block_Stepped (with split front wall around entrance_main at X=0, Z=+36.0!)
  // =========================================================================
  populateBlock("South_Facade_Block_Stepped", southVolumes, 1);

  // =========================================================================
  // 7. entrance_main (Open +Z Hero Portal & 8.4m-Deep Hollow Vaulted Zaguan at localX=0, localZ=+36.0)
  //    Clear walkable opening: X in [-2.10, +2.10] (4.20m) x Y in [0.16, 4.26] (4.10m)
  //    Hollow walkable depth: Z = +36.0 inward to +27.6 (8.40m >= 4.8m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCanteraWalk, "c159_portal_cantera");
    const poolWood = createPrimPool(grp, matTejaParota, "c159_portal_parota");
    const poolIron = createPrimPool(grp, matHerreriaBronze, "c159_portal_iron");
    const poolGlow = createPrimPool(grp, matWarmOled, "c159_portal_oled");

    const mbS = poolStone.get(2500);
    const mbW = poolWood.get(2000);
    const mbI = poolIron.get(1500);
    const mbG = poolGlow.get(800);

    const fz = 36.0;
    // Slight decorative threshold paver flush with sidewalk (no trip lip!)
    mbS.addBox(0.0, SIDEWALK_Y + 0.004, fz + 0.50, 4.60, 0.008, 1.30, colIvory, { groundY: SIDEWALK_Y });

    // Flanking fluted cantera columns & molded jambs strictly outside X = ±2.10!
    for (const side of [-1, 1]) {
      mbS.addBox(side * 2.24, 2.24, fz - 0.14, 0.28, 4.16, 0.64, colIvory, { groundY: SIDEWALK_Y });
      mbS.addBox(side * 2.66, 0.42, fz + 0.36, 0.72, 0.52, 0.72, colCantera, { groundY: SIDEWALK_Y });
      mbS.addCylinder(side * 2.66, 0.68, fz + 0.36, 0.26, 0.23, 3.46, 16, colCantera, {
        flutes: 8,
        fluteDepth: 0.08,
        rings: 2,
        groundY: 0.65,
      });
      mbS.addBox(side * 2.66, 4.26, fz + 0.36, 0.76, 0.28, 0.76, colIvory, { groundY: 4.1 });

      // Swung-open carved parota double doors parked flush along interior jambs (clear width >= 3.84m!)
      const dx = side * 1.98;
      mbW.addBox(dx, 2.12, fz - 1.05, 0.09, 3.88, 1.85, colParota, { groundY: SIDEWALK_Y });
      mbI.addCylinder(dx - side * 0.09, 1.15, fz - 1.62, 0.022, 0.022, 1.15, 6, colBronze, { groundY: 1.0 });
    }

    // Semicircular ornamental arch & keystone STRICTLY ABOVE Y = 4.28m (never occluding portal!)
    mbS.addArch(0.0, 4.30, fz + 0.18, 5.40, 1.55, 0.52, 0.42, 12, colIvory, {
      groundY: 4.28,
      spandrel: false,
      keystone: true,
    });

    // Cantilevered bronze-and-parota marquee canopy + warm amber OLED frieze strictly above Y = 4.36m
    mbI.addBox(0.0, 4.52, fz + 1.15, 6.10, 0.26, 2.10, colIron, { groundY: 4.38 });
    mbW.addBox(0.0, 4.70, fz + 1.15, 6.25, 0.12, 2.22, colParotaLight, { groundY: 4.6 });
    mbI.addBox(0.0, 4.94, fz + 2.14, 4.20, 0.36, 0.10, colIron, { groundY: 4.7 });
    mbG.addBox(0.0, 4.94, fz + 2.20, 3.92, 0.20, 0.03, colAmber, { groundY: 4.7, aoStrength: 0.02 });

    // Hollow 8.4m-deep walkable vaulted Zaguan / Galeria (X: -4.4..+4.4, Z: 27.6..36.0, ceiling Y=5.12m)
    addParametricPatch(
      poolStone,
      16,
      16,
      (u, v) => [-4.4 + u * 8.8, SIDEWALK_Y + 0.004, 36.0 - v * 8.4],
      (u, v) => ((Math.floor(u * 8) + Math.floor(v * 8)) % 2 === 0 ? colTerracotta : colIvory),
      { groundY: SIDEWALK_Y, uvScaleU: 4.4, uvScaleV: 4.2 }
    );
    // Side walls, rear inner patio wall & timber-viga ceiling
    mbS.addBox(-4.30, 2.64, 31.8, 0.22, 4.96, 8.4, colIvory, { groundY: SIDEWALK_Y });
    mbS.addBox(4.30, 2.64, 31.8, 0.22, 4.96, 8.4, colIvory, { groundY: SIDEWALK_Y });
    mbW.addBox(0.0, 2.64, 27.72, 8.8, 4.96, 0.24, colParota, { groundY: SIDEWALK_Y });
    mbW.addBox(0.0, 5.14, 31.8, 8.8, 0.18, 8.4, colEspresso, { groundY: 5.0 });
    for (let vz = 28.4; vz <= 35.4; vz += 1.0) {
      mbW.addBox(0.0, 4.92, vz, 8.5, 0.24, 0.18, colParota, { groundY: 4.8 });
    }

    // Artisan ceramic urn niches strictly against side walls (X = ±3.55, leaving central 5.6m clear walkway!)
    for (const side of [-1, 1]) {
      for (const uz of [30.0, 33.2]) {
        mbS.addBox(side * 3.85, 0.56, uz, 0.68, 0.80, 0.68, colCantera, { groundY: SIDEWALK_Y });
        mbW.addLathe(side * 3.85, 0.96, uz, [[0.14, 0], [0.24, 0.28], [0.18, 0.52], [0.10, 0.68], [0.14, 0.74]], 10, colTerracotta, {
          groundY: 0.95,
        });
      }
    }

    // Rear recessed colonial archway panel & warm-amber OLED uplight cove at Z = +27.9
    mbS.addBox(0.0, 2.15, 27.90, 3.20, 3.96, 0.16, colCantera, { groundY: SIDEWALK_Y });
    mbW.addBox(0.0, 1.98, 28.00, 2.40, 3.58, 0.08, colEspresso, { groundY: SIDEWALK_Y });
    mbG.addBox(0.0, 4.22, 27.96, 4.80, 0.07, 0.07, colAmber, { groundY: 4.0, aoStrength: 0.02 });

    // Twin warm-amber OLED halo pendant chandeliers suspended cleanly above 4.30m clearance!
    for (const cz of [29.8, 33.4]) {
      mbI.addCylinder(0.0, 4.46, cz, 0.024, 0.024, 0.56, 6, colBronze, { groundY: 4.3 });
      mbG.addRing(0.0, 4.42, cz, 0.58, 0.68, 0.06, 18, colAmber, { groundY: 4.3, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (Barrel-Tile Roofs, White Elastomeric Azoteas, Solar, Tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolRoof = createPrimPool(grp, matTejaParota, "tlaquepaque_teja_barro");
    const poolParapet = createPrimPool(grp, matCasonaStucco, "tlaquepaque_parapets");
    const poolStone = createPrimPool(grp, matCanteraWalk, "tlaquepaque_copings_skylight_curbs");
    const poolMetal = createPrimPool(grp, matHerreriaBronze, "tlaquepaque_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matAmberGlass, "tlaquepaque_skylights");

    const allVolumes = [...northVolumes, ...southVolumes];
    for (let vi = 0; vi < allVolumes.length; vi++) {
      const vol = allVolumes[vi];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const baseH = vol.setbackTop ? vol.h - 2.6 : vol.h;
      const ry = SIDEWALK_Y + baseH;
      const topY = vol.setbackTop ? ry + 2.6 : ry;
      const pW = vol.setbackTop ? w - 2.2 : w;
      const pD = vol.setbackTop ? d - 4.2 : d;

      // White elastomeric flat azotea deck on every volume (plus setback terrace floor)
      addParametricPatch(
        poolParapet,
        8,
        10,
        (u, v) => [vol.x0 + 0.25 + u * (w - 0.50), ry + 0.04 + 0.04 * Math.hypot(u - 0.5, v - 0.5), vol.z0 + 0.25 + v * (d - 0.50)],
        vol.roof === "white" ? colIvory : shadeColor(colConcrete, 0.96),
        { groundY: ry, uvScaleU: 4, uvScaleV: 8 }
      );

      // Perimeter masonry parapet walls + projecting cantera copings + rain gargolas
      const mbP = poolParapet.get(600);
      const mbS = poolStone.get(900);
      const ph = 0.88;
      mbP.addBox(cx, ry + ph * 0.5, vol.z1 - 0.16, w, ph, 0.28, vol.wall, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, vol.z0 + 0.16, w, ph, 0.28, vol.wall, { groundY: ry });
      mbP.addBox(vol.x0 + 0.16, ry + ph * 0.5, cz, 0.28, ph, d - 0.3, vol.wall, { groundY: ry });
      mbP.addBox(vol.x1 - 0.16, ry + ph * 0.5, cz, 0.28, ph, d - 0.3, vol.wall, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, vol.z1 - 0.16, w + 0.08, 0.08, 0.38, colCantera, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, vol.z0 + 0.16, w + 0.08, 0.08, 0.38, colCantera, { groundY: ry });

      // Clay rain gargola spouts along street eaves
      for (const gx of [cx - 2.6, cx + 2.6]) {
        mbS.addBox(gx, ry + 0.32, vol.z1 + 0.20, 0.16, 0.14, 0.42, colClayDark, { groundY: ry });
        mbS.addBox(gx, ry + 0.32, vol.z0 - 0.20, 0.16, 0.14, 0.42, colClayDark, { groundY: ry });
      }

      // Authentic terracotta barrel-tile (teja de barro) roof bays on "tile" volumes!
      if (vol.roof === "tile") {
        poolRoof.get(1800).addPitchedTileRoof(
          cx,
          ry + 0.06,
          cz,
          w - 1.1,
          1.35,
          Math.min(11.0, d - 5.2),
          vi % 2 === 0 ? colClayRoof : colTerracotta,
          {
            ridgeAlong: "x",
            tilePitch: 0.72,
            maxCourses: 14,
            overhang: 0.25,
            groundY: ry,
          }
        );
      } else {
        // Setback penthouse white roof deck + parapet + shaded parota pergola
        if (vol.setbackTop) {
          mbP.addBox(cx, topY + 0.04, cz, pW - 0.2, 0.08, pD - 0.2, colIvory, { groundY: topY });
          mbP.addBox(cx, topY + 0.40, cz + pD * 0.5 - 0.14, pW, 0.72, 0.26, colIvory, { groundY: topY });
          mbP.addBox(cx, topY + 0.40, cz - pD * 0.5 + 0.14, pW, 0.72, 0.26, colIvory, { groundY: topY });
          // Open parota pergola beam terrace facing central Andador
          const perZ = vol.z0 < 0 ? cz + pD * 0.5 + 1.0 : cz - pD * 0.5 - 1.0;
          const mbRf = poolRoof.get(400);
          for (const px of [-3.4, 3.4]) {
            mbRf.addBox(cx + px, ry + 1.25, perZ, 0.18, 2.38, 0.18, colParota, { groundY: ry });
          }
          for (let b = -3; b <= 3; b++) {
            mbRf.addBox(cx + b * 1.1, ry + 2.48, perZ, 0.12, 0.16, 1.9, colParotaLight, { groundY: ry + 2.3 });
          }
        }
      }

      // Pyramidal warm-amber glass skylight + stone curb
      const skyZ = vol.roof === "tile" ? (vol.z0 < 0 ? vol.z0 + 3.0 : vol.z1 - 3.0) : cz;
      const skyY = topY;
      mbS.addBox(cx, skyY + 0.22, skyZ, 2.6, 0.36, 2.8, colCantera, { groundY: skyY });
      poolGlass.get(300).addLathe(cx, skyY + 0.40, skyZ, [[1.52, 0], [0.95, 0.40], [0.0, 0.72]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: skyY + 0.38,
      });

      // Evacuated-tube solar water heater (Warm Zero-Blue bronze/espresso tubes & tank!)
      const solX = cx - pW * 0.24;
      const solZ = vol.z0 < 0 ? vol.z0 + 3.4 : vol.z1 - 3.4;
      const solY = topY;
      const mbMt = poolMetal.get(1200);
      mbMt.addTube(
        [[solX - 1.0, solY + 0.96, solZ - 0.65], [solX + 1.0, solY + 0.96, solZ - 0.65]],
        0.24,
        10,
        colIvory,
        { groundY: solY }
      );
      for (const sx of [-1.0, 1.0]) {
        mbMt.addBox(solX + sx, solY + 0.96, solZ - 0.65, 0.06, 0.36, 0.36, colBronze, { groundY: solY });
      }
      for (const sx of [-0.75, 0.75]) {
        mbMt.addBox(solX + sx, solY + 0.48, solZ - 0.65, 0.08, 0.94, 0.08, colIron, { groundY: solY });
      }
      addParametricPatch(
        poolMetal,
        6,
        3,
        (u, v) => [solX - 0.95 + u * 1.9, solY + 0.28 + (1.0 - v) * 0.70, solZ - 0.6 + v * 1.25],
        (u) => (Math.floor(u * 6) % 2 === 0 ? colEspresso : colBronze),
        { groundY: solY, uvScaleU: 3, uvScaleV: 1.5, flip: true }
      );

      // Screened HVAC condenser unit with circular fan ring
      const hvX = cx + pW * 0.24;
      const hvZ = vol.z0 < 0 ? vol.z0 + 3.5 : vol.z1 - 3.5;
      mbMt.addBox(hvX, topY + 0.44, hvZ, 1.55, 0.80, 1.15, colConcrete, { groundY: topY });
      mbMt.addRing(hvX, topY + 0.86, hvZ, 0.20, 0.36, 0.05, 10, colIron, { groundY: topY + 0.8 });
      // Acoustic louvered privacy screen around condenser
      mbMt.addBox(hvX - 0.92, topY + 0.56, hvZ, 0.06, 1.04, 1.48, colEspresso, { groundY: topY });
      mbMt.addBox(hvX + 0.92, topY + 0.56, hvZ, 0.06, 1.04, 1.48, colEspresso, { groundY: topY });

      // Traditional rooftop water tank (tinaco) perched on stone masonry pedestal
      const tnX = cx + (vi % 2 === 0 ? -1 : 1) * (pW * 0.30);
      const tnZ = cz + (vol.z0 < 0 ? -1.8 : 1.8);
      if (vol.roof !== "tile" || Math.abs(tnZ - cz) > 4.2) {
        mbS.addBox(tnX, topY + 0.28, tnZ, 1.10, 0.48, 1.10, colCantera, { groundY: topY });
        mbMt.addLathe(
          tnX,
          topY + 0.52,
          tnZ,
          [[0.48, 0.0], [0.52, 0.38], [0.48, 0.68], [0.52, 0.96], [0.22, 1.22], [0.0, 1.28]],
          12,
          vi % 2 === 0 ? colIron : colParota,
          { groundY: topY + 0.5 }
        );
      }
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Farolas, Bolardos, Festoon Lights, Benches & Signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matHerreriaBronze, "tlaquepaque_lamps_bollards");
    const poolWood = createPrimPool(grp, matTejaParota, "tlaquepaque_benches_pennants");
    const poolGlow = createPrimPool(grp, matWarmOled, "tlaquepaque_warm_lanterns");
    const poolStone = createPrimPool(grp, matCanteraWalk, "tlaquepaque_sign_plinths");

    const mbI = poolIron.get(14000);
    const mbW = poolWood.get(4000);
    const mbG = poolGlow.get(6000);
    const mbS = poolStone.get(1500);

    // 16 Colonial Tlaquepaque cast-iron streetlamps (farolas) along inner Andador & outer sidewalks
    const lampCoords = [
      // Inner Andador (both sides, clear of trees & corners)
      [-25.5, 6.9, -1], [-16.6, 6.9, -1], [-8.2, 6.9, -1], [0.0, 6.9, -1], [8.2, 6.9, -1], [16.6, 6.9, -1], [25.5, 6.9, -1],
      [-25.5, -6.9, 1], [-16.6, -6.9, 1], [-8.2, -6.9, 1], [0.0, -6.9, 1], [8.2, -6.9, 1], [16.6, -6.9, 1], [25.5, -6.9, 1],
      // Outer South front flanking entrance_main plaza (clear of X=0!)
      [-5.6, 39.2, 1], [5.6, 39.2, 1],
    ];
    for (const [lx, lz, armDir] of lampCoords) {
      mbI.addLathe(lx, SIDEWALK_Y, lz, [[0.22, 0], [0.18, 0.30], [0.12, 0.65], [0.08, 4.15], [0.14, 4.30]], 10, colIron, { groundY: SIDEWALK_Y });
      mbI.addTube([[lx, 4.25, lz], [lx, 4.70, lz + armDir * 0.42], [lx, 4.62, lz + armDir * 0.72]], 0.026, 6, colBronze, { groundY: 4.1 });
      const glZ = lz + armDir * 0.72;
      // Lantern globe & conical cap
      mbG.addLathe(lx, 4.20, glZ, [[0.0, 0.0], [0.16, 0.10], [0.22, 0.28], [0.12, 0.40], [0.0, 0.42]], 8, colAmber, { groundY: 4.1, aoStrength: 0.02 });
      mbI.addLathe(lx, 4.54, glZ, [[0.25, 0.0], [0.12, 0.10], [0.0, 0.20]], 8, colIron, { groundY: 4.5 });
    }

    // 28 Cast-iron & bronze colonial bollards along pedestrian zones & entrance_main plaza
    const bollards = [
      // Central Andador East & West pedestrian gates
      [-28.2, 5.4], [-28.2, 2.7], [-28.2, -2.7], [-28.2, -5.4],
      [28.2, 5.4],  [28.2, 2.7],  [28.2, -2.7],  [28.2, -5.4],
      // Corner curb protection bollards along outer sidewalks
      [-26.5, 39.6], [-20.0, 39.6], [-12.6, 39.6], [-4.2, 39.6], [4.2, 39.6], [12.6, 39.6], [20.0, 39.6], [26.5, 39.6],
      [-26.5, -39.6], [-20.0, -39.6], [-12.6, -39.6], [-4.2, -39.6], [4.2, -39.6], [12.6, -39.6], [20.0, -39.6], [26.5, -39.6],
      // Extra entrance_main plaza apron guards
      [-3.4, 38.4], [3.4, 38.4], [-3.4, 39.6], [3.4, 39.6],
    ];
    for (const [bx, bz] of bollards) {
      const yBase = Math.abs(bz) < 6.2 ? 0.036 : SIDEWALK_Y;
      mbI.addLathe(bx, yBase, bz, [[0.11, 0], [0.10, 0.56], [0.07, 0.72], [0.10, 0.80], [0.0, 0.88]], 8, colIron, { groundY: yBase });
      mbG.addRing(bx, yBase + 0.62, bz, 0.075, 0.095, 0.04, 8, colAmber, { groundY: yBase + 0.6, aoStrength: 0.03 });
    }

    // Iconic Tlaquepaque overhead warm-amber festoon lantern lines spanning across Andador Independencia
    const festoonXs = [-21.0, -11.0, 0.0, 11.0, 21.0];
    for (const fx of festoonXs) {
      const pts = [];
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const z = -10.8 + t * 21.6;
        const sag = 1.25 * Math.sin(t * Math.PI);
        pts.push([fx, 7.6 - sag, z]);
      }
      mbI.addTube(pts, 0.018, 5, colIron, { groundY: 6.2 });
      for (let i = 1; i < steps; i++) {
        const [px, py, pz] = pts[i];
        mbG.addSphere(px, py - 0.14, pz, 0.08, 0.10, 0.08, 5, 6, i % 2 === 0 ? colAmber : colSafetyOrange, {
          groundY: 6.0,
          aoStrength: 0.02,
        });
        // Warm terracotta / jade / amber triangular papel-picado pennant accents (zero cool-blue!)
        const pCol = i % 3 === 0 ? colTerracotta : i % 3 === 1 ? colPrimavera : colJade;
        mbW.addBox(px, py - 0.28, pz, 0.03, 0.22, 0.28, pCol, { groundY: 6.0 });
      }
    }

    // 4 Wayfinding street-signage monoliths & 2 projecting corner blade signs for "Andador Independencia"
    const signCoords = [[-26.2, 10.1], [26.2, 10.1], [-26.2, -10.1], [26.2, -10.1]];
    for (const [sx, sz] of signCoords) {
      mbS.addBox(sx, SIDEWALK_Y + 0.26, sz, 0.56, 0.52, 0.56, colCantera, { groundY: SIDEWALK_Y });
      mbI.addBox(sx, SIDEWALK_Y + 1.48, sz, 0.12, 1.98, 0.44, colIron, { groundY: SIDEWALK_Y + 0.5 });
      mbG.addBox(sx, SIDEWALK_Y + 2.02, sz + 0.23, 0.09, 0.62, 0.03, colAmber, { groundY: 1.8, aoStrength: 0.02 });
      mbG.addBox(sx, SIDEWALK_Y + 2.02, sz - 0.23, 0.09, 0.62, 0.03, colAmber, { groundY: 1.8, aoStrength: 0.02 });
    }
    for (const sx of [-26.8, 26.8]) {
      mbI.addCylinder(sx, SIDEWALK_Y, 39.2, 0.07, 0.06, 3.2, 8, colIron, { groundY: SIDEWALK_Y });
      mbI.addBox(sx, SIDEWALK_Y + 2.95, 39.2, 0.92, 0.34, 0.06, colOxblood, { groundY: 2.9 });
      mbW.addBox(sx, SIDEWALK_Y + 2.95, 39.2, 0.84, 0.24, 0.08, colIvory, { groundY: 2.9 });
    }

    // 8 Parota & wrought-iron promenade benches + 6 trash bins along inner Andador banquetas
    const benchXs = [-18.5, -9.8, 9.8, 18.5];
    for (const sz of [-9.4, 9.4]) {
      for (const bx of benchXs) {
        mbW.addBox(bx, SIDEWALK_Y + 0.42, sz, 1.95, 0.08, 0.52, colParotaLight, { groundY: SIDEWALK_Y });
        mbW.addBox(bx, SIDEWALK_Y + 0.72, sz + (sz > 0 ? 0.22 : -0.22), 1.95, 0.36, 0.08, colParota, { groundY: SIDEWALK_Y + 0.4 });
        mbI.addBox(bx - 0.82, SIDEWALK_Y + 0.22, sz, 0.08, 0.44, 0.50, colIron, { groundY: SIDEWALK_Y });
        mbI.addBox(bx + 0.82, SIDEWALK_Y + 0.22, sz, 0.08, 0.44, 0.50, colIron, { groundY: SIDEWALK_Y });
      }
    }
    for (const rx of [-14.4, 0.0, 14.4]) {
      for (const rz of [-9.5, 9.5]) {
        mbI.addCylinder(rx, SIDEWALK_Y, rz, 0.24, 0.26, 0.84, 10, colIron, { groundY: SIDEWALK_Y });
        mbW.addCylinder(rx, SIDEWALK_Y + 0.14, rz, 0.255, 0.265, 0.54, 10, colParota, { groundY: SIDEWALK_Y });
      }
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Assemble scene root strictly honoring WORK_QUEUE.json requiredParts + entrance_main with zero duplicates
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootParts.includes("entrance_main")
    ? [...nonRootParts]
    : [...nonRootParts, "entrance_main"];

  const childNodeIndices = childNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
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
        localZ: 36,
        widthM: 4.2,
        heightM: 4.1,
        hollowDepthM: 8.4,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC159();
