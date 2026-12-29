#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P03 — Luminarias Coloniales y Semáforos GDL
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Modular Guadalajara Centro Histórico & arterial street-furniture kit (side-by-side):
 *   1. Colonial_Double_Farol_Post + Hexagonal_Warm_Lantern_Heads (X = -2.6 m):
 *      Fluted cast-iron base pedestal, tapered fluted column, ornate scrolled S-curve
 *      double-arm bracket with central fleur finial, and twin hexagonal warm amber faroles
 *      with 6 corner mullions, crown caps, and glowing cores
 *   2. Cantilever_Traffic_Signal_Mast + Signal_Heads_And_Visors (X = +0.2 m, arm to +3.4 m):
 *      Bolted base flange, tall tapered steel arterial mast (6.15 m), curved gooseneck
 *      cantilever arm, and dual 3-aspect traffic signal heads with yellow/charcoal housings,
 *      curved sun visors, backing plates, and glowing red/amber/emerald lenses
 *   3. Pedestrian_Post_And_Street_Plaque (X = +2.6 m, Z = +1.1 m):
 *      Fluted pedestrian crossing post with push-button housing, pedestrian signal box,
 *      and colonial cast-iron Guadalajara street-name plaque frame
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P03_luminarias_coloniales_semaforos_gdl.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildLuminariasKit() {
  const scene = new GltfSceneBuilder("P03_Luminarias_Coloniales_Semaforos_GDL");

  // PBR Materials
  const matCastIron = scene.addMaterial("Hierro_Colado_Centro_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.44,
  });
  const matGalvSteel = scene.addMaterial("Acero_Semaforo_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.65,
    roughnessFactor: 0.38,
  });
  const matYellowPaint = scene.addMaterial("Esmalte_Amarillo_Vial", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.36,
  });
  const matGlowAmber = scene.addMaterial("Luz_Ambar_Farol_Semaforo", {
    baseColorFactor: [1, 0.90, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.62, 0.16],
  });
  const matGlowRed = scene.addMaterial("Luz_Roja_Semaforo", {
    baseColorFactor: [0.98, 0.24, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.94, 0.16, 0.08],
  });
  const matGlowGreen = scene.addMaterial("Luz_Verde_Semaforo", {
    baseColorFactor: [0.22, 0.85, 0.44, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.14, 0.78, 0.34],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colIronDark = hexToLinear("#2E2D2B");
  const colSteelGrey = hexToLinear("#4A4744");
  const colSignalYellow = hexToLinear("#E8B03C");
  const colSignalRed = hexToLinear("#D63B27");
  const colSignalGreen = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE6D6");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Colonial_Double_Farol_Post (X = -2.55, Z = 0.0, grounded at Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Colonial_Double_Farol_Post");
    const mbIron = grp.addPrimitive(matCastIron, "colonial_farol_post_and_arms");

    const fx = -2.55;
    const fz = 0.0;

    // Ornate octagonal stepped cast-iron pedestal base (Y = 0.000 -> 1.24 m) + decorative collars
    mbIron.addLathe(
      fx, 0.0, fz,
      [
        [0.36, 0.00],
        [0.36, 0.14],
        [0.29, 0.24],
        [0.24, 0.36],
        [0.26, 0.44],
        [0.22, 0.88],
        [0.30, 0.98],
        [0.21, 1.12],
        [0.16, 1.24],
      ],
      16,
      colIronDark,
      { groundY: 0.0, aoStrength: 0.34 }
    );

    // 16-flute tapered cast-iron lamp shaft (Y = 1.22 -> 4.35 m)
    mbIron.addCylinder(fx, 1.22, fz, 0.135, 0.075, 3.13, 32, colIronDark, {
      flutes: 16,
      fluteDepth: 0.088,
      rings: 5,
      groundY: 0.0,
      aoStrength: 0.28,
    });
    // Mid-shaft bronze decorative astragal rings
    for (const ry of [2.15, 3.35]) {
      mbIron.addRing(fx, ry, fz, 0.09, 0.135, 0.06, 16, colSignalYellow, { groundY: 0.0 });
    }

    // Decorative collar capital + central spire finial (Y = 4.35 -> 5.18 m)
    mbIron.addLathe(
      fx, 4.35, fz,
      [[0.075, 0.0], [0.16, 0.10], [0.11, 0.22], [0.14, 0.34], [0.06, 0.56], [0.015, 0.84]],
      12,
      colIronDark,
      { groundY: 0.0 }
    );

    // Twin ornate S-scrolled cast-iron lantern cross-arms reaching out to +-0.86 m
    for (const sx of [-1, 1]) {
      const armPts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const ax = fx + sx * (0.08 + 0.78 * t);
        const ay = 4.42 + 0.22 * Math.sin(Math.PI * t) - 0.14 * Math.sin(TAU * t * 0.65);
        armPts.push([ax, ay, fz]);
      }
      mbIron.addTube(armPts, 0.032, 7, colIronDark, { groundY: 3.0 });

      // Lower decorative spiral scrollwork brace below each arm
      const scrollPts = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const ax = fx + sx * (0.09 + 0.56 * t);
        const ay = 3.84 + 0.56 * t - 0.18 * Math.sin(Math.PI * t);
        scrollPts.push([ax, ay, fz]);
      }
      mbIron.addTube(scrollPts, 0.020, 6, colSteelGrey, { groundY: 3.0 });

      // Decorative rosette ring nestled inside scroll spandrel
      const ringPts = [];
      for (let i = 0; i <= 12; i++) {
        const a = (TAU * i) / 12;
        ringPts.push([fx + sx * 0.32 + 0.09 * Math.cos(a), 4.24 + 0.09 * Math.sin(a), fz]);
      }
      mbIron.addTube(ringPts, 0.016, 5, colSignalYellow, { groundY: 3.0 });
    }

    childNodes.push(scene.addNode({ name: "Colonial_Double_Farol_Post", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Hexagonal_Warm_Lantern_Heads (Twin ornate hexagonal amber faroles)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Hexagonal_Warm_Lantern_Heads");
    const mbIron = grp.addPrimitive(matCastIron, "lantern_frames_and_caps");
    const mbGlow = grp.addPrimitive(matGlowAmber, "lantern_amber_glass_cores");

    const fx = -2.55;
    for (const sx of [-1, 1]) {
      const lx = fx + sx * 0.86;
      const ly = 4.46; // Base of hexagonal lantern sitting cleanly on arm tip

      // Molded hexagonal saucer base
      mbIron.addLathe(lx, ly - 0.06, 0, [[0.05, 0.0], [0.16, 0.06], [0.14, 0.10]], 6, colIronDark, { groundY: 3.5 });

      // 6 slim vertical corner mullions tapering outward around glowing glass
      for (let m = 0; m < 6; m++) {
        const a = (TAU * m) / 6;
        mbIron.addTube(
          [
            [lx + 0.13 * Math.cos(a), ly + 0.02, 0.13 * Math.sin(a)],
            [lx + 0.21 * Math.cos(a), ly + 0.50, 0.21 * Math.sin(a)],
          ],
          0.014,
          5,
          colIronDark,
          { groundY: 3.5 }
        );
      }

      // Warm glowing hexagonal amber glass lantern core
      mbGlow.addCylinder(lx, ly + 0.04, 0, 0.115, 0.19, 0.46, 6, colAmber, { groundY: 4.0, aoStrength: 0.04 });

      // Tiered hexagonal cupola hood + bronze finial spike
      mbIron.addLathe(
        lx, ly + 0.50, 0,
        [[0.25, 0.0], [0.22, 0.06], [0.13, 0.18], [0.09, 0.26], [0.04, 0.34], [0.012, 0.48]],
        6,
        colIronDark,
        { groundY: 4.0 }
      );
      mbIron.addSphere(lx, ly + 0.86, 0, 0.032, 0.032, 0.032, 6, 8, colSignalYellow, { groundY: 4.0 });
    }

    childNodes.push(scene.addNode({ name: "Hexagonal_Warm_Lantern_Heads", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Cantilever_Traffic_Signal_Mast (X = +0.25, Z = -0.65, height = 6.2 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cantilever_Traffic_Signal_Mast");
    const mbSteel = grp.addPrimitive(matGalvSteel, "arterial_signal_mast_arm");
    const mbYellow = grp.addPrimitive(matYellowPaint, "mast_visibility_bands");

    const mx = 0.25;
    const mz = -0.65;

    // Grounded concrete plinth + bolted square steel flange + 8 gusset stiffeners (Y = 0.000 m)
    mbSteel.addBox(mx, 0.06, mz, 0.68, 0.12, 0.68, colSteelGrey, { groundY: 0.0 });
    mbSteel.addCylinder(mx, 0.12, mz, 0.26, 0.26, 0.05, 20, colIronDark, { groundY: 0.0 });
    for (let g = 0; g < 8; g++) {
      const a = (TAU * g) / 8;
      mbSteel.addBox(mx + 0.20 * Math.cos(a), 0.24, mz + 0.20 * Math.sin(a), 0.14, 0.18, 0.03, colIronDark, { yaw: -a, groundY: 0.0 });
    }
    // 4 anchor bolts on flange corners
    for (const [bx, bz] of [[-0.24, -0.24], [0.24, -0.24], [0.24, 0.24], [-0.24, 0.24]]) {
      mbSteel.addCylinder(mx + bx, 0.12, mz + bz, 0.026, 0.026, 0.09, 8, colIvory, { groundY: 0.0 });
    }

    // Tall tapered 16-sided arterial traffic mast (Y = 0.17 -> 6.18 m)
    mbSteel.addCylinder(mx, 0.17, mz, 0.16, 0.095, 6.01, 16, colSteelGrey, { groundY: 0.0, aoStrength: 0.26 });
    // High-visibility Guadalajara yellow/black reflector collars near bottom of pole
    mbYellow.addCylinder(mx, 1.15, mz, 0.152, 0.148, 0.42, 12, colSignalYellow, { groundY: 0.0 });
    mbSteel.addCylinder(mx, 1.57, mz, 0.148, 0.144, 0.26, 12, colIronDark, { groundY: 0.0 });
    // Electrical control cabinet box mounted on mast side
    mbSteel.addBox(mx - 0.24, 1.45, mz, 0.22, 0.56, 0.30, colSteelGrey, { groundY: 0.0 });

    // Sweeping curved cantilever truss arm extending East (+X from 0.25 to +3.45 m at Y = 5.45..5.75 m)
    const upperArm = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const ax = mx + 3.25 * t;
      const ay = 5.65 + 0.38 * Math.sin(Math.PI * t * 0.72);
      upperArm.push([ax, ay, mz]);
    }
    mbSteel.addTube(upperArm, 0.068, 8, colSteelGrey, { groundY: 4.5 });
    // Lower diagonal tension chord & vertical strut tie forming crisp arterial truss arm
    mbSteel.addTube([[mx, 4.95, mz], [mx + 2.45, 5.88, mz]], 0.042, 6, colSteelGrey, { groundY: 4.5 });
    for (const dx of [0.85, 1.65]) {
      mbSteel.addTube([[mx + dx, 5.24 + dx * 0.24, mz], [mx + dx, 5.86, mz]], 0.028, 5, colIronDark, { groundY: 4.5 });
    }
    // Mast cap finial
    mbSteel.addSphere(mx, 6.20, mz, 0.105, 0.08, 0.105, 6, 10, colIronDark, { groundY: 5.0 });

    childNodes.push(scene.addNode({ name: "Cantilever_Traffic_Signal_Mast", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Signal_Heads_And_Visors (2 overhead + 1 vertical pole-mounted 3-aspect heads)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Signal_Heads_And_Visors");
    const mbYellow = grp.addPrimitive(matYellowPaint, "signal_housings_yellow");
    const mbDark = grp.addPrimitive(matCastIron, "visors_and_backplates");
    const mbRed = grp.addPrimitive(matGlowRed, "red_signal_lenses");
    const mbAmber = grp.addPrimitive(matGlowAmber, "amber_signal_lenses");
    const mbGreen = grp.addPrimitive(matGlowGreen, "green_signal_lenses");

    const addSignalHead = (hx, hy, hz, activeIdx) => {
      // Backing contrast plate with yellow reflective border
      mbDark.addBox(hx, hy, hz - 0.12, 0.56, 1.24, 0.03, colIronDark, { groundY: 3.0 });
      // Main Guadalajara yellow traffic signal housing box
      mbYellow.addBox(hx, hy, hz, 0.36, 1.04, 0.24, colSignalYellow, { groundY: 3.0, aoStrength: 0.22 });
      // Mounting hanger pipe
      mbDark.addCylinder(hx, hy + 0.52, hz, 0.03, 0.03, 0.32, 6, colSteelGrey, { groundY: 3.0 });

      const lensYs = [hy + 0.32, hy, hy - 0.32];
      const mats = [mbRed, mbAmber, mbGreen];
      const cols = [colSignalRed, colAmber, colSignalGreen];

      for (let i = 0; i < 3; i++) {
        const ly = lensYs[i];
        // Sculpted curved half-cylinder sun hood visor projecting forward (+Z)
        const visorPts = [];
        for (let s = 0; s <= 8; s++) {
          const a = (Math.PI * s) / 8;
          const vx = hx + 0.125 * Math.cos(a);
          const vy = ly + 0.125 * Math.sin(a);
          visorPts.push([vx, vy]);
        }
        for (let s = 0; s < 8; s++) {
          const [x0, y0] = visorPts[s];
          const [x1, y1] = visorPts[s + 1];
          mbDark.addFlatQuad(
            [x0, y0, hz + 0.12],
            [x1, y1, hz + 0.12],
            [x1, y1, hz + 0.34],
            [x0, y0, hz + 0.34],
            colIronDark,
            { groundY: 3.0 }
          );
        }
        // Glowing or dimmed lens disc
        const lensCol = i === activeIdx ? cols[i] : shadeColor(cols[i], 0.28);
        mats[i].addSphere(hx, ly, hz + 0.12, 0.105, 0.105, 0.045, 7, 10, lensCol, { groundY: 3.0, aoStrength: 0.04 });
      }
    };

    // Two cantilevered arterial signal heads hanging from mast arm + 1 lower mast-mounted secondary head
    addSignalHead(1.75, 5.18, -0.65, 2); // Green active
    addSignalHead(3.15, 5.26, -0.65, 2); // Green active
    addSignalHead(0.60, 3.35, -0.58, 0); // Red secondary

    childNodes.push(scene.addNode({ name: "Signal_Heads_And_Visors", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Pedestrian_Post_And_Street_Plaque (X = +2.65, Z = +1.05, grounded at Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pedestrian_Post_And_Street_Plaque");
    const mbIron = grp.addPrimitive(matCastIron, "pedestrian_post_and_plaque");
    const mbYellow = grp.addPrimitive(matYellowPaint, "pedestrian_housing_and_trim");
    const mbAmber = grp.addPrimitive(matGlowAmber, "pedestrian_amber_display");
    const mbGreen = grp.addPrimitive(matGlowGreen, "pedestrian_walk_display");

    const px = 2.65;
    const pz = 1.05;

    // Fluted colonial-style cast-iron pedestrian post resting strictly at Y = 0.000
    mbIron.addLathe(
      px, 0.0, pz,
      [[0.22, 0.0], [0.22, 0.12], [0.16, 0.28], [0.13, 0.72], [0.09, 0.85]],
      10,
      colIronDark,
      { groundY: 0.0, aoStrength: 0.30 }
    );
    mbIron.addCylinder(px, 0.85, pz, 0.075, 0.065, 2.55, 16, colIronDark, {
      flutes: 8,
      fluteDepth: 0.07,
      groundY: 0.0,
    });
    mbIron.addSphere(px, 3.45, pz, 0.09, 0.10, 0.09, 6, 8, colSignalYellow, { groundY: 2.5 });

    // Accessible pedestrian crossing push-button box at Y = 1.15 m
    mbYellow.addBox(px, 1.15, pz + 0.12, 0.14, 0.28, 0.10, colSignalYellow, { groundY: 0.0 });
    mbIron.addCylinder(px, 1.12, pz + 0.18, 0.032, 0.032, 0.025, 10, colIvory, { groundY: 0.0 });

    // Pedestrian crossing countdown signal box at Y = 2.35 m
    mbIron.addBox(px, 2.35, pz + 0.18, 0.34, 0.62, 0.24, colIronDark, { groundY: 2.0 });
    mbAmber.addBox(px, 2.49, pz + 0.31, 0.22, 0.22, 0.02, colAmber, { groundY: 2.0, aoStrength: 0.04 });
    mbGreen.addBox(px, 2.21, pz + 0.31, 0.22, 0.22, 0.02, colSignalGreen, { groundY: 2.0, aoStrength: 0.04 });

    // Twin crossed colonial Centro Histórico street-name plaques mounted at Y = 3.05 m
    for (const [yaw, yOff] of [[0, 3.02], [Math.PI * 0.5, 3.22]]) {
      mbIron.addBox(px, yOff, pz, 1.04, 0.22, 0.05, colIronDark, { yaw, groundY: 2.5 });
      mbYellow.addBox(px, yOff, pz, 0.94, 0.14, 0.06, colIvory, { yaw, groundY: 2.5 });
    }

    // Modular Centro Histórico stone sidewalk curb & 4 cast-iron protective sidewalk bollards (fills Z = -1.75 .. +1.75 m)
    mbIron.addBox(0.0, 0.055, 1.65, 7.60, 0.11, 0.34, colSteelGrey, { groundY: 0.0, aoStrength: 0.26 });
    mbIron.addBox(0.0, 0.055, -1.65, 7.60, 0.11, 0.34, colSteelGrey, { groundY: 0.0, aoStrength: 0.26 });
    for (const bx of [-3.25, -1.10, 1.10, 3.25]) {
      for (const bz of [-1.65, 1.65]) {
        mbIron.addLathe(
          bx, 0.11, bz,
          [[0.12, 0.0], [0.12, 0.08], [0.09, 0.14], [0.075, 0.64], [0.10, 0.72], [0.07, 0.80], [0.095, 0.88], [0.02, 0.95]],
          12,
          colIronDark,
          { groundY: 0.11, aoStrength: 0.28 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Pedestrian_Post_And_Street_Plaque", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "LuminariasKit_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P03",
      kitType: "Guadalajara Modular Street Lighting & Signal Pack",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P03",
    title: "Luminarias Coloniales y Semáforos GDL",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P03_luminarias_coloniales_semaforos_gdl.glb",
    builderScript: "build_P03.mjs",
    lat: 20.67665,
    lon: -103.34640,
    catedralOffsetM: [114.4, 0.0, 7.8],
    yawDeg: 0.0,
    dimensionsM: { widthX: 8.0, heightY: 6.4, depthZ: 4.0 },
    uiAccentHex: "#FFB74D",
    parts: [
      "LuminariasKit_Root",
      "Colonial_Double_Farol_Post",
      "Hexagonal_Warm_Lantern_Heads",
      "Cantilever_Traffic_Signal_Mast",
      "Signal_Heads_And_Visors",
      "Pedestrian_Post_And_Street_Plaque",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P03_luminarias_coloniales_semaforos_gdl.glb:", JSON.stringify(stats));
}

buildLuminariasKit();
