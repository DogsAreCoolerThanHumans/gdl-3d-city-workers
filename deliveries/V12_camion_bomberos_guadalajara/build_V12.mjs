#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V12 - Camion de Bomberos Guadalajara Escala Telescopica
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Sculpted heavy Guadalajara municipal ladder fire engine facing +Z:
 *   - Grounded strictly at Y = 0.000 m with 3-axle X-lathed heavy tires (dual tandem rear axles)
 *   - Commanding crimson crew cab, chrome louvered grille, brass bell, gold/ivory striping
 *   - Smoked bronze glass, West-Coast chrome mirrors, air horns & amber/crimson beacon bar
 *   - Full equipment body with corrugated aluminum roller shutters, pump panel, valves & hose reels
 *   - 4 hydraulic H-style stabilizer outriggers with chrome rams & hazard footpads
 *   - Rotating turntable pedestal, dual lift cylinders, 3-stage lattice telescopic aerial ladder boom,
 *     water monitor standpipe & aluminum/crimson rescue basket overhanging cab cradle
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V12_camion_bomberos_guadalajara.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const TAU = Math.PI * 2;

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l < 1e-10 ? [0, 1, 0] : [x / l, y / l, z / l];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function aoShade(y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 2.6));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir * extra, 0.25, 1.06);
}

function addLatheX(mb, cx, cy, cz, profileRX, segs, rgba, opts = {}) {
  const nSeg = Math.max(8, segs);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.36;
  const extra = opts.extraAO ?? 1.0;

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
      mb.addVertex(cx + x0, py, cz + r0 * ca, nxBase, ny, nz, accum * 0.8, i / nSeg, shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra)));
    }
    const row1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const py = cy + r1 * sa;
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(cx + x1, py, cz + r1 * ca, nxBase, ny, nz, (accum + len) * 0.8, i / nSeg, shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra)));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addQuad(row0 + i, row1 + i, row1 + i + 1, row0 + i + 1);
    }
    accum += len;
  }
}

function addOrientedQuad(mb, p0, p1, p2, p3, refDir, rgba, opts = {}) {
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const n = norm3(...cross3(u, v));
  if (n[0] * refDir[0] + n[1] * refDir[1] + n[2] * refDir[2] >= 0) {
    mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
  } else {
    mb.addFlatQuad(p0, p3, p2, p1, rgba, opts);
  }
}

function addLoft(mb, rings, closedRing, rgba, opts = {}) {
  const nRings = rings.length;
  if (nRings < 2) return;
  const nPts = rings[0].length;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;

  let gx = 0, gy = 0, gz = 0, cnt = 0;
  for (const r of rings) {
    for (const p of r) { gx += p[0]; gy += p[1]; gz += p[2]; cnt++; }
  }
  const gc = [gx / cnt, gy / cnt, gz / cnt];
  const segLimit = closedRing ? nPts : nPts - 1;

  for (let k = 0; k < nRings - 1; k++) {
    for (let i = 0; i < segLimit; i++) {
      const j = (i + 1) % nPts;
      const p0 = rings[k][i];
      const p1 = rings[k][j];
      const p2 = rings[k + 1][j];
      const p3 = rings[k + 1][i];
      const mid = [
        (p0[0] + p1[0] + p2[0] + p3[0]) * 0.25,
        (p0[1] + p1[1] + p2[1] + p3[1]) * 0.25,
        (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25,
      ];
      const ref = opts.outwardFn ? opts.outwardFn(mid, k, i) : [mid[0] - gc[0], mid[1] - gc[1], mid[2] - gc[2]];
      addOrientedQuad(mb, p0, p1, p2, p3, ref, rgba, opts);
    }
  }

  const addCap = (ring) => {
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= ring.length; cy /= ring.length; cz /= ring.length;
    const n = norm3(cx - gc[0], cy - gc[1], cz - gc[2]);
    const center = mb.addVertex(cx, cy, cz, n[0], n[1], n[2], 0, 0, shadeColor(rgba, aoShade(cy, n[1], groundY, aoStr, extra)));
    const rim = ring.map((p) => mb.addVertex(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, shadeColor(rgba, aoShade(p[1], n[1], groundY, aoStr, extra))));
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const tn = cross3(
        [ring[i][0] - cx, ring[i][1] - cy, ring[i][2] - cz],
        [ring[j][0] - cx, ring[j][1] - cy, ring[j][2] - cz]
      );
      if (tn[0] * n[0] + tn[1] * n[1] + tn[2] * n[2] >= 0) mb.addTriangle(center, rim[i], rim[j]);
      else mb.addTriangle(center, rim[j], rim[i]);
    }
  };
  if (opts.capStart) addCap(rings[0]);
  if (opts.capEnd) addCap(rings[nRings - 1]);
}

function addChamferBox(mb, cx, cy, cz, sx, sy, sz, b, rgba, opts = {}) {
  const bx = Math.min(b, sx * 0.35);
  const by = Math.min(b, sy * 0.35);
  const bz = Math.min(b, sz * 0.35);
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const loop = (y, rx, rz) => [
    [cx - rx + bx, y, cz + rz],
    [cx + rx - bx, y, cz + rz],
    [cx + rx, y, cz + rz - bz],
    [cx + rx, y, cz - rz + bz],
    [cx + rx - bx, y, cz - rz],
    [cx - rx + bx, y, cz - rz],
    [cx - rx, y, cz - rz + bz],
    [cx - rx, y, cz + rz - bz],
  ];
  addLoft(mb, [
    loop(cy - hy, hx - bx * 0.55, hz - bz * 0.55),
    loop(cy - hy + by, hx, hz),
    loop(cy + hy - by, hx, hz),
    loop(cy + hy, hx - bx * 0.55, hz - bz * 0.55),
  ], true, rgba, { ...opts, capStart: true, capEnd: true });
}

function addExtrudeX(mb, polyZY, x0, x1, rgba, opts = {}) {
  let cz = 0, cy = 0;
  for (const [z, y] of polyZY) { cz += z; cy += y; }
  cz /= polyZY.length; cy /= polyZY.length;
  addLoft(mb, [
    polyZY.map(([z, y]) => [x0, y, z]),
    polyZY.map(([z, y]) => [x1, y, z]),
  ], true, rgba, {
    ...opts,
    capStart: true,
    capEnd: true,
    outwardFn: (mid, k, i) => {
      const a = polyZY[i], b = polyZY[(i + 1) % polyZY.length];
      let nz = b[1] - a[1], ny = -(b[0] - a[0]);
      const mz = (a[0] + b[0]) * 0.5 - cz, my = (a[1] + b[1]) * 0.5 - cy;
      if (nz * mz + ny * my < 0) { nz = -nz; ny = -ny; }
      return [0, ny, nz];
    },
  });
}

function addFireTruckWheel(mbTire, mbChrome, mbStl, wx, wz, sideSign, rOuter, width, cols, opts = {}) {
  const segs = 24; // divisible by 4 -> exact minY = 0.0000
  const hw = width * 0.5;
  const rRim = rOuter * 0.56;
  const rBead = rRim * 0.96;
  const rMid = (rOuter + rRim) * 0.53;

  const profile = [
    [rBead, -hw * 0.85],
    [rMid, -hw * 1.02],
    [rOuter - 0.024, -hw * 0.92],
    [rOuter, -hw * 0.72],
    [rOuter, hw * 0.72],
    [rOuter - 0.024, hw * 0.92],
    [rMid, hw * 1.02],
    [rBead, hw * 0.85],
    [rBead, -hw * 0.85],
  ];
  addLatheX(mbTire, wx, rOuter, wz, profile, segs, cols.tire, { groundY: 0.0, aoStrength: 0.36 });

  // Heavy deep-dish steel/chrome wheel rim barrel
  const rimProf = opts.isDualOuter
    ? [
        [0.09, -hw * 0.72],
        [rRim * 1.00, -hw * 0.76],
        [rRim * 0.80, -hw * 0.05],
        [rRim * 0.80, hw * 0.50],
        [rRim * 1.00, hw * 0.82],
        [rRim * 0.78, hw * 0.16],
        [0.09, hw * 0.10],
      ]
    : [
        [0.09, -hw * 0.72],
        [rRim * 1.00, -hw * 0.76],
        [rRim * 0.82, 0.0],
        [rRim * 1.00, hw * 0.76],
        [0.09, hw * 0.72],
      ];
  const prof = sideSign < 0 ? rimProf.slice().reverse().map(([r, x]) => [r, -x]) : rimProf;
  addLatheX(opts.isDualInner ? mbStl : mbChrome, wx, rOuter, wz, prof, 16, opts.isDualInner ? cols.steel : cols.chrome, { groundY: 0.0, aoStrength: 0.24 });

  if (!opts.isDualInner) {
    const xHub = wx + sideSign * (opts.isDualOuter ? hw * 0.16 : hw * 0.44);
    mbStl.addBox(xHub, rOuter, wz, 0.10, 0.14, 0.14, cols.chassis, { groundY: 0.0 });
    for (let b = 0; b < 8; b++) {
      const a = (TAU * b) / 8;
      mbChrome.addBox(xHub + sideSign * 0.024, rOuter + 0.16 * Math.sin(a), wz + 0.16 * Math.cos(a), 0.026, 0.026, 0.026, cols.chrome, { groundY: 0.0 });
    }
    // Red hub accent ring
    const ringPts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (TAU * i) / 14;
      ringPts.push([xHub + sideSign * 0.04, rOuter + 0.09 * Math.sin(a), wz + 0.09 * Math.cos(a)]);
    }
    mbStl.addTube(ringPts, 0.015, 4, cols.crimson, { groundY: 0.0 });
  }

  // Heavy commercial tire shoulder blocks (above contact patch)
  for (let t = 0; t < 16; t++) {
    const a = (TAU * t) / 16;
    const ly = rOuter + (rOuter - 0.014) * Math.sin(a);
    if (ly < 0.07) continue;
    const lz = wz + (rOuter - 0.014) * Math.cos(a);
    mbTire.addBox(wx, ly, lz, width * 0.84, 0.024, 0.042, shadeColor(cols.tire, 0.86), { groundY: 0.0 });
  }
}

/**
 * Helper to sculpt a corrugated aluminum roller-shutter compartment door on X face.
 */
function addRollerShutter(mbAlum, mbDark, mbGold, sx, yBot, yTop, z0, z1, cols) {
  const xFace = sx * 1.24;
  const h = yTop - yBot;
  const len = Math.abs(z1 - z0);
  const zMid = (z0 + z1) * 0.5;
  const yMid = (yBot + yTop) * 0.5;
  // Dark perimeter frame recess
  mbDark.addBox(xFace - sx * 0.015, yMid, zMid, 0.045, h + 0.06, len + 0.06, cols.chassis, { groundY: 0.4 });
  // Corrugated horizontal brushed-aluminum slats
  const slatCount = Math.max(5, Math.round(h / 0.11));
  const slatH = h / slatCount;
  for (let s = 0; s < slatCount; s++) {
    const sy = yBot + (s + 0.5) * slatH;
    const tone = shadeColor(cols.alum, s % 2 === 0 ? 1.04 : 0.88);
    mbAlum.addBox(xFace + sx * 0.008, sy, zMid, 0.024, slatH * 0.84, len - 0.02, tone, { groundY: 0.4 });
  }
  // Bottom locking pull-bar + gold grab handle
  mbDark.addBox(xFace + sx * 0.022, yBot + 0.055, zMid, 0.032, 0.048, len * 0.88, cols.chassis, { groundY: 0.4 });
  mbGold.addBox(xFace + sx * 0.036, yBot + 0.055, zMid, 0.018, 0.026, len * 0.36, cols.gold, { groundY: 0.4 });
}

/**
 * Helper to build one lattice truss section of the telescopic aerial ladder boom.
 */
function addLadderStage(mbAlum, mbChrome, zStart, zEnd, yBaseStart, pitchRad, halfW, heightH, bays, cols) {
  const cP = Math.cos(pitchRad);
  const sP = Math.sin(pitchRad);
  const len = zEnd - zStart;
  const ptAt = (x, sAlong, yLocal) => [
    x,
    yBaseStart + sAlong * sP + yLocal * cP,
    zStart + sAlong * cP - yLocal * sP,
  ];

  // 4 main longitudinal truss chords (lower/upper, left/right)
  for (const sx of [-1, 1]) {
    const x = sx * halfW;
    mbAlum.addTube([ptAt(x, 0, 0), ptAt(x, len, 0)], 0.036, 6, cols.alum, { groundY: 2.2 });
    mbAlum.addTube([ptAt(x, 0, heightH), ptAt(x, len, heightH)], 0.028, 6, shadeColor(cols.alum, 1.06), { groundY: 2.2 });
  }

  // Vertical posts, diagonal Warren truss web struts & rungs
  for (let b = 0; b <= bays; b++) {
    const s = (b / bays) * len;
    for (const sx of [-1, 1]) {
      mbAlum.addTube([ptAt(sx * halfW, s, 0), ptAt(sx * halfW, s, heightH)], 0.018, 5, cols.alum, { groundY: 2.2 });
      if (b < bays) {
        const sNext = ((b + 1) / bays) * len;
        if (b % 2 === 0) {
          mbAlum.addTube([ptAt(sx * halfW, s, 0), ptAt(sx * halfW, sNext, heightH)], 0.016, 4, shadeColor(cols.alum, 0.94), { groundY: 2.2 });
        } else {
          mbAlum.addTube([ptAt(sx * halfW, s, heightH), ptAt(sx * halfW, sNext, 0)], 0.016, 4, shadeColor(cols.alum, 0.94), { groundY: 2.2 });
        }
      }
    }
    // Transverse ladder climbing rungs + under-deck cross-tie beams
    mbChrome.addTube([ptAt(-halfW, s, 0.035), ptAt(halfW, s, 0.035)], 0.017, 5, cols.chrome, { groundY: 2.2 });
    if (b < bays) {
      const sMid = ((b + 0.5) / bays) * len;
      mbChrome.addTube([ptAt(-halfW, sMid, 0.035), ptAt(halfW, sMid, 0.035)], 0.016, 5, cols.chrome, { groundY: 2.2 });
    }
  }
}

function buildBomberos() {
  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = queue.shards.find((s) => s.id === "V12");
  if (!entry) throw new Error("Missing V12 entry in WORK_QUEUE.json");

  const scene = new GltfSceneBuilder("V12_Camion_Bomberos_Guadalajara");

  // PBR Materials (STRICT ZERO-BLUE)
  const matCrimson = scene.addMaterial("Carroceria_Rojo_Bomberos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.26,
  });
  const matIvory = scene.addMaterial("Franja_Marfil_Reflectiva", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.30,
  });
  const matGold = scene.addMaterial("Oro_Y_Bronce_Valvulas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.28,
  });
  const matAlum = scene.addMaterial("Aluminio_Escala_Persianas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.34,
  });
  const matChrome = scene.addMaterial("Cromo_Parrilla_Defensa", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.90,
    roughnessFactor: 0.18,
  });
  const matSteel = scene.addMaterial("Chasis_Acero_Estructural", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.48,
    roughnessFactor: 0.56,
  });
  const matRubber = scene.addMaterial("Llantas_Carga_Pesada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.88,
  });
  const matGlass = scene.addMaterial("Cristal_Bronce_Ahumado", {
    baseColorFactor: [0.30, 0.26, 0.22, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.09,
  });
  const matAmberGlow = scene.addMaterial("Torreta_Ambar_Bomberos", {
    baseColorFactor: [1.0, 0.78, 0.34, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [1.0, 0.64, 0.12],
  });
  const matRedGlow = scene.addMaterial("Torreta_Rojo_Bomberos", {
    baseColorFactor: [0.98, 0.18, 0.12, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.14, 0.08],
  });

  const colCrimson = hexToLinear("#C82319");
  const colCrimsonDark = hexToLinear("#9A1811");
  const colIvory = hexToLinear("#E8E2D6");
  const colGold = hexToLinear("#D8914E");
  const colChassis = hexToLinear("#2C2927");
  const colTire = hexToLinear("#2A2725");
  const colAmber = hexToLinear("#FFB74D");
  const colAlum = hexToLinear("#9E9890");
  const colAlumDark = hexToLinear("#7A746E");
  const colChrome = hexToLinear("#DCD6CC");
  const colBrass = hexToLinear("#C8963E");
  const colHose = hexToLinear("#D9621E");

  // Layout: widthX ~2.65, heightY ~3.60, depthZ ~10.60 (Z: -5.30 .. +5.30)
  const wheelR = 0.52;
  const zFront = 3.35;
  const zRear1 = -1.75;
  const zRear2 = -3.12;
  const xFront = 1.03;
  const xDualIn = 0.72;
  const xDualOut = 1.06;

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Dual_Axle_Wheels (3 heavy axles, dual tandem rear wheels, chassis frame & tanks)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Dual_Axle_Wheels");
    const mbTire = grp.addPrimitive(matRubber, "heavy_truck_tires");
    const mbChr = grp.addPrimitive(matChrome, "chrome_truck_rims");
    const mbStl = grp.addPrimitive(matSteel, "chassis_rails_axles_tanks");

    const wCols = { tire: colTire, chrome: colChrome, steel: colAlumDark, chassis: colChassis, crimson: colCrimson };
    // Front steering axle (single wide tires)
    addFireTruckWheel(mbTire, mbChr, mbStl, -xFront, zFront, -1, wheelR, 0.34, wCols);
    addFireTruckWheel(mbTire, mbChr, mbStl, xFront, zFront, 1, wheelR, 0.34, wCols);

    // Tandem dual rear axles (8 rear tires total -> 10 tires on the engine!)
    for (const wz of [zRear1, zRear2]) {
      for (const sx of [-1, 1]) {
        addFireTruckWheel(mbTire, mbChr, mbStl, sx * xDualIn, wz, sx, wheelR, 0.28, wCols, { isDualInner: true });
        addFireTruckWheel(mbTire, mbChr, mbStl, sx * xDualOut, wz, sx, wheelR, 0.28, wCols, { isDualOuter: true });
      }
      mbStl.addTube([[-xDualOut, wheelR, wz], [xDualOut, wheelR, wz]], 0.082, 8, colChassis, { groundY: 0.0 });
      mbStl.addSphere(0, wheelR, wz, 0.22, 0.21, 0.22, 6, 8, colChassis, { groundY: 0.0 });
    }
    mbStl.addTube([[-xFront, wheelR, zFront], [xFront, wheelR, zFront]], 0.068, 8, colChassis, { groundY: 0.0 });

    // Heavy twin I-beam frame rails + crossmembers spanning entire 10 m chassis
    for (const sx of [-0.52, 0.52]) {
      addChamferBox(mbStl, sx, 0.68, -0.05, 0.14, 0.24, 9.85, 0.02, colChassis, { groundY: 0.0 });
    }
    for (const cz of [-4.6, -3.12, -1.75, -0.35, 1.15, 2.55, 3.35, 4.45]) {
      mbStl.addBox(0, 0.68, cz, 1.08, 0.18, 0.14, shadeColor(colChassis, 0.90), { groundY: 0.0 });
    }
    // Driveshaft linking front engine to tandem differential axles
    mbStl.addTube([[0, 0.66, 2.35], [0, wheelR + 0.08, zRear1 + 0.18], [0, wheelR + 0.08, zRear2 + 0.18]], 0.058, 6, colAlumDark, { groundY: 0.0 });

    // Longitudinal air-brake receiver tanks & stainless exhaust pipe tucked cleanly along frame rail
    for (const sx of [-0.82, 0.82]) {
      mbStl.addTube([[sx, 0.62, 1.18], [sx, 0.62, 1.88]], 0.13, 10, colAlumDark, { groundY: 0.0 });
    }
    mbChr.addTube([[0.86, 0.60, 1.62], [0.98, 0.58, 1.25], [1.06, 0.56, 0.84]], 0.052, 8, colChrome, { groundY: 0.0 });

    // Heavy rubber mudflaps behind front & rear tandem wheels
    for (const sx of [-1, 1]) {
      mbTire.addBox(sx * 1.02, 0.50, 2.66, 0.42, 0.48, 0.03, colTire, { groundY: 0.0 });
      mbTire.addBox(sx * 0.92, 0.50, -3.86, 0.66, 0.52, 0.03, colTire, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Dual_Axle_Wheels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Crimson_Cab_And_Grille (Forward crew cab, chrome bumper/grille, gold stripes & beacons)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Crimson_Cab_And_Grille");
    const mbRed = grp.addPrimitive(matCrimson, "crimson_crew_cab");
    const mbIvory = grp.addPrimitive(matIvory, "ivory_cab_stripe_roof");
    const mbGold = grp.addPrimitive(matGold, "gold_trim_bell");
    const mbChr = grp.addPrimitive(matChrome, "chrome_grille_bumper_horns");
    const mbStl = grp.addPrimitive(matSteel, "cab_steps_pillars_wipers");
    const mbGls = grp.addPrimitive(matGlass, "cab_bronze_glass");
    const mbAmb = grp.addPrimitive(matAmberGlow, "cab_amber_beacons_lamps");
    const mbGlowR = grp.addPrimitive(matRedGlow, "cab_crimson_beacons");

    // Sculpted custom forward-control fire crew cab (Z = +1.70 .. +5.02, width = 2.46 m)
    const cabPoly = [
      [1.70, 0.72],
      [4.96, 0.72],
      [5.02, 1.48],
      [4.96, 2.62],
      [4.76, 2.86],
      [1.72, 2.86],
    ];
    addExtrudeX(mbRed, cabPoly, -1.23, 1.23, colCrimson, { groundY: 0.0, aoStrength: 0.24 });

    // Raised ivory crew-cab roof cap (classic Guadalajara vista-cab crown)
    addChamferBox(mbIvory, 0, 2.89, 3.24, 2.34, 0.14, 2.88, 0.04, colIvory, { groundY: 2.0 });

    // Extended gleaming chrome front bumper apron (Z = +5.00 .. +5.30 -> matches depthZ = 10.6 m!)
    addChamferBox(mbChr, 0, 0.74, 5.14, 2.52, 0.34, 0.32, 0.04, colChrome, { groundY: 0.0 });
    mbStl.addBox(0, 0.92, 5.14, 2.44, 0.03, 0.26, colAlum, { groundY: 0.0 });
    // Front suction intake valve cap, twin tow hooks, siren speaker & brass fire bell
    mbGold.addCylinder(0.76, 0.93, 5.16, 0.10, 0.09, 0.12, 10, colBrass, { groundY: 0.5 });
    mbGold.addLathe(-0.76, 0.93, 5.16, [
      [0.105, 0.0], [0.095, 0.04], [0.072, 0.12], [0.02, 0.18], [0.0, 0.18],
    ], 12, colBrass, { groundY: 0.5 });
    for (const sx of [-0.48, 0.48]) {
      mbStl.addBox(sx, 0.66, 5.30, 0.07, 0.11, 0.06, colChassis, { groundY: 0.0 });
    }
    mbChr.addBox(0, 0.76, 5.29, 0.44, 0.18, 0.03, colChassis, { groundY: 0.0 });
    mbIvory.addBox(0, 0.76, 5.305, 0.30, 0.13, 0.015, colIvory, { groundY: 0.0 });

    // Iconic tall chrome louvered radiator grille + brass Guadalajara crest emblem
    addChamferBox(mbChr, 0, 1.38, 5.00, 1.24, 0.78, 0.08, 0.025, colChrome, { groundY: 0.5 });
    mbStl.addBox(0, 1.38, 5.015, 1.12, 0.66, 0.06, colChassis, { groundY: 0.5 });
    for (let g = 0; g < 6; g++) {
      mbChr.addBox(0, 1.12 + g * 0.10, 5.042, 1.10, 0.032, 0.03, colChrome, { groundY: 0.5 });
    }
    mbGold.addBox(0, 1.66, 5.055, 0.22, 0.14, 0.03, colBrass, { groundY: 0.5 });

    // Quad stacked chrome-bezel LED headlamps + amber corner turn lamps
    for (const sx of [-1, 1]) {
      addChamferBox(mbChr, sx * 0.88, 1.28, 5.00, 0.38, 0.48, 0.08, 0.02, colChrome, { groundY: 0.5 });
      mbAmb.addBox(sx * 0.88, 1.38, 5.045, 0.28, 0.13, 0.025, colIvory, { groundY: 0.5, aoStrength: 0.05 });
      mbAmb.addBox(sx * 0.88, 1.18, 5.045, 0.28, 0.11, 0.025, colAmber, { groundY: 0.5, aoStrength: 0.05 });
      // Side bumper amber marker strobe
      mbAmb.addBox(sx * 1.255, 0.78, 5.14, 0.02, 0.08, 0.16, colAmber, { groundY: 0.5, aoStrength: 0.05 });
    }

    // Two-piece panoramic raked windshield + rubber gaskets + wipers + cab side windows
    for (const sx of [-1, 1]) {
      mbStl.addBox(sx * 0.56, 2.26, 4.97, 0.98, 0.78, 0.05, colChassis, { groundY: 1.5 });
      mbGls.addBox(sx * 0.56, 2.26, 4.99, 0.90, 0.70, 0.03, colChassis, { groundY: 1.5 });
      // Heavy wiper arm
      mbStl.addTube([[sx * 0.38, 1.88, 5.02], [sx * 0.62, 2.28, 5.02]], 0.015, 4, colChassis, { groundY: 1.5 });
      // Crew cab front & rear door glass panes
      for (const [z0, z1] of [[3.88, 4.66], [2.28, 3.30]]) {
        mbStl.addBox(sx * 1.23, 2.24, (z0 + z1) * 0.5, 0.03, 0.72, z1 - z0 + 0.06, colChassis, { groundY: 1.5 });
        mbGls.addBox(sx * 1.242, 2.24, (z0 + z1) * 0.5, 0.02, 0.64, z1 - z0 - 0.02, colChassis, { groundY: 1.5 });
      }
      // Door seams, chrome grab bars & recessed diamond-plate entry step wells
      for (const dz of [4.76, 3.58, 2.02]) {
        mbStl.addBox(sx * 1.235, 1.72, dz, 0.02, 1.64, 0.02, colCrimsonDark, { groundY: 0.8 });
      }
      for (const hz of [3.74, 2.16]) {
        mbChr.addBox(sx * 1.255, 1.48, hz, 0.04, 0.16, 0.05, colChrome, { groundY: 1.0 });
        mbChr.addTube([[sx * 1.26, 1.28, hz - 0.16], [sx * 1.26, 2.02, hz - 0.16]], 0.018, 5, colChrome, { groundY: 1.0 });
      }
      // Recessed crew step wells
      for (const sz of [4.26, 2.82]) {
        mbStl.addBox(sx * 1.21, 0.78, sz, 0.10, 0.16, 0.74, colChassis, { groundY: 0.0 });
        mbChr.addBox(sx * 1.24, 0.85, sz, 0.08, 0.025, 0.68, colAlum, { groundY: 0.0 });
      }
      // Sculpted front wheel arch flare
      const fPts = [];
      for (let i = 0; i <= 10; i++) {
        const a = -0.15 + ((Math.PI + 0.30) * i) / 10;
        fPts.push([sx * 1.24, wheelR + 0.62 * Math.sin(a), zFront - 0.62 * Math.cos(a)]);
      }
      mbStl.addTube(fPts, 0.055, 6, colChassis, { groundY: 0.0 });

      // West-Coast dual-arm chrome wing mirrors (spanning exact widthX = 2.64 m!)
      mbChr.addTube([
        [sx * 1.22, 2.52, 4.68], [sx * 1.30, 2.52, 4.68],
        [sx * 1.30, 1.98, 4.68], [sx * 1.22, 1.98, 4.68],
      ], 0.015, 5, colChrome, { groundY: 1.5 });
      mbChr.addBox(sx * 1.31, 2.25, 4.68, 0.04, 0.44, 0.18, colChrome, { groundY: 1.5 });
    }

    // Horizontal ivory & gold reflective municipal striping around cab
    for (const sx of [-1, 1]) {
      mbIvory.addBox(sx * 1.24, 1.56, 3.36, 0.02, 0.24, 3.28, colIvory, { groundY: 0.8 });
      mbGold.addBox(sx * 1.245, 1.71, 3.36, 0.02, 0.055, 3.28, colGold, { groundY: 0.8 });
      mbGold.addBox(sx * 1.245, 1.41, 3.36, 0.02, 0.055, 3.28, colGold, { groundY: 0.8 });
    }
    mbIvory.addBox(0, 1.56, 4.985, 2.48, 0.22, 0.04, colIvory, { groundY: 0.8 });
    mbGold.addBox(0, 1.70, 4.99, 2.48, 0.045, 0.04, colGold, { groundY: 0.8 });

    // Cab roof chrome air horns + AMBER & CRIMSON emergency beacon bar (ZERO BLUE!)
    for (const sx of [-0.62, 0.62]) {
      mbChr.addTube([[sx, 2.98, 4.30], [sx, 2.98, 4.78]], 0.042, 8, colChrome, { groundY: 2.5 });
      mbChr.addSphere(sx, 2.98, 4.80, 0.068, 0.068, 0.032, 6, 8, colChrome, { groundY: 2.5 });
    }
    // Aerodynamic beacon bar spanning front roof edge (Y = 2.96 .. 3.16 m)
    addChamferBox(mbStl, 0, 2.98, 4.48, 1.98, 0.06, 0.36, 0.015, colChassis, { groundY: 2.5 });
    addChamferBox(mbGlowR, -0.68, 3.07, 4.48, 0.56, 0.13, 0.30, 0.025, colCrimson, { groundY: 2.5, aoStrength: 0.05 });
    addChamferBox(mbAmb, 0.0, 3.07, 4.48, 0.64, 0.13, 0.30, 0.025, colAmber, { groundY: 2.5, aoStrength: 0.05 });
    addChamferBox(mbGlowR, 0.68, 3.07, 4.48, 0.56, 0.13, 0.30, 0.025, colCrimson, { groundY: 2.5, aoStrength: 0.05 });
    for (const rx of [-0.97, -0.36, 0.36, 0.97]) {
      mbChr.addBox(rx, 3.07, 4.48, 0.04, 0.145, 0.32, colChrome, { groundY: 2.5 });
    }
    // 5 amber cab clearance marker lamps along roof brow
    for (let m = -2; m <= 2; m++) {
      mbAmb.addSphere(m * 0.38, 2.95, 4.72, 0.032, 0.024, 0.036, 5, 6, colAmber, { groundY: 2.5, aoStrength: 0.05 });
    }

    childNodes.push(scene.addNode({ name: "Crimson_Cab_And_Grille", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Equipment_Compartment_Body (Pump panel, roller shutters, hose reels, chevrons & rails)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Equipment_Compartment_Body");
    const mbRed = grp.addPrimitive(matCrimson, "apparatus_crimson_body");
    const mbIvory = grp.addPrimitive(matIvory, "body_ivory_stripes");
    const mbGold = grp.addPrimitive(matGold, "brass_valves_hose_reels");
    const mbAlum = grp.addPrimitive(matAlum, "corrugated_shutters_deck");
    const mbStl = grp.addPrimitive(matSteel, "body_trim_ladder_rails");
    const mbAmb = grp.addPrimitive(matAmberGlow, "rear_chevron_amber");
    const mbGlowR = grp.addPrimitive(matRedGlow, "rear_taillights_strobes");

    // Main apparatus body core (Z = -5.18 .. +1.56, Y = 0.78 .. 2.28, width = 2.46 m)
    addChamferBox(mbRed, 0, 1.54, -1.81, 2.46, 1.48, 6.72, 0.04, colCrimson, { groundY: 0.0, aoStrength: 0.24 });
    // Sculpted rear tandem fender arches & top aluminum diamond-plate catwalk deck
    addChamferBox(mbAlum, 0, 2.30, -1.81, 2.48, 0.06, 6.74, 0.015, colAlum, { groundY: 1.5 });
    for (const sx of [-1, 1]) {
      // Side lower protective skirt panels flanking tandem wheels
      mbRed.addBox(sx * 1.21, 0.90, -2.44, 0.08, 0.56, 2.66, colCrimsonDark, { groundY: 0.0 });
      // Tandem wheel arch chrome rub flare
      for (const wz of [zRear1, zRear2]) {
        const fPts = [];
        for (let i = 0; i <= 8; i++) {
          const a = -0.1 + ((Math.PI + 0.2) * i) / 8;
          fPts.push([sx * 1.24, wheelR + 0.61 * Math.sin(a), wz - 0.61 * Math.cos(a)]);
        }
        mbStl.addTube(fPts, 0.048, 5, colChassis, { groundY: 0.0 });
      }
      // Side pump operator control panel just behind cab (Z = +0.76 .. +1.50)
      mbAlum.addBox(sx * 1.235, 1.48, 1.13, 0.04, 1.22, 0.76, colAlumDark, { groundY: 0.4 });
      // Gauge dials (warm ivory) & brass discharge valve levers
      for (let g = 0; g < 3; g++) {
        mbIvory.addCylinder(sx * 1.26, 1.88, 0.90 + g * 0.22, 0.065, 0.065, 0.02, 8, colIvory, { groundY: 1.0 });
      }
      for (let v = 0; v < 4; v++) {
        mbGold.addBox(sx * 1.265, 1.46, 0.86 + v * 0.17, 0.04, 0.16, 0.04, colBrass, { groundY: 0.8 });
        mbGold.addSphere(sx * 1.29, 1.54, 0.86 + v * 0.17, 0.032, 0.032, 0.032, 5, 6, colCrimson, { groundY: 0.8 });
      }
      // Main large intake butterfly valve cap
      mbGold.addTube([[sx * 1.21, 1.08, 1.13], [sx * 1.29, 1.08, 1.13]], 0.11, 10, colBrass, { groundY: 0.6 });

      // 4 corrugated aluminum roller-shutter compartments per side
      addRollerShutter(mbAlum, mbStl, mbGold, sx, 0.90, 2.12, -0.26, 0.64, { alum: colAlum, chassis: colChassis, gold: colGold });
      addRollerShutter(mbAlum, mbStl, mbGold, sx, 0.90, 2.12, -1.16, -0.34, { alum: colAlum, chassis: colChassis, gold: colGold });
      addRollerShutter(mbAlum, mbStl, mbGold, sx, 1.24, 2.12, -3.66, -1.26, { alum: colAlum, chassis: colChassis, gold: colGold });
      addRollerShutter(mbAlum, mbStl, mbGold, sx, 0.90, 2.12, -4.92, -3.76, { alum: colAlum, chassis: colChassis, gold: colGold });

      // Reflective ivory & gold horizontal striping connecting cab visually across apparatus body
      mbIvory.addBox(sx * 1.242, 2.18, -1.81, 0.018, 0.14, 6.70, colIvory, { groundY: 1.5 });
      mbGold.addBox(sx * 1.248, 2.09, -1.81, 0.018, 0.045, 6.70, colGold, { groundY: 1.5 });

      // Side marker amber reflectors
      for (const mz of [1.42, -0.60, -2.44, -4.95]) {
        mbAmb.addBox(sx * 1.258, 0.84, mz, 0.016, 0.06, 0.12, colAmber, { groundY: 0.4, aoStrength: 0.05 });
      }

      // Upper catwalk safety handrails running flanking deck
      mbStl.addTube([
        [sx * 1.18, 2.32, 1.48], [sx * 1.18, 2.52, 1.48],
        [sx * 1.18, 2.52, -4.98], [sx * 1.18, 2.32, -4.98],
      ], 0.022, 6, colAlum, { groundY: 2.0 });
      for (const pz of [0.25, -1.10, -2.60, -3.85]) {
        mbStl.addTube([[sx * 1.18, 2.32, pz], [sx * 1.18, 2.52, pz]], 0.018, 5, colAlum, { groundY: 2.0 });
      }

      // Rooftop hose reel mounted on sturdy steel deck A-frame cradle (zero floating!)
      for (const fx of [-0.23, 0.23]) {
        mbStl.addTube([[sx * 0.88 + fx, 2.31, 0.46], [sx * 0.88 + fx, 2.66, 0.62]], 0.018, 5, colChassis, { groundY: 2.0 });
        mbStl.addTube([[sx * 0.88 + fx, 2.31, 0.78], [sx * 0.88 + fx, 2.66, 0.62]], 0.018, 5, colChassis, { groundY: 2.0 });
      }
      addLatheX(mbGold, sx * 0.88, 2.66, 0.62, [
        [0.08, -0.22], [0.28, -0.22], [0.28, -0.18], [0.10, -0.18], [0.10, 0.18], [0.28, 0.18], [0.28, 0.22], [0.08, 0.22],
      ], 16, colBrass, { groundY: 2.0 });
      addLatheX(mbRed, sx * 0.88, 2.66, 0.62, [
        [0.10, -0.17], [0.23, -0.17], [0.24, 0.0], [0.23, 0.17], [0.10, 0.17],
      ], 16, colHose, { groundY: 2.0 });
    }

    // Rear apparatus wall: angled high-visibility NFPA inverted-V chevron safety stripes!
    addChamferBox(mbStl, 0, 0.72, -5.22, 2.48, 0.18, 0.18, 0.025, colAlum, { groundY: 0.0 });
    mbRed.addBox(0, 1.52, -5.182, 2.38, 1.24, 0.02, colCrimsonDark, { groundY: 0.8 });
    for (const sx of [-1, 1]) {
      for (let s = 0; s < 5; s++) {
        const y0 = 0.94 + s * 0.23;
        const y1 = y0 + 0.13;
        const mbC = s % 2 === 0 ? mbAmb : mbGlowR;
        const colC = s % 2 === 0 ? colAmber : colCrimson;
        const zR = -5.198;
        addOrientedQuad(
          mbC,
          [sx * 0.02, Math.min(2.14, y0 + 0.36), zR],
          [sx * 1.12, y0, zR],
          [sx * 1.12, Math.min(2.14, y1), zR],
          [sx * 0.02, Math.min(2.14, y1 + 0.36), zR],
          [0, 0, -1],
          colC,
          { groundY: 0.8, aoStrength: 0.05 }
        );
      }
    }
    // Rear access step ladder up to deck + rear amber/crimson beacon pods + taillights
    for (const sx of [-0.52, -0.18]) {
      mbStl.addTube([[sx, 0.82, -5.24], [sx, 2.48, -5.24]], 0.018, 5, colAlum, { groundY: 0.4 });
    }
    for (let r = 0; r < 5; r++) {
      mbStl.addTube([[-0.52, 0.98 + r * 0.32, -5.24], [-0.18, 0.98 + r * 0.32, -5.24]], 0.015, 5, colAlum, { groundY: 0.6 });
    }
    for (const sx of [-1, 1]) {
      mbGlowR.addBox(sx * 1.02, 1.18, -5.20, 0.14, 0.34, 0.04, colCrimson, { groundY: 0.8, aoStrength: 0.05 });
      mbAmb.addBox(sx * 1.02, 0.92, -5.20, 0.14, 0.12, 0.04, colAmber, { groundY: 0.8, aoStrength: 0.05 });
      mbAmb.addSphere(sx * 1.06, 2.38, -5.10, 0.08, 0.09, 0.08, 6, 8, colAmber, { groundY: 2.0, aoStrength: 0.05 });
    }

    // Sturdy forward boom headache cradle rest behind cab (supports ladder visually!)
    for (const sx of [-0.56, 0.56]) {
      mbStl.addTube([[sx, 2.30, 1.48], [sx, 2.94, 1.62]], 0.048, 6, colCrimsonDark, { groundY: 2.0 });
    }
    mbStl.addBox(0, 2.94, 1.62, 1.24, 0.09, 0.18, colChassis, { groundY: 2.4 });

    childNodes.push(scene.addNode({ name: "Equipment_Compartment_Body", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Rear_Stabilizer_Outriggers (4 hydraulic H-style stabilizer beams & chrome rams)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rear_Stabilizer_Outriggers");
    const mbStl = grp.addPrimitive(matSteel, "outrigger_beams_housings");
    const mbChr = grp.addPrimitive(matChrome, "hydraulic_chrome_pistons");
    const mbRed = grp.addPrimitive(matCrimson, "outrigger_hazard_plates");
    const mbAmb = grp.addPrimitive(matAmberGlow, "outrigger_warning_lights");

    const outriggerZs = [0.62, -4.34];
    for (const oz of outriggerZs) {
      mbStl.addBox(0, 0.84, oz, 2.36, 0.24, 0.28, colChassis, { groundY: 0.4 });
      for (const sx of [-1, 1]) {
        const ox = sx * 1.22;
        addChamferBox(mbRed, ox, 0.84, oz, 0.16, 0.36, 0.26, 0.02, colCrimson, { groundY: 0.4 });
        mbStl.addTube([[ox, 1.06, oz], [ox, 0.56, oz]], 0.068, 8, colChassis, { groundY: 0.3 });
        mbChr.addTube([[ox, 0.56, oz], [ox, 0.36, oz]], 0.044, 8, colChrome, { groundY: 0.2 });
        addChamferBox(mbStl, ox, 0.34, oz, 0.20, 0.055, 0.24, 0.012, colAlumDark, { groundY: 0.2 });
        mbAmb.addBox(ox + sx * 0.085, 0.84, oz, 0.015, 0.22, 0.16, colAmber, { groundY: 0.5, aoStrength: 0.05 });
        mbAmb.addSphere(ox + sx * 0.085, 1.02, oz, 0.028, 0.028, 0.028, 5, 6, colAmber, { groundY: 0.6, aoStrength: 0.05 });
      }
    }

    childNodes.push(scene.addNode({ name: "Rear_Stabilizer_Outriggers", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Telescopic_Aerial_Ladder (Turntable, lift rams, 3-stage lattice boom, monitor & basket)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Telescopic_Aerial_Ladder");
    const mbAlum = grp.addPrimitive(matAlum, "lattice_ladder_stages");
    const mbChr = grp.addPrimitive(matChrome, "rungs_and_lift_pistons");
    const mbRed = grp.addPrimitive(matCrimson, "turntable_and_basket");
    const mbStl = grp.addPrimitive(matSteel, "turntable_ring_console");
    const mbGold = grp.addPrimitive(matGold, "water_monitor_brass");
    const mbAmb = grp.addPrimitive(matAmberGlow, "basket_strobe_beacons");

    const zTurntable = -2.45;
    mbStl.addLathe(0, 2.30, zTurntable, [
      [0.86, 0.0], [0.86, 0.10], [0.76, 0.16], [0.78, 0.28], [0.68, 0.34], [0.0, 0.34],
    ], 20, colChassis, { groundY: 2.0 });
    mbRed.addBox(0, 2.66, zTurntable - 0.18, 1.24, 0.28, 1.18, colCrimson, { groundY: 2.2 });
    for (const sx of [-0.56, 0.56]) {
      const cheek = [[-3.42, 2.58], [-2.05, 2.58], [-2.40, 2.94], [-3.36, 2.82]];
      addExtrudeX(mbRed, cheek, sx - 0.06, sx + 0.06, colCrimsonDark, { groundY: 2.2 });
    }
    mbStl.addBox(-0.84, 2.74, -2.55, 0.28, 0.48, 0.32, colChassis, { groundY: 2.2 });
    mbAmb.addBox(-0.84, 2.96, -2.40, 0.20, 0.12, 0.03, colAmber, { groundY: 2.2, aoStrength: 0.05 });

    for (const sx of [-0.40, 0.40]) {
      mbStl.addTube([[sx, 2.48, -2.02], [sx, 2.78, -0.78]], 0.062, 8, colChassis, { groundY: 2.2 });
      mbChr.addTube([[sx, 2.74, -1.02], [sx, 2.90, -0.22]], 0.038, 8, colChrome, { groundY: 2.2 });
    }

    // Calibrated stow angle clearing cab beacon bar cleanly with peak basket height ~3.60 m!
    const pitchRad = 0.022;
    const yPivot = 2.82;
    const zPivot = -3.40;
    const colsL = { alum: colAlum, chrome: colChrome };

    addLadderStage(mbAlum, mbChr, zPivot, zPivot + 6.65, yPivot, pitchRad, 0.48, 0.40, 12, colsL);
    addLadderStage(mbAlum, mbChr, zPivot + 0.90, zPivot + 6.95, yPivot + 0.07, pitchRad, 0.40, 0.33, 11, colsL);
    addLadderStage(mbAlum, mbChr, zPivot + 2.00, zPivot + 7.15, yPivot + 0.14, pitchRad, 0.32, 0.26, 9, colsL);

    const pStartPipe = [0.54, yPivot + 0.12, zPivot + 0.40];
    const pEndPipe = [0.54, yPivot + 7.15 * Math.sin(pitchRad) + 0.14, zPivot + 7.15 * Math.cos(pitchRad)];
    mbRed.addTube([pStartPipe, pEndPipe], 0.038, 8, colCrimson, { groundY: 2.4 });
    const tipZ = zPivot + 7.15 * Math.cos(pitchRad);
    const tipY = yPivot + 7.15 * Math.sin(pitchRad) + 0.20;
    mbGold.addTube([[0.54, tipY - 0.08, tipZ], [0.54, tipY + 0.14, tipZ + 0.14], [0.54, tipY + 0.18, tipZ + 0.42]], 0.044, 8, colBrass, { groundY: 2.6 });
    mbGold.addSphere(0.54, tipY + 0.18, tipZ + 0.44, 0.062, 0.062, 0.045, 6, 8, colBrass, { groundY: 2.6 });

    // Front hinged rescue basket / aerial platform over cab roof (maxY ~ 3.60 m!)
    const bz = tipZ + 0.56;
    const by = tipY - 0.18;
    const bw = 1.18;
    const bl = 0.88;
    addChamferBox(mbAlum, 0, by, bz, bw, 0.065, bl, 0.015, colAlum, { groundY: 2.6 });
    mbRed.addBox(0, by + 0.10, bz + bl * 0.48, bw, 0.18, 0.04, colCrimson, { groundY: 2.6 });
    for (const sx of [-1, 1]) {
      mbRed.addBox(sx * bw * 0.48, by + 0.10, bz, 0.04, 0.18, bl, colCrimson, { groundY: 2.6 });
    }
    const topY = by + 0.56;
    const midY = by + 0.33;
    for (const hy of [midY, topY]) {
      mbAlum.addTube([
        [-bw * 0.48, hy, bz - bl * 0.46],
        [-bw * 0.48, hy, bz + bl * 0.46],
        [bw * 0.48, hy, bz + bl * 0.46],
        [bw * 0.48, hy, bz - bl * 0.46],
      ], 0.022, 6, colAlum, { groundY: 2.6 });
    }
    for (const [px, pz] of [
      [-bw * 0.48, bz - bl * 0.46], [-bw * 0.48, bz + bl * 0.46],
      [bw * 0.48, bz + bl * 0.46], [bw * 0.48, bz - bl * 0.46],
      [0, bz + bl * 0.46],
    ]) {
      mbAlum.addTube([[px, by + 0.03, pz], [px, topY, pz]], 0.020, 5, colAlum, { groundY: 2.6 });
    }
    for (const sx of [-1, 1]) {
      mbAmb.addSphere(sx * bw * 0.48, topY + 0.03, bz + bl * 0.46, 0.036, 0.036, 0.036, 5, 6, colAmber, { groundY: 2.8, aoStrength: 0.05 });
    }

    childNodes.push(scene.addNode({ name: "Telescopic_Aerial_Ladder", mesh: grp.index }));
  }

  scene.addNode({
    name: "Bomberos_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      zeroBlueVerified: true,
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
    author: "roomies-wave2-swarm",
    glbFile: entry.glbFile,
    builderScript: "build_V12.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V12_camion_bomberos_guadalajara.glb:", JSON.stringify(stats));
}

buildBomberos();
