#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L125 — El Parián de Tlaquepaque Kiosco y Portales
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L125_el_parian_de_tlaquepaque_kiosco_y_portales.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildElParianTlaquepaque() {
  const scene = new GltfSceneBuilder("L125_El_Parian_de_Tlaquepaque_Kiosco_y_Portales");

  const matCantera = scene.addMaterial("Portales_Parian_L125", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTile = scene.addMaterial("Tejas_Y_Cupula_Parian_L125", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.66, doubleSided: true });
  const matIron = scene.addMaterial("Kiosco_Herreria_Parian_L125", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matWood = scene.addMaterial("Mesas_Cantinas_Parian_L125", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.68 });
  const matBot = scene.addMaterial("Jardin_Mariachi_Parian_L125", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Guirnaldas_Y_Faroles_Parian_L125", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colOchre = hexToLinear("#E6C79C");
  const colTerra = hexToLinear("#C8643C");
  const colCrimson = hexToLinear("#9E3B2B");
  const colDark = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colIvory = hexToLinear("#F4EBDC");

  const childNodes = [];
  // World-famous 1878 El Parián de Tlaquepaque — Historic Square Cantina Portales & Central Porfirian Mariachi Kiosco: 68 x 16 x 68 m!

  // 1. Plaza_Plinth_And_Steps (Grounded 68x68m Tlaquepaque plaza block + stepped octagonal bandstand kiosco plinth at center!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matCantera, "parian_plaza_and_kiosco_base");
    mb.addBox(0, 0.08, 0, 68.0, 0.16, 68.0, colOchre, { groundY: 0.0 });
    mb.addBox(0, 0.24, 0, 62.0, 0.16, 62.0, colIvory, { groundY: 0.16 });
    // Central octagonal Porfirian Mariachi Kiosco masonry stage plinth (Y = 0.32 -> 2.12 m) + 4 cardinal stairs!
    mb.addCylinder(0, 0.32, 0, 7.6, 7.4, 1.80, 8, colTerra, { phase: Math.PI / 8, groundY: 0.32 });
    for (let s = 0; s < 6; s++) {
      const sy = 0.44 + s * 0.28, d = 9.4 - s * 0.35;
      mb.addBox(0, sy, d, 3.6, 0.28, 0.42, colIvory, { groundY: 0.32 });
      mb.addBox(0, sy, -d, 3.6, 0.28, 0.42, colIvory, { groundY: 0.32 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Four symmetrical 1878 perimeter cantina pavilion wings framing the vast central mariachi patio!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matCantera, "parian_four_cantina_wings");
    // Four perimeter wings at X/Z = ±26.5 m with wide central open 9m arch entrances on all 4 cardinal sides!
    for (const sz of [-26.5, 26.5]) {
      mb.addBox(-17.5, 3.6, sz, 24.0, 6.4, 6.4, colTerra, { groundY: 0.32 });
      mb.addBox(17.5, 3.6, sz, 24.0, 6.4, 6.4, colTerra, { groundY: 0.32 });
      mb.addBox(0, 5.4, sz, 11.4, 2.8, 6.4, colCrimson, { groundY: 4.0 });
    }
    for (const sx of [-26.5, 26.5]) {
      mb.addBox(sx, 3.6, -15.5, 6.4, 6.4, 16.0, colOchre, { groundY: 0.32 });
      mb.addBox(sx, 3.6, 15.5, 6.4, 6.4, 16.0, colOchre, { groundY: 0.32 });
      mb.addBox(sx, 5.4, 0, 6.4, 2.8, 15.2, colCrimson, { groundY: 4.0 });
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Continuous 4-sided 1878 Interior & Exterior Cantina Portales Arches — 64 arches total!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mb = grp.addPrimitive(matCantera, "parian_perimeter_portales");
    // Interior patio ring portales at ±21.5 m & Exterior street portales at ±30.2 m!
    for (const sz of [-21.5, 21.5, -30.2, 30.2]) {
      mb.addArcadeRow(-16.5, 0.32, sz, 5, 4.4, 4.8, 0.95, 0.56, colIvory, { segs: 12, groundY: 0.32 });
      mb.addArcadeRow(16.5, 0.32, sz, 5, 4.4, 4.8, 0.95, 0.56, colIvory, { segs: 12, groundY: 0.32 });
    }
    for (const sx of [-21.5, 21.5, -30.2, 30.2]) {
      mb.addArcadeRow(sx, 0.32, -14.5, 4, 4.2, 4.8, 0.95, 0.56, colIvory, { yaw: Math.PI * 0.5, segs: 12, groundY: 0.32 });
      mb.addArcadeRow(sx, 0.32, 14.5, 4, 4.2, 4.8, 0.95, 0.56, colIvory, { yaw: Math.PI * 0.5, segs: 12, groundY: 0.32 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Iconic Ornate Cast-Iron Porfirian Central Mariachi Kiosco Columns & Filigree Balustrade!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbIron = grp.addPrimitive(matIron, "porfirian_kiosco_ironwork");
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const kx = 6.6 * Math.cos(a), kz = 6.6 * Math.sin(a);
      mbIron.addCylinder(kx, 2.12, kz, 0.16, 0.14, 5.4, 14, colJade, { groundY: 2.12 });
      // Ornate wrought-iron perimeter railing between octagonal kiosco columns
      const aN = (TAU * (k + 1)) / 8 + Math.PI / 8;
      mbIron.addTube([[kx, 3.15, kz], [6.6 * Math.cos(aN), 3.15, 6.6 * Math.sin(aN)]], 0.04, 8, colDark, { groundY: 3.0 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Carved colonial roofline cornices & Tlaquepaque terracotta roof urns around entire square!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matCantera, "parian_square_cornices");
    mb.addCorniceProfile(0, 6.6, 0, 0, 0.72, null, colIvory, { wrapRect: [61.2, 61.2], height: 0.78, groundY: 6.2 });
    mb.addCorniceProfile(0, 6.4, 0, 0, 0.56, null, colIvory, { wrapRect: [43.6, 43.6], height: 0.62, groundY: 6.2 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Soaring 15.8m Scalloped Porfirian Kiosco Ogee Dome + Terracotta Barrel-Tile Perimeter Roofs!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbTile = grp.addPrimitive(matTile, "parian_kiosco_dome_and_tejas");
    const mbIron = grp.addPrimitive(matIron, "kiosco_crown_spire");

    // Iconic tiered Porfirian ogee bandstand cupola crowning center of El Parián (Y = 7.5 -> 15.6 m!)
    mbTile.addLathe(0, 7.5, 0, [[7.6, 0.0], [7.2, 0.9], [5.8, 2.4], [4.2, 4.2], [1.8, 6.0], [0.5, 7.0], [0.0, 7.6]], 32, colJade, { groundY: 7.5 });
    mbIron.addCylinder(0, 14.8, 0, 0.14, 0.05, 1.2, 12, colAmber, { groundY: 14.5 });
    // Pitched clay barrel-tile roofs crowning North & South cantina pavilions
    for (const sz of [-26.5, 26.5]) {
      mbTile.addPitchedTileRoof(-17.5, 6.8, sz, 24.4, 1.65, 7.0, colTerra, { ridgeAlong: "x", maxCourses: 22, groundY: 6.6 });
      mbTile.addPitchedTileRoof(17.5, 6.8, sz, 24.4, 1.65, 7.0, colTerra, { ridgeAlong: "x", maxCourses: 22, groundY: 6.6 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush Parián Courtyard Laurels, Cantina Dining Tables & Festive Overhead Mariachi String Lights!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "parian_courtyard_trees");
    const mbWood = grp.addPrimitive(matWood, "parian_cantina_tables_chairs");
    const mbGlow = grp.addPrimitive(matGlow, "parian_festive_lights");

    for (const [tx, tz, sd] of [
      [-14, -14, 1251], [14, -14, 1252], [-14, 14, 1253], [14, 14, 1254],
      [-15, 0, 1255], [15, 0, 1256], [0, -15, 1257], [0, 15, 1258],
    ]) {
      mbBot.addTreeCluster(tx, 0.32, tz, 2, 1.3, 8.6, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 11, canopyLonSegs: 14 });
    }
    // 16 Cantina tables with striped patio umbrellas arranged around the Mariachi patio!
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const mx = 11.2 * Math.cos(a), mz = 11.2 * Math.sin(a);
      mbWood.addCylinder(mx, 0.32, mz, 0.16, 0.05, 0.76, 10, colDark, { groundY: 0.32 });
      mbWood.addCylinder(mx, 1.08, mz, 0.56, 0.56, 0.06, 16, colTerra, { groundY: 1.0 });
      mbGlow.addSphere(mx, 5.4, mz, 0.18, 0.22, 0.18, 10, 12, k % 2 === 0 ? colOrange : colAmber, { groundY: 5.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L125_Root", children: childNodes, isRoot: true, extras: { shardId: "L125", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L125", title: "El Parian de Tlaquepaque Kiosco y Portales", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L125_el_parian_de_tlaquepaque_kiosco_y_portales.glb", builderScript: "build_L125.mjs",
    lat: 20.6396, lon: -103.3114, catedralOffsetM: [3753.1, 0.0, 4109.7], yawDeg: 0.0,
    dimensionsM: { widthX: 68.0, heightY: 16.0, depthZ: 68.0 }, uiAccentHex: "#FF6B00",
    parts: ["L125_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L125_el_parian_de_tlaquepaque_kiosco_y_portales.glb:", JSON.stringify(stats));
}

buildElParianTlaquepaque();
