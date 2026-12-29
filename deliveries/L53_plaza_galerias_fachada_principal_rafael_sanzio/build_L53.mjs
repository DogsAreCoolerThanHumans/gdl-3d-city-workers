#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L53 — Plaza Galerías Fachada Principal Av. Rafael Sanzio
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L53_plaza_galerias_fachada_principal_rafael_sanzio.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPlazaGaleriasSanzio() {
  const scene = new GltfSceneBuilder("L53_Plaza_Galerias_Fachada_Principal");

  const matConc = scene.addMaterial("Explanada_016m_Sanzio", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matTrav = scene.addMaterial("Travertino_Galerias_Sanzio", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72 });
  const matSteel = scene.addMaterial("Acero_Marquesina_Pilon", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Cristal_Portal_Galerias", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Palmas_Galerias_Sanzio", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesina_Galerias_Naranja", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.52, 0.08] });

  const colIvory = hexToLinear("#EFE8DC");
  const colSand = hexToLinear("#D8C1A2");
  const colTerra = hexToLinear("#B8663D");
  const colWhite = hexToLinear("#F6F3ED");
  const colDark = hexToLinear("#363331");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 116 x 42 m (-58..+58 X, -21..+21 Z), heightY = 21.8 m

  // 1. Pedestrian_Esplanade_016m_Curbs
  {
    const grp = scene.createMeshGroup("Pedestrian_Esplanade_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "gs_esplanade_016m");
    mb.addBox(0, 0.02, 0, 116.0, 0.04, 42.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, -3.5, 114.2, 0.16, 33.0, colIvory, { groundY: 0.0 });
    mb.addBox(0, 0.085, 13.0, 114.6, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (let x = -54; x <= 54; x += 4.0) mb.addBox(x, 0.164, 10.2, 0.04, 0.01, 5.2, colDark, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Pedestrian_Esplanade_016m_Curbs", mesh: grp.index }));
  }

  // 2. Wheelchair_Ramps_And_DropOff
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_And_DropOff");
    const mbConc = grp.addPrimitive(matConc, "gs_ada_ramps_dropoff");
    const mbGlow = grp.addPrimitive(matGlow, "gs_tactile_mats");
    for (const cx of [-52, -16, 16, 52]) {
      mbConc.addBox(cx, 0.09, 12.2, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
      mbGlow.addBox(cx, 0.168, 11.8, 1.85, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    }
    // Sweeping VIP passenger drop-off recess apron centered in front of grand portal!
    mbConc.addFlatQuad([-14, 0.04, 13.4], [14, 0.04, 13.4], [11, 0.168, 9.2], [-11, 0.168, 9.2], colWhite, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_And_DropOff", mesh: grp.index }));
  }

  // 3. OffAsphalt_Palm_Planters (16 Sculpted royal palms + ficus trees lining Rafael Sanzio esplanade!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_Palm_Planters");
    const mbConc = grp.addPrimitive(matConc, "gs_palm_planters");
    const mbBot = grp.addPrimitive(matBot, "gs_palms_and_trees");
    for (let i = 0; i < 12; i++) {
      const px = -52.0 + i * 9.45;
      if (Math.abs(px) < 12.0) continue;
      mbConc.addRing(px, 0.16, 10.6, 0.85, 1.15, 0.22, 16, colWhite, { groundY: 0.16 });
      const h = 9.2 + (i % 3) * 0.9;
      mbConc.addCylinder(px, 0.16, 10.6, 0.28, 0.16, h, 14, colSand, { rings: 6, groundY: 0.16 });
      for (let f = 0; f < 14; f++) {
        const a = (TAU * f) / 14 + i * 0.4;
        mbBot.addTube([[px, 0.16 + h, 10.6], [px + 1.4 * Math.cos(a), 1.2 + h, 10.6 + 1.4 * Math.sin(a)], [px + 2.8 * Math.cos(a), -0.1 + h, 10.6 + 2.8 * Math.sin(a)]], 0.16, 8, colJade, { groundY: 0.2 });
      }
    }
    for (const [fx, fz, sd] of [
      [-54, -8, 5301], [54, -8, 5302], [-46, -18, 5303], [-32, -18, 5304], [-18, -18, 5305], [0, -18, 5306],
      [18, -18, 5307], [32, -18, 5308], [46, -18, 5309], [-54, 4, 5310], [54, 4, 5311],
      [-40, 10.6, 5312], [-22, 10.6, 5313], [22, 10.6, 5314], [40, 10.6, 5315],
    ]) {
      mbBot.addTreeCluster(fx, 0.16, fz, 2, 1.6, 9.0, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 14 });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Palm_Planters", mesh: grp.index }));
  }

  // 4. Monumental_Glazed_Entrance_Portal (Sweeping double-height glass portal!)
  {
    const grp = scene.createMeshGroup("Monumental_Glazed_Entrance_Portal");
    const mbGlass = grp.addPrimitive(matGlass, "galerias_main_portal_glass");
    const mbSteel = grp.addPrimitive(matSteel, "galerias_portal_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "galerias_main_sign_logo");

    mbGlass.addBox(0, 9.6, 5.6, 30.0, 18.8, 0.36, colDark, { groundY: 0.16 });
    for (let x = -14; x <= 14; x += 2.8) mbSteel.addBox(x, 9.6, 5.8, 0.22, 18.8, 0.48, colDark, { groundY: 0.16 });
    for (let y = 3.6; y <= 16.0; y += 3.6) mbSteel.addBox(0, y, 5.8, 30.4, 0.22, 0.45, colDark, { groundY: y });
    mbGlow.addBox(0, 19.6, 6.2, 22.0, 1.85, 0.32, colOrange, { groundY: 18.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Monumental_Glazed_Entrance_Portal", mesh: grp.index }));
  }

  // 5. MultiVolume_Anchor_Facade_Wings
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Anchor_Facade_Wings");
    const mbTrav = grp.addPrimitive(matTrav, "galerias_anchor_wings");
    const vols = [
      { cx: -36.0, w: 36.0, d: 22.0, h: 17.6, col: colIvory },
      { cx: 0.0, w: 34.0, d: 24.0, h: 20.6, col: colSand },
      { cx: 36.0, w: 36.0, d: 22.0, h: 16.8, col: colTerra },
    ];
    for (const v of vols) {
      const cz = -6.0;
      roofs.push({ cx: v.cx, cz, w: v.w, d: v.d, y: 0.16 + v.h });
      mbTrav.addBox(v.cx, 0.16 + v.h * 0.5, cz, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      mbTrav.addCorniceProfile(v.cx, 0.16 + v.h - 0.35, cz, 0, 0.85, null, colWhite, { wrapRect: [v.w + 0.5, v.d + 0.5], height: 0.92, groundY: v.h });
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Anchor_Facade_Wings", mesh: grp.index }));
  }

  // 6. Cantilevered_Steel_Canopy_Pylon (Dramatic cantilevered entrance canopy + landmark pylon!)
  {
    const grp = scene.createMeshGroup("Cantilevered_Steel_Canopy_Pylon");
    const mbSteel = grp.addPrimitive(matSteel, "cantilevered_entry_canopy");
    const mbGlow = grp.addPrimitive(matGlow, "canopy_soffit_and_pylon_glow");
    mbSteel.addBox(0, 6.2, 9.2, 34.0, 0.55, 7.6, colDark, { groundY: 5.5 });
    mbGlow.addBox(0, 5.88, 9.2, 30.0, 0.08, 6.2, colAmber, { groundY: 5.5, aoStrength: 0.04 });
    for (const sx of [-14, -5, 5, 14]) mbSteel.addCylinder(sx, 0.16, 11.8, 0.32, 0.26, 6.0, 14, colDark, { groundY: 0.16 });
    // Sculptural landmark vertical pylon blade on South-East corner
    mbSteel.addBox(48.0, 10.6, 11.2, 3.6, 20.8, 1.8, colDark, { groundY: 0.16 });
    mbGlow.addBox(48.0, 17.8, 11.2, 2.8, 3.6, 1.95, colOrange, { groundY: 16.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Cantilevered_Steel_Canopy_Pylon", mesh: grp.index }));
  }

  // 7. White_Waterproof_Roof_Skylights_HVAC
  {
    const grp = scene.createMeshGroup("White_Waterproof_Roof_Skylights_HVAC");
    const mbTrav = grp.addPrimitive(matTrav, "gs_white_roof_parapets");
    const mbSteel = grp.addPrimitive(matSteel, "gs_rooftop_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "gs_rooftop_skylights");
    for (const r of roofs) {
      mbTrav.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colWhite, { groundY: r.y });
      mbTrav.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbTrav.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbGlass.addLathe(r.cx, r.y + 0.28, r.cz + 2.5, [[2.6, 0.0], [1.7, 0.72], [0.0, 1.25]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbTrav.addBox(r.cx, r.y + 0.72, r.cz - 5.2, 9.2, 1.4, 4.8, colSand, { groundY: r.y });
      for (const hx of [-2.8, 0.0, 2.8]) {
        mbSteel.addBox(r.cx + hx, r.y + 0.62, r.cz - 5.2, 2.2, 1.15, 1.8, colWhite, { groundY: r.y });
        mbSteel.addRing(r.cx + hx, r.y + 1.22, r.cz - 5.2, 0.36, 0.50, 0.06, 18, colDark, { groundY: r.y + 1.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "White_Waterproof_Roof_Skylights_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "PlazaGalerias_Sanzio_Root", children: childNodes, isRoot: true, extras: { shardId: "L53", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L53", title: "Plaza Galerias Fachada Principal Av. Rafael Sanzio", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L53_plaza_galerias_fachada_principal_rafael_sanzio.glb", builderScript: "build_L53.mjs",
    lat: 20.67685, lon: -103.43165, catedralOffsetM: [-8748.7, 0.0, -14.4], yawDeg: 90.0,
    dimensionsM: { widthX: 116.0, heightY: 22.0, depthZ: 42.0 }, uiAccentHex: "#FF6B00",
    parts: ["PlazaGalerias_Sanzio_Root", "Pedestrian_Esplanade_016m_Curbs", "Wheelchair_Ramps_And_DropOff", "OffAsphalt_Palm_Planters", "Monumental_Glazed_Entrance_Portal", "MultiVolume_Anchor_Facade_Wings", "Cantilevered_Steel_Canopy_Pylon", "White_Waterproof_Roof_Skylights_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L53_plaza_galerias_fachada_principal_rafael_sanzio.glb:", JSON.stringify(stats));
}

buildPlazaGaleriasSanzio();
