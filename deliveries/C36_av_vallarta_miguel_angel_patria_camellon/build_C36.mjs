#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C36 — Av. Vallarta Tramo Miguel Ángel a Av. Patria Camellón Central
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C36_av_vallarta_miguel_angel_patria_camellon.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildVallartaPatriaCamellon() {
  const scene = new GltfSceneBuilder("C36_Av_Vallarta_MiguelAngel_Patria_Camellon");

  const matConcrete = scene.addMaterial("Banqueta_Vallarta_Patria", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Edificios_Arteriales_Vallarta", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.74 });
  const matAzotea = scene.addMaterial("Azoteas_Vallarta_Patria", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.66 });
  const matSteel = scene.addMaterial("Acero_Solares_Vallarta_P", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Vallarta_Patria", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Camellon_Arboles_Vallarta", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Vallarta_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.56, 0.12] });

  const colIvory = hexToLinear("#E9E1D4");
  const colSand = hexToLinear("#D0B99E");
  const colTerra = hexToLinear("#B86842");
  const colWhite = hexToLinear("#F4F1EB");
  const colDark = hexToLinear("#383533");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 132 x 48 m (-66..+66 X, -24..+24 Z), Central arterial camellón at Z = -2.4..+2.4 m;
  // Roadway lanes at Z = ±2.4..±11.4; Raised 0.16m banquetas & commercial blocks at Z = ±11.4..±23.8 m!

  // 1. Arterial_Camellon_Median_Refuge
  {
    const grp = scene.createMeshGroup("Arterial_Camellon_Median_Refuge");
    const mbConc = grp.addPrimitive(matConcrete, "arterial_camellon_curbs");
    const mbBot = grp.addPrimitive(matBot, "camellon_palms_and_turf");
    const mbGlow = grp.addPrimitive(matGlow, "camellon_double_arm_lamps");

    mbConc.addBox(0, 0.02, 0, 132.0, 0.04, 48.0, colDark, { groundY: 0.0 });
    // Monumental landscaped central camellón + pedestrian refuge islands at ends
    mbConc.addBox(0, 0.11, 0, 118.0, 0.22, 4.4, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.20, 0, 116.4, 0.12, 3.6, colJade, { groundY: 0.10 });
    for (const ex of [-62.0, 62.0]) {
      mbConc.addBox(ex, 0.09, 0, 5.4, 0.18, 4.2, colIvory, { groundY: 0.0 });
      mbGlow.addBox(ex, 0.185, 0, 1.8, 0.02, 3.4, colAmber, { groundY: 0.18, aoStrength: 0.08 });
    }
    // 14 Lush sculpted camellón trees + 12 double-arm Av. Vallarta median streetlamps!
    for (let i = 0; i < 14; i++) {
      const tx = -54.0 + i * 8.3;
      mbBot.addTreeCluster(tx, 0.24, 0, 2, 1.4, 9.6 + (i % 3) * 0.9, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 3600 + i * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
      if (i < 13) {
        const lx = tx + 4.15;
        mbConc.addCylinder(lx, 0.22, 0, 0.13, 0.09, 7.2, 14, colDark, { groundY: 0.22 });
        for (const sz of [-1, 1]) {
          mbConc.addTube([[lx, 7.2, 0], [lx, 7.55, sz * 1.85]], 0.05, 10, colDark, { groundY: 7.0 });
          mbGlow.addBox(lx, 7.48, sz * 1.95, 0.34, 0.12, 0.65, colAmber, { groundY: 7.0, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Arterial_Camellon_Median_Refuge", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_BothSides
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_BothSides");
    const mb = grp.addPrimitive(matConcrete, "vallarta_both_banquetas_016m");
    for (const sz of [-1, 1]) {
      mb.addBox(0, 0.08, sz * 17.6, 130.6, 0.16, 12.4, colIvory, { groundY: 0.0 });
      mb.addBox(0, 0.082, sz * 11.42, 131.0, 0.165, 0.28, colWhite, { groundY: 0.0 });
      for (let x = -62; x <= 62; x += 4.0) mb.addBox(x, 0.164, sz * 13.4, 0.04, 0.01, 3.8, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_BothSides", mesh: grp.index }));
  }

  // 3. Wheelchair_Ramps_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConcrete, "ramps_and_aprons_c36");
    const mbTact = grp.addPrimitive(matGlow, "tactile_mats_c36");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 63.5, cz = sz * 12.2;
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.2, 0.168, cz, 1.65, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
    }
    for (const sz of [-1, 1]) {
      for (const dx of [-42, 0, 42]) {
        mbConc.addFlatQuad([dx - 3.2, 0.04, sz * 11.2], [dx + 3.2, 0.04, sz * 11.2], [dx + 3.2, 0.168, sz * 14.4], [dx - 3.2, 0.168, sz * 14.4], colWhite, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_Sidewalk_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_Sidewalk_TreePits");
    const mbStone = grp.addPrimitive(matConcrete, "sidewalk_tree_pits_c36");
    const mbBot = grp.addPrimitive(matBot, "sidewalk_trees_c36");
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const tx = -58.0 + i * 12.8, tz = sz * 12.8;
        mbStone.addRing(tx, 0.16, tz, 0.75, 1.0, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.2 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
          seed: 3650 + i * 17 + (sz > 0 ? 100 : 0),
          canopyLatSegs: 11,
          canopyLonSegs: 13,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Sidewalk_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Arterial_Buildings
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Arterial_Buildings");
    const mbSt = grp.addPrimitive(matStucco, "arterial_corner_buildings");
    const mbGlass = grp.addPrimitive(matGlass, "arterial_curtain_glass");
    const mbSteel = grp.addPrimitive(matSteel, "arterial_mullions_balconies");
    const mbGlow = grp.addPrimitive(matGlow, "arterial_warm_fascias");

    const colsX = [-48, -16, 16, 48];
    for (let i = 0; i < colsX.length; i++) {
      const cx = colsX[i];
      for (const sz of [-1, 1]) {
        const cz = sz * 19.4, w = 28.0, d = 8.4;
        const h = (i + (sz > 0 ? 1 : 0)) % 2 === 0 ? 16.2 : 11.4;
        const col = i % 3 === 0 ? colIvory : i % 3 === 1 ? colSand : colTerra;
        roofs.push({ cx, cz, w, d, y: 0.16 + h, whiteRoof: col !== colTerra });
        mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
        mbSt.addCorniceProfile(cx, 0.16 + h - 0.35, cz, 0, 0.65, null, colWhite, { wrapRect: [w + 0.4, d + 0.4], height: 0.70, groundY: h });
        const fz = cz - sz * (d * 0.5);
        mbGlass.addBox(cx, 0.16 + h * 0.48, fz - sz * 0.08, w - 2.4, h - 2.0, 0.14, colDark, { groundY: 0.16 });
        for (let m = -4; m <= 4; m++) mbSteel.addBox(cx + m * 3.1, 0.16 + h * 0.48, fz - sz * 0.15, 0.18, h - 1.8, 0.28, colDark, { groundY: 0.16 });
        mbGlow.addBox(cx, 4.6, fz - sz * 0.22, w * 0.68, 0.42, 0.14, colOrange, { groundY: 4.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Arterial_Buildings", mesh: grp.index }));
  }

  // 6. Waterproof_Azoteas_Parapets
  {
    const grp = scene.createMeshGroup("Waterproof_Azoteas_Parapets");
    const mbAz = grp.addPrimitive(matAzotea, "waterproof_azoteas_c36");
    const mbWall = grp.addPrimitive(matStucco, "azotea_parapets_c36");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colIvory, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Waterproof_Azoteas_Parapets", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_Skylights_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Skylights_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "c36_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "c36_rooftop_skylights");
    for (const r of roofs) {
      for (let i = 0; i < 8; i++) {
        const px = r.cx - r.w * 0.38 + (r.w * 0.76 * i) / 7;
        mbSteel.addFlatQuad([px - 0.80, r.y + 0.32, r.cz + 1.2], [px + 0.80, r.y + 0.32, r.cz + 1.2], [px + 0.80, r.y + 0.92, r.cz - 0.8], [px - 0.80, r.y + 0.92, r.cz - 0.8], colDark, { groundY: r.y });
        mbSteel.addCylinder(px, r.y + 0.04, r.cz - 0.7, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx - 4.5, r.y + 0.28, r.cz + 2.2, [[1.2, 0.0], [0.8, 0.45], [0.0, 0.72]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx + 5.5, r.y + 0.52, r.cz + 1.8, 2.8, 0.95, 1.8, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx + 5.5, r.y + 1.02, r.cz + 1.8, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_Skylights_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "Vallarta_Patria_Corridor_Root", children: childNodes, isRoot: true, extras: { shardId: "C36", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C36", title: "Av. Vallarta Tramo Miguel Angel a Av. Patria Camellon Central", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C36_av_vallarta_miguel_angel_patria_camellon.glb", builderScript: "build_C36.mjs",
    lat: 20.67818, lon: -103.42265, catedralOffsetM: [-7813.0, 0.0, -161.6], yawDeg: 92.0,
    dimensionsM: { widthX: 132.0, heightY: 18.5, depthZ: 48.0 }, uiAccentHex: "#FF6B00",
    parts: ["Vallarta_Patria_Corridor_Root", "Arterial_Camellon_Median_Refuge", "Raised_Banquetas_016m_BothSides", "Wheelchair_Ramps_Driveway_Aprons", "OffAsphalt_Sidewalk_TreePits", "MultiVolume_Arterial_Buildings", "Waterproof_Azoteas_Parapets", "Rooftop_Solar_Skylights_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C36_av_vallarta_miguel_angel_patria_camellon.glb:", JSON.stringify(stats));
}

buildVallartaPatriaCamellon();
