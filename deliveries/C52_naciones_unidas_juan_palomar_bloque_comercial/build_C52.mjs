#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C52 — Av. Naciones Unidas y Juan Palomar Bloque Comercial
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C52_naciones_unidas_juan_palomar_bloque_comercial.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildNacionesUnidasPalomar() {
  const scene = new GltfSceneBuilder("C52_Naciones_Unidas_Juan_Palomar_Bloque");

  const matConc = scene.addMaterial("Banqueta_NacionesUnidas", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Comercios_NacionesUnidas", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.74 });
  const matAzotea = scene.addMaterial("Azoteas_Blancas_NU", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.66 });
  const matSteel = scene.addMaterial("Acero_Solares_NU", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Comercial_NU", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_NacionesUnidas", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesinas_NU_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.56, 0.12] });

  const colIvory = hexToLinear("#EBE3D6");
  const colSand = hexToLinear("#D2B99C");
  const colTerra = hexToLinear("#B66541");
  const colWhite = hexToLinear("#F5F2EC");
  const colDark = hexToLinear("#3B3835");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 70 x 44 m (-35..+35 X, -22..+22 Z), heightY ~17.8 m

  // 1. Banquetas_016m_Beveled_Curbs
  {
    const grp = scene.createMeshGroup("Banquetas_016m_Beveled_Curbs");
    const mb = grp.addPrimitive(matConc, "nu_banquetas_016m");
    mb.addBox(0, 0.02, 0, 70.0, 0.04, 44.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 68.2, 0.16, 42.2, colIvory, { groundY: 0.0 });
    for (const sz of [-21.22, 21.22]) mb.addBox(0, 0.082, sz, 68.6, 0.165, 0.26, colWhite, { groundY: 0.0 });
    for (const sx of [-34.22, 34.22]) mb.addBox(sx, 0.082, 0, 0.26, 0.165, 42.6, colWhite, { groundY: 0.0 });
    for (let x = -30; x <= 30; x += 2.5) {
      mb.addBox(x, 0.164, 19.2, 0.03, 0.01, 3.8, colDark, { groundY: 0.16 });
      mb.addBox(x, 0.164, -19.2, 0.03, 0.01, 3.8, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Banquetas_016m_Beveled_Curbs", mesh: grp.index }));
  }

  // 2. Wheelchair_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "nu_ada_ramps");
    const mbTact = grp.addPrimitive(matGlow, "nu_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 33.0, cz = sz * 20.0, yaw = Math.atan2(sx, sz);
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
    const mbConc = grp.addPrimitive(matConc, "nu_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "nu_drain_grates");
    for (const [dx, dz, dir] of [[-18, 19.6, 1], [16, 19.6, 1], [-16, -19.6, -1], [18, -19.6, -1]]) {
      mbConc.addFlatQuad([dx - 2.8, 0.04, dz + dir * 1.5], [dx + 2.8, 0.04, dz + dir * 1.5], [dx + 2.8, 0.168, dz - dir * 1.3], [dx - 2.8, 0.168, dz - dir * 1.3], colWhite, { groundY: 0.0 });
      for (let g = -6; g <= 6; g++) mbSteel.addBox(dx + g * 0.42, 0.168, dz - dir * 1.45, 0.18, 0.02, 0.34, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Commercial_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits (18 Lush off-asphalt sidewalk tree pits!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits");
    const mbStone = grp.addPrimitive(matConc, "nu_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "nu_sidewalk_trees");
    const pits = [
      [-28, 19.4], [-10, 19.4], [-2, 19.4], [8, 19.4], [24, 19.4], [30, 19.4],
      [-28, -19.4], [-22, -19.4], [-8, -19.4], [2, -19.4], [10, -19.4], [28, -19.4],
      [-32.4, -9], [-32.4, 0], [-32.4, 9], [32.4, -9], [32.4, 0], [32.4, 9],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.78, 1.04, 0.14, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.0, 8.2 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 5200 + i * 31,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Glazed_Corner_Block
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Glazed_Corner_Block");
    const mbSt = grp.addPrimitive(matStucco, "nu_glazed_corner_block");
    const mbGlass = grp.addPrimitive(matGlass, "nu_curtain_glass");
    const mbSteel = grp.addPrimitive(matSteel, "nu_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "nu_marquees");

    const vols = [
      { cx: -20.5, w: 19.0, d: 29.0, h: 13.8, col: colIvory },
      { cx: 0.5, w: 20.0, d: 30.0, h: 16.8, col: colSand },
      { cx: 21.0, w: 18.0, d: 29.0, h: 10.6, col: colTerra },
    ];
    for (const v of vols) {
      roofs.push({ cx: v.cx, cz: 0, w: v.w, d: v.d, y: 0.16 + v.h });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, 0, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      mbSt.addCorniceProfile(v.cx, 0.16 + v.h - 0.35, 0, 0, 0.70, null, colWhite, { wrapRect: [v.w + 0.4, v.d + 0.4], height: 0.76, groundY: v.h });
      for (const sz of [-1, 1]) {
        const fz = sz * (v.d * 0.5);
        mbGlass.addBox(v.cx, 0.16 + v.h * 0.48, fz + sz * 0.08, v.w - 2.2, v.h - 2.0, 0.16, colDark, { groundY: 0.16 });
        const bays = Math.floor(v.w / 3.2);
        for (let i = 0; i <= bays; i++) {
          const mx = v.cx - (v.w - 2.2) * 0.5 + ((v.w - 2.2) * i) / bays;
          mbSteel.addBox(mx, 0.16 + v.h * 0.48, fz + sz * 0.16, 0.18, v.h - 1.8, 0.30, colDark, { groundY: 0.16 });
        }
        mbSteel.addBox(v.cx, 4.6, fz + sz * 1.4, v.w - 2.0, 0.30, 2.6, colDark, { groundY: 4.0 });
        mbGlow.addBox(v.cx, 4.9, fz + sz * 2.5, v.w * 0.58, 0.42, 0.14, colOrange, { groundY: 4.2, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Glazed_Corner_Block", mesh: grp.index }));
  }

  // 6. White_Waterproof_Azoteas
  {
    const grp = scene.createMeshGroup("White_Waterproof_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "nu_white_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "nu_parapets");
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
    const mbSteel = grp.addPrimitive(matSteel, "nu_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "nu_rooftop_skylights");
    for (const r of roofs) {
      for (let row = 0; row < 2; row++) {
        const rz = -7.0 + row * 4.5;
        for (let i = 0; i < 6; i++) {
          const px = r.cx - r.w * 0.38 + (r.w * 0.76 * i) / 5;
          mbSteel.addFlatQuad([px - 0.80, r.y + 0.32, rz + 0.9], [px + 0.80, r.y + 0.32, rz + 0.9], [px + 0.80, r.y + 0.92, rz - 0.9], [px - 0.80, r.y + 0.92, rz - 0.9], colDark, { groundY: r.y });
          mbSteel.addCylinder(px, r.y + 0.04, rz - 0.8, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
        }
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, 3.6, [[1.55, 0.0], [1.05, 0.50], [0.0, 0.86]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx, r.y + 0.58, 9.6, 4.8, 1.10, 3.0, colSand, { groundY: r.y });
      for (const hx of [-1.2, 1.2]) {
        mbSteel.addBox(r.cx + hx, r.y + 0.52, 9.6, 1.9, 0.96, 1.5, colWhite, { groundY: r.y });
        mbSteel.addRing(r.cx + hx, r.y + 1.04, 9.6, 0.32, 0.44, 0.06, 16, colDark, { groundY: r.y + 0.9 });
      }
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_HVAC_Skylights", mesh: grp.index }));
  }

  scene.addNode({ name: "NacionesUnidas_Palomar_Root", children: childNodes, isRoot: true, extras: { shardId: "C52", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C52", title: "Av. Naciones Unidas y Juan Palomar Bloque Comercial", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C52_naciones_unidas_juan_palomar_bloque_comercial.glb", builderScript: "build_C52.mjs",
    lat: 20.68285, lon: -103.41845, catedralOffsetM: [-7376.3, 0.0, -678.7], yawDeg: 95.0,
    dimensionsM: { widthX: 70.0, heightY: 18.0, depthZ: 44.0 }, uiAccentHex: "#FF6B00",
    parts: ["NacionesUnidas_Palomar_Root", "Banquetas_016m_Beveled_Curbs", "Wheelchair_Corner_Ramps", "Commercial_Driveway_Aprons", "OffAsphalt_TreePits", "MultiVolume_Glazed_Corner_Block", "White_Waterproof_Azoteas", "Rooftop_Solar_HVAC_Skylights"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C52_naciones_unidas_juan_palomar_bloque_comercial.glb:", JSON.stringify(stats));
}

buildNacionesUnidasPalomar();
