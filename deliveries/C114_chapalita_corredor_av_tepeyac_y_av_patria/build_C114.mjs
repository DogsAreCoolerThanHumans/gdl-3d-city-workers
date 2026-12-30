#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C114
 * Chapalita Corredor Av Tepeyac y Av Patria (Zapopan / Guadalajara)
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
const SHARD_ID = "C114";
const BUILDER_NAME = "build_C114.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Tepeyac";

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

function buildC114() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C114_Chapalita_Corredor_Av_Tepeyac_y_Av_Patria");

  // Warm Zero-Blue Chapalita PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Av_Tepeyac", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matCantera = scene.addMaterial("Cantera_Y_Banqueta_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matFacade = scene.addMaterial("Fachadas_Chapalita_Estuco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWoodTerra = scene.addMaterial("Parota_Y_Teja_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Y_Bronce_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Chapalita", {
    baseColorFactor: [0.39, 0.31, 0.22, 1],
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
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE entry (strictly Zero-Blue)
  const colCream = hexToLinear("#EAE1D2");
  const colSand = hexToLinear("#C8B398");
  const colUmber = hexToLinear("#8A5A3B");
  const colCharcoal = hexToLinear("#46423D");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colAccent = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");

  // Supporting warm tones
  const colAsphalt = hexToLinear("#332F2B");
  const colAsphaltLight = hexToLinear("#403B36");
  const colIvory = hexToLinear("#F2EBE0");
  const colTerracotta = hexToLinear("#A85234");
  const colTerraDark = hexToLinear("#7D3B26");
  const colParota = hexToLinear("#6E4327");
  const colBronze = hexToLinear("#9E6F42");
  const colIronDark = hexToLinear("#282320");
  const colFoliage = hexToLinear("#3E7B52");
  const colPrimavera = hexToLinear("#EBB33A");
  const colJacarandaWarm = hexToLinear("#9E5C82"); // R > B warm plum-magenta

  // Exact spatial constants (68m X x 92m Z, base at Y = 0.000)
  // South Block (Av. Tepeyac frontage at Z = +28.0, entrance_main at X = 0, Z = +28.0)
  // North Block (central passage at Z = -8.0, rear North frontage at Z = -31.0)
  const LOT_W = 68.0;
  const LOT_D = 92.0;
  const SOUTH_FACADE_Z = 28.0;
  const SOUTH_BACK_Z = 7.5;
  const NORTH_FRONT_Z = -8.0;
  const NORTH_BACK_Z = -31.0;

  const nodeMap = new Map();

  // Helper: articulated balcony with recessed sliding door, slab, planter & iron guardrail
  const addBalcony = (pools, bx, by, bz, nx, nz, width = 2.4) => {
    const yaw = Math.atan2(nx, nz);
    const mbSt = pools.stone.get(180);
    const mbGl = pools.glass.get(120);
    const mbBz = pools.iron.get(600);
    const mbPl = pools.plant.get(250);
    const mbOl = pools.glow.get(90);

    mbGl.addBox(bx + nx * 0.04, by + 1.12, bz + nz * 0.04, width * 0.78, 2.08, 0.08, colAmber, { yaw, groundY: by });
    mbBz.addBox(bx + nx * 0.07, by + 1.12, bz + nz * 0.07, 0.06, 2.08, 0.11, colIronDark, { yaw, groundY: by });

    mbSt.addBox(bx + nx * 0.46, by + 0.08, bz + nz * 0.46, width, 0.16, 0.92, colCream, { yaw, groundY: by });
    mbOl.addBox(bx + nx * 0.78, by - 0.01, bz + nz * 0.78, width * 0.80, 0.025, 0.05, colAmber, {
      yaw,
      groundY: by - 0.1,
      aoStrength: 0.03,
    });

    const hw = width * 0.46;
    const plX = bx + nx * 0.72 + nz * (hw * 0.62);
    const plZ = bz + nz * 0.72 - nx * (hw * 0.62);
    mbSt.addBox(plX, by + 0.30, plZ, 0.72, 0.30, 0.28, colTerracotta, { yaw, groundY: by });
    for (const sOff of [-0.18, 0.18]) {
      mbPl.addSphere(plX + nz * sOff, by + 0.52, plZ - nx * sOff, 0.17, 0.15, 0.17, 5, 7, colFoliage, {
        groundY: by + 0.3,
      });
    }

    const rxL = bx + nx * 0.88 - nz * hw;
    const rzL = bz + nz * 0.88 + nx * hw;
    const rxR = bx + nx * 0.88 + nz * hw;
    const rzR = bz + nz * 0.88 - nx * hw;
    const bxL = bx + nx * 0.05 - nz * hw;
    const bzL = bz + nz * 0.05 + nx * hw;
    const bxR = bx + nx * 0.05 + nz * hw;
    const bzR = bz + nz * 0.05 - nx * hw;

    mbBz.addTube(
      [[bxL, by + 0.98, bzL], [rxL, by + 0.98, rzL], [rxR, by + 0.98, rzR], [bxR, by + 0.98, bzR]],
      0.024,
      6,
      colIronDark,
      { groundY: by }
    );
    for (let sp = -3; sp <= 3; sp++) {
      const t = (sp + 3) / 6;
      mbBz.addCylinder(rxL + (rxR - rxL) * t, by + 0.16, rzL + (rzR - rzL) * t, 0.014, 0.014, 0.82, 5, colIronDark, {
        groundY: by,
        capTop: false,
        capBottom: false,
      });
    }
  };

  // Helper: recessed storefront / residential ground bay or vehicular porton
  const addGroundBay = (pools, wx, wz, nx, nz, isPorton = false) => {
    const yaw = Math.atan2(nx, nz);
    if (isPorton) {
      pools.wood.get(180).addBox(wx + nx * 0.06, 1.54, wz + nz * 0.06, 3.60, 2.72, 0.12, colParota, { yaw, groundY: 0.16 });
      pools.stone.get(120).addBox(wx + nx * 0.14, 3.00, wz + nz * 0.14, 4.00, 0.24, 0.34, colSand, { yaw, groundY: 2.8 });
    } else {
      pools.glass.get(120).addBox(wx + nx * 0.04, 1.82, wz + nz * 0.04, 2.35, 2.55, 0.08, colAmber, { yaw, groundY: 0.16 });
      pools.iron.get(160).addBox(wx + nx * 0.42, 3.24, wz + nz * 0.42, 2.65, 0.12, 0.82, colIronDark, { yaw, groundY: 3.0 });
      pools.stone.get(100).addBox(wx + nx * 0.12, 0.35, wz + nz * 0.12, 2.50, 0.36, 0.24, colSand, { yaw, groundY: 0.16 });
    }
  };

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Roadbase Y=0.0 + 0.16m Raised Banquetas + Beveled Curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "c114_roadbed_asphalt");
    const poolWalk = createPrimPool(grp, matCantera, "c114_banqueta_016m");
    const poolMark = createPrimPool(grp, matFacade, "c114_road_markings");

    // Full 68x92m asphalt roadbase resting strictly at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.008, 0, LOT_W, 0.016, LOT_D, colAsphalt, { groundY: 0.0 });

    // Crowned Av. Tepeyac +Z carriageway detail (Z: 33..46)
    addParametricPatch(
      poolRoad,
      64,
      10,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 33.0 + v * 13.0;
        return [x, 0.016 + 0.018 * Math.sin(v * Math.PI), z];
      },
      (u, v) => (v > 0.47 && v < 0.53 ? colAsphaltLight : colAsphalt),
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 6.5 }
    );

    // Crosswalks across Av. Tepeyac (+Z), North lane (-Z), and Av. Patria side lanes
    const mbMk = poolMark.get(2200);
    for (const cx of [-28.5, 28.5]) {
      for (let k = 0; k < 8; k++) {
        mbMk.addBox(cx, 0.032, 34.4 + k * 1.4, 3.0, 0.012, 0.58, colIvory, { groundY: 0.0 });
      }
    }
    for (let dx = -6; dx <= 6; dx++) {
      mbMk.addBox(dx * 4.4, 0.032, 39.5, 2.2, 0.010, 0.16, colAmber, { groundY: 0.0 });
      mbMk.addBox(dx * 4.4, 0.032, -41.0, 2.2, 0.010, 0.16, colAmber, { groundY: 0.0 });
    }
    for (let dz = -5; dz <= 5; dz++) {
      mbMk.addBox(-30.2, 0.032, dz * 6.0, 0.16, 0.010, 2.4, colAmber, { groundY: 0.0 });
      mbMk.addBox(30.2, 0.032, dz * 6.0, 0.16, 0.010, 2.4, colAmber, { groundY: 0.0 });
    }

    // Two continuous raised 0.160m concrete sidewalks (South block & North block)
    const addSidewalkSlab = (zMin, zMax, nu, nv) => {
      const zCenter = (zMin + zMax) * 0.5;
      const zLen = zMax - zMin;
      addParametricPatch(
        poolWalk,
        nu,
        nv,
        (u, v) => {
          const x = -26.5 + u * 53.0;
          const z = zMax - v * zLen;
          const seam = Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.06 ? -0.003 : 0.0;
          return [x, 0.160 + seam, z];
        },
        (u, v) => {
          const border = u < 0.03 || u > 0.97 || v < 0.05 || v > 0.95;
          if (border) return colCharcoal;
          return (Math.floor(u * 26) + Math.floor(v * 14)) % 2 === 0 ? colCream : colSand;
        },
        { groundY: 0.0, uvScaleU: 26, uvScaleV: zLen * 0.5 }
      );

      // Beveled perimeter curbs dropping from Y=0.160 to 0.016
      const mbC = poolWalk.get(800);
      mbC.addBox(0, 0.088, zMax - 0.12, 53.0, 0.144, 0.24, colCharcoal, { groundY: 0.0 });
      mbC.addBox(0, 0.088, zMin + 0.12, 53.0, 0.144, 0.24, colCharcoal, { groundY: 0.0 });
      mbC.addBox(-26.38, 0.088, zCenter, 0.24, 0.144, zLen, colCharcoal, { groundY: 0.0 });
      mbC.addBox(26.38, 0.088, zCenter, 0.24, 0.144, zLen, colCharcoal, { groundY: 0.0 });
    };

    addSidewalkSlab(3.5, 33.0, 54, 24);
    addSidewalkSlab(-36.0, -3.5, 54, 26);

    // Central landscaped passage paving strip connecting North & South blocks (Z: -3.5..+3.5)
    addParametricPatch(
      poolWalk,
      36,
      8,
      (u, v) => [-26.5 + u * 53.0, 0.030 + 0.012 * Math.sin(u * Math.PI * 18) * Math.sin(v * Math.PI * 4), -3.5 + v * 7.0],
      (u, v) => ((Math.floor(u * 18) + Math.floor(v * 4)) % 2 === 0 ? colCharcoal : colUmber),
      { groundY: 0.0, uvScaleU: 26, uvScaleV: 3.5 }
    );

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 ADA Tactile Corner Ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matCantera, "c114_ada_ramps_concrete");
    const poolTact = createPrimPool(grp, matWarmOled, "c114_ada_tactile_domes");

    const corners = [
      // Outer intersection corners
      { x: -24.8, z: 31.4, sx: -1, sz: 1 },
      { x: 24.8, z: 31.4, sx: 1, sz: 1 },
      { x: -24.8, z: -34.4, sx: -1, sz: -1 },
      { x: 24.8, z: -34.4, sx: 1, sz: -1 },
      // Inner mid-block passage corners
      { x: -24.8, z: 5.0, sx: -1, sz: -1 },
      { x: 24.8, z: 5.0, sx: 1, sz: -1 },
      { x: -24.8, z: -5.0, sx: -1, sz: 1 },
      { x: 24.8, z: -5.0, sx: 1, sz: 1 },
    ];

    const mbT = poolTact.get(4000);
    for (const c of corners) {
      // Sloped concrete ramp pad bridging sidewalk to asphalt
      addParametricPatch(
        poolRamp,
        8,
        8,
        (u, v) => {
          const lx = c.x - c.sx * 1.4 + u * 2.8;
          const lz = c.z - c.sz * 1.2 + v * 2.4;
          const distEdge = Math.min(c.sx > 0 ? 1 - u : u, c.sz > 0 ? 1 - v : v);
          const y = 0.022 + 0.140 * clamp(distEdge * 1.6, 0, 1);
          return [lx, y, lz];
        },
        colIvory,
        { groundY: 0.0, uvScaleU: 2, uvScaleV: 2 }
      );

      // Amber tactile warning pad + truncated domes
      const padX = c.x + c.sx * 0.25;
      const padZ = c.z + c.sz * 0.25;
      mbT.addBox(padX, 0.105, padZ, 1.55, 0.026, 1.35, colAmber, { groundY: 0.0, aoStrength: 0.06 });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          mbT.addCylinder(padX + ix * 0.27, 0.118, padZ + iz * 0.23, 0.038, 0.024, 0.018, 7, colOrange, {
            groundY: 0.1,
            capBottom: false,
          });
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (Curb Cuts & Trench Drains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matCantera, "c114_driveway_aprons");
    const poolGrate = createPrimPool(grp, matBronzeIron, "c114_driveway_drains");

    const aprons = [
      // South block (+Z clear of X=0 entrance_main!)
      { cx: -17.5, cz: 30.8, w: 4.2, d: 4.4, nx: 0, nz: 1 },
      { cx: 17.5, cz: 30.8, w: 4.2, d: 4.4, nx: 0, nz: 1 },
      // South block sides
      { cx: -24.8, cz: 18.0, w: 4.0, d: 3.4, nx: -1, nz: 0 },
      { cx: 24.8, cz: 18.0, w: 4.0, d: 3.4, nx: 1, nz: 0 },
      // North block (-Z)
      { cx: -14.0, cz: -33.6, w: 4.2, d: 4.8, nx: 0, nz: -1 },
      { cx: 14.0, cz: -33.6, w: 4.2, d: 4.8, nx: 0, nz: -1 },
      // North block sides
      { cx: -24.8, cz: -20.0, w: 4.0, d: 3.4, nx: -1, nz: 0 },
      { cx: 24.8, cz: -20.0, w: 4.0, d: 3.4, nx: 1, nz: 0 },
    ];

    const mbGr = poolGrate.get(1800);
    for (const a of aprons) {
      const yaw = Math.atan2(a.nx, a.nz);
      addParametricPatch(
        poolApron,
        10,
        8,
        (u, v) => {
          const lx = (u - 0.5) * a.w;
          const lz = (v - 0.5) * a.d;
          const c = Math.cos(yaw);
          const s = Math.sin(yaw);
          const wx = a.cx + lx * c + lz * s;
          const wz = a.cz - lx * s + lz * c;
          const slope = 1.0 - v;
          return [wx, 0.020 + 0.145 * slope, wz];
        },
        (u, v) => (v > 0.85 ? colCharcoal : colSand),
        { groundY: 0.0, uvScaleU: 2.5, uvScaleV: 2.5 }
      );

      // Steel trench drain bars along throat
      for (let b = -4; b <= 4; b++) {
        const off = b * (a.w / 10);
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        const gx = a.cx + off * c + (-a.d * 0.40) * s;
        const gz = a.cz - off * s + (-a.d * 0.40) * c;
        mbGr.addBox(gx, 0.165, gz, 0.22, 0.018, 0.30, colIronDark, { yaw, groundY: 0.14 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (18 Sidewalk Tree Pits + Canopies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matCantera, "c114_tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matBronzeIron, "c114_tree_grates");
    const poolTree = createPrimPool(grp, matBotanical, "c114_jacaranda_primavera_canopies");

    const treePits = [
      // Av. Tepeyac +Z sidewalk (strictly off asphalt, clear of X=0 entrance & X=±17.5 driveways)
      [-22.5, 31.4], [-12.5, 31.4], [-6.8, 31.4], [6.8, 31.4], [12.5, 31.4], [22.5, 31.4],
      // Central pedestrian passage sidewalks (South side Z=+5.2, North side Z=-5.2)
      [-19.0, 5.2], [-6.5, 5.2], [6.5, 5.2], [19.0, 5.2],
      [-19.0, -5.2], [-6.5, -5.2], [6.5, -5.2], [19.0, -5.2],
      // North lane -Z sidewalk (clear of X=±14.0 driveways)
      [-21.5, -34.2], [-6.5, -34.2], [6.5, -34.2], [21.5, -34.2],
    ];

    for (let i = 0; i < treePits.length; i++) {
      const [tx, tz] = treePits[i];
      poolPit.get(320).addRing(tx, 0.16, tz, 0.72, 1.02, 0.22, 14, colSand, { groundY: 0.16 });
      poolGrate.get(320).addRing(tx, 0.166, tz, 0.30, 0.70, 0.02, 14, colBronze, { groundY: 0.16 });

      const canopyCol = i % 3 === 0 ? colJacarandaWarm : i % 3 === 1 ? colPrimavera : colFoliage;
      poolTree.get(2200).addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        0.75,
        7.8 + (i % 3) * 0.9,
        colParota,
        canopyCol,
        {
          seed: 1140 + i * 57,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: 0.16,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // 5. entrance_main (TRUE OPEN +Z Portal on Av. Tepeyac at localX=0, localZ=+28.0)
  //    Clear width 3.60m (>=2.8m), clear height 3.80m (>=3.4m), hollow foyer depth 6.0m (>=4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "c114_entrance_stone");
    const poolWood = createPrimPool(grp, matWoodTerra, "c114_entrance_parota");
    const poolIron = createPrimPool(grp, matBronzeIron, "c114_entrance_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c114_entrance_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "c114_entrance_lighting");

    const fz = SOUTH_FACADE_Z;
    const mbSt = poolStone.get(2600);
    const mbWd = poolWood.get(1800);
    const mbIr = poolIron.get(1800);
    const mbGl = poolGlass.get(600);
    const mbOl = poolGlow.get(1400);

    // Threshold apron
    mbSt.addBox(0.0, 0.165, fz + 0.42, 4.6, 0.012, 1.15, colCream, { groundY: 0.16 });

    // Sculpted flanking jambs & fluted pilasters outside clear 3.60m opening (X in [-1.8, +1.8])
    for (const side of [-1, 1]) {
      mbSt.addBox(side * 1.94, 2.10, fz - 0.06, 0.28, 3.88, 0.68, colCream, { groundY: 0.16 });
      mbSt.addCylinder(side * 2.22, 0.16, fz + 0.30, 0.28, 0.26, 3.88, 18, colSand, {
        flutes: 10,
        fluteDepth: 0.075,
        rings: 3,
        groundY: 0.16,
      });
      // Swung-open pivot doors parked flush against side jambs
      mbGl.addBox(side * 1.72, 2.02, fz - 0.78, 0.05, 3.64, 1.48, colAmber, { groundY: 0.16 });
      mbIr.addBox(side * 1.72, 2.02, fz - 1.52, 0.07, 3.68, 0.08, colBronze, { groundY: 0.16 });
    }

    // Marquee canopy strictly above Y = 4.00m
    mbIr.addBox(0.0, 4.18, fz + 0.90, 5.60, 0.30, 2.20, colIronDark, { groundY: 3.96 });
    mbWd.addBox(0.0, 4.38, fz + 0.90, 5.76, 0.14, 2.34, colParota, { groundY: 4.1 });
    for (let s = -10; s <= 10; s++) {
      mbWd.addBox(s * 0.25, 4.00, fz + 0.90, 0.11, 0.05, 2.04, colUmber, { groundY: 3.95 });
    }
    mbIr.addBox(0.0, 4.66, fz + 1.98, 3.90, 0.36, 0.10, colIronDark, { groundY: 4.4 });
    mbOl.addBox(0.0, 4.66, fz + 2.04, 3.62, 0.20, 0.03, colAccent, { groundY: 4.4, aoStrength: 0.02 });

    // Hollow 6.0m-deep furnished lobby foyer (X: -4.6..+4.6, Z: +22.0..+28.0)
    addParametricPatch(
      poolStone,
      18,
      12,
      (u, v) => [-4.6 + u * 9.2, 0.163, fz - v * 6.0],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 6)) % 2 === 0 ? colCream : colSand),
      { groundY: 0.16, uvScaleU: 4.6, uvScaleV: 3.0 }
    );
    // Warm parota acoustic ceiling inside foyer (Y = 4.04..4.26)
    addParametricPatch(
      poolWood,
      20,
      10,
      (u, v) => [-4.6 + u * 9.2, 4.10 + 0.14 * Math.sin(u * Math.PI * 8), fz - 6.0 + v * 6.0],
      colUmber,
      { groundY: 3.9, uvScaleU: 4.6, uvScaleV: 3.0 }
    );

    // Side & rear interior walls closing off foyer cleanly
    mbSt.addBox(-4.52, 2.15, fz - 3.0, 0.18, 3.98, 6.0, colCream, { groundY: 0.16 });
    mbSt.addBox(4.52, 2.15, fz - 3.0, 0.18, 3.98, 6.0, colCream, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.15, fz - 5.92, 9.2, 3.98, 0.18, colParota, { groundY: 0.16 });

    // Reception desk on West & lounge bench on East (leaving central 3.6m path unobstructed!)
    mbSt.addCylinder(-3.2, 0.16, fz - 3.1, 0.85, 0.85, 1.04, 14, colSand, { flutes: 10, fluteDepth: 0.05, groundY: 0.16 });
    mbWd.addCylinder(-3.2, 1.20, fz - 3.1, 0.94, 0.94, 0.07, 14, colParota, { groundY: 1.1 });
    mbWd.addBox(3.25, 0.40, fz - 3.0, 0.82, 0.46, 2.60, colTerracotta, { groundY: 0.16 });
    mbSt.addCylinder(2.35, 0.16, fz - 3.0, 0.46, 0.42, 0.38, 12, colCream, { groundY: 0.16 });

    // Twin bronze elevator doors on rear foyer wall
    for (const ex of [-1.25, 1.25]) {
      mbIr.addBox(ex, 1.50, fz - 5.78, 1.32, 2.64, 0.12, colBronze, { groundY: 0.16 });
      mbIr.addBox(ex, 1.48, fz - 5.70, 1.08, 2.48, 0.05, colIronDark, { groundY: 0.16 });
    }
    mbOl.addBox(0.0, 3.15, fz - 5.76, 4.40, 0.06, 0.06, colAmber, { groundY: 3.0, aoStrength: 0.02 });

    // Twin warm amber halo chandeliers
    for (const cz of [fz - 1.9, fz - 4.3]) {
      mbIr.addCylinder(0.0, 3.42, cz, 0.022, 0.022, 0.68, 7, colBronze, { groundY: 3.3 });
      mbOl.addRing(0.0, 3.36, cz, 0.60, 0.70, 0.06, 20, colAmber, { groundY: 3.2, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Building volumes for both South & North blocks (used by facades + azoteas)
  const southVolumes = [
    { x0: -22.5, x1: -13.5, h: 7.6, floors: 2, col: colTerracotta, whiteRoof: false, pitchedRoof: true },
    { x0: -13.5, x1: -5.0, h: 13.2, floors: 4, col: colCream, whiteRoof: true, pitchedRoof: false },
    { x0: -5.0, x1: 5.0, h: 16.2, floors: 5, col: colCharcoal, whiteRoof: true, pitchedRoof: false },
    { x0: 5.0, x1: 13.5, h: 13.0, floors: 4, col: colSand, whiteRoof: true, pitchedRoof: false },
    { x0: 13.5, x1: 22.5, h: 10.4, floors: 3, col: colIvory, whiteRoof: false, pitchedRoof: true },
  ];

  const northVolumes = [
    { x0: -22.5, x1: -13.5, h: 10.2, floors: 3, col: colIvory, whiteRoof: false, pitchedRoof: true },
    { x0: -13.5, x1: -4.5, h: 13.6, floors: 4, col: colSand, whiteRoof: true, pitchedRoof: false },
    { x0: -4.5, x1: 4.5, h: 16.6, floors: 5, col: colCream, whiteRoof: true, pitchedRoof: false },
    { x0: 4.5, x1: 13.5, h: 12.8, floors: 4, col: colTerracotta, whiteRoof: true, pitchedRoof: false },
    { x0: 13.5, x1: 22.5, h: 7.8, floors: 2, col: colUmber, whiteRoof: false, pitchedRoof: true },
  ];

  // Shared block builder helper
  function buildSteppedBlock(groupName, volumes, zBack, zFront, options = {}) {
    const grp = scene.createMeshGroup(groupName);
    const pools = {
      wall: createPrimPool(grp, matFacade, `${groupName}_walls`),
      stone: createPrimPool(grp, matCantera, `${groupName}_stone`),
      wood: createPrimPool(grp, matWoodTerra, `${groupName}_wood`),
      iron: createPrimPool(grp, matBronzeIron, `${groupName}_iron`),
      glass: createPrimPool(grp, matWarmGlass, `${groupName}_glass`),
      plant: createPrimPool(grp, matBotanical, `${groupName}_planters`),
      glow: createPrimPool(grp, matWarmOled, `${groupName}_glow`),
    };
    const depth = zFront - zBack;
    const zMid = (zFront + zBack) * 0.5;
    const hasMainEntrance = Boolean(options.hasMainEntrance);

    const isEntranceCutout = (x, y) => hasMainEntrance && Math.abs(x) <= 1.82 && y <= 3.98;

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nu = Math.max(14, Math.round(w * 1.8));
      const nv = Math.max(12, Math.round(vol.h * 1.3));

      // +Z front facade
      addParametricPatch(
        pools.wall,
        nu,
        nv,
        (u, v) => {
          const x = vol.x0 + u * w;
          const y = 0.16 + v * vol.h;
          const flute = 0.022 * Math.max(0, Math.sin(u * w * Math.PI * 2.5));
          return [x, y, zFront + flute];
        },
        (u, v) => (0.16 + v * vol.h < 0.96 ? colSand : vol.col),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          skipCell: (uMid, vMid) => isEntranceCutout(vol.x0 + uMid * w, 0.16 + vMid * vol.h),
        }
      );

      // -Z back facade
      addParametricPatch(
        pools.wall,
        nu,
        nv,
        (u, v) => {
          const x = vol.x1 - u * w;
          const y = 0.16 + v * vol.h;
          const flute = 0.018 * Math.max(0, Math.sin(u * w * Math.PI * 2.5));
          return [x, y, zBack - flute];
        },
        (u, v) => (0.16 + v * vol.h < 0.96 ? colSand : shadeColor(vol.col, 0.95)),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      // Side return walls
      const mbSide = pools.wall.get(200);
      mbSide.addBox(vol.x0 + 0.12, 0.16 + vol.h * 0.5, zMid, 0.22, vol.h, depth, vol.col, { groundY: 0.16 });
      mbSide.addBox(vol.x1 - 0.12, 0.16 + vol.h * 0.5, zMid, 0.22, vol.h, depth, vol.col, { groundY: 0.16 });

      // Floor stringcourses (split around entrance_main on central South bay!) & wrap-around cornice
      const mbSt = pools.stone.get(1600);
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (hasMainEntrance && Math.abs(cx) < 1.0 && fy < 4.1) {
          // Skip blocking entrance_main opening
          mbSt.addBox(-3.45, fy, zFront + 0.12, 3.1, 0.20, 0.28, colCream, { groundY: 3.0 });
          mbSt.addBox(3.45, fy, zFront + 0.12, 3.1, 0.20, 0.28, colCream, { groundY: 3.0 });
        } else {
          mbSt.addBox(cx, fy, zFront + 0.12, w + 0.08, 0.20, 0.28, colCream, { groundY: 3.0 });
        }
        mbSt.addBox(cx, fy, zBack - 0.12, w + 0.08, 0.20, 0.28, colCream, { groundY: 3.0 });
      }
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.34, zMid, 0, 0.40, null, colCream, {
        wrapRect: [w + 0.10, depth + 0.10],
        height: 0.36,
        groundY: vol.h,
      });

      // Vertical parota brise-soleil louvers on mid/upper stories
      if (!vol.pitchedRoof) {
        const mbFn = pools.wood.get(1200);
        for (let fx = vol.x0 + 0.7; fx <= vol.x1 - 0.7; fx += 0.95) {
          if (hasMainEntrance && Math.abs(fx) < 2.3) continue;
          mbFn.addCylinder(fx, 4.2, zFront + 0.18, 0.05, 0.05, vol.h - 4.4, 5, colParota, {
            groundY: 4.2,
            capTop: false,
            capBottom: false,
          });
        }
      }
    }

    // Ground-floor arcade bays on central block face
    const arcadeZ = hasMainEntrance ? zBack - 0.32 : zFront + 0.32;
    pools.stone.get(1800).addArcadeRow(0.0, 0.16, arcadeZ, 5, 3.2, 3.6, 0.65, 0.48, colCream, {
      segs: 10,
      groundY: 0.16,
      keystone: true,
    });

    // Ground bays & portones
    if (hasMainEntrance) {
      addGroundBay(pools, -17.5, zFront, 0, 1, true);
      addGroundBay(pools, 17.5, zFront, 0, 1, true);
      for (const bx of [-11.0, -7.2, 7.2, 11.0]) {
        addGroundBay(pools, bx, zFront, 0, 1, false);
      }
    } else {
      addGroundBay(pools, -14.0, zBack, 0, -1, true);
      addGroundBay(pools, 14.0, zBack, 0, -1, true);
      for (const bx of [-19.5, -9.0, 0.0, 9.0, 19.5]) {
        addGroundBay(pools, bx, zBack, 0, -1, false);
      }
    }

    // Upper-story balconies across both long facades
    const balcXs = [-19.5, -15.5, -10.5, -7.0, -3.0, 0.0, 3.0, 7.0, 10.5, 15.5, 19.5];
    for (const bx of balcXs) {
      const vol = volumes.find((v) => bx >= v.x0 && bx <= v.x1) || volumes[2];
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (hasMainEntrance && Math.abs(bx) < 2.8 && fy < 5.0) continue;
        addBalcony(pools, bx, fy, zFront, 0, 1, 2.2);
        addBalcony(pools, bx, fy, zBack, 0, -1, 2.2);
      }
    }

    // Side end windows/balconies (-X = -22.5, +X = +22.5)
    for (const sz of [zBack + depth * 0.25, zMid, zFront - depth * 0.25]) {
      addGroundBay(pools, -22.5, sz, -1, 0, false);
      addGroundBay(pools, 22.5, sz, 1, 0, false);
      addBalcony(pools, -22.5, 0.16 + 3.6, sz, -1, 0, 2.0);
      addBalcony(pools, 22.5, 0.16 + 3.6, sz, 1, 0, 2.0);
    }

    nodeMap.set(groupName, scene.addNode({ name: groupName, mesh: grp.index }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped
  // =========================================================================
  buildSteppedBlock("South_Facade_Block_Stepped", southVolumes, SOUTH_BACK_Z, SOUTH_FACADE_Z, {
    hasMainEntrance: true,
  });

  // =========================================================================
  // 7. North_Facade_Block_Stepped
  // =========================================================================
  buildSteppedBlock("North_Facade_Block_Stepped", northVolumes, NORTH_BACK_Z, NORTH_FRONT_Z, {
    hasMainEntrance: false,
  });

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (10 Rooftops with Parapets, Pitched Teja, Skylights, Solar & HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matWoodTerra, "c114_azotea_decks_teja");
    const poolParapet = createPrimPool(grp, matFacade, "c114_azotea_parapets");
    const poolStone = createPrimPool(grp, matCantera, "c114_azotea_copings_tinacos");
    const poolMetal = createPrimPool(grp, matBronzeIron, "c114_azotea_solar_hvac");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c114_azotea_skylights");

    const buildBlockRoofs = (volumes, zBack, zFront, tag) => {
      const depth = zFront - zBack;
      const zMid = (zFront + zBack) * 0.5;
      for (let i = 0; i < volumes.length; i++) {
        const vol = volumes[i];
        const w = vol.x1 - vol.x0;
        const cx = (vol.x0 + vol.x1) * 0.5;
        const ry = 0.16 + vol.h;

        // Waterproofed flat roof deck (elastomeric white or terracotta)
        addParametricPatch(
          poolDeck,
          8,
          8,
          (u, v) => [vol.x0 + 0.28 + u * (w - 0.56), ry + 0.04 + 0.05 * Math.hypot(u - 0.5, v - 0.5), zBack + 0.28 + v * (depth - 0.56)],
          vol.whiteRoof ? colIvory : colTerracotta,
          { groundY: ry, uvScaleU: 4, uvScaleV: 4 }
        );

        // Perimeter parapet + coping
        const mbP = poolParapet.get(600);
        const mbS = poolStone.get(900);
        const ph = 0.94;
        mbP.addBox(cx, ry + ph * 0.5, zFront - 0.14, w, ph, 0.26, vol.col, { groundY: ry });
        mbP.addBox(cx, ry + ph * 0.5, zBack + 0.14, w, ph, 0.26, vol.col, { groundY: ry });
        mbP.addBox(vol.x0 + 0.14, ry + ph * 0.5, zMid, 0.26, ph, depth - 0.2, vol.col, { groundY: ry });
        mbP.addBox(vol.x1 - 0.14, ry + ph * 0.5, zMid, 0.26, ph, depth - 0.2, vol.col, { groundY: ry });
        mbS.addBox(cx, ry + ph + 0.04, zFront - 0.14, w + 0.06, 0.08, 0.36, colCream, { groundY: ry });
        mbS.addBox(cx, ry + ph + 0.04, zBack + 0.14, w + 0.06, 0.08, 0.36, colCream, { groundY: ry });

        if (vol.pitchedRoof) {
          // Authentic Chapalita terracotta barrel-tile gable cap
          poolDeck.get(1800).addPitchedTileRoof(cx, ry + 0.25, zMid, w - 1.2, 1.35, depth - 2.0, colTerraDark, {
            tilePitch: 0.72,
            maxCourses: 16,
            overhang: 0.45,
            groundY: ry,
          });
        } else {
          // Skylight pyramid
          mbS.addBox(cx, ry + 0.20, zMid + 1.8, 2.6, 0.34, 2.8, colCream, { groundY: ry });
          poolGlass.get(320).addLathe(cx, ry + 0.37, zMid + 1.8, [[1.52, 0], [0.95, 0.38], [0.0, 0.72]], 4, colAmber, {
            phase: Math.PI * 0.25,
            groundY: ry + 0.35,
          });

          // Solar heater / PV collector rack
          const mbMt = poolMetal.get(900);
          addParametricPatch(
            poolMetal,
            8,
            4,
            (u, v) => [cx - w * 0.30 + u * (w * 0.60), ry + 0.34 + 0.45 * (1.0 - v), zBack + 2.0 + v * 2.6],
            (u) => (Math.floor(u * 8) % 2 === 0 ? colParota : colIronDark),
            { groundY: ry, uvScaleU: 4, uvScaleV: 2 }
          );

          // Screened HVAC unit
          mbMt.addBox(cx - w * 0.24, ry + 0.48, zMid - 2.2, 1.7, 0.86, 1.25, colIvory, { groundY: ry });
          mbMt.addRing(cx - w * 0.24, ry + 0.92, zMid - 2.2, 0.22, 0.40, 0.05, 12, colIronDark, { groundY: ry + 0.9 });

          // Tinaco water tank on steel base
          mbMt.addBox(cx + w * 0.24, ry + 0.26, zMid - 2.2, 1.1, 0.42, 1.1, colIronDark, { groundY: ry });
          mbS.addLathe(
            cx + w * 0.24,
            ry + 0.47,
            zMid - 2.2,
            [[0.46, 0], [0.50, 0.38], [0.46, 0.70], [0.50, 0.96], [0.18, 1.24], [0.0, 1.30]],
            12,
            (i + tag) % 2 === 0 ? colCharcoal : colSand,
            { groundY: ry + 0.45 }
          );
        }
      }
    };

    buildBlockRoofs(southVolumes, SOUTH_BACK_Z, SOUTH_FACADE_Z, 0);
    buildBlockRoofs(northVolumes, NORTH_BACK_Z, NORTH_FRONT_Z, 1);

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Heritage Lamps, Bollards, Benches, Street Signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matBronzeIron, "c114_lamps_bollards_iron");
    const poolGlow = createPrimPool(grp, matWarmOled, "c114_lamps_oled_globes");
    const poolWood = createPrimPool(grp, matWoodTerra, "c114_sidewalk_benches");

    const mbIr = poolIron.get(8000);
    const mbGl = poolGlow.get(3500);
    const mbWd = poolWood.get(1800);

    const addStreetLamp = (lx, lz, armDirZ) => {
      mbIr.addLathe(lx, 0.16, lz, [[0.20, 0], [0.18, 0.26], [0.11, 0.56], [0.08, 4.3]], 10, colIronDark, { groundY: 0.16 });
      mbIr.addTube([[lx, 4.36, lz], [lx, 4.74, lz + armDirZ * 0.48], [lx, 4.62, lz + armDirZ * 0.96]], 0.026, 6, colBronze, { groundY: 4.3 });
      mbGl.addLathe(lx, 4.24, lz + armDirZ * 0.96, [[0.0, 0.0], [0.15, 0.12], [0.19, 0.28], [0.10, 0.38], [0.0, 0.40]], 10, colAmber, {
        groundY: 4.2,
        aoStrength: 0.03,
      });
    };

    // Av. Tepeyac +Z lamps (clear of entrance_main X=0)
    for (const lx of [-24.0, -14.8, -4.6, 4.6, 14.8, 24.0]) {
      addStreetLamp(lx, 32.3, -1);
    }
    // Central passage lamps
    for (const lx of [-21.0, -9.5, 0.0, 9.5, 21.0]) {
      addStreetLamp(lx, 4.4, 1);
      addStreetLamp(lx, -4.4, -1);
    }
    // North lane -Z lamps
    for (const lx of [-23.0, -9.0, 9.0, 23.0]) {
      addStreetLamp(lx, -35.2, 1);
    }

    // Pedestrian bollards protecting corners & flanking entrance_main
    const bollardCoords = [
      [-3.1, 29.8], [-2.5, 29.8], [2.5, 29.8], [3.1, 29.8],
      [-25.6, 29.2], [-25.6, 26.8], [25.6, 29.2], [25.6, 26.8],
      [-25.6, -32.2], [-25.6, -29.8], [25.6, -32.2], [25.6, -29.8],
      [-12.0, 4.0], [0.0, 4.0], [12.0, 4.0],
      [-12.0, -4.0], [12.0, -4.0],
    ];
    for (const [bx, bz] of bollardCoords) {
      mbIr.addCylinder(bx, 0.16, bz, 0.085, 0.075, 0.86, 10, colIronDark, { groundY: 0.16 });
      mbGl.addCylinder(bx, 0.90, bz, 0.078, 0.078, 0.08, 10, colAmber, { groundY: 0.85, aoStrength: 0.02 });
    }

    // Parota-slatted benches along Av. Tepeyac & central passage
    const benches = [
      [-10.0, 30.2], [10.0, 30.2],
      [-13.5, 6.0], [13.5, 6.0],
      [-13.5, -6.0], [13.5, -6.0],
    ];
    for (const [bx, bz] of benches) {
      mbWd.addBox(bx, 0.54, bz, 2.0, 0.09, 0.56, colUmber, { groundY: 0.16 });
      mbWd.addBox(bx, 0.86, bz - 0.24, 2.0, 0.34, 0.08, colParota, { groundY: 0.16 });
      mbIr.addBox(bx - 0.80, 0.34, bz, 0.10, 0.36, 0.52, colIronDark, { groundY: 0.16 });
      mbIr.addBox(bx + 0.80, 0.34, bz, 0.10, 0.36, 0.52, colIronDark, { groundY: 0.16 });
    }

    // Intersection street-name signposts (Av. Tepeyac / Av. Patria) at SW & SE corners
    for (const sx of [-24.2, 24.2]) {
      mbIr.addCylinder(sx, 0.16, 30.0, 0.06, 0.055, 3.1, 8, colIronDark, { groundY: 0.16 });
      mbIr.addBox(sx, 3.05, 30.0, 1.35, 0.28, 0.06, colBronze, { groundY: 2.8 });
      mbGl.addBox(sx, 3.05, 30.04, 1.24, 0.20, 0.02, colAccent, { groundY: 2.8, aoStrength: 0.02 });
      mbIr.addBox(sx, 2.72, 30.0, 0.06, 0.28, 1.25, colBronze, { groundY: 2.5 });
      mbGl.addBox(sx + (sx > 0 ? 0.04 : -0.04), 2.72, 30.0, 0.02, 0.20, 1.14, colAccent, { groundY: 2.5, aoStrength: 0.02 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Assemble Root node with exact requiredParts + entrance_main (no mesh on root)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partNames = entry.requiredParts.filter((p) => p !== rootName);
  if (!partNames.includes("entrance_main")) {
    partNames.push("entrance_main");
  }

  const childIndices = partNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: childIndices,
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
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...partNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: SOUTH_FACADE_Z,
        widthM: 3.6,
        heightM: 3.8,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC114();
