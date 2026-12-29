#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Vehicle Builder:
 *   V64 — Jalisco Police Dual-Cab Patrol Pickup with Rollbar & Lightbar
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * STRICT ZERO-BLUE OLED COMPLIANCE:
 *   - Rooftop tactical lightbar, bullbar strobes & beacons use strictly warm
 *     amber (#FFB74D / #FF6B00) and crimson (#C8281E) — ZERO blue or cyan!
 *   - Multi-station lofted curved dual-cab pickup shell, flared wheel arches,
 *     open ribbed pickup bed, swept dual-tube rollbar, front push bullbar,
 *     tinted curved glazing revealing seats/dash/steering wheel/laptop, and
 *     4 individually named X-lathed all-terrain wheels grounded at Y = 0.0000m!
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
const OUT_GLB = path.join(__dirname, "V64_patrol_pickup_jalisco_interceptor.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

// Wheel coordinates (facing +Z: +X = Left, -X = Right, +Z = Front, -Z = Rear)
const WHEEL_RADIUS = 0.420; // Center at Y = 0.420 -> exact minY = 0.0000m!
const AXLE_FRONT_Z = 1.76;
const AXLE_REAR_Z = -1.66;
const TRACK_HALF_X = 0.92;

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

function aoShade(rgba, y, ny, groundY = 0.0, aoStr = 0.32, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 1.4));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.05 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.24, 1.06));
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Shared-vertex X-axis revolution surface (tire, alloy rim barrel, brake rotor, steering wheel).
 * When nSeg is a multiple of 4 (e.g. 64), sin(3*pi/2) === -1.0 exact -> minY === cy - maxR exact!
 */
function addSharedLatheX(mb, cx, cy, cz, profileRX, nSeg, rgbaFn, lugMod = 0) {
  const nP = profileRX.length;
  const start = mb.vertexCount;
  const stride = nSeg + 1;

  for (let p = 0; p < nP; p++) {
    const [rBase, lx] = profileRX[p];
    const prev = profileRX[Math.max(0, p - 1)];
    const next = profileRX[Math.min(nP - 1, p + 1)];
    const dr = next[0] - prev[0];
    const dx = next[1] - prev[1];
    // Outward normal in (r, x) plane
    const [nr, nxLocal] = norm3(dx, -dr, 0);

    for (let i = 0; i <= nSeg; i++) {
      const th = (TAU * i) / nSeg;
      const ct = Math.cos(th);
      const st = Math.sin(th); // at i = 3*nSeg/4, st === -1.0!

      // Optional all-terrain tread lug relief along outer tread crown (kept <= 0 so max radius never exceeds rBase!)
      let r = rBase;
      let lugAO = 1.0;
      if (lugMod > 0 && rBase > WHEEL_RADIUS * 0.96) {
        const groove = ((i % 2 === 1) && (p % 2 === 1)) ? -0.009 : 0.0;
        r += groove;
        if (groove < 0) lugAO = 0.78;
      }

      const x = cx + lx;
      const y = Math.max(0.0, cy + r * st);
      const z = cz + r * ct;

      const [vnx, vny, vnz] = norm3(nxLocal, nr * st, nr * ct);
      const baseC = typeof rgbaFn === "function" ? rgbaFn(p, i) : rgbaFn;
      mb.addVertex(x, y, z, vnx, vny, vnz, (i / nSeg) * 4.0, p * 0.25, aoShade(baseC, y, vny, 0.0, 0.30, lugAO));
    }
  }

  for (let p = 0; p < nP - 1; p++) {
    const deg0 = profileRX[p][0] < 1e-5;
    const deg1 = profileRX[p + 1][0] < 1e-5;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      const a = start + p * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mb.addQuad(a, b, c, d);
    }
  }
}

/**
 * Builds one complete Tier-S rotating off-road patrol wheel assembly at (wx, WHEEL_RADIUS, wz):
 *   - Sculpted 64-seg all-terrain tire grounded at exact Y = 0.0000m
 *   - Machined 6-twin-spoke gunmetal alloy wheel + center cap + 6 chrome lug nuts
 *   - Drilled steel disc brake rotor + crimson tactical brake caliper
 */
function buildPatrolWheelNode(scene, nodeName, wx, wz, sideSign, mats, cols) {
  const grp = scene.createMeshGroup(nodeName);
  const mbRubber = grp.addPrimitive(mats.matRubber, `${nodeName}_allterrain_tire`);
  const mbAlloy = grp.addPrimitive(mats.matMetal, `${nodeName}_alloy_rim_and_brake`);

  const wy = WHEEL_RADIUS; // 0.420m
  const hw = 0.148;        // 296mm wide off-road interceptor tire!
  const s = sideSign;      // +1 for Left (+X outward), -1 for Right (-X outward)

  // Closed cross-sectional tire + inner rim barrel profile running from inner face to outer face along X
  // Oriented so dx > 0 on outer tread -> outward radial normal!
  const tireProfRaw = [
    [0.245, -hw * 0.82],
    [0.285, -hw * 0.94],
    [0.345, -hw * 1.00],
    [0.395, -hw * 0.94],
    [0.416, -hw * 0.78],
    [0.420, -hw * 0.56],
    [0.420, -hw * 0.34],
    [0.415, -hw * 0.24], // circumferential tread sipes
    [0.420, -hw * 0.12],
    [0.420,  hw * 0.12],
    [0.415,  hw * 0.24],
    [0.420,  hw * 0.34],
    [0.420,  hw * 0.56],
    [0.416,  hw * 0.78],
    [0.395,  hw * 0.94],
    [0.345,  hw * 1.00],
    [0.285,  hw * 0.94],
    [0.245,  hw * 0.82],
  ];
  addSharedLatheX(mbRubber, wx, wy, wz, tireProfRaw, 84, cols.colTireRubber, 1);

  // Stepped machined alloy wheel dish & hub cap on the outward-facing side (s = ±1)
  const rimProf = s > 0
    ? [
        [0.248, -hw * 0.70],
        [0.248,  hw * 0.76],
        [0.262,  hw * 0.82],
        [0.240,  hw * 0.84],
        [0.222,  hw * 0.64],
        [0.095,  hw * 0.64],
        [0.088,  hw * 0.76],
        [0.045,  hw * 0.80],
        [0.000,  hw * 0.81],
      ]
    : [
        [0.000, -hw * 0.81],
        [0.045, -hw * 0.80],
        [0.088, -hw * 0.76],
        [0.095, -hw * 0.64],
        [0.222, -hw * 0.64],
        [0.240, -hw * 0.84],
        [0.262, -hw * 0.82],
        [0.248, -hw * 0.76],
        [0.248,  hw * 0.70],
      ];
  addSharedLatheX(mbAlloy, wx, wy, wz, rimProf, 56, cols.colAlloyDark, 0);

  // 6 Twin-Spoke Sculpted Alloy Spokes + 6 Chrome Lug Nuts
  const xHub = wx + s * hw * 0.73;
  const xRim = wx + s * hw * 0.78;
  for (let k = 0; k < 6; k++) {
    const baseAng = (TAU * k) / 6;
    // Lug nut
    const ly = wy + 0.064 * Math.sin(baseAng);
    const lz = wz + 0.064 * Math.cos(baseAng);
    mbAlloy.addTube([[wx + s * hw * 0.64, ly, lz], [wx + s * hw * 0.80, ly, lz]], 0.011, 6, cols.colChrome, {
      groundY: 0.0,
    });
    // Twin angled spokes per bay
    for (const off of [-0.14, 0.14]) {
      const a0 = baseAng + off * 0.55;
      const a1 = baseAng + off;
      mbAlloy.addTube(
        [
          [xHub, wy + 0.088 * Math.sin(a0), wz + 0.088 * Math.cos(a0)],
          [wx + s * hw * 0.79, wy + 0.165 * Math.sin((a0 + a1) * 0.5), wz + 0.165 * Math.cos((a0 + a1) * 0.5)],
          [xRim, wy + 0.236 * Math.sin(a1), wz + 0.236 * Math.cos(a1)],
        ],
        0.017,
        7,
        cols.colAlloyBright,
        { groundY: 0.0 }
      );
    }
  }

  // Ventilated steel disc brake rotor + crimson 6-piston brake caliper inside the rim
  const rotorX = wx + s * hw * 0.24;
  const rotorProf = [
    [0.06, rotorX - wx - 0.014],
    [0.185, rotorX - wx - 0.014],
    [0.185, rotorX - wx + 0.014],
    [0.06, rotorX - wx + 0.014],
  ];
  addSharedLatheX(mbAlloy, wx, wy, wz, rotorProf, 32, cols.colChrome, 0);

  // Crimson caliper mounted aft/fore of axle
  const calZ = wz - Math.sign(wz) * 0.135;
  mbAlloy.addBox(rotorX, wy + 0.06, calZ, 0.068, 0.13, 0.095, cols.colCrimson, { groundY: 0.0 });

  return scene.addNode({ name: nodeName, mesh: grp.index });
}

/**
 * Multi-station smooth lofted Dual-Cab Patrol Pickup Body Shell:
 *   - 92 Z-stations from rear bumper (-2.76m) to front aero bumper (+2.70m)
 *   - 52 cross-sectional stations around the full loop (underbody -> rocker -> flared wheel arch
 *     -> sculpted door crease -> tumblehome beltline -> roof rail / open pickup cargo bed cavity!)
 *   - 100% shared-vertex indexed surface with finite-difference smooth normals & Jalisco Police livery!
 */
function buildCurvedPickupBodyLoft(mbBody, cols) {
  const { colCharcoalBody, colIvoryDoor, colAmberStripe, colBedliner } = cols;

  const nZ = 136;
  const nU = 76; // cross-section parameter s in [0..1] from bottom-center -> +X right/left -> top-center/bed-center -> -X -> bottom-center

  const zMin = -2.76;
  const zMax = 2.70;

  // Evaluate half-section (x >= 0, y) at longitudinal z and cross-section half-parameter h in [0..1]
  // h = 0: underbody centerline (x=0, yBot)
  // h = 1: roof centerline (cab/hood) OR pickup bed floor centerline (bed Z in [-2.62, -0.82])!
  const evalHalfSection = (z, h) => {
    // 1. Longitudinal silhouette envelopes
    // Front nose taper (z > 2.35) & rear tailgate taper (z < -2.65)
    const frontTaper = 1.0 - 0.22 * smoothstep(2.15, 2.70, z);
    const rearTaper = 1.0 - 0.08 * smoothstep(-2.50, -2.76, z);
    const halfW = 0.98 * frontTaper * rearTaper;

    // Wheel-arch clearance lift along outer rocker edge near front (1.76) and rear (-1.66) axles
    const dFront = Math.abs(z - AXLE_FRONT_Z);
    const dRear = Math.abs(z - AXLE_REAR_Z);
    const archCutF = Math.max(0, 1.0 - Math.pow(dFront / 0.56, 2.4));
    const archCutR = Math.max(0, 1.0 - Math.pow(dRear / 0.56, 2.4));
    const archLift = 0.24 * Math.max(archCutF, archCutR);
    const flareBulge = 0.065 * Math.max(
      Math.exp(-Math.pow((dFront - 0.42) / 0.22, 2)),
      Math.exp(-Math.pow((dRear - 0.42) / 0.22, 2))
    );

    const yUnder = 0.34 + 0.08 * smoothstep(2.25, 2.70, z) + 0.06 * smoothstep(-2.45, -2.76, z);

    // Beltline & hood profile:
    // Front grille/nose rises smoothly from 0.96 at z=2.70 to 1.18 at z=2.45 -> hood 1.24 at z=1.18
    let yBelt = 1.24;
    if (z > 1.18) {
      yBelt = 1.24 - 0.07 * smoothstep(1.18, 2.42, z) - 0.26 * smoothstep(2.42, 2.70, z);
    }

    // Cab greenhouse envelope: rises over windshield z = 1.18 -> 0.52 up to yRoof = 1.91,
    // stays crowned across dual-cab roof z = -0.74 .. +0.52, then drops cleanly behind cab at z = -0.82!
    const cabUp = smoothstep(1.22, 0.50, z) * (1.0 - smoothstep(-0.74, -0.86, z));
    const yTopOuter = yBelt + 0.67 * cabUp;

    // Open cargo bed cavity behind cab: z in [-2.60, -0.86]!
    const inBed = smoothstep(-0.84, -0.94, z) * (1.0 - smoothstep(-2.54, -2.64, z));

    // Power-dome hood sculpt on z in [1.22, 2.48]
    const hoodDome = 0.045 * smoothstep(1.18, 1.38, z) * (1.0 - smoothstep(2.35, 2.58, z));

    // Piecewise smooth cross-sectional curve across h in [0..1]:
    let x = 0.0;
    let y = yUnder;
    let zone = "body";

    if (h <= 0.18) {
      // Underbody flat pan -> lower rocker edge
      const t = h / 0.18;
      x = halfW * 0.88 * t;
      y = yUnder + 0.03 * Math.pow(t, 2);
      zone = "under";
    } else if (h <= 0.52) {
      // Sculpted lower rocker -> flared wheel-arch lip -> mid-door shoulder crease -> beltline!
      const t = (h - 0.18) / 0.34;
      const shoulder = Math.sin(t * Math.PI) * 0.045;
      const archEase = (1.0 - smoothstep(0.0, 0.65, t));
      x = halfW * (0.88 + 0.12 * smoothstep(0.0, 0.35, t)) + shoulder + flareBulge * (1.0 - Math.abs(t - 0.25));
      const yRocker = yUnder + 0.03 + archLift * archEase;
      y = yRocker + (yBelt - yRocker) * t;
      zone = (t > 0.18 && t < 0.88 && z > -0.78 && z < 1.12) ? "door" : "flank";
    } else if (h <= 0.76) {
      // Beltline -> cab tumblehome pillar/roof rail OR pickup bed top rail!
      const t = (h - 0.52) / 0.24;
      const tumble = cabUp * 0.16 * Math.pow(t, 1.25);
      const bedRailIn = inBed * 0.12 * smoothstep(0.4, 1.0, t);
      x = halfW * (1.0 - tumble - bedRailIn);
      y = yBelt + (yTopOuter - yBelt) * Math.pow(t, 0.92) + (1.0 - cabUp) * 0.03 * Math.sin(t * Math.PI);
      zone = cabUp > 0.25 ? "pillar" : "flank";
    } else {
      // h in [0.76 .. 1.00]: Crowned roof / sculpted hood power-dome OR sunken ribbed open pickup bed floor!
      const t = (h - 0.76) / 0.24; // 0 at roof rail / inner bed lip -> 1 at vehicle X=0 centerline
      const xStart = halfW * (1.0 - cabUp * 0.16 - inBed * 0.12);
      if (inBed > 0.02) {
        // Drop down inner bedside wall (t = 0..0.32) then run across ribbed pickup bed floor (t = 0.32..1.0)!
        if (t < 0.32) {
          const tb = t / 0.32;
          x = xStart - inBed * 0.06 * tb;
          y = yTopOuter * (1.0 - inBed) + inBed * (yBelt - 0.46 * smoothstep(0, 1, tb));
        } else {
          const tf = (t - 0.32) / 0.68;
          x = (xStart - inBed * 0.06) * (1.0 - tf);
          const bedRib = 0.012 * Math.cos(x * 34.0) * inBed;
          const yFloor = yBelt - 0.46 + bedRib;
          const yCrown = yTopOuter + 0.04 * Math.cos((1.0 - tf) * Math.PI * 0.5);
          y = yCrown * (1.0 - inBed) + yFloor * inBed;
        }
        zone = "bed";
      } else {
        x = xStart * (1.0 - t);
        const crown = 0.045 * (1.0 - Math.pow(1.0 - t, 2));
        const dome = hoodDome * smoothstep(0.25, 0.55, t);
        y = yTopOuter + crown + dome;
        zone = z > 1.18 ? "hood" : "roof";
      }
    }
    return [x, y, zone, cabUp];
  };

  const evalFullLoop = (zIdx, uIdx) => {
    const z = zMin + ((zMax - zMin) * zIdx) / nZ;
    const u = ((uIdx % nU) + nU) % nU / nU; // 0..1 around closed perimeter
    // u = 0 -> bottom center, u = 0.5 -> top/bed center (+X half), u = 0.5..1.0 -> -X mirror half!
    if (u <= 0.5) {
      const h = u * 2.0;
      const [x, y, zone, cabUp] = evalHalfSection(z, h);
      return [x, y, z, zone, cabUp, h];
    } else {
      const h = (1.0 - u) * 2.0;
      const [x, y, zone, cabUp] = evalHalfSection(z, h);
      return [-x, y, z, zone, cabUp, h];
    }
  };

  const baseIdx = mbBody.vertexCount;
  const stride = nU + 1;

  for (let iz = 0; iz <= nZ; iz++) {
    for (let iu = 0; iu <= nU; iu++) {
      const [x, y, z, zone, cabUp, h] = evalFullLoop(iz, iu);
      const pZ1 = evalFullLoop(clamp(iz + 0.4, 0, nZ), iu);
      const pZ0 = evalFullLoop(clamp(iz - 0.4, 0, nZ), iu);
      const pU1 = evalFullLoop(iz, iu + 0.4);
      const pU0 = evalFullLoop(iz, iu - 0.4);

      const dzx = pZ1[0] - pZ0[0], dzy = pZ1[1] - pZ0[1], dzz = pZ1[2] - pZ0[2];
      const dux = pU1[0] - pU0[0], duy = pU1[1] - pU0[1], duz = pU1[2] - pU0[2];
      // Outward normal: dP/dz x dP/du
      const [nx, ny, nz] = norm3(
        dzy * duz - dzz * duy,
        dzz * dux - dzx * duz,
        dzx * duy - dzy * dux
      );

      // Authentic Jalisco State Interceptor Livery:
      // Warm Ivory-Pearl doors & cab roof, Obsidian-Charcoal fenders/hood/bed, Warm Amber-Orange diagonal tactical chevron!
      let c = colCharcoalBody;
      if (zone === "bed" || zone === "under") {
        c = colBedliner;
      } else if (zone === "door" || (zone === "roof" && cabUp > 0.6)) {
        c = colIvoryDoor;
      } else if (zone === "pillar") {
        // Leave side window apertures recessed dark charcoal frame so tinted glass panels gleam over them
        c = colCharcoalBody;
      }
      // Diagonal high-visibility warm orange-amber patrol chevron along rear cab/bedside flank!
      const chevronBand = z + y * 0.75;
      if (zone === "flank" && Math.abs(x) > 0.75 && ((chevronBand > -0.62 && chevronBand < -0.34) || (chevronBand > -1.08 && chevronBand < -0.88))) {
        c = colAmberStripe;
      }
      if (zone === "hood" && Math.abs(x) > 0.46 && Math.abs(x) < 0.60) {
        c = colAmberStripe;
      }

      mbBody.addVertex(x, y, z, nx, ny, nz, (iu / nU) * 6.0, ((z - zMin) / (zMax - zMin)) * 6.0, aoShade(c, y, ny, 0.0, 0.30, 1.0));
    }
  }

  for (let iz = 0; iz < nZ; iz++) {
    for (let iu = 0; iu < nU; iu++) {
      const a = baseIdx + iz * stride + iu;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mbBody.addQuad(a, d, c, b);
    }
  }

  // Front grille bulkhead & rear tailgate cap closing zMin and zMax cleanly
  const capEnd = (iz, nzSign) => {
    const cStart = mbBody.vertexCount;
    const zVal = iz === 0 ? zMin : zMax;
    const cyCenter = iz === 0 ? 0.85 : 0.78;
    mbBody.addVertex(0, cyCenter, zVal, 0, 0, nzSign, 0.5, 0.5, colCharcoalBody);
    for (let iu = 0; iu <= nU; iu++) {
      const [x, y, z] = evalFullLoop(iz, iu);
      mbBody.addVertex(x, y, z, 0, 0, nzSign, x * 0.5 + 0.5, y * 0.5, colCharcoalBody);
    }
    for (let iu = 0; iu < nU; iu++) {
      if (nzSign > 0) mbBody.addTriangle(cStart, cStart + 1 + iu, cStart + 2 + iu);
      else mbBody.addTriangle(cStart, cStart + 2 + iu, cStart + 1 + iu);
    }
  };
  capEnd(0, -1);
  capEnd(nZ, 1);
}

/**
 * Shared-vertex sculpted ergonomic tactical bucket/bench seat with side bolsters & headrest.
 */
function addSculptedSeat(mbSeat, cx, yBase, cz, width, isBench, leatherCol, accentCol) {
  const nU = isBench ? 18 : 12;
  const nV = 14;
  // Profile along V: front cushion lip -> seat pan -> lumbar curve -> upper backrest -> sculpted headrest
  const prof = [
    [0.24, 0.00],
    [0.27, 0.06],
    [0.22, 0.10],
    [-0.18, 0.08],
    [-0.22, 0.16],
    [-0.25, 0.36],
    [-0.29, 0.58],
    [-0.31, 0.66],
    [-0.27, 0.68],
    [-0.26, 0.74],
    [-0.27, 0.88],
    [-0.31, 0.90],
    [-0.35, 0.72],
    [-0.32, 0.10],
    [-0.22, 0.00],
  ];

  const start = mbSeat.vertexCount;
  const stride = nU + 1;
  for (let j = 0; j < prof.length; j++) {
    const [dz, dy] = prof[j];
    const isHeadrest = dy > 0.69;
    const wSpan = isHeadrest && !isBench ? width * 0.52 : width;
    for (let i = 0; i <= nU; i++) {
      const u = i / nU; // 0..1 across width
      const lx = (u - 0.5) * wSpan;
      // Side bolster wings curve forward at the edges!
      const edge = Math.pow(Math.abs(u - 0.5) * 2.0, 2.2);
      const bolsterZ = (!isHeadrest && j >= 2 && j <= 7) ? 0.065 * edge : 0.0;
      const bolsterY = (!isHeadrest && j <= 3) ? 0.035 * edge : 0.0;

      const px = cx + lx;
      const py = yBase + dy + bolsterY;
      const pz = cz + dz + bolsterZ;
      const [nx, ny, nz] = norm3((u - 0.5) * 0.35, dy > 0.65 ? 0.5 : 0.3, j < 11 ? 1.0 : -1.0);
      const c = edge > 0.65 ? accentCol : leatherCol;
      mbSeat.addVertex(px, py, pz, nx, ny, nz, u * 2.0, j * 0.2, aoShade(c, py, ny, 0.4, 0.22, 1.0));
    }
  }
  for (let j = 0; j < prof.length - 1; j++) {
    for (let i = 0; i < nU; i++) {
      const a = start + j * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mbSeat.addQuad(a, b, c, d);
    }
  }
}

/**
 * Shared-vertex curved windshield / side window glazing patch.
 */
function addCurvedWindowPatch(mbGlass, corners, nu, nv, glassCol, flip = false) {
  // corners: [p00 (bottom-left), p10 (bottom-right), p11 (top-right), p01 (top-left)], arched outward by camber
  const [p00, p10, p11, p01, camberVec] = corners;
  const start = mbGlass.vertexCount;
  const stride = nu + 1;

  const bilerp = (u, v) => {
    const bu0 = [
      p00[0] + (p10[0] - p00[0]) * u,
      p00[1] + (p10[1] - p00[1]) * u,
      p00[2] + (p10[2] - p00[2]) * u,
    ];
    const bu1 = [
      p01[0] + (p11[0] - p01[0]) * u,
      p01[1] + (p11[1] - p01[1]) * u,
      p01[2] + (p11[2] - p01[2]) * u,
    ];
    const bulge = Math.sin(u * Math.PI) * (0.65 + 0.35 * Math.sin(v * Math.PI));
    return [
      bu0[0] + (bu1[0] - bu0[0]) * v + camberVec[0] * bulge,
      bu0[1] + (bu1[1] - bu0[1]) * v + camberVec[1] * bulge,
      bu0[2] + (bu1[2] - bu0[2]) * v + camberVec[2] * bulge,
    ];
  };

  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const p = bilerp(u, v);
      const pu1 = bilerp(clamp(u + 0.04, 0, 1), v);
      const pu0 = bilerp(clamp(u - 0.04, 0, 1), v);
      const pv1 = bilerp(u, clamp(v + 0.04, 0, 1));
      const pv0 = bilerp(u, clamp(v - 0.04, 0, 1));
      const ux = pu1[0] - pu0[0], uy = pu1[1] - pu0[1], uz = pu1[2] - pu0[2];
      const vx = pv1[0] - pv0[0], vy = pv1[1] - pv0[1], vz = pv1[2] - pv0[2];
      let [nx, ny, nz] = norm3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      mbGlass.addVertex(p[0], p[1], p[2], nx, ny, nz, u, v, glassCol);
    }
  }

  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = start + j * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      if (!flip) mbGlass.addQuad(a, b, c, d);
      else mbGlass.addQuad(a, d, c, b);
    }
  }
}

function buildV64() {
  const entry = loadQueueEntry("V64");
  const scene = new GltfSceneBuilder("V64_Patrol_Pickup_Jalisco_Interceptor");

  // Warm Zero-Blue PBR Materials
  const matBodyPaint = scene.addMaterial("Pintura_Patrulla_Jalisco_V64", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.38,
    roughnessFactor: 0.32,
  });
  const matMetal = scene.addMaterial("Acero_Tactico_Rollbar_Rines_V64", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.30,
  });
  const matRubber = scene.addMaterial("Neumatico_AllTerrain_V64", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matInterior = scene.addMaterial("Cabina_Tactica_Cuero_V64", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.72,
  });
  const matGlassTint = scene.addMaterial("Cristal_Polarizado_Calido_V64", {
    baseColorFactor: [1, 1, 1, 0.44],
    metallicFactor: 0.15,
    roughnessFactor: 0.12,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matGlow = scene.addMaterial("Torreta_Ambar_Carmesi_OLED_V64", {
    baseColorFactor: [1, 0.92, 0.74, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [1.0, 0.56, 0.14],
  });

  // Strict Zero-Blue warm tactical interceptor palette!
  const colCharcoalBody = hexToLinear("#23201E");
  const colIvoryDoor = hexToLinear("#F2EAE0");
  const colAmberStripe = hexToLinear("#FF6B00");
  const colBedliner = hexToLinear("#1B1917");
  const colTireRubber = hexToLinear("#1E1C1A");
  const colAlloyDark = hexToLinear("#3B3632");
  const colAlloyBright = hexToLinear("#B9ACA0");
  const colChrome = hexToLinear("#E0D5C8");
  const colBullbarSteel = hexToLinear("#26221F");
  const colSkidAlloy = hexToLinear("#9D9084");
  const colSeatLeather = hexToLinear("#2B2522");
  const colSeatBolster = hexToLinear("#4A382B");
  const colDashDark = hexToLinear("#221E1B");
  const colGlassBronze = [...hexToLinear("#3E3228").slice(0, 3), 0.44];
  const colHeadlightWarm = hexToLinear("#FFE6B8");
  const colStrobeAmber = hexToLinear("#FFB74D");
  const colStrobeCrimson = hexToLinear("#C8281E"); // Pure crimson red, ZERO blue!

  const mats = { matBodyPaint, matMetal, matRubber, matInterior, matGlassTint, matGlow };
  const cols = {
    colCharcoalBody,
    colIvoryDoor,
    colAmberStripe,
    colBedliner,
    colTireRubber,
    colAlloyDark,
    colAlloyBright,
    colChrome,
    colCrimson: colStrobeCrimson,
  };

  const childNodes = [];

  // =========================================================================
  // 1. chassis_body_curved — Smooth 96x56 Multi-Station Lofted Dual-Cab Body,
  //    4 Curved Fender Flares, Heavy Front Push Bullbar + Winch + Skid Plate,
  //    Swept Dual-Tube Bed Rollbar + Equipment Chest, Ladder Frame & Side Steps!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbBody = grp.addPrimitive(matBodyPaint, "lofted_dual_cab_pickup_shell");
    const mbSteel = grp.addPrimitive(matMetal, "bullbar_rollbar_chassis_and_steps");

    buildCurvedPickupBodyLoft(mbBody, cols);

    // 4 Sculpted Curved Widebody Fender Arch Flares framing all 4 wheel wells
    for (const sgnX of [-1, 1]) {
      for (const az of [AXLE_FRONT_Z, AXLE_REAR_Z]) {
        const archPts = [];
        for (let k = 0; k <= 18; k++) {
          const a = -0.12 + (Math.PI + 0.24) * (k / 18);
          archPts.push([
            sgnX * (0.94 + 0.04 * Math.sin(a)),
            WHEEL_RADIUS + 0.04 + 0.50 * Math.sin(a),
            az + 0.54 * Math.cos(a),
          ]);
        }
        mbSteel.addTube(archPts, 0.055, 10, colBullbarSteel, { groundY: 0.0 });
      }
    }

    // Front Honeycomb Tactical Grille Bars, Heavy Push Bullbar (Tumbaburros), Winch & Alloy Skid Plate (+Z)
    for (let g = 0; g < 5; g++) {
      mbSteel.addTube([[-0.56, 0.78 + g * 0.065, 2.71], [0.56, 0.78 + g * 0.065, 2.71]], 0.018, 6, colBullbarSteel, {
        groundY: 0.5,
      });
    }
    // Bullbar twin vertical push uprights + curved upper & middle wrap-around guard tubes
    for (const sgn of [-1, 1]) {
      mbSteel.addTube(
        [
          [sgn * 0.44, 0.46, 2.68],
          [sgn * 0.44, 0.62, 2.86],
          [sgn * 0.44, 1.18, 2.86],
          [sgn * 0.42, 1.24, 2.68],
        ],
        0.042,
        10,
        colBullbarSteel,
        { groundY: 0.3 }
      );
      // Crimson recovery tow shackles
      mbSteel.addRing(sgn * 0.44, 0.52, 2.87, 0.032, 0.054, 0.03, 12, colStrobeCrimson, { groundY: 0.3 });
    }
    // Wrap-around bullbar brush wings protecting headlights
    for (const ty of [0.76, 1.08]) {
      mbSteel.addTube(
        [
          [-0.88, ty - 0.03, 2.62],
          [-0.64, ty, 2.82],
          [0.0, ty + 0.02, 2.87],
          [0.64, ty, 2.82],
          [0.88, ty - 0.03, 2.62],
        ],
        0.030,
        10,
        colBullbarSteel,
        { groundY: 0.5 }
      );
    }
    // Electric Winch Drum + Angled Alloy Front Skid Plate
    addSharedLatheX(mbSteel, 0.0, 0.64, 2.79, [[0.075, -0.22], [0.075, 0.22]], 16, colAlloyDark, 0);
    mbSteel.addFlatQuad([-0.52, 0.34, 2.40], [0.52, 0.34, 2.40], [0.46, 0.54, 2.82], [-0.46, 0.54, 2.82], colSkidAlloy, {
      groundY: 0.2,
    });

    // Swept Dual-Tube Tactical Bed Rollbar / Sport Bar + Headache Grille + Aluminum Equipment Locker
    for (const rOff of [0.0, -0.09]) {
      // Main overhead hoop behind cab at Z = -0.92
      mbSteel.addTube(
        [
          [-0.80, 1.24, -0.92 + rOff],
          [-0.76, 1.88, -0.95 + rOff],
          [-0.56, 1.97, -0.96 + rOff],
          [0.56, 1.97, -0.96 + rOff],
          [0.76, 1.88, -0.95 + rOff],
          [0.80, 1.24, -0.92 + rOff],
        ],
        0.040,
        10,
        colBullbarSteel,
        { groundY: 1.0 }
      );
    }
    // Swept Diagonal Rear Kickers anchoring into pickup bed rails at Z = -2.35
    for (const sgn of [-1, 1]) {
      mbSteel.addTube(
        [
          [sgn * 0.66, 1.94, -0.98],
          [sgn * 0.72, 1.66, -1.72],
          [sgn * 0.76, 1.24, -2.36],
        ],
        0.038,
        10,
        colBullbarSteel,
        { groundY: 1.0 }
      );
      mbSteel.addTube(
        [
          [sgn * 0.76, 1.56, -0.96],
          [sgn * 0.75, 1.24, -1.85],
        ],
        0.028,
        8,
        colBullbarSteel,
        { groundY: 1.0 }
      );
    }
    // Headache safety louver bars behind rear cab window
    for (let h = 0; h < 5; h++) {
      mbSteel.addTube([[-0.72, 1.36 + h * 0.11, -0.94], [0.72, 1.36 + h * 0.11, -0.94]], 0.012, 6, colBullbarSteel, {
        groundY: 1.2,
      });
    }
    // Brushed aluminum tactical bed equipment locker inside open pickup bed (Z = -1.25)
    mbSteel.addBox(0.0, 0.98, -1.26, 1.44, 0.42, 0.48, colSkidAlloy, { groundY: 0.7 });

    // Tubular Off-Road Side Rock-Slider Steps, Sculpted Wing Mirrors, Door Handles, Axles & Twin Exhausts!
    for (const sgn of [-1, 1]) {
      mbSteel.addTube(
        [
          [sgn * 0.84, 0.36, -0.82],
          [sgn * 0.99, 0.35, -0.66],
          [sgn * 0.99, 0.35, 0.98],
          [sgn * 0.84, 0.36, 1.14],
        ],
        0.036,
        10,
        colBullbarSteel,
        { groundY: 0.2 }
      );
      // Aerodynamic wing mirror arm + housing at Z = +0.76, Y = 1.34
      mbSteel.addTube([[sgn * 0.88, 1.28, 0.82], [sgn * 1.05, 1.34, 0.76]], 0.022, 7, colBullbarSteel, { groundY: 1.0 });
      mbBody.addSphere(sgn * 1.06, 1.36, 0.74, 0.09, 0.075, 0.06, 8, 10, colCharcoalBody, { groundY: 1.0 });
      // Front & rear crew-cab door pull handles
      for (const hz of [0.16, -0.54]) {
        mbSteel.addTube(
          [
            [sgn * 0.97, 1.12, hz + 0.09],
            [sgn * 1.01, 1.12, hz],
            [sgn * 0.97, 1.12, hz - 0.09],
          ],
          0.014,
          6,
          colBullbarSteel,
          { groundY: 0.8 }
        );
      }
      // Twin chrome rear exhaust tips under rear bumper (Z = -2.78)
      mbSteel.addTube([[sgn * 0.56, 0.36, -2.35], [sgn * 0.58, 0.35, -2.80]], 0.042, 10, colChrome, { groundY: 0.2 });
    }

    // Solid Front & Rear Differential Axles + Coilover Struts + Roof Radio Whip Antennas
    addSharedLatheX(mbSteel, 0.0, WHEEL_RADIUS, AXLE_FRONT_Z, [[0.048, -0.78], [0.048, 0.78]], 12, colAlloyDark, 0);
    addSharedLatheX(mbSteel, 0.0, WHEEL_RADIUS, AXLE_REAR_Z, [[0.052, -0.78], [0.052, 0.78]], 12, colAlloyDark, 0);
    mbSteel.addSphere(0.0, WHEEL_RADIUS, AXLE_REAR_Z, 0.13, 0.13, 0.14, 8, 12, colAlloyDark, { groundY: 0.2 });
    mbSteel.addTube([[0.0, 1.93, -0.52], [0.0, 2.34, -0.64]], 0.008, 6, colBullbarSteel, { groundY: 1.9 });

    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // =========================================================================
  // 2. cabin_interior_seats — Visible Through Tinted Windows: 2 Bolstered Front
  //    Tactical Bucket Seats, Rear Crew-Cab Bench, Wrap-Around Dashboard,
  //    Lathed 3-Spoke Steering Wheel, & Swivel Patrol Dispatch Laptop!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbSeats = grp.addPrimitive(matInterior, "bolstered_seats_dash_and_console");
    const mbScreen = grp.addPrimitive(matGlow, "tactical_laptop_and_gauge_oled");

    // Cabin tub floor pan (Y = 0.54m, X in [-0.78..+0.78], Z in [-0.74..+1.05])
    mbSeats.addBox(0.0, 0.54, 0.15, 1.54, 0.06, 1.78, colDashDark, { groundY: 0.4 });

    // Front Driver (+X = +0.42) & Officer (-X = -0.42) Sculpted Tactical Bucket Seats
    addSculptedSeat(mbSeats, 0.42, 0.64, 0.22, 0.50, false, colSeatLeather, colSeatBolster);
    addSculptedSeat(mbSeats, -0.42, 0.64, 0.22, 0.50, false, colSeatLeather, colSeatBolster);

    // Rear 3-Passenger Crew-Cab Sculpted Bench Seat (Z = -0.44)
    addSculptedSeat(mbSeats, 0.0, 0.66, -0.44, 1.42, true, colSeatLeather, colSeatBolster);

    // Sculpted Wrap-Around Dashboard, Gauge Binnacle, & Center Tactical Radio Console
    mbSeats.addTube([[-0.76, 1.18, 0.92], [0.0, 1.21, 0.96], [0.76, 1.18, 0.92]], 0.16, 12, colDashDark, {
      groundY: 0.8,
    });
    mbSeats.addBox(0.0, 0.78, 0.36, 0.30, 0.42, 1.05, colDashDark, { groundY: 0.5 });

    // Steering Column & Tilted 3-Spoke Leather Steering Wheel on Driver Side (X = +0.42, Z = +0.62, Y = 1.22)
    mbSeats.addTube([[0.42, 1.08, 0.88], [0.42, 1.22, 0.62]], 0.036, 8, colDashDark, { groundY: 1.0 });
    const swPts = [];
    for (let k = 0; k <= 24; k++) {
      const a = (TAU * k) / 24;
      swPts.push([0.42 + 0.17 * Math.cos(a), 1.22 + 0.15 * Math.sin(a), 0.61 + 0.08 * Math.sin(a)]);
    }
    mbSeats.addTube(swPts, 0.018, 7, colSeatLeather, { groundY: 1.0 });
    for (const sa of [0, 2.2, 4.1]) {
      mbSeats.addTube(
        [
          [0.42, 1.22, 0.61],
          [0.42 + 0.16 * Math.cos(sa), 1.22 + 0.14 * Math.sin(sa), 0.61 + 0.075 * Math.sin(sa)],
        ],
        0.013,
        5,
        colAlloyBright,
        { groundY: 1.0 }
      );
    }

    // Swivel-Mounted Police Dispatch Laptop & Warm Amber OLED Screen (ZERO blue!)
    mbSeats.addTube([[0.0, 0.98, 0.56], [-0.08, 1.18, 0.58]], 0.020, 6, colAlloyDark, { groundY: 0.9 });
    mbSeats.addBox(-0.08, 1.26, 0.60, 0.30, 0.20, 0.025, colDashDark, { yaw: 0.32, groundY: 1.0 });
    mbScreen.addBox(-0.075, 1.26, 0.585, 0.26, 0.16, 0.012, colStrobeAmber, { yaw: 0.32, aoStrength: 0.02 });
    mbScreen.addBox(0.42, 1.22, 0.82, 0.28, 0.10, 0.02, colStrobeAmber, { aoStrength: 0.02 });

    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // =========================================================================
  // 3. glass_windshield_tinted — Curved Laminated Windshield, 4 Curved Side
  //    Crew-Cab Door Windows, & Rear Slider Cab Glass (Warm Bronze Tint!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlassTint, "curved_tinted_windshield_and_side_glass");

    // Curved Laminated Front Windshield (Z = +1.18 -> +0.52, Y = 1.25 -> 1.86)
    addCurvedWindowPatch(
      mbGlass,
      [
        [-0.81, 1.25, 1.16],
        [0.81, 1.25, 1.16],
        [0.72, 1.85, 0.52],
        [-0.72, 1.85, 0.52],
        [0.0, 0.03, 0.09],
      ],
      18,
      12,
      colGlassBronze,
      true
    );

    // Rear Cab Window at Z = -0.80
    addCurvedWindowPatch(
      mbGlass,
      [
        [-0.74, 1.28, -0.81],
        [0.74, 1.28, -0.81],
        [0.68, 1.83, -0.77],
        [-0.68, 1.83, -0.77],
        [0.0, 0.01, -0.04],
      ],
      14,
      8,
      colGlassBronze,
      false
    );

    // Left (+X) & Right (-X) Curved Front & Rear Crew-Cab Side Windows
    for (const sgn of [-1, 1]) {
      const flip = sgn < 0;
      // Front door window (Z = +0.02 .. +0.96)
      addCurvedWindowPatch(
        mbGlass,
        [
          [sgn * 0.91, 1.26, 0.04],
          [sgn * 0.86, 1.25, 0.98],
          [sgn * 0.74, 1.83, 0.48],
          [sgn * 0.76, 1.84, 0.02],
          [sgn * 0.035, 0.01, 0.0],
        ],
        12,
        8,
        colGlassBronze,
        flip
      );
      // Rear crew-cab door window (Z = -0.72 .. -0.04)
      addCurvedWindowPatch(
        mbGlass,
        [
          [sgn * 0.91, 1.26, -0.72],
          [sgn * 0.91, 1.26, -0.04],
          [sgn * 0.76, 1.84, -0.04],
          [sgn * 0.75, 1.83, -0.70],
          [sgn * 0.035, 0.01, 0.0],
        ],
        12,
        8,
        colGlassBronze,
        flip
      );
    }

    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. wheel_fl, wheel_fr, wheel_rl, wheel_rr — 4 Individually Named
  //       X-Lathed All-Terrain Wheels Grounded Strictly at Y = 0.0000m!
  // =========================================================================
  childNodes.push(buildPatrolWheelNode(scene, "wheel_fl", TRACK_HALF_X, AXLE_FRONT_Z, 1, mats, cols));
  childNodes.push(buildPatrolWheelNode(scene, "wheel_fr", -TRACK_HALF_X, AXLE_FRONT_Z, -1, mats, cols));
  childNodes.push(buildPatrolWheelNode(scene, "wheel_rl", TRACK_HALF_X, AXLE_REAR_Z, 1, mats, cols));
  childNodes.push(buildPatrolWheelNode(scene, "wheel_rr", -TRACK_HALF_X, AXLE_REAR_Z, -1, mats, cols));

  // =========================================================================
  // 8. lights_head_tail — Recessed Dual-Projector LED Headlights, C-Clamp DRLs,
  //    Bullbar Amber Rally Pods, Crimson/Amber LED Taillights, & Aerodynamic
  //    STRICT ZERO-BLUE Amber (#FFB74D) / Crimson (#C8281E) Rooftop Lightbar!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbHousing = grp.addPrimitive(matMetal, "lightbar_and_lamp_housings");
    const mbLens = grp.addPrimitive(matGlow, "strict_zeroblue_amber_crimson_leds");

    // Front Recessed Projector Headlights + Warm Amber C-Clamp DRLs + Bullbar Rally Lamps
    for (const sgn of [-1, 1]) {
      // Recessed dark bezel & twin warm LED projector lenses
      mbHousing.addBox(sgn * 0.72, 0.96, 2.66, 0.30, 0.20, 0.10, colBullbarSteel, { yaw: -sgn * 0.18, groundY: 0.8 });
      mbLens.addSphere(sgn * 0.67, 0.96, 2.70, 0.055, 0.055, 0.04, 8, 10, colHeadlightWarm, { aoStrength: 0.02 });
      mbLens.addSphere(sgn * 0.78, 0.96, 2.68, 0.050, 0.050, 0.04, 8, 10, colHeadlightWarm, { aoStrength: 0.02 });
      // C-Clamp warm amber LED signature tube
      mbLens.addTube(
        [
          [sgn * 0.60, 1.07, 2.69],
          [sgn * 0.85, 1.06, 2.65],
          [sgn * 0.86, 0.85, 2.65],
          [sgn * 0.62, 0.85, 2.69],
        ],
        0.015,
        6,
        colStrobeAmber,
        { aoStrength: 0.02 }
      );
      // Bullbar round rally/fog lamps + grille amber/crimson interceptor strobes
      mbHousing.addCylinder(sgn * 0.24, 0.96, 2.86, 0.08, 0.08, 0.06, 12, colBullbarSteel, { groundY: 0.8 });
      mbLens.addSphere(sgn * 0.24, 0.99, 2.88, 0.068, 0.068, 0.03, 8, 10, colStrobeAmber, { aoStrength: 0.02 });
      mbLens.addBox(sgn * 0.32, 0.86, 2.73, 0.11, 0.038, 0.03, sgn > 0 ? colStrobeCrimson : colStrobeAmber, {
        aoStrength: 0.02,
      });

      // Rear Vertical Wrap-Around Crimson & Warm Amber LED Pickup Taillights (Z = -2.75)
      mbHousing.addBox(sgn * 0.88, 0.96, -2.73, 0.12, 0.42, 0.10, colBullbarSteel, { groundY: 0.7 });
      mbLens.addBox(sgn * 0.89, 1.04, -2.76, 0.10, 0.24, 0.06, colStrobeCrimson, { aoStrength: 0.02 });
      mbLens.addBox(sgn * 0.89, 0.84, -2.76, 0.10, 0.11, 0.06, colStrobeAmber, { aoStrength: 0.02 });
    }

    // High-Mount Cab Rear Third Brake & Cargo Bed Work Lamp (Z = -0.80, Y = 1.90)
    mbLens.addBox(0.0, 1.90, -0.81, 0.36, 0.045, 0.04, colStrobeCrimson, { aoStrength: 0.02 });

    // --- AERODYNAMIC ROOFTOP TACTICAL INTERCEPTOR LIGHTBAR (Y = 1.93 .. 2.13m, Z = -0.06) ---
    // STRICTLY 100% ZERO-BLUE: Left half Crimson (#C8281E), Center Takedown Warm Amber (#FFE6B8), Right half Amber (#FFB74D / #FF6B00)!
    for (const sgn of [-1, 1]) {
      // Sculpted roof gutter mounting brackets
      mbHousing.addTube(
        [
          [sgn * 0.74, 1.88, -0.06],
          [sgn * 0.64, 2.02, -0.06],
        ],
        0.026,
        7,
        colBullbarSteel,
        { groundY: 1.8 }
      );
    }
    // Sleek curved V-wing lightbar chassis spine
    mbHousing.addTube(
      [
        [-0.64, 2.03, -0.10],
        [-0.32, 2.04, -0.04],
        [0.0, 2.04, -0.01],
        [0.32, 2.04, -0.04],
        [0.64, 2.03, -0.10],
      ],
      0.055,
      12,
      colBullbarSteel,
      { groundY: 1.9 }
    );
    // 10 High-intensity Amber & Crimson LED Strobe Modules wrapping front & rear of the V-wing lightbar!
    for (let m = -5; m <= 5; m++) {
      if (m === 0) {
        // Central warm amber-white alley/takedown module
        mbLens.addSphere(0.0, 2.04, 0.03, 0.08, 0.042, 0.05, 7, 10, colHeadlightWarm, { aoStrength: 0.01 });
        continue;
      }
      const lx = m * 0.118;
      const lz = -0.01 - Math.abs(m) * 0.017;
      // Strictly Crimson on +X (Driver Left) & Warm Amber/Orange on -X (Officer Right) — ZERO BLUE!
      const ledCol = m > 0 ? colStrobeCrimson : (Math.abs(m) % 2 === 0 ? colAmberStripe : colStrobeAmber);
      mbLens.addSphere(lx, 2.045, lz, 0.056, 0.042, 0.068, 8, 10, ledCol, { aoStrength: 0.01 });
    }

    // 4 Rollbar-Mounted Auxiliary Off-Road Tactical Floodlight Pods at Y = 2.04m, Z = -0.96
    for (const lx of [-0.45, -0.16, 0.16, 0.45]) {
      mbHousing.addCylinder(lx, 1.97, -0.96, 0.02, 0.02, 0.05, 6, colBullbarSteel, { groundY: 1.9 });
      mbHousing.addSphere(lx, 2.06, -0.96, 0.065, 0.065, 0.055, 8, 10, colBullbarSteel, { groundY: 1.9 });
      mbLens.addSphere(lx, 2.06, -0.92, 0.054, 0.054, 0.025, 8, 10, colStrobeAmber, { aoStrength: 0.02 });
    }

    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  // Root node containing all 8 requiredParts
  scene.addNode({
    name: `${entry.id}_Root`,
    children: childNodes,
    isRoot: true,
    extras: { shardId: entry.id, tier: entry.tier, category: entry.category, license: "MIT" },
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
    builderScript: "build_V64.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex || "#FF6B00",
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildV64();
