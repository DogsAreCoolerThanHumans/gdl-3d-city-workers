#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L27 — Palacio de Gobierno de Jalisco Barroco
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L27_palacio_gobierno_jalisco.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPalacioGobierno() {
  const scene = new GltfSceneBuilder("L27_Palacio_De_Gobierno_Jalisco");

  const matCantera = scene.addMaterial("Cantera_Dorada_Huentitan", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matCarved = scene.addMaterial("Cantera_Labrada_Churrigueresca", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.82 });
  const matIron = scene.addMaterial("Herreria_Balcones_Palacio", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.76, roughnessFactor: 0.38 });
  const matWood = scene.addMaterial("Puertas_Cedro_Palacio", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.62 });
  const matGold = scene.addMaterial("Reloj_Y_Escudo_Jalisco", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.24 });
  const matGlow = scene.addMaterial("Faroles_Y_Salones_Palacio", { baseColorFactor: [1, 0.90, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.60, 0.16] });

  const colCantera = hexToLinear("#D8B892");
  const colWarm = hexToLinear("#C4976C");
  const colIvory = hexToLinear("#E6D2B5");
  const colCarved = hexToLinear("#8F6340");
  const colDark = hexToLinear("#3A3530");
  const colGold = hexToLinear("#E8B73F");

  const childNodes = [];
  // Dimensions: 74 x 62 m (-37..+37 X, -31..+31 Z), heightY = 23.6 m. Main Churrigueresque Baroque facade faces +Z (Plaza de Armas)!

  // 1. Cantera_Sidewalk_Plinth (74 x 62 m grounded strictly at Y = 0.000 m)
  {
    const grp = scene.createMeshGroup("Cantera_Sidewalk_Plinth");
    const mb = grp.addPrimitive(matCantera, "palacio_cantera_plinth");

    mb.addBox(0, 0.16, 0, 74.0, 0.32, 62.0, colWarm, { groundY: 0.0, aoStrength: 0.28 });
    mb.addBox(0, 0.48, 0, 66.0, 0.32, 54.0, colCantera, { groundY: 0.0 });
    for (let s = 0; s < 3; s++) mb.addBox(0, 0.38 + s * 0.12, 28.4 - s * 0.55, 22.0 - s, 0.12, 0.65, colIvory, { groundY: 0.32 });
    // Central courtyard geometric cantera paving medallion
    mb.addRing(0, 0.65, 0, 6.5, 8.2, 0.04, 40, colWarm, { groundY: 0.64 });
    childNodes.push(scene.addNode({ name: "Cantera_Sidewalk_Plinth", mesh: grp.index }));
  }

  // 2. Rusticated_Ground_Arcade (Hollow 4-wing 1774 palace body + rusticated ground arches!)
  {
    const grp = scene.createMeshGroup("Rusticated_Ground_Arcade");
    const mbStone = grp.addPrimitive(matCantera, "palacio_four_wings_arcade");
    const mbWood = grp.addPrimitive(matWood, "ground_palace_doors");

    const baseY = 0.64, H = 14.6;
    // 4 Grand perimeter palace wings enclosing a 34 x 24 m central patio (X in [-17..+17], Z in [-12..+12])
    mbStone.addBox(0, baseY + H * 0.5, -18.5, 64.0, H, 13.0, colCantera, { groundY: baseY, aoStrength: 0.28 }); // Rear East
    mbStone.addBox(-20.0, baseY + H * 0.5, 18.5, 24.0, H, 13.0, colCantera, { groundY: baseY }); // Front Left
    mbStone.addBox(20.0, baseY + H * 0.5, 18.5, 24.0, H, 13.0, colCantera, { groundY: baseY }); // Front Right
    mbStone.addBox(0, baseY + 10.6, 18.5, 16.0, 8.0, 13.0, colCantera, { groundY: baseY + 6.5 }); // Over-portal upper hall
    mbStone.addBox(-25.5, baseY + H * 0.5, 0.0, 13.0, H, 24.5, colCantera, { groundY: baseY }); // North wing
    mbStone.addBox(25.5, baseY + H * 0.5, 0.0, 13.0, H, 24.5, colCantera, { groundY: baseY }); // South wing

    // Rhythmic rusticated ground-floor Baroque facade arches flanking central portal (5 left + 5 right!)
    mbStone.addArcadeRow(-20.2, baseY, 25.1, 5, 4.4, 6.4, 1.15, 0.72, colIvory, { segs: 14, groundY: baseY });
    mbStone.addArcadeRow(20.2, baseY, 25.1, 5, 4.4, 6.4, 1.15, 0.72, colIvory, { segs: 14, groundY: baseY });
    // Continuous flank street arcades along West & East outer elevations (±32.1 m)
    mbStone.addArcadeRow(-32.1, baseY, 0, 9, 5.2, 6.4, 1.15, 0.72, colIvory, { yaw: -Math.PI * 0.5, segs: 12, groundY: baseY });
    mbStone.addArcadeRow(32.1, baseY, 0, 9, 5.2, 6.4, 1.15, 0.72, colIvory, { yaw: Math.PI * 0.5, segs: 12, groundY: baseY });
    // Recessed carved cedar palace ground doors
    for (const sx of [-29, -24.6, -20.2, -15.8, -11.4, 11.4, 15.8, 20.2, 24.6, 29]) {
      mbWood.addBox(sx, baseY + 2.4, 24.7, 2.6, 4.6, 0.24, colDark, { groundY: baseY });
    }
    mbStone.addCorniceProfile(0, baseY + H - 0.35, 0, 0, 0.85, null, colIvory, { wrapRect: [65.0, 51.0], height: 0.92, groundY: 14.0 });
    childNodes.push(scene.addNode({ name: "Rusticated_Ground_Arcade", mesh: grp.index }));
  }

  // 3. Monumental_Baroque_Central_Portal (Iconic triple-tiered Churrigueresque portal!)
  {
    const grp = scene.createMeshGroup("Monumental_Baroque_Central_Portal");
    const mbCarved = grp.addPrimitive(matCarved, "churrigueresque_portal_estipites");
    const mbWood = grp.addPrimitive(matWood, "palacio_main_entrance_doors");
    const mbGlow = grp.addPrimitive(matGlow, "central_balcony_window");

    const fz = 25.4, baseY = 0.64;
    mbCarved.addBox(0, baseY + 7.4, fz, 13.6, 14.8, 1.4, colIvory, { groundY: baseY });
    // Monumental arched main entry gateway + heavy bronze-studded cedar palace doors
    mbCarved.addArch(0, baseY, fz + 0.55, 6.4, 6.8, 1.25, 0.65, 18, colIvory, { keystone: true, groundY: baseY });
    mbWood.addBox(0, baseY + 2.8, fz - 0.1, 4.6, 5.4, 0.30, colDark, { groundY: baseY });
    // 8 Ornate paired fluted & estípite Churrigueresque columns framing Tiers 1 & 2!
    for (const sx of [-5.4, -3.8, 3.8, 5.4]) {
      mbCarved.addCylinder(sx, baseY, fz + 0.95, 0.42, 0.36, 6.6, 20, colIvory, { flutes: 12, fluteDepth: 0.08, rings: 4, groundY: baseY });
      mbCarved.addCylinder(sx, baseY + 7.2, fz + 0.95, 0.36, 0.32, 6.6, 20, colIvory, { flutes: 12, fluteDepth: 0.08, rings: 4, groundY: baseY + 7.0 });
      mbCarved.addLathe(sx, baseY + 6.6, fz + 0.95, [[0.40, 0.0], [0.62, 0.25], [0.65, 0.55]], 14, colWarm, { groundY: baseY + 6.0 });
      mbCarved.addLathe(sx, baseY + 13.8, fz + 0.95, [[0.34, 0.0], [0.58, 0.25], [0.62, 0.55]], 14, colWarm, { groundY: baseY + 13.0 });
    }
    // Historic central Independence balcony (where Hidalgo abolished slavery!) + glowing tall French doors
    mbCarved.addBox(0, baseY + 7.2, fz + 1.35, 6.8, 0.45, 1.85, colIvory, { groundY: baseY + 6.5 });
    mbGlow.addBox(0, baseY + 10.6, fz + 0.45, 3.8, 4.6, 0.18, shadeColor(colGold, 0.72), { groundY: baseY + 7.5, aoStrength: 0.06 });
    childNodes.push(scene.addNode({ name: "Monumental_Baroque_Central_Portal", mesh: grp.index }));
  }

  // 4. Clock_Pediment_And_Crest (Iconic 1774 sculpted stone clock pediment & Mexican coat of arms!)
  {
    const grp = scene.createMeshGroup("Clock_Pediment_And_Crest");
    const mbCarved = grp.addPrimitive(matCarved, "clock_pediment_masonry");
    const mbGold = grp.addPrimitive(matGold, "palace_clock_and_crest");

    const fz = 25.5, baseY = 15.3;
    // Tier 3 sculpted Churrigueresque clock attic rising from Y = 15.3 -> 23.6 m!
    mbCarved.addBox(0, baseY + 2.8, fz, 10.8, 5.6, 1.5, colIvory, { groundY: baseY });
    // Sweeping curved Baroque scrolled S-volutes flanking the clock pediment
    for (const sx of [-1, 1]) {
      mbCarved.addTube([[sx * 5.2, baseY + 5.2, fz + 0.4], [sx * 7.2, baseY + 2.4, fz + 0.4], [sx * 9.2, baseY + 0.4, fz + 0.4]], 0.52, 10, colIvory, { groundY: baseY });
      mbCarved.addLathe(sx * 9.2, baseY + 0.4, fz + 0.4, [[0.42, 0.0], [0.24, 0.45], [0.44, 0.85], [0.06, 1.35]], 12, colWarm, { groundY: baseY });
    }
    // Iconic circular gilded bronze Palacio de Gobierno clock face + arched hood + flagpole crest!
    mbGold.addCylinder(0, baseY + 2.9, fz + 0.78, 1.48, 1.48, 0.22, 28, colGold, { groundY: baseY + 2.0 });
    mbCarved.addArch(0, baseY + 2.6, fz + 0.45, 5.4, 3.8, 1.35, 0.55, 16, colIvory, { keystone: true, groundY: baseY + 2.5 });
    mbCarved.addLathe(0, baseY + 6.4, fz + 0.4, [[1.35, 0.0], [0.85, 0.75], [0.35, 1.45], [0.06, 2.05]], 14, colIvory, { groundY: baseY + 6.0 });
    // National flagpole mast rising cleanly behind the crest
    mbGold.addCylinder(0, baseY + 5.5, fz - 0.6, 0.07, 0.04, 3.2, 10, colGold, { groundY: baseY + 5.0 });
    childNodes.push(scene.addNode({ name: "Clock_Pediment_And_Crest", mesh: grp.index }));
  }

  // 5. Mixtilinear_Balcony_Gables (Signature undulating Baroque balcony crowns & iron balconies!)
  {
    const grp = scene.createMeshGroup("Mixtilinear_Balcony_Gables");
    const mbCarved = grp.addPrimitive(matCarved, "mixtilinear_balcony_gables");
    const mbIron = grp.addPrimitive(matIron, "baroque_iron_balconies");
    const mbGlow = grp.addPrimitive(matGlow, "upper_palace_windows");

    const xs = [-29, -24.6, -20.2, -15.8, -11.4, 11.4, 15.8, 20.2, 24.6, 29];
    for (const bx of xs) {
      // Second-story tall palace window + undulating mixtilinear carved stone lintel gable + forged iron balcony!
      mbGlow.addBox(bx, 10.6, 25.05, 2.0, 3.6, 0.14, shadeColor(colGold, 0.62), { groundY: 8.5, aoStrength: 0.08 });
      mbCarved.addBox(bx, 8.65, 25.75, 3.2, 0.32, 1.25, colIvory, { groundY: 8.0 });
      // Undulating mixtilinear Baroque pediment wave above each window
      const gPts = [];
      for (let s = 0; s <= 12; s++) {
        const u = s / 12, lx = -1.5 + 3.0 * u;
        gPts.push([bx + lx, 12.6 + 0.85 * Math.sin(Math.PI * u) + 0.18 * Math.sin(3 * Math.PI * u), 25.35]);
      }
      mbCarved.addTube(gPts, 0.18, 7, colIvory, { groundY: 12.0 });
      // Forged wrought-iron balcony railing & pickets
      mbIron.addTube([[bx - 1.55, 9.75, 26.3], [bx + 1.55, 9.75, 26.3]], 0.036, 6, colDark, { groundY: 9.0 });
      for (let p = -4; p <= 4; p++) mbIron.addCylinder(bx + p * 0.36, 8.80, 26.3, 0.016, 0.016, 0.96, 5, colDark, { groundY: 8.8 });
    }
    childNodes.push(scene.addNode({ name: "Mixtilinear_Balcony_Gables", mesh: grp.index }));
  }

  // 6. Corner_Garitones_Turrets (Iconic sculpted Baroque corner sentinel watch-turrets!)
  {
    const grp = scene.createMeshGroup("Corner_Garitones_Turrets");
    const mbCarved = grp.addPrimitive(matCarved, "corner_baroque_garitones");
    const mbGold = grp.addPrimitive(matGold, "gariton_finials");

    // Famous cantilevered corner Baroque sentinel turrets (garitones) on NW, NE, SW & SE palace corners!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const gx = sx * 32.0, gz = sz * 25.0;
        // Stepped carved stone corbel console supporting octagonal watch-turret shaft (Y = 12.6..19.2 m)
        mbCarved.addLathe(gx, 12.2, gz, [[0.25, 0.0], [1.15, 1.15], [1.65, 1.85], [1.55, 4.65], [1.85, 4.95], [1.25, 6.25], [0.25, 7.15]], 10, colIvory, {
          groundY: 12.0,
        });
        mbGold.addCylinder(gx, 19.3, gz, 0.06, 0.04, 1.15, 8, colGold, { groundY: 19.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Corner_Garitones_Turrets", mesh: grp.index }));
  }

  // 7. Interior_Courtyard_Parapet (Two-story Baroque interior courtyard cloister + balustrade!)
  {
    const grp = scene.createMeshGroup("Interior_Courtyard_Parapet");
    const mbStone = grp.addPrimitive(matCantera, "courtyard_cloister_and_parapet");

    // Iconic two-story inner patio arcades (home to Orozco's Hidalgo mural staircase!)
    for (const [y0, h] of [[0.64, 6.4], [7.4, 6.4]]) {
      mbStone.addArcadeRow(0, y0, -12.0, 7, 4.8, h, 1.05, 0.62, colIvory, { segs: 12, groundY: y0 });
      mbStone.addArcadeRow(0, y0, 12.0, 7, 4.8, h, 1.05, 0.62, colIvory, { yaw: Math.PI, segs: 12, groundY: y0 });
      mbStone.addArcadeRow(-17.0, y0, 0, 5, 4.8, h, 1.05, 0.62, colIvory, { yaw: Math.PI * 0.5, segs: 12, groundY: y0 });
      mbStone.addArcadeRow(17.0, y0, 0, 5, 4.8, h, 1.05, 0.62, colIvory, { yaw: -Math.PI * 0.5, segs: 12, groundY: y0 });
    }
    // Roofline carved stone balustrade + Baroque stone urn finials crowning ALL 4 outer palace wings!
    for (let x = -31; x <= 31; x += 1.2) {
      if (Math.abs(x) >= 10.0) {
        mbStone.addLathe(x, 15.25, 24.8, [[0.14, 0.0], [0.10, 0.35], [0.15, 0.72], [0.12, 1.15]], 16, colIvory, { groundY: 15.0 });
      }
      mbStone.addLathe(x, 15.25, -24.8, [[0.14, 0.0], [0.10, 0.35], [0.15, 0.72], [0.12, 1.15]], 16, colIvory, { groundY: 15.0 });
    }
    for (let z = -23.5; z <= 23.5; z += 1.2) {
      mbStone.addLathe(-31.8, 15.25, z, [[0.14, 0.0], [0.10, 0.35], [0.15, 0.72], [0.12, 1.15]], 16, colIvory, { groundY: 15.0 });
      mbStone.addLathe(31.8, 15.25, z, [[0.14, 0.0], [0.10, 0.35], [0.15, 0.72], [0.12, 1.15]], 16, colIvory, { groundY: 15.0 });
    }
    // Monumental courtyard carved central stone fountain & Orozco mural grand stair balustrades
    mbStone.addLathe(0, 0.64, 0, [[3.8, 0.0], [3.8, 0.72], [3.4, 0.72], [3.4, 0.28], [0.85, 0.28], [0.65, 1.85], [1.85, 2.15], [0.0, 2.35]], 32, colIvory, { groundY: 0.64 });
    childNodes.push(scene.addNode({ name: "Interior_Courtyard_Parapet", mesh: grp.index }));
  }

  // 8. Carved_Gargoyles_And_Lanterns (Sculpted Baroque rain spouts & Plaza de Armas lamps!)
  {
    const grp = scene.createMeshGroup("Carved_Gargoyles_And_Lanterns");
    const mbCarved = grp.addPrimitive(matCarved, "baroque_gargoyle_spouts");
    const mbIron = grp.addPrimitive(matIron, "colonial_lantern_posts");
    const mbGlow = grp.addPrimitive(matGlow, "colonial_warm_lantern_globes");

    // 22 Projecting carved stone rainwater gargoyles (cañones de desagüe) along upper palace cornice!
    for (let x = -28; x <= 28; x += 5.6) {
      for (const [gz, dir] of [[25.4, 1], [-25.4, -1]]) {
        mbCarved.addTube([[x, 14.8, gz], [x, 14.65, gz + dir * 1.45]], 0.18, 8, colIvory, { groundY: 14.0 });
        mbCarved.addSphere(x, 14.68, gz + dir * 1.48, 0.22, 0.22, 0.24, 6, 8, colWarm, { groundY: 14.0 });
      }
    }
    // 10 Colonial wrought-iron streetlamps along Plaza de Armas frontage
    for (let x = -32; x <= 32; x += 8) {
      mbIron.addLathe(x, 0.32, 29.5, [[0.22, 0.0], [0.22, 0.22], [0.14, 1.05], [0.075, 4.45], [0.18, 4.65]], 12, colDark, { groundY: 0.32 });
      mbGlow.addCylinder(x, 4.95, 29.5, 0.16, 0.22, 0.48, 6, colGold, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Carved_Gargoyles_And_Lanterns", mesh: grp.index }));
  }

  scene.addNode({ name: "PalacioGobierno_Root", children: childNodes, isRoot: true, extras: { shardId: "L27", builtYear: 1774, license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L27", title: "Palacio de Gobierno de Jalisco Barroco", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L27_palacio_gobierno_jalisco.glb", builderScript: "build_L27.mjs",
    lat: 20.6761, lon: -103.34632, catedralOffsetM: [122.7, 0.0, 68.6], yawDeg: 270.0,
    dimensionsM: { widthX: 74.0, heightY: 24.0, depthZ: 62.0 }, uiAccentHex: "#FF6B00",
    parts: ["PalacioGobierno_Root", "Cantera_Sidewalk_Plinth", "Rusticated_Ground_Arcade", "Monumental_Baroque_Central_Portal", "Clock_Pediment_And_Crest", "Mixtilinear_Balcony_Gables", "Corner_Garitones_Turrets", "Interior_Courtyard_Parapet", "Carved_Gargoyles_And_Lanterns"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L27_palacio_gobierno_jalisco.glb:", JSON.stringify(stats));
}

buildPalacioGobierno();
