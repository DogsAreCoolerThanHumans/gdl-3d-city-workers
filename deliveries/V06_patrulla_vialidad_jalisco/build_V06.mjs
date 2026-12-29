#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V06 — Patrulla Vialidad Jalisco
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Mechanical & civic fidelity (Policía Vial de Jalisco Double-Cab Patrol Pickup):
 *   - Ladder frame undercarriage, differential axles, skid plate, side running boards,
 *     and 4 rugged all-terrain wheels (r = 0.39 m, grounded strictly at Y = 0.000 m)
 *     with tread lugs, 10-spoke alloy rims, brake rotors & wheel arches
 *   - Sculpted double-cab pickup body in crisp white with Jalisco Vialidad amber/gold
 *     high-visibility side & rear chevron livery stripes, wheel-arch flares, and lined bed
 *   - Heavy-duty matte-black tubular steel front push bumper (tumbaburros), recessed
 *     slatted radiator grille, tow hooks, and front skid shield
 *   - Raked panoramic windshield, cabin side/rear tinted glass, A/B/C pillars, and twin
 *     side wing mirrors on arms
 *   - Tubular black bed rollbar/equipment rack with work spotlights + aerodynamic rooftop
 *     emergency amber-and-crimson LED lightbar with mounting feet
 *   - Sculpted warm LED headlights, fog lamps, crimson taillights, rear step bumper,
 *     and twin whip VHF/UHF patrol radio antennas
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V06_patrulla_vialidad_jalisco.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPatrullaVialidad() {
  const scene = new GltfSceneBuilder("V06_Patrulla_Vialidad_Jalisco");

  // PBR Materials
  const matWhiteBody = scene.addMaterial("Carroceria_Blanca_Vialidad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.28,
  });
  const matLivery = scene.addMaterial("Franjas_Ambar_Oro_Jalisco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.32,
  });
  const matDarkTrim = scene.addMaterial("Acero_Y_Llantas_Negro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.68,
  });
  const matAlloy = scene.addMaterial("Rines_Aleacion_Cromo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matGlass = scene.addMaterial("Cristal_Polarizado_Cabina", {
    baseColorFactor: [0.32, 0.30, 0.28, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.10,
  });
  const matAmberGlow = scene.addMaterial("Torreta_Y_Faros_Ambar", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.62, 0.12],
  });
  const matRedGlow = scene.addMaterial("Torreta_Y_Calaveras_Rojo", {
    baseColorFactor: [0.98, 0.22, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.94, 0.16, 0.08],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colWhite = hexToLinear("#F2F0EC");
  const colVialOrange = hexToLinear("#E88424");
  const colDark = hexToLinear("#2E2C2A");
  const colGold = hexToLinear("#D9A436");
  const colSteelGrey = hexToLinear("#585552");
  const colAmber = hexToLinear("#FFB74D");
  const colSilver = hexToLinear("#CFCBC4");
  const colRed = hexToLinear("#D92B1E");

  const childNodes = [];

  // Pickup dimensions: widthX ~2.02 m, heightY ~1.94 m, depthZ ~5.12 m (front faces +Z)
  const zFrontAxle = 1.62;
  const zRearAxle = -1.48;
  const trackHalf = 0.86;
  const wheelR = 0.39;

  // -------------------------------------------------------------------------
  // 1. Chassis_And_Four_Wheels (Frame, axles, running boards, 4 rugged wheels)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Chassis_And_Four_Wheels");
    const mbDark = grp.addPrimitive(matDarkTrim, "chassis_and_tires");
    const mbAlloy = grp.addPrimitive(matAlloy, "alloy_rims_and_rotors");

    // Heavy ladder chassis rails, crossmembers, differential & front skid plate
    for (const sx of [-0.46, 0.46]) {
      mbDark.addBox(sx, 0.44, 0.02, 0.12, 0.14, 4.62, colDark, { groundY: 0.0, aoStrength: 0.42 });
    }
    mbDark.addBox(0, 0.44, 0.0, 1.38, 0.12, 3.85, shadeColor(colDark, 0.90), { groundY: 0.0, aoStrength: 0.44 });
    // Front & rear axle housings + rear differential pumpkin
    mbDark.addTube([[-trackHalf, wheelR, zFrontAxle], [trackHalf, wheelR, zFrontAxle]], 0.055, 8, colSteelGrey, { groundY: 0.0 });
    mbDark.addTube([[-trackHalf, wheelR, zRearAxle], [trackHalf, wheelR, zRearAxle]], 0.062, 8, colSteelGrey, { groundY: 0.0 });
    mbDark.addSphere(0, wheelR, zRearAxle, 0.16, 0.15, 0.16, 6, 8, colDark, { groundY: 0.0 });

    // Side tubular steel step bars (estribos) along both flanks
    for (const sx of [-1, 1]) {
      mbDark.addTube([[sx * 0.98, 0.36, 1.05], [sx * 0.98, 0.36, -0.78]], 0.042, 8, colDark, { groundY: 0.0 });
      mbAlloy.addBox(sx * 0.98, 0.405, 0.14, 0.09, 0.015, 1.65, colSteelGrey, { groundY: 0.0 });
    }

    // Rear heavy step bumper with tow hitch
    mbDark.addBox(0, 0.50, -2.50, 1.94, 0.24, 0.22, colDark, { groundY: 0.0, aoStrength: 0.34 });
    mbAlloy.addBox(0, 0.625, -2.50, 1.56, 0.03, 0.16, colSteelGrey, { groundY: 0.0 });

    // Helper: Rugged patrol pickup wheel with 10-spoke alloy rim & tread blocks (exact minY = 0.000)
    const addPatrolWheel = (wx, wz, sideSign) => {
      const segs = 28;
      const tireTubeR = 0.105;
      const torusR = wheelR - tireTubeR;
      const wyCenter = wheelR; // Exact 0.0000 m ground contact with 12-sided tube profile
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        pts.push([wx, wyCenter + torusR * Math.sin(a), wz + torusR * Math.cos(a)]);
      }
      mbDark.addTube(pts, tireTubeR, 12, colDark, { groundY: 0.0, aoStrength: 0.36 });

      // Inner tire sidewall fill + ventilated brake rotor + alloy rim barrel
      mbDark.addTube([[wx - 0.10, wyCenter, wz], [wx + 0.10, wyCenter, wz]], 0.23, 20, shadeColor(colDark, 0.92), { groundY: 0.0 });
      mbAlloy.addTube([[wx - 0.09, wyCenter, wz], [wx + 0.09, wyCenter, wz]], 0.205, 20, colSilver, { groundY: 0.0, aoStrength: 0.22 });

      // Outer sculpted alloy rim lip ring
      const lipPts = [];
      for (let i = 0; i <= 24; i++) {
        const a = (TAU * i) / 24;
        lipPts.push([wx + sideSign * 0.095, wyCenter + 0.20 * Math.sin(a), wz + 0.20 * Math.cos(a)]);
      }
      mbAlloy.addTube(lipPts, 0.022, 6, colSilver, { groundY: 0.0 });

      // Center hubcap + 5 lug nuts + 10 alloy wheel spokes
      mbAlloy.addSphere(wx + sideSign * 0.10, wyCenter, wz, 0.045, 0.065, 0.065, 6, 8, colSteelGrey, { groundY: 0.0 });
      for (let s = 0; s < 10; s++) {
        const a = (TAU * s) / 10;
        mbAlloy.addTube(
          [
            [wx + sideSign * 0.10, wyCenter, wz],
            [wx + sideSign * 0.09, wyCenter + 0.195 * Math.sin(a), wz + 0.195 * Math.cos(a)],
          ],
          0.017,
          6,
          colSilver,
          { groundY: 0.0, aoStrength: 0.20 }
        );
      }

      // 20 all-terrain shoulder tread lugs around tire crown (keeping minY >= 0.000)
      for (let t = 0; t < 20; t++) {
        const a = (TAU * t) / 20;
        const ly = wyCenter + (wheelR - 0.018) * Math.sin(a);
        const lz = wz + (wheelR - 0.018) * Math.cos(a);
        if (ly < 0.025) continue;
        mbDark.addBox(wx, ly, lz, 0.21, 0.034, 0.046, shadeColor(colDark, 0.88), { groundY: 0.0 });
      }
    };

    // Dual chrome exhaust tailpipes + rear suspension shock absorbers
    for (const sx of [-0.54, 0.54]) {
      mbAlloy.addTube([[sx, 0.44, -1.65], [sx, 0.42, -2.52]], 0.036, 8, colSilver, { groundY: 0.0 });
      mbDark.addTube([[sx * 1.15, 0.42, zRearAxle + 0.14], [sx * 1.02, 0.72, zRearAxle - 0.10]], 0.030, 8, colVialOrange, { groundY: 0.0 });
    }

    addPatrolWheel(-trackHalf, zFrontAxle, -1);
    addPatrolWheel(trackHalf, zFrontAxle, 1);
    addPatrolWheel(-trackHalf, zRearAxle, -1);
    addPatrolWheel(trackHalf, zRearAxle, 1);

    childNodes.push(scene.addNode({ name: "Chassis_And_Four_Wheels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Pickup_Cab_Hood_And_Bed (Double-cab body, sculpted hood, bed & livery)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pickup_Cab_Hood_And_Bed");
    const mbWhite = grp.addPrimitive(matWhiteBody, "pickup_white_bodywork");
    const mbLivery = grp.addPrimitive(matLivery, "jalisco_amber_gold_stripes");
    const mbDark = grp.addPrimitive(matDarkTrim, "bedliner_arches_handles");

    // Sculpted lower body tub (Y = 0.54 -> 1.18 m, split around wheel wells)
    // Front engine hood block (Z = 0.88 -> 2.40 m)
    mbWhite.addBox(0, 0.90, 1.64, 1.88, 0.58, 1.48, colWhite, { groundY: 0.0, aoStrength: 0.24 });
    // Tapered front hood crown bevel
    mbWhite.addFlatQuad([-0.88, 1.19, 2.38], [0.88, 1.19, 2.38], [0.84, 1.28, 0.92], [-0.84, 1.28, 0.92], colWhite, {
      groundY: 0.0,
      aoStrength: 0.18,
    });
    // Sculpted hood power dome rib
    mbWhite.addBox(0, 1.24, 1.64, 0.86, 0.06, 1.28, shadeColor(colWhite, 1.02), { groundY: 0.0, aoStrength: 0.16 });

    // Double-cab lower body (Z = -0.84 -> 0.94 m)
    mbWhite.addBox(0, 0.90, 0.05, 1.92, 0.68, 1.78, colWhite, { groundY: 0.0, aoStrength: 0.24 });
    // Double-cab greenhouse roof & structural pillars (Y = 1.24 -> 1.76 m)
    mbWhite.addBox(0, 1.73, -0.06, 1.56, 0.09, 1.58, colWhite, { groundY: 0.0, aoStrength: 0.18 });
    // Rear cab bulkhead wall
    mbWhite.addBox(0, 1.48, -0.82, 1.72, 0.52, 0.10, colWhite, { groundY: 0.0, aoStrength: 0.24 });

    // Pickup cargo bed outer walls + tailgate (Z = -2.44 -> -0.88 m)
    for (const sx of [-1, 1]) {
      mbWhite.addBox(sx * 0.86, 0.92, -1.66, 0.20, 0.68, 1.56, colWhite, { groundY: 0.0, aoStrength: 0.26 });
      // Dark protective bedrail cap
      mbDark.addBox(sx * 0.86, 1.27, -1.66, 0.21, 0.04, 1.58, colDark, { groundY: 0.0 });
    }
    mbWhite.addBox(0, 0.92, -2.38, 1.88, 0.66, 0.12, colWhite, { groundY: 0.0, aoStrength: 0.28 });
    // Matte-black ribbed pickup bedliner floor + police equipment (toolbox + 3 traffic cones + barricade)
    mbDark.addBox(0, 0.64, -1.64, 1.52, 0.08, 1.48, colDark, { groundY: 0.0, aoStrength: 0.34 });
    for (let r = -4; r <= 4; r++) {
      mbDark.addBox(r * 0.15, 0.69, -1.64, 0.05, 0.03, 1.42, colSteelGrey, { groundY: 0.0 });
    }
    // Diamond-plate equipment toolbox mounted behind cab bulkhead
    mbWhite.addBox(0, 0.96, -1.16, 1.44, 0.52, 0.42, colSilver, { groundY: 0.65, aoStrength: 0.24 });
    // 3 High-visibility Jalisco orange traffic cones stored in rear pickup bed
    for (const [cx, cz] of [[-0.44, -1.78], [0.0, -1.94], [0.44, -1.78]]) {
      mbDark.addBox(cx, 0.72, cz, 0.30, 0.04, 0.30, colDark, { groundY: 0.68 });
      mbLivery.addCylinder(cx, 0.74, cz, 0.11, 0.025, 0.52, 12, colVialOrange, { groundY: 0.68 });
      mbWhite.addCylinder(cx, 0.96, cz, 0.072, 0.052, 0.12, 12, colWhite, { groundY: 0.68 });
    }
    // Interior double-cab seats, dashboard, radio console & steering wheel visible through glass
    mbDark.addBox(0, 1.18, 0.72, 1.48, 0.22, 0.32, colDark, { groundY: 0.6 });
    for (const sx of [-0.40, 0.40]) {
      mbDark.addBox(sx, 1.02, 0.20, 0.48, 0.14, 0.46, colSteelGrey, { groundY: 0.6 });
      mbDark.addBox(sx, 1.32, 0.02, 0.46, 0.54, 0.12, colSteelGrey, { groundY: 0.6 });
      mbDark.addBox(sx, 1.62, 0.02, 0.22, 0.14, 0.10, colDark, { groundY: 0.6 });
    }
    mbDark.addBox(0, 1.02, -0.48, 1.42, 0.14, 0.44, colSteelGrey, { groundY: 0.6 });
    mbDark.addBox(0, 1.32, -0.68, 1.42, 0.52, 0.12, colSteelGrey, { groundY: 0.6 });
    const stPts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (TAU * i) / 14;
      stPts.push([0.40 + 0.16 * Math.cos(a), 1.28 + 0.16 * Math.sin(a), 0.52]);
    }
    mbDark.addTube(stPts, 0.018, 6, colDark, { groundY: 0.8 });

    // Matte-black rugged fender flares arching over all 4 wheel wells
    for (const sx of [-1, 1]) {
      for (const wz of [zFrontAxle, zRearAxle]) {
        const fx = sx * 0.97;
        const fPts = [];
        for (let i = 0; i <= 10; i++) {
          const a = -0.15 + ((Math.PI + 0.30) * i) / 10;
          fPts.push([fx, wheelR + 0.49 * Math.sin(a), wz - 0.49 * Math.cos(a)]);
        }
        mbDark.addTube(fPts, 0.055, 6, colDark, { groundY: 0.0, aoStrength: 0.28 });
      }
      // Door seam handles (4 doors)
      for (const dz of [0.22, -0.52]) {
        mbDark.addBox(sx * 0.97, 1.04, dz, 0.04, 0.05, 0.16, colDark, { groundY: 0.0 });
      }
    }

    // High-visibility Policía Vial Jalisco amber/gold livery stripes along flanks, hood & tailgate
    for (const sx of [-1, 1]) {
      const lx = sx * 0.975;
      // Continuous amber horizontal patrol stripe along doors & bed
      mbLivery.addBox(lx, 0.88, -0.25, 0.02, 0.18, 3.85, colVialOrange, { groundY: 0.0, aoStrength: 0.18 });
      mbLivery.addBox(lx, 0.75, -0.25, 0.02, 0.07, 3.85, colGold, { groundY: 0.0, aoStrength: 0.18 });
      // Diagonal high-visibility gold/amber chevron bars on rear bed flank
      for (let c = 0; c < 4; c++) {
        mbLivery.addBox(lx + sx * 0.005, 0.96, -1.35 - c * 0.26, 0.02, 0.32, 0.11, c % 2 === 0 ? colGold : colVialOrange, {
          groundY: 0.0,
        });
      }
      // Door shield emblem badge
      mbLivery.addBox(lx + sx * 0.008, 0.98, 0.45, 0.02, 0.26, 0.26, colGold, { groundY: 0.0 });
    }
    // Tailgate safety chevron stripes + hood patrol stripe
    for (let c = -3; c <= 3; c++) {
      mbLivery.addBox(c * 0.24, 0.86, -2.45, 0.14, 0.24, 0.02, Math.abs(c) % 2 === 0 ? colVialOrange : colGold, { groundY: 0.0 });
    }
    mbLivery.addBox(0, 1.275, 1.65, 0.36, 0.02, 1.24, colVialOrange, { groundY: 0.0 });

    childNodes.push(scene.addNode({ name: "Pickup_Cab_Hood_And_Bed", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Front_Push_Bumper_And_Grille (Tumbaburros bullbar + slatted grille)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Front_Push_Bumper_And_Grille");
    const mbDark = grp.addPrimitive(matDarkTrim, "push_bumper_and_grille");
    const mbAlloy = grp.addPrimitive(matAlloy, "grille_chrome_bars");

    // Front lower bumper valance & skid plate
    mbDark.addBox(0, 0.56, 2.38, 1.94, 0.28, 0.26, colDark, { groundY: 0.0, aoStrength: 0.34 });
    mbAlloy.addBox(0, 0.38, 2.30, 1.12, 0.12, 0.36, colSteelGrey, { groundY: 0.0 });

    // Recessed pickup radiator grille housing + 4 horizontal chrome grille bars
    mbDark.addBox(0, 0.96, 2.38, 1.26, 0.42, 0.08, shadeColor(colDark, 0.85), { groundY: 0.0 });
    for (let g = 0; g < 4; g++) {
      mbAlloy.addBox(0, 0.82 + g * 0.095, 2.42, 1.18, 0.032, 0.04, colSilver, { groundY: 0.0 });
    }
    // Central grille badge bezel
    mbAlloy.addBox(0, 0.96, 2.44, 0.22, 0.14, 0.04, colGold, { groundY: 0.0 });

    // Heavy-duty tubular steel police push bumper (Tumbaburros) projecting ahead of grille (+Z = 2.58 m)
    for (const sx of [-0.42, 0.42]) {
      // Vertical steel upright push uprights with rubber bumper pads
      mbDark.addBox(sx, 0.84, 2.54, 0.08, 0.68, 0.14, colDark, { groundY: 0.0, aoStrength: 0.28 });
    }
    // Twin horizontal heavy bullbar tubes + wrap-around headlight brush guards
    for (const by of [0.68, 1.06]) {
      mbDark.addTube(
        [[-0.92, by, 2.42], [-0.82, by, 2.56], [0.82, by, 2.56], [0.92, by, 2.42]],
        0.032,
        8,
        colDark,
        { groundY: 0.0 }
      );
    }
    // Vertical outer brush-guard hoops protecting headlights
    for (const sx of [-0.90, 0.90]) {
      mbDark.addTube([[sx, 0.68, 2.44], [sx, 1.06, 2.44]], 0.026, 6, colDark, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Front_Push_Bumper_And_Grille", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Windshield_Cabin_Glass_And_Mirrors (Windshield, side glass, pillars, mirrors)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Windshield_Cabin_Glass_And_Mirrors");
    const mbGlass = grp.addPrimitive(matGlass, "cabin_windshield_and_windows");
    const mbDark = grp.addPrimitive(matDarkTrim, "pillars_wipers_and_mirrors");

    // Raked front windshield quad (Z = 0.96 -> 0.66 m, Y = 1.24 -> 1.72 m)
    mbGlass.addFlatQuad([-0.78, 1.24, 0.96], [0.78, 1.24, 0.96], [0.72, 1.72, 0.66], [-0.72, 1.72, 0.66], colDark, {
      groundY: 0.0,
      aoStrength: 0.14,
    });
    // Rear cab window glass
    mbGlass.addBox(0, 1.49, -0.84, 1.42, 0.40, 0.04, colDark, { groundY: 0.0 });

    // Left & right cabin side tinted window bands + A/B/C pillars
    for (const sx of [-1, 1]) {
      const gx = sx * 0.84;
      // Side greenhouse glass plane (tapered inward toward roof)
      mbGlass.addFlatQuad(
        [sx * 0.90, 1.24, 0.86],
        [sx * 0.90, 1.24, -0.78],
        [sx * 0.76, 1.71, -0.76],
        [sx * 0.76, 1.71, 0.64],
        colDark,
        { groundY: 0.0, aoStrength: 0.14 }
      );
      // Sloped A-pillar, vertical B-pillar, C-pillar
      mbDark.addTube([[sx * 0.90, 1.24, 0.92], [sx * 0.76, 1.72, 0.66]], 0.042, 6, colWhite, { groundY: 0.0 });
      mbDark.addTube([[sx * 0.90, 1.24, 0.04], [sx * 0.77, 1.72, 0.02]], 0.044, 6, colDark, { groundY: 0.0 });
      mbDark.addTube([[sx * 0.90, 1.24, -0.78], [sx * 0.77, 1.72, -0.76]], 0.052, 6, colWhite, { groundY: 0.0 });

      // Side wing mirrors on stalks
      mbDark.addTube([[sx * 0.92, 1.24, 0.76], [sx * 1.06, 1.27, 0.74]], 0.022, 6, colDark, { groundY: 0.0 });
      mbDark.addBox(sx * 1.08, 1.30, 0.72, 0.08, 0.16, 0.12, colDark, { groundY: 0.0 });
    }
    // Windshield wipers
    for (const wx of [-0.32, 0.24]) {
      mbDark.addTube([[wx, 1.25, 0.98], [wx + 0.36, 1.30, 0.94]], 0.012, 4, colDark, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Windshield_Cabin_Glass_And_Mirrors", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Rooftop_Lightbar_And_Rollbar (Patrol LED torreta + bed tubular rollbar)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rooftop_Lightbar_And_Rollbar");
    const mbDark = grp.addPrimitive(matDarkTrim, "rollbar_and_lightbar_chassis");
    const mbAmber = grp.addPrimitive(matAmberGlow, "lightbar_amber_modules");
    const mbRed = grp.addPrimitive(matRedGlow, "lightbar_crimson_modules");

    // Low-profile aerodynamic rooftop emergency lightbar (Torreta Vialidad: amber + crimson, Zero-Blue!)
    const lbY = 1.85;
    const lbZ = 0.14;
    // Mounting feet & dark aluminum center bridge
    for (const sx of [-0.58, 0.58]) {
      mbDark.addBox(sx, 1.79, lbZ, 0.10, 0.07, 0.20, colDark, { groundY: 1.5 });
    }
    mbDark.addBox(0, lbY, lbZ, 1.34, 0.06, 0.28, colDark, { groundY: 1.5 });
    mbDark.addBox(0, lbY + 0.05, lbZ, 0.28, 0.08, 0.26, colSteelGrey, { groundY: 1.5 });
    // Glowing amber & crimson emergency LED pods
    mbAmber.addBox(-0.44, lbY + 0.05, lbZ, 0.44, 0.09, 0.26, colAmber, { groundY: 1.5, aoStrength: 0.05 });
    mbRed.addBox(0.44, lbY + 0.05, lbZ, 0.44, 0.09, 0.26, colRed, { groundY: 1.5, aoStrength: 0.05 });
    // Outer warning endcaps
    mbAmber.addBox(-0.68, lbY + 0.05, lbZ, 0.06, 0.08, 0.22, colAmber, { groundY: 1.5, aoStrength: 0.05 });
    mbRed.addBox(0.68, lbY + 0.05, lbZ, 0.06, 0.08, 0.22, colRed, { groundY: 1.5, aoStrength: 0.05 });

    // Heavy tubular steel pickup bed rollbar & equipment rack (patrol cage + rear diagonal braces)
    mbDark.addTube(
      [[-0.84, 1.26, -0.98], [-0.78, 1.82, -0.98], [0.78, 1.82, -0.98], [0.84, 1.26, -0.98]],
      0.042,
      8,
      colDark,
      { groundY: 1.0 }
    );
    // Rear diagonal support struts & longitudinal bed rack rails
    for (const sx of [-1, 1]) {
      mbDark.addTube([[sx * 0.78, 1.80, -0.98], [sx * 0.84, 1.26, -1.78]], 0.036, 7, colDark, { groundY: 1.0 });
      mbDark.addTube([[sx * 0.84, 1.48, -0.98], [sx * 0.84, 1.48, -2.28]], 0.028, 6, colDark, { groundY: 1.0 });
      mbDark.addTube([[sx * 0.84, 1.26, -2.28], [sx * 0.84, 1.48, -2.28]], 0.028, 6, colDark, { groundY: 1.0 });
    }
    // Protective rear-window steel mesh bars on rollbar
    for (let b = 0; b < 3; b++) {
      mbDark.addTube([[-0.76, 1.40 + b * 0.14, -0.98], [0.76, 1.40 + b * 0.14, -0.98]], 0.014, 5, colSteelGrey, { groundY: 1.0 });
    }
    // Twin rear amber traffic-advisor scene lamps mounted on top of rollbar
    for (const sx of [-0.45, 0.45]) {
      mbDark.addBox(sx, 1.88, -0.98, 0.18, 0.09, 0.10, colDark, { groundY: 1.5 });
      mbAmber.addBox(sx, 1.88, -1.04, 0.14, 0.06, 0.03, colAmber, { groundY: 1.5, aoStrength: 0.05 });
    }

    childNodes.push(scene.addNode({ name: "Rooftop_Lightbar_And_Rollbar", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Headlights_Taillights_And_Antennas (Front/rear lights + VHF whip antennas)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_And_Antennas");
    const mbAmber = grp.addPrimitive(matAmberGlow, "headlights_and_foglamps");
    const mbRed = grp.addPrimitive(matRedGlow, "rear_taillights");
    const mbDark = grp.addPrimitive(matDarkTrim, "whip_antennas_and_bezels");

    for (const sx of [-1, 1]) {
      // Sculpted warm LED headlights & lower fog lamps
      mbDark.addBox(sx * 0.74, 0.98, 2.38, 0.34, 0.22, 0.08, colDark, { groundY: 0.5 });
      mbAmber.addBox(sx * 0.74, 0.98, 2.42, 0.28, 0.16, 0.03, colAmber, { groundY: 0.5, aoStrength: 0.05 });
      mbAmber.addSphere(sx * 0.72, 0.58, 2.50, 0.065, 0.055, 0.03, 6, 8, colAmber, { groundY: 0.0, aoStrength: 0.05 });

      // Vertical rear pickup taillights + amber turn signal segment
      mbDark.addBox(sx * 0.88, 0.98, -2.42, 0.16, 0.42, 0.10, colDark, { groundY: 0.5 });
      mbRed.addBox(sx * 0.88, 1.04, -2.47, 0.12, 0.24, 0.03, colRed, { groundY: 0.5, aoStrength: 0.05 });
      mbAmber.addBox(sx * 0.88, 0.84, -2.47, 0.12, 0.10, 0.03, colAmber, { groundY: 0.5, aoStrength: 0.05 });
    }

    // Twin police VHF/UHF whip radio antennas (cab roof + front fender)
    mbDark.addCylinder(0.45, 1.76, -0.58, 0.025, 0.018, 0.08, 6, colDark, { groundY: 1.5 });
    mbDark.addCylinder(0.45, 1.84, -0.58, 0.009, 0.004, 0.12, 5, colSteelGrey, { groundY: 1.5 });
    mbDark.addCylinder(-0.88, 1.24, 1.18, 0.014, 0.005, 0.68, 5, colSteelGrey, { groundY: 1.0 });

    childNodes.push(scene.addNode({ name: "Headlights_Taillights_And_Antennas", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "PatrullaVial_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V06",
      agency: "Policía Vial de Jalisco",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V06",
    title: "Patrulla Vialidad Jalisco",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "V06_patrulla_vialidad_jalisco.glb",
    builderScript: "build_V06.mjs",
    lat: 20.67540,
    lon: -103.34920,
    catedralOffsetM: [-176.7, 0.0, 146.1],
    yawDeg: 90.0,
    dimensionsM: { widthX: 2.05, heightY: 1.95, depthZ: 5.15 },
    uiAccentHex: "#FF6B00",
    parts: [
      "PatrullaVial_Root",
      "Chassis_And_Four_Wheels",
      "Pickup_Cab_Hood_And_Bed",
      "Front_Push_Bumper_And_Grille",
      "Windshield_Cabin_Glass_And_Mirrors",
      "Rooftop_Lightbar_And_Rollbar",
      "Headlights_Taillights_And_Antennas",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V06_patrulla_vialidad_jalisco.glb:", JSON.stringify(stats));
}

buildPatrullaVialidad();
