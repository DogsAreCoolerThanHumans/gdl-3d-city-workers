#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C39 — Av. Rafael Sanzio Tramo Sur Sebastián Bach a Av. Guadalupe
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C39_av_rafael_sanzio_sur_bach_guadalupe.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildRafaelSanzioSur() {
  const scene = new GltfSceneBuilder("C39_Av_Rafael_Sanzio_Sur");

  const matConc = scene.addMaterial("Banqueta_Sanzio_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Bloques_Sanzio_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.78 });
  const matAzotea = scene.addMaterial("Azoteas_Sanzio_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Herreria_HVAC_Sanzio", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Sanzio_Sur", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Jacarandas_Sanzio_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Sanzio_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCream = hexToLinear("#E5D9C7");
  const colSand = hexToLinear("#C9A782");
  const colTerra = hexToLinear("#AF5D3B");
  const colWhite = hexToLinear("#EFECE6");
  const colDark = hexToLinear("#403D3A");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colJacaranda = hexToLinear("#8B5E99");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 46 x 116 m (-23..+23 X, -58..+58 Z), Av. Rafael Sanzio runs North-South along Z!

  // 1. Green_Camellon_Median
  {
    const grp = scene.createMeshGroup("Green_Camellon_Median");
    const mbConc = grp.addPrimitive(matConc, "sanzio_sur_camellon");
    const mbBot = grp.addPrimitive(matBot, "sanzio_sur_camellon_trees");
    const mbGlow = grp.addPrimitive(matGlow, "sanzio_sur_camellon_lamps");

    mbConc.addBox(0, 0.02, 0, 46.0, 0.04, 116.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.09, 0, 4.0, 0.18, 106.0, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.17, 0, 3.2, 0.10, 104.4, colJade, { groundY: 0.10 });
    for (let i = 0; i < 11; i++) {
      const tz = -47.0 + i * 9.4;
      mbBot.addTreeCluster(0, 0.20, tz, 1, 0.0, 9.0 + (i % 3) * 0.8, colDark, i % 3 === 0 ? colJacaranda : i % 2 === 0 ? colJade : colJadeLight, {
        seed: 3900 + i * 29,
        canopyLatSegs: 12,
        canopyLonSegs: 14,
      });
      if (i < 10) {
        const lz = tz + 4.7;
        mbConc.addCylinder(0, 0.18, lz, 0.12, 0.08, 6.6, 12, colDark, { groundY: 0.18 });
        for (const sx of [-1, 1]) {
          mbConc.addTube([[0, 6.6, lz], [sx * 1.65, 6.92, lz]], 0.048, 8, colDark, { groundY: 6.2 });
          mbGlow.addBox(sx * 1.75, 6.85, lz, 0.58, 0.12, 0.30, colAmber, { groundY: 6.2, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Green_Camellon_Median", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_Curbs
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "sanzio_sur_banquetas_016m");
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 16.4, 0.08, 0, 12.8, 0.16, 114.6, colCream, { groundY: 0.0 });
      mb.addBox(sx * 10.02, 0.082, 0, 0.28, 0.165, 115.0, colWhite, { groundY: 0.0 });
      for (let z = -54; z <= 54; z += 3.0) mb.addBox(sx * 11.8, 0.164, z, 3.6, 0.01, 0.04, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // 3. Wheelchair_Ramps_And_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_And_Aprons");
    const mbConc = grp.addPrimitive(matConc, "sanzio_sur_ramps_aprons");
    const mbTact = grp.addPrimitive(matGlow, "sanzio_sur_tactile");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 10.9, cz = sz * 55.5;
        mbConc.addBox(cx, 0.09, cz, 1.8, 0.14, 2.2, colWhite, { groundY: 0.0 });
        mbTact.addBox(cx, 0.168, cz - sz * 0.2, 0.65, 0.02, 1.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
      for (const dz of [-34, 0, 34]) {
        mbConc.addFlatQuad([sx * 9.8, 0.04, dz - 2.8], [sx * 9.8, 0.04, dz + 2.8], [sx * 12.8, 0.168, dz + 2.8], [sx * 12.8, 0.168, dz - 2.8], colWhite, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_And_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_Jacaranda_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_Jacaranda_TreePits");
    const mbStone = grp.addPrimitive(matConc, "sanzio_sur_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "sanzio_sur_jacarandas");
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const tz = -50.0 + i * 11.1, tx = sx * 11.2;
        mbStone.addRing(tx, 0.16, tz, 0.75, 1.0, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.2 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJacaranda : colJade, {
          seed: 3940 + i * 23 + (sx > 0 ? 100 : 0),
          canopyLatSegs: 12,
          canopyLonSegs: 14,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Jacaranda_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Corner_Blocks
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Corner_Blocks");
    const mbSt = grp.addPrimitive(matStucco, "sanzio_sur_stucco");
    const mbGlass = grp.addPrimitive(matGlass, "sanzio_sur_glass");
    const mbSteel = grp.addPrimitive(matSteel, "sanzio_sur_balconies");
    const mbGlow = grp.addPrimitive(matGlow, "sanzio_sur_fascias");

    const zs = [-41, -14, 14, 41];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i];
      for (const sx of [-1, 1]) {
        const cx = sx * 18.2, w = 8.6, d = 24.0;
        const h = (i + (sx > 0 ? 1 : 0)) % 2 === 0 ? 13.8 : 10.2;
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
        mbGlow.addBox(fx - sx * 0.18, 3.85, cz, 0.12, 0.34, d * 0.65, colOrange, { groundY: 3.5, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Corner_Blocks", mesh: grp.index }));
  }

  // 6. Azoteas_Waterproof_Roofs
  {
    const grp = scene.createMeshGroup("Azoteas_Waterproof_Roofs");
    const mbAz = grp.addPrimitive(matAzotea, "sanzio_sur_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "sanzio_sur_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Azoteas_Waterproof_Roofs", mesh: grp.index }));
  }

  // 7. Rooftop_HVAC_And_Skylights
  {
    const grp = scene.createMeshGroup("Rooftop_HVAC_And_Skylights");
    const mbSteel = grp.addPrimitive(matSteel, "sanzio_sur_rooftop_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "sanzio_sur_skylights");
    for (const r of roofs) {
      mbGlass.addLathe(r.cx, r.y + 0.28, r.cz - 4.2, [[1.35, 0.0], [0.90, 0.45], [0.0, 0.78]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      for (const hz of [3.2, 8.2]) {
        mbSteel.addBox(r.cx, r.y + 0.52, r.cz + hz, 2.4, 0.92, 1.8, colWhite, { groundY: r.y });
        mbSteel.addRing(r.cx, r.y + 1.02, r.cz + hz, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
      }
    }
    childNodes.push(scene.addNode({ name: "Rooftop_HVAC_And_Skylights", mesh: grp.index }));
  }

  scene.addNode({ name: "RafaelSanzio_Sur_Root", children: childNodes, isRoot: true, extras: { shardId: "C39", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C39", title: "Av. Rafael Sanzio Tramo Sur Sebastian Bach a Av. Guadalupe", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C39_av_rafael_sanzio_sur_bach_guadalupe.glb", builderScript: "build_C39.mjs",
    lat: 20.67125, lon: -103.43105, catedralOffsetM: [-8686.3, 0.0, 605.6], yawDeg: 14.0,
    dimensionsM: { widthX: 46.0, heightY: 15.5, depthZ: 116.0 }, uiAccentHex: "#FFB74D",
    parts: ["RafaelSanzio_Sur_Root", "Green_Camellon_Median", "Raised_Banquetas_016m_Curbs", "Wheelchair_Ramps_And_Aprons", "OffAsphalt_Jacaranda_TreePits", "MultiVolume_Corner_Blocks", "Azoteas_Waterproof_Roofs", "Rooftop_HVAC_And_Skylights"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C39_av_rafael_sanzio_sur_bach_guadalupe.glb:", JSON.stringify(stats));
}

buildRafaelSanzioSur();
