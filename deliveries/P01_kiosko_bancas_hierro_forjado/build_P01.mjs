#!/usr/bin/env node
/**
 * Shard Builder: P01 — Kiosko y Bancas de Hierro Forjado (Plaza de Armas, Guadalajara)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (1908 Parisian Art Nouveau Bandstand + Colonial Benches):
 *   - Grounded circular/octagonal cantera plaza apron (Y = 0.000 m, r = 8.9 m)
 *   - Monumental octagonal stepped cantera plinth (Y = 0.0 -> 1.85 m) with ashlar panels,
 *     coping cornice & dual symmetrical North/South stone staircases with cheek walls
 *   - 8 Ornate Parisian cast-iron perimeter columns with octagonal plinths, fluted shafts,
 *     gilt collars & Art Nouveau scrolled capital brackets
 *   - Wrought-iron filigree balustrades with scrollwork rings across 6 bays + stair rails,
 *     plus 8 sweeping Art Nouveau filigree spandrel arches & gilt pendants
 *   - Scalloped Parisian ogee/bell-shaped verdigris copper dome with 8 standing-seam ribs,
 *     scalloped eaves lambrequin, octagonal lantern cupola & tall gilt finial spire (13.3 m)
 *   - 8 matching colonial wrought-iron & curved wood-slat plaza benches + 8 hanging
 *     amber kiosco globes & 4 perimeter Plaza de Armas colonial faroles
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P01_kiosko_bancas_hierro_forjado.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

const TAU = Math.PI * 2;

function buildKiosko() {
  const scene = new GltfSceneBuilder("P01_Kiosko_Bancas_Hierro_Forjado");

  const matCantera = scene.addMaterial("Cantera_Plaza_Armas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matIron = scene.addMaterial("Hierro_Forjado_Parisino", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.42,
  });
  const matVerdigris = scene.addMaterial("Cobre_Verdigris_Cupula", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.56,
    roughnessFactor: 0.44,
  });
  const matGilt = scene.addMaterial("Bronce_Dorado_ArtNouveau", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.24,
  });
  const matWood = scene.addMaterial("Madera_Bancas_Coloniales", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.68,
  });
  const matAmberGlow = scene.addMaterial("Farol_Ambar_Kiosko", {
    baseColorFactor: [1, 0.88, 0.58, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.58, 0.16],
  });

  const colIron = hexToLinear("#353634");
  const colVerdigris = hexToLinear("#4E7866");
  const colVerdigrisDeep = hexToLinear("#385B4C");
  const colCantera = hexToLinear("#D9BF9D");
  const colCanteraWarm = hexToLinear("#B89A78");
  const colGold = hexToLinear("#C89844");
  const colWood = hexToLinear("#7B4D2B");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  const octPhase = Math.PI / 8;

  // -------------------------------------------------------------------------
  // 1. Octagonal_Cantera_Plinth_And_Steps (Grounded at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Octagonal_Cantera_Plinth_And_Steps");
    const mb = grp.addPrimitive(matCantera, "kiosko_cantera_plinth_steps");

    // Circular plaza stone apron resting cleanly on Y = 0.000 m (r = 8.95 m)
    mb.addLathe(0, 0.0, 0, [
      [0.0, 0.0],
      [8.95, 0.0],
      [8.95, 0.12],
      [8.82, 0.16],
      [0.0, 0.16],
    ], 48, colCanteraWarm, { groundY: 0.0, aoStrength: 0.24 });

    // Octagonal monumental stepped cantera bandstand base (Y = 0.16 -> 1.86 m)
    mb.addLathe(0, 0.0, 0, [
      [5.85, 0.16],
      [5.85, 0.44],
      [5.55, 0.50],
      [5.48, 1.56],
      [5.78, 1.66],
      [5.78, 1.86],
      [0.0, 1.86],
    ], 8, colCantera, { phase: octPhase, groundY: 0.16, aoStrength: 0.34 });

    // Recessed acoustic basement panels & carved stone corner quoins on the 8 plinth faces
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + octPhase;
      mb.addBox(5.48 * Math.cos(a), 1.02, 5.48 * Math.sin(a), 0.52, 1.24, 0.52, shadeColor(colCantera, 1.04), {
        yaw: -a,
        groundY: 0.16,
        aoStrength: 0.30,
      });
      // Decorative stone arch niche on non-stair faces
      const aMid = a + Math.PI / 8;
      if (k !== 1 && k !== 5) {
        mb.addBox(5.18 * Math.cos(aMid), 1.02, 5.18 * Math.sin(aMid), 0.18, 0.84, 2.25, colCanteraWarm, {
          yaw: -aMid,
          groundY: 0.16,
          aoStrength: 0.34,
        });
      }
    }

    // Dual symmetrical North (-Z) & South (+Z) 6-step approach staircases with carved cheek walls
    for (const sz of [-1, 1]) {
      for (let s = 0; s < 6; s++) {
        const yStep = 0.16 + s * 0.28;
        const zStep = sz * (6.72 - s * 0.32);
        mb.addBox(0.0, yStep + 0.14, zStep, 2.75, 0.28, 0.38, shadeColor(colCantera, 0.98 - s * 0.01), {
          groundY: 0.16,
          aoStrength: 0.28,
        });
      }
      for (const sx of [-1, 1]) {
        mb.addBox(sx * 1.54, 1.02, sz * 5.95, 0.42, 1.72, 2.15, colCantera, { groundY: 0.16, aoStrength: 0.32 });
        // Carved stone newel post & sphere finial at bottom of stairs
        mb.addBox(sx * 1.54, 0.82, sz * 7.05, 0.58, 1.32, 0.58, colCantera, { groundY: 0.16, aoStrength: 0.32 });
        mb.addSphere(sx * 1.54, 1.68, sz * 7.05, 0.22, 0.24, 0.22, 8, 10, colCantera, { groundY: 0.16, aoStrength: 0.20 });
      }
    }

    // Center octagonal mosaic bandstand deck inlay
    mb.addRing(0, 1.86, 0, 2.1, 2.55, 0.03, 8, colCanteraWarm, { phase: octPhase, groundY: 1.86, aoStrength: 0.18 });

    childNodes.push(scene.addNode({ name: "Octagonal_Cantera_Plinth_And_Steps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Eight_Ornate_Cast_Iron_Columns (8 Parisian Art Nouveau fluted columns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Eight_Ornate_Cast_Iron_Columns");
    const mbIron = grp.addPrimitive(matIron, "cast_iron_columns_8");
    const mbGilt = grp.addPrimitive(matGilt, "column_gilt_ornaments");

    const rCol = 4.65;
    const baseY = 1.86;
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + octPhase;
      const cx = rCol * Math.cos(a);
      const cz = rCol * Math.sin(a);

      // Ornate octagonal cast-iron pedestal base
      mbIron.addLathe(cx, baseY, cz, [
        [0.42, 0.00],
        [0.42, 0.22],
        [0.34, 0.38],
        [0.30, 0.92],
        [0.36, 1.05],
        [0.24, 1.24],
      ], 8, colIron, { groundY: baseY, aoStrength: 0.34 });

      // Fluted Parisian cast-iron shaft (Y = 3.10 -> 6.55 m)
      mbIron.addCylinder(cx, baseY + 1.24, cz, 0.22, 0.17, 3.45, 24, colIron, {
        flutes: 12,
        fluteDepth: 0.09,
        rings: 3,
        groundY: baseY,
        aoStrength: 0.30,
      });

      // Decorative Art Nouveau gilt bronze collars & capital volutes
      mbGilt.addLathe(cx, baseY + 1.20, cz, [
        [0.26, 0.0],
        [0.30, 0.12],
        [0.24, 0.24],
      ], 12, colGold, { groundY: baseY, aoStrength: 0.20 });
      mbGilt.addLathe(cx, baseY + 4.55, cz, [
        [0.18, 0.0],
        [0.32, 0.24],
        [0.42, 0.44],
        [0.34, 0.56],
      ], 12, colGold, { groundY: baseY + 4.0, aoStrength: 0.18 });

      // Sweeping Art Nouveau cast-iron scroll console bracket projecting outward under eaves
      const ca = Math.cos(a), sa = Math.sin(a);
      mbIron.addTube([
        [cx + 0.15 * ca, baseY + 3.85, cz + 0.15 * sa],
        [cx + 0.62 * ca, baseY + 4.25, cz + 0.62 * sa],
        [cx + 0.95 * ca, baseY + 4.88, cz + 0.95 * sa],
      ], 0.055, 6, colIron, { groundY: baseY + 3.0, aoStrength: 0.20 });
      mbGilt.addSphere(cx + 0.62 * ca, baseY + 4.25, cz + 0.62 * sa, 0.11, 0.11, 0.11, 6, 8, colGold, { groundY: baseY + 3.5, aoStrength: 0.16 });
    }

    // Upper octagonal cast-iron cornice ring beam tying all 8 column capitals (Y = 6.95 m)
    mbIron.addRing(0, 6.82, 0, 4.35, 5.25, 0.36, 8, colIron, { phase: octPhase, groundY: 6.5, aoStrength: 0.24 });

    childNodes.push(scene.addNode({ name: "Eight_Ornate_Cast_Iron_Columns", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Wrought_Iron_Balustrade_And_Arches (Filigree rails + Art Nouveau arches)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Balustrade_And_Arches");
    const mbIron = grp.addPrimitive(matIron, "wrought_iron_balustrade_arches");
    const mbGilt = grp.addPrimitive(matGilt, "arch_gilt_pendants");

    const rCol = 4.65;
    const baseY = 1.86;

    for (let k = 0; k < 8; k++) {
      const a0 = (TAU * k) / 8 + octPhase;
      const a1 = (TAU * (k + 1)) / 8 + octPhase;
      const p0 = [rCol * Math.cos(a0), 0, rCol * Math.sin(a0)];
      const p1 = [rCol * Math.cos(a1), 0, rCol * Math.sin(a1)];

      // Sweeping Art Nouveau filigree spandrel arch spanning between all 8 column pairs!
      const archPts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const ax = p0[0] + (p1[0] - p0[0]) * t;
        const az = p0[2] + (p1[2] - p0[2]) * t;
        const ay = 5.45 + 1.32 * Math.sin(Math.PI * t);
        archPts.push([ax, ay, az]);
      }
      mbIron.addTube(archPts, 0.055, 6, colIron, { groundY: 5.0, aoStrength: 0.22 });

      // Decorative vertical filigree drop bars between arch curve and upper beam + central gilt pendant
      for (let i = 1; i < 10; i++) {
        const t = i / 10;
        const ax = p0[0] + (p1[0] - p0[0]) * t;
        const az = p0[2] + (p1[2] - p0[2]) * t;
        const ay = 5.45 + 1.32 * Math.sin(Math.PI * t);
        mbIron.addCylinder(ax, ay, az, 0.022, 0.022, 6.84 - ay, 5, colIron, { groundY: 5.0, aoStrength: 0.20 });
      }
      const midX = 0.5 * (p0[0] + p1[0]);
      const midZ = 0.5 * (p0[2] + p1[2]);
      mbGilt.addSphere(midX, 6.62, midZ, 0.14, 0.20, 0.14, 6, 8, colGold, { groundY: 6.0, aoStrength: 0.16 });

      // Skip lower balustrade only on the North (k=5) and South (k=1) stair entry bays!
      if (k === 1 || k === 5) continue;

      // Top & bottom wrought-iron balustrade rails (Y = 2.02 and 2.94 m)
      mbIron.addTube([[p0[0], baseY + 0.16, p0[2]], [p1[0], baseY + 0.16, p1[2]]], 0.042, 6, colIron, { groundY: baseY, aoStrength: 0.28 });
      mbIron.addTube([[p0[0], baseY + 1.08, p0[2]], [p1[0], baseY + 1.08, p1[2]]], 0.052, 6, colIron, { groundY: baseY, aoStrength: 0.24 });

      // Vertical wrought-iron balusters + Art Nouveau scroll medallions
      for (let j = 1; j <= 9; j++) {
        const t = j / 10;
        const bx = p0[0] + (p1[0] - p0[0]) * t;
        const bz = p0[2] + (p1[2] - p0[2]) * t;
        mbIron.addCylinder(bx, baseY + 0.16, bz, 0.022, 0.022, 0.92, 5, colIron, { groundY: baseY, aoStrength: 0.26 });
        if (j % 2 === 0) {
          mbGilt.addSphere(bx, baseY + 0.62, bz, 0.075, 0.095, 0.075, 5, 6, colGold, { groundY: baseY, aoStrength: 0.20 });
        }
      }
    }

    // Staircase inclined wrought-iron handrails (North & South)
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        mbIron.addTube([
          [sx * 1.52, 1.55, sz * 6.95],
          [sx * 1.52, 2.94, sz * 4.75],
        ], 0.045, 6, colIron, { groundY: 0.2, aoStrength: 0.24 });
      }
    }

    childNodes.push(scene.addNode({ name: "Wrought_Iron_Balustrade_And_Arches", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Verdigris_Copper_Dome_And_Finial (Scalloped Parisian ogee dome + finial)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Verdigris_Copper_Dome_And_Finial");
    const mbDome = grp.addPrimitive(matVerdigris, "verdigris_copper_dome");
    const mbIron = grp.addPrimitive(matIron, "dome_ribs_lambrequin");
    const mbGilt = grp.addPrimitive(matGilt, "dome_gilt_finial_spire");

    // Parisian scalloped Art Nouveau eaves lambrequin valance around dome skirt (Y = 6.72 .. 7.20 m)
    const rEave = 5.48;
    for (let k = 0; k < 32; k++) {
      const a = (TAU * k) / 32;
      mbIron.addBox(rEave * Math.cos(a), 6.94, rEave * Math.sin(a), 0.14, 0.44, 0.72, colIron, {
        yaw: -a,
        groundY: 6.5,
        aoStrength: 0.22,
      });
      mbGilt.addSphere(rEave * Math.cos(a), 6.68, rEave * Math.sin(a), 0.09, 0.12, 0.09, 5, 6, colGold, {
        groundY: 6.5,
        aoStrength: 0.18,
      });
    }

    // Iconic Parisian double-curved ogee/bell-shaped verdigris copper dome (Y = 7.12 -> 11.45 m)
    const domeProf = [
      [5.55, 0.00],
      [5.18, 0.48],
      [4.75, 1.05],
      [4.38, 1.65],
      [3.92, 2.25],
      [3.22, 2.85],
      [2.38, 3.42],
      [1.68, 3.88],
      [1.42, 4.30],
    ];
    mbDome.addLathe(0, 7.12, 0, domeProf, 8, colVerdigris, { phase: octPhase, groundY: 7.0, aoStrength: 0.20 });

    // 8 Projecting dark bronze standing-seam structural ribs curving up the bell dome
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + octPhase;
      const pts = domeProf.map(([r, y]) => [(r + 0.08) * Math.cos(a), 7.12 + y, (r + 0.08) * Math.sin(a)]);
      mbIron.addTube(pts, 0.095, 6, colIron, { groundY: 7.0, aoStrength: 0.18 });
    }

    // Octagonal crowned clerestory cupola lantern (Y = 11.42 -> 12.55 m)
    mbIron.addCylinder(0, 11.42, 0, 1.48, 1.48, 0.22, 8, colIron, { phase: octPhase, groundY: 11.0, aoStrength: 0.16 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + octPhase;
      mbIron.addCylinder(1.22 * Math.cos(a), 11.64, 1.22 * Math.sin(a), 0.08, 0.07, 0.85, 6, colIron, { groundY: 11.0, aoStrength: 0.16 });
    }
    mbDome.addLathe(0, 12.48, 0, [
      [1.42, 0.0],
      [1.05, 0.36],
      [0.48, 0.68],
      [0.14, 0.92],
    ], 8, colVerdigrisDeep, { phase: octPhase, groundY: 12.0, aoStrength: 0.14 });

    // Tall Sculpted Art Nouveau Gilt Bronze Finial Spire (Y = 13.35 m -> total height 13.4 m!)
    mbGilt.addLathe(0, 13.32, 0, [
      [0.24, 0.0],
      [0.14, 0.18],
      [0.28, 0.38],
      [0.09, 0.68],
      [0.18, 0.86],
      [0.025, 1.28],
    ], 10, colGold, { groundY: 13.0, aoStrength: 0.12 });

    childNodes.push(scene.addNode({ name: "Verdigris_Copper_Dome_And_Finial", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Eight_Plaza_Benches_And_Lanterns (8 Colonial benches + 12 warm lanterns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Eight_Plaza_Benches_And_Lanterns");
    const mbIron = grp.addPrimitive(matIron, "benches_and_faroles_iron");
    const mbWood = grp.addPrimitive(matWood, "benches_curved_wood_slats");
    const mbGlow = grp.addPrimitive(matAmberGlow, "kiosko_plaza_amber_globes");

    // 8 Matching Guadalajara Plaza de Armas wrought-iron & contoured wood-slat benches (r = 7.45 m)
    const rBench = 7.45;
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + octPhase;
      const bx = rBench * Math.cos(a);
      const bz = rBench * Math.sin(a);
      const yaw = -a + Math.PI / 2; // Tangent facing outward/inward neatly around plaza ring
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const toWorld = (lx, ly, lz) => [bx + lx * c + lz * s, 0.16 + ly, bz - lx * s + lz * c];

      // 3 Ornate scrolled cast-iron bench leg frames (left, center, right)
      for (const lx of [-0.95, 0.0, 0.95]) {
        const legPts = [
          toWorld(lx, 0.0, 0.28),
          toWorld(lx, 0.44, 0.26),
          toWorld(lx, 0.44, -0.22),
          toWorld(lx, 0.0, -0.28),
        ];
        mbIron.addTube(legPts, 0.036, 5, colIron, { groundY: 0.16, aoStrength: 0.30 });
        // Backrest upright & scrolled armrest
        mbIron.addTube([
          toWorld(lx, 0.44, -0.22),
          toWorld(lx, 0.94, -0.34),
        ], 0.032, 5, colIron, { groundY: 0.16, aoStrength: 0.26 });
        if (lx !== 0.0) {
          mbIron.addTube([
            toWorld(lx, 0.44, 0.26),
            toWorld(lx, 0.68, 0.24),
            toWorld(lx, 0.70, -0.26),
          ], 0.028, 5, colIron, { groundY: 0.16, aoStrength: 0.24 });
        }
      }

      // 4 Contoured warm cedar wood seat slats + 4 backrest slats
      for (let sl = 0; sl < 4; sl++) {
        const lz = -0.18 + sl * 0.135;
        const p = toWorld(0, 0.46, lz);
        mbWood.addBox(p[0], p[1], p[2], 2.08, 0.045, 0.095, colWood, { yaw, groundY: 0.16, aoStrength: 0.26 });
      }
      for (let sl = 0; sl < 4; sl++) {
        const ly = 0.56 + sl * 0.125;
        const lz = -0.24 - sl * 0.028;
        const p = toWorld(0, ly, lz);
        mbWood.addBox(p[0], p[1], p[2], 2.08, 0.09, 0.04, shadeColor(colWood, 1.06), { yaw, groundY: 0.16, aoStrength: 0.24 });
      }
    }

    // 8 Hanging warm amber globe lanterns suspended inside each kiosco arch bay
    for (let k = 0; k < 8; k++) {
      const aMid = (TAU * k) / 8 + octPhase + Math.PI / 8;
      const lx = 4.25 * Math.cos(aMid);
      const lz = 4.25 * Math.sin(aMid);
      mbIron.addCylinder(lx, 5.78, lz, 0.02, 0.02, 0.85, 5, colIron, { groundY: 5.5, aoStrength: 0.16 });
      mbGlow.addSphere(lx, 5.62, lz, 0.20, 0.22, 0.20, 8, 10, colAmber, { groundY: 5.5, aoStrength: 0.04 });
    }

    // 4 Matching Plaza de Armas cast-iron faroles flanking the North/South approach stairs
    for (const [fx, fz] of [[-2.4, 8.2], [2.4, 8.2], [-2.4, -8.2], [2.4, -8.2]]) {
      mbIron.addLathe(fx, 0.16, fz, [
        [0.24, 0.0],
        [0.16, 0.42],
        [0.10, 1.15],
        [0.06, 3.65],
        [0.18, 3.78],
      ], 8, colIron, { groundY: 0.16, aoStrength: 0.28 });
      mbGlow.addSphere(fx, 4.16, fz, 0.22, 0.26, 0.22, 8, 10, colAmber, { groundY: 4.0, aoStrength: 0.04 });
      mbIron.addLathe(fx, 4.38, fz, [[0.24, 0.0], [0.10, 0.14], [0.02, 0.30]], 6, colIron, { groundY: 4.0, aoStrength: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "Eight_Plaza_Benches_And_Lanterns", mesh: grp.index }));
  }

  scene.addNode({
    name: "Kiosko_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P01",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P01",
    title: "Kiosko y Bancas de Hierro Forjado",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P01_kiosko_bancas_hierro_forjado.glb",
    builderScript: "build_P01.mjs",
    lat: 20.67618,
    lon: -103.34712,
    catedralOffsetM: [39.5, 0.0, 59.8],
    yawDeg: 0.0,
    dimensionsM: {
      widthX: 18.0,
      heightY: 13.5,
      depthZ: 18.0,
    },
    uiAccentHex: "#D8914E",
    parts: [
      "Kiosko_Root",
      "Octagonal_Cantera_Plinth_And_Steps",
      "Eight_Ornate_Cast_Iron_Columns",
      "Wrought_Iron_Balustrade_And_Arches",
      "Verdigris_Copper_Dome_And_Finial",
      "Eight_Plaza_Benches_And_Lanterns",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P01_kiosko_bancas_hierro_forjado.glb:", JSON.stringify(stats));
}

buildKiosko();
