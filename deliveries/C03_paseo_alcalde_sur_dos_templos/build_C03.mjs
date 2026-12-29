#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C03 — Paseo Fray Antonio Alcalde Sur (Dos Templos–San Francisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C03_paseo_alcalde_sur_dos_templos.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPaseoAlcaldeSur() {
  const scene = new GltfSceneBuilder("C03_Paseo_Alcalde_Sur_Dos_Templos");

  const matDeck = scene.addMaterial("Basalto_Y_Cantera_Alcalde", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.84 });
  const matFacade = scene.addMaterial("Fachadas_Ocre_Terracota_Alcalde", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matIron = scene.addMaterial("Herreria_Totems_Bancas_Alcalde", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.36 });
  const matBot = scene.addMaterial("Tabachines_Citricos_Alcalde", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Y_Kioskos_Ambar", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCantera = hexToLinear("#D9B796");
  const colTerra = hexToLinear("#B86E42");
  const colOchre = hexToLinear("#E6B44C");
  const colBasalt = hexToLinear("#3B3632");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Dimensions: 36 x 175 m (-18..+18 X, -87.5..+87.5 Z), heightY = 16.5 m

  // 1. Basalt_And_Cantera_Deck
  {
    const grp = scene.createMeshGroup("Basalt_And_Cantera_Deck");
    const mb = grp.addPrimitive(matDeck, "alcalde_sur_basalt_cantera");
    mb.addBox(0, 0.14, 0, 36.0, 0.28, 174.0, colCantera, { groundY: 0.0, aoStrength: 0.24 });
    // Central dark volcanic basalt pedestrian promenade carpet + decorative stone stair transitions
    mb.addBox(0, 0.295, 0, 12.6, 0.04, 172.0, colBasalt, { groundY: 0.28 });
    for (let z = -80; z <= 80; z += 8.0) mb.addBox(0, 0.32, z, 12.2, 0.025, 0.85, colIvory, { groundY: 0.30 });
    childNodes.push(scene.addNode({ name: "Basalt_And_Cantera_Deck", mesh: grp.index }));
  }

  // 2. East_Baroque_Facade_Row (+X = +14.8 m)
  {
    const grp = scene.createMeshGroup("East_Baroque_Facade_Row");
    const mb = grp.addPrimitive(matFacade, "east_baroque_plaster_row");
    const mbGlow = grp.addPrimitive(matGlow, "east_warm_windows");
    for (const [cz, len, h, col] of [[-64, 34, 11.4, colTerra], [-26, 36, 13.8, colCantera], [14, 38, 11.8, colOchre], [56, 38, 14.2, colTerra]]) {
      mb.addBox(14.8, 0.28 + h * 0.5, cz, 6.2, h, len, col, { groundY: 0.28 });
      mb.addArcadeRow(11.6, 0.28, cz, Math.floor(len / 4.8), 4.6, 4.8, 1.05, 0.60, colIvory, { yaw: -Math.PI * 0.5, segs: 12, groundY: 0.28 });
      mb.addCorniceProfile(14.8, 0.28 + h - 0.3, cz, 0, 0.65, null, colIvory, { wrapRect: [6.6, len + 0.4], height: 0.70, groundY: h });
      for (let w = -3; w <= 3; w++) mbGlow.addBox(11.58, 7.6, cz + w * 4.4, 0.14, 2.3, 1.55, shadeColor(colOchre, 0.66), { groundY: 5.5, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "East_Baroque_Facade_Row", mesh: grp.index }));
  }

  // 3. West_Ochre_Portales_Row (-X = -14.8 m)
  {
    const grp = scene.createMeshGroup("West_Ochre_Portales_Row");
    const mb = grp.addPrimitive(matFacade, "west_ochre_portales_row");
    const mbGlow = grp.addPrimitive(matGlow, "west_warm_windows");
    for (const [cz, len, h, col] of [[-62, 36, 12.2, colOchre], [-22, 38, 11.2, colTerra], [18, 36, 14.0, colCantera], [58, 36, 11.6, colOchre]]) {
      mb.addBox(-14.8, 0.28 + h * 0.5, cz, 6.2, h, len, col, { groundY: 0.28 });
      mb.addArcadeRow(-11.6, 0.28, cz, Math.floor(len / 4.8), 4.6, 4.8, 1.05, 0.60, colIvory, { yaw: Math.PI * 0.5, segs: 12, groundY: 0.28 });
      mb.addCorniceProfile(-14.8, 0.28 + h - 0.3, cz, 0, 0.65, null, colIvory, { wrapRect: [6.6, len + 0.4], height: 0.70, groundY: h });
      for (let w = -3; w <= 3; w++) mbGlow.addBox(-11.58, 7.6, cz + w * 4.4, 0.14, 2.3, 1.55, shadeColor(colOchre, 0.66), { groundY: 5.5, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "West_Ochre_Portales_Row", mesh: grp.index }));
  }

  // 4. Book_Kiosk_Pavilions (4 Traditional Centro Histórico glass & cast-iron book kiosks!)
  {
    const grp = scene.createMeshGroup("Book_Kiosk_Pavilions");
    const mbIron = grp.addPrimitive(matIron, "book_kiosk_pavilions");
    const mbGlow = grp.addPrimitive(matGlow, "book_kiosk_interiors");
    for (const kz of [-58, -18, 22, 62]) {
      mbIron.addBox(0, 1.85, kz, 3.8, 3.1, 6.4, colBasalt, { groundY: 0.30 });
      mbGlow.addBox(0, 1.95, kz, 3.9, 1.65, 5.2, colGold, { groundY: 1.0, aoStrength: 0.06 });
      mbIron.addGabledRoof(0, 3.4, kz, 4.4, 1.15, 7.0, colJade, { groundY: 3.0 });
    }
    childNodes.push(scene.addNode({ name: "Book_Kiosk_Pavilions", mesh: grp.index }));
  }

  // 5. Tabachin_Shade_Allee (24 Mature tabachín & citrus shade trees down Paseo Alcalde!)
  {
    const grp = scene.createMeshGroup("Tabachin_Shade_Allee");
    const mbBot = grp.addPrimitive(matBot, "alcalde_sur_tabachin_trees");
    for (let i = 0; i < 12; i++) {
      const tz = -78.0 + i * 14.2;
      mbBot.addTreeCluster(-8.2, 0.28, tz, 1, 0.0, 9.4 + (i % 3) * 0.9, colBasalt, i % 2 === 0 ? colTerra : colJade, { seed: 300 + i * 29, planter: true, canopyLatSegs: 11, canopyLonSegs: 13 });
      mbBot.addTreeCluster(8.2, 0.28, tz + 5.0, 1, 0.0, 9.2 + ((i + 1) % 3) * 0.9, colBasalt, i % 2 === 1 ? colTerra : colJade, { seed: 350 + i * 31, planter: true, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "Tabachin_Shade_Allee", mesh: grp.index }));
  }

  // 6. Colonial_Wayfinding_Totems
  {
    const grp = scene.createMeshGroup("Colonial_Wayfinding_Totems");
    const mbIron = grp.addPrimitive(matIron, "cast_iron_totems_and_lamps");
    const mbGlow = grp.addPrimitive(matGlow, "totem_maps_and_lamps");
    for (const tz of [-72, -36, 0, 36, 72]) {
      mbIron.addBox(0, 1.85, tz, 1.25, 3.1, 0.28, colBasalt, { groundY: 0.30 });
      mbGlow.addBox(0, 2.05, tz, 0.95, 1.65, 0.32, colOchre, { groundY: 1.0, aoStrength: 0.04 });
    }
    for (const sx of [-6.8, 6.8]) {
      for (let z = -80; z <= 80; z += 16) {
        mbIron.addLathe(sx, 0.28, z, [[0.20, 0.0], [0.20, 0.20], [0.12, 0.95], [0.07, 4.35], [0.16, 4.55]], 10, colBasalt, { groundY: 0.28 });
        mbGlow.addSphere(sx, 4.98, z, 0.22, 0.26, 0.22, 8, 10, colOchre, { groundY: 4.5, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Colonial_Wayfinding_Totems", mesh: grp.index }));
  }

  // 7. Wrought_Iron_Benches
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Benches");
    const mb = grp.addPrimitive(matIron, "paseo_wrought_iron_benches");
    for (const sx of [-5.8, 5.8]) {
      for (let z = -74; z <= 74; z += 14.8) {
        mb.addBox(sx, 0.76, z, 0.58, 0.08, 2.2, colGold, { groundY: 0.28 });
        mb.addBox(sx + (sx > 0 ? 0.26 : -0.26), 1.08, z, 0.07, 0.54, 2.2, colBasalt, { groundY: 0.28 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wrought_Iron_Benches", mesh: grp.index }));
  }

  // 8. Stone_Drainage_Channels
  {
    const grp = scene.createMeshGroup("Stone_Drainage_Channels");
    const mb = grp.addPrimitive(matIron, "stone_drainage_channels");
    for (const sx of [-6.45, 6.45]) {
      for (let z = -84; z <= 84; z += 2.0) mb.addBox(sx, 0.30, z, 0.32, 0.03, 1.45, colBasalt, { groundY: 0.28 });
    }
    childNodes.push(scene.addNode({ name: "Stone_Drainage_Channels", mesh: grp.index }));
  }

  scene.addNode({ name: "AlcaldeSur_Root", children: childNodes, isRoot: true, extras: { shardId: "C03", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C03", title: "Paseo Fray Antonio Alcalde Sur (Dos Templos–San Francisco)", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C03_paseo_alcalde_sur_dos_templos.glb", builderScript: "build_C03.mjs",
    lat: 20.6722, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 500.4], yawDeg: 0.0,
    dimensionsM: { widthX: 36.0, heightY: 16.5, depthZ: 175.0 }, uiAccentHex: "#FF6B00",
    parts: ["AlcaldeSur_Root", "Basalt_And_Cantera_Deck", "East_Baroque_Facade_Row", "West_Ochre_Portales_Row", "Book_Kiosk_Pavilions", "Tabachin_Shade_Allee", "Colonial_Wayfinding_Totems", "Wrought_Iron_Benches", "Stone_Drainage_Channels"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C03_paseo_alcalde_sur_dos_templos.glb:", JSON.stringify(stats));
}

buildPaseoAlcaldeSur();
