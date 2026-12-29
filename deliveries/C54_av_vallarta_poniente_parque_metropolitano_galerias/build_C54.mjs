#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C54 — Av. Vallarta Poniente Acceso Parque Metropolitano y Galerías
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C54_av_vallarta_poniente_parque_metropolitano_galerias.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildVallartaPonienteGateway() {
  const scene = new GltfSceneBuilder("C54_Av_Vallarta_Poniente_Gateway");

  const matConc = scene.addMaterial("Banqueta_Vallarta_Poniente", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Plazas_Vallarta_Poniente", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.74 });
  const matAzotea = scene.addMaterial("Azoteas_Vallarta_Poniente", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.66 });
  const matSteel = scene.addMaterial("Acero_Solares_VP", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Plazas_VP", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Palmas_Ficus_Metropolitano", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Gateway_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.56, 0.12] });

  const colIvory = hexToLinear("#EAE2D5");
  const colSand = hexToLinear("#D0B89C");
  const colTerra = hexToLinear("#B5643F");
  const colWhite = hexToLinear("#F4F1EB");
  const colDark = hexToLinear("#393634");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 128 x 48 m (-64..+64 X, -24..+24 Z), Palm & Ficus central camellón + flanking commercial plazas!

  // 1. PalmFicus_Camellon_Median
  {
    const grp = scene.createMeshGroup("PalmFicus_Camellon_Median");
    const mbConc = grp.addPrimitive(matConc, "vp_camellon_curbs");
    const mbBot = grp.addPrimitive(matBot, "vp_camellon_palms_ficus");
    const mbGlow = grp.addPrimitive(matGlow, "vp_camellon_lamps");

    mbConc.addBox(0, 0.02, 0, 128.0, 0.04, 48.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.10, 0, 118.0, 0.20, 4.6, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.19, 0, 116.4, 0.10, 3.8, colJade, { groundY: 0.10 });
    for (let i = 0; i < 12; i++) {
      const tx = -54.0 + i * 9.8;
      if (i % 2 === 0) {
        // Tall sculpted royal gateway palm
        const h = 9.2 + (i % 3) * 0.9;
        mbConc.addCylinder(tx, 0.22, 0, 0.28, 0.16, h, 12, colSand, { rings: 5, groundY: 0.22 });
        for (let f = 0; f < 10; f++) {
          const a = (TAU * f) / 10 + i * 0.4;
          mbBot.addTube([[tx, 0.22 + h, 0], [tx + 1.35 * Math.cos(a), 1.2 + h, 1.35 * Math.sin(a)], [tx + 2.7 * Math.cos(a), -0.1 + h, 2.7 * Math.sin(a)]], 0.16, 7, colJade, { groundY: 0.3 });
        }
      } else {
        mbBot.addTreeCluster(tx, 0.22, 0, 2, 1.3, 9.4, colDark, colJadeLight, { seed: 5400 + i * 29, canopyLatSegs: 11, canopyLonSegs: 13 });
      }
      if (i < 11) {
        const lx = tx + 4.9;
        mbConc.addCylinder(lx, 0.20, 0, 0.13, 0.09, 7.2, 12, colDark, { groundY: 0.20 });
        for (const sz of [-1, 1]) {
          mbConc.addTube([[lx, 7.2, 0], [lx, 7.55, sz * 1.85]], 0.05, 8, colDark, { groundY: 7.0 });
          mbGlow.addBox(lx, 7.48, sz * 1.95, 0.34, 0.12, 0.65, colAmber, { groundY: 7.0, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "PalmFicus_Camellon_Median", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_Curbs
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "vp_banquetas_016m");
    for (const sz of [-1, 1]) {
      mb.addBox(0, 0.08, sz * 17.6, 126.6, 0.16, 12.4, colIvory, { groundY: 0.0 });
      mb.addBox(0, 0.082, sz * 11.42, 127.0, 0.165, 0.28, colWhite, { groundY: 0.0 });
      for (let x = -60; x <= 60; x += 4.0) mb.addBox(x, 0.164, sz * 13.4, 0.04, 0.01, 3.8, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // 3. Wheelchair_Ramps_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "vp_ramps_aprons");
    const mbTact = grp.addPrimitive(matGlow, "vp_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 61.5, cz = sz * 12.2;
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.2, 0.168, cz, 1.65, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
    }
    for (const sz of [-1, 1]) {
      for (const dx of [-40, 0, 40]) {
        mbConc.addFlatQuad([dx - 3.2, 0.04, sz * 11.2], [dx + 3.2, 0.04, sz * 11.2], [dx + 3.2, 0.168, sz * 14.4], [dx - 3.2, 0.168, sz * 14.4], colWhite, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_Sidewalk_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_Sidewalk_TreePits");
    const mbStone = grp.addPrimitive(matConc, "vp_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "vp_sidewalk_trees");
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const tx = -56.0 + i * 12.4, tz = sz * 12.8;
        mbStone.addRing(tx, 0.16, tz, 0.76, 1.02, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.4 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
          seed: 5450 + i * 21 + (sz > 0 ? 100 : 0),
          canopyLatSegs: 11,
          canopyLonSegs: 13,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Sidewalk_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Gateway_Plazas
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Gateway_Plazas");
    const mbSt = grp.addPrimitive(matStucco, "vp_gateway_plazas");
    const mbGlass = grp.addPrimitive(matGlass, "vp_plaza_glass");
    const mbSteel = grp.addPrimitive(matSteel, "vp_plaza_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "vp_plaza_fascias");

    const xs = [-46, -15, 15, 46];
    for (let i = 0; i < xs.length; i++) {
      const cx = xs[i];
      for (const sz of [-1, 1]) {
        const cz = sz * 19.4, w = 27.5, d = 8.4;
        const h = (i + (sz > 0 ? 1 : 0)) % 2 === 0 ? 15.8 : 11.4;
        const col = i % 3 === 0 ? colIvory : i % 3 === 1 ? colSand : colTerra;
        roofs.push({ cx, cz, w, d, y: 0.16 + h, whiteRoof: col !== colTerra });
        mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
        mbSt.addCorniceProfile(cx, 0.16 + h - 0.35, cz, 0, 0.65, null, colWhite, { wrapRect: [w + 0.4, d + 0.4], height: 0.70, groundY: h });
        const fz = cz - sz * (d * 0.5);
        mbGlass.addBox(cx, 0.16 + h * 0.48, fz - sz * 0.08, w - 2.4, h - 2.0, 0.14, colDark, { groundY: 0.16 });
        for (let m = -4; m <= 4; m++) mbSteel.addBox(cx + m * 3.0, 0.16 + h * 0.48, fz - sz * 0.15, 0.18, h - 1.8, 0.28, colDark, { groundY: 0.16 });
        mbGlow.addBox(cx, 4.6, fz - sz * 0.22, w * 0.66, 0.42, 0.14, colOrange, { groundY: 4.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Gateway_Plazas", mesh: grp.index }));
  }

  // 6. Waterproof_Azoteas_Parapets
  {
    const grp = scene.createMeshGroup("Waterproof_Azoteas_Parapets");
    const mbAz = grp.addPrimitive(matAzotea, "vp_waterproof_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "vp_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colIvory, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Waterproof_Azoteas_Parapets", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_HVAC_Skylights
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_HVAC_Skylights");
    const mbSteel = grp.addPrimitive(matSteel, "vp_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "vp_rooftop_skylights");
    for (const r of roofs) {
      for (let i = 0; i < 8; i++) {
        const px = r.cx - r.w * 0.38 + (r.w * 0.76 * i) / 7;
        mbSteel.addFlatQuad([px - 0.80, r.y + 0.32, r.cz + 1.2], [px + 0.80, r.y + 0.32, r.cz + 1.2], [px + 0.80, r.y + 0.92, r.cz - 0.8], [px - 0.80, r.y + 0.92, r.cz - 0.8], colDark, { groundY: r.y });
        mbSteel.addCylinder(px, r.y + 0.04, r.cz - 0.7, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx - 4.5, r.y + 0.28, r.cz + 2.2, [[1.2, 0.0], [0.8, 0.45], [0.0, 0.72]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx + 5.2, r.y + 0.52, r.cz + 1.8, 2.8, 0.95, 1.8, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx + 5.2, r.y + 1.02, r.cz + 1.8, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_HVAC_Skylights", mesh: grp.index }));
  }

  scene.addNode({ name: "Vallarta_Poniente_Gateway_Root", children: childNodes, isRoot: true, extras: { shardId: "C54", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C54", title: "Av. Vallarta Poniente Acceso Parque Metropolitano y Galerias", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C54_av_vallarta_poniente_parque_metropolitano_galerias.glb", builderScript: "build_C54.mjs",
    lat: 20.67835, lon: -103.43525, catedralOffsetM: [-9122.9, 0.0, -180.5], yawDeg: 92.0,
    dimensionsM: { widthX: 128.0, heightY: 18.0, depthZ: 48.0 }, uiAccentHex: "#2D6A4F",
    parts: ["Vallarta_Poniente_Gateway_Root", "PalmFicus_Camellon_Median", "Raised_Banquetas_016m_Curbs", "Wheelchair_Ramps_Driveway_Aprons", "OffAsphalt_Sidewalk_TreePits", "MultiVolume_Gateway_Plazas", "Waterproof_Azoteas_Parapets", "Rooftop_Solar_HVAC_Skylights"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C54_av_vallarta_poniente_parque_metropolitano_galerias.glb:", JSON.stringify(stats));
}

buildVallartaPonienteGateway();
