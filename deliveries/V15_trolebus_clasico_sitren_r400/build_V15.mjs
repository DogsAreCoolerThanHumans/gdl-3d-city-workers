#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V15 — Trolebús Clásico SITREN Ruta 400
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V15_trolebus_clasico_sitren_r400.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildTrolebusR400() {
  const scene = new GltfSceneBuilder("V15_Trolebus_Clasico_SITREN_R400");

  const matIvory = scene.addMaterial("Carroceria_Marfil_SITREN", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.28,
  });
  const matCrimson = scene.addMaterial("Franja_Carmesi_R400", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.30,
  });
  const matOrange = scene.addMaterial("Franja_Naranja_R400", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.30,
  });
  const matDark = scene.addMaterial("Chasis_Llantas_Trolebus", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.72,
  });
  const matSteel = scene.addMaterial("Acero_Trole_Rines", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matGlass = scene.addMaterial("Cristal_Panoramico_R400", {
    baseColorFactor: [0.22, 0.20, 0.19, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
  });
  const matAmberGlow = scene.addMaterial("Marquesina_Ruta400_Ambar", {
    baseColorFactor: [1, 0.88, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.12],
  });
  const matRedGlow = scene.addMaterial("Calaveras_Trolebus_Rojas", {
    baseColorFactor: [0.98, 0.22, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.94, 0.14, 0.08],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colIvory = hexToLinear("#F4EFE8");
  const colCrimson = hexToLinear("#D94326");
  const colOrange = hexToLinear("#E88D2A");
  const colDark = hexToLinear("#2E2C2A");
  const colGrey = hexToLinear("#686460");
  const colAmber = hexToLinear("#FFB74D");
  const colSilver = hexToLinear("#D2CEC6");

  const childNodes = [];
  const wheelR = 0.49;
  const zFront = 3.55;
  const zRear = -2.85;

  // -------------------------------------------------------------------------
  // 1. LowFloor_Chassis_And_Axles
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("LowFloor_Chassis_And_Axles");
    const mbDark = grp.addPrimitive(matDark, "lowfloor_chassis_rails");
    const mbSteel = grp.addPrimitive(matSteel, "traction_motor_and_air_springs");

    for (const sx of [-0.62, 0.62]) {
      mbDark.addBox(sx, 0.42, 0.0, 0.14, 0.18, 11.4, colDark, { groundY: 0.0, aoStrength: 0.42 });
    }
    for (let i = 0; i < 10; i++) {
      mbDark.addBox(0, 0.42, -5.2 + i * 1.15, 1.38, 0.12, 0.12, colDark, { groundY: 0.0 });
    }
    // Electric traction motor drum + front & rear low-floor drop axles + 4 pneumatic bellows air springs
    mbSteel.addCylinder(0, 0.44, -1.35, 0.28, 0.28, 1.15, 20, colGrey, { groundY: 0.0 });
    mbDark.addTube([[-1.08, wheelR, zFront], [1.08, wheelR, zFront]], 0.068, 12, colGrey, { groundY: 0.0 });
    mbDark.addTube([[-1.10, wheelR, zRear], [1.10, wheelR, zRear]], 0.078, 12, colGrey, { groundY: 0.0 });
    for (const sx of [-0.82, 0.82]) {
      for (const az of [zFront, zRear]) {
        mbDark.addLathe(sx, 0.46, az, [[0.14, 0.0], [0.18, 0.06], [0.13, 0.12], [0.18, 0.18], [0.14, 0.24]], 18, colDark, { groundY: 0.0 });
      }
    }
    // Wraparound heavy-duty front & rear transit bumpers
    mbDark.addBox(0, 0.50, 5.96, 2.54, 0.34, 0.28, colDark, { groundY: 0.0 });
    mbDark.addBox(0, 0.52, -5.96, 2.54, 0.36, 0.28, colDark, { groundY: 0.0 });

    childNodes.push(scene.addNode({ name: "LowFloor_Chassis_And_Axles", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Sculpted_Coach_Body_Shell (Ivory, crimson & curry-orange SITREN livery)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sculpted_Coach_Body_Shell");
    const mbIvory = grp.addPrimitive(matIvory, "coach_ivory_shell");
    const mbRed = grp.addPrimitive(matCrimson, "coach_crimson_livery");
    const mbOrange = grp.addPrimitive(matOrange, "coach_orange_stripes");
    const mbDark = grp.addPrimitive(matDark, "coach_pillars_and_arches");

    // Lower body skirt & upper roof crown (length 11.8 m, width 2.52 m)
    mbIvory.addBox(0, 1.02, 0.0, 2.52, 1.02, 11.76, colIvory, { groundY: 0.0, aoStrength: 0.28 });
    mbIvory.addBox(0, 2.86, -0.04, 2.48, 0.34, 11.55, colIvory, { groundY: 2.0 });
    mbIvory.addBox(0, 3.06, -0.08, 2.24, 0.10, 11.10, shadeColor(colIvory, 0.97), { groundY: 2.5 });
    // Rear electric equipment bulkhead & twin retriever-rope drum housings on rear panel (-Z = -5.90 m)
    mbIvory.addBox(0, 1.92, -5.84, 2.50, 1.98, 0.22, colIvory, { groundY: 0.5 });
    for (const sx of [-0.55, 0.55]) {
      mbDark.addCylinder(sx, 1.48, -5.96, 0.16, 0.16, 0.12, 18, colDark, { groundY: 1.0 });
      mbDark.addTube([[sx, 1.60, -5.96], [sx, 3.08, -5.90]], 0.015, 6, colGrey, { groundY: 1.5 });
    }
    // Iconic SITREN Ruta 400 crimson & curry-orange sweeping transit livery bands
    for (const sx of [-1, 1]) {
      mbRed.addBox(sx * 1.275, 1.04, 0.0, 0.03, 0.38, 11.70, colCrimson, { groundY: 0.0 });
      mbOrange.addBox(sx * 1.275, 1.34, 0.0, 0.03, 0.20, 11.70, colOrange, { groundY: 0.0 });
      mbRed.addBox(sx * 1.26, 2.86, -0.04, 0.03, 0.14, 11.50, colCrimson, { groundY: 2.0 });
      mbDark.addBox(sx * 1.28, 0.62, 0.0, 0.05, 0.10, 11.65, colDark, { groundY: 0.0 });
      for (const wz of [zFront, zRear]) {
        const pts = [];
        for (let i = 0; i <= 16; i++) {
          const a = (Math.PI * i) / 16;
          pts.push([sx * 1.27, wheelR + 0.58 * Math.sin(a), wz + 0.62 * Math.cos(a)]);
        }
        mbDark.addTube(pts, 0.06, 8, colDark, { groundY: 0.0 });
      }
    }
    // Aerodynamic front nose cowl
    mbRed.addBox(0, 1.04, 5.88, 2.42, 0.90, 0.26, colCrimson, { groundY: 0.0 });
    mbOrange.addBox(0, 1.38, 5.88, 2.42, 0.16, 0.28, colOrange, { groundY: 0.0 });
    mbRed.addBox(0, 2.84, 5.72, 2.40, 0.34, 0.32, colCrimson, { groundY: 2.0 });

    childNodes.push(scene.addNode({ name: "Sculpted_Coach_Body_Shell", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Twin_Rooftop_Trolley_Poles (Spring-loaded trolley poles + carbon shoes!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Rooftop_Trolley_Poles");
    const mbSteel = grp.addPrimitive(matSteel, "trolley_poles_and_bases");
    const mbDark = grp.addPrimitive(matDark, "ceramic_insulators_collector_shoes");

    // Heavy insulated rooftop trolley base plinth & dual rotating spring turrets at Z = +0.45 m
    mbDark.addBox(0, 3.16, 0.45, 1.55, 0.14, 1.45, colDark, { groundY: 3.0 });
    for (const sx of [-0.46, 0.46]) {
      // 4 Ribbed porcelain HV insulators under each trolley turret
      for (const dz of [-0.42, 0.42]) {
        mbDark.addLathe(sx, 3.12, 0.45 + dz, [[0.08, 0.0], [0.05, 0.04], [0.09, 0.08], [0.05, 0.12], [0.08, 0.16]], 14, colCrimson, {
          groundY: 3.0,
        });
      }
      // Rotating spring-loaded trolley base cylinder & twin compression tension springs!
      mbSteel.addCylinder(sx, 3.24, 0.45, 0.16, 0.14, 0.18, 16, colSilver, { groundY: 3.0 });
      for (const sp of [-0.14, 0.14]) {
        for (let r = 0; r < 6; r++) {
          mbSteel.addRing(sx + sp, 3.32, 0.45 - 0.12 - r * 0.06, 0.032, 0.048, 0.025, 12, colGrey, { groundY: 3.0 });
        }
      }
      // 5.8 m tapered steel trolleyboom pole sweeping gracefully aft & upward to Y = 3.62 m (within 3.65 m target!)
      mbSteel.addTube([[sx, 3.38, 0.45], [sx, 3.50, -2.45], [sx, 3.60, -5.45]], 0.028, 10, colSilver, { groundY: 3.2 });
      // Swiveling carbon collector harp head shoe + retriever guide rope down to rear drums
      mbDark.addBox(sx, 3.62, -5.48, 0.09, 0.08, 0.24, colDark, { groundY: 3.4 });
      mbSteel.addBox(sx, 3.64, -5.48, 0.14, 0.03, 0.16, colAmber, { groundY: 3.4 });
      mbDark.addTube([[sx, 3.58, -5.45], [sx * 1.15, 3.12, -5.88]], 0.010, 5, colGrey, { groundY: 3.0 });
    }
    // Rear roof fiberglass pole cradle hook rest
    mbDark.addTube([[-0.58, 3.16, -4.85], [-0.58, 3.48, -4.85], [0.58, 3.48, -4.85], [0.58, 3.16, -4.85]], 0.026, 8, colDark, {
      groundY: 3.0,
    });

    childNodes.push(scene.addNode({ name: "Twin_Rooftop_Trolley_Poles", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Roof_Inverter_And_HVAC_Pods (Traction IGBT inverter box + HVAC shroud)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Roof_Inverter_And_HVAC_Pods");
    const mbIvory = grp.addPrimitive(matIvory, "roof_hvac_inverter_fairings");
    const mbDark = grp.addPrimitive(matDark, "condenser_fans_and_resistors");
    const mbOrange = grp.addPrimitive(matOrange, "inverter_hv_warning_trim");

    // Forward rooftop electric traction inverter & braking-resistor grid pod (Z = +3.25 m)
    mbIvory.addBox(0, 3.26, 3.25, 1.92, 0.30, 3.20, colIvory, { groundY: 3.0 });
    mbOrange.addBox(0, 3.42, 3.25, 1.64, 0.06, 2.75, colOrange, { groundY: 3.0 });
    for (let g = 0; g < 10; g++) {
      mbDark.addBox(0, 3.45, 2.05 + g * 0.26, 1.38, 0.04, 0.10, colDark, { groundY: 3.0 });
    }
    // Rear streamlined rooftop passenger HVAC condenser pod (Z = -2.65 m) with twin fans
    mbIvory.addBox(0, 3.24, -2.65, 1.96, 0.28, 3.60, colIvory, { groundY: 3.0 });
    for (const fz of [-3.45, -1.85]) {
      mbDark.addCylinder(0, 3.38, fz, 0.56, 0.56, 0.04, 22, colDark, { groundY: 3.0 });
      mbIvory.addRing(0, 3.40, fz, 0.34, 0.44, 0.03, 22, colGrey, { groundY: 3.0 });
    }

    childNodes.push(scene.addNode({ name: "Roof_Inverter_And_HVAC_Pods", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Panoramic_Windows_And_Doors (Flush panoramic glazing + twin folding doors)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Panoramic_Windows_And_Doors");
    const mbGlass = grp.addPrimitive(matGlass, "trolebus_panoramic_glazing");
    const mbDark = grp.addPrimitive(matDark, "window_mullions_and_door_frames");
    const mbSteel = grp.addPrimitive(matSteel, "boarding_handrails");

    // Sloped split panoramic front windshield + wipers
    mbGlass.addFlatQuad([-1.18, 1.50, 5.92], [1.18, 1.50, 5.92], [1.14, 2.66, 5.70], [-1.14, 2.66, 5.70], colDark, { groundY: 1.0 });
    for (const wx of [-0.52, 0.52]) {
      mbDark.addTube([[wx, 1.54, 5.94], [wx + 0.32, 2.02, 5.86]], 0.018, 6, colDark, { groundY: 1.0 });
    }
    // Side panoramic window bands & structural window pillar mullions
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.22, 2.10, -0.05, 0.08, 1.12, 11.15, colDark, { groundY: 1.0 });
      for (let z = -5.4; z <= 5.4; z += 1.55) {
        mbDark.addBox(sx * 1.26, 2.10, z, 0.05, 1.14, 0.10, colDark, { groundY: 1.0 });
      }
      mbDark.addBox(sx * 1.26, 2.34, -0.05, 0.04, 0.045, 11.20, colDark, { groundY: 2.0 });
    }
    // Curbside (-X) twin bi-fold pneumatic boarding & exit doors with glazed panels & chrome stanchions
    for (const dz of [4.65, -0.45]) {
      mbDark.addBox(-1.26, 1.66, dz, 0.06, 2.06, 1.26, colGrey, { groundY: 0.5 });
      mbGlass.addBox(-1.28, 1.78, dz - 0.30, 0.03, 1.64, 0.50, colDark, { groundY: 0.5 });
      mbGlass.addBox(-1.28, 1.78, dz + 0.30, 0.03, 1.64, 0.50, colDark, { groundY: 0.5 });
      mbSteel.addCylinder(-0.98, 0.55, dz, 0.024, 0.024, 2.05, 8, colSilver, { groundY: 0.5 });
    }

    childNodes.push(scene.addNode({ name: "Panoramic_Windows_And_Doors", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Interior_Passenger_Seats (Full transit seating cabin + handrails!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Interior_Passenger_Seats");
    const mbOrange = grp.addPrimitive(matOrange, "passenger_seat_shells");
    const mbSteel = grp.addPrimitive(matSteel, "interior_grab_poles_rails");

    // 10 Rows of dual transit passenger seats + vertical stanchions + ceiling grab bars & hand-straps + driver cockpit!
    for (let r = 0; r < 10; r++) {
      const rz = -4.95 + r * 0.96;
      for (const sx of [-0.76, 0.76]) {
        mbOrange.addBox(sx, 1.16, rz, 0.72, 0.10, 0.44, colOrange, { groundY: 0.6 });
        mbOrange.addBox(sx, 1.52, rz - 0.18, 0.72, 0.62, 0.12, colCrimson, { groundY: 0.6 });
        mbSteel.addCylinder(sx - 0.25, 0.56, rz, 0.022, 0.022, 0.58, 10, colSilver, { groundY: 0.5 });
        mbSteel.addCylinder(sx + 0.25, 0.56, rz, 0.022, 0.022, 0.58, 10, colSilver, { groundY: 0.5 });
      }
      for (const px of [-0.42, 0.42]) {
        mbSteel.addCylinder(px, 0.58, rz, 0.020, 0.020, 2.05, 12, colSilver, { groundY: 0.5 });
        mbOrange.addRing(px * 1.15, 2.16, rz, 0.05, 0.07, 0.028, 16, colAmber, { groundY: 2.0 });
        mbOrange.addRing(px * 1.15, 2.16, rz + 0.48, 0.05, 0.07, 0.028, 16, colAmber, { groundY: 2.0 });
      }
    }
    for (const px of [-0.44, 0.44]) {
      mbSteel.addTube([[px, 2.48, -5.2], [px, 2.48, 4.4]], 0.022, 12, colSilver, { groundY: 2.0 });
    }
    // Driver cockpit console, farebox & steering wheel
    mbSteel.addBox(0.55, 1.32, 5.25, 1.05, 0.55, 0.55, colDark, { groundY: 0.8 });
    const stPts = [];
    for (let i = 0; i <= 20; i++) {
      const a = (TAU * i) / 20;
      stPts.push([0.62 + 0.22 * Math.cos(a), 1.62 + 0.22 * Math.sin(a), 4.98]);
    }
    mbSteel.addTube(stPts, 0.022, 8, colDark, { groundY: 1.0 });

    childNodes.push(scene.addNode({ name: "Interior_Passenger_Seats", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Wheel_Assemblies_And_Mirrors (6 transit wheels resting at Y = 0.000 + mirrors)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wheel_Assemblies_And_Mirrors");
    const mbTire = grp.addPrimitive(matDark, "trolebus_rubber_tires");
    const mbRim = grp.addPrimitive(matSteel, "trolebus_rims_and_mirrors");

    const addBusWheel = (wx, wz, sideSign, tireR, showRim) => {
      const segs = 32;
      const cR = wheelR - tireR;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
      }
      mbTire.addTube(pts, tireR, 14, colDark, { groundY: 0.0, aoStrength: 0.36 });
      mbTire.addTube([[wx - tireR * 0.85, wheelR, wz], [wx + tireR * 0.85, wheelR, wz]], 0.27, 22, shadeColor(colDark, 0.90), {
        groundY: 0.0,
      });
      if (showRim) {
        mbRim.addTube([[wx - 0.09, wheelR, wz], [wx + 0.09, wheelR, wz]], 0.24, 22, colSilver, { groundY: 0.0 });
        mbRim.addSphere(wx + sideSign * 0.11, wheelR, wz, 0.06, 0.09, 0.09, 7, 10, colGrey, { groundY: 0.0 });
        for (let k = 0; k < 10; k++) {
          const a = (TAU * k) / 10;
          mbRim.addSphere(wx + sideSign * 0.12, wheelR + 0.16 * Math.sin(a), wz + 0.16 * Math.cos(a), 0.020, 0.020, 0.020, 5, 6, colDark, {
            groundY: 0.0,
          });
        }
      }
    };

    addBusWheel(-1.08, zFront, -1, 0.125, true);
    addBusWheel(1.08, zFront, 1, 0.125, true);
    addBusWheel(-1.10, zRear, -1, 0.105, true);
    addBusWheel(-0.82, zRear, -1, 0.105, false);
    addBusWheel(1.10, zRear, 1, 0.105, true);
    addBusWheel(0.82, zRear, 1, 0.105, false);

    // Sweeping exterior transit wing mirror arms & housings
    for (const sx of [-1, 1]) {
      mbTire.addTube([[sx * 1.24, 2.48, 5.65], [sx * 1.48, 2.52, 5.95], [sx * 1.48, 2.20, 6.02]], 0.024, 8, colDark, { groundY: 2.0 });
      mbTire.addBox(sx * 1.48, 2.18, 6.02, 0.10, 0.44, 0.16, colDark, { groundY: 2.0 });
      mbRim.addBox(sx * 1.48, 2.18, 5.93, 0.08, 0.36, 0.03, colSilver, { groundY: 2.0 });
    }

    childNodes.push(scene.addNode({ name: "Wheel_Assemblies_And_Mirrors", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Amber_Route_Display_And_Lights ("SITREN L3 / RUTA 400" LED marquee)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Amber_Route_Display_And_Lights");
    const mbDark = grp.addPrimitive(matDark, "route_display_bezels");
    const mbAmber = grp.addPrimitive(matAmberGlow, "route_400_amber_leds");
    const mbRed = grp.addPrimitive(matRedGlow, "rear_tail_brake_lights");

    mbDark.addBox(0, 2.82, 5.84, 1.96, 0.28, 0.12, colDark, { groundY: 2.5 });
    mbAmber.addBox(0, 2.82, 5.91, 1.78, 0.17, 0.04, colAmber, { groundY: 2.5, aoStrength: 0.04 });
    for (const sx of [-1, 1]) {
      mbAmber.addBox(sx * 0.90, 0.90, 6.02, 0.38, 0.16, 0.05, colAmber, { groundY: 0.5, aoStrength: 0.04 });
      mbAmber.addBox(sx * 1.12, 0.90, 6.01, 0.12, 0.16, 0.05, colOrange, { groundY: 0.5, aoStrength: 0.04 });
      mbRed.addBox(sx * 1.06, 1.38, -5.96, 0.18, 0.56, 0.05, colCrimson, { groundY: 0.8, aoStrength: 0.04 });
      mbAmber.addBox(sx * 1.06, 0.98, -5.96, 0.18, 0.16, 0.05, colAmber, { groundY: 0.8, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Amber_Route_Display_And_Lights", mesh: grp.index }));
  }

  scene.addNode({
    name: "TrolebusR400_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V15",
      route: "SITREN Línea 3 / Ruta 400 Trolebús Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V15",
    title: "Trolebús Clásico SITREN Ruta 400",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "V15_trolebus_clasico_sitren_r400.glb",
    builderScript: "build_V15.mjs",
    lat: 20.67452,
    lon: -103.3768,
    catedralOffsetM: [-3046.2, 0.0, 243.6],
    yawDeg: 90.0,
    dimensionsM: { widthX: 2.6, heightY: 3.65, depthZ: 12.2 },
    uiAccentHex: "#FF6B00",
    parts: [
      "TrolebusR400_Root",
      "LowFloor_Chassis_And_Axles",
      "Sculpted_Coach_Body_Shell",
      "Twin_Rooftop_Trolley_Poles",
      "Roof_Inverter_And_HVAC_Pods",
      "Panoramic_Windows_And_Doors",
      "Interior_Passenger_Seats",
      "Wheel_Assemblies_And_Mirrors",
      "Amber_Route_Display_And_Lights",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V15_trolebus_clasico_sitren_r400.glb:", JSON.stringify(stats));
}

buildTrolebusR400();
