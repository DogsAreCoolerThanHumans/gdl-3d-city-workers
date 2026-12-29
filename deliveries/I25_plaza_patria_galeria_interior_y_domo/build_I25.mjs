#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I25 — Plaza Patria Galería Interior y Domo
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I25_plaza_patria_galeria_interior_y_domo.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPlazaPatriaGaleriaDomo() {
  const scene = new GltfSceneBuilder("I25_Plaza_Patria_Galeria_Interior_Domo");

  const matTrav = scene.addMaterial("Marmol_PlazaPatria_I25", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.44 });
  const matWood = scene.addMaterial("Madera_Bancas_Kioskos_I25", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.62 });
  const matSteel = scene.addMaterial("Costillas_Domo_Acero_I25", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.26 });
  const matGlass = scene.addMaterial("Domo_Y_Barandales_Cristal_I25", { baseColorFactor: [0.88, 0.90, 0.86, 0.40], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matBot = scene.addMaterial("Jardin_Interior_Patria_I25", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Coves_Y_Focos_Ambar_I25", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colIvory = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colTimber = hexToLinear("#8C6D4F");
  const colDark = hexToLinear("#383430");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m — Iconic Plaza Patria central circular domed gallery atrium!

  // 1. Walkable_Floor_Slab_Y0 (Polished terrazzo floor with concentric compass marble medallion under the great dome!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mb = grp.addPrimitive(matTrav, "plazapatria_terrazzo_floor");
    mb.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colIvory, { groundY: 0.0 });
    mb.addRing(0, 0.25, 0, 4.8, 5.6, 0.02, 48, colGold, { groundY: 0.24 });
    mb.addRing(0, 0.25, 0, 8.8, 9.6, 0.02, 48, colTimber, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbTrav = grp.addPrimitive(matTrav, "plazapatria_storefront_walls");
    const mbGlass = grp.addPrimitive(matGlass, "plazapatria_storefront_glass");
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

  // 3. Structural_Columns_And_Arches (12 Circular fluted atrium columns supporting the great Plaza Patria dome ring!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbTrav = grp.addPrimitive(matTrav, "dome_support_columns");
    const mbSteel = grp.addPrimitive(matSteel, "dome_ring_collar");
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      mbTrav.addCylinder(12.2 * Math.cos(a), 0.24, 12.2 * Math.sin(a), 0.44, 0.38, 10.0, 22, colIvory, { flutes: 10, fluteDepth: 0.05, groundY: 0.24 });
      mbSteel.addRing(12.2 * Math.cos(a), 5.6, 12.2 * Math.sin(a), 0.40, 0.50, 0.22, 20, colGold, { groundY: 5.5 });
    }
    mbSteel.addRing(0, 9.8, 0, 11.6, 13.0, 0.72, 48, colDark, { groundY: 9.5 });
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Circular mezzanine shopping gallery overlooking central dome court + twin escalators!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbTrav = grp.addPrimitive(matTrav, "patria_mezzanine_ring");
    const mbGlass = grp.addPrimitive(matGlass, "patria_glass_balustrades");
    const mbSteel = grp.addPrimitive(matSteel, "patria_escalators_rails");

    for (const sx of [-17.4, 17.4]) {
      mbTrav.addBox(sx, 5.6, 0, 7.6, 0.38, 36.4, colIvory, { groundY: 5.4 });
      const rx = sx > 0 ? 13.7 : -13.7;
      mbGlass.addBox(rx, 6.4, 0, 0.08, 1.15, 36.0, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
      mbSteel.addTube([[rx, 7.0, -18.0], [rx, 7.0, 18.0]], 0.042, 12, colGold, { groundY: 6.8 });
    }
    for (const sx of [-9.2, 9.2]) {
      for (let st = 0; st < 20; st++) {
        const u = st / 20;
        mbSteel.addBox(sx, 0.38 + u * 5.2, 14.5 - u * 10.5, 2.0, 0.20, 0.52, colDark, { groundY: 0.24 });
      }
      for (const dx of [-1.05, 1.05]) mbSteel.addTube([[sx + dx, 1.4, 14.6], [sx + dx, 6.6, 4.0]], 0.052, 12, colGold, { groundY: 1.2 });
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Monumental 24m Ribbed Geodesic Glass Skylight Dome soaring to Y = 13.8 m!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbSteel = grp.addPrimitive(matSteel, "geodesic_dome_steel_ribs");
    const mbGlass = grp.addPrimitive(matGlass, "skylight_dome_shell");

    // 16 Radial arched steel meridian ribs + 4 concentric purlin rings forming the Plaza Patria glass dome!
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const pts = [];
      for (let s = 0; s <= 12; s++) {
        const th = (Math.PI * 0.46 * s) / 12;
        const rad = 12.2 * Math.cos(th);
        pts.push([rad * Math.cos(a), 10.0 + 3.7 * Math.sin(th), rad * Math.sin(a)]);
      }
      mbSteel.addTube(pts, 0.11, 12, colDark, { groundY: 10.0 });
    }
    for (let r = 1; r <= 4; r++) {
      const th = (Math.PI * 0.46 * r) / 5, rad = 12.2 * Math.cos(th);
      mbSteel.addRing(0, 10.0 + 3.7 * Math.sin(th), 0, rad - 0.10, rad + 0.10, 0.16, 40, colGold, { groundY: 10.0 });
    }
    mbGlass.addLathe(0, 10.0, 0, [[12.1, 0.0], [10.4, 1.5], [7.2, 2.8], [3.2, 3.5], [0.0, 3.7]], 36, [0.88, 0.90, 0.86, 0.34], { groundY: 10.0 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Central circular coffee kiosk pavilion + 6 indoor garden ficus planters & oak benches!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbWood = grp.addPrimitive(matWood, "central_kiosk_and_benches");
    const mbTrav = grp.addPrimitive(matTrav, "indoor_planter_islands");
    const mbBot = grp.addPrimitive(matBot, "indoor_ficus_trees");

    // Central circular specialty coffee & gelato island kiosk right under the dome (0, 0)!
    mbWood.addRing(0, 0.24, 0, 2.2, 2.8, 1.05, 28, colTimber, { groundY: 0.24 });
    mbTrav.addRing(0, 1.28, 0, 2.1, 2.95, 0.08, 28, colIvory, { groundY: 1.2 });
    for (const [px, pz, sd] of [[-5.6, -5.6, 2501], [5.6, -5.6, 2502], [-5.6, 5.6, 2503], [5.6, 5.6, 2504], [0, -13.5, 2505], [0, 13.5, 2506], [-11.5, 0, 2507], [11.5, 0, 2508]]) {
      mbTrav.addRing(px, 0.24, pz, 1.15, 1.48, 0.54, 20, colIvory, { groundY: 0.24 });
      mbBot.addTreeCluster(px, 0.42, pz, 2, 0.9, 7.6, colDark, colJade, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 15 });
    }
    for (const bz of [-6, 0, 6]) {
      for (const sx of [-16.0, 16.0]) mbWood.addBox(sx, 0.62, bz, 0.80, 0.14, 3.2, colTimber, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "patria_dome_amber_coves");
    mbGlow.addRing(0, 9.75, 0, 11.4, 11.8, 0.16, 48, colAmber, { groundY: 9.5, aoStrength: 0.04 });
    for (const sx of [-13.8, 13.8]) mbGlow.addBox(sx, 5.42, 0, 0.22, 0.10, 35.8, colOrange, { groundY: 5.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I25_Root", children: childNodes, isRoot: true, extras: { shardId: "I25", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I25", title: "Plaza Patria Galeria Interior y Domo", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I25_plaza_patria_galeria_interior_y_domo.glb", builderScript: "build_I25.mjs",
    lat: 20.7118, lon: -103.3788, catedralOffsetM: [-3254.1, 0.0, -3883.9], yawDeg: 18.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#FF6B00",
    parts: ["I25_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I25_plaza_patria_galeria_interior_y_domo.glb:", JSON.stringify(stats));
}

buildPlazaPatriaGaleriaDomo();
