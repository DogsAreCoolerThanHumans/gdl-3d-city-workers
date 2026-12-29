#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I29 — Estación SITEUR Periférico Belenes L3 Andenes
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I29_estacion_siteur_periferico_belenes_l3_andenes.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildSiteurBelenesL3() {
  const scene = new GltfSceneBuilder("I29_Estacion_SITEUR_Periferico_Belenes_L3");

  const matConc = scene.addMaterial("Concreto_Andenes_L3_I29", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72 });
  const matSteel = scene.addMaterial("Acero_Boveda_SITEUR_I29", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matAccent = scene.addMaterial("Naranja_SITEUR_L3_I29", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.36 });
  const matGlass = scene.addMaterial("Cristal_Anden_L3_I29", { baseColorFactor: [0.86, 0.88, 0.84, 0.42], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Iluminacion_Anden_Ambar_I29", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#D9D4CC");
  const colMid = hexToLinear("#8A847C");
  const colDark = hexToLinear("#4A4642");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m (-22..+22 X, 0..13.8 Y, -19..+19 Z) — Twin side L3 boarding platforms flanking central sunken viaduct trackway!

  // 1. Walkable_Floor_Slab_Y0 (0.00m grounded walkable concourse & twin side L3 boarding platforms + tactile tiles!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mbConc = grp.addPrimitive(matConc, "belenes_walkable_platforms");
    const mbGlow = grp.addPrimitive(matGlow, "belenes_tactile_warning_strips");
    const mbSteel = grp.addPrimitive(matSteel, "l3_steel_rails_and_sleepers");

    mbConc.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colMid, { groundY: 0.0 });
    // Twin raised boarding platforms along North (-19..-6 Z) & South (+6..+19 Z), plus central twin light-rail tracks (-5..+5 Z)!
    for (const sz of [-12.5, 12.5]) {
      mbConc.addBox(0, 0.36, sz, 43.2, 0.24, 12.6, colLight, { groundY: 0.24 });
      const edgeZ = sz > 0 ? 6.6 : -6.6;
      mbGlow.addBox(0, 0.49, edgeZ, 42.4, 0.02, 0.65, colAmber, { groundY: 0.48, aoStrength: 0.08 });
      for (let x = -20; x <= 20; x += 0.65) mbGlow.addCylinder(x, 0.50, edgeZ, 0.030, 0.024, 0.016, 10, colOrange, { groundY: 0.48 });
    }
    // Twin standard-gauge L3 steel running rails & concrete sleepers down the central viaduct!
    for (const rz of [-3.4, -1.9, 1.9, 3.4]) mbSteel.addBox(0, 0.30, rz, 43.6, 0.12, 0.09, colDark, { groundY: 0.24 });
    for (let x = -21; x <= 21; x += 0.95) mbConc.addBox(x, 0.25, 0, 0.28, 0.08, 9.2, colDark, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Panoramic glazed perimeter walls with wide 6m unobstructed open portals on East/West/South!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbConc = grp.addPrimitive(matConc, "station_low_parapets");
    const mbGlass = grp.addPrimitive(matGlass, "station_perimeter_glazing");
    const mbSteel = grp.addPrimitive(matSteel, "station_glazing_mullions");

    for (const sz of [-18.6, 18.6]) {
      for (const [cx, w] of [[-13.5, 16.0], [13.5, 16.0]]) {
        mbConc.addBox(cx, 1.0, sz, w, 1.1, 0.36, colMid, { groundY: 0.48 });
        mbGlass.addBox(cx, 4.4, sz, w - 0.3, 5.6, 0.08, [0.86, 0.88, 0.84, 0.36], { groundY: 1.5 });
        for (let m = -3; m <= 3; m++) mbSteel.addBox(cx + m * 2.4, 4.4, sz, 0.14, 5.8, 0.24, colDark, { groundY: 1.5 });
      }
      // Open unobstructed 11m central portal frame at X in [-5.5..+5.5]
      mbSteel.addBox(0, 5.2, sz, 11.4, 0.36, 0.42, colOrange, { groundY: 5.0 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (14 Monumental L3 curved steel Y-frame portal columns + overhead catenary gantries!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbSteel = grp.addPrimitive(matSteel, "l3_structural_y_columns");
    const mbAcc = grp.addPrimitive(matAccent, "l3_catenary_masts");

    for (let i = 0; i < 7; i++) {
      const x = -19.5 + i * 6.5;
      for (const sz of [-17.8, 17.8]) {
        mbSteel.addCylinder(x, 0.48, sz, 0.36, 0.28, 7.6, 20, colDark, { groundY: 0.48 });
        mbSteel.addTube([[x, 7.4, sz], [x, 10.6, sz * 0.72]], 0.18, 14, colDark, { groundY: 7.4 });
        mbSteel.addTube([[x, 7.4, sz], [x, 10.4, sz * 1.02]], 0.16, 14, colDark, { groundY: 7.4 });
      }
      // Overhead 750V DC catenary portal mast over central L3 tracks
      mbAcc.addTube([[x, 6.8, -5.8], [x, 6.8, 5.8]], 0.08, 12, colOrange, { groundY: 6.5 });
      mbSteel.addTube([[x, 6.8, -2.65], [x, 5.8, -2.65]], 0.04, 8, colMid, { groundY: 5.8 });
      mbSteel.addTube([[x, 6.8, 2.65], [x, 5.8, 2.65]], 0.04, 8, colMid, { groundY: 5.8 });
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Elevated pedestrian transfer bridge spanning tracks at Y=5.8m + twin stairs & glass escalators!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbConc = grp.addPrimitive(matConc, "transfer_mezzanine_and_stairs");
    const mbSteel = grp.addPrimitive(matSteel, "mezzanine_guardrails_escalators");
    const mbGlass = grp.addPrimitive(matGlass, "mezzanine_glass_balustrades");

    // Elevated transfer skybridge deck across tracks (X in [-4.5..+4.5], Z in [-15..+15], Y = 5.85 m)
    mbConc.addBox(0, 5.85, 0, 8.8, 0.38, 28.0, colLight, { groundY: 5.5 });
    for (const sx of [-4.3, 4.3]) {
      mbGlass.addBox(sx, 6.6, 0, 0.08, 1.15, 27.6, [0.86, 0.88, 0.84, 0.44], { groundY: 6.0 });
      mbSteel.addTube([[sx, 7.22, -13.8], [sx, 7.22, 13.8]], 0.045, 12, colOrange, { groundY: 7.0 });
    }
    // 2 Wide accessible staircases + escalators descending from mezzanine onto North & South platforms!
    for (const dir of [-1, 1]) {
      for (let st = 0; st < 20; st++) {
        const u = st / 20;
        const x = 4.6 + u * 8.6;
        const y = 5.75 - u * 5.25;
        mbConc.addBox(x, y, dir * 13.2, 0.46, 0.22, 3.4, colMid, { groundY: 0.48 });
      }
      for (const dz of [-1.7, 1.7]) mbSteel.addTube([[4.5, 6.85, dir * 13.2 + dz], [13.2, 1.55, dir * 13.2 + dz]], 0.048, 12, colDark, { groundY: 1.5 });
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Iconic SITEUR Línea 3 soaring curved ribbed roof canopy up to Y=13.6 m!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbSteel = grp.addPrimitive(matSteel, "l3_curved_vault_trusses");
    const mbGlass = grp.addPrimitive(matGlass, "l3_skylight_canopy_shell");
    const mbAcc = grp.addPrimitive(matAccent, "l3_roof_acoustic_baffles");

    const ribs = 16, segs = 28;
    for (let r = 0; r < ribs; r++) {
      const rx = -21.0 + (42.0 * r) / (ribs - 1);
      const topPts = [], botPts = [];
      for (let s = 0; s <= segs; s++) {
        const u = s / segs, z = -19.0 + 38.0 * u;
        const arch = 3.2 * Math.sin(Math.PI * u);
        topPts.push([rx, 10.4 + arch, z]);
        botPts.push([rx, 9.5 + arch * 0.82, z]);
      }
      mbSteel.addTube(topPts, 0.14, 18, colDark, { groundY: 9.5 });
      mbSteel.addTube(botPts, 0.11, 16, colLight, { groundY: 9.0 });
      for (let s = 0; s < segs; s++) {
        mbSteel.addTube([botPts[s], topPts[s]], 0.055, 10, colMid, { groundY: 9.0 });
        mbSteel.addTube([botPts[s], topPts[s + 1]], 0.048, 10, colMid, { groundY: 9.0 });
      }
    }
    for (let s = 0; s < 10; s++) {
      const u = s / 9, z = -18.5 + 37.0 * u, y = 10.5 + 3.1 * Math.sin(Math.PI * u);
      mbAcc.addBox(0, y, z, 43.4, 0.16, 0.28, s % 3 === 0 ? colOrange : colMid, { groundY: 10.0 });
    }
    mbGlass.addBox(0, 13.4, 0, 43.2, 0.10, 14.0, [0.88, 0.90, 0.86, 0.34], { groundY: 12.0 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (14 Turnstiles, 8 Mi Movilidad Kiosks, 12 Platform Benches & Route Totems!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbSteel = grp.addPrimitive(matSteel, "l3_benches_turnstiles_kiosks");
    const mbAcc = grp.addPrimitive(matAccent, "l3_signage_panels");

    // 10 Stainless turnstiles across mezzanine concourse bridge (X = -3.6..+3.6, Z = 0)
    for (let i = 0; i < 8; i++) {
      const tx = -3.5 + i * 1.0;
      mbSteel.addBox(tx, 6.52, 0.0, 0.26, 0.96, 1.38, colLight, { groundY: 6.0 });
      mbAcc.addBox(tx, 7.02, 0.56, 0.18, 0.05, 0.22, i % 2 === 0 ? colJade : colOrange, { groundY: 6.9 });
    }
    // Platform perforated steel benches + illuminated L3 Zapopan/Tlaquepaque route totems on North & South platforms!
    for (const sz of [-11.5, 11.5]) {
      for (const bx of [-16, -9, 9, 16]) {
        for (let sl = 0; sl < 5; sl++) mbSteel.addBox(bx, 0.92, sz - 0.28 + sl * 0.14, 3.2, 0.04, 0.10, colLight, { groundY: 0.8 });
        for (const lx of [-1.3, 1.3]) mbSteel.addCylinder(bx + lx, 0.48, sz, 0.06, 0.06, 0.44, 12, colDark, { groundY: 0.48 });
      }
      for (const tx of [-13, 0, 13]) {
        mbSteel.addBox(tx, 1.85, sz * 1.35, 1.25, 2.7, 0.30, colDark, { groundY: 0.48 });
        mbAcc.addBox(tx, 2.15, sz * 1.35 + (sz > 0 ? -0.17 : 0.17), 1.05, 1.85, 0.04, colOrange, { groundY: 1.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "l3_amber_cove_bars");
    for (const sz of [-13.5, -7.5, 7.5, 13.5]) {
      for (const lx of [-16, -5.5, 5.5, 16]) mbGlow.addBox(lx, 9.4, sz, 8.2, 0.12, 0.26, colAmber, { groundY: 9.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I29_Root", children: childNodes, isRoot: true, extras: { shardId: "I29", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I29", title: "Estacion SITEUR Periferico Belenes L3 Andenes", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I29_estacion_siteur_periferico_belenes_l3_andenes.glb", builderScript: "build_I29.mjs",
    lat: 20.7382, lon: -103.3862, catedralOffsetM: [-4023.4, 0.0, -6806.8], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#FF6B00",
    parts: ["I29_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I29_estacion_siteur_periferico_belenes_l3_andenes.glb:", JSON.stringify(stats));
}

buildSiteurBelenesL3();
