#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: B0614 — Bloque Av. Rafael Sanzio Calle Georges Bizet #614
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Real OSM 2-story Residencial Tapatia Modernista (8.4 x 7.6 x 8.1 m, azimuth 103.1 deg).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "B0614_av_rafael_sanzio_calle_georges_bizet_614.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildB0614() {
  const W = 8.4, H = 7.6, D = 8.1;
  const scene = new GltfSceneBuilder("B0614_Av_Rafael_Sanzio_Calle_Georges_Bizet_614");

  const matConc = scene.addMaterial("Banqueta_Concreto_B0614", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Olivo_B0614", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matWood = scene.addMaterial("Parota_Celosia_B0614", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.64 });
  const matIron = scene.addMaterial("Herreria_Canceles_B0614", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Ventanas_B0614", { baseColorFactor: [0.22, 0.21, 0.20, 1], metallicFactor: 0.32, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arbolado_RealVallarta_B0614", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Ambar_B0614", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colMain = hexToLinear("#7E8174");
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
  const frontZ = D * 0.5 - 1.85; // +2.20m
  const backZ = -D * 0.5;        // -4.05m
  const bodyD = frontZ - backZ;  // 6.25m compact corner cube villa!
  const bodyCenterZ = (frontZ + backZ) * 0.5;

  // 1. banqueta_016m_curb
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const mbConc = grp.addPrimitive(matConc, "b0614_banqueta_016m");
    const mbBot = grp.addPrimitive(matBot, "b0614_street_tree");
    const mbIron = grp.addPrimitive(matIron, "b0614_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "b0614_tactile_glow");

    mbConc.addBox(0, 0.08, 0, W, 0.16, D, colCream, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, D * 0.5 - 0.12, W + 0.04, 0.17, 0.24, colCantera, { groundY: 0.0 });
    mbConc.addFlatQuad([-W * 0.44, 0.03, D * 0.5], [-0.8, 0.03, D * 0.5], [-0.8, 0.168, frontZ + 0.4], [-W * 0.44, 0.168, frontZ + 0.4], colCantera, { groundY: 0.0 });
    mbGlow.addBox(W * 0.28, 0.168, D * 0.5 - 0.48, 1.5, 0.018, 0.44, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    mbConc.addRing(W * 0.34, 0.16, D * 0.5 - 0.95, 0.42, 0.56, 0.12, 16, colCantera, { groundY: 0.16 });
    mbBot.addTreeCluster(W * 0.34, 0.16, D * 0.5 - 0.95, 3, 0.65, 5.2, colDark, colPrimavera, { seed: 6141, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    for (const bx of [-3.6, -0.6, 3.6]) {
      mbIron.addLathe(bx, 0.16, D * 0.5 - 0.28, [[0.072, 0.0], [0.062, 0.72], [0.0, 0.78]], 12, colCharcoal, { groundY: 0.16 });
      mbGlow.addRing(bx, 0.62, D * 0.5 - 0.28, 0.060, 0.068, 0.06, 12, colAmber, { groundY: 0.6, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // 2. primary_building_mass (Compact olive-sage #7E8174 cube residence with cantilevered balcony hood)
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const mbSt = grp.addPrimitive(matStucco, "b0614_cube_volumes");
    const mbWood = grp.addPrimitive(matWood, "b0614_parota_soffit");

    mbSt.addBox(0, 2.01, bodyCenterZ - 0.85, W - 0.16, 3.70, bodyD - 1.70, colMain, { groundY: 0.16 });
    mbSt.addBox(-W * 0.26, 2.01, frontZ - 0.85, W * 0.44, 3.70, 1.70, colCantera, { groundY: 0.16 });
    mbSt.addBox(W * 0.43, 2.01, frontZ - 0.85, 0.86, 3.70, 1.70, colMain, { groundY: 0.16 });
    mbSt.addBox(0, 5.54, bodyCenterZ + 0.28, W - 0.08, 3.36, bodyD + 0.56, colMain, { groundY: 3.86 });
    mbSt.addBox(0, 3.86, frontZ + 0.30, W + 0.04, 0.26, 1.5, colCream, { groundY: 3.72 });
    mbWood.addBox(0, 3.72, frontZ - 0.25, W - 0.24, 0.08, 1.85, colParota, { groundY: 3.68 });
    childNodes.push(scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // 3. street_facade_windows
  {
    const grp = scene.createMeshGroup("street_facade_windows");
    const mbGlass = grp.addPrimitive(matGlass, "b0614_glazing");
    const mbIron = grp.addPrimitive(matIron, "b0614_herreria");
    const mbWood = grp.addPrimitive(matWood, "b0614_garage_slats");
    const mbGlow = grp.addPrimitive(matGlow, "b0614_cove_lights");

    for (const wx of [-1.95, 1.95]) {
      mbGlass.addBox(wx, 5.48, frontZ + 0.52, 3.1, 2.35, 0.10, colCharcoal, { groundY: 4.1 });
      mbIron.addBox(wx, 6.68, frontZ + 0.58, 3.22, 0.10, 0.16, colCharcoal, { groundY: 6.5 });
      mbIron.addBox(wx, 4.26, frontZ + 0.58, 3.22, 0.10, 0.16, colCharcoal, { groundY: 4.1 });
      for (const mx of [-1.55, 0.0, 1.55]) mbIron.addBox(wx + mx, 5.48, frontZ + 0.58, 0.09, 2.46, 0.16, colCharcoal, { groundY: 4.1 });
    }
    mbIron.addTube([[-3.9, 4.98, frontZ + 0.84], [3.9, 4.98, frontZ + 0.84]], 0.032, 10, colCharcoal, { groundY: 4.8 });
    for (let x = -3.7; x <= 3.7; x += 0.24) mbIron.addCylinder(x, 3.98, frontZ + 0.84, 0.012, 0.012, 1.0, 6, colCharcoal, { groundY: 3.98 });
    mbIron.addBox(-W * 0.26, 1.66, frontZ + 0.04, 3.1, 2.85, 0.10, colCharcoal, { groundY: 0.22 });
    for (let sl = 0; sl < 9; sl++) mbWood.addBox(-W * 0.26, 0.42 + sl * 0.30, frontZ + 0.10, 2.98, 0.22, 0.05, colParota, { groundY: 0.3 });
    mbGlow.addBox(0, 3.84, frontZ + 0.72, W - 0.6, 0.07, 0.10, colAmber, { groundY: 3.7, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "street_facade_windows", mesh: grp.index }));
  }

  // 4. entrance_main (Open walkable recessed entrance >= 2.8m wide x 3.5m high at X = +1.70)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSt = grp.addPrimitive(matStucco, "b0614_entrance_vestibule");
    const mbIron = grp.addPrimitive(matIron, "b0614_entrance_frame");
    const mbWood = grp.addPrimitive(matWood, "b0614_door");
    const mbGlow = grp.addPrimitive(matGlow, "b0614_porch_sconce");

    const ex = 1.70, ew = 2.85, eh = 3.50;
    mbSt.addBox(ex, 0.20, frontZ - 0.82, ew, 0.08, 1.7, colCantera, { groundY: 0.16 });
    mbIron.addBox(ex, 0.16 + eh, frontZ, ew + 0.26, 0.18, 0.32, colCharcoal, { groundY: eh });
    mbIron.addBox(ex - ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.16, eh, 0.32, colCharcoal, { groundY: 0.16 });
    mbIron.addBox(ex + ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.16, eh, 0.32, colCharcoal, { groundY: 0.16 });
    mbWood.addBox(ex, 1.82, frontZ - 1.60, 1.45, 3.20, 0.12, colParota, { groundY: 0.22 });
    mbIron.addCylinder(ex + 0.52, 1.05, frontZ - 1.50, 0.022, 0.022, 1.45, 10, colCharcoal, { groundY: 1.0 });
    mbGlow.addBox(ex - ew * 0.5 + 0.22, 2.45, frontZ + 0.18, 0.16, 0.42, 0.12, colAmber, { groundY: 2.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 5. azotea_roof_parapet
  {
    const grp = scene.createMeshGroup("azotea_roof_parapet");
    const mbSt = grp.addPrimitive(matStucco, "b0614_parapet_azotea");
    const mbIron = grp.addPrimitive(matIron, "b0614_tinaco_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "b0614_skylight");

    const roofY = 7.22;
    mbSt.addBox(0, roofY + 0.04, bodyCenterZ + 0.28, W - 0.5, 0.08, bodyD + 0.10, colTerra, { groundY: roofY });
    for (const sz of [backZ + 0.16, frontZ + 0.44]) mbSt.addBox(0, roofY + 0.48, sz, W - 0.08, 0.96, 0.28, colCream, { groundY: roofY });
    for (const sx of [-W * 0.5 + 0.18, W * 0.5 - 0.18]) mbSt.addBox(sx, roofY + 0.48, bodyCenterZ + 0.28, 0.28, 0.96, bodyD + 0.56, colCream, { groundY: roofY });
    mbIron.addBox(-2.2, roofY + 0.32, backZ + 1.6, 1.2, 0.64, 1.2, colDark, { groundY: roofY });
    mbIron.addCylinder(-2.2, roofY + 0.64, backZ + 1.6, 0.56, 0.52, 1.26, 22, colCharcoal, { groundY: roofY + 0.64 });
    mbIron.addTube([[0.8, roofY + 1.18, backZ + 1.5], [2.8, roofY + 1.18, backZ + 1.5]], 0.19, 18, colCream, { groundY: roofY + 1.0 });
    for (let t = 0; t < 11; t++) mbIron.addTube([[0.92 + t * 0.17, roofY + 1.08, backZ + 1.6], [0.92 + t * 0.17, roofY + 0.18, backZ + 2.9]], 0.022, 8, colCharcoal, { groundY: roofY });
    mbGlass.addLathe(0, roofY + 0.22, 0.4, [[1.25, 0.0], [0.80, 0.42], [0.0, 0.70]], 4, colCream, { phase: Math.PI / 4, groundY: roofY });
    mbIron.addBox(2.2, roofY + 0.46, 0.8, 1.1, 0.76, 0.55, colCream, { groundY: roofY });
    mbIron.addRing(2.2, roofY + 0.46, 1.10, 0.16, 0.26, 0.04, 16, colCharcoal, { groundY: roofY + 0.3 });
    childNodes.push(scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index }));
  }

  scene.addNode({ name: "B0614_Root", children: childNodes, isRoot: true, extras: { shardId: "B0614", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "B0614", title: "Bloque Av. Rafael Sanzio Calle Georges Bizet #614", category: "block", wave: 10, version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "B0614_av_rafael_sanzio_calle_georges_bizet_614.glb", builderScript: "build_B0614.mjs",
    lat: 20.673322, lon: -103.429154, catedralOffsetM: [-8489.2, 0, 376.2], yawDeg: 103.1, streetFrontAzimuthDeg: 103.1,
    dimensionsM: { widthX: W, heightY: H, depthZ: D }, uiAccentHex: "#FFB74D",
    parts: ["B0614_Root", "banqueta_016m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built B0614_av_rafael_sanzio_calle_georges_bizet_614.glb:", JSON.stringify(stats));
}

buildB0614();
