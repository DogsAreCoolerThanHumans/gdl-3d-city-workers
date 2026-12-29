#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P22 — Kit Esquinas Urbanas con Rampas para Silla de Ruedas y Bolardos
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P22_kit_esquinas_rampas_silla_ruedas_bolardos.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildEsquinasAccesiblesKit() {
  const scene = new GltfSceneBuilder("P22_Kit_Esquinas_Urbanas_Rampas_Bolardos");

  const matConc = scene.addMaterial("Banquetas_Esquinas_016m_P22", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matTact = scene.addMaterial("Tactil_Braille_Ambar_P22", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.48 });
  const matSteel = scene.addMaterial("Bolardos_Totems_Acero_P22", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matBot = scene.addMaterial("Maceteros_Esquina_P22", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });

  const colLight = hexToLinear("#DDD7CE");
  const colMid = hexToLinear("#C5BEB2");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colDark = hexToLinear("#3B3835");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 24 x 24 m (-12..+12 X/Z) — complete 4-quadrant accessible Zapopan intersection corner kit!

  // 1. Four_Corner_Banquetas_016m
  {
    const grp = scene.createMeshGroup("Four_Corner_Banquetas_016m");
    const mb = grp.addPrimitive(matConc, "four_corner_banquetas");
    mb.addBox(0, 0.02, 0, 24.0, 0.04, 24.0, colDark, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const qx = sx * 7.8, qz = sz * 7.8;
        mb.addBox(qx, 0.08, qz, 8.0, 0.16, 8.0, colLight, { groundY: 0.0 });
        mb.addCylinder(sx * 5.6, 0.0, sz * 5.6, 2.2, 2.1, 0.165, 28, colMid, { groundY: 0.0 });
        // Off-asphalt corner concrete planter boxes tucked cleanly inside each quadrant!
        mb.addBox(sx * 9.6, 0.42, sz * 9.6, 2.6, 0.52, 2.6, colMid, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Four_Corner_Banquetas_016m", mesh: grp.index }));
  }

  // 2. Flared_Wheelchair_Corner_Ramps (8 Dual-direction flared ADA ramps across all 4 corners!)
  {
    const grp = scene.createMeshGroup("Flared_Wheelchair_Corner_Ramps");
    const mb = grp.addPrimitive(matConc, "dual_flared_ada_ramps");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        // Two flared wheelchair ramps per corner facing both crosswalk axes!
        mb.addFlatQuad([sx * 3.8, 0.04, sz * 6.8], [sx * 3.8, 0.04, sz * 9.2], [sx * 5.6, 0.168, sz * 9.2], [sx * 5.6, 0.168, sz * 6.8], colLight, { groundY: 0.0 });
        mb.addFlatQuad([sx * 6.8, 0.04, sz * 3.8], [sx * 9.2, 0.04, sz * 3.8], [sx * 9.2, 0.168, sz * 5.6], [sx * 6.8, 0.168, sz * 5.6], colLight, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Flared_Wheelchair_Corner_Ramps", mesh: grp.index }));
  }

  // 3. Tactile_Warning_Dome_Pads (8 Embossed yellow Braille tactile warning mats with 320 domes!)
  {
    const grp = scene.createMeshGroup("Tactile_Warning_Dome_Pads");
    const mb = grp.addPrimitive(matTact, "braille_tactile_warning_domes");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        // Ramp A tactile mat
        mb.addBox(sx * 5.85, 0.166, sz * 8.0, 0.65, 0.016, 2.2, colAmber, { groundY: 0.16 });
        for (let i = 0; i < 10; i++) {
          for (let j = 0; j < 3; j++) {
            mb.addCylinder(sx * (5.65 + j * 0.20), 0.175, sz * (7.05 + i * 0.21), 0.032, 0.025, 0.016, 12, colOrange, { groundY: 0.16 });
          }
        }
        // Ramp B tactile mat
        mb.addBox(sx * 8.0, 0.166, sz * 5.85, 2.2, 0.016, 0.65, colAmber, { groundY: 0.16 });
        for (let i = 0; i < 10; i++) {
          for (let j = 0; j < 3; j++) {
            mb.addCylinder(sx * (7.05 + i * 0.21), 0.175, sz * (5.65 + j * 0.20), 0.032, 0.025, 0.016, 12, colOrange, { groundY: 0.16 });
          }
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Tactile_Warning_Dome_Pads", mesh: grp.index }));
  }

  // 4. Protective_Corner_Bollards (36 Powder-coated steel corner safety bollards!)
  {
    const grp = scene.createMeshGroup("Protective_Corner_Bollards");
    const mbSteel = grp.addPrimitive(matSteel, "powdercoated_corner_bollards");
    const mbTact = grp.addPrimitive(matTact, "bollard_reflective_rings");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let k = 0; k < 12; k++) {
          const a = (Math.PI * 0.5 * k) / 11;
          const bx = sx * (4.1 + 1.8 * Math.cos(a)), bz = sz * (4.1 + 1.8 * Math.sin(a));
          mbSteel.addLathe(bx, 0.16, bz, [[0.10, 0.0], [0.10, 0.12], [0.08, 0.88], [0.06, 0.96], [0.0, 0.99]], 34, colDark, { groundY: 0.16 });
          mbTact.addRing(bx, 0.78, bz, 0.078, 0.088, 0.08, 30, colAmber, { groundY: 0.7 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Protective_Corner_Bollards", mesh: grp.index }));
  }

  // 5. Crosswalk_Zebra_Slabs (4 Full high-visibility zebra pedestrian crosswalk sets!)
  {
    const grp = scene.createMeshGroup("Crosswalk_Zebra_Slabs");
    const mb = grp.addPrimitive(matConc, "zebra_crosswalk_stripes");
    for (const sz of [-8.0, 8.0]) {
      for (let i = -2; i <= 2; i++) mb.addBox(0, 0.048, sz + i * 0.82, 6.8, 0.018, 0.44, colLight, { groundY: 0.04 });
    }
    for (const sx of [-8.0, 8.0]) {
      for (let i = -2; i <= 2; i++) mb.addBox(sx + i * 0.82, 0.048, 0, 0.44, 0.018, 6.8, colLight, { groundY: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Crosswalk_Zebra_Slabs", mesh: grp.index }));
  }

  // 6. Corner_StreetName_Totems (4 Zapopan street-name signposts + ornamental corner planter agaves!)
  {
    const grp = scene.createMeshGroup("Corner_StreetName_Totems");
    const mbSteel = grp.addPrimitive(matSteel, "streetname_sign_totems");
    const mbBot = grp.addPrimitive(matBot, "corner_planter_agaves");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tx = sx * 6.4, tz = sz * 6.4;
        mbSteel.addCylinder(tx, 0.16, tz, 0.065, 0.055, 3.35, 16, colDark, { groundY: 0.16 });
        mbSteel.addBox(tx, 3.25, tz, 1.15, 0.24, 0.06, colJade, { groundY: 3.0 });
        mbSteel.addBox(tx, 2.95, tz, 0.06, 0.24, 1.15, colOrange, { groundY: 2.8 });
        // Sculpted ornamental planter agave cluster inside each corner planter box!
        const px = sx * 9.6, pz = sz * 9.6;
        for (let l = 0; l < 16; l++) {
          const a = (TAU * l) / 16;
          mbBot.addTube([[px, 0.68, pz], [px + 0.55 * Math.cos(a), 1.15, pz + 0.55 * Math.sin(a)], [px + 0.92 * Math.cos(a), 0.95, pz + 0.92 * Math.sin(a)]], 0.045, 8, colJade, { groundY: 0.65 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Corner_StreetName_Totems", mesh: grp.index }));
  }

  scene.addNode({ name: "EsquinasAccesibles_Root", children: childNodes, isRoot: true, extras: { shardId: "P22", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P22", title: "Kit Esquinas Urbanas con Rampas para Silla de Ruedas y Bolardos", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P22_kit_esquinas_rampas_silla_ruedas_bolardos.glb", builderScript: "build_P22.mjs",
    lat: 20.67395, lon: -103.42395, catedralOffsetM: [-7948.1, 0.0, 306.7], yawDeg: 14.5,
    dimensionsM: { widthX: 24.0, heightY: 3.6, depthZ: 24.0 }, uiAccentHex: "#FF6B00",
    parts: ["EsquinasAccesibles_Root", "Four_Corner_Banquetas_016m", "Flared_Wheelchair_Corner_Ramps", "Tactile_Warning_Dome_Pads", "Protective_Corner_Bollards", "Crosswalk_Zebra_Slabs", "Corner_StreetName_Totems"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P22_kit_esquinas_rampas_silla_ruedas_bolardos.glb:", JSON.stringify(stats));
}

buildEsquinasAccesiblesKit();
