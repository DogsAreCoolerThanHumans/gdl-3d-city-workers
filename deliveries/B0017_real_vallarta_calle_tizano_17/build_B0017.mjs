#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: B0017 — Bloque Real Vallarta Calle Tizano #17
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Real OSM 2-story Residencial Tapatia Modernista (7.5 x 7.6 x 25.0 m, azimuth 102.6 deg).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "B0017_real_vallarta_calle_tizano_17.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildB0017() {
  const W = 7.5, H = 7.6, D = 25.0;
  const scene = new GltfSceneBuilder("B0017_Real_Vallarta_Calle_Tizano_17");

  const matConc = scene.addMaterial("Banqueta_Concreto_B0017", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Modernista_B0017", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matWood = scene.addMaterial("Parota_Celosia_B0017", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.64 });
  const matIron = scene.addMaterial("Herreria_Canceles_B0017", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Ventanas_B0017", { baseColorFactor: [0.22, 0.21, 0.20, 1], metallicFactor: 0.32, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arbolado_RealVallarta_B0017", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Ambar_B0017", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colMain = hexToLinear("#9B968E");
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
  const frontZ = D * 0.5 - 2.2; // Building front facade at +10.3m, sidewalk apron +10.3..+12.5m (+Z faces street)
  const backZ = -D * 0.5;       // -12.5m
  const bodyD = frontZ - backZ; // 22.8m deep townhouse
  const bodyCenterZ = (frontZ + backZ) * 0.5;

  // 1. banqueta_016m_curb (0.16m raised sidewalk apron, beveled curb, tactile ramp, tree pit + Primavera tree & warm bollards)
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const mbConc = grp.addPrimitive(matConc, "b0017_banqueta_016m");
    const mbBot = grp.addPrimitive(matBot, "b0017_street_tree");
    const mbIron = grp.addPrimitive(matIron, "b0017_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "b0017_tactile_and_glow");

    mbConc.addBox(0, 0.08, 0, W, 0.16, D, colCream, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, D * 0.5 - 0.12, W + 0.04, 0.17, 0.24, colCantera, { groundY: 0.0 });
    // Recessed garage driveway apron on left (-X)
    mbConc.addFlatQuad([-W * 0.44, 0.03, D * 0.5], [-0.4, 0.03, D * 0.5], [-0.4, 0.168, frontZ + 0.6], [-W * 0.44, 0.168, frontZ + 0.6], colCantera, { groundY: 0.0 });
    mbGlow.addBox(W * 0.30, 0.168, D * 0.5 - 0.55, 1.4, 0.018, 0.45, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    // Street tree pit & lush Real Vallarta Primavera tree on right (+X)
    mbConc.addRing(W * 0.30, 0.16, D * 0.5 - 1.15, 0.48, 0.64, 0.12, 16, colCantera, { groundY: 0.16 });
    mbBot.addTreeCluster(W * 0.30, 0.16, D * 0.5 - 1.15, 2, 0.62, 5.4, colDark, colPrimavera, { seed: 1701, canopyLatSegs: 15, canopyLonSegs: 18 });
    for (const bx of [-W * 0.44, -0.35, W * 0.44]) {
      mbIron.addLathe(bx, 0.16, D * 0.5 - 0.32, [[0.075, 0.0], [0.065, 0.72], [0.0, 0.78]], 12, colCharcoal, { groundY: 0.16 });
      mbGlow.addRing(bx, 0.62, D * 0.5 - 0.32, 0.062, 0.070, 0.06, 12, colAmber, { groundY: 0.6, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // 2. primary_building_mass (2-story narrow-deep Residencial Tapatia Modernista townhouse with cantilevered upper loggia!)
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const mbSt = grp.addPrimitive(matStucco, "b0017_stucco_volumes");
    const mbWood = grp.addPrimitive(matWood, "b0017_parota_soffits");

    // Ground floor (Y = 0.16..3.86 m) split around the open walkable entrance_main (+0.2..+3.0 X, frontZ-2.0..frontZ)
    mbSt.addBox(0, 2.01, bodyCenterZ - 1.0, W - 0.16, 3.70, bodyD - 2.0, colMain, { groundY: 0.16 });
    // Left garage/living pier flanking open entrance on +Z front
    mbSt.addBox(-W * 0.27, 2.01, frontZ - 1.0, W * 0.44, 3.70, 2.0, colCantera, { groundY: 0.16 });
    // Right slim corner return pier flanking open entrance
    mbSt.addBox(W * 0.44, 2.01, frontZ - 1.0, 0.72, 3.70, 2.0, colCantera, { groundY: 0.16 });
    // Second floor (Y = 3.86..7.22 m) dramatic Modernista cantilever projecting +0.65m over entrance!
    mbSt.addBox(0, 5.54, bodyCenterZ + 0.32, W - 0.08, 3.36, bodyD + 0.64, colMain, { groundY: 3.86 });
    mbSt.addBox(0, 3.86, frontZ + 0.32, W + 0.04, 0.28, 1.85, colCream, { groundY: 3.72 });
    mbWood.addBox(0, 3.71, frontZ - 0.35, W - 0.2, 0.08, 2.2, colParota, { groundY: 3.68 }); // Warm parota ceiling soffit
    // Vertical architectural cantera framing fins on upper level
    for (const fx of [-W * 0.46, 0.0, W * 0.46]) mbSt.addBox(fx, 5.54, frontZ + 0.72, 0.36, 3.36, 0.42, colCream, { groundY: 3.86 });
    childNodes.push(scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // 3. street_facade_windows (Deep recessed windows, cantilevered Juliet balcony with herreria pickets & warm indirect cove!)
  {
    const grp = scene.createMeshGroup("street_facade_windows");
    const mbGlass = grp.addPrimitive(matGlass, "b0017_glazing");
    const mbIron = grp.addPrimitive(matIron, "b0017_herreria_balcony");
    const mbWood = grp.addPrimitive(matWood, "b0017_louver_screen");
    const mbGlow = grp.addPrimitive(matGlow, "b0017_cove_lights");

    // Second-story wide panoramic recessed glazing bays facing +Z
    for (const wx of [-1.72, 1.72]) {
      mbGlass.addBox(wx, 5.45, frontZ + 0.56, 2.75, 2.35, 0.10, colCharcoal, { groundY: 4.1 });
      mbIron.addBox(wx, 6.66, frontZ + 0.62, 2.86, 0.10, 0.16, colCharcoal, { groundY: 6.5 });
      mbIron.addBox(wx, 4.24, frontZ + 0.62, 2.86, 0.10, 0.16, colCharcoal, { groundY: 4.1 });
      for (const mx of [-1.38, 0.0, 1.38]) mbIron.addBox(wx + mx, 5.45, frontZ + 0.62, 0.09, 2.46, 0.16, colCharcoal, { groundY: 4.1 });
    }
    // Wrought-iron balcony railing across entire upper street frontage
    mbIron.addTube([[-W * 0.46, 4.96, frontZ + 0.88], [W * 0.46, 4.96, frontZ + 0.88]], 0.032, 10, colCharcoal, { groundY: 4.8 });
    for (let x = -W * 0.44; x <= W * 0.44; x += 0.24) mbIron.addCylinder(x, 3.98, frontZ + 0.88, 0.012, 0.012, 0.98, 6, colCharcoal, { groundY: 3.98 });
    // Parota vertical privacy louvers over right stair bay
    for (let i = 0; i < 6; i++) mbWood.addBox(0.55 + i * 0.22, 5.45, frontZ + 0.80, 0.06, 2.4, 0.16, colParota, { groundY: 4.2 });
    // Ground-floor modern slatted wood & steel garage gate on left pier (-X)
    mbIron.addBox(-W * 0.27, 1.66, frontZ + 0.04, 2.85, 2.85, 0.10, colCharcoal, { groundY: 0.22 });
    for (let sl = 0; sl < 9; sl++) mbWood.addBox(-W * 0.27, 0.42 + sl * 0.30, frontZ + 0.10, 2.74, 0.22, 0.05, colParota, { groundY: 0.3 });
    // Side & rear clerestory windows
    for (const sz of [-7.5, -1.5, 4.5]) {
      for (const sx of [-W * 0.495, W * 0.495]) mbGlass.addBox(sx, 5.55, sz, 0.08, 1.55, 2.6, colCharcoal, { groundY: 4.6 });
    }
    mbGlow.addBox(0, 3.84, frontZ + 0.78, W - 0.5, 0.07, 0.10, colAmber, { groundY: 3.7, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "street_facade_windows", mesh: grp.index }));
  }

  // 4. entrance_main (Open walkable recessed entrance portico >= 2.6m wide x 3.4m tall facing +Z!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSt = grp.addPrimitive(matStucco, "b0017_entrance_vestibule");
    const mbIron = grp.addPrimitive(matIron, "b0017_entrance_portal_frame");
    const mbWood = grp.addPrimitive(matWood, "b0017_recessed_door");
    const mbGlow = grp.addPrimitive(matGlow, "b0017_porch_sconce");

    // Clear 2.8m wide x 3.5m high walkable portal centered at X = +1.55, Z = frontZ
    const ex = 1.55, ew = 2.80, eh = 3.50;
    mbSt.addBox(ex, 0.20, frontZ - 0.95, ew, 0.08, 2.0, colCantera, { groundY: 0.16 }); // Step-free threshold floor
    mbIron.addBox(ex, 0.16 + eh, frontZ, ew + 0.28, 0.18, 0.34, colCharcoal, { groundY: eh }); // Portal lintel
    mbIron.addBox(ex - ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.16, eh, 0.34, colCharcoal, { groundY: 0.16 }); // Left jamb
    mbIron.addBox(ex + ew * 0.5, 0.16 + eh * 0.5, frontZ, 0.16, eh, 0.34, colCharcoal, { groundY: 0.16 }); // Right jamb
    // Recessed pivot parota timber door set 1.85m deep inside open vestibule
    mbWood.addBox(ex, 1.82, frontZ - 1.88, 1.45, 3.20, 0.12, colParota, { groundY: 0.22 });
    mbIron.addCylinder(ex + 0.52, 1.05, frontZ - 1.78, 0.022, 0.022, 1.45, 10, colCharcoal, { groundY: 1.0 });
    mbGlow.addBox(ex - ew * 0.5 + 0.25, 2.45, frontZ + 0.18, 0.18, 0.42, 0.12, colAmber, { groundY: 2.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 5. azotea_roof_parapet (Waterproof terracotta azotea, perimeter parapet coping, tinaco, solar heater, skylight & HVAC!)
  {
    const grp = scene.createMeshGroup("azotea_roof_parapet");
    const mbSt = grp.addPrimitive(matStucco, "b0017_parapet_and_azotea");
    const mbIron = grp.addPrimitive(matIron, "b0017_tinaco_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "b0017_skylight_domo");

    const roofY = 7.22;
    mbSt.addBox(0, roofY + 0.04, bodyCenterZ + 0.32, W - 0.5, 0.08, bodyD + 0.15, colTerra, { groundY: roofY });
    for (const sz of [backZ + 0.16, frontZ + 0.52]) mbSt.addBox(0, roofY + 0.48, sz, W - 0.08, 0.96, 0.28, colCream, { groundY: roofY });
    for (const sx of [-W * 0.5 + 0.18, W * 0.5 - 0.18]) mbSt.addBox(sx, roofY + 0.48, bodyCenterZ + 0.32, 0.28, 0.96, bodyD + 0.64, colCream, { groundY: roofY });
    // Elevated cylindrical charcoal Rotoplas tinaco on steel stand
    mbIron.addBox(-1.6, roofY + 0.32, backZ + 3.2, 1.25, 0.64, 1.25, colDark, { groundY: roofY });
    mbIron.addCylinder(-1.6, roofY + 0.64, backZ + 3.2, 0.58, 0.54, 1.28, 22, colCharcoal, { groundY: roofY + 0.64 });
    // Calentador solar (evacuated-tube solar heater + stainless manifold)
    mbIron.addTube([[0.6, roofY + 1.18, backZ + 3.0], [2.4, roofY + 1.18, backZ + 3.0]], 0.19, 18, colCream, { groundY: roofY + 1.0 });
    for (let t = 0; t < 10; t++) mbIron.addTube([[0.72 + t * 0.17, roofY + 1.08, backZ + 3.1], [0.72 + t * 0.17, roofY + 0.18, backZ + 4.4]], 0.022, 8, colCharcoal, { groundY: roofY });
    // Central stairwell glass skylight domo + dual screened HVAC condensers
    mbGlass.addLathe(0, roofY + 0.22, 0.5, [[1.35, 0.0], [0.88, 0.44], [0.0, 0.72]], 4, colCream, { phase: Math.PI / 4, groundY: roofY });
    for (const hx of [-1.4, 1.4]) {
      mbIron.addBox(hx, roofY + 0.46, 5.2, 1.05, 0.76, 0.55, colCream, { groundY: roofY });
      mbIron.addRing(hx, roofY + 0.46, 5.50, 0.16, 0.26, 0.04, 16, colCharcoal, { groundY: roofY + 0.3 });
    }
    childNodes.push(scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index }));
  }

  scene.addNode({ name: "B0017_Root", children: childNodes, isRoot: true, extras: { shardId: "B0017", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "B0017", title: "Bloque Real Vallarta Calle Tizano #17", category: "block", wave: 10, version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "B0017_real_vallarta_calle_tizano_17.glb", builderScript: "build_B0017.mjs",
    lat: 20.674192, lon: -103.424784, catedralOffsetM: [-8034.8, 0, 279.9], yawDeg: 102.6, streetFrontAzimuthDeg: 102.6,
    dimensionsM: { widthX: W, heightY: H, depthZ: D }, uiAccentHex: "#D8914E",
    parts: ["B0017_Root", "banqueta_016m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built B0017_real_vallarta_calle_tizano_17.glb:", JSON.stringify(stats));
}

buildB0017();
