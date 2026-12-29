#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P36 — Pack Mobiliario y Drenaje Pluvial Urbano Rejillas Registros y Paradas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P36_pack_mobiliario_drenaje_pluvial_rejillas_paradas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildDrenajeMobiliarioPack() {
  const scene = new GltfSceneBuilder("P36_Pack_Mobiliario_Drenaje_Pluvial_Paradas");

  const matConc = scene.addMaterial("Banqueta_016m_Zapopan_P36", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matIron = scene.addMaterial("Hierro_Colado_Rejillas_P36", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.40 });
  const matSteel = scene.addMaterial("Acero_Parabus_Zapopan_P36", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Cristal_Parabus_P36", { baseColorFactor: [0.84, 0.88, 0.84, 1], metallicFactor: 0.14, roughnessFactor: 0.10, doubleSided: true });
  const matRecycle = scene.addMaterial("Contenedores_Reciclaje_P36", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.18, roughnessFactor: 0.44 });
  const matGlow = scene.addMaterial("Iluminacion_Parabus_Ambar", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.58, 0.12] });

  const colConc = hexToLinear("#DAD3C8");
  const colIron = hexToLinear("#5A5652");
  const colDark = hexToLinear("#3C3936");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 24 x 14 m (-12..+12 X, -7..+7 Z), heightY ~3.7 m

  // 1. Banqueta_016m_Gutter_Segments
  {
    const grp = scene.createMeshGroup("Banqueta_016m_Gutter_Segments");
    const mbConc = grp.addPrimitive(matConc, "banqueta_016m_gutter_deck");
    const mbDark = grp.addPrimitive(matIron, "gutter_asphalt_bed");

    mbDark.addBox(0, 0.02, 0, 24.0, 0.04, 14.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.08, -1.6, 23.6, 0.16, 10.2, colConc, { groundY: 0.0, aoStrength: 0.26 });
    mbConc.addBox(0, 0.085, 3.55, 23.6, 0.17, 0.26, shadeColor(colConc, 1.04), { groundY: 0.0 });
    for (let x = -11; x <= 11; x += 2.0) mbDark.addBox(x, 0.164, -1.6, 0.03, 0.01, 10.0, colIron, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Banqueta_016m_Gutter_Segments", mesh: grp.index }));
  }

  // 2. CastIron_StormDrain_CurbInlets (4 Recessed boca de tormenta cast-iron storm inlets!)
  {
    const grp = scene.createMeshGroup("CastIron_StormDrain_CurbInlets");
    const mbIron = grp.addPrimitive(matIron, "cast_iron_storm_grates");
    const mbDark = grp.addPrimitive(matSteel, "storm_inlet_throat_frames");

    for (const gx of [-9.2, -3.2, 3.2, 9.2]) {
      // Recessed asphalt gutter storm basin + heavy cast-iron perimeter frame (Z = +4.15 m)
      mbDark.addBox(gx, 0.035, 4.15, 2.6, 0.04, 0.95, colDark, { groundY: 0.0 });
      mbIron.addBox(gx, 0.050, 4.62, 2.7, 0.04, 0.09, colIron, { groundY: 0.0 });
      mbIron.addBox(gx, 0.050, 3.68, 2.7, 0.04, 0.09, colIron, { groundY: 0.0 });
      // 40 Heavy sloped cast-iron bicycle-safe storm grate slats + cross ribs + recessed curb mouth throat
      for (let i = 0; i < 40; i++) {
        const bx = gx - 1.24 + (2.48 * i) / 39;
        mbIron.addBox(bx, 0.050, 4.15, 0.036, 0.034, 0.86, i % 2 === 0 ? colIron : colDark, { groundY: 0.0 });
      }
      for (const dz of [-0.28, 0.0, 0.28]) mbIron.addBox(gx, 0.044, 4.15 + dz, 2.52, 0.022, 0.03, colDark, { groundY: 0.0 });
      // Curb-face storm throat opening & steel lintel plate
      mbDark.addBox(gx, 0.10, 3.55, 2.4, 0.11, 0.28, colDark, { groundY: 0.04 });
      mbIron.addBox(gx, 0.165, 3.55, 2.65, 0.03, 0.34, colIron, { groundY: 0.14 });
    }
    childNodes.push(scene.addNode({ name: "CastIron_StormDrain_CurbInlets", mesh: grp.index }));
  }

  // 3. Utility_Sidewalk_Inspection_Lids (12 Circular & square embossed SIAPA/CFE/Telmex lids!)
  {
    const grp = scene.createMeshGroup("Utility_Sidewalk_Inspection_Lids");
    const mbConc = grp.addPrimitive(matConc, "inspection_lid_collars");
    const mbIron = grp.addPrimitive(matIron, "embossed_manhole_covers");

    // 10 Circular street/sidewalk cast-iron manhole covers with concentric embossed waffle rings & bolt heads!
    for (let i = 0; i < 10; i++) {
      const mx = -10.4 + i * 2.3, mz = i % 2 === 0 ? 5.6 : -4.8;
      const my = mz > 3.6 ? 0.04 : 0.16;
      mbConc.addRing(mx, my, mz, 0.42, 0.56, 0.03, 32, colConc, { groundY: my });
      mbIron.addCylinder(mx, my, mz, 0.42, 0.42, 0.036, 36, colIron, { groundY: my });
      for (const r of [0.10, 0.20, 0.30, 0.38]) {
        mbIron.addRing(mx, my + 0.034, mz, r - 0.014, r + 0.014, 0.012, 32, colDark, { groundY: my });
      }
    }
    // 6 Square double-leaf concrete & steel CFE/fiber inspection vaults embedded in banqueta
    for (let i = 0; i < 6; i++) {
      const rx = -8.5 + i * 3.4, rz = -2.8;
      mbIron.addBox(rx, 0.168, rz, 0.96, 0.03, 0.96, colDark, { groundY: 0.16 });
      mbConc.addBox(rx - 0.22, 0.172, rz, 0.40, 0.025, 0.84, colConc, { groundY: 0.16 });
      mbConc.addBox(rx + 0.22, 0.172, rz, 0.40, 0.025, 0.84, colConc, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Utility_Sidewalk_Inspection_Lids", mesh: grp.index }));
  }

  // 4. Modern_Glass_Transit_Shelter (Full Zapopan glass-and-steel bus shelter + bench + mupi!)
  {
    const grp = scene.createMeshGroup("Modern_Glass_Transit_Shelter");
    const mbSteel = grp.addPrimitive(matSteel, "transit_shelter_structure");
    const mbGlass = grp.addPrimitive(matGlass, "transit_shelter_glazing");
    const mbGlow = grp.addPrimitive(matGlow, "shelter_canopy_and_mupi_glow");

    // 7.2 m wide modern Zapopan glass & dark-steel bus shelter (parabús) centered at X = -1.5, Z = 0.0 m
    const sx = -1.5, sz = 0.0;
    for (const px of [sx - 3.2, sx, sx + 3.2]) {
      mbSteel.addCylinder(px, 0.16, sz - 1.15, 0.095, 0.085, 3.15, 18, colDark, { groundY: 0.16 });
      mbSteel.addTube([[px, 3.25, sz - 1.35], [px, 3.52, sz + 1.45]], 0.085, 12, colDark, { groundY: 3.0 });
    }
    // Cantilevered laminated glass + louvered steel roof canopy (Y = 3.28..3.62 m)
    mbGlass.addFlatQuad([sx - 3.6, 3.30, sz - 1.35], [sx + 3.6, 3.30, sz - 1.35], [sx + 3.6, 3.56, sz + 1.45], [sx - 3.6, 3.56, sz + 1.45], colConc, { groundY: 3.2 });
    mbSteel.addBox(sx, 3.44, sz, 7.3, 0.12, 2.9, colDark, { groundY: 3.2 });
    // Warm amber recessed LED linear strip lighting along shelter underside
    mbGlow.addBox(sx, 3.34, sz + 0.15, 6.4, 0.06, 0.22, colAmber, { groundY: 3.2, aoStrength: 0.04 });
    // Rear tempered glass windbreak panels + stainless perforated waiting bench (12 slats!)
    for (const bx of [sx - 1.6, sx + 1.6]) {
      mbGlass.addBox(bx, 1.72, sz - 1.12, 3.0, 2.65, 0.06, colConc, { groundY: 0.4 });
    }
    for (let sl = 0; sl < 8; sl++) {
      mbSteel.addBox(sx - 0.6, 0.62 + (sl >= 4 ? (sl - 3) * 0.11 : 0), sz - 0.55 - (sl >= 4 ? 0.32 : -sl * 0.11), 3.6, 0.035, 0.075, colConc, { groundY: 0.5 });
    }
    // Illuminated double-sided MUPI transit route map lightbox at East end of shelter (X = +1.95 m)
    mbSteel.addBox(sx + 3.45, 1.68, sz, 0.24, 2.55, 1.48, colDark, { groundY: 0.4 });
    mbGlow.addBox(sx + 3.58, 1.68, sz, 0.03, 2.15, 1.24, colAmber, { groundY: 0.4, aoStrength: 0.04 });
    mbGlow.addBox(sx + 3.32, 1.68, sz, 0.03, 2.15, 1.24, colOrange, { groundY: 0.4, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Modern_Glass_Transit_Shelter", mesh: grp.index }));
  }

  // 5. DualStream_Recycling_Bins (4 Zapopan dual-stream street recycling stations!)
  {
    const grp = scene.createMeshGroup("DualStream_Recycling_Bins");
    const mbSteel = grp.addPrimitive(matSteel, "recycling_bin_frames");
    const mbRec = grp.addPrimitive(matRecycle, "dual_stream_recycling_bins");

    for (const [bx, bz] of [[-7.6, 1.2], [4.6, 1.2], [7.8, 1.2], [-7.6, -3.6]]) {
      mbSteel.addBox(bx, 0.24, bz, 1.28, 0.16, 0.64, colDark, { groundY: 0.16 });
      // Organic (Emerald Green) & Inorganic/Recyclable (Curry Orange) cylindrical perforated bins under rain hood
      mbRec.addCylinder(bx - 0.30, 0.32, bz, 0.22, 0.24, 0.92, 20, colJade, { groundY: 0.3 });
      mbRec.addCylinder(bx + 0.30, 0.32, bz, 0.22, 0.24, 0.92, 20, colOrange, { groundY: 0.3 });
      mbSteel.addRing(bx - 0.30, 1.22, bz, 0.18, 0.25, 0.06, 20, colDark, { groundY: 1.0 });
      mbSteel.addRing(bx + 0.30, 1.22, bz, 0.18, 0.25, 0.06, 20, colDark, { groundY: 1.0 });
      mbSteel.addBox(bx, 1.54, bz, 1.32, 0.08, 0.68, colDark, { groundY: 1.4 });
      for (const sx of [-0.62, 0.62]) mbSteel.addCylinder(bx + sx, 0.24, bz, 0.028, 0.028, 1.32, 10, colDark, { groundY: 0.2 });
    }
    childNodes.push(scene.addNode({ name: "DualStream_Recycling_Bins", mesh: grp.index }));
  }

  // 6. Tactile_Ramps_And_Bollards (Flared tactile crosswalk ramps + 16 cast-iron bollards!)
  {
    const grp = scene.createMeshGroup("Tactile_Ramps_And_Bollards");
    const mbConc = grp.addPrimitive(matConc, "tactile_crosswalk_ramps");
    const mbIron = grp.addPrimitive(matIron, "cast_iron_sidewalk_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "tactile_braille_domes");

    // 2 Wide flared ADA crosswalk ramps with 36 raised yellow tactile Braille domes each!
    for (const rx of [-6.2, 6.2]) {
      mbConc.addFlatQuad([rx - 1.2, 0.04, 3.68], [rx + 1.2, 0.04, 3.68], [rx + 1.2, 0.168, 2.2], [rx - 1.2, 0.168, 2.2], colConc, { groundY: 0.0 });
      mbGlow.addBox(rx, 0.168, 2.05, 2.2, 0.02, 0.72, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 3; j++) {
          mbGlow.addCylinder(rx - 0.92 + i * 0.26, 0.176, 1.82 + j * 0.22, 0.030, 0.024, 0.016, 10, colOrange, { groundY: 0.16 });
        }
      }
    }
    // 22 Ornate cast-iron Zapopan sidewalk safety bollards with warm reflective top collar rings + steel chain links!
    for (let i = 0; i < 22; i++) {
      const bx = -11.4 + i * 1.08;
      mbIron.addLathe(bx, 0.16, 3.10, [[0.11, 0.0], [0.11, 0.12], [0.085, 0.18], [0.075, 0.82], [0.095, 0.88], [0.06, 0.96], [0.0, 0.98]], 26, colDark, { groundY: 0.16 });
      mbGlow.addRing(bx, 0.72, 3.10, 0.074, 0.084, 0.06, 22, colAmber, { groundY: 0.7, aoStrength: 0.04 });
      if (i < 21 && i % 2 === 0) {
        mbIron.addTube([[bx, 0.74, 3.10], [bx + 0.54, 0.56, 3.10], [bx + 1.08, 0.74, 3.10]], 0.016, 8, colIron, { groundY: 0.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Tactile_Ramps_And_Bollards", mesh: grp.index }));
  }

  scene.addNode({ name: "DrenajeMobiliario_Root", children: childNodes, isRoot: true, extras: { shardId: "P36", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P36", title: "Pack Mobiliario y Drenaje Pluvial Urbano Rejillas Registros y Paradas", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P36_pack_mobiliario_drenaje_pluvial_rejillas_paradas.glb", builderScript: "build_P36.mjs",
    lat: 20.67495, lon: -103.42215, catedralOffsetM: [-7761.0, 0.0, 196.0], yawDeg: 16.0,
    dimensionsM: { widthX: 24.0, heightY: 3.8, depthZ: 14.0 }, uiAccentHex: "#2D6A4F",
    parts: ["DrenajeMobiliario_Root", "Banqueta_016m_Gutter_Segments", "CastIron_StormDrain_CurbInlets", "Utility_Sidewalk_Inspection_Lids", "Modern_Glass_Transit_Shelter", "DualStream_Recycling_Bins", "Tactile_Ramps_And_Bollards"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P36_pack_mobiliario_drenaje_pluvial_rejillas_paradas.glb:", JSON.stringify(stats));
}

buildDrenajeMobiliarioPack();
