#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I53 — Plaza del Sol Corredor Central Cubierto
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I53_plaza_del_sol_corredor_central_cubierto.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPlazaDelSolCorredor() {
  const scene = new GltfSceneBuilder("I53_Plaza_del_Sol_Corredor_Central_Cubierto");

  const matTrav = scene.addMaterial("Piso_Terrazzo_PlazaSol_I53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.48 });
  const matWood = scene.addMaterial("Celosia_Madera_PlazaSol_I53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.62 });
  const matSteel = scene.addMaterial("Estructura_Techumbre_Sol_I53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Domo_Corredor_Cristal_I53", { baseColorFactor: [0.88, 0.90, 0.86, 0.40], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matBot = scene.addMaterial("Jardineras_PlazaSol_I53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Coves_Solares_Ambar_I53", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colIvory = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colTimber = hexToLinear("#8C6D4F");
  const colDark = hexToLinear("#383430");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m — Iconic 1969 Guadalajara Plaza del Sol covered pedestrian promenade, sun-emblem floor mosaic & lush planter islands!

  // 1. Walkable_Floor_Slab_Y0 (Classic 1969 Plaza del Sol sunburst terrazzo floor mosaic!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mb = grp.addPrimitive(matTrav, "plazasol_sunburst_terrazzo");
    mb.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colIvory, { groundY: 0.0 });
    mb.addRing(0, 0.25, 0, 3.8, 4.6, 0.02, 36, colGold, { groundY: 0.24 });
    mb.addRing(0, 0.25, 0, 6.2, 6.8, 0.02, 36, colOrange, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Two-story boutique gallery walls + wide 10m open mall concourse portals!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbTrav = grp.addPrimitive(matTrav, "plazasol_storefronts");
    const mbGlass = grp.addPrimitive(matGlass, "plazasol_boutique_glass");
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

  // 3. Structural_Columns_And_Arches (Classic 1969 Plaza del Sol Y-branching modernist umbrella columns!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbTrav = grp.addPrimitive(matTrav, "plazasol_umbrella_columns");
    const mbSteel = grp.addPrimitive(matSteel, "plazasol_column_rings");
    for (const sx of [-13.6, 13.6]) {
      for (let z = -15; z <= 15; z += 6.0) {
        mbTrav.addCylinder(sx, 0.24, z, 0.44, 0.36, 10.8, 22, colIvory, { flutes: 10, fluteDepth: 0.05, groundY: 0.24 });
        mbSteel.addRing(sx, 5.6, z, 0.38, 0.48, 0.22, 20, colGold, { groundY: 5.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Upper retail balconies + central skybridge + twin escalators!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbTrav = grp.addPrimitive(matTrav, "plazasol_mezzanine");
    const mbGlass = grp.addPrimitive(matGlass, "plazasol_balustrades");
    const mbSteel = grp.addPrimitive(matSteel, "plazasol_rails_and_stairs");

    for (const sx of [-17.4, 17.4]) {
      mbTrav.addBox(sx, 5.6, 0, 7.6, 0.38, 36.4, colIvory, { groundY: 5.4 });
      const rx = sx > 0 ? 13.7 : -13.7;
      mbGlass.addBox(rx, 6.4, 0, 0.08, 1.15, 36.0, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
      mbSteel.addTube([[rx, 7.0, -18.0], [rx, 7.0, 18.0]], 0.044, 12, colGold, { groundY: 6.8 });
    }
    mbTrav.addBox(0, 5.6, 0, 27.6, 0.38, 5.2, colTimber, { groundY: 5.4 });
    for (const sz of [-2.5, 2.5]) {
      mbGlass.addBox(0, 6.4, sz, 27.2, 1.15, 0.08, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
      mbSteel.addTube([[-13.6, 7.0, sz], [13.6, 7.0, sz]], 0.044, 12, colGold, { groundY: 6.8 });
    }
    for (const sx of [-9.5, 9.5]) {
      for (let st = 0; st < 20; st++) {
        const u = st / 20;
        mbSteel.addBox(sx, 0.38 + u * 5.2, 14.5 - u * 10.5, 2.0, 0.20, 0.52, colDark, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Iconic Plaza del Sol vaulted white-steel & warm-timber sun-filter canopy!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbSteel = grp.addPrimitive(matSteel, "plazasol_skylight_arches");
    const mbWood = grp.addPrimitive(matWood, "plazasol_timber_baffles");
    const mbGlass = grp.addPrimitive(matGlass, "plazasol_skylight_deck");

    const ribs = 14, segs = 20;
    for (let r = 0; r < ribs; r++) {
      const rz = -17.5 + (35.0 * r) / (ribs - 1);
      const pts = [];
      for (let s = 0; s <= segs; s++) {
        const u = s / segs, x = -21.0 + 42.0 * u;
        pts.push([x, 10.8 + 2.7 * Math.sin(Math.PI * u), rz]);
      }
      mbSteel.addTube(pts, 0.14, 14, colDark, { groundY: 10.5 });
      mbWood.addTube(pts.map(([x, y, z]) => [x, y - 0.36, z]), 0.10, 12, colTimber, { groundY: 10.2 });
    }
    mbGlass.addBox(0, 13.6, 0, 42.8, 0.10, 36.8, [0.88, 0.90, 0.86, 0.34], { groundY: 13.0 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Iconic Plaza del Sol Raised Stone Planter Islands with Lush Indoor Palms/Ficus + Benches!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbBot = grp.addPrimitive(matBot, "plazasol_indoor_trees");
    const mbTrav = grp.addPrimitive(matTrav, "plazasol_planter_islands");
    const mbWood = grp.addPrimitive(matWood, "plazasol_benches_and_kiosks");

    for (const [px, pz, sd] of [
      [-5.4, -7.5, 5301], [5.4, -7.5, 5302], [-5.4, 7.5, 5303], [5.4, 7.5, 5304],
      [-5.4, -14.5, 5305], [5.4, -14.5, 5306], [0, 14.0, 5307], [0, -14.0, 5308],
    ]) {
      mbTrav.addRing(px, 0.24, pz, 1.15, 1.48, 0.56, 20, colIvory, { groundY: 0.24 });
      mbBot.addTreeCluster(px, 0.42, pz, 2, 0.9, 7.8, colDark, colJade, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 15 });
    }
    for (const bz of [-7.5, 7.5]) {
      for (const sx of [-16.2, 16.2]) mbWood.addBox(sx, 0.64, bz, 0.80, 0.14, 3.2, colTimber, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "plazasol_amber_coves");
    for (const sx of [-13.8, 13.8]) mbGlow.addBox(sx, 5.42, 0, 0.22, 0.10, 35.8, colAmber, { groundY: 5.2, aoStrength: 0.04 });
    mbGlow.addBox(0, 5.42, 0, 26.0, 0.12, 0.30, colOrange, { groundY: 5.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I53_Root", children: childNodes, isRoot: true, extras: { shardId: "I53", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I53", title: "Plaza del Sol Corredor Central Cubierto", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I53_plaza_del_sol_corredor_central_cubierto.glb", builderScript: "build_I53.mjs",
    lat: 20.6508, lon: -103.4018, catedralOffsetM: [-5645.3, 0.0, 2869.7], yawDeg: 18.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#D8914E",
    parts: ["I53_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I53_plaza_del_sol_corredor_central_cubierto.glb:", JSON.stringify(stats));
}

buildPlazaDelSolCorredor();
