#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P09 — Puesto de Elotes, Esquites y Jericallas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Authentic Tapatío evening plaza street-cart craft (Elotes asados, esquites & jericallas):
 *   - Steel_Wheeled_Cart_Body: Brushed stainless-steel mobile vendor cart with tubular push handles,
 *     two spoked rubber wheels (r = 0.24 m, exact minY = 0.000) & front tubular support legs
 *   - Awning_Umbrella_Canopy: Tall striped terracotta-and-ivory octagonal vendor market umbrella
 *     with scalloped valance & ribbed wooden/steel spokes arching cleanly over the cart
 *   - Charcoal_Brazier_And_Elotes: Glowing amber charcoal grill grate (anafre) topped with roasted
 *     golden corn-on-the-cob elotes on wooden skewers + steaming stainless esquites vaporera pot
 *   - Condiment_Jars_And_Jericallas: Glass jars of crema, mayo, cotija cheese, chili powder & lime
 *     halves, plus a recessed tray of traditional caramelized Guadalajara clay jericalla ramekins!
 *   - Serving_Stools_And_Lantern: 3 Cozy neighborhood vendor stools arranged beside cart + hanging
 *     warm incandescent evening lantern illuminating the steam & jericallas
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P09_carrito_elotes_esquites_jericallas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCarritoElotes() {
  const scene = new GltfSceneBuilder("P09_Carrito_Elotes_Esquites_Jericallas");

  const matStainless = scene.addMaterial("Acero_Carrito_Elotes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matCanopy = scene.addMaterial("Sombrilla_Calida_Elotes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matFoodClay = scene.addMaterial("Elotes_Y_Jericallas_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.64,
  });
  const matDark = scene.addMaterial("Llantas_Anafre_Negro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.72,
  });
  const matEmberGlow = scene.addMaterial("Brasas_Y_Farol_Ambar", {
    baseColorFactor: [1, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.98, 0.54, 0.12],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colGold = hexToLinear("#D8914E");
  const colTerracotta = hexToLinear("#C84B31");
  const colCream = hexToLinear("#F2EAD8");
  const colDark = hexToLinear("#2B2825");
  const colCornYellow = hexToLinear("#E8B73F");
  const colClayBrown = hexToLinear("#8A6F4E");
  const colSteel = hexToLinear("#CFCBC4");
  const colLime = hexToLinear("#3F8245");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Steel_Wheeled_Cart_Body (Stainless cart, spoked wheels, push handles, Y=0)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Steel_Wheeled_Cart_Body");
    const mbSteel = grp.addPrimitive(matStainless, "elotes_stainless_cart");
    const mbDark = grp.addPrimitive(matDark, "cart_tires_and_handles");
    const mbPaint = grp.addPrimitive(matCanopy, "cart_painted_front_panel");

    // Main brushed stainless cabinet body (width 1.65 m, depth 0.82 m, Y = 0.28..0.96 m)
    mbSteel.addBox(-0.25, 0.62, 0.0, 1.65, 0.66, 0.82, colSteel, { groundY: 0.0, aoStrength: 0.30 });
    mbSteel.addBox(-0.25, 0.97, 0.0, 1.74, 0.05, 0.90, shadeColor(colSteel, 1.05), { groundY: 0.0 });
    // Painted terracotta & cream front signage skirt
    mbPaint.addBox(-0.25, 0.62, 0.425, 1.52, 0.48, 0.025, colTerracotta, { groundY: 0.0 });
    mbPaint.addBox(-0.25, 0.62, 0.442, 1.24, 0.18, 0.015, colCream, { groundY: 0.0 });
    // Side stainless folding serving shelf (+X) + push handlebar (-X)
    mbSteel.addBox(0.76, 0.92, 0.0, 0.34, 0.035, 0.78, colSteel, { groundY: 0.0 });
    mbSteel.addTube([[-1.08, 0.86, -0.34], [-1.32, 0.96, -0.34], [-1.32, 0.96, 0.34], [-1.08, 0.86, 0.34]], 0.018, 6, colSteel, {
      groundY: 0.5,
    });

    // Twin left-side spoked cart wheels (r = 0.24 m, exact minY = 0.000 m!) + right-side rubber-footed support legs
    const wR = 0.24;
    const tireR = 0.032;
    const cR = wR - tireR;
    for (const wz of [-0.46, 0.46]) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const a = (TAU * i) / 24;
        pts.push([-0.68 + cR * Math.cos(a), wR + cR * Math.sin(a), wz]);
      }
      mbDark.addTube(pts, tireR, 8, colDark, { groundY: 0.0, aoStrength: 0.34 });
      mbSteel.addTube([[-0.68, wR, wz - 0.035], [-0.68, wR, wz + 0.035]], 0.032, 8, colSteel, { groundY: 0.0 });
      for (let s = 0; s < 12; s++) {
        const a = (TAU * s) / 12;
        mbSteel.addTube([[-0.68, wR, wz], [-0.68 + (cR - 0.02) * Math.cos(a), wR + (cR - 0.02) * Math.sin(a), wz]], 0.008, 4, colSteel, {
          groundY: 0.0,
        });
      }
    }
    mbSteel.addTube([[-0.68, wR, -0.46], [-0.68, wR, 0.46]], 0.020, 8, colDark, { groundY: 0.0 });
    for (const lz of [-0.34, 0.34]) {
      mbSteel.addCylinder(0.42, 0.0, lz, 0.022, 0.022, 0.32, 8, colSteel, { groundY: 0.0 });
      mbDark.addCylinder(0.42, 0.0, lz, 0.038, 0.038, 0.03, 8, colDark, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Steel_Wheeled_Cart_Body", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Awning_Umbrella_Canopy (Octagonal striped terracotta/cream vendor umbrella)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Awning_Umbrella_Canopy");
    const mbPole = grp.addPrimitive(matStainless, "umbrella_pole_and_ribs");
    const mbCanopy = grp.addPrimitive(matCanopy, "umbrella_striped_fabric");

    const ux = -0.20, uz = -0.04;
    const rimY = 2.08, peakY = 2.52, rOut = 1.28;

    // Central umbrella pole & 8 radiating steel ribs
    mbPole.addCylinder(ux, 0.96, uz, 0.024, 0.022, peakY - 0.96, 10, colSteel, { groundY: 0.96 });
    mbPole.addSphere(ux, peakY + 0.04, uz, 0.045, 0.055, 0.045, 6, 8, colGold, { groundY: 2.0 });

    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const a0 = (TAU * i) / segs;
      const a1 = (TAU * (i + 1)) / segs;
      const col = i % 2 === 0 ? colTerracotta : colCream;
      const p0 = [ux + rOut * Math.cos(a0), rimY, uz + rOut * Math.sin(a0)];
      const p1 = [ux + rOut * Math.cos(a1), rimY, uz + rOut * Math.sin(a1)];
      const pMid0 = [ux + rOut * 0.52 * Math.cos(a0), (rimY + peakY) * 0.54, uz + rOut * 0.52 * Math.sin(a0)];
      const pMid1 = [ux + rOut * 0.52 * Math.cos(a1), (rimY + peakY) * 0.54, uz + rOut * 0.52 * Math.sin(a1)];
      const pTop = [ux, peakY, uz];

      mbCanopy.addFlatQuad(p0, p1, pMid1, pMid0, col, { groundY: 1.8 });
      mbCanopy.addFlatQuad(pMid0, pMid1, pTop, pTop, shadeColor(col, 1.04), { groundY: 2.0 });
      // Scalloped hanging valance flap
      mbCanopy.addFlatQuad(p0, p1, [p1[0], rimY - 0.16, p1[2]], [p0[0], rimY - 0.16, p0[2]], shadeColor(col, 0.90), { groundY: 1.8 });
      // Umbrella support rib
      mbPole.addTube([[ux, rimY - 0.14, uz], pMid0, p0], 0.010, 4, colDark, { groundY: 1.8 });
    }

    childNodes.push(scene.addNode({ name: "Awning_Umbrella_Canopy", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Charcoal_Brazier_And_Elotes (Glowing anafre grill + roasted elotes + esquites pot!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Charcoal_Brazier_And_Elotes");
    const mbDark = grp.addPrimitive(matDark, "charcoal_anafre_grate");
    const mbGlow = grp.addPrimitive(matEmberGlow, "glowing_charcoal_embers");
    const mbFood = grp.addPrimitive(matFoodClay, "roasted_elotes_on_skewers");
    const mbSteel = grp.addPrimitive(matStainless, "esquites_steaming_vaporera");

    // Left end of cart: classic charcoal anafre brazier roasting golden elotes!
    const gx = -0.78, gz = 0.0, gy = 0.995;
    mbDark.addBox(gx, gy + 0.07, gz, 0.52, 0.14, 0.62, colDark, { groundY: gy });
    // Glowing orange-amber charcoal ember bed inside brazier
    for (let e = 0; e < 12; e++) {
      const ex = gx - 0.16 + (e % 4) * 0.105;
      const ez = gz - 0.18 + Math.floor(e / 4) * 0.18;
      mbGlow.addSphere(ex, gy + 0.13, ez, 0.048, 0.032, 0.048, 5, 6, colGold, { groundY: gy, aoStrength: 0.04 });
    }
    // 7 Iron grill grate bars + 5 roasted golden elotes on wooden skewers
    for (let b = -3; b <= 3; b++) {
      mbDark.addTube([[gx - 0.24, gy + 0.16, gz + b * 0.085], [gx + 0.24, gy + 0.16, gz + b * 0.085]], 0.007, 4, colDark, { groundY: gy });
    }
    for (let c = -2; c <= 2; c++) {
      const ez = gz + c * 0.11;
      mbFood.addSphere(gx, gy + 0.20, ez, 0.12, 0.036, 0.036, 6, 10, colCornYellow, { groundY: gy });
      mbFood.addTube([[gx - 0.10, gy + 0.20, ez], [gx + 0.22, gy + 0.20, ez]], 0.006, 4, colCream, { groundY: gy });
    }

    // Center of cart: tall stainless steaming vaporera pot filled with hot esquites & ladle!
    const px = -0.18, pz = -0.08;
    mbSteel.addLathe(
      px, gy, pz,
      [[0.18, 0.0], [0.20, 0.04], [0.20, 0.34], [0.22, 0.36], [0.18, 0.36], [0.18, 0.28], [0.0, 0.28]],
      18,
      colSteel,
      { groundY: gy }
    );
    mbFood.addCylinder(px, gy + 0.28, pz, 0.175, 0.175, 0.03, 14, colCornYellow, { capBottom: false, groundY: gy });
    mbSteel.addTube([[px + 0.06, gy + 0.26, pz], [px + 0.18, gy + 0.52, pz + 0.08]], 0.010, 5, colSteel, { groundY: gy });

    childNodes.push(scene.addNode({ name: "Charcoal_Brazier_And_Elotes", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Condiment_Jars_And_Jericallas (Crema/chili/cotija jars + Guadalajara jericallas!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Condiment_Jars_And_Jericallas");
    const mbClay = grp.addPrimitive(matFoodClay, "jericalla_ramekins_and_limes");
    const mbSteel = grp.addPrimitive(matStainless, "condiment_jars_and_tray");

    const ty = 0.995;
    // 5 Condiment jars (crema, mayo, queso cotija, chile piquín, chile del que pica) along back shelf
    const jars = [
      { x: 0.12, z: -0.26, col: colCream },
      { x: 0.26, z: -0.26, col: colGold },
      { x: 0.40, z: -0.26, col: colTerracotta },
      { x: 0.19, z: -0.10, col: colCornYellow },
      { x: 0.35, z: -0.10, col: colLime },
    ];
    for (const j of jars) {
      mbSteel.addCylinder(j.x, ty, j.z, 0.048, 0.048, 0.14, 12, j.col, { groundY: ty });
      mbSteel.addCylinder(j.x, ty + 0.14, j.z, 0.052, 0.052, 0.025, 12, colDark, { groundY: ty });
    }

    // Iconic Guadalajara Jericalla display tray: 6 glazed clay ramekins with caramelized burnt-custard tops!
    mbSteel.addBox(0.30, ty + 0.015, 0.20, 0.46, 0.03, 0.34, colSteel, { groundY: ty });
    for (let r = 0; r < 6; r++) {
      const jx = 0.16 + (r % 3) * 0.14;
      const jz = 0.12 + Math.floor(r / 3) * 0.15;
      mbClay.addLathe(jx, ty + 0.03, jz, [[0.042, 0.0], [0.058, 0.055], [0.054, 0.06], [0.040, 0.01]], 12, colClayBrown, { groundY: ty });
      // Caramelized golden-brown jericalla custard crust!
      mbClay.addCylinder(jx, ty + 0.075, jz, 0.050, 0.050, 0.014, 10, colGold, { capBottom: false, groundY: ty });
    }

    // Small lime bowl & stack of esquite cups on side folding shelf
    mbClay.addLathe(0.76, 0.94, 0.16, [[0.08, 0.0], [0.12, 0.07], [0.10, 0.07], [0.07, 0.01]], 12, colClayBrown, { groundY: 0.9 });
    for (let l = 0; l < 5; l++) {
      const a = (TAU * l) / 5;
      mbClay.addSphere(0.76 + 0.045 * Math.cos(a), 1.00, 0.16 + 0.045 * Math.sin(a), 0.030, 0.026, 0.030, 5, 6, colLime, { groundY: 0.9 });
    }
    mbSteel.addLathe(0.76, 0.94, -0.18, [[0.042, 0.0], [0.056, 0.22], [0.052, 0.22], [0.040, 0.02]], 12, colCream, { groundY: 0.9 });

    childNodes.push(scene.addNode({ name: "Condiment_Jars_And_Jericallas", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Serving_Stools_And_Lantern (3 vendor stools + hanging warm evening lantern)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Serving_Stools_And_Lantern");
    const mbStool = grp.addPrimitive(matCanopy, "evening_serving_stools");
    const mbDark = grp.addPrimitive(matDark, "lantern_cage_and_cord");
    const mbGlow = grp.addPrimitive(matEmberGlow, "hanging_warm_lantern_bulb");

    // 3 Cozy street-vendor stools arranged along the serving side (+X/+Z, grounded strictly at Y = 0.000 m)
    const stoolCoords = [[1.25, -0.35, colTerracotta], [1.28, 0.35, colGold], [0.20, 0.72, colTerracotta]];
    for (const [sx, sz, col] of stoolCoords) {
      mbStool.addCylinder(sx, 0.42, sz, 0.17, 0.17, 0.045, 14, col, { groundY: 0.0 });
      for (let l = 0; l < 4; l++) {
        const a = (TAU * l) / 4 + Math.PI / 4;
        mbDark.addTube([[sx + 0.16 * Math.cos(a), 0.01, sz + 0.16 * Math.sin(a)], [sx + 0.12 * Math.cos(a), 0.42, sz + 0.12 * Math.sin(a)]], 0.015, 5, colDark, {
          groundY: 0.0,
        });
      }
    }

    // Hanging warm evening lantern suspended from umbrella rib illuminating the elotes & jericallas
    const lx = 0.28, lz = 0.18;
    mbDark.addCylinder(lx, 1.84, lz, 0.008, 0.008, 0.36, 5, colDark, { groundY: 1.8 });
    mbDark.addLathe(lx, 1.78, lz, [[0.03, 0.08], [0.14, 0.0], [0.13, 0.0], [0.025, 0.07]], 12, colTerracotta, { groundY: 1.7 });
    mbGlow.addSphere(lx, 1.73, lz, 0.055, 0.072, 0.055, 7, 10, colCornYellow, { groundY: 1.7, aoStrength: 0.04 });

    childNodes.push(scene.addNode({ name: "Serving_Stools_And_Lantern", mesh: grp.index }));
  }

  scene.addNode({
    name: "ElotesCart_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P09",
      specialty: "Elotes Asados, Esquites y Jericallas Tapatías",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P09",
    title: "Puesto de Elotes, Esquites y Jericallas",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P09_carrito_elotes_esquites_jericallas.glb",
    builderScript: "build_P09.mjs",
    lat: 20.6744,
    lon: -103.3682,
    catedralOffsetM: [-2152.1, 0.0, 256.9],
    yawDeg: 0.0,
    dimensionsM: { widthX: 3.2, heightY: 2.55, depthZ: 1.8 },
    uiAccentHex: "#FFB74D",
    parts: [
      "ElotesCart_Root",
      "Steel_Wheeled_Cart_Body",
      "Awning_Umbrella_Canopy",
      "Charcoal_Brazier_And_Elotes",
      "Condiment_Jars_And_Jericallas",
      "Serving_Stools_And_Lantern",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P09_carrito_elotes_esquites_jericallas.glb:", JSON.stringify(stats));
}

buildCarritoElotes();
