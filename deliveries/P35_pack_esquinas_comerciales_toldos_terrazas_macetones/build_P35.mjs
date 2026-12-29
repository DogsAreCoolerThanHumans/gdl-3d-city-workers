#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P35 — Pack Esquinas Comerciales con Toldos Terrazas y Macetones Zapopan
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P35_pack_esquinas_comerciales_toldos_terrazas_macetones.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildEsquinasComerciales() {
  const scene = new GltfSceneBuilder("P35_Pack_Esquinas_Comerciales_Zapopan");

  const matConc = scene.addMaterial("Terraza_Banqueta_016m_P35", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matAwning = scene.addMaterial("Toldos_Comerciales_P35", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68, doubleSided: true });
  const matTimber = scene.addMaterial("Mesas_Sillas_Cafe_P35", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.70 });
  const matSteel = scene.addMaterial("Postes_Menus_Acero_P35", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matBot = scene.addMaterial("Agaves_Macetones_P35", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Guirnaldas_Ambar_P35", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCream = hexToLinear("#E5D8C5");
  const colTerra = hexToLinear("#B5623D");
  const colDark = hexToLinear("#3F3B37");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 24 x 16 m (-12..+12 X, -8..+8 Z), heightY = 4.6 m

  // 1. Raised_Terrace_Banquetas_016m
  {
    const grp = scene.createMeshGroup("Raised_Terrace_Banquetas_016m");
    const mb = grp.addPrimitive(matConc, "terrace_banquetas_016m");
    mb.addBox(0, 0.02, 0, 24.0, 0.04, 16.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, -1.0, 22.4, 0.16, 12.8, colCream, { groundY: 0.0 });
    mb.addBox(0, 0.085, 5.45, 22.6, 0.17, 0.26, colCream, { groundY: 0.0 });
    // Storefront architectural facade backdrop wall along North edge (Z = -6.8 m)
    mb.addBox(0, 2.25, -6.8, 22.0, 4.2, 0.65, colCream, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Raised_Terrace_Banquetas_016m", mesh: grp.index }));
  }

  // 2. Wheelchair_Access_Curb_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Access_Curb_Ramps");
    const mbConc = grp.addPrimitive(matConc, "terrace_ada_ramps");
    const mbGlow = grp.addPrimitive(matGlow, "terrace_tactile_domes");
    for (const rx of [-8.8, 8.8]) {
      mbConc.addFlatQuad([rx - 1.2, 0.04, 5.65], [rx + 1.2, 0.04, 5.65], [rx + 1.2, 0.168, 4.2], [rx - 1.2, 0.168, 4.2], colCream, { groundY: 0.0 });
      mbGlow.addBox(rx, 0.168, 4.05, 2.2, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      for (let i = 0; i < 8; i++) mbGlow.addCylinder(rx - 0.92 + i * 0.26, 0.176, 4.05, 0.032, 0.024, 0.016, 10, colTerra, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Access_Curb_Ramps", mesh: grp.index }));
  }

  // 3. Fabric_Storefront_Awnings (4 Wide striped café storefront awnings + steel brackets!)
  {
    const grp = scene.createMeshGroup("Fabric_Storefront_Awnings");
    const mbAwn = grp.addPrimitive(matAwning, "striped_storefront_awnings");
    const mbSteel = grp.addPrimitive(matSteel, "awning_steel_arms");

    for (const [ax, baseCol] of [[-7.8, colTerra], [-2.6, colJade], [2.6, colGold], [7.8, colTerra]]) {
      const stripes = 10;
      for (let s = 0; s < stripes; s++) {
        const x0 = ax - 2.3 + (4.6 * s) / stripes, x1 = ax - 2.3 + (4.6 * (s + 1)) / stripes;
        const c = s % 2 === 0 ? baseCol : colCream;
        mbAwn.addFlatQuad([x0, 3.85, -6.45], [x1, 3.85, -6.45], [x1, 2.95, -3.65], [x0, 2.95, -3.65], c, { groundY: 2.5 });
        mbAwn.addBox((x0 + x1) * 0.5, 2.78, -3.65, (x1 - x0) * 0.96, 0.34, 0.04, c, { groundY: 2.5 });
      }
      for (const sx of [-2.2, 2.2]) mbSteel.addTube([[ax + sx, 2.65, -6.45], [ax + sx, 2.95, -3.65]], 0.032, 8, colDark, { groundY: 2.5 });
    }
    childNodes.push(scene.addNode({ name: "Fabric_Storefront_Awnings", mesh: grp.index }));
  }

  // 4. Concrete_Planter_Boxes_Agaves (10 Architectural concrete planters brimming with sculpted agaves!)
  {
    const grp = scene.createMeshGroup("Concrete_Planter_Boxes_Agaves");
    const mbConc = grp.addPrimitive(matConc, "concrete_planter_boxes");
    const mbBot = grp.addPrimitive(matBot, "planter_agaves_and_grasses");

    const boxes = [[-10.2, 3.6], [-5.2, 3.6], [-1.8, 3.6], [1.8, 3.6], [5.2, 3.6], [10.2, 3.6], [-10.6, -2.0], [10.6, -2.0], [-10.6, -5.2], [10.6, -5.2]];
    for (const [bx, bz] of boxes) {
      mbConc.addBox(bx, 0.52, bz, 1.85, 0.72, 1.05, colCream, { groundY: 0.16 });
      for (const ox of [-0.45, 0.45]) {
        for (let l = 0; l < 22; l++) {
          const a = (TAU * l) / 22;
          mbBot.addTube([[bx + ox, 0.88, bz], [bx + ox + 0.36 * Math.cos(a), 1.28, bz + 0.36 * Math.sin(a)], [bx + ox + 0.62 * Math.cos(a), 1.12, bz + 0.62 * Math.sin(a)]], 0.032, 10, colJade, { groundY: 0.8 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Concrete_Planter_Boxes_Agaves", mesh: grp.index }));
  }

  // 5. Outdoor_Cafe_Tables_Chairs (10 Bistro café tables, 40 chairs & patio umbrellas!)
  {
    const grp = scene.createMeshGroup("Outdoor_Cafe_Tables_Chairs");
    const mbWood = grp.addPrimitive(matTimber, "cafe_tables_and_chairs");
    const mbSteel = grp.addPrimitive(matSteel, "cafe_table_legs_frames");

    for (let i = 0; i < 8; i++) {
      const tx = -8.4 + (i % 4) * 5.6, tz = i < 4 ? -3.4 : 0.6;
      mbSteel.addCylinder(tx, 0.16, tz, 0.24, 0.05, 0.76, 14, colDark, { groundY: 0.16 });
      mbWood.addCylinder(tx, 0.92, tz, 0.56, 0.56, 0.06, 20, colGold, { groundY: 0.8 });
      for (let c = 0; c < 4; c++) {
        const a = (TAU * c) / 4 + Math.PI / 4;
        const cx = tx + 0.78 * Math.cos(a), cz = tz + 0.78 * Math.sin(a);
        mbWood.addBox(cx, 0.56, cz, 0.42, 0.06, 0.42, colTerra, { yaw: -a, groundY: 0.16 });
        mbSteel.addBox(cx + 0.18 * Math.cos(a), 0.84, cz + 0.18 * Math.sin(a), 0.05, 0.52, 0.40, colDark, { yaw: -a, groundY: 0.5 });
        for (const [dx, dz] of [[-0.16, -0.16], [0.16, -0.16], [0.16, 0.16], [-0.16, 0.16]]) mbSteel.addCylinder(cx + dx, 0.16, cz + dz, 0.014, 0.014, 0.40, 6, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Outdoor_Cafe_Tables_Chairs", mesh: grp.index }));
  }

  // 6. Warm_StringLight_Poles_Menus (String-light masts, 48 warm festoon globes & sidewalk menus!)
  {
    const grp = scene.createMeshGroup("Warm_StringLight_Poles_Menus");
    const mbSteel = grp.addPrimitive(matSteel, "stringlight_poles_and_menus");
    const mbGlow = grp.addPrimitive(matGlow, "warm_festoon_globes");

    const poleXs = [-10.4, -3.5, 3.5, 10.4];
    for (const px of poleXs) {
      mbSteel.addCylinder(px, 0.16, 3.6, 0.06, 0.048, 3.65, 14, colDark, { groundY: 0.16 });
      mbSteel.addTube([[px, 3.65, 3.6], [px, 3.85, -6.4]], 0.014, 6, colDark, { groundY: 3.5 });
      for (let b = 0; b < 8; b++) {
        const bz = -5.6 + b * 1.25;
        mbGlow.addSphere(px, 3.65 - 0.25 * Math.sin((Math.PI * b) / 7), bz, 0.075, 0.095, 0.075, 10, 14, colAmber, { groundY: 3.2, aoStrength: 0.04 });
      }
    }
    // Cross-string festoons + 4 wooden sidewalk A-frame café menu boards!
    for (let x = -9.6; x <= 9.6; x += 1.2) mbGlow.addSphere(x, 3.55, 3.6, 0.075, 0.095, 0.075, 10, 12, colAmber, { groundY: 3.2, aoStrength: 0.04 });
    for (const mx of [-6.8, 0.0, 6.8]) {
      mbSteel.addBox(mx, 0.68, 4.4, 0.68, 1.05, 0.18, colDark, { groundY: 0.16 });
      mbGlow.addBox(mx, 0.78, 4.52, 0.56, 0.68, 0.02, colAmber, { groundY: 0.3, aoStrength: 0.06 });
    }
    childNodes.push(scene.addNode({ name: "Warm_StringLight_Poles_Menus", mesh: grp.index }));
  }

  scene.addNode({ name: "EsquinasComerciales_Root", children: childNodes, isRoot: true, extras: { shardId: "P35", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P35", title: "Pack Esquinas Comerciales con Toldos Terrazas y Macetones Zapopan", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P35_pack_esquinas_comerciales_toldos_terrazas_macetones.glb", builderScript: "build_P35.mjs",
    lat: 20.67315, lon: -103.42195, catedralOffsetM: [-7740.2, 0.0, 395.3], yawDeg: 16.0,
    dimensionsM: { widthX: 24.0, heightY: 4.6, depthZ: 16.0 }, uiAccentHex: "#D8914E",
    parts: ["EsquinasComerciales_Root", "Raised_Terrace_Banquetas_016m", "Wheelchair_Access_Curb_Ramps", "Fabric_Storefront_Awnings", "Concrete_Planter_Boxes_Agaves", "Outdoor_Cafe_Tables_Chairs", "Warm_StringLight_Poles_Menus"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P35_pack_esquinas_comerciales_toldos_terrazas_macetones.glb:", JSON.stringify(stats));
}

buildEsquinasComerciales();
