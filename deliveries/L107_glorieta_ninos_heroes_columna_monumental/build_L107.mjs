#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L107 — Glorieta Niños Héroes Columna Monumental
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L107_glorieta_ninos_heroes_columna_monumental.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildGlorietaNinosHeroes() {
  const scene = new GltfSceneBuilder("L107_Glorieta_Ninos_Heroes_Columna_Monumental");

  const matStone = scene.addMaterial("Cantera_Columna_NinosHeroes_L107", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.76 });
  const matBronze = scene.addMaterial("Escultura_Bronce_Patria_L107", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.26 });
  const matWater = scene.addMaterial("Espejo_Agua_Glorieta_L107", { baseColorFactor: [0.46, 0.70, 0.62, 1], metallicFactor: 0.16, roughnessFactor: 0.08 });
  const matBot = scene.addMaterial("Jardines_Glorieta_L107", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Reflectores_Columna_Ambar_L107", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCream = hexToLinear("#E3D4BE");
  const colWarmStone = hexToLinear("#C48A5A");
  const colTerra = hexToLinear("#7E3F2B");
  const colDark = hexToLinear("#3B3734");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colIvory = hexToLinear("#F2E8D8");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colJacaranda = hexToLinear("#8B5E99");

  const childNodes = [];
  // Iconic 1950 Monumento a los Niños Héroes (Juan Olaguíbel / Vicente Mendiola) at Av. Chapultepec & Mariano Otero: 42 x 38 x 42 m!

  // 1. Plaza_Plinth_And_Steps (Circular 42m roundabout curb + stepped concentric civic plinth + circular reflecting water moat!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbSt = grp.addPrimitive(matStone, "glorieta_concentric_plinths");
    const mbWater = grp.addPrimitive(matWater, "glorieta_fountain_moat");

    mbSt.addCylinder(0, 0.0, 0, 20.8, 20.6, 0.18, 56, colCream, { groundY: 0.0 });
    mbSt.addRing(0, 0.18, 0, 12.2, 13.4, 0.56, 56, colIvory, { groundY: 0.18 });
    mbWater.addCylinder(0, 0.58, 0, 12.2, 12.2, 0.08, 48, colJade, { groundY: 0.2 });
    // Concentric monumental podium steps rising inside fountain basin (Y = 0.6 -> 3.4 m)
    for (let s = 0; s < 6; s++) mbSt.addCylinder(0, 0.62 + s * 0.44, 0, 9.8 - s * 0.72, 9.6 - s * 0.72, 0.44, 48, s % 2 === 0 ? colCream : colWarmStone, { groundY: 0.6 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Octagonal carved monument pedestal + SOARING 34m sculpted fluted stone obelisk column!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mbSt = grp.addPrimitive(matStone, "ninos_heroes_soaring_column");

    // Heavy stepped octagonal base pedestal (Y = 3.2 -> 9.2 m)
    mbSt.addCylinder(0, 3.2, 0, 4.6, 4.0, 6.0, 8, colCream, { phase: Math.PI / 8, groundY: 3.2 });
    // Iconic soaring 23m tapering fluted monumental column shaft (Y = 9.2 -> 32.4 m)!
    mbSt.addCylinder(0, 9.2, 0, 2.55, 1.85, 23.2, 48, colIvory, { flutes: 24, fluteDepth: 0.08, rings: 8, groundY: 9.2 });
    // Sculpted circular capital collar & apex statue plinth (Y = 32.4 -> 34.4 m)
    mbSt.addLathe(0, 32.4, 0, [[1.85, 0.0], [2.45, 0.65], [2.65, 1.25], [2.20, 1.85], [1.65, 2.0]], 36, colCream, { groundY: 32.4 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (6 Heroic Bronze Niños Héroes Pedestal Figures + Sculpted Bronze "La Patria" Crown Statue at Y = 34.4..38.0 m!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbBronze = grp.addPrimitive(matBronze, "bronze_heroes_and_patria_statue");

    // 6 Sculpted heroic bronze cadet figures & relief shields arranged symmetrically around the octagonal base pedestal!
    for (let k = 0; k < 6; k++) {
      const a = (TAU * k) / 6;
      const sx = 4.55 * Math.cos(a), sz = 4.55 * Math.sin(a);
      mbBronze.addBox(sx, 4.6, sz, 1.15, 2.4, 1.15, colDark, { yaw: -a, groundY: 3.4 });
      mbBronze.addLathe(sx, 5.8, sz, [[0.36, 0.0], [0.42, 0.75], [0.34, 1.55], [0.22, 2.05], [0.26, 2.35], [0.0, 2.55]], 18, colGold, { groundY: 5.8 });
    }
    // Monumental Winged Bronze "La Patria" Figure holding laurel wreath crowning the 38m apex!
    mbBronze.addLathe(0, 34.4, 0, [[0.78, 0.0], [0.68, 1.0], [0.56, 2.2], [0.38, 2.9], [0.42, 3.3], [0.0, 3.6]], 24, colGold, { groundY: 34.4 });
    // Sweeping sculpted bronze wings & lifted victory arms
    for (const sx of [-1, 1]) {
      mbBronze.addTube([[sx * 0.45, 36.2, 0], [sx * 1.45, 37.3, -0.45], [sx * 2.15, 36.6, -0.85]], 0.16, 12, colGold, { groundY: 36.0 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Inscribed bronze commemorative plaques & recessed stone relief panels on pedestal!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbBronze = grp.addPrimitive(matBronze, "bronze_commemorative_plaques");
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbBronze.addBox(4.32 * Math.cos(a), 6.8, 4.32 * Math.sin(a), 0.16, 2.2, 1.65, colTerra, { yaw: -a, groundY: 5.5 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Carved bronze eagle relief collar rings wrapping shaft at Y = 9.4, 18.0, 26.5 m!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mbBronze = grp.addPrimitive(matBronze, "column_bronze_relief_rings");
    for (const [ry, rad] of [[9.3, 2.62], [17.8, 2.36], [26.2, 2.08]]) {
      mbBronze.addRing(0, ry, 0, rad - 0.12, rad + 0.14, 0.48, 36, colGold, { groundY: ry });
    }
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Apex bronze laurel crown ring & illuminated golden finial!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbBronze = grp.addPrimitive(matBronze, "apex_laurel_crown");
    const mbGlow = grp.addPrimitive(matGlow, "apex_beacon_glow");
    mbBronze.addRing(0, 34.2, 0, 1.55, 1.95, 0.28, 32, colGold, { groundY: 34.0 });
    mbGlow.addSphere(0, 37.9, 0, 0.26, 0.26, 0.26, 12, 16, colAmber, { groundY: 37.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Ring of 10 Blooming Chapultepec Jacarandas & Laurels + 16 Monument Uplights & Stone Bollards!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "glorieta_jacaranda_ring");
    const mbSt = grp.addPrimitive(matStone, "glorieta_perimeter_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "monument_amber_uplights");

    for (let k = 0; k < 10; k++) {
      const a = (TAU * k) / 10;
      const tx = 16.8 * Math.cos(a), tz = 16.8 * Math.sin(a);
      mbBot.addTreeCluster(tx, 0.18, tz, 2, 1.2, 8.8, colDark, k % 2 === 0 ? colJacaranda : colJade, { seed: 10701 + k * 29, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24;
      mbSt.addLathe(19.6 * Math.cos(a), 0.18, 19.6 * Math.sin(a), [[0.14, 0.0], [0.11, 0.85], [0.0, 0.96]], 14, colIvory, { groundY: 0.18 });
      if (k % 2 === 0) mbGlow.addCylinder(10.6 * Math.cos(a), 0.56, 10.6 * Math.sin(a), 0.22, 0.18, 0.34, 12, colOrange, { groundY: 0.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L107_Root", children: childNodes, isRoot: true, extras: { shardId: "L107", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L107", title: "Glorieta Ninos Heroes Columna Monumental", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L107_glorieta_ninos_heroes_columna_monumental.glb", builderScript: "build_L107.mjs",
    lat: 20.6664, lon: -103.3694, catedralOffsetM: [-2276.8, 0.0, 1142.6], yawDeg: 0.0,
    dimensionsM: { widthX: 42.0, heightY: 38.0, depthZ: 42.0 }, uiAccentHex: "#FF6B00",
    parts: ["L107_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L107_glorieta_ninos_heroes_columna_monumental.glb:", JSON.stringify(stats));
}

buildGlorietaNinosHeroes();
