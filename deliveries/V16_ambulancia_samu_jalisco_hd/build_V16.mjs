#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V16 — Ambulancia SAMU Jalisco HD
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V16_ambulancia_samu_jalisco_hd.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAmbulanciaSAMU() {
  const scene = new GltfSceneBuilder("V16_Ambulancia_SAMU_Jalisco_HD");

  const matIvory = scene.addMaterial("Carroceria_Marfil_SAMU", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.28,
  });
  const matOrange = scene.addMaterial("Franja_Naranja_SAMU", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.30,
  });
  const matCrimson = scene.addMaterial("Franja_Carmesi_SAMU", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.32,
  });
  const matDark = scene.addMaterial("Chasis_Llantas_SAMU", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.72,
  });
  const matChrome = scene.addMaterial("Acero_Cromo_SAMU", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.22,
  });
  const matGlass = scene.addMaterial("Cristal_Cabina_SAMU", {
    baseColorFactor: [0.24, 0.22, 0.20, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
  });
  const matAmberGlow = scene.addMaterial("Estrobo_Ambar_SAMU", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.10],
  });
  const matRedGlow = scene.addMaterial("Estrobo_Rojo_SAMU", {
    baseColorFactor: [0.98, 0.22, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.94, 0.14, 0.08],
  });

  const colIvory = hexToLinear("#F4F0E8");
  const colOrange = hexToLinear("#FF6B00");
  const colCrimson = hexToLinear("#C8281E");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#2E2C2A");
  const colSteel = hexToLinear("#7A746E");
  const colSilver = hexToLinear("#D4CFC7");

  const childNodes = [];
  const wheelR = 0.42;
  const zFront = 1.92;
  const zRear = -1.68;

  // -------------------------------------------------------------------------
  // 1. Chassis_Frame_And_Wheels (Heavy Type-III cutaway chassis + 6 dually wheels)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Chassis_Frame_And_Wheels");
    const mbDark = grp.addPrimitive(matDark, "chassis_rails_and_tires");
    const mbChrome = grp.addPrimitive(matChrome, "alloy_rims_rotors_exhaust");

    // Heavy twin ladder frame rails + 8 crossmembers + differential + fuel tank + leaf springs
    for (const sx of [-0.46, 0.46]) {
      mbDark.addBox(sx, 0.46, 0.0, 0.13, 0.16, 5.85, colDark, { groundY: 0.0, aoStrength: 0.42 });
      // Multi-leaf rear suspension spring pack
      for (let lf = 0; lf < 4; lf++) {
        mbDark.addBox(sx * 1.18, 0.46 + lf * 0.025, zRear, 0.08, 0.02, 1.15 - lf * 0.12, colSteel, { groundY: 0.0 });
      }
    }
    for (let i = 0; i < 8; i++) {
      mbDark.addBox(0, 0.46, -2.55 + i * 0.72, 1.05, 0.10, 0.11, colDark, { groundY: 0.0 });
    }
    // Front & rear axles + rear differential housing + exhaust muffler + stainless tailpipe
    mbDark.addTube([[-0.96, wheelR, zFront], [0.96, wheelR, zFront]], 0.055, 10, colSteel, { groundY: 0.0 });
    mbDark.addTube([[-0.98, wheelR, zRear], [0.98, wheelR, zRear]], 0.068, 12, colSteel, { groundY: 0.0 });
    mbDark.addSphere(0, wheelR, zRear, 0.18, 0.17, 0.18, 8, 12, colDark, { groundY: 0.0 });
    mbChrome.addBox(0.68, 0.44, -0.35, 0.34, 0.26, 1.22, colSteel, { groundY: 0.0 });
    mbChrome.addTube([[-0.56, 0.42, 0.25], [-0.62, 0.38, -2.10], [-0.88, 0.34, -2.85]], 0.042, 10, colSilver, { groundY: 0.0 });

    // Helper: High-detail heavy-duty ambulance tire + 12-spoke stainless rim + lug nuts (minY = 0.000)
    const addHeavyWheel = (wx, wz, sideSign, tireThick = 0.105, showRim = true) => {
      const segs = 32;
      const cR = wheelR - tireThick;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
      }
      mbDark.addTube(pts, tireThick, 14, colDark, { groundY: 0.0, aoStrength: 0.36 });
      mbDark.addTube([[wx - tireThick * 0.85, wheelR, wz], [wx + tireThick * 0.85, wheelR, wz]], 0.24, 24, shadeColor(colDark, 0.90), {
        groundY: 0.0,
      });
      // Tread shoulder blocks (skipping ground contact patch so minY === 0.000)
      for (let t = 0; t < 20; t++) {
        const a = (TAU * t) / 20;
        const ly = wheelR + (wheelR - 0.02) * Math.sin(a);
        const lz = wz + (wheelR - 0.02) * Math.cos(a);
        if (ly < 0.035) continue;
        mbDark.addBox(wx, ly, lz, tireThick * 1.85, 0.032, 0.045, shadeColor(colDark, 0.86), { groundY: 0.0 });
      }
      if (showRim) {
        mbChrome.addTube([[wx - 0.08, wheelR, wz], [wx + 0.08, wheelR, wz]], 0.215, 22, colSilver, { groundY: 0.0 });
        const rimPts = [];
        for (let i = 0; i <= 24; i++) {
          const a = (TAU * i) / 24;
          rimPts.push([wx + sideSign * 0.095, wheelR + 0.21 * Math.sin(a), wz + 0.21 * Math.cos(a)]);
        }
        mbChrome.addTube(rimPts, 0.022, 8, colSilver, { groundY: 0.0 });
        mbChrome.addSphere(wx + sideSign * 0.10, wheelR, wz, 0.055, 0.08, 0.08, 7, 10, colSteel, { groundY: 0.0 });
        for (let s = 0; s < 10; s++) {
          const a = (TAU * s) / 10;
          mbChrome.addTube(
            [[wx + sideSign * 0.095, wheelR, wz], [wx + sideSign * 0.088, wheelR + 0.20 * Math.sin(a), wz + 0.20 * Math.cos(a)]],
            0.015,
            6,
            colSilver,
            { groundY: 0.0 }
          );
          mbChrome.addSphere(wx + sideSign * 0.115, wheelR + 0.11 * Math.sin(a), wz + 0.11 * Math.cos(a), 0.016, 0.016, 0.016, 5, 6, colDark, {
            groundY: 0.0,
          });
        }
      }
    };

    // 2 Front steer wheels + 4 Dual rear wheels + detailed disc brake calipers & interior paramedic gurney!
    addHeavyWheel(-0.96, zFront, -1, 0.105, true);
    addHeavyWheel(0.96, zFront, 1, 0.105, true);
    addHeavyWheel(-1.02, zRear, -1, 0.092, true);
    addHeavyWheel(-0.78, zRear, -1, 0.092, false);
    addHeavyWheel(1.02, zRear, 1, 0.092, true);
    addHeavyWheel(0.78, zRear, 1, 0.092, false);
    // Detailed front coil springs & shock absorbers + rear dual air-ride bellows + interior defibrillator/bench
    for (const sx of [-0.72, 0.72]) {
      for (let c = 0; c < 8; c++) {
        mbChrome.addRing(sx, 0.48 + c * 0.045, zFront, 0.06, 0.09, 0.024, 20, colOrange, { groundY: 0.4 });
      }
      mbDark.addLathe(sx, 0.48, zRear, [[0.11, 0.0], [0.14, 0.06], [0.10, 0.12], [0.14, 0.18], [0.11, 0.24]], 24, colDark, { groundY: 0.4 });
    }
    // Interior squad bench, ECG cardiac monitor & overhead medicine cabinets inside patient care box
    mbDark.addBox(0.76, 0.92, -1.25, 0.48, 0.56, 2.15, colDark, { groundY: 0.6 });
    mbChrome.addBox(-0.84, 1.48, -1.15, 0.36, 0.28, 0.42, colSilver, { groundY: 1.0 });
    mbDark.addCylinder(0.0, 2.18, -1.25, 0.08, 0.08, 0.24, 16, colSilver, { groundY: 2.0 });
    // Interior patient-care wheeled stretcher gurney, twin medical O2 cylinders & ceiling IV grab rail
    mbChrome.addBox(0, 0.96, -1.25, 0.62, 0.06, 1.92, colSilver, { groundY: 0.6 });
    mbDark.addBox(0, 1.05, -1.25, 0.58, 0.12, 1.86, colOrange, { groundY: 0.6 });
    for (const [gx, gz] of [[-0.26, -2.05], [0.26, -2.05], [-0.26, -0.45], [0.26, -0.45]]) {
      mbChrome.addCylinder(gx, 0.62, gz, 0.022, 0.022, 0.36, 14, colSilver, { groundY: 0.6 });
      mbDark.addSphere(gx, 0.62, gz, 0.055, 0.055, 0.055, 10, 12, colDark, { groundY: 0.6 });
    }
    for (const ox of [-0.92, -0.74, -0.56]) {
      mbChrome.addCylinder(ox, 0.62, 0.15, 0.075, 0.075, 1.12, 20, colSilver, { groundY: 0.6 });
      mbChrome.addSphere(ox, 1.74, 0.15, 0.075, 0.08, 0.075, 10, 14, colOrange, { groundY: 0.6 });
    }
    mbChrome.addTube([[0, 2.38, -2.75], [0, 2.38, 0.45]], 0.024, 10, colSilver, { groundY: 2.0 });
    for (let b = 0; b < 6; b++) {
      mbChrome.addCylinder(0, 2.38, -2.45 + b * 0.55, 0.014, 0.014, 0.18, 8, colSilver, { groundY: 2.0 });
    }

    childNodes.push(scene.addNode({ name: "Chassis_Frame_And_Wheels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Forward_Van_Cab_And_Hood (Sculpted E-Series / Transit cutaway van cab)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Forward_Van_Cab_And_Hood");
    const mbIvory = grp.addPrimitive(matIvory, "van_cab_body_and_hood");
    const mbGlass = grp.addPrimitive(matGlass, "cab_windshield_and_door_glass");
    const mbChrome = grp.addPrimitive(matChrome, "cab_chrome_grille_wipers");
    const mbOrange = grp.addPrimitive(matOrange, "cab_livery_hood_stripe");
    const mbDark = grp.addPrimitive(matDark, "cab_interior_seats_dash");

    // Forward van hood & nose block (Z = 2.02 -> 3.08 m)
    mbIvory.addBox(0, 0.96, 2.52, 2.04, 0.64, 1.08, colIvory, { groundY: 0.0, aoStrength: 0.24 });
    mbIvory.addFlatQuad([-0.96, 1.28, 3.06], [0.96, 1.28, 3.06], [0.92, 1.44, 1.96], [-0.92, 1.44, 1.96], colIvory, { groundY: 0.0 });
    // Sculpted hood power bulge & orange SAMU nose stripe
    mbOrange.addBox(0, 1.38, 2.52, 0.56, 0.04, 0.96, colOrange, { groundY: 0.0 });

    // Chrome slatted commercial van radiator grille (+Z = 3.07 m)
    mbDark.addBox(0, 0.98, 3.06, 1.32, 0.44, 0.08, colDark, { groundY: 0.0 });
    for (let g = 0; g < 5; g++) {
      mbChrome.addBox(0, 0.82 + g * 0.08, 3.10, 1.24, 0.028, 0.04, colSilver, { groundY: 0.0 });
    }
    mbChrome.addBox(0, 0.98, 3.11, 0.24, 0.14, 0.04, colOrange, { groundY: 0.0 });

    // Cab lower door tubs & curved roofline (Z = 0.74 -> 2.02 m)
    mbIvory.addBox(0, 0.98, 1.38, 2.06, 0.78, 1.28, colIvory, { groundY: 0.0 });
    mbIvory.addBox(0, 2.18, 1.18, 1.84, 0.14, 1.05, colIvory, { groundY: 1.5 });
    // Sloped panoramic van windshield & side door windows
    mbGlass.addFlatQuad([-0.92, 1.38, 2.02], [0.92, 1.38, 2.02], [0.84, 2.12, 1.62], [-0.84, 2.12, 1.62], colDark, { groundY: 1.0 });
    for (const sx of [-1, 1]) {
      mbGlass.addFlatQuad([sx * 1.02, 1.36, 1.94], [sx * 1.02, 1.36, 0.78], [sx * 0.90, 2.12, 0.78], [sx * 0.90, 2.12, 1.60], colDark, {
        groundY: 1.0,
      });
      // A-pillar, B-pillar, door handles & front wheel-arch flares
      mbIvory.addTube([[sx * 1.00, 1.36, 1.98], [sx * 0.88, 2.14, 1.62]], 0.045, 7, colIvory, { groundY: 1.0 });
      mbIvory.addBox(sx * 0.98, 1.75, 0.80, 0.12, 0.82, 0.14, colIvory, { groundY: 1.0 });
      mbDark.addBox(sx * 1.05, 1.14, 1.02, 0.04, 0.06, 0.18, colDark, { groundY: 0.5 });
      const archPts = [];
      for (let i = 0; i <= 12; i++) {
        const a = -0.1 + ((Math.PI + 0.2) * i) / 12;
        archPts.push([sx * 1.04, wheelR + 0.49 * Math.sin(a), zFront - 0.49 * Math.cos(a)]);
      }
      mbDark.addTube(archPts, 0.055, 7, colDark, { groundY: 0.0 });
      // Cab side running board steps
      mbChrome.addBox(sx * 1.06, 0.42, 1.24, 0.18, 0.05, 0.92, colSilver, { groundY: 0.0 });
    }
    // Wipers & interior seats/steering wheel visible through glass
    for (const wx of [-0.36, 0.28]) {
      mbDark.addTube([[wx, 1.40, 2.04], [wx + 0.42, 1.54, 1.96]], 0.014, 5, colDark, { groundY: 1.0 });
    }
    for (const sx of [-0.46, 0.46]) {
      mbDark.addBox(sx, 1.22, 1.25, 0.46, 0.16, 0.46, colSteel, { groundY: 0.6 });
      mbDark.addBox(sx, 1.56, 1.06, 0.44, 0.58, 0.12, colSteel, { groundY: 0.6 });
    }

    childNodes.push(scene.addNode({ name: "Forward_Van_Cab_And_Hood", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Modular_Patient_Care_Box (Chamfered Type-III box + SAMU chevron livery!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Modular_Patient_Care_Box");
    const mbIvory = grp.addPrimitive(matIvory, "patient_box_shell");
    const mbOrange = grp.addPrimitive(matOrange, "samu_orange_livery");
    const mbCrimson = grp.addPrimitive(matCrimson, "samu_crimson_chevrons");
    const mbChrome = grp.addPrimitive(matChrome, "diamond_plate_rocker_guards");
    const mbDark = grp.addPrimitive(matDark, "rear_wheel_arch_flares");

    // Main Type-III modular ambulance box (X = -1.16..+1.16 m, Y = 0.54..2.58 m, Z = -3.08..+0.78 m)
    const bZ = -1.15, bL = 3.86;
    mbIvory.addBox(0, 1.56, bZ, 2.30, 2.02, bL, colIvory, { groundY: 0.0, aoStrength: 0.24 });
    // Chamfered aerodynamic roof cap crown + upper overhang brow over cab
    mbIvory.addBox(0, 2.60, bZ + 0.08, 2.18, 0.12, bL + 0.16, shadeColor(colIvory, 1.02), { groundY: 2.0 });
    mbIvory.addBox(0, 2.40, 0.92, 2.26, 0.36, 0.32, colIvory, { groundY: 2.0 });

    // Lower brushed stainless diamond-plate stone-guard rocker trim along both flanks
    for (const sx of [-1, 1]) {
      mbChrome.addBox(sx * 1.165, 0.64, bZ, 0.03, 0.22, bL - 0.08, colSilver, { groundY: 0.0 });
      // Bold high-visibility SAMU Jalisco Curry-Orange & Crimson horizontal medical stripe + Star-of-Life/Cross badge!
      mbOrange.addBox(sx * 1.165, 1.48, bZ, 0.025, 0.28, bL - 0.04, colOrange, { groundY: 0.5 });
      mbCrimson.addBox(sx * 1.165, 1.28, bZ, 0.025, 0.12, bL - 0.04, colCrimson, { groundY: 0.5 });
      mbCrimson.addBox(sx * 1.165, 1.66, bZ, 0.025, 0.08, bL - 0.04, colCrimson, { groundY: 0.5 });
      // Raised crimson medical cross emblem centered on side panel
      mbCrimson.addBox(sx * 1.175, 2.06, -0.45, 0.02, 0.48, 0.15, colCrimson, { groundY: 1.5 });
      mbCrimson.addBox(sx * 1.175, 2.06, -0.45, 0.02, 0.15, 0.48, colCrimson, { groundY: 1.5 });
      // Rear wheel-arch chrome fender flare
      const archPts = [];
      for (let i = 0; i <= 14; i++) {
        const a = -0.08 + ((Math.PI + 0.16) * i) / 14;
        archPts.push([sx * 1.16, wheelR + 0.52 * Math.sin(a), zRear - 0.52 * Math.cos(a)]);
      }
      mbDark.addTube(archPts, 0.055, 7, colDark, { groundY: 0.0 });
    }

    // Rear high-visibility diagonal safety chevron strips (orange & crimson, Zero-Blue!)
    for (let c = 0; c < 6; c++) {
      const cy = 0.72 + c * 0.28;
      for (const sx of [-1, 1]) {
        mbOrange.addBox(sx * 0.94, cy, -3.095, 0.34, 0.13, 0.02, c % 2 === 0 ? colOrange : colCrimson, { groundY: 0.5 });
      }
    }
    // Front bulkhead over-cab medical cross & SAMU fascia bar
    mbCrimson.addBox(0, 2.40, 1.09, 0.34, 0.11, 0.02, colCrimson, { groundY: 2.0 });
    mbCrimson.addBox(0, 2.40, 1.09, 0.11, 0.34, 0.02, colCrimson, { groundY: 2.0 });

    childNodes.push(scene.addNode({ name: "Modular_Patient_Care_Box", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Exterior_Medical_Cabinets (Recessed O2, backboard & trauma gear doors!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Exterior_Medical_Cabinets");
    const mbDark = grp.addPrimitive(matDark, "cabinet_gasket_seams");
    const mbChrome = grp.addPrimitive(matChrome, "cabinet_paddle_latches_hinges");
    const mbIvory = grp.addPrimitive(matIvory, "cabinet_door_panels");

    // Left (-X) & Right (+X) recessed exterior paramedic compartment doors with stainless D-ring paddle latches
    const compDefs = [
      { sx: -1, z: 0.25, y: 1.48, w: 0.82, h: 1.56 },   // Tall O2 tank compartment
      { sx: -1, z: -0.78, y: 1.18, w: 0.96, h: 0.92 },  // Trauma gear bay
      { sx: -1, z: -2.56, y: 1.24, w: 0.78, h: 1.04 },  // Rear electrical/suction bay
      { sx: 1, z: 0.26, y: 1.46, w: 0.84, h: 1.62 },    // Curbside ALS entry door
      { sx: 1, z: -0.76, y: 1.16, w: 0.88, h: 0.88 },   // Battery/inverter bay
      { sx: 1, z: -2.56, y: 1.44, w: 0.76, h: 1.48 },   // Tall backboard & scoop-stretcher bay
    ];

    for (const c of compDefs) {
      const fx = c.sx * 1.158;
      // Black rubber weatherseal perimeter gasket + recessed door leaf
      mbDark.addBox(fx, c.y, c.z, 0.025, c.h + 0.05, c.w + 0.05, colDark, { groundY: 0.5 });
      mbIvory.addBox(fx + c.sx * 0.012, c.y, c.z, 0.02, c.h, c.w, shadeColor(colIvory, 0.97), { groundY: 0.5 });
      // Stainless recessed paddle latch handle + 3 piano hinge knuckles
      mbChrome.addBox(fx + c.sx * 0.025, c.y - 0.10, c.z + 0.22, 0.025, 0.14, 0.11, colSilver, { groundY: 0.5 });
      for (const hy of [-c.h * 0.35, 0, c.h * 0.35]) {
        mbChrome.addCylinder(fx + c.sx * 0.022, c.y + hy - 0.04, c.z - c.w * 0.48, 0.014, 0.014, 0.08, 8, colSilver, { groundY: 0.5 });
      }
      // Side curbside grab handle beside ALS entry door
      if (c.sx === 1 && c.z > 0) {
        mbChrome.addTube([[1.17, 1.05, 0.72], [1.24, 1.05, 0.72], [1.24, 1.85, 0.72], [1.17, 1.85, 0.72]], 0.016, 6, colSilver, {
          groundY: 0.8,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Exterior_Medical_Cabinets", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Rear_Double_Doors_And_Step (Double patient-loading doors + diamond step)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rear_Double_Doors_And_Step");
    const mbIvory = grp.addPrimitive(matIvory, "rear_double_doors");
    const mbGlass = grp.addPrimitive(matGlass, "rear_door_windows");
    const mbChrome = grp.addPrimitive(matChrome, "rear_folddown_step_bumper");
    const mbDark = grp.addPrimitive(matDark, "rear_door_gaskets_handles");

    const rz = -3.09;
    // Frame surround & twin rear ambulance loading doors
    mbDark.addBox(0, 1.58, rz, 1.56, 1.78, 0.04, colDark, { groundY: 0.5 });
    for (const sx of [-0.38, 0.38]) {
      mbIvory.addBox(sx, 1.58, rz - 0.015, 0.72, 1.72, 0.03, colIvory, { groundY: 0.5 });
      // Tinted upper door observation window
      mbGlass.addBox(sx, 1.98, rz - 0.032, 0.48, 0.56, 0.02, colDark, { groundY: 1.5 });
      // Exterior heavy chrome door handle + 2 side hinges
      mbChrome.addBox(sx * 0.28, 1.38, rz - 0.04, 0.05, 0.16, 0.04, colSilver, { groundY: 1.0 });
      for (const hy of [1.05, 2.15]) {
        mbChrome.addBox(sx > 0 ? 0.74 : -0.74, hy, rz - 0.03, 0.06, 0.10, 0.05, colSilver, { groundY: 0.8 });
      }
    }
    // Heavy-duty serrated aluminum rear fold-down stretcher step bumper + rubber dock bumpers
    mbChrome.addBox(0, 0.50, -3.22, 2.34, 0.18, 0.28, colSilver, { groundY: 0.0, aoStrength: 0.34 });
    for (let r = -8; r <= 8; r++) {
      mbChrome.addBox(r * 0.13, 0.60, -3.22, 0.04, 0.02, 0.24, colSteel, { groundY: 0.0 });
    }
    for (const sx of [-1.06, 1.06]) {
      mbDark.addBox(sx, 0.50, -3.36, 0.18, 0.22, 0.08, colDark, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Rear_Double_Doors_And_Step", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Rooftop_HVAC_And_Antennas (Patient-box condenser pod + dual VHF/GPS antennas)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rooftop_HVAC_And_Antennas");
    const mbIvory = grp.addPrimitive(matIvory, "rooftop_hvac_shroud");
    const mbDark = grp.addPrimitive(matDark, "hvac_condenser_fans_and_vents");
    const mbChrome = grp.addPrimitive(matChrome, "comms_antennas_and_rails");

    // Streamlined rooftop medical HVAC condenser shroud (Y = 2.64 -> 2.86 m)
    mbIvory.addBox(0, 2.74, -1.05, 1.48, 0.20, 1.65, colIvory, { groundY: 2.5 });
    mbDark.addBox(0, 2.75, -1.05, 1.24, 0.21, 1.12, colDark, { groundY: 2.5 });
    for (const fz of [-1.35, -0.75]) {
      mbChrome.addRing(0, 2.84, fz, 0.20, 0.26, 0.03, 16, colSilver, { groundY: 2.5 });
    }
    // Dual exhaust ventilation dome caps + roof grab rails + VHF/UHF/GPS emergency comms antennas
    for (const vz of [-2.45, 0.25]) {
      mbChrome.addCylinder(0, 2.66, vz, 0.18, 0.16, 0.10, 14, colSilver, { groundY: 2.5 });
    }
    for (const sx of [-0.95, 0.95]) {
      mbChrome.addTube([[sx, 2.68, -2.85], [sx, 2.74, -2.85], [sx, 2.74, 0.55], [sx, 2.68, 0.55]], 0.018, 6, colSilver, { groundY: 2.5 });
    }
    for (const [ax, az, h] of [[-0.55, 0.45, 0.48], [0.55, 0.45, 0.42], [0.0, -2.75, 0.35]]) {
      mbDark.addCylinder(ax, 2.66, az, 0.04, 0.03, 0.06, 8, colDark, { groundY: 2.5 });
      mbChrome.addCylinder(ax, 2.72, az, 0.009, 0.004, h, 6, colSilver, { groundY: 2.5 });
    }

    childNodes.push(scene.addNode({ name: "Rooftop_HVAC_And_Antennas", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Amber_Crimson_Strobe_Bar (Zero-Blue wraparound amber/crimson emergency LEDs!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Amber_Crimson_Strobe_Bar");
    const mbDark = grp.addPrimitive(matDark, "lightbar_aluminum_housing");
    const mbAmber = grp.addPrimitive(matAmberGlow, "amber_emergency_strobes");
    const mbRed = grp.addPrimitive(matRedGlow, "crimson_emergency_strobes");

    // Main front aerodynamic cab-roof emergency lightbar (Zero-Blue: amber + crimson only!)
    const lbY = 2.34, lbZ = 1.46;
    mbDark.addBox(0, lbY - 0.05, lbZ, 1.72, 0.05, 0.28, colDark, { groundY: 2.0 });
    mbRed.addBox(-0.62, lbY + 0.02, lbZ, 0.42, 0.10, 0.26, colCrimson, { groundY: 2.0, aoStrength: 0.04 });
    mbAmber.addBox(0.0, lbY + 0.02, lbZ, 0.48, 0.10, 0.26, colAmber, { groundY: 2.0, aoStrength: 0.04 });
    mbRed.addBox(0.62, lbY + 0.02, lbZ, 0.42, 0.10, 0.26, colCrimson, { groundY: 2.0, aoStrength: 0.04 });

    // Front over-cab box warning strobe array (7 flush LED pods)
    for (let i = -3; i <= 3; i++) {
      const m = Math.abs(i) % 2 === 0 ? mbRed : mbAmber;
      const c = Math.abs(i) % 2 === 0 ? colCrimson : colAmber;
      m.addBox(i * 0.32, 2.48, 1.09, 0.22, 0.11, 0.04, c, { groundY: 2.0, aoStrength: 0.04 });
    }
    // Side & rear upper perimeter emergency scene & strobe pods
    for (const sx of [-1, 1]) {
      for (const sz of [-2.75, -1.15, 0.45]) {
        const m = sz === -1.15 ? mbAmber : mbRed;
        m.addBox(sx * 1.17, 2.42, sz, 0.04, 0.14, 0.28, sz === -1.15 ? colAmber : colCrimson, { groundY: 2.0, aoStrength: 0.04 });
      }
    }
    for (let i = -2; i <= 2; i++) {
      const m = i === 0 ? mbAmber : mbRed;
      m.addBox(i * 0.44, 2.48, -3.095, 0.28, 0.12, 0.04, i === 0 ? colAmber : colCrimson, { groundY: 2.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Amber_Crimson_Strobe_Bar", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Mirrors_Bumpers_And_Headlamps (Chrome bumper, dual-arm mirrors & lights)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Mirrors_Bumpers_And_Headlamps");
    const mbChrome = grp.addPrimitive(matChrome, "front_chrome_bumper");
    const mbDark = grp.addPrimitive(matDark, "tow_mirrors_and_bezels");
    const mbAmber = grp.addPrimitive(matAmberGlow, "headlamps_and_markers");
    const mbRed = grp.addPrimitive(matRedGlow, "rear_tail_brake_lights");

    // Heavy chrome wraparound front bumper + lower black air dam + tow hooks
    mbChrome.addBox(0, 0.56, 3.08, 2.12, 0.24, 0.24, colSilver, { groundY: 0.0, aoStrength: 0.32 });
    mbDark.addBox(0, 0.40, 3.02, 1.98, 0.12, 0.16, colDark, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      // Sculpted quad warm-LED headlamps & amber turn indicators
      mbDark.addBox(sx * 0.84, 0.98, 3.06, 0.34, 0.26, 0.08, colDark, { groundY: 0.5 });
      mbAmber.addBox(sx * 0.84, 1.02, 3.105, 0.26, 0.14, 0.03, colAmber, { groundY: 0.5, aoStrength: 0.04 });
      mbAmber.addBox(sx * 0.84, 0.88, 3.105, 0.26, 0.06, 0.03, colOrange, { groundY: 0.5, aoStrength: 0.04 });
      // Extended heavy-duty ambulance twin-arm wing mirrors + convex spotter lens
      mbDark.addTube([[sx * 1.02, 1.56, 1.66], [sx * 1.24, 1.58, 1.68]], 0.018, 6, colDark, { groundY: 1.0 });
      mbDark.addTube([[sx * 1.02, 1.38, 1.66], [sx * 1.24, 1.40, 1.68]], 0.018, 6, colDark, { groundY: 1.0 });
      mbDark.addBox(sx * 1.25, 1.52, 1.68, 0.08, 0.34, 0.15, colDark, { groundY: 1.0 });
      mbChrome.addBox(sx * 1.25, 1.52, 1.60, 0.06, 0.28, 0.02, colSilver, { groundY: 1.0 });
      // Rear stacked crimson/amber brake & turn taillight clusters
      mbDark.addBox(sx * 0.98, 1.04, -3.095, 0.18, 0.44, 0.05, colDark, { groundY: 0.5 });
      mbRed.addBox(sx * 0.98, 1.14, -3.12, 0.13, 0.16, 0.03, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
      mbAmber.addBox(sx * 0.98, 0.94, -3.12, 0.13, 0.12, 0.03, colAmber, { groundY: 0.5, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Mirrors_Bumpers_And_Headlamps", mesh: grp.index }));
  }

  scene.addNode({
    name: "AmbulanciaSAMU_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V16",
      agency: "SAMU Jalisco",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V16",
    title: "Ambulancia SAMU Jalisco HD",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "V16_ambulancia_samu_jalisco_hd.glb",
    builderScript: "build_V16.mjs",
    lat: 20.6876,
    lon: -103.3435,
    catedralOffsetM: [415.9, 0.0, -1204.6],
    yawDeg: 0.0,
    dimensionsM: { widthX: 2.35, heightY: 2.85, depthZ: 6.4 },
    uiAccentHex: "#FF6B00",
    parts: [
      "AmbulanciaSAMU_Root",
      "Chassis_Frame_And_Wheels",
      "Forward_Van_Cab_And_Hood",
      "Modular_Patient_Care_Box",
      "Exterior_Medical_Cabinets",
      "Rear_Double_Doors_And_Step",
      "Rooftop_HVAC_And_Antennas",
      "Amber_Crimson_Strobe_Bar",
      "Mirrors_Bumpers_And_Headlamps",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V16_ambulancia_samu_jalisco_hd.glb:", JSON.stringify(stats));
}

buildAmbulanciaSAMU();
