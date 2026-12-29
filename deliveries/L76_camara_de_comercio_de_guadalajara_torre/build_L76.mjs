#!/usr/bin/env node
/**
 * Wave-5 Landmark Shard Builder: L76
 * Camara de Comercio de Guadalajara Torre (Av. Vallarta)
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
const SHARD_ID = "L76";
const BUILDER_NAME = "build_L76.mjs";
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

function buildL76() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L76_Camara_de_Comercio_Guadalajara");

  // Warm Zero-Blue OLED Modernist Materials
  const matConcrete = scene.addMaterial("Concreto_Travertino_Canaco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matDarkStone = scene.addMaterial("Recinto_Basalto_Plaza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.78,
  });
  const matCopperFins = scene.addMaterial("Parasoles_Cobre_BriseSoleil", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.30,
  });
  const matBronze = scene.addMaterial("Perfileria_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.85,
    roughnessFactor: 0.26,
  });
  const matGlass = scene.addMaterial("Curtain_Wall_Ambar_Bronce", {
    baseColorFactor: [0.30, 0.24, 0.18, 1],
    metallicFactor: 0.34,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Paisajismo_Av_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matEmissive = scene.addMaterial("Acentos_OLED_Ambar_Canaco", {
    baseColorFactor: [1.0, 0.84, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.56, 0.12],
    doubleSided: true,
  });

  // Palette (strictly warm zero-blue)
  const colIvory = hexToLinear("#DCD6CC");
  const colConcreteLight = hexToLinear("#CEC6BA");
  const colWarmStone = hexToLinear("#A69B8D");
  const colCharcoal = hexToLinear("#524D47");
  const colDarkSlate = hexToLinear("#332F2B");
  const colCopper = hexToLinear("#D8914E");
  const colCopperDeep = hexToLinear("#A66832");
  const colWood = hexToLinear("#6B4226");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#467C52");
  const colPrimavera = hexToLinear("#ECAC39");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Layout (44m x 38m x 40m envelope, +Z facing Av. Vallarta):
  //   Plaza apron: X in [-22, 22] (44m), Z in [-20, 20] (40m), minY = 0.000 -> deck Y = 0.160
  //   Podium: X in [-18.0, 18.0] (36m), Z in [-15.0, 14.0] (29m), Y = 0.16..9.16 (9.0m)
  //   +Z street-front podium wall strictly at Z = +14.00 m
  //   Tower shaft: X in [-12.2, 12.2] (24.4m), Z in [-10.5, 8.5] (19.0m), Y = 9.16..34.20 (8 floors x 3.13m)
  //   Mechanical penthouse, helipad & solar azotea: Y = 34.20..38.00 m
  //   entrance_main cutout at X in [-1.7, 1.7], Y in [0.16, 4.16], Z = +14.00 (hollow lobby depth 5.8m)

  const PLINTH_Y = 0.16;
  const POD_TOP = 9.16;
  const POD_FZ = 14.0;
  const POD_BZ = -15.0;
  const POD_X = 18.0;
  const TWR_X = 12.2;
  const TWR_FZ = 8.5;
  const TWR_BZ = -10.5;
  const TWR_CZ = (TWR_FZ + TWR_BZ) * 0.5; // -1.0
  const TWR_TOP = 34.2;
  const FLOOR_H = (TWR_TOP - POD_TOP) / 8; // 3.13m

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (minY = 0.0000 m, raised 0.16m Av. Vallarta apron)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolBase = createPrimPool(grp, matDarkStone, "l76_plaza_base");
    const poolPave = createPrimPool(grp, matConcrete, "l76_plaza_paving");
    const poolGlow = createPrimPool(grp, matEmissive, "l76_plaza_step_glow");
    const poolBron = createPrimPool(grp, matBronze, "l76_plaza_drains");

    poolBase.get(64).addBox(0, 0.06, 0, 44.0, 0.12, 40.0, colDarkSlate, { groundY: 0.0 });

    // Beveled 0.16m curbs
    const mbCb = poolBase.get(512);
    mbCb.addBox(0, 0.11, 19.84, 44.0, 0.10, 0.34, colCharcoal, { groundY: 0.0 });
    mbCb.addBox(0, 0.11, -19.84, 44.0, 0.10, 0.34, colCharcoal, { groundY: 0.0 });
    mbCb.addBox(-21.84, 0.11, 0, 0.34, 0.10, 39.4, colCharcoal, { groundY: 0.0 });
    mbCb.addBox(21.84, 0.11, 0, 0.34, 0.10, 39.4, colCharcoal, { groundY: 0.0 });

    // Architectural scored concrete apron paving
    const addScorePatch = (x0, x1, z0, z1, nu, nv) => {
      addParametricPatch(
        poolPave,
        nu,
        nv,
        (u, v) => {
          const x = x0 + u * (x1 - x0);
          const z = z0 + v * (z1 - z0);
          const groove = (Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.07 || Math.abs(Math.sin(z * Math.PI * 0.5)) < 0.07) ? -0.008 : 0.0;
          return [x, PLINTH_Y + groove, z];
        },
        (u, v, p) => {
          const band = (Math.floor((p[0] + 24) * 0.5) + Math.floor((p[2] + 24) * 0.5)) % 2 === 0;
          if (Math.abs(p[0]) > 20.4 || p[2] > 18.6 || p[2] < -18.6) return colWarmStone;
          return band ? colIvory : colConcreteLight;
        },
        { groundY: 0.0, uvScaleU: (x1 - x0) * 0.25, uvScaleV: (z1 - z0) * 0.25 }
      );
    };

    addScorePatch(-21.68, 21.68, 14.0, 19.68, 84, 22);
    addScorePatch(-21.68, 21.68, -19.68, -15.0, 76, 16);
    addScorePatch(-21.68, -18.0, -15.0, 14.0, 14, 56);
    addScorePatch(18.0, 21.68, -15.0, 14.0, 14, 56);

    // Ceremonial front approach carpet & warm recessed edge strips leading to entrance_main
    const mbPv = poolPave.get(1600);
    mbPv.addBox(0, 0.162, 16.8, 7.2, 0.016, 5.4, colIvory, { groundY: 0.12 });
    for (let st = -10; st <= 10; st++) {
      if (Math.abs(st) <= 1) continue;
      mbPv.addBox(st * 2.0, 0.165, 19.52, 1.88, 0.024, 0.34, colWarmStone, { groundY: 0.10 });
    }
    for (const sx of [-1, 1]) {
      mbPv.addBox(sx * 3.7, 0.174, 16.9, 0.22, 0.036, 5.5, colCharcoal, { groundY: 0.16 });
      poolGlow.get(64).addBox(sx * 3.55, 0.172, 16.9, 0.04, 0.016, 5.2, colAmber, { groundY: 0.16, aoStrength: 0.04 });
      poolBron.get(120).addCylinder(sx * 5.2, 0.16, 18.2, 0.06, 0.06, 0.02, 12, colCharcoal, { groundY: 0.12 });
    }
    for (const gx of [-12.0, 12.0]) {
      poolBron.get(120).addBox(gx, 0.158, 18.8, 2.2, 0.02, 0.28, colDarkSlate, { groundY: 0.12 });
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (Double-Height Podium w/ Cutout + 8-Story Tower Core)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolConc = createPrimPool(grp, matConcrete, "l76_podium_tower_mass");
    const poolDark = createPrimPool(grp, matDarkStone, "l76_core_recesses");

    const mbC = poolConc.get(6000);
    const mbD = poolDark.get(2000);

    // Podium +Z Front Facade at Z = +14.00 with TRUE OPEN CUTOUT X in [-1.7, +1.7], Y in [0.16, 4.16]!
    mbC.addBox(-9.85, PLINTH_Y + 2.0, POD_FZ - 0.35, 16.3, 4.0, 0.70, colConcreteLight, { groundY: PLINTH_Y }); // Left bay (-18..-1.7)
    mbC.addBox(9.85, PLINTH_Y + 2.0, POD_FZ - 0.35, 16.3, 4.0, 0.70, colConcreteLight, { groundY: PLINTH_Y });  // Right bay (1.7..18)
    mbC.addBox(0, PLINTH_Y + 6.5, POD_FZ - 0.35, 36.0, 5.0, 0.70, colIvory, { groundY: 4.16 });                  // Upper podium (Y: 4.16..9.16)

    // Podium interior mass carved around hollow lobby vestibule (X in [-4.5, 4.5], Z in [8.2, 14.0], Y < 5.1)
    mbC.addBox(-11.25, PLINTH_Y + 4.5, -0.5, 13.5, 9.0, 29.0, colConcreteLight, { groundY: PLINTH_Y }); // West podium block
    mbC.addBox(11.25, PLINTH_Y + 4.5, -0.5, 13.5, 9.0, 29.0, colConcreteLight, { groundY: PLINTH_Y });  // East podium block
    mbC.addBox(0, PLINTH_Y + 4.5, -3.4, 9.0, 9.0, 23.2, colConcreteLight, { groundY: PLINTH_Y });       // Behind vestibule (Z:-15..8.2)
    mbC.addBox(0, 7.16, 11.1, 9.0, 4.0, 5.8, colIvory, { groundY: 5.16 });                              // Mezzanine above lobby

    // Recessed podium roof terrace deck at Y = 9.16
    mbD.addBox(0, POD_TOP - 0.14, -0.5, 36.2, 0.28, 29.2, colWarmStone, { groundY: POD_TOP - 0.3 });

    // Tower shaft concrete core (slightly recessed behind glazing & fins, chamfered corners)
    const twrH = TWR_TOP - POD_TOP;
    mbC.addBox(0, POD_TOP + twrH * 0.5, TWR_CZ, TWR_X * 2 - 0.8, twrH, (TWR_FZ - TWR_BZ) - 0.8, colIvory, { groundY: POD_TOP });
    // Sculpted structural corner mega-columns on all 4 corners of the tower
    for (const sx of [-1, 1]) {
      for (const cz of [TWR_FZ - 0.4, TWR_BZ + 0.4]) {
        mbD.addBox(sx * (TWR_X - 0.45), POD_TOP + twrH * 0.5, cz, 1.55, twrH + 0.2, 1.55, colCharcoal, { groundY: POD_TOP });
      }
    }
    // Tower horizontal transfer shadowband at mid-height
    mbD.addBox(0, POD_TOP + FLOOR_H * 4, TWR_CZ, TWR_X * 2 + 0.3, 0.65, (TWR_FZ - TWR_BZ) + 0.3, colDarkSlate, { groundY: POD_TOP + 12 });

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade (Double-Height Podium Colonnade & Vertical Copper Brise-Soleil Fins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolConc = createPrimPool(grp, matConcrete, "l76_podium_colonnade_slabs");
    const poolFin = createPrimPool(grp, matCopperFins, "l76_copper_brise_soleil_fins");
    const poolBron = createPrimPool(grp, matBronze, "l76_podium_fin_brackets");

    const mbC = poolConc.get(10000);
    const mbF = poolFin.get(18000);
    const mbB = poolBron.get(4000);

    // Double-height monumental fluted podium colonnade columns (+Z front, clear of central entrance X in [-3.2, 3.2])
    const pierXs = [-17.2, -13.6, -10.0, -6.4, -3.3, 3.3, 6.4, 10.0, 13.6, 17.2];
    for (const px of pierXs) {
      mbC.addBox(px, PLINTH_Y + 0.38, POD_FZ + 0.42, 0.96, 0.76, 1.18, colCharcoal, { groundY: PLINTH_Y });
      mbC.addCylinder(px, PLINTH_Y + 0.76, POD_FZ + 0.44, 0.44, 0.40, 7.64, 16, colIvory, { flutes: 10, fluteDepth: 0.08, rings: 3, groundY: PLINTH_Y + 0.7 });
      mbB.addBox(px, PLINTH_Y + 8.58, POD_FZ + 0.44, 0.98, 0.42, 1.18, colCopperDeep, { groundY: 8.2 });
      mbC.addCylinder(px, PLINTH_Y, POD_BZ - 0.36, 0.40, 0.38, 8.8, 12, colIvory, { flutes: 8, fluteDepth: 0.07, groundY: PLINTH_Y });
    }
    for (const pz of [-11.5, -7.0, -2.5, 2.0, 6.5, 11.0]) {
      for (const sx of [-1, 1]) {
        mbC.addCylinder(sx * (POD_X + 0.36), PLINTH_Y, pz, 0.42, 0.38, 8.8, 12, colIvory, { flutes: 8, fluteDepth: 0.07, groundY: PLINTH_Y });
      }
    }

    // Horizontal sculpted floor-plate eyebrow bands across podium & all 8 tower stories
    mbC.addBox(0, PLINTH_Y + 4.7, POD_FZ + 0.48, 37.2, 0.42, 1.18, colConcreteLight, { groundY: 4.5 });
    for (let fl = 0; fl <= 8; fl++) {
      const fy = POD_TOP + fl * FLOOR_H;
      const proj = fl % 4 === 0 ? 0.56 : 0.34;
      mbC.addBox(0, fy, TWR_FZ + proj * 0.5, TWR_X * 2 + proj * 1.4, 0.32, proj, fl % 4 === 0 ? colIvory : colConcreteLight, { groundY: fy - 0.2 });
      mbC.addBox(0, fy, TWR_BZ - proj * 0.5, TWR_X * 2 + proj * 1.4, 0.32, proj, colConcreteLight, { groundY: fy - 0.2 });
      mbC.addBox(-TWR_X - proj * 0.5, fy, TWR_CZ, proj, 0.32, (TWR_FZ - TWR_BZ) + proj * 1.4, colConcreteLight, { groundY: fy - 0.2 });
      mbC.addBox(TWR_X + proj * 0.5, fy, TWR_CZ, proj, 0.32, (TWR_FZ - TWR_BZ) + proj * 1.4, colConcreteLight, { groundY: fy - 0.2 });
    }

    // Signature vertical angled copper brise-soleil fins at tight 0.52m pitch + horizontal tie-louvers
    const finH = FLOOR_H - 0.34;
    for (let fl = 0; fl < 8; fl++) {
      const fy = POD_TOP + fl * FLOOR_H + 0.17 + finH * 0.5;
      for (let fx = -10.8; fx <= 10.8; fx += 0.52) {
        const wave = 0.24 * Math.sin(fx * 0.28 + fl * 0.48);
        const depth = 0.64 + wave;
        mbF.addBox(fx, fy, TWR_FZ + depth * 0.5, 0.09, finH, depth, (fl + Math.round(fx * 2)) % 3 === 0 ? colCopperDeep : colCopper, { yaw: 0.22, groundY: POD_TOP });
        mbF.addBox(fx, fy, TWR_BZ - depth * 0.5, 0.09, finH, depth, colCopperDeep, { yaw: -0.22, groundY: POD_TOP });
      }
      for (let fz = -9.1; fz <= 7.1; fz += 0.54) {
        const wave = 0.20 * Math.cos(fz * 0.30 + fl * 0.42);
        const depth = 0.60 + wave;
        mbF.addBox(-TWR_X - depth * 0.5, fy, fz, depth, finH, 0.09, colCopper, { yaw: 0.18, groundY: POD_TOP });
        mbF.addBox(TWR_X + depth * 0.5, fy, fz, depth, finH, 0.09, colCopper, { yaw: -0.18, groundY: POD_TOP });
      }
      // Subtle mid-window horizontal bronze wind-tie blade
      mbB.addBox(0, fy + 0.35, TWR_FZ + 0.36, TWR_X * 2 - 2.0, 0.05, 0.12, colDarkSlate, { groundY: POD_TOP });
      mbB.addBox(0, fy + 0.35, TWR_BZ - 0.36, TWR_X * 2 - 2.0, 0.05, 0.12, colDarkSlate, { groundY: POD_TOP });
    }

    // Double-height podium brise-soleil upper ribbon (+Z front, tighter 0.48m pitch)
    for (let fx = -16.8; fx <= 16.8; fx += 0.48) {
      mbF.addBox(fx, PLINTH_Y + 6.95, POD_FZ + 0.68, 0.08, 3.85, 0.48, (Math.round(fx * 2) % 2 === 0 ? colCopper : colCopperDeep), { yaw: 0.28, groundY: 4.8 });
    }

    // Podium rooftop terrace pergola overhang (east & west wings)
    for (const sx of [-1, 1]) {
      const px = sx * 14.8;
      for (let pz = -8.0; pz <= 11.0; pz += 1.15) {
        mbB.addBox(px, POD_TOP + 3.0, pz, 4.4, 0.12, 0.15, colCharcoal, { groundY: POD_TOP });
      }
      mbB.addCylinder(sx * 16.8, POD_TOP, 11.0, 0.14, 0.14, 3.0, 10, colDarkSlate, { groundY: POD_TOP });
      mbB.addCylinder(sx * 16.8, POD_TOP, -8.0, 0.14, 0.14, 3.0, 10, colDarkSlate, { groundY: POD_TOP });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames (Recessed Bronze Curtain Wall & Podium Storefront Windows)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matGlass, "l76_curtain_wall_glass");
    const poolFrame = createPrimPool(grp, matBronze, "l76_curtain_wall_mullions");

    const mbG = poolGlass.get(8000);
    const mbM = poolFrame.get(22000);

    // Podium ground storefront glazing (+Z clear of X in [-3.1, 3.1] entrance portal!)
    for (const gx of [-15.4, -11.8, -8.2, -4.85, 4.85, 8.2, 11.8, 15.4]) {
      mbG.addBox(gx, PLINTH_Y + 2.25, POD_FZ + 0.04, 2.85, 4.10, 0.08, colAmber, { groundY: PLINTH_Y });
      mbM.addBox(gx, PLINTH_Y + 2.25, POD_FZ + 0.09, 0.09, 4.20, 0.14, colDarkSlate, { groundY: PLINTH_Y });
      mbM.addBox(gx - 0.95, PLINTH_Y + 2.25, POD_FZ + 0.09, 0.07, 4.20, 0.12, colDarkSlate, { groundY: PLINTH_Y });
      mbM.addBox(gx + 0.95, PLINTH_Y + 2.25, POD_FZ + 0.09, 0.07, 4.20, 0.12, colDarkSlate, { groundY: PLINTH_Y });
      mbM.addBox(gx, PLINTH_Y + 4.32, POD_FZ + 0.09, 3.00, 0.14, 0.16, colCopperDeep, { groundY: 4.1 });
    }
    // Podium upper mezzanine glass band (+Z, -Z, -X, +X)
    mbG.addBox(0, PLINTH_Y + 6.95, POD_FZ + 0.04, 34.4, 3.8, 0.08, colAmber, { groundY: 4.8 });
    mbG.addBox(0, PLINTH_Y + 4.5, POD_BZ - 0.04, 34.4, 8.0, 0.08, colAmber, { groundY: PLINTH_Y });
    for (const sx of [-1, 1]) {
      mbG.addBox(sx * (POD_X + 0.04), PLINTH_Y + 4.5, -0.5, 0.08, 8.0, 27.2, colAmber, { groundY: PLINTH_Y });
    }

    // Tower 8-story recessed curtain wall glazing & dense slim bronze mullions on all 4 sides
    for (let fl = 0; fl < 8; fl++) {
      const fy = POD_TOP + fl * FLOOR_H + FLOOR_H * 0.5;
      const winH = FLOOR_H - 0.34;
      mbG.addBox(0, fy, TWR_FZ - 0.28, TWR_X * 2 - 1.6, winH, 0.08, colAmber, { groundY: POD_TOP });
      mbG.addBox(0, fy, TWR_BZ + 0.28, TWR_X * 2 - 1.6, winH, 0.08, colAmber, { groundY: POD_TOP });
      for (let mx = -10.8; mx <= 10.8; mx += 1.04) {
        mbM.addBox(mx, fy, TWR_FZ - 0.20, 0.08, winH, 0.16, colDarkSlate, { groundY: POD_TOP });
        mbM.addBox(mx, fy, TWR_BZ + 0.20, 0.08, winH, 0.16, colDarkSlate, { groundY: POD_TOP });
      }
      for (const ty of [-0.62, 0.62]) {
        mbM.addBox(0, fy + ty, TWR_FZ - 0.21, TWR_X * 2 - 1.6, 0.07, 0.14, colCopperDeep, { groundY: POD_TOP });
        mbM.addBox(0, fy + ty, TWR_BZ + 0.21, TWR_X * 2 - 1.6, 0.07, 0.14, colCopperDeep, { groundY: POD_TOP });
      }

      mbG.addBox(-TWR_X + 0.28, fy, TWR_CZ, 0.08, winH, (TWR_FZ - TWR_BZ) - 1.6, colAmber, { groundY: POD_TOP });
      mbG.addBox(TWR_X - 0.28, fy, TWR_CZ, 0.08, winH, (TWR_FZ - TWR_BZ) - 1.6, colAmber, { groundY: POD_TOP });
      for (let mz = -9.1; mz <= 7.1; mz += 1.08) {
        mbM.addBox(-TWR_X + 0.20, fy, mz, 0.16, winH, 0.08, colDarkSlate, { groundY: POD_TOP });
        mbM.addBox(TWR_X - 0.20, fy, mz, 0.16, winH, 0.08, colDarkSlate, { groundY: POD_TOP });
      }
      for (const ty of [-0.62, 0.62]) {
        mbM.addBox(-TWR_X + 0.21, fy + ty, TWR_CZ, 0.14, 0.07, (TWR_FZ - TWR_BZ) - 1.6, colCopperDeep, { groundY: POD_TOP });
        mbM.addBox(TWR_X - 0.21, fy + ty, TWR_CZ, 0.14, 0.07, (TWR_FZ - TWR_BZ) - 1.6, colCopperDeep, { groundY: POD_TOP });
      }
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim (Stepped Modernist Cornices, Guardrails & Warm Amber Strips)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolConc = createPrimPool(grp, matConcrete, "l76_stepped_cornices");
    const poolBron = createPrimPool(grp, matBronze, "l76_parapet_rails");
    const poolGlow = createPrimPool(grp, matEmissive, "l76_amber_architectural_strips");

    const mbC = poolConc.get(4000);
    const mbB = poolBron.get(4000);
    const mbO = poolGlow.get(2000);

    // Podium stepped modernist cornice + perimeter balustrade
    mbC.addCorniceProfile(0, POD_TOP - 0.36, -0.5, 0, 0.56, null, colIvory, {
      wrapRect: [36.4, 29.4],
      height: 0.52,
      groundY: POD_TOP - 0.5,
    });
    const rH = 1.05;
    mbB.addBox(0, POD_TOP + rH, POD_FZ + 0.10, 36.6, 0.10, 0.14, colDarkSlate, { groundY: POD_TOP });
    mbB.addBox(0, POD_TOP + rH, POD_BZ - 0.10, 36.6, 0.10, 0.14, colDarkSlate, { groundY: POD_TOP });
    mbB.addBox(-POD_X - 0.10, POD_TOP + rH, -0.5, 0.14, 0.10, 29.4, colDarkSlate, { groundY: POD_TOP });
    mbB.addBox(POD_X + 0.10, POD_TOP + rH, -0.5, 0.14, 0.10, 29.4, colDarkSlate, { groundY: POD_TOP });
    for (let px = -17.5; px <= 17.5; px += 2.5) {
      mbB.addBox(px, POD_TOP + rH * 0.5, POD_FZ + 0.10, 0.08, rH, 0.08, colCopperDeep, { groundY: POD_TOP });
      mbB.addBox(px, POD_TOP + rH * 0.5, POD_BZ - 0.10, 0.08, rH, 0.08, colCopperDeep, { groundY: POD_TOP });
    }

    // Tower crown cantilevered stepped cornice & parapet wall
    mbC.addCorniceProfile(0, TWR_TOP - 0.42, TWR_CZ, 0, 0.88, null, colIvory, {
      wrapRect: [TWR_X * 2 + 0.2, (TWR_FZ - TWR_BZ) + 0.2],
      height: 0.72,
      groundY: TWR_TOP - 0.6,
    });
    mbC.addBox(0, TWR_TOP + 0.82, TWR_FZ - 0.24, TWR_X * 2, 1.05, 0.42, colCharcoal, { groundY: TWR_TOP });
    mbC.addBox(0, TWR_TOP + 0.82, TWR_BZ + 0.24, TWR_X * 2, 1.05, 0.42, colCharcoal, { groundY: TWR_TOP });
    mbC.addBox(-TWR_X + 0.24, TWR_TOP + 0.82, TWR_CZ, 0.42, 1.05, (TWR_FZ - TWR_BZ) - 0.4, colCharcoal, { groundY: TWR_TOP });
    mbC.addBox(TWR_X - 0.24, TWR_TOP + 0.82, TWR_CZ, 0.42, 1.05, (TWR_FZ - TWR_BZ) - 0.4, colCharcoal, { groundY: TWR_TOP });

    // Warm-amber night-ready emissive accent bands (podium fascia, mid-tower transfer band, crown frame)
    mbO.addBox(0, POD_TOP - 0.10, POD_FZ + 0.62, 36.2, 0.10, 0.10, colOrange, { groundY: POD_TOP - 0.2, aoStrength: 0.02 });
    mbO.addBox(0, POD_TOP + FLOOR_H * 4, TWR_FZ + 0.28, TWR_X * 2 - 0.4, 0.14, 0.10, colAmber, { groundY: POD_TOP + 12, aoStrength: 0.02 });
    mbO.addBox(0, TWR_TOP + 0.16, TWR_FZ + 0.96, TWR_X * 2 + 1.4, 0.16, 0.12, colOrange, { groundY: TWR_TOP, aoStrength: 0.02 });
    mbO.addBox(0, TWR_TOP + 0.16, TWR_BZ - 0.96, TWR_X * 2 + 1.4, 0.16, 0.12, colOrange, { groundY: TWR_TOP, aoStrength: 0.02 });
    for (const sx of [-1, 1]) {
      mbO.addBox(sx * (TWR_X + 0.14), POD_TOP + (TWR_TOP - POD_TOP) * 0.5, TWR_FZ + 0.22, 0.14, TWR_TOP - POD_TOP - 0.4, 0.12, colAmber, { groundY: POD_TOP, aoStrength: 0.02 });
    }

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail (Penthouse, Louvered HVAC, Helipad & Solar PV Array)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolConc = createPrimPool(grp, matConcrete, "l76_penthouse_helipad");
    const poolBron = createPrimPool(grp, matBronze, "l76_solar_hvac_frames");
    const poolCop = createPrimPool(grp, matCopperFins, "l76_penthouse_louvers");
    const poolGlow = createPrimPool(grp, matEmissive, "l76_helipad_beacons");

    const mbC = poolConc.get(4000);
    const mbB = poolBron.get(4000);
    const mbCp = poolCop.get(3000);
    const mbO = poolGlow.get(1000);

    // Azotea deck slab
    mbC.addBox(0, TWR_TOP + 0.16, TWR_CZ, TWR_X * 2 - 0.6, 0.32, (TWR_FZ - TWR_BZ) - 0.6, colWarmStone, { groundY: TWR_TOP });

    // Mechanical penthouse & louvered chiller bay (-X / -Z quadrant, top ~37.8m)
    mbC.addBox(-4.8, TWR_TOP + 1.80, -4.6, 10.6, 3.3, 8.2, colConcreteLight, { groundY: TWR_TOP });
    mbC.addBox(-4.8, TWR_TOP + 3.55, -4.6, 11.2, 0.34, 8.8, colIvory, { groundY: TWR_TOP + 3.2 });
    for (let ly = 0.6; ly <= 2.8; ly += 0.36) {
      mbCp.addBox(-4.8, TWR_TOP + ly, -0.44, 9.6, 0.12, 0.18, colCopperDeep, { groundY: TWR_TOP });
      mbCp.addBox(-10.16, TWR_TOP + ly, -4.6, 0.18, 0.12, 7.2, colCopperDeep, { groundY: TWR_TOP });
    }
    // HVAC cooling towers on roof
    for (const hx of [-7.4, -2.6]) {
      mbB.addBox(hx, TWR_TOP + 0.85, 3.4, 2.8, 1.4, 2.4, colCharcoal, { groundY: TWR_TOP });
      mbB.addRing(hx, TWR_TOP + 1.56, 3.4, 0.45, 0.78, 0.14, 14, colDarkSlate, { groundY: TWR_TOP + 1.4 });
    }

    // Elevated circular helipad (+X / +Z quadrant) with warm-amber "H" marking & rim beacons
    const hX = 5.4, hZ = 2.0;
    mbC.addCylinder(hX, TWR_TOP + 0.30, hZ, 4.4, 4.4, 0.72, 24, colDarkSlate, { groundY: TWR_TOP });
    mbO.addRing(hX, TWR_TOP + 1.02, hZ, 3.55, 3.85, 0.04, 24, colAmber, { groundY: TWR_TOP + 1.0, aoStrength: 0.03 });
    mbO.addBox(hX - 1.15, TWR_TOP + 1.04, hZ, 0.42, 0.04, 2.8, colAmber, { groundY: TWR_TOP + 1.0, aoStrength: 0.03 });
    mbO.addBox(hX + 1.15, TWR_TOP + 1.04, hZ, 0.42, 0.04, 2.8, colAmber, { groundY: TWR_TOP + 1.0, aoStrength: 0.03 });
    mbO.addBox(hX, TWR_TOP + 1.04, hZ, 2.4, 0.04, 0.42, colAmber, { groundY: TWR_TOP + 1.0, aoStrength: 0.03 });
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      mbO.addSphere(hX + Math.cos(a) * 4.2, TWR_TOP + 1.12, hZ + Math.sin(a) * 4.2, 0.12, 0.12, 0.12, 6, 8, colOrange, { groundY: TWR_TOP + 1.0, aoStrength: 0.02 });
    }

    // Tilted zero-blue solar PV array (-Z/+X)
    addParametricPatch(
      poolBron,
      12,
      8,
      (u, v) => [1.5 + u * 8.6, TWR_TOP + 0.56 + 0.52 * (1.0 - (v * 2) % 1), -8.6 + v * 5.2],
      (u) => (Math.floor(u * 12) % 2 === 0 ? colWood : colDarkSlate),
      { groundY: TWR_TOP, uvScaleU: 6, uvScaleV: 4 }
    );

    // Corner aviation beacons & slender flagpole mast (maxY = 38.0m exact)
    for (const sx of [-1, 1]) {
      mbB.addCylinder(sx * 11.2, TWR_TOP + 1.32, TWR_FZ - 0.8, 0.07, 0.04, 2.1, 8, colDarkSlate, { groundY: TWR_TOP + 1.2 });
      mbO.addSphere(sx * 11.2, TWR_TOP + 3.55, TWR_FZ - 0.8, 0.16, 0.16, 0.16, 6, 8, colOrange, { groundY: TWR_TOP + 3.0, aoStrength: 0.02 });
    }
    mbB.addCylinder(-4.8, TWR_TOP + 3.72, -4.6, 0.08, 0.04, 0.08, 8, colCopperDeep, { groundY: TWR_TOP + 3.5 }); // exact height 38.0m!

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps (Modernist Bollards, Cantilever Lamps, Planters & Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolConc = createPrimPool(grp, matConcrete, "l76_planter_benches");
    const poolBron = createPrimPool(grp, matBronze, "l76_bollards_lamps");
    const poolGlow = createPrimPool(grp, matEmissive, "l76_lamp_optics");
    const poolTree = createPrimPool(grp, matFoliage, "l76_plaza_terrace_trees");

    const mbC = poolConc.get(4000);
    const mbB = poolBron.get(6000);
    const mbO = poolGlow.get(1500);
    const mbT = poolTree.get(14000);

    // 14 Modernist Bronze & Amber-Strip Bollards along Av. Vallarta front (clear of central walkway)
    for (const bx of [-19.5, -16.2, -12.9, -9.6, -6.3, -4.2, 4.2, 6.3, 9.6, 12.9, 16.2, 19.5]) {
      mbB.addCylinder(bx, PLINTH_Y, 19.1, 0.11, 0.10, 0.88, 10, colDarkSlate, { groundY: PLINTH_Y });
      mbO.addCylinder(bx, PLINTH_Y + 0.72, 19.1, 0.115, 0.115, 0.10, 10, colAmber, { groundY: PLINTH_Y + 0.6, aoStrength: 0.02 });
    }

    // 8 Sleek Cantilevered Plaza Lamps
    for (const [lx, lz] of [[-18.0, 16.8], [-9.0, 16.8], [9.0, 16.8], [18.0, 16.8], [-20.0, 2.0], [20.0, 2.0], [-14.0, -17.5], [14.0, -17.5]]) {
      mbB.addBox(lx, PLINTH_Y + 2.35, lz, 0.18, 4.7, 0.22, colDarkSlate, { groundY: PLINTH_Y });
      mbB.addBox(lx, PLINTH_Y + 4.65, lz - 0.55, 0.18, 0.12, 1.25, colCopperDeep, { groundY: PLINTH_Y + 4.5 });
      mbO.addBox(lx, PLINTH_Y + 4.56, lz - 0.72, 0.14, 0.06, 0.75, colAmber, { groundY: PLINTH_Y + 4.5, aoStrength: 0.02 });
    }

    // Sculptural Chamber of Commerce Upright Bronze Ring Emblem Monument at front-left corner
    mbC.addBox(-14.2, PLINTH_Y + 0.45, 16.4, 2.6, 0.9, 1.1, colCharcoal, { groundY: PLINTH_Y });
    for (let i = 0; i < 20; i++) {
      const a0 = (i * Math.PI * 2) / 20;
      const a1 = ((i + 1) * Math.PI * 2) / 20;
      const rIn = 0.56, rOut = 0.84, ecY = PLINTH_Y + 1.72, ecZ = 16.4;
      mbB.addFlatQuad(
        [-14.2 + Math.cos(a0) * rIn, ecY + Math.sin(a0) * rIn, ecZ + 0.14],
        [-14.2 + Math.cos(a0) * rOut, ecY + Math.sin(a0) * rOut, ecZ + 0.14],
        [-14.2 + Math.cos(a1) * rOut, ecY + Math.sin(a1) * rOut, ecZ + 0.14],
        [-14.2 + Math.cos(a1) * rIn, ecY + Math.sin(a1) * rIn, ecZ + 0.14],
        colCopper,
        { groundY: PLINTH_Y + 1.0 }
      );
      mbB.addFlatQuad(
        [-14.2 + Math.cos(a1) * rIn, ecY + Math.sin(a1) * rIn, ecZ - 0.14],
        [-14.2 + Math.cos(a1) * rOut, ecY + Math.sin(a1) * rOut, ecZ - 0.14],
        [-14.2 + Math.cos(a0) * rOut, ecY + Math.sin(a0) * rOut, ecZ - 0.14],
        [-14.2 + Math.cos(a0) * rIn, ecY + Math.sin(a0) * rIn, ecZ - 0.14],
        colCopperDeep,
        { groundY: PLINTH_Y + 1.0 }
      );
    }

    // Modernist stone & copper plaza benches
    for (const [bx, bz] of [[-11.2, 16.4], [11.2, 16.4], [14.5, 16.4]]) {
      mbC.addBox(bx, PLINTH_Y + 0.28, bz, 2.4, 0.44, 0.68, colWarmStone, { groundY: PLINTH_Y });
      mbB.addBox(bx, PLINTH_Y + 0.52, bz, 2.5, 0.06, 0.72, colCopper, { groundY: PLINTH_Y });
    }

    // Raised concrete planter beds with 12 lush ficus/primavera trees on Plaza AND Podium Terrace!
    const treeSpots = [
      [-19.2, PLINTH_Y, 15.8, 0.90, 5.8, colJade],
      [-7.4, PLINTH_Y, 16.8, 0.72, 4.8, colPrimavera],
      [7.4, PLINTH_Y, 16.8, 0.72, 4.8, colJade],
      [19.2, PLINTH_Y, 15.8, 0.90, 5.8, colPrimavera],
      [-19.8, PLINTH_Y, -6.5, 0.82, 5.4, colFoliage],
      [19.8, PLINTH_Y, -6.5, 0.82, 5.4, colJade],
      [-10.5, PLINTH_Y, -17.4, 0.80, 5.2, colPrimavera],
      [10.5, PLINTH_Y, -17.4, 0.80, 5.2, colFoliage],
      [-15.2, POD_TOP, 11.2, 0.65, 4.2, colPrimavera],
      [15.2, POD_TOP, 11.2, 0.65, 4.2, colJade],
      [-15.2, POD_TOP, -11.2, 0.65, 4.0, colFoliage],
      [15.2, POD_TOP, -11.2, 0.65, 4.0, colPrimavera],
    ];
    for (let i = 0; i < treeSpots.length; i++) {
      const [tx, ty, tz, rad, th, colF] = treeSpots[i];
      mbC.addBox(tx, ty + 0.28, tz, rad * 2.2, 0.56, rad * 2.2, colWarmStone, { groundY: ty });
      mbT.addTreeCluster(tx, ty + 0.42, tz, 1, 0.2, th, colWood, colF, {
        seed: 7600 + i * 29,
        trunkSegs: 8,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
        groundY: ty,
      });
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // 8. entrance_main (Open Double-Height Av. Vallarta Portal + 5.8m Hollow Corporate Lobby)
  //    Clear opening: X in [-1.7, +1.7] (3.4m), Y in [0.16, 4.16] (4.0m), Z = +14.00
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolConc = createPrimPool(grp, matConcrete, "l76_lobby_stone");
    const poolBron = createPrimPool(grp, matBronze, "l76_lobby_bronze_canopy");
    const poolCop = createPrimPool(grp, matCopperFins, "l76_lobby_wood_copper");
    const poolGlass = createPrimPool(grp, matGlass, "l76_open_pivot_doors");
    const poolGlow = createPrimPool(grp, matEmissive, "l76_lobby_halo_lights");

    const mbC = poolConc.get(3000);
    const mbB = poolBron.get(3000);
    const mbCp = poolCop.get(2000);
    const mbG = poolGlass.get(800);
    const mbO = poolGlow.get(1500);

    // Portal jambs (clear width 3.40m) + swung-open glass/bronze pivot doors
    for (const sx of [-1, 1]) {
      mbC.addBox(sx * 1.88, PLINTH_Y + 2.0, POD_FZ - 0.14, 0.36, 4.0, 0.86, colIvory, { groundY: PLINTH_Y });
      mbG.addBox(sx * 1.56, PLINTH_Y + 1.90, POD_FZ - 0.92, 0.06, 3.70, 1.48, colAmber, { groundY: PLINTH_Y });
      mbB.addBox(sx * 1.56, PLINTH_Y + 1.90, POD_FZ - 1.66, 0.08, 3.74, 0.08, colDarkSlate, { groundY: PLINTH_Y });
    }

    // Cantilevered corporate bronze marquee strictly ABOVE Y = 4.24m!
    mbB.addBox(0, 4.46, POD_FZ + 1.25, 6.8, 0.34, 2.5, colDarkSlate, { groundY: 4.2 });
    mbCp.addBox(0, 4.66, POD_FZ + 1.25, 6.95, 0.12, 2.6, colCopper, { groundY: 4.4 });
    mbO.addBox(0, 4.46, POD_FZ + 2.52, 5.4, 0.18, 0.04, colOrange, { groundY: 4.2, aoStrength: 0.02 });

    // Hollow 5.8m-deep furnished corporate lobby (X: -4.5..4.5, Z: 8.2..14.0)
    mbC.addBox(0, PLINTH_Y + 0.01, 11.1, 9.0, 0.02, 5.8, colIvory, { groundY: PLINTH_Y });
    mbC.addBox(-4.42, PLINTH_Y + 2.45, 11.1, 0.18, 4.9, 5.8, colConcreteLight, { groundY: PLINTH_Y });
    mbC.addBox(4.42, PLINTH_Y + 2.45, 11.1, 0.18, 4.9, 5.8, colConcreteLight, { groundY: PLINTH_Y });
    mbCp.addBox(0, PLINTH_Y + 2.45, 8.28, 9.0, 4.9, 0.18, colCopperDeep, { groundY: PLINTH_Y });
    mbC.addBox(0, PLINTH_Y + 4.86, 11.1, 9.0, 0.22, 5.8, colIvory, { groundY: PLINTH_Y + 4.6 });

    // Reception desk on west side (leaving central walkable corridor clear) + elevator doors on rear wall
    mbC.addBox(-3.0, PLINTH_Y + 0.56, 10.6, 1.35, 1.12, 2.4, colCharcoal, { groundY: PLINTH_Y });
    mbCp.addBox(-3.0, PLINTH_Y + 1.14, 10.6, 1.48, 0.08, 2.5, colCopper, { groundY: PLINTH_Y + 1.0 });
    for (const ex of [-1.45, 1.45]) {
      mbB.addBox(ex, PLINTH_Y + 1.45, 8.42, 1.38, 2.9, 0.10, colDarkSlate, { groundY: PLINTH_Y });
    }
    for (const cz of [9.8, 12.2]) {
      mbO.addRing(0, PLINTH_Y + 4.22, cz, 0.65, 0.78, 0.06, 20, colAmber, { groundY: PLINTH_Y + 4.0, aoStrength: 0.02 });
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
        streetName: "Av. Vallarta",
        side: "+Z",
        localX: 0,
        localZ: POD_FZ,
        widthM: 3.4,
        heightM: 4.0,
        hollowDepthM: 5.8,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL76();
