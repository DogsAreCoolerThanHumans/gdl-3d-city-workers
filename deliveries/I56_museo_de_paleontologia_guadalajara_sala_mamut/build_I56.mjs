#!/usr/bin/env node
/**
 * Wave-8 Interior Shard Builder: I56
 * Museo de Paleontologia Guadalajara Sala Mamut (Av. Dr. Roberto Michel)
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
const SHARD_ID = "I56";
const BUILDER_NAME = "build_I56.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Dr. Roberto Michel";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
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

function addTaperedTube(mb, points, radii, segs, rgba, opts = {}) {
  if (points.length < 2) return;
  const rings = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(points.length - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;

    const upX = Math.abs(ty) < 0.9 ? 0 : 1;
    const upY = Math.abs(ty) < 0.9 ? 1 : 0;
    const upZ = 0;
    let bx = ty * upZ - tz * upY;
    let by = tz * upX - tx * upZ;
    let bz = tx * upY - ty * upX;
    const bl = Math.hypot(bx, by, bz) || 1;
    bx /= bl; by /= bl; bz /= bl;

    const nx = by * tz - bz * ty;
    const ny = bz * tx - bx * tz;
    const nz = bx * ty - by * tx;

    const r = Array.isArray(radii) ? radii[i] : radii;
    const ring = [];
    for (let s = 0; s <= segs; s++) {
      const a = (TAU * s) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const dx = bx * ca + nx * sa;
      const dy = by * ca + ny * sa;
      const dz = bz * ca + nz * sa;
      const vx = p[0] + dx * r;
      const vy = p[1] + dy * r;
      const vz = p[2] + dz * r;
      const ao = clamp(0.72 + 0.28 * Math.min(1, Math.max(0, vy) / 4.2), 0.52, 1.05);
      ring.push(
        mb.addVertex(
          vx, vy, vz,
          dx, dy, dz,
          s / segs, i / (points.length - 1),
          shadeColor(rgba, ao * (opts.extraAO ?? 1.0))
        )
      );
    }
    rings.push(ring);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let s = 0; s < segs; s++) {
      mb.addQuad(r0[s], r0[s + 1], r1[s + 1], r1[s]);
    }
  }
  if (opts.capEnds !== false) {
    const p0 = points[0];
    const c0 = mb.addVertex(p0[0], p0[1], p0[2], 0, -1, 0, 0.5, 0.5, shadeColor(rgba, 0.78));
    for (let s = 0; s < segs; s++) {
      mb.addTriangle(c0, rings[0][s + 1], rings[0][s]);
    }
    const pn = points[points.length - 1];
    const cn = mb.addVertex(pn[0], pn[1], pn[2], 0, 1, 0, 0.5, 0.5, shadeColor(rgba, 0.96));
    const last = rings[rings.length - 1];
    for (let s = 0; s < segs; s++) {
      mb.addTriangle(cn, last[s], last[s + 1]);
    }
  }
}

function buildI56() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I56_Museo_Paleontologia_Sala_Mamut");

  // Warm Zero-Blue Guadalajara Museum PBR Materials
  const matLimestone = scene.addMaterial("Cantera_Caliza_Fosil", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matTravertine = scene.addMaterial("Travertino_Y_Hueso", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.68,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Zocalo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matIronSteel = scene.addMaterial("Acero_Y_Herreria_Basalto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matBronze = scene.addMaterial("Bronce_Patina_Museo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.24,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Vitrina_Ambar", {
    baseColorFactor: [0.46, 0.38, 0.27, 0.62],
    metallicFactor: 0.16,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Paleo_Botanica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matAmberOled = scene.addMaterial("Luminarias_Cove_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.50, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.12,
    emissiveFactor: [1.0, 0.62, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (strictly warm, zero-blue)
  const colSand = hexToLinear("#DFC5A2");
  const colOchre = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colGreen = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colAccent = hexToLinear("#FF6B00");

  // Derived warm material tints
  const colLimestoneLight = shadeColor(colSand, 1.08);
  const colLimestoneWarm = shadeColor(colSand, 0.96);
  const colIvoryBone = shadeColor(colSand, 1.12);
  const colBoneShade = shadeColor(colOchre, 0.94);
  const colMarbleDark = shadeColor(colDark, 1.28);
  const colBronze = [0.52, 0.36, 0.18, 1.0];
  const colParota = shadeColor(colTerra, 0.82);
  const colConcrete = hexToLinear("#B7ADA0");
  const colTactile = hexToLinear("#FFB74D");
  const colRoofTile = shadeColor(colTerra, 1.08);
  const colGlassTint = hexToLinear("#C9A173", 0.58);
  const colFoliageDark = shadeColor(colGreen, 0.82);
  const colFoliageBright = shadeColor(colGreen, 1.26);
  const colSoil = hexToLinear("#4A3426");

  // Key spatial constants (44m x 14m x 38m: X[-22,22], Y[0,14], Z[-19,19])
  const WALL_X = 20.0;
  const WALL_Z = 15.2;
  const WALL_T = 0.65;
  const WALL_H = 11.2;
  const MEZZ_Y = 5.0;
  const MEZZ_T = 0.42;
  const PORTAL_W = 6.4; // Open +Z main entrance width (>= 2.8m)
  const PORTAL_H = 4.8; // Open +Z main entrance height (>= 3.4m)
  const VESTIBULE_D = 5.6; // Hollow vestibule depth (>= 4.8m)

  const nodeMap = new Map();

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const pLime = createPrimPool(grp, matLimestone, "floor_lime");
    const pTrav = createPrimPool(grp, matTravertine, "floor_trav");
    const pTerra = createPrimPool(grp, matTerracotta, "floor_terra");
    const pIron = createPrimPool(grp, matIronSteel, "floor_iron");
    const pAmb = createPrimPool(grp, matAmberOled, "floor_tactile");

    // Interior tiled stone floor at exact Y=0.000 (clear walkable slabs)
    const nx = 20;
    const nz = 16;
    const minX = -WALL_X;
    const maxX = WALL_X;
    const minZ = -WALL_Z;
    const maxZ = WALL_Z;
    const dx = (maxX - minX) / nx;
    const dz = (maxZ - minZ) / nz;

    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const x0 = minX + ix * dx;
        const x1 = x0 + dx;
        const z0 = minZ + iz * dz;
        const z1 = z0 + dz;
        const cx = (x0 + x1) * 0.5;
        const cz = (z0 + z1) * 0.5;

        const isAisleBorder = Math.abs(Math.abs(cx) - 10.8) < 1.1 || Math.abs(cx) < 1.05;
        const isChecker = (ix + iz) % 2 === 0;
        const distCenter = Math.hypot(cx, cz + 0.8);

        let pool = pLime;
        let col = isChecker ? colLimestoneLight : colLimestoneWarm;
        if (distCenter < 6.4) {
          pool = pTerra;
          col = isChecker ? shadeColor(colTerra, 0.92) : shadeColor(colTerra, 0.78);
        } else if (isAisleBorder) {
          pool = pTrav;
          col = shadeColor(colOchre, 0.96);
        }

        // Top face at exact Y=0.000
        pool.get(8).addFlatQuad(
          [x0, 0.0, z1],
          [x1, 0.0, z1],
          [x1, 0.0, z0],
          [x0, 0.0, z0],
          col,
          { uvScale: 0.35, aoStrength: 0.14 }
        );
      }
    }

    // Perimeter exterior sidewalk / banqueta (raised 0.16m except clean level entry corridor)
    const addRaisedSlab = (x0, x1, z0, z1, h, col, pool) => {
      const mb = pool.get(32);
      const sx = x1 - x0;
      const sz = z1 - z0;
      mb.addBox((x0 + x1) * 0.5, h * 0.5, (z0 + z1) * 0.5, sx, h, sz, col, {
        uvScale: 0.4,
        aoStrength: 0.25,
        skipBottom: false,
      });
    };

    // North, East, West perimeter concrete banqueta walkways (staying within X[-22,22], Z[-19,19])
    addRaisedSlab(-22.0, 22.0, -19.0, -15.2, 0.16, colConcrete, pLime);
    addRaisedSlab(-22.0, -20.0, -15.2, 15.2, 0.16, colConcrete, pLime);
    addRaisedSlab(20.0, 22.0, -15.2, 15.2, 0.16, colConcrete, pLime);

    // Front (+Z) Av. Dr. Roberto Michel banqueta split around the level 6.4m entry apron
    addRaisedSlab(-22.0, -4.6, 15.2, 18.8, 0.16, colConcrete, pLime);
    addRaisedSlab(4.6, 22.0, 15.2, 18.8, 0.16, colConcrete, pLime);
    // Beveled stone curb lip along Z=18.8..19.0
    addRaisedSlab(-22.0, -4.6, 18.8, 19.0, 0.12, shadeColor(colConcrete, 0.86), pTrav);
    addRaisedSlab(4.6, 22.0, 18.8, 19.0, 0.12, shadeColor(colConcrete, 0.86), pTrav);

    // Level paved entrance apron at Y=0.000 (Z=15.2..19.0, X=-4.6..4.6)
    pTrav.get(32).addFlatQuad(
      [-4.6, 0.0, 19.0],
      [4.6, 0.0, 19.0],
      [4.6, 0.0, 15.2],
      [-4.6, 0.0, 15.2],
      shadeColor(colOchre, 1.02),
      { uvScale: 0.45, aoStrength: 0.12 }
    );
    // Subtle dark bronze guide strips flanking the walkable entry path
    pIron.get(64).addBox(-3.35, 0.015, 17.1, 0.12, 0.03, 3.8, colBronze, { aoStrength: 0.2 });
    pIron.get(64).addBox(3.35, 0.015, 17.1, 0.12, 0.03, 3.8, colBronze, { aoStrength: 0.2 });

    // Yellow tactile wheelchair corner ramps (truncated dome bars)
    for (const side of [-1, 1]) {
      const rx = side * 18.4;
      pTrav.get(40).addBox(rx, 0.075, 18.35, 2.2, 0.15, 1.1, shadeColor(colConcrete, 0.92), { aoStrength: 0.2 });
      for (let d = 0; d < 6; d++) {
        pAmb.get(24).addBox(rx - 0.85 + d * 0.34, 0.158, 18.6, 0.22, 0.016, 0.42, colTactile, { aoStrength: 0.1 });
      }
      // Flanking entry ramp strips near apron edges
      for (let d = 0; d < 5; d++) {
        pAmb.get(24).addBox(side * (4.15 + d * 0.18), 0.165, 17.8, 0.12, 0.014, 1.6, colTactile, { aoStrength: 0.1 });
      }
    }

    // Concentric bronze compass ring inlay around central mammoth floor
    pIron.get(160).addRing(0, 0.002, -0.8, 6.25, 6.45, 0.018, 40, colBronze, { groundY: 0.0 });
    pTrav.get(160).addRing(0, 0.002, -0.8, 6.45, 6.85, 0.014, 40, colOchre, { groundY: 0.0 });

    // Side/rear exterior level apron pads at portals (Y=0.000)
    pTrav.get(16).addFlatQuad([-2.4, 0.001, -15.2], [2.4, 0.001, -15.2], [2.4, 0.001, -19.0], [-2.4, 0.001, -19.0], colOchre, { aoStrength: 0.1 });
    pTrav.get(16).addFlatQuad([-22.0, 0.001, 2.2], [-20.0, 0.001, 2.2], [-20.0, 0.001, -2.2], [-22.0, 0.001, -2.2], colOchre, { aoStrength: 0.1 });
    pTrav.get(16).addFlatQuad([20.0, 0.001, 2.2], [22.0, 0.001, 2.2], [22.0, 0.001, -2.2], [20.0, 0.001, -2.2], colOchre, { aoStrength: 0.1 });

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Perimeter_Walls_With_Open_Portals
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const pLime = createPrimPool(grp, matLimestone, "wall_lime");
    const pTrav = createPrimPool(grp, matTravertine, "wall_trav");
    const pTerra = createPrimPool(grp, matTerracotta, "wall_terra");
    const pIron = createPrimPool(grp, matIronSteel, "wall_iron");
    const pGlass = createPrimPool(grp, matWarmGlass, "wall_glass");

    const addWallSegmentX = (x0, x1, z, y0, y1, col, pool) => {
      const len = x1 - x0;
      const h = y1 - y0;
      if (len <= 0.01 || h <= 0.01) return;
      pool.get(28).addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, z, len, h, WALL_T, col, { uvScale: 0.28, groundY: 0.0 });
    };

    const addWallSegmentZ = (z0, z1, x, y0, y1, col, pool) => {
      const len = z1 - z0;
      const h = y1 - y0;
      if (len <= 0.01 || h <= 0.01) return;
      pool.get(28).addBox(x, (y0 + y1) * 0.5, (z0 + z1) * 0.5, WALL_T, h, len, col, { uvScale: 0.28, groundY: 0.0 });
    };

    // --- South Front Facade (+Z = 15.2) split around open PORTAL_W = 6.4m, PORTAL_H = 4.8m ---
    const halfP = PORTAL_W * 0.5;
    addWallSegmentX(-WALL_X, -halfP, WALL_Z, 0.0, WALL_H, colLimestoneWarm, pLime);
    addWallSegmentX(halfP, WALL_X, WALL_Z, 0.0, WALL_H, colLimestoneWarm, pLime);
    // Upper transom wall ABOVE the open doorway only!
    addWallSegmentX(-halfP, halfP, WALL_Z, PORTAL_H, WALL_H, colLimestoneLight, pLime);

    // Terracotta dado wainscoting on left/right wings (never across portal!)
    addWallSegmentX(-WALL_X, -halfP, WALL_Z + 0.04, 0.0, 1.35, colTerra, pTerra);
    addWallSegmentX(halfP, WALL_X, WALL_Z + 0.04, 0.0, 1.35, colTerra, pTerra);
    addWallSegmentX(-WALL_X, -halfP, WALL_Z - 0.04, 0.0, 1.35, colTerra, pTerra);
    addWallSegmentX(halfP, WALL_X, WALL_Z - 0.04, 0.0, 1.35, colTerra, pTerra);

    // Decorative front facade pilasters & arched recessed window bays
    for (const side of [-1, 1]) {
      for (const bx of [6.8, 11.4, 16.0]) {
        const x = side * bx;
        // Exterior pilaster
        pTrav.get(32).addBox(x, WALL_H * 0.5, WALL_Z + 0.42, 0.72, WALL_H, 0.34, colOchre, { groundY: 0.0 });
        pTrav.get(32).addBox(x, 0.4, WALL_Z + 0.48, 0.92, 0.8, 0.44, shadeColor(colOchre, 0.9), { groundY: 0.0 });
        pTrav.get(32).addBox(x, WALL_H - 0.45, WALL_Z + 0.5, 0.96, 0.6, 0.48, colLimestoneLight, { groundY: 0.0 });
      }
      // Two tall arched recessed windows per front wing
      for (const wx of [9.1, 13.7]) {
        const x = side * wx;
        pTrav.get(220).addArch(x, 2.2, WALL_Z + 0.25, 2.5, 6.2, 0.36, 0.28, 16, colLimestoneLight, { groundY: 0.0 });
        pGlass.get(24).addBox(x, 5.1, WALL_Z + 0.22, 2.2, 5.6, 0.08, colGlassTint, { aoStrength: 0.1 });
        // Wrought iron mullions
        pIron.get(80).addBox(x, 5.1, WALL_Z + 0.30, 0.07, 5.7, 0.09, colDark, { aoStrength: 0.2 });
        for (const my of [3.4, 5.0, 6.6]) {
          pIron.get(40).addBox(x, my, WALL_Z + 0.30, 2.25, 0.07, 0.09, colDark, { aoStrength: 0.2 });
        }
        pTrav.get(32).addBox(x, 2.15, WALL_Z + 0.42, 2.9, 0.24, 0.44, colOchre, { groundY: 0.0 });
      }
    }

    // --- North Back Wall (-Z = -15.2) split around open rear garden portal (X[-2.2, 2.2], Y[0, 4.0]) ---
    addWallSegmentX(-WALL_X, -2.2, -WALL_Z, 0.0, WALL_H, colLimestoneWarm, pLime);
    addWallSegmentX(2.2, WALL_X, -WALL_Z, 0.0, WALL_H, colLimestoneWarm, pLime);
    addWallSegmentX(-2.2, 2.2, -WALL_Z, 4.0, WALL_H, colLimestoneLight, pLime);
    addWallSegmentX(-WALL_X, -2.2, -WALL_Z, 0.0, 1.35, colTerra, pTerra);
    addWallSegmentX(2.2, WALL_X, -WALL_Z, 0.0, 1.35, colTerra, pTerra);
    // Rear portal sculpted arch surround
    pTrav.get(220).addArch(0, 0.0, -WALL_Z, 4.4, 4.2, WALL_T + 0.38, 0.38, 18, colOchre, { groundY: 0.0 });
    // Rear fossil mural relief niches
    for (const side of [-1, 1]) {
      for (const nx of [7.2, 13.4]) {
        const x = side * nx;
        pTrav.get(200).addArch(x, 6.0, -WALL_Z + 0.32, 3.4, 3.6, 0.36, 0.28, 14, colOchre, { groundY: 0.0 });
        pGlass.get(24).addBox(x, 7.6, -WALL_Z + 0.22, 2.9, 2.8, 0.08, colGlassTint, { aoStrength: 0.1 });
        pIron.get(60).addBox(x, 7.6, -WALL_Z + 0.28, 0.08, 2.85, 0.1, colDark, { aoStrength: 0.15 });
      }
    }

    // --- East & West Side Walls (X = +-20.0) split around open side portals (Z[-2.0, 2.0], Y[0, 3.8]) ---
    for (const side of [-1, 1]) {
      const x = side * WALL_X;
      addWallSegmentZ(-WALL_Z, -2.0, x, 0.0, WALL_H, colLimestoneWarm, pLime);
      addWallSegmentZ(2.0, WALL_Z, x, 0.0, WALL_H, colLimestoneWarm, pLime);
      addWallSegmentZ(-2.0, 2.0, x, 3.8, WALL_H, colLimestoneLight, pLime);
      addWallSegmentZ(-WALL_Z, -2.0, x, 0.0, 1.35, colTerra, pTerra);
      addWallSegmentZ(2.0, WALL_Z, x, 0.0, 1.35, colTerra, pTerra);

      // Side portal arch frame
      pTrav.get(220).addArch(x, 0.0, 0.0, 4.0, 4.0, WALL_T + 0.34, 0.36, 16, colOchre, {
        yaw: Math.PI * 0.5,
        groundY: 0.0,
      });

      // Exterior pilasters & clerestory arched windows along side walls
      for (const bz of [-11.5, -6.5, 6.5, 11.5]) {
        pTrav.get(32).addBox(x + side * 0.42, WALL_H * 0.5, bz, 0.36, WALL_H, 0.72, colOchre, { groundY: 0.0 });
        pTrav.get(32).addBox(x + side * 0.46, 0.45, bz, 0.44, 0.9, 0.92, shadeColor(colOchre, 0.9), { groundY: 0.0 });
      }
      for (const wz of [-9.0, 9.0]) {
        pTrav.get(220).addArch(x + side * 0.28, 6.2, wz, 3.6, 3.6, 0.38, 0.28, 16, colLimestoneLight, {
          yaw: Math.PI * 0.5,
          groundY: 0.0,
        });
        pGlass.get(24).addBox(x + side * 0.20, 7.8, wz, 0.08, 3.0, 3.1, colGlassTint, { aoStrength: 0.1 });
        pIron.get(80).addBox(x + side * 0.28, 7.8, wz, 0.1, 3.1, 0.08, colDark, { aoStrength: 0.15 });
        pIron.get(40).addBox(x + side * 0.28, 7.8, wz, 0.1, 0.08, 3.1, colDark, { aoStrength: 0.15 });
      }
    }

    // Perimeter upper cornice & parapet molding wrapping the building exterior (Y=11.0..12.1)
    pTrav.get(520).addCorniceProfile(0, WALL_H - 0.15, 0, 1, 0.55, null, colLimestoneLight, {
      wrapRect: [WALL_X * 2 + 0.65, WALL_Z * 2 + 0.65],
      height: 0.55,
      groundY: WALL_H,
    });
    for (const z of [WALL_Z + 0.35, -WALL_Z - 0.35]) {
      pTerra.get(32).addBox(0, WALL_H + 0.65, z, WALL_X * 2 + 1.0, 0.55, 0.52, colRoofTile, { groundY: WALL_H });
    }
    for (const side of [-1, 1]) {
      const x = side * (WALL_X + 0.35);
      pTerra.get(32).addBox(x, WALL_H + 0.65, 0, 0.52, 0.55, WALL_Z * 2 + 0.8, colRoofTile, { groundY: WALL_H });
    }

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open walkable +Z vestibule & sculpted portico)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const pTrav = createPrimPool(grp, matTravertine, "ent_trav");
    const pTerra = createPrimPool(grp, matTerracotta, "ent_terra");
    const pIron = createPrimPool(grp, matIronSteel, "ent_iron");
    const pBronze = createPrimPool(grp, matBronze, "ent_bronze");
    const pAmb = createPrimPool(grp, matAmberOled, "ent_amber");

    const halfP = PORTAL_W * 0.5; // 3.2m (clear width 6.4m)
    const vestZIn = WALL_Z - VESTIBULE_D; // 9.6m

    // Sculpted flanking jamb pilasters outside the 6.4m clear opening
    for (const side of [-1, 1]) {
      const jx = side * (halfP + 0.42);
      pTrav.get(64).addBox(jx, (PORTAL_H + 0.4) * 0.5, WALL_Z + 0.18, 0.84, PORTAL_H + 0.4, 1.35, colLimestoneLight, { groundY: 0.0 });
      pTrav.get(40).addBox(jx, 0.45, WALL_Z + 0.28, 1.08, 0.9, 1.52, colOchre, { groundY: 0.0 });
      pBronze.get(40).addBox(side * (halfP + 0.04), PORTAL_H * 0.5, WALL_Z + 0.1, 0.10, PORTAL_H, 0.92, colBronze, { groundY: 0.0 });

      // Hollow vestibule side walls extending inward from Z=15.2 to Z=9.6 (open interior ahead!)
      pTrav.get(40).addBox(side * (halfP + 0.55), PORTAL_H * 0.5, (WALL_Z + vestZIn) * 0.5, 0.36, PORTAL_H, VESTIBULE_D, colLimestoneWarm, { groundY: 0.0 });
      pTerra.get(32).addBox(side * (halfP + 0.35), 0.65, (WALL_Z + vestZIn) * 0.5, 0.08, 1.3, VESTIBULE_D - 0.1, colTerra, { groundY: 0.0 });

      // Outer portico flanking columns supporting the marquee canopy
      const cx = side * (halfP + 0.58);
      const cz = WALL_Z + 2.55;
      pTrav.get(64).addBox(cx, 0.28, cz, 0.96, 0.56, 0.96, colOchre, { groundY: 0.0 });
      pTrav.get(260).addCylinder(cx, 0.56, cz, 0.34, 0.30, 4.1, 16, colLimestoneLight, { flutes: 12, groundY: 0.0 });
      pTrav.get(48).addBox(cx, 4.78, cz, 0.88, 0.28, 0.88, colOchre, { groundY: 0.0 });

      // Street bollards flanking the entry apron
      for (const bz of [16.9, 18.45]) {
        pIron.get(120).addCylinder(side * 4.35, 0.16, bz, 0.13, 0.11, 0.86, 14, colDark, { groundY: 0.16 });
        pAmb.get(64).addCylinder(side * 4.35, 0.88, bz, 0.115, 0.115, 0.08, 14, colAmber, { groundY: 0.16 });
      }
    }

    // Lintel beam & arched transom framing ABOVE the open doorway (Y=4.8+)
    pTrav.get(60).addBox(0, PORTAL_H + 0.32, WALL_Z + 0.25, PORTAL_W + 2.0, 0.64, 1.25, colLimestoneLight, { groundY: 0.0 });
    pBronze.get(240).addArch(0, PORTAL_H + 0.62, WALL_Z + 0.45, PORTAL_W + 0.2, 2.5, 0.36, 0.28, 20, colBronze, { groundY: 0.0 });
    // Vestibule interior ceiling soffit (Y=4.85..5.18)
    pTerra.get(32).addBox(0, PORTAL_H + 0.18, (WALL_Z + vestZIn) * 0.5, PORTAL_W + 1.2, 0.36, VESTIBULE_D, colParota, { groundY: 0.0 });

    // Projecting cantilevered bronze & parota canopy/marquee (Z=14.9..18.45, Y=4.90..5.48)
    pIron.get(32).addBox(0, 5.18, WALL_Z + 1.65, PORTAL_W + 2.8, 0.54, 3.6, colDark, { groundY: 0.0 });
    pTerra.get(32).addBox(0, 4.94, WALL_Z + 1.65, PORTAL_W + 2.3, 0.12, 3.25, colParota, { groundY: 0.0 });
    pBronze.get(32).addBox(0, 5.48, WALL_Z + 1.65, PORTAL_W + 2.95, 0.10, 3.72, colBronze, { groundY: 0.0 });

    // Warm amber fascia accent strip & soffit downlights inside canopy + vestibule
    pAmb.get(24).addBox(0, 5.18, WALL_Z + 3.47, PORTAL_W + 1.8, 0.14, 0.06, colAccent, { aoStrength: 0.05 });
    for (const lx of [-2.2, -0.75, 0.75, 2.2]) {
      pAmb.get(64).addCylinder(lx, 4.86, WALL_Z + 2.2, 0.18, 0.18, 0.04, 14, colAmber, { aoStrength: 0.05 });
      pAmb.get(64).addCylinder(lx, 4.98, WALL_Z - 2.6, 0.18, 0.18, 0.04, 14, colAmber, { aoStrength: 0.05 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches (Fluted nave colonnade + arcades)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const pLime = createPrimPool(grp, matLimestone, "col_lime");
    const pTrav = createPrimPool(grp, matTravertine, "col_trav");
    const pTerra = createPrimPool(grp, matTerracotta, "col_terra");
    const pBronze = createPrimPool(grp, matBronze, "col_bronze");

    const colXs = [-10.8, 10.8];
    const colZs = [-10.5, -5.25, 0.0, 5.25, 10.5];

    const addGrandColumn = (x, z) => {
      // Stepped square plinth
      pTrav.get(64).addBox(x, 0.25, z, 1.38, 0.50, 1.38, shadeColor(colOchre, 0.90), { groundY: 0.0 });
      pTrav.get(64).addBox(x, 0.62, z, 1.18, 0.26, 1.18, colOchre, { groundY: 0.0 });
      // Attic torus base
      pBronze.get(160).addLathe(x, 0.75, z, [
        [0.54, 0.0], [0.58, 0.07], [0.50, 0.16], [0.46, 0.24], [0.52, 0.32], [0.45, 0.38]
      ], 20, colBronze, { groundY: 0.0 });
      // Tall fluted cantera column shaft
      pLime.get(520).addCylinder(x, 1.13, z, 0.44, 0.39, 4.45, 16, colLimestoneLight, {
        flutes: 16,
        fluteDepth: 0.075,
        rings: 4,
        entasis: 0.025,
        groundY: 0.0,
      });
      // Carved capital & impost abacus
      pTrav.get(160).addLathe(x, 5.58, z, [
        [0.39, 0.0], [0.43, 0.08], [0.50, 0.24], [0.60, 0.42], [0.56, 0.48]
      ], 20, colOchre, { groundY: 0.0 });
      pTrav.get(40).addBox(x, 6.18, z, 1.24, 0.26, 1.24, colLimestoneLight, { groundY: 0.0 });
    };

    for (const x of colXs) {
      for (const z of colZs) {
        addGrandColumn(x, z);
      }
    }

    // Longitudinal nave arcades spanning between column bays (at X = +-10.8)
    for (const side of [-1, 1]) {
      const x = side * 10.8;
      for (let i = 0; i < colZs.length - 1; i++) {
        const zMid = (colZs[i] + colZs[i + 1]) * 0.5;
        const span = colZs[i + 1] - colZs[i];
        pLime.get(320).addArch(x, 6.30, zMid, span, 3.05, 0.78, 0.52, 18, colLimestoneWarm, {
          yaw: Math.PI * 0.5,
          groundY: 0.0,
        });
        // Terracotta intrados accent ring
        pTerra.get(240).addArch(x, 6.30, zMid, span - 0.12, 2.86, 0.48, 0.20, 18, colTerra, {
          yaw: Math.PI * 0.5,
          groundY: 0.0,
        });
      }
      // Upper longitudinal entablature beam above arcades (Y=9.35..9.95)
      pTrav.get(40).addBox(x, 9.65, 0, 1.05, 0.60, 22.8, colOchre, { groundY: 0.0 });
      pLime.get(40).addBox(x, 10.05, 0, 1.24, 0.22, 23.2, colLimestoneLight, { groundY: 0.0 });
    }

    // Transverse end arches framing North and South ends of the central nave
    for (const zEnd of [-10.5, 10.5]) {
      pLime.get(260).addArch(0, 6.30, zEnd, 21.6, 4.10, 0.85, 0.72, 24, colLimestoneWarm, { groundY: 0.0 });
      pTerra.get(200).addArch(0, 6.30, zEnd, 21.2, 3.85, 0.52, 0.26, 24, colTerra, { groundY: 0.0 });
    }

    // Engaged structural wall piers along East/West perimeter supporting mezzanine beams
    for (const side of [-1, 1]) {
      const wx = side * (WALL_X - 0.55);
      for (const z of colZs) {
        pTrav.get(40).addBox(wx, 4.8, z, 0.55, 9.6, 0.78, colOchre, { groundY: 0.0 });
        pTrav.get(40).addBox(wx, 0.45, z, 0.68, 0.9, 0.94, shadeColor(colOchre, 0.88), { groundY: 0.0 });
      }
    }

    // Mezzanine transverse support beams from columns to perimeter walls
    for (const side of [-1, 1]) {
      const bx = side * 15.15;
      for (const z of colZs) {
        pTerra.get(32).addBox(bx, MEZZ_Y - MEZZ_T - 0.22, z, 8.6, 0.44, 0.46, colParota, { groundY: 0.0 });
      }
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core (U-shaped viewing gallery + 2 open stairs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const pTrav = createPrimPool(grp, matTravertine, "mezz_trav");
    const pTerra = createPrimPool(grp, matTerracotta, "mezz_terra");
    const pIron = createPrimPool(grp, matIronSteel, "mezz_iron");
    const pBronze = createPrimPool(grp, matBronze, "mezz_bronze");

    const deckBot = MEZZ_Y - MEZZ_T;

    // West & East mezzanine viewing gallery decks (X in [11.6, 19.65] / [-19.65, -11.6], Z in [-14.8, 10.6])
    for (const side of [-1, 1]) {
      const dx = side * 15.625;
      pTrav.get(40).addBox(dx, MEZZ_Y - MEZZ_T * 0.5, -2.1, 8.05, MEZZ_T, 25.4, colLimestoneWarm, { groundY: MEZZ_Y });
      // Dark bronze fascia trim facing central nave
      pIron.get(32).addBox(side * 11.58, MEZZ_Y - MEZZ_T * 0.5, -2.1, 0.14, MEZZ_T + 0.12, 25.48, colDark, { groundY: MEZZ_Y });
      pBronze.get(28).addBox(side * 11.50, MEZZ_Y - 0.04, -2.1, 0.10, 0.12, 25.48, colBronze, { groundY: MEZZ_Y });
      // South end fascia edge
      pIron.get(28).addBox(dx, MEZZ_Y - MEZZ_T * 0.5, 10.62, 8.1, MEZZ_T + 0.10, 0.14, colDark, { groundY: MEZZ_Y });
    }

    // North mezzanine bridge connecting West and East galleries (X[-11.6, 11.6], Z[-14.8, -10.3])
    pTrav.get(40).addBox(0, MEZZ_Y - MEZZ_T * 0.5, -12.55, 23.25, MEZZ_T, 4.5, colLimestoneWarm, { groundY: MEZZ_Y });
    pIron.get(32).addBox(0, MEZZ_Y - MEZZ_T * 0.5, -10.28, 23.3, MEZZ_T + 0.12, 0.14, colDark, { groundY: MEZZ_Y });
    pBronze.get(28).addBox(0, MEZZ_Y - 0.04, -10.20, 23.3, 0.12, 0.10, colBronze, { groundY: MEZZ_Y });

    // Sculpted wrought-iron & bronze guardrails helper
    const addRailingRun = (x0, z0, x1, z1, yBase) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const count = Math.max(2, Math.floor(len / 0.34));
      const railH = 1.08;
      // Top bronze handrail & lower steel rail
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const yaw = Math.atan2(-(z1 - z0), x1 - x0);
      pBronze.get(28).addBox(mx, yBase + railH, mz, len + 0.08, 0.08, 0.10, colBronze, { yaw, groundY: yBase });
      pIron.get(28).addBox(mx, yBase + railH - 0.14, mz, len, 0.04, 0.04, colDark, { yaw, groundY: yBase });
      pIron.get(28).addBox(mx, yBase + 0.14, mz, len, 0.05, 0.05, colDark, { yaw, groundY: yBase });

      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const px = x0 + (x1 - x0) * t;
        const pz = z0 + (z1 - z0) * t;
        const isPost = i === 0 || i === count || i % 10 === 0;
        const r = isPost ? 0.048 : 0.018;
        pIron.get(24).addCylinder(px, yBase, pz, r, r, railH, isPost ? 8 : 6, isPost ? colBronze : colDark, { groundY: yBase });
      }
    };

    // Guardrails wrapping the open nave edge of the U-mezzanine
    addRailingRun(-11.68, -10.35, -11.68, 10.48, MEZZ_Y);
    addRailingRun(11.68, -10.35, 11.68, 10.48, MEZZ_Y);
    addRailingRun(-11.68, -10.35, 11.68, -10.35, MEZZ_Y);
    // South end railings leaving stair opening clear (stairs arrive at X = +-15.8..+-18.0, Z = 10.6)
    addRailingRun(-11.68, 10.48, -14.8, 10.48, MEZZ_Y);
    addRailingRun(11.68, 10.48, 14.8, 10.48, MEZZ_Y);
    addRailingRun(-19.55, 10.48, -17.9, 10.48, MEZZ_Y);
    addRailingRun(17.9, 10.48, 19.55, 10.48, MEZZ_Y);

    // Two grand open sculptural staircases along East & West south bays (Z=1.6..10.6 -> Y=0..5.0)
    for (const side of [-1, 1]) {
      const stairX = side * 16.35;
      const stairW = 2.65;
      const zStart = 13.6;
      const zLand = 10.65;
      const steps = 22;

      // Ground-to-mezzanine continuous straight run with landing
      const yLand = MEZZ_Y * 0.5;
      // Lower landing at Z=13.5..14.6? Better: run cleanly from Z=1.5 to Z=10.6 in X=+-16.35
      const zBot = 1.65;
      const zTop = 10.60;
      const stepRun = (zTop - zBot) / steps;
      const stepRise = MEZZ_Y / steps;

      for (let i = 0; i < steps; i++) {
        const sy = (i + 1) * stepRise;
        const sz = zBot + (i + 0.5) * stepRun;
        pTrav.get(32).addBox(stairX, sy - 0.04, sz, stairW, 0.08, stepRun + 0.06, colOchre, { groundY: 0.0 });
        pTerra.get(28).addBox(stairX, sy - stepRise * 0.5, sz - stepRun * 0.45, stairW - 0.06, stepRise, 0.05, colParota, { groundY: 0.0 });
      }
      // Twin diagonal steel stringers
      for (const sOff of [-stairW * 0.48, stairW * 0.48]) {
        const sx = stairX + sOff;
        addTaperedTube(
          pIron.get(80),
          [[sx, 0.12, zBot], [sx, MEZZ_Y - 0.18, zTop]],
          [0.14, 0.14],
          6,
          colDark,
          { capEnds: true }
        );
        // Sloped bronze handrail + vertical balusters
        addTaperedTube(
          pBronze.get(80),
          [[sx, 1.08, zBot], [sx, MEZZ_Y + 1.04, zTop]],
          [0.042, 0.042],
          8,
          colBronze,
          { capEnds: true }
        );
        for (let b = 0; b <= 11; b++) {
          const t = b / 11;
          const bz = zBot + (zTop - zBot) * t;
          const by = MEZZ_Y * t;
          pIron.get(24).addCylinder(sx, by, bz, 0.02, 0.02, 1.04, 6, colDark, { groundY: 0.0 });
        }
      }
      // Ensure clean floor clearance marker under upper stair run
      void deckBot;
      void zStart;
      void zLand;
      void yLand;
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs (Vaulted nave ribs + monitor skylight + roof)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const pLime = createPrimPool(grp, matLimestone, "ceil_lime");
    const pTerra = createPrimPool(grp, matTerracotta, "ceil_terra");
    const pIron = createPrimPool(grp, matIronSteel, "ceil_iron");
    const pBronze = createPrimPool(grp, matBronze, "ceil_bronze");
    const pGlass = createPrimPool(grp, matWarmGlass, "ceil_glass");

    // Coffered perimeter ceiling slabs above the East/West/North mezzanine aisles (Y=10.85..11.25)
    for (const side of [-1, 1]) {
      const cx = side * 15.5;
      pLime.get(40).addBox(cx, 11.15, 0, 9.2, 0.35, 30.8, colLimestoneLight, { groundY: 10.0 });
      // Coffer beams crisscrossing underneath
      for (let z = -12.6; z <= 12.7; z += 4.2) {
        pTerra.get(32).addBox(cx, 10.82, z, 8.8, 0.36, 0.36, colParota, { groundY: 10.0 });
      }
      for (const bx of [13.2, 17.6]) {
        pTerra.get(32).addBox(side * bx, 10.82, 0, 0.32, 0.36, 30.0, colParota, { groundY: 10.0 });
      }
    }
    // North & South short aisle ceiling bands
    pLime.get(40).addBox(0, 11.15, -13.0, 22.0, 0.35, 4.8, colLimestoneLight, { groundY: 10.0 });
    pLime.get(40).addBox(0, 11.15, 13.0, 22.0, 0.35, 4.8, colLimestoneLight, { groundY: 10.0 });

    // Vaulted arched steel-and-timber nave truss ribs spanning X[-11.0, +11.0], rising to Y=13.55m
    const ribZs = [-10.5, -7.875, -5.25, -2.625, 0.0, 2.625, 5.25, 7.875, 10.5];
    const ribPts = (z, yOff = 0) => {
      const pts = [];
      const segs = 20;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const a = Math.PI * t;
        const x = -11.0 * Math.cos(a);
        const y = 9.95 + 3.45 * Math.sin(a) + yOff;
        pts.push([x, y, z]);
      }
      return pts;
    };

    for (let r = 0; r < ribZs.length; r++) {
      const z = ribZs[r];
      const lower = ribPts(z, 0.0);
      const upper = ribPts(z, 0.42);
      addTaperedTube(pIron.get(360), lower, 0.14, 8, colDark);
      addTaperedTube(pTerra.get(360), upper, 0.12, 8, colParota);
      // Radial web struts connecting inner and outer rib chords
      for (let i = 1; i < lower.length - 1; i += 2) {
        addTaperedTube(pBronze.get(40), [lower[i], upper[i]], 0.055, 6, colBronze);
      }
    }

    // Longitudinal purlins tying the vaulted ribs together
    for (const frac of [0.16, 0.32, 0.50, 0.68, 0.84]) {
      const a = Math.PI * frac;
      const x = -11.0 * Math.cos(a);
      const y = 9.95 + 3.45 * Math.sin(a) + 0.34;
      pIron.get(32).addBox(x, y, 0, 0.18, 0.24, 21.4, colDark, { groundY: 9.8 });
    }

    // Skylight glazing panels across the vaulted nave crown
    const glSegs = 14;
    for (let i = 0; i < glSegs; i++) {
      const a0 = Math.PI * (0.14 + (0.72 * i) / glSegs);
      const a1 = Math.PI * (0.14 + (0.72 * (i + 1)) / glSegs);
      const x0 = -11.0 * Math.cos(a0);
      const y0 = 9.95 + 3.45 * Math.sin(a0) + 0.48;
      const x1 = -11.0 * Math.cos(a1);
      const y1 = 9.95 + 3.45 * Math.sin(a1) + 0.48;
      pGlass.get(16).addFlatQuad([x0, y0, 10.6], [x1, y1, 10.6], [x1, y1, -10.6], [x0, y0, -10.6], colGlassTint, { aoStrength: 0.05 });
    }

    // Ridge bronze vent cap crowning the skylight at Y=13.90m (keeping maxY <= 14.0m)
    pBronze.get(32).addBox(0, 13.86, 0, 1.35, 0.22, 21.6, colBronze, { groundY: 13.0 });
    // End gable glazing lunettes closing North/South vaulted nave ends cleanly
    for (const zEnd of [-10.5, 10.5]) {
      pGlass.get(32).addFlatQuad([-9.6, 10.1, zEnd], [9.6, 10.1, zEnd], [5.8, 12.6, zEnd], [-5.8, 12.6, zEnd], colGlassTint, { aoStrength: 0.08 });
    }

    // Exterior azotea rooftop details: low screened HVAC louver units & solar collectors
    for (const side of [-1, 1]) {
      pIron.get(40).addBox(side * 15.8, 11.75, -8.5, 3.2, 0.9, 2.4, colDark, { groundY: 11.3 });
      pBronze.get(40).addBox(side * 15.8, 11.95, 7.5, 3.6, 0.14, 1.8, colBronze, { groundY: 11.3 });
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures (HERO MAMMOTH + vitrines + benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const pTrav = createPrimPool(grp, matTravertine, "disp_bone");
    const pTerra = createPrimPool(grp, matTerracotta, "disp_terra");
    const pIron = createPrimPool(grp, matIronSteel, "disp_iron");
    const pBronze = createPrimPool(grp, matBronze, "disp_bronze");
    const pGlass = createPrimPool(grp, matWarmGlass, "disp_glass");
    const pBot = createPrimPool(grp, matBotanical, "disp_bot");
    const pAmb = createPrimPool(grp, matAmberOled, "disp_screen");

    // --- Hero Stepped Mammoth Plinth centered at (0, 0, -0.8) ---
    const mz = -0.8;
    pTerra.get(160).addCylinder(0, 0.0, mz, 5.15, 5.05, 0.34, 32, shadeColor(colTerra, 0.85), { groundY: 0.0 });
    pTrav.get(160).addCylinder(0, 0.34, mz, 4.65, 4.55, 0.28, 32, colOchre, { groundY: 0.0 });
    // Sculpted earth mound / sediment layer inside plinth
    pTerra.get(160).addSphere(0, 0.56, mz, 4.2, 0.38, 3.8, 10, 20, shadeColor(colSoil, 1.15), { groundY: 0.5 });

    // Stanchion posts & sagging bronze cord barrier around the mammoth
    const stanchionN = 16;
    const stPts = [];
    for (let i = 0; i < stanchionN; i++) {
      const a = (TAU * i) / stanchionN;
      const sx = Math.cos(a) * 5.65;
      const sz = mz + Math.sin(a) * 5.25;
      stPts.push([sx, 0.92, sz]);
      pBronze.get(64).addCylinder(sx, 0.0, sz, 0.14, 0.14, 0.05, 10, colBronze, { groundY: 0.0 });
      pBronze.get(64).addCylinder(sx, 0.05, sz, 0.032, 0.028, 0.88, 8, colBronze, { groundY: 0.0 });
      pBronze.get(48).addSphere(sx, 0.95, sz, 0.052, 0.052, 0.052, 6, 8, colBronze);
    }
    for (let i = 0; i < stanchionN; i++) {
      const p0 = stPts[i];
      const p1 = stPts[(i + 1) % stanchionN];
      const mid = [(p0[0] + p1[0]) * 0.5, 0.78, (p0[2] + p1[2]) * 0.5];
      addTaperedTube(pTerra.get(48), [p0, mid, p1], [0.024, 0.024, 0.024], 6, colAccent);
    }

    // --- HERO COLUMBIAN MAMMOTH SKELETON (Mammuthus columbi) facing +Z! ---
    const py = 0.62;
    const addBoneLimb = (pTop, pMid, pBot, r0, r1, r2) => {
      addTaperedTube(pTrav.get(160), [pTop, pMid, pBot], [r0, r1, r2], 10, colIvoryBone);
      pTrav.get(64).addSphere(pTop[0], pTop[1], pTop[2], r0 * 1.15, r0 * 1.05, r0 * 1.15, 7, 10, colBoneShade);
      pTrav.get(64).addSphere(pMid[0], pMid[1], pMid[2], r1 * 1.25, r1 * 1.10, r1 * 1.25, 7, 10, colBoneShade);
      // Broad columnar foot pad
      pTrav.get(64).addCylinder(pBot[0], pBot[1], pBot[2], r2 * 1.45, r2 * 1.12, 0.16, 10, colBoneShade, { groundY: py });
      // Dark steel armature support rod down to plinth
      pIron.get(32).addCylinder(pBot[0], py, pBot[2], 0.036, 0.036, Math.max(0.05, pBot[1] - py), 6, colDark);
    };

    // 4 Articulated pillar legs (front stride slightly dynamic, facing +Z)
    addBoneLimb([-0.92, 2.95, mz + 1.35], [-0.95, 1.82, mz + 1.42], [-0.90, py + 0.08, mz + 1.56], 0.20, 0.15, 0.14);
    addBoneLimb([0.92, 2.95, mz + 1.20], [0.95, 1.80, mz + 1.05], [0.90, py + 0.08, mz + 0.92], 0.20, 0.15, 0.14);
    addBoneLimb([-0.82, 2.68, mz - 1.55], [-0.88, 1.72, mz - 1.45], [-0.84, py + 0.08, mz - 1.62], 0.21, 0.16, 0.14);
    addBoneLimb([0.82, 2.68, mz - 1.50], [0.88, 1.70, mz - 1.32], [0.84, py + 0.08, mz - 1.28], 0.21, 0.16, 0.14);

    // Shoulder scapulae & broad pelvis iliac wings
    for (const side of [-1, 1]) {
      pTrav.get(80).addBox(side * 0.90, 3.68, mz + 1.15, 0.16, 1.35, 0.78, colBoneShade, { yaw: side * 0.18 });
      pTrav.get(80).addSphere(side * 0.65, 3.05, mz - 1.55, 0.62, 0.56, 0.34, 8, 10, colBoneShade);
    }

    // Main curved spine (high thoracic shoulder hump tapering to tail)
    const spinePts = [];
    const spineRadii = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18; // 0 = tail, 1 = neck/skull
      const sz = mz - 2.65 + t * 4.85;
      const hump = Math.exp(-Math.pow((t - 0.74) / 0.24, 2)) * 1.15;
      const sy = 2.55 + Math.sin(t * Math.PI * 0.85) * 0.85 + hump;
      spinePts.push([0, sy, sz]);
      spineRadii.push(0.08 + 0.16 * Math.sin(t * Math.PI * 0.92 + 0.12));
    }
    addTaperedTube(pTrav.get(400), spinePts, spineRadii, 10, colIvoryBone);

    // Tall neural spines along the dorsal shoulder ridge + steel spine armature
    for (let i = 3; i <= 15; i++) {
      const p = spinePts[i];
      const h = 0.28 + 0.56 * Math.exp(-Math.pow((i - 12) / 3.4, 2));
      pTrav.get(28).addBox(p[0], p[1] + h * 0.5, p[2] - 0.04, 0.075, h, 0.14, colBoneShade);
    }
    pIron.get(32).addCylinder(0, py, mz + 0.95, 0.045, 0.045, 3.6, 8, colDark);
    pIron.get(32).addCylinder(0, py, mz - 1.25, 0.045, 0.045, 2.7, 8, colDark);

    // 14 pairs of sweeping curved ribs forming the monumental barrel ribcage
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const rz = mz - 0.95 + t * 2.45;
      const topY = 3.92 + Math.sin(t * Math.PI) * 0.36;
      const width = 0.88 + Math.sin(t * Math.PI) * 0.52;
      const drop = 1.65 + Math.sin(t * Math.PI) * 0.58;
      for (const side of [-1, 1]) {
        const ribPts = [
          [side * 0.12, topY, rz],
          [side * width * 0.72, topY - drop * 0.22, rz + 0.06],
          [side * width, topY - drop * 0.60, rz + 0.14],
          [side * width * 0.64, topY - drop, rz + 0.22],
        ];
        addTaperedTube(pTrav.get(120), ribPts, [0.072, 0.068, 0.056, 0.042], 6, colIvoryBone);
      }
    }

    // Domed mammoth cranium, brow ridge, tusk sheaths & mandible
    const skullZ = mz + 2.55;
    const skullY = 4.15;
    pTrav.get(160).addSphere(0, skullY + 0.32, skullZ - 0.12, 0.56, 0.74, 0.62, 10, 14, colIvoryBone);
    pTrav.get(120).addSphere(0, skullY - 0.32, skullZ + 0.22, 0.44, 0.42, 0.48, 8, 12, colBoneShade);
    pTrav.get(80).addBox(0, skullY - 0.62, skullZ + 0.15, 0.56, 0.26, 0.62, colBoneShade);
    // Dark recessed eye sockets / nasal opening
    for (const side of [-1, 1]) {
      pIron.get(40).addSphere(side * 0.34, skullY + 0.04, skullZ + 0.28, 0.12, 0.14, 0.12, 6, 8, colDark);
    }
    pIron.get(40).addSphere(0, skullY + 0.12, skullZ + 0.46, 0.14, 0.18, 0.14, 6, 8, colDark);

    // TWO ICONIC SWEEPING CURVED TUSKS (reaching outward ~3.6m, curving up!)
    for (const side of [-1, 1]) {
      const tuskPts = [];
      const tuskR = [];
      for (let s = 0; s <= 18; s++) {
        const t = s / 18;
        const tx = side * (0.28 + Math.sin(t * Math.PI * 0.85) * 1.18 - t * 0.18);
        const ty = skullY - 0.48 - Math.sin(t * Math.PI * 0.58) * 1.28 + Math.pow(t, 2.2) * 2.15;
        const tz = skullZ + 0.42 + t * 2.85;
        tuskPts.push([tx, ty, tz]);
        tuskR.push(0.145 * (1 - t * 0.84));
      }
      addTaperedTube(pTrav.get(320), tuskPts, tuskR, 10, shadeColor(colIvoryBone, 1.05));
    }

    // --- 6 Secondary Fossil Display Pedestals & Warm Glass Vitrines in Side Aisles ---
    const vitrines = [
      [-15.4, -7.2], [-15.4, -2.0], [-15.4, 3.6],
      [15.4, -7.2], [15.4, -2.0], [15.4, 3.6],
    ];
    for (let i = 0; i < vitrines.length; i++) {
      const [vx, vz] = vitrines[i];
      pTerra.get(32).addBox(vx, 0.52, vz, 2.1, 1.04, 1.5, shadeColor(colTerra, 0.88), { groundY: 0.0 });
      pTrav.get(32).addBox(vx, 1.08, vz, 2.2, 0.10, 1.6, colOchre, { groundY: 0.0 });
      // Glass vitrine hood
      pGlass.get(28).addBox(vx, 1.72, vz, 1.98, 1.18, 1.38, colGlassTint, { aoStrength: 0.05 });
      pBronze.get(32).addBox(vx, 2.34, vz, 2.04, 0.08, 1.44, colBronze, { groundY: 1.0 });
      // Fossil specimen inside each vitrine (spiral ammonite / skull / femur)
      if (i % 3 === 0) {
        pTrav.get(160).addRing(vx, 1.18, vz, 0.16, 0.42, 0.22, 16, colBoneShade, { groundY: 1.1 });
        pTrav.get(80).addSphere(vx, 1.48, vz, 0.28, 0.26, 0.22, 7, 10, colIvoryBone);
      } else if (i % 3 === 1) {
        pTrav.get(120).addSphere(vx, 1.52, vz, 0.42, 0.30, 0.28, 8, 10, colIvoryBone);
        pTrav.get(80).addCylinder(vx - 0.32, 1.15, vz + 0.12, 0.08, 0.06, 0.52, 8, colBoneShade);
      } else {
        addTaperedTube(pTrav.get(120), [[vx - 0.55, 1.28, vz], [vx, 1.62, vz + 0.12], [vx + 0.55, 1.34, vz - 0.08]], [0.11, 0.08, 0.10], 8, colIvoryBone);
      }
      // Subtle warm amber exhibit info plaque angled toward aisle
      const sx = vx < 0 ? vx + 1.08 : vx - 1.08;
      pIron.get(28).addBox(sx, 0.96, vz, 0.12, 0.36, 0.72, colDark, { groundY: 0.0 });
      pAmb.get(24).addBox(sx + (vx < 0 ? 0.07 : -0.07), 0.98, vz, 0.02, 0.24, 0.58, colAmber, { aoStrength: 0.05 });
    }

    // --- 6 Gallery Benches along the nave walkway margins ---
    const benches = [
      [-8.2, -5.8], [-8.2, 1.8], [-8.2, 7.6],
      [8.2, -5.8], [8.2, 1.8], [8.2, 7.6],
    ];
    for (const [bx, bz] of benches) {
      pTerra.get(32).addBox(bx, 0.48, bz, 0.78, 0.10, 2.35, colParota, { groundY: 0.0 });
      pBronze.get(40).addBox(bx, 0.23, bz - 0.88, 0.68, 0.46, 0.12, colBronze, { groundY: 0.0 });
      pBronze.get(40).addBox(bx, 0.23, bz + 0.88, 0.68, 0.46, 0.12, colBronze, { groundY: 0.0 });
    }

    // --- 4 Paleo-Botanical Corner Planters with ferns/palms (never blocking paths) ---
    const planters = [
      [-17.2, -12.6], [17.2, -12.6], [-17.2, 12.8], [17.2, 12.8],
    ];
    for (let i = 0; i < planters.length; i++) {
      const [px, pz] = planters[i];
      pTrav.get(40).addCylinder(px, 0.0, pz, 1.38, 1.48, 0.58, 16, colOchre, { groundY: 0.0 });
      pTerra.get(32).addCylinder(px, 0.52, pz, 1.24, 1.24, 0.08, 16, colSoil, { groundY: 0.5 });
      pBot.get(2200).addTreeCluster(px, 0.56, pz, 2, 0.82, 3.6 + (i % 2) * 0.45, colParota, i % 2 === 0 ? colGreen : colFoliageBright, {
        seed: 560 + i * 37,
        trunkSegs: 7,
        canopyLatSegs: 7,
        canopyLonSegs: 9,
        groundY: 0.56,
      });
      // Low fern accent spheres around soil bed
      for (let f = 0; f < 5; f++) {
        const fa = (TAU * f) / 5 + i * 0.5;
        pBot.get(60).addSphere(px + Math.cos(fa) * 0.72, 0.74, pz + Math.sin(fa) * 0.72, 0.34, 0.22, 0.34, 6, 8, colFoliageDark);
      }
    }

    // Mezzanine upper exhibit podiums overlooking the mammoth
    for (const mx of [-4.6, 0.0, 4.6]) {
      pIron.get(32).addBox(mx, MEZZ_Y + 0.52, -11.1, 1.1, 1.04, 0.48, colDark, { groundY: MEZZ_Y });
      pAmb.get(24).addBox(mx, MEZZ_Y + 1.06, -11.06, 0.92, 0.08, 0.38, colAmber, { aoStrength: 0.05 });
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves (Suspended halo chandeliers + cove strips)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const pAmb = createPrimPool(grp, matAmberOled, "light_amber");
    const pBronze = createPrimPool(grp, matBronze, "light_bronze");
    const pIron = createPrimPool(grp, matIronSteel, "light_iron");

    // Continuous warm amber indirect LED cove strips along nave entablature & mezzanine edge
    for (const side of [-1, 1]) {
      pAmb.get(28).addBox(side * 10.22, 9.88, 0, 0.10, 0.10, 21.8, colAmber, { aoStrength: 0.05 });
      pAmb.get(28).addBox(side * 11.46, MEZZ_Y - 0.36, -2.1, 0.08, 0.08, 24.8, colAccent, { aoStrength: 0.05 });
      // Under-mezzanine aisle warm ceiling glow strips
      for (const z of [-8.0, -2.8, 2.4, 7.6]) {
        pAmb.get(28).addBox(side * 15.6, MEZZ_Y - 0.45, z, 3.8, 0.05, 0.14, colAmber, { aoStrength: 0.05 });
      }
    }
    pAmb.get(28).addBox(0, MEZZ_Y - 0.36, -10.16, 22.8, 0.08, 0.08, colAccent, { aoStrength: 0.05 });

    // 4 Suspended sculptural brass halo ring chandeliers hanging down the central nave
    for (const cz of [-7.5, -2.5, 2.5, 7.5]) {
      const cy = 8.45;
      pBronze.get(200).addRing(0, cy, cz, 1.55, 1.72, 0.18, 32, colBronze, { aoStrength: 0.1 });
      pAmb.get(160).addRing(0, cy - 0.04, cz, 1.58, 1.69, 0.07, 32, colAmber, { aoStrength: 0.02 });
      // 4 slim suspension rods up to the vaulted ceiling
      for (let k = 0; k < 4; k++) {
        const a = (TAU * k) / 4 + Math.PI * 0.25;
        const rx = Math.cos(a) * 1.63;
        const rz = cz + Math.sin(a) * 1.63;
        pIron.get(32).addCylinder(rx, cy + 0.18, rz, 0.018, 0.018, 4.45, 6, colDark, { aoStrength: 0.08 });
      }
      // 8 warm amber globe diffusers nestled under each ring
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8;
        pAmb.get(48).addSphere(Math.cos(a) * 1.63, cy - 0.12, cz + Math.sin(a) * 1.63, 0.11, 0.11, 0.11, 6, 8, colAmber);
      }
    }

    // Uplight collar beacons embedded around the hero mammoth plinth rim
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const lx = Math.cos(a) * 4.82;
      const lz = -0.8 + Math.sin(a) * 4.82;
      pBronze.get(48).addCylinder(lx, 0.34, lz, 0.12, 0.10, 0.07, 10, colBronze, { groundY: 0.34 });
      pAmb.get(48).addCylinder(lx, 0.41, lz, 0.085, 0.085, 0.03, 10, colAmber, { aoStrength: 0.02 });
    }

    // Side aisle column sconces
    for (const side of [-1, 1]) {
      for (const z of [-10.5, -5.25, 0.0, 5.25, 10.5]) {
        pBronze.get(32).addBox(side * 10.30, 3.35, z, 0.16, 0.48, 0.20, colBronze, { groundY: 0.0 });
        pAmb.get(28).addBox(side * 10.22, 3.35, z, 0.06, 0.36, 0.14, colAmber, { aoStrength: 0.02 });
      }
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Assemble exact root hierarchy: requiredParts (non-root) + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNames = entry.requiredParts.filter((p) => p !== rootName);
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }

  const orderedChildren = childNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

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
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: WALL_Z,
        widthM: PORTAL_W,
        heightM: PORTAL_H,
        hollowDepthM: VESTIBULE_D,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI56();
