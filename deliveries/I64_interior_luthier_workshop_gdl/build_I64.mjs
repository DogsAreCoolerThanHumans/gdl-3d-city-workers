#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: I64 — Walkable Custom Guitar Luthier & Tube Amp Workshop
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I64_interior_luthier_workshop_gdl.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function addCustomGuitar(mbWood, mbMetal, mbDark, cx, y0, cz, yaw, bodyCol, isElectric = true) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const toW = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];
  // Sculpted high-res double-cut / dreadnought body
  mbWood.addSphere(...toW(0, 0.34, 0.03), 0.19, 0.20, isElectric ? 0.038 : 0.072, 20, 28, bodyCol, { groundY: y0 });
  mbWood.addSphere(...toW(0, 0.62, 0.03), 0.15, 0.15, isElectric ? 0.036 : 0.068, 20, 28, bodyCol, { groundY: y0 });
  if (isElectric) {
    mbDark.addBox(...toW(0, 0.42, 0.072), 0.10, 0.045, 0.018, [0.14, 0.12, 0.11, 1], { yaw, groundY: y0 });
    mbDark.addBox(...toW(0, 0.56, 0.072), 0.10, 0.045, 0.018, [0.14, 0.12, 0.11, 1], { yaw, groundY: y0 });
    mbMetal.addBox(...toW(0, 0.32, 0.072), 0.11, 0.032, 0.018, [0.85, 0.80, 0.72, 1], { yaw, groundY: y0 });
  } else {
    mbDark.addSphere(...toW(0, 0.52, 0.10), 0.052, 0.052, 0.012, 12, 16, [0.10, 0.08, 0.07, 1], { groundY: y0 });
  }
  mbWood.addBox(...toW(0, 1.00, 0.03), 0.050, 0.58, 0.028, [0.24, 0.14, 0.08, 1], { yaw, groundY: y0 });
  mbWood.addBox(...toW(0, 1.35, 0.025), 0.080, 0.17, 0.022, bodyCol, { yaw, groundY: y0 });
  for (const sx of [-0.052, 0.052]) {
    for (let p = 0; p < 3; p++) {
      mbMetal.addSphere(...toW(sx, 1.29 + p * 0.046, 0.025), 0.013, 0.013, 0.013, 10, 12, [0.92, 0.74, 0.32, 1], { groundY: y0 });
    }
  }
}

function buildLuthierTubeWorkshop() {
  const scene = new GltfSceneBuilder("I64_Walkable_Guitar_Luthier_Tube_Amp_Workshop");

  const matWood = scene.addMaterial("Madera_Caoba_Arce_Luthier", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.52 });
  const matTolex = scene.addMaterial("Tolex_Y_Rejilla_Amplis", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.12, roughnessFactor: 0.74 });
  const matWall = scene.addMaterial("Muros_Taller_Luthier_I64", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matBrass = scene.addMaterial("Laton_Valvulas_Herrajes", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matGlass = scene.addMaterial("Cristal_Fachada_Taller_I64", { baseColorFactor: [0.88, 0.86, 0.82, 0.38], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matTubeGlow = scene.addMaterial("Bulbos_6L6_Y_Focos_Ambar", { baseColorFactor: [1, 0.86, 0.50, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.56, 0.10] });

  const colWalnut = hexToLinear("#5C3720");
  const colBurst = hexToLinear("#C45824");
  const colBlonde = hexToLinear("#E2C28E");
  const colGold = hexToLinear("#D8914E");
  const colCream = hexToLinear("#EAE0D0");
  const colDark = hexToLinear("#262220");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 18 x 20 m (-9..+9 X, -8..+12 Z), building envelope X in [-8.2..+8.2], Z in [-7.6..+8.0], height 5.2 m
  // OPEN walkable entrance_main at localX = 0.0, localZ = 8.0, widthM = 2.8, heightM = 3.4!

  // 1. walkable_floor_slab (0.16m raised banqueta + warm herringbone hardwood workshop floor!)
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const mbWood = grp.addPrimitive(matWood, "luthier_hardwood_and_sidewalk");
    const mbGlow = grp.addPrimitive(matTubeGlow, "tactile_entry_strip");

    mbWood.addBox(0, 0.02, 10.6, 18.0, 0.04, 2.8, colDark, { groundY: 0.0 });
    mbWood.addBox(0, 0.08, 0.8, 17.6, 0.16, 17.6, colCream, { groundY: 0.0 });
    mbWood.addBox(0, 0.085, 9.65, 17.8, 0.17, 0.28, colCream, { groundY: 0.0 });
    mbWood.addFlatQuad([-1.6, 0.04, 10.9], [1.6, 0.04, 10.9], [1.6, 0.168, 9.5], [-1.6, 0.168, 9.5], colCream, { groundY: 0.0 });
    mbGlow.addBox(0, 0.168, 9.2, 2.8, 0.02, 0.55, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    for (let ix = -7; ix <= 7; ix++) {
      for (let iz = -7; iz <= 7; iz++) {
        mbWood.addBox(ix * 1.04, 0.17, iz * 1.02, 1.0, 0.02, 0.98, (Math.abs(ix) + Math.abs(iz)) % 2 === 0 ? colWalnut : shadeColor(colGold, 0.65), { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // 2. primary_structure (Hollow acoustic timber-slat workshop shell with open +Z doorway!)
  {
    const grp = scene.createMeshGroup("primary_structure");
    const mbWall = grp.addPrimitive(matWall, "workshop_envelope_walls");
    const mbWood = grp.addPrimitive(matWood, "acoustic_cedar_wall_slats");
    const mbGlass = grp.addPrimitive(matGlass, "workshop_display_windows");

    mbWall.addBox(0, 2.66, -7.6, 16.6, 5.0, 0.38, colDark, { groundY: 0.16 });
    mbWall.addBox(-8.2, 2.66, 0.2, 0.38, 5.0, 15.8, colDark, { groundY: 0.16 });
    mbWall.addBox(8.2, 2.66, 0.2, 0.38, 5.0, 15.8, colDark, { groundY: 0.16 });
    // Front (+8.0 Z) flanking window bays LEFT & RIGHT — ZERO wall across [-1.5..+1.5]!
    for (const [cx, w] of [[-4.85, 6.7], [4.85, 6.7]]) {
      mbWall.addBox(cx, 0.56, 8.0, w, 0.80, 0.32, colWalnut, { groundY: 0.16 });
      mbGlass.addBox(cx, 2.28, 8.0, w - 0.3, 2.64, 0.06, [0.88, 0.86, 0.82, 0.36], { groundY: 0.96 });
      mbWall.addBox(cx, 4.38, 8.0, w, 1.56, 0.32, colWalnut, { groundY: 3.6 });
    }
    mbWall.addBox(0, 4.38, 8.0, 3.0, 1.56, 0.32, colWalnut, { groundY: 3.6 });
    // Roof slab + exposed timber acoustic ceiling beams + parapet walls
    mbWall.addBox(0, 5.16, 0.2, 16.8, 0.28, 16.0, colBurst, { groundY: 5.0 });
    for (let z = -6.4; z <= 6.4; z += 2.1) mbWood.addBox(0, 4.86, z, 16.0, 0.26, 0.22, colWalnut, { groundY: 4.5 });
    // Vertical cedar acoustic slats along interior walls
    for (let z = -7.0; z <= 7.0; z += 0.44) {
      mbWood.addBox(-7.92, 2.55, z, 0.10, 4.5, 0.14, colGold, { groundY: 0.2 });
      mbWood.addBox(7.92, 2.55, z, 0.10, 4.5, 0.14, colGold, { groundY: 0.2 });
    }
    childNodes.push(scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // 3. entrance_main (100% OPEN 2.8m x 3.4m brass-framed glass shop portal!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbBrass = grp.addPrimitive(matBrass, "entrance_brass_portal");
    const mbGlass = grp.addPrimitive(matGlass, "open_door_leaves");
    for (const sx of [-1.46, 1.46]) mbBrass.addBox(sx, 1.88, 8.0, 0.14, 3.42, 0.28, colGold, { groundY: 0.16 });
    mbBrass.addBox(0, 3.58, 8.0, 3.06, 0.16, 0.30, colGold, { groundY: 3.5 });
    for (const sx of [-1.52, 1.52]) mbGlass.addBox(sx, 1.84, 7.25, 0.06, 3.30, 1.32, [0.90, 0.88, 0.84, 0.42], { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 4. architectural_canopy (Timber-and-steel boutique luthier awning + outdoor acoustic lounge!)
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const mbWood = grp.addPrimitive(matWood, "canopy_timber_louvers");
    const mbBrass = grp.addPrimitive(matBrass, "canopy_steel_struts");
    mbBrass.addBox(0, 3.92, 9.0, 16.4, 0.18, 2.0, colDark, { groundY: 3.8 });
    for (let x = -7.6; x <= 7.6; x += 0.65) mbWood.addBox(x, 3.92, 9.0, 0.12, 0.22, 1.92, colGold, { groundY: 3.8 });
    for (const sx of [-7.6, -2.4, 2.4, 7.6]) mbBrass.addTube([[sx, 3.92, 9.8], [sx, 4.75, 8.05]], 0.04, 10, colDark, { groundY: 3.9 });
    childNodes.push(scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // 5. interior_furniture_or_facade (32 Custom Guitars on wall racks, 6 Tube-Amp 4x12 Stacks with Glowing 6L6 Tubes, Luthier Workbenches & Pedalboards!)
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const mbWood = grp.addPrimitive(matWood, "custom_guitars_and_workbenches");
    const mbTolex = grp.addPrimitive(matTolex, "amp_4x12_stacks_and_cabs");
    const mbBrass = grp.addPrimitive(matBrass, "hardware_knobs_and_clamps");
    const mbGlow = grp.addPrimitive(matTubeGlow, "glowing_6l6_power_tubes");

    const finishCols = [colBlonde, colBurst, colWalnut, colOrange, colJade, colGold];
    // 5a. 18 Custom Electric & Acoustic Guitars displayed on West & East boutique showcase walls!
    for (let i = 0; i < 9; i++) {
      const gz = -5.4 + i * 1.45;
      addCustomGuitar(mbWood, mbBrass, mbTolex, -7.55, 1.35, gz, Math.PI * 0.5, finishCols[i % 6], i % 3 !== 0);
      addCustomGuitar(mbWood, mbBrass, mbTolex, 7.55, 1.35, gz, -Math.PI * 0.5, finishCols[(i + 2) % 6], i % 3 !== 1);
    }

    // 5b. 6 Iconic Full-Stack Tube Amplifiers + 4x12 Cabinets lining the Back Wall (-6.6 Z) with glowing 6L6GC power tubes!
    for (let a = 0; a < 6; a++) {
      const ax = -5.5 + a * 2.2;
      // 4x12 Speaker cabinet (0.78 x 0.78 x 0.42 m) + 4 sculpted speaker cones behind grille!
      mbTolex.addBox(ax, 0.58, -6.65, 0.82, 0.82, 0.44, colDark, { groundY: 0.16 });
      for (const [dx, dy] of [[-0.20, 0.40], [0.20, 0.40], [-0.20, 0.78], [0.20, 0.78]]) {
        mbBrass.addRing(ax + dx, dy, -6.41, 0.12, 0.16, 0.03, 18, colGold, { groundY: 0.2 });
      }
      // 50W/100W Tube Amp Head sitting atop 4x12 cabinet + brass control knobs + 4 glowing vacuum tubes!
      mbTolex.addBox(ax, 1.18, -6.65, 0.76, 0.34, 0.34, a % 2 === 0 ? colDark : colWalnut, { groundY: 1.0 });
      for (let kn = 0; kn < 7; kn++) mbBrass.addCylinder(ax - 0.27 + kn * 0.09, 1.14, -6.46, 0.016, 0.014, 0.03, 10, colGold, { groundY: 1.1 });
      for (let tb = 0; tb < 4; tb++) {
        mbGlow.addCylinder(ax - 0.22 + tb * 0.15, 1.36, -6.68, 0.024, 0.022, 0.12, 12, colAmber, { groundY: 1.3, aoStrength: 0.04 });
      }
    }

    // 5c. 2 Heavy Hardwood Luthier Craft Workbenches (Center-Left & Center-Right) with Guitar Bodies in Jigs, Tube Chassis & Clamps!
    for (const [bx, bz] of [[-3.4, 0.8], [3.4, 0.8]]) {
      mbWood.addBox(bx, 1.02, bz, 2.2, 0.14, 4.4, colBlonde, { groundY: 0.16 });
      for (const [dx, dz] of [[-0.95, -2.0], [0.95, -2.0], [0.95, 2.0], [-0.95, 2.0]]) mbWood.addBox(bx + dx, 0.56, bz + dz, 0.14, 0.82, 0.14, colWalnut, { groundY: 0.16 });
      // Guitar body in wooden luthier bending jig + 10 brass spool clamps + boutique pedalboard!
      mbWood.addCylinder(bx, 1.10, bz - 0.8, 0.24, 0.24, 0.08, 24, colBurst, { groundY: 1.1 });
      mbWood.addCylinder(bx, 1.10, bz - 0.42, 0.18, 0.18, 0.08, 22, colBurst, { groundY: 1.1 });
      for (let k = 0; k < 10; k++) {
        const a = (TAU * k) / 10;
        mbBrass.addCylinder(bx + 0.26 * Math.cos(a), 1.10, bz - 0.8 + 0.26 * Math.sin(a), 0.022, 0.022, 0.22, 10, colGold, { groundY: 1.1 });
      }
      // Sculpted guitar pedalboard with 8 stompboxes + footswitches
      mbTolex.addBox(bx, 1.14, bz + 1.1, 0.92, 0.08, 0.52, colDark, { groundY: 1.1 });
      for (let p = 0; p < 8; p++) {
        const px = bx - 0.34 + (p % 4) * 0.22, pz = bz + 0.98 + Math.floor(p / 4) * 0.24;
        mbBrass.addBox(px, 1.21, pz, 0.14, 0.07, 0.16, finishCols[p % 6], { groundY: 1.15 });
        mbGlow.addSphere(px, 1.25, pz - 0.04, 0.012, 0.012, 0.012, 6, 8, colOrange, { groundY: 1.2, aoStrength: 0.04 });
      }
    }

    // 5d. Central Boutique Tone-Testing Lounge Stools & 4 Hero Guitars on Floor Stands!
    for (const [gx, gz, idx] of [[-1.6, -3.2, 0], [1.6, -3.2, 1], [-1.6, 4.4, 2], [1.6, 4.4, 3]]) {
      addCustomGuitar(mbWood, mbBrass, mbTolex, gx, 0.22, gz, gx < 0 ? 0.45 : -0.45, finishCols[idx], true);
      mbWood.addCylinder(gx * 0.45, 0.16, gz, 0.20, 0.18, 0.68, 16, colWalnut, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // 6. warm_oled_lighting (Gallery brass track rails + 36 warm spotlights + glowing marquee!)
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const mbBrass = grp.addPrimitive(matBrass, "spotlight_tracks");
    const mbGlow = grp.addPrimitive(matTubeGlow, "warm_amber_spotlights");
    for (const tx of [-5.8, 0.0, 5.8]) {
      mbBrass.addTube([[tx, 4.55, -6.8], [tx, 4.55, 6.8]], 0.036, 10, colDark, { groundY: 4.5 });
      for (let z = -6.0; z <= 6.0; z += 1.5) {
        mbBrass.addCylinder(tx, 4.25, z, 0.085, 0.075, 0.26, 14, colDark, { groundY: 4.2 });
        mbGlow.addSphere(tx, 4.22, z, 0.07, 0.07, 0.07, 10, 12, colAmber, { groundY: 4.2, aoStrength: 0.04 });
      }
    }
    mbGlow.addBox(0, 4.42, 8.22, 6.4, 0.56, 0.14, colOrange, { groundY: 4.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "warm_oled_lighting", mesh: grp.index }));
  }

  scene.addNode({ name: "I64_Luthier_Workshop_Root", children: childNodes, isRoot: true, extras: { shardId: "I64", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I64", title: "Walkable Custom Guitar Luthier & Tube Amp Workshop", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I64_interior_luthier_workshop_gdl.glb", builderScript: "build_I64.mjs",
    lat: 20.6731, lon: -103.4242, catedralOffsetM: [-7974.1, 0.0, 400.8], yawDeg: 0.0,
    dimensionsM: { widthX: 18.0, heightY: 5.4, depthZ: 20.0 }, uiAccentHex: "#FF6B00",
    parts: ["primary_structure", "entrance_main", "walkable_floor_slab", "architectural_canopy", "interior_furniture_or_facade", "warm_oled_lighting"],
    entrances: [{ id: "entrance_main", streetName: "Acceso Principal", side: "+Z", localX: 0.0, localZ: 8.0, widthM: 2.8, heightM: 3.4, hollowDepthM: 6.0 }],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I64_interior_luthier_workshop_gdl.glb:", JSON.stringify(stats));
}

buildLuthierTubeWorkshop();
