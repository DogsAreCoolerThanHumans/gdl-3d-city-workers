#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L71 — Templo San Juan Macías Real Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L71_templo_san_juan_macias_real_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildTemploSanJuanMacias() {
  const scene = new GltfSceneBuilder("L71_Templo_San_Juan_Macias_Real_Vallarta");

  const matStone = scene.addMaterial("Cantera_Moderna_Macias_L71", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78, doubleSided: true });
  const matBronze = scene.addMaterial("Cruz_Campanario_Bronce_L71", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Vitral_Ambar_Macias_L71", { baseColorFactor: [0.34, 0.24, 0.16, 1], metallicFactor: 0.20, roughnessFactor: 0.12, doubleSided: true });
  const matBot = scene.addMaterial("Jardin_RealVallarta_L71", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Vitrales_Y_Cruz_Ambar_L71", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Iconic Zapopan Real Vallarta / Acueducto Modernist Parish Church — Templo San Juan Macías: 42 x 22 x 48 m!

  // 1. Plaza_Plinth_And_Steps (0.16m raised travertine atrium plaza + broad welcoming steps!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matStone, "san_juan_macias_atrio_steps");
    mb.addBox(0, 0.08, 0, 42.0, 0.16, 48.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.42, -3.5, 34.0, 0.52, 34.0, colIvory, { groundY: 0.16 });
    for (let s = 0; s < 5; s++) mb.addBox(0, 0.22 + s * 0.12, 16.5 - s * 0.58, 22.0, 0.12, 0.62, colIvory, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Contemporary Zapopan parabolic fan-plan concrete sanctuary + soaring 21.8m freestanding bell campanile!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStone, "macias_sanctuary_and_campanile");
    // Sculpted trapezoidal modernist sanctuary nave
    mb.addBox(0, 6.2, -4.5, 24.0, 10.8, 26.0, colCantera, { groundY: 0.68 });
    mb.addBox(0, 5.2, -16.0, 14.0, 8.8, 6.0, colWarmStone, { groundY: 0.68 }); // Apse chapel
    // Slender modernist twin-fin concrete campanile bell tower on SE corner (+14.5 X, +12.0 Z, rising to Y = 21.6 m!)
    for (const dx of [-1.2, 1.2]) mb.addBox(14.5 + dx, 10.8, 12.0, 0.72, 20.6, 2.4, colIvory, { groundY: 0.42 });
    mb.addBox(14.5, 16.5, 12.0, 3.2, 0.45, 2.2, colTerra, { groundY: 16.0 });
    mb.addBox(14.5, 19.2, 12.0, 3.2, 0.45, 2.2, colTerra, { groundY: 18.8 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Monumental sweeping concrete portico arch ribs + bronze belfry bells!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSt = grp.addPrimitive(matStone, "macias_portico_ribs");
    const mbBronze = grp.addPrimitive(matBronze, "macias_bells_and_cross");

    // 7 Towering rhythmic concrete facade ribs framing the warm stained-glass narthex!
    for (let i = -3; i <= 3; i++) mbSt.addBox(i * 3.8, 6.8, 9.2, 0.68, 12.4, 2.2, colIvory, { groundY: 0.68 });
    // Sculpted hanging bronze bells inside the slender campanile tower + towering cross!
    for (const by of [17.4, 19.9]) mbBronze.addLathe(14.5, by, 12.0, [[0.52, 0.0], [0.40, 0.35], [0.28, 0.75], [0.12, 0.95]], 18, colWarmStone, { groundY: by });
    mbBronze.addBox(14.5, 20.8, 12.0, 0.22, 2.4, 0.22, colOrange, { groundY: 19.6 });
    mbBronze.addBox(14.5, 21.2, 12.0, 1.45, 0.22, 0.22, colOrange, { groundY: 20.5 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Glowing floor-to-ceiling warm amber modernist stained-glass sanctuary walls!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "macias_stained_glass");
    const mbGlow = grp.addPrimitive(matGlow, "macias_amber_stained_glow");
    mbGlass.addBox(0, 6.6, 8.6, 22.0, 11.4, 0.16, colDark, { groundY: 0.8 });
    for (let i = -2; i <= 2; i++) mbGlow.addBox(i * 3.8 + 1.9, 6.8, 8.72, 2.6, 10.2, 0.06, colAmber, { groundY: 1.0, aoStrength: 0.06 });
    for (const sx of [-12.1, 12.1]) {
      for (let z = -12; z <= 4; z += 4.0) mbGlow.addBox(sx, 7.2, z, 0.12, 7.6, 1.6, colAmber, { groundY: 3.0, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStone, "macias_cornice_trim");
    mb.addCorniceProfile(0, 11.6, -4.5, 0, 0.78, null, colIvory, { wrapRect: [24.8, 26.8], height: 0.84, groundY: 11.2 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic soaring swept hyperbolic-paraboloid wing sanctuary roof cresting to Y = 18.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSt = grp.addPrimitive(matStone, "macias_swept_roof_shell");
    const segs = 16;
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs, u1 = (s + 1) / segs;
      const z0 = -18.0 + 29.0 * u0, z1 = -18.0 + 29.0 * u1;
      const yRidge0 = 12.8 + 6.0 * Math.pow(u0, 1.4), yRidge1 = 12.8 + 6.0 * Math.pow(u1, 1.4);
      const yEave0 = 11.8 + 1.8 * u0, yEave1 = 11.8 + 1.8 * u1;
      mbSt.addFlatQuad([0, yRidge0, z0], [0, yRidge1, z1], [13.2, yEave1, z1], [13.2, yEave0, z0], colTerra, { groundY: 11.5 });
      mbSt.addFlatQuad([-13.2, yEave0, z0], [-13.2, yEave1, z1], [0, yRidge1, z1], [0, yRidge0, z0], colTerra, { groundY: 11.5 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush Real Vallarta atrio trees, bronze bollards & glowing facade cross!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "macias_atrio_trees");
    const mbBronze = grp.addPrimitive(matBronze, "macias_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "macias_atrio_lights");

    for (const [tx, tz, sd] of [
      [-16, 19, 7101], [16, 19, 7102], [-18, 6, 7103], [18, 6, 7104],
      [-18, -8, 7105], [18, -8, 7106], [-16, -20, 7107], [0, -21, 7108], [16, -20, 7109],
      [-8, 20, 7110], [8, 20, 7111],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.4, 9.0, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    mbGlow.addBox(0, 15.8, 10.6, 0.36, 4.4, 0.24, colOrange, { groundY: 13.0, aoStrength: 0.04 });
    mbGlow.addBox(0, 16.6, 10.6, 2.4, 0.36, 0.24, colOrange, { groundY: 15.0, aoStrength: 0.04 });
    for (let x = -16; x <= 16; x += 4.0) mbBronze.addLathe(x, 0.16, 22.0, [[0.10, 0.0], [0.085, 0.85], [0.0, 0.94]], 14, colDark, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L71_Root", children: childNodes, isRoot: true, extras: { shardId: "L71", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L71", title: "Templo San Juan Macias Real Vallarta", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L71_templo_san_juan_macias_real_vallarta.glb", builderScript: "build_L71.mjs",
    lat: 20.6826, lon: -103.4288, catedralOffsetM: [-8452.4, 0.0, -651.0], yawDeg: 0.0,
    dimensionsM: { widthX: 42.0, heightY: 22.0, depthZ: 48.0 }, uiAccentHex: "#FF6B00",
    parts: ["L71_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L71_templo_san_juan_macias_real_vallarta.glb:", JSON.stringify(stats));
}

buildTemploSanJuanMacias();
