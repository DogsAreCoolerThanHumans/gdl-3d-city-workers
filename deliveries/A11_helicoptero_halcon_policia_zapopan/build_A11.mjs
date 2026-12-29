#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A11 — Helicóptero Halcón Policía Zapopan
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "A11_helicoptero_halcon_policia_zapopan.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildHalconZapopan() {
  const scene = new GltfSceneBuilder("A11_Helicoptero_Halcon_Policia_Zapopan");

  const matIvory = scene.addMaterial("Fuselaje_Marfil_Halcon_A11", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.24 });
  const matCharcoal = scene.addMaterial("Tactico_Carbon_A11", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.30, roughnessFactor: 0.34 });
  const matGold = scene.addMaterial("Franja_Dorada_Zapopan_A11", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.24 });
  const matSteel = scene.addMaterial("Rotor_Esquies_Acero_A11", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matGlass = scene.addMaterial("Cabina_Panoramica_A11", { baseColorFactor: [0.18, 0.17, 0.16, 0.56], metallicFactor: 0.26, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Foco_Baliza_Ambar_A11", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.12] });
  const matCrimson = scene.addMaterial("Baliza_Roja_A11", { baseColorFactor: [0.98, 0.22, 0.14, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.96, 0.14, 0.06] });

  const colIvory = hexToLinear("#F2EFEA");
  const colCrimson = hexToLinear("#C83226");
  const colAmber = hexToLinear("#FFB74D");
  const colCharcoal = hexToLinear("#2E2C2A");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colSilver = hexToLinear("#D6D2CA");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 11.2 x 3.45 x 12.8 m — Airbus H135 / Bell 429 "El Halcón" Zapopan Police patrol helicopter!

  // 1. Bogies_Wheels_Or_Skids (Twin heavy tubular patrol skids grounded strictly at Y=0.000 + boarding step bars + wear clamps!)
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const mbSteel = grp.addPrimitive(matSteel, "halcon_landing_skids");
    const mbDark = grp.addPrimitive(matCharcoal, "skid_clamps_and_steps");

    const skidR = 0.056;
    for (const sx of [-1.10, 1.10]) {
      mbSteel.addTube([[sx, skidR, -1.62], [sx, skidR, 2.18], [sx, 0.24, 2.58], [sx, 0.36, 2.72]], skidR, 26, colCharcoal, { groundY: 0.0 });
      for (const wz of [-1.3, -0.5, 0.3, 1.1, 1.9]) mbDark.addRing(sx, skidR, wz, skidR * 0.9, skidR * 1.28, 0.09, 24, colSilver, { groundY: 0.0 });
      mbSteel.addTube([[sx, skidR, 1.50], [sx * 0.94, 0.48, 1.50], [sx * 0.62, 0.80, 1.50]], 0.050, 20, colCharcoal, { groundY: 0.0 });
      mbSteel.addTube([[sx, skidR, -0.80], [sx * 0.94, 0.48, -0.80], [sx * 0.62, 0.80, -0.80]], 0.050, 20, colCharcoal, { groundY: 0.0 });
      // Tactical crew boarding step rail
      mbSteel.addBox(sx * 1.06, 0.64, 0.62, 0.24, 0.045, 1.92, colSilver, { groundY: 0.5 });
    }
    mbSteel.addTube([[-0.64, 0.78, 1.50], [0.64, 0.78, 1.50]], 0.046, 16, colSilver, { groundY: 0.5 });
    mbSteel.addTube([[-0.64, 0.78, -0.80], [0.64, 0.78, -0.80]], 0.046, 16, colSilver, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // 2. Lead_Module_Chassis (Aerodynamic nose radome, gyro-stabilized Star SAFIRE FLIR turret, NightSun searchlight & wire-strike blades!)
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const mbIvory = grp.addPrimitive(matIvory, "nose_radome_and_cowling");
    const mbDark = grp.addPrimitive(matCharcoal, "flir_turret_and_nightsun");
    const mbSteel = grp.addPrimitive(matSteel, "flir_gimbal_and_cutters");

    mbIvory.addSphere(0, 1.38, 2.38, 0.88, 0.52, 0.86, 26, 36, colIvory, { groundY: 0.7 });
    // Nose Star SAFIRE FLIR thermal turret ball + dual optical lenses
    mbSteel.addTube([[0, 1.24, 2.86], [0, 1.04, 3.22]], 0.06, 16, colSilver, { groundY: 0.8 });
    mbDark.addSphere(0, 0.84, 3.22, 0.24, 0.24, 0.24, 22, 32, colCharcoal, { groundY: 0.6 });
    mbSteel.addCylinder(0, 0.84, 3.44, 0.10, 0.10, 0.07, 22, colGold, { groundY: 0.6 });
    // Starboard NightSun SX-16 aerial patrol searchlight pod
    mbSteel.addTube([[0.94, 1.02, 1.55], [1.38, 0.96, 1.65]], 0.046, 14, colSilver, { groundY: 0.8 });
    mbDark.addTube([[1.38, 0.96, 1.32], [1.38, 0.96, 1.94]], 0.16, 28, colCharcoal, { groundY: 0.8 });
    // Wire-strike protection blades
    mbSteel.addBox(0, 2.38, 1.96, 0.04, 0.36, 0.32, colCharcoal, { groundY: 2.0 });
    mbSteel.addBox(0, 0.64, 2.38, 0.04, 0.32, 0.32, colCharcoal, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // 3. Articulated_Bellows_Or_Fuselage (High-res teardrop twin-turbine patrol fuselage + Zapopan gold/orange/jade livery stripes + twin turbine exhausts!)
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const mbIvory = grp.addPrimitive(matIvory, "fuselage_ivory_shell");
    const mbDark = grp.addPrimitive(matCharcoal, "fuselage_belly_and_cowling");
    const mbGold = grp.addPrimitive(matGold, "zapopan_livery_stripes");
    const mbSteel = grp.addPrimitive(matSteel, "twin_turbine_exhausts");

    mbIvory.addSphere(0, 1.56, 0.55, 1.06, 0.84, 2.58, 40, 56, colIvory, { groundY: 0.5, aoStrength: 0.24 });
    mbDark.addSphere(0, 1.18, 0.55, 1.07, 0.46, 2.50, 32, 48, colCharcoal, { groundY: 0.5 });
    mbGold.addBox(0, 1.40, 0.35, 2.16, 0.14, 3.18, colOrange, { groundY: 1.0 });
    mbGold.addBox(0, 1.54, 0.35, 2.17, 0.08, 3.18, colGold, { groundY: 1.0 });
    mbGold.addBox(0, 1.28, 0.35, 2.16, 0.06, 3.18, colJade, { groundY: 1.0 });
    // Twin turboshaft engine doghouse fairing + exhausts + intake mesh louvers
    mbDark.addSphere(0, 2.26, -0.35, 0.70, 0.36, 1.70, 30, 44, colCharcoal, { groundY: 2.0 });
    mbIvory.addBox(0, 2.22, -0.35, 1.18, 0.38, 2.28, colIvory, { groundY: 2.0 });
    for (const sx of [-0.34, 0.34]) {
      mbSteel.addTube([[sx, 2.24, -1.15], [sx * 1.26, 2.24, -1.88]], 0.135, 32, colSilver, { groundY: 2.0 });
      for (let v = 0; v < 8; v++) mbSteel.addBox(sx * 0.62, 2.22, -0.95 + v * 0.24, 0.04, 0.18, 0.08, colSilver, { groundY: 2.0 });
    }
    childNodes.push(scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // 4. Trailing_Module_Or_Tail (Tapered tail boom, drive shaft fairing, horizontal stabilizer + shrouded 12-blade Fenestron tail fan!)
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const mbIvory = grp.addPrimitive(matIvory, "tail_boom_and_fin");
    const mbDark = grp.addPrimitive(matCharcoal, "fenestron_shroud_and_stabs");
    const mbGold = grp.addPrimitive(matGold, "fenestron_blades_and_stripes");

    const boomPts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      boomPts.push([0, 1.72 + 0.16 * t, -1.65 - 4.75 * t]);
    }
    mbIvory.addTube(boomPts, 0.28, 36, colIvory, { groundY: 1.5 });
    mbIvory.addTube([[0, 1.98, -1.65], [0, 2.14, -6.0]], 0.12, 26, colGold, { groundY: 1.8 });
    for (let r = 0; r < 14; r++) mbDark.addRing(0, 1.72 + 0.01 * r, -1.9 - r * 0.32, 0.27, 0.30, 0.04, 28, colCharcoal, { groundY: 1.5 });
    // Horizontal stabilizer + vertical endplate winglets
    mbDark.addBox(0, 1.82, -4.85, 2.40, 0.08, 0.52, colCharcoal, { groundY: 1.5 });
    for (const sx of [-1.20, 1.20]) mbGold.addBox(sx, 1.86, -4.85, 0.07, 0.64, 0.56, colOrange, { groundY: 1.5 });
    // Swept vertical tail fin + shrouded circular Fenestron 12-blade ducted anti-torque rotor!
    mbIvory.addBox(0, 2.15, -6.25, 0.24, 1.86, 1.16, colIvory, { groundY: 1.4 });
    const fz = -6.25, fy = 1.92;
    const ductPts = [];
    for (let i = 0; i <= 52; i++) {
      const a = (TAU * i) / 52;
      ductPts.push([0, fy + 0.52 * Math.sin(a), fz + 0.52 * Math.cos(a)]);
    }
    mbDark.addTube(ductPts, 0.105, 28, colCharcoal, { groundY: 1.4 });
    mbDark.addTube([[-0.14, fy, fz], [0.14, fy, fz]], 0.13, 30, colSilver, { groundY: 1.5 });
    for (let b = 0; b < 12; b++) {
      const a = (TAU * b) / 12;
      mbGold.addTube([[0, fy, fz], [0, fy + 0.44 * Math.sin(a), fz + 0.44 * Math.cos(a)]], 0.028, 14, colAmber, { groundY: 1.5 });
    }
    mbDark.addTube([[0, 1.38, -5.85], [0, 0.96, -6.35]], 0.028, 12, colCharcoal, { groundY: 0.9 });
    childNodes.push(scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // 5. Cabin_Glazing_And_Doors (Panoramic cockpit bubble glazing, armored pilot/observer seats, cyclic sticks & amber avionics MFDs!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const mbGlass = grp.addPrimitive(matGlass, "cockpit_bubble_glazing");
    const mbDark = grp.addPrimitive(matCharcoal, "pilot_seats_dash_doors");
    const mbAmber = grp.addPrimitive(matAmber, "avionics_glass_cockpit_mfds");

    mbGlass.addSphere(0, 1.62, 1.72, 0.98, 0.66, 1.40, 34, 48, [0.18, 0.17, 0.16, 0.50], { groundY: 1.0 });
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.03, 1.74, 0.12, 0.06, 0.58, 1.54, [0.18, 0.17, 0.16, 0.48], { groundY: 1.2 });
      mbDark.addBox(sx * 0.38, 1.28, 1.48, 0.44, 0.14, 0.44, colCharcoal, { groundY: 1.0 });
      mbDark.addBox(sx * 0.38, 1.62, 1.28, 0.42, 0.62, 0.12, colCharcoal, { groundY: 1.0 });
      mbDark.addTube([[sx * 0.38, 1.15, 1.85], [sx * 0.38, 1.52, 1.76]], 0.018, 10, colCharcoal, { groundY: 1.0 });
    }
    mbDark.addBox(0, 1.44, 2.28, 1.14, 0.36, 0.48, colCharcoal, { groundY: 1.0 });
    for (const sx of [-0.30, 0.0, 0.30]) mbAmber.addBox(sx, 1.48, 2.02, 0.22, 0.16, 0.03, colAmber, { groundY: 1.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // 6. Roof_Pantograph_Rotors_Or_HVAC (Bearingless 4-blade main rotor mast, swashplate, pitch links & 11.2m composite blades!)
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "main_rotor_hub_swashplate");
    const mbDark = grp.addPrimitive(matCharcoal, "four_composite_rotor_blades");
    const mbGold = grp.addPrimitive(matGold, "rotor_blade_highvis_tips");

    const my = 2.48, mz = 0.25;
    mbSteel.addCylinder(0, my, mz, 0.12, 0.10, 0.74, 28, colSilver, { groundY: my });
    mbSteel.addRing(0, my + 0.26, mz, 0.14, 0.29, 0.07, 32, colCharcoal, { groundY: my });
    mbSteel.addRing(0, my + 0.36, mz, 0.14, 0.27, 0.06, 32, colGold, { groundY: my });
    mbDark.addSphere(0, my + 0.78, mz, 0.29, 0.12, 0.29, 18, 28, colCharcoal, { groundY: my + 0.5 });

    for (let b = 0; b < 4; b++) {
      const a = (TAU * b) / 4 + Math.PI / 4;
      const ca = Math.cos(a), sa = Math.sin(a);
      mbSteel.addTube([[0.22 * ca, my + 0.38, mz + 0.22 * sa], [0.34 * ca, my + 0.68, mz + 0.34 * sa]], 0.018, 12, colSilver, { groundY: my });
      mbSteel.addBox(0.55 * ca, my + 0.68, mz + 0.55 * sa, 0.65, 0.10, 0.20, colSilver, { yaw: -a, groundY: my });
      for (let s = 0; s < 12; s++) {
        const rMid = 0.90 + (4.55 * (s + 0.5)) / 12;
        const droop = -0.14 * Math.pow((s + 0.5) / 12, 2);
        const isTip = s === 11;
        (isTip ? mbGold : mbDark).addBox(rMid * ca, my + 0.68 + droop, mz + rMid * sa, 0.39, 0.042, 0.30, isTip ? colOrange : colCharcoal, { yaw: -a, groundY: my });
      }
    }
    childNodes.push(scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // 7. LED_Destination_And_Lamps (Zero-Blue crimson & amber anti-collision beacons + NightSun searchlight beam lens!)
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const mbAmber = grp.addPrimitive(matAmber, "nightsun_lens_and_nav_strobes");
    const mbRed = grp.addPrimitive(matCrimson, "anticollision_beacons");

    mbAmber.addSphere(1.38, 0.96, 1.96, 0.14, 0.14, 0.06, 14, 20, colAmber, { groundY: 0.8, aoStrength: 0.04 });
    mbRed.addSphere(0, 3.08, -6.25, 0.09, 0.12, 0.09, 14, 18, colCrimson, { groundY: 2.5, aoStrength: 0.04 });
    mbRed.addSphere(0, 0.72, -1.25, 0.08, 0.08, 0.08, 12, 16, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
    for (const sx of [-1.20, 1.20]) mbAmber.addSphere(sx, 1.86, -4.55, 0.065, 0.065, 0.09, 10, 14, colAmber, { groundY: 1.5, aoStrength: 0.04 });
    mbAmber.addSphere(0, 1.15, 3.08, 0.10, 0.10, 0.05, 10, 14, colAmber, { groundY: 1.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "A11_Root", children: childNodes, isRoot: true, extras: { shardId: "A11", callsign: "Halcón Zapopan", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "A11", title: "Helicoptero Halcon Policia Zapopan", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "A11_helicoptero_halcon_policia_zapopan.glb", builderScript: "build_A11.mjs",
    lat: 20.6767, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 2.2], yawDeg: 0.0,
    dimensionsM: { widthX: 11.2, heightY: 3.45, depthZ: 12.8 }, uiAccentHex: "#2D6A4F",
    parts: ["A11_Root", "Lead_Module_Chassis", "Articulated_Bellows_Or_Fuselage", "Trailing_Module_Or_Tail", "Bogies_Wheels_Or_Skids", "Cabin_Glazing_And_Doors", "Roof_Pantograph_Rotors_Or_HVAC", "LED_Destination_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A11_helicoptero_halcon_policia_zapopan.glb:", JSON.stringify(stats));
}

buildHalconZapopan();
