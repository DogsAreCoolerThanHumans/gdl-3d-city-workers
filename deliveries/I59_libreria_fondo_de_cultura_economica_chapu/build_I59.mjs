#!/usr/bin/env node
/**
 * Wave-8 Interior Shard Builder: I59
 * Libreria Fondo de Cultura Economica Chapu (Av. Chapultepec Sur, Guadalajara)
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
const SHARD_ID = "I59";
const BUILDER_NAME = "build_I59.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Chapultepec Sur";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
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

function pseudoRand(seed) {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildI59() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I59_FCE_Chapultepec_Interior");

  // Warm Zero-Blue OLED Guadalajara Material Palette
  const matCreamStone = scene.addMaterial("Cantera_Y_Estuco_FCE", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matWarmOak = scene.addMaterial("Cedro_Y_Roble_Libreria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matTerracotta = scene.addMaterial("Tabique_Y_Terracota_Chapu", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matBronzeSteel = scene.addMaterial("Herreria_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.34,
  });
  const matFceGreen = scene.addMaterial("Verde_FCE_Acento", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.48,
  });
  const matAmberGlow = scene.addMaterial("Iluminacion_Ambar_Calida", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.25,
    emissiveFactor: [0.95, 0.58, 0.20],
  });
  const matGlass = scene.addMaterial("Cristal_Tragaluz_Y_Vitrina", {
    baseColorFactor: [0.95, 0.90, 0.80, 0.55],
    metallicFactor: 0.08,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Follaje_Chapultepec", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.78,
  });

  // Palette Colors (linear RGBA)
  const colCream = hexToLinear("#E3D4BE");
  const colCreamDark = shadeColor(colCream, 0.84);
  const colSidewalk = hexToLinear("#D6C9B4");
  const colCurb = hexToLinear("#BFAEA0");
  const colAsphalt = hexToLinear("#3B3734");
  const colTactile = hexToLinear("#D8914E");
  const colOak = hexToLinear("#C48A5A");
  const colOakDark = shadeColor(colOak, 0.70);
  const colOakLight = shadeColor(colOak, 1.12);
  const colTerracotta = hexToLinear("#7E3F2B");
  const colBrickLight = shadeColor(colTerracotta, 1.24);
  const colBronze = hexToLinear("#3B3734");
  const colBrass = hexToLinear("#D8914E");
  const colFceGreen = hexToLinear("#2D6A4F");
  const colGreenDark = shadeColor(colFceGreen, 0.74);
  const colAmber = hexToLinear("#FFB74D");
  const colAmberSoft = hexToLinear("#D8914E");
  const colGlassWarm = hexToLinear("#EADDC8", 0.55);
  const colBark = hexToLinear("#5C402B");
  const colFoliage = hexToLinear("#2D6A4F");
  const colFoliageWarm = hexToLinear("#4E7C44");

  const bookColors = [
    hexToLinear("#E3D4BE"),
    hexToLinear("#C48A5A"),
    hexToLinear("#7E3F2B"),
    hexToLinear("#2D6A4F"),
    hexToLinear("#D8914E"),
    hexToLinear("#5A4235"),
    hexToLinear("#A85A3A"),
    hexToLinear("#8C7A5B"),
  ];

  // Building footprint dimensions (fits cleanly within 44 x 14 x 38m)
  const bHalfX = 18.0;       // 36m interior width (-18..+18)
  const bFrontZ = 12.0;      // +Z street facade on Av. Chapultepec Sur
  const bBackZ = -14.0;      // -Z rear facade
  const bDepthZ = bFrontZ - bBackZ; // 26m
  const bCenterZ = (bFrontZ + bBackZ) * 0.5; // -1.0
  const wallT = 0.55;
  const wallH = 10.6;
  const mezY = 5.0;
  const mezEdgeX = 7.2;
  const mezEdgeZ = -7.8;

  // Entrance dimensions (truly hollow & unobstructed)
  const entW = 5.6;          // [-2.8, +2.8]
  const entH = 4.6;          // [0, 4.6]
  const entDepth = 5.8;      // from Z=12.0 to Z=6.2

  const nodeMap = new Map();

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0 (+ street apron, raised 0.16m banqueta & tree pits)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolStone = createPrimPool(grp, matCreamStone, "floor_stone");
    const poolWood = createPrimPool(grp, matWarmOak, "floor_parquet");
    const poolTerra = createPrimPool(grp, matTerracotta, "floor_terracotta");
    const poolMetal = createPrimPool(grp, matBronzeSteel, "floor_street_asphalt");
    const poolBrass = createPrimPool(grp, matAmberGlow, "floor_tactile_strips");
    const poolBot = createPrimPool(grp, matBotanical, "banqueta_trees");
    const poolGreen = createPrimPool(grp, matFceGreen, "floor_green_inlay");

    // Main exterior road asphalt along Av. Chapultepec Sur (+Z: 16.0..19.0) at Y=0.0..0.02
    poolMetal.get(128).addBox(0, 0.01, 17.5, 44.0, 0.02, 3.0, colAsphalt, { groundY: 0, uvScale: 0.25 });

    // Raised 0.16m concrete sidewalk (banqueta) left & right wings + curb along Z=16.0
    // Center entry plaza gently ramped to interior floor level (Y=0.02) for seamless walkability
    const banqH = 0.16;
    poolStone.get(128).addBox(-12.7, banqH * 0.5, 14.0, 18.6, banqH, 4.0, colSidewalk, { groundY: 0, uvScale: 0.4 });
    poolStone.get(128).addBox(12.7, banqH * 0.5, 14.0, 18.6, banqH, 4.0, colSidewalk, { groundY: 0, uvScale: 0.4 });
    // Center plaza entry deck flush near Y=0.02
    poolStone.get(128).addBox(0, 0.02, 14.0, 6.8, 0.04, 4.0, colCream, { groundY: 0, uvScale: 0.45 });
    // Side concrete banquetas wrapping -X, +X (X: ±18..±22) and rear -Z (-19..-14)
    poolStone.get(128).addBox(-20.0, banqH * 0.5, -1.5, 4.0, banqH, 27.0, colSidewalk, { groundY: 0, uvScale: 0.35 });
    poolStone.get(128).addBox(20.0, banqH * 0.5, -1.5, 4.0, banqH, 27.0, colSidewalk, { groundY: 0, uvScale: 0.35 });
    poolStone.get(128).addBox(0, banqH * 0.5, -16.5, 44.0, banqH, 5.0, colSidewalk, { groundY: 0, uvScale: 0.35 });

    // Beveled curbs along Z=16.0 (left/right of central entry ramp)
    poolStone.get(128).addBox(-12.7, 0.09, 16.0, 18.6, 0.18, 0.24, colCurb, { groundY: 0 });
    poolStone.get(128).addBox(12.7, 0.09, 16.0, 18.6, 0.18, 0.24, colCurb, { groundY: 0 });
    // Yellow tactile wheelchair ramps at corners and flanking the entrance apron
    const tactileSpots = [
      [-3.8, 15.6], [3.8, 15.6], [-20.0, 15.5], [20.0, 15.5],
      [-3.6, 12.6], [3.6, 12.6],
    ];
    for (const [tx, tz] of tactileSpots) {
      poolBrass.get(128).addBox(tx, banqH + 0.008, tz, 1.4, 0.016, 0.55, colTactile, { groundY: banqH });
      for (let r = -2; r <= 2; r++) {
        poolBrass.get(64).addBox(tx + r * 0.24, banqH + 0.018, tz, 0.08, 0.012, 0.42, colTactile, { groundY: banqH });
      }
    }

    // Off-asphalt curb ramps bridging street (Y=0.02) to center entry (Y=0.04)
    poolStone.get(64).addFlatQuad(
      [-3.4, 0.02, 16.0], [3.4, 0.02, 16.0], [3.4, 0.04, 15.2], [-3.4, 0.04, 15.2],
      colCreamDark, { groundY: 0 }
    );

    // Off-asphalt street tree pits on front banqueta (strictly clear of asphalt & entrance)
    const streetTreePositions = [
      [-15.2, 14.3], [-9.4, 14.3], [9.4, 14.3], [15.2, 14.3],
    ];
    for (let i = 0; i < streetTreePositions.length; i++) {
      const [tx, tz] = streetTreePositions[i];
      poolStone.get(256).addRing(tx, banqH, tz, 0.65, 0.92, 0.22, 16, colCurb, { groundY: banqH });
      poolMetal.get(256).addRing(tx, banqH + 0.005, tz, 0.28, 0.64, 0.02, 16, colBronze, { groundY: banqH });
      poolBot.get(3200).addTreeCluster(
        tx, banqH, tz, 1, 0.0, 5.4 + (i % 2) * 0.7, colBark,
        i % 2 === 0 ? colFoliage : colFoliageWarm,
        { seed: 5900 + i * 37, trunkSegs: 7, canopyLatSegs: 6, canopyLonSegs: 8, groundY: banqH }
      );
    }

    // Subtle stone bollards flanking entrance_main plaza
    for (const bx of [-4.6, -6.4, 4.6, 6.4]) {
      poolMetal.get(180).addCylinder(bx, banqH, 15.4, 0.09, 0.075, 0.85, 10, colBronze, { groundY: banqH });
      poolBrass.get(80).addCylinder(bx, banqH + 0.78, 15.4, 0.078, 0.078, 0.09, 10, colBrass, { groundY: banqH });
    }

    // Interior walkable floor slab base at Y=0.0..0.04
    const tileCols = 9;
    const tileRows = 7;
    const tw = (bHalfX * 2) / tileCols;
    const td = bDepthZ / tileRows;
    for (let r = 0; r < tileRows; r++) {
      for (let c = 0; c < tileCols; c++) {
        const cx = -bHalfX + (c + 0.5) * tw;
        const cz = bBackZ + (r + 0.5) * td;
        const isEdge = r === 0 || r === tileRows - 1 || c === 0 || c === tileCols - 1;
        const checker = (r + c) % 2 === 0;
        const col = isEdge ? colCreamDark : (checker ? colCream : shadeColor(colCream, 0.94));
        poolStone.get(28).addBox(cx, 0.02, cz, tw - 0.03, 0.04, td - 0.03, col, { groundY: 0, uvScale: 0.4 });
      }
    }

    // Parquet oak inlay carpets inside the left/right reading wings
    for (const sideX of [-12.6, 12.6]) {
      for (let s = 0; s < 10; s++) {
        const pz = -10.0 + s * 2.0;
        poolWood.get(28).addBox(
          sideX, 0.046, pz, 8.2, 0.012, 1.88,
          s % 2 === 0 ? colOak : colOakDark,
          { groundY: 0, uvScale: 0.8 }
        );
      }
    }

    // Central atrium terrazzo medallion (Foreshadowing FCE Chapultepec octagonal compass)
    poolTerra.get(320).addRing(0, 0.045, -1.0, 2.8, 3.3, 0.015, 24, colTerracotta, { groundY: 0 });
    poolGreen.get(320).addRing(0, 0.048, -1.0, 2.1, 2.75, 0.015, 24, colFceGreen, { groundY: 0 });
    poolStone.get(320).addCylinder(0, 0.045, -1.0, 2.08, 2.08, 0.016, 24, colCream, { groundY: 0 });
    poolBrass.get(160).addRing(0, 0.052, -1.0, 1.98, 2.06, 0.016, 24, colBrass, { groundY: 0 });

    // Subtle brass floor runner guiding visitors straight from entrance_main into atrium
    for (const rx of [-2.4, 2.4]) {
      poolBrass.get(28).addBox(rx, 0.048, 7.2, 0.09, 0.012, 10.6, colBrass, { groundY: 0 });
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (TRUE OPEN walkable portal on +Z Av. Chapultepec Sur)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCreamStone, "ent_stone");
    const poolWood = createPrimPool(grp, matWarmOak, "ent_oak");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "ent_bronze");
    const poolGreen = createPrimPool(grp, matFceGreen, "ent_green");
    const poolAmber = createPrimPool(grp, matAmberGlow, "ent_amber");
    const poolTerra = createPrimPool(grp, matTerracotta, "ent_terra");

    const jW = 0.62;
    // Sculpted flanking portal jambs (outside the clear 5.6m walkable opening)
    for (const sx of [-1, 1]) {
      const jx = sx * (entW * 0.5 + jW * 0.5);
      // Lower terracotta plinth pier
      poolTerra.get(64).addBox(jx, 0.65, bFrontZ, jW + 0.16, 1.3, wallT + 0.52, colTerracotta, { groundY: 0 });
      // Fluted bronze-trimmed jamb shaft
      poolStone.get(64).addBox(jx, 2.95, bFrontZ, jW, 3.3, wallT + 0.42, colCream, { groundY: 0 });
      poolBronze.get(64).addBox(jx - sx * (jW * 0.42), 2.3, bFrontZ + 0.24, 0.12, entH, 0.16, colBronze, { groundY: 0 });
      // Molded capital block
      poolStone.get(64).addBox(jx, entH + 0.16, bFrontZ, jW + 0.28, 0.32, wallT + 0.62, colCreamDark, { groundY: 0 });
    }

    // Upper portal transom lintel above Y=4.6 (NEVER blocks the opening!)
    poolStone.get(64).addBox(0, entH + 0.45, bFrontZ, entW + jW * 2 + 0.5, 0.9, wallT + 0.38, colCream, { groundY: 0 });
    poolGreen.get(64).addBox(0, entH + 0.58, bFrontZ + 0.52, entW + 1.8, 0.72, 0.14, colFceGreen, { groundY: 0 });
    // Geometric raised brass lettering emblem bars on FCE signage fascia
    for (let i = -5; i <= 5; i++) {
      const barH = i === 0 ? 0.38 : (Math.abs(i) % 2 === 0 ? 0.28 : 0.22);
      poolAmber.get(28).addBox(i * 0.52, entH + 0.58, bFrontZ + 0.61, 0.24, barH, 0.05, colBrass, { groundY: 0 });
    }

    // Projecting cantilevered canopy / marquee (Z: 11.8..14.8, Y: 4.82..5.28)
    poolBronze.get(64).addBox(0, 5.10, bFrontZ + 1.45, entW + 2.8, 0.28, 3.0, colBronze, { groundY: 0 });
    poolWood.get(64).addBox(0, 4.91, bFrontZ + 1.40, entW + 2.4, 0.10, 2.75, colOak, { groundY: 0 });
    // Marquee oak slats for close-up architectural rhythm
    for (let i = -9; i <= 9; i++) {
      poolWood.get(28).addBox(i * 0.42, 4.84, bFrontZ + 1.40, 0.14, 0.08, 2.65, colOakDark, { groundY: 0 });
    }
    // Warm recessed marquee soffit lights
    for (const lx of [-2.0, 0.0, 2.0]) {
      poolAmber.get(80).addCylinder(lx, 4.81, bFrontZ + 1.85, 0.16, 0.16, 0.04, 12, colAmber, { groundY: 0 });
    }
    // Canopy tension rods anchored back to upper facade
    for (const rx of [-3.4, 3.4]) {
      poolBronze.get(80).addTube(
        [[rx, 5.20, bFrontZ + 2.7], [rx, 7.1, bFrontZ + 0.25]],
        0.035, 6, colBronze, { groundY: 0 }
      );
    }

    // Hollow walkable vestibule extending from Z=12.0 inward to Z=6.2 (5.8m depth)
    for (const sx of [-1, 1]) {
      const vx = sx * (entW * 0.5 + 0.25);
      // Low paneled oak vestibule side walls (kept clear of opening width!)
      poolWood.get(64).addBox(vx, 1.35, bFrontZ - entDepth * 0.5, 0.18, 2.7, entDepth - 0.3, colOakDark, { groundY: 0 });
      // Side vitrine frames showing featured books inside the hollow entry passage
      for (const vz of [10.4, 8.2]) {
        poolBronze.get(64).addBox(vx - sx * 0.10, 1.65, vz, 0.08, 1.5, 1.4, colBronze, { groundY: 0 });
        poolAmber.get(28).addBox(vx - sx * 0.13, 2.32, vz, 0.06, 0.06, 1.25, colAmber, { groundY: 0 });
      }
      // Subtle vestibule ceiling soffit ribs
      poolWood.get(64).addBox(sx * (entW * 0.5), 4.55, bFrontZ - entDepth * 0.5, 0.35, 0.24, entDepth, colOak, { groundY: 0 });
    }
    // Vestibule ceiling coffer beams (open straight through underneath at Y=4.45)
    for (let z = 11.4; z >= 6.4; z -= 1.25) {
      poolWood.get(28).addBox(0, 4.56, z, entW + 0.2, 0.20, 0.22, colOakDark, { groundY: 0 });
    }
    // Recessed bronze door leaves swung fully open flush against vestibule side walls
    for (const sx of [-1, 1]) {
      poolBronze.get(28).addBox(sx * (entW * 0.5 - 0.06), 1.65, bFrontZ - 1.25, 0.08, 3.25, 1.35, colBronze, { groundY: 0 });
    }
    // Small brass push bars on the swung-open doors
    for (const sx of [-1, 1]) {
      poolAmber.get(28).addCylinder(sx * (entW * 0.5 - 0.14), 1.05, bFrontZ - 1.55, 0.025, 0.025, 0.85, 8, colBrass, { groundY: 0 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Perimeter_Walls_With_Open_Portals
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolCream = createPrimPool(grp, matCreamStone, "wall_cream");
    const poolTerra = createPrimPool(grp, matTerracotta, "wall_terracotta");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "wall_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "wall_glass");
    const poolGreen = createPrimPool(grp, matFceGreen, "wall_green");

    const addWindowBay = (cx, y0, cz, width, height, yaw) => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

      // Glass pane inset
      const gp = xf(0, height * 0.5, 0.0);
      poolGlass.get(28).addBox(gp[0], gp[1], gp[2], width - 0.24, height - 0.24, 0.06, colGlassWarm, { yaw, groundY: 0 });
      // Bronze outer frame
      const top = xf(0, height - 0.08, 0.14);
      const bot = xf(0, 0.08, 0.14);
      const lft = xf(-width * 0.5 + 0.08, height * 0.5, 0.14);
      const rgt = xf(width * 0.5 - 0.08, height * 0.5, 0.14);
      poolBronze.get(28).addBox(top[0], top[1], top[2], width, 0.16, 0.28, colBronze, { yaw, groundY: 0 });
      poolBronze.get(28).addBox(bot[0], bot[1], bot[2], width, 0.16, 0.34, colBronze, { yaw, groundY: 0 });
      poolBronze.get(28).addBox(lft[0], lft[1], lft[2], 0.16, height, 0.28, colBronze, { yaw, groundY: 0 });
      poolBronze.get(28).addBox(rgt[0], rgt[1], rgt[2], 0.16, height, 0.28, colBronze, { yaw, groundY: 0 });
      // Vertical and horizontal mullions
      for (const mx of [-width * 0.22, width * 0.22]) {
        const mp = xf(mx, height * 0.5, 0.14);
        poolBronze.get(28).addBox(mp[0], mp[1], mp[2], 0.07, height - 0.16, 0.16, colBronze, { yaw, groundY: 0 });
      }
      const tr = xf(0, height * 0.65, 0.14);
      poolBronze.get(28).addBox(tr[0], tr[1], tr[2], width - 0.16, 0.08, 0.16, colBronze, { yaw, groundY: 0 });
    };

    // --- +Z Front Facade (SPLIT around entrance_main X: [-2.8, +2.8], Y: [0, 4.6]) ---
    // Left bay: X in [-18, -2.8] (width 15.2)
    poolTerra.get(28).addBox(-10.4, 0.70, bFrontZ, 15.2, 1.4, wallT, colTerracotta, { groundY: 0 });
    poolCream.get(28).addBox(-10.4, 5.95, bFrontZ, 15.2, 9.1, wallT, colCream, { groundY: 0 });
    // Right bay: X in [+2.8, +18] (width 15.2)
    poolTerra.get(28).addBox(10.4, 0.70, bFrontZ, 15.2, 1.4, wallT, colTerracotta, { groundY: 0 });
    poolCream.get(28).addBox(10.4, 5.95, bFrontZ, 15.2, 9.1, wallT, colCream, { groundY: 0 });
    // Upper transom above entrance_main ONLY (Y: 4.6..10.6 -> center 7.6, height 6.0)
    poolCream.get(28).addBox(0, 7.6, bFrontZ, entW, 6.0, wallT, colCream, { groundY: 0 });
    // Large double-height front clerestory/atrium window above entrance marquee
    addWindowBay(0, 5.8, bFrontZ + 0.08, 4.6, 3.6, 0);
    // Flanking front storefront windows (lower & upper)
    for (const wx of [-14.2, -9.8, -5.8, 5.8, 9.8, 14.2]) {
      addWindowBay(wx, 1.4, bFrontZ + 0.08, 2.8, 3.0, 0);
      addWindowBay(wx, 5.8, bFrontZ + 0.08, 2.8, 3.2, 0);
      // Green awning accents over ground-floor storefront windows
      poolGreen.get(28).addBox(wx, 4.65, bFrontZ + 0.65, 3.1, 0.14, 1.1, colFceGreen, { groundY: 0 });
    }
    // Decorative brick piers framing front bays
    for (const px of [-17.6, -12.0, -7.8, -3.5, 3.5, 7.8, 12.0, 17.6]) {
      poolTerra.get(28).addBox(px, wallH * 0.5, bFrontZ + 0.24, 0.65, wallH, 0.36, colBrickLight, { groundY: 0 });
    }

    // --- -Z Rear Facade (SPLIT around open rear terrace portal X: [-2.2, 2.2], Y: [0, 4.0]) ---
    poolCream.get(28).addBox(-10.1, wallH * 0.5, bBackZ, 15.8, wallH, wallT, colCream, { groundY: 0 });
    poolCream.get(28).addBox(10.1, wallH * 0.5, bBackZ, 15.8, wallH, wallT, colCream, { groundY: 0 });
    poolCream.get(28).addBox(0, 7.3, bBackZ, 4.4, 6.6, wallT, colCream, { groundY: 0 });
    poolTerra.get(28).addBox(-10.1, 0.70, bBackZ, 15.8, 1.4, wallT + 0.08, colTerracotta, { groundY: 0 });
    poolTerra.get(28).addBox(10.1, 0.70, bBackZ, 15.8, 1.4, wallT + 0.08, colTerracotta, { groundY: 0 });
    // Rear open portal jambs & arch lintel
    for (const sx of [-1, 1]) {
      poolTerra.get(28).addBox(sx * 2.45, 2.0, bBackZ, 0.55, 4.0, wallT + 0.35, colTerracotta, { groundY: 0 });
    }
    poolBronze.get(28).addBox(0, 4.15, bBackZ, 5.4, 0.32, wallT + 0.42, colBronze, { groundY: 0 });
    for (const wx of [-13.6, -8.8, -4.8, 4.8, 8.8, 13.6]) {
      addWindowBay(wx, 5.8, bBackZ - 0.08, 2.6, 3.1, Math.PI);
    }
    addWindowBay(0, 5.8, bBackZ - 0.08, 4.0, 3.2, Math.PI);

    // --- -X and +X Side Walls (each SPLIT around open side portal Z: [-2.8, +0.8], Y: [0, 3.8]) ---
    for (const sx of [-1, 1]) {
      const wx = sx * bHalfX;
      const yawSide = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      // Front segment: Z in [0.8, 12.0] (length 11.2, center 6.4)
      poolCream.get(28).addBox(wx, wallH * 0.5, 6.4, wallT, wallH, 11.2, colCream, { groundY: 0 });
      poolTerra.get(28).addBox(wx, 0.70, 6.4, wallT + 0.08, 1.4, 11.2, colTerracotta, { groundY: 0 });
      // Back segment: Z in [-14.0, -2.8] (length 11.2, center -8.4)
      poolCream.get(28).addBox(wx, wallH * 0.5, -8.4, wallT, wallH, 11.2, colCream, { groundY: 0 });
      poolTerra.get(28).addBox(wx, 0.70, -8.4, wallT + 0.08, 1.4, 11.2, colTerracotta, { groundY: 0 });
      // Header above side portal: Z in [-2.8, 0.8] (length 3.6, center -1.0), Y: 3.8..10.6
      poolCream.get(28).addBox(wx, 7.2, -1.0, wallT, 6.8, 3.6, colCream, { groundY: 0 });
      // Side portal frame
      for (const pz of [-2.95, 0.95]) {
        poolTerra.get(28).addBox(wx, 1.9, pz, wallT + 0.32, 3.8, 0.45, colTerracotta, { groundY: 0 });
      }
      poolBronze.get(28).addBox(wx, 3.92, -1.0, wallT + 0.38, 0.28, 4.35, colBronze, { groundY: 0 });
      // Side upper clerestory windows & brick pilasters
      for (const wz of [-10.4, -5.8, -1.0, 3.8, 8.4]) {
        addWindowBay(wx + sx * 0.08, 5.8, wz, 2.5, 3.1, yawSide);
      }
      for (const pz of [-13.6, -8.2, -3.4, 1.4, 6.2, 11.6]) {
        poolTerra.get(28).addBox(wx + sx * 0.24, wallH * 0.5, pz, 0.32, wallH, 0.58, colBrickLight, { groundY: 0 });
      }
    }

    // Perimeter sculpted cornice molding wrapping entire roofline at Y=10.35
    poolCream.get(512).addCorniceProfile(0, 10.35, bCenterZ, bHalfX * 2, 0.55, null, colCreamDark, {
      wrapRect: [bHalfX * 2 + 0.5, bDepthZ + 0.5],
      height: 0.65,
      groundY: 0,
    });
    // Parapet wall rising from Y=10.6 to Y=11.35 around roof perimeter
    poolCream.get(28).addBox(0, 10.97, bFrontZ, bHalfX * 2 + 0.6, 0.75, 0.45, colCream, { groundY: 0 });
    poolCream.get(28).addBox(0, 10.97, bBackZ, bHalfX * 2 + 0.6, 0.75, 0.45, colCream, { groundY: 0 });
    poolCream.get(28).addBox(-bHalfX, 10.97, bCenterZ, 0.45, 0.75, bDepthZ + 0.6, colCream, { groundY: 0 });
    poolCream.get(28).addBox(bHalfX, 10.97, bCenterZ, 0.45, 0.75, bDepthZ + 0.6, colCream, { groundY: 0 });
    // Terracotta coping cap on parapet
    poolTerra.get(28).addBox(0, 11.40, bFrontZ, bHalfX * 2 + 0.85, 0.14, 0.62, colTerracotta, { groundY: 0 });
    poolTerra.get(28).addBox(0, 11.40, bBackZ, bHalfX * 2 + 0.85, 0.14, 0.62, colTerracotta, { groundY: 0 });
    poolTerra.get(28).addBox(-bHalfX, 11.40, bCenterZ, 0.62, 0.14, bDepthZ + 0.85, colTerracotta, { groundY: 0 });
    poolTerra.get(28).addBox(bHalfX, 11.40, bCenterZ, 0.62, 0.14, bDepthZ + 0.85, colTerracotta, { groundY: 0 });

    // Solid azotea roof wings around the central open skylight well (X: [-7.2, 7.2], Z: [-7.8, 8.2])
    // Left roof wing (-X: -18..-7.2), right roof wing (+X: 7.2..18)
    poolTerra.get(28).addBox(-12.6, 10.45, bCenterZ, 10.8, 0.30, bDepthZ, colTerracotta, { groundY: 0, uvScale: 0.3 });
    poolTerra.get(28).addBox(12.6, 10.45, bCenterZ, 10.8, 0.30, bDepthZ, colTerracotta, { groundY: 0, uvScale: 0.3 });
    // Front roof strip (+Z: 8.2..12.0), rear roof strip (-Z: -14.0..-7.8)
    poolTerra.get(28).addBox(0, 10.45, 10.1, 14.4, 0.30, 3.8, colTerracotta, { groundY: 0, uvScale: 0.3 });
    poolTerra.get(28).addBox(0, 10.45, -10.9, 14.4, 0.30, 6.2, colTerracotta, { groundY: 0, uvScale: 0.3 });

    // Screened rooftop HVAC units & solar thermal collectors on azotea wings
    for (const sx of [-1, 1]) {
      poolBronze.get(128).addBox(sx * 13.8, 11.15, -9.8, 3.0, 1.1, 2.2, colBronze, { groundY: 10.6 });
      for (let s = 0; s < 3; s++) {
        poolBronze.get(64).addBox(sx * 12.6, 10.82, -2.5 + s * 2.8, 2.4, 0.14, 1.6, colAsphalt, { groundY: 10.6 });
      }
    }

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches (Double-height fluted colonnade + arcades)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolStone = createPrimPool(grp, matCreamStone, "col_stone");
    const poolTerra = createPrimPool(grp, matTerracotta, "col_plinth");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "col_bronze");
    const poolBrass = createPrimPool(grp, matAmberGlow, "col_brass");

    // 8 main nave columns at X = ±7.2, Z = [-7.8, -2.6, 2.6, 7.8]
    const colZ = [-7.8, -2.6, 2.6, 7.8];
    for (const sx of [-1, 1]) {
      const cx = sx * mezEdgeX;
      for (const cz of colZ) {
        // Stepped plinth base
        poolTerra.get(64).addBox(cx, 0.28, cz, 0.96, 0.56, 0.96, colTerracotta, { groundY: 0 });
        poolStone.get(64).addBox(cx, 0.64, cz, 0.84, 0.18, 0.84, colCreamDark, { groundY: 0 });
        // Lower fluted shaft rising to mezzanine soffit
        poolStone.get(640).addCylinder(cx, 0.72, cz, 0.34, 0.31, 4.10, 16, colCream, {
          flutes: 10, fluteDepth: 0.08, rings: 2, groundY: 0,
        });
        // Mezzanine collar ring molding
        poolBrass.get(160).addRing(cx, 4.80, cz, 0.32, 0.42, 0.18, 16, colBrass, { groundY: 0 });
        poolStone.get(64).addBox(cx, 5.00, cz, 0.86, 0.24, 0.86, colCreamDark, { groundY: 0 });
        // Upper fluted shaft rising to skylight cornice springline
        poolStone.get(640).addCylinder(cx, 5.12, cz, 0.30, 0.27, 4.65, 16, colCream, {
          flutes: 10, fluteDepth: 0.075, rings: 2, groundY: 5.0,
        });
        // Upper Tuscan capital
        poolStone.get(64).addBox(cx, 9.86, cz, 0.82, 0.24, 0.82, colCreamDark, { groundY: 5.0 });
        poolBronze.get(64).addBox(cx, 10.02, cz, 0.92, 0.12, 0.92, colBronze, { groundY: 5.0 });
      }

      // Continuous longitudinal semicircular arcades at BOTH ground and mezzanine levels
      poolStone.get(1600).addArcadeRow(cx, 0.0, 0.0, 3, 5.2, 4.95, 0.56, 0.62, colCream, {
        yaw: Math.PI * 0.5, segs: 14, plinth: false, cornice: true, corniceHeight: 0.35, keystone: true, groundY: 0,
      });
      poolStone.get(1600).addArcadeRow(cx, 5.12, 0.0, 3, 5.2, 5.05, 0.48, 0.56, colCream, {
        yaw: Math.PI * 0.5, segs: 14, plinth: false, cornice: true, corniceHeight: 0.32, keystone: true, groundY: 5.0,
      });
    }

    // Transverse triumphal arches framing the front atrium entry & rear reading apse
    for (const tz of [7.8, -7.8]) {
      poolStone.get(1200).addArch(0, 5.0, tz, 14.4, 5.2, 0.65, 0.58, 22, colCream, {
        spandrel: true, keystone: true, groundY: 5.0,
      });
      poolBrass.get(64).addBox(0, 10.22, tz, 14.8, 0.14, 0.72, colBrass, { groundY: 5.0 });
    }

    // Engaged interior pilasters along perimeter walls for structural continuity
    for (const sx of [-1, 1]) {
      const px = sx * (bHalfX - 0.38);
      for (const cz of colZ) {
        poolStone.get(64).addBox(px, wallH * 0.5, cz, 0.34, wallH - 0.6, 0.56, colCreamDark, { groundY: 0 });
        poolTerra.get(64).addBox(px, 0.45, cz, 0.42, 0.9, 0.66, colTerracotta, { groundY: 0 });
      }
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core (U-shaped gallery + guardrails + twin open stairs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolWood = createPrimPool(grp, matWarmOak, "mez_oak");
    const poolStone = createPrimPool(grp, matCreamStone, "mez_stone");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "mez_bronze");
    const poolBrass = createPrimPool(grp, matAmberGlow, "mez_brass");

    const slabT = 0.36;
    const slabCenterY = mezY - slabT * 0.5; // top cleanly at Y=5.0

    // Left wing mezzanine slab: X in [-18, -7.2], Z in [-14, 12]
    poolWood.get(64).addBox(-12.6, slabCenterY, bCenterZ, 10.8, slabT, bDepthZ, colOak, { groundY: 0, uvScale: 0.4 });
    // Right wing mezzanine slab: X in [7.2, 18], Z in [-14, 12]
    poolWood.get(64).addBox(12.6, slabCenterY, bCenterZ, 10.8, slabT, bDepthZ, colOak, { groundY: 0, uvScale: 0.4 });
    // Rear bridge mezzanine slab: X in [-7.2, 7.2], Z in [-14, -7.8]
    poolWood.get(64).addBox(0, slabCenterY, -10.9, 14.4, slabT, 6.2, colOak, { groundY: 0, uvScale: 0.4 });

    // Sculpted white/cream fascia edge trim wrapping the inner atrium overlook
    for (const sx of [-1, 1]) {
      poolStone.get(28).addBox(sx * (mezEdgeX - 0.06), slabCenterY, 2.1, 0.16, slabT + 0.16, 19.8, colCreamDark, { groundY: 0 });
    }
    poolStone.get(28).addBox(0, slabCenterY, mezEdgeZ + 0.06, 14.6, slabT + 0.16, 0.16, colCreamDark, { groundY: 0 });

    // Guardrail helper with balusters, handrail, and turned brass newels
    const addRailSegment = (x0, z0, x1, z1, yBase) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);
      const railH = 1.05;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      // Top oak handrail & lower steel shoe
      poolWood.get(28).addBox(mx, yBase + railH, mz, len, 0.075, 0.10, colOakDark, { yaw, groundY: yBase });
      poolBronze.get(28).addBox(mx, yBase + 0.12, mz, len, 0.05, 0.06, colBronze, { yaw, groundY: yBase });
      // Vertical wrought-bronze balusters
      const steps = Math.max(2, Math.floor(len / 0.24));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const bx = x0 + dx * t;
        const bz = z0 + dz * t;
        const isPost = i === 0 || i === steps || i % 10 === 0;
        if (isPost) {
          poolBronze.get(28).addBox(bx, yBase + railH * 0.5, bz, 0.07, railH, 0.07, colBronze, { yaw, groundY: yBase });
          poolBrass.get(64).addSphere(bx, yBase + railH + 0.055, bz, 0.05, 0.05, 0.05, 6, 8, colBrass, { groundY: yBase });
        } else {
          poolBronze.get(28).addBox(bx, yBase + railH * 0.52, bz, 0.024, railH - 0.12, 0.024, colBronze, { yaw, groundY: yBase });
        }
      }
    };

    // Guardrails overlooking the atrium on both side wings and rear bridge
    for (const sx of [-1, 1]) {
      const rx = sx * (mezEdgeX + 0.12);
      addRailSegment(rx, -7.8, rx, -2.6, mezY);
      addRailSegment(rx, -2.6, rx, 2.6, mezY);
      addRailSegment(rx, 2.6, rx, 7.8, mezY);
      addRailSegment(rx, 7.8, rx, 11.4, mezY);
    }
    addRailSegment(-7.2, mezEdgeZ - 0.12, 7.2, mezEdgeZ - 0.12, mezY);

    // Twin open-riser cantilevered staircases (left & right front mezzanine wings)
    for (const sx of [-1, 1]) {
      const stX = sx * 13.8;
      const zStart = 10.6;
      const zEnd = 2.6;
      const stairW = 2.2;
      const nSteps = 22;
      const dz = (zEnd - zStart) / nSteps;
      const dy = mezY / nSteps;

      // Twin angled dark steel stringers
      for (const ox of [-stairW * 0.42, stairW * 0.42]) {
        poolBronze.get(160).addTube(
          [[stX + ox, 0.12, zStart], [stX + ox, mezY - 0.14, zEnd]],
          0.11, 8, colBronze, { groundY: 0 }
        );
      }

      // Open oak treads + brass riser nosing
      for (let i = 0; i < nSteps; i++) {
        const ty = (i + 0.5) * dy;
        const tz = zStart + (i + 0.5) * dz;
        poolWood.get(28).addBox(stX, ty, tz, stairW, 0.08, 0.36, colOakDark, { groundY: 0 });
        poolBrass.get(28).addBox(stX, ty + 0.04, tz + 0.16, stairW - 0.12, 0.018, 0.04, colBrass, { groundY: 0 });
        // Baluster posts along inner & outer stair handrails
        if (i % 2 === 0) {
          for (const ox of [-stairW * 0.48, stairW * 0.48]) {
            poolBronze.get(28).addBox(stX + ox, ty + 0.52, tz, 0.032, 0.96, 0.032, colBronze, { groundY: 0 });
          }
        }
      }
      // Sloped handrails
      for (const ox of [-stairW * 0.48, stairW * 0.48]) {
        poolWood.get(120).addTube(
          [[stX + ox, 0.98, zStart], [stX + ox, mezY + 1.0, zEnd]],
          0.04, 8, colOakDark, { groundY: 0 }
        );
      }
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs (Central vaulted lantern + coffered timber wings)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "sky_truss");
    const poolWood = createPrimPool(grp, matWarmOak, "ceil_oak_coffers");
    const poolGlass = createPrimPool(grp, matGlass, "sky_glass");
    const poolStone = createPrimPool(grp, matCreamStone, "sky_curb");

    // Central skylight well: X in [-7.2, 7.2], Z in [-7.8, 8.2]
    const skyY0 = 10.6;
    const skyRidgeY = 13.55;
    const skyZ0 = -7.8;
    const skyZ1 = 8.2;
    const skyLen = skyZ1 - skyZ0;
    const skyCz = (skyZ0 + skyZ1) * 0.5;

    // Raised skylight curb frame
    poolStone.get(28).addBox(-mezEdgeX, skyY0 + 0.25, skyCz, 0.46, 0.55, skyLen + 0.4, colCreamDark, { groundY: 10.2 });
    poolStone.get(28).addBox(mezEdgeX, skyY0 + 0.25, skyCz, 0.46, 0.55, skyLen + 0.4, colCreamDark, { groundY: 10.2 });
    poolStone.get(28).addBox(0, skyY0 + 0.25, skyZ0, mezEdgeX * 2 + 0.46, 0.55, 0.46, colCreamDark, { groundY: 10.2 });
    poolStone.get(28).addBox(0, skyY0 + 0.25, skyZ1, mezEdgeX * 2 + 0.46, 0.55, 0.46, colCreamDark, { groundY: 10.2 });

    // Translucent warm glazed gabled roof panels (left & right slopes)
    const eaveY = skyY0 + 0.52;
    poolGlass.get(28).addFlatQuad(
      [-mezEdgeX, eaveY, skyZ1], [0, skyRidgeY, skyZ1], [0, skyRidgeY, skyZ0], [-mezEdgeX, eaveY, skyZ0],
      colGlassWarm, { groundY: 10.6 }
    );
    poolGlass.get(28).addFlatQuad(
      [0, skyRidgeY, skyZ1], [mezEdgeX, eaveY, skyZ1], [mezEdgeX, eaveY, skyZ0], [0, skyRidgeY, skyZ0],
      colGlassWarm, { groundY: 10.6 }
    );
    // Triangular glazed gable ends at Z = skyZ0 and skyZ1
    poolGlass.get(28).addFlatQuad(
      [-mezEdgeX, eaveY, skyZ1], [mezEdgeX, eaveY, skyZ1], [0, skyRidgeY, skyZ1], [0, skyRidgeY, skyZ1],
      colGlassWarm, { groundY: 10.6 }
    );
    poolGlass.get(28).addFlatQuad(
      [mezEdgeX, eaveY, skyZ0], [-mezEdgeX, eaveY, skyZ0], [0, skyRidgeY, skyZ0], [0, skyRidgeY, skyZ0],
      colGlassWarm, { groundY: 10.6 }
    );

    // Sculpted bronze skylight truss ribs + tie rods
    const nRibs = 9;
    for (let i = 0; i < nRibs; i++) {
      const rz = skyZ0 + (i / (nRibs - 1)) * skyLen;
      poolBronze.get(160).addTube(
        [[-mezEdgeX, eaveY, rz], [0, skyRidgeY + 0.06, rz], [mezEdgeX, eaveY, rz]],
        0.13, 8, colBronze, { groundY: 10.6 }
      );
      // Horizontal tension tie rod & king post
      poolBronze.get(100).addTube(
        [[-mezEdgeX + 0.2, eaveY + 0.04, rz], [mezEdgeX - 0.2, eaveY + 0.04, rz]],
        0.045, 6, colBronze, { groundY: 10.6 }
      );
      poolBronze.get(100).addTube(
        [[0, eaveY + 0.04, rz], [0, skyRidgeY, rz]],
        0.04, 6, colBronze, { groundY: 10.6 }
      );
    }
    // Longitudinal purlins & ridge beam
    for (const frac of [0.0, 0.35, 0.70, 1.0]) {
      const py = eaveY + (skyRidgeY - eaveY) * frac;
      for (const sx of [-1, 1]) {
        const px = sx * mezEdgeX * (1.0 - frac);
        poolBronze.get(28).addBox(px, py + 0.05, skyCz, frac === 1.0 ? 0.22 : 0.11, 0.16, skyLen + 0.2, colBronze, { groundY: 10.6 });
      }
    }

    // Coffered timber ceiling beams over the -X, +X, and -Z mezzanine wings (Y=10.15)
    for (const sx of [-1, 1]) {
      for (let z = -12.8; z <= 11.2; z += 2.4) {
        poolWood.get(28).addBox(sx * 12.6, 10.12, z, 10.6, 0.30, 0.28, colOakDark, { groundY: 5.0 });
      }
      for (const bx of [9.6, 12.6, 15.6]) {
        poolWood.get(28).addBox(sx * bx, 10.16, bCenterZ, 0.24, 0.24, bDepthZ - 0.4, colOak, { groundY: 5.0 });
      }
    }
    // Rear ceiling beams
    for (let x = -5.4; x <= 5.4; x += 2.7) {
      poolWood.get(28).addBox(x, 10.12, -10.9, 0.28, 0.30, 6.0, colOakDark, { groundY: 5.0 });
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures (Bookcases, islands, kiosk, benches, cafe)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolWood = createPrimPool(grp, matWarmOak, "fix_oak");
    const poolBooks = createPrimPool(grp, matCreamStone, "fix_books");
    const poolGreen = createPrimPool(grp, matFceGreen, "fix_green");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "fix_bronze");
    const poolTerra = createPrimPool(grp, matTerracotta, "fix_terra");
    const poolBot = createPrimPool(grp, matBotanical, "fix_plants");
    const poolBrass = createPrimPool(grp, matAmberGlow, "fix_brass");
    const rand = pseudoRand(592026);

    // Helper: floor-to-ceiling bookcase packed with varied warm-toned book spines
    const addBookcase = (cx, y0, cz, width, height, depth, yaw) => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

      // Carcass back, sides, top, bottom plinth
      const bk = xf(0, height * 0.5, -depth * 0.44);
      poolWood.get(28).addBox(bk[0], bk[1], bk[2], width, height, 0.08, colOakDark, { yaw, groundY: y0 });
      for (const sx of [-1, 1]) {
        const sp = xf(sx * (width * 0.5 - 0.05), height * 0.5, 0);
        poolWood.get(28).addBox(sp[0], sp[1], sp[2], 0.10, height, depth, colOakDark, { yaw, groundY: y0 });
      }
      const tp = xf(0, height - 0.08, 0);
      const bp = xf(0, 0.12, 0);
      poolWood.get(28).addBox(tp[0], tp[1], tp[2], width + 0.08, 0.16, depth + 0.08, colOak, { yaw, groundY: y0 });
      poolWood.get(28).addBox(bp[0], bp[1], bp[2], width, 0.24, depth, colOakDark, { yaw, groundY: y0 });

      const nShelves = Math.max(3, Math.floor((height - 0.45) / 0.58));
      const shelfH = (height - 0.40) / nShelves;
      for (let s = 0; s < nShelves; s++) {
        const syPos = 0.24 + (s + 1) * shelfH;
        if (s < nShelves - 1) {
          const shp = xf(0, syPos, 0.02);
          poolWood.get(28).addBox(shp[0], shp[1], shp[2], width - 0.12, 0.045, depth - 0.06, colOak, { yaw, groundY: y0 });
        }
        // Row of clustered books on shelf
        const bookCount = Math.max(5, Math.floor((width - 0.3) / 0.28));
        const bStep = (width - 0.32) / bookCount;
        for (let b = 0; b < bookCount; b++) {
          if (rand() < 0.08) continue;
          const bx = -width * 0.5 + 0.16 + (b + 0.5) * bStep;
          const bh = shelfH * (0.58 + rand() * 0.28);
          const bw = bStep * (0.72 + rand() * 0.22);
          const p = xf(bx, 0.24 + s * shelfH + bh * 0.5 + 0.02, 0.05);
          const col = bookColors[Math.floor(rand() * bookColors.length)];
          poolBooks.get(28).addBox(p[0], p[1], p[2], bw, bh, depth * 0.62, col, { yaw, groundY: y0 });
        }
      }
    };

    // Helper: low book display island table
    const addDisplayTable = (cx, cz, w, d) => {
      poolWood.get(28).addBox(cx, 0.78, cz, w, 0.10, d, colOakLight, { groundY: 0 });
      poolWood.get(28).addBox(cx, 0.36, cz, w - 0.32, 0.64, d - 0.32, colOakDark, { groundY: 0 });
      // Neat stacks of books on tabletop
      for (const ox of [-w * 0.28, 0, w * 0.28]) {
        for (const oz of [-d * 0.22, d * 0.22]) {
          const stackH = 0.14 + rand() * 0.22;
          const col = bookColors[Math.floor(rand() * bookColors.length)];
          poolBooks.get(28).addBox(cx + ox, 0.83 + stackH * 0.5, cz + oz, 0.34, stackH, 0.26, col, { groundY: 0 });
        }
      }
    };

    // Helper: sculptural oak & green-leather reading bench
    const addBench = (cx, cz, yaw = 0, y0 = 0) => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];
      const seat = xf(0, 0.46, 0);
      poolWood.get(28).addBox(seat[0], seat[1], seat[2], 2.2, 0.08, 0.66, colOak, { yaw, groundY: y0 });
      const pad = xf(0, 0.53, 0);
      poolGreen.get(28).addBox(pad[0], pad[1], pad[2], 2.05, 0.07, 0.56, colFceGreen, { yaw, groundY: y0 });
      for (const sx of [-0.9, 0.9]) {
        const lg = xf(sx, 0.22, 0);
        poolBronze.get(28).addBox(lg[0], lg[1], lg[2], 0.08, 0.44, 0.58, colBronze, { yaw, groundY: y0 });
      }
    };

    // Helper: reading table with chairs & warm brass banker lamp
    const addReadingTable = (cx, y0, cz) => {
      poolWood.get(28).addBox(cx, y0 + 0.76, cz, 2.4, 0.07, 1.15, colOakLight, { groundY: y0 });
      for (const sx of [-1.0, 1.0]) {
        for (const sz of [-0.42, 0.42]) {
          poolBronze.get(28).addBox(cx + sx, y0 + 0.36, cz + sz, 0.06, 0.72, 0.06, colBronze, { groundY: y0 });
        }
      }
      // Classic green-shaded banker lamp
      poolBronze.get(64).addCylinder(cx, y0 + 0.80, cz, 0.11, 0.04, 0.42, 10, colBrass, { groundY: y0 });
      poolGreen.get(64).addBox(cx, y0 + 1.24, cz, 0.32, 0.14, 0.18, colFceGreen, { groundY: y0 });
      poolBrass.get(28).addBox(cx, y0 + 1.16, cz, 0.26, 0.05, 0.12, colAmber, { groundY: y0 });
      // 4 chairs tucked neatly
      for (const ox of [-0.65, 0.65]) {
        for (const oz of [-0.82, 0.82]) {
          poolWood.get(28).addBox(cx + ox, y0 + 0.45, cz + oz, 0.44, 0.05, 0.44, colOakDark, { groundY: y0 });
          poolWood.get(28).addBox(cx + ox, y0 + 0.70, cz + oz + (oz > 0 ? 0.19 : -0.19), 0.44, 0.46, 0.05, colOakDark, { groundY: y0 });
          poolBronze.get(28).addBox(cx + ox, y0 + 0.22, cz + oz, 0.36, 0.44, 0.36, colBronze, { groundY: y0 });
        }
      }
    };

    // Central octagonal FCE Information & Checkout Kiosk at (0, -3.8) — wide sightline from entrance_main
    poolWood.get(240).addRing(0, 0.04, -3.8, 1.55, 2.05, 1.05, 8, colOakDark, { groundY: 0 });
    poolGreen.get(240).addRing(0, 1.06, -3.8, 1.48, 2.15, 0.08, 8, colGreenDark, { groundY: 0 });
    poolBrass.get(160).addRing(0, 0.94, -3.8, 2.04, 2.10, 0.06, 8, colBrass, { groundY: 0 });

    // Curated central atrium display islands (wide 2.8m+ walkable aisles!)
    addDisplayTable(-3.8, 2.2, 2.4, 1.3);
    addDisplayTable(3.8, 2.2, 2.4, 1.3);
    addDisplayTable(-3.8, -0.8, 2.2, 1.2);
    addDisplayTable(3.8, -0.8, 2.2, 1.2);

    // Atrium reading benches
    addBench(0, 1.6, 0, 0);
    addBench(-3.6, -5.8, Math.PI * 0.5, 0);
    addBench(3.6, -5.8, -Math.PI * 0.5, 0);

    // Ground floor perimeter bookcases (strictly clear of side & rear portals!)
    for (const sx of [-1, 1]) {
      const bx = sx * (bHalfX - 0.65);
      const yaw = sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      addBookcase(bx, 0.04, -10.4, 3.8, 4.3, 0.55, yaw);
      addBookcase(bx, 0.04, -5.8, 3.6, 4.3, 0.55, yaw);
      addBookcase(bx, 0.04, 4.2, 3.6, 4.3, 0.55, yaw);
      addBookcase(bx, 0.04, 8.8, 3.8, 4.3, 0.55, yaw);
    }
    // Rear ground floor bookcases flanking the rear portal
    for (const bx of [-13.5, -9.2, -5.2, 5.2, 9.2, 13.5]) {
      addBookcase(bx, 0.04, bBackZ + 0.65, 3.4, 4.3, 0.55, 0);
    }

    // Small espresso / café counter in rear-east ground alcove (+11.8, -10.2)
    poolWood.get(28).addBox(12.2, 0.56, -10.4, 4.6, 1.04, 0.95, colOakDark, { groundY: 0 });
    poolGreen.get(28).addBox(12.2, 1.11, -10.4, 4.8, 0.09, 1.08, colFceGreen, { groundY: 0 });
    poolBronze.get(28).addBox(11.4, 1.42, -10.4, 0.72, 0.54, 0.52, colBronze, { groundY: 0 });

    // Mezzanine perimeter bookcases & reading tables
    for (const sx of [-1, 1]) {
      const bx = sx * (bHalfX - 0.65);
      const yaw = sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      addBookcase(bx, mezY, -9.8, 3.6, 4.1, 0.52, yaw);
      addBookcase(bx, mezY, 3.8, 3.6, 4.1, 0.52, yaw);
      addBookcase(bx, mezY, 8.8, 3.6, 4.1, 0.52, yaw);

      // Reading tables overlooking the atrium
      addReadingTable(sx * 10.6, mezY, -4.8);
      addReadingTable(sx * 10.6, mezY, 0.2);
      addBench(sx * 9.8, 6.2, Math.PI * 0.5, mezY);
    }
    // Rear mezzanine reading lounge
    addReadingTable(-3.4, mezY, -11.0);
    addReadingTable(3.4, mezY, -11.0);

    // Potted Ficus urns flanking main atrium corners & rear portal
    const urnSpots = [
      [-5.6, 7.6], [5.6, 7.6], [-5.6, -7.6], [5.6, -7.6],
      [-3.4, -12.4], [3.4, -12.4],
    ];
    for (let i = 0; i < urnSpots.length; i++) {
      const [ux, uz] = urnSpots[i];
      poolTerra.get(240).addLathe(
        ux, 0.04, uz,
        [[0.26, 0], [0.42, 0.32], [0.45, 0.68], [0.38, 0.85], [0.42, 0.92]],
        14, colTerracotta, { groundY: 0 }
      );
      poolBot.get(2600).addTreeCluster(
        ux, 0.85, uz, 1, 0.0, 2.35 + (i % 2) * 0.35, colBark,
        i % 2 === 0 ? colFoliage : colFoliageWarm,
        { seed: 5980 + i * 29, trunkSegs: 6, canopyLatSegs: 5, canopyLonSegs: 7, groundY: 0.8 }
      );
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves (Zero-Blue indirect coves, pendants & lamps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolAmber = createPrimPool(grp, matAmberGlow, "light_amber_emit");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "light_fixtures");

    // Continuous indirect warm amber cove strip tucked under mezzanine slab edge (Y=4.68)
    for (const sx of [-1, 1]) {
      poolAmber.get(28).addBox(sx * (mezEdgeX + 0.08), 4.66, 2.1, 0.14, 0.08, 19.6, colAmber, { groundY: 0 });
      // Upper cornice cove strip (Y=10.06)
      poolAmber.get(28).addBox(sx * (mezEdgeX - 0.18), 10.06, 0.2, 0.14, 0.08, 15.6, colAmberSoft, { groundY: 5.0 });
    }
    poolAmber.get(28).addBox(0, 4.66, mezEdgeZ + 0.10, 14.4, 0.08, 0.14, colAmber, { groundY: 0 });
    poolAmber.get(28).addBox(0, 10.06, mezEdgeZ + 0.20, 14.4, 0.08, 0.14, colAmberSoft, { groundY: 5.0 });

    // Suspended warm brass drum/bell pendants hanging into the double-height atrium
    const pendantCoords = [
      [-3.8, -5.2], [0.0, -5.2], [3.8, -5.2],
      [-3.8, 0.0],  [0.0, 0.0],  [3.8, 0.0],
      [-3.8, 5.2],  [0.0, 5.2],  [3.8, 5.2],
    ];
    for (let i = 0; i < pendantCoords.length; i++) {
      const [px, pz] = pendantCoords[i];
      const dropY = (i === 4) ? 6.8 : 7.6;
      const rodTop = 10.7;
      // Thin dark bronze suspension rod
      poolBronze.get(80).addTube([[px, rodTop, pz], [px, dropY + 0.32, pz]], 0.022, 6, colBronze, { groundY: 5.0 });
      // Flared brass shade bell
      poolBronze.get(220).addLathe(
        px, dropY, pz,
        [[0.46, 0], [0.42, 0.12], [0.22, 0.28], [0.09, 0.36]],
        14, colBrass, { groundY: 5.0 }
      );
      // Warm amber glowing diffuser disc
      poolAmber.get(120).addCylinder(px, dropY - 0.02, pz, 0.38, 0.38, 0.04, 14, colAmber, { groundY: 5.0 });
    }

    // Mezzanine under-soffit recessed warm downlights
    for (const sx of [-1, 1]) {
      for (const lz of [-10.0, -4.5, 1.0, 6.5]) {
        poolAmber.get(80).addCylinder(sx * 12.6, 4.62, lz, 0.16, 0.16, 0.03, 10, colAmberSoft, { groundY: 0 });
      }
    }

    // Exterior warm-globe heritage streetlamps along Av. Chapultepec Sur banqueta
    for (const lx of [-18.2, -6.2, 6.2, 18.2]) {
      const lz = 15.65;
      poolBronze.get(120).addCylinder(lx, 0.16, lz, 0.12, 0.06, 4.2, 10, colBronze, { groundY: 0.16 });
      poolBronze.get(64).addCylinder(lx, 4.30, lz, 0.18, 0.22, 0.12, 10, colBronze, { groundY: 0.16 });
      poolAmber.get(200).addSphere(lx, 4.62, lz, 0.26, 0.28, 0.26, 8, 10, colAmber, { groundY: 0.16 });
      poolBronze.get(64).addCylinder(lx, 4.86, lz, 0.20, 0.03, 0.18, 10, colBronze, { groundY: 0.16 });
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Ensure exact requiredParts + entrance_main child node hierarchy
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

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
        localZ: bFrontZ,
        widthM: entW,
        heightM: entH,
        hollowDepthM: entDepth,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI59();
