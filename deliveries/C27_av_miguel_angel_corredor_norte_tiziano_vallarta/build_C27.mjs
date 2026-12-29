#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C27 — Av. Miguel Ángel Corredor Norte Tiziano a Av. Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C27_av_miguel_angel_corredor_norte_tiziano_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMiguelAngelNorte() {
  const scene = new GltfSceneBuilder("C27_Av_Miguel_Angel_Corredor_Norte");

  const matConcrete = scene.addMaterial("Banqueta_MiguelAngel_N", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Edificios_MiguelAngel_N", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.78 });
  const matAzotea = scene.addMaterial("Azoteas_MiguelAngel_N", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Herreria_Solares_MA", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_MiguelAngel_N", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_MiguelAngel_N", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_MiguelAngel_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCream = hexToLinear("#E4DAC8");
  const colSand = hexToLinear("#C8B8A2");
  const colTerra = hexToLinear("#B5623D");
  const colWhite = hexToLinear("#F1EEE8");
  const colDark = hexToLinear("#3B3937");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 44 x 118 m (-22..+22 X, -59..+59 Z), Av. Miguel Ángel runs North-South along Z!

  // 1. Central_Camellon_Median_Curbed
  {
    const grp = scene.createMeshGroup("Central_Camellon_Median_Curbed");
    const mbConc = grp.addPrimitive(matConcrete, "miguel_angel_camellon");
    const mbBot = grp.addPrimitive(matBot, "camellon_trees_ma");
    const mbGlow = grp.addPrimitive(matGlow, "camellon_double_lamps_ma");

    mbConc.addBox(0, 0.02, 0, 44.0, 0.04, 118.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.08, 0, 3.6, 0.16, 108.0, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.16, 0, 2.9, 0.10, 106.4, colJade, { groundY: 0.10 });
    for (let i = 0; i < 9; i++) {
      const tz = -46.0 + i * 11.5;
      mbBot.addTreeCluster(0, 0.18, tz, 1, 0.0, 8.8 + (i % 3) * 0.9, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 2700 + i * 31,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
      if (i < 8) {
        const lz = tz + 5.75;
        mbConc.addCylinder(0, 0.16, lz, 0.12, 0.08, 6.4, 12, colDark, { groundY: 0.16 });
        for (const sx of [-1, 1]) {
          mbConc.addTube([[0, 6.4, lz], [sx * 1.65, 6.72, lz]], 0.045, 8, colDark, { groundY: 6.0 });
          mbGlow.addBox(sx * 1.75, 6.65, lz, 0.58, 0.12, 0.30, colAmber, { groundY: 6.0, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Central_Camellon_Median_Curbed", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_BothSides
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_BothSides");
    const mb = grp.addPrimitive(matConcrete, "ma_banquetas_016m");
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 15.6, 0.08, 0, 12.6, 0.16, 116.6, colCream, { groundY: 0.0 });
      mb.addBox(sx * 9.32, 0.082, 0, 0.26, 0.165, 117.0, colWhite, { groundY: 0.0 });
      for (let z = -54; z <= 54; z += 3.0) mb.addBox(sx * 11.2, 0.164, z, 3.6, 0.01, 0.04, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_BothSides", mesh: grp.index }));
  }

  // 3. Wheelchair_Ramps_And_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_And_Aprons");
    const mbConc = grp.addPrimitive(matConcrete, "ma_ramps_and_aprons");
    const mbTact = grp.addPrimitive(matGlow, "ma_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 10.2, cz = sz * 56.5;
        mbConc.addBox(cx, 0.09, cz, 1.8, 0.14, 2.2, colWhite, { groundY: 0.0 });
        mbTact.addBox(cx, 0.168, cz - sz * 0.2, 0.65, 0.02, 1.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
      for (const dz of [-34, 0, 34]) {
        mbConc.addFlatQuad([sx * 9.1, 0.04, dz - 2.8], [sx * 9.1, 0.04, dz + 2.8], [sx * 12.2, 0.168, dz + 2.8], [sx * 12.2, 0.168, dz - 2.8], colWhite, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_And_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_Corridor_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_Corridor_TreePits");
    const mbStone = grp.addPrimitive(matConcrete, "ma_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "ma_sidewalk_trees");
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const tz = -50.0 + i * 14.2, tx = sx * 10.6;
        mbStone.addRing(tx, 0.16, tz, 0.72, 0.96, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.0 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
          seed: 2740 + i * 19 + (sx > 0 ? 100 : 0),
          canopyLatSegs: 10,
          canopyLonSegs: 12,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Corridor_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_West_And_East_Blocks
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_West_And_East_Blocks");
    const mbSt = grp.addPrimitive(matStucco, "ma_west_east_stucco");
    const mbGlass = grp.addPrimitive(matGlass, "ma_curtain_glass");
    const mbSteel = grp.addPrimitive(matSteel, "ma_balconies_and_grilles");
    const mbGlow = grp.addPrimitive(matGlow, "ma_boutique_fascias");

    const zs = [-42, -14, 14, 42];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i];
      for (const sx of [-1, 1]) {
        const cx = sx * 17.4, w = 8.4, d = 24.5;
        const h = (i + (sx > 0 ? 1 : 0)) % 2 === 0 ? 14.2 : 10.4;
        const col = i % 3 === 0 ? colCream : i % 3 === 1 ? colSand : colTerra;
        roofs.push({ cx, cz, w, d, y: 0.16 + h, whiteRoof: col !== colTerra });
        mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
        const fx = cx - sx * (w * 0.5);
        const floors = Math.floor(h / 3.4);
        for (let f = 0; f < floors; f++) {
          const fy = 0.16 + f * 3.4;
          for (let b = -2; b <= 2; b++) {
            const wz = cz + b * 4.4;
            mbGlass.addBox(fx - sx * 0.04, fy + 1.5, wz, 0.10, f === 0 ? 2.8 : 2.0, 3.0, colDark, { groundY: fy });
            if (f > 0) {
              mbSt.addBox(fx - sx * 0.45, fy + 0.25, wz, 0.90, 0.20, 3.2, colWhite, { groundY: fy });
              mbSteel.addTube([[fx - sx * 0.85, fy + 1.15, wz - 1.5], [fx - sx * 0.85, fy + 1.15, wz + 1.5]], 0.032, 6, colDark, { groundY: fy });
              for (let p = -3; p <= 3; p++) mbSteel.addCylinder(fx - sx * 0.85, fy + 0.35, wz + p * 0.44, 0.015, 0.015, 0.80, 5, colDark, { groundY: fy });
            }
          }
        }
        mbGlow.addBox(fx - sx * 0.18, 3.85, cz, 0.12, 0.32, d * 0.65, colOrange, { groundY: 3.5, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_West_And_East_Blocks", mesh: grp.index }));
  }

  // 6. Azoteas_Waterproof_Coats_Parapets
  {
    const grp = scene.createMeshGroup("Azoteas_Waterproof_Coats_Parapets");
    const mbAz = grp.addPrimitive(matAzotea, "ma_waterproof_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "ma_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Azoteas_Waterproof_Coats_Parapets", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_And_HVAC_Units
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_And_HVAC_Units");
    const mbSteel = grp.addPrimitive(matSteel, "ma_rooftop_solar_hvac");
    const mbPoly = grp.addPrimitive(matStucco, "ma_rooftop_tinacos");
    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      for (let i = 0; i < 6; i++) {
        const pz = r.cz - 8.5 + i * 3.0;
        mbSteel.addFlatQuad([r.cx - 2.2, r.y + 0.32, pz + 0.8], [r.cx + 2.2, r.y + 0.32, pz + 0.8], [r.cx + 2.2, r.y + 0.92, pz - 0.8], [r.cx - 2.2, r.y + 0.92, pz - 0.8], colDark, { groundY: r.y });
        mbSteel.addCylinder(r.cx, r.y + 0.04, pz - 0.7, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbSteel.addBox(r.cx, r.y + 0.50, r.cz + 9.2, 2.2, 0.90, 1.8, colWhite, { groundY: r.y });
      mbPoly.addLathe(r.cx, r.y + 0.08, r.cz - 10.2, [[0.50, 0.0], [0.54, 0.35], [0.48, 0.58], [0.54, 0.88], [0.22, 1.25], [0.0, 1.28]], 20, idx % 2 === 0 ? colDark : colSand, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_And_HVAC_Units", mesh: grp.index }));
  }

  scene.addNode({ name: "MiguelAngel_Norte_Root", children: childNodes, isRoot: true, extras: { shardId: "C27", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C27", title: "Av. Miguel Angel Corredor Norte Tiziano a Av. Vallarta", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C27_av_miguel_angel_corredor_norte_tiziano_vallarta.glb", builderScript: "build_C27.mjs",
    lat: 20.67585, lon: -103.42478, catedralOffsetM: [-8034.4, 0.0, 96.3], yawDeg: 14.5,
    dimensionsM: { widthX: 44.0, heightY: 16.5, depthZ: 118.0 }, uiAccentHex: "#FF6B00",
    parts: ["MiguelAngel_Norte_Root", "Central_Camellon_Median_Curbed", "Raised_Banquetas_016m_BothSides", "Wheelchair_Ramps_And_Aprons", "OffAsphalt_Corridor_TreePits", "MultiVolume_West_And_East_Blocks", "Azoteas_Waterproof_Coats_Parapets", "Rooftop_Solar_And_HVAC_Units"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C27_av_miguel_angel_corredor_norte_tiziano_vallarta.glb:", JSON.stringify(stats));
}

buildMiguelAngelNorte();
