#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P27 — Camellón Verde Av. Patria y Ciclovía Protegida
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P27_camellon_verde_av_patria_ciclovia_protegida.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildCamellonPatriaCiclovia() {
  const scene = new GltfSceneBuilder("P27_Camellon_Verde_Av_Patria_Ciclovia");

  const matConc = scene.addMaterial("Guarniciones_Patria_P27", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matWood = scene.addMaterial("Bancas_Madera_Patria_P27", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.76 });
  const matSteel = scene.addMaterial("Rejillas_Bolardos_Patria_P27", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matBot = scene.addMaterial("Ficus_Tabachin_Patria_P27", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Bolardos_Sendero_Ambar_P27", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.58, 0.12] });

  const colConc = hexToLinear("#DCD5CA");
  const colWood = hexToLinear("#C9A57C");
  const colJade = hexToLinear("#2D6A4F");
  const colGrass = hexToLinear("#4E8258");
  const colOrange = hexToLinear("#FF6B00");
  const colDark = hexToLinear("#3D3A37");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 11.5 x 58 m (-5.75..+5.75 X, -29..+29 Z), heightY = 10 m

  // 1. Beveled_Parkway_Median_Curbs
  {
    const grp = scene.createMeshGroup("Beveled_Parkway_Median_Curbs");
    const mb = grp.addPrimitive(matConc, "patria_median_curbs");
    mb.addBox(0, 0.08, 0, 10.6, 0.16, 52.0, colConc, { groundY: 0.0, aoStrength: 0.26 });
    for (const nz of [-26.0, 26.0]) mb.addCylinder(0, 0.0, nz, 5.3, 5.2, 0.16, 36, colConc, { groundY: 0.0 });
    mb.addBox(0, 0.18, 0, 9.8, 0.08, 50.8, colGrass, { groundY: 0.14 });
    childNodes.push(scene.addNode({ name: "Beveled_Parkway_Median_Curbs", mesh: grp.index }));
  }

  // 2. Jogging_And_Ciclovia_Path (Winding brushed-concrete jogging track + emerald protected bike lane!)
  {
    const grp = scene.createMeshGroup("Jogging_And_Ciclovia_Path");
    const mbConc = grp.addPrimitive(matConc, "jogging_track_and_ciclovia");
    const mbSteel = grp.addPrimitive(matSteel, "ciclovia_separator_curbs");

    const segs = 28;
    for (let i = 0; i < segs; i++) {
      const z0 = -26.0 + (52.0 * i) / segs, z1 = -26.0 + (52.0 * (i + 1)) / segs;
      const xOff = 0.85 * Math.sin((Math.PI * 2 * i) / segs);
      mbConc.addBox(-1.45 + xOff, 0.22, (z0 + z1) * 0.5, 2.2, 0.05, 1.92, colConc, { groundY: 0.16 });
      mbConc.addBox(1.85 + xOff * 0.6, 0.22, (z0 + z1) * 0.5, 2.6, 0.05, 1.92, colJade, { groundY: 0.16 });
    }
    for (let z = -24; z <= 24; z += 4.0) mbSteel.addBox(3.45, 0.24, z, 0.28, 0.12, 1.6, colOrange, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Jogging_And_Ciclovia_Path", mesh: grp.index }));
  }

  // 3. Stormwater_Bioswale_Grates (Linear stormwater bioswale rock channels & galvanized grates!)
  {
    const grp = scene.createMeshGroup("Stormwater_Bioswale_Grates");
    const mbSteel = grp.addPrimitive(matSteel, "bioswale_galvanized_grates");
    const mbStone = grp.addPrimitive(matConc, "bioswale_river_cobbles");
    for (const bz of [-18, -6, 6, 18]) {
      mbSteel.addBox(-4.2, 0.20, bz, 1.4, 0.06, 4.4, colDark, { groundY: 0.16 });
      for (let g = 0; g < 18; g++) mbSteel.addBox(-4.2, 0.23, bz - 2.0 + (4.0 * g) / 17, 1.28, 0.025, 0.08, colConc, { groundY: 0.18 });
      for (let r = 0; r < 10; r++) mbStone.addSphere(-4.2 + (r % 2 - 0.5) * 0.5, 0.22, bz + 2.6 + r * 0.42, 0.22, 0.14, 0.22, 6, 8, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Stormwater_Bioswale_Grates", mesh: grp.index }));
  }

  // 4. Timber_Concrete_Park_Benches
  {
    const grp = scene.createMeshGroup("Timber_Concrete_Park_Benches");
    const mbConc = grp.addPrimitive(matConc, "bench_concrete_bases");
    const mbWood = grp.addPrimitive(matWood, "bench_timber_slats");
    for (const bz of [-20, -10, 0, 10, 20]) {
      mbConc.addBox(-3.6, 0.42, bz, 0.72, 0.44, 2.8, colConc, { groundY: 0.16 });
      for (let s = 0; s < 4; s++) mbWood.addBox(-3.82 + s * 0.15, 0.68, bz, 0.11, 0.06, 2.85, colWood, { groundY: 0.6 });
    }
    childNodes.push(scene.addNode({ name: "Timber_Concrete_Park_Benches", mesh: grp.index }));
  }

  // 5. Ficus_Tabachin_Shade_Canopy (14 Dense lush Ficus & Tabachín shade trees!)
  {
    const grp = scene.createMeshGroup("Ficus_Tabachin_Shade_Canopy");
    const mbBot = grp.addPrimitive(matBot, "patria_ficus_tabachin_trees");
    for (let i = 0; i < 8; i++) {
      const tz = -24.5 + i * 7.0;
      mbBot.addTreeCluster(i % 2 === 0 ? -3.4 : 3.6, 0.22, tz, 2, 1.1, 8.6 + (i % 3) * 0.6, colDark, i % 3 === 0 ? colOrange : i % 2 === 0 ? colJade : colGrass, {
        seed: 2700 + i * 31,
        canopyLatSegs: 12,
        canopyLonSegs: 15,
      });
    }
    childNodes.push(scene.addNode({ name: "Ficus_Tabachin_Shade_Canopy", mesh: grp.index }));
  }

  // 6. Warm_Pathway_Light_Bollards
  {
    const grp = scene.createMeshGroup("Warm_Pathway_Light_Bollards");
    const mbSteel = grp.addPrimitive(matSteel, "pathway_light_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "pathway_bollard_lenses");
    for (let z = -26; z <= 26; z += 4.0) {
      for (const sx of [-4.8, 4.8]) {
        mbSteel.addCylinder(sx, 0.16, z, 0.10, 0.088, 0.96, 16, colDark, { groundY: 0.16 });
        mbGlow.addCylinder(sx, 0.96, z, 0.092, 0.092, 0.14, 16, colAmber, { groundY: 0.8, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Warm_Pathway_Light_Bollards", mesh: grp.index }));
  }

  scene.addNode({ name: "CamellonPatria_Root", children: childNodes, isRoot: true, extras: { shardId: "P27", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P27", title: "Camellon Verde Av. Patria y Ciclovia Protegida", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P27_camellon_verde_av_patria_ciclovia_protegida.glb", builderScript: "build_P27.mjs",
    lat: 20.67665, lon: -103.42045, catedralOffsetM: [-7584.2, 0.0, 7.8], yawDeg: 16.0,
    dimensionsM: { widthX: 11.5, heightY: 10.0, depthZ: 58.0 }, uiAccentHex: "#2D6A4F",
    parts: ["CamellonPatria_Root", "Beveled_Parkway_Median_Curbs", "Jogging_And_Ciclovia_Path", "Stormwater_Bioswale_Grates", "Timber_Concrete_Park_Benches", "Ficus_Tabachin_Shade_Canopy", "Warm_Pathway_Light_Bollards"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P27_camellon_verde_av_patria_ciclovia_protegida.glb:", JSON.stringify(stats));
}

buildCamellonPatriaCiclovia();
