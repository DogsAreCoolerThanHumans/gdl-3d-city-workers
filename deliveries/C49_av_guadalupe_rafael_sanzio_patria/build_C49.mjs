#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C49 — Av. Guadalupe Tramo Rafael Sanzio a Av. Patria
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C49_av_guadalupe_rafael_sanzio_patria.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildGuadalupeSanzioPatria() {
  const scene = new GltfSceneBuilder("C49_Av_Guadalupe_Rafael_Sanzio_Patria");

  const matConc = scene.addMaterial("Banqueta_Guadalupe_SP", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Comercios_Guadalupe_SP", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.76 });
  const matAzotea = scene.addMaterial("Azoteas_Guadalupe_SP", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Marquesinas_Solares_GPE", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Restaurantes_GPE", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Guadalupe_SP", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Restaurantes_GPE", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCream = hexToLinear("#E6D9C7");
  const colSand = hexToLinear("#C9A984");
  const colTerra = hexToLinear("#B56440");
  const colWhite = hexToLinear("#F1EEE8");
  const colDark = hexToLinear("#3E3B38");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 124 x 46 m (-62..+62 X, -23..+23 Z), Av. Guadalupe runs East-West along X!

  // 1. Central_Camellon_Median
  {
    const grp = scene.createMeshGroup("Central_Camellon_Median");
    const mbConc = grp.addPrimitive(matConc, "gpe_camellon");
    const mbBot = grp.addPrimitive(matBot, "gpe_camellon_trees");
    const mbGlow = grp.addPrimitive(matGlow, "gpe_camellon_lamps");

    mbConc.addBox(0, 0.02, 0, 124.0, 0.04, 46.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.09, 0, 114.0, 0.18, 4.0, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.17, 0, 112.4, 0.10, 3.2, colJade, { groundY: 0.10 });
    for (let i = 0; i < 12; i++) {
      const tx = -52.0 + i * 9.45;
      mbBot.addTreeCluster(tx, 0.20, 0, 1, 0.0, 9.0 + (i % 3) * 0.9, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 4900 + i * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
      if (i < 11) {
        const lx = tx + 4.72;
        mbConc.addCylinder(lx, 0.18, 0, 0.12, 0.08, 6.6, 12, colDark, { groundY: 0.18 });
        for (const sz of [-1, 1]) {
          mbConc.addTube([[lx, 6.6, 0], [lx, 6.92, sz * 1.65]], 0.048, 8, colDark, { groundY: 6.2 });
          mbGlow.addBox(lx, 6.85, sz * 1.75, 0.30, 0.12, 0.58, colAmber, { groundY: 6.2, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Central_Camellon_Median", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_Curbs
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "gpe_banquetas_016m");
    for (const sz of [-1, 1]) {
      mb.addBox(0, 0.08, sz * 16.6, 122.6, 0.16, 12.4, colCream, { groundY: 0.0 });
      mb.addBox(0, 0.082, sz * 10.42, 123.0, 0.165, 0.28, colWhite, { groundY: 0.0 });
      for (let x = -58; x <= 58; x += 3.5) mb.addBox(x, 0.164, sz * 12.4, 0.04, 0.01, 3.8, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // 3. Wheelchair_Ramps_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "gpe_ramps_aprons");
    const mbTact = grp.addPrimitive(matGlow, "gpe_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 59.5, cz = sz * 11.2;
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.2, 0.168, cz, 1.65, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
    }
    for (const sz of [-1, 1]) {
      for (const dx of [-38, 0, 38]) {
        mbConc.addFlatQuad([dx - 3.0, 0.04, sz * 10.2], [dx + 3.0, 0.04, sz * 10.2], [dx + 3.0, 0.168, sz * 13.4], [dx - 3.0, 0.168, sz * 13.4], colWhite, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits_Canopies
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Canopies");
    const mbStone = grp.addPrimitive(matConc, "gpe_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "gpe_sidewalk_trees");
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 11; i++) {
        const tx = -55.0 + i * 11.0, tz = sz * 11.8;
        mbStone.addRing(tx, 0.16, tz, 0.75, 1.0, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.4 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
          seed: 4950 + i * 19 + (sz > 0 ? 100 : 0),
          canopyLatSegs: 12,
          canopyLonSegs: 14,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Canopies", mesh: grp.index }));
  }

  // 5. MultiVolume_DiningRetail_Blocks
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_DiningRetail_Blocks");
    const mbSt = grp.addPrimitive(matStucco, "gpe_dining_retail");
    const mbGlass = grp.addPrimitive(matGlass, "gpe_shopfront_glass");
    const mbSteel = grp.addPrimitive(matSteel, "gpe_cantilever_canopies");
    const mbGlow = grp.addPrimitive(matGlow, "gpe_warm_signage");

    const xs = [-44, -15, 15, 44];
    for (let i = 0; i < xs.length; i++) {
      const cx = xs[i];
      for (const sz of [-1, 1]) {
        const cz = sz * 18.4, w = 26.5, d = 8.4;
        const h = (i + (sz > 0 ? 1 : 0)) % 2 === 0 ? 14.2 : 9.8;
        const col = i % 3 === 0 ? colCream : i % 3 === 1 ? colSand : colTerra;
        roofs.push({ cx, cz, w, d, y: 0.16 + h, whiteRoof: col !== colTerra });
        mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
        const fz = cz - sz * (d * 0.5);
        mbGlass.addBox(cx, 0.16 + h * 0.48, fz - sz * 0.06, w - 2.4, h - 1.8, 0.14, colDark, { groundY: 0.16 });
        mbSteel.addBox(cx, 4.4, fz - sz * 1.4, w - 1.6, 0.28, 2.6, colDark, { groundY: 4.0 });
        mbGlow.addBox(cx, 4.7, fz - sz * 2.6, w * 0.62, 0.42, 0.14, colOrange, { groundY: 4.2, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_DiningRetail_Blocks", mesh: grp.index }));
  }

  // 6. Terracotta_White_Azoteas
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "gpe_waterproof_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "gpe_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas", mesh: grp.index }));
  }

  // 7. Rooftop_Skylights_HVAC_Solar
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_HVAC_Solar");
    const mbSteel = grp.addPrimitive(matSteel, "gpe_rooftop_hvac_solar");
    const mbGlass = grp.addPrimitive(matGlass, "gpe_rooftop_skylights");
    for (const r of roofs) {
      for (let i = 0; i < 7; i++) {
        const px = r.cx - r.w * 0.38 + (r.w * 0.76 * i) / 6;
        mbSteel.addFlatQuad([px - 0.80, r.y + 0.32, r.cz + 1.2], [px + 0.80, r.y + 0.32, r.cz + 1.2], [px + 0.80, r.y + 0.92, r.cz - 0.8], [px - 0.80, r.y + 0.92, r.cz - 0.8], colDark, { groundY: r.y });
        mbSteel.addCylinder(px, r.y + 0.04, r.cz - 0.7, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx - 4.2, r.y + 0.28, r.cz + 2.2, [[1.2, 0.0], [0.8, 0.45], [0.0, 0.72]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx + 4.8, r.y + 0.52, r.cz + 1.8, 2.8, 0.95, 1.8, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx + 4.8, r.y + 1.02, r.cz + 1.8, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_HVAC_Solar", mesh: grp.index }));
  }

  scene.addNode({ name: "Guadalupe_SanzioPatria_Root", children: childNodes, isRoot: true, extras: { shardId: "C49", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C49", title: "Av. Guadalupe Tramo Rafael Sanzio a Av. Patria", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C49_av_guadalupe_rafael_sanzio_patria.glb", builderScript: "build_C49.mjs",
    lat: 20.66945, lon: -103.42585, catedralOffsetM: [-8145.7, 0.0, 804.9], yawDeg: 100.0,
    dimensionsM: { widthX: 124.0, heightY: 16.5, depthZ: 46.0 }, uiAccentHex: "#D8914E",
    parts: ["Guadalupe_SanzioPatria_Root", "Central_Camellon_Median", "Raised_Banquetas_016m_Curbs", "Wheelchair_Ramps_Driveway_Aprons", "OffAsphalt_TreePits_Canopies", "MultiVolume_DiningRetail_Blocks", "Terracotta_White_Azoteas", "Rooftop_Skylights_HVAC_Solar"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C49_av_guadalupe_rafael_sanzio_patria.glb:", JSON.stringify(stats));
}

buildGuadalupeSanzioPatria();
