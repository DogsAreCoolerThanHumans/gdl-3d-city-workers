#!/usr/bin/env node
/**
 * Wave-3 Vehicle Shard Builder: V18 - Moto Patrulla Vialidad Jalisco Touring
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Mechanical & civic fidelity (Policia Vial de Jalisco Heavy Touring Escort Motorcycle):
 *   - Strictly Zero-Blue palette: patrol ivory (#F2F0EC), charcoal (#2E2C2A),
 *     high-visibility Vialidad amber-orange (#E88424), golden amber (#FFB74D),
 *     patrol crimson (#C8281E), and warm brushed alloy/chrome (#7A746E / #D8D2C9)
 *   - X-lathed multi-contour touring tires resting strictly at Y = 0.0000 m,
 *     10-split-spoke cast alloy wheels, and twin front + rear slotted disc brake rotors
 *   - Twin horizontally-opposed Boxer engine cylinders with 14 cooling fins, DOHC heads,
 *     and multi-bend chrome tubular crash guards with auxiliary amber patrol fog pods
 *   - Lofted aerodynamic shark-gill touring fairing, dual warm LED projector headlamps,
 *     tall warm-smoked adjustable touring windscreen, and TFT police cockpit console
 *   - Sculpted 25L ergonomic fuel tank, stitched solo patrol officer saddle,
 *     dual lockable hard side panniers with amber/crimson safety chevrons,
 *     rear VHF/UHF radio top-box, and telescopic amber/crimson LED strobe mast pole
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "V18";
const BUILDER_NAME = "build_V18.mjs";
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
  const fade = (1.0 - aoStrength) + aoStrength * (1.0 - Math.exp(-h / 0.85));
  const dir = ny < -0.25 ? 0.70 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.26, 1.06));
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
 * Revolve a 2D [lx, r] profile around the horizontal X axis passing through (xOffset, cy, cz).
 * When segs is a multiple of 4 and phase = 0, angle 3*PI/2 hits sin = -1.000000 exactly,
 * landing the lowest tire crown vertex at cy - rMax = 0.000000 m with zero drift.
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
      if (deg0) {
        mb.addTriangle(v0Start + i, v1Start + i, v1Start + i + 1);
      } else if (deg1) {
        mb.addTriangle(v0Start + i, v1Start + i, v0Start + i + 1);
      } else {
        mb.addQuad(v0Start + i, v1Start + i, v1Start + i + 1, v0Start + i + 1);
      }
    }
    accumS += segLen;
  }
}

/**
 * Vertex-shared smooth lofted surface across K stations of M 3D points each.
 * Winding: (station k -> k+1) x (point j -> j+1).
 */
function addLoftSurface(mb, stations, rgba, opts = {}) {
  const K = stations.length;
  if (K < 2) return;
  const M = stations[0].length;
  if (M < 2) return;
  const closed = Boolean(opts.closedLoop);
  const flip = Boolean(opts.flip);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;
  const cols = closed ? M + 1 : M;

  const ringStarts = [];
  for (let k = 0; k < K; k++) {
    const start = mb.vertexCount;
    ringStarts.push(start);
    const prevRing = stations[Math.max(0, k - 1)];
    const nextRing = stations[Math.min(K - 1, k + 1)];
    const curRing = stations[k];

    for (let c = 0; c < cols; c++) {
      const j = c % M;
      const jPrev = closed ? (j - 1 + M) % M : Math.max(0, j - 1);
      const jNext = closed ? (j + 1) % M : Math.min(M - 1, j + 1);

      const p = curRing[j];
      const tk = [
        nextRing[j][0] - prevRing[j][0],
        nextRing[j][1] - prevRing[j][1],
        nextRing[j][2] - prevRing[j][2],
      ];
      const tj = [
        curRing[jNext][0] - curRing[jPrev][0],
        curRing[jNext][1] - curRing[jPrev][1],
        curRing[jNext][2] - curRing[jPrev][2],
      ];
      let [nx, ny, nz] = norm3(...cross3(tk, tj));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const colorFn = opts.colorAt ? opts.colorAt(k / (K - 1), c / (cols - 1), p) : rgba;
      mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        c / (cols - 1), k / (K - 1),
        aoShade(colorFn, p[1], ny, groundY, aoStr, extra)
      );
    }
  }

  for (let k = 0; k < K - 1; k++) {
    const a0 = ringStarts[k];
    const b0 = ringStarts[k + 1];
    for (let c = 0; c < cols - 1; c++) {
      if (!flip) {
        mb.addQuad(a0 + c, b0 + c, b0 + c + 1, a0 + c + 1);
      } else {
        mb.addQuad(a0 + c, a0 + c + 1, b0 + c + 1, b0 + c);
      }
    }
  }

  if (closed && opts.capStart) {
    const ring = stations[0];
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= M; cy /= M; cz /= M;
    const t0 = [ring[0][0] - cx, ring[0][1] - cy, ring[0][2] - cz];
    const t1 = [ring[Math.floor(M / 4)][0] - cx, ring[Math.floor(M / 4)][1] - cy, ring[Math.floor(M / 4)][2] - cz];
    let [nx, ny, nz] = norm3(...cross3(t1, t0));
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    const cIdx = mb.addVertex(cx, cy, cz, nx, ny, nz, 0.5, 0.5, aoShade(rgba, cy, ny, groundY, aoStr, extra));
    const rStart = mb.vertexCount;
    for (let c = 0; c <= M; c++) {
      const p = ring[c % M];
      mb.addVertex(p[0], p[1], p[2], nx, ny, nz, 0.5, 0.5, aoShade(rgba, p[1], ny, groundY, aoStr, extra));
    }
    for (let i = 0; i < M; i++) {
      if (!flip) mb.addTriangle(cIdx, rStart + i + 1, rStart + i);
      else mb.addTriangle(cIdx, rStart + i, rStart + i + 1);
    }
  }

  if (closed && opts.capEnd) {
    const ring = stations[K - 1];
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= M; cy /= M; cz /= M;
    const t0 = [ring[0][0] - cx, ring[0][1] - cy, ring[0][2] - cz];
    const t1 = [ring[Math.floor(M / 4)][0] - cx, ring[Math.floor(M / 4)][1] - cy, ring[Math.floor(M / 4)][2] - cz];
    let [nx, ny, nz] = norm3(...cross3(t0, t1));
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    const cIdx = mb.addVertex(cx, cy, cz, nx, ny, nz, 0.5, 0.5, aoShade(rgba, cy, ny, groundY, aoStr, extra));
    const rStart = mb.vertexCount;
    for (let c = 0; c <= M; c++) {
      const p = ring[c % M];
      mb.addVertex(p[0], p[1], p[2], nx, ny, nz, 0.5, 0.5, aoShade(rgba, p[1], ny, groundY, aoStr, extra));
    }
    for (let i = 0; i < M; i++) {
      if (!flip) mb.addTriangle(cIdx, rStart + i, rStart + i + 1);
      else mb.addTriangle(cIdx, rStart + i + 1, rStart + i);
    }
  }
}

/**
 * Generates a rounded-rectangle loop in local XY centered at (cx, cy, cz)
 */
function superEllipseRing(cx, cy, cz, rx, ry, power, nPts, tiltX = 0) {
  const pts = [];
  const ct = Math.cos(tiltX);
  const st = Math.sin(tiltX);
  for (let i = 0; i < nPts; i++) {
    const a = (TAU * i) / nPts;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const lx = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / power) * rx;
    const ly = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / power) * ry;
    pts.push([cx + lx, cy + ly * ct, cz + ly * st]);
  }
  return pts;
}

function buildMotoVialidad() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V18_Moto_Patrulla_Vialidad_Touring");

  // Strictly Zero-Blue PBR Materials
  const matIvoryPaint = scene.addMaterial("Pintura_Marfil_Patrulla", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.24,
  });
  const matAmberLivery = scene.addMaterial("Franjas_Ambar_Vialidad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.28,
  });
  const matRubberMatte = scene.addMaterial("Caucho_Y_Vinil_Charcoal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.78,
  });
  const matEngineAlloy = scene.addMaterial("Aleacion_Motor_Y_Chasis", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.36,
  });
  const matChrome = scene.addMaterial("Cromo_Defensas_Y_Escape", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.90,
    roughnessFactor: 0.18,
  });
  const matWarmScreen = scene.addMaterial("Parabrisas_Ahumado_Calido", {
    baseColorFactor: [0.34, 0.30, 0.26, 1],
    metallicFactor: 0.15,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matAmberStrobe = scene.addMaterial("Estrobo_Y_Faro_Ambar", {
    baseColorFactor: [1.0, 0.84, 0.44, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.62, 0.12],
  });
  const matCrimsonStrobe = scene.addMaterial("Estrobo_Y_Calavera_Carmesi", {
    baseColorFactor: [0.96, 0.20, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.94, 0.14, 0.08],
  });
  const matWarmHeadlight = scene.addMaterial("Faro_Proyector_Calido", {
    baseColorFactor: [1.0, 0.95, 0.84, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.12,
    emissiveFactor: [0.96, 0.84, 0.58],
  });

  // Strictly Zero-Blue Linear Colors (R >= G >= B everywhere)
  const colIvory = hexToLinear("#F2F0EC");
  const colCharcoal = hexToLinear("#2E2C2A");
  const colTireBlack = hexToLinear("#1E1C1A");
  const colVialOrange = hexToLinear("#E88424");
  const colAmber = hexToLinear("#FFB74D");
  const colCrimson = hexToLinear("#C8281E");
  const colAlloy = hexToLinear("#7A746E");
  const colChrome = hexToLinear("#D8D2C9");
  const colGunmetal = hexToLinear("#4A443F");
  const colGoldAnodized = hexToLinear("#C98E32");
  const colWarmScreen = hexToLinear("#3D3630");
  const colWarmLamp = hexToLinear("#FFF1D6");

  const childNodes = [];

  // Core touring motorcycle geometry constants (1.05 x 1.55 x 2.45 m, front faces +Z)
  const zFront = 0.84;
  const rFront = 0.315;
  const zRear = -0.76;
  const rRear = 0.320;

  // =========================================================================
  // 1. Spoked_Alloy_Wheels_And_Brakes
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Spoked_Alloy_Wheels_And_Brakes");
    const mbTire = grp.addPrimitive(matRubberMatte, "touring_tires_and_seals");
    const mbAlloy = grp.addPrimitive(matEngineAlloy, "spoked_alloy_rims_and_calipers");
    const mbChrome = grp.addPrimitive(matChrome, "twin_disc_brake_rotors");

    const buildTouringWheel = (wz, rOuter, halfTireW, rRim, isFront) => {
      const cy = rOuter; // Exact Y = 0.0000 contact when segs % 4 === 0
      const hw = halfTireW;
      // Multi-contour sport-touring radial tire profile with central rain groove
      const tireProfile = [
        [-hw * 0.68, rRim],
        [-hw * 0.88, rRim + 0.024],
        [-hw * 1.00, rRim + 0.056],
        [-hw * 0.96, rOuter - 0.036],
        [-hw * 0.74, rOuter - 0.014],
        [-hw * 0.42, rOuter - 0.004],
        [-hw * 0.12, rOuter],
        [-hw * 0.04, rOuter - 0.005],
        [hw * 0.04, rOuter - 0.005],
        [hw * 0.12, rOuter],
        [hw * 0.42, rOuter - 0.004],
        [hw * 0.74, rOuter - 0.014],
        [hw * 0.96, rOuter - 0.036],
        [hw * 1.00, rRim + 0.056],
        [hw * 0.88, rRim + 0.024],
        [hw * 0.68, rRim],
      ];
      addLatheX(mbTire, 0, cy, wz, tireProfile, 60, colTireBlack, {
        groundY: 0.0,
        aoStrength: 0.38,
      });

      // Angled sport-touring chevron shoulder tread ribs (strictly above Y = 0.035 m)
      const treadCount = 36;
      for (let t = 0; t < treadCount; t++) {
        const a = (TAU * t) / treadCount;
        const sa = Math.sin(a);
        const ca = Math.cos(a);
        const py = cy + (rOuter - 0.008) * sa;
        if (py < 0.042) continue;
        const pz = wz + (rOuter - 0.008) * ca;
        for (const side of [-1, 1]) {
          const aOff = a + (side > 0 ? 0.035 : -0.035);
          const y1 = cy + (rOuter - 0.006) * Math.sin(aOff);
          const z1 = wz + (rOuter - 0.006) * Math.cos(aOff);
          const y2 = cy + (rOuter - 0.024) * Math.sin(aOff - 0.05);
          const z2 = wz + (rOuter - 0.024) * Math.cos(aOff - 0.05);
          if (y1 < 0.04 || y2 < 0.04) continue;
          mbTire.addTube(
            [[side * hw * 0.18, py, pz], [side * hw * 0.55, y1, z1], [side * hw * 0.88, y2, z2]],
            0.0055,
            4,
            shadeColor(colTireBlack, 0.84),
            { groundY: 0.0, aoStrength: 0.32 }
          );
        }
      }

      // Drop-center cast alloy rim barrel & stepped outer bead flanges
      const rw = hw * 0.68;
      const rimProfile = [
        [-rw, rRim + 0.008],
        [-rw + 0.012, rRim + 0.008],
        [-rw + 0.018, rRim - 0.014],
        [-rw * 0.45, rRim - 0.018],
        [-rw * 0.25, rRim - 0.028],
        [rw * 0.25, rRim - 0.028],
        [rw * 0.45, rRim - 0.018],
        [rw - 0.018, rRim - 0.014],
        [rw - 0.012, rRim + 0.008],
        [rw, rRim + 0.008],
        [rw, rRim - 0.018],
        [rw * 0.35, rRim - 0.036],
        [-rw * 0.35, rRim - 0.036],
        [-rw, rRim - 0.018],
        [-rw, rRim + 0.008],
      ];
      addLatheX(mbAlloy, 0, cy, wz, rimProfile, 48, colAlloy, {
        groundY: 0.0,
        aoStrength: 0.28,
      });

      // Golden-amber Vialidad reflective rim-stripe pinstripe on both wheel lips
      for (const sx of [-1, 1]) {
        addLatheX(
          mbAlloy,
          sx * (rw + 0.001),
          cy,
          wz,
          [
            [0, rRim - 0.014],
            [sx * 0.002, rRim - 0.008],
            [0, rRim - 0.002],
          ],
          48,
          colAmber,
          { groundY: 0.0, aoStrength: 0.16 }
        );
      }

      // Machined center hub + axle spindle
      const hubW = isFront ? 0.068 : 0.082;
      addLatheX(
        mbAlloy,
        0,
        cy,
        wz,
        [
          [-hubW, 0.022],
          [-hubW, 0.056],
          [-hubW * 0.6, 0.064],
          [hubW * 0.6, 0.064],
          [hubW, 0.056],
          [hubW, 0.022],
          [-hubW, 0.022],
        ],
        28,
        colGunmetal,
        { groundY: 0.0, aoStrength: 0.28 }
      );
      addLatheX(
        mbChrome,
        0,
        cy,
        wz,
        [
          [-hubW - 0.026, 0.0],
          [-hubW - 0.026, 0.018],
          [hubW + 0.026, 0.018],
          [hubW + 0.026, 0.0],
        ],
        16,
        colChrome,
        { groundY: 0.0, aoStrength: 0.22 }
      );

      // 10 split-Y cast alloy spokes (20 angled spoke struts)
      const nPairs = 10;
      const rSpokeEnd = rRim - 0.032;
      for (let s = 0; s < nPairs; s++) {
        const aBase = (TAU * s) / nPairs;
        for (const branch of [-1, 1]) {
          const aHub = aBase + branch * 0.06;
          const aRim = aBase + branch * 0.17;
          const xHub = (s % 2 === 0 ? 1 : -1) * hubW * 0.42;
          const xRim = branch * rw * 0.26;
          mbAlloy.addTube(
            [
              [xHub, cy + 0.055 * Math.sin(aHub), wz + 0.055 * Math.cos(aHub)],
              [xHub * 0.5, cy + 0.115 * Math.sin((aHub + aRim) * 0.5), wz + 0.115 * Math.cos((aHub + aRim) * 0.5)],
              [xRim, cy + rSpokeEnd * Math.sin(aRim), wz + rSpokeEnd * Math.cos(aRim)],
            ],
            0.0085,
            6,
            colAlloy,
            { groundY: 0.0, aoStrength: 0.24 }
          );
        }
      }
    };

    const buildDiscRotorAndCaliper = (xPos, cy, wz, rDisc, sideSign, caliperAngle) => {
      // Stainless steel ventilated disc rotor blade
      const t = 0.0045;
      const rIn = rDisc * 0.64;
      addLatheX(
        mbChrome,
        xPos,
        cy,
        wz,
        [
          [-t, rIn],
          [-t, rDisc],
          [t, rDisc],
          [t, rIn],
          [-t, rIn],
        ],
        40,
        colChrome,
        { groundY: 0.0, aoStrength: 0.20 }
      );
      // Anodized inner carrier spider ring + 10 floating rotor bobbins
      addLatheX(
        mbAlloy,
        xPos,
        cy,
        wz,
        [
          [-t * 1.1, 0.060],
          [-t * 1.1, rIn - 0.008],
          [t * 1.1, rIn - 0.008],
          [t * 1.1, 0.060],
          [-t * 1.1, 0.060],
        ],
        24,
        colGunmetal,
        { groundY: 0.0, aoStrength: 0.26 }
      );
      for (let b = 0; b < 10; b++) {
        const a = (TAU * b) / 10;
        const by = cy + (rIn - 0.004) * Math.sin(a);
        const bz = wz + (rIn - 0.004) * Math.cos(a);
        addLatheX(
          mbAlloy,
          xPos,
          by,
          bz,
          [
            [-0.007, 0.0],
            [-0.007, 0.008],
            [0.007, 0.008],
            [0.007, 0.0],
          ],
          8,
          colGoldAnodized,
          { groundY: 0.0, aoStrength: 0.20 }
        );
      }
      // ABS slotted encoder ring
      if (sideSign < 0) {
        addLatheX(
          mbAlloy,
          xPos + sideSign * 0.006,
          cy,
          wz,
          [
            [-0.002, 0.066],
            [-0.002, 0.086],
            [0.002, 0.086],
            [0.002, 0.066],
            [-0.002, 0.066],
          ],
          28,
          colCharcoal,
          { groundY: 0.0 }
        );
      }

      // Radial 4-piston golden-amber anodized brake caliper
      const rCal = rDisc - 0.018;
      const calY = cy + rCal * Math.sin(caliperAngle);
      const calZ = wz + rCal * Math.cos(caliperAngle);
      mbAlloy.addBox(xPos, calY, calZ, 0.048, 0.095, 0.058, colGoldAnodized, {
        groundY: 0.0,
        aoStrength: 0.22,
      });
      for (const pOff of [-0.022, 0.022]) {
        addLatheX(
          mbChrome,
          xPos,
          calY + pOff * Math.cos(caliperAngle),
          calZ - pOff * Math.sin(caliperAngle),
          [
            [-0.026, 0.0],
            [-0.026, 0.014],
            [0.026, 0.014],
            [0.026, 0.0],
          ],
          10,
          colAlloy,
          { groundY: 0.0 }
        );
      }
    };

    // Build front (120/70-ZR17) and rear (180/55-ZR17) wheels
    buildTouringWheel(zFront, rFront, 0.064, 0.216, true);
    buildTouringWheel(zRear, rRear, 0.092, 0.216, false);

    // Twin front 320mm floating disc rotors & calipers + single rear 276mm disc rotor
    buildDiscRotorAndCaliper(-0.078, rFront, zFront, 0.160, -1, 2.55);
    buildDiscRotorAndCaliper(0.078, rFront, zFront, 0.160, 1, 2.55);
    buildDiscRotorAndCaliper(0.092, rRear, zRear, 0.138, 1, 0.85);

    // Single-sided Paralever shaft-drive swingarm & bevel final-drive housing on -X rear
    addLatheX(
      mbAlloy,
      -0.098,
      rRear,
      zRear,
      [
        [-0.036, 0.0],
        [-0.036, 0.078],
        [0.018, 0.084],
        [0.018, 0.0],
      ],
      24,
      colGunmetal,
      { groundY: 0.0, aoStrength: 0.30 }
    );
    mbAlloy.addTube(
      [
        [-0.105, rRear + 0.01, zRear + 0.04],
        [-0.112, 0.36, -0.44],
        [-0.095, 0.40, -0.14],
      ],
      0.036,
      12,
      colGunmetal,
      { groundY: 0.0, aoStrength: 0.32 }
    );
    // Paralever torque reaction strut
    mbAlloy.addTube(
      [
        [-0.105, rRear - 0.065, zRear + 0.02],
        [-0.098, 0.31, -0.20],
      ],
      0.012,
      8,
      colAlloy,
      { groundY: 0.0 }
    );

    childNodes.push(scene.addNode({ name: "Spoked_Alloy_Wheels_And_Brakes", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Chassis_Boxer_Engine_Guards
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Chassis_Boxer_Engine_Guards");
    const mbAlloy = grp.addPrimitive(matEngineAlloy, "boxer_engine_and_forks");
    const mbDark = grp.addPrimitive(matRubberMatte, "trellis_frame_and_covers");
    const mbChrome = grp.addPrimitive(matChrome, "crash_guards_and_stanchions");
    const mbIvory = grp.addPrimitive(matIvoryPaint, "front_fender_ivory");
    const mbAmber = grp.addPrimitive(matAmberStrobe, "aux_patrol_fog_lenses");

    // Telescopic front fork assembly (raked smoothly from front axle zFront=0.84 to steering head)
    for (const sx of [-0.106, 0.106]) {
      // Lower cast fork slider
      mbAlloy.addTube(
        [
          [sx, rFront - 0.02, zFront - 0.01],
          [sx, 0.60, 0.68],
        ],
        0.027,
        14,
        colGunmetal,
        { groundY: 0.0, aoStrength: 0.28 }
      );
      // Chrome inner fork stanchion up to upper triple clamp
      mbChrome.addTube(
        [
          [sx, 0.58, 0.69],
          [sx, 0.98, 0.46],
        ],
        0.021,
        14,
        colChrome,
        { groundY: 0.0, aoStrength: 0.20 }
      );
      // Braided front brake hose
      mbDark.addTube(
        [
          [sx * 0.80, rFront + 0.09, zFront - 0.11],
          [sx * 0.95, 0.58, 0.66],
          [sx * 0.85, 0.96, 0.46],
        ],
        0.0045,
        5,
        colCharcoal,
        { groundY: 0.0 }
      );
    }
    // Lower & upper triple-tree fork bridges + Telelever front wishbone arm
    mbAlloy.addBox(0, 0.72, 0.61, 0.26, 0.036, 0.08, colAlloy, { groundY: 0.0 });
    mbAlloy.addBox(0, 0.96, 0.47, 0.25, 0.034, 0.09, colAlloy, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbDark.addTube(
        [[sx * 0.09, 0.52, 0.26], [sx * 0.08, 0.64, 0.62], [0, 0.65, 0.64]],
        0.016,
        8,
        colCharcoal,
        { groundY: 0.0 }
      );
    }

    // Sculpted aerodynamic front fender wrapping over front tire
    const fenderStations = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const ang = -0.22 + t * 1.68; // wraps from rear-lower to front nose
      const rF = rFront + 0.026;
      const fy = rFront + rF * Math.sin(ang);
      const fz = zFront + rF * Math.cos(ang);
      const w = 0.074 - 0.014 * Math.abs(t - 0.5);
      fenderStations.push([
        [-w, fy - 0.028, fz],
        [-w * 0.82, fy + 0.006, fz],
        [0, fy + 0.014, fz],
        [w * 0.82, fy + 0.006, fz],
        [w, fy - 0.028, fz],
      ]);
    }
    addLoftSurface(mbIvory, fenderStations, colIvory, { groundY: 0.0, aoStrength: 0.24 });

    // Chrome front fender patrol bumper rail hoop & upright Vialidad crest plate
    mbChrome.addTube(
      [
        [-0.082, 0.36, zFront + 0.14],
        [-0.080, 0.39, zFront + 0.35],
        [0.0, 0.40, zFront + 0.375],
        [0.080, 0.39, zFront + 0.35],
        [0.082, 0.36, zFront + 0.14],
      ],
      0.0085,
      8,
      colChrome,
      { groundY: 0.0, aoStrength: 0.18 }
    );
    mbIvory.addBox(0, 0.695, zFront + 0.06, 0.014, 0.065, 0.20, colIvory, { groundY: 0.0 });
    mbAmber.addBox(0, 0.70, zFront + 0.06, 0.018, 0.028, 0.16, colAmber, { groundY: 0.0, aoStrength: 0.08 });

    // Tubular steel trellis frame & rear subframe trusses
    for (const sx of [-1, 1]) {
      const tr = [
        [[sx * 0.08, 0.92, 0.42], [sx * 0.13, 0.66, 0.14], [sx * 0.12, 0.42, -0.14]],
        [[sx * 0.08, 0.92, 0.42], [sx * 0.14, 0.78, -0.06], [sx * 0.12, 0.42, -0.14]],
        [[sx * 0.14, 0.78, -0.06], [sx * 0.15, 0.78, -0.54], [sx * 0.13, 0.84, -0.96]],
        [[sx * 0.12, 0.42, -0.14], [sx * 0.14, 0.62, -0.52], [sx * 0.13, 0.84, -0.96]],
      ];
      for (const seg of tr) {
        mbDark.addTube(seg, 0.015, 7, colCharcoal, { groundY: 0.0, aoStrength: 0.32 });
      }
    }

    // Central Boxer crankcase, oil pan sump ribs, gearbox & alternator housing
    mbAlloy.addBox(0, 0.44, 0.08, 0.28, 0.32, 0.46, colAlloy, { groundY: 0.0, aoStrength: 0.36 });
    mbDark.addBox(0, 0.26, 0.08, 0.26, 0.06, 0.42, colGunmetal, { groundY: 0.0, aoStrength: 0.42 });
    // Perforated aluminum underbody skid plate (minY = 0.21 m, high ground clearance)
    mbAlloy.addBox(0, 0.22, 0.10, 0.30, 0.02, 0.48, shadeColor(colChrome, 0.85), { groundY: 0.0 });
    // Front alternator belt cover dome
    mbDark.addSphere(0, 0.48, 0.33, 0.10, 0.13, 0.05, 10, 14, colCharcoal, { groundY: 0.0 });

    // Helical rear monoshock spring in high-visibility Vialidad amber-orange
    const shockHelix = [];
    for (let i = 0; i <= 44; i++) {
      const t = i / 44;
      const a = t * TAU * 5.5;
      const sy = 0.38 + t * 0.28;
      const sz = -0.34 - t * 0.10;
      shockHelix.push([0.042 * Math.cos(a), sy, sz + 0.042 * Math.sin(a)]);
    }
    mbAlloy.addTube([[0, 0.35, -0.33], [0, 0.69, -0.45]], 0.018, 8, colChrome, { groundY: 0.0 });
    mbAlloy.addTube(shockHelix, 0.0085, 6, colVialOrange, { groundY: 0.0, aoStrength: 0.22 });

    // Twin Horizontally-Opposed Boxer Engine Cylinders (protruding left -X and right +X)
    for (const sx of [-1, 1]) {
      const zCyl = 0.14 + sx * 0.028; // Authentic slight boxer cylinder longitudinal offset!
      const yCyl = 0.43;

      // Cylinder base barrel + 13 crisp air/liquid cooling fins via addLatheX
      const finProfile = [];
      let curX = 0.13;
      finProfile.push([curX, 0.072]);
      for (let f = 0; f < 13; f++) {
        const fx0 = 0.14 + f * 0.014;
        const rFin = 0.096 + 0.016 * Math.sin((f / 12) * Math.PI);
        finProfile.push([fx0, 0.074]);
        finProfile.push([fx0 + 0.002, rFin]);
        finProfile.push([fx0 + 0.007, rFin]);
        finProfile.push([fx0 + 0.009, 0.074]);
        curX = fx0 + 0.012;
      }
      finProfile.push([curX, 0.088]);

      const signedProfile = sx > 0
        ? finProfile
        : finProfile.slice().reverse().map(([lx, r]) => [-lx, r]);

      addLatheX(mbAlloy, 0, yCyl, zCyl, signedProfile, 28, colAlloy, {
        groundY: 0.0,
        aoStrength: 0.32,
      });

      // Sculpted magnesium DOHC valve cover head + horizontal spark-plug guard bar
      const headX = sx * 0.375;
      mbDark.addSphere(headX, yCyl, zCyl, 0.062, 0.106, 0.118, 10, 14, colGunmetal, {
        groundY: 0.0,
        aoStrength: 0.28,
      });
      mbAlloy.addBox(sx * 0.415, yCyl, zCyl, 0.032, 0.044, 0.21, colCharcoal, {
        groundY: 0.0,
        aoStrength: 0.26,
      });
      mbChrome.addBox(sx * 0.432, yCyl, zCyl, 0.008, 0.018, 0.16, colChrome, { groundY: 0.0 });

      // Intake manifold throttle body & fuel injector rail behind cylinder
      mbDark.addTube(
        [
          [sx * 0.25, yCyl + 0.07, zCyl - 0.08],
          [sx * 0.18, yCyl + 0.16, zCyl - 0.16],
          [sx * 0.10, yCyl + 0.22, -0.06],
        ],
        0.024,
        10,
        colCharcoal,
        { groundY: 0.0 }
      );

      // Rider & patrol officer footpeg brackets, rubber pegs & tucked side stand
      mbAlloy.addTube(
        [[sx * 0.14, 0.36, -0.14], [sx * 0.26, 0.33, -0.18]],
        0.014,
        8,
        colAlloy,
        { groundY: 0.0 }
      );
      mbDark.addBox(sx * 0.29, 0.33, -0.18, 0.08, 0.022, 0.034, colCharcoal, { groundY: 0.0 });

      // Multi-bend Chrome Boxer Engine Crash Guard Cage (Defensas Policiales)
      const guardLoop = [
        [sx * 0.13, 0.29, 0.30],
        [sx * 0.34, 0.29, 0.30],
        [sx * 0.465, 0.33, 0.26],
        [sx * 0.475, 0.44, 0.24],
        [sx * 0.470, 0.55, 0.16],
        [sx * 0.455, 0.54, 0.00],
        [sx * 0.32, 0.44, -0.04],
        [sx * 0.14, 0.38, -0.04],
      ];
      mbChrome.addTube(guardLoop, 0.0145, 10, colChrome, { groundY: 0.0, aoStrength: 0.20 });
      // Cross brace & lower return bar on crash cage
      mbChrome.addTube(
        [
          [sx * 0.465, 0.33, 0.26],
          [sx * 0.455, 0.33, 0.02],
          [sx * 0.14, 0.31, -0.02],
        ],
        0.013,
        10,
        colChrome,
        { groundY: 0.0, aoStrength: 0.22 }
      );

      // Auxiliary Patrol LED Amber Fog/Pursuit Pod mounted on upper crash bar
      const fogX = sx * 0.43;
      const fogY = 0.585;
      const fogZ = 0.26;
      mbDark.addCylinder(fogX, fogY - 0.02, fogZ, 0.032, 0.034, 0.068, 14, colCharcoal, {
        groundY: 0.0,
      });
      // Forward-facing housing & glowing amber lens
      mbDark.addSphere(fogX, fogY + 0.015, fogZ, 0.034, 0.034, 0.046, 8, 12, colCharcoal, { groundY: 0.0 });
      mbAmber.addSphere(fogX, fogY + 0.015, fogZ + 0.036, 0.027, 0.027, 0.012, 8, 12, colAmber, {
        groundY: 0.0,
        aoStrength: 0.06,
      });
    }

    childNodes.push(scene.addNode({ name: "Chassis_Boxer_Engine_Guards", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Front_Touring_Fairing_Screen
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Front_Touring_Fairing_Screen");
    const mbIvory = grp.addPrimitive(matIvoryPaint, "touring_cowling_ivory");
    const mbLivery = grp.addPrimitive(matAmberLivery, "vialidad_fairing_chevrons");
    const mbDark = grp.addPrimitive(matRubberMatte, "cockpit_dash_and_vents");
    const mbScreen = grp.addPrimitive(matWarmScreen, "aerodynamic_touring_windscreen");
    const mbHeadlight = grp.addPrimitive(matWarmHeadlight, "dual_led_projector_headlamps");
    const mbAmberGlow = grp.addPrimitive(matAmberStrobe, "front_amber_pursuit_strobes");
    const mbCrimsonGlow = grp.addPrimitive(matCrimsonStrobe, "front_crimson_pursuit_strobes");

    // Sculpted full aerodynamic touring upper & side shark-gill cowling (Z = +0.20 -> +0.96 m)
    const cowlingSpecs = [
      { z: 0.18, cy: 0.80, rx: 0.34, ry: 0.30, p: 2.6 },
      { z: 0.34, cy: 0.85, rx: 0.42, ry: 0.33, p: 2.8 },
      { z: 0.52, cy: 0.90, rx: 0.44, ry: 0.31, p: 2.8 },
      { z: 0.70, cy: 0.94, rx: 0.38, ry: 0.25, p: 2.6 },
      { z: 0.86, cy: 0.96, rx: 0.27, ry: 0.18, p: 2.4 },
      { z: 0.97, cy: 0.95, rx: 0.16, ry: 0.11, p: 2.2 },
    ];
    // Open-bottom cowling U-arch stations wrapping over the forks and engine front
    const cowlOuter = [];
    const cowlInner = [];
    const archPts = 22;
    for (const st of cowlingSpecs) {
      const ringO = [];
      const ringI = [];
      for (let i = 0; i <= archPts; i++) {
        const u = i / archPts;
        const a = -0.32 * Math.PI + u * (1.64 * Math.PI); // from right lower skirt over top crown to left lower skirt
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const x = ca * st.rx;
        const y = st.cy + sa * st.ry;
        ringO.push([x, y, st.z]);
        ringI.push([x * 0.93, y - 0.014, st.z - 0.008]);
      }
      cowlOuter.push(ringO);
      cowlInner.push(ringI);
    }
    addLoftSurface(mbIvory, cowlOuter, colIvory, {
      groundY: 0.0,
      aoStrength: 0.22,
      colorAt: (_u, _v, p) => {
        const [x, y, z] = p;
        if (Math.abs(x) > 0.24 && z > 0.22 && z < 0.82) {
          const band = y - (0.76 + (z - 0.22) * 0.34);
          if (band > -0.02 && band < 0.085) return colVialOrange;
          if (band >= 0.085 && band < 0.125) return colAmber;
        }
        return colIvory;
      },
    });
    addLoftSurface(mbDark, cowlInner, colCharcoal, { flip: true, groundY: 0.0, aoStrength: 0.35 });

    // Sculpted lower chin fairing & oil-cooler radiator air scoop
    mbIvory.addBox(0, 0.74, 0.66, 0.34, 0.16, 0.30, colIvory, { groundY: 0.0, aoStrength: 0.26 });
    mbDark.addBox(0, 0.76, 0.80, 0.26, 0.10, 0.06, colCharcoal, { groundY: 0.0 });
    for (let s = 0; s < 5; s++) {
      mbDark.addBox(0, 0.725 + s * 0.018, 0.825, 0.24, 0.006, 0.03, colAlloy, { groundY: 0.0 });
    }

    // Conformal 3D raised Vialidad Jalisco amber, gold & crimson side aerodynamic winglets + shark gills
    for (const sx of [-1, 1]) {
      const upperTrim = [];
      const mainWing = [];
      const lowerFlash = [];
      for (let idx = 0; idx < 5; idx++) {
        const st = cowlingSpecs[idx];
        const aMid = sx > 0 ? 0.14 : Math.PI - 0.14;
        const aTop = sx > 0 ? 0.34 : Math.PI - 0.34;
        const aBot = sx > 0 ? -0.06 : Math.PI + 0.06;
        mainWing.push([Math.cos(aMid) * (st.rx + 0.010), st.cy + Math.sin(aMid) * st.ry, st.z]);
        upperTrim.push([Math.cos(aTop) * (st.rx + 0.009), st.cy + Math.sin(aTop) * st.ry, st.z]);
        lowerFlash.push([Math.cos(aBot) * (st.rx + 0.009), st.cy + Math.sin(aBot) * st.ry, st.z]);
      }
      mbLivery.addTube(mainWing, 0.018, 8, colVialOrange, { groundY: 0.0, aoStrength: 0.16 });
      mbLivery.addTube(upperTrim, 0.012, 6, colAmber, { groundY: 0.0, aoStrength: 0.14 });
      mbLivery.addTube(lowerFlash, 0.010, 6, colCrimson, { groundY: 0.0, aoStrength: 0.18 });
      // Aerodynamic charcoal shark-gill heat extraction vents
      for (let g = 0; g < 3; g++) {
        mbDark.addBox(
          sx * 0.415,
          0.74 + g * 0.036,
          0.38 + g * 0.04,
          0.024,
          0.016,
          0.11,
          colCharcoal,
          { yaw: sx * 0.16, groundY: 0.0 }
        );
      }
    }

    // Dual Warm LED Projector Headlamp Cluster & Halo Rings at Fairing Nose (Z ~ +0.94 m)
    mbDark.addBox(0, 0.96, 0.92, 0.34, 0.14, 0.10, colCharcoal, { groundY: 0.0 });
    // Center high-beam projector + flanking low-beam LED projectors & halo rings
    mbHeadlight.addSphere(0, 0.96, 0.975, 0.048, 0.044, 0.028, 10, 14, colWarmLamp, {
      groundY: 0.0,
      aoStrength: 0.04,
    });
    for (const sx of [-1, 1]) {
      const hx = sx * 0.105;
      mbHeadlight.addSphere(hx, 0.965, 0.955, 0.042, 0.038, 0.024, 10, 14, colWarmLamp, {
        groundY: 0.0,
        aoStrength: 0.04,
      });
      const halo = [];
      for (let i = 0; i <= 18; i++) {
        const a = (TAU * i) / 18;
        halo.push([hx + 0.048 * Math.cos(a), 0.965 + 0.042 * Math.sin(a), 0.962]);
      }
      mbAmberGlow.addTube(halo, 0.0055, 5, colAmber, { groundY: 0.0, aoStrength: 0.04 });

      // Flush front emergency pursuit strobes (Left: Crimson, Right: Amber — Strictly Zero-Blue!)
      const strobeBuilder = sx < 0 ? mbCrimsonGlow : mbAmberGlow;
      const strobeColor = sx < 0 ? colCrimson : colAmber;
      strobeBuilder.addBox(sx * 0.24, 0.92, 0.85, 0.075, 0.034, 0.04, strobeColor, {
        yaw: -sx * 0.38,
        groundY: 0.0,
        aoStrength: 0.05,
      });
      // Lower side amber marker reflector
      mbAmberGlow.addBox(sx * 0.13, 0.56, 0.66, 0.014, 0.048, 0.026, colAmber, { groundY: 0.0 });
    }

    // Tall Curved Aerodynamic Touring Windshield (Y = 1.04 -> 1.45 m, Z = +0.84 -> +0.42 m)
    const screenStations = [];
    for (let k = 0; k <= 14; k++) {
      const v = k / 14;
      const sy = 1.04 + v * 0.41;
      const sz = 0.85 - v * 0.36 - 0.04 * Math.sin(v * Math.PI);
      const halfW = 0.28 - 0.04 * v * v + 0.025 * Math.sin(v * Math.PI);
      const archDepth = 0.085 * (1.0 - 0.25 * v);
      const row = [];
      for (let i = 0; i <= 16; i++) {
        const u = (i / 16) * 2 - 1; // -1..+1
        const px = u * halfW;
        const pz = sz + archDepth * (1.0 - u * u);
        const py = sy - 0.018 * u * u;
        row.push([px, py, pz]);
      }
      screenStations.push(row);
    }
    addLoftSurface(mbScreen, screenStations, colWarmScreen, {
      groundY: 1.0,
      aoStrength: 0.08,
    });
    // Billet aluminum electric windscreen support brackets
    for (const sx of [-0.14, 0.14]) {
      mbDark.addTube(
        [
          [sx, 1.02, 0.72],
          [sx, 1.16, 0.73],
          [sx * 1.05, 1.24, 0.66],
        ],
        0.009,
        6,
        colGunmetal,
        { groundY: 0.9 }
      );
    }

    // Inner Cockpit Dashboard, Glare Visor, TFT Patrol Display & Twin Analog Gauges
    mbDark.addBox(0, 1.04, 0.58, 0.42, 0.14, 0.18, colCharcoal, { groundY: 0.8 });
    mbDark.addBox(0, 1.12, 0.59, 0.34, 0.04, 0.14, shadeColor(colCharcoal, 0.86), { groundY: 0.8 });
    // Warm amber backlit police TFT patrol screen (Zero-Blue!)
    mbAmberGlow.addBox(0, 1.06, 0.50, 0.15, 0.085, 0.02, colAmber, { groundY: 0.9, aoStrength: 0.06 });
    for (const sx of [-0.125, 0.125]) {
      mbDark.addCylinder(sx, 1.05, 0.51, 0.038, 0.038, 0.03, 16, colAlloy, { groundY: 0.9 });
    }
    // Police PA speaker horn tucked inside front right lower fairing
    mbDark.addCylinder(0.18, 0.64, 0.54, 0.048, 0.068, 0.09, 14, colCharcoal, { groundY: 0.0 });

    childNodes.push(scene.addNode({ name: "Front_Touring_Fairing_Screen", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Fuel_Tank_And_Patrol_Saddle
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Fuel_Tank_And_Patrol_Saddle");
    const mbIvory = grp.addPrimitive(matIvoryPaint, "fuel_tank_and_rear_cowl");
    const mbLivery = grp.addPrimitive(matAmberLivery, "tank_vialidad_stripes");
    const mbSaddle = grp.addPrimitive(matRubberMatte, "solo_patrol_saddle_and_pads");
    const mbAlloy = grp.addPrimitive(matChrome, "aircraft_fuel_cap_and_emblems");

    // Sculpted 25L Ergonomic Touring Fuel Tank (Z = -0.18 -> +0.38 m, Y = 0.76 -> 1.08 m)
    const tankSpecs = [
      { z: -0.20, cy: 0.83, rx: 0.14, ry: 0.09, p: 2.4 },
      { z: -0.08, cy: 0.88, rx: 0.18, ry: 0.13, p: 2.4 },
      { z: 0.05, cy: 0.93, rx: 0.24, ry: 0.15, p: 2.6 },
      { z: 0.18, cy: 0.95, rx: 0.27, ry: 0.16, p: 2.8 },
      { z: 0.30, cy: 0.93, rx: 0.23, ry: 0.14, p: 2.6 },
      { z: 0.39, cy: 0.89, rx: 0.16, ry: 0.10, p: 2.2 },
    ];
    const tankStations = tankSpecs.map((s) => superEllipseRing(0, s.cy, s.z, s.rx, s.ry, s.p, 24));
    addLoftSurface(mbIvory, tankStations, colIvory, {
      closedLoop: true,
      capStart: true,
      capEnd: true,
      groundY: 0.0,
      aoStrength: 0.20,
    });

    // Vialidad amber-orange center racing/patrol tank rib & side emblems
    mbLivery.addBox(0, 1.085, 0.12, 0.11, 0.025, 0.36, colVialOrange, { groundY: 0.8, aoStrength: 0.14 });
    // Aircraft-style machined alloy fuel filler cap + 6 perimeter bolts
    mbAlloy.addCylinder(0, 1.092, 0.20, 0.044, 0.042, 0.016, 20, colChrome, { groundY: 0.9 });
    mbSaddle.addCylinder(0, 1.098, 0.02, 0.048, 0.046, 0.012, 12, colCharcoal, { groundY: 0.9 });

    // Rubber knee-grip tank pads & gold Vialidad shield roundels on tank flanks
    for (const sx of [-1, 1]) {
      mbSaddle.addBox(sx * 0.205, 0.89, 0.00, 0.024, 0.11, 0.22, colCharcoal, {
        yaw: sx * 0.18,
        groundY: 0.6,
      });
      addLatheX(
        mbLivery,
        sx * 0.268,
        0.96,
        0.19,
        [
          [0, 0],
          [sx * 0.006, 0.032],
          [0, 0.034],
        ],
        16,
        colAmber,
        { groundY: 0.7 }
      );
    }

    // Ergonomic Stepped Solo Patrol Officer Saddle (Z = -0.66 -> -0.14 m, Y = 0.75 -> 0.88 m)
    const saddleSpecs = [
      { z: -0.66, cy: 0.86, rx: 0.15, ry: 0.065, p: 2.8 },
      { z: -0.54, cy: 0.85, rx: 0.18, ry: 0.072, p: 2.8 },
      { z: -0.44, cy: 0.80, rx: 0.19, ry: 0.060, p: 2.6 },
      { z: -0.30, cy: 0.78, rx: 0.17, ry: 0.058, p: 2.6 },
      { z: -0.16, cy: 0.81, rx: 0.13, ry: 0.052, p: 2.4 },
    ];
    const saddleStations = saddleSpecs.map((s) => superEllipseRing(0, s.cy, s.z, s.rx, s.ry, s.p, 20));
    addLoftSurface(mbSaddle, saddleStations, colCharcoal, {
      closedLoop: true,
      capStart: true,
      capEnd: true,
      groundY: 0.0,
      aoStrength: 0.26,
    });
    // Stitched transverse comfort ribs across solo saddle + lumbar bolster pad
    for (let r = 0; r < 5; r++) {
      const rz = -0.42 + r * 0.052;
      mbSaddle.addTube(
        [[-0.14, 0.835, rz], [0, 0.848, rz], [0.14, 0.835, rz]],
        0.0075,
        6,
        shadeColor(colCharcoal, 1.15),
        { groundY: 0.6 }
      );
    }
    // Ivory & amber rear solo tail cowl behind lumbar rest (replaces passenger pillion on police unit)
    mbIvory.addBox(0, 0.88, -0.60, 0.29, 0.10, 0.22, colIvory, { groundY: 0.6, aoStrength: 0.20 });
    mbLivery.addBox(0, 0.935, -0.60, 0.18, 0.016, 0.18, colVialOrange, { groundY: 0.7 });

    // Sculpted mid-frame side covers beneath saddle
    for (const sx of [-1, 1]) {
      mbIvory.addBox(sx * 0.155, 0.70, -0.34, 0.045, 0.15, 0.38, colIvory, { groundY: 0.0 });
      mbLivery.addBox(sx * 0.180, 0.71, -0.34, 0.012, 0.045, 0.32, colAmber, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Fuel_Tank_And_Patrol_Saddle", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Dual_Hard_Side_Panniers
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Dual_Hard_Side_Panniers");
    const mbIvory = grp.addPrimitive(matIvoryPaint, "hard_pannier_shells_ivory");
    const mbLivery = grp.addPrimitive(matAmberLivery, "pannier_safety_chevrons");
    const mbDark = grp.addPrimitive(matRubberMatte, "pannier_weatherseals_and_mounts");
    const mbChrome = grp.addPrimitive(matChrome, "pannier_locks_and_guard_bars");

    for (const sx of [-1, 1]) {
      const cx = sx * 0.345;
      // Sculpted aerodynamic lockable hard touring pannier (Z = -0.94 -> -0.36 m, Y = 0.48 -> 0.84 m)
      const panSpecs = [
        { z: -0.95, cy: 0.67, rx: 0.095, ry: 0.145, p: 2.8 },
        { z: -0.84, cy: 0.67, rx: 0.132, ry: 0.175, p: 3.2 },
        { z: -0.64, cy: 0.66, rx: 0.138, ry: 0.182, p: 3.2 },
        { z: -0.45, cy: 0.65, rx: 0.125, ry: 0.168, p: 3.0 },
        { z: -0.35, cy: 0.64, rx: 0.088, ry: 0.130, p: 2.6 },
      ];
      const panStations = panSpecs.map((s) => superEllipseRing(cx, s.cy, s.z, s.rx, s.ry, s.p, 24));
      addLoftSurface(mbIvory, panStations, colIvory, {
        closedLoop: true,
        capStart: true,
        capEnd: true,
        groundY: 0.0,
        aoStrength: 0.24,
      });

      // Charcoal rubberized weatherseal band & lower scuff bumper
      mbDark.addBox(cx + sx * 0.01, 0.66, -0.65, 0.268, 0.032, 0.56, colCharcoal, { groundY: 0.0 });
      mbDark.addBox(cx + sx * 0.04, 0.51, -0.65, 0.19, 0.042, 0.50, colCharcoal, { groundY: 0.0 });

      // Chrome key-lock latch cylinder & recessed carry handle on top seam
      mbChrome.addBox(cx + sx * 0.138, 0.72, -0.65, 0.018, 0.055, 0.11, colChrome, { groundY: 0.5 });
      mbDark.addBox(cx, 0.845, -0.65, 0.075, 0.024, 0.18, colCharcoal, { groundY: 0.5 });

      // High-visibility Vialidad Jalisco amber & crimson flank stripe + rear chevron warning blocks
      mbLivery.addBox(cx + sx * 0.140, 0.69, -0.65, 0.010, 0.065, 0.48, colVialOrange, {
        groundY: 0.0,
        aoStrength: 0.16,
      });
      mbLivery.addBox(cx + sx * 0.142, 0.74, -0.65, 0.008, 0.026, 0.44, colAmber, {
        groundY: 0.0,
        aoStrength: 0.14,
      });
      // Rear-facing alternating amber & crimson reflective escort chevrons
      for (let c = 0; c < 4; c++) {
        const cyOff = 0.56 + c * 0.058;
        const cCol = c % 2 === 0 ? colAmber : colCrimson;
        mbLivery.addBox(cx + sx * 0.02, cyOff, -0.952, 0.15, 0.036, 0.014, cCol, {
          groundY: 0.0,
          aoStrength: 0.12,
        });
      }

      // Chrome tubular rear pannier protection crash bar wrapping around each case
      mbChrome.addTube(
        [
          [sx * 0.16, 0.45, -0.34],
          [sx * 0.495, 0.47, -0.40],
          [sx * 0.505, 0.53, -0.66],
          [sx * 0.485, 0.56, -0.96],
          [sx * 0.22, 0.56, -0.98],
        ],
        0.013,
        10,
        colChrome,
        { groundY: 0.0, aoStrength: 0.22 }
      );
    }

    childNodes.push(scene.addNode({ name: "Dual_Hard_Side_Panniers", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Rear_Radio_Box_And_Light_Mast
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Rear_Radio_Box_And_Light_Mast");
    const mbIvory = grp.addPrimitive(matIvoryPaint, "radio_top_box_ivory");
    const mbDark = grp.addPrimitive(matRubberMatte, "luggage_rack_fender_antenna");
    const mbChrome = grp.addPrimitive(matChrome, "telescopic_mast_pole");
    const mbLivery = grp.addPrimitive(matAmberLivery, "radio_box_patrol_livery");
    const mbAmberGlow = grp.addPrimitive(matAmberStrobe, "mast_amber_led_beacon");
    const mbCrimsonGlow = grp.addPrimitive(matCrimsonStrobe, "mast_crimson_led_and_taillight");

    // Cast alloy rear police equipment rack & rear mudguard / license plate holder
    mbDark.addBox(0, 0.86, -0.88, 0.34, 0.036, 0.44, colGunmetal, { groundY: 0.0 });
    mbDark.addBox(0, 0.66, -1.04, 0.21, 0.32, 0.14, colCharcoal, {
      groundY: 0.0,
      aoStrength: 0.30,
    });
    // Official ivory/amber Jalisco Patrol license plate + rear mudflap (minY well above 0.38 m)
    mbIvory.addBox(0, 0.57, -1.14, 0.18, 0.12, 0.014, colIvory, { groundY: 0.0 });
    mbLivery.addBox(0, 0.615, -1.148, 0.17, 0.025, 0.008, colVialOrange, { groundY: 0.0 });

    // Sculpted Police VHF/UHF Radio Top-Box (Z = -1.16 -> -0.70 m, Y = 0.88 -> 1.13 m)
    const boxSpecs = [
      { z: -1.16, cy: 1.00, rx: 0.16, ry: 0.105, p: 3.4 },
      { z: -1.06, cy: 1.01, rx: 0.195, ry: 0.122, p: 3.6 },
      { z: -0.82, cy: 1.01, rx: 0.195, ry: 0.122, p: 3.6 },
      { z: -0.70, cy: 1.00, rx: 0.165, ry: 0.108, p: 3.2 },
    ];
    const boxStations = boxSpecs.map((s) => superEllipseRing(0, s.cy, s.z, s.rx, s.ry, s.p, 20));
    addLoftSurface(mbIvory, boxStations, colIvory, {
      closedLoop: true,
      capStart: true,
      capEnd: true,
      groundY: 0.5,
      aoStrength: 0.18,
    });

    // Heatsink cooling fins & latches on top of police radio transponder box
    mbDark.addBox(0, 1.135, -0.93, 0.24, 0.022, 0.28, colCharcoal, { groundY: 0.8 });
    for (let f = -3; f <= 3; f++) {
      mbDark.addBox(f * 0.03, 1.152, -0.93, 0.010, 0.016, 0.25, colGunmetal, { groundY: 0.8 });
    }
    for (const sx of [-1, 1]) {
      mbLivery.addBox(sx * 0.196, 1.01, -0.93, 0.010, 0.055, 0.34, colVialOrange, { groundY: 0.8 });
    }

    // Integrated rear crimson LED brake/tail light bar + amber turn signals
    mbCrimsonGlow.addBox(0, 0.84, -1.10, 0.19, 0.048, 0.04, colCrimson, {
      groundY: 0.5,
      aoStrength: 0.05,
    });
    for (const sx of [-0.145, 0.145]) {
      mbAmberGlow.addBox(sx, 0.84, -1.08, 0.055, 0.038, 0.04, colAmber, {
        groundY: 0.5,
        aoStrength: 0.05,
      });
    }
    // Rear radio box pursuit strobes (Amber & Crimson)
    mbAmberGlow.addBox(0.09, 1.03, -1.165, 0.09, 0.038, 0.02, colAmber, { groundY: 0.8, aoStrength: 0.04 });
    mbCrimsonGlow.addBox(-0.09, 1.03, -1.165, 0.09, 0.038, 0.02, colCrimson, { groundY: 0.8, aoStrength: 0.04 });

    // Left-rear flexible VHF/UHF whip radio antenna with spring base (tops at Y = 1.52 m)
    const antX = -0.22;
    const antZ = -1.04;
    mbDark.addCylinder(antX, 0.86, antZ, 0.024, 0.018, 0.08, 10, colCharcoal, { groundY: 0.7 });
    mbDark.addTube(
      [
        [antX, 0.94, antZ],
        [antX - 0.01, 1.24, antZ - 0.03],
        [antX - 0.02, 1.51, antZ - 0.07],
      ],
      0.0045,
      6,
      colCharcoal,
      { groundY: 0.8 }
    );

    // Right-rear Tall Telescopic Patrol LED Light Mast Pole (tops cleanly at Y = 1.545 m!)
    const mastX = 0.235;
    const mastZ = -1.02;
    // Heavy-duty clamp bracket bolted to rear subframe & rack
    mbDark.addBox(mastX - 0.04, 0.86, mastZ, 0.09, 0.06, 0.06, colCharcoal, { groundY: 0.6 });
    mbChrome.addCylinder(mastX, 0.78, mastZ, 0.020, 0.020, 0.34, 14, colChrome, { groundY: 0.6 });
    mbDark.addCylinder(mastX, 1.11, mastZ, 0.025, 0.025, 0.04, 14, colCharcoal, { groundY: 0.8 });
    mbChrome.addCylinder(mastX, 1.15, mastZ, 0.015, 0.015, 0.24, 14, colChrome, { groundY: 0.8 });

    // 360-degree Dual-Tier Amber & Crimson LED Patrol Beacon Crown (Y = 1.38 -> 1.545 m, ZERO BLUE!)
    mbDark.addLathe(
      mastX,
      1.38,
      mastZ,
      [
        [0.020, 0.00],
        [0.056, 0.022],
        [0.058, 0.038],
        [0.000, 0.038],
      ],
      20,
      colCharcoal,
      { groundY: 1.0, aoStrength: 0.15 }
    );
    // Lower tier: high-intensity Crimson LED ring; Upper tier: high-intensity Amber LED ring
    mbCrimsonGlow.addCylinder(mastX, 1.418, mastZ, 0.054, 0.054, 0.048, 20, colCrimson, {
      groundY: 1.2,
      aoStrength: 0.04,
    });
    mbDark.addCylinder(mastX, 1.466, mastZ, 0.056, 0.056, 0.010, 20, colCharcoal, {
      groundY: 1.2,
    });
    mbAmberGlow.addCylinder(mastX, 1.476, mastZ, 0.054, 0.051, 0.050, 20, colAmber, {
      groundY: 1.2,
      aoStrength: 0.04,
    });
    // Finned aluminum heat-dissipating beacon cap (peak at Y = 1.545 m)
    mbDark.addLathe(
      mastX,
      1.526,
      mastZ,
      [
        [0.054, 0.000],
        [0.048, 0.012],
        [0.022, 0.019],
        [0.000, 0.019],
      ],
      20,
      colCharcoal,
      { groundY: 1.2, aoStrength: 0.12 }
    );

    childNodes.push(scene.addNode({ name: "Rear_Radio_Box_And_Light_Mast", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Handlebars_Mirrors_And_Exhaust
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Handlebars_Mirrors_And_Exhaust");
    const mbAlloy = grp.addPrimitive(matEngineAlloy, "handlebars_and_controls");
    const mbDark = grp.addPrimitive(matRubberMatte, "grips_and_switchgear");
    const mbIvory = grp.addPrimitive(matIvoryPaint, "aerodynamic_mirror_pods");
    const mbChrome = grp.addPrimitive(matChrome, "boxer_headers_and_mufflers");
    const mbAmberGlow = grp.addPrimitive(matAmberStrobe, "mirror_turn_repeaters");

    // Cast aluminum touring handlebar risers & swept ergonomic bars
    mbAlloy.addBox(0, 0.99, 0.43, 0.11, 0.045, 0.07, colAlloy, { groundY: 0.8 });
    for (const sx of [-1, 1]) {
      mbAlloy.addTube(
        [
          [sx * 0.04, 1.01, 0.43],
          [sx * 0.16, 1.07, 0.40],
          [sx * 0.28, 1.09, 0.34],
          [sx * 0.41, 1.08, 0.27],
        ],
        0.014,
        10,
        colAlloy,
        { groundY: 0.8, aoStrength: 0.20 }
      );
      // Ribbed charcoal rubber handgrip + bar-end vibration weight
      mbDark.addTube(
        [[sx * 0.31, 1.088, 0.325], [sx * 0.435, 1.078, 0.258]],
        0.019,
        10,
        colCharcoal,
        { groundY: 0.8 }
      );
      mbChrome.addSphere(sx * 0.448, 1.076, 0.250, 0.018, 0.020, 0.020, 6, 10, colGunmetal, {
        groundY: 0.8,
      });

      // Police backlit siren/strobe switchgear pod, hydraulic reservoir & brake/clutch lever
      mbDark.addBox(sx * 0.295, 1.09, 0.335, 0.048, 0.056, 0.052, colCharcoal, { groundY: 0.8 });
      mbDark.addBox(sx * 0.26, 1.125, 0.36, 0.038, 0.036, 0.042, colGunmetal, { groundY: 0.8 });
      mbChrome.addTube(
        [
          [sx * 0.28, 1.085, 0.365],
          [sx * 0.35, 1.080, 0.365],
          [sx * 0.42, 1.072, 0.315],
        ],
        0.0055,
        6,
        colChrome,
        { groundY: 0.8 }
      );

      // Fairing-integrated aerodynamic touring wing mirrors (widthX bounded cleanly inside +-0.515 m)
      const mx = sx * 0.455;
      const my = 1.03;
      const mz = 0.58;
      mbDark.addTube(
        [[sx * 0.37, 0.99, 0.62], [mx, my, mz]],
        0.018,
        8,
        colCharcoal,
        { groundY: 0.8 }
      );
      mbIvory.addSphere(mx, my, mz, 0.062, 0.046, 0.054, 10, 14, colIvory, {
        groundY: 0.8,
        aoStrength: 0.18,
      });
      // Warm reflective mirror glass face (-Z) + forward amber LED turn-signal repeater (+Z)
      mbChrome.addBox(mx, my, mz - 0.042, 0.095, 0.062, 0.012, colChrome, {
        yaw: -sx * 0.22,
        groundY: 0.8,
      });
      mbAmberGlow.addBox(mx + sx * 0.01, my, mz + 0.046, 0.075, 0.020, 0.014, colAmber, {
        yaw: -sx * 0.24,
        groundY: 0.8,
        aoStrength: 0.05,
      });
    }

    // Swept Boxer Stainless/Chrome Exhaust Header Pipes & Dual Balanced Touring Mufflers
    for (const sx of [-1, 1]) {
      const zCyl = 0.14 + sx * 0.028;
      const headerPts = [
        [sx * 0.30, 0.35, zCyl + 0.03],
        [sx * 0.27, 0.25, zCyl + 0.14],
        [sx * 0.20, 0.21, 0.20],
        [sx * 0.14, 0.20, -0.04],
        [sx * 0.15, 0.22, -0.32],
        [sx * 0.21, 0.30, -0.48],
      ];
      mbChrome.addTube(headerPts, 0.022, 12, colChrome, { groundY: 0.0, aoStrength: 0.24 });

      // Sculpted tri-oval chrome touring muffler canister rising alongside lower pannier
      const mufSpecs = [
        { z: -0.48, y: 0.30, rx: 0.032, ry: 0.036 },
        { z: -0.56, y: 0.33, rx: 0.052, ry: 0.064 },
        { z: -0.82, y: 0.40, rx: 0.054, ry: 0.068 },
        { z: -0.96, y: 0.44, rx: 0.048, ry: 0.060 },
        { z: -1.02, y: 0.455, rx: 0.034, ry: 0.042 },
      ];
      const mufStations = mufSpecs.map((s) =>
        superEllipseRing(sx * 0.235, s.y, s.z, s.rx, s.ry, 2.6, 18)
      );
      addLoftSurface(mbChrome, mufStations, colChrome, {
        closedLoop: true,
        capStart: true,
        capEnd: true,
        groundY: 0.0,
        aoStrength: 0.22,
      });
      // Brushed heat-shield plate & charcoal exhaust outlet tip
      mbAlloy.addBox(sx * 0.288, 0.37, -0.70, 0.012, 0.072, 0.30, colAlloy, {
        groundY: 0.0,
      });
      mbDark.addSphere(sx * 0.235, 0.456, -1.024, 0.024, 0.030, 0.012, 8, 12, colCharcoal, {
        groundY: 0.0,
      });
    }
    // Under-engine catalytic crossover collector box
    mbAlloy.addBox(0, 0.205, -0.24, 0.24, 0.065, 0.18, colAlloy, { groundY: 0.0, aoStrength: 0.36 });

    childNodes.push(scene.addNode({ name: "Handlebars_Mirrors_And_Exhaust", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "MotoVialidad_Root",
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

buildMotoVialidad();
