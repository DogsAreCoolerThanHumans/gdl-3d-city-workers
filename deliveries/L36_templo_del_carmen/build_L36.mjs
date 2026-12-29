#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L36 — Templo de Nuestra Señora del Carmen
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L36_templo_del_carmen.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildTemploCarmen() {
  const scene = new GltfSceneBuilder("L36_Templo_De_Nuestra_Senora_Del_Carmen");

  const matStone = scene.addMaterial("Cantera_Carmen_Guadalajara", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matTrim = scene.addMaterial("Molduras_Marfil_Carmen", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.76 });
  const matCupola = scene.addMaterial("Cupula_Terracota_Carmen", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.62 });
  const matBronze = scene.addMaterial("Bronce_Campanas_Carmen", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.30 });
  const matBot = scene.addMaterial("Arboles_Plaza_Carmen", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Y_Vitrales_Carmen", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colStone = hexToLinear("#DFC49E");
  const colWarm = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#A66A46");
  const colDark = hexToLinear("#4A3C31");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#E6B44C");
  const colIvory = hexToLinear("#EFE2CC");

  const childNodes = [];
  // Dimensions: 42 x 54 m (-21..+21 X, -27..+27 Z), heightY = 33.8 m

  // 1. Plaza_Del_Carmen_Plinth
  {
    const grp = scene.createMeshGroup("Plaza_Del_Carmen_Plinth");
    const mb = grp.addPrimitive(matStone, "plaza_carmen_plinth");
    mb.addBox(0, 0.15, 0, 42.0, 0.30, 54.0, colWarm, { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.56, -4.0, 26.0, 0.52, 38.0, colStone, { groundY: 0.0 });
    mb.addRing(0, 0.31, 20.5, 4.4, 5.4, 0.04, 36, colTerra, { groundY: 0.30 });
    childNodes.push(scene.addNode({ name: "Plaza_Del_Carmen_Plinth", mesh: grp.index }));
  }

  // 2. Triple_Bay_Stone_Facade (Classically balanced Carmelite triple-bay stone front!)
  {
    const grp = scene.createMeshGroup("Triple_Bay_Stone_Facade");
    const mbStone = grp.addPrimitive(matStone, "triple_bay_facade_body");
    const mbTrim = grp.addPrimitive(matTrim, "facade_columns_and_frieze");

    const fz = 14.5, baseY = 0.82;
    mbStone.addBox(0, baseY + 8.4, fz, 19.6, 16.8, 1.8, colStone, { groundY: baseY });
    // 6 Paired fluted classical columns dividing the triple-bay stone facade across two tiers!
    for (const px of [-8.4, -4.4, -3.2, 3.2, 4.4, 8.4]) {
      mbTrim.addCylinder(px, baseY, fz + 1.05, 0.38, 0.34, 7.6, 20, colIvory, { flutes: 12, fluteDepth: 0.07, rings: 3, groundY: baseY });
      mbTrim.addCylinder(px, baseY + 8.2, fz + 1.05, 0.34, 0.30, 7.2, 20, colIvory, { flutes: 12, fluteDepth: 0.07, rings: 3, groundY: baseY + 8.0 });
    }
    mbTrim.addCorniceProfile(0, baseY + 7.6, fz + 0.2, 20.4, 0.72, null, colIvory, { height: 0.68, zOffset: 0.9, groundY: baseY + 7.0 });
    mbTrim.addCorniceProfile(0, baseY + 15.6, fz + 0.2, 20.8, 0.82, null, colIvory, { height: 0.82, zOffset: 0.9, groundY: baseY + 15.0 });
    // Classical triangular pediment & carved Carmelite niche statues
    mbTrim.addGabledRoof(0, baseY + 16.4, fz, 19.8, 3.6, 2.2, colIvory, { ridgeAlong: "x", groundY: baseY + 16.0 });
    for (const nx of [-6.4, 6.4]) {
      mbTrim.addArch(nx, baseY + 2.2, fz + 0.95, 2.2, 3.4, 0.45, 0.26, 12, colIvory, { groundY: baseY + 2.0 });
      mbTrim.addLathe(nx, baseY + 2.5, fz + 0.95, [[0.34, 0.0], [0.28, 1.1], [0.22, 1.85], [0.16, 2.25]], 12, colWarm, { groundY: baseY + 2.0 });
    }
    childNodes.push(scene.addNode({ name: "Triple_Bay_Stone_Facade", mesh: grp.index }));
  }

  // 3. Semicircular_Arched_Portal
  {
    const grp = scene.createMeshGroup("Semicircular_Arched_Portal");
    const mbTrim = grp.addPrimitive(matTrim, "arched_portal_surround");
    const mbDoor = grp.addPrimitive(matBronze, "carved_church_doors");
    const mbGlow = grp.addPrimitive(matGlow, "choir_window_glow");

    const fz = 15.2, baseY = 0.82;
    mbTrim.addArch(0, baseY, fz, 5.6, 6.6, 1.15, 0.62, 18, colIvory, { keystone: true, groundY: baseY });
    mbDoor.addBox(0, baseY + 2.5, fz - 0.15, 3.8, 5.0, 0.28, colDark, { groundY: baseY });
    mbGlow.addSphere(0, baseY + 11.4, fz + 0.2, 1.45, 1.85, 0.18, 10, 16, colGold, { groundY: baseY + 9.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Semicircular_Arched_Portal", mesh: grp.index }));
  }

  // 4. Single_Slender_Bell_Tower (Iconic slender 33.8 m Carmelite bell tower!)
  {
    const grp = scene.createMeshGroup("Single_Slender_Bell_Tower");
    const mbStone = grp.addPrimitive(matStone, "slender_bell_tower");
    const mbBronze = grp.addPrimitive(matBronze, "tower_bells_and_cross");

    const tx = 8.8, tz = 13.8, baseY = 0.82;
    mbStone.addBox(tx, baseY + 9.4, tz, 5.2, 18.8, 5.2, colStone, { groundY: baseY });
    mbStone.addCorniceProfile(tx, baseY + 18.4, tz, 0, 0.55, null, colIvory, { wrapRect: [5.6, 5.6], height: 0.62, groundY: 18.0 });
    // Arched belfry tier 1 (Y = 19.6 -> 25.2 m) & octagonal belfry tier 2 (Y = 25.2 -> 30.2 m)
    const b1Y = baseY + 19.0;
    for (const [dx, dz, yaw] of [[0, 2.3, 0], [0, -2.3, Math.PI], [2.3, 0, Math.PI * 0.5], [-2.3, 0, -Math.PI * 0.5]]) {
      mbStone.addArch(tx + dx, b1Y, tz + dz, 4.6, 5.4, 0.72, 0.65, 14, colIvory, { yaw, groundY: b1Y });
    }
    mbBronze.addLathe(tx, b1Y + 1.8, tz, [[0.85, 0.0], [0.68, 0.35], [0.46, 1.15], [0.32, 1.75], [0.10, 1.95]], 18, colGold, { groundY: b1Y + 1.5 });
    const b2Y = b1Y + 5.6;
    mbStone.addCylinder(tx, b2Y, tz, 2.25, 2.15, 4.2, 8, colIvory, { phase: Math.PI / 8, groundY: b2Y });
    mbStone.addLathe(tx, b2Y + 4.2, tz, [[2.35, 0.0], [1.75, 1.2], [0.85, 2.3], [0.15, 3.05]], 16, colTerra, { groundY: b2Y + 4.0 });
    mbBronze.addCylinder(tx, b2Y + 7.2, tz, 0.06, 0.04, 1.55, 8, colGold, { groundY: b2Y + 7.0 });
    mbBronze.addBox(tx, b2Y + 8.2, tz, 0.95, 0.12, 0.12, colGold, { groundY: b2Y + 7.0 });
    childNodes.push(scene.addNode({ name: "Single_Slender_Bell_Tower", mesh: grp.index }));
  }

  // 5. Octagonal_Drum_And_Cupola (Ribbed octagonal crossing cupola & lantern!)
  {
    const grp = scene.createMeshGroup("Octagonal_Drum_And_Cupola");
    const mbStone = grp.addPrimitive(matTrim, "octagonal_drum");
    const mbCup = grp.addPrimitive(matCupola, "ribbed_carmen_cupola");
    const mbGlow = grp.addPrimitive(matGlow, "drum_windows");

    const cz = -9.5, dY = 16.4;
    mbStone.addCylinder(0, dY, cz, 6.2, 6.1, 5.4, 8, colIvory, { phase: Math.PI / 8, groundY: dY });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      mbStone.addCylinder(6.35 * Math.cos(a), dY, cz + 6.35 * Math.sin(a), 0.30, 0.26, 5.4, 12, colStone, { groundY: dY });
      const aF = a + Math.PI / 8;
      mbGlow.addBox(5.9 * Math.cos(aF), dY + 2.7, cz + 5.9 * Math.sin(aF), 0.20, 2.8, 1.5, colGold, { yaw: -aF, groundY: dY, aoStrength: 0.04 });
    }
    const domeY = dY + 5.4;
    const prof = [];
    for (let i = 0; i <= 14; i++) {
      const th = (Math.PI * 0.46 * i) / 14;
      prof.push([Math.max(1.2, 5.8 * Math.cos(th)), 5.4 * Math.sin(th)]);
    }
    mbCup.addLathe(0, domeY, cz, prof, 28, colTerra, { groundY: domeY });
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      mbStone.addTube(prof.map(([r, y]) => [(r + 0.14) * Math.cos(a), domeY + y, cz + (r + 0.14) * Math.sin(a)]), 0.12, 7, colIvory, { groundY: domeY });
    }
    const lanY = domeY + 5.3;
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbStone.addCylinder(1.25 * Math.cos(a), lanY, cz + 1.25 * Math.sin(a), 0.12, 0.10, 1.8, 8, colIvory, { groundY: lanY });
    }
    mbCup.addLathe(0, lanY + 1.8, cz, [[1.5, 0.0], [0.9, 0.7], [0.0, 1.35]], 16, colTerra, { groundY: lanY + 1.5 });
    childNodes.push(scene.addNode({ name: "Octagonal_Drum_And_Cupola", mesh: grp.index }));
  }

  // 6. Buttressed_Nave_Roof
  {
    const grp = scene.createMeshGroup("Buttressed_Nave_Roof");
    const mb = grp.addPrimitive(matStone, "buttressed_nave_walls_roof");
    const baseY = 0.82;
    mb.addBox(0, baseY + 7.8, -5.0, 17.6, 15.6, 36.0, colStone, { groundY: baseY });
    mb.addGabledRoof(0, baseY + 15.6, -5.0, 18.0, 2.8, 36.2, colTerra, { groundY: 16.0 });
    for (const bz of [-20, -13, -6, 1, 8]) {
      for (const sx of [-9.6, 9.6]) mb.addBox(sx, baseY + 6.8, bz, 1.8, 13.6, 1.5, colWarm, { groundY: baseY });
    }
    childNodes.push(scene.addNode({ name: "Buttressed_Nave_Roof", mesh: grp.index }));
  }

  // 7. Atrium_Steps_And_Planters (Stepped forecourt + flowering Plaza del Carmen trees!)
  {
    const grp = scene.createMeshGroup("Atrium_Steps_And_Planters");
    const mbStone = grp.addPrimitive(matTrim, "atrium_steps_and_planters");
    const mbBot = grp.addPrimitive(matBot, "plaza_carmen_flowering_trees");
    for (let s = 0; s < 4; s++) mbStone.addBox(0, 0.36 + s * 0.13, 18.2 - s * 0.55, 16.0 - s * 0.8, 0.13, 0.65, colIvory, { groundY: 0.30 });
    for (const [tx, tz, sd] of [
      [-14.5, 21.0, 3601], [14.5, 21.0, 3602], [-15.5, 11.0, 3603], [15.5, 11.0, 3604],
      [-15.5, 1.0, 3605], [15.5, 1.0, 3606], [-15.5, -10.0, 3607], [15.5, -10.0, 3608],
      [-15.5, -20.0, 3609], [15.5, -20.0, 3610], [-7.5, 23.0, 3611], [7.5, 23.0, 3612],
    ]) {
      mbBot.addTreeCluster(tx, 0.30, tz, 2, 1.8, 7.8, colDark, sd % 2 === 0 ? colJade : colGold, { seed: sd, planter: true, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "Atrium_Steps_And_Planters", mesh: grp.index }));
  }

  // 8. Colonial_Lantern_Posts
  {
    const grp = scene.createMeshGroup("Colonial_Lantern_Posts");
    const mbBronze = grp.addPrimitive(matBronze, "carmen_lantern_posts");
    const mbGlow = grp.addPrimitive(matGlow, "carmen_lantern_globes");
    for (const [lx, lz] of [[-10, 24.5], [-4, 24.5], [4, 24.5], [10, 24.5], [-18, 14], [18, 14], [-18, -4], [18, -4]]) {
      mbBronze.addLathe(lx, 0.30, lz, [[0.20, 0.0], [0.20, 0.18], [0.12, 0.95], [0.065, 4.15], [0.16, 4.35]], 12, colDark, { groundY: 0.30 });
      mbGlow.addCylinder(lx, 4.65, lz, 0.14, 0.20, 0.44, 6, colGold, { groundY: 4.2, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Colonial_Lantern_Posts", mesh: grp.index }));
  }

  scene.addNode({ name: "TemploCarmen_Root", children: childNodes, isRoot: true, extras: { shardId: "L36", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L36", title: "Templo de Nuestra Señora del Carmen", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L36_templo_del_carmen.glb", builderScript: "build_L36.mjs",
    lat: 20.67545, lon: -103.35342, catedralOffsetM: [-615.5, 0.0, 140.6], yawDeg: 0.0,
    dimensionsM: { widthX: 42.0, heightY: 34.0, depthZ: 54.0 }, uiAccentHex: "#D8914E",
    parts: ["TemploCarmen_Root", "Plaza_Del_Carmen_Plinth", "Triple_Bay_Stone_Facade", "Semicircular_Arched_Portal", "Single_Slender_Bell_Tower", "Octagonal_Drum_And_Cupola", "Buttressed_Nave_Roof", "Atrium_Steps_And_Planters", "Colonial_Lantern_Posts"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L36_templo_del_carmen.glb:", JSON.stringify(stats));
}

buildTemploCarmen();
