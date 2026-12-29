#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C51 — Calle Ingres y Rembrandt Bloque Sur Real Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C51_ingres_rembrandt_bloque_sur_real_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildIngresRembrandt() {
  const scene = new GltfSceneBuilder("C51_Ingres_Rembrandt_Bloque_Sur");

  const matConcrete = scene.addMaterial("Banqueta_Ingres_RV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Casas_Ingres", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matAzotea = scene.addMaterial("Azoteas_Ingres_RV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Herreria_Solares_Ingres", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Ventanas_Ingres", { baseColorFactor: [0.30, 0.28, 0.26, 1], metallicFactor: 0.22, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Jacarandas_Ficus_Ingres", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });

  const colCream = hexToLinear("#E9DFCE");
  const colSand = hexToLinear("#D1B592");
  const colTerra = hexToLinear("#B2613F");
  const colWhite = hexToLinear("#F1EEE8");
  const colDark = hexToLinear("#45423E");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colJacaranda = hexToLinear("#8B5E99");
  const colTactile = hexToLinear("#E8B03C");

  const childNodes = [];
  // Dimensions: 64 x 40 m (-32..+32 X, -20..+20 Z), heightY ~13.2 m

  // 1. Raised_Banquetas_016m_Curbs
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Curbs");
    const mb = grp.addPrimitive(matConcrete, "ingres_banquetas_016m");
    mb.addBox(0, 0.02, 0, 64.0, 0.04, 40.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 62.2, 0.16, 38.2, colCream, { groundY: 0.0 });
    for (const sz of [-19.22, 19.22]) mb.addBox(0, 0.082, sz, 62.6, 0.165, 0.24, colWhite, { groundY: 0.0 });
    for (const sx of [-31.22, 31.22]) mb.addBox(sx, 0.082, 0, 0.24, 0.165, 38.6, colWhite, { groundY: 0.0 });
    for (let x = -28; x <= 28; x += 2.0) {
      mb.addBox(x, 0.164, 17.4, 0.03, 0.01, 3.2, colDark, { groundY: 0.16 });
      mb.addBox(x, 0.164, -17.4, 0.03, 0.01, 3.2, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // 2. Tactile_Wheelchair_Ramps
  {
    const grp = scene.createMeshGroup("Tactile_Wheelchair_Ramps");
    const mbConc = grp.addPrimitive(matConcrete, "ingres_ada_ramps");
    const mbTact = grp.addPrimitive(matSteel, "ingres_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 30.2, cz = sz * 18.2;
        const yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colTactile, { yaw, groundY: 0.16 });
        for (let i = 0; i < 6; i++) mbTact.addCylinder(cx - sx * 0.35 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.35, 0.030, 0.024, 0.015, 8, colTerra, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Tactile_Wheelchair_Ramps", mesh: grp.index }));
  }

  // 3. Sloped_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Sloped_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConcrete, "ingres_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "ingres_drain_grates");
    for (const [dx, dz, dir] of [[-18, 17.8, 1], [14, 17.8, 1], [-14, -17.8, -1], [18, -17.8, -1]]) {
      mbConc.addFlatQuad([dx - 2.5, 0.04, dz + dir * 1.4], [dx + 2.5, 0.04, dz + dir * 1.4], [dx + 2.5, 0.168, dz - dir * 1.2], [dx - 2.5, 0.168, dz - dir * 1.2], colWhite, { groundY: 0.0 });
      for (let g = -5; g <= 5; g++) mbSteel.addBox(dx + g * 0.42, 0.168, dz - dir * 1.35, 0.18, 0.02, 0.34, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Sloped_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits (16 Off-asphalt jacaranda & ficus sidewalk tree pits!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits");
    const mbStone = grp.addPrimitive(matConcrete, "ingres_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "ingres_jacarandas_ficus");
    const pits = [
      [-26, 17.6], [-16, 17.6], [-6, 17.6], [4, 17.6], [14, 17.6], [24, 17.6],
      [-26, -17.6], [-14, -17.6], [-2, -17.6], [8, -17.6], [18, -17.6], [26, -17.6],
      [-29.6, -7], [-29.6, 7], [29.6, -7], [29.6, 7],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.75, 1.0, 0.14, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.0, 7.8 + (i % 3) * 0.8, colDark, i % 3 === 0 ? colJacaranda : i % 2 === 0 ? colJade : colJadeLight, {
        seed: 5100 + i * 37,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Neighborhood_Block (4 Stepped 2-to-3 story residential masonry houses!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Neighborhood_Block");
    const mbSt = grp.addPrimitive(matStucco, "ingres_neighborhood_houses");
    const mbGlass = grp.addPrimitive(matGlass, "ingres_house_windows");
    const mbSteel = grp.addPrimitive(matSteel, "ingres_balconies_and_gates");
    const houses = [
      { cx: -20.5, w: 14.0, d: 26.0, h: 10.2, floors: 3, col: colCream },
      { cx: -5.5, w: 14.5, d: 27.0, h: 7.2, floors: 2, col: colTerra },
      { cx: 9.5, w: 14.0, d: 26.0, h: 10.6, floors: 3, col: colSand },
      { cx: 22.5, w: 10.5, d: 25.0, h: 7.4, floors: 2, col: colWhite },
    ];
    for (const h of houses) {
      roofs.push({ cx: h.cx, cz: 0, w: h.w, d: h.d, y: 0.16 + h.h, isTerra: h.col === colTerra });
      mbSt.addBox(h.cx, 0.16 + h.h * 0.5, 0, h.w, h.h, h.d, h.col, { groundY: 0.16 });
      const bays = Math.max(2, Math.floor(h.w / 4.2));
      for (const sz of [-1, 1]) {
        const fz = sz * (h.d * 0.5);
        mbSteel.addBox(h.cx - 1.6, 1.5, fz + sz * 0.06, 4.2, 2.7, 0.10, colDark, { groundY: 0.16 });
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
    childNodes.push(scene.addNode({ name: "MultiVolume_Neighborhood_Block", mesh: grp.index }));
  }

  // 6. Terracotta_White_Azoteas
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "ingres_azotea_coats");
    const mbWall = grp.addPrimitive(matStucco, "ingres_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.isTerra ? colTerra : colWhite, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas", mesh: grp.index }));
  }

  // 7. Rooftop_Skylights_Solar_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_Solar_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "ingres_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "ingres_rooftop_skylights");
    const mbPoly = grp.addPrimitive(matStucco, "ingres_tinacos");
    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      // Evacuated-tube solar water heater + 6 PV panels + skylight + tinaco on every residential azotea!
      mbSteel.addTube([[r.cx - 1.0, r.y + 1.25, -6.5], [r.cx + 1.0, r.y + 1.25, -6.5]], 0.22, 18, colWhite, { groundY: r.y });
      for (let t = 0; t < 12; t++) {
        const tx = r.cx - 0.85 + (1.70 * t) / 11;
        mbSteel.addTube([[tx, r.y + 1.12, -6.4], [tx, r.y + 0.22, -4.8]], 0.025, 8, colDark, { groundY: r.y });
      }
      for (let i = 0; i < 4; i++) {
        const px = r.cx - r.w * 0.32 + i * 2.1;
        mbSteel.addFlatQuad([px - 0.85, r.y + 0.32, 1.8], [px + 0.85, r.y + 0.32, 1.8], [px + 0.85, r.y + 0.92, 0.0], [px - 0.85, r.y + 0.92, 0.0], colDark, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, 6.2, [[1.35, 0.0], [0.90, 0.45], [0.0, 0.78]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbPoly.addLathe(r.cx + 2.2, r.y + 0.08, 9.2, [[0.50, 0.0], [0.54, 0.35], [0.48, 0.58], [0.54, 0.88], [0.22, 1.25], [0.0, 1.28]], 22, idx % 2 === 0 ? colDark : colSand, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_Solar_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "Ingres_Rembrandt_Root", children: childNodes, isRoot: true, extras: { shardId: "C51", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C51", title: "Calle Ingres y Rembrandt Bloque Sur Real Vallarta", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C51_ingres_rembrandt_bloque_sur_real_vallarta.glb", builderScript: "build_C51.mjs",
    lat: 20.67145, lon: -103.42785, catedralOffsetM: [-8353.6, 0.0, 583.5], yawDeg: 14.5,
    dimensionsM: { widthX: 64.0, heightY: 13.5, depthZ: 40.0 }, uiAccentHex: "#D8914E",
    parts: ["Ingres_Rembrandt_Root", "Raised_Banquetas_016m_Curbs", "Tactile_Wheelchair_Ramps", "Sloped_Driveway_Aprons", "OffAsphalt_TreePits", "MultiVolume_Neighborhood_Block", "Terracotta_White_Azoteas", "Rooftop_Skylights_Solar_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C51_ingres_rembrandt_bloque_sur_real_vallarta.glb:", JSON.stringify(stats));
}

buildIngresRembrandt();
