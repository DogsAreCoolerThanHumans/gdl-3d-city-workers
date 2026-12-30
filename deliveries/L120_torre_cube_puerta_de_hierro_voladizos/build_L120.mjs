#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L120 — Torre Cube Puerta de Hierro Voladizos
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L120_torre_cube_puerta_de_hierro_voladizos.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildTorreCubeVoladizos() {
  const scene = new GltfSceneBuilder("L120_Torre_Cube_Puerta_de_Hierro_Voladizos");

  const matConc = scene.addMaterial("Concreto_Pinos_Cube_L120", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.70 });
  const matWood = scene.addMaterial("Celosia_Madera_Cube_L120", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.56 });
  const matGlass = scene.addMaterial("Cristal_Atrio_Cube_L120", { baseColorFactor: [0.24, 0.23, 0.22, 1], metallicFactor: 0.34, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Jardin_Cube_L120", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Atrio_Luz_Ambar_Cube_L120", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.56, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // World-famous 2005 Carme Pinós Masterpiece — Torre Cube Puerta de Hierro (3 Concrete Structural Cores, Hollow Sky Atrium & Dramatic Cantilevered Timber-Louvered Office Volumes): 42 x 64 x 42 m!

  // 1. Plaza_Plinth_And_Steps (Grounded 0.16m raised stone podium + stepped entry forecourt!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "torrecube_plaza_plinth");
    mb.addBox(0, 0.02, 0, 42.0, 0.04, 42.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 40.0, 0.16, 40.0, colLight, { groundY: 0.0 });
    for (let s = 0; s < 3; s++) mb.addBox(0, 0.24 + s * 0.16, 17.5 - s * 0.70, 18.0, 0.16, 0.75, colWhite, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (ICONIC Carme Pinós 3-Leg Structural Concrete Cores + Alternating Cantilevered Voladizo Floor Slabs with Open Sky Terraces!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matConc, "torrecube_three_cores_and_cantilevers");

    // 3 Massive triangularly-placed structural elevator/stair concrete cores soaring full 62.5 m (leaving center atrium hollow & naturally ventilated!)
    const coreAngs = [Math.PI * 0.5, Math.PI * 0.5 + TAU / 3, Math.PI * 0.5 + (2 * TAU) / 3];
    for (const a of coreAngs) {
      mb.addBox(9.8 * Math.cos(a), 31.4, 9.8 * Math.sin(a), 6.2, 62.4, 6.2, colStone, { yaw: -a, groundY: 0.2 });
    }
    // 16 Floorplates arranged in 3 dramatically cantilevered staggered groups (leaving signature Carme Pinós 3-story open-air wind sky-terraces!)
    for (let fl = 0; fl < 16; fl++) {
      const fy = 4.2 + fl * 3.7;
      for (let wing = 0; wing < 3; wing++) {
        // Stagger sky-garden voids on floors 4-6 and 10-12 on alternating wings!
        if ((fl >= 4 && fl <= 6 && wing === 0) || (fl >= 9 && fl <= 11 && wing === 1) || (fl >= 12 && fl <= 13 && wing === 2)) continue;
        const a = coreAngs[wing] + TAU / 6;
        const dist = 10.6;
        mb.addBox(dist * Math.cos(a), fy, dist * Math.sin(a), 14.8, 0.44, 11.4, colWhite, { yaw: -a, groundY: fy });
      }
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Signature Carme Pinós Folding Warm-Timber / Bronze Double-Skin Kinetic Sunshade Louvers!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbWood = grp.addPrimitive(matWood, "torrecube_timber_brise_soleil");
    const coreAngs = [Math.PI * 0.5, Math.PI * 0.5 + TAU / 3, Math.PI * 0.5 + (2 * TAU) / 3];
    for (let wing = 0; wing < 3; wing++) {
      const a = coreAngs[wing] + TAU / 6;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let fl = 1; fl < 16; fl++) {
        if ((fl >= 4 && fl <= 6 && wing === 0) || (fl >= 9 && fl <= 11 && wing === 1) || (fl >= 12 && fl <= 13 && wing === 2)) continue;
        const fy = 4.2 + fl * 3.7 - 1.85;
        // Rhythmic folding louver shutters wrapping outer cantilevered edge of each floor
        for (let b = -3; b <= 3; b++) {
          const lx = 16.4 * ca - b * 2.0 * sa;
          const lz = 16.4 * sa + b * 2.0 * ca;
          mbWood.addBox(lx, fy, lz, 0.14, 3.25, 1.35, (fl + b) % 3 === 0 ? colGold : colDark, { yaw: -a + ((fl + b) % 2 === 0 ? 0.32 : -0.32), groundY: fy - 1.5 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "torrecube_recessed_curtain_wall");
    const coreAngs = [Math.PI * 0.5, Math.PI * 0.5 + TAU / 3, Math.PI * 0.5 + (2 * TAU) / 3];
    for (let wing = 0; wing < 3; wing++) {
      const a = coreAngs[wing] + TAU / 6;
      for (let fl = 1; fl < 16; fl++) {
        if ((fl >= 4 && fl <= 6 && wing === 0) || (fl >= 9 && fl <= 11 && wing === 1) || (fl >= 12 && fl <= 13 && wing === 2)) continue;
        const fy = 4.2 + fl * 3.7 - 1.85;
        mbGlass.addBox(10.6 * Math.cos(a), fy, 10.6 * Math.sin(a), 13.8, 3.25, 10.4, colDark, { yaw: -a, groundY: fy - 1.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Cantilevered concrete sky-ring crowning all 3 structural cores at Y = 62.6 m!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "torrecube_crown_ring");
    mb.addRing(0, 62.0, 0, 7.6, 15.6, 1.15, 36, colWhite, { groundY: 61.5 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Open-sky central wind-chimney oculus ring + mechanical penthouse pods to Y = 64.0 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbConc = grp.addPrimitive(matConc, "torrecube_mechanical_caps");
    const mbGlow = grp.addPrimitive(matGlow, "torrecube_sky_oculus_glow");
    const coreAngs = [Math.PI * 0.5, Math.PI * 0.5 + TAU / 3, Math.PI * 0.5 + (2 * TAU) / 3];
    for (const a of coreAngs) mbConc.addBox(9.8 * Math.cos(a), 63.3, 9.8 * Math.sin(a), 5.6, 1.4, 5.6, colStone, { yaw: -a, groundY: 62.5 });
    mbGlow.addRing(0, 62.8, 0, 7.4, 8.0, 0.36, 36, colAmber, { groundY: 62.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Puerta de Hierro plaza trees + dramatic warm sky-terrace uplights!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "torrecube_plaza_trees");
    const mbGlow = grp.addPrimitive(matGlow, "torrecube_skyterrace_amber_glow");

    for (const [tx, tz, sd] of [
      [-17, 17, 1201], [17, 17, 1202], [-17, -17, 1203], [17, -17, 1204],
      [-18, 0, 1205], [18, 0, 1206], [0, -18, 1207], [-9, 18, 1208], [9, 18, 1209],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.4, 9.0, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    // Glowing warm amber uplights illuminating each open-air sky terrace void!
    const coreAngs = [Math.PI * 0.5, Math.PI * 0.5 + TAU / 3, Math.PI * 0.5 + (2 * TAU) / 3];
    for (const [wing, fl] of [[0, 4], [1, 9], [2, 12]]) {
      const a = coreAngs[wing] + TAU / 6;
      mbGlow.addBox(10.6 * Math.cos(a), 4.2 + fl * 3.7, 10.6 * Math.sin(a), 11.0, 0.24, 7.2, colOrange, { yaw: -a, groundY: 4.0 + fl * 3.7, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L120_Root", children: childNodes, isRoot: true, extras: { shardId: "L120", architect: "Carme Pinós (2005)", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L120", title: "Torre Cube Puerta de Hierro Voladizos", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L120_torre_cube_puerta_de_hierro_voladizos.glb", builderScript: "build_L120.mjs",
    lat: 20.7116, lon: -103.4144, catedralOffsetM: [-6955.3, 0.0, -3861.7], yawDeg: 18.0,
    dimensionsM: { widthX: 42.0, heightY: 64.0, depthZ: 42.0 }, uiAccentHex: "#2D6A4F",
    parts: ["L120_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L120_torre_cube_puerta_de_hierro_voladizos.glb:", JSON.stringify(stats));
}

buildTorreCubeVoladizos();
