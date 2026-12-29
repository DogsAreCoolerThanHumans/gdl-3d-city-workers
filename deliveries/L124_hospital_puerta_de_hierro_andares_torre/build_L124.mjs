#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L124 — Hospital Puerta de Hierro Andares Torre
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L124_hospital_puerta_de_hierro_andares_torre.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildHospitalPuertaDeHierro() {
  const scene = new GltfSceneBuilder("L124_Hospital_Puerta_de_Hierro_Andares_Torre");

  const matConc = scene.addMaterial("Explanada_Hospital_L124", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.82 });
  const matClad = scene.addMaterial("Alucobond_Hospital_L124", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.54 });
  const matSteel = scene.addMaterial("Acero_Helipuerto_L124", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.26 });
  const matGlass = scene.addMaterial("Cristal_Torre_Medica_L124", { baseColorFactor: [0.24, 0.23, 0.22, 1], metallicFactor: 0.34, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Jardin_Hospital_L124", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Urgencias_Y_Helipuerto_Ambar_L124", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F5F2EC");
  const colAmber = hexToLinear("#FFB74D");
  const colRed = hexToLinear("#C4261C");

  const childNodes = [];
  // Iconic Zapopan Hospital Puerta de Hierro Andares Medical Tower & Ambulance Drop-off: 54 x 42 x 44 m!

  // 1. Plaza_Plinth_And_Steps (0.16m raised medical campus arrival apron + smooth ambulance & ADA access ramps!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "hospital_plaza_016m");
    const mbGlow = grp.addPrimitive(matGlow, "hospital_tactile_pads");
    mb.addBox(0, 0.02, 0, 54.0, 0.04, 44.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, -1.5, 52.0, 0.16, 39.0, colLight, { groundY: 0.0 });
    mb.addBox(0, 0.085, 18.02, 52.4, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const rx of [-14, 0, 14]) {
      mb.addFlatQuad([rx - 2.4, 0.04, 19.6], [rx + 2.4, 0.04, 19.6], [rx + 2.4, 0.168, 17.8], [rx - 2.4, 0.168, 17.8], colWhite, { groundY: 0.0 });
      mbGlow.addBox(rx, 0.168, 17.4, 4.2, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (3-Story Diagnostic & Emergency Podium + Sleek 10-Story Curved-Corner Medical Tower rising to Y = 38.6 m!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matClad, "hospital_podium_and_tower_slabs");
    mb.addBox(0, 5.4, -3.5, 42.0, 10.4, 26.0, colWhite, { groundY: 0.16 });
    for (let fl = 0; fl < 8; fl++) {
      const fy = 13.8 + fl * 3.5;
      mb.addBox(-3.0, fy, -4.5, 28.4, 0.46, 18.4, fl % 2 === 0 ? colWhite : colLight, { groundY: fy });
    }
    // East outpatient consultation wing
    mb.addBox(16.0, 12.2, -3.5, 10.0, 14.0, 22.0, colStone, { groundY: 10.6 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Wide cantilevered Emergency/Urgencias ambulance porte-cochère + rhythmic architectural louver fins!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSteel = grp.addPrimitive(matSteel, "hospital_canopy_and_fins");
    const mbClad = grp.addPrimitive(matClad, "hospital_emerald_medical_cross");

    // Wide cantilevered ambulance & main arrival porte-cochère canopy
    mbSteel.addBox(0, 5.6, 13.2, 26.0, 0.56, 7.6, colWhite, { groundY: 5.2 });
    mbClad.addBox(0, 5.95, 17.05, 26.2, 0.24, 0.16, colJade, { groundY: 5.8 });
    for (const sx of [-11, -4, 4, 11]) mbSteel.addCylinder(sx, 0.16, 16.0, 0.30, 0.26, 5.4, 16, colDark, { groundY: 0.16 });
    // Sculpted vertical medical-tower sunshade blades
    for (let i = -8; i <= 8; i++) {
      for (const sz of [4.9, -13.9]) mbSteel.addBox(-3.0 + i * 1.65, 24.4, sz, 0.16, 27.6, 0.58, Math.abs(i) % 3 === 0 ? colJade : colGold, { groundY: 10.6 });
    }
    // Bold illuminated Medical Cross emblem on upper tower parapet!
    mbClad.addBox(-3.0, 36.2, 5.15, 1.15, 3.6, 0.28, colRed, { groundY: 34.0 });
    mbClad.addBox(-3.0, 36.2, 5.15, 3.6, 1.15, 0.28, colRed, { groundY: 34.0 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "hospital_curtain_wall");
    mbGlass.addBox(-3.0, 24.4, -4.5, 27.2, 27.6, 17.4, colDark, { groundY: 10.6 });
    mbGlass.addBox(0, 5.4, 9.6, 38.0, 9.2, 0.18, colDark, { groundY: 0.6 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matClad, "hospital_cornices");
    mb.addCorniceProfile(0, 10.2, -3.5, 0, 0.72, null, colWhite, { wrapRect: [42.6, 26.6], height: 0.78, groundY: 9.8 });
    mb.addCorniceProfile(-3.0, 38.4, -4.5, 0, 0.85, null, colWhite, { wrapRect: [28.8, 18.8], height: 0.92, groundY: 38.0 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Elevated Medical Air-Ambulance Helipad Deck with "H" markings, safety netting & perimeter beacons at Y = 41.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSteel = grp.addPrimitive(matSteel, "hospital_helipad_deck_and_hvac");
    const mbGlow = grp.addPrimitive(matGlow, "helipad_perimeter_beacons");

    // Raised cantilevered circular Air-Ambulance Helipad (R = 6.2 m at Y = 41.4 m)
    mbSteel.addCylinder(-3.0, 38.8, -4.5, 2.8, 2.8, 2.4, 24, colStone, { groundY: 38.8 });
    mbSteel.addCylinder(-3.0, 41.2, -4.5, 6.2, 6.2, 0.36, 36, colDark, { groundY: 41.0 });
    mbSteel.addRing(-3.0, 41.58, -4.5, 4.6, 5.1, 0.06, 36, colAmber, { groundY: 41.5 });
    // Bold "H" helipad deck bars
    mbSteel.addBox(-4.6, 41.60, -4.5, 0.65, 0.05, 4.2, colWhite, { groundY: 41.5 });
    mbSteel.addBox(-1.4, 41.60, -4.5, 0.65, 0.05, 4.2, colWhite, { groundY: 41.5 });
    mbSteel.addBox(-3.0, 41.60, -4.5, 3.2, 0.05, 0.65, colWhite, { groundY: 41.5 });
    for (let k = 0; k < 12; k++) {
      const a = (Math.PI * 2 * k) / 12;
      mbGlow.addSphere(-3.0 + 5.8 * Math.cos(a), 41.72, -4.5 + 5.8 * Math.sin(a), 0.16, 0.16, 0.16, 10, 12, k % 2 === 0 ? colAmber : colJade, { groundY: 41.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "hospital_plaza_trees");
    const mbSteel = grp.addPrimitive(matSteel, "hospital_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "hospital_urgencias_glow");

    for (const [tx, tz, sd] of [
      [-23, 15, 1241], [-14, 15, 1242], [14, 15, 1243], [23, 15, 1244],
      [-24, 0, 1245], [24, 0, 1246], [-24, -14, 1247], [24, -14, 1248],
      [-10, -19, 1249], [10, -19, 1250],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.4, 9.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    mbGlow.addBox(0, 5.65, 17.15, 14.0, 0.48, 0.16, colOrange, { groundY: 5.4, aoStrength: 0.04 });
    mbGlow.addBox(-3.0, 38.8, 4.95, 22.0, 0.42, 0.18, colAmber, { groundY: 38.0, aoStrength: 0.04 });
    for (let x = -20; x <= 20; x += 4.0) mbSteel.addLathe(x, 0.16, 17.4, [[0.10, 0.0], [0.085, 0.85], [0.0, 0.94]], 14, colDark, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L124_Root", children: childNodes, isRoot: true, extras: { shardId: "L124", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L124", title: "Hospital Puerta de Hierro Andares Torre", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L124_hospital_puerta_de_hierro_andares_torre.glb", builderScript: "build_L124.mjs",
    lat: 20.7126, lon: -103.4106, catedralOffsetM: [-6560.2, 0.0, -3972.5], yawDeg: 18.0,
    dimensionsM: { widthX: 54.0, heightY: 42.0, depthZ: 44.0 }, uiAccentHex: "#2D6A4F",
    parts: ["L124_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L124_hospital_puerta_de_hierro_andares_torre.glb:", JSON.stringify(stats));
}

buildHospitalPuertaDeHierro();
