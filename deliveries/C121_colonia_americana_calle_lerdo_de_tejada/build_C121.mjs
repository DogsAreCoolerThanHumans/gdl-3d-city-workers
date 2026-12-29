#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C121 — Colonia Americana Calle Lerdo de Tejada
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "C121_colonia_americana_calle_lerdo_de_tejada.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildAmericanaLerdoDeTejada() {
  const scene = new GltfSceneBuilder("C121_Colonia_Americana_Lerdo_de_Tejada");
  const matConc = scene.addMaterial("Banqueta_Americana_C121", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Casonas_Lerdo_C121", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTile = scene.addMaterial("Tejas_Casonas_C121", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.70, doubleSided: true });
  const matIron = scene.addMaterial("Herreria_Americana_C121", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.36 });
  const matGlass = scene.addMaterial("Cristal_Casonas_C121", { baseColorFactor: [0.28, 0.26, 0.24, 1], metallicFactor: 0.22, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Jacarandas_Primaveras_C121", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Ambar_C121", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCream = hexToLinear("#E3D4BE");
  const colSand = hexToLinear("#C48A5A");
  const colBrick = hexToLinear("#7E3F2B");
  const colDark = hexToLinear("#3B3734");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colWhite = hexToLinear("#F2EBE0");
  const colJacaranda = hexToLinear("#8B5E99");
  const colPrimavera = hexToLinear("#E8B430");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const mb = grp.addPrimitive(matConc, "c121_road_banquetas_016m");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 92.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.09, 0, 3.6, 0.18, 84.0, colCream, { groundY: 0.0 });
    mb.addBox(0, 0.18, 0, 2.8, 0.08, 82.4, colJade, { groundY: 0.12 });
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 22.8, 0.08, 0, 22.0, 0.16, 90.4, colCream, { groundY: 0.0 });
      mb.addBox(sx * 11.82, 0.085, 0, 0.28, 0.17, 90.8, colWhite, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // 2. Wheelchair_Tactile_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "c121_corner_ramps");
    const mbGlow = grp.addPrimitive(matGlow, "c121_tactile_domes");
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
    const mbConc = grp.addPrimitive(matConc, "c121_driveway_aprons");
    const mbIron = grp.addPrimitive(matIron, "c121_drain_grates");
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
    const mbConc = grp.addPrimitive(matConc, "c121_tree_pits");
    const mbBotA = grp.addPrimitive(matBot, "c121_trees_west");
    const mbBotB = grp.addPrimitive(matBot, "c121_trees_east");
    for (let i = 0; i < 9; i++) {
      const tz = -38.0 + i * 9.5;
      mbConc.addRing(-13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBotA.addTreeCluster(-13.6, 0.16, tz, 2, 1.2, 9.2 + (i % 3) * 0.7, colDark, i % 2 === 0 ? colJacaranda : colPrimavera, { seed: 12101 + i * 29, canopyLatSegs: 11, canopyLonSegs: 13 });
      mbConc.addRing(13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBotB.addTreeCluster(13.6, 0.16, tz, 2, 1.2, 9.2 + (i % 3) * 0.7, colDark, i % 2 === 1 ? colJacaranda : colJade, { seed: 12151 + i * 31, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  const roofs = [];
  const addAmericanaBlock = (grpName, sideSign, seedShift) => {
    const grp = scene.createMeshGroup(grpName);
    const mbSt = grp.addPrimitive(matStucco, `${grpName}_mansions`);
    const mbIron = grp.addPrimitive(matIron, `${grpName}_forged_balconies`);
    const mbGlow = grp.addPrimitive(matGlow, `${grpName}_warm_windows`);

    const zs = [-31, -10.5, 10.5, 31];
    const cols = [colCream, colSand, colBrick, colGold];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i], cx = sideSign * 24.4, w = 15.6, d = 19.2;
      const floors = 2 + ((i + seedShift) % 3); // 2-4 story Porfirian/Art-Deco Americana mansions
      const h = floors * 3.6;
      const col = cols[(i + seedShift) % cols.length];
      roofs.push({ cx, cz, w, d, y: 0.16 + h, tileEaves: i % 2 === 0 });
      mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
      const fx = cx - sideSign * (w * 0.5);
      // Signature Colonia Americana arched ground-floor portales
      mbSt.addArcadeRow(fx - sideSign * 0.15, 0.16, cz, 4, 4.4, 3.6, 0.85, 0.50, colWhite, { yaw: sideSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, segs: 12, groundY: 0.16 });
      mbSt.addCorniceProfile(cx, 0.16 + h - 0.3, cz, 0, 0.65, null, colWhite, { wrapRect: [w + 0.5, d + 0.5], height: 0.72, groundY: h });
      for (let f = 1; f < floors; f++) {
        const fy = 0.16 + f * 3.6;
        for (let b = -2; b <= 2; b++) {
          const wz = cz + b * 3.4;
          mbGlow.addBox(fx - sideSign * 0.06, fy + 1.5, wz, 0.10, 2.2, 1.8, shadeColor(colAmber, 0.65), { groundY: fy, aoStrength: 0.08 });
          mbSt.addBox(fx - sideSign * 0.45, fy + 0.25, wz, 0.90, 0.20, 2.3, colWhite, { groundY: fy });
          mbIron.addTube([[fx - sideSign * 0.85, fy + 1.15, wz - 1.1], [fx - sideSign * 0.85, fy + 1.15, wz + 1.1]], 0.028, 6, colDark, { groundY: fy });
          for (let p = -3; p <= 3; p++) mbIron.addCylinder(fx - sideSign * 0.85, fy + 0.35, wz + p * 0.32, 0.014, 0.014, 0.80, 5, colDark, { groundY: fy });
        }
      }
    }
    return scene.addNode({ name: grpName, mesh: grp.index });
  };

  childNodes.push(addAmericanaBlock("North_Facade_Block_Stepped", -1, 0));
  childNodes.push(addAmericanaBlock("South_Facade_Block_Stepped", 1, 1));

  // 7. Terracotta_White_Azoteas_Parapets
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const mbAz = grp.addPrimitive(matStucco, "c121_azoteas_parapets");
    const mbTile = grp.addPrimitive(matTile, "c121_terracotta_tile_eaves");
    const mbEq = grp.addPrimitive(matIron, "c121_rooftop_hvac");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colBrick, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.50, r.cz + sz, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      if (r.tileEaves) mbTile.addPitchedTileRoof(r.cx, r.y + 0.08, r.cz, r.w * 0.72, 1.6, r.d * 0.72, colBrick, { maxCourses: 18, groundY: r.y });
      mbEq.addBox(r.cx, r.y + 0.52, r.cz + 6.4, 2.0, 0.90, 1.4, colWhite, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // 8. Streetlamps_Bollards_Signage
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const mbIron = grp.addPrimitive(matIron, "c121_colonial_lamps_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "c121_lantern_globes");
    for (let z = -38; z <= 38; z += 12.6) {
      for (const sx of [-12.4, 12.4]) {
        mbIron.addLathe(sx, 0.16, z, [[0.18, 0.0], [0.18, 0.22], [0.10, 4.65], [0.18, 4.85]], 12, colDark, { groundY: 0.16 });
        mbGlow.addSphere(sx, 5.25, z, 0.22, 0.26, 0.22, 10, 12, colAmber, { groundY: 4.5, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  scene.addNode({ name: "C121_Root", children: childNodes, isRoot: true, extras: { shardId: "C121", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C121", title: "Colonia Americana Calle Lerdo de Tejada", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C121_colonia_americana_calle_lerdo_de_tejada.glb", builderScript: "build_C121.mjs",
    lat: 20.6704, lon: -103.3712, catedralOffsetM: [-2464.0, 0.0, 699.7], yawDeg: 90.0,
    dimensionsM: { widthX: 68.0, heightY: 18.0, depthZ: 92.0 }, uiAccentHex: "#2D6A4F",
    parts: ["C121_Root", "Sidewalk_Banqueta_016m_BeveledCurb", "Wheelchair_Tactile_Corner_Ramps", "Recessed_Driveway_Aprons", "OffAsphalt_TreePits_Jacaranda_Primavera", "North_Facade_Block_Stepped", "South_Facade_Block_Stepped", "Terracotta_White_Azoteas_Parapets", "Streetlamps_Bollards_Signage"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C121_colonia_americana_calle_lerdo_de_tejada.glb:", JSON.stringify(stats));
}

buildAmericanaLerdoDeTejada();
