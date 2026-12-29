#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: I62 — Walkable Oxxo Interior — Hot-Dog Roller & Caja 2 Cerrada
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I62_interior_oxxo_caja2_cerrada.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildOxxoInterior() {
  const scene = new GltfSceneBuilder("I62_Walkable_Oxxo_Interior_Caja2_Cerrada");

  const matConc = scene.addMaterial("Banqueta_Y_Piso_Oxxo", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.56 });
  const matWall = scene.addMaterial("Muros_Fachada_Oxxo", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.74 });
  const matRed = scene.addMaterial("Rojo_Marquesina_Oxxo", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.34 });
  const matSteel = scene.addMaterial("Estantes_Rodillos_Inox", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.26 });
  const matProduct = scene.addMaterial("Productos_Snacks_Bebidas", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.08, roughnessFactor: 0.44 });
  const matGlass = scene.addMaterial("Cristal_Vitrina_Puertas_Oxxo", { baseColorFactor: [0.88, 0.88, 0.84, 0.38], metallicFactor: 0.18, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Iluminacion_OLED_Calida_Oxxo", { baseColorFactor: [1, 0.92, 0.68, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.68, 0.20] });

  const colRed = hexToLinear("#C4261E");
  const colYellow = hexToLinear("#F0B429");
  const colOrange = hexToLinear("#FF6B00");
  const colCream = hexToLinear("#EFE9DF");
  const colTile = hexToLinear("#E2DBD0");
  const colDark = hexToLinear("#2E2B28");
  const colSteel = hexToLinear("#D4D0C8");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colGold = hexToLinear("#D8914E");

  const childNodes = [];
  // Dimensions: 18 x 20 m (-9..+9 X, -8..+12 Z), building envelope X in [-8.2..+8.2], Z in [-7.6..+8.0], height 4.6 m
  // OPEN walkable entrance_main strictly at localX = 0.0, localZ = 8.0, widthM = 2.8, heightM = 3.4! (Zero Ghost Walls!)

  // 1. walkable_floor_slab (0.16m raised street sidewalk apron + checkerboard walkable store floor, Y=0.000)
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const mbConc = grp.addPrimitive(matConc, "oxxo_sidewalk_and_interior_floor");
    const mbTact = grp.addPrimitive(matGlow, "sidewalk_tactile_strip");

    // Street asphalt apron + 0.16m raised banqueta across front (+Z = 8.0..12.0 m)
    mbConc.addBox(0, 0.02, 10.6, 18.0, 0.04, 2.8, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.08, 0.8, 17.6, 0.16, 17.6, colTile, { groundY: 0.0, aoStrength: 0.24 });
    mbConc.addBox(0, 0.085, 9.65, 17.8, 0.17, 0.28, colCream, { groundY: 0.0 });
    // Flush wheelchair ramp leading straight to entrance_main
    mbConc.addFlatQuad([-1.6, 0.04, 10.9], [1.6, 0.04, 10.9], [1.6, 0.168, 9.5], [-1.6, 0.168, 9.5], colCream, { groundY: 0.0 });
    mbTact.addBox(0, 0.168, 9.2, 2.8, 0.02, 0.55, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    // Interior glossy terrazzo tile grid inside walkable store (X in [-8..+8], Z in [-7.4..+7.8])
    for (let ix = -7; ix <= 7; ix++) {
      for (let iz = -7; iz <= 7; iz++) {
        mbConc.addBox(ix * 1.04, 0.17, iz * 1.02, 1.0, 0.02, 0.98, (Math.abs(ix) + Math.abs(iz)) % 2 === 0 ? colCream : colTile, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // 2. primary_structure (Full hollow walkable convenience store shell — front +Z wall OPEN between X = -1.5..+1.5, Y = 0.16..3.60!)
  {
    const grp = scene.createMeshGroup("primary_structure");
    const mbWall = grp.addPrimitive(matWall, "oxxo_envelope_walls_roof");
    const mbGlass = grp.addPrimitive(matGlass, "oxxo_storefront_windows");
    const mbSteel = grp.addPrimitive(matSteel, "window_mullions_and_roof_hvac");

    // Back wall (-7.6 Z), West wall (-8.2 X), East wall (+8.2 X)
    mbWall.addBox(0, 2.36, -7.6, 16.6, 4.4, 0.36, colCream, { groundY: 0.16 });
    mbWall.addBox(-8.2, 2.36, 0.2, 0.36, 4.4, 15.8, colCream, { groundY: 0.16 });
    mbWall.addBox(8.2, 2.36, 0.2, 0.36, 4.4, 15.8, colCream, { groundY: 0.16 });
    // Front (+8.0 Z) flanking glass curtain-wall bays + masonry knee walls LEFT (-8.2..-1.5) & RIGHT (+1.5..+8.2) — ZERO wall in [-1.5..+1.5]!
    for (const [cx, w] of [[-4.85, 6.7], [4.85, 6.7]]) {
      mbWall.addBox(cx, 0.56, 8.0, w, 0.80, 0.30, colCream, { groundY: 0.16 });
      mbGlass.addBox(cx, 2.28, 8.0, w - 0.3, 2.64, 0.06, [0.88, 0.88, 0.84, 0.34], { groundY: 0.96 });
      mbWall.addBox(cx, 4.08, 8.0, w, 0.96, 0.30, colCream, { groundY: 3.6 });
      for (let m = -2; m <= 2; m++) mbSteel.addBox(cx + m * 1.5, 2.28, 8.0, 0.08, 2.68, 0.14, colDark, { groundY: 0.96 });
    }
    // Over-door transom beam strictly ABOVE Y = 3.58 m (leaves full 3.4m walkable clearance!)
    mbWall.addBox(0, 4.08, 8.0, 3.0, 0.96, 0.32, colCream, { groundY: 3.6 });
    // Roof slab, waterproof terracotta azotea & rooftop condensers/parapets
    mbWall.addBox(0, 4.56, 0.2, 16.8, 0.28, 16.0, colRed, { groundY: 4.4 });
    for (const sz of [-7.65, 8.05]) mbWall.addBox(0, 5.05, sz, 16.8, 0.72, 0.28, colCream, { groundY: 4.6 });
    for (const sx of [-8.25, 8.25]) mbWall.addBox(sx, 5.05, 0.2, 0.28, 0.72, 15.8, colCream, { groundY: 4.6 });
    for (const hx of [-4.5, 0.0, 4.5]) {
      mbSteel.addBox(hx, 5.15, -4.2, 1.8, 0.92, 1.3, colSteel, { groundY: 4.7 });
      mbSteel.addRing(hx, 5.64, -4.2, 0.32, 0.44, 0.06, 20, colDark, { groundY: 5.5 });
    }
    childNodes.push(scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // 3. entrance_main (100% OPEN 2.8m x 3.4m street-aligned sliding doorway frame + retracted glass panels!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSteel = grp.addPrimitive(matSteel, "entrance_main_portal_frame");
    const mbGlass = grp.addPrimitive(matGlass, "retracted_sliding_doors");
    const mbRed = grp.addPrimitive(matRed, "welcome_mat_and_header");

    // Left & right doorway jambs at X = ±1.45 m, Z = 8.0 m, top lintel at Y = 3.58 m — interior space [-1.4..+1.4] is 100% OPEN!
    for (const sx of [-1.46, 1.46]) mbSteel.addBox(sx, 1.88, 8.0, 0.14, 3.42, 0.26, colDark, { groundY: 0.16 });
    mbSteel.addBox(0, 3.58, 8.0, 3.06, 0.14, 0.28, colDark, { groundY: 3.5 });
    // Retracted open automatic glass door leaves tucked outside the 2.8m walk opening
    for (const sx of [-2.18, 2.18]) mbGlass.addBox(sx, 1.84, 7.82, 1.35, 3.30, 0.05, [0.90, 0.90, 0.86, 0.42], { groundY: 0.16 });
    mbRed.addBox(0, 0.175, 7.85, 2.65, 0.02, 1.15, colDark, { groundY: 0.16 }); // Flush entrance mat
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 4. architectural_canopy (Iconic red-yellow-orange Oxxo cantilevered fascia canopy!)
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const mbRed = grp.addPrimitive(matRed, "oxxo_striped_canopy_fascia");
    const mbSteel = grp.addPrimitive(matSteel, "canopy_columns_and_bollards");

    mbRed.addBox(0, 4.10, 8.95, 17.6, 0.56, 2.1, colRed, { groundY: 3.8 });
    mbRed.addBox(0, 4.46, 9.02, 17.7, 0.22, 2.16, colYellow, { groundY: 4.3 });
    mbRed.addBox(0, 3.74, 9.02, 17.7, 0.16, 2.16, colOrange, { groundY: 3.6 });
    for (const bx of [-7.8, -4.6, -2.0, 2.0, 4.6, 7.8]) {
      mbSteel.addLathe(bx, 0.16, 9.40, [[0.11, 0.0], [0.11, 0.12], [0.09, 0.88], [0.0, 0.95]], 20, colYellow, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // 5. interior_furniture_or_facade (Checkout with Caja 1 Open & Caja 2 Cerrada, Vikingo Hot-Dog Roller, Andatti Coffee Bar, Coolers & 4 Stocked Snack Gondolas!)
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const mbSteel = grp.addPrimitive(matSteel, "counters_gondolas_coolers");
    const mbProd = grp.addPrimitive(matProduct, "stocked_bottles_snacks_hotdogs");
    const mbRed = grp.addPrimitive(matRed, "caja2_cerrada_signage_andatti");

    // 5a. Iconic Checkout Counter along West wall (-5.6 X, Z = +1.0..+6.4 m) with CAJA 1 (OPEN) & CAJA 2 ("CERRADA" plaque!)
    mbSteel.addBox(-5.6, 0.66, 3.6, 1.05, 0.98, 5.4, colCream, { groundY: 0.16 });
    mbRed.addBox(-5.05, 0.66, 3.6, 0.08, 0.92, 5.3, colRed, { groundY: 0.16 });
    // Caja 1 POS register & scanner (Z = +4.8) + Caja 2 POS register with bold red/yellow "CAJA 2 CERRADA" cone/sign (Z = +2.2)!
    for (const [cz, closed] of [[4.8, false], [2.2, true]]) {
      mbSteel.addBox(-5.55, 1.32, cz, 0.44, 0.34, 0.48, colDark, { groundY: 1.15 });
      mbRed.addBox(-5.55, 1.72, cz, 0.08, 0.36, 0.56, closed ? colRed : colJade, { groundY: 1.5 });
      if (closed) {
        mbRed.addLathe(-5.30, 1.16, cz, [[0.14, 0.0], [0.03, 0.42], [0.0, 0.44]], 18, colOrange, { groundY: 1.15 });
      }
    }

    // 5b. Hot-Dog Vikingo Stainless Roller Grill & Andatti Coffee Island along West-Rear (-5.8 X, Z = -6.0..-0.4 m)!
    mbSteel.addBox(-5.8, 0.66, -3.2, 1.15, 0.98, 5.4, colDark, { groundY: 0.16 });
    // 10 Rotating stainless steel hot-dog roller tubes + 14 sizzling Vikingo sausages + acrylic sneeze hood!
    for (let r = 0; r < 10; r++) {
      const rz = -1.8 + r * 0.09;
      mbSteel.addTube([[-6.18, 1.24, rz], [-5.38, 1.24, rz]], 0.018, 12, colSteel, { groundY: 1.2 });
      if (r < 9) {
        mbProd.addTube([[-6.05, 1.27, rz + 0.045], [-5.82, 1.27, rz + 0.045]], 0.022, 10, colRed, { groundY: 1.2 });
        mbProd.addTube([[-5.72, 1.27, rz + 0.045], [-5.48, 1.27, rz + 0.045]], 0.022, 10, colGold, { groundY: 1.2 });
      }
    }
    // 3 Andatti Espresso / Coffee & Cappuccino Dispensers + cup stacks
    for (const cz of [-4.8, -3.8, -2.8]) {
      mbSteel.addBox(-5.95, 1.56, cz, 0.56, 0.78, 0.52, colDark, { groundY: 1.15 });
      mbRed.addBox(-5.65, 1.72, cz, 0.06, 0.24, 0.42, colRed, { groundY: 1.5 });
      mbProd.addCylinder(-5.55, 1.16, cz + 0.36, 0.055, 0.065, 0.42, 16, colCream, { groundY: 1.15 });
    }

    // 5c. Rear Cold-Drink Refrigerator Wall (-6.8 Z, X = -4.5..+7.2 m) stocked with hundreds of soda/beer bottles!
    mbSteel.addBox(1.4, 1.48, -6.9, 12.2, 2.65, 1.05, colDark, { groundY: 0.16 });
    const drinkCols = [colRed, colJade, colOrange, colYellow, colGold, colCream];
    for (let bay = 0; bay < 10; bay++) {
      const bx = -4.0 + bay * 1.18;
      for (let sh = 0; sh < 5; sh++) {
        const sy = 0.48 + sh * 0.44;
        mbSteel.addBox(bx, sy, -6.75, 1.10, 0.03, 0.72, colSteel, { groundY: 0.4 });
        for (let b = 0; b < 7; b++) {
          const px = bx - 0.42 + b * 0.14;
          const col = drinkCols[(bay + sh + b) % drinkCols.length];
          mbProd.addCylinder(px, sy + 0.02, -6.58, 0.042, 0.032, 0.26, 12, col, { groundY: sy });
        }
      }
    }

    // 5d. 3 Double-Sided Center Snack & Grocery Gondola Aisles (leaving wide walkable aisles & clear entrance_main vista!)
    const gondolaXs = [-1.6, 2.2, 5.6];
    for (let g = 0; g < gondolaXs.length; g++) {
      const gx = gondolaXs[g];
      mbSteel.addBox(gx, 1.04, 0.2, 0.88, 1.76, 8.6, colCream, { groundY: 0.16 });
      for (let sh = 0; sh < 4; sh++) {
        const sy = 0.46 + sh * 0.38;
        for (const side of [-0.32, 0.32]) {
          for (let k = 0; k < 14; k++) {
            const pz = -3.8 + k * 0.58;
            const col = drinkCols[(g + sh + k) % drinkCols.length];
            mbProd.addSphere(gx + side, sy + 0.14, pz, 0.12, 0.13, 0.14, 10, 14, col, { groundY: sy });
          }
        }
      }
    }
    childNodes.push(scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // 6. warm_oled_lighting (Warm amber LED ceiling light strips, glowing Oxxo exterior sign & cooler uplights!)
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const mbGlow = grp.addPrimitive(matGlow, "warm_oled_ceiling_and_sign");
    for (const lx of [-5.2, -1.6, 2.0, 5.6]) {
      for (const lz of [-4.5, 0.2, 4.8]) {
        mbGlow.addBox(lx, 4.38, lz, 0.56, 0.08, 2.8, colAmber, { groundY: 4.2, aoStrength: 0.04 });
      }
    }
    // Glowing iconic exterior corner sign panel above canopy
    mbGlow.addBox(0, 4.10, 10.05, 5.8, 0.46, 0.12, colYellow, { groundY: 3.8, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "warm_oled_lighting", mesh: grp.index }));
  }

  scene.addNode({ name: "I62_Oxxo_Interior_Root", children: childNodes, isRoot: true, extras: { shardId: "I62", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I62", title: "Walkable Oxxo Interior — Hot-Dog Roller & Caja 2 Cerrada", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I62_interior_oxxo_caja2_cerrada.glb", builderScript: "build_I62.mjs",
    lat: 20.6752, lon: -103.4275, catedralOffsetM: [-8317.2, 0.0, 168.3], yawDeg: 0.0,
    dimensionsM: { widthX: 18.0, heightY: 5.7, depthZ: 20.0 }, uiAccentHex: "#FF6B00",
    parts: ["primary_structure", "entrance_main", "walkable_floor_slab", "architectural_canopy", "interior_furniture_or_facade", "warm_oled_lighting"],
    entrances: [{ id: "entrance_main", streetName: "Acceso Principal", side: "+Z", localX: 0.0, localZ: 8.0, widthM: 2.8, heightM: 3.4, hollowDepthM: 6.0 }],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I62_interior_oxxo_caja2_cerrada.glb:", JSON.stringify(stats));
}

buildOxxoInterior();
