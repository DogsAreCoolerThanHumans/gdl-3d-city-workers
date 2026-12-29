#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C44 — Av. Patria Corredor Norte Av. Vallarta a Naciones Unidas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C44_av_patria_corredor_norte_vallarta_naciones_unidas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPatriaNorteCorridor() {
  const scene = new GltfSceneBuilder("C44_Av_Patria_Corredor_Norte");

  const matConc = scene.addMaterial("Banqueta_Patria_Norte", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Torres_Patria_Norte", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.74 });
  const matAzotea = scene.addMaterial("Azoteas_Blancas_PN", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.66 });
  const matSteel = scene.addMaterial("Acero_Solares_PN", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Torres_PN", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.28, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Camellon_Patria_Norte", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Patria_Norte", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colIvory = hexToLinear("#EAE2D6");
  const colSand = hexToLinear("#CEB79C");
  const colTerra = hexToLinear("#B4633F");
  const colWhite = hexToLinear("#F4F1EB");
  const colDark = hexToLinear("#393634");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 50 x 122 m (-25..+25 X, -61..+61 Z), Av. Patria runs North-South along Z!

  // 1. Lush_Central_Camellon_Median
  {
    const grp = scene.createMeshGroup("Lush_Central_Camellon_Median");
    const mbConc = grp.addPrimitive(matConc, "pn_camellon_curbs");
    const mbBot = grp.addPrimitive(matBot, "pn_camellon_trees");
    const mbGlow = grp.addPrimitive(matGlow, "pn_camellon_lamps");

    mbConc.addBox(0, 0.02, 0, 50.0, 0.04, 122.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.09, 0, 4.8, 0.18, 112.0, colWhite, { groundY: 0.0 });
    mbBot.addBox(0, 0.17, 0, 4.0, 0.10, 110.4, colJade, { groundY: 0.10 });
    mbConc.addBox(0, 0.23, 0, 1.4, 0.04, 108.0, colIvory, { groundY: 0.20 }); // Shaded central median walkway!
    for (let i = 0; i < 12; i++) {
      const tz = -50.0 + i * 9.1;
      mbBot.addTreeCluster(0, 0.22, tz, 1, 0.0, 9.6 + (i % 3) * 0.9, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 4400 + i * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
      if (i < 11) {
        const lz = tz + 4.55;
        mbConc.addCylinder(0, 0.18, lz, 0.13, 0.09, 7.2, 12, colDark, { groundY: 0.18 });
        for (const sx of [-1, 1]) {
          mbConc.addTube([[0, 7.2, lz], [sx * 1.85, 7.55, lz]], 0.05, 8, colDark, { groundY: 7.0 });
          mbGlow.addBox(sx * 1.95, 7.48, lz, 0.65, 0.12, 0.32, colAmber, { groundY: 7.0, aoStrength: 0.04 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Lush_Central_Camellon_Median", mesh: grp.index }));
  }

  // 2. Raised_Banquetas_016m_Curbs
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "pn_banquetas_016m");
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 18.0, 0.08, 0, 13.8, 0.16, 120.6, colIvory, { groundY: 0.0 });
      mb.addBox(sx * 11.12, 0.082, 0, 0.28, 0.165, 121.0, colWhite, { groundY: 0.0 });
      for (let z = -56; z <= 56; z += 3.5) mb.addBox(sx * 13.2, 0.164, z, 3.8, 0.01, 0.04, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // 3. Wheelchair_Ramps_Aprons
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Aprons");
    const mbConc = grp.addPrimitive(matConc, "pn_ramps_aprons");
    const mbTact = grp.addPrimitive(matGlow, "pn_tactile");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 12.0, cz = sz * 58.5;
        mbConc.addBox(cx, 0.09, cz, 1.8, 0.14, 2.4, colWhite, { groundY: 0.0 });
        mbTact.addBox(cx, 0.168, cz - sz * 0.2, 0.65, 0.02, 1.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
      for (const dz of [-36, 0, 36]) {
        mbConc.addFlatQuad([sx * 10.9, 0.04, dz - 3.0], [sx * 10.9, 0.04, dz + 3.0], [sx * 14.0, 0.168, dz + 3.0], [sx * 14.0, 0.168, dz - 3.0], colWhite, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Aprons", mesh: grp.index }));
  }

  // 4. OffAsphalt_Boulevard_TreePits
  {
    const grp = scene.createMeshGroup("OffAsphalt_Boulevard_TreePits");
    const mbStone = grp.addPrimitive(matConc, "pn_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "pn_sidewalk_trees");
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const tz = -54.0 + i * 9.8, tx = sx * 12.4;
        mbStone.addRing(tx, 0.16, tz, 0.76, 1.02, 0.14, 14, colWhite, { groundY: 0.16 });
        mbBot.addTreeCluster(tx, 0.16, tz, 1, 0.0, 8.4 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
          seed: 4450 + i * 19 + (sx > 0 ? 100 : 0),
          canopyLatSegs: 12,
          canopyLonSegs: 14,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Boulevard_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_OfficeRetail_Towers (3-to-6-story office/retail boulevard blocks!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_OfficeRetail_Towers");
    const mbSt = grp.addPrimitive(matStucco, "pn_office_towers");
    const mbGlass = grp.addPrimitive(matGlass, "pn_curtain_glass");
    const mbSteel = grp.addPrimitive(matSteel, "pn_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "pn_fascias");

    const zs = [-44, -15, 15, 44];
    for (let i = 0; i < zs.length; i++) {
      const cz = zs[i];
      for (const sx of [-1, 1]) {
        const cx = sx * 20.0, w = 9.0, d = 26.0;
        const h = (i + (sx > 0 ? 1 : 0)) % 2 === 0 ? 19.4 : 13.8;
        const col = i % 3 === 0 ? colIvory : i % 3 === 1 ? colSand : colTerra;
        roofs.push({ cx, cz, w, d, y: 0.16 + h });
        mbSt.addBox(cx, 0.16 + h * 0.5, cz, w, h, d, col, { groundY: 0.16 });
        mbSt.addCorniceProfile(cx, 0.16 + h - 0.35, cz, 0, 0.65, null, colWhite, { wrapRect: [w + 0.4, d + 0.4], height: 0.72, groundY: h });
        const fx = cx - sx * (w * 0.5);
        mbGlass.addBox(fx - sx * 0.08, 0.16 + h * 0.48, cz, 0.16, h - 2.0, d - 2.4, colDark, { groundY: 0.16 });
        for (let m = -4; m <= 4; m++) mbSteel.addBox(fx - sx * 0.15, 0.16 + h * 0.48, cz + m * 2.8, 0.28, h - 1.8, 0.18, colDark, { groundY: 0.16 });
        mbGlow.addBox(fx - sx * 0.22, 4.6, cz, 0.14, 0.42, d * 0.65, colOrange, { groundY: 4.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_OfficeRetail_Towers", mesh: grp.index }));
  }

  // 6. White_Elastomeric_Azoteas
  {
    const grp = scene.createMeshGroup("White_Elastomeric_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "pn_white_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "pn_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colWhite, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "White_Elastomeric_Azoteas", mesh: grp.index }));
  }

  // 7. Rooftop_Solar_Skylights_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Skylights_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "pn_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "pn_skylights");
    for (const r of roofs) {
      for (let i = 0; i < 7; i++) {
        const pz = r.cz - 9.0 + i * 2.8;
        mbSteel.addFlatQuad([r.cx - 2.4, r.y + 0.32, pz + 0.8], [r.cx + 2.4, r.y + 0.32, pz + 0.8], [r.cx + 2.4, r.y + 0.92, pz - 0.8], [r.cx - 2.4, r.y + 0.92, pz - 0.8], colDark, { groundY: r.y });
        mbSteel.addCylinder(r.cx, r.y + 0.04, pz - 0.7, 0.028, 0.028, 0.88, 10, colSand, { groundY: r.y });
      }
      mbGlass.addLathe(r.cx, r.y + 0.28, r.cz - 10.6, [[1.2, 0.0], [0.8, 0.45], [0.0, 0.72]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx, r.y + 0.54, r.cz + 9.6, 2.8, 0.96, 1.8, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx, r.y + 1.04, r.cz + 9.6, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_Skylights_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "Patria_Norte_Corridor_Root", children: childNodes, isRoot: true, extras: { shardId: "C44", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C44", title: "Av. Patria Corredor Norte Av. Vallarta a Naciones Unidas", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C44_av_patria_corredor_norte_vallarta_naciones_unidas.glb", builderScript: "build_C44.mjs",
    lat: 20.68125, lon: -103.42015, catedralOffsetM: [-7553.1, 0.0, -501.5], yawDeg: 16.0,
    dimensionsM: { widthX: 50.0, heightY: 21.0, depthZ: 122.0 }, uiAccentHex: "#2D6A4F",
    parts: ["Patria_Norte_Corridor_Root", "Lush_Central_Camellon_Median", "Raised_Banquetas_016m_Curbs", "Wheelchair_Ramps_Aprons", "OffAsphalt_Boulevard_TreePits", "MultiVolume_OfficeRetail_Towers", "White_Elastomeric_Azoteas", "Rooftop_Solar_Skylights_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C44_av_patria_corredor_norte_vallarta_naciones_unidas.glb:", JSON.stringify(stats));
}

buildPatriaNorteCorridor();
