#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L82 — World Trade Center Guadalajara Torre Norte
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L82_world_trade_center_guadalajara_torre_norte.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildWtcTorreNorte() {
  const scene = new GltfSceneBuilder("L82_World_Trade_Center_Guadalajara_Torre_Norte");

  const matConc = scene.addMaterial("Plaza_WTC_L82", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.82 });
  const matStone = scene.addMaterial("Fachada_Torre_WTC_L82", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.66 });
  const matBronze = scene.addMaterial("Acero_Bronce_WTC_L82", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Cristal_Rascacielos_WTC_L82", { baseColorFactor: [0.24, 0.23, 0.22, 1], metallicFactor: 0.34, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Jardin_WTC_L82", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Corona_WTC_Ambar_L82", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic Expo-zone World Trade Center Guadalajara Torre Norte: 38 x 56 x 38 m!

  // 1. Plaza_Plinth_And_Steps
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "wtc_plaza_plinth_016m");
    mb.addBox(0, 0.02, 0, 38.0, 0.04, 38.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 36.2, 0.16, 36.2, colLight, { groundY: 0.0 });
    for (let s = 0; s < 3; s++) mb.addBox(0, 0.24 + s * 0.16, 15.6 - s * 0.65, 16.0, 0.16, 0.70, colWhite, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Soaring 14-story stepped chamfered glass-and-travertine corporate tower rising to Y = 52.0 m!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStone, "wtc_podium_and_tower_floorplates");
    // 2-Story executive lobby podium
    mb.addBox(0, 4.2, 0, 30.0, 7.8, 28.0, colLight, { groundY: 0.3 });
    // 13 Stepped chamfered corporate tower floorplates (Y = 8.4 -> 51.6 m!)
    for (let fl = 0; fl < 13; fl++) {
      const fy = 8.4 + fl * 3.6;
      const shrink = fl >= 10 ? (fl - 9) * 1.4 : 0.0;
      mb.addBox(0, fy, 0, 24.4 - shrink, 0.46, 22.4 - shrink, fl % 3 === 0 ? colWhite : colLight, { groundY: fy });
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Monumental vertical bronze structural ribs & chamfered corner fins soaring full 52m tower height!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbBronze = grp.addPrimitive(matBronze, "wtc_vertical_bronze_fins");
    const mbSt = grp.addPrimitive(matStone, "wtc_lobby_colonnade");
    mbSt.addArcadeRow(0, 0.3, 14.2, 6, 4.6, 5.8, 1.15, 0.62, colWhite, { segs: 14, groundY: 0.3 });
    for (let i = -5; i <= 5; i++) {
      for (const sz of [-11.4, 11.4]) mbBronze.addBox(i * 2.2, 29.8, sz, 0.24, 43.2, 0.68, Math.abs(i) % 2 === 0 ? colGold : colDark, { groundY: 8.2 });
    }
    for (let j = -4; j <= 4; j++) {
      for (const sx of [-12.4, 12.4]) mbBronze.addBox(sx, 29.8, j * 2.4, 0.68, 43.2, 0.24, Math.abs(j) % 2 === 0 ? colGold : colDark, { groundY: 8.2 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "wtc_curtain_wall_glazing");
    mbGlass.addBox(0, 27.8, 0, 23.2, 39.2, 21.2, colDark, { groundY: 8.2 });
    mbGlass.addBox(0, 49.4, 0, 19.6, 5.4, 17.6, colDark, { groundY: 46.5 });
    mbGlass.addBox(0, 4.2, 13.6, 27.0, 7.2, 0.18, colDark, { groundY: 0.4 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "wtc_crown_cornices");
    mb.addCorniceProfile(0, 7.8, 0, 0, 0.72, null, colWhite, { wrapRect: [30.6, 28.6], height: 0.78, groundY: 7.4 });
    mb.addCorniceProfile(0, 47.0, 0, 0, 0.85, null, colWhite, { wrapRect: [24.8, 22.8], height: 0.92, groundY: 46.5 });
    mb.addCorniceProfile(0, 51.8, 0, 0, 0.78, null, colGold, { wrapRect: [20.4, 18.4], height: 0.84, groundY: 51.2 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic WTC sky-crown helipad, twin telecommunications spire & glowing amber aviation beacon at Y = 55.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbBronze = grp.addPrimitive(matBronze, "wtc_helipad_and_spire");
    const mbGlow = grp.addPrimitive(matGlow, "wtc_crown_lights_and_beacon");
    mbBronze.addBox(0, 53.0, 0, 12.0, 2.0, 10.0, colStone, { groundY: 52.0 });
    mbBronze.addRing(0, 54.05, 0, 3.8, 4.2, 0.10, 36, colAmber, { groundY: 54.0 });
    mbBronze.addCylinder(0, 54.0, -4.5, 0.28, 0.08, 1.8, 16, colWhite, { groundY: 54.0 });
    mbGlow.addSphere(0, 55.85, -4.5, 0.18, 0.18, 0.18, 10, 14, colOrange, { groundY: 55.0, aoStrength: 0.04 });
    // Continuous glowing amber corporate crown perimeter strip
    for (const sz of [-9.4, 9.4]) mbGlow.addBox(0, 52.1, sz, 19.6, 0.48, 0.18, colAmber, { groundY: 51.5, aoStrength: 0.04 });
    for (const sx of [-10.4, 10.4]) mbGlow.addBox(sx, 52.1, 0, 0.18, 0.48, 17.6, colAmber, { groundY: 51.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "wtc_plaza_trees");
    const mbBronze = grp.addPrimitive(matBronze, "wtc_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "wtc_bollard_glow");

    for (const [tx, tz, sd] of [
      [-16, 16, 8201], [16, 16, 8202], [-16, -16, 8203], [16, -16, 8204],
      [-16.5, 0, 8205], [16.5, 0, 8206], [0, -16.5, 8207], [-8, 16.5, 8208], [8, 16.5, 8209],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.3, 9.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let x = -14; x <= 14; x += 3.5) {
      if (Math.abs(x) < 4) continue;
      mbBronze.addLathe(x, 0.16, 17.4, [[0.10, 0.0], [0.085, 0.86], [0.0, 0.94]], 16, colDark, { groundY: 0.16 });
      mbGlow.addRing(x, 0.72, 17.4, 0.08, 0.09, 0.08, 16, colAmber, { groundY: 0.7, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L82_Root", children: childNodes, isRoot: true, extras: { shardId: "L82", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L82", title: "World Trade Center Guadalajara Torre Norte", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L82_world_trade_center_guadalajara_torre_norte.glb", builderScript: "build_L82.mjs",
    lat: 20.6542, lon: -103.3908, catedralOffsetM: [-4501.7, 0.0, 2493.3], yawDeg: 22.0,
    dimensionsM: { widthX: 38.0, heightY: 56.0, depthZ: 38.0 }, uiAccentHex: "#FFB74D",
    parts: ["L82_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L82_world_trade_center_guadalajara_torre_norte.glb:", JSON.stringify(stats));
}

buildWtcTorreNorte();
