#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Landmark Builder: L148 — Estadio Akron — Sculpted Grass Berm & Cloud Roof Torus
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  clamp,
  hexToLinear,
  shadeColor,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WORK_QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const OUT_GLB = path.join(__dirname, "L148_estadio_akron_volcano_berm.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

// Exact outer +Z threshold of our carved walkable volcano concourse portal
const PORTAL_LOCAL_X = 0.0;
const PORTAL_LOCAL_Z = 44.0;
const TUNNEL_HALF_W = 2.45; // 4.90m clear width (>= 3.2m!)
const TUNNEL_CLEAR_H = 4.45; // 4.29m clear height above 0.16m floor (>= 3.8m!)

function loadQueueEntry(shardId) {
  const raw = JSON.parse(fs.readFileSync(WORK_QUEUE_PATH, "utf8"));
  const shards = Array.isArray(raw) ? raw : raw.shards || [];
  const entry = shards.find((s) => s.id === shardId);
  if (!entry) {
    throw new Error(`Shard ${shardId} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const len = Math.hypot(x, y, z);
  if (len < 1e-9) return [0, 1, 0];
  return [x / len, y / len, z / len];
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 4.0));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.94;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.24, 1.06));
}

/**
 * Shared-vertex elliptical volcano grass berm surface with radial drainage flutes,
 * cleanly parted along the +Z concourse tunnel (|X| <= tunnelCutHalfW) for lower rings,
 * and bridged above Y >= 4.65m by a separate upper berm bridge mesh.
 */
function buildVolcanoGrassBerm(mbGrass, mbConc, colors) {
  const { colGrassBase, colGrassLush, colGrassCrest, colConcrete, colConcreteDark } = colors;

  const nTheta = 220;
  const nRings = 46;

  // Elliptical radii from outer toe (t=0) to volcano rim crest (t=1)
  const rxToe = 50.0, rzToe = 44.0;
  const rxRim = 35.0, rzRim = 29.0;
  const yToe = 0.16, yRim = 14.20;

  const evalBerm = (t, theta) => {
    // Organic S-curved volcanic talud profile with subtle radial drainage flutes
    const rx = rxToe + (rxRim - rxToe) * Math.pow(t, 0.92);
    const rz = rzToe + (rzRim - rzToe) * Math.pow(t, 0.92);
    const fluteWave = Math.sin(theta * 36) * 0.22 * Math.sin(Math.PI * t);
    const baseCurve = Math.pow(t, 1.12) * (1.04 - 0.04 * t);
    const y = yToe + (yRim - yToe) * clamp(baseCurve, 0, 1);
    const x = (rx + fluteWave) * Math.sin(theta);
    const z = (rz + fluteWave) * Math.cos(theta);
    return [x, y, z, fluteWave];
  };

  // Sweep theta from thetaStart .. TAU - thetaStart so +Z (theta ~ 0) is cleanly parted
  // outside |X| >= TUNNEL_HALF_W + 0.30 across the entire full-height horseshoe!
  const cutHalfX = TUNNEL_HALF_W + 0.30; // 2.75m -> 5.50m wide canyon cut!
  const baseIdx = mbGrass.vertexCount;
  const stride = nTheta + 1;

  for (let r = 0; r <= nRings; r++) {
    const t = r / nRings;
    const rxAtT = rxToe + (rxRim - rxToe) * Math.pow(t, 0.92);
    const thMin = Math.asin(clamp(cutHalfX / rxAtT, 0.02, 0.45));
    const thMax = TAU - thMin;

    for (let i = 0; i <= nTheta; i++) {
      const u = i / nTheta;
      const theta = thMin + (thMax - thMin) * u;
      const [x, y, z, flute] = evalBerm(t, theta);

      // Finite-difference outward normal
      const dt = 0.008;
      const dth = 0.008;
      const pT1 = evalBerm(clamp(t + dt, 0, 1), theta);
      const pT0 = evalBerm(clamp(t - dt, 0, 1), theta);
      const pA1 = evalBerm(t, theta + dth);
      const pA0 = evalBerm(t, theta - dth);

      // dP/dtheta x dP/dt points outward & upward on exterior slope
      const ax = pA1[0] - pA0[0], ay = pA1[1] - pA0[1], az = pA1[2] - pA0[2];
      const bx = pT1[0] - pT0[0], by = pT1[1] - pT0[1], bz = pT1[2] - pT0[2];
      const cx = ay * bz - az * by;
      const cy = az * bx - ax * bz;
      const cz = ax * by - ay * bx;
      const [nx, ny, nz] = norm3(cx, cy, cz);

      const grassMix = t < 0.35 ? colGrassBase : t < 0.80 ? colGrassLush : colGrassCrest;
      const fluteAO = flute < -0.05 ? 0.84 : 1.03;
      const col = aoShade(grassMix, y, ny, 0.16, 0.30, fluteAO);
      mbGrass.addVertex(x, y, z, nx, ny, nz, u * 28.0, t * 8.0, col);
    }
  }

  for (let r = 0; r < nRings; r++) {
    for (let i = 0; i < nTheta; i++) {
      const a = baseIdx + r * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mbGrass.addQuad(a, b, c, d);
    }
  }

  // Sculpted upper grass berm bridge spanning over the +Z tunnel STRICTLY ABOVE Y = 5.15m (t in [0.38..1.0])
  const brRings = 18;
  const brCols = 18;
  const brStart = mbGrass.vertexCount;
  const brStride = brCols + 1;
  for (let r = 0; r <= brRings; r++) {
    const t = 0.38 + (0.62 * r) / brRings; // y >= 5.30m .. 14.20m!
    const zAtT = (rzToe + (rzRim - rzToe) * Math.pow(t, 0.92));
    const yAtT = yToe + (yRim - yToe) * clamp(Math.pow(t, 1.12) * (1.04 - 0.04 * t), 0, 1);
    for (let i = 0; i <= brCols; i++) {
      const x = -cutHalfX + (2 * cutHalfX * i) / brCols;
      const archCrown = 0.25 * Math.cos((Math.PI * x) / (2 * cutHalfX));
      const y = yAtT + archCrown;
      const [nx, ny, nz] = norm3(0, 0.62, 0.78);
      const col = aoShade(colGrassLush, y, ny, 0.16, 0.26, 1.0);
      mbGrass.addVertex(x, y, zAtT, nx, ny, nz, (x + cutHalfX) * 0.5, t * 8.0, col);
    }
  }
  for (let r = 0; r < brRings; r++) {
    for (let i = 0; i < brCols; i++) {
      const a = brStart + r * brStride + i;
      const b = a + 1;
      const c = a + brStride + 1;
      const d = a + brStride;
      mbGrass.addQuad(a, d, c, b);
    }
  }

  // Concrete upper rim promenade collar ring at Y = 14.15 .. 14.75m (360 deg full ring, well above tunnel!)
  const rimSegs = 140;
  const rimStart = mbConc.vertexCount;
  const prof = [
    [0.4, 14.10, 0, -1],
    [0.6, 14.65, 1, 0.2],
    [-2.4, 14.65, 0, 1],
    [-2.6, 14.10, -1, 0.2],
  ];
  for (let p = 0; p < prof.length; p++) {
    const [dr, py, nr, ny] = prof[p];
    for (let i = 0; i <= rimSegs; i++) {
      const th = (TAU * i) / rimSegs;
      const st = Math.sin(th);
      const ct = Math.cos(th);
      const x = (rxRim + dr) * st;
      const z = (rzRim + dr) * ct;
      const [nx, uny, nz] = norm3(nr * st, ny, nr * ct);
      const col = aoShade(colConcrete, py, uny, 0.16, 0.25, 1.0);
      mbConc.addVertex(x, py, z, nx, uny, nz, (i / rimSegs) * 40.0, p * 0.6, col);
    }
  }
  const rStride = rimSegs + 1;
  for (let p = 0; p < prof.length - 1; p++) {
    for (let i = 0; i < rimSegs; i++) {
      const a = rimStart + p * rStride + i;
      const b = a + 1;
      const c = a + rStride + 1;
      const d = a + rStride;
      mbConc.addQuad(a, b, c, d);
    }
  }

  // 42 Inclined V-strut steel/concrete super-columns & concourse colonnade supporting the Cloud Roof!
  const nBays = 42;
  for (let k = 0; k < nBays; k++) {
    const th0 = (TAU * k) / nBays;
    const thL = th0 - 0.038;
    const thR = th0 + 0.038;
    const bx = (rxRim - 1.0) * Math.sin(th0);
    const bz = (rzRim - 1.0) * Math.cos(th0);
    const txL = (rxRim - 0.6) * Math.sin(thL);
    const tzL = (rzRim - 0.6) * Math.cos(thL);
    const txR = (rxRim - 0.6) * Math.sin(thR);
    const tzR = (rzRim - 0.6) * Math.cos(thR);

    mbConc.addTube([[bx, 14.55, bz], [txL, 20.35, tzL]], 0.24, 8, colConcreteDark, { groundY: 14.0 });
    mbConc.addTube([[bx, 14.55, bz], [txR, 20.35, tzR]], 0.24, 8, colConcreteDark, { groundY: 14.0 });
    const ix = (rxRim - 2.4) * Math.sin(th0);
    const iz = (rzRim - 2.4) * Math.cos(th0);
    mbConc.addCylinder(ix, 10.5, iz, 0.30, 0.26, 4.1, 10, colConcreteDark, { groundY: 10.0, rings: 2 });
  }
}

/**
 * Shared-vertex aerodynamic PTFE Cloud Roof Torus hovering at Y = 19.6 .. 25.4m
 * with scalloped tension membrane pillows + tubular steel space-frame diagrid underneath.
 */
function buildCloudRoofTorus(mbCloud, mbSteel, colors) {
  const { colCloudWhite, colCloudWarmShadow, colSteelWarm, colCrimson } = colors;

  const nU = 224; // around stadium perimeter
  const nV = 60;  // closed cross-section around the aerodynamic cloud airfoil!

  // Centerline of torus cross-section: major ellipse (Rx_mid = 33.5, Rz_mid = 27.5), Y_mid = 21.8m
  // Half-chord radial width = 12.8m (spans R = 20.7..46.3 on X, R = 14.7..40.3 on Z)
  const rxMid = 33.5;
  const rzMid = 27.5;
  const halfSpanR = 12.8;

  const evalCloud = (uIdx, vIdx) => {
    const u = uIdx / nU;
    const v = vIdx / nV;
    const theta = u * TAU;
    const phi = v * TAU; // 0 = outer leading edge, pi/2 = upper cloud crown, pi = inner oculus lip, 3pi/2 = lower soffit

    // Scalloped pneumatic PTFE pillow billowing across 28 structural bays
    const bayBillow = 0.26 * Math.abs(Math.sin(theta * 14)) * Math.sin(phi) * Math.sin(phi);

    // Aerodynamic airfoil-torus cross-section (sleek tapered edges, domed cloud belly)
    const radialOff = halfSpanR * Math.cos(phi);
    const thickness = 2.25 * (1.0 - 0.28 * Math.cos(phi)); // slightly thicker toward inner oculus compression ring
    // Droop toward inner oculus & gentle lift at outer rim
    const camberY = 0.65 * Math.sin((radialOff / halfSpanR) * 1.2);
    const y = 21.85 + camberY + thickness * Math.sin(phi) + bayBillow;

    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    const x = (rxMid + radialOff) * st;
    const z = (rzMid + radialOff) * ct;
    return [x, y, z, phi, bayBillow];
  };

  const baseIdx = mbCloud.vertexCount;
  const stride = nV + 1;

  for (let i = 0; i <= nU; i++) {
    for (let j = 0; j <= nV; j++) {
      const [x, y, z, phi, billow] = evalCloud(i, j);
      const pU1 = evalCloud(i + 0.35, j);
      const pU0 = evalCloud(i - 0.35, j);
      const pV1 = evalCloud(i, j + 0.35);
      const pV0 = evalCloud(i, j - 0.35);

      const ux = pU1[0] - pU0[0], uy = pU1[1] - pU0[1], uz = pU1[2] - pU0[2];
      const vx = pV1[0] - pV0[0], vy = pV1[1] - pV0[1], vz = pV1[2] - pV0[2];
      // Check outward normal direction from cross-section center
      let [nx, ny, nz] = norm3(vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux);
      if (Math.sin(phi) * ny < -0.15) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const baseC = ny >= 0.0 ? colCloudWhite : colCloudWarmShadow;
      const seamAO = billow < 0.03 ? 0.91 : 1.03;
      const col = aoShade(baseC, y, ny, 14.0, 0.16, seamAO);
      mbCloud.addVertex(x, y, z, nx, ny, nz, (i / nU) * 32.0, (j / nV) * 8.0, col);
    }
  }

  for (let i = 0; i < nU; i++) {
    for (let j = 0; j < nV; j++) {
      const a = baseIdx + i * stride + j;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mbCloud.addQuad(a, d, c, b);
    }
  }

  // Inner Oculus Compression Steel Ring & 42 Radial + Diagrid Cantilever Arch Trusses under the Cloud Roof
  const ringPts = [];
  const outerRingPts = [];
  const nRing = 96;
  for (let k = 0; k <= nRing; k++) {
    const th = (TAU * k) / nRing;
    ringPts.push([(rxMid - halfSpanR + 0.6) * Math.sin(th), 19.85, (rzMid - halfSpanR + 0.6) * Math.cos(th)]);
    outerRingPts.push([(rxMid + 1.5) * Math.sin(th), 20.35, (rzMid + 1.5) * Math.cos(th)]);
  }
  mbSteel.addTube(ringPts, 0.28, 8, colCrimson, { groundY: 18.0 });
  mbSteel.addTube(outerRingPts, 0.22, 8, colSteelWarm, { groundY: 18.0 });

  const nTruss = 42;
  for (let k = 0; k < nTruss; k++) {
    const th = (TAU * k) / nTruss;
    const thNext = (TAU * (k + 1)) / nTruss;
    const st = Math.sin(th);
    const ct = Math.cos(th);
    const stN = Math.sin(thNext);
    const ctN = Math.cos(thNext);
    const pIn = [(rxMid - halfSpanR + 0.6) * st, 19.85, (rzMid - halfSpanR + 0.6) * ct];
    const pInN = [(rxMid - halfSpanR + 0.6) * stN, 19.85, (rzMid - halfSpanR + 0.6) * ctN];
    const pMid = [(rxMid - 2.0) * st, 19.55, (rzMid - 2.0) * ct];
    const pCol = [(rxMid + 1.5) * st, 20.35, (rzMid + 1.5) * ct];
    const pColN = [(rxMid + 1.5) * stN, 20.35, (rzMid + 1.5) * ctN];
    const pOut = [(rxMid + halfSpanR - 1.2) * st, 21.85, (rzMid + halfSpanR - 1.2) * ct];
    mbSteel.addTube([pIn, pMid, pCol, pOut], 0.16, 6, colSteelWarm, { groundY: 18.0 });
    // Diagrid steel space-frame cross-braces between bays
    mbSteel.addTube([pIn, pColN], 0.10, 6, colSteelWarm, { groundY: 18.0 });
    mbSteel.addTube([pCol, pInN], 0.10, 6, colSteelWarm, { groundY: 18.0 });
  }
}

/**
 * Shared-vertex two-tier elliptical Stadium Seating Bowl (lower Chivas crimson bowl,
 * VIP press/skybox glass ribbon, and upper bowl), cleanly parted around the +Z tunnel!
 */
function buildSeatingBowl(mbBowl, mbVipGlass, colors) {
  const { colSeatRed, colSeatCream, colConcStep, colVipFrame, colWarmGlass } = colors;

  // Stepped radial profile [(dr_from_pitch, y, colorKey), ...]
  // Inner pitch apron starts at Rx0 = 22.0, Rz0 = 16.0 -> outer upper bowl reaches Rx = 34.8, Rz = 28.8 at Y = 14.3m
  const rx0 = 22.0;
  const rz0 = 16.0;
  const steps = [];

  // Podium wall + 12 lower-tier seating rows (Y = 0.16 .. 7.20m, dr = 0.0 .. 6.2m)
  steps.push([0.0, 0.16, "conc"]);
  steps.push([0.0, 0.85, "conc"]);
  for (let s = 0; s < 12; s++) {
    const r0 = s * 0.50;
    const r1 = (s + 1) * 0.50;
    const y0 = 0.85 + s * 0.52;
    const y1 = 0.85 + (s + 1) * 0.52;
    // Iconic Chivas red-and-cream striped seating bands!
    const seatKey = (s % 3 === 1) ? "cream" : "red";
    steps.push([r1, y0, seatKey]);
    steps.push([r1, y1, "conc"]);
  }

  // Two levels of recessed VIP Palcos / Skyboxes (Y = 7.10 .. 9.70m, dr = 6.0 .. 6.8m)
  steps.push([6.6, 7.15, "vip"]);
  steps.push([6.6, 8.40, "vip"]);
  steps.push([6.9, 8.40, "conc"]);
  steps.push([6.9, 9.65, "vip"]);

  // 10 Upper-tier seating rows (Y = 9.65 .. 14.35m, dr = 6.9 .. 12.6m)
  for (let s = 0; s < 10; s++) {
    const r1 = 6.9 + (s + 1) * 0.57;
    const y0 = 9.65 + s * 0.47;
    const y1 = 9.65 + (s + 1) * 0.47;
    const seatKey = (s % 4 === 2) ? "cream" : "red";
    steps.push([r1, y0, seatKey]);
    steps.push([r1, y1, "conc"]);
  }

  const colorMap = {
    red: colSeatRed,
    cream: colSeatCream,
    conc: colConcStep,
    vip: colVipFrame,
  };

  // Horseshoe sweep parting cleanly outside |X| >= TUNNEL_HALF_W + 0.25 on +Z!
  const nTheta = 204;
  const cutHalfX = TUNNEL_HALF_W + 0.25; // 2.70m half-width -> 5.40m clear slot!
  const nProf = steps.length;
  const baseIdx = mbBowl.vertexCount;
  const stride = nTheta + 1;

  for (let p = 0; p < nProf; p++) {
    const [dr, py, cKey] = steps[p];
    const rx = rx0 + dr;
    const rz = rz0 + dr;
    const thMin = Math.asin(clamp(cutHalfX / rx, 0.02, 0.55));
    const thMax = TAU - thMin;

    // Normal points inward toward pitch & upward
    const prev = steps[Math.max(0, p - 1)];
    const next = steps[Math.min(nProf - 1, p + 1)];
    const ddr = next[0] - prev[0];
    const ddy = next[1] - prev[1];

    for (let i = 0; i <= nTheta; i++) {
      const u = i / nTheta;
      const th = thMin + (thMax - thMin) * u;
      const st = Math.sin(th);
      const ct = Math.cos(th);
      const x = rx * st;
      const z = rz * ct;

      // Aisle stripes every 12 angular divisions
      const isAisle = (i % 13 === 0);
      const baseRgba = isAisle ? colConcStep : colorMap[cKey];

      const [nx, ny, nz] = norm3(-ddy * st, ddr, -ddy * ct);
      const col = aoShade(baseRgba, py, ny, 0.16, 0.28, isAisle ? 0.94 : 1.0);
      mbBowl.addVertex(x, py, z, nx, ny, nz, u * 36.0, py * 0.5, col);
    }
  }

  for (let p = 0; p < nProf - 1; p++) {
    for (let i = 0; i < nTheta; i++) {
      const a = baseIdx + p * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      // Inward-facing bowl: reverse quad winding vs outward berm!
      mbBowl.addQuad(a, d, c, b);
    }
  }

  // Upper bowl & VIP bridge spanning across the +Z tunnel STRICTLY ABOVE Y = 5.20m (steps with y >= 5.20m)
  const highSteps = steps.filter((s) => s[1] >= 5.20);
  const bCols = 12;
  const bStart = mbBowl.vertexCount;
  const bStride = bCols + 1;
  for (let p = 0; p < highSteps.length; p++) {
    const [dr, py, cKey] = highSteps[p];
    const rz = rz0 + dr;
    for (let i = 0; i <= bCols; i++) {
      const x = -cutHalfX + (2 * cutHalfX * i) / bCols;
      const [nx, ny, nz] = norm3(0, 0.55, -0.83);
      const col = aoShade(colorMap[cKey], py, ny, 0.16, 0.24, 1.0);
      mbBowl.addVertex(x, py, rz, nx, ny, nz, (x + cutHalfX) * 0.5, py * 0.5, col);
    }
  }
  for (let p = 0; p < highSteps.length - 1; p++) {
    for (let i = 0; i < bCols; i++) {
      const a = bStart + p * bStride + i;
      const b = a + 1;
      const c = a + bStride + 1;
      const d = a + bStride;
      mbBowl.addQuad(a, b, c, d);
    }
  }

  // Warm-tinted VIP skybox glazing ribbon around mid-bowl (Y = 7.25..9.55m, outside +Z tunnel since Y > 7.2m!)
  const vipSegs = 72;
  const vipStart = mbVipGlass.vertexCount;
  for (let row = 0; row <= 2; row++) {
    const py = 7.25 + row * 1.15;
    const rx = rx0 + 6.52 + row * 0.14;
    const rz = rz0 + 6.52 + row * 0.14;
    for (let i = 0; i <= vipSegs; i++) {
      const th = (TAU * i) / vipSegs;
      const st = Math.sin(th);
      const ct = Math.cos(th);
      const [nx, ny, nz] = norm3(-st, 0.08, -ct);
      const col = aoShade(colWarmGlass, py, ny, 5.0, 0.12, 1.0);
      mbVipGlass.addVertex(rx * st, py, rz * ct, nx, ny, nz, (i / vipSegs) * 24.0, row, col);
    }
  }
  const vStride = vipSegs + 1;
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < vipSegs; i++) {
      const a = vipStart + r * vStride + i;
      const b = a + 1;
      const c = a + vStride + 1;
      const d = a + vStride;
      mbVipGlass.addQuad(a, d, c, b);
    }
  }
}

function addSoccerGoal(mbSteel, mbNet, goalX, facingSign, whiteCol, netCol) {
  // Goal spanning Z in [-3.66, +3.66], height Y = 0.16 .. 2.60m, net depth 1.8m away from pitch
  const y0 = 0.16;
  const gw = 7.32;
  const gh = 2.44;
  const depth = 1.75 * (-facingSign); // extends outward behind goal line

  const zL = -gw * 0.5;
  const zR = gw * 0.5;
  // Front posts + crossbar
  mbSteel.addTube(
    [
      [goalX, y0, zL],
      [goalX, y0 + gh, zL],
      [goalX, y0 + gh, zR],
      [goalX, y0, zR],
    ],
    0.065,
    8,
    whiteCol,
    { groundY: 0.16 }
  );
  // Rear support stanchions
  mbSteel.addTube(
    [
      [goalX, y0 + gh, zL],
      [goalX + depth, y0 + gh * 0.92, zL],
      [goalX + depth, y0, zL],
      [goalX + depth, y0, zR],
      [goalX + depth, y0 + gh * 0.92, zR],
      [goalX, y0 + gh, zR],
    ],
    0.04,
    6,
    whiteCol,
    { groundY: 0.16 }
  );

  // Shared-vertex rear net grid
  const nz = 14, ny = 6;
  const start = mbNet.vertexCount;
  for (let j = 0; j <= ny; j++) {
    const ty = j / ny;
    const py = y0 + gh * 0.92 * ty;
    const px = goalX + depth * (1.0 - 0.08 * ty);
    for (let i = 0; i <= nz; i++) {
      const pz = zL + (gw * i) / nz;
      mbNet.addVertex(px, py, pz, facingSign, 0, 0, i, j, netCol);
    }
  }
  const stride = nz + 1;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nz; i++) {
      const a = start + j * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      if (facingSign > 0) mbNet.addQuad(a, b, c, d);
      else mbNet.addQuad(a, d, c, b);
    }
  }
}

function buildL148() {
  const entry = loadQueueEntry("L148");
  const scene = new GltfSceneBuilder("L148_Estadio_Akron_Volcano_Berm");

  // Warm Zero-Blue PBR materials
  const matBermGrass = scene.addMaterial("Talud_Volcan_Pasto_L148", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Arquitectonico_L148", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.84,
  });
  const matCloud = scene.addMaterial("Membrana_PTFE_Nube_L148", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matSteel = scene.addMaterial("Acero_Estructural_L148", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.34,
  });
  const matSeats = scene.addMaterial("Gradas_Chivas_Rojo_Crema_L148", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.68,
  });
  const matGlass = scene.addMaterial("Palcos_Ambar_Calido_L148", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.20,
    doubleSided: true,
  });
  const matGlow = scene.addMaterial("Reflectores_OLED_Calido_L148", {
    baseColorFactor: [1, 0.93, 0.76, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [1.0, 0.66, 0.20],
  });

  // Strict Zero-Blue warm stadium & botanical palette
  const colAsphalt = hexToLinear("#292522");
  const colEsplanade = hexToLinear("#E3D6C3");
  const colEsplanadeAlt = hexToLinear("#D1C0A8");
  const colGrassBase = hexToLinear("#2D5E36");
  const colGrassLush = hexToLinear("#3B7A3E");
  const colGrassCrest = hexToLinear("#4D8C42");
  const colTurfA = hexToLinear("#2E6F3A");
  const colTurfB = hexToLinear("#3D8443");
  const colPitchLine = hexToLinear("#F5EFE4");
  const colTrackTerra = hexToLinear("#A85338");
  const colConcrete = hexToLinear("#DDD2C2");
  const colConcreteDark = hexToLinear("#9F9283");
  const colCloudWhite = hexToLinear("#F7F1E6");
  const colCloudWarmShadow = hexToLinear("#DFD3C1");
  const colSteelWarm = hexToLinear("#6E6359");
  const colCrimson = hexToLinear("#C93824");
  const colAccentOrange = hexToLinear("#FF6B00");
  const colSeatRed = hexToLinear("#C43022");
  const colSeatCream = hexToLinear("#F2E7D5");
  const colConcStep = hexToLinear("#C8BCA9");
  const colVipFrame = hexToLinear("#4D3D31");
  const colWarmGlass = hexToLinear("#7A5632");
  const colAmberGlow = hexToLinear("#FFB74D");
  const colFloodWarm = hexToLinear("#FFE0A3");
  const colBark = hexToLinear("#4F3727");

  const childNodes = [];

  // =========================================================================
  // 1. primary_structure — Sculpted Grass Volcano Berm + Rim Collar + V-Strut Columns
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_structure");
    const mbGrass = grp.addPrimitive(matBermGrass, "volcano_sculpted_grass_talud");
    const mbConc = grp.addPrimitive(matConcrete, "volcano_rim_collar_and_v_struts");

    buildVolcanoGrassBerm(mbGrass, mbConc, {
      colGrassBase,
      colGrassLush,
      colGrassCrest,
      colConcrete,
      colConcreteDark,
    });

    childNodes.push(scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main — Open Walkable +Z Stadium Concourse Volcano Tunnel Portal
  //    Threshold at (localX = 0.0, localZ = 44.0), clear width 4.90m (>= 3.2m),
  //    clear height 4.29m (>= 3.8m), running 28m deep onto the pitch (Z = 16..44m)!
  //    ZERO wall polygons blocking the opening!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbPortalConc = grp.addPrimitive(matConcrete, "tunnel_wing_walls_and_vault");
    const mbPortalSteel = grp.addPrimitive(matSteel, "portal_crimson_canopy_arch");

    const zInner = 15.8;
    const zOuter = PORTAL_LOCAL_Z; // 44.0m
    const tunnelLen = zOuter - zInner;
    const zMid = (zInner + zOuter) * 0.5;

    // Left & right retaining tunnel walls strictly OUTSIDE |X| >= TUNNEL_HALF_W + 0.15 (2.60m)
    for (const sgn of [-1, 1]) {
      const wx = sgn * (TUNNEL_HALF_W + 0.30);
      mbPortalConc.addBox(wx, 0.16 + 2.35, zMid, 0.56, 4.70, tunnelLen, colConcrete, {
        groundY: 0.16,
        skipBottom: true,
      });
      // Sculpted flared concrete wing-wall piers framing the outer +Z portal mouth at Z = 44.0
      mbPortalConc.addBox(sgn * (TUNNEL_HALF_W + 0.85), 0.16 + 2.75, zOuter + 0.65, 1.35, 5.50, 2.20, colConcrete, {
        groundY: 0.16,
      });
      // Crimson Chivas vertical accent blade on each wing pier
      mbPortalSteel.addBox(sgn * (TUNNEL_HALF_W + 0.45), 0.16 + 2.85, zOuter + 1.65, 0.28, 5.70, 0.55, colCrimson, {
        groundY: 0.16,
      });
      // Recessed accreditation/turnstile booth tucked inside side alcove (|X| >= 2.30m)
      mbPortalSteel.addBox(sgn * (TUNNEL_HALF_W + 0.04), 0.16 + 0.55, 36.0, 0.18, 1.10, 2.40, colCrimson, {
        groundY: 0.16,
      });
    }

    // Shared-vertex barrel-vaulted concrete tunnel soffit STRICTLY ABOVE Y = TUNNEL_CLEAR_H (4.45..5.30m)
    const nArc = 16;
    const nZ = 22;
    const vStart = mbPortalConc.vertexCount;
    const vStride = nArc + 1;
    for (let j = 0; j <= nZ; j++) {
      const pz = zInner + (tunnelLen * j) / nZ;
      for (let i = 0; i <= nArc; i++) {
        const a = (Math.PI * i) / nArc;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = (TUNNEL_HALF_W + 0.22) * ca;
        const py = TUNNEL_CLEAR_H + 0.82 * sa;
        const [nx, ny, nz] = norm3(-ca, -sa, 0);
        const ribAO = (j % 2 === 0) ? 1.03 : 0.88;
        mbPortalConc.addVertex(px, py, pz, nx, ny, nz, a * 2.0, pz * 0.4, aoShade(colConcrete, py, ny, 0.16, 0.18, ribAO));
      }
    }
    for (let j = 0; j < nZ; j++) {
      for (let i = 0; i < nArc; i++) {
        const a = vStart + j * vStride + i;
        const b = a + 1;
        const c = a + vStride + 1;
        const d = a + vStride;
        mbPortalConc.addQuad(a, d, c, b);
      }
    }

    // Cantilevered crimson & warm-orange stadium portal canopy arch above Z = 44.0 (Y = 4.75..6.15m!)
    mbPortalSteel.addBox(0.0, 4.98, zOuter + 1.15, 7.60, 0.42, 2.85, colCrimson, { groundY: 0.16 });
    mbPortalSteel.addBox(0.0, 5.38, zOuter + 1.40, 6.40, 0.34, 2.20, colAccentOrange, { groundY: 0.16 });
    mbPortalConc.addArch(0.0, 4.55, zOuter + 0.35, 6.20, 1.45, 1.20, 0.42, 16, colConcrete, {
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });

    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. walkable_floor_slab — Ground Asphalt Ring (Y=0.000m), Raised 0.16m Esplanade
  //    Banqueta + ADA Ramps, Walkable +Z Concourse Tunnel Slab, & Striped Turf Pitch!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const mbAsph = grp.addPrimitive(matConcrete, "perimeter_asphalt_and_016m_esplanade");
    const mbPitch = grp.addPrimitive(matBermGrass, "championship_turf_pitch_and_markings");

    // Outer ground ring at Y = 0.0000m (X in [-56..56], Z in [-50..52], minY = 0.0000m exact!)
    const nPerim = 96;
    const gStart = mbAsph.vertexCount;
    for (let ring = 0; ring <= 1; ring++) {
      const rx = ring === 0 ? 52.8 : 56.5;
      const rz = ring === 0 ? 46.8 : 51.5;
      const py = ring === 0 ? 0.008 : 0.0;
      for (let i = 0; i <= nPerim; i++) {
        const th = (TAU * i) / nPerim;
        mbAsph.addVertex(rx * Math.sin(th), py, rz * Math.cos(th), 0, 1, 0, i * 0.8, ring, colAsphalt);
      }
    }
    const pStride = nPerim + 1;
    for (let i = 0; i < nPerim; i++) {
      const a = gStart + i;
      const b = a + 1;
      const c = a + pStride + 1;
      const d = a + pStride;
      mbAsph.addQuad(a, b, c, d);
    }
    // Bottom seal disk at Y = 0.0000 under esplanade
    mbAsph.addFlatQuad([-40, 0.0, 35], [40, 0.0, 35], [40, 0.0, -35], [-40, 0.0, -35], colAsphalt, { groundY: 0.0 });

    // Raised 0.160m Stadium Esplanade Banqueta Ring + Beveled Curb (R_esplanade = 53.0 x 47.0m)
    const espSegs = 112;
    const eStart = mbAsph.vertexCount;
    const eRings = [
      [53.0, 47.0, 0.000],
      [52.9, 46.9, 0.160],
      [48.5, 42.5, 0.160],
      [21.5, 15.5, 0.160],
    ];
    for (let r = 0; r < eRings.length; r++) {
      const [rx, rz, py] = eRings[r];
      for (let i = 0; i <= espSegs; i++) {
        const th = (TAU * i) / espSegs;
        const st = Math.sin(th);
        const ct = Math.cos(th);
        const ny = r === 0 ? 0.25 : 1.0;
        const [unx, uny, unz] = norm3(r === 0 ? st : 0, ny, r === 0 ? ct : 0);
        const checker = ((i + r) & 1) ? colEsplanade : colEsplanadeAlt;
        mbAsph.addVertex(rx * st, py, rz * ct, unx, uny, unz, i * 0.6, r * 1.5, aoShade(checker, py, uny, 0.0, 0.22, 1.0));
      }
    }
    const eStride = espSegs + 1;
    for (let r = 0; r < eRings.length - 1; r++) {
      for (let i = 0; i < espSegs; i++) {
        const a = eStart + r * eStride + i;
        const b = a + 1;
        const c = a + eStride + 1;
        const d = a + eStride;
        mbAsph.addQuad(a, d, c, b);
      }
    }

    // Wide Flared +Z Entrance ADA Wheelchair Ramp at Z = 46.8..48.2, X in [-3.2..+3.2] (0.00 -> 0.16m)
    mbAsph.addFlatQuad(
      [-3.2, 0.162, 46.2],
      [-3.6, 0.006, 47.4],
      [3.6, 0.006, 47.4],
      [3.2, 0.162, 46.2],
      colSeatCream,
      { groundY: 0.0 }
    );
    // Warm amber tactile warning strip at top of +Z ramp (flush at Y = 0.166m — walkable!)
    mbAsph.addBox(0.0, 0.164, 45.95, 5.4, 0.010, 0.48, colAmberGlow, { skipBottom: true });

    // Seamless +Z Walkable Tunnel Concourse Paving Slab (X in [-2.6, +2.6], Z = 15.5 .. 46.2, Y = 0.162m)
    const tCols = 10, tRows = 32;
    const tStart = mbAsph.vertexCount;
    for (let j = 0; j <= tRows; j++) {
      const pz = 15.5 + (30.7 * j) / tRows;
      for (let i = 0; i <= tCols; i++) {
        const px = -2.6 + (5.2 * i) / tCols;
        const stripe = Math.abs(px) < 0.18 ? colAccentOrange : colEsplanade;
        mbAsph.addVertex(px, 0.162, pz, 0, 1, 0, px * 0.5, pz * 0.5, stripe);
      }
    }
    for (let j = 0; j < tRows; j++) {
      for (let i = 0; i < tCols; i++) {
        const a = tStart + j * (tCols + 1) + i;
        const b = a + 1;
        const c = a + (tCols + 1) + 1;
        const d = a + (tCols + 1);
        mbAsph.addQuad(a, d, c, b);
      }
    }

    // Perimeter terracotta technical apron around the pitch (X in [-22.5..22.5], Z in [-16.2..16.2], Y = 0.161m)
    mbAsph.addFlatQuad([-22.5, 0.161, 16.2], [22.5, 0.161, 16.2], [22.5, 0.161, -16.2], [-22.5, 0.161, -16.2], colTrackTerra, {
      groundY: 0.16,
    });

    // Championship Striped Emerald Turf Pitch (Long axis along X: [-19.6..+19.6], Z: [-13.4..+13.4], Y = 0.165m)
    // Note: Goals sit at X = -19.6 and X = +19.6 so the +Z midfield tunnel (X = 0) enters completely unobstructed!
    const pNx = 56, pNz = 38;
    const fStart = mbPitch.vertexCount;
    for (let j = 0; j <= pNz; j++) {
      const pz = -13.4 + (26.8 * j) / pNz;
      for (let i = 0; i <= pNx; i++) {
        const px = -19.6 + (39.2 * i) / pNx;
        const mowBand = Math.floor((px + 19.6) / 2.45) & 1;
        const c = mowBand ? colTurfA : colTurfB;
        mbPitch.addVertex(px, 0.165, pz, 0, 1, 0, px * 0.4, pz * 0.4, c);
      }
    }
    for (let j = 0; j < pNz; j++) {
      for (let i = 0; i < pNx; i++) {
        const a = fStart + j * (pNx + 1) + i;
        const b = a + 1;
        const c = a + (pNx + 1) + 1;
        const d = a + (pNx + 1);
        mbPitch.addQuad(a, d, c, b);
      }
    }

    // Crisp white pitch markings flush at Y = 0.170m
    mbPitch.addBox(0, 0.170, 13.0, 38.4, 0.008, 0.14, colPitchLine, { skipBottom: true });
    mbPitch.addBox(0, 0.170, -13.0, 38.4, 0.008, 0.14, colPitchLine, { skipBottom: true });
    mbPitch.addBox(-19.2, 0.170, 0, 0.14, 0.008, 26.0, colPitchLine, { skipBottom: true });
    mbPitch.addBox(19.2, 0.170, 0, 0.14, 0.008, 26.0, colPitchLine, { skipBottom: true });
    mbPitch.addBox(0, 0.170, 0, 0.14, 0.008, 26.0, colPitchLine, { skipBottom: true });
    mbPitch.addRing(0, 0.166, 0, 3.35, 3.50, 0.008, 36, colPitchLine, { groundY: 0.16 });
    // Penalty boxes at X = -19.2..-13.2 and X = +13.2..+19.2
    for (const sgn of [-1, 1]) {
      mbPitch.addBox(sgn * 13.2, 0.170, 0, 0.14, 0.008, 13.6, colPitchLine, { skipBottom: true });
      mbPitch.addBox(sgn * 16.2, 0.170, 6.8, 6.0, 0.008, 0.14, colPitchLine, { skipBottom: true });
      mbPitch.addBox(sgn * 16.2, 0.170, -6.8, 6.0, 0.008, 0.14, colPitchLine, { skipBottom: true });
    }

    childNodes.push(scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_canopy — Floating Aerodynamic PTFE Cloud Roof Torus + Trusses
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const mbCloud = grp.addPrimitive(matCloud, "floating_ptfe_cloud_torus_membrane");
    const mbSteel = grp.addPrimitive(matSteel, "cloud_spaceframe_trusses_and_rings");

    buildCloudRoofTorus(mbCloud, mbSteel, {
      colCloudWhite,
      colCloudWarmShadow,
      colSteelWarm,
      colCrimson,
    });

    childNodes.push(scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 5. interior_furniture_or_facade — Two-Tier Chivas Seating Bowl, VIP Skyboxes,
  //    Vomitorium Handrails, Team Dugouts (-Z), Soccer Goals (±X), & Esplanade Trees!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const mbBowl = grp.addPrimitive(matSeats, "two_tier_chivas_seating_bowl");
    const mbVip = grp.addPrimitive(matGlass, "vip_skybox_glazing_and_nets");
    const mbField = grp.addPrimitive(matSteel, "goals_dugouts_and_vomitorium_rails");
    const mbPlazaTrees = grp.addPrimitive(matBermGrass, "esplanade_canopy_trees");

    buildSeatingBowl(mbBowl, mbVip, {
      colSeatRed,
      colSeatCream,
      colConcStep,
      colVipFrame,
      colWarmGlass,
    });

    // East & West Championship Soccer Goals at X = -19.2 and X = +19.2 (completely off the +Z tunnel axis!)
    addSoccerGoal(mbField, mbVip, -19.2, 1, colPitchLine, colSeatCream);
    addSoccerGoal(mbField, mbVip, 19.2, -1, colPitchLine, colSeatCream);

    // Home & Away Technical Team Dugout Shelters on the -Z touchline (Z = -14.6, X = -7.5 and +7.5)
    for (const dx of [-7.5, 7.5]) {
      mbField.addBox(dx, 0.16 + 0.95, -14.6, 5.2, 1.90, 1.45, colVipFrame, { groundY: 0.16 });
      mbBowl.addBox(dx, 0.16 + 0.42, -14.4, 4.8, 0.44, 0.65, colSeatRed, { groundY: 0.16 });
    }

    // 18 Radial Vomitorium Safety Handrails around the Seating Bowl
    for (let k = 1; k < 18; k++) {
      const th = 0.22 + ((TAU - 0.44) * k) / 18;
      const st = Math.sin(th);
      const ct = Math.cos(th);
      mbField.addTube(
        [
          [22.4 * st, 1.35, 16.4 * ct],
          [28.2 * st, 7.55, 22.2 * ct],
        ],
        0.04,
        5,
        colSteelWarm,
        { groundY: 1.0 }
      );
      mbField.addTube(
        [
          [29.2 * st, 10.1, 23.2 * ct],
          [34.5 * st, 14.7, 28.5 * ct],
        ],
        0.04,
        5,
        colSteelWarm,
        { groundY: 10.0 }
      );
    }

    // Sculpted Esplanade Trees & Planters around the outer stadium plaza (strictly away from +Z portal X in [-8..+8]!)
    for (let k = 0; k < 18; k++) {
      const th = 0.28 + ((TAU - 0.56) * k) / 17;
      const tx = 50.8 * Math.sin(th);
      const tz = 44.8 * Math.cos(th);
      mbPlazaTrees.addTreeCluster(tx, 0.16, tz, 1, 1.4, 5.8, colBark, k % 3 === 0 ? colAccentOrange : colGrassLush, {
        seed: 901 + k * 29,
        planter: true,
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 10,
        groundY: 0.16,
      });
    }

    childNodes.push(scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // =========================================================================
  // 6. warm_oled_lighting — 360° Cloud Oculus Stadium Floodlight Ring,
  //    Central Halo Scoreboard Screens (Y=18m), Vaulted +Z Tunnel Light Ribs,
  //    & Perimeter Esplanade Light Totems (100% Warm Zero-Blue OLED!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const mbGlow = grp.addPrimitive(matGlow, "stadium_warm_oled_floodlights_and_halos");
    const mbFixt = grp.addPrimitive(matSteel, "floodlight_housings_and_totem_masts");

    // 48 High-output warm stadium LED floodlight banks along inner cloud oculus ring (Y = 19.45m)
    const nFlood = 48;
    for (let k = 0; k < nFlood; k++) {
      const th = (TAU * k) / nFlood;
      const fx = 21.2 * Math.sin(th);
      const fz = 15.2 * Math.cos(th);
      mbFixt.addBox(fx, 19.55, fz, 1.05, 0.32, 0.52, colVipFrame, { yaw: -th, groundY: 18.0 });
      mbGlow.addBox(fx * 0.985, 19.38, fz * 0.985, 0.92, 0.18, 0.36, colFloodWarm, {
        yaw: -th,
        aoStrength: 0.02,
      });
    }

    // Suspended Central 4-Sided Warm OLED Scoreboard Gondola high over center circle (Y = 17.6..19.8m!)
    mbFixt.addRing(0, 17.8, 0, 2.8, 3.3, 1.8, 16, colVipFrame, { groundY: 17.0 });
    for (let s = 0; s < 4; s++) {
      const th = (TAU * s) / 4;
      const sx = 3.35 * Math.sin(th);
      const sz = 3.35 * Math.cos(th);
      mbGlow.addBox(sx, 18.7, sz, 3.4, 1.45, 0.12, colAmberGlow, { yaw: -th, aoStrength: 0.03 });
      // Suspension cables up to inner cloud oculus
      mbFixt.addTube(
        [
          [3.1 * Math.sin(th), 19.6, 3.1 * Math.cos(th)],
          [20.8 * Math.sin(th), 19.85, 14.8 * Math.cos(th)],
        ],
        0.04,
        5,
        colSteelWarm,
        { groundY: 18.0 }
      );
    }

    // Warm OLED Curved Arch Light Ribs inside the +Z Concourse Tunnel (Y = 4.46..5.22m, strictly above 4.45m!)
    for (let z = 18.0; z <= 43.5; z += 3.2) {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const a = (Math.PI * i) / 10;
        pts.push([(TUNNEL_HALF_W + 0.12) * Math.cos(a), TUNNEL_CLEAR_H + 0.03 + 0.74 * Math.sin(a), z]);
      }
      mbGlow.addTube(pts, 0.055, 6, colAmberGlow, { groundY: 4.4, aoStrength: 0.04 });
    }

    // 16 Warm Illuminated Esplanade Wayfinding & Plaza Light Totems (strictly outside +Z portal corridor!)
    for (let k = 0; k < 16; k++) {
      const th = 0.16 + ((TAU - 0.32) * k) / 15;
      const lx = 51.8 * Math.sin(th);
      const lz = 45.8 * Math.cos(th);
      mbFixt.addCylinder(lx, 0.16, lz, 0.16, 0.11, 4.6, 10, colVipFrame, { groundY: 0.16 });
      mbGlow.addCylinder(lx, 3.65, lz, 0.13, 0.13, 1.05, 10, colAmberGlow, {
        groundY: 3.5,
        aoStrength: 0.04,
      });
    }

    childNodes.push(scene.addNode({ name: "warm_oled_lighting", mesh: grp.index }));
  }

  // Root node containing all 6 requiredParts
  scene.addNode({
    name: `${entry.id}_Root`,
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      tier: entry.tier,
      category: entry.category,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  // Align manifest.entrances[0] to exact outer threshold (0.0, 44.0) of our open +Z concourse tunnel!
  const updatedEntrances = Array.isArray(entry.entrances)
    ? entry.entrances.map((ent, idx) =>
        idx === 0
          ? {
              ...ent,
              side: "+Z",
              localX: PORTAL_LOCAL_X,
              localZ: PORTAL_LOCAL_Z,
            }
          : ent
      )
    : [];

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_L148.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined
      ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg }
      : {}),
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex || "#FF6B00",
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    ...(updatedEntrances.length > 0 ? { entrances: updatedEntrances } : {}),
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL148();
