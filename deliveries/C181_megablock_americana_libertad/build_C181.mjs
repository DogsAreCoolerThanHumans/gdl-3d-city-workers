#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Megablock Builder: C181 — Megablock Col. Americana — Calle Libertad & Mansions
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C181_megablock_americana_libertad.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMegablockAmericanaLibertad() {
  const scene = new GltfSceneBuilder("C181_Megablock_Americana_Libertad");

  const matRoad = scene.addMaterial("Asfalto_Libertad_C181", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.88 });
  const matConc = scene.addMaterial("Banqueta_Cantera_C181", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.82 });
  const matMansion = scene.addMaterial("Casonas_Americana_C181", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTile = scene.addMaterial("Tejas_Casonas_C181", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.70, doubleSided: true });
  const matIron = scene.addMaterial("Herreria_Forjada_C181", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.36 });
  const matBot = scene.addMaterial("Jacarandas_Libertad_C181", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Galerias_Ambar_C181", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colAsphalt = hexToLinear("#383430");
  const colCantera = hexToLinear("#DFC49E");
  const colOchre = hexToLinear("#E0A054");
  const colTerra = hexToLinear("#C25A34");
  const colIvory = hexToLinear("#F2E8D8");
  const colDark = hexToLinear("#36302B");
  const colJade = hexToLinear("#2D6A4F");
  const colJacaranda = hexToLinear("#8B5E99");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. street_asphalt_markings
  {
    const grp = scene.createMeshGroup("street_asphalt_markings");
    const mb = grp.addPrimitive(matRoad, "libertad_asphalt_stripes");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 38.0, colAsphalt, { groundY: 0.0 });
    for (let x = -30; x <= 30; x += 5.5) mb.addBox(x, 0.045, 17.2, 2.6, 0.014, 0.18, colIvory, { groundY: 0.04 });
    for (const cx of [-29.0, 29.0]) for (let i = -2; i <= 2; i++) mb.addBox(cx + i * 0.72, 0.046, 16.8, 0.38, 0.014, 3.2, colIvory, { groundY: 0.04 });
    childNodes.push(scene.addNode({ name: "street_asphalt_markings", mesh: grp.index }));
  }

  // 2. banqueta_016m_ramps (Cantera-toned 0.16m Col. Americana banquetas, ramps & blooming Jacarandas!)
  {
    const grp = scene.createMeshGroup("banqueta_016m_ramps");
    const mbConc = grp.addPrimitive(matConc, "libertad_banquetas_016m");
    const mbGlow = grp.addPrimitive(matGlow, "libertad_tactile_domes");
    const mbBotA = grp.addPrimitive(matBot, "libertad_jacarandas_w");
    const mbBotB = grp.addPrimitive(matBot, "libertad_jacarandas_e");

    mbConc.addBox(0, 0.08, -1.2, 65.2, 0.16, 32.8, colCantera, { groundY: 0.0 });
    for (const sz of [-17.62, 15.22]) mbConc.addBox(0, 0.085, sz, 65.6, 0.17, 0.28, colIvory, { groundY: 0.0 });
    for (const sx of [-32.62, 32.62]) mbConc.addBox(sx, 0.085, -1.2, 0.28, 0.17, 33.0, colIvory, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 31.2, cz = sz > 0 ? 14.2 : -16.6;
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colIvory, { yaw: Math.atan2(sx, sz), groundY: 0.0 });
        mbGlow.addBox(cx - sx * 0.2, 0.168, cz - sz * 0.2, 1.65, 0.02, 0.65, colAmber, { yaw: Math.atan2(sx, sz), groundY: 0.16, aoStrength: 0.08 });
      }
    }
    const wPits = [[-29, 13.8], [-22, 13.8], [-15, 13.8], [-1, 13.8], [-31, 4], [-31, -8], [-24, -16], [-10, -16], [-29, -16]];
    const ePits = [[15, 13.8], [22, 13.8], [28, 13.8], [31, 4], [31, -8], [10, -16], [24, -16], [29, -16], [2, 13.8]];
    for (let i = 0; i < wPits.length; i++) {
      const [px, pz] = wPits[i];
      mbConc.addRing(px, 0.16, pz, 0.76, 1.02, 0.16, 18, colIvory, { groundY: 0.16 });
      mbBotA.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.4 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJacaranda : colJade, { seed: 18101 + i * 29, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let i = 0; i < ePits.length; i++) {
      const [px, pz] = ePits[i];
      mbConc.addRing(px, 0.16, pz, 0.76, 1.02, 0.16, 18, colIvory, { groundY: 0.16 });
      mbBotB.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.4 + (i % 3) * 0.8, colDark, i % 2 === 1 ? colJacaranda : colJade, { seed: 18151 + i * 31, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_ramps", mesh: grp.index }));
  }

  // 3. entrance_main (OPEN Porfirian carved-stone arched mansion portal at localX=-6.0, localZ=12.0!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbSt = grp.addPrimitive(matMansion, "porfirian_entrance_main_arch");
    const mbGlow = grp.addPrimitive(matGlow, "entrance_main_lanterns");
    mbSt.addArch(-6.0, 0.16, 12.15, 3.6, 3.7, 0.65, 0.56, 18, colIvory, { keystone: true, groundY: 0.16 });
    for (const sx of [-7.8, -4.2]) mbGlow.addSphere(sx, 2.85, 12.55, 0.14, 0.18, 0.14, 10, 12, colAmber, { groundY: 2.6, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 4. entrance_secondary (OPEN Colonia Americana gallery/café portal at localX=+8.0, localZ=12.0!)
  {
    const grp = scene.createMeshGroup("entrance_secondary");
    const mbSt = grp.addPrimitive(matMansion, "americana_entrance_secondary_arch");
    const mbGlow = grp.addPrimitive(matGlow, "entrance_secondary_lanterns");
    mbSt.addArch(8.0, 0.16, 12.15, 3.3, 3.5, 0.60, 0.52, 16, colIvory, { keystone: true, groundY: 0.16 });
    for (const sx of [6.3, 9.7]) mbGlow.addSphere(sx, 2.75, 12.55, 0.13, 0.17, 0.13, 10, 12, colAmber, { groundY: 2.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_secondary", mesh: grp.index }));
  }

  // 5. hollow_foyer_ground (Walkable Porfirian mansion art-gallery vestibule & café courtyard foyer!)
  {
    const grp = scene.createMeshGroup("hollow_foyer_ground");
    const mbWall = grp.addPrimitive(matMansion, "mansion_foyer_interiors");
    const mbIron = grp.addPrimitive(matIron, "mansion_foyer_furniture");
    const mbGlow = grp.addPrimitive(matGlow, "mansion_foyer_chandeliers");

    mbWall.addBox(-10.0, 1.86, 9.25, 0.26, 3.4, 5.5, colIvory, { groundY: 0.16 });
    mbWall.addBox(-2.0, 1.86, 9.25, 0.26, 3.4, 5.5, colIvory, { groundY: 0.16 });
    mbWall.addBox(-6.0, 1.86, 6.5, 8.2, 3.4, 0.26, colOchre, { groundY: 0.16 });
    mbWall.addBox(-6.0, 3.50, 9.25, 8.2, 0.20, 5.5, colIvory, { groundY: 3.4 });
    mbIron.addBox(-6.0, 0.68, 7.6, 2.4, 0.96, 0.72, colDark, { groundY: 0.16 });
    for (const px of [-7.5, -6.0, -4.5]) mbGlow.addSphere(px, 2.90, 9.2, 0.15, 0.18, 0.15, 10, 14, colAmber, { groundY: 2.6, aoStrength: 0.04 });

    mbWall.addBox(4.5, 1.76, 9.75, 0.26, 3.2, 4.5, colIvory, { groundY: 0.16 });
    mbWall.addBox(11.5, 1.76, 9.75, 0.26, 3.2, 4.5, colIvory, { groundY: 0.16 });
    mbWall.addBox(8.0, 1.76, 7.5, 7.2, 3.2, 0.26, colTerra, { groundY: 0.16 });
    mbWall.addBox(8.0, 3.30, 9.75, 7.2, 0.20, 4.5, colIvory, { groundY: 3.2 });
    mbIron.addBox(8.0, 0.66, 8.5, 3.0, 0.98, 0.72, colDark, { groundY: 0.16 });
    for (const px of [6.5, 8.0, 9.5]) mbGlow.addSphere(px, 2.75, 9.6, 0.14, 0.16, 0.14, 10, 14, colAmber, { groundY: 2.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "hollow_foyer_ground", mesh: grp.index }));
  }

  // 6. buildings_4_facades (Eclectic 1920s Colonia Americana Porfirian mansions, cornices, wrought-iron balconies!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("buildings_4_facades");
    const mbSt = grp.addPrimitive(matMansion, "americana_mansions_4_facades");
    const mbIron = grp.addPrimitive(matIron, "americana_iron_balconies");
    const mbGlow = grp.addPrimitive(matGlow, "americana_warm_windows");

    const outerVols = [
      { cx: -20.5, w: 17.0, d: 24.0, h: 11.2, floors: 3, col: colCantera },
      { cx: 21.0, w: 16.0, d: 24.0, h: 10.6, floors: 3, col: colTerra },
    ];
    for (const v of outerVols) {
      roofs.push({ cx: v.cx, cz: 0, w: v.w, d: v.d, y: 0.16 + v.h });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, 0, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      mbSt.addArcadeRow(v.cx, 0.16, 12.1, 4, 4.0, 4.0, 0.95, 0.52, colIvory, { segs: 12, groundY: 0.16 });
      mbSt.addCorniceProfile(v.cx, 0.16 + v.h - 0.3, 0, 0, 0.72, null, colIvory, { wrapRect: [v.w + 0.5, v.d + 0.5], height: 0.78, groundY: v.h });
      for (let f = 1; f < v.floors; f++) {
        const fy = 0.16 + f * 3.6;
        for (let b = -2; b <= 2; b++) {
          const wx = v.cx + b * 3.1;
          mbGlow.addBox(wx, fy + 1.5, 12.06, 1.8, 2.3, 0.10, shadeColor(colAmber, 0.64), { groundY: fy, aoStrength: 0.08 });
          mbSt.addBox(wx, fy + 0.25, 12.48, 2.4, 0.22, 0.88, colIvory, { groundY: fy });
          mbIron.addTube([[wx - 1.15, fy + 1.15, 12.86], [wx + 1.15, fy + 1.15, 12.86]], 0.030, 6, colDark, { groundY: fy });
          for (let p = -3; p <= 3; p++) mbIron.addCylinder(wx + p * 0.34, fy + 0.35, 12.86, 0.015, 0.015, 0.80, 5, colDark, { groundY: fy });
        }
      }
    }
    roofs.push({ cx: -5.5, cz: 0, w: 12.0, d: 24.0, y: 14.56 });
    mbSt.addBox(-5.5, 1.88, -2.75, 12.0, 3.42, 18.5, colOchre, { groundY: 0.16 });
    mbSt.addBox(-10.8, 1.88, 9.25, 1.4, 3.42, 5.5, colOchre, { groundY: 0.16 });
    mbSt.addBox(-0.8, 1.88, 9.25, 2.4, 3.42, 5.5, colOchre, { groundY: 0.16 });
    mbSt.addBox(-8.7, 1.88, 12.0, 2.6, 3.42, 0.28, colIvory, { groundY: 0.16 });
    mbSt.addBox(-3.3, 1.88, 12.0, 2.6, 3.42, 0.28, colIvory, { groundY: 0.16 });
    mbSt.addBox(-5.5, 9.08, 0, 12.0, 10.96, 24.0, colOchre, { groundY: 3.58 });
    mbSt.addCorniceProfile(-5.5, 14.2, 0, 0, 0.78, null, colIvory, { wrapRect: [12.5, 24.5], height: 0.84, groundY: 13.5 });

    roofs.push({ cx: 7.0, cz: 0, w: 11.0, d: 24.0, y: 12.36 });
    mbSt.addBox(7.0, 1.78, -2.25, 11.0, 3.22, 19.5, colIvory, { groundY: 0.16 });
    mbSt.addBox(3.0, 1.78, 9.75, 3.0, 3.22, 4.5, colIvory, { groundY: 0.16 });
    mbSt.addBox(12.0, 1.78, 9.75, 1.0, 3.22, 4.5, colIvory, { groundY: 0.16 });
    mbSt.addBox(5.6, 1.78, 12.0, 2.2, 3.22, 0.28, colIvory, { groundY: 0.16 });
    mbSt.addBox(10.4, 1.78, 12.0, 2.2, 3.22, 0.28, colIvory, { groundY: 0.16 });
    mbSt.addBox(7.0, 7.88, 0, 11.0, 8.96, 24.0, colIvory, { groundY: 3.38 });
    mbSt.addCorniceProfile(7.0, 12.0, 0, 0, 0.70, null, colCantera, { wrapRect: [11.4, 24.4], height: 0.74, groundY: 11.5 });
    for (const [cx, fls] of [[-5.5, 3], [7.0, 2]]) {
      for (let f = 1; f <= fls; f++) {
        const fy = 0.16 + f * 3.5;
        for (const bx of [-3.2, 0.0, 3.2]) {
          const wx = cx + bx;
          mbGlow.addBox(wx, fy + 1.5, 12.06, 1.9, 2.2, 0.10, shadeColor(colAmber, 0.65), { groundY: fy, aoStrength: 0.08 });
          mbSt.addBox(wx, fy + 0.25, 12.46, 2.5, 0.22, 0.88, colIvory, { groundY: fy });
          mbIron.addTube([[wx - 1.2, fy + 1.15, 12.84], [wx + 1.2, fy + 1.15, 12.84]], 0.030, 6, colDark, { groundY: fy });
          for (let p = -3; p <= 3; p++) mbIron.addCylinder(wx + p * 0.36, fy + 0.35, 12.84, 0.015, 0.015, 0.80, 5, colDark, { groundY: fy });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "buildings_4_facades", mesh: grp.index }));
  }

  // 7. azotea_waterproof_parapets (Carved Porfirian stone balustrades, pitched terracotta barrel-tile eaves & skylights!)
  {
    const grp = scene.createMeshGroup("azotea_waterproof_parapets");
    const mbAz = grp.addPrimitive(matMansion, "americana_balustrades_azoteas");
    const mbTile = grp.addPrimitive(matTile, "americana_terracotta_eaves");
    const mbIron = grp.addPrimitive(matIron, "americana_rooftop_hvac");

    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colTerra, { groundY: r.y });
      for (let x = r.cx - r.w * 0.46; x <= r.cx + r.w * 0.46; x += 1.4) {
        mbAz.addLathe(x, r.y, r.cz + r.d * 0.48, [[0.14, 0.0], [0.10, 0.35], [0.15, 0.72], [0.12, 1.05]], 12, colIvory, { groundY: r.y });
      }
      mbTile.addPitchedTileRoof(r.cx, r.y + 0.08, r.cz - 4.5, r.w * 0.82, 1.85, 8.5, colTerra, { ridgeAlong: "x", maxCourses: 22, groundY: r.y });
      mbIron.addBox(r.cx - 2.2, r.y + 0.52, r.cz + 6.5, 2.0, 0.92, 1.4, colIvory, { groundY: r.y });
      mbAz.addLathe(r.cx + 2.4, r.y + 0.08, r.cz + 6.5, [[0.52, 0.0], [0.56, 0.35], [0.50, 0.58], [0.56, 0.88], [0.22, 1.28], [0.0, 1.32]], 24, colDark, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "azotea_waterproof_parapets", mesh: grp.index }));
  }

  scene.addNode({ name: "C181_Megablock_Americana_Root", children: childNodes, isRoot: true, extras: { shardId: "C181", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C181", title: "Megablock Col. Americana — Calle Libertad & Mansions", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C181_megablock_americana_libertad.glb", builderScript: "build_C181.mjs",
    lat: 20.6739, lon: -103.3665, catedralOffsetM: [-1975.3, 0.0, 312.2], yawDeg: 14.5,
    dimensionsM: { widthX: 68.0, heightY: 16.5, depthZ: 38.0 }, uiAccentHex: "#FF6B00",
    parts: ["street_asphalt_markings", "banqueta_016m_ramps", "entrance_main", "entrance_secondary", "hollow_foyer_ground", "buildings_4_facades", "azotea_waterproof_parapets"],
    entrances: [
      { id: "entrance_main", streetName: "Calle Libertad", side: "+Z", localX: -6.0, localZ: 12.0, widthM: 2.4, heightM: 3.2, hollowDepthM: 5.5 },
      { id: "entrance_secondary", streetName: "Calle Libertad", side: "+Z", localX: 8.0, localZ: 12.0, widthM: 2.2, heightM: 3.0, hollowDepthM: 4.5 },
    ],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C181_megablock_americana_libertad.glb:", JSON.stringify(stats));
}

buildMegablockAmericanaLibertad();
