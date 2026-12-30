#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L134 — Parque Alcalde Lago y Acuario Pabellón
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L134_parque_alcalde_lago_y_acuario_pabellon.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildParqueAlcaldeLagoAcuario() {
  const scene = new GltfSceneBuilder("L134_Parque_Alcalde_Lago_y_Acuario_Pabellon");

  const matStone = scene.addMaterial("Andadores_ParqueAlcalde_L134", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matWood = scene.addMaterial("Muelle_Madera_Lago_L134", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.66 });
  const matWater = scene.addMaterial("Lago_ParqueAlcalde_L134", { baseColorFactor: [0.36, 0.62, 0.54, 1], metallicFactor: 0.16, roughnessFactor: 0.08 });
  const matSteel = scene.addMaterial("Techumbre_Acuario_Acero_L134", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28, doubleSided: true });
  const matGlass = scene.addMaterial("Fachada_Cristal_Acuario_L134", { baseColorFactor: [0.26, 0.25, 0.24, 1], metallicFactor: 0.30, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Bosque_ParqueAlcalde_L134", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Muelle_Ambar_L134", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colIvory = hexToLinear("#EAE1D2");
  const colSand = hexToLinear("#C8B398");
  const colCedar = hexToLinear("#8A5A3B");
  const colDark = hexToLinear("#46423D");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F0E8");

  const childNodes = [];
  // Iconic Guadalajara Parque Alcalde Artificial Boating Lake, Wooden Pier, Pedal Boats & Acuario Michin Wave Pavilion: 64 x 16 x 54 m!

  // 1. Plaza_Plinth_And_Steps (64x54m stone park esplanade + sunken emerald Parque Alcalde boating lake & stepped amphitheater quay!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbSt = grp.addPrimitive(matStone, "alcalde_lake_banks_and_steps");
    const mbWater = grp.addPrimitive(matWater, "alcalde_boating_lake");
    mbSt.addBox(0, 0.08, 0, 64.0, 0.16, 54.0, colIvory, { groundY: 0.0 });
    // Oval Boating Lake occupying the Southern & Eastern lake basin (0, +9.5 Z, 44 x 22 m)!
    mbWater.addBox(0, 0.17, 9.5, 44.0, 0.06, 22.0, colJade, { groundY: 0.16 });
    mbSt.addBox(0, 0.24, -2.0, 46.0, 0.28, 1.4, colSand, { groundY: 0.16 });
    mbSt.addBox(0, 0.24, 21.0, 46.0, 0.28, 1.4, colSand, { groundY: 0.16 });
    for (const sx of [-22.5, 22.5]) mbSt.addBox(sx, 0.24, 9.5, 1.4, 0.28, 24.4, colSand, { groundY: 0.16 });
    // Stepped lakeside stone amphitheater steps facing the water
    for (let s = 0; s < 3; s++) mbSt.addBox(0, 0.22 + s * 0.18, -3.2 - s * 0.72, 26.0, 0.18, 0.76, colWhite, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Contemporary Organic Curved Acuario Michin Exhibition Pavilion on the North Shore!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mbSt = grp.addPrimitive(matStone, "acuario_pavilion_volumes");
    mbSt.addBox(0, 5.4, -14.5, 38.0, 10.4, 16.0, colWhite, { groundY: 0.2 });
    mbSt.addCylinder(-19.0, 0.2, -14.5, 8.0, 8.0, 10.4, 28, colIvory, { groundY: 0.2 });
    mbSt.addCylinder(19.0, 0.2, -14.5, 8.0, 8.0, 10.4, 28, colIvory, { groundY: 0.2 });
    mbSt.addCylinder(0, 0.2, -8.0, 7.6, 7.6, 12.6, 32, colSand, { groundY: 0.2 }); // Cylindrical coral-reef entry rotunda!
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Timber Lakeside Boardwalk Pier + 4 Moored Pedal Boats + Rhythmic Pavilion Wave Ribs!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbWood = grp.addPrimitive(matWood, "lakeside_timber_pier_and_boats");
    const mbSteel = grp.addPrimitive(matSteel, "acuario_facade_ribs");

    // Wooden boardwalk pier projecting out into Parque Alcalde Lake (Z = -1.5..+12.5 m) with timber pilings & railings!
    mbWood.addBox(0, 0.42, 5.5, 4.4, 0.14, 14.0, colCedar, { groundY: 0.2 });
    for (let z = -0.5; z <= 12.0; z += 2.5) {
      for (const sx of [-2.05, 2.05]) mbWood.addCylinder(sx, 0.16, z, 0.12, 0.12, 1.25, 12, colDark, { groundY: 0.16 });
    }
    for (const sx of [-2.05, 2.05]) mbSteel.addTube([[sx, 1.28, -0.5], [sx, 1.28, 12.0]], 0.04, 10, colDark, { groundY: 1.2 });
    // 4 Colorful moored paddle/pedal boats floating gently alongside the pier!
    for (const [bx, bz, col] of [[-5.6, 4.5, colOrange], [-5.6, 9.5, colAmber], [5.6, 4.5, colIvory], [5.6, 9.5, colOrange]]) {
      mbWood.addSphere(bx, 0.34, bz, 0.85, 0.26, 1.65, 14, 20, col, { groundY: 0.2 });
      mbSteel.addBox(bx, 0.62, bz, 1.15, 0.08, 0.65, colDark, { groundY: 0.5 });
    }
    // 18 Sculptural curved bronze vertical wave ribs wrapping the Acuario facade
    for (let i = -8; i <= 8; i++) mbSteel.addBox(i * 2.2, 5.6, -6.2, 0.20, 10.6, 0.68, Math.abs(i) % 2 === 0 ? colCedar : colDark, { groundY: 0.3 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "acuario_panoramic_glazing");
    mbGlass.addBox(0, 5.6, -6.4, 36.0, 9.6, 0.18, colDark, { groundY: 0.5 });
    mbGlass.addCylinder(0, 0.4, -8.0, 7.72, 7.72, 11.4, 32, colDark, { capTop: false, capBottom: false, groundY: 0.4 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "acuario_cornice_trim");
    mb.addCorniceProfile(0, 10.4, -14.5, 0, 0.78, null, colWhite, { wrapRect: [38.8, 16.8], height: 0.84, groundY: 10.0 });
    mb.addRing(0, 12.6, -8.0, 7.4, 8.4, 0.72, 36, colWhite, { groundY: 12.2 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic Undulating Ocean-Wave Metallic Roof Canopy soaring over the Acuario Pavilion to Y = 15.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSteel = grp.addPrimitive(matSteel, "acuario_undulating_wave_roof");
    const segs = 24;
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs, u1 = (s + 1) / segs;
      const x0 = -24.0 + 48.0 * u0, x1 = -24.0 + 48.0 * u1;
      const y0 = 13.0 + 2.6 * Math.sin(u0 * Math.PI * 2.5), y1 = 13.0 + 2.6 * Math.sin(u1 * Math.PI * 2.5);
      mbSteel.addFlatQuad([x0, y0, -22.5], [x1, y1, -22.5], [x1, y1 + 0.6, -5.5], [x0, y0 + 0.6, -5.5], s % 2 === 0 ? colWhite : colIvory, { groundY: 11.0 });
    }
    mbSteel.addLathe(0, 13.1, -8.0, [[7.4, 0.0], [5.4, 1.4], [2.4, 2.3], [0.0, 2.6]], 32, colJade, { groundY: 13.0 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush Parque Alcalde Lakeside Trees, Illuminated Pier Bollards & Warm Aquarium Marquee!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "parque_alcalde_forest");
    const mbGlow = grp.addPrimitive(matGlow, "pier_and_acuario_amber_lights");

    for (const [tx, tz, sd] of [
      [-28, 22, 1341], [28, 22, 1342], [-28, 8, 1343], [28, 8, 1344],
      [-28, -6, 1345], [28, -6, 1346], [-28, -22, 1347], [28, -22, 1348],
      [-12, 24, 1349], [0, 24, 1350], [12, 24, 1351], [-12, -24, 1352], [12, -24, 1353],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.5, 9.4, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let z = 0; z <= 12; z += 3.0) {
      for (const sx of [-2.05, 2.05]) mbGlow.addSphere(sx, 1.42, z, 0.14, 0.16, 0.14, 10, 12, colAmber, { groundY: 1.2, aoStrength: 0.04 });
    }
    mbGlow.addBox(0, 11.2, -0.2, 14.0, 0.72, 0.18, colOrange, { groundY: 10.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L134_Root", children: childNodes, isRoot: true, extras: { shardId: "L134", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L134", title: "Parque Alcalde Lago y Acuario Pabellon", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L134_parque_alcalde_lago_y_acuario_pabellon.glb", builderScript: "build_L134.mjs",
    lat: 20.6924, lon: -103.3568, catedralOffsetM: [-966.9, 0.0, -1736.0], yawDeg: 0.0,
    dimensionsM: { widthX: 64.0, heightY: 16.0, depthZ: 54.0 }, uiAccentHex: "#FF6B00",
    parts: ["L134_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L134_parque_alcalde_lago_y_acuario_pabellon.glb:", JSON.stringify(stats));
}

buildParqueAlcaldeLagoAcuario();
