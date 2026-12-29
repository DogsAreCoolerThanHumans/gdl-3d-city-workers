#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A16 — Autobús Foráneo Dos Pisos Central Nueva
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "A16_autobus_foraneo_dos_pisos_central_nueva.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildDoubleDeckerCoach() {
  const scene = new GltfSceneBuilder("A16_Autobus_Foraneo_Dos_Pisos_Central_Nueva");

  const matPaint = scene.addMaterial("Carroceria_Coach_A16", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.28, roughnessFactor: 0.22 });
  const matDark = scene.addMaterial("Chasis_Llantas_A16", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.78 });
  const matSteel = scene.addMaterial("Rines_Escaleras_A16", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Cristales_DosPisos_A16", { baseColorFactor: [0.16, 0.15, 0.14, 0.54], metallicFactor: 0.26, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Letrero_Faros_Coach_A16", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.12] });
  const matTail = scene.addMaterial("Calaveras_Coach_A16", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colTire = hexToLinear("#242220");
  const colChrome = hexToLinear("#DCD8D0");
  const colCrimson = hexToLinear("#C4261C");

  const childNodes = [];
  // Dimensions: widthX 2.58, heightY 4.18, depthZ 14.5 (-7.25..+7.25) — Luxury 3-axle Mexican double-decker intercity coach (ETN/Primera Plus style, Zero-Blue warm livery)!

  // 1. Lead_Module_Chassis (Sculpted aerodynamic double-decker nose cap, lower cockpit & twin lower luggage doors!)
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const mbPaint = grp.addPrimitive(matPaint, "coach_aerodynamic_nose");
    const mbDark = grp.addPrimitive(matDark, "coach_front_grille_mirrors");
    const mbSteel = grp.addPrimitive(matSteel, "coach_mirror_arms");

    mbPaint.addBox(0, 1.32, 6.45, 2.52, 1.80, 1.45, colLight, { groundY: 0.42 });
    mbPaint.addBox(0, 2.28, 6.62, 2.54, 0.42, 1.15, colJade, { groundY: 2.0 });
    mbPaint.addBox(0, 3.86, 6.55, 2.48, 0.46, 1.35, colLight, { groundY: 3.6 });
    mbPaint.addBox(0, 1.05, 7.18, 2.52, 0.24, 0.14, colOrange, { groundY: 0.8 });
    for (let g = 0; g < 6; g++) mbDark.addBox(0, 0.54 + g * 0.08, 7.20, 1.65, 0.035, 0.05, colChrome, { groundY: 0.45 });
    for (const sx of [-1.24, 1.24]) {
      mbSteel.addTube([[sx, 2.15, 7.05], [sx * 1.18, 2.15, 7.32], [sx * 1.18, 1.68, 7.32]], 0.022, 12, colTire, { groundY: 1.6 });
      mbDark.addBox(sx * 1.18, 1.88, 7.32, 0.08, 0.42, 0.18, colTire, { groundY: 1.6 });
    }
    childNodes.push(scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // 2. Articulated_Bellows_Or_Fuselage (Full 14.2m double-decker coach body shell, lower/upper deck divider belt, 46 recliner seats on both floors & spiral staircase!)
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const mbPaint = grp.addPrimitive(matPaint, "coach_double_deck_body");
    const mbDark = grp.addPrimitive(matDark, "coach_seats_and_mullions");
    const mbSteel = grp.addPrimitive(matSteel, "coach_handrails_and_trim");

    // Lower deck floor & luggage bay skirts (Y = 0.42..1.18 m) + upper deck floor divider slab (Y = 2.16..2.46 m) + roof cap (Y = 3.74..4.04 m)
    mbPaint.addBox(0, 0.80, -0.35, 2.52, 0.76, 12.6, colLight, { groundY: 0.42 });
    mbPaint.addBox(0, 0.68, -0.35, 2.55, 0.24, 12.62, colJade, { groundY: 0.42 });
    mbPaint.addBox(0, 2.30, -0.35, 2.54, 0.30, 12.6, colJade, { groundY: 2.1 });
    mbPaint.addBox(0, 2.30, -0.35, 2.56, 0.12, 12.64, colOrange, { groundY: 2.2 });
    mbPaint.addBox(0, 3.88, -0.35, 2.48, 0.30, 12.6, colLight, { groundY: 3.7 });
    // Side structural window pillars on both decks
    for (const sx of [-1.24, 1.24]) {
      for (let z = -6.2; z <= 5.8; z += 1.5) {
        mbDark.addBox(sx, 1.66, z, 0.08, 0.98, 0.10, colTire, { groundY: 1.1 });
        mbDark.addBox(sx, 3.08, z, 0.08, 1.28, 0.10, colTire, { groundY: 2.4 });
      }
    }
    // 14 Rows of luxury reclining passenger seats on UPPER deck + 4 rows on LOWER salon deck!
    for (let r = 0; r < 12; r++) {
      const rz = -5.8 + r * 0.98;
      for (const sx of [-0.74, 0.74]) {
        mbDark.addBox(sx, 2.66, rz, 0.84, 0.14, 0.46, colGold, { groundY: 2.4 });
        mbDark.addBox(sx, 3.08, rz - 0.18, 0.84, 0.72, 0.12, colGold, { groundY: 2.5 });
      }
    }
    for (let r = 0; r < 4; r++) {
      const rz = -1.2 + r * 1.1;
      for (const sx of [-0.74, 0.74]) {
        mbDark.addBox(sx, 1.38, rz, 0.84, 0.14, 0.46, colOrange, { groundY: 1.1 });
        mbDark.addBox(sx, 1.76, rz - 0.18, 0.84, 0.64, 0.12, colOrange, { groundY: 1.2 });
      }
    }
    // Internal mid-coach staircase connecting lower to upper deck
    for (let st = 0; st < 8; st++) mbSteel.addBox(-0.65, 1.15 + st * 0.18, 3.6 - st * 0.24, 0.85, 0.08, 0.24, colChrome, { groundY: 1.1 });
    childNodes.push(scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // 3. Trailing_Module_Or_Tail (Rear engine compartment bulkhead, louvered radiator vents & rear upper spoiler!)
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const mbPaint = grp.addPrimitive(matPaint, "coach_rear_engine_tail");
    const mbDark = grp.addPrimitive(matDark, "coach_rear_vents_diffuser");
    mbPaint.addBox(0, 2.24, -6.95, 2.52, 3.58, 0.62, colLight, { groundY: 0.45 });
    mbPaint.addBox(0, 2.28, -7.24, 2.54, 0.30, 0.08, colJade, { groundY: 2.1 });
    for (let v = 0; v < 8; v++) mbDark.addBox(0, 0.74 + v * 0.12, -7.26, 1.85, 0.045, 0.06, colTire, { groundY: 0.6 });
    mbDark.addBox(0, 4.02, -7.12, 2.38, 0.14, 0.34, colOrange, { groundY: 3.9 });
    childNodes.push(scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // 4. Bogies_Wheels_Or_Skids (3-Axle / 6-Wheel luxury coach bogies: front steer axle + tandem twin rear drive/tag axles resting at Y=0.000!)
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const mbTire = grp.addPrimitive(matDark, "coach_6_axle_tires");
    const mbRim = grp.addPrimitive(matSteel, "coach_alcoa_alloy_rims");

    const wheelR = 0.51, tireR = 0.135, cR = wheelR - tireR, segs = 56;
    const axles = [
      { z: 4.55, dual: false },
      { z: -3.25, dual: true },
      { z: -4.75, dual: false },
    ];
    for (const ax of axles) {
      for (const side of [-1, 1]) {
        const wx = side * 1.06;
        const offsets = ax.dual ? [wx - side * 0.14, wx + side * 0.14] : [wx];
        for (const ox of offsets) {
          const pts = [];
          for (let i = 0; i <= segs; i++) {
            const a = (TAU * i) / segs;
            pts.push([ox, wheelR + cR * Math.sin(a), ax.z + cR * Math.cos(a)]);
          }
          mbTire.addTube(pts, tireR, 28, colTire, { groundY: 0.0, aoStrength: 0.36 });
          for (let t = 0; t < 28; t++) {
            const a = (TAU * t) / 28;
            const ly = wheelR + (wheelR - 0.014) * Math.sin(a);
            if (ly < 0.03) continue;
            mbTire.addBox(ox, ly, ax.z + (wheelR - 0.014) * Math.cos(a), 0.22, 0.020, 0.044, shadeColor(colTire, 0.84), { groundY: 0.0 });
          }
        }
        mbRim.addTube([[wx - 0.12, wheelR, ax.z], [wx + 0.12, wheelR, ax.z]], 0.33, 36, colChrome, { groundY: 0.0 });
        mbRim.addSphere(wx + side * (ax.dual ? 0.22 : 0.11), wheelR, ax.z, 0.05, 0.095, 0.095, 10, 14, colOrange, { groundY: 0.0 });
        for (let lug = 0; lug < 10; lug++) {
          const a = (TAU * lug) / 10;
          mbRim.addSphere(wx + side * (ax.dual ? 0.23 : 0.12), wheelR + 0.18 * Math.sin(a), ax.z + 0.18 * Math.cos(a), 0.02, 0.02, 0.02, 6, 8, colTire, { groundY: 0.0 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // 5. Cabin_Glazing_And_Doors (Lower & upper panoramic curved coach windshields + full-length tinted double-deck glazing!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const mbGlass = grp.addPrimitive(matGlass, "double_deck_panoramic_glass");
    mbGlass.addBox(0, 1.66, 7.18, 2.38, 0.96, 0.06, [0.16, 0.15, 0.14, 0.48], { groundY: 1.1 });
    mbGlass.addBox(0, 3.08, 7.16, 2.38, 1.24, 0.06, [0.16, 0.15, 0.14, 0.48], { groundY: 2.4 });
    for (const sx of [-1.26, 1.26]) {
      mbGlass.addBox(sx, 1.66, -0.35, 0.04, 0.92, 12.2, [0.16, 0.15, 0.14, 0.46], { groundY: 1.1 });
      mbGlass.addBox(sx, 3.08, -0.35, 0.04, 1.24, 12.2, [0.16, 0.15, 0.14, 0.46], { groundY: 2.4 });
    }
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // 6. Roof_Pantograph_Rotors_Or_HVAC (Dual low-profile rooftop coach HVAC units & emergency skylight hatches!)
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const mbPaint = grp.addPrimitive(matPaint, "coach_roof_hvac_pods");
    const mbDark = grp.addPrimitive(matDark, "coach_hvac_fans_hatches");
    for (const pz of [-2.8, 2.4]) {
      mbPaint.addBox(0, 4.10, pz, 1.82, 0.16, 3.4, colLight, { groundY: 4.0 });
      for (const fz of [-0.9, 0.0, 0.9]) mbDark.addRing(0, 4.16, pz + fz, 0.24, 0.34, 0.04, 16, colTire, { groundY: 4.1 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // 7. LED_Destination_And_Lamps (Glowing amber "CENTRAL NUEVA GDL - CDMX" upper-deck LED destination board, headlamps & rear LED cluster!)
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const mbAmber = grp.addPrimitive(matAmber, "coach_led_board_headlamps");
    const mbTail = grp.addPrimitive(matTail, "coach_rear_led_tails");

    mbAmber.addBox(0, 2.30, 7.22, 1.85, 0.20, 0.06, colOrange, { groundY: 2.2, aoStrength: 0.04 });
    for (const sx of [-0.96, 0.96]) {
      mbAmber.addBox(sx, 0.86, 7.20, 0.40, 0.18, 0.06, colLight, { groundY: 0.7, aoStrength: 0.04 });
      mbTail.addBox(sx, 1.24, -7.28, 0.24, 0.56, 0.06, colCrimson, { groundY: 0.9, aoStrength: 0.04 });
      mbAmber.addSphere(sx * 1.15, 3.92, 7.20, 0.055, 0.055, 0.05, 8, 10, colOrange, { groundY: 3.8, aoStrength: 0.04 });
      mbTail.addSphere(sx * 1.15, 3.92, -7.26, 0.055, 0.055, 0.05, 8, 10, colCrimson, { groundY: 3.8, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "A16_Root", children: childNodes, isRoot: true, extras: { shardId: "A16", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "A16", title: "Autobus Foraneo Dos Pisos Central Nueva", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "A16_autobus_foraneo_dos_pisos_central_nueva.glb", builderScript: "build_A16.mjs",
    lat: 20.6767, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 2.2], yawDeg: 0.0,
    dimensionsM: { widthX: 2.58, heightY: 4.18, depthZ: 14.5 }, uiAccentHex: "#FF6B00",
    parts: ["A16_Root", "Lead_Module_Chassis", "Articulated_Bellows_Or_Fuselage", "Trailing_Module_Or_Tail", "Bogies_Wheels_Or_Skids", "Cabin_Glazing_And_Doors", "Roof_Pantograph_Rotors_Or_HVAC", "LED_Destination_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A16_autobus_foraneo_dos_pisos_central_nueva.glb:", JSON.stringify(stats));
}

buildDoubleDeckerCoach();
