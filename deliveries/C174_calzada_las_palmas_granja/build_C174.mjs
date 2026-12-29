#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: C174 — Calzada de las Palmas & Jacaranda Mansions Block
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "C174_calzada_las_palmas_granja.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCalzadaLasPalmas() {
  const scene = new GltfSceneBuilder("C174_Calzada_Las_Palmas_Jacaranda_Mansions");
  const matCobble = scene.addMaterial("Empedrado_Palmas_C174", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.88 });
  const matConc = scene.addMaterial("Banqueta_016m_Palmas_C174", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStucco = scene.addMaterial("Mansiones_Cantera_C174", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matSteel = scene.addMaterial("Herreria_Solares_C174", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Mansiones_C174", { baseColorFactor: [0.30, 0.28, 0.26, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Palmas_Jacarandas_C174", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Foyer_Ambar_C174", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCobble1 = hexToLinear("#6B645C");
  const colCobble2 = hexToLinear("#564F48");
  const colCream = hexToLinear("#ECE2D0");
  const colSand = hexToLinear("#D2B28C");
  const colTerra = hexToLinear("#B8603C");
  const colWhite = hexToLinear("#F4F1EB");
  const colDark = hexToLinear("#3B3835");
  const colJade = hexToLinear("#2D6A4F");
  const colJacaranda = hexToLinear("#8B5E99");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. road_cobble_asphalt
  {
    const grp = scene.createMeshGroup("road_cobble_asphalt");
    const mb = grp.addPrimitive(matCobble, "palmas_cobblestone_blvd");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 32.0, colCobble2, { groundY: 0.0 });
    for (let ix = -16; ix <= 16; ix++) {
      for (let iz = 0; iz < 3; iz++) mb.addBox(ix * 2.0 + (iz % 2) * 0.5, 0.048, 12.8 + iz * 1.15, 1.85, 0.025, 0.98, (Math.abs(ix) + iz) % 2 === 0 ? colCobble1 : colCobble2, { groundY: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "road_cobble_asphalt", mesh: grp.index }));
  }

  // 2. banqueta_016m_curbs
  {
    const grp = scene.createMeshGroup("banqueta_016m_curbs");
    const mbConc = grp.addPrimitive(matConc, "palmas_banquetas_016m");
    const mbGlow = grp.addPrimitive(matGlow, "palmas_tactile_domes");
    const mbSteel = grp.addPrimitive(matSteel, "palmas_cochera_grates");

    mbConc.addBox(0, 0.08, -1.8, 66.4, 0.16, 27.6, colCream, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, 12.02, 66.8, 0.17, 0.28, colWhite, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, -15.62, 66.8, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-31.8, 31.8]) {
      mbConc.addFlatQuad([sx - 1.2, 0.04, 12.6], [sx + 1.2, 0.04, 12.6], [sx + 1.2, 0.168, 11.2], [sx - 1.2, 0.168, 11.2], colWhite, { groundY: 0.0 });
      mbGlow.addBox(sx, 0.168, 11.0, 2.0, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      for (let i = -3; i <= 3; i++) mbGlow.addCylinder(sx + i * 0.26, 0.176, 11.0, 0.030, 0.024, 0.015, 10, colOrange, { groundY: 0.16 });
    }
    for (const dx of [-21.0, 21.0]) {
      mbConc.addFlatQuad([dx - 2.6, 0.04, 12.6], [dx + 2.6, 0.04, 12.6], [dx + 2.6, 0.168, 10.2], [dx - 2.6, 0.168, 10.2], colSand, { groundY: 0.0 });
      for (let g = -6; g <= 6; g++) mbSteel.addBox(dx + g * 0.40, 0.168, 10.1, 0.16, 0.02, 0.34, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_curbs", mesh: grp.index }));
  }

  // 3. entrance_main (100% OPEN 2.6m x 3.2m carved mansion arch portal at localX=0, localZ=10.0 into 5.5m hollow furnished atrium!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbCantera = grp.addPrimitive(matStucco, "palmas_entrance_portal_foyer");
    const mbSteel = grp.addPrimitive(matSteel, "palmas_foyer_furniture");
    const mbGlow = grp.addPrimitive(matGlow, "palmas_foyer_pendants");

    for (const sx of [-1.52, 1.52]) mbCantera.addCylinder(sx, 0.16, 10.15, 0.24, 0.22, 3.24, 18, colWhite, { flutes: 10, fluteDepth: 0.06, groundY: 0.16 });
    mbCantera.addBox(0, 3.54, 10.15, 3.65, 0.30, 0.65, colWhite, { groundY: 3.4 });
    mbSteel.addBox(0, 3.68, 10.85, 3.85, 0.16, 1.45, colDark, { groundY: 3.5 });
    mbCantera.addBox(-4.6, 1.80, 7.25, 0.28, 3.30, 5.5, colCream, { groundY: 0.16 });
    mbCantera.addBox(4.6, 1.80, 7.25, 0.28, 3.30, 5.5, colCream, { groundY: 0.16 });
    mbCantera.addBox(0, 1.80, 4.5, 9.4, 3.30, 0.28, colSand, { groundY: 0.16 });
    mbCantera.addBox(0, 3.48, 7.25, 9.4, 0.22, 5.5, colWhite, { groundY: 3.4 });
    mbSteel.addBox(0, 0.68, 5.6, 2.8, 1.02, 0.78, colDark, { groundY: 0.16 });
    mbCantera.addBox(0, 1.22, 5.6, 2.95, 0.08, 0.90, colWhite, { groundY: 1.1 });
    for (const px of [-2.0, 0.0, 2.0]) mbGlow.addSphere(px, 2.78, 7.2, 0.16, 0.16, 0.16, 12, 16, colAmber, { groundY: 2.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 4. facade_buildings_row (3 Grand Ciudad Granja Jacaranda Mansion volumes around open ground foyer!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("facade_buildings_row");
    const mbSt = grp.addPrimitive(matStucco, "palmas_mansion_facades");
    const mbGlass = grp.addPrimitive(matGlass, "palmas_mansion_glass");
    const mbSteel = grp.addPrimitive(matSteel, "palmas_balconies_and_gates");
    const mbGlow = grp.addPrimitive(matGlow, "palmas_warm_windows");

    const sideVols = [
      { cx: -20.5, w: 19.0, d: 21.0, h: 10.8, floors: 3, col: colWhite, whiteRoof: true },
      { cx: 20.5, w: 19.0, d: 21.0, h: 11.6, floors: 3, col: colTerra, whiteRoof: false },
    ];
    for (const v of sideVols) {
      roofs.push({ cx: v.cx, cz: -0.5, w: v.w, d: v.d, y: 0.16 + v.h, whiteRoof: v.whiteRoof });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, -0.5, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      mbSt.addCorniceProfile(v.cx, 0.16 + v.h - 0.3, -0.5, 0, 0.65, null, colWhite, { wrapRect: [v.w + 0.4, v.d + 0.4], height: 0.70, groundY: v.h });
      mbSteel.addBox(v.cx, 1.56, 10.02, 5.0, 2.8, 0.12, colDark, { groundY: 0.16 });
      for (let f = 1; f < v.floors; f++) {
        const fy = 0.16 + f * 3.5;
        for (let b = -2; b <= 2; b++) {
          const wx = v.cx + b * 3.4;
          mbGlow.addBox(wx, fy + 1.5, 10.04, 2.2, 2.1, 0.10, shadeColor(colAmber, 0.65), { groundY: fy, aoStrength: 0.08 });
          mbSt.addBox(wx, fy + 0.25, 10.48, 2.6, 0.22, 0.90, colWhite, { groundY: fy });
          mbSteel.addTube([[wx - 1.25, fy + 1.18, 10.88], [wx + 1.25, fy + 1.18, 10.88]], 0.030, 8, colDark, { groundY: fy });
          for (let p = -3; p <= 3; p++) mbSteel.addCylinder(wx + p * 0.36, fy + 0.36, 10.88, 0.015, 0.015, 0.82, 6, colDark, { groundY: fy });
        }
      }
    }
    roofs.push({ cx: 0, cz: -0.5, w: 20.0, d: 21.0, y: 13.96, whiteRoof: true });
    mbSt.addBox(0, 1.88, -3.25, 20.0, 3.42, 15.5, colSand, { groundY: 0.16 });
    mbSt.addBox(-7.3, 1.88, 7.25, 5.4, 3.42, 5.5, colSand, { groundY: 0.16 });
    mbSt.addBox(7.3, 1.88, 7.25, 5.4, 3.42, 5.5, colSand, { groundY: 0.16 });
    mbSt.addBox(-3.0, 1.88, 10.0, 3.2, 3.42, 0.30, colCream, { groundY: 0.16 });
    mbSt.addBox(3.0, 1.88, 10.0, 3.2, 3.42, 0.30, colCream, { groundY: 0.16 });
    mbSt.addBox(0, 8.77, -0.5, 20.0, 10.38, 21.0, colSand, { groundY: 3.58 });
    mbSt.addCorniceProfile(0, 13.6, -0.5, 0, 0.72, null, colWhite, { wrapRect: [20.5, 21.5], height: 0.78, groundY: 13.0 });
    for (let f = 1; f <= 3; f++) {
      const fy = 0.16 + f * 3.4;
      for (let b = -2; b <= 2; b++) {
        const wx = b * 3.6;
        mbGlass.addBox(wx, fy + 1.5, 10.04, 2.4, 2.1, 0.10, colDark, { groundY: fy });
        mbSt.addBox(wx, fy + 0.25, 10.48, 2.8, 0.22, 0.90, colWhite, { groundY: fy });
        mbSteel.addTube([[wx - 1.35, fy + 1.18, 10.88], [wx + 1.35, fy + 1.18, 10.88]], 0.032, 8, colDark, { groundY: fy });
        for (let p = -3; p <= 3; p++) mbSteel.addCylinder(wx + p * 0.40, fy + 0.36, 10.88, 0.015, 0.015, 0.82, 6, colDark, { groundY: fy });
      }
    }
    childNodes.push(scene.addNode({ name: "facade_buildings_row", mesh: grp.index }));
  }

  // 5. azotea_rooftops
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const mbAz = grp.addPrimitive(matStucco, "palmas_azoteas_parapets");
    const mbEq = grp.addPrimitive(matSteel, "palmas_rooftop_solar_hvac");
    const mbSky = grp.addPrimitive(matGlass, "palmas_rooftop_skylights");
    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.52, r.cz + sz, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
      mbEq.addTube([[r.cx - 1.2, r.y + 1.35, r.cz - 4.5], [r.cx + 1.2, r.y + 1.35, r.cz - 4.5]], 0.22, 24, colWhite, { groundY: r.y });
      for (let t = 0; t < 16; t++) {
        const tx = r.cx - 1.05 + (2.10 * t) / 15;
        mbEq.addTube([[tx, r.y + 1.22, r.cz - 4.4], [tx, r.y + 0.24, r.cz - 2.8]], 0.025, 10, colDark, { groundY: r.y });
      }
      mbAz.addLathe(r.cx + 4.8, r.y + 0.08, r.cz - 5.2, [[0.54, 0.0], [0.58, 0.35], [0.52, 0.58], [0.58, 0.88], [0.24, 1.28], [0.0, 1.32]], 28, idx % 2 === 0 ? colDark : colSand, { groundY: r.y });
      mbSky.addLathe(r.cx, r.y + 0.28, r.cz + 3.2, [[1.85, 0.0], [1.20, 0.58], [0.0, 1.02]], 12, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbEq.addBox(r.cx - 4.6, r.y + 0.54, r.cz + 4.2, 2.2, 0.96, 1.6, colWhite, { groundY: r.y });
      mbEq.addRing(r.cx - 4.6, r.y + 1.04, r.cz + 4.2, 0.34, 0.46, 0.06, 20, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "azotea_rooftops", mesh: grp.index }));
  }

  // 6. tree_wells_jacaranda (Royal Calzada de las Palmas palm trees + blooming Jacaranda mansion groves!)
  {
    const grp = scene.createMeshGroup("tree_wells_jacaranda");
    const mbPit = grp.addPrimitive(matConc, "palmas_tree_wells");
    const mbBotA = grp.addPrimitive(matBot, "palmas_jacarandas_west");
    const mbBotB = grp.addPrimitive(matBot, "palmas_jacarandas_east");
    const mbLamp = grp.addPrimitive(matGlow, "palmas_lamps");

    const westPits = [[-29, 11.1], [-15, 11.1], [-7, 11.1], [-31, 2], [-31, -8], [-22, -14], [-8, -14], [-15, -14]];
    const eastPits = [[7, 11.1], [15, 11.1], [29, 11.1], [31, 2], [31, -8], [8, -14], [22, -14], [15, -14]];
    for (let i = 0; i < westPits.length; i++) {
      const [px, pz] = westPits[i];
      mbPit.addRing(px, 0.16, pz, 0.78, 1.05, 0.18, 18, colWhite, { groundY: 0.16 });
      mbBotA.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.4 + (i % 3) * 0.7, colDark, i % 2 === 0 ? colJacaranda : colJade, { seed: 17401 + i * 29, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let i = 0; i < eastPits.length; i++) {
      const [px, pz] = eastPits[i];
      mbPit.addRing(px, 0.16, pz, 0.78, 1.05, 0.18, 18, colWhite, { groundY: 0.16 });
      mbBotB.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.4 + (i % 3) * 0.7, colDark, i % 2 === 1 ? colJacaranda : colJade, { seed: 17451 + i * 31, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    // 4 Signature tall Washingtonia palms anchoring Calzada de las Palmas frontage!
    for (const px of [-24, -11, 11, 24]) {
      mbPit.addCylinder(px, 0.16, 11.2, 0.28, 0.16, 10.6, 14, colSand, { rings: 6, groundY: 0.16 });
      for (let f = 0; f < 14; f++) {
        const a = (TAU * f) / 14 + px;
        mbBotA.addTube([[px, 10.8, 11.2], [px + 1.4 * Math.cos(a), 11.8, 11.2 + 1.4 * Math.sin(a)], [px + 2.7 * Math.cos(a), 10.4, 11.2 + 2.7 * Math.sin(a)]], 0.15, 8, colJade, { groundY: 1.0 });
      }
      mbLamp.addSphere(px, 4.95, 11.55, 0.20, 0.24, 0.20, 10, 12, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "tree_wells_jacaranda", mesh: grp.index }));
  }

  scene.addNode({ name: "C174_Calzada_LasPalmas_Root", children: childNodes, isRoot: true, extras: { shardId: "C174", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C174", title: "Calzada de las Palmas & Jacaranda Mansions Block", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C174_calzada_las_palmas_granja.glb", builderScript: "build_C174.mjs",
    lat: 20.6878, lon: -103.4572, catedralOffsetM: [-11405.0, 0.0, -1226.7], yawDeg: 14.5,
    dimensionsM: { widthX: 68.0, heightY: 15.8, depthZ: 32.0 }, uiAccentHex: "#FF6B00",
    parts: ["road_cobble_asphalt", "banqueta_016m_curbs", "entrance_main", "facade_buildings_row", "azotea_rooftops", "tree_wells_jacaranda"],
    entrances: [{ id: "entrance_main", streetName: "Calzada de las Palmas", side: "+Z", localX: 0.0, localZ: 10.0, widthM: 2.6, heightM: 3.2, hollowDepthM: 5.0 }],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C174_calzada_las_palmas_granja.glb:", JSON.stringify(stats));
}

buildCalzadaLasPalmas();
