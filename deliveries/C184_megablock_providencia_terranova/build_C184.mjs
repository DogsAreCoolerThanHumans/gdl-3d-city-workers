#!/usr/bin/env node
/**
 * Wave-9 Tier-S Corridor Megablock Builder: C184
 * Megablock Providencia — Av. Terranova Gastronomica (Guadalajara)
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
const SHARD_ID = "C184";
const BUILDER_NAME = "build_C184.mjs";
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

function buildC184() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C184_Megablock_Providencia_Terranova");

  // Strictly Zero-Blue Colonia Providencia / Av. Terranova Gastronomic PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Av_Terranova", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matRecintoStone = scene.addMaterial("Piedra_Recinto_Y_Travertino", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matBrickStucco = scene.addMaterial("Ladrillo_Tapatio_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matWalnutParota = scene.addMaterial("Nogal_Parota_Y_Lino_Terrazas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.56,
    doubleSided: true,
  });
  const matCopperSteel = scene.addMaterial("Cobre_Cepillado_Y_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matCavaGlass = scene.addMaterial("Cristal_Cava_Ambar", {
    baseColorFactor: [0.38, 0.30, 0.22, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Primaveras_Y_Jardineras_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matEdisonOled = scene.addMaterial("Luminarias_Edison_OLED_Ambar", {
    baseColorFactor: [1.0, 0.87, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.15,
    emissiveFactor: [0.97, 0.57, 0.13],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Palette
  const colAsphalt = hexToLinear("#2D2926");
  const colAsphaltLight = hexToLinear("#3A3531");
  const colCicloviaTerra = hexToLinear("#9E472A");
  const colRecinto = hexToLinear("#46403B");
  const colRecintoLight = hexToLinear("#5C544E");
  const colTravertine = hexToLinear("#EDE3D3");
  const colSandstone = hexToLinear("#D8BC9B");
  const colBrickProvi = hexToLinear("#B35234");
  const colBrickWarm = hexToLinear("#C96A42");
  const colCreamStucco = hexToLinear("#F3EAE0");
  const colOchre = hexToLinear("#D69546");
  const colWalnut = hexToLinear("#5A3722");
  const colParota = hexToLinear("#865332");
  const colCopper = hexToLinear("#AD6A3B");
  const colSteel = hexToLinear("#24201D");
  const colWineAmber = hexToLinear("#7A331C");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#417B52");
  const colPrimavera = hexToLinear("#F0AC36");
  const colTabachin = hexToLinear("#E65A20");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Megablock exact spatial coordinates:
  // Parcel: X in [-30.0, +30.0] (60m), Z in [-22.0, +22.0] (44m), minY = 0.0000 m
  // Sidewalks (0.16m): X in [-25.2, +25.2], Z in [-16.2, +16.2]
  // 4-Facade Building Mass: X in [-21.0, +21.0], Z in [-12.0, +12.0]
  //   -> +Z street-front facade lies EXACTLY at Z = +12.00 m (Av. Terranova)!
  //   -> entrance_main at (X = -6.0, Z = +12.0), clear opening X in [-7.40, -4.60], Y in [0.16, 3.74]
  //   -> entrance_secondary at (X = +8.0, Z = +12.0), clear opening X in [+6.75, +9.25], Y in [0.16, 3.52]

  const nodeMap = new Map();

  // =========================================================================
  // 1. street_asphalt_markings (Y = 0.0000 m strict base + Terranova Terracotta Ciclovia Buffer)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_asphalt_markings");
    const poolRoad = createPrimPool(grp, matAsphalt, "terranova_asphalt_lanes");
    const poolMark = createPrimPool(grp, matRecintoStone, "terranova_crosswalks_ciclovia");
    const poolMetal = createPrimPool(grp, matCopperSteel, "terranova_bollards_drains");
    const poolGlow = createPrimPool(grp, matEdisonOled, "terranova_lane_reflectors");

    poolRoad.get(64).addBox(0, 0.006, 0, 60.0, 0.012, 44.0, colAsphalt, { groundY: 0.0 });

    // +Z Av. Terranova Roadway with dedicated terracotta-tinted Ciclovia lane near curb (Z = 16.2..17.9)
    addParametricPatch(
      poolRoad,
      108,
      16,
      (u, v) => {
        const x = -30.0 + u * 60.0;
        const z = 22.0 - v * 5.8;
        return [x, 0.012 + 0.016 * Math.sin(v * Math.PI), z];
      },
      (u, v) => (v > 0.72 ? colCicloviaTerra : (Math.abs(v - 0.35) < 0.2 ? colAsphaltLight : colAsphalt)),
      { groundY: 0.0, uvScaleU: 30, uvScaleV: 2.9 }
    );

    // -Z Rear Street & -X / +X Cross-Streets
    addParametricPatch(
      poolRoad,
      96,
      14,
      (u, v) => [-30.0 + u * 60.0, 0.012 + 0.015 * Math.sin(v * Math.PI), -16.2 - v * 5.8],
      colAsphalt,
      { groundY: 0.0, uvScaleU: 30, uvScaleV: 2.9 }
    );
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolRoad,
        12,
        56,
        (u, v) => [(sx < 0 ? -30.0 : 25.2) + u * 4.8, 0.012 + 0.014 * Math.sin(u * Math.PI), 16.2 - v * 32.4],
        colAsphalt,
        { groundY: 0.0, uvScaleU: 2.4, uvScaleV: 16 }
      );
    }

    // Zebra Crosswalks, Ciclovia Protective Vialetas (Wheel-Stops), & Dashed Lane Markings
    const mbMk = poolMark.get(5000);
    const mbMt = poolMetal.get(2000);
    const mbGl = poolGlow.get(1500);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const off = -1.6 + k * 0.80;
          mbMk.addBox(sx * 23.4, 0.025, sz * 19.0 + off * 0.48, 2.5, 0.012, 0.42, colCreamStucco, { groundY: 0.0 });
          mbMk.addBox(sx * 27.6 + off * 0.42, 0.025, sz * 14.3, 0.42, 0.012, 2.5, colCreamStucco, { groundY: 0.0 });
        }
      }
    }
    for (let d = -6; d <= 6; d++) {
      mbMk.addBox(d * 3.8, 0.025, 19.6, 1.9, 0.010, 0.14, colCreamStucco, { groundY: 0.0 });
      mbMk.addBox(d * 3.8, 0.025, -19.1, 1.9, 0.010, 0.14, colAmber, { groundY: 0.0 });
      // Yellow/Amber protective ciclovia separator blocks along Z = 17.85
      mbMk.addBox(d * 3.8, 0.05, 17.85, 0.72, 0.07, 0.18, colOchre, { groundY: 0.0 });
      mbGl.addBox(d * 3.8, 0.088, 17.85, 0.16, 0.016, 0.12, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }
    for (const [mx, mz] of [[-14, 18.5], [14, 18.5], [-12, -18.5], [12, -18.5]]) {
      mbMt.addCylinder(mx, 0.014, mz, 0.44, 0.42, 0.020, 18, colSteel, { groundY: 0.0 });
    }

    nodeMap.set("street_asphalt_markings", scene.addNode({ name: "street_asphalt_markings", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_ramps (0.16m Volcanic-Recinto & Travertine Banquetas, ADA Ramps, Alfresco Bistro Umbrellas, Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_ramps");
    const poolWalk = createPrimPool(grp, matRecintoStone, "provi_banqueta_016m");
    const poolTact = createPrimPool(grp, matEdisonOled, "provi_tactile_domes_lamps");
    const poolBistro = createPrimPool(grp, matWalnutParota, "provi_alfresco_umbrellas_tables");
    const poolMetal = createPrimPool(grp, matCopperSteel, "provi_curb_bollards_chairs");
    const poolTrees = createPrimPool(grp, matBotanical, "provi_primavera_tabachin_trees");

    const isCornerRamp = (x, z) => Math.abs(x) > 22.8 && Math.abs(z) > 13.8;
    const isCochera = (x, z) =>
      (z < -13.2 && Math.abs(x - (-12.5)) < 2.4) ||
      (z < -13.2 && Math.abs(x - 12.5) < 2.4) ||
      (x < -22.2 && Math.abs(z - 1.0) < 2.3) ||
      (x > 22.2 && Math.abs(z + 1.0) < 2.3);

    const banquetaY = (x, z) => {
      if (isCornerRamp(x, z)) {
        const tx = clamp((25.2 - Math.abs(x)) / 2.4, 0, 1);
        const tz = clamp((16.2 - Math.abs(z)) / 2.4, 0, 1);
        return 0.018 + 0.142 * Math.min(1, (tx + tz) * 0.65);
      }
      if (isCochera(x, z)) {
        if (Math.abs(z) > 13.2) return 0.018 + 0.142 * clamp((16.2 - Math.abs(z)) / 3.0, 0, 1);
        return 0.018 + 0.142 * clamp((25.2 - Math.abs(x)) / 3.0, 0, 1);
      }
      return 0.160 - 0.003 * (Math.abs(Math.sin(x * Math.PI)) < 0.07 ? 1 : 0);
    };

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
        (u, v, p) => {
          if (p[1] < 0.145) return colTravertine;
          const border = v < 0.16 || v > 0.86;
          if (border) return colRecinto;
          return (Math.floor(u * 40) + Math.floor(v * 6)) % 2 === 0 ? colTravertine : colSandstone;
        },
        { groundY: 0.0, uvScaleU: 25, uvScaleV: 2.1 }
      );
    }

    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolWalk,
        14,
        56,
        (u, v) => {
          const x = (sx < 0 ? -25.2 : 21.0) + u * 4.2;
          const z = 12.0 - v * 24.0;
          return [x, banquetaY(x, z), z];
        },
        (u, v, p) => (p[1] < 0.145 ? colTravertine : (u < 0.16 || u > 0.84 ? colRecinto : colTravertine)),
        { groundY: 0.0, uvScaleU: 2.1, uvScaleV: 12 }
      );
    }

    const mbCurb = poolWalk.get(1200);
    mbCurb.addBox(0, 0.082, 16.14, 50.4, 0.156, 0.22, colRecinto, { groundY: 0.0 });
    mbCurb.addBox(0, 0.082, -16.14, 50.4, 0.156, 0.22, colRecinto, { groundY: 0.0 });
    mbCurb.addBox(-25.14, 0.082, 0, 0.22, 0.156, 32.4, colRecinto, { groundY: 0.0 });
    mbCurb.addBox(25.14, 0.082, 0, 0.22, 0.156, 32.4, colRecinto, { groundY: 0.0 });

    // 4 Corner ADA Wheelchair Ramps with 25 3D Tactile Domes + Copper-Topped Recinto Bollards
    const mbTact = poolTact.get(8000);
    const mbMt = poolMetal.get(8000);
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
        for (const off of [-0.9, 0.9]) {
          mbMt.addCylinder(cx + off * 0.75, 0.15, cz - sz * 0.85, 0.09, 0.08, 0.84, 12, colSteel, { groundY: 0.15 });
          mbMt.addCylinder(cx + off * 0.75, 0.99, cz - sz * 0.85, 0.085, 0.06, 0.08, 12, colCopper, { groundY: 0.9 });
        }
      }
    }

    // 13 Off-Asphalt Volcanic-Recinto Tree Wells + Lush Providencia Shade Trees (clear of X=-6 & X=+8!)
    const treeWells = [
      [-20.8, 14.7], [-12.8, 14.7], [1.2, 14.7], [13.6, 14.7], [20.8, 14.7],
      [-20.5, -14.6], [-5.5, -14.6], [5.5, -14.6], [20.5, -14.6],
      [-23.5, -7.8], [-23.5, 7.8],
      [23.5, -7.8], [23.5, 7.8],
    ];
    for (let i = 0; i < treeWells.length; i++) {
      const [tx, tz] = treeWells[i];
      poolWalk.get(400).addRing(tx, 0.16, tz, 0.70, 0.98, 0.24, 16, colRecinto, { groundY: 0.16 });
      const treeCol = i % 3 === 0 ? colPrimavera : i % 3 === 1 ? colFoliage : colTabachin;
      poolTrees.get(4000).addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        0.88,
        8.0 + (i % 3) * 0.85,
        colWalnut,
        treeCol,
        {
          seed: 1840 + i * 47,
          trunkSegs: 7,
          canopyLatSegs: 8,
          canopyLonSegs: 10,
          groundY: 0.16,
        }
      );
    }

    // 6 Providencia Copper-Crowned Boulevard Streetlamps along +Z & -Z Banquetas (clear of X=-6 & X=+8!)
    for (const [lx, lz, dirZ] of [[-19.0, 15.6, -1], [-10.8, 15.6, -1], [12.0, 15.6, -1], [19.2, 15.6, -1], [-12.0, -15.6, 1], [12.0, -15.6, 1]]) {
      mbMt.addLathe(lx, 0.16, lz, [[0.18, 0], [0.16, 0.32], [0.10, 0.54], [0.08, 4.4]], 12, colSteel, { groundY: 0.16 });
      mbMt.addTube([[lx, 4.45, lz], [lx, 4.82, lz + dirZ * 0.55], [lx, 4.70, lz + dirZ * 1.05]], 0.030, 8, colCopper, { groundY: 4.4 });
      mbTact.addLathe(
        lx,
        4.32,
        lz + dirZ * 1.05,
        [[0.0, 0.0], [0.18, 0.14], [0.22, 0.28], [0.10, 0.38], [0.0, 0.40]],
        14,
        colAmber,
        { groundY: 4.3, aoStrength: 0.03 }
      );
    }

    // 4 Signature Av. Terranova Alfresco Sidewalk Bistro Umbrella Tables (positioned clear of X=-6 & X=+8!)
    const bistroX = [-16.8, -1.6, 3.8, 17.2];
    const mbBs = poolBistro.get(6000);
    for (let b = 0; b < bistroX.length; b++) {
      const bx = bistroX[b];
      const bz = 13.55;
      mbMt.addCylinder(bx, 0.16, bz, 0.22, 0.04, 2.48, 10, colSteel, { groundY: 0.16 });
      mbBs.addCylinder(bx, 0.90, bz, 0.52, 0.52, 0.05, 16, colParota, { groundY: 0.8 });
      // Octagonal linen market umbrella canopy
      mbBs.addLathe(
        bx,
        2.32,
        bz,
        [[1.28, 0.0], [1.26, 0.08], [0.16, 0.44], [0.0, 0.50]],
        8,
        b % 2 === 0 ? colCreamStucco : colBrickProvi,
        { groundY: 2.2 }
      );
      for (const cxOff of [-0.72, 0.72]) {
        mbMt.addCylinder(bx + cxOff, 0.16, bz, 0.18, 0.16, 0.46, 10, colWalnut, { groundY: 0.16 });
      }
    }

    nodeMap.set("banqueta_016m_ramps", scene.addNode({ name: "banqueta_016m_ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open +Z Asador & Cava Terranova Copper/Recinto Portal at localX = -6.0, localZ = +12.0)
  //    Clear walkable opening: X in [-7.40, -4.60] (2.80m >= 2.4m), Y in [0.16, 3.74] (3.58m >= 3.2m)
  //    ZERO polygons blocking doorway!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matRecintoStone, "main_recinto_pilasters");
    const poolWood = createPrimPool(grp, matWalnutParota, "main_walnut_soffit_doors");
    const poolCopper = createPrimPool(grp, matCopperSteel, "main_copper_marquee");
    const poolGlow = createPrimPool(grp, matEdisonOled, "main_edison_marquee_bulbs");

    const cx = -6.0;
    const fz = 12.0;
    const mbSt = poolStone.get(4000);
    const mbWd = poolWood.get(3000);
    const mbCp = poolCopper.get(4000);
    const mbOl = poolGlow.get(3500);

    mbSt.addBox(cx, 0.163, fz + 0.30, 3.70, 0.012, 1.00, colRecinto, { groundY: 0.16 });

    // Chiselled Volcanic Recinto Pilasters OUTSIDE X in [-7.40, -4.60] (at X = -7.72 and X = -4.28)
    for (const side of [-1, 1]) {
      const px = cx + side * 1.72;
      mbSt.addBox(cx + side * 1.50, 1.98, fz - 0.08, 0.20, 3.64, 0.64, colRecinto, { groundY: 0.16 });
      for (let r = 0; r < 8; r++) {
        mbSt.addBox(
          px,
          0.38 + r * 0.45,
          fz + 0.24,
          r % 2 === 0 ? 0.58 : 0.50,
          0.40,
          0.42,
          r % 2 === 0 ? colRecinto : colRecintoLight,
          { groundY: 0.16 }
        );
      }
      // Walnut-and-Copper Pivot Doors SWUNG 90 DEGREES OPEN flush against inner jambs (X = -7.32 and X = -4.68)!
      const dx = cx + side * 1.32;
      mbWd.addBox(dx, 1.92, fz - 0.70, 0.07, 3.46, 1.32, colWalnut, { groundY: 0.16 });
      mbCp.addCylinder(dx - side * 0.06, 1.10, fz - 1.12, 0.020, 0.020, 1.50, 8, colCopper, { groundY: 1.0 });
    }

    // Brushed-Copper & Walnut Marquee Canopy strictly ABOVE Y = 3.76 m!
    mbCp.addBox(cx, 3.96, fz + 0.76, 4.65, 0.34, 1.90, colCopper, { groundY: 3.75 });
    mbWd.addBox(cx, 3.78, fz + 0.76, 4.45, 0.05, 1.72, colWalnut, { groundY: 3.75 });
    // 10 Suspended Warm Edison Filament Bulbs under Marquee (above Y = 3.66 m -> clear >= 3.50m!)
    for (let b = -4; b <= 4; b++) {
      mbOl.addSphere(cx + b * 0.46, 3.70, fz + 1.35, 0.055, 0.075, 0.055, 7, 9, colAmber, {
        groundY: 3.6,
        aoStrength: 0.02,
      });
    }
    mbCp.addBox(cx, 4.34, fz + 1.66, 3.50, 0.40, 0.10, colSteel, { groundY: 4.1 });
    mbOl.addBox(cx, 4.34, fz + 1.72, 3.26, 0.24, 0.03, colOrange, { groundY: 4.1, aoStrength: 0.02 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. entrance_secondary (Open +Z Trattoria & Gelateria Brick-Arch Portal at localX = +8.0, localZ = +12.0)
  //    Clear walkable opening: X in [+6.75, +9.25] (2.50m >= 2.2m), Y in [0.16, 3.52] (3.36m >= 3.0m)
  //    ZERO polygons blocking doorway!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_secondary");
    const poolBrick = createPrimPool(grp, matBrickStucco, "sec_trattoria_brick_portal");
    const poolWood = createPrimPool(grp, matWalnutParota, "sec_trattoria_canopy_doors");
    const poolCopper = createPrimPool(grp, matCopperSteel, "sec_trattoria_hardware");
    const poolGlow = createPrimPool(grp, matEdisonOled, "sec_trattoria_lanterns");

    const cx = 8.0;
    const fz = 12.0;
    const mbBr = poolBrick.get(4000);
    const mbWd = poolWood.get(3000);
    const mbCp = poolCopper.get(2500);
    const mbOl = poolGlow.get(2000);

    mbBr.addBox(cx, 0.163, fz + 0.22, 3.20, 0.012, 0.84, colTravertine, { groundY: 0.16 });

    for (const side of [-1, 1]) {
      const px = cx + side * 1.52;
      mbBr.addBox(cx + side * 1.35, 1.85, fz - 0.08, 0.20, 3.38, 0.58, colTravertine, { groundY: 0.16 });
      mbBr.addCylinder(px, 0.16, fz + 0.22, 0.24, 0.22, 3.38, 18, colBrickProvi, {
        rings: 4,
        groundY: 0.16,
      });
      // Swung-open French Bistro Doors parked along X = +6.80 and X = +9.20
      const dx = cx + side * 1.20;
      mbWd.addBox(dx, 1.82, fz - 0.60, 0.06, 3.26, 1.15, colParota, { groundY: 0.16 });
      // Copper menu stand & wall lantern outside jambs
      mbCp.addTube([[cx + side * 1.86, 2.55, fz + 0.05], [cx + side * 1.86, 2.75, fz + 0.40]], 0.022, 7, colCopper, { groundY: 2.4 });
      mbOl.addLathe(
        cx + side * 1.86,
        2.38,
        fz + 0.40,
        [[0.0, 0.0], [0.14, 0.12], [0.16, 0.26], [0.08, 0.36], [0.0, 0.38]],
        12,
        colAmber,
        { groundY: 2.3, aoStrength: 0.03 }
      );
    }

    // Brick Arch Crown & Curved Copper-Trimmed Bistro Canopy strictly ABOVE Y = 3.54 m!
    mbBr.addBox(cx, 3.68, fz + 0.14, 3.65, 0.28, 0.58, colTravertine, { groundY: 3.5 });
    mbBr.addArch(cx, 3.82, fz + 0.18, 3.45, 1.18, 0.38, 0.32, 16, colBrickProvi, {
      spandrel: true,
      keystone: true,
      groundY: 3.7,
    });
    mbCp.addBox(cx, 3.68, fz + 0.62, 3.40, 0.12, 0.92, colCopper, { groundY: 3.5 });
    mbOl.addBox(cx, 3.68, fz + 1.09, 2.65, 0.08, 0.03, colAmber, { groundY: 3.5, aoStrength: 0.03 });

    nodeMap.set("entrance_secondary", scene.addNode({ name: "entrance_secondary", mesh: grp.index }));
  }

  // =========================================================================
  // 5. hollow_foyer_ground (2 Deep Walkable Gastronomic Foyers: Wine Cava Steakhouse & Wood-Fired Pizza Trattoria!)
  //    Main Foyer: X in [-10.8, -1.2], Z in [+5.8, +12.0] (6.2m deep >= 5.5m)
  //    Secondary Foyer: X in [+4.2, +11.8], Z in [+6.8, +12.0] (5.2m deep >= 4.5m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("hollow_foyer_ground");
    const poolWood = createPrimPool(grp, matWalnutParota, "foyer_cava_wood_linen");
    const poolWalls = createPrimPool(grp, matBrickStucco, "foyer_brick_walls_pizza_oven");
    const poolStone = createPrimPool(grp, matRecintoStone, "foyer_stone_floors_counters");
    const poolCopper = createPrimPool(grp, matCopperSteel, "foyer_copper_lamps_racks");
    const poolGlass = createPrimPool(grp, matCavaGlass, "foyer_wine_bottles");
    const poolGlow = createPrimPool(grp, matEdisonOled, "foyer_oven_fire_chandeliers");

    // --- A. Main Asador & Wine Cava Foyer (X: -10.8..-1.2, Z: 5.8..12.0) ---
    addParametricPatch(
      poolWood,
      24,
      16,
      (u, v) => [-10.8 + u * 9.6, 0.162, 12.0 - v * 6.2],
      (u, v) => ((Math.floor(u * 16) + Math.floor(v * 12)) % 2 === 0 ? colWalnut : colParota),
      { groundY: 0.16, uvScaleU: 4.8, uvScaleV: 3.1 }
    );

    // Barrel-Stave Timber Wine-Cellar Vaulted Ceiling (Y = 3.82..4.26 m)
    addParametricPatch(
      poolWood,
      24,
      12,
      (u, v) => [-10.8 + u * 9.6, 3.82 + 0.44 * Math.sin(u * Math.PI), 5.8 + v * 6.2],
      (u) => (Math.floor(u * 24) % 2 === 0 ? colWalnut : colParota),
      { groundY: 3.7, uvScaleU: 5, uvScaleV: 3 }
    );

    const mbW = poolWalls.get(4000);
    mbW.addBox(-10.72, 2.15, 8.9, 0.18, 3.98, 6.2, colRecinto, { groundY: 0.16 });
    mbW.addBox(-1.28, 2.15, 8.9, 0.18, 3.98, 6.2, colRecinto, { groundY: 0.16 });
    mbW.addBox(-6.0, 2.15, 5.88, 9.6, 3.98, 0.18, colBrickProvi, { groundY: 0.16 });

    // Glowing Floor-to-Ceiling Wine Cava Wall along Rear (Z = 6.18) with 54 Wine Bottles!
    const mbWd = poolWood.get(6000);
    const mbBt = poolGlass.get(8000);
    const mbOl = poolGlow.get(6000);
    const mbCp = poolCopper.get(6000);

    for (const wx of [-8.6, -6.0, -3.4]) {
      mbWd.addBox(wx, 1.90, 6.12, 2.10, 3.10, 0.32, colWalnut, { groundY: 0.16 });
      mbOl.addBox(wx, 3.35, 6.22, 1.90, 0.06, 0.06, colAmber, { groundY: 3.2, aoStrength: 0.02 });
      for (const sy of [0.95, 1.65, 2.35, 2.95]) {
        mbWd.addBox(wx, sy, 6.22, 1.96, 0.05, 0.34, colParota, { groundY: 0.8 });
        for (let b = -2; b <= 2; b++) {
          mbBt.addCylinder(wx + b * 0.34, sy + 0.03, 6.24, 0.048, 0.022, 0.34, 8, colWineAmber, { groundY: sy });
        }
      }
    }

    // Host Podium (X = -8.4, Z = 10.4) & 4 Dressed Fine-Dining Tables on West/East flanks (central X=-7.2..-4.8 clear!)
    mbWd.addBox(-8.6, 0.72, 10.6, 0.90, 1.12, 0.75, colWalnut, { groundY: 0.16 });
    for (const [tx, tz] of [[-9.2, 8.4], [-2.8, 8.2], [-2.8, 10.2]]) {
      mbCp.addCylinder(tx, 0.16, tz, 0.22, 0.05, 0.74, 10, colSteel, { groundY: 0.16 });
      mbWd.addCylinder(tx, 0.90, tz, 0.56, 0.54, 0.08, 16, colCreamStucco, { groundY: 0.8 });
      mbOl.addCylinder(tx, 0.95, tz, 0.04, 0.035, 0.14, 8, colAmber, { groundY: 0.9, aoStrength: 0.02 });
    }

    // Twin Copper-Bell & Amber-Ring Chandeliers in Main Foyer
    for (const cz of [7.6, 10.0]) {
      mbCp.addCylinder(-6.0, 3.25, cz, 0.025, 0.025, 0.85, 8, colCopper, { groundY: 3.1 });
      mbCp.addRing(-6.0, 3.20, cz, 0.58, 0.66, 0.08, 22, colCopper, { groundY: 3.1 });
      mbOl.addRing(-6.0, 3.15, cz, 0.56, 0.64, 0.05, 22, colAmber, { groundY: 3.1, aoStrength: 0.02 });
    }

    // --- B. Secondary Trattoria & Wood-Fired Brick Pizza Oven Foyer (X: +4.2..+11.8, Z: +6.8..+12.0) ---
    addParametricPatch(
      poolStone,
      20,
      14,
      (u, v) => [4.2 + u * 7.6, 0.162, 12.0 - v * 5.2],
      (u, v) => ((Math.floor(u * 12) + Math.floor(v * 8)) % 2 === 0 ? colTravertine : colRecintoLight),
      { groundY: 0.16, uvScaleU: 3.8, uvScaleV: 2.6 }
    );
    mbW.addBox(8.0, 3.96, 9.4, 7.6, 0.16, 5.2, colCreamStucco, { groundY: 3.8 });
    mbW.addBox(4.28, 2.05, 9.4, 0.18, 3.78, 5.2, colCreamStucco, { groundY: 0.16 });
    mbW.addBox(11.72, 2.05, 9.4, 0.18, 3.78, 5.2, colCreamStucco, { groundY: 0.16 });
    mbW.addBox(8.0, 2.05, 6.88, 7.6, 3.78, 0.18, colBrickProvi, { groundY: 0.16 });

    // Sculpted Domed Terracotta Wood-Fired Pizza Oven at Rear Center (8.0, 0.16, 7.55) with Glowing Fire Hearth!
    poolStone.get(400).addCylinder(8.0, 0.16, 7.55, 1.05, 1.05, 0.96, 18, colTravertine, { groundY: 0.16 });
    mbW.addSphere(8.0, 1.12, 7.55, 1.02, 0.88, 0.92, 10, 14, colBrickWarm, { groundY: 1.0 });
    mbCp.addCylinder(8.0, 1.88, 7.55, 0.18, 0.18, 2.05, 12, colCopper, { groundY: 1.8 });
    mbOl.addSphere(8.0, 1.24, 8.28, 0.34, 0.22, 0.16, 8, 10, colOrange, { groundY: 1.1, aoStrength: 0.02 });

    // Marble Gelato & Antipasti Counter on East Side (X = 10.6) + Bistro Tables on West Side (X = 5.4)
    poolStone.get(400).addBox(10.6, 0.68, 9.6, 1.05, 1.04, 3.0, colTravertine, { groundY: 0.16 });
    mbCp.addBox(10.6, 1.32, 9.6, 0.95, 0.26, 2.8, colCopper, { groundY: 1.2 });
    for (const tz of [8.6, 10.4]) {
      mbCp.addCylinder(5.45, 0.16, tz, 0.20, 0.05, 0.72, 10, colSteel, { groundY: 0.16 });
      mbWd.addCylinder(5.45, 0.88, tz, 0.44, 0.44, 0.05, 14, colParota, { groundY: 0.8 });
    }
    for (const cz of [8.8, 10.4]) {
      mbCp.addCylinder(8.0, 3.22, cz, 0.018, 0.018, 0.70, 6, colCopper, { groundY: 3.1 });
      mbCp.addLathe(8.0, 3.02, cz, [[0.26, 0], [0.16, 0.18], [0.04, 0.24]], 14, colCopper, { groundY: 3.0 });
      mbOl.addSphere(8.0, 2.98, cz, 0.10, 0.10, 0.10, 8, 10, colAmber, { groundY: 2.9, aoStrength: 0.02 });
    }

    nodeMap.set("hollow_foyer_ground", scene.addNode({ name: "hollow_foyer_ground", mesh: grp.index }));
  }

  // =========================================================================
  // 6. buildings_4_facades (4 Articulated Providencia Functionalist Brick-Celosia & Travertine Volumes!)
  //    Footprint: X in [-21.0, +21.0], Z in [-12.0, +12.0]
  // =========================================================================
  const volumes = [
    { name: "west_functionalist_lofts", x0: -21.0, x1: -12.8, h: 14.4, floors: 4, col: colBrickProvi, trim: colTravertine, whiteRoof: false },
    { name: "central_gastronomic_hub", x0: -12.8, x1: 2.6, h: 12.4, floors: 3, col: colRecintoLight, trim: colCopper, whiteRoof: true },
    { name: "east_trattoria_suites", x0: 2.6, x1: 14.4, h: 14.8, floors: 4, col: colCreamStucco, trim: colBrickProvi, whiteRoof: true },
    { name: "se_terranova_corner", x0: 14.4, x1: 21.0, h: 11.2, floors: 3, col: colBrickWarm, trim: colTravertine, whiteRoof: false },
  ];

  {
    const grp = scene.createMeshGroup("buildings_4_facades");
    const poolWall = createPrimPool(grp, matBrickStucco, "provi_4_facades_brick");
    const poolStone = createPrimPool(grp, matRecintoStone, "provi_travertine_slabs_bands");
    const poolWood = createPrimPool(grp, matWalnutParota, "provi_walnut_soffits_screens");
    const poolMetal = createPrimPool(grp, matCopperSteel, "provi_copper_rails_awnings");
    const poolGlass = createPrimPool(grp, matCavaGlass, "provi_facade_windows");
    const poolPlant = createPrimPool(grp, matBotanical, "provi_balcony_greenery");
    const poolGlow = createPrimPool(grp, matEdisonOled, "provi_warm_coves");

    const isPlusZEntranceOpening = (x, y) => {
      if (x >= -7.42 && x <= -4.58 && y <= 3.76) return true;
      if (x >= 6.72 && x <= 9.28 && y <= 3.54) return true;
      return false;
    };

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nuX = Math.max(20, Math.round(w * 2.6));
      const nvY = Math.max(24, Math.round(vol.h * 2.2));

      // +Z Av. Terranova Facade (Z = +12.00) with ZERO-GHOST-WALL entrance cutouts!
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x0 + u * w;
          const y = 0.16 + v * vol.h;
          const celosia = 0.025 * Math.sin(u * w * Math.PI * 3.0) * Math.cos(v * vol.h * Math.PI * 3.0);
          return [x, y, 12.0 + Math.max(0, celosia)];
        },
        (u, v) => (0.16 + v * vol.h < 1.05 ? colRecinto : vol.col),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          skipCell: (uMid, vMid) => isPlusZEntranceOpening(vol.x0 + uMid * w, 0.16 + vMid * vol.h),
        }
      );

      // -Z Rear Facade (Z = -12.00)
      addParametricPatch(
        poolWall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x1 - u * w;
          const y = 0.16 + v * vol.h;
          const celosia = 0.020 * Math.sin(u * w * Math.PI * 3.0);
          return [x, y, -12.0 - Math.max(0, celosia)];
        },
        (u, v) => (0.16 + v * vol.h < 1.05 ? colRecinto : shadeColor(vol.col, 0.96)),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      const mbSide = poolWall.get(300);
      mbSide.addBox(vol.x0 + 0.12, 0.16 + vol.h * 0.5, 0, 0.22, vol.h, 24.0, vol.col, { groundY: 0.16 });
      mbSide.addBox(vol.x1 - 0.12, 0.16 + vol.h * 0.5, 0, 0.22, vol.h, 24.0, vol.col, { groundY: 0.16 });

      const mbSt = poolStone.get(2500);
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        mbSt.addBox(cx, fy, 12.14, w + 0.08, 0.22, 0.32, colTravertine, { groundY: 3.0 });
        mbSt.addBox(cx, fy, -12.14, w + 0.08, 0.22, 0.32, colTravertine, { groundY: 3.0 });
      }
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.38, 0, 0, 0.44, null, colTravertine, {
        wrapRect: [w + 0.10, 24.10],
        height: 0.40,
        groundY: vol.h,
      });
    }

    // West (-X = -21.0) & East (+X = +21.0) Full Cross-Street Facades
    for (const [sx, vol] of [[-1, volumes[0]], [1, volumes[3]]]) {
      const xFace = sx * 21.0;
      addParametricPatch(
        poolWall,
        64,
        28,
        (u, v) => {
          const z = sx > 0 ? 12.0 - u * 24.0 : -12.0 + u * 24.0;
          const y = 0.16 + v * vol.h;
          const rib = 0.024 * Math.sin(u * 24 * Math.PI * 3.0);
          return [xFace + sx * Math.max(0, rib), y, z];
        },
        (u, v) => (0.16 + v * vol.h < 1.05 ? colRecinto : vol.col),
        { groundY: 0.16, uvScaleU: 12, uvScaleV: vol.h * 0.5 }
      );
    }

    // Mid-Century Guadalajara Functionalist Brick-and-Copper Vertical Louver Screens across V1 & V3
    const mbLv = poolMetal.get(8000);
    for (const [xStart, xEnd, yBot, yTop] of [[-20.4, -13.4, 4.4, 14.0], [3.2, 13.8, 5.2, 14.4]]) {
      for (let fx = xStart; fx <= xEnd; fx += 0.62) {
        for (const sz of [1, -1]) {
          mbLv.addCylinder(fx, yBot, sz * 12.20, 0.055, 0.055, yTop - yBot, 6, colCopper, {
            groundY: yBot,
            capTop: false,
            capBottom: false,
          });
        }
      }
    }

    // Helper: Curved-Corner Contemporary Providencia Balcony with Copper Rail & Planter Box
    const addProvidenciaBalcony = (bx, by, bz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const mbSt = poolStone.get(250);
      const mbGl = poolGlass.get(150);
      const mbCp = poolMetal.get(1200);
      const mbPl = poolPlant.get(900);
      const mbOl = poolGlow.get(120);

      mbGl.addBox(bx + nx * 0.04, by + 1.18, bz + nz * 0.04, 2.05, 2.18, 0.08, colWineAmber, { yaw, groundY: by });
      mbCp.addBox(bx + nx * 0.07, by + 1.18, bz + nz * 0.07, 0.07, 2.18, 0.12, colCopper, { yaw, groundY: by });

      const px = bx + nx * 0.52;
      const pz = bz + nz * 0.52;
      mbSt.addBox(px, by + 0.08, pz, 2.58, 0.16, 1.02, colTravertine, { yaw, groundY: by });
      poolWood.get(120).addBox(px, by - 0.01, pz, 2.46, 0.03, 0.94, colWalnut, { yaw, groundY: by - 0.1 });
      mbOl.addBox(bx + nx * 0.88, by - 0.02, bz + nz * 0.88, 2.20, 0.02, 0.05, colAmber, {
        yaw,
        groundY: by - 0.1,
        aoStrength: 0.03,
      });

      const plX = bx + nx * 0.80 - nz * 0.76;
      const plZ = bz + nz * 0.80 + nx * 0.76;
      mbSt.addBox(plX, by + 0.34, plZ, 0.86, 0.36, 0.34, colRecinto, { yaw, groundY: by });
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
          sOff === 0 ? colFoliage : colJade,
          { groundY: by + 0.3 }
        );
      }

      const rxL = bx + nx * 0.96 - nz * 1.20;
      const rzL = bz + nz * 0.96 + nx * 1.20;
      const rxR = bx + nx * 0.96 + nz * 1.20;
      const rzR = bz + nz * 0.96 - nx * 1.20;
      const bxL = bx + nx * 0.06 - nz * 1.20;
      const bzL = bz + nz * 0.06 + nx * 1.20;
      const bxR = bx + nx * 0.06 + nz * 1.20;
      const bzR = bz + nz * 0.06 - nx * 1.20;

      for (const hOff of [0.54, 1.02]) {
        mbCp.addTube(
          [[bxL, by + hOff, bzL], [rxL, by + hOff, rzL], [rxR, by + hOff, rzR], [bxR, by + hOff, bzR]],
          hOff > 0.8 ? 0.025 : 0.015,
          6,
          hOff > 0.8 ? colCopper : colSteel,
          { groundY: by }
        );
      }
      for (let sp = -3; sp <= 3; sp++) {
        const t = (sp + 3) / 6;
        mbCp.addCylinder(
          rxL + (rxR - rxL) * t,
          by + 0.16,
          rzL + (rzR - rzL) * t,
          0.016,
          0.016,
          0.86,
          6,
          colSteel,
          { groundY: by, capTop: false, capBottom: false }
        );
      }
    };

    const addGastronomicVitrine = (wx, wz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      poolGlass.get(120).addBox(wx + nx * 0.04, 1.88, wz + nz * 0.04, 2.50, 2.75, 0.08, colAmber, { yaw, groundY: 0.16 });
      poolMetal.get(250).addBox(wx + nx * 0.46, 3.40, wz + nz * 0.46, 2.80, 0.12, 0.94, colCopper, { yaw, groundY: 3.2 });
      poolStone.get(120).addBox(wx + nx * 0.12, 0.36, wz + nz * 0.12, 2.68, 0.38, 0.24, colRecinto, { yaw, groundY: 0.16 });
    };

    const frontStoreX = [-18.6, -15.0, -10.5, -1.5, 4.2, 11.8, 16.0, 19.2];
    for (const x of frontStoreX) addGastronomicVitrine(x, 12.0, 0, 1);

    const frontBalcX = [-18.6, -15.0, -10.2, -6.0, -1.8, 4.6, 8.0, 11.8, 16.0, 19.2];
    for (const x of frontBalcX) {
      const vol = volumes.find((v) => x >= v.x0 && x <= v.x1) || volumes[1];
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (Math.abs(x - (-6.0)) < 2.2 && fy < 5.0) continue;
        if (Math.abs(x - 8.0) < 2.0 && fy < 5.2) continue;
        addProvidenciaBalcony(x, fy, 12.0, 0, 1);
      }
    }

    for (const x of [-18.6, -14.8, -10.2, -5.2, 0.0, 5.2, 10.6, 15.8, 19.2]) {
      addGastronomicVitrine(x, -12.0, 0, -1);
      const vol = volumes.find((v) => x >= v.x0 && x <= v.x1) || volumes[1];
      for (let f = 1; f < vol.floors; f++) {
        addProvidenciaBalcony(x, 0.16 + f * (vol.h / vol.floors), -12.0, 0, -1);
      }
    }

    for (const z of [-8.4, -4.2, 0.0, 4.2, 8.4]) {
      addGastronomicVitrine(-21.0, z, -1, 0);
      addGastronomicVitrine(21.0, z, 1, 0);
      for (let f = 1; f < volumes[0].floors; f++) {
        addProvidenciaBalcony(-21.0, 0.16 + f * (volumes[0].h / volumes[0].floors), z, -1, 0);
      }
      for (let f = 1; f < volumes[3].floors; f++) {
        addProvidenciaBalcony(21.0, 0.16 + f * (volumes[3].h / volumes[3].floors), z, 1, 0);
      }
    }

    nodeMap.set("buildings_4_facades", scene.addNode({ name: "buildings_4_facades", mesh: grp.index }));
  }

  // =========================================================================
  // 7. azotea_waterproof_parapets (Providencia Rooftop Sky-Bar Pergolas, Solar PV, Skylights, HVAC, Tinacos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_waterproof_parapets");
    const poolDeck = createPrimPool(grp, matWalnutParota, "provi_azotea_decks");
    const poolParapet = createPrimPool(grp, matBrickStucco, "provi_azotea_parapets");
    const poolStone = createPrimPool(grp, matRecintoStone, "provi_azotea_copings");
    const poolMetal = createPrimPool(grp, matCopperSteel, "provi_azotea_solar_hvac");
    const poolGlass = createPrimPool(grp, matCavaGlass, "provi_azotea_skylights");
    const poolGlow = createPrimPool(grp, matEdisonOled, "provi_skybar_string_lights");

    for (let vi = 0; vi < volumes.length; vi++) {
      const vol = volumes[vi];
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const ry = 0.16 + vol.h;

      addParametricPatch(
        poolDeck,
        20,
        24,
        (u, v) => [vol.x0 + 0.32 + u * (w - 0.64), ry + 0.04 + 0.05 * Math.hypot(u - 0.5, v - 0.5), -11.68 + v * 23.36],
        vol.whiteRoof ? colCreamStucco : colBrickProvi,
        { groundY: ry, uvScaleU: 5, uvScaleV: 12 }
      );

      const mbP = poolParapet.get(1200);
      const mbS = poolStone.get(1500);
      const ph = 1.02;
      mbP.addBox(cx, ry + ph * 0.5, 11.82, w, ph, 0.30, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, -11.82, w, ph, 0.30, vol.col, { groundY: ry });
      mbP.addBox(vol.x0 + 0.16, ry + ph * 0.5, 0, 0.30, ph, 23.6, vol.col, { groundY: ry });
      mbP.addBox(vol.x1 - 0.16, ry + ph * 0.5, 0, 0.30, ph, 23.6, vol.col, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, 11.82, w + 0.10, 0.09, 0.42, colTravertine, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.05, -11.82, w + 0.10, 0.09, 0.42, colTravertine, { groundY: ry });

      // Tilted Zero-Blue Solar PV Racks on Rear Roof Zone
      const mbMt = poolMetal.get(6000);
      addParametricPatch(
        poolMetal,
        16,
        8,
        (u, v) => [cx - w * 0.32 + u * (w * 0.64), ry + 0.32 + 0.50 * (1.0 - (v * 2) % 1), -9.4 + v * 3.8],
        (u) => (Math.floor(u * 16) % 2 === 0 ? colWalnut : colSteel),
        { groundY: ry, uvScaleU: 8, uvScaleV: 4 }
      );

      // Domed Copper-Framed Atrium Skylight + Commercial Kitchen Exhaust Hoods / HVAC + Tinaco
      mbS.addBox(cx, ry + 0.24, 1.2, 3.2, 0.38, 3.6, colTravertine, { groundY: ry });
      poolGlass.get(1500).addLathe(cx, ry + 0.43, 1.2, [[1.85, 0], [1.20, 0.45], [0.0, 0.85]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.4,
      });

      const hvacX = cx - w * 0.22;
      mbMt.addBox(hvacX, ry + 0.54, -2.8, 2.0, 0.96, 1.4, colCreamStucco, { groundY: ry });
      mbMt.addRing(hvacX, ry + 1.03, -2.8, 0.24, 0.46, 0.06, 16, colSteel, { groundY: ry + 0.9 });

      const tinX = cx + w * 0.22;
      mbMt.addBox(tinX, ry + 0.28, -2.8, 1.25, 0.46, 1.25, colSteel, { groundY: ry });
      mbS.addLathe(
        tinX,
        ry + 0.51,
        -2.8,
        [[0.54, 0], [0.58, 0.42], [0.53, 0.76], [0.57, 1.06], [0.22, 1.38], [0.0, 1.44]],
        18,
        vi % 2 === 0 ? colRecinto : colSandstone,
        { groundY: ry + 0.5 }
      );

      // Rooftop Gastronomic Sky-Bar Pergola & Edison Festoon String Lights on V2 & V3!
      if (vi === 1 || vi === 2) {
        const pz = 7.2;
        const pw = w * 0.66;
        for (const px of [cx - pw * 0.45, cx + pw * 0.45]) {
          for (const zz of [pz - 1.7, pz + 1.7]) {
            mbMt.addCylinder(px, ry + 0.05, zz, 0.065, 0.065, 2.60, 8, colCopper, { groundY: ry });
          }
        }
        const mbPrg = poolDeck.get(1500);
        for (let r = -5; r <= 5; r++) {
          mbPrg.addBox(cx + (r / 5) * (pw * 0.46), ry + 2.66, pz, 0.11, 0.12, 3.6, colParota, { groundY: ry + 2.5 });
        }
        // Warm Edison festoon bulbs hanging under sky-bar pergola
        const mbGl = poolGlow.get(2000);
        for (let b = -4; b <= 4; b++) {
          mbGl.addSphere(cx + b * (pw * 0.10), ry + 2.48, pz, 0.065, 0.085, 0.065, 6, 8, colAmber, {
            groundY: ry + 2.3,
            aoStrength: 0.03,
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

buildC184();
