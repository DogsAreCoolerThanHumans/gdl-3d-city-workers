#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A02 — Mi Macro Periférico Bi-Articulado 27m
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "A02_mi_macro_periferico_biarticulado_27m.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildMiMacroBiArticulado() {
  const scene = new GltfSceneBuilder("A02_Mi_Macro_Periferico_BiArticulado_27m");

  const matOrange = scene.addMaterial("Pintura_Naranja_MiMacro_Perif", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.28,
  });
  const matIvory = scene.addMaterial("Carroceria_Marfil_BiArtic", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.30,
  });
  const matDark = scene.addMaterial("Fuelle_Y_Chasis_BiArtic", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.70,
  });
  const matAlloy = scene.addMaterial("Rines_Aluminio_BiArtic", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.22,
  });
  const matGlass = scene.addMaterial("Cristal_Panoramico_BiArtic", {
    baseColorFactor: [0.22, 0.20, 0.19, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
  });
  const matAmberGlow = scene.addMaterial("LED_Ruta_Naranja_BiArtic", {
    baseColorFactor: [1, 0.86, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.56, 0.10],
  });
  const matRedGlow = scene.addMaterial("Calaveras_Rojas_BiArtic", {
    baseColorFactor: [0.98, 0.22, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.92, 0.14, 0.08],
  });

  const colOrange = hexToLinear("#FF6B00");
  const colIvory = hexToLinear("#F4EFE8");
  const colDark = hexToLinear("#353331");
  const colCrimson = hexToLinear("#C83226");
  const colGrey = hexToLinear("#5E5A54");
  const colAmber = hexToLinear("#FFB74D");
  const colSilver = hexToLinear("#D0CCC4");

  const childNodes = [];
  const wheelR = 0.50;

  // 27m Bi-Articulated layout along Z (-13.5 .. +13.5 m, +Z front):
  //   Front Lead Coach:   Z = +4.65 .. +13.45 m (len 8.80 m, center +9.05 m) -> Axles at +10.85, +6.15
  //   Joint 1 (Bellows):  Z = +3.35 .. +4.65 m (center +4.00 m)
  //   Center Coach:       Z = -3.65 .. +3.35 m (len 7.00 m, center -0.15 m) -> Axle at -0.65
  //   Joint 2 (Bellows):  Z = -4.95 .. -3.65 m (center -4.30 m)
  //   Rear Trailing Coach:Z = -13.45 .. -4.95 m (len 8.50 m, center -9.20 m) -> Axle at -9.85

  const addCoachSection = (mbIvory, mbOrange, mbDark, zCenter, len, wheelZs) => {
    // Lower skirt hull & upper roof header fascia
    mbIvory.addBox(0, 1.02, zCenter, 2.54, 1.04, len, colIvory, { groundY: 0.0, aoStrength: 0.28 });
    mbIvory.addBox(0, 2.88, zCenter, 2.52, 0.36, len - 0.04, colIvory, { groundY: 2.0 });
    // Signature Mi Macro Periférico Curry-Orange & Crimson BRT livery stripes
    for (const sx of [-1, 1]) {
      mbOrange.addBox(sx * 1.285, 1.18, zCenter, 0.03, 0.38, len - 0.06, colOrange, { groundY: 0.0 });
      mbOrange.addBox(sx * 1.285, 1.44, zCenter, 0.03, 0.12, len - 0.06, colCrimson, { groundY: 0.0 });
      mbOrange.addBox(sx * 1.275, 2.90, zCenter, 0.03, 0.16, len - 0.08, colOrange, { groundY: 2.0 });
      mbDark.addBox(sx * 1.29, 0.56, zCenter, 0.05, 0.10, len - 0.10, colDark, { groundY: 0.0 });
      // Sculpted low-profile BRT wheel-arch fairings
      for (const wz of wheelZs) {
        const pts = [];
        for (let i = 0; i <= 14; i++) {
          const a = (Math.PI * i) / 14;
          pts.push([sx * 1.28, wheelR + 0.58 * Math.sin(a), wz + 0.62 * Math.cos(a)]);
        }
        mbDark.addTube(pts, 0.06, 7, colDark, { groundY: 0.0 });
      }
    }
    // Underbody steel ladder frame rails
    for (const sx of [-0.58, 0.58]) {
      mbDark.addBox(sx, 0.46, zCenter, 0.14, 0.18, len - 0.30, colDark, { groundY: 0.0, aoStrength: 0.42 });
    }
  };

  // -------------------------------------------------------------------------
  // 1. Front_Lead_Coach_And_Nose
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Front_Lead_Coach_And_Nose");
    const mbIvory = grp.addPrimitive(matIvory, "lead_coach_shell");
    const mbOrange = grp.addPrimitive(matOrange, "lead_coach_livery_nose");
    const mbDark = grp.addPrimitive(matDark, "lead_coach_bumper_mirrors");

    addCoachSection(mbIvory, mbOrange, mbDark, 9.05, 8.80, [10.85, 6.15]);
    // Sleek aerodynamic sloped nose cowl & wraparound front bumper (+Z = 13.45 m)
    mbOrange.addBox(0, 1.06, 13.42, 2.44, 0.94, 0.34, colOrange, { groundY: 0.0 });
    mbDark.addBox(0, 0.56, 13.48, 2.54, 0.34, 0.28, colDark, { groundY: 0.0 });
    mbOrange.addBox(0, 2.86, 13.34, 2.40, 0.36, 0.36, colOrange, { groundY: 2.0 });
    // Cantilevered aerodynamic BRT exterior wing mirrors
    for (const sx of [-1, 1]) {
      mbDark.addTube([[sx * 1.25, 2.52, 13.20], [sx * 1.48, 2.56, 13.48], [sx * 1.50, 2.26, 13.56]], 0.025, 7, colDark, { groundY: 1.5 });
      mbDark.addBox(sx * 1.50, 2.22, 13.56, 0.11, 0.44, 0.16, colDark, { groundY: 1.5 });
    }

    childNodes.push(scene.addNode({ name: "Front_Lead_Coach_And_Nose", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Center_Articulated_Coach
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Center_Articulated_Coach");
    const mbIvory = grp.addPrimitive(matIvory, "center_coach_shell");
    const mbOrange = grp.addPrimitive(matOrange, "center_coach_livery");
    const mbDark = grp.addPrimitive(matDark, "center_coach_chassis");

    addCoachSection(mbIvory, mbOrange, mbDark, -0.15, 7.00, [-0.65]);

    childNodes.push(scene.addNode({ name: "Center_Articulated_Coach", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Rear_Trailing_Coach
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rear_Trailing_Coach");
    const mbIvory = grp.addPrimitive(matIvory, "rear_coach_shell");
    const mbOrange = grp.addPrimitive(matOrange, "rear_coach_livery");
    const mbDark = grp.addPrimitive(matDark, "rear_coach_engine_grille");

    addCoachSection(mbIvory, mbOrange, mbDark, -9.20, 8.50, [-9.85]);
    // Rear engine bay bulkhead, louvered radiator vents & rear wraparound bumper (-Z = -13.45 m)
    mbOrange.addBox(0, 1.94, -13.42, 2.48, 2.02, 0.24, colOrange, { groundY: 0.0 });
    mbDark.addBox(0, 0.56, -13.46, 2.54, 0.36, 0.26, colDark, { groundY: 0.0 });
    mbDark.addBox(0, 1.24, -13.54, 1.78, 0.88, 0.08, colDark, { groundY: 0.0 });
    for (let s = 0; s < 7; s++) {
      mbDark.addBox(0, 0.86 + s * 0.12, -13.59, 1.64, 0.045, 0.04, colGrey, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Rear_Trailing_Coach", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Twin_Pleated_Accordion_Joints (2 articulated 11-pleat bellows + turntables!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Pleated_Accordion_Joints");
    const mbDark = grp.addPrimitive(matDark, "twin_accordion_bellows");
    const mbAlloy = grp.addPrimitive(matAlloy, "turntable_articulation_rings");

    for (const jz of [4.00, -4.30]) {
      const pleats = 11;
      for (let i = 0; i < pleats; i++) {
        const pz = jz - 0.62 + (1.24 * i) / (pleats - 1);
        const outer = i % 2 === 0;
        mbDark.addBox(0, 1.78, pz, outer ? 2.50 : 2.30, outer ? 2.52 : 2.36, 0.10, outer ? colDark : colGrey, { groundY: 0.0 });
      }
      // Interior circular steel articulation turntable floor disc & stainless grab pole
      mbAlloy.addCylinder(0, 0.46, jz, 1.15, 1.15, 0.18, 24, colGrey, { groundY: 0.0 });
      mbAlloy.addRing(0, 0.64, jz, 0.96, 1.12, 0.04, 24, colSilver, { groundY: 0.5 });
      mbAlloy.addCylinder(0, 0.66, jz, 0.032, 0.032, 2.20, 8, colSilver, { groundY: 0.6 });
    }

    childNodes.push(scene.addNode({ name: "Twin_Pleated_Accordion_Joints", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Four_Axle_Wheel_Assemblies (4 axles, 14 BRT tires resting at minY = 0.000!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Four_Axle_Wheel_Assemblies");
    const mbTire = grp.addPrimitive(matDark, "biartic_four_axle_tires");
    const mbRim = grp.addPrimitive(matAlloy, "biartic_aluminum_rims");

    const addBrtTire = (wx, wz, sideSign, tireR, showRim) => {
      const segs = 28;
      const cR = wheelR - tireR;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
      }
      mbTire.addTube(pts, tireR, 12, colDark, { groundY: 0.0, aoStrength: 0.36 });
      mbTire.addTube([[wx - tireR * 0.85, wheelR, wz], [wx + tireR * 0.85, wheelR, wz]], 0.28, 20, shadeColor(colDark, 0.90), {
        groundY: 0.0,
      });
      if (showRim) {
        mbRim.addTube([[wx - 0.09, wheelR, wz], [wx + 0.09, wheelR, wz]], 0.25, 20, colSilver, { groundY: 0.0 });
        mbRim.addSphere(wx + sideSign * 0.11, wheelR, wz, 0.06, 0.09, 0.09, 6, 8, colGrey, { groundY: 0.0 });
        for (let k = 0; k < 10; k++) {
          const a = (TAU * k) / 10;
          mbRim.addSphere(wx + sideSign * 0.115, wheelR + 0.16 * Math.sin(a), wz + 0.16 * Math.cos(a), 0.02, 0.02, 0.02, 5, 6, colDark, {
            groundY: 0.0,
          });
        }
      }
    };

    // Axle 1 (Front steer singles: +10.85)
    addBrtTire(-1.08, 10.85, -1, 0.125, true);
    addBrtTire(1.08, 10.85, 1, 0.125, true);
    // Axles 2, 3, 4 (Drive & trailing dual tires: +6.15, -0.65, -9.85 -> 12 tires!)
    for (const az of [6.15, -0.65, -9.85]) {
      addBrtTire(-1.10, az, -1, 0.105, true);
      addBrtTire(-0.82, az, -1, 0.105, false);
      addBrtTire(1.10, az, 1, 0.105, true);
      addBrtTire(0.82, az, 1, 0.105, false);
    }
    // 4 Steel solid axle beams
    for (const az of [10.85, 6.15, -0.65, -9.85]) {
      mbTire.addTube([[-1.08, wheelR, az], [1.08, wheelR, az]], 0.075, 10, colGrey, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Four_Axle_Wheel_Assemblies", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Full_Length_Roof_HVAC_Shroud (Aerodynamic full-length BRT roof pods!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Full_Length_Roof_HVAC_Shroud");
    const mbIvory = grp.addPrimitive(matIvory, "roof_hvac_cowlings");
    const mbOrange = grp.addPrimitive(matOrange, "roof_hvac_accent_crests");
    const mbDark = grp.addPrimitive(matDark, "roof_condenser_fans");

    // Three streamlined rooftop HVAC shrouds across all 3 articulated coaches (Y = 3.06 -> 3.44 m)
    const pods = [
      { z: 9.05, len: 6.2 },
      { z: -0.15, len: 5.2 },
      { z: -9.20, len: 6.0 },
    ];
    for (const pod of pods) {
      mbIvory.addBox(0, 3.22, pod.z, 2.06, 0.30, pod.len, colIvory, { groundY: 3.0 });
      mbOrange.addBox(0, 3.36, pod.z, 1.76, 0.10, pod.len - 0.5, colOrange, { groundY: 3.0 });
      mbOrange.addBox(0, 3.18, pod.z + pod.len * 0.5 + 0.24, 1.88, 0.22, 0.48, colCrimson, { groundY: 3.0 });
      // Twin condenser fan rings & louvered vents on each pod
      for (const fOff of [-pod.len * 0.26, 0.0, pod.len * 0.26]) {
        mbDark.addCylinder(0, 3.40, pod.z + fOff, 0.52, 0.52, 0.04, 18, colDark, { groundY: 3.0 });
        mbIvory.addRing(0, 3.41, pod.z + fOff, 0.32, 0.40, 0.03, 18, colGrey, { groundY: 3.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Full_Length_Roof_HVAC_Shroud", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Elevated_Sliding_Doors_And_Glass (Panoramic windows, dual-side BRT doors & seats)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Elevated_Sliding_Doors_And_Glass");
    const mbGlass = grp.addPrimitive(matGlass, "biartic_panoramic_glazing");
    const mbDark = grp.addPrimitive(matDark, "biartic_door_frames_mullions");
    const mbAlloy = grp.addPrimitive(matAlloy, "interior_handrails_and_seats");

    // Sloped panoramic front windshield & wipers
    mbGlass.addFlatQuad([-1.18, 1.50, 13.48], [1.18, 1.50, 13.48], [1.14, 2.68, 13.28], [-1.14, 2.68, 13.28], colDark, { groundY: 1.0 });
    for (const wx of [-0.54, 0.54]) {
      mbDark.addTube([[wx, 1.54, 13.50], [wx + 0.34, 2.04, 13.42]], 0.018, 5, colDark, { groundY: 1.0 });
    }

    // Continuous flush smoked window bands across all 3 coaches + mullions
    const coachSpans = [[9.05, 8.55], [-0.15, 6.75], [-9.20, 8.25]];
    for (const sx of [-1, 1]) {
      for (const [zc, l] of coachSpans) {
        mbGlass.addBox(sx * 1.24, 2.12, zc, 0.08, 1.16, l, colDark, { groundY: 1.0 });
      }
      for (let z = -13.0; z <= 13.0; z += 1.65) {
        if (Math.abs(z - 4.0) < 0.75 || Math.abs(z + 4.3) < 0.75) continue;
        mbDark.addBox(sx * 1.27, 2.12, z, 0.05, 1.18, 0.09, colDark, { groundY: 1.0 });
      }
    }

    // 4 Wide Elevated BRT Left-Side (+X) Double Sliding Boarding Doors + 3 Right-Side (-X) Service Doors
    for (const dz of [8.65, 1.15, -1.65, -7.45]) {
      mbDark.addBox(1.28, 1.72, dz, 0.06, 2.10, 1.44, colGrey, { groundY: 0.5 });
      mbGlass.addBox(1.30, 1.78, dz - 0.35, 0.03, 1.76, 0.60, colDark, { groundY: 0.5 });
      mbGlass.addBox(1.30, 1.78, dz + 0.35, 0.03, 1.76, 0.60, colDark, { groundY: 0.5 });
      mbAlloy.addCylinder(1.02, 0.72, dz, 0.024, 0.024, 1.98, 8, colSilver, { groundY: 0.5 });
    }
    for (const dz of [12.15, -0.15, -7.45]) {
      mbDark.addBox(-1.28, 1.68, dz, 0.06, 2.04, 1.18, colGrey, { groundY: 0.5 });
    }

    // 20 Interior BRT passenger seat rows + overhead stainless grab rails & vertical passenger stanchions!
    for (let z = -12.0; z <= 11.4; z += 1.22) {
      if (Math.abs(z - 4.0) < 1.0 || Math.abs(z + 4.3) < 1.0) continue;
      for (const sx of [-0.76, 0.76]) {
        mbAlloy.addBox(sx, 1.56, z, 0.66, 0.54, 0.14, shadeColor(colOrange, 0.65), { groundY: 0.5 });
        mbAlloy.addBox(sx, 1.28, z + 0.18, 0.66, 0.10, 0.44, shadeColor(colOrange, 0.58), { groundY: 0.5 });
      }
      // Vertical chrome passenger grab pole & twin hanging hand-strap loops every row!
      for (const px of [-0.42, 0.42]) {
        mbAlloy.addCylinder(px, 0.72, z, 0.022, 0.022, 2.02, 10, colSilver, { groundY: 0.6 });
        mbAlloy.addRing(px * 1.1, 2.18, z, 0.055, 0.075, 0.03, 14, colOrange, { groundY: 2.0 });
      }
    }
    // Dual full-length ceiling handrail tubes running through all 3 articulated coaches
    for (const [zc, l] of coachSpans) {
      for (const px of [-0.46, 0.46]) {
        mbAlloy.addTube([[px, 2.52, zc - l * 0.46], [px, 2.52, zc + l * 0.46]], 0.024, 12, colSilver, { groundY: 2.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Elevated_Sliding_Doors_And_Glass", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_LED_Destination_Board (Front/side LED boards + headlamps + taillights)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_LED_Destination_Board");
    const mbDark = grp.addPrimitive(matDark, "led_board_bezels");
    const mbAmber = grp.addPrimitive(matAmberGlow, "curry_orange_destination_leds");
    const mbRed = grp.addPrimitive(matRedGlow, "rear_led_tail_bars");

    // Main front glowing Curry-Orange LED destination board ("T01 MI MACRO PERIFÉRICO")
    mbDark.addBox(0, 2.84, 13.48, 2.02, 0.28, 0.12, colDark, { groundY: 2.0 });
    mbAmber.addBox(0, 2.84, 13.55, 1.84, 0.17, 0.04, colAmber, { groundY: 2.0, aoStrength: 0.04 });
    // Side station-facing LED route board beside front boarding door
    mbDark.addBox(1.28, 2.60, 10.65, 0.05, 0.22, 1.12, colDark, { groundY: 2.0 });
    mbAmber.addBox(1.31, 2.60, 10.65, 0.02, 0.14, 0.96, colAmber, { groundY: 2.0, aoStrength: 0.04 });

    for (const sx of [-1, 1]) {
      // Modern BRT LED headlamp pods & amber turn signals
      mbAmber.addBox(sx * 0.92, 0.92, 13.58, 0.42, 0.16, 0.05, colAmber, { groundY: 0.5, aoStrength: 0.04 });
      mbAmber.addBox(sx * 1.16, 0.92, 13.56, 0.12, 0.16, 0.05, colOrange, { groundY: 0.5, aoStrength: 0.04 });
      // Stacked rear LED tail/brake light columns
      mbRed.addBox(sx * 1.08, 1.52, -13.56, 0.16, 0.78, 0.05, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
      mbAmber.addBox(sx * 1.08, 1.02, -13.56, 0.16, 0.18, 0.05, colAmber, { groundY: 0.5, aoStrength: 0.04 });
      // Side amber clearance markers running full 27m flank
      for (let z = -12.0; z <= 12.0; z += 4.0) {
        mbAmber.addBox(sx * 1.29, 0.62, z, 0.03, 0.05, 0.14, colAmber, { groundY: 0.5, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Warm_LED_Destination_Board", mesh: grp.index }));
  }

  scene.addNode({
    name: "MiMacroBiArtic_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "A02",
      system: "Mi Macro Periférico Bi-Articulado 27m, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "A02",
    title: "Mi Macro Periférico Bi-Articulado 27m",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "A02_mi_macro_periferico_biarticulado_27m.glb",
    builderScript: "build_A02.mjs",
    lat: 20.7285,
    lon: -103.3852,
    catedralOffsetM: [-3919.5, 0.0, -5732.8],
    yawDeg: 90.0,
    dimensionsM: { widthX: 2.6, heightY: 3.45, depthZ: 27.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "MiMacroBiArtic_Root",
      "Front_Lead_Coach_And_Nose",
      "Center_Articulated_Coach",
      "Rear_Trailing_Coach",
      "Twin_Pleated_Accordion_Joints",
      "Four_Axle_Wheel_Assemblies",
      "Full_Length_Roof_HVAC_Shroud",
      "Elevated_Sliding_Doors_And_Glass",
      "Warm_LED_Destination_Board",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A02_mi_macro_periferico_biarticulado_27m.glb:", JSON.stringify(stats));
}

buildMiMacroBiArticulado();
