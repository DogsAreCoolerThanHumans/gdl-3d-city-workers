#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C151
 * Centro Historico Calle Pedro Moreno Peatonal (Guadalajara, Jalisco)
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
const SHARD_ID = "C151";
const BUILDER_NAME = "build_C151.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Pedro Moreno";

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

function buildC151() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C151_Centro_Historico_Calle_Pedro_Moreno_Peatonal");

  // Warm Zero-Blue OLED PBR Materials
  const matPaving = scene.addMaterial("Paving_Cantera_Basalt_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matCantera = scene.addMaterial("Cantera_Dorada_Centro_Historico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matFacade = scene.addMaterial("Stucco_Colonial_Facades_C151", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracotta_Parota_Azotea_C151", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matIronBronze = scene.addMaterial("Herreria_Hierro_Forjado_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Centro_C151", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Pedro_Moreno_C151", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_OLED_C151", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.58, 0.15],
    doubleSided: true,
  });

  // Palette anchored directly to WORK_QUEUE.json paletteHexes (Zero-Blue)
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraMid = hexToLinear("#C9A173");
  const colTerracotta = hexToLinear("#8E4B32");
  const colDarkStone = hexToLinear("#3A3632");
  const colForestGreen = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  // Complementary warm hues
  const colWarmIvory = hexToLinear("#EDE2D0");
  const colOchre = hexToLinear("#D19A5A");
  const colBrickRed = hexToLinear("#A45236");
  const colBasalt = hexToLinear("#4A443E");
  const colParota = hexToLinear("#6B4226");
  const colBronze = hexToLinear("#9A6B3E");
  const colFoliage = hexToLinear("#3E7B53");
  const colPrimavera = hexToLinear("#E5A33A");
  const colBlossomWarm = hexToLinear("#9E6375"); // warm plum-rose blossom (R > B)
  const colOrange = hexToLinear("#FF6B00");

  // Spatial extents: X in [-34, +34] (68m), Z in [-46, +46] (92m), base strictly at Y = 0.000
  // Central pedestrianized Calle Pedro Moreno runs East-West along Z in [-10.0, +10.0]
  // North Sidewalk Banqueta: Z in [-16.0, -10.0] (plus perimeter walkways)
  // South Sidewalk Banqueta: Z in [+10.0, +16.0] (plus perimeter walkways)
  // North Facade Block Footprint: X in [-30.0, +30.0], Z in [-40.0, -16.0]
  //   -> Its +Z street-front facade lies at Z = -16.00 m
  //   -> entrance_main open portal at (localX = 0, localZ = -16.0, side = "+Z")
  //      Width = 3.60m (X in [-1.80, +1.80]), Height = 3.90m (Y in [0.16, 4.06]), Hollow depth = 6.00m (Z in [-22.0, -16.0])
  // South Facade Block Footprint: X in [-30.0, +30.0], Z in [+16.0, +40.0]
  // Outer cross-street / perimeter pavement: Z in [-46, -40], [+40, +46], X in [-34, -30], [+30, +34]

  const nodeMap = new Map();

  // Shared building volume definitions for North & South blocks
  const northVolumes = [
    { name: "pm_n_corner_w", x0: -30.0, x1: -18.5, h: 10.8, floors: 3, col: colCanteraLight, trim: colWarmIvory, terraRoof: false },
    { name: "pm_n_casona_w", x0: -18.5, x1: -7.5, h: 13.6, floors: 4, col: colOchre, trim: colCanteraLight, terraRoof: true },
    { name: "pm_n_palacio_c", x0: -7.5, x1: 7.5, h: 16.0, floors: 5, col: colWarmIvory, trim: colCanteraMid, terraRoof: false },
    { name: "pm_n_galeria_e", x0: 7.5, x1: 18.5, h: 13.0, floors: 4, col: colTerracotta, trim: colCanteraLight, terraRoof: true },
    { name: "pm_n_corner_e", x0: 18.5, x1: 30.0, h: 9.8, floors: 3, col: colCanteraMid, trim: colWarmIvory, terraRoof: false },
  ];

  const southVolumes = [
    { name: "pm_s_corner_w", x0: -30.0, x1: -18.0, h: 9.6, floors: 3, col: colTerracotta, trim: colCanteraLight, terraRoof: true },
    { name: "pm_s_portal_w", x0: -18.0, x1: -6.5, h: 13.2, floors: 4, col: colCanteraLight, trim: colWarmIvory, terraRoof: false },
    { name: "pm_s_ateneo_c", x0: -6.5, x1: 6.5, h: 15.6, floors: 5, col: colCanteraMid, trim: colWarmIvory, terraRoof: true },
    { name: "pm_s_comercio_e", x0: 6.5, x1: 18.0, h: 12.6, floors: 4, col: colWarmIvory, trim: colCanteraMid, terraRoof: false },
    { name: "pm_s_corner_e", x0: 18.0, x1: 30.0, h: 10.4, floors: 3, col: colBrickRed, trim: colCanteraLight, terraRoof: true },
  ];

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolPave = createPrimPool(grp, matPaving, "pm_paving_base");
    const poolWalk = createPrimPool(grp, matCantera, "pm_banqueta_016m");
    const poolIron = createPrimPool(grp, matIronBronze, "pm_street_drains");

    // Continuous base slab strictly resting at Y = 0.0000
    poolPave.get(64).addBox(0, 0.010, 0, 68.0, 0.020, 92.0, colDarkStone, { groundY: 0.0 });

    // Central pedestrianized Calle Pedro Moreno porphyry cobblestone paseo (Z in [-10.0, +10.0], crowned slightly)
    addParametricPatch(
      poolPave,
      80,
      24,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -10.0 + v * 20.0;
        const centerBand = Math.abs(z) < 2.2;
        const ripple = 0.014 * Math.abs(Math.sin(u * Math.PI * 34) * Math.sin(v * Math.PI * 12));
        return [x, 0.022 + ripple + (centerBand ? 0.008 : 0.0), z];
      },
      (u, v) => {
        const z = -10.0 + v * 20.0;
        const isBorder = Math.abs(z) > 8.6;
        const isMedallion = Math.abs(Math.abs(z) - 4.8) < 0.55;
        if (isBorder) return colBasalt;
        if (isMedallion) return colCanteraMid;
        return (Math.floor(u * 34) + Math.floor(v * 12)) % 2 === 0 ? colCanteraLight : colBasalt;
      },
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 10, flip: true }
    );

    // Outer perimeter cobblestone streets (north Z: -46..-43.2, south Z: +43.2..+46)
    for (const [z0, z1] of [[-46.0, -43.2], [43.2, 46.0]]) {
      addParametricPatch(
        poolPave,
        64,
        6,
        (u, v) => [-34.0 + u * 68.0, 0.020 + 0.010 * Math.abs(Math.sin(u * Math.PI * 32)), z0 + v * (z1 - z0)],
        (u, v) => ((Math.floor(u * 32) + Math.floor(v * 3)) % 2 === 0 ? colDarkStone : colBasalt),
        { groundY: 0.0, uvScaleU: 32, uvScaleV: 2, flip: true }
      );
    }

    // North & South 0.16m raised concrete/cantera banquetas along Calle Pedro Moreno (Z in [-16,-10] & [10,16])
    for (const [zStart, zEnd] of [[-16.0, -10.0], [10.0, 16.0]]) {
      addParametricPatch(
        poolWalk,
        72,
        10,
        (u, v) => {
          const x = -33.2 + u * 66.4;
          const z = zStart + v * (zEnd - zStart);
          const joint = Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.06 ? -0.004 : 0.0;
          return [x, 0.160 + joint, z];
        },
        (u, v) => {
          const edge = v < 0.12 || v > 0.88;
          if (edge) return colCanteraMid;
          return (Math.floor(u * 36) + Math.floor(v * 5)) % 2 === 0 ? colWarmIvory : colCanteraLight;
        },
        { groundY: 0.0, uvScaleU: 33, uvScaleV: 3, flip: true }
      );
    }

    // Perimeter 0.16m banquetas wrapping North & South building blocks (X sides & outer Z edges)
    const mbWk = poolWalk.get(2000);
    // North block outer & side banquetas (X: -33.2..+33.2, Z: -43.2..-40.0; sides X: -33.2..-30.0 & 30.0..33.2, Z: -43.2..-16.0)
    mbWk.addBox(0, 0.080, -41.6, 66.4, 0.160, 3.2, colCanteraLight, { groundY: 0.0 });
    mbWk.addBox(-31.6, 0.080, -28.0, 3.2, 0.160, 24.0, colCanteraLight, { groundY: 0.0 });
    mbWk.addBox(31.6, 0.080, -28.0, 3.2, 0.160, 24.0, colCanteraLight, { groundY: 0.0 });
    // South block outer & side banquetas
    mbWk.addBox(0, 0.080, 41.6, 66.4, 0.160, 3.2, colCanteraLight, { groundY: 0.0 });
    mbWk.addBox(-31.6, 0.080, 28.0, 3.2, 0.160, 24.0, colCanteraLight, { groundY: 0.0 });
    mbWk.addBox(31.6, 0.080, 28.0, 3.2, 0.160, 24.0, colCanteraLight, { groundY: 0.0 });

    // Beveled curbs along all raised banquetas facing Calle Pedro Moreno and outer cross streets
    const curbSpecs = [
      [0, -10.0, 66.4, 0.24],
      [0, 10.0, 66.4, 0.24],
      [0, -43.2, 66.4, 0.24],
      [0, 43.2, 66.4, 0.24],
    ];
    for (const [cx, cz, len, w] of curbSpecs) {
      mbWk.addBox(cx, 0.068, cz, len, 0.136, w, colBasalt, { groundY: 0.0 });
      mbWk.addBox(cx, 0.148, cz, len, 0.024, w * 0.72, colCanteraMid, { groundY: 0.0 });
    }
    // Side beveled curbs along X = ±33.2
    for (const sx of [-1, 1]) {
      for (const cz of [-26.6, 26.6]) {
        mbWk.addBox(sx * 33.2, 0.068, cz, 0.24, 0.136, 33.2, colBasalt, { groundY: 0.0 });
        mbWk.addBox(sx * 33.2, 0.148, cz, 0.18, 0.024, 33.2, colCanteraMid, { groundY: 0.0 });
      }
    }

    // Pedestrian crosswalk bands at X = -29.0 and X = +29.0 across Calle Pedro Moreno
    for (const cx of [-29.0, 29.0]) {
      for (let k = -4; k <= 4; k++) {
        mbWk.addBox(cx, 0.036, k * 1.9, 2.8, 0.012, 0.78, colWarmIvory, { groundY: 0.0 });
      }
    }

    // Cast-iron utility manhole covers along centerline
    const mbIr = poolIron.get(800);
    for (const mx of [-20.0, 0.0, 20.0]) {
      mbIr.addCylinder(mx, 0.022, 0.0, 0.48, 0.46, 0.024, 16, colDarkStone, { groundY: 0.0 });
      mbIr.addRing(mx, 0.044, 0.0, 0.34, 0.44, 0.010, 16, colBronze, { groundY: 0.02 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 ADA Tactile Corner Ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolStone = createPrimPool(grp, matCantera, "pm_ada_ramps_stone");
    const poolTact = createPrimPool(grp, matWarmOled, "pm_ada_tactile_domes");
    const poolIron = createPrimPool(grp, matIronBronze, "pm_ada_bollards");

    const corners = [
      [-31.6, -11.4, -1, 1],
      [31.6, -11.4, 1, 1],
      [-31.6, 11.4, -1, -1],
      [31.6, 11.4, 1, -1],
      [-31.6, -41.8, -1, -1],
      [31.6, -41.8, 1, -1],
      [-31.6, 41.8, -1, 1],
      [31.6, 41.8, 1, 1],
    ];

    const mbSt = poolStone.get(2000);
    const mbTc = poolTact.get(8000);
    const mbIr = poolIron.get(1600);

    for (const [cx, cz, sx, sz] of corners) {
      // Sloped concrete ramp apron descending from 0.16m banqueta to 0.025m street
      addParametricPatch(
        poolStone,
        6,
        6,
        (u, v) => {
          const x = cx - 1.1 + u * 2.2;
          const z = cz - 0.95 + v * 1.9;
          const t = sz > 0 ? 1.0 - v : v;
          return [x, 0.032 + 0.130 * clamp(t, 0, 1), z];
        },
        colWarmIvory,
        { groundY: 0.0, uvScaleU: 1.5, uvScaleV: 1.5, flip: sz < 0 }
      );

      // Raised curb cheeks flanking the ramp
      mbSt.addBox(cx - 1.20, 0.10, cz, 0.18, 0.14, 1.90, colCanteraMid, { groundY: 0.0 });
      mbSt.addBox(cx + 1.20, 0.10, cz, 0.18, 0.14, 1.90, colCanteraMid, { groundY: 0.0 });

      // Tactile warning pad + truncated-dome grid (amber/orange Zero-Blue)
      const padZ = cz + sz * 0.42;
      mbTc.addBox(cx, 0.088, padZ, 1.68, 0.024, 0.92, colAmber, { groundY: 0.0, aoStrength: 0.05 });
      for (let ix = -3; ix <= 3; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          mbTc.addCylinder(cx + ix * 0.22, 0.100, padZ + iz * 0.24, 0.036, 0.022, 0.022, 6, colOrange, {
            groundY: 0.08,
            capBottom: false,
          });
        }
      }

      // Corner safety guard bollard
      mbIr.addCylinder(cx - sx * 1.38, 0.16, cz - sz * 0.65, 0.09, 0.075, 0.88, 10, colDarkStone, { groundY: 0.16 });
      mbIr.addSphere(cx - sx * 1.38, 1.06, cz - sz * 0.65, 0.085, 0.085, 0.085, 6, 8, colBronze, { groundY: 0.9 });
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 Service/Delivery Aprons with Trench Grates)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matPaving, "pm_driveway_aprons");
    const poolGrate = createPrimPool(grp, matIronBronze, "pm_driveway_grates");

    const aprons = [
      { cx: -22.5, cz: -41.6, dirZ: -1, w: 4.4 },
      { cx: 22.5, cz: -41.6, dirZ: -1, w: 4.4 },
      { cx: -22.5, cz: 41.6, dirZ: 1, w: 4.4 },
      { cx: 22.5, cz: 41.6, dirZ: 1, w: 4.4 },
    ];

    const mbAp = poolApron.get(1500);
    const mbGr = poolGrate.get(2500);

    for (const ap of aprons) {
      addParametricPatch(
        poolApron,
        8,
        6,
        (u, v) => {
          const x = ap.cx - ap.w * 0.5 + u * ap.w;
          const z = ap.cz - 1.55 + v * 3.1;
          const slope = ap.dirZ > 0 ? 1.0 - v : v;
          return [x, 0.032 + 0.125 * slope, z];
        },
        (u) => (u < 0.08 || u > 0.92 ? colCanteraMid : colBasalt),
        { groundY: 0.0, uvScaleU: 2.5, uvScaleV: 2.0, flip: ap.dirZ < 0 }
      );
      // Flanking sloped curb flares
      mbAp.addBox(ap.cx - ap.w * 0.5 - 0.18, 0.095, ap.cz, 0.36, 0.14, 3.1, colCanteraMid, { groundY: 0.0 });
      mbAp.addBox(ap.cx + ap.w * 0.5 + 0.18, 0.095, ap.cz, 0.36, 0.14, 3.1, colCanteraMid, { groundY: 0.0 });

      // Recessed cast-iron trench drain grate along inner threshold
      const gz = ap.cz - ap.dirZ * 1.15;
      mbGr.addBox(ap.cx, 0.150, gz, ap.w - 0.2, 0.020, 0.36, colDarkStone, { groundY: 0.12 });
      for (let s = -6; s <= 6; s++) {
        mbGr.addBox(ap.cx + s * 0.30, 0.163, gz, 0.10, 0.014, 0.32, colBronze, { groundY: 0.14 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (12 Off-Asphalt Tree Pits & Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matCantera, "pm_tree_pits_stone");
    const poolGrate = createPrimPool(grp, matIronBronze, "pm_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "pm_jacaranda_primavera_trees");

    // Placed strictly inside the 0.16m raised banquetas, clear of X = 0 entrance_main & corner ramps
    const pits = [
      [-23.5, -13.0], [-14.0, -13.0], [-6.8, -13.0], [6.8, -13.0], [14.0, -13.0], [23.5, -13.0],
      [-23.5, 13.0], [-14.0, 13.0], [-6.8, 13.0], [6.8, 13.0], [14.0, 13.0], [23.5, 13.0],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [tx, tz] = pits[i];
      poolPit.get(512).addRing(tx, 0.16, tz, 0.78, 1.12, 0.24, 16, colCanteraMid, { groundY: 0.16 });
      poolGrate.get(512).addRing(tx, 0.168, tz, 0.30, 0.77, 0.022, 16, colDarkStone, { groundY: 0.16 });

      const foliageCol = i % 3 === 0 ? colBlossomWarm : i % 3 === 1 ? colPrimavera : colFoliage;
      poolTrees.get(4500).addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        0.72,
        6.4 + (i % 3) * 0.75,
        colParota,
        foliageCol,
        {
          seed: 1510 + i * 37,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: 0.16,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // Helper to build a colonial/neoclassical wrought-iron balcony
  const addColonialBalcony = (poolSt, poolGl, poolIr, bx, by, bz, nx, nz) => {
    const yaw = Math.atan2(nx, nz);
    const mbSt = poolSt.get(220);
    const mbGl = poolGl.get(120);
    const mbIr = poolIr.get(700);

    // Tall recessed French window & frame
    mbGl.addBox(bx + nx * 0.03, by + 1.18, bz + nz * 0.03, 1.64, 2.18, 0.08, colAmber, { yaw, groundY: by });
    mbSt.addBox(bx + nx * 0.08, by + 2.34, bz + nz * 0.08, 1.98, 0.20, 0.22, colWarmIvory, { yaw, groundY: by + 2.1 });
    mbSt.addBox(bx + nx * 0.08 - nz * 0.90, by + 1.18, bz + nz * 0.08 + nx * 0.90, 0.18, 2.26, 0.18, colCanteraLight, { yaw, groundY: by });
    mbSt.addBox(bx + nx * 0.08 + nz * 0.90, by + 1.18, bz + nz * 0.08 - nx * 0.90, 0.18, 2.26, 0.18, colCanteraLight, { yaw, groundY: by });

    // Projecting carved cantera balcony slab & corbels
    const px = bx + nx * 0.44;
    const pz = bz + nz * 0.44;
    mbSt.addBox(px, by + 0.09, pz, 2.28, 0.18, 0.88, colCanteraMid, { yaw, groundY: by });
    mbSt.addBox(px - nz * 0.80, by - 0.14, pz + nx * 0.80, 0.20, 0.28, 0.62, colCanteraLight, { yaw, groundY: by - 0.2 });
    mbSt.addBox(px + nz * 0.80, by - 0.14, pz - nx * 0.80, 0.20, 0.28, 0.62, colCanteraLight, { yaw, groundY: by - 0.2 });

    // Wrought-iron railing + vertical balusters
    const lx0 = bx + nx * 0.08 - nz * 1.04;
    const lz0 = bz + nz * 0.08 + nx * 1.04;
    const rx0 = bx + nx * 0.80 - nz * 1.04;
    const rz0 = bz + nz * 0.80 + nx * 1.04;
    const rx1 = bx + nx * 0.80 + nz * 1.04;
    const rz1 = bz + nz * 0.80 - nx * 1.04;
    const lx1 = bx + nx * 0.08 + nz * 1.04;
    const lz1 = bz + nz * 0.08 - nx * 1.04;

    mbIr.addTube(
      [[lx0, by + 1.04, lz0], [rx0, by + 1.04, rz0], [rx1, by + 1.04, rz1], [lx1, by + 1.04, lz1]],
      0.025,
      6,
      colDarkStone,
      { groundY: by }
    );
    for (let sp = -4; sp <= 4; sp++) {
      const t = (sp + 4) / 8;
      mbIr.addCylinder(rx0 + (rx1 - rx0) * t, by + 0.18, rz0 + (rz1 - rz0) * t, 0.016, 0.016, 0.86, 5, colBronze, {
        groundY: by,
        capTop: false,
        capBottom: false,
      });
    }
  };

  const addShopfrontBay = (poolSt, poolGl, poolWd, wx, wz, nx, nz, isPorton = false) => {
    const yaw = Math.atan2(nx, nz);
    if (isPorton) {
      poolWd.get(220).addBox(wx + nx * 0.06, 1.56, wz + nz * 0.06, 2.80, 2.80, 0.12, colParota, { yaw, groundY: 0.16 });
      poolSt.get(220).addBox(wx + nx * 0.14, 3.06, wz + nz * 0.14, 3.24, 0.24, 0.30, colCanteraMid, { yaw, groundY: 2.9 });
    } else {
      poolGl.get(120).addBox(wx + nx * 0.04, 1.72, wz + nz * 0.04, 2.40, 2.68, 0.08, colAmber, { yaw, groundY: 0.16 });
      poolSt.get(220).addBox(wx + nx * 0.14, 0.34, wz + nz * 0.14, 2.60, 0.36, 0.26, colCanteraLight, { yaw, groundY: 0.16 });
      poolWd.get(220).addBox(wx + nx * 0.42, 3.22, wz + nz * 0.42, 2.74, 0.14, 0.82, colTerracotta, { yaw, groundY: 3.0 });
    }
  };

  // =========================================================================
  // 5. North_Facade_Block_Stepped (Open +Z Portal at localX=0, localZ=-16.0!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matFacade, "pm_north_walls");
    const poolStone = createPrimPool(grp, matCantera, "pm_north_stone_trim");
    const poolWood = createPrimPool(grp, matTerracotta, "pm_north_awnings");
    const poolIron = createPrimPool(grp, matIronBronze, "pm_north_ironwork");
    const poolGlass = createPrimPool(grp, matWarmGlass, "pm_north_glazing");

    const fz = -16.0; // +Z street-front facade facing Calle Pedro Moreno
    const rz = -40.0; // -Z rear facade
    const depth = fz - rz; // 24.0m
    const midZ = (fz + rz) * 0.5; // -28.0m

    // Hollow entrance opening on North central palacio at X in [-1.80, +1.80], Y in [0.16, 4.06]
    const isPortalOpening = (x, y) => Math.abs(x) <= 1.80 && y <= 4.06;

    for (const vol of northVolumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nuX = Math.max(16, Math.round(w * 2.0));
      const nvY = Math.max(18, Math.round(vol.h * 1.8));

      // +Z Street-front facade (with skipCell for true hollow walkable entrance_main!)
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x0 + u * w;
          const y = 0.16 + v * vol.h;
          const rust = y < 3.6 ? 0.020 * Math.abs(Math.sin(y * Math.PI * 2.2)) : 0.0;
          return [x, y, fz + rust];
        },
        (u, v) => (0.16 + v * vol.h < 1.05 ? colCanteraMid : vol.col),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          skipCell: (uMid, vMid) => isPortalOpening(vol.x0 + uMid * w, 0.16 + vMid * vol.h),
        }
      );

      // -Z Rear facade
      addParametricPatch(
        poolWall,
        Math.max(12, Math.round(w * 1.2)),
        Math.max(12, Math.round(vol.h * 1.2)),
        (u, v) => [vol.x1 - u * w, 0.16 + v * vol.h, rz],
        (u, v) => (0.16 + v * vol.h < 1.05 ? colCanteraMid : shadeColor(vol.col, 0.94)),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      // Side structural walls between stepped volumes
      const mbW = poolWall.get(300);
      mbW.addBox(vol.x0 + 0.14, 0.16 + vol.h * 0.5, midZ, 0.28, vol.h, depth, vol.col, { groundY: 0.16 });
      mbW.addBox(vol.x1 - 0.14, 0.16 + vol.h * 0.5, midZ, 0.28, vol.h, depth, vol.col, { groundY: 0.16 });

      // Stone belt courses (skipping the doorway band at X in [-2.0, +2.0] on f=1 if below 4.1m)
      const mbSt = poolStone.get(2000);
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (vol.name === "pm_n_palacio_c" && fy < 4.15) {
          mbSt.addBox(vol.x0 + (Math.abs(vol.x0) - 2.0) * 0.5, fy, fz + 0.12, Math.abs(vol.x0) - 2.0, 0.20, 0.28, vol.trim, { groundY: 2.5 });
          mbSt.addBox(vol.x1 - (vol.x1 - 2.0) * 0.5, fy, fz + 0.12, vol.x1 - 2.0, 0.20, 0.28, vol.trim, { groundY: 2.5 });
        } else {
          mbSt.addBox(cx, fy, fz + 0.12, w + 0.08, 0.20, 0.28, vol.trim, { groundY: 2.5 });
        }
        mbSt.addBox(cx, fy, rz - 0.12, w + 0.08, 0.20, 0.28, vol.trim, { groundY: 2.5 });
      }

      // Sculpted roofline cornice wrapping each volume
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.38, midZ, 0, 0.42, null, vol.trim, {
        wrapRect: [w + 0.12, depth + 0.12],
        height: 0.38,
        groundY: vol.h,
      });
    }

    // Populate shopfronts and wrought-iron balconies along +Z & -Z facades
    const balcXs = [-26.5, -22.0, -15.5, -10.5, -4.6, 0.0, 4.6, 10.5, 15.5, 22.0, 26.5];
    for (const bx of balcXs) {
      const vol = northVolumes.find((v) => bx >= v.x0 && bx <= v.x1) || northVolumes[2];
      // Ground-floor bays on +Z (strictly clear of X in [-2.8, +2.8] entrance_main!)
      if (Math.abs(bx) > 2.8) {
        addShopfrontBay(poolStone, poolGlass, poolWood, bx, fz, 0, 1, Math.abs(bx) > 20.0);
      }
      addShopfrontBay(poolStone, poolGlass, poolWood, bx, rz, 0, -1, Math.abs(bx) > 20.0);

      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (Math.abs(bx) < 2.6 && fy < 5.0) continue; // clear of entrance_main marquee
        addColonialBalcony(poolStone, poolGlass, poolIron, bx, fy, fz, 0, 1);
        addColonialBalcony(poolStone, poolGlass, poolIron, bx, fy, rz, 0, -1);
      }
    }

    // Side end facades at X = ±30.0
    for (const z of [-34.0, -28.0, -22.0]) {
      addShopfrontBay(poolStone, poolGlass, poolWood, -30.0, z, -1, 0, false);
      addShopfrontBay(poolStone, poolGlass, poolWood, 30.0, z, 1, 0, false);
      for (let f = 1; f < 3; f++) {
        addColonialBalcony(poolStone, poolGlass, poolIron, -30.0, 0.16 + f * 3.4, z, -1, 0);
        addColonialBalcony(poolStone, poolGlass, poolIron, 30.0, 0.16 + f * 3.2, z, 1, 0);
      }
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({
      name: "North_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. entrance_main (TRUE OPEN walkable portal on +Z of North Block at X=0, Z=-16.0)
  //    Width: 3.60m (>=2.8m), Height: 3.90m (>=3.4m), Hollow Depth: 6.00m (>=4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "pm_entrance_stone");
    const poolWood = createPrimPool(grp, matTerracotta, "pm_entrance_parota");
    const poolIron = createPrimPool(grp, matIronBronze, "pm_entrance_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "pm_entrance_doors_glass");
    const poolGlow = createPrimPool(grp, matWarmOled, "pm_entrance_amber_coves");

    const fz = -16.0;
    const mbSt = poolStone.get(5000);
    const mbWd = poolWood.get(3000);
    const mbIr = poolIron.get(3000);
    const mbGl = poolGlass.get(1500);
    const mbOl = poolGlow.get(2500);

    // Threshold stone apron
    mbSt.addBox(0.0, 0.165, fz + 0.45, 4.60, 0.014, 1.30, colCanteraLight, { groundY: 0.16 });

    // Sculpted flanking fluted neoclassical cantera columns & jambs (leaving clear 3.60m opening!)
    for (const side of [-1, 1]) {
      mbSt.addBox(side * 1.96, 2.11, fz - 0.10, 0.30, 3.90, 0.72, colWarmIvory, { groundY: 0.16 });
      mbSt.addCylinder(side * 2.24, 0.16, fz + 0.34, 0.30, 0.27, 3.94, 20, colCanteraMid, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        groundY: 0.16,
      });
      mbSt.addBox(side * 2.24, 4.18, fz + 0.34, 0.68, 0.24, 0.68, colWarmIvory, { groundY: 4.0 });

      // Swung-open bronze & amber-glass pivot doors parked flush against inside jambs
      mbGl.addBox(side * 1.72, 2.04, fz - 0.85, 0.06, 3.70, 1.50, colAmber, { groundY: 0.16 });
      mbIr.addBox(side * 1.72, 2.04, fz - 1.60, 0.08, 3.74, 0.08, colBronze, { groundY: 0.16 });
      mbIr.addCylinder(side * 1.64, 1.12, fz - 1.32, 0.020, 0.020, 1.55, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered marquee canopy strictly ABOVE Y = 4.08m
    mbIr.addBox(0.0, 4.30, fz + 0.96, 5.40, 0.28, 2.20, colDarkStone, { groundY: 4.1 });
    mbWd.addBox(0.0, 4.50, fz + 0.96, 5.56, 0.14, 2.34, colParota, { groundY: 4.3 });
    for (let s = -9; s <= 9; s++) {
      mbWd.addBox(s * 0.26, 4.13, fz + 0.96, 0.10, 0.05, 1.98, colOchre, { groundY: 4.1 });
    }
    mbOl.addBox(0.0, 4.46, fz + 2.09, 3.80, 0.18, 0.04, colOrange, { groundY: 4.3, aoStrength: 0.02 });

    // Hollow 6.0m-deep walkable vestibule foyer (X in [-4.5, +4.5], Z in [-22.0, -16.0])
    addParametricPatch(
      poolStone,
      16,
      12,
      (u, v) => [-4.5 + u * 9.0, 0.164, fz - v * 6.0],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 6)) % 2 === 0 ? colWarmIvory : colCanteraLight),
      { groundY: 0.16, uvScaleU: 4.5, uvScaleV: 3.0, flip: true }
    );
    // Coffered warm-wood ceiling (Y = 4.20m)
    mbWd.addBox(0.0, 4.26, fz - 3.0, 9.0, 0.18, 6.0, colParota, { groundY: 4.0 });
    for (let r = -2; r <= 2; r++) {
      mbWd.addBox(r * 1.6, 4.12, fz - 3.0, 0.20, 0.14, 5.9, colTerracotta, { groundY: 4.0 });
    }

    // Interior side & rear partition walls (strictly behind doorway)
    mbSt.addBox(-4.42, 2.20, fz - 3.0, 0.18, 4.08, 6.0, colWarmIvory, { groundY: 0.16 });
    mbSt.addBox(4.42, 2.20, fz - 3.0, 0.18, 4.08, 6.0, colWarmIvory, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.20, fz - 5.92, 9.0, 4.08, 0.18, colParota, { groundY: 0.16 });

    // Reception desk on West & lounge bench on East (central 3.6m aisle completely open!)
    mbSt.addCylinder(-3.1, 0.16, fz - 3.2, 0.85, 0.85, 1.02, 16, colCanteraMid, { flutes: 10, fluteDepth: 0.06, groundY: 0.16 });
    mbWd.addCylinder(-3.1, 1.18, fz - 3.2, 0.96, 0.96, 0.07, 16, colParota, { groundY: 1.1 });
    mbWd.addBox(3.1, 0.40, fz - 3.2, 0.82, 0.46, 2.60, colTerracotta, { groundY: 0.16 });

    // Rear twin bronze elevator doors & warm OLED halo rings
    for (const ex of [-1.25, 1.25]) {
      mbIr.addBox(ex, 1.54, fz - 5.76, 1.32, 2.72, 0.12, colBronze, { groundY: 0.16 });
      mbIr.addBox(ex, 1.52, fz - 5.68, 1.06, 2.54, 0.05, colDarkStone, { groundY: 0.16 });
    }
    mbOl.addBox(0.0, 3.22, fz - 5.72, 4.20, 0.07, 0.05, colAmber, { groundY: 3.1, aoStrength: 0.02 });
    for (const cz of [fz - 1.9, fz - 4.1]) {
      mbIr.addCylinder(0.0, 3.55, cz, 0.022, 0.022, 0.62, 6, colBronze, { groundY: 3.4 });
      mbOl.addRing(0.0, 3.48, cz, 0.64, 0.74, 0.06, 20, colAmber, { groundY: 3.4, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. South_Facade_Block_Stepped (With Ground-Floor Portales Arcade Row!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matFacade, "pm_south_walls");
    const poolStone = createPrimPool(grp, matCantera, "pm_south_portales_stone");
    const poolWood = createPrimPool(grp, matTerracotta, "pm_south_awnings");
    const poolIron = createPrimPool(grp, matIronBronze, "pm_south_ironwork");
    const poolGlass = createPrimPool(grp, matWarmGlass, "pm_south_glazing");

    const fz = 16.0; // -Z street-front facade facing Calle Pedro Moreno
    const rz = 40.0; // +Z rear facade
    const depth = rz - fz; // 24.0m
    const midZ = (fz + rz) * 0.5; // +28.0m

    for (const vol of southVolumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nuX = Math.max(14, Math.round(w * 1.8));
      const nvY = Math.max(16, Math.round(vol.h * 1.6));

      // -Z Street-front facade
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => [vol.x1 - u * w, 0.16 + v * vol.h, fz],
        (u, v) => (0.16 + v * vol.h < 1.05 ? colCanteraMid : vol.col),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      // +Z Rear facade
      addParametricPatch(
        poolWall,
        Math.max(12, Math.round(w * 1.2)),
        Math.max(12, Math.round(vol.h * 1.2)),
        (u, v) => [vol.x0 + u * w, 0.16 + v * vol.h, rz],
        (u, v) => (0.16 + v * vol.h < 1.05 ? colCanteraMid : shadeColor(vol.col, 0.94)),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      const mbW = poolWall.get(300);
      mbW.addBox(vol.x0 + 0.14, 0.16 + vol.h * 0.5, midZ, 0.28, vol.h, depth, vol.col, { groundY: 0.16 });
      mbW.addBox(vol.x1 - 0.14, 0.16 + vol.h * 0.5, midZ, 0.28, vol.h, depth, vol.col, { groundY: 0.16 });

      const mbSt = poolStone.get(2000);
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        mbSt.addBox(cx, fy, fz - 0.12, w + 0.08, 0.20, 0.28, vol.trim, { groundY: 2.5 });
        mbSt.addBox(cx, fy, rz + 0.12, w + 0.08, 0.20, 0.28, vol.trim, { groundY: 2.5 });
      }
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.38, midZ, 0, 0.42, null, vol.trim, {
        wrapRect: [w + 0.12, depth + 0.12],
        height: 0.38,
        groundY: vol.h,
      });
    }

    // Authentic Guadalajara neoclassical Portales arcade row on central South block facing Calle Pedro Moreno
    poolStone.get(8000).addArcadeRow(0.0, 0.16, fz - 0.95, 6, 3.80, 4.10, 0.58, 0.56, colCanteraLight, {
      yaw: Math.PI,
      segs: 12,
      keystone: true,
      groundY: 0.16,
    });

    const balcXs = [-26.5, -21.5, -15.5, -10.0, -4.5, 0.0, 4.5, 10.0, 15.5, 21.5, 26.5];
    for (const bx of balcXs) {
      const vol = southVolumes.find((v) => bx >= v.x0 && bx <= v.x1) || southVolumes[2];
      addShopfrontBay(poolStone, poolGlass, poolWood, bx, fz, 0, -1, Math.abs(bx) > 20.0);
      addShopfrontBay(poolStone, poolGlass, poolWood, bx, rz, 0, 1, Math.abs(bx) > 20.0);

      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        addColonialBalcony(poolStone, poolGlass, poolIron, bx, fy, fz, 0, -1);
        addColonialBalcony(poolStone, poolGlass, poolIron, bx, fy, rz, 0, 1);
      }
    }

    for (const z of [22.0, 28.0, 34.0]) {
      addShopfrontBay(poolStone, poolGlass, poolWood, -30.0, z, -1, 0, false);
      addShopfrontBay(poolStone, poolGlass, poolWood, 30.0, z, 1, 0, false);
      for (let f = 1; f < 3; f++) {
        addColonialBalcony(poolStone, poolGlass, poolIron, -30.0, 0.16 + f * 3.2, z, -1, 0);
        addColonialBalcony(poolStone, poolGlass, poolIron, 30.0, 0.16 + f * 3.4, z, 1, 0);
      }
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({
      name: "South_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (10 Multi-Level Roof Decks & Equipment)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerracotta, "pm_azotea_decks");
    const poolParapet = createPrimPool(grp, matFacade, "pm_azotea_parapets");
    const poolStone = createPrimPool(grp, matCantera, "pm_azotea_copings");
    const poolMetal = createPrimPool(grp, matIronBronze, "pm_azotea_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matWarmGlass, "pm_azotea_skylights");

    const allRoofs = [
      ...northVolumes.map((v) => ({ ...v, z0: -40.0, z1: -16.0 })),
      ...southVolumes.map((v) => ({ ...v, z0: 16.0, z1: 40.0 })),
    ];

    for (let i = 0; i < allRoofs.length; i++) {
      const vol = allRoofs[i];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const ry = 0.16 + vol.h;

      // Elastomeric ivory or terracotta roof slab
      poolDeck.get(120).addBox(cx, ry + 0.08, cz, w - 0.3, 0.16, d - 0.3, vol.terraRoof ? colTerracotta : colWarmIvory, { groundY: ry });

      // Parapets with cantera coping caps
      const mbP = poolParapet.get(400);
      const mbS = poolStone.get(500);
      const ph = 0.92;
      mbP.addBox(cx, ry + ph * 0.5, vol.z0 + 0.18, w, ph, 0.32, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, vol.z1 - 0.18, w, ph, 0.32, vol.col, { groundY: ry });
      mbP.addBox(vol.x0 + 0.18, ry + ph * 0.5, cz, 0.32, ph, d, vol.col, { groundY: ry });
      mbP.addBox(vol.x1 - 0.18, ry + ph * 0.5, cz, 0.32, ph, d, vol.col, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, vol.z0 + 0.18, w + 0.08, 0.10, 0.42, colCanteraLight, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, vol.z1 - 0.18, w + 0.08, 0.10, 0.42, colCanteraLight, { groundY: ry });

      // Pyramid amber skylight
      mbS.addBox(cx, ry + 0.24, cz + 3.2, 2.6, 0.32, 3.0, colCanteraLight, { groundY: ry });
      poolGlass.get(300).addLathe(cx, ry + 0.40, cz + 3.2, [[1.55, 0], [0.95, 0.42], [0.0, 0.72]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.38,
      });

      // Screened HVAC unit
      const mbM = poolMetal.get(1200);
      mbM.addBox(cx - w * 0.24, ry + 0.54, cz - 3.6, 1.9, 0.88, 1.4, colWarmIvory, { groundY: ry });
      mbM.addRing(cx - w * 0.24, ry + 0.99, cz - 3.6, 0.22, 0.42, 0.05, 12, colDarkStone, { groundY: ry + 0.9 });

      // Solar thermal water heater rack (warm bronze/dark-stone collector, zero blue)
      mbM.addBox(cx + w * 0.18, ry + 0.36, cz - 4.4, 2.2, 0.12, 1.5, colDarkStone, { groundY: ry });
      mbM.addCylinder(cx + w * 0.18, ry + 0.44, cz - 5.1, 0.24, 0.24, 0.68, 10, colBronze, { groundY: ry + 0.4 });

      // Traditional rooftop Tinaco water tank on plinth
      mbM.addBox(cx + w * 0.24, ry + 0.28, cz + 1.4, 1.15, 0.42, 1.15, colDarkStone, { groundY: ry });
      mbS.addLathe(
        cx + w * 0.24,
        ry + 0.49,
        cz + 1.4,
        [[0.48, 0], [0.52, 0.40], [0.48, 0.72], [0.52, 0.96], [0.18, 1.24], [0.0, 1.30]],
        12,
        i % 2 === 0 ? colDarkStone : colCanteraMid,
        { groundY: ry + 0.48 }
      );
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Lamps, Bollards, Benches, Wayfinding)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIronBronze, "pm_lamps_bollards_iron");
    const poolStone = createPrimPool(grp, matCantera, "pm_benches_planters_stone");
    const poolWood = createPrimPool(grp, matTerracotta, "pm_bench_slats_parota");
    const poolGlow = createPrimPool(grp, matWarmOled, "pm_lamp_globes_amber");

    const mbIr = poolIron.get(8000);
    const mbSt = poolStone.get(2500);
    const mbWd = poolWood.get(2000);
    const mbGl = poolGlow.get(3500);

    // 14 Ornate Centro Historico cast-iron streetlamps along both sides of Calle Pedro Moreno
    const lampXs = [-27.0, -18.5, -10.5, -3.8, 3.8, 10.5, 18.5, 27.0];
    for (const lx of lampXs) {
      for (const side of [-1, 1]) {
        const lz = side * 10.85;
        mbIr.addLathe(lx, 0.16, lz, [[0.22, 0], [0.20, 0.28], [0.12, 0.62], [0.09, 3.95], [0.14, 4.18]], 12, colDarkStone, {
          groundY: 0.16,
        });
        mbIr.addTube([[lx, 4.12, lz], [lx, 4.54, lz - side * 0.48], [lx, 4.44, lz - side * 0.92]], 0.028, 6, colBronze, {
          groundY: 4.0,
        });
        mbGl.addLathe(lx, 4.04, lz - side * 0.92, [[0.0, 0.0], [0.17, 0.12], [0.21, 0.28], [0.11, 0.39], [0.0, 0.42]], 12, colAmber, {
          groundY: 4.0,
          aoStrength: 0.02,
        });
      }
    }

    // Pedestrian stone-and-iron bollards defining the Calle Pedro Moreno pedestrian zone
    for (let bx = -24.0; bx <= 24.0; bx += 6.0) {
      if (Math.abs(bx) < 3.0) continue;
      for (const side of [-1, 1]) {
        const bz = side * 9.55;
        mbSt.addCylinder(bx, 0.024, bz, 0.14, 0.12, 0.78, 10, colCanteraMid, { groundY: 0.02 });
        mbIr.addSphere(bx, 0.84, bz, 0.125, 0.10, 0.125, 6, 8, colBronze, { groundY: 0.7 });
      }
    }

    // Parota & wrought-iron promenade benches along the pedestrian street
    for (const bx of [-18.5, -10.5, 10.5, 18.5]) {
      for (const side of [-1, 1]) {
        const bz = side * 12.2;
        mbWd.addBox(bx, 0.56, bz, 2.2, 0.09, 0.54, colParota, { groundY: 0.16 });
        mbWd.addBox(bx, 0.86, bz + side * 0.22, 2.2, 0.34, 0.07, colParota, { groundY: 0.5 });
        mbIr.addBox(bx - 0.90, 0.36, bz, 0.09, 0.40, 0.52, colDarkStone, { groundY: 0.16 });
        mbIr.addBox(bx + 0.90, 0.36, bz, 0.09, 0.40, 0.52, colDarkStone, { groundY: 0.16 });
      }
    }

    // Two Centro Historico wayfinding totems at East & West ends of Pedro Moreno
    for (const wx of [-26.0, 26.0]) {
      mbIr.addBox(wx, 1.38, 0.0, 0.28, 2.72, 0.92, colDarkStone, { groundY: 0.02 });
      mbSt.addBox(wx, 0.14, 0.0, 0.48, 0.24, 1.12, colCanteraMid, { groundY: 0.02 });
      mbGl.addBox(wx + (wx > 0 ? -0.15 : 0.15), 1.85, 0.0, 0.04, 1.24, 0.72, colAmber, { groundY: 1.0, aoStrength: 0.03 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // Build ordered children list: every non-root requiredPart + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childPartNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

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

  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: 0,
      localZ: -16.0,
      widthM: 3.6,
      heightM: 3.9,
      hollowDepthM: 6.0,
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
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childPartNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC151();
