#!/usr/bin/env node
/**
 * Wave-9 Tier-S Corridor Megablock Builder: C178
 * Megablock Real Vallarta Sur — Parque & Boutiques (Av. Miguel Angel, Zapopan)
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
const SHARD_ID = "C178";
const BUILDER_NAME = "build_C178.mjs";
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

function buildC178() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C178_Megablock_Real_Vallarta_Sur");

  // Strictly Zero-Blue Contemporary Zapopan / Real Vallarta PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Miguel_Angel", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matTravertine = scene.addMaterial("Travertino_Banqueta_RealVallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matArchFacade = scene.addMaterial("Mamposteria_Boutiques_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matParotaWood = scene.addMaterial("Madera_Parota_Y_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.54,
    doubleSided: true,
  });
  const matDarkSteel = scene.addMaterial("Acero_Negro_Y_Bronce_Cepillado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matBoutiqueGlass = scene.addMaterial("Cristal_Ambar_Boutiques", {
    baseColorFactor: [0.36, 0.30, 0.24, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matParkFoliage = scene.addMaterial("Ficus_Y_Parque_RealVallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar_RV", {
    baseColorFactor: [1.0, 0.88, 0.55, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.15,
    emissiveFactor: [0.96, 0.58, 0.14],
    doubleSided: true,
  });

  // Strictly Zero-Blue Linear Palette
  const colAsphalt = hexToLinear("#2F2B28");
  const colAsphaltCrown = hexToLinear("#3B3632");
  const colTravertine = hexToLinear("#EAE0D0");
  const colTravertineWarm = hexToLinear("#DAC7AE");
  const colSandstone = hexToLinear("#D5B694");
  const colBrickTerra = hexToLinear("#B65A3A");
  const colOchreSienna = hexToLinear("#C98243");
  const colParota = hexToLinear("#6B4228");
  const colParotaLight = hexToLinear("#8C5938");
  const colSteelDark = hexToLinear("#25211E");
  const colBronze = hexToLinear("#966D42");
  const colSolarBronze = hexToLinear("#3A2E24");
  const colWhiteRoof = hexToLinear("#F2ECE2");
  const colTerraRoof = hexToLinear("#AD5335");
  const colFicusDark = hexToLinear("#2D6A4F");
  const colFicusBright = hexToLinear("#457F56");
  const colPrimavera = hexToLinear("#ECA938");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Megablock exact spatial coordinates:
  // Parcel: X in [-30.0, +30.0] (60m), Z in [-22.0, +22.0] (44m), minY = 0.0000 m
  // Sidewalks (0.16m): X in [-25.2, +25.2], Z in [-16.2, +16.2]
  // 4-Facade Building Mass: X in [-21.0, +21.0], Z in [-12.0, +12.0]
  //   -> +Z street-front facade lies EXACTLY at Z = +12.00 m (Av. Miguel Angel)!
  //   -> entrance_main at (X = -6.0, Z = +12.0), clear opening X in [-7.40, -4.60], Y in [0.16, 3.72]
  //   -> entrance_secondary at (X = +8.0, Z = +12.0), clear opening X in [+6.75, +9.25], Y in [0.16, 3.50]

  const nodeMap = new Map();

  // =========================================================================
  // 1. street_asphalt_markings (Y = 0.0000 m strict ground base + park-edge median)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_asphalt_markings");
    const poolRoad = createPrimPool(grp, matAsphalt, "miguel_angel_asphalt");
    const poolMark = createPrimPool(grp, matTravertine, "thermoplastic_markings_curbs");
    const poolPark = createPrimPool(grp, matParkFoliage, "park_median_greenery");
    const poolGlow = createPrimPool(grp, matWarmOled, "road_reflectors");

    // Strict Y = 0.0000..0.0120 m base plate
    poolRoad.get(64).addBox(0, 0.006, 0, 60.0, 0.012, 44.0, colAsphalt, { groundY: 0.0 });

    // +Z Av. Miguel Angel & -Z Rear Residential Street Crowned Asphalt Grids
    for (const sz of [1, -1]) {
      addParametricPatch(
        poolRoad,
        104,
        14,
        (u, v) => {
          const x = -30.0 + u * 60.0;
          const z = sz > 0 ? 22.0 - v * 5.8 : -16.2 - v * 5.8;
          const crown = 0.016 * Math.sin(v * Math.PI);
          return [x, 0.012 + crown, z];
        },
        (u, v) => (Math.abs(v - 0.5) < 0.25 ? colAsphaltCrown : colAsphalt),
        { groundY: 0.0, uvScaleU: 30, uvScaleV: 2.9 }
      );
    }

    // -X and +X Cross-Street Roadways
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolRoad,
        12,
        60,
        (u, v) => {
          const x0 = sx < 0 ? -30.0 : 25.2;
          const x = x0 + u * 4.8;
          const z = 16.2 - v * 32.4;
          return [x, 0.012 + 0.014 * Math.sin(u * Math.PI), z];
        },
        colAsphalt,
        { groundY: 0.0, uvScaleU: 2.4, uvScaleV: 16 }
      );
    }

    // Park-Edge Landscaped Camellon Refuge Pockets along outer +Z Av. Miguel Angel (Z = 21.1, split left/right of entrances!)
    const mbMk = poolMark.get(6000);
    const mbPk = poolPark.get(6000);
    const mbGl = poolGlow.get(1500);
    for (const [mx, mw] of [[-17.5, 13.0], [1.0, 9.0], [18.0, 12.0]]) {
      mbMk.addBox(mx, 0.09, 21.15, mw, 0.16, 1.30, colTravertine, { groundY: 0.0 });
      mbPk.addBox(mx, 0.16, 21.15, mw - 0.4, 0.06, 0.92, colFicusDark, { groundY: 0.1 });
      const nShrubs = Math.max(3, Math.round(mw / 2.2));
      for (let s = 0; s < nShrubs; s++) {
        const sxp = mx - mw * 0.38 + (s / (nShrubs - 1)) * (mw * 0.76);
        mbPk.addSphere(sxp, 0.34, 21.15, 0.46, 0.28, 0.38, 6, 8, s % 2 === 0 ? colFicusBright : colFicusDark, {
          groundY: 0.16,
        });
      }
    }

    // Thermoplastic Zebra Crosswalks at all 4 intersections + Center Dashed Lines + Cycle Lane Stripes
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const off = -1.6 + k * 0.80;
          mbMk.addBox(sx * 23.4, 0.025, sz * 18.6 + off * 0.48, 2.5, 0.012, 0.42, colWhiteRoof, { groundY: 0.0 });
          mbMk.addBox(sx * 27.6 + off * 0.42, 0.025, sz * 14.3, 0.42, 0.012, 2.5, colWhiteRoof, { groundY: 0.0 });
        }
      }
    }
    for (let d = -6; d <= 6; d++) {
      mbMk.addBox(d * 3.6, 0.026, 18.6, 1.8, 0.010, 0.14, colWhiteRoof, { groundY: 0.0 });
      mbMk.addBox(d * 3.6, 0.026, -19.1, 1.8, 0.010, 0.14, colAmber, { groundY: 0.0 });
      mbGl.addBox(d * 3.6, 0.032, 17.0, 0.14, 0.018, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }

    nodeMap.set("street_asphalt_markings", scene.addNode({ name: "street_asphalt_markings", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_ramps (0.16m Travertine Banquetas, 4 ADA Ramps, 4 Cocheras, 15 Park Canopy Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_ramps");
    const poolWalk = createPrimPool(grp, matTravertine, "rv_banqueta_016m");
    const poolTact = createPrimPool(grp, matWarmOled, "rv_ada_tactile_domes");
    const poolWood = createPrimPool(grp, matParotaWood, "rv_parklet_benches");
    const poolSteel = createPrimPool(grp, matDarkSteel, "rv_bollards_grates");
    const poolTrees = createPrimPool(grp, matParkFoliage, "rv_ficus_primavera_trees");

    const isCornerRamp = (x, z) => Math.abs(x) > 22.8 && Math.abs(z) > 13.8;
    const isCochera = (x, z) =>
      (z < -13.2 && Math.abs(x - (-13.5)) < 2.5) ||
      (z < -13.2 && Math.abs(x - 13.5) < 2.5) ||
      (x < -22.2 && Math.abs(z + 2.0) < 2.3) ||
      (x > 22.2 && Math.abs(z - 2.0) < 2.3);

    const banquetaY = (x, z) => {
      if (isCornerRamp(x, z)) {
        const tx = clamp((25.2 - Math.abs(x)) / 2.4, 0, 1);
        const tz = clamp((16.2 - Math.abs(z)) / 2.4, 0, 1);
        return 0.018 + 0.142 * Math.min(1, (tx + tz) * 0.65);
      }
      if (isCochera(x, z)) {
        if (Math.abs(z) > 13.2) {
          return 0.018 + 0.142 * clamp((16.2 - Math.abs(z)) / 3.0, 0, 1);
        }
        return 0.018 + 0.142 * clamp((25.2 - Math.abs(x)) / 3.0, 0, 1);
      }
      const score = -0.003 * (Math.abs(Math.sin(x * Math.PI * 0.8)) < 0.07 || Math.abs(Math.sin(z * Math.PI * 0.8)) < 0.07 ? 1 : 0);
      return 0.160 + score;
    };

    // +Z and -Z 0.16m Banquetas
    for (const sz of [1, -1]) {
      addParametricPatch(
        poolWalk,
        112,
        14,
        (u, v) => {
          const x = -25.2 + u * 50.4;
          const z = sz > 0 ? 16.2 - v * 4.2 : -12.0 - v * 4.2;
          return [x, banquetaY(x, z), z];
        },
        (u, v, p) => (p[1] < 0.145 ? colWhiteRoof : ((Math.floor(u * 28) + Math.floor(v * 4)) % 2 === 0 ? colTravertine : colTravertineWarm)),
        { groundY: 0.0, uvScaleU: 25, uvScaleV: 2.1 }
      );
    }

    // -X and +X 0.16m Banquetas
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolWalk,
        14,
        56,
        (u, v) => {
          const x0 = sx < 0 ? -25.2 : 21.0;
          const x = x0 + u * 4.2;
          const z = 12.0 - v * 24.0;
          return [x, banquetaY(x, z), z];
        },
        (u, v, p) => (p[1] < 0.145 ? colWhiteRoof : colTravertine),
        { groundY: 0.0, uvScaleU: 2.1, uvScaleV: 12 }
      );
    }

    // Perimeter 0.16m Beveled Concrete Curbs
    const mbCurb = poolWalk.get(1500);
    mbCurb.addBox(0, 0.082, 16.14, 50.4, 0.156, 0.22, colWhiteRoof, { groundY: 0.0 });
    mbCurb.addBox(0, 0.082, -16.14, 50.4, 0.156, 0.22, colWhiteRoof, { groundY: 0.0 });
    mbCurb.addBox(-25.14, 0.082, 0, 0.22, 0.156, 32.4, colWhiteRoof, { groundY: 0.0 });
    mbCurb.addBox(25.14, 0.082, 0, 0.22, 0.156, 32.4, colWhiteRoof, { groundY: 0.0 });

    // 4 Corner ADA Wheelchair Tactile Dome Mats + Modernist Illuminated Bollards
    const mbTact = poolTact.get(8000);
    const mbStl = poolSteel.get(6000);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 24.0;
        const cz = sz * 15.0;
        mbTact.addBox(cx, 0.095, cz, 1.50, 0.024, 1.50, colAmber, { groundY: 0.0, aoStrength: 0.08 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -2; iz <= 2; iz++) {
            mbTact.addCylinder(cx + ix * 0.26, 0.106, cz + iz * 0.26, 0.040, 0.026, 0.020, 8, colOrange, {
              groundY: 0.08,
              aoStrength: 0.06,
              capBottom: false,
            });
          }
        }
        for (const off of [-0.95, 0.95]) {
          const bx = cx + off * 0.75;
          const bz = cz - sz * 0.85;
          mbStl.addCylinder(bx, 0.15, bz, 0.09, 0.09, 0.72, 12, colSteelDark, { groundY: 0.15 });
          mbTact.addCylinder(bx, 0.87, bz, 0.088, 0.088, 0.11, 12, colAmber, { groundY: 0.8, aoStrength: 0.04 });
          mbStl.addCylinder(bx, 0.98, bz, 0.092, 0.092, 0.05, 12, colBronze, { groundY: 0.9 });
        }
      }
    }

    // Cochera Drain Grates
    for (const [gx, gz, alongX] of [[-13.5, -13.3, true], [13.5, -13.3, true], [-22.3, -2.0, false], [22.3, 2.0, false]]) {
      for (let k = -5; k <= 5; k++) {
        mbStl.addBox(
          gx + (alongX ? k * 0.40 : 0),
          0.162,
          gz + (alongX ? 0 : k * 0.40),
          alongX ? 0.22 : 0.34,
          0.018,
          alongX ? 0.34 : 0.22,
          colSteelDark,
          { groundY: 0.15 }
        );
      }
    }

    // 14 Recessed Off-Asphalt Travertine Tree Planters + Lush Real Vallarta Ficus & Primavera Trees!
    // (Positioned cleanly clear of entrance_main X=-6.0 and entrance_secondary X=+8.0)
    const treeWells = [
      [-20.5, 14.5], [-13.2, 14.5], [1.2, 14.5], [14.2, 14.5], [20.5, 14.5],
      [-20.5, -14.5], [-6.5, -14.5], [0.0, -14.5], [6.5, -14.5], [20.5, -14.5],
      [-23.5, -8.2], [-23.5, 7.2],
      [23.5, -7.8], [23.5, 8.2],
    ];
    for (let i = 0; i < treeWells.length; i++) {
      const [tx, tz] = treeWells[i];
      poolWalk.get(400).addRing(tx, 0.16, tz, 0.72, 1.02, 0.24, 16, colTravertine, { groundY: 0.16 });
      poolSteel.get(400).addRing(tx, 0.165, tz, 0.30, 0.71, 0.02, 16, colSteelDark, { groundY: 0.16 });

      const foliageCol = i % 4 === 1 ? colPrimavera : i % 2 === 0 ? colFicusDark : colFicusBright;
      poolTrees.get(4000).addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        0.92,
        8.2 + (i % 3) * 0.9,
        colParota,
        foliageCol,
        {
          seed: 1780 + i * 53,
          trunkSegs: 7,
          canopyLatSegs: 8,
          canopyLonSegs: 9,
          groundY: 0.16,
        }
      );
    }

    // 6 Contemporary Parota-Slatted Parklet Benches + 6 Warm Pathway Lamp Standards
    const mbBench = poolWood.get(3000);
    const benches = [[-16.8, 14.8], [-2.2, 14.8], [17.4, 14.8], [-9.8, -14.8], [3.2, -14.8], [17.0, -14.8]];
    for (const [bx, bz] of benches) {
      mbBench.addBox(bx, 0.54, bz, 2.10, 0.10, 0.58, colParotaLight, { groundY: 0.16 });
      mbStl.addBox(bx - 0.85, 0.33, bz, 0.10, 0.34, 0.54, colSteelDark, { groundY: 0.16 });
      mbStl.addBox(bx + 0.85, 0.33, bz, 0.10, 0.34, 0.54, colSteelDark, { groundY: 0.16 });
    }

    const lampX = [-18.2, -11.2, -1.8, 4.2, 12.6, 18.8];
    for (const lx of lampX) {
      mbStl.addCylinder(lx, 0.16, 15.6, 0.08, 0.055, 4.6, 10, colSteelDark, { groundY: 0.16 });
      mbStl.addTube([[lx, 4.65, 15.6], [lx, 4.95, 15.0], [lx, 4.88, 14.4]], 0.032, 7, colSteelDark, { groundY: 4.5 });
      mbTact.addCylinder(lx, 4.74, 14.4, 0.18, 0.22, 0.14, 12, colAmber, { groundY: 4.5, aoStrength: 0.03 });
    }

    nodeMap.set("banqueta_016m_ramps", scene.addNode({ name: "banqueta_016m_ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open +Z Cantilevered Parota & Steel Boutique Portal at localX = -6.0, localZ = +12.0)
  //    Clear walkable opening: X in [-7.40, -4.60] (2.80m >= 2.4m), Y in [0.16, 3.72] (3.56m >= 3.2m)
  //    ZERO polygons blocking doorway!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matTravertine, "main_boutique_travertine_piers");
    const poolWood = createPrimPool(grp, matParotaWood, "main_parota_canopy_slats");
    const poolSteel = createPrimPool(grp, matDarkSteel, "main_portal_steel_frame");
    const poolGlass = createPrimPool(grp, matBoutiqueGlass, "main_open_pivot_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "main_canopy_oled_downlights");

    const cx = -6.0;
    const fz = 12.0;
    const mbSt = poolStone.get(4000);
    const mbWd = poolWood.get(4000);
    const mbSl = poolSteel.get(4000);
    const mbGl = poolGlass.get(2000);
    const mbOl = poolGlow.get(3000);

    // Flush travertine welcome threshold plate
    mbSt.addBox(cx, 0.163, fz + 0.35, 3.80, 0.012, 1.10, colTravertine, { groundY: 0.16 });

    // Flanking Fluted Travertine Architectural Piers OUTSIDE X in [-7.40, -4.60]
    for (const side of [-1, 1]) {
      const px = cx + side * 1.72;
      mbSt.addBox(cx + side * 1.50, 1.96, fz - 0.08, 0.20, 3.60, 0.64, colTravertine, { groundY: 0.16 });
      mbSt.addCylinder(px, 0.16, fz + 0.28, 0.30, 0.28, 3.68, 24, colTravertineWarm, {
        flutes: 12,
        fluteDepth: 0.08,
        rings: 4,
        groundY: 0.16,
      });
      // Vertical warm OLED reveal slot along outer pier edge
      mbOl.addBox(px + side * 0.32, 2.00, fz + 0.18, 0.05, 3.20, 0.06, colAmber, { groundY: 0.16, aoStrength: 0.04 });
    }

    // Cantilevered Blackened-Steel & Ribbed Parota-Wood Marquee Canopy strictly ABOVE Y = 3.74 m!
    mbSl.addBox(cx, 3.92, fz + 0.78, 4.60, 0.32, 1.95, colSteelDark, { groundY: 3.7 });
    mbWd.addBox(cx, 4.14, fz + 0.78, 4.76, 0.14, 2.06, colParota, { groundY: 3.9 });
    // Ribbed parota soffit slats + 5 recessed warm downlights underneath canopy (Y = 3.75 m)
    for (let s = -9; s <= 9; s++) {
      mbWd.addBox(cx + s * 0.22, 3.75, fz + 0.78, 0.10, 0.05, 1.82, colParotaLight, { groundY: 3.7 });
    }
    for (let d = -2; d <= 2; d++) {
      mbOl.addCylinder(cx + d * 0.85, 3.72, fz + 0.85, 0.11, 0.11, 0.03, 14, colAmber, {
        groundY: 3.7,
        aoStrength: 0.03,
      });
    }
    // Diagonal steel tension tie-rods anchoring canopy to upper facade
    for (const side of [-1.85, 1.85]) {
      mbSl.addTube([[cx + side, 4.18, fz + 1.65], [cx + side, 5.45, fz + 0.08]], 0.024, 7, colSteelDark, { groundY: 4.1 });
    }

    // Warm Backlit "PARQUE REAL BOUTIQUES" Sign Fascia atop canopy (Y = 4.38 m)
    mbSl.addBox(cx, 4.40, fz + 1.72, 3.40, 0.36, 0.10, colSteelDark, { groundY: 4.2 });
    mbOl.addBox(cx, 4.40, fz + 1.78, 3.16, 0.22, 0.03, colOrange, { groundY: 4.2, aoStrength: 0.03 });

    // Bronze-framed Glass Pivot Doors SWUNG 90 DEGREES OPEN against interior jambs (X = -7.32 and X = -4.68)!
    for (const side of [-1, 1]) {
      const dx = cx + side * 1.32;
      mbGl.addBox(dx, 1.90, fz - 0.70, 0.05, 3.42, 1.32, colAmber, { groundY: 0.16 });
      mbSl.addBox(dx, 1.90, fz - 1.34, 0.07, 3.44, 0.07, colBronze, { groundY: 0.16 });
      mbSl.addCylinder(dx - side * 0.07, 1.15, fz - 1.12, 0.018, 0.018, 1.40, 8, colBronze, { groundY: 1.0 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. entrance_secondary (Open +Z Fluted Arch Cafe & Design Portal at localX = +8.0, localZ = +12.0)
  //    Clear walkable opening: X in [+6.75, +9.25] (2.50m >= 2.2m), Y in [0.16, 3.50] (3.34m >= 3.0m)
  //    ZERO polygons blocking doorway!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_secondary");
    const poolStone = createPrimPool(grp, matTravertine, "sec_cafe_arch_portal");
    const poolAwning = createPrimPool(grp, matParotaWood, "sec_terracotta_bistro_awning");
    const poolSteel = createPrimPool(grp, matDarkSteel, "sec_bistro_open_doors");
    const poolPlant = createPrimPool(grp, matParkFoliage, "sec_entry_topiaries");
    const poolGlow = createPrimPool(grp, matWarmOled, "sec_entry_sconces");

    const cx = 8.0;
    const fz = 12.0;
    const mbSt = poolStone.get(5000);
    const mbSl = poolSteel.get(3500);
    const mbPl = poolPlant.get(3000);
    const mbOl = poolGlow.get(2000);

    mbSt.addBox(cx, 0.163, fz + 0.25, 3.20, 0.012, 0.90, colTravertineWarm, { groundY: 0.16 });

    // Flanking Travertine Piers OUTSIDE X in [+6.75, +9.25] (at X = +6.48 and X = +9.52)
    for (const side of [-1, 1]) {
      const px = cx + side * 1.52;
      mbSt.addBox(cx + side * 1.35, 1.84, fz - 0.08, 0.20, 3.36, 0.58, colTravertine, { groundY: 0.16 });
      mbSt.addCylinder(px, 0.16, fz + 0.22, 0.25, 0.23, 3.36, 20, colSandstone, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        groundY: 0.16,
      });
      // Sculpted terracotta urn planter & manicured boxwood globe outside piers (X = +6.05 and X = +9.95)
      const ux = cx + side * 1.98;
      poolAwning.get(800).addLathe(
        ux,
        0.16,
        fz + 0.52,
        [[0.22, 0], [0.34, 0.38], [0.38, 0.62], [0.32, 0.66], [0.28, 0.50]],
        16,
        colBrickTerra,
        { groundY: 0.16 }
      );
      mbPl.addSphere(ux, 1.02, fz + 0.52, 0.36, 0.38, 0.36, 8, 10, colFicusBright, { groundY: 0.7 });

      // Warm brass globe sconce
      mbSl.addTube([[cx + side * 1.85, 2.55, fz + 0.05], [cx + side * 1.85, 2.72, fz + 0.38]], 0.022, 7, colBronze, { groundY: 2.4 });
      mbOl.addSphere(cx + side * 1.85, 2.72, fz + 0.44, 0.13, 0.13, 0.13, 8, 10, colAmber, { groundY: 2.5, aoStrength: 0.03 });
    }

    // Lintel & Scalloped Terracotta Bistro Awning strictly ABOVE Y = 3.52 m!
    mbSt.addBox(cx, 3.66, fz + 0.14, 3.68, 0.28, 0.58, colTravertine, { groundY: 3.5 });
    addParametricPatch(
      poolAwning,
      28,
      6,
      (u, v) => {
        const x = cx - 1.75 + u * 3.50;
        const z = fz + 0.15 + v * 1.25;
        const curve = 0.58 * Math.pow(1.0 - v, 1.35) + 0.03 * Math.sin(u * Math.PI * 14);
        return [x, 3.62 + curve, z];
      },
      (u) => (Math.floor(u * 14) % 2 === 0 ? colBrickTerra : colTravertine),
      { groundY: 3.5, uvScaleU: 3.5, uvScaleV: 1.2 }
    );

    // Swung-open Bistro Wood-and-Steel Doors parked flush along X = +6.80 and X = +9.20
    for (const side of [-1, 1]) {
      const dx = cx + side * 1.20;
      mbSl.addBox(dx, 1.80, fz - 0.60, 0.06, 3.24, 1.15, colSteelDark, { groundY: 0.16 });
      poolAwning.get(200).addBox(dx - side * 0.04, 0.72, fz - 0.60, 0.04, 0.96, 0.96, colParotaLight, { groundY: 0.16 });
    }

    nodeMap.set("entrance_secondary", scene.addNode({ name: "entrance_secondary", mesh: grp.index }));
  }

  // =========================================================================
  // 5. hollow_foyer_ground (2 Deep Walkable Furnished Ground-Floor Boutique & Cafe Foyers!)
  //    Main Foyer: X in [-10.8, -1.2], Z in [+5.8, +12.0] (6.2m deep >= 5.5m)
  //    Secondary Foyer: X in [+4.2, +11.8], Z in [+6.8, +12.0] (5.2m deep >= 4.5m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("hollow_foyer_ground");
    const poolFloor = createPrimPool(grp, matParotaWood, "foyer_parquet_terrazzo_floors");
    const poolWalls = createPrimPool(grp, matArchFacade, "foyer_interior_walls_ceilings");
    const poolFurn = createPrimPool(grp, matTravertine, "foyer_counters_tables");
    const poolSteel = createPrimPool(grp, matDarkSteel, "foyer_racks_stools_frames");
    const poolGlow = createPrimPool(grp, matWarmOled, "foyer_halo_chandeliers");

    // --- A. Main Boutique & Design Lounge Foyer (X: -10.8..-1.2, Z: 5.8..12.0) ---
    addParametricPatch(
      poolFloor,
      24,
      16,
      (u, v) => [-10.8 + u * 9.6, 0.162 + 0.002 * Math.sin(u * Math.PI * 24), 12.0 - v * 6.2],
      (u, v) => ((Math.floor(u * 16) + Math.floor(v * 10)) % 2 === 0 ? colParota : colParotaLight),
      { groundY: 0.16, uvScaleU: 4.8, uvScaleV: 3.1 }
    );

    // Sculpted Acoustic Wave-Baffle Parota Ceiling (Y = 3.88..4.26 m)
    addParametricPatch(
      poolFloor,
      30,
      14,
      (u, v) => {
        const x = -10.8 + u * 9.6;
        const z = 5.8 + v * 6.2;
        const wave = 0.22 * Math.sin(u * Math.PI * 10) + 0.12 * Math.sin(v * Math.PI * 2);
        return [x, 4.02 + wave, z];
      },
      colParotaLight,
      { groundY: 3.8, uvScaleU: 6, uvScaleV: 3 }
    );

    const mbW = poolWalls.get(3000);
    mbW.addBox(-10.72, 2.15, 8.9, 0.18, 3.98, 6.2, colTravertine, { groundY: 0.16 });
    mbW.addBox(-1.28, 2.15, 8.9, 0.18, 3.98, 6.2, colTravertine, { groundY: 0.16 });
    mbW.addBox(-6.0, 2.15, 5.88, 9.6, 3.98, 0.18, colBrickTerra, { groundY: 0.16 });

    // Boutique Curved Travertine Cashier Desk (West X = -9.1) & Display Tables/Racks (East X = -2.8)
    // Central walkway X in [-7.4, -4.6] stays 100% unobstructed from Z = 12.0 back to Z = 6.5!
    const mbFn = poolFurn.get(6000);
    const mbSl = poolSteel.get(6000);
    const mbOl = poolGlow.get(6000);

    mbFn.addCylinder(-9.1, 0.16, 8.6, 0.95, 0.95, 1.02, 18, colTravertine, {
      flutes: 12,
      fluteDepth: 0.06,
      groundY: 0.16,
    });
    mbFn.addCylinder(-9.1, 1.18, 8.6, 1.04, 1.04, 0.08, 18, colParota, { groundY: 1.1 });

    // East Boutique Garment Racks & Sculptural Display Plinths
    for (const rz of [7.6, 9.8]) {
      mbSl.addTube(
        [[-2.8, 0.16, rz - 0.8], [-2.8, 1.75, rz - 0.8], [-2.8, 1.75, rz + 0.8], [-2.8, 0.16, rz + 0.8]],
        0.025,
        7,
        colBronze,
        { groundY: 0.16 }
      );
      for (let g = -3; g <= 3; g++) {
        poolFloor.get(200).addBox(-2.8, 1.25, rz + g * 0.20, 0.48, 0.78, 0.06, g % 2 === 0 ? colTravertine : colOchreSienna, {
          groundY: 0.8,
        });
      }
    }

    // Rear Illuminated Boutique Feature Shelving Wall (Z = 6.18) with Ceramic/Art Objects
    for (const sx of [-8.4, -6.0, -3.6]) {
      mbFn.addBox(sx, 1.85, 6.14, 1.85, 2.85, 0.34, colTravertineWarm, { groundY: 0.16 });
      mbOl.addBox(sx, 3.22, 6.28, 1.70, 0.06, 0.06, colAmber, { groundY: 3.0, aoStrength: 0.03 });
      for (const sy of [1.05, 1.85, 2.60]) {
        mbSl.addBox(sx, sy, 6.24, 1.72, 0.05, 0.36, colParota, { groundY: 0.9 });
        mbFn.addLathe(
          sx,
          sy + 0.03,
          6.26,
          [[0.10, 0], [0.18, 0.18], [0.12, 0.38], [0.15, 0.48], [0.0, 0.50]],
          14,
          colBrickTerra,
          { groundY: sy }
        );
      }
    }

    // Twin Concentric Halo Ring OLED Chandeliers in Main Foyer
    for (const cz of [7.8, 10.2]) {
      mbSl.addCylinder(-6.0, 3.35, cz, 0.025, 0.025, 0.65, 8, colBronze, { groundY: 3.2 });
      mbOl.addRing(-6.0, 3.32, cz, 0.68, 0.78, 0.06, 24, colAmber, { groundY: 3.2, aoStrength: 0.03 });
      mbOl.addRing(-6.0, 3.12, cz, 0.36, 0.44, 0.05, 20, colOrange, { groundY: 3.0, aoStrength: 0.03 });
    }

    // --- B. Secondary Specialty Coffee & Park Gallery Foyer (X: +4.2..+11.8, Z: +6.8..+12.0) ---
    addParametricPatch(
      poolFurn,
      20,
      14,
      (u, v) => [4.2 + u * 7.6, 0.162, 12.0 - v * 5.2],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 7)) % 2 === 0 ? colTravertine : colSandstone),
      { groundY: 0.16, uvScaleU: 3.8, uvScaleV: 2.6 }
    );
    mbW.addBox(8.0, 3.96, 9.4, 7.6, 0.16, 5.2, colTravertine, { groundY: 3.8 });
    mbW.addBox(4.28, 2.05, 9.4, 0.18, 3.78, 5.2, colTravertine, { groundY: 0.16 });
    mbW.addBox(11.72, 2.05, 9.4, 0.18, 3.78, 5.2, colTravertine, { groundY: 0.16 });
    mbW.addBox(8.0, 2.05, 6.88, 7.6, 3.78, 0.18, colOchreSienna, { groundY: 0.16 });

    // Espresso & Pastry Bar on East Side (X = 10.55) + 4 Counter Stools
    poolFloor.get(400).addBox(10.55, 0.66, 9.2, 1.10, 1.00, 3.40, colParota, { groundY: 0.16 });
    mbFn.addBox(10.55, 1.19, 9.2, 1.22, 0.07, 3.52, colTravertine, { groundY: 1.1 });
    mbSl.addBox(10.60, 1.44, 8.6, 0.52, 0.42, 0.78, colBronze, { groundY: 1.2 });
    for (const sz of [7.9, 8.7, 9.5, 10.3]) {
      mbSl.addCylinder(9.65, 0.16, sz, 0.035, 0.035, 0.66, 8, colSteelDark, { groundY: 0.16 });
      poolFloor.get(300).addCylinder(9.65, 0.82, sz, 0.19, 0.18, 0.06, 12, colBrickTerra, { groundY: 0.7 });
    }

    // Bistro Banquette & 2 Round Cafe Tables on West Side (X = 5.35)
    poolFloor.get(300).addBox(4.75, 0.42, 9.2, 0.65, 0.52, 3.40, colBrickTerra, { groundY: 0.16 });
    for (const tz of [8.3, 10.1]) {
      mbSl.addCylinder(5.65, 0.16, tz, 0.22, 0.05, 0.72, 12, colSteelDark, { groundY: 0.16 });
      mbFn.addCylinder(5.65, 0.88, tz, 0.42, 0.42, 0.05, 16, colTravertine, { groundY: 0.8 });
    }

    // Cluster of 3 Warm Amber Glass Globe Pendants + Rear Backlit Roastery Arch Shelf in Secondary Foyer
    mbFn.addArch(8.0, 0.16, 7.10, 2.30, 3.05, 0.32, 0.24, 14, colTravertine, {
      spandrel: false,
      keystone: true,
      groundY: 0.16,
    });
    mbOl.addBox(8.0, 2.86, 7.12, 1.65, 0.05, 0.06, colAmber, { groundY: 2.6, aoStrength: 0.03 });
    for (const sy of [1.10, 1.90]) {
      mbSl.addBox(8.0, sy, 7.14, 1.80, 0.05, 0.32, colParota, { groundY: 0.9 });
      for (const jx of [-0.55, 0.0, 0.55]) {
        mbFn.addLathe(
          8.0 + jx,
          sy + 0.03,
          7.16,
          [[0.09, 0], [0.14, 0.16], [0.12, 0.34], [0.08, 0.42], [0.0, 0.44]],
          12,
          jx === 0 ? colBronze : colTravertineWarm,
          { groundY: sy }
        );
      }
    }
    for (const [px, py, pz] of [[7.8, 3.05, 9.0], [8.25, 2.85, 9.4], [7.95, 3.18, 9.8]]) {
      mbSl.addCylinder(px, py + 0.15, pz, 0.015, 0.015, 3.90 - py, 6, colSteelDark, { groundY: 2.8 });
      mbOl.addSphere(px, py, pz, 0.16, 0.16, 0.16, 10, 12, colAmber, { groundY: 2.7, aoStrength: 0.03 });
    }

    nodeMap.set("hollow_foyer_ground", scene.addNode({ name: "hollow_foyer_ground", mesh: grp.index }));
  }

  // =========================================================================
  // 6. buildings_4_facades (4 Articulated Real Vallarta Contemporary Boutique & Residence Volumes)
  //    Footprint: X in [-21.0, +21.0], Z in [-12.0, +12.0]
  //      V1 West Park Corner:   X in [-21.0, -12.6], H = 13.6 m (4 stories), Travertine + Parota fins
  //      V2 Miguel Angel Core:  X in [-12.6,  +2.4], H = 12.0 m (3.5 stories), Terracotta Ribbed Brick (entrance_main X=-6)
  //      V3 Cafe & Lofts:       X in [ +2.4, +14.2], H = 14.2 m (4 stories), Warm Sandstone (entrance_secondary X=+8)
  //      V4 SE Park Pavilion:   X in [+14.2, +21.0], H = 10.8 m (3 stories), Sienna Ochre
  // =========================================================================
  const volumes = [
    { name: "west_park_residences", x0: -21.0, x1: -12.6, h: 13.6, floors: 4, col: colTravertine, trim: colParota, whiteRoof: true },
    { name: "central_flagship", x0: -12.6, x1: 2.4, h: 12.0, floors: 3, col: colBrickTerra, trim: colTravertine, whiteRoof: false },
    { name: "east_cafe_lofts", x0: 2.4, x1: 14.2, h: 14.2, floors: 4, col: colSandstone, trim: colTravertine, whiteRoof: true },
    { name: "se_park_pavilion", x0: 14.2, x1: 21.0, h: 10.8, floors: 3, col: colOchreSienna, trim: colTravertineWarm, whiteRoof: false },
  ];

  {
    const grp = scene.createMeshGroup("buildings_4_facades");
    const poolWall = createPrimPool(grp, matArchFacade, "rv_4_facades_masonry");
    const poolStone = createPrimPool(grp, matTravertine, "rv_balcony_slabs_cornices");
    const poolWood = createPrimPool(grp, matParotaWood, "rv_brise_soleil_fins");
    const poolSteel = createPrimPool(grp, matDarkSteel, "rv_balcony_rails_canopies");
    const poolGlass = createPrimPool(grp, matBoutiqueGlass, "rv_curtain_windows");
    const poolPlant = createPrimPool(grp, matParkFoliage, "rv_balcony_planters");
    const poolGlow = createPrimPool(grp, matWarmOled, "rv_balcony_cove_lights");

    const isPlusZEntranceOpening = (x, y) => {
      if (x >= -7.42 && x <= -4.58 && y <= 3.74) return true;
      if (x >= 6.72 && x <= 9.28 && y <= 3.52) return true;
      return false;
    };

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nuX = Math.max(20, Math.round(w * 2.6));
      const nvY = Math.max(24, Math.round(vol.h * 2.2));

      // +Z Av. Miguel Angel Street-Front Facade (Z = +12.00) with ZERO-GHOST-WALL entrance cutouts!
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x0 + u * w;
          const y = 0.16 + v * vol.h;
          const flute = 0.024 * Math.sin(u * w * Math.PI * 3.5);
          return [x, y, 12.0 + Math.max(0, flute)];
        },
        (u, v) => (0.16 + v * vol.h < 0.95 ? colTravertineWarm : vol.col),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          skipCell: (uMid, vMid) => isPlusZEntranceOpening(vol.x0 + uMid * w, 0.16 + vMid * vol.h),
        }
      );

      // -Z Rear Street Facade (Z = -12.00)
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x1 - u * w;
          const y = 0.16 + v * vol.h;
          const flute = 0.020 * Math.sin(u * w * Math.PI * 3.0);
          return [x, y, -12.0 - Math.max(0, flute)];
        },
        (u, v) => (0.16 + v * vol.h < 0.95 ? colTravertineWarm : shadeColor(vol.col, 0.96)),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      // Step-up exposed party walls between volumes of differing height
      const mbSide = poolWall.get(300);
      mbSide.addBox(vol.x0 + 0.12, 0.16 + vol.h * 0.5, 0, 0.22, vol.h, 24.0, vol.col, { groundY: 0.16 });
      mbSide.addBox(vol.x1 - 0.12, 0.16 + vol.h * 0.5, 0, 0.22, vol.h, 24.0, vol.col, { groundY: 0.16 });

      // Modernist Travertine Floor Band Moldings & Cantilevered Roof Brow
      const mbSt = poolStone.get(2500);
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        mbSt.addBox(cx, fy, 12.14, w + 0.06, 0.22, 0.32, colTravertine, { groundY: 3.0 });
        mbSt.addBox(cx, fy, -12.14, w + 0.06, 0.22, 0.32, colTravertine, { groundY: 3.0 });
      }
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.38, 0, 0, 0.45, null, colTravertine, {
        wrapRect: [w + 0.10, 24.10],
        height: 0.40,
        groundY: vol.h,
      });
    }

    // West (-X = -21.0) and East (+X = +21.0) Full Cross-Street Facades (Z in [-12.0, +12.0])
    for (const [sx, vol] of [[-1, volumes[0]], [1, volumes[3]]]) {
      const xFace = sx * 21.0;
      addParametricPatch(
        poolWall,
        64,
        28,
        (u, v) => {
          const z = sx > 0 ? 12.0 - u * 24.0 : -12.0 + u * 24.0;
          const y = 0.16 + v * vol.h;
          const flute = 0.024 * Math.sin(u * 24 * Math.PI * 3.0);
          return [xFace + sx * Math.max(0, flute), y, z];
        },
        (u, v) => (0.16 + v * vol.h < 0.95 ? colTravertineWarm : vol.col),
        { groundY: 0.16, uvScaleU: 12, uvScaleV: vol.h * 0.5 }
      );
    }

    // Architectural Vertical Parota-Timber Brise-Soleil Sun Fins across V1 & V3 Upper Stories
    const mbFin = poolWood.get(8000);
    for (const [xStart, xEnd, yBot, yTop] of [[-20.4, -13.2, 4.2, 13.4], [3.0, 13.6, 5.2, 14.0]]) {
      for (let fx = xStart; fx <= xEnd; fx += 0.62) {
        for (const sz of [1, -1]) {
          mbFin.addCylinder(fx, yBot, sz * 12.22, 0.06, 0.06, yTop - yBot, 6, colParotaLight, {
            groundY: yBot,
            capTop: false,
            capBottom: false,
          });
        }
      }
    }

    // Helper: Contemporary Real Vallarta Terrace Balcony with Trailing Greenery Planter, Glass Door & Steel Rail
    const addParkTerraceBalcony = (bx, by, bz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const mbSt = poolStone.get(250);
      const mbGl = poolGlass.get(150);
      const mbSl = poolSteel.get(1100);
      const mbPl = poolPlant.get(900);
      const mbOl = poolGlow.get(120);

      // Sliding glass terrace door + blackened-steel mullion frame
      mbGl.addBox(bx + nx * 0.04, by + 1.18, bz + nz * 0.04, 2.10, 2.18, 0.08, colSolarBronze, { yaw, groundY: by });
      mbSl.addBox(bx + nx * 0.07, by + 1.18, bz + nz * 0.07, 0.07, 2.18, 0.12, colSteelDark, { yaw, groundY: by });

      // Cantilevered travertine balcony slab + warm under-slab LED cove strip
      const px = bx + nx * 0.52;
      const pz = bz + nz * 0.52;
      mbSt.addBox(px, by + 0.08, pz, 2.65, 0.16, 1.04, colTravertine, { yaw, groundY: by });
      mbOl.addBox(bx + nx * 0.85, by - 0.01, bz + nz * 0.85, 2.30, 0.02, 0.06, colAmber, {
        yaw,
        groundY: by - 0.1,
        aoStrength: 0.04,
      });

      // Integrated architectural planter box on one side of balcony with lush trailing greenery spheres!
      const plX = bx + nx * 0.82 + nz * 0.78;
      const plZ = bz + nz * 0.82 - nx * 0.78;
      mbSt.addBox(plX, by + 0.34, plZ, 0.88, 0.36, 0.34, colBrickTerra, { yaw, groundY: by });
      for (const sOff of [-0.24, 0.0, 0.24]) {
        mbPl.addSphere(
          plX + nz * sOff,
          by + 0.60,
          plZ - nx * sOff,
          0.22,
          0.18,
          0.22,
          6,
          8,
          sOff === 0 ? colFicusBright : colFicusDark,
          { groundY: by + 0.3 }
        );
      }

      // Sleek horizontal & vertical blackened-steel guardrail
      const rxL = bx + nx * 0.98 - nz * 1.24;
      const rzL = bz + nz * 0.98 + nx * 1.24;
      const rxR = bx + nx * 0.98 + nz * 1.24;
      const rzR = bz + nz * 0.98 - nx * 1.24;
      const bxL = bx + nx * 0.06 - nz * 1.24;
      const bzL = bz + nz * 0.06 + nx * 1.24;
      const bxR = bx + nx * 0.06 + nz * 1.24;
      const bzR = bz + nz * 0.06 - nx * 1.24;

      for (const hOff of [0.55, 1.02]) {
        mbSl.addTube(
          [[bxL, by + hOff, bzL], [rxL, by + hOff, rzL], [rxR, by + hOff, rzR], [bxR, by + hOff, bzR]],
          hOff > 0.8 ? 0.025 : 0.014,
          6,
          colSteelDark,
          { groundY: by }
        );
      }
      for (let sp = -3; sp <= 3; sp++) {
        const t = (sp + 3) / 6;
        mbSl.addCylinder(
          rxL + (rxR - rxL) * t,
          by + 0.16,
          rzL + (rzR - rzL) * t,
          0.016,
          0.016,
          0.86,
          6,
          colSteelDark,
          { groundY: by, capTop: false, capBottom: false }
        );
      }
    };

    // Helper: Ground-floor Boutique Display Window with Steel Sun-Canopy
    const addBoutiqueStorefront = (wx, wz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      poolGlass.get(120).addBox(wx + nx * 0.04, 1.86, wz + nz * 0.04, 2.55, 2.75, 0.08, colAmber, { yaw, groundY: 0.16 });
      poolSteel.get(300).addBox(wx + nx * 0.48, 3.38, wz + nz * 0.48, 2.85, 0.12, 0.96, colSteelDark, { yaw, groundY: 3.2 });
      poolWood.get(150).addBox(wx + nx * 0.48, 3.30, wz + nz * 0.48, 2.75, 0.04, 0.88, colParotaLight, { yaw, groundY: 3.2 });
      poolStone.get(120).addBox(wx + nx * 0.12, 0.36, wz + nz * 0.12, 2.70, 0.38, 0.24, colTravertineWarm, { yaw, groundY: 0.16 });
    };

    // Populate Storefronts & Terrace Balconies across ALL 4 FACADES!
    const frontStoreX = [-18.6, -15.0, -10.5, -1.5, 4.2, 11.8, 16.0, 19.2];
    for (const x of frontStoreX) {
      addBoutiqueStorefront(x, 12.0, 0, 1);
    }
    const frontBalcX = [-18.6, -15.0, -10.2, -6.0, -1.8, 4.6, 8.0, 11.8, 16.0, 19.2];
    for (const x of frontBalcX) {
      const vol = volumes.find((v) => x >= v.x0 && x <= v.x1) || volumes[1];
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (Math.abs(x - (-6.0)) < 2.2 && fy < 5.0) continue; // Clear of entrance_main canopy!
        if (Math.abs(x - 8.0) < 2.0 && fy < 4.6) continue; // Clear of entrance_secondary awning!
        addParkTerraceBalcony(x, fy, 12.0, 0, 1);
      }
    }

    // Rear (-Z = -12.0) Facade Storefronts & Balconies
    for (const x of [-18.6, -14.8, -10.2, -5.2, 0.0, 5.2, 10.6, 15.8, 19.2]) {
      addBoutiqueStorefront(x, -12.0, 0, -1);
      const vol = volumes.find((v) => x >= v.x0 && x <= v.x1) || volumes[1];
      for (let f = 1; f < vol.floors; f++) {
        addParkTerraceBalcony(x, 0.16 + f * (vol.h / vol.floors), -12.0, 0, -1);
      }
    }

    // West (-X = -21.0) & East (+X = +21.0) Cross-Street Facades
    for (const z of [-8.4, -4.2, 0.0, 4.2, 8.4]) {
      addBoutiqueStorefront(-21.0, z, -1, 0);
      addBoutiqueStorefront(21.0, z, 1, 0);
      for (let f = 1; f < volumes[0].floors; f++) {
        addParkTerraceBalcony(-21.0, 0.16 + f * (volumes[0].h / volumes[0].floors), z, -1, 0);
      }
      for (let f = 1; f < volumes[3].floors; f++) {
        addParkTerraceBalcony(21.0, 0.16 + f * (volumes[3].h / volumes[3].floors), z, 1, 0);
      }
    }

    nodeMap.set("buildings_4_facades", scene.addNode({ name: "buildings_4_facades", mesh: grp.index }));
  }

  // =========================================================================
  // 7. azotea_waterproof_parapets (Satellite-Accurate Real Vallarta Azoteas, Solar PV, Pergolas, HVAC, Tinacos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_waterproof_parapets");
    const poolDeck = createPrimPool(grp, matParotaWood, "rv_azotea_waterproof_decks");
    const poolParapet = createPrimPool(grp, matArchFacade, "rv_azotea_parapets");
    const poolStone = createPrimPool(grp, matTravertine, "rv_azotea_copings_skylights");
    const poolSteel = createPrimPool(grp, matDarkSteel, "rv_azotea_solar_hvac_pergola");
    const poolGlass = createPrimPool(grp, matBoutiqueGlass, "rv_azotea_skylight_glazing");
    const poolPlant = createPrimPool(grp, matParkFoliage, "rv_rooftop_garden_planters");

    for (let vi = 0; vi < volumes.length; vi++) {
      const vol = volumes[vi];
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const ry = 0.16 + vol.h;

      // Indexed waterproof elastomeric azotea deck with subtle drainage pitch
      addParametricPatch(
        poolDeck,
        20,
        24,
        (u, v) => {
          const x = vol.x0 + 0.32 + u * (w - 0.64);
          const z = -11.68 + v * 23.36;
          return [x, ry + 0.04 + 0.05 * Math.hypot(u - 0.5, v - 0.5), z];
        },
        vol.whiteRoof ? colWhiteRoof : colTerraRoof,
        { groundY: ry, uvScaleU: 5, uvScaleV: 12 }
      );

      // Perimeter Parapet Walls + Travertine Copings
      const mbP = poolParapet.get(1200);
      const mbS = poolStone.get(1500);
      const ph = 1.02;
      mbP.addBox(cx, ry + ph * 0.5, 11.82, w, ph, 0.30, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, -11.82, w, ph, 0.30, vol.col, { groundY: ry });
      mbP.addBox(vol.x0 + 0.16, ry + ph * 0.5, 0, 0.30, ph, 23.6, vol.col, { groundY: ry });
      mbP.addBox(vol.x1 - 0.16, ry + ph * 0.5, 0, 0.30, ph, 23.6, vol.col, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, 11.82, w + 0.10, 0.09, 0.42, colTravertine, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, -11.82, w + 0.10, 0.09, 0.42, colTravertine, { groundY: ry });

      // Shared-Vertex Tilted Solar PV Array (Warm Charcoal-Bronze Silicon — Zero-Blue!)
      const mbSl = poolSteel.get(6000);
      addParametricPatch(
        poolSteel,
        16,
        8,
        (u, v) => {
          const x = cx - w * 0.32 + u * (w * 0.64);
          const z = -9.2 + v * 3.8;
          const tilt = 0.52 * (1.0 - (v * 2) % 1);
          return [x, ry + 0.32 + tilt, z];
        },
        (u) => (Math.floor(u * 16) % 2 === 0 ? colSolarBronze : colSteelDark),
        { groundY: ry, uvScaleU: 8, uvScaleV: 4 }
      );
      for (const lx of [cx - w * 0.30, cx, cx + w * 0.30]) {
        mbSl.addCylinder(lx, ry + 0.04, -9.0, 0.04, 0.04, 0.78, 8, colSteelDark, { groundY: ry });
        mbSl.addCylinder(lx, ry + 0.04, -7.1, 0.04, 0.04, 0.78, 8, colSteelDark, { groundY: ry });
      }

      // Pyramidal Warm-Glass Atrium Skylight + HVAC Chiller + Tinaco Water Tank
      mbS.addBox(cx, ry + 0.24, 1.5, 3.4, 0.38, 3.8, colTravertine, { groundY: ry });
      poolGlass.get(1500).addLathe(cx, ry + 0.43, 1.5, [[1.95, 0], [1.25, 0.46], [0.0, 0.88]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.4,
      });

      const hvacX = cx - w * 0.22;
      mbSl.addBox(hvacX, ry + 0.54, -2.6, 2.1, 0.96, 1.4, colWhiteRoof, { groundY: ry });
      mbSl.addRing(hvacX, ry + 1.03, -2.6, 0.24, 0.46, 0.06, 16, colSteelDark, { groundY: ry + 0.9 });

      const tinX = cx + w * 0.22;
      mbSl.addBox(tinX, ry + 0.28, -2.6, 1.25, 0.46, 1.25, colSteelDark, { groundY: ry });
      mbS.addLathe(
        tinX,
        ry + 0.51,
        -2.6,
        [[0.54, 0], [0.58, 0.42], [0.53, 0.76], [0.57, 1.06], [0.22, 1.38], [0.0, 1.44]],
        18,
        vi % 2 === 0 ? colTravertineWarm : colSteelDark,
        { groundY: ry + 0.5 }
      );

      // Rooftop Parota-and-Steel Garden Pergola Terrace on V1 & V3 (+Z park-facing roof edge!)
      if (vi === 0 || vi === 2) {
        const pz = 7.4;
        const pw = w * 0.68;
        for (const px of [cx - pw * 0.45, cx + pw * 0.45]) {
          for (const zz of [pz - 1.6, pz + 1.6]) {
            mbSl.addCylinder(px, ry + 0.05, zz, 0.065, 0.065, 2.55, 8, colSteelDark, { groundY: ry });
          }
        }
        mbSl.addBox(cx, ry + 2.60, pz - 1.6, pw + 0.4, 0.14, 0.14, colSteelDark, { groundY: ry + 2.4 });
        mbSl.addBox(cx, ry + 2.60, pz + 1.6, pw + 0.4, 0.14, 0.14, colSteelDark, { groundY: ry + 2.4 });
        const mbPrg = poolDeck.get(1500);
        for (let r = -5; r <= 5; r++) {
          mbPrg.addBox(cx + (r / 5) * (pw * 0.48), ry + 2.70, pz, 0.10, 0.10, 3.6, colParotaLight, { groundY: ry + 2.5 });
        }
        // Rooftop planter shrubs under pergola
        for (const sx of [-1, 1]) {
          mbS.addBox(cx + sx * (pw * 0.36), ry + 0.34, pz + 1.4, 1.4, 0.52, 0.48, colTravertine, { groundY: ry });
          poolPlant.get(900).addSphere(cx + sx * (pw * 0.36), ry + 0.78, pz + 1.4, 0.56, 0.34, 0.32, 7, 9, colFicusBright, {
            groundY: ry + 0.4,
          });
        }
      }
    }

    nodeMap.set("azotea_waterproof_parapets", scene.addNode({ name: "azotea_waterproof_parapets", mesh: grp.index }));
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

buildC178();
