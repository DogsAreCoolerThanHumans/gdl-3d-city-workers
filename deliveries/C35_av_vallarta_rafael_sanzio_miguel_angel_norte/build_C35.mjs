#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C35 — Av. Vallarta Tramo Rafael Sanzio a Miguel Ángel Calzada Norte
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C35_av_vallarta_rafael_sanzio_miguel_angel_norte.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildVallartaSanzioNorte() {
  const scene = new GltfSceneBuilder("C35_Av_Vallarta_Sanzio_MiguelAngel_Norte");

  const matConcrete = scene.addMaterial("Banqueta_Vallarta_Norte", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Fachadas_Comerciales_Vallarta", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.72 });
  const matAzotea = scene.addMaterial("Azoteas_Reflectivas_Vallarta", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.66 });
  const matSteel = scene.addMaterial("Acero_Solares_Vallarta_N", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Comercial_Vallarta_N", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Vallarta_Norte", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesinas_Calidas_Vallarta", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.56, 0.12] });

  const colIvory = hexToLinear("#E7DFD2");
  const colSand = hexToLinear("#CDB69B");
  const colTerra = hexToLinear("#B3633F");
  const colWhite = hexToLinear("#F4F1EB");
  const colDark = hexToLinear("#3C3936");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 120 x 42 m (-60..+60 X, -21..+21 Z), South (+Z: +12..+21) = Av. Vallarta lateral asphalt;
  // Banqueta at Z = +7.5..+12.2 m; Commercial buildings at Z = -20..+7.5 m!

  // 1. Banquetas_016m_Beveled_Curbs
  {
    const grp = scene.createMeshGroup("Banquetas_016m_Beveled_Curbs");
    const mb = grp.addPrimitive(matConcrete, "banquetas_016m_norte");
    mb.addBox(0, 0.02, 0, 120.0, 0.04, 42.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, -4.4, 118.4, 0.16, 33.2, colIvory, { groundY: 0.0 });
    mb.addBox(0, 0.082, 12.25, 118.8, 0.165, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-59.3, 59.3]) mb.addBox(sx, 0.082, -4.4, 0.28, 0.165, 33.4, colWhite, { groundY: 0.0 });
    for (let x = -56; x <= 56; x += 4.0) mb.addBox(x, 0.164, 9.8, 0.04, 0.01, 4.4, colDark, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Banquetas_016m_Beveled_Curbs", mesh: grp.index }));
  }

  // 2. Wheelchair_Corner_Cuts
  {
    const grp = scene.createMeshGroup("Wheelchair_Corner_Cuts");
    const mbConc = grp.addPrimitive(matConcrete, "corner_cuts_ramps");
    const mbTact = grp.addPrimitive(matGlow, "tactile_braille_mats");
    for (const cx of [-58.0, -18.0, 18.0, 58.0]) {
      mbConc.addBox(cx, 0.09, 11.4, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
      mbTact.addBox(cx, 0.168, 11.0, 1.85, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      for (let i = 0; i < 6; i++) mbTact.addCylinder(cx + (i - 2.5) * 0.26, 0.175, 11.0, 0.032, 0.025, 0.016, 8, colOrange, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Corner_Cuts", mesh: grp.index }));
  }

  // 3. Retail_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Retail_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConcrete, "retail_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "apron_grates_and_bollards");
    for (const dx of [-38.0, 0.0, 38.0]) {
      mbConc.addFlatQuad([dx - 4.0, 0.04, 12.6], [dx + 4.0, 0.04, 12.6], [dx + 4.0, 0.168, 8.8], [dx - 4.0, 0.168, 8.8], colWhite, { groundY: 0.0 });
      for (let g = -7; g <= 7; g++) mbSteel.addBox(dx + g * 0.50, 0.168, 8.6, 0.22, 0.02, 0.36, colDark, { groundY: 0.16 });
      for (const bx of [dx - 4.6, dx + 4.6]) mbSteel.addCylinder(bx, 0.16, 11.4, 0.11, 0.10, 0.95, 10, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Retail_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits_Canopies (14 Palms + 18 Ficus shade trees -> crisp lush canopy!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Canopies");
    const mbStone = grp.addPrimitive(matConcrete, "offasphalt_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "vallarta_norte_trees");
    for (let i = 0; i < 12; i++) {
      const px = -54.0 + i * 9.8, pz = 10.4;
      mbStone.addRing(px, 0.16, pz, 0.80, 1.06, 0.14, 14, colWhite, { groundY: 0.16 });
      const h = 8.4 + (i % 3) * 1.0;
      mbStone.addCylinder(px, 0.16, pz, 0.28, 0.16, h, 12, colSand, { rings: 5, groundY: 0.16 });
      for (let f = 0; f < 10; f++) {
        const a = (TAU * f) / 10 + i * 0.5;
        mbBot.addTube([[px, 0.16 + h, pz], [px + 1.3 * Math.cos(a), 1.1 + h, pz + 1.3 * Math.sin(a)], [px + 2.6 * Math.cos(a), -0.1 + h, pz + 2.6 * Math.sin(a)]], 0.16, 7, f % 2 === 0 ? colJade : colJadeLight, { groundY: 0.2 });
      }
    }
    for (const [fx, fz, sd] of [
      [-55, -17.5, 3501], [-36, -17.5, 3502], [-18, -17.5, 3503], [0, -17.5, 3504],
      [18, -17.5, 3505], [36, -17.5, 3506], [55, -17.5, 3507], [-55, 0, 3508], [55, 0, 3509],
      [-28, 10.4, 3510], [10, 10.4, 3511], [44, 10.4, 3512], [-46, 10.4, 3513], [-8, 10.4, 3514], [28, 10.4, 3515],
    ]) {
      mbBot.addTreeCluster(fx, 0.16, fz, 2, 1.8, 8.6, colDark, sd % 2 === 0 ? colJade : colJadeLight, {
        seed: sd,
        planter: true,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Canopies", mesh: grp.index }));
  }

  // 5. MultiVolume_Commercial_Frontage
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Commercial_Frontage");
    const mbSt = grp.addPrimitive(matStucco, "commercial_corner_buildings");
    const mbGlass = grp.addPrimitive(matGlass, "commercial_curtain_glass");
    const mbSteel = grp.addPrimitive(matSteel, "commercial_canopies_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "backlit_warm_fascia_canopies");
    const bldgs = [
      { cx: -41, w: 28, d: 22, h: 14.2, col: colIvory, whiteRoof: true },
      { cx: -11, w: 26, d: 23, h: 16.4, col: colSand, whiteRoof: true },
      { cx: 18, w: 26, d: 22, h: 11.2, col: colTerra, whiteRoof: false },
      { cx: 44, w: 22, d: 22, h: 14.8, col: colWhite, whiteRoof: true },
    ];
    for (const b of bldgs) {
      const cz = -5.5;
      roofs.push({ cx: b.cx, cz, w: b.w, d: b.d, y: 0.16 + b.h, whiteRoof: b.whiteRoof });
      mbSt.addBox(b.cx, 0.16 + b.h * 0.5, cz, b.w, b.h, b.d, b.col, { groundY: 0.16 });
      mbSt.addCorniceProfile(b.cx, 0.16 + b.h - 0.35, cz, 0, 0.72, null, colWhite, { wrapRect: [b.w + 0.4, b.d + 0.4], height: 0.78, groundY: b.h });
      const fz = cz + b.d * 0.5;
      mbGlass.addBox(b.cx, 0.16 + b.h * 0.48, fz + 0.08, b.w - 2.2, b.h - 1.8, 0.16, colDark, { groundY: 0.16 });
      const bays = Math.floor(b.w / 3.4);
      for (let i = 0; i <= bays; i++) {
        const mx = b.cx - (b.w - 2.2) * 0.5 + ((b.w - 2.2) * i) / bays;
        mbSteel.addBox(mx, 0.16 + b.h * 0.48, fz + 0.16, 0.18, b.h - 1.6, 0.30, colDark, { groundY: 0.16 });
      }
      mbSteel.addBox(b.cx, 5.2, fz + 1.8, b.w - 3.0, 0.36, 3.4, colDark, { groundY: 4.5 });
      mbGlow.addBox(b.cx, 5.2, fz + 3.55, b.w - 3.4, 0.24, 0.08, colAmber, { groundY: 4.5, aoStrength: 0.04 });
      mbGlow.addBox(b.cx, 0.16 + b.h - 1.15, fz + 0.24, b.w * 0.55, 1.10, 0.20, colOrange, { groundY: b.h - 2.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Commercial_Frontage", mesh: grp.index }));
  }

  // 6. Azoteas_Reflective_Waterproof
  {
    const grp = scene.createMeshGroup("Azoteas_Reflective_Waterproof");
    const mbAz = grp.addPrimitive(matAzotea, "waterproof_azoteas_norte");
    const mbWall = grp.addPrimitive(matStucco, "azotea_parapets_norte");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Azoteas_Reflective_Waterproof", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_HVAC_Skylights
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_HVAC_Skylights");
    const mbSteel = grp.addPrimitive(matSteel, "norte_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "norte_rooftop_skylights");
    for (const r of roofs) {
      for (let row = 0; row < 3; row++) {
        const rz = r.cz - 6.0 + row * 4.2;
        for (let i = 0; i < 8; i++) {
          const px = r.cx - r.w * 0.38 + (r.w * 0.76 * i) / 7;
          mbSteel.addFlatQuad([px - 0.80, r.y + 0.32, rz + 0.9], [px + 0.80, r.y + 0.32, rz + 0.9], [px + 0.80, r.y + 0.95, rz - 0.9], [px - 0.80, r.y + 0.95, rz - 0.9], colDark, { groundY: r.y });
          mbSteel.addCylinder(px, r.y + 0.04, rz - 0.8, 0.028, 0.028, 0.90, 10, colSand, { groundY: r.y });
        }
      }
      for (const sx of [-3.6, 3.6]) {
        mbGlass.addLathe(r.cx + sx, r.y + 0.28, r.cz + 6.8, [[1.45, 0.0], [0.95, 0.52], [0.0, 0.88]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      }
      mbSteel.addBox(r.cx, r.y + 0.56, r.cz - 8.2, 4.6, 1.05, 2.2, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx - 1.2, r.y + 1.10, r.cz - 8.2, 0.35, 0.48, 0.06, 16, colDark, { groundY: r.y + 1.0 });
      mbSteel.addRing(r.cx + 1.2, r.y + 1.10, r.cz - 8.2, 0.35, 0.48, 0.06, 16, colDark, { groundY: r.y + 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_HVAC_Skylights", mesh: grp.index }));
  }

  scene.addNode({ name: "Vallarta_Sanzio_MiguelAngel_Root", children: childNodes, isRoot: true, extras: { shardId: "C35", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C35", title: "Av. Vallarta Tramo Rafael Sanzio a Miguel Angel Calzada Norte", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C35_av_vallarta_rafael_sanzio_miguel_angel_norte.glb", builderScript: "build_C35.mjs",
    lat: 20.67885, lon: -103.42725, catedralOffsetM: [-8291.2, 0.0, -235.8], yawDeg: 92.0,
    dimensionsM: { widthX: 120.0, heightY: 18.0, depthZ: 42.0 }, uiAccentHex: "#D8914E",
    parts: ["Vallarta_Sanzio_MiguelAngel_Root", "Banquetas_016m_Beveled_Curbs", "Wheelchair_Corner_Cuts", "Retail_Driveway_Aprons", "OffAsphalt_TreePits_Canopies", "MultiVolume_Commercial_Frontage", "Azoteas_Reflective_Waterproof", "Rooftop_Solar_HVAC_Skylights"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C35_av_vallarta_rafael_sanzio_miguel_angel_norte.glb:", JSON.stringify(stats));
}

buildVallartaSanzioNorte();
