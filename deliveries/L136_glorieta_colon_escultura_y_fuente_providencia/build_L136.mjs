#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L136 — Glorieta Colón Escultura y Fuente Providencia
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L136_glorieta_colon_escultura_y_fuente_providencia.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildGlorietaColonProvidencia() {
  const scene = new GltfSceneBuilder("L136_Glorieta_Colon_Escultura_Fuente_Providencia");

  const matStone = scene.addMaterial("Cantera_Glorieta_Colon_L136", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.76 });
  const matBronze = scene.addMaterial("Escultura_Bronce_Colon_L136", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.24 });
  const matWater = scene.addMaterial("Fuente_Colon_Agua_L136", { baseColorFactor: [0.46, 0.70, 0.62, 1], metallicFactor: 0.16, roughnessFactor: 0.08 });
  const matBot = scene.addMaterial("Jacarandas_Providencia_L136", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Reflectores_Fuente_Ambar_L136", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colIvory = hexToLinear("#EAE1D2");
  const colSand = hexToLinear("#C8B398");
  const colCedar = hexToLinear("#8A5A3B");
  const colDark = hexToLinear("#46423D");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colGold = hexToLinear("#D8914E");
  const colJacaranda = hexToLinear("#8B5E99");
  const colPrimavera = hexToLinear("#E8B430");

  const childNodes = [];
  // Iconic Av. Américas & López Mateos Providencia Glorieta Colón Monumental Fountain & Bronze Sculpture: 42 x 18 x 42 m!

  // 1. Plaza_Plinth_And_Steps (Circular 42m roundabout curb + tiered concentric fountain basins + water mirrors!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbSt = grp.addPrimitive(matStone, "colon_fountain_basins");
    const mbWater = grp.addPrimitive(matWater, "colon_fountain_water");

    mbSt.addCylinder(0, 0.0, 0, 20.8, 20.6, 0.18, 56, colIvory, { groundY: 0.0 });
    mbSt.addRing(0, 0.18, 0, 12.6, 13.6, 0.68, 56, colSand, { groundY: 0.18 });
    mbWater.addCylinder(0, 0.72, 0, 12.58, 12.58, 0.08, 48, colJade, { groundY: 0.2 });
    mbSt.addRing(0, 0.76, 0, 7.2, 8.0, 0.72, 44, colIvory, { groundY: 0.7 });
    mbWater.addCylinder(0, 1.38, 0, 7.18, 7.18, 0.08, 44, colJade, { groundY: 0.7 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Stepped octagonal stone monument plinth & fluted Classical pedestal rising to Y = 12.2 m!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mbSt = grp.addPrimitive(matStone, "colon_pedestal_column");
    for (let s = 0; s < 4; s++) mbSt.addCylinder(0, 1.42 + s * 0.44, 0, 5.4 - s * 0.45, 5.2 - s * 0.45, 0.44, 8, colIvory, { phase: Math.PI / 8, groundY: 1.4 });
    mbSt.addCylinder(0, 3.18, 0, 2.8, 2.5, 4.4, 8, colSand, { phase: Math.PI / 8, groundY: 3.1 });
    mbSt.addCylinder(0, 7.58, 0, 1.85, 1.55, 4.4, 36, colIvory, { flutes: 18, fluteDepth: 0.07, groundY: 7.5 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Sculpted Bronze Maritime Globe, Caravel Prows & Heroic Statue crowning the 17.8m Monument!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbBronze = grp.addPrimitive(matBronze, "colon_bronze_sculpture_and_prows");
    // 4 Sculpted bronze nautical caravel ship prows projecting radially from the mid-pedestal!
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4;
      mbBronze.addTube([[2.4 * Math.cos(a), 5.6, 2.4 * Math.sin(a)], [4.6 * Math.cos(a), 6.2, 4.6 * Math.sin(a)]], 0.36, 16, colGold, { groundY: 5.0 });
    }
    // Sculpted bronze armillary globe + heroic standing figure rising from Y = 12.6 -> 17.8 m!
    mbBronze.addSphere(0, 13.4, 0, 1.15, 1.15, 1.15, 22, 30, colCedar, { groundY: 12.2 });
    mbBronze.addRing(0, 13.4, 0, 1.25, 1.42, 0.14, 32, colGold, { groundY: 12.2 });
    mbBronze.addLathe(0, 14.4, 0, [[0.65, 0.0], [0.58, 0.95], [0.46, 2.1], [0.34, 2.75], [0.36, 3.15], [0.0, 3.45]], 24, colGold, { groundY: 14.4 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Inscribed bronze commemorative maritime plaques on octagonal pedestal!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbBronze = grp.addPrimitive(matBronze, "colon_bronze_plaques");
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbBronze.addBox(2.68 * Math.cos(a), 5.2, 2.68 * Math.sin(a), 0.16, 2.0, 1.25, colCedar, { yaw: -a, groundY: 4.0 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Carved capital collar & ornamental fountain water-spouts!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "colon_capital_and_spouts");
    mb.addLathe(0, 11.8, 0, [[1.55, 0.0], [2.15, 0.45], [2.25, 0.80], [1.75, 0.95]], 32, colIvory, { groundY: 11.8 });
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      mb.addTube([[7.6 * Math.cos(a), 1.38, 7.6 * Math.sin(a)], [9.8 * Math.cos(a), 2.15, 9.8 * Math.sin(a)], [11.2 * Math.cos(a), 0.78, 11.2 * Math.sin(a)]], 0.075, 10, colIvory, { groundY: 0.7 }); // Sculpted fountain water jet arcs!
    }
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Golden bronze laurel wreath collar & crown highlight!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbBronze = grp.addPrimitive(matBronze, "colon_laurel_collar");
    const mbGlow = grp.addPrimitive(matGlow, "colon_apex_glow");
    mbBronze.addRing(0, 7.6, 0, 1.80, 2.05, 0.28, 32, colGold, { groundY: 7.5 });
    mbGlow.addRing(0, 12.1, 0, 2.12, 2.26, 0.14, 32, colAmber, { groundY: 12.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush Providencia Jacaranda & Primavera Roundabout Ring + Fountain Amber Uplights!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "colon_providencia_trees");
    const mbSt = grp.addPrimitive(matStone, "colon_stone_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "colon_fountain_uplights");

    for (let k = 0; k < 10; k++) {
      const a = (TAU * k) / 10;
      const tx = 16.8 * Math.cos(a), tz = 16.8 * Math.sin(a);
      const col = k % 3 === 0 ? colJacaranda : k % 3 === 1 ? colPrimavera : colJade;
      mbBot.addTreeCluster(tx, 0.18, tz, 3, 1.2, 8.8, colDark, col, { seed: 13601 + k * 29, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24;
      mbSt.addLathe(19.6 * Math.cos(a), 0.18, 19.6 * Math.sin(a), [[0.14, 0.0], [0.11, 0.85], [0.0, 0.96]], 14, colIvory, { groundY: 0.18 });
      if (k % 2 === 0) mbGlow.addCylinder(10.8 * Math.cos(a), 0.72, 10.8 * Math.sin(a), 0.22, 0.18, 0.28, 12, colAmber, { groundY: 0.7, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L136_Root", children: childNodes, isRoot: true, extras: { shardId: "L136", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L136", title: "Glorieta Colon Escultura y Fuente Providencia", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L136_glorieta_colon_escultura_y_fuente_providencia.glb", builderScript: "build_L136.mjs",
    lat: 20.6946, lon: -103.3746, catedralOffsetM: [-2817.5, 0.0, -1979.6], yawDeg: 0.0,
    dimensionsM: { widthX: 42.0, heightY: 18.0, depthZ: 42.0 }, uiAccentHex: "#FFB74D",
    parts: ["L136_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L136_glorieta_colon_escultura_y_fuente_providencia.glb:", JSON.stringify(stats));
}

buildGlorietaColonProvidencia();
