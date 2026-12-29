#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C29 — Av. Sebastián Bach Esquina Velázquez Bloque Poniente
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C29_av_sebastian_bach_esquina_velazquez_poniente.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildBachVelazquezPoniente() {
  const scene = new GltfSceneBuilder("C29_Av_Sebastian_Bach_Velazquez_Poniente");

  const matConc = scene.addMaterial("Banqueta_BachVelazquez", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Townhouses_BV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matAzotea = scene.addMaterial("Azoteas_BachVelazquez", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Celosias_Solares_BV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Townhouses_BV", { baseColorFactor: [0.30, 0.28, 0.26, 1], metallicFactor: 0.22, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_BachVelazquez", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });

  const colCream = hexToLinear("#E7DAC6");
  const colSand = hexToLinear("#C9A882");
  const colTerra = hexToLinear("#AD5D3B");
  const colWhite = hexToLinear("#F0EDE6");
  const colDark = hexToLinear("#45413D");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colTactile = hexToLinear("#E8B03C");

  const childNodes = [];

  // 1. Raised_Banquetas_016m_Curbs
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "bv_banquetas_016m");
    mb.addBox(0, 0.02, 0, 66.0, 0.04, 40.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 64.2, 0.16, 38.2, colCream, { groundY: 0.0 });
    for (const sz of [-19.22, 19.22]) mb.addBox(0, 0.082, sz, 64.6, 0.165, 0.24, colWhite, { groundY: 0.0 });
    for (const sx of [-32.22, 32.22]) mb.addBox(sx, 0.082, 0, 0.24, 0.165, 38.6, colWhite, { groundY: 0.0 });
    for (let x = -30; x <= 30; x += 2.0) {
      mb.addBox(x, 0.164, 17.4, 0.03, 0.01, 3.2, colDark, { groundY: 0.16 });
      mb.addBox(x, 0.164, -17.4, 0.03, 0.01, 3.2, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // 2. Wheelchair_Ramps_Corner
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Corner");
    const mbConc = grp.addPrimitive(matConc, "bv_ada_ramps");
    const mbTact = grp.addPrimitive(matSteel, "bv_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 31.2, cz = sz * 18.2, yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colTactile, { yaw, groundY: 0.16 });
        for (let i = 0; i < 6; i++) mbTact.addCylinder(cx - sx * 0.35 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.35, 0.030, 0.024, 0.015, 8, colTerra, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Corner", mesh: grp.index }));
  }

  // 3. Garage_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Garage_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "bv_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "bv_drain_grates");
    for (const [dx, dz, dir] of [[-19, 17.8, 1], [15, 17.8, 1], [-15, -17.8, -1], [19, -17.8, -1]]) {
      mbConc.addFlatQuad([dx - 2.5, 0.04, dz + dir * 1.4], [dx + 2.5, 0.04, dz + dir * 1.4], [dx + 2.5, 0.168, dz - dir * 1.2], [dx - 2.5, 0.168, dz - dir * 1.2], colWhite, { groundY: 0.0 });
      for (let g = -5; g <= 5; g++) mbSteel.addBox(dx + g * 0.42, 0.168, dz - dir * 1.35, 0.18, 0.02, 0.34, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Garage_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_Sidewalk_TreePits (16 Off-asphalt Zapopan street trees!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_Sidewalk_TreePits");
    const mbStone = grp.addPrimitive(matConc, "bv_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "bv_sidewalk_trees");
    const pits = [
      [-27, 17.6], [-17, 17.6], [-7, 17.6], [3, 17.6], [13, 17.6], [25, 17.6],
      [-27, -17.6], [-15, -17.6], [-3, -17.6], [7, -17.6], [17, -17.6], [27, -17.6],
      [-30.4, -7], [-30.4, 7], [30.4, -7], [30.4, 7],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.76, 1.02, 0.14, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.0, 8.2 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 2900 + i * 37,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Sidewalk_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Townhouse_Corner (Townhouses + corner retail with louver balconies!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Townhouse_Corner");
    const mbSt = grp.addPrimitive(matStucco, "bv_townhouses_corner");
    const mbGlass = grp.addPrimitive(matGlass, "bv_windows");
    const mbSteel = grp.addPrimitive(matSteel, "bv_louver_balconies");
    const vols = [
      { cx: -21.0, w: 14.5, d: 26.0, h: 10.6, floors: 3, col: colCream, whiteRoof: true },
      { cx: -5.5, w: 15.0, d: 27.0, h: 13.0, floors: 4, col: colSand, whiteRoof: true },
      { cx: 10.0, w: 14.5, d: 26.0, h: 7.4, floors: 2, col: colTerra, whiteRoof: false },
      { cx: 23.5, w: 11.5, d: 25.0, h: 10.2, floors: 3, col: colWhite, whiteRoof: true },
    ];
    for (const v of vols) {
      roofs.push({ cx: v.cx, cz: 0, w: v.w, d: v.d, y: 0.16 + v.h, whiteRoof: v.whiteRoof });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, 0, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      const bays = Math.max(2, Math.floor(v.w / 4.2));
      for (const sz of [-1, 1]) {
        const fz = sz * (v.d * 0.5);
        mbSteel.addBox(v.cx - 1.6, 1.5, fz + sz * 0.06, 4.4, 2.7, 0.10, colDark, { groundY: 0.16 });
        mbGlass.addBox(v.cx + 2.6, 1.8, fz + sz * 0.04, 2.4, 2.9, 0.10, colDark, { groundY: 0.16 });
        for (let f = 1; f < v.floors; f++) {
          const fy = 0.16 + f * 3.2;
          for (let i = 0; i < bays; i++) {
            const wx = v.cx - v.w * 0.5 + (i + 0.5) * (v.w / bays);
            mbGlass.addBox(wx, fy + 1.4, fz + sz * 0.04, 2.3, 1.95, 0.10, colDark, { groundY: fy });
            mbSt.addBox(wx, fy + 0.26, fz + sz * 0.44, 2.7, 0.22, 0.88, colWhite, { groundY: fy });
            // Vertical architectural privacy louver slats beside each balcony
            for (let p = -3; p <= 3; p++) mbSteel.addBox(wx + p * 0.38, fy + 0.82, fz + sz * 0.84, 0.05, 1.05, 0.12, colDark, { groundY: fy });
          }
        }
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Townhouse_Corner", mesh: grp.index }));
  }

  // 6. Azoteas_Terracotta_White_Coats
  {
    const grp = scene.createMeshGroup("Azoteas_Terracotta_White_Coats");
    const mbAz = grp.addPrimitive(matAzotea, "bv_waterproof_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "bv_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Azoteas_Terracotta_White_Coats", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_Skylights_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Skylights_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "bv_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "bv_rooftop_skylights");
    const mbPoly = grp.addPrimitive(matStucco, "bv_tinacos");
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

  scene.addNode({ name: "SebastianBach_Velazquez_Root", children: childNodes, isRoot: true, extras: { shardId: "C29", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C29", title: "Av. Sebastian Bach Esquina Velazquez Bloque Poniente", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C29_av_sebastian_bach_esquina_velazquez_poniente.glb", builderScript: "build_C29.mjs",
    lat: 20.67335, lon: -103.42715, catedralOffsetM: [-8280.8, 0.0, 373.1], yawDeg: 104.5,
    dimensionsM: { widthX: 66.0, heightY: 14.0, depthZ: 40.0 }, uiAccentHex: "#D8914E",
    parts: ["SebastianBach_Velazquez_Root", "Raised_Banquetas_016m_Curbs", "Wheelchair_Ramps_Corner", "Garage_Driveway_Aprons", "OffAsphalt_Sidewalk_TreePits", "MultiVolume_Townhouse_Corner", "Azoteas_Terracotta_White_Coats", "Rooftop_Solar_Skylights_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C29_av_sebastian_bach_esquina_velazquez_poniente.glb:", JSON.stringify(stats));
}

buildBachVelazquezPoniente();
