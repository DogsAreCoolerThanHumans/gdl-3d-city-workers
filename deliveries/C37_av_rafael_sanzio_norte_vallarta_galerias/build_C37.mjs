#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C37 — Av. Rafael Sanzio Tramo Norte Av. Vallarta a Plaza Galerías
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C37_av_rafael_sanzio_norte_vallarta_galerias.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildRafaelSanzioNorte() {
  const scene = new GltfSceneBuilder("C37_Av_Rafael_Sanzio_Norte");

  const matConc = scene.addMaterial("Banqueta_Sanzio_Norte", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Hoteles_Plazas_Sanzio_N", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.74 });
  const matAzotea = scene.addMaterial("Azoteas_Blancas_Sanzio_N", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.66 });
  const matSteel = scene.addMaterial("Acero_Solares_Sanzio_N", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Hoteles_Sanzio_N", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Palmas_Arboles_Sanzio_N", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Sanzio_N", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.56, 0.12] });

  const colIvory = hexToLinear("#EAE2D5");
  const colSand = hexToLinear("#D2B89B");
  const colTerra = hexToLinear("#B5643D");
  const colWhite = hexToLinear("#F5F2EC");
  const colDark = hexToLinear("#373432");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. Central_Camellon_Palm_Median (Grand Plaza Galerías royal palm approach median!)
  {
    const grp = scene.createMeshGroup("Central_Camellon_Palm_Median");
    const mbConc = grp.addPrimitive(matConc, "rsn_camellon_curbs");
    const mbBot = grp.addPrimitive(matBot, "rsn_camellon_palms");
    const mbGlow = grp.addPrimitive(matGlow, "rsn_camellon_lamps");

    mbConc.addBox(0, 0.02, 0, 48.0, 0.04, 116.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.09, 0, 4.4, 0.18, 106.0, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.17, 0, 3.6, 0.10, 104.4, colJade, { groundY: 0.10 });
    for (let i = 0; i < 12; i++) {
      const tz = -47.0 + i * 8.55;
      const h = 9.2 + (i % 3) * 0.9;
      mbConc.addCylinder(0, 0.22, tz, 0.28, 0.16, h, 14, colSand, { rings: 6, groundY: 0.22 });
      for (let f = 0; f < 14; f++) {
        const a = (TAU * f) / 14 + i * 0.4;
        mbBot.addTube([[0, 0.22 + h, tz], [1.4 * Math.cos(a), 1.2 + h, tz + 1.4 * Math.sin(a)], [2.8 * Math.cos(a), -0.1 + h, tz + 2.8 * Math.sin(a)]], 0.16, 8, colJade, { groundY: 0.3 });
      }
      if (i < 11) {
        const lz = tz + 4.27;
        mbConc.addCylinder(0, 0.18, lz, 0.13, 0.09, 7.2, 12, colDark, { groundY: 0.18 });
        for (const sx of [-1, 1]) {
          mbConc.addTube([[0, 7.2, lz], [sx * 1.80, 7.55, lz]], 0.05, 8, colDark, { groundY: 7.0 });
          mbGlow.addBox(sx * 1.90, 7.48, lz, 0.62, 0.12, 0.32, colAmber, { groundY: 7.0, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Central_Camellon_Palm_Median", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_Curbs
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "rsn_banquetas_016m");
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 17.2, 0.08, 0, 13.4, 0.16, 114.6, colIvory, { groundY: 0.0 });
      mb.addBox(sx * 10.52, 0.082, 0, 0.28, 0.165, 115.0, colWhite, { groundY: 0.0 });
      for (let z = -54; z <= 54; z += 3.5) mb.addBox(sx * 12.6, 0.164, z, 3.8, 0.01, 0.04, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // 3. Wheelchair_Ramps_Mall_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Mall_Aprons");
    const mbConc = grp.addPrimitive(matConc, "rsn_ramps_aprons");
    const mbGlow = grp.addPrimitive(matGlow, "rsn_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 11.4, cz = sz * 55.5;
        mbConc.addBox(cx, 0.09, cz, 1.8, 0.14, 2.4, colWhite, { groundY: 0.0 });
        mbGlow.addBox(cx, 0.168, cz - sz * 0.2, 0.65, 0.02, 1.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
      for (const dz of [-34, 0, 34]) mbConc.addFlatQuad([sx * 10.3, 0.04, dz - 3.2], [sx * 10.3, 0.04, dz + 3.2], [sx * 13.6, 0.168, dz + 3.2], [sx * 13.6, 0.168, dz - 3.2], colWhite, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Mall_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits");
    const mbStone = grp.addPrimitive(matConc, "rsn_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "rsn_sidewalk_trees");
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 13; i++) {
        const tz = -52.0 + i * 8.65, tx = sx * 11.8;
        mbStone.addRing(tx, 0.16, tz, 0.76, 1.02, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.6 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
          seed: 3750 + i * 19 + (sx > 0 ? 100 : 0),
          canopyLatSegs: 12,
          canopyLonSegs: 14,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Commercial_Blocks
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Commercial_Blocks");
    const mbSt = grp.addPrimitive(matStucco, "rsn_commercial_hotel_blocks");
    const mbGlass = grp.addPrimitive(matGlass, "rsn_curtain_glass");
    const mbSteel = grp.addPrimitive(matSteel, "rsn_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "rsn_fascias");

    const zs = [-41, -14, 14, 41];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i];
      for (const sx of [-1, 1]) {
        const cx = sx * 19.2, w = 8.8, d = 24.5;
        const h = (i + (sx > 0 ? 1 : 0)) % 2 === 0 ? 18.6 : 13.8;
        const col = i % 3 === 0 ? colIvory : i % 3 === 1 ? colSand : colTerra;
        roofs.push({ cx, cz, w, d, y: 0.16 + h });
        mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
        mbSt.addCorniceProfile(cx, 0.16 + h - 0.35, cz, 0, 0.65, null, colWhite, { wrapRect: [w + 0.4, d + 0.4], height: 0.72, groundY: h });
        const fx = cx - sx * (w * 0.5);
        mbGlass.addBox(fx - sx * 0.08, 0.16 + h * 0.48, cz, 0.16, h - 2.0, d - 2.4, colDark, { groundY: 0.16 });
        for (let m = -4; m <= 4; m++) mbSteel.addBox(fx - sx * 0.15, 0.16 + h * 0.48, cz + m * 2.6, 0.28, h - 1.8, 0.18, colDark, { groundY: 0.16 });
        mbGlow.addBox(fx - sx * 0.22, 4.6, cz, 0.14, 0.42, d * 0.65, colOrange, { groundY: 4.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Commercial_Blocks", mesh: grp.index }));
  }

  // 6. White_Waterproof_Azoteas
  {
    const grp = scene.createMeshGroup("White_Waterproof_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "rsn_white_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "rsn_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colWhite, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "White_Waterproof_Azoteas", mesh: grp.index }));
  }

  // 7. Rooftop_Skylights_HVAC_Solar
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_HVAC_Solar");
    const mbSteel = grp.addPrimitive(matSteel, "rsn_rooftop_hvac_solar");
    const mbGlass = grp.addPrimitive(matGlass, "rsn_skylights");
    for (const r of roofs) {
      for (let i = 0; i < 6; i++) {
        const pz = r.cz - 8.4 + i * 2.8;
        mbSteel.addFlatQuad([r.cx - 2.4, r.y + 0.32, pz + 0.8], [r.cx + 2.4, r.y + 0.32, pz + 0.8], [r.cx + 2.4, r.y + 0.92, pz - 0.8], [r.cx - 2.4, r.y + 0.92, pz - 0.8], colDark, { groundY: r.y });
        mbSteel.addCylinder(r.cx, r.y + 0.04, pz - 0.7, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, r.cz - 10.0, [[1.2, 0.0], [0.8, 0.45], [0.0, 0.72]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx, r.y + 0.54, r.cz + 9.0, 2.8, 0.96, 1.8, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx, r.y + 1.04, r.cz + 9.0, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_HVAC_Solar", mesh: grp.index }));
  }

  scene.addNode({ name: "RafaelSanzio_Norte_Root", children: childNodes, isRoot: true, extras: { shardId: "C37", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C37", title: "Av. Rafael Sanzio Tramo Norte Av. Vallarta a Plaza Galerias", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C37_av_rafael_sanzio_norte_vallarta_galerias.glb", builderScript: "build_C37.mjs",
    lat: 20.67715, lon: -103.43045, catedralOffsetM: [-8623.9, 0.0, -47.6], yawDeg: 14.0,
    dimensionsM: { widthX: 48.0, heightY: 20.0, depthZ: 116.0 }, uiAccentHex: "#FF6B00",
    parts: ["RafaelSanzio_Norte_Root", "Central_Camellon_Palm_Median", "Raised_Banquetas_016m_Curbs", "Wheelchair_Ramps_Mall_Aprons", "OffAsphalt_TreePits", "MultiVolume_Commercial_Blocks", "White_Waterproof_Azoteas", "Rooftop_Skylights_HVAC_Solar"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C37_av_rafael_sanzio_norte_vallarta_galerias.glb:", JSON.stringify(stats));
}

buildRafaelSanzioNorte();
