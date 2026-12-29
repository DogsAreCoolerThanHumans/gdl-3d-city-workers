#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C17 — Glorieta Chapalita Anillo Comercial y Galerías de Arte
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C17_glorieta_chapalita_ring_corridor.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildChapalitaRing() {
  const scene = new GltfSceneBuilder("C17_Glorieta_Chapalita_Ring_Corridor");

  const matStone = scene.addMaterial("Cantera_Anillo_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matStucco = scene.addMaterial("Estuco_Galerias_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.84,
  });
  const matAwning = scene.addMaterial("Toldos_Rayados_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Bancas_Caballetes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.42,
  });
  const matFoliage = scene.addMaterial("Tabachines_Anillo_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matGlow = scene.addMaterial("Faroles_Promenade_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCantera = hexToLinear("#D6B994");
  const colTerra = hexToLinear("#E06D3E");
  const colGreen = hexToLinear("#3E6B42");
  const colOchre = hexToLinear("#C97C44");
  const colCream = hexToLinear("#F2E6D4");
  const colAmber = hexToLinear("#FFB74D");
  const colAsphalt = hexToLinear("#3A3734");
  const colDark = hexToLinear("#2E2C2A");

  const childNodes = [];
  // Dimensions: 82 x 82 m circular commercial ring surrounding Glorieta Chapalita (inner r = 24 m, outer r = 40.5 m)

  // -------------------------------------------------------------------------
  // 1. Circular_Apron_And_Roadway (Grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Circular_Apron_And_Roadway");
    const mbRoad = grp.addPrimitive(matIron, "roundabout_ring_roadway");
    const mbStone = grp.addPrimitive(matStone, "radial_cantera_apron");

    // Outer circular traffic roadway ring (r = 23.0..30.5 m) resting strictly at Y = 0.000 m
    mbRoad.addRing(0, 0.0, 0, 23.0, 30.5, 0.16, 64, colAsphalt, { groundY: 0.0 });
    // Raised outer commercial promenade sidewalk apron (r = 30.5..40.8 m, Y = 0.0..0.34 m)
    mbStone.addRing(0, 0.0, 0, 30.5, 40.8, 0.34, 64, colCantera, { groundY: 0.0, aoStrength: 0.26 });
    // Decorative contrasting inner stone curb lip & pedestrian crosswalk stripes
    mbStone.addRing(0, 0.34, 0, 30.5, 31.4, 0.06, 64, colCream, { groundY: 0.34 });
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4;
      for (let st = -2; st <= 2; st++) {
        const rx = 26.8 * Math.cos(a) - st * 0.9 * Math.sin(a);
        const rz = 26.8 * Math.sin(a) + st * 0.9 * Math.cos(a);
        mbStone.addBox(rx, 0.175, rz, 5.2, 0.03, 0.52, colCream, { yaw: -a, groundY: 0.16 });
      }
    }

    childNodes.push(scene.addNode({ name: "Circular_Apron_And_Roadway", mesh: grp.index }));
  }

  // Helper: Build curved mid-century Chapalita commercial gallery/bakery/cafe arc spanning [aStart, aEnd]
  const buildCommercialArc = (name, aStart, aEnd, shopCount, mainCol, altCol) => {
    const grp = scene.createMeshGroup(name);
    const mbStucco = grp.addPrimitive(matStucco, `${name}_buildings`);
    const mbStone = grp.addPrimitive(matStone, `${name}_cornices_arcades`);
    const mbGlow = grp.addPrimitive(matGlow, `${name}_shopfront_windows`);

    for (let i = 0; i < shopCount; i++) {
      const a = aStart + ((aEnd - aStart) * (i + 0.5)) / shopCount;
      const rMid = 37.2;
      const bx = rMid * Math.cos(a), bz = rMid * Math.sin(a);
      const yaw = -a + Math.PI * 0.5;
      const h = 7.4 + (i % 3) * 2.4; // 7.4..12.2 m mid-century stucco rooflines
      const w = 6.2;
      const col = i % 2 === 0 ? mainCol : altCol;

      mbStucco.addBox(bx, 0.34 + h * 0.5, bz, w, h, 5.4, col, { yaw, groundY: 0.34, aoStrength: 0.28 });
      // Mid-century cantilevered concrete roof brow & upper balcony ledge
      mbStone.addBox(bx, 0.34 + h + 0.22, bz, w + 0.4, 0.45, 5.8, colCream, { yaw, groundY: h });
      mbStone.addBox(bx - 2.9 * Math.cos(a), 4.4, bz - 2.9 * Math.sin(a), w, 0.32, 0.95, colCantera, { yaw, groundY: 4.0 });
      // Warm backlit bakery/gallery display showcase windows facing Glorieta center
      mbGlow.addBox(bx - 2.75 * Math.cos(a), 2.2, bz - 2.75 * Math.sin(a), 4.4, 2.8, 0.14, shadeColor(colAmber, 0.68), {
        yaw,
        groundY: 0.5,
        aoStrength: 0.08,
      });
      if (h > 8.5) {
        mbGlow.addBox(bx - 2.75 * Math.cos(a), 6.4, bz - 2.75 * Math.sin(a), 3.6, 2.1, 0.14, shadeColor(colAmber, 0.62), {
          yaw,
          groundY: 5.0,
          aoStrength: 0.08,
        });
      }
      // Pitched colonial terracotta tile accent eaves on alternating shops
      if (i % 2 === 0) {
        mbStone.addPitchedTileRoof(bx, 0.34 + h + 0.44, bz, w, 1.35, 5.4, colTerra, { yaw, maxCourses: 12, groundY: h });
      }
    }

    childNodes.push(scene.addNode({ name, mesh: grp.index }));
  };

  // -------------------------------------------------------------------------
  // 2, 3, 4. Curved North Gallery, South Cafe & East Terracotta Shop Arcs!
  // -------------------------------------------------------------------------
  buildCommercialArc("North_Gallery_Facade_Arc", -Math.PI * 0.82, -Math.PI * 0.18, 6, colCream, colCantera);
  buildCommercialArc("South_Cafe_Facade_Arc", Math.PI * 0.18, Math.PI * 0.82, 6, colOchre, colCream);
  buildCommercialArc("East_Terracotta_Shop_Arc", -Math.PI * 0.14, Math.PI * 0.14, 3, colTerra, colOchre);

  // -------------------------------------------------------------------------
  // 5. West_Art_Easel_Promenade (Famous Jardín del Arte Sunday painters row!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("West_Art_Easel_Promenade");
    const mbStucco = grp.addPrimitive(matStucco, "west_art_pavilions");
    const mbWood = grp.addPrimitive(matStone, "painters_easels_and_canvases");
    const mbIron = grp.addPrimitive(matIron, "wrought_iron_benches");

    // West gallery arc + 24 wooden Sunday-painter art easels displaying colorful framed paintings around the entire ring!
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * 0.86 + (Math.PI * 0.28 * (i + 0.5)) / 3;
      const bx = 37.2 * Math.cos(a), bz = 37.2 * Math.sin(a);
      const yaw = -a + Math.PI * 0.5;
      mbStucco.addBox(bx, 4.6, bz, 6.2, 8.6, 5.4, i === 1 ? colTerra : colCream, { yaw, groundY: 0.34 });
    }
    const artCols = [colTerra, colAmber, colGreen, colOchre, colCream];
    for (let e = 0; e < 24; e++) {
      const a = (TAU * e) / 24 + 0.08;
      const ex = 32.8 * Math.cos(a), ez = 32.8 * Math.sin(a);
      const yaw = -a + Math.PI * 0.5;
      // Tripod wooden artist easel legs + framed canvas painting!
      mbWood.addTube([[ex - 0.35 * Math.sin(a), 0.34, ez + 0.35 * Math.cos(a)], [ex, 1.95, ez]], 0.024, 5, colOchre, { groundY: 0.34 });
      mbWood.addTube([[ex + 0.35 * Math.sin(a), 0.34, ez - 0.35 * Math.cos(a)], [ex, 1.95, ez]], 0.024, 5, colOchre, { groundY: 0.34 });
      mbWood.addTube([[ex + 0.45 * Math.cos(a), 0.34, ez + 0.45 * Math.sin(a)], [ex, 1.95, ez]], 0.022, 5, colOchre, { groundY: 0.34 });
      mbIron.addBox(ex - 0.06 * Math.cos(a), 1.38, ez - 0.06 * Math.sin(a), 0.88, 0.72, 0.05, colDark, { yaw, groundY: 1.0 });
      mbStucco.addBox(ex - 0.09 * Math.cos(a), 1.38, ez - 0.09 * Math.sin(a), 0.76, 0.60, 0.04, artCols[e % artCols.length], { yaw, groundY: 1.0 });
    }
    // 16 Wrought-iron promenade benches encircling the art ring
    for (let b = 0; b < 16; b++) {
      const a = (TAU * b) / 16 + 0.20;
      const bx = 31.6 * Math.cos(a), bz = 31.6 * Math.sin(a);
      mbIron.addBox(bx, 0.78, bz, 0.54, 0.08, 2.0, colOchre, { yaw: -a, groundY: 0.34 });
      mbIron.addBox(bx + 0.24 * Math.cos(a), 1.10, bz + 0.24 * Math.sin(a), 0.07, 0.54, 2.0, colDark, { yaw: -a, groundY: 0.34 });
    }

    childNodes.push(scene.addNode({ name: "West_Art_Easel_Promenade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Striped_Storefront_Awnings (Colorful striped bakery & café awnings!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Striped_Storefront_Awnings");
    const mbAwning = grp.addPrimitive(matAwning, "striped_shop_awnings");
    const mbIron = grp.addPrimitive(matIron, "awning_frames_and_cafe_tables");

    for (let k = 0; k < 18; k++) {
      const a = (TAU * k) / 18;
      const yaw = -a + Math.PI * 0.5;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const ax = 33.8 * Math.cos(a), az = 33.8 * Math.sin(a);
      const toW = (lx, ly, lz) => [ax + lx * c + lz * s, ly, az - lx * s + lz * c];
      const baseCol = k % 3 === 0 ? colTerra : k % 3 === 1 ? colGreen : colOchre;
      // 6 Alternating stripes per storefront awning
      for (let st = 0; st < 6; st++) {
        const x0 = -2.4 + (4.8 * st) / 6, x1 = -2.4 + (4.8 * (st + 1)) / 6;
        const col = st % 2 === 0 ? baseCol : colCream;
        mbAwning.addFlatQuad(toW(x0, 3.85, -0.9), toW(x1, 3.85, -0.9), toW(x1, 3.15, 0.9), toW(x0, 3.15, 0.9), col, { groundY: 2.5 });
      }
      // Outdoor ice-cream parlor bistro table tucked beneath awning
      const [tx, ty, tz] = toW(0, 0.34, 0.35);
      mbIron.addCylinder(tx, ty, tz, 0.20, 0.05, 0.74, 8, colDark, { groundY: ty });
      mbAwning.addCylinder(tx, ty + 0.74, tz, 0.45, 0.45, 0.04, 12, colCream, { groundY: ty });
    }

    childNodes.push(scene.addNode({ name: "Striped_Storefront_Awnings", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Tabachin_Perimeter_Ring (24 Blooming orange tabachines & green laurels!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tabachin_Perimeter_Ring");
    const mbTrees = grp.addPrimitive(matFoliage, "tabachin_ring_trees");

    // 28 Sculpted mature tabachín & laurel trees ringing the Chapalita sidewalk circle (r = 31.8 m!)
    for (let k = 0; k < 28; k++) {
      const a = (TAU * k) / 28;
      const tx = 31.8 * Math.cos(a), tz = 31.8 * Math.sin(a);
      mbTrees.addTreeCluster(tx, 0.34, tz, 1, 0.0, 9.8 + (k % 3) * 1.1, colDark, k % 2 === 0 ? colTerra : colGreen, {
        seed: 1700 + k * 23,
        planter: true,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }

    childNodes.push(scene.addNode({ name: "Tabachin_Perimeter_Ring", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Promenade_Lamps (24 Colonial Chapalita garden globe lamps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Promenade_Lamps");
    const mbIron = grp.addPrimitive(matIron, "chapalita_ring_lamp_posts");
    const mbGlow = grp.addPrimitive(matGlow, "chapalita_warm_amber_globes");

    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24 + Math.PI / 24;
      const lx = 31.2 * Math.cos(a), lz = 31.2 * Math.sin(a);
      mbIron.addLathe(lx, 0.34, lz, [[0.20, 0.0], [0.20, 0.18], [0.12, 0.95], [0.065, 4.15], [0.16, 4.35]], 10, colDark, { groundY: 0.34 });
      mbGlow.addSphere(lx, 4.82, lz, 0.22, 0.26, 0.22, 8, 10, colAmber, { groundY: 4.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Warm_Promenade_Lamps", mesh: grp.index }));
  }

  scene.addNode({
    name: "ChapalitaRing_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "C17",
      location: "Glorieta Chapalita Jardín del Arte, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "C17",
    title: "Glorieta Chapalita Anillo Comercial y Galerías de Arte",
    category: "corridor",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "C17_glorieta_chapalita_ring_corridor.glb",
    builderScript: "build_C17.mjs",
    lat: 20.6656,
    lon: -103.3996,
    catedralOffsetM: [-5416.6, 0.0, 1231.2],
    yawDeg: 0.0,
    dimensionsM: { widthX: 82.0, heightY: 15.0, depthZ: 82.0 },
    uiAccentHex: "#FFB74D",
    parts: [
      "ChapalitaRing_Root",
      "Circular_Apron_And_Roadway",
      "North_Gallery_Facade_Arc",
      "South_Cafe_Facade_Arc",
      "East_Terracotta_Shop_Arc",
      "West_Art_Easel_Promenade",
      "Striped_Storefront_Awnings",
      "Tabachin_Perimeter_Ring",
      "Warm_Promenade_Lamps",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C17_glorieta_chapalita_ring_corridor.glb:", JSON.stringify(stats));
}

buildChapalitaRing();
