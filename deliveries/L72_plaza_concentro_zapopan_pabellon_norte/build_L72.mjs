#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L72 — Plaza Concentro Zapopan Pabellón Norte
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L72_plaza_concentro_zapopan_pabellon_norte.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPlazaConcentroNorte() {
  const scene = new GltfSceneBuilder("L72_Plaza_Concentro_Zapopan_Pabellon_Norte");

  const matConc = scene.addMaterial("Explanada_Concentro_L72", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStone = scene.addMaterial("Fachada_Concentro_L72", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72 });
  const matSteel = scene.addMaterial("Estructura_Pabellon_L72", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Cristal_Showrooms_L72", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Concentro_L72", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Acentos_Concentro_Ambar_L72", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic Av. Vallarta & Periférico Zapopan Plaza Concentro North Pavilion: 56 x 48 m (-28..+28 X, -24..+24 Z), height 15.8 m

  // 1. Plaza_Plinth_And_Steps (0.16m raised plaza deck + beveled curbs + tactile entry ramps!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "concentro_plaza_016m");
    const mbGlow = grp.addPrimitive(matGlow, "concentro_tactile_strips");
    mb.addBox(0, 0.02, 0, 56.0, 0.04, 48.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, -1.5, 54.0, 0.16, 42.0, colLight, { groundY: 0.0 });
    mb.addBox(0, 0.085, 19.52, 54.4, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const rx of [-18, 0, 18]) {
      mb.addFlatQuad([rx - 1.8, 0.04, 21.0], [rx + 1.8, 0.04, 21.0], [rx + 1.8, 0.168, 19.2], [rx - 1.8, 0.168, 19.2], colWhite, { groundY: 0.0 });
      mbGlow.addBox(rx, 0.168, 18.8, 3.2, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Multi-volume contemporary Zapopan commercial & design-showroom pavilion!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStone, "concentro_showroom_volumes");
    mb.addBox(-14.5, 5.8, -4.5, 19.0, 11.2, 26.0, colLight, { groundY: 0.16 });
    mb.addBox(14.5, 5.8, -4.5, 19.0, 11.2, 26.0, colLight, { groundY: 0.16 });
    mb.addBox(0, 7.2, -6.0, 14.0, 14.0, 24.0, colStone, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Double-height architectural steel-and-bronze louvered showroom facade + cantilevered entry canopy!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSteel = grp.addPrimitive(matSteel, "concentro_louvers_and_canopy");
    for (let i = -11; i <= 11; i++) mbSteel.addBox(i * 2.1, 6.2, 9.2, 0.22, 11.4, 0.72, Math.abs(i) % 3 === 0 ? colGold : colDark, { groundY: 0.4 });
    mbSteel.addBox(0, 5.6, 13.0, 22.0, 0.48, 7.2, colDark, { groundY: 5.2 });
    for (const sx of [-9.0, -3.0, 3.0, 9.0]) mbSteel.addCylinder(sx, 0.16, 15.8, 0.26, 0.22, 5.4, 16, colDark, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "concentro_showroom_glass");
    const mbSteel = grp.addPrimitive(matSteel, "concentro_curtain_mullions");
    mbGlass.addBox(0, 6.2, 8.6, 46.0, 11.0, 0.18, colDark, { groundY: 0.4 });
    for (let y = 3.2; y <= 10.0; y += 3.2) mbSteel.addBox(0, y, 8.76, 46.4, 0.16, 0.24, colDark, { groundY: y });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "concentro_cornices");
    mb.addCorniceProfile(-14.5, 11.0, -4.5, 0, 0.72, null, colWhite, { wrapRect: [19.6, 26.6], height: 0.78, groundY: 10.6 });
    mb.addCorniceProfile(14.5, 11.0, -4.5, 0, 0.72, null, colWhite, { wrapRect: [19.6, 26.6], height: 0.78, groundY: 10.6 });
    mb.addCorniceProfile(0, 13.8, -6.0, 0, 0.85, null, colWhite, { wrapRect: [14.6, 24.6], height: 0.92, groundY: 13.4 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Sawtooth sculptural skylight monitor + solar arrays + HVAC!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSt = grp.addPrimitive(matStone, "concentro_azotea_deck");
    const mbSteel = grp.addPrimitive(matSteel, "concentro_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "concentro_skylight_monitors");

    for (const cx of [-14.5, 14.5]) {
      mbSt.addBox(cx, 11.42, -4.5, 18.4, 0.12, 25.4, colWhite, { groundY: 11.2 });
      mbGlass.addLathe(cx, 11.6, -2.0, [[2.6, 0.0], [1.7, 0.85], [0.0, 1.45]], 4, colWhite, { phase: Math.PI / 4, groundY: 11.5 });
      mbSteel.addBox(cx, 12.1, -12.5, 4.8, 1.15, 2.8, colStone, { groundY: 11.4 });
      for (const hx of [-1.4, 1.4]) mbSteel.addRing(cx + hx, 12.7, -12.5, 0.36, 0.48, 0.06, 18, colDark, { groundY: 12.5 });
    }
    mbGlass.addBox(0, 14.8, -6.0, 9.6, 1.25, 14.0, colWhite, { groundY: 14.0 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush Zapopan perimeter grove + glowing Concentro pylon & warm marquee!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "concentro_plaza_trees");
    const mbSteel = grp.addPrimitive(matSteel, "concentro_pylon_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "concentro_amber_accents");

    for (const [tx, tz, sd] of [
      [-24, 16, 7201], [-14, 16, 7202], [14, 16, 7203], [24, 16, 7204],
      [-25, 2, 7205], [25, 2, 7206], [-25, -14, 7207], [25, -14, 7208],
      [-12, -20, 7209], [0, -20, 7210], [12, -20, 7211],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 2, 1.4, 9.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    mbSteel.addBox(21.5, 7.6, 17.5, 2.8, 14.8, 1.4, colDark, { groundY: 0.16 });
    mbGlow.addBox(21.5, 12.6, 17.5, 2.2, 3.2, 1.56, colOrange, { groundY: 11.0, aoStrength: 0.04 });
    mbGlow.addBox(0, 5.85, 16.65, 16.0, 0.48, 0.14, colAmber, { groundY: 5.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L72_Root", children: childNodes, isRoot: true, extras: { shardId: "L72", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L72", title: "Plaza Concentro Zapopan Pabellon Norte", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L72_plaza_concentro_zapopan_pabellon_norte.glb", builderScript: "build_L72.mjs",
    lat: 20.6812, lon: -103.4352, catedralOffsetM: [-9117.7, 0.0, -496.0], yawDeg: 12.0,
    dimensionsM: { widthX: 56.0, heightY: 16.0, depthZ: 48.0 }, uiAccentHex: "#D8914E",
    parts: ["L72_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L72_plaza_concentro_zapopan_pabellon_norte.glb:", JSON.stringify(stats));
}

buildPlazaConcentroNorte();
