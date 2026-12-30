#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P46 — Kit Mobiliario Terraza Café Chapultepec Sombrillas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "P46_kit_mobiliario_terraza_cafe_chapultepec_sombri.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildChapultepecCafeKit() {
  const scene = new GltfSceneBuilder("P46_Kit_Mobiliario_Terraza_Cafe_Chapultepec");

  const matWood = scene.addMaterial("Deck_Madera_Mesas_P46", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.64 });
  const matIron = scene.addMaterial("Herreria_Sillas_P46", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matCanvas = scene.addMaterial("Sombrillas_Lona_P46", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.72, doubleSided: true });
  const matBot = scene.addMaterial("Macetas_Bambu_P46", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Guirnaldas_Cafe_Ambar_P46", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCream = hexToLinear("#E3D4BE");
  const colOak = hexToLinear("#C48A5A");
  const colTerra = hexToLinear("#7E3F2B");
  const colDark = hexToLinear("#3B3734");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#F2EAE0");

  const childNodes = [];
  // Dimensions: 18 x 3.4 x 18 m (-9..+9 X/Z) — Modular Chapultepec/Americana sidewalk café terrace kitbash pack!

  const addBistroChair = (mbIron, mbWood, cx, cy, cz, yaw) => {
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    mbWood.addCylinder(cx, cy + 0.44, cz, 0.21, 0.21, 0.04, 18, colOak, { groundY: cy });
    for (const [lx, lz] of [[-0.16, -0.16], [0.16, -0.16], [0.16, 0.16], [-0.16, 0.16]]) {
      const rx = cx + lx * ca - lz * sa, rz = cz + lx * sa + lz * ca;
      mbIron.addCylinder(rx, cy, rz, 0.015, 0.012, 0.44, 8, colDark, { groundY: cy });
    }
    // Curved bistro chair backrest
    const bx = cx - 0.19 * sa, bz = cz + 0.19 * ca;
    mbIron.addCylinder(bx - 0.14 * ca, cy + 0.44, bz - 0.14 * sa, 0.014, 0.014, 0.42, 8, colDark, { groundY: cy + 0.4 });
    mbIron.addCylinder(bx + 0.14 * ca, cy + 0.44, bz + 0.14 * sa, 0.014, 0.014, 0.42, 8, colDark, { groundY: cy + 0.4 });
    mbWood.addBox(bx, cy + 0.78, bz, 0.34, 0.16, 0.035, colTerra, { yaw, groundY: cy + 0.6 });
  };

  // 1. Module_F_Curb_Or_Base_Plinth (0.16m raised slatted oak parklet terrace deck + chamfered curb!)
  {
    const grp = scene.createMeshGroup("Module_F_Curb_Or_Base_Plinth");
    const mb = grp.addPrimitive(matWood, "p46_parklet_deck_016m");
    mb.addBox(0, 0.08, 0, 17.6, 0.16, 17.6, colDark, { groundY: 0.0 });
    for (let z = -8.4; z <= 8.4; z += 0.42) mb.addBox(0, 0.168, z, 17.2, 0.024, 0.36, Math.round(z * 10) % 2 === 0 ? colOak : colTerra, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Module_F_Curb_Or_Base_Plinth", mesh: grp.index }));
  }

  // 2. Module_A_Primary_Asset (4 Flagship Round Marble-Top Bistro Tables + 16 Curved Wrought-Iron Chairs + Espresso Cups!)
  {
    const grp = scene.createMeshGroup("Module_A_Primary_Asset");
    const mbWood = grp.addPrimitive(matWood, "bistro_tabletops_and_seats");
    const mbIron = grp.addPrimitive(matIron, "bistro_pedestals_and_frames");
    for (const [tx, tz] of [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]]) {
      mbIron.addLathe(tx, 0.18, tz, [[0.34, 0.0], [0.12, 0.12], [0.05, 0.72]], 22, colDark, { groundY: 0.18 });
      mbWood.addCylinder(tx, 0.90, tz, 0.62, 0.62, 0.05, 28, colIvory, { groundY: 0.85 });
      mbIron.addRing(tx, 0.90, tz, 0.60, 0.635, 0.055, 28, colGold, { groundY: 0.85 });
      // Coffee cups & ceramic saucer plates on each bistro table
      for (const a of [0.4, 2.2, 4.5]) {
        mbWood.addCylinder(tx + 0.30 * Math.cos(a), 0.95, tz + 0.30 * Math.sin(a), 0.05, 0.04, 0.09, 14, colCream, { groundY: 0.94 });
      }
      for (let c = 0; c < 4; c++) {
        const a = (TAU * c) / 4 + Math.PI / 4;
        addBistroChair(mbIron, mbWood, tx + 0.98 * Math.cos(a), 0.18, tz + 0.98 * Math.sin(a), a + Math.PI * 0.5);
      }
    }
    childNodes.push(scene.addNode({ name: "Module_A_Primary_Asset", mesh: grp.index }));
  }

  // 3. Module_B_Corner_Or_Variant (2 Long Communal High-Top Bar Tables + 8 Cafe Barstools along Central Axis!)
  {
    const grp = scene.createMeshGroup("Module_B_Corner_Or_Variant");
    const mbWood = grp.addPrimitive(matWood, "communal_hightop_tables");
    const mbIron = grp.addPrimitive(matIron, "hightop_frames_and_stools");
    for (const tx of [-4.4, 4.4]) {
      mbWood.addBox(tx, 1.18, 0, 2.6, 0.08, 0.92, colOak, { groundY: 1.1 });
      for (const [lx, lz] of [[-1.15, -0.38], [1.15, -0.38], [1.15, 0.38], [-1.15, 0.38]]) mbIron.addCylinder(tx + lx, 0.18, lz, 0.032, 0.032, 0.98, 12, colDark, { groundY: 0.18 });
      for (const sx of [-0.75, 0.75]) {
        for (const sz of [-0.82, 0.82]) {
          mbIron.addCylinder(tx + sx, 0.18, sz, 0.18, 0.04, 0.76, 16, colDark, { groundY: 0.18 });
          mbWood.addCylinder(tx + sx, 0.94, sz, 0.20, 0.20, 0.06, 18, colTerra, { groundY: 0.9 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Module_B_Corner_Or_Variant", mesh: grp.index }));
  }

  // 4. Module_C_Secondary_Fixture (8 Perimeter Planter Boxes with Lush Sidewalk Privacy Shrubs & Mini Olive Trees!)
  {
    const grp = scene.createMeshGroup("Module_C_Secondary_Fixture");
    const mbWood = grp.addPrimitive(matWood, "terrace_planter_boxes");
    const mbBot = grp.addPrimitive(matBot, "terrace_privacy_shrubs");
    for (const [px, pz, sd] of [
      [-7.6, -7.6, 4601], [0, -7.6, 4602], [7.6, -7.6, 4603],
      [-7.6, 0, 4604], [7.6, 0, 4605],
      [-7.6, 7.6, 4606], [0, 7.6, 4607], [7.6, 7.6, 4608],
    ]) {
      mbWood.addBox(px, 0.56, pz, 1.35, 0.76, 1.35, colTerra, { groundY: 0.18 });
      mbBot.addTreeCluster(px, 0.78, pz, 2, 0.45, 2.35, colDark, colJade, { seed: sd, canopyLatSegs: 10, canopyLonSegs: 14 });
    }
    childNodes.push(scene.addNode({ name: "Module_C_Secondary_Fixture", mesh: grp.index }));
  }

  // 5. Module_D_Canopy_Or_Cover (4 Large Octagonal Ribbed Canvas Sidewalk Café Umbrellas / Sombrillas at Y = 2.6..3.35 m!)
  {
    const grp = scene.createMeshGroup("Module_D_Canopy_Or_Cover");
    const mbCan = grp.addPrimitive(matCanvas, "chapultepec_canvas_umbrellas");
    const mbIron = grp.addPrimitive(matIron, "umbrella_poles_and_ribs");
    const uCols = [colJade, colCream, colGold, colTerra];
    const coords = [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]];
    for (let u = 0; u < coords.length; u++) {
      const [ux, uz] = coords[u];
      mbIron.addCylinder(ux, 0.92, uz, 0.036, 0.032, 2.35, 16, colOak, { groundY: 0.9 });
      mbCan.addLathe(ux, 2.48, uz, [[2.15, 0.0], [2.10, 0.24], [1.25, 0.62], [0.0, 0.88]], 8, uCols[u], { phase: Math.PI / 8, groundY: 2.4 });
      for (let r = 0; r < 8; r++) {
        const a = (TAU * r) / 8 + Math.PI / 8;
        mbIron.addTube([[ux, 2.52, uz], [ux + 2.08 * Math.cos(a), 2.52, uz + 2.08 * Math.sin(a)]], 0.014, 8, colDark, { groundY: 2.4 });
      }
    }
    childNodes.push(scene.addNode({ name: "Module_D_Canopy_Or_Cover", mesh: grp.index }));
  }

  // 6. Module_E_Signage_Or_Details (2 Chalkboard A-Frame Specialty Coffee Menu Boards + Patio Heaters!)
  {
    const grp = scene.createMeshGroup("Module_E_Signage_Or_Details");
    const mbWood = grp.addPrimitive(matWood, "chalkboard_aframe_menus");
    const mbIron = grp.addPrimitive(matIron, "patio_mushroom_heaters");
    for (const [sx, sz] of [[-2.2, 7.6], [2.2, -7.6]]) {
      mbWood.addBox(sx, 0.72, sz, 0.72, 1.05, 0.08, colOak, { groundY: 0.18 });
      mbIron.addBox(sx, 0.72, sz + 0.045, 0.58, 0.86, 0.02, colDark, { groundY: 0.25 });
    }
    // 2 Tall brushed-steel Chapultepec outdoor mushroom patio heaters!
    for (const [hx, hz] of [[0, -3.4], [0, 3.4]]) {
      mbIron.addLathe(hx, 0.18, hz, [[0.32, 0.0], [0.30, 0.88], [0.07, 0.96], [0.06, 2.18], [0.48, 2.38], [0.0, 2.46]], 24, colGold, { groundY: 0.18 });
    }
    childNodes.push(scene.addNode({ name: "Module_E_Signage_Or_Details", mesh: grp.index }));
  }

  // 7. Module_G_Accent_Hardware (Overhead Festoon Café String Light Poles, Catenary Wires & 48 Glowing Edison Bulbs!)
  {
    const grp = scene.createMeshGroup("Module_G_Accent_Hardware");
    const mbIron = grp.addPrimitive(matIron, "string_light_posts_and_wires");
    const mbGlow = grp.addPrimitive(matGlow, "edison_festoon_bulbs");
    for (const [px, pz] of [[-8.2, -8.2], [8.2, -8.2], [8.2, 8.2], [-8.2, 8.2]]) mbIron.addCylinder(px, 0.18, pz, 0.045, 0.04, 3.15, 14, colDark, { groundY: 0.18 });
    const spans = [
      [[-8.2, 3.28, -8.2], [8.2, 3.28, 8.2]],
      [[-8.2, 3.28, 8.2], [8.2, 3.28, -8.2]],
      [[-8.2, 3.28, -8.2], [8.2, 3.28, -8.2]],
      [[-8.2, 3.28, 8.2], [8.2, 3.28, 8.2]],
    ];
    for (const [p0, p1] of spans) {
      const mid = [(p0[0] + p1[0]) * 0.5, 2.92, (p0[2] + p1[2]) * 0.5];
      mbIron.addTube([p0, mid, p1], 0.012, 8, colDark, { groundY: 2.8 });
      for (let b = 1; b <= 9; b++) {
        const u = b / 10;
        const bx = p0[0] + (p1[0] - p0[0]) * u, bz = p0[2] + (p1[2] - p0[2]) * u;
        const by = 3.28 - 0.36 * Math.sin(Math.PI * u) - 0.08;
        mbGlow.addSphere(bx, by, bz, 0.055, 0.075, 0.055, 8, 12, colAmber, { groundY: 2.7, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Module_G_Accent_Hardware", mesh: grp.index }));
  }

  scene.addNode({ name: "P46_Root", children: childNodes, isRoot: true, extras: { shardId: "P46", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P46", title: "Kit Mobiliario Terraza Cafe Chapultepec Sombrillas", category: "props", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "P46_kit_mobiliario_terraza_cafe_chapultepec_sombri.glb", builderScript: "build_P46.mjs",
    lat: 20.6745, lon: -103.425, catedralOffsetM: [-8057.3, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 18.0, heightY: 3.4, depthZ: 18.0 }, uiAccentHex: "#FFB74D",
    parts: ["P46_Root", "Module_A_Primary_Asset", "Module_B_Corner_Or_Variant", "Module_C_Secondary_Fixture", "Module_D_Canopy_Or_Cover", "Module_E_Signage_Or_Details", "Module_F_Curb_Or_Base_Plinth", "Module_G_Accent_Hardware"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P46_kit_mobiliario_terraza_cafe_chapultepec_sombri.glb:", JSON.stringify(stats));
}

buildChapultepecCafeKit();
