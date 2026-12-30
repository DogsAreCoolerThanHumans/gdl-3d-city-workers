#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: B0496 — Bloque Real Vallarta Calle a las Montañas #496
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Real OSM 2-story Residencial Tapatia Modernista long multi-unit terrace (65.1 x 7.6 x 21.1 m, azimuth 9.6 deg).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "B0496_real_vallarta_calle_a_las_montanas_496.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildB0496() {
  const W = 65.1, H = 7.6, D = 21.1;
  const scene = new GltfSceneBuilder("B0496_Real_Vallarta_Calle_a_las_Montanas_496");

  const matConc = scene.addMaterial("Banqueta_Concreto_B0496", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_PiedraGris_B0496", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matWood = scene.addMaterial("Parota_Celosia_B0496", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.64 });
  const matIron = scene.addMaterial("Herreria_Canceles_B0496", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Ventanas_B0496", { baseColorFactor: [0.22, 0.21, 0.20, 1], metallicFactor: 0.32, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arbolado_RealVallarta_B0496", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Ambar_B0496", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colMain = hexToLinear("#707071");
  const colCream = hexToLinear("#E8DDD0");
  const colParota = hexToLinear("#C88A5A");
  const colCantera = hexToLinear("#D9C3A8");
  const colDark = hexToLinear("#5B4A3F");
  const colCharcoal = hexToLinear("#2C2926");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colTerra = hexToLinear("#A85B3C");
  const colPrimavera = hexToLinear("#E2B034");
  const colJacaranda = hexToLinear("#8B5E99");

  const childNodes = [];
  const frontZ = D * 0.5 - 2.3; // +8.25m
  const backZ = -D * 0.5;       // -10.55m
  const bodyD = frontZ - backZ; // 18.8m
  const bodyCenterZ = (frontZ + backZ) * 0.5;

  // 1. banqueta_016m_curb (Full 65.1m continuous Real Vallarta banqueta with 3 blooming trees, dual driveways & bollards)
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const mbConc = grp.addPrimitive(matConc, "b0496_banqueta_016m");
    const mbBot = grp.addPrimitive(matBot, "b0496_street_trees");
    const mbIron = grp.addPrimitive(matIron, "b0496_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "b0496_tactile_glow");

    mbConc.addBox(0, 0.08, 0, W, 0.16, D, colCream, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, D * 0.5 - 0.12, W + 0.04, 0.17, 0.24, colCantera, { groundY: 0.0 });
    for (const dx of [-21.0, 21.0]) {
      mbConc.addFlatQuad([dx - 3.2, 0.03, D * 0.5], [dx + 3.2, 0.03, D * 0.5], [dx + 3.2, 0.168, frontZ + 0.5], [dx - 3.2, 0.168, frontZ + 0.5], colCantera, { groundY: 0.0 });
    }
    for (const tx of [-28.5, 28.5]) mbGlow.addBox(tx, 0.168, D * 0.5 - 0.52, 2.0, 0.018, 0.48, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    for (const [tx, col, sd] of [[-29.0, colPrimavera, 4961], [-9.5, colJade, 4962], [29.0, colJacaranda, 4963]]) {
      mbConc.addRing(tx, 0.16, D * 0.5 - 1.15, 0.52, 0.68, 0.12, 14, colCantera, { groundY: 0.16 });
      mbBot.addTreeCluster(tx, 0.16, D * 0.5 - 1.15, 2, 0.65, 6.2, colDark, col, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 14 });
    }
    for (let x = -30.0; x <= 30.0; x += 6.0) {
      mbIron.addLathe(x, 0.16, D * 0.5 - 0.32, [[0.075, 0.0], [0.065, 0.72], [0.0, 0.78]], 10, colCharcoal, { groundY: 0.16 });
      mbGlow.addRing(x, 0.62, D * 0.5 - 0.32, 0.062, 0.070, 0.06, 10, colAmber, { groundY: 0.6, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // 2. primary_building_mass (Long 65m 4-module Modernista Real Vallarta residential terrace with alternating articulated bays!)
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const mbSt = grp.addPrimitive(matStucco, "b0496_terrace_volumes");
    const mbWood = grp.addPrimitive(matWood, "b0496_parota_soffits");

    mbSt.addBox(0, 2.01, bodyCenterZ - 1.2, W - 0.40, 3.70, bodyD - 2.4, colCream, { groundY: 0.16 });
    mbSt.addBox(-17.8, 2.01, frontZ - 1.2, 29.0, 3.70, 2.4, colMain, { groundY: 0.16 });
    mbSt.addBox(17.8, 2.01, frontZ - 1.2, 29.0, 3.70, 2.4, colMain, { groundY: 0.16 });
    // Second floor rhythmic stepped cantilevered blocks
    mbSt.addBox(0, 5.54, bodyCenterZ + 0.25, W - 0.30, 3.36, bodyD + 0.50, colMain, { groundY: 3.86 });
    for (const bx of [-22.5, -7.5, 7.5, 22.5]) {
      mbSt.addBox(bx, 5.54, frontZ + 0.55, 11.2, 3.16, 0.68, Math.abs(bx) < 10 ? colCream : colCantera, { groundY: 3.96 });
    }
    mbWood.addBox(0, 3.72, frontZ - 0.25, W - 0.8, 0.08, 2.4, colParota, { groundY: 3.68 });
    childNodes.push(scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // 3. street_facade_windows
  {
    const grp = scene.createMeshGroup("street_facade_windows");
    const mbGlass = grp.addPrimitive(matGlass, "b0496_glazing");
    const mbIron = grp.addPrimitive(matIron, "b0496_herreria");
    const mbWood = grp.addPrimitive(matWood, "b0496_dual_garages");
    const mbGlow = grp.addPrimitive(matGlow, "b0496_cove_lights");

    for (const wx of [-26.0, -18.0, -10.0, -3.5, 3.5, 10.0, 18.0, 26.0]) {
      mbGlass.addBox(wx, 5.48, frontZ + 0.62, 4.6, 2.35, 0.10, colCharcoal, { groundY: 4.1 });
      mbIron.addBox(wx, 6.68, frontZ + 0.68, 4.74, 0.10, 0.16, colCharcoal, { groundY: 6.5 });
      mbIron.addBox(wx, 4.26, frontZ + 0.68, 4.74, 0.10, 0.16, colCharcoal, { groundY: 4.1 });
      mbIron.addBox(wx, 5.48, frontZ + 0.68, 0.09, 2.46, 0.16, colCharcoal, { groundY: 4.1 });
    }
    mbIron.addTube([[-31.8, 4.98, frontZ + 0.96], [31.8, 4.98, frontZ + 0.96]], 0.034, 10, colCharcoal, { groundY: 4.8 });
    for (let x = -31.2; x <= 31.2; x += 0.96) mbIron.addCylinder(x, 3.98, frontZ + 0.96, 0.014, 0.014, 1.0, 5, colCharcoal, { groundY: 3.98 });
    // Dual wide parota slatted garage gates at -21.0 & +21.0 X + flanking ground-floor storefront/living windows
    for (const gx of [-21.0, 21.0]) {
      mbIron.addBox(gx, 1.66, frontZ + 0.04, 6.0, 2.85, 0.10, colCharcoal, { groundY: 0.22 });
      for (let sl = 0; sl < 8; sl++) mbWood.addBox(gx, 0.44 + sl * 0.33, frontZ + 0.10, 5.84, 0.22, 0.05, colParota, { groundY: 0.3 });
    }
    for (const wx of [-11.5, 11.5, -28.0, 28.0]) mbGlass.addBox(wx, 1.88, frontZ + 0.04, 4.4, 2.45, 0.10, colCharcoal, { groundY: 0.6 });
    mbGlow.addBox(0, 3.84, frontZ + 0.84, W - 1.6, 0.07, 0.10, colAmber, { groundY: 3.7, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "street_facade_windows", mesh: grp.index }));
  }

  // 4. entrance_main (Grand 5.6 x 3.5m open walkable central lobby portico at X = 0!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSt = grp.addPrimitive(matStucco, "b0496_entrance_vestibule");
    const mbIron = grp.addPrimitive(matIron, "b0496_entrance_frame");
    const mbWood = grp.addPrimitive(matWood, "b0496_lobby_doors");
    const mbGlow = grp.addPrimitive(matGlow, "b0496_porch_sconces");

    const ew = 5.60, eh = 3.50;
    mbSt.addBox(0, 0.20, frontZ - 1.15, ew, 0.08, 2.4, colCantera, { groundY: 0.16 });
    mbIron.addBox(0, 0.16 + eh, frontZ, ew + 0.36, 0.20, 0.40, colCharcoal, { groundY: eh });
    mbIron.addBox(-ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.20, eh, 0.40, colCharcoal, { groundY: 0.16 });
    mbIron.addBox(ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.20, eh, 0.40, colCharcoal, { groundY: 0.16 });
    mbWood.addBox(0, 1.82, frontZ - 2.28, 2.60, 3.20, 0.14, colParota, { groundY: 0.22 });
    for (const sx of [-0.16, 0.16]) mbIron.addCylinder(sx, 1.05, frontZ - 2.16, 0.022, 0.022, 1.50, 10, colCharcoal, { groundY: 1.0 });
    for (const sx of [-1, 1]) mbGlow.addBox(sx * (ew * 0.5 - 0.30), 2.45, frontZ + 0.24, 0.20, 0.50, 0.14, colAmber, { groundY: 2.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 5. azotea_roof_parapet
  {
    const grp = scene.createMeshGroup("azotea_roof_parapet");
    const mbSt = grp.addPrimitive(matStucco, "b0496_parapet_azotea");
    const mbIron = grp.addPrimitive(matIron, "b0496_tinacos_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "b0496_skylights");

    const roofY = 7.22;
    mbSt.addBox(0, roofY + 0.04, bodyCenterZ + 0.25, W - 0.6, 0.08, bodyD, colTerra, { groundY: roofY });
    for (const sz of [backZ + 0.18, frontZ + 0.42]) mbSt.addBox(0, roofY + 0.48, sz, W - 0.30, 0.96, 0.30, colCream, { groundY: roofY });
    for (const sx of [-W * 0.5 + 0.28, W * 0.5 - 0.28]) mbSt.addBox(sx, roofY + 0.48, bodyCenterZ + 0.25, 0.30, 0.96, bodyD + 0.50, colCream, { groundY: roofY });
    for (const tx of [-24.0, -8.0, 8.0, 24.0]) {
      mbIron.addBox(tx, roofY + 0.32, backZ + 2.8, 1.3, 0.64, 1.3, colDark, { groundY: roofY });
      mbIron.addCylinder(tx, roofY + 0.64, backZ + 2.8, 0.60, 0.55, 1.28, 16, colCharcoal, { groundY: roofY + 0.64 });
    }
    for (const sx of [-16.0, 16.0]) {
      mbIron.addTube([[sx - 2.2, roofY + 1.18, backZ + 2.6], [sx + 2.2, roofY + 1.18, backZ + 2.6]], 0.20, 14, colCream, { groundY: roofY + 1.0 });
      for (let t = 0; t < 12; t++) mbIron.addTube([[sx - 2.0 + t * 0.36, roofY + 1.08, backZ + 2.7], [sx - 2.0 + t * 0.36, roofY + 0.18, backZ + 4.2]], 0.022, 6, colCharcoal, { groundY: roofY });
      mbGlass.addLathe(sx, roofY + 0.24, -0.5, [[2.2, 0.0], [1.4, 0.56], [0.0, 0.92]], 4, colCream, { phase: Math.PI / 4, groundY: roofY });
      mbIron.addBox(sx, roofY + 0.48, 3.8, 2.0, 0.82, 0.72, colCream, { groundY: roofY });
      mbIron.addRing(sx, roofY + 0.48, 4.18, 0.18, 0.28, 0.04, 14, colCharcoal, { groundY: roofY + 0.3 });
    }
    childNodes.push(scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index }));
  }

  scene.addNode({ name: "B0496_Root", children: childNodes, isRoot: true, extras: { shardId: "B0496", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "B0496", title: "Bloque Real Vallarta Calle a las Montañas #496", category: "block", wave: 10, version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "B0496_real_vallarta_calle_a_las_montanas_496.glb", builderScript: "build_B0496.mjs",
    lat: 20.673646, lon: -103.421916, catedralOffsetM: [-7736.7, 0, 340.3], yawDeg: 9.6, streetFrontAzimuthDeg: 9.6,
    dimensionsM: { widthX: W, heightY: H, depthZ: D }, uiAccentHex: "#FF6B00",
    parts: ["B0496_Root", "banqueta_016m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built B0496_real_vallarta_calle_a_las_montanas_496.glb:", JSON.stringify(stats));
}

buildB0496();
