#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L144 — Punto Sao Paulo Plaza Financiera
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L144_punto_sao_paulo_plaza_financiera.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildPuntoSaoPaulo() {
  const scene = new GltfSceneBuilder("L144_Punto_Sao_Paulo_Plaza_Financiera");

  const matConc = scene.addMaterial("Plaza_SaoPaulo_L144", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.82 });
  const matTrav = scene.addMaterial("Travertino_SaoPaulo_L144", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.68 });
  const matBronze = scene.addMaterial("Bronce_Parasoles_L144", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Cristal_Financiera_L144", { baseColorFactor: [0.26, 0.25, 0.24, 1], metallicFactor: 0.32, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_SaoPaulo_L144", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Corona_LED_Ambar_L144", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic Providencia Av. Américas Punto Sao Paulo Financial Plaza & Twin Stepped Corporate Tower: 58 x 48 m, height 37.8 m!

  // 1. Plaza_Plinth_And_Steps (Grounded 0.16m financial esplanade + reflecting fountain court!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "saopaulo_esplanade_016m");
    const mbGlow = grp.addPrimitive(matGlow, "saopaulo_tactile_strips");
    mb.addBox(0, 0.02, 0, 58.0, 0.04, 48.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 56.0, 0.16, 46.0, colLight, { groundY: 0.0 });
    for (const sz of [-23.02, 23.02]) mb.addBox(0, 0.085, sz, 56.4, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-28.02, 28.02]) mb.addBox(sx, 0.085, 0, 0.28, 0.17, 46.4, colWhite, { groundY: 0.0 });
    mb.addFlatQuad([-4.0, 0.04, 23.8], [4.0, 0.04, 23.8], [4.0, 0.168, 21.8], [-4.0, 0.168, 21.8], colWhite, { groundY: 0.0 });
    mbGlow.addBox(0, 0.168, 21.2, 6.4, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (2-Story dining/retail podium + 9-story stepped glass & travertine financial tower to Y = 34.8 m!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mbTrav = grp.addPrimitive(matTrav, "saopaulo_podium_and_tower_slabs");
    mbTrav.addBox(0, 4.4, -2.0, 44.0, 8.4, 30.0, colLight, { groundY: 0.16 });
    // Stepped Financial Tower rising above podium
    for (let fl = 0; fl < 7; fl++) {
      const fy = 12.2 + fl * 3.6;
      mbTrav.addBox(-4.0, fy, -4.0, 26.8, 0.48, 20.8, colWhite, { groundY: fy });
    }
    // Secondary East boutique hotel wing rising to Y = 22.8 m
    for (let fl = 0; fl < 4; fl++) {
      const fy = 12.2 + fl * 3.5;
      mbTrav.addBox(14.5, fy, -2.0, 14.6, 0.44, 18.6, colStone, { groundY: fy });
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Bronze vertical brise-soleil tower fins + podium dining terrace colonnade!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbBronze = grp.addPrimitive(matBronze, "saopaulo_bronze_sunshades");
    const mbTrav = grp.addPrimitive(matTrav, "saopaulo_podium_colonnade");
    mbTrav.addArcadeRow(0, 0.16, 13.4, 8, 5.2, 5.4, 1.25, 0.65, colWhite, { segs: 14, groundY: 0.16 });
    for (let i = -8; i <= 8; i++) {
      for (const sz of [6.5, -14.5]) mbBronze.addBox(-4.0 + i * 1.6, 21.8, sz, 0.16, 25.8, 0.65, colGold, { groundY: 8.8 });
    }
    for (let j = -5; j <= 5; j++) {
      for (const sx of [-17.5, 9.5]) mbBronze.addBox(sx, 21.8, -4.0 + j * 1.9, 0.65, 25.8, 0.16, colGold, { groundY: 8.8 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "saopaulo_curtain_wall");
    mbGlass.addBox(-4.0, 21.8, -4.0, 25.6, 26.0, 19.6, colDark, { groundY: 8.6 });
    mbGlass.addBox(14.5, 16.0, -2.0, 13.6, 14.4, 17.6, colDark, { groundY: 8.6 });
    mbGlass.addBox(0, 4.4, 12.6, 41.0, 7.6, 0.18, colDark, { groundY: 0.4 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matTrav, "saopaulo_cornices");
    mb.addCorniceProfile(0, 8.2, -2.0, 0, 0.72, null, colWhite, { wrapRect: [44.6, 30.6], height: 0.78, groundY: 7.8 });
    mb.addCorniceProfile(-4.0, 34.4, -4.0, 0, 0.85, null, colWhite, { wrapRect: [27.2, 21.2], height: 0.92, groundY: 34.0 });
    mb.addCorniceProfile(14.5, 23.0, -2.0, 0, 0.68, null, colWhite, { wrapRect: [15.0, 19.0], height: 0.74, groundY: 22.6 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Rooftop helipad / sky-crown mechanical penthouse + HVAC chillers to Y = 37.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbTrav = grp.addPrimitive(matTrav, "saopaulo_penthouse_helipad");
    const mbBronze = grp.addPrimitive(matBronze, "saopaulo_rooftop_hvac");
    const mbGlow = grp.addPrimitive(matGlow, "saopaulo_helipad_lights");

    const ry = 35.0;
    mbTrav.addBox(-4.0, ry + 1.3, -4.0, 12.0, 2.6, 8.5, colStone, { groundY: ry });
    mbBronze.addRing(-4.0, ry + 2.65, -4.0, 3.2, 3.6, 0.08, 32, colAmber, { groundY: ry + 2.5 }); // Illuminated rooftop helipad circle!
    for (const sx of [-13.5, 5.5]) {
      mbBronze.addBox(sx, ry + 0.62, -4.0, 2.8, 1.15, 2.2, colWhite, { groundY: ry });
      mbBronze.addRing(sx, ry + 1.24, -4.0, 0.36, 0.48, 0.06, 18, colDark, { groundY: ry + 1.0 });
    }
    mbGlow.addBox(-4.0, 34.8, 6.8, 22.0, 0.44, 0.20, colOrange, { groundY: 34.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Providencia financial plaza trees, bollards & warm tower crown uplights!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "saopaulo_plaza_trees");
    const mbBronze = grp.addPrimitive(matBronze, "saopaulo_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "saopaulo_plaza_uplights");

    for (const [tx, tz, sd] of [
      [-23, 18, 1441], [-12, 18, 1442], [12, 18, 1443], [23, 18, 1444],
      [-24, 4, 1445], [24, 4, 1446], [-24, -14, 1447], [24, -14, 1448],
      [-10, -20, 1449], [10, -20, 1450],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.4, 9.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let x = -22; x <= 22; x += 4.4) {
      if (Math.abs(x) < 4) continue;
      mbBronze.addLathe(x, 0.16, 21.6, [[0.10, 0.0], [0.085, 0.85], [0.0, 0.94]], 16, colDark, { groundY: 0.16 });
      mbGlow.addRing(x, 0.72, 21.6, 0.08, 0.09, 0.08, 16, colAmber, { groundY: 0.7, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L144_Root", children: childNodes, isRoot: true, extras: { shardId: "L144", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L144", title: "Punto Sao Paulo Plaza Financiera", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L144_punto_sao_paulo_plaza_financiera.glb", builderScript: "build_L144.mjs",
    lat: 20.7022, lon: -103.3758, catedralOffsetM: [-2942.2, 0.0, -2821.0], yawDeg: 16.0,
    dimensionsM: { widthX: 58.0, heightY: 38.0, depthZ: 48.0 }, uiAccentHex: "#D8914E",
    parts: ["L144_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L144_punto_sao_paulo_plaza_financiera.glb:", JSON.stringify(stats));
}

buildPuntoSaoPaulo();
