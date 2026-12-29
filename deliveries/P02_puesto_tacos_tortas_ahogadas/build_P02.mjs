#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P02 — Puesto de Tacos y Tortas Ahogadas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Authentic Guadalajara street-corner taquería craft:
 *   - Welded tubular steel canopy frame (4.1 x 3.3 m, Y = 0.000 m) with pitched red-and-white
 *     striped vinyl tarp roof, scalloped eaves, corner diagonal braces, and rear wind-screen flap
 *   - Brushed stainless-steel plancha & taco prep counter with recessed sizzling griddle well,
 *     LP gas tank cylinder tucked beneath, chopping stump block, and steel cleaver
 *   - Sculpted vertical Trompo al Pastor spit with layered adobo-seared pork cone, roasted
 *     pineapple crown with leafy green tuft, stainless heat shield, plus 6 salsa & topping bowls
 *   - 6 stackable Guadalajara street-taquería plastic stools (red & jade) arranged around a
 *     side folding stainless dining shelf with napkin dispenser & squeeze bottles
 *   - Warm glowing hanging incandescent vendor bulb on cord + overhead framed taquería menu board
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P02_puesto_tacos_tortas_ahogadas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPuestoTacos() {
  const scene = new GltfSceneBuilder("P02_Puesto_Tacos_Tortas_Ahogadas");

  // PBR Materials
  const matTarp = scene.addMaterial("Lona_Rayada_Taqueria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matStainless = scene.addMaterial("Acero_Inoxidable_Plancha", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matOrganic = scene.addMaterial("Trompo_Madera_Y_Salsas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.74,
  });
  const matPlastic = scene.addMaterial("Bancos_Y_Accesorios_Plastico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.48,
  });
  const matDarkMetal = scene.addMaterial("Estructura_Tubular_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.68,
    roughnessFactor: 0.44,
  });
  const matGlow = scene.addMaterial("Foco_Calido_Taqueria", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.62, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colRed = hexToLinear("#D63A26");
  const colWhite = hexToLinear("#F4EFE6");
  const colSteel = hexToLinear("#C8C2BA");
  const colAmberGold = hexToLinear("#E89B2D");
  const colWood = hexToLinear("#784C2C");
  const colJade = hexToLinear("#2D6A4F");
  const colDarkSteel = hexToLinear("#363330");
  const colPastor = hexToLinear("#B23D1E");
  const colSalsaVerde = hexToLinear("#4A8C38");
  const colSalsaRoja = hexToLinear("#B82418");
  const colWarmBulb = hexToLinear("#FFB74D");

  const childNodes = [];

  // Dimensions: widthX ~4.1 m (-2.05..2.05), depthZ ~3.3 m (-1.65..1.65), heightY ~2.90 m

  // -------------------------------------------------------------------------
  // 1. Canopy_Frame_And_Striped_Tarp (Grounded at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Canopy_Frame_And_Striped_Tarp");
    const mbSteel = grp.addPrimitive(matDarkMetal, "tubular_canopy_frame");
    const mbTarp = grp.addPrimitive(matTarp, "red_white_striped_tarp");

    const fx = 1.92;
    const fz = 1.48;
    const eaveY = 2.24;
    const ridgeY = 2.86;

    // 4 steel corner posts + base foot plates resting strictly at Y = 0.000
    for (const [px, pz] of [[-fx, -fz], [fx, -fz], [fx, fz], [-fx, fz]]) {
      mbSteel.addCylinder(px, 0.0, pz, 0.09, 0.09, 0.025, 10, colDarkSteel, { groundY: 0.0 });
      mbSteel.addCylinder(px, 0.02, pz, 0.028, 0.026, eaveY - 0.02, 8, colSteel, { groundY: 0.0 });
    }
    // Perimeter eave frame & diagonal corner wind braces
    mbSteel.addTube([[-fx, eaveY, -fz], [fx, eaveY, -fz], [fx, eaveY, fz], [-fx, eaveY, fz], [-fx, eaveY, -fz]], 0.024, 6, colSteel, {
      groundY: 2.0,
    });
    // Roof ridge beam + 3 pitched steel gable rafters
    mbSteel.addTube([[-fx, ridgeY, 0], [fx, ridgeY, 0]], 0.026, 6, colSteel, { groundY: 2.2 });
    for (const rx of [-fx, 0, fx]) {
      mbSteel.addTube([[rx, eaveY, -fz], [rx, ridgeY, 0], [rx, eaveY, fz]], 0.022, 6, colSteel, { groundY: 2.2 });
    }

    // Pitched red-and-white striped vinyl tarp roof (12 stripes across X)
    const stripes = 12;
    const ox = 2.06;
    const oz = 1.64;
    for (let s = 0; s < stripes; s++) {
      const xa = -ox + (2 * ox * s) / stripes;
      const xb = -ox + (2 * ox * (s + 1)) / stripes;
      const col = s % 2 === 0 ? colRed : colWhite;

      // Front (+Z) & Rear (-Z) roof pitches
      mbTarp.addFlatQuad([xa, ridgeY, 0], [xb, ridgeY, 0], [xb, eaveY - 0.05, oz], [xa, eaveY - 0.05, oz], col, {
        groundY: 2.0,
        aoStrength: 0.16,
      });
      mbTarp.addFlatQuad([xb, ridgeY, 0], [xa, ridgeY, 0], [xa, eaveY - 0.05, -oz], [xb, eaveY - 0.05, -oz], col, {
        groundY: 2.0,
        aoStrength: 0.16,
      });
      // Hanging valance flaps along front & back eaves
      for (const sideZ of [-1, 1]) {
        mbTarp.addBox((xa + xb) * 0.5, eaveY - 0.18, sideZ * oz, (xb - xa) * 0.96, 0.26, 0.025, col, { groundY: 2.0 });
      }
    }
    // Side triangular gable flaps & back rain-curtain tarp skirt
    for (const sx of [-1, 1]) {
      const x = sx * ox;
      mbTarp.addFlatQuad([x, eaveY - 0.05, -oz], [x, eaveY - 0.05, oz], [x, ridgeY, 0.04], [x, ridgeY, -0.04], colRed, { groundY: 2.0 });
    }
    mbTarp.addBox(0, 1.38, -fz - 0.04, 3.84, 1.56, 0.025, shadeColor(colWhite, 0.94), { groundY: 0.0, aoStrength: 0.22 });

    childNodes.push(scene.addNode({ name: "Canopy_Frame_And_Striped_Tarp", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Stainless_Plancha_And_Counter (Counter, sizzling plancha, gas tank, chopping block)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stainless_Plancha_And_Counter");
    const mbSteel = grp.addPrimitive(matStainless, "stainless_counter_and_plancha");
    const mbDark = grp.addPrimitive(matDarkMetal, "griddle_legs_and_tank");
    const mbWood = grp.addPrimitive(matOrganic, "butcher_chopping_block");

    // Main taquero stainless counter unit positioned along rear-center (X = -0.35, Z = -0.58)
    const cx = -0.32;
    const cz = -0.58;
    // 4 counter steel legs grounded at Y = 0.000
    for (const [lx, lz] of [[-1.12, -0.34], [1.12, -0.34], [1.12, 0.34], [-1.12, 0.34]]) {
      mbSteel.addCylinder(cx + lx, 0.0, cz + lz, 0.028, 0.028, 0.86, 8, colSteel, { groundY: 0.0 });
    }
    // Lower storage shelf + main counter apron cabinet
    mbSteel.addBox(cx, 0.24, cz, 2.28, 0.04, 0.72, colSteel, { groundY: 0.0, aoStrength: 0.32 });
    mbSteel.addBox(cx, 0.66, cz, 2.34, 0.44, 0.76, colSteel, { groundY: 0.0, aoStrength: 0.28 });
    // Red street-food front decorative panel on counter
    mbWood.addBox(cx, 0.66, cz + 0.39, 2.18, 0.34, 0.025, colRed, { groundY: 0.0 });
    // Sanitary stainless worktop + splash guard lip
    mbSteel.addBox(cx, 0.90, cz, 2.42, 0.05, 0.84, shadeColor(colSteel, 1.05), { groundY: 0.0, aoStrength: 0.20 });
    mbSteel.addBox(cx, 1.02, cz - 0.39, 2.42, 0.20, 0.03, colSteel, { groundY: 0.0 });

    // Classic concave Mexican stainless-steel comal / plancha griddle on left side
    mbDark.addBox(cx - 0.62, 0.94, cz + 0.04, 0.92, 0.05, 0.62, colDarkSteel, { groundY: 0.8 });
    // Central sunken taco grease well ("bola" griddle dish)
    mbSteel.addLathe(
      cx - 0.62, 0.96, cz + 0.04,
      [[0.0, 0.02], [0.16, 0.02], [0.24, 0.07], [0.28, 0.08], [0.26, 0.02]],
      16,
      colDarkSteel,
      { groundY: 0.9 }
    );
    // Warm corn tortillas, sizzling carne asada & grilled cebollitas cambray on plancha
    for (let t = 0; t < 10; t++) {
      const a = (TAU * t) / 10;
      const r = t % 2 === 0 ? 0.28 : 0.16;
      mbWood.addCylinder(cx - 0.62 + r * Math.cos(a), 0.97, cz + 0.04 + r * 0.72 * Math.sin(a), 0.065, 0.065, 0.014, 12, colAmberGold, {
        groundY: 0.9,
      });
    }
    // Grilled green onions (cebollitas) & seared meat strips along comal rim
    for (let c = 0; c < 6; c++) {
      const ox = cx - 0.92 + c * 0.11;
      mbWood.addSphere(ox, 0.985, cz - 0.16, 0.026, 0.022, 0.032, 6, 8, colWhite, { groundY: 0.9 });
      mbWood.addTube([[ox, 0.985, cz - 0.14], [ox + 0.02, 0.99, cz - 0.02]], 0.008, 5, colSalsaVerde, { groundY: 0.9 });
    }
    // Woven basket of fresh Guadalajara birote salado loaves on counter right edge
    mbWood.addLathe(cx + 0.68, 0.925, cz + 0.06, [[0.14, 0.0], [0.18, 0.11], [0.19, 0.13], [0.17, 0.13], [0.13, 0.02]], 16, colAmberGold, {
      groundY: 0.9,
    });
    for (let b = 0; b < 4; b++) {
      mbWood.addSphere(cx + 0.62 + (b % 2) * 0.11, 1.04 + Math.floor(b / 2) * 0.06, cz + 0.06, 0.055, 0.042, 0.14, 6, 10, shadeColor(colAmberGold, 0.94), {
        groundY: 0.9,
      });
    }

    // Thick round mesquite wood butcher chopping block ("tronco") + cleaver + knife rack
    mbWood.addCylinder(cx + 0.24, 0.925, cz + 0.08, 0.21, 0.20, 0.16, 20, colWood, { groundY: 0.9, aoStrength: 0.24 });
    // Taquero steel cleaver stuck upright into chopping block
    mbSteel.addBox(cx + 0.28, 1.15, cz + 0.08, 0.14, 0.10, 0.012, colWhite, { groundY: 0.9 });
    mbWood.addBox(cx + 0.40, 1.16, cz + 0.08, 0.12, 0.032, 0.026, colDarkSteel, { groundY: 0.9 });

    // Classic red street-taqueria beverage cooler (hielera) with glass soda bottles (refrescos) beside counter
    const hix = cx + 1.56;
    const hiz = cz - 0.10;
    mbWood.addBox(hix, 0.28, hiz, 0.68, 0.56, 0.46, colRed, { groundY: 0.0, aoStrength: 0.30 });
    mbSteel.addBox(hix, 0.58, hiz, 0.72, 0.06, 0.50, colWhite, { groundY: 0.0 });
    for (let b = 0; b < 4; b++) {
      const bx = hix - 0.21 + b * 0.14;
      mbSteel.addLathe(
        bx, 0.61, hiz,
        [[0.030, 0.0], [0.032, 0.12], [0.018, 0.19], [0.014, 0.24], [0.018, 0.25]],
        10,
        b % 2 === 0 ? colJade : colAmberGold,
        { groundY: 0.6 }
      );
    }

    // Classic cylindrical Mexican LP gas tank tucked cleanly next to counter (resting at Y = 0.000)
    const gx = cx - 1.46;
    const gz = cz - 0.10;
    mbDark.addLathe(
      gx, 0.0, gz,
      [[0.17, 0.0], [0.19, 0.06], [0.19, 0.72], [0.15, 0.84], [0.06, 0.88], [0.11, 0.94], [0.11, 1.02], [0.08, 1.02]],
      16,
      colSteel,
      { groundY: 0.0, aoStrength: 0.30 }
    );
    // Braided orange gas hose arcing from cylinder valve to plancha
    mbWood.addTube([[gx, 0.96, gz], [gx + 0.22, 0.86, gz - 0.12], [cx - 1.02, 0.82, cz - 0.25]], 0.014, 5, colAmberGold, { groundY: 0.0 });

    childNodes.push(scene.addNode({ name: "Stainless_Plancha_And_Counter", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Trompo_Al_Pastor_And_Salsa_Bar (Vertical spit, pineapple, 6 salsa bowls)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Trompo_Al_Pastor_And_Salsa_Bar");
    const mbFood = grp.addPrimitive(matOrganic, "trompo_meat_pineapple_salsas");
    const mbSteel = grp.addPrimitive(matStainless, "spit_burner_and_bowls");
    const mbGlow = grp.addPrimitive(matGlow, "radiant_burner_glow");

    // Iconic vertical Trompo al Pastor mounted on right end of counter (X = 0.62, Z = -0.62)
    const tx = 0.62;
    const tz = -0.62;
    const ty = 0.925;

    // Stainless drip pan & vertical central steel spit skewer
    mbSteel.addLathe(tx, ty, tz, [[0.18, 0.0], [0.23, 0.05], [0.21, 0.06], [0.16, 0.02]], 18, colSteel, { groundY: ty });
    mbSteel.addCylinder(tx, ty + 0.02, tz, 0.014, 0.014, 0.88, 8, colSteel, { groundY: ty });

    // Sculpted layered adobo-marinated pork cone (wider at top, seared crisp profile!)
    mbFood.addLathe(
      tx, ty + 0.08, tz,
      [
        [0.06, 0.00],
        [0.10, 0.10],
        [0.14, 0.22],
        [0.175, 0.34],
        [0.205, 0.46],
        [0.215, 0.56],
        [0.185, 0.63],
        [0.10, 0.66],
      ],
      20,
      colPastor,
      { groundY: ty, aoStrength: 0.24 }
    );
    // Golden roasted pineapple perched atop the trompo + spiky green crown leaves
    mbFood.addSphere(tx, ty + 0.80, tz, 0.085, 0.095, 0.085, 7, 10, colAmberGold, { groundY: ty });
    for (let lf = 0; lf < 6; lf++) {
      const a = (TAU * lf) / 6;
      mbFood.addTube(
        [[tx, ty + 0.88, tz], [tx + 0.06 * Math.cos(a), ty + 0.98, tz + 0.06 * Math.sin(a)]],
        0.014,
        4,
        colJade,
        { groundY: ty }
      );
    }

    // Stainless curved gas radiant heater housing behind trompo + glowing ceramic burner bars
    mbSteel.addBox(tx, ty + 0.42, tz - 0.26, 0.34, 0.64, 0.08, colSteel, { groundY: ty });
    mbGlow.addBox(tx, ty + 0.42, tz - 0.21, 0.24, 0.48, 0.03, colWarmBulb, { groundY: ty, aoStrength: 0.05 });

    // 6 Stainless & glazed salsa/garnish bowls along customer-facing salsa bar shelf
    const salsaDefs = [
      { x: -1.20, z: -0.22, col: colSalsaRoja },
      { x: -0.92, z: -0.22, col: colSalsaVerde },
      { x: -0.64, z: -0.22, col: colAmberGold }, // Chile de árbol / torta ahogada salsa
      { x: -0.36, z: -0.22, col: colWhite },     // Chopped onion
      { x: -0.08, z: -0.22, col: colJade },      // Fresh cilantro & limes
      { x: 0.20, z: -0.22, col: colRed },        // Radishes & pickled red onion
    ];
    for (const sb of salsaDefs) {
      mbSteel.addLathe(
        sb.x, ty, sb.z,
        [[0.075, 0.0], [0.105, 0.08], [0.11, 0.095], [0.095, 0.095], [0.075, 0.02]],
        14,
        colSteel,
        { groundY: ty }
      );
      mbFood.addCylinder(sb.x, ty + 0.065, sb.z, 0.095, 0.095, 0.025, 12, sb.col, { capBottom: false, groundY: ty });
      // Serving ladle handle resting in bowl
      mbSteel.addTube([[sb.x, ty + 0.07, sb.z], [sb.x + 0.06, ty + 0.16, sb.z + 0.05]], 0.007, 4, colSteel, { groundY: ty });
    }

    childNodes.push(scene.addNode({ name: "Trompo_Al_Pastor_And_Salsa_Bar", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Stools_And_Dining_Shelf (6 plastic stools + folding dining table + condiments)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stools_And_Dining_Shelf");
    const mbPlastic = grp.addPrimitive(matPlastic, "taqueria_plastic_stools");
    const mbSteel = grp.addPrimitive(matStainless, "dining_shelf_and_table");

    // Folding customer dining counter table positioned on front-right (+Z = +0.78 m)
    const dtx = 0.25;
    const dtz = 0.78;
    mbSteel.addBox(dtx, 0.78, dtz, 2.20, 0.045, 0.64, colWhite, { groundY: 0.0, aoStrength: 0.22 });
    for (const [lx, lz] of [[-0.98, -0.26], [0.98, -0.26], [0.98, 0.26], [-0.98, 0.26]]) {
      mbSteel.addCylinder(dtx + lx, 0.0, dtz + lz, 0.020, 0.020, 0.78, 6, colDarkSteel, { groundY: 0.0 });
    }
    // Red plastic napkin box + pair of salsa squeeze bottles + 3 plates of tacos al pastor on dining table
    mbPlastic.addBox(dtx - 0.55, 0.88, dtz, 0.14, 0.15, 0.10, colRed, { groundY: 0.78 });
    mbPlastic.addCylinder(dtx + 0.35, 0.80, dtz - 0.08, 0.032, 0.028, 0.17, 12, colSalsaRoja, { groundY: 0.78 });
    mbPlastic.addCylinder(dtx + 0.45, 0.80, dtz + 0.05, 0.032, 0.028, 0.17, 12, colSalsaVerde, { groundY: 0.78 });
    for (const px of [-0.12, 0.62, -0.78]) {
      mbPlastic.addLathe(dtx + px, 0.80, dtz + 0.04, [[0.09, 0.0], [0.13, 0.022], [0.12, 0.025], [0.08, 0.008]], 14, colAmberGold, {
        groundY: 0.78,
      });
      // 3 folded tacos with pastor filling + green cilantro crown per plate
      for (let tc = -1; tc <= 1; tc++) {
        mbPlastic.addSphere(dtx + px + tc * 0.042, 0.835, dtz + 0.04, 0.022, 0.028, 0.068, 6, 8, colWhite, { groundY: 0.78 });
        mbPlastic.addSphere(dtx + px + tc * 0.042, 0.858, dtz + 0.04, 0.014, 0.012, 0.050, 5, 6, colSalsaVerde, { groundY: 0.78 });
      }
    }

    // Helper: Iconic Mexican stackable molded plastic street stool resting cleanly at Y = 0.000
    const addPlasticStool = (sx, sz, col) => {
      // Top molded square-rounded seat (Y = 0.44..0.48 m)
      mbPlastic.addBox(sx, 0.46, sz, 0.34, 0.045, 0.34, col, { groundY: 0.0, aoStrength: 0.24 });
      // 4 slightly splayed legs resting cleanly at Y = 0.000
      for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]]) {
        mbPlastic.addTube([[sx + dx * 1.24, 0.015, sz + dz * 1.24], [sx + dx, 0.45, sz + dz]], 0.022, 6, shadeColor(col, 0.94), {
          groundY: 0.0,
        });
      }
      // Footrest brace ring
      mbPlastic.addTube(
        [
          [sx - 0.14, 0.18, sz - 0.14],
          [sx + 0.14, 0.18, sz - 0.14],
          [sx + 0.14, 0.18, sz + 0.14],
          [sx - 0.14, 0.18, sz + 0.14],
          [sx - 0.14, 0.18, sz - 0.14],
        ],
        0.015,
        5,
        shadeColor(col, 0.90),
        { groundY: 0.0 }
      );
    };

    // 6 stools arranged around the dining table & counter
    const stoolLayout = [
      [-0.45, 1.32, colRed],
      [0.25, 1.34, colJade],
      [0.95, 1.32, colRed],
      [-0.35, 0.24, colJade],
      [0.55, 0.24, colRed],
      [-1.42, 0.72, colAmberGold],
    ];
    for (const [sx, sz, scol] of stoolLayout) {
      addPlasticStool(sx, sz, scol);
    }

    childNodes.push(scene.addNode({ name: "Stools_And_Dining_Shelf", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Warm_Hanging_Light_And_Menu_Board (Hanging incandescent bulbs + menu sign)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Hanging_Light_And_Menu_Board");
    const mbDark = grp.addPrimitive(matDarkMetal, "light_cords_shades_and_frame");
    const mbBoard = grp.addPrimitive(matTarp, "taqueria_menu_board");
    const mbGlow = grp.addPrimitive(matGlow, "warm_incandescent_bulbs");

    // Two classic hanging taquería incandescent bulbs with conical enameled shades + warm festoon string lights
    for (const [bx, bz] of [[-0.55, -0.35], [0.55, 0.45]]) {
      mbDark.addCylinder(bx, 2.26, bz, 0.008, 0.008, 0.56, 6, colDarkSteel, { groundY: 2.0 });
      mbDark.addLathe(bx, 2.18, bz, [[0.03, 0.10], [0.16, 0.0], [0.15, 0.0], [0.025, 0.09]], 16, colJade, { groundY: 2.0 });
      mbGlow.addSphere(bx, 2.14, bz, 0.055, 0.072, 0.055, 8, 12, colWarmBulb, { groundY: 2.0, aoStrength: 0.04 });
    }
    // Front eave catenary string of 7 warm taqueria festoon bulbs
    const strPts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const sx = -1.92 + 3.84 * t;
      const sy = 2.20 - 0.16 * Math.sin(Math.PI * t);
      strPts.push([sx, sy, 1.48]);
      if (i > 0 && i < 12 && i % 2 === 1) {
        mbGlow.addSphere(sx, sy - 0.06, 1.48, 0.034, 0.044, 0.034, 7, 10, colWarmBulb, { groundY: 2.0, aoStrength: 0.04 });
      }
    }
    mbDark.addTube(strPts, 0.009, 5, colDarkSteel, { groundY: 2.0 });

    // Overhead framed street-taquería menu banner hung below front eave
    const my = 2.02;
    const mz = -1.35;
    mbDark.addBox(0, my, mz, 2.48, 0.62, 0.06, colDarkSteel, { groundY: 1.5 });
    mbBoard.addBox(0, my, mz + 0.035, 2.34, 0.50, 0.02, colWhite, { groundY: 1.5 });
    // Stylized red & amber menu header + price column stripes
    mbBoard.addBox(0, my + 0.14, mz + 0.048, 2.16, 0.14, 0.015, colRed, { groundY: 1.5 });
    for (let r = 0; r < 3; r++) {
      mbBoard.addBox(-0.42, my - 0.02 - r * 0.09, mz + 0.048, 1.12, 0.045, 0.012, colDarkSteel, { groundY: 1.5 });
      mbBoard.addBox(0.76, my - 0.02 - r * 0.09, mz + 0.048, 0.42, 0.045, 0.012, colAmberGold, { groundY: 1.5 });
    }

    childNodes.push(scene.addNode({ name: "Warm_Hanging_Light_And_Menu_Board", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "PuestoTacos_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P02",
      specialty: "Tacos al Pastor y Tortas Ahogadas",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P02",
    title: "Puesto de Tacos y Tortas Ahogadas",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P02_puesto_tacos_tortas_ahogadas.glb",
    builderScript: "build_P02.mjs",
    lat: 20.67580,
    lon: -103.34510,
    catedralOffsetM: [249.5, 0.0, 101.9],
    yawDeg: 0.0,
    dimensionsM: { widthX: 4.2, heightY: 2.95, depthZ: 3.4 },
    uiAccentHex: "#FF6B00",
    parts: [
      "PuestoTacos_Root",
      "Canopy_Frame_And_Striped_Tarp",
      "Stainless_Plancha_And_Counter",
      "Trompo_Al_Pastor_And_Salsa_Bar",
      "Stools_And_Dining_Shelf",
      "Warm_Hanging_Light_And_Menu_Board",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P02_puesto_tacos_tortas_ahogadas.glb:", JSON.stringify(stats));
}

buildPuestoTacos();
