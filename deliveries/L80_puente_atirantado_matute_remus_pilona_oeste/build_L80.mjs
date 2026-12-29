#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L80 — Puente Atirantado Matute Remus Pilona Oeste
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L80_puente_atirantado_matute_remus_pilona_oeste.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMatuteRemusPylon() {
  const scene = new GltfSceneBuilder("L80_Puente_Atirantado_Matute_Remus_Pilona_Oeste");

  const matConc = scene.addMaterial("Concreto_Matute_L80", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.76, doubleSided: true });
  const matRoad = scene.addMaterial("Asfalto_LazaroCardenas_L80", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.88 });
  const matCable = scene.addMaterial("Tirantes_Acero_Matute_L80", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Barreras_Acusticas_Cristal_L80", { baseColorFactor: [0.86, 0.88, 0.84, 0.42], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matBot = scene.addMaterial("Parque_Lineal_Matute_L80", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Atirantada_Ambar_L80", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.54, 0.10] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F5F2EC");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic 2011 Cable-Stayed Bridge "Puente Atirantado Matute Remus" West Pylon over Av. Lázaro Cárdenas & López Mateos: 52 x 42 x 34 m!

  // 1. Plaza_Plinth_And_Steps (Grounded Lázaro Cárdenas linear under-bridge skate/pedestrian park apron + 0.16m curbs!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbRoad = grp.addPrimitive(matRoad, "matute_ground_roadway");
    const mbConc = grp.addPrimitive(matConc, "matute_underbridge_park_016m");
    mbRoad.addBox(0, 0.02, 0, 52.0, 0.04, 34.0, colDark, { groundY: 0.0 });
    // Central landscaped linear pedestrian park directly beneath the elevated cable-stayed bridge!
    mbConc.addBox(0, 0.08, 0, 50.0, 0.16, 16.0, colLight, { groundY: 0.0 });
    for (const sz of [-8.02, 8.02]) mbConc.addBox(0, 0.085, sz, 50.4, 0.17, 0.28, colWhite, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Soaring 41.6m Sculptural White Concrete "A-Frame / Portal" Cable-Stayed Bridge Pylon!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matConc, "matute_west_pylon_tower");

    // Heavy twin flared trapezoidal reinforced concrete portal pylon legs rising cleanly from Y=0.16 -> Y=41.6 m!
    for (const sz of [-11.5, 11.5]) {
      const sign = sz > 0 ? 1 : -1;
      mb.addTube([[0, 0.16, sz], [0, 12.0, sz * 0.96], [0, 26.0, sz * 0.86], [0, 40.8, sz * 0.72]], 1.45, 22, colWhite, { groundY: 0.16 });
      mb.addBox(0, 1.2, sz, 4.4, 2.2, 4.4, colStone, { groundY: 0.16 }); // Grounded pylon footing pier
    }
    // Signature arched upper concrete portal cross-beam tying twin legs at Y = 39.8 m + lower bridge-deck saddle beam at Y = 7.6 m!
    mb.addTube([[0, 39.8, -8.8], [0, 41.4, 0], [0, 39.8, 8.8]], 1.35, 20, colWhite, { groundY: 38.0 });
    mb.addBox(0, 7.2, 0, 3.6, 1.45, 24.5, colStone, { groundY: 6.5 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Signature Fan-Array of 48 Tensioned Steel Stay-Cables radiating symmetrically from both pylon legs down to the deck!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbCable = grp.addPrimitive(matCable, "matute_48_stay_cables");
    const mbConc = grp.addPrimitive(matConc, "cable_anchor_blisters");

    // 12 Pairs of steel stay-cables on East & West spans anchored along both North & South pylon towers (48 stay-cables total)!
    for (const sz of [-1, 1]) {
      for (const dir of [-1, 1]) {
        for (let c = 0; c < 12; c++) {
          const anchorY = 17.5 + c * 1.92;
          const anchorZ = sz * (11.2 - c * 0.24);
          const deckX = dir * (4.2 + c * 1.88);
          const deckZ = sz * 10.6;
          mbCable.addTube([[0, anchorY, anchorZ], [deckX, 8.8, deckZ]], 0.085, 12, c % 3 === 0 ? colGold : colWhite, { groundY: 8.5 });
          mbConc.addCylinder(deckX, 8.6, deckZ, 0.22, 0.18, 0.65, 12, colOrange, { groundY: 8.5 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Elevated 52m 6-lane bridge box-girder deck + jersey barriers + glass noise barriers!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbConc = grp.addPrimitive(matConc, "matute_bridge_box_girder");
    const mbRoad = grp.addPrimitive(matRoad, "matute_elevated_asphalt_lanes");
    const mbGlass = grp.addPrimitive(matGlass, "matute_glass_windscreens");

    mbConc.addBox(0, 8.15, 0, 52.0, 1.05, 22.0, colLight, { groundY: 7.5 });
    mbRoad.addBox(0, 8.72, 0, 51.8, 0.12, 20.2, colDark, { groundY: 8.5 });
    for (const sz of [-10.4, 0.0, 10.4]) mbConc.addBox(0, 9.25, sz, 52.0, 0.96, 0.54, sz === 0 ? colOrange : colWhite, { groundY: 8.7 });
    for (const sz of [-10.8, 10.8]) mbGlass.addBox(0, 10.1, sz, 51.2, 1.25, 0.08, [0.86, 0.88, 0.84, 0.40], { groundY: 9.4 });
    // Dashed white lane stripes across 6-lane bridge deck
    for (const lz of [-6.8, -3.4, 3.4, 6.8]) {
      for (let x = -23; x <= 23; x += 5.5) mbConc.addBox(x, 8.80, lz, 2.6, 0.02, 0.20, colWhite, { groundY: 8.7 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Aerodynamic chamfered steel wind-nose fairings running both outer bridge deck edges!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "bridge_aerodynamic_wind_fairings");
    for (const sz of [-11.3, 11.3]) mb.addTube([[-26.0, 8.2, sz], [26.0, 8.2, sz]], 0.42, 10, colWhite, { groundY: 8.0 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Pylon apex aerodynamic crown caps & glowing warm-amber aviation beacons at Y = 42.0 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbCable = grp.addPrimitive(matCable, "pylon_crown_masts");
    const mbGlow = grp.addPrimitive(matGlow, "pylon_apex_beacons");
    for (const sz of [-8.2, 8.2]) {
      mbCable.addCylinder(0, 40.6, sz, 0.16, 0.08, 1.4, 14, colWhite, { groundY: 40.0 });
      mbGlow.addSphere(0, 42.0, sz, 0.22, 0.22, 0.22, 10, 14, colOrange, { groundY: 41.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Signature Matute Remus illuminated amber/orange LED pylon strips + under-bridge park trees & highway lamps!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "underbridge_park_trees");
    const mbCable = grp.addPrimitive(matCable, "bridge_deck_light_masts");
    const mbGlow = grp.addPrimitive(matGlow, "matute_signature_amber_lighting");

    // Signature architectural night-ready warm amber LED bars tracing both pylon legs & arch!
    for (const sz of [-11.5, 11.5]) mbGlow.addTube([[1.5, 9.0, sz * 0.96], [1.5, 39.5, sz * 0.72]], 0.16, 12, colOrange, { groundY: 9.0, aoStrength: 0.04 });
    mbGlow.addTube([[1.4, 39.8, -8.5], [1.4, 41.4, 0], [1.4, 39.8, 8.5]], 0.18, 12, colAmber, { groundY: 38.0, aoStrength: 0.04 });
    for (const lx of [-20, -10, 10, 20]) {
      mbCable.addCylinder(lx, 9.4, 0, 0.12, 0.08, 5.2, 12, colDark, { groundY: 9.4 });
      for (const sz of [-1, 1]) mbGlow.addBox(lx, 14.5, sz * 1.4, 0.34, 0.12, 0.65, colAmber, { groundY: 14.0, aoStrength: 0.04 });
    }
    for (const [tx, tz, sd] of [
      [-20, 4.5, 8001], [-10, 4.5, 8002], [10, 4.5, 8003], [20, 4.5, 8004],
      [-20, -4.5, 8005], [-10, -4.5, 8006], [10, -4.5, 8007], [20, -4.5, 8008],
      [-22, 14.5, 8009], [22, 14.5, 8010], [-22, -14.5, 8011], [22, -14.5, 8012],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 2, 1.4, 6.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 11, canopyLonSegs: 14 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L80_Root", children: childNodes, isRoot: true, extras: { shardId: "L80", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L80", title: "Puente Atirantado Matute Remus Pilona Oeste", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L80_puente_atirantado_matute_remus_pilona_oeste.glb", builderScript: "build_L80.mjs",
    lat: 20.6649, lon: -103.3892, catedralOffsetM: [-4335.3, 0.0, 1308.7], yawDeg: 88.0,
    dimensionsM: { widthX: 52.0, heightY: 42.0, depthZ: 34.0 }, uiAccentHex: "#FF6B00",
    parts: ["L80_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L80_puente_atirantado_matute_remus_pilona_oeste.glb:", JSON.stringify(stats));
}

buildMatuteRemusPylon();
