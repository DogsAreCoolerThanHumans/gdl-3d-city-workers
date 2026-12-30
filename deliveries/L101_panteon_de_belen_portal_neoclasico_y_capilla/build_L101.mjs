#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L101 — Panteón de Belén Portal Neoclásico y Capilla
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L101_panteon_de_belen_portal_neoclasico_y_capilla.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPanteonDeBelen() {
  const scene = new GltfSceneBuilder("L101_Panteon_de_Belen_Portal_Neoclasico_Capilla");

  const matCantera = scene.addMaterial("Cantera_Antigua_Belen_L101", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matMarble = scene.addMaterial("Marmol_Mausoleos_Belen_L101", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.62 });
  const matIron = scene.addMaterial("Rejas_Forjadas_Belen_L101", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.36 });
  const matBot = scene.addMaterial("Cipreses_Vampiro_Belen_L101", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.86 });
  const matGlow = scene.addMaterial("Faroles_Nocturnos_Ambar_L101", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.56, 0.12] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Iconic 1848 Manuel Gómez Ibarra Neoclassical Panteón de Belén (Santa Paula): 46 x 18 x 44 m!

  // 1. Plaza_Plinth_And_Steps (Grounded stone courtyard + central cross-axis walkways & raised mausoleum dais!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matCantera, "belen_courtyard_plinth_and_steps");
    mb.addBox(0, 0.08, 0, 46.0, 0.16, 44.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.24, 0, 40.0, 0.16, 38.0, colIvory, { groundY: 0.16 });
    for (let s = 0; s < 4; s++) mb.addBox(0, 0.34 + s * 0.14, -1.5, 13.5 - s * 0.65, 0.14, 13.5 - s * 0.65, colIvory, { groundY: 0.3 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Central 1848 Egyptian-Neoclassical Mausoleum Capilla + Perimeter Niche Cloister Gallery Walls!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matCantera, "belen_central_mausoleum_and_cloisters");
    // Iconic central square Neoclassical/Egyptian-Revival Mausoleum Chapel (Capilla Central) at (0, -1.5 Z)!
    mb.addBox(0, 4.4, -1.5, 9.6, 7.2, 9.6, colCantera, { groundY: 0.8 });
    // Enclosing perimeter funerary gallery wall pavilions on West, East & North sides!
    mb.addBox(0, 3.2, -17.5, 40.0, 5.8, 4.8, colWarmStone, { groundY: 0.32 });
    mb.addBox(-18.5, 3.2, -1.0, 4.8, 5.8, 30.0, colWarmStone, { groundY: 0.32 });
    mb.addBox(18.5, 3.2, -1.0, 4.8, 5.8, 30.0, colWarmStone, { groundY: 0.32 });
    // Grand Neoclassical South Entry Portal Pylons (+17.5 Z)
    for (const sx of [-11.5, 11.5]) mb.addBox(sx, 3.8, 17.5, 16.0, 7.0, 3.4, colCantera, { groundY: 0.32 });
    mb.addBox(0, 6.2, 17.5, 7.4, 2.2, 3.4, colIvory, { groundY: 5.0 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Continuous 1848 Neoclassical Perimeter Niche Arcades + Central Chapel 4-Sided Doric Porticoes + South Entry Arch!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mb = grp.addPrimitive(matCantera, "belen_neoclassical_arcades");
    mb.addArcadeRow(0, 0.32, -14.6, 8, 4.2, 4.8, 0.92, 0.54, colIvory, { segs: 14, groundY: 0.32 });
    mb.addArcadeRow(-15.6, 0.32, -1.0, 6, 4.4, 4.8, 0.92, 0.54, colIvory, { yaw: Math.PI * 0.5, segs: 14, groundY: 0.32 });
    mb.addArcadeRow(15.6, 0.32, -1.0, 6, 4.4, 4.8, 0.92, 0.54, colIvory, { yaw: -Math.PI * 0.5, segs: 14, groundY: 0.32 });
    // Grand South Neoclassical Entry Triumphal Portal Arch (+19.4 Z) with paired Doric columns & triangular pediment!
    mb.addArch(0, 0.32, 19.3, 6.2, 5.4, 1.15, 0.68, 22, colIvory, { keystone: true, groundY: 0.32 });
    for (const sx of [-4.2, -3.2, 3.2, 4.2]) mb.addCylinder(sx, 0.32, 19.6, 0.32, 0.28, 7.0, 18, colIvory, { flutes: 12, fluteDepth: 0.07, groundY: 0.32 });
    mb.addLathe(0, 7.6, 19.4, [[5.4, 0.0], [3.2, 1.4], [0.0, 2.4]], 4, colIvory, { phase: Math.PI / 4, groundY: 7.4 });
    // 16 Fluted Doric columns wrapping all 4 faces of Central Chapel
    for (const sx of [-5.2, -2.0, 2.0, 5.2]) {
      for (const sz of [-6.7, 3.7]) mb.addCylinder(sx, 0.8, sz, 0.30, 0.26, 6.8, 16, colIvory, { flutes: 10, fluteDepth: 0.06, groundY: 0.8 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Historic Carved Marble Mausoleums, Crypt Sarcophagi & Wrought-Iron Entry Gates!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbMarb = grp.addPrimitive(matMarble, "belen_historic_marble_tombs");
    const mbIron = grp.addPrimitive(matIron, "belen_wrought_iron_gates");

    // 8 Carved Neoclassical marble tomb monuments & obelisks arranged symmetrically in the courtyard quadrants!
    for (const [mx, mz] of [[-9.5, -8.5], [9.5, -8.5], [-9.5, 6.5], [9.5, 6.5], [-9.5, -1.5], [9.5, -1.5], [-5.5, 11.5], [5.5, 11.5]]) {
      mbMarb.addBox(mx, 0.92, mz, 2.2, 1.2, 2.8, colIvory, { groundY: 0.32 });
      mbMarb.addLathe(mx, 1.52, mz, [[0.65, 0.0], [0.42, 0.95], [0.22, 2.45], [0.0, 2.95]], 4, colCantera, { phase: Math.PI / 4, groundY: 1.5 });
    }
    for (let p = -6; p <= 6; p++) mbIron.addCylinder(p * 0.44, 0.32, 18.8, 0.025, 0.020, 4.4, 8, colDark, { groundY: 0.32 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Stepped neoclassical stone cornices & carved funerary roof urns!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matCantera, "belen_cornices_and_urns");
    mb.addCorniceProfile(0, 7.6, -1.5, 0, 0.78, null, colIvory, { wrapRect: [10.8, 10.8], height: 0.84, groundY: 7.2 });
    mb.addCorniceProfile(0, 5.8, -1.0, 0, 0.62, null, colIvory, { wrapRect: [40.8, 37.8], height: 0.68, groundY: 5.5 });
    for (const [ux, uz] of [[-5.2, -6.7], [5.2, -6.7], [-5.2, 3.7], [5.2, 3.7], [-4.2, 19.3], [4.2, 19.3]]) {
      mb.addLathe(ux, 8.2, uz, [[0.28, 0.0], [0.18, 0.45], [0.34, 0.92], [0.14, 1.35], [0.0, 1.58]], 14, colIvory, { groundY: 8.0 });
    }
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic Stepped Egyptian-Neoclassical Pyramid Roof & Obelisk Finial crowning the Central Capilla to Y = 17.8 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mb = grp.addPrimitive(matCantera, "belen_pyramid_mausoleum_roof");
    const mbIron = grp.addPrimitive(matIron, "belen_apex_cross");
    // Stepped monumental pyramid roof soaring from Y = 8.4 -> 15.8 m!
    for (let st = 0; st < 8; st++) {
      const w = 9.2 - st * 0.96;
      mb.addBox(0, 8.6 + st * 0.85, -1.5, w, 0.85, w, st % 2 === 0 ? colCantera : colWarmStone, { groundY: 8.4 });
    }
    mb.addLathe(0, 15.2, -1.5, [[1.15, 0.0], [0.95, 0.85], [0.42, 1.65], [0.0, 2.25]], 4, colIvory, { phase: Math.PI / 4, groundY: 15.0 });
    mbIron.addBox(0, 17.6, -1.5, 0.14, 1.2, 0.14, colDark, { groundY: 17.0 });
    mbIron.addBox(0, 17.8, -1.5, 0.72, 0.14, 0.14, colDark, { groundY: 17.0 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Ancient Panteón de Belén Cypresses, the Legendary Vampire-Legend Tree & Atmospheric Warm Lanterns!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "belen_ancient_cypress_trees");
    const mbIron = grp.addPrimitive(matIron, "belen_night_tour_lanterns");
    const mbGlow = grp.addPrimitive(matGlow, "belen_warm_lantern_globes");

    for (const [tx, tz, sd] of [
      [-12.5, -11.5, 1011], [12.5, -11.5, 1012], [-12.5, 11.5, 1013], [12.5, 11.5, 1014],
      [-21, 16, 1015], [21, 16, 1016], [-21, -16, 1017], [21, -16, 1018],
    ]) {
      mbBot.addTreeCluster(tx, 0.32, tz, 3, 1.2, 9.8, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (const [lx, lz] of [[-5.2, 6.2], [5.2, 6.2], [-5.2, -9.2], [5.2, -9.2], [-7.5, 20.8], [7.5, 20.8]]) {
      mbIron.addLathe(lx, 0.32, lz, [[0.18, 0.0], [0.10, 4.4], [0.18, 4.6]], 12, colDark, { groundY: 0.32 });
      mbGlow.addSphere(lx, 5.0, lz, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L101_Root", children: childNodes, isRoot: true, extras: { shardId: "L101", architect: "Manuel Gómez Ibarra (1848)", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L101", title: "Panteon de Belen Portal Neoclasico y Capilla", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L101_panteon_de_belen_portal_neoclasico_y_capilla.glb", builderScript: "build_L101.mjs",
    lat: 20.6884, lon: -103.3446, catedralOffsetM: [301.5, 0.0, -1293.2], yawDeg: 0.0,
    dimensionsM: { widthX: 46.0, heightY: 18.0, depthZ: 44.0 }, uiAccentHex: "#FFB74D",
    parts: ["L101_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L101_panteon_de_belen_portal_neoclasico_y_capilla.glb:", JSON.stringify(stats));
}

buildPanteonDeBelen();
