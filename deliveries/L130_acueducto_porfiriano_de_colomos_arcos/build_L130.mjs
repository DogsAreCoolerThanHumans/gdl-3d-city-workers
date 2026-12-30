#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L130 — Acueducto Porfiriano de Colomos Arcos
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L130_acueducto_porfiriano_de_colomos_arcos.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildAcueductoPorfirianoColomos() {
  const scene = new GltfSceneBuilder("L130_Acueducto_Porfiriano_Colomos_Arcos");

  const matStone = scene.addMaterial("Cantera_Porfiriana_Colomos_L130", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.82 });
  const matBrick = scene.addMaterial("Ladrillo_Arcos_Colomos_L130", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matWater = scene.addMaterial("Agua_Canal_Acueducto_L130", { baseColorFactor: [0.42, 0.66, 0.58, 1], metallicFactor: 0.16, roughnessFactor: 0.08 });
  const matIron = scene.addMaterial("Herreria_Colomos_L130", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.36 });
  const matBot = scene.addMaterial("Bosque_Colomos_Pinos_L130", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Reflectores_Arcos_Ambar_L130", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colBrick = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Historic 1898–1902 Porfirian Stone & Brick Aqueduct Arches along Av. Acueducto / Bosque Los Colomos: 66 x 12 x 16 m!

  // 1. Plaza_Plinth_And_Steps (Grounded 66x16m linear park promenade apron + stepped cut-stone pier bases!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matStone, "acueducto_linear_park_plinth");
    mb.addBox(0, 0.08, 0, 66.0, 0.16, 16.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.18, 0, 64.0, 0.08, 12.0, colIvory, { groundY: 0.16 });
    for (let i = -5; i <= 5; i++) {
      mb.addBox(i * 5.8, 0.72, 0, 2.35, 1.12, 3.6, colWarmStone, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Two Monumental Porfirian Stone Terminal Water-Gate Towers flanking the 10-Arch Span!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mbSt = grp.addPrimitive(matStone, "acueducto_terminal_gate_towers");
    const mbBr = grp.addPrimitive(matBrick, "acueducto_brick_buttresses");

    for (const sx of [-30.0, 30.0]) {
      mbSt.addBox(sx, 5.8, 0, 4.4, 11.2, 4.8, colCantera, { groundY: 0.16 });
      mbBr.addBox(sx, 5.8, 0, 4.6, 1.2, 5.0, colBrick, { groundY: 5.0 });
    }
    // Masonry cutwater buttresses projecting from both faces of all 9 intermediate piers!
    for (let i = -4; i <= 4; i++) {
      for (const sz of [-1.85, 1.85]) mbBr.addCylinder(i * 5.8, 0.16, sz, 0.62, 0.44, 6.2, 14, colBrick, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (THE 10-Bay Iconic Semicircular Porfirian Stone & Brick Aqueduct Arches spanning 58 m!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSt = grp.addPrimitive(matStone, "acueducto_ten_porfirian_arches");
    mbSt.addArcadeRow(0, 1.16, 0, 10, 5.8, 8.6, 2.8, 1.15, colCantera, { segs: 20, keystone: true, groundY: 1.16 });
    // Sculpted circular masonry relief medallions nestled inside every spandrel between arches!
    for (let i = -4; i <= 4; i++) {
      for (const sz of [-1.46, 1.46]) mbSt.addRing(i * 5.8, 7.6, sz, 0.36, 0.56, 0.16, 24, colIvory, { groundY: 7.0 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Wrought-iron Porfirian inspection gate grilles on both terminal water-gate towers!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbIron = grp.addPrimitive(matIron, "acueducto_wrought_grilles");
    for (const sx of [-30.0, 30.0]) {
      for (const sz of [-2.44, 2.44]) {
        mbIron.addBox(sx, 3.6, sz, 1.85, 3.4, 0.08, colDark, { groundY: 1.8 });
        for (let p = -3; p <= 3; p++) mbIron.addCylinder(sx + p * 0.24, 1.9, sz + (sz > 0 ? 0.05 : -0.05), 0.025, 0.025, 3.3, 8, colWarmStone, { groundY: 1.9 });
      }
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Continuous Molded Porfirian Stone Entablature & Open Water Channel Parapet Walls at Y = 9.8..11.4 m!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "acueducto_entablature_channel");
    mb.addCorniceProfile(0, 9.6, 0, 0, 0.72, null, colIvory, { wrapRect: [61.2, 3.6], height: 0.78, groundY: 9.2 });
    for (const sz of [-1.22, 1.22]) mb.addBox(0, 10.65, sz, 60.4, 1.05, 0.42, colCantera, { groundY: 10.0 });
    for (const sx of [-30.0, 30.0]) mb.addCorniceProfile(sx, 11.2, 0, 0, 0.62, null, colIvory, { wrapRect: [5.0, 5.4], height: 0.68, groundY: 10.8 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Running Emerald Water Conduit inside the Aqueduct Channel + Carved Stone Urns crowning Gate Towers to Y = 12.0 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbWater = grp.addPrimitive(matWater, "acueducto_water_conduit");
    const mbSt = grp.addPrimitive(matStone, "acueducto_tower_finial_urns");
    mbWater.addBox(0, 10.55, 0, 58.0, 0.24, 1.98, colJade, { groundY: 10.2 });
    for (const sx of [-30.0, 30.0]) {
      for (const [dx, dz] of [[-1.8, -2.0], [1.8, -2.0], [1.8, 2.0], [-1.8, 2.0]]) {
        mbSt.addLathe(sx + dx, 11.6, dz, [[0.32, 0.0], [0.20, 0.35], [0.36, 0.72], [0.0, 1.05]], 16, colIvory, { groundY: 11.4 });
      }
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush Bosque Los Colomos Pines & Eucalyptus flanking the Aqueduct + Dramatic Warm Arch Uplights!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "colomos_acueducto_trees");
    const mbIron = grp.addPrimitive(matIron, "colomos_lanterns_and_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "acueducto_amber_arch_uplights");

    for (let i = -3; i <= 3; i++) {
      const tx = i * 8.8;
      mbBot.addTreeCluster(tx, 0.16, -5.6, 2, 1.1, 8.8 + (Math.abs(i) % 2) * 0.8, colDark, colJade, { seed: 13001 + (i + 4) * 29, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
      mbBot.addTreeCluster(tx, 0.16, 5.6, 2, 1.1, 8.8 + (Math.abs(i) % 2) * 0.8, colDark, colJade, { seed: 13051 + (i + 4) * 31, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    // Warm architectural amber uplights tucked beneath every single Porfirian arch pier!
    for (let i = -4; i <= 4; i++) {
      for (const sz of [-2.8, 2.8]) mbGlow.addCylinder(i * 5.8, 0.24, sz, 0.18, 0.16, 0.24, 12, colOrange, { groundY: 0.2, aoStrength: 0.04 });
      if (Math.abs(i) % 2 === 0) {
        for (const sz of [-6.8, 6.8]) {
          mbIron.addLathe(i * 5.8, 0.16, sz, [[0.16, 0.0], [0.10, 4.2], [0.16, 4.4]], 12, colDark, { groundY: 0.16 });
          mbGlow.addSphere(i * 5.8, 4.8, sz, 0.20, 0.24, 0.20, 10, 14, colAmber, { groundY: 4.2, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L130_Root", children: childNodes, isRoot: true, extras: { shardId: "L130", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L130", title: "Acueducto Porfiriano de Colomos Arcos", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L130_acueducto_porfiriano_de_colomos_arcos.glb", builderScript: "build_L130.mjs",
    lat: 20.7048, lon: -103.3946, catedralOffsetM: [-4896.8, 0.0, -3108.9], yawDeg: 78.0,
    dimensionsM: { widthX: 66.0, heightY: 12.0, depthZ: 16.0 }, uiAccentHex: "#FF6B00",
    parts: ["L130_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L130_acueducto_porfiriano_de_colomos_arcos.glb:", JSON.stringify(stats));
}

buildAcueductoPorfirianoColomos();
