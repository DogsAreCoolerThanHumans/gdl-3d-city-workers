#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L117 — Biblioteca Pública Juan José Arreola Torre
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L117_biblioteca_publica_juan_jose_arreola_torre.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildBibliotecaJuanJoseArreola() {
  const scene = new GltfSceneBuilder("L117_Biblioteca_Publica_Juan_Jose_Arreola_Torre");

  const matConc = scene.addMaterial("Concreto_Aparente_Arreola_L117", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.74 });
  const matBronze = scene.addMaterial("Celosia_Bronce_Arreola_L117", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.26 });
  const matGlass = scene.addMaterial("Cristal_Lectura_Arreola_L117", { baseColorFactor: [0.26, 0.25, 0.24, 1], metallicFactor: 0.30, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Jardin_CCU_Arreola_L117", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Biblioteca_Ambar_L117", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic CCU Zapopan UdeG Biblioteca Pública del Estado de Jalisco "Juan José Arreola": 58 x 34 x 48 m!

  // 1. Plaza_Plinth_And_Steps (Monumental stepped civic CCU Zapopan stone plaza & grand outdoor reading stairs!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "arreola_civic_plaza_016m");
    mb.addBox(0, 0.02, 0, 58.0, 0.04, 48.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 56.0, 0.16, 46.0, colLight, { groundY: 0.0 });
    for (let s = 0; s < 6; s++) mb.addBox(0, 0.24 + s * 0.16, 19.5 - s * 0.75, 28.0, 0.16, 0.80, colWhite, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Monolithic horizontal 3-story Historic Collection Wing + Soaring 9-story Contemporary Library Reading Tower!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matConc, "arreola_podium_and_book_tower");
    // Broad 3-story cultural podium & auditorium wing
    mb.addBox(0, 6.2, -3.5, 46.0, 11.4, 28.0, colLight, { groundY: 0.5 });
    // Iconic towering 8-story contemporary reading/archive slab tower rising to Y = 31.8 m!
    for (let fl = 0; fl < 6; fl++) {
      const fy = 14.8 + fl * 3.4;
      mb.addBox(-4.0, fy, -6.0, 32.0, 0.52, 18.6, fl % 2 === 0 ? colWhite : colStone, { groundY: fy });
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Signature Biblioteca Arreola rhythmic vertical warm-bronze solar louver fins & dramatic cantilevered reading bay!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbBronze = grp.addPrimitive(matBronze, "arreola_bronze_solar_louvers");
    const mbConc = grp.addPrimitive(matConc, "arreola_cantilever_portal");

    // 25 Tall vertical bronze sun-shading book-spine fins across North & South tower elevations!
    for (let i = -10; i <= 10; i++) {
      for (const sz of [3.6, -15.6]) mbBronze.addBox(-4.0 + i * 1.5, 22.0, sz, 0.18, 19.6, 0.72, Math.abs(i) % 3 === 0 ? colGold : colDark, { groundY: 12.0 });
    }
    // Monumental cantilevered entrance canopy & colonnade piers
    mbConc.addBox(0, 5.8, 12.8, 32.0, 0.72, 6.8, colWhite, { groundY: 5.2 });
    for (const sx of [-13, -5, 5, 13]) mbConc.addCylinder(sx, 0.5, 14.8, 0.42, 0.36, 5.3, 18, colStone, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "arreola_reading_hall_glass");
    mbGlass.addBox(-4.0, 22.0, -6.0, 30.6, 19.8, 17.6, colDark, { groundY: 12.0 });
    mbGlass.addBox(0, 6.2, 10.6, 42.0, 10.2, 0.18, colDark, { groundY: 0.8 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "arreola_architectural_cornices");
    mb.addCorniceProfile(0, 11.6, -3.5, 0, 0.78, null, colWhite, { wrapRect: [46.6, 28.6], height: 0.84, groundY: 11.2 });
    mb.addCorniceProfile(-4.0, 31.6, -6.0, 0, 0.88, null, colWhite, { wrapRect: [32.8, 19.4], height: 0.96, groundY: 31.0 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Sawtooth daylight roof lantern + rooftop climate-controlled archival chillers to Y = 34.0 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbConc = grp.addPrimitive(matConc, "arreola_rooftop_lantern");
    const mbBronze = grp.addPrimitive(matBronze, "arreola_rooftop_hvac");
    mbConc.addBox(-4.0, 33.1, -6.0, 18.0, 1.8, 8.5, colStone, { groundY: 32.0 });
    for (const sx of [-16.0, 8.0]) {
      mbBronze.addBox(sx, 32.6, -6.0, 3.2, 1.15, 2.4, colWhite, { groundY: 32.0 });
      mbBronze.addRing(sx, 33.22, -6.0, 0.36, 0.48, 0.06, 18, colDark, { groundY: 33.0 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (CCU Zapopan landscaped groves, reading plaza bollards & glowing warm facade ribs!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "arreola_ccu_groves");
    const mbBronze = grp.addPrimitive(matBronze, "arreola_plaza_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "arreola_amber_crown_and_sign");

    for (const [tx, tz, sd] of [
      [-24, 18, 1171], [-14, 18, 1172], [14, 18, 1173], [24, 18, 1174],
      [-25, 2, 1175], [25, 2, 1176], [-25, -14, 1177], [25, -14, 1178],
      [-12, -20, 1179], [0, -20, 1180], [12, -20, 1181],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.5, 9.4, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let x = -22; x <= 22; x += 4.4) {
      if (Math.abs(x) < 6) continue;
      mbBronze.addLathe(x, 0.16, 21.8, [[0.10, 0.0], [0.085, 0.86], [0.0, 0.94]], 16, colDark, { groundY: 0.16 });
      mbGlow.addRing(x, 0.72, 21.8, 0.08, 0.09, 0.08, 16, colAmber, { groundY: 0.7, aoStrength: 0.04 });
    }
    mbGlow.addBox(-4.0, 32.0, 3.8, 24.0, 0.56, 0.18, colOrange, { groundY: 31.5, aoStrength: 0.04 });
    mbGlow.addBox(0, 6.0, 16.3, 18.0, 0.42, 0.14, colAmber, { groundY: 5.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L117_Root", children: childNodes, isRoot: true, extras: { shardId: "L117", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L117", title: "Biblioteca Publica Juan Jose Arreola Torre", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L117_biblioteca_publica_juan_jose_arreola_torre.glb", builderScript: "build_L117.mjs",
    lat: 20.7392, lon: -103.3824, catedralOffsetM: [-3628.4, 0.0, -6917.5], yawDeg: 0.0,
    dimensionsM: { widthX: 58.0, heightY: 34.0, depthZ: 48.0 }, uiAccentHex: "#D8914E",
    parts: ["L117_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L117_biblioteca_publica_juan_jose_arreola_torre.glb:", JSON.stringify(stats));
}

buildBibliotecaJuanJoseArreola();
