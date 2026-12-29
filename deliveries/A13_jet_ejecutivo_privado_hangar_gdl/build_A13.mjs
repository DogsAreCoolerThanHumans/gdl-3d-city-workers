#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A13 — Jet Ejecutivo Privado Hangar GDL
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "A13_jet_ejecutivo_privado_hangar_gdl.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildExecutivePrivateJet() {
  const scene = new GltfSceneBuilder("A13_Jet_Ejecutivo_Privado_Hangar_GDL");

  const matPaint = scene.addMaterial("Fuselaje_Jet_Perla_A13", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.28, roughnessFactor: 0.18 });
  const matGold = scene.addMaterial("Franja_Ejecutiva_Bronce_A13", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.22 });
  const matSteel = scene.addMaterial("Turbinas_TrenAterrizaje_A13", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.90, roughnessFactor: 0.20 });
  const matDark = scene.addMaterial("Llantas_Carbono_A13", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.78 });
  const matGlass = scene.addMaterial("Cabina_Y_Ventanillas_Jet_A13", { baseColorFactor: [0.16, 0.15, 0.14, 0.56], metallicFactor: 0.28, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Faros_Aterrizaje_Nav_A13", { baseColorFactor: [1, 0.92, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.64, 0.16] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colPearl = hexToLinear("#F5F2EC");
  const colTire = hexToLinear("#242220");

  const childNodes = [];
  // Dimensions: widthX 15.4 (wingspan), heightY 4.6 (T-tail), depthZ 16.8 (-8.4..+8.4) — Gulfstream/Bombardier sleek twin-jet business aircraft!

  // 1. Bogies_Wheels_Or_Skids (Tricycle retractable dual-wheel landing gear struts & tires resting cleanly at Y=0.000!)
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const mbTire = grp.addPrimitive(matDark, "jet_landing_gear_tires");
    const mbSteel = grp.addPrimitive(matSteel, "jet_oleo_struts_and_hubs");

    const addGearBogie = (cx, cz, wheelR, tireR, strutTopY) => {
      const cR = wheelR - tireR;
      for (const ox of [-0.14, 0.14]) {
        const pts = [];
        for (let i = 0; i <= 64; i++) {
          const a = (TAU * i) / 64;
          pts.push([cx + ox, wheelR + cR * Math.sin(a), cz + cR * Math.cos(a)]);
        }
        mbTire.addTube(pts, tireR, 34, colTire, { groundY: 0.0 });
        mbSteel.addTube([[cx + ox - 0.05, wheelR, cz], [cx + ox + 0.05, wheelR, cz]], cR * 0.92, 36, colLight, { groundY: 0.0 });
      }
      mbSteel.addTube([[cx - 0.16, wheelR, cz], [cx + 0.16, wheelR, cz]], 0.042, 14, colLight, { groundY: 0.0 });
      mbSteel.addCylinder(cx, wheelR, cz, 0.062, 0.052, strutTopY - wheelR, 18, colLight, { groundY: wheelR });
      mbSteel.addTube([[cx, wheelR + 0.25, cz], [cx, strutTopY, cz - 0.55]], 0.036, 12, colStone, { groundY: wheelR });
    };
    addGearBogie(0, 5.45, 0.24, 0.078, 1.35);    // Dual nose gear
    addGearBogie(-1.85, -0.55, 0.34, 0.105, 1.45); // Dual left main gear
    addGearBogie(1.85, -0.55, 0.34, 0.105, 1.45);  // Dual right main gear
    childNodes.push(scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // 2. Lead_Module_Chassis (Sleek pointed aerodynamic nose radome cone & cockpit fairing Z = +4.4..+8.35 m!)
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const mbPaint = grp.addPrimitive(matPaint, "jet_nose_radome");
    const mbGold = grp.addPrimitive(matGold, "jet_nose_cheeks");
    const noseSt = [
      [8.35, 1.56, 0.04], [8.05, 1.58, 0.32], [7.45, 1.66, 0.62],
      [6.55, 1.82, 0.90], [5.45, 1.98, 1.06], [4.40, 2.02, 1.12],
    ];
    for (let s = 0; s < noseSt.length - 1; s++) {
      const [z0, y0, r0] = noseSt[s], [z1, y1, r1] = noseSt[s + 1];
      const segs = 40;
      for (let i = 0; i < segs; i++) {
        const a0 = (TAU * i) / segs, a1 = (TAU * (i + 1)) / segs;
        mbPaint.addFlatQuad(
          [r0 * Math.cos(a0), y0 + r0 * Math.sin(a0), z0],
          [r0 * Math.cos(a1), y0 + r0 * Math.sin(a1), z0],
          [r1 * Math.cos(a1), y1 + r1 * Math.sin(a1), z1],
          [r1 * Math.cos(a0), y1 + r1 * Math.sin(a0), z1],
          colPearl,
          { groundY: 1.0 }
        );
      }
    }
    mbGold.addTube([[-1.08, 1.72, 4.4], [-0.55, 1.58, 7.2], [0, 1.56, 8.2]], 0.045, 12, colGold, { groundY: 1.5 });
    mbGold.addTube([[1.08, 1.72, 4.4], [0.55, 1.58, 7.2], [0, 1.56, 8.2]], 0.045, 12, colGold, { groundY: 1.5 });
    childNodes.push(scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // 3. Articulated_Bellows_Or_Fuselage (Tubular pressurized cabin fuselage + swept 15.4m supercritical wings with upturned blended winglets!)
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const mbPaint = grp.addPrimitive(matPaint, "jet_cabin_and_swept_wings");
    const mbGold = grp.addPrimitive(matGold, "jet_livery_and_winglets");
    const mbDark = grp.addPrimitive(matDark, "wing_flap_canoes");

    // Main pressurized cylindrical cabin barrel (Z = -4.2..+4.4 m, R = 1.12 m, center Y = 2.02 m)
    const segs = 44, rings = 12;
    for (let r = 0; r < rings; r++) {
      const z0 = -4.2 + (8.6 * r) / rings, z1 = -4.2 + (8.6 * (r + 1)) / rings;
      for (let i = 0; i < segs; i++) {
        const a0 = (TAU * i) / segs, a1 = (TAU * (i + 1)) / segs;
        const stripe = Math.abs(Math.sin(a0) + 0.12) < 0.10;
        const c = stripe ? colGold : Math.abs(Math.sin(a0) + 0.28) < 0.07 ? colOrange : colPearl;
        mbPaint.addFlatQuad(
          [1.12 * Math.cos(a0), 2.02 + 1.12 * Math.sin(a0), z0],
          [1.12 * Math.cos(a1), 2.02 + 1.12 * Math.sin(a1), z0],
          [1.12 * Math.cos(a1), 2.02 + 1.12 * Math.sin(a1), z1],
          [1.12 * Math.cos(a0), 2.02 + 1.12 * Math.sin(a0), z1],
          c,
          { groundY: 1.0 }
        );
      }
    }
    // Swept low-mounted 15.4m supercritical airfoil wings (X = ±1.0..±7.65 m) with upturned curved winglets!
    for (const sx of [-1, 1]) {
      const wStations = [
        [sx * 0.95, 1.32, 1.85, -1.75, 0.34],
        [sx * 2.80, 1.44, 0.95, -1.95, 0.24],
        [sx * 5.20, 1.60, -0.35, -2.35, 0.16],
        [sx * 7.45, 1.76, -1.55, -2.75, 0.10],
      ];
      for (let s = 0; s < wStations.length - 1; s++) {
        const [x0, y0, zF0, zR0, t0] = wStations[s];
        const [x1, y1, zF1, zR1, t1] = wStations[s + 1];
        // Upper & lower airfoil skins + leading/trailing edges
        mbPaint.addFlatQuad([x0, y0 + t0, zF0], [x1, y1 + t1, zF1], [x1, y1 + t1 * 0.4, zR1], [x0, y0 + t0 * 0.4, zR0], colPearl, { groundY: 1.2 });
        mbPaint.addFlatQuad([x0, y0 - t0 * 0.4, zR0], [x1, y1 - t1 * 0.4, zR1], [x1, y1 - t1, zF1], [x0, y0 - t0, zF0], colStone, { groundY: 1.2 });
        mbGold.addFlatQuad([x0, y0 - t0, zF0], [x1, y1 - t1, zF1], [x1, y1 + t1, zF1], [x0, y0 + t0, zF0], colLight, { groundY: 1.2 });
      }
      // Sculpted upturned blended winglets soaring from wingtip X = ±7.45 -> ±7.70, Y = 1.76 -> 2.75 m!
      mbGold.addFlatQuad([sx * 7.45, 1.76, -1.55], [sx * 7.45, 1.76, -2.75], [sx * 7.68, 2.78, -3.15], [sx * 7.68, 2.78, -2.42], colOrange, { groundY: 1.7 });
      mbGold.addFlatQuad([sx * 7.68, 2.78, -2.42], [sx * 7.68, 2.78, -3.15], [sx * 7.45, 1.76, -2.75], [sx * 7.45, 1.76, -1.55], colGold, { groundY: 1.7 });
      for (const fx of [2.4, 4.2, 5.8]) mbDark.addSphere(sx * fx, 1.38 + fx * 0.04, -1.85 - fx * 0.14, 0.10, 0.09, 0.56, 10, 14, colDark, { groundY: 1.2 });
    }
    childNodes.push(scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // 4. Trailing_Module_Or_Tail (Tapering rear tail cone, swept 4.55m T-Tail vertical fin & high horizontal stabilizer!)
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const mbPaint = grp.addPrimitive(matPaint, "jet_tailcone_and_ttail");
    const mbGold = grp.addPrimitive(matGold, "jet_tail_livery_accent");

    const tailSt = [[-4.2, 2.02, 1.12], [-5.4, 2.10, 0.88], [-6.8, 2.20, 0.52], [-8.2, 2.30, 0.12]];
    for (let s = 0; s < tailSt.length - 1; s++) {
      const [z0, y0, r0] = tailSt[s], [z1, y1, r1] = tailSt[s + 1];
      const segs = 36;
      for (let i = 0; i < segs; i++) {
        const a0 = (TAU * i) / segs, a1 = (TAU * (i + 1)) / segs;
        mbPaint.addFlatQuad(
          [r0 * Math.cos(a0), y0 + r0 * Math.sin(a0), z0],
          [r0 * Math.cos(a1), y0 + r0 * Math.sin(a1), z0],
          [r1 * Math.cos(a1), y1 + r1 * Math.sin(a1), z1],
          [r1 * Math.cos(a0), y1 + r1 * Math.sin(a0), z1],
          colPearl,
          { groundY: 1.5 }
        );
      }
    }
    // Swept T-Tail vertical stabilizer fin (Y = 2.4 -> 4.55 m) + high-mounted swept horizontal elevator wingspan (4.8 m)!
    mbPaint.addFlatQuad([-0.14, 2.45, -4.6], [-0.14, 2.45, -7.8], [-0.08, 4.52, -8.35], [-0.08, 4.52, -6.45], colPearl, { groundY: 2.4 });
    mbPaint.addFlatQuad([0.14, 2.45, -7.8], [0.14, 2.45, -4.6], [0.08, 4.52, -6.45], [0.08, 4.52, -8.35], colPearl, { groundY: 2.4 });
    mbGold.addFlatQuad([-0.15, 2.95, -5.2], [-0.15, 2.95, -7.6], [-0.09, 4.42, -8.2], [-0.09, 4.42, -6.6], colOrange, { groundY: 2.9 });
    for (const sx of [-1, 1]) {
      mbPaint.addFlatQuad([0, 4.48, -6.45], [sx * 2.45, 4.42, -7.65], [sx * 2.45, 4.42, -8.40], [0, 4.48, -8.25], colPearl, { groundY: 4.3 });
      mbPaint.addFlatQuad([0, 4.38, -8.25], [sx * 2.45, 4.34, -8.40], [sx * 2.45, 4.34, -7.65], [0, 4.38, -6.45], colStone, { groundY: 4.3 });
    }
    childNodes.push(scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // 5. Cabin_Glazing_And_Doors (Wraparound 6-pane flight-deck windshield + 12 iconic oval Gulfstream executive cabin windows + airstair door!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const mbGlass = grp.addPrimitive(matGlass, "jet_cockpit_and_oval_windows");
    const mbGold = grp.addPrimitive(matGold, "jet_window_bezels");

    mbGlass.addSphere(0, 2.22, 5.75, 0.90, 0.42, 0.92, 22, 34, [0.14, 0.14, 0.13, 0.56], { groundY: 1.8 });
    for (const sx of [-1.11, 1.11]) {
      for (let w = 0; w < 6; w++) {
        const wz = -2.2 + w * 1.15;
        mbGlass.addSphere(sx, 2.18, wz, 0.045, 0.24, 0.34, 10, 16, [0.14, 0.14, 0.13, 0.58], { groundY: 1.9 });
        mbGold.addRing(sx, 2.18, wz, 0.26, 0.30, 0.03, 18, colGold, { groundY: 1.9 });
      }
    }
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // 6. Roof_Pantograph_Rotors_Or_HVAC (TWIN Rear-Fuselage-Mounted Rolls-Royce Turbofan Jet Engine Nacelles with Fan Blades & Thrust Reversers!)
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const mbPaint = grp.addPrimitive(matPaint, "twin_turbofan_nacelles");
    const mbSteel = grp.addPrimitive(matSteel, "turbofan_intakes_blades_nozzles");

    for (const sx of [-1.62, 1.62]) {
      // Engine pylon strut + aerodynamic turbofan nacelle cowling (Z = -5.6..-2.8 m, Y = 2.48 m)
      mbSteel.addBox(sx * 0.72, 2.38, -4.15, 0.75, 0.26, 1.65, colStone, { groundY: 2.2 });
      mbPaint.addTube([[sx, 2.48, -5.45], [sx, 2.48, -2.75]], 0.54, 36, colPearl, { groundY: 2.0 });
      mbSteel.addRing(sx, 2.48, -2.72, 0.44, 0.55, 0.14, 36, colLight, { groundY: 2.0 }); // Polished intake lip
      mbSteel.addTube([[sx, 2.48, -5.45], [sx, 2.48, -5.95]], 0.38, 28, colDark, { groundY: 2.0 }); // Jet exhaust nozzle cone
      // 14 Sculpted titanium turbofan compressor blades spinning inside intake!
      mbSteel.addSphere(sx, 2.48, -2.95, 0.14, 0.14, 0.24, 10, 14, colDark, { groundY: 2.2 });
      for (let b = 0; b < 14; b++) {
        const a = (TAU * b) / 14;
        mbSteel.addTube([[sx, 2.48, -3.05], [sx + 0.42 * Math.cos(a), 2.48 + 0.42 * Math.sin(a), -3.05]], 0.024, 8, colLight, { groundY: 2.2 });
      }
    }
    childNodes.push(scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // 7. LED_Destination_And_Lamps (Taxi/landing LED spotlights, wingtip strobes & tail beacon!)
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const mbAmber = grp.addPrimitive(matAmber, "jet_landing_and_nav_lights");
    mbAmber.addSphere(0, 0.72, 5.62, 0.09, 0.09, 0.06, 10, 14, colPearl, { groundY: 0.6, aoStrength: 0.04 });
    for (const sx of [-1, 1]) {
      mbAmber.addSphere(sx * 1.45, 1.38, 1.65, 0.08, 0.08, 0.06, 10, 14, colPearl, { groundY: 1.2, aoStrength: 0.04 });
      mbAmber.addSphere(sx * 7.68, 2.75, -2.55, 0.08, 0.08, 0.10, 10, 12, sx < 0 ? colOrange : colJade, { groundY: 2.5, aoStrength: 0.04 });
    }
    mbAmber.addSphere(0, 4.58, -7.85, 0.09, 0.10, 0.09, 10, 12, colOrange, { groundY: 4.4, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "A13_Root", children: childNodes, isRoot: true, extras: { shardId: "A13", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "A13", title: "Jet Ejecutivo Privado Hangar GDL", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "A13_jet_ejecutivo_privado_hangar_gdl.glb", builderScript: "build_A13.mjs",
    lat: 20.6767, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 2.2], yawDeg: 0.0,
    dimensionsM: { widthX: 15.4, heightY: 4.6, depthZ: 16.8 }, uiAccentHex: "#D8914E",
    parts: ["A13_Root", "Lead_Module_Chassis", "Articulated_Bellows_Or_Fuselage", "Trailing_Module_Or_Tail", "Bogies_Wheels_Or_Skids", "Cabin_Glazing_And_Doors", "Roof_Pantograph_Rotors_Or_HVAC", "LED_Destination_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A13_jet_ejecutivo_privado_hangar_gdl.glb:", JSON.stringify(stats));
}

buildExecutivePrivateJet();
