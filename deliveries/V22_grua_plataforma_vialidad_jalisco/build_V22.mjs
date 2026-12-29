#!/usr/bin/env node
/**
 * Wave-3 Vehicle Shard Builder: V22 - Grua Plataforma Vialidad Jalisco
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Mechanical & civic fidelity (Grua Plataforma Hidraulica Vialidad Jalisco, 2.5 x 2.85 x 8.2 m):
 *   - Strictly Zero-Blue palette: Vialidad recovery amber-gold (#E89B2D), patrol ivory (#F2F0EC),
 *     charcoal chassis/rubber (#2E2C2A), crimson-terracotta warning chevron (#C84B31),
 *     brushed diamond-plate steel (#7A746E), and warm amber LED beacons (#FFB74D)
 *   - Heavy C-channel ladder frame, leaf-spring steer & banjo rear axles, diesel tank, rear wheel-lift
 *     stinger bar, and 6 X-lathed 295/80R22.5 commercial tires (2 front + 4 dual rear) grounded at Y = 0.0000 m
 *   - Sculpted medium-duty commercial recovery cab in ivory & amber livery with slatted grille,
 *     heavy push bumper with D-shackles, panoramic warm-smoked glass, interior seats/wheel, & West-Coast mirrors
 *   - 5.15 m steel rollback flatbed deck with rear beaver-tail bevel ramp, traction ribs, stake pockets,
 *     twin hydraulic tilt/slide cylinders, and alternating amber/crimson conspicuity strips
 *   - Welded steel headache pylon with protective mesh & work lights + 8-ton planetary hydraulic winch
 *     with 22-turn wound wire-rope drum, roller fairlead, and forged recovery hook
 *   - Under-deck diamond-plate toolboxes with T-latches, 3-lever hydraulic valve station, stowed loading ramps & wheel chocks
 *   - Stacked orange traffic cones on spindle rack, forged J-hook bridle chains, ratchet straps & fire extinguisher
 *   - Full-width rooftop multi-module Amber & Crimson LED emergency lightbar + pylon corner beacons
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "V22";
const BUILDER_NAME = "build_V22.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStrength = 0.36, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStrength) + aoStrength * (1.0 - Math.exp(-h / 1.25));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.25, 1.06));
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * Revolve a 2D [lx, r] profile around the horizontal X axis through (xOffset, cy, cz).
 * When segs % 4 === 0 and phase = 0, angle 3*PI/2 hits sin = -1.000000, landing lowest vertex at cy - rMax.
 */
function addLatheX(mb, xOffset, cy, cz, profileXR, segs, rgba, opts = {}) {
  const nSeg = Math.max(4, segs);
  const phase = opts.phase ?? 0.0;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.36;
  const extra = opts.extraAO ?? 1.0;

  let accumS = 0.0;
  for (let s = 0; s < profileXR.length - 1; s++) {
    const [lx0, r0] = profileXR[s];
    const [lx1, r1] = profileXR[s + 1];
    const dx = lx1 - lx0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr);
    if (segLen < 1e-7) continue;

    const nx = -dr / segLen;
    const nr = dx / segLen;

    const v0Start = mb.vertexCount;
    const xA = xOffset + lx0;
    const xB = xOffset + lx1;
    const rMean = Math.max(0.05, (r0 + r1) * 0.5);

    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const yA = cy + r0 * sa;
      const zA = cz + r0 * ca;
      const ny = nr * sa;
      const nz = nr * ca;
      const u = (i / nSeg) * TAU * rMean;
      mb.addVertex(xA, yA, zA, nx, ny, nz, u, accumS, aoShade(rgba, yA, ny, groundY, aoStr, extra));
    }
    const v1Start = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const yB = cy + r1 * sa;
      const zB = cz + r1 * ca;
      const ny = nr * sa;
      const nz = nr * ca;
      const u = (i / nSeg) * TAU * rMean;
      mb.addVertex(xB, yB, zB, nx, ny, nz, u, accumS + segLen, aoShade(rgba, yB, ny, groundY, aoStr, extra));
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (deg0) mb.addTriangle(v0Start + i, v1Start + i, v1Start + i + 1);
      else if (deg1) mb.addTriangle(v0Start + i, v1Start + i, v0Start + i + 1);
      else mb.addQuad(v0Start + i, v1Start + i, v1Start + i + 1, v0Start + i + 1);
    }
    accumS += segLen;
  }
}

/**
 * Vertex-shared lofted surface across K stations of M 3D points each.
 */
function addLoftSurface(mb, stations, rgba, opts = {}) {
  const K = stations.length;
  if (K < 2) return;
  const M = stations[0].length;
  if (M < 2) return;
  const closed = Boolean(opts.closedLoop);
  const flip = Boolean(opts.flip);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const extra = opts.extraAO ?? 1.0;
  const cols = closed ? M + 1 : M;

  const ringStarts = [];
  for (let k = 0; k < K; k++) {
    const start = mb.vertexCount;
    ringStarts.push(start);
    const prevR = stations[Math.max(0, k - 1)];
    const nextR = stations[Math.min(K - 1, k + 1)];
    const curR = stations[k];

    for (let c = 0; c < cols; c++) {
      const j = c % M;
      const jPrev = closed ? (j - 1 + M) % M : Math.max(0, j - 1);
      const jNext = closed ? (j + 1) % M : Math.min(M - 1, j + 1);
      const p = curR[j];
      const tk = [nextR[j][0] - prevR[j][0], nextR[j][1] - prevR[j][1], nextR[j][2] - prevR[j][2]];
      const tj = [curR[jNext][0] - curR[jPrev][0], curR[jNext][1] - curR[jPrev][1], curR[jNext][2] - curR[jPrev][2]];
      let [nx, ny, nz] = norm3(...cross3(tk, tj));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      const col = opts.colorAt ? opts.colorAt(k / (K - 1), c / (cols - 1), p) : rgba;
      mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        c / (cols - 1), k / (K - 1),
        aoShade(col, p[1], ny, groundY, aoStr, extra)
      );
    }
  }

  for (let k = 0; k < K - 1; k++) {
    const a0 = ringStarts[k];
    const b0 = ringStarts[k + 1];
    for (let c = 0; c < cols - 1; c++) {
      if (!flip) mb.addQuad(a0 + c, b0 + c, b0 + c + 1, a0 + c + 1);
      else mb.addQuad(a0 + c, a0 + c + 1, b0 + c + 1, b0 + c);
    }
  }
}

function superEllipseRing(cx, cy, cz, rx, ry, power, nPts) {
  const pts = [];
  for (let i = 0; i < nPts; i++) {
    const a = (TAU * i) / nPts;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const lx = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / power) * rx;
    const ly = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / power) * ry;
    pts.push([cx + lx, cy + ly, cz]);
  }
  return pts;
}

function buildGruaVialidad() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V22_Grua_Plataforma_Vialidad_Jalisco");

  // Strictly Zero-Blue PBR Materials
  const matIvoryCab = scene.addMaterial("Cabina_Blanca_Vialidad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.26,
  });
  const matAmberBody = scene.addMaterial("Carroceria_Ambar_Grua", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.30,
  });
  const matChassisRubber = scene.addMaterial("Chasis_Y_Llantas_Charcoal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.76,
  });
  const matDiamondSteel = scene.addMaterial("Acero_Antiderrapante_Plataforma", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.38,
  });
  const matChromeAlloy = scene.addMaterial("Cromo_Rines_Y_Cilindros", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.20,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Cabina_Bronce", {
    baseColorFactor: [0.32, 0.28, 0.25, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.08,
  });
  const matAmberGlow = scene.addMaterial("Torreta_Y_Estrobos_Ambar", {
    baseColorFactor: [1.0, 0.84, 0.44, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.62, 0.12],
  });
  const matCrimsonGlow = scene.addMaterial("Calaveras_Y_Estrobos_Carmesi", {
    baseColorFactor: [0.95, 0.24, 0.15, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.92, 0.16, 0.08],
  });
  const matHeadlightGlow = scene.addMaterial("Faros_Delanteros_Calidos", {
    baseColorFactor: [1.0, 0.94, 0.82, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.84, 0.56],
  });

  // Strictly Zero-Blue Linear Colors (R >= G >= B everywhere)
  const colVialAmber = hexToLinear("#E89B2D");
  const colIvory = hexToLinear("#F2F0EC");
  const colCharcoal = hexToLinear("#2E2C2A");
  const colTireBlack = hexToLinear("#1E1C1A");
  const colCrimson = hexToLinear("#C84B31");
  const colSteel = hexToLinear("#7A746E");
  const colChrome = hexToLinear("#D6D0C7");
  const colGunmetal = hexToLinear("#4A4540");
  const colBeaconAmber = hexToLinear("#FFB74D");
  const colWarmLamp = hexToLinear("#FFF1D6");

  const childNodes = [];

  // Core recovery truck dimensions: 2.50 m (X) x 2.85 m (Y) x 8.20 m (Z), front faces +Z
  const zFrontAxle = 2.66;
  const zRearAxle = -2.12;
  const rWheel = 0.50; // 1.00 m diameter commercial 295/80R22.5 tires, grounded strictly at Y = 0.0000 m

  // =========================================================================
  // 1. Heavy_Chassis_And_Dual_Rear (Frame, Axles, Fuel Tank & 6 Heavy Wheels)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Heavy_Chassis_And_Dual_Rear");
    const mbDark = grp.addPrimitive(matChassisRubber, "chassis_frame_axles_and_tires");
    const mbAlloy = grp.addPrimitive(matChromeAlloy, "commercial_rims_and_tanks");
    const mbSteel = grp.addPrimitive(matDiamondSteel, "underlift_stinger_and_springs");

    // Heavy C-channel steel twin ladder chassis rails (Z = -3.82 -> +3.96 m, Y = 0.68..0.90 m)
    for (const sx of [-0.44, 0.44]) {
      mbDark.addBox(sx, 0.78, 0.06, 0.10, 0.22, 7.76, colCharcoal, {
        groundY: 0.0,
        aoStrength: 0.42,
      });
    }
    for (let c = 0; c < 8; c++) {
      const cz = -3.50 + c * 1.02;
      mbDark.addBox(0, 0.78, cz, 0.80, 0.16, 0.12, colGunmetal, { groundY: 0.0 });
    }

    // Front steer I-beam axle, rear heavy banjo differential pumpkin, leaf springs & driveshaft
    mbDark.addTube([[-0.96, rWheel, zFrontAxle], [0.96, rWheel, zFrontAxle]], 0.056, 10, colGunmetal, { groundY: 0.0 });
    mbDark.addTube([[-0.98, rWheel, zRearAxle], [0.98, rWheel, zRearAxle]], 0.078, 12, colGunmetal, { groundY: 0.0 });
    mbDark.addSphere(0, rWheel, zRearAxle, 0.22, 0.22, 0.23, 8, 12, colCharcoal, { groundY: 0.0 });
    mbSteel.addTube([[0, 0.62, 1.45], [0, rWheel + 0.04, zRearAxle + 0.18]], 0.046, 8, colSteel, { groundY: 0.0 });

    // Multi-leaf parabolic suspension spring packs front & rear
    for (const sx of [-0.52, 0.52]) {
      for (const az of [zFrontAxle, zRearAxle]) {
        mbSteel.addTube(
          [[sx, 0.69, az - 0.56], [sx, rWheel + 0.07, az], [sx, 0.69, az + 0.56]],
          0.036,
          6,
          colGunmetal,
          { groundY: 0.0 }
        );
      }
    }

    // Cylindrical Aluminum 200L Diesel Tank (-X side, Z = +0.35..+1.35 m) & DEF Tank (+X side)
    const tankStations = [];
    for (let k = 0; k <= 6; k++) {
      const tz = 0.32 + (k / 6) * 0.96;
      const rScale = k === 0 || k === 6 ? 0.88 : 1.0;
      tankStations.push(superEllipseRing(-0.78, 0.64, tz, 0.24 * rScale, 0.24 * rScale, 2.2, 16));
    }
    addLoftSurface(mbAlloy, tankStations, colChrome, { closedLoop: true, groundY: 0.0, aoStrength: 0.26 });
    mbDark.addBox(-0.78, 0.64, 0.54, 0.50, 0.50, 0.04, colCharcoal, { groundY: 0.0 });
    mbDark.addBox(-0.78, 0.64, 1.06, 0.50, 0.50, 0.04, colCharcoal, { groundY: 0.0 });
    // Right-side compressed air brake tanks & battery box
    mbDark.addBox(0.80, 0.68, 0.82, 0.44, 0.34, 0.72, colCharcoal, { groundY: 0.0 });

    // Rear Folded Hydraulic Wheel-Lift Tow Stinger (T-bar secondary tow underlift at Z = -3.92 m)
    mbSteel.addBox(0, 0.54, -3.55, 0.22, 0.16, 0.88, colSteel, { groundY: 0.0 });
    mbSteel.addBox(0, 0.48, -3.98, 1.78, 0.12, 0.16, colVialAmber, { groundY: 0.0 });
    for (const sx of [-0.78, 0.78]) {
      mbSteel.addBox(sx, 0.48, -4.02, 0.22, 0.16, 0.22, colCharcoal, { groundY: 0.0 });
    }

    // Quarter-round heavy rubber rear dually fenders & anti-spray mudflaps
    for (const sx of [-1, 1]) {
      const fStations = [];
      for (let k = 0; k <= 10; k++) {
        const a = -0.15 + (k / 10) * (Math.PI + 0.30);
        const fy = rWheel + 0.58 * Math.sin(a);
        const fz = zRearAxle + 0.58 * Math.cos(a);
        fStations.push([
          [sx * 0.58, fy, fz],
          [sx * 1.21, fy, fz],
        ]);
      }
      addLoftSurface(mbDark, fStations, colCharcoal, {
        flip: sx > 0,
        groundY: 0.0,
        aoStrength: 0.32,
      });
      // Rear mudflap behind dually wheels (minY = 0.14 m)
      mbDark.addBox(sx * 0.90, 0.34, zRearAxle - 0.60, 0.62, 0.40, 0.025, colCharcoal, { groundY: 0.0 });
      mbAlloy.addBox(sx * 0.90, 0.18, zRearAxle - 0.605, 0.58, 0.06, 0.03, colVialAmber, { groundY: 0.0 });
    }

    /**
     * Heavy-duty X-lathed 295/80R22.5 commercial truck wheel (exact minY = 0.0000 m when segs % 4 === 0)
     */
    const addCommercialWheel = (wx, wz, isFront, dishSign) => {
      const cy = rWheel;
      const hw = 0.142;
      const rRim = 0.295;

      // Multi-rib commercial highway/traction radial tire profile
      const tireProf = [
        [-hw * 0.76, rRim],
        [-hw * 0.96, rRim + 0.04],
        [-hw * 1.00, rRim + 0.10],
        [-hw * 0.94, rWheel - 0.025],
        [-hw * 0.72, rWheel],
        [-hw * 0.28, rWheel],
        [-hw * 0.22, rWheel - 0.010],
        [-hw * 0.14, rWheel],
        [hw * 0.14, rWheel],
        [hw * 0.22, rWheel - 0.010],
        [hw * 0.28, rWheel],
        [hw * 0.72, rWheel],
        [hw * 0.94, rWheel - 0.025],
        [hw * 1.00, rRim + 0.10],
        [hw * 0.96, rRim + 0.04],
        [hw * 0.76, rRim],
      ];
      addLatheX(mbDark, wx, cy, wz, tireProf, 48, colTireBlack, {
        groundY: 0.0,
        aoStrength: 0.38,
      });

      // 28 heavy shoulder traction lugs around tire perimeter (strictly above Y = 0.05 m)
      for (let t = 0; t < 28; t++) {
        const a = (TAU * t) / 28;
        const ly = cy + (rWheel - 0.016) * Math.sin(a);
        if (ly < 0.055) continue;
        const lz = wz + (rWheel - 0.016) * Math.cos(a);
        mbDark.addBox(wx, ly, lz, hw * 1.78, 0.028, 0.044, shadeColor(colTireBlack, 0.85), {
          groundY: 0.0,
        });
      }

      // Commercial 22.5-inch polished alloy rim barrel, dished spider face & heavy planetary axle hub
      const d = dishSign * (isFront ? 0.075 : -0.085);
      const rimProf = [
        [-hw * 0.78, rRim + 0.012],
        [-hw * 0.70, rRim - 0.016],
        [d, rRim - 0.024],
        [d + dishSign * 0.02, 0.135],
        [dishSign * 0.115, 0.115],
        [dishSign * 0.115, 0.00],
      ];
      const orderedRim = dishSign > 0
        ? rimProf
        : rimProf.map(([lx, r]) => [lx, r]).reverse();
      addLatheX(mbAlloy, wx, cy, wz, orderedRim, 32, colChrome, {
        groundY: 0.0,
        aoStrength: 0.24,
      });

      // 10 commercial lug nuts + 10 ventilation hand-holes around wheel dish
      const lugX = wx + dishSign * 0.085;
      for (let k = 0; k < 10; k++) {
        const a = (TAU * k) / 10;
        addLatheX(
          mbDark,
          lugX,
          cy + 0.155 * Math.sin(a),
          wz + 0.155 * Math.cos(a),
          [
            [-0.012, 0.0],
            [-0.012, 0.013],
            [0.012, 0.013],
            [0.012, 0.0],
          ],
          6,
          colGunmetal,
          { groundY: 0.0 }
        );
        addLatheX(
          mbDark,
          wx + d + dishSign * 0.008,
          cy + 0.225 * Math.sin(a + 0.31),
          wz + 0.225 * Math.cos(a + 0.31),
          [
            [-0.008, 0.0],
            [-0.008, 0.022],
            [0.008, 0.022],
            [0.008, 0.0],
          ],
          8,
          colCharcoal,
          { groundY: 0.0 }
        );
      }
    };

    // 2 Front Steer Wheels (X = +-1.04 m) + 4 Dual Rear Drive Wheels (inner +-0.73 m, outer +-1.06 m)
    addCommercialWheel(-1.04, zFrontAxle, true, -1);
    addCommercialWheel(1.04, zFrontAxle, true, 1);

    addCommercialWheel(-0.73, zRearAxle, false, -1);
    addCommercialWheel(-1.06, zRearAxle, false, -1);
    addCommercialWheel(0.73, zRearAxle, false, 1);
    addCommercialWheel(1.06, zRearAxle, false, 1);

    childNodes.push(scene.addNode({ name: "Heavy_Chassis_And_Dual_Rear", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Medium_Duty_Truck_Cab (Amber-and-Ivory Commercial Recovery Cab)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Medium_Duty_Truck_Cab");
    const mbIvory = grp.addPrimitive(matIvoryCab, "cab_ivory_shell");
    const mbAmber = grp.addPrimitive(matAmberBody, "cab_vialidad_amber_livery");
    const mbDark = grp.addPrimitive(matChassisRubber, "bumper_grille_steps_mirrors");
    const mbChrome = grp.addPrimitive(matChromeAlloy, "grille_surround_and_mirror_arms");
    const mbGlass = grp.addPrimitive(matWarmGlass, "cab_windshield_and_door_glass");
    const mbHeadlight = grp.addPrimitive(matHeadlightGlow, "cab_led_headlamps");
    const mbTurn = grp.addPrimitive(matAmberGlow, "cab_clearance_and_turn_lamps");

    // Aerodynamic sloped medium-duty engine hood (Z = +2.48 -> +4.00 m, Y = 0.92 -> 1.66 m)
    const hoodSpecs = [
      { z: 2.46, y0: 0.95, y1: 1.68, hw: 1.04 },
      { z: 3.05, y0: 0.94, y1: 1.63, hw: 0.98 },
      { z: 3.62, y0: 0.92, y1: 1.54, hw: 0.90 },
      { z: 3.98, y0: 0.90, y1: 1.44, hw: 0.82 },
    ];
    const hoodStations = hoodSpecs.map((s) => [
      [-s.hw, s.y0, s.z],
      [-s.hw, s.y1 - 0.14, s.z],
      [-s.hw * 0.82, s.y1, s.z],
      [0, s.y1 + 0.04, s.z],
      [s.hw * 0.82, s.y1, s.z],
      [s.hw, s.y1 - 0.14, s.z],
      [s.hw, s.y0, s.z],
    ]);
    addLoftSurface(mbIvory, hoodStations, colIvory, {
      flip: true,
      groundY: 0.0,
      aoStrength: 0.20,
      colorAt: (_u, _v, p) => (p[1] < 1.24 ? colVialAmber : colIvory),
    });

    // Flared Amber Front Wheel-Well Fenders wrapping around front steer tires (Z = +2.05..+3.35 m)
    for (const sx of [-1, 1]) {
      const archSt = [];
      for (let k = 0; k <= 12; k++) {
        const a = -0.10 + (k / 12) * (Math.PI + 0.20);
        const rIn = 0.58;
        const rOut = 0.72;
        archSt.push([
          [sx * 0.86, rWheel + rOut * Math.sin(a), zFrontAxle + rOut * Math.cos(a)],
          [sx * 1.20, rWheel + rOut * Math.sin(a), zFrontAxle + rOut * Math.cos(a)],
          [sx * 1.22, rWheel + rIn * Math.sin(a), zFrontAxle + rIn * Math.cos(a)],
        ]);
      }
      addLoftSurface(mbAmber, archSt, colVialAmber, {
        flip: sx > 0,
        groundY: 0.0,
        aoStrength: 0.24,
      });
    }

    // Slatted Chrome & Charcoal Commercial Radiator Grille + Heavy Front Recovery Bumper (Z = +4.00..+4.10 m)
    mbChrome.addBox(0, 1.22, 3.98, 1.38, 0.52, 0.08, colChrome, { groundY: 0.0 });
    mbDark.addBox(0, 1.22, 4.00, 1.24, 0.44, 0.07, colCharcoal, { groundY: 0.0 });
    for (let b = 0; b < 5; b++) {
      mbChrome.addBox(0, 1.06 + b * 0.08, 4.03, 1.18, 0.028, 0.04, colChrome, { groundY: 0.0 });
    }
    // Heavy channel-steel front bumper + twin forged D-ring tow shackles + warm LED headlamps
    mbDark.addBox(0, 0.72, 4.02, 2.38, 0.34, 0.20, colCharcoal, { groundY: 0.0, aoStrength: 0.32 });
    mbAmber.addBox(0, 0.86, 4.11, 2.34, 0.05, 0.03, colVialAmber, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      // Forged recovery shackle loop
      mbDark.addBox(sx * 0.54, 0.70, 4.12, 0.10, 0.12, 0.10, colGunmetal, { groundY: 0.0 });
      mbChrome.addRing(sx * 0.54, 0.62, 4.15, 0.04, 0.07, 0.035, 10, colVialAmber, { groundY: 0.0 });
      // Headlamp & amber corner turn lamp
      mbHeadlight.addBox(sx * 0.90, 1.08, 3.96, 0.30, 0.16, 0.08, colWarmLamp, {
        yaw: -sx * 0.12,
        groundY: 0.0,
        aoStrength: 0.05,
      });
      mbTurn.addBox(sx * 1.10, 1.08, 3.92, 0.10, 0.16, 0.08, colBeaconAmber, {
        yaw: -sx * 0.18,
        groundY: 0.0,
        aoStrength: 0.05,
      });
      // Fog lamp inset in heavy front bumper
      mbTurn.addSphere(sx * 0.92, 0.70, 4.11, 0.065, 0.065, 0.03, 6, 10, colBeaconAmber, {
        groundY: 0.0,
        aoStrength: 0.05,
      });
    }

    // Main Commercial Day-Cab Body (Z = +1.18 -> +2.52 m, Y = 0.88 -> 2.52 m)
    // Lower amber door section (Y = 0.88 -> 1.66 m) & crimson patrol beltline stripe
    mbAmber.addBox(0, 1.27, 1.85, 2.26, 0.78, 1.34, colVialAmber, { groundY: 0.0, aoStrength: 0.24 });
    mbAmber.addBox(0, 1.68, 1.85, 2.28, 0.06, 1.35, colCrimson, { groundY: 0.0, aoStrength: 0.18 });
    // Upper ivory cab pillars, rear bulkhead & rounded roof crown (Y = 1.71 -> 2.52 m)
    mbIvory.addBox(0, 2.10, 1.26, 2.20, 0.78, 0.16, colIvory, { groundY: 0.0 });
    mbIvory.addBox(0, 2.46, 1.78, 2.14, 0.14, 1.18, colIvory, { groundY: 0.0, aoStrength: 0.16 });
    for (const sx of [-1, 1]) {
      // Raked A-pillar & vertical B-pillar
      mbIvory.addTube([[sx * 1.06, 1.68, 2.46], [sx * 1.02, 2.44, 2.22]], 0.055, 6, colIvory, { groundY: 1.0 });
      mbIvory.addBox(sx * 1.08, 2.08, 1.28, 0.10, 0.76, 0.16, colIvory, { groundY: 1.0 });
      // Cab entry diamond-plate step stirrup & door handle
      mbChrome.addBox(sx * 1.15, 0.62, 1.85, 0.16, 0.05, 0.78, colChrome, { groundY: 0.0 });
      mbDark.addTube(
        [[sx * 1.10, 0.88, 1.54], [sx * 1.16, 0.62, 1.54], [sx * 1.16, 0.62, 2.16], [sx * 1.10, 0.88, 2.16]],
        0.022,
        6,
        colGunmetal,
        { groundY: 0.0 }
      );
      mbDark.addBox(sx * 1.14, 1.44, 1.52, 0.04, 0.05, 0.18, colCharcoal, { groundY: 0.0 });
      // Side tinted door glass
      mbGlass.addFlatQuad(
        sx > 0 ? [1.10, 1.70, 1.36] : [-1.10, 1.70, 2.42],
        sx > 0 ? [1.10, 1.70, 2.42] : [-1.10, 1.70, 1.36],
        sx > 0 ? [1.03, 2.40, 2.20] : [-1.03, 2.40, 1.36],
        sx > 0 ? [1.03, 2.40, 1.36] : [-1.03, 2.40, 2.20],
        colCharcoal,
        { groundY: 1.5, aoStrength: 0.08 }
      );

      // Commercial West-Coast Stainless Dual-Mirror Loop Brackets (width bounded cleanly inside +-1.24 m)
      mbChrome.addTube(
        [
          [sx * 1.09, 2.34, 2.18],
          [sx * 1.22, 2.32, 2.22],
          [sx * 1.22, 1.74, 2.26],
          [sx * 1.11, 1.72, 2.28],
        ],
        0.015,
        6,
        colChrome,
        { groundY: 1.5 }
      );
      mbDark.addBox(sx * 1.21, 2.10, 2.23, 0.05, 0.36, 0.17, colCharcoal, { yaw: -sx * 0.18, groundY: 1.5 });
      mbDark.addBox(sx * 1.21, 1.82, 2.25, 0.05, 0.14, 0.16, colCharcoal, { yaw: -sx * 0.18, groundY: 1.5 });
    }

    // Raked Panoramic Windshield + Windshield Wipers + Sun Visor with 5 Amber Clearance Lamps
    mbGlass.addFlatQuad(
      [-1.04, 1.69, 2.47],
      [1.04, 1.69, 2.47],
      [0.99, 2.41, 2.23],
      [-0.99, 2.41, 2.23],
      colCharcoal,
      { groundY: 1.5, aoStrength: 0.08 }
    );
    // Interior cab dashboard, dual operator seats & steering wheel visible behind glass
    mbDark.addBox(0, 1.56, 2.26, 1.92, 0.24, 0.34, colCharcoal, { groundY: 1.0 });
    for (const sx of [-0.56, 0.56]) {
      mbDark.addBox(sx, 1.40, 1.72, 0.54, 0.16, 0.50, colGunmetal, { groundY: 1.0 });
      mbDark.addBox(sx, 1.82, 1.48, 0.52, 0.68, 0.14, colGunmetal, { groundY: 1.0 });
    }
    const wheelPts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (TAU * i) / 14;
      wheelPts.push([0.56 + 0.21 * Math.cos(a), 1.70 + 0.18 * Math.sin(a), 2.04 - 0.08 * Math.sin(a)]);
    }
    mbDark.addTube(wheelPts, 0.020, 6, colCharcoal, { groundY: 1.2 });

    // Aerodynamic exterior sun visor & 5 DOT amber cab roof marker lights
    mbIvory.addBox(0, 2.45, 2.32, 2.06, 0.09, 0.22, colIvory, { groundY: 2.0 });
    for (let m = -2; m <= 2; m++) {
      mbTurn.addBox(m * 0.34, 2.535, 2.22, 0.09, 0.04, 0.08, colBeaconAmber, {
        groundY: 2.2,
        aoStrength: 0.04,
      });
    }

    childNodes.push(scene.addNode({ name: "Medium_Duty_Truck_Cab", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Tilting_Steel_Flatbed_Deck (5.15 m Rollback Platform & Hydraulic Rams)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Tilting_Steel_Flatbed_Deck");
    const mbSteel = grp.addPrimitive(matDiamondSteel, "rollback_diamond_plate_deck");
    const mbLivery = grp.addPrimitive(matAmberBody, "side_rails_and_conspicuity_stripes");
    const mbDark = grp.addPrimitive(matChassisRubber, "subframe_rails_and_cylinders");
    const mbChrome = grp.addPrimitive(matChromeAlloy, "hydraulic_piston_rods_and_rollers");

    // Steel Rollback Subframe Slide Rails + Twin Hydraulic Tilt Cylinders under deck
    for (const sx of [-0.42, 0.42]) {
      mbDark.addBox(sx, 0.94, -1.35, 0.10, 0.10, 4.70, colGunmetal, { groundY: 0.0 });
      // Hydraulic tilt ram cylinder barrel + chrome piston rod
      mbDark.addTube([[sx * 0.72, 0.72, -0.45], [sx * 0.72, 0.90, 0.25]], 0.052, 10, colCharcoal, { groundY: 0.0 });
      mbChrome.addTube([[sx * 0.72, 0.90, 0.25], [sx * 0.72, 1.04, 0.82]], 0.032, 10, colChrome, { groundY: 0.0 });
    }

    // Main Horizontal Rollback Steel Deck (Z = -3.35 -> +1.06 m, Y = 1.04..1.14 m, width 2.44 m)
    mbSteel.addBox(0, 1.06, -1.14, 2.42, 0.10, 4.42, colSteel, {
      groundY: 0.0,
      aoStrength: 0.24,
    });

    // Angled Rear Beaver-Tail Bevel Loading Ramp Lip (Z = -3.35 -> -4.08 m, sloping down from Y = 1.11 to 0.86 m)
    const bevelStations = [
      [
        [-1.21, 1.01, -3.35],
        [-1.21, 1.11, -3.35],
        [1.21, 1.11, -3.35],
        [1.21, 1.01, -3.35],
      ],
      [
        [-1.21, 0.80, -4.08],
        [-1.21, 0.88, -4.08],
        [1.21, 0.88, -4.08],
        [1.21, 0.80, -4.08],
      ],
    ];
    addLoftSurface(mbSteel, bevelStations, colSteel, { flip: true, groundY: 0.0, aoStrength: 0.26 });
    // Rear deck ground-contact roller bar at Z = -4.07 m
    addLatheX(
      mbChrome,
      0,
      0.83,
      -4.07,
      [
        [-1.12, 0.00],
        [-1.12, 0.042],
        [1.12, 0.042],
        [1.12, 0.00],
      ],
      14,
      colChrome,
      { groundY: 0.0 }
    );

    // 26 Transverse Diamond-Plate Anti-Slip Traction Bars across Flatbed Deck
    for (let r = 0; r < 26; r++) {
      const rz = -3.25 + r * 0.168;
      mbSteel.addBox(0, 1.118, rz, 2.16, 0.016, 0.055, shadeColor(colChrome, 0.88), {
        groundY: 0.5,
      });
    }

    // Raised Amber Side Rub-Rails, 10 Stake Pockets per Side & Alternating Amber/Crimson Conspicuity Tape
    for (const sx of [-1, 1]) {
      mbLivery.addBox(sx * 1.18, 1.14, -1.14, 0.10, 0.18, 4.42, colVialAmber, {
        groundY: 0.0,
        aoStrength: 0.20,
      });
      for (let s = 0; s < 12; s++) {
        const sz = -3.15 + s * 0.36;
        // Stake pocket & tie-down slot
        mbDark.addBox(sx * 1.225, 1.11, sz, 0.035, 0.10, 0.11, colGunmetal, { groundY: 0.5 });
        // DOT reflective safety conspicuity block (Amber / Crimson alternating, Zero-Blue!)
        const tapeCol = s % 2 === 0 ? colBeaconAmber : colCrimson;
        mbLivery.addBox(sx * 1.233, 1.18, sz + 0.18, 0.012, 0.045, 0.16, tapeCol, {
          groundY: 0.5,
          aoStrength: 0.10,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Tilting_Steel_Flatbed_Deck", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Hydraulic_Winch_Pylon (Headache Rack Gantry & 8-Ton Planetary Winch)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Hydraulic_Winch_Pylon");
    const mbDark = grp.addPrimitive(matChassisRubber, "headache_pylon_and_winch_motor");
    const mbSteel = grp.addPrimitive(matDiamondSteel, "wire_rope_drum_and_mesh");
    const mbChrome = grp.addPrimitive(matChromeAlloy, "fairlead_rollers_and_hook");
    const mbAmber = grp.addPrimitive(matAmberBody, "pylon_amber_safety_headers");
    const mbLight = grp.addPrimitive(matHeadlightGlow, "deck_work_floodlights");

    const pz = 1.00;
    // Heavy Welded Tubular Steel Headache Gantry Arch rising from Y = 1.11 to 2.54 m
    mbDark.addBox(0, 1.32, pz, 2.36, 0.42, 0.12, colCharcoal, { groundY: 1.0 });
    mbAmber.addTube(
      [
        [-1.14, 1.12, pz],
        [-1.12, 2.36, pz],
        [-0.96, 2.52, pz],
        [0.96, 2.52, pz],
        [1.12, 2.36, pz],
        [1.14, 1.12, pz],
      ],
      0.055,
      10,
      colVialAmber,
      { groundY: 1.0, aoStrength: 0.20 }
    );
    // Protective rear-window expanded steel grille bars across pylon opening
    mbDark.addBox(0, 1.92, pz, 2.18, 0.06, 0.07, colCharcoal, { groundY: 1.2 });
    mbDark.addBox(0, 2.34, pz, 2.08, 0.06, 0.07, colCharcoal, { groundY: 1.2 });
    for (let g = -7; g <= 7; g++) {
      mbSteel.addCylinder(g * 0.13, 1.52, pz, 0.014, 0.014, 0.82, 6, colGunmetal, { groundY: 1.2 });
    }

    // Dual Rear-Facing Warm Deck Work Floodlights under pylon header
    for (const sx of [-0.62, 0.62]) {
      mbDark.addBox(sx, 2.42, pz - 0.07, 0.18, 0.12, 0.10, colCharcoal, { groundY: 2.0 });
      mbLight.addBox(sx, 2.42, pz - 0.125, 0.15, 0.09, 0.02, colWarmLamp, {
        groundY: 2.0,
        aoStrength: 0.04,
      });
    }

    // Center 8-Ton Planetary Hydraulic Winch Assembly (Z = +0.74 m, Y = 1.12..1.48 m)
    const wz = 0.74;
    const wy = 1.29;
    // Left hydraulic drive motor + Right planetary reduction gearbox
    addLatheX(
      mbDark,
      -0.36,
      wy,
      wz,
      [
        [-0.14, 0.00],
        [-0.14, 0.12],
        [0.08, 0.14],
        [0.08, 0.00],
      ],
      16,
      colCharcoal,
      { groundY: 1.1 }
    );
    addLatheX(
      mbDark,
      0.36,
      wy,
      wz,
      [
        [-0.08, 0.00],
        [-0.08, 0.15],
        [0.14, 0.15],
        [0.14, 0.00],
      ],
      16,
      colVialAmber,
      { groundY: 1.1 }
    );
    // Winch drum flanges + 20-turn ribbed wound steel wire-rope cable drum!
    const cableProf = [[-0.26, 0.06], [-0.26, 0.17], [-0.23, 0.17]];
    for (let t = 0; t < 20; t++) {
      const cx0 = -0.23 + t * 0.023;
      cableProf.push([cx0, 0.122]);
      cableProf.push([cx0 + 0.011, 0.132]);
    }
    cableProf.push([0.23, 0.17], [0.26, 0.17], [0.26, 0.06]);
    addLatheX(mbSteel, 0, wy, wz, cableProf, 24, colSteel, { groundY: 1.1, aoStrength: 0.28 });

    // 4-Way Chrome Roller Fairlead + Tensioned Steel Recovery Wire Rope & Forged Clevis Hook
    mbDark.addBox(0, 1.24, 0.52, 0.54, 0.22, 0.08, colCharcoal, { groundY: 1.1 });
    for (const ry of [1.18, 1.30]) {
      addLatheX(mbChrome, 0, ry, 0.48, [[-0.20, 0], [-0.20, 0.022], [0.20, 0.022], [0.20, 0]], 10, colChrome, {
        groundY: 1.1,
      });
    }
    // Tensioned recovery cable stretching back to deck tie-down ring + forged amber hook
    mbSteel.addTube([[0, 1.24, 0.54], [0, 1.14, -0.45], [0, 1.13, -1.35]], 0.011, 6, colSteel, { groundY: 1.1 });
    mbAmber.addTube(
      [[0, 1.13, -1.35], [0.06, 1.13, -1.43], [0.0, 1.13, -1.50], [-0.05, 1.13, -1.45]],
      0.018,
      7,
      colVialAmber,
      { groundY: 1.1 }
    );

    childNodes.push(scene.addNode({ name: "Hydraulic_Winch_Pylon", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Underbody_Toolboxes_And_Ramps (Diamond-Plate Boxes, Valve Controls & Ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Underbody_Toolboxes_And_Ramps");
    const mbSteel = grp.addPrimitive(matDiamondSteel, "underbody_diamond_toolboxes");
    const mbDark = grp.addPrimitive(matChassisRubber, "weatherseals_chocks_valve_box");
    const mbChrome = grp.addPrimitive(matChromeAlloy, "t_latches_and_control_levers");
    const mbAmber = grp.addPrimitive(matAmberBody, "wheel_chocks_and_knobs");

    for (const sx of [-1, 1]) {
      // Heavy Under-Deck Lockable Equipment Toolbox (Z = -1.10 -> +0.18 m, Y = 0.44 -> 0.90 m)
      const bx = sx * 0.90;
      mbSteel.addBox(bx, 0.67, -0.46, 0.58, 0.46, 1.26, colSteel, {
        groundY: 0.0,
        aoStrength: 0.30,
      });
      // Dual recessed door frames & polished chrome T-handle compression latches
      for (const dz of [-0.76, -0.16]) {
        mbDark.addBox(sx * 1.195, 0.67, dz, 0.02, 0.38, 0.54, colCharcoal, { groundY: 0.0 });
        mbSteel.addBox(sx * 1.204, 0.67, dz, 0.02, 0.34, 0.50, shadeColor(colChrome, 0.86), { groundY: 0.0 });
        mbChrome.addBox(sx * 1.218, 0.67, dz, 0.024, 0.07, 0.09, colChrome, { groundY: 0.0 });
      }

      // Stowed Perforated Steel Auxiliary Low-Profile Loading Ramp in rear side pocket (Z = -3.28 m)
      mbDark.addBox(sx * 0.92, 0.78, -3.22, 0.54, 0.14, 0.92, colCharcoal, { groundY: 0.0 });
      mbSteel.addBox(sx * 0.95, 0.78, -3.24, 0.52, 0.08, 0.88, colChrome, { groundY: 0.0 });
      // Pair of high-visibility amber rubber wheel chocks mounted in side bracket
      for (const cz of [-1.32, -1.52]) {
        mbAmber.addGabledRoof(sx * 1.06, 0.54, cz, 0.20, 0.16, 0.16, colVialAmber, {
          overhang: 0.0,
          thickness: 0.03,
          groundY: 0.0,
        });
      }

      // Rear hydraulic rollback control station with 4 chrome & amber/crimson ball-knob levers (Z = -3.72 m)
      mbDark.addBox(sx * 1.04, 0.76, -3.76, 0.26, 0.22, 0.28, colCharcoal, { groundY: 0.0 });
      for (let lv = 0; lv < 4; lv++) {
        const lz = -3.85 + lv * 0.06;
        mbChrome.addCylinder(sx * 1.16, 0.78, lz, 0.008, 0.008, 0.14, 6, colChrome, { groundY: 0.0 });
        mbAmber.addSphere(
          sx * 1.16,
          0.93,
          lz,
          0.020,
          0.020,
          0.020,
          6,
          8,
          lv % 2 === 0 ? colVialAmber : colCrimson,
          { groundY: 0.0 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Underbody_Toolboxes_And_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Safety_Cone_Rack_And_Chains (Traffic Cones, Bridle Chains & Extinguisher)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Safety_Cone_Rack_And_Chains");
    const mbAmber = grp.addPrimitive(matAmberBody, "vialidad_safety_cones_and_straps");
    const mbIvory = grp.addPrimitive(matIvoryCab, "cone_reflective_collars");
    const mbDark = grp.addPrimitive(matChassisRubber, "cone_bases_and_brackets");
    const mbChain = grp.addPrimitive(matChromeAlloy, "forged_bridle_recovery_chains");

    // Vertical Spindle Rack holding 5 Nested High-Visibility Vialidad Safety Cones on Front-Right Deck
    const conePositions = [
      [0.88, 1.12, 0.72, 5], // Stacked 5-cone spindle rack
      [-0.88, 1.12, 0.72, 2], // Secondary 2-cone spindle on left
    ];
    for (const [cx, cy, cz, count] of conePositions) {
      mbChain.addCylinder(cx, cy, cz, 0.016, 0.016, 0.85, 8, colChrome, { groundY: 1.1 });
      for (let i = 0; i < count; i++) {
        const yOff = cy + i * 0.065;
        mbDark.addBox(cx, yOff + 0.02, cz, 0.36, 0.035, 0.36, colCharcoal, { groundY: 1.1 });
        mbAmber.addCylinder(cx, yOff + 0.035, cz, 0.135, 0.035, 0.56, 12, colVialAmber, {
          groundY: 1.1,
          aoStrength: 0.16,
        });
        mbIvory.addCylinder(cx, yOff + 0.28, cz, 0.094, 0.072, 0.13, 12, colIvory, {
          groundY: 1.1,
          aoStrength: 0.10,
        });
      }
    }

    // Coiled Forged J-Hook Recovery Bridle Chains hanging from Headache Pylon Hooks
    for (const hx of [-0.52, 0.52]) {
      mbDark.addBox(hx, 1.76, 0.94, 0.08, 0.12, 0.10, colCharcoal, { groundY: 1.2 });
      for (let loop = 0; loop < 3; loop++) {
        const rx = 0.08 + loop * 0.022;
        const ry = 0.24 + loop * 0.045;
        const chainPts = [];
        for (let i = 0; i <= 14; i++) {
          const a = (TAU * i) / 14;
          chainPts.push([hx + rx * Math.cos(a), 1.52 + ry * Math.sin(a), 0.91 + 0.015 * loop]);
        }
        mbChain.addTube(chainPts, 0.016, 6, colChrome, { groundY: 1.1, aoStrength: 0.24 });
      }
      // Coiled amber ratchet wheel-tie-down webbing roll
      addLatheX(
        mbAmber,
        hx * 0.45,
        1.68,
        0.92,
        [
          [-0.04, 0.03],
          [-0.04, 0.11],
          [0.04, 0.11],
          [0.04, 0.03],
          [-0.04, 0.03],
        ],
        14,
        colBeaconAmber,
        { groundY: 1.2 }
      );
    }

    // Crimson Emergency Fire Extinguisher & Roadside Push-Broom mounted on left Pylon Post
    mbAmber.addCylinder(-1.02, 1.32, 0.90, 0.085, 0.085, 0.46, 12, colCrimson, { groundY: 1.1 });
    mbAmber.addSphere(-1.02, 1.78, 0.90, 0.085, 0.06, 0.085, 6, 10, colCrimson, { groundY: 1.1 });
    mbDark.addBox(-1.02, 1.85, 0.90, 0.06, 0.06, 0.09, colCharcoal, { groundY: 1.1 });
    // Roadside debris broom handle & bristle block
    mbChain.addCylinder(1.04, 1.16, 0.91, 0.016, 0.016, 1.28, 6, colVialAmber, { groundY: 1.1 });
    mbDark.addBox(1.04, 1.18, 0.91, 0.12, 0.09, 0.42, colCharcoal, { groundY: 1.1 });

    childNodes.push(scene.addNode({ name: "Safety_Cone_Rack_And_Chains", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Amber_Roof_Beacon_Lightbar (Rooftop Lightbar, Pylon Beacons & Taillights)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Amber_Roof_Beacon_Lightbar");
    const mbDark = grp.addPrimitive(matChassisRubber, "lightbar_chassis_and_mounts");
    const mbChrome = grp.addPrimitive(matChromeAlloy, "lightbar_reflector_trays");
    const mbAmberGlow = grp.addPrimitive(matAmberGlow, "amber_led_strobe_modules");
    const mbCrimsonGlow = grp.addPrimitive(matCrimsonGlow, "crimson_led_strobes_and_taillights");

    // Full-Width Aerodynamic Rooftop Emergency Lightbar (Y = 2.53 -> 2.79 m, Z = +1.82 m, Strictly Zero-Blue!)
    const lbY = 2.66;
    const lbZ = 1.82;
    for (const sx of [-0.68, 0.68]) {
      mbDark.addBox(sx, 2.57, lbZ, 0.12, 0.10, 0.24, colCharcoal, { groundY: 2.4 });
    }
    mbDark.addBox(0, lbY - 0.04, lbZ, 1.72, 0.04, 0.34, colCharcoal, { groundY: 2.4 });
    mbChrome.addBox(0, lbY + 0.07, lbZ, 1.68, 0.025, 0.32, colChrome, { groundY: 2.4 });

    // 10 High-Intensity Fresnel LED Strobe Pods inside Lightbar (8 Amber + 2 Crimson Center Pursuit Pods!)
    for (let m = 0; m < 10; m++) {
      const mx = -0.74 + (m / 9) * 1.48;
      const isCrimson = m === 4 || m === 5;
      const builder = isCrimson ? mbCrimsonGlow : mbAmberGlow;
      const col = isCrimson ? colCrimson : colBeaconAmber;
      builder.addBox(mx, lbY + 0.015, lbZ, 0.13, 0.085, 0.28, col, {
        groundY: 2.5,
        aoStrength: 0.03,
      });
    }
    // Rounded aerodynamic end-cap strobe domes
    for (const sx of [-0.84, 0.84]) {
      mbAmberGlow.addSphere(sx, lbY + 0.015, lbZ, 0.07, 0.052, 0.15, 8, 12, colBeaconAmber, {
        groundY: 2.5,
        aoStrength: 0.03,
      });
    }

    // Twin Secondary 360-Deg Rotary/LED Amber Beacons atop Headache Pylon Corners (topping at Y = 2.81 m!)
    for (const sx of [-0.94, 0.94]) {
      mbDark.addCylinder(sx, 2.54, 1.00, 0.085, 0.080, 0.06, 16, colCharcoal, { groundY: 2.4 });
      mbAmberGlow.addCylinder(sx, 2.60, 1.00, 0.076, 0.068, 0.16, 16, colBeaconAmber, {
        groundY: 2.5,
        aoStrength: 0.03,
      });
      mbDark.addSphere(sx, 2.76, 1.00, 0.068, 0.045, 0.068, 6, 12, colCharcoal, { groundY: 2.5 });
    }

    // Rear Recessed Crimson Stop/Tail & Amber Turn LED Clusters + Official Jalisco License Plate (Z = -4.02 m)
    for (const sx of [-1, 1]) {
      mbDark.addBox(sx * 0.86, 0.68, -3.96, 0.46, 0.16, 0.08, colCharcoal, { groundY: 0.0 });
      mbCrimsonGlow.addBox(sx * 0.78, 0.68, -4.005, 0.22, 0.11, 0.02, colCrimson, {
        groundY: 0.0,
        aoStrength: 0.04,
      });
      mbAmberGlow.addBox(sx * 0.98, 0.68, -4.005, 0.14, 0.11, 0.02, colBeaconAmber, {
        groundY: 0.0,
        aoStrength: 0.04,
      });
    }

    childNodes.push(scene.addNode({ name: "Amber_Roof_Beacon_Lightbar", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "GruaVialidad_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildGruaVialidad();
