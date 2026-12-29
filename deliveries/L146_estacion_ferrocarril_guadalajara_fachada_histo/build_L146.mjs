#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L146 — Estación Ferrocarril Guadalajara Fachada Histórica
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L146_estacion_ferrocarril_guadalajara_fachada_histo.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildEstacionFerrocarril() {
  const scene = new GltfSceneBuilder("L146_Estacion_Ferrocarril_Guadalajara_Historica");

  const matConc = scene.addMaterial("Explanada_Estacion_L146", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStone = scene.addMaterial("Cantera_Estacion_L146", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.76 });
  const matIron = scene.addMaterial("Marquesina_Reloj_Hierro_L146", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Ventanales_Estacion_L146", { baseColorFactor: [0.28, 0.26, 0.24, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Estacion_L146", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Reloj_Y_Faroles_Ambar_L146", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Iconic 1960 modernist-monumental Ferrocarriles Nacionales Guadalajara Station on Av. Washington: 66 x 38 m, height 17.8 m!

  // 1. Plaza_Plinth_And_Steps (Grounded 0.16m station arrival apron + grand entrance steps!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "estacion_plaza_apron_steps");
    mb.addBox(0, 0.02, 0, 66.0, 0.04, 38.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, -1.5, 64.0, 0.16, 33.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.085, 15.02, 64.4, 0.17, 0.28, colIvory, { groundY: 0.0 });
    for (let s = 0; s < 4; s++) mb.addBox(0, 0.22 + s * 0.14, 12.6 - s * 0.55, 22.0, 0.14, 0.60, colIvory, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Monumental double-height vaulted ticketing concourse hall + symmetrical flanking wings!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStone, "estacion_concourse_and_wings");
    mb.addBox(0, 7.6, -4.5, 26.0, 14.0, 18.0, colCantera, { groundY: 0.6 });
    mb.addBox(-21.5, 5.2, -5.0, 17.0, 9.6, 15.0, colWarmStone, { groundY: 0.6 });
    mb.addBox(21.5, 5.2, -5.0, 17.0, 9.6, 15.0, colWarmStone, { groundY: 0.6 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Iconic towering concrete brise-soleil portal colonnade + dramatic cantilevered steel marquee!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSt = grp.addPrimitive(matStone, "estacion_monumental_colonnade");
    const mbIron = grp.addPrimitive(matIron, "estacion_cantilevered_canopy");

    // 7 Monumental fluted facade piers across the central ticket-hall portal
    for (let i = -3; i <= 3; i++) mbSt.addBox(i * 3.8, 7.6, 5.2, 0.85, 14.0, 1.45, colIvory, { groundY: 0.6 });
    // Flanking wing ground-level arched waiting portales
    mbSt.addArcadeRow(-21.5, 0.6, 3.2, 4, 4.0, 4.6, 1.15, 0.56, colIvory, { segs: 14, groundY: 0.6 });
    mbSt.addArcadeRow(21.5, 0.6, 3.2, 4, 4.0, 4.6, 1.15, 0.56, colIvory, { segs: 14, groundY: 0.6 });
    // Signature sweeping cantilevered station arrival canopy over entry stairs
    mbIron.addBox(0, 5.6, 8.6, 26.8, 0.45, 7.2, colDark, { groundY: 5.2 });
    for (let r = -6; r <= 6; r++) mbIron.addBox(r * 2.1, 5.85, 8.6, 0.16, 0.24, 7.0, colJade, { groundY: 5.5 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Towering recessed concourse curtain wall + heritage brass mullion grid!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "estacion_concourse_glazing");
    const mbIron = grp.addPrimitive(matIron, "estacion_brass_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "estacion_warm_hall_glow");

    mbGlass.addBox(0, 7.6, 4.6, 24.4, 13.0, 0.18, colDark, { groundY: 0.8 });
    mbGlow.addBox(0, 7.6, 4.4, 23.2, 11.8, 0.08, shadeColor(colAmber, 0.50), { groundY: 0.8, aoStrength: 0.08 });
    for (let y = 2.4; y <= 12.8; y += 2.6) mbIron.addBox(0, y, 4.78, 24.8, 0.14, 0.24, colDark, { groundY: y });
    for (const cx of [-21.5, 21.5]) {
      for (let w = -2; w <= 2; w++) mbGlass.addBox(cx + w * 3.1, 7.4, 2.58, 2.2, 3.0, 0.12, colDark, { groundY: 5.5 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Stepped stone entablature + iconic central illuminated station clock medallion!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mbSt = grp.addPrimitive(matStone, "estacion_cornices_clock_housing");
    const mbGlow = grp.addPrimitive(matGlow, "estacion_clock_face_glow");
    mbSt.addCorniceProfile(0, 14.3, -4.5, 0, 0.92, null, colIvory, { wrapRect: [26.8, 18.8], height: 0.98, groundY: 13.8 });
    mbSt.addCorniceProfile(-21.5, 9.8, -5.0, 0, 0.72, null, colIvory, { wrapRect: [17.6, 15.6], height: 0.78, groundY: 9.4 });
    mbSt.addCorniceProfile(21.5, 9.8, -5.0, 0, 0.72, null, colIvory, { wrapRect: [17.6, 15.6], height: 0.78, groundY: 9.4 });
    // Historic illuminated circular station clock & hands crowning central facade!
    mbSt.addRing(0, 12.6, 5.85, 1.35, 1.65, 0.28, 32, colDark, { groundY: 11.0 });
    mbGlow.addCylinder(0, 12.6, 5.75, 1.32, 1.32, 0.14, 32, colAmber, { groundY: 11.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic sawtooth barrel-vaulted train-shed roof canopy behind main concourse!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSt = grp.addPrimitive(matStone, "estacion_azotea_and_shed");
    const mbIron = grp.addPrimitive(matIron, "trainshed_arched_trusses");

    // 5 Barrel-vaulted train-shed steel arches spanning rear boarding platform (-17..-13.5 Z)
    for (let i = 0; i < 9; i++) {
      const x = -28.0 + i * 7.0;
      const pts = [];
      for (let s = 0; s <= 16; s++) {
        const a = (Math.PI * s) / 16;
        pts.push([x, 14.8 + 2.8 * Math.sin(a), -4.5 - 8.5 * Math.cos(a)]);
      }
      mbIron.addTube(pts, 0.18, 12, colJade, { groundY: 14.5 });
    }
    mbSt.addBox(-21.5, 10.15, -5.0, 16.4, 0.12, 14.4, colTerra, { groundY: 10.0 });
    mbSt.addBox(21.5, 10.15, -5.0, 16.4, 0.12, 14.4, colTerra, { groundY: 10.0 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush heritage trees, vintage iron platform lamps & glowing station sign!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "estacion_plaza_trees");
    const mbIron = grp.addPrimitive(matIron, "estacion_lamps_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "estacion_marquee_and_globes");

    for (const [tx, tz, sd] of [[-28, 12.2, 1461], [-18, 12.2, 1462], [18, 12.2, 1463], [28, 12.2, 1464], [-28, -15, 1465], [-10, -16, 1466], [10, -16, 1467], [28, -15, 1468], [-31, 0, 1469], [31, 0, 1470]]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 2, 1.4, 9.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let x = -28; x <= 28; x += 7.0) {
      mbIron.addLathe(x, 0.16, 14.2, [[0.18, 0.0], [0.10, 4.8], [0.18, 5.0]], 12, colDark, { groundY: 0.16 });
      mbGlow.addSphere(x, 5.4, 14.2, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.8, aoStrength: 0.04 });
    }
    mbGlow.addBox(0, 5.85, 12.3, 18.0, 0.56, 0.16, colAmber, { groundY: 5.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L146_Root", children: childNodes, isRoot: true, extras: { shardId: "L146", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L146", title: "Estacion Ferrocarril Guadalajara Fachada Historica", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L146_estacion_ferrocarril_guadalajara_fachada_histo.glb", builderScript: "build_L146.mjs",
    lat: 20.6594, lon: -103.3554, catedralOffsetM: [-821.3, 0.0, 1917.6], yawDeg: 0.0,
    dimensionsM: { widthX: 66.0, heightY: 18.0, depthZ: 38.0 }, uiAccentHex: "#2D6A4F",
    parts: ["L146_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L146_estacion_ferrocarril_guadalajara_fachada_histo.glb:", JSON.stringify(stats));
}

buildEstacionFerrocarril();
