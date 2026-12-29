#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P39 — Kit Arbolado Guadalajara Jacarandas Tabachines y Primaveras
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "P39_kit_arbolado_guadalajara_jacarandas_tabachines.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildKitArboladoGdl() {
  const scene = new GltfSceneBuilder("P39_Kit_Arbolado_GDL_Jacarandas_Tabachines_Primaveras");

  const matConc = scene.addMaterial("Alcorques_Banqueta_P39", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matIron = scene.addMaterial("Rejillas_Tutores_P39", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.36 });
  const matBark = scene.addMaterial("Troncos_Arbolado_P39", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.90 });
  const matBlossom = scene.addMaterial("Floracion_Tapatia_P39", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.82 });
  const matGlow = scene.addMaterial("Uplights_Arbolado_Ambar_P39", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colDark = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");
  const colJacaranda = hexToLinear("#8B5E99");
  const colTabachin = hexToLinear("#E05420");
  const colPrimavera = hexToLinear("#F0C234");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 26 x 11.5 x 26 m (-13..+13 X/Z) — Organized modular botanical kitbash grid at Y=0.0!

  // 1. Module_F_Curb_Or_Base_Plinth (0.16m raised showcase grid + 4 carved stone tree alcorques!)
  {
    const grp = scene.createMeshGroup("Module_F_Curb_Or_Base_Plinth");
    const mb = grp.addPrimitive(matConc, "p39_base_plinth_and_alcorques");
    mb.addBox(0, 0.08, 0, 25.6, 0.16, 25.6, colCream, { groundY: 0.0 });
    for (const [px, pz, rad] of [[-6.5, -6.5, 2.0], [6.5, -6.5, 2.0], [-6.5, 6.5, 2.0], [6.5, 6.5, 2.0]]) {
      mb.addRing(px, 0.16, pz, rad - 0.25, rad + 0.15, 0.34, 24, colWhite, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Module_F_Curb_Or_Base_Plinth", mesh: grp.index }));
  }

  // 2. Module_A_Primary_Asset (Hero Blooming Violet Jacaranda at NW quadrant -6.5, -6.5!)
  {
    const grp = scene.createMeshGroup("Module_A_Primary_Asset");
    const mb = grp.addPrimitive(matBlossom, "hero_jacaranda_bloom");
    mb.addTreeCluster(-6.5, 0.16, -6.5, 3, 1.4, 10.6, colDark, colJacaranda, { seed: 3901, canopyLatSegs: 12, canopyLonSegs: 16 });
    childNodes.push(scene.addNode({ name: "Module_A_Primary_Asset", mesh: grp.index }));
  }

  // 3. Module_B_Corner_Or_Variant (Hero Flaming Red-Orange Tabachín at NE quadrant +6.5, -6.5!)
  {
    const grp = scene.createMeshGroup("Module_B_Corner_Or_Variant");
    const mb = grp.addPrimitive(matBlossom, "hero_tabachin_bloom");
    mb.addTreeCluster(6.5, 0.16, -6.5, 3, 1.4, 10.2, colDark, colTabachin, { seed: 3902, canopyLatSegs: 12, canopyLonSegs: 16 });
    childNodes.push(scene.addNode({ name: "Module_B_Corner_Or_Variant", mesh: grp.index }));
  }

  // 4. Module_C_Secondary_Fixture (Hero Golden Primavera Roseodendron at SW quadrant -6.5, +6.5!)
  {
    const grp = scene.createMeshGroup("Module_C_Secondary_Fixture");
    const mb = grp.addPrimitive(matBlossom, "hero_primavera_bloom");
    mb.addTreeCluster(-6.5, 0.16, 6.5, 3, 1.4, 10.8, colDark, colPrimavera, { seed: 3903, canopyLatSegs: 12, canopyLonSegs: 16 });
    childNodes.push(scene.addNode({ name: "Module_C_Secondary_Fixture", mesh: grp.index }));
  }

  // 5. Module_D_Canopy_Or_Cover (Hero Dense Shade Ficus Benjamina at SE quadrant +6.5, +6.5!)
  {
    const grp = scene.createMeshGroup("Module_D_Canopy_Or_Cover");
    const mb = grp.addPrimitive(matBlossom, "hero_ficus_shade_canopy");
    mb.addTreeCluster(6.5, 0.16, 6.5, 3, 1.4, 10.4, colDark, colJade, { seed: 3904, canopyLatSegs: 12, canopyLonSegs: 16 });
    childNodes.push(scene.addNode({ name: "Module_D_Canopy_Or_Cover", mesh: grp.index }));
  }

  // 6. Module_E_Signage_Or_Details (Botanical specimen plaques + fallen petal rings around all 4 trees!)
  {
    const grp = scene.createMeshGroup("Module_E_Signage_Or_Details");
    const mbPet = grp.addPrimitive(matBlossom, "fallen_petal_carpets");
    const mbIron = grp.addPrimitive(matIron, "botanical_specimen_plaques");
    for (const [px, pz, col] of [[-6.5, -6.5, colJacaranda], [6.5, -6.5, colTabachin], [-6.5, 6.5, colPrimavera], [6.5, 6.5, colJade]]) {
      mbIron.addCylinder(px, 0.16, pz + 2.4, 0.04, 0.04, 1.15, 10, colDark, { groundY: 0.16 });
      mbIron.addBox(px, 1.32, pz + 2.4, 0.65, 0.34, 0.06, colSand, { groundY: 1.1 });
      for (let k = 0; k < 20; k++) {
        const a = (TAU * k) / 20;
        const r = 2.25 + (k % 3) * 0.62;
        mbPet.addSphere(px + r * Math.cos(a), 0.18, pz + r * Math.sin(a), 0.28, 0.04, 0.24, 5, 7, col, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Module_E_Signage_Or_Details", mesh: grp.index }));
  }

  // 7. Module_G_Accent_Hardware (Cast-iron alcorque tree grates + warm ground uplight bollards!)
  {
    const grp = scene.createMeshGroup("Module_G_Accent_Hardware");
    const mbIron = grp.addPrimitive(matIron, "cast_iron_tree_grates");
    const mbGlow = grp.addPrimitive(matGlow, "tree_uplight_wells");
    for (const [px, pz] of [[-6.5, -6.5], [6.5, -6.5], [-6.5, 6.5], [6.5, 6.5]]) {
      mbIron.addRing(px, 0.22, pz, 0.9, 1.1, 0.04, 24, colDark, { groundY: 0.16 });
      for (let k = 0; k < 16; k++) {
        const a = (TAU * k) / 16;
        mbIron.addTube([[px + 0.92 * Math.cos(a), 0.24, pz + 0.92 * Math.sin(a)], [px + 1.72 * Math.cos(a), 0.24, pz + 1.72 * Math.sin(a)]], 0.022, 6, colDark, { groundY: 0.16 });
      }
      for (let u = 0; u < 4; u++) {
        const a = (TAU * u) / 4 + Math.PI / 4;
        mbGlow.addCylinder(px + 1.45 * Math.cos(a), 0.22, pz + 1.45 * Math.sin(a), 0.11, 0.11, 0.10, 12, colAmber, { groundY: 0.16, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Module_G_Accent_Hardware", mesh: grp.index }));
  }

  scene.addNode({ name: "P39_Root", children: childNodes, isRoot: true, extras: { shardId: "P39", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P39", title: "Kit Arbolado Guadalajara Jacarandas Tabachines y Primaveras", category: "props", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "P39_kit_arbolado_guadalajara_jacarandas_tabachines.glb", builderScript: "build_P39.mjs",
    lat: 20.6745, lon: -103.425, catedralOffsetM: [-8057.3, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 26.0, heightY: 11.5, depthZ: 26.0 }, uiAccentHex: "#FF6B00",
    parts: ["P39_Root", "Module_A_Primary_Asset", "Module_B_Corner_Or_Variant", "Module_C_Secondary_Fixture", "Module_D_Canopy_Or_Cover", "Module_E_Signage_Or_Details", "Module_F_Curb_Or_Base_Plinth", "Module_G_Accent_Hardware"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P39_kit_arbolado_guadalajara_jacarandas_tabachines.glb:", JSON.stringify(stats));
}

buildKitArboladoGdl();
