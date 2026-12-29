#!/usr/bin/env node
/**
 * Wave-3 Vehicle Shard Builder: A01 — Tren Ligero SITEUR Linea 1 Articulado 3-Car HD
 * 44-Meter Three-Car Articulated Light-Rail Consist on Ballasted Track Plinth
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
const entry = (queueData.shards || []).find((s) => s.id === "A01");
if (!entry) {
  throw new Error("Shard A01 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function aoShade(y, ny, groundY = 0.0, aoStr = 0.32) {
  const h = Math.max(0, y - groundY);
  const gFade = 1.0 - aoStr + aoStr * (1.0 - Math.exp(-h / 2.0));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir, 0.26, 1.06);
}

/**
 * Pole-safe lathe around horizontal X axis centered at (cx, cy, cz) for flanged rail wheels.
 */
function addLatheX(mb, cx, cy, cz, profileRX, segs, rgba, groundY = 0.2) {
  const nSeg = Math.max(8, segs);
  let accum = 0.0;

  for (let s = 0; s < profileRX.length - 1; s++) {
    const [r0, x0] = profileRX[s];
    const [r1, x1] = profileRX[s + 1];
    const dr = r1 - r0;
    const dx = x1 - x0;
    const len = Math.hypot(dr, dx);
    if (len < 1e-7) continue;

    const nxBase = -dr / len;
    const nrBase = dx / len;

    const row0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const py = cy + r0 * sa;
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(
        cx + x0,
        py,
        cz + r0 * ca,
        nxBase,
        ny,
        nz,
        accum * 0.8,
        i / nSeg,
        shadeColor(rgba, aoShade(py, ny, groundY))
      );
    }
    const row1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const py = cy + r1 * sa;
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(
        cx + x1,
        py,
        cz + r1 * ca,
        nxBase,
        ny,
        nz,
        (accum + len) * 0.8,
        i / nSeg,
        shadeColor(rgba, aoShade(py, ny, groundY))
      );
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (deg0) {
        mb.addTriangle(row0 + i, row1 + i, row1 + i + 1);
      } else if (deg1) {
        mb.addTriangle(row0 + i, row1 + i, row0 + i + 1);
      } else {
        mb.addQuad(row0 + i, row1 + i, row1 + i + 1, row0 + i + 1);
      }
    }
    accum += len;
  }
}

/**
 * Extrude a 2D [x, y] closed cross-section along Z across `zStations` (with optional [scaleX, scaleY, yShift] per station)
 * using shared ring vertices for sleek aerodynamic train carbody shells and accordion pleats.
 */
function addCarbodyLoft(mb, profileXY, stationsZ, rgba, closeCaps = true) {
  const nPts = profileXY.length;
  const ringStarts = [];

  // Precompute 2D outward normals in XY plane (assuming profileXY winds CCW when viewed from +Z)
  const normsXY = profileXY.map((p, i) => {
    const nxt = profileXY[(i + 1) % nPts];
    const prv = profileXY[(i + nPts - 1) % nPts];
    const tx = nxt[0] - prv[0];
    const ty = nxt[1] - prv[1];
    const len = Math.hypot(tx, ty) || 1;
    return [ty / len, -tx / len];
  });

  for (let k = 0; k < stationsZ.length; k++) {
    const st = stationsZ[k];
    const z = st.z;
    const sx = st.sx ?? 1.0;
    const sy = st.sy ?? 1.0;
    const yOff = st.yOff ?? 0.0;
    const yCenter = 2.05;

    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= nPts; i++) {
      const idx = i % nPts;
      const wx = profileXY[idx][0] * sx;
      const wy = yCenter + (profileXY[idx][1] - yCenter) * sy + yOff;
      const [nx, ny] = normsXY[idx];
      mb.addVertex(
        wx,
        wy,
        z,
        nx,
        ny,
        0,
        i / nPts,
        z * 0.25,
        shadeColor(rgba, aoShade(wy, ny, 0.35, 0.26))
      );
    }
  }

  for (let k = 0; k < ringStarts.length - 1; k++) {
    const a0 = ringStarts[k];
    const b0 = ringStarts[k + 1];
    for (let i = 0; i < nPts; i++) {
      // Stations run from smaller Z to larger Z (+Z), profile is CCW in XY -> outward face
      mb.addQuad(a0 + i, a0 + i + 1, b0 + i + 1, b0 + i);
    }
  }

  if (closeCaps && stationsZ.length >= 2) {
    for (const [st, nzCap] of [
      [stationsZ[0], -1],
      [stationsZ[stationsZ.length - 1], 1],
    ]) {
      const z = st.z;
      const sx = st.sx ?? 1.0;
      const sy = st.sy ?? 1.0;
      const yOff = st.yOff ?? 0.0;
      const yCenter = 2.05;
      const cCap = shadeColor(rgba, 0.92);
      const centerIdx = mb.vertexCount;
      mb.addVertex(0, yCenter + yOff, z, 0, 0, nzCap, 0.5, 0.5, cCap);
      const rimStart = mb.vertexCount;
      for (let i = 0; i <= nPts; i++) {
        const idx = i % nPts;
        const wx = profileXY[idx][0] * sx;
        const wy = yCenter + (profileXY[idx][1] - yCenter) * sy + yOff;
        mb.addVertex(wx, wy, z, 0, 0, nzCap, 0.5 + wx * 0.3, 0.5 + (wy - yCenter) * 0.3, cCap);
      }
      for (let i = 0; i < nPts; i++) {
        if (nzCap > 0) {
          mb.addTriangle(centerIdx, rimStart + i, rimStart + i + 1);
        } else {
          mb.addTriangle(centerIdx, rimStart + i + 1, rimStart + i);
        }
      }
    }
  }
}

/**
 * Smooth CCW 20-point curved SITEUR L1 carbody cross-section in XY (width 2.64 m, Y = 0.88 .. 3.24 m).
 */
const L1_BODY_PROFILE = [
  [-1.08, 0.88],
  [1.08, 0.88],
  [1.22, 0.96],
  [1.30, 1.14],
  [1.32, 1.50],
  [1.32, 1.95],
  [1.30, 2.45],
  [1.26, 2.86],
  [1.16, 3.04],
  [0.96, 3.16],
  [0.56, 3.24],
  [-0.56, 3.24],
  [-0.96, 3.16],
  [-1.16, 3.04],
  [-1.26, 2.86],
  [-1.30, 2.45],
  [-1.32, 1.95],
  [-1.32, 1.50],
  [-1.30, 1.14],
  [-1.22, 0.96],
];

/**
 * Build passenger car livery bands, HVAC roof fairings, resistor cooling fins, interior seats & grab straps.
 */
function populateCoachDetails(mbCrimson, mbBronze, mbIvory, mbInterior, zStart, zEnd, colRed, colBronze, colIvory, colDark) {
  const zMid = (zStart + zEnd) * 0.5;
  const len = zEnd - zStart;

  // Crimson lower livery skirt & upper cant-rail crimson ribbon + SITEUR bronze beltline stripe
  for (const side of [-1, 1]) {
    mbCrimson.addBox(side * 1.315, 1.44, zMid, 0.035, 0.74, len - 0.12, colRed, { groundY: 0.4, aoStrength: 0.22 });
    mbBronze.addBox(side * 1.326, 1.83, zMid, 0.025, 0.08, len - 0.10, colBronze, { groundY: 0.4 });
    mbCrimson.addBox(side * 1.255, 2.94, zMid, 0.04, 0.22, len - 0.14, colRed, { groundY: 1.5 });
  }

  // Rooftop Aerodynamic HVAC Air-Conditioning Pod + Dual Rotary Fan Grilles + Dynamic Braking Resistor Fin Bank
  mbIvory.addBox(0, 3.33, zMid, 1.62, 0.20, Math.min(3.8, len * 0.36), colIvory, { groundY: 2.8 });
  for (const fanZ of [zMid - 0.85, zMid + 0.85]) {
    mbInterior.addRing(0, 3.43, fanZ, 0.12, 0.48, 0.03, 18, colDark);
    mbInterior.addCylinder(0, 3.43, fanZ, 0.12, 0.12, 0.035, 12, colBronze);
  }
  const resZ = zMid + (zStart > 0 ? -2.9 : 2.9);
  mbInterior.addBox(0, 3.30, resZ, 1.18, 0.12, 1.68, colDark);
  for (let rf = 0; rf < 18; rf++) {
    mbBronze.addBox(0, 3.38, resZ - 0.76 + (rf / 17) * 1.52, 1.10, 0.09, 0.024, colIvory);
  }

  // Longitudinal Overhead Stainless Grab Rails & Hanging Passenger Hand-Strap Loops
  for (const side of [-1, 1]) {
    mbBronze.addTube(
      [
        [side * 0.48, 2.82, zStart + 0.6],
        [side * 0.48, 2.82, zMid],
        [side * 0.48, 2.82, zEnd - 0.6],
      ],
      0.018,
      6,
      colIvory
    );
  }

  // Sculpted Passenger Seats, Seat Pedestals & Stainless Grab Stanchions inside the Coach
  const nRows = Math.max(5, Math.floor(len / 1.35));
  const stepZ = (len - 1.4) / nRows;
  for (let r = 0; r < nRows; r++) {
    const sz = zStart + 0.7 + (r + 0.5) * stepZ;
    for (const side of [-1, 1]) {
      mbCrimson.addBox(side * 0.94, 1.28, sz, 0.52, 0.10, 0.46, colRed);
      mbCrimson.addBox(side * 1.15, 1.56, sz, 0.10, 0.48, 0.44, shadeColor(colRed, 0.90));
      mbInterior.addCylinder(side * 0.88, 0.96, sz, 0.035, 0.035, 0.28, 6, colDark);
      // Hanging ergonomic grab strap loop
      mbBronze.addRing(side * 0.48, 2.64, sz, 0.038, 0.056, 0.02, 8, colBronze);
    }
    if (r % 2 === 0) {
      mbBronze.addCylinder(0.0, 1.02, sz, 0.022, 0.022, 2.08, 8, colIvory, {
        capBottom: false,
        capTop: false,
      });
    }
  }
}

/**
 * Build aerodynamic driving cab nose (+Z when dir = +1, -Z when dir = -1).
 */
function populateDrivingCabNose(mbIvory, mbCrimson, mbDark, mbGlass, zNeck, dir, colIvory, colRed, colDark, colBronze) {
  // Multi-station tapered nose cone from zNeck (e.g. ±18.6) out to ±21.45 m
  const stations =
    dir > 0
      ? [
          { z: zNeck, sx: 1.0, sy: 1.0, yOff: 0.0 },
          { z: zNeck + 1.15, sx: 0.96, sy: 0.95, yOff: -0.04 },
          { z: zNeck + 2.15, sx: 0.86, sy: 0.78, yOff: -0.18 },
          { z: zNeck + 2.78, sx: 0.70, sy: 0.46, yOff: -0.44 },
        ]
      : [
          { z: zNeck - 2.78, sx: 0.70, sy: 0.46, yOff: -0.44 },
          { z: zNeck - 2.15, sx: 0.86, sy: 0.78, yOff: -0.18 },
          { z: zNeck - 1.15, sx: 0.96, sy: 0.95, yOff: -0.04 },
          { z: zNeck, sx: 1.0, sy: 1.0, yOff: 0.0 },
        ];
  addCarbodyLoft(mbIvory, L1_BODY_PROFILE, stations, colIvory, true);

  // Crimson aerodynamic nose apron, anti-climber bumper & Scharfenberg automatic coupler
  mbCrimson.addBox(0, 1.18, zNeck + dir * 2.52, 1.92, 0.52, 0.62, colRed, { groundY: 0.4 });
  mbDark.addBox(0, 0.92, zNeck + dir * 2.74, 1.98, 0.24, 0.24, colDark, { groundY: 0.4 });
  // Scharfenberg coupler shaft & coupling head reaching Z = ±21.78 m
  mbDark.addTube(
    [
      [0, 0.86, zNeck + dir * 2.65],
      [0, 0.86, zNeck + dir * 3.12],
    ],
    0.075,
    10,
    colDark
  );
  mbDark.addBox(0, 0.86, zNeck + dir * 3.14, 0.34, 0.24, 0.16, colBronze);

  // Panoramic Raked Driver Windshield, Wiper & Operator Console
  const wZ0 = zNeck + dir * 2.46;
  const wZ1 = zNeck + dir * 1.18;
  const pBL = [-0.96, 1.54, wZ0];
  const pBR = [0.96, 1.54, wZ0];
  const pTR = [0.98, 2.68, wZ1];
  const pTL = [-0.98, 2.68, wZ1];
  if (dir > 0) {
    mbGlass.addFlatQuad(pBL, pBR, pTR, pTL, shadeColor(colDark, 1.16), { groundY: 1.2, aoStrength: 0.08 });
  } else {
    mbGlass.addFlatQuad(pBR, pBL, pTL, pTR, shadeColor(colDark, 1.16), { groundY: 1.2, aoStrength: 0.08 });
  }

  // Dual pantograph windshield wiper + twin cantilevered side cab mirrors
  mbDark.addTube(
    [
      [0.0, 1.56, wZ0 + dir * 0.03],
      [0.24, 2.34, (wZ0 + wZ1) * 0.5 + dir * 0.03],
    ],
    0.016,
    5,
    colDark
  );
  for (const side of [-1, 1]) {
    mbDark.addTube(
      [
        [side * 1.22, 2.42, zNeck + dir * 1.05],
        [side * 1.36, 2.36, zNeck + dir * 1.32],
        [side * 1.36, 1.98, zNeck + dir * 1.32],
      ],
      0.018,
      6,
      colDark
    );
    mbCrimson.addBox(side * 1.36, 2.12, zNeck + dir * 1.32, 0.06, 0.30, 0.14, colRed);
  }
}

function buildA01() {
  const scene = new GltfSceneBuilder("A01_Tren_Ligero_SITEUR_L1_3Car");

  // Authentic SITEUR Linea 1 Crimson-and-Ivory Light-Rail PBR Materials (100% Zero-Blue)
  const matCrimsonL1 = scene.addMaterial("Rojo_SITEUR_Linea1", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.28,
  });
  const matIvoryBody = scene.addMaterial("Marfil_Carroceria_SITEUR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.10,
    roughnessFactor: 0.32,
  });
  const matCharcoalBogie = scene.addMaterial("Grafito_Bogies_Fuelles", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.62,
  });
  const matRailSteel = scene.addMaterial("Acero_Rieles_Pantografo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matBronzeCopper = scene.addMaterial("Cobre_Pantografo_Franja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.30,
  });
  const matTintedGlass = scene.addMaterial("Cristal_Ahumado_Tren", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.46,
    roughnessFactor: 0.12,
  });
  const matBallastStone = scene.addMaterial("Balasto_Y_Durmientes_Concreto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.90,
  });
  const matAmberMatrix = scene.addMaterial("Letrero_LED_Ambar_Ruta", {
    baseColorFactor: [1, 0.86, 0.44, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.60, 0.12],
  });

  // Palette from WORK_QUEUE.json (#C83226, #F2EAE0, #2E2C2A, #D8914E, #FFB74D, #5E5A54)
  const colCrimson = hexToLinear("#C83226");
  const colIvory = hexToLinear("#F2EAE0");
  const colCharcoal = hexToLinear("#2E2C2A");
  const colBronze = hexToLinear("#D8914E");
  const colAmberLed = hexToLinear("#FFB74D");
  const colBallastGrey = hexToLinear("#5E5A54");

  const colBrightSteel = shadeColor(colIvory, 0.88);
  const colSleeperConcrete = shadeColor(colIvory, 0.74);

  const RAIL_TOP_Y = 0.36; // Top of Vignoles steel running rails
  const GAUGE_HALF_X = 0.7175; // Standard 1.435 m gauge

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Ballasted_Rail_Track_Plinth (2.75 x 44.0 m grounded at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ballasted_Rail_Track_Plinth");
    const mbBallast = grp.addPrimitive(matBallastStone, "trapezoidal_ballast_and_sleepers");
    const mbRail = grp.addPrimitive(matRailSteel, "vignoles_steel_rails_and_clips");

    // Trapezoidal Ballasted Roadbed Plinth grounded strictly at Y = 0.0000 m (width 2.75 m, length 44.0 m)
    const ballastProf = [
      [-1.375, 0.0],
      [1.375, 0.0],
      [1.22, 0.18],
      [-1.22, 0.18],
    ];
    const bStations = [];
    for (let s = 0; s <= 22; s++) {
      bStations.push({ z: -22.0 + s * 2.0 });
    }
    // Note: ballastProf winds CCW around Y=0.09 -> build extruded trapezoidal prism manually for exact Y=0.0000 base!
    for (let s = 0; s < 22; s++) {
      const z0 = -22.0 + s * 2.0;
      const z1 = z0 + 2.0;
      const cB = shadeColor(colBallastGrey, 0.94 + (s % 2) * 0.08);
      // Top, right slope, left slope, bottom
      mbBallast.addFlatQuad([-1.20, 0.18, z1], [1.20, 0.18, z1], [1.20, 0.18, z0], [-1.20, 0.18, z0], cB, {
        groundY: 0.0,
      });
      mbBallast.addFlatQuad([1.375, 0.0, z1], [1.375, 0.0, z0], [1.20, 0.18, z0], [1.20, 0.18, z1], cB, {
        groundY: 0.0,
      });
      mbBallast.addFlatQuad([-1.375, 0.0, z0], [-1.375, 0.0, z1], [-1.20, 0.18, z1], [-1.20, 0.18, z0], cB, {
        groundY: 0.0,
      });
    }
    // End caps at Z = ±22.0 m
    mbBallast.addFlatQuad([-1.375, 0.0, 22.0], [1.375, 0.0, 22.0], [1.20, 0.18, 22.0], [-1.20, 0.18, 22.0], colBallastGrey);
    mbBallast.addFlatQuad([1.375, 0.0, -22.0], [-1.375, 0.0, -22.0], [-1.20, 0.18, -22.0], [1.20, 0.18, -22.0], colBallastGrey);
    void ballastProf;
    void bStations;

    // 96 Monoblock Concrete Sleepers (Durmientes) + 384 Sculpted Pandrol Spring-Clip Fasteners along the 44 m Track
    const nSleepers = 96;
    for (let i = 0; i < nSleepers; i++) {
      const sz = -21.6 + (i / (nSleepers - 1)) * 43.2;
      mbBallast.addBox(0, 0.21, sz, 2.38, 0.09, 0.25, colSleeperConcrete, {
        skipBottom: true,
        groundY: 0.0,
        aoStrength: 0.26,
      });
      for (const rx of [-GAUGE_HALF_X, GAUGE_HALF_X]) {
        mbRail.addBox(rx, 0.26, sz, 0.24, 0.02, 0.22, colCharcoal, { skipBottom: true, groundY: 0.0 });
        for (const cOff of [-0.09, 0.09]) {
          mbRail.addTube(
            [
              [rx + cOff, 0.265, sz - 0.06],
              [rx + cOff * 0.72, 0.285, sz],
              [rx + cOff, 0.265, sz + 0.06],
            ],
            0.012,
            4,
            colCharcoal
          );
        }
      }
    }

    // Twin Standard-Gauge Vignoles Steel Running Rails + Inner Safety Check-Rails (Contrarieles)
    for (const rx of [-GAUGE_HALF_X, GAUGE_HALF_X]) {
      mbRail.addBox(rx, 0.275, 0, 0.14, 0.022, 43.8, shadeColor(colBallastGrey, 0.85), {
        skipBottom: true,
        groundY: 0.0,
      });
      mbRail.addBox(rx, 0.312, 0, 0.036, 0.056, 43.8, shadeColor(colBallastGrey, 0.90), {
        skipBottom: true,
        groundY: 0.0,
      });
      mbRail.addBox(rx, 0.348, 0, 0.072, 0.024, 43.8, colBrightSteel, { groundY: 0.0, aoStrength: 0.10 });

      const checkX = rx - Math.sign(rx) * 0.16;
      mbRail.addBox(checkX, 0.31, 0, 0.045, 0.085, 43.6, shadeColor(colBallastGrey, 0.82), {
        skipBottom: true,
        groundY: 0.0,
      });
    }

    // 2 Trackside ATP Signaling Balise Transponders mounted on sleepers
    for (const bz of [-11.5, 11.5]) {
      mbBallast.addBox(0, 0.27, bz, 0.44, 0.05, 0.52, colBronze, { skipBottom: true, groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Ballasted_Rail_Track_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Lead_Driving_Cab_Car (+Z Car 1: Z in [+6.65, +21.78])
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Lead_Driving_Cab_Car");
    const mbIvory = grp.addPrimitive(matIvoryBody, "lead_car_ivory_shell");
    const mbCrimson = grp.addPrimitive(matCrimsonL1, "lead_car_crimson_livery");
    const mbBronze = grp.addPrimitive(matBronzeCopper, "lead_car_bronze_stripes");
    const mbDark = grp.addPrimitive(matCharcoalBogie, "lead_car_nose_coupler_and_trim");
    const mbGlass = grp.addPrimitive(matTintedGlass, "lead_car_cab_windshield");

    const zStart = 6.65;
    const zNeck = 18.65;
    const stations = [];
    for (let s = 0; s <= 12; s++) {
      stations.push({ z: zStart + (zNeck - zStart) * (s / 12) });
    }
    addCarbodyLoft(mbIvory, L1_BODY_PROFILE, stations, colIvory, true);
    populateCoachDetails(mbCrimson, mbBronze, mbIvory, mbDark, zStart, zNeck, colCrimson, colBronze, colIvory, colCharcoal);
    populateDrivingCabNose(mbIvory, mbCrimson, mbDark, mbGlass, zNeck, 1, colIvory, colCrimson, colCharcoal, colBronze);

    childNodes.push(scene.addNode({ name: "Lead_Driving_Cab_Car", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Center_Articulated_Coach (Car 2: Z in [-5.55, +5.55])
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Center_Articulated_Coach");
    const mbIvory = grp.addPrimitive(matIvoryBody, "center_coach_ivory_shell");
    const mbCrimson = grp.addPrimitive(matCrimsonL1, "center_coach_crimson_livery");
    const mbBronze = grp.addPrimitive(matBronzeCopper, "center_coach_bronze_stripes");
    const mbDark = grp.addPrimitive(matCharcoalBogie, "center_coach_underfloor_boxes");

    const zStart = -5.55;
    const zEnd = 5.55;
    const stations = [];
    for (let s = 0; s <= 12; s++) {
      stations.push({ z: zStart + (zEnd - zStart) * (s / 12) });
    }
    addCarbodyLoft(mbIvory, L1_BODY_PROFILE, stations, colIvory, true);
    populateCoachDetails(mbCrimson, mbBronze, mbIvory, mbDark, zStart, zEnd, colCrimson, colBronze, colIvory, colCharcoal);

    // Underfloor Auxiliary Inverter & Battery Equipment Enclosures
    for (const side of [-1, 1]) {
      mbDark.addBox(side * 0.88, 0.72, -1.6, 0.56, 0.34, 1.85, colCharcoal);
      mbDark.addBox(side * 0.88, 0.72, 1.6, 0.56, 0.34, 1.85, colCharcoal);
    }

    childNodes.push(scene.addNode({ name: "Center_Articulated_Coach", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Tail_Driving_Cab_Car (-Z Car 3: Z in [-21.78, -6.65])
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tail_Driving_Cab_Car");
    const mbIvory = grp.addPrimitive(matIvoryBody, "tail_car_ivory_shell");
    const mbCrimson = grp.addPrimitive(matCrimsonL1, "tail_car_crimson_livery");
    const mbBronze = grp.addPrimitive(matBronzeCopper, "tail_car_bronze_stripes");
    const mbDark = grp.addPrimitive(matCharcoalBogie, "tail_car_nose_coupler_and_trim");
    const mbGlass = grp.addPrimitive(matTintedGlass, "tail_car_cab_windshield");

    const zNeck = -18.65;
    const zEnd = -6.65;
    const stations = [];
    for (let s = 0; s <= 12; s++) {
      stations.push({ z: zNeck + (zEnd - zNeck) * (s / 12) });
    }
    addCarbodyLoft(mbIvory, L1_BODY_PROFILE, stations, colIvory, true);
    populateCoachDetails(mbCrimson, mbBronze, mbIvory, mbDark, zNeck, zEnd, colCrimson, colBronze, colIvory, colCharcoal);
    populateDrivingCabNose(mbIvory, mbCrimson, mbDark, mbGlass, zNeck, -1, colIvory, colCrimson, colCharcoal, colBronze);

    childNodes.push(scene.addNode({ name: "Tail_Driving_Cab_Car", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Twin_Accordion_Gangways (44 sculpted 3D pleated bellows linking the 3 cars)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Accordion_Gangways");
    const mbBellows = grp.addPrimitive(matCharcoalBogie, "pleated_elastomeric_accordion_bellows");
    const mbHardware = grp.addPrimitive(matRailSteel, "intercar_dampers_and_turntables");

    // Gangway 1 at Z = +6.10 (spanning +5.54 .. +6.66), Gangway 2 at Z = -6.10 (spanning -6.66 .. -5.54)
    for (const gzCenter of [-6.10, 6.10]) {
      const z0 = gzCenter - 0.56;
      const z1 = gzCenter + 0.56;
      const nPleats = 22;
      const pleatStations = [];
      for (let k = 0; k <= nPleats * 2; k++) {
        const z = z0 + ((z1 - z0) * k) / (nPleats * 2);
        const isPeak = k % 2 === 1;
        pleatStations.push({
          z,
          sx: isPeak ? 0.94 : 0.87,
          sy: isPeak ? 0.95 : 0.89,
          yOff: 0.0,
        });
      }
      addCarbodyLoft(mbBellows, L1_BODY_PROFILE, pleatStations, colCharcoal, false);

      // Rooftop yaw-damper hydraulic cylinders bridging across gangway roof
      for (const side of [-1, 1]) {
        mbHardware.addTube(
          [
            [side * 0.72, 3.24, z0 - 0.12],
            [side * 0.72, 3.24, z1 + 0.12],
          ],
          0.036,
          6,
          colBrightSteel
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Twin_Accordion_Gangways", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Dual_Rooftop_Pantographs (2 articulated diamond/single-arm HV pantographs)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Dual_Rooftop_Pantographs");
    const mbSteel = grp.addPrimitive(matRailSteel, "pantograph_articulated_arms");
    const mbCopper = grp.addPrimitive(matBronzeCopper, "pantograph_collector_horns_and_hv_bus");
    const mbIns = grp.addPrimitive(matIvoryBody, "porcelain_hv_roof_insulators");

    // Mounted atop Lead Car (Z = +13.6 m, dir = +1) & Tail Car (Z = -13.6 m, dir = -1), reaching exact Y = 3.89 m!
    for (const [pz, dir] of [
      [13.6, 1],
      [-13.6, -1],
    ]) {
      const yRoof = 3.24;

      // 4 Ribbed Porcelain HV Post Insulators supporting Pantograph Base Frame
      for (const [ix, iz] of [
        [-0.48, -0.52],
        [0.48, -0.52],
        [-0.48, 0.52],
        [0.48, 0.52],
      ]) {
        mbIns.addLathe(
          ix,
          yRoof,
          pz + iz,
          [
            [0.08, 0.0],
            [0.09, 0.04],
            [0.05, 0.07],
            [0.09, 0.10],
            [0.05, 0.13],
            [0.09, 0.16],
            [0.06, 0.19],
          ],
          12,
          colIvory,
          { groundY: 3.0 }
        );
      }

      // Tubular Base Mounting Frame at Y = 3.43 m
      const yFrame = yRoof + 0.19;
      mbSteel.addBox(0, yFrame, pz, 1.06, 0.05, 1.16, colCharcoal);

      // Articulated Lower Arm -> Knee Joint -> Upper V-Arms rising to Collector Head at Y = 3.88 m!
      const zHinge = pz - dir * 0.42;
      const zKnee = pz + dir * 0.56;
      const yKnee = 3.66;
      const zPan = pz - dir * 0.12;
      const yPan = 3.87;

      // Lower central main boom + pneumatic raise cylinder + balance rod
      mbSteel.addTube(
        [
          [0, yFrame + 0.03, zHinge],
          [0, yKnee, zKnee],
        ],
        0.038,
        8,
        colCrimson
      );
      mbSteel.addTube(
        [
          [0.14, yFrame + 0.03, zHinge + dir * 0.12],
          [0.10, yKnee - 0.03, zKnee - dir * 0.06],
        ],
        0.018,
        6,
        colBrightSteel
      );
      mbCopper.addCylinder(0, yFrame + 0.02, pz, 0.07, 0.07, 0.14, 12, colCharcoal);

      // Twin splayed upper diamond arms from Knee Joint up to Collector Bow
      for (const side of [-1, 1]) {
        mbSteel.addTube(
          [
            [side * 0.08, yKnee, zKnee],
            [side * 0.44, yPan - 0.02, zPan],
          ],
          0.024,
          7,
          colBrightSteel
        );
      }

      // Twin Copper-Graphite Collector Pan Strips & Curved End Horns (reaches Y = 3.895 m!)
      for (const stripOff of [-0.14, 0.14]) {
        const panPts = [
          [-0.92, yPan - 0.08, zPan + stripOff],
          [-0.72, yPan + 0.01, zPan + stripOff],
          [0.0, yPan + 0.02, zPan + stripOff],
          [0.72, yPan + 0.01, zPan + stripOff],
          [0.92, yPan - 0.08, zPan + stripOff],
        ];
        mbCopper.addTube(panPts, 0.020, 6, colBronze);
      }
      mbSteel.addBox(0, yPan - 0.01, zPan, 1.44, 0.03, 0.34, colBrightSteel);

      // Rooftop High-Voltage Copper Busbar Cable & Surge Arrestor routing toward Gangways
      mbCopper.addTube(
        [
          [0.52, yRoof + 0.08, pz],
          [0.52, yRoof + 0.08, pz - dir * 3.5],
          [0.52, yRoof + 0.08, pz - dir * 6.8],
        ],
        0.024,
        6,
        colCrimson
      );
    }

    childNodes.push(scene.addNode({ name: "Dual_Rooftop_Pantographs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Four_Bogie_Wheel_Trucks (4 dual-axle bogies = 16 flanged steel rail wheels)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Four_Bogie_Wheel_Trucks");
    const mbFrame = grp.addPrimitive(matCharcoalBogie, "bogie_frames_and_suspensions");
    const mbWheel = grp.addPrimitive(matRailSteel, "flanged_steel_rail_wheels_16x");
    const mbBrake = grp.addPrimitive(matCrimsonL1, "magnetic_track_brakes");

    const WHEEL_R = 0.35; // Tread rests on RAIL_TOP_Y = 0.36 m -> axle center Y = 0.71 m
    const AXLE_Y = RAIL_TOP_Y + WHEEL_R;
    const bogieZList = [16.40, 6.10, -6.10, -16.40];

    for (const bz of bogieZList) {
      // Twin axles per bogie (1.90 m wheelbase -> ±0.95 m)
      for (const azOff of [-0.95, 0.95]) {
        const az = bz + azOff;

        // Solid forged steel wheelset axle
        mbWheel.addTube(
          [
            [-0.84, AXLE_Y, az],
            [0.0, AXLE_Y, az],
            [0.84, AXLE_Y, az],
          ],
          0.068,
          10,
          colCharcoal
        );
        // Traction gearbox housing on axle
        mbFrame.addCylinder(0.18, AXLE_Y - 0.16, az, 0.18, 0.18, 0.32, 12, colCharcoal);

        // Left & Right Flanged Steel Rail Wheels via pole-safe addLatheX
        for (const isLeft of [true, false]) {
          const wx = isLeft ? GAUGE_HALF_X : -GAUGE_HALF_X;
          const prof = isLeft
            ? [
                [0.0, -0.07],
                [WHEEL_R * 0.45, -0.07],
                [WHEEL_R + 0.032, -0.065], // Inner rail flange!
                [WHEEL_R + 0.032, -0.042],
                [WHEEL_R, -0.032], // Conical running tread resting at Y = 0.36 m
                [WHEEL_R * 0.99, 0.055],
                [WHEEL_R * 0.80, 0.060],
                [WHEEL_R * 0.74, 0.030],
                [WHEEL_R * 0.34, 0.035],
                [WHEEL_R * 0.32, 0.068],
                [0.0, 0.068],
              ]
            : [
                [0.0, -0.068],
                [WHEEL_R * 0.32, -0.068],
                [WHEEL_R * 0.34, -0.035],
                [WHEEL_R * 0.74, -0.030],
                [WHEEL_R * 0.80, -0.060],
                [WHEEL_R * 0.99, -0.055],
                [WHEEL_R, 0.032],
                [WHEEL_R + 0.032, 0.042],
                [WHEEL_R + 0.032, 0.065],
                [WHEEL_R * 0.45, 0.07],
                [0.0, 0.07],
              ];
          addLatheX(mbWheel, wx, AXLE_Y, az, prof, 24, colBrightSteel, 0.25);
        }

        // Primary Axlebox Housings & Coil Springs outside wheels (X = ±0.92 m)
        for (const side of [-1, 1]) {
          mbFrame.addBox(side * 0.92, AXLE_Y + 0.02, az, 0.16, 0.22, 0.26, colCharcoal);
          mbFrame.addCylinder(side * 0.92, AXLE_Y + 0.12, az, 0.075, 0.075, 0.18, 10, colBallastGrey, {
            flutes: 5,
            rings: 3,
          });
        }
      }

      // Welded Bogie Side-Frames, Secondary Air-Spring Bolster & Electromagnetic Track-Brake Bars
      for (const side of [-1, 1]) {
        mbFrame.addBox(side * 0.92, AXLE_Y + 0.24, bz, 0.15, 0.16, 2.38, colCharcoal);
        // Secondary pneumatic bolster air-bag
        mbFrame.addCylinder(side * 0.86, AXLE_Y + 0.28, bz, 0.18, 0.19, 0.16, 14, colCharcoal);
        // Electromagnetic track-brake shoe suspended just above railhead between wheels
        mbBrake.addBox(side * GAUGE_HALF_X, RAIL_TOP_Y + 0.055, bz, 0.09, 0.09, 1.08, colCrimson);
      }
      mbFrame.addBox(0, AXLE_Y + 0.22, bz, 1.76, 0.18, 0.44, colCharcoal);
    }

    childNodes.push(scene.addNode({ name: "Four_Bogie_Wheel_Trucks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Glazed_Doors_And_Amber_Headsigns (40 door leaves, windows & LED headsigns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Glazed_Doors_And_Amber_Headsigns");
    const mbDoor = grp.addPrimitive(matCrimsonL1, "plug_sliding_passenger_door_frames");
    const mbGlass = grp.addPrimitive(matTintedGlass, "door_and_cabin_tinted_glazing");
    const mbFrame = grp.addPrimitive(matCharcoalBogie, "window_gaskets_and_bezels");
    const mbLed = grp.addPrimitive(matAmberMatrix, "amber_led_headsigns_and_headlamps");

    // 10 Bi-Parting Double Doorways per Side (4 on Lead Car, 2 on Center Coach, 4 on Tail Car)
    const doorCentersZ = [
      17.1, 13.9, 10.7, 7.9,
      2.6, -2.6,
      -7.9, -10.7, -13.9, -17.1,
    ];
    for (const side of [-1, 1]) {
      const dx = side * 1.318;
      for (const dz of doorCentersZ) {
        // Boarding threshold plate
        mbFrame.addBox(side * 1.30, 0.98, dz, 0.08, 0.06, 1.38, colBrightSteel);
        // Bi-parting left & right plug-door leaves
        for (const leafOff of [-0.33, 0.33]) {
          mbDoor.addBox(dx, 1.96, dz + leafOff, 0.045, 1.92, 0.63, colCrimson);
          mbGlass.addBox(dx + side * 0.012, 2.16, dz + leafOff, 0.03, 1.24, 0.46, shadeColor(colCharcoal, 1.18));
        }
        // Illuminated amber door-open touch button
        mbLed.addCylinder(dx + side * 0.025, 1.54, dz, 0.028, 0.028, 0.02, 8, colAmberLed);
      }
    }

    // Panoramic Tinted Passenger Windows fitted neatly between Doorways on all 3 Cars
    const windowCentersZ = [
      15.5, 12.3, 9.3,
      4.3, 0.0, -4.3,
      -9.3, -12.3, -15.5,
    ];
    for (const side of [-1, 1]) {
      const wx = side * 1.298;
      for (const wz of windowCentersZ) {
        const winW = Math.abs(wz) < 1.0 ? 3.20 : 1.56;
        mbFrame.addBox(wx, 2.34, wz, 0.04, 0.96, winW, colCharcoal);
        mbGlass.addBox(wx + side * 0.012, 2.34, wz, 0.03, 0.84, winW - 0.14, shadeColor(colCharcoal, 1.20));
      }
    }

    // Illuminated Amber LED Matrix Destination Headsigns ("L1 AUDITORIO / PERIFERICO SUR") & Head/Tail Lamps
    for (const [zNeck, dir] of [
      [18.65, 1],
      [-18.65, -1],
    ]) {
      // Forehead LED destination sign above cab windshield
      mbFrame.addBox(0, 2.82, zNeck + dir * 1.04, 1.32, 0.24, 0.12, colCharcoal);
      mbLed.addBox(0, 2.82, zNeck + dir * 1.10, 1.18, 0.16, 0.04, colAmberLed, { aoStrength: 0.01 });

      // Twin Dual-Projector Headlamp / Taillamp Clusters on Nose Apron
      for (const side of [-1, 1]) {
        const lx = side * 0.68;
        const lz = zNeck + dir * 2.81;
        mbFrame.addBox(lx, 1.22, lz, 0.36, 0.16, 0.06, colCharcoal);
        const lampCol = dir > 0 ? colAmberLed : colCrimson;
        mbLed.addSphere(lx - side * 0.07, 1.22, lz + dir * 0.03, 0.055, 0.055, 0.03, 7, 10, lampCol);
        mbLed.addSphere(lx + side * 0.08, 1.22, lz + dir * 0.03, 0.045, 0.045, 0.03, 7, 10, colAmberLed);
      }
    }

    // 6 Side Electronic Amber LED Route Display Boards (1 per car per side)
    for (const side of [-1, 1]) {
      for (const sz of [-12.3, 0.0, 12.3]) {
        mbFrame.addBox(side * 1.275, 2.94, sz, 0.05, 0.16, 1.08, colCharcoal);
        mbLed.addBox(side * 1.295, 2.94, sz, 0.03, 0.10, 0.96, colAmberLed, { aoStrength: 0.01 });
      }
    }

    childNodes.push(scene.addNode({ name: "Glazed_Doors_And_Amber_Headsigns", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 9. Root Node (SiteurL1_3Car_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "SiteurL1_3Car_Root",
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
    builderScript: "build_A01.mjs",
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
  console.log("Built A01:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildA01();
