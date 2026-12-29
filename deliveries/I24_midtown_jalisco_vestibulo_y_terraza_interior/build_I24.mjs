#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I24 — Midtown Jalisco Vestíbulo y Terraza Interior
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I24_midtown_jalisco_vestibulo_y_terraza_interior.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMidtownJaliscoVestibulo() {
  const scene = new GltfSceneBuilder("I24_Midtown_Jalisco_Vestibulo_Terraza_Interior");

  const matTrav = scene.addMaterial("Travertino_Midtown_I24", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.48 });
  const matWood = scene.addMaterial("Madera_Terraza_Midtown_I24", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.62 });
  const matSteel = scene.addMaterial("Acero_Bronce_Midtown_I24", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Cristal_Atrio_Midtown_I24", { baseColorFactor: [0.88, 0.90, 0.86, 0.40], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matBot = scene.addMaterial("Jardin_Interior_Midtown_I24", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Coves_Ambar_I24", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colIvory = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colTimber = hexToLinear("#8C6D4F");
  const colDark = hexToLinear("#383430");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m (-22..+22 X, 0..13.8 Y, -19..+19 Z) — Contemporary Midtown Jalisco open-atrium vestibule & indoor garden terrace!

  // 1. Walkable_Floor_Slab_Y0
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mbTrav = grp.addPrimitive(matTrav, "midtown_travertine_floor");
    const mbWood = grp.addPrimitive(matWood, "midtown_terrace_deck_inlay");
    mbTrav.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colIvory, { groundY: 0.0 });
    mbWood.addBox(0, 0.252, 0, 14.0, 0.025, 24.0, colTimber, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Two-story luxury mall storefronts with wide 8m unobstructed portals on North & South!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbTrav = grp.addPrimitive(matTrav, "midtown_perimeter_walls");
    const mbGlass = grp.addPrimitive(matGlass, "midtown_boutique_glass");
    for (const sx of [-21.6, 21.6]) {
      mbTrav.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colSand, { groundY: 0.24 });
      mbGlass.addBox(sx - (sx > 0 ? 0.5 : -0.5), 2.8, 0, 0.08, 4.6, 32.0, [0.88, 0.90, 0.86, 0.36], { groundY: 0.24 });
    }
    for (const sz of [-18.6, 18.6]) {
      for (const sx of [-13.0, 13.0]) mbTrav.addBox(sx, 6.8, sz, 17.2, 13.2, 0.8, colIvory, { groundY: 0.24 });
      mbTrav.addBox(0, 10.2, sz, 9.2, 6.4, 0.8, colIvory, { groundY: 7.0 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (Sculpted V-branching architectural columns & travertine colonnades!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbTrav = grp.addPrimitive(matTrav, "midtown_atrium_columns");
    const mbSteel = grp.addPrimitive(matSteel, "midtown_bronze_column_rings");
    for (const sx of [-13.6, 13.6]) {
      for (let z = -15; z <= 15; z += 6.0) {
        mbTrav.addCylinder(sx, 0.24, z, 0.42, 0.34, 12.6, 22, colIvory, { flutes: 10, fluteDepth: 0.05, groundY: 0.24 });
        mbSteel.addRing(sx, 5.6, z, 0.36, 0.48, 0.24, 22, colGold, { groundY: 5.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Floating wrap-around 2nd-level luxury terrace mezzanine + panoramic glass guardrails & twin escalators!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbTrav = grp.addPrimitive(matTrav, "midtown_mezzanine_slabs");
    const mbGlass = grp.addPrimitive(matGlass, "midtown_glass_balustrades");
    const mbSteel = grp.addPrimitive(matSteel, "midtown_handrails_escalators");

    for (const sx of [-17.4, 17.4]) {
      mbTrav.addBox(sx, 5.6, 0, 7.6, 0.38, 36.4, colIvory, { groundY: 5.4 });
      const rx = sx > 0 ? 13.7 : -13.7;
      mbGlass.addBox(rx, 6.4, 0, 0.08, 1.15, 36.0, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
      mbSteel.addTube([[rx, 7.0, -18.0], [rx, 7.0, 18.0]], 0.042, 12, colGold, { groundY: 6.8 });
    }
    // Connecting sky-terrace bridge across central atrium at Z = -10 m
    mbTrav.addBox(0, 5.6, -10.0, 27.6, 0.38, 4.8, colTimber, { groundY: 5.4 });
    for (const sz of [-12.3, -7.7]) {
      mbGlass.addBox(0, 6.4, sz, 27.2, 1.15, 0.08, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
      mbSteel.addTube([[-13.6, 7.0, sz], [13.6, 7.0, sz]], 0.042, 12, colGold, { groundY: 6.8 });
    }
    // Dual sculpted terrazzo & glass escalators climbing to mezzanine
    for (const sx of [-9.5, 9.5]) {
      for (let st = 0; st < 20; st++) {
        const u = st / 20;
        mbSteel.addBox(sx, 0.38 + u * 5.2, 11.5 - u * 10.5, 2.2, 0.20, 0.52, colDark, { groundY: 0.24 });
      }
      for (const dx of [-1.15, 1.15]) mbSteel.addTube([[sx + dx, 1.4, 11.6], [sx + dx, 6.6, 1.0]], 0.055, 12, colGold, { groundY: 1.2 });
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Dramatic curved timber-and-steel Midtown Jalisco louvered skylight canopy!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbSteel = grp.addPrimitive(matSteel, "midtown_skylight_trusses");
    const mbWood = grp.addPrimitive(matWood, "midtown_ceiling_timber_fins");
    const mbGlass = grp.addPrimitive(matGlass, "midtown_atrium_skylight");

    const ribs = 14, segs = 20;
    for (let r = 0; r < ribs; r++) {
      const rz = -17.5 + (35.0 * r) / (ribs - 1);
      const pts = [];
      for (let s = 0; s <= segs; s++) {
        const u = s / segs, x = -21.0 + 42.0 * u;
        pts.push([x, 11.4 + 2.2 * Math.sin(Math.PI * u), rz]);
      }
      mbSteel.addTube(pts, 0.14, 14, colDark, { groundY: 11.0 });
      mbWood.addTube(pts.map(([x, y, z]) => [x, y - 0.35, z]), 0.10, 12, colTimber, { groundY: 10.8 });
    }
    mbGlass.addBox(0, 13.6, 0, 42.8, 0.10, 36.8, [0.88, 0.90, 0.86, 0.34], { groundY: 13.0 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Lush indoor ficus garden planters, lounge café tables & sculptural wood benches!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbBot = grp.addPrimitive(matBot, "midtown_indoor_garden_trees");
    const mbWood = grp.addPrimitive(matWood, "midtown_benches_and_cafes");
    const mbTrav = grp.addPrimitive(matTrav, "midtown_planter_islands");

    // 4 Sculpted curved travertine indoor garden planter islands with lush ficus trees!
    for (const [px, pz, sd] of [[-5.2, 4.5, 2401], [5.2, 4.5, 2402], [-5.2, -3.5, 2403], [5.2, -3.5, 2404], [0, -14.5, 2405], [0, 13.5, 2406]]) {
      mbTrav.addRing(px, 0.24, pz, 1.35, 1.75, 0.56, 20, colIvory, { groundY: 0.24 });
      mbBot.addTreeCluster(px, 0.42, pz, 2, 0.9, 7.6, colDark, colJade, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 14 });
    }
    for (const bz of [-6.0, 0.5, 7.0]) {
      for (const sx of [-16.0, 16.0]) {
        mbWood.addBox(sx, 0.62, bz, 0.78, 0.14, 3.2, colTimber, { groundY: 0.24 });
        mbTrav.addBox(sx, 0.40, bz, 0.62, 0.32, 2.8, colSand, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "midtown_amber_coves_pendants");
    for (const sx of [-13.8, 13.8]) mbGlow.addBox(sx, 5.42, 0, 0.22, 0.10, 35.8, colAmber, { groundY: 5.2, aoStrength: 0.04 });
    for (const pz of [-8, 0, 8]) {
      for (const px of [-6, 0, 6]) mbGlow.addSphere(px, 9.8, pz, 0.24, 0.24, 0.24, 12, 16, colAmber, { groundY: 9.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I24_Root", children: childNodes, isRoot: true, extras: { shardId: "I24", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I24", title: "Midtown Jalisco Vestibulo y Terraza Interior", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I24_midtown_jalisco_vestibulo_y_terraza_interior.glb", builderScript: "build_I24.mjs",
    lat: 20.6948, lon: -103.3742, catedralOffsetM: [-2775.9, 0.0, -2001.7], yawDeg: 16.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#2D6A4F",
    parts: ["I24_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I24_midtown_jalisco_vestibulo_y_terraza_interior.glb:", JSON.stringify(stats));
}

buildMidtownJaliscoVestibulo();
