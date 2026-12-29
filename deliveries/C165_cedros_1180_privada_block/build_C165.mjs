#!/usr/bin/env node
/**
 * Wave-9 Tier-S Corridor Shard Builder: C165
 * Calzada de los Cedros 1180 & Privada Cedros Block (Ciudad Granja, Zapopan)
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
const SHARD_ID = "C165";
const BUILDER_NAME = "build_C165.mjs";
const AUTHOR_ALIAS = "agyr";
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

function buildC165() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C165_Calzada_De_Los_Cedros_1180_Block");

  // Strictly Zero-Blue Ciudad Granja / Calzada de los Cedros PBR Materials
  const matRoadCobble = scene.addMaterial("Empedrado_Y_Asfalto_Cedros", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matTravertineCantera = scene.addMaterial("Cantera_Y_Travertino_Cedros", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matMasonryFacade = scene.addMaterial("Fachadas_Cedros_1180", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matParotaTerra = scene.addMaterial("Parota_Y_Teja_Privada_Cedros", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.56,
    doubleSided: true,
  });
  const matBronzeSteel = scene.addMaterial("Bronce_Y_Herreria_Cedros", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Residencial_Ambar", {
    baseColorFactor: [0.38, 0.31, 0.23, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Calzada_Cedros", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar_Cedros", {
    baseColorFactor: [1.0, 0.88, 0.55, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.15,
    emissiveFactor: [0.97, 0.58, 0.14],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Palette
  const colAsphalt = hexToLinear("#302B28");
  const colCobbleDark = hexToLinear("#4D3F36");
  const colCobbleWarm = hexToLinear("#6B574A");
  const colRecinto = hexToLinear("#453F3B");
  const colTravertine = hexToLinear("#ECE2D2");
  const colCantera = hexToLinear("#D7B68F");
  const colSandstone = hexToLinear("#CEAB86");
  const colBrickTerra = hexToLinear("#B75738");
  const colIvoryStucco = hexToLinear("#F4ECE0");
  const colParota = hexToLinear("#6E4428");
  const colParotaLight = hexToLinear("#965F3B");
  const colBronze = hexToLinear("#A17243");
  const colSteelDark = hexToLinear("#24201D");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#447D54");
  const colPrimavera = hexToLinear("#F0AD38");
  const colTabachin = hexToLinear("#E45B20");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Exact Spatial Layout matching manifest.entrances[0] (localX: 0, localZ: 10, side: "+Z"):
  //   Parcel: X in [-36.0, +36.0] (72.0m), Z in [-16.0, +21.0] (37.0m), minY = 0.0000 m
  //   0.160m Banquetas: X in [-32.0, +32.0], Z in [-12.6, +14.2]
  //   Multi-Building Row Mass: X in [-28.5, +28.5], Z in [-9.6, +10.0]
  //     -> +Z street-front facade lies STRICTLY at Z = +10.00 m!
  //     -> entrance_main centered at (localX = 0.0, localZ = +10.0):
  //        100% OPEN walkable portal X in [-1.55, +1.55] (3.10m >= 2.6m) x Y in [0.16, 3.74] (3.58m >= 3.2m)!
  //        Leads into a 5.8m-deep furnished hollow lobby foyer (Z = +10.0 -> +4.2, >= 5.0m hollowDepthM)!

  const nodeMap = new Map();

  // =========================================================================
  // 1. road_cobble_asphalt (Y = 0.0000 m base, Calzada de los Cedros Cobble-Asphalt Avenue & Privada Lanes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("road_cobble_asphalt");
    const poolRoad = createPrimPool(grp, matRoadCobble, "cedros_cobble_asphalt_road");
    const poolMark = createPrimPool(grp, matTravertineCantera, "cedros_crosswalks_camellon");
    const poolIron = createPrimPool(grp, matBronzeSteel, "cedros_manholes");

    // Strict Y = 0.0000..0.0120 m base plate
    poolRoad.get(64).addBox(0, 0.006, 2.5, 72.0, 0.012, 37.0, colAsphalt, { groundY: 0.0 });

    // +Z Calzada de los Cedros Hybrid River-Cobblestone Shoulders & Crowned Asphalt Center Lanes (Z: +14.2..+21.0)
    addParametricPatch(
      poolRoad,
      144,
      20,
      (u, v) => {
        const x = -36.0 + u * 72.0;
        const z = 21.0 - v * 6.8;
        const isCobbleShoulder = v > 0.68 || v < 0.18;
        const pillow = isCobbleShoulder ? 0.015 * Math.abs(Math.sin(u * Math.PI * 72) * Math.sin(v * Math.PI * 10)) : 0.014 * Math.sin(v * Math.PI);
        return [x, 0.012 + pillow, z];
      },
      (u, v) => {
        if (v > 0.68 || v < 0.18) {
          return (Math.floor(u * 72) + Math.floor(v * 10)) % 2 === 0 ? colCobbleDark : colCobbleWarm;
        }
        return colAsphalt;
      },
      { groundY: 0.0, uvScaleU: 36, uvScaleV: 3.4 }
    );

    // -Z Rear Privada Cobblestone Lane (Z: -16.0..-12.6) & -X / +X Privada Cedros Access Lanes
    addParametricPatch(
      poolRoad,
      108,
      10,
      (u, v) => {
        const x = -36.0 + u * 72.0;
        const z = -12.6 - v * 3.4;
        const pillow = 0.014 * Math.abs(Math.sin(u * Math.PI * 54) * Math.sin(v * Math.PI * 5));
        return [x, 0.012 + pillow, z];
      },
      (u, v) => ((Math.floor(u * 54) + Math.floor(v * 5)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
      { groundY: 0.0, uvScaleU: 36, uvScaleV: 1.7 }
    );

    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolRoad,
        10,
        48,
        (u, v) => {
          const x = (sx < 0 ? -36.0 : 32.0) + u * 4.0;
          const z = 14.2 - v * 26.8;
          const pillow = 0.014 * Math.abs(Math.sin(u * Math.PI * 5) * Math.sin(v * Math.PI * 24));
          return [x, 0.012 + pillow, z];
        },
        (u, v) => ((Math.floor(u * 5) + Math.floor(v * 24)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
        { groundY: 0.0, uvScaleU: 2, uvScaleV: 13.4 }
      );
    }

    // Cantera Speed-Table Pedestrian Crosswalks & Dashed Centerline Markings
    const mbMk = poolMark.get(4000);
    for (const cx of [-30.0, 30.0]) {
      for (let k = 0; k < 6; k++) {
        mbMk.addBox(cx, 0.026, 15.2 + k * 0.85, 2.6, 0.012, 0.44, colIvoryStucco, { groundY: 0.0 });
      }
    }
    for (let d = -6; d <= 6; d++) {
      mbMk.addBox(d * 4.2, 0.026, 17.6, 2.1, 0.010, 0.15, colAmber, { groundY: 0.0 });
    }
    for (const mx of [-16.0, 0.0, 16.0]) {
      poolIron.get(512).addCylinder(mx, 0.016, 16.4, 0.44, 0.42, 0.020, 18, colSteelDark, { groundY: 0.0 });
    }

    nodeMap.set("road_cobble_asphalt", scene.addNode({ name: "road_cobble_asphalt", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_curbs (0.160m Travertine & Recinto Banquetas, Corner ADA Ramps, Cocheras & Bronze Lamps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curbs");
    const poolWalk = createPrimPool(grp, matTravertineCantera, "cedros_banqueta_016m");
    const poolTact = createPrimPool(grp, matWarmOled, "cedros_ada_tactile_lamps");
    const poolWood = createPrimPool(grp, matParotaTerra, "cedros_sidewalk_benches");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "cedros_streetlamps_bollards");

    const isCornerRamp = (x, z) => Math.abs(x) > 29.6 && (z > 12.0 || z < -10.6);
    const isCochera = (x, z) =>
      (z > 11.2 && (Math.abs(x - (-24.0)) < 2.2 || Math.abs(x - 24.0) < 2.2)) ||
      (z < -10.4 && Math.abs(x - 0.0) < 2.4);

    const banquetaY = (x, z) => {
      if (isCornerRamp(x, z)) {
        const tx = clamp((32.0 - Math.abs(x)) / 2.4, 0, 1);
        const tz = z > 0 ? clamp((14.2 - z) / 2.2, 0, 1) : clamp((12.6 + z) / 2.0, 0, 1);
        return 0.018 + 0.142 * Math.min(1, (tx + tz) * 0.65);
      }
      if (isCochera(x, z)) {
        const tz = z > 0 ? clamp((14.2 - z) / 3.0, 0, 1) : clamp((12.6 + z) / 2.2, 0, 1);
        return 0.018 + 0.142 * tz;
      }
      return 0.160 - 0.003 * (Math.abs(Math.sin(x * Math.PI)) < 0.07 ? 1 : 0);
    };

    // +Z Calzada de los Cedros 4.2m Main Banqueta (Z: 10.0..14.2) & -Z Rear 3.0m Banqueta (Z: -12.6..-9.6)
    addParametricPatch(
      poolWalk,
      128,
      14,
      (u, v) => {
        const x = -32.0 + u * 64.0;
        const z = 14.2 - v * 4.2;
        return [x, banquetaY(x, z), z];
      },
      (u, v, p) => (p[1] < 0.145 ? colIvoryStucco : (v < 0.14 ? colRecinto : ((Math.floor(u * 32) + Math.floor(v * 5)) % 2 === 0 ? colTravertine : colCantera))),
      { groundY: 0.0, uvScaleU: 32, uvScaleV: 2.1 }
    );

    addParametricPatch(
      poolWalk,
      112,
      10,
      (u, v) => {
        const x = -32.0 + u * 64.0;
        const z = -9.6 - v * 3.0;
        return [x, banquetaY(x, z), z];
      },
      (u, v, p) => (p[1] < 0.145 ? colIvoryStucco : colCantera),
      { groundY: 0.0, uvScaleU: 32, uvScaleV: 1.5 }
    );

    // -X & +X Side Banquetas (X: -32..-28.5 and 28.5..32, Z: -9.6..+10.0)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolWalk,
        12,
        44,
        (u, v) => [(sx < 0 ? -32.0 : 28.5) + u * 3.5, banquetaY((sx < 0 ? -32.0 : 28.5) + u * 3.5, 10.0 - v * 19.6), 10.0 - v * 19.6],
        colTravertine,
        { groundY: 0.0, uvScaleU: 1.8, uvScaleV: 10 }
      );
    }

    // Beveled 0.160m Outer Curbs
    const mbCb = poolWalk.get(1500);
    mbCb.addBox(0, 0.082, 14.14, 64.0, 0.156, 0.20, colRecinto, { groundY: 0.0 });
    mbCb.addBox(0, 0.082, -12.54, 64.0, 0.156, 0.20, colRecinto, { groundY: 0.0 });
    mbCb.addBox(-31.94, 0.082, 0.8, 0.20, 0.156, 26.8, colRecinto, { groundY: 0.0 });
    mbCb.addBox(31.94, 0.082, 0.8, 0.20, 0.156, 26.8, colRecinto, { groundY: 0.0 });

    // 4 Corner ADA Wheelchair Tactile Dome Pads + 8 Ciudad Granja Cast-Bronze Streetlamps & 6 Benches
    const mbTc = poolTact.get(9000);
    const mbBz = poolBronze.get(10000);
    const mbWd = poolWood.get(3000);

    for (const sx of [-1, 1]) {
      for (const [cz, sz] of [[13.1, 1], [-11.6, -1]]) {
        const cx = sx * 30.8;
        mbTc.addBox(cx, 0.095, cz, 1.50, 0.022, 1.30, colAmber, { groundY: 0.0, aoStrength: 0.06 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -2; iz <= 2; iz++) {
            mbTc.addCylinder(cx + ix * 0.25, 0.106, cz + iz * 0.22, 0.038, 0.025, 0.018, 8, colOrange, {
              groundY: 0.08,
              capBottom: false,
            });
          }
        }
        mbBz.addCylinder(cx - sx * 1.1, 0.15, cz - sz * 0.7, 0.09, 0.08, 0.84, 12, colBronze, { groundY: 0.15 });
      }
    }

    // Cochera trench drain grates at X = -24, X = +24 on +Z
    for (const gx of [-24.0, 24.0]) {
      for (let k = -5; k <= 5; k++) {
        mbBz.addBox(gx + k * 0.38, 0.162, 11.1, 0.20, 0.018, 0.30, colSteelDark, { groundY: 0.15 });
      }
    }

    // 8 Cast-Bronze Ciudad Granja Streetlamps along Calzada de los Cedros (clear of X = 0.0 entrance_main!)
    const lampX = [-27.5, -19.5, -11.5, -4.5, 4.5, 11.5, 19.5, 27.5];
    for (const lx of lampX) {
      mbBz.addLathe(lx, 0.16, 13.55, [[0.22, 0], [0.20, 0.24], [0.12, 0.50], [0.09, 4.2]], 14, colSteelDark, { groundY: 0.16 });
      mbBz.addTube([[lx, 4.28, 13.55], [lx, 4.65, 13.0], [lx, 4.55, 12.45]], 0.028, 8, colBronze, { groundY: 4.2 });
      mbTc.addLathe(lx, 4.18, 12.45, [[0.0, 0.0], [0.16, 0.12], [0.20, 0.28], [0.10, 0.38], [0.0, 0.40]], 14, colAmber, {
        groundY: 4.1,
        aoStrength: 0.03,
      });
    }

    // 6 Parota-Slatted Promenade Benches
    for (const bx of [-20.5, -13.5, -5.8, 5.8, 13.5, 20.5]) {
      mbWd.addBox(bx, 0.54, 12.8, 2.0, 0.09, 0.55, colParotaLight, { groundY: 0.16 });
      mbBz.addBox(bx - 0.82, 0.33, 12.8, 0.10, 0.34, 0.52, colSteelDark, { groundY: 0.16 });
      mbBz.addBox(bx + 0.82, 0.33, 12.8, 0.10, 0.34, 0.52, colSteelDark, { groundY: 0.16 });
    }

    nodeMap.set("banqueta_016m_curbs", scene.addNode({ name: "banqueta_016m_curbs", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open +Z Cedros 1180 Portal + Furnished 5.8m-Deep Walkable Lobby Foyer at localX = 0.0, localZ = +10.0!)
  //    Clear walkable opening: X in [-1.55, +1.55] (3.10m >= 2.6m) x Y in [0.16, 3.74] (3.58m >= 3.2m)
  //    Hollow Lobby Foyer inside: X in [-4.8, +4.8], Z in [+4.2, +10.0] (5.8m deep >= 5.0m hollowDepthM)!
  //    ZERO polygons blocking doorway!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolTrav = createPrimPool(grp, matTravertineCantera, "cedros_main_portal_foyer_stone");
    const poolWood = createPrimPool(grp, matParotaTerra, "cedros_main_portal_foyer_parota");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "cedros_main_portal_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "cedros_main_open_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "cedros_main_foyer_lighting");

    const fz = 10.0;
    const mbTr = poolTrav.get(8000);
    const mbWd = poolWood.get(6000);
    const mbBz = poolBronze.get(6000);
    const mbGl = poolGlass.get(2000);
    const mbOl = poolGlow.get(5000);

    // --- Exterior Portal Frame at (0.0, +10.0) ---
    mbTr.addBox(0.0, 0.163, fz + 0.35, 4.00, 0.012, 1.10, colTravertine, { groundY: 0.16 });

    for (const side of [-1, 1]) {
      const px = side * 1.88; // Clear aperture between jambs = 3.16m!
      mbTr.addBox(side * 1.66, 1.98, fz - 0.08, 0.20, 3.64, 0.64, colTravertine, { groundY: 0.16 });
      mbTr.addCylinder(px, 0.16, fz + 0.30, 0.28, 0.26, 3.68, 22, colCantera, {
        flutes: 12,
        fluteDepth: 0.08,
        rings: 4,
        groundY: 0.16,
      });
      // Swung-open Bronze-and-Glass Pivot Doors parked flush against interior jambs (X = ±1.48, Z = 8.5..10.0)!
      const dx = side * 1.48;
      mbGl.addBox(dx, 1.92, fz - 0.72, 0.05, 3.46, 1.38, colAmber, { groundY: 0.16 });
      mbBz.addBox(dx, 1.92, fz - 1.40, 0.07, 3.50, 0.07, colBronze, { groundY: 0.16 });
      mbBz.addCylinder(dx - side * 0.07, 1.15, fz - 1.18, 0.018, 0.018, 1.45, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered Brushed-Bronze & Parota-Slat Marquee Canopy strictly ABOVE Y = 3.78 m!
    mbBz.addBox(0.0, 3.96, fz + 0.85, 5.10, 0.32, 2.10, colSteelDark, { groundY: 3.76 });
    mbWd.addBox(0.0, 4.18, fz + 0.85, 5.26, 0.14, 2.22, colParota, { groundY: 3.9 });
    for (let s = -10; s <= 10; s++) {
      mbWd.addBox(s * 0.23, 3.78, fz + 0.85, 0.10, 0.05, 1.96, colParotaLight, { groundY: 3.76 });
    }
    mbBz.addBox(0.0, 4.46, fz + 1.88, 3.60, 0.38, 0.10, colSteelDark, { groundY: 4.2 });
    mbOl.addBox(0.0, 4.46, fz + 1.94, 3.36, 0.22, 0.03, colOrange, { groundY: 4.2, aoStrength: 0.02 });

    // --- Walkable 5.8m-Deep Furnished Hollow Ground-Floor Lobby Foyer (X: -4.8..+4.8, Z: +4.2..+10.0) ---
    addParametricPatch(
      poolTrav,
      24,
      16,
      (u, v) => [-4.8 + u * 9.6, 0.162, 10.0 - v * 5.8],
      (u, v) => ((Math.floor(u * 12) + Math.floor(v * 8)) % 2 === 0 ? colTravertine : colCantera),
      { groundY: 0.16, uvScaleU: 4.8, uvScaleV: 2.9 }
    );
    // Acoustic Wave-Ribbed Parota Foyer Ceiling (Y = 3.95..4.28 m)
    addParametricPatch(
      poolWood,
      28,
      12,
      (u, v) => [-4.8 + u * 9.6, 4.02 + 0.20 * Math.sin(u * Math.PI * 9), 4.2 + v * 5.8],
      colParotaLight,
      { groundY: 3.8, uvScaleU: 5, uvScaleV: 3 }
    );

    // Foyer Side & Rear Partition Walls (West X=-4.8, East X=+4.8, Rear Z=+4.2)
    mbTr.addBox(-4.72, 2.15, 7.1, 0.18, 3.98, 5.8, colTravertine, { groundY: 0.16 });
    mbTr.addBox(4.72, 2.15, 7.1, 0.18, 3.98, 5.8, colTravertine, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.15, 4.28, 9.6, 3.98, 0.18, colParota, { groundY: 0.16 });

    // Concierge Desk on West (X = -3.3) & Lounge Seating on East (X = +3.3) — leaving central 3.2m walkway clear!
    mbTr.addCylinder(-3.3, 0.16, 6.8, 0.92, 0.92, 1.04, 18, colCantera, { flutes: 12, fluteDepth: 0.06, groundY: 0.16 });
    mbWd.addCylinder(-3.3, 1.20, 6.8, 1.02, 1.02, 0.07, 18, colParota, { groundY: 1.1 });

    mbWd.addBox(3.4, 0.40, 7.0, 0.85, 0.46, 2.80, colBrickTerra, { groundY: 0.16 });
    mbTr.addCylinder(2.4, 0.16, 7.0, 0.52, 0.48, 0.38, 16, colTravertine, { groundY: 0.16 });

    // Rear Illuminated Feature Shelving & Twin Bronze Elevator Doors at Z = +4.45
    for (const ex of [-1.35, 1.35]) {
      mbBz.addBox(ex, 1.52, 4.42, 1.38, 2.68, 0.12, colBronze, { groundY: 0.16 });
      mbBz.addBox(ex, 1.50, 4.50, 1.12, 2.52, 0.05, colSteelDark, { groundY: 0.16 });
    }
    mbOl.addBox(0.0, 3.15, 4.44, 4.60, 0.06, 0.06, colAmber, { groundY: 3.0, aoStrength: 0.02 });

    // Twin Concentric OLED Halo Chandeliers inside Foyer
    for (const cz of [5.8, 8.2]) {
      mbBz.addCylinder(0.0, 3.35, cz, 0.024, 0.024, 0.65, 8, colBronze, { groundY: 3.2 });
      mbOl.addRing(0.0, 3.30, cz, 0.66, 0.76, 0.06, 24, colAmber, { groundY: 3.2, aoStrength: 0.02 });
      mbOl.addRing(0.0, 3.12, cz, 0.34, 0.42, 0.05, 20, colOrange, { groundY: 3.0, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. facade_buildings_row (5 Articulated Ciudad Granja / Calzada de los Cedros Architectural Volumes, 360-deg!)
  //    Footprint: X in [-28.5, +28.5], Z in [-9.6, +10.0]
  // =========================================================================
  const volumes = [
    { name: "privada_west_villa", x0: -28.5, x1: -18.2, h: 10.6, floors: 3, col: colBrickTerra, trim: colCantera, whiteRoof: false },
    { name: "cedros_suites_w", x0: -18.2, x1: -7.4, h: 13.8, floors: 4, col: colTravertine, trim: colParota, whiteRoof: true },
    { name: "cedros_1180_tower_podium", x0: -7.4, x1: 7.4, h: 16.8, floors: 5, col: colRecinto, trim: colTravertine, whiteRoof: true },
    { name: "granja_residencial_e", x0: 7.4, x1: 18.4, h: 13.4, floors: 4, col: colSandstone, trim: colTravertine, whiteRoof: true },
    { name: "privada_east_casona", x0: 18.4, x1: 28.5, h: 10.4, floors: 3, col: colIvoryStucco, trim: colCantera, whiteRoof: false },
  ];

  {
    const grp = scene.createMeshGroup("facade_buildings_row");
    const poolWall = createPrimPool(grp, matMasonryFacade, "cedros_5_volumes_walls");
    const poolStone = createPrimPool(grp, matTravertineCantera, "cedros_balcony_slabs_trim");
    const poolWood = createPrimPool(grp, matParotaTerra, "cedros_parota_fins_eaves");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "cedros_balcony_rails_portones");
    const poolGlass = createPrimPool(grp, matWarmGlass, "cedros_facade_windows");
    const poolPlant = createPrimPool(grp, matBotanical, "cedros_balcony_planters");
    const poolGlow = createPrimPool(grp, matWarmOled, "cedros_balcony_coves");

    // Open entrance cutout at (localX = 0.0, localZ = +10.0): X in [-1.58, +1.58], Y in [0.15, 3.78] -> ZERO GHOST WALL!
    const isMainEntranceOpening = (x, y) => Math.abs(x) <= 1.58 && y <= 3.78;

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nuX = Math.max(20, Math.round(w * 2.5));
      const nvY = Math.max(22, Math.round(vol.h * 2.1));

      // +Z Calzada de los Cedros Street-Front Facade (Z = +10.00)
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x0 + u * w;
          const y = 0.16 + v * vol.h;
          const flute = 0.024 * Math.sin(u * w * Math.PI * 3.0);
          return [x, y, 10.0 + Math.max(0, flute)];
        },
        (u, v) => (0.16 + v * vol.h < 0.96 ? colCantera : vol.col),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          skipCell: (uMid, vMid) => isMainEntranceOpening(vol.x0 + uMid * w, 0.16 + vMid * vol.h),
        }
      );

      // -Z Rear Privada Facade (Z = -9.60)
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x1 - u * w;
          const y = 0.16 + v * vol.h;
          const flute = 0.020 * Math.sin(u * w * Math.PI * 3.0);
          return [x, y, -9.6 - Math.max(0, flute)];
        },
        (u, v) => (0.16 + v * vol.h < 0.96 ? colCantera : shadeColor(vol.col, 0.96)),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      const mbSide = poolWall.get(300);
      mbSide.addBox(vol.x0 + 0.12, 0.16 + vol.h * 0.5, 0.2, 0.22, vol.h, 19.6, vol.col, { groundY: 0.16 });
      mbSide.addBox(vol.x1 - 0.12, 0.16 + vol.h * 0.5, 0.2, 0.22, vol.h, 19.6, vol.col, { groundY: 0.16 });

      const mbSt = poolStone.get(2500);
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        mbSt.addBox(cx, fy, 10.12, w + 0.08, 0.20, 0.28, colTravertine, { groundY: 3.0 });
        mbSt.addBox(cx, fy, -9.72, w + 0.08, 0.20, 0.28, colTravertine, { groundY: 3.0 });
      }
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.36, 0.2, 0, 0.42, null, colTravertine, {
        wrapRect: [w + 0.10, 19.70],
        height: 0.38,
        groundY: vol.h,
      });
    }

    // -X (-28.5) & +X (+28.5) End Facades facing Privada Cedros Side Lanes
    for (const [sx, vol] of [[-1, volumes[0]], [1, volumes[4]]]) {
      const xFace = sx * 28.5;
      addParametricPatch(
        poolWall,
        48,
        24,
        (u, v) => {
          const z = sx > 0 ? 10.0 - u * 19.6 : -9.6 + u * 19.6;
          const y = 0.16 + v * vol.h;
          return [xFace + sx * 0.018 * Math.abs(Math.sin(u * 20 * Math.PI)), y, z];
        },
        (u, v) => (0.16 + v * vol.h < 0.96 ? colCantera : vol.col),
        { groundY: 0.16, uvScaleU: 10, uvScaleV: vol.h * 0.5 }
      );
    }

    // Vertical Parota & Brushed-Bronze Brise-Soleil Fins on Central Cedros 1180 Tower & Flanking Suites
    const mbFn = poolWood.get(8000);
    for (const [xA, xB, yA, yB] of [[-17.6, -8.0, 4.2, 13.4], [-6.8, 6.8, 5.2, 16.4], [8.0, 17.8, 4.2, 13.0]]) {
      for (let fx = xA; fx <= xB; fx += 0.72) {
        if (Math.abs(fx) < 2.2) continue;
        mbFn.addCylinder(fx, yA, 10.20, 0.055, 0.055, yB - yA, 6, colParotaLight, {
          groundY: yA,
          capTop: false,
          capBottom: false,
        });
      }
    }

    // Helper: Ciudad Granja Terrace Balcony with Planter Trough, Warm Cove & Bronze Guardrail
    const addCedrosBalcony = (bx, by, bz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const mbSt = poolStone.get(240);
      const mbGl = poolGlass.get(140);
      const mbBz = poolBronze.get(1100);
      const mbPl = poolPlant.get(800);
      const mbOl = poolGlow.get(120);

      mbGl.addBox(bx + nx * 0.04, by + 1.15, bz + nz * 0.04, 1.95, 2.12, 0.08, colAmber, { yaw, groundY: by });
      mbBz.addBox(bx + nx * 0.07, by + 1.15, bz + nz * 0.07, 0.07, 2.12, 0.12, colBronze, { yaw, groundY: by });

      const px = bx + nx * 0.50;
      const pz = bz + nz * 0.50;
      mbSt.addBox(px, by + 0.08, pz, 2.48, 0.16, 0.98, colTravertine, { yaw, groundY: by });
      mbOl.addBox(bx + nx * 0.84, by - 0.01, bz + nz * 0.84, 2.10, 0.02, 0.05, colAmber, {
        yaw,
        groundY: by - 0.1,
        aoStrength: 0.03,
      });

      const plX = bx + nx * 0.78 + nz * 0.74;
      const plZ = bz + nz * 0.78 - nx * 0.74;
      mbSt.addBox(plX, by + 0.32, plZ, 0.80, 0.34, 0.32, colBrickTerra, { yaw, groundY: by });
      for (const sOff of [-0.22, 0.0, 0.22]) {
        mbPl.addSphere(plX + nz * sOff, by + 0.56, plZ - nx * sOff, 0.20, 0.17, 0.20, 6, 8, colFoliage, {
          groundY: by + 0.3,
        });
      }

      const rxL = bx + nx * 0.94 - nz * 1.16;
      const rzL = bz + nz * 0.94 + nx * 1.16;
      const rxR = bx + nx * 0.94 + nz * 1.16;
      const rzR = bz + nz * 0.94 - nx * 1.16;
      const bxL = bx + nx * 0.06 - nz * 1.16;
      const bzL = bz + nz * 0.06 + nx * 1.16;
      const bxR = bx + nx * 0.06 + nz * 1.16;
      const bzR = bz + nz * 0.06 - nx * 1.16;

      mbBz.addTube(
        [[bxL, by + 1.00, bzL], [rxL, by + 1.00, rzL], [rxR, by + 1.00, rzR], [bxR, by + 1.00, bzR]],
        0.024,
        6,
        colBronze,
        { groundY: by }
      );
      for (let sp = -3; sp <= 3; sp++) {
        const t = (sp + 3) / 6;
        mbBz.addCylinder(rxL + (rxR - rxL) * t, by + 0.16, rzL + (rzR - rzL) * t, 0.015, 0.015, 0.84, 6, colSteelDark, {
          groundY: by,
          capTop: false,
          capBottom: false,
        });
      }
    };

    const addGroundBay = (wx, wz, nx, nz, isPorton = false) => {
      const yaw = Math.atan2(nx, nz);
      if (isPorton) {
        // Privada Cedros Parota-Slatted Vehicular Porton
        poolWood.get(300).addBox(wx + nx * 0.06, 1.56, wz + nz * 0.06, 3.80, 2.75, 0.12, colParota, { yaw, groundY: 0.16 });
        poolStone.get(200).addBox(wx + nx * 0.14, 3.04, wz + nz * 0.14, 4.20, 0.24, 0.34, colCantera, { yaw, groundY: 2.9 });
      } else {
        poolGlass.get(120).addBox(wx + nx * 0.04, 1.85, wz + nz * 0.04, 2.40, 2.65, 0.08, colAmber, { yaw, groundY: 0.16 });
        poolBronze.get(240).addBox(wx + nx * 0.44, 3.32, wz + nz * 0.44, 2.68, 0.12, 0.88, colSteelDark, { yaw, groundY: 3.1 });
        poolStone.get(120).addBox(wx + nx * 0.12, 0.35, wz + nz * 0.12, 2.55, 0.36, 0.24, colCantera, { yaw, groundY: 0.16 });
      }
    };

    // Ground Bays & Vehicular Portones on +Z (Z = +10.0, clear of entrance_main X = 0.0!)
    addGroundBay(-24.0, 10.0, 0, 1, true);
    addGroundBay(24.0, 10.0, 0, 1, true);
    for (const x of [-19.8, -15.5, -11.0, -4.6, 4.6, 11.0, 15.5, 19.8]) {
      addGroundBay(x, 10.0, 0, 1, false);
    }

    // Upper Balconies on +Z & -Z across all 5 Volumes
    const balcXs = [-25.5, -21.0, -15.8, -10.5, -4.4, 0.0, 4.4, 10.5, 15.8, 21.0, 25.5];
    for (const x of balcXs) {
      const vol = volumes.find((v) => x >= v.x0 && x <= v.x1) || volumes[2];
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (Math.abs(x) < 2.5 && fy < 5.0) continue; // Clear of entrance_main marquee!
        addCedrosBalcony(x, fy, 10.0, 0, 1);
        addCedrosBalcony(x, fy, -9.6, 0, -1);
      }
      if (Math.abs(x) > 3.0) addGroundBay(x, -9.6, 0, -1, false);
    }
    addGroundBay(0.0, -9.6, 0, -1, true);

    // Side Facades (-X = -28.5 & +X = +28.5)
    for (const z of [-5.8, -0.2, 5.4]) {
      addGroundBay(-28.5, z, -1, 0, false);
      addGroundBay(28.5, z, 1, 0, false);
      for (let f = 1; f < 3; f++) {
        addCedrosBalcony(-28.5, 0.16 + f * 3.5, z, -1, 0);
        addCedrosBalcony(28.5, 0.16 + f * 3.45, z, 1, 0);
      }
    }

    nodeMap.set("facade_buildings_row", scene.addNode({ name: "facade_buildings_row", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_rooftops (5 Multi-Level Waterproofed Azoteas, Parapets, Pergolas, Solar PV, HVAC & Tinacos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const poolDeck = createPrimPool(grp, matParotaTerra, "cedros_azotea_decks");
    const poolParapet = createPrimPool(grp, matMasonryFacade, "cedros_azotea_parapets");
    const poolStone = createPrimPool(grp, matTravertineCantera, "cedros_azotea_copings");
    const poolMetal = createPrimPool(grp, matBronzeSteel, "cedros_azotea_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matWarmGlass, "cedros_azotea_skylights");

    for (let vi = 0; vi < volumes.length; vi++) {
      const vol = volumes[vi];
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const ry = 0.16 + vol.h;

      addParametricPatch(
        poolDeck,
        18,
        20,
        (u, v) => [vol.x0 + 0.30 + u * (w - 0.60), ry + 0.04 + 0.05 * Math.hypot(u - 0.5, v - 0.5), -9.3 + v * 19.0],
        vol.whiteRoof ? colIvoryStucco : colBrickTerra,
        { groundY: ry, uvScaleU: 5, uvScaleV: 10 }
      );

      const mbP = poolParapet.get(1000);
      const mbS = poolStone.get(1200);
      const ph = 0.98;
      mbP.addBox(cx, ry + ph * 0.5, 9.84, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, -9.44, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(vol.x0 + 0.16, ry + ph * 0.5, 0.2, 0.28, ph, 19.2, vol.col, { groundY: ry });
      mbP.addBox(vol.x1 - 0.16, ry + ph * 0.5, 0.2, 0.28, ph, 19.2, vol.col, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, 9.84, w + 0.08, 0.08, 0.38, colTravertine, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, -9.44, w + 0.08, 0.08, 0.38, colTravertine, { groundY: ry });

      // Tilted Zero-Blue Solar PV Array + Skylight + HVAC + Tinaco on every roof
      const mbMt = poolMetal.get(5000);
      addParametricPatch(
        poolMetal,
        14,
        6,
        (u, v) => [cx - w * 0.32 + u * (w * 0.64), ry + 0.30 + 0.48 * (1.0 - (v * 2) % 1), -7.6 + v * 3.4],
        (u) => (Math.floor(u * 14) % 2 === 0 ? colParota : colSteelDark),
        { groundY: ry, uvScaleU: 7, uvScaleV: 3 }
      );

      mbS.addBox(cx, ry + 0.22, 1.4, 2.8, 0.36, 3.2, colTravertine, { groundY: ry });
      poolGlass.get(1200).addLathe(cx, ry + 0.40, 1.4, [[1.65, 0], [1.05, 0.42], [0.0, 0.78]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.38,
      });

      mbMt.addBox(cx - w * 0.24, ry + 0.50, -2.2, 1.8, 0.90, 1.3, colIvoryStucco, { groundY: ry });
      mbMt.addRing(cx - w * 0.24, ry + 0.96, -2.2, 0.22, 0.42, 0.05, 14, colSteelDark, { groundY: ry + 0.9 });

      mbMt.addBox(cx + w * 0.24, ry + 0.26, -2.2, 1.15, 0.44, 1.15, colSteelDark, { groundY: ry });
      mbS.addLathe(
        cx + w * 0.24,
        ry + 0.48,
        -2.2,
        [[0.50, 0], [0.54, 0.40], [0.50, 0.72], [0.54, 1.00], [0.20, 1.30], [0.0, 1.36]],
        16,
        vi % 2 === 0 ? colRecinto : colCantera,
        { groundY: ry + 0.45 }
      );
    }

    nodeMap.set("azotea_rooftops", scene.addNode({ name: "azotea_rooftops", mesh: grp.index }));
  }

  // =========================================================================
  // 6. tree_wells_jacaranda (12 Recessed Off-Asphalt Stone Tree Wells + Lush Ciudad Granja Canopy Trees & Agaves!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("tree_wells_jacaranda");
    const poolWell = createPrimPool(grp, matTravertineCantera, "cedros_stone_tree_wells");
    const poolGrate = createPrimPool(grp, matBronzeSteel, "cedros_cast_bronze_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "cedros_canopy_trees_agaves");

    // 12 Off-Asphalt Tree Wells along +Z, -Z, -X, +X Banquetas (strictly clear of X=0 entrance & X=±24 cocheras!)
    const wells = [
      [-29.2, 12.6], [-17.5, 12.6], [-9.2, 12.6], [9.2, 12.6], [17.5, 12.6], [29.2, 12.6],
      [-21.0, -11.2], [-9.5, -11.2], [9.5, -11.2], [21.0, -11.2],
      [-30.4, 0.5], [30.4, 0.5],
    ];

    for (let i = 0; i < wells.length; i++) {
      const [tx, tz] = wells[i];
      poolWell.get(512).addRing(tx, 0.16, tz, 0.72, 1.04, 0.24, 18, colCantera, { groundY: 0.16 });
      poolGrate.get(512).addRing(tx, 0.165, tz, 0.30, 0.71, 0.02, 18, colBronze, { groundY: 0.16 });

      const canopyCol = i % 3 === 0 ? colPrimavera : i % 3 === 1 ? colFoliage : colTabachin;
      poolTrees.get(5000).addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        0.92,
        8.4 + (i % 3) * 0.85,
        colParota,
        canopyCol,
        {
          seed: 1650 + i * 43,
          trunkSegs: 8,
          canopyLatSegs: 8,
          canopyLonSegs: 10,
          groundY: 0.16,
        }
      );
    }

    nodeMap.set("tree_wells_jacaranda", scene.addNode({ name: "tree_wells_jacaranda", mesh: grp.index }));
  }

  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      tier: entry.tier,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);

  const dimensionsM = entry.dimensionsM ?? {
    widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
    heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
    depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
  };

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
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC165();
