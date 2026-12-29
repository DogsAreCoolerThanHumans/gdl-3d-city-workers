#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: C171 — Av. Vallarta Poniente & Ciudad Granja Gateway
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "C171_av_vallarta_ciudad_granja_gate.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildVallartaCiudadGranjaGate() {
  const scene = new GltfSceneBuilder("C171_Av_Vallarta_Ciudad_Granja_Gateway");
  const matRoad = scene.addMaterial("Asfalto_Vallarta_C171", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.88 });
  const matConc = scene.addMaterial("Banqueta_016m_C171", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStucco = scene.addMaterial("Plazas_Gateway_C171", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.74 });
  const matSteel = scene.addMaterial("Acero_Solares_C171", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Gateway_C171", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Jacarandas_Ficus_C171", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesinas_Gateway_Ambar_C171", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.56, 0.12] });

  const colAsphalt = hexToLinear("#383533");
  const colCream = hexToLinear("#EEE5D8");
  const colSand = hexToLinear("#D2B694");
  const colTerra = hexToLinear("#B65E3B");
  const colWhite = hexToLinear("#F5F2EC");
  const colDark = hexToLinear("#363330");
  const colJade = hexToLinear("#2D6A4F");
  const colJacaranda = hexToLinear("#8B5E99");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. road_cobble_asphalt
  {
    const grp = scene.createMeshGroup("road_cobble_asphalt");
    const mb = grp.addPrimitive(matRoad, "vallarta_gateway_asphalt");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 32.0, colAsphalt, { groundY: 0.0 });
    for (let x = -30; x <= 30; x += 5.5) mb.addBox(x, 0.045, 14.2, 2.6, 0.014, 0.20, colWhite, { groundY: 0.04 });
    childNodes.push(scene.addNode({ name: "road_cobble_asphalt", mesh: grp.index }));
  }

  // 2. banqueta_016m_curbs
  {
    const grp = scene.createMeshGroup("banqueta_016m_curbs");
    const mbConc = grp.addPrimitive(matConc, "vallarta_gateway_banquetas");
    const mbGlow = grp.addPrimitive(matGlow, "vallarta_tactile_domes");
    const mbSteel = grp.addPrimitive(matSteel, "vallarta_cochera_grates");

    mbConc.addBox(0, 0.08, -1.8, 66.4, 0.16, 27.6, colCream, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, 12.02, 66.8, 0.17, 0.28, colWhite, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, -15.62, 66.8, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-31.8, 31.8]) {
      mbConc.addFlatQuad([sx - 1.2, 0.04, 12.6], [sx + 1.2, 0.04, 12.6], [sx + 1.2, 0.168, 11.2], [sx - 1.2, 0.168, 11.2], colWhite, { groundY: 0.0 });
      mbGlow.addBox(sx, 0.168, 11.0, 2.0, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      for (let i = -3; i <= 3; i++) mbGlow.addCylinder(sx + i * 0.26, 0.176, 11.0, 0.030, 0.024, 0.015, 10, colOrange, { groundY: 0.16 });
    }
    for (const dx of [-21.0, 21.0]) {
      mbConc.addFlatQuad([dx - 2.8, 0.04, 12.6], [dx + 2.8, 0.04, 12.6], [dx + 2.8, 0.168, 10.2], [dx - 2.8, 0.168, 10.2], colSand, { groundY: 0.0 });
      for (let g = -6; g <= 6; g++) mbSteel.addBox(dx + g * 0.42, 0.168, 10.1, 0.16, 0.02, 0.34, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_curbs", mesh: grp.index }));
  }

  // 3. entrance_main (100% OPEN 2.6m x 3.2m contemporary Av. Vallarta plaza gateway portal at localX=0, localZ=10.0!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSt = grp.addPrimitive(matStucco, "gateway_foyer_walls");
    const mbSteel = grp.addPrimitive(matSteel, "gateway_portal_canopy");
    const mbGlow = grp.addPrimitive(matGlow, "gateway_portal_glow");

    for (const sx of [-1.52, 1.52]) mbSteel.addBox(sx, 1.78, 10.15, 0.28, 3.24, 0.45, colDark, { groundY: 0.16 });
    mbSteel.addBox(0, 3.58, 10.75, 4.10, 0.26, 1.75, colDark, { groundY: 3.4 });
    mbGlow.addBox(0, 3.78, 11.60, 3.4, 0.26, 0.10, colOrange, { groundY: 3.6, aoStrength: 0.04 });
    // Furnished 5.5m deep hollow lobby behind entrance_main
    mbSt.addBox(-4.6, 1.80, 7.25, 0.28, 3.30, 5.5, colWhite, { groundY: 0.16 });
    mbSt.addBox(4.6, 1.80, 7.25, 0.28, 3.30, 5.5, colWhite, { groundY: 0.16 });
    mbSt.addBox(0, 1.80, 4.5, 9.4, 3.30, 0.28, colSand, { groundY: 0.16 });
    mbSt.addBox(0, 3.48, 7.25, 9.4, 0.22, 5.5, colWhite, { groundY: 3.4 });
    mbSteel.addBox(0, 0.68, 5.6, 3.0, 1.02, 0.80, colDark, { groundY: 0.16 });
    for (const px of [-2.0, 0.0, 2.0]) mbGlow.addSphere(px, 2.82, 7.2, 0.16, 0.16, 0.16, 12, 16, colAmber, { groundY: 2.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 4. facade_buildings_row (3 Contemporary Av. Vallarta Poniente commercial gateway plazas around open ground foyer!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("facade_buildings_row");
    const mbSt = grp.addPrimitive(matStucco, "vallarta_gateway_plazas");
    const mbGlass = grp.addPrimitive(matGlass, "vallarta_gateway_curtainwall");
    const mbSteel = grp.addPrimitive(matSteel, "vallarta_gateway_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "vallarta_gateway_fascias");

    const sideVols = [
      { cx: -20.5, w: 19.0, d: 21.0, h: 14.2, col: colCream, whiteRoof: true },
      { cx: 20.5, w: 19.0, d: 21.0, h: 12.4, col: colTerra, whiteRoof: false },
    ];
    for (const v of sideVols) {
      roofs.push({ cx: v.cx, cz: -0.5, w: v.w, d: v.d, y: 0.16 + v.h, whiteRoof: v.whiteRoof });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, -0.5, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      mbSt.addCorniceProfile(v.cx, 0.16 + v.h - 0.3, -0.5, 0, 0.72, null, colWhite, { wrapRect: [v.w + 0.4, v.d + 0.4], height: 0.78, groundY: v.h });
      mbGlass.addBox(v.cx, 0.16 + v.h * 0.55, 10.08, v.w - 2.2, v.h - 3.6, 0.14, colDark, { groundY: 3.0 });
      for (let m = -4; m <= 4; m++) mbSteel.addBox(v.cx + m * 2.0, 0.16 + v.h * 0.55, 10.16, 0.16, v.h - 3.4, 0.28, colDark, { groundY: 3.0 });
      mbGlow.addBox(v.cx, 4.1, 10.24, v.w * 0.65, 0.42, 0.14, colOrange, { groundY: 3.6, aoStrength: 0.04 });
    }
    roofs.push({ cx: 0, cz: -0.5, w: 20.0, d: 21.0, y: 16.96, whiteRoof: true });
    mbSt.addBox(0, 1.88, -3.25, 20.0, 3.42, 15.5, colSand, { groundY: 0.16 });
    mbSt.addBox(-7.3, 1.88, 7.25, 5.4, 3.42, 5.5, colSand, { groundY: 0.16 });
    mbSt.addBox(7.3, 1.88, 7.25, 5.4, 3.42, 5.5, colSand, { groundY: 0.16 });
    mbSt.addBox(-3.0, 1.88, 10.0, 3.2, 3.42, 0.30, colCream, { groundY: 0.16 });
    mbSt.addBox(3.0, 1.88, 10.0, 3.2, 3.42, 0.30, colCream, { groundY: 0.16 });
    mbSt.addBox(0, 10.27, -0.5, 20.0, 13.38, 21.0, colSand, { groundY: 3.58 });
    mbSt.addCorniceProfile(0, 16.6, -0.5, 0, 0.78, null, colWhite, { wrapRect: [20.5, 21.5], height: 0.84, groundY: 16.0 });
    mbGlass.addBox(0, 10.3, 10.08, 17.6, 12.0, 0.14, colDark, { groundY: 4.0 });
    for (let m = -4; m <= 4; m++) mbSteel.addBox(m * 2.0, 10.3, 10.18, 0.16, 12.0, 0.30, colDark, { groundY: 4.0 });
    childNodes.push(scene.addNode({ name: "facade_buildings_row", mesh: grp.index }));
  }

  // 5. azotea_rooftops
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const mbAz = grp.addPrimitive(matStucco, "vallarta_azoteas_parapets");
    const mbEq = grp.addPrimitive(matSteel, "vallarta_rooftop_solar_hvac");
    const mbSky = grp.addPrimitive(matGlass, "vallarta_rooftop_skylights");
    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.52, r.cz + sz, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
      for (let i = 0; i < 6; i++) {
        const px = r.cx - r.w * 0.36 + (r.w * 0.72 * i) / 5;
        mbEq.addFlatQuad([px - 0.75, r.y + 0.32, -4.5], [px + 0.75, r.y + 0.32, -4.5], [px + 0.75, r.y + 0.92, -6.3], [px - 0.75, r.y + 0.92, -6.3], colDark, { groundY: r.y });
        mbEq.addCylinder(px, r.y + 0.04, -6.2, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbSky.addLathe(r.cx, r.y + 0.28, r.cz + 3.2, [[1.85, 0.0], [1.20, 0.58], [0.0, 1.02]], 12, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbEq.addBox(r.cx, r.y + 0.56, r.cz + 7.2, 3.0, 0.98, 1.8, colWhite, { groundY: r.y });
      mbEq.addRing(r.cx, r.y + 1.06, r.cz + 7.2, 0.36, 0.48, 0.06, 20, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "azotea_rooftops", mesh: grp.index }));
  }

  // 6. tree_wells_jacaranda
  {
    const grp = scene.createMeshGroup("tree_wells_jacaranda");
    const mbPit = grp.addPrimitive(matConc, "vallarta_tree_wells");
    const mbBotA = grp.addPrimitive(matBot, "vallarta_jacarandas_west");
    const mbBotB = grp.addPrimitive(matBot, "vallarta_jacarandas_east");
    const mbLamp = grp.addPrimitive(matGlow, "vallarta_lamps");

    const westPits = [[-29, 11.1], [-15, 11.1], [-7, 11.1], [-31, 2], [-31, -8], [-22, -14], [-8, -14], [-15, -14]];
    const eastPits = [[7, 11.1], [15, 11.1], [29, 11.1], [31, 2], [31, -8], [8, -14], [22, -14], [15, -14]];
    for (let i = 0; i < westPits.length; i++) {
      const [px, pz] = westPits[i];
      mbPit.addRing(px, 0.16, pz, 0.78, 1.05, 0.18, 18, colWhite, { groundY: 0.16 });
      mbBotA.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.4 + (i % 3) * 0.7, colDark, i % 2 === 0 ? colJacaranda : colJade, { seed: 17101 + i * 29, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let i = 0; i < eastPits.length; i++) {
      const [px, pz] = eastPits[i];
      mbPit.addRing(px, 0.16, pz, 0.78, 1.05, 0.18, 18, colWhite, { groundY: 0.16 });
      mbBotB.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.4 + (i % 3) * 0.7, colDark, i % 2 === 1 ? colJacaranda : colJade, { seed: 17151 + i * 31, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (const lx of [-24, -11, 11, 24]) {
      mbPit.addLathe(lx, 0.16, 11.4, [[0.18, 0.0], [0.18, 0.22], [0.10, 5.25], [0.18, 5.45]], 14, colDark, { groundY: 0.16 });
      mbLamp.addSphere(lx, 5.85, 11.4, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 5.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "tree_wells_jacaranda", mesh: grp.index }));
  }

  scene.addNode({ name: "C171_Vallarta_Granja_Root", children: childNodes, isRoot: true, extras: { shardId: "C171", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C171", title: "Av. Vallarta Poniente & Ciudad Granja Gateway", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C171_av_vallarta_ciudad_granja_gate.glb", builderScript: "build_C171.mjs",
    lat: 20.6789, lon: -103.4495, catedralOffsetM: [-10604.4, 0.0, -241.4], yawDeg: 14.5,
    dimensionsM: { widthX: 68.0, heightY: 18.4, depthZ: 32.0 }, uiAccentHex: "#FF6B00",
    parts: ["road_cobble_asphalt", "banqueta_016m_curbs", "entrance_main", "facade_buildings_row", "azotea_rooftops", "tree_wells_jacaranda"],
    entrances: [{ id: "entrance_main", streetName: "Av. Ignacio L. Vallarta", side: "+Z", localX: 0.0, localZ: 10.0, widthM: 2.6, heightM: 3.2, hollowDepthM: 5.0 }],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C171_av_vallarta_ciudad_granja_gate.glb:", JSON.stringify(stats));
}

buildVallartaCiudadGranjaGate();
