#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P24 — Kit Alcorques y Cajetes de Árboles Fuera del Asfalto Zapopan
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P24_kit_alcorques_cajetes_arboles_fuera_asfalto.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAlcorquesOffAsphalt() {
  const scene = new GltfSceneBuilder("P24_Kit_Alcorques_Cajetes_Arboles_Zapopan");

  const matConc = scene.addMaterial("Banqueta_016m_Alcorques_P24", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matBrick = scene.addMaterial("Borde_Ladrillo_Cajetes_P24", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matIron = scene.addMaterial("Rejilla_Hierro_Alcorque_P24", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.36 });
  const matBot = scene.addMaterial("Arboles_Zapopan_P24", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });

  const colConc = hexToLinear("#D8D1C6");
  const colBrick = hexToLinear("#9E6B47");
  const colMulch = hexToLinear("#5B4331");
  const colFicus = hexToLinear("#3D7A56");
  const colJacaranda = hexToLinear("#8A5E9E");
  const colTabachin = hexToLinear("#D97B2B");
  const colDark = hexToLinear("#363330");

  const childNodes = [];
  const pitPos = [[-9.2, -3.2], [0.0, -3.2], [9.2, -3.2], [-9.2, 3.2], [0.0, 3.2], [9.2, 3.2]];

  // 1. Sidewalk_016m_Hosting_Slabs (26 x 14 m raised 0.16m sidewalk slabs clear of asphalt!)
  {
    const grp = scene.createMeshGroup("Sidewalk_016m_Hosting_Slabs");
    const mb = grp.addPrimitive(matConc, "alcorque_hosting_sidewalks");
    mb.addBox(0, 0.08, 0, 25.8, 0.16, 13.8, colConc, { groundY: 0.0, aoStrength: 0.26 });
    for (const sz of [-6.85, 6.85]) mb.addBox(0, 0.085, sz, 25.8, 0.17, 0.26, colConc, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Sidewalk_016m_Hosting_Slabs", mesh: grp.index }));
  }

  // 2. Brick_Concrete_TreePit_Rims (6 Square & rectangular brick/concrete alcorque coping rims!)
  {
    const grp = scene.createMeshGroup("Brick_Concrete_TreePit_Rims");
    const mb = grp.addPrimitive(matBrick, "alcorque_brick_coping_rims");
    for (let i = 0; i < pitPos.length; i++) {
      const [px, pz] = pitPos[i];
      const w = i % 2 === 0 ? 2.6 : 3.2, d = 2.6;
      mb.addBox(px, 0.22, pz - d * 0.5, w + 0.3, 0.16, 0.26, colBrick, { groundY: 0.16 });
      mb.addBox(px, 0.22, pz + d * 0.5, w + 0.3, 0.16, 0.26, colBrick, { groundY: 0.16 });
      mb.addBox(px - w * 0.5, 0.22, pz, 0.26, 0.16, d, colBrick, { groundY: 0.16 });
      mb.addBox(px + w * 0.5, 0.22, pz, 0.26, 0.16, d, colBrick, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Brick_Concrete_TreePit_Rims", mesh: grp.index }));
  }

  // 3. CastIron_Tree_Grates (Ornate radial cast-iron tree drainage grates!)
  {
    const grp = scene.createMeshGroup("CastIron_Tree_Grates");
    const mb = grp.addPrimitive(matIron, "ornate_cast_iron_tree_grates");
    for (const [px, pz] of pitPos) {
      mb.addRing(px, 0.18, pz, 0.48, 0.58, 0.04, 24, colDark, { groundY: 0.16 });
      mb.addRing(px, 0.18, pz, 0.92, 1.02, 0.04, 28, colDark, { groundY: 0.16 });
      for (let k = 0; k < 16; k++) {
        const a = (TAU * k) / 16;
        mb.addTube([[px + 0.48 * Math.cos(a), 0.20, pz + 0.48 * Math.sin(a)], [px + 1.18 * Math.cos(a), 0.20, pz + 1.18 * Math.sin(a)]], 0.022, 6, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "CastIron_Tree_Grates", mesh: grp.index }));
  }

  // 4. Mulch_And_RootGuard_Beds
  {
    const grp = scene.createMeshGroup("Mulch_And_RootGuard_Beds");
    const mb = grp.addPrimitive(matBrick, "mulch_and_rootguard_beds");
    for (const [px, pz] of pitPos) {
      mb.addBox(px, 0.15, pz, 2.35, 0.06, 2.35, colMulch, { groundY: 0.10 });
      mb.addRing(px, 0.16, pz, 0.36, 0.48, 0.10, 18, colBrick, { groundY: 0.14 });
    }
    childNodes.push(scene.addNode({ name: "Mulch_And_RootGuard_Beds", mesh: grp.index }));
  }

  // 5. Sculpted_Jacaranda_Trees (3 Lush multi-lobe blooming Jacaranda trees!)
  {
    const grp = scene.createMeshGroup("Sculpted_Jacaranda_Trees");
    const mb = grp.addPrimitive(matBot, "sculpted_jacaranda_trees");
    for (let i = 0; i < 3; i++) {
      const [px, pz] = pitPos[i];
      mb.addTreeCluster(px, 0.16, pz, 3, 1.0, 8.2 + i * 0.45, colMulch, colJacaranda, { seed: 2401 + i * 31, canopyLatSegs: 12, canopyLonSegs: 15 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Jacaranda_Trees", mesh: grp.index }));
  }

  // 6. Sculpted_Ficus_Tabachin_Trees (3 Lush Ficus & flowering Tabachin trees!)
  {
    const grp = scene.createMeshGroup("Sculpted_Ficus_Tabachin_Trees");
    const mb = grp.addPrimitive(matBot, "sculpted_ficus_tabachin_trees");
    for (let i = 3; i < 6; i++) {
      const [px, pz] = pitPos[i];
      mb.addTreeCluster(px, 0.16, pz, 3, 1.0, 8.4 + (i - 3) * 0.4, colMulch, i === 4 ? colTabachin : colFicus, { seed: 2450 + i * 37, canopyLatSegs: 12, canopyLonSegs: 15 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Ficus_Tabachin_Trees", mesh: grp.index }));
  }

  scene.addNode({ name: "AlcorquesOffAsphalt_Root", children: childNodes, isRoot: true, extras: { shardId: "P24", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P24", title: "Kit Alcorques y Cajetes de Arboles Fuera del Asfalto Zapopan", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P24_kit_alcorques_cajetes_arboles_fuera_asfalto.glb", builderScript: "build_P24.mjs",
    lat: 20.67455, lon: -103.42375, catedralOffsetM: [-7927.3, 0.0, 240.3], yawDeg: 14.5,
    dimensionsM: { widthX: 26.0, heightY: 9.5, depthZ: 14.0 }, uiAccentHex: "#2D6A4F",
    parts: ["AlcorquesOffAsphalt_Root", "Sidewalk_016m_Hosting_Slabs", "Brick_Concrete_TreePit_Rims", "CastIron_Tree_Grates", "Mulch_And_RootGuard_Beds", "Sculpted_Jacaranda_Trees", "Sculpted_Ficus_Tabachin_Trees"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P24_kit_alcorques_cajetes_arboles_fuera_asfalto.glb:", JSON.stringify(stats));
}

buildAlcorquesOffAsphalt();
