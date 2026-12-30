#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I23 — La Gran Plaza Rotonda Central y Tragaluces
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I23_la_gran_plaza_rotonda_central_y_tragaluces.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildLaGranPlazaRotonda() {
  const scene = new GltfSceneBuilder("I23_La_Gran_Plaza_Rotonda_Central_Tragaluces");

  const matTrav = scene.addMaterial("Marmol_GranPlaza_I23", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.44 });
  const matWood = scene.addMaterial("Madera_Kioskos_Bancas_I23", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.62 });
  const matSteel = scene.addMaterial("Costillas_Tragaluz_Acero_I23", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Tragaluz_Y_Elevador_Cristal_I23", { baseColorFactor: [0.88, 0.90, 0.86, 0.40], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matBot = scene.addMaterial("Palmas_Rotonda_I23", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Coves_Rotonda_Ambar_I23", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colIvory = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colTimber = hexToLinear("#8C6D4F");
  const colDark = hexToLinear("#383430");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m — Iconic La Gran Plaza Fashion Mall Grand Rotunda with Panoramic Glass Elevator Shaft & Radial Skylight Dome!

  // 1. Walkable_Floor_Slab_Y0 (Polished circular marble rotunda floor with inlaid bronze compass rings!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mb = grp.addPrimitive(matTrav, "granplaza_marble_rotunda_floor");
    mb.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colIvory, { groundY: 0.0 });
    for (const [rIn, rOut, col] of [[3.2, 3.8, colGold], [6.8, 7.5, colTimber], [10.8, 11.4, colGold]]) {
      mb.addRing(0, 0.25, 0, rIn, rOut, 0.02, 48, col, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Two-level luxury mall storefronts + 4 wide unobstructed 9m corridor portals!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbTrav = grp.addPrimitive(matTrav, "granplaza_storefront_walls");
    const mbGlass = grp.addPrimitive(matGlass, "granplaza_boutique_glass");
    for (const sx of [-21.6, 21.6]) {
      mbTrav.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colSand, { groundY: 0.24 });
      mbGlass.addBox(sx - (sx > 0 ? 0.5 : -0.5), 2.8, 0, 0.08, 4.6, 32.0, [0.88, 0.90, 0.86, 0.36], { groundY: 0.24 });
    }
    for (const sz of [-18.6, 18.6]) {
      for (const sx of [-13.5, 13.5]) mbTrav.addBox(sx, 6.8, sz, 16.2, 13.2, 0.8, colIvory, { groundY: 0.24 });
      mbTrav.addBox(0, 10.2, sz, 11.0, 6.4, 0.8, colIvory, { groundY: 7.0 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (12 Monumental Fluted Rotunda Columns + Panoramic Centerpiece Cylindrical Glass Elevator Core!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbTrav = grp.addPrimitive(matTrav, "rotunda_fluted_columns");
    const mbSteel = grp.addPrimitive(matSteel, "panoramic_elevator_frame");
    const mbGlass = grp.addPrimitive(matGlass, "panoramic_elevator_shaft");

    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      mbTrav.addCylinder(12.6 * Math.cos(a), 0.24, 12.6 * Math.sin(a), 0.44, 0.38, 10.2, 22, colIvory, { flutes: 10, fluteDepth: 0.05, groundY: 0.24 });
      mbSteel.addRing(12.6 * Math.cos(a), 5.6, 12.6 * Math.sin(a), 0.40, 0.50, 0.22, 20, colGold, { groundY: 5.5 });
    }
    // Iconic panoramic glass hydraulic elevator shaft rising in the north chord of the rotunda (0, -7.2 Z)!
    mbGlass.addCylinder(0, 0.24, -7.2, 2.2, 2.2, 11.6, 28, [0.88, 0.90, 0.86, 0.38], { capTop: false, capBottom: false, groundY: 0.24 });
    for (let y = 2.0; y <= 10.0; y += 2.0) mbSteel.addRing(0, y, -7.2, 2.18, 2.34, 0.14, 28, colGold, { groundY: y });
    mbSteel.addCylinder(0, 3.2, -7.2, 1.9, 1.9, 2.4, 24, colDark, { groundY: 3.0 }); // Illuminated elevator cab mid-travel!
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Two-level luxury gallery mezzanines + curved glass guardrails + twin escalators!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbTrav = grp.addPrimitive(matTrav, "granplaza_mezzanine_slabs");
    const mbGlass = grp.addPrimitive(matGlass, "granplaza_balustrades");
    const mbSteel = grp.addPrimitive(matSteel, "granplaza_escalators_rails");

    for (const sx of [-17.4, 17.4]) {
      mbTrav.addBox(sx, 5.6, 0, 7.6, 0.38, 36.4, colIvory, { groundY: 5.4 });
      const rx = sx > 0 ? 13.7 : -13.7;
      mbGlass.addBox(rx, 6.4, 0, 0.08, 1.15, 36.0, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
      mbSteel.addTube([[rx, 7.0, -18.0], [rx, 7.0, 18.0]], 0.044, 12, colGold, { groundY: 6.8 });
    }
    for (const sx of [-9.4, 9.4]) {
      for (let st = 0; st < 20; st++) {
        const u = st / 20;
        mbSteel.addBox(sx, 0.38 + u * 5.2, 14.5 - u * 10.5, 2.0, 0.20, 0.52, colDark, { groundY: 0.24 });
      }
      for (const dx of [-1.05, 1.05]) mbSteel.addTube([[sx + dx, 1.4, 14.6], [sx + dx, 6.6, 4.0]], 0.052, 12, colGold, { groundY: 1.2 });
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Monumental 26m Radial Steel-and-Glass Skylight Rotunda Dome + Oculus Crown!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbSteel = grp.addPrimitive(matSteel, "rotunda_skylight_ribs");
    const mbGlass = grp.addPrimitive(matGlass, "rotunda_skylight_glass");

    mbSteel.addRing(0, 9.8, 0, 12.2, 13.4, 0.72, 48, colDark, { groundY: 9.5 });
    for (let k = 0; k < 20; k++) {
      const a = (TAU * k) / 20;
      const pts = [];
      for (let s = 0; s <= 12; s++) {
        const th = (Math.PI * 0.46 * s) / 12;
        const rad = 12.6 * Math.cos(th);
        pts.push([rad * Math.cos(a), 10.0 + 3.7 * Math.sin(th), rad * Math.sin(a)]);
      }
      mbSteel.addTube(pts, 0.11, 12, colDark, { groundY: 10.0 });
    }
    for (let r = 1; r <= 4; r++) {
      const th = (Math.PI * 0.46 * r) / 5, rad = 12.6 * Math.cos(th);
      mbSteel.addRing(0, 10.0 + 3.7 * Math.sin(th), 0, rad - 0.10, rad + 0.10, 0.16, 44, colGold, { groundY: 10.0 });
    }
    mbGlass.addLathe(0, 10.0, 0, [[12.5, 0.0], [10.6, 1.5], [7.2, 2.8], [3.2, 3.5], [0.0, 3.7]], 36, [0.88, 0.90, 0.86, 0.34], { groundY: 10.0 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Center Rotunda Fashion Showcase Stage + 8 Indoor Palms/Ficus Planters & Benches!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbTrav = grp.addPrimitive(matTrav, "rotunda_planters_and_stage");
    const mbWood = grp.addPrimitive(matWood, "rotunda_kiosks_benches");
    const mbBot = grp.addPrimitive(matBot, "rotunda_indoor_trees");

    mbTrav.addCylinder(0, 0.24, 1.5, 3.2, 3.0, 0.36, 32, colIvory, { groundY: 0.24 });
    mbWood.addCylinder(0, 0.60, 1.5, 2.4, 2.4, 0.08, 28, colTimber, { groundY: 0.6 });
    for (const [px, pz, sd] of [
      [-6.2, -5.5, 2301], [6.2, -5.5, 2302], [-6.2, 5.5, 2303], [6.2, 5.5, 2304],
      [-11.2, 0, 2305], [11.2, 0, 2306], [0, 13.5, 2307], [0, -14.2, 2308],
    ]) {
      mbTrav.addRing(px, 0.24, pz, 1.15, 1.48, 0.54, 20, colIvory, { groundY: 0.24 });
      mbBot.addTreeCluster(px, 0.42, pz, 2, 0.9, 7.8, colDark, colJade, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 15 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "rotunda_amber_coves");
    mbGlow.addRing(0, 9.75, 0, 11.8, 12.2, 0.16, 48, colAmber, { groundY: 9.5, aoStrength: 0.04 });
    for (const sx of [-13.8, 13.8]) mbGlow.addBox(sx, 5.42, 0, 0.22, 0.10, 35.8, colOrange, { groundY: 5.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I23_Root", children: childNodes, isRoot: true, extras: { shardId: "I23", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I23", title: "La Gran Plaza Rotonda Central y Tragaluces", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I23_la_gran_plaza_rotonda_central_y_tragaluces.glb", builderScript: "build_I23.mjs",
    lat: 20.6744, lon: -103.4042, catedralOffsetM: [-5894.8, 0.0, 256.9], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#FFB74D",
    parts: ["I23_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I23_la_gran_plaza_rotonda_central_y_tragaluces.glb:", JSON.stringify(stats));
}

buildLaGranPlazaRotonda();
