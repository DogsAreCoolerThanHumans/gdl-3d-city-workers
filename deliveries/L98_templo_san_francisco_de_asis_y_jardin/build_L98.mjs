#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L98 — Templo San Francisco de Asís y Jardín
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L98_templo_san_francisco_de_asis_y_jardin.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildTemploSanFranciscoJardin() {
  const scene = new GltfSceneBuilder("L98_Templo_San_Francisco_de_Asis_y_Jardin");

  const matCantera = scene.addMaterial("Cantera_Barroca_SanFrancisco_L98", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTile = scene.addMaterial("Cupula_Azulejo_SanFrancisco_L98", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.34 });
  const matWater = scene.addMaterial("Fuente_Jardin_SanFrancisco_L98", { baseColorFactor: [0.46, 0.70, 0.62, 1], metallicFactor: 0.16, roughnessFactor: 0.08 });
  const matIron = scene.addMaterial("Herreria_Jardin_L98", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matBot = scene.addMaterial("Arboles_Jardin_SanFrancisco_L98", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Jardin_Ambar_L98", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCantera = hexToLinear("#DFC5A2");
  const colGoldStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Iconic 1692 Franciscan Baroque Church & Shaded Jardín San Francisco at Southern Paseo Alcalde: 42 x 32 x 48 m!

  // 1. Plaza_Plinth_And_Steps (Grounded 0.16m Jardín San Francisco plaza + octagonal stone garden fountain!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbSt = grp.addPrimitive(matCantera, "jardin_sanfrancisco_plinth_fountain");
    const mbWater = grp.addPrimitive(matWater, "jardin_fountain_water");

    mbSt.addBox(0, 0.08, 0, 42.0, 0.16, 48.0, colCantera, { groundY: 0.0 });
    mbSt.addBox(0, 0.36, -6.0, 26.0, 0.40, 32.0, colIvory, { groundY: 0.16 });
    // Iconic Jardín San Francisco carved stone fountain centered in front plaza (Z = +16.5 m)
    mbSt.addRing(0, 0.16, 16.5, 2.8, 3.4, 0.72, 8, colGoldStone, { phase: Math.PI / 8, groundY: 0.16 });
    mbWater.addCylinder(0, 0.76, 16.5, 2.78, 2.78, 0.06, 24, colJade, { groundY: 0.16 });
    mbSt.addLathe(0, 0.16, 16.5, [[0.8, 0.0], [0.42, 0.65], [1.35, 1.45], [0.35, 1.85], [0.75, 2.4], [0.0, 2.9]], 16, colIvory, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Vaulted Franciscan stone nave + soaring northern 31.8m belfry tower!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matCantera, "sanfrancisco_nave_and_tower");
    mb.addBox(0, 7.6, -6.5, 17.0, 14.0, 28.0, colCantera, { groundY: 0.56 });
    // Soaring 3-stage northern belfry tower (+10.5 X, +4.2 Z, rising to Y = 31.8 m!)
    mb.addBox(10.5, 8.8, 4.2, 6.4, 16.4, 6.4, colGoldStone, { groundY: 0.56 });
    mb.addCylinder(10.5, 17.0, 4.2, 2.8, 2.5, 6.8, 8, colIvory, { phase: Math.PI / 8, groundY: 17.0 });
    mb.addCylinder(10.5, 23.8, 4.2, 2.1, 1.9, 4.4, 8, colCantera, { phase: Math.PI / 8, groundY: 23.8 });
    mb.addLathe(10.5, 28.2, 4.2, [[1.9, 0.0], [1.5, 1.3], [0.5, 2.6], [0.12, 3.2], [0.0, 3.6]], 18, colTerra, { groundY: 28.2 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Intricate 3-Level 1692 Baroque Stone Retablo Facade with Solomonic Twisted Columns & Statue Niches!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mb = grp.addPrimitive(matCantera, "baroque_three_level_retablo");
    mb.addArch(0, 0.56, 7.8, 5.6, 6.4, 1.35, 0.72, 22, colIvory, { keystone: true, groundY: 0.56 });
    for (const sx of [-6.0, -4.0, 4.0, 6.0]) {
      mb.addCylinder(sx, 0.56, 8.1, 0.36, 0.32, 7.4, 20, colGoldStone, { flutes: 14, fluteDepth: 0.09, groundY: 0.56 });
      mb.addCylinder(sx * 0.88, 8.0, 8.05, 0.30, 0.26, 6.2, 18, colIvory, { flutes: 12, fluteDepth: 0.08, groundY: 8.0 });
    }
    mb.addLathe(0, 14.4, 8.0, [[5.8, 0.0], [4.0, 2.0], [1.8, 3.8], [0.0, 4.8]], 14, colIvory, { groundY: 14.4 });
    // Buttressed side walls + cloister arch remnant on West flank
    for (const bz of [-18, -11, -4, 3]) {
      for (const sx of [-9.4, 9.4]) mb.addBox(sx, 6.2, bz, 1.6, 11.4, 1.2, colGoldStone, { groundY: 0.56 });
    }
    mb.addArcadeRow(-13.5, 0.16, -6.0, 4, 4.2, 4.8, 0.95, 0.56, colCantera, { yaw: Math.PI * 0.5, segs: 14, groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlow = grp.addPrimitive(matGlow, "sanfrancisco_choir_and_nave_glow");
    mbGlow.addCylinder(0, 10.2, 7.95, 1.55, 1.55, 0.12, 24, colAmber, { groundY: 9.0, aoStrength: 0.04 });
    for (const bz of [-15, -7, 0]) {
      for (const sx of [-8.6, 8.6]) mbGlow.addBox(sx, 9.8, bz, 0.12, 3.2, 1.5, colAmber, { groundY: 8.0, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matCantera, "sanfrancisco_cornices");
    mb.addCorniceProfile(0, 14.2, -6.5, 0, 0.80, null, colIvory, { wrapRect: [17.6, 28.6], height: 0.86, groundY: 13.8 });
    mb.addCorniceProfile(10.5, 16.8, 4.2, 0, 0.68, null, colIvory, { wrapRect: [7.0, 7.0], height: 0.74, groundY: 16.4 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Tiled Franciscan crossing cupola & wrought-iron cross!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSt = grp.addPrimitive(matCantera, "sanfrancisco_drum");
    const mbTile = grp.addPrimitive(matTile, "sanfrancisco_tiled_cupola");
    const mbIron = grp.addPrimitive(matIron, "sanfrancisco_iron_cross");

    mbSt.addCylinder(0, 14.6, -10.5, 5.2, 5.2, 3.8, 8, colIvory, { phase: Math.PI / 8, groundY: 14.6 });
    mbTile.addLathe(0, 18.4, -10.5, [[5.2, 0.0], [4.8, 1.8], [3.4, 3.6], [1.2, 5.0], [0.0, 5.4]], 32, colAmber, { groundY: 18.2 });
    mbSt.addCylinder(0, 23.6, -10.5, 1.2, 1.1, 2.0, 8, colIvory, { groundY: 23.5 });
    mbTile.addLathe(0, 25.6, -10.5, [[1.2, 0.0], [0.7, 0.8], [0.0, 1.3]], 16, colJade, { groundY: 25.5 });
    mbIron.addBox(0, 27.6, -10.5, 0.14, 1.4, 0.14, colDark, { groundY: 26.8 });
    mbIron.addBox(0, 27.8, -10.5, 0.85, 0.14, 0.14, colDark, { groundY: 26.8 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush shaded Jardín San Francisco laurels & colonial lanterns!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "jardin_sanfrancisco_laurels");
    const mbIron = grp.addPrimitive(matIron, "jardin_colonial_lanterns");
    const mbGlow = grp.addPrimitive(matGlow, "jardin_lantern_globes");

    for (const [tx, tz, sd] of [
      [-14, 19, 9801], [14, 19, 9802], [-14, 11, 9803], [14, 11, 9804],
      [-17, -2, 9805], [17, -2, 9806], [-17, -14, 9807], [17, -14, 9808],
      [-8, -21, 9809], [8, -21, 9810],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.3, 8.8, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (const [lx, lz] of [[-8, 12], [8, 12], [-8, 21], [8, 21], [-16, 16], [16, 16]]) {
      mbIron.addLathe(lx, 0.16, lz, [[0.18, 0.0], [0.10, 4.4], [0.18, 4.6]], 12, colDark, { groundY: 0.16 });
      mbGlow.addSphere(lx, 5.0, lz, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L98_Root", children: childNodes, isRoot: true, extras: { shardId: "L98", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L98", title: "Templo San Francisco de Asis y Jardin", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L98_templo_san_francisco_de_asis_y_jardin.glb", builderScript: "build_L98.mjs",
    lat: 20.6716, lon: -103.3472, catedralOffsetM: [31.2, 0.0, 566.9], yawDeg: 0.0,
    dimensionsM: { widthX: 42.0, heightY: 32.0, depthZ: 48.0 }, uiAccentHex: "#D8914E",
    parts: ["L98_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L98_templo_san_francisco_de_asis_y_jardin.glb:", JSON.stringify(stats));
}

buildTemploSanFranciscoJardin();
