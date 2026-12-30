#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I41 — MUSA Galería Principal de Exposiciones
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I41_musa_galeria_principal_de_exposiciones.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildMusaGaleriaPrincipal() {
  const scene = new GltfSceneBuilder("I41_MUSA_Galeria_Principal_de_Exposiciones");

  const matMarble = scene.addMaterial("Marmol_Cantera_MUSA_I41", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.42 });
  const matWall = scene.addMaterial("Muros_Museo_MUSA_I41", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matBronze = scene.addMaterial("Esculturas_Marcos_Bronce_I41", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matArt = scene.addMaterial("Obras_Murales_MUSA_I41", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.62 });
  const matGlass = scene.addMaterial("Tragaluz_Y_Vitrinas_MUSA_I41", { baseColorFactor: [0.88, 0.90, 0.86, 0.38], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Reflectores_Galeria_Ambar_I41", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m — Iconic Museo de las Artes Universidad de Guadalajara (MUSA) Grand Neoclassical Gallery Hall with Coffered Dome, Arched Colonnades & Contemporary Sculptures!

  // 1. Walkable_Floor_Slab_Y0 (Polished MUSA marble gallery floor with decorative neoclassical border inlay!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mb = grp.addPrimitive(matMarble, "musa_polished_marble_floor");
    mb.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colIvory, { groundY: 0.0 });
    mb.addRing(0, 0.25, 0, 5.2, 5.8, 0.02, 48, colTerra, { groundY: 0.24 });
    mb.addRing(0, 0.25, 0, 9.6, 10.2, 0.02, 48, colWarmStone, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Grand museum gallery walls with framed contemporary exhibitions + open 8m neoclassical portal arches!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbWall = grp.addPrimitive(matWall, "musa_gallery_walls");
    const mbArt = grp.addPrimitive(matArt, "musa_framed_paintings");
    const mbBronze = grp.addPrimitive(matBronze, "musa_gilded_frames");

    for (const sx of [-21.6, 21.6]) {
      mbWall.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colIvory, { groundY: 0.24 });
      // 6 Monumental Gilded-Frame Gallery Canvases hanging along both East & West walls!
      const artCols = [colTerra, colJade, colOrange, colWarmStone, colAmber, colDark];
      for (let i = 0; i < 5; i++) {
        const az = -12.0 + i * 6.0;
        const fx = sx - (sx > 0 ? 0.48 : -0.48);
        mbBronze.addBox(fx, 3.0, az, 0.14, 2.8, 3.8, colWarmStone, { groundY: 1.5 });
        mbArt.addBox(fx - (sx > 0 ? 0.08 : -0.08), 3.0, az, 0.06, 2.4, 3.4, artCols[(i + (sx > 0 ? 2 : 0)) % 6], { groundY: 1.5 });
      }
    }
    for (const sz of [-18.6, 18.6]) {
      for (const sx of [-13.5, 13.5]) mbWall.addBox(sx, 6.8, sz, 16.2, 13.2, 0.8, colCantera, { groundY: 0.24 });
      mbWall.addBox(0, 10.2, sz, 11.0, 6.4, 0.8, colCantera, { groundY: 7.0 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (Iconic 1918 French-Neoclassical MUSA Fluted Corinthian Colonnades & Semicircular Gallery Arcades!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbMarb = grp.addPrimitive(matMarble, "musa_corinthian_arcades");
    for (const sx of [-13.8, 13.8]) {
      mbMarb.addArcadeRow(sx, 0.24, 0, 6, 5.4, 5.4, 0.92, 0.54, colIvory, { yaw: sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, segs: 22, groundY: 0.24 });
      for (let z = -13.5; z <= 13.5; z += 2.7) {
        mbMarb.addCylinder(sx, 5.6, z, 0.36, 0.30, 5.4, 32, colCantera, { flutes: 16, fluteDepth: 0.07, rings: 6, groundY: 5.6 });
        mbMarb.addLathe(sx, 11.0, z, [[0.32, 0.0], [0.46, 0.28], [0.54, 0.48]], 24, colIvory, { groundY: 10.8 });
      }
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Upper MUSA Balcony Gallery with Stone Balustrades & Grand Ceremonial Museum Staircase!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbMarb = grp.addPrimitive(matMarble, "musa_upper_balcony_stairs");
    const mbBronze = grp.addPrimitive(matBronze, "musa_balcony_handrails");
    for (const sx of [-17.6, 17.6]) {
      mbMarb.addBox(sx, 5.6, 0, 7.2, 0.38, 36.4, colCantera, { groundY: 5.4 });
      const rx = sx > 0 ? 14.1 : -14.1;
      mbBronze.addTube([[rx, 6.72, -18.0], [rx, 6.72, 18.0]], 0.044, 14, colWarmStone, { groundY: 6.5 });
      for (let z = -17.0; z <= 17.0; z += 0.65) mbMarb.addLathe(rx, 5.78, z, [[0.08, 0.0], [0.05, 0.35], [0.085, 0.65], [0.06, 0.92]], 18, colIvory, { groundY: 5.7 });
    }
    for (const sx of [-11.5, 11.5]) {
      for (let st = 0; st < 20; st++) {
        const u = st / 20;
        mbMarb.addBox(sx, 0.38 + u * 5.2, 15.0 - u * 10.0, 2.2, 0.24, 0.50, colIvory, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Monumental Coffered Museum Skylight Ceiling & Central Orozco-Inspired Rotunda Cupola Ring!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbWall = grp.addPrimitive(matWall, "musa_coffered_ceiling_and_dome");
    const mbGlass = grp.addPrimitive(matGlass, "musa_daylight_skylight");
    mbWall.addBox(0, 13.5, 0, 43.6, 0.38, 37.6, colCantera, { groundY: 13.0 });
    mbWall.addRing(0, 10.8, 0, 8.6, 9.8, 1.25, 48, colIvory, { groundY: 10.5 });
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      mbWall.addTube([[8.8 * Math.cos(a), 11.2, 8.8 * Math.sin(a)], [4.2 * Math.cos(a), 13.1, 4.2 * Math.sin(a)], [0, 13.7, 0]], 0.14, 10, colWarmStone, { groundY: 11.0 });
    }
    mbGlass.addLathe(0, 11.2, 0, [[8.6, 0.0], [6.4, 1.6], [2.8, 2.4], [0.0, 2.6]], 36, [0.88, 0.90, 0.86, 0.34], { groundY: 11.0 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Centerpiece Abstract Bronze Sculpture on Marble Plinth, 8 Glass Exhibition Vitrines, Freestanding Gallery Partition Walls & Leather Museum Benches!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbMarb = grp.addPrimitive(matMarble, "musa_sculpture_pedestals");
    const mbBronze = grp.addPrimitive(matBronze, "musa_bronze_art_sculptures");
    const mbGlass = grp.addPrimitive(matGlass, "musa_museum_vitrines");
    const mbArt = grp.addPrimitive(matArt, "musa_leather_benches_partitions");

    // Monumental Centerpiece Kinetic Bronze Torus-Ribbon Sculpture at (0, 0)!
    mbMarb.addCylinder(0, 0.24, 0, 2.4, 2.2, 1.05, 32, colIvory, { groundY: 0.24 });
    const scPts = [];
    for (let i = 0; i <= 48; i++) {
      const a = (TAU * i) / 48;
      scPts.push([1.15 * Math.cos(a), 2.85 + 0.95 * Math.sin(2 * a), 1.15 * Math.sin(a)]);
    }
    mbBronze.addTube(scPts, 0.16, 20, colWarmStone, { groundY: 1.4 });
    // 8 Illuminated Museum Sculpture Pedestals & Glass Display Vitrines with high-detail multi-tier sculpted art pieces!
    for (const [px, pz, k] of [
      [-6.8, -8.5, 0], [6.8, -8.5, 1], [-6.8, 8.5, 2], [6.8, 8.5, 3],
      [-7.2, 0, 4], [7.2, 0, 5], [0, -11.5, 6], [0, 11.5, 7],
    ]) {
      mbMarb.addBox(px, 0.78, pz, 1.25, 1.08, 1.25, colIvory, { groundY: 0.24 });
      mbGlass.addBox(px, 1.92, pz, 1.18, 1.22, 1.18, [0.88, 0.90, 0.86, 0.32], { groundY: 1.3 });
      mbBronze.addLathe(px, 1.34, pz, [[0.32, 0.0], [0.16, 0.32], [0.38, 0.65], [0.22, 0.92], [0.0, 1.08]], 36, k % 2 === 0 ? colTerra : colWarmStone, { groundY: 1.3 });
      const loopPts = [];
      for (let i = 0; i <= 28; i++) {
        const a = (TAU * i) / 28;
        loopPts.push([px + 0.34 * Math.cos(a), 1.88 + 0.26 * Math.sin(2 * a), pz + 0.34 * Math.sin(a)]);
      }
      mbBronze.addTube(loopPts, 0.042, 14, colAmber, { groundY: 1.5 });
    }
    // 4 Classic tufted leather museum viewing benches
    for (const [bx, bz] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) {
      mbArt.addBox(bx, 0.62, bz, 2.4, 0.18, 0.85, colDark, { groundY: 0.24 });
      for (const dx of [-0.95, 0.95]) mbBronze.addCylinder(bx + dx, 0.24, bz, 0.05, 0.05, 0.38, 12, colWarmStone, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves (Warm museum gallery picture track-lights & illuminated rotunda dome cove!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "musa_gallery_track_lights");
    mbGlow.addRing(0, 10.65, 0, 8.4, 8.8, 0.18, 48, colAmber, { groundY: 10.4, aoStrength: 0.04 });
    for (const sx of [-19.4, 19.4]) {
      for (let z = -12; z <= 12; z += 6.0) mbGlow.addSphere(sx, 5.1, z, 0.14, 0.14, 0.14, 10, 14, colAmber, { groundY: 4.8, aoStrength: 0.04 });
    }
    for (const sx of [-14.0, 14.0]) mbGlow.addBox(sx, 5.42, 0, 0.22, 0.10, 35.8, colOrange, { groundY: 5.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I41_Root", children: childNodes, isRoot: true, extras: { shardId: "I41", institution: "MUSA UdeG", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I41", title: "MUSA Galeria Principal de Exposiciones", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I41_musa_galeria_principal_de_exposiciones.glb", builderScript: "build_I41.mjs",
    lat: 20.6752, lon: -103.3589, catedralOffsetM: [-1185.2, 0.0, 168.3], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#FFB74D",
    parts: ["I41_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I41_musa_galeria_principal_de_exposiciones.glb:", JSON.stringify(stats));
}

buildMusaGaleriaPrincipal();
