#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C24 — Av. La Paz Corredor Cultural, Casonas y Cafés
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C24_av_la_paz_cultural_row.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAvLaPazCorridor() {
  const scene = new GltfSceneBuilder("C24_Av_La_Paz_Cultural_Row");

  const matRoad = scene.addMaterial("Asfalto_Y_Ciclovia_LaPaz", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.86,
  });
  const matStone = scene.addMaterial("Cantera_Casonas_LaPaz", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matStucco = scene.addMaterial("Estuco_Cafes_LaPaz", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.86,
  });
  const matIron = scene.addMaterial("Herreria_Balcones_LaPaz", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.36,
  });
  const matFoliage = scene.addMaterial("Tabachines_Ficus_LaPaz", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matGlow = scene.addMaterial("Faroles_Laton_LaPaz", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colTerra = hexToLinear("#E06D3E");
  const colCantera = hexToLinear("#DFC5A2");
  const colGold = hexToLinear("#D8914E");
  const colGreen = hexToLinear("#3D6E39");
  const colDark = hexToLinear("#383430");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE5D4");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: widthX = 36 m (-18..+18), heightY = 16.5 m, depthZ = 175 m (-87.5..+87.5)

  // -------------------------------------------------------------------------
  // 1. Boulevard_And_Ciclovia_Deck (36 x 174 m grounded strictly at Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Boulevard_And_Ciclovia_Deck");
    const mbRoad = grp.addPrimitive(matRoad, "lapaz_roadway_and_ciclovia");
    const mbWalk = grp.addPrimitive(matStone, "checkered_cafe_sidewalks");

    mbRoad.addBox(0, 0.08, 0, 36.0, 0.16, 174.0, colDark, { groundY: 0.0, aoStrength: 0.24 });
    // Protected two-way jade-green Av. La Paz bike lane along West roadway shoulder (X = -7.2..-4.6 m)
    mbRoad.addBox(-5.9, 0.175, 0, 2.6, 0.03, 174.0, colJade, { groundY: 0.16 });
    mbRoad.addBox(-4.5, 0.21, 0, 0.30, 0.10, 170.0, colGold, { groundY: 0.16 });
    // Broad raised checkered pedestrian sidewalks flanking both sides (±7.5..±18.0 m)
    for (const sx of [-1, 1]) {
      mbWalk.addBox(sx * 12.6, 0.20, 0, 10.6, 0.24, 174.0, colCantera, { groundY: 0.0 });
      for (let z = -82; z <= 82; z += 4.2) {
        mbWalk.addBox(sx * 9.2, 0.33, z, 1.5, 0.03, 1.5, (Math.round(z) % 2 === 0) ? colIvory : colDark, { groundY: 0.32 });
      }
    }

    childNodes.push(scene.addNode({ name: "Boulevard_And_Ciclovia_Deck", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. North_Restored_Casona_Row (Restored early-20th-century casonas on -X!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("North_Restored_Casona_Row");
    const mbStucco = grp.addPrimitive(matStucco, "west_restored_casonas");
    const mbStone = grp.addPrimitive(matStone, "casona_arcades_cornices");
    const mbGlow = grp.addPrimitive(matGlow, "casona_warm_windows");

    const casonas = [
      { z: -66, len: 28, h: 11.2, col: colCantera },
      { z: -32, len: 30, h: 13.4, col: colTerra },
      { z: 4, len: 32, h: 10.6, col: colIvory },
      { z: 38, len: 28, h: 14.2, col: colGold },
      { z: 70, len: 26, h: 11.8, col: colCantera },
    ];
    for (const cs of casonas) {
      mbStucco.addBox(-14.6, 0.32 + cs.h * 0.5, cs.z, 6.4, cs.h, cs.len, cs.col, { groundY: 0.32 });
      mbStone.addArcadeRow(-11.4, 0.32, cs.z, Math.floor(cs.len / 4.8), 4.6, 4.8, 1.1, 0.62, colIvory, {
        yaw: Math.PI * 0.5,
        segs: 12,
        groundY: 0.32,
      });
      mbStone.addCorniceProfile(-14.6, 0.32 + cs.h - 0.3, cs.z, 0, 0.62, null, colIvory, {
        wrapRect: [6.8, cs.len + 0.4],
        height: 0.68,
        groundY: cs.h,
      });
      mbStone.addPitchedTileRoof(-14.6, 0.32 + cs.h + 0.2, cs.z, 6.6, 1.65, cs.len - 0.6, colTerra, {
        maxCourses: 18,
        groundY: cs.h,
      });
      for (let w = -2; w <= 2; w++) {
        mbGlow.addBox(-11.32, 7.6, cs.z + w * 4.4, 0.14, 2.35, 1.55, shadeColor(colAmber, 0.68), { groundY: 5.5, aoStrength: 0.08 });
      }
    }

    childNodes.push(scene.addNode({ name: "North_Restored_Casona_Row", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. South_Coffee_Terrace_Row (Vibrant specialty café & bistro row on +X!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("South_Coffee_Terrace_Row");
    const mbStucco = grp.addPrimitive(matStucco, "east_cafe_row_facades");
    const mbStone = grp.addPrimitive(matStone, "east_cafe_cornices_doors");
    const mbGlow = grp.addPrimitive(matGlow, "cafe_warm_interiors");

    const cafes = [
      { z: -68, len: 26, h: 10.8, col: colIvory },
      { z: -36, len: 30, h: 12.6, col: colGold },
      { z: 0, len: 32, h: 11.4, col: colTerra },
      { z: 36, len: 30, h: 13.8, col: colCantera },
      { z: 70, len: 26, h: 10.6, col: colIvory },
    ];
    for (const cf of cafes) {
      mbStucco.addBox(14.6, 0.32 + cf.h * 0.5, cf.z, 6.4, cf.h, cf.len, cf.col, { groundY: 0.32 });
      mbStone.addArcadeRow(11.4, 0.32, cf.z, Math.floor(cf.len / 4.8), 4.6, 4.6, 1.05, 0.58, colIvory, {
        yaw: -Math.PI * 0.5,
        segs: 12,
        groundY: 0.32,
      });
      mbStone.addCorniceProfile(14.6, 0.32 + cf.h - 0.3, cf.z, 0, 0.58, null, colIvory, {
        wrapRect: [6.8, cf.len + 0.4],
        height: 0.64,
        groundY: cf.h,
      });
      for (let w = -2; w <= 2; w++) {
        mbGlow.addBox(11.32, 2.4, cf.z + w * 4.4, 0.14, 3.2, 2.4, shadeColor(colAmber, 0.65), { groundY: 0.5, aoStrength: 0.08 });
        mbGlow.addBox(11.32, 7.6, cf.z + w * 4.4, 0.14, 2.25, 1.55, shadeColor(colAmber, 0.65), { groundY: 5.5, aoStrength: 0.08 });
      }
    }

    childNodes.push(scene.addNode({ name: "South_Coffee_Terrace_Row", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Shaded_Patio_Pergolas (Outdoor Av. La Paz specialty café pergolas & tables!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Shaded_Patio_Pergolas");
    const mbIron = grp.addPrimitive(matIron, "cafe_pergola_frames_chairs");
    const mbWood = grp.addPrimitive(matStucco, "cafe_pergola_slats_tables");

    for (const pz of [-68, -36, 0, 36, 70]) {
      // Shaded timber-and-steel outdoor coffee terrace pergola along East sidewalk (X = +8.2..+11.2 m)
      for (const [cx, cz] of [[8.4, pz - 7.5], [11.0, pz - 7.5], [8.4, pz + 7.5], [11.0, pz + 7.5]]) {
        mbIron.addCylinder(cx, 0.32, cz, 0.075, 0.075, 3.25, 8, colDark, { groundY: 0.32 });
      }
      for (let s = 0; s < 12; s++) {
        mbWood.addBox(9.7, 3.62, pz - 7.2 + s * 1.32, 3.0, 0.12, 0.16, colGold, { groundY: 3.2 });
      }
      // 4 Bistro coffee tables & 8 chairs under each café pergola (20 café sets total!)
      for (let t = 0; t < 4; t++) {
        const tz = pz - 5.2 + t * 3.45;
        mbIron.addCylinder(9.7, 0.32, tz, 0.22, 0.05, 0.74, 8, colDark, { groundY: 0.32 });
        mbWood.addCylinder(9.7, 1.06, tz, 0.48, 0.48, 0.05, 12, colIvory, { groundY: 0.32 });
        for (const dz of [-0.72, 0.72]) {
          mbWood.addBox(9.7, 0.76, tz + dz, 0.44, 0.06, 0.44, colTerra, { groundY: 0.32 });
          mbIron.addBox(9.7, 1.02, tz + dz * 1.25, 0.44, 0.48, 0.05, colDark, { groundY: 0.32 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Shaded_Patio_Pergolas", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Wrought_Iron_Balconies (Cantilevered colonial & Art-Deco Juliet balconies!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Balconies");
    const mbStone = grp.addPrimitive(matStone, "balcony_stone_corbel_slabs");
    const mbIron = grp.addPrimitive(matIron, "wrought_iron_balcony_pickets");

    for (const sx of [-1, 1]) {
      const bx = sx * 10.95;
      for (let z = -74; z <= 74; z += 14.8) {
        mbStone.addBox(bx, 6.15, z, 1.15, 0.24, 4.6, colIvory, { groundY: 5.5 });
        mbIron.addTube([[bx - sx * 0.48, 7.25, z - 2.25], [bx - sx * 0.48, 7.25, z + 2.25]], 0.04, 6, colDark, { groundY: 6.0 });
        for (let p = 0; p <= 10; p++) {
          mbIron.addCylinder(bx - sx * 0.48, 6.26, z - 2.2 + p * 0.44, 0.018, 0.018, 1.0, 5, colDark, { groundY: 6.2 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Wrought_Iron_Balconies", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Tabachin_And_Ficus_Allee (Soaring blooming tabachín & ficus boulevard!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tabachin_And_Ficus_Allee");
    const mbTrees = grp.addPrimitive(matFoliage, "lapaz_tabachin_ficus_allee");

    for (let i = 0; i < 11; i++) {
      const tz = -78.0 + i * 15.6;
      mbTrees.addTreeCluster(-8.2, 0.32, tz, 1, 0.0, 10.6 + (i % 3) * 1.1, colDark, i % 2 === 0 ? colTerra : colGreen, {
        seed: 2400 + i * 29,
        planter: true,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
      });
      mbTrees.addTreeCluster(7.8, 0.32, tz + 6.0, 1, 0.0, 10.4 + ((i + 1) % 3) * 1.1, colDark, i % 2 === 1 ? colTerra : colGreen, {
        seed: 2500 + i * 31,
        planter: true,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
      });
    }

    childNodes.push(scene.addNode({ name: "Tabachin_And_Ficus_Allee", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. MiBici_And_Planter_Islands (MiBici dock cluster + ciclovía planters!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("MiBici_And_Planter_Islands");
    const mbIron = grp.addPrimitive(matIron, "mibici_docks_and_planter_curbs");
    const mbAccent = grp.addPrimitive(matStucco, "mibici_orange_bikes_kiosk");

    // 6-bike MiBici station docked along West Av. La Paz ciclovía at Z = -10..+2 m
    mbIron.addBox(-8.2, 0.36, -4.0, 0.65, 0.08, 9.2, colDark, { groundY: 0.32 });
    mbAccent.addBox(-8.2, 1.32, -8.2, 0.45, 1.85, 0.55, colTerra, { groundY: 0.32 });
    for (let i = 0; i < 6; i++) {
      const dz = -6.8 + i * 1.35;
      mbIron.addBox(-8.2, 0.72, dz, 0.22, 0.68, 0.16, colDark, { groundY: 0.36 });
      // Stylized docked orange MiBici bike wheels & frame
      for (const wx of [-7.85, -6.95]) {
        const pts = [];
        for (let s = 0; s <= 14; s++) {
          const a = (TAU * s) / 14;
          pts.push([wx + 0.28 * Math.cos(a), 0.64 + 0.28 * Math.sin(a), dz]);
        }
        mbIron.addTube(pts, 0.024, 6, colDark, { groundY: 0.32 });
      }
      mbAccent.addTube([[-7.85, 0.64, dz], [-7.40, 0.85, dz], [-6.95, 0.64, dz]], 0.022, 6, colTerra, { groundY: 0.32 });
    }

    childNodes.push(scene.addNode({ name: "MiBici_And_Planter_Islands", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Brass_Street_Lamps (18 Brushed-brass double-arm Av. La Paz lamps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Brass_Street_Lamps");
    const mbIron = grp.addPrimitive(matIron, "warm_brass_lamp_posts");
    const mbGlow = grp.addPrimitive(matGlow, "warm_amber_lantern_heads");

    for (const sx of [-1, 1]) {
      const lx = sx * 7.65;
      for (let z = -80; z <= 80; z += 20) {
        mbIron.addLathe(lx, 0.32, z, [[0.22, 0.0], [0.22, 0.20], [0.14, 1.05], [0.075, 4.45], [0.18, 4.65]], 10, colGold, { groundY: 0.32 });
        mbGlow.addSphere(lx, 5.15, z, 0.24, 0.28, 0.24, 8, 10, colAmber, { groundY: 4.5, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Warm_Brass_Street_Lamps", mesh: grp.index }));
  }

  scene.addNode({
    name: "AvLaPaz_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "C24",
      corridor: "Av. La Paz Cultural & Café Boulevard, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "C24",
    title: "Av. La Paz Corredor Cultural, Casonas y Cafés",
    category: "corridor",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "C24_av_la_paz_cultural_row.glb",
    builderScript: "build_C24.mjs",
    lat: 20.67285,
    lon: -103.3624,
    catedralOffsetM: [-1549.1, 0.0, 428.5],
    yawDeg: 90.0,
    dimensionsM: { widthX: 36.0, heightY: 16.5, depthZ: 175.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "AvLaPaz_Root",
      "Boulevard_And_Ciclovia_Deck",
      "North_Restored_Casona_Row",
      "South_Coffee_Terrace_Row",
      "Shaded_Patio_Pergolas",
      "Wrought_Iron_Balconies",
      "Tabachin_And_Ficus_Allee",
      "MiBici_And_Planter_Islands",
      "Warm_Brass_Street_Lamps",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C24_av_la_paz_cultural_row.glb:", JSON.stringify(stats));
}

buildAvLaPazCorridor();
