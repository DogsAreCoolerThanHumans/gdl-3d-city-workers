#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L111 — Basílica de Zapopan Torres y Atrio Principal
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L111_basilica_de_zapopan_torres_y_atrio_principal.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildBasilicaDeZapopan() {
  const scene = new GltfSceneBuilder("L111_Basilica_de_Zapopan_Torres_y_Atrio_Principal");

  const matCantera = scene.addMaterial("Cantera_Basilica_Zapopan_L111", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTile = scene.addMaterial("Talavera_Cupula_Zapopan_L111", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.30 });
  const matIron = scene.addMaterial("Herreria_Atrio_Zapopan_L111", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matBot = scene.addMaterial("Laureles_Atrio_Zapopan_L111", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Basilica_Ambar_L111", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCantera = hexToLinear("#DFC5A2");
  const colGoldStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Legendary 1690–1730 Basílica de Nuestra Señora de Zapopan (Twin Baroque Bell Towers, Talavera Dome & Monumental Atrio): 56 x 42 x 62 m!

  // 1. Plaza_Plinth_And_Steps (Monumental Zapopan Atrio stone forecourt + wide stepped entrance stairway!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matCantera, "basilica_atrio_plinth_steps");
    mb.addBox(0, 0.08, 0, 56.0, 0.16, 62.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.44, -8.0, 44.0, 0.56, 40.0, colIvory, { groundY: 0.16 });
    for (let s = 0; s < 5; s++) mb.addBox(0, 0.24 + s * 0.12, 14.5 - s * 0.52, 24.0, 0.12, 0.56, colIvory, { groundY: 0.16 });
    // Iconic sculpted Franciscan atrium stone cross monument centered on the grand Atrio (+22.0 Z)
    mb.addBox(0, 1.0, 22.0, 3.2, 1.65, 3.2, colGoldStone, { groundY: 0.16 });
    mb.addBox(0, 3.6, 22.0, 0.55, 3.8, 0.55, colIvory, { groundY: 1.8 });
    mb.addBox(0, 4.4, 22.0, 2.2, 0.52, 0.52, colIvory, { groundY: 3.8 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Latin-cross vaulted basilica nave + flanking monastery cloister wings + TWIN 41.8m Baroque Bell Towers!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matCantera, "basilica_nave_and_twin_towers");

    mb.addBox(0, 8.2, -9.5, 19.0, 15.0, 34.0, colCantera, { groundY: 0.72 });
    mb.addBox(0, 7.6, -12.5, 32.0, 13.8, 12.0, colGoldStone, { groundY: 0.72 }); // Transept
    // Flanking Franciscan Convent cloister wings
    for (const sx of [-20.5, 20.5]) mb.addBox(sx, 5.2, -6.5, 9.0, 9.0, 26.0, colCantera, { groundY: 0.72 });
    // TWIN Iconic Zapopan Baroque Bell Towers at X = ±11.2, Z = +6.5 rising to Y = 41.8 m!
    for (const sx of [-11.2, 11.2]) {
      mb.addBox(sx, 9.8, 6.5, 7.2, 18.2, 7.2, colGoldStone, { groundY: 0.72 });
      mb.addCylinder(sx, 18.9, 6.5, 3.3, 3.1, 8.2, 8, colIvory, { phase: Math.PI / 8, groundY: 18.9 });
      mb.addCylinder(sx, 27.1, 6.5, 2.5, 2.3, 6.2, 8, colCantera, { phase: Math.PI / 8, groundY: 27.1 });
      mb.addLathe(sx, 33.3, 6.5, [[2.3, 0.0], [2.1, 1.8], [1.4, 3.8], [0.45, 5.4], [0.14, 7.2], [0.0, 8.4]], 24, colTerra, { groundY: 33.3 });
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Plateresque/Baroque Zapopan sculpted retablo frontispiece + twin arched atrium portals!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mb = grp.addPrimitive(matCantera, "basilica_plateresque_retablo");
    mb.addArch(0, 0.72, 7.6, 6.2, 7.2, 1.45, 0.78, 24, colIvory, { keystone: true, groundY: 0.72 });
    for (const sx of [-6.4, -4.2, 4.2, 6.4]) {
      mb.addCylinder(sx, 0.72, 7.9, 0.38, 0.34, 8.2, 20, colGoldStone, { flutes: 14, fluteDepth: 0.08, groundY: 0.72 });
      mb.addCylinder(sx * 0.88, 9.0, 7.85, 0.32, 0.28, 7.0, 18, colIvory, { flutes: 12, fluteDepth: 0.08, groundY: 9.0 });
    }
    mb.addLathe(0, 16.0, 7.8, [[6.4, 0.0], [4.6, 2.2], [2.2, 4.4], [0.0, 5.8]], 14, colIvory, { groundY: 16.0 });
    // Iconic sculpted Zapopan Atrio perimeter balustrade arches along South edge (+29.5 Z)!
    mb.addArcadeRow(-16.5, 0.16, 29.5, 4, 4.8, 4.2, 0.85, 0.56, colCantera, { segs: 14, groundY: 0.16 });
    mb.addArcadeRow(16.5, 0.16, 29.5, 4, 4.8, 4.2, 0.85, 0.56, colCantera, { segs: 14, groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Choir oculus window, belfry arches & warm interior stained glass!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlow = grp.addPrimitive(matGlow, "basilica_choir_and_belfry_glow");
    mbGlow.addCylinder(0, 11.4, 7.75, 1.85, 1.85, 0.14, 28, colAmber, { groundY: 9.5, aoStrength: 0.04 });
    for (const sx of [-11.2, 11.2]) {
      for (let k = 0; k < 4; k++) {
        const a = (TAU * k) / 4;
        mbGlow.addBox(sx + 2.9 * Math.cos(a), 22.8, 6.5 + 2.9 * Math.sin(a), 1.4, 3.6, 0.16, colAmber, { yaw: -a + Math.PI * 0.5, groundY: 20.0, aoStrength: 0.08 });
      }
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matCantera, "basilica_cornices_and_urns");
    mb.addCorniceProfile(0, 15.4, -9.5, 0, 0.88, null, colIvory, { wrapRect: [19.8, 34.8], height: 0.96, groundY: 15.0 });
    for (const sx of [-11.2, 11.2]) mb.addCorniceProfile(sx, 18.6, 6.5, 0, 0.72, null, colIvory, { wrapRect: [7.8, 7.8], height: 0.78, groundY: 18.2 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Monumental glazed golden-amber & jade Talavera crossing cupola with lantern & cross!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSt = grp.addPrimitive(matCantera, "basilica_crossing_drum");
    const mbTile = grp.addPrimitive(matTile, "basilica_talavera_dome");
    const mbIron = grp.addPrimitive(matIron, "basilica_wrought_crosses");

    mbSt.addCylinder(0, 15.6, -12.5, 6.8, 6.8, 4.8, 12, colIvory, { groundY: 15.6 });
    mbTile.addLathe(0, 20.4, -12.5, [[6.8, 0.0], [6.4, 2.4], [4.6, 5.2], [1.8, 7.2], [0.0, 7.8]], 36, colAmber, { groundY: 20.0 });
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      mbSt.addTube([[6.8 * Math.cos(a), 20.4, -12.5 + 6.8 * Math.sin(a)], [4.6 * Math.cos(a), 25.6, -12.5 + 4.6 * Math.sin(a)], [1.0 * Math.cos(a), 28.0, -12.5 + 1.0 * Math.sin(a)]], 0.18, 10, colIvory, { groundY: 20.0 });
    }
    mbSt.addCylinder(0, 27.8, -12.5, 1.55, 1.45, 2.8, 12, colIvory, { groundY: 27.5 });
    mbTile.addLathe(0, 30.6, -12.5, [[1.55, 0.0], [0.9, 1.1], [0.0, 1.7]], 18, colJade, { groundY: 30.0 });
    for (const [cx, cy, cz] of [[0, 33.0, -12.5], [-11.2, 41.2, 6.5], [11.2, 41.2, 6.5]]) {
      mbIron.addBox(cx, cy, cz, 0.16, 1.6, 0.16, colDark, { groundY: cy - 1.0 });
      mbIron.addBox(cx, cy + 0.3, cz, 0.95, 0.16, 0.16, colDark, { groundY: cy - 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Shaded Plaza de las Américas Zapopan trees & colonial wrought-iron lanterns!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "basilica_atrio_trees");
    const mbIron = grp.addPrimitive(matIron, "basilica_colonial_lanterns");
    const mbGlow = grp.addPrimitive(matGlow, "basilica_lantern_globes");

    for (const [tx, tz, sd] of [
      [-22, 22, 1111], [22, 22, 1112], [-22, 12, 1113], [22, 12, 1114],
      [-24, -18, 1115], [24, -18, 1116], [-12, -28, 1117], [12, -28, 1118],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.4, 9.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (const [lx, lz] of [[-12, 16], [12, 16], [-12, 24], [12, 24], [-6, 28], [6, 28]]) {
      mbIron.addLathe(lx, 0.16, lz, [[0.18, 0.0], [0.10, 4.6], [0.18, 4.8]], 12, colDark, { groundY: 0.16 });
      mbGlow.addSphere(lx, 5.2, lz, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L111_Root", children: childNodes, isRoot: true, extras: { shardId: "L111", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L111", title: "Basilica de Zapopan Torres y Atrio Principal", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L111_basilica_de_zapopan_torres_y_atrio_principal.glb", builderScript: "build_L111.mjs",
    lat: 20.7212, lon: -103.3916, catedralOffsetM: [-4584.9, 0.0, -4924.6], yawDeg: 0.0,
    dimensionsM: { widthX: 56.0, heightY: 42.0, depthZ: 62.0 }, uiAccentHex: "#2D6A4F",
    parts: ["L111_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L111_basilica_de_zapopan_torres_y_atrio_principal.glb:", JSON.stringify(stats));
}

buildBasilicaDeZapopan();
