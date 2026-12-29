#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P31 — Pack Unidades HVAC Chillers y Ductos de Azotea Comercial
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P31_pack_unidades_hvac_chillers_ductos_azotea.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAzoteaHvacPack() {
  const scene = new GltfSceneBuilder("P31_Pack_Unidades_HVAC_Chillers_Ductos");

  const matConc = scene.addMaterial("Base_Concreto_Equipos_P31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matGalv = scene.addMaterial("Acero_Galvanizado_Ductos_P31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matUnit = scene.addMaterial("Carcasas_HVAC_Comercial_P31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.34, roughnessFactor: 0.44 });
  const matDark = scene.addMaterial("Serpentines_Y_Rejillas_P31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.62, roughnessFactor: 0.48 });
  const matScreen = scene.addMaterial("Celosia_Acustica_Bronce_P31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.72, roughnessFactor: 0.36 });

  const colLight = hexToLinear("#D6D1C8");
  const colMid = hexToLinear("#B4AEA4");
  const colGrey = hexToLinear("#6E6A65");
  const colDark = hexToLinear("#43403D");
  const colIvory = hexToLinear("#E8E3DA");
  const colGold = hexToLinear("#D8914E");

  const childNodes = [];
  // Dimensions: 28 x 20 m (-14..+14 X, -10..+10 Z), heightY ~4.1 m

  // 1. Roof_Equipment_Pads_Curbs
  {
    const grp = scene.createMeshGroup("Roof_Equipment_Pads_Curbs");
    const mb = grp.addPrimitive(matConc, "equipment_concrete_pads");
    mb.addBox(0, 0.14, 0, 27.8, 0.28, 19.8, colIvory, { groundY: 0.0, aoStrength: 0.26 });
    // Vibration-isolated raised concrete housekeeping pads under HVAC & chiller rows
    for (const [px, pz, pw, pd] of [[-7.2, -5.2, 11.2, 6.2], [7.2, -5.2, 11.2, 6.2], [-6.8, 5.2, 11.8, 6.4], [6.8, 5.2, 11.8, 6.4]]) {
      mb.addBox(px, 0.42, pz, pw, 0.28, pd, colMid, { groundY: 0.28 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Equipment_Pads_Curbs", mesh: grp.index }));
  }

  // 2. MultiFan_HVAC_Package_Units (4 Heavy commercial multi-fan rooftop package units!)
  {
    const grp = scene.createMeshGroup("MultiFan_HVAC_Package_Units");
    const mbUnit = grp.addPrimitive(matUnit, "hvac_package_housings");
    const mbDark = grp.addPrimitive(matDark, "finned_coils_and_fans");

    for (const [ux, uz] of [[-9.6, -5.2], [-4.8, -5.2], [4.8, -5.2], [9.6, -5.2]]) {
      mbUnit.addBox(ux, 1.56, uz, 3.8, 1.98, 4.8, colLight, { groundY: 0.56 });
      // Access service doors + louvered condenser coil fins on both sides
      for (let f = 0; f < 10; f++) {
        mbDark.addBox(ux, 0.85 + f * 0.15, uz + 2.43, 3.2, 0.045, 0.06, colGrey, { groundY: 0.56 });
        mbDark.addBox(ux, 0.85 + f * 0.15, uz - 2.43, 3.2, 0.045, 0.06, colGrey, { groundY: 0.56 });
      }
      // 4 High-detail rooftop axial fan shrouds + 6-blade fan impellers + concentric safety grilles per unit!
      for (const [fx, fz] of [[-0.95, -1.1], [0.95, -1.1], [-0.95, 1.1], [0.95, 1.1]]) {
        const cx = ux + fx, cz = uz + fz;
        mbDark.addRing(cx, 2.55, cz, 0.56, 0.68, 0.28, 36, colDark, { groundY: 2.5 });
        mbUnit.addCylinder(cx, 2.56, cz, 0.14, 0.14, 0.16, 20, colGrey, { groundY: 2.5 });
        for (let b = 0; b < 6; b++) {
          const a = (TAU * b) / 6;
          mbDark.addBox(cx + 0.30 * Math.cos(a), 2.64, cz + 0.30 * Math.sin(a), 0.42, 0.04, 0.14, colDark, { yaw: -a, groundY: 2.5 });
        }
        for (const gr of [0.22, 0.36, 0.50]) mbUnit.addRing(cx, 2.82, cz, gr - 0.015, gr + 0.015, 0.02, 28, colMid, { groundY: 2.8 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiFan_HVAC_Package_Units", mesh: grp.index }));
  }

  // 3. Industrial_Chiller_Modules (2 Huge V-coil industrial commercial water chillers!)
  {
    const grp = scene.createMeshGroup("Industrial_Chiller_Modules");
    const mbUnit = grp.addPrimitive(matUnit, "industrial_chiller_frames");
    const mbDark = grp.addPrimitive(matDark, "chiller_vcoils_and_compressors");

    for (const [cx, cz] of [[-6.8, 5.2], [6.8, 5.2]]) {
      // Heavy industrial steel skid frame + twin screw compressor drums + insulated evaporator barrel
      mbUnit.addBox(cx, 0.72, cz, 10.6, 0.32, 3.6, colDark, { groundY: 0.56 });
      mbUnit.addTube([[cx - 4.4, 1.25, cz], [cx + 4.4, 1.25, cz]], 0.42, 24, colGrey, { groundY: 0.8 });
      // 8 Angled V-bank aluminum finned condenser coils + 16 top condenser fan cowls & safety wire rings per chiller!
      for (let i = 0; i < 8; i++) {
        const bx = cx - 4.5 + i * 1.28;
        mbDark.addFlatQuad([bx - 0.58, 1.05, cz - 1.55], [bx + 0.58, 1.05, cz - 1.55], [bx + 0.58, 2.65, cz - 0.55], [bx - 0.58, 2.65, cz - 0.55], colMid, { groundY: 1.0 });
        mbDark.addFlatQuad([bx - 0.58, 2.65, cz + 0.55], [bx + 0.58, 2.65, cz + 0.55], [bx + 0.58, 1.05, cz + 1.55], [bx - 0.58, 1.05, cz + 1.55], colMid, { groundY: 1.0 });
        for (const fz of [-0.75, 0.75]) {
          mbDark.addRing(bx, 2.75, cz + fz, 0.46, 0.58, 0.34, 32, colDark, { groundY: 2.7 });
          mbUnit.addRing(bx, 3.08, cz + fz, 0.24, 0.28, 0.02, 24, colMid, { groundY: 3.0 });
          mbUnit.addRing(bx, 3.08, cz + fz, 0.40, 0.44, 0.02, 24, colMid, { groundY: 3.0 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Industrial_Chiller_Modules", mesh: grp.index }));
  }

  // 4. Galvanized_Supply_Return_Ducts (Insulated galvanized supply/return trunks & pipe racks!)
  {
    const grp = scene.createMeshGroup("Galvanized_Supply_Return_Ducts");
    const mbGalv = grp.addPrimitive(matGalv, "galvanized_ductwork_trunks");
    const mbDark = grp.addPrimitive(matDark, "duct_flanges_and_supports");

    // Central east-west insulated main galvanized supply & return trunk ducts with flanged standing seams!
    for (const [dz, dw, dh] of [[-0.65, 1.15, 0.85], [0.85, 0.95, 0.75]]) {
      mbGalv.addBox(0, 1.45, dz, 24.4, dh, dw, colIvory, { groundY: 0.8 });
      for (let x = -12.0; x <= 12.0; x += 1.6) {
        mbDark.addBox(x, 1.45, dz, 0.08, dh + 0.12, dw + 0.12, colGrey, { groundY: 0.8 });
        // Vibration-isolated galvanized steel H-frame pipe support pedestals
        mbDark.addCylinder(x, 0.28, dz - dw * 0.55, 0.032, 0.032, 0.75, 10, colDark, { groundY: 0.28 });
        mbDark.addCylinder(x, 0.28, dz + dw * 0.55, 0.032, 0.032, 0.75, 10, colDark, { groundY: 0.28 });
      }
    }
    // Branch duct risers & insulated chilled-water stainless supply/return pipelines connecting chillers
    for (const bx of [-9.6, -4.8, 4.8, 9.6]) {
      mbGalv.addBox(bx, 1.45, -2.0, 0.85, 0.72, 2.2, colLight, { groundY: 0.8 });
      mbGalv.addTube([[bx, 1.25, 3.4], [bx, 1.25, 0.85]], 0.12, 16, colIvory, { groundY: 1.0 });
      mbGalv.addTube([[bx + 0.35, 1.25, 3.4], [bx + 0.35, 1.25, 0.85]], 0.12, 16, colGold, { groundY: 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Galvanized_Supply_Return_Ducts", mesh: grp.index }));
  }

  // 5. Louvered_Acoustic_Privacy_Screens (Perimeter bronze architectural acoustic louver walls!)
  {
    const grp = scene.createMeshGroup("Louvered_Acoustic_Privacy_Screens");
    const mbScr = grp.addPrimitive(matScreen, "acoustic_privacy_louvers");
    const mbDark = grp.addPrimitive(matDark, "screen_structural_posts");

    for (const sz of [-9.5, 9.5]) {
      for (let x = -13.5; x <= 13.5; x += 2.7) mbDark.addBox(x, 1.85, sz, 0.16, 3.15, 0.16, colDark, { groundY: 0.28 });
      for (let lv = 0; lv < 10; lv++) mbScr.addBox(0, 0.55 + lv * 0.29, sz, 27.2, 0.14, 0.24, lv % 2 === 0 ? colGold : colMid, { groundY: 0.4 });
    }
    for (const sx of [-13.5, 13.5]) {
      for (let z = -9.5; z <= 9.5; z += 2.7) mbDark.addBox(sx, 1.85, z, 0.16, 3.15, 0.16, colDark, { groundY: 0.28 });
      for (let lv = 0; lv < 10; lv++) mbScr.addBox(sx, 0.55 + lv * 0.29, 0, 0.24, 0.14, 19.0, lv % 2 === 0 ? colGold : colMid, { groundY: 0.4 });
    }
    childNodes.push(scene.addNode({ name: "Louvered_Acoustic_Privacy_Screens", mesh: grp.index }));
  }

  // 6. Exhaust_Stacks_And_Catwalks (Tall stainless exhaust stacks + elevated steel grating catwalk!)
  {
    const grp = scene.createMeshGroup("Exhaust_Stacks_And_Catwalks");
    const mbGalv = grp.addPrimitive(matGalv, "exhaust_stacks_and_catwalk");
    const mbDark = grp.addPrimitive(matDark, "catwalk_guardrails");

    // 4 Tall industrial kitchen/lab stainless exhaust stacks rising to Y = 4.15 m with rain cones
    for (const [ex, ez] of [[-12.2, -5.2], [12.2, -5.2], [-12.2, 5.2], [12.2, 5.2]]) {
      mbGalv.addCylinder(ex, 0.28, ez, 0.34, 0.30, 3.45, 22, colIvory, { groundY: 0.28 });
      mbGalv.addLathe(ex, 3.72, ez, [[0.56, 0.0], [0.38, 0.22], [0.0, 0.42]], 22, colMid, { groundY: 3.5 });
    }
    // Elevated maintenance crossover grating catwalk spanning across main ductwork at X = 0 (Z = -9..+9 m)
    for (let z = -8.5; z <= 8.5; z += 0.38) {
      mbGalv.addBox(0, 2.38, z, 1.15, 0.04, 0.14, colMid, { groundY: 2.3 });
    }
    for (const sx of [-0.58, 0.58]) {
      mbDark.addTube([[sx, 3.42, -8.6], [sx, 3.42, 8.6]], 0.032, 10, colGold, { groundY: 3.0 });
      for (let z = -8.4; z <= 8.4; z += 1.68) mbDark.addCylinder(sx, 0.28, z, 0.032, 0.032, 3.16, 10, colDark, { groundY: 0.28 });
    }
    childNodes.push(scene.addNode({ name: "Exhaust_Stacks_And_Catwalks", mesh: grp.index }));
  }

  scene.addNode({ name: "AzoteaHVAC_Root", children: childNodes, isRoot: true, extras: { shardId: "P31", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P31", title: "Pack Unidades HVAC Chillers y Ductos de Azotea Comercial", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P31_pack_unidades_hvac_chillers_ductos_azotea.glb", builderScript: "build_P31.mjs",
    lat: 20.67705, lon: -103.43215, catedralOffsetM: [-8800.6, 0.0, -36.5], yawDeg: 0.0,
    dimensionsM: { widthX: 28.0, heightY: 4.2, depthZ: 20.0 }, uiAccentHex: "#FFB74D",
    parts: ["AzoteaHVAC_Root", "Roof_Equipment_Pads_Curbs", "MultiFan_HVAC_Package_Units", "Industrial_Chiller_Modules", "Galvanized_Supply_Return_Ducts", "Louvered_Acoustic_Privacy_Screens", "Exhaust_Stacks_And_Catwalks"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P31_pack_unidades_hvac_chillers_ductos_azotea.glb:", JSON.stringify(stats));
}

buildAzoteaHvacPack();
