#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L114 — Museo de Arte de Zapopan MAZ Plaza
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L114_museo_de_arte_de_zapopan_maz_plaza.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildMazZapopan() {
  const scene = new GltfSceneBuilder("L114_Museo_de_Arte_de_Zapopan_MAZ_Plaza");

  const matConc = scene.addMaterial("Concreto_Aparente_MAZ_L114", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.74 });
  const matSteel = scene.addMaterial("Celosia_Acero_MAZ_L114", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Cristal_Atrio_MAZ_L114", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Jardin_Andador_MAZ_L114", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_MAZ_Ambar_L114", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic Andador 20 de Noviembre Zapopan MAZ contemporary concrete art museum: 44 x 38 m (-22..+22 X, -19..+19 Z), height 15.6 m

  // 1. Plaza_Plinth_And_Steps (Grounded 0.16m Zapopan pedestrian plaza + stepped civic amphitheater forecourt!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "maz_plaza_amphitheater_016m");
    mb.addBox(0, 0.08, 0, 44.0, 0.16, 38.0, colLight, { groundY: 0.0 });
    for (let s = 0; s < 5; s++) mb.addBox(0, 0.24 + s * 0.16, 15.5 - s * 0.85, 24.0, 0.16, 0.90, colWhite, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Bold sculptural cantilevered white concrete MAZ gallery boxes!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matConc, "maz_cantilevered_concrete_boxes");
    // Recessed ground lobby core + dramatically cantilevered upper gallery volume projecting toward Andador 20 de Noviembre!
    mb.addBox(0, 3.6, -4.5, 32.0, 6.2, 20.0, colStone, { groundY: 0.5 });
    mb.addBox(0, 10.6, -0.5, 38.0, 7.6, 26.0, colWhite, { groundY: 6.8 });
    // Sculptural asymmetric East exhibition cube
    mb.addBox(14.5, 8.2, -10.5, 11.0, 15.2, 11.0, colLight, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Rhythmic MAZ architectural bronze/steel perforated screen fins & entrance colonnade!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSteel = grp.addPrimitive(matSteel, "maz_kinetic_screen_fins");
    for (let i = -12; i <= 12; i++) {
      mbSteel.addBox(i * 1.52, 10.6, 12.75, 0.16, 7.2, 0.65, Math.abs(i) % 4 === 0 ? colGold : colDark, { groundY: 6.8 });
    }
    for (const sx of [-14, -6, 6, 14]) mbSteel.addCylinder(sx, 0.5, 10.2, 0.36, 0.32, 6.4, 18, colDark, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "maz_lobby_glazing");
    const mbSteel = grp.addPrimitive(matSteel, "maz_glazing_mullions");
    mbGlass.addBox(0, 3.6, 5.6, 30.0, 5.8, 0.18, colDark, { groundY: 0.6 });
    for (let x = -14; x <= 14; x += 2.8) mbSteel.addBox(x, 3.6, 5.75, 0.16, 5.8, 0.28, colDark, { groundY: 0.6 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "maz_sharp_parapet_trim");
    mb.addCorniceProfile(0, 14.2, -0.5, 0, 0.65, null, colWhite, { wrapRect: [38.6, 26.6], height: 0.72, groundY: 13.8 });
    mb.addCorniceProfile(14.5, 15.5, -10.5, 0, 0.55, null, colWhite, { wrapRect: [11.5, 11.5], height: 0.62, groundY: 15.0 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Sawtooth museum gallery roof skylights + rooftop terrace lounge!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbConc = grp.addPrimitive(matConc, "maz_sawtooth_skylight_hoods");
    const mbGlass = grp.addPrimitive(matGlass, "maz_skylight_glazing");
    const mbSteel = grp.addPrimitive(matSteel, "maz_rooftop_hvac");
    for (let z = -9; z <= 9; z += 4.5) {
      mbConc.addBox(-4.0, 15.2, z, 24.0, 1.25, 1.4, colWhite, { groundY: 14.4 });
      mbGlass.addBox(-4.0, 15.2, z + 0.85, 23.6, 1.05, 0.12, colDark, { groundY: 14.4 });
    }
    mbSteel.addBox(14.5, 16.0, -10.5, 4.2, 0.95, 3.2, colStone, { groundY: 15.6 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Outdoor Contemporary Sculpture on Plaza + Lush Zapopan Trees + Glowing MAZ Marquee!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "maz_plaza_trees");
    const mbSteel = grp.addPrimitive(matSteel, "maz_plaza_sculpture_and_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "maz_amber_sign_and_bollards");

    // Outdoor monumental orange steel ring sculpture in MAZ forecourt!
    const sPts = [];
    for (let i = 0; i <= 40; i++) {
      const a = (TAU * i) / 40;
      sPts.push([-12.5 + 1.85 * Math.cos(a), 2.35 + 1.85 * Math.sin(a), 14.2]);
    }
    mbSteel.addTube(sPts, 0.24, 18, colOrange, { groundY: 0.4 });
    for (const [tx, tz, sd] of [
      [-19, 15, 1141], [19, 15, 1142], [-20, 2, 1143], [20, 2, 1144],
      [-20, -14, 1145], [-6, -16, 1146], [6, -16, 1147], [20, -14, 1148],
      [-10, 16.5, 1149], [10, 16.5, 1150],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.4, 8.8, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    mbGlow.addBox(0, 10.6, 13.25, 14.0, 1.15, 0.18, colAmber, { groundY: 9.5, aoStrength: 0.04 });
    mbGlow.addBox(0, 6.72, 10.5, 34.0, 0.12, 0.35, colAmber, { groundY: 6.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L114_Root", children: childNodes, isRoot: true, extras: { shardId: "L114", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L114", title: "Museo de Arte de Zapopan MAZ Plaza", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L114_museo_de_arte_de_zapopan_maz_plaza.glb", builderScript: "build_L114.mjs",
    lat: 20.7218, lon: -103.3908, catedralOffsetM: [-4501.7, 0.0, -4991.0], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 16.0, depthZ: 38.0 }, uiAccentHex: "#FFB74D",
    parts: ["L114_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L114_museo_de_arte_de_zapopan_maz_plaza.glb:", JSON.stringify(stats));
}

buildMazZapopan();
