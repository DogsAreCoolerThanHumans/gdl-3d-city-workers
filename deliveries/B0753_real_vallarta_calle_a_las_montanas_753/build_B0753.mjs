#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: B0753 — Bloque Real Vallarta Calle a las Montañas #753
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Real OSM 2-story Residencial Tapatia Modernista (28.5 x 7.6 x 24.9 m, azimuth 9.5 deg).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "B0753_real_vallarta_calle_a_las_montanas_753.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildB0753() {
  const W = 28.5, H = 7.6, D = 24.9;
  const scene = new GltfSceneBuilder("B0753_Real_Vallarta_Calle_a_las_Montanas_753");

  const matConc = scene.addMaterial("Banqueta_Concreto_B0753", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Terracota_B0753", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matWood = scene.addMaterial("Parota_Celosia_B0753", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.64 });
  const matIron = scene.addMaterial("Herreria_Canceles_B0753", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Ventanas_B0753", { baseColorFactor: [0.22, 0.21, 0.20, 1], metallicFactor: 0.32, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arbolado_RealVallarta_B0753", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Ambar_B0753", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colMain = hexToLinear("#8F5843");
  const colCream = hexToLinear("#E8DDD0");
  const colParota = hexToLinear("#C88A5A");
  const colCantera = hexToLinear("#D9C3A8");
  const colDark = hexToLinear("#5B4A3F");
  const colCharcoal = hexToLinear("#2C2926");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colPrimavera = hexToLinear("#E2B034");

  const childNodes = [];
  const frontZ = D * 0.5 - 2.3; // +10.15m
  const backZ = -D * 0.5;       // -12.45m
  const bodyD = frontZ - backZ; // 22.6m
  const bodyCenterZ = (frontZ + backZ) * 0.5;

  // 1. banqueta_016m_curb
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const mbConc = grp.addPrimitive(matConc, "b0753_banqueta_016m");
    const mbBot = grp.addPrimitive(matBot, "b0753_street_trees");
    const mbIron = grp.addPrimitive(matIron, "b0753_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "b0753_tactile_glow");

    mbConc.addBox(0, 0.08, 0, W, 0.16, D, colCream, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, D * 0.5 - 0.12, W + 0.04, 0.17, 0.24, colCantera, { groundY: 0.0 });
    mbConc.addFlatQuad([-11.5, 0.03, D * 0.5], [-6.0, 0.03, D * 0.5], [-6.0, 0.168, frontZ + 0.5], [-11.5, 0.168, frontZ + 0.5], colCantera, { groundY: 0.0 });
    mbGlow.addBox(8.5, 0.168, D * 0.5 - 0.52, 2.2, 0.018, 0.48, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    for (const [tx, col, sd] of [[-12.2, colPrimavera, 7531], [12.0, colJade, 7532]]) {
      mbConc.addRing(tx, 0.16, D * 0.5 - 1.15, 0.52, 0.68, 0.12, 16, colCantera, { groundY: 0.16 });
      mbBot.addTreeCluster(tx, 0.16, D * 0.5 - 1.15, 2, 0.65, 6.2, colDark, col, { seed: sd, canopyLatSegs: 13, canopyLonSegs: 16 });
    }
    for (let x = -13.2; x <= 13.2; x += 4.4) {
      mbIron.addLathe(x, 0.16, D * 0.5 - 0.32, [[0.075, 0.0], [0.065, 0.72], [0.0, 0.78]], 12, colCharcoal, { groundY: 0.16 });
      mbGlow.addRing(x, 0.62, D * 0.5 - 0.32, 0.062, 0.070, 0.06, 12, colAmber, { groundY: 0.6, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // 2. primary_building_mass (Grand Barragan-inspired terracotta-ochre estate with twin wings & recessed central portico!)
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const mbSt = grp.addPrimitive(matStucco, "b0753_barragan_estate_volumes");
    const mbWood = grp.addPrimitive(matWood, "b0753_parota_soffits");

    mbSt.addBox(0, 2.01, bodyCenterZ - 1.2, W - 0.30, 3.70, bodyD - 2.4, colCream, { groundY: 0.16 });
    mbSt.addBox(-8.4, 2.01, frontZ - 1.2, 11.2, 3.70, 2.4, colMain, { groundY: 0.16 });
    mbSt.addBox(8.4, 2.01, frontZ - 1.2, 11.2, 3.70, 2.4, colMain, { groundY: 0.16 });
    // Second floor stepped twin terracotta volumes + central recessed bridge gallery
    mbSt.addBox(0, 5.54, bodyCenterZ + 0.25, W - 0.20, 3.36, bodyD + 0.50, colMain, { groundY: 3.86 });
    mbSt.addBox(0, 5.54, frontZ + 0.45, 11.0, 3.16, 0.85, colCream, { groundY: 3.96 });
    mbWood.addBox(0, 3.72, frontZ - 0.25, W - 0.6, 0.08, 2.4, colParota, { groundY: 3.68 });
    childNodes.push(scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // 3. street_facade_windows
  {
    const grp = scene.createMeshGroup("street_facade_windows");
    const mbGlass = grp.addPrimitive(matGlass, "b0753_glazing");
    const mbIron = grp.addPrimitive(matIron, "b0753_herreria");
    const mbWood = grp.addPrimitive(matWood, "b0753_garage_slats");
    const mbGlow = grp.addPrimitive(matGlow, "b0753_cove_lights");

    for (const wx of [-10.0, -3.4, 3.4, 10.0]) {
      mbGlass.addBox(wx, 5.48, frontZ + 0.56, 4.6, 2.35, 0.10, colCharcoal, { groundY: 4.1 });
      mbIron.addBox(wx, 6.68, frontZ + 0.62, 4.72, 0.10, 0.16, colCharcoal, { groundY: 6.5 });
      mbIron.addBox(wx, 4.26, frontZ + 0.62, 4.72, 0.10, 0.16, colCharcoal, { groundY: 4.1 });
      for (const mx of [-2.3, 0.0, 2.3]) mbIron.addBox(wx + mx, 5.48, frontZ + 0.62, 0.09, 2.46, 0.16, colCharcoal, { groundY: 4.1 });
    }
    mbIron.addTube([[-13.6, 4.98, frontZ + 0.94], [13.6, 4.98, frontZ + 0.94]], 0.034, 10, colCharcoal, { groundY: 4.8 });
    for (let x = -13.2; x <= 13.2; x += 0.44) mbIron.addCylinder(x, 3.98, frontZ + 0.94, 0.012, 0.012, 1.0, 6, colCharcoal, { groundY: 3.98 });
    // Wide parota garage portal (-8.6 X) + ground-floor picture windows (+8.6 X)
    mbIron.addBox(-8.6, 1.66, frontZ + 0.04, 5.6, 2.85, 0.10, colCharcoal, { groundY: 0.22 });
    for (let sl = 0; sl < 9; sl++) mbWood.addBox(-8.6, 0.42 + sl * 0.30, frontZ + 0.10, 5.44, 0.22, 0.05, colParota, { groundY: 0.3 });
    for (const gx of [6.4, 10.8]) mbGlass.addBox(gx, 1.88, frontZ + 0.04, 3.2, 2.45, 0.10, colCharcoal, { groundY: 0.6 });
    mbGlow.addBox(0, 3.84, frontZ + 0.80, W - 1.2, 0.07, 0.10, colAmber, { groundY: 3.7, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "street_facade_windows", mesh: grp.index }));
  }

  // 4. entrance_main (Grand 4.6m x 3.5m open walkable portico at center X = 0!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSt = grp.addPrimitive(matStucco, "b0753_entrance_vestibule");
    const mbIron = grp.addPrimitive(matIron, "b0753_entrance_frame");
    const mbWood = grp.addPrimitive(matWood, "b0753_double_pivot_door");
    const mbGlow = grp.addPrimitive(matGlow, "b0753_porch_sconces");

    const ew = 4.60, eh = 3.50;
    mbSt.addBox(0, 0.20, frontZ - 1.15, ew, 0.08, 2.4, colCantera, { groundY: 0.16 });
    mbIron.addBox(0, 0.16 + eh, frontZ, ew + 0.32, 0.20, 0.38, colCharcoal, { groundY: eh });
    mbIron.addBox(-ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.18, eh, 0.38, colCharcoal, { groundY: 0.16 });
    mbIron.addBox(ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.18, eh, 0.38, colCharcoal, { groundY: 0.16 });
    mbWood.addBox(0, 1.82, frontZ - 2.28, 2.20, 3.20, 0.14, colParota, { groundY: 0.22 });
    for (const sx of [-0.14, 0.14]) mbIron.addCylinder(sx, 1.05, frontZ - 2.16, 0.022, 0.022, 1.50, 10, colCharcoal, { groundY: 1.0 });
    for (const sx of [-1, 1]) mbGlow.addBox(sx * (ew * 0.5 - 0.28), 2.45, frontZ + 0.22, 0.18, 0.48, 0.14, colAmber, { groundY: 2.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 5. azotea_roof_parapet
  {
    const grp = scene.createMeshGroup("azotea_roof_parapet");
    const mbSt = grp.addPrimitive(matStucco, "b0753_parapet_azotea");
    const mbIron = grp.addPrimitive(matIron, "b0753_tinaco_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "b0753_skylights");

    const roofY = 7.22;
    mbSt.addBox(0, roofY + 0.04, bodyCenterZ + 0.25, W - 0.6, 0.08, bodyD, colMain, { groundY: roofY });
    for (const sz of [backZ + 0.18, frontZ + 0.42]) mbSt.addBox(0, roofY + 0.48, sz, W - 0.20, 0.96, 0.30, colCream, { groundY: roofY });
    for (const sx of [-W * 0.5 + 0.24, W * 0.5 - 0.24]) mbSt.addBox(sx, roofY + 0.48, bodyCenterZ + 0.25, 0.30, 0.96, bodyD + 0.50, colCream, { groundY: roofY });
    // Dual elevated tinacos + solar heaters + central courtyard skylight + HVAC units
    for (const tx of [-9.5, -7.2]) {
      mbIron.addBox(tx, roofY + 0.32, backZ + 3.2, 1.3, 0.64, 1.3, colDark, { groundY: roofY });
      mbIron.addCylinder(tx, roofY + 0.64, backZ + 3.2, 0.60, 0.55, 1.28, 20, colCharcoal, { groundY: roofY + 0.64 });
    }
    mbIron.addTube([[4.5, roofY + 1.18, backZ + 3.0], [8.5, roofY + 1.18, backZ + 3.0]], 0.20, 18, colCream, { groundY: roofY + 1.0 });
    for (let t = 0; t < 16; t++) mbIron.addTube([[4.7 + t * 0.24, roofY + 1.08, backZ + 3.1], [4.7 + t * 0.24, roofY + 0.18, backZ + 4.6]], 0.022, 8, colCharcoal, { groundY: roofY });
    mbGlass.addLathe(0, roofY + 0.24, -1.5, [[2.6, 0.0], [1.7, 0.62], [0.0, 1.02]], 4, colCream, { phase: Math.PI / 4, groundY: roofY });
    for (const hx of [-6.0, 6.0]) {
      mbIron.addBox(hx, roofY + 0.48, 4.5, 1.8, 0.82, 0.72, colCream, { groundY: roofY });
      mbIron.addRing(hx, roofY + 0.48, 4.88, 0.18, 0.28, 0.04, 16, colCharcoal, { groundY: roofY + 0.3 });
    }
    childNodes.push(scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index }));
  }

  scene.addNode({ name: "B0753_Root", children: childNodes, isRoot: true, extras: { shardId: "B0753", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "B0753", title: "Bloque Real Vallarta Calle a las Montañas #753", category: "block", wave: 10, version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "B0753_real_vallarta_calle_a_las_montanas_753.glb", builderScript: "build_B0753.mjs",
    lat: 20.674955, lon: -103.421304, catedralOffsetM: [-7673, 0, 195.4], yawDeg: 9.5, streetFrontAzimuthDeg: 9.5,
    dimensionsM: { widthX: W, heightY: H, depthZ: D }, uiAccentHex: "#D8914E",
    parts: ["B0753_Root", "banqueta_016m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built B0753_real_vallarta_calle_a_las_montanas_753.glb:", JSON.stringify(stats));
}

buildB0753();
