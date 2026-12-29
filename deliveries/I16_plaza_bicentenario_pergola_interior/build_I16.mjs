#!/usr/bin/env node
/**
 * Wave-3 Interior Shard Builder: I16 — Plaza Bicentenario Pergola y Pabellon Interior
 * Centro Cultural Universitario (CCU), Zapopan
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
const entry = (queueData.shards || []).find((s) => s.id === "I16");
if (!entry) {
  throw new Error("Shard I16 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared 3D beveled travertine terrace paver grid (8 vertices, 10 tris per slab).
 */
function addTravertineGrid(mb, x0, x1, z0, z1, yBase, nx, nz, colA, colB, bevelH = 0.015) {
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const gap = 0.018;
  const bev = 0.026;

  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const cx = x0 + (ix + 0.5) * dx;
      const cz = z0 + (iz + 0.5) * dz;
      const hx0 = Math.max(0.05, dx * 0.5 - gap);
      const hz0 = Math.max(0.05, dz * 0.5 - gap);
      const hx1 = Math.max(0.03, hx0 - bev);
      const hz1 = Math.max(0.03, hz0 - bev);

      const hash = Math.sin(ix * 21.73 + iz * 49.19) * 43758.5453;
      const jitter = 0.94 + 0.12 * (hash - Math.floor(hash));
      const topCol = shadeColor((ix + iz) % 2 === 0 ? colA : colB, jitter);
      const sideCol = shadeColor(topCol, 0.80);

      const s = mb.vertexCount;
      mb.addVertex(cx - hx0, yBase, cz + hz0, -0.3, 0.9, 0.3, 0, 1, sideCol);
      mb.addVertex(cx + hx0, yBase, cz + hz0, 0.3, 0.9, 0.3, 1, 1, sideCol);
      mb.addVertex(cx + hx0, yBase, cz - hz0, 0.3, 0.9, -0.3, 1, 0, sideCol);
      mb.addVertex(cx - hx0, yBase, cz - hz0, -0.3, 0.9, -0.3, 0, 0, sideCol);

      mb.addVertex(cx - hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.06, 0.94, topCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.94, 0.94, topCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.94, 0.06, topCol);
      mb.addVertex(cx - hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.06, 0.06, topCol);

      mb.addQuad(s + 0, s + 1, s + 5, s + 4);
      mb.addQuad(s + 1, s + 2, s + 6, s + 5);
      mb.addQuad(s + 2, s + 3, s + 7, s + 6);
      mb.addQuad(s + 3, s + 0, s + 4, s + 7);
      mb.addQuad(s + 4, s + 5, s + 6, s + 7);
    }
  }
}

/**
 * Vertex-shared cantilevered horizontal glulam timber louver blade spanning along X from x0 to x1
 * at Z = cz, with subtle upward wing-camber toward the outer cantilevered tips.
 */
function addCantileverTimberBlade(mb, x0, x1, yMid, cz, depthZ, heightY, camberY, rgba, stations = 6) {
  const hz = depthZ * 0.5;
  const hy = heightY * 0.5;
  // 6-point chamfered timber beam cross-section in (ly, lz)
  const sec = [
    [hy, hz * 0.72],
    [0.0, hz],
    [-hy, hz * 0.72],
    [-hy, -hz * 0.72],
    [0.0, -hz],
    [hy, -hz * 0.72],
  ];
  const normsYZ = [
    [0.7, 0.7],
    [0.0, 1.0],
    [-0.7, 0.7],
    [-0.7, -0.7],
    [0.0, -1.0],
    [0.7, -0.7],
  ];

  const ringStarts = [];
  for (let s = 0; s <= stations; s++) {
    const u = s / stations;
    const x = x0 + (x1 - x0) * u;
    // Parabolic cantilever wing-lift toward outer edges |x|
    const edgeFrac = Math.abs(x) / 23.0;
    const y = yMid + camberY * edgeFrac * edgeFrac;
    const cShade = shadeColor(rgba, 0.90 + 0.14 * edgeFrac);

    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= 6; i++) {
      const k = i % 6;
      mb.addVertex(x, y + sec[k][0], cz + sec[k][1], 0, normsYZ[k][0], normsYZ[k][1], u * 4.0, i / 6, cShade);
    }
  }

  for (let s = 0; s < stations; s++) {
    const a0 = ringStarts[s];
    const b0 = ringStarts[s + 1];
    for (let i = 0; i < 6; i++) {
      mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }

  // Left & Right end caps
  for (const [xEnd, nxCap] of [
    [x0, -1],
    [x1, 1],
  ]) {
    const edgeFrac = Math.abs(xEnd) / 23.0;
    const y = yMid + camberY * edgeFrac * edgeFrac;
    const capStart = mb.vertexCount;
    for (let k = 0; k < 6; k++) {
      mb.addVertex(xEnd, y + sec[k][0], cz + sec[k][1], nxCap, 0, 0, sec[k][1], sec[k][0], shadeColor(rgba, 0.86));
    }
    if (nxCap > 0) {
      mb.addQuad(capStart + 0, capStart + 1, capStart + 4, capStart + 5);
      mb.addQuad(capStart + 1, capStart + 2, capStart + 3, capStart + 4);
    } else {
      mb.addQuad(capStart + 0, capStart + 5, capStart + 4, capStart + 1);
      mb.addQuad(capStart + 1, capStart + 4, capStart + 3, capStart + 2);
    }
  }
}

/**
 * Curved amphitheater tier segment from angle a0 to a1 around (0, y0, czCenter),
 * spanning radial rInner to rOuter with height `h`.
 */
function addCurvedTierArc(mb, czCenter, y0, rInner, rOuter, h, a0, a1, segs, rgba) {
  const topCol = shadeColor(rgba, 1.04);
  const frontCol = shadeColor(rgba, 0.88);
  const backCol = shadeColor(rgba, 0.82);

  for (let i = 0; i < segs; i++) {
    const t0 = a0 + ((a1 - a0) * i) / segs;
    const t1 = a0 + ((a1 - a0) * (i + 1)) / segs;
    const s0 = Math.sin(t0);
    const c0 = Math.cos(t0);
    const s1 = Math.sin(t1);
    const c1 = Math.cos(t1);

    const i0B = [rInner * s0, y0, czCenter + rInner * c0];
    const i1B = [rInner * s1, y0, czCenter + rInner * c1];
    const i0T = [rInner * s0, y0 + h, czCenter + rInner * c0];
    const i1T = [rInner * s1, y0 + h, czCenter + rInner * c1];

    const o0B = [rOuter * s0, y0, czCenter + rOuter * c0];
    const o1B = [rOuter * s1, y0, czCenter + rOuter * c1];
    const o0T = [rOuter * s0, y0 + h, czCenter + rOuter * c0];
    const o1T = [rOuter * s1, y0 + h, czCenter + rOuter * c1];

    // Inner step riser face, top tread face, outer retaining face
    mb.addFlatQuad(i1B, i0B, i0T, i1T, frontCol, { groundY: 0.3 });
    mb.addFlatQuad(i0T, o0T, o1T, i1T, topCol, { groundY: 0.3 });
    mb.addFlatQuad(o0B, o1B, o1T, o0T, backCol, { groundY: 0.3 });
  }
}

function buildI16() {
  const scene = new GltfSceneBuilder("I16_Plaza_Bicentenario_Pergola_Interior");

  // Authentic CCU Plaza Bicentenario PBR Materials (100% Zero-Blue)
  const matTravertine = scene.addMaterial("Travertino_Plaza_Bicentenario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.74,
  });
  const matGlulamHoney = scene.addMaterial("Madera_Laminada_Pergola", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.58,
  });
  const matParotaDark = scene.addMaterial("Madera_Parota_Escenario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.52,
  });
  const matCharcoalSteel = scene.addMaterial("Acero_Estructural_Grafito", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matJadeWater = scene.addMaterial("Espejo_Agua_Jade_Bicentenario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.32,
    roughnessFactor: 0.09,
  });
  const matBotanical = scene.addMaterial("Arbolado_CCU_Primavera_Laurel", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.80,
  });
  const matWarmUplight = scene.addMaterial("Luminaria_Columna_Ambar", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (#E6D9C6, #8A6242, #3A3531, #D8914E, #2D6A4F, #FFB74D)
  const colTravertine = hexToLinear("#E6D9C6");
  const colDarkWalnut = hexToLinear("#8A6242");
  const colSteelDark = hexToLinear("#3A3531");
  const colHoneyGlulam = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  const colTravertineWarm = shadeColor(colTravertine, 0.91);
  const colJadeWater = shadeColor(colJade, 0.82);

  const DECK_Y = 0.28;
  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Travertine_Terrace_Floor (48 x 52 m grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Travertine_Terrace_Floor");
    const mbSlab = grp.addPrimitive(matTravertine, "travertine_terrace_foundation_and_pavers");

    // Grounded 48.0 x 52.0 m plaza plinth slab (minY = 0.0000 m)
    mbSlab.addBox(0, 0.14, 0, 47.6, 0.28, 51.6, colTravertineWarm, { groundY: 0.0, aoStrength: 0.25 });
    mbSlab.addCorniceProfile(0, 0.0, 0, 47.6, 0.20, null, colTravertine, {
      wrapRect: [47.6, 51.6],
      height: 0.28,
      groundY: 0.0,
      aoStrength: 0.20,
    });

    // Sculpted 3D Beveled Travertine Terrace Pavers across the Forum Plaza (26 x 28 = 728 slabs!)
    addTravertineGrid(mbSlab, -23.2, 23.2, -25.2, 25.2, DECK_Y, 26, 28, colTravertine, colTravertineWarm, 0.015);

    childNodes.push(scene.addNode({ name: "Travertine_Terrace_Floor", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Cantilevered_Timber_Pergola (110 rhythmic glulam blades reaching Y = 11.92 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cantilevered_Timber_Pergola");
    const mbGlulam = grp.addPrimitive(matGlulamHoney, "cantilevered_laminated_timber_blades");
    const mbGirders = grp.addPrimitive(matParotaDark, "primary_glulam_spine_girders");
    const mbTies = grp.addPrimitive(matCharcoalSteel, "pergola_tension_tie_rods");

    // 4 Longitudinal Deep Laminated-Timber Spine Girders supported by the Colonnade Tree-Columns (Y = 9.55 .. 10.25 m)
    for (const gx of [-15.8, -8.2, 8.2, 15.8]) {
      mbGirders.addBox(gx, 9.90, -1.0, 0.42, 0.72, 44.8, colDarkWalnut, { groundY: 8.0, aoStrength: 0.20 });
    }

    // 76 Rhythmic Full-Span & Split-Wing Cantilevered Glulam Sun-Shading Blades (X in [-23.2, +23.2], Z in [-23.2, +22.4])
    // Gently cambered upward from Y = 10.35 m at center out to Y = 11.92 m at outer tips (exact heightY 12.0 m!)
    const nBlades = 76;
    for (let i = 0; i < nBlades; i++) {
      const bz = -23.2 + (i / (nBlades - 1)) * 45.6;
      const wave = 0.22 * Math.sin((i / nBlades) * TAU * 2.0);
      const yCenter = 10.32 + wave;
      const camber = 1.36 - wave * 0.5;

      // Central circular oculus light-well over the Amphitheater Orchestra Pit (Z in [-6.5, +4.5]) splits blades into twin opposing wings!
      const distWell = Math.abs(bz + 1.0);
      if (distWell < 5.4) {
        const gapHalfX = 1.8 + Math.sqrt(Math.max(0, 5.4 * 5.4 - distWell * distWell)) * 1.15;
        addCantileverTimberBlade(mbGlulam, -23.2, -gapHalfX, yCenter, bz, 0.22, 0.48, camber, colHoneyGlulam, 4);
        addCantileverTimberBlade(mbGlulam, gapHalfX, 23.2, yCenter, bz, 0.22, 0.48, camber, colHoneyGlulam, 4);
      } else {
        addCantileverTimberBlade(mbGlulam, -23.2, 23.2, yCenter, bz, 0.22, 0.48, camber, colHoneyGlulam, 7);
      }
    }

    // Brushed Steel Longitudinal Purlin Tie-Rods & Diagonal Wind-Bracing Cables across Pergola Canopy
    for (const tx of [-21.5, -15.8, -8.2, 8.2, 15.8, 21.5]) {
      const edgeFrac = Math.abs(tx) / 23.0;
      const ty = 10.35 + 1.32 * edgeFrac * edgeFrac;
      mbTies.addTube(
        [
          [tx, ty, -23.2],
          [tx, ty, -1.0],
          [tx, ty, 22.4],
        ],
        0.045,
        6,
        colSteelDark,
        { groundY: 9.0 }
      );
    }

    childNodes.push(scene.addNode({ name: "Cantilevered_Timber_Pergola", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Steel_Support_Colonnade (16 branching tree-columns carrying the pergola)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Steel_Support_Colonnade");
    const mbSteel = grp.addPrimitive(matCharcoalSteel, "branching_steel_tree_columns");
    const mbBase = grp.addPrimitive(matTravertine, "column_travertine_plinth_bases");
    const mbInlay = grp.addPrimitive(matParotaDark, "column_timber_rib_inlays");

    // 2 Rows of 6 Outer Tree-Columns (X = ±15.8) + 2 Pairs of Inner Stage/Forum Portal Columns (X = ±8.2, Z = -20.0 & +18.0)
    const colPositions = [];
    for (const sx of [-15.8, 15.8]) {
      for (let k = 0; k < 6; k++) {
        colPositions.push([sx, -20.0 + k * 7.6]);
      }
    }
    for (const sx of [-8.2, 8.2]) {
      colPositions.push([sx, -20.0]);
      colPositions.push([sx, -11.0]);
      colPositions.push([sx, 17.5]);
    }

    for (const [cx, cz] of colPositions) {
      // Honed Travertine Base Pedestal + Brushed Steel Anchor Collar
      mbBase.addLathe(
        cx,
        DECK_Y,
        cz,
        [
          [0.64, 0.0],
          [0.64, 0.36],
          [0.50, 0.48],
          [0.44, 0.56],
        ],
        16,
        colTravertine,
        { groundY: DECK_Y, aoStrength: 0.30 }
      );

      // Fluted Composite Charcoal-Steel Trunk Shaft (Y = 0.84 .. 7.15 m) + Warm Timber Vertical Inlay Strips
      mbSteel.addCylinder(cx, DECK_Y + 0.56, cz, 0.38, 0.34, 6.32, 16, colSteelDark, {
        flutes: 8,
        fluteDepth: 0.12,
        rings: 3,
        capBottom: false,
        groundY: DECK_Y,
        aoStrength: 0.26,
      });
      mbInlay.addBox(cx, DECK_Y + 3.70, cz, 0.78, 5.80, 0.12, colDarkWalnut, { groundY: DECK_Y });
      mbInlay.addBox(cx, DECK_Y + 3.70, cz, 0.12, 5.80, 0.78, colDarkWalnut, { groundY: DECK_Y });

      // Cast-Steel Branching Node Ring at Y = 7.15 m + 4 Splayed Tubular Tree-Struts up to Girder Soffit Y = 9.58 m!
      mbSteel.addRing(cx, 7.10, cz, 0.32, 0.46, 0.22, 16, colSteelDark, { groundY: 6.0 });
      for (const [dx, dz] of [
        [-1.35, -1.65],
        [1.35, -1.65],
        [-1.35, 1.65],
        [1.35, 1.65],
      ]) {
        mbSteel.addTube(
          [
            [cx, 7.22, cz],
            [cx + dx * 0.55, 8.45, cz + dz * 0.55],
            [cx + dx, 9.68, cz + dz],
          ],
          0.095,
          7,
          colSteelDark,
          { groundY: 7.0, aoStrength: 0.20 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Steel_Support_Colonnade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Recessed_Performance_Stage (Parota acoustic stage & curved acoustic shell)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Recessed_Performance_Stage");
    const mbStage = grp.addPrimitive(matParotaDark, "parota_hardwood_stage_deck");
    const mbShell = grp.addPrimitive(matGlulamHoney, "curved_acoustic_reflector_shell");
    const mbCurb = grp.addPrimitive(matTravertine, "stage_travertine_surround_and_steps");
    const mbPiano = grp.addPrimitive(matCharcoalSteel, "concert_grand_piano_and_stands");

    const stCz = -15.4;
    const STAGE_Y = 1.16;

    // Raised Travertine Stage Plinth + Curved Front Orchestra Apron (X in [-9.6, +9.6], Z in [-20.5, -10.5])
    mbCurb.addBox(0, (DECK_Y + STAGE_Y) * 0.5, stCz, 18.8, STAGE_Y - DECK_Y, 9.6, colTravertine, {
      skipBottom: true,
      groundY: DECK_Y,
      aoStrength: 0.28,
    });
    mbCurb.addCylinder(0, DECK_Y, -10.6, 9.4, 9.4, STAGE_Y - DECK_Y - 0.06, 28, colTravertine, {
      capBottom: false,
      groundY: DECK_Y,
    });
    // Warm Parota Hardwood Stage Flooring
    mbStage.addBox(0, STAGE_Y + 0.03, stCz, 18.2, 0.08, 9.0, colDarkWalnut, {
      skipBottom: true,
      groundY: STAGE_Y,
    });
    mbStage.addCylinder(0, STAGE_Y - 0.05, -10.6, 9.1, 9.1, 0.12, 28, colDarkWalnut, {
      capBottom: false,
      groundY: STAGE_Y,
    });

    // Flanking Stage Access Steps on West & East Stage Wings
    for (const side of [-1, 1]) {
      for (let st = 0; st < 4; st++) {
        const sh = (st + 1) * 0.21;
        mbCurb.addBox(side * 10.2, DECK_Y + sh * 0.5, -13.2 - st * 0.48, 1.5, sh, 0.50, colTravertine, {
          skipBottom: true,
          groundY: DECK_Y,
        });
      }
    }

    // Sculpted Curved Laminated-Timber Acoustic Shell Backdrop (Concha Acustica: 11 vertical curved panels + 4 canopy clouds!)
    for (let p = -5; p <= 5; p++) {
      const ang = (p / 5) * 0.72;
      const rBack = 9.2;
      const px = rBack * Math.sin(ang);
      const pz = -10.8 - rBack * Math.cos(ang);
      const panelH = 6.45 - Math.abs(p) * 0.26;
      const pCol = p % 2 === 0 ? colHoneyGlulam : shadeColor(colDarkWalnut, 1.15);

      mbShell.addBox(px, STAGE_Y + panelH * 0.5, pz, 1.92, panelH, 0.22, pCol, {
        yaw: -ang,
        skipBottom: true,
        groundY: STAGE_Y,
        aoStrength: 0.22,
      });
    }
    // 4 Suspended Tilted Acoustic Timber Reflector Clouds hovering above the Stage (Y = 7.45 .. 8.35 m)
    for (let c = 0; c < 4; c++) {
      const czCloud = -18.4 + c * 2.15;
      const cyCloud = 7.55 + c * 0.24;
      const cw = 15.6 - c * 1.1;
      mbShell.addBox(0, cyCloud, czCloud, cw, 0.14, 1.75, colHoneyGlulam, { groundY: 6.0, aoStrength: 0.14 });
    }

    // Sculpted Concert Grand Piano & Conductor Podium on Center Stage
    mbPiano.addBox(-1.4, STAGE_Y + 0.86, -14.8, 1.52, 0.34, 2.15, colSteelDark, { groundY: STAGE_Y });
    mbPiano.addCylinder(-1.1, STAGE_Y + 0.69, -15.6, 0.72, 0.72, 0.34, 16, colSteelDark, { groundY: STAGE_Y });
    for (const [lx, lz] of [
      [-2.0, -13.9],
      [-0.8, -13.9],
      [-1.3, -16.1],
    ]) {
      mbPiano.addCylinder(lx, STAGE_Y + 0.06, lz, 0.06, 0.04, 0.66, 8, colSteelDark, { groundY: STAGE_Y });
    }
    // Open angled grand piano lid + gleaming brass soundboard
    mbStage.addBox(-1.35, STAGE_Y + 1.05, -14.9, 1.38, 0.05, 1.85, colAmber, { groundY: STAGE_Y });
    mbPiano.addFlatQuad(
      [-2.08, STAGE_Y + 1.06, -15.8],
      [-2.08, STAGE_Y + 1.06, -13.8],
      [-0.65, STAGE_Y + 1.78, -13.9],
      [-0.65, STAGE_Y + 1.78, -15.6],
      colSteelDark
    );

    childNodes.push(scene.addNode({ name: "Recessed_Performance_Stage", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Stepped_Bench_Amphitheater (7 curved travertine & parota seating terraces)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stepped_Bench_Amphitheater");
    const mbRisers = grp.addPrimitive(matTravertine, "curved_amphitheater_travertine_tiers");
    const mbSeats = grp.addPrimitive(matGlulamHoney, "slatted_hardwood_amphitheater_benches");
    const mbRails = grp.addPrimitive(matCharcoalSteel, "amphitheater_aisle_handrails");

    // 7 Concentric Semicircular Amphitheater Tiers radiating Southward (+Z) from Stage Focus (0, -8.5)
    const focusZ = -8.2;
    const nTiers = 7;
    const rStart = 10.2;
    const tierDepth = 1.62;
    const tierRise = 0.36;

    // Split into 3 curved seating sectors separated by 2 radial stair aisles!
    const sectors = [
      [-0.86, -0.32, 8],
      [-0.24, 0.24, 8],
      [0.32, 0.86, 8],
    ];

    for (let t = 0; t < nTiers; t++) {
      const rIn = rStart + t * tierDepth;
      const rOut = rStart + nTiers * tierDepth + 0.8;
      const yBot = DECK_Y + t * tierRise;
      const ySeat = yBot + tierRise;

      for (const [a0, a1, nSeg] of sectors) {
        addCurvedTierArc(mbRisers, focusZ, yBot, rIn, rOut, tierRise, a0, a1, nSeg, colTravertine);
        // Slatted warm parota-timber bench seat cap along front lip of each stone riser
        addCurvedTierArc(mbSeats, focusZ, ySeat, rIn + 0.06, rIn + 0.62, 0.07, a0 + 0.01, a1 - 0.01, nSeg, colHoneyGlulam);
      }

      // Stepped radial stair treads inside the 2 radial aisles (a = ±0.28 rad)
      for (const aAisle of [-0.28, 0.28]) {
        addCurvedTierArc(
          mbRisers,
          focusZ,
          yBot,
          rIn,
          rIn + tierDepth,
          tierRise * 0.5,
          aAisle - 0.038,
          aAisle + 0.038,
          2,
          colTravertineWarm
        );
        addCurvedTierArc(
          mbRisers,
          focusZ,
          yBot + tierRise * 0.5,
          rIn + tierDepth * 0.5,
          rIn + tierDepth,
          tierRise * 0.5,
          aAisle - 0.038,
          aAisle + 0.038,
          2,
          colTravertine
        );
      }
    }

    // Radial Brushed-Steel Aisle Handrails ascending both Amphitheater Stairways
    for (const aAisle of [-0.28, 0.28]) {
      const rEnd = rStart + nTiers * tierDepth;
      const yEnd = DECK_Y + nTiers * tierRise;
      const pts = [
        [rStart * Math.sin(aAisle), DECK_Y + 0.92, focusZ + rStart * Math.cos(aAisle)],
        [((rStart + rEnd) * 0.5) * Math.sin(aAisle), (DECK_Y + yEnd) * 0.5 + 0.92, focusZ + ((rStart + rEnd) * 0.5) * Math.cos(aAisle)],
        [rEnd * Math.sin(aAisle), yEnd + 0.92, focusZ + rEnd * Math.cos(aAisle)],
      ];
      mbRails.addTube(pts, 0.036, 6, colSteelDark, { groundY: DECK_Y });
      for (let p = 0; p <= 4; p++) {
        const u = p / 4;
        const rp = rStart + (rEnd - rStart) * u;
        const yp = DECK_Y + (yEnd - DECK_Y) * u;
        mbRails.addCylinder(rp * Math.sin(aAisle), yp, focusZ + rp * Math.cos(aAisle), 0.028, 0.028, 0.92, 6, colSteelDark);
      }
    }

    childNodes.push(scene.addNode({ name: "Stepped_Bench_Amphitheater", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Flanking_Reflecting_Pools (Twin linear jade reflecting basins & cascades)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Flanking_Reflecting_Pools");
    const mbCurb = grp.addPrimitive(matTravertine, "reflecting_pool_travertine_curbs");
    const mbWater = grp.addPrimitive(matJadeWater, "reflecting_pool_jade_water");
    const mbSpout = grp.addPrimitive(matCharcoalSteel, "fountain_bubbler_nozzles");

    // Twin Linear Reflecting Pools along West (X = -20.1) and East (X = +20.1), Z in [-19.5, +18.5]
    for (const side of [-1, 1]) {
      const px = side * 20.1;
      const pz = -0.5;
      const wX = 4.20;
      const dZ = 38.0;

      // Carved Travertine Coping Frame (Y = 0.28 .. 0.72 m)
      mbCurb.addBox(px, DECK_Y + 0.22, pz - dZ * 0.5, wX + 0.5, 0.44, 0.48, colTravertine, {
        skipBottom: true,
        groundY: DECK_Y,
      });
      mbCurb.addBox(px, DECK_Y + 0.22, pz + dZ * 0.5, wX + 0.5, 0.44, 0.48, colTravertine, {
        skipBottom: true,
        groundY: DECK_Y,
      });
      mbCurb.addBox(px - wX * 0.5, DECK_Y + 0.22, pz, 0.48, 0.44, dZ, colTravertine, {
        skipBottom: true,
        groundY: DECK_Y,
      });
      mbCurb.addBox(px + wX * 0.5, DECK_Y + 0.22, pz, 0.48, 0.44, dZ, colTravertine, {
        skipBottom: true,
        groundY: DECK_Y,
      });

      // Dark Submerged Basin Floor + Jade-Patina Mirror Water Sheet
      mbSpout.addBox(px, DECK_Y + 0.06, pz, wX - 0.4, 0.12, dZ - 0.4, shadeColor(colSteelDark, 0.75), {
        skipBottom: true,
        groundY: DECK_Y,
      });
      mbWater.addBox(px, DECK_Y + 0.34, pz, wX - 0.46, 0.04, dZ - 0.46, colJadeWater, {
        skipBottom: true,
        groundY: DECK_Y,
        aoStrength: 0.06,
      });

      // 6 Sculpted Bronze Bubbler Nozzles, Aerated Golden Water Domes & Concentric Ripple Rings per Pool
      for (let j = 0; j < 6; j++) {
        const jz = -15.5 + j * 6.0;
        mbSpout.addCylinder(px, DECK_Y + 0.12, jz, 0.14, 0.09, 0.26, 12, colSteelDark, { groundY: DECK_Y });
        mbWater.addLathe(
          px,
          DECK_Y + 0.36,
          jz,
          [
            [0.26, 0.0],
            [0.19, 0.16],
            [0.09, 0.30],
            [0.0, 0.35],
          ],
          14,
          shadeColor(colTravertine, 1.12),
          { groundY: DECK_Y + 0.3, aoStrength: 0.05 }
        );
        mbWater.addRing(px, DECK_Y + 0.365, jz, 0.44, 0.51, 0.016, 18, shadeColor(colAmber, 0.96), {
          groundY: DECK_Y + 0.3,
        });
        mbWater.addRing(px, DECK_Y + 0.362, jz, 0.78, 0.84, 0.014, 20, shadeColor(colJade, 1.16), {
          groundY: DECK_Y + 0.3,
        });
      }

      // 2 Cantilevered Travertine Footbridges spanning each Reflecting Pool
      for (const bz of [-6.5, 5.5]) {
        mbCurb.addBox(px, DECK_Y + 0.48, bz, wX + 0.9, 0.14, 2.40, colTravertine, { groundY: DECK_Y });
      }
    }

    childNodes.push(scene.addNode({ name: "Flanking_Reflecting_Pools", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Planter_Islands_And_Trees (8 travertine bench-planters & Jalisco trees)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Planter_Islands_And_Trees");
    const mbPlanter = grp.addPrimitive(matTravertine, "travertine_bench_planter_islands");
    const mbBench = grp.addPrimitive(matGlulamHoney, "planter_cantilever_wood_seats");
    const mbTrees = grp.addPrimitive(matBotanical, "primavera_and_laurel_plaza_trees");

    // 8 Sculpted Circular Travertine Bench-Planter Islands framing North & South Forum Approaches
    const planterSpecs = [
      [-19.2, 22.0, 1601, true],
      [-7.2, 22.0, 1602, false],
      [7.2, 22.0, 1603, false],
      [19.2, 22.0, 1604, true],
      [-19.2, -22.6, 1605, false],
      [19.2, -22.6, 1606, false],
      [-12.6, 15.8, 1607, true],
      [12.6, 15.8, 1608, true],
    ];

    for (const [tx, tz, seed, isPrimavera] of planterSpecs) {
      mbPlanter.addLathe(
        tx,
        DECK_Y,
        tz,
        [
          [1.45, 0.0],
          [1.82, 0.0],
          [1.82, 0.44],
          [1.98, 0.48],
          [1.98, 0.56],
          [1.38, 0.56],
          [1.38, 0.34],
          [0.0, 0.34],
        ],
        20,
        colTravertine,
        { groundY: DECK_Y, aoStrength: 0.28 }
      );
      // Warm slatted timber bench rim wrapping planter coping
      mbBench.addRing(tx, DECK_Y + 0.56, tz, 1.56, 2.02, 0.05, 20, colHoneyGlulam, { groundY: DECK_Y });

      const canopyCol = isPrimavera ? shadeColor(colHoneyGlulam, 1.12) : colJade;
      mbTrees.addTreeCluster(tx, DECK_Y + 0.34, tz, 1, 0.8, 6.8, colDarkWalnut, canopyCol, {
        seed,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: DECK_Y,
        aoStrength: 0.22,
      });
    }

    childNodes.push(scene.addNode({ name: "Planter_Islands_And_Trees", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Column_Uplights (36 column ring uplights, stage truss & step grazers)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Column_Uplights");
    const mbHousing = grp.addPrimitive(matCharcoalSteel, "uplight_bezels_and_stage_truss");
    const mbGlow = grp.addPrimitive(matWarmUplight, "warm_amber_column_and_stage_lenses");

    // Annular Warm Amber Uplight Collars integrated at Base & Branching Crown of all 18 Support Columns!
    const colPositions = [];
    for (const sx of [-15.8, 15.8]) {
      for (let k = 0; k < 6; k++) colPositions.push([sx, -20.0 + k * 7.6]);
    }
    for (const sx of [-8.2, 8.2]) {
      colPositions.push([sx, -20.0], [sx, -11.0], [sx, 17.5]);
    }
    for (const [cx, cz] of colPositions) {
      mbGlow.addRing(cx, DECK_Y + 0.565, cz, 0.39, 0.48, 0.03, 16, colAmber, {
        groundY: DECK_Y,
        aoStrength: 0.01,
      });
      mbGlow.addRing(cx, 7.33, cz, 0.34, 0.46, 0.04, 16, colAmber, {
        groundY: 7.0,
        aoStrength: 0.01,
      });
    }

    // Suspended Theatrical Lighting Box-Truss & 12 Warm Fresnel Stage Spotlights (Z = -10.8, Y = 8.45 m)
    mbHousing.addTube(
      [
        [-8.0, 8.45, -10.8],
        [0.0, 8.45, -10.8],
        [8.0, 8.45, -10.8],
      ],
      0.065,
      8,
      colSteelDark
    );
    for (let s = 0; s < 12; s++) {
      const sx = -6.8 + (s / 11) * 13.6;
      mbHousing.addCylinder(sx, 8.08, -10.8, 0.09, 0.08, 0.32, 10, colSteelDark);
      mbGlow.addCylinder(sx, 8.05, -10.8, 0.08, 0.08, 0.03, 10, colAmber, { aoStrength: 0.01 });
    }

    // Submerged Warm Amber Linear Cove Strips inside both Reflecting Pools & Amphitheater Step Grazers
    for (const side of [-1, 1]) {
      mbGlow.addBox(side * 18.3, DECK_Y + 0.30, -0.5, 0.08, 0.05, 36.6, colAmber, {
        groundY: DECK_Y,
        aoStrength: 0.01,
      });
    }

    childNodes.push(scene.addNode({ name: "Warm_Column_Uplights", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 9. Root Node (BicentenarioPergola_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "BicentenarioPergola_Root",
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
    builderScript: "build_I16.mjs",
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
  console.log("Built I16:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildI16();
