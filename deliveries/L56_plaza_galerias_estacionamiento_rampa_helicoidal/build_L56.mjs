#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L56 — Plaza Galerías Estacionamiento Multinivel y Rampa Helicoidal Poniente
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L56_plaza_galerias_estacionamiento_rampa_helicoidal.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildGaleriasParkingWest() {
  const scene = new GltfSceneBuilder("L56_Plaza_Galerias_Estacionamiento_Helicoidal");

  const matConc = scene.addMaterial("Concreto_Estacionamiento_G", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.84, doubleSided: true });
  const matLouver = scene.addMaterial("Celosias_Estacionamiento_G", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.56, roughnessFactor: 0.42 });
  const matSteel = scene.addMaterial("Acero_Solares_Estacionamiento", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Torres_Elevador_G", { baseColorFactor: [0.30, 0.29, 0.27, 1], metallicFactor: 0.24, roughnessFactor: 0.10 });
  const matGlow = scene.addMaterial("Luminarias_Estacionamiento_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.56, 0.12] });

  const colLight = hexToLinear("#E2DCD2");
  const colSand = hexToLinear("#C4B9AA");
  const colDark = hexToLinear("#5A5652");
  const colOrange = hexToLinear("#FF6B00");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 84 x 68 m (-42..+42 X, -34..+34 Z), heightY = 18.2 m
  // Main 4-level reinforced concrete parking deck block (X = -38..+18, Z = -28..+28) + signature helical twin-lane ramp cylinder at East (X = +28, Z = 0, r = 11.5 m)!

  // 1. Perimeter_Sidewalks_016m_Aprons
  {
    const grp = scene.createMeshGroup("Perimeter_Sidewalks_016m_Aprons");
    const mb = grp.addPrimitive(matConc, "parking_perimeter_sidewalks");
    mb.addBox(0, 0.02, 0, 84.0, 0.04, 68.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 82.2, 0.16, 66.2, colLight, { groundY: 0.0 });
    for (const sz of [-33.2, 33.2]) mb.addBox(0, 0.085, sz, 82.6, 0.17, 0.28, colSand, { groundY: 0.0 });
    for (const sx of [-41.2, 41.2]) mb.addBox(sx, 0.085, 0, 0.28, 0.17, 66.6, colSand, { groundY: 0.0 });
    // South & North multi-lane concrete driveway entry aprons + corner wheelchair ramps
    for (const dz of [-32.0, 32.0]) mb.addFlatQuad([-18, 0.04, dz], [-6, 0.04, dz], [-6, 0.165, dz * 0.88], [-18, 0.165, dz * 0.88], colLight, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Perimeter_Sidewalks_016m_Aprons", mesh: grp.index }));
  }

  // 2. Ground_Entry_Booths_Barriers
  {
    const grp = scene.createMeshGroup("Ground_Entry_Booths_Barriers");
    const mbSteel = grp.addPrimitive(matSteel, "parking_entry_booths_plumas");
    const mbGlow = grp.addPrimitive(matGlow, "entry_wayfinding_leds");
    for (const [bx, bz] of [[-15, 29.5], [-9, 29.5], [-15, -29.5], [-9, -29.5]]) {
      mbSteel.addBox(bx, 1.35, bz, 1.4, 2.35, 2.4, colDark, { groundY: 0.16 });
      mbSteel.addBox(bx, 2.62, bz, 2.2, 0.22, 3.2, colOrange, { groundY: 2.5 });
      mbSteel.addTube([[bx + 0.72, 1.05, bz], [bx + 3.45, 1.05, bz]], 0.045, 10, colAmber, { groundY: 1.0 });
      mbGlow.addBox(bx, 2.62, bz + (bz > 0 ? 1.62 : -1.62), 1.8, 0.16, 0.06, colAmber, { groundY: 2.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Ground_Entry_Booths_Barriers", mesh: grp.index }));
  }

  // 3. MultiLevel_Concrete_Decks_Louvers (4 Stacked concrete decks + rhythmic architectural louvers!)
  {
    const grp = scene.createMeshGroup("MultiLevel_Concrete_Decks_Louvers");
    const mbConc = grp.addPrimitive(matConc, "parking_four_concrete_decks");
    const mbLouver = grp.addPrimitive(matLouver, "parking_sunscreen_louvers");

    // 4 Open-air reinforced concrete parking decks (Y = 0.16, 3.8, 7.4, 11.0, 14.6 m)
    const deckYs = [3.8, 7.4, 11.0, 14.6];
    for (const dy of deckYs) {
      mbConc.addBox(-10.0, dy, 0, 56.0, 0.42, 54.0, colLight, { groundY: dy - 0.2 });
      // Concrete crash parapet walls wrapping every deck level
      for (const sz of [-26.8, 26.8]) mbConc.addBox(-10.0, dy + 0.65, sz, 56.2, 1.05, 0.34, colSand, { groundY: dy });
      for (const sx of [-37.8, 17.8]) mbConc.addBox(sx, dy + 0.65, 0, 0.34, 1.05, 54.0, colSand, { groundY: dy });
    }
    // Structural grid of 30 reinforced concrete columns supporting all 4 decks
    for (let x = -34; x <= 14; x += 12) {
      for (let z = -22; z <= 22; z += 11) {
        mbConc.addCylinder(x, 0.16, z, 0.44, 0.44, 14.5, 14, colSand, { groundY: 0.16 });
      }
    }
    // Rhythmic vertical terracotta/bronze architectural sun-screen louvers sheathing West, North & South facades!
    for (let x = -36; x <= 16; x += 1.45) {
      for (const sz of [-27.2, 27.2]) mbLouver.addBox(x, 7.6, sz, 0.16, 13.8, 0.55, Math.round(x) % 4 === 0 ? colGold : colDark, { groundY: 0.5 });
    }
    for (let z = -25; z <= 25; z += 1.45) {
      mbLouver.addBox(-38.2, 7.6, z, 0.55, 13.8, 0.16, Math.round(z) % 4 === 0 ? colOrange : colDark, { groundY: 0.5 });
    }
    childNodes.push(scene.addNode({ name: "MultiLevel_Concrete_Decks_Louvers", mesh: grp.index }));
  }

  // 4. Helical_TwinLane_Access_Ramp (Iconic sculptural Plaza Galerías twin-lane helical ramp!)
  {
    const grp = scene.createMeshGroup("Helical_TwinLane_Access_Ramp");
    const mbConc = grp.addPrimitive(matConc, "helical_ramp_slabs_core");
    const mbSteel = grp.addPrimitive(matSteel, "helical_ramp_guardrails_columns");

    const rx = 28.5, rz = 0.0, rIn = 4.2, rOut = 11.4;
    // Central cylindrical reinforced concrete core drum & 16 perimeter vertical support piers!
    mbConc.addCylinder(rx, 0.16, rz, rIn, rIn, 15.8, 32, colSand, { groundY: 0.16 });
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      mbConc.addCylinder(rx + (rOut + 0.35) * Math.cos(a), 0.16, rz + (rOut + 0.35) * Math.sin(a), 0.34, 0.34, 15.8, 12, colLight, { groundY: 0.16 });
    }
    // 4 Full helical revolutions climbing smoothly from Y = 0.25 -> 14.65 m with outer crash parapet & guardrail!
    const turns = 4.0, steps = 96;
    const railPts = [];
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps, t1 = (s + 1) / steps;
      const a0 = t0 * turns * TAU, a1 = t1 * turns * TAU;
      const y0 = 0.24 + 14.4 * t0, y1 = 0.24 + 14.4 * t1;
      const i0 = [rx + rIn * Math.cos(a0), y0, rz + rIn * Math.sin(a0)];
      const i1 = [rx + rIn * Math.cos(a1), y1, rz + rIn * Math.sin(a1)];
      const o0 = [rx + rOut * Math.cos(a0), y0, rz + rOut * Math.sin(a0)];
      const o1 = [rx + rOut * Math.cos(a1), y1, rz + rOut * Math.sin(a1)];
      mbConc.addFlatQuad(i0, i1, o1, o0, colLight, { groundY: 0.16 });
      mbConc.addFlatQuad(o1, o0, [o0[0], y0 + 1.15, o0[2]], [o1[0], y1 + 1.15, o1[2]], colSand, { groundY: 0.16 });
      railPts.push([o0[0], y0 + 1.25, o0[2]]);
    }
    mbSteel.addTube(railPts, 0.08, 10, colOrange, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Helical_TwinLane_Access_Ramp", mesh: grp.index }));
  }

  // 5. Corner_Stair_Elevator_Towers (2 Glazed mall-access elevator & stair cores!)
  {
    const grp = scene.createMeshGroup("Corner_Stair_Elevator_Towers");
    const mbConc = grp.addPrimitive(matConc, "elevator_stair_cores");
    const mbGlass = grp.addPrimitive(matGlass, "elevator_curtain_glass");
    const mbGlow = grp.addPrimitive(matGlow, "elevator_level_signs");

    for (const [tx, tz] of [[15.5, -24.5], [15.5, 24.5]]) {
      mbConc.addBox(tx, 9.2, tz, 6.2, 18.0, 6.2, colSand, { groundY: 0.16 });
      mbGlass.addBox(tx + 3.15, 9.2, tz, 0.16, 16.4, 4.4, colDark, { groundY: 0.5 });
      mbGlow.addBox(tx + 3.25, 16.5, tz, 0.14, 1.4, 4.8, colOrange, { groundY: 15.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Corner_Stair_Elevator_Towers", mesh: grp.index }));
  }

  // 6. Rooftop_Solar_Shade_Canopies (Top-deck steel solar carport canopies covering 14.6 m deck!)
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Shade_Canopies");
    const mbSteel = grp.addPrimitive(matSteel, "solar_carport_trusses_panels");

    const baseY = 14.8;
    // 3 Long East-West tilted solar parking shade canopies across the top roof deck!
    for (const rz of [-16.0, 0.0, 16.0]) {
      for (let x = -32; x <= 12; x += 11) {
        mbSteel.addCylinder(x, baseY, rz, 0.18, 0.16, 3.0, 14, colDark, { groundY: baseY });
        mbSteel.addTube([[x, baseY + 2.8, rz - 4.2], [x, baseY + 3.4, rz + 4.2]], 0.11, 10, colDark, { groundY: baseY + 2.5 });
      }
      // 24 High-detail photovoltaic canopy panels per carport row (72 panels total!)
      for (let i = 0; i < 24; i++) {
        const px = -34.0 + (48.0 * i) / 23;
        mbSteel.addFlatQuad([px - 0.92, baseY + 2.86, rz - 4.2], [px + 0.92, baseY + 2.86, rz - 4.2], [px + 0.92, baseY + 3.46, rz + 4.2], [px - 0.92, baseY + 3.46, rz + 4.2], i % 2 === 0 ? colDark : colJade, { groundY: baseY + 2.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_Shade_Canopies", mesh: grp.index }));
  }

  // 7. Parking_LightMasts_Wayfinding (Top-deck perimeter light masts + wayfinding totems + trees!)
  {
    const grp = scene.createMeshGroup("Parking_LightMasts_Wayfinding");
    const mbSteel = grp.addPrimitive(matSteel, "parking_light_masts");
    const mbGlow = grp.addPrimitive(matGlow, "parking_warm_leds");

    for (let x = -32; x <= 12; x += 11) {
      for (const sz of [-25.5, 25.5]) {
        mbSteel.addCylinder(x, 14.8, sz, 0.10, 0.08, 3.4, 12, colDark, { groundY: 14.8 });
        mbGlow.addBox(x, 18.25, sz, 0.85, 0.14, 0.34, colAmber, { groundY: 17.5, aoStrength: 0.04 });
      }
    }
    // Off-asphalt perimeter Zapopan ficus & jacaranda trees framing all 4 parking perimeter street edges!
    for (const [tx, tz, sd] of [
      [-40, -24, 5601], [-40, -14, 5602], [-40, -4, 5603], [-40, 6, 5604], [-40, 16, 5605], [-40, 26, 5606],
      [-28, 31, 5607], [-18, 31, 5608], [-4, 31, 5609], [8, 31, 5610], [22, 31, 5611], [34, 31, 5612],
      [-28, -31, 5613], [-16, -31, 5614], [4, -31, 5615], [20, -31, 5616], [34, -31, 5617],
    ]) {
      mbSteel.addTreeCluster(tx, 0.16, tz, 2, 1.4, 8.8, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 14 });
    }
    childNodes.push(scene.addNode({ name: "Parking_LightMasts_Wayfinding", mesh: grp.index }));
  }

  scene.addNode({ name: "Galerias_ParkingWest_Root", children: childNodes, isRoot: true, extras: { shardId: "L56", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L56", title: "Plaza Galerias Estacionamiento Multinivel y Rampa Helicoidal Poniente", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L56_plaza_galerias_estacionamiento_rampa_helicoidal.glb", builderScript: "build_L56.mjs",
    lat: 20.67715, lon: -103.43395, catedralOffsetM: [-8987.8, 0.0, -47.6], yawDeg: 0.0,
    dimensionsM: { widthX: 84.0, heightY: 18.5, depthZ: 68.0 }, uiAccentHex: "#D8914E",
    parts: ["Galerias_ParkingWest_Root", "Perimeter_Sidewalks_016m_Aprons", "Ground_Entry_Booths_Barriers", "MultiLevel_Concrete_Decks_Louvers", "Helical_TwinLane_Access_Ramp", "Corner_Stair_Elevator_Towers", "Rooftop_Solar_Shade_Canopies", "Parking_LightMasts_Wayfinding"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L56_plaza_galerias_estacionamiento_rampa_helicoidal.glb:", JSON.stringify(stats));
}

buildGaleriasParkingWest();
