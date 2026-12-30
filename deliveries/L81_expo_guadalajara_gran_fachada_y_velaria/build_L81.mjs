#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L81 — Expo Guadalajara Gran Fachada y Velaria
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L81_expo_guadalajara_gran_fachada_y_velaria.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildExpoGuadalajaraFachada() {
  const scene = new GltfSceneBuilder("L81_Expo_Guadalajara_Gran_Fachada_Velaria");

  const matConc = scene.addMaterial("Explanada_Expo_L81", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.80 });
  const matSail = scene.addMaterial("Gran_Velaria_FIL_L81", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.50, doubleSided: true });
  const matSteel = scene.addMaterial("Mastiles_Armadura_Expo_L81", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.26 });
  const matGlass = scene.addMaterial("Cristal_Vestibulo_Expo_L81", { baseColorFactor: [0.26, 0.25, 0.24, 1], metallicFactor: 0.30, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arbolado_Expo_L81", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesina_FIL_Ambar_L81", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.56, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F5F2EC");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // World-famous Expo Guadalajara Convention Center (Home of FIL Guadalajara) — Grand Mariano Otero Facade & Sculptural Tensile Velaria Esplanade: 84 x 22 x 56 m!

  // 1. Plaza_Plinth_And_Steps (Vast FIL Guadalajara arrival esplanade + 0.16m raised curbs + grand entry steps!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "expo_esplanade_016m");
    const mbGlow = grp.addPrimitive(matGlow, "expo_tactile_strips");
    mb.addBox(0, 0.02, 0, 84.0, 0.04, 56.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, -1.0, 82.0, 0.16, 52.0, colLight, { groundY: 0.0 });
    mb.addBox(0, 0.085, 25.02, 82.4, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const rx of [-28, 0, 28]) {
      mb.addFlatQuad([rx - 3.0, 0.04, 26.6], [rx + 3.0, 0.04, 26.6], [rx + 3.0, 0.168, 24.8], [rx - 3.0, 0.168, 24.8], colWhite, { groundY: 0.0 });
      mbGlow.addBox(rx, 0.168, 24.2, 5.2, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Massive 74m Wide Clear-Span Expo Convention Hall & Double-Height Glazed Concourse!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matConc, "expo_main_exhibition_hall");
    mb.addBox(0, 7.6, -9.5, 74.0, 14.8, 30.0, colLight, { groundY: 0.16 });
    mb.addBox(0, 8.8, 7.5, 62.0, 12.2, 6.0, colStone, { groundY: 2.6 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (ICONIC Expo Guadalajara Tensioned Steel Mast Forest & Monumental Cantilevered Entry Canopy!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSteel = grp.addPrimitive(matSteel, "expo_velaria_masts_and_cables");

    // 5 Pairs of Soaring 21.8m Tilted Steel Velaria Masts + Tensioned Guy-Cables along the Mariano Otero Esplanade (Z = +14.5 & +21.5 m)!
    for (let i = -2; i <= 2; i++) {
      const mx = i * 16.0;
      mbSteel.addTube([[mx, 0.16, 13.5], [mx, 21.6, 15.2]], 0.34, 16, colWhite, { groundY: 0.16 });
      mbSteel.addTube([[mx, 0.16, 22.5], [mx, 17.8, 21.2]], 0.28, 14, colWhite, { groundY: 0.16 });
      // Radiating steel tension cables anchoring masts to plaza deck!
      mbSteel.addTube([[mx, 21.2, 15.1], [mx, 0.20, 24.5]], 0.055, 8, colGold, { groundY: 0.2 });
      mbSteel.addTube([[mx, 21.2, 15.1], [mx - 7.5, 13.5, 14.5]], 0.048, 8, colGold, { groundY: 13.0 });
      mbSteel.addTube([[mx, 21.2, 15.1], [mx + 7.5, 13.5, 14.5]], 0.048, 8, colGold, { groundY: 13.0 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "expo_grand_lobby_glazing");
    const mbSteel = grp.addPrimitive(matSteel, "expo_mullions");
    mbGlass.addBox(0, 7.6, 10.6, 60.0, 14.0, 0.20, colDark, { groundY: 0.4 });
    for (let x = -28; x <= 28; x += 3.5) mbSteel.addBox(x, 7.6, 10.76, 0.18, 14.0, 0.34, colDark, { groundY: 0.4 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "expo_cornices");
    mb.addCorniceProfile(0, 14.8, -9.5, 0, 0.88, null, colWhite, { wrapRect: [74.8, 30.8], height: 0.96, groundY: 14.4 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (ICONIC Sculptural Multi-Peak White Tensile Membrane "Gran Velaria" Canopy soaring across the 68m Forecourt + Rooftop Chillers!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSail = grp.addPrimitive(matSail, "expo_gran_velaria_sails");
    const mbSteel = grp.addPrimitive(matSteel, "expo_rooftop_hvac_chiller_farm");

    // 4 Dramatic Sculptural Hyperbolic-Paraboloid White Sail Velaria Bays spanning between the 5 steel masts!
    for (let b = -2; b < 2; b++) {
      const x0 = b * 16.0, x1 = (b + 1) * 16.0, xMid = (x0 + x1) * 0.5;
      // Sculpted peaked white membrane canopy bay with swooping catenary ridges!
      mbSail.addFlatQuad([x0, 17.6, 14.8], [xMid, 12.2, 11.2], [x1, 17.6, 14.8], [xMid, 14.2, 17.8], colWhite, { groundY: 11.0 });
      mbSail.addFlatQuad([x0, 14.8, 21.4], [xMid, 14.2, 17.8], [x1, 14.8, 21.4], [xMid, 10.6, 23.4], colWhite, { groundY: 10.0 });
    }
    // Convention center rooftop HVAC chiller farm
    for (const cx of [-24, -8, 8, 24]) {
      mbSteel.addBox(cx, 15.8, -12.0, 6.2, 1.35, 3.6, colStone, { groundY: 15.0 });
      for (const dx of [-1.8, 1.8]) mbSteel.addRing(cx + dx, 16.52, -12.0, 0.44, 0.58, 0.06, 18, colDark, { groundY: 16.2 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush Mariano Otero perimeter trees + Iconic Glowing Orange "EXPO GUADALAJARA" Marquee & Flagpoles!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "expo_perimeter_trees");
    const mbSteel = grp.addPrimitive(matSteel, "expo_flagpoles_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "expo_marquee_and_velaria_uplights");

    for (const [tx, tz, sd] of [
      [-37, 22, 8101], [37, 22, 8102], [-38, 4, 8103], [38, 4, 8104],
      [-38, -14, 8105], [38, -14, 8106], [-26, -25, 8107], [0, -25, 8108], [26, -25, 8109],
      [-20, 24, 8110], [20, 24, 8111],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.6, 9.4, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    mbGlow.addBox(0, 14.2, 11.1, 28.0, 1.45, 0.24, colOrange, { groundY: 13.0, aoStrength: 0.04 });
    for (let i = -2; i <= 2; i++) mbGlow.addSphere(i * 16.0, 13.5, 14.6, 0.34, 0.34, 0.34, 12, 16, colAmber, { groundY: 13.0, aoStrength: 0.04 });
    for (let f = -3; f <= 3; f++) mbSteel.addCylinder(f * 3.2, 0.16, 24.4, 0.08, 0.04, 10.5, 10, colWhite, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L81_Root", children: childNodes, isRoot: true, extras: { shardId: "L81", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L81", title: "Expo Guadalajara Gran Fachada y Velaria", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L81_expo_guadalajara_gran_fachada_y_velaria.glb", builderScript: "build_L81.mjs",
    lat: 20.6536, lon: -103.3916, catedralOffsetM: [-4584.9, 0.0, 2559.7], yawDeg: 22.0,
    dimensionsM: { widthX: 84.0, heightY: 22.0, depthZ: 56.0 }, uiAccentHex: "#D8914E",
    parts: ["L81_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L81_expo_guadalajara_gran_fachada_y_velaria.glb:", JSON.stringify(stats));
}

buildExpoGuadalajaraFachada();
