#!/usr/bin/env node
/**
 * Wave-7 Landmark Shard Builder: L127
 * Centro Cultural El Refugio Tlaquepaque (Calle Donato Guerra, San Pedro Tlaquepaque, Jalisco)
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
const SHARD_ID = "L127";
const BUILDER_NAME = "build_L127.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Donato Guerra";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? []);
  const entry = list.find((s) => s && s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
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

function addColonialWindow(poolStone, poolWood, poolGlass, poolIron, cx, yBot, cz, w, h, yaw, opts = {}) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * cy + lz * sy, yBot + ly, cz - lx * sy + lz * cy];

  const colStone = opts.colStone;
  const colOxide = opts.colOxide;
  const colWood = opts.colWood;
  const colGlass = opts.colGlass;
  const colIron = opts.colIron;
  const hasBalcony = Boolean(opts.balcony);
  const recessD = opts.recess ?? 0.24;

  // Molded sill & projecting brackets
  const sill = xform(0, -0.09, 0.14);
  poolStone.get(64).addBox(sill[0], sill[1], sill[2], w + 0.34, 0.18, 0.34, colStone, { yaw });
  const lintel = xform(0, h + 0.14, 0.12);
  poolStone.get(64).addBox(lintel[0], lintel[1], lintel[2], w + 0.44, 0.28, 0.32, colOxide, { yaw });
  const cap = xform(0, h + 0.32, 0.16);
  poolStone.get(64).addBox(cap[0], cap[1], cap[2], w + 0.54, 0.10, 0.40, colStone, { yaw });

  // Left & right carved cantera jambs
  const jambL = xform(-w * 0.5 - 0.10, h * 0.5, 0.08);
  const jambR = xform(w * 0.5 + 0.10, h * 0.5, 0.08);
  poolStone.get(128).addBox(jambL[0], jambL[1], jambL[2], 0.20, h + 0.06, 0.24, colStone, { yaw });
  poolStone.get(128).addBox(jambR[0], jambR[1], jambR[2], 0.20, h + 0.06, 0.24, colStone, { yaw });

  // Recessed dark interior glass pane
  const gp = xform(0, h * 0.5, -recessD * 0.4);
  poolGlass.get(64).addBox(gp[0], gp[1], gp[2], w - 0.08, h - 0.08, 0.06, colGlass, { yaw });

  // Wooden French-style mullions & frame
  const fTop = xform(0, h - 0.06, -recessD * 0.25);
  const fBot = xform(0, 0.06, -recessD * 0.25);
  const fMid = xform(0, h * 0.52, -recessD * 0.25);
  const fVert = xform(0, h * 0.5, -recessD * 0.25);
  const mw = poolWood.get(256);
  mw.addBox(fTop[0], fTop[1], fTop[2], w, 0.10, 0.10, colWood, { yaw });
  mw.addBox(fBot[0], fBot[1], fBot[2], w, 0.10, 0.10, colWood, { yaw });
  mw.addBox(fMid[0], fMid[1], fMid[2], w - 0.06, 0.06, 0.09, colWood, { yaw });
  mw.addBox(fVert[0], fVert[1], fVert[2], 0.08, h - 0.06, 0.09, colWood, { yaw });

  // Wrought-iron security bars or Juliet balcony
  const mi = poolIron.get(512);
  if (hasBalcony) {
    const slab = xform(0, -0.06, 0.46);
    poolStone.get(64).addBox(slab[0], slab[1], slab[2], w + 0.72, 0.16, 0.74, colStone, { yaw });
    const corbL = xform(-w * 0.36, -0.26, 0.36);
    const corbR = xform(w * 0.36, -0.26, 0.36);
    poolStone.get(64).addBox(corbL[0], corbL[1], corbL[2], 0.18, 0.30, 0.54, colOxide, { yaw });
    poolStone.get(64).addBox(corbR[0], corbR[1], corbR[2], 0.18, 0.30, 0.54, colOxide, { yaw });

    const rH = 0.96;
    const frontRail = xform(0, rH, 0.78);
    const botRail = xform(0, 0.08, 0.78);
    mi.addBox(frontRail[0], frontRail[1], frontRail[2], w + 0.64, 0.05, 0.05, colIron, { yaw });
    mi.addBox(botRail[0], botRail[1], botRail[2], w + 0.64, 0.04, 0.04, colIron, { yaw });

    const nBars = Math.max(5, Math.round((w + 0.4) / 0.22));
    for (let i = 0; i <= nBars; i++) {
      const lx = -(w + 0.52) * 0.5 + (i / nBars) * (w + 0.52);
      const bp = xform(lx, rH * 0.5, 0.78);
      mi.addBox(bp[0], bp[1], bp[2], 0.03, rH - 0.06, 0.03, colIron, { yaw });
    }
    const sideL = xform(-(w + 0.58) * 0.5, rH, 0.44);
    const sideR = xform((w + 0.58) * 0.5, rH, 0.44);
    mi.addBox(sideL[0], sideL[1], sideL[2], 0.05, 0.05, 0.68, colIron, { yaw });
    mi.addBox(sideR[0], sideR[1], sideR[2], 0.05, 0.05, 0.68, colIron, { yaw });
  } else {
    const bars = 4;
    for (let i = 0; i < bars; i++) {
      const lx = -w * 0.36 + (i / (bars - 1)) * w * 0.72;
      const bp = xform(lx, h * 0.5, 0.05);
      mi.addBox(bp[0], bp[1], bp[2], 0.03, h - 0.08, 0.03, colIron, { yaw });
    }
    const h1 = xform(0, h * 0.32, 0.05);
    const h2 = xform(0, h * 0.68, 0.05);
    mi.addBox(h1[0], h1[1], h1[2], w, 0.03, 0.03, colIron, { yaw });
    mi.addBox(h2[0], h2[1], h2[2], w, 0.03, 0.03, colIron, { yaw });
  }
}

function addLampPost(poolIron, poolAmber, x, y0, z, height = 4.2, colIron, colAmber) {
  const mi = poolIron.get(512);
  // Flared octagonal base plinth
  mi.addCylinder(x, y0, z, 0.22, 0.14, 0.62, 8, colIron, { groundY: 0.0 });
  mi.addCylinder(x, y0 + 0.62, z, 0.11, 0.065, height - 1.12, 8, colIron, { groundY: 0.0 });
  // Decorative ring collars
  mi.addRing(x, y0 + 0.60, z, 0.08, 0.17, 0.09, 8, shadeColor(colIron, 1.12));
  mi.addRing(x, y0 + height - 0.62, z, 0.05, 0.14, 0.08, 8, shadeColor(colIron, 1.12));
  // Lantern frame & cap
  const ly = y0 + height - 0.52;
  poolAmber.get(160).addCylinder(x, ly + 0.06, z, 0.14, 0.20, 0.34, 6, colAmber, { groundY: 0.0 });
  mi.addCylinder(x, ly, z, 0.16, 0.14, 0.08, 6, colIron, { groundY: 0.0 });
  mi.addCylinder(x, ly + 0.40, z, 0.28, 0.05, 0.20, 6, colIron, { groundY: 0.0 });
  mi.addSphere(x, ly + 0.64, z, 0.05, 0.08, 0.05, 5, 6, colIron);
}

function addPendantLantern(poolIron, poolAmber, x, yTop, z, colIron, colAmber) {
  const mi = poolIron.get(256);
  mi.addCylinder(x, yTop - 0.65, z, 0.025, 0.025, 0.65, 6, colIron);
  mi.addCylinder(x, yTop - 0.78, z, 0.22, 0.04, 0.14, 6, colIron);
  poolAmber.get(128).addCylinder(x, yTop - 1.06, z, 0.11, 0.17, 0.28, 6, colAmber);
  mi.addCylinder(x, yTop - 1.12, z, 0.12, 0.11, 0.06, 6, colIron);
}

function addBench(poolWood, poolIron, x, y0, z, yaw, colWood, colIron) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [x + lx * cy + lz * sy, y0 + ly, z - lx * sy + lz * cy];

  const mi = poolIron.get(256);
  const mw = poolWood.get(256);
  for (const lx of [-0.78, 0.78]) {
    const legF = xform(lx, 0.22, 0.18);
    const legB = xform(lx, 0.44, -0.20);
    const arm = xform(lx, 0.56, 0.0);
    mi.addBox(legF[0], legF[1], legF[2], 0.07, 0.44, 0.08, colIron, { yaw });
    mi.addBox(legB[0], legB[1], legB[2], 0.07, 0.88, 0.08, colIron, { yaw });
    mi.addBox(arm[0], arm[1], arm[2], 0.07, 0.06, 0.48, colIron, { yaw });
  }
  for (let i = 0; i < 3; i++) {
    const sp = xform(0, 0.46, -0.14 + i * 0.15);
    mw.addBox(sp[0], sp[1], sp[2], 1.78, 0.045, 0.12, colWood, { yaw });
  }
  for (let i = 0; i < 2; i++) {
    const bp = xform(0, 0.66 + i * 0.16, -0.22);
    mw.addBox(bp[0], bp[1], bp[2], 1.78, 0.12, 0.045, colWood, { yaw });
  }
}

function addBollard(poolStone, poolAmber, x, y0, z, colStone, colAccent) {
  const ms = poolStone.get(256);
  ms.addCylinder(x, y0, z, 0.18, 0.16, 0.12, 8, shadeColor(colStone, 0.85), { groundY: 0.0 });
  ms.addCylinder(x, y0 + 0.12, z, 0.15, 0.13, 0.72, 10, colStone, { groundY: 0.0 });
  poolAmber.get(96).addRing(x, y0 + 0.76, z, 0.11, 0.14, 0.055, 10, colAccent);
  ms.addSphere(x, y0 + 0.86, z, 0.135, 0.09, 0.135, 5, 8, colStone);
}

function buildL127() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L127_Centro_Cultural_El_Refugio_Tlaquepaque");

  // Warm Zero-Blue OLED-safe PBR Materials
  const matStucco = scene.addMaterial("Stucco_Ocre_El_Refugio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matCantera = scene.addMaterial("Cantera_Y_Banqueta_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matTerracotta = scene.addMaterial("Teja_Y_Ladrillo_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matOxideTrim = scene.addMaterial("Moldura_Rojo_Oxido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
  });
  const matIron = scene.addMaterial("Herreria_Y_Recinto_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.36,
  });
  const matWood = scene.addMaterial("Madera_Parota_Colonial", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.58,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Recessed", {
    baseColorFactor: [0.34, 0.25, 0.18, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Arbolado_Patio_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matAmberOled = scene.addMaterial("Luminarias_Ambar_El_Refugio", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (#E6C79C, #C8643C, #9E3B2B, #4B3E35, #2D6A4F, #FFB74D)
  const colStucco = hexToLinear("#E6C79C");
  const colStuccoLight = hexToLinear("#F0DCC0");
  const colStuccoWarm = hexToLinear("#D9B282");
  const colTerra = hexToLinear("#C8643C");
  const colOxide = hexToLinear("#9E3B2B");
  const colDark = hexToLinear("#4B3E35");
  const colAsphalt = hexToLinear("#38322E");
  const colSidewalk = hexToLinear("#C9B8A3");
  const colCantera = hexToLinear("#D9C3A3");
  const colTactile = hexToLinear("#E6A335");
  const colWood = hexToLinear("#6E4529");
  const colGlass = hexToLinear("#3B2B20");
  const colJade = hexToLinear("#2D6A4F");
  const colLeaf = hexToLinear("#3E7C53");
  const colBark = hexToLinear("#563D2B");
  const colAmber = hexToLinear("#FFB74D");
  const colWater = hexToLinear("#5C5040");

  // Layout bounds:
  //   Parcel: X in [-32.0, +32.0] (64.0m), Z in [-28.0, +28.0] (56.0m), Y = 0.000m base
  //   Calle Donato Guerra street bed: Z in [+23.0, +28.0] (Y = 0.000..0.020m)
  //   Raised 0.16m banqueta & plaza apron: Z in [-26.0, +23.0], X in [-30.5, +30.5]
  //   Main colonial compound: X in [-25.0, +25.0] (50.0m), Z in [-21.0, +17.0] (38.0m)
  //     +Z main facade at Z = +17.00m
  //     Open walkable entrance_main at X in [-2.2, +2.2] (4.4m wide), Y in [0.16, 4.76] (4.6m tall)
  //     Hollow zaguán vestibule from Z = +17.0 inward to Z = +10.2 (6.8m deep)
  //   Central Patio: X in [-13.0, +13.0], Z in [-10.0, +10.0]
  //   Cloister roof eave height: Y = 8.4m
  //   Rear chapel cupola crown: Y = 15.95m (matches dimensionsM.heightY = 16m)

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolRoad = createPrimPool(grp, matIron, "donato_guerra_road");
    const poolPlinth = createPrimPool(grp, matCantera, "plaza_banqueta_plinth");
    const poolOxide = createPrimPool(grp, matOxideTrim, "plaza_trim_paving");
    const poolAmber = createPrimPool(grp, matAmberOled, "plaza_tactile_strips");

    // Strict Y = 0.000m continuous base street/ground plate (64 x 56m)
    poolRoad.get(64).addBox(0, 0.01, 0, 64.0, 0.02, 56.0, colAsphalt, { groundY: 0.0 });

    // Subtle cobble bands along Calle Donato Guerra (+Z: Z = 23.0..28.0)
    const mRoad = poolRoad.get(2048);
    for (let i = 0; i < 32; i++) {
      const cx = -31.0 + i * 2.0;
      mRoad.addBox(cx, 0.024, 24.1, 1.88, 0.016, 0.55, shadeColor(colDark, 0.90 + (i % 3) * 0.06), { groundY: 0.0 });
      mRoad.addBox(cx, 0.024, 27.1, 1.88, 0.016, 0.55, shadeColor(colDark, 0.86 + ((i + 1) % 3) * 0.06), { groundY: 0.0 });
    }
    // Warm crosswalk bars across Calle Donato Guerra aligned to entrance_main
    const mWalk = poolPlinth.get(512);
    for (let i = -3; i <= 3; i++) {
      mWalk.addBox(i * 1.15, 0.028, 25.5, 0.52, 0.014, 3.8, colStuccoLight, { groundY: 0.0 });
    }

    // Raised 0.16m concrete/cantera sidewalk (banqueta) & compound plaza apron
    poolPlinth.get(128).addBox(0, 0.08, -1.5, 64.0, 0.16, 49.0, colSidewalk, { groundY: 0.0 });

    // Beveled stone curb running along Calle Donato Guerra (Z = +23.0)
    for (let i = 0; i < 32; i++) {
      const cx = -31.0 + i * 2.0;
      poolPlinth.get(128).addBox(cx, 0.095, 22.88, 1.98, 0.19, 0.28, shadeColor(colCantera, 0.94 + (i % 2) * 0.06), { groundY: 0.0 });
    }

    // Tactile yellow wheelchair corner ramps & curb cuts at west/east corners + central approach
    const rampXs = [-27.5, -2.8, 2.8, 27.5];
    for (const rx of rampXs) {
      poolPlinth.get(64).addBox(rx, 0.08, 22.4, 2.2, 0.165, 1.2, colCantera, { groundY: 0.0 });
      poolAmber.get(64).addBox(rx, 0.168, 22.1, 2.0, 0.016, 0.52, colTactile, { groundY: 0.0 });
      for (let d = 0; d < 6; d++) {
        poolAmber.get(64).addBox(rx - 0.75 + d * 0.30, 0.178, 22.1, 0.09, 0.012, 0.34, shadeColor(colTactile, 0.86));
      }
    }

    // Decorative front plaza stone paver grid (Z = +17.0..+22.4)
    for (let ix = -14; ix <= 14; ix++) {
      for (let iz = 0; iz < 3; iz++) {
        const px = ix * 2.0;
        const pz = 18.0 + iz * 1.75;
        const isPath = Math.abs(px) < 4.5;
        const col = isPath
          ? shadeColor(colCantera, 1.02 + ((ix + iz) % 2) * 0.04)
          : shadeColor(colSidewalk, 0.94 + ((ix * 3 + iz) % 3) * 0.04);
        poolPlinth.get(64).addBox(px, 0.165, pz, 1.92, 0.018, 1.66, col, { groundY: 0.16 });
      }
    }

    // Flanked monumental plaza side curbs/steps (leaving X in [-2.4, +2.4] completely flush & walkable)
    for (const side of [-1, 1]) {
      poolOxide.get(64).addBox(side * 14.0, 0.21, 17.35, 22.4, 0.10, 0.70, colOxide, { groundY: 0.16 });
      poolPlinth.get(64).addBox(side * 14.0, 0.20, 17.72, 22.6, 0.08, 0.28, colCantera, { groundY: 0.16 });
    }

    // Central Patio stone floor & decorative geometric cross-paths
    poolPlinth.get(64).addBox(0, 0.165, 0, 26.0, 0.015, 20.0, shadeColor(colSidewalk, 0.96), { groundY: 0.16 });
    poolOxide.get(64).addBox(0, 0.175, 0, 26.0, 0.014, 3.2, shadeColor(colTerra, 0.92), { groundY: 0.16 });
    poolOxide.get(64).addBox(0, 0.175, 0, 3.2, 0.014, 20.0, shadeColor(colTerra, 0.92), { groundY: 0.16 });

    // Courtyard Octagonal Cantera Fountain at (0, 0.16, 0)
    const fx = 0;
    const fz = 0;
    const ms = poolPlinth.get(2048);
    ms.addRing(fx, 0.17, fz, 2.25, 2.75, 0.56, 8, colCantera, { groundY: 0.16 });
    ms.addRing(fx, 0.73, fz, 2.15, 2.86, 0.14, 8, colStuccoLight, { groundY: 0.16 });
    ms.addCylinder(fx, 0.17, fz, 2.24, 2.24, 0.42, 8, colWater, { groundY: 0.16 });
    ms.addCylinder(fx, 0.52, fz, 0.58, 0.34, 1.38, 12, colCantera, { groundY: 0.16 });
    ms.addLathe(fx, 1.72, fz, [
      [0.0, 0.0], [0.95, 0.08], [1.22, 0.28], [1.14, 0.38], [0.28, 0.22], [0.22, 0.85], [0.58, 0.98], [0.46, 1.12], [0.0, 1.48],
    ], 12, colStuccoLight, { groundY: 0.16 });

    // Corner courtyard garden beds (flush off-walkway planters)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bx = sx * 6.8;
        const bz = sz * 5.2;
        poolPlinth.get(128).addBox(bx, 0.34, bz, 6.4, 0.36, 4.4, colCantera, { groundY: 0.16 });
        poolOxide.get(128).addBox(bx, 0.53, bz, 6.6, 0.06, 4.6, colOxide, { groundY: 0.16 });
      }
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({
      name: "Plaza_Plinth_And_Steps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (hollow front wall around entrance_main!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matStucco, "el_refugio_walls");
    const poolBase = createPrimPool(grp, matOxideTrim, "el_refugio_wainscot");
    const poolFloor = createPrimPool(grp, matCantera, "el_refugio_interior_floor");

    const y0 = 0.16;
    const hMain = 8.24; // roof eave at Y = 8.40m
    const yc = y0 + hMain * 0.5;
    const wainH = 1.45;

    // --- FRONT +Z WING (Z = +10.2..+17.0, 6.8m deep) ---
    // Split front facade wall cleanly around entrance_main opening: X in [-2.2, +2.2], Y in [0.16, 4.76]
    const fWallZ = 16.55; // outer face strictly at Z = +17.00m (depth 0.9m)
    const fWallD = 0.90;
    // Left bay (X: -25.0..-2.2 = 22.8m)
    poolWall.get(64).addBox(-13.6, yc, fWallZ, 22.8, hMain, fWallD, colStucco, { groundY: 0.0 });
    poolBase.get(64).addBox(-13.6, y0 + wainH * 0.5, 16.96, 22.8, wainH, 0.14, colOxide, { groundY: 0.0 });
    // Right bay (X: +2.2..+25.0 = 22.8m)
    poolWall.get(64).addBox(13.6, yc, fWallZ, 22.8, hMain, fWallD, colStucco, { groundY: 0.0 });
    poolBase.get(64).addBox(13.6, y0 + wainH * 0.5, 16.96, 22.8, wainH, 0.14, colOxide, { groundY: 0.0 });
    // Upper transom wall ABOVE the open doorway (X: -2.2..+2.2, Y: 4.76..8.40)
    poolWall.get(64).addBox(0, (4.76 + 8.40) * 0.5, fWallZ, 4.4, 8.40 - 4.76, fWallD, colStucco, { groundY: 0.0 });

    // Front wing left/right interior enclosed galleries (leaving central zaguán X in [-2.2, +2.2] HOLLOW!)
    poolWall.get(64).addBox(-13.6, yc, 13.6, 22.8, hMain, 5.8, colStuccoWarm, { groundY: 0.0 });
    poolWall.get(64).addBox(13.6, yc, 13.6, 22.8, hMain, 5.8, colStuccoWarm, { groundY: 0.0 });
    // Flat ceiling slab over the zaguán vestibule (Y: 4.76..8.40)
    poolWall.get(64).addBox(0, (4.76 + 8.40) * 0.5, 13.2, 4.4, 8.40 - 4.76, 6.0, colStuccoLight, { groundY: 0.0 });

    // Central raised front gable bay (over entrance_main, Y: 8.40..10.60)
    poolWall.get(64).addBox(0, 9.50, 15.6, 12.6, 2.20, 3.0, colStucco, { groundY: 0.0 });

    // --- REAR -Z WING (Z = -21.0..-10.2, 10.8m deep) ---
    poolWall.get(64).addBox(0, yc, -16.8, 50.0, hMain, 8.4, colStucco, { groundY: 0.0 });
    poolBase.get(64).addBox(0, y0 + wainH * 0.5, -21.02, 50.0, wainH, 0.14, colOxide, { groundY: 0.0 });

    // Chapel raised central volume on rear wing supporting the cupola drum
    poolWall.get(64).addBox(0, 9.3, -15.6, 14.0, 2.0, 11.2, colStucco, { groundY: 0.0 });

    // --- WEST -X & EAST +X CLOISTER WINGS (X = ±16.8..±25.0, Z = -12.6..+12.6) ---
    for (const side of [-1, 1]) {
      poolWall.get(64).addBox(side * 20.9, yc, 0.0, 8.2, hMain, 25.2, colStucco, { groundY: 0.0 });
      poolBase.get(64).addBox(side * 25.02, y0 + wainH * 0.5, 0.0, 0.14, wainH, 25.2, colOxide, { groundY: 0.0 });
      // Courtyard-side cloister upper gallery wall
      poolFloor.get(64).addBox(side * 14.9, 4.45, 0.0, 3.8, 0.30, 25.2, colCantera, { groundY: 0.0 });
    }
    // Front & rear courtyard cloister walkway slab / mezzanine floor
    poolFloor.get(64).addBox(0, 4.45, 11.6, 26.8, 0.30, 2.8, colCantera, { groundY: 0.0 });
    poolFloor.get(64).addBox(0, 4.45, -11.6, 26.8, 0.30, 2.8, colCantera, { groundY: 0.0 });

    // Grounded corner pilasters wrapping exterior corners
    const corners = [
      [-25.0, 17.0], [25.0, 17.0], [-25.0, -21.0], [25.0, -21.0],
    ];
    for (const [cx, cz] of corners) {
      poolFloor.get(64).addBox(cx, yc, cz, 1.05, hMain + 0.1, 1.05, colCantera, { groundY: 0.0 });
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({
      name: "Primary_Architectural_Volume",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. entrance_main (TRUE OPEN walkable portal on +Z facing Calle Donato Guerra)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "entrance_main_cantera");
    const poolOxide = createPrimPool(grp, matOxideTrim, "entrance_main_trim");
    const poolWood = createPrimPool(grp, matWood, "entrance_main_doors_open");
    const poolIron = createPrimPool(grp, matIron, "entrance_main_iron");
    const poolAmber = createPrimPool(grp, matAmberOled, "entrance_main_lanterns");

    // Walkable vestibule floor from Z = +17.2 inward to Z = +10.0 (7.2m deep >= 4.8m)
    poolStone.get(64).addBox(0, 0.165, 13.6, 4.6, 0.016, 7.2, colCantera, { groundY: 0.16 });
    // Sculpted stone threshold runner strips inside the hollow zaguán
    for (let i = 0; i < 6; i++) {
      poolOxide.get(64).addBox(0, 0.176, 16.4 - i * 1.12, 4.2, 0.014, 0.18, colTerra, { groundY: 0.16 });
    }

    // Hollow sculpted portal jambs & pilasters flanking the 4.4m-wide opening (X = ±2.2..±3.1)
    for (const side of [-1, 1]) {
      poolStone.get(128).addBox(side * 2.65, 2.46, 17.08, 0.90, 4.60, 0.72, colCantera, { groundY: 0.16 });
      poolOxide.get(128).addBox(side * 2.65, 0.68, 17.16, 1.06, 1.04, 0.84, colOxide, { groundY: 0.16 });
      // Fluted classical engaged columns flanking portal
      poolStone.get(512).addCylinder(side * 3.15, 0.72, 17.36, 0.34, 0.30, 4.04, 14, colStuccoLight, { flutes: 10, groundY: 0.16 });
      poolStone.get(128).addBox(side * 3.15, 4.86, 17.36, 0.84, 0.28, 0.84, colCantera, { groundY: 0.16 });
      // Interior open timber double doors pinned flat against the inner vestibule walls
      poolWood.get(128).addBox(side * 2.08, 2.26, 15.65, 0.14, 4.10, 1.85, colWood, { groundY: 0.16 });
      poolIron.get(128).addBox(side * 2.00, 1.45, 15.65, 0.04, 0.10, 1.75, colDark, { groundY: 0.16 });
      poolIron.get(128).addBox(side * 2.00, 3.10, 15.65, 0.04, 0.10, 1.75, colDark, { groundY: 0.16 });
    }

    // Semicircular portal arch spanning cleanly above Y = 4.76m doorway clearance
    poolStone.get(1024).addArch(0, 2.56, 17.08, 6.2, 3.55, 0.88, 0.62, 20, colCantera, { keystone: true, spandrel: true, groundY: 0.16 });
    // Projecting neoclassical portal marquee / entablature & triangular pediment
    poolStone.get(128).addCorniceProfile(0, 6.18, 17.05, 8.2, 0.85, null, colStuccoLight, { height: 0.56, zOffset: 0.0 });
    poolOxide.get(128).addBox(0, 6.02, 17.22, 7.6, 0.28, 0.62, colOxide, { groundY: 0.16 });
    poolStone.get(128).addGabledRoof(0, 6.72, 17.25, 7.8, 1.28, 1.05, colCantera, { ridgeAlong: "z", overhang: 0.16, gableWalls: true, gableRgba: colStucco });
    // Emblematic bronze medallion inside the pediment tympanum
    poolAmber.get(128).addCylinder(0, 7.12, 17.64, 0.42, 0.42, 0.12, 16, colAmber);
    poolIron.get(128).addRing(0, 7.12, 17.66, 0.42, 0.50, 0.14, 16, colDark);

    // Interior vaulted vestibule ribs & warm amber ceiling lanterns
    for (let i = 0; i < 4; i++) {
      const rz = 16.0 - i * 1.65;
      poolStone.get(128).addBox(0, 4.66, rz, 4.4, 0.20, 0.34, colCantera, { groundY: 0.16 });
    }
    addPendantLantern(poolIron, poolAmber, 0, 4.62, 14.9, colDark, colAmber);
    addPendantLantern(poolIron, poolAmber, 0, 4.62, 11.8, colDark, colAmber);

    // Warm exterior portal sconces flanking the doorway
    for (const side of [-1, 1]) {
      poolIron.get(128).addBox(side * 3.85, 3.15, 17.22, 0.14, 0.14, 0.42, colDark);
      poolAmber.get(128).addCylinder(side * 3.85, 3.24, 17.38, 0.11, 0.15, 0.30, 6, colAmber);
      poolIron.get(128).addCylinder(side * 3.85, 3.54, 17.38, 0.20, 0.04, 0.14, 6, colDark);
    }

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (Exterior pilasters + 4-sided Patio Arcades)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matCantera, "facade_pilasters_and_arcades");
    const poolOxide = createPrimPool(grp, matOxideTrim, "facade_stringcourses");
    const poolIron = createPrimPool(grp, matIron, "courtyard_lantern_iron");
    const poolAmber = createPrimPool(grp, matAmberOled, "courtyard_lantern_amber");

    // Front +Z exterior engaged pilasters flanking entrance_main
    const frontXs = [-21.5, -17.5, -13.5, -9.5, -5.8, 5.8, 9.5, 13.5, 17.5, 21.5];
    for (const px of frontXs) {
      poolStone.get(128).addBox(px, 4.30, 17.12, 0.62, 8.15, 0.28, colCantera, { groundY: 0.16 });
      poolOxide.get(64).addBox(px, 0.90, 17.18, 0.78, 1.48, 0.32, colOxide, { groundY: 0.16 });
      poolStone.get(64).addBox(px, 8.10, 17.20, 0.84, 0.32, 0.38, colStuccoLight, { groundY: 0.16 });
    }
    // Mid-level horizontal belt molding (split cleanly left/right of entrance_main!)
    for (const side of [-1, 1]) {
      poolOxide.get(64).addBox(side * 14.3, 4.62, 17.14, 21.2, 0.22, 0.26, colOxide, { groundY: 0.16 });
      poolStone.get(64).addBox(side * 14.3, 4.78, 17.18, 21.4, 0.12, 0.32, colCantera, { groundY: 0.16 });
    }

    // Side & rear exterior pilasters
    for (let i = -4; i <= 4; i++) {
      const pz = -2.0 + i * 4.2;
      if (pz < -20.2 || pz > 16.2) continue;
      for (const side of [-1, 1]) {
        poolStone.get(128).addBox(side * 25.12, 4.30, pz, 0.28, 8.15, 0.62, colCantera, { groundY: 0.16 });
      }
    }
    for (let i = -5; i <= 5; i++) {
      const px = i * 4.4;
      poolStone.get(128).addBox(px, 4.30, -21.12, 0.62, 8.15, 0.28, colCantera, { groundY: 0.16 });
    }

    // 4-SIDED COLONIAL CLOISTER ARCADES (Portales del Patio Central)
    // Lower arcade level (Y = 0.16..4.45m) & Upper arcade level (Y = 4.60..8.30m)
    const arcadeSides = [
      { x: 0, z: 10.2, yaw: 0, count: 6, bayW: 4.3 },
      { x: 0, z: -10.2, yaw: Math.PI, count: 6, bayW: 4.3 },
      { x: -13.0, z: 0, yaw: Math.PI * 0.5, count: 5, bayW: 4.1 },
      { x: 13.0, z: 0, yaw: -Math.PI * 0.5, count: 5, bayW: 4.1 },
    ];
    for (const s of arcadeSides) {
      poolStone.get(4096).addArcadeRow(s.x, 0.16, s.z, s.count, s.bayW, 4.28, 0.68, 0.56, colCantera, {
        yaw: s.yaw,
        segs: 12,
        keystone: true,
        groundY: 0.16,
      });
      poolStone.get(4096).addArcadeRow(s.x, 4.60, s.z, s.count, s.bayW, 3.70, 0.56, 0.48, colStuccoLight, {
        yaw: s.yaw,
        segs: 10,
        keystone: true,
        groundY: 0.16,
      });
      // Hanging warm amber cloister lanterns inside the ground-floor bays
      const cy = Math.cos(s.yaw);
      const sy = Math.sin(s.yaw);
      for (let b = 0; b < s.count; b += 2) {
        const lx = -s.count * s.bayW * 0.5 + (b + 0.5) * s.bayW;
        const wx = s.x + lx * cy + 0.0 * sy;
        const wz = s.z - lx * sy + 0.0 * cy;
        addPendantLantern(poolIron, poolAmber, wx, 4.28, wz, colDark, colAmber);
      }
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({
      name: "Sculpted_Facade_Or_Colonade",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (Colonial windows + wrought-iron balconies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolStone = createPrimPool(grp, matCantera, "window_cantera_frames");
    const poolWood = createPrimPool(grp, matWood, "window_wood_mullions");
    const poolGlass = createPrimPool(grp, matGlass, "window_recessed_glass");
    const poolIron = createPrimPool(grp, matIron, "window_wrought_iron");

    const wOpts = { colStone: colCantera, colOxide, colWood, colGlass, colIron: colDark };

    // Front +Z facade windows (ground floor barred colonial + upper floor Juliet balconies)
    const frontWinXs = [-19.5, -15.5, -11.5, -7.6, 7.6, 11.5, 15.5, 19.5];
    for (const wx of frontWinXs) {
      addColonialWindow(poolStone, poolWood, poolGlass, poolIron, wx, 1.35, 17.02, 1.55, 2.45, 0, { ...wOpts, balcony: false });
      addColonialWindow(poolStone, poolWood, poolGlass, poolIron, wx, 5.15, 17.02, 1.55, 2.35, 0, { ...wOpts, balcony: true });
    }
    // Upper central rose/balcony window directly above entrance_main pediment (Y = 8.40..10.60)
    addColonialWindow(poolStone, poolWood, poolGlass, poolIron, 0, 8.45, 17.06, 2.1, 1.65, 0, { ...wOpts, balcony: true });

    // West (-X) & East (+X) facade windows
    const sideWinZs = [-16.0, -11.5, -7.0, -2.5, 2.0, 6.5, 11.0, 14.2];
    for (const wz of sideWinZs) {
      addColonialWindow(poolStone, poolWood, poolGlass, poolIron, -25.02, 1.35, wz, 1.48, 2.35, -Math.PI * 0.5, { ...wOpts, balcony: false });
      addColonialWindow(poolStone, poolWood, poolGlass, poolIron, -25.02, 5.15, wz, 1.48, 2.25, -Math.PI * 0.5, { ...wOpts, balcony: true });
      addColonialWindow(poolStone, poolWood, poolGlass, poolIron, 25.02, 1.35, wz, 1.48, 2.35, Math.PI * 0.5, { ...wOpts, balcony: false });
      addColonialWindow(poolStone, poolWood, poolGlass, poolIron, 25.02, 5.15, wz, 1.48, 2.25, Math.PI * 0.5, { ...wOpts, balcony: true });
    }

    // Rear (-Z) facade windows
    const rearWinXs = [-20.0, -15.5, -11.0, -6.6, 6.6, 11.0, 15.5, 20.0];
    for (const wx of rearWinXs) {
      addColonialWindow(poolStone, poolWood, poolGlass, poolIron, wx, 1.35, -21.02, 1.50, 2.35, Math.PI, { ...wOpts, balcony: false });
      addColonialWindow(poolStone, poolWood, poolGlass, poolIron, wx, 5.15, -21.02, 1.50, 2.25, Math.PI, { ...wOpts, balcony: true });
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({
      name: "Recessed_Glazing_And_Frames",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Stepped cornices, balustrades, finials, bell gable)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolStone = createPrimPool(grp, matCantera, "cornice_and_parapet_stone");
    const poolOxide = createPrimPool(grp, matOxideTrim, "cornice_oxide_trim");
    const poolAmber = createPrimPool(grp, matAmberOled, "cornice_warm_accent_strips");

    // Continuous mitered wrap cornice around main compound roofline (Y = 8.20..8.82m)
    poolStone.get(1024).addCorniceProfile(0, 8.20, -2.0, 50.2, 0.58, null, colStuccoLight, {
      wrapRect: [50.2, 38.2],
      height: 0.62,
      groundY: 0.0,
    });
    poolOxide.get(256).addCorniceProfile(0, 8.00, -2.0, 50.0, 0.36, null, colOxide, {
      wrapRect: [50.0, 38.0],
      height: 0.22,
      groundY: 0.0,
    });

    // Subtle warm-amber architectural cornice graze accent strips
    poolAmber.get(128).addBox(0, 8.12, 17.24, 48.0, 0.08, 0.08, colAmber);
    poolAmber.get(128).addBox(0, 8.12, -21.24, 48.0, 0.08, 0.08, colAmber);
    poolAmber.get(128).addBox(-25.24, 8.12, -2.0, 0.08, 0.08, 36.0, colAmber);
    poolAmber.get(128).addBox(25.24, 8.12, -2.0, 0.08, 0.08, 36.0, colAmber);

    // Classic colonial stepped parapet walls & decorative urn/ball finials (almenas)
    const addFinial = (x, y, z) => {
      poolStone.get(256).addLathe(x, y, z, [
        [0.24, 0.0], [0.24, 0.16], [0.14, 0.28], [0.22, 0.52], [0.14, 0.72], [0.06, 0.84], [0.0, 0.92],
      ], 10, colStuccoLight);
    };

    // Front & rear parapets
    for (const pz of [16.92, -20.92]) {
      poolStone.get(64).addBox(0, 9.15, pz, 50.2, 0.70, 0.44, colStucco, { groundY: 0.0 });
      poolOxide.get(64).addBox(0, 9.54, pz, 50.4, 0.12, 0.54, colOxide, { groundY: 0.0 });
      for (let i = -5; i <= 5; i++) {
        if (pz > 0 && Math.abs(i) <= 1) continue;
        addFinial(i * 4.8, 9.60, pz);
      }
    }
    // Side parapets
    for (const px of [-24.92, 24.92]) {
      poolStone.get(64).addBox(px, 9.15, -2.0, 0.44, 0.70, 38.2, colStucco, { groundY: 0.0 });
      poolOxide.get(64).addBox(px, 9.54, -2.0, 0.54, 0.12, 38.4, colOxide, { groundY: 0.0 });
      for (let i = -4; i <= 4; i++) {
        addFinial(px, 9.60, -2.0 + i * 4.4);
      }
    }

    // Front central elevated pediment cresting (Y = 10.6..12.1m)
    poolStone.get(128).addCorniceProfile(0, 10.50, 15.6, 13.0, 0.50, null, colStuccoLight, {
      wrapRect: [13.0, 3.2],
      height: 0.48,
      groundY: 0.0,
    });
    poolStone.get(128).addGabledRoof(0, 10.98, 17.0, 10.6, 1.32, 0.65, colOxide, { ridgeAlong: "z", overhang: 0.18, gableWalls: true, gableRgba: colStucco });
    addFinial(-5.8, 10.98, 17.0);
    addFinial(5.8, 10.98, 17.0);
    addFinial(0, 12.30, 17.0);

    // Inner courtyard parapet cornice
    poolStone.get(512).addCorniceProfile(0, 8.20, 0.0, 26.2, 0.40, null, colStuccoLight, {
      wrapRect: [26.2, 20.6],
      height: 0.44,
      groundY: 0.0,
    });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({
      name: "Cornice_And_Parapet_Trim",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Barrel-tile roofs + iconic Chapel Cupola to 15.95m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolTile = createPrimPool(grp, matTerracotta, "teja_de_barro_roofs");
    const poolStone = createPrimPool(grp, matCantera, "cupola_drum_stone");
    const poolOxide = createPrimPool(grp, matOxideTrim, "cupola_ribs_oxide");
    const poolIron = createPrimPool(grp, matIron, "cupola_cross_iron");
    const poolAmber = createPrimPool(grp, matAmberOled, "cupola_lantern_amber");

    // 4-sided pitched terracotta barrel-tile cloister roofs (teja de barro)
    poolTile.get(4096).addPitchedTileRoof(0, 8.40, 13.6, 49.0, 1.55, 6.6, colTerra, {
      ridgeAlong: "x",
      tilePitch: 0.65,
      maxCourses: 28,
      overhang: 0.35,
      gableWalls: true,
      gableRgba: colStucco,
    });
    poolTile.get(4096).addPitchedTileRoof(0, 8.40, -16.8, 49.0, 1.75, 8.2, colTerra, {
      ridgeAlong: "x",
      tilePitch: 0.65,
      maxCourses: 28,
      overhang: 0.35,
      gableWalls: true,
      gableRgba: colStucco,
    });
    for (const side of [-1, 1]) {
      poolTile.get(4096).addPitchedTileRoof(side * 20.9, 8.40, -1.6, 8.0, 1.55, 25.0, colTerra, {
        ridgeAlong: "z",
        tilePitch: 0.68,
        maxCourses: 26,
        overhang: 0.35,
        gableWalls: true,
        gableRgba: colStucco,
      });
    }

    // Iconic Centro Cultural El Refugio Chapel Cupola (centered at X = 0, Z = -15.6, Y = 10.3..15.95m)
    const cx = 0;
    const cz = -15.6;
    const yDrumBase = 10.25;
    const drumH = 2.05;
    const rDrum = 4.15;

    // Octagonal masonry base pedestal
    poolStone.get(512).addCylinder(cx, yDrumBase, cz, rDrum + 0.35, rDrum + 0.25, 0.55, 8, colCantera, { groundY: 0.0 });
    // Drum cylinder with pilasters & glowing warm amber clerestory windows
    poolStone.get(512).addCylinder(cx, yDrumBase + 0.55, cz, rDrum, rDrum, drumH, 8, colStuccoLight, { groundY: 0.0 });
    poolOxide.get(256).addRing(cx, yDrumBase + 0.55 + drumH, cz, rDrum - 0.15, rDrum + 0.28, 0.26, 8, colOxide);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const wx = cx + Math.cos(a) * (rDrum + 0.04);
      const wz = cz + Math.sin(a) * (rDrum + 0.04);
      poolOxide.get(64).addBox(wx, yDrumBase + 1.55, wz, 0.34, drumH + 0.08, 0.34, colOxide, { yaw: -a });
      const wa = a + Math.PI / 8;
      const lx = cx + Math.cos(wa) * (rDrum - 0.06);
      const lz = cz + Math.sin(wa) * (rDrum - 0.06);
      poolAmber.get(64).addBox(lx, yDrumBase + 1.55, lz, 0.22, 1.05, 0.72, colAmber, { yaw: -wa });
    }

    // Ribbed terracotta dome rising from Y = 12.95 to Y = 14.55m
    const yDomeBase = yDrumBase + 0.55 + drumH + 0.12;
    poolTile.get(1024).addLathe(cx, yDomeBase, cz, [
      [rDrum + 0.08, 0.0],
      [rDrum - 0.05, 0.32],
      [rDrum - 0.42, 0.72],
      [rDrum - 1.08, 1.12],
      [rDrum - 2.02, 1.44],
      [rDrum - 2.95, 1.62],
      [1.05, 1.68],
    ], 16, colTerra, { groundY: 0.0 });
    // Sculpted radiating cream ribs on the dome
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const ang = t * Math.PI * 0.46;
        const rad = Math.cos(ang) * (rDrum + 0.08);
        const ry = yDomeBase + Math.sin(ang) * 1.66;
        pts.push([cx + Math.cos(a) * rad, ry, cz + Math.sin(a) * rad]);
      }
      poolStone.get(256).addTube(pts, 0.11, 6, colStuccoLight);
    }

    // Cupola lantern & crowning iron cross (apex strictly at Y = 15.95m)
    const yLantern = yDomeBase + 1.52;
    poolStone.get(256).addCylinder(cx, yLantern, cz, 1.02, 0.94, 0.78, 8, colStuccoLight);
    poolAmber.get(128).addCylinder(cx, yLantern + 0.14, cz, 0.78, 0.78, 0.48, 8, colAmber);
    poolOxide.get(256).addLathe(cx, yLantern + 0.78, cz, [
      [1.08, 0.0], [0.85, 0.24], [0.42, 0.50], [0.0, 0.66],
    ], 10, colOxide);
    poolIron.get(128).addBox(cx, yLantern + 1.42, cz, 0.09, 0.80, 0.09, colDark);
    poolIron.get(128).addBox(cx, yLantern + 1.56, cz, 0.48, 0.08, 0.08, colDark);

    // Subtle azotea terracotta coping & traditional skylight monitors on side wings
    for (const side of [-1, 1]) {
      poolStone.get(128).addBox(side * 16.5, 8.95, 13.6, 2.8, 0.45, 2.2, colStuccoLight);
      poolAmber.get(64).addBox(side * 16.5, 9.20, 13.6, 2.2, 0.10, 1.6, shadeColor(colAmber, 0.85));
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({
      name: "Roof_Cupola_Or_Azotea_Detail",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (Off-asphalt tree pits, lamps, benches, bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolBark = createPrimPool(grp, matWood, "trees_trunks_boughs");
    const poolLeaf = createPrimPool(grp, matFoliage, "trees_canopies");
    const poolStone = createPrimPool(grp, matCantera, "plaza_bollards_stone");
    const poolIron = createPrimPool(grp, matIron, "plaza_lamps_iron");
    const poolWood = createPrimPool(grp, matWood, "plaza_benches_wood");
    const poolAmber = createPrimPool(grp, matAmberOled, "plaza_lamps_amber");

    // Street trees strictly inside off-asphalt sidewalk pits (Z = +20.4m, well behind Z = +23.0m curb!)
    const streetTreeXs = [-25.5, -18.5, -10.5, 10.5, 18.5, 25.5];
    streetTreeXs.forEach((tx, idx) => {
      // Raised stone tree-pit curb ring
      poolStone.get(128).addRing(tx, 0.16, 20.4, 0.88, 1.15, 0.18, 8, colCantera, { groundY: 0.16 });
      const treeH = 7.4 + (idx % 3) * 0.65;
      poolLeaf.get(4096).addTreeCluster(tx, 0.16, 20.4, 1, 0.0, treeH, colBark, idx % 2 === 0 ? colJade : colLeaf, {
        seed: 1270 + idx * 97,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.16,
      });
    });

    // Courtyard lush garden bed trees & laurel clusters (inside the 4 courtyard planters)
    const courtyardBeds = [
      [-6.8, 5.2, 1271], [6.8, 5.2, 1272], [-6.8, -5.2, 1273], [6.8, -5.2, 1274],
    ];
    for (const [bx, bz, seed] of courtyardBeds) {
      poolLeaf.get(4096).addTreeCluster(bx, 0.50, bz, 2, 1.65, 5.8, colBark, colLeaf, {
        seed,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        groundY: 0.16,
      });
    }

    // Wrought-iron Tlaquepaque streetlamps along the banqueta & flanking entrance_main
    const lampXs = [-22.0, -14.5, -5.2, 5.2, 14.5, 22.0];
    for (const lx of lampXs) {
      addLampPost(poolIron, poolAmber, lx, 0.16, 21.8, 4.35, colDark, colAmber);
    }
    // Courtyard corner lamps
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLampPost(poolIron, poolAmber, sx * 10.6, 0.16, sz * 8.2, 3.65, colDark, colAmber);
      }
    }

    // Protective stone bollards along Calle Donato Guerra curb line (Z = +22.25m)
    for (let x = -28.0; x <= 28.0; x += 4.0) {
      if (Math.abs(x) < 3.6) continue; // keep entrance_main approach wide open
      addBollard(poolStone, poolAmber, x, 0.16, 22.25, colCantera, colAmber);
    }

    // Colonial wood & iron park benches on the front plaza & courtyard
    for (const bx of [-12.5, -7.8, 7.8, 12.5]) {
      addBench(poolWood, poolIron, bx, 0.16, 18.85, 0, colWood, colDark);
    }
    addBench(poolWood, poolIron, -3.9, 0.16, 0.0, Math.PI * 0.5, colWood, colDark);
    addBench(poolWood, poolIron, 3.9, 0.16, 0.0, -Math.PI * 0.5, colWood, colDark);

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({
      name: "Plaza_Bollards_Trees_Lamps",
      mesh: grp.index,
    }));
  }

  // Root node linking every required part + entrance_main once
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childIds = [];
  for (const part of entry.requiredParts) {
    if (part === rootName) continue;
    if (nodeMap.has(part)) childIds.push(nodeMap.get(part));
  }
  if (!entry.requiredParts.includes("entrance_main") && nodeMap.has("entrance_main")) {
    childIds.push(nodeMap.get("entrance_main"));
  }

  scene.addNode({
    name: rootName,
    children: childIds,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const partsList = [rootName, ...entry.requiredParts.filter((p) => p !== rootName)];
  if (!partsList.includes("entrance_main")) {
    partsList.splice(3, 0, "entrance_main");
  }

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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: partsList,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 17,
        widthM: 4.4,
        heightM: 4.6,
        hollowDepthM: 6.8,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile}`);
  console.log(JSON.stringify(stats, null, 2));
}

buildL127();
