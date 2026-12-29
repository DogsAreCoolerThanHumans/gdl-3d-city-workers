#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C47 — Av. Vallarta Tramo Av. Patria a Av. Universidad Bloque Oriente
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C47_av_vallarta_patria_universidad_bloque_oriente.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildVallartaOriente() {
  const scene = new GltfSceneBuilder("C47_Av_Vallarta_Patria_Universidad_Oriente");

  const matConc = scene.addMaterial("Banqueta_Vallarta_Oriente", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Plazas_Vallarta_Oriente", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.74 });
  const matAzotea = scene.addMaterial("Azoteas_Blancas_VO", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.66 });
  const matSteel = scene.addMaterial("Acero_Solares_VO", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Plazas_VO", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Vallarta_Oriente", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_VO_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.56, 0.12] });

  const colIvory = hexToLinear("#EAE1D4");
  const colSand = hexToLinear("#D0B89D");
  const colTerra = hexToLinear("#B66540");
  const colWhite = hexToLinear("#F4F1EB");
  const colDark = hexToLinear("#3A3734");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. Arterial_Camellon_Median
  {
    const grp = scene.createMeshGroup("Arterial_Camellon_Median");
    const mbConc = grp.addPrimitive(matConc, "vo_camellon");
    const mbBot = grp.addPrimitive(matBot, "vo_camellon_trees");
    const mbGlow = grp.addPrimitive(matGlow, "vo_camellon_lamps");

    mbConc.addBox(0, 0.02, 0, 122.0, 0.04, 46.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.10, 0, 112.0, 0.20, 4.2, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.18, 0, 110.4, 0.10, 3.4, colJade, { groundY: 0.10 });
    for (let i = 0; i < 12; i++) {
      const tx = -51.0 + i * 9.25;
      mbBot.addTreeCluster(tx, 0.22, 0, 1, 0.0, 9.4 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 4700 + i * 29,
        canopyLatSegs: 12,
        canopyLonSegs: 14,
      });
      if (i < 11) {
        const lx = tx + 4.62;
        mbConc.addCylinder(lx, 0.20, 0, 0.13, 0.09, 7.2, 12, colDark, { groundY: 0.20 });
        for (const sz of [-1, 1]) {
          mbConc.addTube([[lx, 7.2, 0], [lx, 7.55, sz * 1.80]], 0.05, 8, colDark, { groundY: 7.0 });
          mbGlow.addBox(lx, 7.48, sz * 1.90, 0.34, 0.12, 0.62, colAmber, { groundY: 7.0, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Arterial_Camellon_Median", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_Curbs
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "vo_banquetas_016m");
    for (const sz of [-1, 1]) {
      mb.addBox(0, 0.08, sz * 16.6, 120.6, 0.16, 12.4, colIvory, { groundY: 0.0 });
      mb.addBox(0, 0.082, sz * 10.42, 121.0, 0.165, 0.28, colWhite, { groundY: 0.0 });
      for (let x = -56; x <= 56; x += 4.0) mb.addBox(x, 0.164, sz * 12.4, 0.04, 0.01, 3.8, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // 3. Wheelchair_Ramps_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "vo_ramps_aprons");
    const mbTact = grp.addPrimitive(matGlow, "vo_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 58.5, cz = sz * 11.2;
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.2, 0.168, cz, 1.65, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
    }
    for (const sz of [-1, 1]) {
      for (const dx of [-38, 0, 38]) mbConc.addFlatQuad([dx - 3.0, 0.04, sz * 10.2], [dx + 3.0, 0.04, sz * 10.2], [dx + 3.0, 0.168, sz * 13.4], [dx - 3.0, 0.168, sz * 13.4], colWhite, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits");
    const mbStone = grp.addPrimitive(matConc, "vo_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "vo_sidewalk_trees");
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 11; i++) {
        const tx = -54.0 + i * 10.8, tz = sz * 11.8;
        mbStone.addRing(tx, 0.16, tz, 0.75, 1.0, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.4 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
          seed: 4750 + i * 19 + (sz > 0 ? 100 : 0),
          canopyLatSegs: 12,
          canopyLonSegs: 14,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Commercial_Plazas
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Commercial_Plazas");
    const mbSt = grp.addPrimitive(matStucco, "vo_commercial_plazas");
    const mbGlass = grp.addPrimitive(matGlass, "vo_curtain_glass");
    const mbSteel = grp.addPrimitive(matSteel, "vo_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "vo_fascias");

    const xs = [-44, -15, 15, 44];
    for (let i = 0; i < xs.length; i++) {
      const cx = xs[i];
      for (const sz of [-1, 1]) {
        const cz = sz * 18.4, w = 26.5, d = 8.4;
        const h = (i + (sz > 0 ? 1 : 0)) % 2 === 0 ? 16.4 : 11.8;
        const col = i % 3 === 0 ? colIvory : i % 3 === 1 ? colSand : colTerra;
        roofs.push({ cx, cz, w, d, y: 0.16 + h });
        mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
        mbSt.addCorniceProfile(cx, 0.16 + h - 0.35, cz, 0, 0.65, null, colWhite, { wrapRect: [w + 0.4, d + 0.4], height: 0.70, groundY: h });
        const fz = cz - sz * (d * 0.5);
        mbGlass.addBox(cx, 0.16 + h * 0.48, fz - sz * 0.08, w - 2.4, h - 2.0, 0.14, colDark, { groundY: 0.16 });
        for (let m = -4; m <= 4; m++) mbSteel.addBox(cx + m * 3.0, 0.16 + h * 0.48, fz - sz * 0.15, 0.18, h - 1.8, 0.28, colDark, { groundY: 0.16 });
        mbGlow.addBox(cx, 4.6, fz - sz * 0.22, w * 0.64, 0.42, 0.14, colOrange, { groundY: 4.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Commercial_Plazas", mesh: grp.index }));
  }

  // 6. White_Waterproof_Azoteas
  {
    const grp = scene.createMeshGroup("White_Waterproof_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "vo_white_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "vo_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colWhite, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "White_Waterproof_Azoteas", mesh: grp.index }));
  }

  // 7. Rooftop_Skylights_Solar_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_Solar_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "vo_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "vo_skylights");
    for (const r of roofs) {
      for (let i = 0; i < 8; i++) {
        const px = r.cx - r.w * 0.38 + (r.w * 0.76 * i) / 7;
        mbSteel.addFlatQuad([px - 0.80, r.y + 0.32, r.cz + 1.2], [px + 0.80, r.y + 0.32, r.cz + 1.2], [px + 0.80, r.y + 0.92, r.cz - 0.8], [px - 0.80, r.y + 0.92, r.cz - 0.8], colDark, { groundY: r.y });
        mbSteel.addCylinder(px, r.y + 0.04, r.cz - 0.7, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx - 4.2, r.y + 0.28, r.cz + 2.2, [[1.2, 0.0], [0.8, 0.45], [0.0, 0.72]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx + 4.8, r.y + 0.52, r.cz + 1.8, 2.8, 0.95, 1.8, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx + 4.8, r.y + 1.02, r.cz + 1.8, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_Solar_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "Vallarta_Oriente_Root", children: childNodes, isRoot: true, extras: { shardId: "C47", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C47", title: "Av. Vallarta Tramo Av. Patria a Av. Universidad Bloque Oriente", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C47_av_vallarta_patria_universidad_bloque_oriente.glb", builderScript: "build_C47.mjs",
    lat: 20.67765, lon: -103.41655, catedralOffsetM: [-7178.8, 0.0, -103.0], yawDeg: 92.0,
    dimensionsM: { widthX: 122.0, heightY: 18.5, depthZ: 46.0 }, uiAccentHex: "#FF6B00",
    parts: ["Vallarta_Oriente_Root", "Arterial_Camellon_Median", "Raised_Banquetas_016m_Curbs", "Wheelchair_Ramps_Driveway_Aprons", "OffAsphalt_TreePits", "MultiVolume_Commercial_Plazas", "White_Waterproof_Azoteas", "Rooftop_Skylights_Solar_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C47_av_vallarta_patria_universidad_bloque_oriente.glb:", JSON.stringify(stats));
}

buildVallartaOriente();
