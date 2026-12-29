#!/usr/bin/env node
/**
 * Wave-3 Props Shard Builder: P18 — Pack Fuentes y Espejos de Agua Tapatios
 * Curated Guadalajara Plaza Water-Feature Archetypes (Strict Zero-Blue Edition)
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
const entry = (queueData.shards || []).find((s) => s.id === "P18");
if (!entry) {
  throw new Error("Shard P18 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared 3D beveled stone paver grid (8 vertices, 10 triangles per slab)
 * for crisp architectural joint relief with compact binary size.
 */
function addBeveledPaverGrid(mb, x0, x1, z0, z1, yBase, nx, nz, colA, colB, bevelH = 0.016, gap = 0.016) {
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const bev = 0.025;

  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const cx = x0 + (ix + 0.5) * dx;
      const cz = z0 + (iz + 0.5) * dz;
      const hx0 = Math.max(0.05, dx * 0.5 - gap);
      const hz0 = Math.max(0.05, dz * 0.5 - gap);
      const hx1 = Math.max(0.03, hx0 - bev);
      const hz1 = Math.max(0.03, hz0 - bev);

      const checker = (ix + iz) % 2 === 0;
      const hash = Math.sin(ix * 23.17 + iz * 51.83) * 43758.5453;
      const jitter = 0.94 + 0.12 * (hash - Math.floor(hash));
      const topCol = shadeColor(checker ? colA : colB, jitter);
      const sideCol = shadeColor(topCol, 0.78);

      const s = mb.vertexCount;
      mb.addVertex(cx - hx0, yBase, cz + hz0, -0.35, 0.86, 0.35, 0, 1, sideCol);
      mb.addVertex(cx + hx0, yBase, cz + hz0, 0.35, 0.86, 0.35, 1, 1, sideCol);
      mb.addVertex(cx + hx0, yBase, cz - hz0, 0.35, 0.86, -0.35, 1, 0, sideCol);
      mb.addVertex(cx - hx0, yBase, cz - hz0, -0.35, 0.86, -0.35, 0, 0, sideCol);

      mb.addVertex(cx - hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.08, 0.92, topCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.92, 0.92, topCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.92, 0.08, topCol);
      mb.addVertex(cx - hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.08, 0.08, topCol);

      mb.addQuad(s + 0, s + 1, s + 5, s + 4);
      mb.addQuad(s + 1, s + 2, s + 6, s + 5);
      mb.addQuad(s + 2, s + 3, s + 7, s + 6);
      mb.addQuad(s + 3, s + 0, s + 4, s + 7);
      mb.addQuad(s + 4, s + 5, s + 6, s + 7);
    }
  }
}

/**
 * Half-ring / semicircular carved stone trough wall around (cx, y0, cz) opening toward -Z (back at z = cz),
 * sweeping angle from 0 to PI (+Z front bulge).
 */
function addSemicircularTrough(mb, cx, y0, cz, rInner, rOuter, height, segs, rgba) {
  const n = Math.max(8, segs);
  const topCol = shadeColor(rgba, 1.04);
  const inCol = shadeColor(rgba, 0.84);
  const outCol = rgba;

  for (let i = 0; i < n; i++) {
    const a0 = (Math.PI * i) / n;
    const a1 = (Math.PI * (i + 1)) / n;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const o0B = [cx + rOuter * c0, y0, cz - rOuter * s0];
    const o1B = [cx + rOuter * c1, y0, cz - rOuter * s1];
    const o0T = [cx + rOuter * c0, y0 + height, cz - rOuter * s0];
    const o1T = [cx + rOuter * c1, y0 + height, cz - rOuter * s1];

    const i0B = [cx + rInner * c0, y0, cz - rInner * s0];
    const i1B = [cx + rInner * c1, y0, cz - rInner * s1];
    const i0T = [cx + rInner * c0, y0 + height, cz - rInner * s0];
    const i1T = [cx + rInner * c1, y0 + height, cz - rInner * s1];

    // Outer curved wall, inner curved wall, and top coping rim
    mb.addFlatQuad(o0B, o1B, o1T, o0T, outCol, { groundY: y0, aoStrength: 0.28 });
    mb.addFlatQuad(i1B, i0B, i0T, i1T, inCol, { groundY: y0, aoStrength: 0.34 });
    mb.addFlatQuad(i0T, i1T, o1T, o0T, topCol, { groundY: y0, aoStrength: 0.16 });
  }
}

function buildP18() {
  const scene = new GltfSceneBuilder("P18_Pack_Fuentes_Espejos_Agua_Tapatios");

  // STRICT ZERO-BLUE Linear PBR Materials (Cantera, Travertine, Basalt, Bronze, Jade-Patina, Warm Amber)
  const matCanteraCream = scene.addMaterial("Cantera_Dorada_Fina", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Ocre", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matBasaltTravertine = scene.addMaterial("Basalto_Travertino_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
  });
  const matBronzeGold = scene.addMaterial("Bronce_Fundido_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.28,
  });
  const matJadePatina = scene.addMaterial("Patina_Jade_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.56,
    roughnessFactor: 0.40,
  });
  const matWaterJadeMirror = scene.addMaterial("Espejo_Agua_Jade_Ambar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.34,
    roughnessFactor: 0.09,
  });
  const matWaterPlume = scene.addMaterial("Pluma_Agua_Ambar_Dorada", {
    baseColorFactor: [1, 0.94, 0.82, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.16,
    emissiveFactor: [0.16, 0.11, 0.04],
  });
  const matAmberUplight = scene.addMaterial("Luminaria_Sumergida_Ambar", {
    baseColorFactor: [1, 0.88, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.60, 0.14],
  });

  // Strict Zero-Blue Palette from WORK_QUEUE.json (#DFC5A2, #B8936C, #5A524A, #2D6A4F, #E6B462, #FFB74D)
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraOchre = hexToLinear("#B8936C");
  const colWarmBasalt = hexToLinear("#5A524A");
  const colJadePatina = hexToLinear("#2D6A4F");
  const colGoldBronze = hexToLinear("#E6B462");
  const colAmber = hexToLinear("#FFB74D");

  const colDarkBronze = shadeColor(colCanteraOchre, 0.52);
  const colJadeWater = shadeColor(colJadePatina, 0.82);
  const colGoldenFroth = shadeColor(colCanteraLight, 1.12);
  const colAmberSpray = shadeColor(colAmber, 1.04);

  // Archetype quadrant centers across 20 x 16 m exhibition deck
  const Q1_NW = [-5.0, -3.85]; // Octagonal Baroque Three-Tier Fountain
  const Q2_NE = [5.0, -3.85]; // Contemporary Flush Dancing-Jet Mirror Deck
  const Q3_SW = [-5.0, 3.95]; // Colonial Wall-Mounted Lion-Spout Pilon
  const Q4_SE = [5.0, 3.95]; // Stepped Travertine Reflecting Cascade
  const BASE_Y = 0.24;

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Cantera_Exhibition_Base (20 x 16 m grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cantera_Exhibition_Base");
    const mbBase = grp.addPrimitive(matCanteraCarved, "exhibition_plinth_slab");
    const mbTrim = grp.addPrimitive(matCanteraCream, "exhibition_cornice_and_walkways");
    const mbBronze = grp.addPrimitive(matBronzeGold, "specimen_plaques_and_bollards");
    const mbJade = grp.addPrimitive(matJadePatina, "plaque_jade_inlays");

    // Grounded 19.6 x 15.6 m plinth core + molded wrap cornice reaching exact 20.0 x 16.0 m (minY = 0.0000 m)
    mbBase.addBox(0, 0.12, 0, 19.56, 0.24, 15.56, colCanteraOchre, { groundY: 0.0, aoStrength: 0.25 });
    mbTrim.addCorniceProfile(0, 0.0, 0, 19.56, 0.22, null, colCanteraLight, {
      wrapRect: [19.56, 15.56],
      height: 0.24,
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Sculpted 3D Beveled Cantera Paver Walkways forming cruciform exhibition promenade
    addBeveledPaverGrid(mbTrim, -1.25, 1.25, -7.55, 7.55, BASE_Y, 4, 22, colCanteraLight, colCanteraOchre, 0.015);
    addBeveledPaverGrid(mbTrim, -9.45, -1.30, -0.85, 0.85, BASE_Y, 12, 3, colCanteraLight, colCanteraOchre, 0.015);
    addBeveledPaverGrid(mbTrim, 1.30, 9.45, -0.85, 0.85, BASE_Y, 12, 3, colCanteraLight, colCanteraOchre, 0.015);

    // 4 Quadrant Carved Cantera Stone Coursing Courts (11 x 9 beveled pavers each)
    for (const [qx, qz] of [Q1_NW, Q2_NE, Q3_SW, Q4_SE]) {
      addBeveledPaverGrid(
        mbTrim,
        qx - 3.65,
        qx + 3.65,
        qz - 2.95,
        qz + 2.95,
        BASE_Y,
        11,
        9,
        shadeColor(colCanteraLight, 0.98),
        shadeColor(colCanteraOchre, 1.04),
        0.014,
        0.015
      );
    }

    // 8 Carved Corner & Axial Cantera-and-Bronze Perimeter Bollards
    const bollardPts = [
      [-9.35, -7.35],
      [9.35, -7.35],
      [-9.35, 7.35],
      [9.35, 7.35],
      [0.0, -7.45],
      [0.0, 7.45],
      [-9.45, 0.0],
      [9.45, 0.0],
    ];
    for (const [bx, bz] of bollardPts) {
      mbTrim.addLathe(
        bx,
        BASE_Y,
        bz,
        [
          [0.22, 0.0],
          [0.22, 0.14],
          [0.16, 0.24],
          [0.14, 0.68],
          [0.19, 0.76],
          [0.12, 0.82],
        ],
        12,
        colCanteraLight,
        { groundY: BASE_Y, aoStrength: 0.28 }
      );
      mbBronze.addSphere(bx, BASE_Y + 0.92, bz, 0.11, 0.11, 0.11, 7, 10, colGoldBronze, {
        groundY: BASE_Y,
        aoStrength: 0.15,
      });
    }

    // 4 Bronze & Jade-Patina Museum Exhibition Pedestal Plaques along central promenade
    const plaqueCoords = [
      [-1.55, -1.15, 0.6],
      [1.55, -1.15, -0.6],
      [-1.55, 1.15, 2.5],
      [1.55, 1.15, -2.5],
    ];
    for (const [px, pz, yaw] of plaqueCoords) {
      mbBronze.addCylinder(px, BASE_Y, pz, 0.12, 0.09, 0.72, 10, colDarkBronze, {
        capBottom: false,
        groundY: BASE_Y,
        aoStrength: 0.26,
      });
      mbJade.addBox(px, BASE_Y + 0.75, pz, 0.56, 0.06, 0.38, colJadePatina, {
        yaw,
        groundY: BASE_Y,
        aoStrength: 0.18,
      });
      mbBronze.addBox(px, BASE_Y + 0.785, pz, 0.48, 0.02, 0.30, colGoldBronze, {
        yaw,
        groundY: BASE_Y,
        aoStrength: 0.12,
      });
    }

    childNodes.push(scene.addNode({ name: "Cantera_Exhibition_Base", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Octagonal_ThreeTier_Fountain (Quadrant NW: -5.0, -3.85, height up to Y = 5.15 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Octagonal_ThreeTier_Fountain");
    const mbStone = grp.addPrimitive(matCanteraCream, "octagonal_baroque_cantera");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "octagonal_steps_and_scrolls");
    const mbJade = grp.addPrimitive(matJadePatina, "tier_jade_patina_accents");
    const mbWater = grp.addPrimitive(matWaterJadeMirror, "octagonal_basin_water");

    const [fx, fz] = Q1_NW;
    const octPhase = Math.PI / 8;

    // 2-Step Octagonal Plinth Base (segs = 8, r = 3.32 -> 2.86 m, Y = 0.24 .. 0.56 m)
    mbCarved.addLathe(
      fx,
      BASE_Y,
      fz,
      [
        [3.32, 0.0],
        [3.32, 0.15],
        [3.04, 0.16],
        [3.04, 0.31],
        [2.80, 0.32],
        [0.0, 0.32],
      ],
      8,
      colCanteraOchre,
      { phase: octPhase, groundY: BASE_Y, aoStrength: 0.32 }
    );

    // Sculpted Octagonal Main Basin Wall with Molded Baroque Cyma Coping (Y = 0.56 .. 1.28 m)
    mbStone.addLathe(
      fx,
      BASE_Y + 0.32,
      fz,
      [
        [2.32, 0.0],
        [2.82, 0.0],
        [2.86, 0.12],
        [2.72, 0.22],
        [2.72, 0.54],
        [2.90, 0.64],
        [2.92, 0.72],
        [2.30, 0.72],
        [2.30, 0.14],
        [0.0, 0.14],
      ],
      8,
      colCanteraLight,
      { phase: octPhase, groundY: BASE_Y + 0.32, aoStrength: 0.28 }
    );

    // 8 Carved Corner Pilaster Buttresses & Sphere Finials at the 8 Octagonal Vertices
    for (let k = 0; k < 8; k++) {
      const a = octPhase + (TAU * k) / 8;
      const vx = fx + 2.84 * Math.cos(a);
      const vz = fz + 2.84 * Math.sin(a);
      mbCarved.addBox(vx, BASE_Y + 0.68, vz, 0.36, 0.72, 0.36, colCanteraOchre, {
        yaw: -a,
        groundY: BASE_Y + 0.32,
        aoStrength: 0.28,
      });
      mbStone.addSphere(vx, BASE_Y + 1.15, vz, 0.13, 0.13, 0.13, 7, 10, colCanteraLight, {
        groundY: BASE_Y + 0.32,
        aoStrength: 0.18,
      });
    }

    // Main Octagonal Basin Jade-Patina Reflecting Water Surface (Y = 1.16 m)
    mbWater.addCylinder(fx, BASE_Y + 0.88, fz, 2.34, 2.34, 0.04, 8, colJadeWater, {
      phase: octPhase,
      capBottom: false,
      groundY: BASE_Y + 0.88,
      aoStrength: 0.06,
    });

    // Lower Baroque Pedestal + Fluted Drum + 4 Carved Volute Buttresses (Y = 0.70 .. 2.18 m)
    mbStone.addLathe(
      fx,
      BASE_Y + 0.46,
      fz,
      [
        [1.08, 0.0],
        [1.08, 0.24],
        [0.86, 0.38],
        [0.76, 0.52],
      ],
      16,
      colCanteraOchre,
      { groundY: BASE_Y + 0.46, aoStrength: 0.28 }
    );
    mbStone.addCylinder(fx, BASE_Y + 0.98, fz, 0.68, 0.58, 0.96, 24, colCanteraLight, {
      flutes: 12,
      fluteDepth: 0.085,
      rings: 3,
      capBottom: false,
      capTop: false,
      groundY: BASE_Y + 0.8,
      aoStrength: 0.26,
    });
    for (let v = 0; v < 4; v++) {
      const a = (TAU * v) / 4 + Math.PI / 4;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const scrollPts = [];
      for (let s = 0; s <= 8; s++) {
        const t = s / 8;
        const r = 0.98 - 0.36 * t + 0.12 * Math.sin(t * TAU);
        const y = BASE_Y + 0.82 + 1.05 * t;
        scrollPts.push([fx + r * ca, y, fz + r * sa]);
      }
      mbCarved.addTube(scrollPts, 0.095, 7, colCanteraOchre, { groundY: BASE_Y + 0.7, aoStrength: 0.22 });
    }

    // TIER 1 SCALLOPED BAROQUE BOWL (r = 1.62 m, Y = 2.18 .. 2.70 m)
    mbStone.addLathe(
      fx,
      2.18,
      fz,
      [
        [0.58, 0.0],
        [0.82, 0.10],
        [1.26, 0.24],
        [1.56, 0.40],
        [1.64, 0.48],
        [1.62, 0.54],
        [1.42, 0.54],
        [1.36, 0.36],
        [0.48, 0.34],
      ],
      28,
      colCanteraLight,
      { groundY: 2.0, aoStrength: 0.22 }
    );
    // 16 Radial Carved Baroque Gadroon Ribs underneath Tier 1 Bowl
    for (let g = 0; g < 16; g++) {
      const a = (TAU * g) / 16;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mbCarved.addTube(
        [
          [fx + 0.62 * ca, 2.22, fz + 0.62 * sa],
          [fx + 1.12 * ca, 2.36, fz + 1.12 * sa],
          [fx + 1.54 * ca, 2.58, fz + 1.54 * sa],
        ],
        0.055,
        6,
        colCanteraOchre,
        { groundY: 2.0, aoStrength: 0.22 }
      );
    }
    mbWater.addCylinder(fx, 2.60, fz, 1.40, 1.40, 0.04, 24, colJadeWater, {
      capBottom: false,
      groundY: 2.5,
      aoStrength: 0.06,
    });

    // Middle Fluted Baluster Shaft (Y = 2.56 .. 3.56 m)
    mbStone.addCylinder(fx, 2.56, fz, 0.46, 0.38, 1.00, 20, colCanteraLight, {
      flutes: 10,
      fluteDepth: 0.08,
      rings: 2,
      capBottom: false,
      capTop: false,
      groundY: 2.5,
      aoStrength: 0.24,
    });
    mbJade.addRing(fx, 3.04, fz, 0.38, 0.50, 0.10, 20, colJadePatina, { groundY: 2.5, aoStrength: 0.18 });

    // TIER 2 SCALLOPED BAROQUE BOWL (r = 1.08 m, Y = 3.56 .. 3.98 m)
    mbStone.addLathe(
      fx,
      3.56,
      fz,
      [
        [0.38, 0.0],
        [0.68, 0.14],
        [1.02, 0.30],
        [1.10, 0.38],
        [1.08, 0.44],
        [0.92, 0.44],
        [0.86, 0.28],
        [0.32, 0.26],
      ],
      24,
      colCanteraLight,
      { groundY: 3.4, aoStrength: 0.20 }
    );
    for (let g = 0; g < 12; g++) {
      const a = (TAU * g) / 12;
      mbCarved.addTube(
        [
          [fx + 0.42 * Math.cos(a), 3.60, fz + 0.42 * Math.sin(a)],
          [fx + 0.76 * Math.cos(a), 3.74, fz + 0.76 * Math.sin(a)],
          [fx + 1.02 * Math.cos(a), 3.90, fz + 1.02 * Math.sin(a)],
        ],
        0.042,
        5,
        colCanteraOchre,
        { groundY: 3.4, aoStrength: 0.20 }
      );
    }
    mbWater.addCylinder(fx, 3.90, fz, 0.90, 0.90, 0.03, 20, colJadeWater, {
      capBottom: false,
      groundY: 3.8,
      aoStrength: 0.06,
    });

    // Upper Turned Baluster + TIER 3 CROWN CUP & BAROQUE PINEAPPLE/SPIRE FINIAL (Y = 3.88 .. 5.16 m)
    mbStone.addLathe(
      fx,
      3.88,
      fz,
      [
        [0.32, 0.0],
        [0.22, 0.18],
        [0.30, 0.38],
        [0.20, 0.56],
        [0.48, 0.70],
        [0.62, 0.82],
        [0.58, 0.88],
        [0.46, 0.88],
        [0.20, 0.74],
      ],
      20,
      colCanteraLight,
      { groundY: 3.8, aoStrength: 0.18 }
    );
    // Jade-patina & gold-bronze baroque pineapple crown finial reaching Y = 5.16 m
    mbJade.addLathe(
      fx,
      4.68,
      fz,
      [
        [0.18, 0.0],
        [0.24, 0.14],
        [0.20, 0.28],
        [0.08, 0.40],
        [0.02, 0.48],
      ],
      16,
      colJadePatina,
      { groundY: 4.5, aoStrength: 0.14 }
    );

    childNodes.push(scene.addNode({ name: "Octagonal_ThreeTier_Fountain", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Contemporary_Flush_Jet_Deck (Quadrant NE: +5.0, -3.85 dancing-jet mirror plaza)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Contemporary_Flush_Jet_Deck");
    const mbBasalt = grp.addPrimitive(matBasaltTravertine, "flush_basalt_mirror_deck");
    const mbCantera = grp.addPrimitive(matCanteraCream, "flush_deck_border_and_benches");
    const mbWater = grp.addPrimitive(matWaterJadeMirror, "flush_mirror_water_film");

    const [dx, dz] = Q2_NE;

    // Precision Honed Basalt Perimeter Frame & Slot-Drain Channel (6.8 x 5.4 m, Y = 0.24 .. 0.36 m)
    mbCantera.addBox(dx, BASE_Y + 0.05, dz, 6.84, 0.10, 5.44, colCanteraLight, {
      skipBottom: true,
      groundY: BASE_Y,
      aoStrength: 0.20,
    });
    mbBasalt.addBox(dx, BASE_Y + 0.08, dz, 6.10, 0.08, 4.70, shadeColor(colWarmBasalt, 0.72), {
      skipBottom: true,
      groundY: BASE_Y,
      aoStrength: 0.28,
    });

    // 8 x 6 = 48 Beveled Honed Basalt & Sand-Travertine Flush Deck Pavers
    addBeveledPaverGrid(
      mbBasalt,
      dx - 2.92,
      dx + 2.92,
      dz - 2.22,
      dz + 2.22,
      BASE_Y + 0.12,
      8,
      6,
      colWarmBasalt,
      shadeColor(colCanteraOchre, 0.85),
      0.014,
      0.022
    );

    // Thin Glistening Jade-Amber Mirror Water Film skimming the Flush Jet Plaza
    mbWater.addBox(dx, BASE_Y + 0.130, dz, 5.80, 0.008, 4.40, shadeColor(colJadeWater, 0.92), {
      skipBottom: true,
      groundY: BASE_Y,
      aoStrength: 0.04,
    });

    // Twin Contemporary Monolithic Cantera-and-Basalt Plaza Benches flanking the Jet Deck
    for (const bzOff of [-2.48, 2.48]) {
      const bz = dz + bzOff;
      mbBasalt.addBox(dx - 1.55, BASE_Y + 0.24, bz, 0.32, 0.36, 0.44, colWarmBasalt, {
        skipBottom: true,
        groundY: BASE_Y,
        aoStrength: 0.30,
      });
      mbBasalt.addBox(dx + 1.55, BASE_Y + 0.24, bz, 0.32, 0.36, 0.44, colWarmBasalt, {
        skipBottom: true,
        groundY: BASE_Y,
        aoStrength: 0.30,
      });
      mbCantera.addBox(dx, BASE_Y + 0.46, bz, 4.20, 0.10, 0.56, colCanteraLight, {
        groundY: BASE_Y,
        aoStrength: 0.18,
      });
    }

    childNodes.push(scene.addNode({ name: "Contemporary_Flush_Jet_Deck", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Colonial_Wall_Spout_Pilon (Quadrant SW: -5.0, +3.95 baroque wall & lion-spout pilon)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Colonial_Wall_Spout_Pilon");
    const mbWall = grp.addPrimitive(matCanteraCream, "colonial_baroque_cantera_wall");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "fluted_pilasters_and_pilon_basin");
    const mbBronze = grp.addPrimitive(matBronzeGold, "sculpted_lion_head_mascaron");
    const mbJade = grp.addPrimitive(matJadePatina, "niche_tile_and_patina_accents");
    const mbWater = grp.addPrimitive(matWaterJadeMirror, "pilon_trough_water");

    const wx = Q3_SW[0];
    const wz = 6.35; // Backdrop wall near South edge of SW quadrant, facing North (-Z) toward central promenade!

    // Baroque Carved Cantera Backdrop Wall Plinth & Body (width 6.2 m, Y = 0.24 .. 3.85 m)
    mbCarved.addBox(wx, BASE_Y + 0.28, wz, 6.30, 0.56, 0.78, colCanteraOchre, {
      skipBottom: true,
      groundY: BASE_Y,
      aoStrength: 0.32,
    });
    mbWall.addBox(wx, BASE_Y + 2.02, wz, 6.00, 2.92, 0.62, colCanteraLight, {
      skipBottom: true,
      groundY: BASE_Y,
      aoStrength: 0.26,
    });

    // Central Recessed Arched Niche framing the Lion Spout (facing -Z at z = wz - 0.34)
    mbCarved.addArch(wx, BASE_Y + 0.56, wz - 0.24, 2.56, 2.68, 0.38, 0.36, 18, colCanteraOchre, {
      spandrel: true,
      keystone: true,
      groundY: BASE_Y,
      aoStrength: 0.26,
    });
    // Glazed Jade-and-Gold Talavera-inspired Diamond Relief Medallion inside Niche Back Wall
    mbJade.addBox(wx, BASE_Y + 1.88, wz - 0.32, 1.56, 1.96, 0.05, colJadePatina, {
      groundY: BASE_Y,
      aoStrength: 0.22,
    });
    for (let ry = -1; ry <= 1; ry++) {
      for (let rx = -1; rx <= 1; rx++) {
        if ((Math.abs(rx) + Math.abs(ry)) % 2 === 0) {
          mbBronze.addBox(wx + rx * 0.42, BASE_Y + 1.88 + ry * 0.52, wz - 0.35, 0.24, 0.24, 0.03, colGoldBronze, {
            groundY: BASE_Y,
            aoStrength: 0.16,
          });
        }
      }
    }

    // 4 Engaged Fluted Colonial Pilasters flanking the Niche (-2.65, -1.60, +1.60, +2.65 from wx)
    for (const pxOff of [-2.62, -1.58, 1.58, 2.62]) {
      const px = wx + pxOff;
      const pz = wz - 0.32;
      mbCarved.addLathe(
        px,
        BASE_Y + 0.56,
        pz,
        [
          [0.24, 0.0],
          [0.25, 0.10],
          [0.19, 0.20],
        ],
        14,
        colCanteraOchre,
        { groundY: BASE_Y, aoStrength: 0.28 }
      );
      mbWall.addCylinder(px, BASE_Y + 0.76, pz, 0.18, 0.16, 2.42, 20, colCanteraLight, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        capBottom: false,
        capTop: false,
        groundY: BASE_Y,
        aoStrength: 0.26,
      });
      mbCarved.addLathe(
        px,
        BASE_Y + 3.18,
        pz,
        [
          [0.16, 0.0],
          [0.24, 0.14],
          [0.26, 0.24],
        ],
        14,
        colCanteraOchre,
        { groundY: BASE_Y, aoStrength: 0.20 }
      );
    }

    // Projecting Baroque Entablature Cornice, Scrolled Cresting Volutes & Carved Flame Urn Finials (reaches Y = 4.58 m)
    mbWall.addCorniceProfile(wx, BASE_Y + 3.44, wz, 6.26, 0.36, null, colCanteraLight, {
      yaw: Math.PI,
      height: 0.36,
      zOffset: 0.30,
      groundY: 3.0,
      aoStrength: 0.18,
    });
    // Central Baroque Pediment Arch & Scroll Volutes
    mbCarved.addBox(wx, BASE_Y + 3.98, wz, 2.40, 0.44, 0.52, colCanteraOchre, { groundY: 3.5, aoStrength: 0.18 });
    for (const sSign of [-1, 1]) {
      const volPts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const vx = wx + sSign * (1.15 + 1.35 * t);
        const vy = BASE_Y + 4.20 - 0.38 * t + 0.14 * Math.sin(t * TAU);
        volPts.push([vx, vy, wz - 0.05]);
      }
      mbCarved.addTube(volPts, 0.11, 7, colCanteraOchre, { groundY: 3.5, aoStrength: 0.18 });
    }
    // 3 Carved Baroque Cantera Urn Finials crowning the colonial wall
    for (const [uxOff, uScale] of [
      [-2.62, 0.85],
      [0.0, 1.05],
      [2.62, 0.85],
    ]) {
      mbWall.addLathe(
        wx + uxOff,
        BASE_Y + (uxOff === 0 ? 4.20 : 3.80),
        wz,
        [
          [0.20 * uScale, 0.0],
          [0.13 * uScale, 0.12 * uScale],
          [0.26 * uScale, 0.32 * uScale],
          [0.16 * uScale, 0.48 * uScale],
          [0.08 * uScale, 0.62 * uScale],
          [0.0, 0.72 * uScale],
        ],
        16,
        colCanteraLight,
        { groundY: 3.5, aoStrength: 0.16 }
      );
    }

    // SCULPTED HIGH-RELIEF BRONZE LION-HEAD MASCARON SPOUT (wx, Y = 2.08 m, z = wz - 0.38)
    const ly = BASE_Y + 1.84;
    const lz = wz - 0.37;
    // Medallion shield backplate
    mbJade.addCylinder(wx, ly - 0.44, lz + 0.02, 0.02, 0.02, 0.02, 6, colJadePatina);
    mbBronze.addBox(wx, ly, lz + 0.01, 0.76, 0.84, 0.06, colDarkBronze, { groundY: BASE_Y, aoStrength: 0.22 });
    // 14 Radial Sculpted Bronze Lion Mane Locks framing the head
    for (let m = 0; m < 14; m++) {
      const a = (TAU * m) / 14;
      const mx = wx + 0.30 * Math.cos(a);
      const my = ly + 0.33 * Math.sin(a);
      const maneCol = m % 2 === 0 ? colGoldBronze : shadeColor(colGoldBronze, 0.76);
      mbBronze.addSphere(mx, my, lz - 0.06, 0.10, 0.11, 0.09, 6, 8, maneCol, {
        groundY: BASE_Y,
        aoStrength: 0.18,
      });
    }
    // Sculpted Lion Cranium, Brow Ridge, Eyes, Snout & Roaring Jaw
    mbBronze.addSphere(wx, ly + 0.04, lz - 0.12, 0.22, 0.24, 0.18, 9, 12, colGoldBronze, {
      groundY: BASE_Y,
      aoStrength: 0.16,
    });
    mbBronze.addSphere(wx, ly - 0.04, lz - 0.24, 0.14, 0.12, 0.14, 8, 10, shadeColor(colGoldBronze, 1.06), {
      groundY: BASE_Y,
      aoStrength: 0.14,
    });
    for (const eSign of [-1, 1]) {
      mbBronze.addSphere(wx + eSign * 0.09, ly + 0.10, lz - 0.25, 0.04, 0.035, 0.04, 5, 6, colDarkBronze, {
        groundY: BASE_Y,
      });
    }

    // SEMICIRCULAR CARVED CANTERA PILON TROUGH BASIN projecting Northward (-Z) from Wall (Z = 6.0 -> 3.65 m)
    addSemicircularTrough(mbCarved, wx, BASE_Y, wz - 0.32, 1.82, 2.24, 0.78, 22, colCanteraLight);
    // Molded upper coping lip around semicircular pilon
    addSemicircularTrough(mbWall, wx, BASE_Y + 0.74, wz - 0.32, 1.78, 2.32, 0.12, 22, shadeColor(colCanteraLight, 1.04));
    // Semicircular Jade-Patina Water Pool inside Pilon (Y = 0.96 m)
    mbWater.addCylinder(wx, BASE_Y + 0.68, wz - 1.18, 1.42, 1.42, 0.04, 24, colJadeWater, {
      capBottom: false,
      groundY: BASE_Y + 0.6,
      aoStrength: 0.06,
    });
    // Colonial Carved Water-Carrier Kneeling Step in front of Pilon (Z = 3.42)
    mbCarved.addBox(wx, BASE_Y + 0.11, wz - 2.86, 1.85, 0.22, 0.48, colCanteraOchre, {
      skipBottom: true,
      groundY: BASE_Y,
      aoStrength: 0.28,
    });

    childNodes.push(scene.addNode({ name: "Colonial_Wall_Spout_Pilon", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Stepped_Travertine_Cascade (Quadrant SE: +5.0, +3.95 4-tier reflecting cascade)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stepped_Travertine_Cascade");
    const mbTrav = grp.addPrimitive(matCanteraCream, "stepped_travertine_weir_terraces");
    const mbBasalt = grp.addPrimitive(matBasaltTravertine, "cascade_basalt_cheek_walls");
    const mbWater = grp.addPrimitive(matWaterJadeMirror, "cascade_reflecting_pools");

    const cx = Q4_SE[0];

    // 4 Terraced Water Cascade Pools descending South-to-North (Z = +6.55 down to Z = +1.45)
    // Flanking Honed Basalt Stepped Cheek Walls along X = cx ± 3.10
    const tiers = [
      { z0: 5.45, z1: 6.55, h: 2.15, waterH: 2.06 }, // Tier 1 Header Source Pool
      { z0: 4.15, z1: 5.55, h: 1.62, waterH: 1.53 }, // Tier 2 Upper Terrace
      { z0: 2.85, z1: 4.25, h: 1.12, waterH: 1.03 }, // Tier 3 Mid Terrace
      { z0: 1.35, z1: 2.95, h: 0.64, waterH: 0.55 }, // Tier 4 Lower Reflecting Basin
    ];

    // Monolithic Travertine Source Backdrop Stele at South end (Z = 6.52, Y = 0.24 .. 2.76 m)
    mbBasalt.addBox(cx, BASE_Y + 1.26, 6.52, 6.45, 2.52, 0.42, colWarmBasalt, {
      skipBottom: true,
      groundY: BASE_Y,
      aoStrength: 0.28,
    });
    mbTrav.addBox(cx, BASE_Y + 1.38, 6.32, 4.60, 2.38, 0.24, colCanteraOchre, {
      skipBottom: true,
      groundY: BASE_Y,
      aoStrength: 0.24,
    });

    for (let t = 0; t < tiers.length; t++) {
      const tr = tiers[t];
      const zMid = (tr.z0 + tr.z1) * 0.5;
      const dZ = tr.z1 - tr.z0;

      // Solid travertine terrace block
      mbTrav.addBox(cx, BASE_Y + (tr.h - 0.14) * 0.5, zMid, 5.80, tr.h - 0.14, dZ, colCanteraLight, {
        skipBottom: true,
        groundY: BASE_Y,
        aoStrength: 0.28,
      });

      // Raised flanking basalt cheek curbs for this terrace
      for (const side of [-1, 1]) {
        mbBasalt.addBox(cx + side * 3.04, BASE_Y + (tr.h + 0.10) * 0.5, zMid, 0.42, tr.h + 0.10, dZ + 0.12, colWarmBasalt, {
          skipBottom: true,
          groundY: BASE_Y,
          aoStrength: 0.28,
        });
      }

      // Cantilevered Bullnose Travertine Spillway Lip on North (-Z) edge of Tiers 0, 1, 2
      if (t < 3) {
        mbTrav.addCorniceProfile(cx, BASE_Y + tr.h - 0.16, tr.z0, 5.65, 0.22, null, shadeColor(colCanteraLight, 1.05), {
          yaw: Math.PI,
          height: 0.16,
          groundY: BASE_Y,
          aoStrength: 0.18,
        });
      } else {
        // Front retaining curb on Lower Reflecting Basin (Z = 1.35)
        mbTrav.addBox(cx, BASE_Y + tr.h * 0.5, tr.z0 + 0.16, 6.48, tr.h, 0.34, colCanteraLight, {
          skipBottom: true,
          groundY: BASE_Y,
          aoStrength: 0.26,
        });
      }

      // Tranquil Jade-Patina Reflecting Pool Surface on every terrace
      mbWater.addBox(cx, BASE_Y + tr.waterH, zMid + 0.08, 5.62, 0.04, dZ - 0.22, colJadeWater, {
        skipBottom: true,
        groundY: BASE_Y,
        aoStrength: 0.06,
      });
    }

    // Twin Carved Cantera Tibor Water-Jar Finials crowning the Source Stele Cheek Piers
    for (const side of [-1, 1]) {
      mbTrav.addLathe(
        cx + side * 3.04,
        BASE_Y + 2.52,
        6.52,
        [
          [0.20, 0.0],
          [0.14, 0.10],
          [0.28, 0.30],
          [0.30, 0.48],
          [0.18, 0.64],
          [0.22, 0.72],
          [0.16, 0.74],
          [0.0, 0.66],
        ],
        20,
        colCanteraLight,
        { groundY: 2.5, aoStrength: 0.18 }
      );
    }

    childNodes.push(scene.addNode({ name: "Stepped_Travertine_Cascade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Sculpted_Water_Plume_Jets (Strict Zero-Blue sunlit cream-amber plumes & cascades)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sculpted_Water_Plume_Jets");
    const mbPlume = grp.addPrimitive(matWaterPlume, "aerated_golden_water_plumes");
    const mbRipple = grp.addPrimitive(matWaterJadeMirror, "concentric_splash_ripples");

    // --- A. OCTAGONAL THREE-TIER FOUNTAIN PLUMES & PARABOLIC CASCADE ARCS ---
    {
      const [fx, fz] = Q1_NW;
      // Summit vertical frothy plume crown above finial (Y = 4.78 .. 5.18 m, stays strictly inside heightY = 5.2 m!)
      mbPlume.addCylinder(fx, 4.76, fz, 0.14, 0.06, 0.40, 14, colGoldenFroth, {
        flutes: 7,
        fluteDepth: 0.14,
        rings: 2,
        capBottom: false,
        groundY: 4.7,
        aoStrength: 0.05,
      });

      // 8 Parabolic water arcs from Tier 3 (r=0.56, y=4.72) -> Tier 2 (r=0.82, y=3.92)
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pts = [];
        for (let s = 0; s <= 7; s++) {
          const t = s / 7;
          const r = 0.54 + 0.28 * t;
          const y = 4.72 + 0.08 * Math.sin(t * Math.PI) - 0.80 * t * t;
          pts.push([fx + r * ca, y, fz + r * sa]);
        }
        mbPlume.addTube(pts, 0.022, 6, colGoldenFroth, { groundY: 3.9, aoStrength: 0.06 });
      }

      // 12 Parabolic water arcs from Tier 2 (r=1.04, y=3.94) -> Tier 1 (r=1.28, y=2.62)
      for (let k = 0; k < 12; k++) {
        const a = (TAU * k) / 12 + 0.13;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pts = [];
        for (let s = 0; s <= 8; s++) {
          const t = s / 8;
          const r = 1.04 + 0.26 * t;
          const y = 3.94 + 0.06 * Math.sin(t * Math.PI) - 1.32 * t * t;
          pts.push([fx + r * ca, y, fz + r * sa]);
        }
        mbPlume.addTube(pts, 0.024, 6, colGoldenFroth, { groundY: 2.6, aoStrength: 0.06 });
      }

      // 16 Parabolic water arcs from Tier 1 (r=1.58, y=2.66) -> Main Octagonal Basin (r=1.96, y=1.14)
      for (let k = 0; k < 16; k++) {
        const a = (TAU * k) / 16;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pts = [];
        for (let s = 0; s <= 9; s++) {
          const t = s / 9;
          const r = 1.58 + 0.40 * t;
          const y = 2.66 + 0.08 * Math.sin(t * Math.PI) - 1.52 * t * t;
          pts.push([fx + r * ca, y, fz + r * sa]);
        }
        mbPlume.addTube(pts, 0.026, 7, colAmberSpray, { groundY: 1.1, aoStrength: 0.06 });
        mbRipple.addRing(fx + 1.98 * ca, 1.155, fz + 1.98 * sa, 0.06, 0.12, 0.015, 12, colGoldenFroth, {
          groundY: 1.1,
          aoStrength: 0.04,
        });
      }
    }

    // --- B. CONTEMPORARY FLUSH JET DECK 16 DANCING PLUMES & JUMPING LAMINAR ARCS ---
    {
      const [dx, dz] = Q2_NE;
      const deckY = BASE_Y + 0.14;
      for (let ix = 0; ix < 4; ix++) {
        for (let iz = 0; iz < 4; iz++) {
          const jx = dx - 1.95 + ix * 1.30;
          const jz = dz - 1.35 + iz * 0.90;
          const isInner = ix >= 1 && ix <= 2 && iz >= 1 && iz <= 2;
          const jetH = isInner ? 2.35 : 1.35 + ((ix + iz) % 2) * 0.35;

          // Fluted aerated golden-ivory water column plume
          mbPlume.addCylinder(jx, deckY, jz, 0.075, 0.11, jetH * 0.86, 16, colGoldenFroth, {
            flutes: 8,
            fluteDepth: 0.16,
            rings: 3,
            capBottom: false,
            groundY: deckY,
            aoStrength: 0.06,
          });
          // Foaming parabolic crest crown
          mbPlume.addLathe(
            jx,
            deckY + jetH * 0.82,
            jz,
            [
              [0.10, 0.0],
              [0.16, jetH * 0.10],
              [0.10, jetH * 0.16],
              [0.0, jetH * 0.20],
            ],
            14,
            colAmberSpray,
            { groundY: deckY, aoStrength: 0.04 }
          );
          // Dual splash ripple rings on flush mirror deck
          mbRipple.addRing(jx, deckY + 0.006, jz, 0.18, 0.25, 0.014, 14, colGoldenFroth, {
            groundY: deckY,
            aoStrength: 0.04,
          });
          mbRipple.addRing(jx, deckY + 0.005, jz, 0.34, 0.39, 0.011, 14, colAmberSpray, {
            groundY: deckY,
            aoStrength: 0.04,
          });
        }
      }

      // 12 Choreographed Laminar Jumping-Jet Parabolic Water Arcs Vaulting Across Deck
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pStart = [dx + sx * 1.95, deckY + 0.04, dz + sz * 1.35];
          const pEnd = [dx + sx * 0.65, deckY + 0.04, dz + sz * 0.45];
          const arcPts = [];
          for (let s = 0; s <= 12; s++) {
            const t = s / 12;
            arcPts.push([
              pStart[0] + (pEnd[0] - pStart[0]) * t,
              deckY + 0.04 + 1.45 * Math.sin(t * Math.PI),
              pStart[2] + (pEnd[2] - pStart[2]) * t,
            ]);
          }
          mbPlume.addTube(arcPts, 0.024, 7, colAmberSpray, { groundY: deckY, aoStrength: 0.04 });
        }
      }
      for (let ix = 0; ix < 4; ix++) {
        const jx = dx - 1.95 + ix * 1.30;
        for (const sz of [-1, 1]) {
          const arcPts = [];
          for (let s = 0; s <= 10; s++) {
            const t = s / 10;
            arcPts.push([jx, deckY + 0.04 + 0.95 * Math.sin(t * Math.PI), dz + sz * (1.35 - 0.90 * t)]);
          }
          mbPlume.addTube(arcPts, 0.020, 6, colGoldenFroth, { groundY: deckY, aoStrength: 0.04 });
        }
      }
    }

    // --- C. COLONIAL LION-SPOUT PARABOLIC STREAM & PILON RIPPLES ---
    {
      const wx = Q3_SW[0];
      const wz = 6.35;
      const spoutY = BASE_Y + 1.79;
      const spoutZ = wz - 0.66;
      const poolY = BASE_Y + 0.72;
      const lionStream = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        lionStream.push([wx, spoutY + 0.05 * t - 1.12 * t * t, spoutZ - 0.88 * t]);
      }
      mbPlume.addTube(lionStream, 0.042, 8, colGoldenFroth, { groundY: poolY, aoStrength: 0.06 });

      const impZ = spoutZ - 0.88;
      mbPlume.addLathe(
        wx,
        poolY,
        impZ,
        [
          [0.18, 0.0],
          [0.13, 0.10],
          [0.05, 0.18],
          [0.0, 0.20],
        ],
        14,
        colAmberSpray,
        { groundY: poolY, aoStrength: 0.04 }
      );
      for (const [r0, r1] of [
        [0.24, 0.30],
        [0.48, 0.54],
        [0.78, 0.83],
        [1.10, 1.15],
      ]) {
        mbRipple.addRing(wx, poolY + 0.006, impZ, r0, r1, 0.016, 20, colGoldenFroth, {
          groundY: poolY,
          aoStrength: 0.04,
        });
      }
    }

    // --- D. STEPPED TRAVERTINE CASCADE RIBBED FALLING WATER SHEETS ---
    {
      const cx = Q4_SE[0];
      const weirDrops = [
        { zLip: 5.42, yTop: BASE_Y + 2.06, yBot: BASE_Y + 1.54 },
        { zLip: 4.12, yTop: BASE_Y + 1.53, yBot: BASE_Y + 1.04 },
        { zLip: 2.82, yTop: BASE_Y + 1.03, yBot: BASE_Y + 0.56 },
      ];
      for (const wd of weirDrops) {
        // 26 closely spaced parabolic water ribbons per weir creating a shimmering corrugated cascade sheet
        for (let r = 0; r < 26; r++) {
          const rx = cx - 2.54 + (r / 25) * 5.08;
          const sheetPts = [];
          for (let s = 0; s <= 6; s++) {
            const t = s / 6;
            sheetPts.push([rx, wd.yTop - (wd.yTop - wd.yBot) * t * t, wd.zLip - 0.14 * t]);
          }
          const cRib = r % 2 === 0 ? colGoldenFroth : colAmberSpray;
          mbPlume.addTube(sheetPts, 0.042, 6, cRib, { groundY: wd.yBot, aoStrength: 0.06 });
        }
        // Aerated foam roller along the base of each cascade waterfall
        mbPlume.addTube(
          [
            [cx - 2.58, wd.yBot + 0.03, wd.zLip - 0.15],
            [cx, wd.yBot + 0.035, wd.zLip - 0.15],
            [cx + 2.58, wd.yBot + 0.03, wd.zLip - 0.15],
          ],
          0.055,
          6,
          colGoldenFroth,
          { groundY: wd.yBot, aoStrength: 0.04 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Sculpted_Water_Plume_Jets", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Bronze_Nozzles_And_Grates (Precision cast-bronze & jade-patina hardware)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Bronze_Nozzles_And_Grates");
    const mbBronze = grp.addPrimitive(matBronzeGold, "cast_bronze_nozzles_and_spouts");
    const mbPatina = grp.addPrimitive(matJadePatina, "jade_patina_trench_grates");

    // A. 16 Machined Bronze Dancing-Jet Nozzle Rings + Slotted Trench Drain Grates on Flush Jet Deck
    {
      const [dx, dz] = Q2_NE;
      const deckY = BASE_Y + 0.135;
      for (let ix = 0; ix < 4; ix++) {
        for (let iz = 0; iz < 4; iz++) {
          const jx = dx - 1.95 + ix * 1.30;
          const jz = dz - 1.35 + iz * 0.90;
          mbBronze.addLathe(
            jx,
            deckY,
            jz,
            [
              [0.06, 0.0],
              [0.16, 0.0],
              [0.16, 0.025],
              [0.12, 0.03],
              [0.075, 0.06],
              [0.055, 0.06],
              [0.055, 0.0],
            ],
            14,
            colGoldBronze,
            { groundY: deckY, aoStrength: 0.14 }
          );
        }
      }
      // Perimeter cast-bronze slotted trench drain grates (North & South edges of flush deck)
      for (const gzOff of [-2.28, 2.28]) {
        mbPatina.addBox(dx, deckY, dz + gzOff, 5.95, 0.02, 0.16, colJadePatina, {
          skipBottom: true,
          groundY: deckY,
        });
        for (let b = 0; b < 24; b++) {
          const bx = dx - 2.85 + (b / 23) * 5.70;
          mbBronze.addBox(bx, deckY + 0.015, dz + gzOff, 0.08, 0.018, 0.14, colGoldBronze, {
            skipBottom: true,
            groundY: deckY,
          });
        }
      }
    }

    // B. 8 Cast-Bronze Perimeter Gargoyle Spouts & Central Crown Nozzle on Octagonal Fountain
    {
      const [fx, fz] = Q1_NW;
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        mbPatina.addLathe(
          fx + 0.72 * ca,
          1.62,
          fz + 0.72 * sa,
          [
            [0.09, 0.0],
            [0.11, 0.08],
            [0.06, 0.16],
          ],
          10,
          colJadePatina,
          { groundY: 1.1 }
        );
        mbBronze.addTube(
          [
            [fx + 0.72 * ca, 1.70, fz + 0.72 * sa],
            [fx + 0.96 * ca, 1.66, fz + 0.96 * sa],
          ],
          0.035,
          6,
          colGoldBronze,
          { groundY: 1.1 }
        );
      }
    }

    // C. Colonial Lion-Mouth Spout Pipe + Wrought-Bronze Descansacantaros Jar-Support Grille over Pilon
    {
      const wx = Q3_SW[0];
      const wz = 6.35;
      mbBronze.addTube(
        [
          [wx, BASE_Y + 1.80, wz - 0.44],
          [wx, BASE_Y + 1.79, wz - 0.68],
        ],
        0.048,
        10,
        colGoldBronze,
        { groundY: 1.0 }
      );
      // Traditional Tapatio wrought-bronze bucket/jar rest bars spanning across pilon coping (Y = 1.12 m)
      for (const bxOff of [-0.32, 0.0, 0.32]) {
        mbPatina.addTube(
          [
            [wx + bxOff, BASE_Y + 0.87, wz - 0.36],
            [wx + bxOff, BASE_Y + 0.87, wz - 2.38],
          ],
          0.024,
          6,
          colDarkBronze,
          { groundY: 0.9 }
        );
      }
      for (const bzOff of [-0.95, -1.55]) {
        mbBronze.addTube(
          [
            [wx - 0.62, BASE_Y + 0.88, wz + bzOff],
            [wx + 0.62, BASE_Y + 0.88, wz + bzOff],
          ],
          0.022,
          6,
          colGoldBronze,
          { groundY: 0.9 }
        );
      }
    }

    // D. Cast-Bronze Sawtooth Weir Scupper Combs & Circular Floor Drain Strainers in Travertine Cascade
    {
      const cx = Q4_SE[0];
      for (const [zLip, yLip] of [
        [5.44, BASE_Y + 2.05],
        [4.14, BASE_Y + 1.52],
        [2.84, BASE_Y + 1.02],
      ]) {
        mbBronze.addBox(cx, yLip, zLip, 5.45, 0.04, 0.08, colGoldBronze, { groundY: BASE_Y });
      }
      for (const sxOff of [-1.8, 0.0, 1.8]) {
        mbPatina.addRing(cx + sxOff, BASE_Y + 0.54, 2.15, 0.08, 0.18, 0.025, 14, colJadePatina, {
          groundY: BASE_Y,
        });
        mbBronze.addCylinder(cx + sxOff, BASE_Y + 0.54, 2.15, 0.07, 0.07, 0.025, 10, colGoldBronze, {
          groundY: BASE_Y,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Bronze_Nozzles_And_Grates", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Submerged_Uplights (Warm #FFB74D submerged bronze luminaires & cove bars)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Submerged_Uplights");
    const mbHousing = grp.addPrimitive(matBronzeGold, "submerged_bronze_lamp_housings");
    const mbGlow = grp.addPrimitive(matAmberUplight, "warm_amber_submerged_lenses");

    // Helper for a waterproof cast-bronze gimbal puck uplight
    const addSubmergedPuck = (lx, ly, lz, rad = 0.11) => {
      mbHousing.addLathe(
        lx,
        ly,
        lz,
        [
          [rad, 0.0],
          [rad * 1.08, 0.05],
          [rad * 0.88, 0.09],
          [0.0, 0.09],
        ],
        12,
        colDarkBronze,
        { groundY: ly }
      );
      mbGlow.addCylinder(lx, ly + 0.075, lz, rad * 0.78, rad * 0.78, 0.028, 12, colAmber, {
        groundY: ly,
        aoStrength: 0.02,
      });
    };

    // A. 8 Submerged Bronze Uplights in Octagonal Fountain Main Basin + 4 in Tier 1 Bowl
    {
      const [fx, fz] = Q1_NW;
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8 + Math.PI / 8;
        addSubmergedPuck(fx + 1.72 * Math.cos(a), BASE_Y + 0.84, fz + 1.72 * Math.sin(a), 0.12);
      }
      for (let k = 0; k < 4; k++) {
        const a = (TAU * k) / 4;
        addSubmergedPuck(fx + 0.96 * Math.cos(a), 2.56, fz + 0.96 * Math.sin(a), 0.09);
      }
    }

    // B. 16 Integrated Annular Amber LED Uplight Rings around Contemporary Flush Jet Nozzles
    {
      const [dx, dz] = Q2_NE;
      const deckY = BASE_Y + 0.14;
      for (let ix = 0; ix < 4; ix++) {
        for (let iz = 0; iz < 4; iz++) {
          const jx = dx - 1.95 + ix * 1.30;
          const jz = dz - 1.35 + iz * 0.90;
          mbGlow.addRing(jx, deckY + 0.012, jz, 0.085, 0.135, 0.022, 14, colAmber, {
            groundY: deckY,
            aoStrength: 0.02,
          });
        }
      }
    }

    // C. 3 Submerged Uplight Pods inside Colonial Pilon + 2 Warm Wall-Washer Sconces on Pilasters
    {
      const wx = Q3_SW[0];
      const wz = 6.35;
      addSubmergedPuck(wx, BASE_Y + 0.64, wz - 1.52, 0.12);
      addSubmergedPuck(wx - 0.85, BASE_Y + 0.64, wz - 1.15, 0.10);
      addSubmergedPuck(wx + 0.85, BASE_Y + 0.64, wz - 1.15, 0.10);

      for (const sxOff of [-2.12, 2.12]) {
        mbHousing.addBox(wx + sxOff, BASE_Y + 2.20, wz - 0.38, 0.16, 0.28, 0.14, colDarkBronze, {
          groundY: BASE_Y,
        });
        mbGlow.addCylinder(wx + sxOff, BASE_Y + 2.10, wz - 0.38, 0.07, 0.09, 0.22, 8, colAmber, {
          groundY: BASE_Y,
          aoStrength: 0.02,
        });
      }
    }

    // D. 3 Recessed Linear Amber Weir Wash Bars + 4 Submerged Reflection Pool Pucks in Travertine Cascade
    {
      const cx = Q4_SE[0];
      for (const [zLip, yBar] of [
        [5.36, BASE_Y + 1.94],
        [4.06, BASE_Y + 1.41],
        [2.76, BASE_Y + 0.91],
      ]) {
        mbHousing.addBox(cx, yBar, zLip, 5.20, 0.05, 0.08, colDarkBronze, { groundY: BASE_Y });
        mbGlow.addBox(cx, yBar - 0.02, zLip - 0.02, 5.06, 0.035, 0.05, colAmber, {
          groundY: BASE_Y,
          aoStrength: 0.02,
        });
      }
      for (let p = 0; p < 4; p++) {
        addSubmergedPuck(cx - 1.95 + p * 1.30, BASE_Y + 0.49, 2.10, 0.10);
      }
    }

    childNodes.push(scene.addNode({ name: "Warm_Submerged_Uplights", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 9. Root Node (FuentesPack_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "FuentesPack_Root",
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
    builderScript: "build_P18.mjs",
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
  console.log("Built P18:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildP18();
