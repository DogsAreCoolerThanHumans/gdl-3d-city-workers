#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L32 — Templo de San Francisco de Asís y Plaza
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L32_templo_san_francisco_de_asis.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function addTwistedCol(mb, cx, y0, cz, r, h, rgba, capRgba) {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20, a = t * 3.5 * TAU;
    pts.push([cx + r * 0.30 * Math.cos(a), y0 + 0.3 + (h - 0.65) * t, cz + r * 0.30 * Math.sin(a)]);
  }
  mb.addTube(pts, r * 0.88, 12, rgba, { groundY: y0 });
  mb.addLathe(cx, y0 + h - 0.35, cz, [[r * 0.8, 0.0], [r * 1.35, 0.32]], 14, capRgba, { groundY: y0 });
}

function buildSanFrancisco() {
  const scene = new GltfSceneBuilder("L32_Templo_De_San_Francisco_De_Asis");

  const matStone = scene.addMaterial("Cantera_1692_SanFrancisco", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matCarved = scene.addMaterial("Retablo_Labrado_SanFrancisco", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matTile = scene.addMaterial("Cupula_Azulejo_SanFrancisco", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.24 });
  const matBronze = scene.addMaterial("Bronce_Campanas_SanFrancisco", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.30 });
  const matBot = scene.addMaterial("Jardin_SanFrancisco_Arboles", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Jardin_SanFrancisco", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colStone = hexToLinear("#D9B796");
  const colWarm = hexToLinear("#C4976C");
  const colIvory = hexToLinear("#E6D2B5");
  const colBronze = hexToLinear("#8F6340");
  const colGreen = hexToLinear("#3D6E39");
  const colGold = hexToLinear("#E8B73F");
  const colDark = hexToLinear("#3A322C");

  const childNodes = [];
  // Dimensions: 52 x 68 m (-26..+26 X, -34..+34 Z), heightY = 41.8 m

  // 1. Jardin_Atrium_And_Fountain (52 x 68 m shaded Jardín San Francisco + baroque stone fountain!)
  {
    const grp = scene.createMeshGroup("Jardin_Atrium_And_Fountain");
    const mbStone = grp.addPrimitive(matStone, "jardin_atrium_plaza_fountain");
    const mbBot = grp.addPrimitive(matBot, "jardin_sanfrancisco_trees");

    mbStone.addBox(0, 0.15, 0, 52.0, 0.30, 68.0, colWarm, { groundY: 0.0, aoStrength: 0.26 });
    mbStone.addBox(0, 0.56, -8.0, 28.0, 0.52, 44.0, colStone, { groundY: 0.0 });
    // Sculpted colonial stone fountain centered in Jardín San Francisco forecourt (Z = +24.0 m)
    mbStone.addLathe(0, 0.30, 24.0, [[4.6, 0.0], [4.6, 0.78], [4.1, 0.78], [4.1, 0.28], [0.95, 0.28], [0.75, 1.85], [2.1, 2.15], [0.55, 2.25], [0.35, 3.45], [0.0, 3.65]], 24, colIvory, { groundY: 0.30 });
    // Lush mature Jardín San Francisco laurel & tabachin groves flanking the plaza!
    for (const [gx, gz, sd] of [
      [-18, 28, 3201], [18, 28, 3202], [-18, 18, 3203], [18, 18, 3204],
      [-18, 8, 3205], [18, 8, 3206], [-20, -6, 3207], [20, -6, 3208],
      [-20, -18, 3209], [20, -18, 3210],
    ]) {
      mbBot.addTreeCluster(gx, 0.30, gz, 2, 2.2, 8.8, colDark, colGreen, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 14 });
    }
    childNodes.push(scene.addNode({ name: "Jardin_Atrium_And_Fountain", mesh: grp.index }));
  }

  // 2. Three_Level_Baroque_Retablo (1692 Three-level sculpted Baroque stone retablo facade!)
  {
    const grp = scene.createMeshGroup("Three_Level_Baroque_Retablo");
    const mbCarved = grp.addPrimitive(matCarved, "three_level_baroque_retablo");
    const mbDoor = grp.addPrimitive(matBronze, "franciscan_main_doors");

    const fz = 13.5, baseY = 0.82;
    mbCarved.addBox(0, baseY + 10.6, fz, 18.8, 21.2, 2.0, colStone, { groundY: baseY });
    mbCarved.addArch(0, baseY, fz + 0.6, 5.4, 6.4, 1.3, 0.65, 18, colIvory, { keystone: true, groundY: baseY });
    mbDoor.addBox(0, baseY + 2.4, fz - 0.1, 3.8, 4.8, 0.28, colDark, { groundY: baseY });
    // Three horizontal carved Baroque entablature cornices + scalloped crest pediment (Y = 22.0..26.5 m)
    for (const cy of [7.2, 14.2, 21.2]) mbCarved.addCorniceProfile(0, baseY + cy, fz + 0.3, 19.6, 0.78, null, colIvory, { height: 0.72, zOffset: 0.9, groundY: baseY + cy });
    mbCarved.addBox(0, baseY + 23.4, fz + 0.2, 9.4, 3.6, 1.4, colIvory, { groundY: baseY + 21.5 });
    for (const sx of [-1, 1]) mbCarved.addTube([[sx * 4.5, baseY + 25.0, fz + 0.5], [sx * 6.8, baseY + 22.8, fz + 0.5], [sx * 8.8, baseY + 21.6, fz + 0.5]], 0.45, 10, colIvory, { groundY: 21.0 });
    childNodes.push(scene.addNode({ name: "Three_Level_Baroque_Retablo", mesh: grp.index }));
  }

  // 3. Twisted_Columns_And_Niches (18 Spiraled Baroque Solomonic columns + 6 carved saint niches!)
  {
    const grp = scene.createMeshGroup("Twisted_Columns_And_Niches");
    const mbCarved = grp.addPrimitive(matCarved, "retablo_twisted_columns_niches");
    const fz = 14.75, baseY = 0.82;
    for (const [tierY, h] of [[baseY, 6.8], [baseY + 7.6, 6.4], [baseY + 14.8, 6.0]]) {
      for (const cx of [-6.8, -4.2, -3.0, 3.0, 4.2, 6.8]) {
        addTwistedCol(mbCarved, cx, tierY, fz, 0.28, h, colStone, colIvory);
      }
      for (const nx of [-5.5, 5.5]) {
        mbCarved.addArch(nx, tierY + 1.2, fz - 0.1, 1.9, 3.2, 0.45, 0.24, 12, colIvory, { groundY: tierY });
        mbCarved.addLathe(nx, tierY + 1.4, fz - 0.1, [[0.32, 0.0], [0.26, 1.0], [0.20, 1.75], [0.14, 2.15]], 12, colWarm, { groundY: tierY });
      }
    }
    childNodes.push(scene.addNode({ name: "Twisted_Columns_And_Niches", mesh: grp.index }));
  }

  // 4. Tall_Northern_Belfry_Tower (Towering 41.8 m single northern Baroque belfry!)
  {
    const grp = scene.createMeshGroup("Tall_Northern_Belfry_Tower");
    const mbStone = grp.addPrimitive(matStone, "northern_belfry_tower");
    const mbBronze = grp.addPrimitive(matBronze, "belfry_cast_bells");

    const tx = -9.8, tz = 11.8, baseY = 0.82;
    mbStone.addBox(tx, baseY + 11.2, tz, 6.6, 22.4, 6.6, colStone, { groundY: baseY });
    mbStone.addCorniceProfile(tx, baseY + 22.0, tz, 0, 0.68, null, colIvory, { wrapRect: [7.0, 7.0], height: 0.72, groundY: 22.0 });
    // Tier 1 wide arched belfry (Y = 23.2 -> 30.2 m) + Tier 2 octagonal belfry (Y = 30.2 -> 35.8 m)
    const b1Y = baseY + 22.6;
    for (const [dx, dz, yaw] of [[0, 2.9, 0], [0, -2.9, Math.PI], [2.9, 0, Math.PI * 0.5], [-2.9, 0, -Math.PI * 0.5]]) {
      mbStone.addArch(tx + dx, b1Y, tz + dz, 5.8, 6.8, 0.85, 0.78, 16, colIvory, { yaw, groundY: b1Y });
    }
    mbBronze.addLathe(tx, b1Y + 2.4, tz, [[1.05, 0.0], [0.85, 0.45], [0.55, 1.35], [0.38, 2.1], [0.12, 2.35]], 20, colBronze, { groundY: b1Y + 2.0 });
    const b2Y = b1Y + 7.0;
    mbStone.addCylinder(tx, b2Y, tz, 2.85, 2.75, 5.4, 8, colIvory, { phase: Math.PI / 8, groundY: b2Y });
    childNodes.push(scene.addNode({ name: "Tall_Northern_Belfry_Tower", mesh: grp.index }));
  }

  // 5. Tiled_Cupola_And_Cross (Tower tiled cupola + crossing nave cupola!)
  {
    const grp = scene.createMeshGroup("Tiled_Cupola_And_Cross");
    const mbTile = grp.addPrimitive(matTile, "sanfrancisco_tiled_cupolas");
    const mbBronze = grp.addPrimitive(matBronze, "sanfrancisco_crosses");

    // Belfry tower tiled cupola & wrought-iron cross rising cleanly to Y = 41.8 m!
    const tx = -9.8, tz = 11.8, tY = 35.8;
    mbTile.addLathe(tx, tY, tz, [[2.95, 0.0], [2.45, 1.3], [1.45, 2.7], [0.45, 3.8], [0.08, 4.35]], 24, colGold, { groundY: tY });
    mbBronze.addCylinder(tx, tY + 4.2, tz, 0.07, 0.05, 1.85, 10, colGold, { groundY: tY + 4.0 });
    mbBronze.addBox(tx, tY + 5.4, tz, 1.15, 0.14, 0.14, colGold, { groundY: tY + 4.0 });
    // Nave crossing octagonal dome cupola at Z = -12 m
    mbTile.addCylinder(0, 17.6, -12.0, 6.0, 5.9, 4.8, 8, colIvory, { phase: Math.PI / 8, groundY: 17.5 });
    mbTile.addLathe(0, 22.4, -12.0, [[5.8, 0.0], [4.6, 2.6], [2.4, 4.6], [0.4, 5.8], [0.0, 6.2]], 24, colGold, { groundY: 22.0 });
    childNodes.push(scene.addNode({ name: "Tiled_Cupola_And_Cross", mesh: grp.index }));
  }

  // 6. Buttressed_Stone_Nave
  {
    const grp = scene.createMeshGroup("Buttressed_Stone_Nave");
    const mb = grp.addPrimitive(matStone, "franciscan_buttressed_nave");
    mb.addBox(0, 9.2, -7.5, 18.4, 16.8, 42.0, colStone, { groundY: 0.82 });
    mb.addCorniceProfile(0, 17.2, -7.5, 0, 0.78, null, colIvory, { wrapRect: [19.0, 42.6], height: 0.84, groundY: 16.5 });
    for (const bz of [-24, -17, -10, -3, 4]) {
      for (const sx of [-10.0, 10.0]) mb.addBox(sx, 8.2, bz, 2.0, 14.8, 1.65, colWarm, { groundY: 0.82 });
    }
    childNodes.push(scene.addNode({ name: "Buttressed_Stone_Nave", mesh: grp.index }));
  }

  // 7. Side_Portal_And_Atrium_Wall (Cloister arch remnant + low stone atrium wall!)
  {
    const grp = scene.createMeshGroup("Side_Portal_And_Atrium_Wall");
    const mb = grp.addPrimitive(matCarved, "cloister_remnant_and_side_portal");
    mb.addArcadeRow(16.5, 0.30, -2.0, 5, 4.8, 6.2, 1.25, 0.72, colIvory, { yaw: Math.PI * 0.5, segs: 14, groundY: 0.30 });
    mb.addBox(-19.5, 0.92, 32.5, 11.5, 1.24, 0.55, colStone, { groundY: 0.30 });
    mb.addBox(19.5, 0.92, 32.5, 11.5, 1.24, 0.55, colStone, { groundY: 0.30 });
    childNodes.push(scene.addNode({ name: "Side_Portal_And_Atrium_Wall", mesh: grp.index }));
  }

  // 8. Colonial_Atrium_Lanterns
  {
    const grp = scene.createMeshGroup("Colonial_Atrium_Lanterns");
    const mbBronze = grp.addPrimitive(matBronze, "sanfrancisco_lantern_posts");
    const mbGlow = grp.addPrimitive(matGlow, "sanfrancisco_lantern_globes");
    for (const [lx, lz] of [[-12, 31], [-5, 31], [5, 31], [12, 31], [-12, 19], [12, 19], [-18, 4], [18, 4]]) {
      mbBronze.addLathe(lx, 0.30, lz, [[0.22, 0.0], [0.22, 0.20], [0.14, 1.05], [0.075, 4.45], [0.18, 4.65]], 12, colDark, { groundY: 0.30 });
      mbGlow.addCylinder(lx, 4.95, lz, 0.14, 0.20, 0.46, 6, colGold, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Colonial_Atrium_Lanterns", mesh: grp.index }));
  }

  scene.addNode({ name: "SanFrancisco_Root", children: childNodes, isRoot: true, extras: { shardId: "L32", builtYear: 1692, license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L32", title: "Templo de San Francisco de Asís y Plaza", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L32_templo_san_francisco_de_asis.glb", builderScript: "build_L32.mjs",
    lat: 20.67162, lon: -103.34712, catedralOffsetM: [39.5, 0.0, 564.6], yawDeg: 0.0,
    dimensionsM: { widthX: 52.0, heightY: 42.0, depthZ: 68.0 }, uiAccentHex: "#D8914E",
    parts: ["SanFrancisco_Root", "Jardin_Atrium_And_Fountain", "Three_Level_Baroque_Retablo", "Twisted_Columns_And_Niches", "Tall_Northern_Belfry_Tower", "Tiled_Cupola_And_Cross", "Buttressed_Stone_Nave", "Side_Portal_And_Atrium_Wall", "Colonial_Atrium_Lanterns"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L32_templo_san_francisco_de_asis.glb:", JSON.stringify(stats));
}

buildSanFrancisco();
