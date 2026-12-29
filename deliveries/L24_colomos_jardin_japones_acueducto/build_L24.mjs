#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L24 — Bosque Los Colomos Jardín Japonés & Acueducto
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural & landscape fidelity (Bosque Los Colomos, Zapopan / Guadalajara):
 *   - Pond_Basin_And_Stone_Edges: Grounded 104 x 86 m forested garden park plinth (Y = 0.000 m)
 *     featuring a tranquil sinuous koi pond mirror lined with natural river boulders, lily pads,
 *     and flat volcanic stepping stones
 *   - Arched_Timber_Footbridge: Iconic vermilion red-lacquered Japanese taiko-bashi arched wooden
 *     footbridge spanning the central koi pond with curved deck planks, turned balusters & brass giboshi caps
 *   - Pagoda_Stone_Lanterns_And_Rocks: Carved 5-tier stone Japanese pagoda, 6 traditional Tōrō stone
 *     garden lanterns with warm amber glowing fireboxes, & sculpted Zen rock garden islands
 *   - Timber_Tea_Pavilion: Sweeping curved-eave Japanese timber tea pavilion (Azumaya) cantilevered
 *     over the pond edge with cedar posts, raised tatami-style wood deck, & shoji lattice screens
 *   - Historic_Stone_Aqueduct_Arch: 1898 Porfirian volcanic-cantera masonry aqueduct arcade running
 *     along the North hillside edge (7 monumental semicircular stone arches & water channel crest!)
 *   - Pine_And_Bamboo_Groves: 18 Sculpted Bosque Los Colomos Mexican pines & tall emerald bamboo culm groves
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L24_colomos_jardin_japones_acueducto.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildBosqueColomos() {
  const scene = new GltfSceneBuilder("L24_Colomos_Jardin_Japones_Acueducto");

  const matFoliage = scene.addMaterial("Bosque_Pinos_Bambu_Colomos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matWood = scene.addMaterial("Cedro_Pabellon_Colomos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matLacquerRed = scene.addMaterial("Laca_Roja_Puente_Japones", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.36,
  });
  const matStone = scene.addMaterial("Cantera_Acueducto_Colomos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matRock = scene.addMaterial("Roca_Volcanica_Estanque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.90,
  });
  const matWater = scene.addMaterial("Agua_Estanque_Koi_Colomos", {
    baseColorFactor: [0.46, 0.66, 0.56, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.10,
  });
  const matGlow = scene.addMaterial("Linternas_Piedra_Ambar", {
    baseColorFactor: [1, 0.90, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.62, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colPineGreen = hexToLinear("#3D6B48");
  const colCedar = hexToLinear("#8F6B48");
  const colVermilion = hexToLinear("#B54A2A");
  const colCantera = hexToLinear("#D4B896");
  const colRockDark = hexToLinear("#4A433C");
  const colGold = hexToLinear("#E8B73F");
  const colBamboo = hexToLinear("#568B4E");
  const colEarth = hexToLinear("#6B533E");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Pond_Basin_And_Stone_Edges (104 x 86 m forested ground + koi pond)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pond_Basin_And_Stone_Edges");
    const mbGround = grp.addPrimitive(matFoliage, "garden_forest_floor");
    const mbWater = grp.addPrimitive(matWater, "koi_pond_surface_and_koi");
    const mbRock = grp.addPrimitive(matRock, "pond_boulders_stepping_stones");

    // Forest meadow ground slab resting strictly at Y = 0.000 m
    mbGround.addBox(0, 0.18, 0, 104.0, 0.36, 86.0, colPineGreen, { groundY: 0.0, aoStrength: 0.26 });
    // Gently winding raked gravel Zen walkways encircling the pond
    mbRock.addRing(0, 0.36, 4.0, 22.5, 27.5, 0.05, 48, colCantera, { groundY: 0.36 });

    // Tranquil oval/kidney Japanese Koi Pond mirror surface (rx = 22 m, rz = 16 m at Z = +4 m)
    mbWater.addCylinder(0, 0.36, 4.0, 21.8, 21.8, 0.08, 40, colPineGreen, { capBottom: false, groundY: 0.36 });
    // 10 Sculpted floating green lotus lily pads & colorful koi silhouettes gliding on water
    for (let k = 0; k < 10; k++) {
      const a = (TAU * k) / 10 + 0.3;
      const r = 7.5 + (k % 3) * 3.8;
      mbGround.addCylinder(r * Math.cos(a), 0.44, 4.0 + r * 0.7 * Math.sin(a), 0.72, 0.72, 0.03, 10, colBamboo, { groundY: 0.4 });
      mbWater.addSphere((r - 1.4) * Math.cos(a + 0.2), 0.44, 4.0 + (r - 1.4) * 0.7 * Math.sin(a + 0.2), 0.42, 0.08, 0.16, 5, 6, k % 2 === 0 ? colVermilion : colGold, {
        groundY: 0.4,
      });
    }

    // 48 Natural volcanic river boulders lining the sinuous koi pond edge (cleanly above Y = 0.000 m)
    for (let k = 0; k < 48; k++) {
      const a = (TAU * k) / 48;
      const rx = 21.6 + Math.sin(k * 2.1) * 1.1;
      const rz = 15.8 + Math.cos(k * 1.7) * 0.9;
      const bx = rx * Math.cos(a);
      const bz = 4.0 + rz * Math.sin(a);
      const sz = 0.85 + (k % 4) * 0.34;
      const ry = sz * 0.50;
      mbRock.addSphere(bx, 0.36 + ry * 0.55, bz, sz * 1.22, ry, sz, 6, 8, k % 2 === 0 ? colRockDark : shadeColor(colRockDark, 1.22), {
        groundY: 0.36,
      });
    }

    // 9 Flat volcanic stepping stones curving across the West lobe of the pond
    for (let s = 0; s < 9; s++) {
      const t = s / 8;
      const sx = -18.5 + 10.5 * t;
      const sz = 11.5 - 8.5 * Math.sin(Math.PI * t);
      mbRock.addCylinder(sx, 0.36, sz, 0.78, 0.72, 0.22, 10, colCantera, { groundY: 0.36 });
    }

    childNodes.push(scene.addNode({ name: "Pond_Basin_And_Stone_Edges", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Arched_Timber_Footbridge (Iconic red-lacquered Japanese arched bridge!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Arched_Timber_Footbridge");
    const mbRed = grp.addPrimitive(matLacquerRed, "red_lacquer_bridge_rails");
    const mbWood = grp.addPrimitive(matWood, "bridge_curved_deck_planks");
    const mbGold = grp.addPrimitive(matGlow, "bridge_brass_giboshi_caps");

    const bz = 4.0;
    const span = 18.0; // X = -9.0 .. +9.0 m
    const archH = 3.25;
    const width = 3.2;
    const segs = 22;

    // Twin arched vermilion structural stringer beams + curved hardwood deck planks
    const beamLeft = [], beamRight = [], railLeft = [], railRight = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const x = -span * 0.5 + span * u;
      const y = 0.55 + archH * Math.sin(Math.PI * u);
      beamLeft.push([x, y - 0.14, bz - width * 0.48]);
      beamRight.push([x, y - 0.14, bz + width * 0.48]);
      railLeft.push([x, y + 1.02, bz - width * 0.48]);
      railRight.push([x, y + 1.02, bz + width * 0.48]);

      if (i < segs) {
        const uNext = (i + 1) / segs;
        const xN = -span * 0.5 + span * uNext;
        const yN = 0.55 + archH * Math.sin(Math.PI * uNext);
        mbWood.addFlatQuad([x, y, bz - width * 0.5], [xN, yN, bz - width * 0.5], [xN, yN, bz + width * 0.5], [x, y, bz + width * 0.5], colCedar, {
          groundY: 0.4,
        });
      }

      // Traditional vertical red-lacquered balustrade posts & golden bronze Giboshi finial orbs
      if (i % 3 === 0) {
        for (const side of [-1, 1]) {
          const pz = bz + side * width * 0.48;
          mbRed.addBox(x, y + 0.54, pz, 0.16, 1.18, 0.16, colVermilion, { groundY: 0.4 });
          mbGold.addLathe(x, y + 1.12, pz, [[0.10, 0.0], [0.13, 0.12], [0.06, 0.24], [0.01, 0.34]], 8, colGold, { groundY: y });
        }
      }
    }
    mbRed.addTube(beamLeft, 0.18, 6, colVermilion, { groundY: 0.4 });
    mbRed.addTube(beamRight, 0.18, 6, colVermilion, { groundY: 0.4 });
    mbRed.addTube(railLeft, 0.085, 6, colVermilion, { groundY: 1.0 });
    mbRed.addTube(railRight, 0.085, 6, colVermilion, { groundY: 1.0 });

    // Timber bridge pile pilings descending cleanly into pond bed
    for (const px of [-6.0, 0.0, 6.0]) {
      const py = 0.55 + archH * Math.sin(Math.PI * ((px + span * 0.5) / span));
      for (const side of [-1.25, 1.25]) {
        mbWood.addCylinder(px, 0.36, bz + side, 0.18, 0.16, py - 0.38, 8, colRockDark, { groundY: 0.36 });
      }
    }

    childNodes.push(scene.addNode({ name: "Arched_Timber_Footbridge", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Pagoda_Stone_Lanterns_And_Rocks (5-tier stone pagoda + 6 Tōrō lanterns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pagoda_Stone_Lanterns_And_Rocks");
    const mbStone = grp.addPrimitive(matStone, "stone_pagoda_and_toro_lanterns");
    const mbGlow = grp.addPrimitive(matGlow, "toro_warm_fireboxes");

    // Traditional 5-tier carved granite Japanese garden pagoda perched on Zen stone island (X = +14, Z = -6)
    const pgX = 14.5, pgZ = -6.0, baseY = 0.36;
    mbStone.addCylinder(pgX, baseY, pgZ, 3.2, 2.8, 0.85, 16, colRockDark, { groundY: baseY });
    for (let tier = 0; tier < 5; tier++) {
      const ty = baseY + 0.85 + tier * 1.15;
      const w = 2.4 - tier * 0.34;
      mbStone.addBox(pgX, ty + 0.38, pgZ, w * 0.58, 0.76, w * 0.58, colCantera, { groundY: baseY });
      // Flared upturned Japanese pagoda eaves per tier
      mbStone.addLathe(pgX, ty + 0.72, pgZ, [[w * 0.92, 0.0], [w * 0.65, 0.24], [w * 0.36, 0.44]], 4, colRockDark, {
        phase: Math.PI / 4,
        groundY: baseY,
      });
    }
    mbStone.addCylinder(pgX, baseY + 6.6, pgZ, 0.12, 0.04, 1.45, 8, colGold, { groundY: baseY + 6.0 });

    // 6 Traditional carved Tōrō Japanese stone lanterns with warm glowing amber fireboxes
    const toroCoords = [[-13.5, 12.5], [13.5, 14.5], [-21.0, -4.0], [21.0, 2.0], [-6.0, 21.0], [6.0, 21.0]];
    for (const [lx, lz] of toroCoords) {
      mbStone.addLathe(lx, baseY, lz, [[0.58, 0.0], [0.46, 0.32], [0.22, 0.52], [0.20, 1.38], [0.52, 1.56], [0.56, 1.70]], 8, colCantera, {
        groundY: baseY,
      });
      mbGlow.addCylinder(lx, baseY + 1.70, lz, 0.26, 0.28, 0.44, 6, colGold, { groundY: baseY + 1.5, aoStrength: 0.04 });
      mbStone.addLathe(lx, baseY + 2.14, lz, [[0.82, 0.0], [0.48, 0.32], [0.16, 0.55], [0.22, 0.66], [0.02, 0.85]], 6, colRockDark, {
        groundY: baseY + 2.0,
      });
    }

    childNodes.push(scene.addNode({ name: "Pagoda_Stone_Lanterns_And_Rocks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Timber_Tea_Pavilion (Japanese Azumaya cedar tea house overhanging pond)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Timber_Tea_Pavilion");
    const mbWood = grp.addPrimitive(matWood, "tea_pavilion_timber_deck");
    const mbRoof = grp.addPrimitive(matRock, "tea_pavilion_curved_roof");
    const mbRed = grp.addPrimitive(matLacquerRed, "tea_pavilion_rails_trim");
    const mbGlow = grp.addPrimitive(matGlow, "tea_pavilion_shoji_glow");

    const px = -24.0, pz = 14.0, baseY = 0.36;
    // Raised cedar stilt deck projecting gracefully over water edge (10 x 9 m)
    for (const sx of [-4.2, 0.0, 4.2]) {
      for (const sz of [-3.6, 0.0, 3.6]) {
        mbWood.addCylinder(px + sx, baseY, pz + sz, 0.22, 0.22, 1.15, 8, colRockDark, { groundY: baseY });
      }
    }
    mbWood.addBox(px, baseY + 1.18, pz, 10.2, 0.32, 9.0, colCedar, { groundY: baseY });
    // 8 Cedar timber pavilion columns + perimeter low red-lacquer tea-house railings
    for (const sx of [-4.2, -1.4, 1.4, 4.2]) {
      for (const sz of [-3.6, 3.6]) {
        mbWood.addCylinder(px + sx, baseY + 1.34, pz + sz, 0.16, 0.15, 3.65, 8, colCedar, { groundY: baseY + 1.3 });
      }
    }
    mbRed.addBox(px, baseY + 2.15, pz + 3.6, 8.6, 0.14, 0.14, colVermilion, { groundY: baseY + 1.3 });
    mbRed.addBox(px - 4.2, baseY + 2.15, pz, 0.14, 0.14, 7.2, colVermilion, { groundY: baseY + 1.3 });
    // Translucent warm glowing shoji paper inner back screen + wooden lattice mullions
    mbGlow.addBox(px, baseY + 3.05, pz - 3.35, 7.6, 3.2, 0.14, colGold, { groundY: baseY + 1.3, aoStrength: 0.08 });
    for (let m = -3; m <= 3; m++) {
      mbWood.addBox(px + m * 1.15, baseY + 3.05, pz - 3.26, 0.08, 3.2, 0.08, colCedar, { groundY: baseY + 1.3 });
    }
    // Sweeping two-tier curved dark-slate Japanese hipped roof with dramatic overhanging eaves
    mbRoof.addLathe(px, baseY + 4.95, pz, [[8.6, 0.0], [6.4, 1.05], [4.2, 2.25], [1.4, 3.25], [0.0, 3.65]], 4, colRockDark, {
      phase: Math.PI / 4,
      groundY: baseY + 4.8,
    });
    mbRed.addBox(px, baseY + 8.65, pz, 3.4, 0.28, 0.34, colGold, { groundY: baseY + 8.0 });

    childNodes.push(scene.addNode({ name: "Timber_Tea_Pavilion", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Historic_Stone_Aqueduct_Arch (1898 Porfirian 7-arch volcanic stone aqueduct!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Historic_Stone_Aqueduct_Arch");
    const mbStone = grp.addPrimitive(matStone, "porfirian_stone_aqueduct");

    // Monumental historic stone aqueduct running East-West along the North park boundary (Z = -28 m)
    const az = -28.0;
    const baseY = 0.36;
    const numArches = 7;
    const baySpan = 11.4; // Total span = ~82 m
    const xStart = -(numArches * baySpan) * 0.5;
    const pierH = 7.2;

    for (let i = 0; i <= numArches; i++) {
      const px = xStart + i * baySpan;
      // Stepped rusticated volcanic-stone aqueduct pier with buttress shoulders
      mbStone.addBox(px, baseY + 0.65, az, 3.2, 1.30, 3.6, colRockDark, { groundY: baseY, aoStrength: 0.34 });
      mbStone.addBox(px, baseY + 4.2, az, 2.4, pierH, 2.9, colCantera, { groundY: baseY, aoStrength: 0.30 });
      mbStone.addBox(px, baseY + pierH + 0.85, az, 2.85, 0.55, 3.35, shadeColor(colCantera, 1.06), { groundY: baseY + 7.0 });

      if (i < numArches) {
        const ax = px + baySpan * 0.5;
        const archR = 4.35;
        const springY = baseY + pierH + 0.9;
        // True semicircular stone voussoir arch ring
        const segs = 12;
        for (let s = 0; s < segs; s++) {
          const a0 = (Math.PI * s) / segs, a1 = (Math.PI * (s + 1)) / segs;
          const x0 = ax - archR * Math.cos(a0), y0 = springY + archR * Math.sin(a0);
          const x1 = ax - archR * Math.cos(a1), y1 = springY + archR * Math.sin(a1);
          const segLen = Math.hypot(x1 - x0, y1 - y0);
          mbStone.addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.35, az, segLen * 1.15, 0.85, 2.65, colCantera, { groundY: baseY + 6.0 });
          // Spandrel wall fill up to aqueduct water channel deck (Y = 13.8 m)
          const topFill = Math.max(0.4, 13.6 - Math.max(y0, y1));
          mbStone.addBox((x0 + x1) * 0.5, Math.max(y0, y1) + topFill * 0.5, az, Math.abs(x1 - x0) + 0.15, topFill, 2.45, shadeColor(colCantera, 0.94), {
            groundY: baseY + 6.0,
          });
        }
      }
    }
    // Continuous stone cornice & open water-conduit parapet walls crowning the Porfirian aqueduct (Y = 13.8..15.2 m)
    mbStone.addBox(0, 14.0, az, numArches * baySpan + 4.4, 0.75, 3.4, colCantera, { groundY: 12.0 });
    for (const sz of [-1.25, 1.25]) {
      mbStone.addBox(0, 14.85, az + sz, numArches * baySpan + 4.0, 0.95, 0.55, colRockDark, { groundY: 13.0 });
    }

    childNodes.push(scene.addNode({ name: "Historic_Stone_Aqueduct_Arch", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Pine_And_Bamboo_Groves (18 Bosque Los Colomos pines + emerald bamboo stalks)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pine_And_Bamboo_Groves");
    const mbTrunk = grp.addPrimitive(matWood, "colomos_pine_trunks");
    const mbLeaf = grp.addPrimitive(matFoliage, "colomos_pines_and_bamboo");

    const baseY = 0.36;
    // 18 Towering Bosque Los Colomos Mexican pine trees framing the perimeter hillside (13..17.5 m tall!)
    const pineCoords = [
      [-42, -16], [-44, 0], [-42, 16], [-38, 30], [-20, 34], [0, 35], [20, 34], [38, 30],
      [44, 14], [44, -4], [42, -18], [-36, -36], [-18, -37], [0, -37], [18, -37], [36, -36], [-32, -12], [32, 8],
    ];
    for (let i = 0; i < pineCoords.length; i++) {
      const [tx, tz] = pineCoords[i];
      const sc = 0.95 + (i % 3) * 0.16;
      const h = 11.2 * sc;
      mbTrunk.addCylinder(tx, baseY, tz, 0.42 * sc, 0.16 * sc, h, 8, colEarth, { groundY: baseY });
      // 3 Tiered conical/layered pine needle bough tiers reaching up to ~17.5 m
      for (let t = 0; t < 3; t++) {
        const ty = baseY + h * (0.48 + t * 0.24);
        const rad = (3.4 - t * 0.85) * sc;
        mbLeaf.addLathe(tx, ty, tz, [[rad, 0.0], [rad * 0.65, 1.35 * sc], [0.0, 2.95 * sc]], 9, t === 2 ? colBamboo : colPineGreen, {
          groundY: baseY + 3.0,
        });
      }
    }

    // 4 Dense clusters of towering emerald bamboo culms framing the Japanese garden edges
    for (const [gx, gz] of [[-28, 2], [28, -10], [26, 20], [-14, -18]]) {
      for (let k = 0; k < 9; k++) {
        const a = (TAU * k) / 9;
        const r = 0.6 + (k % 3) * 0.65;
        const bx = gx + r * Math.cos(a), bz = gz + r * Math.sin(a);
        const bh = 6.5 + (k % 4) * 1.4;
        mbLeaf.addCylinder(bx, baseY, bz, 0.085, 0.055, bh, 6, colBamboo, { rings: 3, groundY: baseY });
        mbLeaf.addSphere(bx, baseY + bh, bz, 0.72, 0.48, 0.72, 5, 6, colPineGreen, { groundY: baseY + 4.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Pine_And_Bamboo_Groves", mesh: grp.index }));
  }

  scene.addNode({
    name: "Colomos_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L24",
      location: "Bosque Los Colomos, Guadalajara / Zapopan",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L24",
    title: "Bosque Los Colomos Jardín Japonés & Acueducto",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L24_colomos_jardin_japones_acueducto.glb",
    builderScript: "build_L24.mjs",
    lat: 20.7061,
    lon: -103.3958,
    catedralOffsetM: [-5021.5, 0.0, -3252.8],
    yawDeg: 0.0,
    dimensionsM: { widthX: 105.0, heightY: 18.0, depthZ: 88.0 },
    uiAccentHex: "#2D6A4F",
    parts: [
      "Colomos_Root",
      "Pond_Basin_And_Stone_Edges",
      "Arched_Timber_Footbridge",
      "Pagoda_Stone_Lanterns_And_Rocks",
      "Timber_Tea_Pavilion",
      "Historic_Stone_Aqueduct_Arch",
      "Pine_And_Bamboo_Groves",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L24_colomos_jardin_japones_acueducto.glb:", JSON.stringify(stats));
}

buildBosqueColomos();
