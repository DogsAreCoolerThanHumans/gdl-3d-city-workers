#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L129 — Casa de la Cultura Jalisciense Fachada
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L129_casa_de_la_cultura_jalisciense_fachada.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildCasaCulturaJalisciense() {
  const scene = new GltfSceneBuilder("L129_Casa_de_la_Cultura_Jalisciense_Fachada");

  const matStone = scene.addMaterial("Cantera_CasaCultura_L129", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matRelief = scene.addMaterial("Relieves_Escultoricos_L129", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.08, roughnessFactor: 0.72 });
  const matIron = scene.addMaterial("Herreria_Cultural_L129", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Ventanales_Biblioteca_L129", { baseColorFactor: [0.28, 0.26, 0.24, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Jardines_AguaAzul_L129", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Reflectores_Cantera_Ambar_L129", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Iconic 1955–1959 Casa de la Cultura Jalisciense at Parque Agua Azul (Constituyentes & Calzada Independencia): 46 x 18 x 38 m!

  // 1. Plaza_Plinth_And_Steps (Monumental terraced civic forecourt & broad ceremonial approach steps!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matStone, "casacultura_plaza_steps");
    mb.addBox(0, 0.08, 0, 46.0, 0.16, 38.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.48, -3.5, 40.0, 0.64, 24.0, colIvory, { groundY: 0.16 });
    for (let s = 0; s < 5; s++) mb.addBox(0, 0.22 + s * 0.13, 12.2 - s * 0.65, 26.0, 0.14, 0.70, colIvory, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Monolithic symmetrical 3-story civic palace with central drum rotunda!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStone, "casacultura_palace_volumes");
    mb.addBox(0, 7.6, -4.5, 36.0, 13.6, 18.0, colCantera, { groundY: 0.8 });
    mb.addCylinder(0, 0.8, -5.5, 9.2, 9.2, 16.4, 32, colWarmStone, { groundY: 0.8 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Monumental 10-column neoclassical portico colonnade + sculpted Jalisco mural relief frieze!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSt = grp.addPrimitive(matStone, "casacultura_grand_colonnade");
    const mbRel = grp.addPrimitive(matRelief, "casacultura_sculptural_frieze");

    // 8 Tall fluted monumental portico columns supporting front entablature (+6.8 Z)
    for (let i = 0; i < 8; i++) {
      const cx = -15.4 + i * 4.4;
      mbSt.addCylinder(cx, 0.8, 6.8, 0.56, 0.48, 12.6, 22, colIvory, { flutes: 14, fluteDepth: 0.07, rings: 4, groundY: 0.8 });
      mbSt.addBox(cx, 1.05, 6.8, 1.45, 0.52, 1.45, colWarmStone, { groundY: 0.8 });
      mbSt.addBox(cx, 13.45, 6.8, 1.42, 0.48, 1.42, colWarmStone, { groundY: 13.0 });
    }
    mbSt.addBox(0, 14.3, 6.8, 34.4, 1.4, 2.6, colCantera, { groundY: 13.6 });
    // Sculptural Mesoamerican/Jalisco bas-relief stone panels spanning the attic frieze!
    for (let r = -7; r <= 7; r++) {
      mbRel.addBox(r * 2.1, 14.3, 8.18, 1.65, 1.05, 0.22, Math.abs(r) % 2 === 0 ? colTerra : colWarmStone, { groundY: 13.8 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "casacultura_tall_windows");
    const mbIron = grp.addPrimitive(matIron, "casacultura_bronze_frames");
    const mbGlow = grp.addPrimitive(matGlow, "casacultura_warm_interior_glow");
    for (let i = -3; i <= 3; i++) {
      const wx = i * 4.4;
      mbGlass.addBox(wx, 7.6, 4.56, 2.6, 10.6, 0.14, colDark, { groundY: 1.5 });
      mbGlow.addBox(wx, 7.6, 4.42, 2.3, 9.8, 0.06, shadeColor(colAmber, 0.56), { groundY: 1.5, aoStrength: 0.08 });
      for (let y = 3.5; y <= 11.5; y += 2.6) mbIron.addBox(wx, y, 4.65, 2.7, 0.12, 0.18, colDark, { groundY: y });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "casacultura_entablature_cornices");
    mb.addCorniceProfile(0, 14.8, -4.5, 0, 0.88, null, colIvory, { wrapRect: [36.8, 18.8], height: 0.96, groundY: 14.4 });
    mb.addRing(0, 16.8, -5.5, 8.9, 9.8, 0.72, 36, colIvory, { groundY: 16.5 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Shallow modernist ribbed cupola dome over auditorium rotunda + terracotta azotea!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSt = grp.addPrimitive(matStone, "casacultura_rotunda_cupola");
    const mbRel = grp.addPrimitive(matRelief, "casacultura_terracotta_azotea");
    mbSt.addLathe(0, 17.2, -5.5, [[8.9, 0.0], [6.8, 0.55], [3.6, 0.88], [0.0, 1.05]], 32, colTerra, { groundY: 17.0 });
    mbRel.addBox(0, 14.5, -4.5, 35.2, 0.12, 17.2, colTerra, { groundY: 14.4 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush Parque Agua Azul trees, colonial plaza lanterns & glowing colonnade uplights!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "casacultura_agua_azul_trees");
    const mbIron = grp.addPrimitive(matIron, "casacultura_lamps_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "casacultura_uplights_globes");

    for (const [tx, tz, sd] of [
      [-19, 14, 1291], [19, 14, 1292], [-20, 2, 1293], [20, 2, 1294],
      [-20, -12, 1295], [20, -12, 1296], [-10, -16, 1297], [0, -16, 1298], [10, -16, 1299],
      [-12, 16, 1300], [12, 16, 1301],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.4, 9.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let i = 0; i < 8; i++) mbGlow.addCylinder(-15.4 + i * 4.4, 0.80, 7.8, 0.18, 0.16, 0.22, 12, colOrange, { groundY: 0.8, aoStrength: 0.04 });
    for (const lx of [-15, -5, 5, 15]) {
      mbIron.addLathe(lx, 0.16, 16.5, [[0.18, 0.0], [0.10, 4.6], [0.18, 4.8]], 12, colDark, { groundY: 0.16 });
      mbGlow.addSphere(lx, 5.2, 16.5, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L129_Root", children: childNodes, isRoot: true, extras: { shardId: "L129", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L129", title: "Casa de la Cultura Jalisciense Fachada", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L129_casa_de_la_cultura_jalisciense_fachada.glb", builderScript: "build_L129.mjs",
    lat: 20.6608, lon: -103.3504, catedralOffsetM: [-301.5, 0.0, 1762.6], yawDeg: 0.0,
    dimensionsM: { widthX: 46.0, heightY: 18.0, depthZ: 38.0 }, uiAccentHex: "#FF6B00",
    parts: ["L129_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L129_casa_de_la_cultura_jalisciense_fachada.glb:", JSON.stringify(stats));
}

buildCasaCulturaJalisciense();
