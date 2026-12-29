#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L64 — Torre Corporativa y Basamento Comercial Av. Patria Norte
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L64_torre_corporativa_basamento_av_patria_norte.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildTorrePatriaNorte() {
  const scene = new GltfSceneBuilder("L64_Torre_Corporativa_Av_Patria_Norte");

  const matConc = scene.addMaterial("Plaza_016m_Torre_Patria", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matTrav = scene.addMaterial("Travertino_Torre_Patria", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.70 });
  const matBronze = scene.addMaterial("Parasoles_Bronce_Torre", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.26 });
  const matGlass = scene.addMaterial("Cristal_Torre_Corporativa", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.30, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Plaza_Torre", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Iluminacion_Torre_Ambar", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colIvory = hexToLinear("#ECE6DC");
  const colSand = hexToLinear("#CBB398");
  const colDark = hexToLinear("#4A4744");
  const colWhite = hexToLinear("#F5F2EC");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 62 x 52 m (-31..+31 X, -26..+26 Z), heightY = 41.8 m

  // 1. Pedestrian_Plaza_016m_Curbs
  {
    const grp = scene.createMeshGroup("Pedestrian_Plaza_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "tpn_plaza_016m");
    mb.addBox(0, 0.02, 0, 62.0, 0.04, 52.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 60.2, 0.16, 50.2, colIvory, { groundY: 0.0 });
    for (const sz of [-25.2, 25.2]) mb.addBox(0, 0.085, sz, 60.6, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-30.2, 30.2]) mb.addBox(sx, 0.085, 0, 0.28, 0.17, 50.6, colWhite, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Pedestrian_Plaza_016m_Curbs", mesh: grp.index }));
  }

  // 2. Wheelchair_Ramps_Parking_Apron
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Parking_Apron");
    const mbConc = grp.addPrimitive(matConc, "tpn_ramps_and_parking_apron");
    const mbGlow = grp.addPrimitive(matGlow, "tpn_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 29.0, cz = sz * 24.0;
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
        mbGlow.addBox(cx - sx * 0.2, 0.168, cz - sz * 0.2, 1.65, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
    }
    // Basement-parking sloped driveway apron on West flank
    mbConc.addFlatQuad([-30.8, 0.04, 10], [-30.8, 0.04, 18], [-25.0, 0.168, 18], [-25.0, 0.168, 10], colWhite, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Parking_Apron", mesh: grp.index }));
  }

  // 3. OffAsphalt_Plaza_TreePits (16 Lush off-asphalt Zapopan plaza trees!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_Plaza_TreePits");
    const mbStone = grp.addPrimitive(matConc, "tpn_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "tpn_plaza_trees");
    const pits = [
      [-26, 21], [-14, 21], [-2, 21], [10, 21], [24, 21],
      [-26, -21], [-12, -21], [2, -21], [16, -21], [26, -21],
      [-26, -8], [-26, 4], [26, -8], [26, 4], [26, 14], [-26, -16],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.80, 1.08, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.2, 8.6 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 6400 + i * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Plaza_TreePits", mesh: grp.index }));
  }

  // 4. TwoStory_Retail_Podium_Colonnade
  {
    const grp = scene.createMeshGroup("TwoStory_Retail_Podium_Colonnade");
    const mbTrav = grp.addPrimitive(matTrav, "podium_colonnade");
    const mbGlass = grp.addPrimitive(matGlass, "podium_retail_glass");
    mbTrav.addBox(0, 4.4, -2.0, 46.0, 8.4, 34.0, colIvory, { groundY: 0.16 });
    mbTrav.addArcadeRow(0, 0.16, 15.2, 9, 4.8, 5.2, 1.25, 0.65, colWhite, { segs: 12, groundY: 0.16 });
    mbGlass.addBox(0, 4.2, 14.2, 42.0, 7.6, 0.20, colDark, { groundY: 0.16 });
    mbTrav.addCorniceProfile(0, 8.2, -2.0, 0, 0.72, null, colWhite, { wrapRect: [46.6, 34.6], height: 0.78, groundY: 7.5 });
    childNodes.push(scene.addNode({ name: "TwoStory_Retail_Podium_Colonnade", mesh: grp.index }));
  }

  // 5. TenStory_Glass_Travertine_Tower (Soaring 10-story Zapopan corporate tower to Y = 38.6 m!)
  {
    const grp = scene.createMeshGroup("TenStory_Glass_Travertine_Tower");
    const mbTrav = grp.addPrimitive(matTrav, "tower_travertine_slabs");
    const mbGlass = grp.addPrimitive(matGlass, "tower_curtain_wall");
    const mbGlow = grp.addPrimitive(matGlow, "tower_crown_glow");

    mbGlass.addBox(0, 23.6, -4.0, 32.0, 30.0, 22.0, colDark, { groundY: 8.6 });
    for (let fl = 0; fl < 8; fl++) {
      const fy = 12.2 + fl * 3.7;
      mbTrav.addBox(0, fy, -4.0, 33.4, 0.56, 23.4, colIvory, { groundY: fy });
    }
    mbTrav.addCorniceProfile(0, 38.2, -4.0, 0, 0.85, null, colWhite, { wrapRect: [33.8, 23.8], height: 0.92, groundY: 37.5 });
    mbGlow.addBox(0, 38.6, 7.8, 24.0, 0.42, 0.22, colAmber, { groundY: 38.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "TenStory_Glass_Travertine_Tower", mesh: grp.index }));
  }

  // 6. Bronze_Sunshades_And_Terraces (Architectural vertical bronze brise-soleil fins & sky terraces!)
  {
    const grp = scene.createMeshGroup("Bronze_Sunshades_And_Terraces");
    const mbBronze = grp.addPrimitive(matBronze, "tower_bronze_sunshades");
    for (let i = -10; i <= 10; i++) {
      for (const sz of [7.5, -15.5]) mbBronze.addBox(i * 1.52, 23.6, sz, 0.16, 29.8, 0.65, colGold, { groundY: 8.6 });
    }
    for (let j = -6; j <= 6; j++) {
      for (const sx of [-16.6, 16.6]) mbBronze.addBox(sx, 23.6, -4.0 + j * 1.7, 0.65, 29.8, 0.16, colGold, { groundY: 8.6 });
    }
    childNodes.push(scene.addNode({ name: "Bronze_Sunshades_And_Terraces", mesh: grp.index }));
  }

  // 7. Rooftop_Penthouse_HVAC_Solar (Mechanical penthouse, HVAC chillers & rooftop solar canopy to Y = 41.8 m!)
  {
    const grp = scene.createMeshGroup("Rooftop_Penthouse_HVAC_Solar");
    const mbTrav = grp.addPrimitive(matTrav, "rooftop_penthouse_parapet");
    const mbBronze = grp.addPrimitive(matBronze, "rooftop_hvac_and_solar");
    const ry = 38.8;
    mbTrav.addBox(0, ry + 1.4, -4.0, 14.0, 2.8, 9.5, colSand, { groundY: ry });
    for (const sx of [-10.5, 10.5]) {
      mbBronze.addBox(sx, ry + 0.65, -4.0, 3.2, 1.25, 2.4, colWhite, { groundY: ry });
      mbBronze.addRing(sx, ry + 1.30, -4.0, 0.42, 0.56, 0.08, 18, colDark, { groundY: ry + 1.0 });
    }
    for (let i = -3; i <= 3; i++) {
      mbBronze.addFlatQuad([i * 1.8 - 0.8, ry + 2.95, -2.0], [i * 1.8 + 0.8, ry + 2.95, -2.0], [i * 1.8 + 0.8, ry + 3.45, -6.0], [i * 1.8 - 0.8, ry + 3.45, -6.0], colDark, { groundY: ry + 2.8 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Penthouse_HVAC_Solar", mesh: grp.index }));
  }

  scene.addNode({ name: "TorrePatriaNorte_Root", children: childNodes, isRoot: true, extras: { shardId: "L64", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L64", title: "Torre Corporativa y Basamento Comercial Av. Patria Norte", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L64_torre_corporativa_basamento_av_patria_norte.glb", builderScript: "build_L64.mjs",
    lat: 20.68035, lon: -103.41975, catedralOffsetM: [-7511.5, 0.0, -401.9], yawDeg: 16.0,
    dimensionsM: { widthX: 62.0, heightY: 42.0, depthZ: 52.0 }, uiAccentHex: "#D8914E",
    parts: ["TorrePatriaNorte_Root", "Pedestrian_Plaza_016m_Curbs", "Wheelchair_Ramps_Parking_Apron", "OffAsphalt_Plaza_TreePits", "TwoStory_Retail_Podium_Colonnade", "TenStory_Glass_Travertine_Tower", "Bronze_Sunshades_And_Terraces", "Rooftop_Penthouse_HVAC_Solar"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L64_torre_corporativa_basamento_av_patria_norte.glb:", JSON.stringify(stats));
}

buildTorrePatriaNorte();
