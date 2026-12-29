#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L85 — Parque Italia Providencia Kiosco y Andador
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L85_parque_italia_providencia_kiosco_y_andador.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildParqueItaliaProvidencia() {
  const scene = new GltfSceneBuilder("L85_Parque_Italia_Providencia_Kiosco_y_Andador");

  const matStone = scene.addMaterial("Andador_Cantera_ParqueItalia_L85", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matGrass = scene.addMaterial("Prados_ParqueItalia_L85", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.90 });
  const matIron = scene.addMaterial("Kiosco_Herreria_L85", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matWood = scene.addMaterial("Bancas_Pergola_Madera_L85", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72 });
  const matBot = scene.addMaterial("Jacarandas_Primaveras_L85", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_ParqueItalia_Ambar_L85", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colIvory = hexToLinear("#EAE1D2");
  const colSand = hexToLinear("#C8B398");
  const colCedar = hexToLinear("#8A5A3B");
  const colDark = hexToLinear("#46423D");
  const colJade = hexToLinear("#2D6A4F");
  const colGrass = hexToLinear("#4E8258");
  const colAmber = hexToLinear("#FFB74D");
  const colJacaranda = hexToLinear("#8B5E99");
  const colPrimavera = hexToLinear("#E8B430");

  const childNodes = [];
  // Beloved Providencia Parque Italia circular jogging andador, sculpted gazebo kiosco & shaded botanical park: 48 x 12 x 48 m!

  // 1. Plaza_Plinth_And_Steps (0.16m raised park perimeter curb + lush lawn quadrants + radial flagstone andador paths!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbSt = grp.addPrimitive(matStone, "parque_italia_andadores");
    const mbGrass = grp.addPrimitive(matGrass, "parque_italia_lawns");

    mbSt.addBox(0, 0.08, 0, 48.0, 0.16, 48.0, colIvory, { groundY: 0.0 });
    mbGrass.addBox(0, 0.18, 0, 44.0, 0.08, 44.0, colGrass, { groundY: 0.14 });
    // Central paved octagonal kiosco plaza + circular perimeter jogging track + 4 radial stone promenades!
    mbSt.addCylinder(0, 0.16, 0, 10.5, 10.5, 0.14, 36, colIvory, { groundY: 0.16 });
    mbSt.addRing(0, 0.16, 0, 17.5, 20.5, 0.12, 48, colSand, { groundY: 0.16 });
    mbSt.addBox(0, 0.23, 0, 4.4, 0.12, 46.0, colIvory, { groundY: 0.16 });
    mbSt.addBox(0, 0.23, 0, 46.0, 0.12, 4.4, colIvory, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Elevated Octagonal Masonry & Brick Parque Italia Bandstand Kiosco Base!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStone, "kiosco_octagonal_plinth");
    mb.addCylinder(0, 0.28, 0, 5.8, 5.6, 1.45, 8, colSand, { phase: Math.PI / 8, groundY: 0.28 });
    for (let s = 0; s < 5; s++) {
      mb.addBox(0, 0.36 + s * 0.26, 7.2 - s * 0.32, 3.0, 0.26, 0.36, colIvory, { groundY: 0.28 });
      mb.addBox(0, 0.36 + s * 0.26, -7.2 + s * 0.32, 3.0, 0.26, 0.36, colIvory, { groundY: 0.28 });
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (8 Ornate Cast-Iron Kiosco Columns, Scrollwork Brackets & Wrought-Iron Balustrade!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbIron = grp.addPrimitive(matIron, "kiosco_columns_and_filigree");
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8, aN = (TAU * (k + 1)) / 8 + Math.PI / 8;
      const kx = 5.0 * Math.cos(a), kz = 5.0 * Math.sin(a);
      mbIron.addCylinder(kx, 1.72, kz, 0.14, 0.12, 4.4, 16, colJade, { groundY: 1.72 });
      mbIron.addTube([[kx, 2.75, kz], [5.0 * Math.cos(aN), 2.75, 5.0 * Math.sin(aN)]], 0.036, 10, colDark, { groundY: 2.5 });
      mbIron.addTube([[kx, 5.85, kz], [5.0 * Math.cos(aN), 5.85, 5.0 * Math.sin(aN)]], 0.042, 10, colJade, { groundY: 5.5 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Timber & Steel Shaded Park Pergola Pavilions along North & South Andadores!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbWood = grp.addPrimitive(matWood, "park_timber_pergolas");
    const mbIron = grp.addPrimitive(matIron, "pergola_steel_columns");
    for (const pz of [-15.2, 15.2]) {
      for (const sx of [-4.2, 4.2]) {
        for (const dz of [-1.4, 1.4]) mbIron.addCylinder(sx, 0.28, pz + dz, 0.10, 0.10, 3.4, 12, colDark, { groundY: 0.28 });
      }
      for (let i = -6; i <= 6; i++) mbWood.addBox(i * 0.72, 3.72, pz, 0.12, 0.20, 3.4, colCedar, { groundY: 3.5 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Sculpted octagonal kiosco frieze ring & park edge garden curbs!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "kiosco_frieze_and_curbs");
    mb.addRing(0, 6.0, 0, 4.9, 5.5, 0.42, 8, colIvory, { phase: Math.PI / 8, groundY: 5.8 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Scalloped emerald-green copper Kiosco Ogee Cupola & Golden Finial Spire rising to Y = 11.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbIron = grp.addPrimitive(matIron, "kiosco_copper_dome_spire");
    mbIron.addLathe(0, 6.3, 0, [[5.9, 0.0], [5.4, 0.8], [4.0, 2.0], [2.4, 3.4], [0.8, 4.5], [0.12, 5.2], [0.0, 5.5]], 32, colJade, { groundY: 6.2 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Dense Lush Providencia Parque Italia Canopy — Jacarandas, Primaveras & Ficus + Timber Benches & Warm Lanterns!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "parque_italia_urban_forest");
    const mbWood = grp.addPrimitive(matWood, "parque_italia_benches");
    const mbIron = grp.addPrimitive(matIron, "parque_italia_lanterns");
    const mbGlow = grp.addPrimitive(matGlow, "parque_italia_lantern_globes");

    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12 + Math.PI / 12;
      const tx = 14.5 * Math.cos(a), tz = 14.5 * Math.sin(a);
      const col = k % 3 === 0 ? colJacaranda : k % 3 === 1 ? colPrimavera : colJade;
      mbBot.addTreeCluster(tx, 0.22, tz, 3, 1.5, 9.6, colDark, col, { seed: 8501 + k * 29, canopyLatSegs: 12, canopyLonSegs: 16 });
      // Timber-and-iron park bench & warm lantern along circular jogging path!
      const bx = 11.4 * Math.cos(a), bz = 11.4 * Math.sin(a);
      mbWood.addBox(bx, 0.68, bz, 0.62, 0.10, 2.2, colCedar, { yaw: -a, groundY: 0.28 });
      mbIron.addLathe(17.2 * Math.cos(a), 0.28, 17.2 * Math.sin(a), [[0.16, 0.0], [0.09, 4.2], [0.16, 4.4]], 12, colDark, { groundY: 0.28 });
      mbGlow.addSphere(17.2 * Math.cos(a), 4.78, 17.2 * Math.sin(a), 0.20, 0.24, 0.20, 10, 14, colAmber, { groundY: 4.2, aoStrength: 0.04 });
    }
    mbGlow.addSphere(0, 5.4, 0, 0.34, 0.38, 0.34, 12, 16, colAmber, { groundY: 5.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L85_Root", children: childNodes, isRoot: true, extras: { shardId: "L85", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L85", title: "Parque Italia Providencia Kiosco y Andador", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L85_parque_italia_providencia_kiosco_y_andador.glb", builderScript: "build_L85.mjs",
    lat: 20.6958, lon: -103.3834, catedralOffsetM: [-3732.3, 0.0, -2112.4], yawDeg: 0.0,
    dimensionsM: { widthX: 48.0, heightY: 12.0, depthZ: 48.0 }, uiAccentHex: "#D8914E",
    parts: ["L85_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L85_parque_italia_providencia_kiosco_y_andador.glb:", JSON.stringify(stats));
}

buildParqueItaliaProvidencia();
