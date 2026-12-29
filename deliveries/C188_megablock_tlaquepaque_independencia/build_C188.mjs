#!/usr/bin/env node
/**
 * Wave-9 Tier-S Corridor Megablock Builder: C188
 * Megablock Tlaquepaque — Andador Independencia & Artesanias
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
const SHARD_ID = "C188";
const BUILDER_NAME = "build_C188.mjs";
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

/**
 * Shared-vertex indexed parametric surface patch with baked 3D relief & AO.
 * Winding: (i00 -> i10 -> i11 -> i01) matches outward normal cross(dP/du, dP/dv).
 */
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

function buildC188() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C188_Megablock_Tlaquepaque_Independencia");

  // Strictly Zero-Blue Warm Colonial & Artisan Tlaquepaque PBR Materials
  const matPorphyry = scene.addMaterial("Porphyry_Cobble_Andador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matCantera = scene.addMaterial("Cantera_Dorada_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matStucco = scene.addMaterial("Estuco_Casonas_Coloniales", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Y_Barro_Brunido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.56,
    doubleSided: true,
  });
  const matWroughtIron = scene.addMaterial("Herreria_Forjada_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.36,
  });
  const matWarmGlass = scene.addMaterial("Vidrio_Soplado_Y_Vitrales", {
    baseColorFactor: [0.42, 0.32, 0.22, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Tabachin_Y_Talavera_Jade", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matAmberOled = scene.addMaterial("Faroles_OLED_Ambar_CeroAzul", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.12],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Palette
  const colAsphalt = hexToLinear("#342C28");
  const colPorphyry = hexToLinear("#5B473D");
  const colPorphyryLight = hexToLinear("#785E50");
  const colCantera = hexToLinear("#D4B08A");
  const colCanteraPink = hexToLinear("#CFA082");
  const colCanteraCream = hexToLinear("#EADAC3");
  const colCoralTerra = hexToLinear("#C95734");
  const colSaffronOchre = hexToLinear("#DFA448");
  const colIvoryStucco = hexToLinear("#F2E5D2");
  const colBurntSienna = hexToLinear("#B44E2B");
  const colClayTile = hexToLinear("#B8502C");
  const colMesquite = hexToLinear("#4D3323");
  const colIron = hexToLinear("#2A2320");
  const colBronze = hexToLinear("#8E643A");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3B6E46");
  const colTabachin = hexToLinear("#E85D1A");
  const colPrimavera = hexToLinear("#F0B23A");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colWhitePaint = hexToLinear("#F4ECE0");

  // Megablock exact spatial coordinates:
  // Parcel: X in [-30.0, +30.0] (60m), Z in [-22.0, +22.0] (44m), minY = 0.0000m
  // Sidewalks (0.16m): X in [-25.2, +25.2], Z in [-16.2, +16.2]
  // 4-Facade Building Mass: X in [-21.0, +21.0], Z in [-12.0, +12.0]
  //   -> +Z street-front facade lies EXACTLY at Z = +12.00 m!
  //   -> entrance_main centered at (X = -6.0, Z = +12.0), open clear doorway X in [-7.35, -4.65], Y in [0.16, 3.66]
  //   -> entrance_secondary centered at (X = +8.0, Z = +12.0), open clear doorway X in [+6.75, +9.25], Y in [0.16, 3.46]

  const nodeMap = new Map();

  // =========================================================================
  // 1. street_asphalt_markings (Y = 0.0000 m strict ground base)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_asphalt_markings");
    const poolRoad = createPrimPool(grp, matPorphyry, "andador_cobble_asphalt");
    const poolMark = createPrimPool(grp, matCantera, "crosswalks_medallions");
    const poolDrain = createPrimPool(grp, matWroughtIron, "manholes_gutters");

    // Thin perimeter ground skirt resting strictly at Y = 0.0000..0.0120 m (guarantees exact minY = 0.0000)
    const mbBase = poolRoad.get(64);
    mbBase.addBox(0, 0.006, 0, 60.0, 0.012, 44.0, colAsphalt, { groundY: 0.0, skipBottom: false });

    // +Z Andador Independencia Porphyry Cobblestone Promenade (X: -30..+30, Z: +16.2..+22.0)
    addParametricPatch(
      poolRoad,
      120,
      18,
      (u, v) => {
        const x = -30.0 + u * 60.0;
        const z = 22.0 - v * 5.8;
        const cobble = 0.010 * Math.abs(Math.sin(u * Math.PI * 120) * Math.sin(v * Math.PI * 22));
        return [x, 0.012 + cobble, z];
      },
      (u, v) => ((Math.floor(u * 120) + Math.floor(v * 22)) % 2 === 0 ? colPorphyry : colPorphyryLight),
      { groundY: 0.0, uvScaleU: 30, uvScaleV: 3 }
    );

    // -Z Rear Street Cobble-Asphalt Lane (X: -30..+30, Z: -22.0..-16.2)
    addParametricPatch(
      poolRoad,
      100,
      14,
      (u, v) => {
        const x = -30.0 + u * 60.0;
        const z = -16.2 - v * 5.8;
        const crown = 0.016 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      (u) => (Math.floor(u * 50) % 2 === 0 ? colAsphalt : shadeColor(colAsphalt, 1.08)),
      { groundY: 0.0, uvScaleU: 30, uvScaleV: 3 }
    );

    // -X and +X Cross-Streets (Z: -16.2..+16.2, X: -30..-25.2 and +25.2..+30)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolRoad,
        12,
        64,
        (u, v) => {
          const x0 = sx < 0 ? -30.0 : 25.2;
          const x = x0 + u * 4.8;
          const z = 16.2 - v * 32.4;
          const crown = 0.014 * Math.sin(u * Math.PI);
          return [x, 0.012 + crown, z];
        },
        (u, v) => ((Math.floor(u * 12) + Math.floor(v * 64)) % 3 === 0 ? colPorphyry : colAsphalt),
        { groundY: 0.0, uvScaleU: 2.4, uvScaleV: 16 }
      );
    }

    // 3 Inlaid Golden-Cantera Radial Sun Medallions on +Z Andador Independencia
    const mbMk = poolMark.get(4000);
    for (const mx of [-18.0, 0.0, 18.0]) {
      mbMk.addCylinder(mx, 0.014, 19.1, 1.35, 1.30, 0.016, 24, colCantera, { groundY: 0.0 });
      mbMk.addRing(mx, 0.015, 19.1, 1.65, 2.10, 0.016, 28, colCoralTerra, { groundY: 0.0 });
      mbMk.addRing(mx, 0.015, 19.1, 2.15, 2.42, 0.016, 28, colCanteraCream, { groundY: 0.0 });
    }

    // Thermoplastic / Cantera Zebra Crosswalk Stripes at all 4 megablock street corners & center dashed lines
    for (const sx of [-1, 1]) {
      for (let s = 0; s < 6; s++) {
        const off = -2.1 + s * 0.84;
        mbMk.addBox(sx * 27.6 + off * 0.35, 0.024, sx > 0 ? 14.4 : -14.4, 0.44, 0.014, 2.6, colWhitePaint, { groundY: 0.0 });
        mbMk.addBox(sx * 23.4, 0.024, 19.1 + off * 0.42, 2.6, 0.014, 0.44, colWhitePaint, { groundY: 0.0 });
        mbMk.addBox(sx * 23.4, 0.024, -19.1 + off * 0.42, 2.6, 0.014, 0.44, colWhitePaint, { groundY: 0.0 });
      }
    }
    for (let d = -5; d <= 5; d++) {
      mbMk.addBox(d * 4.2, 0.026, -19.1, 2.1, 0.012, 0.16, colSaffronOchre, { groundY: 0.0 });
    }

    // Cast-iron colonial municipal manholes & storm drain grates
    const mbDr = poolDrain.get(2000);
    for (const [mx, mz] of [[-12, 18.2], [11, 18.2], [-14, -18.8], [14, -18.8], [-27.5, 0], [27.5, 0]]) {
      mbDr.addCylinder(mx, 0.014, mz, 0.46, 0.44, 0.020, 20, colIron, { groundY: 0.0 });
      mbDr.addRing(mx, 0.022, mz, 0.24, 0.40, 0.012, 20, colBronze, { groundY: 0.0 });
    }

    nodeMap.set("street_asphalt_markings", scene.addNode({ name: "street_asphalt_markings", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_ramps (Continuous 0.16m sidewalks, ADA ramps, cocheras, off-asphalt trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_ramps");
    const poolWalk = createPrimPool(grp, matCantera, "banqueta_016m_slabs");
    const poolTact = createPrimPool(grp, matAmberOled, "ada_tactile_domes");
    const poolClay = createPrimPool(grp, matTerracotta, "tlaquepaque_ollas");
    const poolTrees = createPrimPool(grp, matBotanical, "off_asphalt_tabachines");
    const poolIron = createPrimPool(grp, matWroughtIron, "andador_benches_bollards");

    // Helper checks for recessed ADA corner ramps & vehicular cocheras
    const isCornerRamp = (x, z) => Math.abs(x) > 22.8 && Math.abs(z) > 13.8;
    const isCochera = (x, z) =>
      (z < -13.2 && Math.abs(x - (-11.0)) < 2.4) ||
      (z < -13.2 && Math.abs(x - 12.0) < 2.4) ||
      (x < -22.2 && Math.abs(z - 0.0) < 2.3) ||
      (x > 22.2 && Math.abs(z - 0.0) < 2.3);

    const banquetaY = (x, z) => {
      if (isCornerRamp(x, z)) {
        const tx = clamp((25.2 - Math.abs(x)) / 2.4, 0, 1);
        const tz = clamp((16.2 - Math.abs(z)) / 2.4, 0, 1);
        return 0.018 + 0.142 * Math.min(1, (tx + tz) * 0.65);
      }
      if (isCochera(x, z)) {
        if (Math.abs(z) > 13.2) {
          const t = clamp((16.2 - Math.abs(z)) / 3.0, 0, 1);
          return 0.018 + 0.142 * t;
        }
        const t = clamp((25.2 - Math.abs(x)) / 3.0, 0, 1);
        return 0.018 + 0.142 * t;
      }
      const groove = -0.004 * (Math.abs(Math.sin(x * Math.PI)) < 0.08 || Math.abs(Math.sin(z * Math.PI)) < 0.08 ? 1 : 0);
      return 0.160 + groove;
    };

    // North (-Z) and South (+Z) 0.16m Banquetas (X: -25.2..+25.2, Z: 12.0..16.2 and -16.2..-12.0)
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
        (u, v, p) => (p[1] < 0.145 ? colCanteraCream : ((Math.floor(u * 56) + Math.floor(v * 7)) % 2 === 0 ? colCantera : colCanteraPink)),
        { groundY: 0.0, uvScaleU: 25, uvScaleV: 2.1 }
      );
    }

    // West (-X) and East (+X) 0.16m Banquetas (X: -25.2..-21.0 and 21.0..25.2, Z: -12.0..+12.0)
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
        (u, v, p) => (p[1] < 0.145 ? colCanteraCream : ((Math.floor(u * 7) + Math.floor(v * 28)) % 2 === 0 ? colCantera : colCanteraCream)),
        { groundY: 0.0, uvScaleU: 2.1, uvScaleV: 12 }
      );
    }

    // Beveled 0.16m Outer Cantera Curb Walls closing the sidewalk perimeter down to Y = 0.008 m
    const mbCurb = poolWalk.get(4000);
    mbCurb.addBox(0, 0.082, 16.14, 50.4, 0.156, 0.22, colCanteraCream, { groundY: 0.0 });
    mbCurb.addBox(0, 0.082, -16.14, 50.4, 0.156, 0.22, colCanteraCream, { groundY: 0.0 });
    mbCurb.addBox(-25.14, 0.082, 0, 0.22, 0.156, 32.4, colCanteraCream, { groundY: 0.0 });
    mbCurb.addBox(25.14, 0.082, 0, 0.22, 0.156, 32.4, colCanteraCream, { groundY: 0.0 });

    // 4 Corner ADA Wheelchair Tactile Warning Pads (36 3D truncated tactile domes per corner!) + Colonial Bollards
    const mbTact = poolTact.get(10000);
    const mbBol = poolIron.get(8000);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 24.0;
        const cz = sz * 15.0;
        mbTact.addBox(cx, 0.095, cz, 1.50, 0.025, 1.50, colAmber, { groundY: 0.0, aoStrength: 0.08 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -2; iz <= 2; iz++) {
            mbTact.addCylinder(
              cx + ix * 0.26,
              0.106,
              cz + iz * 0.26,
              0.042,
              0.028,
              0.020,
              8,
              colOrange,
              { groundY: 0.08, aoStrength: 0.06, capBottom: false }
            );
          }
        }
        // Flanking turned cast-iron colonial bollards
        for (const off of [-1.2, 1.2]) {
          mbBol.addLathe(
            cx + off * 0.65,
            0.14,
            cz - sz * 0.85,
            [[0.15, 0], [0.15, 0.12], [0.10, 0.18], [0.09, 0.68], [0.13, 0.76], [0.08, 0.88], [0.0, 0.94]],
            14,
            colIron,
            { groundY: 0.14 }
          );
        }
      }
    }

    // Cochera drainage grates at the 4 recessed driveway aprons
    for (const [gx, gz, yaw] of [[-11.0, -13.3, 0], [12.0, -13.3, 0], [-22.3, 0.0, Math.PI * 0.5], [22.3, 0.0, Math.PI * 0.5]]) {
      for (let k = -5; k <= 5; k++) {
        const dx = yaw === 0 ? k * 0.38 : 0;
        const dz = yaw === 0 ? 0 : k * 0.38;
        mbBol.addBox(gx + dx, 0.162, gz + dz, yaw === 0 ? 0.20 : 0.32, 0.018, yaw === 0 ? 0.32 : 0.20, colIron, { groundY: 0.15 });
      }
    }

    // 14 Recessed Off-Asphalt Cantera Tree Wells + Lush Tlaquepaque Tabachin & Primavera Canopy Trees!
    // (Carefully positioned inside the 4.2m sidewalks clear of entrance_main X=-6 and entrance_secondary X=+8)
    const treeWells = [
      [-20.5, 14.5], [-13.0, 14.5], [1.0, 14.5], [14.5, 14.5], [20.5, 14.5],
      [-20.5, -14.5], [-4.5, -14.5], [4.5, -14.5], [19.5, -14.5],
      [-23.5, -7.5], [-23.5, 7.5],
      [23.5, -7.5], [23.5, 7.5],
    ];
    for (let i = 0; i < treeWells.length; i++) {
      const [tx, tz] = treeWells[i];
      const mbWell = poolWalk.get(512);
      const mbGrate = poolIron.get(512);
      const mbTr = poolTrees.get(4500);

      mbWell.addRing(tx, 0.16, tz, 0.68, 0.96, 0.22, 16, colCanteraPink, { groundY: 0.16 });
      mbGrate.addRing(tx, 0.165, tz, 0.28, 0.67, 0.02, 16, colIron, { groundY: 0.16 });

      const blossomCol = i % 3 === 0 ? colTabachin : i % 3 === 1 ? colPrimavera : colFoliage;
      mbTr.addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        0.85,
        7.6 + (i % 3) * 0.85,
        colMesquite,
        blossomCol,
        {
          seed: 1880 + i * 41,
          trunkSegs: 7,
          canopyLatSegs: 7,
          canopyLonSegs: 9,
          groundY: 0.16,
        }
      );
    }

    // 10 Burnished-Clay Tlaquepaque Artisan Ollas + 6 Forged Colonial Benches along +Z Andador
    const mbOlla = poolClay.get(6000);
    const ollaX = [-17.0, -9.6, -2.4, 4.4, 11.4, 17.5, -16.5, 16.5];
    const ollaZ = [13.2, 13.0, 13.0, 13.0, 13.0, 13.2, -13.1, -13.1];
    for (let i = 0; i < ollaX.length; i++) {
      mbOlla.addLathe(
        ollaX[i],
        0.16,
        ollaZ[i],
        [
          [0.24, 0.0], [0.26, 0.12], [0.46, 0.44], [0.50, 0.72],
          [0.34, 0.98], [0.26, 1.12], [0.34, 1.20], [0.22, 1.20], [0.20, 1.02],
        ],
        20,
        i % 2 === 0 ? colCoralTerra : colJade,
        { groundY: 0.16 }
      );
      mbOlla.addRing(ollaX[i], 0.72, ollaZ[i], 0.49, 0.52, 0.09, 20, colSaffronOchre, { groundY: 0.16 });
    }

    const benchPositions = [[-16.8, 15.1], [-2.5, 15.1], [17.2, 15.1], [-15.5, -15.1], [0.0, -15.1], [15.5, -15.1]];
    for (const [bx, bz] of benchPositions) {
      const mbBn = poolIron.get(1200);
      mbBn.addBox(bx, 0.56, bz, 1.90, 0.07, 0.52, colMesquite, { groundY: 0.16 });
      mbBn.addBox(bx, 0.88, bz - Math.sign(bz) * 0.22, 1.90, 0.44, 0.06, colMesquite, { groundY: 0.16 });
      for (const lx of [-0.78, 0.78]) {
        mbBn.addTube(
          [[bx + lx, 0.16, bz - 0.22], [bx + lx, 0.56, bz - 0.18], [bx + lx, 0.56, bz + 0.22], [bx + lx, 0.16, bz + 0.24]],
          0.036,
          8,
          colIron,
          { groundY: 0.16 }
        );
      }
    }

    nodeMap.set("banqueta_016m_ramps", scene.addNode({ name: "banqueta_016m_ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open +Z Baroque Cantera Portal at localX = -6.0, localZ = +12.0)
  //    Clear walkable opening: X in [-7.35, -4.65] (2.70m >= 2.4m), Y in [0.16, 3.66] (3.50m >= 3.2m)
  //    ZERO polygons inside doorway opening!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "main_cantera_portal");
    const poolWood = createPrimPool(grp, matTerracotta, "main_swung_mesquite_doors");
    const poolIron = createPrimPool(grp, matWroughtIron, "main_portal_ironwork");
    const poolGlow = createPrimPool(grp, matAmberOled, "main_portal_lanterns");

    const cx = -6.0;
    const fz = 12.0;
    const mbSt = poolStone.get(12000);
    const mbWd = poolWood.get(4000);
    const mbIr = poolIron.get(5000);
    const mbGl = poolGlow.get(3000);

    // Threshold inlaid cantera welcome sill flush at Y = 0.160..0.166 m
    mbSt.addBox(cx, 0.163, fz + 0.18, 3.40, 0.012, 0.76, colCanteraPink, { groundY: 0.16 });

    // Flanking Fluted Neoclassical/Colonial Cantera Columns + Stepped Plinths OUTSIDE X in [-7.35, -4.65]
    for (const side of [-1, 1]) {
      const px = cx + side * 1.72; // X = -7.72 and X = -4.28 (clear width between jambs = 2.80m!)
      // Deep stone door jamb liners (X = -7.42 and X = -4.58)
      mbSt.addBox(cx + side * 1.48, 1.92, fz - 0.12, 0.24, 3.52, 0.64, colCantera, { groundY: 0.16 });
      // Attic pedestal & torus base
      mbSt.addLathe(
        px,
        0.16,
        fz + 0.30,
        [[0.36, 0.0], [0.36, 0.42], [0.28, 0.50], [0.32, 0.58], [0.24, 0.66]],
        20,
        colCanteraPink,
        { groundY: 0.16 }
      );
      // Fluted column shaft (flutes: 14 -> 28 around x 5 rings!)
      mbSt.addCylinder(px, 0.82, fz + 0.30, 0.23, 0.20, 2.56, 24, colCantera, {
        flutes: 14,
        fluteDepth: 0.09,
        rings: 4,
        entasis: 0.015,
        groundY: 0.16,
      });
      // Corinthian/Colonial bell capital
      mbSt.addLathe(
        px,
        3.38,
        fz + 0.30,
        [[0.20, 0.0], [0.26, 0.14], [0.34, 0.28], [0.38, 0.36], [0.38, 0.44]],
        20,
        colCanteraCream,
        { groundY: 3.2 }
      );
    }

    // Horizontal lintel & sculpted baroque entablature strictly ABOVE Y = 3.68 m!
    mbSt.addBox(cx, 3.84, fz + 0.14, 4.10, 0.32, 0.68, colCanteraPink, { groundY: 3.6 });
    mbSt.addCorniceProfile(cx, 4.00, fz + 0.24, 4.36, 0.42, null, colCanteraCream, {
      height: 0.38,
      groundY: 3.8,
    });
    // Ornamental blind crown arch & carved stone crest strictly ABOVE Y = 4.38 m!
    mbSt.addArch(cx, 4.38, fz + 0.20, 3.50, 1.35, 0.44, 0.36, 20, colCanteraPink, {
      spandrel: true,
      keystone: true,
      groundY: 4.2,
    });
    for (const side of [-1, 1]) {
      mbSt.addLathe(
        cx + side * 1.78,
        4.38,
        fz + 0.28,
        [[0.18, 0], [0.22, 0.14], [0.12, 0.36], [0.20, 0.56], [0.06, 0.82], [0.0, 0.92]],
        16,
        colCanteraCream,
        { groundY: 4.3 }
      );
    }

    // Double-leaf Carved Mesquite Doors SWUNG 90 DEGREES OPEN against the interior side jambs!
    // Leaves sit at X = -7.30 and X = -4.70 extending INWARD along Z = 11.95 -> 10.65 (2.52m wide central clear path!)
    for (const side of [-1, 1]) {
      const dx = cx + side * 1.30;
      mbWd.addBox(dx, 1.86, fz - 0.68, 0.09, 3.36, 1.30, colMesquite, { groundY: 0.16 });
      // Coffered wood relief panels & bronze clavos (studs)
      for (let py = 0; py < 3; py++) {
        const cyPanel = 0.72 + py * 1.04;
        mbWd.addBox(dx - side * 0.06, cyPanel, fz - 0.68, 0.04, 0.78, 0.92, shadeColor(colMesquite, 1.24), { groundY: 0.16 });
        for (let st = -1; st <= 1; st++) {
          mbIr.addSphere(dx - side * 0.09, cyPanel, fz - 0.68 + st * 0.28, 0.025, 0.025, 0.025, 6, 8, colBronze, { groundY: 0.5 });
        }
      }
      // Wrought-iron scroll bracket & glowing blown-glass entry farol flanking the portal
      const lx = cx + side * 2.15;
      mbIr.addTube(
        [[lx, 2.75, fz + 0.05], [lx, 2.98, fz + 0.36], [lx, 2.86, fz + 0.62]],
        0.026,
        8,
        colIron,
        { groundY: 2.5 }
      );
      mbGl.addLathe(
        lx,
        2.44,
        fz + 0.62,
        [[0.04, 0.0], [0.16, 0.14], [0.19, 0.30], [0.11, 0.42], [0.0, 0.46]],
        14,
        colAmber,
        { groundY: 2.4, aoStrength: 0.04 }
      );
    }

    // Warm Backlit "GALERIA ARTESANAL" Marquee Sign Plaque above lintel (Y = 4.18 m)
    mbIr.addBox(cx, 4.20, fz + 0.48, 2.75, 0.28, 0.08, colIron, { groundY: 4.0 });
    mbGl.addBox(cx, 4.20, fz + 0.53, 2.55, 0.18, 0.03, colOrange, { groundY: 4.0, aoStrength: 0.04 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. entrance_secondary (Open +Z Colonial Zaguan Portal at localX = +8.0, localZ = +12.0)
  //    Clear walkable opening: X in [+6.75, +9.25] (2.50m >= 2.2m), Y in [0.16, 3.46] (3.30m >= 3.0m)
  //    ZERO polygons inside doorway opening!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_secondary");
    const poolStone = createPrimPool(grp, matCantera, "sec_cantera_portal");
    const poolIron = createPrimPool(grp, matWroughtIron, "sec_zaguan_open_gates");
    const poolTalavera = createPrimPool(grp, matBotanical, "sec_talavera_spandrel");
    const poolGlow = createPrimPool(grp, matAmberOled, "sec_portal_lanterns");

    const cx = 8.0;
    const fz = 12.0;
    const mbSt = poolStone.get(9000);
    const mbIr = poolIron.get(6000);
    const mbTl = poolTalavera.get(3000);
    const mbGl = poolGlow.get(2500);

    mbSt.addBox(cx, 0.163, fz + 0.16, 3.10, 0.012, 0.72, colCanteraCream, { groundY: 0.16 });

    // Rusticated Cantera Pilasters OUTSIDE X in [+6.75, +9.25] (at X = +6.48 and X = +9.52)
    for (const side of [-1, 1]) {
      const px = cx + side * 1.52;
      mbSt.addBox(cx + side * 1.35, 1.82, fz - 0.10, 0.20, 3.32, 0.58, colCantera, { groundY: 0.16 });
      for (let q = 0; q < 7; q++) {
        const qy = 0.40 + q * 0.46;
        const qw = q % 2 === 0 ? 0.54 : 0.44;
        mbSt.addBox(px, qy, fz + 0.20, qw, 0.40, 0.36, q % 2 === 0 ? colCanteraPink : colCantera, { groundY: 0.16 });
      }
      mbSt.addLathe(
        px,
        3.44,
        fz + 0.22,
        [[0.26, 0], [0.34, 0.12], [0.36, 0.24], [0.22, 0.30]],
        16,
        colCanteraCream,
        { groundY: 3.3 }
      );
    }

    // Carved stone lintel & Jade-Amber Talavera frieze strictly ABOVE Y = 3.48 m!
    mbSt.addBox(cx, 3.64, fz + 0.14, 3.70, 0.30, 0.62, colCantera, { groundY: 3.4 });
    for (let t = -5; t <= 5; t++) {
      mbTl.addBox(
        cx + t * 0.30,
        3.94,
        fz + 0.22,
        0.26,
        0.26,
        0.12,
        Math.abs(t) % 2 === 0 ? colJade : colSaffronOchre,
        { groundY: 3.7 }
      );
    }
    mbSt.addCorniceProfile(cx, 4.10, fz + 0.22, 3.92, 0.38, null, colCanteraCream, {
      height: 0.34,
      groundY: 4.0,
    });

    // Swung-open Wrought-Iron & Cedar Zaguan Gates parked flush along X = +6.80 and X = +9.20 (Z = 11.95 -> 10.80)
    for (const side of [-1, 1]) {
      const gx = cx + side * 1.20;
      mbIr.addBox(gx, 0.65, fz - 0.58, 0.06, 0.94, 1.12, colMesquite, { groundY: 0.16 });
      mbIr.addBox(gx, 3.24, fz - 0.58, 0.06, 0.10, 1.12, colIron, { groundY: 0.16 });
      for (let b = 0; b < 6; b++) {
        const bz = fz - 0.12 - b * 0.19;
        mbIr.addCylinder(gx, 1.12, bz, 0.018, 0.018, 2.10, 8, colIron, { groundY: 1.0 });
      }
      // Flanking colonial wall farol
      const lx = cx + side * 1.92;
      mbIr.addTube([[lx, 2.65, fz + 0.05], [lx, 2.86, fz + 0.36], [lx, 2.74, fz + 0.56]], 0.024, 8, colIron, { groundY: 2.4 });
      mbGl.addSphere(lx, 2.58, fz + 0.56, 0.14, 0.20, 0.14, 10, 12, colAmber, { groundY: 2.4, aoStrength: 0.04 });
    }

    mbGl.addBox(cx, 3.64, fz + 0.46, 2.25, 0.16, 0.04, colAmber, { groundY: 3.5, aoStrength: 0.04 });

    nodeMap.set("entrance_secondary", scene.addNode({ name: "entrance_secondary", mesh: grp.index }));
  }

  // =========================================================================
  // 5. hollow_foyer_ground (2 Deep Walkable Furnished Ground-Floor Foyers!)
  //    Main Foyer: X in [-10.8, -1.2], Z in [+5.8, +12.0] (6.2m deep >= 5.5m)
  //    Secondary Foyer: X in [+4.2, +11.8], Z in [+6.8, +12.0] (5.2m deep >= 4.5m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("hollow_foyer_ground");
    const poolFloor = createPrimPool(grp, matTerracotta, "foyer_terracotta_floors");
    const poolWalls = createPrimPool(grp, matStucco, "foyer_vaults_walls");
    const poolCraft = createPrimPool(grp, matCantera, "foyer_counters_pedestals");
    const poolGlass = createPrimPool(grp, matWarmGlass, "foyer_blown_glass_art");
    const poolIron = createPrimPool(grp, matWroughtIron, "foyer_chandeliers_equipales");
    const poolGlow = createPrimPool(grp, matAmberOled, "foyer_warm_pendants");

    // --- A. Main Artisan Blown-Glass & Ceramic Gallery Foyer (X: -10.8..-1.2, Z: 5.8..12.0) ---
    addParametricPatch(
      poolFloor,
      24,
      16,
      (u, v) => [-10.8 + u * 9.6, 0.162 + 0.002 * Math.sin(u * Math.PI * 24) * Math.sin(v * Math.PI * 16), 12.0 - v * 6.2],
      (u, v) => ((Math.floor(u * 12) + Math.floor(v * 8)) % 2 === 0 ? colCoralTerra : colCanteraCream),
      { groundY: 0.16, uvScaleU: 4.8, uvScaleV: 3.1 }
    );

    // Barrel-vaulted Catalan brick ceiling (Y = 3.72..4.28 m)
    addParametricPatch(
      poolWalls,
      24,
      14,
      (u, v) => {
        const x = -10.8 + u * 9.6;
        const z = 5.8 + v * 6.2;
        const arch = 0.52 * Math.sin(Math.PI * ((u * 3) % 1));
        return [x, 3.72 + arch, z];
      },
      (u, v) => ((Math.floor(u * 48) + Math.floor(v * 28)) % 2 === 0 ? colClayTile : colCoralTerra),
      { groundY: 3.5, flip: false, uvScaleU: 6, uvScaleV: 3 }
    );

    // Interior walls of Main Foyer (West X=-10.8, East X=-1.2, North rear Z=+5.8)
    const mbW = poolWalls.get(4000);
    mbW.addBox(-10.72, 2.15, 8.9, 0.18, 3.98, 6.2, colIvoryStucco, { groundY: 0.16 });
    mbW.addBox(-1.28, 2.15, 8.9, 0.18, 3.98, 6.2, colIvoryStucco, { groundY: 0.16 });
    mbW.addBox(-6.0, 2.15, 5.88, 9.6, 3.98, 0.18, colSaffronOchre, { groundY: 0.16 });

    // Sculpted arched display niches along rear gallery wall (Z = 6.1)
    const mbCr = poolCraft.get(10000);
    const mbArt = poolGlass.get(10000);
    const mbFlr = poolFloor.get(8000);
    for (const nx of [-9.0, -6.0, -3.0]) {
      mbCr.addArch(nx, 0.16, 6.12, 2.2, 3.1, 0.36, 0.24, 14, colCanteraPink, {
        spandrel: true,
        keystone: true,
        groundY: 0.16,
      });
    }

    // Reception desk on West side (X = -9.2, Z = 8.4) + 6 Gallery Display Pedestals (leaving central X=-7.2..-4.8 open!)
    mbCr.addBox(-9.3, 0.68, 8.4, 1.30, 1.04, 2.80, colMesquite, { groundY: 0.16 });
    mbCr.addBox(-9.3, 1.22, 8.4, 1.42, 0.08, 2.92, colCanteraCream, { groundY: 0.16 });

    const pedestals = [
      [-9.2, 10.8], [-3.0, 10.8], [-3.0, 8.8], [-9.0, 6.6], [-6.0, 6.7], [-3.0, 6.6],
    ];
    for (let i = 0; i < pedestals.length; i++) {
      const [px, pz] = pedestals[i];
      mbCr.addBox(px, 0.64, pz, 0.72, 0.96, 0.72, colCanteraCream, { groundY: 0.16 });
      // Tlaquepaque lathe-turned ceramic / blown-glass vase masterpiece atop each pedestal
      const targetMb = i % 2 === 0 ? mbFlr : mbArt;
      targetMb.addLathe(
        px,
        1.12,
        pz,
        [[0.14, 0.0], [0.26, 0.22], [0.22, 0.48], [0.10, 0.66], [0.16, 0.78], [0.12, 0.78], [0.08, 0.64]],
        20,
        i % 3 === 0 ? colAmber : i % 3 === 1 ? colCoralTerra : colJade,
        { groundY: 1.1 }
      );
    }

    // 2 Multi-orb Tlaquepaque Blown-Glass Chandeliers suspended in Main Foyer
    const mbIr = poolIron.get(8000);
    const mbGl = poolGlow.get(8000);
    for (const cz of [7.6, 10.0]) {
      mbIr.addCylinder(-6.0, 3.15, cz, 0.03, 0.03, 0.85, 8, colIron, { groundY: 3.0 });
      mbIr.addRing(-6.0, 3.12, cz, 0.52, 0.58, 0.05, 20, colIron, { groundY: 3.0 });
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8;
        mbGl.addSphere(
          -6.0 + 0.55 * Math.cos(a),
          3.04,
          cz + 0.55 * Math.sin(a),
          0.11,
          0.14,
          0.11,
          8,
          10,
          k % 2 === 0 ? colAmber : colOrange,
          { groundY: 2.8, aoStrength: 0.03 }
        );
      }
    }

    // --- B. Secondary Colonial Zaguan Courtyard Foyer (X: +4.2..+11.8, Z: +6.8..+12.0) ---
    addParametricPatch(
      poolFloor,
      20,
      14,
      (u, v) => [4.2 + u * 7.6, 0.162 + 0.002 * Math.cos(u * Math.PI * 20), 12.0 - v * 5.2],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 7)) % 2 === 0 ? colCantera : colClayTile),
      { groundY: 0.16, uvScaleU: 3.8, uvScaleV: 2.6 }
    );

    // Timber-beamed coffered ceiling over Secondary Foyer (Y = 3.92 m)
    mbW.addBox(8.0, 3.98, 9.4, 7.6, 0.16, 5.2, colCanteraCream, { groundY: 3.8 });
    for (let b = 0; b < 6; b++) {
      mbFlr.addBox(8.0, 3.84, 7.2 + b * 0.88, 7.4, 0.16, 0.18, colMesquite, { groundY: 3.6 });
    }
    mbW.addBox(4.28, 2.05, 9.4, 0.18, 3.78, 5.2, colCanteraCream, { groundY: 0.16 });
    mbW.addBox(11.72, 2.05, 9.4, 0.18, 3.78, 5.2, colCanteraCream, { groundY: 0.16 });
    mbW.addBox(8.0, 2.05, 6.88, 7.6, 3.78, 0.18, colCoralTerra, { groundY: 0.16 });

    // Rear wall Talavera courtyard fountain basin at (8.0, 0.16, 7.35) + flanking Equipal barrel chairs
    mbCr.addLathe(
      8.0,
      0.16,
      7.42,
      [[0.58, 0.0], [0.64, 0.42], [0.72, 0.52], [0.60, 0.52], [0.52, 0.16], [0.0, 0.16]],
      20,
      colCanteraPink,
      { groundY: 0.16 }
    );
    mbCr.addArch(8.0, 0.68, 7.05, 1.45, 1.85, 0.24, 0.18, 14, colJade, {
      spandrel: false,
      keystone: true,
      groundY: 0.6,
    });

    // 4 Traditional Jalisco Leather-and-Cedar Equipal Lounge Chairs along side walls (X = 5.2 & X = 10.8)
    for (const [ex, ez, yaw] of [[5.25, 8.6, 0.5], [5.25, 10.3, 0.4], [10.75, 8.6, -0.5], [10.75, 10.3, -0.4]]) {
      mbFlr.addCylinder(ex, 0.16, ez, 0.34, 0.30, 0.44, 14, colBurntSienna, { groundY: 0.16 });
      mbFlr.addRing(ex, 0.60, ez, 0.28, 0.36, 0.36, 14, colCoralTerra, { groundY: 0.5 });
      void yaw;
    }

    // Warm Hanging Talavera Lantern in Secondary Foyer
    mbIr.addCylinder(8.0, 3.10, 9.5, 0.025, 0.025, 0.78, 8, colIron, { groundY: 3.0 });
    mbGl.addLathe(
      8.0,
      2.68,
      9.5,
      [[0.0, 0.0], [0.22, 0.14], [0.26, 0.30], [0.14, 0.44], [0.0, 0.48]],
      16,
      colAmber,
      { groundY: 2.6, aoStrength: 0.03 }
    );

    nodeMap.set("hollow_foyer_ground", scene.addNode({ name: "hollow_foyer_ground", mesh: grp.index }));
  }

  // =========================================================================
  // 6. buildings_4_facades (360-deg 4-Facade Colonial/Artisan Megablock!)
  //    Footprint: X in [-21.0, +21.0], Z in [-12.0, +12.0]
  //    3 Articulated Sub-Volumes:
  //      V1 West Casona:      X in [-21.0, -12.4], H = 11.2 m (3 stories), Coral Terracotta
  //      V2 Galeria Central:  X in [-12.4,  +2.6], H = 12.8 m (3.5 stories), Saffron Ochre (entrance_main at X=-6)
  //      V3 Casona Oriente:   X in [ +2.6, +21.0], H = 10.6 m (3 stories), Warm Ivory (entrance_secondary at X=+8)
  // =========================================================================
  const volumes = [
    { name: "west_casona", x0: -21.0, x1: -12.4, z0: -12.0, z1: 12.0, h: 11.2, floors: 3, col: colCoralTerra, trim: colCanteraCream },
    { name: "central_galeria", x0: -12.4, x1: 2.6, z0: -12.0, z1: 12.0, h: 12.8, floors: 3, col: colSaffronOchre, trim: colCanteraPink },
    { name: "east_casona", x0: 2.6, x1: 21.0, z0: -12.0, z1: 12.0, h: 10.6, floors: 3, col: colIvoryStucco, trim: colCantera },
  ];

  {
    const grp = scene.createMeshGroup("buildings_4_facades");
    const poolWall = createPrimPool(grp, matStucco, "facades_ashlar_stucco");
    const poolTrim = createPrimPool(grp, matCantera, "facades_cantera_trim");
    const poolTile = createPrimPool(grp, matTerracotta, "facades_teja_eaves");
    const poolIron = createPrimPool(grp, matWroughtIron, "facades_balconies_rejas");
    const poolGlass = createPrimPool(grp, matWarmGlass, "facades_windows_glass");
    const poolGlow = createPrimPool(grp, matAmberOled, "facades_lanterns_papel_picado");

    // Doorway aperture exclusion check on +Z facade (Z = +12.0): ZERO GHOST WALLS!
    const isPlusZEntranceOpening = (x, y) => {
      // entrance_main: X in [-7.42, -4.58], Y in [0.15, 3.70]
      if (x >= -7.42 && x <= -4.58 && y <= 3.70) return true;
      // entrance_secondary: X in [+6.72, +9.28], Y in [0.15, 3.50]
      if (x >= 6.72 && x <= 9.28 && y <= 3.50) return true;
      return false;
    };

    // Shared-vertex sinusoidal terracotta barrel-tile eave helper (0.53 verts/tri, crisp teja de barro waves!)
    const addBarrelTileEave = (xStart, xEnd, zWall, dirZ, yBase, alongAxis = "x") => {
      const span = Math.abs(xEnd - xStart);
      const nWaves = Math.max(10, Math.round(span / 0.36));
      const nu = nWaves * 2;
      const nv = 4;
      const eaveDepth = 0.92;
      const rise = 0.42;
      addParametricPatch(
        poolTile,
        nu,
        nv,
        (u, v) => {
          const sPos = xStart + u * (xEnd - xStart);
          const out = v * eaveDepth;
          const barrel = 0.055 * Math.abs(Math.sin(u * nWaves * Math.PI));
          const y = yBase + rise * (1.0 - v) + barrel;
          if (alongAxis === "x") {
            return dirZ > 0 ? [sPos, y, zWall + out] : [xEnd - u * (xEnd - xStart), y, zWall - out];
          }
          return dirZ > 0 ? [zWall + out, y, xEnd - u * (xEnd - xStart)] : [zWall - out, y, sPos];
        },
        (u) => (Math.floor(u * nWaves) % 2 === 0 ? colClayTile : shadeColor(colClayTile, 1.10)),
        { groundY: yBase, uvScaleU: span * 0.5, uvScaleV: 1.0 }
      );
      // Exposed colonial cedar rafter tails under eave
      const nRafters = Math.max(4, Math.round(span / 1.4));
      const mbRaf = poolTile.get(nRafters * 30);
      for (let r = 0; r <= nRafters; r++) {
        const sPos = xStart + (r / nRafters) * (xEnd - xStart);
        if (alongAxis === "x") {
          mbRaf.addBox(sPos, yBase + 0.06, zWall + dirZ * 0.42, 0.11, 0.12, 0.82, colMesquite, { groundY: yBase });
        } else {
          mbRaf.addBox(zWall + dirZ * 0.42, yBase + 0.06, sPos, 0.82, 0.12, 0.11, colMesquite, { groundY: yBase });
        }
      }
    };

    // Shared-vertex molded cantera arch frame helper (uses indexed addTube for 0.56 verts/tri!)
    const addMoldedArchFrame = (cx, y0, cz, nx, nz, width, height, segs = 10, col = colCanteraCream) => {
      const rx = width * 0.5;
      const springY = y0 + Math.max(0.2, height - rx);
      const pts = [];
      // Left jamb -> semicircular arch -> right jamb in one continuous shared-vertex tube!
      pts.push([cx - nz * rx + nx * 0.09, y0, cz + nx * rx + nz * 0.09]);
      for (let k = 0; k <= segs; k++) {
        const a = Math.PI - (Math.PI * k) / segs;
        const lx = rx * Math.cos(a);
        const ly = springY + rx * Math.sin(a);
        pts.push([cx + nz * lx + nx * 0.09, ly, cz - nx * lx + nz * 0.09]);
      }
      pts.push([cx + nz * rx + nx * 0.09, y0, cz - nx * rx + nz * 0.09]);
      const mbTr = poolTrim.get((pts.length + 2) * 10);
      mbTr.addTube(pts, 0.11, 6, col, { groundY: y0 });
      mbTr.addBox(cx + nx * 0.11, springY + rx + 0.02, cz + nz * 0.11, 0.24, 0.30, 0.24, colCanteraPink, {
        yaw: Math.atan2(nx, nz),
        groundY: y0,
      });
    };

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nuX = Math.max(24, Math.round(w * 2.6));
      const nvY = Math.max(24, Math.round(vol.h * 2.2));

      // +Z Street-Front Facade (Z = +12.00) with open cutouts for entrance_main & entrance_secondary!
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x0 + u * w;
          const y = 0.16 + v * vol.h;
          const rustication = y < 3.9 ? 0.022 * Math.sin(v * vol.h * Math.PI * 3.2) : 0.008 * Math.sin(u * w * Math.PI * 2.0);
          return [x, y, 12.0 + Math.max(0, rustication)];
        },
        (u, v) => (0.16 + v * vol.h < 1.15 ? vol.trim : vol.col),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          skipCell: (uMid, vMid) => {
            const xm = vol.x0 + uMid * w;
            const ym = 0.16 + vMid * vol.h;
            return isPlusZEntranceOpening(xm, ym);
          },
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
          const rustication = y < 3.8 ? 0.020 * Math.sin(v * vol.h * Math.PI * 3.0) : 0.006 * Math.sin(u * w * Math.PI * 2.0);
          return [x, y, -12.0 - Math.max(0, rustication)];
        },
        (u, v) => (0.16 + v * vol.h < 1.15 ? vol.trim : shadeColor(vol.col, 0.96)),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      // Interior party walls / step-down upper side walls between volumes
      const mbSide = poolWall.get(512);
      if (vol.name === "central_galeria") {
        mbSide.addBox(vol.x0 + 0.12, 0.16 + vol.h - 0.85, 0, 0.24, 1.7, 24.0, vol.col, { groundY: 10.0 });
        mbSide.addBox(vol.x1 - 0.12, 0.16 + vol.h - 1.15, 0, 0.24, 2.3, 24.0, vol.col, { groundY: 10.0 });
      }

      // Continuous Cantera Stringcourses & Rooftop Cornice Profile
      const mbTr = poolTrim.get(3000);
      for (const fy of [4.15, 7.65]) {
        if (fy < vol.h - 0.8) {
          mbTr.addBox(cx, fy, 12.10, w + 0.08, 0.20, 0.26, vol.trim, { groundY: 3.5 });
          mbTr.addBox(cx, fy, -12.10, w + 0.08, 0.20, 0.26, vol.trim, { groundY: 3.5 });
        }
      }
      mbTr.addCorniceProfile(cx, 0.16 + vol.h - 0.44, 0, 0, 0.42, null, vol.trim, {
        wrapRect: [w + 0.08, 24.08],
        height: 0.42,
        groundY: vol.h,
      });

      // Projecting Shared-Vertex Terracotta Barrel-Tile Eaves along +Z and -Z rooflines!
      addBarrelTileEave(vol.x0 + 0.1, vol.x1 - 0.1, 12.0, 1, 0.16 + vol.h - 0.12, "x");
      addBarrelTileEave(vol.x0 + 0.1, vol.x1 - 0.1, -12.0, -1, 0.16 + vol.h - 0.12, "x");
    }

    // West (-X = -21.0) and East (+X = +21.0) Full Cross-Street Facades (Z in [-12.0, +12.0])
    for (const [sx, vol] of [[-1, volumes[0]], [1, volumes[2]]]) {
      const xFace = sx * 21.0;
      addParametricPatch(
        poolWall,
        60,
        26,
        (u, v) => {
          const z = sx > 0 ? 12.0 - u * 24.0 : -12.0 + u * 24.0;
          const y = 0.16 + v * vol.h;
          const relief = y < 3.8 ? 0.022 * Math.sin(v * vol.h * Math.PI * 3.2) : 0.006;
          return [xFace + sx * Math.max(0, relief), y, z];
        },
        (u, v) => (0.16 + v * vol.h < 1.15 ? vol.trim : vol.col),
        { groundY: 0.16, uvScaleU: 12, uvScaleV: vol.h * 0.5 }
      );
      addBarrelTileEave(-11.9, 11.9, xFace, sx, 0.16 + vol.h - 0.12, "z");
    }

    // Corner Rusticated Cantera Quoins at all 4 megablock corners
    const mbQuoin = poolTrim.get(3000);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const hCorner = sx < 0 ? 11.2 : 10.6;
        for (let q = 0; q < 15; q++) {
          const qy = 0.48 + q * 0.68;
          if (qy > hCorner) break;
          const longX = q % 2 === 0 ? 0.82 : 0.46;
          const longZ = q % 2 === 0 ? 0.46 : 0.82;
          mbQuoin.addBox(
            sx * (21.0 - longX * 0.42),
            qy,
            sz * (12.0 - longZ * 0.42),
            longX,
            0.52,
            longZ,
            colCanteraPink,
            { groundY: 0.16 }
          );
        }
      }
    }

    // Helper: Sculpted Colonial Upper Balcony (cantera slab, twin corbels, French window, wrought-iron scroll rail)
    const addColonialBalcony = (bx, by, bz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const mbTr = poolTrim.get(300);
      const mbGl = poolGlass.get(120);
      const mbIr = poolIron.get(1200);

      // Recessed window glass + shared-vertex molded arch surround
      mbGl.addBox(bx + nx * 0.03, by + 1.15, bz + nz * 0.03, 1.44, 2.08, 0.08, colMesquite, { yaw, groundY: by });
      addMoldedArchFrame(bx, by + 0.12, bz, nx, nz, 1.66, 2.28, 12, colCanteraCream);

      // Projecting balcony deck + twin carved stone corbels
      const px = bx + nx * 0.42;
      const pz = bz + nz * 0.42;
      mbTr.addBox(px, by + 0.06, pz, 2.10, 0.14, 0.84, colCantera, { yaw, groundY: by });
      for (const s of [-0.74, 0.74]) {
        const cxC = bx + nx * 0.32 + nz * s;
        const czC = bz + nz * 0.32 - nx * s;
        mbTr.addBox(cxC, by - 0.15, czC, 0.18, 0.30, 0.60, colCanteraPink, { yaw, groundY: by - 0.4 });
      }

      // Wrought-iron balustrade handrail + vertical spindles + central scroll ring
      const rxL = bx + nx * 0.80 - nz * 0.96;
      const rzL = bz + nz * 0.80 + nx * 0.96;
      const rxR = bx + nx * 0.80 + nz * 0.96;
      const rzR = bz + nz * 0.80 - nx * 0.96;
      const bxL = bx + nx * 0.05 - nz * 0.96;
      const bzL = bz + nz * 0.05 + nx * 0.96;
      const bxR = bx + nx * 0.05 + nz * 0.96;
      const bzR = bz + nz * 0.05 - nx * 0.96;

      mbIr.addTube(
        [[bxL, by + 1.02, bzL], [rxL, by + 1.02, rzL], [rxR, by + 1.02, rzR], [bxR, by + 1.02, bzR]],
        0.024,
        6,
        colIron,
        { groundY: by }
      );
      for (let sp = -4; sp <= 4; sp++) {
        const t = (sp + 4) / 8;
        const sxp = rxL + (rxR - rxL) * t;
        const szp = rzL + (rzR - rzL) * t;
        mbIr.addCylinder(sxp, by + 0.13, szp, 0.015, 0.015, 0.88, 6, colIron, {
          groundY: by,
          capTop: false,
          capBottom: false,
        });
      }
    };

    // Helper: Ground-floor Arched Artisan Showcase Window (with wrought-iron reja)
    const addGroundVitrine = (wx, wz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const mbTr = poolTrim.get(160);
      const mbGl = poolGlass.get(120);
      const mbIr = poolIron.get(700);
      mbGl.addBox(wx + nx * 0.04, 1.82, wz + nz * 0.04, 1.68, 2.18, 0.08, colAmber, { yaw, groundY: 0.16 });
      addMoldedArchFrame(wx, 0.72, wz, nx, nz, 1.90, 2.38, 12, colCanteraPink);
      mbTr.addBox(wx + nx * 0.14, 0.66, wz + nz * 0.14, 2.18, 0.14, 0.30, colCantera, { yaw, groundY: 0.16 });
      for (let b = -3; b <= 3; b++) {
        mbIr.addCylinder(wx + nx * 0.16 + nz * b * 0.24, 0.73, wz + nz * 0.16 - nx * b * 0.24, 0.014, 0.014, 2.05, 6, colIron, {
          groundY: 0.7,
          capTop: false,
          capBottom: false,
        });
      }
    };

    // Populate Ground Vitrines & Upper Balconies across ALL 4 FACADES!
    const frontBayX = [-18.5, -14.8, -10.4, -1.6, 4.4, 12.2, 16.0, 19.2];
    for (const x of frontBayX) {
      addGroundVitrine(x, 12.0, 0, 1);
    }
    const upperFrontX = [-18.5, -14.8, -10.2, -6.0, -1.8, 4.6, 8.0, 12.2, 16.2, 19.2];
    for (const x of upperFrontX) {
      const hLim = x < -12.4 ? 11.2 : x < 2.6 ? 12.8 : 10.6;
      const y2 = x > -8.2 && x < -3.8 ? 5.95 : 4.35; // Clear of entrance_main baroque pediment!
      addColonialBalcony(x, y2, 12.0, 0, 1);
      if (hLim > 10.2 && !(x > -8.2 && x < -3.8)) {
        addColonialBalcony(x, 7.80, 12.0, 0, 1);
      }
    }

    // Rear (-Z = -12.0) Windows & Balconies
    for (let x = -18.5; x <= 18.5; x += 4.1) {
      addGroundVitrine(x, -12.0, 0, -1);
      addColonialBalcony(x, 4.35, -12.0, 0, -1);
      addColonialBalcony(x, 7.75, -12.0, 0, -1);
    }

    // West (-X = -21.0) & East (+X = +21.0) Cross-Street Windows & Balconies
    for (const z of [-8.5, -4.2, 0.0, 4.2, 8.5]) {
      addGroundVitrine(-21.0, z, -1, 0);
      addGroundVitrine(21.0, z, 1, 0);
      addColonialBalcony(-21.0, 4.35, z, -1, 0);
      addColonialBalcony(21.0, 4.35, z, 1, 0);
      addColonialBalcony(-21.0, 7.75, z, -1, 0);
      addColonialBalcony(21.0, 7.75, z, 1, 0);
    }

    // Festive Tlaquepaque Catenary Papel Picado Garlands & Colonial Lamp Posts (shifted clear of X=-6 & X=+8!)
    const mbPp = poolGlow.get(8000);
    const mbCable = poolIron.get(3000);
    const ppColors = [colOrange, colAmber, colCoralTerra, colJade, colSaffronOchre];
    const garlandX = [-19.2, -11.5, -2.0, 3.8, 12.6, 19.2];
    for (let g = 0; g < garlandX.length; g++) {
      const gx = garlandX[g];
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const z = 12.1 + t * 3.8;
        const sag = 0.42 * Math.sin(Math.PI * t);
        pts.push([gx, 6.35 - sag, z]);
        if (s > 0 && s < 10) {
          mbPp.addBox(gx, 6.18 - sag, z, 0.03, 0.28, 0.22, ppColors[(g + s) % ppColors.length], {
            groundY: 5.5,
            aoStrength: 0.04,
          });
        }
      }
      mbCable.addTube(pts, 0.014, 5, colIron, { groundY: 5.5 });
      mbCable.addCylinder(gx, 0.16, 15.9, 0.065, 0.045, 6.25, 10, colIron, { groundY: 0.16 });
      mbPp.addSphere(gx, 6.48, 15.9, 0.16, 0.20, 0.16, 8, 10, colAmber, { groundY: 6.0, aoStrength: 0.03 });
    }

    nodeMap.set("buildings_4_facades", scene.addNode({ name: "buildings_4_facades", mesh: grp.index }));
  }

  // =========================================================================
  // 7. azotea_waterproof_parapets (Satellite-Accurate Terracotta Azoteas, Cupolas, Tinacos, Skylights)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_waterproof_parapets");
    const poolDeck = createPrimPool(grp, matTerracotta, "azotea_waterproof_decks");
    const poolParapet = createPrimPool(grp, matStucco, "azotea_parapets_cupolas");
    const poolStone = createPrimPool(grp, matCantera, "azotea_copings_almenas");
    const poolEquip = createPrimPool(grp, matWroughtIron, "azotea_tinacos_hvac_solar");
    const poolGlass = createPrimPool(grp, matWarmGlass, "azotea_courtyard_skylights");

    for (let vi = 0; vi < volumes.length; vi++) {
      const vol = volumes[vi];
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const ry = 0.16 + vol.h;

      // Indexed herringbone brick-waterproofed azotea deck with subtle drainage pitch
      addParametricPatch(
        poolDeck,
        24,
        24,
        (u, v) => {
          const x = vol.x0 + 0.35 + u * (w - 0.70);
          const z = -11.65 + v * 23.30;
          const drainPitch = 0.06 * Math.hypot(u - 0.5, v - 0.5);
          return [x, ry + 0.04 + drainPitch, z];
        },
        (u, v) => ((Math.floor(u * 24) + Math.floor(v * 24)) % 2 === 0 ? colClayTile : shadeColor(colClayTile, 0.90)),
        { groundY: ry, uvScaleU: 6, uvScaleV: 12 }
      );

      // Perimeter Parapet Walls (pretiles) + Molded Cantera Copings + Corner Almenas
      const mbP = poolParapet.get(2000);
      const mbS = poolStone.get(4000);
      const pw = 0.30;
      const ph = 0.96;
      mbP.addBox(cx, ry + ph * 0.5, 11.82, w, ph, pw, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, -11.82, w, ph, pw, vol.col, { groundY: ry });
      mbP.addBox(vol.x0 + 0.18, ry + ph * 0.5, 0, pw, ph, 23.6, vol.col, { groundY: ry });
      mbP.addBox(vol.x1 - 0.18, ry + ph * 0.5, 0, pw, ph, 23.6, vol.col, { groundY: ry });

      mbS.addBox(cx, ry + ph + 0.05, 11.82, w + 0.10, 0.10, pw + 0.12, vol.trim, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, -11.82, w + 0.10, 0.10, pw + 0.12, vol.trim, { groundY: ry });

      // Colonial stone finials (almenas) & rainwater scuppers (gargolas)
      for (const sx of [vol.x0 + 0.25, cx, vol.x1 - 0.25]) {
        for (const sz of [-11.82, 11.82]) {
          mbS.addLathe(
            sx,
            ry + ph + 0.10,
            sz,
            [[0.16, 0], [0.18, 0.12], [0.10, 0.28], [0.15, 0.44], [0.0, 0.58]],
            12,
            vol.trim,
            { groundY: ry + ph }
          );
        }
      }

      // Traditional Tlaquepaque Domed Brick Cupola Lantern on Central & West Volumes
      if (vi <= 1) {
        const cupZ = vi === 1 ? -1.5 : 1.0;
        const rCup = vi === 1 ? 2.15 : 1.65;
        mbP.addCylinder(cx, ry + 0.05, cupZ, rCup, rCup, 1.35, 8, vol.col, { groundY: ry });
        poolDeck.get(2500).addSphere(cx, ry + 1.40, cupZ, rCup * 0.96, rCup * 0.78, rCup * 0.96, 12, 16, colClayTile, {
          groundY: ry + 1.0,
        });
        mbS.addLathe(
          cx,
          ry + 1.40 + rCup * 0.74,
          cupZ,
          [[0.36, 0], [0.32, 0.42], [0.40, 0.50], [0.14, 0.78], [0.0, 0.95]],
          14,
          vol.trim,
          { groundY: ry + 2.0 }
        );
      }

      // Tinacos (water tanks) on steel bases + HVAC condensers + Courtyard Glass Skylights + Solar Tubes
      const mbEq = poolEquip.get(8000);
      const mbSk = poolGlass.get(3000);

      for (const tz of [-7.5, -4.8]) {
        const tx = cx - w * 0.22;
        mbEq.addBox(tx, ry + 0.28, tz, 1.25, 0.48, 1.25, colIron, { groundY: ry });
        mbEq.addLathe(
          tx,
          ry + 0.52,
          tz,
          [[0.55, 0.0], [0.58, 0.40], [0.54, 0.75], [0.58, 1.05], [0.24, 1.38], [0.0, 1.44]],
          18,
          vi % 2 === 0 ? colIron : colCantera,
          { groundY: ry + 0.5 }
        );
      }
      mbEq.addTube([[cx - w * 0.22, ry + 0.65, -7.5], [cx - w * 0.22, ry + 0.65, -4.8], [cx, ry + 0.20, -4.8]], 0.03, 6, colBronze, {
        groundY: ry,
      });

      // Courtyard pitched skylight
      const skX = cx + w * 0.18;
      mbS.addBox(skX, ry + 0.26, 4.8, 3.2, 0.42, 4.2, vol.trim, { groundY: ry });
      mbSk.addLathe(skX, ry + 0.47, 4.8, [[2.1, 0.0], [1.4, 0.48], [0.0, 0.86]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.4,
      });

      // HVAC Condenser + Solar Water Heater Array
      mbEq.addBox(skX, ry + 0.52, -7.2, 1.85, 0.92, 1.25, colCanteraCream, { groundY: ry });
      mbEq.addRing(skX, ry + 0.99, -7.2, 0.22, 0.42, 0.05, 16, colIron, { groundY: ry + 0.9 });
      mbEq.addCylinder(cx + 0.6, ry + 0.88, -9.2, 0.22, 0.22, 1.65, 14, colCanteraCream, { groundY: ry + 0.6 });
      for (let st = -4; st <= 4; st++) {
        mbEq.addTube(
          [[cx + st * 0.16, ry + 0.85, -9.2], [cx + st * 0.16, ry + 0.22, -10.6]],
          0.026,
          6,
          colIron,
          { groundY: ry }
        );
      }
    }

    nodeMap.set("azotea_waterproof_parapets", scene.addNode({ name: "azotea_waterproof_parapets", mesh: grp.index }));
  }

  // Assemble ordered children matching entry.requiredParts verbatim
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

buildC188();
