#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L116 — Conjunto Santander de Artes Escénicas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L116_conjunto_santander_de_artes_escenicas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildConjuntoSantanderL116() {
  const scene = new GltfSceneBuilder("L116_Conjunto_Santander_Artes_Escenicas");

  const matConc = scene.addMaterial("Concreto_Santander_L116", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.74 });
  const matBronze = scene.addMaterial("Celosia_Bronce_Santander_L116", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.26 });
  const matGlass = scene.addMaterial("Cristal_Foyer_Santander_L116", { baseColorFactor: [0.26, 0.25, 0.24, 1], metallicFactor: 0.30, roughnessFactor: 0.08, doubleSided: true });
  const matWater = scene.addMaterial("Espejos_Agua_Santander_L116", { baseColorFactor: [0.44, 0.68, 0.60, 1], metallicFactor: 0.16, roughnessFactor: 0.08 });
  const matBot = scene.addMaterial("Arboles_CCU_Santander_L116", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesina_Santander_Ambar_L116", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.56, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic CCU Zapopan UdeG Conjunto Santander de Artes Escénicas: 76 x 26 x 58 m!

  // 1. Plaza_Plinth_And_Steps (Stepped civic amphitheater esplanade + twin black-basalt reflecting mirror pools!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbConc = grp.addPrimitive(matConc, "santander_esplanade_steps");
    const mbWater = grp.addPrimitive(matWater, "santander_mirror_pools");

    mbConc.addBox(0, 0.12, 0, 76.0, 0.24, 58.0, colStone, { groundY: 0.0 });
    mbConc.addBox(0, 0.72, -5.0, 68.0, 0.96, 42.0, colLight, { groundY: 0.24 });
    for (let s = 0; s < 6; s++) mbConc.addBox(0, 0.32 + s * 0.16, 22.0 - s * 0.95, 28.0, 0.16, 1.0, colWhite, { groundY: 0.24 });
    for (const sx of [-24.0, 24.0]) {
      mbConc.addBox(sx, 0.52, 22.0, 18.0, 0.56, 9.0, colDark, { groundY: 0.24 });
      mbWater.addBox(sx, 0.76, 22.0, 16.8, 0.08, 7.8, colJade, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Main Sala Plácido Domingo Concert Hall + Acoustic Flytower + Studio Wing + Cantilevered Grand Foyer!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matConc, "santander_concert_volumes");
    mb.addBox(-8.0, 10.6, -8.0, 38.0, 18.8, 28.0, colLight, { groundY: 1.2 });
    mb.addBox(-8.0, 22.8, -11.0, 22.0, 6.2, 16.0, colDark, { groundY: 19.6 }); // Flytower
    mb.addBox(21.0, 8.6, -6.0, 20.0, 14.8, 26.0, colStone, { groundY: 1.2 }); // Studio Theater wing
    mb.addBox(0, 14.6, 11.0, 64.0, 3.2, 14.0, colWhite, { groundY: 13.0 });   // Dramatic floating foyer overhang!
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Rhythmic Perforated Warm-Bronze Acoustic Facade Screen Fins!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbBronze = grp.addPrimitive(matBronze, "santander_bronze_acoustic_fins");
    for (let i = -18; i <= 18; i++) {
      mbBronze.addBox(i * 1.72, 14.6, 18.2, 0.18, 3.4, 0.85, Math.abs(i) % 4 === 0 ? colOrange : colGold, { groundY: 13.0 });
    }
    for (const sx of [-28, -11, 11, 28]) mbBronze.addCylinder(sx, 1.2, 15.2, 0.52, 0.46, 11.8, 18, colDark, { groundY: 1.2 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "santander_foyer_glazing");
    const mbBronze = grp.addPrimitive(matBronze, "santander_mullions");
    mbGlass.addBox(0, 7.2, 6.2, 58.0, 11.8, 0.24, colDark, { groundY: 1.2 });
    for (let x = -28; x <= 28; x += 3.5) mbBronze.addBox(x, 7.2, 6.4, 0.18, 11.8, 0.36, colDark, { groundY: 1.2 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "santander_cornices");
    mb.addCorniceProfile(-8.0, 19.6, -8.0, 0, 0.85, null, colWhite, { wrapRect: [38.8, 28.8], height: 0.92, groundY: 19.2 });
    mb.addCorniceProfile(21.0, 15.6, -6.0, 0, 0.72, null, colWhite, { wrapRect: [20.6, 26.6], height: 0.78, groundY: 15.2 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Acoustic rooftop chillers & flytower skylight crown!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbBronze = grp.addPrimitive(matBronze, "santander_rooftop_hvac");
    for (const sx of [16, 26]) {
      mbBronze.addBox(sx, 16.6, -6.0, 3.6, 1.25, 2.8, colLight, { groundY: 16.0 });
      mbBronze.addRing(sx, 17.28, -6.0, 0.42, 0.56, 0.06, 18, colDark, { groundY: 17.0 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (CCU Zapopan Perimeter Groves + Signature Warm Santander Marquee Light Blades!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "santander_ccu_groves");
    const mbGlow = grp.addPrimitive(matGlow, "santander_marquee_light_blades");

    for (const [tx, tz, sd] of [
      [-34, 24, 1161], [34, 24, 1162], [-35, 6, 1163], [35, 6, 1164],
      [-35, -14, 1165], [35, -14, 1166], [-24, -25, 1167], [0, -25, 1168], [24, -25, 1169],
      [-14, 26, 1170], [14, 26, 1171],
    ]) {
      mbBot.addTreeCluster(tx, 0.24, tz, 3, 1.6, 9.6, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let i = -6; i <= 6; i++) mbGlow.addBox(i * 4.6, 13.02, 14.5, 0.22, 0.12, 7.2, colAmber, { groundY: 12.8, aoStrength: 0.04 });
    mbGlow.addBox(0, 14.8, 18.75, 22.0, 1.15, 0.20, colOrange, { groundY: 14.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L116_Root", children: childNodes, isRoot: true, extras: { shardId: "L116", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L116", title: "Conjunto Santander de Artes Escenicas", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L116_conjunto_santander_de_artes_escenicas.glb", builderScript: "build_L116.mjs",
    lat: 20.7396, lon: -103.3806, catedralOffsetM: [-3441.2, 0.0, -6961.8], yawDeg: 0.0,
    dimensionsM: { widthX: 76.0, heightY: 26.0, depthZ: 58.0 }, uiAccentHex: "#FF6B00",
    parts: ["L116_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L116_conjunto_santander_de_artes_escenicas.glb:", JSON.stringify(stats));
}

buildConjuntoSantanderL116();
