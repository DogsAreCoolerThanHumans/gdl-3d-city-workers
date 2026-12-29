#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L35 — Templo de San José de Gracia y Cúpula Talavera
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L35_templo_san_jose_de_gracia.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildSanJoseDeGracia() {
  const scene = new GltfSceneBuilder("L35_Templo_San_Jose_De_Gracia");

  const matStone = scene.addMaterial("Cantera_Neoclasica_SanJose", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTalavera = scene.addMaterial("Azulejo_Talavera_Cupula", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.16 });
  const matBronze = scene.addMaterial("Bronce_Campanas_SanJose", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.30 });
  const matIron = scene.addMaterial("Reja_Atrio_SanJose", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.74, roughnessFactor: 0.40 });
  const matGlow = scene.addMaterial("Iluminacion_Fachada_Ambar", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colStone = hexToLinear("#DFC5A2");
  const colGoldTile = hexToLinear("#E8B73F");
  const colJadeTile = hexToLinear("#2D6A4F");
  const colWarm = hexToLinear("#C49A74");
  const colBronze = hexToLinear("#8A5E3B");
  const colDark = hexToLinear("#3B342E");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Dimensions: 44 x 58 m (-22..+22 X, -29..+29 Z), heightY = 39.8 m

  // 1. Atrium_Plinth_And_Steps
  {
    const grp = scene.createMeshGroup("Atrium_Plinth_And_Steps");
    const mb = grp.addPrimitive(matStone, "sanjose_atrium_plinth");
    mb.addBox(0, 0.15, 0, 44.0, 0.30, 58.0, colWarm, { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.68, -4.0, 26.0, 0.76, 42.0, colStone, { groundY: 0.0 });
    for (let s = 0; s < 5; s++) mb.addBox(0, 0.38 + s * 0.15, 20.0 - s * 0.52, 18.0 - s * 0.8, 0.15, 0.62, colIvory, { groundY: 0.30 });
    childNodes.push(scene.addNode({ name: "Atrium_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Corinthian_Portico_Pediment (Hexastyle 6-column Corinthian entrance portico!)
  {
    const grp = scene.createMeshGroup("Corinthian_Portico_Pediment");
    const mb = grp.addPrimitive(matStone, "hexastyle_corinthian_portico");
    const fz = 16.5, baseY = 1.06;
    for (let i = 0; i < 6; i++) {
      const cx = -7.5 + i * 3.0;
      mb.addBox(cx, baseY + 0.45, fz, 1.35, 0.90, 1.35, colWarm, { groundY: baseY });
      mb.addCylinder(cx, baseY + 0.90, fz, 0.48, 0.40, 10.6, 24, colIvory, { flutes: 14, fluteDepth: 0.075, rings: 4, groundY: baseY });
      mb.addLathe(cx, baseY + 11.5, fz, [[0.40, 0.0], [0.64, 0.35], [0.76, 0.72], [0.74, 0.85]], 16, colGoldTile, { groundY: 12.0 });
    }
    mb.addBox(0, baseY + 12.8, fz - 1.2, 17.8, 1.25, 3.8, colIvory, { groundY: 12.0 });
    mb.addGabledRoof(0, baseY + 13.4, fz - 1.2, 18.2, 4.2, 4.2, colIvory, { ridgeAlong: "x", groundY: 13.0 });
    childNodes.push(scene.addNode({ name: "Corinthian_Portico_Pediment", mesh: grp.index }));
  }

  // 3. Glazed_Talavera_Ribbed_Dome (Iconic shimmering gold & jade glazed talavera cupola!)
  {
    const grp = scene.createMeshGroup("Glazed_Talavera_Ribbed_Dome");
    const mbStone = grp.addPrimitive(matStone, "cupola_colonnaded_drum");
    const mbTile = grp.addPrimitive(matTalavera, "glazed_talavera_dome_tiles");
    const mbBronze = grp.addPrimitive(matBronze, "cupola_cross_finial");

    const cz = -9.5, dY = 16.8;
    // Tall windowed drum with 16 paired Corinthian drum columns (Y = 16.8 -> 24.4 m)
    mbStone.addCylinder(0, dY, cz, 7.6, 7.5, 7.6, 32, colIvory, { groundY: dY });
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      mbStone.addCylinder(7.95 * Math.cos(a), dY, cz + 7.95 * Math.sin(a), 0.30, 0.26, 7.4, 14, colStone, { groundY: dY });
    }
    // Checkered gold, amber & emerald-jade glazed Talavera cupola facets rising to Y = 33.8 m!
    const domeY = dY + 7.6, segs = 32, rings = 12, rD = 7.4, hD = 8.4;
    for (let r = 0; r < rings; r++) {
      const th0 = (Math.PI * 0.46 * r) / rings, th1 = (Math.PI * 0.46 * (r + 1)) / rings;
      for (let k = 0; k < segs; k++) {
        const a0 = (TAU * k) / segs, a1 = (TAU * (k + 1)) / segs;
        const col = (r + k) % 3 === 0 ? colGoldTile : (r + k) % 3 === 1 ? colJadeTile : colIvory;
        mbTile.addFlatQuad(
          [rD * Math.cos(th0) * Math.cos(a0), domeY + hD * Math.sin(th0), cz + rD * Math.cos(th0) * Math.sin(a0)],
          [rD * Math.cos(th0) * Math.cos(a1), domeY + hD * Math.sin(th0), cz + rD * Math.cos(th0) * Math.sin(a1)],
          [rD * Math.cos(th1) * Math.cos(a1), domeY + hD * Math.sin(th1), cz + rD * Math.cos(th1) * Math.sin(a1)],
          [rD * Math.cos(th1) * Math.cos(a0), domeY + hD * Math.sin(th1), cz + rD * Math.cos(th1) * Math.sin(a0)],
          col,
          { groundY: domeY }
        );
      }
    }
    // 16 White stone projecting meridian dome ribs + tall lantern cupola & cross reaching Y = 39.8 m!
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const pts = [];
      for (let r = 0; r <= rings; r++) {
        const th = (Math.PI * 0.46 * r) / rings;
        pts.push([(rD + 0.16) * Math.cos(th) * Math.cos(a), domeY + hD * Math.sin(th), cz + (rD + 0.16) * Math.cos(th) * Math.sin(a)]);
      }
      mbStone.addTube(pts, 0.14, 8, colIvory, { groundY: domeY });
    }
    const lanY = domeY + hD * Math.sin(Math.PI * 0.46);
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbStone.addCylinder(1.55 * Math.cos(a), lanY, cz + 1.55 * Math.sin(a), 0.14, 0.12, 2.4, 10, colIvory, { groundY: lanY });
    }
    mbTile.addLathe(0, lanY + 2.4, cz, [[1.85, 0.0], [1.25, 0.9], [0.4, 1.6], [0.0, 2.0]], 18, colGoldTile, { groundY: lanY + 2.0 });
    mbBronze.addCylinder(0, lanY + 4.3, cz, 0.08, 0.05, 2.2, 8, colGoldTile, { groundY: lanY + 4.0 });
    mbBronze.addBox(0, lanY + 5.7, cz, 1.25, 0.15, 0.15, colGoldTile, { groundY: lanY + 4.0 });
    childNodes.push(scene.addNode({ name: "Glazed_Talavera_Ribbed_Dome", mesh: grp.index }));
  }

  // 4. Tall_Arched_Bell_Tower (Slender 36 m arched stone belfry tower!)
  {
    const grp = scene.createMeshGroup("Tall_Arched_Bell_Tower");
    const mbStone = grp.addPrimitive(matStone, "sanjose_bell_tower");
    const mbBronze = grp.addPrimitive(matBronze, "sanjose_bells");

    const tx = -9.2, tz = 11.5, baseY = 1.06;
    mbStone.addBox(tx, baseY + 10.0, tz, 5.4, 20.0, 5.4, colStone, { groundY: baseY });
    mbStone.addCorniceProfile(tx, baseY + 19.6, tz, 0, 0.58, null, colIvory, { wrapRect: [5.8, 5.8], height: 0.65, groundY: 19.0 });
    const b1Y = baseY + 20.2;
    for (const [dx, dz, yaw] of [[0, 2.4, 0], [0, -2.4, Math.PI], [2.4, 0, Math.PI * 0.5], [-2.4, 0, -Math.PI * 0.5]]) {
      mbStone.addArch(tx + dx, b1Y, tz + dz, 4.8, 5.8, 0.72, 0.65, 14, colIvory, { yaw, groundY: b1Y });
    }
    mbBronze.addLathe(tx, b1Y + 2.0, tz, [[0.88, 0.0], [0.70, 0.4], [0.46, 1.2], [0.32, 1.8], [0.10, 2.0]], 18, colBronze, { groundY: b1Y + 1.5 });
    const b2Y = b1Y + 6.0;
    mbStone.addCylinder(tx, b2Y, tz, 2.3, 2.2, 4.6, 8, colIvory, { phase: Math.PI / 8, groundY: b2Y });
    mbStone.addLathe(tx, b2Y + 4.6, tz, [[2.4, 0.0], [1.7, 1.4], [0.7, 2.8], [0.1, 3.8]], 16, colJadeTile, { groundY: b2Y + 4.5 });
    childNodes.push(scene.addNode({ name: "Tall_Arched_Bell_Tower", mesh: grp.index }));
  }

  // 5. Nave_Clerestory_Walls
  {
    const grp = scene.createMeshGroup("Nave_Clerestory_Walls");
    const mb = grp.addPrimitive(matStone, "sanjose_nave_walls");
    mb.addBox(0, 9.0, -5.5, 20.0, 15.8, 38.0, colStone, { groundY: 1.06 });
    mb.addCorniceProfile(0, 16.4, -5.5, 0, 0.75, null, colIvory, { wrapRect: [20.6, 38.6], height: 0.82, groundY: 15.5 });
    for (let z = -20; z <= 8; z += 5.6) {
      for (const sx of [-10.4, 10.4]) mb.addCylinder(sx, 1.06, z, 0.42, 0.38, 15.2, 14, colIvory, { flutes: 10, fluteDepth: 0.07, groundY: 1.06 });
    }
    childNodes.push(scene.addNode({ name: "Nave_Clerestory_Walls", mesh: grp.index }));
  }

  // 6. Stone_Roof_Balustrade (Carved stone roofline balustrade & urns!)
  {
    const grp = scene.createMeshGroup("Stone_Roof_Balustrade");
    const mb = grp.addPrimitive(matStone, "sanjose_roof_balustrade");
    for (let z = -23; z <= 12; z += 1.4) {
      for (const sx of [-9.8, 9.8]) mb.addLathe(sx, 17.0, z, [[0.14, 0.0], [0.10, 0.35], [0.15, 0.72], [0.12, 1.15]], 12, colIvory, { groundY: 16.5 });
    }
    for (let x = -9; x <= 9; x += 1.5) mb.addLathe(x, 17.0, -24.2, [[0.14, 0.0], [0.10, 0.35], [0.15, 0.72], [0.12, 1.15]], 12, colIvory, { groundY: 16.5 });
    childNodes.push(scene.addNode({ name: "Stone_Roof_Balustrade", mesh: grp.index }));
  }

  // 7. Wrought_Iron_Atrium_Fence
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Atrium_Fence");
    const mbStone = grp.addPrimitive(matStone, "atrium_fence_piers");
    const mbIron = grp.addPrimitive(matIron, "atrium_wrought_iron_pickets");
    for (let x = -20; x <= 20; x += 5) {
      mbStone.addBox(x, 1.25, 27.6, 0.85, 1.95, 0.85, colIvory, { groundY: 0.30 });
      if (x < 20 && x !== -5 && x !== 0) {
        mbStone.addBox(x + 2.5, 0.66, 27.6, 4.2, 0.72, 0.48, colStone, { groundY: 0.30 });
        mbIron.addTube([[x + 0.4, 2.15, 27.6], [x + 4.6, 2.15, 27.6]], 0.038, 8, colDark, { groundY: 1.0 });
        for (let p = 1; p <= 8; p++) mbIron.addCylinder(x + (5.0 * p) / 9, 1.02, 27.6, 0.018, 0.018, 1.25, 6, colDark, { groundY: 1.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wrought_Iron_Atrium_Fence", mesh: grp.index }));
  }

  // 8. Warm_Facade_Uplights (Architectural uplights + Paseo Alcalde atrium trees!)
  {
    const grp = scene.createMeshGroup("Warm_Facade_Uplights");
    const mbGlow = grp.addPrimitive(matGlow, "sanjose_facade_uplights");
    const mbIron = grp.addPrimitive(matIron, "sanjose_uplight_housings");
    for (let i = 0; i < 6; i++) {
      const ux = -7.5 + i * 3.0;
      mbIron.addBox(ux, 1.18, 17.6, 0.42, 0.24, 0.42, colDark, { groundY: 1.0 });
      mbGlow.addCylinder(ux, 1.30, 17.6, 0.14, 0.16, 0.08, 12, colGoldTile, { groundY: 1.0, aoStrength: 0.04 });
    }
    for (const [tx, tz, sd] of [
      [-16, 22, 3501], [16, 22, 3502], [-16, 12, 3503], [16, 12, 3504],
      [-16, 2, 3505], [16, 2, 3506], [-16, -8, 3507], [16, -8, 3508],
      [-16, -20, 3509], [16, -20, 3510], [-9, 25, 3511], [9, 25, 3512],
    ]) {
      mbIron.addTreeCluster(tx, 0.30, tz, 2, 1.6, 8.4, colDark, colJadeTile, { seed: sd, planter: true, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "Warm_Facade_Uplights", mesh: grp.index }));
  }

  scene.addNode({ name: "SanJoseGracia_Root", children: childNodes, isRoot: true, extras: { shardId: "L35", builtYear: 1890, license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L35", title: "Templo de San José de Gracia y Cúpula Talavera", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L35_templo_san_jose_de_gracia.glb", builderScript: "build_L35.mjs",
    lat: 20.67892, lon: -103.34832, catedralOffsetM: [-85.3, 0.0, -243.6], yawDeg: 90.0,
    dimensionsM: { widthX: 44.0, heightY: 40.0, depthZ: 58.0 }, uiAccentHex: "#FFB74D",
    parts: ["SanJoseGracia_Root", "Atrium_Plinth_And_Steps", "Corinthian_Portico_Pediment", "Glazed_Talavera_Ribbed_Dome", "Tall_Arched_Bell_Tower", "Nave_Clerestory_Walls", "Stone_Roof_Balustrade", "Wrought_Iron_Atrium_Fence", "Warm_Facade_Uplights"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L35_templo_san_jose_de_gracia.glb:", JSON.stringify(stats));
}

buildSanJoseDeGracia();
