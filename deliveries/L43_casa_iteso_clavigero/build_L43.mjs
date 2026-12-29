#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L43 — Casa ITESO Clavigero (Luis Barragán)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L43_casa_iteso_clavigero.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCasaClavigero() {
  const scene = new GltfSceneBuilder("L43_Casa_ITESO_Clavigero_Luis_Barragan");

  const matStucco = scene.addMaterial("Estuco_Blanco_Barragan_1929", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.01, roughnessFactor: 0.86 });
  const matTile = scene.addMaterial("Teja_Terracota_Clavigero", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72, doubleSided: true });
  const matTimber = scene.addMaterial("Celosias_Cedro_Clavigero", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.70 });
  const matBot = scene.addMaterial("Jardin_Bugambilia_Clavigero", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matWater = scene.addMaterial("Agua_Fuente_Clavigero", { baseColorFactor: [0.54, 0.78, 0.68, 1], metallicFactor: 0.16, roughnessFactor: 0.10 });
  const matGlow = scene.addMaterial("Ventanas_Y_Faroles_Clavigero", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colWhite = hexToLinear("#F2E6D4");
  const colTerra = hexToLinear("#E06D3E");
  const colTileRed = hexToLinear("#C95734");
  const colCedar = hexToLinear("#8A5E3B");
  const colJade = hexToLinear("#2D6A4F");
  const colOchre = hexToLinear("#E6B44C");
  const colBoug = hexToLinear("#C94A6A");
  const colDark = hexToLinear("#3B322C");

  const childNodes = [];
  // Dimensions: 32 x 42 m (-16..+16 X, -21..+21 Z), heightY = 12.4 m

  // 1. Garden_Forecourt_And_Wall (Grounded 32 x 42 m compound + whitewashed Barragán perimeter wall!)
  {
    const grp = scene.createMeshGroup("Garden_Forecourt_And_Wall");
    const mb = grp.addPrimitive(matStucco, "clavigero_garden_walls");
    mb.addBox(0, 0.14, 0, 32.0, 0.28, 42.0, colWhite, { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.42, -5.0, 26.0, 0.28, 28.0, colWhite, { groundY: 0.0 });
    // Iconic thick whitewashed monolithic garden perimeter walls with stepped Barragán copings
    mb.addBox(-9.5, 1.55, 20.5, 12.5, 2.55, 0.62, colWhite, { groundY: 0.28 });
    mb.addBox(9.5, 1.55, 20.5, 12.5, 2.55, 0.62, colWhite, { groundY: 0.28 });
    mb.addBox(0, 1.55, -20.5, 31.6, 2.55, 0.62, colWhite, { groundY: 0.28 });
    for (const sx of [-15.5, 15.5]) mb.addBox(sx, 1.55, 0, 0.62, 2.55, 41.2, colWhite, { groundY: 0.28 });
    childNodes.push(scene.addNode({ name: "Garden_Forecourt_And_Wall", mesh: grp.index }));
  }

  // 2. Monolithic_Stucco_Main_House (Crisp interlocking Mediterranean-Moorish Barragán stucco cubes!)
  {
    const grp = scene.createMeshGroup("Monolithic_Stucco_Main_House");
    const mb = grp.addPrimitive(matStucco, "barragan_stucco_volumes");
    const mbGlow = grp.addPrimitive(matGlow, "clavigero_warm_interiors");

    const baseY = 0.56;
    mb.addBox(-1.5, baseY + 4.4, -5.5, 22.0, 8.8, 20.0, colWhite, { groundY: baseY, aoStrength: 0.26 });
    // Iconic taller Moorish-Tapatío corner mirador tower rising to Y = 12.2 m on NW corner!
    mb.addBox(-9.0, baseY + 5.8, -10.5, 7.6, 11.6, 8.2, colWhite, { groundY: baseY });
    // Projecting South entrance volume + recessed deep-shadow windows
    mb.addBox(4.5, baseY + 4.1, 6.0, 10.5, 8.2, 6.2, colWhite, { groundY: baseY });
    for (const [wx, wy, wz] of [[-8.5, 6.4, 4.6], [-2.5, 6.4, 4.6], [4.5, 6.4, 9.2], [-9.0, 9.8, -6.3]]) {
      mbGlow.addBox(wx, wy, wz, 2.2, 2.4, 0.14, colOchre, { groundY: wy - 1.2, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Monolithic_Stucco_Main_House", mesh: grp.index }));
  }

  // 3. Terracotta_Pitched_Tile_Roofs (Authentic handcrafted pitched terracotta barrel-tile eaves!)
  {
    const grp = scene.createMeshGroup("Terracotta_Pitched_Tile_Roofs");
    const mbTile = grp.addPrimitive(matTile, "clavigero_terracotta_roofs");
    mbTile.addPitchedTileRoof(-1.5, 9.36, -5.5, 22.4, 2.15, 20.4, colTileRed, { maxCourses: 34, groundY: 9.0 });
    mbTile.addPitchedTileRoof(-9.0, 12.16, -10.5, 7.8, 1.45, 8.4, colTerra, { maxCourses: 18, groundY: 11.5 });
    mbTile.addPitchedTileRoof(4.5, 8.76, 6.0, 10.8, 1.55, 6.6, colTileRed, { ridgeAlong: "x", maxCourses: 22, groundY: 8.5 });
    childNodes.push(scene.addNode({ name: "Terracotta_Pitched_Tile_Roofs", mesh: grp.index }));
  }

  // 4. Timber_Celosia_Screens (Signature Luis Barragán carved cedar latticework celosías!)
  {
    const grp = scene.createMeshGroup("Timber_Celosia_Screens");
    const mbTim = grp.addPrimitive(matTimber, "barragan_cedar_celosias");

    // 4 Intricate criss-cross wooden Moorish celosía window screens & projecting wooden balconies!
    for (const [cx, cy, cz, cw, ch] of [[-8.5, 6.4, 4.95, 2.6, 2.8], [-2.5, 6.4, 4.95, 2.6, 2.8], [4.5, 6.4, 9.45, 3.2, 2.8], [-9.0, 9.8, -6.1, 2.4, 2.4]]) {
      mbTim.addBox(cx, cy - ch * 0.5, cz + 0.35, cw + 0.4, 0.22, 0.85, colCedar, { groundY: cy - 1.5 });
      for (let i = -4; i <= 4; i++) mbTim.addBox(cx + i * (cw / 9), cy, cz + 0.16, 0.06, ch, 0.12, colCedar, { groundY: cy - 1.5 });
      for (let j = -4; j <= 4; j++) mbTim.addBox(cx, cy + j * (ch / 9), cz + 0.16, cw, 0.06, 0.12, colCedar, { groundY: cy - 1.5 });
    }
    childNodes.push(scene.addNode({ name: "Timber_Celosia_Screens", mesh: grp.index }));
  }

  // 5. Arched_Loggia_Veranda (Recessed horseshoe-inflected Moorish veranda arches!)
  {
    const grp = scene.createMeshGroup("Arched_Loggia_Veranda");
    const mb = grp.addPrimitive(matStucco, "moorish_arched_loggia");
    mb.addArcadeRow(-5.2, 0.56, 5.2, 3, 3.6, 4.4, 1.15, 0.62, colWhite, { segs: 16, groundY: 0.56 });
    mb.addArcadeRow(10.2, 0.56, -4.5, 4, 3.8, 4.4, 1.15, 0.62, colWhite, { yaw: Math.PI * 0.5, segs: 16, groundY: 0.56 });
    childNodes.push(scene.addNode({ name: "Arched_Loggia_Veranda", mesh: grp.index }));
  }

  // 6. Stepped_Rooftop_Terrace (Sculptural Barragán stepped terrace & parapet staircase!)
  {
    const grp = scene.createMeshGroup("Stepped_Rooftop_Terrace");
    const mb = grp.addPrimitive(matStucco, "stepped_barragan_terrace");
    for (let s = 0; s < 8; s++) mb.addBox(-12.2, 4.8 + s * 0.45, 2.2 - s * 0.62, 2.2, 0.45, 0.68, colWhite, { groundY: 4.5 });
    mb.addBox(-11.2, 6.2, -1.5, 0.42, 4.2, 6.8, colTerra, { groundY: 4.5 });
    childNodes.push(scene.addNode({ name: "Stepped_Rooftop_Terrace", mesh: grp.index }));
  }

  // 7. Carved_Wooden_Entry_Gate (Deep recessed Tapatío cedar gate & tiled canopy!)
  {
    const grp = scene.createMeshGroup("Carved_Wooden_Entry_Gate");
    const mbTim = grp.addPrimitive(matTimber, "carved_entry_gate");
    const mbTile = grp.addPrimitive(matTile, "entry_gate_tile_hood");
    mbTim.addBox(0, 1.95, 20.5, 4.8, 3.3, 0.34, colCedar, { groundY: 0.28 });
    for (let i = -5; i <= 5; i++) mbTim.addBox(i * 0.42, 1.95, 20.7, 0.14, 3.1, 0.08, colDark, { groundY: 0.28 });
    mbTile.addPitchedTileRoof(0, 3.75, 20.5, 6.2, 0.95, 2.2, colTileRed, { ridgeAlong: "x", maxCourses: 18, groundY: 3.5 });
    childNodes.push(scene.addNode({ name: "Carved_Wooden_Entry_Gate", mesh: grp.index }));
  }

  // 8. Garden_Fountain_And_Foliage (Octagonal Moorish star fountain + lush bougainvillea garden!)
  {
    const grp = scene.createMeshGroup("Garden_Fountain_And_Foliage");
    const mbStone = grp.addPrimitive(matStucco, "moorish_star_fountain");
    const mbWater = grp.addPrimitive(matWater, "garden_fountain_water");
    const mbBot = grp.addPrimitive(matBot, "bougainvillea_and_garden_trees");

    // Octagonal tiled Moorish courtyard reflection fountain in front garden (Z = +13.5 m)
    mbStone.addRing(-2.5, 0.28, 13.5, 2.4, 2.9, 0.62, 8, colTerra, { phase: Math.PI / 8, groundY: 0.28 });
    mbWater.addCylinder(-2.5, 0.78, 13.5, 2.38, 2.38, 0.05, 16, colJade, { capBottom: false, groundY: 0.28 });
    // Lush Colonia Americana bougainvillea & laurel garden surrounding Casa Clavigero!
    for (const [gx, gz, col, sd] of [
      [-11.5, 15.5, colBoug, 4301], [11.5, 15.5, colJade, 4302], [-11.5, 9.5, colJade, 4303],
      [11.5, 9.5, colBoug, 4304], [-12.5, -16.5, colJade, 4305], [12.5, -16.5, colBoug, 4306],
      [0, -17.5, colJade, 4307], [12.5, -4.5, colJade, 4308], [-12.5, -4.5, colBoug, 4309],
      [4.5, 15.5, colJade, 4310], [-6.5, 16.5, colBoug, 4311],
    ]) {
      mbBot.addTreeCluster(gx, 0.28, gz, 2, 1.5, 7.2, colCedar, col, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 15 });
    }
    childNodes.push(scene.addNode({ name: "Garden_Fountain_And_Foliage", mesh: grp.index }));
  }

  scene.addNode({ name: "CasaClavigero_Root", children: childNodes, isRoot: true, extras: { shardId: "L43", architect: "Luis Barragán (1929)", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L43", title: "Casa ITESO Clavigero (Luis Barragán)", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L43_casa_iteso_clavigero.glb", builderScript: "build_L43.mjs",
    lat: 20.67432, lon: -103.36278, catedralOffsetM: [-1588.6, 0.0, 265.7], yawDeg: 0.0,
    dimensionsM: { widthX: 32.0, heightY: 12.5, depthZ: 42.0 }, uiAccentHex: "#FF6B00",
    parts: ["CasaClavigero_Root", "Garden_Forecourt_And_Wall", "Monolithic_Stucco_Main_House", "Terracotta_Pitched_Tile_Roofs", "Timber_Celosia_Screens", "Arched_Loggia_Veranda", "Stepped_Rooftop_Terrace", "Carved_Wooden_Entry_Gate", "Garden_Fountain_And_Foliage"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L43_casa_iteso_clavigero.glb:", JSON.stringify(stats));
}

buildCasaClavigero();
