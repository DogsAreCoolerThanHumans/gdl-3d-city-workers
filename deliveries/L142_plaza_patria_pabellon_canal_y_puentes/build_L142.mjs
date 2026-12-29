#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L142 — Plaza Patria Pabellón Canal y Puentes
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L142_plaza_patria_pabellon_canal_y_puentes.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPlazaPatriaCanalPuentes() {
  const scene = new GltfSceneBuilder("L142_Plaza_Patria_Pabellon_Canal_y_Puentes");

  const matConc = scene.addMaterial("Explanada_PlazaPatria_L142", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.82 });
  const matStone = scene.addMaterial("Fachada_PlazaPatria_L142", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72 });
  const matSteel = scene.addMaterial("Puentes_Velaria_Acero_L142", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matWater = scene.addMaterial("Canal_Atemajac_Agua_L142", { baseColorFactor: [0.44, 0.68, 0.60, 1], metallicFactor: 0.16, roughnessFactor: 0.08 });
  const matGlass = scene.addMaterial("Cristal_Pabellon_L142", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arbolado_Canal_L142", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Puentes_Ambar_L142", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic Zapopan/Guadalajara Border Mall Plaza Patria with the Atemajac Channel & Pedestrian Bridges: 68 x 20 x 52 m!

  // 1. Plaza_Plinth_And_Steps (Grounded 0.16m split mall plazas flanking the central landscaped Atemajac water channel!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbConc = grp.addPrimitive(matConc, "plazapatria_canal_banks");
    const mbWater = grp.addPrimitive(matWater, "plazapatria_atemajac_canal");
    mbConc.addBox(0, 0.04, 0, 68.0, 0.08, 52.0, colDark, { groundY: 0.0 });
    mbWater.addBox(0, 0.10, 0, 12.0, 0.08, 51.0, colJade, { groundY: 0.06 }); // Central Atemajac canal!
    for (const sx of [-20.0, 20.0]) {
      mbConc.addBox(sx, 0.32, 0, 28.0, 0.64, 51.2, colLight, { groundY: 0.0 });
      mbConc.addBox(sx - (sx > 0 ? 14.0 : -14.0), 0.38, 0, 0.45, 0.76, 51.4, colWhite, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Twin stepped contemporary Plaza Patria retail pavilions flanking the canal!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStone, "plazapatria_twin_pavilions");
    mb.addBox(-22.0, 7.6, -2.0, 18.0, 14.0, 38.0, colLight, { groundY: 0.64 });
    mb.addBox(22.0, 7.6, -2.0, 18.0, 14.0, 38.0, colStone, { groundY: 0.64 });
    mb.addBox(0, 11.4, -12.0, 28.0, 6.4, 16.0, colWhite, { groundY: 8.2 }); // Upper enclosed mall sky-gallery spanning canal!
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (THREE Arched Steel-and-Glass Pedestrian Canal Bridges + Rhythmic Facade Brise-Soleil Fins!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSteel = grp.addPrimitive(matSteel, "plazapatria_canal_bridges_and_fins");
    const mbConc = grp.addPrimitive(matConc, "plazapatria_bridge_decks");

    // 3 Sculpted pedestrian bridges spanning the central canal at Z = -2.0, +8.5, +19.0 m!
    for (const bz of [-2.0, 8.5, 19.0]) {
      mbConc.addBox(0, 0.72, bz, 14.4, 0.28, 4.4, colWhite, { groundY: 0.6 });
      for (const dz of [-2.1, 2.1]) {
        const pts = [];
        for (let s = 0; s <= 16; s++) {
          const u = s / 16, x = -7.0 + 14.0 * u;
          pts.push([x, 1.0 + 3.2 * Math.sin(Math.PI * u), bz + dz]);
        }
        mbSteel.addTube(pts, 0.14, 12, colJade, { groundY: 0.8 });
        for (let s = 2; s <= 14; s += 2) mbSteel.addTube([[pts[s][0], 0.85, bz + dz], pts[s]], 0.04, 8, colGold, { groundY: 0.8 });
      }
    }
    for (let z = -18; z <= 14; z += 2.2) {
      mbSteel.addBox(-12.6, 7.6, z, 0.62, 13.6, 0.18, colGold, { groundY: 0.7 });
      mbSteel.addBox(12.6, 7.6, z, 0.62, 13.6, 0.18, colDark, { groundY: 0.7 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "plazapatria_canal_front_glass");
    mbGlass.addBox(-12.9, 7.6, -2.0, 0.18, 13.0, 35.0, colDark, { groundY: 0.8 });
    mbGlass.addBox(12.9, 7.6, -2.0, 0.18, 13.0, 35.0, colDark, { groundY: 0.8 });
    mbGlass.addBox(0, 11.4, -3.9, 25.0, 5.4, 0.18, colDark, { groundY: 8.5 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "plazapatria_cornices");
    mb.addCorniceProfile(-22.0, 14.4, -2.0, 0, 0.78, null, colWhite, { wrapRect: [18.6, 38.6], height: 0.84, groundY: 14.0 });
    mb.addCorniceProfile(22.0, 14.4, -2.0, 0, 0.78, null, colWhite, { wrapRect: [18.6, 38.6], height: 0.84, groundY: 14.0 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Dramatic arched skylight velaria roof ribs spanning over the central canal pavilion to Y = 19.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSteel = grp.addPrimitive(matSteel, "plazapatria_velaria_arches_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "plazapatria_skylight_canopy");

    for (let z = -20; z <= 14; z += 4.2) {
      const pts = [];
      for (let s = 0; s <= 16; s++) {
        const u = s / 16, x = -14.0 + 28.0 * u;
        pts.push([x, 15.0 + 4.6 * Math.sin(Math.PI * u), z]);
      }
      mbSteel.addTube(pts, 0.16, 12, colWhite, { groundY: 14.5 });
    }
    mbGlass.addBox(0, 19.2, -3.0, 22.0, 0.12, 34.0, colWhite, { groundY: 18.0 });
    for (const sx of [-22, 22]) {
      mbSteel.addBox(sx, 15.4, -10.0, 5.4, 1.2, 3.2, colStone, { groundY: 14.8 });
      for (const hz of [-0.9, 0.9]) mbSteel.addRing(sx, 16.05, -10.0 + hz, 0.36, 0.48, 0.06, 18, colDark, { groundY: 15.8 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush green canal-side promenade trees + glowing warm bridge LED rails!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "plazapatria_canal_trees");
    const mbGlow = grp.addPrimitive(matGlow, "plazapatria_bridge_amber_leds");

    for (const [tx, tz, sd] of [
      [-9.5, 13.5, 1421], [9.5, 13.5, 1422], [-9.5, 3.0, 1423], [9.5, 3.0, 1424],
      [-28, 22, 1425], [28, 22, 1426], [-18, 22, 1427], [18, 22, 1428],
      [-28, -22, 1429], [28, -22, 1430], [-14, -23, 1431], [14, -23, 1432],
    ]) {
      mbBot.addTreeCluster(tx, 0.64, tz, 3, 1.3, 8.8, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (const bz of [-2.0, 8.5, 19.0]) {
      for (const dz of [-1.95, 1.95]) mbGlow.addBox(0, 1.15, bz + dz, 13.8, 0.08, 0.10, colAmber, { groundY: 1.0, aoStrength: 0.04 });
    }
    mbGlow.addBox(0, 14.4, -3.7, 20.0, 0.65, 0.18, colOrange, { groundY: 14.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L142_Root", children: childNodes, isRoot: true, extras: { shardId: "L142", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L142", title: "Plaza Patria Pabellon Canal y Puentes", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L142_plaza_patria_pabellon_canal_y_puentes.glb", builderScript: "build_L142.mjs",
    lat: 20.7118, lon: -103.3788, catedralOffsetM: [-3254.1, 0.0, -3883.9], yawDeg: 18.0,
    dimensionsM: { widthX: 68.0, heightY: 20.0, depthZ: 52.0 }, uiAccentHex: "#2D6A4F",
    parts: ["L142_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L142_plaza_patria_pabellon_canal_y_puentes.glb:", JSON.stringify(stats));
}

buildPlazaPatriaCanalPuentes();
