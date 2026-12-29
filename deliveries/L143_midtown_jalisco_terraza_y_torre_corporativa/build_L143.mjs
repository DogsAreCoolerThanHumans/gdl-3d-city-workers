#!/usr/bin/env node
/**
 * Wave-8 Landmark Shard Builder: L143
 * Midtown Jalisco Terraza y Torre Corporativa (Av. Adolfo Lopez Mateos Norte)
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
const SHARD_ID = "L143";
const BUILDER_NAME = "build_L143.mjs";
const AUTHOR_ALIAS = "agyr";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  return entry;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 4.2));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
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
      if (!flip) mb.addQuad(a, b, c, d);
      else mb.addQuad(a, d, c, b);
    }
  }
}

function buildL143() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L143_Midtown_Jalisco_Terraza_y_Torre");

  // Warm Zero-Blue OLED Contemporary Corporate Materials
  const matConcrete = scene.addMaterial("Travertino_Midtown_Jalisco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matDarkStone = scene.addMaterial("Basalto_Obsidiana_Plaza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.78,
  });
  const matCopperWood = scene.addMaterial("Parota_Y_Cobre_Terrazas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.36,
    roughnessFactor: 0.42,
  });
  const matBronze = scene.addMaterial("Acero_Bronce_Midtown", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.25,
  });
  const matGlass = scene.addMaterial("Muro_Cortina_Ambar_Midtown", {
    baseColorFactor: [0.28, 0.23, 0.17, 1],
    metallicFactor: 0.38,
    roughnessFactor: 0.07,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Vegetacion_Terrazas_Midtown", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matEmissive = scene.addMaterial("OLED_Ambar_Midtown_Jalisco", {
    baseColorFactor: [1.0, 0.84, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.97, 0.56, 0.12],
    doubleSided: true,
  });

  // Palette (strictly warm zero-blue)
  const colIvory = hexToLinear("#DCD6CC");
  const colConcrete = hexToLinear("#CBC2B4");
  const colStone = hexToLinear("#A69B8D");
  const colSlate = hexToLinear("#524D47");
  const colObsidian = hexToLinear("#2A2623");
  const colCopper = hexToLinear("#D8914E");
  const colParota = hexToLinear("#7A4C2C");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#467E54");
  const colPrimavera = hexToLinear("#EDAC3A");
  const colTabachin = hexToLinear("#DF5E22");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Layout (64m x 48m x 52m envelope, +Z facing Av. Adolfo Lopez Mateos Norte):
  //   Plaza apron: X in [-32, 32] (64m), Z in [-26, 26] (52m), minY = 0.000 -> deck Y = 0.160
  //   Tier 1 Retail Podium: X in [-27, 27] (54m), Z in [-20, 16.5] (36.5m), Y = 0.16..5.40
  //   +Z street-front podium wall strictly at Z = +16.50 m
  //   Tier 2 Dining Terrace: X in [-25, 25] (50m), Z in [-20, 12.5], Y = 5.40..10.20 (4m front terrace!)
  //   Tier 3 Sky Terrace: X in [-22, 22] (44m), Z in [-20, 8.5], Y = 10.20..14.60 (4m front terrace!)
  //   Corporate Tower: X in [-14, 14] (28m), Z in [-15.5, 4.5] (20m), Y = 14.60..44.40 (9 floors x 3.31m)
  //   Cantilevered sky-crown & rooftop pavilion: Y = 44.40..48.00 m
  //   entrance_main cutout at X in [-1.8, 1.8], Y in [0.16, 4.36], Z = +16.50 (hollow lobby depth 6.0m)

  const PLINTH_Y = 0.16;
  const T1_TOP = 5.40;
  const T2_TOP = 10.20;
  const T3_TOP = 14.60;
  const P_FZ = 16.5;
  const P_BZ = -20.0;
  const TWR_X = 14.0;
  const TWR_FZ = 4.5;
  const TWR_BZ = -15.5;
  const TWR_CZ = (TWR_FZ + TWR_BZ) * 0.5; // -5.5
  const TWR_TOP = 44.4;
  const FLOOR_H = (TWR_TOP - T3_TOP) / 9; // ~3.31m

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (minY = 0.0000 m, 64x52m Promenade & Reflecting Basins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolBase = createPrimPool(grp, matDarkStone, "l143_plaza_base");
    const poolPave = createPrimPool(grp, matConcrete, "l143_plaza_paving");
    const poolGlow = createPrimPool(grp, matEmissive, "l143_plaza_amber_edges");

    poolBase.get(64).addBox(0, 0.06, 0, 64.0, 0.12, 52.0, colObsidian, { groundY: 0.0 });

    const mbCb = poolBase.get(512);
    mbCb.addBox(0, 0.11, 25.84, 64.0, 0.10, 0.34, colSlate, { groundY: 0.0 });
    mbCb.addBox(0, 0.11, -25.84, 64.0, 0.10, 0.34, colSlate, { groundY: 0.0 });
    mbCb.addBox(-31.84, 0.11, 0, 0.34, 0.10, 51.4, colSlate, { groundY: 0.0 });
    mbCb.addBox(31.84, 0.11, 0, 0.34, 0.10, 51.4, colSlate, { groundY: 0.0 });

    const addPlazaPatch = (x0, x1, z0, z1, nu, nv) => {
      addParametricPatch(
        poolPave,
        nu,
        nv,
        (u, v) => {
          const x = x0 + u * (x1 - x0);
          const z = z0 + v * (z1 - z0);
          const groove = (Math.abs(Math.sin(x * Math.PI * 0.4)) < 0.06 || Math.abs(Math.sin(z * Math.PI * 0.4)) < 0.06) ? -0.008 : 0.0;
          return [x, PLINTH_Y + groove, z];
        },
        (u, v, p) => {
          const alt = (Math.floor((p[0] + 35) * 0.4) + Math.floor((p[2] + 30) * 0.4)) % 2 === 0;
          if (Math.abs(p[0]) > 29.8 || p[2] > 24.4 || p[2] < -24.4) return colStone;
          return alt ? colIvory : colConcrete;
        },
        { groundY: 0.0, uvScaleU: (x1 - x0) * 0.2, uvScaleV: (z1 - z0) * 0.2 }
      );
    };
    addPlazaPatch(-31.68, 31.68, 16.5, 25.68, 96, 22);
    addPlazaPatch(-31.68, 31.68, -25.68, -20.0, 84, 14);
    addPlazaPatch(-31.68, -27.0, -20.0, 16.5, 14, 58);
    addPlazaPatch(27.0, 31.68, -20.0, 16.5, 14, 58);

    // Ceremonial front approach walk + twin dark obsidian mirror reflection basins (zero-blue!)
    const mbPv = poolPave.get(2000);
    const mbG = poolGlow.get(500);
    mbPv.addBox(0, 0.162, 21.0, 8.8, 0.016, 8.6, colIvory, { groundY: 0.12 });
    for (const sx of [-1, 1]) {
      mbPv.addBox(sx * 4.5, 0.175, 21.0, 0.24, 0.036, 8.6, colSlate, { groundY: 0.16 });
      mbG.addBox(sx * 4.35, 0.172, 21.0, 0.05, 0.018, 8.2, colAmber, { groundY: 0.16, aoStrength: 0.04 });
      // Obsidian shallow water mirror tray at X = ±12.8, Z = 21.4
      mbCb.addBox(sx * 12.8, 0.24, 21.4, 8.6, 0.18, 4.2, colStone, { groundY: 0.16 });
      mbCb.addBox(sx * 12.8, 0.30, 21.4, 7.9, 0.08, 3.5, colObsidian, { groundY: 0.20 });
      for (let rx = -3.4; rx <= 3.4; rx += 1.7) {
        mbPv.addBox(sx * 12.8 + rx, 0.34, 21.4, 0.95, 0.06, 0.95, colStone, { groundY: 0.28 });
        mbG.addCylinder(sx * 12.8 + rx, 0.34, 22.8, 0.08, 0.08, 0.04, 10, colAmber, { groundY: 0.30, aoStrength: 0.03 });
      }
      mbG.addBox(sx * 12.8, 0.34, 23.22, 8.0, 0.03, 0.06, colOrange, { groundY: 0.25, aoStrength: 0.03 });
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (3-Tier Stepped Dining Podium w/ Cutout + Corporate Tower Core)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolConc = createPrimPool(grp, matConcrete, "l143_podium_tower_mass");
    const poolDark = createPrimPool(grp, matDarkStone, "l143_recessed_bands");

    const mbC = poolConc.get(8000);
    const mbD = poolDark.get(2500);

    // Tier 1 front facade at Z = +16.50 with TRUE OPEN CUTOUT X in [-1.8, +1.8], Y in [0.16, 4.36]!
    mbC.addBox(-14.4, PLINTH_Y + 2.1, P_FZ - 0.35, 25.2, 4.2, 0.70, colConcrete, { groundY: PLINTH_Y }); // Left (-27..-1.8)
    mbC.addBox(14.4, PLINTH_Y + 2.1, P_FZ - 0.35, 25.2, 4.2, 0.70, colConcrete, { groundY: PLINTH_Y });  // Right (1.8..27)
    mbC.addBox(0, T1_TOP - 0.52, P_FZ - 0.35, 54.0, 1.04, 0.70, colIvory, { groundY: 4.36 });           // Upper lintel above Y=4.36!

    // Tier 1 interior mass carved cleanly around 6.0m hollow lobby (X in [-5.2, 5.2], Z in [10.5, 16.5])
    mbC.addBox(-16.1, (PLINTH_Y + T1_TOP) * 0.5, -1.75, 21.8, T1_TOP - PLINTH_Y, 36.5, colConcrete, { groundY: PLINTH_Y });
    mbC.addBox(16.1, (PLINTH_Y + T1_TOP) * 0.5, -1.75, 21.8, T1_TOP - PLINTH_Y, 36.5, colConcrete, { groundY: PLINTH_Y });
    mbC.addBox(0, (PLINTH_Y + T1_TOP) * 0.5, -4.75, 10.4, T1_TOP - PLINTH_Y, 30.5, colConcrete, { groundY: PLINTH_Y });
    mbC.addBox(0, T1_TOP - 0.32, 13.5, 10.4, 0.64, 6.0, colIvory, { groundY: 4.76 });

    // Tier 2 stepped terrace deck & mass (Z: -20..12.5, Y: 5.4..10.2)
    mbD.addBox(0, T1_TOP - 0.14, -1.75, 54.4, 0.28, 36.8, colStone, { groundY: T1_TOP - 0.3 });
    mbC.addBox(0, (T1_TOP + T2_TOP) * 0.5, -3.75, 50.0, T2_TOP - T1_TOP, 32.5, colIvory, { groundY: T1_TOP });

    // Tier 3 stepped sky terrace deck & mass (Z: -20..8.5, Y: 10.2..14.6)
    mbD.addBox(0, T2_TOP - 0.14, -3.75, 50.4, 0.28, 32.8, colStone, { groundY: T2_TOP - 0.3 });
    mbC.addBox(0, (T2_TOP + T3_TOP) * 0.5, -5.75, 44.0, T3_TOP - T2_TOP, 28.5, colConcrete, { groundY: T2_TOP });
    mbD.addBox(0, T3_TOP - 0.14, -5.75, 44.4, 0.28, 28.8, colStone, { groundY: T3_TOP - 0.3 });

    // Corporate Tower Core (Y: 14.6..44.4) with dramatic recessed mid-tower sky-lobby loggia (floor 4)
    const twrH = TWR_TOP - T3_TOP;
    mbC.addBox(0, T3_TOP + twrH * 0.5, TWR_CZ, TWR_X * 2 - 0.8, twrH, (TWR_FZ - TWR_BZ) - 0.8, colIvory, { groundY: T3_TOP });
    // Sculpted tower corner piers
    for (const sx of [-1, 1]) {
      for (const cz of [TWR_FZ - 0.45, TWR_BZ + 0.45]) {
        mbD.addBox(sx * (TWR_X - 0.48), T3_TOP + twrH * 0.5, cz, 1.85, twrH + 0.2, 1.85, colSlate, { groundY: T3_TOP });
      }
    }
    mbD.addBox(0, T3_TOP + FLOOR_H * 4.5, TWR_CZ, TWR_X * 2 + 0.2, 0.72, (TWR_FZ - TWR_BZ) + 0.2, colObsidian, { groundY: T3_TOP + 14 });

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade (Podium Colonnade, Terrace Pergolas & Articulated Tower Fins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolConc = createPrimPool(grp, matConcrete, "l143_slabs_piers");
    const poolFin = createPrimPool(grp, matCopperWood, "l143_tower_fins_pergolas");
    const poolBron = createPrimPool(grp, matBronze, "l143_dining_umbrellas_braces");

    const mbC = poolConc.get(8000);
    const mbF = poolFin.get(20000);
    const mbB = poolBron.get(4000);

    // Ground Tier 1 monumental fluted colonnade columns (clear of entrance X in [-3.4, 3.4])
    for (const px of [-25.8, -21.0, -16.2, -11.4, -6.6, -3.5, 3.5, 6.6, 11.4, 16.2, 21.0, 25.8]) {
      mbC.addBox(px, PLINTH_Y + 0.30, P_FZ + 0.42, 0.88, 0.60, 1.12, colSlate, { groundY: PLINTH_Y });
      mbC.addCylinder(px, PLINTH_Y + 0.60, P_FZ + 0.42, 0.38, 0.35, 4.30, 14, colIvory, { flutes: 8, fluteDepth: 0.08, rings: 2, groundY: PLINTH_Y + 0.5 });
    }
    // Terrace Tier 2 & 3 dining timber pergolas, cafe tables & umbrella canopies on open front terrace decks
    for (const tx of [-18.5, -11.5, -4.5, 4.5, 11.5, 18.5]) {
      mbB.addCylinder(tx, T1_TOP, 14.8, 0.08, 0.06, 2.5, 10, colObsidian, { groundY: T1_TOP });
      mbF.addLathe(tx, T1_TOP + 2.35, 14.8, [[1.8, 0], [0.9, 0.36], [0.0, 0.56]], 10, colIvory, { groundY: T1_TOP + 2.2 });
      // Dining table & 4 seating cylinders under each umbrella
      mbC.addCylinder(tx, T1_TOP, 14.8, 0.14, 0.10, 0.76, 8, colSlate, { groundY: T1_TOP });
      mbF.addCylinder(tx, T1_TOP + 0.76, 14.8, 0.68, 0.68, 0.06, 12, colParota, { groundY: T1_TOP + 0.7 });
      for (const a of [0.4, 1.9, 3.5, 5.1]) {
        mbB.addCylinder(tx + Math.cos(a) * 0.92, T1_TOP, 14.8 + Math.sin(a) * 0.92, 0.20, 0.20, 0.46, 8, colCopper, { groundY: T1_TOP });
      }
      for (let rx = -1.2; rx <= 1.2; rx += 0.48) {
        mbF.addBox(tx + rx, T1_TOP + 3.65, 14.2, 0.12, 0.18, 3.8, colParota, { groundY: T1_TOP + 3.5 });
      }
      mbF.addBox(tx, T2_TOP + 3.45, 10.6, 2.8, 0.16, 3.6, colParota, { groundY: T2_TOP + 3.2 });
      mbB.addCylinder(tx - 1.1, T2_TOP, 12.0, 0.10, 0.10, 3.4, 10, colSlate, { groundY: T2_TOP });
      mbB.addCylinder(tx + 1.1, T2_TOP, 12.0, 0.10, 0.10, 3.4, 10, colSlate, { groundY: T2_TOP });
    }

    // Horizontal sculpted floor-plate eyebrow bands wrapping all 9 tower floors
    for (let fl = 0; fl <= 9; fl++) {
      const fy = T3_TOP + fl * FLOOR_H;
      const proj = fl % 3 === 0 ? 0.62 : 0.32;
      mbC.addBox(0, fy, TWR_FZ + proj * 0.5, TWR_X * 2 + proj * 1.4, 0.30, proj, fl % 3 === 0 ? colIvory : colConcrete, { groundY: fy - 0.2 });
      mbC.addBox(0, fy, TWR_BZ - proj * 0.5, TWR_X * 2 + proj * 1.4, 0.30, proj, colConcrete, { groundY: fy - 0.2 });
      mbC.addBox(-TWR_X - proj * 0.5, fy, TWR_CZ, proj, 0.30, (TWR_FZ - TWR_BZ) + proj * 1.4, colConcrete, { groundY: fy - 0.2 });
      mbC.addBox(TWR_X + proj * 0.5, fy, TWR_CZ, proj, 0.30, (TWR_FZ - TWR_BZ) + proj * 1.4, colConcrete, { groundY: fy - 0.2 });
    }

    // Signature pleated vertical copper-bronze curtain-wall fins at tight 0.60m pitch + tie-blades
    const finH = FLOOR_H - 0.34;
    for (let fl = 0; fl < 9; fl++) {
      const fy = T3_TOP + fl * FLOOR_H + 0.17 + finH * 0.5;
      for (let fx = -12.0; fx <= 12.0; fx += 0.60) {
        const wave = 0.28 * Math.sin(fx * 0.24 + fl * 0.52);
        const depth = 0.62 + wave;
        const fCol = (fl === 4) ? colOrange : ((Math.round(fx * 2) + fl) % 3 === 0 ? colParota : colCopper);
        mbF.addBox(fx, fy, TWR_FZ + depth * 0.5, 0.10, finH, depth, fCol, { yaw: 0.24, groundY: T3_TOP });
        mbF.addBox(fx, fy, TWR_BZ - depth * 0.5, 0.10, finH, depth, colCopper, { yaw: -0.24, groundY: T3_TOP });
      }
      for (let fz = -14.0; fz <= 3.0; fz += 0.62) {
        const wave = 0.22 * Math.cos(fz * 0.28 + fl * 0.48);
        const depth = 0.58 + wave;
        mbF.addBox(-TWR_X - depth * 0.5, fy, fz, depth, finH, 0.10, colCopper, { yaw: 0.20, groundY: T3_TOP });
        mbF.addBox(TWR_X + depth * 0.5, fy, fz, depth, finH, 0.10, colCopper, { yaw: -0.20, groundY: T3_TOP });
      }
      mbB.addBox(0, fy + 0.38, TWR_FZ + 0.36, TWR_X * 2 - 2.2, 0.05, 0.12, colObsidian, { groundY: T3_TOP });
      mbB.addBox(0, fy + 0.38, TWR_BZ - 0.36, TWR_X * 2 - 2.2, 0.05, 0.12, colObsidian, { groundY: T3_TOP });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames (Podium Storefronts + 9-Floor Curtain Wall & Mullions)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matGlass, "l143_curtain_wall_glass");
    const poolFrame = createPrimPool(grp, matBronze, "l143_curtain_wall_mullions");

    const mbG = poolGlass.get(8000);
    const mbM = poolFrame.get(22000);

    // Tier 1 retail storefronts (clear of central entrance X in [-3.4, 3.4])
    for (const gx of [-23.4, -18.6, -13.8, -9.0, -4.95, 4.95, 9.0, 13.8, 18.6, 23.4]) {
      mbG.addBox(gx, PLINTH_Y + 2.25, P_FZ + 0.04, 3.6, 4.1, 0.08, colAmber, { groundY: PLINTH_Y });
      mbM.addBox(gx, PLINTH_Y + 2.25, P_FZ + 0.09, 0.09, 4.15, 0.14, colObsidian, { groundY: PLINTH_Y });
      mbM.addBox(gx - 1.15, PLINTH_Y + 2.25, P_FZ + 0.09, 0.07, 4.15, 0.12, colObsidian, { groundY: PLINTH_Y });
      mbM.addBox(gx + 1.15, PLINTH_Y + 2.25, P_FZ + 0.09, 0.07, 4.15, 0.12, colObsidian, { groundY: PLINTH_Y });
    }
    mbG.addBox(0, (T1_TOP + T2_TOP) * 0.5, 12.54, 48.0, 4.2, 0.08, colAmber, { groundY: T1_TOP });
    mbG.addBox(0, (T2_TOP + T3_TOP) * 0.5, 8.54, 42.0, 3.8, 0.08, colAmber, { groundY: T2_TOP });
    mbG.addBox(0, (PLINTH_Y + T3_TOP) * 0.5, P_BZ - 0.04, 42.0, 13.6, 0.08, colAmber, { groundY: PLINTH_Y });
    for (const sx of [-1, 1]) {
      mbG.addBox(sx * 27.04, (PLINTH_Y + T1_TOP) * 0.5, -1.75, 0.08, 4.6, 35.0, colAmber, { groundY: PLINTH_Y });
      mbG.addBox(sx * 25.04, (T1_TOP + T2_TOP) * 0.5, -3.75, 0.08, 4.2, 31.0, colAmber, { groundY: T1_TOP });
      mbG.addBox(sx * 22.04, (T2_TOP + T3_TOP) * 0.5, -5.75, 0.08, 3.8, 27.0, colAmber, { groundY: T2_TOP });
    }

    // Tower 9-floor curtain wall glass & dense bronze mullions + dual transoms (all 4 elevations)
    for (let fl = 0; fl < 9; fl++) {
      const fy = T3_TOP + fl * FLOOR_H + FLOOR_H * 0.5;
      const winH = FLOOR_H - 0.34;
      mbG.addBox(0, fy, TWR_FZ - 0.28, TWR_X * 2 - 1.8, winH, 0.08, colAmber, { groundY: T3_TOP });
      mbG.addBox(0, fy, TWR_BZ + 0.28, TWR_X * 2 - 1.8, winH, 0.08, colAmber, { groundY: T3_TOP });
      for (let mx = -12.0; mx <= 12.0; mx += 1.25) {
        mbM.addBox(mx, fy, TWR_FZ - 0.20, 0.08, winH, 0.16, colObsidian, { groundY: T3_TOP });
        mbM.addBox(mx, fy, TWR_BZ + 0.20, 0.08, winH, 0.16, colObsidian, { groundY: T3_TOP });
      }
      for (const ty of [-0.66, 0.66]) {
        mbM.addBox(0, fy + ty, TWR_FZ - 0.21, TWR_X * 2 - 1.8, 0.07, 0.14, colCopper, { groundY: T3_TOP });
        mbM.addBox(0, fy + ty, TWR_BZ + 0.21, TWR_X * 2 - 1.8, 0.07, 0.14, colCopper, { groundY: T3_TOP });
      }
      mbG.addBox(-TWR_X + 0.28, fy, TWR_CZ, 0.08, winH, (TWR_FZ - TWR_BZ) - 1.8, colAmber, { groundY: T3_TOP });
      mbG.addBox(TWR_X - 0.28, fy, TWR_CZ, 0.08, winH, (TWR_FZ - TWR_BZ) - 1.8, colAmber, { groundY: T3_TOP });
      for (let mz = -14.0; mz <= 3.0; mz += 1.25) {
        mbM.addBox(-TWR_X + 0.20, fy, mz, 0.16, winH, 0.08, colObsidian, { groundY: T3_TOP });
        mbM.addBox(TWR_X - 0.20, fy, mz, 0.16, winH, 0.08, colObsidian, { groundY: T3_TOP });
      }
      for (const ty of [-0.66, 0.66]) {
        mbM.addBox(-TWR_X + 0.21, fy + ty, TWR_CZ, 0.14, 0.07, (TWR_FZ - TWR_BZ) - 1.8, colCopper, { groundY: T3_TOP });
        mbM.addBox(TWR_X - 0.21, fy + ty, TWR_CZ, 0.14, 0.07, (TWR_FZ - TWR_BZ) - 1.8, colCopper, { groundY: T3_TOP });
      }
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim (Cantilevered Sky-Crown, Terrace Balustrades & Warm-Amber Bands)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolConc = createPrimPool(grp, matConcrete, "l143_cornices_crown");
    const poolBron = createPrimPool(grp, matBronze, "l143_terrace_rails");
    const poolGlow = createPrimPool(grp, matEmissive, "l143_amber_neon_bands");

    const mbC = poolConc.get(4000);
    const mbB = poolBron.get(4000);
    const mbO = poolGlow.get(2500);

    // Podium stepped terrace guardrails & warm edge strips
    for (const [ty, fx, hw] of [[T1_TOP, P_FZ, 27.0], [T2_TOP, 12.5, 25.0], [T3_TOP, 8.5, 22.0]]) {
      mbC.addBox(0, ty - 0.18, fx + 0.25, hw * 2 + 0.8, 0.36, 0.72, colIvory, { groundY: ty - 0.4 });
      mbB.addBox(0, ty + 1.04, fx + 0.18, hw * 2 + 0.4, 0.10, 0.12, colObsidian, { groundY: ty });
      for (let px = -hw; px <= hw; px += 3.0) {
        mbB.addBox(px, ty + 0.52, fx + 0.18, 0.08, 1.02, 0.08, colCopper, { groundY: ty });
      }
      mbO.addBox(0, ty - 0.18, fx + 0.64, hw * 2, 0.08, 0.08, colOrange, { groundY: ty - 0.3, aoStrength: 0.02 });
    }

    // Cantilevered corporate tower sky-crown cornice & glowing amber frame
    mbC.addCorniceProfile(0, TWR_TOP - 0.45, TWR_CZ, 0, 1.15, null, colIvory, {
      wrapRect: [TWR_X * 2 + 0.4, (TWR_FZ - TWR_BZ) + 0.4],
      height: 0.88,
      groundY: TWR_TOP - 0.6,
    });
    mbO.addBox(0, TWR_TOP + 0.34, TWR_FZ + 1.24, TWR_X * 2 + 2.2, 0.18, 0.14, colOrange, { groundY: TWR_TOP, aoStrength: 0.02 });
    mbO.addBox(0, TWR_TOP + 0.34, TWR_BZ - 1.24, TWR_X * 2 + 2.2, 0.18, 0.14, colOrange, { groundY: TWR_TOP, aoStrength: 0.02 });
    mbO.addBox(-TWR_X - 1.24, TWR_TOP + 0.34, TWR_CZ, 0.14, 0.18, (TWR_FZ - TWR_BZ) + 2.2, colAmber, { groundY: TWR_TOP, aoStrength: 0.02 });
    mbO.addBox(TWR_X + 1.24, TWR_TOP + 0.34, TWR_CZ, 0.14, 0.18, (TWR_FZ - TWR_BZ) + 2.2, colAmber, { groundY: TWR_TOP, aoStrength: 0.02 });

    // Mid-tower sky-lobby accent band (floor 4-5)
    mbO.addBox(0, T3_TOP + FLOOR_H * 4.5, TWR_FZ + 0.24, TWR_X * 2 - 0.4, 0.16, 0.12, colAmber, { groundY: T3_TOP + 14, aoStrength: 0.02 });
    mbO.addBox(0, T3_TOP + FLOOR_H * 4.5, TWR_BZ - 0.24, TWR_X * 2 - 0.4, 0.16, 0.12, colAmber, { groundY: T3_TOP + 14, aoStrength: 0.02 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail (Sky Terrace Pavilion, HVAC Screen & Solar PV Array)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolConc = createPrimPool(grp, matConcrete, "l143_rooftop_core");
    const poolBron = createPrimPool(grp, matBronze, "l143_solar_hvac");
    const poolFin = createPrimPool(grp, matCopperWood, "l143_sky_pergola");
    const poolGlow = createPrimPool(grp, matEmissive, "l143_crown_beacons");

    const mbC = poolConc.get(4000);
    const mbB = poolBron.get(4000);
    const mbF = poolFin.get(3000);
    const mbO = poolGlow.get(800);

    // Roof deck & parapet
    mbC.addBox(0, TWR_TOP + 0.18, TWR_CZ, TWR_X * 2 - 0.4, 0.36, (TWR_FZ - TWR_BZ) - 0.4, colStone, { groundY: TWR_TOP });
    // Elevator & mechanical core penthouse rising to ~47.9m (matches 48m heightY!)
    mbC.addBox(-3.5, TWR_TOP + 1.80, -8.5, 14.5, 3.2, 10.5, colConcrete, { groundY: TWR_TOP });
    mbC.addBox(-3.5, TWR_TOP + 3.48, -8.5, 15.2, 0.28, 11.2, colIvory, { groundY: TWR_TOP + 3.2 });
    for (let ly = 0.6; ly <= 2.8; ly += 0.38) {
      mbF.addBox(-3.5, TWR_TOP + ly, -3.18, 13.4, 0.12, 0.16, colCopper, { groundY: TWR_TOP });
    }

    // Sky-lounge open pergola frame (+Z front side of roof deck)
    for (let px = -10.5; px <= 10.5; px += 2.1) {
      mbF.addBox(px, TWR_TOP + 2.95, 1.0, 0.16, 0.20, 5.2, colParota, { groundY: TWR_TOP + 2.8 });
    }
    mbB.addCylinder(-10.5, TWR_TOP + 0.36, 3.2, 0.14, 0.14, 2.55, 8, colObsidian, { groundY: TWR_TOP });
    mbB.addCylinder(10.5, TWR_TOP + 0.36, 3.2, 0.14, 0.14, 2.55, 8, colObsidian, { groundY: TWR_TOP });

    // Tilted zero-blue solar PV array (+X rear roof quadrant)
    addParametricPatch(
      poolBron,
      12,
      8,
      (u, v) => [4.5 + u * 8.2, TWR_TOP + 0.56 + 0.56 * (1.0 - (v * 2) % 1), -14.0 + v * 9.5],
      (u) => (Math.floor(u * 12) % 2 === 0 ? colParota : colObsidian),
      { groundY: TWR_TOP, uvScaleU: 6, uvScaleV: 5 }
    );
    // Warm-amber corner rooftop beacons (exact apex 48.0m)
    for (const sx of [-1, 1]) {
      mbO.addSphere(sx * 10.8, TWR_TOP + 3.44, -13.2, 0.16, 0.16, 0.16, 6, 8, colOrange, { groundY: TWR_TOP + 3.0, aoStrength: 0.02 });
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps (Ground Plaza + Multi-Level Terrace Planters, Bollards & Lamps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolConc = createPrimPool(grp, matConcrete, "l143_planters");
    const poolBron = createPrimPool(grp, matBronze, "l143_bollards_lamps");
    const poolGlow = createPrimPool(grp, matEmissive, "l143_lamp_optics");
    const poolTree = createPrimPool(grp, matFoliage, "l143_trees_terrazas");

    const mbC = poolConc.get(6000);
    const mbB = poolBron.get(6000);
    const mbO = poolGlow.get(1500);
    const mbT = poolTree.get(16000);

    // 14 Bronze & Amber-Strip Bollards along Av. Adolfo Lopez Mateos Norte front (clear of central walkway)
    for (const bx of [-27.0, -23.0, -19.0, -15.0, -11.0, -7.2, -5.0, 5.0, 7.2, 11.0, 15.0, 19.0, 23.0, 27.0]) {
      mbB.addCylinder(bx, PLINTH_Y, 24.8, 0.11, 0.10, 0.90, 10, colObsidian, { groundY: PLINTH_Y });
      mbO.addCylinder(bx, PLINTH_Y + 0.72, 24.8, 0.116, 0.116, 0.10, 10, colAmber, { groundY: PLINTH_Y + 0.6, aoStrength: 0.02 });
    }

    // 8 Architectural Plaza Lamps
    for (const [lx, lz] of [[-24.0, 20.4], [-10.0, 18.8], [10.0, 18.8], [24.0, 20.4], [-29.4, 2.0], [29.4, 2.0], [-18.0, -23.2], [18.0, -23.2]]) {
      mbB.addBox(lx, PLINTH_Y + 2.4, lz, 0.20, 4.8, 0.22, colObsidian, { groundY: PLINTH_Y });
      mbB.addBox(lx, PLINTH_Y + 4.78, lz - 0.6, 0.20, 0.14, 1.35, colCopper, { groundY: PLINTH_Y + 4.6 });
      mbO.addBox(lx, PLINTH_Y + 4.68, lz - 0.75, 0.14, 0.06, 0.85, colAmber, { groundY: PLINTH_Y + 4.6, aoStrength: 0.02 });
    }

    // Ground plaza AND stepped terrace trees (18 lush trees for Midtown Jalisco aesthetic!)
    const trees = [
      [-26.5, PLINTH_Y, 21.8, 1.05, 6.4, colJade],
      [-19.5, PLINTH_Y, 21.8, 0.95, 5.8, colPrimavera],
      [-7.2, PLINTH_Y, 19.6, 0.78, 5.2, colFoliage],
      [7.2, PLINTH_Y, 19.6, 0.78, 5.2, colJade],
      [19.5, PLINTH_Y, 21.8, 0.95, 5.8, colTabachin],
      [26.5, PLINTH_Y, 21.8, 1.05, 6.4, colFoliage],
      [-29.2, PLINTH_Y, -9.0, 0.85, 5.6, colJade],
      [29.2, PLINTH_Y, -9.0, 0.85, 5.6, colPrimavera],
      [-18.0, PLINTH_Y, -23.0, 0.82, 5.4, colTabachin],
      [18.0, PLINTH_Y, -23.0, 0.82, 5.4, colJade],
      [-22.5, T1_TOP, 14.6, 0.68, 4.4, colFoliage],
      [22.5, T1_TOP, 14.6, 0.68, 4.4, colPrimavera],
      [-8.2, T1_TOP, 14.6, 0.62, 4.0, colJade],
      [8.2, T1_TOP, 14.6, 0.62, 4.0, colTabachin],
      [-15.2, T2_TOP, 10.6, 0.62, 4.0, colPrimavera],
      [15.2, T2_TOP, 10.6, 0.62, 4.0, colJade],
      [-16.2, T3_TOP, 6.2, 0.58, 3.8, colFoliage],
      [16.2, T3_TOP, 6.2, 0.58, 3.8, colTabachin],
    ];
    for (let i = 0; i < trees.length; i++) {
      const [tx, ty, tz, rad, th, colF] = trees[i];
      mbC.addBox(tx, ty + 0.28, tz, rad * 2.1, 0.56, rad * 2.1, colStone, { groundY: ty });
      mbT.addTreeCluster(tx, ty + 0.42, tz, 1, 0.2, th, colParota, colF, {
        seed: 1430 + i * 37,
        trunkSegs: 8,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
        groundY: ty,
      });
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // 8. entrance_main (Open Contemporary Midtown Portal + 6.0m Hollow Lobby)
  //    Clear opening: X in [-1.8, +1.8] (3.6m), Y in [0.16, 4.36] (4.2m), Z = +16.50
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolConc = createPrimPool(grp, matConcrete, "l143_lobby_stone");
    const poolBron = createPrimPool(grp, matBronze, "l143_lobby_bronze_canopy");
    const poolWood = createPrimPool(grp, matCopperWood, "l143_lobby_parota");
    const poolGlass = createPrimPool(grp, matGlass, "l143_open_doors");
    const poolGlow = createPrimPool(grp, matEmissive, "l143_lobby_halos");

    const mbC = poolConc.get(3000);
    const mbB = poolBron.get(3000);
    const mbW = poolWood.get(2500);
    const mbG = poolGlass.get(800);
    const mbO = poolGlow.get(1500);

    // Portal stone jambs (clear width 3.60m) + swung-open glass/bronze doors
    for (const sx of [-1, 1]) {
      mbC.addBox(sx * 2.02, PLINTH_Y + 2.1, P_FZ - 0.14, 0.44, 4.2, 0.88, colIvory, { groundY: PLINTH_Y });
      mbG.addBox(sx * 1.66, PLINTH_Y + 2.0, P_FZ - 0.98, 0.06, 3.88, 1.56, colAmber, { groundY: PLINTH_Y });
      mbB.addBox(sx * 1.66, PLINTH_Y + 2.0, P_FZ - 1.76, 0.08, 3.92, 0.08, colObsidian, { groundY: PLINTH_Y });
    }

    // Cantilevered parota-and-bronze canopy strictly ABOVE Y = 4.44m!
    mbB.addBox(0, 4.66, P_FZ + 1.45, 7.6, 0.34, 2.8, colObsidian, { groundY: 4.4 });
    mbW.addBox(0, 4.86, P_FZ + 1.45, 7.8, 0.12, 2.9, colParota, { groundY: 4.6 });
    mbO.addBox(0, 4.66, P_FZ + 2.87, 6.2, 0.18, 0.04, colOrange, { groundY: 4.4, aoStrength: 0.02 });

    // Hollow 6.0m-deep corporate lobby (X: -5.2..5.2, Z: 10.5..16.5)
    mbC.addBox(0, PLINTH_Y + 0.01, 13.5, 10.4, 0.02, 6.0, colIvory, { groundY: PLINTH_Y });
    mbC.addBox(-5.12, PLINTH_Y + 2.35, 13.5, 0.18, 4.7, 6.0, colConcrete, { groundY: PLINTH_Y });
    mbC.addBox(5.12, PLINTH_Y + 2.35, 13.5, 0.18, 4.7, 6.0, colConcrete, { groundY: PLINTH_Y });
    mbW.addBox(0, PLINTH_Y + 2.35, 10.58, 10.4, 4.7, 0.18, colParota, { groundY: PLINTH_Y });
    mbW.addBox(0, PLINTH_Y + 4.66, 13.5, 10.4, 0.22, 6.0, colParota, { groundY: PLINTH_Y + 4.4 });

    // Concierge desk on west, seating bench on east (central walkway completely unobstructed)
    mbC.addBox(-3.4, PLINTH_Y + 0.56, 13.2, 1.35, 1.12, 2.6, colSlate, { groundY: PLINTH_Y });
    mbW.addBox(3.5, PLINTH_Y + 0.42, 13.2, 0.90, 0.48, 2.8, colCopper, { groundY: PLINTH_Y });
    for (const ex of [-1.5, 1.5]) {
      mbB.addBox(ex, PLINTH_Y + 1.5, 10.72, 1.45, 3.0, 0.10, colObsidian, { groundY: PLINTH_Y });
    }
    for (const cz of [12.0, 14.8]) {
      mbO.addRing(0, PLINTH_Y + 4.05, cz, 0.72, 0.86, 0.06, 22, colAmber, { groundY: PLINTH_Y + 3.8, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => !p.endsWith("_Root"));
  const childNames = [...nonRootParts];
  if (!childNames.includes("entrance_main")) childNames.push("entrance_main");

  const childNodeIndices = childNames.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) throw new Error(`Missing node for part: ${name}`);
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
    streetFrontAzimuthDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: "Av. Adolfo Lopez Mateos Norte",
        side: "+Z",
        localX: 0,
        localZ: P_FZ,
        widthM: 3.6,
        heightM: 4.2,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL143();
