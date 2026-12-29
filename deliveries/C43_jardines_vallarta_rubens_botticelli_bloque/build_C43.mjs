#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C43 — Jardines Vallarta Bloque Sur Calle Rubens y Botticelli
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C43_jardines_vallarta_rubens_botticelli_bloque.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildJardinesVallartaRubens() {
  const scene = new GltfSceneBuilder("C43_Jardines_Vallarta_Rubens_Botticelli");

  const matConc = scene.addMaterial("Banqueta_Rubens_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Modernista_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matAzotea = scene.addMaterial("Azoteas_Rubens_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Herreria_Solares_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Casas_JV", { baseColorFactor: [0.30, 0.28, 0.26, 1], metallicFactor: 0.22, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Tabachines_Jardines_Vallarta", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });

  const colCream = hexToLinear("#E9DFCE");
  const colSand = hexToLinear("#D1B593");
  const colTerra = hexToLinear("#B56440");
  const colWhite = hexToLinear("#F3F0EA");
  const colDark = hexToLinear("#45423E");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colTabachin = hexToLinear("#E05A24");
  const colTactile = hexToLinear("#E8B03C");

  const childNodes = [];

  // 1. Banquetas_016m_Beveled
  {
    const grp = scene.createMeshGroup("Banquetas_016m_Beveled");
    const mb = grp.addPrimitive(matConc, "rubens_banquetas_016m");
    mb.addBox(0, 0.02, 0, 64.0, 0.04, 40.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 62.2, 0.16, 38.2, colCream, { groundY: 0.0 });
    for (const sz of [-19.22, 19.22]) mb.addBox(0, 0.082, sz, 62.6, 0.165, 0.24, colWhite, { groundY: 0.0 });
    for (const sx of [-31.22, 31.22]) mb.addBox(sx, 0.082, 0, 0.24, 0.165, 38.6, colWhite, { groundY: 0.0 });
    for (let x = -28; x <= 28; x += 2.0) {
      mb.addBox(x, 0.164, 17.4, 0.03, 0.01, 3.2, colDark, { groundY: 0.16 });
      mb.addBox(x, 0.164, -17.4, 0.03, 0.01, 3.2, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Banquetas_016m_Beveled", mesh: grp.index }));
  }

  // 2. Wheelchair_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "rubens_ada_ramps");
    const mbTact = grp.addPrimitive(matSteel, "rubens_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 30.2, cz = sz * 18.2, yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colTactile, { yaw, groundY: 0.16 });
        for (let i = 0; i < 6; i++) mbTact.addCylinder(cx - sx * 0.35 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.35, 0.030, 0.024, 0.015, 8, colTerra, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Corner_Ramps", mesh: grp.index }));
  }

  // 3. Driveway_Aprons_StoneBorder
  {
    const grp = scene.createMeshGroup("Driveway_Aprons_StoneBorder");
    const mbConc = grp.addPrimitive(matConc, "rubens_driveway_aprons");
    const mbStone = grp.addPrimitive(matStucco, "stone_apron_borders");
    for (const [dx, dz, dir] of [[-18, 17.8, 1], [14, 17.8, 1], [-14, -17.8, -1], [18, -17.8, -1]]) {
      mbConc.addFlatQuad([dx - 2.5, 0.04, dz + dir * 1.4], [dx + 2.5, 0.04, dz + dir * 1.4], [dx + 2.5, 0.168, dz - dir * 1.2], [dx - 2.5, 0.168, dz - dir * 1.2], colWhite, { groundY: 0.0 });
      for (const sx of [-2.75, 2.75]) mbStone.addBox(dx + sx, 0.17, dz, 0.42, 0.03, 2.8, colSand, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Driveway_Aprons_StoneBorder", mesh: grp.index }));
  }

  // 4. OffAsphalt_Tabachin_TreePits (16 Off-asphalt blooming tabachín & ficus tree pits!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_Tabachin_TreePits");
    const mbStone = grp.addPrimitive(matConc, "tabachin_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "rubens_tabachin_trees");
    const pits = [
      [-26, 17.6], [-16, 17.6], [-6, 17.6], [4, 17.6], [14, 17.6], [24, 17.6],
      [-26, -17.6], [-14, -17.6], [-2, -17.6], [8, -17.6], [18, -17.6], [26, -17.6],
      [-29.6, -7], [-29.6, 7], [29.6, -7], [29.6, 7],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.76, 1.02, 0.14, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.0, 8.2 + (i % 3) * 0.8, colDark, i % 3 === 0 ? colTabachin : i % 2 === 0 ? colJade : colJadeLight, {
        seed: 4300 + i * 37,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Tabachin_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Modernist_Block (4 Stepped modernist Zapopan homes & duplexes!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Modernist_Block");
    const mbSt = grp.addPrimitive(matStucco, "modernist_zapopan_homes");
    const mbGlass = grp.addPrimitive(matGlass, "modernist_home_windows");
    const mbSteel = grp.addPrimitive(matSteel, "modernist_louvers_gates");
    const homes = [
      { cx: -20.5, w: 14.0, d: 26.0, h: 10.4, floors: 3, col: colWhite, whiteRoof: true },
      { cx: -5.5, w: 14.5, d: 27.0, h: 12.2, floors: 3, col: colSand, whiteRoof: true },
      { cx: 9.5, w: 14.0, d: 26.0, h: 7.4, floors: 2, col: colTerra, whiteRoof: false },
      { cx: 22.5, w: 10.5, d: 25.0, h: 10.2, floors: 3, col: colCream, whiteRoof: true },
    ];
    for (const h of homes) {
      roofs.push({ cx: h.cx, cz: 0, w: h.w, d: h.d, y: 0.16 + h.h, whiteRoof: h.whiteRoof });
      mbSt.addBox(h.cx, 0.16 + h.h * 0.5, 0, h.w, h.h, h.d, h.col, { groundY: 0.16 });
      const bays = Math.max(2, Math.floor(h.w / 4.2));
      for (const sz of [-1, 1]) {
        const fz = sz * (h.d * 0.5);
        mbSteel.addBox(h.cx - 1.6, 1.5, fz + sz * 0.06, 4.4, 2.7, 0.10, colDark, { groundY: 0.16 });
        mbGlass.addBox(h.cx + 2.6, 1.8, fz + sz * 0.04, 2.4, 2.9, 0.10, colDark, { groundY: 0.16 });
        for (let f = 1; f < h.floors; f++) {
          const fy = 0.16 + f * 3.3;
          for (let i = 0; i < bays; i++) {
            const wx = h.cx - h.w * 0.5 + (i + 0.5) * (h.w / bays);
            mbGlass.addBox(wx, fy + 1.4, fz + sz * 0.04, 2.3, 1.95, 0.10, colDark, { groundY: fy });
            mbSt.addBox(wx, fy + 0.26, fz + sz * 0.44, 2.7, 0.22, 0.88, colWhite, { groundY: fy });
            mbSteel.addTube([[wx - 1.3, fy + 1.18, fz + sz * 0.84], [wx + 1.3, fy + 1.18, fz + sz * 0.84]], 0.030, 6, colDark, { groundY: fy });
            for (let p = -3; p <= 3; p++) mbSteel.addCylinder(wx + p * 0.38, fy + 0.36, fz + sz * 0.84, 0.015, 0.015, 0.82, 5, colDark, { groundY: fy });
          }
        }
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Modernist_Block", mesh: grp.index }));
  }

  // 6. Azoteas_Waterproof_Parapets
  {
    const grp = scene.createMeshGroup("Azoteas_Waterproof_Parapets");
    const mbAz = grp.addPrimitive(matAzotea, "rubens_waterproof_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "rubens_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Azoteas_Waterproof_Parapets", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_Skylights_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Skylights_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "rubens_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "rubens_rooftop_skylights");
    const mbPoly = grp.addPrimitive(matStucco, "rubens_tinacos");
    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      for (let i = 0; i < 4; i++) {
        const px = r.cx - r.w * 0.32 + i * 2.1;
        mbSteel.addFlatQuad([px - 0.85, r.y + 0.32, -2.2], [px + 0.85, r.y + 0.32, -2.2], [px + 0.85, r.y + 0.92, -4.0], [px - 0.85, r.y + 0.92, -4.0], colDark, { groundY: r.y });
        mbSteel.addCylinder(px, r.y + 0.04, -3.9, 0.028, 0.028, 0.88, 8, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, 4.2, [[1.35, 0.0], [0.90, 0.45], [0.0, 0.78]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx - 2.0, r.y + 0.46, 8.6, 1.35, 0.82, 0.95, colWhite, { groundY: r.y });
      mbPoly.addLathe(r.cx + 2.2, r.y + 0.08, 8.6, [[0.50, 0.0], [0.54, 0.35], [0.48, 0.58], [0.54, 0.88], [0.22, 1.25], [0.0, 1.28]], 22, idx % 2 === 0 ? colDark : colSand, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_Skylights_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "JardinesVallarta_Rubens_Root", children: childNodes, isRoot: true, extras: { shardId: "C43", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C43", title: "Jardines Vallarta Bloque Sur Calle Rubens y Botticelli", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C43_jardines_vallarta_rubens_botticelli_bloque.glb", builderScript: "build_C43.mjs",
    lat: 20.67255, lon: -103.41865, catedralOffsetM: [-7397.1, 0.0, 461.7], yawDeg: 12.0,
    dimensionsM: { widthX: 64.0, heightY: 13.5, depthZ: 40.0 }, uiAccentHex: "#FFB74D",
    parts: ["JardinesVallarta_Rubens_Root", "Banquetas_016m_Beveled", "Wheelchair_Corner_Ramps", "Driveway_Aprons_StoneBorder", "OffAsphalt_Tabachin_TreePits", "MultiVolume_Modernist_Block", "Azoteas_Waterproof_Parapets", "Rooftop_Solar_Skylights_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C43_jardines_vallarta_rubens_botticelli_bloque.glb:", JSON.stringify(stats));
}

buildJardinesVallartaRubens();
