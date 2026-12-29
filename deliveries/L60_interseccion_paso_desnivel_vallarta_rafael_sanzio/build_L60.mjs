#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L60 — Intersección y Paso a Desnivel Av. Vallarta y Rafael Sanzio
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L60_interseccion_paso_desnivel_vallarta_rafael_sanzio.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildVallartaSanzioInterchange() {
  const scene = new GltfSceneBuilder("L60_Interseccion_Paso_Desnivel_Vallarta_Sanzio");

  const matRoad = scene.addMaterial("Asfalto_Intercambio_L60", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.88 });
  const matConc = scene.addMaterial("Concreto_Puente_Pilas_L60", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.82, doubleSided: true });
  const matSteel = scene.addMaterial("Porticos_Senaletica_L60", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matBot = scene.addMaterial("Jardines_Camellon_L60", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Y_Semaforos_L60", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.56, 0.12] });

  const colLight = hexToLinear("#E2DCD2");
  const colSand = hexToLinear("#C4B8A8");
  const colAsphalt = hexToLinear("#44413E");
  const colOrange = hexToLinear("#FF6B00");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 118 x 52 m (-59..+59 X, -26..+26 Z), heightY = 11.4 m — Av. Vallarta elevated bridge over Av. Rafael Sanzio!

  // 1. Corner_Sidewalks_016m_WheelchairRamps (Grounded roadway + 4 quadrant 0.16m sidewalks & tactile ramps!)
  {
    const grp = scene.createMeshGroup("Corner_Sidewalks_016m_WheelchairRamps");
    const mbRoad = grp.addPrimitive(matRoad, "interchange_asphalt_bed");
    const mbConc = grp.addPrimitive(matConc, "quadrant_sidewalks_016m");
    const mbGlow = grp.addPrimitive(matGlow, "quadrant_tactile_mats");

    mbRoad.addBox(0, 0.02, 0, 118.0, 0.04, 52.0, colAsphalt, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const qx = sx * 38.0, qz = sz * 21.0;
        mbConc.addBox(qx, 0.08, qz, 38.0, 0.16, 9.6, colLight, { groundY: 0.0 });
        mbConc.addBox(qx, 0.085, sz * 16.2, 38.2, 0.17, 0.28, colSand, { groundY: 0.0 });
        // Tactile corner wheelchair ramp facing Rafael Sanzio crossing
        mbConc.addBox(sx * 19.8, 0.09, sz * 17.5, 2.2, 0.14, 1.8, colLight, { groundY: 0.0 });
        mbGlow.addBox(sx * 20.0, 0.168, sz * 17.5, 1.65, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
    }
    childNodes.push(scene.addNode({ name: "Corner_Sidewalks_016m_WheelchairRamps", mesh: grp.index }));
  }

  // 2. Grounded_Abutment_Walls_Piers (Reinforced concrete MSE abutment walls + fluted bridge piers!)
  {
    const grp = scene.createMeshGroup("Grounded_Abutment_Walls_Piers");
    const mb = grp.addPrimitive(matConc, "abutment_walls_and_fluted_piers");
    // Stepped earth-retaining concrete ramp abutments on West (-58..-24 X) & East (+24..+58 X)
    const segs = 12;
    for (const dir of [-1, 1]) {
      for (let s = 0; s < segs; s++) {
        const u = (s + 0.5) / segs;
        const x = dir * (58.0 - 34.0 * u);
        const h = 0.25 + 5.75 * u;
        mb.addBox(x, h * 0.5 + 0.04, 0, 2.95, h, 17.6, s % 2 === 0 ? colLight : colSand, { groundY: 0.04 });
      }
    }
    // 3 Rows x 3 Fluted cylindrical reinforced concrete highway piers supporting the central span (-14, 0, +14 X)!
    for (const px of [-14.0, 0.0, 14.0]) {
      mb.addBox(px, 5.65, 0, 1.85, 0.85, 17.4, colSand, { groundY: 5.2 });
      for (const pz of [-6.4, 0.0, 6.4]) {
        mb.addCylinder(px, 0.04, pz, 0.72, 0.65, 5.25, 22, colLight, { flutes: 12, fluteDepth: 0.06, rings: 3, groundY: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Grounded_Abutment_Walls_Piers", mesh: grp.index }));
  }

  // 3. Elevated_Bridge_Deck_Barriers (116 m grade-separated bridge deck + concrete jersey barriers!)
  {
    const grp = scene.createMeshGroup("Elevated_Bridge_Deck_Barriers");
    const mbConc = grp.addPrimitive(matConc, "bridge_deck_and_jersey_barriers");
    const mbRoad = grp.addPrimitive(matRoad, "bridge_deck_asphalt");

    // Central clear-span prestressed box-girder bridge deck (-24..+24 X, Y = 6.0 m)
    mbConc.addBox(0, 5.85, 0, 49.0, 0.85, 18.0, colLight, { groundY: 5.0 });
    mbRoad.addBox(0, 6.32, 0, 48.6, 0.12, 16.4, colAsphalt, { groundY: 6.0 });
    // Sculpted New Jersey safety barrier parapets running full length of bridge & both approach ramps!
    for (const sz of [-8.6, 0.0, 8.6]) {
      mbConc.addBox(0, 6.82, sz, 49.0, 0.96, 0.56, sz === 0 ? colOrange : colSand, { groundY: 6.2 });
    }
    // Dashed white lane stripes across elevated bridge deck
    for (const lz of [-4.2, 4.2]) {
      for (let x = -22; x <= 22; x += 5.5) mbConc.addBox(x, 6.39, lz, 2.6, 0.02, 0.22, colLight, { groundY: 6.3 });
    }
    childNodes.push(scene.addNode({ name: "Elevated_Bridge_Deck_Barriers", mesh: grp.index }));
  }

  // 4. Camellon_Splitter_Islands (Landscaped splitter islands + lush corner shade trees!)
  {
    const grp = scene.createMeshGroup("Camellon_Splitter_Islands");
    const mbConc = grp.addPrimitive(matConc, "splitter_islands");
    const mbBot = grp.addPrimitive(matBot, "interchange_corner_trees");

    for (const sz of [-18.5, 18.5]) {
      mbConc.addBox(0, 0.10, sz, 3.6, 0.18, 13.5, colLight, { groundY: 0.04 });
      mbBot.addBox(0, 0.18, sz, 2.8, 0.10, 12.2, colJade, { groundY: 0.12 });
    }
    // Lush off-asphalt Zapopan trees on all 4 interchange corner quadrants + splitter medians!
    for (const [gx, gz, sd] of [
      [-48, -21, 6001], [-34, -21, 6002], [-22, -21, 6003], [22, -21, 6004], [34, -21, 6005], [48, -21, 6006],
      [-48, 21, 6007], [-34, 21, 6008], [-22, 21, 6009], [22, 21, 6010], [34, 21, 6011], [48, 21, 6012],
      [0, -21, 6013], [0, 21, 6014], [-55, -21, 6015], [55, 21, 6016],
    ]) {
      mbBot.addTreeCluster(gx, 0.16, gz, 2, 1.8, 8.8, colAsphalt, sd % 2 === 0 ? colJade : colJadeLight, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 14 });
    }
    childNodes.push(scene.addNode({ name: "Camellon_Splitter_Islands", mesh: grp.index }));
  }

  // 5. Overhead_Sign_Gantries_Signals (Twin emerald Zapopan highway gantries over bridge!)
  {
    const grp = scene.createMeshGroup("Overhead_Sign_Gantries_Signals");
    const mbSteel = grp.addPrimitive(matSteel, "interchange_sign_gantries");
    for (const gx of [-22.0, 22.0]) {
      for (const sz of [-8.8, 8.8]) mbSteel.addCylinder(gx, 6.2, sz, 0.18, 0.15, 5.1, 16, colAsphalt, { groundY: 6.2 });
      mbSteel.addTube([[gx, 11.1, -9.0], [gx, 11.1, 9.0]], 0.14, 14, colAsphalt, { groundY: 10.5 });
      mbSteel.addTube([[gx, 10.2, -9.0], [gx, 10.2, 9.0]], 0.12, 14, colAsphalt, { groundY: 10.0 });
      for (let z = -8.5; z <= 8.5; z += 1.5) mbSteel.addTube([[gx, 10.2, z], [gx, 11.1, z + 0.75]], 0.05, 8, colSand, { groundY: 10.0 });
      for (const sz of [-4.4, 4.4]) mbSteel.addBox(gx + (gx > 0 ? 0.25 : -0.25), 10.65, sz, 0.16, 1.85, 5.8, colJade, { groundY: 9.5 });
    }
    childNodes.push(scene.addNode({ name: "Overhead_Sign_Gantries_Signals", mesh: grp.index }));
  }

  // 6. Warm_LED_Arterial_Luminaires
  {
    const grp = scene.createMeshGroup("Warm_LED_Arterial_Luminaires");
    const mbSteel = grp.addPrimitive(matSteel, "bridge_luminaire_masts");
    const mbGlow = grp.addPrimitive(matGlow, "bridge_led_heads");
    for (let x = -48; x <= 48; x += 12) {
      const y0 = Math.abs(x) < 24 ? 7.2 : 0.2 + 5.8 * Math.max(0, 1 - (Math.abs(x) - 24) / 34);
      mbSteel.addCylinder(x, y0, 0, 0.12, 0.085, 4.0, 14, colAsphalt, { groundY: y0 });
      for (const sz of [-1, 1]) {
        mbSteel.addTube([[x, y0 + 3.8, 0], [x, y0 + 4.15, sz * 1.85]], 0.048, 10, colAsphalt, { groundY: y0 + 3.5 });
        mbGlow.addBox(x, y0 + 4.08, sz * 1.95, 0.34, 0.12, 0.65, colAmber, { groundY: y0 + 3.5, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Warm_LED_Arterial_Luminaires", mesh: grp.index }));
  }

  scene.addNode({ name: "Vallarta_Sanzio_Interchange_Root", children: childNodes, isRoot: true, extras: { shardId: "L60", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L60", title: "Interseccion y Paso a Desnivel Av. Vallarta y Rafael Sanzio", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L60_interseccion_paso_desnivel_vallarta_rafael_sanzio.glb", builderScript: "build_L60.mjs",
    lat: 20.67875, lon: -103.43015, catedralOffsetM: [-8592.7, 0.0, -224.8], yawDeg: 92.0,
    dimensionsM: { widthX: 118.0, heightY: 11.5, depthZ: 52.0 }, uiAccentHex: "#FF6B00",
    parts: ["Vallarta_Sanzio_Interchange_Root", "Corner_Sidewalks_016m_WheelchairRamps", "Grounded_Abutment_Walls_Piers", "Elevated_Bridge_Deck_Barriers", "Camellon_Splitter_Islands", "Overhead_Sign_Gantries_Signals", "Warm_LED_Arterial_Luminaires"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L60_interseccion_paso_desnivel_vallarta_rafael_sanzio.glb:", JSON.stringify(stats));
}

buildVallartaSanzioInterchange();
