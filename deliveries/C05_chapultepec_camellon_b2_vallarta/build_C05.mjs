#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C05 — Av. Chapultepec Sur Camellón Cultural Bloque 2 (Vallarta–La Paz)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C05_chapultepec_camellon_b2_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildChapultepecB2() {
  const scene = new GltfSceneBuilder("C05_Chapultepec_Camellon_Bloque2");

  const matRoad = scene.addMaterial("Asfalto_Chapultepec_B2", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.86 });
  const matStone = scene.addMaterial("Camellon_Piedra_ChapuB2", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matStucco = scene.addMaterial("Casonas_Chapultepec_B2", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.82 });
  const matWater = scene.addMaterial("Fuente_Camellon_ChapuB2", { baseColorFactor: [0.54, 0.78, 0.68, 1], metallicFactor: 0.16, roughnessFactor: 0.10 });
  const matBot = scene.addMaterial("Jacarandas_Ficus_ChapuB2", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Bolardos_Escenario_Ambar", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colStone = hexToLinear("#7A6858");
  const colTerra = hexToLinear("#E06D3E");
  const colJacaranda = hexToLinear("#9463A0");
  const colGreen = hexToLinear("#3D6E39");
  const colDark = hexToLinear("#34302C");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Dimensions: 34 x 155 m (-17..+17 X, -77.5..+77.5 Z), heightY = 15 m

  // 1. Avenue_Roadways_And_Crosswalks
  {
    const grp = scene.createMeshGroup("Avenue_Roadways_And_Crosswalks");
    const mbRoad = grp.addPrimitive(matRoad, "chapu_roadways");
    const mbWalk = grp.addPrimitive(matStone, "chapu_camellon_and_sidewalks");

    mbRoad.addBox(0, 0.08, 0, 34.0, 0.16, 154.0, colDark, { groundY: 0.0 });
    // Signature wide central Av. Chapultepec cultural median (X = -3.8..+3.8 m) + flanking sidewalks (±9.5..±17.0)
    mbWalk.addBox(0, 0.22, 0, 7.6, 0.28, 146.0, colIvory, { groundY: 0.0 });
    for (const sx of [-1, 1]) mbWalk.addBox(sx * 13.2, 0.20, 0, 7.6, 0.24, 154.0, colIvory, { groundY: 0.0 });
    for (const cz of [-74, 0, 74]) {
      for (let x = -9; x <= 9; x += 1.4) mbWalk.addBox(x, 0.175, cz, 0.72, 0.03, 3.6, colIvory, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Avenue_Roadways_And_Crosswalks", mesh: grp.index }));
  }

  // 2. Stepped_Median_Fountain (Stepped reflecting fountain along central Chapultepec camellón!)
  {
    const grp = scene.createMeshGroup("Stepped_Median_Fountain");
    const mbStone = grp.addPrimitive(matStone, "median_stepped_fountain");
    const mbWater = grp.addPrimitive(matWater, "median_fountain_water");
    for (let s = 0; s < 5; s++) {
      const fz = -24.0 + s * 3.8;
      mbStone.addBox(0, 0.42 + s * 0.14, fz, 4.4, 0.34 + s * 0.14, 3.6, colStone, { groundY: 0.36 });
      mbWater.addBox(0, 0.62 + s * 0.14, fz, 3.8, 0.06, 3.1, colGreen, { groundY: 0.4 });
    }
    childNodes.push(scene.addNode({ name: "Stepped_Median_Fountain", mesh: grp.index }));
  }

  // 3. Artisan_Bookstall_Row (10 Open-air evening market artisan & bookstalls along median!)
  {
    const grp = scene.createMeshGroup("Artisan_Bookstall_Row");
    const mb = grp.addPrimitive(matStucco, "chapu_artisan_bookstalls");
    const mbGlow = grp.addPrimitive(matGlow, "bookstall_warm_bulbs");
    const cols = [colTerra, colAmber, colIvory, colGreen];
    for (let i = 0; i < 10; i++) {
      const sz = -64.0 + i * 13.8;
      if (Math.abs(sz + 16) < 12 || Math.abs(sz - 42) < 9) continue;
      mb.addBox(0, 0.85, sz, 2.8, 0.96, 3.8, colStone, { groundY: 0.36 });
      for (const [dx, dz] of [[-1.3, -1.8], [1.3, -1.8], [1.3, 1.8], [-1.3, 1.8]]) mb.addCylinder(dx, 0.36, sz + dz, 0.04, 0.04, 2.4, 8, colDark, { groundY: 0.36 });
      mb.addGabledRoof(0, 2.75, sz, 3.4, 0.72, 4.2, cols[i % 4], { groundY: 2.5 });
      mbGlow.addSphere(0, 2.65, sz, 0.12, 0.12, 0.12, 7, 10, colAmber, { groundY: 2.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Artisan_Bookstall_Row", mesh: grp.index }));
  }

  // 4. West_Mansion_Gallery_Row (Eclectic Colonia Americana mansions & art galleries on -X!)
  {
    const grp = scene.createMeshGroup("West_Mansion_Gallery_Row");
    const mb = grp.addPrimitive(matStucco, "west_americana_mansions");
    const mbGlow = grp.addPrimitive(matGlow, "west_gallery_windows");
    for (const [cz, len, h, col] of [[-56, 34, 11.4, colIvory], [-18, 36, 13.6, colTerra], [20, 36, 10.8, colStone], [58, 34, 12.8, colIvory]]) {
      mb.addBox(-14.2, 0.32 + h * 0.5, cz, 5.4, h, len, col, { groundY: 0.32 });
      mb.addArcadeRow(-11.4, 0.32, cz, Math.floor(len / 4.8), 4.6, 4.6, 1.0, 0.58, colIvory, { yaw: Math.PI * 0.5, segs: 12, groundY: 0.32 });
      mb.addCorniceProfile(-14.2, 0.32 + h - 0.3, cz, 0, 0.58, null, colIvory, { wrapRect: [5.8, len + 0.4], height: 0.64, groundY: h });
      for (let w = -3; w <= 3; w++) mbGlow.addBox(-11.45, 7.2, cz + w * 4.4, 0.14, 2.2, 1.55, shadeColor(colAmber, 0.65), { groundY: 5.0, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "West_Mansion_Gallery_Row", mesh: grp.index }));
  }

  // 5. East_Bistro_Pergola_Row (Vibrant Chapultepec outdoor jazz bistros & timber pergolas on +X!)
  {
    const grp = scene.createMeshGroup("East_Bistro_Pergola_Row");
    const mb = grp.addPrimitive(matStucco, "east_bistro_row_pergolas");
    const mbGlow = grp.addPrimitive(matGlow, "east_bistro_lights");
    for (const [cz, len, h, col] of [[-56, 34, 12.4, colTerra], [-18, 36, 10.6, colIvory], [20, 36, 13.8, colTerra], [58, 34, 11.2, colStone]]) {
      mb.addBox(14.2, 0.32 + h * 0.5, cz, 5.4, h, len, col, { groundY: 0.32 });
      mb.addCorniceProfile(14.2, 0.32 + h - 0.3, cz, 0, 0.58, null, colIvory, { wrapRect: [5.8, len + 0.4], height: 0.64, groundY: h });
      // Sidewalk timber-and-steel bistro pergola projecting over East sidewalk (+9.6..+11.6 m)
      for (let s = 0; s < 14; s++) mb.addBox(10.6, 3.6, cz - len * 0.42 + (len * 0.84 * s) / 13, 2.2, 0.14, 0.20, colAmber, { groundY: 3.2 });
      for (let t = -2; t <= 2; t++) {
        mb.addCylinder(10.6, 0.32, cz + t * 5.2, 0.22, 0.05, 0.76, 8, colDark, { groundY: 0.32 });
        mb.addCylinder(10.6, 1.08, cz + t * 5.2, 0.46, 0.46, 0.05, 12, colIvory, { groundY: 1.0 });
        mbGlow.addSphere(10.6, 3.45, cz + t * 5.2, 0.10, 0.12, 0.10, 6, 8, colAmber, { groundY: 3.2, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "East_Bistro_Pergola_Row", mesh: grp.index }));
  }

  // 6. Jacaranda_And_Ficus_Trees (22 Iconic blooming violet Jacarandas & green Ficus along Chapultepec!)
  {
    const grp = scene.createMeshGroup("Jacaranda_And_Ficus_Trees");
    const mbBot = grp.addPrimitive(matBot, "chapu_jacarandas_ficus");
    for (let i = 0; i < 11; i++) {
      const tz = -70.0 + i * 14.0;
      mbBot.addTreeCluster(-2.2, 0.36, tz, 1, 0.0, 9.6 + (i % 3) * 0.9, colDark, i % 2 === 0 ? colJacaranda : colGreen, { seed: 500 + i * 29, planter: true, canopyLatSegs: 11, canopyLonSegs: 13 });
      mbBot.addTreeCluster(2.2, 0.36, tz + 6.0, 1, 0.0, 9.4 + ((i + 1) % 3) * 0.9, colDark, i % 2 === 1 ? colJacaranda : colGreen, { seed: 550 + i * 31, planter: true, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "Jacaranda_And_Ficus_Trees", mesh: grp.index }));
  }

  // 7. Warm_Uplight_Bollards
  {
    const grp = scene.createMeshGroup("Warm_Uplight_Bollards");
    const mbDark = grp.addPrimitive(matRoad, "chapu_uplight_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "chapu_bollard_glow");
    for (let z = -70; z <= 70; z += 10) {
      for (const sx of [-3.4, 3.4]) {
        mbDark.addCylinder(sx, 0.36, z, 0.11, 0.095, 0.95, 12, colDark, { groundY: 0.36 });
        mbGlow.addCylinder(sx, 1.15, z, 0.10, 0.10, 0.14, 12, colAmber, { groundY: 1.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Warm_Uplight_Bollards", mesh: grp.index }));
  }

  // 8. Cultural_Kiosk_Stage (Open-air live street-jazz acoustic pavilion stage on median!)
  {
    const grp = scene.createMeshGroup("Cultural_Kiosk_Stage");
    const mb = grp.addPrimitive(matStone, "chapu_jazz_stage");
    const mbGlow = grp.addPrimitive(matGlow, "jazz_stage_lights");
    const sz = 42.0;
    mb.addCylinder(0, 0.36, sz, 3.4, 3.4, 0.65, 24, colStone, { groundY: 0.36 });
    for (const [dx, dz] of [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]]) mb.addCylinder(dx, 1.0, sz + dz, 0.10, 0.09, 3.8, 10, colDark, { groundY: 1.0 });
    mb.addLathe(0, 4.8, sz, [[4.2, 0.0], [2.8, 0.85], [0.0, 1.45]], 12, colTerra, { groundY: 4.5 });
    for (let k = 0; k < 6; k++) mbGlow.addSphere(-2.0 + k * 0.8, 4.65, sz - 2.2, 0.10, 0.10, 0.10, 6, 8, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Cultural_Kiosk_Stage", mesh: grp.index }));
  }

  scene.addNode({ name: "ChapuB2_Root", children: childNodes, isRoot: true, extras: { shardId: "C05", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C05", title: "Av. Chapultepec Sur Camellón Cultural Bloque 2 (Vallarta–La Paz)", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C05_chapultepec_camellon_b2_vallarta.glb", builderScript: "build_C05.mjs",
    lat: 20.6736, lon: -103.3685, catedralOffsetM: [-2183.3, 0.0, 345.4], yawDeg: 0.0,
    dimensionsM: { widthX: 34.0, heightY: 15.0, depthZ: 155.0 }, uiAccentHex: "#D8914E",
    parts: ["ChapuB2_Root", "Avenue_Roadways_And_Crosswalks", "Stepped_Median_Fountain", "Artisan_Bookstall_Row", "West_Mansion_Gallery_Row", "East_Bistro_Pergola_Row", "Jacaranda_And_Ficus_Trees", "Warm_Uplight_Bollards", "Cultural_Kiosk_Stage"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C05_chapultepec_camellon_b2_vallarta.glb:", JSON.stringify(stats));
}

buildChapultepecB2();
