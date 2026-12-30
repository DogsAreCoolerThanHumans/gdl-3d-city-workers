#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: B0201 — Bloque Real Vallarta Calle Velázquez #201
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Real OSM 2-story Residencial Tapatia Modernista (27.8 x 7.6 x 21.0 m, azimuth 13.2 deg).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "B0201_real_vallarta_calle_velazquez_201.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildB0201() {
  const W = 27.8, H = 7.6, D = 21.0;
  const scene = new GltfSceneBuilder("B0201_Real_Vallarta_Calle_Velazquez_201");

  const matConc = scene.addMaterial("Banqueta_Concreto_B0201", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Piedra_B0201", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matWood = scene.addMaterial("Parota_Celosia_B0201", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.64 });
  const matIron = scene.addMaterial("Herreria_Canceles_B0201", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Ventanas_B0201", { baseColorFactor: [0.22, 0.21, 0.20, 1], metallicFactor: 0.32, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arbolado_RealVallarta_B0201", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Ambar_B0201", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colMain = hexToLinear("#A69D91");
  const colCream = hexToLinear("#E8DDD0");
  const colParota = hexToLinear("#C88A5A");
  const colCantera = hexToLinear("#D9C3A8");
  const colDark = hexToLinear("#5B4A3F");
  const colCharcoal = hexToLinear("#2C2926");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colTerra = hexToLinear("#A85B3C");
  const colJacaranda = hexToLinear("#8B5E99");

  const childNodes = [];
  const frontZ = D * 0.5 - 2.2; // +8.3m
  const backZ = -D * 0.5;       // -10.5m
  const bodyD = frontZ - backZ; // 18.8m
  const bodyCenterZ = (frontZ + backZ) * 0.5;

  // 1. banqueta_016m_curb
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const mbConc = grp.addPrimitive(matConc, "b0201_banqueta_016m");
    const mbBot = grp.addPrimitive(matBot, "b0201_street_trees");
    const mbIron = grp.addPrimitive(matIron, "b0201_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "b0201_tactile_glow");

    mbConc.addBox(0, 0.08, 0, W, 0.16, D, colCream, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, D * 0.5 - 0.12, W + 0.04, 0.17, 0.24, colCantera, { groundY: 0.0 });
    mbConc.addFlatQuad([5.5, 0.03, D * 0.5], [11.2, 0.03, D * 0.5], [11.2, 0.168, frontZ + 0.5], [5.5, 0.168, frontZ + 0.5], colCantera, { groundY: 0.0 });
    mbGlow.addBox(-8.5, 0.168, D * 0.5 - 0.52, 2.2, 0.018, 0.48, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    for (const [tx, col, sd] of [[-11.8, colJacaranda, 2011], [12.0, colJade, 2012]]) {
      mbConc.addRing(tx, 0.16, D * 0.5 - 1.12, 0.50, 0.66, 0.12, 16, colCantera, { groundY: 0.16 });
      mbBot.addTreeCluster(tx, 0.16, D * 0.5 - 1.12, 2, 0.65, 6.0, colDark, col, { seed: sd, canopyLatSegs: 13, canopyLonSegs: 16 });
    }
    for (let x = -12.6; x <= 12.6; x += 4.2) {
      mbIron.addLathe(x, 0.16, D * 0.5 - 0.32, [[0.075, 0.0], [0.065, 0.72], [0.0, 0.78]], 12, colCharcoal, { groundY: 0.16 });
      mbGlow.addRing(x, 0.62, D * 0.5 - 0.32, 0.062, 0.070, 0.06, 12, colAmber, { groundY: 0.6, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // 2. primary_building_mass (Asymmetric warm limestone #A69D91 Modernista courtyard residence on Calle Velázquez)
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const mbSt = grp.addPrimitive(matStucco, "b0201_limestone_volumes");
    const mbWood = grp.addPrimitive(matWood, "b0201_parota_soffits");

    mbSt.addBox(0, 2.01, bodyCenterZ - 1.2, W - 0.30, 3.70, bodyD - 2.4, colMain, { groundY: 0.16 });
    mbSt.addBox(-8.6, 2.01, frontZ - 1.2, 10.2, 3.70, 2.4, colCantera, { groundY: 0.16 });
    mbSt.addBox(7.2, 2.01, frontZ - 1.2, 13.0, 3.70, 2.4, colMain, { groundY: 0.16 });
    mbSt.addBox(0, 5.54, bodyCenterZ + 0.25, W - 0.20, 3.36, bodyD + 0.50, colCream, { groundY: 3.86 });
    // Sculpted vertical limestone sun-fins dividing the upper facade
    for (const fx of [-13.4, -5.2, 2.8, 13.4]) mbSt.addBox(fx, 5.54, frontZ + 0.65, 0.42, 3.36, 0.55, colMain, { groundY: 3.86 });
    mbWood.addBox(0, 3.72, frontZ - 0.25, W - 0.6, 0.08, 2.3, colParota, { groundY: 3.68 });
    childNodes.push(scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // 3. street_facade_windows
  {
    const grp = scene.createMeshGroup("street_facade_windows");
    const mbGlass = grp.addPrimitive(matGlass, "b0201_glazing");
    const mbIron = grp.addPrimitive(matIron, "b0201_herreria");
    const mbWood = grp.addPrimitive(matWood, "b0201_garage_and_screens");
    const mbGlow = grp.addPrimitive(matGlow, "b0201_cove_lights");

    for (const [wx, ww] of [[-9.3, 6.2], [-1.2, 6.2], [8.1, 8.6]]) {
      mbGlass.addBox(wx, 5.48, frontZ + 0.54, ww, 2.35, 0.10, colCharcoal, { groundY: 4.1 });
      mbIron.addBox(wx, 6.68, frontZ + 0.60, ww + 0.14, 0.10, 0.16, colCharcoal, { groundY: 6.5 });
      mbIron.addBox(wx, 4.26, frontZ + 0.60, ww + 0.14, 0.10, 0.16, colCharcoal, { groundY: 4.1 });
      mbIron.addBox(wx, 5.48, frontZ + 0.60, 0.09, 2.46, 0.16, colCharcoal, { groundY: 4.1 });
    }
    mbIron.addTube([[-13.2, 4.98, frontZ + 0.90], [13.2, 4.98, frontZ + 0.90]], 0.032, 10, colCharcoal, { groundY: 4.8 });
    for (let x = -12.8; x <= 12.8; x += 0.44) mbIron.addCylinder(x, 3.98, frontZ + 0.90, 0.012, 0.012, 1.0, 6, colCharcoal, { groundY: 3.98 });
    // Right garage portal (+8.4 X) + left living room windows (-8.6 X)
    mbIron.addBox(8.4, 1.66, frontZ + 0.04, 5.6, 2.85, 0.10, colCharcoal, { groundY: 0.22 });
    for (let sl = 0; sl < 9; sl++) mbWood.addBox(8.4, 0.42 + sl * 0.30, frontZ + 0.10, 5.44, 0.22, 0.05, colParota, { groundY: 0.3 });
    for (const gx of [-10.8, -6.4]) mbGlass.addBox(gx, 1.88, frontZ + 0.04, 3.2, 2.45, 0.10, colCharcoal, { groundY: 0.6 });
    mbGlow.addBox(0, 3.84, frontZ + 0.78, W - 1.0, 0.07, 0.10, colAmber, { groundY: 3.7, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "street_facade_windows", mesh: grp.index }));
  }

  // 4. entrance_main (Open walkable recessed entrance portico 4.2 x 3.5 m at X = -1.4!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSt = grp.addPrimitive(matStucco, "b0201_entrance_vestibule");
    const mbIron = grp.addPrimitive(matIron, "b0201_entrance_frame");
    const mbWood = grp.addPrimitive(matWood, "b0201_pivot_door");
    const mbGlow = grp.addPrimitive(matGlow, "b0201_porch_sconces");

    const ex = -1.4, ew = 4.20, eh = 3.50;
    mbSt.addBox(ex, 0.20, frontZ - 1.15, ew, 0.08, 2.4, colCantera, { groundY: 0.16 });
    mbIron.addBox(ex, 0.16 + eh, frontZ, ew + 0.30, 0.20, 0.38, colCharcoal, { groundY: eh });
    mbIron.addBox(ex - ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.18, eh, 0.38, colCharcoal, { groundY: 0.16 });
    mbIron.addBox(ex + ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.18, eh, 0.38, colCharcoal, { groundY: 0.16 });
    mbWood.addBox(ex, 1.82, frontZ - 2.28, 2.10, 3.20, 0.14, colParota, { groundY: 0.22 });
    for (const sx of [-0.14, 0.14]) mbIron.addCylinder(ex + sx, 1.05, frontZ - 2.16, 0.022, 0.022, 1.50, 10, colCharcoal, { groundY: 1.0 });
    for (const sx of [-1, 1]) mbGlow.addBox(ex + sx * (ew * 0.5 - 0.26), 2.45, frontZ + 0.22, 0.18, 0.48, 0.14, colAmber, { groundY: 2.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 5. azotea_roof_parapet
  {
    const grp = scene.createMeshGroup("azotea_roof_parapet");
    const mbSt = grp.addPrimitive(matStucco, "b0201_parapet_azotea");
    const mbIron = grp.addPrimitive(matIron, "b0201_tinaco_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "b0201_skylight");

    const roofY = 7.22;
    mbSt.addBox(0, roofY + 0.04, bodyCenterZ + 0.25, W - 0.6, 0.08, bodyD, colTerra, { groundY: roofY });
    for (const sz of [backZ + 0.18, frontZ + 0.42]) mbSt.addBox(0, roofY + 0.48, sz, W - 0.20, 0.96, 0.30, colCream, { groundY: roofY });
    for (const sx of [-W * 0.5 + 0.24, W * 0.5 - 0.24]) mbSt.addBox(sx, roofY + 0.48, bodyCenterZ + 0.25, 0.30, 0.96, bodyD + 0.50, colCream, { groundY: roofY });
    for (const tx of [-9.0, -6.8]) {
      mbIron.addBox(tx, roofY + 0.32, backZ + 2.8, 1.3, 0.64, 1.3, colDark, { groundY: roofY });
      mbIron.addCylinder(tx, roofY + 0.64, backZ + 2.8, 0.60, 0.55, 1.28, 20, colCharcoal, { groundY: roofY + 0.64 });
    }
    mbIron.addTube([[4.2, roofY + 1.18, backZ + 2.6], [8.2, roofY + 1.18, backZ + 2.6]], 0.20, 18, colCream, { groundY: roofY + 1.0 });
    for (let t = 0; t < 16; t++) mbIron.addTube([[4.4 + t * 0.24, roofY + 1.08, backZ + 2.7], [4.4 + t * 0.24, roofY + 0.18, backZ + 4.2]], 0.022, 8, colCharcoal, { groundY: roofY });
    mbGlass.addLathe(0, roofY + 0.24, -1.0, [[2.4, 0.0], [1.6, 0.58], [0.0, 0.96]], 4, colCream, { phase: Math.PI / 4, groundY: roofY });
    for (const hx of [-5.5, 5.5]) {
      mbIron.addBox(hx, roofY + 0.48, 3.8, 1.7, 0.80, 0.68, colCream, { groundY: roofY });
      mbIron.addRing(hx, roofY + 0.48, 4.16, 0.18, 0.28, 0.04, 16, colCharcoal, { groundY: roofY + 0.3 });
    }
    childNodes.push(scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index }));
  }

  scene.addNode({ name: "B0201_Root", children: childNodes, isRoot: true, extras: { shardId: "B0201", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "B0201", title: "Bloque Real Vallarta Calle Velázquez #201", category: "block", wave: 10, version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "B0201_real_vallarta_calle_velazquez_201.glb", builderScript: "build_B0201.mjs",
    lat: 20.672394, lon: -103.427109, catedralOffsetM: [-8276.5, 0, 479], yawDeg: 13.2, streetFrontAzimuthDeg: 13.2,
    dimensionsM: { widthX: W, heightY: H, depthZ: D }, uiAccentHex: "#D8914E",
    parts: ["B0201_Root", "banqueta_016m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built B0201_real_vallarta_calle_velazquez_201.glb:", JSON.stringify(stats));
}

buildB0201();
