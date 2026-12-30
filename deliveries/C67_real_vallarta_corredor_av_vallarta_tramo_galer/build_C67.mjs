#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C67 — Real Vallarta Corredor Av Vallarta Tramo Galerías Este
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "C67_real_vallarta_corredor_av_vallarta_tramo_galer.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildAvVallartaGaleriasEste() {
  const scene = new GltfSceneBuilder("C67_Real_Vallarta_Av_Vallarta_Galerias_Este");
  const matConc = scene.addMaterial("Banqueta_AvVallarta_C67", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStucco = scene.addMaterial("Fachadas_AvVallarta_C67", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.74 });
  const matSteel = scene.addMaterial("Acero_Solares_C67", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Showrooms_C67", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Jacarandas_Primaveras_C67", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_AvVallarta_C67", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colDark = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");
  const colJacaranda = hexToLinear("#8B5E99");
  const colPrimavera = hexToLinear("#E8B430");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Av. Vallarta major arterial highway median + wide commercial banquetas!)
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const mb = grp.addPrimitive(matConc, "c67_vallarta_banquetas_016m");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 92.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.09, 0, 5.0, 0.18, 84.0, colWhite, { groundY: 0.0 });
    mb.addBox(0, 0.18, 0, 4.2, 0.08, 82.4, colJade, { groundY: 0.12 });
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 22.8, 0.08, 0, 22.0, 0.16, 90.4, colCream, { groundY: 0.0 });
      mb.addBox(sx * 11.82, 0.085, 0, 0.28, 0.17, 90.8, colWhite, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // 2. Wheelchair_Tactile_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "c67_corner_ramps");
    const mbGlow = grp.addPrimitive(matGlow, "c67_tactile_domes");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 12.8, cz = sz * 43.4;
        mbConc.addBox(cx, 0.09, cz, 2.0, 0.14, 2.4, colWhite, { groundY: 0.0 });
        mbGlow.addBox(cx, 0.168, cz - sz * 0.2, 0.72, 0.02, 1.85, colAmber, { groundY: 0.16, aoStrength: 0.08 });
        for (let i = -3; i <= 3; i++) mbGlow.addCylinder(cx, 0.176, cz - sz * 0.2 + i * 0.24, 0.030, 0.024, 0.015, 8, colOrange, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // 3. Recessed_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "c67_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "c67_drain_grates");
    for (const sx of [-1, 1]) {
      for (const dz of [-28, 0, 28]) {
        mbConc.addFlatQuad([sx * 11.6, 0.04, dz - 2.8], [sx * 11.6, 0.04, dz + 2.8], [sx * 15.6, 0.168, dz + 2.8], [sx * 15.6, 0.168, dz - 2.8], colSand, { groundY: 0.0 });
        for (let g = -5; g <= 5; g++) mbSteel.addBox(sx * 15.8, 0.168, dz + g * 0.48, 0.34, 0.02, 0.16, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const mbConc = grp.addPrimitive(matConc, "c67_tree_pits");
    const mbBotA = grp.addPrimitive(matBot, "c67_trees_west");
    const mbBotB = grp.addPrimitive(matBot, "c67_trees_east");
    for (let i = 0; i < 9; i++) {
      const tz = -38.0 + i * 9.5;
      mbConc.addRing(-13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBotA.addTreeCluster(-13.6, 0.16, tz, 2, 1.2, 9.2 + (i % 3) * 0.7, colDark, i % 3 === 0 ? colJacaranda : i % 3 === 1 ? colPrimavera : colJade, { seed: 6701 + i * 29, canopyLatSegs: 11, canopyLonSegs: 13 });
      mbConc.addRing(13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBotB.addTreeCluster(13.6, 0.16, tz, 2, 1.2, 9.2 + (i % 3) * 0.7, colDark, i % 3 === 1 ? colJacaranda : i % 3 === 2 ? colPrimavera : colJade, { seed: 6751 + i * 31, canopyLatSegs: 11, canopyLonSegs: 13 });
      if (i % 2 === 0) mbBotA.addTreeCluster(0, 0.22, tz, 1, 0.0, 9.4, colDark, colJade, { seed: 6790 + i * 17, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  const roofs = [];
  const addBlock = (grpName, sideSign, seedShift) => {
    const grp = scene.createMeshGroup(grpName);
    const mbSt = grp.addPrimitive(matStucco, `${grpName}_commercial_blocks`);
    const mbGlass = grp.addPrimitive(matGlass, `${grpName}_showroom_glass`);
    const mbSteel = grp.addPrimitive(matSteel, `${grpName}_mullions`);
    const mbGlow = grp.addPrimitive(matGlow, `${grpName}_sign_fascias`);

    const zs = [-31, -10.5, 10.5, 31];
    const cols = [colWhite, colSand, colCream, colTerra];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i], cx = sideSign * 24.4, w = 15.6, d = 19.2;
      const floors = 3 + ((i + seedShift) % 3);
      const h = floors * 3.4;
      const col = cols[(i + seedShift) % cols.length];
      roofs.push({ cx, cz, w, d, y: 0.16 + h, whiteRoof: col !== colTerra });
      mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
      mbSt.addCorniceProfile(cx, 0.16 + h - 0.3, cz, 0, 0.65, null, colWhite, { wrapRect: [w + 0.5, d + 0.5], height: 0.72, groundY: h });
      const fx = cx - sideSign * (w * 0.5);
      mbGlass.addBox(fx - sideSign * 0.08, 0.16 + h * 0.52, cz, 0.14, h - 2.0, d - 2.0, colDark, { groundY: 1.5 });
      for (let m = -4; m <= 4; m++) mbSteel.addBox(fx - sideSign * 0.18, 0.16 + h * 0.52, cz + m * 2.0, 0.30, h - 1.8, 0.14, colDark, { groundY: 1.5 });
      mbGlow.addBox(fx - sideSign * 0.24, 3.85, cz, 0.12, 0.42, d * 0.68, colOrange, { groundY: 3.4, aoStrength: 0.04 });
    }
    return scene.addNode({ name: grpName, mesh: grp.index });
  };

  childNodes.push(addBlock("North_Facade_Block_Stepped", -1, 0));
  childNodes.push(addBlock("South_Facade_Block_Stepped", 1, 2));

  // 7. Terracotta_White_Azoteas_Parapets
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const mbAz = grp.addPrimitive(matStucco, "c67_azoteas_parapets");
    const mbEq = grp.addPrimitive(matSteel, "c67_solar_hvac");
    const mbSky = grp.addPrimitive(matGlass, "c67_skylights");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.52, r.cz + sz, r.w, 1.04, 0.30, colCream, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.52, r.cz, 0.30, 1.04, r.d, colCream, { groundY: r.y });
      for (let i = 0; i < 4; i++) {
        const pz = r.cz - 5.5 + i * 2.4;
        mbEq.addFlatQuad([r.cx - 2.6, r.y + 0.32, pz + 0.7], [r.cx + 2.6, r.y + 0.32, pz + 0.7], [r.cx + 2.6, r.y + 0.90, pz - 0.7], [r.cx - 2.6, r.y + 0.90, pz - 0.7], colDark, { groundY: r.y });
        mbEq.addCylinder(r.cx, r.y + 0.04, pz - 0.6, 0.028, 0.028, 0.86, 10, colSand, { groundY: r.y });
      }
      mbSky.addLathe(r.cx, r.y + 0.26, r.cz + 2.8, [[1.5, 0.0], [1.0, 0.48], [0.0, 0.84]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbEq.addBox(r.cx, r.y + 0.54, r.cz + 6.4, 2.4, 0.94, 1.6, colWhite, { groundY: r.y });
      mbEq.addRing(r.cx, r.y + 1.02, r.cz + 6.4, 0.32, 0.44, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // 8. Streetlamps_Bollards_Signage
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const mbSteel = grp.addPrimitive(matSteel, "c67_lamps_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "c67_lamp_heads");
    for (let z = -36; z <= 36; z += 12) {
      mbSteel.addCylinder(0, 0.18, z, 0.13, 0.09, 7.2, 12, colDark, { groundY: 0.18 });
      for (const sx of [-1, 1]) {
        mbSteel.addTube([[0, 7.2, z], [sx * 1.85, 7.52, z]], 0.048, 8, colDark, { groundY: 7.0 });
        mbGlow.addBox(sx * 1.95, 7.45, z, 0.62, 0.12, 0.32, colAmber, { groundY: 7.0, aoStrength: 0.04 });
        mbSteel.addLathe(sx * 12.2, 0.16, z, [[0.10, 0.0], [0.085, 0.85], [0.0, 0.92]], 14, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  scene.addNode({ name: "C67_Root", children: childNodes, isRoot: true, extras: { shardId: "C67", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C67", title: "Real Vallarta Corredor Av Vallarta Tramo Galerias Este", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C67_real_vallarta_corredor_av_vallarta_tramo_galer.glb", builderScript: "build_C67.mjs",
    lat: 20.6788, lon: -103.4274, catedralOffsetM: [-8306.8, 0.0, -230.3], yawDeg: 88.0,
    dimensionsM: { widthX: 68.0, heightY: 18.0, depthZ: 92.0 }, uiAccentHex: "#FF6B00",
    parts: ["C67_Root", "Sidewalk_Banqueta_016m_BeveledCurb", "Wheelchair_Tactile_Corner_Ramps", "Recessed_Driveway_Aprons", "OffAsphalt_TreePits_Jacaranda_Primavera", "North_Facade_Block_Stepped", "South_Facade_Block_Stepped", "Terracotta_White_Azoteas_Parapets", "Streetlamps_Bollards_Signage"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C67_real_vallarta_corredor_av_vallarta_tramo_galer.glb:", JSON.stringify(stats));
}

buildAvVallartaGaleriasEste();
