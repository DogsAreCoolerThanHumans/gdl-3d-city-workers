#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L126 — Parroquia San Pedro Apóstol Tlaquepaque
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L126_parroquia_san_pedro_apostol_tlaquepaque.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildParroquiaSanPedroTlaquepaque() {
  const scene = new GltfSceneBuilder("L126_Parroquia_San_Pedro_Apostol_Tlaquepaque");

  const matStone = scene.addMaterial("Cantera_Ocre_SanPedro_L126", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTile = scene.addMaterial("Cupula_Barro_Tlaquepaque_L126", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.12, roughnessFactor: 0.34 });
  const matIron = scene.addMaterial("Herreria_Atrio_L126", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matBot = scene.addMaterial("Laureles_Jardin_L126", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Y_Vitrales_Ambar_L126", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colOchre = hexToLinear("#E6C79C");
  const colTerra = hexToLinear("#C8643C");
  const colCrimson = hexToLinear("#9E3B2B");
  const colDark = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#F4EBDC");

  const childNodes = [];
  // Iconic 1813 Parroquia de San Pedro Apóstol in Tlaquepaque (Roman-Baroque-Byzantine eclectic facade & lofty bell tower): 42 x 34 x 48 m!

  // 1. Plaza_Plinth_And_Steps (0.16m raised Tlaquepaque stone atrium & broad front stairway!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matStone, "sanpedro_atrio_steps");
    mb.addBox(0, 0.08, 0, 42.0, 0.16, 48.0, colOchre, { groundY: 0.0 });
    mb.addBox(0, 0.40, -3.0, 32.0, 0.48, 36.0, colIvory, { groundY: 0.16 });
    for (let s = 0; s < 5; s++) mb.addBox(0, 0.22 + s * 0.12, 17.5 - s * 0.52, 18.0, 0.12, 0.56, colIvory, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Latin-cross ochre-terracotta stone nave + iconic towering single 33.8m Tlaquepaque belfry!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStone, "sanpedro_nave_and_belfry");
    mb.addBox(0, 7.8, -4.5, 17.6, 14.4, 30.0, colOchre, { groundY: 0.64 });
    mb.addBox(0, 7.4, -7.5, 26.0, 13.6, 11.0, colTerra, { groundY: 0.64 });
    // Iconic soaring single bell tower on East corner (+10.8 X, +8.2 Z, rising to Y = 33.8 m!)
    mb.addBox(10.8, 9.2, 8.2, 6.6, 17.0, 6.6, colTerra, { groundY: 0.64 });
    mb.addCylinder(10.8, 17.7, 8.2, 2.9, 2.7, 7.2, 8, colIvory, { phase: Math.PI / 8, groundY: 17.7 });
    mb.addCylinder(10.8, 24.9, 8.2, 2.2, 2.0, 4.8, 8, colOchre, { phase: Math.PI / 8, groundY: 24.9 });
    mb.addLathe(10.8, 29.7, 8.2, [[2.0, 0.0], [1.7, 1.4], [0.6, 2.8], [0.14, 3.6], [0.0, 4.1]], 18, colCrimson, { groundY: 29.7 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Eclectic Neoclassical-Baroque 3-bay arched atrium portico & pedimented frontispiece!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mb = grp.addPrimitive(matStone, "sanpedro_sculpted_portico");
    mb.addArch(0, 0.64, 10.6, 5.8, 6.8, 1.35, 0.76, 22, colIvory, { keystone: true, groundY: 0.64 });
    for (const sx of [-6.4, -4.2, 4.2, 6.4]) {
      mb.addCylinder(sx, 0.64, 10.9, 0.36, 0.32, 7.6, 20, colIvory, { flutes: 14, fluteDepth: 0.08, groundY: 0.64 });
      mb.addCylinder(sx * 0.88, 8.4, 10.85, 0.30, 0.26, 6.2, 18, colOchre, { flutes: 12, fluteDepth: 0.08, groundY: 8.4 });
    }
    mb.addLathe(0, 14.8, 10.8, [[6.0, 0.0], [4.2, 2.0], [1.8, 3.8], [0.0, 4.8]], 14, colIvory, { groundY: 14.8 });
    for (const bz of [-16, -10, -2, 4]) {
      for (const sx of [-9.6, 9.6]) mb.addBox(sx, 6.4, bz, 1.6, 11.6, 1.2, colTerra, { groundY: 0.64 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlow = grp.addPrimitive(matGlow, "sanpedro_choir_and_nave_glow");
    mbGlow.addCylinder(0, 10.6, 10.75, 1.72, 1.72, 0.14, 24, colAmber, { groundY: 9.0, aoStrength: 0.04 });
    for (const bz of [-13, -4, 2]) {
      for (const sx of [-8.9, 8.9]) mbGlow.addBox(sx, 9.8, bz, 0.12, 3.2, 1.5, colAmber, { groundY: 8.0, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "sanpedro_cornices");
    mb.addCorniceProfile(0, 14.6, -4.5, 0, 0.82, null, colIvory, { wrapRect: [18.4, 30.8], height: 0.88, groundY: 14.2 });
    mb.addCorniceProfile(10.8, 17.4, 8.2, 0, 0.68, null, colIvory, { wrapRect: [7.2, 7.2], height: 0.74, groundY: 17.0 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Tiled Baroque-Byzantine crossing dome & lantern!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSt = grp.addPrimitive(matStone, "sanpedro_crossing_drum");
    const mbTile = grp.addPrimitive(matTile, "sanpedro_tiled_cupola");
    const mbIron = grp.addPrimitive(matIron, "sanpedro_iron_cross");

    mbSt.addCylinder(0, 15.0, -7.5, 5.6, 5.6, 4.2, 12, colIvory, { groundY: 15.0 });
    mbTile.addLathe(0, 19.2, -7.5, [[5.6, 0.0], [5.2, 2.0], [3.6, 4.2], [1.4, 5.6], [0.0, 6.2]], 36, colTerra, { groundY: 19.0 });
    mbSt.addCylinder(0, 25.0, -7.5, 1.3, 1.2, 2.2, 12, colIvory, { groundY: 24.8 });
    mbTile.addLathe(0, 27.2, -7.5, [[1.3, 0.0], [0.8, 0.9], [0.0, 1.4]], 16, colJade, { groundY: 27.0 });
    mbIron.addBox(0, 29.2, -7.5, 0.14, 1.4, 0.14, colDark, { groundY: 28.5 });
    mbIron.addBox(0, 29.4, -7.5, 0.85, 0.14, 0.14, colDark, { groundY: 28.5 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "sanpedro_atrio_trees");
    const mbIron = grp.addPrimitive(matIron, "sanpedro_lanterns");
    const mbGlow = grp.addPrimitive(matGlow, "sanpedro_lantern_globes");

    for (const [tx, tz, sd] of [
      [-16, 19, 1261], [16, 19, 1262], [-16, 8, 1263], [16, 8, 1264],
      [-17, -6, 1265], [17, -6, 1266], [-17, -18, 1267], [17, -18, 1268],
      [-8, -21, 1269], [8, -21, 1270],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.3, 8.8, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (const [lx, lz] of [[-11, 15], [11, 15], [-11, 22], [11, 22], [-5, 22], [5, 22]]) {
      mbIron.addLathe(lx, 0.16, lz, [[0.18, 0.0], [0.10, 4.4], [0.18, 4.6]], 12, colDark, { groundY: 0.16 });
      mbGlow.addSphere(lx, 5.0, lz, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L126_Root", children: childNodes, isRoot: true, extras: { shardId: "L126", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L126", title: "Parroquia San Pedro Apostol Tlaquepaque", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L126_parroquia_san_pedro_apostol_tlaquepaque.glb", builderScript: "build_L126.mjs",
    lat: 20.6408, lon: -103.3118, catedralOffsetM: [3711.6, 0.0, 3976.9], yawDeg: 0.0,
    dimensionsM: { widthX: 42.0, heightY: 34.0, depthZ: 48.0 }, uiAccentHex: "#D8914E",
    parts: ["L126_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L126_parroquia_san_pedro_apostol_tlaquepaque.glb:", JSON.stringify(stats));
}

buildParroquiaSanPedroTlaquepaque();
