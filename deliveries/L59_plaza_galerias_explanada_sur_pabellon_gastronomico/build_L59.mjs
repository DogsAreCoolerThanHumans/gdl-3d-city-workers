#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L59 — Plaza Galerías Explanada Sur y Pabellón Gastronómico Exterior
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L59_plaza_galerias_explanada_sur_pabellon_gastronomico.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildGaleriasExplanadaSur() {
  const scene = new GltfSceneBuilder("L59_Plaza_Galerias_Explanada_Sur");

  const matConc = scene.addMaterial("Explanada_016m_Galerias", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStucco = scene.addMaterial("Pabellon_Gastronomico_Stucco", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.76 });
  const matTimber = scene.addMaterial("Pergolas_Madera_Galerias", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.72 });
  const matSteel = scene.addMaterial("Acero_HVAC_Pergolas_G", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Restaurantes_G", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Explanada_Galerias", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Uplights_Y_Marquesinas_G", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCream = hexToLinear("#EDE4D6");
  const colSand = hexToLinear("#D2B38E");
  const colTerra = hexToLinear("#B66540");
  const colWhite = hexToLinear("#F4F1EB");
  const colDark = hexToLinear("#3E3A37");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#46825A");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 78 x 52 m (-39..+39 X, -26..+26 Z), heightY ~16.2 m

  // 1. Raised_Esplanade_016m_BeveledCurbs
  {
    const grp = scene.createMeshGroup("Raised_Esplanade_016m_BeveledCurbs");
    const mb = grp.addPrimitive(matConc, "galerias_esplanade_016m");
    mb.addBox(0, 0.02, 0, 78.0, 0.04, 52.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 76.2, 0.16, 50.2, colCream, { groundY: 0.0 });
    for (const sz of [-25.2, 25.2]) mb.addBox(0, 0.085, sz, 76.6, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-38.2, 38.2]) mb.addBox(sx, 0.085, 0, 0.28, 0.17, 50.6, colWhite, { groundY: 0.0 });
    // Architectural stone seating benches lining open-air dining plaza
    for (const bx of [-26, -12, 12, 26]) mb.addBox(bx, 0.44, 21.5, 4.4, 0.56, 1.05, colSand, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Raised_Esplanade_016m_BeveledCurbs", mesh: grp.index }));
  }

  // 2. Wheelchair_Ramps_Tactile
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Tactile");
    const mbConc = grp.addPrimitive(matConc, "galerias_ada_ramps");
    const mbTact = grp.addPrimitive(matGlow, "galerias_tactile_pads");
    for (const cx of [-34, -14, 14, 34]) {
      mbConc.addBox(cx, 0.09, 24.4, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
      mbTact.addBox(cx, 0.168, 24.0, 1.85, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      for (let i = 0; i < 6; i++) mbTact.addCylinder(cx + (i - 2.5) * 0.26, 0.176, 24.0, 0.030, 0.024, 0.015, 8, colOrange, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Tactile", mesh: grp.index }));
  }

  // 3. OffAsphalt_TreePits_Uplights (14 Sculptural tree pits + warm uplight rings!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Uplights");
    const mbStone = grp.addPrimitive(matConc, "galerias_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "galerias_esplanade_trees");
    const mbGlow = grp.addPrimitive(matGlow, "tree_pit_uplight_rings");
    const pits = [
      [-34, 18], [-20, 18], [-6, 18], [6, 18], [20, 18], [34, 18],
      [-34, 4], [34, 4], [-34, -12], [34, -12], [-22, -23], [0, -23], [22, -23], [0, 12],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.85, 1.15, 0.22, 16, colWhite, { groundY: 0.16 });
      mbGlow.addRing(px, 0.36, pz, 0.72, 0.84, 0.06, 16, colAmber, { groundY: 0.3, aoStrength: 0.04 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.4, 8.6 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 5900 + i * 31,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Uplights", mesh: grp.index }));
  }

  // 4. Timber_Steel_Dining_Pergolas (3 Sweeping outdoor restaurant dining terraces!)
  {
    const grp = scene.createMeshGroup("Timber_Steel_Dining_Pergolas");
    const mbSteel = grp.addPrimitive(matSteel, "dining_pergola_steel_frames");
    const mbWood = grp.addPrimitive(matTimber, "dining_pergola_timber_louvers");
    const mbGlow = grp.addPrimitive(matGlow, "dining_festoon_lights");

    for (const px of [-22, 0, 22]) {
      const pz = 7.5;
      for (const [cx, cz] of [[px - 7.5, pz - 4.2], [px + 7.5, pz - 4.2], [px + 7.5, pz + 4.2], [px - 7.5, pz + 4.2]]) {
        mbSteel.addCylinder(cx, 0.16, cz, 0.13, 0.11, 3.85, 12, colDark, { groundY: 0.16 });
      }
      mbSteel.addBox(px, 4.05, pz - 4.2, 15.6, 0.22, 0.22, colDark, { groundY: 3.8 });
      mbSteel.addBox(px, 4.05, pz + 4.2, 15.6, 0.22, 0.22, colDark, { groundY: 3.8 });
      // 22 Rhythmic laminated hardwood pergola shade slats per dining terrace
      for (let s = 0; s < 22; s++) {
        const sx = px - 7.4 + (14.8 * s) / 21;
        mbWood.addBox(sx, 4.22, pz, 0.14, 0.24, 9.2, s % 2 === 0 ? colSand : colTerra, { groundY: 4.0 });
      }
      // 6 Outdoor dining tables & chairs beneath each pergola + warm glowing festoon globes
      for (let t = 0; t < 6; t++) {
        const tx = px - 5.5 + t * 2.2;
        mbSteel.addCylinder(tx, 0.16, pz, 0.22, 0.05, 0.76, 10, colDark, { groundY: 0.16 });
        mbWood.addCylinder(tx, 0.92, pz, 0.56, 0.56, 0.05, 14, colCream, { groundY: 0.8 });
        mbGlow.addSphere(tx, 3.85, pz, 0.09, 0.11, 0.09, 7, 10, colAmber, { groundY: 3.5, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Timber_Steel_Dining_Pergolas", mesh: grp.index }));
  }

  // 5. MultiVolume_Restaurant_Facades (Stepped 2-to-3 story gastronomic pavilions!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Restaurant_Facades");
    const mbSt = grp.addPrimitive(matStucco, "restaurant_pavilion_volumes");
    const mbGlass = grp.addPrimitive(matGlass, "restaurant_curtain_glass");
    const mbGlow = grp.addPrimitive(matGlow, "restaurant_warm_marquees");

    const pavs = [
      { cx: -24, w: 22, d: 18, h: 11.4, col: colCream, whiteRoof: true },
      { cx: 0, w: 24, d: 20, h: 15.2, col: colSand, whiteRoof: true },
      { cx: 24, w: 22, d: 18, h: 10.6, col: colTerra, whiteRoof: false },
    ];
    for (const p of pavs) {
      const cz = -9.5;
      roofs.push({ cx: p.cx, cz, w: p.w, d: p.d, y: 0.16 + p.h, whiteRoof: p.whiteRoof });
      mbSt.addBox(p.cx, 0.16 + p.h * 0.5, cz, p.w, p.h, p.d, p.col, { groundY: 0.16 });
      mbSt.addCorniceProfile(p.cx, 0.16 + p.h - 0.35, cz, 0, 0.72, null, colWhite, { wrapRect: [p.w + 0.4, p.d + 0.4], height: 0.78, groundY: p.h });
      const fz = cz + p.d * 0.5;
      mbGlass.addBox(p.cx, 0.16 + p.h * 0.45, fz + 0.08, p.w - 2.4, p.h - 2.2, 0.16, colDark, { groundY: 0.16 });
      mbGlow.addBox(p.cx, 0.16 + p.h - 1.35, fz + 0.24, p.w * 0.58, 1.05, 0.18, colOrange, { groundY: p.h - 2.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Restaurant_Facades", mesh: grp.index }));
  }

  // 6. Terracotta_White_Waterproof_Roofs
  {
    const grp = scene.createMeshGroup("Terracotta_White_Waterproof_Roofs");
    const mbAz = grp.addPrimitive(matStucco, "galerias_waterproof_roofs");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbAz.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      mbAz.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      mbAz.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
      mbAz.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Waterproof_Roofs", mesh: grp.index }));
  }

  // 7. Rooftop_Skylights_Exhaust_HVAC (Kitchen exhaust hoods, screened HVAC & skylights!)
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_Exhaust_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "kitchen_exhaust_and_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "galerias_rooftop_skylights");
    for (const r of roofs) {
      mbGlass.addLathe(r.cx, r.y + 0.28, r.cz + 2.5, [[2.2, 0.0], [1.4, 0.65], [0.0, 1.15]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx - 4.2, r.y + 0.62, r.cz - 3.8, 6.2, 1.15, 4.2, colSand, { groundY: r.y });
      for (const hx of [-5.8, -2.6, 3.8, 6.8]) {
        mbSteel.addBox(r.cx + hx, r.y + 0.52, r.cz - 3.8, 1.9, 0.96, 1.5, colWhite, { groundY: r.y });
        mbSteel.addRing(r.cx + hx, r.y + 1.04, r.cz - 3.8, 0.28, 0.40, 0.06, 16, colDark, { groundY: r.y + 0.9 });
        // Commercial restaurant stainless grease-exhaust mushroom hood
        mbSteel.addCylinder(r.cx + hx, r.y + 0.08, r.cz + 5.8, 0.28, 0.26, 0.62, 16, colWhite, { groundY: r.y });
        mbSteel.addLathe(r.cx + hx, r.y + 0.70, r.cz + 5.8, [[0.52, 0.0], [0.40, 0.24], [0.14, 0.38], [0.0, 0.40]], 18, colDark, { groundY: r.y + 0.6 });
      }
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_Exhaust_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "Galerias_ExplanadaSur_Root", children: childNodes, isRoot: true, extras: { shardId: "L59", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L59", title: "Plaza Galerias Explanada Sur y Pabellon Gastronomico Exterior", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L59_plaza_galerias_explanada_sur_pabellon_gastronomico.glb", builderScript: "build_L59.mjs",
    lat: 20.67565, lon: -103.43145, catedralOffsetM: [-8727.9, 0.0, 118.5], yawDeg: 0.0,
    dimensionsM: { widthX: 78.0, heightY: 16.5, depthZ: 52.0 }, uiAccentHex: "#FFB74D",
    parts: ["Galerias_ExplanadaSur_Root", "Raised_Esplanade_016m_BeveledCurbs", "Wheelchair_Ramps_Tactile", "OffAsphalt_TreePits_Uplights", "Timber_Steel_Dining_Pergolas", "MultiVolume_Restaurant_Facades", "Terracotta_White_Waterproof_Roofs", "Rooftop_Skylights_Exhaust_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L59_plaza_galerias_explanada_sur_pabellon_gastronomico.glb:", JSON.stringify(stats));
}

buildGaleriasExplanadaSur();
