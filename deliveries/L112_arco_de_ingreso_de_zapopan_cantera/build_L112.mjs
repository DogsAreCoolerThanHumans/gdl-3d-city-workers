#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L112 — Arco de Ingreso de Zapopan Cantera
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L112_arco_de_ingreso_de_zapopan_cantera.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildArcoDeZapopan() {
  const scene = new GltfSceneBuilder("L112_Arco_de_Ingreso_de_Zapopan_Cantera");

  const matCantera = scene.addMaterial("Cantera_Dorada_ArcoZapopan_L112", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.76 });
  const matBronze = scene.addMaterial("Escudo_Bronce_Zapopan_L112", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.26 });
  const matIron = scene.addMaterial("Faroles_Andador_L112", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matBot = scene.addMaterial("Laureles_Andador_L112", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Reflectores_Arco_Ambar_L112", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.56, 0.12] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Iconic 20m Golden-Cantera Arco de Ingreso de Zapopan (Av. Hidalgo & Andador 20 de Noviembre): 28 x 22 x 16 m!

  // 1. Plaza_Plinth_And_Steps (Grounded 0.16m raised Andador 20 de Noviembre stone promenade apron + pier plinths!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matCantera, "arco_zapopan_plinth_apron");
    mb.addBox(0, 0.08, 0, 28.0, 0.16, 16.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.18, 0, 24.0, 0.08, 12.0, colIvory, { groundY: 0.16 });
    for (const sx of [-9.4, -4.6, 4.6, 9.4]) mb.addBox(sx, 0.82, 0, 3.2, 1.32, 4.4, colWarmStone, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Monumental 20m Carved Cantera Triumphal Archway — Central Grand Arch + Twin Flanking Pedestrian Portals!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matCantera, "arco_zapopan_monumental_piers");
    // Four heavy ashlar stone piers flanking the central grand portal & two side pedestrian portals
    for (const sx of [-9.4, 9.4]) mb.addBox(sx, 6.2, 0, 2.4, 9.8, 3.6, colCantera, { groundY: 1.4 });
    for (const sx of [-4.6, 4.6]) mb.addBox(sx, 7.6, 0, 2.8, 12.6, 4.0, colCantera, { groundY: 1.4 });
    // Central grand entablature attic block (Y = 13.8 -> 18.8 m!)
    mb.addBox(0, 16.2, 0, 13.2, 5.2, 4.0, colWarmStone, { groundY: 13.6 });
    // Flanking lower wing attic blocks above side portals
    for (const sx of [-7.0, 7.0]) mb.addBox(sx, 11.4, 0, 5.6, 2.6, 3.6, colCantera, { groundY: 10.0 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Carved Semicircular Central & Side Archivolts + 16 Fluted Engaged Corinthian Columns!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mb = grp.addPrimitive(matCantera, "arco_zapopan_arches_and_columns");
    // Grand central semicircular carved stone arch (width 6.8m, height 12.8m) + twin flanking arches!
    mb.addArch(0, 1.4, 0, 6.8, 12.2, 4.15, 0.96, 32, colIvory, { keystone: true, groundY: 1.4 });
    for (const sx of [-7.0, 7.0]) mb.addArch(sx, 1.4, 0, 3.2, 8.2, 3.72, 0.64, 24, colIvory, { keystone: true, groundY: 1.4 });
    // 16 Richly fluted paired engaged Classical columns on both Front (+2.15 Z) & Rear (-2.15 Z) faces!
    for (const sz of [-2.15, 2.15]) {
      for (const sx of [-10.2, -8.6, -5.6, -3.6, 3.6, 5.6, 8.6, 10.2]) {
        const colH = Math.abs(sx) < 6.5 ? 11.8 : 8.6;
        mb.addCylinder(sx, 1.4, sz, 0.36, 0.30, colH, 32, colIvory, { flutes: 16, fluteDepth: 0.08, rings: 8, groundY: 1.4 });
        mb.addLathe(sx, 1.4 + colH, sz, [[0.32, 0.0], [0.48, 0.38], [0.54, 0.62]], 28, colWarmStone, { groundY: 1.4 + colH });
      }
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Carved Bronze Coat-of-Arms of Zapopan Medallion & Recessed Relief Frieze Plaques on Attic!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbBronze = grp.addPrimitive(matBronze, "zapopan_coat_of_arms_and_frieze");
    for (const sz of [-2.08, 2.08]) {
      mbBronze.addRing(0, 16.4, sz, 1.15, 1.55, 0.22, 32, colAmber, { groundY: 15.0 });
      mbBronze.addSphere(0, 16.4, sz, 0.96, 1.15, 0.16, 18, 24, colWarmStone, { groundY: 15.0 });
      for (const sx of [-4.2, 4.2]) mbBronze.addBox(sx, 16.4, sz, 2.8, 1.85, 0.18, colTerra, { groundY: 15.2 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Stepped Classicist Entablature Cornices + Sculpted Stone Acroteria & Balustrade!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matCantera, "arco_zapopan_cornices");
    mb.addCorniceProfile(0, 13.4, 0, 0, 0.92, null, colIvory, { wrapRect: [13.8, 4.8], height: 0.98, groundY: 13.0 });
    mb.addCorniceProfile(0, 18.6, 0, 0, 0.85, null, colIvory, { wrapRect: [13.6, 4.6], height: 0.92, groundY: 18.2 });
    for (const sx of [-7.0, 7.0]) mb.addCorniceProfile(sx, 12.6, 0, 0, 0.65, null, colIvory, { wrapRect: [6.0, 4.2], height: 0.72, groundY: 12.2 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic Sculpted Zapopan Stone Crest Pediment + 6 Carved Classical Stone Finial Urns crowning Y = 21.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mb = grp.addPrimitive(matCantera, "arco_zapopan_pediment_and_urns");
    // Sculpted scrolled stone attic crest medallion crowning central arch (Y = 19.2 -> 21.8 m)
    mb.addLathe(0, 19.2, 0, [[3.6, 0.0], [2.4, 1.0], [1.1, 1.9], [0.22, 2.4], [0.0, 2.65]], 20, colIvory, { groundY: 19.0 });
    // 6 Ornate lathe-turned classical Zapopan stone urns crowning piers & attic corners!
    for (const [ux, uy, uz] of [
      [-5.6, 19.2, 0], [5.6, 19.2, 0],
      [-9.4, 13.2, 0], [9.4, 13.2, 0],
      [-7.0, 13.2, 0], [7.0, 13.2, 0],
    ]) {
      mb.addLathe(ux, uy, uz, [[0.48, 0.0], [0.28, 0.48], [0.56, 1.05], [0.36, 1.65], [0.18, 2.05], [0.0, 2.35]], 22, colIvory, { groundY: uy });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Andador 20 de Noviembre corner laurels, stone bollards, colonial lanterns & warm architectural uplights!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "andador_corner_trees");
    const mbIron = grp.addPrimitive(matIron, "andador_lanterns_and_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "arco_zapopan_amber_uplights");

    for (const [tx, tz, sd] of [
      [-11.8, 5.4, 1121], [11.8, 5.4, 1122], [-11.8, -5.4, 1123], [11.8, -5.4, 1124],
      [-7.0, 6.2, 1125], [7.0, 6.2, 1126], [-7.0, -6.2, 1127], [7.0, -6.2, 1128],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 2, 0.75, 6.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (const sz of [-6.2, 6.2]) {
      for (const lx of [-8.8, -4.4, 4.4, 8.8]) {
        mbIron.addLathe(lx, 0.16, sz, [[0.16, 0.0], [0.10, 4.2], [0.16, 4.4]], 14, colDark, { groundY: 0.16 });
        mbGlow.addSphere(lx, 4.78, sz, 0.20, 0.24, 0.20, 12, 14, colAmber, { groundY: 4.2, aoStrength: 0.04 });
      }
      for (const sx of [-9.4, -4.6, 4.6, 9.4]) mbGlow.addCylinder(sx, 0.24, sz * 0.45, 0.18, 0.16, 0.24, 12, colOrange, { groundY: 0.2, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L112_Root", children: childNodes, isRoot: true, extras: { shardId: "L112", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L112", title: "Arco de Ingreso de Zapopan Cantera", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L112_arco_de_ingreso_de_zapopan_cantera.glb", builderScript: "build_L112.mjs",
    lat: 20.7204, lon: -103.3872, catedralOffsetM: [-4127.4, 0.0, -4836.0], yawDeg: 88.0,
    dimensionsM: { widthX: 28.0, heightY: 22.0, depthZ: 16.0 }, uiAccentHex: "#FF6B00",
    parts: ["L112_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L112_arco_de_ingreso_de_zapopan_cantera.glb:", JSON.stringify(stats));
}

buildArcoDeZapopan();
