#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: B0427 — Bloque Real Vallarta Calle Boticelli #427
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Real OSM 2-story Residencial Tapatia Modernista (17.0 x 7.6 x 15.4 m, azimuth 102.5 deg).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "B0427_real_vallarta_calle_boticelli_427.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildB0427() {
  const W = 17.0, H = 7.6, D = 15.4;
  const scene = new GltfSceneBuilder("B0427_Real_Vallarta_Calle_Boticelli_427");

  const matConc = scene.addMaterial("Banqueta_Concreto_B0427", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Salvia_B0427", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matWood = scene.addMaterial("Parota_Celosia_B0427", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.64 });
  const matIron = scene.addMaterial("Herreria_Canceles_B0427", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Ventanas_B0427", { baseColorFactor: [0.22, 0.21, 0.20, 1], metallicFactor: 0.32, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arbolado_RealVallarta_B0427", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Ambar_B0427", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colMain = hexToLinear("#A8A692");
  const colCream = hexToLinear("#E8DDD0");
  const colParota = hexToLinear("#C88A5A");
  const colCantera = hexToLinear("#D9C3A8");
  const colDark = hexToLinear("#5B4A3F");
  const colCharcoal = hexToLinear("#2C2926");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colTerra = hexToLinear("#A85B3C");
  const colPrimavera = hexToLinear("#E2B034");

  const childNodes = [];
  const frontZ = D * 0.5 - 2.1; // +5.6m
  const backZ = -D * 0.5;       // -7.7m
  const bodyD = frontZ - backZ; // 13.3m
  const bodyCenterZ = (frontZ + backZ) * 0.5;

  // 1. banqueta_016m_curb
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const mbConc = grp.addPrimitive(matConc, "b0427_banqueta_016m");
    const mbBot = grp.addPrimitive(matBot, "b0427_street_trees");
    const mbIron = grp.addPrimitive(matIron, "b0427_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "b0427_tactile_glow");

    mbConc.addBox(0, 0.08, 0, W, 0.16, D, colCream, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, D * 0.5 - 0.12, W + 0.04, 0.17, 0.24, colCantera, { groundY: 0.0 });
    mbConc.addFlatQuad([-W * 0.44, 0.03, D * 0.5], [-2.2, 0.03, D * 0.5], [-2.2, 0.168, frontZ + 0.5], [-W * 0.44, 0.168, frontZ + 0.5], colCantera, { groundY: 0.0 });
    mbGlow.addBox(W * 0.34, 0.168, D * 0.5 - 0.52, 1.8, 0.018, 0.45, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    for (const [tx, col, sd] of [[-6.8, colJade, 4271], [6.6, colPrimavera, 4272]]) {
      mbConc.addRing(tx, 0.16, D * 0.5 - 1.05, 0.48, 0.64, 0.12, 16, colCantera, { groundY: 0.16 });
      mbBot.addTreeCluster(tx, 0.16, D * 0.5 - 1.05, 2, 0.60, 5.8, colDark, col, { seed: sd, canopyLatSegs: 13, canopyLonSegs: 16 });
    }
    for (const bx of [-7.8, -2.0, 2.6, 7.8]) {
      mbIron.addLathe(bx, 0.16, D * 0.5 - 0.32, [[0.075, 0.0], [0.065, 0.72], [0.0, 0.78]], 12, colCharcoal, { groundY: 0.16 });
      mbGlow.addRing(bx, 0.62, D * 0.5 - 0.32, 0.062, 0.070, 0.06, 12, colAmber, { groundY: 0.6, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // 2. primary_building_mass (Light sage-stone #A8A692 Botticelli residence with overhanging roof eyebrow)
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const mbSt = grp.addPrimitive(matStucco, "b0427_stucco_volumes");
    const mbWood = grp.addPrimitive(matWood, "b0427_parota_soffits");

    mbSt.addBox(0, 2.01, bodyCenterZ - 1.0, W - 0.24, 3.70, bodyD - 2.0, colCream, { groundY: 0.16 });
    mbSt.addBox(-W * 0.29, 2.01, frontZ - 1.0, W * 0.40, 3.70, 2.0, colMain, { groundY: 0.16 });
    mbSt.addBox(W * 0.31, 2.01, frontZ - 1.0, W * 0.36, 3.70, 2.0, colCantera, { groundY: 0.16 });
    mbSt.addBox(0, 5.54, bodyCenterZ + 0.30, W - 0.16, 3.36, bodyD + 0.60, colMain, { groundY: 3.86 });
    mbSt.addBox(0, 7.12, frontZ + 0.55, W + 0.08, 0.28, 1.4, colCream, { groundY: 6.9 });
    mbWood.addBox(0, 3.72, frontZ - 0.20, W - 0.4, 0.08, 2.2, colParota, { groundY: 3.68 });
    childNodes.push(scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // 3. street_facade_windows
  {
    const grp = scene.createMeshGroup("street_facade_windows");
    const mbGlass = grp.addPrimitive(matGlass, "b0427_glazing");
    const mbIron = grp.addPrimitive(matIron, "b0427_herreria");
    const mbWood = grp.addPrimitive(matWood, "b0427_garage_slats");
    const mbGlow = grp.addPrimitive(matGlow, "b0427_cove_lights");

    for (const wx of [-5.2, 0.0, 5.2]) {
      mbGlass.addBox(wx, 5.48, frontZ + 0.56, 4.2, 2.35, 0.10, colCharcoal, { groundY: 4.1 });
      mbIron.addBox(wx, 6.68, frontZ + 0.62, 4.32, 0.10, 0.16, colCharcoal, { groundY: 6.5 });
      mbIron.addBox(wx, 4.26, frontZ + 0.62, 4.32, 0.10, 0.16, colCharcoal, { groundY: 4.1 });
      for (const mx of [-2.1, 0.0, 2.1]) mbIron.addBox(wx + mx, 5.48, frontZ + 0.62, 0.09, 2.46, 0.16, colCharcoal, { groundY: 4.1 });
    }
    mbIron.addTube([[-7.9, 4.98, frontZ + 0.90], [7.9, 4.98, frontZ + 0.90]], 0.032, 10, colCharcoal, { groundY: 4.8 });
    for (let x = -7.6; x <= 7.6; x += 0.36) mbIron.addCylinder(x, 3.98, frontZ + 0.90, 0.012, 0.012, 1.0, 6, colCharcoal, { groundY: 3.98 });
    mbIron.addBox(-4.9, 1.66, frontZ + 0.04, 5.4, 2.85, 0.10, colCharcoal, { groundY: 0.22 });
    for (let sl = 0; sl < 9; sl++) mbWood.addBox(-4.9, 0.42 + sl * 0.30, frontZ + 0.10, 5.26, 0.22, 0.05, colParota, { groundY: 0.3 });
    mbGlass.addBox(5.2, 1.88, frontZ + 0.04, 4.2, 2.45, 0.10, colCharcoal, { groundY: 0.6 });
    mbGlow.addBox(0, 3.84, frontZ + 0.78, W - 0.8, 0.07, 0.10, colAmber, { groundY: 3.7, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "street_facade_windows", mesh: grp.index }));
  }

  // 4. entrance_main (Open walkable recessed entrance 3.4 x 3.5m at X = +0.25)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSt = grp.addPrimitive(matStucco, "b0427_entrance_vestibule");
    const mbIron = grp.addPrimitive(matIron, "b0427_entrance_frame");
    const mbWood = grp.addPrimitive(matWood, "b0427_door");
    const mbGlow = grp.addPrimitive(matGlow, "b0427_porch_sconces");

    const ex = 0.25, ew = 3.40, eh = 3.50;
    mbSt.addBox(ex, 0.20, frontZ - 0.95, ew, 0.08, 2.0, colCantera, { groundY: 0.16 });
    mbIron.addBox(ex, 0.16 + eh, frontZ, ew + 0.30, 0.18, 0.36, colCharcoal, { groundY: eh });
    mbIron.addBox(ex - ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.16, eh, 0.36, colCharcoal, { groundY: 0.16 });
    mbIron.addBox(ex + ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.16, eh, 0.36, colCharcoal, { groundY: 0.16 });
    mbWood.addBox(ex, 1.82, frontZ - 1.88, 1.75, 3.20, 0.12, colParota, { groundY: 0.22 });
    mbIron.addCylinder(ex + 0.62, 1.05, frontZ - 1.78, 0.022, 0.022, 1.45, 10, colCharcoal, { groundY: 1.0 });
    for (const sx of [-1, 1]) mbGlow.addBox(ex + sx * (ew * 0.5 - 0.24), 2.45, frontZ + 0.20, 0.16, 0.44, 0.12, colAmber, { groundY: 2.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 5. azotea_roof_parapet
  {
    const grp = scene.createMeshGroup("azotea_roof_parapet");
    const mbSt = grp.addPrimitive(matStucco, "b0427_parapet_azotea");
    const mbIron = grp.addPrimitive(matIron, "b0427_tinaco_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "b0427_skylight");

    const roofY = 7.22;
    mbSt.addBox(0, roofY + 0.04, bodyCenterZ + 0.30, W - 0.5, 0.08, bodyD + 0.10, colTerra, { groundY: roofY });
    for (const sz of [backZ + 0.16, frontZ + 0.48]) mbSt.addBox(0, roofY + 0.48, sz, W - 0.16, 0.96, 0.28, colCream, { groundY: roofY });
    for (const sx of [-W * 0.5 + 0.22, W * 0.5 - 0.22]) mbSt.addBox(sx, roofY + 0.48, bodyCenterZ + 0.30, 0.28, 0.96, bodyD + 0.60, colCream, { groundY: roofY });
    mbIron.addBox(-5.2, roofY + 0.32, backZ + 2.6, 1.3, 0.64, 1.3, colDark, { groundY: roofY });
    mbIron.addCylinder(-5.2, roofY + 0.64, backZ + 2.6, 0.60, 0.55, 1.28, 22, colCharcoal, { groundY: roofY + 0.64 });
    mbIron.addTube([[2.0, roofY + 1.18, backZ + 2.5], [4.6, roofY + 1.18, backZ + 2.5]], 0.19, 18, colCream, { groundY: roofY + 1.0 });
    for (let t = 0; t < 13; t++) mbIron.addTube([[2.14 + t * 0.19, roofY + 1.08, backZ + 2.6], [2.14 + t * 0.19, roofY + 0.18, backZ + 3.9]], 0.022, 8, colCharcoal, { groundY: roofY });
    mbGlass.addLathe(0, roofY + 0.22, -0.5, [[1.8, 0.0], [1.15, 0.48], [0.0, 0.82]], 4, colCream, { phase: Math.PI / 4, groundY: roofY });
    for (const hx of [-3.6, 3.6]) {
      mbIron.addBox(hx, roofY + 0.46, 2.5, 1.25, 0.78, 0.58, colCream, { groundY: roofY });
      mbIron.addRing(hx, roofY + 0.46, 2.82, 0.16, 0.26, 0.04, 16, colCharcoal, { groundY: roofY + 0.3 });
    }
    childNodes.push(scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index }));
  }

  scene.addNode({ name: "B0427_Root", children: childNodes, isRoot: true, extras: { shardId: "B0427", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "B0427", title: "Bloque Real Vallarta Calle Boticelli #427", category: "block", wave: 10, version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "B0427_real_vallarta_calle_boticelli_427.glb", builderScript: "build_B0427.mjs",
    lat: 20.675574, lon: -103.422952, catedralOffsetM: [-7844.4, 0, 126.9], yawDeg: 102.5, streetFrontAzimuthDeg: 102.5,
    dimensionsM: { widthX: W, heightY: H, depthZ: D }, uiAccentHex: "#2D6A4F",
    parts: ["B0427_Root", "banqueta_016m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built B0427_real_vallarta_calle_boticelli_427.glb:", JSON.stringify(stats));
}

buildB0427();
