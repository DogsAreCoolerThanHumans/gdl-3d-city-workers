#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Articulated/Transit Vehicle Builder:
 *   A21 — Ruta 380 Urban Bus with Walkable Interior, Seats & Folding Doors
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * STRICT ZERO-BLUE OLED COMPLIANCE:
 *   - Warm Guadalajara Ruta 380 cream, golden-ochre, terracotta & emerald-jade livery (ZERO blue/cyan!)
 *   - Hollow double-skinned curved coach shell with open recessed bi-fold doors & window apertures
 *   - Walkable center aisle, 26 sculpted seats, yellow grab poles/straps, driver cockpit & farebox
 *   - 4 X-lathed heavy commercial bus wheels (front steer + rear dual-tire hubs) grounded at Y = 0.0000m!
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
const OUT_GLB = path.join(__dirname, "A21_ruta380_bus_walkable_interior.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

const TIRE_RADIUS = 0.510; // Exact center Y = 0.510 -> minY = 0.0000m!
const AXLE_FRONT_Z = 3.15;
const AXLE_REAR_Z = -2.95;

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

function aoShade(rgba, y, ny, groundY = 0.0, aoStr = 0.30, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 1.8));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.24, 1.06));
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Shared-vertex X-axis lathe for commercial bus tires, 10-lug Alcoa hubs & brake drums.
 * nSeg divisible by 4 guarantees sin(3*pi/2) === -1.0 -> exact Y = 0.0000m ground contact!
 */
function addBusLatheX(mb, cx, cy, cz, profileRX, nSeg, rgba, ribTread = false) {
  const nP = profileRX.length;
  const start = mb.vertexCount;
  const stride = nSeg + 1;

  for (let p = 0; p < nP; p++) {
    const [rBase, lx] = profileRX[p];
    const prev = profileRX[Math.max(0, p - 1)];
    const next = profileRX[Math.min(nP - 1, p + 1)];
    const [nr, nxLocal] = norm3(next[1] - prev[1], -(next[0] - prev[0]), 0);

    for (let i = 0; i <= nSeg; i++) {
      const th = (TAU * i) / nSeg;
      const ct = Math.cos(th);
      const st = Math.sin(th);
      let r = rBase;
      let lugAO = 1.0;
      if (ribTread && rBase > TIRE_RADIUS * 0.97 && (i % 2 === 1) && (p % 2 === 1)) {
        r -= 0.007;
        lugAO = 0.80;
      }
      const x = cx + lx;
      const y = Math.max(0.0, cy + r * st);
      const z = cz + r * ct;
      const [vnx, vny, vnz] = norm3(nxLocal, nr * st, nr * ct);
      mb.addVertex(x, y, z, vnx, vny, vnz, (i / nSeg) * 4.0, p * 0.25, aoShade(rgba, y, vny, 0.0, 0.28, lugAO));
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
 * Builds one heavy-duty 22.5" commercial transit bus wheel node (single steer front or dual-tire rear!).
 */
function buildBusWheelNode(scene, nodeName, wx, wz, sideSign, isDualRear, mats, cols) {
  const grp = scene.createMeshGroup(nodeName);
  const mbRubber = grp.addPrimitive(mats.matRubber, `${nodeName}_radial_tires`);
  const mbHub = grp.addPrimitive(mats.matMetal, `${nodeName}_10lug_alcoa_hub`);

  const wy = TIRE_RADIUS; // 0.510m
  const s = sideSign;     // +1 Left (+X), -1 Right (-X)

  const makeTireAt = (centerX, halfW) => {
    const prof = [
      [0.295, -halfW * 0.82],
      [0.355, -halfW * 0.96],
      [0.445, -halfW * 1.00],
      [0.498, -halfW * 0.90],
      [0.510, -halfW * 0.65],
      [0.510, -halfW * 0.25],
      [0.504, -halfW * 0.14],
      [0.510,  halfW * 0.00],
      [0.504,  halfW * 0.14],
      [0.510,  halfW * 0.25],
      [0.510,  halfW * 0.65],
      [0.498,  halfW * 0.90],
      [0.445,  halfW * 1.00],
      [0.355,  halfW * 0.96],
      [0.295,  halfW * 0.82],
    ];
    addBusLatheX(mbRubber, centerX, wy, wz, prof, 72, cols.colTireRubber, true);
  };

  if (isDualRear) {
    // Twin side-by-side rear drive radial tires!
    makeTireAt(wx - s * 0.16, 0.135);
    makeTireAt(wx + s * 0.16, 0.135);
  } else {
    makeTireAt(wx, 0.152);
  }

  // Sculpted 10-lug Alcoa commercial steel/alloy hub + planetary axle cap + 10 vent holes & lug nuts
  const xOuter = isDualRear ? wx + s * 0.27 : wx + s * 0.12;
  const hubProf = s > 0
    ? [
        [0.298, -0.10],
        [0.298,  0.04],
        [0.275,  0.06],
        [0.230,  isDualRear ? -0.12 : 0.05],
        [0.140,  isDualRear ? -0.10 : 0.07],
        [0.115,  0.09],
        [0.095,  0.10],
        [0.000,  0.105],
      ]
    : [
        [0.000, -0.105],
        [0.095, -0.10],
        [0.115, -0.09],
        [0.140,  isDualRear ? 0.10 : -0.07],
        [0.230,  isDualRear ? 0.12 : -0.05],
        [0.275, -0.06],
        [0.298, -0.04],
        [0.298,  0.10],
      ];
  addBusLatheX(mbHub, xOuter - s * 0.05, wy, wz, hubProf, 44, cols.colAlloySilver, false);

  // 10 Chrome Lug Nuts + Brake Drum inside
  for (let k = 0; k < 10; k++) {
    const a = (TAU * k) / 10;
    const ly = wy + 0.155 * Math.sin(a);
    const lz = wz + 0.155 * Math.cos(a);
    mbHub.addTube([[xOuter - s * 0.09, ly, lz], [xOuter + s * 0.02, ly, lz]], 0.012, 6, cols.colDarkSteel, {
      groundY: 0.0,
    });
  }
  addBusLatheX(mbHub, wx - s * 0.06, wy, wz, [[0.08, -0.11], [0.23, -0.11], [0.23, 0.11], [0.08, 0.11]], 28, cols.colDarkSteel, false);

  return scene.addNode({ name: nodeName, mesh: grp.index });
}

/**
 * Builds the hollow curved Ruta 380 Coach Shell (`140 x 56` shared-vertex loft) with:
 *   - Clean cutouts for panoramic front windshield, rear window, 12 side windows, AND
 *     both curb-side (-X) open folding passenger doorways (`Z in [3.48, 4.66]` and `Z in [-2.48, -1.30]`)!
 *   - Warm Ruta 380 Cream, Emerald-Jade, Golden-Ochre & Terracotta livery!
 */
function buildHollowCurvedBusShell(mbShell, cols) {
  const { colCreamUpper, colJadeBelt, colOchreWave, colTerracottaSkirt, colCharcoalUnder } = cols;

  const nZ = 140;
  const nU = 60;
  const zMin = -5.48;
  const zMax = 5.48;

  // Cross-section parameter u in [0..1] around the bus perimeter:
  // u = 0.00: bottom center (x=0, yUnder)
  // u = 0.00..0.50: +X (Driver Left) side from bottom -> lower skirt -> window belt -> cantrail -> roof center!
  // u = 0.50..1.00: -X (Curb Right, with 2 open passenger doors!) from roof center -> cantrail -> belt -> skirt -> bottom!
  const evalHalf = (z, h) => {
    // Aerodynamic rounded front nose & tapered rear tail
    const frontRound = smoothstep(4.85, 5.48, z);
    const rearRound = smoothstep(-4.95, -5.48, z);
    const endNarrow = 1.0 - 0.14 * frontRound - 0.08 * rearRound;
    const halfW = 1.25 * endNarrow;

    // Wheel-arch clearance lift near Z = +3.15 and Z = -2.95
    const dF = Math.abs(z - AXLE_FRONT_Z);
    const dR = Math.abs(z - AXLE_REAR_Z);
    const archF = Math.max(0, 1.0 - Math.pow(dF / 0.68, 2.4));
    const archR = Math.max(0, 1.0 - Math.pow(dR / 0.72, 2.4));
    const archLift = 0.34 * Math.max(archF, archR);

    const yUnder = 0.34 + 0.08 * frontRound + 0.10 * rearRound;
    const yBelt = 1.38 - 0.18 * frontRound;
    const yCantrail = 2.66 - 0.16 * frontRound - 0.06 * rearRound;
    const yRoofCenter = 2.98 - 0.20 * Math.pow(frontRound, 1.6) - 0.08 * rearRound;

    let x = 0.0;
    let y = yUnder;
    if (h <= 0.16) {
      const t = h / 0.16;
      x = halfW * 0.90 * t;
      y = yUnder + 0.02 * t * t;
    } else if (h <= 0.48) {
      // Lower body skirt -> subtle convex side panel curve -> window beltline
      const t = (h - 0.16) / 0.32;
      x = halfW * (0.90 + 0.10 * smoothstep(0, 0.25, t)) + 0.025 * Math.sin(t * Math.PI);
      const yRocker = yUnder + 0.02 + archLift * (1.0 - smoothstep(0, 0.7, t));
      y = yRocker + (yBelt - yRocker) * t;
    } else if (h <= 0.76) {
      // Window zone (beltline -> cantrail with gentle bus tumblehome)
      const t = (h - 0.48) / 0.28;
      x = halfW * (1.02 - 0.08 * Math.pow(t, 1.2));
      y = yBelt + (yCantrail - yBelt) * t;
    } else {
      // Curved roof haunch -> crowned bus roof centerline
      const t = (h - 0.76) / 0.24;
      x = halfW * 0.94 * (1.0 - t);
      y = yCantrail + (yRoofCenter - yCantrail) * Math.sin(t * Math.PI * 0.5);
    }
    return [x, y];
  };

  const evalPoint = (iz, iu) => {
    const zBase = zMin + ((zMax - zMin) * iz) / nZ;
    const u = ((iu % nU) + nU) % nU / nU;
    const sgn = u <= 0.5 ? 1.0 : -1.0;
    const h = u <= 0.5 ? u * 2.0 : (1.0 - u) * 2.0;
    const [hx, y] = evalHalf(zBase, h);
    // Gentle aerodynamic windshield rake pushing upper front nose slightly aft
    let z = zBase;
    if (zBase > 4.90 && y > 1.35) {
      z -= 0.34 * smoothstep(1.35, 2.85, y) * smoothstep(4.90, 5.48, zBase);
    }
    return [sgn * hx, y, z, h, sgn];
  };

  // Helper to check if a quad cell falls inside an open doorway or transparent window cutout!
  const isApertureCutout = (xc, yc, zc, sgn) => {
    // 1. Curb-side (-X, sgn < 0) TWO OPEN BI-FOLD PASSENGER DOORWAYS!
    if (sgn < 0 && Math.abs(xc) > 0.85) {
      const inFrontDoor = zc > 3.52 && zc < 4.62 && yc > 0.36 && yc < 2.46;
      const inRearDoor = zc > -2.48 && zc < -1.38 && yc > 0.36 && yc < 2.46;
      if (inFrontDoor || inRearDoor) return true;
    }
    // 2. Side panoramic windows (6 window bays separated by structural pillars!)
    if (Math.abs(xc) > 0.88 && yc > 1.42 && yc < 2.44 && zc > -4.85 && zc < 4.70) {
      // On -X curb side, skip window cutout where door pillars frame the doors
      if (sgn < 0 && ((zc > 3.35 && zc < 4.75) || (zc > -2.62 && zc < -1.22))) return false;
      // Structural window pillars every 1.56m
      const bayMod = (((zc + 4.85) % 1.56) + 1.56) % 1.56;
      if (bayMod > 0.16 && bayMod < 1.40) return true;
    }
    return false;
  };

  // Build both OUTER painted skin (normal sign +1) and INNER cream cabin wall liner (inset 0.04m, normal sign -1)
  // so the walkable interior looks solid and finished from the inside too!
  for (const [inset, isOuter] of [[0.0, true], [0.045, false]]) {
    const start = mbShell.vertexCount;
    const stride = nU + 1;

    for (let iz = 0; iz <= nZ; iz++) {
      for (let iu = 0; iu <= nU; iu++) {
        const [x0, y0, z0, h] = evalPoint(iz, iu);
        const pZ1 = evalPoint(clamp(iz + 0.4, 0, nZ), iu);
        const pZ0 = evalPoint(clamp(iz - 0.4, 0, nZ), iu);
        const pU1 = evalPoint(iz, iu + 0.4);
        const pU0 = evalPoint(iz, iu - 0.4);

        const dzx = pZ1[0] - pZ0[0], dzy = pZ1[1] - pZ0[1], dzz = pZ1[2] - pZ0[2];
        const dux = pU1[0] - pU0[0], duy = pU1[1] - pU0[1], duz = pU1[2] - pU0[2];
        let [nx, ny, nz] = norm3(dzy * duz - dzz * duy, dzz * dux - dzx * duz, dzx * duy - dzy * dux);

        const x = x0 - nx * inset;
        const y = y0 - ny * inset;
        const z = z0 - nz * inset;
        if (!isOuter) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }

        // Ruta 380 Guadalajara Livery Bands!
        let c = colCreamUpper;
        if (!isOuter) {
          c = h < 0.20 ? colCharcoalUnder : shadeColor(colCreamUpper, 0.94);
        } else if (h < 0.16 || y < 0.48) {
          c = colCharcoalUnder;
        } else {
          const waveY = 0.08 * Math.sin(z * 0.65);
          if (y < 0.86 + waveY) c = colTerracottaSkirt;
          else if (y < 1.16 + waveY) c = colOchreWave;
          else if (y < 1.38) c = colJadeBelt;
          else c = colCreamUpper;
        }

        mbShell.addVertex(x, y, z, nx, ny, nz, (iu / nU) * 6.0, ((z - zMin) / (zMax - zMin)) * 10.0, aoShade(c, y, ny, 0.0, 0.26, 1.0));
      }
    }

    for (let iz = 0; iz < nZ; iz++) {
      for (let iu = 0; iu < nU; iu++) {
        const pMid = evalPoint(iz + 0.5, iu + 0.5);
        if (isApertureCutout(pMid[0], pMid[1], pMid[2], pMid[4])) continue;
        const a = start + iz * stride + iu;
        const b = a + 1;
        const c = a + stride + 1;
        const d = a + stride;
        if (isOuter) mbShell.addQuad(a, d, c, b);
        else mbShell.addQuad(a, b, c, d);
      }
    }
  }

  // Front nose lower bumper/grille mask (below windshield Y <= 1.26m & route destination crown Y >= 2.52m)
  // Leaves the panoramic front windshield opening Y in [1.26..2.52] 100% clear for glass_windshield_tinted!
  mbShell.addBox(0.0, 0.82, 5.42, 2.28, 0.88, 0.22, colTerracottaSkirt, { groundY: 0.3 });
  mbShell.addBox(0.0, 2.74, 5.18, 2.22, 0.42, 0.36, colCreamUpper, { groundY: 2.4 });
  // Rear engine compartment mask (below rear window Y <= 1.44m & upper header Y >= 2.52m)
  mbShell.addBox(0.0, 0.90, -5.44, 2.34, 1.08, 0.20, colOchreWave, { groundY: 0.3 });
  mbShell.addBox(0.0, 2.74, -5.40, 2.26, 0.42, 0.24, colCreamUpper, { groundY: 2.4 });
}

/**
 * Contoured molded urban transit bus passenger seat with stainless grab handle.
 */
function addTransitBusSeat(mbSeat, mbBar, cx, yFloor, cz, seatCol, frameCol, grabCol) {
  const nU = 8;
  const prof = [
    [0.20, 0.00],
    [0.22, 0.04],
    [0.18, 0.07],
    [-0.14, 0.05],
    [-0.18, 0.12],
    [-0.22, 0.38],
    [-0.25, 0.62],
    [-0.21, 0.65],
    [-0.28, 0.60],
    [-0.24, 0.04],
  ];
  const start = mbSeat.vertexCount;
  const stride = nU + 1;
  const w = 0.43;
  for (let j = 0; j < prof.length; j++) {
    const [dz, dy] = prof[j];
    for (let i = 0; i <= nU; i++) {
      const u = i / nU;
      const lx = (u - 0.5) * w;
      const bolster = 0.025 * Math.pow(Math.abs(u - 0.5) * 2.0, 2.0);
      const px = cx + lx;
      const py = yFloor + 0.36 + dy + (j < 4 ? bolster : 0);
      const pz = cz + dz + (j < 7 ? bolster : 0);
      const [nx, ny, nz] = norm3((u - 0.5) * 0.25, 0.35, j < 8 ? 1 : -1);
      mbSeat.addVertex(px, py, pz, nx, ny, nz, u, j * 0.2, aoShade(seatCol, py, ny, yFloor, 0.20, 1.0));
    }
  }
  for (let j = 0; j < prof.length - 1; j++) {
    for (let i = 0; i < nU; i++) {
      const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
      mbSeat.addQuad(a, b, c, d);
    }
  }
  // Pedestal leg & top yellow grab handle loop
  mbBar.addCylinder(cx, yFloor, cz - 0.04, 0.032, 0.032, 0.38, 6, frameCol, { groundY: yFloor });
  mbBar.addTube(
    [
      [cx - 0.16, yFloor + 1.00, cz - 0.23],
      [cx - 0.14, yFloor + 1.09, cz - 0.24],
      [cx + 0.14, yFloor + 1.09, cz - 0.24],
      [cx + 0.16, yFloor + 1.00, cz - 0.23],
    ],
    0.014,
    5,
    grabCol,
    { groundY: yFloor }
  );
}

/**
 * Curved transparent glass patch for panoramic bus windshield & side windows.
 */
function addGlassPatch(mbGlass, p00, p10, p11, p01, camber, nu, nv, rgba, flip = false) {
  const start = mbGlass.vertexCount;
  const stride = nu + 1;
  const evalP = (u, v) => {
    const bx0 = p00[0] + (p10[0] - p00[0]) * u, by0 = p00[1] + (p10[1] - p00[1]) * u, bz0 = p00[2] + (p10[2] - p00[2]) * u;
    const bx1 = p01[0] + (p11[0] - p01[0]) * u, by1 = p01[1] + (p11[1] - p01[1]) * u, bz1 = p01[2] + (p11[2] - p01[2]) * u;
    const b = Math.sin(u * Math.PI) * (0.7 + 0.3 * Math.sin(v * Math.PI));
    return [bx0 + (bx1 - bx0) * v + camber[0] * b, by0 + (by1 - by0) * v + camber[1] * b, bz0 + (bz1 - bz0) * v + camber[2] * b];
  };
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const p = evalP(u, v);
      const pu1 = evalP(clamp(u + 0.05, 0, 1), v), pu0 = evalP(clamp(u - 0.05, 0, 1), v);
      const pv1 = evalP(u, clamp(v + 0.05, 0, 1)), pv0 = evalP(u, clamp(v - 0.05, 0, 1));
      const ux = pu1[0] - pu0[0], uy = pu1[1] - pu0[1], uz = pu1[2] - pu0[2];
      const vx = pv1[0] - pv0[0], vy = pv1[1] - pv0[1], vz = pv1[2] - pv0[2];
      let [nx, ny, nz] = norm3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      mbGlass.addVertex(p[0], p[1], p[2], nx, ny, nz, u, v, rgba);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
      if (!flip) mbGlass.addQuad(a, b, c, d);
      else mbGlass.addQuad(a, d, c, b);
    }
  }
}

function buildA21() {
  const entry = loadQueueEntry("A21");
  const scene = new GltfSceneBuilder("A21_Ruta380_Bus_Walkable_Interior");

  const matCoachPaint = scene.addMaterial("Carroceria_Ruta380_Calida_A21", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.36,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Acero_Pasamanos_Rines_A21", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.30,
  });
  const matRubber = scene.addMaterial("Llantas_Piso_Antiderrapante_A21", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matSeats = scene.addMaterial("Asientos_Moldeados_Ruta380_A21", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.58,
  });
  const matSmokeGlass = scene.addMaterial("Cristal_Humo_Panoramico_A21", {
    baseColorFactor: [1, 1, 1, 0.36],
    metallicFactor: 0.14,
    roughnessFactor: 0.12,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matGlow = scene.addMaterial("Ruta380_Matriz_LED_Ambar_A21", {
    baseColorFactor: [1, 0.92, 0.72, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [1.0, 0.60, 0.14],
  });

  // Strict Zero-Blue warm Guadalajara Ruta 380 palette!
  const colCreamUpper = hexToLinear("#F3E8D4");
  const colJadeBelt = hexToLinear("#2D6A4F");
  const colOchreWave = hexToLinear("#EE9B27");
  const colTerracottaSkirt = hexToLinear("#D64E24");
  const colCharcoalUnder = hexToLinear("#25211E");
  const colTireRubber = hexToLinear("#1D1B19");
  const colAlloySilver = hexToLinear("#CFC4B6");
  const colDarkSteel = hexToLinear("#332E2A");
  const colGrabYellow = hexToLinear("#FFB732");
  const colSeatTerra = hexToLinear("#CC5229");
  const colSeatOchre = hexToLinear("#E08D28");
  const colFloorGrey = hexToLinear("#38332E");
  const colSmokeGlass = [...hexToLinear("#453A30").slice(0, 3), 0.36];
  const colHeadlightWarm = hexToLinear("#FFE6B8");
  const colLedAmber = hexToLinear("#FF9E1B");
  const colTailCrimson = hexToLinear("#C8281E");

  const mats = { matCoachPaint, matMetal, matRubber, matSeats, matSmokeGlass, matGlow };
  const cols = {
    colCreamUpper,
    colJadeBelt,
    colOchreWave,
    colTerracottaSkirt,
    colCharcoalUnder,
    colTireRubber,
    colAlloySilver,
    colDarkSteel,
  };

  const childNodes = [];

  // =========================================================================
  // 1. chassis_body_curved — Hollow Double-Skinned Curved Ruta 380 Coach Shell,
  //    Recessed Open 4-Leaf Bi-Fold Passenger Doors (-X Curb Side), Roof Thermo-
  //    King A/C Pods, Emergency Escape Hatches, Insect-Arm Mirrors & Chassis!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbShell = grp.addPrimitive(matCoachPaint, "hollow_curved_ruta380_monocoque");
    const mbFittings = grp.addPrimitive(matMetal, "folding_doors_ac_pods_mirrors_and_frame");

    buildHollowCurvedBusShell(mbShell, cols);

    // --- TWO OPEN RECESSED 4-LEAF PNEUMATIC BI-FOLD DOORS ON CURB SIDE (-X = -1.22m) ---
    // Leaves folded cleanly against the front/aft jambs of Front Door [3.52..4.62] & Rear Door [-2.48..-1.38]
    // so players can see & step straight up the stairwells into the walkable center aisle!
    for (const [zA, zB] of [[3.54, 4.60], [-2.46, -1.40]]) {
      for (const [zJamb, dir] of [[zA + 0.08, 1], [zB - 0.08, -1]]) {
        // Folded bi-fold pair projecting inward along X (-1.22 -> -0.92) at the doorway jamb edges
        mbFittings.addBox(-1.08, 1.40, zJamb, 0.28, 2.02, 0.05, colDarkSteel, { groundY: 0.35 });
        mbFittings.addBox(-1.08, 1.40, zJamb + dir * 0.06, 0.28, 2.02, 0.05, colOchreWave, { groundY: 0.35 });
      }
      // Overhead pneumatic door actuator header box
      mbFittings.addBox(-1.12, 2.48, (zA + zB) * 0.5, 0.24, 0.14, zB - zA + 0.16, colDarkSteel, { groundY: 2.3 });
    }

    // Sculpted Flared Wheel-Arch Moldings around all 4 wheel wells
    for (const sgn of [-1, 1]) {
      for (const az of [AXLE_FRONT_Z, AXLE_REAR_Z]) {
        const pts = [];
        for (let k = 0; k <= 16; k++) {
          const a = -0.08 + (Math.PI + 0.16) * (k / 16);
          pts.push([sgn * 1.24, TIRE_RADIUS + 0.02 + 0.58 * Math.sin(a), az + 0.62 * Math.cos(a)]);
        }
        mbFittings.addTube(pts, 0.045, 8, colCharcoalUnder, { groundY: 0.0 });
      }
    }

    // Aerodynamic Rooftop Thermo-King Bus HVAC Unit + 2 Roof Escape Hatches
    mbShell.addSphere(0.0, 3.04, -0.4, 0.92, 0.22, 1.85, 10, 18, colCreamUpper, { groundY: 2.9 });
    for (const fz of [-1.1, -0.4, 0.3]) {
      mbFittings.addRing(0.0, 3.21, fz, 0.18, 0.28, 0.04, 14, colDarkSteel, { groundY: 3.0 });
    }
    for (const hz of [2.4, -3.2]) {
      mbShell.addBox(0.0, 3.01, hz, 0.82, 0.09, 0.82, colOchreWave, { groundY: 2.9 });
    }

    // Iconic Heavy Tubular "Antenna" Transit Wing Mirrors projecting forward of the windshield!
    for (const sgn of [-1, 1]) {
      mbFittings.addTube(
        [
          [sgn * 1.05, 2.38, 5.15],
          [sgn * 1.38, 2.34, 5.56],
          [sgn * 1.42, 1.72, 5.58],
        ],
        0.024,
        7,
        colDarkSteel,
        { groundY: 1.6 }
      );
      mbFittings.addBox(sgn * 1.42, 1.84, 5.54, 0.09, 0.38, 0.20, colCharcoalUnder, { groundY: 1.6 });
    }

    // Underbody Heavy Chassis Rails, Solid Axles & Rear Exhaust Pipe
    addBusLatheX(mbFittings, 0.0, TIRE_RADIUS, AXLE_FRONT_Z, [[0.065, -0.92], [0.065, 0.92]], 12, colDarkSteel, false);
    addBusLatheX(mbFittings, 0.0, TIRE_RADIUS, AXLE_REAR_Z, [[0.075, -0.82], [0.075, 0.82]], 12, colDarkSteel, false);
    mbFittings.addSphere(0.0, TIRE_RADIUS, AXLE_REAR_Z, 0.18, 0.18, 0.20, 8, 12, colDarkSteel, { groundY: 0.3 });
    mbFittings.addTube([[0.72, 0.38, -4.8], [0.76, 0.36, -5.56]], 0.055, 10, colAlloySilver, { groundY: 0.2 });

    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // =========================================================================
  // 2. cabin_interior_seats — Walkable Ribbed Center Aisle (Y=0.82m), Recessed
  //    Doorway Entry Steps, 27 Contoured Molded Passenger Seats, Yellow Grab
  //    Poles & Overhead Straps, Driver Cockpit, Steering Wheel & Coin Farebox!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbFloor = grp.addPrimitive(matRubber, "walkable_center_aisle_and_entry_steps");
    const mbSeats = grp.addPrimitive(matSeats, "molded_ruta380_passenger_and_driver_seats");
    const mbPoles = grp.addPrimitive(matMetal, "yellow_stanchion_poles_cockpit_and_farebox");
    const mbDashGlow = grp.addPrimitive(matGlow, "driver_gauges_and_validator_screen");

    const yDeck = 0.82;

    // Continuous Walkable Ribbed Rubber Bus Floor Deck (with recessed step-wells at both -X curb doors!)
    mbFloor.addBox(0.14, yDeck - 0.04, -0.15, 2.04, 0.08, 10.2, colFloorGrey, { groundY: 0.4 });
    // Yellow safety aisle border strips along the center walkway (`X = ±0.36m`)
    for (const sx of [-0.36, 0.36]) {
      mbPoles.addBox(sx, yDeck + 0.005, -0.4, 0.04, 0.008, 8.8, colGrabYellow, { skipBottom: true });
    }

    // 3 Nonslip Stepped Stairwells at Front Boarding Door [3.54..4.60] & Rear Exit Door [-2.46..-1.40] on -X!
    for (const zDoor of [4.07, -1.93]) {
      for (let st = 0; st < 3; st++) {
        const sy = 0.38 + st * 0.15;
        const sx = -1.12 + st * 0.18;
        mbFloor.addBox(sx, sy, zDoor, 0.22, 0.05, 0.98, colFloorGrey, { groundY: 0.3 });
        mbPoles.addBox(sx - 0.09, sy + 0.025, zDoor, 0.03, 0.015, 0.98, colGrabYellow, { skipBottom: true });
      }
    }

    // --- 27 CONTOURED MOLDED PASSENGER SEATS (Leaving a full 0.72m wide walkable center aisle down X = 0!) ---
    // Driver-left (+X) side: 7 double-seat rows from Z = -4.0 to Z = +2.6 (14 seats)
    const leftRowZs = [-4.0, -2.9, -1.8, -0.7, 0.4, 1.5, 2.6];
    for (let r = 0; r < leftRowZs.length; r++) {
      const rz = leftRowZs[r];
      const cA = r % 2 === 0 ? colSeatTerra : colSeatOchre;
      addTransitBusSeat(mbSeats, mbPoles, 0.62, yDeck, rz, cA, colDarkSteel, colGrabYellow);
      addTransitBusSeat(mbSeats, mbPoles, 1.04, yDeck, rz, colSeatOchre, colDarkSteel, colGrabYellow);
    }
    // Curb-right (-X) side: 4 double-seat rows skipping the rear door [-2.5..-1.3] & front door [3.5..4.7] (8 seats)
    const rightRowZs = [-4.0, -3.0, -0.4, 0.8, 2.0];
    for (let r = 0; r < rightRowZs.length; r++) {
      const rz = rightRowZs[r];
      addTransitBusSeat(mbSeats, mbPoles, -0.62, yDeck, rz, colSeatOchre, colDarkSteel, colGrabYellow);
      addTransitBusSeat(mbSeats, mbPoles, -1.04, yDeck, rz, colSeatTerra, colDarkSteel, colGrabYellow);
    }
    // 3-Seat Rear Center Lounge Row across back wall at Z = -4.85m (making 27 passenger seats!)
    for (const bx of [-0.46, 0.0, 0.46]) {
      addTransitBusSeat(mbSeats, mbPoles, bx, yDeck, -4.85, colSeatTerra, colDarkSteel, colGrabYellow);
    }

    // --- BRIGHT YELLOW VERTICAL STANCHION POLES, OVERHEAD RAILS & HANGING PASSENGER STRAPS! ---
    // Twin overhead grab rails running along X = ±0.42m at Y = 2.54m
    for (const rx of [-0.42, 0.42]) {
      mbPoles.addTube([[rx, 2.54, -4.6], [rx, 2.54, 3.8]], 0.020, 7, colGrabYellow, { groundY: 2.0 });
      // Vertical floor-to-ceiling stanchion poles + hanging grab rings
      for (const pz of [-3.5, -1.2, 1.2, 3.3]) {
        mbPoles.addCylinder(rx, yDeck, pz, 0.020, 0.020, 1.74, 7, colGrabYellow, { groundY: yDeck });
      }
      for (let sz = -4.0; sz <= 3.2; sz += 0.90) {
        mbPoles.addCylinder(rx, 2.34, sz, 0.008, 0.008, 0.20, 5, colDarkSteel, { groundY: 2.2 });
        mbPoles.addRing(rx, 2.24, sz, 0.035, 0.050, 0.02, 8, colSeatTerra, { groundY: 2.2 });
      }
    }

    // --- DRIVER'S COCKPIT (+X = +0.68, Z = +4.15), TILTED BUS STEERING WHEEL & COIN/CARD FAREBOX! ---
    addTransitBusSeat(mbSeats, mbPoles, 0.68, yDeck + 0.08, 4.05, colCharcoalUnder, colDarkSteel, colDarkSteel);
    // Wrap-around curved driver dashboard
    mbFloor.addTube([[-0.15, 1.48, 4.95], [0.55, 1.54, 5.08], [1.10, 1.48, 4.88]], 0.20, 10, colCharcoalUnder, {
      groundY: 1.0,
    });
    mbDashGlow.addBox(0.68, 1.66, 4.92, 0.42, 0.14, 0.03, colLedAmber, { aoStrength: 0.02 });

    // Large Heavy-Duty Bus Steering Column & Nearly-Horizontal 3-Spoke Steering Wheel (`X = +0.68, Z = +4.58`)
    mbPoles.addTube([[0.68, 0.90, 4.85], [0.68, 1.62, 4.58]], 0.042, 8, colDarkSteel, { groundY: 0.9 });
    const swPts = [];
    for (let k = 0; k <= 24; k++) {
      const a = (TAU * k) / 24;
      swPts.push([0.68 + 0.24 * Math.cos(a), 1.64 + 0.08 * Math.sin(a), 4.56 + 0.22 * Math.sin(a)]);
    }
    mbPoles.addTube(swPts, 0.020, 7, colCharcoalUnder, { groundY: 1.5 });
    for (const sa of [0.3, 2.8, 4.7]) {
      mbPoles.addTube(
        [[0.68, 1.63, 4.56], [0.68 + 0.23 * Math.cos(sa), 1.64 + 0.075 * Math.sin(sa), 4.56 + 0.21 * Math.sin(sa)]],
        0.014, 5, colDarkSteel, { groundY: 1.5 }
      );
    }

    // Iconic Guadalajara Stainless Coin Farebox & Mi Movilidad Validator Pedestal (`X = -0.22, Z = +4.25`)
    mbPoles.addCylinder(-0.22, yDeck, 4.25, 0.07, 0.06, 0.85, 10, colAlloySilver, { groundY: yDeck });
    mbPoles.addBox(-0.22, yDeck + 1.02, 4.25, 0.26, 0.38, 0.26, colJadeBelt, { groundY: yDeck });
    mbDashGlow.addBox(-0.22, yDeck + 1.08, 4.11, 0.16, 0.14, 0.02, colGrabYellow, { aoStrength: 0.02 });

    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // =========================================================================
  // 3. glass_windshield_tinted — Curved Panoramic Front Windshield, Rear Glass,
  //    & 11 Warm-Smoked Panoramic Side Passenger Windows (Zero-Blue!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matSmokeGlass, "panoramic_ruta380_windshield_and_windows");

    // Curved Raked Panoramic Front Windshield (`Z = 5.44 -> 5.10, Y = 1.24 -> 2.54`)
    addGlassPatch(
      mbGlass,
      [-1.12, 1.24, 5.38],
      [1.12, 1.24, 5.38],
      [1.06, 2.54, 5.06],
      [-1.06, 2.54, 5.06],
      [0.0, 0.02, 0.14],
      20, 12,
      colSmokeGlass,
      true
    );
    // Rear Cabin Window (`Z = -5.45, Y = 1.44 .. 2.52`)
    addGlassPatch(
      mbGlass,
      [-1.08, 1.44, -5.44],
      [1.08, 1.44, -5.44],
      [1.04, 2.52, -5.38],
      [-1.04, 2.52, -5.38],
      [0.0, 0.01, -0.06],
      14, 8,
      colSmokeGlass,
      false
    );

    // Panoramic Side Windows along +X (6 bays) & -X (4 bays between the 2 open folding doorways!)
    for (let b = 0; b < 6; b++) {
      const z0 = -4.69 + b * 1.56;
      const z1 = z0 + 1.24;
      // Driver-left (+X) window bay
      addGlassPatch(
        mbGlass,
        [1.24, 1.40, z0], [1.24, 1.40, z1], [1.16, 2.46, z1], [1.16, 2.46, z0],
        [0.03, 0.0, 0.0], 8, 6, colSmokeGlass, false
      );
      // Curb-right (-X) window bay (skipping rear door b=1..2 overlap and front door b=5!)
      const midZ = (z0 + z1) * 0.5;
      if ((midZ > -2.65 && midZ < -1.20) || midZ > 3.30) continue;
      addGlassPatch(
        mbGlass,
        [-1.24, 1.40, z0], [-1.24, 1.40, z1], [-1.16, 2.46, z1], [-1.16, 2.46, z0],
        [-0.03, 0.0, 0.0], 8, 6, colSmokeGlass, true
      );
    }

    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. wheel_fl, wheel_fr, wheel_rl, wheel_rr — 4 Heavy 22.5" Commercial
  //       Bus Wheels (Steer Front + Dual-Tire Rear) Grounded at Y = 0.0000m!
  // =========================================================================
  childNodes.push(buildBusWheelNode(scene, "wheel_fl", 1.06, AXLE_FRONT_Z, 1, false, mats, cols));
  childNodes.push(buildBusWheelNode(scene, "wheel_fr", -1.06, AXLE_FRONT_Z, -1, false, mats, cols));
  childNodes.push(buildBusWheelNode(scene, "wheel_rl", 0.94, AXLE_REAR_Z, 1, true, mats, cols));
  childNodes.push(buildBusWheelNode(scene, "wheel_rr", -0.94, AXLE_REAR_Z, -1, true, mats, cols));

  // =========================================================================
  // 8. lights_head_tail — Illuminated Amber Matrix LED "380" Route Header Box,
  //    Recessed Quad Projector Headlamps, Rooftop Clearance Markers, Interior
  //    Warm Ceiling Strips, & Triple-Round Rear LED Bus Taillights!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbBezel = grp.addPrimitive(matMetal, "headlamp_and_destination_bezels");
    const mbGlow = grp.addPrimitive(matGlow, "ruta380_led_header_headlights_taillights");

    // --- FRONT ILLUMINATED AMBER LED ROUTE HEADER BOX ("380 · PERIFÉRICO", Z = +5.28, Y = 2.72m) ---
    mbBezel.addBox(0.0, 2.72, 5.26, 1.68, 0.28, 0.08, colCharcoalUnder, { groundY: 2.5 });
    // Procedural 7-segment 3D glowing amber LED digits "3 8 0" on the route board!
    const addDigit7Seg = (cx, yMid, zFace, segsOn) => {
      // segs: 0=top, 1=mid, 2=bot, 3=topL, 4=botL, 5=topR, 6=botR
      const defs = [
        [0, 0.08, 0.11, 0.024],
        [0, 0.00, 0.11, 0.024],
        [0, -0.08, 0.11, 0.024],
        [-0.048, 0.04, 0.024, 0.075],
        [-0.048, -0.04, 0.024, 0.075],
        [0.048, 0.04, 0.024, 0.075],
        [0.048, -0.04, 0.024, 0.075],
      ];
      for (const sIdx of segsOn) {
        const [dx, dy, sw, sh] = defs[sIdx];
        mbGlow.addBox(cx + dx, yMid + dy, zFace, sw, sh, 0.02, colLedAmber, { aoStrength: 0.01 });
      }
    };
    // "3" (0,1,2,5,6), "8" (0,1,2,3,4,5,6), "0" (0,2,3,4,5,6)
    addDigit7Seg(-0.62, 2.72, 5.31, [0, 1, 2, 5, 6]);
    addDigit7Seg(-0.46, 2.72, 5.31, [0, 1, 2, 3, 4, 5, 6]);
    addDigit7Seg(-0.30, 2.72, 5.31, [0, 2, 3, 4, 5, 6]);
    // Destination text matrix bars ("PERIFÉRICO") alongside "380"
    mbGlow.addBox(0.28, 2.75, 5.31, 0.84, 0.06, 0.02, colGrabYellow, { aoStrength: 0.01 });
    mbGlow.addBox(0.22, 2.66, 5.31, 0.72, 0.04, 0.02, colLedAmber, { aoStrength: 0.01 });

    // Rear "380" LED Route Box + High Brake Strip (Z = -5.49)
    mbBezel.addBox(0.0, 2.72, -5.48, 0.76, 0.24, 0.06, colCharcoalUnder, { groundY: 2.5 });
    mbGlow.addBox(0.0, 2.72, -5.52, 0.62, 0.14, 0.02, colLedAmber, { aoStrength: 0.01 });

    // Recessed Twin-Round Warm Projector Headlamps, Amber Turn Signals & Rear Triple Round LED Taillights!
    for (const sgn of [-1, 1]) {
      mbBezel.addBox(sgn * 0.88, 0.88, 5.48, 0.44, 0.22, 0.08, colCharcoalUnder, { groundY: 0.6 });
      mbGlow.addSphere(sgn * 0.79, 0.88, 5.52, 0.065, 0.065, 0.03, 8, 10, colHeadlightWarm, { aoStrength: 0.01 });
      mbGlow.addSphere(sgn * 0.94, 0.88, 5.51, 0.060, 0.060, 0.03, 8, 10, colHeadlightWarm, { aoStrength: 0.01 });
      mbGlow.addSphere(sgn * 1.07, 0.88, 5.49, 0.045, 0.045, 0.03, 7, 8, colLedAmber, { aoStrength: 0.01 });

      // Rear vertical triple-round transit taillights (Z = -5.52)
      mbBezel.addBox(sgn * 0.98, 1.02, -5.50, 0.20, 0.56, 0.06, colCharcoalUnder, { groundY: 0.7 });
      mbGlow.addSphere(sgn * 0.98, 1.18, -5.54, 0.062, 0.062, 0.025, 8, 10, colTailCrimson, { aoStrength: 0.01 });
      mbGlow.addSphere(sgn * 0.98, 1.02, -5.54, 0.062, 0.062, 0.025, 8, 10, colLedAmber, { aoStrength: 0.01 });
      mbGlow.addSphere(sgn * 0.98, 0.86, -5.54, 0.062, 0.062, 0.025, 8, 10, colTailCrimson, { aoStrength: 0.01 });

      // Rooftop front & rear amber clearance marker LEDs + side amber turn repeaters
      mbGlow.addSphere(sgn * 0.96, 2.86, 5.12, 0.035, 0.025, 0.035, 6, 8, colLedAmber, { aoStrength: 0.01 });
      mbGlow.addSphere(sgn * 0.98, 2.88, -5.36, 0.035, 0.025, 0.035, 6, 8, colTailCrimson, { aoStrength: 0.01 });
    }

    // Interior Warm-Amber Passenger Ceiling Light Strips illuminating the walkable aisle!
    for (const lx of [-0.55, 0.55]) {
      mbGlow.addBox(lx, 2.78, -0.3, 0.10, 0.03, 8.6, colHeadlightWarm, { aoStrength: 0.01 });
    }

    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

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
    builderScript: "build_A21.mjs",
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

buildA21();
