#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L121 — Hyatt Regency Andares Torre Corporativa
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L121_hyatt_regency_andares_torre_corporativa.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildHyattRegencyAndares() {
  const scene = new GltfSceneBuilder("L121_Hyatt_Regency_Andares_Torre_Corporativa");

  const matConc = scene.addMaterial("Plaza_Hyatt_Andares_L121", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matStone = scene.addMaterial("Travertino_Hyatt_L121", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.66 });
  const matBronze = scene.addMaterial("Acero_Bronce_Hyatt_L121", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matGlass = scene.addMaterial("Cristal_Rascacielos_Hyatt_L121", { baseColorFactor: [0.22, 0.21, 0.20, 1], metallicFactor: 0.38, roughnessFactor: 0.06, doubleSided: true });
  const matBot = scene.addMaterial("Jardin_Andares_L121", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Corona_Hyatt_Ambar_L121", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.56, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic 2016 Sordo Madaleno Skyscraper — Hyatt Regency Andares Guadalajara: 44 x 72 x 40 m!

  // 1. Plaza_Plinth_And_Steps (0.16m raised Paseo Andares luxury hotel porte-cochère & stepped travertine arrival!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "hyatt_plaza_plinth");
    mb.addBox(0, 0.02, 0, 44.0, 0.04, 40.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 42.0, 0.16, 38.0, colLight, { groundY: 0.0 });
    for (let s = 0; s < 3; s++) mb.addBox(0, 0.24 + s * 0.16, 16.5 - s * 0.65, 22.0, 0.16, 0.70, colWhite, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (3-Story Luxury Hotel Ballroom Podium + Soaring 18-Story Stepped Sleek Skyscraper rising to Y = 68.4 m!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStone, "hyatt_podium_and_18_floorplates");
    mb.addBox(0, 5.2, -1.5, 34.0, 9.8, 26.0, colLight, { groundY: 0.3 });
    for (let fl = 0; fl < 17; fl++) {
      const fy = 10.6 + fl * 3.5;
      // Signature Hyatt Regency Andares slight upper-tier chamfered setback above floor 12!
      const setback = fl >= 12 ? 2.4 : 0.0;
      mb.addBox(0, fy, -2.0, 26.8 - setback, 0.44, 19.8 - setback * 0.7, fl % 4 === 0 ? colWhite : colLight, { groundY: fy });
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Towering Full-Height Vertical Champagne-Bronze Exoskeleton Ribs & Cantilevered Hotel Canopy!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbBronze = grp.addPrimitive(matBronze, "hyatt_skyscraper_bronze_fins");
    mbBronze.addBox(0, 5.6, 13.8, 26.0, 0.56, 6.8, colDark, { groundY: 5.2 });
    for (const sx of [-11, -4, 4, 11]) mbBronze.addCylinder(sx, 0.3, 16.4, 0.30, 0.26, 5.3, 16, colGold, { groundY: 0.3 });
    for (let i = -6; i <= 6; i++) {
      for (const sz of [8.1, -12.1]) mbBronze.addBox(i * 2.1, 39.2, sz, 0.22, 57.6, 0.65, Math.abs(i) % 2 === 0 ? colGold : colDark, { groundY: 10.4 });
    }
    for (let j = -4; j <= 4; j++) {
      for (const sx of [-13.6, 13.6]) mbBronze.addBox(sx, 39.2, -2.0 + j * 2.2, 0.65, 57.6, 0.22, Math.abs(j) % 2 === 0 ? colGold : colDark, { groundY: 10.4 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "hyatt_curtain_wall");
    mbGlass.addBox(0, 31.4, -2.0, 25.4, 42.4, 18.6, colDark, { groundY: 10.2 });
    mbGlass.addBox(0, 60.2, -2.0, 23.0, 15.6, 16.8, colDark, { groundY: 52.0 });
    mbGlass.addBox(0, 5.2, 11.6, 31.0, 8.8, 0.18, colDark, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "hyatt_skyscraper_crown_cornices");
    mb.addCorniceProfile(0, 9.8, -1.5, 0, 0.78, null, colWhite, { wrapRect: [34.6, 26.6], height: 0.84, groundY: 9.4 });
    mb.addCorniceProfile(0, 67.8, -2.0, 0, 0.92, null, colWhite, { wrapRect: [24.8, 18.6], height: 0.98, groundY: 67.2 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic Illuminated Hyatt Andares Rooftop Sky-Bar Crown, Helipad & Aviation Beacon at Y = 71.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbBronze = grp.addPrimitive(matBronze, "hyatt_rooftop_crown_helipad");
    const mbGlow = grp.addPrimitive(matGlow, "hyatt_crown_amber_halo");
    mbBronze.addBox(0, 69.8, -2.0, 14.0, 2.4, 10.5, colStone, { groundY: 68.5 });
    mbBronze.addRing(0, 71.05, -2.0, 3.8, 4.3, 0.12, 36, colAmber, { groundY: 71.0 });
    mbBronze.addCylinder(0, 71.0, -5.8, 0.24, 0.08, 0.9, 14, colWhite, { groundY: 71.0 });
    mbGlow.addSphere(0, 71.92, -5.8, 0.18, 0.18, 0.18, 10, 14, colOrange, { groundY: 71.5, aoStrength: 0.04 });
    for (const sz of [-11.4, 7.4]) mbGlow.addBox(0, 68.2, sz, 23.6, 0.62, 0.20, colOrange, { groundY: 67.5, aoStrength: 0.04 });
    for (const sx of [-12.5, 12.5]) mbGlow.addBox(sx, 68.2, -2.0, 0.20, 0.62, 18.0, colAmber, { groundY: 67.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "hyatt_andares_trees");
    const mbBronze = grp.addPrimitive(matBronze, "hyatt_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "hyatt_canopy_and_bollard_glow");

    for (const [tx, tz, sd] of [
      [-18, 16, 1211], [18, 16, 1212], [-19, 2, 1213], [19, 2, 1214],
      [-19, -12, 1215], [19, -12, 1216], [-10, -17, 1217], [0, -17, 1218], [10, -17, 1219],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.4, 9.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    mbGlow.addBox(0, 5.85, 17.25, 18.0, 0.44, 0.16, colAmber, { groundY: 5.5, aoStrength: 0.04 });
    for (let x = -16; x <= 16; x += 4.0) {
      mbBronze.addLathe(x, 0.16, 17.8, [[0.10, 0.0], [0.085, 0.85], [0.0, 0.94]], 14, colDark, { groundY: 0.16 });
      mbGlow.addRing(x, 0.72, 17.8, 0.08, 0.09, 0.08, 14, colAmber, { groundY: 0.7, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L121_Root", children: childNodes, isRoot: true, extras: { shardId: "L121", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L121", title: "Hyatt Regency Andares Torre Corporativa", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L121_hyatt_regency_andares_torre_corporativa.glb", builderScript: "build_L121.mjs",
    lat: 20.7098, lon: -103.4122, catedralOffsetM: [-6726.5, 0.0, -3662.5], yawDeg: 20.0,
    dimensionsM: { widthX: 44.0, heightY: 72.0, depthZ: 40.0 }, uiAccentHex: "#FF6B00",
    parts: ["L121_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L121_hyatt_regency_andares_torre_corporativa.glb:", JSON.stringify(stats));
}

buildHyattRegencyAndares();
