#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Props Pack Builder: P53 — Guadalajara Street Signs, Oxxo/Torta Kiosks & Parody Billboards Pack
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "P53_gdl_meme_billboards_street_signs.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildMemeBillboardsPack() {
  const scene = new GltfSceneBuilder("P53_GDL_Meme_Billboards_Kiosks_StreetSigns");
  const matConc = scene.addMaterial("Banqueta_016m_P53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matSteel = scene.addMaterial("Postes_Espectaculares_P53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.30 });
  const matPaint = scene.addMaterial("Kioskos_Senaletica_P53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.42, doubleSided: true });
  const matBot = scene.addMaterial("Agaves_Arboles_P53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Espectaculares_LED_Ambar_P53", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colConc = hexToLinear("#DFD7CB");
  const colDark = hexToLinear("#363330");
  const colOrange = hexToLinear("#FF6B00");
  const colRed = hexToLinear("#C4261E");
  const colYellow = hexToLinear("#F0B429");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colCream = hexToLinear("#F2ECE0");
  const colSilver = hexToLinear("#D6D2CA");

  const childNodes = [];
  // Dimensions: 32 x 20 m (-16..+16 X, -10..+10 Z), heightY ~10.8 m

  // 1. banqueta_curb_modules (0.16m raised sidewalk showcase platform + beveled curbs + tactile ramp!)
  {
    const grp = scene.createMeshGroup("banqueta_curb_modules");
    const mb = grp.addPrimitive(matConc, "p53_banqueta_curb_modules");
    const mbGlow = grp.addPrimitive(matGlow, "p53_tactile_domes");
    mb.addBox(0, 0.02, 0, 32.0, 0.04, 20.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 30.4, 0.16, 18.4, colConc, { groundY: 0.0 });
    for (const sz of [-9.25, 9.25]) mb.addBox(0, 0.085, sz, 30.8, 0.17, 0.28, colCream, { groundY: 0.0 });
    for (const sx of [-15.25, 15.25]) mb.addBox(sx, 0.085, 0, 0.28, 0.17, 18.6, colCream, { groundY: 0.0 });
    for (const rx of [-11, 0, 11]) {
      mb.addFlatQuad([rx - 1.2, 0.04, 9.8], [rx + 1.2, 0.04, 9.8], [rx + 1.2, 0.168, 8.2], [rx - 1.2, 0.168, 8.2], colCream, { groundY: 0.0 });
      mbGlow.addBox(rx, 0.168, 8.0, 2.0, 0.02, 0.60, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_curb_modules", mesh: grp.index }));
  }

  // 2. street_furniture_group (Oxxo Corner Mini-Kiosk, Torta Ahogada Stand, 12 Street-Name Signposts, Bus Stop & Bollards!)
  {
    const grp = scene.createMeshGroup("street_furniture_group");
    const mbSteel = grp.addPrimitive(matSteel, "kiosks_signs_bollards");
    const mbPaint = grp.addPrimitive(matPaint, "oxxo_torta_kiosk_shells");
    const mbGlow = grp.addPrimitive(matGlow, "kiosk_glowing_signs");

    // 2a. Corner Mini-Oxxo Express Kiosk (-8.5 X, 2.5 Z) with red/yellow fascia & glowing sign!
    mbPaint.addBox(-8.5, 1.56, 2.5, 5.2, 2.8, 3.4, colCream, { groundY: 0.16 });
    mbPaint.addBox(-8.5, 3.16, 2.65, 5.8, 0.46, 3.9, colRed, { groundY: 2.9 });
    mbPaint.addBox(-8.5, 3.48, 2.68, 5.85, 0.18, 3.95, colYellow, { groundY: 3.3 });
    mbGlow.addBox(-8.5, 3.16, 4.62, 3.2, 0.34, 0.08, colYellow, { groundY: 2.9, aoStrength: 0.04 });

    // 2b. Guadalajara Torta Ahogada Street Kiosk (+8.5 X, 2.5 Z) with striped umbrella canopy & counter pots!
    mbSteel.addBox(8.5, 0.68, 2.5, 3.6, 1.02, 1.6, colSilver, { groundY: 0.16 });
    for (const [px, col] of [[7.3, colRed], [8.1, colOrange], [8.9, colYellow], [9.7, colJade]]) {
      mbSteel.addLathe(px, 1.20, 2.5, [[0.24, 0.0], [0.26, 0.24], [0.22, 0.24], [0.22, 0.04]], 24, colSilver, { groundY: 1.2 });
      mbPaint.addCylinder(px, 1.38, 2.5, 0.21, 0.21, 0.03, 20, col, { groundY: 1.3 });
    }
    for (const [cx, cz] of [[6.8, 1.7], [10.2, 1.7], [10.2, 3.3], [6.8, 3.3]]) mbSteel.addCylinder(cx, 0.16, cz, 0.04, 0.04, 2.55, 12, colDark, { groundY: 0.16 });
    for (let s = 0; s < 10; s++) {
      const x0 = 6.4 + (4.2 * s) / 10, x1 = 6.4 + (4.2 * (s + 1)) / 10;
      mbPaint.addFlatQuad([x0, 2.95, 2.5], [x1, 2.95, 2.5], [x1, 2.68, 3.85], [x0, 2.68, 3.85], s % 2 === 0 ? colOrange : colCream, { groundY: 2.6 });
      mbPaint.addFlatQuad([x0, 2.68, 1.15], [x1, 2.68, 1.15], [x1, 2.95, 2.5], [x0, 2.95, 2.5], s % 2 === 0 ? colOrange : colCream, { groundY: 2.6 });
    }

    // 2c. 10 Iconic Green & White Guadalajara Street-Name Signposts + Stop/One-Way/Parking Signs + 16 Safety Bollards!
    for (let i = 0; i < 10; i++) {
      const sx = -13.5 + i * 3.0, sz = 7.4;
      mbSteel.addCylinder(sx, 0.16, sz, 0.048, 0.042, 3.35, 16, colDark, { groundY: 0.16 });
      mbPaint.addBox(sx, 3.25, sz, 1.15, 0.24, 0.06, i % 2 === 0 ? colJade : colOrange, { groundY: 3.0 });
      mbPaint.addBox(sx, 2.95, sz, 0.06, 0.24, 1.15, i % 3 === 0 ? colRed : colCream, { groundY: 2.8 });
    }
    for (let i = 0; i < 16; i++) {
      const bx = -14.2 + i * 1.9;
      mbSteel.addLathe(bx, 0.16, 8.6, [[0.10, 0.0], [0.10, 0.12], [0.08, 0.86], [0.0, 0.94]], 22, colDark, { groundY: 0.16 });
      mbGlow.addRing(bx, 0.72, 8.6, 0.078, 0.088, 0.08, 20, colAmber, { groundY: 0.7, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "street_furniture_group", mesh: grp.index }));
  }

  // 3. vegetation_planters (6 Sculpted concrete planters with flowering Jacarandas, Tabachines & Jalisco Agaves!)
  {
    const grp = scene.createMeshGroup("vegetation_planters");
    const mbConc = grp.addPrimitive(matConc, "p53_planter_curbs");
    const mbBot = grp.addPrimitive(matBot, "p53_trees_and_agaves");
    for (const [px, pz, col, sd] of [
      [-13.5, -5.5, colOrange, 5301], [0.0, 2.5, colJade, 5302], [13.5, -5.5, colYellow, 5303],
      [-13.5, 4.5, colJade, 5304], [13.5, 4.5, colOrange, 5305], [0.0, -5.5, colJade, 5306],
      [-6.5, -1.5, colOrange, 5307], [6.5, -1.5, colYellow, 5308],
    ]) {
      mbConc.addRing(px, 0.16, pz, 0.85, 1.15, 0.34, 24, colCream, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 3, 1.3, 8.4, colDark, col, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (const ax of [-3.5, 3.5]) {
      mbConc.addBox(ax, 0.44, 5.2, 1.6, 0.56, 1.2, colCream, { groundY: 0.16 });
      for (let l = 0; l < 18; l++) {
        const a = (TAU * l) / 18;
        mbBot.addTube([[ax, 0.72, 5.2], [ax + 0.42 * Math.cos(a), 1.15, 5.2 + 0.42 * Math.sin(a)], [ax + 0.68 * Math.cos(a), 0.96, 5.2 + 0.68 * Math.sin(a)]], 0.036, 8, colJade, { groundY: 0.7 });
      }
    }
    childNodes.push(scene.addNode({ name: "vegetation_planters", mesh: grp.index }));
  }

  // 4. architectural_accents (TWO towering Guadalajara Parody Highway Billboards / Espectaculares with catwalks & floodlights!)
  {
    const grp = scene.createMeshGroup("architectural_accents");
    const mbSteel = grp.addPrimitive(matSteel, "espectacular_monopoles_catwalks");
    const mbGlow = grp.addPrimitive(matGlow, "parody_billboard_faces_floods");

    for (const [bx, faceCol] of [[-6.5, colOrange], [6.5, colYellow]]) {
      const bz = -5.8;
      // Heavy tubular steel monopole + flanged baseplate + lattice backing truss + maintenance catwalk!
      mbSteel.addCylinder(bx, 0.16, bz, 0.46, 0.36, 6.2, 24, colDark, { groundY: 0.16 });
      mbSteel.addRing(bx, 0.16, bz, 0.46, 0.78, 0.18, 24, colSilver, { groundY: 0.16 });
      mbSteel.addBox(bx, 8.2, bz, 10.6, 4.2, 0.42, colDark, { groundY: 6.0 });
      mbGlow.addBox(bx, 8.2, bz + 0.24, 10.2, 3.8, 0.06, faceCol, { groundY: 6.2, aoStrength: 0.04 });
      mbGlow.addBox(bx, 8.2, bz - 0.24, 10.2, 3.8, 0.06, colRed, { groundY: 6.2, aoStrength: 0.04 });
      // Maintenance grating catwalk + 5 projecting billboard floodlight arms!
      mbSteel.addBox(bx, 5.95, bz + 0.95, 10.4, 0.08, 0.85, colSilver, { groundY: 5.8 });
      mbSteel.addTube([[bx - 5.2, 6.95, bz + 1.35], [bx + 5.2, 6.95, bz + 1.35]], 0.028, 10, colDark, { groundY: 6.5 });
      for (let f = -2; f <= 2; f++) {
        const fx = bx + f * 2.2;
        mbSteel.addTube([[fx, 6.0, bz + 0.2], [fx, 6.0, bz + 1.85]], 0.036, 10, colDark, { groundY: 6.0 });
        mbGlow.addBox(fx, 6.18, bz + 1.85, 0.44, 0.22, 0.24, colAmber, { groundY: 6.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "architectural_accents", mesh: grp.index }));
  }

  scene.addNode({ name: "P53_Meme_Billboards_Root", children: childNodes, isRoot: true, extras: { shardId: "P53", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P53", title: "Guadalajara Street Signs, Oxxo/Torta Kiosks & Parody Billboards Pack", category: "props", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "P53_gdl_meme_billboards_street_signs.glb", builderScript: "build_P53.mjs",
    lat: 20.68568, lon: -103.45409, catedralOffsetM: [-11081.6, 0.0, -992.0], yawDeg: 0.0,
    dimensionsM: { widthX: 32.0, heightY: 10.6, depthZ: 20.0 }, uiAccentHex: "#FF6B00",
    parts: ["banqueta_curb_modules", "street_furniture_group", "vegetation_planters", "architectural_accents"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P53_gdl_meme_billboards_street_signs.glb:", JSON.stringify(stats));
}

buildMemeBillboardsPack();
