#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C160 — Tlaquepaque Andador Independencia Oriente El Parián
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "C160_tlaquepaque_andador_independencia_oriente_el_p.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildTlaquepaqueAndadorOriente() {
  const scene = new GltfSceneBuilder("C160_Tlaquepaque_Andador_Independencia_Oriente");
  const matConc = scene.addMaterial("Adoquin_Andador_C160", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStucco = scene.addMaterial("Casonas_Andador_C160", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTile = scene.addMaterial("Tejas_Barro_Andador_C160", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.70, doubleSided: true });
  const matIron = scene.addMaterial("Herreria_Sombrillas_C160", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.36 });
  const matBot = scene.addMaterial("Bugambilias_Andador_C160", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_PapelPicado_Ambar_C160", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colOchre = hexToLinear("#E6C79C");
  const colTerra = hexToLinear("#C8643C");
  const colCrimson = hexToLinear("#9E3B2B");
  const colDark = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#F4EBDC");
  const colOrange = hexToLinear("#FF6B00");
  const colJacaranda = hexToLinear("#8B5E99");
  const colPrimavera = hexToLinear("#E8B430");

  const childNodes = [];

  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Pedestrian Pueblo Mágico Andador Independencia approaching El Parián!)
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const mb = grp.addPrimitive(matConc, "c160_andador_banquetas");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 92.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.09, 0, 6.4, 0.18, 86.0, colOchre, { groundY: 0.0 }); // Wide pedestrian cobbled carpet!
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 22.8, 0.08, 0, 22.0, 0.16, 90.4, colOchre, { groundY: 0.0 });
      mb.addBox(sx * 11.82, 0.085, 0, 0.28, 0.17, 90.8, colIvory, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // 2. Wheelchair_Tactile_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "c160_corner_ramps");
    const mbGlow = grp.addPrimitive(matGlow, "c160_tactile_domes");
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
    const mbConc = grp.addPrimitive(matConc, "c160_driveway_aprons");
    const mbIron = grp.addPrimitive(matIron, "c160_drain_grates");
    for (const sx of [-1, 1]) {
      for (const dz of [-28, 0, 28]) {
        mbConc.addFlatQuad([sx * 11.6, 0.04, dz - 2.6], [sx * 11.6, 0.04, dz + 2.6], [sx * 15.6, 0.168, dz + 2.6], [sx * 15.6, 0.168, dz - 2.6], colTerra, { groundY: 0.0 });
        for (let g = -5; g <= 5; g++) mbIron.addBox(sx * 15.8, 0.168, dz + g * 0.44, 0.34, 0.02, 0.16, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const mbConc = grp.addPrimitive(matConc, "c160_tree_pits");
    const mbBotA = grp.addPrimitive(matBot, "c160_trees_west");
    const mbBotB = grp.addPrimitive(matBot, "c160_trees_east");
    for (let i = 0; i < 9; i++) {
      const tz = -38.0 + i * 9.5;
      mbConc.addRing(-13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colIvory, { groundY: 0.16 });
      mbBotA.addTreeCluster(-13.6, 0.16, tz, 2, 1.2, 8.8 + (i % 3) * 0.7, colDark, i % 3 === 0 ? colJacaranda : i % 3 === 1 ? colPrimavera : colJade, { seed: 16001 + i * 29, canopyLatSegs: 11, canopyLonSegs: 13 });
      mbConc.addRing(13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colIvory, { groundY: 0.16 });
      mbBotB.addTreeCluster(13.6, 0.16, tz, 2, 1.2, 8.8 + (i % 3) * 0.7, colDark, i % 3 === 1 ? colJacaranda : i % 3 === 2 ? colPrimavera : colJade, { seed: 16051 + i * 31, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  const roofs = [];
  const addAndadorBlock = (grpName, sideSign, seedShift) => {
    const grp = scene.createMeshGroup(grpName);
    const mbSt = grp.addPrimitive(matStucco, `${grpName}_galleries`);
    const mbIron = grp.addPrimitive(matIron, `${grpName}_forged_balconies`);
    const mbGlow = grp.addPrimitive(matGlow, `${grpName}_gallery_windows`);

    const zs = [-31, -10.5, 10.5, 31];
    const cols = [colCrimson, colOchre, colTerra, colIvory];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i], cx = sideSign * 24.4, w = 15.6, d = 19.2;
      const floors = 2 + ((i + seedShift) % 2);
      const h = floors * 3.8;
      const col = cols[(i + seedShift) % cols.length];
      roofs.push({ cx, cz, w, d, y: 0.16 + h });
      mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
      const fx = cx - sideSign * (w * 0.5);
      mbSt.addArcadeRow(fx - sideSign * 0.15, 0.16, cz, 4, 4.4, 3.8, 0.95, 0.54, colIvory, { yaw: sideSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, segs: 12, groundY: 0.16 });
      mbSt.addCorniceProfile(cx, 0.16 + h - 0.3, cz, 0, 0.65, null, colIvory, { wrapRect: [w + 0.5, d + 0.5], height: 0.72, groundY: h });
      for (let f = 1; f < floors; f++) {
        const fy = 0.16 + f * 3.8;
        for (let b = -2; b <= 2; b++) {
          const wz = cz + b * 3.4;
          mbGlow.addBox(fx - sideSign * 0.06, fy + 1.5, wz, 0.10, 2.3, 1.8, shadeColor(colAmber, 0.65), { groundY: fy, aoStrength: 0.08 });
          mbSt.addBox(fx - sideSign * 0.45, fy + 0.25, wz, 0.90, 0.20, 2.3, colIvory, { groundY: fy });
          mbIron.addTube([[fx - sideSign * 0.85, fy + 1.15, wz - 1.1], [fx - sideSign * 0.85, fy + 1.15, wz + 1.1]], 0.028, 6, colDark, { groundY: fy });
          for (let p = -3; p <= 3; p++) mbIron.addCylinder(fx - sideSign * 0.85, fy + 0.35, wz + p * 0.32, 0.014, 0.014, 0.80, 5, colDark, { groundY: fy });
        }
      }
    }
    return scene.addNode({ name: grpName, mesh: grp.index });
  };

  childNodes.push(addAndadorBlock("North_Facade_Block_Stepped", -1, 1));
  childNodes.push(addAndadorBlock("South_Facade_Block_Stepped", 1, 0));

  // 7. Terracotta_White_Azoteas_Parapets
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const mbAz = grp.addPrimitive(matStucco, "c160_azoteas_parapets");
    const mbTile = grp.addPrimitive(matTile, "c160_tlaquepaque_tejas");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colTerra, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.48, r.cz + sz, r.w, 0.96, 0.30, colOchre, { groundY: r.y });
      mbTile.addPitchedTileRoof(r.cx, r.y + 0.08, r.cz, r.w * 0.82, 1.85, r.d * 0.82, colTerra, { maxCourses: 20, groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // 8. Streetlamps_Bollards_Signage (Iconic Tlaquepaque Andador Independencia Floating Colorful Umbrella Canopy & Lanterns!)
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const mbIron = grp.addPrimitive(matIron, "c160_forged_lamps_and_wires");
    const mbTile = grp.addPrimitive(matTile, "c160_floating_tlaquepaque_umbrellas");
    const mbGlow = grp.addPrimitive(matGlow, "c160_festive_amber_globes");
    const uCols = [colOrange, colAmber, colCrimson, colJade, colTerra];
    for (let z = -36; z <= 36; z += 12) {
      for (const sx of [-12.4, 12.4]) {
        mbIron.addLathe(sx, 0.16, z, [[0.18, 0.0], [0.10, 4.65], [0.18, 4.85]], 12, colDark, { groundY: 0.16 });
        mbGlow.addSphere(sx, 5.25, z, 0.22, 0.26, 0.22, 10, 12, colAmber, { groundY: 4.5, aoStrength: 0.04 });
      }
      // Iconic Tlaquepaque overhead suspended warm-palette umbrellas floating across the pedestrian Andador!
      mbIron.addTube([[-12.4, 5.6, z], [12.4, 5.6, z]], 0.018, 6, colDark, { groundY: 5.0 });
      for (let i = -3; i <= 3; i++) {
        const ux = i * 3.0;
        mbTile.addLathe(ux, 5.15, z, [[0.85, 0.0], [0.55, 0.28], [0.0, 0.42]], 10, uCols[(Math.abs(i) + Math.abs(z)) % 5], { groundY: 5.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  scene.addNode({ name: "C160_Root", children: childNodes, isRoot: true, extras: { shardId: "C160", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C160", title: "Tlaquepaque Andador Independencia Oriente El Parian", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C160_tlaquepaque_andador_independencia_oriente_el_p.glb", builderScript: "build_C160.mjs",
    lat: 20.6394, lon: -103.3112, catedralOffsetM: [3773.9, 0.0, 4131.9], yawDeg: 88.0,
    dimensionsM: { widthX: 68.0, heightY: 18.0, depthZ: 92.0 }, uiAccentHex: "#FFB74D",
    parts: ["C160_Root", "Sidewalk_Banqueta_016m_BeveledCurb", "Wheelchair_Tactile_Corner_Ramps", "Recessed_Driveway_Aprons", "OffAsphalt_TreePits_Jacaranda_Primavera", "North_Facade_Block_Stepped", "South_Facade_Block_Stepped", "Terracotta_White_Azoteas_Parapets", "Streetlamps_Bollards_Signage"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C160_tlaquepaque_andador_independencia_oriente_el_p.glb:", JSON.stringify(stats));
}

buildTlaquepaqueAndadorOriente();
