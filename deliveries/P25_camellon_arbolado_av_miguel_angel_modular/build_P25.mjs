#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P25 — Camellón Arbolado Av. Miguel Ángel Tramo Modular Completo
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P25_camellon_arbolado_av_miguel_angel_modular.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCamellonMiguelAngel() {
  const scene = new GltfSceneBuilder("P25_Camellon_Arbolado_Av_Miguel_Angel");

  const matConc = scene.addMaterial("Guarnicion_Biselada_Camellon", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matBrick = scene.addMaterial("Adoquin_Cruce_Peatonal_P25", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.82 });
  const matTurf = scene.addMaterial("Cesped_Y_Jacarandas_P25", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.86 });
  const matSteel = scene.addMaterial("Luminarias_Y_Bolardos_P25", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlow = scene.addMaterial("LED_Calido_Camellon_P25", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.58, 0.12] });

  const colConc = hexToLinear("#DAD3C7");
  const colBrick = hexToLinear("#B8663E");
  const colTurf = hexToLinear("#4D7C56");
  const colBark = hexToLinear("#6D533C");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colJacaranda = hexToLinear("#8B5E99");
  const colDark = hexToLinear("#383532");

  const childNodes = [];
  // Dimensions: 8.5 x 56 m (-4.25..+4.25 X, -28..+28 Z), heightY ~9.5 m

  // 1. Beveled_Curb_Median_Perimeter (Two 24 m landscaped median halves split by mid-block pedestrian cutout!)
  {
    const grp = scene.createMeshGroup("Beveled_Curb_Median_Perimeter");
    const mb = grp.addPrimitive(matConc, "camellon_beveled_curbs");
    for (const [cz, len] of [[-14.5, 22.0], [14.5, 22.0]]) {
      mb.addBox(0, 0.08, cz, 5.2, 0.16, len, colConc, { groundY: 0.0, aoStrength: 0.26 });
      for (const sx of [-2.55, 2.55]) mb.addBox(sx, 0.095, cz, 0.26, 0.19, len, shadeColor(colConc, 1.04), { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Beveled_Curb_Median_Perimeter", mesh: grp.index }));
  }

  // 2. Rounded_Median_Noses_Bollards (Rounded bullnose ends + reflective amber safety bollards!)
  {
    const grp = scene.createMeshGroup("Rounded_Median_Noses_Bollards");
    const mbConc = grp.addPrimitive(matConc, "rounded_median_noses");
    const mbSteel = grp.addPrimitive(matSteel, "nose_safety_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "bollard_amber_reflectors");

    for (const nz of [-25.5, 25.5]) {
      mbConc.addCylinder(0, 0.0, nz, 2.6, 2.5, 0.18, 32, colConc, { groundY: 0.0 });
      // 7 Curved protective yellow-amber bollards guarding each median nose!
      for (let k = -3; k <= 3; k++) {
        const a = (k * Math.PI) / 8 + (nz < 0 ? Math.PI : 0);
        const bx = 2.05 * Math.sin(a), bz = nz + 2.05 * Math.cos(a);
        mbSteel.addCylinder(bx, 0.18, bz, 0.085, 0.075, 0.85, 16, colDark, { groundY: 0.18 });
        mbGlow.addRing(bx, 0.78, bz, 0.074, 0.084, 0.12, 16, colAmber, { groundY: 0.7, aoStrength: 0.04 });
      }
      // Reflective keep-right chevron sign post on bullnose
      mbSteel.addCylinder(0, 0.18, nz + (nz > 0 ? 1.2 : -1.2), 0.04, 0.04, 2.1, 12, colDark, { groundY: 0.18 });
      mbGlow.addBox(0, 2.1, nz + (nz > 0 ? 1.2 : -1.2), 0.56, 0.56, 0.06, colOrange, { groundY: 1.8, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Rounded_Median_Noses_Bollards", mesh: grp.index }));
  }

  // 3. Crowned_Turf_And_Planter_Beds (Crowned emerald turf + sculpted ornamental agave rosettes!)
  {
    const grp = scene.createMeshGroup("Crowned_Turf_And_Planter_Beds");
    const mbTurf = grp.addPrimitive(matTurf, "crowned_turf_and_agaves");
    const mbSoil = grp.addPrimitive(matBrick, "mulch_border_strips");

    for (const cz of [-14.5, 14.5]) {
      mbTurf.addBox(0, 0.20, cz, 4.4, 0.16, 21.4, colTurf, { groundY: 0.12 });
      mbTurf.addBox(0, 0.29, cz, 3.4, 0.10, 20.4, shadeColor(colTurf, 1.08), { groundY: 0.20 });
      mbSoil.addBox(0, 0.18, cz, 4.65, 0.06, 21.8, colBark, { groundY: 0.12 });
    }
    // 10 Sculpted ornamental Jalisco agave rosettes nestled along the median borders!
    for (const az of [-24, -18, -10, -6, 6, 10, 18, 24]) {
      for (const sx of [-1.25, 1.25]) {
        for (let l = 0; l < 12; l++) {
          const a = (TAU * l) / 12;
          mbTurf.addTube([[sx, 0.30, az], [sx + 0.45 * Math.cos(a), 0.62, az + 0.45 * Math.sin(a)], [sx + 0.72 * Math.cos(a), 0.46, az + 0.72 * Math.sin(a)]], 0.042, 6, shadeColor(colTurf, 0.88), { groundY: 0.28 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Crowned_Turf_And_Planter_Beds", mesh: grp.index }));
  }

  // 4. Pedestrian_Cutout_Wheelchair_Pass (Flush brick-paved mid-block crossing + tactile pads!)
  {
    const grp = scene.createMeshGroup("Pedestrian_Cutout_Wheelchair_Pass");
    const mbBrick = grp.addPrimitive(matBrick, "flush_brick_pedestrian_pass");
    const mbGlow = grp.addPrimitive(matGlow, "tactile_crossing_domes");

    // Flush 6.8 m brick-paved pedestrian mid-block refuge pass (Z = -3.4..+3.4 m)
    for (let r = -6; r <= 6; r++) {
      for (let c = -4; c <= 4; c++) {
        mbBrick.addBox(c * 0.56, 0.04, r * 0.50, 0.50, 0.06, 0.44, (r + c) % 2 === 0 ? colBrick : shadeColor(colBrick, 0.88), { groundY: 0.0 });
      }
    }
    for (const sx of [-2.4, 2.4]) {
      mbGlow.addBox(sx, 0.075, 0, 0.55, 0.02, 5.8, colAmber, { groundY: 0.06, aoStrength: 0.08 });
      for (let i = -8; i <= 8; i++) mbGlow.addCylinder(sx, 0.082, i * 0.32, 0.032, 0.025, 0.016, 8, colOrange, { groundY: 0.06 });
    }
    childNodes.push(scene.addNode({ name: "Pedestrian_Cutout_Wheelchair_Pass", mesh: grp.index }));
  }

  // 5. Mature_Jacaranda_Ficus_Trees (10 Lush sculpted Jacaranda & Ficus trees lining camellón!)
  {
    const grp = scene.createMeshGroup("Mature_Jacaranda_Ficus_Trees");
    const mbTrees = grp.addPrimitive(matTurf, "camellon_jacarandas_and_ficus");
    const zs = [-22.5, -17.5, -12.5, -7.5, 7.5, 12.5, 17.5, 22.5];
    for (let i = 0; i < zs.length; i++) {
      mbTrees.addTreeCluster(0, 0.28, zs[i], 2, 1.1, 8.2 + (i % 3) * 0.65, colBark, i % 2 === 0 ? colJacaranda : colTurf, {
        seed: 2550 + i * 31,
        canopyLatSegs: 13,
        canopyLonSegs: 16,
      });
    }
    childNodes.push(scene.addNode({ name: "Mature_Jacaranda_Ficus_Trees", mesh: grp.index }));
  }

  // 6. TwinArm_Warm_LED_Streetlamps (5 Sculpted double-arm Real Vallarta streetlamps!)
  {
    const grp = scene.createMeshGroup("TwinArm_Warm_LED_Streetlamps");
    const mbSteel = grp.addPrimitive(matSteel, "twin_arm_streetlamp_masts");
    const mbGlow = grp.addPrimitive(matGlow, "twin_arm_led_luminaires");

    for (const lz of [-20.0, -10.0, 0.0, 10.0, 20.0]) {
      mbSteel.addLathe(0, lz === 0 ? 0.06 : 0.28, lz, [[0.22, 0.0], [0.22, 0.35], [0.14, 0.65], [0.09, 6.85]], 18, colDark, { groundY: 0.1 });
      for (const sx of [-1, 1]) {
        mbSteel.addTube([[0, 6.6, lz], [sx * 0.85, 7.25, lz], [sx * 1.95, 7.45, lz]], 0.052, 12, colDark, { groundY: 6.5 });
        mbSteel.addBox(sx * 2.15, 7.48, lz, 0.72, 0.12, 0.34, colDark, { groundY: 7.0 });
        mbGlow.addBox(sx * 2.15, 7.40, lz, 0.60, 0.06, 0.26, colAmber, { groundY: 7.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "TwinArm_Warm_LED_Streetlamps", mesh: grp.index }));
  }

  scene.addNode({ name: "CamellonMiguelAngel_Root", children: childNodes, isRoot: true, extras: { shardId: "P25", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P25", title: "Camellon Arbolado Av. Miguel Angel Tramo Modular Completo", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P25_camellon_arbolado_av_miguel_angel_modular.glb", builderScript: "build_P25.mjs",
    lat: 20.67525, lon: -103.42495, catedralOffsetM: [-8052.1, 0.0, 162.8], yawDeg: 14.5,
    dimensionsM: { widthX: 8.5, heightY: 9.5, depthZ: 56.0 }, uiAccentHex: "#2D6A4F",
    parts: ["CamellonMiguelAngel_Root", "Beveled_Curb_Median_Perimeter", "Rounded_Median_Noses_Bollards", "Crowned_Turf_And_Planter_Beds", "Pedestrian_Cutout_Wheelchair_Pass", "Mature_Jacaranda_Ficus_Trees", "TwinArm_Warm_LED_Streetlamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P25_camellon_arbolado_av_miguel_angel_modular.glb:", JSON.stringify(stats));
}

buildCamellonMiguelAngel();
