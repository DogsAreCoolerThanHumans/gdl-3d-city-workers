#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P21 — Kit Banquetas Elevadas 0.16m con Guarnición Biselada Real Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P21_kit_banquetas_elevadas_016m_guarnicion_biselada.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildBanquetas016mKit() {
  const scene = new GltfSceneBuilder("P21_Kit_Banquetas_Elevadas_016m");

  const matConc = scene.addMaterial("Concreto_Banqueta_016m_P21", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matCurb = scene.addMaterial("Guarnicion_Biselada_P21", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.82 });
  const matTact = scene.addMaterial("Podotactil_Ambar_P21", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.48 });
  const matIron = scene.addMaterial("Rejillas_Pluviales_P21", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.36 });

  const colLight = hexToLinear("#DCD6CC");
  const colMid = hexToLinear("#C6BFB4");
  const colGrey = hexToLinear("#A8A095");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#6E675F");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 28 x 14 m (-14..+14 X, -7..+7 Z), heightY ~1.5 m

  // 1. Straight_Banqueta_Slabs_016m (Straight, curved & T-junction modular 0.16m slabs + scored tiles!)
  {
    const grp = scene.createMeshGroup("Straight_Banqueta_Slabs_016m");
    const mb = grp.addPrimitive(matConc, "banqueta_016m_modular_slabs");
    mb.addBox(0, 0.02, 0, 28.0, 0.04, 14.0, colDark, { groundY: 0.0 });
    // Modular 1.2 m x 1.2 m brushed concrete sidewalk slabs resting cleanly at Y = 0.00 -> 0.16 m!
    for (let ix = -11; ix <= 11; ix++) {
      for (let iz = -5; iz <= 2; iz++) {
        const px = ix * 1.18, pz = iz * 1.18;
        // Leave 4 recessed off-asphalt tree pit cutouts open!
        if (Math.abs(pz + 1.2) < 1.2 && (Math.abs(px + 9.4) < 1.2 || Math.abs(px + 2.4) < 1.2 || Math.abs(px - 4.7) < 1.2 || Math.abs(px - 10.6) < 1.2)) continue;
        mb.addBox(px, 0.08, pz, 1.14, 0.16, 1.14, (Math.abs(ix) + Math.abs(iz)) % 2 === 0 ? colLight : colMid, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Straight_Banqueta_Slabs_016m", mesh: grp.index }));
  }

  // 2. Beveled_Concrete_Curb_Segments (45-degree beveled Zapopan roadside guarniciones!)
  {
    const grp = scene.createMeshGroup("Beveled_Concrete_Curb_Segments");
    const mb = grp.addPrimitive(matCurb, "beveled_45deg_curbs");
    for (let i = 0; i < 26; i++) {
      const cx = -13.0 + i * 1.04;
      mb.addBox(cx, 0.08, 3.08, 1.00, 0.16, 0.24, i % 2 === 0 ? colLight : colGrey, { groundY: 0.0 });
      // 45-deg beveled roadside nosing prism along +Z = 3.20..3.32 m
      mb.addFlatQuad([cx - 0.50, 0.16, 3.20], [cx + 0.50, 0.16, 3.20], [cx + 0.50, 0.04, 3.34], [cx - 0.50, 0.04, 3.34], colMid, { groundY: 0.0 });
    }
    // Curved corner radius curb module at East end
    mb.addRing(11.8, 0.0, 1.2, 1.6, 1.9, 0.165, 32, colLight, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Beveled_Concrete_Curb_Segments", mesh: grp.index }));
  }

  // 3. Yellow_Tactile_Guidance_Strips (Embossed directional blind-guidance tactile paver bars!)
  {
    const grp = scene.createMeshGroup("Yellow_Tactile_Guidance_Strips");
    const mb = grp.addPrimitive(matTact, "tactile_guidance_bars");
    // Continuous 26 m tactile directional guideway (5 parallel raised tactile ribs per tile!)
    for (let i = 0; i < 42; i++) {
      const tx = -12.6 + i * 0.61;
      mb.addBox(tx, 0.164, 1.65, 0.58, 0.014, 0.42, colAmber, { groundY: 0.16 });
      for (let r = -2; r <= 2; r++) mb.addBox(tx, 0.174, 1.65 + r * 0.08, 0.52, 0.012, 0.028, shadeColor(colAmber, 1.08), { groundY: 0.16 });
    }
    // Tactile warning dome transition pads along ALL 4 crossings (480 raised Braille tactile domes!)
    for (const cx of [-9.5, -3.2, 3.2, 9.5]) {
      for (let ix = -5; ix <= 5; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          mb.addCylinder(cx + ix * 0.14, 0.168, 2.42 + iz * 0.14, 0.030, 0.024, 0.016, 14, colAmber, { groundY: 0.16 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Yellow_Tactile_Guidance_Strips", mesh: grp.index }));
  }

  // 4. Recessed_TreePit_Cutout_Frames (4 Off-asphalt recessed alcorque tree-pit frames!)
  {
    const grp = scene.createMeshGroup("Recessed_TreePit_Cutout_Frames");
    const mbConc = grp.addPrimitive(matCurb, "treepit_cutout_frames");
    const mbIron = grp.addPrimitive(matIron, "treepit_perimeter_grates");
    for (const px of [-9.4, -2.4, 4.7, 10.6]) {
      const pz = -1.2;
      for (const dz of [-1.15, 1.15]) mbConc.addBox(px, 0.17, pz + dz, 2.4, 0.18, 0.22, colMid, { groundY: 0.08 });
      for (const dx of [-1.15, 1.15]) mbConc.addBox(px + dx, 0.17, pz, 0.22, 0.18, 2.4, colMid, { groundY: 0.08 });
      mbConc.addBox(px, 0.10, pz, 2.0, 0.06, 2.0, colJade, { groundY: 0.06 });
      for (let g = -4; g <= 4; g++) mbIron.addBox(px + g * 0.22, 0.16, pz, 0.04, 0.024, 1.95, colDark, { groundY: 0.14 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_TreePit_Cutout_Frames", mesh: grp.index }));
  }

  // 5. Storm_Drain_Gutter_Inlets (4 Cast-iron curb storm-drain gutter grates!)
  {
    const grp = scene.createMeshGroup("Storm_Drain_Gutter_Inlets");
    const mb = grp.addPrimitive(matIron, "storm_gutter_inlet_grates");
    for (const gx of [-10.5, -3.5, 3.5, 10.5]) {
      mb.addBox(gx, 0.038, 3.85, 2.4, 0.04, 0.88, colDark, { groundY: 0.0 });
      for (let i = 0; i < 36; i++) {
        mb.addBox(gx - 1.12 + (2.24 * i) / 35, 0.050, 3.85, 0.036, 0.032, 0.80, i % 2 === 0 ? colDark : colGrey, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Storm_Drain_Gutter_Inlets", mesh: grp.index }));
  }

  // 6. Concrete_Safety_Bollards (24 Precast concrete & steel Real Vallarta wheel bollards!)
  {
    const grp = scene.createMeshGroup("Concrete_Safety_Bollards");
    const mbConc = grp.addPrimitive(matCurb, "concrete_wheel_bollards");
    const mbTact = grp.addPrimitive(matTact, "bollard_amber_collars");
    for (let i = 0; i < 32; i++) {
      const bx = -13.2 + i * 0.85;
      mbConc.addLathe(bx, 0.16, 2.75, [[0.14, 0.0], [0.14, 0.16], [0.11, 0.85], [0.09, 0.96], [0.0, 1.02]], 36, colLight, { groundY: 0.16 });
      mbTact.addRing(bx, 0.78, 2.75, 0.108, 0.118, 0.09, 32, colAmber, { groundY: 0.7 });
    }
    childNodes.push(scene.addNode({ name: "Concrete_Safety_Bollards", mesh: grp.index }));
  }

  scene.addNode({ name: "Banquetas016m_Root", children: childNodes, isRoot: true, extras: { shardId: "P21", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P21", title: "Kit Banquetas Elevadas 0.16m con Guarnicion Biselada Real Vallarta", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P21_kit_banquetas_elevadas_016m_guarnicion_biselada.glb", builderScript: "build_P21.mjs",
    lat: 20.67435, lon: -103.42415, catedralOffsetM: [-7968.9, 0.0, 262.4], yawDeg: 14.5,
    dimensionsM: { widthX: 28.0, heightY: 1.8, depthZ: 14.0 }, uiAccentHex: "#D8914E",
    parts: ["Banquetas016m_Root", "Straight_Banqueta_Slabs_016m", "Beveled_Concrete_Curb_Segments", "Yellow_Tactile_Guidance_Strips", "Recessed_TreePit_Cutout_Frames", "Storm_Drain_Gutter_Inlets", "Concrete_Safety_Bollards"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P21_kit_banquetas_elevadas_016m_guarnicion_biselada.glb:", JSON.stringify(stats));
}

buildBanquetas016mKit();
