#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L139 — Templo de San Felipe Neri Cantera Dorada
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L139_templo_de_san_felipe_neri_cantera_dorada.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildTemploSanFelipeNeri() {
  const scene = new GltfSceneBuilder("L139_Templo_San_Felipe_Neri_Cantera_Dorada");

  const matCantera = scene.addMaterial("Cantera_Dorada_SanFelipe_L139", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTile = scene.addMaterial("Azulejo_Cupula_SanFelipe_L139", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.34 });
  const matIron = scene.addMaterial("Herreria_Atrio_L139", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Vitrales_Nave_L139", { baseColorFactor: [0.32, 0.24, 0.18, 1], metallicFactor: 0.18, roughnessFactor: 0.14, doubleSided: true });
  const matBot = scene.addMaterial("Naranjos_Atrio_L139", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Y_Vitrales_Ambar_L139", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCantera = hexToLinear("#DFC5A2");
  const colGoldStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Iconic 1752–1802 Late Baroque Churrigueresque Templo de San Felipe Neri (Calle Contreras Medellín & San Felipe): 38 x 30 x 44 m!

  // 1. Plaza_Plinth_And_Steps (Grounded 0.16m raised stone atrium + stepped colonial entrance porch!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matCantera, "sanfelipe_atrium_steps");
    mb.addBox(0, 0.08, 0, 38.0, 0.16, 44.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.36, -2.0, 30.0, 0.40, 34.0, colIvory, { groundY: 0.16 });
    for (let s = 0; s < 4; s++) mb.addBox(0, 0.22 + s * 0.12, 16.5 - s * 0.48, 12.0, 0.12, 0.52, colIvory, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Latin-cross vaulted stone nave, transept wings & twin-tier bell tower!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matCantera, "sanfelipe_nave_and_belfry");
    mb.addBox(0, 7.6, -2.5, 16.0, 14.0, 30.0, colCantera, { groundY: 0.56 });
    mb.addBox(0, 7.2, -5.5, 24.0, 13.2, 10.0, colGoldStone, { groundY: 0.56 });
    // Single sculpted baroque bell tower on SW corner (-9.2 X, +10.2 Z, rising to Y = 29.8 m!)
    mb.addBox(-9.2, 8.2, 10.2, 6.2, 15.2, 6.2, colGoldStone, { groundY: 0.56 });
    mb.addCylinder(-9.2, 15.8, 10.2, 2.6, 2.4, 6.4, 8, colIvory, { phase: Math.PI / 8, groundY: 15.8 });
    mb.addCylinder(-9.2, 22.2, 10.2, 2.0, 1.8, 4.2, 8, colCantera, { phase: Math.PI / 8, groundY: 22.2 });
    mb.addLathe(-9.2, 26.4, 10.2, [[1.8, 0.0], [1.4, 1.2], [0.5, 2.4], [0.12, 3.0], [0.0, 3.4]], 16, colTerra, { groundY: 26.4 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Masterwork Churrigueresque carved golden cantera retablo facade with 14 sculptural niche pilasters & arched portal!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mb = grp.addPrimitive(matCantera, "churrigueresque_golden_retablo");
    mb.addArch(0, 0.56, 12.6, 5.4, 6.2, 1.25, 0.72, 22, colIvory, { keystone: true, groundY: 0.56 });
    // Paired richly carved estipite/fluted baroque columns across 3 vertical retablo stories!
    for (const sx of [-5.8, -3.8, 3.8, 5.8]) {
      mb.addCylinder(sx, 0.56, 12.9, 0.36, 0.30, 7.2, 18, colGoldStone, { flutes: 12, fluteDepth: 0.08, groundY: 0.56 });
      mb.addCylinder(sx * 0.88, 7.9, 12.85, 0.30, 0.25, 6.2, 16, colIvory, { flutes: 10, fluteDepth: 0.08, groundY: 7.9 });
    }
    // Baroque scrolled mixtilinear gable & sculpted crown niche
    mb.addLathe(0, 14.4, 12.8, [[5.6, 0.0], [3.8, 1.8], [1.6, 3.4], [0.0, 4.4]], 12, colIvory, { groundY: 14.4 });
    // Side nave structural stone buttresses
    for (const bz of [-14, -9, 1, 7]) {
      for (const sx of [-8.8, 8.8]) mb.addBox(sx, 6.2, bz, 1.6, 11.4, 1.2, colGoldStone, { groundY: 0.56 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Ornate choir rose window + nave stained-glass lancets + belfry arches!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "sanfelipe_stained_glass");
    const mbGlow = grp.addPrimitive(matGlow, "sanfelipe_warm_choir_glow");
    mbGlass.addCylinder(0, 9.8, 12.75, 1.65, 1.65, 0.16, 24, colDark, { groundY: 8.5 });
    mbGlow.addCylinder(0, 9.8, 12.82, 1.45, 1.45, 0.08, 24, colAmber, { groundY: 8.5, aoStrength: 0.04 });
    for (const bz of [-11.5, -2.0, 4.0]) {
      for (const sx of [-8.1, 8.1]) mbGlow.addBox(sx, 9.6, bz, 0.12, 3.2, 1.5, colAmber, { groundY: 8.0, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Carved baroque stone entablatures & sculpted roof urn pinnacles!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matCantera, "sanfelipe_baroque_cornices");
    mb.addCorniceProfile(0, 14.2, -2.5, 0, 0.78, null, colIvory, { wrapRect: [16.6, 30.6], height: 0.84, groundY: 13.8 });
    mb.addCorniceProfile(-9.2, 15.6, 10.2, 0, 0.65, null, colIvory, { wrapRect: [6.8, 6.8], height: 0.72, groundY: 15.2 });
    for (let z = -15; z <= 10; z += 5.0) {
      for (const sx of [-8.1, 8.1]) mb.addLathe(sx, 15.0, z, [[0.24, 0.0], [0.14, 0.52], [0.26, 0.95], [0.0, 1.45]], 12, colIvory, { groundY: 14.8 });
    }
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic octagonal glazed-talavera ribbed dome & lantern crossing cupola rising to Y = 27.6 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSt = grp.addPrimitive(matCantera, "sanfelipe_octagonal_drum");
    const mbTile = grp.addPrimitive(matTile, "sanfelipe_talavera_cupola");
    const mbIron = grp.addPrimitive(matIron, "cupola_wrought_cross");

    mbSt.addCylinder(0, 14.6, -5.5, 5.4, 5.4, 4.2, 8, colIvory, { phase: Math.PI / 8, groundY: 14.6 });
    mbTile.addLathe(0, 18.8, -5.5, [[5.4, 0.0], [5.0, 1.8], [3.6, 3.8], [1.4, 5.2], [0.0, 5.6]], 32, colAmber, { groundY: 18.5 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      mbSt.addTube([[5.4 * Math.cos(a), 18.8, -5.5 + 5.4 * Math.sin(a)], [3.6 * Math.cos(a), 22.6, -5.5 + 3.6 * Math.sin(a)], [0.8 * Math.cos(a), 24.4, -5.5 + 0.8 * Math.sin(a)]], 0.16, 10, colIvory, { groundY: 18.5 });
    }
    mbSt.addCylinder(0, 24.2, -5.5, 1.25, 1.15, 2.2, 8, colIvory, { groundY: 24.0 });
    mbTile.addLathe(0, 26.4, -5.5, [[1.25, 0.0], [0.75, 0.85], [0.0, 1.35]], 16, colJade, { groundY: 26.0 });
    mbIron.addBox(0, 28.4, -5.5, 0.14, 1.4, 0.14, colDark, { groundY: 27.5 });
    mbIron.addBox(0, 28.6, -5.5, 0.85, 0.14, 0.14, colDark, { groundY: 27.5 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Wrought-iron colonial atrium fence, citrus trees & warm Baroque facade uplights!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "sanfelipe_atrium_trees");
    const mbIron = grp.addPrimitive(matIron, "sanfelipe_atrium_fence_lanterns");
    const mbGlow = grp.addPrimitive(matGlow, "sanfelipe_amber_lanterns");

    for (const [tx, tz, sd] of [
      [-15, 17, 1391], [15, 17, 1392], [-15, 4, 1393], [15, 4, 1394],
      [-15, -14, 1395], [15, -14, 1396], [-8, -19, 1397], [8, -19, 1398],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.2, 8.4, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let x = -18; x <= 18; x += 4.5) {
      if (Math.abs(x) < 4) continue;
      mbIron.addLathe(x, 0.16, 20.6, [[0.16, 0.0], [0.10, 4.4], [0.16, 4.6]], 12, colDark, { groundY: 0.16 });
      mbGlow.addSphere(x, 5.0, 20.6, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L139_Root", children: childNodes, isRoot: true, extras: { shardId: "L139", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L139", title: "Templo de San Felipe Neri Cantera Dorada", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L139_templo_de_san_felipe_neri_cantera_dorada.glb", builderScript: "build_L139.mjs",
    lat: 20.6788, lon: -103.3496, catedralOffsetM: [-218.3, 0.0, -230.3], yawDeg: 0.0,
    dimensionsM: { widthX: 38.0, heightY: 30.0, depthZ: 44.0 }, uiAccentHex: "#D8914E",
    parts: ["L139_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L139_templo_de_san_felipe_neri_cantera_dorada.glb:", JSON.stringify(stats));
}

buildTemploSanFelipeNeri();
