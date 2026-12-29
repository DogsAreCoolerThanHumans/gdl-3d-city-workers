#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Landmark Builder:
 *   L151 — Parque Metropolitano — Torres Rojas & Bike Plaza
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
const OUT_GLB = path.join(__dirname, "L151_parque_metropolitano_torres_rojas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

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

function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.6));
  const dir = ny < -0.25 ? 0.67 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.24, 1.06));
}

function makeRng(seed) {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Shared-vertex horizontal plaza brick/paver/jogging-track grid.
 */
function addPlazaSurfaceGrid(mb, opts) {
  const { x0, x1, z0, z1, nx, nz, yBase, colFn, tileSize = 0.90, groundY = 0.0 } = opts;
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const start = mb.vertexCount;
  const stride = nx + 1;

  for (let j = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx;
      const mx = ((x % tileSize) + tileSize) % tileSize;
      const mz = ((z % tileSize) + tileSize) % tileSize;
      const groove = mx < 0.045 || mx > tileSize - 0.045 || mz < 0.045 || mz > tileSize - 0.045;
      const [c, bumpY] = colFn(x, z, i, j);
      const y = Math.max(0.0, yBase + bumpY - (groove ? 0.005 : 0.0));
      mb.addVertex(x, y, z, 0, 1, 0, x * 0.5, z * 0.5, aoShade(c, y, 1.0, groundY, 0.22, groove ? 0.85 : 1.0));
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
      mb.addQuad(a, d, c, b);
    }
  }
}

/**
 * Shared-vertex brick/louver pavilion wall relief with clean aperture cutouts.
 */
function addPavilionBrickGrid(mb, opts) {
  const { origin, uAxis, nAxis, u0, u1, y0, y1, nu, ny, rgba, openings = [], groundY = 0.16 } = opts;
  const du = (u1 - u0) / nu;
  const dy = (y1 - y0) / ny;
  const start = mb.vertexCount;
  const stride = nu + 1;

  const reliefAt = (u, y) => {
    const cy = ((y - y0) % 0.36 + 0.36) % 0.36;
    const row = Math.floor((y - y0) / 0.36);
    const cu = ((u - u0 + (row % 2) * 0.42) % 0.84 + 0.84) % 0.84;
    const g = (cy < 0.045 || cu < 0.045) ? -0.032 : 0.0;
    const fin = (((u - u0) % 1.80 + 1.80) % 1.80) < 0.18 ? 0.085 : 0.0;
    return g + fin;
  };

  for (let j = 0; j <= ny; j++) {
    const y = y0 + j * dy;
    for (let i = 0; i <= nu; i++) {
      const u = u0 + i * du;
      const w = reliefAt(u, y);
      const dwdu = (reliefAt(u + 0.03, y) - reliefAt(u - 0.03, y)) / 0.06;
      const dwdy = (reliefAt(u, y + 0.03) - reliefAt(u, y - 0.03)) / 0.06;
      const px = origin[0] + uAxis[0] * u + nAxis[0] * w;
      const py = origin[1] + y + nAxis[1] * w;
      const pz = origin[2] + uAxis[2] * u + nAxis[2] * w;
      const [vnx, vny, vnz] = norm3(nAxis[0] - uAxis[0] * dwdu, nAxis[1] - dwdy, nAxis[2] - uAxis[2] * dwdu);
      mb.addVertex(px, py, pz, vnx, vny, vnz, u * 0.5, py * 0.5, aoShade(rgba, py, vny, groundY, 0.34, w < 0 ? 0.82 : 1.02));
    }
  }
  for (let j = 0; j < ny; j++) {
    const yc = y0 + (j + 0.5) * dy;
    for (let i = 0; i < nu; i++) {
      const uc = u0 + (i + 0.5) * du;
      let skip = false;
      for (const op of openings) {
        if (uc > op.uMin && uc < op.uMax && yc > op.yMin && yc < op.yMax) {
          skip = true;
          break;
        }
      }
      if (skip) continue;
      const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
      mb.addQuad(a, b, c, d);
    }
  }
}

/**
 * Shared-vertex organic bark trunk/limb & lush park tree canopy cloud.
 */
function addBarkLimb(mb, pts, r0, r1, nSeg, rgba, groundY = 0.16) {
  const rings = [];
  for (let k = 0; k < pts.length; k++) {
    const t = k / (pts.length - 1);
    const rad = Math.max(0.02, r0 + (r1 - r0) * Math.pow(t, 0.82));
    const p = pts[k];
    const prev = pts[Math.max(0, k - 1)], next = pts[Math.min(pts.length - 1, k + 1)];
    const tang = norm3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]);
    const up = Math.abs(tang[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    const side = norm3(...cross3(tang[0], tang[1], tang[2], up[0], up[1], up[2]));
    const bin = norm3(...cross3(side[0], side[1], side[2], tang[0], tang[1], tang[2]));
    const start = mb.vertexCount;
    rings.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg, ca = Math.cos(a), sa = Math.sin(a);
      const nx = side[0] * ca + bin[0] * sa, ny = side[1] * ca + bin[1] * sa, nz = side[2] * ca + bin[2] * sa;
      const y = Math.max(0.01, p[1] + ny * rad);
      mb.addVertex(p[0] + nx * rad, y, p[2] + nz * rad, nx, ny, nz, i / nSeg, k * 0.3, aoShade(rgba, y, ny, groundY, 0.32, 1.0));
    }
  }
  for (let k = 0; k < rings.length - 1; k++) {
    const a0 = rings[k], b0 = rings[k + 1];
    for (let i = 0; i < nSeg; i++) mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
  }
}

function addCanopyCloud(mb, cx, cy, cz, rx, ry, rz, nLat, nLon, topCol, deepCol, seed) {
  const start = mb.vertexCount;
  for (let j = 0; j <= nLat; j++) {
    const v = j / nLat, phi = v * Math.PI, sp = Math.sin(phi), cp = Math.cos(phi);
    for (let i = 0; i <= nLon; i++) {
      const u = i / nLon, th = u * TAU;
      const tuft = 1.0 + sp * (0.12 * Math.sin(th * 5 + seed) * Math.cos(phi * 3) + 0.07 * Math.cos(th * 7 - phi * 4));
      const nx = sp * Math.cos(th), ny = cp, nz = sp * Math.sin(th);
      const x = cx + rx * tuft * nx, y = cy + ry * tuft * ny, z = cz + rz * tuft * nz;
      const sunT = clamp(0.5 + 0.5 * ny, 0, 1);
      const c = [
        deepCol[0] + (topCol[0] - deepCol[0]) * sunT,
        deepCol[1] + (topCol[1] - deepCol[1]) * sunT,
        deepCol[2] + (topCol[2] - deepCol[2]) * sunT,
        1.0,
      ];
      mb.addVertex(x, y, z, nx, ny, nz, u * 2, v * 2, aoShade(c, y, ny, 1.5, 0.20, tuft < 0.98 ? 0.85 : 1.03));
    }
  }
  const stride = nLon + 1;
  for (let j = 0; j < nLat; j++) {
    for (let i = 0; i < nLon; i++) {
      const a = start + j * stride + i, b = a + 1, c = a + stride, d = c + 1;
      if (j === 0) mb.addTriangle(a, d, c);
      else if (j === nLat - 1) mb.addTriangle(a, b, c);
      else mb.addQuad(a, b, d, c);
    }
  }
}

function addParkTree(mbBark, mbCanopy, cx, y0, cz, height, spreadR, barkCol, topCol, deepCol, seed) {
  const rand = makeRng(seed);
  const forkY = y0 + height * 0.38;
  const leanX = (rand() - 0.5) * 0.36, leanZ = (rand() - 0.5) * 0.36;
  const tPts = [[cx, y0, cz], [cx + leanX * 0.4, y0 + (forkY - y0) * 0.5, cz + leanZ * 0.4], [cx + leanX, forkY, cz + leanZ]];
  addBarkLimb(mbBark, tPts, 0.30, 0.18, 10, barkCol, y0);
  const fp = tPts[2];
  for (let b = 0; b < 5; b++) {
    const ba = (TAU * b) / 5 + rand() * 0.35;
    const reach = spreadR * (0.72 + 0.26 * rand());
    const end = [fp[0] + Math.cos(ba) * reach, fp[1] + height * (0.28 + 0.14 * rand()), fp[2] + Math.sin(ba) * reach];
    const mid = [(fp[0] + end[0]) * 0.5, (fp[1] + end[1]) * 0.5 + 0.22, (fp[2] + end[2]) * 0.5];
    addBarkLimb(mbBark, [fp, mid, end], 0.14, 0.05, 7, barkCol, y0);
    const lr = spreadR * (0.38 + 0.08 * rand());
    addCanopyCloud(mbCanopy, end[0], end[1] + 0.18, end[2], lr * 1.14, lr * 0.70, lr * 1.10, 10, 14, topCol, deepCol, seed + b * 3.3);
    addCanopyCloud(mbCanopy, mid[0], mid[1] + 0.35, mid[2], lr * 0.94, lr * 0.60, lr * 0.94, 9, 12, topCol, deepCol, seed + b * 5.9);
  }
  addCanopyCloud(mbCanopy, fp[0], y0 + height - spreadR * 0.34, fp[2], spreadR * 0.58, spreadR * 0.40, spreadR * 0.56, 11, 15, shadeColor(topCol, 1.04), deepCol, seed + 31.0);
}

/**
 * Sculpted 3D parked/display bicycle (tubular diamond frame, 2 wheels, handlebars & saddle).
 */
function addBicycleProp(mbSteel, cx, y0, cz, yaw, frameCol, tireCol) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

  const rW = 0.33;
  for (const wzOff of [-0.52, 0.52]) {
    const ringPts = [];
    for (let k = 0; k <= 16; k++) {
      const a = (TAU * k) / 16;
      ringPts.push(xf(0, rW + rW * Math.sin(a), wzOff + rW * Math.cos(a)));
    }
    mbSteel.addTube(ringPts, 0.024, 6, tireCol, { groundY: y0 });
  }
  // Diamond frame + fork + handlebars
  const pRear = xf(0, rW, -0.52);
  const pBB = xf(0, 0.28, -0.05);
  const pSeat = xf(0, 0.78, -0.18);
  const pHead = xf(0, 0.76, 0.36);
  const pFront = xf(0, rW, 0.52);
  mbSteel.addTube([pRear, pBB, pSeat, pRear], 0.018, 5, frameCol, { groundY: y0 });
  mbSteel.addTube([pBB, pHead, pSeat], 0.018, 5, frameCol, { groundY: y0 });
  mbSteel.addTube([pFront, pHead, xf(0, 0.94, 0.32)], 0.018, 5, frameCol, { groundY: y0 });
  mbSteel.addTube([xf(-0.22, 0.95, 0.30), xf(0, 0.94, 0.32), xf(0.22, 0.95, 0.30)], 0.015, 5, tireCol, { groundY: y0 });
  mbSteel.addBox(...xf(0, 0.84, -0.20), 0.12, 0.05, 0.24, tireCol, { yaw, groundY: y0 });
}

function buildL151() {
  const entry = loadQueueEntry("L151");
  const scene = new GltfSceneBuilder("L151_Parque_Metropolitano_Torres_Rojas");

  const matRedSteel = scene.addMaterial("Acero_Torres_Rojas_L151", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.58,
    roughnessFactor: 0.36,
  });
  const matBrickStone = scene.addMaterial("Ladrillo_Cantera_Plaza_L151", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.85,
  });
  const matTimber = scene.addMaterial("Parota_Cubierta_Bancas_L151", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.66,
    doubleSided: true,
  });
  const matDarkMetal = scene.addMaterial("Cicloestacion_Acero_L151", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.34,
  });
  const matBotanical = scene.addMaterial("Bosque_Parque_Metropolitano_L151", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
  });
  const matGlow = scene.addMaterial("Uplights_OLED_Ambar_L151", {
    baseColorFactor: [1, 0.92, 0.74, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [1.0, 0.62, 0.18],
  });

  // Strict Zero-Blue warm Parque Metropolitano palette
  const colTorreRed = hexToLinear("#CF2E1E");
  const colTorreDeepRed = hexToLinear("#9C1F14");
  const colAccentOrange = hexToLinear("#FF6B00");
  const colAsphalt = hexToLinear("#292522");
  const colLaneCream = hexToLinear("#F2E6D0");
  const colPlazaBrick = hexToLinear("#B6573B");
  const colPlazaStone = hexToLinear("#E3D5C0");
  const colCicloviaOchre = hexToLinear("#C96B33");
  const colJogTrack = hexToLinear("#93422B");
  const colParkLawn = hexToLinear("#38723C");
  const colPavilionBrick = hexToLinear("#A64A32");
  const colTerrazzo = hexToLinear("#EAE0CE");
  const colParota = hexToLinear("#744425");
  const colCanopyTop = hexToLinear("#DFD2BE");
  const colCharcoalSteel = hexToLinear("#272320");
  const colBark = hexToLinear("#553D2C");
  const colJacarandaTop = hexToLinear("#BC6CAE"); // R > B, Zero-Blue warm orchid-violet!
  const colJacarandaDeep = hexToLinear("#86427A");
  const colPrimaveraTop = hexToLinear("#FFB732");
  const colPrimaveraDeep = hexToLinear("#D68012");
  const colPineTop = hexToLinear("#3E7F43");
  const colPineDeep = hexToLinear("#235232");
  const colAmberGlow = hexToLinear("#FFB74D");

  const childNodes = [];

  // =========================================================================
  // 1. primary_structure — Iconic Twin 25m Sculpted Crimson-Red Steel Landmark
  //    Towers ("Las Torres Rojas" at X = -8.6 and +8.6, Z = 12.2) + Soaring
  //    Overhead Gateway Cross-Girders + Brick/Parota Bike-Hub Pavilion Walls!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_structure");
    const mbTowers = grp.addPrimitive(matRedSteel, "twin_sculpted_crimson_torres_rojas");
    const mbPavWalls = grp.addPrimitive(matBrickStone, "bike_hub_pavilion_brick_walls");

    // --- TWIN MONUMENTAL TORRES ROJAS (X = -8.6 and X = +8.6, Z = 12.2, Height = 25.4m!) ---
    // Note: Central span between towers X in [-6.8, +6.8] is 13.6m wide and 18.5m clear height!
    for (const tx of [-8.6, 8.6]) {
      const tz = 12.2;
      // Stepped concrete & steel anchor plinth (Y = 0.16 .. 0.90m)
      mbPavWalls.addBox(tx, 0.16 + 0.36, tz, 3.6, 0.72, 3.6, colPlazaStone, { groundY: 0.16 });

      // 4 Tapered Crimson Box-Girder Steel Corner Legs rising from Y = 0.85m to Y = 25.2m!
      const legCorners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const nTiers = 9;
      for (const [sx, sz] of legCorners) {
        const legPts = [];
        for (let k = 0; k <= nTiers; k++) {
          const frac = k / nTiers;
          const spread = 1.25 - 0.38 * frac;
          legPts.push([tx + sx * spread, 0.85 + 24.35 * frac, tz + sz * spread]);
        }
        mbTowers.addTube(legPts, 0.24, 10, colTorreRed, { groundY: 0.8 });
      }

      // 9 Tiers of Horizontal Ring Girders & Sculpted X-Brace Diagonal Steel Trusses on all 4 tower faces!
      for (let k = 0; k < nTiers; k++) {
        const f0 = k / nTiers, f1 = (k + 1) / nTiers;
        const y0 = 0.85 + 24.35 * f0, y1 = 0.85 + 24.35 * f1;
        const s0 = 1.25 - 0.38 * f0, s1 = 1.25 - 0.38 * f1;

        for (let side = 0; side < 4; side++) {
          const [ax, az] = legCorners[side];
          const [bx, bz] = legCorners[(side + 1) % 4];
          const p00 = [tx + ax * s0, y0, tz + az * s0];
          const p10 = [tx + bx * s0, y0, tz + bz * s0];
          const p11 = [tx + bx * s1, y1, tz + bz * s1];
          const p01 = [tx + ax * s1, y1, tz + az * s1];
          // Horizontal collar beam
          mbTowers.addTube([p01, p11], 0.14, 8, colTorreRed, { groundY: y0 });
          // X-bracing diagonals
          mbTowers.addTube([p00, p11], 0.095, 7, colTorreDeepRed, { groundY: y0 });
          mbTowers.addTube([p10, p01], 0.095, 7, colTorreDeepRed, { groundY: y0 });
        }
      }

      // Sculptural Crimson Crown Fin Blades & Beacon Spire atop each Torre Roja (Y = 23.5 .. 26.8m)
      mbTowers.addBox(tx, 24.6, tz, 2.35, 1.45, 0.32, colTorreRed, { groundY: 23.0 });
      mbTowers.addBox(tx, 24.6, tz, 0.32, 1.45, 2.35, colTorreRed, { groundY: 23.0 });
      mbTowers.addCylinder(tx, 25.2, tz, 0.14, 0.04, 1.85, 10, colAccentOrange, { groundY: 25.0 });
    }

    // High Monumental Crimson Gateway Cross-Truss Spanning Between the Twin Torres Rojas at Y = 18.2..20.4m!
    for (const yBeam of [18.2, 20.2]) {
      for (const dz of [-0.85, 0.85]) {
        mbTowers.addTube([[-8.6, yBeam, 12.2 + dz], [8.6, yBeam, 12.2 + dz]], 0.18, 8, colTorreRed, { groundY: 18.0 });
      }
    }
    for (let b = -4; b < 4; b++) {
      const xA = b * 1.9, xB = (b + 1) * 1.9;
      mbTowers.addTube([[xA, 18.2, 13.05], [xB, 20.2, 13.05]], 0.10, 6, colTorreDeepRed, { groundY: 18.0 });
      mbTowers.addTube([[xA, 20.2, 11.35], [xB, 18.2, 11.35]], 0.10, 6, colTorreDeepRed, { groundY: 18.0 });
    }

    // --- CYCLIST HUB & PARK VISITOR PAVILION MASONRY SHELL (`X in [-13.5..13.5], Z in [-10.0..+8.0], Y = 0.16..5.8m`) ---
    // +Z Front Wall right at Z = +8.0m with wide-open central cutout X in [-2.55, +2.55] x Y in [0.10, 4.45]!
    addPavilionBrickGrid(mbPavWalls, {
      origin: [0, 0, 8.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: -13.5, u1: 13.5, y0: 0.16, y1: 5.75, nu: 90, ny: 24,
      rgba: colPavilionBrick,
      openings: [
        { uMin: -2.55, uMax: 2.55, yMin: 0.10, yMax: 4.45 }, // entrance_main 100% OPEN!
        { uMin: -10.5, uMax: -5.0, yMin: 1.15, yMax: 4.20 }, // West café open terrace window
        { uMin: 5.0, uMax: 10.5, yMin: 1.15, yMax: 4.20 },   // East bike-shop showcase opening
      ],
      groundY: 0.16,
    });
    // -Z Rear Pavilion Wall (`Z = -10.0`, `18.0m` behind `entrance_main`!)
    addPavilionBrickGrid(mbPavWalls, {
      origin: [0, 0, -10.0], uAxis: [-1, 0, 0], nAxis: [0, 0, -1],
      u0: -13.5, u1: 13.5, y0: 0.16, y1: 5.75, nu: 84, ny: 22,
      rgba: colPavilionBrick, groundY: 0.16,
    });
    // -X West & +X East Pavilion End Walls (`X = ±13.5, Z = -10.0 .. +8.0`)
    addPavilionBrickGrid(mbPavWalls, {
      origin: [-13.5, 0, 0], uAxis: [0, 0, 1], nAxis: [-1, 0, 0],
      u0: -10.0, u1: 8.0, y0: 0.16, y1: 5.75, nu: 60, ny: 22,
      rgba: colPavilionBrick, groundY: 0.16,
    });
    addPavilionBrickGrid(mbPavWalls, {
      origin: [13.5, 0, 0], uAxis: [0, 0, -1], nAxis: [1, 0, 0],
      u0: -8.0, u1: 10.0, y0: 0.16, y1: 5.75, nu: 60, ny: 22,
      rgba: colPavilionBrick, groundY: 0.16,
    });

    childNodes.push(scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main — Open Walkable +Z Bike-Hub Pavilion Portal at EXACT (0.0, 8.0)
  //    Clear opening: X in [-2.25, +2.25] (4.50m > 2.8m), Y in [0.16, 4.35] (4.19m > 3.4m)
  //    ZERO wall polygons blocking the opening, leading 18m deep into the Pavilion!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbPortalRed = grp.addPrimitive(matRedSteel, "entrance_main_crimson_steel_frame");
    const mbPortalWood = grp.addPrimitive(matTimber, "entrance_main_open_parota_doors");

    const ez = 8.0;
    for (const sgn of [-1, 1]) {
      // Sculpted crimson I-beam portal columns at X = ±2.45m
      mbPortalRed.addBox(sgn * 2.45, 0.16 + 2.20, ez + 0.18, 0.34, 4.40, 0.68, colTorreRed, { groundY: 0.16 });
      // Bi-fold parota & steel doors folded 90 deg OPEN inward at X = ±2.18m (leaves 4.24m clear opening!)
      mbPortalWood.addBox(sgn * 2.18, 0.16 + 1.95, ez - 0.85, 0.08, 3.90, 1.55, colParota, { groundY: 0.16 });
    }
    // Cantilevered Crimson & Parota Portal Header Beam STRICTLY ABOVE Y = 4.38m!
    mbPortalRed.addBox(0.0, 4.56, ez + 0.65, 5.80, 0.34, 1.65, colTorreRed, { groundY: 4.3 });
    mbPortalWood.addBox(0.0, 4.39, ez + 0.65, 5.40, 0.05, 1.50, colParota, { groundY: 4.3 });

    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. walkable_floor_slab — Av. Beethoven Asphalt Roadway (Y=0.000m), Raised
  //    0.160m Brick & Cantera Bike Plaza, ADA Ramps, Terracotta Ciclovía &
  //    Jogging Track Loop, & Seamless 18m-Deep Pavilion Terrazzo Floor!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const mbRoad = grp.addPrimitive(matDarkMetal, "av_beethoven_asphalt_000m");
    const mbPlaza = grp.addPrimitive(matBrickStone, "bike_plaza_ciclovia_and_pavilion_floor");

    // Front approach roadway at Y = 0.0000m (`Z = 23.0 .. 27.5, X in [-30..30]`, exact minY = 0.0000m!)
    addPlazaSurfaceGrid(mbRoad, {
      x0: -30.0, x1: 30.0, z0: 22.95, z1: 27.5,
      nx: 48, nz: 6, yBase: 0.004,
      colFn: () => [colAsphalt, 0.0],
      tileSize: 2.5,
    });
    mbRoad.addFlatQuad([-30.0, 0.0, 23.05], [30.0, 0.0, 23.05], [30.0, 0.0, -18.0], [-30.0, 0.0, -18.0], colAsphalt, {
      groundY: 0.0,
    });
    for (let x = -25.0; x <= 25.0; x += 4.2) {
      mbPlaza.addBox(x, 0.015, 25.2, 2.0, 0.008, 0.15, colLaneCream, { skipBottom: true });
    }

    // Raised 0.160m Parque Metropolitano Plaza, Ciclovía Bike Loop, Jogging Track & Lawn Berms!
    // Notice: Central +Z processional plaza X in [-14..+14], Z in [8..23] is 100% flat walkable 0.160m pavers!
    addPlazaSurfaceGrid(mbPlaza, {
      x0: -30.0, x1: 30.0, z0: -18.0, z1: 23.0,
      nx: 88, nz: 60, yBase: 0.160,
      tileSize: 0.95,
      colFn: (x, z) => {
        // Inside Pavilion (`X in [-13.5..13.5], Z in [-10..8]`): polished warm terrazzo
        if (Math.abs(x) <= 13.6 && z >= -10.1 && z <= 8.05) {
          return [colTerrazzo, 0.004];
        }
        // Outer lateral & rear landscaped park lawn berms (`|X| > 21.5` or `Z < -14.2`, outside ciclovía!)
        if (Math.abs(x) > 21.5 || z < -14.2) {
          const berm = 0.32 * Math.sin(clamp((Math.abs(x) - 21.5) / 8.0, 0, 1) * Math.PI);
          return [colParkLawn, Math.max(0, berm)];
        }
        // Dedicated Ciclovía & Jogging Loop (`|X| in [16.5..21.5]` or `Z in [-14.2..-11.2]`)
        if (Math.abs(x) > 16.5 || z < -11.2) {
          const isJog = Math.abs(x) > 19.2 || z < -12.8;
          return [isJog ? colJogTrack : colCicloviaOchre, 0.002];
        }
        // Central Torres Rojas Brick-and-Cantera Geometric Plaza!
        const band = (Math.floor(Math.abs(x) / 1.9) + Math.floor(Math.abs(z) / 1.9)) % 3 === 0;
        return [band ? colPlazaBrick : colPlazaStone, 0.0];
      },
    });

    // Beveled front curb + 3 Wide Flared Cyclist & ADA Wheelchair Ramps along Z = 23.0 (X = -18, 0, +18!)
    const curbProf = [[0, 0], [0.08, 0], [0.08, 0.12], [0.03, 0.165], [-0.20, 0.165], [-0.20, 0]];
    mbPlaza.addCorniceProfile(0.0, 0.0, 23.0, 60.0, 0.20, curbProf, colPlazaStone, { yaw: 0.0, groundY: 0.0 });
    for (const rx of [-18.0, 0.0, 18.0]) {
      mbPlaza.addFlatQuad(
        [rx - 2.0, 0.164, 21.3],
        [rx - 2.3, 0.010, 23.08],
        [rx + 2.3, 0.010, 23.08],
        [rx + 2.0, 0.164, 21.3],
        colPlazaStone,
        { groundY: 0.0 }
      );
      mbPlaza.addBox(rx, 0.166, 21.6, 3.6, 0.010, 0.50, colAmberGlow, { skipBottom: true });
    }

    childNodes.push(scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_canopy — Sculpted Double-Curved Gull-Wing Shade Canopy
  //    Pavilion Roof (`X in [-16.5..16.5], Z in [-11.8..13.5], Y = 5.8..8.5m`)
  //    + Crimson Tubular Space-Frame Trusses & Parota Acoustic Louvers!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const mbWing = grp.addPrimitive(matTimber, "gull_wing_pavilion_shade_canopy");
    const mbTruss = grp.addPrimitive(matRedSteel, "crimson_canopy_spaceframe_trusses");

    const nU = 92, nV = 68;
    const x0 = -16.5, x1 = 16.5;
    const z0 = -11.8, z1 = 13.4;

    const evalWing = (u, v, dyOff) => {
      const x = x0 + (x1 - x0) * u;
      const z = z0 + (z1 - z0) * v;
      // Soaring gull-wing M-arch across X + upward cantilever sweep toward the Torres Rojas (+Z)!
      const gull = 1.45 * Math.sin(Math.abs(u - 0.5) * 2.0 * Math.PI * 0.85);
      const frontLift = 0.85 * Math.pow(v, 1.6);
      const rib = 0.08 * Math.abs(Math.sin(u * Math.PI * 16));
      const y = 5.85 + gull + frontLift + rib + dyOff;
      return [x, y, z, rib];
    };

    // Double-sided shared-vertex gull-wing canopy (weather deck + warm parota soffit)
    for (const [dyOff, isTop] of [[0.22, true], [0.0, false]]) {
      const start = mbWing.vertexCount;
      const stride = nU + 1;
      for (let j = 0; j <= nV; j++) {
        const v = j / nV;
        for (let i = 0; i <= nU; i++) {
          const u = i / nU;
          const [x, y, z, rib] = evalWing(u, v, dyOff);
          const pU1 = evalWing(clamp(u + 0.02, 0, 1), v, dyOff);
          const pU0 = evalWing(clamp(u - 0.02, 0, 1), v, dyOff);
          const pV1 = evalWing(u, clamp(v + 0.02, 0, 1), dyOff);
          const pV0 = evalWing(u, clamp(v - 0.02, 0, 1), dyOff);
          const ux = pU1[0] - pU0[0], uy = pU1[1] - pU0[1], uz = pU1[2] - pU0[2];
          const vx = pV1[0] - pV0[0], vy = pV1[1] - pV0[1], vz = pV1[2] - pV0[2];
          // u along +X, v along +Z -> v x u points +Y!
          let [nx, ny, nz] = norm3(...cross3(vx, vy, vz, ux, uy, uz));
          if (!isTop) {
            nx = -nx;
            ny = -ny;
            nz = -nz;
          }
          const c = isTop ? colCanopyTop : (rib < 0.03 ? colCharcoalSteel : colParota);
          mbWing.addVertex(x, y, z, nx, ny, nz, u * 12.0, v * 10.0, aoShade(c, y, ny, 5.0, 0.18, 1.0));
        }
      }
      for (let j = 0; j < nV; j++) {
        for (let i = 0; i < nU; i++) {
          const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
          if (isTop) mbWing.addQuad(a, d, c, b);
          else mbWing.addQuad(a, b, c, d);
        }
      }
    }

    // 9 Transverse Gull-Wing Crimson Steel Arch Ribs + V-Strut Exterior Canopy Columns
    for (let r = 0; r <= 8; r++) {
      const v = r / 8;
      const pts = [];
      for (let s = 0; s <= 18; s++) {
        const [x, y, z] = evalWing(s / 18, v, -0.08);
        pts.push([x, y, z]);
      }
      mbTruss.addTube(pts, 0.12, 7, colTorreRed, { groundY: 5.5 });
    }
    for (const cx of [-14.8, 14.8]) {
      for (const cz of [-9.5, 0.0, 11.2]) {
        const v = (cz - z0) / (z1 - z0);
        const u = (cx - x0) / (x1 - x0);
        const [, topY] = evalWing(u, v, -0.05);
        mbTruss.addTube([[cx, 0.16, cz], [cx - Math.sign(cx) * 0.5, topY, cz - 0.6]], 0.16, 8, colTorreRed, { groundY: 0.16 });
        mbTruss.addTube([[cx, 0.16, cz], [cx - Math.sign(cx) * 0.5, topY, cz + 0.6]], 0.16, 8, colTorreRed, { groundY: 0.16 });
      }
    }

    childNodes.push(scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 5. interior_furniture_or_facade — Furnished Bike-Hub & Ranger Info Interior,
  //    Serpentine Crimson Bike Racks + 12 Sculpted Bicycles, Curved Parota Park
  //    Benches, & 16 Layered Parque Metropolitano Canopy Trees!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const mbWood = grp.addPrimitive(matTimber, "bike_hub_counters_and_park_benches");
    const mbBikes = grp.addPrimitive(matRedSteel, "serpentine_bike_racks_and_bicycles");
    const mbBark = grp.addPrimitive(matTimber, "park_metropolitano_tree_trunks");
    const mbFoliage = grp.addPrimitive(matBotanical, "park_metropolitano_tree_canopies");

    // --- FURNISHED BIKE-HUB & PARK INFO PAVILION INTERIOR (`Z in [-9.5..+7.5]`, clear corridor `X in [-2.6..+2.6]`!) ---
    // West Wing (`X in [-12.0..-3.8]`): MiBici Rental & Mechanic Repair Counter + 4 Display Bicycles on Platform!
    mbWood.addBox(-7.8, 0.16 + 0.54, 1.5, 1.4, 1.08, 8.2, colParota, { groundY: 0.16 });
    mbWood.addBox(-11.2, 0.16 + 0.18, -1.5, 2.2, 0.36, 9.5, colCanopyTop, { groundY: 0.16 });
    for (let b = 0; b < 4; b++) {
      addBicycleProp(mbBikes, -11.2, 0.52, -4.8 + b * 2.3, 0.0, b % 2 === 0 ? colTorreRed : colAccentOrange, colCharcoalSteel);
    }

    // East Wing (`X in [+3.8..+12.0]`): Park Ranger Information Desk, 3D Trail Relief Table & Hydration Café Seating!
    mbWood.addBox(7.8, 0.16 + 0.54, 1.5, 1.4, 1.08, 8.2, colParota, { groundY: 0.16 });
    // Topographic park relief map table at (X = +5.2, Z = -3.5)
    mbWood.addBox(5.4, 0.16 + 0.45, -3.5, 2.4, 0.90, 2.4, colParota, { groundY: 0.16 });
    mbFoliage.addBox(5.4, 0.16 + 0.94, -3.5, 2.1, 0.08, 2.1, colParkLawn, { groundY: 0.9 });
    for (const tz of [4.5, 0.5, -4.5]) {
      mbWood.addCylinder(10.8, 0.16, tz, 0.55, 0.55, 0.78, 12, colParota, { groundY: 0.16 });
      for (const sgn of [-1, 1]) {
        mbWood.addCylinder(10.8 + sgn * 0.85, 0.16, tz, 0.22, 0.20, 0.48, 10, colTorreRed, { groundY: 0.16 });
      }
    }

    // --- OUTDOOR BIKE PLAZA: 4 Serpentine Crimson-Steel Wave Bicycle Racks + 8 Parked Bicycles ---
    // Placed at X = -12.5, -5.8, +5.8, +12.5, Z = 17.2 (leaving central X in [-4.5..+4.5] wide open!)
    for (const rx of [-12.5, -5.8, 5.8, 12.5]) {
      const wavePts = [];
      for (let w = 0; w <= 20; w++) {
        const t = w / 20;
        wavePts.push([rx - 1.6 + t * 3.2, 0.16 + 0.45 + 0.38 * Math.sin(t * Math.PI * 5), 17.2]);
      }
      mbBikes.addTube(wavePts, 0.038, 7, colTorreRed, { groundY: 0.16 });
      addBicycleProp(mbBikes, rx - 0.65, 0.16, 17.2, Math.PI * 0.5, colAccentOrange, colCharcoalSteel);
      addBicycleProp(mbBikes, rx + 0.65, 0.16, 17.2, -Math.PI * 0.5, colTorreRed, colCharcoalSteel);
    }

    // 8 Sculpted Parota & Cast-Steel Park Benches around the Bike Plaza
    for (const [bx, bz, byaw] of [
      [-5.2, 13.8, 0], [5.2, 13.8, 0],
      [-14.5, 13.8, 0], [14.5, 13.8, 0],
      [-15.2, 6.0, Math.PI * 0.5], [15.2, 6.0, -Math.PI * 0.5],
      [-15.2, -3.0, Math.PI * 0.5], [15.2, -3.0, -Math.PI * 0.5],
    ]) {
      mbWood.addBox(bx, 0.16 + 0.26, bz, 2.2, 0.12, 0.62, colParota, { yaw: byaw, groundY: 0.16 });
      mbBikes.addBox(bx, 0.16 + 0.10, bz, 1.8, 0.20, 0.48, colCharcoalSteel, { yaw: byaw, groundY: 0.16 });
    }

    // --- 14 LUSH PARQUE METROPOLITANO CANOPY TREES (Jacarandas, Primaveras & Pines along Park Lawns!) ---
    const parkTrees = [
      [-25.5, 18.5, 0], [-25.5, 10.0, 1], [-25.5, 1.0, 2], [-25.5, -8.5, 0], [-25.5, -15.5, 2],
      [25.5, 18.5, 0], [25.5, 10.0, 1], [25.5, 1.0, 2], [25.5, -8.5, 0], [25.5, -15.5, 2],
      [-16.0, -15.8, 1], [-6.0, -15.8, 2], [6.0, -15.8, 0], [16.0, -15.8, 1],
    ];
    const topCols = [colJacarandaTop, colPrimaveraTop, colPineTop];
    const deepCols = [colJacarandaDeep, colPrimaveraDeep, colPineDeep];
    for (let idx = 0; idx < parkTrees.length; idx++) {
      const [tx, tz, kind] = parkTrees[idx];
      addParkTree(mbBark, mbFoliage, tx, 0.18, tz, 9.4 + (idx % 3) * 0.9, 3.2 + (idx % 2) * 0.4, colBark, topCols[kind], deepCols[kind], 2201 + idx * 37);
    }

    childNodes.push(scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // =========================================================================
  // 6. warm_oled_lighting — Torres Rojas Architectural Base & Crown Uplights,
  //    Pavilion Interior Suspended Warm OLED Halos, & 12 Ciclovía Light Bollards!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const mbGlow = grp.addPrimitive(matGlow, "torres_uplights_and_pavilion_oled_halos");
    const mbPosts = grp.addPrimitive(matDarkMetal, "park_pathway_lamp_posts");

    // Architectural Ground Uplight Pods bathing both Torres Rojas in warm golden amber!
    for (const tx of [-8.6, 8.6]) {
      for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) {
        mbPosts.addCylinder(tx + dx, 0.16, 12.2 + dz, 0.16, 0.14, 0.22, 10, colCharcoalSteel, { groundY: 0.16 });
        mbGlow.addCylinder(tx + dx, 0.36, 12.2 + dz, 0.12, 0.12, 0.05, 10, colAmberGlow, { aoStrength: 0.02 });
      }
      // Crown beacon warm amber OLED strip at Y = 25.0m & Cross-truss linear lightbar at Y = 18.1m
      mbGlow.addSphere(tx, 27.1, 12.2, 0.16, 0.16, 0.16, 8, 12, colAccentOrange, { aoStrength: 0.01 });
    }
    mbGlow.addBox(0.0, 18.08, 12.2, 14.2, 0.10, 0.22, colAmberGlow, { aoStrength: 0.02 });

    // 6 Suspended Warm OLED Ring Chandeliers inside the Walkable Bike-Hub Pavilion (Y = 4.95m > 4.4m!)
    for (const hx of [-7.5, 0.0, 7.5]) {
      for (const hz of [3.0, -4.5]) {
        mbGlow.addRing(hx, 4.95, hz, 0.85, 0.98, 0.09, 20, colAmberGlow, { groundY: 4.8, aoStrength: 0.02 });
        mbPosts.addCylinder(hx, 4.98, hz, 0.02, 0.02, 1.2, 6, colCharcoalSteel, { groundY: 4.8 });
      }
    }

    // 12 Warm Amber Park Pathway & Ciclovía Light Totems
    for (const [lx, lz] of [
      [-16.2, 20.5], [-16.2, 12.0], [-16.2, 2.0], [-16.2, -8.0],
      [16.2, 20.5], [16.2, 12.0], [16.2, 2.0], [16.2, -8.0],
      [-4.2, 20.5], [4.2, 20.5], [-10.0, -11.0], [10.0, -11.0],
    ]) {
      mbPosts.addCylinder(lx, 0.16, lz, 0.13, 0.10, 3.6, 10, colCharcoalSteel, { groundY: 0.16 });
      mbGlow.addCylinder(lx, 2.85, lz, 0.11, 0.11, 0.85, 10, colAmberGlow, { groundY: 2.8, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "warm_oled_lighting", mesh: grp.index }));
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
    builderScript: "build_L151.mjs",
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

buildL151();
