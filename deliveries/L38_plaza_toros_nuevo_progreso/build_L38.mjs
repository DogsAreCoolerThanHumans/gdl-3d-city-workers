#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L38 — Plaza de Toros Nuevo Progreso Monumental
 * Colonia Independencia / Monumental, Guadalajara (1967)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueData = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueData.shards || []).find((s) => s.id === "L38");
if (!entry) {
  throw new Error("Shard L38 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Build a vertex-shared sculptural 3D radial concrete buttress frame at angle `theta`
 * around the vertical Y axis. Sweeps a rectangular cross-section along a 2D [radius, y]
 * structural spine with tapered depth and width.
 */
function addRadialButtressSpine(mb, theta, spineRYW, rgba) {
  const ca = Math.cos(theta);
  const sa = Math.sin(theta);
  // Radial unit vector (ca, 0, sa), tangential unit vector (-sa, 0, ca)
  const ringStarts = [];

  for (let k = 0; k < spineRYW.length; k++) {
    const [rCenter, yCenter, halfRadial, halfTang] = spineRYW[k];
    const prev = spineRYW[Math.max(0, k - 1)];
    const next = spineRYW[Math.min(spineRYW.length - 1, k + 1)];
    const dr = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const sLen = Math.hypot(dr, dy) || 1;
    // Outward normal in (r, y) plane perpendicular to spine tangent (dr, dy)
    const nrOut = dy / sLen;
    const nyOut = -dr / sLen;

    const rIn = rCenter - halfRadial;
    const rOut = rCenter + halfRadial;

    // 4 corners around the cross-section:
    // 0: outer +tang, 1: outer -tang, 2: inner -tang, 3: inner +tang
    const corners = [
      { r: rOut, t: halfTang, nr: nrOut, ny: nyOut, nt: 0.35 },
      { r: rOut, t: -halfTang, nr: nrOut, ny: nyOut, nt: -0.35 },
      { r: rIn, t: -halfTang, nr: -nrOut, ny: -nyOut, nt: -0.35 },
      { r: rIn, t: halfTang, nr: -nrOut, ny: -nyOut, nt: 0.35 },
    ];

    const shade = clamp(0.76 + 0.26 * (yCenter / 28.0), 0.72, 1.05);
    const cVert = shadeColor(rgba, shade);
    const start = mb.vertexCount;
    ringStarts.push(start);

    for (let i = 0; i <= 4; i++) {
      const c = corners[i % 4];
      const wx = c.r * ca - c.t * sa;
      const wz = c.r * sa + c.t * ca;
      const nx = c.nr * ca - c.nt * sa;
      const nz = c.nr * sa + c.nt * ca;
      mb.addVertex(wx, yCenter, wz, nx, c.ny, nz, i * 0.5, k * 0.6, cVert);
    }
  }

  for (let k = 0; k < ringStarts.length - 1; k++) {
    const a0 = ringStarts[k];
    const b0 = ringStarts[k + 1];
    for (let i = 0; i < 4; i++) {
      mb.addQuad(a0 + i, a0 + i + 1, b0 + i + 1, b0 + i);
    }
  }

  // Cap top end
  const last = spineRYW[spineRYW.length - 1];
  const [rL, yL, hrL, htL] = last;
  const p0 = [(rL + hrL) * ca - htL * sa, yL, (rL + hrL) * sa + htL * ca];
  const p1 = [(rL + hrL) * ca + htL * sa, yL, (rL + hrL) * sa - htL * ca];
  const p2 = [(rL - hrL) * ca + htL * sa, yL, (rL - hrL) * sa - htL * ca];
  const p3 = [(rL - hrL) * ca - htL * sa, yL, (rL - hrL) * sa + htL * ca];
  mb.addFlatQuad(p0, p3, p2, p1, shadeColor(rgba, 1.04), { groundY: 1.6, aoStrength: 0.15 });
}

function buildL38() {
  const scene = new GltfSceneBuilder("L38_Plaza_Toros_Nuevo_Progreso");

  // Authentic Guadalajara Brutalist-Modernist Bullring PBR Materials (Zero-Blue)
  const matConcreteLight = scene.addMaterial("Concreto_Aparente_Monumental", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matConcreteStruct = scene.addMaterial("Concreto_Estructural_Gradas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matCallejonRed = scene.addMaterial("Madera_Barrera_Carmesi", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.66,
  });
  const matAlberoSand = scene.addMaterial("Arena_Albero_Ruedo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.94,
  });
  const matIronDark = scene.addMaterial("Hierro_Forjado_Portales", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.38,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Palcos_Ambar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.36,
    roughnessFactor: 0.18,
  });
  const matFloodGlow = scene.addMaterial("Reflector_Halogeno_Calido", {
    baseColorFactor: [1, 0.86, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.56, 0.14],
  });

  // Palette from WORK_QUEUE.json (#D9C4A8, #C84B31, #E6B44C, #5E564E, #3A3530, #FF6B00)
  const colConcreteCream = hexToLinear("#D9C4A8");
  const colBarreraRed = hexToLinear("#C84B31");
  const colAlberoGold = hexToLinear("#E6B44C");
  const colConcreteSlate = hexToLinear("#5E564E");
  const colDarkIron = hexToLinear("#3A3530");
  const colFiestaOrange = hexToLinear("#FF6B00");

  const colChalkLine = shadeColor(colConcreteCream, 1.18);
  const colPlazaStone = shadeColor(colConcreteCream, 0.90);

  const NUM_BAYS = 36; // 36 radial structural concrete bays around 360 degrees
  const CONCOURSE_Y = 1.60;
  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Circular_Concourse_Plinth (r = 62.0 m, 124 x 124 m grounded at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Circular_Concourse_Plinth");
    const mbPlinth = grp.addPrimitive(matConcreteLight, "circular_esplanade_plinth");
    const mbAccent = grp.addPrimitive(matConcreteStruct, "plaza_curbs_and_bollards");
    const mbBronze = grp.addPrimitive(matIronDark, "matador_monument_bronze");

    // Stepped circular esplanade apron & 4-tier approach steps rising to Y = 1.60 m (exact r = 62.0 m -> 124 x 124 m)
    mbPlinth.addLathe(
      0,
      0.0,
      0,
      [
        [0.0, 0.0],
        [62.0, 0.0],
        [62.0, 0.28],
        [61.6, 0.32],
        [58.8, 0.32],
        [58.8, 0.64],
        [57.4, 0.64],
        [57.4, 0.96],
        [56.0, 0.96],
        [56.0, 1.28],
        [54.6, 1.28],
        [54.6, 1.60],
        [0.0, 1.60],
      ],
      72,
      colPlazaStone,
      { groundY: 0.0, aoStrength: 0.28 }
    );

    // Decorative concentric terracotta-and-stone inlay rings on exterior concourse apron
    mbAccent.addRing(0, 0.32, 0, 59.4, 60.1, 0.03, 72, colConcreteSlate, { groundY: 0.0, aoStrength: 0.16 });
    mbPlinth.addRing(0, 1.60, 0, 48.2, 54.2, 0.03, 72, colConcreteCream, { groundY: 1.6, aoStrength: 0.14 });

    // 48 Sculpted Concrete & Iron Perimeter Plaza Bollards around outer esplanade (r = 60.6 m)
    for (let b = 0; b < 48; b++) {
      const a = (TAU * b) / 48;
      // Leave wide ceremonial opening in front of South Puerta Grande (a near PI/2)
      if (Math.abs(Math.sin(a) - 1.0) < 0.04) continue;
      const bx = 60.6 * Math.cos(a);
      const bz = 60.6 * Math.sin(a);
      mbAccent.addLathe(
        bx,
        0.32,
        bz,
        [
          [0.24, 0.0],
          [0.24, 0.18],
          [0.18, 0.28],
          [0.16, 0.82],
          [0.0, 0.92],
        ],
        10,
        colConcreteSlate,
        { groundY: 0.32, aoStrength: 0.28 }
      );
      mbBronze.addRing(bx, 0.96, bz, 0.15, 0.19, 0.08, 10, colFiestaOrange, { groundY: 0.32 });
    }

    // Ceremonial Puerta Grande Forecourt Plinth & Sculpted Bronze Bull Monument at South Plaza (Z = +57.2 m)
    mbPlinth.addBox(0, 0.96, 56.4, 8.8, 1.28, 4.6, colConcreteCream, {
      skipBottom: true,
      groundY: 0.32,
      aoStrength: 0.28,
    });
    // Stepped monument pedestal & stylized charging Toro Bravo bronze sculpture
    mbAccent.addBox(0, 2.15, 57.0, 1.8, 1.10, 3.0, colConcreteSlate, { groundY: 1.6, aoStrength: 0.26 });
    mbBronze.addSphere(0, 3.18, 57.1, 0.48, 0.52, 1.05, 8, 12, colDarkIron, { groundY: 2.6, aoStrength: 0.20 });
    mbBronze.addSphere(0, 3.38, 58.05, 0.34, 0.36, 0.42, 7, 10, colDarkIron, { groundY: 2.6, aoStrength: 0.18 });
    // Swept bronze bull horns
    mbBronze.addTube(
      [
        [-0.52, 3.72, 58.32],
        [-0.32, 3.52, 58.18],
        [0.0, 3.48, 58.12],
        [0.32, 3.52, 58.18],
        [0.52, 3.72, 58.32],
      ],
      0.045,
      6,
      colAlberoGold,
      { groundY: 2.6 }
    );

    childNodes.push(scene.addNode({ name: "Circular_Concourse_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Radial_Concrete_Buttresses (36 soaring 1967 brutalist concrete radial bents)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Radial_Concrete_Buttresses");
    const mbRibs = grp.addPrimitive(matConcreteLight, "radial_36_concrete_buttresses");
    const mbStruts = grp.addPrimitive(matConcreteStruct, "radial_raker_beams_and_ties");

    for (let k = 0; k < NUM_BAYS; k++) {
      const a = (TAU * k) / NUM_BAYS;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      // Outer soaring inclined concrete buttress pier flaring from r = 46.8 m at base to r = 55.2 m at crown!
      addRadialButtressSpine(
        mbRibs,
        a,
        [
          [46.8, CONCOURSE_Y, 1.55, 0.46],
          [48.2, 6.8, 1.48, 0.44],
          [50.4, 12.6, 1.62, 0.42],
          [52.8, 18.8, 1.78, 0.40],
          [54.8, 24.6, 1.95, 0.38],
          [53.2, 26.8, 2.35, 0.38],
        ],
        colConcreteCream
      );

      // Inner inclined concrete raker beam supporting the seating bowl from r = 24.5 -> 52.4 m
      addRadialButtressSpine(
        mbStruts,
        a,
        [
          [25.0, CONCOURSE_Y, 0.95, 0.34],
          [32.5, 8.2, 0.92, 0.34],
          [40.8, 15.6, 0.98, 0.34],
          [49.8, 23.4, 1.10, 0.34],
        ],
        colConcreteSlate
      );

      // Mid-level horizontal radial tie-struts linking inner raker to outer flying buttress
      for (const [rMid, yTie, spanR] of [
        [41.5, 9.6, 11.8],
        [46.2, 16.4, 10.6],
        [50.2, 22.8, 8.4],
      ]) {
        mbStruts.addBox(rMid * ca, yTie, rMid * sa, spanR, 0.68, 0.62, colConcreteSlate, {
          yaw: -a,
          groundY: CONCOURSE_Y,
          aoStrength: 0.28,
        });
      }

      // Grounded concrete buttress pedestal shoe at r = 48.2 m
      mbStruts.addBox(48.0 * ca, CONCOURSE_Y + 0.45, 48.0 * sa, 3.8, 0.90, 1.28, colConcreteSlate, {
        yaw: -a,
        skipBottom: true,
        groundY: CONCOURSE_Y,
        aoStrength: 0.34,
      });
    }

    childNodes.push(scene.addNode({ name: "Radial_Concrete_Buttresses", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Cantilevered_Upper_Ring (Exterior ring galleries, brise-soleil & railings)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cantilevered_Upper_Ring");
    const mbRing = grp.addPrimitive(matConcreteLight, "cantilevered_concourse_slabs");
    const mbRail = grp.addPrimitive(matIronDark, "upper_gallery_guardrails");
    const mbBanner = grp.addPrimitive(matCallejonRed, "festival_frieze_bands");

    // Level 2 Tendido Concourse Ring Slab & Parapet (Y = 9.40 .. 11.15 m, r = 41.5 .. 49.6 m)
    mbRing.addLathe(
      0,
      9.40,
      0,
      [
        [41.5, 0.0],
        [49.6, 0.0],
        [49.8, 0.42],
        [49.8, 1.48],
        [49.35, 1.48],
        [49.35, 0.46],
        [41.5, 0.46],
        [41.5, 0.0],
      ],
      72,
      colConcreteCream,
      { groundY: 8.0, aoStrength: 0.24 }
    );

    // Level 3 Grand Cantilevered Andanada Concourse Ring (Y = 16.20 .. 18.20 m, r = 44.5 .. 52.8 m)
    mbRing.addLathe(
      0,
      16.20,
      0,
      [
        [44.5, 0.0],
        [52.6, 0.0],
        [53.0, 0.48],
        [53.0, 1.72],
        [52.5, 1.72],
        [52.5, 0.54],
        [44.5, 0.54],
        [44.5, 0.0],
      ],
      72,
      colConcreteCream,
      { groundY: 14.0, aoStrength: 0.22 }
    );

    // Upper Crown Promenade & Brise-Soleil Fascia Band (Y = 22.60 .. 25.40 m, r = 48.2 .. 55.2 m)
    mbRing.addLathe(
      0,
      22.60,
      0,
      [
        [48.2, 0.0],
        [54.8, 0.0],
        [55.3, 0.55],
        [55.3, 2.45],
        [54.7, 2.45],
        [54.7, 0.60],
        [48.2, 0.60],
        [48.2, 0.0],
      ],
      72,
      shadeColor(colConcreteCream, 1.03),
      { groundY: 20.0, aoStrength: 0.18 }
    );

    // Crimson-terracotta Monumental Frieze Accent Ribbons circling the cantilevered parapets
    mbBanner.addRing(0, 10.15, 0, 49.75, 49.90, 0.42, 72, colBarreraRed, { groundY: 9.0, aoStrength: 0.16 });
    mbBanner.addRing(0, 17.05, 0, 52.95, 53.12, 0.48, 72, colBarreraRed, { groundY: 16.0, aoStrength: 0.16 });
    mbBanner.addRing(0, 23.65, 0, 55.25, 55.42, 0.58, 72, colBarreraRed, { groundY: 22.0, aoStrength: 0.14 });

    // Wrought-iron safety top-rails above all 3 cantilevered exterior concourse parapets
    for (const [rRail, yRail] of [
      [49.6, 11.18],
      [52.8, 18.22],
      [55.0, 25.35],
    ]) {
      mbRail.addRing(0, yRail, 0, rRail - 0.05, rRail + 0.05, 0.08, 72, colDarkIron, {
        groundY: yRail - 1.0,
        aoStrength: 0.12,
      });
    }

    childNodes.push(scene.addNode({ name: "Cantilevered_Upper_Ring", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Stepped_Circular_Seating_Bowl (38 concentric tiers, aisles & vomitorios)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stepped_Circular_Seating_Bowl");
    const mbBowl = grp.addPrimitive(matConcreteStruct, "concentric_seating_gradas");
    const mbAisles = grp.addPrimitive(matConcreteLight, "radial_stair_aisles_and_vomitorios");
    const mbTrim = grp.addPrimitive(matCallejonRed, "palco_dividers_and_Rails");

    // Build continuous multi-tier stepped circular seating bowl via high-precision 72-seg addLathe
    // Running radially outward from Contrabarrera (r = 22.8, Y = 3.25) up to Andanada rim (r = 49.4, Y = 24.40)
    const bowlProfile = [[22.80, 1.60], [22.80, 3.25]];
    let curR = 22.80;
    let curY = 3.25;

    // Zone 1: Tendidos Bajos (13 tiers)
    for (let i = 0; i < 13; i++) {
      bowlProfile.push([curR + 0.64, curY]);
      bowlProfile.push([curR + 0.64, curY + 0.46]);
      curR += 0.64;
      curY += 0.46;
    }
    // Mid-bowl circulation walkway (Pasillo de Tendidos)
    bowlProfile.push([curR + 1.30, curY]);
    bowlProfile.push([curR + 1.30, curY + 0.75]);
    curR += 1.30;
    curY += 0.75;

    // Zone 2: Tendidos Altos (13 tiers)
    for (let i = 0; i < 13; i++) {
      bowlProfile.push([curR + 0.66, curY]);
      bowlProfile.push([curR + 0.66, curY + 0.52]);
      curR += 0.66;
      curY += 0.52;
    }
    // Upper Palcos walkway & parapet riser
    bowlProfile.push([curR + 1.40, curY]);
    bowlProfile.push([curR + 1.40, curY + 1.05]);
    curR += 1.40;
    curY += 1.05;

    // Zone 3: Andanadas / Gradas Superiores (10 tiers reaching r = 49.1, Y = 24.30 m)
    for (let i = 0; i < 10; i++) {
      bowlProfile.push([curR + 0.63, curY]);
      bowlProfile.push([curR + 0.63, curY + 0.55]);
      curR += 0.63;
      curY += 0.55;
    }
    // Upper back wall closure down to upper cantilevered ring slab
    bowlProfile.push([curR + 0.70, curY]);
    bowlProfile.push([curR + 0.70, 22.80]);

    mbBowl.addLathe(0, 0.0, 0, bowlProfile, 72, shadeColor(colConcreteCream, 0.92), {
      groundY: 3.0,
      aoStrength: 0.30,
    });

    // Warm golden Sol / Sombra tier divider rings & crimson Palco parapet bands inside bowl
    mbTrim.addRing(0, 9.24, 0, 31.1, 31.35, 0.42, 72, colBarreraRed, { groundY: 8.0, aoStrength: 0.18 });
    mbTrim.addRing(0, 17.80, 0, 41.1, 41.38, 0.55, 72, colBarreraRed, { groundY: 16.0, aoStrength: 0.18 });

    // 18 Radial Stepped Concrete Stair Aisles + 18 Vomitory Entry Hoods around the bowl
    for (let k = 0; k < 18; k++) {
      const a = (TAU * k) / 18 + Math.PI / 36;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      // Sloped radial stair spine ribbon
      addRadialButtressSpine(
        mbAisles,
        a,
        [
          [23.2, 3.35, 0.35, 0.58],
          [31.2, 9.35, 0.35, 0.62],
          [40.8, 17.15, 0.35, 0.66],
          [49.0, 24.45, 0.35, 0.70],
        ],
        shadeColor(colAlberoGold, 0.92)
      );

      // Vomitory tunnel portal framing hood at mid-bowl concourse (r = 33.4 m, Y = 10.6 m)
      mbAisles.addBox(33.4 * ca, 11.2, 33.4 * sa, 2.2, 1.85, 2.1, colConcreteCream, {
        yaw: -a,
        groundY: 9.0,
        aoStrength: 0.24,
      });
      mbBowl.addBox(32.5 * ca, 10.95, 32.5 * sa, 0.6, 1.40, 1.55, shadeColor(colDarkIron, 0.55), {
        yaw: -a,
        groundY: 9.0,
        aoStrength: 0.38,
      });
    }

    childNodes.push(scene.addNode({ name: "Stepped_Circular_Seating_Bowl", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Sand_Ruedo_And_Red_Callejon (40 m golden albero arena, barrera & burladeros)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sand_Ruedo_And_Red_Callejon");
    const mbSand = grp.addPrimitive(matAlberoSand, "golden_albero_ruedo_sand");
    const mbRed = grp.addPrimitive(matCallejonRed, "crimson_barrera_and_burladeros");
    const mbWhite = grp.addPrimitive(matConcreteLight, "chalk_tercios_and_tablas_trim");

    // Golden Albero Sand Ruedo Disc (r = 20.0 m -> 40 m diameter, Y = 1.60 .. 1.66 m)
    mbSand.addCylinder(0, CONCOURSE_Y, 0, 22.85, 22.85, 0.06, 64, colAlberoGold, {
      capBottom: false,
      groundY: CONCOURSE_Y,
      aoStrength: 0.08,
    });

    // Traditional White Chalk Picador Tercios Circles at r = 7.0 m and r = 14.0 m
    mbWhite.addRing(0, 1.662, 0, 6.92, 7.08, 0.012, 56, colChalkLine, { groundY: 1.66, aoStrength: 0.02 });
    mbWhite.addRing(0, 1.662, 0, 13.92, 14.08, 0.012, 64, colChalkLine, { groundY: 1.66, aoStrength: 0.02 });

    // Crimson Wooden Inner Barrier (Barrera, r = 20.00 .. 20.24 m, height 1.42 m -> Y = 1.66 .. 3.08 m)
    mbRed.addRing(0, 1.66, 0, 20.00, 20.24, 1.34, 64, colBarreraRed, { groundY: 1.66, aoStrength: 0.24 });
    // White wooden top coping rail (Tablas superior) & white inner footboard (Estribo)
    mbWhite.addRing(0, 3.00, 0, 19.96, 20.28, 0.09, 64, colChalkLine, { groundY: 1.66, aoStrength: 0.10 });
    mbWhite.addRing(0, 2.04, 0, 19.82, 20.01, 0.07, 64, colChalkLine, { groundY: 1.66, aoStrength: 0.16 });

    // Callejon Service Alley Paved Floor (r = 20.24 .. 22.40 m) & Crimson Contrabarrera Wall (r = 22.40 .. 22.82 m)
    mbWhite.addRing(0, 1.66, 0, 20.24, 22.42, 0.03, 64, shadeColor(colConcreteSlate, 1.10), {
      groundY: 1.66,
      aoStrength: 0.22,
    });
    mbRed.addRing(0, 1.66, 0, 22.40, 22.82, 1.68, 64, shadeColor(colBarreraRed, 0.90), {
      groundY: 1.66,
      aoStrength: 0.26,
    });
    mbWhite.addRing(0, 3.34, 0, 22.36, 22.86, 0.10, 64, colChalkLine, { groundY: 1.66, aoStrength: 0.12 });

    // 6 Authentic Matador Refuge Shields (Burladeros) around the Ruedo perimeter (r = 19.35 m)
    for (let b = 0; b < 6; b++) {
      const a = (TAU * b) / 6 + Math.PI / 6;
      const bx = 19.38 * Math.cos(a);
      const bz = 19.38 * Math.sin(a);
      mbRed.addBox(bx, 2.34, bz, 0.18, 1.36, 2.35, colBarreraRed, {
        yaw: -a,
        skipBottom: true,
        groundY: 1.66,
        aoStrength: 0.22,
      });
      mbWhite.addBox(bx, 3.06, bz, 0.22, 0.09, 2.40, colChalkLine, {
        yaw: -a,
        groundY: 1.66,
        aoStrength: 0.10,
      });
      // White vertical target emblem painted on center of each burladero
      mbWhite.addBox(19.27 * Math.cos(a), 2.36, 19.27 * Math.sin(a), 0.04, 0.86, 0.36, colChalkLine, {
        yaw: -a,
        groundY: 1.66,
        aoStrength: 0.12,
      });
    }

    // 4 Cardinal Monumental Crimson Double-Leaf Arena Gates (Toriles, Cuadrillas, Arrastre, Puerta Grande)
    for (let g = 0; g < 4; g++) {
      const a = (TAU * g) / 4;
      const gx = 21.3 * Math.cos(a);
      const gz = 21.3 * Math.sin(a);
      mbRed.addBox(gx, 2.60, gz, 2.9, 1.88, 3.2, shadeColor(colBarreraRed, 1.05), {
        yaw: -a,
        skipBottom: true,
        groundY: 1.66,
        aoStrength: 0.24,
      });
      mbWhite.addBox(gx, 3.58, gz, 3.0, 0.14, 3.4, colConcreteCream, {
        yaw: -a,
        groundY: 1.66,
        aoStrength: 0.14,
      });
    }

    childNodes.push(scene.addNode({ name: "Sand_Ruedo_And_Red_Callejon", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Arched_Ticket_Portals (36 perimeter arched gates, iron grilles & Puerta Grande)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Arched_Ticket_Portals");
    const mbPortal = grp.addPrimitive(matConcreteLight, "arched_perimeter_ticket_portals");
    const mbIron = grp.addPrimitive(matIronDark, "portal_wrought_iron_gates");
    const mbSign = grp.addPrimitive(matCallejonRed, "puerta_grande_signage");

    const rPortal = 46.2;
    const bayChord = (TAU * rPortal) / NUM_BAYS; // ~8.06 m chord per bay

    for (let k = 0; k < NUM_BAYS; k++) {
      // Bay center sits halfway between radial buttresses k and k+1
      const a = ((k + 0.5) * TAU) / NUM_BAYS;
      const px = rPortal * Math.cos(a);
      const pz = rPortal * Math.sin(a);
      // Tangent orientation so addArch local X runs tangentially around the circle
      const yaw = Math.PI * 0.5 - a;
      const isPuertaGrande = Math.sin(a) > 0.985; // South main triumphal entrance

      const archH = isPuertaGrande ? 7.45 : 6.15;
      const archW = bayChord - 0.95;

      mbPortal.addArch(px, CONCOURSE_Y, pz, archW, archH, 0.82, 0.72, 12, colConcreteCream, {
        yaw,
        spandrel: true,
        keystone: true,
        groundY: CONCOURSE_Y,
        aoStrength: 0.28,
      });

      // Recessed dark concourse shadow backdrop & wrought-iron ticket grille bars inside each arch
      const rx = (rPortal - 0.65) * Math.cos(a);
      const rz = (rPortal - 0.65) * Math.sin(a);
      mbIron.addBox(rx, CONCOURSE_Y + 2.45, rz, archW - 1.3, 4.9, 0.12, shadeColor(colDarkIron, 0.65), {
        yaw,
        skipBottom: true,
        groundY: CONCOURSE_Y,
        aoStrength: 0.36,
      });

      // Wrought-iron gate transom & 5 vertical iron spear bars per portal
      mbIron.addBox(px, CONCOURSE_Y + 3.45, pz, archW - 1.35, 0.12, 0.14, colDarkIron, {
        yaw,
        groundY: CONCOURSE_Y,
      });
      for (let b = -2; b <= 2; b++) {
        const tangOff = b * 0.95;
        const bx = px - tangOff * Math.sin(a);
        const bz = pz + tangOff * Math.cos(a);
        mbIron.addCylinder(bx, CONCOURSE_Y, bz, 0.045, 0.042, 4.4, 5, colDarkIron, {
          capBottom: false,
          groundY: CONCOURSE_Y,
          aoStrength: 0.26,
        });
      }

      if (isPuertaGrande) {
        // Projecting Monumental Marquee & Crimson-Gold "PLAZA NUEVO PROGRESO" Frieze Board
        const mx = (rPortal + 2.2) * Math.cos(a);
        const mz = (rPortal + 2.2) * Math.sin(a);
        mbPortal.addBox(mx, CONCOURSE_Y + 7.65, mz, archW + 3.4, 0.95, 3.8, colConcreteCream, {
          yaw,
          groundY: 6.0,
          aoStrength: 0.18,
        });
        mbSign.addBox(
          (rPortal + 4.15) * Math.cos(a),
          CONCOURSE_Y + 7.68,
          (rPortal + 4.15) * Math.sin(a),
          archW + 2.6,
          0.66,
          0.16,
          colBarreraRed,
          { yaw, groundY: 6.0, aoStrength: 0.14 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Arched_Ticket_Portals", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. VIP_Box_Roof_Crown (Cantilevered circular folded-plate canopy & Palco de Juez)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("VIP_Box_Roof_Crown");
    const mbCrown = grp.addPrimitive(matConcreteLight, "cantilevered_roof_canopy_shell");
    const mbRibs = grp.addPrimitive(matConcreteStruct, "radial_canopy_cantilever_beams");
    const mbGlass = grp.addPrimitive(matWarmGlass, "vip_palcos_glazing");

    // Enclosed Glazed VIP Palcos Ring under the Roof Canopy (r = 50.2 .. 52.8 m, Y = 23.8 .. 26.5 m)
    mbGlass.addRing(0, 24.1, 0, 50.8, 52.2, 2.35, 72, colConcreteSlate, { groundY: 23.0, aoStrength: 0.16 });

    // Sweeping Cantilevered Concrete Roof Shell overhanging inward over Andanadas & VIP Palcos (r = 41.2 .. 55.8 m, Y = 26.4 .. 28.5 m)
    mbCrown.addLathe(
      0,
      26.40,
      0,
      [
        [41.2, 0.72],
        [47.5, 0.24],
        [53.5, 0.0],
        [55.8, 0.35],
        [55.8, 0.86],
        [53.2, 1.48],
        [47.0, 1.24],
        [41.2, 0.98],
        [41.2, 0.72],
      ],
      72,
      colConcreteCream,
      { groundY: 25.0, aoStrength: 0.16 }
    );

    // 36 Tapered Radial Folded-Plate Canopy Cantilever Beams underneath & atop the roof ring
    for (let k = 0; k < NUM_BAYS; k++) {
      const a = (TAU * k) / NUM_BAYS;
      addRadialButtressSpine(
        mbRibs,
        a,
        [
          [55.4, 26.65, 0.55, 0.34],
          [48.5, 26.75, 0.48, 0.28],
          [41.4, 27.18, 0.28, 0.22],
        ],
        colConcreteSlate
      );
    }

    // Presidential Authority Box & Arena Clock Turret Pavilion (Palco de la Autoridad) on Sombra West Crown (X = -49.5, Z = 0)
    mbCrown.addBox(-50.2, 28.55, 0, 6.8, 2.20, 12.4, colConcreteCream, { groundY: 26.0, aoStrength: 0.16 });
    mbGlass.addBox(-48.2, 28.45, 0, 3.2, 1.65, 11.2, colDarkIron, { groundY: 26.0, aoStrength: 0.14 });
    // Arena clock medallion facing the Ruedo
    mbCrown.addCylinder(-46.5, 28.85, 0, 0.95, 0.95, 0.22, 20, colChalkLine, { groundY: 26.0 });

    childNodes.push(scene.addNode({ name: "VIP_Box_Roof_Crown", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Perimeter_Ring_Floodlights (12 stadium light towers reaching Y = 31.88 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Perimeter_Ring_Floodlights");
    const mbSteel = grp.addPrimitive(matIronDark, "floodlight_masts_and_racks");
    const mbGlow = grp.addPrimitive(matFloodGlow, "warm_halogen_arena_floodlights");

    const numTowers = 12;
    const rTower = 53.2;

    for (let t = 0; t < numTowers; t++) {
      // Aligned directly atop every 3rd concrete radial buttress!
      const a = (TAU * (t * 3)) / NUM_BAYS;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const tx = rTower * ca;
      const tz = rTower * sa;
      const yaw = Math.PI * 0.5 - a;

      // Twin inclined lattice steel mast legs rising from roof crown Y = 27.60 m to Y = 31.65 m
      for (const sOff of [-1.1, 1.1]) {
        const lx0 = tx - sOff * sa;
        const lz0 = tz + sOff * ca;
        const lx1 = (rTower - 1.1) * ca - sOff * 0.85 * sa;
        const lz1 = (rTower - 1.1) * sa + sOff * 0.85 * ca;
        mbSteel.addTube(
          [
            [lx0, 27.55, lz0],
            [(lx0 + lx1) * 0.5, 29.60, (lz0 + lz1) * 0.5],
            [lx1, 31.55, lz1],
          ],
          0.14,
          7,
          colDarkIron,
          { groundY: 27.0, aoStrength: 0.16 }
        );
      }

      // 2-Row Floodlight Cross-Arm Rack at Y = 30.65 m and Y = 31.55 m (maxY reaches ~31.90 m!)
      const fx = (rTower - 1.15) * ca;
      const fz = (rTower - 1.15) * sa;
      for (const rackY of [30.65, 31.52]) {
        mbSteel.addBox(fx, rackY, fz, 3.8, 0.14, 0.22, colDarkIron, { yaw, groundY: 27.0 });
        // 5 Individual Floodlight Projector Housings & Warm Amber-Orange Halogen Lenses per row (10 per tower!)
        for (let p = -2; p <= 2; p++) {
          const tang = p * 0.76;
          const px = fx - tang * sa;
          const pz = fz + tang * ca;
          mbSteel.addBox(px, rackY + 0.18, pz, 0.54, 0.36, 0.28, colDarkIron, { yaw, groundY: 27.0 });
          mbGlow.addBox(
            px - 0.13 * ca,
            rackY + 0.17,
            pz - 0.13 * sa,
            0.46,
            0.28,
            0.06,
            p % 2 === 0 ? colFiestaOrange : colAlberoGold,
            { yaw, groundY: 27.0, aoStrength: 0.02 }
          );
        }
      }
    }

    // Continuous Warm Evening Architectural Ring Wash under Canopy Rim & Portal Concourse
    mbGlow.addRing(0, 27.10, 0, 41.35, 41.55, 0.08, 72, colAlberoGold, { groundY: 26.0, aoStrength: 0.02 });
    mbGlow.addRing(0, 8.95, 0, 46.8, 47.0, 0.08, 72, colFiestaOrange, { groundY: 8.0, aoStrength: 0.02 });

    childNodes.push(scene.addNode({ name: "Perimeter_Ring_Floodlights", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 9. Root Node (NuevoProgreso_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "NuevoProgreso_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_L38.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: clampOffset(entry.catedralOffsetM),
    yawDeg: entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L38:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildL38();
