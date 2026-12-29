#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C105 — La Minerva Corredor Av Vallarta Tramo Arcos
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "C105_la_minerva_corredor_av_vallarta_tramo_arcos.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMinervaVallartaArcos() {
  const scene = new GltfSceneBuilder("C105_La_Minerva_Av_Vallarta_Tramo_Arcos");
  const matConc = scene.addMaterial("Banqueta_Minerva_C105", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStucco = scene.addMaterial("Fachadas_Arcos_C105", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matIron = scene.addMaterial("Herreria_Arcos_C105", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Arcos_C105", { baseColorFactor: [0.28, 0.26, 0.24, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Jacarandas_Primaveras_C105", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Arcos_Ambar_C105", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCream = hexToLinear("#E3D4BE");
  const colSand = hexToLinear("#C48A5A");
  const colTerra = hexToLinear("#7E3F2B");
  const colDark = hexToLinear("#3B3734");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colIvory = hexToLinear("#F2E9DB");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colJacaranda = hexToLinear("#8B5E99");
  const colPrimavera = hexToLinear("#E8B430");

  const childNodes = [];

  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Grand Av. Vallarta arterial median between Glorieta Minerva & Arcos Guadalajara!)
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const mb = grp.addPrimitive(matConc, "c105_vallarta_arcos_banquetas");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 92.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.09, 0, 4.8, 0.18, 84.0, colIvory, { groundY: 0.0 });
    mb.addBox(0, 0.18, 0, 4.0, 0.08, 82.4, colJade, { groundY: 0.12 });
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 22.8, 0.08, 0, 22.0, 0.16, 90.4, colCream, { groundY: 0.0 });
      mb.addBox(sx * 11.82, 0.085, 0, 0.28, 0.17, 90.8, colIvory, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // 2. Wheelchair_Tactile_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "c105_corner_ramps");
    const mbGlow = grp.addPrimitive(matGlow, "c105_tactile_domes");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 12.8, cz = sz * 43.4;
        mbConc.addBox(cx, 0.09, cz, 2.0, 0.14, 2.4, colIvory, { groundY: 0.0 });
        mbGlow.addBox(cx, 0.168, cz - sz * 0.2, 0.72, 0.02, 1.85, colAmber, { groundY: 0.16, aoStrength: 0.08 });
        for (let i = -3; i <= 3; i++) mbGlow.addCylinder(cx, 0.176, cz - sz * 0.2 + i * 0.24, 0.030, 0.024, 0.015, 8, colOrange, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // 3. Recessed_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "c105_driveway_aprons");
    const mbIron = grp.addPrimitive(matIron, "c105_drain_grates");
    for (const sx of [-1, 1]) {
      for (const dz of [-28, 0, 28]) {
        mbConc.addFlatQuad([sx * 11.6, 0.04, dz - 2.6], [sx * 11.6, 0.04, dz + 2.6], [sx * 15.6, 0.168, dz + 2.6], [sx * 15.6, 0.168, dz - 2.6], colSand, { groundY: 0.0 });
        for (let g = -5; g <= 5; g++) mbIron.addBox(sx * 15.8, 0.168, dz + g * 0.44, 0.34, 0.02, 0.16, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const mbConc = grp.addPrimitive(matConc, "c105_tree_pits");
    const mbBotA = grp.addPrimitive(matBot, "c105_trees_west");
    const mbBotB = grp.addPrimitive(matBot, "c105_trees_east");
    for (let i = 0; i < 9; i++) {
      const tz = -38.0 + i * 9.5;
      mbConc.addRing(-13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colIvory, { groundY: 0.16 });
      mbBotA.addTreeCluster(-13.6, 0.16, tz, 2, 1.2, 9.2 + (i % 3) * 0.7, colDark, i % 3 === 0 ? colJacaranda : i % 3 === 1 ? colPrimavera : colJade, { seed: 10501 + i * 29, canopyLatSegs: 11, canopyLonSegs: 13 });
      mbConc.addRing(13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colIvory, { groundY: 0.16 });
      mbBotB.addTreeCluster(13.6, 0.16, tz, 2, 1.2, 9.2 + (i % 3) * 0.7, colDark, i % 3 === 1 ? colJacaranda : i % 3 === 2 ? colPrimavera : colJade, { seed: 10551 + i * 31, canopyLatSegs: 11, canopyLonSegs: 13 });
      if (i % 2 === 0) mbBotA.addTreeCluster(0, 0.22, tz, 1, 0.0, 9.4, colDark, colPrimavera, { seed: 10590 + i * 17, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  const roofs = [];
  const addArcosBlock = (grpName, sideSign, seedShift) => {
    const grp = scene.createMeshGroup(grpName);
    const mbSt = grp.addPrimitive(matStucco, `${grpName}_arcos_facades`);
    const mbIron = grp.addPrimitive(matIron, `${grpName}_iron_balconies`);
    const mbGlow = grp.addPrimitive(matGlow, `${grpName}_warm_windows`);

    const zs = [-31, -10.5, 10.5, 31];
    const cols = [colCream, colGold, colTerra, colIvory];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i], cx = sideSign * 24.4, w = 15.6, d = 19.2;
      const floors = 3 + ((i + seedShift) % 3);
      const h = floors * 3.45;
      const col = cols[(i + seedShift) % cols.length];
      roofs.push({ cx, cz, w, d, y: 0.16 + h, whiteRoof: col !== colTerra });
      mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
      const fx = cx - sideSign * (w * 0.5);
      mbSt.addArcadeRow(fx - sideSign * 0.15, 0.16, cz, 4, 4.4, 3.8, 0.92, 0.54, colIvory, { yaw: sideSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, segs: 12, groundY: 0.16 });
      mbSt.addCorniceProfile(cx, 0.16 + h - 0.3, cz, 0, 0.65, null, colIvory, { wrapRect: [w + 0.5, d + 0.5], height: 0.72, groundY: h });
      for (let f = 1; f < floors; f++) {
        const fy = 0.16 + f * 3.45;
        for (let b = -2; b <= 2; b++) {
          const wz = cz + b * 3.4;
          mbGlow.addBox(fx - sideSign * 0.06, fy + 1.5, wz, 0.10, 2.1, 1.8, shadeColor(colAmber, 0.65), { groundY: fy, aoStrength: 0.08 });
          mbSt.addBox(fx - sideSign * 0.45, fy + 0.25, wz, 0.90, 0.20, 2.3, colIvory, { groundY: fy });
          mbIron.addTube([[fx - sideSign * 0.85, fy + 1.15, wz - 1.1], [fx - sideSign * 0.85, fy + 1.15, wz + 1.1]], 0.028, 6, colDark, { groundY: fy });
          for (let p = -3; p <= 3; p++) mbIron.addCylinder(fx - sideSign * 0.85, fy + 0.35, wz + p * 0.32, 0.014, 0.014, 0.80, 5, colDark, { groundY: fy });
        }
      }
    }
    return scene.addNode({ name: grpName, mesh: grp.index });
  };

  childNodes.push(addArcosBlock("North_Facade_Block_Stepped", -1, 0));
  childNodes.push(addArcosBlock("South_Facade_Block_Stepped", 1, 2));

  // 7. Terracotta_White_Azoteas_Parapets
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const mbAz = grp.addPrimitive(matStucco, "c105_azoteas_parapets");
    const mbEq = grp.addPrimitive(matIron, "c105_solar_hvac");
    const mbSky = grp.addPrimitive(matGlass, "c105_skylights");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colIvory : colTerra, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.50, r.cz + sz, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbEq.addTube([[r.cx - 1.1, r.y + 1.32, r.cz - 4.2], [r.cx + 1.1, r.y + 1.32, r.cz - 4.2]], 0.20, 18, colIvory, { groundY: r.y });
      for (let t = 0; t < 10; t++) mbEq.addTube([[r.cx - 0.9 + t * 0.2, r.y + 1.2, r.cz - 4.1], [r.cx - 0.9 + t * 0.2, r.y + 0.24, r.cz - 2.7]], 0.022, 8, colDark, { groundY: r.y });
      mbSky.addLathe(r.cx, r.y + 0.26, r.cz + 1.8, [[1.4, 0.0], [0.92, 0.46], [0.0, 0.80]], 4, colIvory, { phase: Math.PI / 4, groundY: r.y });
      mbEq.addBox(r.cx - 2.2, r.y + 0.52, r.cz + 5.8, 2.0, 0.92, 1.4, colIvory, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // 8. Streetlamps_Bollards_Signage
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const mbIron = grp.addPrimitive(matIron, "c105_lamps_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "c105_lamp_heads");
    for (let z = -36; z <= 36; z += 12) {
      mbIron.addCylinder(0, 0.18, z, 0.13, 0.09, 7.0, 12, colDark, { groundY: 0.18 });
      for (const sx of [-1, 1]) {
        mbIron.addTube([[0, 7.0, z], [sx * 1.80, 7.32, z]], 0.048, 8, colDark, { groundY: 6.5 });
        mbGlow.addBox(sx * 1.90, 7.25, z, 0.62, 0.12, 0.30, colAmber, { groundY: 6.5, aoStrength: 0.04 });
        mbIron.addLathe(sx * 12.2, 0.16, z, [[0.10, 0.0], [0.085, 0.85], [0.0, 0.92]], 14, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  scene.addNode({ name: "C105_Root", children: childNodes, isRoot: true, extras: { shardId: "C105", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C105", title: "La Minerva Corredor Av Vallarta Tramo Arcos", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C105_la_minerva_corredor_av_vallarta_tramo_arcos.glb", builderScript: "build_C105.mjs",
    lat: 20.6745, lon: -103.3842, catedralOffsetM: [-3815.5, 0.0, 245.8], yawDeg: 90.0,
    dimensionsM: { widthX: 68.0, heightY: 18.0, depthZ: 92.0 }, uiAccentHex: "#D8914E",
    parts: ["C105_Root", "Sidewalk_Banqueta_016m_BeveledCurb", "Wheelchair_Tactile_Corner_Ramps", "Recessed_Driveway_Aprons", "OffAsphalt_TreePits_Jacaranda_Primavera", "North_Facade_Block_Stepped", "South_Facade_Block_Stepped", "Terracotta_White_Azoteas_Parapets", "Streetlamps_Bollards_Signage"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C105_la_minerva_corredor_av_vallarta_tramo_arcos.glb:", JSON.stringify(stats));
}

buildMinervaVallartaArcos();
