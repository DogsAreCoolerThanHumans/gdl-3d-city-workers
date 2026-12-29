#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L97 — Mercado Libertad San Juan de Dios Fachada
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L97_mercado_libertad_san_juan_de_dios_fachada.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMercadoSanJuanDeDios() {
  const scene = new GltfSceneBuilder("L97_Mercado_Libertad_San_Juan_de_Dios_Fachada");

  const matConc = scene.addMaterial("Concreto_Zohn_Mercado_L97", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78, doubleSided: true });
  const matBrick = scene.addMaterial("Celosia_Barro_Mercado_L97", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.82 });
  const matSteel = scene.addMaterial("Herreria_Rampas_L97", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Clerestorio_Mercado_L97", { baseColorFactor: [0.28, 0.26, 0.24, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Plaza_L97", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Letreros_Puestos_Ambar_L97", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Iconic 1958 Alejandro Zohn Modernist Concrete Masterpiece — Mercado Libertad (San Juan de Dios): 68 x 20 x 56 m!

  // 1. Plaza_Plinth_And_Steps (Calzada Independencia elevated plaza + iconic outdoor zig-zag concrete entry stairs!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "mercado_plaza_016m_and_stairs");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 56.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, -1.5, 66.0, 0.16, 51.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.085, 24.02, 66.4, 0.17, 0.28, colIvory, { groundY: 0.0 });
    for (let s = 0; s < 6; s++) mb.addBox(0, 0.24 + s * 0.16, 21.5 - s * 0.55, 24.0, 0.16, 0.60, colIvory, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (3-Level terraced modernist market decks & central open-air patio!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mbConc = grp.addPrimitive(matConc, "mercado_terraced_decks");
    const mbBrick = grp.addPrimitive(matBrick, "mercado_terracotta_celosias");

    // 3 Stepped market floor slabs (Planta Baja, Nivel 1 Fondas/Birria, Nivel 2 Artesanías)
    for (const [ly, w, d] of [[4.2, 56.0, 38.0], [8.6, 54.0, 36.0], [12.8, 52.0, 34.0]]) {
      mbConc.addBox(0, ly, -3.0, w, 0.48, d, colIvory, { groundY: ly - 0.2 });
    }
    // Signature Alejandro Zohn perforated terracotta clay brick celosía facade panels around lower tiers!
    mbBrick.addBox(0, 6.4, -3.0, 52.0, 12.0, 32.0, colTerra, { groundY: 0.3 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Monumental flared concrete Y-columns & deep cantilevered sun-shading market portales!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbConc = grp.addPrimitive(matConc, "zohn_flared_concrete_columns");
    for (let x = -24; x <= 24; x += 6.0) {
      for (const sz of [-21.0, 15.0]) {
        mbConc.addCylinder(x, 0.16, sz, 0.42, 0.62, 13.0, 16, colIvory, { groundY: 0.16 });
      }
    }
    mbConc.addArcadeRow(0, 0.16, 15.6, 10, 5.2, 4.4, 1.25, 0.62, colCantera, { segs: 14, groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Continuous sawtooth clerestory glazing bands + terracotta screen louvers!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "mercado_clerestory_glazing");
    const mbSteel = grp.addPrimitive(matSteel, "mercado_vertical_louvers");
    for (const fy of [6.4, 10.6]) {
      mbGlass.addBox(0, fy, 14.8, 50.0, 3.2, 0.16, colDark, { groundY: fy - 1.5 });
      for (let x = -24; x <= 24; x += 2.0) mbSteel.addBox(x, fy, 15.0, 0.14, 3.3, 0.36, colDark, { groundY: fy - 1.5 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "mercado_slab_cornices");
    mb.addCorniceProfile(0, 12.8, -3.0, 0, 0.85, null, colIvory, { wrapRect: [54.6, 36.6], height: 0.92, groundY: 12.4 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (WORLD-FAMOUS Alejandro Zohn 1958 Sawtooth Folded-Plate / Parabolic Concrete Shell Roof Bays soaring to Y = 19.6 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbConc = grp.addPrimitive(matConc, "zohn_parabolic_folded_shells");
    const mbGlass = grp.addPrimitive(matGlass, "zohn_shell_clerestory_windows");

    // 7 Iconic Rhythmic Thin-Shell Concrete Parabolic / Folded Vault Bays running East-West across the market roof!
    const bays = 7, bayW = 54.0 / bays, segs = 14;
    for (let b = 0; b < bays; b++) {
      const xStart = -27.0 + b * bayW, xEnd = xStart + bayW;
      for (let s = 0; s < segs; s++) {
        const u0 = s / segs, u1 = (s + 1) / segs;
        const x0 = xStart + bayW * u0, x1 = xStart + bayW * u1;
        // Sweeping hyperbolic-paraboloid wave cresting at Y = 19.4 m
        const y0 = 13.4 + 6.0 * Math.sin(Math.PI * u0), y1 = 13.4 + 6.0 * Math.sin(Math.PI * u1);
        mbConc.addFlatQuad([x0, y0, -20.5], [x1, y1, -20.5], [x1, y1, 14.5], [x0, y0, 14.5], b % 2 === 0 ? colIvory : colCantera, { groundY: 13.0 });
        mbConc.addFlatQuad([x0, y0 + 0.35, -20.5], [x0, y0 + 0.35, 14.5], [x1, y1 + 0.35, 14.5], [x1, y1 + 0.35, -20.5], colWarmStone, { groundY: 13.0 });
      }
      // Front & rear glazed parabolic arch clerestory tympanums!
      mbGlass.addBox((xStart + xEnd) * 0.5, 16.0, 14.4, bayW - 0.8, 4.4, 0.16, colDark, { groundY: 13.5 });
      mbGlass.addBox((xStart + xEnd) * 0.5, 16.0, -20.4, bayW - 0.8, 4.4, 0.16, colDark, { groundY: 13.5 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Bustling Calzada Independencia market plaza trees, glowing "MERCADO LIBERTAD" marquee & colonial lanterns!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "mercado_plaza_trees");
    const mbSteel = grp.addPrimitive(matSteel, "mercado_lamps_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "mercado_marquee_sign_globes");

    for (const [tx, tz, sd] of [
      [-29, 20, 9701], [-18, 20, 9702], [18, 20, 9703], [29, 20, 9704],
      [-31, 4, 9705], [31, 4, 9706], [-31, -12, 9707], [31, -12, 9708],
      [-16, -24, 9709], [0, -24, 9710], [16, -24, 9711],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.5, 9.0, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let x = -28; x <= 28; x += 7.0) {
      mbSteel.addLathe(x, 0.16, 22.8, [[0.16, 0.0], [0.10, 4.6], [0.16, 4.8]], 12, colDark, { groundY: 0.16 });
      mbGlow.addSphere(x, 5.2, 22.8, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    mbGlow.addBox(0, 13.4, 15.6, 22.0, 1.35, 0.22, colOrange, { groundY: 12.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L97_Root", children: childNodes, isRoot: true, extras: { shardId: "L97", architect: "Alejandro Zohn (1958)", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L97", title: "Mercado Libertad San Juan de Dios Fachada", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L97_mercado_libertad_san_juan_de_dios_fachada.glb", builderScript: "build_L97.mjs",
    lat: 20.6754, lon: -103.3396, catedralOffsetM: [821.3, 0.0, 146.1], yawDeg: 4.0,
    dimensionsM: { widthX: 68.0, heightY: 20.0, depthZ: 56.0 }, uiAccentHex: "#FF6B00",
    parts: ["L97_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L97_mercado_libertad_san_juan_de_dios_fachada.glb:", JSON.stringify(stats));
}

buildMercadoSanJuanDeDios();
