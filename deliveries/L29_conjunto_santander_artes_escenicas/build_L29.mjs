#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L29 — Conjunto Santander de Artes Escénicas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L29_conjunto_santander_artes_escenicas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildConjuntoSantander() {
  const scene = new GltfSceneBuilder("L29_Conjunto_Santander_Artes_Escenicas");

  const matConc = scene.addMaterial("Concreto_Arquitectonico_Santander", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.74 });
  const matBronze = scene.addMaterial("Celosia_Bronce_Santander", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.28 });
  const matDark = scene.addMaterial("Acero_Oscuro_Santander", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.74, roughnessFactor: 0.38 });
  const matGlass = scene.addMaterial("Cristal_Lobby_Santander", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matWater = scene.addMaterial("Espejo_Agua_Santander", { baseColorFactor: [0.46, 0.68, 0.60, 1], metallicFactor: 0.16, roughnessFactor: 0.08 });
  const matGlow = scene.addMaterial("Aletas_Marquesina_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.54, 0.10] });

  const colIvory = hexToLinear("#EAE0D2");
  const colCharcoal = hexToLinear("#3A3531");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colStone = hexToLinear("#8A7E72");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 115 x 88 m (-57.5..+57.5 X, -44..+44 Z), heightY = 31.8 m

  // 1. Stepped_Civic_Esplanade
  {
    const grp = scene.createMeshGroup("Stepped_Civic_Esplanade");
    const mb = grp.addPrimitive(matConc, "santander_civic_esplanade");
    mb.addBox(0, 0.16, 0, 115.0, 0.32, 88.0, colStone, { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.96, -8.0, 102.0, 1.28, 64.0, colIvory, { groundY: 0.0 });
    // Sculpted flanking CCU Zapopan groves framing the entire civic esplanade!
    for (const [tx, tz, sd] of [
      [-48, 32, 2901], [48, 32, 2902], [-48, -34, 2903], [48, -34, 2904],
      [-36, 36, 2905], [36, 36, 2906], [-50, 0, 2907], [50, 0, 2908],
      [-24, -38, 2909], [0, -38, 2910], [24, -38, 2911],
    ]) {
      mb.addTreeCluster(tx, 0.32, tz, 3, 4.2, 9.4, colCharcoal, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 14 });
    }
    childNodes.push(scene.addNode({ name: "Stepped_Civic_Esplanade", mesh: grp.index }));
  }

  // 2. Main_Concert_Hall_Volume (Monumental 31.8 m Sala Plácido Domingo acoustic concert hall!)
  {
    const grp = scene.createMeshGroup("Main_Concert_Hall_Volume");
    const mbConc = grp.addPrimitive(matConc, "main_concert_hall_shell");
    const mbDark = grp.addPrimitive(matDark, "flytower_acoustic_crown");
    mbConc.addBox(-10.0, 12.6, -12.0, 58.0, 22.0, 42.0, colIvory, { groundY: 1.6 });
    mbDark.addBox(-10.0, 27.6, -16.0, 34.0, 8.2, 24.0, colCharcoal, { groundY: 23.0 });
    mbConc.addCorniceProfile(-10.0, 23.0, -12.0, 0, 0.95, null, colIvory, { wrapRect: [58.8, 42.8], height: 1.05, groundY: 22.0 });
    childNodes.push(scene.addNode({ name: "Main_Concert_Hall_Volume", mesh: grp.index }));
  }

  // 3. Cantilevered_Foyer_Overhang (Dramatic 18 m floating grand foyer canopy & curtain wall!)
  {
    const grp = scene.createMeshGroup("Cantilevered_Foyer_Overhang");
    const mbConc = grp.addPrimitive(matConc, "cantilevered_foyer_slab");
    const mbGlass = grp.addPrimitive(matGlass, "foyer_curtain_wall");
    const mbDark = grp.addPrimitive(matDark, "foyer_structural_mullions");

    mbConc.addBox(0, 17.8, 16.0, 96.0, 3.6, 22.0, colIvory, { groundY: 16.0 });
    mbGlass.addBox(0, 8.8, 10.2, 88.0, 14.4, 0.36, colCharcoal, { groundY: 1.6 });
    for (let x = -42; x <= 42; x += 3.5) mbDark.addBox(x, 8.8, 10.45, 0.22, 14.4, 0.45, colCharcoal, { groundY: 1.6 });
    for (const sx of [-42, -18, 18, 42]) mbDark.addCylinder(sx, 1.6, 22.5, 0.65, 0.56, 14.5, 18, colCharcoal, { groundY: 1.6 });
    childNodes.push(scene.addNode({ name: "Cantilevered_Foyer_Overhang", mesh: grp.index }));
  }

  // 4. Perforated_Bronze_Screens (Rhythmic warm-bronze acoustic facade louver fins!)
  {
    const grp = scene.createMeshGroup("Perforated_Bronze_Screens");
    const mbBronze = grp.addPrimitive(matBronze, "bronze_acoustic_fins");
    // 52 Tall vertical bronze acoustic fins wrapping the cantilevered foyer & main concert hall!
    for (let i = -24; i <= 24; i++) {
      mbBronze.addBox(i * 1.95, 17.8, 27.2, 0.22, 3.8, 0.95, i % 4 === 0 ? colOrange : colGold, { groundY: 16.0 });
      mbBronze.addBox(i * 1.95, 17.8, -33.4, 0.22, 16.0, 0.85, colGold, { groundY: 10.0 });
    }
    for (let j = -14; j <= 14; j++) {
      mbBronze.addBox(-39.4, 12.6, -12.0 + j * 1.45, 0.85, 21.2, 0.20, colGold, { groundY: 1.6 });
      mbBronze.addBox(46.4, 10.4, -4.0 + j * 1.45, 0.85, 16.8, 0.20, colGold, { groundY: 1.6 });
    }
    childNodes.push(scene.addNode({ name: "Perforated_Bronze_Screens", mesh: grp.index }));
  }

  // 5. Studio_Theater_Wing (East experimental black-box & chamber theater volume!)
  {
    const grp = scene.createMeshGroup("Studio_Theater_Wing");
    const mb = grp.addPrimitive(matConc, "studio_theater_wing");
    mb.addBox(32.0, 10.2, -8.0, 28.0, 17.2, 38.0, shadeColor(colIvory, 0.94), { groundY: 1.6 });
    mb.addCorniceProfile(32.0, 18.4, -8.0, 0, 0.78, null, colIvory, { wrapRect: [28.6, 38.6], height: 0.84, groundY: 17.5 });
    childNodes.push(scene.addNode({ name: "Studio_Theater_Wing", mesh: grp.index }));
  }

  // 6. Reflecting_Mirror_Pools (Twin black-basalt reflecting mirror pools flanking stairs!)
  {
    const grp = scene.createMeshGroup("Reflecting_Mirror_Pools");
    const mbDark = grp.addPrimitive(matDark, "mirror_pool_basins");
    const mbWater = grp.addPrimitive(matWater, "mirror_pool_water");
    for (const sx of [-32.0, 32.0]) {
      mbDark.addBox(sx, 0.62, 33.5, 26.0, 0.60, 12.0, colCharcoal, { groundY: 0.32 });
      mbWater.addBox(sx, 0.88, 33.5, 24.8, 0.08, 10.8, colJade, { groundY: 0.32 });
    }
    childNodes.push(scene.addNode({ name: "Reflecting_Mirror_Pools", mesh: grp.index }));
  }

  // 7. Exterior_Grand_Staircase (Expansive stepped civic amphitheater stairs!)
  {
    const grp = scene.createMeshGroup("Exterior_Grand_Staircase");
    const mb = grp.addPrimitive(matConc, "grand_amphitheater_stairs");
    for (let s = 0; s < 8; s++) mb.addBox(0, 0.40 + s * 0.16, 36.5 - s * 1.15, 34.0 - s * 0.8, 0.16, 1.25, colIvory, { groundY: 0.32 });
    childNodes.push(scene.addNode({ name: "Exterior_Grand_Staircase", mesh: grp.index }));
  }

  // 8. Warm_Marquee_Light_Fins (Glowing evening LED light blades & plaza bollards!)
  {
    const grp = scene.createMeshGroup("Warm_Marquee_Light_Fins");
    const mbGlow = grp.addPrimitive(matGlow, "santander_marquee_light_fins");
    for (let i = -8; i <= 8; i++) mbGlow.addBox(i * 5.2, 16.05, 21.5, 0.24, 0.14, 10.5, colAmber, { groundY: 15.5, aoStrength: 0.04 });
    mbGlow.addBox(0, 18.2, 27.8, 28.0, 1.25, 0.24, colOrange, { groundY: 17.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Warm_Marquee_Light_Fins", mesh: grp.index }));
  }

  scene.addNode({ name: "ConjuntoSantander_Root", children: childNodes, isRoot: true, extras: { shardId: "L29", venue: "Conjunto Santander de Artes Escénicas UdeG", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L29", title: "Conjunto Santander de Artes Escénicas", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L29_conjunto_santander_artes_escenicas.glb", builderScript: "build_L29.mjs",
    lat: 20.73645, lon: -103.38125, catedralOffsetM: [-3508.8, 0.0, -6613.0], yawDeg: 0.0,
    dimensionsM: { widthX: 115.0, heightY: 32.0, depthZ: 88.0 }, uiAccentHex: "#FF6B00",
    parts: ["ConjuntoSantander_Root", "Stepped_Civic_Esplanade", "Main_Concert_Hall_Volume", "Cantilevered_Foyer_Overhang", "Perforated_Bronze_Screens", "Studio_Theater_Wing", "Reflecting_Mirror_Pools", "Exterior_Grand_Staircase", "Warm_Marquee_Light_Fins"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L29_conjunto_santander_artes_escenicas.glb:", JSON.stringify(stats));
}

buildConjuntoSantander();
