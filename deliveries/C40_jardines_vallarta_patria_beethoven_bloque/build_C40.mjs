#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C40 — Jardines Vallarta Bloque Poniente Av. Patria y Beethoven
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C40_jardines_vallarta_patria_beethoven_bloque.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildJardinesVallartaBeethoven() {
  const scene = new GltfSceneBuilder("C40_Jardines_Vallarta_Beethoven");

  const matConc = scene.addMaterial("Banqueta_Beethoven_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Apartamentos_Beethoven_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matAzotea = scene.addMaterial("Azoteas_Beethoven_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Herreria_Solares_Beethoven", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Beethoven_JV", { baseColorFactor: [0.30, 0.28, 0.26, 1], metallicFactor: 0.22, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Jacarandas_Beethoven_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });

  const colCream = hexToLinear("#E8DEC9");
  const colSand = hexToLinear("#D1B694");
  const colTerra = hexToLinear("#B66541");
  const colWhite = hexToLinear("#F2EFE9");
  const colDark = hexToLinear("#423F3C");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colJacaranda = hexToLinear("#8B5E99");
  const colTactile = hexToLinear("#E8B03C");

  const childNodes = [];

  // 1. Banquetas_016m_Beveled_Curbs
  {
    const grp = scene.createMeshGroup("Banquetas_016m_Beveled_Curbs");
    const mb = grp.addPrimitive(matConc, "beet_banquetas_016m");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 44.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 66.2, 0.16, 42.2, colCream, { groundY: 0.0 });
    for (const sz of [-21.22, 21.22]) mb.addBox(0, 0.082, sz, 66.6, 0.165, 0.26, colWhite, { groundY: 0.0 });
    for (const sx of [-33.22, 33.22]) mb.addBox(sx, 0.082, 0, 0.26, 0.165, 42.6, colWhite, { groundY: 0.0 });
    for (let x = -30; x <= 30; x += 2.0) {
      mb.addBox(x, 0.164, 19.2, 0.03, 0.01, 3.6, colDark, { groundY: 0.16 });
      mb.addBox(x, 0.164, -19.2, 0.03, 0.01, 3.6, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Banquetas_016m_Beveled_Curbs", mesh: grp.index }));
  }

  // 2. Tactile_Wheelchair_Ramps
  {
    const grp = scene.createMeshGroup("Tactile_Wheelchair_Ramps");
    const mbConc = grp.addPrimitive(matConc, "beet_ada_ramps");
    const mbTact = grp.addPrimitive(matSteel, "beet_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 32.0, cz = sz * 20.0, yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colTactile, { yaw, groundY: 0.16 });
        for (let i = 0; i < 6; i++) mbTact.addCylinder(cx - sx * 0.35 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.35, 0.030, 0.024, 0.015, 8, colTerra, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Tactile_Wheelchair_Ramps", mesh: grp.index }));
  }

  // 3. StoneTrim_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("StoneTrim_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "beet_driveway_aprons");
    const mbStone = grp.addPrimitive(matStucco, "beet_stone_borders");
    for (const [dx, dz, dir] of [[-19, 19.6, 1], [15, 19.6, 1], [-15, -19.6, -1], [19, -19.6, -1]]) {
      mbConc.addFlatQuad([dx - 2.6, 0.04, dz + dir * 1.5], [dx + 2.6, 0.04, dz + dir * 1.5], [dx + 2.6, 0.168, dz - dir * 1.3], [dx - 2.6, 0.168, dz - dir * 1.3], colWhite, { groundY: 0.0 });
      for (const sx of [-2.85, 2.85]) mbStone.addBox(dx + sx, 0.17, dz, 0.42, 0.03, 2.9, colSand, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "StoneTrim_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_Jacaranda_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_Jacaranda_TreePits");
    const mbStone = grp.addPrimitive(matConc, "beet_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "beet_jacarandas");
    const pits = [
      [-28, 19.4], [-18, 19.4], [-8, 19.4], [2, 19.4], [12, 19.4], [26, 19.4],
      [-28, -19.4], [-16, -19.4], [-4, -19.4], [6, -19.4], [16, -19.4], [28, -19.4],
      [-31.4, -8], [-31.4, 8], [31.4, -8], [31.4, 8],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.78, 1.04, 0.14, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.1, 8.4 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJacaranda : colJade, {
        seed: 4000 + i * 37,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Jacaranda_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Patria_Corner_Block
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Patria_Corner_Block");
    const mbSt = grp.addPrimitive(matStucco, "beet_corner_apartments");
    const mbGlass = grp.addPrimitive(matGlass, "beet_windows");
    const mbSteel = grp.addPrimitive(matSteel, "beet_balconies");
    const vols = [
      { cx: -21.5, w: 15.5, d: 29.0, h: 11.2, floors: 3, col: colCream, whiteRoof: true },
      { cx: -5.0, w: 16.0, d: 30.0, h: 14.8, floors: 4, col: colSand, whiteRoof: true },
      { cx: 11.5, w: 15.5, d: 29.0, h: 8.0, floors: 2, col: colTerra, whiteRoof: false },
      { cx: 25.0, w: 11.0, d: 28.0, h: 11.4, floors: 3, col: colWhite, whiteRoof: true },
    ];
    for (const v of vols) {
      roofs.push({ cx: v.cx, cz: 0, w: v.w, d: v.d, y: 0.16 + v.h, whiteRoof: v.whiteRoof });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, 0, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      const bays = Math.max(2, Math.floor(v.w / 4.2));
      for (const sz of [-1, 1]) {
        const fz = sz * (v.d * 0.5);
        mbGlass.addBox(v.cx, 2.0, fz + sz * 0.06, v.w - 2.4, 3.2, 0.12, colDark, { groundY: 0.16 });
        for (let f = 1; f < v.floors; f++) {
          const fy = 0.16 + f * 3.5;
          for (let i = 0; i < bays; i++) {
            const wx = v.cx - v.w * 0.5 + (i + 0.5) * (v.w / bays);
            mbGlass.addBox(wx, fy + 1.4, fz + sz * 0.04, 2.4, 2.0, 0.10, colDark, { groundY: fy });
            mbSt.addBox(wx, fy + 0.26, fz + sz * 0.44, 2.8, 0.22, 0.88, colWhite, { groundY: fy });
            mbSteel.addTube([[wx - 1.3, fy + 1.18, fz + sz * 0.84], [wx + 1.3, fy + 1.18, fz + sz * 0.84]], 0.030, 6, colDark, { groundY: fy });
            for (let p = -3; p <= 3; p++) mbSteel.addCylinder(wx + p * 0.38, fy + 0.36, fz + sz * 0.84, 0.015, 0.015, 0.82, 5, colDark, { groundY: fy });
          }
        }
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Patria_Corner_Block", mesh: grp.index }));
  }

  // 6. Terracotta_White_Azoteas
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "beet_azotea_coats");
    const mbWall = grp.addPrimitive(matStucco, "beet_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_Skylights_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Skylights_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "beet_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "beet_skylights");
    const mbPoly = grp.addPrimitive(matStucco, "beet_tinacos");
    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      for (let i = 0; i < 4; i++) {
        const px = r.cx - r.w * 0.32 + i * 2.1;
        mbSteel.addFlatQuad([px - 0.85, r.y + 0.32, -2.5], [px + 0.85, r.y + 0.32, -2.5], [px + 0.85, r.y + 0.92, -4.3], [px - 0.85, r.y + 0.92, -4.3], colDark, { groundY: r.y });
        mbSteel.addCylinder(px, r.y + 0.04, -4.2, 0.028, 0.028, 0.88, 8, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, 4.4, [[1.35, 0.0], [0.90, 0.45], [0.0, 0.78]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx - 2.0, r.y + 0.48, 9.4, 1.4, 0.85, 1.0, colWhite, { groundY: r.y });
      mbPoly.addLathe(r.cx + 2.2, r.y + 0.08, 9.4, [[0.50, 0.0], [0.54, 0.35], [0.48, 0.58], [0.54, 0.88], [0.22, 1.25], [0.0, 1.28]], 22, idx % 2 === 0 ? colDark : colSand, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_Skylights_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "JardinesVallarta_Beethoven_Root", children: childNodes, isRoot: true, extras: { shardId: "C40", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C40", title: "Jardines Vallarta Bloque Poniente Av. Patria y Beethoven", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C40_jardines_vallarta_patria_beethoven_bloque.glb", builderScript: "build_C40.mjs",
    lat: 20.67435, lon: -103.42145, catedralOffsetM: [-7688.2, 0.0, 262.4], yawDeg: 102.0,
    dimensionsM: { widthX: 68.0, heightY: 16.0, depthZ: 44.0 }, uiAccentHex: "#2D6A4F",
    parts: ["JardinesVallarta_Beethoven_Root", "Banquetas_016m_Beveled_Curbs", "Tactile_Wheelchair_Ramps", "StoneTrim_Driveway_Aprons", "OffAsphalt_Jacaranda_TreePits", "MultiVolume_Patria_Corner_Block", "Terracotta_White_Azoteas", "Rooftop_Solar_Skylights_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C40_jardines_vallarta_patria_beethoven_bloque.glb:", JSON.stringify(stats));
}

buildJardinesVallartaBeethoven();
