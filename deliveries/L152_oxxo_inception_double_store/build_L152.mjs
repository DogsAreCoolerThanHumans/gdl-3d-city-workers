#!/usr/bin/env node
/**
 * Wave-9 Tier-S Landmark Shard Builder: L152
 * Oxxo Inception Guadalajara — Iconic Corner Double-Store Meme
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
const SHARD_ID = "L152";
const BUILDER_NAME = "build_L152.mjs";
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.6));
      const dirShade = ny < -0.25 ? 0.70 : ny > 0.55 ? 1.03 : 0.96;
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

function buildL152() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L152_Oxxo_Inception_Double_Store");

  // Strictly Zero-Blue Iconic Red-Gold-Ivory Corner Store PBR Materials
  const matAsphaltStone = scene.addMaterial("Estacionamiento_Y_Banqueta_Esquina", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStoreTile = scene.addMaterial("Piso_Ceramico_Y_Muros_Tienda", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.54,
    doubleSided: true,
  });
  const matBrandFascia = scene.addMaterial("Marquesina_Rojo_Oro_Blanco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.36,
    doubleSided: true,
  });
  const matAluminumSteel = scene.addMaterial("Aluminio_Anaqueles_Y_Escaleras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matStoreGlass = scene.addMaterial("Escaparates_Y_Refrigeradores_Ambar", {
    baseColorFactor: [0.42, 0.36, 0.28, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matProductsFlora = scene.addMaterial("Productos_Y_Arbolado_Esquina", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.66,
    doubleSided: true,
  });
  const matWarmSignGlow = scene.addMaterial("Anuncios_Luminosos_Rojo_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.56, 0.12],
    doubleSided: true,
  });

  // Warm Zero-Blue Iconic Red & Gold Convenience Store Palette
  const colAsphalt = hexToLinear("#2F2B28");
  const colSidewalk = hexToLinear("#E5DDD0");
  const colFloorTile = hexToLinear("#EFE8DC");
  const colFloorCheck = hexToLinear("#DECDB6");
  const colBeigeBrick = hexToLinear("#D7C2A6");
  const colStoneBase = hexToLinear("#7E6B5B");
  const colBrandRed = hexToLinear("#C8281E");
  const colBrandGold = hexToLinear("#F5A623");
  const colBrandWhite = hexToLinear("#F7F2EA");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colAluminum = hexToLinear("#B8B0A4");
  const colSteelDark = hexToLinear("#2A2522");
  const colCoffeeWood = hexToLinear("#684127");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#437D53");
  const colPrimavera = hexToLinear("#F0AD38");

  // Exact Spatial Coordinates matching manifest.entrances[0] (localX: 0, localZ: 8, side: "+Z"):
  //   Corner Parcel & Head-In Parking Lot: X in [-18.0, +18.0], Z in [-14.0, +16.0], minY = 0.0000 m
  //   Level 1 Flagship Corner Store: X in [-12.0, +12.0], Z in [-8.0, +8.0], Y = 0.16..4.60 m
  //     -> +Z street-front storefront lies EXACTLY at Z = +8.00 m!
  //     -> entrance_main at (localX = 0.0, localZ = +8.0):
  //        100% OPEN double sliding-door portal: X in [-1.75, +1.75] (3.50m >= 2.8m) x Y in [0.16, 3.66] (3.50m >= 3.4m)!
  //        Leads unobstructed across the full 16.0m-deep stocked walkable store interior (Z = +8.0 -> -8.0, >= 6.0m)!
  //   Level 2 Stacked "Oxxo Inception Piso 2" Store: X in [-12.4, +12.4], Z in [-8.0, +7.2], Y = 4.60..9.00 m
  //     -> With wraparound cantilevered terrace walkway (Z = +7.2..+9.4) & open upper doorway!
  //   Level 3 Rooftop "Mini-Oxxo Express" Penthouse Pod: X in [-5.8, +5.8], Z in [-4.5, +3.5], Y = 9.00..12.30 m
  //   Plus Opposite-Corner Mirror Mini-Kiosk Booth on Forecourt Plaza (X = +12.5, Z = +12.2) facing the main store!

  const nodeMap = new Map();

  // =========================================================================
  // 1. walkable_floor_slab (Y = 0.0000 m Parking Apron, 0.16m Sidewalk/Ramp, L1 & L2 Store Floors, Helical Stair Tower)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const poolLot = createPrimPool(grp, matAsphaltStone, "oxxo_parking_sidewalks");
    const poolTile = createPrimPool(grp, matStoreTile, "oxxo_ceramic_store_floors");
    const poolSteel = createPrimPool(grp, matAluminumSteel, "oxxo_inception_exterior_stairs");

    // Strict Y = 0.0000..0.0120 m corner lot base plate (X: -18..+18, Z: -14..+16)
    poolLot.get(64).addBox(0, 0.006, 1.0, 36.0, 0.012, 30.0, colAsphalt, { groundY: 0.0 });

    // +Z Head-In Convenience Store Parking Apron (Z: +10.2..+16.0) & Striping + Yellow Wheel-Stop Bumpers
    addParametricPatch(
      poolLot,
      72,
      16,
      (u, v) => [-18.0 + u * 36.0, 0.012 + 0.010 * Math.sin(v * Math.PI), 16.0 - v * 5.8],
      colAsphalt,
      { groundY: 0.0, uvScaleU: 18, uvScaleV: 2.9 }
    );
    const mbLot = poolLot.get(4000);
    for (const px of [-13.5, -10.5, -7.5, -4.5, 4.5, 7.5]) {
      mbLot.addBox(px, 0.022, 13.0, 0.14, 0.010, 4.8, colBrandGold, { groundY: 0.0 });
      if (Math.abs(px) < 12.0) {
        mbLot.addBox(px + 1.5, 0.07, 10.85, 1.85, 0.11, 0.24, colBrandGold, { groundY: 0.0 });
      }
    }

    // 0.160m Raised Perimeter Banqueta & Central Accessible Entrance Ramp at X in [-2.4, +2.4], Z in [+8.0, +10.2]
    addParametricPatch(
      poolLot,
      72,
      10,
      (u, v) => {
        const x = -16.5 + u * 33.0;
        const z = 10.4 - v * 2.4;
        const inRamp = Math.abs(x) < 2.4 || Math.abs(x) > 14.5;
        if (inRamp && z > 8.8) {
          return [x, 0.016 + 0.144 * clamp((10.4 - z) / 1.6, 0, 1), z];
        }
        return [x, 0.160, z];
      },
      (u, v, p) => (p[1] < 0.145 ? colBrandWhite : colSidewalk),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 1.2 }
    );
    // Side & rear 0.16m sidewalks wrapping around the store
    mbLot.addBox(-14.2, 0.08, -1.0, 4.4, 0.16, 18.0, colSidewalk, { groundY: 0.0 });
    mbLot.addBox(14.2, 0.08, -1.0, 4.4, 0.16, 18.0, colSidewalk, { groundY: 0.0 });
    mbLot.addBox(0.0, 0.08, -9.8, 32.8, 0.16, 3.6, colSidewalk, { groundY: 0.0 });

    // Level 1 Ground-Floor Walkable Ceramic Tile Store Floor (X: -12.0..+12.0, Z: -8.0..+8.0, Y = 0.160 m)
    addParametricPatch(
      poolTile,
      48,
      36,
      (u, v) => [-12.0 + u * 24.0, 0.162, 8.0 - v * 16.0],
      (u, v) => ((Math.floor(u * 24) + Math.floor(v * 18)) % 2 === 0 ? colFloorTile : colFloorCheck),
      { groundY: 0.0, uvScaleU: 12, uvScaleV: 8 }
    );

    // Level 2 Stacked Store Floor + Cantilevered Panoramic Front Terrace Walkway (Y = 4.60 m)
    const mbTl = poolTile.get(4000);
    mbTl.addBox(0.0, 4.48, 0.6, 25.2, 0.28, 17.6, colSidewalk, { groundY: 4.3 });
    addParametricPatch(
      poolTile,
      48,
      36,
      (u, v) => [-12.4 + u * 24.8, 4.63, 9.2 - v * 17.2],
      (u, v, p) => (p[2] > 7.2 ? colSidewalk : ((Math.floor(u * 24) + Math.floor(v * 18)) % 2 === 0 ? colFloorTile : colFloorCheck)),
      { groundY: 4.5, uvScaleU: 12, uvScaleV: 8.6 }
    );

    // Level 3 Rooftop Plaza Slab for Mini-Store Tier 3 (Y = 9.00 m)
    mbTl.addBox(0.0, 8.90, -0.4, 24.8, 0.24, 15.6, colSidewalk, { groundY: 8.7 });

    // Exterior Helical Red-and-Steel Inception Staircase Tower on East Terrace (X = +14.2, Z = +2.0, Y = 0.16 -> 9.05 m)!
    const rx = 14.2;
    const rz = 2.0;
    const mbSt = poolSteel.get(8000);
    mbSt.addCylinder(rx, 0.16, rz, 0.55, 0.50, 9.4, 16, colBrandRed, { groundY: 0.16 });
    addParametricPatch(
      poolSteel,
      72,
      5,
      (u, v) => {
        const ang = u * 2.0 * TAU;
        const rad = 0.56 + v * 1.44;
        const step = 0.016 * Math.sin(u * 72 * Math.PI);
        return [rx + rad * Math.cos(ang), 0.18 + u * 8.85 + step, rz + rad * Math.sin(ang)];
      },
      (u) => (Math.floor(u * 36) % 2 === 0 ? colAluminum : colSteelDark),
      { groundY: 0.16, uvScaleU: 18, uvScaleV: 1.5 }
    );
    const railPts = [];
    for (let k = 0; k <= 56; k++) {
      const u = k / 56;
      const ang = u * 2.0 * TAU;
      railPts.push([rx + 2.0 * Math.cos(ang), 0.18 + u * 8.85 + 1.02, rz + 2.0 * Math.sin(ang)]);
    }
    mbSt.addTube(railPts, 0.042, 7, colBrandGold, { groundY: 0.16 });

    nodeMap.set("walkable_floor_slab", scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // =========================================================================
  // 2. primary_structure (3 Stacked Red-Brick/Beige-Stone Convenience Stores + Opposite Mini-Kiosk, 100% OPEN +Z Portal!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_structure");
    const poolWall = createPrimPool(grp, matStoreTile, "oxxo_3_tier_masonry_walls");
    const poolAlum = createPrimPool(grp, matAluminumSteel, "oxxo_storefront_mullions_rails");
    const poolGlass = createPrimPool(grp, matStoreGlass, "oxxo_panoramic_windows");

    // --- Tier 1 Ground Flagship Store (X: -12.0..+12.0, Z: -8.0..+8.0, Y: 0.16..4.35 m) ---
    // CRITICAL: +Z wall at Z = +8.00 m is 100% OPEN across entrance_main X in [-1.78, +1.78], Y in [0.15, 3.68] (ZERO GHOST WALL!)
    // Also carve large storefront window apertures left/right of entrance so interior shelves glow visibly!
    const isTier1FrontOpen = (x, y) => {
      if (Math.abs(x) <= 1.78 && y <= 3.68) return true; // 100% OPEN WALKABLE ENTRANCE!
      if ((Math.abs(x - (-6.8)) < 3.6 || Math.abs(x - 6.8) < 3.6) && y > 0.95 && y < 3.45) return true;
      return false;
    };

    addParametricPatch(
      poolWall,
      60,
      18,
      (u, v) => [-12.0 + u * 24.0, 0.16 + v * 4.20, 8.0 + 0.02 * Math.abs(Math.sin(u * 24 * Math.PI))],
      (u, v) => (0.16 + v * 4.20 < 0.95 ? colStoneBase : colBeigeBrick),
      {
        groundY: 0.16,
        uvScaleU: 12,
        uvScaleV: 2.1,
        skipCell: (uMid, vMid) => isTier1FrontOpen(-12.0 + uMid * 24.0, 0.16 + vMid * 4.20),
      }
    );

    // Tier 1 Rear (-Z = -8.0) & Side (X = ±12.0) Masonry Walls
    addParametricPatch(
      poolWall,
      48,
      16,
      (u, v) => [12.0 - u * 24.0, 0.16 + v * 4.20, -8.0 - 0.02 * Math.abs(Math.sin(u * 24 * Math.PI))],
      (u, v) => (0.16 + v * 4.20 < 0.95 ? colStoneBase : colBeigeBrick),
      { groundY: 0.16, uvScaleU: 12, uvScaleV: 2.1 }
    );
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolWall,
        36,
        16,
        (u, v) => [sx * 12.0, 0.16 + v * 4.20, sx > 0 ? 8.0 - u * 16.0 : -8.0 + u * 16.0],
        (u, v) => (0.16 + v * 4.20 < 0.95 ? colStoneBase : colBeigeBrick),
        {
          groundY: 0.16,
          uvScaleU: 8,
          uvScaleV: 2.1,
          skipCell: (uMid, vMid) => uMid > 0.18 && uMid < 0.55 && vMid > 0.22 && vMid < 0.80,
        }
      );
    }

    // Storefront Window Glazing & Aluminum Mullions on Flanking Windows ONLY (NEVER across X in [-1.8, +1.8]!)
    const mbAl = poolAlum.get(12000);
    const mbGl = poolGlass.get(4000);
    for (const wx of [-6.8, 6.8]) {
      mbGl.addBox(wx, 2.20, 7.98, 7.10, 2.48, 0.05, colAmber, { groundY: 0.9 });
      for (let m = -3; m <= 3; m++) {
        mbAl.addBox(wx + m * 1.15, 2.20, 8.02, 0.07, 2.52, 0.10, colAluminum, { groundY: 0.9 });
      }
    }

    // --- Tier 2 Stacked "Inception Store Level 2" (X: -11.6..+11.6, Z: -7.6..+7.2, Y: 4.63..8.80 m) ---
    addParametricPatch(
      poolWall,
      56,
      16,
      (u, v) => [-11.6 + u * 23.2, 4.63 + v * 4.18, 7.2 + 0.02 * Math.abs(Math.sin(u * 23 * Math.PI))],
      (u, v) => (v < 0.20 ? colStoneBase : colBeigeBrick),
      {
        groundY: 4.63,
        uvScaleU: 11.6,
        uvScaleV: 2.1,
        skipCell: (uMid, vMid) => {
          const x = -11.6 + uMid * 23.2;
          const y = 4.63 + vMid * 4.18;
          if (Math.abs(x) <= 1.65 && y <= 7.90) return true; // Open Level-2 Store Entrance!
          if ((Math.abs(x - (-6.4)) < 3.4 || Math.abs(x - 6.4) < 3.4) && y > 5.50 && y < 7.85) return true;
          return false;
        },
      }
    );
    addParametricPatch(
      poolWall,
      44,
      14,
      (u, v) => [11.6 - u * 23.2, 4.63 + v * 4.18, -7.6],
      colBeigeBrick,
      { groundY: 4.63, uvScaleU: 11.6, uvScaleV: 2.1 }
    );
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolWall,
        32,
        14,
        (u, v) => [sx * 11.6, 4.63 + v * 4.18, sx > 0 ? 7.2 - u * 14.8 : -7.6 + u * 14.8],
        colBeigeBrick,
        { groundY: 4.63, uvScaleU: 7.4, uvScaleV: 2.1 }
      );
    }
    for (const wx of [-6.4, 6.4]) {
      mbGl.addBox(wx, 6.68, 7.18, 6.70, 2.32, 0.05, colAmber, { groundY: 5.5 });
      for (let m = -2; m <= 2; m++) {
        mbAl.addBox(wx + m * 1.30, 6.68, 7.22, 0.07, 2.36, 0.10, colAluminum, { groundY: 5.5 });
      }
    }

    // Level 2 Terrace & Level 3 Rooftop Safety Guardrails
    mbAl.addTube([[-12.3, 5.68, 9.15], [12.3, 5.68, 9.15]], 0.038, 7, colBrandRed, { groundY: 4.63 });
    for (let x = -12.0; x <= 12.0; x += 1.6) {
      mbAl.addCylinder(x, 4.63, 9.15, 0.024, 0.024, 1.05, 6, colAluminum, { groundY: 4.63 });
    }

    // --- Tier 3 Rooftop Penthouse "Mini-Oxxo Express" Pod (X: -5.8..+5.8, Z: -4.2..+3.2, Y: 9.02..12.10 m) ---
    const mbW3 = poolWall.get(2000);
    mbW3.addBox(0.0, 10.56, -0.5, 11.6, 3.08, 7.4, colBeigeBrick, { groundY: 9.0 });
    mbGl.addBox(0.0, 10.45, 3.24, 8.8, 2.10, 0.06, colAmber, { groundY: 9.3 });

    // --- Opposite-Corner Mirror Mini-Store Kiosk ("Un Oxxo frente al Oxxo!") at (+13.2, 0.16, +12.6) ---
    mbW3.addBox(13.2, 1.56, 12.6, 5.2, 2.80, 3.8, colBeigeBrick, { groundY: 0.16 });
    mbGl.addBox(13.2, 1.55, 10.66, 3.8, 1.95, 0.06, colAmber, { groundY: 0.5 });

    nodeMap.set("primary_structure", scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open +Z Automatic Sliding-Door Portal at localX = 0.0, localZ = +8.0!)
  //    Clear walkable opening: X in [-1.75, +1.75] (3.50m >= 2.8m) x Y in [0.16, 3.66] (3.50m >= 3.4m)
  //    ZERO wall, door, or glass polygons blocking the doorway!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolAlum = createPrimPool(grp, matAluminumSteel, "oxxo_sliding_door_frames_bollards");
    const poolBrand = createPrimPool(grp, matBrandFascia, "oxxo_portal_bollards_icechest");
    const poolGlass = createPrimPool(grp, matStoreGlass, "oxxo_open_pocket_glass_leaves");
    const poolGlow = createPrimPool(grp, matWarmSignGlow, "oxxo_tactile_sensor_glow");

    const fz = 8.0;
    const mbAl = poolAlum.get(5000);
    const mbBr = poolBrand.get(5000);
    const mbGl = poolGlass.get(2000);
    const mbOl = poolGlow.get(3000);

    // Aluminum Automatic Door Jambs OUTSIDE X in [-1.75, +1.75] (at X = ±1.82) & Header Sensor Bar ABOVE Y = 3.68 m!
    for (const side of [-1, 1]) {
      mbAl.addBox(side * 1.84, 1.92, fz + 0.06, 0.14, 3.52, 0.22, colAluminum, { groundY: 0.16 });
      // Automatic glass sliding door leaves SLID 100% OPEN into side wall pockets (X = ±2.65, completely outside opening!)
      mbGl.addBox(side * 2.65, 1.90, fz + 0.14, 1.55, 3.42, 0.04, colAmber, { groundY: 0.16 });
      mbAl.addBox(side * 1.90, 1.90, fz + 0.14, 0.08, 3.44, 0.07, colAluminum, { groundY: 0.16 });
    }
    mbAl.addBox(0.0, 3.76, fz + 0.12, 4.10, 0.18, 0.26, colSteelDark, { groundY: 3.68 });

    // Iconic Yellow Parking Safety Pipe Bollards flanking the Forecourt OUTSIDE the 3.5m clear path (X = ±2.45, ±4.2)
    for (const bx of [-4.2, -2.45, 2.45, 4.2]) {
      mbBr.addCylinder(bx, 0.16, fz + 1.85, 0.095, 0.095, 0.96, 14, colBrandGold, { groundY: 0.16 });
      mbBr.addSphere(bx, 1.12, fz + 1.85, 0.095, 0.06, 0.095, 7, 10, colBrandRed, { groundY: 1.0 });
    }

    // ADA Tactile Warning Dome Pad at Entrance Ramp + Exterior Bagged-Ice Chest Freezer (at X = -3.6, Z = 8.45)
    mbOl.addBox(0.0, 0.165, fz + 0.95, 3.10, 0.015, 0.48, colAmber, { groundY: 0.16, aoStrength: 0.05 });
    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        mbOl.addCylinder(ix * 0.26, 0.174, fz + 0.95 + iz * 0.14, 0.032, 0.022, 0.015, 8, colOrange, {
          groundY: 0.16,
          capBottom: false,
        });
      }
    }
    mbBr.addBox(-3.8, 0.72, fz + 0.52, 1.65, 1.12, 0.85, colBrandWhite, { groundY: 0.16 });
    mbBr.addBox(-3.8, 1.32, fz + 0.52, 1.70, 0.10, 0.90, colBrandRed, { groundY: 1.2 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_canopy (Iconic Red-Gold-White Wraparound Striped Fascias on All 4 Inception Stores!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const poolBrand = createPrimPool(grp, matBrandFascia, "oxxo_red_gold_white_fascias");
    const poolMetal = createPrimPool(grp, matAluminumSteel, "oxxo_canopy_soffits_hvac");

    // Helper: Wraparound 3-Stripe Red + Gold + White Convenience Store Canopy Fascia!
    const addStripedStoreCanopy = (cx, yBase, cz, wX, dZ, overhang = 1.15) => {
      const mbB = poolBrand.get(3000);
      const mbM = poolMetal.get(2000);
      const ow = wX + overhang * 2;
      const od = dZ + overhang * 2;

      // Corrugated white steel canopy soffit deck
      mbM.addBox(cx, yBase + 0.06, cz, ow, 0.12, od, colBrandWhite, { groundY: yBase });
      // Lower Golden-Yellow Accent Stripe
      mbB.addCorniceProfile(cx, yBase + 0.12, cz, 0, 0.12, [[0, 0], [0.10, 0], [0.10, 0.14], [0, 0.14]], colBrandGold, {
        wrapRect: [ow, od],
        groundY: yBase,
      });
      // Bold Signature Crimson-Red Main Band
      mbB.addCorniceProfile(cx, yBase + 0.26, cz, 0, 0.14, [[0, 0], [0.12, 0], [0.12, 0.56], [0, 0.56]], colBrandRed, {
        wrapRect: [ow, od],
        groundY: yBase + 0.2,
      });
      // Upper Crisp White Crown Stripe
      mbB.addCorniceProfile(cx, yBase + 0.82, cz, 0, 0.16, [[0, 0], [0.14, 0], [0.14, 0.16], [0, 0.16]], colBrandWhite, {
        wrapRect: [ow, od],
        groundY: yBase + 0.7,
      });
    };

    // Apply Iconic Red-Gold-White Canopy Fascia to ALL 4 Inception Volumes!
    addStripedStoreCanopy(0.0, 3.84, 0.0, 24.0, 16.0, 1.35);    // Tier 1 Flagship Ground Store
    addStripedStoreCanopy(0.0, 8.16, -0.2, 23.2, 14.8, 1.25);   // Tier 2 Stacked Second-Floor Store
    addStripedStoreCanopy(0.0, 11.45, -0.5, 11.6, 7.4, 0.95);   // Tier 3 Rooftop Penthouse Mini-Store
    addStripedStoreCanopy(13.2, 2.75, 12.6, 5.2, 3.8, 0.65);    // Mirror Mini-Kiosk Facing Store 1!

    // Rooftop Refrigeration Condenser Banks (feeding the 16 beverage cooler doors!)
    const mbHv = poolMetal.get(6000);
    for (let h = -2; h <= 2; h++) {
      const hx = h * 3.8;
      mbHv.addBox(hx, 9.48, -5.8, 1.75, 0.88, 1.15, colAluminum, { groundY: 9.0 });
      mbHv.addRing(hx, 9.94, -5.8, 0.20, 0.40, 0.05, 14, colSteelDark, { groundY: 9.8 });
    }

    nodeMap.set("architectural_canopy", scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 5. interior_furniture_or_facade (Stocked Gondola Aisles, 8-Door Beverage Coolers, Twin Checkouts, Coffee Bar & Trees!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const poolShelf = createPrimPool(grp, matAluminumSteel, "oxxo_gondola_shelves_coolers");
    const poolBrand = createPrimPool(grp, matBrandFascia, "oxxo_checkout_counters_coffee");
    const poolGlass = createPrimPool(grp, matStoreGlass, "oxxo_cooler_doors");
    const poolGoods = createPrimPool(grp, matProductsFlora, "oxxo_stocked_products_trees");

    const prodColors = [colBrandRed, colBrandGold, colOrange, colJade, colBrandWhite, colAmber];

    // Populate complete convenience store interior at any floor elevation y0 (BOTH Level 1 AND Level 2!)
    const populateStoreLevel = (y0, levelIdx) => {
      const mbSh = poolShelf.get(16000);
      const mbBr = poolBrand.get(8000);
      const mbGl = poolGlass.get(4000);
      const mbGd = poolGoods.get(28000);

      // 1. Twin Checkout Counters ("Caja 1 Abierta / Caja 2 Cerrada"!) on West Front (X = -6.8, Z = +4.4)
      // Central walkway X in [-2.2, +2.2] stays 100% OPEN from Z = +8.0 all the way back to Z = -6.8!
      mbBr.addBox(-6.8, y0 + 0.52, 4.4, 5.20, 1.04, 1.15, colBrandRed, { groundY: y0 });
      mbBr.addBox(-6.8, y0 + 1.06, 4.4, 5.36, 0.06, 1.28, colBrandGold, { groundY: y0 + 1.0 });
      for (const regX of [-8.2, -5.4]) {
        mbSh.addBox(regX, y0 + 1.28, 4.35, 0.52, 0.38, 0.42, colSteelDark, { groundY: y0 + 1.0 });
      }
      // Hot-dog roller grill & nacho warmer cabinet on counter end
      mbSh.addBox(-4.5, y0 + 1.26, 4.4, 0.78, 0.34, 0.56, colAluminum, { groundY: y0 + 1.0 });

      // 2. Self-Serve Coffee & Hot Beverage Island ("Andatti" Bar) on East Front (X = +8.4, Z = +4.2)
      mbBr.addBox(8.4, y0 + 0.52, 4.2, 4.20, 1.04, 1.05, colCoffeeWood, { groundY: y0 });
      for (let cm = -1; cm <= 1; cm++) {
        mbSh.addBox(8.4 + cm * 1.15, y0 + 1.42, 4.15, 0.62, 0.76, 0.64, colSteelDark, { groundY: y0 + 1.0 });
        mbBr.addCylinder(8.4 + cm * 1.15, y0 + 1.06, 4.55, 0.08, 0.06, 0.22, 10, colBrandRed, { groundY: y0 + 1.0 });
      }

      // 3. 4 Double-Sided Stocked Gondola Shelving Aisles (X = -7.8, -4.2, +4.2, +7.8; Z = -3.6..+1.6)
      const aisleXs = [-7.8, -4.2, 4.2, 7.8];
      for (let a = 0; a < aisleXs.length; a++) {
        const ax = aisleXs[a];
        mbSh.addBox(ax, y0 + 0.96, -1.0, 0.12, 1.88, 5.20, colBrandWhite, { groundY: y0 });
        mbBr.addBox(ax, y0 + 1.92, -1.0, 0.96, 0.08, 5.26, colBrandRed, { groundY: y0 + 1.8 });

        // 4 Shelf Tiers packed with shared-vertex undulating product packages & beverage bottles!
        for (let sh = 0; sh < 4; sh++) {
          const sy = y0 + 0.34 + sh * 0.42;
          mbSh.addBox(ax, sy, -1.0, 0.92, 0.04, 5.20, colAluminum, { groundY: sy - 0.1 });
          for (const side of [-0.28, 0.28]) {
            addParametricPatch(
              poolGoods,
              22,
              4,
              (u, v) => {
                const pz = -3.45 + u * 4.90;
                const pkgWave = 0.06 * Math.abs(Math.sin(u * Math.PI * 11));
                const py = sy + 0.03 + (v < 0.5 ? v * 0.56 : (1.0 - v) * 0.56) + (v > 0.25 && v < 0.75 ? pkgWave : 0);
                const px = ax + side + (v - 0.5) * 0.28;
                return [px, py, pz];
              },
              (u) => prodColors[(Math.floor(u * 11) + a + sh + levelIdx) % prodColors.length],
              { groundY: sy, flip: side < 0, uvScaleU: 5, uvScaleV: 0.5 }
            );
          }
        }
      }

      // 4. Rear Wall 8-Door Walk-In Beverage Cooler Bank (Z = -7.1, X = -8.4..+8.4) with Lathe-Turned Bottles!
      mbSh.addBox(0.0, y0 + 1.35, -7.35, 17.6, 2.65, 0.85, colSteelDark, { groundY: y0 });
      for (let d = 0; d < 8; d++) {
        const dx = -7.35 + d * 2.10;
        mbGl.addBox(dx, y0 + 1.35, -6.90, 1.92, 2.38, 0.05, colAmber, { groundY: y0 + 0.1 });
        mbSh.addBox(dx + 0.96, y0 + 1.35, -6.88, 0.08, 2.44, 0.08, colAluminum, { groundY: y0 + 0.1 });
        for (const cy of [0.55, 1.05, 1.55, 2.05]) {
          mbSh.addBox(dx, y0 + cy, -7.15, 1.85, 0.03, 0.48, colAluminum, { groundY: y0 + cy });
          for (let b = -2; b <= 2; b++) {
            poolGoods.get(300).addLathe(
              dx + b * 0.34,
              y0 + cy + 0.02,
              -7.12,
              [[0.055, 0], [0.062, 0.18], [0.026, 0.27], [0.030, 0.32], [0.0, 0.33]],
              10,
              prodColors[(d + b + 4) % prodColors.length],
              { groundY: y0 + cy }
            );
          }
        }
      }

      // 5. Exterior 20L Water Jug ("Garrafones") Wire Display Rack & Pan Dulce Vitrine!
      const gx = 4.2;
      const gz = levelIdx === 0 ? 8.38 : 7.58;
      mbSh.addBox(gx, y0 + 0.76, gz, 1.65, 1.48, 0.56, colSteelDark, { groundY: y0 });
      for (const gy of [0.12, 0.80]) {
        for (const ox of [-0.52, 0.0, 0.52]) {
          poolGoods.get(400).addLathe(
            gx + ox,
            y0 + gy,
            gz,
            [[0.13, 0], [0.15, 0.34], [0.06, 0.46], [0.07, 0.54], [0.0, 0.55]],
            12,
            colAmber,
            { groundY: y0 + gy }
          );
        }
      }
      // Pan Dulce Conchas Tapatias Bakery Case next to Coffee Bar
      mbGl.addBox(6.0, y0 + 1.32, 4.2, 0.92, 0.56, 0.62, colAmber, { groundY: y0 + 1.0 });
      for (let p = -2; p <= 2; p++) {
        poolGoods.get(200).addSphere(6.0 + p * 0.16, y0 + 1.24, 4.2, 0.07, 0.05, 0.07, 6, 8, p % 2 === 0 ? colBrandGold : colCoffeeWood, {
          groundY: y0 + 1.1,
        });
      }
    };

    populateStoreLevel(0.16, 0);
    populateStoreLevel(4.63, 1);

    // Corner Plaza & Rooftop Landscaping: 8 Lush Guadalajara Primavera, Tabachin & Ficus Shade Trees!
    const cornerTrees = [
      [-15.8, 12.2, 0.16, colPrimavera, 8.6],
      [-15.8, 4.2, 0.16, colJade, 8.0],
      [-15.8, -5.5, 0.16, colFoliage, 8.4],
      [-9.5, -11.2, 0.16, colPrimavera, 7.8],
      [0.0, -11.2, 0.16, colFoliage, 8.2],
      [9.5, -11.2, 0.16, colJade, 7.9],
      [15.8, -8.5, 0.16, colPrimavera, 8.4],
      [-9.6, 1.5, 9.02, colPrimavera, 4.2],
      [9.6, 1.5, 9.02, colFoliage, 4.2],
    ];
    for (let i = 0; i < cornerTrees.length; i++) {
      const [tx, tz, ty, tCol, th] = cornerTrees[i];
      poolBrand.get(400).addRing(tx, ty, tz, 0.72, 1.05, 0.28, 16, colSidewalk, { groundY: ty });
      poolGoods.get(6000).addTreeCluster(tx, ty + 0.02, tz, 2, 0.80, th, colCoffeeWood, tCol, {
        seed: 1520 + i * 37,
        trunkSegs: 8,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
        groundY: ty,
      });
    }

    // 4 Outdoor Red-and-Gold Umbrella Tables on Level 2 Terrace & Ground Plaza + 4 Jalisco Agave Planters
    for (const [ux, uy, uz] of [[-8.5, 4.63, 8.2], [8.5, 4.63, 8.2], [-8.5, 9.02, 5.2], [8.5, 9.02, 5.2]]) {
      poolShelf.get(300).addCylinder(ux, uy, uz, 0.20, 0.04, 2.35, 10, colAluminum, { groundY: uy });
      poolBrand.get(300).addCylinder(ux, uy + 0.75, uz, 0.48, 0.48, 0.05, 14, colBrandWhite, { groundY: uy + 0.7 });
      poolBrand.get(800).addLathe(ux, uy + 2.09, uz, [[1.15, 0], [1.12, 0.08], [0.14, 0.42], [0.0, 0.48]], 10, colBrandRed, {
        groundY: uy + 2.0,
      });
    }
    for (const [ax, az] of [[-11.2, 9.4], [11.2, 9.4], [9.8, 12.6], [16.4, 12.6]]) {
      poolBrand.get(400).addCylinder(ax, 0.16, az, 0.44, 0.54, 0.48, 16, colBrandRed, { groundY: 0.16 });
      for (let lf = 0; lf < 12; lf++) {
        const ang = (TAU * lf) / 12;
        poolGoods.get(300).addTube(
          [[ax, 0.58, az], [ax + Math.cos(ang) * 0.30, 0.86, az + Math.sin(ang) * 0.30], [ax + Math.cos(ang) * 0.52, 1.06, az + Math.sin(ang) * 0.52]],
          0.042,
          6,
          lf % 2 === 0 ? colJade : colFoliage,
          { groundY: 0.55 }
        );
      }
    }

    nodeMap.set("interior_furniture_or_facade", scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // =========================================================================
  // 6. warm_oled_lighting (Towering Double-Cabinet Corner Pylon Totem, Glowing Red/Gold Corner Signs, Festoon Bulbs & Coolers!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const poolGlow = createPrimPool(grp, matWarmSignGlow, "oxxo_glowing_signs_troffers");
    const poolPole = createPrimPool(grp, matAluminumSteel, "oxxo_pylon_totem_poles");

    const mbOl = poolGlow.get(18000);
    const mbPl = poolPole.get(10000);

    // Towering 14.8m Roadside "Double-Oxxo Inception" Twin-Cabinet Pylon Sign Totem at (-13.8, 0.16, +13.2)!
    mbPl.addCylinder(-13.8, 0.16, 13.2, 0.36, 0.28, 14.2, 18, colSteelDark, { groundY: 0.16 });
    for (const [sy, rot] of [[13.1, 0.0], [10.4, 0.12], [7.8, -0.10]]) {
      mbPl.addBox(-13.8, sy, 13.2, 3.60, 1.85, 0.56, colBrandRed, { yaw: rot, groundY: sy - 1.0 });
      mbOl.addBox(-13.8, sy, 13.50, 3.20, 1.35, 0.06, colOrange, { yaw: rot, groundY: sy - 1.0, aoStrength: 0.02 });
      mbOl.addBox(-13.8, sy, 12.90, 3.20, 1.35, 0.06, colAmber, { yaw: rot, groundY: sy - 1.0, aoStrength: 0.02 });
      mbOl.addBox(-13.8, sy + 0.78, 13.52, 3.35, 0.16, 0.07, colAmber, { yaw: rot, groundY: sy, aoStrength: 0.02 });
      mbOl.addBox(-13.8, sy - 0.78, 13.52, 3.35, 0.16, 0.07, colAmber, { yaw: rot, groundY: sy - 1.0, aoStrength: 0.02 });
    }

    // Glowing Amber/Red Backlit Sign Cabinets on ALL 4 Inception Store Fascias (+Z Front & Corners)!
    const fasciaSigns = [
      [0.0, 4.40, 9.52, 4.40, 0.62],
      [-10.2, 4.40, 9.52, 2.80, 0.54],
      [10.2, 4.40, 9.52, 2.80, 0.54],
      [0.0, 8.72, 8.62, 4.20, 0.60],
      [-9.6, 8.72, 8.62, 2.60, 0.52],
      [9.6, 8.72, 8.62, 2.60, 0.52],
      [0.0, 12.00, 4.35, 3.10, 0.50],
      [13.2, 3.28, 10.02, 2.20, 0.42],
    ];
    for (const [sx, sy, sz, sw, sh] of fasciaSigns) {
      mbPl.addBox(sx, sy, sz - 0.06, sw + 0.24, sh + 0.18, 0.16, colBrandRed, { groundY: sy - 0.4 });
      mbOl.addBox(sx, sy, sz + 0.04, sw, sh, 0.05, colAmber, { groundY: sy - 0.4, aoStrength: 0.02 });
    }

    // Festive Warm Amber String Lights spanning above the Level 2 & Level 3 Inception Terraces!
    for (const [yStr, zStr] of [[7.6, 8.6], [11.2, 4.2]]) {
      const pts = [];
      for (let s = 0; s <= 16; s++) {
        const t = s / 16;
        const x = -11.0 + t * 22.0;
        const sag = 0.38 * Math.sin(t * Math.PI * 2);
        pts.push([x, yStr - Math.abs(sag), zStr]);
        mbOl.addSphere(x, yStr - Math.abs(sag) - 0.08, zStr, 0.075, 0.095, 0.075, 7, 9, s % 2 === 0 ? colAmber : colOrange, {
          groundY: yStr - 0.6,
          aoStrength: 0.02,
        });
      }
      mbPl.addTube(pts, 0.014, 6, colSteelDark, { groundY: yStr - 0.5 });
    }

    // Warm Interior LED Ceiling Troffer Grids & Glowing Cooler Headers on Level 1 & Level 2
    for (const fy of [3.95, 8.35]) {
      for (const lx of [-8.0, -4.0, 0.0, 4.0, 8.0]) {
        for (const lz of [-4.5, 0.0, 4.5]) {
          mbOl.addBox(lx, fy, lz, 1.40, 0.04, 0.60, colAmber, { groundY: fy - 0.1, aoStrength: 0.02 });
        }
      }
      mbOl.addBox(0.0, fy - 1.32, -6.92, 16.8, 0.12, 0.08, colAmber, { groundY: fy - 1.5, aoStrength: 0.02 });
    }

    // 2 Parking Lot Warm LED Floodlight Standards
    for (const px of [-9.5, 8.5]) {
      mbPl.addCylinder(px, 0.02, 15.4, 0.11, 0.08, 6.2, 12, colSteelDark, { groundY: 0.0 });
      mbPl.addBox(px, 6.24, 15.0, 0.72, 0.16, 0.92, colSteelDark, { groundY: 6.0 });
      mbOl.addBox(px, 6.14, 14.95, 0.60, 0.04, 0.76, colAmber, { groundY: 6.0, aoStrength: 0.02 });
    }

    nodeMap.set("warm_oled_lighting", scene.addNode({ name: "warm_oled_lighting", mesh: grp.index }));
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

buildL152();
