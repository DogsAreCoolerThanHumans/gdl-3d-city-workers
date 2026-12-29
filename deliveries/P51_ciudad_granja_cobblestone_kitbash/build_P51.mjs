#!/usr/bin/env node
/**
 * Wave-9 Tier-S Modular Urban Streetscape Kitbash Pack Builder: P51
 * Ciudad Granja Cobblestone, Stone Planters & Bronze Streetlamps Pack (Zapopan)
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
const SHARD_ID = "P51";
const BUILDER_NAME = "build_P51.mjs";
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.2));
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

function buildP51() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("P51_Ciudad_Granja_Cobblestone_Kitbash");

  // Strictly Zero-Blue Ciudad Granja Heritage-Modern Streetscape PBR Materials
  const matCobblestone = scene.addMaterial("Empedrado_Rio_Ciudad_Granja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matCanteraRecinto = scene.addMaterial("Cantera_Dorada_Y_Recinto_Volcanico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matParotaBrick = scene.addMaterial("Parota_Y_Ladrillo_Artesanal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.58,
    doubleSided: true,
  });
  const matCastBronze = scene.addMaterial("Bronce_Fundido_Faroles_Granja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.28,
  });
  const matBotanical = scene.addMaterial("Agaves_Primaveras_Y_Ficus", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matAmberLantern = scene.addMaterial("Faroles_OLED_Ambar_CeroAzul", {
    baseColorFactor: [1.0, 0.88, 0.55, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.97, 0.58, 0.14],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Palette
  const colCobbleDark = hexToLinear("#4A3D35");
  const colCobbleMid = hexToLinear("#635246");
  const colCobbleWarm = hexToLinear("#7B6554");
  const colRecinto = hexToLinear("#423C38");
  const colCantera = hexToLinear("#D8B78E");
  const colCanteraLight = hexToLinear("#EDE0CD");
  const colCanteraRose = hexToLinear("#CE9E7E");
  const colBrick = hexToLinear("#B65535");
  const colParota = hexToLinear("#704428");
  const colParotaGold = hexToLinear("#98603A");
  const colBronze = hexToLinear("#9C6F41");
  const colBronzeDark = hexToLinear("#3B2D22");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#437D54");
  const colPrimavera = hexToLinear("#F0AC38");
  const colTabachin = hexToLinear("#E65C1E");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // 1:1 Metric Streetscape Showcase Envelope:
  //   X in [-14.0, +14.0] (28.0 m), Z in [-6.8, +6.8] (13.6 m), strict minY = 0.0000 m, ZERO floating parts!
  //   Central Sculpted Ciudad Granja River-Cobblestone Street Lane: Z in [-3.0, +3.0]
  //   North (-Z in [-6.8, -3.0]) & South (+Z in [+3.0, +6.8]) Modular 0.160m Raised Banquetas, ADA Ramps & Cocheras!

  const nodeMap = new Map();

  // =========================================================================
  // 1. banqueta_curb_modules (Sculpted 3D River-Cobblestone Lane + 0.160m Modular Banquetas, ADA Ramps & Cocheras)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_curb_modules");
    const poolCobble = createPrimPool(grp, matCobblestone, "granja_cobblestone_lane");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "granja_banquetas_curbs_ramps");
    const poolTact = createPrimPool(grp, matAmberLantern, "granja_tactile_warning_domes");
    const poolIron = createPrimPool(grp, matCastBronze, "granja_drain_grates");

    // Strict Y = 0.0000..0.0120 m base plinth slab across 28.0 x 13.6 m
    poolCobble.get(64).addBox(0, 0.006, 0, 28.0, 0.012, 13.6, colCobbleDark, { groundY: 0.0 });

    // Central 6.0m Ciudad Granja Sculpted River-Cobblestone Street (X: -14..+14, Z: -3.0..+3.0)
    // Includes central inlaid cantera pedestrian speed-table crossing at X in [-1.8, +1.8]!
    addParametricPatch(
      poolCobble,
      180,
      44,
      (u, v) => {
        const x = -14.0 + u * 28.0;
        const z = 3.0 - v * 6.0;
        if (Math.abs(x) < 1.8) {
          const rampT = clamp((1.8 - Math.abs(x)) / 0.6, 0, 1);
          return [x, 0.018 + 0.075 * rampT, z];
        }
        const gutter = Math.abs(z) > 2.55 ? -0.006 : 0.014 * Math.cos((z / 3.0) * Math.PI * 0.5);
        const pillow = 0.018 * Math.abs(Math.sin(u * Math.PI * 90) * Math.sin(v * Math.PI * 22));
        return [x, Math.max(0.012, 0.016 + gutter + pillow), z];
      },
      (u, v, p) => {
        if (Math.abs(p[0]) < 1.65) {
          return Math.floor(v * 18) % 2 === 0 ? colCanteraLight : colCantera;
        }
        if (Math.abs(p[2]) > 2.55) return colRecinto;
        const h = (Math.floor(u * 90) * 7 + Math.floor(v * 22) * 13) % 3;
        return h === 0 ? colCobbleDark : h === 1 ? colCobbleMid : colCobbleWarm;
      },
      { groundY: 0.0, uvScaleU: 14, uvScaleV: 3 }
    );

    // Modular 0.160m Raised Banquetas on South (+Z: 3.0..6.8) & North (-Z: -6.8..-3.0)
    // Features 4 Corner ADA Wheelchair Ramps (|X| > 11.8, |Z| in 3.0..4.8) & 2 Sloped Cocheras (Z < -3.0, X = ±5.2)!
    const evalBanquetaY = (x, z) => {
      if (Math.abs(x) > 11.8 && Math.abs(z) < 5.0) {
        const tx = clamp((14.0 - Math.abs(x)) / 2.2, 0, 1);
        const tz = clamp((Math.abs(z) - 3.0) / 2.0, 0, 1);
        return 0.018 + 0.142 * Math.min(1, (tx + tz) * 0.65);
      }
      if (Math.abs(x) < 1.7 && Math.abs(z) < 4.4) {
        // Central mid-block crosswalk ADA ramp down to the speed-table crossing!
        const tz = clamp((Math.abs(z) - 3.0) / 1.4, 0, 1);
        return 0.092 + 0.068 * tz;
      }
      if (z < -3.0 && (Math.abs(x - (-5.2)) < 1.85 || Math.abs(x - 5.2) < 1.85) && z > -5.4) {
        const tz = clamp((-3.0 - z) / 2.4, 0, 1);
        return 0.018 + 0.142 * tz;
      }
      const joint = -0.003 * (Math.abs(Math.sin(x * Math.PI)) < 0.08 || Math.abs(Math.sin(z * Math.PI)) < 0.08 ? 1 : 0);
      return 0.160 + joint;
    };

    for (const sz of [1, -1]) {
      addParametricPatch(
        poolStone,
        96,
        18,
        (u, v) => {
          const x = -14.0 + u * 28.0;
          const z = sz > 0 ? 6.8 - v * 3.8 : -3.0 - v * 3.8;
          return [x, evalBanquetaY(x, z), z];
        },
        (u, v, p) => {
          if (p[1] < 0.148) return colCanteraLight;
          const isCurbBand = (sz > 0 && v > 0.86) || (sz < 0 && v < 0.14);
          if (isCurbBand) return colRecinto;
          return (Math.floor(u * 28) + Math.floor(v * 6)) % 2 === 0 ? colCantera : colCanteraLight;
        },
        { groundY: 0.0, uvScaleU: 14, uvScaleV: 1.9 }
      );
    }

    // Beveled 0.160m Curb Skirt & Side End Caps
    const mbCb = poolStone.get(1500);
    mbCb.addBox(0, 0.082, 3.06, 28.0, 0.156, 0.16, colRecinto, { groundY: 0.0 });
    mbCb.addBox(0, 0.082, -3.06, 28.0, 0.156, 0.16, colRecinto, { groundY: 0.0 });
    mbCb.addBox(0, 0.082, 6.74, 28.0, 0.156, 0.14, colCantera, { groundY: 0.0 });
    mbCb.addBox(0, 0.082, -6.74, 28.0, 0.156, 0.14, colCantera, { groundY: 0.0 });

    // 6 ADA Tactile Warning Dome Pads (4 Corners + 2 Central Crosswalk Ramps, 20 sculpted 3D domes each!)
    const mbTc = poolTact.get(6000);
    const rampPads = [
      [-12.9, 3.8, 0.095], [12.9, 3.8, 0.095],
      [-12.9, -3.8, 0.095], [12.9, -3.8, 0.095],
      [0.0, 3.55, 0.125], [0.0, -3.55, 0.125],
    ];
    for (const [px, pz, py] of rampPads) {
      mbTc.addBox(px, py, pz, 1.40, 0.022, 0.72, colAmber, { groundY: 0.0, aoStrength: 0.06 });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          mbTc.addCylinder(px + ix * 0.25, py + 0.011, pz + iz * 0.20, 0.036, 0.024, 0.018, 8, colOrange, {
            groundY: 0.08,
            capBottom: false,
          });
        }
      }
    }

    // Cast-Bronze Cochera Trench Drain Grates & Street Manhole Medallions
    const mbIr = poolIron.get(2500);
    for (const gx of [-5.2, 5.2]) {
      for (let k = -4; k <= 4; k++) {
        mbIr.addBox(gx + k * 0.36, 0.161, -5.45, 0.20, 0.018, 0.30, colBronzeDark, { groundY: 0.15 });
      }
    }
    for (const mx of [-7.5, 7.5]) {
      mbIr.addCylinder(mx, 0.018, 0.0, 0.44, 0.42, 0.022, 20, colBronzeDark, { groundY: 0.0 });
      mbIr.addRing(mx, 0.026, 0.0, 0.20, 0.38, 0.014, 20, colBronze, { groundY: 0.0 });
    }

    nodeMap.set("banqueta_curb_modules", scene.addNode({ name: "banqueta_curb_modules", mesh: grp.index }));
  }

  // =========================================================================
  // 2. street_furniture_group (6 Cast-Bronze Double-Arm & Single-Arm Boulevard Streetlamps, Benches, Totem, Bike Rack)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_furniture_group");
    const poolBronze = createPrimPool(grp, matCastBronze, "granja_bronze_streetlamps_racks");
    const poolWood = createPrimPool(grp, matParotaBrick, "granja_parota_bench_slats");
    const poolGlow = createPrimPool(grp, matAmberLantern, "granja_warm_lantern_globes");

    const mbBz = poolBronze.get(24000);
    const mbWd = poolWood.get(6000);
    const mbOl = poolGlow.get(12000);

    // 6 Hero Cast-Bronze Ciudad Granja Boulevard Streetlamps (4 Double-Arm Heritage + 2 Single-Arm Contemporary)
    const lamps = [
      { x: -10.4, z: 3.65, doubleArm: true },
      { x: -3.2, z: 3.65, doubleArm: false },
      { x: 3.2, z: 3.65, doubleArm: false },
      { x: 10.4, z: 3.65, doubleArm: true },
      { x: -10.4, z: -3.65, doubleArm: true },
      { x: 10.4, z: -3.65, doubleArm: true },
    ];

    for (const lp of lamps) {
      // Sculpted tiered classical cast-bronze base pedestal
      mbBz.addLathe(
        lp.x,
        0.16,
        lp.z,
        [
          [0.28, 0.0], [0.28, 0.16], [0.22, 0.24], [0.24, 0.34],
          [0.16, 0.56], [0.19, 0.64], [0.13, 0.78], [0.12, 0.92],
        ],
        18,
        colBronzeDark,
        { groundY: 0.16 }
      );
      // Fluted tapered bronze column shaft
      mbBz.addCylinder(lp.x, 1.08, lp.z, 0.115, 0.082, 3.15, 20, colBronze, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        groundY: 1.0,
      });
      // Finial crown collar
      mbBz.addLathe(
        lp.x,
        4.23,
        lp.z,
        [[0.09, 0.0], [0.14, 0.10], [0.08, 0.26], [0.11, 0.36], [0.03, 0.54], [0.0, 0.60]],
        16,
        colBronze,
        { groundY: 4.2 }
      );

      const armDirs = lp.doubleArm ? [-1, 1] : [-Math.sign(lp.z)];
      for (const dz of armDirs) {
        // Swan-neck bronze bracket + decorative S-scroll volute
        mbBz.addTube(
          [
            [lp.x, 4.10, lp.z],
            [lp.x, 4.46, lp.z + dz * 0.38],
            [lp.x, 4.54, lp.z + dz * 0.78],
            [lp.x, 4.34, lp.z + dz * 0.98],
          ],
          0.026,
          8,
          colBronze,
          { groundY: 4.0 }
        );
        mbBz.addTube(
          [
            [lp.x, 3.82, lp.z + dz * 0.08],
            [lp.x, 4.05, lp.z + dz * 0.36],
            [lp.x, 4.32, lp.z + dz * 0.52],
          ],
          0.016,
          6,
          colBronzeDark,
          { groundY: 3.8 }
        );
        // Hexagonal cast-bronze lantern hood & warm amber OLED glass globe
        const gz = lp.z + dz * 0.98;
        mbBz.addLathe(
          lp.x,
          4.24,
          gz,
          [[0.24, 0.0], [0.10, 0.14], [0.04, 0.22], [0.0, 0.25]],
          8,
          colBronzeDark,
          { groundY: 4.2 }
        );
        mbOl.addLathe(
          lp.x,
          3.84,
          gz,
          [[0.0, 0.0], [0.12, 0.08], [0.19, 0.26], [0.17, 0.40], [0.0, 0.42]],
          14,
          colAmber,
          { groundY: 3.8, aoStrength: 0.02 }
        );
      }
    }

    // 4 Ergonomic Parota-Wood & Cast-Bronze Promenade Benches
    const benches = [[-5.6, 5.15, Math.PI], [5.6, 5.15, Math.PI], [-9.2, -5.15, 0], [9.2, -5.15, 0]];
    for (const [bx, bz, yaw] of benches) {
      const dir = Math.cos(yaw);
      for (let s = 0; s < 5; s++) {
        const t = s / 4;
        mbWd.addBox(bx, 0.52 + 0.02 * Math.sin(t * Math.PI), bz + dir * (-0.18 + t * 0.38), 1.96, 0.045, 0.075, colParotaGold, {
          groundY: 0.16,
        });
        mbWd.addBox(bx, 0.64 + t * 0.34, bz - dir * (0.22 + t * 0.06), 1.96, 0.065, 0.042, colParota, {
          groundY: 0.16,
        });
      }
      for (const lx of [-0.82, 0.0, 0.82]) {
        mbBz.addTube(
          [
            [bx + lx, 0.16, bz + dir * 0.22],
            [bx + lx, 0.52, bz + dir * 0.18],
            [bx + lx, 0.52, bz - dir * 0.22],
            [bx + lx, 0.98, bz - dir * 0.28],
          ],
          0.028,
          7,
          colBronzeDark,
          { groundY: 0.16 }
        );
        if (lx !== 0) {
          mbBz.addTube(
            [[bx + lx, 0.52, bz + dir * 0.20], [bx + lx, 0.70, bz + dir * 0.16], [bx + lx, 0.70, bz - dir * 0.22]],
            0.022,
            7,
            colBronze,
            { groundY: 0.16 }
          );
        }
      }
    }

    // 4 Low Bronze Pathway Bollard Lamps + 2 Recycling Bins + 1 Wayfinding Totem + 1 5-Loop Bronze Bike Dock
    for (const [px, pz] of [[-2.0, 4.9], [2.0, 4.9], [-2.2, -4.9], [2.2, -4.9]]) {
      mbBz.addCylinder(px, 0.16, pz, 0.10, 0.09, 0.68, 14, colBronzeDark, { groundY: 0.16 });
      mbOl.addCylinder(px, 0.84, pz, 0.092, 0.092, 0.12, 14, colAmber, { groundY: 0.8, aoStrength: 0.02 });
      mbBz.addLathe(px, 0.96, pz, [[0.11, 0], [0.06, 0.06], [0.0, 0.08]], 14, colBronze, { groundY: 0.9 });
    }

    // Heritage Neighborhood Wayfinding Map Totem at (0.0, 0.16, 5.45)
    mbBz.addBox(0.0, 1.32, 5.45, 0.92, 2.32, 0.18, colBronzeDark, { groundY: 0.16 });
    mbOl.addBox(0.0, 1.48, 5.35, 0.74, 1.45, 0.03, colAmber, { groundY: 0.8, aoStrength: 0.03 });

    // 5-Loop Cast-Bronze Bicycle Rack at (-11.6, 0.16, 5.25)
    for (let r = -2; r <= 2; r++) {
      const rx = -11.6 + r * 0.46;
      mbBz.addTube(
        [[rx, 0.16, 4.92], [rx, 0.86, 4.96], [rx, 0.96, 5.25], [rx, 0.86, 5.54], [rx, 0.16, 5.58]],
        0.026,
        8,
        colBronze,
        { groundY: 0.16 }
      );
    }

    nodeMap.set("street_furniture_group", scene.addNode({ name: "street_furniture_group", mesh: grp.index }));
  }

  // =========================================================================
  // 3. vegetation_planters (4 Hero Canopy Trees in Stone Wells + 8 Cantera/Recinto Planters & Urns with Agaves!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("vegetation_planters");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "granja_stone_planters_urns");
    const poolTrees = createPrimPool(grp, matBotanical, "granja_trees_agaves_topiaries");

    const mbSt = poolStone.get(10000);
    const mbFl = poolTrees.get(32000);

    // 4 Hero Ciudad Granja Canopy Trees in Recessed Carved Cantera/Recinto Sidewalk Wells
    const heroTrees = [
      { x: -8.2, z: 4.85, col: colPrimavera, h: 7.8 },
      { x: 8.2, z: 4.85, col: colFoliage, h: 8.4 },
      { x: -12.0, z: -5.10, col: colTabachin, h: 7.6 },
      { x: 12.0, z: -5.10, col: colJade, h: 8.2 },
    ];
    for (let i = 0; i < heroTrees.length; i++) {
      const t = heroTrees[i];
      mbSt.addRing(t.x, 0.16, t.z, 0.68, 1.02, 0.28, 18, colCantera, { groundY: 0.16 });
      mbSt.addRing(t.x, 0.44, t.z, 0.66, 1.06, 0.08, 18, colCanteraLight, { groundY: 0.4 });
      mbFl.addTreeCluster(t.x, 0.18, t.z, 2, 0.72, t.h, colParota, t.col, {
        seed: 5100 + i * 59,
        trunkSegs: 9,
        canopyLatSegs: 9,
        canopyLonSegs: 12,
        groundY: 0.16,
      });
    }

    // 4 Stepped Chiselled Recinto & Cantera Rectangular Street Planters with Sculpted Jalisco Agave Rosettes!
    const troughs = [[-3.6, 5.15], [3.6, 5.15], [-3.2, -5.15], [3.2, -5.15]];
    for (let i = 0; i < troughs.length; i++) {
      const [px, pz] = troughs[i];
      mbSt.addBox(px, 0.42, pz, 1.75, 0.52, 0.95, colRecinto, { groundY: 0.16 });
      mbSt.addCorniceProfile(px, 0.64, pz, 0, 0.12, null, colCantera, {
        wrapRect: [1.76, 0.96],
        height: 0.14,
        groundY: 0.6,
      });
      // Twin Jalisco Green-Jade Agave Rosettes per trough (14 curved tube leaves each!)
      for (const ox of [-0.44, 0.44]) {
        const ax = px + ox;
        for (let lf = 0; lf < 14; lf++) {
          const ang = (TAU * lf) / 14;
          const tier = lf % 2 === 0 ? 1.0 : 0.68;
          mbFl.addTube(
            [
              [ax, 0.68, pz],
              [ax + Math.cos(ang) * 0.24 * tier, 0.94 + (1 - tier) * 0.14, pz + Math.sin(ang) * 0.24 * tier],
              [ax + Math.cos(ang) * 0.44 * tier, 1.12 + (1 - tier) * 0.20, pz + Math.sin(ang) * 0.44 * tier],
            ],
            0.042,
            6,
            lf % 2 === 0 ? colJade : colFoliage,
            { groundY: 0.65 }
          );
        }
      }
    }

    // 4 Lathe-Turned Classical Cantera Urns with Manicured Topiary Spheres
    const urns = [[-1.6, 5.55], [1.6, 5.55], [-1.8, -5.55], [1.8, -5.55]];
    for (const [ux, uz] of urns) {
      mbSt.addLathe(
        ux,
        0.16,
        uz,
        [
          [0.28, 0.0], [0.28, 0.12], [0.18, 0.20], [0.38, 0.46],
          [0.44, 0.66], [0.38, 0.72], [0.34, 0.56],
        ],
        20,
        colCanteraRose,
        { groundY: 0.16 }
      );
      mbFl.addSphere(ux, 0.98, uz, 0.36, 0.38, 0.36, 9, 12, colFoliage, { groundY: 0.7 });
    }

    nodeMap.set("vegetation_planters", scene.addNode({ name: "vegetation_planters", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_accents (Ciudad Granja Cantera Estate Portal, Pilasters, Wrought-Bronze Fencing & Chain Bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_accents");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "granja_estate_pilasters_portal");
    const poolBrick = createPrimPool(grp, matParotaBrick, "granja_artisan_brick_walls");
    const poolBronze = createPrimPool(grp, matCastBronze, "granja_wrought_bronze_fences_chains");

    const mbSt = poolStone.get(12000);
    const mbBr = poolBrick.get(4000);
    const mbBz = poolBronze.get(14000);

    // Monumental Arched Golden-Cantera Ciudad Granja Estate Portal centered at (0.0, 0.16, -6.32)!
    mbSt.addArch(0.0, 0.16, -6.32, 3.20, 3.55, 0.56, 0.44, 18, colCantera, {
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });
    mbSt.addCorniceProfile(0.0, 3.82, -6.32, 3.76, 0.36, null, colCanteraLight, {
      height: 0.34,
      zOffset: 0.16,
      groundY: 3.7,
    });
    // Wrought-bronze double gate bars & decorative medallion inside arch
    mbBz.addRing(0.0, 2.25, -6.32, 0.24, 0.32, 0.06, 18, colBronze, { groundY: 2.0 });
    for (let g = -5; g <= 5; g++) {
      if (g === 0) continue;
      mbBz.addCylinder(g * 0.20, 0.22, -6.32, 0.018, 0.018, 2.85, 6, colBronzeDark, { groundY: 0.16 });
    }

    // 6 Rusticated Cantera & Hand-Pressed Brick Estate Boundary Pilasters + Wrought-Bronze Fencing along Z = +6.35 & -6.35!
    const pilasterSets = [
      { z: 6.35, xs: [-12.5, -8.5, -4.5, 4.5, 8.5, 12.5] },
      { z: -6.35, xs: [-12.5, -8.5, 8.5, 12.5] },
    ];
    for (const ps of pilasterSets) {
      for (let i = 0; i < ps.xs.length; i++) {
        const px = ps.xs[i];
        mbSt.addBox(px, 1.36, ps.z, 0.62, 2.40, 0.62, colCantera, { groundY: 0.16 });
        mbSt.addCorniceProfile(px, 2.52, ps.z, 0, 0.14, null, colCanteraLight, {
          wrapRect: [0.64, 0.64],
          height: 0.16,
          groundY: 2.4,
        });
        mbSt.addLathe(
          px,
          2.68,
          ps.z,
          [[0.20, 0.0], [0.12, 0.14], [0.22, 0.30], [0.18, 0.44], [0.0, 0.50]],
          16,
          colCanteraRose,
          { groundY: 2.6 }
        );

        // Connect adjacent pilasters (except across cocheras or central portal) with brick plinth & wrought-bronze fence
        if (i + 1 < ps.xs.length && Math.abs(ps.xs[i + 1] - px) < 5.0) {
          const midX = (px + ps.xs[i + 1]) * 0.5;
          const span = ps.xs[i + 1] - px - 0.60;
          mbBr.addBox(midX, 0.54, ps.z, span, 0.76, 0.34, colBrick, { groundY: 0.16 });
          mbSt.addBox(midX, 0.96, ps.z, span + 0.06, 0.08, 0.42, colCanteraLight, { groundY: 0.9 });
          mbBz.addBox(midX, 2.22, ps.z, span, 0.05, 0.06, colBronzeDark, { groundY: 2.1 });
          const nPickets = Math.max(6, Math.round(span / 0.24));
          for (let k = 1; k < nPickets; k++) {
            const kx = px + 0.30 + (k / nPickets) * span;
            mbBz.addCylinder(kx, 1.00, ps.z, 0.015, 0.015, 1.26, 6, colBronzeDark, { groundY: 1.0 });
          }
        }
      }
    }

    // 10 Turned Cast-Bronze Curb Bollards connected by Draped Catenary Bronze Chains!
    for (const sz of [3.26, -3.26]) {
      const bXs = [-9.2, -7.2, -5.2, 5.2, 7.2, 9.2];
      // Skip north cochera zone (-5.2, +5.2 on sz < 0)
      const activeXs = sz < 0 ? [-11.2, -9.4, -7.6, 7.6, 9.4, 11.2] : bXs;
      for (let i = 0; i < activeXs.length; i++) {
        const bx = activeXs[i];
        mbBz.addLathe(
          bx,
          0.16,
          sz,
          [[0.14, 0], [0.14, 0.12], [0.09, 0.20], [0.08, 0.72], [0.12, 0.80], [0.07, 0.90], [0.0, 0.95]],
          14,
          colBronzeDark,
          { groundY: 0.16 }
        );
        if (i + 1 < activeXs.length && Math.abs(activeXs[i + 1] - bx) < 2.5) {
          const chainPts = [];
          for (let c = 0; c <= 8; c++) {
            const t = c / 8;
            chainPts.push([bx + t * (activeXs[i + 1] - bx), 0.92 - 0.22 * Math.sin(t * Math.PI), sz]);
          }
          mbBz.addTube(chainPts, 0.016, 6, colBronze, { groundY: 0.6 });
        }
      }
    }

    nodeMap.set("architectural_accents", scene.addNode({ name: "architectural_accents", mesh: grp.index }));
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

buildP51();
