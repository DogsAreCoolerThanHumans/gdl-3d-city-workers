#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P28 — Camellón Comercial Av. Rafael Sanzio con Retorno y Señalética
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P28_camellon_comercial_rafael_sanzio_retorno.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCamellonSanzio() {
  const scene = new GltfSceneBuilder("P28_Camellon_Comercial_Rafael_Sanzio");

  const matConc = scene.addMaterial("Camellon_Concreto_Sanzio", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matSteel = scene.addMaterial("Acero_Parabus_Sanzio", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Parabus_Sanzio", { baseColorFactor: [0.84, 0.88, 0.84, 1], metallicFactor: 0.14, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Palmas_Agaves_Sanzio", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Y_Chevrons_Sanzio", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.58, 0.12] });

  const colConc = hexToLinear("#DDD6CB");
  const colSand = hexToLinear("#C4B5A0");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#3B3835");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 9 x 52 m (-4.5..+4.5 X, -26..+26 Z), heightY ~8.6 m

  // 1. Tapered_UTurn_Curbed_Median
  {
    const grp = scene.createMeshGroup("Tapered_UTurn_Curbed_Median");
    const mb = grp.addPrimitive(matConc, "sanzio_tapered_median");
    mb.addBox(0, 0.08, 0, 5.6, 0.16, 42.0, colConc, { groundY: 0.0, aoStrength: 0.26 });
    // Tapered U-turn bay bullnoses at North (-21..-25.5 m) & South (+21..+25.5 m)
    for (const dir of [-1, 1]) {
      mb.addFlatQuad([-2.8, 0.16, dir * 21.0], [2.8, 0.16, dir * 21.0], [1.2, 0.16, dir * 25.0], [-1.2, 0.16, dir * 25.0], colConc, { groundY: 0.0 });
      mb.addCylinder(0, 0.0, dir * 24.8, 1.25, 1.20, 0.16, 24, colSand, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Tapered_UTurn_Curbed_Median", mesh: grp.index }));
  }

  // 2. Chevron_Safety_Bollards (Yellow-and-black U-turn chevron bollards & reflectors!)
  {
    const grp = scene.createMeshGroup("Chevron_Safety_Bollards");
    const mbSteel = grp.addPrimitive(matSteel, "chevron_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "chevron_amber_bands");

    for (const dir of [-1, 1]) {
      for (let i = -3; i <= 3; i++) {
        const bx = i * 0.72, bz = dir * (24.4 - Math.abs(i) * 0.65);
        mbSteel.addCylinder(bx, 0.16, bz, 0.09, 0.08, 0.92, 18, colDark, { groundY: 0.16 });
        mbGlow.addRing(bx, 0.56, bz, 0.082, 0.094, 0.14, 18, colAmber, { groundY: 0.5, aoStrength: 0.04 });
        mbGlow.addRing(bx, 0.84, bz, 0.080, 0.092, 0.14, 18, colOrange, { groundY: 0.8, aoStrength: 0.04 });
      }
      // Tall yellow/black double-chevron U-turn warning board at each nose
      mbSteel.addCylinder(0, 0.16, dir * 22.8, 0.055, 0.055, 2.35, 14, colDark, { groundY: 0.16 });
      mbGlow.addBox(0, 2.25, dir * 22.8, 0.88, 0.68, 0.08, colAmber, { groundY: 2.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Chevron_Safety_Bollards", mesh: grp.index }));
  }

  // 3. Terraced_Stone_Palm_Planters (Terraced stone planters + royal palms + agave clusters!)
  {
    const grp = scene.createMeshGroup("Terraced_Stone_Palm_Planters");
    const mbConc = grp.addPrimitive(matConc, "terraced_palm_planters");
    const mbBot = grp.addPrimitive(matBot, "sanzio_palms_and_agaves");

    for (const pz of [-19.0, -14.5, -10.0, 10.0, 14.5, 19.0]) {
      mbConc.addBox(0, 0.36, pz, 4.4, 0.42, 4.0, colSand, { groundY: 0.16 });
      mbConc.addBox(0, 0.62, pz, 3.6, 0.24, 3.2, colConc, { groundY: 0.40 });
      const h = 6.8 + (Math.abs(pz) > 15 ? 0.9 : 0.0);
      mbConc.addCylinder(0, 0.72, pz, 0.26, 0.15, h, 20, colSand, { rings: 8, groundY: 0.72 });
      for (let f = 0; f < 16; f++) {
        const a = (TAU * f) / 16 + pz * 0.2;
        mbBot.addTube([[0, 0.72 + h, pz], [1.35 * Math.cos(a), 1.65 + h, pz + 1.35 * Math.sin(a)], [2.75 * Math.cos(a), 0.35 + h, pz + 2.75 * Math.sin(a)]], 0.16, 10, colJade, { groundY: 0.8 });
      }
      for (const [ax, az] of [[-1.1, -1.0], [1.1, -1.0], [-1.1, 1.0], [1.1, 1.0]]) {
        for (let l = 0; l < 18; l++) {
          const a = (TAU * l) / 18;
          mbBot.addTube([[ax, 0.74, pz + az], [ax + 0.42 * Math.cos(a), 1.08, pz + az + 0.42 * Math.sin(a)], [ax + 0.68 * Math.cos(a), 0.92, pz + az + 0.68 * Math.sin(a)]], 0.036, 10, colJade, { groundY: 0.7 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Terraced_Stone_Palm_Planters", mesh: grp.index }));
  }

  // 4. Transit_Waiting_Island_Shelter (Modern glass-and-steel central transit waiting island!)
  {
    const grp = scene.createMeshGroup("Transit_Waiting_Island_Shelter");
    const mbSteel = grp.addPrimitive(matSteel, "island_shelter_structure");
    const mbGlass = grp.addPrimitive(matGlass, "island_shelter_glazing");
    const mbGlow = grp.addPrimitive(matGlow, "island_shelter_led_strip");

    // 11 m central transit waiting island shelter (Z = -5.5..+5.5 m)
    for (const pz of [-5.0, 0.0, 5.0]) {
      mbSteel.addCylinder(0, 0.16, pz, 0.12, 0.10, 3.25, 18, colDark, { groundY: 0.16 });
      mbSteel.addTube([[-1.65, 3.55, pz], [0, 3.35, pz], [1.65, 3.55, pz]], 0.09, 12, colDark, { groundY: 3.2 });
    }
    mbGlass.addFlatQuad([-1.75, 3.58, -5.6], [0, 3.38, -5.6], [0, 3.38, 5.6], [-1.75, 3.58, 5.6], colConc, { groundY: 3.3 });
    mbGlass.addFlatQuad([0, 3.38, -5.6], [1.75, 3.58, -5.6], [1.75, 3.58, 5.6], [0, 3.38, 5.6], colConc, { groundY: 3.3 });
    mbGlow.addBox(0, 3.26, 0, 0.24, 0.08, 10.6, colAmber, { groundY: 3.1, aoStrength: 0.04 });
    // Central glass windscreen + double-sided waiting benches
    mbGlass.addBox(0, 1.68, 0, 0.08, 2.55, 9.4, colConc, { groundY: 0.4 });
    for (const sx of [-0.65, 0.65]) {
      for (let sl = 0; sl < 6; sl++) mbSteel.addBox(sx, 0.58, -3.8 + sl * 1.5, 0.48, 0.06, 1.32, colSand, { groundY: 0.5 });
    }
    childNodes.push(scene.addNode({ name: "Transit_Waiting_Island_Shelter", mesh: grp.index }));
  }

  // 5. Directional_Signage_Totems (Illuminated Plaza Galerías / Av. Vallarta wayfinding totems!)
  {
    const grp = scene.createMeshGroup("Directional_Signage_Totems");
    const mbSteel = grp.addPrimitive(matSteel, "sanzio_signage_totems");
    const mbGlow = grp.addPrimitive(matGlow, "totem_backlit_directions");
    for (const tz of [-7.5, 7.5]) {
      mbSteel.addBox(0, 1.95, tz, 1.45, 3.6, 0.34, colDark, { groundY: 0.16 });
      mbGlow.addBox(0, 2.85, tz, 1.18, 0.85, 0.38, colOrange, { groundY: 2.0, aoStrength: 0.04 });
      mbGlow.addBox(0, 1.65, tz, 1.18, 1.15, 0.38, colAmber, { groundY: 1.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Directional_Signage_Totems", mesh: grp.index }));
  }

  // 6. TwinHead_LED_Luminaires (6 Contemporary double-head Rafael Sanzio streetlamps!)
  {
    const grp = scene.createMeshGroup("TwinHead_LED_Luminaires");
    const mbSteel = grp.addPrimitive(matSteel, "sanzio_luminaire_masts");
    const mbGlow = grp.addPrimitive(matGlow, "sanzio_led_heads");

    for (const lz of [-21.0, -16.0, -11.0, -6.5, 6.5, 11.0, 16.0, 21.0]) {
      mbSteel.addLathe(0, 0.16, lz, [[0.20, 0.0], [0.20, 0.35], [0.13, 0.65], [0.085, 7.65]], 28, colDark, { groundY: 0.16 });
      for (const sx of [-1, 1]) {
        mbSteel.addTube([[0, 7.45, lz], [sx * 0.95, 8.05, lz], [sx * 2.05, 8.25, lz]], 0.052, 18, colDark, { groundY: 7.4 });
        mbSteel.addBox(sx * 2.25, 8.28, lz, 0.72, 0.12, 0.34, colDark, { groundY: 8.0 });
        mbGlow.addBox(sx * 2.25, 8.20, lz, 0.60, 0.06, 0.26, colAmber, { groundY: 8.0, aoStrength: 0.04 });
      }
    }
    // Protective median steel pedestrian guardrail along central transit island approaches (double horizontal rail!)
    for (const sx of [-2.4, 2.4]) {
      for (const zOff of [-1.0, 1.0]) {
        mbSteel.addTube([[sx, 0.95, zOff * 5.8], [sx, 0.95, zOff * 10.2]], 0.032, 16, colDark, { groundY: 0.8 });
        mbSteel.addTube([[sx, 0.56, zOff * 5.8], [sx, 0.56, zOff * 10.2]], 0.028, 16, colOrange, { groundY: 0.5 });
        for (let i = 0; i <= 10; i++) mbSteel.addCylinder(sx, 0.16, zOff * (5.8 + 4.4 * (i / 10)), 0.025, 0.025, 0.82, 14, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "TwinHead_LED_Luminaires", mesh: grp.index }));
  }

  scene.addNode({ name: "CamellonSanzio_Root", children: childNodes, isRoot: true, extras: { shardId: "P28", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P28", title: "Camellon Comercial Av. Rafael Sanzio con Retorno y Senaletica", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P28_camellon_comercial_rafael_sanzio_retorno.glb", builderScript: "build_P28.mjs",
    lat: 20.67585, lon: -103.43055, catedralOffsetM: [-8634.3, 0.0, 96.3], yawDeg: 14.0,
    dimensionsM: { widthX: 9.0, heightY: 9.0, depthZ: 52.0 }, uiAccentHex: "#FFB74D",
    parts: ["CamellonSanzio_Root", "Tapered_UTurn_Curbed_Median", "Chevron_Safety_Bollards", "Terraced_Stone_Palm_Planters", "Transit_Waiting_Island_Shelter", "Directional_Signage_Totems", "TwinHead_LED_Luminaires"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P28_camellon_comercial_rafael_sanzio_retorno.glb:", JSON.stringify(stats));
}

buildCamellonSanzio();
