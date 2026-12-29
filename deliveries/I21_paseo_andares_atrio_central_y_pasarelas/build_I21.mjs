#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I21 — Paseo Andares Atrio Central y Pasarelas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I21_paseo_andares_atrio_central_y_pasarelas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPaseoAndaresAtrio() {
  const scene = new GltfSceneBuilder("I21_Paseo_Andares_Atrio_Central_Pasarelas");

  const matTrav = scene.addMaterial("Travertino_Andares_I21", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.46 });
  const matWood = scene.addMaterial("Pergola_Madera_Andares_I21", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.62 });
  const matSteel = scene.addMaterial("Pasarelas_Bronce_Andares_I21", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.26 });
  const matGlass = scene.addMaterial("Barandales_Cristal_Andares_I21", { baseColorFactor: [0.88, 0.90, 0.86, 0.40], metallicFactor: 0.22, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matBot = scene.addMaterial("Palmas_Jardin_Andares_I21", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Andares_Ambar_I21", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colIvory = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colTimber = hexToLinear("#8C6D4F");
  const colDark = hexToLinear("#383430");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m — Luxury Puerta de Hierro Paseo Andares central travertine promenade, curved glass skybridges, reflecting fountain & palms!

  // 1. Walkable_Floor_Slab_Y0 (Travertine promenade floor + central reflecting fountain basin!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mbTrav = grp.addPrimitive(matTrav, "andares_travertine_promenade");
    const mbWater = grp.addPrimitive(matGlass, "andares_mirror_fountain");
    mbTrav.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colIvory, { groundY: 0.0 });
    mbTrav.addRing(0, 0.24, 0, 3.6, 4.2, 0.42, 36, colSand, { groundY: 0.24 });
    mbWater.addCylinder(0, 0.56, 0, 3.58, 3.58, 0.06, 36, colJade, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Two-story luxury boutique storefronts + wide 9m open promenade portals!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbTrav = grp.addPrimitive(matTrav, "andares_boutique_walls");
    const mbGlass = grp.addPrimitive(matGlass, "andares_boutique_glass");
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

  // 3. Structural_Columns_And_Arches
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbTrav = grp.addPrimitive(matTrav, "andares_travertine_columns");
    const mbSteel = grp.addPrimitive(matSteel, "andares_bronze_rings");
    for (const sx of [-13.8, 13.8]) {
      for (let z = -15; z <= 15; z += 6.0) {
        mbTrav.addCylinder(sx, 0.24, z, 0.42, 0.36, 12.6, 22, colIvory, { flutes: 10, fluteDepth: 0.05, groundY: 0.24 });
        mbSteel.addRing(sx, 5.6, z, 0.38, 0.48, 0.22, 22, colGold, { groundY: 5.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Wraparound luxury galleries + TWO sweeping curved Paseo Andares skybridges + glass escalators!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbTrav = grp.addPrimitive(matTrav, "andares_mezzanine_and_skybridges");
    const mbGlass = grp.addPrimitive(matGlass, "andares_glass_balustrades");
    const mbSteel = grp.addPrimitive(matSteel, "andares_bronze_rails_escalators");

    for (const sx of [-17.6, 17.6]) {
      mbTrav.addBox(sx, 5.6, 0, 7.2, 0.38, 36.4, colIvory, { groundY: 5.4 });
      const rx = sx > 0 ? 14.1 : -14.1;
      mbGlass.addBox(rx, 6.4, 0, 0.08, 1.15, 36.0, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
      mbSteel.addTube([[rx, 7.0, -18.0], [rx, 7.0, 18.0]], 0.042, 12, colGold, { groundY: 6.8 });
    }
    // Two iconic curved pedestrian skybridges spanning across central Andares atrium at Z = -9.5 & Z = +9.5 m!
    for (const bz of [-9.5, 9.5]) {
      const segs = 12;
      for (let s = 0; s < segs; s++) {
        const u0 = s / segs, u1 = (s + 1) / segs;
        const x0 = -14.0 + 28.0 * u0, x1 = -14.0 + 28.0 * u1;
        const bend0 = (bz > 0 ? 1.8 : -1.8) * Math.sin(Math.PI * u0), bend1 = (bz > 0 ? 1.8 : -1.8) * Math.sin(Math.PI * u1);
        mbTrav.addFlatQuad([x0, 5.78, bz + bend0 - 1.8], [x1, 5.78, bz + bend1 - 1.8], [x1, 5.78, bz + bend1 + 1.8], [x0, 5.78, bz + bend0 + 1.8], colTimber, { groundY: 5.5 });
        for (const dz of [-1.8, 1.8]) {
          mbGlass.addFlatQuad([x0, 5.8, bz + bend0 + dz], [x1, 5.8, bz + bend1 + dz], [x1, 6.95, bz + bend1 + dz], [x0, 6.95, bz + bend0 + dz], [0.88, 0.90, 0.86, 0.44], { groundY: 5.8 });
          mbSteel.addTube([[x0, 6.98, bz + bend0 + dz], [x1, 6.98, bz + bend1 + dz]], 0.042, 10, colGold, { groundY: 6.8 });
        }
      }
    }
    for (const sx of [-10.5, 10.5]) {
      for (let st = 0; st < 20; st++) {
        const u = st / 20;
        mbSteel.addBox(sx, 0.38 + u * 5.2, 5.5 - u * 11.0, 2.0, 0.20, 0.55, colDark, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Signature Paseo Andares sweeping sail-arch steel & timber shade canopy!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbSteel = grp.addPrimitive(matSteel, "andares_canopy_arches");
    const mbWood = grp.addPrimitive(matWood, "andares_timber_shade_louvers");
    const mbGlass = grp.addPrimitive(matGlass, "andares_skylight_shell");

    const ribs = 14, segs = 20;
    for (let r = 0; r < ribs; r++) {
      const rz = -17.5 + (35.0 * r) / (ribs - 1);
      const pts = [];
      for (let s = 0; s <= segs; s++) {
        const u = s / segs, x = -21.0 + 42.0 * u;
        pts.push([x, 11.2 + 2.4 * Math.sin(Math.PI * u), rz]);
      }
      mbSteel.addTube(pts, 0.14, 14, colDark, { groundY: 11.0 });
      mbWood.addTube(pts.map(([x, y, z]) => [x, y - 0.36, z]), 0.095, 12, colTimber, { groundY: 10.8 });
    }
    mbGlass.addBox(0, 13.6, 0, 42.8, 0.10, 36.8, [0.88, 0.90, 0.86, 0.34], { groundY: 13.0 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Lush Paseo Andares indoor royal palms, ficus planters & gourmet terrace lounge seating!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbBot = grp.addPrimitive(matBot, "andares_palms_and_trees");
    const mbTrav = grp.addPrimitive(matTrav, "andares_planter_islands");
    const mbWood = grp.addPrimitive(matWood, "andares_lounge_benches");

    for (const [px, pz, sd] of [[-6.5, -4.5, 2101], [6.5, -4.5, 2102], [-6.5, 4.5, 2103], [6.5, 4.5, 2104], [-6.5, -14.5, 2105], [6.5, -14.5, 2106], [-6.5, 14.5, 2107], [6.5, 14.5, 2108]]) {
      mbTrav.addRing(px, 0.24, pz, 1.15, 1.48, 0.54, 20, colIvory, { groundY: 0.24 });
      mbBot.addTreeCluster(px, 0.42, pz, 2, 0.9, 8.2, colDark, colJade, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 14 });
    }
    for (const bz of [-6.0, 0.0, 6.0]) {
      for (const sx of [-16.2, 16.2]) {
        mbWood.addBox(sx, 0.64, bz, 0.82, 0.14, 3.2, colTimber, { groundY: 0.24 });
        mbTrav.addBox(sx, 0.40, bz, 0.64, 0.32, 2.8, colSand, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "andares_amber_coves_globes");
    for (const sx of [-14.2, 14.2]) mbGlow.addBox(sx, 5.42, 0, 0.22, 0.10, 35.8, colAmber, { groundY: 5.2, aoStrength: 0.04 });
    for (const bz of [-9.5, 9.5]) mbGlow.addBox(0, 5.56, bz, 26.0, 0.10, 0.24, colOrange, { groundY: 5.4, aoStrength: 0.04 });
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      mbGlow.addSphere(4.0 * Math.cos(a), 0.72, 4.0 * Math.sin(a), 0.14, 0.14, 0.14, 10, 12, colAmber, { groundY: 0.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I21_Root", children: childNodes, isRoot: true, extras: { shardId: "I21", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I21", title: "Paseo Andares Atrio Central y Pasarelas", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I21_paseo_andares_atrio_central_y_pasarelas.glb", builderScript: "build_I21.mjs",
    lat: 20.7104, lon: -103.4126, catedralOffsetM: [-6768.1, 0.0, -3728.9], yawDeg: 20.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#FF6B00",
    parts: ["I21_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I21_paseo_andares_atrio_central_y_pasarelas.glb:", JSON.stringify(stats));
}

buildPaseoAndaresAtrio();
