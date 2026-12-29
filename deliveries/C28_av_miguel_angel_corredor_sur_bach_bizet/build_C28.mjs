#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C28 — Av. Miguel Ángel Corredor Sur Sebastián Bach a George Bizet
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C28_av_miguel_angel_corredor_sur_bach_bizet.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMiguelAngelSur() {
  const scene = new GltfSceneBuilder("C28_Av_Miguel_Angel_Corredor_Sur");

  const matConc = scene.addMaterial("Banqueta_MA_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Bloques_MA_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matAzotea = scene.addMaterial("Azoteas_MA_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Herreria_HVAC_MA_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_MA_Sur", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Tabachines_MA_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_MA_Sur", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCream = hexToLinear("#E6D9C5");
  const colSand = hexToLinear("#CEAB84");
  const colTerra = hexToLinear("#B66642");
  const colWhite = hexToLinear("#ECEAE4");
  const colDark = hexToLinear("#403D3A");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colTabachin = hexToLinear("#E05A24");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // 1. Camellon_Median_Landscaped
  {
    const grp = scene.createMeshGroup("Camellon_Median_Landscaped");
    const mbConc = grp.addPrimitive(matConc, "mas_camellon");
    const mbBot = grp.addPrimitive(matBot, "mas_camellon_trees");
    const mbGlow = grp.addPrimitive(matGlow, "mas_camellon_lamps");

    mbConc.addBox(0, 0.02, 0, 44.0, 0.04, 112.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.08, 0, 3.6, 0.16, 102.0, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.16, 0, 2.9, 0.10, 100.4, colJade, { groundY: 0.10 });
    for (let i = 0; i < 11; i++) {
      const tz = -45.0 + i * 9.0;
      mbBot.addTreeCluster(0, 0.18, tz, 1, 0.0, 8.8 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colTabachin : colJade, {
        seed: 2800 + i * 29,
        canopyLatSegs: 12,
        canopyLonSegs: 14,
      });
      if (i < 10) {
        const lz = tz + 4.5;
        mbConc.addCylinder(0, 0.16, lz, 0.12, 0.08, 6.4, 12, colDark, { groundY: 0.16 });
        for (const sx of [-1, 1]) {
          mbConc.addTube([[0, 6.4, lz], [sx * 1.65, 6.72, lz]], 0.045, 8, colDark, { groundY: 6.0 });
          mbGlow.addBox(sx * 1.75, 6.65, lz, 0.58, 0.12, 0.30, colAmber, { groundY: 6.0, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Camellon_Median_Landscaped", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_Beveled
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Beveled");
    const mb = grp.addPrimitive(matConc, "mas_banquetas_016m");
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 15.6, 0.08, 0, 12.6, 0.16, 110.6, colCream, { groundY: 0.0 });
      mb.addBox(sx * 9.32, 0.082, 0, 0.26, 0.165, 111.0, colWhite, { groundY: 0.0 });
      for (let z = -52; z <= 52; z += 3.0) mb.addBox(sx * 11.2, 0.164, z, 3.6, 0.01, 0.04, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Beveled", mesh: grp.index }));
  }

  // 3. Wheelchair_Corner_Cuts_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Corner_Cuts_Aprons");
    const mbConc = grp.addPrimitive(matConc, "mas_ramps_aprons");
    const mbGlow = grp.addPrimitive(matGlow, "mas_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 10.2, cz = sz * 53.5;
        mbConc.addBox(cx, 0.09, cz, 1.8, 0.14, 2.2, colWhite, { groundY: 0.0 });
        mbGlow.addBox(cx, 0.168, cz - sz * 0.2, 0.65, 0.02, 1.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
      for (const dz of [-32, 0, 32]) mbConc.addFlatQuad([sx * 9.1, 0.04, dz - 2.6], [sx * 9.1, 0.04, dz + 2.6], [sx * 12.2, 0.168, dz + 2.6], [sx * 12.2, 0.168, dz - 2.6], colWhite, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Corner_Cuts_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_Tabachin_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_Tabachin_TreePits");
    const mbStone = grp.addPrimitive(matConc, "mas_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "mas_tabachin_trees");
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const tz = -48.0 + i * 10.6, tx = sx * 10.6;
        mbStone.addRing(tx, 0.16, tz, 0.72, 0.96, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.2 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colTabachin : colJadeLight, {
          seed: 2840 + i * 19 + (sx > 0 ? 100 : 0),
          canopyLatSegs: 12,
          canopyLonSegs: 14,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Tabachin_TreePits", mesh: grp.index }));
  }

  // 5. Stepped_Neighborhood_Volumes
  const roofs = [];
  {
    const grp = scene.createMeshGroup("Stepped_Neighborhood_Volumes");
    const mbSt = grp.addPrimitive(matStucco, "mas_neighborhood_blocks");
    const mbGlass = grp.addPrimitive(matGlass, "mas_windows");
    const mbSteel = grp.addPrimitive(matSteel, "mas_balconies");

    const zs = [-39, -13, 13, 39];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i];
      for (const sx of [-1, 1]) {
        const cx = sx * 17.4, w = 8.4, d = 23.5;
        const h = (i + (sx > 0 ? 1 : 0)) % 2 === 0 ? 12.8 : 9.6;
        const col = i % 3 === 0 ? colCream : i % 3 === 1 ? colSand : colTerra;
        roofs.push({ cx, cz, w, d, y: 0.16 + h, whiteRoof: col !== colTerra });
        mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
        const fx = cx - sx * (w * 0.5);
        const floors = Math.floor(h / 3.2);
        for (let f = 0; f < floors; f++) {
          const fy = 0.16 + f * 3.2;
          for (let b = -2; b <= 2; b++) {
            const wz = cz + b * 4.2;
            mbGlass.addBox(fx - sx * 0.04, fy + 1.4, wz, 0.10, f === 0 ? 2.6 : 1.9, 2.8, colDark, { groundY: fy });
            if (f > 0) {
              mbSt.addBox(fx - sx * 0.45, fy + 0.25, wz, 0.90, 0.20, 3.0, colWhite, { groundY: fy });
              mbSteel.addTube([[fx - sx * 0.85, fy + 1.15, wz - 1.4], [fx - sx * 0.85, fy + 1.15, wz + 1.4]], 0.032, 6, colDark, { groundY: fy });
              for (let p = -3; p <= 3; p++) mbSteel.addCylinder(fx - sx * 0.85, fy + 0.35, wz + p * 0.42, 0.015, 0.015, 0.80, 5, colDark, { groundY: fy });
            }
          }
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Stepped_Neighborhood_Volumes", mesh: grp.index }));
  }

  // 6. Terracotta_White_Azoteas
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "mas_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "mas_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas", mesh: grp.index }));
  }

  // 7. Rooftop_Skylights_HVAC_Pack
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_HVAC_Pack");
    const mbSteel = grp.addPrimitive(matSteel, "mas_rooftop_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "mas_skylights");
    for (const r of roofs) {
      mbGlass.addLathe(r.cx, r.y + 0.28, r.cz - 4.2, [[1.25, 0.0], [0.85, 0.45], [0.0, 0.76]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx, r.y + 0.52, r.cz + 5.8, 2.2, 0.90, 1.6, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx, r.y + 1.00, r.cz + 5.8, 0.32, 0.44, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_HVAC_Pack", mesh: grp.index }));
  }

  scene.addNode({ name: "MiguelAngel_Sur_Root", children: childNodes, isRoot: true, extras: { shardId: "C28", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C28", title: "Av. Miguel Angel Corredor Sur Sebastian Bach a George Bizet", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C28_av_miguel_angel_corredor_sur_bach_bizet.glb", builderScript: "build_C28.mjs",
    lat: 20.67195, lon: -103.42565, catedralOffsetM: [-8124.9, 0.0, 528.1], yawDeg: 14.5,
    dimensionsM: { widthX: 44.0, heightY: 14.5, depthZ: 112.0 }, uiAccentHex: "#FFB74D",
    parts: ["MiguelAngel_Sur_Root", "Camellon_Median_Landscaped", "Raised_Banquetas_016m_Beveled", "Wheelchair_Corner_Cuts_Aprons", "OffAsphalt_Tabachin_TreePits", "Stepped_Neighborhood_Volumes", "Terracotta_White_Azoteas", "Rooftop_Skylights_HVAC_Pack"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C28_av_miguel_angel_corredor_sur_bach_bizet.glb:", JSON.stringify(stats));
}

buildMiguelAngelSur();
