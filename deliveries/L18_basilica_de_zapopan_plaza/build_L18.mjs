#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L18 — Basílica de Nuestra Señora de Zapopan & Plaza
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (17th-century Franciscan Basilica & Grand Atrium, Zapopan Centro):
 *   - Atrium_Plinth_And_Steps: Grounded 90 x 72 m carved cantera atrium esplanade (Y = 0.000 m),
 *     stepped basilica podium stairs, perimeter stone balusters, and Franciscan garden beds
 *   - Baroque_Tiered_Main_Portal: Richly sculpted 3-tier Plateresque/Baroque retablo facade
 *     in golden Zapopan cantera with paired Solomonic/fluted columns, arched bronze doors,
 *     choral rose/quatrefoil window, carved niches, scrolled volutes, & baroque gable crest
 *   - Twin_Belfry_Towers: Iconic slender twin two-tier Baroque bell towers (47.5 m tall) with
 *     arched belfry openings, cast bronze hanging bells, corner pilasters, glazed azulejo
 *     tiled cupolas, lanterns & wrought-iron crosses
 *   - Central_Talavera_Cupola: Octagonal windowed crossing drum crowned with a ribbed glazed
 *     ochre-and-terracotta talavera tile dome, 8-columned lantern cupola, & bronze cross
 *   - Convent_Cloister_Wings: Flanking Franciscan monastery cloister wings with semicircular
 *     colonnaded galleries, vaulted nave buttresses, & warm clerestory windows
 *   - Atrium_Archway_And_Cross: Monumental Zapopan baroque stone atrium gateway arch spanning
 *     the forecourt entrance, wrought-iron gates, warm colonial faroles, & sculpted atrial cross
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L18_basilica_de_zapopan_plaza.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildBasilicaZapopan() {
  const scene = new GltfSceneBuilder("L18_Basilica_De_Zapopan_Plaza");

  // PBR Materials
  const matCantera = scene.addMaterial("Cantera_Dorada_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Barroca_Labrada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.85,
  });
  const matTalavera = scene.addMaterial("Azulejo_Talavera_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.24,
  });
  const matBronze = scene.addMaterial("Bronce_Campanas_Puertas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.34,
  });
  const matIron = scene.addMaterial("Hierro_Forjado_Atrio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.70,
    roughnessFactor: 0.44,
  });
  const matGlow = scene.addMaterial("Vitrales_Y_Faroles_Calidos", {
    baseColorFactor: [1, 0.88, 0.58, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.56, 0.14],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCantera = hexToLinear("#DFC49E");
  const colWarmStone = hexToLinear("#C9A173");
  const colTalaveraGold = hexToLinear("#E8B73F");
  const colOchreDark = hexToLinear("#9E784E");
  const colDarkWood = hexToLinear("#4A3C31");
  const colOrange = hexToLinear("#FF6B00");
  const colIvory = hexToLinear("#EDE0CB");
  const colAmber = hexToLinear("#FFB74D");
  const colJadeTile = hexToLinear("#2D6A4F");

  const childNodes = [];

  // Helper: fluted Baroque/Corinthian stone column
  const addBaroqueCol = (mb, cx, y0, cz, r, h, col) => {
    mb.addBox(cx, y0 + 0.16, cz, r * 2.5, 0.32, r * 2.5, colWarmStone, { groundY: y0 });
    mb.addCylinder(cx, y0 + 0.32, cz, r, r * 0.88, h - 0.68, 20, col, {
      flutes: 10,
      fluteDepth: 0.075,
      rings: 3,
      capTop: false,
      capBottom: false,
      groundY: y0,
    });
    mb.addLathe(cx, y0 + h - 0.36, cz, [[r * 0.88, 0.0], [r * 1.18, 0.16], [r * 1.38, 0.30], [r * 1.32, 0.36]], 14, colIvory, {
      groundY: y0,
    });
  };

  // Basilica faces South (+Z), atrium forecourt at Z = +6..+36 m, church & cloisters at Z = -34..+6 m

  // -------------------------------------------------------------------------
  // 1. Atrium_Plinth_And_Steps (90 x 72 m grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Atrium_Plinth_And_Steps");
    const mbStone = grp.addPrimitive(matCanteraCarved, "atrium_plaza_steps_walls");

    // Full Zapopan Basilica atrium esplanade grounded strictly at Y = 0.000 m
    mbStone.addBox(0, 0.16, 0, 90.0, 0.32, 72.0, colWarmStone, { groundY: 0.0, aoStrength: 0.28 });
    // Raised basilica & convent platform terrace (Z = -35..+8 m, Y = 0.32 -> 1.28 m)
    mbStone.addBox(0, 0.80, -13.5, 84.0, 0.96, 43.0, colCantera, { groundY: 0.0, aoStrength: 0.30 });

    // Wide ceremonial approach staircase leading from Atrium up to Basilica portal (Z = +8..+13 m)
    for (let s = 0; s < 5; s++) {
      mbStone.addBox(0, 0.42 + s * 0.19, 11.4 - s * 0.72, 26.0 - s * 0.6, 0.19, 0.85, shadeColor(colIvory, 0.94 + s * 0.015), {
        groundY: 0.0,
        aoStrength: 0.24,
      });
    }

    // Decorative radial stone inlay medallion at center of the Zapopan Atrium (Z = +22 m)
    mbStone.addRing(0, 0.32, 22.0, 6.2, 7.6, 0.04, 36, colIvory, { groundY: 0.32 });
    mbStone.addBox(0, 0.34, 22.0, 6.2, 0.04, 26.0, colIvory, { groundY: 0.32 });

    // Low perimeter atrium balustrade wall with carved stone piers & sphere finials (West, East & South)
    for (const sx of [-44.2, 44.2]) {
      mbStone.addBox(sx, 0.86, 21.5, 0.72, 1.08, 28.0, colCantera, { groundY: 0.32 });
      for (let z = 10; z <= 34; z += 6.0) {
        mbStone.addBox(sx, 1.18, z, 1.12, 1.72, 1.12, colWarmStone, { groundY: 0.32 });
        mbStone.addSphere(sx, 2.26, z, 0.34, 0.38, 0.34, 6, 8, colIvory, { groundY: 1.0 });
      }
    }
    for (const sx of [-1, 1]) {
      mbStone.addBox(sx * 26.5, 0.86, 35.2, 34.0, 1.08, 0.72, colCantera, { groundY: 0.32 });
      for (let x = 12; x <= 42; x += 6.0) {
        mbStone.addBox(sx * x, 1.18, 35.2, 1.12, 1.72, 1.12, colWarmStone, { groundY: 0.32 });
        mbStone.addSphere(sx * x, 2.26, 35.2, 0.34, 0.38, 0.34, 6, 8, colIvory, { groundY: 1.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Atrium_Plinth_And_Steps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Baroque_Tiered_Main_Portal (3-tier Zapopan Baroque facade retablo!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Baroque_Tiered_Main_Portal");
    const mbStone = grp.addPrimitive(matCantera, "baroque_portal_retablo");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "portal_moldings_volutes");
    const mbBronze = grp.addPrimitive(matBronze, "portal_bronze_doors_statues");
    const mbGlow = grp.addPrimitive(matGlow, "choral_stained_glass");

    const fz = 7.2;
    const baseY = 1.28;

    // Main church facade wall backing between the twin towers (X = -7.6..+7.6, Y = 1.28..21.5 m)
    mbStone.addBox(0, baseY + 10.2, fz - 1.2, 15.8, 20.4, 2.4, colCantera, { groundY: baseY, aoStrength: 0.30 });

    // Tier 1 (Y = 1.28 -> 9.2 m): Grand recessed semicircular arched doorway flanked by 2 pairs of fluted columns
    for (const sx of [-1, 1]) {
      addBaroqueCol(mbStone, sx * 3.4, baseY, fz + 0.45, 0.38, 7.6, colIvory);
      addBaroqueCol(mbStone, sx * 5.2, baseY, fz + 0.30, 0.38, 7.6, colIvory);
      // Carved saint niche between column pairs
      mbCarved.addBox(sx * 4.3, baseY + 3.8, fz + 0.08, 1.05, 2.6, 0.42, colOchreDark, { groundY: baseY });
      mbBronze.addCylinder(sx * 4.3, baseY + 2.6, fz + 0.16, 0.24, 0.22, 1.85, 8, colTalaveraGold, { groundY: baseY + 2.0 });
    }
    // Semicircular carved portal arch & recessed heavy timber/bronze double basilica doors
    const archPts = [];
    for (let i = 0; i <= 12; i++) {
      const a = (Math.PI * i) / 12;
      archPts.push([-2.35 * Math.cos(a), baseY + 4.4 + 2.35 * Math.sin(a), fz + 0.38]);
    }
    mbCarved.addTube(archPts, 0.34, 8, colIvory, { groundY: baseY + 4.0 });
    mbBronze.addBox(0, baseY + 3.2, fz - 0.05, 4.2, 6.4, 0.28, colDarkWood, { groundY: baseY, aoStrength: 0.36 });
    // Tier 1 projecting molded baroque cornice
    mbCarved.addBox(0, baseY + 7.95, fz + 0.45, 13.8, 0.72, 1.65, colIvory, { groundY: baseY + 7.0 });

    // Tier 2 (Y = 9.6 -> 16.8 m): Choral window flanked by paired baroque columns & niches
    for (const sx of [-1, 1]) {
      addBaroqueCol(mbStone, sx * 2.8, baseY + 8.3, fz + 0.40, 0.34, 6.8, colIvory);
      addBaroqueCol(mbStone, sx * 4.6, baseY + 8.3, fz + 0.28, 0.34, 6.8, colIvory);
    }
    // Ornate carved choral window surround & warm glowing amber stained-glass core
    mbCarved.addRing(0, baseY + 11.7, fz + 0.25, 1.35, 1.88, 0.42, 16, colIvory, { groundY: baseY + 10.0 });
    mbGlow.addBox(0, baseY + 11.7, fz + 0.05, 2.8, 3.6, 0.22, colAmber, { groundY: baseY + 10.0, aoStrength: 0.04 });
    mbCarved.addBox(0, baseY + 15.4, fz + 0.42, 12.6, 0.68, 1.55, colIvory, { groundY: baseY + 14.0 });

    // Tier 3 Baroque Gable Crest (Y = 17.0 -> 24.8 m): Sculpted Mixtilinear Zapopan Pediment & volutes
    mbStone.addBox(0, baseY + 18.0, fz - 0.2, 9.2, 4.6, 1.6, colCantera, { groundY: baseY + 16.0 });
    mbCarved.addBox(0, baseY + 20.6, fz - 0.1, 5.4, 2.4, 1.5, colIvory, { groundY: baseY + 18.0 });
    // Sweeping baroque S-scroll volutes descending along gable shoulders
    for (const sx of [-1, 1]) {
      mbCarved.addTube(
        [[sx * 2.4, baseY + 21.6, fz + 0.2], [sx * 4.6, baseY + 18.6, fz + 0.2], [sx * 6.8, baseY + 15.8, fz + 0.2]],
        0.48,
        8,
        colIvory,
        { groundY: baseY + 15.0 }
      );
    }
    // Central Franciscan coat-of-arms relief & baroque pediment cross
    mbBronze.addSphere(0, baseY + 18.2, fz + 0.68, 0.95, 1.15, 0.26, 8, 12, colTalaveraGold, { groundY: baseY + 16.0 });
    mbBronze.addCylinder(0, baseY + 21.8, fz, 0.10, 0.08, 2.2, 8, colTalaveraGold, { groundY: baseY + 20.0 });
    mbBronze.addBox(0, baseY + 23.2, fz, 1.35, 0.18, 0.18, colTalaveraGold, { groundY: baseY + 20.0 });

    childNodes.push(scene.addNode({ name: "Baroque_Tiered_Main_Portal", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Twin_Belfry_Towers (Iconic slender 47.5 m twin Zapopan Baroque towers!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Belfry_Towers");
    const mbStone = grp.addPrimitive(matCantera, "belfry_tower_masonry");
    const mbTile = grp.addPrimitive(matTalavera, "belfry_tiled_cupolas");
    const mbBronze = grp.addPrimitive(matBronze, "belfry_hanging_bells_crosses");

    const baseY = 1.28;
    const fz = 6.2;

    for (const sx of [-1, 1]) {
      const tx = sx * 11.4;

      // Solid rusticated lower tower cube base (Y = 1.28 -> 20.4 m)
      mbStone.addBox(tx, baseY + 9.56, fz, 7.6, 19.12, 7.6, colCantera, { groundY: baseY, aoStrength: 0.30 });
      // Molded horizontal stringcourses & corner pilasters
      for (const sy of [9.2, 16.6, 20.4]) {
        mbStone.addBox(tx, sy, fz, 8.3, 0.68, 8.3, colIvory, { groundY: baseY });
      }

      // First Open Belfry Tier (Y = 20.7 -> 30.2 m): 4 Corner Piers + Arches + Hanging Bronze Bells!
      const b1Y = 20.7;
      for (const px of [-2.4, 2.4]) {
        for (const pz of [-2.4, 2.4]) {
          mbStone.addBox(tx + px, b1Y + 4.4, fz + pz, 2.1, 8.8, 2.1, colCantera, { groundY: b1Y });
          addBaroqueCol(mbStone, tx + px * 1.32, b1Y, fz + pz * 1.32, 0.30, 8.4, colIvory);
        }
      }
      // Upper entablature & corner finials of belfry tier 1
      mbStone.addBox(tx, b1Y + 9.1, fz, 7.8, 1.05, 7.8, colIvory, { groundY: b1Y + 8.0 });
      for (const px of [-3.3, 3.3]) {
        for (const pz of [-3.3, 3.3]) {
          mbStone.addLathe(tx + px, b1Y + 9.62, fz + pz, [[0.42, 0.0], [0.26, 0.55], [0.46, 1.15], [0.06, 1.85]], 8, colIvory, {
            groundY: b1Y + 9.0,
          });
        }
      }
      // Large cast-bronze Zapopan bell suspended inside tier 1 belfry!
      mbBronze.addLathe(
        tx, b1Y + 3.4, fz,
        [[1.05, 0.0], [0.92, 0.35], [0.68, 1.05], [0.58, 1.75], [0.24, 2.10], [0.0, 2.15]],
        16,
        colOchreDark,
        { groundY: b1Y + 3.0 }
      );

      // Second Octagonal Upper Belfry Tier (Y = 30.2 -> 37.2 m)
      const b2Y = 30.2;
      mbStone.addCylinder(tx, b2Y, fz, 2.75, 2.65, 6.4, 8, colCantera, { phase: Math.PI / 8, groundY: b2Y });
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8 + Math.PI / 8;
        mbStone.addCylinder(tx + 2.85 * Math.cos(a), b2Y, fz + 2.85 * Math.sin(a), 0.24, 0.20, 6.4, 8, colIvory, { groundY: b2Y });
      }
      mbStone.addCylinder(tx, b2Y + 6.4, fz, 3.15, 3.15, 0.65, 8, colIvory, { phase: Math.PI / 8, groundY: b2Y + 6.0 });

      // Glazed Yellow-and-Jade Talavera Tiled Bell-Tower Cupola & Lantern (Y = 37.2 -> 47.4 m!)
      const cupY = 37.2;
      mbTile.addLathe(
        tx, cupY, fz,
        [
          [2.75, 0.0], [2.62, 1.4], [2.15, 2.9], [1.35, 4.3], [0.78, 5.1],
          [0.85, 6.4], [0.45, 7.2], [0.12, 7.8], [0.0, 8.0],
        ],
        16,
        colTalaveraGold,
        { groundY: cupY }
      );
      // 8 Stone meridian ribs over tower cupola
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8;
        mbStone.addTube(
          [
            [tx + 2.8 * Math.cos(a), cupY, fz + 2.8 * Math.sin(a)],
            [tx + 2.2 * Math.cos(a), cupY + 2.9, fz + 2.2 * Math.sin(a)],
            [tx + 0.85 * Math.cos(a), cupY + 5.1, fz + 0.85 * Math.sin(a)],
          ],
          0.11,
          5,
          colIvory,
          { groundY: cupY }
        );
      }
      // Wrought-iron/bronze summit tower cross reaching Y = 47.6 m
      mbBronze.addCylinder(tx, cupY + 7.9, fz, 0.08, 0.06, 2.5, 8, colTalaveraGold, { groundY: cupY + 7.0 });
      mbBronze.addBox(tx, cupY + 9.4, fz, 1.45, 0.16, 0.16, colTalaveraGold, { groundY: cupY + 7.0 });
    }

    childNodes.push(scene.addNode({ name: "Twin_Belfry_Towers", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Central_Talavera_Cupola (Ribbed glazed talavera crossing dome + lantern)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Talavera_Cupola");
    const mbStone = grp.addPrimitive(matCantera, "crossing_drum_and_ribs");
    const mbTile = grp.addPrimitive(matTalavera, "talavera_tiled_dome");
    const mbGlow = grp.addPrimitive(matGlow, "drum_and_lantern_glow");
    const mbBronze = grp.addPrimitive(matBronze, "cupola_summit_cross");

    const cz = -15.5;
    const baseY = 1.28;

    // Cruciform basilica nave & transept vaulted masonry volume (Y = 1.28 -> 19.6 m)
    mbStone.addBox(0, baseY + 8.8, -11.0, 17.5, 17.6, 36.0, colCantera, { groundY: baseY, aoStrength: 0.30 });
    mbStone.addBox(0, baseY + 8.8, cz, 32.0, 17.6, 15.5, colCantera, { groundY: baseY, aoStrength: 0.30 });
    // Nave side flying buttresses
    for (const bz of [-2.0, -7.5, -24.0]) {
      for (const sx of [-1, 1]) {
        mbStone.addBox(sx * 9.8, baseY + 7.5, bz, 2.2, 15.0, 1.6, colWarmStone, { groundY: baseY });
      }
    }

    // Octagonal windowed crossing drum (Y = 18.8 -> 26.2 m)
    const dY = 18.8;
    mbStone.addCylinder(0, dY, cz, 7.6, 7.5, 7.2, 8, colCantera, { phase: Math.PI / 8, groundY: dY });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      // Paired corner drum pilasters
      mbStone.addCylinder(7.75 * Math.cos(a), dY, cz + 7.75 * Math.sin(a), 0.42, 0.38, 7.2, 10, colIvory, { groundY: dY });
      // Illuminated arched drum window on each octagonal face
      const aFace = a + Math.PI / 8;
      mbGlow.addBox(7.25 * Math.cos(aFace), dY + 3.6, cz + 7.25 * Math.sin(aFace), 0.25, 3.8, 2.2, colAmber, {
        yaw: -aFace,
        groundY: dY,
        aoStrength: 0.06,
      });
    }
    mbStone.addCylinder(0, dY + 7.2, cz, 8.2, 8.2, 0.85, 8, colIvory, { phase: Math.PI / 8, groundY: dY + 7.0 });

    // Iconic Glazed Talavera Ribbed Dome Shell (alternating ochre-gold & jade ceramic bands, Y = 26.8 -> 35.6 m)
    const domeY = dY + 8.0;
    const domeProf = [];
    for (let i = 0; i <= 12; i++) {
      const th = (Math.PI * 0.46 * i) / 12;
      domeProf.push([Math.max(1.55, 7.2 * Math.cos(th)), 8.6 * Math.sin(th)]);
    }
    mbTile.addLathe(0, domeY, cz, domeProf, 24, colTalaveraGold, { groundY: domeY });
    // Decorative glazed jade tile equatorial chevron band around dome
    mbTile.addRing(0, domeY + 2.2, cz, 6.72, 7.08, 1.15, 24, colJadeTile, { groundY: domeY });
    // 16 Raised sculpted cantera meridian ribs curving cleanly over the dome
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const pts = domeProf.map(([r, y]) => [(r + 0.14) * Math.cos(a), domeY + y, cz + (r + 0.14) * Math.sin(a)]);
      mbStone.addTube(pts, 0.14, 5, colIvory, { groundY: domeY });
    }

    // 8-Columned Glazed Talavera Cupola Lantern & Bronze Cross (Y = 35.4 -> 42.6 m)
    const lanY = domeY + 8.5;
    mbStone.addCylinder(0, lanY, cz, 2.1, 2.1, 0.50, 16, colIvory, { groundY: lanY });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbStone.addCylinder(1.75 * Math.cos(a), lanY + 0.5, cz + 1.75 * Math.sin(a), 0.18, 0.15, 2.8, 8, colIvory, { groundY: lanY });
    }
    mbGlow.addCylinder(0, lanY + 0.55, cz, 1.25, 1.25, 2.6, 12, colAmber, { groundY: lanY, aoStrength: 0.04 });
    mbTile.addLathe(0, lanY + 3.3, cz, [[2.15, 0.0], [1.55, 0.9], [0.55, 1.65], [0.0, 2.0]], 16, colOrange, { groundY: lanY + 3.0 });
    mbBronze.addCylinder(0, lanY + 5.2, cz, 0.09, 0.07, 2.2, 8, colTalaveraGold, { groundY: lanY + 4.0 });
    mbBronze.addBox(0, lanY + 6.6, cz, 1.35, 0.16, 0.16, colTalaveraGold, { groundY: lanY + 4.0 });

    childNodes.push(scene.addNode({ name: "Central_Talavera_Cupola", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Convent_Cloister_Wings (Flanking Franciscan monastery cloisters!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Convent_Cloister_Wings");
    const mbStone = grp.addPrimitive(matCantera, "convent_cloister_walls_arches");
    const mbGlow = grp.addPrimitive(matGlow, "convent_window_glow");

    const baseY = 1.28;
    // Symmetrical West & East two-story Franciscan convent cloister wings (X = ±29.5 m, Z = -28..+5 m)
    for (const sx of [-1, 1]) {
      const wx = sx * 29.5;
      // Main convent quadrangle mass enclosing inner monastic courtyard
      mbStone.addBox(wx, baseY + 5.4, -12.0, 24.0, 10.8, 34.0, colCantera, { groundY: baseY, aoStrength: 0.30 });
      // Roofline molded cornice & terracotta parapet trim
      mbStone.addBox(wx, baseY + 11.1, -12.0, 25.0, 0.72, 35.0, colIvory, { groundY: baseY + 10.0 });

      // Ground-floor colonnaded portal arcade facing the South Atrium (Z = +5.4 m)
      for (let i = 0; i < 6; i++) {
        const cx = wx - 10.0 + i * 4.0;
        addBaroqueCol(mbStone, cx, baseY, 5.4, 0.28, 4.6, colIvory);
        if (i < 5) {
          const mx = cx + 2.0;
          const archPts = [];
          for (let s = 0; s <= 8; s++) {
            const a = (Math.PI * s) / 8;
            archPts.push([mx - 1.75 * Math.cos(a), baseY + 4.5 + 1.05 * Math.sin(a), 5.4]);
          }
          mbStone.addTube(archPts, 0.24, 6, colIvory, { groundY: baseY + 4.0 });
          // Upper-story framed monastery balcony window
          mbStone.addBox(mx, baseY + 8.0, 5.15, 1.95, 2.75, 0.36, colWarmStone, { groundY: baseY + 6.0 });
          mbGlow.addBox(mx, baseY + 8.0, 5.25, 1.35, 2.15, 0.14, shadeColor(colAmber, 0.65), { groundY: baseY + 6.0, aoStrength: 0.08 });
        }
      }
      // Carved stone rooftop urn finials lining convent parapet
      for (let u = -10; u <= 10; u += 5.0) {
        mbStone.addLathe(wx + u, baseY + 11.46, 5.2, [[0.32, 0.0], [0.20, 0.32], [0.36, 0.72], [0.04, 1.15]], 8, colIvory, {
          groundY: baseY + 11.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Convent_Cloister_Wings", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Atrium_Archway_And_Cross (Monumental Zapopan gateway arch & atrial cross)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Atrium_Archway_And_Cross");
    const mbStone = grp.addPrimitive(matCanteraCarved, "atrium_gateway_arch_and_cross");
    const mbIron = grp.addPrimitive(matIron, "atrium_gates_and_faroles");
    const mbGlow = grp.addPrimitive(matGlow, "atrium_warm_lanterns");

    const baseY = 0.32;
    const gz = 35.2;

    // Monumental Baroque Atrium Entrance Archway spanning the South forecourt entry (X = -8.5..+8.5 m)
    for (const sx of [-1, 1]) {
      mbStone.addBox(sx * 5.8, baseY + 4.2, gz, 3.2, 8.4, 2.8, colCantera, { groundY: baseY, aoStrength: 0.32 });
      addBaroqueCol(mbStone, sx * 4.4, baseY, gz + 1.45, 0.34, 7.8, colIvory);
      addBaroqueCol(mbStone, sx * 7.2, baseY, gz + 1.45, 0.34, 7.8, colIvory);
    }
    // Wide semicircular gateway arch vault + upper baroque finial gable
    const gwPts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (Math.PI * i) / 14;
      gwPts.push([-4.2 * Math.cos(a), baseY + 5.2 + 4.2 * Math.sin(a), gz]);
    }
    mbStone.addTube(gwPts, 0.78, 8, colIvory, { groundY: baseY + 5.0 });
    mbStone.addBox(0, baseY + 9.9, gz, 15.8, 1.15, 3.2, colIvory, { groundY: baseY + 9.0 });
    mbStone.addBox(0, baseY + 11.4, gz, 6.8, 2.2, 1.8, colCantera, { groundY: baseY + 10.0 });
    mbStone.addLathe(0, baseY + 12.5, gz, [[0.55, 0.0], [0.35, 0.55], [0.60, 1.15], [0.06, 1.85]], 10, colTalaveraGold, {
      groundY: baseY + 12.0,
    });

    // Open decorative wrought-iron atrium entrance gate leaves folded inward
    for (const sx of [-1, 1]) {
      for (let p = 0; p < 6; p++) {
        mbIron.addCylinder(sx * (3.9 - p * 0.28), baseY, gz - 0.6 - p * 0.25, 0.035, 0.035, 4.4, 6, colDarkWood, { groundY: baseY });
      }
    }

    // Monumental Carved Franciscan Atrial Cross on stepped octagonal plinth at Atrium center (Z = +22 m)
    mbStone.addLathe(0, baseY, 22.0, [[2.6, 0.0], [2.6, 0.45], [2.0, 0.48], [2.0, 0.95], [1.3, 1.0], [1.1, 2.45], [1.25, 2.65], [0.0, 2.65]], 8, colCantera, {
      phase: Math.PI / 8,
      groundY: baseY,
    });
    mbStone.addBox(0, baseY + 4.85, 22.0, 0.62, 4.5, 0.62, colIvory, { groundY: baseY + 2.6 });
    mbStone.addBox(0, baseY + 5.85, 22.0, 2.65, 0.56, 0.56, colIvory, { groundY: baseY + 2.6 });

    // 8 Colonial cast-iron evening lanterns lining the Zapopan Basilica atrium promenade
    for (const sx of [-1, 1]) {
      for (const lz of [14.0, 22.0, 30.0, 33.8]) {
        const lx = sx * (lz > 32 ? 9.5 : 14.5);
        mbIron.addLathe(lx, baseY, lz, [[0.24, 0.0], [0.24, 0.20], [0.14, 1.05], [0.07, 4.45], [0.18, 4.65]], 8, colDarkWood, {
          groundY: baseY,
        });
        mbGlow.addCylinder(lx, baseY + 4.65, lz, 0.16, 0.24, 0.52, 6, colAmber, { groundY: baseY + 4.0, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Atrium_Archway_And_Cross", mesh: grp.index }));
  }

  scene.addNode({
    name: "BasilicaZapopan_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L18",
      location: "Centro Histórico de Zapopan, Jalisco",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L18",
    title: "Basílica de Nuestra Señora de Zapopan & Plaza",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L18_basilica_de_zapopan_plaza.glb",
    builderScript: "build_L18.mjs",
    lat: 20.7214,
    lon: -103.3917,
    catedralOffsetM: [-4595.3, 0.0, -4946.7],
    yawDeg: 0.0,
    dimensionsM: { widthX: 92.0, heightY: 48.0, depthZ: 74.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "BasilicaZapopan_Root",
      "Atrium_Plinth_And_Steps",
      "Baroque_Tiered_Main_Portal",
      "Twin_Belfry_Towers",
      "Central_Talavera_Cupola",
      "Convent_Cloister_Wings",
      "Atrium_Archway_And_Cross",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L18_basilica_de_zapopan_plaza.glb:", JSON.stringify(stats));
}

buildBasilicaZapopan();
