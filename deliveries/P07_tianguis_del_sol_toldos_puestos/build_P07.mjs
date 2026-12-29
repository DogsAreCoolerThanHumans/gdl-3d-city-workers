#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P07 — Tianguis del Sol Toldos y Puestos Modulares
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Authentic Zapopan Tianguis del Sol street-market cluster (14 x 8 m, 3 modular stalls):
 *   - Steel_Canopy_Frames: 3 Welded tubular steel snap-frame market bays resting cleanly at
 *     Y = 0.000 m with corner gussets, overhead hanging garment/spice rails & guy-line weights
 *   - Taut_Warm_Tarp_Roofs: Iconic Guadalajara pitched & catenary-draped warm market tarps
 *     (terracotta, marigold amber, & olive-jade) with scalloped valance fringes & tie-down cords
 *   - Folding_Table_Counters: 6 Slatted wooden trestle folding tables draped in colorful oilcloth
 *     tablecloths forming an inviting L-shaped & central market aisle
 *   - Produce_Baskets_And_Crates: Woven chiquihuite baskets, slatted wood huacales brimming with
 *     oranges, limes, tomatoes, mangoes, avocados, & hanging dried-chile / spice bags
 *   - Market_Stools_And_Signage: Stackable plastic vendor stools, hanging cardboard hand-lettered
 *     price signs, hanging spring produce scales, & warm dusk market bulbs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P07_tianguis_del_sol_toldos_puestos.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildTianguisDelSol() {
  const scene = new GltfSceneBuilder("P07_Tianguis_Del_Sol_Toldos_Puestos");

  const matSteel = scene.addMaterial("Tubular_Acero_Tianguis", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.42,
  });
  const matTarp = scene.addMaterial("Lonas_Calidas_Tianguis", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matWood = scene.addMaterial("Huacales_Mesas_Madera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matProduce = scene.addMaterial("Frutas_Y_Especias_Tianguis", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.56,
  });
  const matGlow = scene.addMaterial("Focos_Calidos_Tianguis", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colOrange = hexToLinear("#D96B27");
  const colAmber = hexToLinear("#E6B44C");
  const colTerracotta = hexToLinear("#C84B31");
  const colSteelDark = hexToLinear("#5E564E");
  const colJade = hexToLinear("#2D6A4F");
  const colCream = hexToLinear("#F4E5CE");
  const colWood = hexToLinear("#8C5E36");
  const colLime = hexToLinear("#4D8C3A");

  const childNodes = [];
  // 3 Modular 4.2 x 6.4 m Tianguis stalls arrayed side-by-side at X = -4.5, 0.0, +4.5 m
  const stallXs = [-4.5, 0.0, 4.5];
  const stallW = 4.1;
  const stallD = 6.6;
  const eaveY = 2.42;
  const ridgeY = 3.25;

  // -------------------------------------------------------------------------
  // 1. Steel_Canopy_Frames (3 interlocking tubular snap-frame Tianguis bays)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Steel_Canopy_Frames");
    const mb = grp.addPrimitive(matSteel, "tianguis_tubular_frames");

    for (const sx of stallXs) {
      const x0 = sx - stallW * 0.5, x1 = sx + stallW * 0.5;
      const z0 = -stallD * 0.5, z1 = stallD * 0.5;
      // 6 Vertical steel canopy legs with base foot plates grounded strictly at Y = 0.000 m
      for (const px of [x0, x1]) {
        for (const pz of [z0, 0.0, z1]) {
          mb.addCylinder(px, 0.0, pz, 0.08, 0.08, 0.025, 8, colSteelDark, { groundY: 0.0 });
          mb.addCylinder(px, 0.02, pz, 0.026, 0.024, eaveY - 0.02, 8, colSteelDark, { groundY: 0.0 });
        }
      }
      // Perimeter top eave tubes + central pitched ridge bar + 3 gable rafters
      mb.addTube([[x0, eaveY, z0], [x1, eaveY, z0], [x1, eaveY, z1], [x0, eaveY, z1], [x0, eaveY, z0]], 0.022, 6, colSteelDark, {
        groundY: 2.0,
      });
      mb.addTube([[sx, ridgeY, z0], [sx, ridgeY, z1]], 0.024, 6, colSteelDark, { groundY: 2.5 });
      for (const pz of [z0, 0.0, z1]) {
        mb.addTube([[x0, eaveY, pz], [sx, ridgeY, pz], [x1, eaveY, pz]], 0.020, 6, colSteelDark, { groundY: 2.2 });
      }
      // Overhead crossbars for hanging produce bags & price cards
      mb.addTube([[x0, eaveY - 0.16, 1.4], [x1, eaveY - 0.16, 1.4]], 0.016, 5, colSteelDark, { groundY: 2.0 });
      mb.addTube([[x0, eaveY - 0.16, -1.4], [x1, eaveY - 0.16, -1.4]], 0.016, 5, colSteelDark, { groundY: 2.0 });
    }

    childNodes.push(scene.addNode({ name: "Steel_Canopy_Frames", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Taut_Warm_Tarp_Roofs (Warm terracotta, amber & olive-jade market tarps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Taut_Warm_Tarp_Roofs");
    const mbTarp = grp.addPrimitive(matTarp, "tianguis_pitched_tarps");
    const mbCord = grp.addPrimitive(matSteel, "tarp_tie_down_cords");

    const tarpCols = [colTerracotta, colAmber, colJade];
    for (let i = 0; i < stallXs.length; i++) {
      const sx = stallXs[i];
      const col = tarpCols[i];
      const x0 = sx - stallW * 0.54, x1 = sx + stallW * 0.54;
      const z0 = -stallD * 0.54, z1 = stallD * 0.54;

      // Subdivided gently sagging taut canvas roof pitches (6 strips along Z for organic fabric feel)
      const strips = 6;
      for (let s = 0; s < strips; s++) {
        const za = z0 + ((z1 - z0) * s) / strips;
        const zb = z0 + ((z1 - z0) * (s + 1)) / strips;
        const sagA = 0.06 * Math.sin((Math.PI * s) / strips);
        const sagB = 0.06 * Math.sin((Math.PI * (s + 1)) / strips);
        const cStrip = s % 2 === 0 ? col : shadeColor(col, 0.94);

        mbTarp.addFlatQuad([sx, ridgeY, za], [sx, ridgeY, zb], [x1, eaveY - 0.06 - sagB, zb], [x1, eaveY - 0.06 - sagA, za], cStrip, {
          groundY: 2.0,
          aoStrength: 0.16,
        });
        mbTarp.addFlatQuad([sx, ridgeY, zb], [sx, ridgeY, za], [x0, eaveY - 0.06 - sagA, za], [x0, eaveY - 0.06 - sagB, zb], cStrip, {
          groundY: 2.0,
          aoStrength: 0.16,
        });
      }
      // Hanging scalloped front & rear awning valances
      for (const fz of [z0, z1]) {
        mbTarp.addBox(sx, eaveY - 0.22, fz, stallW * 1.06, 0.34, 0.025, shadeColor(col, 0.88), { groundY: 2.0 });
      }
      // Rear sun-shade backdrop tarp skirt on back edge (-Z)
      mbTarp.addBox(sx, 1.38, z0, stallW * 0.98, 1.95, 0.025, shadeColor(colCream, 0.94), { groundY: 0.0, aoStrength: 0.24 });
      // Corner elastic bungee cords tying tarp down to steel posts
      for (const cx of [x0 + 0.08, x1 - 0.08]) {
        mbCord.addTube([[cx, eaveY - 0.08, z1], [cx, 1.65, z1 - 0.12]], 0.010, 4, colOrange, { groundY: 1.5 });
      }
    }

    childNodes.push(scene.addNode({ name: "Taut_Warm_Tarp_Roofs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Folding_Table_Counters (6 wooden trestle tables draped in oilcloth)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Folding_Table_Counters");
    const mbWood = grp.addPrimitive(matWood, "wooden_trestle_tables");
    const mbCloth = grp.addPrimitive(matTarp, "oilcloth_table_drapes");

    const clothCols = [colCream, colOrange, colAmber];
    for (let i = 0; i < stallXs.length; i++) {
      const sx = stallXs[i];
      // Two folding market tables per stall (front counter at Z = +1.4 m, rear display at Z = -1.6 m)
      for (const tz of [-1.65, 1.45]) {
        // Wooden tabletop plank slab at Y = 0.82 m
        mbWood.addBox(sx, 0.82, tz, 3.25, 0.05, 1.05, colWood, { groundY: 0.0, aoStrength: 0.24 });
        // Folding wooden X-trestle legs resting strictly at Y = 0.000 m
        for (const lx of [-1.25, 0.0, 1.25]) {
          mbWood.addTube([[sx + lx, 0.026, tz - 0.42], [sx + lx, 0.80, tz + 0.42]], 0.026, 6, colWood, { groundY: 0.0 });
          mbWood.addTube([[sx + lx, 0.026, tz + 0.42], [sx + lx, 0.80, tz - 0.42]], 0.026, 6, colWood, { groundY: 0.0 });
        }
        // Draped colorful Mexican oilcloth runner hanging neatly over table front & ends
        mbCloth.addBox(sx, 0.855, tz, 3.30, 0.02, 1.08, clothCols[(i + (tz > 0 ? 1 : 0)) % 3], { groundY: 0.8 });
        mbCloth.addBox(sx, 0.56, tz + 0.54, 3.30, 0.58, 0.02, clothCols[(i + (tz > 0 ? 1 : 0)) % 3], { groundY: 0.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Folding_Table_Counters", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Produce_Baskets_And_Crates (Chiquihuites, huacales, fruits & spice bags!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Produce_Baskets_And_Crates");
    const mbWood = grp.addPrimitive(matWood, "huacal_crates_and_baskets");
    const mbFruit = grp.addPrimitive(matProduce, "heaped_tianguis_produce");

    const produceCols = [colOrange, colLime, colTerracotta, colAmber, colJade];

    for (let i = 0; i < stallXs.length; i++) {
      const sx = stallXs[i];
      // 4 Slatted wooden huacal produce crates overflowing with fruit on front table
      for (let c = 0; c < 4; c++) {
        const cx = sx - 1.14 + c * 0.76;
        const cz = 1.45;
        const pCol = produceCols[(i * 2 + c) % produceCols.length];
        // Wooden crate box
        mbWood.addBox(cx, 0.99, cz, 0.62, 0.24, 0.48, colWood, { groundY: 0.86, aoStrength: 0.26 });
        // Heaped pyramid of 9 sculpted fruits/produce inside each crate!
        for (let f = 0; f < 9; f++) {
          const fx = cx - 0.18 + (f % 3) * 0.18;
          const fz = cz - 0.12 + Math.floor(f / 3) * 0.12;
          const fy = 1.13 + (f === 4 ? 0.08 : 0.0);
          mbFruit.addSphere(fx, fy, fz, 0.075, 0.072, 0.075, 5, 7, pCol, { groundY: 0.86 });
        }
      }

      // 3 Woven circular chiquihuite baskets sitting on ground in front of each stall (Y = 0.000 m)
      for (let b = -1; b <= 1; b++) {
        const bx = sx + b * 0.96;
        const bz = 2.48;
        mbWood.addLathe(bx, 0.0, bz, [[0.22, 0.0], [0.32, 0.34], [0.33, 0.38], [0.29, 0.38], [0.21, 0.04]], 14, colAmber, {
          groundY: 0.0,
          aoStrength: 0.30,
        });
        for (let k = 0; k < 5; k++) {
          const a = (TAU * k) / 5;
          mbFruit.addSphere(bx + 0.11 * Math.cos(a), 0.38, bz + 0.11 * Math.sin(a), 0.085, 0.08, 0.085, 5, 7, produceCols[(i + k) % produceCols.length], {
            groundY: 0.0,
          });
        }
      }

      // 5 Hanging translucent dried-chile, jamaica & spice bags dangling from overhead stall rail!
      for (let h = -2; h <= 2; h++) {
        const hx = sx + h * 0.62;
        mbFruit.addSphere(hx, 2.02, 1.40, 0.12, 0.18, 0.10, 6, 8, produceCols[(i + Math.abs(h)) % produceCols.length], { groundY: 1.8 });
        mbWood.addCylinder(hx, 2.18, 1.40, 0.01, 0.01, 0.12, 4, colCream, { groundY: 2.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Produce_Baskets_And_Crates", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Market_Stools_And_Signage (Stools, hanging scales, price cards & bulbs)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Market_Stools_And_Signage");
    const mbProp = grp.addPrimitive(matProduce, "market_stools_and_signs");
    const mbSteel = grp.addPrimitive(matSteel, "hanging_scales_cords");
    const mbGlow = grp.addPrimitive(matGlow, "tianguis_warm_bulbs");

    for (let i = 0; i < stallXs.length; i++) {
      const sx = stallXs[i];
      // 2 Vendor molded plastic stools tucked behind each stall counter (Y = 0.000 m)
      for (const ox of [-0.95, 0.95]) {
        const px = sx + ox, pz = 0.15;
        const sCol = ox < 0 ? colTerracotta : colJade;
        mbProp.addBox(px, 0.45, pz, 0.34, 0.05, 0.34, sCol, { groundY: 0.0 });
        for (const [dx, dz] of [[-0.14, -0.14], [0.14, -0.14], [0.14, 0.14], [-0.14, 0.14]]) {
          mbProp.addCylinder(px + dx, 0.0, pz + dz, 0.022, 0.020, 0.44, 6, shadeColor(sCol, 0.90), { groundY: 0.0 });
        }
      }

      // Classic hanging mechanical spring produce scale (báscula de reloj) + hanging price placard
      mbSteel.addCylinder(sx - 1.45, 1.92, 1.40, 0.01, 0.01, 0.38, 4, colSteelDark, { groundY: 1.8 });
      mbSteel.addCylinder(sx - 1.45, 1.84, 1.40, 0.12, 0.12, 0.06, 12, colCream, { groundY: 1.8 });
      mbSteel.addLathe(sx - 1.45, 1.46, 1.40, [[0.18, 0.0], [0.22, 0.05], [0.19, 0.06], [0.16, 0.02]], 12, colSteelDark, { groundY: 1.4 });
      // Bright yellow-amber cardboard Tianguis price sign hanging above counter
      mbProp.addBox(sx + 0.65, 2.02, 1.40, 0.64, 0.38, 0.025, colAmber, { groundY: 1.8 });
      mbProp.addBox(sx + 0.65, 2.06, 1.42, 0.48, 0.12, 0.015, colTerracotta, { groundY: 1.8 });

      // Warm hanging dusk bulb illuminating each Tianguis bay
      mbSteel.addCylinder(sx, 2.55, 0.0, 0.008, 0.008, 0.68, 4, colSteelDark, { groundY: 2.4 });
      mbGlow.addSphere(sx, 2.50, 0.0, 0.065, 0.085, 0.065, 7, 10, colAmber, { groundY: 2.4, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Market_Stools_And_Signage", mesh: grp.index }));
  }

  scene.addNode({
    name: "Tianguis_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P07",
      location: "Tianguis del Sol, Zapopan",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P07",
    title: "Tianguis del Sol Toldos y Puestos Modulares",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P07_tianguis_del_sol_toldos_puestos.glb",
    builderScript: "build_P07.mjs",
    lat: 20.654,
    lon: -103.4045,
    catedralOffsetM: [-5926.0, 0.0, 2515.4],
    yawDeg: 0.0,
    dimensionsM: { widthX: 14.0, heightY: 3.4, depthZ: 8.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "Tianguis_Root",
      "Steel_Canopy_Frames",
      "Taut_Warm_Tarp_Roofs",
      "Folding_Table_Counters",
      "Produce_Baskets_And_Crates",
      "Market_Stools_And_Signage",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P07_tianguis_del_sol_toldos_puestos.glb:", JSON.stringify(stats));
}

buildTianguisDelSol();
