#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L137 — Monumento a los Niños Héroes Chapultepec Plazoleta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L137_monumento_a_los_ninos_heroes_chapultepec_plazo.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildChapultepecPlazoleta() {
  const scene = new GltfSceneBuilder("L137_Monumento_Ninos_Heroes_Chapultepec_Plazoleta");

  const matStone = scene.addMaterial("Cantera_Plazoleta_L137", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matBronze = scene.addMaterial("Escultura_Bronce_Plazoleta_L137", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.26 });
  const matWater = scene.addMaterial("Espejo_Agua_Plazoleta_L137", { baseColorFactor: [0.46, 0.70, 0.62, 1], metallicFactor: 0.16, roughnessFactor: 0.08 });
  const matBot = scene.addMaterial("Jacarandas_Plazoleta_L137", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Plazoleta_Ambar_L137", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCream = hexToLinear("#E3D4BE");
  const colSand = hexToLinear("#C48A5A");
  const colTerra = hexToLinear("#7E3F2B");
  const colDark = hexToLinear("#3B3734");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colIvory = hexToLinear("#F2E8D8");
  const colAmber = hexToLinear("#FFB74D");
  const colJacaranda = hexToLinear("#8B5E99");

  const childNodes = [];
  // Iconic Chapultepec & Niños Héroes Civic Amphitheater Plazoleta, Pergola Pavilion & Reflecting Fountain: 48 x 14 x 48 m!

  // 1. Plaza_Plinth_And_Steps (0.16m raised cantera plazoleta + semicircular stepped amphitheater & reflecting water court!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbSt = grp.addPrimitive(matStone, "plazoleta_terraced_amphitheater");
    const mbWater = grp.addPrimitive(matWater, "plazoleta_reflecting_pool");
    mbSt.addBox(0, 0.08, 0, 48.0, 0.16, 48.0, colCream, { groundY: 0.0 });
    for (let s = 0; s < 4; s++) mbSt.addCylinder(0, 0.16 + s * 0.22, 0, 15.5 - s * 1.1, 15.3 - s * 1.1, 0.22, 48, s % 2 === 0 ? colIvory : colCream, { groundY: 0.16 });
    mbSt.addRing(0, 0.96, 0, 6.2, 7.0, 0.48, 40, colSand, { groundY: 0.9 });
    mbWater.addCylinder(0, 1.32, 0, 6.18, 6.18, 0.08, 40, colJade, { groundY: 0.9 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Semicircular Neoclassical Commemorative Exedra Colonnade Pavilion rising to Y = 11.8 m!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mbSt = grp.addPrimitive(matStone, "plazoleta_commemorative_exedra");
    // Curved 180-degree civic monument backdrop exedra wall at radius 11.5 m along North arc
    const segs = 16;
    for (let s = 0; s < segs; s++) {
      const a0 = Math.PI + (Math.PI * s) / segs, a1 = Math.PI + (Math.PI * (s + 1)) / segs;
      const aMid = (a0 + a1) * 0.5;
      mbSt.addBox(11.4 * Math.cos(aMid), 3.6, 11.4 * Math.sin(aMid), 2.4, 5.4, 0.85, colIvory, { yaw: -aMid + Math.PI * 0.5, groundY: 0.9 });
    }
    // Central sculptural stone obelisk memorial stele inside reflecting pool (Y = 1.0 -> 13.6 m!)
    mbSt.addLathe(0, 1.0, 0, [[2.6, 0.0], [2.2, 2.4], [1.4, 10.6], [0.85, 12.2], [0.0, 12.8]], 8, colIvory, { phase: Math.PI / 8, groundY: 1.0 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (14 Fluted Ionic exedra columns + curved overhead timber-and-stone pergola beams!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSt = grp.addPrimitive(matStone, "plazoleta_exedra_columns");
    const mbBronze = grp.addPrimitive(matBronze, "plazoleta_bronze_wreaths");
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI + (Math.PI * k) / 12;
      mbSt.addCylinder(9.6 * Math.cos(a), 0.96, 9.6 * Math.sin(a), 0.34, 0.28, 6.2, 18, colIvory, { flutes: 12, fluteDepth: 0.06, groundY: 0.96 });
      if (k % 2 === 0) mbBronze.addRing(10.8 * Math.cos(a), 4.2, 10.8 * Math.sin(a), 0.42, 0.56, 0.14, 20, colGold, { groundY: 3.5 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Inscribed bronze commemorative historical tablets along the curved exedra!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbBronze = grp.addPrimitive(matBronze, "plazoleta_bronze_tablets");
    for (let k = 1; k < 12; k += 2) {
      const a = Math.PI + (Math.PI * k) / 12;
      mbBronze.addBox(10.9 * Math.cos(a), 3.2, 10.9 * Math.sin(a), 1.65, 2.2, 0.16, colTerra, { yaw: -a + Math.PI * 0.5, groundY: 2.0 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Curved exedra entablature cornice + sculpted radial pergola rafters!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mbSt = grp.addPrimitive(matStone, "plazoleta_exedra_cornice");
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const a = Math.PI + (Math.PI * k) / 24;
      pts.push([10.4 * Math.cos(a), 7.25, 10.4 * Math.sin(a)]);
    }
    mbSt.addTube(pts, 0.65, 12, colIvory, { groundY: 6.8 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Golden bronze memorial flame urn crowning the central stele at Y = 13.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbBronze = grp.addPrimitive(matBronze, "plazoleta_bronze_urn");
    const mbGlow = grp.addPrimitive(matGlow, "plazoleta_eternal_flame");
    mbBronze.addLathe(0, 13.4, 0, [[0.55, 0.0], [0.85, 0.45], [0.65, 0.65]], 20, colGold, { groundY: 13.0 });
    mbGlow.addSphere(0, 14.0, 0, 0.36, 0.52, 0.36, 12, 16, colAmber, { groundY: 13.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush blooming Chapultepec Jacaranda & Laurel park grove + colonial plaza lanterns & benches!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "plazoleta_jacaranda_grove");
    const mbBronze = grp.addPrimitive(matBronze, "plazoleta_lanterns_benches");
    const mbGlow = grp.addPrimitive(matGlow, "plazoleta_lantern_globes");

    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const tx = 19.2 * Math.cos(a), tz = 19.2 * Math.sin(a);
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.4, 9.2, colDark, k % 2 === 0 ? colJacaranda : colJade, { seed: 13701 + k * 29, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
      mbBronze.addLathe(16.2 * Math.cos(a), 0.16, 16.2 * Math.sin(a), [[0.18, 0.0], [0.10, 4.4], [0.18, 4.6]], 12, colDark, { groundY: 0.16 });
      mbGlow.addSphere(16.2 * Math.cos(a), 5.0, 16.2 * Math.sin(a), 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L137_Root", children: childNodes, isRoot: true, extras: { shardId: "L137", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L137", title: "Monumento a los Ninos Heroes Chapultepec Plazoleta", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L137_monumento_a_los_ninos_heroes_chapultepec_plazo.glb", builderScript: "build_L137.mjs",
    lat: 20.6666, lon: -103.3688, catedralOffsetM: [-2214.5, 0.0, 1120.4], yawDeg: 0.0,
    dimensionsM: { widthX: 48.0, heightY: 14.0, depthZ: 48.0 }, uiAccentHex: "#2D6A4F",
    parts: ["L137_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L137_monumento_a_los_ninos_heroes_chapultepec_plazo.glb:", JSON.stringify(stats));
}

buildChapultepecPlazoleta();
