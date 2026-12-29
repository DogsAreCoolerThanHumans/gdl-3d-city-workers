#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A12 — Helicóptero Rescate SAMU Jalisco
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "A12_helicoptero_rescate_samu_jalisco.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildSamuRescueHelicopter() {
  const scene = new GltfSceneBuilder("A12_Helicoptero_Rescate_SAMU_Jalisco");

  const matIvory = scene.addMaterial("Fuselaje_SAMU_Blanco_A12", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.22 });
  const matOrange = scene.addMaterial("Fuselaje_Rescate_Naranja_A12", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.24 });
  const matDark = scene.addMaterial("Carbono_Rotor_A12", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.30, roughnessFactor: 0.34 });
  const matSteel = scene.addMaterial("Grua_Rescate_Esquies_A12", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matGlass = scene.addMaterial("Cabina_Medica_SAMU_A12", { baseColorFactor: [0.18, 0.17, 0.16, 0.56], metallicFactor: 0.26, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Foco_Rescate_Ambar_A12", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.12] });
  const matRed = scene.addMaterial("Baliza_Medica_Roja_A12", { baseColorFactor: [0.98, 0.22, 0.14, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.96, 0.14, 0.06] });

  const colIvory = hexToLinear("#F2EFEA");
  const colCrimson = hexToLinear("#C83226");
  const colAmber = hexToLinear("#FFB74D");
  const colCharcoal = hexToLinear("#2E2C2A");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colSilver = hexToLinear("#D6D2CA");

  const childNodes = [];
  // Dimensions: 11.0 x 3.4 x 12.5 m — SAMU Jalisco EMS Air-Ambulance Medevac Helicopter with rescue hoist winch & high-vis orange/crimson livery!

  // 1. Bogies_Wheels_Or_Skids (High-clearance rescue skids with float bags grounded at Y=0.000!)
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const mbSteel = grp.addPrimitive(matSteel, "samu_rescue_skids");
    const mbOrange = grp.addPrimitive(matOrange, "skid_emergency_floats");

    const skidR = 0.056;
    for (const sx of [-1.12, 1.12]) {
      mbSteel.addTube([[sx, skidR, -1.60], [sx, skidR, 2.15], [sx, 0.24, 2.55], [sx, 0.36, 2.68]], skidR, 28, colCharcoal, { groundY: 0.0 });
      mbOrange.addTube([[sx, 0.14, -1.15], [sx, 0.14, 1.75]], 0.095, 22, colOrange, { groundY: 0.04 }); // Packed emergency water floats!
      mbSteel.addTube([[sx, skidR, 1.48], [sx * 0.94, 0.48, 1.48], [sx * 0.62, 0.80, 1.48]], 0.050, 20, colCharcoal, { groundY: 0.0 });
      mbSteel.addTube([[sx, skidR, -0.78], [sx * 0.94, 0.48, -0.78], [sx * 0.62, 0.80, -0.78]], 0.050, 20, colCharcoal, { groundY: 0.0 });
      mbSteel.addBox(sx * 1.06, 0.64, 0.60, 0.24, 0.045, 1.90, colSilver, { groundY: 0.5 });
    }
    mbSteel.addTube([[-0.64, 0.78, 1.48], [0.64, 0.78, 1.48]], 0.046, 16, colSilver, { groundY: 0.5 });
    mbSteel.addTube([[-0.64, 0.78, -0.78], [0.64, 0.78, -0.78]], 0.046, 16, colSilver, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // 2. Lead_Module_Chassis (High-vis rescue nose cone, thermal search sensor & starboard rescue hoist winch crane!)
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const mbIvory = grp.addPrimitive(matIvory, "samu_nose_radome");
    const mbSteel = grp.addPrimitive(matSteel, "rescue_hoist_winch_crane");
    const mbOrange = grp.addPrimitive(matOrange, "nose_highvis_cap");

    mbIvory.addSphere(0, 1.38, 2.36, 0.88, 0.52, 0.84, 28, 40, colIvory, { groundY: 0.7 });
    mbOrange.addSphere(0, 1.32, 2.86, 0.44, 0.34, 0.34, 18, 26, colCrimson, { groundY: 0.8 });
    // Signature SAMU Side-Mounted Electric Rescue Hoist Winch Boom & Hook above starboard medical door!
    mbSteel.addTube([[0.92, 2.08, 0.42], [1.46, 2.18, 0.42]], 0.055, 16, colSilver, { groundY: 2.0 });
    mbSteel.addTube([[1.42, 2.18, 0.16], [1.42, 2.18, 0.68]], 0.14, 26, colOrange, { groundY: 2.0 }); // Winch drum housing!
    mbSteel.addCylinder(1.42, 1.32, 0.42, 0.014, 0.014, 0.84, 10, colSilver, { groundY: 1.3 }); // Steel hoist cable
    mbOrange.addSphere(1.42, 1.28, 0.42, 0.065, 0.085, 0.065, 12, 16, colAmber, { groundY: 1.2 }); // Rescue hook weight!
    childNodes.push(scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // 3. Articulated_Bellows_Or_Fuselage (High-vis SAMU Jalisco white/orange/crimson medevac cabin + medical cross emblems + twin turbine exhausts!)
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const mbIvory = grp.addPrimitive(matIvory, "samu_fuselage_ivory");
    const mbOrange = grp.addPrimitive(matOrange, "samu_rescue_livery_and_crosses");
    const mbDark = grp.addPrimitive(matDark, "samu_turbine_cowling");
    const mbSteel = grp.addPrimitive(matSteel, "samu_turbine_exhausts");

    mbIvory.addSphere(0, 1.56, 0.55, 1.06, 0.84, 2.55, 52, 72, colIvory, { groundY: 0.5, aoStrength: 0.24 });
    mbOrange.addSphere(0, 1.18, 0.55, 1.07, 0.46, 2.48, 42, 60, colOrange, { groundY: 0.5 });
    mbOrange.addBox(0, 1.44, 0.35, 2.16, 0.14, 3.16, colCrimson, { groundY: 1.0 });
    for (const sx of [-1.09, 1.09]) {
      mbOrange.addBox(sx, 1.58, -0.35, 0.04, 0.44, 0.16, colCrimson, { groundY: 1.3 });
      mbOrange.addBox(sx, 1.58, -0.35, 0.04, 0.16, 0.44, colCrimson, { groundY: 1.3 });
    }
    mbDark.addSphere(0, 2.26, -0.35, 0.70, 0.36, 1.68, 30, 44, colCharcoal, { groundY: 2.0 });
    for (const sx of [-0.34, 0.34]) mbSteel.addTube([[sx, 2.24, -1.15], [sx * 1.26, 2.24, -1.86]], 0.135, 32, colSilver, { groundY: 2.0 });
    childNodes.push(scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // 4. Trailing_Module_Or_Tail (High-vis rescue orange tail boom, horizontal winglets & 12-blade shrouded Fenestron tail fan!)
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const mbOrange = grp.addPrimitive(matOrange, "samu_tail_boom_and_fin");
    const mbDark = grp.addPrimitive(matDark, "samu_fenestron_shroud");
    const mbIvory = grp.addPrimitive(matIvory, "samu_tail_stripes");

    const boomPts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      boomPts.push([0, 1.72 + 0.16 * t, -1.65 - 4.60 * t]);
    }
    mbOrange.addTube(boomPts, 0.28, 36, colOrange, { groundY: 1.5 });
    for (let r = 0; r < 12; r++) mbIvory.addRing(0, 1.72 + 0.01 * r, -2.0 - r * 0.34, 0.27, 0.30, 0.05, 28, r % 2 === 0 ? colIvory : colCrimson, { groundY: 1.5 });
    mbDark.addBox(0, 1.82, -4.75, 2.38, 0.08, 0.52, colCharcoal, { groundY: 1.5 });
    for (const sx of [-1.19, 1.19]) mbOrange.addBox(sx, 1.86, -4.75, 0.07, 0.64, 0.56, colCrimson, { groundY: 1.5 });
    mbOrange.addBox(0, 2.15, -6.12, 0.24, 1.84, 1.14, colOrange, { groundY: 1.4 });
    const fz = -6.12, fy = 1.92;
    const ductPts = [];
    for (let i = 0; i <= 52; i++) {
      const a = (TAU * i) / 52;
      ductPts.push([0, fy + 0.52 * Math.sin(a), fz + 0.52 * Math.cos(a)]);
    }
    mbDark.addTube(ductPts, 0.105, 28, colCharcoal, { groundY: 1.4 });
    mbDark.addTube([[-0.14, fy, fz], [0.14, fy, fz]], 0.13, 30, colSilver, { groundY: 1.5 });
    for (let b = 0; b < 12; b++) {
      const a = (TAU * b) / 12;
      mbIvory.addTube([[0, fy, fz], [0, fy + 0.44 * Math.sin(a), fz + 0.44 * Math.cos(a)]], 0.028, 14, colAmber, { groundY: 1.5 });
    }
    childNodes.push(scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // 5. Cabin_Glazing_And_Doors (Panoramic cockpit glass, pilot seats & internal medical stretcher bay!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const mbGlass = grp.addPrimitive(matGlass, "samu_cockpit_glass");
    const mbDark = grp.addPrimitive(matDark, "samu_pilot_seats_med_bay");
    const mbOrange = grp.addPrimitive(matOrange, "samu_internal_stretcher");

    mbGlass.addSphere(0, 1.62, 1.70, 0.98, 0.66, 1.38, 34, 48, [0.18, 0.17, 0.16, 0.50], { groundY: 1.0 });
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.03, 1.74, 0.12, 0.06, 0.58, 1.52, [0.18, 0.17, 0.16, 0.48], { groundY: 1.2 });
      mbDark.addBox(sx * 0.38, 1.28, 1.46, 0.44, 0.14, 0.44, colCharcoal, { groundY: 1.0 });
      mbDark.addBox(sx * 0.38, 1.62, 1.26, 0.42, 0.62, 0.12, colCharcoal, { groundY: 1.0 });
    }
    mbOrange.addBox(-0.22, 1.26, 0.05, 0.58, 0.14, 1.85, colAmber, { groundY: 1.1 }); // Airborne ICU stretcher!
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // 6. Roof_Pantograph_Rotors_Or_HVAC (4-Blade main rotor hub, swashplate & 11.0m composite rescue blades!)
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "samu_rotor_mast_swashplate");
    const mbDark = grp.addPrimitive(matDark, "samu_rotor_blades");
    const mbOrange = grp.addPrimitive(matOrange, "samu_blade_tips");

    const my = 2.48, mz = 0.25;
    mbSteel.addCylinder(0, my, mz, 0.12, 0.10, 0.72, 28, colSilver, { groundY: my });
    mbSteel.addRing(0, my + 0.26, mz, 0.14, 0.29, 0.07, 32, colCharcoal, { groundY: my });
    mbSteel.addRing(0, my + 0.36, mz, 0.14, 0.27, 0.06, 32, colGold, { groundY: my });
    mbDark.addSphere(0, my + 0.78, mz, 0.29, 0.12, 0.29, 18, 28, colCharcoal, { groundY: my + 0.5 });
    for (let b = 0; b < 4; b++) {
      const a = (TAU * b) / 4 + Math.PI / 4;
      const ca = Math.cos(a), sa = Math.sin(a);
      mbSteel.addBox(0.55 * ca, my + 0.68, mz + 0.55 * sa, 0.65, 0.10, 0.20, colSilver, { yaw: -a, groundY: my });
      for (let s = 0; s < 12; s++) {
        const rMid = 0.90 + (4.45 * (s + 0.5)) / 12;
        const droop = -0.14 * Math.pow((s + 0.5) / 12, 2);
        const isTip = s === 11;
        (isTip ? mbOrange : mbDark).addBox(rMid * ca, my + 0.68 + droop, mz + rMid * sa, 0.38, 0.042, 0.30, isTip ? colCrimson : colCharcoal, { yaw: -a, groundY: my });
      }
    }
    childNodes.push(scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // 7. LED_Destination_And_Lamps
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const mbAmber = grp.addPrimitive(matAmber, "samu_landing_lights");
    const mbRed = grp.addPrimitive(matRed, "samu_ems_beacons");
    mbRed.addSphere(0, 3.06, -6.12, 0.09, 0.12, 0.09, 14, 18, colCrimson, { groundY: 2.5, aoStrength: 0.04 });
    mbRed.addSphere(0, 0.72, -1.25, 0.09, 0.09, 0.09, 12, 16, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
    mbAmber.addSphere(0, 1.12, 3.05, 0.12, 0.12, 0.06, 12, 16, colAmber, { groundY: 1.0, aoStrength: 0.04 });
    for (const sx of [-1.19, 1.19]) mbAmber.addSphere(sx, 1.86, -4.45, 0.065, 0.065, 0.09, 10, 14, colAmber, { groundY: 1.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "A12_Root", children: childNodes, isRoot: true, extras: { shardId: "A12", callsign: "SAMU Jalisco Air-Med", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "A12", title: "Helicoptero Rescate SAMU Jalisco", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "A12_helicoptero_rescate_samu_jalisco.glb", builderScript: "build_A12.mjs",
    lat: 20.6767, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 2.2], yawDeg: 0.0,
    dimensionsM: { widthX: 11.0, heightY: 3.4, depthZ: 12.5 }, uiAccentHex: "#FF6B00",
    parts: ["A12_Root", "Lead_Module_Chassis", "Articulated_Bellows_Or_Fuselage", "Trailing_Module_Or_Tail", "Bogies_Wheels_Or_Skids", "Cabin_Glazing_And_Doors", "Roof_Pantograph_Rotors_Or_HVAC", "LED_Destination_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A12_helicoptero_rescate_samu_jalisco.glb:", JSON.stringify(stats));
}

buildSamuRescueHelicopter();
