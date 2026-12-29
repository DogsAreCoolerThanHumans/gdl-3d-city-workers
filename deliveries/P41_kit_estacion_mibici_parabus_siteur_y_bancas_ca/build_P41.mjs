#!/usr/bin/env node
/**
 * Wave-8 Props Kitbash Shard Builder: P41
 * Kit Estacion MiBici Parabus SITEUR y Bancas Cantera (Guadalajara)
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
const SHARD_ID = "P41";
const BUILDER_NAME = "build_P41.mjs";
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
  const aoStr = opts.aoStrength ?? 0.34;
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 2.2));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.96;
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
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

function addLatheZ(pool, cx, cy, cz, profile, segs, rgba) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
  for (let s = 0; s < profile.length - 1; s++) {
    const [zo0, r0] = profile[s];
    const [zo1, r1] = profile[s + 1];
    const dz = zo1 - zo0;
    const dr = r1 - r0;
    const len = Math.hypot(dz, dr);
    if (len < 1e-7) continue;
    const nzB = -dr / len;
    const nrB = dz / len;
    const s0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(cx + r0 * ca, cy + r0 * sa, cz + zo0, nrB * ca, nrB * sa, nzB, i / nSeg, 0, rgba);
    }
    const s1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(cx + r1 * ca, cy + r1 * sa, cz + zo1, nrB * ca, nrB * sa, nzB, i / nSeg, 1, rgba);
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addQuad(s0 + i, s1 + i, s1 + i + 1, s0 + i + 1);
    }
  }
}

function buildP41() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("P41_Kit_MiBici_Parabus_SITEUR_Bancas_Cantera");

  // Strictly Zero-Blue Guadalajara MiBici, SITEUR Transit & Pink-Cantera Streetscape PBR Materials
  const matCanteraConcrete = scene.addMaterial("Cantera_Rosa_Y_Banqueta_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matAsphaltCiclovia = scene.addMaterial("Asfalto_Y_Ciclovia_Esmeralda", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matTransitSteel = scene.addMaterial("Acero_SITEUR_Y_Cromo_MiBici", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matBikeEnamelWood = scene.addMaterial("Esmalte_MiBici_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matWarmShelterGlass = scene.addMaterial("Cristal_Templado_Parabus_Ambar", {
    baseColorFactor: [0.38, 0.32, 0.24, 0.56],
    metallicFactor: 0.16,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matAmberOled = scene.addMaterial("Pantallas_SITEUR_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.97, 0.58, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (#DFC5A2, #C9A173, #8E4B32, #3A3632, #2D6A4F, #FFB74D) — STRICT ZERO-BLUE!
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraWarm = hexToLinear("#C9A173");
  const colTerracotta = hexToLinear("#8E4B32");
  const colCharcoalSteel = hexToLinear("#3A3632");
  const colMiBiciJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colStainless = hexToLinear("#D6CEC2");
  const colTireDark = hexToLinear("#1E1B19");
  const colOrange = hexToLinear("#FF6B00");

  // Exact Target Envelope: widthX = 22.0 m (-11..+11), heightY = 3.8 m (0..3.8), depthZ = 14.0 m (-7..+7)
  const nodeMap = new Map();

  // =========================================================================
  // 6 (built first as spatial reference). Module_F_Curb_Or_Base_Plinth (22x14m Grounded Y=0.0000m Ciclovia & 0.16m Banquetas!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_F_Curb_Or_Base_Plinth");
    const poolRoad = createPrimPool(grp, matAsphaltCiclovia, "p41_ciclovia_asphalt_base");
    const poolWalk = createPrimPool(grp, matCanteraConcrete, "p41_banqueta_016m_plinths");

    // Strict Y = 0.0000..0.0120 m base plate across 22.0 x 14.0 m
    poolRoad.get(64).addBox(0, 0.006, 0, 22.0, 0.012, 14.0, colCharcoalSteel, { groundY: 0.0 });

    // Central 4.4m Protected MiBici Ciclovia & Bus Boarding Lane (Z in [-2.2, +2.2])
    addParametricPatch(
      poolRoad,
      66,
      18,
      (u, v) => [-11.0 + u * 22.0, 0.014 + 0.008 * Math.sin(v * Math.PI), 2.2 - v * 4.4],
      (u, v) => (v < 0.42 ? colMiBiciJade : colCharcoalSteel),
      { groundY: 0.0, uvScaleU: 11, uvScaleV: 2.2 }
    );

    // Modular 0.160m Raised Banquetas on South (+Z: 2.2..6.8) & North (-Z: -6.8..-2.2) with Corner ADA Ramps!
    for (const sz of [1, -1]) {
      addParametricPatch(
        poolWalk,
        66,
        16,
        (u, v) => {
          const x = -10.8 + u * 21.6;
          const z = sz > 0 ? 6.8 - v * 4.6 : -2.2 - v * 4.6;
          if (Math.abs(x) > 8.8 && Math.abs(z) < 3.8) {
            const tx = clamp((10.8 - Math.abs(x)) / 2.0, 0, 1);
            const tz = clamp((Math.abs(z) - 2.2) / 1.6, 0, 1);
            return [x, 0.016 + 0.144 * Math.min(1, (tx + tz) * 0.65), z];
          }
          return [x, 0.160, z];
        },
        (u, v) => ((Math.floor(u * 22) + Math.floor(v * 6)) % 2 === 0 ? colCanteraLight : colCanteraWarm),
        { groundY: 0.0, uvScaleU: 11, uvScaleV: 2.3 }
      );
    }

    const mbCb = poolWalk.get(1000);
    mbCb.addBox(0, 0.085, 2.24, 21.6, 0.155, 0.18, colCanteraWarm, { groundY: 0.0 });
    mbCb.addBox(0, 0.085, -2.24, 21.6, 0.155, 0.18, colCanteraWarm, { groundY: 0.0 });

    nodeMap.set("Module_F_Curb_Or_Base_Plinth", scene.addNode({ name: "Module_F_Curb_Or_Base_Plinth", mesh: grp.index }));
  }

  // =========================================================================
  // 1. Module_A_Primary_Asset (Guadalajara MiBici 8-Dock Station + 7 Sculpted Bicycles + Payment Kiosk Totem!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_A_Primary_Asset");
    const poolMetal = createPrimPool(grp, matTransitSteel, "mibici_docks_wheels_handlebars");
    const poolBike = createPrimPool(grp, matBikeEnamelWood, "mibici_emerald_frames_saddles");

    const mbMt = poolMetal.get(28000);
    const mbBk = poolBike.get(16000);

    const buildMiBiciStation = (xStart, nDocks, zDock, dirZ) => {
      const span = (nDocks - 1) * 1.02 + 1.2;
      const cx = xStart + ((nDocks - 1) * 1.02) * 0.5;
      mbMt.addBox(cx, 0.185, zDock, span, 0.05, 0.55, colCharcoalSteel, { groundY: 0.16 });
      mbBk.addBox(xStart - 0.85, 1.38, zDock, 0.52, 2.44, 0.36, colMiBiciJade, { groundY: 0.16 });
      mbMt.addBox(xStart - 0.85, 1.55, zDock - dirZ * 0.20, 0.38, 0.58, 0.04, colCharcoalSteel, { groundY: 1.2 });

      for (let d = 0; d < nDocks; d++) {
        const dx = xStart + d * 1.02;
        mbMt.addCylinder(dx, 0.20, zDock, 0.07, 0.06, 0.72, 12, colCharcoalSteel, { groundY: 0.16 });
        mbBk.addSphere(dx, 0.94, zDock - dirZ * 0.05, 0.08, 0.06, 0.12, 8, 10, colMiBiciJade, { groundY: 0.85 });

        if (d === nDocks - 2) continue; // 1 open dock slot per rack!

        const rW = 0.33;
        const wy = 0.16 + rW;
        const zF = zDock + dirZ * 0.27;
        const zR = zDock + dirZ * 1.31;

        for (const wz of [zF, zR]) {
          const tireRing = [];
          const rimRing = [];
          for (let k = 0; k <= 30; k++) {
            const a = (TAU * k) / 30;
            tireRing.push([dx, wy + rW * Math.sin(a), wz + rW * Math.cos(a)]);
            rimRing.push([dx, wy + (rW - 0.03) * Math.sin(a), wz + (rW - 0.03) * Math.cos(a)]);
          }
          mbBk.addTube(tireRing, 0.024, 8, colTireDark, { groundY: 0.16 });
          mbMt.addTube(rimRing, 0.012, 6, colStainless, { groundY: 0.2 });
          for (let sp = 0; sp < 14; sp++) {
            const sa = (TAU * sp) / 14;
            mbMt.addTube(
              [[dx, wy, wz], [dx, wy + (rW - 0.03) * Math.sin(sa), wz + (rW - 0.03) * Math.cos(sa)]],
              0.004,
              4,
              colStainless,
              { groundY: 0.2 }
            );
          }
          const fendPts = [];
          for (let f = 0; f <= 12; f++) {
            const fa = -0.2 + (f / 12) * (Math.PI + 0.4);
            fendPts.push([dx, wy + (rW + 0.032) * Math.sin(fa), wz + (rW + 0.032) * Math.cos(fa)]);
          }
          mbBk.addTube(fendPts, 0.022, 6, colMiBiciJade, { groundY: 0.3 });
        }

        mbBk.addTube(
          [[dx, wy, zF], [dx, wy + 0.46, zF + dirZ * 0.12], [dx, wy + 0.10, zF + dirZ * 0.54], [dx, wy, zR]],
          0.024,
          8,
          colMiBiciJade,
          { groundY: 0.3 }
        );
        mbBk.addTube([[dx, wy + 0.10, zF + dirZ * 0.54], [dx, wy + 0.52, zF + dirZ * 0.68]], 0.020, 7, colMiBiciJade, { groundY: 0.4 });
        mbMt.addTube([[dx, wy + 0.52, zF + dirZ * 0.68], [dx, wy + 0.68, zF + dirZ * 0.72]], 0.014, 7, colStainless, { groundY: 0.7 });
        mbBk.addSphere(dx, wy + 0.70, zF + dirZ * 0.73, 0.075, 0.035, 0.13, 7, 9, colTireDark, { groundY: 0.8 });
        mbMt.addTube([[dx, wy + 0.46, zF + dirZ * 0.12], [dx, wy + 0.72, zF + dirZ * 0.16]], 0.015, 7, colStainless, { groundY: 0.6 });
        mbMt.addTube(
          [
            [dx - 0.27, wy + 0.74, zF + dirZ * 0.24],
            [dx - 0.14, wy + 0.74, zF + dirZ * 0.16],
            [dx + 0.14, wy + 0.74, zF + dirZ * 0.16],
            [dx + 0.27, wy + 0.74, zF + dirZ * 0.24],
          ],
          0.013,
          6,
          colStainless,
          { groundY: 0.8 }
        );
        mbBk.addBox(dx, wy + 0.56, zF - dirZ * 0.02, 0.30, 0.20, 0.24, colTerracotta, { groundY: 0.6 });
      }
    };

    buildMiBiciStation(-8.6, 8, 3.35, 1);  // Main 8-Dock South MiBici Station (7 bicycles)
    buildMiBiciStation(2.8, 6, -3.15, -1); // Secondary 6-Dock North Expansion MiBici Station (5 bicycles)

    nodeMap.set("Module_A_Primary_Asset", scene.addNode({ name: "Module_A_Primary_Asset", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Module_B_Corner_Or_Variant (2 SITEUR / Mi Transporte Steel & Smoked-Glass Transit Bus Shelters!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_B_Corner_Or_Variant");
    const poolSteel = createPrimPool(grp, matTransitSteel, "siteur_parabus_frames_seats");
    const poolGlass = createPrimPool(grp, matWarmShelterGlass, "siteur_parabus_windscreens");
    const poolWood = createPrimPool(grp, matBikeEnamelWood, "siteur_parabus_bench_slats");

    const buildSiteurShelter = (cx, cz, dirZ, spanX) => {
      const mbSt = poolSteel.get(6000);
      const mbGl = poolGlass.get(2000);
      const mbWd = poolWood.get(2000);

      const nCols = spanX > 5.5 ? 4 : 3;
      for (let i = 0; i < nCols; i++) {
        const px = cx - spanX * 0.46 + (i / (nCols - 1)) * (spanX * 0.92);
        mbSt.addCylinder(px, 0.16, cz, 0.075, 0.068, 2.88, 14, colCharcoalSteel, { groundY: 0.16 });
        // Curved cantilevered roof rib arm projecting toward curb
        mbSt.addTube(
          [[px, 2.96, cz + dirZ * 0.35], [px, 3.12, cz], [px, 3.24, cz - dirZ * 0.85], [px, 3.22, cz - dirZ * 1.55]],
          0.048,
          8,
          colCharcoalSteel,
          { groundY: 2.9 }
        );
      }
      // Rear & Side Tempered Warm-Smoke Glass Windscreens (Zero-Blue!)
      mbGl.addBox(cx, 1.58, cz + dirZ * 0.04, spanX * 0.90, 2.18, 0.03, colAmber, { groundY: 0.4 });
      mbGl.addBox(cx - spanX * 0.46, 1.58, cz - dirZ * 0.65, 0.03, 2.18, 1.32, colAmber, { groundY: 0.4 });

      // Integrated Transit Waiting Bench + Priority Wheelchair Backrest Pad
      mbWd.addBox(cx - spanX * 0.12, 0.58, cz - dirZ * 0.35, spanX * 0.56, 0.07, 0.46, colTerracotta, { groundY: 0.16 });
      mbSt.addCylinder(cx - spanX * 0.32, 0.16, cz - dirZ * 0.35, 0.04, 0.04, 0.40, 10, colStainless, { groundY: 0.16 });
      mbSt.addCylinder(cx + spanX * 0.08, 0.16, cz - dirZ * 0.35, 0.04, 0.04, 0.40, 10, colStainless, { groundY: 0.16 });
    };

    buildSiteurShelter(5.6, 5.2, 1, 7.2);   // Full Double-Bay SITEUR Main Shelter on South Platform
    buildSiteurShelter(-5.4, -5.2, -1, 5.2); // Compact Neighborhood Variant Shelter on North Platform

    nodeMap.set("Module_B_Corner_Or_Variant", scene.addNode({ name: "Module_B_Corner_Or_Variant", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Module_C_Secondary_Fixture (6 Carved Pink-Cantera Guadalajara Park Benches & 4 Tri-Bin Recycling Stations!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_C_Secondary_Fixture");
    const poolStone = createPrimPool(grp, matCanteraConcrete, "gdl_cantera_benches");
    const poolBins = createPrimPool(grp, matBikeEnamelWood, "gdl_recycling_trios");

    const mbSt = poolStone.get(14000);
    const mbBn = poolBins.get(8000);

    const benchCoords = [
      [-8.8, 5.8, Math.PI], [-3.2, 5.8, Math.PI],
      [2.2, -4.6, 0], [5.4, -4.6, 0], [8.6, -4.6, 0], [0.0, -5.8, 0],
    ];
    for (const [bx, bz, yaw] of benchCoords) {
      const dir = Math.cos(yaw);
      // Molded pink-cantera seat slab, carved crest backrest & twin fluted stone scroll pedestals
      mbSt.addBox(bx, 0.54, bz, 1.95, 0.10, 0.56, colCanteraLight, { groundY: 0.16 });
      mbSt.addBox(bx, 0.90, bz - dir * 0.23, 1.92, 0.56, 0.10, colCanteraWarm, { groundY: 0.5 });
      mbSt.addArch(bx, 1.15, bz - dir * 0.23, 1.10, 0.26, 0.10, 0.12, 12, colCanteraLight, {
        spandrel: true,
        keystone: true,
        groundY: 1.1,
      });
      for (const lx of [-0.76, 0.76]) {
        mbSt.addCylinder(bx + lx, 0.16, bz, 0.14, 0.12, 0.36, 14, colCanteraWarm, {
          flutes: 8,
          fluteDepth: 0.08,
          groundY: 0.16,
        });
      }
    }

    // 4 Tri-Stream Guadalajara Urban Recycling Receptacles (Emerald Organico, Terracotta Inorganico, Charcoal Sanitario)
    const binStations = [[0.4, 5.4], [9.8, 5.4], [-9.6, -5.0], [-1.6, -5.0]];
    const binCols = [colMiBiciJade, colTerracotta, colCharcoalSteel];
    for (const [sx, sz] of binStations) {
      for (let b = -1; b <= 1; b++) {
        mbBn.addLathe(
          sx + b * 0.42,
          0.16,
          sz,
          [[0.16, 0], [0.18, 0.68], [0.19, 0.74], [0.12, 0.86], [0.0, 0.88]],
          16,
          binCols[b + 1],
          { groundY: 0.16 }
        );
      }
    }

    nodeMap.set("Module_C_Secondary_Fixture", scene.addNode({ name: "Module_C_Secondary_Fixture", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Module_D_Canopy_Or_Cover (Ribbed Aerodynamic SITEUR Shelter Roofs & MiBici Louvered Solar Pergola, maxY <= 3.78m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_D_Canopy_Or_Cover");
    const poolRoof = createPrimPool(grp, matTransitSteel, "siteur_aerodynamic_canopies");
    const poolSolar = createPrimPool(grp, matBikeEnamelWood, "mibici_louvered_pergola");

    // 1. Curved Ribbed Aluminum-Steel Roof Decks over both SITEUR Bus Shelters (Y = 3.18..3.48 m)
    for (const [cx, cz, dirZ, wX] of [[5.6, 4.45, 1, 7.6], [-5.4, -4.45, -1, 5.6]]) {
      addParametricPatch(
        poolRoof,
        32,
        12,
        (u, v) => {
          const x = cx - wX * 0.5 + u * wX;
          const z = cz + dirZ * (0.95 - v * 2.15);
          const arch = 0.22 * Math.sin(v * Math.PI) + 0.015 * Math.sin(u * Math.PI * 16);
          return [x, 3.16 + arch, z];
        },
        (u) => (Math.floor(u * 16) % 2 === 0 ? colStainless : colCharcoalSteel),
        { groundY: 3.1, flip: dirZ < 0, uvScaleU: 4, uvScaleV: 2 }
      );
    }

    // 2. Cantilevered Parota-Louver & Warm-Bronze Solar Pergola over MiBici Station (X: -9.8..-1.0, Z: 2.8..5.0, Y <= 3.68 m)
    const mbPr = poolRoof.get(4000);
    const mbSl = poolSolar.get(4000);
    for (const px of [-9.4, -5.4, -1.4]) {
      mbPr.addCylinder(px, 0.16, 4.95, 0.08, 0.07, 3.35, 14, colCharcoalSteel, { groundY: 0.16 });
      mbPr.addTube([[px, 3.45, 4.95], [px, 3.62, 3.85], [px, 3.58, 2.75]], 0.048, 8, colCharcoalSteel, { groundY: 3.4 });
    }
    for (let lv = 0; lv < 10; lv++) {
      const lz = 2.85 + lv * 0.22;
      mbSl.addBox(-5.4, 3.64, lz, 8.60, 0.06, 0.11, lv % 2 === 0 ? colTerracotta : colCanteraWarm, { groundY: 3.5 });
    }

    nodeMap.set("Module_D_Canopy_Or_Cover", scene.addNode({ name: "Module_D_Canopy_Or_Cover", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Module_E_Signage_Or_Details (Backlit Route-Map Lightboxes, Digital Amber Arrival Boards & Street-Name Blade Posts!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_E_Signage_Or_Details");
    const poolSign = createPrimPool(grp, matTransitSteel, "siteur_sign_housings_posts");
    const poolOled = createPrimPool(grp, matAmberOled, "siteur_amber_arrival_maps");

    const mbSg = poolSign.get(6000);
    const mbOl = poolOled.get(6000);

    // Double-Sided Backlit Mupi / Route-Map Lightboxes on both SITEUR Shelters + Overhead Digital Amber Next-Bus Matrices!
    for (const [mx, mz] of [[9.1, 4.55], [-2.8, -4.55]]) {
      mbSg.addBox(mx, 1.56, mz, 0.16, 2.15, 1.24, colCharcoalSteel, { groundY: 0.4 });
      mbOl.addBox(mx + 0.09, 1.56, mz, 0.02, 1.88, 1.04, colAmber, { groundY: 0.6, aoStrength: 0.02 });
      mbOl.addBox(mx - 0.09, 1.56, mz, 0.02, 1.88, 1.04, colAmber, { groundY: 0.6, aoStrength: 0.02 });
    }
    for (const [dx, dz] of [[5.6, 3.05], [-5.4, -3.05]]) {
      mbSg.addBox(dx, 2.94, dz, 1.85, 0.32, 0.14, colCharcoalSteel, { groundY: 2.8 });
      mbOl.addBox(dx, 2.94, dz - Math.sign(dz) * 0.08, 1.68, 0.20, 0.02, colOrange, { groundY: 2.8, aoStrength: 0.02 });
    }

    // 4 Guadalajara Dual-Blade Street-Name & Ciclovia Wayfinding Totem Posts (strictly Y <= 3.75 m!)
    const posts = [[-10.2, 2.55], [10.2, 2.55], [-10.2, -2.55], [10.2, -2.55]];
    for (const [px, pz] of posts) {
      mbSg.addCylinder(px, 0.16, pz, 0.055, 0.045, 3.45, 12, colCharcoalSteel, { groundY: 0.16 });
      mbSg.addSphere(px, 3.64, pz, 0.08, 0.08, 0.08, 8, 10, colTerracotta, { groundY: 3.5 });
      mbSg.addBox(px + 0.42, 3.38, pz, 0.86, 0.22, 0.04, colMiBiciJade, { groundY: 3.2 });
      mbOl.addBox(px + 0.42, 3.38, pz + 0.025, 0.74, 0.12, 0.01, colAmber, { groundY: 3.2, aoStrength: 0.02 });
      mbSg.addBox(px, 3.10, pz - Math.sign(pz) * 0.42, 0.04, 0.22, 0.86, colTerracotta, { groundY: 3.0 });
    }

    nodeMap.set("Module_E_Signage_Or_Details", scene.addNode({ name: "Module_E_Signage_Or_Details", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Module_G_Accent_Hardware (12 Turned Bollards, Tactile Dome Strips, Ciclovia Vialetas & 6 Warm Pedestrian Lanterns!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_G_Accent_Hardware");
    const poolHard = createPrimPool(grp, matTransitSteel, "p41_bollards_lantern_housings");
    const poolGlow = createPrimPool(grp, matAmberOled, "p41_tactile_domes_lantern_glow");

    const mbHd = poolHard.get(12000);
    const mbGl = poolGlow.get(14000);

    // 10 Protective Ciclovia Vialeta Wheel-Stops with Amber Reflectors + 4 Corner ADA Tactile Warning Dome Mats!
    for (let v = -4; v <= 4; v++) {
      mbHd.addBox(v * 2.2, 0.055, 0.35, 0.72, 0.08, 0.18, colCanteraWarm, { groundY: 0.0 });
      mbGl.addBox(v * 2.2, 0.098, 0.35, 0.18, 0.015, 0.12, colAmber, { groundY: 0.0, aoStrength: 0.03 });
    }
    for (const sx of [-9.8, 9.8]) {
      for (const sz of [-3.0, 3.0]) {
        mbGl.addBox(sx, 0.095, sz, 1.30, 0.020, 0.90, colAmber, { groundY: 0.0, aoStrength: 0.05 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -1; iz <= 1; iz++) {
            mbGl.addCylinder(sx + ix * 0.22, 0.106, sz + iz * 0.24, 0.034, 0.022, 0.016, 8, colOrange, {
              groundY: 0.08,
              capBottom: false,
            });
          }
        }
      }
    }

    // 12 Turned Cast-Iron Guadalajara Curb Bollards & 6 Low Warm-OLED Pedestrian Pathway Lantern Posts (Y <= 3.55 m)
    for (let b = -5; b <= 5; b += 2) {
      for (const bz of [-2.45, 2.45]) {
        mbHd.addLathe(
          b * 1.65,
          0.16,
          bz,
          [[0.13, 0], [0.13, 0.12], [0.09, 0.20], [0.08, 0.72], [0.11, 0.80], [0.06, 0.90], [0.0, 0.94]],
          14,
          colCharcoalSteel,
          { groundY: 0.16 }
        );
      }
    }

    const lanternCoords = [[-10.0, 6.2], [-0.4, 6.2], [10.0, 6.2], [-10.0, -6.2], [0.8, -6.2], [10.0, -6.2]];
    for (const [lx, lz] of lanternCoords) {
      mbHd.addLathe(lx, 0.16, lz, [[0.18, 0], [0.16, 0.25], [0.10, 0.45], [0.075, 2.95]], 14, colCharcoalSteel, {
        groundY: 0.16,
      });
      mbGl.addLathe(lx, 3.11, lz, [[0.06, 0], [0.20, 0.16], [0.22, 0.34], [0.10, 0.46], [0.0, 0.50]], 14, colAmber, {
        groundY: 3.1,
        aoStrength: 0.02,
      });
      addLatheZ(poolHard, lx, 2.65, lz, [[-0.08, 0.0], [-0.08, 0.11], [0.08, 0.11], [0.08, 0.0]], 12, colStainless);
    }

    nodeMap.set("Module_G_Accent_Hardware", scene.addNode({ name: "Module_G_Accent_Hardware", mesh: grp.index }));
  }

  const rootName = entry.requiredParts[0];
  const childPartNames = entry.requiredParts.slice(1);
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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildP41();
