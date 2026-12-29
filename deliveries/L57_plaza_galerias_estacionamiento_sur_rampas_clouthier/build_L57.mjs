#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L57 — Plaza Galerías Estacionamiento Sur y Rampas de Acceso Clouthier
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L57_plaza_galerias_estacionamiento_sur_rampas_clouthier.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildGaleriasParkingSouth() {
  const scene = new GltfSceneBuilder("L57_Plaza_Galerias_Estacionamiento_Sur");

  const matConc = scene.addMaterial("Concreto_Estacionamiento_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.84, doubleSided: true });
  const matSteel = scene.addMaterial("Acero_Plumas_Luminarias_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matBot = scene.addMaterial("Arboles_Perimetro_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Luminarias_Y_Senaletica_Sur", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.56, 0.12] });

  const colLight = hexToLinear("#E4DDD3");
  const colSand = hexToLinear("#C7BAAC");
  const colDark = hexToLinear("#524E4A");
  const colAmber = hexToLinear("#FFB74D");
  const colTerra = hexToLinear("#B8663E");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colWhite = hexToLinear("#F4F1EB");

  const childNodes = [];
  // Dimensions: 86 x 62 m (-43..+43 X, -31..+31 Z), heightY = 15 m

  // 1. Sidewalks_016m_Wheelchair_Ramps
  {
    const grp = scene.createMeshGroup("Sidewalks_016m_Wheelchair_Ramps");
    const mbConc = grp.addPrimitive(matConc, "ps_sidewalks_016m");
    const mbGlow = grp.addPrimitive(matGlow, "ps_tactile_mats");
    mbConc.addBox(0, 0.02, 0, 86.0, 0.04, 62.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.08, 0, 84.2, 0.16, 60.2, colLight, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 40.5, cz = sz * 28.5;
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
        mbGlow.addBox(cx - sx * 0.2, 0.168, cz - sz * 0.2, 1.65, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      }
    }
    childNodes.push(scene.addNode({ name: "Sidewalks_016m_Wheelchair_Ramps", mesh: grp.index }));
  }

  // 2. Split_Vehicular_Access_Ramps (Twin up/down concrete access ramps with jersey barriers!)
  {
    const grp = scene.createMeshGroup("Split_Vehicular_Access_Ramps");
    const mb = grp.addPrimitive(matConc, "split_vehicular_ramps");
    const segs = 16;
    for (const [rz, dir] of [[18.0, 1], [24.0, -1]]) {
      for (let s = 0; s < segs; s++) {
        const u0 = s / segs, u1 = (s + 1) / segs;
        const x0 = -24.0 + 48.0 * u0, x1 = -24.0 + 48.0 * u1;
        const y0 = 0.20 + 10.6 * (dir > 0 ? u0 : 1 - u0), y1 = 0.20 + 10.6 * (dir > 0 ? u1 : 1 - u1);
        mb.addFlatQuad([x0, y0, rz - 2.4], [x1, y1, rz - 2.4], [x1, y1, rz + 2.4], [x0, y0, rz + 2.4], colLight, { groundY: 0.16 });
        for (const dz of [-2.4, 2.4]) mb.addFlatQuad([x0, y0, rz + dz], [x1, y1, rz + dz], [x1, y1 + 1.05, rz + dz], [x0, y0 + 1.05, rz + dz], colSand, { groundY: 0.16 });
        if (s % 4 === 2) mb.addCylinder(x0, 0.16, rz, 0.42, 0.38, Math.max(0.2, y0 - 0.16), 12, colSand, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Split_Vehicular_Access_Ramps", mesh: grp.index }));
  }

  // 3. Toll_Islands_And_Driveway_Aprons
  {
    const grp = scene.createMeshGroup("Toll_Islands_And_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConc, "toll_islands_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "toll_booths_plumas");
    for (const dx of [-32, 32]) {
      mbConc.addFlatQuad([dx - 5.5, 0.04, 30.8], [dx + 5.5, 0.04, 30.8], [dx + 5.5, 0.168, 26.5], [dx - 5.5, 0.168, 26.5], colWhite, { groundY: 0.0 });
      mbConc.addBox(dx, 0.20, 27.5, 1.8, 0.32, 4.8, colSand, { groundY: 0.04 });
      mbSteel.addBox(dx, 1.35, 27.5, 1.3, 2.2, 2.4, colDark, { groundY: 0.3 });
      for (const sx of [-1, 1]) mbSteel.addTube([[dx + sx * 0.65, 1.05, 27.5], [dx + sx * 3.8, 1.05, 27.5]], 0.045, 10, colAmber, { groundY: 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Toll_Islands_And_Driveway_Aprons", mesh: grp.index }));
  }

  // 4. Concrete_Parking_Deck_Bays (3-Level structured parking wing + terracotta louver screens!)
  {
    const grp = scene.createMeshGroup("Concrete_Parking_Deck_Bays");
    const mbConc = grp.addPrimitive(matConc, "parking_south_decks");
    const mbSteel = grp.addPrimitive(matSteel, "parking_south_louvers");
    for (const dy of [3.8, 7.4, 11.0]) {
      mbConc.addBox(0, dy, -7.5, 72.0, 0.42, 38.0, dy > 10 ? colWhite : colLight, { groundY: dy - 0.2 });
      for (const sz of [-26.3, 11.3]) mbConc.addBox(0, dy + 0.62, sz, 72.2, 1.02, 0.34, colSand, { groundY: dy });
      for (const sx of [-35.8, 35.8]) mbConc.addBox(sx, dy + 0.62, -7.5, 0.34, 1.02, 38.0, colSand, { groundY: dy });
    }
    for (let x = -32; x <= 32; x += 12.8) {
      for (let z = -22; z <= 8; z += 10) mbConc.addCylinder(x, 0.16, z, 0.44, 0.44, 10.9, 14, colSand, { groundY: 0.16 });
    }
    for (let x = -34; x <= 34; x += 1.8) mbSteel.addBox(x, 5.8, -26.8, 0.18, 10.6, 0.55, Math.round(x) % 4 === 0 ? colTerra : colDark, { groundY: 0.4 });
    childNodes.push(scene.addNode({ name: "Concrete_Parking_Deck_Bays", mesh: grp.index }));
  }

  // 5. OffAsphalt_Perimeter_TreePlanters (20 Lush off-asphalt Zapopan perimeter trees!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_Perimeter_TreePlanters");
    const mbConc = grp.addPrimitive(matConc, "ps_tree_planters");
    const mbBot = grp.addPrimitive(matBot, "ps_perimeter_trees");
    const pits = [
      [-38, -24], [-38, -12], [-38, 0], [-38, 12], [-38, 22],
      [38, -24], [38, -12], [38, 0], [38, 12], [38, 22],
      [-26, -28.5], [-13, -28.5], [0, -28.5], [13, -28.5], [26, -28.5],
      [-16, 28.5], [0, 28.5], [16, 28.5],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbConc.addRing(px, 0.16, pz, 0.80, 1.08, 0.16, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.3, 8.6 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 5700 + i * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Perimeter_TreePlanters", mesh: grp.index }));
  }

  // 6. Stair_Cores_And_Signage
  {
    const grp = scene.createMeshGroup("Stair_Cores_And_Signage");
    const mbConc = grp.addPrimitive(matConc, "ps_stair_cores");
    const mbGlow = grp.addPrimitive(matGlow, "ps_signage_panels");
    for (const sx of [-32.5, 32.5]) {
      mbConc.addBox(sx, 7.2, 10.5, 5.8, 14.0, 5.8, colSand, { groundY: 0.16 });
      mbGlow.addBox(sx, 12.6, 13.5, 4.6, 1.35, 0.16, colAmber, { groundY: 11.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Stair_Cores_And_Signage", mesh: grp.index }));
  }

  // 7. Reflective_TopDeck_LightMasts
  {
    const grp = scene.createMeshGroup("Reflective_TopDeck_LightMasts");
    const mbSteel = grp.addPrimitive(matSteel, "topdeck_light_masts_hvac");
    const mbGlow = grp.addPrimitive(matGlow, "topdeck_warm_leds");
    for (let x = -30; x <= 30; x += 12) {
      for (const sz of [-24, 9]) {
        mbSteel.addCylinder(x, 11.2, sz, 0.11, 0.08, 3.6, 12, colDark, { groundY: 11.2 });
        mbGlow.addBox(x, 14.85, sz, 0.92, 0.14, 0.34, colAmber, { groundY: 14.0, aoStrength: 0.04 });
      }
    }
    mbSteel.addBox(0, 11.85, -18.0, 12.0, 1.25, 5.2, colSand, { groundY: 11.2 });
    childNodes.push(scene.addNode({ name: "Reflective_TopDeck_LightMasts", mesh: grp.index }));
  }

  scene.addNode({ name: "Galerias_ParkingSouth_Root", children: childNodes, isRoot: true, extras: { shardId: "L57", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L57", title: "Plaza Galerias Estacionamiento Sur y Rampas de Acceso Clouthier", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L57_plaza_galerias_estacionamiento_sur_rampas_clouthier.glb", builderScript: "build_L57.mjs",
    lat: 20.67545, lon: -103.43285, catedralOffsetM: [-8873.4, 0.0, 140.6], yawDeg: 0.0,
    dimensionsM: { widthX: 86.0, heightY: 15.0, depthZ: 62.0 }, uiAccentHex: "#D8914E",
    parts: ["Galerias_ParkingSouth_Root", "Sidewalks_016m_Wheelchair_Ramps", "Split_Vehicular_Access_Ramps", "Toll_Islands_And_Driveway_Aprons", "Concrete_Parking_Deck_Bays", "OffAsphalt_Perimeter_TreePlanters", "Stair_Cores_And_Signage", "Reflective_TopDeck_LightMasts"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L57_plaza_galerias_estacionamiento_sur_rampas_clouthier.glb:", JSON.stringify(stats));
}

buildGaleriasParkingSouth();
