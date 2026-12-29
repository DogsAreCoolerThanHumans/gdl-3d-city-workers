#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L63 — Plaza Comercial Esquina Av. Patria y Av. Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L63_plaza_comercial_esquina_patria_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPlazaPatriaVallarta() {
  const scene = new GltfSceneBuilder("L63_Plaza_Comercial_Esquina_Patria_Vallarta");

  const matConc = scene.addMaterial("Banqueta_PatriaVallarta", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Fachada_Plaza_PV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.74 });
  const matTimber = scene.addMaterial("Aleros_Madera_PV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Acero_Solares_PV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Atrio_PV", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Plaza_PV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesina_PV_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.56, 0.12] });

  const colCream = hexToLinear("#EAE0D2");
  const colSand = hexToLinear("#D0B28F");
  const colTerra = hexToLinear("#B8663E");
  const colWhite = hexToLinear("#F4F1EB");
  const colDark = hexToLinear("#3A3734");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 74 x 58 m (-37..+37 X, -29..+29 Z), heightY = 17.5 m

  // 1. Corner_Banquetas_016m_BeveledCurbs
  {
    const grp = scene.createMeshGroup("Corner_Banquetas_016m_BeveledCurbs");
    const mb = grp.addPrimitive(matConc, "pv_banquetas_016m");
    mb.addBox(0, 0.02, 0, 74.0, 0.04, 58.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 72.2, 0.16, 56.2, colCream, { groundY: 0.0 });
    for (const sz of [-28.2, 28.2]) mb.addBox(0, 0.085, sz, 72.6, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-36.2, 36.2]) mb.addBox(sx, 0.085, 0, 0.28, 0.17, 56.6, colWhite, { groundY: 0.0 });
    // Recessed parking bay court on South-West corner
    mb.addBox(-16.0, 0.05, 16.0, 32.0, 0.06, 18.0, colDark, { groundY: 0.0 });
    for (let x = -28; x <= -4; x += 3.2) mb.addBox(x, 0.085, 16.0, 0.14, 0.015, 5.2, colWhite, { groundY: 0.08 });
    childNodes.push(scene.addNode({ name: "Corner_Banquetas_016m_BeveledCurbs", mesh: grp.index }));
  }

  // 2. Wheelchair_Ramps_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "pv_ramps_aprons");
    const mbTact = grp.addPrimitive(matGlow, "pv_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 35.0, cz = sz * 27.0, yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colAmber, { yaw, groundY: 0.16, aoStrength: 0.08 });
      }
    }
    mbConc.addFlatQuad([-20, 0.04, 28.9], [-12, 0.04, 28.9], [-12, 0.165, 25.0], [-20, 0.165, 25.0], colWhite, { groundY: 0.0 });
    mbConc.addFlatQuad([-36.9, 0.04, 12], [-36.9, 0.04, 20], [-33.0, 0.165, 20], [-33.0, 0.165, 12], colWhite, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Driveway_Aprons", mesh: grp.index }));
  }

  // 3. OffAsphalt_Ornamental_TreePits (18 Lush off-asphalt Zapopan trees!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_Ornamental_TreePits");
    const mbStone = grp.addPrimitive(matConc, "pv_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "pv_ornamental_trees");
    const pits = [
      [-32, -25], [-18, -25], [-4, -25], [10, -25], [24, -25], [32, -25],
      [33, -12], [33, 2], [33, 16], [24, 25], [10, 25], [-4, 25],
      [-33, -12], [-33, 2], [-30, 25], [-10, 25], [4, 16], [18, 16],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.80, 1.08, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.2, 8.6 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 6300 + i * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Ornamental_TreePits", mesh: grp.index }));
  }

  // 4. Chamfered_Glazed_Corner_Atrium (Landmark NW Av. Patria & Vallarta glazed corner drum!)
  {
    const grp = scene.createMeshGroup("Chamfered_Glazed_Corner_Atrium");
    const mbGlass = grp.addPrimitive(matGlass, "corner_atrium_curtainwall");
    const mbSteel = grp.addPrimitive(matSteel, "corner_atrium_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "corner_atrium_marquee");

    // Bold chamfered 3-level glazed corner atrium at NW intersection (X = -16, Z = -10, H = 16.5 m)
    mbGlass.addBox(-16.0, 8.4, -10.0, 16.0, 16.4, 16.0, colDark, { yaw: Math.PI * 0.25, groundY: 0.16 });
    mbSteel.addBox(-16.0, 16.8, -10.0, 17.6, 0.65, 17.6, colDark, { yaw: Math.PI * 0.25, groundY: 16.0 });
    for (const fy of [5.4, 10.8]) mbSteel.addBox(-16.0, fy, -10.0, 16.6, 0.36, 16.6, colSand, { yaw: Math.PI * 0.25, groundY: fy });
    mbGlow.addBox(-22.2, 15.2, -16.2, 12.0, 1.25, 0.24, colOrange, { yaw: Math.PI * 0.25, groundY: 14.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Chamfered_Glazed_Corner_Atrium", mesh: grp.index }));
  }

  // 5. MultiVolume_Retail_Wings_Eaves (L-shaped 2-to-3-level wings + cantilevered timber/steel eaves!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Retail_Wings_Eaves");
    const mbSt = grp.addPrimitive(matStucco, "pv_retail_wings");
    const mbTim = grp.addPrimitive(matTimber, "pv_cantilevered_timber_eaves");
    const mbGlass = grp.addPrimitive(matGlass, "pv_storefront_glass");
    const mbGlow = grp.addPrimitive(matGlow, "pv_wing_marquees");

    // North Av. Vallarta wing (X = -8..+30, Z = -20..-4, H = 12.2 m) + East Av. Patria wing (X = +12..+30, Z = -4..+22, H = 14.6 m)
    roofs.push({ cx: 11.0, cz: -12.0, w: 38.0, d: 16.0, y: 12.36 });
    roofs.push({ cx: 21.0, cz: 9.0, w: 18.0, d: 26.0, y: 14.76 });
    mbSt.addBox(11.0, 6.26, -12.0, 38.0, 12.2, 16.0, colCream, { groundY: 0.16 });
    mbSt.addBox(21.0, 7.46, 9.0, 18.0, 14.6, 26.0, colSand, { groundY: 0.16 });
    // Cantilevered warm timber-and-steel shade eaves projecting over storefronts
    for (let i = -8; i <= 8; i++) mbTim.addBox(11.0 + i * 2.1, 4.85, -21.2, 0.24, 0.34, 3.2, colTerra, { groundY: 4.5 });
    for (let j = -5; j <= 5; j++) mbTim.addBox(10.8, 4.85, 9.0 + j * 2.2, 3.2, 0.34, 0.24, colTerra, { groundY: 4.5 });
    mbGlass.addBox(11.0, 6.0, -20.1, 34.0, 10.6, 0.16, colDark, { groundY: 0.16 });
    mbGlass.addBox(11.9, 6.8, 9.0, 0.16, 12.6, 22.0, colDark, { groundY: 0.16 });
    mbGlow.addBox(11.0, 11.2, -20.2, 24.0, 0.95, 0.20, colAmber, { groundY: 10.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "MultiVolume_Retail_Wings_Eaves", mesh: grp.index }));
  }

  // 6. White_Waterproof_Azotea_Parapets
  {
    const grp = scene.createMeshGroup("White_Waterproof_Azotea_Parapets");
    const mbAz = grp.addPrimitive(matStucco, "pv_white_azoteas");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colWhite, { groundY: r.y });
      mbAz.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      mbAz.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      mbAz.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
      mbAz.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "White_Waterproof_Azotea_Parapets", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_Skylights_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Skylights_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "pv_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "pv_skylights");
    for (const r of roofs) {
      for (let i = 0; i < 8; i++) {
        const px = r.cx - r.w * 0.38 + (r.w * 0.76 * i) / 7;
        mbSteel.addFlatQuad([px - 0.75, r.y + 0.32, r.cz + 1.2], [px + 0.75, r.y + 0.32, r.cz + 1.2], [px + 0.75, r.y + 0.92, r.cz - 0.8], [px - 0.75, r.y + 0.92, r.cz - 0.8], colDark, { groundY: r.y });
        mbSteel.addCylinder(px, r.y + 0.04, r.cz - 0.7, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, r.cz - 4.2, [[1.8, 0.0], [1.2, 0.58], [0.0, 1.02]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx, r.y + 0.56, r.cz + 4.5, 4.4, 1.02, 2.2, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx - 1.1, r.y + 1.08, r.cz + 4.5, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
      mbSteel.addRing(r.cx + 1.1, r.y + 1.08, r.cz + 4.5, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_Skylights_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "PlazaPatriaVallarta_Root", children: childNodes, isRoot: true, extras: { shardId: "L63", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L63", title: "Plaza Comercial Esquina Av. Patria y Av. Vallarta", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L63_plaza_comercial_esquina_patria_vallarta.glb", builderScript: "build_L63.mjs",
    lat: 20.67745, lon: -103.42025, catedralOffsetM: [-7563.5, 0.0, -80.8], yawDeg: 16.0,
    dimensionsM: { widthX: 74.0, heightY: 17.5, depthZ: 58.0 }, uiAccentHex: "#FF6B00",
    parts: ["PlazaPatriaVallarta_Root", "Corner_Banquetas_016m_BeveledCurbs", "Wheelchair_Ramps_Driveway_Aprons", "OffAsphalt_Ornamental_TreePits", "Chamfered_Glazed_Corner_Atrium", "MultiVolume_Retail_Wings_Eaves", "White_Waterproof_Azotea_Parapets", "Rooftop_Solar_Skylights_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L63_plaza_comercial_esquina_patria_vallarta.glb:", JSON.stringify(stats));
}

buildPlazaPatriaVallarta();
