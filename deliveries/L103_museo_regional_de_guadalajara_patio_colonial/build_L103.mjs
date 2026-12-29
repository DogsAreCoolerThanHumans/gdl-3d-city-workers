#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L103 — Museo Regional de Guadalajara Patio Colonial
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L103_museo_regional_de_guadalajara_patio_colonial.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildMuseoRegionalPatio() {
  const scene = new GltfSceneBuilder("L103_Museo_Regional_de_Guadalajara_Patio_Colonial");

  const matCantera = scene.addMaterial("Cantera_Dorada_Museo_L103", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTerra = scene.addMaterial("Terracota_Azotea_L103", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.74 });
  const matIron = scene.addMaterial("Herreria_Barroca_L103", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Ventanas_Claustro_L103", { baseColorFactor: [0.28, 0.25, 0.22, 1], metallicFactor: 0.20, roughnessFactor: 0.12, doubleSided: true });
  const matBot = scene.addMaterial("Naranjos_Claustro_L103", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Coloniales_Ambar_L103", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // 1701 Baroque Seminario de San José / Museo Regional courtyard palace: 48 x 48 m (-24..+24 X/Z), height 15.6 m

  // 1. Plaza_Plinth_And_Steps (Grounded 0.16m raised cantera plaza apron + central colonial courtyard fountain!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matCantera, "museo_plaza_and_courtyard_fountain");
    mb.addBox(0, 0.08, 0, 48.0, 0.16, 48.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.24, 0, 42.0, 0.16, 42.0, colIvory, { groundY: 0.16 });
    // Iconic octagonal carved stone Baroque courtyard fountain at center (0, 0)
    mb.addRing(0, 0.32, 0, 2.8, 3.4, 0.88, 8, colWarmStone, { phase: Math.PI / 8, groundY: 0.32 });
    mb.addLathe(0, 0.32, 0, [[0.9, 0.0], [0.45, 0.6], [1.45, 1.4], [1.55, 1.65], [0.35, 1.85], [0.85, 2.45], [0.22, 2.95], [0.0, 3.2]], 16, colIvory, { groundY: 0.32 });
    // Stepped Liceo street entry steps on West & South approaches
    for (let s = 0; s < 3; s++) mb.addBox(0, 0.16 + s * 0.12, 21.8 - s * 0.45, 10.0, 0.12, 0.48, colIvory, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Four enclosing 2-story colonial wings framing the central open cloister patio!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matCantera, "museo_four_cloister_wings");
    // North (-16.5 Z), South (+16.5 Z with open entry portal), West (-16.5 X), East (+16.5 X) wings
    mb.addBox(0, 6.1, -16.5, 40.0, 11.6, 7.0, colCantera, { groundY: 0.32 });
    mb.addBox(-11.5, 6.1, 16.5, 17.0, 11.6, 7.0, colCantera, { groundY: 0.32 });
    mb.addBox(11.5, 6.1, 16.5, 17.0, 11.6, 7.0, colCantera, { groundY: 0.32 });
    mb.addBox(0, 9.2, 16.5, 6.4, 5.4, 7.0, colCantera, { groundY: 6.5 }); // Above grand Baroque entry arch
    mb.addBox(-16.5, 6.1, 0, 7.0, 11.6, 26.2, colWarmStone, { groundY: 0.32 });
    mb.addBox(16.5, 6.1, 0, 7.0, 11.6, 26.2, colWarmStone, { groundY: 0.32 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Two-tier 4-sided interior Baroque cloister arcades + ornate Liceo street portal!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mb = grp.addPrimitive(matCantera, "baroque_double_tier_cloister");

    // Ground & Upper-level 4-sided interior cloister arcades framing the central patio (X/Z = ±12.2 m)!
    for (const [y0, h] of [[0.32, 5.4], [5.9, 5.2]]) {
      mb.addArcadeRow(0, y0, -12.4, 6, 4.0, h, 1.05, 0.56, colIvory, { segs: 14, groundY: y0 });
      mb.addArcadeRow(0, y0, 12.4, 6, 4.0, h, 1.05, 0.56, colIvory, { segs: 14, groundY: y0 });
      mb.addArcadeRow(-12.4, y0, 0, 6, 4.0, h, 1.05, 0.56, colIvory, { yaw: Math.PI * 0.5, segs: 14, groundY: y0 });
      mb.addArcadeRow(12.4, y0, 0, 6, 4.0, h, 1.05, 0.56, colIvory, { yaw: -Math.PI * 0.5, segs: 14, groundY: y0 });
    }
    // Monumental Baroque sculpted main doorway retablo on South facade (+20.1 Z) with Solomonic pilasters & pediment!
    mb.addArch(0, 0.32, 20.1, 5.8, 5.6, 1.15, 0.68, 20, colIvory, { keystone: true, groundY: 0.32 });
    for (const sx of [-3.4, -2.5, 2.5, 3.4]) {
      mb.addCylinder(sx, 0.32, 20.4, 0.28, 0.24, 11.4, 18, colWarmStone, { flutes: 10, fluteDepth: 0.08, groundY: 0.32 });
    }
    // Baroque crest medallion & scrolled pediment crowning portal
    mb.addLathe(0, 11.8, 20.3, [[3.6, 0.0], [2.4, 1.4], [0.9, 2.6], [0.0, 3.2]], 12, colIvory, { groundY: 11.5 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Recessed colonial timber-shuttered windows & wrought-iron balconies on all 4 exteriors!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "museo_recessed_windows");
    const mbIron = grp.addPrimitive(matIron, "museo_wrought_iron_balconies");
    const mbGlow = grp.addPrimitive(matGlow, "museo_warm_gallery_glow");

    for (const side of [-1, 1]) {
      for (const b of [-14, -9.5, -5, 5, 9.5, 14]) {
        // South & North facades
        mbGlass.addBox(b, 8.6, side * 20.06, 1.75, 2.6, 0.12, colDark, { groundY: 6.5 });
        mbGlow.addBox(b, 8.6, side * 19.95, 1.55, 2.3, 0.06, shadeColor(colAmber, 0.58), { groundY: 6.5, aoStrength: 0.08 });
        mbIron.addTube([[b - 1.05, 8.15, side * 20.68], [b + 1.05, 8.15, side * 20.68]], 0.030, 8, colDark, { groundY: 7.5 });
        for (let p = -3; p <= 3; p++) mbIron.addCylinder(b + p * 0.30, 7.25, side * 20.68, 0.015, 0.015, 0.90, 6, colDark, { groundY: 7.2 });
        // West & East facades
        mbGlass.addBox(side * 20.06, 8.6, b, 0.12, 2.6, 1.75, colDark, { groundY: 6.5 });
        mbIron.addTube([[side * 20.68, 8.15, b - 1.05], [side * 20.68, 8.15, b + 1.05]], 0.030, 8, colDark, { groundY: 7.5 });
        for (let p = -3; p <= 3; p++) mbIron.addCylinder(side * 20.68, 7.25, b + p * 0.30, 0.015, 0.015, 0.90, 6, colDark, { groundY: 7.2 });
      }
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Stepped cantera Baroque entablature + sculpted stone pinacles & gargoyles!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matCantera, "baroque_cornice_and_pinnacles");
    mb.addCorniceProfile(0, 11.4, 0, 0, 0.85, null, colIvory, { wrapRect: [40.6, 40.6], height: 0.92, groundY: 11.0 });
    mb.addCorniceProfile(0, 11.2, 0, 0, 0.55, null, colIvory, { wrapRect: [24.6, 24.6], height: 0.62, groundY: 11.0 });
    // Sculpted colonial cantera roof merlons & corner urn pinnacles around perimeter!
    for (let i = -18; i <= 18; i += 3.6) {
      for (const s of [-20.1, 20.1]) {
        mb.addLathe(i, 12.2, s, [[0.24, 0.0], [0.16, 0.52], [0.26, 0.95], [0.12, 1.32], [0.0, 1.52]], 12, colIvory, { groundY: 12.0 });
        mb.addLathe(s, 12.2, i, [[0.24, 0.0], [0.16, 0.52], [0.26, 0.95], [0.12, 1.32], [0.0, 1.52]], 12, colIvory, { groundY: 12.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Terracotta brick-paved colonial azotea + octagonal chapel bell-gable & lantern!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbTerra = grp.addPrimitive(matTerra, "colonial_terracotta_azotea");
    const mbStone = grp.addPrimitive(matCantera, "chapel_cupola_lantern");
    mbTerra.addBox(0, 11.95, -16.5, 39.4, 0.16, 6.4, colTerra, { groundY: 11.8 });
    mbTerra.addBox(0, 11.95, 16.5, 39.4, 0.16, 6.4, colTerra, { groundY: 11.8 });
    mbTerra.addBox(-16.5, 11.95, 0, 6.4, 0.16, 26.0, colTerra, { groundY: 11.8 });
    mbTerra.addBox(16.5, 11.95, 0, 6.4, 0.16, 26.0, colTerra, { groundY: 11.8 });
    // Small Baroque rooftop cupola over former seminary chapel (NE corner)
    mbStone.addCylinder(16.5, 12.0, -16.5, 2.2, 2.2, 1.6, 8, colIvory, { phase: Math.PI / 8, groundY: 12.0 });
    mbStone.addLathe(16.5, 13.6, -16.5, [[2.2, 0.0], [1.9, 0.9], [1.1, 1.7], [0.4, 2.1], [0.0, 2.4]], 16, colTerra, { groundY: 13.5 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Cloister orange trees, perimeter trees, colonial iron lanterns & stone bollards!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "cloister_orange_trees_and_plaza");
    const mbIron = grp.addPrimitive(matIron, "colonial_lanterns_and_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "colonial_amber_lantern_globes");

    // 4 Courtyard citrus trees framing the Baroque fountain + 4 corner plaza trees!
    for (const [tx, tz, sd] of [[-7.2, -7.2, 1031], [7.2, -7.2, 1032], [-7.2, 7.2, 1033], [7.2, 7.2, 1034], [-22, 22, 1035], [22, 22, 1036], [-22, -22, 1037], [22, -22, 1038]]) {
      mbBot.addTreeCluster(tx, 0.32, tz, 2, 1.1, 7.4, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    for (let i = -18; i <= 18; i += 6.0) {
      mbIron.addLathe(i, 0.16, 22.8, [[0.14, 0.0], [0.11, 0.85], [0.0, 0.96]], 14, colDark, { groundY: 0.16 });
      if (Math.abs(i) === 6 || Math.abs(i) === 18) {
        mbIron.addLathe(i, 0.16, 21.8, [[0.18, 0.0], [0.10, 4.4], [0.18, 4.6]], 12, colDark, { groundY: 0.16 });
        mbGlow.addSphere(i, 5.02, 21.8, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.5, aoStrength: 0.04 });
      }
    }
    mbGlow.addBox(0, 11.4, 20.5, 6.2, 0.22, 0.14, colOrange, { groundY: 11.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L103_Root", children: childNodes, isRoot: true, extras: { shardId: "L103", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L103", title: "Museo Regional de Guadalajara Patio Colonial", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L103_museo_regional_de_guadalajara_patio_colonial.glb", builderScript: "build_L103.mjs",
    lat: 20.6776, lon: -103.3458, catedralOffsetM: [176.7, 0.0, -97.4], yawDeg: 0.0,
    dimensionsM: { widthX: 48.0, heightY: 16.0, depthZ: 48.0 }, uiAccentHex: "#FF6B00",
    parts: ["L103_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L103_museo_regional_de_guadalajara_patio_colonial.glb:", JSON.stringify(stats));
}

buildMuseoRegionalPatio();
