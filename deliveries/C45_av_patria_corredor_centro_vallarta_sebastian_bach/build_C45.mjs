#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C45 — Av. Patria Corredor Centro Av. Vallarta a Sebastián Bach
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C45_av_patria_corredor_centro_vallarta_sebastian_bach.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPatriaCentroCorridor() {
  const scene = new GltfSceneBuilder("C45_Av_Patria_Corredor_Centro");

  const matConc = scene.addMaterial("Banqueta_Patria_Centro", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Bloques_Patria_Centro", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.76 });
  const matAzotea = scene.addMaterial("Azoteas_Patria_Centro", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Acero_Solares_Patria_C", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Patria_Centro", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Ficus_Jacarandas_Patria_C", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Patria_C", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCream = hexToLinear("#E7DDD0");
  const colSand = hexToLinear("#CEB290");
  const colTerra = hexToLinear("#B76642");
  const colWhite = hexToLinear("#F2EFE9");
  const colDark = hexToLinear("#3B3836");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colJacaranda = hexToLinear("#8B5E99");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. Wide_Camellon_Median_Curbed
  {
    const grp = scene.createMeshGroup("Wide_Camellon_Median_Curbed");
    const mbConc = grp.addPrimitive(matConc, "pc_camellon");
    const mbBot = grp.addPrimitive(matBot, "pc_camellon_trees");
    const mbGlow = grp.addPrimitive(matGlow, "pc_camellon_lamps");

    mbConc.addBox(0, 0.02, 0, 50.0, 0.04, 120.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.09, 0, 4.6, 0.18, 110.0, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.17, 0, 3.8, 0.10, 108.4, colJade, { groundY: 0.10 });
    for (let i = 0; i < 12; i++) {
      const tz = -49.0 + i * 8.9;
      mbBot.addTreeCluster(0, 0.20, tz, 1, 0.0, 9.4 + (i % 3) * 0.8, colDark, i % 3 === 0 ? colJacaranda : i % 2 === 0 ? colJade : colJadeLight, {
        seed: 4520 + i * 29,
        canopyLatSegs: 12,
        canopyLonSegs: 14,
      });
      if (i < 11) {
        const lz = tz + 4.45;
        mbConc.addCylinder(0, 0.18, lz, 0.13, 0.09, 7.0, 12, colDark, { groundY: 0.18 });
        for (const sx of [-1, 1]) {
          mbConc.addTube([[0, 7.0, lz], [sx * 1.80, 7.35, lz]], 0.05, 8, colDark, { groundY: 6.8 });
          mbGlow.addBox(sx * 1.90, 7.28, lz, 0.62, 0.12, 0.30, colAmber, { groundY: 6.8, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Wide_Camellon_Median_Curbed", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_BothSides
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_BothSides");
    const mb = grp.addPrimitive(matConc, "pc_banquetas_016m");
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 18.0, 0.08, 0, 13.8, 0.16, 118.6, colCream, { groundY: 0.0 });
      mb.addBox(sx * 11.12, 0.082, 0, 0.28, 0.165, 119.0, colWhite, { groundY: 0.0 });
      for (let z = -55; z <= 55; z += 3.5) mb.addBox(sx * 13.2, 0.164, z, 3.8, 0.01, 0.04, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_BothSides", mesh: grp.index }));
  }

  // 3. Tactile_Wheelchair_Ramps_Aprons
  {
    const grp = scene.createMeshGroup("Tactile_Wheelchair_Ramps_Aprons");
    const mbConc = grp.addPrimitive(matConc, "pc_ramps_aprons");
    const mbTact = grp.addPrimitive(matGlow, "pc_tactile");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 12.0, cz = sz * 57.5;
        mbConc.addBox(cx, 0.09, cz, 1.8, 0.14, 2.4, colWhite, { groundY: 0.0 });
        mbTact.addBox(cx, 0.168, cz - sz * 0.2, 0.65, 0.02, 1.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
      for (const dz of [-36, 0, 36]) mbConc.addFlatQuad([sx * 10.9, 0.04, dz - 3.0], [sx * 10.9, 0.04, dz + 3.0], [sx * 14.0, 0.168, dz + 3.0], [sx * 14.0, 0.168, dz - 3.0], colWhite, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Tactile_Wheelchair_Ramps_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_Ficus_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_Ficus_TreePits");
    const mbStone = grp.addPrimitive(matConc, "pc_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "pc_sidewalk_trees");
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const tz = -54.0 + i * 9.8, tx = sx * 12.4;
        mbStone.addRing(tx, 0.16, tz, 0.76, 1.02, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.4 + (i % 3) * 0.8, colDark, i % 3 === 0 ? colJacaranda : i % 2 === 0 ? colJade : colJadeLight, {
          seed: 4560 + i * 19 + (sx > 0 ? 100 : 0),
          canopyLatSegs: 12,
          canopyLonSegs: 14,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Ficus_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Boundary_Blocks
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Boundary_Blocks");
    const mbSt = grp.addPrimitive(matStucco, "pc_boundary_blocks");
    const mbGlass = grp.addPrimitive(matGlass, "pc_curtain_glass");
    const mbSteel = grp.addPrimitive(matSteel, "pc_balconies_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "pc_fascias");

    const zs = [-43, -15, 15, 43];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i];
      for (const sx of [-1, 1]) {
        const cx = sx * 20.0, w = 9.0, d = 25.5;
        const h = (i + (sx > 0 ? 1 : 0)) % 2 === 0 ? 16.8 : 12.2;
        const col = i % 3 === 0 ? colCream : i % 3 === 1 ? colSand : colTerra;
        roofs.push({ cx, cz, w, d, y: 0.16 + h, whiteRoof: col !== colTerra });
        mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
        mbSt.addCorniceProfile(cx, 0.16 + h - 0.35, cz, 0, 0.65, null, colWhite, { wrapRect: [w + 0.4, d + 0.4], height: 0.72, groundY: h });
        const fx = cx - sx * (w * 0.5);
        mbGlass.addBox(fx - sx * 0.08, 0.16 + h * 0.48, cz, 0.16, h - 2.0, d - 2.4, colDark, { groundY: 0.16 });
        for (let m = -4; m <= 4; m++) mbSteel.addBox(fx - sx * 0.15, 0.16 + h * 0.48, cz + m * 2.8, 0.28, h - 1.8, 0.18, colDark, { groundY: 0.16 });
        mbGlow.addBox(fx - sx * 0.22, 4.6, cz, 0.14, 0.42, d * 0.65, colOrange, { groundY: 4.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Boundary_Blocks", mesh: grp.index }));
  }

  // 6. Waterproof_Azoteas_TerracottaWhite
  {
    const grp = scene.createMeshGroup("Waterproof_Azoteas_TerracottaWhite");
    const mbAz = grp.addPrimitive(matAzotea, "pc_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "pc_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Waterproof_Azoteas_TerracottaWhite", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_Skylights_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Skylights_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "pc_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "pc_skylights");
    for (const r of roofs) {
      for (let i = 0; i < 7; i++) {
        const pz = r.cz - 9.0 + i * 2.8;
        mbSteel.addFlatQuad([r.cx - 2.4, r.y + 0.32, pz + 0.8], [r.cx + 2.4, r.y + 0.32, pz + 0.8], [r.cx + 2.4, r.y + 0.92, pz - 0.8], [r.cx - 2.4, r.y + 0.92, pz - 0.8], colDark, { groundY: r.y });
        mbSteel.addCylinder(r.cx, r.y + 0.04, pz - 0.7, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, r.cz - 10.4, [[1.2, 0.0], [0.8, 0.45], [0.0, 0.72]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx, r.y + 0.54, r.cz + 9.4, 2.8, 0.96, 1.8, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx, r.y + 1.04, r.cz + 9.4, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_Skylights_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "Patria_Centro_Corridor_Root", children: childNodes, isRoot: true, extras: { shardId: "C45", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C45", title: "Av. Patria Corredor Centro Av. Vallarta a Sebastian Bach", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C45_av_patria_corredor_centro_vallarta_sebastian_bach.glb", builderScript: "build_C45.mjs",
    lat: 20.67565, lon: -103.42065, catedralOffsetM: [-7605.0, 0.0, 118.5], yawDeg: 16.0,
    dimensionsM: { widthX: 50.0, heightY: 18.5, depthZ: 120.0 }, uiAccentHex: "#FF6B00",
    parts: ["Patria_Centro_Corridor_Root", "Wide_Camellon_Median_Curbed", "Raised_Banquetas_016m_BothSides", "Tactile_Wheelchair_Ramps_Aprons", "OffAsphalt_Ficus_TreePits", "MultiVolume_Boundary_Blocks", "Waterproof_Azoteas_TerracottaWhite", "Rooftop_Solar_Skylights_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C45_av_patria_corredor_centro_vallarta_sebastian_bach.glb:", JSON.stringify(stats));
}

buildPatriaCentroCorridor();
