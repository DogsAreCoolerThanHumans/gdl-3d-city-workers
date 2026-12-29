#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C46 — Av. Patria Corredor Sur Sebastián Bach a Av. Guadalupe
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C46_av_patria_corredor_sur_bach_guadalupe.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPatriaSurCorridor() {
  const scene = new GltfSceneBuilder("C46_Av_Patria_Corredor_Sur");

  const matConc = scene.addMaterial("Banqueta_Patria_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Edificios_Patria_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.78 });
  const matAzotea = scene.addMaterial("Azoteas_Patria_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Acero_Solares_Patria_S", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Patria_Sur", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Camellon_Patria_S", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Patria_Sur", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCream = hexToLinear("#E6DACA");
  const colSand = hexToLinear("#C9A883");
  const colTerra = hexToLinear("#B05E3B");
  const colWhite = hexToLinear("#EFECE6");
  const colDark = hexToLinear("#3E3B38");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 48 x 118 m (-24..+24 X, -59..+59 Z), Av. Patria runs North-South along Z!

  // 1. Central_Camellon_Median_Trees
  {
    const grp = scene.createMeshGroup("Central_Camellon_Median_Trees");
    const mbConc = grp.addPrimitive(matConc, "patria_sur_camellon");
    const mbBot = grp.addPrimitive(matBot, "patria_sur_camellon_trees");
    const mbGlow = grp.addPrimitive(matGlow, "patria_sur_double_lamps");

    mbConc.addBox(0, 0.02, 0, 48.0, 0.04, 118.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.09, 0, 4.2, 0.18, 108.0, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.17, 0, 3.4, 0.10, 106.4, colJade, { groundY: 0.10 });
    for (let i = 0; i < 11; i++) {
      const tz = -48.0 + i * 9.6;
      mbBot.addTreeCluster(0, 0.20, tz, 1, 0.0, 9.2 + (i % 3) * 0.9, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 4600 + i * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
      if (i < 10) {
        const lz = tz + 4.8;
        mbConc.addCylinder(0, 0.18, lz, 0.12, 0.08, 6.8, 12, colDark, { groundY: 0.18 });
        for (const sx of [-1, 1]) {
          mbConc.addTube([[0, 6.8, lz], [sx * 1.75, 7.12, lz]], 0.048, 8, colDark, { groundY: 6.5 });
          mbGlow.addBox(sx * 1.85, 7.05, lz, 0.60, 0.12, 0.30, colAmber, { groundY: 6.5, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Central_Camellon_Median_Trees", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_Beveled
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Beveled");
    const mb = grp.addPrimitive(matConc, "patria_sur_banquetas_016m");
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 17.2, 0.08, 0, 13.4, 0.16, 116.6, colCream, { groundY: 0.0 });
      mb.addBox(sx * 10.52, 0.082, 0, 0.28, 0.165, 117.0, colWhite, { groundY: 0.0 });
      for (let z = -54; z <= 54; z += 3.0) mb.addBox(sx * 12.6, 0.164, z, 3.8, 0.01, 0.04, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Beveled", mesh: grp.index }));
  }

  // 3. Wheelchair_Ramps_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "patria_sur_ramps_aprons");
    const mbTact = grp.addPrimitive(matGlow, "patria_sur_tactile");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 11.4, cz = sz * 56.5;
        mbConc.addBox(cx, 0.09, cz, 1.8, 0.14, 2.2, colWhite, { groundY: 0.0 });
        mbTact.addBox(cx, 0.168, cz - sz * 0.2, 0.65, 0.02, 1.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
      for (const dz of [-34, 0, 34]) {
        mbConc.addFlatQuad([sx * 10.3, 0.04, dz - 2.8], [sx * 10.3, 0.04, dz + 2.8], [sx * 13.4, 0.168, dz + 2.8], [sx * 13.4, 0.168, dz - 2.8], colWhite, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_Sidewalk_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_Sidewalk_TreePits");
    const mbStone = grp.addPrimitive(matConc, "patria_sur_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "patria_sur_sidewalk_trees");
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const tz = -50.0 + i * 12.5, tx = sx * 11.8;
        mbStone.addRing(tx, 0.16, tz, 0.75, 1.0, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.2 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
          seed: 4650 + i * 23 + (sx > 0 ? 100 : 0),
          canopyLatSegs: 11,
          canopyLonSegs: 13,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Sidewalk_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Retail_Apartment_Blocks
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Retail_Apartment_Blocks");
    const mbSt = grp.addPrimitive(matStucco, "patria_sur_stucco");
    const mbGlass = grp.addPrimitive(matGlass, "patria_sur_glass");
    const mbSteel = grp.addPrimitive(matSteel, "patria_sur_balconies");
    const mbGlow = grp.addPrimitive(matGlow, "patria_sur_fascias");

    const zs = [-42, -14, 14, 42];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i];
      for (const sx of [-1, 1]) {
        const cx = sx * 19.2, w = 8.8, d = 24.5;
        const h = (i + (sx > 0 ? 1 : 0)) % 2 === 0 ? 15.6 : 11.2;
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
    childNodes.push(scene.addNode({ name: "MultiVolume_Retail_Apartment_Blocks", mesh: grp.index }));
  }

  // 6. Azoteas_Waterproof_Parapets
  {
    const grp = scene.createMeshGroup("Azoteas_Waterproof_Parapets");
    const mbAz = grp.addPrimitive(matAzotea, "patria_sur_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "patria_sur_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Azoteas_Waterproof_Parapets", mesh: grp.index }));
  }

  // 7. Rooftop_HVAC_Solar_Skylights
  {
    const grp = scene.createMeshGroup("Rooftop_HVAC_Solar_Skylights");
    const mbSteel = grp.addPrimitive(matSteel, "patria_sur_rooftop_hvac_solar");
    const mbGlass = grp.addPrimitive(matGlass, "patria_sur_skylights");
    for (const r of roofs) {
      for (let i = 0; i < 6; i++) {
        const pz = r.cz - 8.5 + i * 3.0;
        mbSteel.addFlatQuad([r.cx - 2.4, r.y + 0.32, pz + 0.8], [r.cx + 2.4, r.y + 0.32, pz + 0.8], [r.cx + 2.4, r.y + 0.92, pz - 0.8], [r.cx - 2.4, r.y + 0.92, pz - 0.8], colDark, { groundY: r.y });
        mbSteel.addCylinder(r.cx, r.y + 0.04, pz - 0.7, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, r.cz - 10.2, [[1.15, 0.0], [0.75, 0.45], [0.0, 0.72]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx, r.y + 0.54, r.cz + 9.2, 2.6, 0.96, 1.8, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx, r.y + 1.04, r.cz + 9.2, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_HVAC_Solar_Skylights", mesh: grp.index }));
  }

  scene.addNode({ name: "Patria_Sur_Corridor_Root", children: childNodes, isRoot: true, extras: { shardId: "C46", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C46", title: "Av. Patria Corredor Sur Sebastian Bach a Av. Guadalupe", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C46_av_patria_corredor_sur_bach_guadalupe.glb", builderScript: "build_C46.mjs",
    lat: 20.67085, lon: -103.42115, catedralOffsetM: [-7657.0, 0.0, 649.9], yawDeg: 16.0,
    dimensionsM: { widthX: 48.0, heightY: 17.5, depthZ: 118.0 }, uiAccentHex: "#D8914E",
    parts: ["Patria_Sur_Corridor_Root", "Central_Camellon_Median_Trees", "Raised_Banquetas_016m_Beveled", "Wheelchair_Ramps_Driveway_Aprons", "OffAsphalt_Sidewalk_TreePits", "MultiVolume_Retail_Apartment_Blocks", "Azoteas_Waterproof_Parapets", "Rooftop_HVAC_Solar_Skylights"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C46_av_patria_corredor_sur_bach_guadalupe.glb:", JSON.stringify(stats));
}

buildPatriaSurCorridor();
