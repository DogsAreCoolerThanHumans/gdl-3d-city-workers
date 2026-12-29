#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C136
 * Puerta de Hierro Blvd Puerta de Hierro Norte (Zapopan, Jalisco)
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
const SHARD_ID = "C136";
const BUILDER_NAME = "build_C136.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Blvd. Puerta de Hierro";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.shards ?? [];
  const entry = list.find((s) => s && s.id === id);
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

function buildC136() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C136_Puerta_De_Hierro_Blvd_Norte");

  // Warm Zero-Blue Puerta de Hierro PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Y_Empedrado_PdH", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matStone = scene.addMaterial("Travertino_Cantera_PdH", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matFacade = scene.addMaterial("Fachadas_Mamposteria_PdH", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerraWood = scene.addMaterial("Parota_Y_Terracota_PdH", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Y_Bronce_PdH", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_PdH", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmGlow = scene.addMaterial("Luminarias_OLED_Ambar_PdH", {
    baseColorFactor: [1.0, 0.88, 0.55, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette (strictly warm, zero-blue / zero-cyan)
  const colAsphalt = hexToLinear("#312D29");
  const colCobbleDark = hexToLinear("#4D3F36");
  const colCobbleWarm = hexToLinear("#6B574A");
  const colLimestone = hexToLinear("#DCD6CC");
  const colCantera = hexToLinear("#A69B8D");
  const colCharcoal = hexToLinear("#524D47");
  const colOchre = hexToLinear("#D8914E");
  const colIvory = hexToLinear("#EFE9DF");
  const colTerracotta = hexToLinear("#B85A3A");
  const colParota = hexToLinear("#6D4529");
  const colParotaLight = hexToLinear("#95603B");
  const colBronze = hexToLinear("#8E633D");
  const colIron = hexToLinear("#231F1C");
  const colJade = hexToLinear("#2D6A4F");
  const colLeaf = hexToLinear("#3F7A52");
  const colPrimavera = hexToLinear("#F0AD38");
  const colJacaranda = hexToLinear("#9E6380"); // Warm plum-rose jacaranda blossom
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Spatial layout: 68m (X: -34..+34) x 92m (Z: -46..+46), Y base = 0.000m
  //   Central Blvd. Puerta de Hierro: Z in [-9.0, +9.0] (18m divided boulevard)
  //   Central camellon median:        Z in [-1.6, +1.6]
  //   North 0.16m banqueta block:     X in [-31.0, +31.0], Z in [-45.0, -9.0]
  //   North stepped facade buildings: X in [-28.0, +28.0], Z in [-42.0, -14.0] (+Z face at Z = -14.0)
  //   South 0.16m banqueta block:     X in [-31.0, +31.0], Z in [+9.0, +45.0]
  //   South stepped facade buildings: X in [-28.0, +28.0], Z in [+14.0, +42.0] (-Z face at Z = +14.0)
  //   entrance_main portal on North block +Z face: (localX = 0.0, localZ = -14.0)
  //     Clear opening: X in [-1.80, +1.80] (3.60m >= 2.8m) x Y in [0.16, 4.06] (3.90m >= 3.4m)
  //     Hollow walkable vestibule: X in [-5.2, +5.2], Z in [-20.0, -14.0] (6.00m deep >= 4.8m)

  const nodeMap = new Map();

  const northVolumes = [
    { x0: -28.0, x1: -17.5, h: 10.2, floors: 3, col: colLimestone, trim: colCantera, whiteRoof: false },
    { x0: -17.5, x1: -7.2, h: 13.4, floors: 4, col: colIvory, trim: colCharcoal, whiteRoof: true },
    { x0: -7.2, x1: 7.2, h: 16.2, floors: 5, col: colCharcoal, trim: colLimestone, whiteRoof: true },
    { x0: 7.2, x1: 17.5, h: 13.0, floors: 4, col: colCantera, trim: colIvory, whiteRoof: true },
    { x0: 17.5, x1: 28.0, h: 9.8, floors: 3, col: colTerracotta, trim: colLimestone, whiteRoof: false },
  ];

  const southVolumes = [
    { x0: -28.0, x1: -17.2, h: 9.4, floors: 3, col: colIvory, trim: colCantera, whiteRoof: false },
    { x0: -17.2, x1: -6.8, h: 12.8, floors: 4, col: colCantera, trim: colLimestone, whiteRoof: true },
    { x0: -6.8, x1: 6.8, h: 15.6, floors: 5, col: colLimestone, trim: colCharcoal, whiteRoof: true },
    { x0: 6.8, x1: 17.2, h: 12.6, floors: 4, col: colCharcoal, trim: colOchre, whiteRoof: true },
    { x0: 17.2, x1: 28.0, h: 8.8, floors: 2, col: colLimestone, trim: colTerracotta, whiteRoof: false },
  ];

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "pdh_roadway_asphalt");
    const poolWalk = createPrimPool(grp, matStone, "pdh_banqueta_016m");
    const poolMark = createPrimPool(grp, matStone, "pdh_crosswalks_median");
    const poolGlow = createPrimPool(grp, matWarmGlow, "pdh_lane_stripes");
    const poolMetal = createPrimPool(grp, matMetal, "pdh_manholes");

    // Full 68m x 92m roadbed strictly grounded at Y = 0.0000m
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0 });

    // Subtle crowned asphalt lanes (Northbound/Westbound & Southbound/Eastbound)
    for (const [z0, z1] of [[-9.0, -1.6], [1.6, 9.0]]) {
      const zSpan = z1 - z0;
      addParametricPatch(
        poolRoad,
        64,
        10,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = z0 + v * zSpan;
          const crown = 0.018 * Math.sin(v * Math.PI);
          return [x, 0.016 + crown, z];
        },
        (u, v) => (v < 0.14 || v > 0.86 ? colCobbleDark : colAsphalt),
        { groundY: 0.0, uvScaleU: 34, uvScaleV: 4 }
      );
    }

    // Cobble-paved side access lanes (West X: -34..-31, East X: +31..+34)
    for (const [x0, x1] of [[-34.0, -31.0], [31.0, 34.0]]) {
      addParametricPatch(
        poolRoad,
        8,
        56,
        (u, v) => {
          const x = x0 + u * (x1 - x0);
          const z = -46.0 + v * 92.0;
          const pillow = 0.012 * Math.abs(Math.sin(u * Math.PI * 4) * Math.sin(v * Math.PI * 36));
          return [x, 0.016 + pillow, z];
        },
        (u, v) => ((Math.floor(u * 4) + Math.floor(v * 36)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
        { groundY: 0.0, uvScaleU: 1.5, uvScaleV: 46 }
      );
    }

    // Crosswalks across Blvd. Puerta de Hierro (West X=-29.5, East X=+29.5) & center refuge
    const mbMk = poolMark.get(3000);
    for (const cx of [-29.5, 29.5]) {
      for (const zBase of [-8.3, 2.2]) {
        for (let k = 0; k < 6; k++) {
          mbMk.addBox(cx, 0.032, zBase + k * 1.12, 2.8, 0.012, 0.48, colIvory, { groundY: 0.0 });
        }
      }
    }

    // Warm amber dashed lane dividers
    const mbLn = poolGlow.get(1500);
    for (let dx = -24; dx <= 24; dx += 6) {
      mbLn.addBox(dx, 0.036, -5.3, 2.4, 0.010, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.05 });
      mbLn.addBox(dx, 0.036, 5.3, 2.4, 0.010, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.05 });
    }

    // Cast-iron utility manholes
    const mbMh = poolMetal.get(1200);
    for (const [mx, mz] of [[-18, -4.4], [0, -6.5], [18, -4.4], [-18, 4.4], [0, 6.5], [18, 4.4]]) {
      mbMh.addCylinder(mx, 0.018, mz, 0.42, 0.40, 0.022, 16, colIron, { groundY: 0.0 });
    }

    // Central landscaped camellon median (X in [-27.0, +27.0], Z in [-1.6, +1.6], Y = 0.160m)
    mbMk.addBox(0, 0.08, 0, 54.0, 0.16, 3.2, colLimestone, { groundY: 0.0 });
    mbMk.addBox(0, 0.165, 1.50, 54.0, 0.04, 0.22, colCharcoal, { groundY: 0.15 });
    mbMk.addBox(0, 0.165, -1.50, 54.0, 0.04, 0.22, colCharcoal, { groundY: 0.15 });
    for (const sx of [-1, 1]) {
      mbMk.addCylinder(sx * 27.0, 0.0, 0.0, 1.6, 1.6, 0.16, 18, colCharcoal, { groundY: 0.0 });
    }

    // Helper for raised 0.160m sidewalks with corner ramp & driveway depressions
    const isDriveway = (x, z) =>
      ((Math.abs(z + 11.5) < 2.55 || Math.abs(z - 11.5) < 2.55) &&
        (Math.abs(x + 21.5) < 2.3 || Math.abs(x - 21.5) < 2.3)) ||
      ((Math.abs(z + 43.5) < 1.6 || Math.abs(z - 43.5) < 1.6) && Math.abs(x) < 2.4);

    const isCorner = (x, z) =>
      Math.abs(x) > 28.6 && (Math.abs(z) < 11.4 || Math.abs(z) > 42.6);

    const buildBlockSidewalk = (zSign) => {
      const zBlvdEdge = zSign * 9.0;
      const zBlvdBack = zSign * 14.0;
      const zRearFront = zSign * 42.0;
      const zRearEdge = zSign * 45.0;

      // Front 5.0m wide promenade banqueta facing Blvd. Puerta de Hierro
      addParametricPatch(
        poolWalk,
        96,
        10,
        (u, v) => {
          const x = -31.0 + u * 62.0;
          const z = zSign < 0 ? zBlvdEdge - v * 5.0 : zBlvdEdge + v * 5.0;
          let y = 0.160 - 0.002 * (Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.06 ? 1 : 0);
          if (isDriveway(x, z)) {
            y = 0.022 + 0.138 * clamp(v / 0.65, 0, 1);
          } else if (isCorner(x, z)) {
            const tx = clamp((31.0 - Math.abs(x)) / 2.4, 0, 1);
            const tz = clamp(v / 0.55, 0, 1);
            y = 0.022 + 0.138 * Math.min(1, (tx + tz) * 0.68);
          }
          return [x, y, z];
        },
        (u, v, p) => {
          if (p[1] < 0.145) return colIvory;
          if (v < 0.12) return colCharcoal;
          return (Math.floor(u * 31) + Math.floor(v * 4)) % 2 === 0 ? colLimestone : colCantera;
        },
        { groundY: 0.0, uvScaleU: 31, uvScaleV: 2.5, flip: zSign > 0 }
      );

      // Rear 3.0m sidewalk
      addParametricPatch(
        poolWalk,
        64,
        6,
        (u, v) => {
          const x = -31.0 + u * 62.0;
          const z = zSign < 0 ? zRearFront - v * 3.0 : zRearFront + v * 3.0;
          let y = 0.160;
          if (isDriveway(x, z)) {
            y = 0.022 + 0.138 * clamp((1.0 - v) / 0.65, 0, 1);
          } else if (isCorner(x, z)) {
            const tx = clamp((31.0 - Math.abs(x)) / 2.4, 0, 1);
            const tz = clamp((1.0 - v) / 0.65, 0, 1);
            y = 0.022 + 0.138 * Math.min(1, (tx + tz) * 0.68);
          }
          return [x, y, z];
        },
        (u, v, p) => (p[1] < 0.145 ? colIvory : colCantera),
        { groundY: 0.0, uvScaleU: 31, uvScaleV: 1.5, flip: zSign > 0 }
      );

      // Side 3.0m banquetas along X in [-31,-28] and [+28,+31]
      for (const sx of [-1, 1]) {
        const xA = sx < 0 ? -31.0 : 28.0;
        addParametricPatch(
          poolWalk,
          6,
          36,
          (u, v) => {
            const x = xA + u * 3.0;
            const z = zSign < 0 ? -42.0 + v * 28.0 : 14.0 + v * 28.0;
            return [x, 0.160, z];
          },
          colLimestone,
          { groundY: 0.0, uvScaleU: 1.5, uvScaleV: 14, flip: false }
        );
      }

      // Beveled dark recinto curb faces around the block perimeter
      const mbCb = poolWalk.get(1600);
      const zCenter = zSign * 27.0;
      mbCb.addBox(0, 0.080, zBlvdEdge + zSign * 0.10, 62.0, 0.160, 0.20, colCharcoal, { groundY: 0.0 });
      mbCb.addBox(0, 0.080, zRearEdge - zSign * 0.10, 62.0, 0.160, 0.20, colCharcoal, { groundY: 0.0 });
      mbCb.addBox(-30.90, 0.080, zCenter, 0.20, 0.160, 36.0, colCharcoal, { groundY: 0.0 });
      mbCb.addBox(30.90, 0.080, zCenter, 0.20, 0.160, 36.0, colCharcoal, { groundY: 0.0 });
    };

    buildBlockSidewalk(-1);
    buildBlockSidewalk(1);

    nodeMap.set(
      "Sidewalk_Banqueta_016m_BeveledCurb",
      scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index })
    );
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolStone = createPrimPool(grp, matStone, "pdh_corner_ramp_concrete");
    const poolTactile = createPrimPool(grp, matWarmGlow, "pdh_tactile_domes");
    const poolMetal = createPrimPool(grp, matMetal, "pdh_ramp_bollards");

    const mbSt = poolStone.get(2000);
    const mbTc = poolTactile.get(12000);
    const mbMt = poolMetal.get(2000);

    const corners = [
      // North block 4 corners
      [-29.8, -10.1, -1, 1], [29.8, -10.1, 1, 1],
      [-29.8, -43.9, -1, -1], [29.8, -43.9, 1, -1],
      // South block 4 corners
      [-29.8, 10.1, -1, -1], [29.8, 10.1, 1, -1],
      [-29.8, 43.9, -1, 1], [29.8, 43.9, 1, 1],
    ];

    for (const [cx, cz, sx, sz] of corners) {
      // Flared concrete curb ramp wing cheeks
      mbSt.addBox(cx - sx * 0.92, 0.095, cz, 0.16, 0.14, 1.55, colIvory, { groundY: 0.0 });
      mbSt.addBox(cx + sx * 0.92, 0.095, cz, 0.16, 0.14, 1.55, colIvory, { groundY: 0.0 });
      // Yellow/amber tactile warning pad
      mbTc.addBox(cx, 0.088, cz, 1.65, 0.024, 1.35, colAmber, { groundY: 0.0, aoStrength: 0.06 });
      // Raised truncated tactile dome array
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          mbTc.addCylinder(
            cx + ix * 0.28,
            0.100,
            cz + iz * 0.22,
            0.036,
            0.024,
            0.020,
            7,
            colOrange,
            { groundY: 0.08, capBottom: false }
          );
        }
      }
      // Corner protective bollard
      mbMt.addCylinder(cx - sx * 1.12, 0.15, cz - sz * 0.85, 0.08, 0.075, 0.86, 10, colBronze, {
        groundY: 0.15,
      });
    }

    nodeMap.set(
      "Wheelchair_Tactile_Corner_Ramps",
      scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index })
    );
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolStone = createPrimPool(grp, matStone, "pdh_driveway_aprons");
    const poolMetal = createPrimPool(grp, matMetal, "pdh_trench_drains");
    const poolGlow = createPrimPool(grp, matWarmGlow, "pdh_apron_reflectors");

    const mbSt = poolStone.get(2500);
    const mbMt = poolMetal.get(3000);
    const mbGl = poolGlow.get(1000);

    const aprons = [
      // North block boulevard-side & rear cocheras
      { x: -21.5, zOut: -9.0, zIn: -14.0, dir: -1, w: 4.4 },
      { x: 21.5, zOut: -9.0, zIn: -14.0, dir: -1, w: 4.4 },
      { x: 0.0, zOut: -45.0, zIn: -42.0, dir: 1, w: 4.6 },
      // South block boulevard-side & rear cocheras
      { x: -21.5, zOut: 9.0, zIn: 14.0, dir: 1, w: 4.4 },
      { x: 21.5, zOut: 9.0, zIn: 14.0, dir: 1, w: 4.4 },
      { x: 0.0, zOut: 45.0, zIn: 42.0, dir: -1, w: 4.6 },
    ];

    for (const a of aprons) {
      const zMid = (a.zOut + a.zIn) * 0.5;
      const len = Math.abs(a.zIn - a.zOut);
      // Apron slab transition
      mbSt.addBox(a.x, 0.055, zMid, a.w, 0.070, len, colCantera, { groundY: 0.0 });
      // Side concrete cheek walls
      for (const side of [-1, 1]) {
        mbSt.addBox(a.x + side * (a.w * 0.5 + 0.16), 0.115, zMid, 0.30, 0.115, len, colIvory, { groundY: 0.0 });
        // Warm amber safety reflector stud at apron mouth
        mbGl.addBox(a.x + side * (a.w * 0.5 + 0.16), 0.18, a.zOut + a.dir * 0.45, 0.14, 0.05, 0.14, colOrange, {
          groundY: 0.15,
          aoStrength: 0.04,
        });
      }
      // Trench drain grate near building threshold
      const zGrate = a.zIn - a.dir * 0.8;
      mbMt.addBox(a.x, 0.158, zGrate, a.w - 0.1, 0.016, 0.34, colIron, { groundY: 0.14 });
      for (let g = -5; g <= 5; g++) {
        mbMt.addBox(a.x + g * ((a.w - 0.3) / 11), 0.168, zGrate, 0.14, 0.012, 0.28, colCharcoal, { groundY: 0.15 });
      }
    }

    nodeMap.set(
      "Recessed_Driveway_Aprons",
      scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index })
    );
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolStone = createPrimPool(grp, matStone, "pdh_tree_pit_collars");
    const poolMetal = createPrimPool(grp, matMetal, "pdh_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "pdh_jacaranda_primavera");

    // Strictly off-asphalt: inside North/South 0.16m sidewalks & central camellon median!
    const treePits = [
      // North boulevard sidewalk (clear of X=0 entrance_main and X=±21.5 driveways)
      [-26.5, -11.4, 0.16, 1], [-15.2, -11.4, 0.16, 0], [-8.4, -11.4, 0.16, 2],
      [8.4, -11.4, 0.16, 1], [15.2, -11.4, 0.16, 0], [26.5, -11.4, 0.16, 2],
      // South boulevard sidewalk (clear of X=±21.5 driveways)
      [-26.5, 11.4, 0.16, 2], [-15.2, 11.4, 0.16, 1], [-6.8, 11.4, 0.16, 0],
      [6.8, 11.4, 0.16, 2], [15.2, 11.4, 0.16, 1], [26.5, 11.4, 0.16, 0],
      // Central camellon median planters (Y = 0.160m)
      [-21.0, 0.0, 0.16, 0], [-10.5, 0.0, 0.16, 1], [0.0, 0.0, 0.16, 0],
      [10.5, 0.0, 0.16, 2], [21.0, 0.0, 0.16, 1],
      // Sidewalks rear accents
      [-16.0, -43.5, 0.16, 2], [16.0, -43.5, 0.16, 1],
      [-16.0, 43.5, 0.16, 0], [16.0, 43.5, 0.16, 2],
    ];

    for (let i = 0; i < treePits.length; i++) {
      const [tx, tz, ty, kind] = treePits[i];
      poolStone.get(512).addRing(tx, ty, tz, 0.72, 1.02, 0.24, 16, colCantera, { groundY: ty });
      poolMetal.get(512).addRing(tx, ty + 0.01, tz, 0.28, 0.71, 0.02, 14, colBronze, { groundY: ty });

      const canopyCol = kind === 0 ? colJacaranda : kind === 1 ? colPrimavera : colLeaf;
      poolTrees.get(4000).addTreeCluster(
        tx,
        ty,
        tz,
        1,
        0.5,
        7.8 + (i % 3) * 0.9,
        colParota,
        canopyCol,
        {
          seed: 1360 + i * 37,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: ty,
        }
      );
    }

    // Low jade shrub/agave tufts along the central camellon median
    const mbSh = poolTrees.get(4000);
    for (let sx = -24; sx <= 24; sx += 3.0) {
      if (Math.abs(sx % 10.5) < 1.8) continue;
      mbSh.addSphere(sx, 0.42, 0.0, 0.58, 0.30, 0.48, 5, 7, colJade, { groundY: 0.16 });
    }

    nodeMap.set(
      "OffAsphalt_TreePits_Jacaranda_Primavera",
      scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index })
    );
  }

  // Helper: build stepped facade block (used for both North & South blocks)
  const buildFacadeBlock = (grpName, volumes, zFront, zBack, hasMainEntrance) => {
    const grp = scene.createMeshGroup(grpName);
    const poolWall = createPrimPool(grp, matFacade, `${grpName}_walls`);
    const poolStone = createPrimPool(grp, matStone, `${grpName}_stone_trim`);
    const poolWood = createPrimPool(grp, matTerraWood, `${grpName}_parota_fins`);
    const poolMetal = createPrimPool(grp, matMetal, `${grpName}_wrought_iron`);
    const poolGlass = createPrimPool(grp, matGlass, `${grpName}_windows`);
    const poolGlow = createPrimPool(grp, matWarmGlow, `${grpName}_coves`);
    const poolPlant = createPrimPool(grp, matBotanical, `${grpName}_balcony_greens`);

    const zMin = Math.min(zFront, zBack);
    const zMax = Math.max(zFront, zBack);
    const zMid = (zMin + zMax) * 0.5;
    const depth = zMax - zMin;
    const frontSign = zFront > zBack ? 1 : -1;

    // Hollow entrance opening on North block's +Z face: X in [-1.80, +1.80], Y in [0.16, 4.06]
    const isPortalOpening = (x, y) => hasMainEntrance && Math.abs(x) <= 1.82 && y <= 4.08;

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nuX = Math.max(16, Math.round(w * 1.8));
      const nvY = Math.max(14, Math.round(vol.h * 1.4));

      // Street-facing facade (front)
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = frontSign > 0 ? vol.x0 + u * w : vol.x1 - u * w;
          const y = 0.16 + v * vol.h;
          const flute = 0.022 * Math.sin(u * w * Math.PI * 2.5);
          return [x, y, zFront + frontSign * Math.max(0, flute)];
        },
        (u, v) => (0.16 + v * vol.h < 0.92 ? colCantera : vol.col),
        {
          groundY: 0.16,
          uvScaleU: w * 0.4,
          uvScaleV: vol.h * 0.4,
          skipCell: (uMid, vMid) => {
            const x = frontSign > 0 ? vol.x0 + uMid * w : vol.x1 - uMid * w;
            const y = 0.16 + vMid * vol.h;
            return isPortalOpening(x, y);
          },
        }
      );

      // Rear facade
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = frontSign > 0 ? vol.x1 - u * w : vol.x0 + u * w;
          const y = 0.16 + v * vol.h;
          const flute = 0.018 * Math.sin(u * w * Math.PI * 2.2);
          return [x, y, zBack - frontSign * Math.max(0, flute)];
        },
        (u, v) => (0.16 + v * vol.h < 0.92 ? colCantera : shadeColor(vol.col, 0.95)),
        { groundY: 0.16, uvScaleU: w * 0.4, uvScaleV: vol.h * 0.4 }
      );

      // Side partition walls between stepped volumes
      const mbSide = poolWall.get(300);
      mbSide.addBox(vol.x0 + 0.12, 0.16 + vol.h * 0.5, zMid, 0.24, vol.h, depth, vol.col, { groundY: 0.16 });
      mbSide.addBox(vol.x1 - 0.12, 0.16 + vol.h * 0.5, zMid, 0.24, vol.h, depth, vol.col, { groundY: 0.16 });

      // Floor stringcourse bands (keep clear of entrance_main height <= 4.08 on central bay)
      const mbSt = poolStone.get(2200);
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (hasMainEntrance && fy < 4.2 && cx > -7.3 && cx < 7.3) {
          // Split band around central entrance_main!
          mbSt.addBox(-4.5, fy, zFront + frontSign * 0.12, 5.2, 0.20, 0.28, vol.trim, { groundY: 2.5 });
          mbSt.addBox(4.5, fy, zFront + frontSign * 0.12, 5.2, 0.20, 0.28, vol.trim, { groundY: 2.5 });
        } else {
          mbSt.addBox(cx, fy, zFront + frontSign * 0.12, w + 0.08, 0.20, 0.28, vol.trim, { groundY: 2.5 });
        }
        mbSt.addBox(cx, fy, zBack - frontSign * 0.12, w + 0.08, 0.20, 0.28, vol.trim, { groundY: 2.5 });
      }

      // Classical/modern cornice wrap
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.36, zMid, 0, 0.40, null, vol.trim, {
        wrapRect: [w + 0.12, depth + 0.12],
        height: 0.36,
        groundY: vol.h,
      });
    }

    // Outer West & East end facades
    for (const [sx, vol] of [[-1, volumes[0]], [1, volumes[volumes.length - 1]]]) {
      const xFace = sx * 28.0;
      addParametricPatch(
        poolWall,
        32,
        16,
        (u, v) => {
          const z = sx > 0 ? zMax - u * depth : zMin + u * depth;
          const y = 0.16 + v * vol.h;
          return [xFace + sx * 0.016 * Math.abs(Math.sin(u * 18 * Math.PI)), y, z];
        },
        (u, v) => (0.16 + v * vol.h < 0.92 ? colCantera : vol.col),
        { groundY: 0.16, uvScaleU: depth * 0.4, uvScaleV: vol.h * 0.4 }
      );
    }

    // Vertical Parota Brise-Soleil fins on middle 3 volumes (skip central entrance opening)
    const mbFn = poolWood.get(6000);
    for (let vi = 1; vi <= 3; vi++) {
      const vol = volumes[vi];
      for (let fx = vol.x0 + 0.8; fx <= vol.x1 - 0.8; fx += 0.95) {
        if (hasMainEntrance && Math.abs(fx) < 2.6) continue;
        mbFn.addCylinder(
          fx,
          3.8,
          zFront + frontSign * 0.22,
          0.05,
          0.05,
          vol.h - 4.0,
          6,
          colParotaLight,
          { groundY: 3.8, capTop: false, capBottom: false }
        );
      }
    }

    // Helper: balcony with stone slab, warm cove, wrought-iron railing & planter
    const addBalcony = (bx, by, bz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const mbSt = poolStone.get(220);
      const mbGl = poolGlass.get(120);
      const mbMt = poolMetal.get(900);
      const mbPl = poolPlant.get(500);
      const mbOl = poolGlow.get(120);

      mbGl.addBox(bx + nx * 0.04, by + 1.12, bz + nz * 0.04, 1.95, 2.08, 0.08, colAmber, { yaw, groundY: by });
      mbMt.addBox(bx + nx * 0.07, by + 1.12, bz + nz * 0.07, 0.07, 2.08, 0.12, colBronze, { yaw, groundY: by });
      mbSt.addBox(bx + nx * 0.48, by + 0.08, bz + nz * 0.48, 2.40, 0.16, 0.94, colLimestone, { yaw, groundY: by });
      mbOl.addBox(bx + nx * 0.80, by - 0.01, bz + nz * 0.80, 2.0, 0.02, 0.05, colAmber, {
        yaw,
        groundY: by - 0.1,
        aoStrength: 0.03,
      });

      // Balcony planter box
      const plX = bx + nx * 0.72 + nz * 0.72;
      const plZ = bz + nz * 0.72 - nx * 0.72;
      mbSt.addBox(plX, by + 0.30, plZ, 0.76, 0.32, 0.30, colTerracotta, { yaw, groundY: by });
      mbPl.addSphere(plX, by + 0.54, plZ, 0.24, 0.18, 0.20, 5, 6, colLeaf, { groundY: by + 0.3 });

      // Wrought-iron rail & pickets
      const rxL = bx + nx * 0.90 - nz * 1.12;
      const rzL = bz + nz * 0.90 + nx * 1.12;
      const rxR = bx + nx * 0.90 + nz * 1.12;
      const rzR = bz + nz * 0.90 - nx * 1.12;
      const bxL = bx + nx * 0.06 - nz * 1.12;
      const bzL = bz + nz * 0.06 + nx * 1.12;
      const bxR = bx + nx * 0.06 + nz * 1.12;
      const bzR = bz + nz * 0.06 - nx * 1.12;

      mbMt.addTube(
        [[bxL, by + 0.98, bzL], [rxL, by + 0.98, rzL], [rxR, by + 0.98, rzR], [bxR, by + 0.98, bzR]],
        0.024,
        5,
        colIron,
        { groundY: by }
      );
      for (let sp = -3; sp <= 3; sp++) {
        const t = (sp + 3) / 6;
        mbMt.addCylinder(
          rxL + (rxR - rxL) * t,
          by + 0.16,
          rzL + (rzR - rzL) * t,
          0.015,
          0.015,
          0.82,
          5,
          colIron,
          { groundY: by, capTop: false, capBottom: false }
        );
      }
    };

    const addGroundBay = (wx, wz, nx, nz, isPorton = false) => {
      const yaw = Math.atan2(nx, nz);
      if (isPorton) {
        poolWood.get(200).addBox(wx + nx * 0.06, 1.56, wz + nz * 0.06, 3.80, 2.75, 0.12, colParota, { yaw, groundY: 0.16 });
        poolStone.get(200).addBox(wx + nx * 0.14, 3.04, wz + nz * 0.14, 4.18, 0.24, 0.32, colCantera, { yaw, groundY: 2.9 });
      } else {
        poolGlass.get(120).addBox(wx + nx * 0.04, 1.85, wz + nz * 0.04, 2.40, 2.65, 0.08, colAmber, { yaw, groundY: 0.16 });
        poolMetal.get(200).addBox(wx + nx * 0.44, 3.30, wz + nz * 0.44, 2.66, 0.12, 0.86, colIron, { yaw, groundY: 3.1 });
        poolStone.get(120).addBox(wx + nx * 0.12, 0.35, wz + nz * 0.12, 2.55, 0.36, 0.22, colCantera, { yaw, groundY: 0.16 });
      }
    };

    // Ground bays & portones on street-front & rear
    addGroundBay(-21.5, zFront, 0, frontSign, true);
    addGroundBay(21.5, zFront, 0, frontSign, true);
    for (const x of [-15.0, -10.5, -5.2, 5.2, 10.5, 15.0]) {
      addGroundBay(x, zFront, 0, frontSign, false);
    }
    if (!hasMainEntrance) {
      addGroundBay(0.0, zFront, 0, frontSign, false);
    }
    addGroundBay(0.0, zBack, 0, -frontSign, true);

    // Balconies on street-front & rear upper stories
    const balcXs = [-25.0, -20.0, -14.8, -9.8, -4.6, 0.0, 4.6, 9.8, 14.8, 20.0, 25.0];
    for (const x of balcXs) {
      const vol = volumes.find((v) => x >= v.x0 && x <= v.x1) || volumes[2];
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (hasMainEntrance && Math.abs(x) < 2.8 && fy < 5.0) continue;
        addBalcony(x, fy, zFront, 0, frontSign);
        if (f % 2 === 1 || Math.abs(x) < 12.0) {
          addBalcony(x, fy, zBack, 0, -frontSign);
        }
      }
      if (Math.abs(x) > 3.2) addGroundBay(x, zBack, 0, -frontSign, false);
    }

    // Side facades (-X and +X)
    for (const z of [zMin + 6.5, zMid, zMax - 6.5]) {
      addGroundBay(-28.0, z, -1, 0, false);
      addGroundBay(28.0, z, 1, 0, false);
      addBalcony(-28.0, 0.16 + 3.4, z, -1, 0);
      addBalcony(28.0, 0.16 + 3.4, z, 1, 0);
    }

    nodeMap.set(grpName, scene.addNode({ name: grpName, mesh: grp.index }));
  };

  // =========================================================================
  // 5. North_Facade_Block_Stepped & 6. South_Facade_Block_Stepped
  // =========================================================================
  buildFacadeBlock("North_Facade_Block_Stepped", northVolumes, -14.0, -42.0, true);
  buildFacadeBlock("South_Facade_Block_Stepped", southVolumes, 14.0, 42.0, false);

  // =========================================================================
  // 7. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerraWood, "pdh_azotea_decks");
    const poolParapet = createPrimPool(grp, matFacade, "pdh_azotea_parapets");
    const poolStone = createPrimPool(grp, matStone, "pdh_azotea_copings");
    const poolMetal = createPrimPool(grp, matMetal, "pdh_azotea_solar_hvac");
    const poolGlass = createPrimPool(grp, matGlass, "pdh_azotea_skylights");

    const buildAzoteas = (volumes, zMin, zMax) => {
      const zMid = (zMin + zMax) * 0.5;
      const depth = zMax - zMin;
      for (let vi = 0; vi < volumes.length; vi++) {
        const vol = volumes[vi];
        const w = vol.x1 - vol.x0;
        const cx = (vol.x0 + vol.x1) * 0.5;
        const ry = 0.16 + vol.h;

        // Waterproofed slightly pitched elastomeric / terracotta deck
        addParametricPatch(
          poolDeck,
          14,
          14,
          (u, v) => [
            vol.x0 + 0.28 + u * (w - 0.56),
            ry + 0.04 + 0.06 * Math.hypot(u - 0.5, v - 0.5),
            zMin + 0.28 + v * (depth - 0.56),
          ],
          vol.whiteRoof ? colIvory : colTerracotta,
          { groundY: ry, uvScaleU: 5, uvScaleV: 8 }
        );

        // Parapet walls & travertine coping caps
        const mbP = poolParapet.get(800);
        const mbS = poolStone.get(1000);
        const ph = 0.96;
        mbP.addBox(cx, ry + ph * 0.5, zMax - 0.14, w, ph, 0.28, vol.col, { groundY: ry });
        mbP.addBox(cx, ry + ph * 0.5, zMin + 0.14, w, ph, 0.28, vol.col, { groundY: ry });
        mbP.addBox(vol.x0 + 0.14, ry + ph * 0.5, zMid, 0.28, ph, depth - 0.4, vol.col, { groundY: ry });
        mbP.addBox(vol.x1 - 0.14, ry + ph * 0.5, zMid, 0.28, ph, depth - 0.4, vol.col, { groundY: ry });
        mbS.addBox(cx, ry + ph + 0.05, zMax - 0.14, w + 0.08, 0.08, 0.36, colLimestone, { groundY: ry });
        mbS.addBox(cx, ry + ph + 0.05, zMin + 0.14, w + 0.08, 0.08, 0.36, colLimestone, { groundY: ry });

        // Tilted zero-blue solar water heater / PV array
        addParametricPatch(
          poolMetal,
          10,
          4,
          (u, v) => [
            cx - w * 0.32 + u * (w * 0.64),
            ry + 0.28 + 0.46 * (1.0 - (v * 2) % 1),
            zMid - 6.0 + v * 3.8,
          ],
          (u) => (Math.floor(u * 10) % 2 === 0 ? colParota : colIron),
          { groundY: ry, uvScaleU: 5, uvScaleV: 2 }
        );

        // Skylight pyramid
        mbS.addBox(cx, ry + 0.20, zMid + 2.5, 2.8, 0.32, 3.2, colLimestone, { groundY: ry });
        poolGlass.get(600).addLathe(cx, ry + 0.36, zMid + 2.5, [[1.6, 0], [0.95, 0.42], [0.0, 0.78]], 4, colAmber, {
          phase: Math.PI * 0.25,
          groundY: ry + 0.35,
        });

        // Screened HVAC unit
        const mbMt = poolMetal.get(2000);
        mbMt.addBox(cx - w * 0.24, ry + 0.50, zMid - 1.2, 1.9, 0.90, 1.4, colIvory, { groundY: ry });
        mbMt.addRing(cx - w * 0.24, ry + 0.96, zMid - 1.2, 0.22, 0.42, 0.05, 12, colIron, { groundY: ry + 0.9 });

        // Tinaco water tank on steel base
        mbMt.addBox(cx + w * 0.24, ry + 0.26, zMid - 1.2, 1.15, 0.44, 1.15, colIron, { groundY: ry });
        mbS.addLathe(
          cx + w * 0.24,
          ry + 0.48,
          zMid - 1.2,
          [[0.48, 0], [0.52, 0.38], [0.48, 0.70], [0.52, 0.98], [0.20, 1.28], [0.0, 1.34]],
          14,
          vi % 2 === 0 ? colCharcoal : colCantera,
          { groundY: ry + 0.45 }
        );
      }
    };

    buildAzoteas(northVolumes, -42.0, -14.0);
    buildAzoteas(southVolumes, 14.0, 42.0);

    nodeMap.set(
      "Terracotta_White_Azoteas_Parapets",
      scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index })
    );
  }

  // =========================================================================
  // 8. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "pdh_lamps_bollards_posts");
    const poolWood = createPrimPool(grp, matTerraWood, "pdh_benches_slats");
    const poolStone = createPrimPool(grp, matStone, "pdh_wayfinding_plinths");
    const poolGlow = createPrimPool(grp, matWarmGlow, "pdh_lamp_heads_oled");

    const mbMt = poolMetal.get(12000);
    const mbWd = poolWood.get(3000);
    const mbSt = poolStone.get(2000);
    const mbGl = poolGlow.get(4000);

    // 16 Cast-bronze streetlamp standards along North & South sidewalks + median
    const addLamp = (lx, lz, armDirZ) => {
      mbMt.addLathe(lx, 0.16, lz, [[0.20, 0], [0.18, 0.24], [0.11, 0.52], [0.08, 4.4]], 12, colIron, { groundY: 0.16 });
      mbMt.addTube([[lx, 4.48, lz], [lx, 4.86, lz + armDirZ * 0.55], [lx, 4.76, lz + armDirZ * 1.1]], 0.03, 7, colBronze, {
        groundY: 4.4,
      });
      mbGl.addLathe(
        lx,
        4.40,
        lz + armDirZ * 1.1,
        [[0.0, 0.0], [0.16, 0.12], [0.20, 0.28], [0.10, 0.38], [0.0, 0.40]],
        12,
        colAmber,
        { groundY: 4.3, aoStrength: 0.03 }
      );
    };

    for (const lx of [-24.5, -12.0, -4.8, 4.8, 12.0, 24.5]) {
      addLamp(lx, -9.8, 1);
      addLamp(lx, 9.8, -1);
    }
    for (const mx of [-15.5, -5.2, 5.2, 15.5]) {
      mbMt.addLathe(mx, 0.16, 0.0, [[0.20, 0], [0.18, 0.24], [0.10, 0.52], [0.08, 4.6]], 12, colIron, { groundY: 0.16 });
      for (const dz of [-1, 1]) {
        mbMt.addTube([[mx, 4.68, 0.0], [mx, 5.04, dz * 0.55], [mx, 4.94, dz * 1.0]], 0.028, 6, colBronze, { groundY: 4.6 });
        mbGl.addSphere(mx, 4.82, dz * 1.0, 0.16, 0.12, 0.16, 6, 8, colAmber, { groundY: 4.6, aoStrength: 0.03 });
      }
    }

    // 24 Pedestrian safety bollards along both boulevard curbs (skip entrance X=0 & driveways X=±21.5)
    for (const bx of [-27.5, -17.5, -13.5, -9.2, -5.6, 5.6, 9.2, 13.5, 17.5, 27.5]) {
      for (const bz of [-9.45, 9.45]) {
        mbMt.addCylinder(bx, 0.16, bz, 0.085, 0.08, 0.82, 10, colCharcoal, { groundY: 0.16 });
        mbGl.addRing(bx, 0.84, bz, 0.068, 0.086, 0.06, 10, colAmber, { groundY: 0.8, aoStrength: 0.03 });
      }
    }

    // 8 Parota-slatted benches along North & South promenades
    for (const bx of [-18.2, -6.4, 6.4, 18.2]) {
      for (const bz of [-12.6, 12.6]) {
        mbWd.addBox(bx, 0.54, bz, 2.0, 0.09, 0.56, colParotaLight, { groundY: 0.16 });
        mbMt.addBox(bx - 0.80, 0.34, bz, 0.10, 0.34, 0.52, colIron, { groundY: 0.16 });
        mbMt.addBox(bx + 0.80, 0.34, bz, 0.10, 0.34, 0.52, colIron, { groundY: 0.16 });
      }
    }

    // Boulevard street-sign blades & architectural wayfinding totems
    for (const sx of [-28.2, 28.2]) {
      mbSt.addBox(sx, 0.36, -10.4, 0.90, 0.40, 0.34, colCantera, { groundY: 0.16 });
      mbMt.addBox(sx, 1.56, -10.4, 0.72, 2.05, 0.14, colIron, { groundY: 0.5 });
      mbGl.addBox(sx, 2.18, -10.32, 0.56, 0.12, 0.03, colOrange, { groundY: 2.0, aoStrength: 0.03 });
      // Street name blade post at South corner
      mbMt.addCylinder(sx, 0.16, 10.4, 0.055, 0.05, 3.1, 8, colIron, { groundY: 0.16 });
      mbMt.addBox(sx + (sx < 0 ? 0.55 : -0.55), 3.10, 10.4, 1.25, 0.24, 0.06, colBronze, { groundY: 2.9 });
      mbGl.addBox(sx + (sx < 0 ? 0.55 : -0.55), 3.10, 10.36, 1.12, 0.10, 0.02, colAmber, { groundY: 2.9, aoStrength: 0.03 });
    }

    nodeMap.set(
      "Streetlamps_Bollards_Signage",
      scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index })
    );
  }

  // =========================================================================
  // 9. entrance_main (True Open +Z Portal & 6.0m-Deep Furnished Hollow Vestibule)
  //    Located on North_Facade_Block_Stepped +Z face at (localX = 0.0, localZ = -14.0)
  //    Clear walkable opening: X in [-1.80, +1.80] (3.60m >= 2.8m) x Y in [0.16, 4.06] (3.90m >= 3.4m)
  //    Hollow vestibule:       X in [-5.2, +5.2], Z in [-20.0, -14.0] (6.00m >= 4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStone, "pdh_entrance_stone");
    const poolWood = createPrimPool(grp, matTerraWood, "pdh_entrance_parota");
    const poolMetal = createPrimPool(grp, matMetal, "pdh_entrance_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "pdh_entrance_doors");
    const poolGlow = createPrimPool(grp, matWarmGlow, "pdh_entrance_oled");

    const fz = -14.0;
    const mbSt = poolStone.get(6000);
    const mbWd = poolWood.get(4000);
    const mbMt = poolMetal.get(4000);
    const mbGl = poolGlass.get(1500);
    const mbGlw = poolGlow.get(3000);

    // Exterior threshold mat
    mbSt.addBox(0.0, 0.164, fz + 0.45, 4.6, 0.014, 1.2, colLimestone, { groundY: 0.16 });

    // Sculpted flanking jambs & fluted cantera columns (clear opening between jambs = 3.60m!)
    for (const side of [-1, 1]) {
      mbSt.addBox(side * 1.96, 2.12, fz - 0.12, 0.30, 3.92, 0.72, colLimestone, { groundY: 0.16 });
      mbSt.addCylinder(side * 2.26, 0.16, fz + 0.36, 0.30, 0.27, 3.96, 20, colCantera, {
        flutes: 12,
        fluteDepth: 0.08,
        rings: 4,
        groundY: 0.16,
      });
      // Swung-open pivot glass doors parked flush against interior jambs
      const dx = side * 1.72;
      mbGl.addBox(dx, 2.02, fz - 0.85, 0.05, 3.62, 1.48, colAmber, { groundY: 0.16 });
      mbMt.addBox(dx, 2.02, fz - 1.60, 0.07, 3.66, 0.07, colBronze, { groundY: 0.16 });
      mbMt.addCylinder(dx - side * 0.08, 1.15, fz - 1.35, 0.018, 0.018, 1.50, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered bronze & parota-slat marquee canopy strictly above Y = 4.08m!
    mbMt.addBox(0.0, 4.26, fz + 0.95, 5.60, 0.34, 2.30, colIron, { groundY: 4.06 });
    mbWd.addBox(0.0, 4.50, fz + 0.95, 5.76, 0.14, 2.42, colParota, { groundY: 4.2 });
    for (let s = -11; s <= 11; s++) {
      mbWd.addBox(s * 0.23, 4.08, fz + 0.95, 0.10, 0.05, 2.12, colParotaLight, { groundY: 4.06 });
    }
    mbMt.addBox(0.0, 4.78, fz + 2.08, 3.80, 0.40, 0.10, colIron, { groundY: 4.4 });
    mbGlw.addBox(0.0, 4.78, fz + 2.14, 3.56, 0.22, 0.03, colOrange, { groundY: 4.4, aoStrength: 0.02 });

    // Hollow 6.0m-deep furnished vestibule (X: -5.2..+5.2, Z: -20.0..-14.0)
    addParametricPatch(
      poolStone,
      20,
      14,
      (u, v) => [-5.2 + u * 10.4, 0.164, fz - v * 6.0],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 6)) % 2 === 0 ? colLimestone : colCantera),
      { groundY: 0.16, uvScaleU: 5.2, uvScaleV: 3.0 }
    );
    // Wave-ribbed parota ceiling (Y = 4.28..4.52m)
    addParametricPatch(
      poolWood,
      24,
      10,
      (u, v) => [-5.2 + u * 10.4, 4.30 + 0.18 * Math.sin(u * Math.PI * 8), fz - 6.0 + v * 6.0],
      colParotaLight,
      { groundY: 4.0, uvScaleU: 5, uvScaleV: 3 }
    );

    // Vestibule perimeter walls (West, East, Rear)
    mbSt.addBox(-5.10, 2.28, fz - 3.0, 0.20, 4.24, 6.0, colLimestone, { groundY: 0.16 });
    mbSt.addBox(5.10, 2.28, fz - 3.0, 0.20, 4.24, 6.0, colLimestone, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.28, fz - 5.90, 10.4, 4.24, 0.20, colParota, { groundY: 0.16 });

    // Concierge desk on West & lounge bench on East (leaving central 3.6m walkway wide open)
    mbSt.addCylinder(-3.6, 0.16, fz - 3.2, 0.92, 0.92, 1.04, 16, colCantera, { flutes: 10, fluteDepth: 0.06, groundY: 0.16 });
    mbWd.addCylinder(-3.6, 1.20, fz - 3.2, 1.02, 1.02, 0.07, 16, colParota, { groundY: 1.1 });
    mbWd.addBox(3.6, 0.42, fz - 3.2, 0.85, 0.46, 2.80, colTerracotta, { groundY: 0.16 });
    mbSt.addCylinder(2.5, 0.16, fz - 3.2, 0.50, 0.46, 0.38, 14, colLimestone, { groundY: 0.16 });

    // Twin bronze elevator doors at rear wall (Z = -19.72)
    for (const ex of [-1.40, 1.40]) {
      mbMt.addBox(ex, 1.56, fz - 5.74, 1.42, 2.76, 0.12, colBronze, { groundY: 0.16 });
      mbMt.addBox(ex, 1.54, fz - 5.66, 1.16, 2.60, 0.05, colIron, { groundY: 0.16 });
    }
    mbGlw.addBox(0.0, 3.28, fz - 5.72, 4.80, 0.06, 0.06, colAmber, { groundY: 3.1, aoStrength: 0.02 });

    // Twin concentric warm OLED halo chandeliers inside vestibule
    for (const cz of [fz - 1.8, fz - 4.2]) {
      mbMt.addCylinder(0.0, 3.55, cz, 0.024, 0.024, 0.72, 8, colBronze, { groundY: 3.4 });
      mbGlw.addRing(0.0, 3.50, cz, 0.66, 0.76, 0.06, 20, colAmber, { groundY: 3.4, aoStrength: 0.02 });
      mbGlw.addRing(0.0, 3.30, cz, 0.34, 0.42, 0.05, 18, colOrange, { groundY: 3.2, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Build ordered children for root node (every non-root requiredPart + entrance_main)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const allChildNames = nonRootParts.includes("entrance_main")
    ? [...nonRootParts]
    : [...nonRootParts, "entrance_main"];

  const orderedChildren = allChildNames.map((partName) => {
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
    parts: [rootName, ...allChildNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: -14,
        widthM: 3.6,
        heightM: 3.9,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC136();
