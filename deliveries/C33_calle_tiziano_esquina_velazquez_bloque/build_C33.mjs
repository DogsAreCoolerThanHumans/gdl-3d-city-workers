#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C33 — Calle Tiziano Esquina Velázquez Bloque Residencial
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C33_calle_tiziano_esquina_velazquez_bloque.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildTizianoVelazquez() {
  const scene = new GltfSceneBuilder("C33_Calle_Tiziano_Velazquez_Bloque");

  const matConc = scene.addMaterial("Banqueta_Tiziano_RV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Casas_Tiziano", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matAzotea = scene.addMaterial("Azoteas_Tiziano_RV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Pergolas_Solares_Tiziano", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Casas_Tiziano", { baseColorFactor: [0.30, 0.28, 0.26, 1], metallicFactor: 0.22, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Tiziano_RV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });

  const colCream = hexToLinear("#E8DDCA");
  const colSand = hexToLinear("#CFAF89");
  const colTerra = hexToLinear("#B46441");
  const colWhite = hexToLinear("#F3F0EA");
  const colDark = hexToLinear("#47433F");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colTactile = hexToLinear("#E8B03C");

  const childNodes = [];

  // 1. Banquetas_016m_Beveled
  {
    const grp = scene.createMeshGroup("Banquetas_016m_Beveled");
    const mb = grp.addPrimitive(matConc, "tv_banquetas_016m");
    mb.addBox(0, 0.02, 0, 62.0, 0.04, 38.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 60.2, 0.16, 36.2, colCream, { groundY: 0.0 });
    for (const sz of [-18.22, 18.22]) mb.addBox(0, 0.082, sz, 60.6, 0.165, 0.24, colWhite, { groundY: 0.0 });
    for (const sx of [-30.22, 30.22]) mb.addBox(sx, 0.082, 0, 0.24, 0.165, 36.6, colWhite, { groundY: 0.0 });
    for (let x = -28; x <= 28; x += 2.0) {
      mb.addBox(x, 0.164, 16.4, 0.03, 0.01, 3.2, colDark, { groundY: 0.16 });
      mb.addBox(x, 0.164, -16.4, 0.03, 0.01, 3.2, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Banquetas_016m_Beveled", mesh: grp.index }));
  }

  // 2. Wheelchair_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "tv_ada_ramps");
    const mbTact = grp.addPrimitive(matSteel, "tv_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 29.2, cz = sz * 17.2, yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colTactile, { yaw, groundY: 0.16 });
        for (let i = 0; i < 6; i++) mbTact.addCylinder(cx - sx * 0.35 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.35, 0.030, 0.024, 0.015, 8, colTerra, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Corner_Ramps", mesh: grp.index }));
  }

  // 3. Driveway_Aprons_Grates
  {
    const grp = scene.createMeshGroup("Driveway_Aprons_Grates");
    const mbConc = grp.addPrimitive(matConc, "tv_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "tv_drain_grates");
    for (const [dx, dz, dir] of [[-17, 16.8, 1], [13, 16.8, 1], [-13, -16.8, -1], [17, -16.8, -1]]) {
      mbConc.addFlatQuad([dx - 2.5, 0.04, dz + dir * 1.4], [dx + 2.5, 0.04, dz + dir * 1.4], [dx + 2.5, 0.168, dz - dir * 1.2], [dx - 2.5, 0.168, dz - dir * 1.2], colWhite, { groundY: 0.0 });
      for (let g = -5; g <= 5; g++) mbSteel.addBox(dx + g * 0.42, 0.168, dz - dir * 1.35, 0.18, 0.02, 0.34, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Driveway_Aprons_Grates", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits (16 Lush Real Vallarta sidewalk tree pits!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits");
    const mbStone = grp.addPrimitive(matConc, "tv_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "tv_sidewalk_trees");
    const pits = [
      [-25, 16.6], [-15, 16.6], [-5, 16.6], [5, 16.6], [15, 16.6], [24, 16.6],
      [-25, -16.6], [-13, -16.6], [-2, -16.6], [8, -16.6], [18, -16.6], [25, -16.6],
      [-28.6, -6], [-28.6, 6], [28.6, -6], [28.6, 6],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.76, 1.02, 0.14, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.0, 8.0 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 3300 + i * 37,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Corner_Residences (4 Stepped residences + shaded timber pergolas!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Corner_Residences");
    const mbSt = grp.addPrimitive(matStucco, "tv_corner_residences");
    const mbGlass = grp.addPrimitive(matGlass, "tv_windows");
    const mbSteel = grp.addPrimitive(matSteel, "tv_pergolas_and_balconies");
    const houses = [
      { cx: -19.5, w: 13.5, d: 24.5, h: 10.2, floors: 3, col: colWhite, whiteRoof: true },
      { cx: -5.0, w: 14.0, d: 25.5, h: 11.8, floors: 3, col: colCream, whiteRoof: true },
      { cx: 9.5, w: 13.5, d: 24.5, h: 7.4, floors: 2, col: colTerra, whiteRoof: false },
      { cx: 21.8, w: 10.0, d: 24.0, h: 10.4, floors: 3, col: colSand, whiteRoof: true },
    ];
    for (const h of houses) {
      roofs.push({ cx: h.cx, cz: 0, w: h.w, d: h.d, y: 0.16 + h.h, whiteRoof: h.whiteRoof });
      mbSt.addBox(h.cx, 0.16 + h.h * 0.5, 0, h.w, h.h, h.d, h.col, { groundY: 0.16 });
      const bays = Math.max(2, Math.floor(h.w / 4.2));
      for (const sz of [-1, 1]) {
        const fz = sz * (h.d * 0.5);
        mbSteel.addBox(h.cx - 1.4, 1.5, fz + sz * 0.06, 4.2, 2.7, 0.10, colDark, { groundY: 0.16 });
        mbGlass.addBox(h.cx + 2.4, 1.8, fz + sz * 0.04, 2.4, 2.9, 0.10, colDark, { groundY: 0.16 });
        // Shaded entry pergola ribs projecting over ground-floor terrace
        for (let r = -3; r <= 3; r++) mbSt.addBox(h.cx + r * 0.8, 3.35, fz + sz * 0.95, 0.14, 0.18, 1.85, colSand, { groundY: 3.0 });
        for (let f = 1; f < h.floors; f++) {
          const fy = 0.16 + f * 3.3;
          for (let i = 0; i < bays; i++) {
            const wx = h.cx - h.w * 0.5 + (i + 0.5) * (h.w / bays);
            mbGlass.addBox(wx, fy + 1.4, fz + sz * 0.04, 2.2, 1.95, 0.10, colDark, { groundY: fy });
            mbSt.addBox(wx, fy + 0.26, fz + sz * 0.44, 2.6, 0.22, 0.88, colWhite, { groundY: fy });
            mbSteel.addTube([[wx - 1.25, fy + 1.18, fz + sz * 0.84], [wx + 1.25, fy + 1.18, fz + sz * 0.84]], 0.030, 6, colDark, { groundY: fy });
            for (let p = -3; p <= 3; p++) mbSteel.addCylinder(wx + p * 0.36, fy + 0.36, fz + sz * 0.84, 0.015, 0.015, 0.82, 5, colDark, { groundY: fy });
          }
        }
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Corner_Residences", mesh: grp.index }));
  }

  // 6. Azoteas_Terracotta_White_Coats
  {
    const grp = scene.createMeshGroup("Azoteas_Terracotta_White_Coats");
    const mbAz = grp.addPrimitive(matAzotea, "tv_waterproof_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "tv_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Azoteas_Terracotta_White_Coats", mesh: grp.index }));
  }

  // 7. Rooftop_Skylights_Solar_Units
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_Solar_Units");
    const mbSteel = grp.addPrimitive(matSteel, "tv_rooftop_solar");
    const mbGlass = grp.addPrimitive(matGlass, "tv_skylights");
    const mbPoly = grp.addPrimitive(matStucco, "tv_tinacos");
    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      for (let i = 0; i < 4; i++) {
        const px = r.cx - r.w * 0.32 + i * 2.0;
        mbSteel.addFlatQuad([px - 0.80, r.y + 0.32, -2.2], [px + 0.80, r.y + 0.32, -2.2], [px + 0.80, r.y + 0.92, -4.0], [px - 0.80, r.y + 0.92, -4.0], colDark, { groundY: r.y });
        mbSteel.addCylinder(px, r.y + 0.04, -3.9, 0.028, 0.028, 0.88, 8, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, 4.2, [[1.35, 0.0], [0.90, 0.45], [0.0, 0.78]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbPoly.addLathe(r.cx + 2.0, r.y + 0.08, 8.2, [[0.50, 0.0], [0.54, 0.35], [0.48, 0.58], [0.54, 0.88], [0.22, 1.25], [0.0, 1.28]], 22, idx % 2 === 0 ? colDark : colSand, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_Solar_Units", mesh: grp.index }));
  }

  scene.addNode({ name: "Tiziano_Velazquez_Root", children: childNodes, isRoot: true, extras: { shardId: "C33", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C33", title: "Calle Tiziano Esquina Velazquez Bloque Residencial", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C33_calle_tiziano_esquina_velazquez_bloque.glb", builderScript: "build_C33.mjs",
    lat: 20.67488, lon: -103.42685, catedralOffsetM: [-8249.6, 0.0, 203.7], yawDeg: 104.5,
    dimensionsM: { widthX: 62.0, heightY: 13.5, depthZ: 38.0 }, uiAccentHex: "#FFB74D",
    parts: ["Tiziano_Velazquez_Root", "Banquetas_016m_Beveled", "Wheelchair_Corner_Ramps", "Driveway_Aprons_Grates", "OffAsphalt_TreePits", "MultiVolume_Corner_Residences", "Azoteas_Terracotta_White_Coats", "Rooftop_Skylights_Solar_Units"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C33_calle_tiziano_esquina_velazquez_bloque.glb:", JSON.stringify(stats));
}

buildTizianoVelazquez();
