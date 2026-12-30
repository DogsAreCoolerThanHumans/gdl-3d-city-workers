#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I31 — Estación SITEUR Santuario L3 Vestíbulo
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I31_estacion_siteur_santuario_l3_vestibulo.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildSiteurSantuarioL3() {
  const scene = new GltfSceneBuilder("I31_Estacion_SITEUR_Santuario_L3_Vestibulo");

  const matGranite = scene.addMaterial("Granito_SITEUR_L3_I31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.56 });
  const matConc = scene.addMaterial("Concreto_Aparente_L3_I31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.74 });
  const matSteel = scene.addMaterial("Acero_Torniquetes_L3_I31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Barandales_Cristal_L3_I31", { baseColorFactor: [0.88, 0.90, 0.86, 0.40], metallicFactor: 0.22, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Senaletica_SITEUR_Ambar_I31", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#D9D4CC");
  const colStone = hexToLinear("#8A847C");
  const colDark = hexToLinear("#4A4642");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");
  const colSteel = hexToLinear("#DEDAD2");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m — Iconic Subterranean SITEUR Línea 3 Estación Santuario Concourse with Yellow Tactile Guiding Strips, Turnstiles, Ticket Kiosks & Escalators!

  // 1. Walkable_Floor_Slab_Y0 (Granite metro floor + bright yellow tactile blind-guiding tracks leading to ticket gates & escalators!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mbGran = grp.addPrimitive(matGranite, "l3_granite_concourse_floor");
    const mbGlow = grp.addPrimitive(matGlow, "l3_tactile_guiding_paths");
    mbGran.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colLight, { groundY: 0.0 });
    for (const tx of [-6.0, 0.0, 6.0]) mbGlow.addBox(tx, 0.248, 0, 0.45, 0.02, 36.4, colAmber, { groundY: 0.24, aoStrength: 0.08 });
    mbGlow.addBox(0, 0.248, 6.5, 36.0, 0.02, 0.45, colAmber, { groundY: 0.24, aoStrength: 0.08 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Architectural exposed concrete station walls with orange-gold L3 band + wide 10m open platform/street portals!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbConc = grp.addPrimitive(matConc, "l3_concrete_station_walls");
    const mbSteel = grp.addPrimitive(matSteel, "l3_wall_acoustic_slats");
    for (const sx of [-21.6, 21.6]) {
      mbConc.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colStone, { groundY: 0.24 });
      mbConc.addBox(sx - (sx > 0 ? 0.44 : -0.44), 3.4, 0, 0.10, 0.65, 36.0, colOrange, { groundY: 3.0 }); // Signature SITEUR L3 color stripe!
      for (let z = -16; z <= 16; z += 1.6) mbSteel.addBox(sx - (sx > 0 ? 0.48 : -0.48), 7.8, z, 0.12, 6.4, 0.26, colLight, { groundY: 4.5 });
    }
    for (const sz of [-18.6, 18.6]) {
      for (const sx of [-13.5, 13.5]) mbConc.addBox(sx, 6.8, sz, 16.2, 13.2, 0.8, colStone, { groundY: 0.24 });
      mbConc.addBox(0, 10.0, sz, 11.0, 6.8, 0.8, colStone, { groundY: 6.6 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (Monumental double-height cylindrical brushed-steel & concrete SITEUR L3 columns!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbConc = grp.addPrimitive(matConc, "l3_station_columns");
    const mbSteel = grp.addPrimitive(matSteel, "l3_column_collars");
    for (const sx of [-13.8, 13.8]) {
      for (let z = -14; z <= 14; z += 4.6) {
        mbConc.addCylinder(sx, 0.24, z, 0.56, 0.52, 12.6, 36, colLight, { flutes: 12, fluteDepth: 0.04, rings: 6, groundY: 0.24 });
        mbSteel.addRing(sx, 1.2, z, 0.55, 0.64, 0.85, 36, colSteel, { groundY: 1.0 });
        mbSteel.addRing(sx, 5.6, z, 0.54, 0.66, 0.26, 36, colOrange, { groundY: 5.5 });
        mbSteel.addRing(sx, 10.6, z, 0.54, 0.66, 0.26, 36, colSteel, { groundY: 10.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Upper Paseo Alcalde street-access transfer mezzanine + 4 sleek brushed-steel escalators!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbConc = grp.addPrimitive(matConc, "l3_transfer_mezzanine");
    const mbGlass = grp.addPrimitive(matGlass, "l3_glass_guardrails");
    const mbSteel = grp.addPrimitive(matSteel, "l3_station_escalators");

    for (const sx of [-17.6, 17.6]) {
      mbConc.addBox(sx, 5.6, 0, 7.2, 0.38, 36.4, colLight, { groundY: 5.4 });
      const rx = sx > 0 ? 14.1 : -14.1;
      mbGlass.addBox(rx, 6.4, 0, 0.08, 1.15, 36.0, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
      mbSteel.addTube([[rx, 7.0, -18.0], [rx, 7.0, 18.0]], 0.044, 14, colSteel, { groundY: 6.8 });
    }
    // 4 Parallel SITEUR L3 escalators descending from upper street mezzanine down to concourse!
    for (const sx of [-10.8, -8.4, 8.4, 10.8]) {
      for (let st = 0; st < 22; st++) {
        const u = st / 22;
        mbSteel.addBox(sx, 0.38 + u * 5.2, 13.5 - u * 11.5, 1.45, 0.22, 0.56, colDark, { groundY: 0.24 });
      }
      for (const dx of [-0.78, 0.78]) mbSteel.addTube([[sx + dx, 1.35, 13.6], [sx + dx, 6.55, 2.0]], 0.052, 14, colOrange, { groundY: 1.2 });
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Signature L3 deep acoustic concrete coffered ribs + suspended stainless cable trays & directional signage beams!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbConc = grp.addPrimitive(matConc, "l3_coffered_ceiling_ribs");
    const mbSteel = grp.addPrimitive(matSteel, "l3_suspended_ac_ducts");
    mbConc.addBox(0, 13.6, 0, 43.6, 0.38, 37.6, colDark, { groundY: 13.2 });
    // Signature SITEUR L3 tubular steel overhead space-frame trusses + cylindrical HVAC ventilation ducts!
    for (let z = -16; z <= 16; z += 3.2) {
      mbConc.addBox(0, 12.4, z, 42.4, 0.95, 0.48, colLight, { groundY: 11.8 });
      mbSteel.addTube([[-20.5, 10.6, z], [20.5, 10.6, z]], 0.11, 20, colSteel, { groundY: 10.4 });
      for (let x = -18; x <= 18; x += 2.25) {
        mbSteel.addTube([[x, 10.6, z], [x + 1.12, 12.0, z]], 0.048, 14, colStone, { groundY: 10.6 });
        mbSteel.addTube([[x + 1.12, 10.6, z], [x + 2.25, 12.0, z]], 0.048, 14, colOrange, { groundY: 10.6 });
        mbSteel.addSphere(x, 10.6, z, 0.14, 0.14, 0.14, 10, 14, colSteel, { groundY: 10.5 });
      }
    }
    for (const sx of [-11.0, -5.5, 0.0, 5.5, 11.0]) mbSteel.addTube([[sx, 11.4, -17.5], [sx, 11.4, 17.5]], 0.40, 28, colSteel, { groundY: 11.0 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (14 Brushed-Steel SITEUR Mi Movilidad Entry Turnstile Gates, 6 Automated Ticket Vending Kiosks, Station Info Booth & Perforated Steel Platform Benches!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbSteel = grp.addPrimitive(matSteel, "siteur_turnstiles_and_kiosks");
    const mbGlass = grp.addPrimitive(matGlass, "turnstile_retractable_flaps");
    const mbGlow = grp.addPrimitive(matGlow, "kiosk_screens_and_gate_leds");

    // Bank of 14 Brushed Stainless-Steel Automated Fare Gates (Z = -2.5 m) with glowing emerald-jade/orange card readers!
    for (let g = -6; g <= 6; g++) {
      if (Math.abs(g) === 0) continue; // Keep central 2.8m accessible corridor clear!
      const gx = g * 1.18;
      mbSteel.addBox(gx, 0.72, -2.5, 0.32, 0.96, 1.48, colSteel, { groundY: 0.24 });
      mbGlow.addBox(gx, 1.22, -1.92, 0.22, 0.06, 0.22, g % 2 === 0 ? colJade : colOrange, { groundY: 1.1, aoStrength: 0.04 });
      mbGlass.addBox(gx + 0.45, 0.74, -2.5, 0.56, 0.68, 0.04, [0.88, 0.90, 0.86, 0.46], { groundY: 0.4 });
    }
    // 6 Automated "Mi Movilidad" Ticket Reload Kiosk Machines along West & East walls (Z = +6.5..+12.5 m)!
    for (const sx of [-15.2, 15.2]) {
      for (const kz of [5.5, 8.5, 11.5]) {
        mbSteel.addBox(sx, 1.12, kz, 0.85, 1.76, 1.05, colDark, { groundY: 0.24 });
        mbSteel.addBox(sx - (sx > 0 ? 0.44 : -0.44), 1.75, kz, 0.08, 0.32, 1.05, colOrange, { groundY: 1.6 });
        mbGlow.addBox(sx - (sx > 0 ? 0.45 : -0.45), 1.28, kz, 0.06, 0.48, 0.64, colAmber, { groundY: 1.0, aoStrength: 0.04 });
      }
    }
    // Iconic SITEUR Circular Information & Customer Care Desk + Perforated Steel Waiting Benches!
    mbSteel.addRing(0, 0.24, -10.5, 1.8, 2.4, 1.05, 28, colStone, { groundY: 0.24 });
    for (const bz of [-12.0, -7.0, 9.0]) {
      for (const sx of [-6.0, 6.0]) {
        mbSteel.addBox(sx, 0.62, bz, 2.6, 0.10, 0.64, colSteel, { groundY: 0.24 });
        for (const dx of [-1.0, 1.0]) mbSteel.addCylinder(sx + dx, 0.24, bz, 0.05, 0.05, 0.38, 12, colDark, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves (Hanging SITEUR "L3 SANTUARIO" Illuminated Wayfinding Lightboxes + Continuous Linear Ceiling Light Bars!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "siteur_wayfinding_and_linear_leds");
    const mbSteel = grp.addPrimitive(matSteel, "wayfinding_sign_housings");

    for (const sz of [-12.0, -2.5, 7.0, 15.0]) {
      mbSteel.addBox(0, 4.45, sz, 11.5, 0.72, 0.26, colDark, { groundY: 4.0 });
      mbGlow.addBox(0, 4.45, sz + 0.15, 10.8, 0.52, 0.06, colAmber, { groundY: 4.0, aoStrength: 0.04 });
      mbGlow.addBox(0, 4.45, sz - 0.15, 10.8, 0.52, 0.06, colOrange, { groundY: 4.0, aoStrength: 0.04 });
    }
    for (let z = -14.4; z <= 14.4; z += 3.2) {
      mbGlow.addBox(0, 10.42, z, 38.0, 0.12, 0.24, colAmber, { groundY: 10.2, aoStrength: 0.04 });
      for (const lx of [-15, -9, -3, 3, 9, 15]) mbGlow.addCylinder(lx, 10.28, z, 0.36, 0.30, 0.14, 24, colAmber, { groundY: 10.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I31_Root", children: childNodes, isRoot: true, extras: { shardId: "I31", station: "SITEUR L3 Santuario", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I31", title: "Estacion SITEUR Santuario L3 Vestibulo", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I31_estacion_siteur_santuario_l3_vestibulo.glb", builderScript: "build_I31.mjs",
    lat: 20.6844, lon: -103.3484, catedralOffsetM: [-93.6, 0.0, -850.3], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#D8914E",
    parts: ["I31_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I31_estacion_siteur_santuario_l3_vestibulo.glb:", JSON.stringify(stats));
}

buildSiteurSantuarioL3();
