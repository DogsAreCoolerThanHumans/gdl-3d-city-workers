#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: B0866 — Bloque Real Vallarta Calle George F. Handel #866
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Real OSM 2-story Residencial Tapatia Modernista (11.8 x 7.6 x 14.0 m, azimuth 142.5 deg).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "B0866_real_vallarta_calle_george_f_handel_866.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildB0866() {
  const W = 11.8, H = 7.6, D = 14.0;
  const scene = new GltfSceneBuilder("B0866_Real_Vallarta_Calle_George_F_Handel_866");

  const matConc = scene.addMaterial("Banqueta_Concreto_B0866", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Ocre_B0866", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matWood = scene.addMaterial("Parota_Celosia_B0866", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.64 });
  const matIron = scene.addMaterial("Herreria_Canceles_B0866", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Ventanas_B0866", { baseColorFactor: [0.22, 0.21, 0.20, 1], metallicFactor: 0.32, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arbolado_RealVallarta_B0866", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Ambar_B0866", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colMain = hexToLinear("#8E8062");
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
  const frontZ = D * 0.5 - 2.1; // +4.9m
  const backZ = -D * 0.5;       // -7.0m
  const bodyD = frontZ - backZ; // 11.9m
  const bodyCenterZ = (frontZ + backZ) * 0.5;

  // 1. banqueta_016m_curb
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const mbConc = grp.addPrimitive(matConc, "b0866_banqueta_016m");
    const mbBot = grp.addPrimitive(matBot, "b0866_street_trees");
    const mbIron = grp.addPrimitive(matIron, "b0866_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "b0866_tactile_glow");

    mbConc.addBox(0, 0.08, 0, W, 0.16, D, colCream, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, D * 0.5 - 0.12, W + 0.04, 0.17, 0.24, colCantera, { groundY: 0.0 });
    mbConc.addFlatQuad([1.4, 0.03, D * 0.5], [W * 0.44, 0.03, D * 0.5], [W * 0.44, 0.168, frontZ + 0.5], [1.4, 0.168, frontZ + 0.5], colCantera, { groundY: 0.0 });
    mbGlow.addBox(-W * 0.34, 0.168, D * 0.5 - 0.52, 1.6, 0.018, 0.45, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    mbConc.addRing(-4.4, 0.16, D * 0.5 - 1.05, 0.46, 0.62, 0.12, 16, colCantera, { groundY: 0.16 });
    mbBot.addTreeCluster(-4.4, 0.16, D * 0.5 - 1.05, 2, 0.60, 5.6, colDark, colJacaranda, { seed: 8661, canopyLatSegs: 15, canopyLonSegs: 18 });
    for (const bx of [-5.2, -0.8, 1.8, 5.2]) {
      mbIron.addLathe(bx, 0.16, D * 0.5 - 0.32, [[0.075, 0.0], [0.065, 0.72], [0.0, 0.78]], 12, colCharcoal, { groundY: 0.16 });
      mbGlow.addRing(bx, 0.62, D * 0.5 - 0.32, 0.062, 0.070, 0.06, 12, colAmber, { groundY: 0.6, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // 2. primary_building_mass (Sandstone-olive #8E8062 Modernista residence with timber sun-baffle box)
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const mbSt = grp.addPrimitive(matStucco, "b0866_stucco_volumes");
    const mbWood = grp.addPrimitive(matWood, "b0866_parota_soffits");

    mbSt.addBox(0, 2.01, bodyCenterZ - 1.0, W - 0.20, 3.70, bodyD - 2.0, colMain, { groundY: 0.16 });
    mbSt.addBox(-W * 0.36, 2.01, frontZ - 1.0, W * 0.24, 3.70, 2.0, colCantera, { groundY: 0.16 });
    mbSt.addBox(W * 0.26, 2.01, frontZ - 1.0, W * 0.44, 3.70, 2.0, colMain, { groundY: 0.16 });
    mbSt.addBox(0, 5.54, bodyCenterZ + 0.30, W - 0.10, 3.36, bodyD + 0.60, colCream, { groundY: 3.86 });
    mbSt.addBox(2.4, 5.54, frontZ + 0.52, 6.2, 3.18, 0.62, colMain, { groundY: 3.96 });
    mbWood.addBox(0, 3.72, frontZ - 0.20, W - 0.3, 0.08, 2.2, colParota, { groundY: 3.68 });
    childNodes.push(scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // 3. street_facade_windows
  {
    const grp = scene.createMeshGroup("street_facade_windows");
    const mbGlass = grp.addPrimitive(matGlass, "b0866_glazing");
    const mbIron = grp.addPrimitive(matIron, "b0866_herreria");
    const mbWood = grp.addPrimitive(matWood, "b0866_garage_slats");
    const mbGlow = grp.addPrimitive(matGlow, "b0866_cove_lights");

    for (const [wx, ww] of [[-2.9, 4.4], [2.7, 4.8]]) {
      mbGlass.addBox(wx, 5.48, frontZ + 0.60, ww, 2.35, 0.10, colCharcoal, { groundY: 4.1 });
      mbIron.addBox(wx, 6.68, frontZ + 0.66, ww + 0.14, 0.10, 0.16, colCharcoal, { groundY: 6.5 });
      mbIron.addBox(wx, 4.26, frontZ + 0.66, ww + 0.14, 0.10, 0.16, colCharcoal, { groundY: 4.1 });
      mbIron.addBox(wx, 5.48, frontZ + 0.66, 0.09, 2.46, 0.16, colCharcoal, { groundY: 4.1 });
    }
    mbIron.addTube([[-5.4, 4.98, frontZ + 0.94], [5.4, 4.98, frontZ + 0.94]], 0.032, 10, colCharcoal, { groundY: 4.8 });
    for (let x = -5.2; x <= 5.2; x += 0.28) mbIron.addCylinder(x, 3.98, frontZ + 0.94, 0.012, 0.012, 1.0, 6, colCharcoal, { groundY: 3.98 });
    // Right garage gate (+3.2 X)
    mbIron.addBox(3.2, 1.66, frontZ + 0.04, 4.2, 2.85, 0.10, colCharcoal, { groundY: 0.22 });
    for (let sl = 0; sl < 9; sl++) mbWood.addBox(3.2, 0.42 + sl * 0.30, frontZ + 0.10, 4.06, 0.22, 0.05, colParota, { groundY: 0.3 });
    mbGlow.addBox(0, 3.84, frontZ + 0.80, W - 0.8, 0.07, 0.10, colAmber, { groundY: 3.7, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "street_facade_windows", mesh: grp.index }));
  }

  // 4. entrance_main (Open walkable recessed entrance >= 3.0 x 3.5m at X = -1.25)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSt = grp.addPrimitive(matStucco, "b0866_entrance_vestibule");
    const mbIron = grp.addPrimitive(matIron, "b0866_entrance_frame");
    const mbWood = grp.addPrimitive(matWood, "b0866_door");
    const mbGlow = grp.addPrimitive(matGlow, "b0866_porch_sconce");

    const ex = -1.25, ew = 3.05, eh = 3.50;
    mbSt.addBox(ex, 0.20, frontZ - 0.95, ew, 0.08, 2.0, colCantera, { groundY: 0.16 });
    mbIron.addBox(ex, 0.16 + eh, frontZ, ew + 0.28, 0.18, 0.36, colCharcoal, { groundY: eh });
    mbIron.addBox(ex - ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.16, eh, 0.36, colCharcoal, { groundY: 0.16 });
    mbIron.addBox(ex + ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.16, eh, 0.36, colCharcoal, { groundY: 0.16 });
    mbWood.addBox(ex, 1.82, frontZ - 1.88, 1.55, 3.20, 0.12, colParota, { groundY: 0.22 });
    mbIron.addCylinder(ex + 0.56, 1.05, frontZ - 1.78, 0.022, 0.022, 1.45, 10, colCharcoal, { groundY: 1.0 });
    mbGlow.addBox(ex - ew * 0.5 + 0.24, 2.45, frontZ + 0.20, 0.16, 0.44, 0.12, colAmber, { groundY: 2.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 5. azotea_roof_parapet
  {
    const grp = scene.createMeshGroup("azotea_roof_parapet");
    const mbSt = grp.addPrimitive(matStucco, "b0866_parapet_azotea");
    const mbIron = grp.addPrimitive(matIron, "b0866_tinaco_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "b0866_skylight");

    const roofY = 7.22;
    mbSt.addBox(0, roofY + 0.04, bodyCenterZ + 0.30, W - 0.5, 0.08, bodyD + 0.10, colTerra, { groundY: roofY });
    for (const sz of [backZ + 0.16, frontZ + 0.48]) mbSt.addBox(0, roofY + 0.48, sz, W - 0.10, 0.96, 0.28, colCream, { groundY: roofY });
    for (const sx of [-W * 0.5 + 0.20, W * 0.5 - 0.20]) mbSt.addBox(sx, roofY + 0.48, bodyCenterZ + 0.30, 0.28, 0.96, bodyD + 0.60, colCream, { groundY: roofY });
    mbIron.addBox(-3.4, roofY + 0.32, backZ + 2.5, 1.3, 0.64, 1.3, colDark, { groundY: roofY });
    mbIron.addCylinder(-3.4, roofY + 0.64, backZ + 2.5, 0.60, 0.55, 1.28, 22, colCharcoal, { groundY: roofY + 0.64 });
    mbIron.addTube([[1.2, roofY + 1.18, backZ + 2.4], [3.4, roofY + 1.18, backZ + 2.4]], 0.19, 18, colCream, { groundY: roofY + 1.0 });
    for (let t = 0; t < 12; t++) mbIron.addTube([[1.32 + t * 0.17, roofY + 1.08, backZ + 2.5], [1.32 + t * 0.17, roofY + 0.18, backZ + 3.8]], 0.022, 8, colCharcoal, { groundY: roofY });
    mbGlass.addLathe(0, roofY + 0.22, -0.5, [[1.55, 0.0], [1.0, 0.45], [0.0, 0.76]], 4, colCream, { phase: Math.PI / 4, groundY: roofY });
    for (const hx of [-2.4, 2.4]) {
      mbIron.addBox(hx, roofY + 0.46, 2.2, 1.1, 0.76, 0.55, colCream, { groundY: roofY });
      mbIron.addRing(hx, roofY + 0.46, 2.50, 0.16, 0.26, 0.04, 16, colCharcoal, { groundY: roofY + 0.3 });
    }
    childNodes.push(scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index }));
  }

  scene.addNode({ name: "B0866_Root", children: childNodes, isRoot: true, extras: { shardId: "B0866", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "B0866", title: "Bloque Real Vallarta Calle George F. Handel #866", category: "block", wave: 10, version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "B0866_real_vallarta_calle_george_f_handel_866.glb", builderScript: "build_B0866.mjs",
    lat: 20.67489, lon: -103.420617, catedralOffsetM: [-7601.6, 0, 202.6], yawDeg: 142.5, streetFrontAzimuthDeg: 142.5,
    dimensionsM: { widthX: W, heightY: H, depthZ: D }, uiAccentHex: "#FFB74D",
    parts: ["B0866_Root", "banqueta_016m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built B0866_real_vallarta_calle_george_f_handel_866.glb:", JSON.stringify(stats));
}

buildB0866();
