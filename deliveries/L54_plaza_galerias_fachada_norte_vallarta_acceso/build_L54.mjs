#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L54 — Plaza Galerías Fachada Norte Av. Vallarta y Acceso Vehicular
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L54_plaza_galerias_fachada_norte_vallarta_acceso.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPlazaGaleriasNorte() {
  const scene = new GltfSceneBuilder("L54_Plaza_Galerias_Fachada_Norte");

  const matConc = scene.addMaterial("Banqueta_Galerias_Norte", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matLimestone = scene.addMaterial("Caliza_Galerias_Norte", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.74 });
  const matSteel = scene.addMaterial("Acero_Totem_HVAC_GN", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Accesos_GN", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Galerias_Norte", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesina_Totem_Galerias", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.54, 0.10] });

  const colIvory = hexToLinear("#EEE7DB");
  const colSand = hexToLinear("#D4BCA0");
  const colTerra = hexToLinear("#B5643E");
  const colWhite = hexToLinear("#F5F2EC");
  const colDark = hexToLinear("#383533");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#46825A");

  const childNodes = [];
  // Dimensions: 112 x 44 m (-56..+56 X, -22..+22 Z), heightY = 20.8 m

  // 1. Vallarta_Sidewalk_016m_Curbs
  {
    const grp = scene.createMeshGroup("Vallarta_Sidewalk_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "gn_sidewalks_016m");
    mb.addBox(0, 0.02, 0, 112.0, 0.04, 44.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 4.0, 110.2, 0.16, 34.0, colIvory, { groundY: 0.0 });
    mb.addBox(0, 0.085, -13.0, 110.6, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (let x = -52; x <= 52; x += 4.0) mb.addBox(x, 0.164, -10.4, 0.04, 0.01, 4.8, colDark, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Vallarta_Sidewalk_016m_Curbs", mesh: grp.index }));
  }

  // 2. Vehicular_Entry_Apron_Islands (Multi-lane Plaza Galerías vehicular gateway + toll/curb islands!)
  {
    const grp = scene.createMeshGroup("Vehicular_Entry_Apron_Islands");
    const mbConc = grp.addPrimitive(matConc, "vehicular_apron_islands");
    const mbSteel = grp.addPrimitive(matSteel, "entry_gate_arms_and_canopy");
    for (const dx of [-32.0, 26.0]) {
      mbConc.addFlatQuad([dx - 6.5, 0.04, -13.4], [dx + 6.5, 0.04, -13.4], [dx + 6.5, 0.168, -7.2], [dx - 6.5, 0.168, -7.2], colWhite, { groundY: 0.0 });
      // Central divided parking entry curb island + automated barrier booth
      mbConc.addBox(dx, 0.18, -10.2, 1.8, 0.28, 6.2, colSand, { groundY: 0.04 });
      mbSteel.addBox(dx, 0.95, -10.2, 1.1, 1.25, 1.4, colDark, { groundY: 0.3 });
      for (const sx of [-1, 1]) mbSteel.addTube([[dx + sx * 0.55, 0.98, -10.2], [dx + sx * 3.85, 0.98, -10.2]], 0.045, 8, colOrange, { groundY: 0.8 });
    }
    childNodes.push(scene.addNode({ name: "Vehicular_Entry_Apron_Islands", mesh: grp.index }));
  }

  // 3. Wheelchair_Ramps_And_Bollards
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_And_Bollards");
    const mbConc = grp.addPrimitive(matConc, "gn_ada_ramps");
    const mbSteel = grp.addPrimitive(matSteel, "gn_safety_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "gn_tactile_mats");
    for (const cx of [-52, -16, 12, 52]) {
      mbConc.addBox(cx, 0.09, -12.2, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
      mbGlow.addBox(cx, 0.168, -11.8, 1.85, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    }
    for (let x = -50; x <= 50; x += 4.0) {
      if (Math.abs(x + 32) < 6 || Math.abs(x - 26) < 6) continue;
      mbSteel.addLathe(x, 0.16, -12.0, [[0.11, 0.0], [0.09, 0.85], [0.0, 0.94]], 14, colDark, { groundY: 0.16 });
      mbGlow.addRing(x, 0.72, -12.0, 0.088, 0.098, 0.08, 14, colAmber, { groundY: 0.7, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_And_Bollards", mesh: grp.index }));
  }

  // 4. Sculptural_Mall_Totem_Pylon (Iconic 20.5 m Plaza Galerías Av. Vallarta totem tower!)
  {
    const grp = scene.createMeshGroup("Sculptural_Mall_Totem_Pylon");
    const mbStone = grp.addPrimitive(matLimestone, "galerias_totem_tower");
    const mbSteel = grp.addPrimitive(matSteel, "totem_steel_fins");
    const mbGlow = grp.addPrimitive(matGlow, "totem_illuminated_panels");

    const tx = 44.0, tz = -15.5;
    mbStone.addBox(tx, 0.55, tz, 6.2, 1.1, 3.2, colSand, { groundY: 0.0 });
    mbStone.addBox(tx, 10.6, tz, 4.4, 19.2, 1.9, colIvory, { groundY: 1.1 });
    mbSteel.addBox(tx, 20.4, tz, 5.2, 0.65, 2.4, colDark, { groundY: 19.0 });
    mbGlow.addBox(tx, 17.8, tz, 3.8, 3.2, 2.05, colOrange, { groundY: 16.0, aoStrength: 0.04 });
    for (let i = 0; i < 5; i++) mbGlow.addBox(tx, 3.6 + i * 2.55, tz, 3.4, 1.65, 2.02, i % 2 === 0 ? colAmber : colWhite, { groundY: 2.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Sculptural_Mall_Totem_Pylon", mesh: grp.index }));
  }

  // 5. MultiVolume_North_Facade_Massing (Monumental limestone Plaza Galerías North elevation!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_North_Facade_Massing");
    const mbStone = grp.addPrimitive(matLimestone, "galerias_north_facade");
    const mbGlass = grp.addPrimitive(matGlass, "galerias_entry_curtainwall");
    const mbSteel = grp.addPrimitive(matSteel, "galerias_canopies_louvers");
    const mbGlow = grp.addPrimitive(matGlow, "galerias_north_marquees");

    const vols = [
      { cx: -35, w: 32, d: 24, h: 15.6, col: colIvory },
      { cx: 0, w: 36, d: 26, h: 18.4, col: colSand },
      { cx: 36, w: 32, d: 24, h: 14.8, col: colTerra },
    ];
    for (const v of vols) {
      const cz = 6.5;
      roofs.push({ cx: v.cx, cz, w: v.w, d: v.d, y: 0.16 + v.h });
      mbStone.addBox(v.cx, 0.16 + v.h * 0.5, cz, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      mbStone.addCorniceProfile(v.cx, 0.16 + v.h - 0.35, cz, 0, 0.85, null, colWhite, { wrapRect: [v.w + 0.5, v.d + 0.5], height: 0.92, groundY: v.h });
      const fz = cz - v.d * 0.5;
      mbGlass.addBox(v.cx, 0.16 + v.h * 0.48, fz - 0.08, v.w * 0.68, v.h - 2.4, 0.18, colDark, { groundY: 0.16 });
      for (let i = -4; i <= 4; i++) mbSteel.addBox(v.cx + i * 2.8, 0.16 + v.h * 0.48, fz - 0.18, 0.22, v.h - 2.2, 0.38, colDark, { groundY: 0.16 });
      mbSteel.addBox(v.cx, 5.4, fz - 2.2, v.w * 0.72, 0.42, 4.2, colDark, { groundY: 5.0 });
      mbGlow.addBox(v.cx, 0.16 + v.h - 1.4, fz - 0.28, v.w * 0.52, 1.25, 0.24, colOrange, { groundY: v.h - 2.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_North_Facade_Massing", mesh: grp.index }));
  }

  // 6. OffAsphalt_Shade_TreePits (20 Sculpted Av. Vallarta frontage trees!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_Shade_TreePits");
    const mbStone = grp.addPrimitive(matConc, "gn_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "gn_shade_trees");
    const pits = [
      [-50, -10.8], [-42, -10.8], [-22, -10.8], [-12, -10.8], [-4, -10.8], [4, -10.8], [14, -10.8], [36, -10.8], [50, -10.8],
      [-52, 4], [-52, 16], [52, 4], [52, 16], [-32, 20], [-10, 20], [10, 20], [32, 20],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.80, 1.08, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.3, 8.8 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 5420 + i * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Shade_TreePits", mesh: grp.index }));
  }

  // 7. Rooftop_Skylights_HVAC_Penthouses
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_HVAC_Penthouses");
    const mbAz = grp.addPrimitive(matLimestone, "gn_white_azoteas_parapets");
    const mbSteel = grp.addPrimitive(matSteel, "gn_rooftop_hvac_penthouses");
    const mbGlass = grp.addPrimitive(matGlass, "gn_rooftop_skylights");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colWhite, { groundY: r.y });
      mbAz.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbAz.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbGlass.addLathe(r.cx, r.y + 0.28, r.cz - 3.5, [[2.6, 0.0], [1.7, 0.72], [0.0, 1.25]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbAz.addBox(r.cx, r.y + 0.75, r.cz + 6.2, 9.5, 1.5, 5.2, colSand, { groundY: r.y });
      for (const hx of [-2.8, 0.0, 2.8]) {
        mbSteel.addBox(r.cx + hx, r.y + 0.62, r.cz + 6.2, 2.2, 1.15, 1.8, colWhite, { groundY: r.y });
        mbSteel.addRing(r.cx + hx, r.y + 1.22, r.cz + 6.2, 0.36, 0.50, 0.06, 18, colDark, { groundY: r.y + 1.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_HVAC_Penthouses", mesh: grp.index }));
  }

  scene.addNode({ name: "PlazaGalerias_Norte_Root", children: childNodes, isRoot: true, extras: { shardId: "L54", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L54", title: "Plaza Galerias Fachada Norte Av. Vallarta y Acceso Vehicular", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L54_plaza_galerias_fachada_norte_vallarta_acceso.glb", builderScript: "build_L54.mjs",
    lat: 20.67835, lon: -103.43245, catedralOffsetM: [-8831.8, 0.0, -180.5], yawDeg: 0.0,
    dimensionsM: { widthX: 112.0, heightY: 21.0, depthZ: 44.0 }, uiAccentHex: "#FF6B00",
    parts: ["PlazaGalerias_Norte_Root", "Vallarta_Sidewalk_016m_Curbs", "Vehicular_Entry_Apron_Islands", "Wheelchair_Ramps_And_Bollards", "Sculptural_Mall_Totem_Pylon", "MultiVolume_North_Facade_Massing", "OffAsphalt_Shade_TreePits", "Rooftop_Skylights_HVAC_Penthouses"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L54_plaza_galerias_fachada_norte_vallarta_acceso.glb:", JSON.stringify(stats));
}

buildPlazaGaleriasNorte();
