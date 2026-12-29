#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I50 — Foro Rock Independiente Colonia Americana
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I50_foro_rock_independiente_colonia_americana.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildForoRockAmericana() {
  const scene = new GltfSceneBuilder("I50_Foro_Rock_Independiente_Col_Americana");

  const matBrick = scene.addMaterial("Ladrillo_Acustico_Foro_I50", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.86 });
  const matWood = scene.addMaterial("Escenario_Barra_Madera_I50", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Trusses_Bafles_Acero_I50", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.30 });
  const matAmp = scene.addMaterial("Tolex_Amplis_Bateria_I50", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.72 });
  const matGlow = scene.addMaterial("Luces_Escenario_Ambar_I50", { baseColorFactor: [1, 0.88, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.54, 0.10] });

  const colCream = hexToLinear("#E3D4BE");
  const colCopper = hexToLinear("#C48A5A");
  const colBrick = hexToLinear("#7E3F2B");
  const colDark = hexToLinear("#3B3734");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m (-22..+22 X, 0..13.8 Y, -19..+19 Z) — Walkable Colonia Americana indie rock live venue!

  // 1. Walkable_Floor_Slab_Y0 (Polished dark concrete standing mosh floor + elevated timber concert stage!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mbConc = grp.addPrimitive(matBrick, "foro_concrete_floor");
    const mbWood = grp.addPrimitive(matWood, "foro_concert_stage_deck");
    mbConc.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colDark, { groundY: 0.0 });
    // Raised hardwood live concert stage on North end (Z = -18.2..-9.2 m, width 22 m, Y = 1.25 m)
    mbWood.addBox(0, 0.74, -13.6, 22.0, 1.0, 8.8, colBrick, { groundY: 0.24 });
    mbWood.addBox(0, 1.26, -13.6, 22.4, 0.08, 9.0, colCopper, { groundY: 1.2 });
    // Side stage access steps
    for (let s = 0; s < 5; s++) {
      mbWood.addBox(-11.6 - s * 0.42, 0.34 + (4 - s) * 0.20, -10.5, 0.42, 0.20, 2.2, colCopper, { groundY: 0.24 });
      mbWood.addBox(11.6 + s * 0.42, 0.34 + (4 - s) * 0.20, -10.5, 0.42, 0.20, 2.2, colCopper, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Exposed Colonia Americana brick warehouse walls with wide 6m unobstructed open portals!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbBrick = grp.addPrimitive(matBrick, "foro_exposed_brick_walls");
    const mbWood = grp.addPrimitive(matWood, "acoustic_diffuser_baffles");

    for (const sx of [-21.6, 21.6]) {
      mbBrick.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colBrick, { groundY: 0.24 });
      for (let z = -15; z <= 15; z += 1.6) mbWood.addBox(sx - (sx > 0 ? 0.52 : -0.52), 4.8, z, 0.22, 7.6, 0.34, colCopper, { groundY: 1.0 });
    }
    mbBrick.addBox(0, 6.8, -18.6, 43.2, 13.2, 0.8, colDark, { groundY: 0.24 });
    // South entry wall (+18.6 Z) with 100% OPEN 7m wide street entrance portal at X in [-3.5..+3.5]!
    for (const sx of [-12.6, 12.6]) mbBrick.addBox(sx, 6.8, 18.6, 18.0, 13.2, 0.8, colBrick, { groundY: 0.24 });
    mbBrick.addBox(0, 9.8, 18.6, 7.6, 7.2, 0.8, colBrick, { groundY: 6.2 });
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (Industrial riveted steel I-beam columns + brick factory arches!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbSteel = grp.addPrimitive(matSteel, "industrial_steel_columns");
    const mbBrick = grp.addPrimitive(matBrick, "warehouse_brick_arches");
    for (const sx of [-14.2, 14.2]) {
      mbBrick.addArcadeRow(sx, 0.24, 2.0, 5, 5.4, 5.2, 0.85, 0.58, colBrick, { yaw: sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, segs: 12, groundY: 0.24 });
      for (let z = -14; z <= 14; z += 7.0) mbSteel.addCylinder(sx, 0.24, z, 0.24, 0.22, 12.6, 16, colDark, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (U-shaped VIP viewing balcony mezzanine + FOH sound-engineer booth + industrial steel stairs!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbWood = grp.addPrimitive(matWood, "vip_mezzanine_decks");
    const mbSteel = grp.addPrimitive(matSteel, "mezzanine_railings_and_stairs");

    for (const sx of [-17.8, 17.8]) {
      mbWood.addBox(sx, 5.6, 2.0, 7.2, 0.36, 32.0, colCopper, { groundY: 5.4 });
      const rx = sx > 0 ? 14.3 : -14.3;
      mbSteel.addTube([[rx, 6.72, -13.8], [rx, 6.72, 17.8]], 0.045, 12, colDark, { groundY: 6.5 });
      for (let z = -13; z <= 17; z += 1.5) mbSteel.addCylinder(rx, 5.78, z, 0.025, 0.025, 0.94, 8, colDark, { groundY: 5.7 });
    }
    // Rear South mezzanine balcony connecting West & East VIP wings (Z = 12..18 m, Y = 5.6 m)
    mbWood.addBox(0, 5.6, 15.0, 29.0, 0.36, 6.4, colCopper, { groundY: 5.4 });
    mbSteel.addTube([[-14.3, 6.72, 11.9], [14.3, 6.72, 11.9]], 0.045, 12, colDark, { groundY: 6.5 });
    for (let x = -13; x <= 13; x += 1.5) mbSteel.addCylinder(x, 5.78, 11.9, 0.025, 0.025, 0.94, 8, colDark, { groundY: 5.7 });
    // Industrial steel stairs on West & East climbing to VIP mezzanine
    for (const sx of [-12.2, 12.2]) {
      for (let st = 0; st < 18; st++) {
        const u = st / 18;
        mbSteel.addBox(sx, 0.38 + u * 5.2, 10.5 - u * 8.5, 2.2, 0.16, 0.44, colDark, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Heavy box-truss concert lighting rig grid + acoustic warehouse roof beams!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbSteel = grp.addPrimitive(matSteel, "concert_box_truss_rig");
    const mbBrick = grp.addPrimitive(matBrick, "warehouse_roof_shell");

    mbBrick.addBox(0, 13.5, 0, 43.6, 0.40, 37.6, colDark, { groundY: 13.0 });
    // 8 Full-span aluminum box-truss concert lighting bridges + dense diagonal lacing across hall (Y = 10.6..11.4 m)
    for (const tz of [-16.0, -12.0, -8.0, -4.0, 0.0, 4.0, 9.0, 14.0]) {
      for (const dy of [10.6, 11.3]) {
        mbSteel.addTube([[-19.5, dy, tz - 0.3], [19.5, dy, tz - 0.3]], 0.055, 16, colCream, { groundY: 10.5 });
        mbSteel.addTube([[-19.5, dy, tz + 0.3], [19.5, dy, tz + 0.3]], 0.055, 16, colCream, { groundY: 10.5 });
      }
      for (let x = -18; x <= 18; x += 1.5) {
        mbSteel.addTube([[x, 10.6, tz - 0.3], [x + 0.75, 11.3, tz + 0.3]], 0.032, 10, colGold, { groundY: 10.5 });
        mbSteel.addTube([[x, 10.6, tz + 0.3], [x + 0.75, 11.3, tz - 0.3]], 0.032, 10, colGold, { groundY: 10.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Full Backline: Dual 4x12 Guitar Half-Stacks, 5-Piece Drum Kit, Hanging Line-Array PA Speakers, FOH Mixing Desk & Craft Beer Bar!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbAmp = grp.addPrimitive(matAmp, "backline_amps_pa_and_drums");
    const mbSteel = grp.addPrimitive(matSteel, "drum_hardware_cymbals_mics");
    const mbWood = grp.addPrimitive(matWood, "craft_beer_bar_and_foh");

    // 6a. Hanging Twin Concert Line-Array PA Stacks flanking stage (±10.6 X, Z = -9.6, Y = 5.4..9.4 m) + Subwoofers!
    for (const sx of [-10.6, 10.6]) {
      for (let b = 0; b < 7; b++) mbAmp.addBox(sx, 5.6 + b * 0.54, -9.6, 1.35, 0.46, 0.72, colDark, { groundY: 5.0 });
      for (let sub = 0; sub < 3; sub++) mbAmp.addBox(sx + (sx > 0 ? -1.4 : 1.4) * sub, 0.76, -8.4, 1.15, 1.02, 0.92, colDark, { groundY: 0.24 });
    }
    // 6b. 4 Iconic 4x12 Tube Guitar & Bass Amplifier Full-Stacks across stage backline (Z = -16.2 m)!
    for (const ax of [-6.8, -4.6, 4.6, 6.8]) {
      mbAmp.addBox(ax, 1.72, -16.2, 0.92, 0.92, 0.48, colDark, { groundY: 1.3 });
      mbAmp.addBox(ax, 2.64, -16.2, 0.92, 0.92, 0.48, colDark, { groundY: 2.2 });
      mbAmp.addBox(ax, 3.28, -16.2, 0.86, 0.36, 0.36, colGold, { groundY: 3.1 });
      for (const [dx, dy] of [[-0.22, 1.52], [0.22, 1.52], [-0.22, 1.92], [0.22, 1.92]]) mbSteel.addRing(ax + dx, dy, -15.94, 0.14, 0.18, 0.04, 16, colCopper, { groundY: 1.3 });
    }
    // 6c. Center Stage 5-Piece Rock Drum Kit on Riser (Z = -15.2 m) with bass drum, toms, snare & brass cymbals!
    mbWood.addBox(0, 1.46, -15.2, 3.6, 0.32, 2.6, colDark, { groundY: 1.3 });
    mbAmp.addTube([[0, 1.98, -15.4], [0, 1.98, -14.8]], 0.36, 26, colBrick, { groundY: 1.6 }); // Kick drum!
    for (const [tx, ty, tz, tr] of [[-0.32, 2.38, -15.0, 0.16], [0.32, 2.38, -15.0, 0.16], [0.68, 1.92, -15.4, 0.22], [-0.56, 2.02, -15.5, 0.18]]) {
      mbAmp.addCylinder(tx, ty, tz, tr, tr, 0.26, 20, colBrick, { groundY: 1.6 });
    }
    for (const [cx, cy, cz, cr] of [[-0.95, 2.68, -15.0, 0.26], [0.95, 2.74, -15.0, 0.28], [1.18, 2.52, -15.5, 0.32], [-1.08, 2.38, -15.6, 0.20]]) {
      mbSteel.addCylinder(cx, 1.62, cz, 0.018, 0.015, cy - 1.62, 10, colCream, { groundY: 1.6 });
      mbSteel.addCylinder(cx, cy, cz, cr, cr * 0.4, 0.03, 22, colGold, { groundY: cy });
    }
    // 6d. FOH Sound & Lighting Console Island (Z = +7.5 m) + Craft Beer Bar along West Wall (-18.2 X)!
    mbWood.addBox(0, 0.78, 7.5, 4.2, 1.08, 1.6, colDark, { groundY: 0.24 });
    mbWood.addBox(-18.2, 0.78, 2.0, 1.4, 1.08, 12.6, colCopper, { groundY: 0.24 });
    for (let s = 0; s < 10; s++) mbSteel.addCylinder(-16.6, 0.24, -3.5 + s * 1.2, 0.18, 0.18, 0.76, 14, colDark, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves (42 Stage PAR-Can Spotlights on Trusses + Stage Footlights + Glowing Bar Backlight!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbSteel = grp.addPrimitive(matSteel, "stage_par_can_housings");
    const mbGlow = grp.addPrimitive(matGlow, "stage_amber_par_beams_and_coves");

    for (const tz of [-16.0, -12.0, -8.0, -4.0, 0.0, 4.0]) {
      for (let i = -5; i <= 5; i++) {
        const lx = i * 2.8;
        mbSteel.addCylinder(lx, 10.1, tz, 0.14, 0.12, 0.36, 20, colDark, { groundY: 10.0 });
        mbGlow.addSphere(lx, 10.05, tz, 0.12, 0.10, 0.12, 14, 18, Math.abs(i) % 2 === 0 ? colOrange : colAmber, { groundY: 10.0, aoStrength: 0.04 });
      }
    }
    for (let x = -9; x <= 9; x += 2.25) mbGlow.addBox(x, 1.32, -9.2, 0.56, 0.12, 0.22, colAmber, { groundY: 1.2, aoStrength: 0.04 });
    mbGlow.addBox(-20.8, 2.8, 2.0, 0.18, 2.2, 11.4, colAmber, { groundY: 1.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I50_Root", children: childNodes, isRoot: true, extras: { shardId: "I50", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I50", title: "Foro Rock Independiente Colonia Americana", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I50_foro_rock_independiente_colonia_americana.glb", builderScript: "build_I50.mjs",
    lat: 20.6716, lon: -103.3668, catedralOffsetM: [-2006.5, 0.0, 566.9], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#FFB74D",
    parts: ["I50_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I50_foro_rock_independiente_colonia_americana.glb:", JSON.stringify(stats));
}

buildForoRockAmericana();
