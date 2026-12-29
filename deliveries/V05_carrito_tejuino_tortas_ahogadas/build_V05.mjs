#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V05 — Carrito de Tejuino y Tortas Ahogadas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Authentic Tapatío street-food craft fidelity (Centro Histórico de Guadalajara):
 *   - Welded tubular steel pushcart/tricycle chassis, curved rear handlebars with rubber grips,
 *     front bumper, two large 16-spoke bicycle wheels (r = 0.34 m) + rear swivel caster wheel
 *     all resting cleanly on ground plane Y = 0.000 m
 *   - Brushed stainless-steel counter cabinet with recessed ice well, folding prep shelf,
 *     red-and-ivory street skirt, and framed glass birote display vitrine
 *   - Iconic wood-staved & stainless-lined tejuino ice barrel with brass hoops, stainless lid,
 *     long metal ladle, stacked cups, and 3 Mexican glazed clay salsa cazuelas
 *   - Crusty golden birote salado loaves, plated tortas ahogadas bathed in crimson tomato salsa,
 *     woven lime basket overflowing with fresh green limes, hand juicer & salt shaker
 *   - Telescoping steel canopy poles, pitched red-and-white striped awning roof with scalloped
 *     valance, and warm hanging evening vendor bulb
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V05_carrito_tejuino_tortas_ahogadas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCarritoTejuino() {
  const scene = new GltfSceneBuilder("V05_Carrito_Tejuino_Tortas_Ahogadas");

  // PBR Materials
  const matStainless = scene.addMaterial("Acero_Inoxidable_Carrito", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matPaint = scene.addMaterial("Lona_Y_Pintura_Carrito", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.65,
    doubleSided: true,
  });
  const matWoodClay = scene.addMaterial("Barro_Y_Madera_Tejuino", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
  });
  const matRubber = scene.addMaterial("Llantas_Y_Chasis_Negro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.74,
  });
  const matGlass = scene.addMaterial("Vitrina_Cristal_Birote", {
    baseColorFactor: [0.92, 0.90, 0.84, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.14,
    doubleSided: true,
  });
  const matGlow = scene.addMaterial("Foco_Calido_Carrito", {
    baseColorFactor: [1, 0.90, 0.65, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.62, 0.18],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colSteel = hexToLinear("#D8D3CC");
  const colRed = hexToLinear("#D63B27");
  const colCream = hexToLinear("#F2E9DC");
  const colLimeGreen = hexToLinear("#2E7D3E");
  const colBiroteGold = hexToLinear("#E8A22B");
  const colBarrelWood = hexToLinear("#6B4326");
  const colDarkMetal = hexToLinear("#2E2C2A");
  const colClay = hexToLinear("#A64B2A");
  const colSalsaRed = hexToLinear("#B82518");
  const colOnion = hexToLinear("#964B6B");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Dimensions: widthX ~1.38 m, heightY ~2.32 m, depthZ ~2.36 m
  const rMainWheel = 0.34;
  const rRearWheel = 0.14;
  const mainWheelZ = 0.25;
  const rearWheelZ = -0.82;

  // -------------------------------------------------------------------------
  // 1. Tubular_Frame_And_Spoked_Wheels (Chassis + 2 spoked wheels + rear caster)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tubular_Frame_And_Spoked_Wheels");
    const mbMetal = grp.addPrimitive(matStainless, "tubular_frame_and_spokes");
    const mbRubber = grp.addPrimitive(matRubber, "tires_and_grips");

    // Welded tubular undercarriage rectangle at Y = 0.34 m
    const framePts = [
      [-0.52, 0.34, 0.88],
      [0.52, 0.34, 0.88],
      [0.52, 0.34, -0.92],
      [-0.52, 0.34, -0.92],
      [-0.52, 0.34, 0.88],
    ];
    mbMetal.addTube(framePts, 0.026, 6, colSteel, { groundY: 0.0 });
    // Front curved protective tubular bumper
    mbMetal.addTube(
      [[-0.50, 0.34, 0.88], [-0.42, 0.38, 1.08], [0.42, 0.38, 1.08], [0.50, 0.34, 0.88]],
      0.024,
      6,
      colSteel,
      { groundY: 0.0 }
    );
    // Main axle bar
    mbMetal.addTube([[-0.64, rMainWheel, mainWheelZ], [0.64, rMainWheel, mainWheelZ]], 0.022, 8, colDarkMetal, {
      groundY: 0.0,
    });

    // Rear curved push-cart handlebars + black rubber hand grips (Z = -0.92 -> -1.18 m)
    for (const sx of [-0.46, 0.46]) {
      mbMetal.addTube(
        [[sx, 0.72, -0.82], [sx, 0.94, -1.04], [sx, 0.98, -1.16]],
        0.020,
        6,
        colSteel,
        { groundY: 0.0 }
      );
    }
    mbMetal.addTube([[-0.46, 0.98, -1.16], [0.46, 0.98, -1.16]], 0.020, 6, colSteel, { groundY: 0.0 });
    for (const sx of [-0.32, 0.32]) {
      mbRubber.addTube([[sx - 0.12, 0.98, -1.16], [sx + 0.12, 0.98, -1.16]], 0.028, 6, colDarkMetal, { groundY: 0.5 });
    }

    // Helper: 16-spoke bicycle wheel resting strictly at Y = 0.0000 m
    const addSpokedWheel = (wx, wy, wz, outerR, tireR) => {
      const segs = 28;
      const cR = outerR - tireR;
      const wyAdj = wy; // Exact 0.0000 m ground contact with 8-sided tube profile
      const tPts = [];
      const rPts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        tPts.push([wx, wyAdj + cR * Math.sin(a), wz + cR * Math.cos(a)]);
        rPts.push([wx, wyAdj + (cR - tireR * 0.85) * Math.sin(a), wz + (cR - tireR * 0.85) * Math.cos(a)]);
      }
      mbRubber.addTube(tPts, tireR, 8, colDarkMetal, { groundY: 0.0, aoStrength: 0.34 });
      mbMetal.addTube(rPts, tireR * 0.48, 6, colSteel, { groundY: 0.0, aoStrength: 0.22 });
      mbMetal.addTube([[wx - 0.045, wyAdj, wz], [wx + 0.045, wyAdj, wz]], 0.038, 10, colSteel, { groundY: 0.0 });
      for (let s = 0; s < 16; s++) {
        const a = (TAU * s) / 16;
        mbMetal.addTube(
          [[wx, wyAdj, wz], [wx, wyAdj + (cR - tireR * 0.8) * Math.sin(a), wz + (cR - tireR * 0.8) * Math.cos(a)]],
          0.008,
          5,
          colSteel,
          { groundY: 0.0 }
        );
      }
    };

    // Two main spoked bicycle wheels (r = 0.34 m, touches Y = 0.000)
    addSpokedWheel(-0.62, rMainWheel, mainWheelZ, rMainWheel, 0.032);
    addSpokedWheel(0.62, rMainWheel, mainWheelZ, rMainWheel, 0.032);

    // Rear swivel caster wheel assembly (r = 0.14 m, touches Y = 0.000) + vertical fork
    mbMetal.addCylinder(0, rRearWheel + 0.08, rearWheelZ, 0.035, 0.035, 0.14, 8, colSteel, { groundY: 0.0 });
    mbMetal.addBox(-0.045, rRearWheel + 0.05, rearWheelZ, 0.02, 0.14, 0.06, colSteel, { groundY: 0.0 });
    mbMetal.addBox(0.045, rRearWheel + 0.05, rearWheelZ, 0.02, 0.14, 0.06, colSteel, { groundY: 0.0 });
    addSpokedWheel(0, rRearWheel, rearWheelZ, rRearWheel, 0.024);

    childNodes.push(scene.addNode({ name: "Tubular_Frame_And_Spoked_Wheels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Stainless_Counter_And_Glass_Case (Cabinet, street skirt, glass vitrine)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stainless_Counter_And_Glass_Case");
    const mbSteel = grp.addPrimitive(matStainless, "stainless_counter_body");
    const mbPaint = grp.addPrimitive(matPaint, "cart_red_white_skirt");
    const mbGlass = grp.addPrimitive(matGlass, "vitrine_glass_panels");

    // Main brushed stainless cabinet box (Y = 0.36 -> 1.00 m)
    mbSteel.addBox(0, 0.68, 0.02, 1.02, 0.64, 1.72, colSteel, { groundY: 0.0, aoStrength: 0.32 });
    // Overhanging sanitary stainless counter worktop (Y = 1.00 -> 1.06 m)
    mbSteel.addBox(0, 1.03, 0.02, 1.12, 0.06, 1.82, shadeColor(colSteel, 1.04), { groundY: 0.0, aoStrength: 0.22 });

    // Festive red-and-ivory painted lower street-vendor signage bands on all sides
    mbPaint.addBox(0, 0.68, 0.89, 0.92, 0.46, 0.03, colRed, { groundY: 0.0, aoStrength: 0.26 });
    mbPaint.addBox(0, 0.68, 0.91, 0.72, 0.18, 0.02, colCream, { groundY: 0.0, aoStrength: 0.20 });
    for (const sx of [-1, 1]) {
      mbPaint.addBox(sx * 0.52, 0.68, 0.02, 0.03, 0.46, 1.56, colRed, { groundY: 0.0, aoStrength: 0.26 });
      mbPaint.addBox(sx * 0.54, 0.68, 0.02, 0.02, 0.18, 1.32, colCream, { groundY: 0.0, aoStrength: 0.20 });
    }

    // Hinged stainless side folding prep shelf on customer side (+X)
    mbSteel.addBox(0.68, 0.98, 0.02, 0.26, 0.035, 1.24, colSteel, { groundY: 0.0, aoStrength: 0.24 });

    // Framed tempered-glass birote & torta display vitrine on front half of counter (Z = 0.18 -> 0.86 m)
    const vY0 = 1.06;
    const vY1 = 1.56;
    const vx = 0.48;
    const vz0 = 0.18;
    const vz1 = 0.86;
    // Corner stainless vitrine mullions
    for (const [mx, mz] of [[-vx, vz0], [vx, vz0], [-vx, vz1], [vx, vz1]]) {
      mbSteel.addCylinder(mx, vY0, mz, 0.016, 0.016, vY1 - vY0, 6, colSteel, { groundY: vY0 });
    }
    mbSteel.addBox(0, vY1, (vz0 + vz1) * 0.5, vx * 2 + 0.04, 0.03, vz1 - vz0 + 0.04, colSteel, { groundY: vY0 });
    // Interior mid-shelf inside vitrine
    mbGlass.addBox(0, 1.30, (vz0 + vz1) * 0.5, vx * 1.92, 0.02, vz1 - vz0 - 0.06, colCream, { groundY: vY0 });
    // Front & side glass panels
    mbGlass.addFlatQuad([-vx, vY0, vz1], [vx, vY0, vz1], [vx, vY1, vz1], [-vx, vY1, vz1], colCream, { groundY: vY0, aoStrength: 0.12 });
    mbGlass.addFlatQuad([vx, vY0, vz0], [vx, vY0, vz1], [vx, vY1, vz1], [vx, vY1, vz0], colCream, { groundY: vY0, aoStrength: 0.12 });
    mbGlass.addFlatQuad([-vx, vY0, vz1], [-vx, vY0, vz0], [-vx, vY1, vz0], [-vx, vY1, vz1], colCream, { groundY: vY0, aoStrength: 0.12 });

    childNodes.push(scene.addNode({ name: "Stainless_Counter_And_Glass_Case", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Tejuino_Barrel_And_Salsa_Cazuelas (Tejuino keg, ladle, 3 clay cazuelas)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tejuino_Barrel_And_Salsa_Cazuelas");
    const mbWood = grp.addPrimitive(matWoodClay, "tejuino_barrel_and_cazuelas");
    const mbSteel = grp.addPrimitive(matStainless, "barrel_hoops_lid_ladle");
    const mbSalsa = grp.addPrimitive(matPaint, "salsa_and_onions");

    // Authentic wood-staved insulated tejuino ice barrel (back-left corner: X = -0.22, Z = -0.44)
    const bx = -0.22;
    const bz = -0.44;
    const by = 1.06;
    mbWood.addLathe(
      bx, by, bz,
      [
        [0.22, 0.00],
        [0.25, 0.14],
        [0.265, 0.30],
        [0.25, 0.46],
        [0.23, 0.58],
        [0.20, 0.58],
        [0.20, 0.42],
        [0.00, 0.42],
      ],
      20,
      colBarrelWood,
      { groundY: by, aoStrength: 0.28 }
    );
    // 3 stainless barrel compression hoops + vertical wooden stave seam accents + icy lime-sorbet well
    for (const hy of [0.10, 0.30, 0.50]) {
      mbSteel.addRing(bx, by + hy, bz, 0.245, 0.272, 0.032, 24, colSteel, { groundY: by, aoStrength: 0.18 });
    }
    for (let st = 0; st < 12; st++) {
      const a = (TAU * st) / 12;
      mbWood.addBox(bx + 0.255 * Math.cos(a), by + 0.29, bz + 0.255 * Math.sin(a), 0.014, 0.54, 0.014, shadeColor(colBarrelWood, 0.72), {
        yaw: -a,
        groundY: by,
      });
    }
    // Shaved ice & refreshing green nieve de limón mound visible inside barrel opening
    mbSalsa.addSphere(bx + 0.06, by + 0.46, bz + 0.04, 0.14, 0.08, 0.14, 7, 10, colCream, { groundY: by });
    mbSalsa.addSphere(bx + 0.08, by + 0.52, bz + 0.05, 0.065, 0.055, 0.065, 6, 8, colLimeGreen, { groundY: by });

    // Half-tilted stainless barrel lid + long-handled metal tejuino ladle + serving cup with straw
    mbSteel.addCylinder(bx - 0.04, by + 0.58, bz, 0.21, 0.21, 0.025, 20, colSteel, { groundY: by });
    mbSteel.addSphere(bx - 0.04, by + 0.63, bz, 0.032, 0.032, 0.032, 6, 8, colDarkMetal, { groundY: by });
    mbSteel.addTube(
      [[bx + 0.10, by + 0.46, bz + 0.06], [bx + 0.22, by + 0.78, bz + 0.14], [bx + 0.26, by + 0.76, bz + 0.17]],
      0.012,
      6,
      colSteel,
      { groundY: by }
    );

    // 2 stacks of tejuino cups + freshly poured serving cup with lime wedge & straw
    for (const [cxp, czp] of [[-0.42, -0.06], [-0.42, -0.22]]) {
      mbSalsa.addLathe(cxp, by, czp, [[0.045, 0.0], [0.062, 0.28], [0.058, 0.28], [0.042, 0.02]], 14, colCream, { groundY: by });
    }
    mbSalsa.addCylinder(-0.12, by, -0.04, 0.042, 0.055, 0.15, 14, colBiroteGold, { groundY: by });
    mbSalsa.addSphere(-0.12, by + 0.15, -0.04, 0.046, 0.032, 0.046, 6, 8, colLimeGreen, { groundY: by });
    mbSteel.addTube([[-0.12, by + 0.12, -0.04], [-0.07, by + 0.24, -0.01]], 0.006, 5, colRed, { groundY: by });

    // 3 Mexican glazed clay cazuelas (tomato salsa, fiery chile de arbol salsa, pickled onions)
    const cazuelas = [
      { x: 0.26, z: -0.58, r: 0.17, fill: colSalsaRed },
      { x: 0.28, z: -0.22, r: 0.14, fill: colRed },
      { x: 0.00, z: -0.04, r: 0.13, fill: colOnion },
    ];
    for (const cz of cazuelas) {
      mbWood.addLathe(
        cz.x, by, cz.z,
        [
          [cz.r * 0.65, 0.00],
          [cz.r * 0.96, 0.06],
          [cz.r * 1.04, 0.13],
          [cz.r * 0.92, 0.14],
          [cz.r * 0.85, 0.09],
          [0.00, 0.09],
        ],
        16,
        colClay,
        { groundY: by, aoStrength: 0.24 }
      );
      // Glossy salsa/topping surface inside cazuela
      mbSalsa.addCylinder(cz.x, by + 0.09, cz.z, cz.r * 0.86, cz.r * 0.86, 0.025, 14, cz.fill, {
        capBottom: false,
        groundY: by,
      });
    }

    childNodes.push(scene.addNode({ name: "Tejuino_Barrel_And_Salsa_Cazuelas", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Birote_Bread_And_Lime_Props (Birotes, tortas ahogadas, lime basket)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Birote_Bread_And_Lime_Props");
    const mbFood = grp.addPrimitive(matWoodClay, "birotes_and_limes");
    const mbSalsa = grp.addPrimitive(matPaint, "torta_salsa_and_plates");
    const mbSteel = grp.addPrimitive(matStainless, "juicer_and_shaker");

    // 6 crusty golden Guadalajara birote salado loaves stacked neatly inside vitrine upper & lower shelves
    const biroteCoords = [
      [-0.24, 1.36, 0.48], [0.00, 1.36, 0.48], [0.24, 1.36, 0.48],
      [-0.14, 1.44, 0.56], [0.14, 1.44, 0.56], [-0.20, 1.12, 0.52],
    ];
    for (const [bx, by, bz] of biroteCoords) {
      mbFood.addSphere(bx, by, bz, 0.085, 0.058, 0.19, 6, 10, colBiroteGold, { groundY: 1.06, aoStrength: 0.20 });
    }

    // Two plated tortas ahogadas drenched in glossy crimson tomato salsa on lower vitrine shelf
    for (const tx of [0.16, 0.34]) {
      mbSalsa.addCylinder(tx, 1.07, 0.54, 0.11, 0.13, 0.022, 12, colCream, { groundY: 1.06 });
      mbFood.addSphere(tx, 1.13, 0.54, 0.07, 0.048, 0.13, 6, 8, colBiroteGold, { groundY: 1.06 });
      mbSalsa.addSphere(tx, 1.15, 0.54, 0.068, 0.036, 0.11, 5, 8, colSalsaRed, { groundY: 1.06 });
    }

    // Woven basket heaped with fresh green Tapatío limes (X = 0.28, Z = -0.02)
    const lx = 0.34;
    const lz = -0.02;
    mbFood.addLathe(
      lx, 1.06, lz,
      [[0.10, 0.0], [0.14, 0.09], [0.15, 0.11], [0.13, 0.11], [0.09, 0.02]],
      12,
      colBiroteGold,
      { groundY: 1.06, aoStrength: 0.26 }
    );
    const limeOffs = [
      [0, 0.08, 0], [-0.05, 0.09, 0.04], [0.05, 0.09, 0.03],
      [-0.04, 0.09, -0.05], [0.04, 0.09, -0.04], [0.01, 0.13, 0.01], [-0.03, 0.12, -0.01],
    ];
    for (const [ox, oy, oz] of limeOffs) {
      mbFood.addSphere(lx + ox, 1.06 + oy, lz + oz, 0.036, 0.032, 0.036, 5, 7, colLimeGreen, { groundY: 1.06 });
    }

    // Metal salt shaker & hand lime squeezer on counter
    mbSteel.addCylinder(0.08, 1.06, -0.34, 0.024, 0.022, 0.10, 8, colSteel, { groundY: 1.06 });
    mbSteel.addTube([[0.02, 1.08, -0.52], [0.16, 1.09, -0.44]], 0.014, 5, colSteel, { groundY: 1.06 });

    childNodes.push(scene.addNode({ name: "Birote_Bread_And_Lime_Props", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Striped_Canopy_Roof_And_Poles (4 corner poles, striped red/white tarp, bulb)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Striped_Canopy_Roof_And_Poles");
    const mbPoles = grp.addPrimitive(matStainless, "canopy_telescoping_poles");
    const mbTarp = grp.addPrimitive(matPaint, "striped_awning_tarp");
    const mbGlow = grp.addPrimitive(matGlow, "hanging_vendor_bulb");

    const poleTopY = 2.08;
    const ridgeY = 2.32;
    const px = 0.54;
    const pz = 0.88;

    // 4 telescoping corner steel canopy poles + perimeter top frame
    for (const [x, z] of [[-px, -pz], [px, -pz], [px, pz], [-px, pz]]) {
      mbPoles.addCylinder(x, 0.98, z, 0.018, 0.016, poleTopY - 0.98, 6, colSteel, { groundY: 0.98 });
    }
    mbPoles.addTube([[-px, poleTopY, -pz], [px, poleTopY, -pz], [px, poleTopY, pz], [-px, poleTopY, pz], [-px, poleTopY, -pz]], 0.016, 5, colSteel, {
      groundY: 1.8,
    });
    mbPoles.addTube([[0, ridgeY, -pz - 0.12], [0, ridgeY, pz + 0.12]], 0.018, 5, colSteel, { groundY: 2.0 });

    // Pitched red-and-ivory striped vinyl canopy awning (10 stripes along Z)
    const overhangX = 0.70;
    const zMin = -1.06;
    const zMax = 1.08;
    const stripes = 10;
    for (let s = 0; s < stripes; s++) {
      const za = zMin + ((zMax - zMin) * s) / stripes;
      const zb = zMin + ((zMax - zMin) * (s + 1)) / stripes;
      const col = s % 2 === 0 ? colRed : colCream;

      // Left & right pitched roof panels
      mbTarp.addFlatQuad([0, ridgeY, za], [0, ridgeY, zb], [overhangX, poleTopY - 0.04, zb], [overhangX, poleTopY - 0.04, za], col, {
        groundY: 1.8,
        aoStrength: 0.16,
      });
      mbTarp.addFlatQuad([0, ridgeY, zb], [0, ridgeY, za], [-overhangX, poleTopY - 0.04, za], [-overhangX, poleTopY - 0.04, zb], col, {
        groundY: 1.8,
        aoStrength: 0.16,
      });

      // Scalloped hanging awning valance flaps along both sides
      for (const side of [-1, 1]) {
        mbTarp.addBox(side * overhangX, poleTopY - 0.14, (za + zb) * 0.5, 0.02, 0.20, (zb - za) * 0.94, col, {
          groundY: 1.8,
          aoStrength: 0.16,
        });
      }
    }

    // Front & rear triangular gable flaps + warm hanging incandescent evening bulb
    mbTarp.addFlatQuad([-overhangX, poleTopY - 0.04, zMax], [overhangX, poleTopY - 0.04, zMax], [0.02, ridgeY, zMax], [-0.02, ridgeY, zMax], colRed, {
      groundY: 1.8,
    });
    mbTarp.addFlatQuad([overhangX, poleTopY - 0.04, zMin], [-overhangX, poleTopY - 0.04, zMin], [-0.02, ridgeY, zMin], [0.02, ridgeY, zMin], colRed, {
      groundY: 1.8,
    });

    mbPoles.addCylinder(0, 1.98, 0.0, 0.008, 0.008, 0.34, 4, colDarkMetal, { groundY: 1.8 });
    mbGlow.addSphere(0, 1.93, 0.0, 0.055, 0.072, 0.055, 6, 8, colAmber, { groundY: 1.8, aoStrength: 0.04 });

    childNodes.push(scene.addNode({ name: "Striped_Canopy_Roof_And_Poles", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "CarritoTejuino_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V05",
      specialty: "Tejuino con nieve de limón y Tortas Ahogadas",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V05",
    title: "Carrito de Tejuino y Tortas Ahogadas",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "V05_carrito_tejuino_tortas_ahogadas.glb",
    builderScript: "build_V05.mjs",
    lat: 20.67686,
    lon: -103.34592,
    catedralOffsetM: [164.3, 0.0, -15.5],
    yawDeg: 0.0,
    dimensionsM: { widthX: 1.4, heightY: 2.35, depthZ: 2.4 },
    uiAccentHex: "#FF6B00",
    parts: [
      "CarritoTejuino_Root",
      "Tubular_Frame_And_Spoked_Wheels",
      "Stainless_Counter_And_Glass_Case",
      "Tejuino_Barrel_And_Salsa_Cazuelas",
      "Birote_Bread_And_Lime_Props",
      "Striped_Canopy_Roof_And_Poles",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V05_carrito_tejuino_tortas_ahogadas.glb:", JSON.stringify(stats));
}

buildCarritoTejuino();
