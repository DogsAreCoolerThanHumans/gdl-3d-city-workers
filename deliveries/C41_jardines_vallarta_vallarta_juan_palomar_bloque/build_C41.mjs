#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C41 — Jardines Vallarta Bloque Norte Av. Vallarta y Juan Palomar
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C41_jardines_vallarta_vallarta_juan_palomar_bloque.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildJardinesVallartaPalomar() {
  const scene = new GltfSceneBuilder("C41_Jardines_Vallarta_Palomar_Bloque");

  const matConc = scene.addMaterial("Banqueta_Palomar_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Oficinas_Palomar_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.74 });
  const matAzotea = scene.addMaterial("Azoteas_Blancas_Palomar", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.66 });
  const matSteel = scene.addMaterial("Acero_Solares_Palomar", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Oficinas_Palomar", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Palomar_JV", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesinas_Palomar_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.56, 0.12] });

  const colIvory = hexToLinear("#EBE3D6");
  const colSand = hexToLinear("#D2BC9F");
  const colTerra = hexToLinear("#B86742");
  const colWhite = hexToLinear("#F5F2EC");
  const colDark = hexToLinear("#3A3735");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 72 x 46 m (-36..+36 X, -23..+23 Z), heightY ~19.2 m

  // 1. Banquetas_016m_Beveled_Curbs
  {
    const grp = scene.createMeshGroup("Banquetas_016m_Beveled_Curbs");
    const mb = grp.addPrimitive(matConc, "palomar_banquetas_016m");
    mb.addBox(0, 0.02, 0, 72.0, 0.04, 46.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 70.2, 0.16, 44.2, colIvory, { groundY: 0.0 });
    for (const sz of [-22.22, 22.22]) mb.addBox(0, 0.082, sz, 70.6, 0.165, 0.26, colWhite, { groundY: 0.0 });
    for (const sx of [-35.22, 35.22]) mb.addBox(sx, 0.082, 0, 0.26, 0.165, 44.6, colWhite, { groundY: 0.0 });
    for (let x = -32; x <= 32; x += 2.5) {
      mb.addBox(x, 0.164, 20.0, 0.03, 0.01, 4.0, colDark, { groundY: 0.16 });
      mb.addBox(x, 0.164, -20.0, 0.03, 0.01, 4.0, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Banquetas_016m_Beveled_Curbs", mesh: grp.index }));
  }

  // 2. Wheelchair_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "palomar_ada_ramps");
    const mbTact = grp.addPrimitive(matGlow, "palomar_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 34.0, cz = sz * 21.0, yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colAmber, { yaw, groundY: 0.16, aoStrength: 0.08 });
        for (let i = 0; i < 6; i++) mbTact.addCylinder(cx - sx * 0.35 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.35, 0.030, 0.024, 0.015, 8, colOrange, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Corner_Ramps", mesh: grp.index }));
  }

  // 3. Commercial_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Commercial_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "palomar_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "palomar_drain_grates");
    for (const [dx, dz, dir] of [[-20, 20.6, 1], [16, 20.6, 1], [-16, -20.6, -1], [20, -20.6, -1]]) {
      mbConc.addFlatQuad([dx - 3.0, 0.04, dz + dir * 1.5], [dx + 3.0, 0.04, dz + dir * 1.5], [dx + 3.0, 0.168, dz - dir * 1.3], [dx - 3.0, 0.168, dz - dir * 1.3], colWhite, { groundY: 0.0 });
      for (let g = -6; g <= 6; g++) mbSteel.addBox(dx + g * 0.44, 0.168, dz - dir * 1.45, 0.20, 0.02, 0.36, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Commercial_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits (18 Lush off-asphalt sidewalk tree pits!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits");
    const mbStone = grp.addPrimitive(matConc, "palomar_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "palomar_sidewalk_trees");
    const pits = [
      [-30, 20.4], [-12, 20.4], [-2, 20.4], [8, 20.4], [24, 20.4], [30, 20.4],
      [-30, -20.4], [-22, -20.4], [-8, -20.4], [2, -20.4], [12, -20.4], [30, -20.4],
      [-33.4, -10], [-33.4, 0], [-33.4, 10], [33.4, -10], [33.4, 0], [33.4, 10],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.78, 1.04, 0.14, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.0, 8.4 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 4100 + i * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_OfficeRetail_Corner (3-to-5-story office/retail volumes + recessed arcades!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_OfficeRetail_Corner");
    const mbSt = grp.addPrimitive(matStucco, "palomar_office_retail");
    const mbGlass = grp.addPrimitive(matGlass, "palomar_curtain_glass");
    const mbSteel = grp.addPrimitive(matSteel, "palomar_mullions_louvers");
    const mbGlow = grp.addPrimitive(matGlow, "palomar_warm_marquees");

    const vols = [
      { cx: -21.5, w: 20.0, d: 31.0, h: 14.5, col: colIvory },
      { cx: 0.5, w: 21.0, d: 32.0, h: 18.2, col: colSand },
      { cx: 22.0, w: 19.0, d: 31.0, h: 11.4, col: colTerra },
    ];
    for (const v of vols) {
      roofs.push({ cx: v.cx, cz: 0, w: v.w, d: v.d, y: 0.16 + v.h });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, 0, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      mbSt.addArcadeRow(v.cx, 0.16, v.d * 0.5 + 0.1, Math.floor(v.w / 4.8), 4.6, 4.6, 1.15, 0.62, colWhite, { segs: 12, groundY: 0.16 });
      mbSt.addCorniceProfile(v.cx, 0.16 + v.h - 0.35, 0, 0, 0.72, null, colWhite, { wrapRect: [v.w + 0.4, v.d + 0.4], height: 0.78, groundY: v.h });
      for (const sz of [-1, 1]) {
        const fz = sz * (v.d * 0.5);
        mbGlass.addBox(v.cx, 0.16 + v.h * 0.55, fz + sz * 0.08, v.w - 2.4, v.h - 5.2, 0.16, colDark, { groundY: 4.5 });
        const bays = Math.floor(v.w / 3.2);
        for (let i = 0; i <= bays; i++) {
          const mx = v.cx - (v.w - 2.4) * 0.5 + ((v.w - 2.4) * i) / bays;
          mbSteel.addBox(mx, 0.16 + v.h * 0.55, fz + sz * 0.16, 0.18, v.h - 5.0, 0.30, colDark, { groundY: 4.5 });
        }
        mbGlow.addBox(v.cx, 5.1, fz + sz * 0.24, v.w * 0.62, 0.48, 0.16, colOrange, { groundY: 4.5, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_OfficeRetail_Corner", mesh: grp.index }));
  }

  // 6. White_Waterproof_Azoteas
  {
    const grp = scene.createMeshGroup("White_Waterproof_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "palomar_white_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "palomar_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colWhite, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "White_Waterproof_Azoteas", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_HVAC_Skylights
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_HVAC_Skylights");
    const mbSteel = grp.addPrimitive(matSteel, "palomar_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "palomar_rooftop_skylights");
    for (const r of roofs) {
      for (let row = 0; row < 2; row++) {
        const rz = -7.5 + row * 4.6;
        for (let i = 0; i < 6; i++) {
          const px = r.cx - r.w * 0.38 + (r.w * 0.76 * i) / 5;
          mbSteel.addFlatQuad([px - 0.80, r.y + 0.32, rz + 0.9], [px + 0.80, r.y + 0.32, rz + 0.9], [px + 0.80, r.y + 0.92, rz - 0.9], [px - 0.80, r.y + 0.92, rz - 0.9], colDark, { groundY: r.y });
          mbSteel.addCylinder(px, r.y + 0.04, rz - 0.8, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
        }
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, 3.8, [[1.65, 0.0], [1.10, 0.52], [0.0, 0.90]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx, r.y + 0.62, 10.2, 5.4, 1.15, 3.2, colSand, { groundY: r.y });
      for (const hx of [-1.4, 1.4]) {
        mbSteel.addBox(r.cx + hx, r.y + 0.54, 10.2, 2.0, 0.98, 1.6, colWhite, { groundY: r.y });
        mbSteel.addRing(r.cx + hx, r.y + 1.06, 10.2, 0.32, 0.44, 0.06, 16, colDark, { groundY: r.y + 0.9 });
      }
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_HVAC_Skylights", mesh: grp.index }));
  }

  scene.addNode({ name: "JardinesVallarta_Palomar_Root", children: childNodes, isRoot: true, extras: { shardId: "C41", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C41", title: "Jardines Vallarta Bloque Norte Av. Vallarta y Juan Palomar", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C41_jardines_vallarta_vallarta_juan_palomar_bloque.glb", builderScript: "build_C41.mjs",
    lat: 20.67915, lon: -103.41885, catedralOffsetM: [-7417.9, 0.0, -269.0], yawDeg: 92.0,
    dimensionsM: { widthX: 72.0, heightY: 19.5, depthZ: 46.0 }, uiAccentHex: "#FF6B00",
    parts: ["JardinesVallarta_Palomar_Root", "Banquetas_016m_Beveled_Curbs", "Wheelchair_Corner_Ramps", "Commercial_Driveway_Aprons", "OffAsphalt_TreePits", "MultiVolume_OfficeRetail_Corner", "White_Waterproof_Azoteas", "Rooftop_Solar_HVAC_Skylights"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C41_jardines_vallarta_vallarta_juan_palomar_bloque.glb:", JSON.stringify(stats));
}

buildJardinesVallartaPalomar();
