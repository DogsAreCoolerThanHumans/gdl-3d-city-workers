#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I34 — Mercado San Juan de Dios Zona Birria y Tortas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I34_mercado_san_juan_de_dios_zona_birria_y_tortas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildMercadoBirriaTortas() {
  const scene = new GltfSceneBuilder("I34_Mercado_San_Juan_de_Dios_Zona_Birria_Tortas");

  const matTile = scene.addMaterial("Mosaico_Mercado_I34", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.56 });
  const matConc = scene.addMaterial("Concreto_Zohn_I34", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78, doubleSided: true });
  const matSteel = scene.addMaterial("Barras_Ollas_Inox_I34", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matStall = scene.addMaterial("Locales_Birria_Tortas_I34", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.52 });
  const matGlow = scene.addMaterial("Focos_Y_Menus_Ambar_I34", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colOchre = hexToLinear("#E6C79C");
  const colTerra = hexToLinear("#C8643C");
  const colCrimson = hexToLinear("#9E3B2B");
  const colDark = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colSteel = hexToLinear("#DCD8D0");
  const colIvory = hexToLinear("#F2E9DB");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m — Iconic Level-2 Mercado Libertad (San Juan de Dios) Birria, Tortas Ahogadas & Comida Corrida Hall!

  // 1. Walkable_Floor_Slab_Y0 (Checkered vintage Jalisco terrazzo market floor!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mb = grp.addPrimitive(matTile, "mercado_terrazzo_floor");
    mb.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colOchre, { groundY: 0.0 });
    for (let ix = -9; ix <= 9; ix++) {
      for (let iz = -8; iz <= 8; iz++) {
        mb.addBox(ix * 2.2, 0.248, iz * 2.1, 2.12, 0.02, 2.02, (Math.abs(ix) + Math.abs(iz)) % 2 === 0 ? colIvory : colOchre, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Perforated terracotta celosía market walls + wide 8m open corridors!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbConc = grp.addPrimitive(matConc, "mercado_perimeter_walls");
    for (const sx of [-21.6, 21.6]) mbConc.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colTerra, { groundY: 0.24 });
    for (const sz of [-18.6, 18.6]) {
      for (const sx of [-13.5, 13.5]) mbConc.addBox(sx, 6.8, sz, 16.2, 13.2, 0.8, colOchre, { groundY: 0.24 });
      mbConc.addBox(0, 10.0, sz, 11.0, 6.8, 0.8, colOchre, { groundY: 6.6 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (Flared modernist concrete Alejandro Zohn market columns!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbConc = grp.addPrimitive(matConc, "zohn_interior_columns");
    for (const sx of [-14.2, 14.2]) {
      for (let z = -15; z <= 15; z += 7.5) {
        mbConc.addCylinder(sx, 0.24, z, 0.38, 0.56, 10.8, 20, colIvory, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Surrounding Mercado Libertad upper handicraft walkway mezzanine + wide concrete market stairs!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbConc = grp.addPrimitive(matConc, "mercado_mezzanine_balconies");
    const mbSteel = grp.addPrimitive(matSteel, "mercado_guardrails_stairs");
    for (const sx of [-17.8, 17.8]) {
      mbConc.addBox(sx, 5.6, 0, 7.2, 0.38, 36.4, colOchre, { groundY: 5.4 });
      const rx = sx > 0 ? 14.3 : -14.3;
      mbSteel.addTube([[rx, 6.72, -18.0], [rx, 6.72, 18.0]], 0.044, 12, colOrange, { groundY: 6.5 });
      for (let z = -17; z <= 17; z += 1.4) mbSteel.addCylinder(rx, 5.78, z, 0.024, 0.024, 0.94, 8, colDark, { groundY: 5.7 });
    }
    for (const sx of [-12.2, 12.2]) {
      for (let st = 0; st < 20; st++) {
        const u = st / 20;
        mbConc.addBox(sx, 0.38 + u * 5.2, 15.0 - u * 10.0, 2.4, 0.24, 0.52, colIvory, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Iconic Alejandro Zohn undulating folded-shell concrete market vault!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbConc = grp.addPrimitive(matConc, "zohn_interior_folded_vault");
    const bays = 6, bayW = 42.0 / bays, segs = 12;
    for (let b = 0; b < bays; b++) {
      const xStart = -21.0 + b * bayW;
      for (let s = 0; s < segs; s++) {
        const u0 = s / segs, u1 = (s + 1) / segs;
        const x0 = xStart + bayW * u0, x1 = xStart + bayW * u1;
        const y0 = 10.6 + 2.9 * Math.sin(Math.PI * u0), y1 = 10.6 + 2.9 * Math.sin(Math.PI * u1);
        mbConc.addFlatQuad([x0, y0, -18.5], [x1, y1, -18.5], [x1, y1, 18.5], [x0, y0, 18.5], b % 2 === 0 ? colIvory : colOchre, { groundY: 10.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (8 Bustling Birria & Torta Ahogada Fondas with Stainless Counters, Steaming Birria Ollas, 64 Red/Orange Counter Stools & Tortilla Comales!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbStall = grp.addPrimitive(matStall, "birria_torta_stalls_and_stools");
    const mbSteel = grp.addPrimitive(matSteel, "stainless_counters_ollas_comales");
    const mbGlow = grp.addPrimitive(matGlow, "fonda_menu_lightboxes");

    // 2 Long rows of 4 Fondas each flanking the wide central walkable 5.4m food-court aisle (X = -7.6 & +7.6)!
    const stallCols = [colOrange, colCrimson, colJade, colTerra];
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const sx = sideIdx === 0 ? -7.4 : 7.4;
      const faceDir = sideIdx === 0 ? 1 : -1;
      for (let i = 0; i < 4; i++) {
        const sz = -11.5 + i * 7.6;
        const sCol = stallCols[(i + sideIdx) % 4];
        // Tiled fonda island kitchen core + stainless serving bar wrap + overhead colorful canopy sign!
        mbStall.addBox(sx, 0.72, sz, 3.6, 0.96, 5.4, sCol, { groundY: 0.24 });
        mbSteel.addBox(sx, 1.24, sz, 3.85, 0.08, 5.65, colSteel, { groundY: 1.2 });
        mbStall.addBox(sx, 3.35, sz, 4.1, 0.65, 5.8, sCol, { groundY: 3.0 });
        mbGlow.addBox(sx + faceDir * 2.08, 3.35, sz, 0.06, 0.44, 4.8, colAmber, { groundY: 3.0, aoStrength: 0.04 });
        for (const [dx, dz] of [[-1.8, -2.6], [1.8, -2.6], [1.8, 2.6], [-1.8, 2.6]]) mbSteel.addCylinder(sx + dx, 1.24, sz + dz, 0.06, 0.06, 1.85, 12, colSteel, { groundY: 1.2 });
        // 4 Huge steaming stainless birria & salsa pots + circular tortilla comal + ladle handles atop every stall!
        for (let p = 0; p < 4; p++) {
          const pz = sz - 1.8 + p * 1.2;
          mbSteel.addLathe(sx - faceDir * 0.4, 1.28, pz, [[0.24, 0.0], [0.27, 0.30], [0.23, 0.30], [0.23, 0.05]], 24, colSteel, { groundY: 1.28 });
          mbStall.addCylinder(sx - faceDir * 0.4, 1.50, pz, 0.22, 0.22, 0.03, 20, p % 2 === 0 ? colCrimson : colOrange, { groundY: 1.4 });
        }
        // 8 Iconic Round Chrome-and-Vinyl Mexican Market Counter Stools + steaming salsa bowls on every fonda!
        for (let st = 0; st < 8; st++) {
          const stz = sz - 2.45 + st * 0.70;
          const stx = sx + faceDir * 2.38;
          mbSteel.addCylinder(stx, 0.24, stz, 0.16, 0.04, 0.72, 22, colSteel, { groundY: 0.24 });
          mbStall.addCylinder(stx, 0.96, stz, 0.20, 0.20, 0.08, 26, st % 2 === 0 ? colCrimson : colOrange, { groundY: 0.9 });
          mbStall.addSphere(sx + faceDir * 1.65, 1.32, stz, 0.09, 0.07, 0.09, 10, 14, st % 2 === 0 ? colCrimson : colJade, { groundY: 1.2 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves (Hanging warm market pendant globes & glowing menu coves!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbSteel = grp.addPrimitive(matSteel, "market_pendant_cords");
    const mbGlow = grp.addPrimitive(matGlow, "market_pendant_globes");
    for (const px of [-7.4, 0.0, 7.4]) {
      for (let z = -14; z <= 14; z += 4.0) {
        mbSteel.addCylinder(px, 6.4, z, 0.02, 0.02, 4.2, 8, colDark, { groundY: 6.4 });
        mbGlow.addSphere(px, 6.25, z, 0.24, 0.26, 0.24, 14, 18, colAmber, { groundY: 6.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I34_Root", children: childNodes, isRoot: true, extras: { shardId: "I34", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I34", title: "Mercado San Juan de Dios Zona Birria y Tortas", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I34_mercado_san_juan_de_dios_zona_birria_y_tortas.glb", builderScript: "build_I34.mjs",
    lat: 20.6752, lon: -103.3392, catedralOffsetM: [862.9, 0.0, 168.3], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#FF6B00",
    parts: ["I34_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I34_mercado_san_juan_de_dios_zona_birria_y_tortas.glb:", JSON.stringify(stats));
}

buildMercadoBirriaTortas();
