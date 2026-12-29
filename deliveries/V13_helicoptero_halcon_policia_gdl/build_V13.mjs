#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V13 — Helicóptero Halcón Policía GDL/Zapopan
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V13_helicoptero_halcon_policia_gdl.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildHalconHeli() {
  const scene = new GltfSceneBuilder("V13_Helicoptero_Halcon_Policia_GDL");

  const matIvory = scene.addMaterial("Fuselaje_Marfil_Halcon", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.18, roughnessFactor: 0.24 });
  const matCharcoal = scene.addMaterial("Fuselaje_Carbon_Halcon", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.28, roughnessFactor: 0.34 });
  const matGold = scene.addMaterial("Franja_Oro_Policia_Halcon", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.72, roughnessFactor: 0.26 });
  const matSteel = scene.addMaterial("Rotor_Y_Esquies_Halcon", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Cabina_Panoramica_Halcon", { baseColorFactor: [0.22, 0.20, 0.18, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matAmberGlow = scene.addMaterial("Baliza_Ambar_Foco_Halcon", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.60, 0.12] });
  const matRedGlow = scene.addMaterial("Baliza_Roja_Halcon", { baseColorFactor: [0.98, 0.22, 0.14, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.94, 0.14, 0.08] });

  const colIvory = hexToLinear("#F2F0EC");
  const colCharcoal = hexToLinear("#2E2C2A");
  const colGold = hexToLinear("#D8914E");
  const colAmber = hexToLinear("#FFB74D");
  const colCrimson = hexToLinear("#C8281E");
  const colGrey = hexToLinear("#5A5550");
  const colSilver = hexToLinear("#D2CEC6");

  const childNodes = [];
  // Dimensions: widthX = 11.4 m (main rotor), heightY = 3.4 m, depthZ = 12.8 m (-6.8..+5.8)

  // 1. Landing_Skids_And_Struts (Twin heavy tubular skids grounded strictly at Y = 0.000 m!)
  {
    const grp = scene.createMeshGroup("Landing_Skids_And_Struts");
    const mbSteel = grp.addPrimitive(matSteel, "landing_skids_and_crosstubes");
    const mbDark = grp.addPrimitive(matCharcoal, "skid_wear_shoes_clamps");

    const skidR = 0.055;
    for (const sx of [-1.08, 1.08]) {
      // Main ground-contact skid tube resting at Y = 0.055 (minY = 0.000!) + upturned ski nose tip
      mbSteel.addTube([[sx, skidR, -1.55], [sx, skidR, 2.15], [sx, 0.22, 2.55], [sx, 0.34, 2.68]], skidR, 18, colCharcoal, { groundY: 0.0 });
      // Hardened wear plates & clamp collars along skid underside
      for (const wz of [-1.2, -0.2, 0.8, 1.8]) {
        mbDark.addRing(sx, skidR, wz, skidR * 0.9, skidR * 1.25, 0.08, 16, colSilver, { groundY: 0.0 });
      }
      // Forward & aft arched cross-tube landing legs attaching skid to lower fuselage belly
      mbSteel.addTube([[sx, skidR, 1.48], [sx * 0.94, 0.45, 1.48], [sx * 0.62, 0.78, 1.48]], 0.048, 14, colCharcoal, { groundY: 0.0 });
      mbSteel.addTube([[sx, skidR, -0.78], [sx * 0.94, 0.45, -0.78], [sx * 0.62, 0.78, -0.78]], 0.048, 14, colCharcoal, { groundY: 0.0 });
    }
    mbSteel.addTube([[-0.64, 0.76, 1.48], [0.64, 0.76, 1.48]], 0.045, 12, colGrey, { groundY: 0.5 });
    mbSteel.addTube([[-0.64, 0.76, -0.78], [0.64, 0.76, -0.78]], 0.045, 12, colGrey, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Landing_Skids_And_Struts", mesh: grp.index }));
  }

  // 2. Streamlined_Fuselage_Shell (Aerodynamic Airbus H135/Bell-407 teardrop patrol fuselage!)
  {
    const grp = scene.createMeshGroup("Streamlined_Fuselage_Shell");
    const mbIvory = grp.addPrimitive(matIvory, "fuselage_ivory_upper");
    const mbChar = grp.addPrimitive(matCharcoal, "fuselage_charcoal_belly");
    const mbGold = grp.addPrimitive(matGold, "fuselage_gold_livery_stripes");
    const mbSteel = grp.addPrimitive(matSteel, "twin_turbine_cowlings_exhausts");

    // Sculpted high-res teardrop main cabin fuselage + detailed cabin rivets & turbine vents (Z = -2.2 .. +3.2 m)
    mbIvory.addSphere(0, 1.56, 0.55, 1.04, 0.84, 2.55, 36, 48, colIvory, { groundY: 0.5, aoStrength: 0.24 });
    mbChar.addSphere(0, 1.18, 0.55, 1.05, 0.46, 2.48, 28, 42, colCharcoal, { groundY: 0.5 });
    mbGold.addBox(0, 1.42, 0.35, 2.12, 0.14, 3.15, colGold, { groundY: 1.0 });
    mbGold.addBox(0, 1.54, 0.35, 2.13, 0.06, 3.15, colAmber, { groundY: 1.0 });
    // Twin turboshaft engine doghouse cowling fairing atop cabin + twin chrome exhaust nozzles + intake screens
    mbChar.addSphere(0, 2.26, -0.35, 0.68, 0.36, 1.68, 28, 40, colCharcoal, { groundY: 2.0 });
    mbIvory.addBox(0, 2.22, -0.35, 1.15, 0.38, 2.25, colIvory, { groundY: 2.0 });
    for (const sx of [-0.34, 0.34]) {
      mbSteel.addTube([[sx, 2.24, -1.15], [sx * 1.25, 2.24, -1.85]], 0.13, 28, colSilver, { groundY: 2.0 });
      mbChar.addBox(sx * 0.95, 2.32, 0.55, 0.26, 0.22, 0.32, colGrey, { groundY: 2.0 });
      for (let v = 0; v < 8; v++) mbSteel.addBox(sx * 0.62, 2.22, -0.95 + v * 0.24, 0.04, 0.18, 0.08, colSilver, { groundY: 2.0 });
    }
    childNodes.push(scene.addNode({ name: "Streamlined_Fuselage_Shell", mesh: grp.index }));
  }

  // 3. Panoramic_Cockpit_And_Seats (Bubble glass canopy + dual pilot seats + collective/cyclics!)
  {
    const grp = scene.createMeshGroup("Panoramic_Cockpit_And_Seats");
    const mbGlass = grp.addPrimitive(matGlass, "cockpit_bubble_glazing");
    const mbChar = grp.addPrimitive(matCharcoal, "cockpit_seats_dash_controls");
    const mbAmber = grp.addPrimitive(matAmberGlow, "avionics_mfd_displays");

    // Wraparound high-res aerodynamic cockpit bubble glazing & side cabin windows + rear tactical bench!
    mbGlass.addSphere(0, 1.62, 1.72, 0.96, 0.66, 1.38, 32, 44, colCharcoal, { groundY: 1.0 });
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.02, 1.74, 0.12, 0.08, 0.58, 1.52, colCharcoal, { groundY: 1.2 });
      // Pilot & tactical observer armored seats + cyclic stick
      mbChar.addBox(sx * 0.38, 1.28, 1.48, 0.44, 0.14, 0.44, colGrey, { groundY: 1.0 });
      mbChar.addBox(sx * 0.38, 1.62, 1.28, 0.42, 0.62, 0.12, colCharcoal, { groundY: 1.0 });
      mbChar.addTube([[sx * 0.38, 1.15, 1.85], [sx * 0.38, 1.52, 1.76]], 0.018, 8, colCharcoal, { groundY: 1.0 });
    }
    // Cockpit glass avionics glare-shield console & warm amber MFD screens
    mbChar.addBox(0, 1.44, 2.28, 1.12, 0.36, 0.48, colCharcoal, { groundY: 1.0 });
    for (const sx of [-0.30, 0.0, 0.30]) mbAmber.addBox(sx, 1.48, 2.02, 0.22, 0.16, 0.03, colAmber, { groundY: 1.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Panoramic_Cockpit_And_Seats", mesh: grp.index }));
  }

  // 4. Main_Rotor_Mast_And_Blades (Bearingless 4-blade main rotor hub + swashplate + 11 m blades!)
  {
    const grp = scene.createMeshGroup("Main_Rotor_Mast_And_Blades");
    const mbSteel = grp.addPrimitive(matSteel, "rotor_mast_swashplate_hub");
    const mbBlade = grp.addPrimitive(matCharcoal, "four_composite_rotor_blades");
    const mbGold = grp.addPrimitive(matGold, "blade_highvis_tips");

    const my = 2.48, mz = 0.25;
    // Main rotor transmission mast, rotating swashplate discs, pitch links & beanie fairing cap (top Y = 3.36 m)
    mbSteel.addCylinder(0, my, mz, 0.12, 0.10, 0.72, 22, colSilver, { groundY: my });
    mbSteel.addRing(0, my + 0.26, mz, 0.14, 0.28, 0.07, 24, colGrey, { groundY: my });
    mbSteel.addRing(0, my + 0.36, mz, 0.14, 0.26, 0.06, 24, colGold, { groundY: my });
    mbSteel.addSphere(0, my + 0.78, mz, 0.28, 0.12, 0.28, 12, 20, colCharcoal, { groundY: my + 0.5 });

    // 4 Sweeping composite airfoil main rotor blades spanning 11.2 m diameter (X/Z radius = 5.6 m) with high-vis tips!
    for (let b = 0; b < 4; b++) {
      const a = (TAU * b) / 4 + Math.PI / 4;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Pitch-control pushrod & heavy titanium blade root grip cuff
      mbSteel.addTube([[0.22 * ca, my + 0.38, mz + 0.22 * sa], [0.34 * ca, my + 0.68, mz + 0.34 * sa]], 0.018, 8, colSilver, { groundY: my });
      mbSteel.addBox(0.55 * ca, my + 0.68, mz + 0.55 * sa, 0.65, 0.10, 0.20, colGrey, { yaw: -a, groundY: my });
      // Multi-segment gently drooping composite airfoil blade
      const segs = 10;
      for (let s = 0; s < segs; s++) {
        const rMid = 0.90 + (4.55 * (s + 0.5)) / segs;
        const droop = -0.14 * Math.pow((s + 0.5) / segs, 2);
        const isTip = s === segs - 1;
        (isTip ? mbGold : mbBlade).addBox(rMid * ca, my + 0.68 + droop, mz + rMid * sa, 0.46, 0.042, 0.30, isTip ? colAmber : colCharcoal, {
          yaw: -a,
          groundY: my,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "Main_Rotor_Mast_And_Blades", mesh: grp.index }));
  }

  // 5. Tail_Boom_And_Fenestron (Tapered tail boom, horizontal stabilizers & shrouded Fenestron fan!)
  {
    const grp = scene.createMeshGroup("Tail_Boom_And_Fenestron");
    const mbIvory = grp.addPrimitive(matIvory, "tail_boom_and_vertical_fin");
    const mbChar = grp.addPrimitive(matCharcoal, "fenestron_shroud_and_blades");
    const mbGold = grp.addPrimitive(matGold, "tail_boom_gold_stripes");

    // Tapered cylindrical patrol tail boom running aft from Z = -1.6 -> -6.4 m
    const boomPts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      boomPts.push([0, 1.72 + 0.16 * t, -1.65 - 4.75 * t]);
    }
    mbIvory.addTube(boomPts, 0.28, 22, colIvory, { groundY: 1.5 });
    mbGold.addBox(0, 1.80, -3.85, 0.58, 0.12, 3.8, colGold, { groundY: 1.5 });
    // Horizontal stabilizer winglet & twin vertical endplate fins at Z = -4.8 m
    mbChar.addBox(0, 1.82, -4.85, 2.35, 0.08, 0.52, colCharcoal, { groundY: 1.5 });
    for (const sx of [-1.18, 1.18]) mbGold.addBox(sx, 1.86, -4.85, 0.07, 0.62, 0.56, colGold, { groundY: 1.5 });
    // Sculpted high-res swept Fenestron vertical tail fin & shrouded 12-blade anti-torque fan duct at Z = -6.25 m!
    mbIvory.addBox(0, 2.15, -6.25, 0.24, 1.85, 1.15, colIvory, { groundY: 1.4 });
    const fz = -6.25, fy = 1.92;
    const ductPts = [];
    for (let i = 0; i <= 48; i++) {
      const a = (TAU * i) / 48;
      ductPts.push([0, fy + 0.52 * Math.sin(a), fz + 0.52 * Math.cos(a)]);
    }
    mbChar.addTube(ductPts, 0.10, 24, colCharcoal, { groundY: 1.4 });
    mbChar.addTube([[-0.14, fy, fz], [0.14, fy, fz]], 0.13, 28, colSilver, { groundY: 1.5 });
    for (let b = 0; b < 12; b++) {
      const a = (TAU * b) / 12;
      mbGold.addTube([[0, fy, fz], [0, fy + 0.44 * Math.sin(a), fz + 0.44 * Math.cos(a)]], 0.028, 12, colAmber, { groundY: 1.5 });
    }
    // Tail rotor drive shaft fairing & horizontal stabilizer high-res winglets + anti-torque stator vanes
    mbIvory.addTube([[0, 1.98, -1.65], [0, 2.14, -6.0]], 0.12, 24, colGold, { groundY: 1.8 });
    for (let r = 0; r < 12; r++) {
      const rz = -1.9 - r * 0.36;
      mbChar.addRing(0, 1.72 + 0.01 * r, rz, 0.27, 0.30, 0.04, 24, colGrey, { groundY: 1.5 });
    }
    // Tail bumper skid guard
    mbChar.addTube([[0, 1.38, -5.85], [0, 0.96, -6.35]], 0.028, 8, colCharcoal, { groundY: 0.9 });
    childNodes.push(scene.addNode({ name: "Tail_Boom_And_Fenestron", mesh: grp.index }));
  }

  // 6. Nose_FLIR_Gimbal_Searchlight (Gyro-stabilized FLIR thermal ball + NightSun searchlight!)
  {
    const grp = scene.createMeshGroup("Nose_FLIR_Gimbal_Searchlight");
    const mbChar = grp.addPrimitive(matCharcoal, "flir_turret_and_searchlight");
    const mbSteel = grp.addPrimitive(matSteel, "flir_gimbal_mounts");
    const mbGlow = grp.addPrimitive(matAmberGlow, "nightsun_searchlight_lens");

    // Forward under-nose gyro-stabilized Star SAFIRE FLIR thermal/optical gimbal ball (Z = +3.18 m, Y = 0.88 m)
    mbSteel.addTube([[0, 1.25, 2.85], [0, 1.05, 3.18]], 0.06, 12, colSilver, { groundY: 0.8 });
    mbChar.addSphere(0, 0.86, 3.18, 0.22, 0.22, 0.22, 14, 20, colCharcoal, { groundY: 0.6 });
    mbSteel.addCylinder(0, 0.86, 3.38, 0.09, 0.09, 0.06, 16, colGrey, { groundY: 0.6 });
    // High-power NightSun SX-16 aerial patrol searchlight pod mounted on starboard fuselage mount!
    mbSteel.addTube([[0.95, 1.02, 1.55], [1.34, 0.96, 1.65]], 0.045, 10, colSilver, { groundY: 0.8 });
    mbChar.addTube([[1.36, 0.96, 1.35], [1.36, 0.96, 1.92]], 0.15, 20, colCharcoal, { groundY: 0.8 });
    mbGlow.addSphere(1.36, 0.96, 1.94, 0.13, 0.13, 0.05, 10, 16, colAmber, { groundY: 0.8, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Nose_FLIR_Gimbal_Searchlight", mesh: grp.index }));
  }

  // 7. Amber_Crimson_Beacon_Array (Zero-Blue anti-collision strobes & nav lights!)
  {
    const grp = scene.createMeshGroup("Amber_Crimson_Beacon_Array");
    const mbAmber = grp.addPrimitive(matAmberGlow, "amber_strobe_beacons");
    const mbRed = grp.addPrimitive(matRedGlow, "crimson_anticollision_strobes");

    mbRed.addSphere(0, 3.08, -6.25, 0.08, 0.11, 0.08, 10, 14, colCrimson, { groundY: 2.5, aoStrength: 0.04 });
    mbRed.addSphere(0, 0.72, -1.25, 0.08, 0.08, 0.08, 10, 14, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
    for (const sx of [-1.18, 1.18]) mbAmber.addSphere(sx, 1.86, -4.55, 0.06, 0.06, 0.09, 8, 12, colAmber, { groundY: 1.5, aoStrength: 0.04 });
    mbAmber.addSphere(0, 1.15, 3.06, 0.10, 0.10, 0.05, 8, 12, colAmber, { groundY: 1.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Amber_Crimson_Beacon_Array", mesh: grp.index }));
  }

  // 8. Side_Step_Bars_And_Antennas (Tactical boarding step bars, wire-strike cutters & UHF antennas!)
  {
    const grp = scene.createMeshGroup("Side_Step_Bars_And_Antennas");
    const mbSteel = grp.addPrimitive(matSteel, "step_bars_wire_cutters_antennas");
    for (const sx of [-1, 1]) {
      mbSteel.addBox(sx * 1.14, 0.62, 0.65, 0.24, 0.05, 1.95, colSilver, { groundY: 0.5 });
      mbSteel.addTube([[sx * 0.92, 0.74, -0.15], [sx * 1.12, 0.62, -0.15]], 0.025, 8, colCharcoal, { groundY: 0.5 });
      mbSteel.addTube([[sx * 0.92, 0.74, 1.45], [sx * 1.12, 0.62, 1.45]], 0.025, 8, colCharcoal, { groundY: 0.5 });
    }
    // Upper & lower wire-strike protection blades + VHF/UHF/SATCOM patrol whip antennas
    mbSteel.addBox(0, 2.38, 1.95, 0.04, 0.36, 0.32, colCharcoal, { groundY: 2.0 });
    mbSteel.addBox(0, 0.64, 2.35, 0.04, 0.32, 0.32, colCharcoal, { groundY: 0.5 });
    for (const az of [-2.4, -3.6, -4.6]) mbSteel.addCylinder(0, 2.05, az, 0.012, 0.005, 0.58, 8, colSilver, { groundY: 2.0 });
    childNodes.push(scene.addNode({ name: "Side_Step_Bars_And_Antennas", mesh: grp.index }));
  }

  scene.addNode({ name: "HalconHeli_Root", children: childNodes, isRoot: true, extras: { shardId: "V13", callsign: "El Halcón GDL/Zapopan", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V13", title: "Helicóptero Halcón Policía GDL/Zapopan", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "V13_helicoptero_halcon_policia_gdl.glb", builderScript: "build_V13.mjs",
    lat: 20.6918, lon: -103.3522, catedralOffsetM: [-488.6, 0.0, -1669.6], yawDeg: 45.0,
    dimensionsM: { widthX: 11.4, heightY: 3.4, depthZ: 12.8 }, uiAccentHex: "#FFB74D",
    parts: ["HalconHeli_Root", "Landing_Skids_And_Struts", "Streamlined_Fuselage_Shell", "Panoramic_Cockpit_And_Seats", "Main_Rotor_Mast_And_Blades", "Tail_Boom_And_Fenestron", "Nose_FLIR_Gimbal_Searchlight", "Amber_Crimson_Beacon_Array", "Side_Step_Bars_And_Antennas"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V13_helicoptero_halcon_policia_gdl.glb:", JSON.stringify(stats));
}

buildHalconHeli();
