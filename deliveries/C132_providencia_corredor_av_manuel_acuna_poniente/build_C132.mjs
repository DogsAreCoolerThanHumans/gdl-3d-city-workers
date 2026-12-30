#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C132
 * Providencia Corredor Av Manuel Acuna Poniente (Guadalajara, Jalisco)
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
const SHARD_ID = "C132";
const BUILDER_NAME = "build_C132.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Manuel Acuna";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = list.find((s) => s.id === id);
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

function hash01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function addBeveledBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  pool.get(64).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

/**
 * Helper to draw a sculpted recessed window with sill, frame, glass pane,
 * lintel molding, and optional wrought-iron Juliette/cantilevered balcony.
 */
function addFacadeWindow(
  pools,
  wx,
  wy,
  wz,
  faceDirZ, // +1 faces +Z, -1 faces -Z
  w,
  h,
  cols,
  opts = {}
) {
  const {
    balcony = false,
    balconyDepth = 0.72,
    ironRails = 6,
    archTop = false,
    shutter = false,
    groundY = 0.0,
  } = opts;
  const mbWall = pools.masonry.get(360);
  const mbMetal = pools.metal.get(420);
  const mbGlass = pools.glass.get(64);
  const mbWood = pools.wood.get(160);

  const dFrame = 0.14;
  const recessZ = wz - faceDirZ * 0.14;
  const trimZ = wz + faceDirZ * 0.07;

  // Recessed glass pane
  mbGlass.addBox(wx, wy, recessZ, w - 0.16, h - 0.16, 0.06, cols.glassTint, {
    groundY,
  });

  // Outer surround jambs (left, right, top, bottom sill)
  const jW = 0.13;
  mbWall.addBox(wx - w * 0.5 + jW * 0.5, wy, trimZ, jW, h + 0.12, dFrame + 0.06, cols.trim, { groundY });
  mbWall.addBox(wx + w * 0.5 - jW * 0.5, wy, trimZ, jW, h + 0.12, dFrame + 0.06, cols.trim, { groundY });
  // Projecting sill
  mbWall.addBox(wx, wy - h * 0.5 - 0.07, wz + faceDirZ * 0.12, w + 0.28, 0.14, 0.28, shadeColor(cols.trim, 1.04), { groundY });
  // Lintel / header molding
  mbWall.addBox(wx, wy + h * 0.5 + 0.10, wz + faceDirZ * 0.12, w + 0.30, 0.18, 0.28, shadeColor(cols.trim, 1.03), { groundY });
  mbWall.addBox(wx, wy + h * 0.5 + 0.22, wz + faceDirZ * 0.16, w + 0.40, 0.08, 0.34, shadeColor(cols.accent, 0.96), { groundY });

  if (archTop) {
    mbWall.addArch(
      wx,
      wy + h * 0.5 - 0.36,
      wz + faceDirZ * 0.06,
      w,
      0.56,
      0.20,
      0.16,
      10,
      cols.trim,
      { groundY, spandrel: false, keystone: true }
    );
  }

  // Dark bronze window mullions
  const frameZ = wz - faceDirZ * 0.09;
  mbMetal.addBox(wx, wy, frameZ, 0.06, h - 0.12, 0.08, cols.iron, { groundY });
  mbMetal.addBox(wx, wy + h * 0.08, frameZ, w - 0.12, 0.06, 0.08, cols.iron, { groundY });
  mbMetal.addBox(wx, wy - h * 0.5 + 0.05, frameZ, w - 0.08, 0.08, 0.09, cols.iron, { groundY });
  mbMetal.addBox(wx, wy + h * 0.5 - 0.05, frameZ, w - 0.08, 0.08, 0.09, cols.iron, { groundY });

  // Optional warm parota wood shutters flanking the window
  if (shutter) {
    const shW = 0.26;
    const shZ = wz + faceDirZ * 0.11;
    mbWood.addBox(wx - w * 0.5 - shW * 0.5 - 0.02, wy, shZ, shW, h - 0.06, 0.06, cols.wood, { groundY });
    mbWood.addBox(wx + w * 0.5 + shW * 0.5 + 0.02, wy, shZ, shW, h - 0.06, 0.06, cols.wood, { groundY });
  }

  // Optional cantilevered wrought-iron balcony
  if (balcony) {
    const bW = w + 0.56;
    const bY = wy - h * 0.5 - 0.12;
    const bCz = wz + faceDirZ * (balconyDepth * 0.5 + 0.02);
    // Stone slab + corbel brackets
    mbWall.addBox(wx, bY, bCz, bW, 0.16, balconyDepth, cols.trim, { groundY });
    mbWall.addBox(wx - bW * 0.36, bY - 0.16, wz + faceDirZ * 0.28, 0.16, 0.24, 0.42, shadeColor(cols.trim, 0.88), { groundY });
    mbWall.addBox(wx + bW * 0.36, bY - 0.16, wz + faceDirZ * 0.28, 0.16, 0.24, 0.42, shadeColor(cols.trim, 0.88), { groundY });

    // Wrought-iron balustrade
    const railH = 0.96;
    const fZ = wz + faceDirZ * (balconyDepth - 0.04);
    const railY = bY + 0.08 + railH;
    // Top & bottom bars (front + sides)
    mbMetal.addBox(wx, railY, fZ, bW - 0.06, 0.06, 0.06, cols.iron, { groundY });
    mbMetal.addBox(wx, bY + 0.18, fZ, bW - 0.06, 0.045, 0.045, cols.iron, { groundY });
    mbMetal.addBox(wx - bW * 0.5 + 0.05, railY, bCz, 0.06, 0.06, balconyDepth - 0.06, cols.iron, { groundY });
    mbMetal.addBox(wx + bW * 0.5 - 0.05, railY, bCz, 0.06, 0.06, balconyDepth - 0.06, cols.iron, { groundY });
    // Front balusters
    for (let i = 0; i <= ironRails; i++) {
      const t = i / ironRails;
      const bx = wx - (bW * 0.5 - 0.08) + t * (bW - 0.16);
      mbMetal.addCylinder(bx, bY + 0.08, fZ, 0.022, 0.022, railH, 6, cols.iron, { groundY, capTop: false, capBottom: false });
    }
    // Side balusters
    mbMetal.addCylinder(wx - bW * 0.5 + 0.05, bY + 0.08, wz + faceDirZ * (balconyDepth * 0.5), 0.022, 0.022, railH, 6, cols.iron, { groundY, capTop: false, capBottom: false });
    mbMetal.addCylinder(wx + bW * 0.5 - 0.05, bY + 0.08, wz + faceDirZ * (balconyDepth * 0.5), 0.022, 0.022, railH, 6, cols.iron, { groundY, capTop: false, capBottom: false });
    // Subtle decorative horizontal bar
    mbMetal.addBox(wx, bY + 0.08 + railH * 0.52, fZ, bW - 0.12, 0.032, 0.032, shadeColor(cols.accent, 0.90), { groundY });
  }
}

/**
 * Helper to draw a stepped side window (facing +X or -X) for urban block depth.
 */
function addSideWindow(pools, wx, wy, wz, faceDirX, w, h, cols) {
  const mbWall = pools.masonry.get(160);
  const mbMetal = pools.metal.get(120);
  const mbGlass = pools.glass.get(64);
  const recessX = wx - faceDirX * 0.10;
  const trimX = wx + faceDirX * 0.06;

  mbGlass.addBox(recessX, wy, wz, 0.06, h - 0.14, w - 0.14, cols.glassTint, {});
  mbWall.addBox(trimX, wy - h * 0.5 - 0.06, wz, 0.22, 0.12, w + 0.22, cols.trim, {});
  mbWall.addBox(trimX, wy + h * 0.5 + 0.08, wz, 0.22, 0.14, w + 0.24, cols.trim, {});
  mbWall.addBox(trimX, wy, wz - w * 0.5 + 0.06, 0.16, h + 0.06, 0.12, cols.trim, {});
  mbWall.addBox(trimX, wy, wz + w * 0.5 - 0.06, 0.16, h + 0.06, 0.12, cols.trim, {});
  mbMetal.addBox(wx - faceDirX * 0.05, wy, wz, 0.07, h - 0.12, 0.05, cols.iron, {});
}

function buildC132() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C132_Providencia_Corredor_Av_Manuel_Acuna_Poniente");

  // =========================================================================
  // PBR Materials (Strict Warm Zero-Blue Guadalajara Palette)
  // =========================================================================
  const matAsphaltCurb = scene.addMaterial("Asfalto_Y_Banqueta_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matCanteraStucco = scene.addMaterial("Cantera_Y_Estuco_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Parota_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matMetalIron = scene.addMaterial("Herreria_Y_Bronce_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Providencia", {
    baseColorFactor: [0.36, 0.29, 0.21, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Manuel_Acuna", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_Providencia", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.56, 0.16],
    doubleSided: true,
  });

  // Palette anchored on WORK_QUEUE.json paletteHexes + warm accents
  const cCream = hexToLinear("#EAE1D2");
  const cSand = hexToLinear("#C8B398");
  const cTerra = hexToLinear("#8A5A3B");
  const cTerraTile = hexToLinear("#B45B3A");
  const cCharcoal = hexToLinear("#46423D");
  const cAsphalt = hexToLinear("#2E2A27");
  const cConcrete = hexToLinear("#BEB4A5");
  const cCurbLight = hexToLinear("#D5CAB8");
  const cApron = hexToLinear("#A89D8E");
  const cJade = hexToLinear("#2D6A4F");
  const cFoliageMid = hexToLinear("#427B52");
  const cPrimavera = hexToLinear("#FFB74D");
  const cBlossomWarm = hexToLinear("#C47A68"); // warm rose-plum stand-in (strictly zero-blue)
  const cAccentBronze = hexToLinear("#D8914E");
  const cOrange = hexToLinear("#FF6B00");
  const cIron = hexToLinear("#2A2622");
  const cWood = hexToLinear("#6F462A");
  const cWhiteRoof = hexToLinear("#EFE8DC");
  const cGlass = hexToLinear("#4B3C2B");
  const cSoil = hexToLinear("#4C3828");
  const cTactile = hexToLinear("#E6A832");
  const cIvory = hexToLinear("#F3ECE0");
  const cOchre = hexToLinear("#C99664");
  const cWarmStone = hexToLinear("#D8C6AC");
  const cSolarDark = hexToLinear("#3B332C");

  // Corridor Coordinate Layout (68m X x 92m Z, base Y = 0.0000m):
  //   X in [-34, +34] (68m)
  //   Z in [-46, +46] (92m)
  //   Central Av. Manuel Acuna carriageway: Z in [-8.0, +8.0] (median island Z in [-1.1, +1.1])
  //   North inner banqueta (0.16m): Z in [-13.5, -8.0]
  //   North outer banqueta (0.16m): Z in [-43.5, -39.5], North roadway Z in [-46.0, -43.5]
  //   North Facade Block footprint: X in [-28.0, +28.0], Z in [-39.5, -13.5]
  //   South inner banqueta (0.16m): Z in [+8.0, +13.5]
  //   South Facade Block footprint: X in [-28.0, +28.0], Z in [+13.5, +36.0]
  //   South street-front banqueta (0.16m): Z in [+36.0, +41.5]
  //   South street-front roadway: Z in [+41.5, +46.0]
  //   West/East perimeter banquetas (0.16m): X in [-32.0, -28.0] and [+28.0, +32.0]
  //   West/East edge asphalt strips: X in [-34.0, -32.0] and [+32.0, +34.0]
  //   TRUE OPEN entrance_main on +Z facade at (localX = 0.0, localZ = +36.0):
  //     width = 3.60m (X in [-1.80, +1.80]), height = 4.00m (Y in [0.16, 4.16]),
  //     hollow vestibule depth = 6.00m (Z = +36.0 inward to Z = +30.0).

  const childNodes = [];
  const registerNode = (name, grp) => {
    const idx = scene.addNode({ name, mesh: grp.index });
    childNodes.push(idx);
    return idx;
  };

  // Building block definitions (shared between facade walls and azoteas)
  const northBays = [
    { x0: -28.0, x1: -17.5, z0: -38.5, z1: -14.2, h: 11.4, floors: 3, wall: cCream, trim: cSand, accent: cTerra },
    { x0: -17.5, x1: -4.5, z0: -39.2, z1: -13.5, h: 15.6, floors: 4, wall: cWarmStone, trim: cIvory, accent: cAccentBronze },
    { x0: -4.5, x1: 8.5, z0: -38.8, z1: -14.0, h: 17.2, floors: 5, wall: cSand, trim: cCream, accent: cTerra },
    { x0: 8.5, x1: 19.0, z0: -39.0, z1: -13.6, h: 13.0, floors: 4, wall: cIvory, trim: cOchre, accent: cTerra },
    { x0: 19.0, x1: 28.0, z0: -38.2, z1: -14.4, h: 9.8, floors: 3, wall: cOchre, trim: cCream, accent: cCharcoal },
  ];

  const southBays = [
    { x0: -28.0, x1: -16.5, z0: 14.2, z1: 35.6, h: 10.8, floors: 3, wall: cIvory, trim: cSand, accent: cTerra },
    { x0: -16.5, x1: -7.5, z0: 13.8, z1: 36.0, h: 14.2, floors: 4, wall: cCream, trim: cOchre, accent: cAccentBronze },
    // Center hero bay hosting the TRUE OPEN entrance_main at X=0, Z=+36.0
    { x0: -7.5, x1: 7.5, z0: 13.6, z1: 36.0, h: 16.0, floors: 4, wall: cWarmStone, trim: cCream, accent: cTerra, hasEntranceMain: true },
    { x0: 7.5, x1: 18.0, z0: 13.8, z1: 36.0, h: 13.4, floors: 4, wall: cSand, trim: cIvory, accent: cAccentBronze },
    { x0: 18.0, x1: 28.0, z0: 14.4, z1: 35.6, h: 9.4, floors: 2, wall: cCream, trim: cTerra, accent: cCharcoal },
  ];

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (includes Y=0.000 asphalt roadbed)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const pRoad = createPrimPool(grp, matAsphaltCurb, "road_asphalt");
    const pCurb = createPrimPool(grp, matCanteraStucco, "banqueta_curbs");
    const pMark = createPrimPool(grp, matCanteraStucco, "road_markings");

    // Full grounded asphalt base plate resting strictly at Y = 0.0000
    pRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, cAsphalt, { groundY: 0.0 });

    // Subtle warm asphalt lane crown strips along central Av. Manuel Acuna
    for (const zc of [-4.6, 4.6]) {
      pRoad.get(64).addBox(0, 0.022, zc, 68.0, 0.012, 6.2, shadeColor(cAsphalt, 1.08), { groundY: 0.0 });
    }
    // Outer +Z and -Z road strips
    pRoad.get(64).addBox(0, 0.020, 43.75, 68.0, 0.010, 4.5, shadeColor(cAsphalt, 1.06), { groundY: 0.0 });
    pRoad.get(64).addBox(0, 0.020, -44.75, 68.0, 0.010, 2.5, shadeColor(cAsphalt, 1.06), { groundY: 0.0 });

    // Warm dashed lane dividers & zebra crosswalks (zero-blue ivory/amber)
    for (let x = -30; x <= 30; x += 6.0) {
      pMark.get(64).addBox(x, 0.031, -4.6, 2.8, 0.008, 0.14, cIvory, { groundY: 0.0 });
      pMark.get(64).addBox(x, 0.031, 4.6, 2.8, 0.008, 0.14, cIvory, { groundY: 0.0 });
      if (Math.abs(x) < 26) {
        pMark.get(64).addBox(x, 0.030, 43.6, 2.4, 0.008, 0.14, cPrimavera, { groundY: 0.0 });
      }
    }
    // Zebra crosswalks at West, Center, and East crossings of Av. Manuel Acuna
    for (const cx of [-29.0, 0.0, 29.0]) {
      for (let z = -7.2; z <= 7.2; z += 1.0) {
        if (Math.abs(z) < 1.35) continue;
        pMark.get(64).addBox(cx, 0.032, z, 2.6, 0.009, 0.48, cCream, { groundY: 0.0 });
      }
    }

    // Raised 0.16m continuous sidewalk slab helper with beveled curb edge
    const addSidewalkSlab = (cx, cz, sx, sz, bevelSides = {}) => {
      // Main concrete slab 0.00 -> 0.16m
      pCurb.get(64).addBox(cx, 0.08, cz, sx, 0.16, sz, cConcrete, { groundY: 0.0 });
      // Expansion joint grid lines on top
      const nX = Math.max(1, Math.floor(sx / 4.0));
      for (let i = 1; i < nX; i++) {
        const jx = cx - sx * 0.5 + (sx * i) / nX;
        pRoad.get(64).addBox(jx, 0.161, cz, 0.04, 0.004, sz - 0.16, shadeColor(cCharcoal, 1.05), { groundY: 0.0 });
      }
      // Beveled concrete curb lip (0.14m high + 0.04m chamfer)
      const lipW = 0.24;
      if (bevelSides.posZ) {
        pCurb.get(64).addBox(cx, 0.085, cz + sz * 0.5 + lipW * 0.4, sx + 0.08, 0.17, lipW, cCurbLight, { groundY: 0.0 });
        pCurb.get(64).addBox(cx, 0.17, cz + sz * 0.5 + lipW * 0.15, sx + 0.08, 0.03, lipW * 0.65, shadeColor(cCurbLight, 1.04), { groundY: 0.0 });
      }
      if (bevelSides.negZ) {
        pCurb.get(64).addBox(cx, 0.085, cz - sz * 0.5 - lipW * 0.4, sx + 0.08, 0.17, lipW, cCurbLight, { groundY: 0.0 });
        pCurb.get(64).addBox(cx, 0.17, cz - sz * 0.5 - lipW * 0.15, sx + 0.08, 0.03, lipW * 0.65, shadeColor(cCurbLight, 1.04), { groundY: 0.0 });
      }
      if (bevelSides.posX) {
        pCurb.get(64).addBox(cx + sx * 0.5 + lipW * 0.4, 0.085, cz, lipW, 0.17, sz + 0.08, cCurbLight, { groundY: 0.0 });
      }
      if (bevelSides.negX) {
        pCurb.get(64).addBox(cx - sx * 0.5 - lipW * 0.4, 0.085, cz, lipW, 0.17, sz + 0.08, cCurbLight, { groundY: 0.0 });
      }
    };

    // North block continuous banqueta ring (Z in [-43.5, -8.0], X in [-32.0, +32.0])
    addSidewalkSlab(0, -10.75, 64.0, 5.5, { posZ: true, posX: true, negX: true }); // inner avenue edge
    addSidewalkSlab(0, -41.5, 64.0, 4.0, { negZ: true, posX: true, negX: true });  // outer north edge
    addSidewalkSlab(-30.0, -26.5, 4.0, 26.0, { negX: true });
    addSidewalkSlab(30.0, -26.5, 4.0, 26.0, { posX: true });
    // North interior block base courtyard pad at 0.16m
    addSidewalkSlab(0, -26.5, 56.0, 26.0, {});

    // South block continuous banqueta ring (Z in [+8.0, +41.5], X in [-32.0, +32.0])
    addSidewalkSlab(0, 10.75, 64.0, 5.5, { negZ: true, posX: true, negX: true }); // inner avenue edge
    addSidewalkSlab(0, 38.75, 64.0, 5.5, { posZ: true, posX: true, negX: true }); // +Z street-front plaza banqueta!
    addSidewalkSlab(-30.0, 24.75, 4.0, 22.5, { negX: true });
    addSidewalkSlab(30.0, 24.75, 4.0, 22.5, { posX: true });
    // South interior block pad at 0.16m (clean walkable floor through entrance_main!)
    addSidewalkSlab(0, 24.75, 56.0, 22.5, {});

    // Warm travertine runner tile strictly on the entrance_main promenade (X in [-3.2, +3.2], Z in [30.0, 41.4])
    for (let i = 0; i < 6; i++) {
      const tz = 36.2 + i * 0.9;
      pMark.get(64).addBox(0, 0.166, tz, 4.2, 0.014, 0.78, i % 2 === 0 ? cIvory : cSand, { groundY: 0.0 });
    }

    // Raised 0.16m Central Boulevard Camellon (Median Island) segments along Av. Manuel Acuna
    for (const [x0, x1] of [[-26.5, -2.5], [2.5, 26.5]]) {
      const len = x1 - x0;
      const cx = (x0 + x1) * 0.5;
      pCurb.get(64).addBox(cx, 0.085, 0, len, 0.17, 2.2, cCurbLight, { groundY: 0.0 });
      pCurb.get(64).addBox(cx, 0.17, 0, len - 0.36, 0.03, 1.84, cSoil, { groundY: 0.0 });
      // Rounded-feel end caps
      pCurb.get(64).addCylinder(x0, 0.0, 0, 1.1, 1.06, 0.17, 12, cCurbLight, { groundY: 0.0 });
      pCurb.get(64).addCylinder(x1, 0.0, 0, 1.1, 1.06, 0.17, 12, cCurbLight, { groundY: 0.0 });
    }

    registerNode("Sidewalk_Banqueta_016m_BeveledCurb", grp);
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const pRamp = createPrimPool(grp, matAsphaltCurb, "wc_ramp_slabs");
    const pTac = createPrimPool(grp, matCanteraStucco, "wc_tactile_domes");

    const addRamp = (rx, rz, dirZ, yaw = 0) => {
      const w = 2.0;
      const len = 1.45;
      const mbR = pRamp.get(120);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const xf = (lx, ly, lz) => [rx + lx * c + lz * s, ly, rz - lx * s + lz * c];

      // Sloped concrete ramp quad (high side Y=0.16 inward, low lip Y=0.025 at curb)
      const p0 = xf(-w * 0.5, 0.164, -dirZ * len * 0.5);
      const p1 = xf(w * 0.5, 0.164, -dirZ * len * 0.5);
      const p2 = xf(w * 0.5, 0.028, dirZ * len * 0.5);
      const p3 = xf(-w * 0.5, 0.028, dirZ * len * 0.5);
      mbR.addFlatQuad(p0, p1, p2, p3, cCurbLight, { groundY: 0.0 });

      // Side flare wings
      const pL = xf(-w * 0.5 - 0.55, 0.164, dirZ * len * 0.5);
      const pR = xf(w * 0.5 + 0.55, 0.164, dirZ * len * 0.5);
      mbR.addFlatQuad(p0, p3, pL, pL, cApron, { groundY: 0.0 });
      mbR.addFlatQuad(p1, pR, p2, p2, cApron, { groundY: 0.0 });

      // Yellow tactile warning pad + grid of truncated domes
      const padCenter = xf(0, 0.072, dirZ * (len * 0.25));
      pTac.get(64).addBox(padCenter[0], padCenter[1], padCenter[2], w - 0.16, 0.035, 0.56, cTactile, { yaw, groundY: 0.0 });

      const mbT = pTac.get(400);
      for (let ix = -3; ix <= 3; ix++) {
        for (let iz = 0; iz < 3; iz++) {
          const dPos = xf(ix * 0.22, 0.095, dirZ * (len * 0.14 + iz * 0.15));
          mbT.addCylinder(dPos[0], dPos[1], dPos[2], 0.032, 0.022, 0.026, 6, shadeColor(cTactile, 1.06), { groundY: 0.0, capBottom: false });
        }
      }
    };

    // Crosswalk corner ramps along Av. Manuel Acuna (North & South inner curbs)
    for (const rx of [-29.0, 0.0, 29.0]) {
      addRamp(rx, -8.55, 1, 0);
      addRamp(rx, 8.55, -1, 0);
    }
    // Outer +Z street-front corner ramps & center crosswalk flanks
    for (const rx of [-29.0, -5.5, 5.5, 29.0]) {
      addRamp(rx, 40.95, 1, 0);
    }
    // Side street corner ramps
    for (const rz of [-12.0, 12.0, -40.5, 38.0]) {
      addRamp(-31.4, rz, 1, Math.PI * 0.5);
      addRamp(31.4, rz, -1, Math.PI * 0.5);
    }

    registerNode("Wheelchair_Tactile_Corner_Ramps", grp);
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const pApron = createPrimPool(grp, matAsphaltCurb, "driveway_aprons");
    const pMetal = createPrimPool(grp, matMetalIron, "driveway_gates_drains");

    const addApron = (ax, az, dirZ, width = 4.6) => {
      const depth = 2.0;
      const mb = pApron.get(160);
      // Recessed sloped concrete pad dipping from sidewalk 0.16 down to gutter 0.025
      const yHigh = 0.162;
      const yLow = 0.028;
      const zIn = az - dirZ * (depth * 0.5);
      const zOut = az + dirZ * (depth * 0.5);

      mb.addFlatQuad(
        [ax - width * 0.5, yHigh, zIn],
        [ax + width * 0.5, yHigh, zIn],
        [ax + width * 0.5, yLow, zOut],
        [ax - width * 0.5, yLow, zOut],
        cApron,
        { groundY: 0.0 }
      );
      // Side sloped cheek walls
      mb.addFlatQuad(
        [ax - width * 0.5 - 0.7, yHigh, zOut],
        [ax - width * 0.5, yHigh, zIn],
        [ax - width * 0.5, yLow, zOut],
        [ax - width * 0.5, yLow, zOut],
        shadeColor(cApron, 0.90),
        { groundY: 0.0 }
      );
      mb.addFlatQuad(
        [ax + width * 0.5, yHigh, zIn],
        [ax + width * 0.5 + 0.7, yHigh, zOut],
        [ax + width * 0.5, yLow, zOut],
        [ax + width * 0.5, yLow, zOut],
        shadeColor(cApron, 0.90),
        { groundY: 0.0 }
      );
      // Cast-iron trench drain grating across apron gutter
      const drainZ = az + dirZ * (depth * 0.42);
      pMetal.get(64).addBox(ax, 0.036, drainZ, width - 0.2, 0.022, 0.24, cIron, { groundY: 0.0 });
      for (let gx = -width * 0.42; gx <= width * 0.42; gx += 0.34) {
        pMetal.get(64).addBox(ax + gx, 0.048, drainZ, 0.06, 0.012, 0.22, cCharcoal, { groundY: 0.0 });
      }
      // Subtle wheel-guide concrete strips on apron
      pApron.get(64).addBox(ax - 1.15, 0.102, az, 0.36, 0.016, depth * 0.78, shadeColor(cConcrete, 0.88), { groundY: 0.0 });
      pApron.get(64).addBox(ax + 1.15, 0.102, az, 0.36, 0.016, depth * 0.78, shadeColor(cConcrete, 0.88), { groundY: 0.0 });
    };

    // North side inner curb recessed driveways
    addApron(-19.5, -8.85, 1, 4.8);
    addApron(17.5, -8.85, 1, 4.8);
    // South side inner curb recessed driveways
    addApron(-18.5, 8.85, -1, 4.8);
    addApron(18.5, 8.85, -1, 4.8);
    // Outer +Z front service driveways (well clear of entrance_main at X=0!)
    addApron(-19.0, 40.5, 1, 4.6);
    addApron(19.0, 40.5, 1, 4.6);

    registerNode("Recessed_Driveway_Aprons", grp);
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const pPit = createPrimPool(grp, matCanteraStucco, "tree_pit_curbs");
    const pTree = createPrimPool(grp, matBotanical, "jacaranda_primavera_trees");
    const pIron = createPrimPool(grp, matMetalIron, "tree_grates");

    // Helper: square off-asphalt sidewalk tree pit strictly on the 0.16m banqueta
    const addTreePitAndTree = (tx, tz, species, seed, scaleH = 1.0, onCamellon = false) => {
      const yBase = onCamellon ? 0.17 : 0.16;
      if (!onCamellon) {
        const s = 1.85;
        // Low raised cantera pit coping rim around soil bed
        pPit.get(64).addBox(tx, yBase + 0.05, tz - s * 0.5, s + 0.18, 0.10, 0.16, cSand, { groundY: 0.0 });
        pPit.get(64).addBox(tx, yBase + 0.05, tz + s * 0.5, s + 0.18, 0.10, 0.16, cSand, { groundY: 0.0 });
        pPit.get(64).addBox(tx - s * 0.5, yBase + 0.05, tz, 0.16, 0.10, s, cSand, { groundY: 0.0 });
        pPit.get(64).addBox(tx + s * 0.5, yBase + 0.05, tz, 0.16, 0.10, s, cSand, { groundY: 0.0 });
        pPit.get(64).addBox(tx, yBase + 0.025, tz, s - 0.14, 0.05, s - 0.14, cSoil, { groundY: 0.0 });
        // Wrought-iron recessed tree grate strips
        for (let g = -0.68; g <= 0.68; g += 0.34) {
          if (Math.abs(g) < 0.22) continue;
          pIron.get(64).addBox(tx + g, yBase + 0.06, tz, 0.05, 0.015, s - 0.24, cIron, { groundY: 0.0 });
        }
      }

      // Canopy color (strictly warm zero-blue palette)
      let canopyCol = cJade;
      if (species === "primavera") canopyCol = cPrimavera;
      else if (species === "jacaranda_warm") canopyCol = cBlossomWarm;
      else if (species === "ficus") canopyCol = cFoliageMid;

      const h = (species === "primavera" ? 8.2 : species === "jacaranda_warm" ? 8.6 : 7.6) * scaleH;
      pTree.get(3200).addTreeCluster(
        tx,
        yBase + 0.03,
        tz,
        1,
        0.0,
        h,
        cWood,
        canopyCol,
        {
          seed,
          trunkSegs: 8,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: 0.0,
          aoStrength: 0.34,
        }
      );
    };

    // Inner North banqueta tree pits (Z = -10.0, strictly off asphalt)
    const northTrees = [
      [-25.5, "jacaranda_warm"],
      [-12.5, "primavera"],
      [-5.5, "ficus"],
      [5.5, "jacaranda_warm"],
      [12.5, "primavera"],
      [25.5, "ficus"],
    ];
    northTrees.forEach(([x, sp], idx) => addTreePitAndTree(x, -10.0, sp, 1001 + idx * 17, 0.96 + (idx % 3) * 0.07));

    // Inner South banqueta tree pits (Z = +10.0, strictly off asphalt)
    const southTrees = [
      [-25.0, "primavera"],
      [-11.8, "jacaranda_warm"],
      [-5.2, "ficus"],
      [5.2, "primavera"],
      [11.8, "jacaranda_warm"],
      [25.0, "ficus"],
    ];
    southTrees.forEach(([x, sp], idx) => addTreePitAndTree(x, 10.0, sp, 2001 + idx * 19, 0.94 + (idx % 3) * 0.08));

    // Central raised 0.17m Camellon median island trees along Av. Manuel Acuna (Z = 0.0)
    const medianTrees = [
      [-22.0, "primavera"],
      [-13.5, "jacaranda_warm"],
      [-6.5, "ficus"],
      [6.5, "ficus"],
      [13.5, "jacaranda_warm"],
      [22.0, "primavera"],
    ];
    medianTrees.forEach(([x, sp], idx) => addTreePitAndTree(x, 0.0, sp, 3001 + idx * 23, 0.88 + (idx % 2) * 0.10, true));

    // Outer +Z street-front banqueta tree pits (strictly flanking entrance_main!)
    const frontTrees = [
      [-25.0, "ficus"],
      [-12.0, "primavera"],
      [-6.8, "jacaranda_warm"],
      [6.8, "jacaranda_warm"],
      [12.0, "primavera"],
      [25.0, "ficus"],
    ];
    frontTrees.forEach(([x, sp], idx) => addTreePitAndTree(x, 39.2, sp, 4001 + idx * 29, 0.92 + (idx % 2) * 0.09));

    // Ornamental sidewalk low shrubs/agave planters along camellon
    for (const mx of [-17.8, -9.8, 9.8, 17.8]) {
      pTree.get(600).addSphere(mx, 0.44, 0, 0.65, 0.34, 0.56, 6, 8, cJade, { groundY: 0.0 });
      pTree.get(600).addSphere(mx + 0.45, 0.38, 0.18, 0.45, 0.28, 0.40, 5, 7, cFoliageMid, { groundY: 0.0 });
    }

    registerNode("OffAsphalt_TreePits_Jacaranda_Primavera", grp);
  }

  // Shared helper to build a multi-story stepped block mass (used for North & South blocks)
  const buildBlockGroup = (groupName, bays, isSouthBlock) => {
    const grp = scene.createMeshGroup(groupName);
    const pools = {
      masonry: createPrimPool(grp, matCanteraStucco, `${groupName}_masonry`),
      terra: createPrimPool(grp, matTerracotta, `${groupName}_terra`),
      metal: createPrimPool(grp, matMetalIron, `${groupName}_metal`),
      glass: createPrimPool(grp, matWarmGlass, `${groupName}_glass`),
      wood: createPrimPool(grp, matTerracotta, `${groupName}_wood`),
      oled: createPrimPool(grp, matWarmOled, `${groupName}_oled`),
    };

    bays.forEach((bay, bIdx) => {
      const wX = bay.x1 - bay.x0;
      const dZ = bay.z1 - bay.z0;
      const cx = (bay.x0 + bay.x1) * 0.5;
      const cz = (bay.z0 + bay.z1) * 0.5;
      const cols = {
        wall: bay.wall,
        trim: bay.trim,
        accent: bay.accent,
        iron: cIron,
        wood: cWood,
        glassTint: cGlass,
      };
      const baseH = bay.h;
      const floorH = baseH / bay.floors;

      // Ground-floor dark cantera plinth band
      if (!bay.hasEntranceMain) {
        // Solid bay mass
        pools.masonry.get(64).addBox(cx, baseH * 0.5 + 0.16, cz, wX, baseH, dZ, bay.wall, { groundY: 0.0 });
        pools.masonry.get(64).addBox(cx, 0.62, cz, wX + 0.14, 0.92, dZ + 0.14, shadeColor(cSand, 0.86), { groundY: 0.0 });
      } else {
        // TRUE OPEN entrance_main BAY on +Z facade at X in [-1.80, +1.80], Y in [0.16, 4.16], Z in [+30.0, +36.0]
        const openHalfW = 1.80; // 3.60m clear width
        const openTopY = 4.16;  // 4.00m clear height above Y=0.16 banqueta
        const vestZBack = 30.0; // 6.00m deep hollow vestibule (36.0 -> 30.0)
        const frontZ = bay.z1;  // +36.0

        // Rear solid portion behind vestibule (Z in [z0, vestZBack])
        const rearLen = vestZBack - bay.z0;
        const rearCz = (bay.z0 + vestZBack) * 0.5;
        pools.masonry.get(64).addBox(cx, baseH * 0.5 + 0.16, rearCz, wX, baseH, rearLen, bay.wall, { groundY: 0.0 });
        pools.masonry.get(64).addBox(cx, 0.62, rearCz, wX + 0.14, 0.92, rearLen + 0.10, shadeColor(cSand, 0.86), { groundY: 0.0 });

        // Left flanking wing of vestibule (X in [bay.x0, -openHalfW], Z in [vestZBack, frontZ])
        const vestDepth = frontZ - vestZBack;
        const vestCz = (vestZBack + frontZ) * 0.5;
        const wingW = Math.abs(bay.x0 - (-openHalfW));
        const leftCx = bay.x0 + wingW * 0.5;
        const rightCx = openHalfW + wingW * 0.5;
        pools.masonry.get(64).addBox(leftCx, baseH * 0.5 + 0.16, vestCz, wingW, baseH, vestDepth, bay.wall, { groundY: 0.0 });
        pools.masonry.get(64).addBox(rightCx, baseH * 0.5 + 0.16, vestCz, wingW, baseH, vestDepth, bay.wall, { groundY: 0.0 });

        // Plinth ONLY on left/right wings (never blocking the doorway!)
        pools.masonry.get(64).addBox(leftCx, 0.62, vestCz, wingW + 0.10, 0.92, vestDepth + 0.12, shadeColor(cSand, 0.86), { groundY: 0.0 });
        pools.masonry.get(64).addBox(rightCx, 0.62, vestCz, wingW + 0.10, 0.92, vestDepth + 0.12, shadeColor(cSand, 0.86), { groundY: 0.0 });

        // Upper transom / facade mass STRICTLY ABOVE the hollow doorway (Y in [openTopY, baseH + 0.16])
        const upperH = baseH + 0.16 - openTopY;
        const upperCy = openTopY + upperH * 0.5;
        pools.masonry.get(64).addBox(cx, upperCy, vestCz, openHalfW * 2.0, upperH, vestDepth, bay.wall, { groundY: 0.0 });
      }

      // Classical horizontal stringcourses & roofline cornice profile
      for (let f = 1; f < bay.floors; f++) {
        const sy = 0.16 + f * floorH;
        if (!bay.hasEntranceMain || sy > 4.22) {
          pools.masonry.get(64).addBox(cx, sy, cz, wX + 0.24, 0.22, dZ + 0.24, shadeColor(bay.trim, 0.96), { groundY: 0.0 });
        } else {
          // Split low stringcourse cleanly around entrance_main
          const wingW = (wX - 3.80) * 0.5;
          pools.masonry.get(64).addBox(bay.x0 + wingW * 0.5, sy, cz, wingW + 0.12, 0.22, dZ + 0.24, shadeColor(bay.trim, 0.96), { groundY: 0.0 });
          pools.masonry.get(64).addBox(bay.x1 - wingW * 0.5, sy, cz, wingW + 0.12, 0.22, dZ + 0.24, shadeColor(bay.trim, 0.96), { groundY: 0.0 });
        }
      }

      // Wrap cornice at roofline
      pools.masonry.get(280).addCorniceProfile(
        cx,
        baseH + 0.05,
        cz,
        wX,
        0.48,
        null,
        shadeColor(bay.trim, 1.03),
        { wrapRect: [wX + 0.12, dZ + 0.12], height: 0.44, groundY: 0.0 }
      );

      // Vertical pilasters marking bay corners & rhythm
      const nPil = Math.max(2, Math.round(wX / 5.2));
      for (let p = 0; p <= nPil; p++) {
        const px = bay.x0 + (wX * p) / nPil;
        for (const faceZ of [bay.z0, bay.z1]) {
          // Keep pilasters clear of the entrance_main doorway opening on +Z
          if (bay.hasEntranceMain && faceZ === bay.z1 && Math.abs(px) < 2.15) continue;
          pools.masonry.get(64).addBox(px, baseH * 0.5 + 0.16, faceZ + (faceZ === bay.z1 ? 0.08 : -0.08), 0.36, baseH, 0.22, shadeColor(bay.trim, 0.98), { groundY: 0.0 });
        }
      }

      // Ground-floor retail / arcade bays along street-facing sides
      const nCols = Math.max(2, Math.floor(wX / 3.8));
      const colStep = wX / nCols;
      for (const faceDirZ of [1, -1]) {
        const faceZ = faceDirZ === 1 ? bay.z1 : bay.z0;
        const isMainAvenueFace = (!isSouthBlock && faceDirZ === 1) || (isSouthBlock && faceDirZ === -1);
        const isOuterFrontFace = isSouthBlock && faceDirZ === 1;

        for (let f = 0; f < bay.floors; f++) {
          const wy = 0.16 + f * floorH + floorH * 0.52;
          const winH = f === 0 ? Math.min(2.65, floorH * 0.68) : Math.min(2.05, floorH * 0.56);
          const winW = f === 0 ? 1.85 : 1.50;

          for (let c = 0; c < nCols; c++) {
            const wx = bay.x0 + (c + 0.5) * colStep;
            // NEVER draw a ground-floor window over entrance_main opening!
            if (bay.hasEntranceMain && isOuterFrontFace && f === 0 && Math.abs(wx) < 2.8) {
              continue;
            }
            const hasBalc = f >= 1 && (isMainAvenueFace || isOuterFrontFace) && ((c + f + bIdx) % 2 === 0);
            const hasArch = f === 0 && isMainAvenueFace;
            const hasShutters = f >= 1 && !hasBalc && hash01(bIdx * 13 + f * 7 + c) > 0.45;
            addFacadeWindow(pools, wx, wy, faceZ, faceDirZ, winW, winH, cols, {
              balcony: hasBalc,
              balconyDepth: 0.72,
              ironRails: 6,
              archTop: hasArch,
              shutter: hasShutters,
              groundY: 0.0,
            });
          }
        }

        // Ground-floor cantilevered timber & bronze awnings over retail bays
        if (isMainAvenueFace || isOuterFrontFace) {
          for (let c = 0; c < nCols; c++) {
            const wx = bay.x0 + (c + 0.5) * colStep;
            if (bay.hasEntranceMain && isOuterFrontFace && Math.abs(wx) < 3.0) continue;
            const awZ = faceZ + faceDirZ * 0.72;
            const awY = 0.16 + Math.min(3.55, floorH * 0.90);
            pools.terra.get(64).addBox(wx, awY, awZ, colStep * 0.72, 0.10, 1.32, bIdx % 2 === 0 ? cTerra : cJade, { groundY: 0.0 });
            pools.metal.get(64).addBox(wx, awY - 0.06, faceZ + faceDirZ * 1.32, colStep * 0.72, 0.06, 0.08, cIron, { groundY: 0.0 });
            // Warm storefront sconce glow under awning
            pools.oled.get(64).addBox(wx, awY - 0.11, faceZ + faceDirZ * 0.45, 0.36, 0.06, 0.14, cPrimavera, { groundY: 0.0 });
          }
        }
      }

      // Side windows on exposed East/West end bays for full 360-degree realism
      if (bIdx === 0 || bIdx === bays.length - 1) {
        const faceDirX = bIdx === 0 ? -1 : 1;
        const sideX = bIdx === 0 ? bay.x0 : bay.x1;
        const nSide = Math.max(2, Math.floor(dZ / 5.2));
        for (let f = 1; f < bay.floors; f++) {
          const wy = 0.16 + f * floorH + floorH * 0.52;
          for (let s = 0; s < nSide; s++) {
            const wz = bay.z0 + ((s + 0.5) * dZ) / nSide;
            addSideWindow(pools, sideX, wy, wz, faceDirX, 1.38, 1.75, cols);
          }
        }
      }
    });

    registerNode(groupName, grp);
  };

  // =========================================================================
  // 5. North_Facade_Block_Stepped
  // =========================================================================
  buildBlockGroup("North_Facade_Block_Stepped", northBays, false);

  // =========================================================================
  // 6. South_Facade_Block_Stepped
  // =========================================================================
  buildBlockGroup("South_Facade_Block_Stepped", southBays, true);

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on +Z facade at X=0, Z=+36.0)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const pStone = createPrimPool(grp, matCanteraStucco, "entrance_main_stone");
    const pWood = createPrimPool(grp, matTerracotta, "entrance_main_wood");
    const pMetal = createPrimPool(grp, matMetalIron, "entrance_main_metal");
    const pGlass = createPrimPool(grp, matWarmGlass, "entrance_main_glass");
    const pOled = createPrimPool(grp, matWarmOled, "entrance_main_oled");

    // Portal metrics matching manifest.entrances[0]:
    //   localX = 0.0, localZ = +36.0, side = "+Z"
    //   clear width = 3.60m (X in [-1.80, +1.80])
    //   clear height = 4.00m (Y in [0.16, 4.16])
    //   hollow walkable depth = 6.00m (Z from +36.0 inward to +30.0)
    const openHalfW = 1.80;
    const floorY = 0.16;
    const clearH = 4.00;
    const topY = floorY + clearH; // 4.16m
    const frontZ = 36.0;
    const backZ = 30.0;
    const depth = frontZ - backZ;
    const cz = (frontZ + backZ) * 0.5;

    // Walkable travertine vestibule floor slab (flush with 0.16m banqueta)
    pStone.get(64).addBox(0, floorY - 0.04, cz, openHalfW * 2.0 + 0.2, 0.08, depth + 0.2, cIvory, { groundY: 0.0 });
    // Recessed brass threshold strip
    pMetal.get(64).addBox(0, floorY + 0.008, frontZ, openHalfW * 2.0, 0.016, 0.24, cAccentBronze, { groundY: 0.0 });

    // Sculpted flanking cantera portal piers & capitals (strictly outside X in [-1.80, +1.80])
    for (const side of [-1, 1]) {
      const px = side * (openHalfW + 0.28);
      pStone.get(64).addBox(px, floorY + 0.30, frontZ + 0.14, 0.56, 0.60, 0.62, shadeColor(cSand, 0.88), { groundY: 0.0 });
      pStone.get(64).addBox(px, floorY + 2.15, frontZ + 0.12, 0.46, 3.20, 0.52, cCream, { groundY: 0.0 });
      pStone.get(64).addBox(px, topY + 0.08, frontZ + 0.16, 0.64, 0.24, 0.68, shadeColor(cSand, 1.04), { groundY: 0.0 });
      // Interior vestibule paneled timber side walls (strictly behind opening edges)
      pWood.get(64).addBox(side * (openHalfW + 0.05), floorY + clearH * 0.5, cz, 0.10, clearH, depth, cWood, { groundY: 0.0 });
      // Warm amber wall sconces inside vestibule
      pOled.get(64).addBox(side * (openHalfW - 0.04), floorY + 2.45, 33.8, 0.08, 0.52, 0.16, cPrimavera, { groundY: 0.0 });
      pOled.get(64).addBox(side * (openHalfW - 0.04), floorY + 2.45, 31.8, 0.08, 0.52, 0.16, cPrimavera, { groundY: 0.0 });
    }

    // Hollow coffered ceiling slab inside vestibule (strictly above Y=4.16)
    pStone.get(64).addBox(0, topY + 0.08, cz, openHalfW * 2.0 + 0.2, 0.16, depth + 0.2, cCream, { groundY: 0.0 });
    // Warm recessed ceiling cove light strips inside vestibule
    for (const lz of [34.5, 32.8, 31.2]) {
      pOled.get(64).addBox(0, topY - 0.02, lz, 2.2, 0.04, 0.14, cPrimavera, { groundY: 0.0 });
    }

    // Sculpted bronze & parota marquee canopy projecting over sidewalk (strictly above Y=4.28)
    const canopyY = topY + 0.28;
    pMetal.get(64).addBox(0, canopyY, frontZ + 1.05, 5.2, 0.18, 2.1, cIron, { groundY: 0.0 });
    pWood.get(64).addBox(0, canopyY - 0.09, frontZ + 1.05, 4.9, 0.06, 1.9, cWood, { groundY: 0.0 });
    pMetal.get(64).addBox(0, canopyY + 0.11, frontZ + 2.06, 5.26, 0.08, 0.08, cAccentBronze, { groundY: 0.0 });
    // Diagonal bronze tension rods supporting marquee
    for (const side of [-1, 1]) {
      pMetal.get(120).addTube(
        [[side * 2.15, canopyY + 1.15, frontZ + 0.05], [side * 2.15, canopyY + 0.06, frontZ + 1.85]],
        0.04,
        6,
        cAccentBronze,
        { groundY: 0.0 }
      );
    }
    // Warm OLED soffit glow strip under marquee
    pOled.get(64).addBox(0, canopyY - 0.13, frontZ + 1.25, 3.8, 0.04, 0.18, cPrimavera, { groundY: 0.0 });

    // Portal entablature & arch crest strictly ABOVE Y=4.16
    pStone.get(64).addBox(0, topY + 0.62, frontZ + 0.16, 4.9, 0.48, 0.56, shadeColor(cCream, 1.03), { groundY: 0.0 });
    pOled.get(64).addBox(0, topY + 0.62, frontZ + 0.45, 2.8, 0.24, 0.06, cOrange, { groundY: 0.0 });

    // Rear lobby glazed wall & reception counter at Z = +30.0 (creates rich walkable depth)
    pGlass.get(64).addBox(0, floorY + 2.0, backZ + 0.06, openHalfW * 2.0, 3.9, 0.08, cGlass, { groundY: 0.0 });
    pMetal.get(64).addBox(-0.9, floorY + 2.0, backZ + 0.10, 0.08, 3.9, 0.12, cIron, { groundY: 0.0 });
    pMetal.get(64).addBox(0.9, floorY + 2.0, backZ + 0.10, 0.08, 3.9, 0.12, cIron, { groundY: 0.0 });
    pMetal.get(64).addBox(0, floorY + 2.95, backZ + 0.10, openHalfW * 2.0, 0.08, 0.12, cIron, { groundY: 0.0 });
    // Warm reception desk glow inside lobby
    pWood.get(64).addBox(0, floorY + 0.55, backZ + 1.15, 2.1, 1.0, 0.55, cTerra, { groundY: 0.0 });
    pOled.get(64).addBox(0, floorY + 1.02, backZ + 1.15, 2.0, 0.06, 0.48, cPrimavera, { groundY: 0.0 });

    registerNode("entrance_main", grp);
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const pSlab = createPrimPool(grp, matCanteraStucco, "azotea_membranes_parapets");
    const pTile = createPrimPool(grp, matTerracotta, "azotea_terracotta_tiles");
    const pMetal = createPrimPool(grp, matMetalIron, "azotea_hvac_solar_frames");
    const pGlass = createPrimPool(grp, matWarmGlass, "azotea_skylights");
    const pSolar = createPrimPool(grp, matAsphaltCurb, "azotea_solar_collectors");

    const populateAzotea = (bay, bIdx) => {
      const roofY = bay.h + 0.16;
      const wX = bay.x1 - bay.x0;
      const dZ = bay.z1 - bay.z0;
      const cx = (bay.x0 + bay.x1) * 0.5;
      const cz = (bay.z0 + bay.z1) * 0.5;
      const pH = 0.85;
      const pT = 0.28;

      // Elastomeric warm white-cream roof membrane
      pSlab.get(64).addBox(cx, roofY + 0.05, cz, wX - 0.5, 0.10, dZ - 0.5, cWhiteRoof, { groundY: 0.0 });

      // Perimeter parapet walls with terracotta coping cap
      pSlab.get(64).addBox(cx, roofY + pH * 0.5, bay.z1 - pT * 0.5, wX, pH, pT, shadeColor(bay.wall, 0.96), { groundY: 0.0 });
      pSlab.get(64).addBox(cx, roofY + pH * 0.5, bay.z0 + pT * 0.5, wX, pH, pT, shadeColor(bay.wall, 0.96), { groundY: 0.0 });
      pSlab.get(64).addBox(bay.x0 + pT * 0.5, roofY + pH * 0.5, cz, pT, pH, dZ, shadeColor(bay.wall, 0.96), { groundY: 0.0 });
      pSlab.get(64).addBox(bay.x1 - pT * 0.5, roofY + pH * 0.5, cz, pT, pH, dZ, shadeColor(bay.wall, 0.96), { groundY: 0.0 });

      pTile.get(64).addBox(cx, roofY + pH + 0.06, bay.z1 - pT * 0.5, wX + 0.14, 0.12, pT + 0.14, cTerraTile, { groundY: 0.0 });
      pTile.get(64).addBox(cx, roofY + pH + 0.06, bay.z0 + pT * 0.5, wX + 0.14, 0.12, pT + 0.14, cTerraTile, { groundY: 0.0 });
      pTile.get(64).addBox(bay.x0 + pT * 0.5, roofY + pH + 0.06, cz, pT + 0.14, 0.12, dZ + 0.14, cTerraTile, { groundY: 0.0 });
      pTile.get(64).addBox(bay.x1 - pT * 0.5, roofY + pH + 0.06, cz, pT + 0.14, 0.12, dZ + 0.14, cTerraTile, { groundY: 0.0 });

      // Pitched terracotta barrel-tile accent pavilion / mansard crown on selected bays
      if (bIdx % 2 === 0 && roofY + 1.9 <= 17.85) {
        pTile.get(1600).addPitchedTileRoof(
          cx - wX * 0.16,
          roofY + 0.10,
          cz - dZ * 0.12,
          Math.min(7.0, wX * 0.45),
          1.15,
          Math.min(8.5, dZ * 0.42),
          cTerraTile,
          { ridgeAlong: "x", tilePitch: 0.55, maxCourses: 14, overhang: 0.32, groundY: 0.0 }
        );
      }

      // Recessed rooftop skylight atrium with bronze mullions
      const skW = Math.min(4.2, wX * 0.32);
      const skD = Math.min(4.8, dZ * 0.28);
      const skX = cx + wX * 0.14;
      const skZ = cz + dZ * 0.12;
      pSlab.get(64).addBox(skX, roofY + 0.26, skZ, skW, 0.36, skD, cSand, { groundY: 0.0 });
      pGlass.get(64).addBox(skX, roofY + 0.46, skZ, skW - 0.32, 0.08, skD - 0.32, cGlass, { groundY: 0.0 });
      pMetal.get(64).addBox(skX, roofY + 0.50, skZ, 0.08, 0.08, skD - 0.26, cIron, { groundY: 0.0 });
      pMetal.get(64).addBox(skX, roofY + 0.50, skZ, skW - 0.26, 0.08, 0.08, cIron, { groundY: 0.0 });

      // Tilted solar water heater array
      const solCount = wX > 11 ? 2 : 1;
      for (let s = 0; s < solCount; s++) {
        const sx = bay.x0 + 2.6 + s * 3.0;
        const sz = bay.z1 - 4.2;
        pMetal.get(64).addBox(sx, roofY + 0.42, sz - 0.55, 1.85, 0.06, 0.06, cIron, { groundY: 0.0 });
        pMetal.get(64).addBox(sx - 0.85, roofY + 0.28, sz, 0.06, 0.56, 0.06, cIron, { groundY: 0.0 });
        pMetal.get(64).addBox(sx + 0.85, roofY + 0.28, sz, 0.06, 0.56, 0.06, cIron, { groundY: 0.0 });
        pSolar.get(64).addBox(sx, roofY + 0.48, sz + 0.12, 1.9, 0.07, 1.25, cSolarDark, { groundY: 0.0 });
        pMetal.get(100).addCylinder(sx - 0.88, roofY + 0.72, sz - 0.55, 0.22, 0.22, 1.76, 8, cWhiteRoof, { groundY: 0.0 });
      }

      // Screened HVAC condenser units + louvered parapet box
      const hx = bay.x1 - 3.2;
      const hz = bay.z0 + 3.4;
      pMetal.get(64).addBox(hx, roofY + 0.58, hz, 2.2, 0.96, 1.4, cCharcoal, { groundY: 0.0 });
      pMetal.get(100).addCylinder(hx - 0.48, roofY + 1.06, hz, 0.42, 0.42, 0.08, 10, cIron, { groundY: 0.0 });
      pMetal.get(100).addCylinder(hx + 0.48, roofY + 1.06, hz, 0.42, 0.42, 0.08, 10, cIron, { groundY: 0.0 });
      // Acoustic screen wall
      pTile.get(64).addBox(hx, roofY + 0.68, hz + 1.05, 2.7, 1.15, 0.12, shadeColor(cTerra, 0.90), { groundY: 0.0 });

      // Cylindrical rooftop tinaco water tank on raised steel frame
      if (bIdx % 2 === 1) {
        const tx = bay.x0 + 2.4;
        const tz = bay.z0 + 3.2;
        pMetal.get(64).addBox(tx, roofY + 0.35, tz, 1.1, 0.7, 1.1, cIron, { groundY: 0.0 });
        pSolar.get(160).addCylinder(tx, roofY + 0.70, tz, 0.52, 0.50, 1.05, 12, cCharcoal, { groundY: 0.0 });
      }
    };

    northBays.forEach(populateAzotea);
    southBays.forEach(populateAzotea);

    registerNode("Terracotta_White_Azoteas_Parapets", grp);
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const pMetal = createPrimPool(grp, matMetalIron, "lamps_bollards_poles");
    const pWood = createPrimPool(grp, matTerracotta, "benches_wood");
    const pOled = createPrimPool(grp, matWarmOled, "lamps_oled_globes");
    const pSign = createPrimPool(grp, matCanteraStucco, "signage_plates");

    const addStreetlamp = (lx, lz, armDirZ = 1) => {
      const y0 = 0.16;
      const poleH = 5.4;
      pMetal.get(120).addLathe(
        lx,
        y0,
        lz,
        [
          [0.24, 0.0],
          [0.22, 0.18],
          [0.14, 0.34],
          [0.12, 0.92],
          [0.085, 1.05],
          [0.068, poleH],
        ],
        8,
        cIron,
        { groundY: 0.0 }
      );
      // Curved bracket arm
      const armPts = [
        [lx, y0 + poleH - 0.18, lz],
        [lx, y0 + poleH + 0.32, lz + armDirZ * 0.45],
        [lx, y0 + poleH + 0.42, lz + armDirZ * 1.15],
        [lx, y0 + poleH + 0.24, lz + armDirZ * 1.48],
      ];
      pMetal.get(140).addTube(armPts, 0.036, 6, cAccentBronze, { groundY: 0.0 });
      // Lantern hood & warm amber OLED globe
      pMetal.get(80).addCylinder(lx, y0 + poleH + 0.16, lz + armDirZ * 1.48, 0.14, 0.26, 0.16, 8, cIron, { groundY: 0.0 });
      pOled.get(120).addSphere(lx, y0 + poleH + 0.02, lz + armDirZ * 1.48, 0.18, 0.22, 0.18, 6, 8, cPrimavera, { groundY: 0.0 });
    };

    // Streetlamps lining both sides of Av. Manuel Acuna
    for (const lx of [-24.0, -8.5, 8.5, 24.0]) {
      addStreetlamp(lx, -8.75, 1);
      addStreetlamp(lx, 8.75, -1);
    }
    // Outer +Z street-front promenade streetlamps (flanking entrance_main)
    for (const lx of [-22.0, -9.5, 9.5, 22.0]) {
      addStreetlamp(lx, 40.2, 1);
    }

    // Pedestrian bollards (strictly clear of entrance_main X in [-2.4, +2.4] and ramps!)
    const addBollard = (bx, bz) => {
      pMetal.get(80).addCylinder(bx, 0.16, bz, 0.085, 0.072, 0.86, 8, cIron, { groundY: 0.0 });
      pOled.get(64).addCylinder(bx, 0.90, bz, 0.076, 0.076, 0.08, 8, cPrimavera, { groundY: 0.0, capTop: false, capBottom: false });
      pMetal.get(64).addCylinder(bx, 0.98, bz, 0.082, 0.055, 0.06, 8, cAccentBronze, { groundY: 0.0 });
    };

    for (const bx of [-22.0, -16.5, -14.0, -4.0, 4.0, 14.0, 16.5, 22.0]) {
      addBollard(bx, -8.4);
      addBollard(bx, 8.4);
    }
    for (const bx of [-23.0, -15.5, -3.5, 3.5, 15.5, 23.0]) {
      addBollard(bx, 40.6);
    }

    // Slatted parota-wood & iron sidewalk benches
    const addBench = (bx, bz, yaw = 0) => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const xf = (lx, ly, lz) => [bx + lx * c + lz * s, ly, bz - lx * s + lz * c];
      for (const side of [-0.72, 0.72]) {
        const leg = xf(side, 0.40, 0);
        pMetal.get(64).addBox(leg[0], leg[1], leg[2], 0.09, 0.48, 0.50, cIron, { yaw, groundY: 0.0 });
        const arm = xf(side, 0.66, 0.02);
        pMetal.get(64).addBox(arm[0], arm[1], arm[2], 0.07, 0.06, 0.46, cAccentBronze, { yaw, groundY: 0.0 });
      }
      for (let slat = 0; slat < 4; slat++) {
        const sp = xf(0, 0.62, -0.18 + slat * 0.12);
        pWood.get(64).addBox(sp[0], sp[1], sp[2], 1.72, 0.045, 0.09, cWood, { yaw, groundY: 0.0 });
      }
      for (let slat = 0; slat < 2; slat++) {
        const bp = xf(0, 0.84 + slat * 0.14, -0.22);
        pWood.get(64).addBox(bp[0], bp[1], bp[2], 1.72, 0.10, 0.045, cWood, { yaw, groundY: 0.0 });
      }
    };

    addBench(-18.0, -11.4, 0);
    addBench(2.0, -11.4, 0);
    addBench(18.0, -11.4, 0);
    addBench(-17.5, 11.4, Math.PI);
    addBench(-2.0, 11.4, Math.PI);
    addBench(17.5, 11.4, Math.PI);
    addBench(-14.0, 37.8, 0);
    addBench(14.0, 37.8, 0);

    // Street-name blade signs & corridor wayfinding totems ("Av. Manuel Acuna")
    const addSignTotem = (sx, sz) => {
      pMetal.get(64).addBox(sx, 1.36, sz, 0.62, 2.40, 0.18, cCharcoal, { groundY: 0.0 });
      pMetal.get(64).addBox(sx, 2.58, sz, 0.66, 0.08, 0.22, cAccentBronze, { groundY: 0.0 });
      pOled.get(64).addBox(sx, 2.05, sz + 0.098, 0.50, 0.42, 0.02, cOrange, { groundY: 0.0 });
      pSign.get(64).addBox(sx, 1.35, sz + 0.096, 0.48, 0.72, 0.02, cIvory, { groundY: 0.0 });
      pOled.get(64).addBox(sx, 2.05, sz - 0.098, 0.50, 0.42, 0.02, cOrange, { groundY: 0.0 });
      pSign.get(64).addBox(sx, 1.35, sz - 0.096, 0.48, 0.72, 0.02, cIvory, { groundY: 0.0 });
    };

    addSignTotem(-27.2, -9.2);
    addSignTotem(27.2, 9.2);
    addSignTotem(-27.2, 38.6);
    addSignTotem(27.2, 38.6);

    registerNode("Streetlamps_Bollards_Signage", grp);
  }

  // Root node with NO mesh and NO duplicate names
  const rootName =
    entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const parts = [rootName, ...scene.meshGroups.map((g) => g.name)];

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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 36.0,
        widthM: 3.6,
        heightM: 4.0,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[OK] Built ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.kb} KB | ${stats.nodes} nodes | minY=${stats.bboxMin[1]} maxY=${stats.bboxMax[1]}`
  );
}

buildC132();
