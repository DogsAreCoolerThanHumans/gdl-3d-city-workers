#!/usr/bin/env node
/**
 * Wave-9 Tier-S Corridor Shard Builder: C176
 * Av. Guadalupe Poniente & Parque Metropolitano Edge (Zapopan)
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
const SHARD_ID = "C176";
const BUILDER_NAME = "build_C176.mjs";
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

function buildC176() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C176_Av_Guadalupe_Parque_Metropolitano_Edge");

  // Strictly Zero-Blue Av. Guadalupe & Parque Metropolitano PBR Materials
  const matRoadAsphalt = scene.addMaterial("Asfalto_Y_Ciclovia_Guadalupe", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matTravertine = scene.addMaterial("Travertino_Y_Cantera_Guadalupe", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matParkFacade = scene.addMaterial("Mamposteria_Residencial_Parque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matParotaClay = scene.addMaterial("Parota_Y_Arcilla_Trotapista", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.58,
    doubleSided: true,
  });
  const matBronzeSteel = scene.addMaterial("Bronce_Y_Acero_Metropolitano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Mirador_Ambar", {
    baseColorFactor: [0.38, 0.31, 0.23, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matParkBotanical = scene.addMaterial("Fresnos_Primaveras_Y_Pasto_Parque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar_Guadalupe", {
    baseColorFactor: [1.0, 0.88, 0.55, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.97, 0.58, 0.14],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Palette
  const colAsphalt = hexToLinear("#2E2A27");
  const colCobbleGutter = hexToLinear("#5B4A3E");
  const colCicloviaJade = hexToLinear("#2D6A4F");
  const colJogTrackClay = hexToLinear("#B84C2E");
  const colParkTurf = hexToLinear("#3B6E46");
  const colParkTurfBright = hexToLinear("#4D8558");
  const colRecinto = hexToLinear("#443E3A");
  const colTravertine = hexToLinear("#EDE3D3");
  const colCantera = hexToLinear("#D6B58E");
  const colSandstone = hexToLinear("#CEAA84");
  const colTerracotta = hexToLinear("#B85838");
  const colIvory = hexToLinear("#F4ECE0");
  const colParota = hexToLinear("#6F4428");
  const colParotaLight = hexToLinear("#98603B");
  const colBronze = hexToLinear("#A37343");
  const colSteel = hexToLinear("#24201D");
  const colPrimavera = hexToLinear("#F0AE38");
  const colTabachin = hexToLinear("#E55B1F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Exact Spatial Coordinates matching manifest.entrances[0] (localX: 0, localZ: 10, side: "+Z"):
  //   Parcel: X in [-36.0, +36.0] (72.0m), Z in [-15.0, +27.0] (42.0m), minY = 0.0000 m
  //   Parque Metropolitano Sculpted Grass Berm & Red-Clay Jogging Track: Z in [+22.0, +27.0]
  //   Av. Guadalupe Poniente Roadway + Protected Ciclovia: Z in [+14.2, +22.0]
  //   0.160m Raised Main Banqueta: Z in [+10.0, +14.2] (plus side & rear 0.16m banquetas!)
  //   Multi-Volume Residential & Cafe Row: X in [-28.5, +28.5], Z in [-9.6, +10.0]
  //     -> +Z street-front facade lies STRICTLY at Z = +10.00 m!
  //     -> entrance_main at (localX = 0.0, localZ = +10.0):
  //        100% OPEN walkable portal X in [-1.55, +1.55] (3.10m >= 2.6m) x Y in [0.16, 3.74] (3.58m >= 3.2m)!
  //        Leads into a 5.8m-deep furnished hollow park-cafe & tower foyer (Z = +10.0 -> +4.2, >= 5.0m)!

  const nodeMap = new Map();

  // =========================================================================
  // 1. road_cobble_asphalt (Y = 0.0000 m base, Av. Guadalupe Asphalt + Protected Ciclovia + Parque Metropolitano Jogging Berm)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("road_cobble_asphalt");
    const poolRoad = createPrimPool(grp, matRoadAsphalt, "guadalupe_asphalt_ciclovia");
    const poolBerm = createPrimPool(grp, matParkBotanical, "parque_metropolitano_berm");
    const poolMark = createPrimPool(grp, matTravertine, "guadalupe_crosswalks_curbs");
    const poolIron = createPrimPool(grp, matBronzeSteel, "guadalupe_vialetas_drains");

    poolRoad.get(64).addBox(0, 0.006, 6.0, 72.0, 0.012, 42.0, colAsphalt, { groundY: 0.0 });

    // Av. Guadalupe Multi-Lane Arterial + Cobblestone Gutter + Emerald Ciclovia (Z: +14.2..+22.0)
    addParametricPatch(
      poolRoad,
      136,
      20,
      (u, v) => {
        const x = -36.0 + u * 72.0;
        const z = 22.0 - v * 7.8;
        const isCobble = v > 0.88;
        const crown = isCobble ? 0.014 * Math.abs(Math.sin(u * Math.PI * 68)) : 0.018 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      (u, v) => {
        if (v < 0.22) return colCicloviaJade; // Protected Parque Metropolitano Ciclovia!
        if (v > 0.88) return colCobbleGutter;
        return colAsphalt;
      },
      { groundY: 0.0, uvScaleU: 36, uvScaleV: 3.9 }
    );

    // Parque Metropolitano Sculpted Grass Berm & Red-Clay Jogging Track ("Trotapista") along Z in [+22.0, +27.0]!
    addParametricPatch(
      poolBerm,
      120,
      16,
      (u, v) => {
        const x = -36.0 + u * 72.0;
        const z = 27.0 - v * 5.0;
        // Jogging track terrace at v in [0.45, 0.78] (Z = 23.1..24.75), rising grassy park berm behind it!
        const hill = v < 0.45 ? 0.65 * Math.sin(((0.45 - v) / 0.45) * Math.PI * 0.5) * (0.8 + 0.2 * Math.sin(u * Math.PI * 4)) : 0.0;
        return [x, 0.16 + hill, z];
      },
      (u, v) => {
        if (v >= 0.46 && v <= 0.78) return colJogTrackClay;
        return (Math.floor(u * 30) + Math.floor(v * 8)) % 2 === 0 ? colParkTurf : colParkTurfBright;
      },
      { groundY: 0.0, uvScaleU: 36, uvScaleV: 2.5 }
    );

    // -Z Rear Lane & -X / +X Side Street Lanes
    addParametricPatch(
      poolRoad,
      96,
      8,
      (u, v) => [-36.0 + u * 72.0, 0.012 + 0.012 * Math.sin(v * Math.PI), -12.4 - v * 2.6],
      colCobbleGutter,
      { groundY: 0.0, uvScaleU: 36, uvScaleV: 1.3 }
    );
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolRoad,
        10,
        44,
        (u, v) => [(sx < 0 ? -36.0 : 32.0) + u * 4.0, 0.012 + 0.012 * Math.sin(u * Math.PI), 14.2 - v * 26.6],
        colAsphalt,
        { groundY: 0.0, uvScaleU: 2, uvScaleV: 13.3 }
      );
    }

    // Park Curb, Crosswalks, Ciclovia Protective Bollards & Lane Stripes
    const mbMk = poolMark.get(5000);
    const mbIr = poolIron.get(3000);
    mbMk.addBox(0, 0.085, 22.05, 72.0, 0.16, 0.24, colTravertine, { groundY: 0.0 });
    for (const cx of [-30.0, 0.0, 30.0]) {
      for (let k = 0; k < 7; k++) {
        mbMk.addBox(cx, 0.028, 14.9 + k * 0.96, 2.8, 0.012, 0.46, colIvory, { groundY: 0.0 });
      }
    }
    for (let d = -7; d <= 7; d++) {
      if (d === 0) continue;
      mbMk.addBox(d * 4.4, 0.028, 17.6, 2.2, 0.010, 0.15, colIvory, { groundY: 0.0 });
      mbMk.addBox(d * 4.4, 0.055, 20.25, 0.72, 0.08, 0.18, colAmber, { groundY: 0.0 });
      mbIr.addCylinder(d * 4.4, 0.16, 22.35, 0.06, 0.05, 0.65, 10, colTerracotta, { groundY: 0.16 });
    }

    nodeMap.set("road_cobble_asphalt", scene.addNode({ name: "road_cobble_asphalt", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_curbs (0.160m Travertine Banquetas, 4 Corner ADA Ramps, 2 Cocheras, Park Benches & Bronze Lamps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curbs");
    const poolWalk = createPrimPool(grp, matTravertine, "guadalupe_banqueta_016m");
    const poolTact = createPrimPool(grp, matWarmOled, "guadalupe_ada_tactile_lamps");
    const poolWood = createPrimPool(grp, matParotaClay, "guadalupe_runner_benches");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "guadalupe_streetlamps_grates");

    const isCornerRamp = (x, z) => Math.abs(x) > 29.6 && (z > 12.0 || z < -10.5);
    const isCochera = (x, z) => z > 11.2 && (Math.abs(x - (-23.5)) < 2.2 || Math.abs(x - 23.5) < 2.2);

    const banquetaY = (x, z) => {
      if (isCornerRamp(x, z)) {
        const tx = clamp((32.0 - Math.abs(x)) / 2.4, 0, 1);
        const tz = z > 0 ? clamp((14.2 - z) / 2.2, 0, 1) : clamp((12.4 + z) / 2.0, 0, 1);
        return 0.018 + 0.142 * Math.min(1, (tx + tz) * 0.65);
      }
      if (isCochera(x, z)) {
        return 0.018 + 0.142 * clamp((14.2 - z) / 3.0, 0, 1);
      }
      return 0.160 - 0.003 * (Math.abs(Math.sin(x * Math.PI)) < 0.07 ? 1 : 0);
    };

    // +Z Main 4.2m Banqueta (Z: 10.0..14.2), -Z Rear Banqueta (Z: -12.4..-9.6), & -X/+X Side Banquetas
    addParametricPatch(
      poolWalk,
      128,
      14,
      (u, v) => {
        const x = -32.0 + u * 64.0;
        const z = 14.2 - v * 4.2;
        return [x, banquetaY(x, z), z];
      },
      (u, v, p) => (p[1] < 0.145 ? colIvory : (v < 0.14 ? colRecinto : ((Math.floor(u * 32) + Math.floor(v * 5)) % 2 === 0 ? colTravertine : colCantera))),
      { groundY: 0.0, uvScaleU: 32, uvScaleV: 2.1 }
    );
    addParametricPatch(
      poolWalk,
      108,
      10,
      (u, v) => [-32.0 + u * 64.0, banquetaY(-32.0 + u * 64.0, -9.6 - v * 2.8), -9.6 - v * 2.8],
      colCantera,
      { groundY: 0.0, uvScaleU: 32, uvScaleV: 1.4 }
    );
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

    const mbCb = poolWalk.get(1500);
    mbCb.addBox(0, 0.082, 14.14, 64.0, 0.156, 0.20, colRecinto, { groundY: 0.0 });
    mbCb.addBox(0, 0.082, -12.34, 64.0, 0.156, 0.20, colRecinto, { groundY: 0.0 });
    mbCb.addBox(-31.94, 0.082, 0.9, 0.20, 0.156, 26.6, colRecinto, { groundY: 0.0 });
    mbCb.addBox(31.94, 0.082, 0.9, 0.20, 0.156, 26.6, colRecinto, { groundY: 0.0 });

    // 4 Corner ADA Wheelchair Tactile Dome Pads + 8 Park-Edge Boulevard Streetlamps & 6 Benches
    const mbTc = poolTact.get(9000);
    const mbBz = poolBronze.get(10000);
    const mbWd = poolWood.get(3000);

    for (const sx of [-1, 1]) {
      for (const [cz, sz] of [[13.1, 1], [-11.5, -1]]) {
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

    for (const gx of [-23.5, 23.5]) {
      for (let k = -5; k <= 5; k++) {
        mbBz.addBox(gx + k * 0.38, 0.162, 11.1, 0.20, 0.018, 0.30, colSteel, { groundY: 0.15 });
      }
    }

    const lampX = [-27.5, -19.0, -11.2, -4.5, 4.5, 11.2, 19.0, 27.5];
    for (const lx of lampX) {
      mbBz.addLathe(lx, 0.16, 13.55, [[0.22, 0], [0.20, 0.24], [0.12, 0.50], [0.09, 4.4]], 14, colSteel, { groundY: 0.16 });
      mbBz.addTube([[lx, 4.48, 13.55], [lx, 4.82, 13.0], [lx, 4.72, 12.45]], 0.028, 8, colBronze, { groundY: 4.4 });
      mbTc.addSphere(lx, 4.56, 12.45, 0.16, 0.18, 0.16, 8, 10, colAmber, { groundY: 4.4, aoStrength: 0.03 });
    }

    for (const bx of [-19.5, -13.0, -5.8, 5.8, 13.0, 19.5]) {
      mbWd.addBox(bx, 0.54, 12.8, 2.0, 0.09, 0.55, colParotaLight, { groundY: 0.16 });
      mbBz.addBox(bx - 0.82, 0.33, 12.8, 0.10, 0.34, 0.52, colSteel, { groundY: 0.16 });
      mbBz.addBox(bx + 0.82, 0.33, 12.8, 0.10, 0.34, 0.52, colSteel, { groundY: 0.16 });
    }

    nodeMap.set("banqueta_016m_curbs", scene.addNode({ name: "banqueta_016m_curbs", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open +Z Mirador Metropolitano Portal + 5.8m-Deep Furnished Park-Cafe & Lobby Foyer at (0.0, +10.0)!)
  //    Clear walkable opening: X in [-1.55, +1.55] (3.10m >= 2.6m) x Y in [0.16, 3.74] (3.58m >= 3.2m)
  //    ZERO polygons blocking doorway!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolTrav = createPrimPool(grp, matTravertine, "guadalupe_portal_foyer_stone");
    const poolWood = createPrimPool(grp, matParotaClay, "guadalupe_portal_foyer_parota");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "guadalupe_portal_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "guadalupe_open_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "guadalupe_foyer_lighting");

    const fz = 10.0;
    const mbTr = poolTrav.get(8000);
    const mbWd = poolWood.get(6000);
    const mbBz = poolBronze.get(6000);
    const mbGl = poolGlass.get(2000);
    const mbOl = poolGlow.get(5000);

    mbTr.addBox(0.0, 0.163, fz + 0.35, 4.10, 0.012, 1.10, colTravertine, { groundY: 0.16 });

    for (const side of [-1, 1]) {
      const px = side * 1.88;
      mbTr.addBox(side * 1.66, 1.98, fz - 0.08, 0.20, 3.64, 0.64, colTravertine, { groundY: 0.16 });
      mbTr.addCylinder(px, 0.16, fz + 0.30, 0.28, 0.26, 3.68, 22, colCantera, {
        flutes: 12,
        fluteDepth: 0.08,
        rings: 4,
        groundY: 0.16,
      });
      // Swung-open Bronze-and-Glass Pivot Doors parked flush against inner jambs (X = ±1.48)
      const dx = side * 1.48;
      mbGl.addBox(dx, 1.92, fz - 0.72, 0.05, 3.46, 1.38, colAmber, { groundY: 0.16 });
      mbBz.addBox(dx, 1.92, fz - 1.40, 0.07, 3.50, 0.07, colBronze, { groundY: 0.16 });
      mbBz.addCylinder(dx - side * 0.07, 1.15, fz - 1.18, 0.018, 0.018, 1.45, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered Park-View Marquee Canopy strictly ABOVE Y = 3.78 m!
    mbBz.addBox(0.0, 3.96, fz + 0.88, 5.20, 0.32, 2.15, colSteel, { groundY: 3.76 });
    mbWd.addBox(0.0, 4.18, fz + 0.88, 5.36, 0.14, 2.26, colParota, { groundY: 3.9 });
    for (let s = -10; s <= 10; s++) {
      mbWd.addBox(s * 0.24, 3.78, fz + 0.88, 0.10, 0.05, 2.00, colParotaLight, { groundY: 3.76 });
    }
    mbBz.addBox(0.0, 4.46, fz + 1.92, 3.80, 0.38, 0.10, colSteel, { groundY: 4.2 });
    mbOl.addBox(0.0, 4.46, fz + 1.98, 3.56, 0.22, 0.03, colOrange, { groundY: 4.2, aoStrength: 0.02 });

    // --- Walkable 5.8m-Deep Furnished Hollow Foyer (X: -4.8..+4.8, Z: +4.2..+10.0) ---
    addParametricPatch(
      poolTrav,
      24,
      16,
      (u, v) => [-4.8 + u * 9.6, 0.162, 10.0 - v * 5.8],
      (u, v) => ((Math.floor(u * 12) + Math.floor(v * 8)) % 2 === 0 ? colTravertine : colCantera),
      { groundY: 0.16, uvScaleU: 4.8, uvScaleV: 2.9 }
    );
    addParametricPatch(
      poolWood,
      28,
      12,
      (u, v) => [-4.8 + u * 9.6, 4.02 + 0.20 * Math.sin(u * Math.PI * 9), 4.2 + v * 5.8],
      colParotaLight,
      { groundY: 3.8, uvScaleU: 5, uvScaleV: 3 }
    );

    mbTr.addBox(-4.72, 2.15, 7.1, 0.18, 3.98, 5.8, colTravertine, { groundY: 0.16 });
    mbTr.addBox(4.72, 2.15, 7.1, 0.18, 3.98, 5.8, colTravertine, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.15, 4.28, 9.6, 3.98, 0.18, colParota, { groundY: 0.16 });

    // Runner's Juice & Espresso Counter (East X = +3.5) + Concierge Desk (West X = -3.4) — central 3.2m walkway clear!
    mbWd.addBox(3.5, 0.66, 7.1, 1.05, 1.00, 3.20, colParota, { groundY: 0.16 });
    mbTr.addBox(3.5, 1.19, 7.1, 1.16, 0.07, 3.32, colTravertine, { groundY: 1.1 });
    mbTr.addCylinder(-3.4, 0.16, 6.8, 0.90, 0.90, 1.04, 18, colCantera, { flutes: 12, fluteDepth: 0.06, groundY: 0.16 });

    // Rear Illuminated Arch & Twin Bronze Elevator Portals at Z = +4.45
    mbTr.addArch(0.0, 0.16, 4.46, 3.40, 3.35, 0.26, 0.26, 16, colCantera, { spandrel: false, keystone: true, groundY: 0.16 });
    for (const ex of [-0.95, 0.95]) {
      mbBz.addBox(ex, 1.42, 4.40, 0.82, 2.48, 0.08, colSteel, { groundY: 0.16 });
    }
    for (const cz of [5.8, 8.2]) {
      mbBz.addCylinder(0.0, 3.35, cz, 0.024, 0.024, 0.65, 8, colBronze, { groundY: 3.2 });
      mbOl.addRing(0.0, 3.30, cz, 0.66, 0.76, 0.06, 24, colAmber, { groundY: 3.2, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. facade_buildings_row (5 Park-Facing Multi-Volume Residences & Boutique Cafes along Av. Guadalupe, 360-deg!)
  // =========================================================================
  const volumes = [
    { name: "guadalupe_cafe_corner_w", x0: -28.5, x1: -18.0, h: 10.8, floors: 3, col: colTerracotta, trim: colCantera, whiteRoof: false },
    { name: "parque_residences_w", x0: -18.0, x1: -7.4, h: 14.0, floors: 4, col: colTravertine, trim: colParota, whiteRoof: true },
    { name: "mirador_metropolitano_tower", x0: -7.4, x1: 7.4, h: 17.2, floors: 5, col: colRecinto, trim: colTravertine, whiteRoof: true },
    { name: "parque_residences_e", x0: 7.4, x1: 18.2, h: 13.6, floors: 4, col: colSandstone, trim: colTravertine, whiteRoof: true },
    { name: "guadalupe_villa_e", x0: 18.2, x1: 28.5, h: 10.6, floors: 3, col: colIvory, trim: colCantera, whiteRoof: false },
  ];

  {
    const grp = scene.createMeshGroup("facade_buildings_row");
    const poolWall = createPrimPool(grp, matParkFacade, "guadalupe_5_volumes_walls");
    const poolStone = createPrimPool(grp, matTravertine, "guadalupe_balcony_slabs_trim");
    const poolWood = createPrimPool(grp, matParotaClay, "guadalupe_parota_louvers");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "guadalupe_balcony_rails");
    const poolGlass = createPrimPool(grp, matWarmGlass, "guadalupe_facade_windows");
    const poolPlant = createPrimPool(grp, matParkBotanical, "guadalupe_balcony_planters");
    const poolGlow = createPrimPool(grp, matWarmOled, "guadalupe_balcony_coves");

    const isMainEntranceOpening = (x, y) => Math.abs(x) <= 1.58 && y <= 3.78;

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nuX = Math.max(20, Math.round(w * 2.5));
      const nvY = Math.max(22, Math.round(vol.h * 2.1));

      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => [vol.x0 + u * w, 0.16 + v * vol.h, 10.0 + Math.max(0, 0.024 * Math.sin(u * w * Math.PI * 3.0))],
        (u, v) => (0.16 + v * vol.h < 0.96 ? colCantera : vol.col),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          skipCell: (uMid, vMid) => isMainEntranceOpening(vol.x0 + uMid * w, 0.16 + vMid * vol.h),
        }
      );

      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => [vol.x1 - u * w, 0.16 + v * vol.h, -9.6 - Math.max(0, 0.020 * Math.sin(u * w * Math.PI * 3.0))],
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

    for (const [sx, vol] of [[-1, volumes[0]], [1, volumes[4]]]) {
      const xFace = sx * 28.5;
      addParametricPatch(
        poolWall,
        48,
        24,
        (u, v) => [xFace + sx * 0.018 * Math.abs(Math.sin(u * 20 * Math.PI)), 0.16 + v * vol.h, sx > 0 ? 10.0 - u * 19.6 : -9.6 + u * 19.6],
        (u, v) => (0.16 + v * vol.h < 0.96 ? colCantera : vol.col),
        { groundY: 0.16, uvScaleU: 10, uvScaleV: vol.h * 0.5 }
      );
    }

    const mbFn = poolWood.get(8000);
    for (const [xA, xB, yA, yB] of [[-17.4, -8.0, 4.2, 13.6], [-6.8, 6.8, 5.2, 16.8], [8.0, 17.6, 4.2, 13.2]]) {
      for (let fx = xA; fx <= xB; fx += 0.72) {
        if (Math.abs(fx) < 2.2) continue;
        mbFn.addCylinder(fx, yA, 10.20, 0.055, 0.055, yB - yA, 6, colParotaLight, {
          groundY: yA,
          capTop: false,
          capBottom: false,
        });
      }
    }

    const addParkBalcony = (bx, by, bz, nx, nz) => {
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
      mbSt.addBox(plX, by + 0.32, plZ, 0.80, 0.34, 0.32, colTerracotta, { yaw, groundY: by });
      for (const sOff of [-0.22, 0.0, 0.22]) {
        mbPl.addSphere(plX + nz * sOff, by + 0.56, plZ - nx * sOff, 0.20, 0.17, 0.20, 6, 8, colParkTurfBright, {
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
        mbBz.addCylinder(rxL + (rxR - rxL) * t, by + 0.16, rzL + (rzR - rzL) * t, 0.015, 0.015, 0.84, 6, colSteel, {
          groundY: by,
          capTop: false,
          capBottom: false,
        });
      }
    };

    const addGroundBay = (wx, wz, nx, nz, isPorton = false) => {
      const yaw = Math.atan2(nx, nz);
      if (isPorton) {
        poolWood.get(300).addBox(wx + nx * 0.06, 1.56, wz + nz * 0.06, 3.80, 2.75, 0.12, colParota, { yaw, groundY: 0.16 });
        poolStone.get(200).addBox(wx + nx * 0.14, 3.04, wz + nz * 0.14, 4.20, 0.24, 0.34, colCantera, { yaw, groundY: 2.9 });
      } else {
        poolGlass.get(120).addBox(wx + nx * 0.04, 1.85, wz + nz * 0.04, 2.40, 2.65, 0.08, colAmber, { yaw, groundY: 0.16 });
        poolBronze.get(240).addBox(wx + nx * 0.44, 3.32, wz + nz * 0.44, 2.68, 0.12, 0.88, colSteel, { yaw, groundY: 3.1 });
        poolStone.get(120).addBox(wx + nx * 0.12, 0.35, wz + nz * 0.12, 2.55, 0.36, 0.24, colCantera, { yaw, groundY: 0.16 });
      }
    };

    addGroundBay(-23.5, 10.0, 0, 1, true);
    addGroundBay(23.5, 10.0, 0, 1, true);
    for (const x of [-19.4, -15.2, -10.8, -4.6, 4.6, 10.8, 15.2, 19.4]) {
      addGroundBay(x, 10.0, 0, 1, false);
    }

    const balcXs = [-25.5, -21.0, -15.8, -10.5, -4.4, 0.0, 4.4, 10.5, 15.8, 21.0, 25.5];
    for (const x of balcXs) {
      const vol = volumes.find((v) => x >= v.x0 && x <= v.x1) || volumes[2];
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (Math.abs(x) < 2.5 && fy < 5.0) continue;
        addParkBalcony(x, fy, 10.0, 0, 1);
        addParkBalcony(x, fy, -9.6, 0, -1);
      }
      addGroundBay(x, -9.6, 0, -1, false);
    }

    for (const z of [-5.8, -0.2, 5.4]) {
      addGroundBay(-28.5, z, -1, 0, false);
      addGroundBay(28.5, z, 1, 0, false);
      for (let f = 1; f < 3; f++) {
        addParkBalcony(-28.5, 0.16 + f * 3.55, z, -1, 0);
        addParkBalcony(28.5, 0.16 + f * 3.50, z, 1, 0);
      }
    }

    nodeMap.set("facade_buildings_row", scene.addNode({ name: "facade_buildings_row", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_rooftops (5 Multi-Level Azoteas, Parapets, Park-Overlook Pergolas, Solar PV, Skylights, HVAC & Tinacos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const poolDeck = createPrimPool(grp, matParotaClay, "guadalupe_azotea_decks");
    const poolParapet = createPrimPool(grp, matParkFacade, "guadalupe_azotea_parapets");
    const poolStone = createPrimPool(grp, matTravertine, "guadalupe_azotea_copings");
    const poolMetal = createPrimPool(grp, matBronzeSteel, "guadalupe_azotea_solar_hvac");
    const poolGlass = createPrimPool(grp, matWarmGlass, "guadalupe_azotea_skylights");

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
        vol.whiteRoof ? colIvory : colTerracotta,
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

      const mbMt = poolMetal.get(5000);
      addParametricPatch(
        poolMetal,
        14,
        6,
        (u, v) => [cx - w * 0.32 + u * (w * 0.64), ry + 0.30 + 0.48 * (1.0 - (v * 2) % 1), -7.6 + v * 3.4],
        (u) => (Math.floor(u * 14) % 2 === 0 ? colParota : colSteel),
        { groundY: ry, uvScaleU: 7, uvScaleV: 3 }
      );

      mbS.addBox(cx, ry + 0.22, 1.4, 2.8, 0.36, 3.2, colTravertine, { groundY: ry });
      poolGlass.get(1200).addLathe(cx, ry + 0.40, 1.4, [[1.65, 0], [1.05, 0.42], [0.0, 0.78]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.38,
      });

      mbMt.addBox(cx - w * 0.24, ry + 0.50, -2.2, 1.8, 0.90, 1.3, colIvory, { groundY: ry });
      mbMt.addRing(cx - w * 0.24, ry + 0.96, -2.2, 0.22, 0.42, 0.05, 14, colSteel, { groundY: ry + 0.9 });

      mbMt.addBox(cx + w * 0.24, ry + 0.26, -2.2, 1.15, 0.44, 1.15, colSteel, { groundY: ry });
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
  // 6. tree_wells_jacaranda (8 Recessed Sidewalk Stone Wells + 6 Towering Parque Metropolitano Berm Canopy Trees!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("tree_wells_jacaranda");
    const poolWell = createPrimPool(grp, matTravertine, "guadalupe_stone_tree_wells");
    const poolGrate = createPrimPool(grp, matBronzeSteel, "guadalupe_tree_grates");
    const poolTrees = createPrimPool(grp, matParkBotanical, "guadalupe_parque_canopy_trees");

    // 8 Off-Asphalt Banqueta Tree Wells (clear of X=0 entrance & X=±23.5 cocheras) + 6 Parque Metropolitano Berm Trees!
    const allTrees = [
      [-28.8, 12.6, 0.16, true], [-17.2, 12.6, 0.16, true], [-8.8, 12.6, 0.16, true],
      [8.8, 12.6, 0.16, true], [17.2, 12.6, 0.16, true], [28.8, 12.6, 0.16, true],
      [-16.0, -11.0, 0.16, true], [16.0, -11.0, 0.16, true],
      [-28.0, 25.6, 0.55, false], [-18.0, 25.8, 0.62, false], [-7.5, 25.6, 0.58, false],
      [7.5, 25.6, 0.58, false], [18.0, 25.8, 0.62, false], [28.0, 25.6, 0.55, false],
    ];

    for (let i = 0; i < allTrees.length; i++) {
      const [tx, tz, ty, hasWell] = allTrees[i];
      if (hasWell) {
        poolWell.get(512).addRing(tx, ty, tz, 0.72, 1.04, 0.24, 16, colCantera, { groundY: ty });
        poolGrate.get(512).addRing(tx, ty + 0.005, tz, 0.30, 0.71, 0.02, 16, colBronze, { groundY: ty });
      }
      const canopyCol = i % 3 === 0 ? colPrimavera : i % 3 === 1 ? colParkTurfBright : colTabachin;
      poolTrees.get(5000).addTreeCluster(
        tx,
        ty,
        tz,
        2,
        0.95,
        (hasWell ? 8.2 : 9.6) + (i % 3) * 0.8,
        colParota,
        canopyCol,
        {
          seed: 1760 + i * 39,
          trunkSegs: 8,
          canopyLatSegs: 7,
          canopyLonSegs: 9,
          groundY: ty,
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

buildC176();
