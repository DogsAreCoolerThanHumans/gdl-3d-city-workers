#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C78 — Estancia Corredor Av Guadalupe Tramo Clouthier
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "C78_estancia_corredor_av_guadalupe_tramo_clouthier.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildEstanciaGuadalupeClouthier() {
  const scene = new GltfSceneBuilder("C78_Estancia_Av_Guadalupe_Clouthier");
  const matConc = scene.addMaterial("Banqueta_Estancia_C78", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Fachadas_Estancia_C78", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matSteel = scene.addMaterial("Herreria_Solares_C78", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Estancia_C78", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Jacarandas_Primaveras_C78", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Tactil_Ambar_C78", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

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
  // Dimensions: widthX 68 (-34..+34), heightY 18, depthZ 92 (-46..+46) — Av. Guadalupe central road along Z, flanking North(-X) & South(+X) blocks!

  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const mb = grp.addPrimitive(matConc, "c78_road_and_banquetas_016m");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 92.0, colDark, { groundY: 0.0 });
    // Central curbed Av. Guadalupe median (X = -2.2..+2.2) + flanking 0.16m raised banquetas on ±X!
    mb.addBox(0, 0.09, 0, 4.4, 0.18, 84.0, colWhite, { groundY: 0.0 });
    mb.addBox(0, 0.18, 0, 3.6, 0.08, 82.4, colJade, { groundY: 0.12 });
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 22.8, 0.08, 0, 22.0, 0.16, 90.4, colCream, { groundY: 0.0 });
      mb.addBox(sx * 11.82, 0.085, 0, 0.28, 0.17, 90.8, colWhite, { groundY: 0.0 });
      for (let z = -42; z <= 42; z += 3.5) mb.addBox(sx * 14.2, 0.164, z, 4.2, 0.01, 0.04, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // 2. Wheelchair_Tactile_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "c78_corner_ramps");
    const mbGlow = grp.addPrimitive(matGlow, "c78_tactile_domes");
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
    const mbConc = grp.addPrimitive(matConc, "c78_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "c78_drain_grates");
    for (const sx of [-1, 1]) {
      for (const dz of [-28, 0, 28]) {
        mbConc.addFlatQuad([sx * 11.6, 0.04, dz - 2.6], [sx * 11.6, 0.04, dz + 2.6], [sx * 15.6, 0.168, dz + 2.6], [sx * 15.6, 0.168, dz - 2.6], colSand, { groundY: 0.0 });
        for (let g = -5; g <= 5; g++) mbSteel.addBox(sx * 15.8, 0.168, dz + g * 0.44, 0.34, 0.02, 0.16, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const mbConc = grp.addPrimitive(matConc, "c78_tree_pits");
    const mbBotA = grp.addPrimitive(matBot, "c78_trees_west");
    const mbBotB = grp.addPrimitive(matBot, "c78_trees_east");
    for (let i = 0; i < 9; i++) {
      const tz = -38.0 + i * 9.5;
      mbConc.addRing(-13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBotA.addTreeCluster(-13.6, 0.16, tz, 2, 1.2, 8.8 + (i % 3) * 0.7, colDark, i % 3 === 0 ? colJacaranda : i % 3 === 1 ? colPrimavera : colJade, { seed: 7801 + i * 29, canopyLatSegs: 11, canopyLonSegs: 13 });
      mbConc.addRing(13.6, 0.16, tz, 0.75, 1.02, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBotB.addTreeCluster(13.6, 0.16, tz, 2, 1.2, 8.8 + (i % 3) * 0.7, colDark, i % 3 === 1 ? colJacaranda : i % 3 === 2 ? colPrimavera : colJade, { seed: 7851 + i * 31, canopyLatSegs: 11, canopyLonSegs: 13 });
      if (i % 2 === 0) mbBotA.addTreeCluster(0, 0.22, tz, 1, 0.0, 9.2, colDark, i % 4 === 0 ? colPrimavera : colJade, { seed: 7890 + i * 17, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  const roofs = [];
  const addSteppedSideBlock = (grpName, sideSign, seedShift) => {
    const grp = scene.createMeshGroup(grpName);
    const mbSt = grp.addPrimitive(matStucco, `${grpName}_facades`);
    const mbGlass = grp.addPrimitive(matGlass, `${grpName}_windows`);
    const mbSteel = grp.addPrimitive(matSteel, `${grpName}_balconies`);
    const mbGlow = grp.addPrimitive(matGlow, `${grpName}_warm_storefronts`);

    const zs = [-31, -10.5, 10.5, 31];
    const cols = [colCream, colSand, colTerra, colWhite];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i], cx = sideSign * 24.4, w = 15.6, d = 19.2;
      const floors = 2 + ((i + seedShift) % 4); // 2 to 5 stories stepped!
      const h = floors * 3.35;
      const col = cols[(i + seedShift) % cols.length];
      roofs.push({ cx, cz, w, d, y: 0.16 + h, whiteRoof: col !== colTerra });
      mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
      mbSt.addCorniceProfile(cx, 0.16 + h - 0.3, cz, 0, 0.60, null, colWhite, { wrapRect: [w + 0.4, d + 0.4], height: 0.66, groundY: h });
      const fx = cx - sideSign * (w * 0.5);
      mbGlow.addBox(fx - sideSign * 0.14, 3.85, cz, 0.12, 0.38, d * 0.65, colAmber, { groundY: 3.4, aoStrength: 0.04 });
      for (let f = 0; f < floors; f++) {
        const fy = 0.16 + f * 3.35;
        for (let b = -2; b <= 2; b++) {
          const wz = cz + b * 3.4;
          mbGlass.addBox(fx - sideSign * 0.05, fy + 1.45, wz, 0.10, f === 0 ? 2.6 : 1.9, 2.2, colDark, { groundY: fy });
          if (f > 0) {
            mbSt.addBox(fx - sideSign * 0.44, fy + 0.24, wz, 0.88, 0.20, 2.5, colWhite, { groundY: fy });
            mbSteel.addTube([[fx - sideSign * 0.84, fy + 1.12, wz - 1.2], [fx - sideSign * 0.84, fy + 1.12, wz + 1.2]], 0.028, 6, colDark, { groundY: fy });
            for (let p = -3; p <= 3; p++) mbSteel.addCylinder(fx - sideSign * 0.84, fy + 0.34, wz + p * 0.36, 0.014, 0.014, 0.78, 5, colDark, { groundY: fy });
          }
        }
      }
    }
    return scene.addNode({ name: grpName, mesh: grp.index });
  };

  // 5 & 6. North_Facade_Block_Stepped & South_Facade_Block_Stepped
  childNodes.push(addSteppedSideBlock("North_Facade_Block_Stepped", -1, 0));
  childNodes.push(addSteppedSideBlock("South_Facade_Block_Stepped", 1, 2));

  // 7. Terracotta_White_Azoteas_Parapets
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const mbAz = grp.addPrimitive(matStucco, "c78_azoteas_parapets");
    const mbEq = grp.addPrimitive(matSteel, "c78_solar_hvac_tinacos");
    const mbSky = grp.addPrimitive(matGlass, "c78_skylights");
    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.50, r.cz + sz, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbEq.addTube([[r.cx - 1.1, r.y + 1.32, r.cz - 4.2], [r.cx + 1.1, r.y + 1.32, r.cz - 4.2]], 0.20, 18, colWhite, { groundY: r.y });
      for (let t = 0; t < 10; t++) mbEq.addTube([[r.cx - 0.9 + t * 0.2, r.y + 1.2, r.cz - 4.1], [r.cx - 0.9 + t * 0.2, r.y + 0.24, r.cz - 2.7]], 0.022, 8, colDark, { groundY: r.y });
      mbSky.addLathe(r.cx, r.y + 0.26, r.cz + 1.8, [[1.4, 0.0], [0.92, 0.46], [0.0, 0.80]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbEq.addBox(r.cx - 2.2, r.y + 0.52, r.cz + 5.8, 2.0, 0.92, 1.4, colWhite, { groundY: r.y });
      mbEq.addRing(r.cx - 2.2, r.y + 1.00, r.cz + 5.8, 0.30, 0.42, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // 8. Streetlamps_Bollards_Signage
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const mbSteel = grp.addPrimitive(matSteel, "c78_lamps_bollards_signs");
    const mbGlow = grp.addPrimitive(matGlow, "c78_lamp_heads");
    for (let z = -36; z <= 36; z += 12) {
      mbSteel.addCylinder(0, 0.18, z, 0.13, 0.09, 6.8, 12, colDark, { groundY: 0.18 });
      for (const sx of [-1, 1]) {
        mbSteel.addTube([[0, 6.8, z], [sx * 1.75, 7.12, z]], 0.048, 8, colDark, { groundY: 6.5 });
        mbGlow.addBox(sx * 1.85, 7.05, z, 0.60, 0.12, 0.30, colAmber, { groundY: 6.5, aoStrength: 0.04 });
        mbSteel.addLathe(sx * 12.2, 0.16, z, [[0.10, 0.0], [0.085, 0.85], [0.0, 0.92]], 14, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  scene.addNode({ name: "C78_Root", children: childNodes, isRoot: true, extras: { shardId: "C78", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C78", title: "Estancia Corredor Av Guadalupe Tramo Clouthier", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C78_estancia_corredor_av_guadalupe_tramo_clouthier.glb", builderScript: "build_C78.mjs",
    lat: 20.6672, lon: -103.4235, catedralOffsetM: [-7901.3, 0.0, 1054.0], yawDeg: 86.0,
    dimensionsM: { widthX: 68.0, heightY: 18.0, depthZ: 92.0 }, uiAccentHex: "#FFB74D",
    parts: ["C78_Root", "Sidewalk_Banqueta_016m_BeveledCurb", "Wheelchair_Tactile_Corner_Ramps", "Recessed_Driveway_Aprons", "OffAsphalt_TreePits_Jacaranda_Primavera", "North_Facade_Block_Stepped", "South_Facade_Block_Stepped", "Terracotta_White_Azoteas_Parapets", "Streetlamps_Bollards_Signage"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C78_estancia_corredor_av_guadalupe_tramo_clouthier.glb:", JSON.stringify(stats));
}

buildEstanciaGuadalupeClouthier();
