#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C127 — Providencia Corredor Av Pablo Neruda Poniente
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "C127_providencia_corredor_av_pablo_neruda_poniente.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildProvidenciaPabloNerudaPoniente() {
  const scene = new GltfSceneBuilder("C127_Providencia_Av_Pablo_Neruda_Poniente");
  const matConc = scene.addMaterial("Banqueta_Neruda_C127", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matTrav = scene.addMaterial("Travertino_Neruda_C127", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72 });
  const matBronze = scene.addMaterial("Bronce_Solares_C127", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Cristal_Neruda_C127", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Neruda_C127", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Neruda_C127", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colIvory = hexToLinear("#EAE1D2");
  const colSand = hexToLinear("#C8B398");
  const colBronze = hexToLinear("#8A5A3B");
  const colDark = hexToLinear("#46423D");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colWhite = hexToLinear("#F5F2EC");
  const colOrange = hexToLinear("#FF6B00");
  const colJacaranda = hexToLinear("#8B5E99");
  const colPrimavera = hexToLinear("#E8B430");

  const childNodes = [];

  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Av. Pablo Neruda wide central greenway jogging median!)
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const mb = grp.addPrimitive(matConc, "c127_neruda_banquetas_016m");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 92.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.09, 0, 5.2, 0.18, 84.0, colWhite, { groundY: 0.0 });
    mb.addBox(0, 0.18, 0, 4.4, 0.08, 82.4, colJade, { groundY: 0.12 });
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 22.8, 0.08, 0, 22.0, 0.16, 90.4, colIvory, { groundY: 0.0 });
      mb.addBox(sx * 11.82, 0.085, 0, 0.28, 0.17, 90.8, colWhite, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // 2. Wheelchair_Tactile_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "c127_corner_ramps");
    const mbGlow = grp.addPrimitive(matGlow, "c127_tactile_domes");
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
    const mbConc = grp.addPrimitive(matConc, "c127_driveway_aprons");
    const mbBronze = grp.addPrimitive(matBronze, "c127_drain_grates");
    for (const sx of [-1, 1]) {
      for (const dz of [-28, 0, 28]) {
        mbConc.addFlatQuad([sx * 11.6, 0.04, dz - 2.6], [sx * 11.6, 0.04, dz + 2.6], [sx * 15.6, 0.168, dz + 2.6], [sx * 15.6, 0.168, dz - 2.6], colSand, { groundY: 0.0 });
        for (let g = -5; g <= 5; g++) mbBronze.addBox(sx * 15.8, 0.168, dz + g * 0.44, 0.34, 0.02, 0.16, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const mbConc = grp.addPrimitive(matConc, "c127_tree_pits");
    const mbBotA = grp.addPrimitive(matBot, "c127_trees_west");
    const mbBotB = grp.addPrimitive(matBot, "c127_trees_east");
    for (let i = 0; i < 9; i++) {
      const tz = -38.0 + i * 9.5;
      mbConc.addRing(-13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBotA.addTreeCluster(-13.6, 0.16, tz, 2, 1.2, 9.2 + (i % 3) * 0.7, colDark, i % 3 === 0 ? colPrimavera : i % 3 === 1 ? colJacaranda : colJade, { seed: 12701 + i * 29, canopyLatSegs: 11, canopyLonSegs: 13 });
      mbConc.addRing(13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBotB.addTreeCluster(13.6, 0.16, tz, 2, 1.2, 9.2 + (i % 3) * 0.7, colDark, i % 3 === 1 ? colPrimavera : i % 3 === 2 ? colJacaranda : colJade, { seed: 12751 + i * 31, canopyLatSegs: 11, canopyLonSegs: 13 });
      if (i % 2 === 0) mbBotA.addTreeCluster(0, 0.22, tz, 1, 0.0, 9.6, colDark, colJade, { seed: 12790 + i * 17, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  const roofs = [];
  const addNerudaBlock = (grpName, sideSign, seedShift) => {
    const grp = scene.createMeshGroup(grpName);
    const mbTrav = grp.addPrimitive(matTrav, `${grpName}_travertine_blocks`);
    const mbGlass = grp.addPrimitive(matGlass, `${grpName}_curtain_glass`);
    const mbBronze = grp.addPrimitive(matBronze, `${grpName}_bronze_fins`);
    const mbGlow = grp.addPrimitive(matGlow, `${grpName}_crown_accents`);

    const zs = [-31, -10.5, 10.5, 31];
    const cols = [colIvory, colWhite, colSand, colIvory];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i], cx = sideSign * 24.4, w = 15.6, d = 19.2;
      const floors = 3 + ((i + seedShift) % 3);
      const h = floors * 3.4;
      const col = cols[(i + seedShift) % cols.length];
      roofs.push({ cx, cz, w, d, y: 0.16 + h });
      mbTrav.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
      for (let fl = 1; fl <= floors; fl++) mbTrav.addBox(cx, 0.16 + fl * 3.4, cz, w + 0.55, 0.36, d + 0.55, colWhite, { groundY: fl * 3.4 });
      const fx = cx - sideSign * (w * 0.5);
      mbGlass.addBox(fx - sideSign * 0.08, 0.16 + h * 0.52, cz, 0.14, h - 2.0, d - 2.0, colDark, { groundY: 1.5 });
      for (let m = -4; m <= 4; m++) mbBronze.addBox(fx - sideSign * 0.22, 0.16 + h * 0.52, cz + m * 2.0, 0.38, h - 1.8, 0.14, colBronze, { groundY: 1.5 });
      mbGlow.addBox(fx - sideSign * 0.26, 3.8, cz, 0.12, 0.34, d * 0.65, colOrange, { groundY: 3.4, aoStrength: 0.04 });
    }
    return scene.addNode({ name: grpName, mesh: grp.index });
  };

  childNodes.push(addNerudaBlock("North_Facade_Block_Stepped", -1, 0));
  childNodes.push(addNerudaBlock("South_Facade_Block_Stepped", 1, 2));

  // 7. Terracotta_White_Azoteas_Parapets
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const mbAz = grp.addPrimitive(matTrav, "c127_azoteas_parapets");
    const mbEq = grp.addPrimitive(matBronze, "c127_solar_hvac");
    const mbSky = grp.addPrimitive(matGlass, "c127_skylights");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colWhite, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.52, r.cz + sz, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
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
    const mbBronze = grp.addPrimitive(matBronze, "c127_lamps_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "c127_lamp_heads");
    for (let z = -36; z <= 36; z += 12) {
      mbBronze.addCylinder(0, 0.18, z, 0.13, 0.09, 6.8, 12, colDark, { groundY: 0.18 });
      for (const sx of [-1, 1]) {
        mbBronze.addTube([[0, 6.8, z], [sx * 1.75, 7.12, z]], 0.048, 8, colDark, { groundY: 6.5 });
        mbGlow.addBox(sx * 1.85, 7.05, z, 0.60, 0.12, 0.30, colAmber, { groundY: 6.5, aoStrength: 0.04 });
        mbBronze.addLathe(sx * 12.2, 0.16, z, [[0.10, 0.0], [0.085, 0.85], [0.0, 0.92]], 14, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  scene.addNode({ name: "C127_Root", children: childNodes, isRoot: true, extras: { shardId: "C127", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C127", title: "Providencia Corredor Av Pablo Neruda Poniente", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C127_providencia_corredor_av_pablo_neruda_poniente.glb", builderScript: "build_C127.mjs",
    lat: 20.7014, lon: -103.3942, catedralOffsetM: [-4855.2, 0.0, -2732.4], yawDeg: 88.0,
    dimensionsM: { widthX: 68.0, heightY: 18.0, depthZ: 92.0 }, uiAccentHex: "#D8914E",
    parts: ["C127_Root", "Sidewalk_Banqueta_016m_BeveledCurb", "Wheelchair_Tactile_Corner_Ramps", "Recessed_Driveway_Aprons", "OffAsphalt_TreePits_Jacaranda_Primavera", "North_Facade_Block_Stepped", "South_Facade_Block_Stepped", "Terracotta_White_Azoteas_Parapets", "Streetlamps_Bollards_Signage"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C127_providencia_corredor_av_pablo_neruda_poniente.glb:", JSON.stringify(stats));
}

buildProvidenciaPabloNerudaPoniente();
