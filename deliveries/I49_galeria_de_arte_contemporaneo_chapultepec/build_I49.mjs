#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I49 — Galería de Arte Contemporáneo Chapultepec
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I49_galeria_de_arte_contemporaneo_chapultepec.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildGaleriaArteChapultepec() {
  const scene = new GltfSceneBuilder("I49_Galeria_Arte_Contemporaneo_Chapultepec");

  const matGallery = scene.addMaterial("Muros_Blanco_Galeria_I49", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matWood = scene.addMaterial("Piso_Roble_Bancas_I49", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.54 });
  const matSculpt = scene.addMaterial("Esculturas_Bronce_Terracota_I49", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.72, roughnessFactor: 0.28 });
  const matSteel = scene.addMaterial("Rieles_Escaleras_Acero_I49", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Tragaluz_Barandal_Cristal_I49", { baseColorFactor: [0.88, 0.90, 0.86, 0.40], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Spotlights_Museo_Ambar_I49", { baseColorFactor: [1, 0.92, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.64, 0.16] });

  const colCream = hexToLinear("#E3D4BE");
  const colSand = hexToLinear("#C48A5A");
  const colTerra = hexToLinear("#7E3F2B");
  const colDark = hexToLinear("#3B3734");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colWhite = hexToLinear("#F4EFE6");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m (-22..+22 X, 0..13.8 Y, -19..+19 Z) — Walkable contemporary art museum & sculpture atrium in Colonia Americana!

  // 1. Walkable_Floor_Slab_Y0 (Polished pale oak & travertine gallery floor)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mbWood = grp.addPrimitive(matWood, "gallery_hardwood_floor");
    mbWood.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colCream, { groundY: 0.0 });
    for (let x = -18; x <= 18; x += 3.0) mbWood.addBox(x, 0.246, 0, 0.06, 0.014, 36.4, colSand, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Crisp gallery white-cube walls + freestanding partition exhibition walls + wide 7m open portals!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbWall = grp.addPrimitive(matGallery, "gallery_walls_and_partitions");
    for (const sx of [-21.6, 21.6]) mbWall.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colWhite, { groundY: 0.24 });
    for (const sz of [-18.6, 18.6]) {
      for (const sx of [-13.0, 13.0]) mbWall.addBox(sx, 6.8, sz, 17.2, 13.2, 0.8, colWhite, { groundY: 0.24 });
      mbWall.addBox(0, 10.0, sz, 9.2, 6.8, 0.8, colWhite, { groundY: 6.6 });
    }
    // 4 Freestanding sculptural exhibition partition walls framing the central sculpture court!
    for (const [px, pz] of [[-9.5, -6.5], [9.5, -6.5], [-9.5, 6.5], [9.5, 6.5]]) {
      mbWall.addBox(px, 2.6, pz, 0.42, 4.8, 7.6, colWhite, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (Slender architectural concrete & travertine gallery columns + monumental entry arches!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbWall = grp.addPrimitive(matGallery, "gallery_columns_and_arches");
    for (const sx of [-14.2, 14.2]) {
      mbWall.addArcadeRow(sx, 0.24, 0, 5, 6.2, 5.4, 0.85, 0.54, colWhite, { yaw: sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, segs: 16, groundY: 0.24 });
      for (let z = -15; z <= 15; z += 7.5) mbWall.addCylinder(sx, 5.6, z, 0.32, 0.28, 7.6, 22, colCream, { flutes: 10, fluteDepth: 0.04, groundY: 5.6 });
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Floating contemporary sculpture gallery mezzanine + glass balustrades + sculptural spiral stair!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbWall = grp.addPrimitive(matGallery, "gallery_mezzanine_slabs");
    const mbGlass = grp.addPrimitive(matGlass, "gallery_glass_guardrails");
    const mbSteel = grp.addPrimitive(matSteel, "gallery_floating_stairs");

    for (const sx of [-17.6, 17.6]) {
      mbWall.addBox(sx, 5.6, 0, 7.2, 0.36, 36.4, colWhite, { groundY: 5.4 });
      const rx = sx > 0 ? 14.1 : -14.1;
      mbGlass.addBox(rx, 6.4, 0, 0.08, 1.15, 36.0, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
      mbSteel.addTube([[rx, 7.0, -18.0], [rx, 7.0, 18.0]], 0.040, 12, colDark, { groundY: 6.8 });
    }
    mbWall.addBox(0, 5.6, -15.0, 28.4, 0.36, 6.4, colWhite, { groundY: 5.4 });
    mbGlass.addBox(0, 6.4, -11.9, 28.0, 1.15, 0.08, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
    // Sculptural cantilevered steel-and-oak staircase rising along North gallery wall
    for (let st = 0; st < 22; st++) {
      const u = st / 22;
      mbSteel.addBox(-11.5 + u * 10.5, 0.38 + u * 5.2, -14.8, 0.48, 0.16, 2.4, colDark, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Sawtooth museum daylight louvers + architectural skylight waffle grid!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbWall = grp.addPrimitive(matGallery, "sawtooth_daylight_baffles");
    const mbSteel = grp.addPrimitive(matSteel, "skylight_steel_grid");
    const mbGlass = grp.addPrimitive(matGlass, "museum_skylight_glazing");

    for (let z = -16; z <= 16; z += 4.0) {
      mbWall.addBox(0, 12.6, z, 42.4, 1.15, 0.28, colWhite, { groundY: 12.0 });
      mbSteel.addTube([[-21.0, 11.8, z], [21.0, 11.8, z]], 0.065, 14, colDark, { groundY: 11.5 });
    }
    for (let x = -18; x <= 18; x += 6.0) mbSteel.addTube([[x, 12.2, -18.0], [x, 12.2, 18.0]], 0.075, 14, colDark, { groundY: 12.0 });
    mbGlass.addBox(0, 13.5, 0, 42.8, 0.10, 36.8, [0.90, 0.92, 0.88, 0.34], { groundY: 13.0 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Hero Monumental Torus & Mobius Bronze Sculptures on Pedestals, Framed Modern Art Canvases & Oak Gallery Benches!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbSculpt = grp.addPrimitive(matSculpt, "contemporary_bronze_terracotta_sculptures");
    const mbWall = grp.addPrimitive(matGallery, "museum_pedestals_and_frames");
    const mbWood = grp.addPrimitive(matWood, "museum_oak_benches");

    // 6a. Centerpiece Monumental Golden Bronze Torus & Interlocking Mobius Sculpture at Atrium Heart (0, 0)!
    mbWall.addCylinder(0, 0.24, 0, 2.2, 2.2, 0.72, 44, colWhite, { groundY: 0.24 });
    const tPts = [];
    for (let i = 0; i <= 76; i++) {
      const a = (TAU * i) / 76;
      tPts.push([1.85 * Math.cos(a), 2.95 + 1.55 * Math.sin(a), 0.75 * Math.sin(a * 2)]);
    }
    mbSculpt.addTube(tPts, 0.32, 36, colGold, { groundY: 1.0 });
    const tPts2 = [];
    for (let i = 0; i <= 76; i++) {
      const a = (TAU * i) / 76;
      tPts2.push([0.85 * Math.sin(a * 2), 2.95 + 1.35 * Math.cos(a), 1.75 * Math.sin(a)]);
    }
    mbSculpt.addTube(tPts2, 0.24, 30, colOrange, { groundY: 1.0 });

    // 6b. 8 Flanking Abstract Sculptures on Crisp Museum Pedestals (4 Ground + 4 Mezzanine)!
    const pedCoords = [
      [-4.8, 0.24, -6.5, colTerra], [4.8, 0.24, -6.5, colJade], [-4.8, 0.24, 6.5, colOrange], [4.8, 0.24, 6.5, colGold],
      [-17.2, 5.78, -9.0, colGold], [17.2, 5.78, -9.0, colTerra], [-17.2, 5.78, 9.0, colJade], [17.2, 5.78, 9.0, colOrange],
    ];
    for (let idx = 0; idx < pedCoords.length; idx++) {
      const [px, py, pz, col] = pedCoords[idx];
      mbWall.addBox(px, py + 0.60, pz, 1.15, 1.20, 1.15, colWhite, { groundY: py });
      if (idx % 2 === 0) {
        mbSculpt.addLathe(px, py + 1.20, pz, [[0.34, 0.0], [0.16, 0.45], [0.46, 0.92], [0.18, 1.38], [0.38, 1.82], [0.0, 2.15]], 36, col, { groundY: py + 1.2 });
      } else {
        mbSculpt.addSphere(px, py + 1.92, pz, 0.56, 0.72, 0.56, 28, 38, col, { groundY: py + 1.2 });
        mbSculpt.addRing(px, py + 1.92, pz, 0.62, 0.72, 0.10, 40, colGold, { groundY: py + 1.6 });
      }
    }
    // 6c. 16 Large Framed Abstract Paintings mounted across Perimeter & Partition Gallery Walls!
    const artCols = [colTerra, colOrange, colJade, colGold, colAmber, colSand];
    let artIdx = 0;
    for (const [px, pz] of [[-9.5, -6.5], [9.5, -6.5], [-9.5, 6.5], [9.5, 6.5]]) {
      for (const side of [-0.24, 0.24]) {
        mbWall.addBox(px + side, 2.45, pz, 0.08, 2.4, 3.6, colDark, { groundY: 1.2 });
        mbSculpt.addBox(px + side * 1.18, 2.45, pz, 0.04, 2.1, 3.3, artCols[artIdx++ % artCols.length], { groundY: 1.2 });
      }
    }
    // 6d. 6 Minimalist Solid-Oak Museum Viewing Benches
    for (const [bx, bz] of [[-5.2, 0], [5.2, 0], [0, -10.5], [0, 10.5], [-17.5, 0], [17.5, 0]]) {
      mbWood.addBox(bx, 0.66, bz, 2.8, 0.14, 0.85, colSand, { groundY: 0.24 });
      for (const lx of [-1.1, 1.1]) mbWood.addBox(bx + lx, 0.42, bz, 0.16, 0.36, 0.72, colDark, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves (Gallery track-spotlight rails with 48 focused museum spotlights + mezzanine light coves!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbSteel = grp.addPrimitive(matSteel, "museum_track_spotlights");
    const mbGlow = grp.addPrimitive(matGlow, "museum_spot_lenses_and_coves");
    for (const tx of [-10.0, -4.5, 4.5, 10.0]) {
      mbSteel.addTube([[tx, 9.8, -16.0], [tx, 9.8, 16.0]], 0.04, 16, colDark, { groundY: 9.5 });
      for (let z = -15; z <= 15; z += 2.0) {
        mbSteel.addCylinder(tx, 9.45, z, 0.09, 0.08, 0.28, 20, colDark, { groundY: 9.4 });
        mbGlow.addSphere(tx, 9.42, z, 0.075, 0.075, 0.075, 14, 18, colAmber, { groundY: 9.4, aoStrength: 0.04 });
      }
    }
    for (const sx of [-14.2, 14.2]) mbGlow.addBox(sx, 5.42, 0, 0.20, 0.10, 35.8, colAmber, { groundY: 5.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I49_Root", children: childNodes, isRoot: true, extras: { shardId: "I49", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I49", title: "Galeria de Arte Contemporaneo Chapultepec", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I49_galeria_de_arte_contemporaneo_chapultepec.glb", builderScript: "build_I49.mjs",
    lat: 20.6728, lon: -103.3688, catedralOffsetM: [-2214.5, 0.0, 434.0], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#FFB74D",
    parts: ["I49_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I49_galeria_de_arte_contemporaneo_chapultepec.glb:", JSON.stringify(stats));
}

buildGaleriaArteChapultepec();
