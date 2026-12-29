#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P19 — Pack Árboles Primavera y Ficus Monumentales
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P19_pack_arboles_primavera_ficus_gdl.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildArbolesMonumentales() {
  const scene = new GltfSceneBuilder("P19_Pack_Arboles_Primavera_Ficus_GDL");

  const matStone = scene.addMaterial("Alcorques_Cantera_P19", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matIron = scene.addMaterial("Rejillas_Arboles_P19", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.38 });
  const matBark = scene.addMaterial("Troncos_Monumentales_P19", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.90 });
  const matBlossom = scene.addMaterial("Floracion_Primavera_Tabachin", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.80 });
  const matFoliage = scene.addMaterial("Follaje_Ficus_Monumental", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });

  const colPrimGold = hexToLinear("#F2C438");
  const colPrimDeep = hexToLinear("#E6A825");
  const colFicusMid = hexToLinear("#3D6E39");
  const colFicusDeep = hexToLinear("#2D6A4F");
  const colBark = hexToLinear("#6D533E");
  const colCantera = hexToLinear("#D8B892");
  const colDark = hexToLinear("#38332E");
  const colTabachin = hexToLinear("#E05A24");

  const childNodes = [];
  // Dimensions: 26 x 18 m (-13..+13 X, -9..+9 Z), heightY = 14.5 m
  // 4 Hero Tree Centers: Primavera Hero (-7.5, -3.0), Primavera Secondary (+7.5, -3.5), Ficus Giant (-6.5, +4.2), Tabachin (+7.5, +4.2)

  // 1. Cantera_Planters_And_Grates (4 Carved cantera tree curbs + ornate cast-iron grates, minY = 0.000)
  {
    const grp = scene.createMeshGroup("Cantera_Planters_And_Grates");
    const mbStone = grp.addPrimitive(matStone, "cantera_tree_curbs");
    const mbIron = grp.addPrimitive(matIron, "cast_iron_tree_grates");

    mbStone.addBox(0, 0.08, 0, 25.6, 0.16, 17.6, shadeColor(colCantera, 0.86), { groundY: 0.0 });
    for (const [px, pz, rad] of [[-7.5, -3.2, 2.2], [7.5, -3.2, 1.9], [-6.2, 4.4, 2.7], [7.8, 4.2, 1.85]]) {
      mbStone.addRing(px, 0.16, pz, rad - 0.25, rad + 0.15, 0.36, 28, colCantera, { groundY: 0.16 });
      mbIron.addRing(px, 0.20, pz, rad * 0.45, rad * 0.55, 0.04, 24, colDark, { groundY: 0.16 });
      for (let k = 0; k < 16; k++) {
        const a = (TAU * k) / 16;
        mbIron.addTube([[px + rad * 0.45 * Math.cos(a), 0.22, pz + rad * 0.45 * Math.sin(a)], [px + (rad - 0.26) * Math.cos(a), 0.22, pz + (rad - 0.26) * Math.sin(a)]], 0.024, 6, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Cantera_Planters_And_Grates", mesh: grp.index }));
  }

  // 2. Primavera_Hero_Trunk_Boughs (Sculpted branching Roseodendron trunk & 8 spreading boughs!)
  {
    const grp = scene.createMeshGroup("Primavera_Hero_Trunk_Boughs");
    const mbBark = grp.addPrimitive(matBark, "primavera_hero_trunk_boughs");
    const cx = -7.5, cz = -3.2;
    mbBark.addCylinder(cx, 0.16, cz, 0.56, 0.34, 6.4, 16, colBark, { rings: 6, groundY: 0.16 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      const r1 = 2.2, r2 = 4.6;
      mbBark.addTube([[cx, 5.2 + (k % 2) * 0.8, cz], [cx + r1 * Math.cos(a), 7.6 + (k % 3) * 0.5, cz + r1 * Math.sin(a)], [cx + r2 * Math.cos(a), 9.6 + (k % 2) * 0.9, cz + r2 * Math.sin(a)]], 0.18, 10, colBark, { groundY: 5.0 });
    }
    childNodes.push(scene.addNode({ name: "Primavera_Hero_Trunk_Boughs", mesh: grp.index }));
  }

  // 3. Primavera_Golden_Blossom_Crown (Peak spring radiant golden-yellow Primavera crown!)
  {
    const grp = scene.createMeshGroup("Primavera_Golden_Blossom_Crown");
    const mb = grp.addPrimitive(matBlossom, "primavera_hero_golden_crown");
    const cx = -7.5, cz = -3.2;
    for (let k = 0; k < 20; k++) {
      const a = (TAU * k) / 20;
      const r = 2.4 + (k % 3) * 1.15;
      const y = 9.2 + (k % 3) * 1.25;
      mb.addSphere(cx + r * Math.cos(a), y, cz + r * Math.sin(a), 1.95, 1.35, 1.95, 16, 20, k % 2 === 0 ? colPrimGold : colPrimDeep, { groundY: 7.0 });
    }
    mb.addSphere(cx, 12.2, cz, 3.2, 1.95, 3.2, 18, 22, colPrimGold, { groundY: 9.0 });
    childNodes.push(scene.addNode({ name: "Primavera_Golden_Blossom_Crown", mesh: grp.index }));
  }

  // 4. Primavera_Secondary_Tree (Second golden blooming Primavera boulevard tree!)
  {
    const grp = scene.createMeshGroup("Primavera_Secondary_Tree");
    const mb = grp.addPrimitive(matBlossom, "primavera_secondary_tree");
    mb.addTreeCluster(7.5, 0.16, -3.2, 2, 1.4, 11.4, colBark, colPrimGold, { seed: 1902, canopyLatSegs: 13, canopyLonSegs: 16 });
    childNodes.push(scene.addNode({ name: "Primavera_Secondary_Tree", mesh: grp.index }));
  }

  // 5. Monumental_Ficus_Buttress_Trunk (Massive buttress-rooted Ficus benjamina trunk & aerial roots!)
  {
    const grp = scene.createMeshGroup("Monumental_Ficus_Buttress_Trunk");
    const mbBark = grp.addPrimitive(matBark, "ficus_buttress_trunk");
    const cx = -6.2, cz = 4.4;
    mbBark.addCylinder(cx, 0.16, cz, 0.92, 0.56, 6.2, 20, colBark, { flutes: 8, fluteDepth: 0.16, rings: 6, groundY: 0.16 });
    // 8 Flared sculptural surface buttress roots & spreading structural boughs + hanging aerial roots
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbBark.addTube([[cx + 1.85 * Math.cos(a), 0.22, cz + 1.85 * Math.sin(a)], [cx + 0.95 * Math.cos(a), 1.15, cz + 0.95 * Math.sin(a)], [cx + 0.55 * Math.cos(a), 2.85, cz + 0.55 * Math.sin(a)]], 0.22, 10, shadeColor(colBark, 0.88), { groundY: 0.16 });
      mbBark.addTube([[cx, 5.4, cz], [cx + 3.0 * Math.cos(a), 7.8, cz + 3.0 * Math.sin(a)], [cx + 5.4 * Math.cos(a), 9.4, cz + 5.4 * Math.sin(a)]], 0.22, 10, colBark, { groundY: 5.0 });
      // Hanging aerial ficus root tendrils
      mbBark.addCylinder(cx + 2.8 * Math.cos(a), 0.22, cz + 2.8 * Math.sin(a), 0.045, 0.032, 7.2, 8, shadeColor(colBark, 0.82), { groundY: 0.2 });
    }
    childNodes.push(scene.addNode({ name: "Monumental_Ficus_Buttress_Trunk", mesh: grp.index }));
  }

  // 6. Monumental_Ficus_Deep_Canopy (Dense 14 m wide shade-giant Ficus canopy!)
  {
    const grp = scene.createMeshGroup("Monumental_Ficus_Deep_Canopy");
    const mb = grp.addPrimitive(matFoliage, "ficus_deep_canopy");
    const cx = -6.2, cz = 4.4;
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const r = 2.6 + (k % 3) * 1.45;
      const y = 8.8 + (k % 3) * 1.2;
      mb.addSphere(cx + r * Math.cos(a), y, cz + r * Math.sin(a), 2.25, 1.55, 2.25, 12, 16, k % 2 === 0 ? colFicusMid : colFicusDeep, { groundY: 6.5 });
    }
    mb.addSphere(cx, 12.6, cz, 3.8, 2.0, 3.8, 14, 18, colFicusMid, { groundY: 9.0 });
    childNodes.push(scene.addNode({ name: "Monumental_Ficus_Deep_Canopy", mesh: grp.index }));
  }

  // 7. Tabachin_Accent_Tree (Flaming orange flowering Tabachin!)
  {
    const grp = scene.createMeshGroup("Tabachin_Accent_Tree");
    const mb = grp.addPrimitive(matBlossom, "tabachin_accent_tree");
    mb.addTreeCluster(7.8, 0.16, 4.2, 2, 1.4, 10.6, colBark, colTabachin, { seed: 1907, canopyLatSegs: 13, canopyLonSegs: 16 });
    childNodes.push(scene.addNode({ name: "Tabachin_Accent_Tree", mesh: grp.index }));
  }

  // 8. Fallen_Petal_Ground_Clusters (Golden Primavera & flame Tabachin petal carpets around curbs!)
  {
    const grp = scene.createMeshGroup("Fallen_Petal_Ground_Clusters");
    const mb = grp.addPrimitive(matBlossom, "fallen_golden_petals");
    for (const [cx, cz, col] of [[-7.5, -3.2, colPrimGold], [7.5, -3.2, colPrimDeep], [7.8, 4.2, colTabachin]]) {
      for (let k = 0; k < 28; k++) {
        const a = (TAU * k) / 28 + cx;
        const r = 2.4 + (k % 4) * 0.85;
        mb.addSphere(cx + r * Math.cos(a), 0.19, cz + r * Math.sin(a), 0.34, 0.04, 0.28, 5, 7, col, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Fallen_Petal_Ground_Clusters", mesh: grp.index }));
  }

  scene.addNode({ name: "ArbolesMonumentales_Root", children: childNodes, isRoot: true, extras: { shardId: "P19", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P19", title: "Pack Árboles Primavera y Ficus Monumentales", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P19_pack_arboles_primavera_ficus_gdl.glb", builderScript: "build_P19.mjs",
    lat: 20.6749, lon: -103.3688, catedralOffsetM: [-2214.5, 0.0, 201.5], yawDeg: 0.0,
    dimensionsM: { widthX: 26.0, heightY: 14.5, depthZ: 18.0 }, uiAccentHex: "#FFB74D",
    parts: ["ArbolesMonumentales_Root", "Cantera_Planters_And_Grates", "Primavera_Hero_Trunk_Boughs", "Primavera_Golden_Blossom_Crown", "Primavera_Secondary_Tree", "Monumental_Ficus_Buttress_Trunk", "Monumental_Ficus_Deep_Canopy", "Tabachin_Accent_Tree", "Fallen_Petal_Ground_Clusters"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P19_pack_arboles_primavera_ficus_gdl.glb:", JSON.stringify(stats));
}

buildArbolesMonumentales();
