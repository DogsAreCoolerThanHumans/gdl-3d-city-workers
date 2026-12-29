#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P26 — Camellón Arterial Av. Vallarta con Refugio Peatonal y Palmeras
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P26_camellon_arterial_av_vallarta_refugio_palmeras.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCamellonVallarta() {
  const scene = new GltfSceneBuilder("P26_Camellon_Arterial_Av_Vallarta");

  const matConc = scene.addMaterial("Guarniciones_Vallarta_P26", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matPaver = scene.addMaterial("Adoquin_Refugio_Vallarta", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.82 });
  const matSteel = scene.addMaterial("Barandales_Y_Postes_P26", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matBot = scene.addMaterial("Palmeras_Y_Bugambilias_P26", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Bolardos_Y_Luminarias_P26", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.58, 0.12] });

  const colConc = hexToLinear("#DCD5C9");
  const colSand = hexToLinear("#C5B49C");
  const colPalm = hexToLinear("#3D6E4B");
  const colPaver = hexToLinear("#B8663E");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#3B3835");
  const colBoug = hexToLinear("#C94A6A");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: widthX = 60 m (-30..+30), heightY = 12.5 m, depthZ = 9.5 m (-4.75..+4.75)

  // 1. Stepped_Beveled_Median_Curbs
  {
    const grp = scene.createMeshGroup("Stepped_Beveled_Median_Curbs");
    const mb = grp.addPrimitive(matConc, "vallarta_stepped_median_curbs");
    for (const [cx, len] of [[-16.2, 23.0], [16.2, 23.0]]) {
      mb.addBox(cx, 0.08, 0, len, 0.16, 6.2, colConc, { groundY: 0.0, aoStrength: 0.26 });
      mb.addBox(cx, 0.22, 0, len - 0.8, 0.14, 5.2, colSand, { groundY: 0.16 });
    }
    for (const ex of [-27.8, 27.8]) {
      mb.addCylinder(ex, 0.0, 0, 3.1, 3.0, 0.16, 32, colConc, { groundY: 0.0 });
      mb.addCylinder(ex, 0.16, 0, 2.5, 2.4, 0.14, 28, colSand, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Stepped_Beveled_Median_Curbs", mesh: grp.index }));
  }

  // 2. Pedestrian_Refuge_Bay_Guardrails (Textured-paver refuge bay + steel guardrails + tactile mats!)
  {
    const grp = scene.createMeshGroup("Pedestrian_Refuge_Bay_Guardrails");
    const mbPaver = grp.addPrimitive(matPaver, "refuge_textured_pavers");
    const mbSteel = grp.addPrimitive(matSteel, "refuge_steel_guardrails");
    const mbGlow = grp.addPrimitive(matGlow, "refuge_tactile_tiles");

    for (let ix = -7; ix <= 7; ix++) {
      for (let iz = -5; iz <= 5; iz++) {
        mbPaver.addBox(ix * 0.56, 0.04, iz * 0.54, 0.50, 0.06, 0.48, (ix + iz) % 2 === 0 ? colPaver : colSand, { groundY: 0.0 });
      }
    }
    // Staggered steel pedestrian refuge guardrails & tactile warning strips along North & South edges!
    for (const sz of [-2.85, 2.85]) {
      mbGlow.addBox(0, 0.075, sz * 0.92, 7.6, 0.02, 0.58, colAmber, { groundY: 0.06, aoStrength: 0.08 });
      for (let i = -10; i <= 10; i++) mbGlow.addCylinder(i * 0.34, 0.084, sz * 0.92, 0.032, 0.024, 0.016, 8, colOrange, { groundY: 0.06 });
      for (const [xA, xB] of [[-4.4, -1.2], [1.2, 4.4]]) {
        for (const ry of [0.58, 1.05]) mbSteel.addTube([[xA, ry, sz], [xB, ry, sz]], 0.036, 12, colDark, { groundY: 0.4 });
        for (let p = 0; p <= 8; p++) mbSteel.addCylinder(xA + (xB - xA) * (p / 8), 0.06, sz, 0.020, 0.020, 1.02, 8, colDark, { groundY: 0.06 });
      }
    }
    childNodes.push(scene.addNode({ name: "Pedestrian_Refuge_Bay_Guardrails", mesh: grp.index }));
  }

  // 3. Washingtonia_Palm_Row (10 Towering 11.8 m sculpted Washingtonia palms!)
  {
    const grp = scene.createMeshGroup("Washingtonia_Palm_Row");
    const mbTrunk = grp.addPrimitive(matConc, "washingtonia_palm_trunks");
    const mbFrond = grp.addPrimitive(matBot, "washingtonia_palm_crowns");

    const xs = [-26.5, -21.8, -17.1, -12.4, -7.8, 7.8, 12.4, 17.1, 21.8, 26.5];
    for (let i = 0; i < xs.length; i++) {
      const px = xs[i], h = 9.4 + (i % 3) * 0.85;
      mbTrunk.addCylinder(px, 0.28, 0, 0.32, 0.18, h, 20, colSand, { rings: 8, groundY: 0.28 });
      const topY = 0.28 + h;
      // 20 Radiating arched Washingtonia fan-palm fronds + petticoat frond ring!
      for (let f = 0; f < 20; f++) {
        const a = (TAU * f) / 20 + i * 0.4;
        const elev = f % 2 === 0 ? 1.35 : 0.45;
        mbFrond.addTube([[px, topY, 0], [px + 1.45 * Math.cos(a), topY + elev, 1.45 * Math.sin(a)], [px + 2.85 * Math.cos(a), topY - 0.55 + elev * 0.3, 2.85 * Math.sin(a)]], 0.17, 10, f % 2 === 0 ? colPalm : shadeColor(colPalm, 1.12), { groundY: 1.0 });
      }
      mbTrunk.addLathe(px, topY - 1.4, 0, [[0.42, 0.0], [0.52, 0.7], [0.36, 1.35]], 18, colPaver, { groundY: topY - 1.5 });
    }
    childNodes.push(scene.addNode({ name: "Washingtonia_Palm_Row", mesh: grp.index }));
  }

  // 4. Bougainvillea_Planter_Tiers (Stepped blooming bougainvillea & jade hedges!)
  {
    const grp = scene.createMeshGroup("Bougainvillea_Planter_Tiers");
    const mbConc = grp.addPrimitive(matConc, "tiered_planter_curbs");
    const mbBot = grp.addPrimitive(matBot, "bougainvillea_hedges");

    for (const sx of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const bx = sx * (7.2 + i * 3.8);
        mbConc.addBox(bx, 0.42, 0, 3.0, 0.32, 3.6, colConc, { groundY: 0.28 });
        for (let k = 0; k < 7; k++) {
          const a = (TAU * k) / 7 + i;
          mbBot.addSphere(bx + 0.85 * Math.cos(a), 0.92 + (k % 2) * 0.18, 0.85 * Math.sin(a), 0.65, 0.48, 0.65, 12, 16, k % 2 === 0 ? colBoug : colPalm, { groundY: 0.5 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Bougainvillea_Planter_Tiers", mesh: grp.index }));
  }

  // 5. Warm_Amber_Uplight_Bollards (24 Sculpted warm amber uplight bollards!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_Uplight_Bollards");
    const mbSteel = grp.addPrimitive(matSteel, "amber_uplight_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "bollard_amber_lenses");

    for (let x = -27; x <= 27; x += 4.5) {
      if (Math.abs(x) < 5.0) continue;
      for (const sz of [-2.55, 2.55]) {
        mbSteel.addCylinder(x, 0.16, sz, 0.11, 0.095, 0.96, 16, colDark, { groundY: 0.16 });
        mbGlow.addCylinder(x, 0.96, sz, 0.098, 0.098, 0.14, 16, colAmber, { groundY: 0.8, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_Uplight_Bollards", mesh: grp.index }));
  }

  // 6. DualArm_Arterial_LightMasts (6 Tall 10.5 m dual-arm Av. Vallarta arterial masts!)
  {
    const grp = scene.createMeshGroup("DualArm_Arterial_LightMasts");
    const mbSteel = grp.addPrimitive(matSteel, "arterial_light_masts");
    const mbGlow = grp.addPrimitive(matGlow, "arterial_led_heads");

    for (const lx of [-22.8, -11.8, -5.2, 5.2, 11.8, 22.8]) {
      mbSteel.addLathe(lx, 0.28, 0, [[0.24, 0.0], [0.24, 0.45], [0.16, 0.85], [0.095, 9.6]], 24, colDark, { groundY: 0.28 });
      for (const sz of [-1, 1]) {
        mbSteel.addTube([[lx, 9.4, 0], [lx, 10.1, sz * 1.15], [lx, 10.35, sz * 2.45]], 0.058, 14, colDark, { groundY: 9.0 });
        mbSteel.addBox(lx, 10.38, sz * 2.65, 0.36, 0.14, 0.82, colDark, { groundY: 10.0 });
        mbGlow.addBox(lx, 10.28, sz * 2.65, 0.28, 0.06, 0.68, colAmber, { groundY: 10.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "DualArm_Arterial_LightMasts", mesh: grp.index }));
  }

  scene.addNode({ name: "CamellonVallarta_Root", children: childNodes, isRoot: true, extras: { shardId: "P26", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P26", title: "Camellon Arterial Av. Vallarta con Refugio Peatonal y Palmeras", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P26_camellon_arterial_av_vallarta_refugio_palmeras.glb", builderScript: "build_P26.mjs",
    lat: 20.67825, lon: -103.42585, catedralOffsetM: [-8145.7, 0.0, -169.4], yawDeg: 92.0,
    dimensionsM: { widthX: 60.0, heightY: 12.5, depthZ: 9.5 }, uiAccentHex: "#FF6B00",
    parts: ["CamellonVallarta_Root", "Stepped_Beveled_Median_Curbs", "Pedestrian_Refuge_Bay_Guardrails", "Washingtonia_Palm_Row", "Bougainvillea_Planter_Tiers", "Warm_Amber_Uplight_Bollards", "DualArm_Arterial_LightMasts"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P26_camellon_arterial_av_vallarta_refugio_palmeras.glb:", JSON.stringify(stats));
}

buildCamellonVallarta();
