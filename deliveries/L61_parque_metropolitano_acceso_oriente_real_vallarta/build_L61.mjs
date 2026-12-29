#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L61 — Parque Metropolitano Acceso Oriente y Pabellón Real Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L61_parque_metropolitano_acceso_oriente_real_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildParqueMetropolitanoOriente() {
  const scene = new GltfSceneBuilder("L61_Parque_Metropolitano_Acceso_Oriente");

  const matConc = scene.addMaterial("Banquetas_Parque_Metro", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStone = scene.addMaterial("Portal_Cantera_Metro", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matTimber = scene.addMaterial("Pabellon_Madera_Teja_Metro", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.72, doubleSided: true });
  const matSteel = scene.addMaterial("Acero_Bici_Portal_Metro", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matBot = scene.addMaterial("Arboleda_Parque_Metro", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Solares_Metro", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.60, 0.16] });

  const colCream = hexToLinear("#E4D7C3");
  const colSand = hexToLinear("#C6A47E");
  const colTerra = hexToLinear("#B2623E");
  const colWhite = hexToLinear("#EFECE6");
  const colDark = hexToLinear("#423E3B");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colJacaranda = hexToLinear("#8B5E99");
  const colTabachin = hexToLinear("#E05A24");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 74 x 56 m (-37..+37 X, -28..+28 Z), heightY ~11.2 m

  // 1. Perimeter_Sidewalks_016m_Curbs
  {
    const grp = scene.createMeshGroup("Perimeter_Sidewalks_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "metro_perimeter_sidewalks");
    mb.addBox(0, 0.02, 0, 74.0, 0.04, 56.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 72.2, 0.16, 54.2, colCream, { groundY: 0.0 });
    for (const sz of [-27.2, 27.2]) mb.addBox(0, 0.085, sz, 72.6, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-36.2, 36.2]) mb.addBox(sx, 0.085, 0, 0.28, 0.17, 54.6, colWhite, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Perimeter_Sidewalks_016m_Curbs", mesh: grp.index }));
  }

  // 2. Wheelchair_Ramps_Tactile_Paths
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Tactile_Paths");
    const mbConc = grp.addPrimitive(matConc, "metro_ada_ramps");
    const mbTact = grp.addPrimitive(matGlow, "metro_tactile_guiding_paths");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 35.0, cz = sz * 26.0, yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colAmber, { yaw, groundY: 0.16, aoStrength: 0.08 });
      }
    }
    // Continuous tactile orientation guiding strip from East entry portal to central jogger court!
    mbTact.addBox(16.0, 0.168, 0, 32.0, 0.02, 0.45, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Tactile_Paths", mesh: grp.index }));
  }

  // 3. Sculpted_StoneSteel_EntryPortal (Monumental Parque Metropolitano gateway arch!)
  {
    const grp = scene.createMeshGroup("Sculpted_StoneSteel_EntryPortal");
    const mbStone = grp.addPrimitive(matStone, "metro_gateway_pylons");
    const mbSteel = grp.addPrimitive(matSteel, "metro_portal_steel_truss");
    const mbGlow = grp.addPrimitive(matGlow, "metro_portal_marquee");

    const px = 28.0;
    for (const sz of [-8.5, 8.5]) {
      mbStone.addBox(px, 4.6, sz, 3.6, 9.0, 2.6, colSand, { groundY: 0.16 });
      mbStone.addCorniceProfile(px, 8.8, sz, 0, 0.45, null, colWhite, { wrapRect: [3.8, 2.8], height: 0.52, groundY: 8.5 });
    }
    // Soaring curved tubular steel gateway truss arch spanning 17 m across the East park entrance (Y = 7.6..11.2 m!)
    for (const dx of [-1.2, 1.2]) {
      const pts = [];
      for (let s = 0; s <= 18; s++) {
        const u = s / 18;
        pts.push([px + dx, 7.6 + 3.4 * Math.sin(Math.PI * u), -8.5 + 17.0 * u]);
      }
      mbSteel.addTube(pts, 0.24, 10, colDark, { groundY: 7.0 });
    }
    for (let s = 1; s < 18; s++) {
      const u = s / 18, z = -8.5 + 17.0 * u, y = 7.6 + 3.4 * Math.sin(Math.PI * u);
      mbSteel.addTube([[px - 1.2, y, z], [px + 1.2, y, z]], 0.10, 6, colTerra, { groundY: 7.0 });
    }
    mbGlow.addBox(px + 1.35, 9.8, 0, 0.18, 1.25, 11.4, colAmber, { groundY: 9.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Sculpted_StoneSteel_EntryPortal", mesh: grp.index }));
  }

  // 4. Orientation_Court_And_Benches (Circular jogger/cyclist plaza & radial benches!)
  {
    const grp = scene.createMeshGroup("Orientation_Court_And_Benches");
    const mbStone = grp.addPrimitive(matStone, "orientation_court_medallion");
    const mbWood = grp.addPrimitive(matTimber, "jogger_court_benches");

    mbStone.addRing(0, 0.17, 0, 11.2, 13.4, 0.04, 48, colTerra, { groundY: 0.16 });
    mbStone.addRing(0, 0.17, 0, 4.4, 5.2, 0.04, 36, colSand, { groundY: 0.16 });
    // Central park trailhead map kiosk totems + 12 curved hardwood & stone jogger benches
    mbStone.addCylinder(0, 0.16, 0, 1.85, 1.65, 0.65, 24, colWhite, { groundY: 0.16 });
    mbWood.addBox(0, 2.25, 0, 0.45, 2.8, 2.4, colDark, { groundY: 0.8 });
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      if (Math.abs(Math.sin(a)) < 0.25) continue;
      const bx = 12.2 * Math.cos(a), bz = 12.2 * Math.sin(a);
      mbStone.addBox(bx, 0.42, bz, 0.72, 0.52, 2.8, colCream, { yaw: -a, groundY: 0.16 });
      mbWood.addBox(bx, 0.72, bz, 0.68, 0.08, 2.75, colTerra, { yaw: -a, groundY: 0.6 });
    }
    childNodes.push(scene.addNode({ name: "Orientation_Court_And_Benches", mesh: grp.index }));
  }

  // 5. OffAsphalt_TreeGroves_Canopy (Lush tabachín, jacaranda & ficus park groves!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreeGroves_Canopy");
    const mbBot = grp.addPrimitive(matBot, "metro_park_tree_groves");
    mbBot.addBox(-24, 0.20, -18, 22, 0.10, 16, colJade, { groundY: 0.16 });
    mbBot.addBox(-24, 0.20, 18, 22, 0.10, 16, colJade, { groundY: 0.16 });
    mbBot.addBox(22, 0.20, -18, 22, 0.10, 16, colJade, { groundY: 0.16 });
    mbBot.addBox(22, 0.20, 18, 22, 0.10, 16, colJade, { groundY: 0.16 });
    for (const [gx, gz, col, sd] of [
      [-26, -18, colJacaranda, 6101], [-18, -19, colJade, 6102], [-26, 18, colTabachin, 6103], [-18, 19, colJadeLight, 6104],
      [20, -19, colJade, 6105], [29, -18, colTabachin, 6106], [20, 19, colJacaranda, 6107], [29, 18, colJadeLight, 6108],
      [0, -21, colJade, 6109], [0, 21, colJadeLight, 6110], [-9, -20, colTabachin, 6111], [9, -20, colJacaranda, 6112],
      [-9, 20, colJacaranda, 6113], [9, 20, colTabachin, 6114],
    ]) {
      mbBot.addTreeCluster(gx, 0.24, gz, 2, 2.6, 9.2, colDark, col, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 14 });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreeGroves_Canopy", mesh: grp.index }));
  }

  // 6. Timber_Terracotta_Pavilion_Roof (Shaded West runner/cyclist pavilion!)
  {
    const grp = scene.createMeshGroup("Timber_Terracotta_Pavilion_Roof");
    const mbStone = grp.addPrimitive(matStone, "pavilion_base_and_columns");
    const mbTimber = grp.addPrimitive(matTimber, "pavilion_timber_terracotta_roof");

    const px = -24.0;
    mbStone.addBox(px, 0.42, 0, 14.0, 0.52, 20.0, colCream, { groundY: 0.16 });
    for (const sx of [-5.8, 5.8]) {
      for (const sz of [-8.4, -2.8, 2.8, 8.4]) {
        mbStone.addCylinder(px + sx, 0.68, sz, 0.34, 0.30, 4.8, 16, colSand, { groundY: 0.68 });
      }
    }
    mbTimber.addPitchedTileRoof(px, 5.48, 0, 14.4, 2.95, 20.4, colTerra, { maxCourses: 28, groundY: 5.0 });
    childNodes.push(scene.addNode({ name: "Timber_Terracotta_Pavilion_Roof", mesh: grp.index }));
  }

  // 7. Solar_Park_Lanterns_BikeRacks (Solar LED park lamps + cyclist bike-rack bays!)
  {
    const grp = scene.createMeshGroup("Solar_Park_Lanterns_BikeRacks");
    const mbSteel = grp.addPrimitive(matSteel, "solar_lanterns_and_bike_racks");
    const mbGlow = grp.addPrimitive(matGlow, "solar_park_lantern_heads");

    for (let i = 0; i < 12; i++) {
      const lx = -30 + (i % 6) * 12, lz = i < 6 ? -13.5 : 13.5;
      mbSteel.addCylinder(lx, 0.16, lz, 0.10, 0.075, 4.6, 12, colDark, { groundY: 0.16 });
      mbSteel.addBox(lx, 4.92, lz, 0.72, 0.06, 0.52, colDark, { groundY: 4.5 }); // Solar panel cap
      mbGlow.addBox(lx, 4.72, lz, 0.56, 0.14, 0.36, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    // 16 Heavy steel U-shaped cyclist bike-parking racks flanking East entry plaza
    for (const sz of [-12.5, 12.5]) {
      for (let b = 0; b < 8; b++) {
        const bx = 14.0 + b * 1.15;
        mbSteel.addTube([[bx, 0.16, sz - 0.35], [bx, 0.96, sz - 0.35], [bx, 0.96, sz + 0.35], [bx, 0.16, sz + 0.35]], 0.032, 8, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Solar_Park_Lanterns_BikeRacks", mesh: grp.index }));
  }

  scene.addNode({ name: "ParqueMetropolitano_Oriente_Root", children: childNodes, isRoot: true, extras: { shardId: "L61", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L61", title: "Parque Metropolitano Acceso Oriente y Pabellon Real Vallarta", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L61_parque_metropolitano_acceso_oriente_real_vallarta.glb", builderScript: "build_L61.mjs",
    lat: 20.67235, lon: -103.43685, catedralOffsetM: [-9289.3, 0.0, 483.8], yawDeg: 0.0,
    dimensionsM: { widthX: 74.0, heightY: 11.5, depthZ: 56.0 }, uiAccentHex: "#2D6A4F",
    parts: ["ParqueMetropolitano_Oriente_Root", "Perimeter_Sidewalks_016m_Curbs", "Wheelchair_Ramps_Tactile_Paths", "Sculpted_StoneSteel_EntryPortal", "Orientation_Court_And_Benches", "OffAsphalt_TreeGroves_Canopy", "Timber_Terracotta_Pavilion_Roof", "Solar_Park_Lanterns_BikeRacks"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L61_parque_metropolitano_acceso_oriente_real_vallarta.glb:", JSON.stringify(stats));
}

buildParqueMetropolitanoOriente();
