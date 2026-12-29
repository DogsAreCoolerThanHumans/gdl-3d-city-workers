#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L62 — Parque Eça de Queirós y Esquina Jardines Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L62_parque_eca_de_queiros_jardines_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildParqueEcaDeQueiros() {
  const scene = new GltfSceneBuilder("L62_Parque_Eca_De_Queiros");

  const matConc = scene.addMaterial("Banquetas_Eca_Queiros", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStone = scene.addMaterial("Kiosko_Cantera_Eca", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matIron = scene.addMaterial("Herreria_Bancas_Eca", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.76, roughnessFactor: 0.38 });
  const matWater = scene.addMaterial("Agua_Fuente_Eca", { baseColorFactor: [0.54, 0.78, 0.68, 1], metallicFactor: 0.16, roughnessFactor: 0.10 });
  const matBot = scene.addMaterial("Ficus_Jacarandas_Eca", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Parque_Eca", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.60, 0.16] });

  const colCream = hexToLinear("#E5D9C6");
  const colSand = hexToLinear("#C8A884");
  const colTerra = hexToLinear("#B56540");
  const colWhite = hexToLinear("#F0EDE6");
  const colDark = hexToLinear("#413E3B");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colJacaranda = hexToLinear("#8B5E99");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 68 x 58 m (-34..+34 X, -29..+29 Z), heightY ~11.8 m

  // 1. Perimeter_Banquetas_016m_Curbs
  {
    const grp = scene.createMeshGroup("Perimeter_Banquetas_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "eca_perimeter_banquetas");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 58.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 66.2, 0.16, 56.2, colCream, { groundY: 0.0 });
    for (const sz of [-28.2, 28.2]) mb.addBox(0, 0.085, sz, 66.6, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-33.2, 33.2]) mb.addBox(sx, 0.085, 0, 0.28, 0.17, 56.6, colWhite, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Perimeter_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // 2. Four_Wheelchair_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Four_Wheelchair_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "eca_ada_ramps");
    const mbTact = grp.addPrimitive(matGlow, "eca_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 32.0, cz = sz * 27.0, yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colAmber, { yaw, groundY: 0.16, aoStrength: 0.08 });
        for (let i = 0; i < 6; i++) mbTact.addCylinder(cx - sx * 0.35 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.35, 0.030, 0.024, 0.015, 8, colTerra, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Four_Wheelchair_Corner_Ramps", mesh: grp.index }));
  }

  // 3. Radiating_Paver_Walkways (4 Raised green lawn quadrants + 8 radiating stone paths!)
  {
    const grp = scene.createMeshGroup("Radiating_Paver_Walkways");
    const mbStone = grp.addPrimitive(matStone, "eca_radiating_walkways");
    const mbLawn = grp.addPrimitive(matBot, "eca_park_lawns");

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbLawn.addBox(sx * 16.0, 0.20, sz * 13.5, 24.0, 0.10, 20.0, colJade, { groundY: 0.16 });
        mbStone.addBox(sx * 16.0, 0.22, sz * 13.5, 24.4, 0.12, 0.28, colWhite, { groundY: 0.16 });
      }
    }
    // Cross & diagonal radiating terracotta-bordered paver walkways meeting central kiosk plaza
    mbStone.addBox(0, 0.18, 0, 62.0, 0.06, 4.6, colSand, { groundY: 0.16 });
    mbStone.addBox(0, 0.18, 0, 4.6, 0.06, 52.0, colSand, { groundY: 0.16 });
    mbStone.addBox(0, 0.18, 0, 64.0, 0.05, 3.2, colCream, { yaw: 0.68, groundY: 0.16 });
    mbStone.addBox(0, 0.18, 0, 64.0, 0.05, 3.2, colCream, { yaw: -0.68, groundY: 0.16 });
    mbStone.addRing(0, 0.18, 0, 9.6, 12.2, 0.05, 48, colTerra, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Radiating_Paver_Walkways", mesh: grp.index }));
  }

  // 4. Central_Stone_Kiosk_Fountain (Circular stone seating kiosk + water fountain!)
  {
    const grp = scene.createMeshGroup("Central_Stone_Kiosk_Fountain");
    const mbStone = grp.addPrimitive(matStone, "central_kiosk_and_fountain");
    const mbIron = grp.addPrimitive(matIron, "kiosk_dome_and_railing");
    const mbWater = grp.addPrimitive(matWater, "kiosk_fountain_water");

    mbStone.addLathe(0, 0.16, 0, [[8.6, 0.0], [8.6, 0.35], [7.8, 0.40], [7.8, 0.85], [0.0, 0.85]], 32, colWhite, { groundY: 0.16 });
    // 10 Fluted classical stone columns supporting an open wrought-iron cupola pavilion (height 9.6 m!)
    for (let k = 0; k < 10; k++) {
      const a = (TAU * k) / 10;
      const cx = 6.6 * Math.cos(a), cz = 6.6 * Math.sin(a);
      mbStone.addCylinder(cx, 1.0, cz, 0.28, 0.24, 4.2, 16, colCream, { flutes: 8, fluteDepth: 0.07, rings: 2, groundY: 1.0 });
      const pts = [];
      for (let s = 0; s <= 8; s++) {
        const th = (Math.PI * 0.46 * s) / 8;
        pts.push([6.6 * Math.cos(th) * Math.cos(a), 5.4 + 3.8 * Math.sin(th), 6.6 * Math.cos(th) * Math.sin(a)]);
      }
      mbIron.addTube(pts, 0.11, 8, colDark, { groundY: 5.0 });
    }
    mbStone.addRing(0, 5.15, 0, 6.2, 7.1, 0.45, 32, colTerra, { groundY: 5.0 });
    // Central tiered stone water fountain nestled inside the kiosk court
    mbStone.addLathe(0, 1.0, 0, [[2.6, 0.0], [2.6, 0.65], [2.2, 0.65], [2.2, 0.25], [0.65, 0.25], [0.45, 1.45], [1.25, 1.65], [0.0, 1.85]], 24, colWhite, { groundY: 1.0 });
    mbWater.addCylinder(0, 1.56, 0, 2.2, 2.2, 0.05, 24, colJade, { capBottom: false, groundY: 1.0 });
    childNodes.push(scene.addNode({ name: "Central_Stone_Kiosk_Fountain", mesh: grp.index }));
  }

  // 5. OffAsphalt_Ficus_Jacaranda_Canopy (24 Lush neighborhood park trees!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_Ficus_Jacaranda_Canopy");
    const mbBot = grp.addPrimitive(matBot, "eca_ficus_jacaranda_trees");
    for (const [gx, gz, col, sd] of [
      [-22, -18, colJacaranda, 6201], [-12, -18, colJade, 6202], [-22, -8, colJadeLight, 6203],
      [22, -18, colJade, 6204], [12, -18, colJacaranda, 6205], [22, -8, colJadeLight, 6206],
      [-22, 18, colJadeLight, 6207], [-12, 18, colJacaranda, 6208], [-22, 8, colJade, 6209],
      [22, 18, colJacaranda, 6210], [12, 18, colJade, 6211], [22, 8, colJadeLight, 6212],
    ]) {
      mbBot.addTreeCluster(gx, 0.24, gz, 2, 2.4, 9.8, colDark, col, { seed: sd, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Ficus_Jacaranda_Canopy", mesh: grp.index }));
  }

  // 6. WroughtIron_Benches_And_Lanterns (16 Park benches + 20 colonial globe lanterns!)
  {
    const grp = scene.createMeshGroup("WroughtIron_Benches_And_Lanterns");
    const mbIron = grp.addPrimitive(matIron, "eca_benches_and_lanterns");
    const mbGlow = grp.addPrimitive(matGlow, "eca_warm_lantern_globes");
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16 + 0.1;
      const bx = 11.4 * Math.cos(a), bz = 11.4 * Math.sin(a);
      mbIron.addBox(bx, 0.62, bz, 0.56, 0.08, 2.1, colTerra, { yaw: -a, groundY: 0.16 });
      mbIron.addBox(bx + 0.26 * Math.cos(a), 0.96, bz + 0.26 * Math.sin(a), 0.07, 0.54, 2.1, colDark, { yaw: -a, groundY: 0.16 });
    }
    for (let k = 0; k < 20; k++) {
      const a = (TAU * k) / 20;
      const r = k % 2 === 0 ? 14.5 : 26.5;
      const lx = r * Math.cos(a), lz = r * Math.sin(a) * 0.85;
      mbIron.addLathe(lx, 0.16, lz, [[0.18, 0.0], [0.18, 0.18], [0.11, 0.95], [0.065, 3.85], [0.16, 4.05]], 12, colDark, { groundY: 0.16 });
      mbGlow.addSphere(lx, 4.48, lz, 0.22, 0.26, 0.22, 8, 12, colAmber, { groundY: 3.8, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "WroughtIron_Benches_And_Lanterns", mesh: grp.index }));
  }

  scene.addNode({ name: "ParqueEcaQueiros_Root", children: childNodes, isRoot: true, extras: { shardId: "L62", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L62", title: "Parque Eca de Queiros y Esquina Jardines Vallarta", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L62_parque_eca_de_queiros_jardines_vallarta.glb", builderScript: "build_L62.mjs",
    lat: 20.67625, lon: -103.42325, catedralOffsetM: [-7875.3, 0.0, 52.0], yawDeg: 14.5,
    dimensionsM: { widthX: 68.0, heightY: 12.0, depthZ: 58.0 }, uiAccentHex: "#2D6A4F",
    parts: ["ParqueEcaQueiros_Root", "Perimeter_Banquetas_016m_Curbs", "Four_Wheelchair_Corner_Ramps", "Radiating_Paver_Walkways", "Central_Stone_Kiosk_Fountain", "OffAsphalt_Ficus_Jacaranda_Canopy", "WroughtIron_Benches_And_Lanterns"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L62_parque_eca_de_queiros_jardines_vallarta.glb:", JSON.stringify(stats));
}

buildParqueEcaDeQueiros();
