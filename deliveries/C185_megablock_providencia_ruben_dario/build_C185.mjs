#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Megablock Builder: C185 — Megablock Providencia — Av. Rubén Darío Towers
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C185_megablock_providencia_ruben_dario.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMegablockProvidenciaRubenDario() {
  const scene = new GltfSceneBuilder("C185_Megablock_Providencia_Ruben_Dario");

  const matRoad = scene.addMaterial("Asfalto_RubenDario_C185", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.88 });
  const matConc = scene.addMaterial("Banqueta_Providencia_C185", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matTrav = scene.addMaterial("Travertino_Torres_C185", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.70 });
  const matBronze = scene.addMaterial("Celosias_Bronce_C185", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Cristal_Torres_C185", { baseColorFactor: [0.26, 0.25, 0.24, 1], metallicFactor: 0.30, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Providencia_C185", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Providencia_C185", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colAsphalt = hexToLinear("#383533");
  const colIvory = hexToLinear("#EEE7DC");
  const colSand = hexToLinear("#CEB696");
  const colGold = hexToLinear("#D8914E");
  const colWhite = hexToLinear("#F5F2EC");
  const colDark = hexToLinear("#363330");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. street_asphalt_markings
  {
    const grp = scene.createMeshGroup("street_asphalt_markings");
    const mb = grp.addPrimitive(matRoad, "ruben_dario_asphalt");
    mb.addBox(0, 0.02, 0, 70.0, 0.04, 38.0, colAsphalt, { groundY: 0.0 });
    for (let x = -31; x <= 31; x += 5.5) mb.addBox(x, 0.045, 17.2, 2.6, 0.014, 0.18, colWhite, { groundY: 0.04 });
    for (const cx of [-30.0, 30.0]) for (let i = -2; i <= 2; i++) mb.addBox(cx + i * 0.72, 0.046, 16.8, 0.38, 0.014, 3.2, colWhite, { groundY: 0.04 });
    childNodes.push(scene.addNode({ name: "street_asphalt_markings", mesh: grp.index }));
  }

  // 2. banqueta_016m_ramps
  {
    const grp = scene.createMeshGroup("banqueta_016m_ramps");
    const mbConc = grp.addPrimitive(matConc, "providencia_banquetas_016m");
    const mbGlow = grp.addPrimitive(matGlow, "providencia_tactile_domes");
    const mbBotA = grp.addPrimitive(matBot, "providencia_trees_west");
    const mbBotB = grp.addPrimitive(matBot, "providencia_trees_east");

    mbConc.addBox(0, 0.08, -1.2, 67.2, 0.16, 32.8, colIvory, { groundY: 0.0 });
    for (const sz of [-17.62, 15.22]) mbConc.addBox(0, 0.085, sz, 67.6, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-33.62, 33.62]) mbConc.addBox(sx, 0.085, -1.2, 0.28, 0.17, 33.0, colWhite, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 32.2, cz = sz > 0 ? 14.2 : -16.6;
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colWhite, { yaw: Math.atan2(sx, sz), groundY: 0.0 });
        mbGlow.addBox(cx - sx * 0.2, 0.168, cz - sz * 0.2, 1.65, 0.02, 0.65, colAmber, { yaw: Math.atan2(sx, sz), groundY: 0.16, aoStrength: 0.08 });
      }
    }
    for (const dx of [-23.0, 23.0]) mbConc.addFlatQuad([dx - 2.8, 0.04, 15.8], [dx + 2.8, 0.04, 15.8], [dx + 2.8, 0.168, 12.2], [dx - 2.8, 0.168, 12.2], colSand, { groundY: 0.0 });
    const wPits = [[-30, 13.8], [-22, 13.8], [-15, 13.8], [-1, 13.8], [-32, 4], [-32, -8], [-24, -16], [-10, -16], [-30, -16], [-17, -16], [-32, 12]];
    const ePits = [[15, 13.8], [22, 13.8], [29, 13.8], [32, 4], [32, -8], [10, -16], [24, -16], [30, -16], [2, 13.8], [17, -16], [32, 12]];
    for (let i = 0; i < wPits.length; i++) {
      const [px, pz] = wPits[i];
      mbConc.addRing(px, 0.16, pz, 0.76, 1.02, 0.16, 18, colWhite, { groundY: 0.16 });
      mbBotA.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.6 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, { seed: 18501 + i * 29, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let i = 0; i < ePits.length; i++) {
      const [px, pz] = ePits[i];
      mbConc.addRing(px, 0.16, pz, 0.76, 1.02, 0.16, 18, colWhite, { groundY: 0.16 });
      mbBotB.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.6 + (i % 3) * 0.8, colDark, i % 2 === 1 ? colJade : colJadeLight, { seed: 18551 + i * 31, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_ramps", mesh: grp.index }));
  }

  // 3. entrance_main (OPEN luxury bronze-canopy tower lobby portal at localX=-6.0, localZ=12.0!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbBronze = grp.addPrimitive(matBronze, "tower_entrance_main_bronze");
    const mbGlow = grp.addPrimitive(matGlow, "tower_entrance_main_glow");
    for (const sx of [-7.38, -4.62]) mbBronze.addBox(sx, 1.78, 12.12, 0.28, 3.24, 0.48, colGold, { groundY: 0.16 });
    mbBronze.addBox(-6.0, 3.56, 12.85, 4.10, 0.28, 1.95, colDark, { groundY: 3.4 });
    mbGlow.addBox(-6.0, 3.38, 12.85, 3.4, 0.06, 1.4, colAmber, { groundY: 3.3, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 4. entrance_secondary (OPEN Providencia bistro/gallery portal at localX=+8.0, localZ=12.0!)
  {
    const grp = scene.createMeshGroup("entrance_secondary");
    const mbBronze = grp.addPrimitive(matBronze, "tower_entrance_secondary_bronze");
    const mbGlow = grp.addPrimitive(matGlow, "tower_entrance_secondary_glow");
    for (const sx of [6.72, 9.28]) mbBronze.addBox(sx, 1.68, 12.12, 0.26, 3.04, 0.44, colGold, { groundY: 0.16 });
    mbBronze.addBox(8.0, 3.34, 12.70, 3.50, 0.24, 1.65, colDark, { groundY: 3.2 });
    mbGlow.addBox(8.0, 3.52, 13.50, 2.8, 0.22, 0.08, colOrange, { groundY: 3.3, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_secondary", mesh: grp.index }));
  }

  // 5. hollow_foyer_ground (Marble-and-bronze Providencia corporate tower lobby & boutique lounge!)
  {
    const grp = scene.createMeshGroup("hollow_foyer_ground");
    const mbWall = grp.addPrimitive(matTrav, "providencia_hollow_foyers");
    const mbBronze = grp.addPrimitive(matBronze, "providencia_foyer_desks");
    const mbGlow = grp.addPrimitive(matGlow, "providencia_foyer_lights");

    mbWall.addBox(-10.0, 1.86, 9.25, 0.26, 3.4, 5.5, colIvory, { groundY: 0.16 });
    mbWall.addBox(-2.0, 1.86, 9.25, 0.26, 3.4, 5.5, colIvory, { groundY: 0.16 });
    mbWall.addBox(-6.0, 1.86, 6.5, 8.2, 3.4, 0.26, colSand, { groundY: 0.16 });
    mbWall.addBox(-6.0, 3.50, 9.25, 8.2, 0.20, 5.5, colWhite, { groundY: 3.4 });
    mbBronze.addBox(-6.0, 0.68, 7.6, 3.2, 1.02, 0.80, colGold, { groundY: 0.16 });
    for (const px of [-7.6, -6.0, -4.4]) mbGlow.addSphere(px, 2.90, 9.2, 0.16, 0.16, 0.16, 10, 14, colAmber, { groundY: 2.6, aoStrength: 0.04 });

    mbWall.addBox(4.5, 1.76, 9.75, 0.26, 3.2, 4.5, colIvory, { groundY: 0.16 });
    mbWall.addBox(11.5, 1.76, 9.75, 0.26, 3.2, 4.5, colIvory, { groundY: 0.16 });
    mbWall.addBox(8.0, 1.76, 7.5, 7.2, 3.2, 0.26, colDark, { groundY: 0.16 });
    mbWall.addBox(8.0, 3.30, 9.75, 7.2, 0.20, 4.5, colWhite, { groundY: 3.2 });
    mbBronze.addBox(8.0, 0.66, 8.5, 3.0, 0.98, 0.72, colGold, { groundY: 0.16 });
    for (const px of [6.4, 8.0, 9.6]) mbGlow.addSphere(px, 2.75, 9.6, 0.14, 0.14, 0.14, 10, 14, colAmber, { groundY: 2.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "hollow_foyer_ground", mesh: grp.index }));
  }

  // 6. buildings_4_facades (Soaring Providencia Av. Rubén Darío travertine & bronze residential/office towers!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("buildings_4_facades");
    const mbTrav = grp.addPrimitive(matTrav, "ruben_dario_towers");
    const mbGlass = grp.addPrimitive(matGlass, "ruben_dario_curtain_glass");
    const mbBronze = grp.addPrimitive(matBronze, "ruben_dario_bronze_fins");
    const mbGlow = grp.addPrimitive(matGlow, "ruben_dario_crown_glow");

    const outerVols = [
      { cx: -21.0, w: 17.5, d: 24.0, h: 24.2, floors: 7, col: colIvory },
      { cx: 21.5, w: 16.5, d: 24.0, h: 17.6, floors: 5, col: colSand },
    ];
    for (const v of outerVols) {
      roofs.push({ cx: v.cx, cz: 0, w: v.w, d: v.d, y: 0.16 + v.h });
      mbTrav.addBox(v.cx, 0.16 + v.h * 0.5, 0, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      for (let fl = 1; fl <= v.floors; fl++) mbTrav.addBox(v.cx, 0.16 + fl * 3.4, 0, v.w + 0.65, 0.42, v.d + 0.65, colWhite, { groundY: fl * 3.4 });
      for (const sz of [-1, 1]) {
        const fz = sz * 12.0;
        mbGlass.addBox(v.cx, 0.16 + v.h * 0.52, fz + sz * 0.08, v.w - 2.0, v.h - 3.6, 0.14, colDark, { groundY: 3.0 });
        for (let m = -4; m <= 4; m++) mbBronze.addBox(v.cx + m * 1.85, 0.16 + v.h * 0.52, fz + sz * 0.22, 0.14, v.h - 3.4, 0.42, colGold, { groundY: 3.0 });
      }
      mbGlow.addBox(v.cx, 0.16 + v.h - 0.5, 12.35, v.w * 0.72, 0.36, 0.16, colAmber, { groundY: v.h - 1.0, aoStrength: 0.04 });
    }
    // Tall centerpiece Rubén Darío Tower (-11.5..+0.5 X, H = 28.4 m!) built around hollow entrance_main!
    roofs.push({ cx: -5.5, cz: 0, w: 12.0, d: 24.0, y: 28.56 });
    mbTrav.addBox(-5.5, 1.88, -2.75, 12.0, 3.42, 18.5, colSand, { groundY: 0.16 });
    mbTrav.addBox(-10.8, 1.88, 9.25, 1.4, 3.42, 5.5, colSand, { groundY: 0.16 });
    mbTrav.addBox(-0.8, 1.88, 9.25, 2.4, 3.42, 5.5, colSand, { groundY: 0.16 });
    mbTrav.addBox(-8.7, 1.88, 12.0, 2.6, 3.42, 0.28, colIvory, { groundY: 0.16 });
    mbTrav.addBox(-3.3, 1.88, 12.0, 2.6, 3.42, 0.28, colIvory, { groundY: 0.16 });
    mbTrav.addBox(-5.5, 16.08, 0, 12.0, 24.96, 24.0, colIvory, { groundY: 3.58 });
    for (let fl = 1; fl <= 7; fl++) mbTrav.addBox(-5.5, 3.58 + fl * 3.5, 0, 12.7, 0.44, 24.7, colWhite, { groundY: 3.5 + fl * 3.5 });
    mbGlass.addBox(-5.5, 16.2, 12.08, 10.2, 23.6, 0.14, colDark, { groundY: 4.0 });
    for (let m = -3; m <= 3; m++) mbBronze.addBox(-5.5 + m * 1.6, 16.2, 12.22, 0.14, 23.6, 0.42, colGold, { groundY: 4.0 });

    roofs.push({ cx: 7.0, cz: 0, w: 11.0, d: 24.0, y: 20.56 });
    mbTrav.addBox(7.0, 1.78, -2.25, 11.0, 3.22, 19.5, colWhite, { groundY: 0.16 });
    mbTrav.addBox(3.0, 1.78, 9.75, 3.0, 3.22, 4.5, colWhite, { groundY: 0.16 });
    mbTrav.addBox(12.0, 1.78, 9.75, 1.0, 3.22, 4.5, colWhite, { groundY: 0.16 });
    mbTrav.addBox(5.6, 1.78, 12.0, 2.2, 3.22, 0.28, colWhite, { groundY: 0.16 });
    mbTrav.addBox(10.4, 1.78, 12.0, 2.2, 3.22, 0.28, colWhite, { groundY: 0.16 });
    mbTrav.addBox(7.0, 11.98, 0, 11.0, 17.16, 24.0, colWhite, { groundY: 3.38 });
    for (let fl = 1; fl <= 5; fl++) mbTrav.addBox(7.0, 3.38 + fl * 3.4, 0, 11.6, 0.40, 24.6, colSand, { groundY: 3.4 + fl * 3.4 });
    mbGlass.addBox(7.0, 12.0, 12.08, 9.2, 16.0, 0.14, colDark, { groundY: 4.0 });
    childNodes.push(scene.addNode({ name: "buildings_4_facades", mesh: grp.index }));
  }

  // 7. azotea_waterproof_parapets
  {
    const grp = scene.createMeshGroup("azotea_waterproof_parapets");
    const mbAz = grp.addPrimitive(matTrav, "providencia_azoteas_penthouse");
    const mbBronze = grp.addPrimitive(matBronze, "providencia_rooftop_hvac_solar");
    const mbSky = grp.addPrimitive(matGlass, "providencia_rooftop_skylights");

    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colWhite, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.62, r.cz + sz, r.w, 1.24, 0.34, colIvory, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.62, r.cz, 0.34, 1.24, r.d, colIvory, { groundY: r.y });
      mbAz.addBox(r.cx, r.y + 1.15, -4.5, r.w * 0.52, 2.2, 6.2, colSand, { groundY: r.y });
      mbSky.addLathe(r.cx, r.y + 0.28, 3.8, [[1.75, 0.0], [1.15, 0.55], [0.0, 0.96]], 12, colWhite, { phase: Math.PI / 4, groundY: r.y });
      for (const hx of [-1.8, 1.8]) {
        mbBronze.addBox(r.cx + hx, r.y + 0.58, 7.6, 2.0, 0.98, 1.6, colWhite, { groundY: r.y });
        mbBronze.addRing(r.cx + hx, r.y + 1.08, 7.6, 0.34, 0.46, 0.06, 20, colDark, { groundY: r.y + 0.9 });
      }
    }
    childNodes.push(scene.addNode({ name: "azotea_waterproof_parapets", mesh: grp.index }));
  }

  scene.addNode({ name: "C185_Megablock_Providencia_Root", children: childNodes, isRoot: true, extras: { shardId: "C185", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C185", title: "Megablock Providencia — Av. Ruben Dario Towers", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C185_megablock_providencia_ruben_dario.glb", builderScript: "build_C185.mjs",
    lat: 20.6962, lon: -103.3886, catedralOffsetM: [-4273.0, 0.0, -2156.7], yawDeg: 14.5,
    dimensionsM: { widthX: 70.0, heightY: 31.0, depthZ: 38.0 }, uiAccentHex: "#FF6B00",
    parts: ["street_asphalt_markings", "banqueta_016m_ramps", "entrance_main", "entrance_secondary", "hollow_foyer_ground", "buildings_4_facades", "azotea_waterproof_parapets"],
    entrances: [
      { id: "entrance_main", streetName: "Av. Ruben Dario", side: "+Z", localX: -6.0, localZ: 12.0, widthM: 2.4, heightM: 3.2, hollowDepthM: 5.5 },
      { id: "entrance_secondary", streetName: "Av. Ruben Dario", side: "+Z", localX: 8.0, localZ: 12.0, widthM: 2.2, heightM: 3.0, hollowDepthM: 4.5 },
    ],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C185_megablock_providencia_ruben_dario.glb:", JSON.stringify(stats));
}

buildMegablockProvidenciaRubenDario();
