#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A15 — Vagón de Carga Tolva Ferromex
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "A15_vagon_de_carga_tolva_ferromex.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildFerromexHopperCar() {
  const scene = new GltfSceneBuilder("A15_Vagon_de_Carga_Tolva_Ferromex");

  const matBody = scene.addMaterial("Tolva_Grano_Ferromex_A15", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.46 });
  const matDark = scene.addMaterial("Bogies_Bastidor_Acero_A15", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.44, roughnessFactor: 0.64 });
  const matSteel = scene.addMaterial("Ruedas_Escaleras_Rejilla_A15", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.28 });
  const matAccent = scene.addMaterial("Franja_Ferromex_Verde_A15", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.22, roughnessFactor: 0.36 });
  const matAmber = scene.addMaterial("Reflejantes_EOT_Ambar_A15", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCream = hexToLinear("#D8CFC0");
  const colSteelDark = hexToLinear("#6B655E");
  const colRust = hexToLinear("#B86B43");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colDark = hexToLinear("#2A2826");
  const colBrightSteel = hexToLinear("#D4D0C8");

  const childNodes = [];
  // Dimensions: widthX 3.08, heightY 4.45, depthZ 16.2 (-8.1..+8.1) — 3-Bay Covered Cylindrical-Side Grain/Cement Hopper Car (Tolva Granera Ferromex)!

  // 1. Bogies_Wheels_Or_Skids (TWO heavy 2-axle Barber S-2 freight trucks = 8 flanged steel wheels on Y=0.000 + triple helical spring groups!)
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const mbSteel = grp.addPrimitive(matSteel, "hopper_8_flanged_wheels");
    const mbDark = grp.addPrimitive(matDark, "hopper_barber_trucks_and_springs");

    const wheelR = 0.46;
    for (const truckZ of [-5.35, 5.35]) {
      for (const sx of [-1.04, 1.04]) mbDark.addBox(sx, 0.58, truckZ, 0.22, 0.48, 2.75, colDark, { groundY: 0.35 });
      mbDark.addBox(0, 0.62, truckZ, 1.92, 0.44, 1.65, colDark, { groundY: 0.38 });
      for (const dz of [-0.92, 0.92]) {
        const wz = truckZ + dz;
        mbSteel.addTube([[-0.96, wheelR, wz], [0.96, wheelR, wz]], 0.11, 24, colDark, { groundY: 0.35 });
        for (const sx of [-0.76, 0.76]) {
          const rimPts = [];
          for (let i = 0; i <= 52; i++) {
            const a = (TAU * i) / 52;
            rimPts.push([sx, wheelR + 0.39 * Math.sin(a), wz + 0.39 * Math.cos(a)]);
          }
          mbSteel.addTube(rimPts, 0.07, 22, colBrightSteel, { groundY: 0.0 });
          const flPts = [];
          for (let i = 0; i <= 48; i++) {
            const a = (TAU * i) / 48;
            flPts.push([sx - (sx > 0 ? 0.07 : -0.07), wheelR + 0.425 * Math.sin(a), wz + 0.425 * Math.cos(a)]);
          }
          mbSteel.addTube(flPts, 0.036, 16, colBrightSteel, { groundY: 0.0 });
          mbSteel.addTube([[sx - 0.06, wheelR, wz], [sx + 0.06, wheelR, wz]], 0.36, 32, colDark, { groundY: 0.08 });
          mbDark.addCylinder(sx * 1.38, 0.36, wz, 0.13, 0.13, 0.30, 20, colRust, { groundY: 0.35 });
          mbDark.addBox(sx, wheelR, wz + (dz > 0 ? 0.48 : -0.48), 0.20, 0.30, 0.12, colDark, { groundY: 0.3 });
        }
      }
      // 6 Heavy helical suspension springs per truck side (12 coils per truck = 24 total!)
      for (const sx of [-1.04, 1.04]) {
        for (const [spX, spZ] of [[-0.08, -0.24], [0.08, -0.24], [-0.08, 0.0], [0.08, 0.0], [-0.08, 0.24], [0.08, 0.24]]) {
          const coilPts = [];
          for (let c = 0; c <= 26; c++) {
            const a = (TAU * 3.5 * c) / 26;
            coilPts.push([sx + spX + 0.055 * Math.cos(a), 0.38 + (0.44 * c) / 26, truckZ + spZ + 0.055 * Math.sin(a)]);
          }
          mbSteel.addTube(coilPts, 0.018, 10, colRust, { groundY: 0.36 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // 2. Lead_Module_Chassis (Front sloped end cage, crossover platform, brake air cylinders, knuckle coupler & handbrake wheel!)
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const mbDark = grp.addPrimitive(matDark, "hopper_center_sill_and_front_cage");
    const mbSteel = grp.addPrimitive(matSteel, "hopper_front_ladder_handbrake_coupler");

    mbDark.addBox(0, 1.02, 0, 0.48, 0.38, 15.6, colDark, { groundY: 0.8 }); // Heavy center sill
    mbDark.addBox(0, 1.08, 7.65, 2.94, 0.22, 0.65, colDark, { groundY: 0.9 }); // Front crossover deck
    mbSteel.addBox(0, 0.92, 7.98, 0.42, 0.32, 0.46, colBrightSteel, { groundY: 0.75 }); // Front AAR knuckle coupler
    // Front safety grab-iron cages & vertical end ladders
    for (const sx of [-1.42, 1.42]) {
      mbSteel.addTube([[sx, 1.15, 7.82], [sx, 4.15, 7.12]], 0.024, 10, colAmber, { groundY: 1.1 });
      mbSteel.addTube([[sx * 0.78, 1.15, 7.82], [sx * 0.78, 4.15, 7.12]], 0.024, 10, colAmber, { groundY: 1.1 });
      for (let r = 0; r < 9; r++) {
        const u = r / 8;
        mbSteel.addTube([[sx, 1.35 + u * 2.65, 7.78 - u * 0.65], [sx * 0.78, 1.35 + u * 2.65, 7.78 - u * 0.65]], 0.016, 8, colAmber, { groundY: 1.2 });
      }
    }
    // Iconic spoked vertical railroad handbrake wheel on front end (X = +0.55, Y = 2.65, Z = +7.48)
    const hbPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      hbPts.push([0.55 + 0.26 * Math.cos(a), 2.65 + 0.26 * Math.sin(a), 7.48]);
    }
    mbSteel.addTube(hbPts, 0.022, 12, colOrange, { groundY: 2.3 });
    for (let sp = 0; sp < 6; sp++) {
      const a = (TAU * sp) / 6;
      mbSteel.addTube([[0.55, 2.65, 7.48], [0.55 + 0.25 * Math.cos(a), 2.65 + 0.25 * Math.sin(a), 7.48]], 0.014, 8, colOrange, { groundY: 2.3 });
    }
    // Pneumatic brake reservoir cylinders tucked inside front slope bay
    mbDark.addTube([[-0.75, 1.48, 6.45], [0.75, 1.48, 6.45]], 0.20, 20, colSteelDark, { groundY: 1.2 });
    childNodes.push(scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // 3. Articulated_Bellows_Or_Fuselage (Curved-side 3-Bay Ribbed Covered Grain Hopper Car Body + 3 Funnel Discharge Chutes!)
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const mbBody = grp.addPrimitive(matBody, "hopper_ribbed_body_and_funnels");
    const mbAccent = grp.addPrimitive(matAccent, "ferromex_emerald_orange_bands");

    // Sculpted 12.6m curved-profile covered hopper barrel with 12 heavy exterior vertical structural ribs!
    mbBody.addBox(0, 2.86, 0, 2.94, 2.52, 12.4, colCream, { groundY: 1.5 });
    mbBody.addBox(0, 4.18, 0, 2.48, 0.22, 12.4, colCream, { groundY: 4.0 });
    // Ferromex corporate emerald-green & warm-orange identification stripe along both sides!
    mbAccent.addBox(0, 2.88, 0, 2.98, 0.44, 12.44, colJade, { groundY: 2.6 });
    mbAccent.addBox(0, 2.58, 0, 2.98, 0.14, 12.44, colOrange, { groundY: 2.4 });
    // 11 Heavy exterior vertical steel channel ribs wrapping sides
    for (let rz = -5.5; rz <= 5.5; rz += 1.10) {
      for (const sx of [-1.49, 1.49]) mbBody.addBox(sx, 2.86, rz, 0.08, 2.56, 0.14, colSteelDark, { groundY: 1.5 });
      mbBody.addBox(0, 4.30, rz, 2.56, 0.08, 0.14, colSteelDark, { groundY: 4.2 });
    }
    // THREE Iconic Inverted-Pyramid Gravity Grain Discharge Hopper Bays protruding between the bogies (Z = -3.4, 0.0, +3.4 m)!
    for (const hz of [-3.4, 0.0, 3.4]) {
      mbBody.addLathe(0, 0.56, hz, [[0.58, 0.0], [1.18, 0.55], [1.65, 1.12]], 4, colRust, { phase: Math.PI / 4, groundY: 0.5 });
      mbBody.addBox(0, 0.52, hz, 0.92, 0.14, 0.92, colDark, { groundY: 0.45 }); // Sliding bottom discharge gate!
    }
    // Sloped end bulkheads joining hopper belly to end sills
    for (const sz of [-1, 1]) {
      mbBody.addFlatQuad([-1.46, 1.62, sz * 6.2], [1.46, 1.62, sz * 6.2], [1.46, 4.12, sz * 7.2], [-1.46, 4.12, sz * 7.2], colCream, { groundY: 1.5 });
    }
    childNodes.push(scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // 4. Trailing_Module_Or_Tail (Rear crossover platform, end ladders, grab irons & rear knuckle coupler!)
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const mbDark = grp.addPrimitive(matDark, "hopper_rear_platform");
    const mbSteel = grp.addPrimitive(matSteel, "hopper_rear_ladder_coupler");

    mbDark.addBox(0, 1.08, -7.65, 2.94, 0.22, 0.65, colDark, { groundY: 0.9 });
    mbSteel.addBox(0, 0.92, -7.98, 0.42, 0.32, 0.46, colBrightSteel, { groundY: 0.75 });
    for (const sx of [-1.42, 1.42]) {
      mbSteel.addTube([[sx, 1.15, -7.82], [sx, 4.15, -7.12]], 0.024, 10, colAmber, { groundY: 1.1 });
      mbSteel.addTube([[sx * 0.78, 1.15, -7.82], [sx * 0.78, 4.15, -7.12]], 0.024, 10, colAmber, { groundY: 1.1 });
      for (let r = 0; r < 9; r++) {
        const u = r / 8;
        mbSteel.addTube([[sx, 1.35 + u * 2.65, -7.78 + u * 0.65], [sx * 0.78, 1.35 + u * 2.65, -7.78 + u * 0.65]], 0.016, 8, colAmber, { groundY: 1.2 });
      }
    }
    childNodes.push(scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // 5. Cabin_Glazing_And_Doors (Side pneumatic discharge valve actuator doors, inspection placard plates & stencil boards!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const mbDark = grp.addPrimitive(matDark, "discharge_gate_actuators_and_placards");
    for (const sx of [-1.50, 1.50]) {
      for (const hz of [-3.4, 0.0, 3.4]) {
        mbDark.addBox(sx * 0.56, 0.62, hz, 0.28, 0.24, 0.38, colDark, { groundY: 0.5 });
      }
      mbDark.addBox(sx, 2.02, 4.6, 0.05, 0.56, 1.25, colDark, { groundY: 1.7 });
      mbDark.addBox(sx, 2.02, -4.6, 0.05, 0.56, 1.25, colDark, { groundY: 1.7 });
    }
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // 6. Roof_Pantograph_Rotors_Or_HVAC (Full-length perforated steel roof catwalk grating + 4 circular clamped top grain-loading hatches!)
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "hopper_roofwalk_and_loading_hatches");

    // 4 Clamped circular grain-loading roof hatches along spine (Z = -4.5, -1.5, +1.5, +4.5 m)
    for (const hz of [-4.5, -1.5, 1.5, 4.5]) {
      mbSteel.addCylinder(0, 4.26, hz, 0.64, 0.60, 0.18, 24, colSteelDark, { groundY: 4.2 });
      mbSteel.addRing(0, 4.42, hz, 0.52, 0.66, 0.05, 24, colRust, { groundY: 4.3 });
    }
    // Dual perforated steel roof catwalk planks flanking the hatches
    for (const sx of [-0.92, 0.92]) {
      mbSteel.addBox(sx, 4.34, 0, 0.36, 0.04, 14.4, colBrightSteel, { groundY: 4.3 });
      for (let z = -6.8; z <= 6.8; z += 0.85) mbSteel.addBox(sx, 4.28, z, 0.38, 0.08, 0.06, colDark, { groundY: 4.2 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // 7. LED_Destination_And_Lamps (High-vis reflective FRA amber side sill stripes + glowing red/amber FRED End-Of-Train telemetry flashing marker!)
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const mbAmber = grp.addPrimitive(matAmber, "fra_reflectors_and_eot_marker");
    for (const sx of [-1.51, 1.51]) {
      for (let z = -6.0; z <= 6.0; z += 1.5) mbAmber.addBox(sx, 1.72, z, 0.04, 0.12, 0.44, colAmber, { groundY: 1.6, aoStrength: 0.04 });
    }
    // Glowing FRED End-Of-Train telemetry device clipped to rear knuckle coupler!
    mbAmber.addBox(0, 1.32, -8.06, 0.28, 0.34, 0.18, colOrange, { groundY: 1.1, aoStrength: 0.04 });
    mbAmber.addSphere(0, 1.52, -8.08, 0.09, 0.09, 0.06, 12, 16, colOrange, { groundY: 1.4, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "A15_Root", children: childNodes, isRoot: true, extras: { shardId: "A15", operator: "Ferromex", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "A15", title: "Vagon de Carga Tolva Ferromex", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "A15_vagon_de_carga_tolva_ferromex.glb", builderScript: "build_A15.mjs",
    lat: 20.6767, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 2.2], yawDeg: 0.0,
    dimensionsM: { widthX: 3.08, heightY: 4.45, depthZ: 16.2 }, uiAccentHex: "#2D6A4F",
    parts: ["A15_Root", "Lead_Module_Chassis", "Articulated_Bellows_Or_Fuselage", "Trailing_Module_Or_Tail", "Bogies_Wheels_Or_Skids", "Cabin_Glazing_And_Doors", "Roof_Pantograph_Rotors_Or_HVAC", "LED_Destination_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A15_vagon_de_carga_tolva_ferromex.glb:", JSON.stringify(stats));
}

buildFerromexHopperCar();
