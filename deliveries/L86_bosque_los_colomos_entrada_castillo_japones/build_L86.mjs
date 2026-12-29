#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L86 — Bosque Los Colomos Entrada Castillo Japonés
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L86_bosque_los_colomos_entrada_castillo_japones.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildBosqueColomosJapones() {
  const scene = new GltfSceneBuilder("L86_Bosque_Los_Colomos_Entrada_Castillo_Japones");

  const matStone = scene.addMaterial("Piedra_Castillo_Colomos_L86", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matLacquer = scene.addMaterial("Torii_Puente_Rojo_L86", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.08, roughnessFactor: 0.36 });
  const matRoof = scene.addMaterial("Tejas_Pagoda_Oscura_L86", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.56, doubleSided: true });
  const matWater = scene.addMaterial("Estanque_Koi_Colomos_L86", { baseColorFactor: [0.38, 0.62, 0.52, 1], metallicFactor: 0.16, roughnessFactor: 0.08 });
  const matBot = scene.addMaterial("Pinos_Bambu_Colomos_L86", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Linternas_Toro_Ambar_L86", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colIvory = hexToLinear("#EAE1D2");
  const colSand = hexToLinear("#C8B398");
  const colCedar = hexToLinear("#8A5A3B");
  const colDark = hexToLinear("#46423D");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colVermilion = hexToLinear("#B83222");
  const colSakura = hexToLinear("#D88296");

  const childNodes = [];
  // Iconic Guadalajara Bosque Los Colomos Japanese Garden (Torii Gate, Arched Crimson Bridge over Koi Pond, Pagoda & Historic Stone Castle): 46 x 16 x 42 m!

  // 1. Plaza_Plinth_And_Steps (Stone garden forecourt + sunken emerald Koi Pond with stepping stones!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbSt = grp.addPrimitive(matStone, "colomos_stone_garden_banks");
    const mbWater = grp.addPrimitive(matWater, "colomos_koi_pond");
    mbSt.addBox(0, 0.08, 0, 46.0, 0.16, 42.0, colSand, { groundY: 0.0 });
    mbWater.addCylinder(0, 0.17, 4.5, 11.5, 11.5, 0.06, 40, colJade, { groundY: 0.16 });
    mbSt.addRing(0, 0.16, 4.5, 11.4, 12.2, 0.28, 40, colDark, { groundY: 0.16 });
    // Sculpted Koi pond granite stepping stones
    for (let i = -3; i <= 3; i++) mbSt.addCylinder(i * 2.2, 0.16, 8.2 + (i % 2) * 0.6, 0.52, 0.48, 0.18, 12, colIvory, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Historic 1898 Stone "El Castillo" Turreted Water-Works Pavilion + Tiered Japanese Tea Pagoda!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mbSt = grp.addPrimitive(matStone, "colomos_historic_castillo_and_pagoda");
    const mbLac = grp.addPrimitive(matLacquer, "japanese_tea_pavilion_pillars");

    // Historic stone "El Castillo" turreted heritage volume on NW terrace (-11.5 X, -10.5 Z)
    mbSt.addBox(-11.5, 4.6, -10.5, 14.0, 8.8, 11.0, colSand, { groundY: 0.16 });
    mbSt.addCylinder(-18.0, 0.16, -6.0, 2.6, 2.5, 12.4, 20, colIvory, { groundY: 0.16 }); // Round stone castle turret!
    mbSt.addCylinder(-5.0, 0.16, -15.0, 2.4, 2.3, 11.4, 20, colIvory, { groundY: 0.16 });
    // Two-story Japanese Tea House / Pagoda Pavilion on NE garden island (+10.5 X, -8.5 Z, rising to Y = 15.6 m!)
    mbSt.addBox(10.5, 0.85, -8.5, 11.0, 1.35, 11.0, colDark, { groundY: 0.16 });
    mbSt.addBox(10.5, 3.6, -8.5, 8.4, 4.2, 8.4, colIvory, { groundY: 1.5 });
    mbSt.addBox(10.5, 8.2, -8.5, 6.2, 3.8, 6.2, colIvory, { groundY: 6.2 });
    for (const [dx, dz] of [[-4.4, -4.4], [4.4, -4.4], [4.4, 4.4], [-4.4, 4.4]]) mbLac.addCylinder(10.5 + dx, 1.5, -8.5 + dz, 0.22, 0.20, 4.5, 14, colVermilion, { groundY: 1.5 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Iconic Vermilion Japanese Torii Gate at Entrance + Curved Crimson Wooden Taiko-Bashi Bridge spanning the Koi Pond!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbLac = grp.addPrimitive(matLacquer, "torii_gate_and_crimson_bridge");
    const mbRoof = grp.addPrimitive(matRoof, "torii_cap_and_bridge_deck");

    // Iconic Vermilion Japanese Torii Entry Gate at South Entrance (0, Z = +17.5 m, height 8.4 m)!
    for (const sx of [-3.4, 3.4]) {
      mbLac.addCylinder(sx, 0.16, 17.5, 0.36, 0.30, 7.6, 18, colVermilion, { groundY: 0.16 });
      mbRoof.addCylinder(sx, 0.16, 17.5, 0.50, 0.44, 0.85, 16, colDark, { groundY: 0.16 });
    }
    mbLac.addBox(0, 6.2, 17.5, 9.6, 0.45, 0.42, colVermilion, { groundY: 6.0 }); // Nuki lower crossbeam
    mbLac.addBox(0, 7.6, 17.5, 11.4, 0.56, 0.65, colVermilion, { groundY: 7.4 }); // Kasagi top lintel
    mbRoof.addBox(0, 8.0, 17.5, 12.2, 0.34, 0.85, colDark, { groundY: 7.8 });
    // Sweeping Arched Crimson Japanese Taiko-Bashi Bridge spanning the Koi Pond (Z = -2.5..+11.5 m)!
    const segs = 16;
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs, u1 = (s + 1) / segs;
      const z0 = -2.5 + 14.0 * u0, z1 = -2.5 + 14.0 * u1;
      const y0 = 0.30 + 2.25 * Math.sin(Math.PI * u0), y1 = 0.30 + 2.25 * Math.sin(Math.PI * u1);
      mbRoof.addFlatQuad([-1.6, y0, z0], [1.6, y0, z0], [1.6, y1, z1], [-1.6, y1, z1], colCedar, { groundY: 0.2 });
      for (const sx of [-1.65, 1.65]) {
        mbLac.addTube([[sx, y0 + 0.95, z0], [sx, y1 + 0.95, z1]], 0.065, 10, colVermilion, { groundY: y0 });
        if (s % 2 === 0) mbLac.addCylinder(sx, y0, z0, 0.06, 0.06, 1.05, 10, colVermilion, { groundY: y0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Shoji lattice screens on Japanese Tea House & medieval arched windows on El Castillo!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlow = grp.addPrimitive(matGlow, "shoji_warm_screens");
    const mbRoof = grp.addPrimitive(matRoof, "shoji_timber_grids");
    for (const sz of [-4.22, -12.78]) {
      mbGlow.addBox(10.5, 3.6, sz, 6.2, 2.8, 0.08, colAmber, { groundY: 2.0, aoStrength: 0.08 });
      for (let i = -3; i <= 3; i++) mbRoof.addBox(10.5 + i * 0.95, 3.6, sz + (sz > -8 ? 0.06 : -0.06), 0.06, 2.9, 0.06, colDark, { groundY: 2.0 });
    }
    for (const wx of [-14.5, -11.5, -8.5]) mbGlow.addBox(wx, 5.2, -4.92, 1.4, 2.4, 0.10, colAmber, { groundY: 3.5, aoStrength: 0.08 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Stone castle crenellations & turret battlements!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "castillo_battlements");
    for (let x = -18; x <= -5; x += 2.1) mb.addBox(x, 9.4, -5.2, 1.15, 0.85, 0.65, colIvory, { groundY: 9.0 });
    mb.addRing(-18.0, 12.2, -6.0, 2.2, 2.9, 0.95, 16, colIvory, { groundY: 12.0 });
    mb.addRing(-5.0, 11.2, -15.0, 2.0, 2.7, 0.90, 16, colIvory, { groundY: 11.0 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic Double-Tier Upturned Sweeping Japanese Pagoda Roofs + Conical Castle Turret Roof!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbRoof = grp.addPrimitive(matRoof, "pagoda_curved_roofs_and_turrets");
    const mbLac = grp.addPrimitive(matLacquer, "pagoda_finial_spire");
    // Lower & Upper sweeping pagoda roofs at (+10.5 X, -8.5 Z, peaking at Y = 15.6 m!)
    mbRoof.addLathe(10.5, 5.6, -8.5, [[8.6, 0.0], [6.4, 0.7], [4.6, 1.7], [3.6, 2.2]], 4, colDark, { phase: Math.PI / 4, groundY: 5.5 });
    mbRoof.addLathe(10.5, 10.0, -8.5, [[6.8, 0.0], [4.8, 0.8], [2.4, 2.2], [0.5, 3.6], [0.0, 4.2]], 4, colDark, { phase: Math.PI / 4, groundY: 10.0 });
    mbLac.addCylinder(10.5, 14.0, -8.5, 0.14, 0.04, 1.8, 12, colAmber, { groundY: 13.8 });
    // Conical terracotta castle turret caps
    mbRoof.addLathe(-18.0, 13.0, -6.0, [[2.9, 0.0], [1.4, 1.6], [0.0, 2.8]], 20, colCedar, { groundY: 12.8 });
    mbRoof.addLathe(-5.0, 12.0, -15.0, [[2.7, 0.0], [1.3, 1.5], [0.0, 2.6]], 20, colCedar, { groundY: 11.8 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush Bosque Los Colomos Pines, Sakura/Cherry Blossom Trees, Bamboo & Stone Japanese Toro Lanterns!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "colomos_pines_and_sakura_trees");
    const mbSt = grp.addPrimitive(matStone, "japanese_stone_toro_lanterns");
    const mbGlow = grp.addPrimitive(matGlow, "toro_lantern_glows");

    for (const [tx, tz, col, sd] of [
      [-18, 14, colJade, 8601], [18, 14, colSakura, 8602], [-18, 4, colSakura, 8603], [18, 4, colJade, 8604],
      [-20, -16, colJade, 8605], [20, -16, colJade, 8606], [0, -17, colSakura, 8607],
      [-10, 16, colJade, 8608], [10, 16, colSakura, 8609], [19, -4, colJade, 8610],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.5, 9.4, colDark, col, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    // 6 Carved Granite Japanese Toro Garden Lanterns glowing softly around Koi Pond & Torii!
    for (const [lx, lz] of [[-5.5, 16.5], [5.5, 16.5], [-8.5, 9.5], [8.5, 9.5], [-4.5, -2.5], [4.5, -2.5]]) {
      mbSt.addLathe(lx, 0.16, lz, [[0.38, 0.0], [0.22, 0.35], [0.18, 1.15], [0.42, 1.35], [0.26, 1.75], [0.56, 1.95], [0.0, 2.35]], 6, colIvory, { groundY: 0.16 });
      mbGlow.addCylinder(lx, 1.42, lz, 0.22, 0.22, 0.30, 6, colAmber, { groundY: 1.3, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L86_Root", children: childNodes, isRoot: true, extras: { shardId: "L86", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L86", title: "Bosque Los Colomos Entrada Castillo Japones", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L86_bosque_los_colomos_entrada_castillo_japones.glb", builderScript: "build_L86.mjs",
    lat: 20.7064, lon: -103.3916, catedralOffsetM: [-4584.9, 0.0, -3286.0], yawDeg: 12.0,
    dimensionsM: { widthX: 46.0, heightY: 16.0, depthZ: 42.0 }, uiAccentHex: "#FFB74D",
    parts: ["L86_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L86_bosque_los_colomos_entrada_castillo_japones.glb:", JSON.stringify(stats));
}

buildBosqueColomosJapones();
