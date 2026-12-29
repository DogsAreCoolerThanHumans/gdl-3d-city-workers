#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V21 — Food-Truck Birria y Tortas Ahogadas Deluxe
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V21_food_truck_birria_tortas_deluxe.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildFoodTruckBirria() {
  const scene = new GltfSceneBuilder("V21_Food_Truck_Birria_Tortas_Deluxe");

  const matRedPaint = scene.addMaterial("Carroceria_Terracota_FoodTruck", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.30,
  });
  const matIvory = scene.addMaterial("Carroceria_Marfil_FoodTruck", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.34,
    doubleSided: true,
  });
  const matStainless = scene.addMaterial("Cocina_Acero_Inoxidable", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matDark = scene.addMaterial("Chasis_Llantas_FoodTruck", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.72,
  });
  const matClayFood = scene.addMaterial("Barro_Birotes_Salsas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.68,
  });
  const matGlass = scene.addMaterial("Cristal_StepVan", {
    baseColorFactor: [0.24, 0.22, 0.20, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.10,
  });
  const matGlow = scene.addMaterial("Letrero_Y_Focos_Ambar", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.60, 0.14],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colRed = hexToLinear("#D9381E");
  const colIvory = hexToLinear("#F4EAD8");
  const colBiroteGold = hexToLinear("#E8A22B");
  const colDark = hexToLinear("#2E2C2A");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colSilver = hexToLinear("#D4CFC7");
  const colClay = hexToLinear("#A64B2A");

  const childNodes = [];
  const wheelR = 0.41;
  const zFront = 2.08;
  const zRear = -1.78;

  // -------------------------------------------------------------------------
  // 1. StepVan_Chassis_And_Wheels (Heavy step-van chassis + 6 dually wheels, minY=0)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("StepVan_Chassis_And_Wheels");
    const mbDark = grp.addPrimitive(matDark, "stepvan_chassis_and_tires");
    const mbSteel = grp.addPrimitive(matStainless, "stepvan_hubcaps_exhaust_bumpers");

    for (const sx of [-0.52, 0.52]) {
      mbDark.addBox(sx, 0.44, 0.0, 0.13, 0.16, 6.25, colDark, { groundY: 0.0, aoStrength: 0.42 });
    }
    for (let i = 0; i < 8; i++) {
      mbDark.addBox(0, 0.44, -2.8 + i * 0.80, 1.15, 0.10, 0.12, colDark, { groundY: 0.0 });
    }
    mbDark.addTube([[-0.98, wheelR, zFront], [0.98, wheelR, zFront]], 0.055, 10, colDark, { groundY: 0.0 });
    mbDark.addTube([[-1.00, wheelR, zRear], [1.00, wheelR, zRear]], 0.065, 10, colDark, { groundY: 0.0 });
    // Front & rear vintage chrome bumpers + dual propane LP tanks under rear deck!
    mbSteel.addBox(0, 0.50, 3.38, 2.24, 0.24, 0.22, colSilver, { groundY: 0.0 });
    mbSteel.addBox(0, 0.50, -3.38, 2.24, 0.24, 0.22, colSilver, { groundY: 0.0 });
    for (const tx of [-0.45, 0.45]) {
      mbSteel.addCylinder(tx, 0.34, -2.75, 0.16, 0.16, 0.58, 16, colSilver, { groundY: 0.0 });
    }

    const addVanWheel = (wx, wz, sideSign, tireR, showHub) => {
      const segs = 36;
      const cR = wheelR - tireR;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
      }
      mbDark.addTube(pts, tireR, 16, colDark, { groundY: 0.0, aoStrength: 0.36 });
      mbDark.addTube([[wx - tireR * 0.85, wheelR, wz], [wx + tireR * 0.85, wheelR, wz]], 0.24, 24, shadeColor(colDark, 0.90), {
        groundY: 0.0,
      });
      // Tread shoulder blocks (skipping ground contact patch)
      for (let t = 0; t < 24; t++) {
        const a = (TAU * t) / 24;
        const ly = wheelR + (wheelR - 0.02) * Math.sin(a);
        if (ly < 0.035) continue;
        mbDark.addBox(wx, ly, wz + (wheelR - 0.02) * Math.cos(a), tireR * 1.8, 0.03, 0.042, shadeColor(colDark, 0.85), { groundY: 0.0 });
      }
      if (showHub) {
        mbSteel.addTube([[wx - 0.08, wheelR, wz], [wx + 0.08, wheelR, wz]], 0.21, 24, colIvory, { groundY: 0.0 });
        mbSteel.addSphere(wx + sideSign * 0.09, wheelR, wz, 0.055, 0.12, 0.12, 10, 16, colSilver, { groundY: 0.0 });
        const wwPts = [];
        for (let i = 0; i <= 28; i++) {
          const a = (TAU * i) / 28;
          wwPts.push([wx + sideSign * (tireR * 0.86), wheelR + 0.26 * Math.sin(a), wz + 0.26 * Math.cos(a)]);
        }
        mbSteel.addTube(wwPts, 0.018, 8, colIvory, { groundY: 0.0 });
        for (let k = 0; k < 8; k++) {
          const a = (TAU * k) / 8;
          mbSteel.addSphere(wx + sideSign * 0.105, wheelR + 0.14 * Math.sin(a), wz + 0.14 * Math.cos(a), 0.016, 0.016, 0.016, 6, 8, colDark, {
            groundY: 0.0,
          });
        }
      }
    };

    addVanWheel(-0.98, zFront, -1, 0.105, true);
    addVanWheel(0.98, zFront, 1, 0.105, true);
    addVanWheel(-1.02, zRear, -1, 0.092, true);
    addVanWheel(-0.80, zRear, -1, 0.092, false);
    addVanWheel(1.02, zRear, 1, 0.092, true);
    addVanWheel(0.80, zRear, 1, 0.092, false);

    childNodes.push(scene.addNode({ name: "StepVan_Chassis_And_Wheels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Striped_Van_Body_And_Cab (Vintage rounded aluminum step-van with open serving bay!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Striped_Van_Body_And_Cab");
    const mbRed = grp.addPrimitive(matRedPaint, "stepvan_red_lower_stripes");
    const mbIvory = grp.addPrimitive(matIvory, "stepvan_ivory_upper_body");
    const mbGlass = grp.addPrimitive(matGlass, "stepvan_windshield_doors");
    const mbSteel = grp.addPrimitive(matStainless, "vintage_grille_and_mirrors");

    // Step-van floor, roof crown, left wall (-X), back wall (-Z), & forward cab (+Z) — leaving +X serving window OPEN!
    mbIvory.addBox(0, 0.56, 0.0, 2.22, 0.12, 6.55, colDark, { groundY: 0.0 });
    mbIvory.addBox(0, 2.66, -0.10, 2.24, 0.18, 6.45, colIvory, { groundY: 2.0 });
    // Left solid side wall (-X = -1.08 m) & rear wall (-Z = -3.25 m)
    mbRed.addBox(-1.08, 1.08, -0.15, 0.10, 1.02, 6.30, colRed, { groundY: 0.5 });
    mbIvory.addBox(-1.08, 2.08, -0.15, 0.10, 1.02, 6.30, colIvory, { groundY: 1.5 });
    mbRed.addBox(0, 1.08, -3.25, 2.24, 1.02, 0.12, colRed, { groundY: 0.5 });
    mbIvory.addBox(0, 2.08, -3.25, 2.24, 1.02, 0.12, colIvory, { groundY: 1.5 });

    // Right customer-facing side wall (+X = +1.08 m) with HUGE open serving window (Z = -2.25 .. +1.25 m, Y = 1.25..2.35 m)!
    mbRed.addBox(1.08, 0.90, -0.15, 0.10, 0.72, 6.30, colRed, { groundY: 0.5 });
    mbIvory.addBox(1.08, 2.48, -0.15, 0.10, 0.28, 6.30, colIvory, { groundY: 2.0 });
    mbIvory.addBox(1.08, 1.82, -2.76, 0.10, 1.16, 1.04, colIvory, { groundY: 1.0 });
    mbIvory.addBox(1.08, 1.82, 2.15, 0.10, 1.16, 1.72, colIvory, { groundY: 1.0 });

    // Vintage bold festive diagonal/horizontal terracotta-and-gold stripes wrapping flanks
    for (let s = 0; s < 14; s++) {
      const sz = -2.95 + s * 0.44;
      mbRed.addBox(-1.14, 1.58, sz, 0.025, 0.20, 0.22, s % 2 === 0 ? colBiroteGold : colJade, { groundY: 1.0 });
      mbRed.addBox(1.14, 1.16, sz, 0.025, 0.16, 0.22, s % 2 === 0 ? colBiroteGold : colJade, { groundY: 1.0 });
    }

    // Forward rounded vintage step-van nose, chrome louvered grille, split windshield & side mirrors (+Z = 3.28 m)
    mbRed.addBox(0, 1.06, 3.24, 2.22, 0.96, 0.16, colRed, { groundY: 0.5 });
    mbIvory.addBox(0, 2.48, 3.16, 2.18, 0.34, 0.26, colIvory, { groundY: 2.0 });
    for (let g = 0; g < 7; g++) {
      mbSteel.addBox(0, 0.80 + g * 0.085, 3.34, 1.38, 0.032, 0.04, colSilver, { groundY: 0.5 });
    }
    for (const sx of [-0.52, 0.52]) {
      mbGlass.addBox(sx, 1.94, 3.24, 0.96, 0.78, 0.06, colDark, { groundY: 1.5 });
    }
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.12, 1.92, 2.38, 0.04, 0.72, 0.96, colDark, { groundY: 1.5 });
      mbSteel.addTube([[sx * 1.12, 2.22, 2.95], [sx * 1.32, 2.24, 3.06], [sx * 1.32, 1.78, 3.06], [sx * 1.12, 1.78, 2.95]], 0.016, 7, colSilver, {
        groundY: 1.5,
      });
      mbSteel.addBox(sx * 1.32, 2.00, 3.06, 0.08, 0.36, 0.14, colSilver, { groundY: 1.5 });
    }

    childNodes.push(scene.addNode({ name: "Striped_Van_Body_And_Cab", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Hydraulic_Serving_Awning (Upward-hinged serving hatch + hydraulic struts!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Hydraulic_Serving_Awning");
    const mbIvory = grp.addPrimitive(matIvory, "serving_awning_hatch");
    const mbRed = grp.addPrimitive(matRedPaint, "awning_striped_valance");
    const mbSteel = grp.addPrimitive(matStainless, "hydraulic_gas_struts");
    const mbGlow = grp.addPrimitive(matGlow, "awning_under_strip_lights");

    // Upward-hinged aluminum serving window canopy projecting over customer side (+X = 1.12 -> 2.15 m)
    const z0 = -2.25, z1 = 1.25;
    mbIvory.addFlatQuad([1.12, 2.36, z0], [1.12, 2.36, z1], [2.14, 2.52, z1], [2.14, 2.52, z0], colIvory, { groundY: 2.0 });
    mbIvory.addFlatQuad([2.14, 2.48, z0], [2.14, 2.48, z1], [1.12, 2.32, z1], [1.12, 2.32, z0], colSilver, { groundY: 2.0 });
    // Striped terracotta & cream scalloped awning valance hanging from raised hatch edge
    const stripes = 14;
    for (let s = 0; s < stripes; s++) {
      const za = z0 + ((z1 - z0) * s) / stripes;
      const zb = z0 + ((z1 - z0) * (s + 1)) / stripes;
      mbRed.addBox(2.14, 2.36, (za + zb) * 0.5, 0.03, 0.28, (zb - za) * 0.94, s % 2 === 0 ? colRed : colIvory, { groundY: 2.0 });
    }
    // Twin chrome hydraulic gas-lift strut cylinders holding the serving hatch aloft
    for (const sz of [z0 + 0.14, z1 - 0.14]) {
      mbSteel.addTube([[1.12, 1.56, sz], [1.88, 2.44, sz]], 0.020, 8, colSilver, { groundY: 1.5 });
    }
    // 5 Warm incandescent festoon bulbs strung beneath the raised serving awning
    for (let b = 0; b < 5; b++) {
      mbGlow.addSphere(1.82, 2.36, -1.85 + b * 0.68, 0.045, 0.06, 0.045, 7, 10, colAmber, { groundY: 2.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Hydraulic_Serving_Awning", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. FoldDown_Counter_And_Stools (Stainless serving bar + 4 diner stools!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("FoldDown_Counter_And_Stools");
    const mbSteel = grp.addPrimitive(matStainless, "folddown_serving_bar");
    const mbRed = grp.addPrimitive(matRedPaint, "bar_stools_and_condiments");
    const mbDark = grp.addPrimitive(matDark, "stool_frames");

    // Stainless fold-down customer serving counter bar along +X = +1.36 m, Y = 1.18 m
    mbSteel.addBox(1.36, 1.18, -0.50, 0.44, 0.045, 3.48, colSilver, { groundY: 1.0 });
    for (const bz of [-2.05, -0.50, 1.05]) {
      mbSteel.addTube([[1.12, 0.82, bz], [1.54, 1.16, bz]], 0.018, 6, colSilver, { groundY: 0.5 });
    }
    // Napkin dispenser, salsa squeeze bottles & plated tortas ahogadas on serving bar!
    mbSteel.addBox(1.36, 1.28, 0.65, 0.12, 0.16, 0.10, colSilver, { groundY: 1.18 });
    mbRed.addCylinder(1.38, 1.20, 0.25, 0.030, 0.026, 0.18, 12, colRed, { groundY: 1.18 });
    mbRed.addCylinder(1.38, 1.20, 0.12, 0.030, 0.026, 0.18, 12, colJade, { groundY: 1.18 });

    // 4 Vintage chrome & red-vinyl diner bar stools parked neatly alongside the counter (minY = 0.000 m!)
    for (let s = 0; s < 4; s++) {
      const sz = -1.85 + s * 0.88;
      const sx = 1.88;
      mbRed.addCylinder(sx, 0.72, sz, 0.18, 0.18, 0.08, 16, s % 2 === 0 ? colRed : colBiroteGold, { groundY: 0.0 });
      mbDark.addRing(sx, 0.26, sz, 0.14, 0.17, 0.025, 16, colSilver, { groundY: 0.0 });
      for (let l = 0; l < 4; l++) {
        const a = (TAU * l) / 4 + Math.PI / 4;
        mbDark.addTube([[sx + 0.18 * Math.cos(a), 0.014, sz + 0.18 * Math.sin(a)], [sx + 0.13 * Math.cos(a), 0.72, sz + 0.13 * Math.sin(a)]], 0.014, 6, colDark, {
          groundY: 0.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "FoldDown_Counter_And_Stools", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Interior_Stainless_Kitchen (Visible stainless griddle, birria cauldron & racks!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Interior_Stainless_Kitchen");
    const mbSteel = grp.addPrimitive(matStainless, "interior_stainless_counters_griddle");
    const mbDark = grp.addPrimitive(matDark, "plancha_griddle_and_burners");

    // Full commercial stainless prep counter & back cooking line inside the food truck!
    mbSteel.addBox(-0.56, 1.02, -0.65, 0.82, 0.84, 4.45, colSilver, { groundY: 0.6 });
    mbSteel.addBox(0.72, 0.94, -0.50, 0.56, 0.68, 3.45, colSilver, { groundY: 0.6 });
    // Flat-top griddle plancha + huge steaming birria stockpot cauldron on back line
    mbDark.addBox(-0.52, 1.48, -0.35, 0.64, 0.08, 1.45, colDark, { groundY: 1.4 });
    mbSteel.addLathe(-0.54, 1.44, -1.65, [[0.26, 0.0], [0.28, 0.04], [0.28, 0.44], [0.30, 0.46], [0.25, 0.46], [0.25, 0.36], [0.0, 0.36]], 20, colSilver, {
      groundY: 1.4,
    });
    // Overhead stainless dishware & birote storage shelving along rear wall
    for (const sy of [1.96, 2.28]) {
      mbSteel.addBox(-0.72, sy, -0.65, 0.42, 0.035, 3.85, colSilver, { groundY: 1.8 });
    }
    // Driver steering wheel & captain seat visible inside forward cab
    mbDark.addBox(-0.48, 1.24, 2.15, 0.48, 0.58, 0.46, colDark, { groundY: 0.6 });
    const stPts = [];
    for (let i = 0; i <= 16; i++) {
      const a = (TAU * i) / 16;
      stPts.push([-0.48 + 0.18 * Math.cos(a), 1.46 + 0.18 * Math.sin(a), 2.75]);
    }
    mbDark.addTube(stPts, 0.018, 6, colDark, { groundY: 1.0 });

    childNodes.push(scene.addNode({ name: "Interior_Stainless_Kitchen", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Salsa_Cazuelas_And_Hood_Vent (Clay cazuelas, birotes & stainless exhaust hood!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Salsa_Cazuelas_And_Hood_Vent");
    const mbClay = grp.addPrimitive(matClayFood, "salsa_cazuelas_and_birotes");
    const mbSteel = grp.addPrimitive(matStainless, "rooftop_exhaust_hood_vent");

    // 8 Glazed Mexican clay salsa & birria garnish cazuelas + 12 stacked clay consomé bowls + 10 birotes + 18 limes!
    const cazCols = [colRed, colJade, colBiroteGold, colIvory, colClay];
    for (let c = 0; c < 8; c++) {
      const cz = -2.05 + c * 0.42;
      mbClay.addLathe(0.72, 1.28, cz, [[0.09, 0.0], [0.14, 0.08], [0.15, 0.12], [0.12, 0.13], [0.10, 0.07], [0.0, 0.07]], 20, colClay, {
        groundY: 1.25,
      });
      mbClay.addCylinder(0.72, 1.35, cz, 0.115, 0.115, 0.025, 16, cazCols[c % 5], { capBottom: false, groundY: 1.25 });
      mbSteel.addTube([[0.72, 1.36, cz], [0.64, 1.52, cz + 0.04]], 0.008, 6, colSilver, { groundY: 1.25 });
    }
    // Stacked clay birria consomé bowls & ceramic jars on overhead kitchen shelf
    for (let k = 0; k < 10; k++) {
      const kz = -2.2 + k * 0.36;
      mbClay.addLathe(-0.72, 1.98, kz, [[0.065, 0.0], [0.095, 0.14], [0.09, 0.15], [0.06, 0.02]], 16, k % 2 === 0 ? colClay : colIvory, {
        groundY: 1.9,
      });
      mbClay.addCylinder(-0.72, 2.30, kz, 0.06, 0.06, 0.18, 16, k % 2 === 0 ? colBiroteGold : colRed, { groundY: 2.2 });
    }
    // 10 Crusty golden Guadalajara birote loaves + fresh green lime basket on front counter
    for (let b = 0; b < 10; b++) {
      mbClay.addSphere(0.72 + (b % 2) * 0.12 - 0.06, 1.33 + Math.floor(b / 2) * 0.058, 1.05, 0.062, 0.045, 0.16, 8, 12, colBiroteGold, {
        groundY: 1.25,
      });
    }
    for (let l = 0; l < 12; l++) {
      const a = (TAU * l) / 12;
      mbClay.addSphere(1.36 + 0.08 * Math.cos(a), 1.24 + (l % 2) * 0.04, -1.25 + 0.08 * Math.sin(a), 0.032, 0.028, 0.032, 6, 8, colJade, {
        groundY: 1.2,
      });
    }
    // Commercial stainless steel kitchen exhaust hood canopy + rooftop mushroom vent fan & AC pod
    mbSteel.addBox(-0.56, 2.34, -0.95, 0.88, 0.34, 2.85, colSilver, { groundY: 2.0 });
    mbSteel.addCylinder(-0.52, 2.74, -1.15, 0.32, 0.36, 0.30, 24, colSilver, { groundY: 2.6 });
    mbSteel.addBox(0.0, 2.84, 1.35, 1.15, 0.22, 1.25, colIvory, { groundY: 2.6 });

    childNodes.push(scene.addNode({ name: "Salsa_Cazuelas_And_Hood_Vent", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Rooftop_Illuminated_Sign_Board (Sculpted chili-and-birote illuminated marquee!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rooftop_Illuminated_Sign_Board");
    const mbSteel = grp.addPrimitive(matStainless, "rooftop_sign_brackets");
    const mbGlow = grp.addPrimitive(matGlow, "illuminated_birria_marquee");
    const mbArt = grp.addPrimitive(matRedPaint, "sculpted_chili_and_birote_emblem");

    // Iconic illuminated rooftop sign board crowning the serving edge (+X = +0.72 m, Y = 2.75..3.22 m!)
    for (const sz of [-1.45, 0.0, 1.45]) {
      mbSteel.addCylinder(0.72, 2.72, sz, 0.025, 0.025, 0.45, 8, colDark, { groundY: 2.7 });
    }
    mbSteel.addBox(0.72, 2.98, 0.0, 0.14, 0.46, 3.45, colDark, { groundY: 2.7 });
    mbGlow.addBox(0.80, 2.98, 0.0, 0.03, 0.36, 3.28, colAmber, { groundY: 2.7, aoStrength: 0.04 });
    // Sculpted 3D glowing red chile de árbol & golden birote mascot silhouettes flanking rooftop sign!
    mbArt.addTube([[0.86, 2.92, -1.35], [0.88, 3.04, -1.05], [0.86, 3.10, -0.78]], 0.055, 8, colRed, { groundY: 2.8 });
    mbArt.addSphere(0.86, 2.98, 1.15, 0.075, 0.095, 0.24, 8, 12, colBiroteGold, { groundY: 2.8 });

    childNodes.push(scene.addNode({ name: "Rooftop_Illuminated_Sign_Board", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Sidewalk_Menu_And_Lights (Wooden sidewalk menu A-frame + truck lamps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sidewalk_Menu_And_Lights");
    const mbWood = grp.addPrimitive(matClayFood, "sidewalk_menu_aframe");
    const mbDark = grp.addPrimitive(matDark, "chalkboard_and_bezels");
    const mbGlow = grp.addPrimitive(matGlow, "truck_headlamps_taillights");

    // Classic sidewalk wooden A-frame chalkboard menu stand parked cleanly at front-right (X = +1.85, Z = +2.35, minY = 0.000)
    const mx = 1.85, mz = 2.35;
    mbWood.addFlatQuad([mx - 0.32, 0.0, mz + 0.26], [mx + 0.32, 0.0, mz + 0.26], [mx + 0.32, 1.05, mz + 0.02], [mx - 0.32, 1.05, mz + 0.02], colClay, {
      groundY: 0.0,
    });
    mbWood.addFlatQuad([mx + 0.32, 0.0, mz - 0.26], [mx - 0.32, 0.0, mz - 0.26], [mx - 0.32, 1.05, mz - 0.02], [mx + 0.32, 1.05, mz - 0.02], colClay, {
      groundY: 0.0,
    });
    mbDark.addBox(mx, 0.62, mz + 0.13, 0.54, 0.72, 0.03, colDark, { groundY: 0.0 });
    mbGlow.addBox(mx, 0.84, mz + 0.15, 0.44, 0.12, 0.015, colAmber, { groundY: 0.0, aoStrength: 0.04 });

    // Round vintage step-van chrome headlamps, amber clearance markers & rear brake lights
    for (const sx of [-1, 1]) {
      mbGlow.addSphere(sx * 0.86, 1.02, 3.33, 0.11, 0.11, 0.05, 8, 12, colAmber, { groundY: 0.5, aoStrength: 0.04 });
      mbGlow.addSphere(sx * 0.92, 1.08, -3.32, 0.09, 0.09, 0.04, 7, 10, colRed, { groundY: 0.5, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Sidewalk_Menu_And_Lights", mesh: grp.index }));
  }

  scene.addNode({
    name: "FoodTruckBirria_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V21",
      specialty: "Birria de Chivo y Tortas Ahogadas Deluxe",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V21",
    title: "Food-Truck Birria y Tortas Ahogadas Deluxe",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "V21_food_truck_birria_tortas_deluxe.glb",
    builderScript: "build_V21.mjs",
    lat: 20.67315,
    lon: -103.3684,
    catedralOffsetM: [-2172.9, 0.0, 395.3],
    yawDeg: 0.0,
    dimensionsM: { widthX: 2.45, heightY: 3.2, depthZ: 6.9 },
    uiAccentHex: "#FF6B00",
    parts: [
      "FoodTruckBirria_Root",
      "StepVan_Chassis_And_Wheels",
      "Striped_Van_Body_And_Cab",
      "Hydraulic_Serving_Awning",
      "FoldDown_Counter_And_Stools",
      "Interior_Stainless_Kitchen",
      "Salsa_Cazuelas_And_Hood_Vent",
      "Rooftop_Illuminated_Sign_Board",
      "Sidewalk_Menu_And_Lights",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V21_food_truck_birria_tortas_deluxe.glb:", JSON.stringify(stats));
}

buildFoodTruckBirria();
