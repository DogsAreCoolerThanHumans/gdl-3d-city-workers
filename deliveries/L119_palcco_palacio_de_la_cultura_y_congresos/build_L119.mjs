#!/usr/bin/env node
/**
 * Wave-7 Landmark Shard Builder: L119
 * PALCCO Palacio de la Cultura y Congresos (Zapopan, Jalisco)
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
const SHARD_ID = "L119";
const BUILDER_NAME = "build_L119.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Central Guillermo Gonzalez Camarena";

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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.8));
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

function addSolidPrism(mb, x0, x1, y0, y1, z0, z1, rgba, opts = {}) {
  mb.addBox(
    (x0 + x1) * 0.5,
    (y0 + y1) * 0.5,
    (z0 + z1) * 0.5,
    x1 - x0,
    y1 - y0,
    z1 - z0,
    rgba,
    opts
  );
}

function buildL119() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L119_PALCCO_Palacio_Cultura_Congresos");

  // Warm Zero-Blue OLED PBR Materials
  const matRoad = scene.addMaterial("Palcco_AvCentral_Asphalt", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matLimestone = scene.addMaterial("Palcco_Architectural_Concrete", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matBasalt = scene.addMaterial("Palcco_Recinto_Basalt_Stone", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matCopperWood = scene.addMaterial("Palcco_Warm_Copper_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.35,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matBronze = scene.addMaterial("Palcco_Architectural_Bronze", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Palcco_Atrium_Warm_Glazing", {
    baseColorFactor: [0.36, 0.29, 0.21, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Palcco_Zapopan_Botanical", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Palcco_Warm_Amber_Coves", {
    baseColorFactor: [1.0, 0.84, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.56, 0.12],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json (strictly warm, zero-blue)
  const colConcrete = hexToLinear("#DCD6CC");
  const colWarmStone = hexToLinear("#A69B8D");
  const colLightStone = hexToLinear("#E7E1D7");
  const colBasalt = hexToLinear("#524D47");
  const colBasaltDark = hexToLinear("#383430");
  const colAsphalt = hexToLinear("#302C29");
  const colCobble = hexToLinear("#5B4E44");
  const colCopper = hexToLinear("#D8914E");
  const colBronze = hexToLinear("#8B6239");
  const colParota = hexToLinear("#73472A");
  const colTerra = hexToLinear("#B55C3A");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#447A53");
  const colGolden = hexToLinear("#D89B38");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Exact Spatial Footprint matching dimensionsM: 78 x 24 x 54 m
  //   X in [-39.0, +39.0] (78.0 m), Z in [-27.0, +27.0] (54.0 m), Y in [0.000, 24.000]
  //   Av. Central roadbed (+Z): Z in [21.5, 27.0], Y = 0.000..0.025
  //   0.160m raised banqueta perimeter: X in [-39.0, +39.0], Z in [-27.0, +21.5]
  //   Monumental stepped podium terrace: Y = 0.160 -> 0.640 m (3 risers of 0.16 m)
  //   Main +Z Atrium Facade wall: Z = +12.50 m
  //   TRUE OPEN walkable entrance_main at (localX = 0.0, localZ = +12.50):
  //     Clear aperture X in [-2.85, +2.85] (5.70 m >= 2.8 m) x Y in [0.64, 5.24] (4.60 m >= 3.4 m)
  //     Hollow walkable foyer vestibule Z in [+5.00, +12.50] (7.50 m >= 4.8 m)

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps
  //    Ground datum Y = 0.0000 m, Av. Central road + 0.16m raised banqueta +
  //    ADA tactile ramps + monumental stepped stone podium & shallow jade reflecting basins
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolRoad = createPrimPool(grp, matRoad, "palcco_road_apron");
    const poolStone = createPrimPool(grp, matLimestone, "palcco_plaza_limestone");
    const poolBasalt = createPrimPool(grp, matBasalt, "palcco_plaza_basalt");
    const poolJade = createPrimPool(grp, matBotanical, "palcco_basin_beds");
    const poolTact = createPrimPool(grp, matWarmOled, "palcco_ada_tactile");
    const poolBronze = createPrimPool(grp, matBronze, "palcco_plaza_drains");

    // Full footprint base slab strictly grounded at Y = 0.0000 m
    addSolidPrism(poolRoad.get(64), -39.0, 39.0, 0.0, 0.016, -27.0, 27.0, colAsphalt, { groundY: 0.0 });

    // Av. Central Guillermo Gonzalez Camarena road surface (+Z: Z = 21.5..27.0)
    addParametricPatch(
      poolRoad,
      104,
      12,
      (u, v) => {
        const x = -39.0 + u * 78.0;
        const z = 27.0 - v * 5.5;
        const crown = 0.014 * Math.sin(v * Math.PI);
        const shoulder = v > 0.80 || v < 0.15 ? 0.010 * Math.abs(Math.sin(u * Math.PI * 52)) : 0;
        return [x, 0.016 + crown + shoulder, z];
      },
      (u, v) => (v > 0.80 || v < 0.15 ? colCobble : colAsphalt),
      { groundY: 0.0, uvScaleU: 39, uvScaleV: 2.8 }
    );

    // Crosswalks + dashed amber avenue centerline markings
    const mbMk = poolStone.get(2000);
    for (const cx of [-28.0, 28.0]) {
      for (let k = 0; k < 5; k++) {
        mbMk.addBox(cx, 0.032, 22.3 + k * 0.90, 2.8, 0.012, 0.42, colLightStone, { groundY: 0.0 });
      }
    }
    const mbTc = poolTact.get(6000);
    for (let d = -7; d <= 7; d++) {
      mbTc.addBox(d * 4.6, 0.030, 24.4, 2.2, 0.010, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }
    for (const mx of [-18.0, 0.0, 18.0]) {
      poolBronze.get(256).addCylinder(mx, 0.018, 23.4, 0.42, 0.40, 0.018, 16, colBasaltDark, { groundY: 0.0 });
    }

    // Continuous 0.160m raised concrete banqueta wrapping X in [-39, 39], Z in [-27, 21.5]
    // with smooth ADA corner ramp cuts at X = ±36.2..39.0, Z = 19.2..21.5
    const banquetaY = (x, z) => {
      if (Math.abs(x) > 36.2 && z > 19.2) {
        const tx = clamp((39.0 - Math.abs(x)) / 2.8, 0, 1);
        const tz = clamp((21.5 - z) / 2.3, 0, 1);
        return 0.022 + 0.138 * Math.min(1, (tx + tz) * 0.65);
      }
      if (z > 19.6 && (Math.abs(x - (-22.0)) < 2.2 || Math.abs(x - 22.0) < 2.2)) {
        const tz = clamp((21.5 - z) / 1.9, 0, 1);
        return 0.022 + 0.138 * tz;
      }
      return 0.160 - 0.002 * (Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.05 ? 1 : 0);
    };

    // Front +Z sidewalk promenade (Z = 16.5..21.5)
    addParametricPatch(
      poolStone,
      116,
      12,
      (u, v) => {
        const x = -39.0 + u * 78.0;
        const z = 21.5 - v * 5.0;
        return [x, banquetaY(x, z), z];
      },
      (u, v, p) => {
        if (p[1] < 0.145) return colLightStone;
        if (v < 0.12) return colBasalt;
        return (Math.floor(u * 26) + Math.floor(v * 4)) % 2 === 0 ? colConcrete : colWarmStone;
      },
      { groundY: 0.0, uvScaleU: 39, uvScaleV: 2.5 }
    );

    // Side & rear raised banquetas (X = -39..-33.5, X = 33.5..39, Z = -27..-20)
    addSolidPrism(poolStone.get(120), -39.0, -33.5, 0.0, 0.160, -27.0, 16.6, colConcrete, { groundY: 0.0 });
    addSolidPrism(poolStone.get(120), 33.5, 39.0, 0.0, 0.160, -27.0, 16.6, colConcrete, { groundY: 0.0 });
    addSolidPrism(poolStone.get(120), -33.5, 33.5, 0.0, 0.160, -27.0, -20.0, colConcrete, { groundY: 0.0 });

    // Beveled outer basalt curbs
    const mbBs = poolBasalt.get(2000);
    addSolidPrism(mbBs, -39.0, 39.0, 0.0, 0.162, 21.30, 21.54, colBasalt, { groundY: 0.0 });
    addSolidPrism(mbBs, -39.0, -38.76, 0.0, 0.162, -27.0, 21.54, colBasalt, { groundY: 0.0 });
    addSolidPrism(mbBs, 38.76, 39.0, 0.0, 0.162, -27.0, 21.54, colBasalt, { groundY: 0.0 });
    addSolidPrism(mbBs, -39.0, 39.0, 0.0, 0.162, -27.0, -26.76, colBasalt, { groundY: 0.0 });

    // ADA tactile corner dome pads
    for (const sx of [-1, 1]) {
      const cx = sx * 37.5;
      const cz = 20.5;
      mbTc.addBox(cx, 0.095, cz, 1.60, 0.022, 1.25, colAmber, { groundY: 0.0, aoStrength: 0.05 });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          mbTc.addCylinder(cx + ix * 0.28, 0.106, cz + iz * 0.22, 0.036, 0.024, 0.018, 8, colOrange, {
            groundY: 0.08,
            capBottom: false,
          });
        }
      }
    }

    // Trench drain grates at side drop-off bays
    const mbBr = poolBronze.get(2000);
    for (const gx of [-22.0, 22.0]) {
      for (let k = -5; k <= 5; k++) {
        mbBr.addBox(gx + k * 0.36, 0.164, 19.3, 0.18, 0.018, 0.28, colBasaltDark, { groundY: 0.15 });
      }
    }

    // Monumental 3-Step Ceremonial Plinth rising from Y = 0.160 to Y = 0.640 m
    // Building sits cleanly on top of this podium terrace (Z = -20.0..+15.2)
    addSolidPrism(poolBasalt.get(200), -34.2, 34.2, 0.15, 0.32, -20.6, 16.5, colBasalt, { groundY: 0.16 });
    addSolidPrism(poolStone.get(200), -33.6, 33.6, 0.31, 0.48, -20.2, 15.8, colWarmStone, { groundY: 0.16 });
    addSolidPrism(poolStone.get(200), -33.0, 33.0, 0.47, 0.64, -19.8, 15.1, colConcrete, { groundY: 0.16 });

    // Subtle stone jointing paving grid on upper front terrace (Z = 12.5..15.1, Y = 0.642)
    addParametricPatch(
      poolStone,
      64,
      10,
      (u, v) => [-32.8 + u * 65.6, 0.644 + 0.004 * Math.sin(u * Math.PI * 32), 12.5 + v * 2.6],
      (u, v) => ((Math.floor(u * 24) + Math.floor(v * 4)) % 2 === 0 ? colLightStone : colConcrete),
      { groundY: 0.64, uvScaleU: 32, uvScaleV: 1.4 }
    );

    // Warm-amber linear riser nosing lights on central ceremonial steps (X in [-7.5, +7.5])
    for (let s = 0; s < 3; s++) {
      const sy = 0.31 + s * 0.16;
      const sz = 16.52 - s * 0.70;
      mbTc.addBox(0, sy, sz, 14.8, 0.025, 0.04, colAmber, { groundY: 0.16, aoStrength: 0.03 });
    }

    // Twin shallow architectural plaza basins (jade-basalt stone beds — ZERO blue water!)
    const mbJd = poolJade.get(1200);
    for (const sx of [-1, 1]) {
      const xA = sx < 0 ? -29.5 : 10.5;
      const xB = sx < 0 ? -10.5 : 29.5;
      const cx = (xA + xB) * 0.5;
      const w = xB - xA;
      addSolidPrism(mbBs, xA - 0.35, xB + 0.35, 0.64, 0.94, 13.0, 15.6, colBasalt, { groundY: 0.64 });
      addSolidPrism(mbJd, xA, xB, 0.65, 0.84, 13.35, 15.25, colJade, { groundY: 0.64 });
      // Stepped floating travertine stepping blocks inside basin
      for (let i = -2; i <= 2; i++) {
        poolStone.get(200).addBox(cx + i * (w * 0.18), 0.87, 14.3, 1.4, 0.08, 1.1, colLightStone, { groundY: 0.64 });
      }
      mbTc.addBox(cx, 0.90, 13.38, w - 0.4, 0.03, 0.04, colAmber, { groundY: 0.64, aoStrength: 0.03 });
    }

    // Side & rear sculptural monumental staircases onto the 0.64m podium
    for (const sx of [-1, 1]) {
      for (let s = 0; s < 3; s++) {
        addSolidPrism(poolStone.get(200), sx < 0 ? -35.8 + s * 0.7 : 33.6 + (2 - s) * 0.7, sx < 0 ? -35.1 + s * 0.7 : 34.3 + (2 - s) * 0.7, 0.16, 0.32 + s * 0.16, -4.0, 4.0, colWarmStone, { groundY: 0.16 });
      }
    }
    for (let s = 0; s < 3; s++) {
      addSolidPrism(poolStone.get(200), -7.0, 7.0, 0.16, 0.32 + s * 0.16, -22.2 + s * 0.7, -21.5 + s * 0.7, colWarmStone, { groundY: 0.16 });
    }

    // Sculptural stepped amphitheater seating terrace along far west & east plaza flanks
    for (let t = 0; t < 4; t++) {
      const yT = 0.64 + t * 0.42;
      const xIn = 31.2 - t * 0.65;
      addSolidPrism(poolStone.get(240), -xIn - 1.2, -xIn, 0.64, yT + 0.42, 7.5, 14.5, t % 2 === 0 ? colConcrete : colWarmStone, { groundY: 0.64 });
      addSolidPrism(poolStone.get(240), xIn, xIn + 1.2, 0.64, yT + 0.42, 7.5, 14.5, t % 2 === 0 ? colConcrete : colWarmStone, { groundY: 0.64 });
    }

    // Accessible side switchback ramp connecting 0.16m banqueta to 0.64m terrace
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolStone,
        16,
        4,
        (u, v) => {
          const x = sx * (18.5 - u * 8.0);
          const z = 15.8 + v * 1.6;
          return [x, 0.16 + u * 0.48, z];
        },
        colLightStone,
        { groundY: 0.16, uvScaleU: 4, uvScaleV: 1 }
      );
      mbBr.addTube(
        [[sx * 18.5, 1.08, 17.35], [sx * 10.5, 1.56, 17.35]],
        0.028,
        8,
        colBronze,
        { groundY: 0.16 }
      );
      for (let p = 0; p <= 4; p++) {
        const t = p / 4;
        mbBr.addCylinder(sx * (18.5 - t * 8.0), 0.16 + t * 0.48, 17.35, 0.024, 0.024, 0.92, 8, colBasaltDark, { groundY: 0.16 });
      }
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main
  //    TRUE OPEN walkable +Z portal at localX = 0.0, localZ = +12.50 m
  //    Clear opening: X in [-2.85, +2.85] (5.70 m >= 2.8 m) x Y in [0.64, 5.24] (4.60 m >= 3.4 m)
  //    Hollow walkable foyer vestibule: X in [-9.2, +9.2], Z in [+5.00, +12.50] (7.50 m deep >= 4.8 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matLimestone, "palcco_entry_stone");
    const poolBasalt = createPrimPool(grp, matBasalt, "palcco_entry_basalt");
    const poolCopper = createPrimPool(grp, matCopperWood, "palcco_entry_copper");
    const poolBronze = createPrimPool(grp, matBronze, "palcco_entry_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "palcco_entry_open_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "palcco_entry_glow");

    const fz = 12.50;
    const mbSt = poolStone.get(6000);
    const mbBs = poolBasalt.get(4000);
    const mbCp = poolCopper.get(4000);
    const mbBr = poolBronze.get(5000);
    const mbGl = poolGlass.get(2000);
    const mbOl = poolGlow.get(4000);

    // Threshold granite apron flush with Y = 0.64 m
    addSolidPrism(mbBs, -4.6, 4.6, 0.635, 0.648, fz - 0.5, fz + 1.4, colBasaltDark, { groundY: 0.64 });

    // Sculpted flanking portal jambs & monumental fluted stone piers (clear span = 5.70 m!)
    for (const sx of [-1, 1]) {
      addSolidPrism(mbSt, sx < 0 ? -3.85 : 2.90, sx < 0 ? -2.90 : 3.85, 0.64, 5.45, fz - 0.55, fz + 0.65, colLightStone, { groundY: 0.64 });
      mbSt.addCylinder(sx * 3.45, 0.64, fz + 0.90, 0.44, 0.40, 4.95, 24, colConcrete, {
        flutes: 14,
        fluteDepth: 0.08,
        rings: 4,
        groundY: 0.64,
      });
      mbBr.addRing(sx * 3.45, 0.64, fz + 0.90, 0.40, 0.50, 0.24, 20, colBronze, { groundY: 0.64 });
      // Swung-open bronze & warm glass pivot doors parked parallel to vestibule jambs (X = ±2.76, Z = 10.6..12.5)
      mbGl.addBox(sx * 2.76, 2.86, fz - 0.95, 0.06, 4.35, 1.72, colAmber, { groundY: 0.64 });
      mbBr.addBox(sx * 2.76, 2.86, fz - 1.82, 0.08, 4.40, 0.09, colBronze, { groundY: 0.64 });
      mbBr.addCylinder(sx * 2.66, 1.55, fz - 1.55, 0.022, 0.022, 1.65, 10, colCopper, { groundY: 1.4 });
    }

    // Sweeping cantilevered steel & parota marquee canopy STRICTLY ABOVE Y = 5.30 m!
    addSolidPrism(mbBs, -7.8, 7.8, 5.30, 5.88, fz - 0.4, fz + 3.4, colBasaltDark, { groundY: 5.2 });
    addSolidPrism(mbCp, -8.1, 8.1, 5.86, 6.08, fz - 0.5, fz + 3.6, colCopper, { groundY: 5.8 });
    // Sculpted acoustic parota baffle slats under canopy soffit
    for (let s = -16; s <= 16; s++) {
      mbCp.addBox(s * 0.45, 5.27, fz + 1.50, 0.14, 0.06, 3.25, colParota, { groundY: 5.2 });
    }
    // Warm OLED PALCCO fascia strip on canopy brow
    mbOl.addBox(0.0, 5.62, fz + 3.44, 10.4, 0.20, 0.04, colAmber, { groundY: 5.4, aoStrength: 0.02 });
    mbOl.addBox(0.0, 5.24, fz + 2.85, 12.6, 0.03, 0.08, colOrange, { groundY: 5.2, aoStrength: 0.02 });

    // Hollow Walkable Grand Atrium Foyer Vestibule (X: -9.2..+9.2, Z: +5.00..+12.50, 7.50m deep!)
    addParametricPatch(
      poolStone,
      28,
      16,
      (u, v) => [-9.2 + u * 18.4, 0.646, 12.5 - v * 7.5],
      (u, v) => ((Math.floor(u * 14) + Math.floor(v * 6)) % 2 === 0 ? colLightStone : colWarmStone),
      { groundY: 0.64, uvScaleU: 9.2, uvScaleV: 3.75 }
    );
    // Warm-amber brass guiding inlay leading straight into foyer
    mbOl.addBox(0, 0.650, 8.75, 0.12, 0.010, 7.1, colAmber, { groundY: 0.64, aoStrength: 0.03 });
    // Wave-ribbed acoustic wood foyer ceiling at Y = 6.6..7.0 m
    addParametricPatch(
      poolCopper,
      36,
      12,
      (u, v) => [-9.2 + u * 18.4, 6.72 + 0.22 * Math.sin(u * Math.PI * 10), 5.0 + v * 7.5],
      colParota,
      { groundY: 6.4, uvScaleU: 9, uvScaleV: 3.8 }
    );

    // Side & rear vestibule enclosure walls (keeping front +Z portal open!)
    addSolidPrism(mbSt, -9.25, -8.95, 0.64, 6.85, 5.0, 12.5, colConcrete, { groundY: 0.64 });
    addSolidPrism(mbSt, 8.95, 9.25, 0.64, 6.85, 5.0, 12.5, colConcrete, { groundY: 0.64 });
    addSolidPrism(mbBs, -9.25, 9.25, 0.64, 6.85, 4.82, 5.12, colBasalt, { groundY: 0.64 });

    // Sculptural curved reception/ticketing counter on west flank (X = -5.6), leaving central 7.0m clear!
    mbCp.addCylinder(-5.8, 0.64, 8.5, 1.35, 1.35, 1.06, 20, colParota, { flutes: 14, fluteDepth: 0.06, groundY: 0.64 });
    mbSt.addCylinder(-5.8, 1.70, 8.5, 1.48, 1.48, 0.09, 20, colLightStone, { groundY: 1.6 });

    // Lounge bench islands on east flank (X = +5.8)
    mbCp.addBox(5.8, 0.88, 8.5, 1.35, 0.46, 3.60, colTerra, { groundY: 0.64 });
    mbBs.addBox(5.8, 0.72, 8.5, 1.15, 0.16, 3.30, colBasaltDark, { groundY: 0.64 });

    // Rear theater hall twin bronze-framed acoustic entrance portals (Z = +5.25)
    for (const ex of [-2.4, 2.4]) {
      mbBr.addBox(ex, 2.45, 5.20, 2.35, 3.60, 0.16, colBronze, { groundY: 0.64 });
      mbCp.addBox(ex, 2.35, 5.30, 1.85, 3.35, 0.06, colParota, { groundY: 0.64 });
    }
    mbOl.addBox(0, 4.55, 5.24, 9.2, 0.10, 0.06, colAmber, { groundY: 4.4, aoStrength: 0.02 });

    // Twin dramatic concentric warm OLED halo chandeliers suspended inside grand atrium vestibule
    for (const cz of [7.2, 10.3]) {
      mbBr.addCylinder(0, 5.35, cz, 0.032, 0.032, 1.45, 8, colBronze, { groundY: 5.2 });
      mbOl.addRing(0, 5.22, cz, 1.35, 1.50, 0.09, 28, colAmber, { groundY: 5.0, aoStrength: 0.02 });
      mbOl.addRing(0, 4.96, cz, 0.72, 0.84, 0.07, 24, colOrange, { groundY: 4.8, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Primary_Architectural_Volume
  //    Monumental PALCCO stepped podium, sweeping cantilevered hall prism,
  //    west/east exhibition wings & soaring Teatro Jose Pablo Moncayo fly-tower
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matLimestone, "palcco_primary_concrete");
    const poolBasalt = createPrimPool(grp, matBasalt, "palcco_primary_basalt");
    const poolCopper = createPrimPool(grp, matCopperWood, "palcco_primary_copper");

    // Helper: split front +Z facade around entrance_main opening (X in [-2.9, +2.9], Y in [0.64, 5.28])
    const isMainPortal = (x, y) => Math.abs(x) <= 2.95 && y <= 5.28;

    // A. Ground-Level Congress Podium Walls (X in [-30.0, +30.0], Z in [-19.2, +12.5], Y = 0.64..10.20)
    // +Z Street-Front Wall (sculpted acoustic vertical ribbing, cleanly holed around entrance_main!)
    addParametricPatch(
      poolWall,
      120,
      24,
      (u, v) => {
        const x = -30.0 + u * 60.0;
        const y = 0.64 + v * 9.56;
        const relief = 0.055 * Math.sin(u * Math.PI * 40);
        return [x, y, 12.5 + relief];
      },
      (u, v) => {
        const y = 0.64 + v * 9.56;
        if (y < 1.85) return colBasalt;
        return Math.floor(u * 20) % 2 === 0 ? colConcrete : colLightStone;
      },
      {
        groundY: 0.64,
        uvScaleU: 30,
        uvScaleV: 4.8,
        skipCell: (uMid, vMid) => isMainPortal(-30.0 + uMid * 60.0, 0.64 + vMid * 9.56),
      }
    );

    // -Z Rear Podium Wall (Z = -19.2)
    addParametricPatch(
      poolWall,
      100,
      20,
      (u, v) => {
        const x = 30.0 - u * 60.0;
        const y = 0.64 + v * 9.56;
        return [x, y, -19.2 - 0.05 * Math.abs(Math.sin(u * Math.PI * 30))];
      },
      (u, v) => (0.64 + v * 9.56 < 1.85 ? colBasalt : colWarmStone),
      { groundY: 0.64, uvScaleU: 30, uvScaleV: 4.8 }
    );

    // -X & +X Podium Side Walls (X = -30.0, +30.0)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolWall,
        64,
        20,
        (u, v) => {
          const z = sx > 0 ? 12.5 - u * 31.7 : -19.2 + u * 31.7;
          const y = 0.64 + v * 9.56;
          return [sx * (30.0 + 0.04 * Math.sin(u * Math.PI * 24)), y, z];
        },
        (u, v) => (0.64 + v * 9.56 < 1.85 ? colBasalt : colConcrete),
        { groundY: 0.64, uvScaleU: 16, uvScaleV: 4.8 }
      );
    }

    // Solid side wings leaving the hollow central vestibule (X: -9.2..+9.2, Z: +5.0..+12.5) totally OPEN!
    const mbW = poolWall.get(2000);
    const mbB = poolBasalt.get(2000);
    const mbC = poolCopper.get(1500);
    addSolidPrism(mbW, -30.0, -9.25, 0.64, 10.2, -19.2, 12.45, colConcrete, { groundY: 0.64 });
    addSolidPrism(mbW, 9.25, 30.0, 0.64, 10.2, -19.2, 12.45, colConcrete, { groundY: 0.64 });
    addSolidPrism(mbW, -9.25, 9.25, 0.64, 10.2, -19.2, 4.85, colConcrete, { groundY: 0.64 });
    addSolidPrism(mbW, -9.25, 9.25, 6.95, 10.2, 4.85, 12.45, colWarmStone, { groundY: 6.9 });

    // B. Iconic Sweeping Cantilevered Second-Level Hall Prism
    //    Wider than podium (X: -33.2..+33.2) and projecting forward to Z = +14.9 over entry plaza!
    addSolidPrism(mbB, -33.2, 33.2, 10.2, 16.2, -18.5, 14.9, colBasalt, { groundY: 10.2 });
    // Sculpted limestone acoustic outer cladding bands along +Z, -Z, ±X cantilevered shell
    addParametricPatch(
      poolWall,
      132,
      16,
      (u, v) => {
        const x = -33.2 + u * 66.4;
        const y = 10.2 + v * 6.0;
        const wave = 0.36 * Math.sin(u * Math.PI * 5.0) * Math.sin(v * Math.PI);
        return [x, y, 14.92 + wave];
      },
      (u, v) => (v < 0.14 || v > 0.86 ? colLightStone : colConcrete),
      { groundY: 10.2, uvScaleU: 33, uvScaleV: 3.0 }
    );
    addParametricPatch(
      poolWall,
      120,
      14,
      (u, v) => {
        const x = 33.2 - u * 66.4;
        const y = 10.2 + v * 6.0;
        const wave = 0.25 * Math.sin(u * Math.PI * 4.0) * Math.sin(v * Math.PI);
        return [x, y, -18.52 - wave];
      },
      colWarmStone,
      { groundY: 10.2, uvScaleU: 33, uvScaleV: 3.0 }
    );
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolWall,
        66,
        14,
        (u, v) => {
          const z = sx > 0 ? 14.9 - u * 33.4 : -18.5 + u * 33.4;
          const y = 10.2 + v * 6.0;
          return [sx * (33.22 + 0.22 * Math.sin(u * Math.PI * 3.0)), y, z];
        },
        colConcrete,
        { groundY: 10.2, uvScaleU: 16.5, uvScaleV: 3.0 }
      );
    }

    // C. Rear Cultural Tower & Soaring Teatro Jose Pablo Moncayo Fly-Tower (Y = 16.2..23.2 m)
    addSolidPrism(mbB, -14.2, 14.2, 16.2, 23.0, -16.2, -1.8, colBasalt, { groundY: 16.2 });
    // Sculptural stepped acoustic vertical panels wrapping fly-tower
    for (let i = -5; i <= 5; i++) {
      const px = i * 2.4;
      addSolidPrism(mbW, px - 0.9, px + 0.9, 16.4, 22.8, -1.85, -1.42, i % 2 === 0 ? colConcrete : colLightStone, { groundY: 16.2 });
      addSolidPrism(mbW, px - 0.9, px + 0.9, 16.4, 22.8, -16.58, -16.15, i % 2 === 0 ? colWarmStone : colConcrete, { groundY: 16.2 });
    }
    for (let k = -2; k <= 2; k++) {
      const pz = -9.0 + k * 2.6;
      addSolidPrism(mbC, -14.55, -14.15, 16.5, 22.6, pz - 0.9, pz + 0.9, k % 2 === 0 ? colCopper : colBasaltDark, { groundY: 16.2 });
      addSolidPrism(mbC, 14.15, 14.55, 16.5, 22.6, pz - 0.9, pz + 0.9, k % 2 === 0 ? colCopper : colBasaltDark, { groundY: 16.2 });
    }

    // D. Flanking Studio / Museum Exhibition Wings + Rear Service Core Buttresses
    for (const sx of [-1, 1]) {
      const xIn = sx < 0 ? -31.8 : 20.0;
      const xOut = sx < 0 ? -20.0 : 31.8;
      addSolidPrism(mbW, xIn, xOut, 16.2, 18.8, -15.5, -2.5, colWarmStone, { groundY: 16.2 });
      // Stepped architectural fin buttress along rear -Z service yard
      addSolidPrism(mbB, sx * 22.5 - 1.2, sx * 22.5 + 1.2, 0.64, 16.2, -20.1, -18.8, colBasaltDark, { groundY: 0.64 });
      // Cantilevered copper accent soffit underside panels
      addSolidPrism(mbC, sx < 0 ? -33.0 : 12.0, sx < 0 ? -12.0 : 33.0, 10.12, 10.24, 12.4, 14.7, colCopper, { groundY: 10.0 });
    }
    addSolidPrism(mbC, -12.0, 12.0, 10.12, 10.24, 12.4, 14.7, colParota, { groundY: 10.0 });

    // Rear loading dock roll-up doors (-Z = -19.2)
    for (const dx of [-14.0, -7.0, 7.0, 14.0]) {
      addSolidPrism(mbB, dx - 2.1, dx + 2.1, 0.64, 4.4, -19.45, -19.15, colBasaltDark, { groundY: 0.64 });
      addSolidPrism(mbC, dx - 2.25, dx + 2.25, 4.4, 4.72, -19.95, -19.15, colCopper, { groundY: 4.3 });
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade
  //    Monumental vertical brise-soleil fin colonnade, side gallery arcades,
  //    diagonal cantilever steel trusses & acoustic rib fins (clear of entrance_main!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matLimestone, "palcco_colonnade_stone");
    const poolCopper = createPrimPool(grp, matCopperWood, "palcco_brise_soleil_fins");
    const poolBronze = createPrimPool(grp, matBronze, "palcco_diagrid_trusses");
    const poolBasalt = createPrimPool(grp, matBasalt, "palcco_colonnade_piers");

    const mbSt = poolStone.get(12000);
    const mbCp = poolCopper.get(14000);
    const mbBr = poolBronze.get(8000);
    const mbBs = poolBasalt.get(6000);

    // Monumental Ground-Floor +Z Fluted Colonnade flanking entrance_main (strictly |X| >= 4.8!)
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const cx = sx * (5.8 + i * 4.4);
        mbSt.addCylinder(cx, 0.64, 13.75, 0.42, 0.36, 9.54, 22, colLightStone, {
          flutes: 14,
          fluteDepth: 0.08,
          rings: 4,
          groundY: 0.64,
        });
        mbBs.addRing(cx, 0.64, 13.75, 0.38, 0.56, 0.34, 20, colBasalt, { groundY: 0.64 });
        mbBr.addRing(cx, 9.90, 13.75, 0.34, 0.48, 0.28, 20, colBronze, { groundY: 9.8 });
      }
      // Sculptural diagonal steel V-struts supporting the cantilevered upper prism corner!
      const px0 = sx * 27.6;
      mbBr.addTube([[px0, 0.90, 13.2], [sx * 31.8, 10.2, 14.3]], 0.22, 12, colBronze, { groundY: 0.64 });
      mbBr.addTube([[sx * 32.0, 0.90, 13.2], [px0, 10.2, 14.3]], 0.22, 12, colBronze, { groundY: 0.64 });
      mbBr.addTube([[px0, 0.90, -17.8], [sx * 31.8, 10.2, -18.0]], 0.22, 12, colBronze, { groundY: 0.64 });
    }

    // Sweeping Vertical Copper/Parota Brise-Soleil Louver Curtain on Upper Cantilever (+Z, -Z, ±X)
    for (let x = -32.4; x <= 32.4; x += 0.90) {
      const wave = 0.36 * Math.sin(((x + 33.2) / 66.4) * Math.PI * 5.0);
      const depthMod = 0.42 + 0.16 * Math.cos(x * 0.22);
      mbCp.addBox(x, 13.2, 15.22 + wave, 0.12, 5.52, depthMod, Math.abs(x) < 10 ? colCopper : colParota, { groundY: 10.2 });
      if (Math.abs(x) > 4.0) {
        mbCp.addBox(x, 13.2, -18.78, 0.12, 5.45, 0.36, colCopper, { groundY: 10.2 });
      }
    }
    for (const sx of [-1, 1]) {
      for (let z = -17.6; z <= 14.0; z += 1.05) {
        mbCp.addBox(sx * 33.48, 13.2, z, 0.42, 5.48, 0.12, colCopper, { groundY: 10.2 });
      }
    }

    // Lower-Level Modernist Arched Gallery Loggias on East & West Plazas (Guadalajara colonnade nod!)
    for (const sx of [-1, 1]) {
      mbSt.addArcadeRow(sx * 30.8, 0.64, -3.5, 5, 4.4, 7.6, 0.85, 0.68, colConcrete, {
        yaw: sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        segs: 12,
        keystone: false,
        groundY: 0.64,
      });
    }

    // Ground-floor +Z vertical limestone sun-breaker fins between colonnade bays (clear of entrance!)
    for (let x = -28.8; x <= 28.8; x += 1.2) {
      if (Math.abs(x) < 4.5) continue;
      mbSt.addBox(x, 5.5, 12.88, 0.16, 8.9, 0.52, colWarmStone, { groundY: 0.64 });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames
  //    Warm-amber / bronze architectural curtain walls on ALL 4 elevations,
  //    split strictly around open entrance_main portal (|X|<=2.95, Y<=5.28)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "palcco_curtain_glass");
    const poolFrame = createPrimPool(grp, matBronze, "palcco_curtain_mullions");
    const poolGlow = createPrimPool(grp, matWarmOled, "palcco_interior_window_glow");

    const mbGl = poolGlass.get(8000);
    const mbFr = poolFrame.get(16000);
    const mbOl = poolGlow.get(4000);

    // +Z Ground Atrium Double-Height Curtain Wall (X in [-28, -3.4] and [+3.4, +28] + upper transom above Y=5.32!)
    for (const [xA, xB] of [[-28.0, -3.5], [3.5, 28.0]]) {
      const w = xB - xA;
      const cx = (xA + xB) * 0.5;
      mbGl.addBox(cx, 5.42, 12.62, w, 9.10, 0.10, colAmber, { groundY: 0.64 });
      const nMul = Math.round(w / 2.2);
      for (let i = 0; i <= nMul; i++) {
        mbFr.addBox(xA + (i * w) / nMul, 5.42, 12.70, 0.12, 9.18, 0.24, colBasaltDark, { groundY: 0.64 });
      }
      for (const ty of [3.2, 6.2, 9.2]) {
        mbFr.addBox(cx, ty, 12.72, w + 0.12, 0.16, 0.26, colBronze, { groundY: ty });
      }
    }
    // Glazed atrium transom bay STRICTLY above entrance_main lintel (Y = 6.08..9.95)
    mbGl.addBox(0, 8.0, 12.62, 6.9, 3.85, 0.10, colAmber, { groundY: 6.0 });
    for (const tx of [-2.3, 0, 2.3]) {
      mbFr.addBox(tx, 8.0, 12.70, 0.12, 3.9, 0.22, colBasaltDark, { groundY: 6.0 });
    }
    mbFr.addBox(0, 9.88, 12.72, 7.0, 0.18, 0.26, colBronze, { groundY: 9.8 });

    // Subtle interior amber gallery light glow strips behind atrium glazing
    for (const gx of [-19.0, -11.0, 11.0, 19.0]) {
      mbOl.addBox(gx, 4.6, 12.54, 4.2, 0.18, 0.04, colAmber, { groundY: 4.5, aoStrength: 0.02 });
      mbOl.addBox(gx, 7.8, 12.54, 4.2, 0.14, 0.04, colOrange, { groundY: 7.7, aoStrength: 0.02 });
    }

    // Upper Cantilever Ribbon Windows on +Z, -Z, -X, +X (Y = 11.2..15.1)
    for (const [xA, xB] of [[-29.5, -16.5], [-12.5, 12.5], [16.5, 29.5]]) {
      const cx = (xA + xB) * 0.5;
      const w = xB - xA;
      mbGl.addBox(cx, 13.15, 15.00, w, 3.70, 0.10, colAmber, { groundY: 11.2 });
      mbGl.addBox(cx, 13.15, -18.56, w, 3.70, 0.10, colAmber, { groundY: 11.2 });
      mbFr.addBox(cx, 11.28, 15.06, w + 0.16, 0.18, 0.24, colBronze, { groundY: 11.2 });
      mbFr.addBox(cx, 15.02, 15.06, w + 0.16, 0.18, 0.24, colBronze, { groundY: 15.0 });
      mbFr.addBox(cx, 11.28, -18.62, w + 0.16, 0.18, 0.24, colBronze, { groundY: 11.2 });
      mbFr.addBox(cx, 15.02, -18.62, w + 0.16, 0.18, 0.24, colBronze, { groundY: 15.0 });
      const nM = Math.max(4, Math.round(w / 2.8));
      for (let i = 0; i <= nM; i++) {
        const mx = xA + (i * w) / nM;
        mbFr.addBox(mx, 13.15, 15.06, 0.11, 3.86, 0.22, colBasaltDark, { groundY: 11.2 });
        mbFr.addBox(mx, 13.15, -18.62, 0.11, 3.86, 0.22, colBasaltDark, { groundY: 11.2 });
      }
    }

    // Side wing curtain walls (-X = -30.05, +X = +30.05) + upper cantilever side glazing
    for (const sx of [-1, 1]) {
      for (const gz of [-14.0, -7.0, 0.0, 7.0]) {
        mbGl.addBox(sx * 30.06, 4.6, gz, 0.10, 6.2, 4.4, colAmber, { groundY: 1.5 });
        mbFr.addBox(sx * 30.14, 4.6, gz, 0.20, 6.35, 0.14, colBronze, { groundY: 1.5 });
        mbFr.addBox(sx * 30.14, 4.6, gz - 2.2, 0.20, 6.35, 0.14, colBasaltDark, { groundY: 1.5 });
        mbFr.addBox(sx * 30.14, 4.6, gz + 2.2, 0.20, 6.35, 0.14, colBasaltDark, { groundY: 1.5 });
      }
      mbGl.addBox(sx * 33.28, 13.15, -1.8, 0.10, 3.65, 25.0, colAmber, { groundY: 11.2 });
      for (let gz = -14.0; gz <= 10.4; gz += 3.05) {
        mbFr.addBox(sx * 33.36, 13.15, gz, 0.22, 3.78, 0.12, colBasaltDark, { groundY: 11.2 });
      }
    }

    // High clerical observation slot windows on Teatro fly-tower
    for (const sx of [-1, 1]) {
      mbGl.addBox(sx * 7.2, 20.6, -1.40, 6.4, 1.35, 0.10, colAmber, { groundY: 19.8 });
      mbFr.addBox(sx * 7.2, 20.6, -1.32, 6.6, 1.52, 0.16, colBronze, { groundY: 19.8 });
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim
  //    Stepped architectural cornices, bronze drip moldings, shadow gaps &
  //    signature PALCCO warm-amber night-ready emissive accent strips
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolStone = createPrimPool(grp, matLimestone, "palcco_cornice_stone");
    const poolBronze = createPrimPool(grp, matBronze, "palcco_cornice_bronze");
    const poolCopper = createPrimPool(grp, matCopperWood, "palcco_cornice_copper");
    const poolGlow = createPrimPool(grp, matWarmOled, "palcco_accent_strips");

    const mbSt = poolStone.get(6000);
    const mbBr = poolBronze.get(5000);
    const mbCp = poolCopper.get(4000);
    const mbOl = poolGlow.get(4000);

    // Podium continuous perimeter cornice (at Y = 9.75 m, wrapping 60.2 x 31.9 m)
    mbSt.addCorniceProfile(0, 9.72, -3.35, 0, 0.56, null, colLightStone, {
      wrapRect: [60.2, 31.9],
      height: 0.48,
      groundY: 9.5,
    });

    // Upper Cantilever crown cornice & bronze parapet coping (Y = 15.85..16.95 m)
    mbSt.addCorniceProfile(0, 15.82, -1.80, 0, 0.72, null, colConcrete, {
      wrapRect: [66.6, 33.6],
      height: 0.58,
      groundY: 15.6,
    });
    mbBr.addCorniceProfile(0, 16.38, -1.80, 0, 0.34, null, colBronze, {
      wrapRect: [66.8, 33.8],
      height: 0.28,
      groundY: 16.2,
    });

    // Raised parapet walls enclosing main roof deck (Y = 16.2..17.25 m)
    addSolidPrism(mbSt, -33.1, 33.1, 16.2, 17.22, 14.55, 14.88, colConcrete, { groundY: 16.2 });
    addSolidPrism(mbSt, -33.1, 33.1, 16.2, 17.22, -18.48, -18.15, colConcrete, { groundY: 16.2 });
    addSolidPrism(mbSt, -33.1, -32.75, 16.2, 17.22, -18.15, 14.55, colConcrete, { groundY: 16.2 });
    addSolidPrism(mbSt, 32.75, 33.1, 16.2, 17.22, -18.15, 14.55, colConcrete, { groundY: 16.2 });

    // Fly-Tower crown cornice & warm copper cap band (Y = 22.7..23.55 m)
    mbCp.addCorniceProfile(0, 22.65, -9.0, 0, 0.58, null, colCopper, {
      wrapRect: [28.6, 14.6],
      height: 0.52,
      groundY: 22.5,
    });
    mbBr.addCorniceProfile(0, 23.16, -9.0, 0, 0.28, null, colBasaltDark, {
      wrapRect: [28.9, 14.9],
      height: 0.26,
      groundY: 23.0,
    });

    // Side Studio Wing copings
    for (const sx of [-1, 1]) {
      mbBr.addCorniceProfile(sx * 25.9, 18.68, -9.0, 0, 0.30, null, colBronze, {
        wrapRect: [12.0, 13.2],
        height: 0.24,
        groundY: 18.5,
      });
    }

    // Continuous Warm-Amber Night-Ready Emissive Accent Cove Strips (ZERO blue!)
    // Underside of sweeping +Z cantilever
    mbOl.addBox(0, 10.16, 14.78, 65.2, 0.08, 0.14, colAmber, { groundY: 10.0, aoStrength: 0.02 });
    // Crown shadow-gap strip on cantilever (+Z, -Z, ±X)
    mbOl.addBox(0, 15.72, 15.26, 65.4, 0.10, 0.06, colOrange, { groundY: 15.5, aoStrength: 0.02 });
    mbOl.addBox(0, 15.72, -18.82, 65.4, 0.10, 0.06, colAmber, { groundY: 15.5, aoStrength: 0.02 });
    for (const sx of [-1, 1]) {
      mbOl.addBox(sx * 33.54, 15.72, -1.8, 0.06, 0.10, 32.8, colAmber, { groundY: 15.5, aoStrength: 0.02 });
    }
    // Fly-tower warm amber crown reveal
    mbOl.addBox(0, 22.58, -1.36, 28.0, 0.14, 0.06, colOrange, { groundY: 22.4, aoStrength: 0.02 });
    mbOl.addBox(0, 22.58, -16.64, 28.0, 0.14, 0.06, colAmber, { groundY: 22.4, aoStrength: 0.02 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail
  //    Green-roof terraces (#2D6A4F), sculptural ribbed atrium skylight dome/vault,
  //    rigging penthouse reaching Y = 24.0 m, Zero-Blue solar PV arrays, HVAC & tinacos
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolDeck = createPrimPool(grp, matBasalt, "palcco_azotea_deck");
    const poolStone = createPrimPool(grp, matLimestone, "palcco_azotea_concrete");
    const poolGreen = createPrimPool(grp, matBotanical, "palcco_green_roof_terraces");
    const poolBronze = createPrimPool(grp, matBronze, "palcco_roof_mech_steel");
    const poolCopper = createPrimPool(grp, matCopperWood, "palcco_roof_solar_copper");
    const poolGlass = createPrimPool(grp, matWarmGlass, "palcco_skylight_glazing");
    const poolGlow = createPrimPool(grp, matWarmOled, "palcco_cupola_lantern");

    // Elastomeric sloped azotea deck at Y = 16.2..16.32 m
    addParametricPatch(
      poolDeck,
      36,
      24,
      (u, v) => [-32.6 + u * 65.2, 16.24 + 0.08 * Math.hypot(u - 0.5, v - 0.5), -18.0 + v * 32.4],
      (u, v) => ((Math.floor(u * 12) + Math.floor(v * 8)) % 2 === 0 ? colBasalt : colWarmStone),
      { groundY: 16.2, uvScaleU: 16, uvScaleV: 8 }
    );

    // Sculptural Barrel-Vaulted Glass & Bronze Atrium Skylight Cupola over main foyer (Z: +1.5..+11.5)
    addParametricPatch(
      poolGlass,
      30,
      14,
      (u, v) => {
        const x = -11.5 + u * 23.0;
        const t = v * Math.PI;
        const z = 6.5 - Math.cos(t) * 4.4;
        const y = 16.28 + Math.sin(t) * 3.1;
        return [x, y, z];
      },
      colAmber,
      { groundY: 16.2, uvScaleU: 10, uvScaleV: 6 }
    );
    const mbBr = poolBronze.get(10000);
    for (let i = -5; i <= 5; i++) {
      const rx = i * 2.2;
      const pts = [];
      for (let k = 0; k <= 14; k++) {
        const t = (k / 14) * Math.PI;
        pts.push([rx, 16.32 + Math.sin(t) * 3.16, 6.5 - Math.cos(t) * 4.48]);
      }
      mbBr.addTube(pts, 0.11, 8, colBronze, { groundY: 16.2 });
    }
    for (const sx of [-1, 1]) {
      poolStone.get(200).addBox(sx * 11.6, 17.55, 6.5, 0.36, 2.55, 8.9, colLightStone, { groundY: 16.2 });
    }
    poolGlow.get(400).addBox(0, 19.35, 6.5, 22.0, 0.12, 0.24, colAmber, { groundY: 19.0, aoStrength: 0.02 });

    // Iconic PALCCO Terraced Green Roofs on flanking zones (Y = 16.30..16.85)
    const mbGr = poolGreen.get(6000);
    const mbSt = poolStone.get(4000);
    for (const sx of [-1, 1]) {
      const bx = sx * 22.5;
      addSolidPrism(mbSt, bx - 8.2, bx + 8.2, 16.26, 16.72, 1.5, 12.0, colLightStone, { groundY: 16.2 });
      addSolidPrism(mbGr, bx - 7.7, bx + 7.7, 16.34, 16.82, 2.0, 11.5, colJade, { groundY: 16.2 });
      // Sculpted low ornamental garden bushes / sedum mounds on roof terrace
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          mbGr.addSphere(bx + ix * 2.7, 17.05, 6.75 + iz * 2.9, 0.95, 0.45, 0.85, 6, 8, (ix + iz) % 2 === 0 ? colFoliage : colJade, {
            groundY: 16.7,
          });
        }
      }
      // Roof garden timber pergola trellis above east/west wings (Y = 18.8..20.5)
      for (let lx = -5.0; lx <= 5.0; lx += 1.6) {
        poolCopper.get(1000).addBox(sx * 25.9 + lx, 20.1, -9.0, 0.14, 0.24, 10.2, colParota, { groundY: 18.8 });
      }
      for (const pz of [-13.5, -4.5]) {
        mbBr.addCylinder(sx * 21.0, 18.8, pz, 0.12, 0.12, 1.25, 10, colBasaltDark, { groundY: 18.8 });
        mbBr.addCylinder(sx * 30.8, 18.8, pz, 0.12, 0.12, 1.25, 10, colBasaltDark, { groundY: 18.8 });
      }
    }

    // Mechanical Fly-Tower Rigging Penthouse & Louvered Crown (exact top Y = 24.00 m!)
    addSolidPrism(mbSt, -7.8, 7.8, 23.0, 23.92, -13.2, -5.2, colWarmStone, { groundY: 23.0 });
    addSolidPrism(mbBr, -8.0, 8.0, 23.86, 24.00, -13.4, -5.0, colBasaltDark, { groundY: 23.8 });
    // Exhaust cowls & lightning beacon mast within ceiling
    for (const vx of [-4.4, 0, 4.4]) {
      mbBr.addRing(vx, 23.0, -4.0, 0.52, 0.72, 0.65, 16, colBasalt, { groundY: 23.0 });
    }

    // Tilted Zero-Blue Warm-Bronze Solar PV Arrays on Fly-Tower & Rear Wing
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolCopper,
        12,
        4,
        (u, v) => [sx * (15.5 + u * 5.0), 18.92 + 0.42 * (1 - v), -14.2 + v * 10.2],
        (u, v) => ((Math.floor(u * 6) + Math.floor(v * 2)) % 2 === 0 ? colBronze : colBasaltDark),
        { groundY: 18.8, uvScaleU: 4, uvScaleV: 6 }
      );
    }

    // Screened HVAC units with fan rings & twin cylindrical service tinacos on main azotea
    for (const hx of [-26.0, -18.5, 18.5, 26.0]) {
      mbBr.addBox(hx, 16.95, -0.5, 2.8, 1.15, 2.2, colLightStone, { groundY: 16.3 });
      mbBr.addRing(hx - 0.65, 17.54, -0.5, 0.30, 0.54, 0.14, 14, colBasaltDark, { groundY: 17.4 });
      mbBr.addRing(hx + 0.65, 17.54, -0.5, 0.30, 0.54, 0.14, 14, colBasaltDark, { groundY: 17.4 });
    }
    for (const tx of [-17.5, 17.5]) {
      mbSt.addBox(tx, 16.65, -16.8, 1.8, 0.65, 1.8, colBasaltDark, { groundY: 16.3 });
      mbSt.addLathe(
        tx,
        16.98,
        -16.8,
        [[0.72, 0], [0.78, 0.55], [0.72, 1.05], [0.78, 1.45], [0.28, 1.90], [0.0, 2.0]],
        18,
        colConcrete,
        { groundY: 16.9 }
      );
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps
  //    Strictly off-asphalt botanical pits (trees), bronze illuminated bollards,
  //    modern avenue streetlamps, benches & PALCCO outdoor bronze sculpture
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matLimestone, "palcco_tree_pits");
    const poolBronze = createPrimPool(grp, matBronze, "palcco_lamps_bollards");
    const poolCopper = createPrimPool(grp, matCopperWood, "palcco_benches_sculpture");
    const poolTrees = createPrimPool(grp, matBotanical, "palcco_trees_canopy");
    const poolGlow = createPrimPool(grp, matWarmOled, "palcco_lamp_globes");

    const mbSt = poolStone.get(4000);
    const mbBr = poolBronze.get(10000);
    const mbCp = poolCopper.get(4000);
    const mbTr = poolTrees.get(20000);
    const mbOl = poolGlow.get(4000);

    // 12 Off-Asphalt Tree Pits along Av. Central raised banqueta (Z = 18.2..19.2) & side plazas
    // Strictly clear of entrance_main central stair axis X in [-8.0, +8.0]!
    const treeCoords = [
      [-35.8, 18.6, 0.16], [-26.5, 18.6, 0.16], [-14.0, 18.6, 0.16],
      [14.0, 18.6, 0.16], [26.5, 18.6, 0.16], [35.8, 18.6, 0.16],
      [-36.2, 6.0, 0.16], [-36.2, -10.5, 0.16], [36.2, 6.0, 0.16], [36.2, -10.5, 0.16],
      [-21.0, -23.4, 0.16], [21.0, -23.4, 0.16],
    ];

    for (let i = 0; i < treeCoords.length; i++) {
      const [tx, tz, baseY] = treeCoords[i];
      mbSt.addRing(tx, baseY, tz, 0.78, 1.15, 0.28, 18, colWarmStone, { groundY: baseY });
      mbBr.addRing(tx, baseY + 0.02, tz, 0.34, 0.77, 0.03, 18, colBasaltDark, { groundY: baseY });
      const canopyCol = i % 3 === 0 ? colGolden : i % 3 === 1 ? colFoliage : colJade;
      mbTr.addTreeCluster(
        tx,
        baseY,
        tz,
        2,
        0.95,
        7.8 + (i % 3) * 0.9,
        colParota,
        canopyCol,
        {
          seed: 1190 + i * 37,
          trunkSegs: 8,
          canopyLatSegs: 7,
          canopyLonSegs: 10,
          groundY: baseY,
        }
      );
    }

    // 10 Modern Dual-Arm Bronze Pedestrian Streetlamps along Av. Central sidewalk curb (Z = 20.6)
    for (const lx of [-33.0, -24.5, -16.5, -9.2, 9.2, 16.5, 24.5, 33.0, -37.2, 37.2]) {
      const lz = Math.abs(lx) > 36 ? 12.0 : 20.65;
      mbBr.addLathe(lx, 0.16, lz, [[0.20, 0], [0.16, 0.32], [0.10, 0.65], [0.075, 5.1]], 14, colBasaltDark, { groundY: 0.16 });
      mbBr.addTube([[lx, 5.12, lz], [lx, 5.45, lz - 0.65], [lx, 5.42, lz - 1.15]], 0.035, 8, colBronze, { groundY: 5.0 });
      mbOl.addCylinder(lx, 5.32, lz - 1.15, 0.24, 0.14, 0.14, 14, colAmber, { groundY: 5.2, aoStrength: 0.03 });
    }

    // 16 Illuminated Architectural Plaza Bollards flanking the grand stairs & basins
    const bollardXs = [-31.0, -23.0, -16.0, -9.0, -6.5, 6.5, 9.0, 16.0, 23.0, 31.0];
    for (const bx of bollardXs) {
      mbBr.addCylinder(bx, 0.16, 17.15, 0.11, 0.10, 0.92, 14, colBasaltDark, { groundY: 0.16 });
      mbOl.addRing(bx, 0.92, 17.15, 0.08, 0.115, 0.10, 14, colAmber, { groundY: 0.9, aoStrength: 0.02 });
      mbBr.addCylinder(bx, 1.02, 17.15, 0.118, 0.118, 0.06, 14, colBronze, { groundY: 1.0 });
    }
    for (const bz of [13.5, 6.0, -6.0, -15.0]) {
      for (const sx of [-1, 1]) {
        mbBr.addCylinder(sx * 34.4, 0.16, bz, 0.10, 0.095, 0.88, 12, colBasaltDark, { groundY: 0.16 });
        mbOl.addRing(sx * 34.4, 0.88, bz, 0.075, 0.108, 0.09, 12, colOrange, { groundY: 0.85, aoStrength: 0.02 });
      }
    }

    // 8 Parota & Basalt Promenade Benches on +Z sidewalk
    for (const bx of [-30.0, -19.5, -11.5, -4.5, 4.5, 11.5, 19.5, 30.0]) {
      const bz = Math.abs(bx) < 8 ? 19.4 : 17.5;
      mbCp.addBox(bx, 0.56, bz, 2.35, 0.10, 0.62, colParota, { groundY: 0.16 });
      mbBr.addBox(bx - 0.95, 0.34, bz, 0.12, 0.36, 0.56, colBasaltDark, { groundY: 0.16 });
      mbBr.addBox(bx + 0.95, 0.34, bz, 0.12, 0.36, 0.56, colBasaltDark, { groundY: 0.16 });
    }

    // Signature Outdoor Bronze Cultural Sculpture on East Forecourt Terrace (X = +20.0, Z = 13.8)
    mbSt.addCylinder(-20.0, 0.64, 14.3, 1.5, 1.35, 0.55, 16, colBasalt, { groundY: 0.64 });
    mbCp.addTube(
      [
        [-20.8, 1.19, 14.3],
        [-20.5, 2.65, 13.9],
        [-19.8, 3.85, 14.3],
        [-19.2, 2.85, 14.7],
        [-19.6, 1.65, 14.2],
      ],
      0.16,
      12,
      colCopper,
      { groundY: 1.1 }
    );
    mbBr.addSphere(-19.9, 2.85, 14.3, 0.42, 0.42, 0.42, 10, 14, colBronze, { groundY: 2.4 });

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Assemble hierarchical glTF scene with exact requiredParts + entrance_main
  const nonRootParts = entry.requiredParts.filter((p) => p !== `${entry.id}_Root`);
  const orderedPartNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

  const orderedChildren = orderedPartNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...orderedPartNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 12.5,
        widthM: 5.7,
        heightM: 4.6,
        hollowDepthM: 7.5,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL119();
