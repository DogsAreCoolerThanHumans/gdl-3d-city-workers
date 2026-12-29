#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L65 — Centro Comercial Real Vallarta Esquina Av. Guadalupe y Clouthier
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L65_centro_comercial_real_vallarta_guadalupe_clouthier.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildCentroRealVallarta() {
  const scene = new GltfSceneBuilder("L65_Centro_Comercial_Real_Vallarta");

  const matConcrete = scene.addMaterial("Banqueta_Estacionamiento_CRV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Plaza_CRV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTile = scene.addMaterial("Teja_Terracota_CRV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.68, doubleSided: true });
  const matSteel = scene.addMaterial("Acero_HVAC_CRV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Locales_CRV", { baseColorFactor: [0.30, 0.28, 0.26, 1], metallicFactor: 0.22, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Ficus_Jardineras_CRV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Tactil_Y_Letreros_CRV", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCream = hexToLinear("#E8DCC8");
  const colSand = hexToLinear("#CFAF89");
  const colTerra = hexToLinear("#B7643E");
  const colWhite = hexToLinear("#F3F0EA");
  const colDark = hexToLinear("#413E3B");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#46825A");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 78 x 56 m (-39..+39 X, -28..+28 Z), L-shaped neighborhood shopping plaza on North & West
  // with recessed curbed parking bays & planter islands in the SE court!

  // 1. Perimeter_Banquetas_016m_Curbs
  {
    const grp = scene.createMeshGroup("Perimeter_Banquetas_016m_Curbs");
    const mb = grp.addPrimitive(matConcrete, "crv_perimeter_banquetas");
    mb.addBox(0, 0.02, 0, 78.0, 0.04, 56.0, colDark, { groundY: 0.0 });
    // Continuous 0.16 m raised perimeter banquetas + L-shaped retail plinth
    for (const sz of [-26.2, 26.2]) mb.addBox(0, 0.08, sz, 76.4, 0.16, 3.2, colCream, { groundY: 0.0 });
    for (const sx of [-37.2, 37.2]) mb.addBox(sx, 0.08, 0, 3.2, 0.16, 54.4, colCream, { groundY: 0.0 });
    mb.addBox(0, 0.08, -14.0, 72.0, 0.16, 22.0, colSand, { groundY: 0.0 });
    mb.addBox(-24.0, 0.08, 10.0, 24.0, 0.16, 30.0, colSand, { groundY: 0.0 });
    // Parking stall stripes painted on recessed SE asphalt parking court
    for (let x = -8; x <= 32; x += 3.2) {
      mb.addBox(x, 0.048, 4.5, 0.14, 0.015, 4.8, colWhite, { groundY: 0.04 });
      mb.addBox(x, 0.048, 16.5, 0.14, 0.015, 4.8, colWhite, { groundY: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // 2. Wheelchair_Corner_Ramps_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Corner_Ramps_Aprons");
    const mbConc = grp.addPrimitive(matConcrete, "crv_ramps_and_aprons");
    const mbTact = grp.addPrimitive(matGlow, "crv_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 36.8, cz = sz * 25.8;
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 2.0, colWhite, { groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.2, 0.168, cz - sz * 0.2, 1.65, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
    }
    // Wide South Av. Guadalupe & East Av. Clouthier parking entrance driveway aprons
    mbConc.addFlatQuad([8.0, 0.04, 27.9], [16.0, 0.04, 27.9], [16.0, 0.165, 24.4], [8.0, 0.165, 24.4], colWhite, { groundY: 0.0 });
    mbConc.addFlatQuad([38.9, 0.04, 6.0], [38.9, 0.04, 14.0], [35.4, 0.165, 14.0], [35.4, 0.165, 6.0], colWhite, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Wheelchair_Corner_Ramps_Aprons", mesh: grp.index }));
  }

  // 3. Curbed_Parking_Planter_Islands (Curbed parking tree islands + perimeter ficus!)
  {
    const grp = scene.createMeshGroup("Curbed_Parking_Planter_Islands");
    const mbConc = grp.addPrimitive(matConcrete, "parking_planter_curbs");
    const mbBot = grp.addPrimitive(matBot, "parking_ficus_trees");
    const islands = [[-6, 10.5], [8, 10.5], [22, 10.5], [32, 10.5], [-6, 22.5], [24, 22.5], [-36, -18], [-36, 0], [-36, 18], [0, -25.8], [26, -25.8], [-24, 25.8], [-24, -25.8], [36, -12], [36, 0], [36, 18]];
    for (let i = 0; i < islands.length; i++) {
      const [ix, iz] = islands[i];
      mbConc.addBox(ix, 0.12, iz, 3.2, 0.20, 3.2, colCream, { groundY: 0.04 });
      mbBot.addTreeCluster(ix, 0.20, iz, 2, 1.2, 8.2 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 6500 + i * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "Curbed_Parking_Planter_Islands", mesh: grp.index }));
  }

  // 4. Colonnaded_Retail_Wings (L-shaped colonnaded 2-story retail plaza!)
  {
    const grp = scene.createMeshGroup("Colonnaded_Retail_Wings");
    const mbSt = grp.addPrimitive(matStucco, "colonnaded_retail_wings");
    const mbGlass = grp.addPrimitive(matGlass, "retail_storefront_glass");
    const mbGlow = grp.addPrimitive(matGlow, "retail_marquee_signs");

    // North main retail wing (X = -34..+34, Z = -23..-7, H = 9.6 m) + West anchor wing (X = -34..-15, Z = -7..+22, H = 11.4 m)
    mbSt.addBox(0, 4.96, -15.5, 68.0, 9.6, 15.0, colCream, { groundY: 0.16 });
    mbSt.addBox(-24.5, 5.86, 7.5, 19.0, 11.4, 30.0, colSand, { groundY: 0.16 });
    // Continuous arched colonnade portales wrapping both interior court faces using addArcadeRow!
    mbSt.addArcadeRow(9.0, 0.16, -7.2, 10, 4.8, 4.8, 1.15, 0.65, colWhite, { segs: 14, groundY: 0.16 });
    mbSt.addArcadeRow(-14.2, 0.16, 7.5, 6, 4.8, 4.8, 1.15, 0.65, colWhite, { yaw: Math.PI * 0.5, segs: 14, groundY: 0.16 });
    // Recessed ground & 2nd-level boutique storefronts + illuminated corner plaza sign pylon
    for (let i = 0; i < 10; i++) {
      const sx = -12.6 + i * 4.8;
      mbGlass.addBox(sx, 2.2, -8.0, 3.6, 3.4, 0.14, colDark, { groundY: 0.16 });
      mbGlass.addBox(sx, 6.8, -7.9, 3.4, 2.4, 0.14, colDark, { groundY: 5.0 });
      mbGlow.addBox(sx, 4.6, -7.1, 3.2, 0.55, 0.14, i % 2 === 0 ? colOrange : colAmber, { groundY: 4.0, aoStrength: 0.04 });
    }
    // Corner Real Vallarta shopping plaza monument sign pylon at SE corner (X = +33, Z = +22, H = 13.5 m!)
    mbSt.addBox(33.5, 6.8, 22.5, 3.4, 13.2, 1.4, colTerra, { groundY: 0.16 });
    for (let t = 0; t < 4; t++) mbGlow.addBox(33.5, 3.4 + t * 2.4, 22.5, 2.8, 1.5, 1.55, t % 2 === 0 ? colAmber : colOrange, { groundY: 2.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Colonnaded_Retail_Wings", mesh: grp.index }));
  }

  // 5. Pitched_Terracotta_Canopies
  {
    const grp = scene.createMeshGroup("Pitched_Terracotta_Canopies");
    const mbTile = grp.addPrimitive(matTile, "pitched_terracotta_canopies");
    mbTile.addPitchedTileRoof(9.0, 9.75, -7.2, 50.0, 1.85, 3.2, colTerra, { ridgeAlong: "x", singleSlope: true, maxCourses: 32, groundY: 9.0 });
    mbTile.addPitchedTileRoof(-14.2, 11.55, 7.5, 3.2, 1.85, 30.0, colTerra, { singleSlope: true, maxCourses: 24, groundY: 11.0 });
    // Central grand corner entrance pediment gable roof over L-junction
    mbTile.addPitchedTileRoof(-14.5, 11.55, -7.5, 12.0, 2.65, 12.0, colTerra, { maxCourses: 18, groundY: 11.0 });
    childNodes.push(scene.addNode({ name: "Pitched_Terracotta_Canopies", mesh: grp.index }));
  }

  // 6. Waterproof_Azoteas_Parapets
  {
    const grp = scene.createMeshGroup("Waterproof_Azoteas_Parapets");
    const mbAz = grp.addPrimitive(matTile, "crv_waterproof_azoteas");
    const mbSt = grp.addPrimitive(matStucco, "crv_roof_parapets");
    for (const [cx, cz, w, d, y, col] of [[0, -15.5, 68, 15, 9.76, colWhite], [-24.5, 7.5, 19, 30, 11.56, colTerra]]) {
      mbAz.addBox(cx, y + 0.04, cz, w - 0.5, 0.08, d - 0.5, col, { groundY: y });
      mbSt.addBox(cx, y + 0.50, cz - d * 0.5 + 0.16, w, 1.0, 0.30, colCream, { groundY: y });
      mbSt.addBox(cx, y + 0.50, cz + d * 0.5 - 0.16, w, 1.0, 0.30, colCream, { groundY: y });
      mbSt.addBox(cx - w * 0.5 + 0.16, y + 0.50, cz, 0.30, 1.0, d, colCream, { groundY: y });
      mbSt.addBox(cx + w * 0.5 - 0.16, y + 0.50, cz, 0.30, 1.0, d, colCream, { groundY: y });
    }
    childNodes.push(scene.addNode({ name: "Waterproof_Azoteas_Parapets", mesh: grp.index }));
  }

  // 7. Rooftop_Skylights_HVAC_Units
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_HVAC_Units");
    const mbSteel = grp.addPrimitive(matSteel, "crv_rooftop_hvac_solar");
    const mbGlass = grp.addPrimitive(matGlass, "crv_rooftop_skylights");
    for (let x = -26; x <= 26; x += 6.5) {
      mbGlass.addLathe(x, 9.88, -15.5, [[1.65, 0.0], [1.10, 0.55], [0.0, 0.92]], 4, colWhite, { phase: Math.PI / 4, groundY: 9.8 });
      mbSteel.addBox(x, 10.32, -19.8, 2.2, 0.95, 1.6, colWhite, { groundY: 9.8 });
      mbSteel.addRing(x, 10.82, -19.8, 0.32, 0.44, 0.06, 16, colDark, { groundY: 10.5 });
    }
    for (let z = -2; z <= 18; z += 5.0) {
      mbSteel.addBox(-24.5, 12.12, z, 2.6, 1.02, 1.8, colWhite, { groundY: 11.6 });
      mbSteel.addRing(-24.5, 12.66, z, 0.36, 0.50, 0.06, 16, colDark, { groundY: 12.0 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_HVAC_Units", mesh: grp.index }));
  }

  scene.addNode({ name: "CentroRealVallarta_Root", children: childNodes, isRoot: true, extras: { shardId: "L65", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L65", title: "Centro Comercial Real Vallarta Esquina Av. Guadalupe y Clouthier", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L65_centro_comercial_real_vallarta_guadalupe_clouthier.glb", builderScript: "build_L65.mjs",
    lat: 20.66915, lon: -103.43365, catedralOffsetM: [-8956.6, 0.0, 838.1], yawDeg: 18.0,
    dimensionsM: { widthX: 78.0, heightY: 14.5, depthZ: 56.0 }, uiAccentHex: "#FFB74D",
    parts: ["CentroRealVallarta_Root", "Perimeter_Banquetas_016m_Curbs", "Wheelchair_Corner_Ramps_Aprons", "Curbed_Parking_Planter_Islands", "Colonnaded_Retail_Wings", "Pitched_Terracotta_Canopies", "Waterproof_Azoteas_Parapets", "Rooftop_Skylights_HVAC_Units"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L65_centro_comercial_real_vallarta_guadalupe_clouthier.glb:", JSON.stringify(stats));
}

buildCentroRealVallarta();
