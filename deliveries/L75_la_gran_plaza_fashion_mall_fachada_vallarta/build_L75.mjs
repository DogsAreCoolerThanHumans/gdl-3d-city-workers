#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L75 — La Gran Plaza Fashion Mall Fachada Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L75_la_gran_plaza_fashion_mall_fachada_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildLaGranPlazaMall() {
  const scene = new GltfSceneBuilder("L75_La_Gran_Plaza_Fashion_Mall_Fachada_Vallarta");

  const matConc = scene.addMaterial("Explanada_GranPlaza_L75", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStone = scene.addMaterial("Travertino_GranPlaza_L75", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72 });
  const matSteel = scene.addMaterial("Acero_Rotonda_L75", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Cristal_Rotonda_L75", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.30, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Palmas_Arboles_L75", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesina_GranPlaza_Ambar_L75", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.56, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic Av. Vallarta La Gran Plaza Fashion Mall Entrance Rotunda & Stepped Anchor Wings: 72 x 20 x 48 m!

  // 1. Plaza_Plinth_And_Steps
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "granplaza_esplanade_016m");
    const mbGlow = grp.addPrimitive(matGlow, "granplaza_tactile_strips");
    mb.addBox(0, 0.02, 0, 72.0, 0.04, 48.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, -2.0, 70.0, 0.16, 42.0, colLight, { groundY: 0.0 });
    mb.addBox(0, 0.085, 19.02, 70.4, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const rx of [-26, 0, 26]) {
      mb.addFlatQuad([rx - 2.2, 0.04, 20.6], [rx + 2.2, 0.04, 20.6], [rx + 2.2, 0.168, 18.8], [rx - 2.2, 0.168, 18.8], colWhite, { groundY: 0.0 });
      mbGlow.addBox(rx, 0.168, 18.4, 3.8, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Monumental stepped anchor retail wings + iconic cylindrical glass-and-stone Av. Vallarta entry rotunda!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStone, "granplaza_anchor_wings_rotunda");
    mb.addBox(-22.0, 7.6, -5.5, 24.0, 14.8, 28.0, colLight, { groundY: 0.16 });
    mb.addBox(22.0, 7.6, -5.5, 24.0, 14.8, 28.0, colLight, { groundY: 0.16 });
    mb.addBox(0, 8.6, -7.5, 22.0, 16.8, 26.0, colStone, { groundY: 0.16 });
    mb.addCylinder(0, 0.16, 6.2, 9.6, 9.6, 17.2, 36, colWhite, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Bronze-ribbed curved glass rotunda colonnade + cantilevered steel drop-off porte-cochère!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSteel = grp.addPrimitive(matSteel, "granplaza_rotunda_ribs_canopy");
    for (let k = 0; k < 20; k++) {
      const a = (TAU * k) / 20;
      mbSteel.addBox(9.85 * Math.cos(a), 8.8, 6.2 + 9.85 * Math.sin(a), 0.24, 16.8, 0.56, k % 2 === 0 ? colGold : colDark, { yaw: -a, groundY: 0.2 });
    }
    mbSteel.addBox(0, 6.2, 13.8, 24.0, 0.52, 7.2, colDark, { groundY: 5.8 });
    for (const sx of [-10, -4, 4, 10]) mbSteel.addCylinder(sx, 0.16, 16.6, 0.28, 0.24, 6.0, 16, colDark, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "granplaza_rotunda_and_wing_glass");
    const mbSteel = grp.addPrimitive(matSteel, "granplaza_mullions");
    mbGlass.addCylinder(0, 0.16, 6.2, 9.72, 9.72, 15.8, 36, colDark, { capTop: false, capBottom: false, groundY: 0.16 });
    for (const cx of [-22.0, 22.0]) {
      mbGlass.addBox(cx, 7.6, 8.6, 21.0, 13.0, 0.18, colDark, { groundY: 0.6 });
      for (let m = -4; m <= 4; m++) mbSteel.addBox(cx + m * 2.4, 7.6, 8.76, 0.16, 13.0, 0.30, colDark, { groundY: 0.6 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "granplaza_cornices");
    mb.addCorniceProfile(-22.0, 14.6, -5.5, 0, 0.82, null, colWhite, { wrapRect: [24.6, 28.6], height: 0.88, groundY: 14.2 });
    mb.addCorniceProfile(22.0, 14.6, -5.5, 0, 0.82, null, colWhite, { wrapRect: [24.6, 28.6], height: 0.88, groundY: 14.2 });
    mb.addRing(0, 17.0, 6.2, 9.3, 10.3, 0.85, 40, colWhite, { groundY: 16.5 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic ribbed La Gran Plaza Fashion Mall glass skylight cupola rising to Y = 20.0 m + rooftop HVAC!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbGlass = grp.addPrimitive(matGlass, "granplaza_glass_cupola");
    const mbSteel = grp.addPrimitive(matSteel, "granplaza_cupola_ribs_hvac");
    const mbSt = grp.addPrimitive(matStone, "granplaza_white_azoteas");

    mbGlass.addLathe(0, 17.5, 6.2, [[9.3, 0.0], [7.8, 1.2], [4.6, 2.2], [0.0, 2.5]], 36, colWhite, { groundY: 17.5 });
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      mbSteel.addTube([[9.3 * Math.cos(a), 17.5, 6.2 + 9.3 * Math.sin(a)], [5.6 * Math.cos(a), 19.3, 6.2 + 5.6 * Math.sin(a)], [0, 20.0, 6.2]], 0.10, 10, colOrange, { groundY: 17.5 });
    }
    for (const cx of [-22.0, 22.0]) {
      mbSt.addBox(cx, 15.0, -5.5, 23.4, 0.12, 27.4, colWhite, { groundY: 14.8 });
      mbSteel.addBox(cx, 15.65, -10.5, 6.2, 1.2, 3.4, colStone, { groundY: 15.0 });
      for (const hx of [-1.8, 1.8]) mbSteel.addRing(cx + hx, 16.28, -10.5, 0.38, 0.50, 0.06, 18, colDark, { groundY: 16.0 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Av. Vallarta royal palms, perimeter grove & glowing Fashion Mall marquee!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "granplaza_plaza_trees");
    const mbSteel = grp.addPrimitive(matSteel, "granplaza_pylon_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "granplaza_amber_signage");

    for (const [tx, tz, sd] of [
      [-31, 15, 7501], [-18, 15, 7502], [18, 15, 7503], [31, 15, 7504],
      [-32, -4, 7505], [32, -4, 7506], [-32, -18, 7507], [32, -18, 7508],
      [-14, -21, 7509], [0, -21, 7510], [14, -21, 7511],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.5, 9.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    mbGlow.addBox(0, 6.45, 17.45, 18.0, 0.62, 0.16, colOrange, { groundY: 6.0, aoStrength: 0.04 });
    mbGlow.addBox(0, 17.4, 16.5, 12.0, 0.56, 0.18, colAmber, { groundY: 17.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L75_Root", children: childNodes, isRoot: true, extras: { shardId: "L75", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L75", title: "La Gran Plaza Fashion Mall Fachada Vallarta", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L75_la_gran_plaza_fashion_mall_fachada_vallarta.glb", builderScript: "build_L75.mjs",
    lat: 20.6744, lon: -103.4042, catedralOffsetM: [-5894.8, 0.0, 256.9], yawDeg: 88.0,
    dimensionsM: { widthX: 72.0, heightY: 20.0, depthZ: 48.0 }, uiAccentHex: "#FF6B00",
    parts: ["L75_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L75_la_gran_plaza_fashion_mall_fachada_vallarta.glb:", JSON.stringify(stats));
}

buildLaGranPlazaMall();
