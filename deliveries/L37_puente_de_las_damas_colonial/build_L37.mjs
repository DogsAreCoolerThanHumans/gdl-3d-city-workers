#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L37 — Puente de las Damas Colonial Subterráneo
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L37_puente_de_las_damas_colonial.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPuenteDeLasDamas() {
  const scene = new GltfSceneBuilder("L37_Puente_De_Las_Damas_Colonial");

  const matStone = scene.addMaterial("Cantera_1798_PuenteDamas", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matCobble = scene.addMaterial("Empedrado_Colonial_Damas", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.90 });
  const matSteel = scene.addMaterial("Acero_Pasarela_Museo_Damas", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Kiosko_Museo_Damas", { baseColorFactor: [0.88, 0.88, 0.82, 1], metallicFactor: 0.16, roughnessFactor: 0.10, doubleSided: true });
  const matGlow = scene.addMaterial("Uplights_Arqueologicos_Ambar", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.60, 0.14] });

  const colLight = hexToLinear("#B8936C");
  const colMid = hexToLinear("#9E7854");
  const colDarkStone = hexToLinear("#7A5E42");
  const colCream = hexToLinear("#DFC5A2");
  const colSteelDark = hexToLinear("#3A342E");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 24 x 68 m (-12..+12 X, -34..+34 Z), heightY = 11.8 m

  // 1. Excavated_Museum_Trench_Base (Grounded museum excavation floor + historic retaining trench walls!)
  {
    const grp = scene.createMeshGroup("Excavated_Museum_Trench_Base");
    const mb = grp.addPrimitive(matStone, "excavated_trench_floor_walls");
    mb.addBox(0, 0.14, 0, 24.0, 0.28, 68.0, colDarkStone, { groundY: 0.0, aoStrength: 0.28 });
    // Stepped archaeological excavation side retaining walls flanking the ancient Arroyo del Arenal riverbed!
    for (const sx of [-11.4, 11.4]) mb.addBox(sx, 3.6, 0, 1.2, 6.8, 67.6, colMid, { groundY: 0.28 });
    // Dry cobblestone creek bed pebbles winding beneath the five colonial vaults!
    for (let z = -28; z <= 28; z += 1.6) {
      for (let x = -5.5; x <= 5.5; x += 1.8) {
        mb.addSphere(x + (Math.round(z) % 2) * 0.4, 0.34, z, 0.42, 0.18, 0.38, 6, 8, shadeColor(colDarkStone, 0.85 + (Math.abs(Math.round(x + z)) % 3) * 0.1), { groundY: 0.28 });
      }
    }
    childNodes.push(scene.addNode({ name: "Excavated_Museum_Trench_Base", mesh: grp.index }));
  }

  // 2. Five_Semicircular_Stone_Arches (5 Massive 1798 semicircular cantera stone bridge vaults!)
  {
    const grp = scene.createMeshGroup("Five_Semicircular_Stone_Arches");
    const mb = grp.addPrimitive(matStone, "five_colonial_stone_vaults");

    // 5 Massive semicircular dressed-cantera arches aligned along Z (each bay 10.6 m, total 53 m, width 9.6 m!)
    mb.addArcadeRow(0, 0.28, 0, 5, 10.6, 6.8, 9.6, 2.2, colLight, { yaw: Math.PI * 0.5, segs: 24, keystone: true, groundY: 0.28 });
    // North & South masonry bridge approach abutments
    for (const az of [-30.0, 30.0]) mb.addBox(0, 3.65, az, 9.8, 6.8, 7.6, colMid, { groundY: 0.28 });
    childNodes.push(scene.addNode({ name: "Five_Semicircular_Stone_Arches", mesh: grp.index }));
  }

  // 3. Triangular_Cutwater_Piers (Sculpted colonial triangular tajamar flood cutwaters!)
  {
    const grp = scene.createMeshGroup("Triangular_Cutwater_Piers");
    const mb = grp.addPrimitive(matStone, "triangular_cutwater_piers");

    const pierZs = [-21.2, -10.6, 0.0, 10.6, 21.2];
    for (const pz of pierZs) {
      for (const sx of [-1, 1]) {
        const cx = sx * 5.65;
        // Sculpted triangular cutwater prism projecting upstream & downstream from every bridge pier!
        mb.addCylinder(cx, 0.28, pz, 1.55, 1.35, 5.4, 3, colCream, { phase: sx > 0 ? 0 : Math.PI, groundY: 0.28 });
        // Pyramidal beveled stone cap crowning each cutwater
        mb.addLathe(cx, 5.68, pz, [[1.48, 0.0], [0.85, 0.65], [0.0, 1.15]], 3, colLight, { phase: sx > 0 ? 0 : Math.PI, groundY: 5.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Triangular_Cutwater_Piers", mesh: grp.index }));
  }

  // 4. Historic_Cobble_Bridge_Deck (Authentic 18th-century rounded river-cobble roadbed!)
  {
    const grp = scene.createMeshGroup("Historic_Cobble_Bridge_Deck");
    const mb = grp.addPrimitive(matCobble, "historic_cobble_roadbed");
    mb.addBox(0, 7.15, 0, 9.6, 0.24, 67.0, colMid, { groundY: 6.8 });
    // Hundreds of sculpted dressed volcanic stone cobblestones paving the historic 1798 bridge deck!
    for (let iz = -30; iz <= 30; iz += 1.25) {
      for (let ix = -4; ix <= 4; ix++) {
        const cx = ix * 0.92 + (Math.abs(Math.round(iz)) % 2) * 0.22;
        const tone = (Math.abs(ix) + Math.abs(Math.round(iz))) % 3 === 0 ? colCream : colLight;
        mb.addBox(cx, 7.30, iz, 0.78, 0.09, 1.04, tone, { groundY: 7.2 });
      }
    }
    childNodes.push(scene.addNode({ name: "Historic_Cobble_Bridge_Deck", mesh: grp.index }));
  }

  // 5. Stone_Parapet_Walls (Carved stone bridge parapets + colonial milestone obelisks!)
  {
    const grp = scene.createMeshGroup("Stone_Parapet_Walls");
    const mb = grp.addPrimitive(matStone, "colonial_bridge_parapets");
    for (const sx of [-4.65, 4.65]) {
      mb.addBox(sx, 7.82, 0, 0.56, 1.15, 67.0, colCream, { groundY: 7.2 });
      mb.addBox(sx, 8.46, 0, 0.72, 0.16, 67.2, colLight, { groundY: 8.0 });
      for (const oz of [-26.5, -10.6, 10.6, 26.5]) {
        mb.addLathe(sx, 8.54, oz, [[0.38, 0.0], [0.34, 0.55], [0.42, 0.95], [0.18, 1.45], [0.04, 1.85]], 12, colCream, { groundY: 8.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Stone_Parapet_Walls", mesh: grp.index }));
  }

  // 6. Viewing_Walkway_And_Rails (Suspended steel-and-glass archaeological museum catwalk!)
  {
    const grp = scene.createMeshGroup("Viewing_Walkway_And_Rails");
    const mbSteel = grp.addPrimitive(matSteel, "museum_steel_walkway_rails");
    const mbGlass = grp.addPrimitive(matGlass, "walkway_glass_balustrades");

    for (const sx of [-8.4, 8.4]) {
      mbSteel.addBox(sx, 1.15, 0, 2.6, 0.14, 62.0, colSteelDark, { groundY: 0.28 });
      for (let z = -30; z <= 30; z += 5.0) {
        mbSteel.addCylinder(sx - 1.1, 0.28, z, 0.08, 0.08, 0.88, 10, colSteelDark, { groundY: 0.28 });
        mbSteel.addCylinder(sx + 1.1, 0.28, z, 0.08, 0.08, 0.88, 10, colSteelDark, { groundY: 0.28 });
        mbSteel.addCylinder(sx - (sx > 0 ? 1.2 : -1.2), 1.22, z, 0.03, 0.03, 1.15, 8, colSteelDark, { groundY: 1.2 });
      }
      const rx = sx - (sx > 0 ? 1.2 : -1.2);
      mbSteel.addTube([[rx, 2.35, -31], [rx, 2.35, 31]], 0.045, 10, colAmber, { groundY: 2.0 });
      mbGlass.addBox(rx, 1.75, 0, 0.06, 1.05, 61.5, colCream, { groundY: 1.2 });
    }
    childNodes.push(scene.addNode({ name: "Viewing_Walkway_And_Rails", mesh: grp.index }));
  }

  // 7. Glass_Canopy_Entry_Kiosk (Contemporary museum glass canopy at South entrance!)
  {
    const grp = scene.createMeshGroup("Glass_Canopy_Entry_Kiosk");
    const mbSteel = grp.addPrimitive(matSteel, "kiosk_steel_portal");
    const mbGlass = grp.addPrimitive(matGlass, "kiosk_skylight_canopy");

    const kz = 29.0, baseY = 7.25;
    for (const [cx, cz] of [[-4.8, kz - 3.6], [4.8, kz - 3.6], [4.8, kz + 3.6], [-4.8, kz + 3.6]]) {
      mbSteel.addCylinder(cx, baseY, cz, 0.16, 0.14, 4.2, 14, colSteelDark, { groundY: baseY });
    }
    mbSteel.addBox(0, baseY + 4.35, kz, 11.2, 0.26, 8.6, colSteelDark, { groundY: baseY + 4.0 });
    mbGlass.addBox(0, baseY + 4.50, kz, 10.6, 0.10, 8.0, colCream, { groundY: baseY + 4.2 });
    childNodes.push(scene.addNode({ name: "Glass_Canopy_Entry_Kiosk", mesh: grp.index }));
  }

  // 8. Archaeological_Uplight_Array (Warm golden museum uplights illuminating every vault!)
  {
    const grp = scene.createMeshGroup("Archaeological_Uplight_Array");
    const mbSteel = grp.addPrimitive(matSteel, "uplight_housings");
    const mbGlow = grp.addPrimitive(matGlow, "archaeological_amber_uplights");
    for (let z = -26; z <= 26; z += 4.0) {
      for (const sx of [-6.8, 6.8]) {
        mbSteel.addCylinder(sx, 0.28, z, 0.18, 0.16, 0.24, 20, colSteelDark, { groundY: 0.28 });
        mbGlow.addCylinder(sx, 0.52, z, 0.15, 0.15, 0.08, 20, colAmber, { groundY: 0.4, aoStrength: 0.04 });
      }
    }
    for (const sx of [-4.65, 4.65]) {
      for (let z = -20; z <= 20; z += 10) {
        mbSteel.addCylinder(sx, 8.54, z, 0.07, 0.055, 2.4, 10, colSteelDark, { groundY: 8.5 });
        mbGlow.addSphere(sx, 11.05, z, 0.18, 0.22, 0.18, 8, 12, colAmber, { groundY: 10.5, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Archaeological_Uplight_Array", mesh: grp.index }));
  }

  scene.addNode({ name: "PuenteDamas_Root", children: childNodes, isRoot: true, extras: { shardId: "L37", builtYear: 1798, license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L37", title: "Puente de las Damas Colonial Subterráneo", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L37_puente_de_las_damas_colonial.glb", builderScript: "build_L37.mjs",
    lat: 20.66955, lon: -103.35145, catedralOffsetM: [-410.7, 0.0, 793.8], yawDeg: 0.0,
    dimensionsM: { widthX: 24.0, heightY: 12.0, depthZ: 68.0 }, uiAccentHex: "#D8914E",
    parts: ["PuenteDamas_Root", "Excavated_Museum_Trench_Base", "Five_Semicircular_Stone_Arches", "Triangular_Cutwater_Piers", "Historic_Cobble_Bridge_Deck", "Stone_Parapet_Walls", "Viewing_Walkway_And_Rails", "Glass_Canopy_Entry_Kiosk", "Archaeological_Uplight_Array"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L37_puente_de_las_damas_colonial.glb:", JSON.stringify(stats));
}

buildPuenteDeLasDamas();
