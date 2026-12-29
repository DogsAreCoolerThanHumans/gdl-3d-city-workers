#!/usr/bin/env node
/**
 * Shard Builder: L05 — Glorieta La Minerva (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Joaquín Arias / Pedro Medina Guzmán 1956 Monument):
 *   - Grounded circular granite & garden roundabout apron (r = 36.8 m, Y = 0.000 m)
 *   - Wide circular stepped fountain basin (r = 30.8 m) with profiled molded cantera rim
 *   - Patinated jade-turquoise water mirror with concentric ripples, 24 bronze radial
 *     jet plinths, and 24 arched parabolic water-jet streams curving inward
 *   - Iconic curved inscribed cantera screen wall (112° arc behind central pedestal)
 *     with bronze dedication frieze bar & flanking carved stone pylons
 *   - Multi-tier stepped monumental central cantera pedestal (Y = 0.0 -> 9.8 m)
 *   - Sculpted 8-meter bronze Goddess Minerva (Y = 9.8 -> 18.0 m) with pleated classical
 *     robe, breastplate, draped cloak, crested Corinthian helmet, 9 m spear & oval shield
 *   - Perimeter landscaped garden ring, curbs, agave/shrub clusters & 16 warm uplights
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L05_glorieta_la_minerva.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

const TAU = Math.PI * 2;

function buildMinerva() {
  const scene = new GltfSceneBuilder("L05_Glorieta_La_Minerva");

  const matCantera = scene.addMaterial("Cantera_Minerva", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matWater = scene.addMaterial("Espejo_Agua_Jade_Minerva", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.16,
  });
  const matWaterJet = scene.addMaterial("Chorros_Agua_Espuma", {
    baseColorFactor: [0.92, 0.96, 0.93, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.24,
  });
  const matBronze = scene.addMaterial("Bronce_Patina_Minerva", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.32,
  });
  const matGoldBronze = scene.addMaterial("Bronce_Inscripcion_Dorado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matGarden = scene.addMaterial("Jardin_Glorieta_Verde", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.90,
  });
  const matUplight = scene.addMaterial("Luminaria_Ambar_Minerva", {
    baseColorFactor: [1, 0.88, 0.58, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.56, 0.14],
  });

  const colCantera = hexToLinear("#D4B898");
  const colCanteraWarm = hexToLinear("#A37E5B");
  const colCanteraLight = hexToLinear("#E5D2BA");
  const colWaterDeep = hexToLinear("#4B6358");
  const colWaterFoam = hexToLinear("#738B7D");
  const colLawn = hexToLinear("#2E5B47");
  const colShrub = hexToLinear("#3E6E52");
  const colBronzePatina = hexToLinear("#4D5B51");
  const colBronzeWarm = hexToLinear("#7C623B");
  const colGold = hexToLinear("#D9A441");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Circular_Fountain_Basin_And_Curb (Grounded at Y = 0.000 m, r = 30.8 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Circular_Fountain_Basin_And_Curb");
    const mb = grp.addPrimitive(matCantera, "fountain_basin_cantera");

    // Molded circular basin exterior wall + floor + inner stepped ledge
    mb.addLathe(0, 0.0, 0, [
      [0.0, 0.0],
      [31.4, 0.0],
      [31.4, 0.36],
      [30.9, 0.42],
      [30.9, 1.18],
      [31.25, 1.24],
      [31.25, 1.44],
      [29.95, 1.44],
      [29.95, 1.24],
      [30.15, 1.16],
      [30.15, 0.42],
      [28.5, 0.42],
      [28.5, 0.24],
      [0.0, 0.24],
    ], 72, colCantera, { groundY: 0.0, aoStrength: 0.30 });

    // 36 Carved radial stone coping pilasters around fountain rim exterior
    for (let k = 0; k < 36; k++) {
      const a = (TAU * k) / 36;
      mb.addBox(31.22 * Math.cos(a), 0.78, 31.22 * Math.sin(a), 0.48, 1.26, 0.78, colCanteraWarm, {
        yaw: -a,
        groundY: 0.0,
        aoStrength: 0.32,
      });
    }

    // Inner circular stone plinth ring supporting the curved screen wall & nozzles
    mb.addRing(0, 0.24, 0, 13.8, 15.6, 0.85, 64, colCanteraWarm, { groundY: 0.24, aoStrength: 0.28 });

    childNodes.push(scene.addNode({ name: "Circular_Fountain_Basin_And_Curb", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Water_Mirror_And_Jet_Nozzles (Jade-patina water mirror + 24 jet arcs!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Water_Mirror_And_Jet_Nozzles");
    const mbWater = grp.addPrimitive(matWater, "water_mirror_surface");
    const mbJets = grp.addPrimitive(matWaterJet, "water_jet_streams");
    const mbBronze = grp.addPrimitive(matBronze, "bronze_jet_nozzles");

    // Wide tranquil jade-turquoise water mirror disc at Y = 0.94 m
    mbWater.addLathe(0, 0.0, 0, [
      [0.0, 0.94],
      [10.0, 0.95],
      [20.0, 0.94],
      [30.1, 0.94],
      [30.1, 0.88],
      [0.0, 0.88],
    ], 64, colWaterDeep, { groundY: 0.85, aoStrength: 0.14 });

    // Concentric sculpted ripple rings around central monument & jet landing ring
    for (const rRip of [6.4, 9.8, 18.2, 24.4]) {
      mbWater.addRing(0, 0.95, 0, rRip - 0.18, rRip + 0.18, 0.035, 56, colWaterFoam, { groundY: 0.90, aoStrength: 0.08 });
    }

    // 24 Radial bronze jet nozzle plinths + parabolic water-jet arcs curving inward!
    const numJets = 24;
    for (let k = 0; k < numJets; k++) {
      const a = (TAU * k) / numJets;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rNoz = 26.8;

      // Submerged stone & bronze nozzle housing
      mbBronze.addCylinder(rNoz * ca, 0.24, rNoz * sa, 0.42, 0.28, 0.92, 10, colBronzeWarm, { groundY: 0.24, aoStrength: 0.26 });

      // Parabolic arched water jet stream arcing from r=26.8 inward to r=17.4
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const r = rNoz - 9.4 * t;
        const y = 1.12 + 4.4 * Math.sin(Math.PI * t) - 0.16 * t;
        pts.push([r * ca, y, r * sa]);
      }
      mbJets.addTube(pts, 0.11, 5, colWaterFoam, { groundY: 0.94, aoStrength: 0.10 });

      // Splash foam collar where each jet hits the water mirror
      mbJets.addRing(17.4 * ca, 0.95, 17.4 * sa, 0.18, 0.65, 0.08, 10, colWaterFoam, { groundY: 0.94, aoStrength: 0.06 });
    }

    // Inner ring of 12 vertical plume jets flanking the central pedestal (r = 8.4 m)
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12 + Math.PI / 12;
      const ca = Math.cos(a), sa = Math.sin(a);
      mbBronze.addCylinder(8.4 * ca, 0.24, 8.4 * sa, 0.30, 0.18, 0.88, 8, colBronzeWarm, { groundY: 0.24, aoStrength: 0.24 });
      mbJets.addLathe(8.4 * ca, 1.12, 8.4 * sa, [
        [0.09, 0.0],
        [0.16, 1.8],
        [0.34, 3.6],
        [0.24, 4.3],
        [0.05, 4.7],
      ], 8, colWaterFoam, { groundY: 1.0, aoStrength: 0.08 });
    }

    childNodes.push(scene.addNode({ name: "Water_Mirror_And_Jet_Nozzles", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Curved_Inscribed_Cantera_Wall (Signature semicircular screen wall behind Minerva)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Curved_Inscribed_Cantera_Wall");
    const mbStone = grp.addPrimitive(matCantera, "curved_screen_wall_stone");
    const mbGold = grp.addPrimitive(matGoldBronze, "curved_wall_inscription_bronze");

    // Sweeping semicircular stone screen wall behind Minerva (-Z arc, r = 14.7 m, span ±56 deg)
    const rWall = 14.7;
    const wallSegs = 28;
    const aStart = -Math.PI * 0.5 - 0.98;
    const aEnd = -Math.PI * 0.5 + 0.98;

    for (let i = 0; i < wallSegs; i++) {
      const a0 = aStart + ((aEnd - aStart) * i) / wallSegs;
      const a1 = aStart + ((aEnd - aStart) * (i + 1)) / wallSegs;
      const aMid = 0.5 * (a0 + a1);
      const chord = rWall * (a1 - a0) + 0.14;
      const wx = rWall * Math.cos(aMid);
      const wz = rWall * Math.sin(aMid);

      // Lower rusticated stone wall plinth + main inscribed ashlar face + upper coping cornice
      mbStone.addBox(wx, 1.52, wz, 1.45, 1.15, chord, colCanteraWarm, { yaw: -aMid, groundY: 0.94, aoStrength: 0.30 });
      mbStone.addBox(wx, 3.45, wz, 1.12, 2.75, chord, colCantera, { yaw: -aMid, groundY: 0.94, aoStrength: 0.24 });
      mbStone.addBox(wx, 5.05, wz, 1.48, 0.48, chord + 0.06, colCanteraLight, { yaw: -aMid, groundY: 4.5, aoStrength: 0.18 });

      // Raised golden-bronze inscription band on the concave front face (+Z side, facing center)
      if (i >= 2 && i <= wallSegs - 3) {
        const ix = (rWall - 0.60) * Math.cos(aMid);
        const iz = (rWall - 0.60) * Math.sin(aMid);
        mbGold.addBox(ix, 3.65, iz, 0.08, 0.58, chord * 0.94, colGold, { yaw: -aMid, groundY: 2.0, aoStrength: 0.14 });
        mbGold.addBox(ix, 2.85, iz, 0.06, 0.22, chord * 0.94, shadeColor(colGold, 0.88), { yaw: -aMid, groundY: 2.0, aoStrength: 0.16 });
      }
    }

    // Flanking monumental rusticated end pylons with Jalisco bronze medallions
    for (const aEndPylon of [aStart, aEnd]) {
      const px = rWall * Math.cos(aEndPylon);
      const pz = rWall * Math.sin(aEndPylon);
      mbStone.addBox(px, 3.35, pz, 2.15, 4.95, 2.15, colCanteraWarm, { yaw: -aEndPylon, groundY: 0.94, aoStrength: 0.28 });
      mbStone.addBox(px, 6.02, pz, 2.45, 0.42, 2.45, colCanteraLight, { yaw: -aEndPylon, groundY: 5.0, aoStrength: 0.18 });
      mbGold.addLathe(px, 6.23, pz, [
        [0.62, 0.0],
        [0.45, 0.35],
        [0.68, 0.78],
        [0.24, 1.25],
        [0.06, 1.55],
      ], 12, colGold, { groundY: 6.2, aoStrength: 0.16 });
    }

    // Central taller keystone pilaster & Guadalajara coat-of-arms relief behind Minerva
    mbStone.addBox(0.0, 3.85, -rWall, 3.8, 5.9, 1.75, colCanteraLight, { groundY: 0.94, aoStrength: 0.24 });
    mbGold.addSphere(0.0, 5.45, -rWall + 0.95, 0.88, 1.08, 0.24, 8, 12, colGold, { groundY: 4.0, aoStrength: 0.14 });

    childNodes.push(scene.addNode({ name: "Curved_Inscribed_Cantera_Wall", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Central_Stepped_Pedestal (Monumental multi-tier stone pedestal to Y=9.8 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Stepped_Pedestal");
    const mbStone = grp.addPrimitive(matCantera, "central_pedestal_stone");
    const mbGold = grp.addPrimitive(matGoldBronze, "central_pedestal_plaques");

    // Submerged broad octagonal foundation rising cleanly from Y = 0.24 -> 2.4 m
    mbStone.addLathe(0, 0.0, 0, [
      [5.4, 0.24],
      [5.4, 1.15],
      [4.7, 1.25],
      [4.7, 1.95],
      [4.1, 2.05],
      [4.1, 2.65],
      [0.0, 2.65],
    ], 8, colCanteraWarm, { phase: Math.PI / 8, groundY: 0.24, aoStrength: 0.30 });

    // Lower rusticated rectangular plinth tier (Y = 2.65 -> 4.85 m)
    mbStone.addBox(0.0, 3.75, 0.0, 5.4, 2.20, 5.4, colCantera, { groundY: 2.65, aoStrength: 0.28 });
    mbStone.addBox(0.0, 4.98, 0.0, 5.85, 0.32, 5.85, colCanteraLight, { groundY: 4.5, aoStrength: 0.22 });

    // Tall tapered classical pedestal shaft (Y = 5.14 -> 8.85 m) with corner pilasters
    mbStone.addBox(0.0, 7.0, 0.0, 4.1, 3.72, 4.1, colCantera, { groundY: 5.14, aoStrength: 0.24 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbStone.addBox(sx * 2.05, 7.0, sz * 2.05, 0.62, 3.72, 0.62, colCanteraLight, { groundY: 5.14, aoStrength: 0.22 });
      }
    }
    // Bronze commemorative plaques on all 4 faces
    for (const [px, pz, yaw] of [[0, 2.10, 0], [0, -2.10, Math.PI], [2.10, 0, Math.PI / 2], [-2.10, 0, -Math.PI / 2]]) {
      mbGold.addBox(px, 7.0, pz, 2.15, 1.45, 0.10, colGold, { yaw, groundY: 5.5, aoStrength: 0.16 });
    }

    // Projecting sculpted upper cornice cap & statue plinth block (Y = 8.85 -> 9.85 m)
    mbStone.addLathe(0, 8.85, 0, [
      [2.85, 0.0],
      [3.35, 0.28],
      [3.45, 0.62],
      [2.55, 0.84],
      [2.45, 1.00],
      [0.0, 1.00],
    ], 4, colCanteraLight, { phase: Math.PI / 4, groundY: 8.8, aoStrength: 0.18 });

    childNodes.push(scene.addNode({ name: "Central_Stepped_Pedestal", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Bronze_Minerva_Sculpture_Spear_Shield (Sculpted 8 m Bronze Goddess!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Bronze_Minerva_Sculpture_Spear_Shield");
    const mbBronze = grp.addPrimitive(matBronze, "minerva_bronze_figure");
    const mbGold = grp.addPrimitive(matGoldBronze, "minerva_spear_shield_crest");

    const baseY = 9.85;

    // Bronze statue base plinth pad (Y = 9.85 -> 10.18 m)
    mbBronze.addCylinder(0.0, baseY, 0.0, 1.52, 1.42, 0.34, 16, colBronzeWarm, { groundY: baseY, aoStrength: 0.24 });

    // Classical pleated peplos/chiton lower skirt & draped torso (Y = 10.18 -> 16.05 m)
    mbBronze.addLathe(0.0, baseY + 0.34, 0.0, [
      [1.18, 0.00],
      [1.06, 0.75],
      [0.92, 1.75],
      [0.86, 2.75],
      [0.98, 3.45],
      [0.74, 4.05],
      [0.92, 4.75],
      [1.04, 5.25],
      [0.62, 5.65],
      [0.34, 5.90],
    ], 24, colBronzePatina, { groundY: baseY, aoStrength: 0.24 });

    // Vertical sculpted classical drapery folds / pleats around the gown
    for (let k = 0; k < 14; k++) {
      const a = (TAU * k) / 14;
      const pts = [
        [1.16 * Math.cos(a), baseY + 0.42, 1.16 * Math.sin(a)],
        [0.96 * Math.cos(a + 0.04), baseY + 2.15, 0.96 * Math.sin(a + 0.04)],
        [0.86 * Math.cos(a + 0.02), baseY + 3.85, 0.86 * Math.sin(a + 0.02)],
      ];
      mbBronze.addTube(pts, 0.12, 5, shadeColor(colBronzePatina, k % 2 === 0 ? 1.08 : 0.92), { groundY: baseY, aoStrength: 0.20 });
    }

    // Draped shoulder cape (himation) flowing behind the left shoulder
    mbBronze.addTube([
      [-0.88, baseY + 5.35, -0.15],
      [-1.12, baseY + 4.10, -0.55],
      [-1.18, baseY + 2.40, -0.82],
      [-1.02, baseY + 0.85, -0.92],
    ], 0.32, 8, shadeColor(colBronzeWarm, 0.85), { groundY: baseY, aoStrength: 0.24 });

    // Sculpted shoulders & bronze aegis breastplate emblem
    mbBronze.addSphere(0.0, baseY + 5.18, 0.04, 1.16, 0.56, 0.62, 10, 14, colBronzePatina, { groundY: baseY, aoStrength: 0.20 });
    mbGold.addSphere(0.0, baseY + 5.05, 0.52, 0.46, 0.52, 0.22, 8, 10, colGold, { groundY: baseY, aoStrength: 0.16 });

    // Classical neck, sculpted head & crested Corinthian war helmet (Y = 16.05 -> 18.05 m)
    mbBronze.addCylinder(0.0, baseY + 5.75, 0.05, 0.28, 0.24, 0.42, 12, colBronzePatina, { groundY: baseY, aoStrength: 0.18 });
    mbBronze.addSphere(0.0, baseY + 6.45, 0.08, 0.42, 0.52, 0.46, 10, 14, colBronzePatina, { groundY: baseY, aoStrength: 0.16 });
    // Corinthian bronze helmet dome + raised nose-guard visor
    mbGold.addSphere(0.0, baseY + 6.72, 0.04, 0.48, 0.46, 0.54, 10, 14, colBronzeWarm, { groundY: baseY, aoStrength: 0.14 });
    // Sweeping high plumed Corinthian helmet crest arching front-to-back!
    const crestPts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const th = -0.5 + t * 2.55;
      crestPts.push([0.0, baseY + 7.05 + 0.68 * Math.sin(th) + 0.35 * (1 - t), 0.28 - 1.15 * t]);
    }
    mbGold.addTube(crestPts, 0.19, 8, colGold, { groundY: baseY + 6.0, aoStrength: 0.12 });

    // Right Arm raised holding the tall 9.2 m Bronze Spear (at -X, right hand facing +Z)
    mbBronze.addTube([
      [-1.02, baseY + 5.25, 0.05],
      [-1.58, baseY + 5.45, 0.28],
      [-1.72, baseY + 6.35, 0.48],
    ], 0.22, 8, colBronzePatina, { groundY: baseY, aoStrength: 0.18 });

    // Tall 9.2 m Bronze Spear resting on pedestal and soaring to Y = 18.45 m!
    mbGold.addCylinder(-1.75, baseY + 0.25, 0.50, 0.085, 0.068, 7.65, 10, colGold, { groundY: baseY, aoStrength: 0.14 });
    // Leaf-shaped bronze spearhead tip
    mbGold.addLathe(-1.75, baseY + 7.90, 0.50, [
      [0.06, 0.0],
      [0.24, 0.28],
      [0.14, 0.58],
      [0.015, 0.92],
    ], 6, colGold, { groundY: baseY + 7.0, aoStrength: 0.10 });

    // Left Arm resting on the monumental Oval Bronze Shield (at +X, left hand facing +Z)
    mbBronze.addTube([
      [1.02, baseY + 5.25, 0.05],
      [1.46, baseY + 4.25, 0.32],
      [1.48, baseY + 3.45, 0.55],
    ], 0.21, 8, colBronzePatina, { groundY: baseY, aoStrength: 0.18 });

    // Oval Sculpted Bronze Shield resting upright beside her left leg (Y = 10.2 -> 13.45 m)
    mbBronze.addSphere(1.42, baseY + 2.02, 0.48, 0.22, 1.56, 1.08, 12, 16, colBronzeWarm, { groundY: baseY, aoStrength: 0.20 });
    mbGold.addSphere(1.62, baseY + 2.02, 0.52, 0.18, 0.46, 0.42, 8, 10, colGold, { groundY: baseY, aoStrength: 0.14 });

    childNodes.push(scene.addNode({ name: "Bronze_Minerva_Sculpture_Spear_Shield", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Perimeter_Garden_Ring_And_Curbs (Outer lawn ring, granite curbs, flora)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Perimeter_Garden_Ring_And_Curbs");
    const mbCurb = grp.addPrimitive(matCantera, "perimeter_curb_ring");
    const mbLawn = grp.addPrimitive(matGarden, "perimeter_lawn_shrubs");

    // Outer granite roundabout curb ring grounded at Y = 0.000 m (r = 36.8 m)
    mbCurb.addLathe(0, 0.0, 0, [
      [31.35, 0.0],
      [36.85, 0.0],
      [36.85, 0.28],
      [36.35, 0.32],
      [36.25, 0.24],
      [31.35, 0.24],
    ], 72, colCanteraWarm, { groundY: 0.0, aoStrength: 0.26 });

    // Lush circular lawn apron between basin wall and outer curb (r = 31.4 -> 36.25 m)
    mbLawn.addRing(0, 0.22, 0, 31.4, 36.25, 0.12, 72, colLawn, { groundY: 0.0, aoStrength: 0.22 });

    // 24 Sculpted ornamental rosette agave / garden shrub clusters around perimeter ring
    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24 + Math.PI / 24;
      const sx = 33.8 * Math.cos(a);
      const sz = 33.8 * Math.sin(a);
      mbLawn.addSphere(sx, 0.62, sz, 0.95, 0.48, 0.95, 6, 8, k % 2 === 0 ? colShrub : colLawn, { groundY: 0.32, aoStrength: 0.24 });
      mbLawn.addSphere(sx + 0.5 * Math.cos(a + 0.4), 0.52, sz + 0.5 * Math.sin(a + 0.4), 0.65, 0.36, 0.65, 5, 6, colShrub, {
        groundY: 0.32,
        aoStrength: 0.24,
      });
    }

    childNodes.push(scene.addNode({ name: "Perimeter_Garden_Ring_And_Curbs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Warm_Architectural_Uplights (16 warm amber bronze architectural uplights)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Architectural_Uplights");
    const mbHousing = grp.addPrimitive(matBronze, "uplight_bronze_housings");
    const mbGlow = grp.addPrimitive(matUplight, "uplight_warm_amber_lenses");

    const addUplight = (x, y, z) => {
      mbHousing.addCylinder(x, y, z, 0.24, 0.20, 0.36, 8, colBronzeWarm, { groundY: y, aoStrength: 0.24 });
      mbGlow.addSphere(x, y + 0.38, z, 0.17, 0.10, 0.17, 6, 8, colAmber, { groundY: y, aoStrength: 0.04 });
    };

    // 8 uplights around central pedestal base
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      addUplight(5.65 * Math.cos(a), 0.95, 5.65 * Math.sin(a));
    }
    // 8 uplights illuminating the curved inscribed wall & outer rim
    for (let k = 0; k < 8; k++) {
      const a = -Math.PI * 0.5 - 0.85 + (1.70 * k) / 7;
      addUplight(13.2 * Math.cos(a), 0.95, 13.2 * Math.sin(a));
    }

    childNodes.push(scene.addNode({ name: "Warm_Architectural_Uplights", mesh: grp.index }));
  }

  scene.addNode({
    name: "Minerva_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L05",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L05",
    title: "Glorieta La Minerva",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L05_glorieta_la_minerva.glb",
    builderScript: "build_L05.mjs",
    lat: 20.67441,
    lon: -103.38742,
    catedralOffsetM: [-4150.3, 0.0, 255.8],
    yawDeg: 0.0,
    dimensionsM: {
      widthX: 74.0,
      heightY: 18.5,
      depthZ: 74.0,
    },
    uiAccentHex: "#FF6B00",
    parts: [
      "Minerva_Root",
      "Circular_Fountain_Basin_And_Curb",
      "Water_Mirror_And_Jet_Nozzles",
      "Curved_Inscribed_Cantera_Wall",
      "Central_Stepped_Pedestal",
      "Bronze_Minerva_Sculpture_Spear_Shield",
      "Perimeter_Garden_Ring_And_Curbs",
      "Warm_Architectural_Uplights",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L05_glorieta_la_minerva.glb:", JSON.stringify(stats));
}

buildMinerva();
