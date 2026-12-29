#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Megablock Builder: C177 — Megablock Real Vallarta Norte — Av. Miguel Ángel & Patria
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C177_megablock_real_vallarta_n.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMegablockRealVallartaN() {
  const scene = new GltfSceneBuilder("C177_Megablock_Real_Vallarta_Norte");

  const matRoad = scene.addMaterial("Asfalto_Senalizado_C177", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.88 });
  const matConc = scene.addMaterial("Banqueta_016m_C177", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStucco = scene.addMaterial("Estuco_RealVallarta_C177", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.76 });
  const matSteel = scene.addMaterial("Herreria_Solares_C177", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Fachadas_C177", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arbolado_RealVallarta_C177", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Foyers_C177", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colAsphalt = hexToLinear("#3B3835");
  const colCream = hexToLinear("#EBE0CF");
  const colSand = hexToLinear("#CFAF88");
  const colTerra = hexToLinear("#B65E3B");
  const colWhite = hexToLinear("#F4F1EB");
  const colDark = hexToLinear("#363330");
  const colJade = hexToLinear("#2D6A4F");
  const colTabachin = hexToLinear("#E05A24");
  const colJacaranda = hexToLinear("#8B5E99");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 68 x 38 m (-34..+34 X, -19..+19 Z). Building front line along Av. Miguel Ángel at Z = +12.0 m!
  // TWO 100% OPEN walkable entrances on +Z:
  //   entrance_main: localX = -6.0, localZ = 12.0, widthM = 2.4, heightM = 3.2, hollowDepthM = 5.5
  //   entrance_secondary: localX = +8.0, localZ = 12.0, widthM = 2.2, heightM = 3.0, hollowDepthM = 4.5

  // 1. street_asphalt_markings
  {
    const grp = scene.createMeshGroup("street_asphalt_markings");
    const mb = grp.addPrimitive(matRoad, "street_asphalt_and_stripes");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 38.0, colAsphalt, { groundY: 0.0 });
    for (let x = -30; x <= 30; x += 5.5) mb.addBox(x, 0.045, 17.2, 2.6, 0.014, 0.18, colWhite, { groundY: 0.04 });
    for (const cx of [-29.0, 29.0]) {
      for (let i = -2; i <= 2; i++) mb.addBox(cx + i * 0.72, 0.046, 16.8, 0.38, 0.014, 3.2, colWhite, { groundY: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "street_asphalt_markings", mesh: grp.index }));
  }

  // 2. banqueta_016m_ramps (0.16m continuous perimeter sidewalks, wheelchair corner ramps, cocheras & jacaranda trees!)
  {
    const grp = scene.createMeshGroup("banqueta_016m_ramps");
    const mbConc = grp.addPrimitive(matConc, "megablock_banquetas_016m");
    const mbGlow = grp.addPrimitive(matGlow, "megablock_tactile_domes");
    const mbBotA = grp.addPrimitive(matBot, "megablock_trees_west");
    const mbBotB = grp.addPrimitive(matBot, "megablock_trees_east");

    mbConc.addBox(0, 0.08, -1.2, 65.2, 0.16, 32.8, colCream, { groundY: 0.0 });
    for (const sz of [-17.62, 15.22]) mbConc.addBox(0, 0.085, sz, 65.6, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-32.62, 32.62]) mbConc.addBox(sx, 0.085, -1.2, 0.28, 0.17, 33.0, colWhite, { groundY: 0.0 });
    // 4 Corner flared wheelchair ramps with tactile domes + 2 recessed vehicular driveway aprons
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 31.2, cz = sz > 0 ? 14.2 : -16.6;
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colWhite, { yaw: Math.atan2(sx, sz), groundY: 0.0 });
        mbGlow.addBox(cx - sx * 0.2, 0.168, cz - sz * 0.2, 1.65, 0.02, 0.65, colAmber, { yaw: Math.atan2(sx, sz), groundY: 0.16, aoStrength: 0.08 });
      }
    }
    for (const dx of [-22.0, 22.0]) mbConc.addFlatQuad([dx - 2.6, 0.04, 15.8], [dx + 2.6, 0.04, 15.8], [dx + 2.6, 0.168, 12.2], [dx - 2.6, 0.168, 12.2], colSand, { groundY: 0.0 });

    const wPits = [[-29, 13.8], [-22, 13.8], [-15, 13.8], [-1, 13.8], [-31, 4], [-31, -8], [-24, -16], [-10, -16], [-29, -16]];
    const ePits = [[15, 13.8], [22, 13.8], [28, 13.8], [31, 4], [31, -8], [10, -16], [24, -16], [29, -16], [2, 13.8]];
    for (let i = 0; i < wPits.length; i++) {
      const [px, pz] = wPits[i];
      mbConc.addRing(px, 0.16, pz, 0.76, 1.02, 0.16, 18, colWhite, { groundY: 0.16 });
      mbBotA.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.0 + (i % 3) * 0.8, colDark, i % 3 === 0 ? colTabachin : i % 2 === 0 ? colJacaranda : colJade, { seed: 17701 + i * 29, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let i = 0; i < ePits.length; i++) {
      const [px, pz] = ePits[i];
      mbConc.addRing(px, 0.16, pz, 0.76, 1.02, 0.16, 18, colWhite, { groundY: 0.16 });
      mbBotB.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.0 + (i % 3) * 0.8, colDark, i % 3 === 0 ? colJacaranda : i % 2 === 0 ? colJade : colTabachin, { seed: 17751 + i * 31, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_ramps", mesh: grp.index }));
  }

  // 3. entrance_main (100% OPEN 2.4m x 3.2m architectural portal at localX=-6.0, localZ=12.0!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSt = grp.addPrimitive(matStucco, "entrance_main_surround");
    const mbSteel = grp.addPrimitive(matSteel, "entrance_main_canopy");
    const mbGlow = grp.addPrimitive(matGlow, "entrance_main_sign");

    for (const sx of [-7.38, -4.62]) mbSt.addCylinder(sx, 0.16, 12.12, 0.22, 0.20, 3.22, 18, colWhite, { flutes: 10, fluteDepth: 0.06, groundY: 0.16 });
    mbSt.addBox(-6.0, 3.52, 12.12, 3.30, 0.28, 0.56, colWhite, { groundY: 3.38 });
    mbSteel.addBox(-6.0, 3.68, 12.82, 3.55, 0.16, 1.45, colDark, { groundY: 3.5 });
    mbGlow.addBox(-6.0, 3.84, 13.52, 2.8, 0.22, 0.08, colOrange, { groundY: 3.6, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 4. entrance_secondary (100% OPEN 2.2m x 3.0m architectural portal at localX=+8.0, localZ=12.0!)
  {
    const grp = scene.createMeshGroup("entrance_secondary");
    const mbSt = grp.addPrimitive(matStucco, "entrance_secondary_surround");
    const mbSteel = grp.addPrimitive(matSteel, "entrance_secondary_canopy");
    const mbGlow = grp.addPrimitive(matGlow, "entrance_secondary_sign");

    for (const sx of [6.72, 9.28]) mbSt.addCylinder(sx, 0.16, 12.12, 0.20, 0.18, 3.02, 18, colWhite, { flutes: 8, fluteDepth: 0.06, groundY: 0.16 });
    mbSt.addBox(8.0, 3.32, 12.12, 3.05, 0.26, 0.52, colWhite, { groundY: 3.18 });
    mbSteel.addBox(8.0, 3.48, 12.75, 3.25, 0.14, 1.35, colDark, { groundY: 3.3 });
    mbGlow.addBox(8.0, 3.62, 13.40, 2.4, 0.20, 0.08, colAmber, { groundY: 3.4, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_secondary", mesh: grp.index }));
  }

  // 5. hollow_foyer_ground (TWO furnished 5.5m & 4.5m deep hollow ground-floor foyers right behind both open entrances!)
  {
    const grp = scene.createMeshGroup("hollow_foyer_ground");
    const mbWall = grp.addPrimitive(matStucco, "hollow_foyer_interior_shells");
    const mbFurn = grp.addPrimitive(matSteel, "hollow_foyer_reception_and_cafe");
    const mbGlow = grp.addPrimitive(matGlow, "hollow_foyer_pendant_globes");

    // Foyer 1 behind entrance_main: X in [-10.0..-2.0], Z in [6.5..12.0], H = 3.4 m — residential lobby + concierge desk!
    mbWall.addBox(-10.0, 1.86, 9.25, 0.26, 3.4, 5.5, colCream, { groundY: 0.16 });
    mbWall.addBox(-2.0, 1.86, 9.25, 0.26, 3.4, 5.5, colCream, { groundY: 0.16 });
    mbWall.addBox(-6.0, 1.86, 6.5, 8.2, 3.4, 0.26, colSand, { groundY: 0.16 });
    mbWall.addBox(-6.0, 3.50, 9.25, 8.2, 0.20, 5.5, colWhite, { groundY: 3.4 });
    mbFurn.addBox(-6.0, 0.68, 7.6, 2.8, 1.02, 0.78, colDark, { groundY: 0.16 });
    mbWall.addBox(-6.0, 1.22, 7.6, 2.95, 0.08, 0.90, colWhite, { groundY: 1.1 });
    mbFurn.addBox(-8.6, 0.54, 9.2, 0.85, 0.74, 2.2, colTerra, { groundY: 0.16 });
    for (const px of [-7.6, -6.0, -4.4]) mbGlow.addSphere(px, 2.85, 9.2, 0.15, 0.15, 0.15, 10, 14, colAmber, { groundY: 2.6, aoStrength: 0.04 });

    // Foyer 2 behind entrance_secondary: X in [4.5..11.5], Z in [7.5..12.0], H = 3.2 m — neighborhood espresso bar!
    mbWall.addBox(4.5, 1.76, 9.75, 0.26, 3.2, 4.5, colCream, { groundY: 0.16 });
    mbWall.addBox(11.5, 1.76, 9.75, 0.26, 3.2, 4.5, colCream, { groundY: 0.16 });
    mbWall.addBox(8.0, 1.76, 7.5, 7.2, 3.2, 0.26, colTerra, { groundY: 0.16 });
    mbWall.addBox(8.0, 3.30, 9.75, 7.2, 0.20, 4.5, colWhite, { groundY: 3.2 });
    mbFurn.addBox(8.0, 0.66, 8.5, 3.2, 0.98, 0.75, colDark, { groundY: 0.16 });
    mbFurn.addBox(8.0, 1.38, 8.4, 0.85, 0.48, 0.48, colWhite, { groundY: 1.1 }); // Espresso machine!
    for (const px of [6.4, 8.0, 9.6]) mbGlow.addSphere(px, 2.75, 9.6, 0.14, 0.14, 0.14, 10, 14, colAmber, { groundY: 2.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "hollow_foyer_ground", mesh: grp.index }));
  }

  // 6. buildings_4_facades (4 Distinct Real Vallarta Norte architectural volumes — leaving BOTH +Z entrances 100% OPEN!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("buildings_4_facades");
    const mbSt = grp.addPrimitive(matStucco, "megablock_4_facade_volumes");
    const mbGlass = grp.addPrimitive(matGlass, "megablock_windows");
    const mbSteel = grp.addPrimitive(matSteel, "megablock_balconies_louvers");
    const mbGlow = grp.addPrimitive(matGlow, "megablock_warm_windows");

    // Outer West (-29..-12 X) & Outer East (+13..+29 X) full-height multi-volume blocks
    const outerVols = [
      { cx: -20.5, w: 17.0, d: 24.0, h: 12.6, floors: 4, col: colCream, whiteRoof: true },
      { cx: 21.0, w: 16.0, d: 24.0, h: 11.4, floors: 3, col: colTerra, whiteRoof: false },
    ];
    for (const v of outerVols) {
      roofs.push({ cx: v.cx, cz: 0, w: v.w, d: v.d, y: 0.16 + v.h, whiteRoof: v.whiteRoof });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, 0, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      mbSt.addCorniceProfile(v.cx, 0.16 + v.h - 0.3, 0, 0, 0.65, null, colWhite, { wrapRect: [v.w + 0.4, v.d + 0.4], height: 0.70, groundY: v.h });
      mbSteel.addBox(v.cx, 1.56, 12.04, 5.0, 2.8, 0.12, colDark, { groundY: 0.16 });
      for (const sz of [-1, 1]) {
        const fz = sz * 12.0;
        for (let f = 1; f < v.floors; f++) {
          const fy = 0.16 + f * 3.1;
          for (let b = -2; b <= 2; b++) {
            const wx = v.cx + b * 3.0;
            (f % 2 === 0 ? mbGlow : mbGlass).addBox(wx, fy + 1.4, fz + sz * 0.04, 2.0, 1.9, 0.10, f % 2 === 0 ? shadeColor(colAmber, 0.64) : colDark, { groundY: fy, aoStrength: 0.08 });
            mbSt.addBox(wx, fy + 0.24, fz + sz * 0.44, 2.4, 0.20, 0.88, colWhite, { groundY: fy });
            mbSteel.addTube([[wx - 1.15, fy + 1.12, fz + sz * 0.82], [wx + 1.15, fy + 1.12, fz + sz * 0.82]], 0.028, 6, colDark, { groundY: fy });
            for (let p = -3; p <= 3; p++) mbSteel.addCylinder(wx + p * 0.34, fy + 0.34, fz + sz * 0.82, 0.014, 0.014, 0.78, 5, colDark, { groundY: fy });
          }
        }
      }
    }
    // Center-West building (-11.5..+0.5 X, H = 16.0 m) built cleanly AROUND entrance_main (-7.3..-4.7 X, Z = 6.5..12.0)!
    roofs.push({ cx: -5.5, cz: 0, w: 12.0, d: 24.0, y: 16.16, whiteRoof: true });
    mbSt.addBox(-5.5, 1.88, -2.75, 12.0, 3.42, 18.5, colSand, { groundY: 0.16 });
    mbSt.addBox(-10.8, 1.88, 9.25, 1.4, 3.42, 5.5, colSand, { groundY: 0.16 });
    mbSt.addBox(-0.8, 1.88, 9.25, 2.4, 3.42, 5.5, colSand, { groundY: 0.16 });
    mbSt.addBox(-8.7, 1.88, 12.0, 2.6, 3.42, 0.28, colCream, { groundY: 0.16 });
    mbSt.addBox(-3.3, 1.88, 12.0, 2.6, 3.42, 0.28, colCream, { groundY: 0.16 });
    mbSt.addBox(-5.5, 9.88, 0, 12.0, 12.56, 24.0, colSand, { groundY: 3.58 });
    mbSt.addCorniceProfile(-5.5, 15.8, 0, 0, 0.72, null, colWhite, { wrapRect: [12.5, 24.5], height: 0.78, groundY: 15.2 });
    // Center-East building (+1.5..+12.5 X, H = 13.8 m) built cleanly AROUND entrance_secondary (+6.8..+9.2 X, Z = 7.5..12.0)!
    roofs.push({ cx: 7.0, cz: 0, w: 11.0, d: 24.0, y: 13.96, whiteRoof: true });
    mbSt.addBox(7.0, 1.78, -2.25, 11.0, 3.22, 19.5, colWhite, { groundY: 0.16 });
    mbSt.addBox(3.0, 1.78, 9.75, 3.0, 3.22, 4.5, colWhite, { groundY: 0.16 });
    mbSt.addBox(12.0, 1.78, 9.75, 1.0, 3.22, 4.5, colWhite, { groundY: 0.16 });
    mbSt.addBox(5.6, 1.78, 12.0, 2.2, 3.22, 0.28, colWhite, { groundY: 0.16 });
    mbSt.addBox(10.4, 1.78, 12.0, 2.2, 3.22, 0.28, colWhite, { groundY: 0.16 });
    mbSt.addBox(7.0, 8.68, 0, 11.0, 10.56, 24.0, colWhite, { groundY: 3.38 });
    mbSt.addCorniceProfile(7.0, 13.6, 0, 0, 0.68, null, colCream, { wrapRect: [11.4, 24.4], height: 0.72, groundY: 13.0 });
    for (const [cx, fls] of [[-5.5, 4], [7.0, 3]]) {
      for (let f = 1; f <= fls; f++) {
        const fy = 0.16 + f * 3.1;
        for (const bx of [-3.2, 0.0, 3.2]) {
          const wx = cx + bx;
          mbGlass.addBox(wx, fy + 1.4, 12.04, 2.1, 1.9, 0.10, colDark, { groundY: fy });
          mbSt.addBox(wx, fy + 0.24, 12.44, 2.5, 0.20, 0.88, colWhite, { groundY: fy });
          mbSteel.addTube([[wx - 1.2, fy + 1.12, 12.82], [wx + 1.2, fy + 1.12, 12.82]], 0.028, 6, colDark, { groundY: fy });
          for (let p = -3; p <= 3; p++) mbSteel.addCylinder(wx + p * 0.36, fy + 0.34, 12.82, 0.014, 0.014, 0.78, 5, colDark, { groundY: fy });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "buildings_4_facades", mesh: grp.index }));
  }

  // 7. azotea_waterproof_parapets
  {
    const grp = scene.createMeshGroup("azotea_waterproof_parapets");
    const mbAz = grp.addPrimitive(matStucco, "megablock_azoteas_parapets");
    const mbEq = grp.addPrimitive(matSteel, "megablock_rooftop_solar_hvac");
    const mbSky = grp.addPrimitive(matGlass, "megablock_rooftop_skylights");

    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.52, r.cz + sz, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
      mbEq.addTube([[r.cx - 1.1, r.y + 1.35, -5.5], [r.cx + 1.1, r.y + 1.35, -5.5]], 0.22, 22, colWhite, { groundY: r.y });
      for (let t = 0; t < 14; t++) {
        const tx = r.cx - 0.95 + (1.90 * t) / 13;
        mbEq.addTube([[tx, r.y + 1.22, -5.4], [tx, r.y + 0.24, -3.8]], 0.025, 10, colDark, { groundY: r.y });
      }
      mbAz.addLathe(r.cx + 2.8, r.y + 0.08, -7.2, [[0.52, 0.0], [0.56, 0.35], [0.50, 0.58], [0.56, 0.88], [0.22, 1.28], [0.0, 1.32]], 26, idx % 2 === 0 ? colDark : colSand, { groundY: r.y });
      mbSky.addLathe(r.cx, r.y + 0.28, 3.2, [[1.65, 0.0], [1.10, 0.54], [0.0, 0.95]], 12, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbEq.addBox(r.cx - 2.4, r.y + 0.54, 7.6, 2.0, 0.94, 1.4, colWhite, { groundY: r.y });
      mbEq.addRing(r.cx - 2.4, r.y + 1.02, 7.6, 0.32, 0.44, 0.06, 18, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "azotea_waterproof_parapets", mesh: grp.index }));
  }

  scene.addNode({ name: "C177_Megablock_RealVallartaN_Root", children: childNodes, isRoot: true, extras: { shardId: "C177", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C177", title: "Megablock Real Vallarta Norte — Av. Miguel Angel & Patria", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C177_megablock_real_vallarta_n.glb", builderScript: "build_C177.mjs",
    lat: 20.6754, lon: -103.4258, catedralOffsetM: [-8140.5, 0.0, 146.1], yawDeg: 14.5,
    dimensionsM: { widthX: 68.0, heightY: 17.6, depthZ: 38.0 }, uiAccentHex: "#FF6B00",
    parts: ["street_asphalt_markings", "banqueta_016m_ramps", "entrance_main", "entrance_secondary", "hollow_foyer_ground", "buildings_4_facades", "azotea_waterproof_parapets"],
    entrances: [
      { id: "entrance_main", streetName: "Av. Miguel Angel", side: "+Z", localX: -6.0, localZ: 12.0, widthM: 2.4, heightM: 3.2, hollowDepthM: 5.5 },
      { id: "entrance_secondary", streetName: "Av. Miguel Angel", side: "+Z", localX: 8.0, localZ: 12.0, widthM: 2.2, heightM: 3.0, hollowDepthM: 4.5 },
    ],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C177_megablock_real_vallarta_n.glb:", JSON.stringify(stats));
}

buildMegablockRealVallartaN();
