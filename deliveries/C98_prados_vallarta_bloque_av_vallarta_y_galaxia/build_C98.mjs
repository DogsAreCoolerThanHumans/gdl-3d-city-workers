#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C98
 * Prados Vallarta Bloque Av Vallarta y Galaxia (Zapopan / Guadalajara, Jalisco)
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
const SHARD_ID = "C98";
const BUILDER_NAME = "build_C98.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Vallarta";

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

  const stride = nu + 1;
  const vIds = new Int32Array((nu + 1) * (nv + 1));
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

function buildAgaveCluster(mb, cx, y0, cz, scale, colLeaf, seed = 1) {
  let state = (seed >>> 0) || 1;
  const rand = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const blades = 8;
  for (let i = 0; i < blades; i++) {
    const ang = (Math.PI * 2 * i) / blades + (rand() - 0.5) * 0.28;
    const len = (0.42 + rand() * 0.16) * scale;
    const h = (0.28 + rand() * 0.18) * scale;
    const w = 0.08 * scale;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const px = -sa * w;
    const pz = ca * w;
    const bL = [cx + px * 0.5, y0, cz + pz * 0.5];
    const bR = [cx - px * 0.5, y0, cz - pz * 0.5];
    const mL = [cx + ca * len * 0.55 + px, y0 + h * 0.62, cz + sa * len * 0.55 + pz];
    const mR = [cx + ca * len * 0.55 - px, y0 + h * 0.62, cz + sa * len * 0.55 - pz];
    const tip = [cx + ca * len, y0 + h * 0.92, cz + sa * len];
    const cBlade = shadeColor(colLeaf, 0.88 + rand() * 0.24);
    mb.addFlatQuad(bL, bR, mR, mL, cBlade, { groundY: y0, aoStrength: 0.22 });
    mb.addFlatQuad(mL, mR, tip, tip, shadeColor(cBlade, 1.08), { groundY: y0, aoStrength: 0.16 });
  }
}

function buildC98() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C98_Prados_Vallarta_Av_Vallarta_Y_Galaxia");

  // Warm Zero-Blue Guadalajara / Prados Vallarta PBR Materials
  const matRoad = scene.addMaterial("Asfalto_Empedrado_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Cantera_Banqueta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matFacade = scene.addMaterial("Fachadas_Prados_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Parota_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.60,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Bronce_Luminarias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Jacaranda_Primavera_Jade", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Acentos_Ambar_OLED_CeroAzul", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.52, 0.10],
    doubleSided: true,
  });
  const matTactile = scene.addMaterial("Pavimento_Tactil_Amarillo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
  });

  // Palette derived from WORK_QUEUE paletteHexes (strictly Zero-Blue!)
  const colCream = hexToLinear("#E8DEC8");
  const colLimestone = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colTerraDeep = hexToLinear("#964F2E");
  const colIvory = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colAsphalt = hexToLinear("#32302E");
  const colCobbleDark = hexToLinear("#52473F");
  const colCobbleWarm = hexToLinear("#6B5B4E");
  const colSidewalk = hexToLinear("#CFC6B8");
  const colSidewalkAlt = hexToLinear("#C4B9A9");
  const colCurb = hexToLinear("#57524C");
  const colParota = hexToLinear("#73482B");
  const colParotaLight = hexToLinear("#9C663F");
  const colIronDark = hexToLinear("#2A2623");
  const colBronze = hexToLinear("#9B6F3E");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3E7B54");
  const colSoil = hexToLinear("#45352A");
  // Warm plum-lavender Jacaranda (r > b, strictly Zero-Blue!)
  const colJacaranda = hexToLinear("#985C84");
  const colJacarandaAlt = hexToLinear("#AE6F96");
  const colPrimavera = hexToLinear("#EDB132");
  const colPrimaveraAlt = hexToLinear("#DF9826");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colYellowTact = hexToLinear("#EFA928");
  const colWarmGlass = hexToLinear("#8C7254");
  const colSolarPanel = hexToLinear("#35302D");

  // Exact Spatial Coordinate Plan:
  //   Parcel: X in [-34.0, +34.0] (68.0m), Z in [-46.0, +46.0] (92.0m), base Y = 0.0000 m
  //   Roadways:
  //     +Z Av. Vallarta half-avenue:  Z in [+39.0, +46.0] (7.0m wide)
  //     Central Calle Galaxia:        Z in [-4.0, +4.0]   (8.0m wide)
  //     -Z North perimeter street:    Z in [-46.0, -38.5] (7.5m wide)
  //     -X West access lane:          X in [-34.0, -31.0] (3.0m wide)
  //     +X East access lane:          X in [+31.0, +34.0] (3.0m wide)
  //   Raised 0.160m Concrete Banquetas:
  //     South Island: X in [-31.0, +31.0], Z in [+4.0, +39.0]
  //     North Island: X in [-31.0, +31.0], Z in [-38.5, -4.0]
  //   Building Footprints:
  //     South Block (5 stepped vols): X in [-28.0, +28.0], Z in [+7.5, +34.5]
  //       -> +Z Av. Vallarta facade strictly at Z = +34.50 m!
  //       -> entrance_main centered at (localX = 0.0, localZ = +34.50)
  //          Clear opening: 3.56m wide (X in [-1.78, +1.78]) x 3.92m tall (Y in [0.16, 4.08])
  //          Hollow foyer:  X in [-5.2, +5.2], Z in [+28.3, +34.5] (6.20m deep!)
  //     North Block (5 stepped vols): X in [-28.0, +28.0], Z in [-34.5, -7.5]

  const drivewayDefs = [
    // South block +Z Av. Vallarta (clear of entrance_main X=0)
    { id: "sv_w", block: "south", side: "+Z", cx: -22.5, halfW: 2.1, zCurb: 39.0, zWall: 34.5, dirZ: -1 },
    { id: "sv_e", block: "south", side: "+Z", cx: 22.5, halfW: 2.1, zCurb: 39.0, zWall: 34.5, dirZ: -1 },
    // South block -Z Calle Galaxia
    { id: "sg_w", block: "south", side: "-Z", cx: -12.0, halfW: 2.0, zCurb: 4.0, zWall: 7.5, dirZ: 1 },
    { id: "sg_e", block: "south", side: "-Z", cx: 12.8, halfW: 2.0, zCurb: 4.0, zWall: 7.5, dirZ: 1 },
    // North block -Z North street
    { id: "nn_w", block: "north", side: "-Z", cx: -11.5, halfW: 2.1, zCurb: -38.5, zWall: -34.5, dirZ: 1 },
    { id: "nn_e", block: "north", side: "-Z", cx: 12.0, halfW: 2.1, zCurb: -38.5, zWall: -34.5, dirZ: 1 },
  ];

  const cornerDefs = [
    { x: -31.0, z: 39.0, sx: -1, sz: 1 },
    { x: 31.0, z: 39.0, sx: 1, sz: 1 },
    { x: -31.0, z: 4.0, sx: -1, sz: -1 },
    { x: 31.0, z: 4.0, sx: 1, sz: -1 },
    { x: -31.0, z: -4.0, sx: -1, sz: 1 },
    { x: 31.0, z: -4.0, sx: 1, sz: 1 },
    { x: -31.0, z: -38.5, sx: -1, sz: -1 },
    { x: 31.0, z: -38.5, sx: 1, sz: -1 },
  ];

  const southVolumes = [
    { name: "sv_west_cafe", x0: -28.0, x1: -17.6, z0: 7.5, z1: 34.5, h: 8.2, floors: 2, col: colTerracotta, trim: colCream, terraRoof: true, pitchedEave: true, arcade: false },
    { name: "sv_west_resid", x0: -17.6, x1: -7.6, z0: 7.5, z1: 34.5, h: 13.6, floors: 4, col: colLimestone, trim: colIvory, terraRoof: false, pitchedEave: false, arcade: true },
    { name: "sv_central_tower", x0: -7.6, x1: 7.6, z0: 7.5, z1: 34.5, h: 16.4, floors: 5, col: colIvory, trim: colLimestone, terraRoof: false, pitchedEave: false, arcade: false, isMain: true },
    { name: "sv_east_suites", x0: 7.6, x1: 18.0, z0: 7.5, z1: 34.5, h: 13.2, floors: 4, col: colCream, trim: colTerracotta, terraRoof: false, pitchedEave: false, arcade: true },
    { name: "sv_east_bistro", x0: 18.0, x1: 28.0, z0: 7.5, z1: 34.5, h: 10.4, floors: 3, col: colLimestone, trim: colTerracotta, terraRoof: true, pitchedEave: true, arcade: false },
  ];

  const northVolumes = [
    { name: "nv_west_casas", x0: -28.0, x1: -17.0, z0: -34.5, z1: -7.5, h: 10.2, floors: 3, col: colIvory, trim: colTerracotta, terraRoof: true, pitchedEave: true, arcade: false },
    { name: "nv_west_tower", x0: -17.0, x1: -6.0, z0: -34.5, z1: -7.5, h: 16.0, floors: 5, col: colLimestone, trim: colCharcoal, terraRoof: false, pitchedEave: false, arcade: false },
    { name: "nv_central_patio", x0: -6.0, x1: 6.4, z0: -34.5, z1: -7.5, h: 7.6, floors: 2, col: colTerracotta, trim: colCream, terraRoof: true, pitchedEave: true, arcade: true },
    { name: "nv_east_office", x0: 6.4, x1: 17.4, z0: -34.5, z1: -7.5, h: 13.4, floors: 4, col: colIvory, trim: colCharcoal, terraRoof: false, pitchedEave: false, arcade: false },
    { name: "nv_east_corner", x0: 17.4, x1: 28.0, z0: -34.5, z1: -7.5, h: 10.6, floors: 3, col: colCream, trim: colTerracotta, terraRoof: true, pitchedEave: true, arcade: false },
  ];

  // Helper checking whether (x, z) lies inside a driveway apron cutout
  function inDrivewayCut(x, z, margin = 0.0) {
    for (const d of drivewayDefs) {
      if (Math.abs(x - d.cx) <= d.halfW + margin) {
        const zMin = Math.min(d.zCurb, d.zWall);
        const zMax = Math.max(d.zCurb, d.zWall);
        if (z >= zMin - 0.02 && z <= zMax + 0.02) return d;
      }
    }
    return null;
  }

  function inCornerRamp(x, z) {
    for (const c of cornerDefs) {
      if (Math.abs(x - c.x) <= 2.3 && Math.abs(z - c.z) <= 2.3) return c;
    }
    return null;
  }

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (base asphalt Y=0.000 + roads + 0.160m raised banquetas & beveled curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matRoad, "c98_road_asphalt_cobble");
    const poolWalk = createPrimPool(grp, matConcrete, "c98_banqueta_016m");
    const poolMark = createPrimPool(grp, matTactile, "c98_road_markings");
    const poolIron = createPrimPool(grp, matIron, "c98_manhole_covers");

    // Continuous parcel base plate anchored strictly at Y = 0.0000 m
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned Av. Vallarta (+Z: Z in 39.0..46.0)
    addParametricPatch(
      poolRoad,
      48,
      6,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 46.0 - v * 7.0;
        const crown = 0.018 * Math.sin(v * Math.PI);
        return [x, 0.016 + crown, z];
      },
      (u, v) => (v > 0.84 ? colCobbleDark : ((Math.floor(u * 24) + Math.floor(v * 4)) % 2 === 0 ? colAsphalt : colCharcoal)),
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 3.5 }
    );

    // Central Calle Galaxia transversal cross-corridor (Z in -4.0..+4.0)
    addParametricPatch(
      poolRoad,
      48,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 4.0 - v * 8.0;
        const gutter = v < 0.14 || v > 0.86;
        const pillow = gutter ? 0.010 * Math.abs(Math.sin(u * Math.PI * 24)) : 0.020 * Math.sin(v * Math.PI);
        return [x, 0.016 + pillow, z];
      },
      (u, v) => ((v < 0.14 || v > 0.86) ? ((Math.floor(u * 24) % 2 === 0) ? colCobbleDark : colCobbleWarm) : colAsphalt),
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 4.0 }
    );

    // North perimeter street (-Z: Z in -46.0..-38.5)
    addParametricPatch(
      poolRoad,
      44,
      6,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -38.5 - v * 7.5;
        const crown = 0.016 * Math.sin(v * Math.PI);
        return [x, 0.016 + crown, z];
      },
      (u, v) => (v < 0.16 ? colCobbleDark : colAsphalt),
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 3.7 }
    );

    // West (-X: -34..-31) and East (+X: 31..34) cobble-shoulder service lanes
    for (const sx of [-1, 1]) {
      const xStart = sx < 0 ? -34.0 : 31.0;
      addParametricPatch(
        poolRoad,
        4,
        28,
        (u, v) => {
          const x = xStart + u * 3.0;
          const z = 39.0 - v * 77.5;
          const pillow = 0.012 * Math.abs(Math.sin(u * Math.PI * 2) * Math.sin(v * Math.PI * 14));
          return [x, 0.016 + pillow, z];
        },
        (u, v) => ((Math.floor(u * 2) + Math.floor(v * 14)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
        { groundY: 0.0, uvScaleU: 1.5, uvScaleV: 38.0 }
      );
    }

    // Crosswalks & dashed centerlines + storm drains
    const mbMk = poolMark.get(2000);
    for (const cx of [-29.0, 29.0]) {
      for (let k = 0; k < 6; k++) {
        mbMk.addBox(cx, 0.036, 40.0 + k * 0.92, 2.5, 0.012, 0.44, colIvory, { groundY: 0.0 });
        mbMk.addBox(cx, 0.036, -39.5 - k * 0.92, 2.5, 0.012, 0.44, colIvory, { groundY: 0.0 });
        mbMk.addBox(cx, 0.036, -2.6 + k * 1.04, 2.4, 0.012, 0.46, colIvory, { groundY: 0.0 });
      }
    }
    for (let k = 0; k < 6; k++) {
      mbMk.addBox(0.0, 0.036, -2.6 + k * 1.04, 2.4, 0.012, 0.46, colIvory, { groundY: 0.0 });
    }
    for (let d = -6; d <= 6; d++) {
      mbMk.addBox(d * 4.4, 0.037, 42.5, 2.2, 0.010, 0.16, colYellowTact, { groundY: 0.0 });
      mbMk.addBox(d * 4.4, 0.037, -42.2, 2.1, 0.010, 0.15, colYellowTact, { groundY: 0.0 });
      if (Math.abs(d) > 0) {
        mbMk.addBox(d * 4.2, 0.038, 0.0, 2.0, 0.010, 0.14, colAmber, { groundY: 0.0 });
      }
    }
    const mbIr = poolIron.get(800);
    for (const [mx, mz] of [[-18.0, 41.2], [0.0, 41.4], [18.0, 41.2], [-16.0, 1.8], [16.0, -1.8], [-12.0, -41.5], [12.0, -41.5]]) {
      mbIr.addCylinder(mx, 0.024, mz, 0.42, 0.40, 0.022, 12, colIronDark, { groundY: 0.0 });
    }

    // Raised 0.160m Concrete Banquetas with beveled curbs, recessed at corners & driveways
    const evalBanquetaY = (x, z) => {
      const drv = inDrivewayCut(x, z, 0.0);
      if (drv) {
        const span = Math.abs(drv.zWall - drv.zCurb);
        const t = clamp(Math.abs(z - drv.zCurb) / Math.max(0.1, span), 0, 1);
        return 0.020 + 0.140 * Math.pow(t, 0.85);
      }
      const cr = inCornerRamp(x, z);
      if (cr) {
        const tx = clamp(Math.abs(x - cr.x) / 2.3, 0, 1);
        const tz = clamp(Math.abs(z - cr.z) / 2.3, 0, 1);
        return 0.022 + 0.138 * Math.min(1, (tx + tz) * 0.72);
      }
      return 0.160;
    };

    const addBanquetaStrip = (x0, x1, z0, z1, nu, nv) => {
      addParametricPatch(
        poolWalk,
        nu,
        nv,
        (u, v) => {
          const x = x0 + u * (x1 - x0);
          const z = z1 - v * (z1 - z0);
          return [x, evalBanquetaY(x, z), z];
        },
        (u, v, p) => {
          if (p[1] < 0.148) return colSidewalkAlt;
          const tile = (Math.floor((x0 + u * (x1 - x0)) * 0.5) + Math.floor((z1 - v * (z1 - z0)) * 0.5)) % 2;
          return tile === 0 ? colSidewalk : colCream;
        },
        {
          groundY: 0.0,
          uvScaleU: (x1 - x0) * 0.5,
          uvScaleV: (z1 - z0) * 0.5,
          skipCell: (uMid, vMid) => {
            const x = x0 + uMid * (x1 - x0);
            const z = z1 - vMid * (z1 - z0);
            return inDrivewayCut(x, z, -0.10) !== null;
          },
        }
      );
    };

    // South Island Banquetas (~1m resolution near cutouts)
    addBanquetaStrip(-31.0, 31.0, 34.5, 39.0, 62, 5);   // +Z Av. Vallarta 4.5m main promenade
    addBanquetaStrip(-31.0, 31.0, 4.0, 7.5, 62, 4);      // -Z Galaxia south sidewalk
    addBanquetaStrip(-31.0, -28.0, 7.5, 34.5, 4, 18);    // -X west sidewalk
    addBanquetaStrip(28.0, 31.0, 7.5, 34.5, 4, 18);      // +X east sidewalk

    // North Island Banquetas
    addBanquetaStrip(-31.0, 31.0, -38.5, -34.5, 62, 4);  // -Z North street sidewalk
    addBanquetaStrip(-31.0, 31.0, -7.5, -4.0, 62, 4);    // +Z Galaxia north sidewalk
    addBanquetaStrip(-31.0, -28.0, -34.5, -7.5, 4, 18);  // -X west sidewalk
    addBanquetaStrip(28.0, 31.0, -34.5, -7.5, 4, 18);    // +X east sidewalk

    // Continuous gap-free two-step beveled perimeter curbs between corners & driveway cuts
    const mbCurb = poolWalk.get(1600);
    const addBeveledCurbAlongX = (zEdge, outwardZ, spans) => {
      for (const [xa, xb] of spans) {
        const len = xb - xa;
        if (len <= 0.05) continue;
        const cx = (xa + xb) * 0.5;
        mbCurb.addBox(cx, 0.068, zEdge - outwardZ * 0.11, len, 0.132, 0.22, colCurb, { groundY: 0.0 });
        mbCurb.addBox(cx, 0.148, zEdge - outwardZ * 0.14, len, 0.028, 0.16, shadeColor(colCurb, 1.18), { groundY: 0.12 });
      }
    };
    const addBeveledCurbAlongZ = (xEdge, outwardX, za, zb) => {
      const len = zb - za;
      const cz = (za + zb) * 0.5;
      mbCurb.addBox(xEdge - outwardX * 0.11, 0.068, cz, 0.22, 0.132, len, colCurb, { groundY: 0.0 });
      mbCurb.addBox(xEdge - outwardX * 0.14, 0.148, cz, 0.16, 0.028, len, shadeColor(colCurb, 1.18), { groundY: 0.12 });
    };

    // Av. Vallarta (+Z, cut out corners ±28.7..±31 and driveways ±22.5±2.15)
    addBeveledCurbAlongX(39.0, 1, [[-28.7, -24.65], [-20.35, 20.35], [24.65, 28.7]]);
    // Galaxia south (-Z, driveways -12.0±2.05 and +12.8±2.05)
    addBeveledCurbAlongX(4.0, -1, [[-28.7, -14.05], [-9.95, 10.75], [14.85, 28.7]]);
    // Galaxia north (+Z, no driveways)
    addBeveledCurbAlongX(-4.0, 1, [[-28.7, 28.7]]);
    // North street (-Z, driveways -11.5±2.15 and +12.0±2.15)
    addBeveledCurbAlongX(-38.5, -1, [[-28.7, -13.65], [-9.35, 9.85], [14.15, 28.7]]);
    // Side curbs between corner ramps
    addBeveledCurbAlongZ(-31.0, -1, 6.3, 36.7);
    addBeveledCurbAlongZ(31.0, 1, 6.3, 36.7);
    addBeveledCurbAlongZ(-31.0, -1, -36.2, -6.3);
    addBeveledCurbAlongZ(31.0, 1, -36.2, -6.3);

    // Inner sidewalk foundation plinth skirts beneath buildings (prevents hairline gaps)
    mbCurb.addBox(0, 0.08, 21.0, 56.0, 0.16, 27.0, colCurb, { groundY: 0.0 });
    mbCurb.addBox(0, 0.08, -21.0, 56.0, 0.16, 27.0, colCurb, { groundY: 0.0 });

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 ADA yellow tactile warning dome corner ramps + flared wings)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "c98_corner_ramps_concrete");
    const poolTact = createPrimPool(grp, matTactile, "c98_corner_tactile_domes");
    const poolGlow = createPrimPool(grp, matWarmOled, "c98_corner_curb_reflectors");

    for (const c of cornerDefs) {
      const mbR = poolRamp.get(512);
      const mbT = poolTact.get(2600);
      const mbG = poolGlow.get(120);

      // Sloped concrete ramp apron flush from banqueta edge to street gutter
      const inX = c.x - c.sx * 1.15;
      const inZ = c.z - c.sz * 1.15;
      mbR.addBox(inX, 0.085, inZ, 2.25, 0.09, 2.25, colIvory, { groundY: 0.0 });

      // Tactile yellow warning mat with raised 5x5 truncated warning dome grid
      const tx = c.x - c.sx * 1.12;
      const tz = c.z - c.sz * 1.12;
      mbT.addBox(tx, 0.138, tz, 1.48, 0.024, 1.48, colYellowTact, { groundY: 0.08, aoStrength: 0.08 });
      for (let ix = 0; ix < 5; ix++) {
        for (let iz = 0; iz < 5; iz++) {
          const dx = tx - 0.52 + ix * 0.26;
          const dz = tz - 0.52 + iz * 0.26;
          mbT.addCylinder(dx, 0.150, dz, 0.038, 0.024, 0.018, 6, colOrange, {
            groundY: 0.12,
            capBottom: false,
            aoStrength: 0.06,
          });
        }
      }

      // Flared wing curbs bounding the ADA ramp
      mbR.addBox(c.x - c.sx * 2.22, 0.12, c.z - c.sz * 1.12, 0.18, 0.12, 2.20, colCurb, { groundY: 0.02 });
      mbR.addBox(c.x - c.sx * 1.12, 0.12, c.z - c.sz * 2.22, 2.20, 0.12, 0.18, colCurb, { groundY: 0.02 });

      // Corner high-visibility amber reflector marker
      mbG.addBox(c.x - c.sx * 0.16, 0.085, c.z - c.sz * 0.16, 0.18, 0.06, 0.18, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (6 recessed sloped cochera aprons, flared cheeks, trench drains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcrete, "c98_driveway_aprons_concrete");
    const poolIron = createPrimPool(grp, matIron, "c98_driveway_trench_drains");
    const poolMark = createPrimPool(grp, matTactile, "c98_driveway_edge_markers");

    for (const d of drivewayDefs) {
      const span = Math.abs(d.zWall - d.zCurb);
      // Scored sloped apron from gutter (Y=0.020) up to building threshold (Y=0.160)
      addParametricPatch(
        poolConc,
        14,
        10,
        (u, v) => {
          const x = d.cx - d.halfW + u * (d.halfW * 2);
          const z = d.zCurb + d.dirZ * v * span;
          const groove = Math.abs(Math.sin(v * Math.PI * 10)) < 0.16 ? -0.004 : 0.0;
          const y = 0.022 + 0.138 * Math.pow(v, 0.90) + groove;
          return [x, y, z];
        },
        (u, v) => (v < 0.12 ? colCurb : (Math.floor(v * 10) % 2 === 0 ? colSidewalkAlt : colLimestone)),
        { groundY: 0.0, uvScaleU: d.halfW, uvScaleV: span * 0.5, flip: d.dirZ < 0 }
      );

      const mbC = poolConc.get(400);
      const mbI = poolIron.get(1200);
      const mbM = poolMark.get(240);

      // Sloped concrete wing walls/cheek curbs on left & right edges
      const zMid = (d.zCurb + d.zWall) * 0.5;
      for (const sx of [-1, 1]) {
        mbC.addBox(d.cx + sx * (d.halfW + 0.12), 0.105, zMid, 0.22, 0.125, span, colCurb, { groundY: 0.0 });
        mbM.addBox(d.cx + sx * (d.halfW + 0.06), 0.172, d.zCurb + d.dirZ * 0.55, 0.16, 0.022, 0.90, colYellowTact, { groundY: 0.15 });
      }

      // Linear cast-iron trench drain grate near building threshold
      const zDrain = d.zWall - d.dirZ * 0.52;
      mbI.addBox(d.cx, 0.145, zDrain, d.halfW * 1.92, 0.026, 0.30, colIronDark, { groundY: 0.12 });
      const nSlats = 9;
      for (let s = 0; s < nSlats; s++) {
        const sx = d.cx - d.halfW * 0.86 + (s / (nSlats - 1)) * (d.halfW * 1.72);
        mbI.addBox(sx, 0.160, zDrain, 0.12, 0.014, 0.24, colBronze, { groundY: 0.14 });
      }

      // Paired concrete curb wheel-stop bumpers at side entrance inside line
      for (const wx of [-0.9, 0.9]) {
        mbC.addBox(d.cx + wx, 0.185, d.zWall - d.dirZ * 0.18, 0.65, 0.055, 0.14, colCurb, { groundY: 0.15 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (18 strictly off-asphalt sidewalk tree pits + Jacaranda, Primavera & Jade canopies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "c98_tree_pits_stone");
    const poolGrate = createPrimPool(grp, matIron, "c98_tree_pit_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "c98_jacaranda_primavera_trees");
    const poolBark = createPrimPool(grp, matTerracotta, "c98_tree_pit_soil");

    const treePits = [
      // South Block Av. Vallarta main banqueta (Z = +37.0, clear of X=0 entrance & X=±22.5 aprons)
      { x: -14.6, z: 37.0, species: "jacaranda", h: 8.8, pitW: 1.9, pitD: 1.6 },
      { x: -6.8, z: 37.0, species: "primavera", h: 8.4, pitW: 1.9, pitD: 1.6 },
      { x: 6.8, z: 37.0, species: "primavera", h: 8.6, pitW: 1.9, pitD: 1.6 },
      { x: 14.6, z: 37.0, species: "jacaranda", h: 9.0, pitW: 1.9, pitD: 1.6 },
      // South Block Galaxia banqueta (Z = +5.75, clear of -12.0 & +12.8 aprons)
      { x: -23.0, z: 5.75, species: "primavera", h: 7.8, pitW: 1.7, pitD: 1.4 },
      { x: 0.4, z: 5.75, species: "jacaranda", h: 8.2, pitW: 1.7, pitD: 1.4 },
      { x: 23.0, z: 5.75, species: "ficus", h: 7.6, pitW: 1.7, pitD: 1.4 },
      // North Block Galaxia banqueta (Z = -5.75)
      { x: -22.5, z: -5.75, species: "jacaranda", h: 8.4, pitW: 1.7, pitD: 1.4 },
      { x: -10.0, z: -5.75, species: "ficus", h: 7.8, pitW: 1.7, pitD: 1.4 },
      { x: 10.0, z: -5.75, species: "primavera", h: 8.2, pitW: 1.7, pitD: 1.4 },
      { x: 22.5, z: -5.75, species: "jacaranda", h: 8.6, pitW: 1.7, pitD: 1.4 },
      // North Block North street banqueta (Z = -36.6, clear of -11.5 & +12.0 aprons)
      { x: -22.0, z: -36.6, species: "primavera", h: 8.0, pitW: 1.8, pitD: 1.5 },
      { x: 0.2, z: -36.6, species: "jacaranda", h: 8.4, pitW: 1.8, pitD: 1.5 },
      { x: 22.0, z: -36.6, species: "ficus", h: 7.9, pitW: 1.8, pitD: 1.5 },
      // East & West side banquetas (X = ±29.5, slim rectangular pits keeping pedestrian clearway)
      { x: -29.5, z: 21.0, species: "jacaranda", h: 8.2, pitW: 1.35, pitD: 2.1 },
      { x: 29.5, z: 21.0, species: "primavera", h: 8.1, pitW: 1.35, pitD: 2.1 },
      { x: -29.5, z: -21.0, species: "primavera", h: 8.0, pitW: 1.35, pitD: 2.1 },
      { x: 29.5, z: -21.0, species: "jacaranda", h: 8.3, pitW: 1.35, pitD: 2.1 },
    ];

    for (let i = 0; i < treePits.length; i++) {
      const p = treePits[i];
      const mbPit = poolPit.get(256);
      const mbGr = poolGrate.get(320);
      const mbSoil = poolBark.get(128);
      const mbTr = poolTrees.get(3200);

      // Raised cantera stone tree-well border walls (0.14m curb above banqueta)
      const t = 0.14;
      const wh = 0.16;
      const yc = 0.16 + wh * 0.5;
      mbPit.addBox(p.x, yc, p.z + p.pitD * 0.5 - t * 0.5, p.pitW, wh, t, colLimestone, { groundY: 0.16 });
      mbPit.addBox(p.x, yc, p.z - p.pitD * 0.5 + t * 0.5, p.pitW, wh, t, colLimestone, { groundY: 0.16 });
      mbPit.addBox(p.x - p.pitW * 0.5 + t * 0.5, yc, p.z, t, wh, p.pitD - t * 2, colLimestone, { groundY: 0.16 });
      mbPit.addBox(p.x + p.pitW * 0.5 - t * 0.5, yc, p.z, t, wh, p.pitD - t * 2, colLimestone, { groundY: 0.16 });

      // Soil bed & perforated cast-iron drainage ring grate
      mbSoil.addBox(p.x, 0.175, p.z, p.pitW - t * 2, 0.032, p.pitD - t * 2, colSoil, { groundY: 0.16 });
      const rGrate = Math.min(p.pitW, p.pitD) * 0.34;
      mbGr.addRing(p.x, 0.192, p.z, 0.24, rGrate, 0.022, 12, colIronDark, { groundY: 0.16 });

      // Groundcover ornamental agave tufts inside opposite corners of pit
      buildAgaveCluster(mbTr, p.x + p.pitW * 0.28, 0.19, p.z + p.pitD * 0.24, 0.72, colJade, 9800 + i * 17);
      buildAgaveCluster(mbTr, p.x - p.pitW * 0.28, 0.19, p.z - p.pitD * 0.24, 0.65, colFoliage, 9900 + i * 23);

      // Flowering canopy species (Jacaranda warm plum-lavender / Primavera golden-amber / Ficus jade green)
      const foliageCol = p.species === "jacaranda"
        ? (i % 2 === 0 ? colJacaranda : colJacarandaAlt)
        : p.species === "primavera"
          ? (i % 2 === 0 ? colPrimavera : colPrimaveraAlt)
          : colJade;

      mbTr.addTreeCluster(
        p.x,
        0.18,
        p.z,
        1,
        0.35,
        p.h,
        colParota,
        foliageCol,
        {
          seed: 980 + i * 53,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: 0.16,
        }
      );
      // Secondary accent blossom/foliage cluster crown for fuller Guadalajara avenue canopy
      mbTr.addSphere(p.x + (i % 2 === 0 ? 0.65 : -0.65), 0.18 + p.h * 0.74, p.z + (i % 3 === 0 ? 0.55 : -0.55), 1.35, 0.92, 1.25, 5, 6, shadeColor(foliageCol, 1.04), {
        groundY: 0.16,
      });
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // Shared Facade Helpers for North & South Stepped Prados Vallarta Blocks
  // =========================================================================
  function populateBlockFacades(grp, volumes, opts = {}) {
    const poolWall = createPrimPool(grp, matFacade, `${opts.prefix}_walls`);
    const poolStone = createPrimPool(grp, matConcrete, `${opts.prefix}_trim_slabs`);
    const poolTerra = createPrimPool(grp, matTerracotta, `${opts.prefix}_parota_fins`);
    const poolIron = createPrimPool(grp, matIron, `${opts.prefix}_balcony_iron`);
    const poolGlass = createPrimPool(grp, matGlass, `${opts.prefix}_windows`);
    const poolPlant = createPrimPool(grp, matBotanical, `${opts.prefix}_planter_greens`);
    const poolGlow = createPrimPool(grp, matWarmOled, `${opts.prefix}_warm_coves`);

    const isMainEntranceCut = (x, y, zFace) =>
      Boolean(opts.cutMainEntrance) && Math.abs(zFace - 34.5) < 0.25 && Math.abs(x) <= 1.84 && y <= 4.12;

    const addRecessedWindow = (wx, wy, wz, nx, nz, w = 1.9, h = 1.65) => {
      const yaw = Math.atan2(nx, nz);
      const mbGl = poolGlass.get(80);
      const mbIr = poolIron.get(360);
      const mbSt = poolStone.get(240);
      // Recessed glazing plane + bronze/charcoal frame mullions + proud stone sill & lintel
      mbGl.addBox(wx + nx * 0.03, wy, wz + nz * 0.03, w, h, 0.06, colWarmGlass, { yaw, groundY: wy - h * 0.5 });
      mbIr.addBox(wx + nx * 0.08, wy, wz + nz * 0.08, 0.06, h, 0.10, colIronDark, { yaw, groundY: wy - h * 0.5 });
      mbIr.addBox(wx + nx * 0.08, wy + h * 0.18, wz + nz * 0.08, w, 0.06, 0.10, colIronDark, { yaw, groundY: wy - h * 0.5 });
      mbSt.addBox(wx + nx * 0.15, wy - h * 0.5 - 0.08, wz + nz * 0.15, w + 0.24, 0.14, 0.28, colIvory, { yaw, groundY: wy - h * 0.5 });
      mbSt.addBox(wx + nx * 0.14, wy + h * 0.5 + 0.09, wz + nz * 0.14, w + 0.28, 0.16, 0.26, colLimestone, { yaw, groundY: wy + h * 0.5 });
      for (const sx of [-1, 1]) {
        mbSt.addBox(
          wx + nz * sx * (w * 0.5 + 0.08) + nx * 0.11,
          wy,
          wz - nx * sx * (w * 0.5 + 0.08) + nz * 0.11,
          0.14,
          h + 0.14,
          0.20,
          colCream,
          { yaw, groundY: wy - h * 0.5 }
        );
      }
    };

    const addBalcony = (bx, by, bz, nx, nz, bWidth = 2.65) => {
      const yaw = Math.atan2(nx, nz);
      const mbSt = poolStone.get(200);
      const mbGl = poolGlass.get(100);
      const mbIr = poolIron.get(700);
      const mbPl = poolPlant.get(320);
      const mbOl = poolGlow.get(80);

      // Floor-to-ceiling patio door opening behind balcony
      mbGl.addBox(bx + nx * 0.03, by + 1.15, bz + nz * 0.03, bWidth * 0.72, 2.22, 0.06, colWarmGlass, { yaw, groundY: by });
      mbIr.addBox(bx + nx * 0.07, by + 1.15, bz + nz * 0.07, 0.06, 2.22, 0.10, colIronDark, { yaw, groundY: by });

      // Cantilevered travertine/concrete balcony slab + warm OLED under-soffit cove
      const sx = bx + nx * 0.54;
      const sz = bz + nz * 0.54;
      mbSt.addBox(sx, by + 0.09, sz, bWidth, 0.18, 1.06, colIvory, { yaw, groundY: by });
      mbOl.addBox(bx + nx * 0.90, by - 0.01, bz + nz * 0.90, bWidth * 0.80, 0.025, 0.05, colAmber, {
        yaw,
        groundY: by - 0.1,
        aoStrength: 0.03,
      });

      // Terracotta balcony planter box + jade shrubs
      const plX = bx + nx * 0.84 + nz * (bWidth * 0.28);
      const plZ = bz + nz * 0.84 - nx * (bWidth * 0.28);
      poolTerra.get(100).addBox(plX, by + 0.34, plZ, 0.78, 0.32, 0.30, colTerracotta, { yaw, groundY: by });
      for (const sOff of [-0.18, 0.16]) {
        mbPl.addSphere(plX + nz * sOff, by + 0.58, plZ - nx * sOff, 0.20, 0.16, 0.20, 4, 5, colFoliage, { groundY: by + 0.3 });
      }

      // Wrought-iron handrail + slender vertical balusters
      const hw = bWidth * 0.47;
      const rxL = bx + nx * 0.98 - nz * hw;
      const rzL = bz + nz * 0.98 + nx * hw;
      const rxR = bx + nx * 0.98 + nz * hw;
      const rzR = bz + nz * 0.98 - nx * hw;
      const bxL = bx + nx * 0.06 - nz * hw;
      const bzL = bz + nz * 0.06 + nx * hw;
      const bxR = bx + nx * 0.06 + nz * hw;
      const bzR = bz + nz * 0.06 - nx * hw;
      mbIr.addTube([[bxL, by + 1.02, bzL], [rxL, by + 1.02, rzL], [rxR, by + 1.02, rzR], [bxR, by + 1.02, bzR]], 0.025, 5, colIronDark, { groundY: by });
      mbIr.addTube([[rxL, by + 0.42, rzL], [rxR, by + 0.42, rzR]], 0.016, 4, colBronze, { groundY: by });
      for (let sp = 0; sp <= 4; sp++) {
        const t = sp / 4;
        mbIr.addCylinder(rxL + (rxR - rxL) * t, by + 0.18, rzL + (rzR - rzL) * t, 0.015, 0.015, 0.84, 4, colIronDark, {
          groundY: by,
          capTop: false,
          capBottom: false,
        });
      }
    };

    const addGroundStorefrontOrPorton = (gx, gz, nx, nz, isPorton = false, pw = 3.8) => {
      const yaw = Math.atan2(nx, nz);
      if (isPorton) {
        // Parota slatted vehicular portón aligned to Recessed_Driveway_Aprons
        const mbW = poolTerra.get(320);
        const mbIr = poolIron.get(160);
        const mbSt = poolStone.get(160);
        mbW.addBox(gx + nx * 0.06, 1.54, gz + nz * 0.06, pw, 2.74, 0.12, colParota, { yaw, groundY: 0.16 });
        for (let k = -2; k <= 2; k++) {
          mbIr.addBox(gx + nz * (k * pw * 0.16) + nx * 0.13, 1.54, gz - nx * (k * pw * 0.16) + nz * 0.13, 0.05, 2.70, 0.04, colIronDark, { yaw, groundY: 0.16 });
        }
        mbSt.addBox(gx + nx * 0.16, 3.04, gz + nz * 0.16, pw + 0.44, 0.26, 0.36, colLimestone, { yaw, groundY: 2.8 });
      } else {
        // Commercial storefront window bay + cantilevered dark-bronze awning
        poolGlass.get(80).addBox(gx + nx * 0.04, 1.82, gz + nz * 0.04, 2.55, 2.60, 0.08, colWarmGlass, { yaw, groundY: 0.16 });
        poolIron.get(180).addBox(gx + nx * 0.46, 3.30, gz + nz * 0.46, 2.88, 0.12, 0.90, colIronDark, { yaw, groundY: 3.1 });
        poolStone.get(120).addBox(gx + nx * 0.12, 0.35, gz + nz * 0.12, 2.70, 0.36, 0.24, colLimestone, { yaw, groundY: 0.16 });
      }
    };

    const getFloorY = (vol, f) => {
      if (vol.isMain) {
        // Monumental ground lobby height clears entrance_main opening (Y in [0.16, 4.08]) with zero crossing stringcourse
        if (f <= 0) return 0.16;
        if (f === 1) return 4.28;
        return 4.28 + ((f - 1) / (vol.floors - 1)) * (0.16 + vol.h - 4.28);
      }
      return 0.16 + f * (vol.h / vol.floors);
    };

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const nuX = Math.max(8, Math.round(w * 0.65));
      const nvY = Math.max(6, Math.round(vol.h * 0.50));

      // +Z face: explicitly split central entrance_main tower wall into left bay, right bay, and upper transom
      if (opts.cutMainEntrance && vol.isMain) {
        const mbW = poolWall.get(256);
        const holeHalfW = 1.80;
        const holeTopY = 4.08;
        const leftW = -holeHalfW - vol.x0;
        const rightW = vol.x1 - holeHalfW;
        const transomH = 0.16 + vol.h - holeTopY;
        const wallT = 0.22;
        const zWallC = vol.z1 - wallT * 0.5;
        // Left solid bay (base charcoal plinth + upper ivory facade)
        mbW.addBox(vol.x0 + leftW * 0.5, 0.56, zWallC, leftW, 0.80, wallT, colCharcoal, { groundY: 0.16 });
        mbW.addBox(vol.x0 + leftW * 0.5, 0.96 + (vol.h - 0.80) * 0.5, zWallC, leftW, vol.h - 0.80, wallT, vol.col, { groundY: 0.16 });
        // Right solid bay
        mbW.addBox(holeHalfW + rightW * 0.5, 0.56, zWallC, rightW, 0.80, wallT, colCharcoal, { groundY: 0.16 });
        mbW.addBox(holeHalfW + rightW * 0.5, 0.96 + (vol.h - 0.80) * 0.5, zWallC, rightW, vol.h - 0.80, wallT, vol.col, { groundY: 0.16 });
        // Upper lintel/transom wall strictly ABOVE entrance opening (Y = 4.08..16.56)
        mbW.addBox(0.0, holeTopY + transomH * 0.5, zWallC, holeHalfW * 2, transomH, wallT, vol.col, { groundY: holeTopY });
      } else {
        addParametricPatch(
          poolWall,
          nuX,
          nvY,
          (u, v) => {
            const x = vol.x0 + u * w;
            const y = 0.16 + v * vol.h;
            const reveal = 0.022 * Math.max(0, Math.sin(u * w * Math.PI * 1.2));
            return [x, y, vol.z1 + reveal];
          },
          (u, v) => (0.16 + v * vol.h < 0.96 ? colCharcoal : vol.col),
          {
            groundY: 0.16,
            uvScaleU: w * 0.4,
            uvScaleV: vol.h * 0.4,
            skipCell: (uMid, vMid) => isMainEntranceCut(vol.x0 + uMid * w, 0.16 + vMid * vol.h, vol.z1),
          }
        );
      }

      // -Z face
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x1 - u * w;
          const y = 0.16 + v * vol.h;
          const reveal = 0.020 * Math.max(0, Math.sin(u * w * Math.PI * 1.2));
          return [x, y, vol.z0 - reveal];
        },
        (u, v) => (0.16 + v * vol.h < 0.96 ? colCharcoal : shadeColor(vol.col, 0.96)),
        { groundY: 0.16, uvScaleU: w * 0.4, uvScaleV: vol.h * 0.4 }
      );

      // Internal structural side bulkheads closing step transitions between neighboring volumes
      const mbSide = poolWall.get(256);
      mbSide.addBox(vol.x0 + 0.11, 0.16 + vol.h * 0.5, cz, 0.22, vol.h, d, vol.col, { groundY: 0.16 });
      mbSide.addBox(vol.x1 - 0.11, 0.16 + vol.h * 0.5, cz, 0.22, vol.h, d, vol.col, { groundY: 0.16 });

      // Floor slab stringcourses & wrap-around classical cornice molding
      const mbSt = poolStone.get(1800);
      for (let f = 1; f <= vol.floors; f++) {
        const fy = getFloorY(vol, f);
        mbSt.addBox(cx, fy, vol.z1 + 0.12, w + 0.08, 0.20, 0.28, vol.trim, { groundY: 2.5 });
        mbSt.addBox(cx, fy, vol.z0 - 0.12, w + 0.08, 0.20, 0.28, vol.trim, { groundY: 2.5 });
      }
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.36, cz, 0, 0.40, null, colIvory, {
        wrapRect: [w + 0.12, d + 0.12],
        height: 0.36,
        groundY: vol.h,
      });

      // Decorative colonial arcade row along lower street-facing Galaxia/Vallarta bays where flagged
      if (vol.arcade) {
        const zArc = opts.isSouth ? vol.z1 + 0.55 : vol.z1 + 0.52;
        const arcCount = Math.max(2, Math.floor((w - 1.2) / 3.4));
        const bw = (w - 1.2) / arcCount;
        poolStone.get(1800).addArcadeRow(cx, 0.16, zArc, arcCount, bw, 3.65, 0.42, 0.46, colLimestone, {
          groundY: 0.16,
          segs: 7,
          plinth: true,
          cornice: true,
        });
      }

      // Vertical Parota brise-soleil timber louvers on tall 5-story towers
      if (vol.floors >= 5) {
        const mbFn = poolTerra.get(1200);
        const zFin = vol.z1 + 0.22;
        const yBot = vol.isMain ? 4.55 : 3.9;
        for (let fx = vol.x0 + 0.8; fx <= vol.x1 - 0.8; fx += 1.15) {
          if (vol.isMain && Math.abs(fx) < 2.3) continue;
          mbFn.addBox(fx, (yBot + vol.h - 0.4) * 0.5, zFin, 0.09, (vol.h - 0.4) - yBot, 0.28, colParotaLight, { groundY: yBot });
        }
      }

      // Ground bays & upper balconies/recessed windows along +Z and -Z
      const nBays = Math.max(2, Math.round(w / 3.8));
      const bayStep = w / nBays;
      for (let bi = 0; bi < nBays; bi++) {
        const bx = vol.x0 + (bi + 0.5) * bayStep;
        const hitMainZ1 = vol.isMain && Math.abs(bx) < 3.1;
        const drvZ1 = drivewayDefs.some((dv) => Math.abs(dv.zWall - vol.z1) < 0.4 && Math.abs(dv.cx - bx) < dv.halfW + 1.2);
        const drvZ0 = drivewayDefs.some((dv) => Math.abs(dv.zWall - vol.z0) < 0.4 && Math.abs(dv.cx - bx) < dv.halfW + 1.2);
        if (!hitMainZ1 && !drvZ1 && !vol.arcade) {
          addGroundStorefrontOrPorton(bx, vol.z1, 0, 1, false);
        }
        if (!drvZ0) {
          addGroundStorefrontOrPorton(bx, vol.z0, 0, -1, false);
        }

        for (let f = 1; f < vol.floors; f++) {
          const fy = getFloorY(vol, f);
          if (vol.isMain && f === 1 && Math.abs(bx) < 2.5) {
            if (bi === 1) {
              // Single centered grand feature window above entrance_main marquee
              addRecessedWindow(0.0, fy + 1.55, vol.z1, 0, 1, 3.8, 1.9);
            }
            continue;
          }
          if ((bi + f) % 2 === 0) {
            addBalcony(bx, fy, vol.z1, 0, 1, Math.min(2.70, bayStep * 0.70));
          } else {
            addRecessedWindow(bx, fy + 1.48, vol.z1, 0, 1, Math.min(2.05, bayStep * 0.55), 1.60);
          }
          if ((bi + f + 1) % 2 === 0) {
            addBalcony(bx, fy, vol.z0, 0, -1, Math.min(2.55, bayStep * 0.66));
          } else {
            addRecessedWindow(bx, fy + 1.48, vol.z0, 0, -1, Math.min(1.95, bayStep * 0.52), 1.55);
          }
        }
      }
    }

    // Place vehicular portones aligned strictly with Recessed_Driveway_Aprons on this block
    for (const d of drivewayDefs) {
      const targetZ = opts.isSouth ? [7.5, 34.5] : [-34.5, -7.5];
      if (Math.abs(d.zWall - targetZ[1]) < 0.25) {
        addGroundStorefrontOrPorton(d.cx, d.zWall, 0, 1, true, d.halfW * 1.85);
      } else if (Math.abs(d.zWall - targetZ[0]) < 0.25) {
        addGroundStorefrontOrPorton(d.cx, d.zWall, 0, -1, true, d.halfW * 1.85);
      }
    }

    // -X (-28.0) and +X (+28.0) end facades facing side lanes
    const endPairs = [[-1, volumes[0]], [1, volumes[volumes.length - 1]]];
    for (const [sx, vol] of endPairs) {
      const xFace = sx * 28.0;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const d = vol.z1 - vol.z0;
      addParametricPatch(
        poolWall,
        18,
        8,
        (u, v) => {
          const z = sx > 0 ? vol.z1 - u * d : vol.z0 + u * d;
          const y = 0.16 + v * vol.h;
          return [xFace + sx * 0.016 * Math.abs(Math.sin(u * d * Math.PI * 0.6)), y, z];
        },
        (u, v) => (0.16 + v * vol.h < 0.96 ? colCharcoal : vol.col),
        { groundY: 0.16, uvScaleU: d * 0.4, uvScaleV: vol.h * 0.4 }
      );
      for (const zOff of [-9.0, -3.0, 3.0, 9.0]) {
        const wz = cz + zOff;
        addGroundStorefrontOrPorton(xFace, wz, sx, 0, false);
        for (let f = 1; f < vol.floors; f++) {
          const fy = getFloorY(vol, f);
          if (Math.abs(zOff) === 3.0) {
            addBalcony(xFace, fy, wz, sx, 0, 2.45);
          } else {
            addRecessedWindow(xFace, fy + 1.48, wz, sx, 0, 1.95, 1.55);
          }
        }
      }
    }
  }

  // =========================================================================
  // 5. entrance_main (TRUE OPEN walkable portal + 6.20m hollow furnished foyer at localX=0, localZ=+34.5)
  //    Clear aperture: 3.56m wide (X in [-1.78, +1.78]) x 3.92m tall (Y in [0.16, 4.08])
  //    Hollow walkable foyer: X in [-5.2, +5.2], Z in [+28.3, +34.5] (6.20m deep!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "c98_entrance_stone");
    const poolWood = createPrimPool(grp, matTerracotta, "c98_entrance_parota");
    const poolIron = createPrimPool(grp, matIron, "c98_entrance_bronze_doors");
    const poolGlass = createPrimPool(grp, matGlass, "c98_entrance_glazing");
    const poolGlow = createPrimPool(grp, matWarmOled, "c98_entrance_amber_coves");

    const fz = 34.5;
    const mbSt = poolStone.get(5000);
    const mbWd = poolWood.get(4000);
    const mbIr = poolIron.get(4000);
    const mbGl = poolGlass.get(1600);
    const mbOl = poolGlow.get(3000);

    // Threshold stone entry apron flush with banqueta
    mbSt.addBox(0.0, 0.163, fz + 0.55, 4.60, 0.012, 1.25, colIvory, { groundY: 0.16 });

    // Sculpted flanking pilasters, fluted columns & swung-open glass/bronze doors parked at jambs
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 1.90, 2.12, fz - 0.08, 0.22, 3.92, 0.62, colLimestone, { groundY: 0.16 });
      mbSt.addCylinder(sx * 2.24, 0.16, fz + 0.34, 0.28, 0.25, 3.96, 18, colCream, {
        flutes: 12,
        fluteDepth: 0.08,
        rings: 3,
        groundY: 0.16,
      });
      // Swung-open bronze pivot door leaf parked parallel along interior jamb (clear central 3.30m walkway!)
      const dx = sx * 1.69;
      mbGl.addBox(dx, 2.04, fz - 0.78, 0.05, 3.68, 1.46, colWarmGlass, { groundY: 0.16 });
      mbIr.addBox(dx, 2.04, fz - 1.50, 0.07, 3.74, 0.08, colBronze, { groundY: 0.16 });
      mbIr.addCylinder(dx - sx * 0.07, 1.15, fz - 1.26, 0.020, 0.020, 1.45, 8, colBronze, { groundY: 1.0 });

      // Flanking exterior stone planters clearly outside portal (X = ±2.95)
      mbSt.addCylinder(sx * 2.95, 0.16, fz + 0.68, 0.42, 0.48, 0.62, 12, colTerracotta, { groundY: 0.16 });
      poolIron.get(160).addRing(sx * 2.95, 0.78, fz + 0.68, 0.44, 0.50, 0.04, 12, colBronze, { groundY: 0.7 });
      poolGlass.get(32);
      const mbPl = grp.addPrimitive(matBotanical, `c98_entrance_planter_${sx > 0 ? "e" : "w"}`);
      buildAgaveCluster(mbPl, sx * 2.95, 0.78, fz + 0.68, 1.05, colJade, sx > 0 ? 102 : 101);
    }

    // Cantilevered Brushed-Bronze & Parota-Slat Marquee Canopy STRICTLY above Y = 4.08 m!
    mbIr.addBox(0.0, 4.24, fz + 1.12, 5.60, 0.30, 2.38, colIronDark, { groundY: 4.08 });
    mbWd.addBox(0.0, 4.44, fz + 1.12, 5.76, 0.12, 2.48, colParota, { groundY: 4.20 });
    for (let s = -11; s <= 11; s++) {
      mbWd.addBox(s * 0.24, 4.09, fz + 1.10, 0.10, 0.05, 2.20, colParotaLight, { groundY: 4.06 });
    }
    mbIr.addBox(0.0, 4.74, fz + 2.26, 4.20, 0.36, 0.10, colIronDark, { groundY: 4.5 });
    mbOl.addBox(0.0, 4.74, fz + 2.32, 3.88, 0.20, 0.03, colOrange, { groundY: 4.5, aoStrength: 0.02 });

    // Hollow 6.20m-Deep Walkable Lobby Foyer (X in [-5.2, +5.2], Z in [28.3, 34.5])
    addParametricPatch(
      poolStone,
      20,
      14,
      (u, v) => [-5.2 + u * 10.4, 0.162, 34.5 - v * 6.2],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 6)) % 2 === 0 ? colIvory : colLimestone),
      { groundY: 0.16, uvScaleU: 5.2, uvScaleV: 3.1 }
    );
    // Acoustic wave-ribbed parota ceiling (Y = 4.10..4.34 m)
    addParametricPatch(
      poolWood,
      22,
      10,
      (u, v) => [-5.2 + u * 10.4, 4.16 + 0.14 * Math.sin(u * Math.PI * 8), 28.3 + v * 6.2],
      colParotaLight,
      { groundY: 4.0, uvScaleU: 5.2, uvScaleV: 3.1 }
    );

    // Side & rear interior partition walls
    mbSt.addBox(-5.10, 2.22, 31.4, 0.20, 4.12, 6.20, colCream, { groundY: 0.16 });
    mbSt.addBox(5.10, 2.22, 31.4, 0.20, 4.12, 6.20, colCream, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.22, 28.40, 10.4, 4.12, 0.20, colParota, { groundY: 0.16 });

    // West reception concierge counter (X = -3.45) & East lounge seating (X = +3.45) — central walkway clear!
    mbSt.addCylinder(-3.45, 0.16, 31.1, 0.96, 0.96, 1.04, 16, colLimestone, { flutes: 10, fluteDepth: 0.06, groundY: 0.16 });
    mbWd.addCylinder(-3.45, 1.20, 31.1, 1.06, 1.06, 0.07, 16, colParota, { groundY: 1.1 });
    mbWd.addBox(3.55, 0.42, 31.3, 0.90, 0.48, 2.85, colTerracotta, { groundY: 0.16 });
    mbSt.addCylinder(2.50, 0.16, 31.3, 0.50, 0.46, 0.40, 14, colIvory, { groundY: 0.16 });

    // Twin brushed-bronze elevator portals on rear wall (Z = 28.54)
    for (const ex of [-1.45, 1.45]) {
      mbIr.addBox(ex, 1.56, 28.54, 1.42, 2.74, 0.12, colBronze, { groundY: 0.16 });
      mbIr.addBox(ex, 1.52, 28.62, 1.16, 2.58, 0.05, colIronDark, { groundY: 0.16 });
    }
    mbOl.addBox(0.0, 3.24, 28.56, 5.10, 0.07, 0.06, colAmber, { groundY: 3.1, aoStrength: 0.02 });

    // Twin concentric amber OLED halo chandeliers suspended at Y = 3.56 m
    for (const cz of [29.8, 32.5]) {
      mbIr.addCylinder(0.0, 3.58, cz, 0.024, 0.024, 0.62, 8, colBronze, { groundY: 3.4 });
      mbOl.addRing(0.0, 3.54, cz, 0.68, 0.78, 0.06, 20, colAmber, { groundY: 3.4, aoStrength: 0.02 });
      mbOl.addRing(0.0, 3.40, cz, 0.34, 0.42, 0.05, 16, colOrange, { groundY: 3.3, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 6. North_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    populateBlockFacades(grp, northVolumes, { prefix: "c98_north", isSouth: false, cutMainEntrance: false });
    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 7. South_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    populateBlockFacades(grp, southVolumes, { prefix: "c98_south", isSouth: true, cutMainEntrance: true });
    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (all 10 volumes: decks, parapets, barrel-tile eaves, skylights, solar heaters, tinacos, screened HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerracotta, "c98_azotea_decks_teja");
    const poolParapet = createPrimPool(grp, matFacade, "c98_azotea_parapets");
    const poolStone = createPrimPool(grp, matConcrete, "c98_azotea_copings_tinacos");
    const poolMetal = createPrimPool(grp, matIron, "c98_azotea_hvac_solar");
    const poolGlass = createPrimPool(grp, matGlass, "c98_azotea_skylights");

    const allVolumes = [...southVolumes, ...northVolumes];
    for (let vi = 0; vi < allVolumes.length; vi++) {
      const vol = allVolumes[vi];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const ry = 0.16 + vol.h;

      // Waterproofed gently sloped terracotta or white elastomeric azotea deck
      addParametricPatch(
        poolDeck,
        8,
        8,
        (u, v) => [vol.x0 + 0.28 + u * (w - 0.56), ry + 0.04 + 0.05 * Math.hypot(u - 0.5, v - 0.5), vol.z0 + 0.28 + v * (d - 0.56)],
        vol.terraRoof ? colTerracotta : colIvory,
        { groundY: ry, uvScaleU: 4, uvScaleV: 8 }
      );

      // Perimeter parapets & stone copings
      const mbP = poolParapet.get(600);
      const mbS = poolStone.get(900);
      const ph = vol.isMain ? 1.04 : 0.90;
      mbP.addBox(cx, ry + ph * 0.5, vol.z1 - 0.15, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, vol.z0 + 0.15, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(vol.x0 + 0.15, ry + ph * 0.5, cz, 0.28, ph, d - 0.56, vol.col, { groundY: ry });
      mbP.addBox(vol.x1 - 0.15, ry + ph * 0.5, cz, 0.28, ph, d - 0.56, vol.col, { groundY: ry });

      mbS.addBox(cx, ry + ph + 0.045, vol.z1 - 0.15, w + 0.08, 0.09, 0.36, colIvory, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.045, vol.z0 + 0.15, w + 0.08, 0.09, 0.36, colIvory, { groundY: ry });
      mbS.addBox(vol.x0 + 0.15, ry + ph + 0.045, cz, 0.36, 0.09, d - 0.4, colIvory, { groundY: ry });
      mbS.addBox(vol.x1 - 0.15, ry + ph + 0.045, cz, 0.36, 0.09, d - 0.4, colIvory, { groundY: ry });

      // Decorative terracotta barrel-tile pitched roof pavilion/eave on residential terracotta volumes
      if (vol.pitchedEave) {
        poolDeck.get(1800).addPitchedTileRoof(cx, ry + 0.12, cz + (vi < 5 ? 6.5 : -6.5), Math.min(w - 1.4, 7.6), 1.32, 6.2, colTerraDeep, {
          tilePitch: 0.65,
          maxCourses: 9,
          overhang: 0.35,
          groundY: ry,
          ridgeAlong: "x",
        });
      }

      // Bronze-framed hipped amber skylight (domo)
      mbS.addBox(cx, ry + 0.20, cz - (vi < 5 ? 1.5 : -1.5), 3.0, 0.32, 3.4, colIvory, { groundY: ry });
      poolGlass.get(200).addLathe(cx, ry + 0.36, cz - (vi < 5 ? 1.5 : -1.5), [[1.75, 0], [1.05, 0.42], [0.0, 0.72]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.3,
      });

      // Evacuated-tube solar water heater bank (horizontal manifold tank along X + tilted collector tubes)
      const mbM = poolMetal.get(1400);
      const sx = cx - w * 0.24;
      const sz = cz + (vi < 5 ? -6.2 : 6.2);
      mbM.addBox(sx, ry + 0.38, sz, 2.4, 0.08, 1.5, colIronDark, { groundY: ry });
      for (let t = -2; t <= 2; t++) {
        mbM.addTube([[sx + t * 0.42, ry + 0.18, sz + 0.72], [sx + t * 0.42, ry + 0.88, sz - 0.55]], 0.055, 5, colSolarPanel, { groundY: ry });
      }
      mbS.addTube([[sx - 1.05, ry + 0.96, sz - 0.58], [sx + 1.05, ry + 0.96, sz - 0.58]], 0.22, 8, colIvory, { groundY: ry + 0.8 });
      mbM.addBox(sx - 0.75, ry + 0.48, sz - 0.58, 0.10, 0.76, 0.10, colBronze, { groundY: ry });
      mbM.addBox(sx + 0.75, ry + 0.48, sz - 0.58, 0.10, 0.76, 0.10, colBronze, { groundY: ry });

      // Tilted Zero-Blue solar collector panel array
      addParametricPatch(
        poolMetal,
        6,
        3,
        (u, v) => [cx + w * 0.02 + u * (w * 0.38), ry + 0.26 + 0.40 * (1.0 - ((v * 2) % 1)), cz + (vi < 5 ? -7.2 : 4.2) + v * 3.0],
        (u) => (Math.floor(u * 6) % 2 === 0 ? colSolarPanel : colCharcoal),
        { groundY: ry, uvScaleU: 4, uvScaleV: 2 }
      );

      // Screened HVAC unit with louvered surround & twin circular fan shrouds
      const hx = cx + w * 0.24;
      const hz = cz + (vi < 5 ? -1.8 : 1.8);
      mbM.addBox(hx, ry + 0.48, hz, 2.2, 0.86, 1.4, colIvory, { groundY: ry });
      mbM.addRing(hx - 0.52, ry + 0.92, hz, 0.22, 0.40, 0.06, 10, colIronDark, { groundY: ry + 0.9 });
      mbM.addRing(hx + 0.52, ry + 0.92, hz, 0.22, 0.40, 0.06, 10, colIronDark, { groundY: ry + 0.9 });
      for (let lv = 0; lv < 3; lv++) {
        mbM.addBox(hx, ry + 0.28 + lv * 0.30, hz + 1.02, 2.8, 0.08, 0.08, colBronze, { groundY: ry });
        mbM.addBox(hx + 1.40, ry + 0.28 + lv * 0.30, hz, 0.08, 0.08, 2.04, colBronze, { groundY: ry });
      }

      // Rotoplas-style stepped tinaco water tank on low platform (maxY strictly <= 17.95 m)
      const tx = cx - w * 0.24;
      const tz = cz + (vi < 5 ? 1.8 : -1.8);
      mbM.addBox(tx, ry + 0.14, tz, 1.32, 0.24, 1.32, colIronDark, { groundY: ry });
      mbS.addLathe(
        tx,
        ry + 0.26,
        tz,
        [[0.46, 0], [0.50, 0.30], [0.46, 0.56], [0.50, 0.80], [0.22, 1.04], [0.0, 1.08]],
        10,
        vi % 2 === 0 ? colCharcoal : colLimestone,
        { groundY: ry + 0.24 }
      );

      // Stair bulkhead (cubo de escaleras) kept <= 18.0 m total ceiling on 5-story towers
      if (!vol.isMain) {
        const bh = vol.floors >= 5 ? 1.52 : 1.98;
        mbP.addBox(cx + w * 0.22, ry + bh * 0.5, cz + (vi < 5 ? 5.8 : -5.8), 2.8, bh, 3.2, colCream, { groundY: ry });
        mbS.addBox(cx + w * 0.22, ry + bh + 0.06, cz + (vi < 5 ? 5.8 : -5.8), 3.05, 0.12, 3.45, colIvory, { groundY: ry + bh });
      } else {
        // Low parapet-screened penthouse mechanical enclosure keeping maxY <= 17.95 m!
        mbP.addBox(cx, ry + 0.62, cz - 3.6, 8.2, 1.18, 4.6, colLimestone, { groundY: ry });
        mbS.addBox(cx, ry + 1.26, cz - 3.6, 8.45, 0.10, 4.85, colIvory, { groundY: ry + 1.15 });
      }
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (26 cobra/pedestrian standards, 28 bollards, 10 benches, street-blade signs, wayfinding totems, bike racks & bins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matIron, "c98_streetlamps_bollards_metal");
    const poolWood = createPrimPool(grp, matTerracotta, "c98_benches_parota");
    const poolStone = createPrimPool(grp, matConcrete, "c98_wayfinding_plinths");
    const poolGlow = createPrimPool(grp, matWarmOled, "c98_luminaires_amber_oled");
    const poolGreen = createPrimPool(grp, matBotanical, "c98_street_blade_signs");

    const addStreetLamp = (lx, lz, armDirZ, tall = false) => {
      const mbM = poolMetal.get(380);
      const mbG = poolGlow.get(120);
      const poleH = tall ? 5.8 : 4.4;
      mbM.addLathe(lx, 0.16, lz, [[0.22, 0], [0.20, 0.24], [0.13, 0.56], [0.08, poleH]], 8, colIronDark, { groundY: 0.16 });
      const armReach = tall ? 1.55 : 0.95;
      mbM.addTube(
        [[lx, 0.16 + poleH - 0.1, lz], [lx, 0.16 + poleH + 0.45, lz + armDirZ * armReach * 0.45], [lx, 0.16 + poleH + 0.36, lz + armDirZ * armReach]],
        0.032,
        5,
        colBronze,
        { groundY: poleH }
      );
      const hx = lx;
      const hz = lz + armDirZ * armReach;
      mbM.addBox(hx, 0.16 + poleH + 0.34, hz, 0.28, 0.08, 0.56, colCharcoal, { groundY: poleH });
      mbG.addBox(hx, 0.16 + poleH + 0.28, hz, 0.22, 0.04, 0.46, colAmber, { groundY: poleH, aoStrength: 0.02 });
    };

    // 8 tall Av. Vallarta standards (+Z curb, clear of entrance_main X=0, driveways ±22.5 & trees ±14.6, ±6.8)
    for (const lx of [-27.0, -18.0, -9.8, -4.0, 4.0, 9.8, 18.0, 27.0]) {
      addStreetLamp(lx, 38.35, 1, true);
    }
    // 6 Galaxia south pedestrian lamps
    for (const lx of [-25.8, -16.2, -5.5, 5.5, 17.2, 25.8]) {
      addStreetLamp(lx, 4.45, -1, false);
    }
    // 6 Galaxia north pedestrian lamps
    for (const lx of [-25.8, -15.8, -4.2, 4.2, 15.8, 25.8]) {
      addStreetLamp(lx, -4.45, 1, false);
    }
    // 6 North street lamps
    for (const lx of [-25.5, -17.5, -6.0, 6.0, 17.5, 25.5]) {
      addStreetLamp(lx, -37.95, -1, true);
    }

    // Protective steel/bronze bollards at all 8 corners (3 per corner = 24) + 4 framing entrance_main
    const mbB = poolMetal.get(2400);
    const mbG = poolGlow.get(480);
    for (const c of cornerDefs) {
      for (const [ox, oz] of [[2.55, 0.55], [0.55, 2.55], [2.45, 2.45]]) {
        const bx = c.x - c.sx * ox;
        const bz = c.z - c.sz * oz;
        mbB.addCylinder(bx, 0.16, bz, 0.085, 0.075, 0.86, 8, colIronDark, { groundY: 0.16 });
        mbG.addRing(bx, 0.88, bz, 0.072, 0.084, 0.055, 8, colOrange, { groundY: 0.8, aoStrength: 0.02 });
      }
    }
    for (const bx of [-3.6, -2.75, 2.75, 3.6]) {
      mbB.addCylinder(bx, 0.16, 37.95, 0.09, 0.08, 0.88, 8, colBronze, { groundY: 0.16 });
      mbG.addRing(bx, 0.90, 37.95, 0.078, 0.090, 0.05, 8, colAmber, { groundY: 0.8, aoStrength: 0.02 });
    }

    // 10 Parota-wood & iron street benches along Av. Vallarta & Calle Galaxia
    const mbW = poolWood.get(1600);
    for (const [bx, bz, rot] of [
      [-18.8, 36.2, 0], [-11.2, 36.2, 0], [-4.4, 35.8, 0],
      [4.4, 35.8, 0], [11.2, 36.2, 0], [18.8, 36.2, 0],
      [-18.5, 5.4, 0], [18.5, 5.4, 0],
      [-16.2, -5.4, 0], [16.2, -5.4, 0],
    ]) {
      mbW.addBox(bx, 0.56, bz, 1.95, 0.09, 0.54, colParotaLight, { yaw: rot, groundY: 0.16 });
      mbW.addBox(bx, 0.84, bz - 0.22, 1.95, 0.28, 0.07, colParota, { yaw: rot, groundY: 0.5 });
      mbB.addBox(bx - 0.78, 0.36, bz, 0.09, 0.40, 0.50, colIronDark, { groundY: 0.16 });
      mbB.addBox(bx + 0.78, 0.36, bz, 0.09, 0.40, 0.50, colIronDark, { groundY: 0.16 });
    }

    // Corner Street-Blade Signage Poles ("Av. Vallarta" / "Galaxia")
    const mbGrn = poolGreen.get(480);
    for (const [sx, sz] of [[-28.4, 38.0], [28.4, 38.0], [-28.4, 4.7], [28.4, -4.7]]) {
      mbB.addCylinder(sx, 0.16, sz, 0.055, 0.050, 3.15, 8, colIronDark, { groundY: 0.16 });
      mbGrn.addBox(sx + 0.48, 3.18, sz, 0.96, 0.26, 0.045, colJade, { groundY: 2.9 });
      mbGrn.addBox(sx, 2.90, sz + 0.46, 0.045, 0.26, 0.92, colJade, { groundY: 2.7 });
      mbG.addBox(sx + 0.48, 3.04, sz, 0.92, 0.03, 0.055, colAmber, { groundY: 2.9, aoStrength: 0.02 });
    }

    // 2 Prados Vallarta Wayfinding Totem Pylons (warm amber OLED header bars)
    const mbSt = poolStone.get(480);
    for (const [tx, tz] of [[-5.1, 36.1], [26.2, 6.2]]) {
      mbSt.addBox(tx, 0.38, tz, 0.92, 0.44, 0.42, colLimestone, { groundY: 0.16 });
      mbB.addBox(tx, 1.56, tz, 0.78, 2.02, 0.24, colCharcoal, { groundY: 0.5 });
      mbG.addBox(tx, 2.40, tz + 0.13, 0.64, 0.22, 0.03, colOrange, { groundY: 2.2, aoStrength: 0.02 });
      mbG.addBox(tx, 2.40, tz - 0.13, 0.64, 0.22, 0.03, colOrange, { groundY: 2.2, aoStrength: 0.02 });
    }

    // 4 Cylindrical slatted waste bins & 4 bronze bicycle U-racks
    for (const [rx, rz] of [[-8.6, 37.9], [8.6, 37.9], [-2.5, 4.9], [2.5, -4.9]]) {
      mbB.addCylinder(rx, 0.16, rz, 0.24, 0.26, 0.86, 12, colCharcoal, { groundY: 0.16 });
      mbW.addRing(rx, 0.26, rz, 0.245, 0.275, 0.58, 12, colParota, { groundY: 0.2 });
    }
    for (const [kx, kz] of [[-12.6, 38.0], [12.6, 38.0], [-7.5, 4.9], [7.5, -4.9]]) {
      for (let u = 0; u < 2; u++) {
        const ux = kx + u * 0.68;
        mbB.addTube([[ux, 0.16, kz - 0.32], [ux, 0.92, kz - 0.30], [ux, 0.96, kz], [ux, 0.92, kz + 0.30], [ux, 0.16, kz + 0.32]], 0.028, 6, colBronze, { groundY: 0.16 });
      }
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Root & requiredParts assembly (no duplicate root node, include entrance_main!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childPartNames = [...nonRootParts];
  if (!childPartNames.includes("entrance_main")) {
    childPartNames.push("entrance_main");
  }

  const childNodeIndices = childPartNames.map((partName) => {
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
    yawDeg: entry.yawDeg,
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
        localZ: 34.5,
        widthM: 3.56,
        heightM: 3.92,
        hollowDepthM: 6.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC98();
