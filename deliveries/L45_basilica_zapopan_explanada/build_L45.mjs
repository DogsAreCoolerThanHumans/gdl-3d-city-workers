#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L45 — Basílica de Zapopan Explanada y Andador 20 de Noviembre
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L45_basilica_zapopan_explanada.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildZapopanExplanada() {
  const scene = new GltfSceneBuilder("L45_Basilica_Zapopan_Explanada");

  const matCantera = scene.addMaterial("Cantera_Explanada_Zapopan", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matPortal = scene.addMaterial("Portales_Coloniales_Zapopan", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matBronze = scene.addMaterial("Bronce_Monumentos_Zapopan", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.30 });
  const matWater = scene.addMaterial("Chorros_Fuente_Zapopan", { baseColorFactor: [0.60, 0.82, 0.74, 1], metallicFactor: 0.16, roughnessFactor: 0.10 });
  const matBot = scene.addMaterial("Laureles_Parterres_Zapopan", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Andador_Ambar", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.56, 0.12] });

  const colCantera = hexToLinear("#DFC49E");
  const colWarm = hexToLinear("#C89564");
  const colDark = hexToLinear("#4A433C");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#E6B44C");
  const colOrange = hexToLinear("#FF6B00");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Dimensions: 96 x 118 m (-48..+48 X, -59..+59 Z), heightY ~13.8 m

  // 1. Geometric_Cantera_Esplanade (96 x 118 m inlaid cantera civic carpet, Y=0)
  {
    const grp = scene.createMeshGroup("Geometric_Cantera_Esplanade");
    const mb = grp.addPrimitive(matCantera, "zapopan_cantera_carpet");

    mb.addBox(0, 0.16, 0, 96.0, 0.32, 118.0, colCantera, { groundY: 0.0, aoStrength: 0.26 });
    // Geometric contrasting stone bands & circular plaza medallions running along Andador 20 de Noviembre
    for (let z = -52; z <= 52; z += 10.4) {
      mb.addBox(0, 0.335, z, 72.0, 0.03, 0.95, colWarm, { groundY: 0.32 });
      mb.addBox(0, 0.34, z + 5.2, 6.4, 0.03, 6.4, colIvory, { yaw: Math.PI * 0.25, groundY: 0.32 });
    }
    mb.addRing(0, 0.33, 0, 14.2, 16.4, 0.04, 48, colWarm, { groundY: 0.32 });
    mb.addRing(0, 0.33, -34, 11.2, 12.8, 0.04, 40, colGold, { groundY: 0.32 });
    childNodes.push(scene.addNode({ name: "Geometric_Cantera_Esplanade", mesh: grp.index }));
  }

  // 2. Dancing_Jet_Fountain_Court (Interactive dancing-jet fountain plaza at center!)
  {
    const grp = scene.createMeshGroup("Dancing_Jet_Fountain_Court");
    const mbStone = grp.addPrimitive(matCantera, "fountain_court_grates");
    const mbWater = grp.addPrimitive(matWater, "dancing_water_plumes");
    const mbGlow = grp.addPrimitive(matGlow, "fountain_nozzle_led_rings");

    // 24 Interactive dancing vertical & parabolic water jet nozzles arranged in two concentric rings (r=5.2 & 10.4 m)
    for (const [r, count, hMax] of [[5.2, 10, 4.4], [10.4, 14, 3.2]]) {
      mbStone.addRing(0, 0.33, 0, r - 0.55, r + 0.55, 0.05, 40, colDark, { groundY: 0.32 });
      for (let k = 0; k < count; k++) {
        const a = (TAU * k) / count;
        const jx = r * Math.cos(a), jz = r * Math.sin(a);
        mbGlow.addRing(jx, 0.38, jz, 0.14, 0.22, 0.04, 12, k % 2 === 0 ? colOrange : colGold, { groundY: 0.34, aoStrength: 0.04 });
        const jH = hMax * (0.72 + 0.28 * Math.sin(k * 1.4));
        mbWater.addLathe(jx, 0.40, jz, [[0.06, 0.0], [0.09, jH * 0.65], [0.16, jH * 0.92], [0.0, jH]], 12, colIvory, { groundY: 0.4 });
      }
    }
    mbWater.addLathe(0, 0.40, 0, [[0.18, 0.0], [0.24, 3.8], [0.42, 5.4], [0.0, 5.9]], 16, colIvory, { groundY: 0.4 });
    childNodes.push(scene.addNode({ name: "Dancing_Jet_Fountain_Court", mesh: grp.index }));
  }

  // 3. Tiered_Stone_Amphitheater (Curved civic stepped stone amphitheater facing Basílica!)
  {
    const grp = scene.createMeshGroup("Tiered_Stone_Amphitheater");
    const mb = grp.addPrimitive(matCantera, "zapopan_tiered_amphitheater");
    for (let t = 0; t < 6; t++) {
      const r = 16.5 + t * 2.1, ty = 0.48 + t * 0.38;
      for (let i = 0; i < 16; i++) {
        const a = -0.72 + (1.44 * (i + 0.5)) / 16;
        if (Math.abs(a) < 0.09) continue;
        const bx = r * Math.sin(a), bz = -34.0 + r * Math.cos(a);
        mb.addBox(bx, ty * 0.5 + 0.16, bz, 1.95, ty, 1.75, t % 2 === 0 ? colIvory : colCantera, { yaw: a, groundY: 0.32 });
      }
    }
    childNodes.push(scene.addNode({ name: "Tiered_Stone_Amphitheater", mesh: grp.index }));
  }

  // 4 & 5. North_Portales_Arcade_Wing & South_Portales_Arcade_Wing (Flanking West & East Zapopan colonial portales!)
  const buildPortalWing = (name, sx) => {
    const grp = scene.createMeshGroup(name);
    const mbSt = grp.addPrimitive(matPortal, `${name}_portales`);
    const mbGlow = grp.addPrimitive(matGlow, `${name}_shop_windows`);

    const bx = sx * 41.5, w = 11.5, d = 104.0, baseY = 0.32;
    mbSt.addBox(bx, baseY + 5.2, 0, w, 10.4, d, sx < 0 ? colCantera : colIvory, { groundY: baseY });
    // Continuous 18-bay colonial arched portales lining the full 100 m flank!
    mbSt.addArcadeRow(sx * 35.6, baseY, 0, 18, 5.4, 5.4, 1.25, 0.65, colIvory, { yaw: sx * Math.PI * 0.5, segs: 12, groundY: baseY });
    mbSt.addCorniceProfile(bx, baseY + 10.0, 0, 0, 0.75, null, colIvory, { wrapRect: [w + 0.6, d + 0.6], height: 0.80, groundY: 10.0 });
    mbSt.addPitchedTileRoof(bx, baseY + 10.6, 0, w, 1.95, d - 1.0, colWarm, { maxCourses: 32, groundY: 10.0 });
    for (let i = -8; i <= 8; i++) {
      mbGlow.addBox(sx * 36.2, baseY + 7.6, i * 5.8, 0.16, 2.2, 1.65, shadeColor(colGold, 0.65), { groundY: 6.0, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name, mesh: grp.index }));
  };
  buildPortalWing("North_Portales_Arcade_Wing", -1);
  buildPortalWing("South_Portales_Arcade_Wing", 1);

  // 6. Bronze_Monument_Pedestals (Sculpted civic Zapopan bronze statue plinths!)
  {
    const grp = scene.createMeshGroup("Bronze_Monument_Pedestals");
    const mbStone = grp.addPrimitive(matCantera, "monument_stone_pedestals");
    const mbBronze = grp.addPrimitive(matBronze, "bronze_statues_zapopan");
    for (const [mx, mz] of [[0, 36.0], [-22.0, -34.0], [22.0, -34.0], [0, -50.0]]) {
      mbStone.addLathe(mx, 0.32, mz, [[2.6, 0.0], [2.6, 0.45], [2.0, 0.55], [1.6, 2.85], [1.9, 3.05], [0.0, 3.05]], 12, colIvory, { groundY: 0.32 });
      mbBronze.addLathe(mx, 3.38, mz, [[0.55, 0.0], [0.46, 0.95], [0.62, 2.05], [0.34, 2.65], [0.38, 3.15], [0.10, 3.45]], 16, colDark, { groundY: 3.3 });
    }
    childNodes.push(scene.addNode({ name: "Bronze_Monument_Pedestals", mesh: grp.index }));
  }

  // 7. Laurel_Parterre_Planters (Sculpted Zapopan laurel & tabachin parterre groves!)
  {
    const grp = scene.createMeshGroup("Laurel_Parterre_Planters");
    const mbStone = grp.addPrimitive(matCantera, "parterre_curbs");
    const mbBot = grp.addPrimitive(matBot, "zapopan_laurel_trees");
    for (const sx of [-24.0, 24.0]) {
      for (const pz of [-46, -24, -4, 16, 36, 50]) {
        mbStone.addBox(sx, 0.62, pz, 7.6, 0.58, 7.6, colIvory, { groundY: 0.32 });
        mbBot.addTreeCluster(sx, 0.90, pz, 2, 2.2, 8.8, colDark, Math.abs(pz) % 3 === 0 ? colOrange : colJade, {
          seed: 4500 + Math.round(Math.abs(pz) + (sx > 0 ? 100 : 0)),
          canopyLatSegs: 9,
          canopyLonSegs: 11,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "Laurel_Parterre_Planters", mesh: grp.index }));
  }

  // 8. Colonial_Festive_Lamp_Row (24 Colonial festive triple-globe Zapopan lamps!)
  {
    const grp = scene.createMeshGroup("Colonial_Festive_Lamp_Row");
    const mbBronze = grp.addPrimitive(matBronze, "colonial_lamp_standards");
    const mbGlow = grp.addPrimitive(matGlow, "festive_warm_lamp_globes");
    for (const sx of [-16.5, 16.5]) {
      for (let z = -50; z <= 50; z += 10) {
        mbBronze.addLathe(sx, 0.32, z, [[0.22, 0.0], [0.22, 0.22], [0.14, 1.05], [0.075, 4.45], [0.18, 4.65]], 10, colDark, { groundY: 0.32 });
        mbGlow.addSphere(sx, 5.15, z, 0.24, 0.28, 0.24, 8, 10, colGold, { groundY: 4.5, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Colonial_Festive_Lamp_Row", mesh: grp.index }));
  }

  scene.addNode({ name: "ZapopanExplanada_Root", children: childNodes, isRoot: true, extras: { shardId: "L45", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L45", title: "Basílica de Zapopan Explanada y Andador 20 de Noviembre", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L45_basilica_zapopan_explanada.glb", builderScript: "build_L45.mjs",
    lat: 20.72085, lon: -103.3902, catedralOffsetM: [-4439.3, 0.0, -4885.9], yawDeg: 135.0,
    dimensionsM: { widthX: 96.0, heightY: 14.0, depthZ: 118.0 }, uiAccentHex: "#FF6B00",
    parts: ["ZapopanExplanada_Root", "Geometric_Cantera_Esplanade", "Dancing_Jet_Fountain_Court", "Tiered_Stone_Amphitheater", "North_Portales_Arcade_Wing", "South_Portales_Arcade_Wing", "Bronze_Monument_Pedestals", "Laurel_Parterre_Planters", "Colonial_Festive_Lamp_Row"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L45_basilica_zapopan_explanada.glb:", JSON.stringify(stats));
}

buildZapopanExplanada();
