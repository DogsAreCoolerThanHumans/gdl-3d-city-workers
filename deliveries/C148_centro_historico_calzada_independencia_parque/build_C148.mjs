#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C148 — Centro Histórico Calzada Independencia Parque Morelos
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "C148_centro_historico_calzada_independencia_parque.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildCalzadaParqueMorelos() {
  const scene = new GltfSceneBuilder("C148_Centro_Calzada_Independencia_Parque_Morelos");
  const matConc = scene.addMaterial("Banqueta_Calzada_C148", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStucco = scene.addMaterial("Portales_Calzada_C148", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matIron = scene.addMaterial("Herreria_Macrobus_C148", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Calzada_C148", { baseColorFactor: [0.28, 0.26, 0.24, 1], metallicFactor: 0.22, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("ParqueMorelos_Arboles_C148", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Calzada_Ambar_C148", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");
  const colOrange = hexToLinear("#FF6B00");
  const colJacaranda = hexToLinear("#8B5E99");
  const colPrimavera = hexToLinear("#E8B430");

  const childNodes = [];

  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Calzada Independencia with signature red/orange Macrobús BRT lane divider & Parque Morelos promenade!)
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const mb = grp.addPrimitive(matConc, "c148_calzada_banquetas");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 92.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.09, 0, 5.6, 0.18, 84.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.18, 0, 4.4, 0.08, 82.4, colOrange, { groundY: 0.12 }); // Macrobús Calzada central platform strip!
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 22.8, 0.08, 0, 22.0, 0.16, 90.4, colCantera, { groundY: 0.0 });
      mb.addBox(sx * 11.82, 0.085, 0, 0.28, 0.17, 90.8, colIvory, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // 2. Wheelchair_Tactile_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "c148_corner_ramps");
    const mbGlow = grp.addPrimitive(matGlow, "c148_tactile_domes");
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
    const mbConc = grp.addPrimitive(matConc, "c148_driveway_aprons");
    const mbIron = grp.addPrimitive(matIron, "c148_drain_grates");
    for (const sx of [-1, 1]) {
      for (const dz of [-28, 0, 28]) {
        mbConc.addFlatQuad([sx * 11.6, 0.04, dz - 2.6], [sx * 11.6, 0.04, dz + 2.6], [sx * 15.6, 0.168, dz + 2.6], [sx * 15.6, 0.168, dz - 2.6], colWarmStone, { groundY: 0.0 });
        for (let g = -5; g <= 5; g++) mbIron.addBox(sx * 15.8, 0.168, dz + g * 0.44, 0.34, 0.02, 0.16, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (Lush Parque Morelos shade trees!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const mbConc = grp.addPrimitive(matConc, "c148_tree_pits");
    const mbBotA = grp.addPrimitive(matBot, "c148_trees_west");
    const mbBotB = grp.addPrimitive(matBot, "c148_trees_east");
    for (let i = 0; i < 9; i++) {
      const tz = -38.0 + i * 9.5;
      mbConc.addRing(-13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colIvory, { groundY: 0.16 });
      mbBotA.addTreeCluster(-13.6, 0.16, tz, 2, 1.2, 9.2 + (i % 3) * 0.7, colDark, i % 3 === 0 ? colJacaranda : i % 3 === 1 ? colPrimavera : colJade, { seed: 14801 + i * 29, canopyLatSegs: 11, canopyLonSegs: 13 });
      mbConc.addRing(13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colIvory, { groundY: 0.16 });
      mbBotB.addTreeCluster(13.6, 0.16, tz, 2, 1.2, 9.2 + (i % 3) * 0.7, colDark, i % 3 === 1 ? colJacaranda : i % 3 === 2 ? colPrimavera : colJade, { seed: 14851 + i * 31, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  const roofs = [];
  const addCalzadaBlock = (grpName, sideSign, seedShift) => {
    const grp = scene.createMeshGroup(grpName);
    const mbSt = grp.addPrimitive(matStucco, `${grpName}_calzada_facades`);
    const mbIron = grp.addPrimitive(matIron, `${grpName}_iron_balconies`);
    const mbGlow = grp.addPrimitive(matGlow, `${grpName}_warm_windows`);

    const zs = [-31, -10.5, 10.5, 31];
    const cols = [colCantera, colTerra, colWarmStone, colIvory];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i], cx = sideSign * 24.4, w = 15.6, d = 19.2;
      const floors = 2 + ((i + seedShift) % 4);
      const h = floors * 3.45;
      const col = cols[(i + seedShift) % cols.length];
      roofs.push({ cx, cz, w, d, y: 0.16 + h, whiteRoof: i % 2 === 0 });
      mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
      const fx = cx - sideSign * (w * 0.5);
      mbSt.addArcadeRow(fx - sideSign * 0.15, 0.16, cz, 4, 4.4, 3.6, 0.90, 0.54, colIvory, { yaw: sideSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, segs: 12, groundY: 0.16 });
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

  childNodes.push(addCalzadaBlock("North_Facade_Block_Stepped", -1, 0));
  childNodes.push(addCalzadaBlock("South_Facade_Block_Stepped", 1, 2));

  // 7. Terracotta_White_Azoteas_Parapets
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const mbAz = grp.addPrimitive(matStucco, "c148_azoteas_parapets");
    const mbEq = grp.addPrimitive(matIron, "c148_solar_hvac");
    const mbSky = grp.addPrimitive(matGlass, "c148_skylights");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colIvory : colTerra, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.50, r.cz + sz, r.w, 1.0, 0.30, colCantera, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCantera, { groundY: r.y });
      mbEq.addTube([[r.cx - 1.1, r.y + 1.32, r.cz - 4.2], [r.cx + 1.1, r.y + 1.32, r.cz - 4.2]], 0.20, 18, colIvory, { groundY: r.y });
      for (let t = 0; t < 10; t++) mbEq.addTube([[r.cx - 0.9 + t * 0.2, r.y + 1.2, r.cz - 4.1], [r.cx - 0.9 + t * 0.2, r.y + 0.24, r.cz - 2.7]], 0.022, 8, colDark, { groundY: r.y });
      mbSky.addLathe(r.cx, r.y + 0.26, r.cz + 1.8, [[1.4, 0.0], [0.92, 0.46], [0.0, 0.80]], 4, colIvory, { phase: Math.PI / 4, groundY: r.y });
      mbEq.addBox(r.cx - 2.2, r.y + 0.52, r.cz + 5.8, 2.0, 0.92, 1.4, colIvory, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // 8. Streetlamps_Bollards_Signage (Macrobús Calzada station canopy accent + arterial dual-arm lamps!)
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const mbIron = grp.addPrimitive(matIron, "c148_lamps_macrobus_shelter");
    const mbGlow = grp.addPrimitive(matGlow, "c148_lamp_heads");
    // Macrobús Calzada sheltered BRT waiting canopy centered on median (Z = -10..+10 m)
    mbIron.addBox(0, 3.65, 0, 4.4, 0.28, 18.0, colOrange, { groundY: 3.4 });
    for (const pz of [-8, 0, 8]) mbIron.addCylinder(0, 0.22, pz, 0.18, 0.16, 3.4, 14, colDark, { groundY: 0.2 });
    mbGlow.addBox(0, 3.48, 0, 3.6, 0.08, 16.0, colAmber, { groundY: 3.3, aoStrength: 0.04 });
    for (let z = -36; z <= 36; z += 12) {
      if (Math.abs(z) < 12) continue;
      mbIron.addCylinder(0, 0.18, z, 0.13, 0.09, 6.8, 12, colDark, { groundY: 0.18 });
      for (const sx of [-1, 1]) {
        mbIron.addTube([[0, 6.8, z], [sx * 1.75, 7.12, z]], 0.048, 8, colDark, { groundY: 6.5 });
        mbGlow.addBox(sx * 1.85, 7.05, z, 0.60, 0.12, 0.30, colAmber, { groundY: 6.5, aoStrength: 0.04 });
        mbIron.addLathe(sx * 12.2, 0.16, z, [[0.10, 0.0], [0.085, 0.85], [0.0, 0.92]], 14, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  scene.addNode({ name: "C148_Root", children: childNodes, isRoot: true, extras: { shardId: "C148", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C148", title: "Centro Historico Calzada Independencia Parque Morelos", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C148_centro_historico_calzada_independencia_parque.glb", builderScript: "build_C148.mjs",
    lat: 20.6806, lon: -103.3406, catedralOffsetM: [717.4, 0.0, -429.6], yawDeg: 4.0,
    dimensionsM: { widthX: 68.0, heightY: 18.0, depthZ: 92.0 }, uiAccentHex: "#FF6B00",
    parts: ["C148_Root", "Sidewalk_Banqueta_016m_BeveledCurb", "Wheelchair_Tactile_Corner_Ramps", "Recessed_Driveway_Aprons", "OffAsphalt_TreePits_Jacaranda_Primavera", "North_Facade_Block_Stepped", "South_Facade_Block_Stepped", "Terracotta_White_Azoteas_Parapets", "Streetlamps_Bollards_Signage"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C148_centro_historico_calzada_independencia_parque.glb:", JSON.stringify(stats));
}

buildCalzadaParqueMorelos();
