#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C53 — Calle George Bizet y Av. Miguel Ángel Esquina Comercial
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C53_george_bizet_miguel_angel_esquina_comercial.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildGeorgeBizetCorner() {
  const scene = new GltfSceneBuilder("C53_George_Bizet_Miguel_Angel_Esquina");

  const matConc = scene.addMaterial("Banqueta_Bizet_RV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Estuco_Esquina_Bizet", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matAzotea = scene.addMaterial("Azoteas_Bizet_RV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Herreria_Solares_Bizet", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Esquina_Bizet", { baseColorFactor: [0.30, 0.28, 0.26, 1], metallicFactor: 0.22, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Bizet_RV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Rotulos_Farmacia_Cafe_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCream = hexToLinear("#E7DBC9");
  const colSand = hexToLinear("#CCAD8B");
  const colTerra = hexToLinear("#B3623E");
  const colWhite = hexToLinear("#F2EFE9");
  const colDark = hexToLinear("#403D3A");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#46825A");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. Banquetas_016m_Beveled_Curbs
  {
    const grp = scene.createMeshGroup("Banquetas_016m_Beveled_Curbs");
    const mb = grp.addPrimitive(matConc, "bizet_banquetas_016m");
    mb.addBox(0, 0.02, 0, 64.0, 0.04, 42.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 62.2, 0.16, 40.2, colCream, { groundY: 0.0 });
    for (const sz of [-20.22, 20.22]) mb.addBox(0, 0.082, sz, 62.6, 0.165, 0.24, colWhite, { groundY: 0.0 });
    for (const sx of [-31.22, 31.22]) mb.addBox(sx, 0.082, 0, 0.24, 0.165, 40.6, colWhite, { groundY: 0.0 });
    for (let x = -28; x <= 28; x += 2.0) {
      mb.addBox(x, 0.164, 18.2, 0.03, 0.01, 3.4, colDark, { groundY: 0.16 });
      mb.addBox(x, 0.164, -18.2, 0.03, 0.01, 3.4, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Banquetas_016m_Beveled_Curbs", mesh: grp.index }));
  }

  // 2. Chamfered_Wheelchair_Ramps
  {
    const grp = scene.createMeshGroup("Chamfered_Wheelchair_Ramps");
    const mbConc = grp.addPrimitive(matConc, "bizet_ada_ramps");
    const mbTact = grp.addPrimitive(matGlow, "bizet_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 30.2, cz = sz * 19.2, yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colAmber, { yaw, groundY: 0.16, aoStrength: 0.08 });
        for (let i = 0; i < 6; i++) mbTact.addCylinder(cx - sx * 0.35 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.35, 0.030, 0.024, 0.015, 8, colOrange, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Chamfered_Wheelchair_Ramps", mesh: grp.index }));
  }

  // 3. Recessed_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "bizet_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "bizet_drain_grates");
    for (const [dx, dz, dir] of [[-18, 18.8, 1], [12, 18.8, 1], [-14, -18.8, -1], [16, -18.8, -1]]) {
      mbConc.addFlatQuad([dx - 2.6, 0.04, dz + dir * 1.4], [dx + 2.6, 0.04, dz + dir * 1.4], [dx + 2.6, 0.168, dz - dir * 1.2], [dx - 2.6, 0.168, dz - dir * 1.2], colWhite, { groundY: 0.0 });
      for (let g = -5; g <= 5; g++) mbSteel.addBox(dx + g * 0.42, 0.168, dz - dir * 1.35, 0.18, 0.02, 0.34, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits (16 Lush Real Vallarta sidewalk tree pits!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits");
    const mbStone = grp.addPrimitive(matConc, "bizet_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "bizet_sidewalk_trees");
    const pits = [
      [-26, 18.6], [-14, 18.6], [-4, 18.6], [6, 18.6], [18, 18.6], [26, 18.6],
      [-26, -18.6], [-14, -18.6], [-2, -18.6], [8, -18.6], [18, -18.6], [26, -18.6],
      [-29.6, -7], [-29.6, 7], [29.6, -7], [29.6, 7],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.76, 1.02, 0.14, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.0, 8.0 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 5300 + i * 31,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Corner_Retail (Chamfered corner pharmacy/café + 3 apartment/shop blocks!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Corner_Retail");
    const mbSt = grp.addPrimitive(matStucco, "bizet_corner_retail_volumes");
    const mbGlass = grp.addPrimitive(matGlass, "bizet_shopfront_glass");
    const mbSteel = grp.addPrimitive(matSteel, "bizet_balconies_and_canopies");
    const mbGlow = grp.addPrimitive(matGlow, "bizet_corner_marquee_signs");

    const vols = [
      { cx: -19.5, w: 16.0, d: 28.0, h: 10.6, floors: 3, col: colCream, whiteRoof: true },
      { cx: -1.5, w: 18.0, d: 29.0, h: 13.6, floors: 4, col: colSand, whiteRoof: true },
      { cx: 18.0, w: 18.0, d: 28.0, h: 10.4, floors: 3, col: colTerra, whiteRoof: false },
    ];
    for (const v of vols) {
      roofs.push({ cx: v.cx, cz: 0, w: v.w, d: v.d, y: 0.16 + v.h, whiteRoof: v.whiteRoof });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, 0, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      const bays = Math.floor(v.w / 4.2);
      for (const sz of [-1, 1]) {
        const fz = sz * (v.d * 0.5);
        for (let i = 0; i < bays; i++) {
          const wx = v.cx - v.w * 0.5 + (i + 0.5) * (v.w / bays);
          mbGlass.addBox(wx, 2.0, fz + sz * 0.06, 3.2, 3.2, 0.12, colDark, { groundY: 0.16 });
          mbSteel.addBox(wx, 3.85, fz + sz * 0.72, 3.6, 0.22, 1.4, colDark, { groundY: 3.5 });
        }
        mbGlow.addBox(v.cx, 4.25, fz + sz * 0.22, v.w * 0.60, 0.52, 0.14, colOrange, { groundY: 3.8, aoStrength: 0.04 });
        for (let f = 1; f < v.floors; f++) {
          const fy = 0.16 + f * 3.3;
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
    // Chamfered SE corner café & pharmacy entry tower accent (X = +26, Z = +13)
    mbSt.addBox(25.2, 5.4, 12.2, 6.2, 10.4, 6.2, colWhite, { yaw: Math.PI * 0.25, groundY: 0.16 });
    mbGlow.addBox(26.5, 4.25, 13.5, 4.6, 0.65, 0.18, colAmber, { yaw: Math.PI * 0.25, groundY: 3.8, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "MultiVolume_Corner_Retail", mesh: grp.index }));
  }

  // 6. Terracotta_White_Azoteas
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "bizet_waterproof_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "bizet_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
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
    const mbSteel = grp.addPrimitive(matSteel, "bizet_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "bizet_rooftop_skylights");
    const mbPoly = grp.addPrimitive(matStucco, "bizet_rooftop_tinacos");
    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      for (let row = 0; row < 2; row++) {
        const rz = -5.5 + row * 4.5;
        for (let i = 0; i < 6; i++) {
          const px = r.cx - r.w * 0.38 + (r.w * 0.76 * i) / 5;
          mbSteel.addFlatQuad([px - 0.80, r.y + 0.32, rz + 0.9], [px + 0.80, r.y + 0.32, rz + 0.9], [px + 0.80, r.y + 0.92, rz - 0.9], [px - 0.80, r.y + 0.92, rz - 0.9], colDark, { groundY: r.y });
          mbSteel.addCylinder(px, r.y + 0.04, rz - 0.8, 0.028, 0.028, 0.88, 8, colSand, { groundY: r.y });
        }
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, 5.2, [[1.45, 0.0], [0.95, 0.48], [0.0, 0.82]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx - 2.4, r.y + 0.48, 9.2, 1.8, 0.88, 1.2, colWhite, { groundY: r.y });
      mbPoly.addLathe(r.cx + 2.8, r.y + 0.08, 9.2, [[0.50, 0.0], [0.54, 0.35], [0.48, 0.58], [0.54, 0.88], [0.22, 1.25], [0.0, 1.28]], 22, idx % 2 === 0 ? colDark : colSand, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_Solar_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "GeorgeBizet_MiguelAngel_Root", children: childNodes, isRoot: true, extras: { shardId: "C53", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C53", title: "Calle George Bizet y Av. Miguel Angel Esquina Comercial", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C53_george_bizet_miguel_angel_esquina_comercial.glb", builderScript: "build_C53.mjs",
    lat: 20.67115, lon: -103.42585, catedralOffsetM: [-8145.7, 0.0, 616.7], yawDeg: 14.5,
    dimensionsM: { widthX: 64.0, heightY: 14.5, depthZ: 42.0 }, uiAccentHex: "#FFB74D",
    parts: ["GeorgeBizet_MiguelAngel_Root", "Banquetas_016m_Beveled_Curbs", "Chamfered_Wheelchair_Ramps", "Recessed_Driveway_Aprons", "OffAsphalt_TreePits", "MultiVolume_Corner_Retail", "Terracotta_White_Azoteas", "Rooftop_Skylights_Solar_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C53_george_bizet_miguel_angel_esquina_comercial.glb:", JSON.stringify(stats));
}

buildGeorgeBizetCorner();
