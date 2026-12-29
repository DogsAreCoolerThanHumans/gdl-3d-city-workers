#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Corridor Builder:
 *   C168 — Calzada de los Laureles & Ferrara Ciudad Granja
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
const OUT_GLB = path.join(__dirname, "C168_calzada_laureles_ferrara_block.glb");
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

function aoShade(rgba, y, ny, groundY = 0.0, aoStr = 0.35, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.3));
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
 * Shared-vertex 3D Ciudad Granja river-cobblestone (empedrado de piedra bola) roadway grid!
 * Grounded cleanly at Y = 0.0000m in the mortar joints with rounded 3D cobble domes.
 */
function addCobblestoneRoadGrid(mb, opts) {
  const { x0, x1, z0, z1, nx, nz, cobbleWarm, cobbleGrey, mortarCol } = opts;
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const baseIdx = mb.vertexCount;
  const stride = nx + 1;

  const cobbleH = (x, z) => {
    // Staggered river-stone pattern (~0.28m pitch) with central concrete drainage strip
    const sx = Math.sin(x * 11.2 + Math.sin(z * 5.5) * 0.6);
    const sz = Math.sin(z * 11.6 + Math.cos(x * 5.1) * 0.6);
    const dome = Math.max(0, sx * sz);
    return 0.028 * Math.pow(dome, 0.65);
  };

  for (let j = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx;
      const h = cobbleH(x, z);
      const eps = 0.03;
      const dhdx = (cobbleH(x + eps, z) - cobbleH(x - eps, z)) / (2 * eps);
      const dhdz = (cobbleH(x, z + eps) - cobbleH(x, z - eps)) / (2 * eps);
      const [vnx, vny, vnz] = norm3(-dhdx, 1.0, -dhdz);

      const toneHash = Math.sin(Math.floor(x * 3.5) * 12.9898 + Math.floor(z * 3.5) * 78.233) * 43758.5453;
      const frac = toneHash - Math.floor(toneHash);
      const stoneC = h < 0.005 ? mortarCol : frac > 0.45 ? cobbleWarm : cobbleGrey;
      const jointAO = h < 0.005 ? 0.76 : 1.02;
      mb.addVertex(x, h, z, vnx, vny, vnz, x * 0.8, z * 0.8, aoShade(stoneC, h, vny, 0.0, 0.20, jointAO));
    }
  }

  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = baseIdx + j * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mb.addQuad(a, d, c, b);
    }
  }
}

/**
 * Shared-vertex horizontal banqueta paver grid with tree-well & cochera cutouts.
 */
function addPaverGrid(mb, opts) {
  const { x0, x1, z0, z1, nx, nz, yBase, rgba, rgbaAlt, tileSize = 0.75, holes = [], groundY = 0.0 } = opts;
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const baseIdx = mb.vertexCount;
  const stride = nx + 1;

  for (let j = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx;
      const mx = ((x % tileSize) + tileSize) % tileSize;
      const mz = ((z % tileSize) + tileSize) % tileSize;
      const groove = mx < 0.04 || mx > tileSize - 0.04 || mz < 0.04 || mz > tileSize - 0.04;
      const y = Math.max(0.0, yBase - (groove ? 0.005 : 0.0));
      const checker = (Math.floor(x / tileSize) + Math.floor(z / tileSize)) & 1;
      const c = checker && rgbaAlt ? rgbaAlt : rgba;
      mb.addVertex(x, y, z, 0, 1, 0, x * 0.5, z * 0.5, aoShade(c, y, 1, groundY, 0.22, groove ? 0.85 : 1.0));
    }
  }

  for (let j = 0; j < nz; j++) {
    const zc = z0 + (j + 0.5) * dz;
    for (let i = 0; i < nx; i++) {
      const xc = x0 + (i + 0.5) * dx;
      let skip = false;
      for (let k = 0; k < holes.length; k++) {
        const h = holes[k];
        if (xc > h.xMin && xc < h.xMax && zc > h.zMin && zc < h.zMax) {
          skip = true;
          break;
        }
      }
      if (skip) continue;
      const a = baseIdx + j * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mb.addQuad(a, d, c, b);
    }
  }
}

/**
 * Shared-vertex 3D masonry / brick / fluted-cantera facade relief grid with aperture cutouts.
 */
function addFacadeReliefGrid(mb, opts) {
  const {
    origin, uAxis, nAxis,
    u0, u1, y0, y1, nu, ny,
    rgba,
    coursePeriod = 0.55,
    blockPeriod = 1.15,
    reliefDepth = 0.04,
    ribPeriod = 0.0,
    openings = [],
    groundY = 0.16,
  } = opts;

  const du = (u1 - u0) / nu;
  const dy = (y1 - y0) / ny;

  const reliefAt = (u, y) => {
    const cy = ((y - y0) % coursePeriod + coursePeriod) % coursePeriod;
    const row = Math.floor((y - y0) / coursePeriod);
    const stag = (row % 2) * (blockPeriod * 0.5);
    const cu = ((u - u0 + stag) % blockPeriod + blockPeriod) % blockPeriod;
    const gY = cy < 0.055 || cy > coursePeriod - 0.055 ? -reliefDepth : 0.0;
    const gU = cu < 0.055 || cu > blockPeriod - 0.055 ? -reliefDepth * 0.85 : 0.0;
    const slab = (((y - y0) % 3.5 + 3.5) % 3.5) > 3.22 ? reliefDepth * 1.5 : 0.0;
    const vRib = ribPeriod > 0.05 && (((u - u0) % ribPeriod + ribPeriod) % ribPeriod) < 0.24 ? reliefDepth * 2.1 : 0.0;
    return Math.min(gY, gU) + slab + vRib;
  };

  const baseIdx = mb.vertexCount;
  const stride = nu + 1;
  const epsU = Math.max(0.02, du * 0.25);
  const epsY = Math.max(0.02, dy * 0.25);

  for (let j = 0; j <= ny; j++) {
    const y = y0 + j * dy;
    for (let i = 0; i <= nu; i++) {
      const u = u0 + i * du;
      const w = reliefAt(u, y);
      const dwdu = (reliefAt(u + epsU, y) - reliefAt(u - epsU, y)) / (2 * epsU);
      const dwdy = (reliefAt(u, y + epsY) - reliefAt(u, y - epsY)) / (2 * epsY);

      const px = origin[0] + uAxis[0] * u + nAxis[0] * w;
      const py = origin[1] + y + nAxis[1] * w;
      const pz = origin[2] + uAxis[2] * u + nAxis[2] * w;
      const [vnx, vny, vnz] = norm3(nAxis[0] - uAxis[0] * dwdu, nAxis[1] - dwdy, nAxis[2] - uAxis[2] * dwdu);
      const cavAO = w < -0.01 ? 0.81 : w > 0.03 ? 1.04 : 1.0;
      mb.addVertex(px, py, pz, vnx, vny, vnz, u * 0.45, py * 0.45, aoShade(rgba, py, vny, groundY, 0.35, cavAO));
    }
  }

  for (let j = 0; j < ny; j++) {
    const yc = y0 + (j + 0.5) * dy;
    for (let i = 0; i < nu; i++) {
      const uc = u0 + (i + 0.5) * du;
      let skip = false;
      for (let k = 0; k < openings.length; k++) {
        const op = openings[k];
        if (uc > op.uMin && uc < op.uMax && yc > op.yMin && yc < op.yMax) {
          skip = true;
          break;
        }
      }
      if (skip) continue;
      const a = baseIdx + j * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mb.addQuad(a, b, c, d);
    }
  }
}

/**
 * Shared-vertex organic tapered bark limb & sculpted botanical blossom cloud for Ciudad Granja Jacarandas!
 */
function addOrganicBarkLimb(mb, pts, rStart, rEnd, nSeg, flutes, rgba, groundY = 0.16) {
  const rings = [];
  const nPts = pts.length;
  for (let k = 0; k < nPts; k++) {
    const t = k / (nPts - 1);
    const baseR = Math.max(0.02, rStart + (rEnd - rStart) * Math.pow(t, 0.82));
    const p = pts[k];
    const prev = pts[Math.max(0, k - 1)];
    const next = pts[Math.min(nPts - 1, k + 1)];
    const tang = norm3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]);
    const upRef = Math.abs(tang[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    const side = norm3(...cross3(tang[0], tang[1], tang[2], upRef[0], upRef[1], upRef[2]));
    const binorm = norm3(...cross3(side[0], side[1], side[2], tang[0], tang[1], tang[2]));

    const start = mb.vertexCount;
    rings.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const wave = flutes > 0 ? 1.0 + 0.08 * Math.cos(a * flutes + t * 2.2) : 1.0;
      const rad = baseR * wave;
      const nx = side[0] * ca + binorm[0] * sa;
      const ny = side[1] * ca + binorm[1] * sa;
      const nz = side[2] * ca + binorm[2] * sa;
      const y = Math.max(0.01, p[1] + ny * rad);
      mb.addVertex(p[0] + nx * rad, y, p[2] + nz * rad, nx, ny, nz, i / nSeg, k * 0.3, aoShade(rgba, y, ny, groundY, 0.32, wave < 0.98 ? 0.84 : 1.02));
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
    const v = j / nLat, phi = v * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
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
      mb.addVertex(x, y, z, nx, ny, nz, u * 2, v * 2, aoShade(c, y, ny, 1.5, 0.20, tuft < 0.98 ? 0.86 : 1.03));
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

function addGranjaJacarandaTree(mbBark, mbCanopy, cx, y0, cz, height, spreadR, barkCol, topCol, deepCol, seed) {
  const rand = makeRng(seed);
  const forkY = y0 + height * 0.38;
  // 4 Buttress roots
  for (let r = 0; r < 4; r++) {
    const a = (TAU * r) / 4 + rand() * 0.4;
    addOrganicBarkLimb(
      mbBark,
      [
        [cx + Math.cos(a) * 0.14, y0 + 0.55, cz + Math.sin(a) * 0.14],
        [cx + Math.cos(a) * 0.48, y0 + 0.04, cz + Math.sin(a) * 0.48],
      ],
      0.13, 0.05, 6, 0, barkCol, y0
    );
  }
  // Curved trunk
  const leanX = (rand() - 0.5) * 0.42;
  const leanZ = (rand() - 0.5) * 0.32;
  const tPts = [
    [cx, y0, cz],
    [cx + leanX * 0.4, y0 + (forkY - y0) * 0.5, cz + leanZ * 0.4],
    [cx + leanX, forkY, cz + leanZ],
  ];
  addOrganicBarkLimb(mbBark, tPts, 0.28, 0.17, 10, 5, barkCol, y0);

  const fp = tPts[2];
  for (let b = 0; b < 5; b++) {
    const ba = (TAU * b) / 5 + rand() * 0.35;
    const reach = spreadR * (0.72 + 0.25 * rand());
    const end = [fp[0] + Math.cos(ba) * reach, fp[1] + height * (0.28 + 0.14 * rand()), fp[2] + Math.sin(ba) * reach];
    const mid = [(fp[0] + end[0]) * 0.5, (fp[1] + end[1]) * 0.5 + 0.24, (fp[2] + end[2]) * 0.5];
    addOrganicBarkLimb(mbBark, [fp, mid, end], 0.13, 0.045, 7, 3, barkCol, y0);

    const lr = spreadR * (0.38 + 0.08 * rand());
    addCanopyCloud(mbCanopy, end[0], end[1] + 0.18, end[2], lr * 1.12, lr * 0.68, lr * 1.08, 11, 15, topCol, deepCol, seed + b * 3.1);
    addCanopyCloud(mbCanopy, mid[0], mid[1] + 0.35, mid[2], lr * 0.92, lr * 0.60, lr * 0.92, 10, 14, topCol, deepCol, seed + b * 5.7);
  }
  addCanopyCloud(mbCanopy, fp[0], y0 + height - spreadR * 0.36, fp[2], spreadR * 0.56, spreadR * 0.38, spreadR * 0.54, 12, 16, shadeColor(topCol, 1.04), deepCol, seed + 29.0);
}

function addGranjaBalconyWindow(mbWall, mbMetal, mbGlass, cx, yFloor, cz, yaw, winW, winH, trimCol, metalCol, glassCol, hasBalcony = true) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, yFloor + ly, cz - lx * sy + lz * cy];

  const gp = xf(0, 0.15 + winH * 0.5, -0.08);
  mbGlass.addBox(gp[0], gp[1], gp[2], winW - 0.10, winH - 0.08, 0.06, glassCol, { yaw, groundY: 0.16, skipBottom: true });
  const vm = xf(0, 0.15 + winH * 0.5, -0.03);
  mbMetal.addBox(vm[0], vm[1], vm[2], 0.045, winH - 0.08, 0.05, metalCol, { yaw, groundY: 0.16, skipBottom: true });

  for (const sgn of [-1, 1]) {
    const jp = xf(sgn * (winW * 0.5 + 0.09), 0.15 + winH * 0.5, 0.06);
    mbWall.addBox(jp[0], jp[1], jp[2], 0.18, winH + 0.14, 0.20, trimCol, { yaw, groundY: 0.16, skipBottom: true });
  }
  const lp = xf(0, 0.15 + winH + 0.12, 0.14);
  mbWall.addBox(lp[0], lp[1], lp[2], winW + 0.44, 0.16, 0.34, trimCol, { yaw, groundY: 0.16 });

  if (hasBalcony) {
    const bw = winW + 0.68, bd = 0.72;
    const sp = xf(0, 0.06, bd * 0.5);
    mbWall.addBox(sp[0], sp[1], sp[2], bw, 0.13, bd, trimCol, { yaw, groundY: 0.16 });
    const rFL = xf(-bw * 0.48, 1.06, bd - 0.04), rFR = xf(bw * 0.48, 1.06, bd - 0.04);
    const rBL = xf(-bw * 0.48, 1.06, 0.02), rBR = xf(bw * 0.48, 1.06, 0.02);
    mbMetal.addTube([rBL, rFL, rFR, rBR], 0.024, 5, metalCol, { groundY: 0.16 });
    for (let b = 0; b <= 6; b++) {
      const bp = xf(-bw * 0.44 + (bw * 0.88 * b) / 6, 0.13, bd - 0.04);
      mbMetal.addCylinder(bp[0], bp[1], bp[2], 0.013, 0.013, 0.93, 5, metalCol, { groundY: 0.16, capTop: false, capBottom: false });
    }
  }
}

function buildC168() {
  const entry = loadQueueEntry("C168");
  const scene = new GltfSceneBuilder("C168_Calzada_Laureles_Ferrara_Block");

  const matCobble = scene.addMaterial("Empedrado_Piedra_Bola_Granja_C168", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.89,
  });
  const matStone = scene.addMaterial("Cantera_Concreto_Ferrara_C168", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matBrick = scene.addMaterial("Ladrillo_Terracota_Granja_C168", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.86,
  });
  const matMetal = scene.addMaterial("Bronce_Herreria_Granja_C168", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.35,
  });
  const matWood = scene.addMaterial("Parota_Portones_Pergolas_C168", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
  });
  const matGlass = scene.addMaterial("Cristal_Calido_Residencial_C168", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.22,
  });
  const matBotanical = scene.addMaterial("Jacarandas_Laureles_C168", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.78,
  });
  const matGlow = scene.addMaterial("Iluminacion_OLED_Ambar_C168", {
    baseColorFactor: [1, 0.92, 0.74, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [1.0, 0.62, 0.18],
  });

  // Strict Zero-Blue warm Ciudad Granja palette
  const colCobbleWarm = hexToLinear("#6B5D52");
  const colCobbleGrey = hexToLinear("#544C45");
  const colMortar = hexToLinear("#3B342F");
  const colAsphalt = hexToLinear("#2A2623");
  const colLaneCream = hexToLinear("#F2E6D0");
  const colBanqueta = hexToLinear("#E3D6C2");
  const colBanquetaBasalt = hexToLinear("#7A6E64");
  const colCanteraGold = hexToLinear("#DEC29B");
  const colCanteraCream = hexToLinear("#EFE4D2");
  const colBoardConcrete = hexToLinear("#D5C8B6");
  const colToscanaBrick = hexToLinear("#AD4E34");
  const colCornerTerracotta = hexToLinear("#C96F46");
  const colAzoteaRed = hexToLinear("#A8432A");
  const colAzoteaCream = hexToLinear("#E4D8C6");
  const colBlackSteel = hexToLinear("#27221F");
  const colBronze = hexToLinear("#8C6438");
  const colParota = hexToLinear("#724224");
  const colWarmGlass = hexToLinear("#614528");
  const colBark = hexToLinear("#584232");
  const colJacarandaTop = hexToLinear("#BC6CAE");  // R > B, Zero-Blue warm orchid-violet!
  const colJacarandaDeep = hexToLinear("#86427A");
  const colLaurelTop = hexToLinear("#498A46");
  const colLaurelDeep = hexToLinear("#285E40");
  const colTactile = hexToLinear("#FFB74D");
  const colAccentOrange = hexToLinear("#FF6B00");
  const colCopper = hexToLinear("#B86B35");

  const northTreeXs = [-27.5, -18.5, -7.2, 6.8, 18.0, 23.8];
  const ferraraTreeZs = [6.0, -1.5, -8.0];

  const childNodes = [];

  // =========================================================================
  // 1. road_cobble_asphalt — Sculpted 3D River-Cobblestone Calzada de los Laureles
  //    (+Z: Z=14.4..23.5m) & Calle Ferrara Intersection (+X: X=29.4..35.5m) at Y=0.000m!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("road_cobble_asphalt");
    const mbCobble = grp.addPrimitive(matCobble, "river_cobblestone_calzada_laureles");
    const mbCross = grp.addPrimitive(matStone, "asphalt_speedtables_and_crosswalks");

    // Calzada de los Laureles 3D cobblestone boulevard (`X in [-34.5..35.5], Z in [14.45..23.5]`, minY = 0.0000m!)
    addCobblestoneRoadGrid(mbCobble, {
      x0: -34.5, x1: 35.5, z0: 14.45, z1: 23.5,
      nx: 224, nz: 34,
      cobbleWarm: colCobbleWarm, cobbleGrey: colCobbleGrey, mortarCol: colMortar,
    });
    // Calle Ferrara perpendicular 3D cobblestone side street (`X in [29.45..35.5], Z in [-11.5..14.45]`)
    addCobblestoneRoadGrid(mbCobble, {
      x0: 29.45, x1: 35.5, z0: -11.5, z1: 14.45,
      nx: 26, nz: 86,
      cobbleWarm: colCobbleWarm, cobbleGrey: colCobbleGrey, mortarCol: colMortar,
    });
    // Sub-block ground seal plane at exact Y = 0.0000m
    mbCross.addFlatQuad([-34.5, 0.0, 14.52], [29.52, 0.0, 14.52], [29.52, 0.0, -11.5], [-34.5, 0.0, -11.5], colAsphalt, {
      groundY: 0.0,
    });

    // Concrete longitudinal drainage gutter ribbons (machuelos) & porphyry pedestrian speed-table crosswalks
    mbCross.addBox(0.5, 0.018, 19.0, 69.5, 0.016, 0.42, colBanquetaBasalt, { skipBottom: true });
    for (const cx of [-31.5, 0.0, 27.5]) {
      for (let s = 0; s < 6; s++) {
        mbCross.addBox(cx, 0.030, 15.2 + s * 1.35, 2.5, 0.014, 0.56, colLaneCream, { skipBottom: true });
      }
    }
    for (let s = 0; s < 5; s++) {
      mbCross.addBox(30.3 + s * 1.1, 0.030, 11.8, 0.52, 0.014, 2.4, colLaneCream, { skipBottom: true });
    }

    childNodes.push(scene.addNode({ name: "road_cobble_asphalt", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_curbs — Raised 0.160m Ciudad Granja Banquetas, Beveled
  //    Basalt Curbs, Flared Corner ADA Wheelchair Ramps + Tactile Pads,
  //    3 Sloped Vehicular Cocheras, & Cast-Bronze Streetlamps!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curbs");
    const mbBanq = grp.addPrimitive(matStone, "banqueta_016m_slabs_curbs_cocheras");
    const mbTact = grp.addPrimitive(matGlow, "ada_tactile_domes_and_lamp_globes");
    const mbIron = grp.addPrimitive(matMetal, "bronze_streetlamps_and_bollards");

    // Cutouts for recessed tree wells (ON the banqueta, OFF the cobblestone!) & 3 sloped cocheras
    const cocheraXs = [-23.0, -11.4, 13.5];
    const northHoles = [
      ...northTreeXs.map((tx) => ({ xMin: tx - 0.72, xMax: tx + 0.72, zMin: 12.85, zMax: 14.15 })),
      ...cocheraXs.map((cx) => ({ xMin: cx - 1.95, xMax: cx + 1.95, zMin: 12.4, zMax: 14.55 })),
    ];
    const eastHoles = ferraraTreeZs.map((tz) => ({ xMin: 27.95, xMax: 29.15, zMin: tz - 0.72, zMax: tz + 0.72 }));

    // Main +Z Calzada de los Laureles sidewalk (`Z = 10.0 .. 14.5, X = -34.5 .. +29.5`, Y = 0.160m)
    addPaverGrid(mbBanq, {
      x0: -34.5, x1: 29.5, z0: 10.0, z1: 14.5,
      nx: 104, nz: 10, yBase: 0.160,
      rgba: colBanqueta, rgbaAlt: colCanteraGold,
      tileSize: 0.75, holes: northHoles,
    });
    // +X Calle Ferrara corner sidewalk (`X = 25.8 .. 29.5, Z = -11.5 .. 10.0`, Y = 0.160m)
    addPaverGrid(mbBanq, {
      x0: 25.8, x1: 29.5, z0: -11.5, z1: 10.0,
      nx: 8, nz: 34, yBase: 0.160,
      rgba: colBanqueta, rgbaAlt: colCanteraGold,
      tileSize: 0.75, holes: eastHoles,
    });
    // -X West return walk (`X = -34.5 .. -30.5, Z = -11.5 .. 10.0`, Y = 0.160m)
    addPaverGrid(mbBanq, {
      x0: -34.5, x1: -30.5, z0: -11.5, z1: 10.0,
      nx: 8, nz: 28, yBase: 0.160,
      rgba: colBanqueta, rgbaAlt: shadeColor(colBanqueta, 0.94),
      tileSize: 0.80,
    });

    // Beveled volcanic basalt curbs along Calzada de los Laureles (Z = 14.5) & Calle Ferrara (X = 29.5)
    const curbProf = [[0, 0], [0.08, 0], [0.08, 0.12], [0.03, 0.165], [-0.20, 0.165], [-0.20, 0]];
    mbBanq.addCorniceProfile(-2.5, 0.0, 14.5, 64.0, 0.20, curbProf, colBanquetaBasalt, { yaw: 0.0, groundY: 0.0 });
    mbBanq.addCorniceProfile(29.5, 0.0, 1.5, 26.0, 0.20, curbProf, colBanquetaBasalt, { yaw: Math.PI * 0.5, groundY: 0.0 });

    // 3 Sloped Vehicular Cocheras (driveway ramps 0.015 -> 0.160m leading to townhome/loft portones)
    for (const cx of cocheraXs) {
      mbBanq.addFlatQuad(
        [cx - 1.95, 0.160, 12.4],
        [cx - 1.95, 0.018, 14.55],
        [cx + 1.95, 0.018, 14.55],
        [cx + 1.95, 0.160, 12.4],
        colBanquetaBasalt,
        { groundY: 0.0 }
      );
    }

    // 3 Flared Corner & Mid-Block ADA Wheelchair Ramps + Truncated Tactile Warning Domes
    for (const rx of [-31.5, 27.5]) {
      mbBanq.addFlatQuad(
        [rx - 1.1, 0.164, 13.1],
        [rx - 1.3, 0.015, 14.56],
        [rx + 1.3, 0.015, 14.56],
        [rx + 1.1, 0.164, 13.1],
        colCanteraCream,
        { groundY: 0.0 }
      );
      mbTact.addBox(rx, 0.168, 13.35, 1.9, 0.016, 0.54, colTactile, { skipBottom: true, aoStrength: 0.06 });
      for (let d = -3; d <= 3; d++) {
        mbTact.addCylinder(rx + d * 0.24, 0.176, 13.35, 0.028, 0.020, 0.015, 6, colAccentOrange, {
          groundY: 0.16,
          capBottom: false,
        });
      }
    }
    // Ferrara +X corner ramp
    mbBanq.addFlatQuad([28.1, 0.164, 10.7], [28.1, 0.164, 12.9], [29.56, 0.015, 13.1], [29.56, 0.015, 10.5], colCanteraCream, {
      groundY: 0.0,
    });
    mbTact.addBox(28.35, 0.168, 11.8, 0.54, 0.016, 1.9, colTactile, { skipBottom: true, aoStrength: 0.06 });

    // 6 Cast-Bronze Ciudad Granja Promenade Streetlamps & Curb Bollards (strictly clear of X=0 entrance!)
    for (const [lx, lz] of [[-29.5, 13.8], [-15.0, 13.8], [-3.8, 13.8], [3.8, 13.8], [16.0, 13.8], [28.6, 2.5]]) {
      mbIron.addLathe(
        lx, 0.16, lz,
        [[0.20, 0], [0.15, 0.22], [0.10, 0.80], [0.075, 3.45], [0.12, 3.60], [0.05, 3.78]],
        12, colBronze, { groundY: 0.16 }
      );
      mbIron.addTube([[lx, 3.35, lz], [lx, 3.65, lz + 0.45]], 0.022, 6, colBronze, { groundY: 3.0 });
      mbTact.addSphere(lx, 3.52, lz + 0.48, 0.13, 0.17, 0.13, 8, 10, colTactile, { groundY: 3.2, aoStrength: 0.04 });
    }
    for (const bx of [-4.2, -2.6, 2.6, 4.2, 24.5, 26.8]) {
      mbIron.addCylinder(bx, 0.16, 14.15, 0.09, 0.08, 0.88, 10, colBlackSteel, { groundY: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "banqueta_016m_curbs", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main — Open Walkable Torre Ferrara Lobby Portal at EXACT (0.0, 10.0)
  //    Clear opening: X in [-1.52, +1.52] (3.04m > 2.6m), Y in [0.16, 3.65] (3.49m > 3.2m)
  //    Includes 6.0m-deep furnished hollow ground-floor foyer (Z = 4.0 .. 10.0m, > 5.0m)!
  //    ZERO wall polygons crossing the doorway aperture!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbFoyerStone = grp.addPrimitive(matStone, "entrance_main_portal_and_hollow_foyer");
    const mbFoyerWood = grp.addPrimitive(matWood, "entrance_main_parota_doors_and_furniture");
    const mbFoyerMetal = grp.addPrimitive(matMetal, "entrance_main_bronze_trim_and_elevators");
    const mbFoyerGlow = grp.addPrimitive(matGlow, "entrance_main_warm_pendant_halos");

    const ez = 10.0;
    // Fluted travertine & bronze portal piers strictly OUTSIDE X in [-1.54, +1.54]
    for (const sgn of [-1, 1]) {
      mbFoyerStone.addBox(sgn * 1.76, 0.16 + 1.85, ez + 0.14, 0.44, 3.70, 0.72, colCanteraCream, { groundY: 0.16 });
      mbFoyerMetal.addBox(sgn * 1.55, 0.16 + 1.82, ez + 0.18, 0.08, 3.64, 0.80, colBronze, { groundY: 0.16 });
    }
    // Cantilevered Parota & Bronze Marquee Canopy STRICTLY ABOVE Y = 3.68m!
    mbFoyerMetal.addBox(0.0, 3.82, ez + 0.88, 4.40, 0.22, 1.95, colBronze, { groundY: 3.6 });
    mbFoyerWood.addBox(0.0, 3.69, ez + 0.86, 4.10, 0.05, 1.78, colParota, { groundY: 3.6 });
    mbFoyerGlow.addBox(0.0, 3.66, ez + 0.92, 2.60, 0.03, 0.14, colTactile, { aoStrength: 0.04 });

    // Twin tall Parota & Bronze pivot doors swung 90 deg OPEN inward at X = -1.44 & +1.44
    // Leaves 2.78m clear opening X in [-1.39, +1.39] (> 2.6m)!
    for (const sgn of [-1, 1]) {
      mbFoyerWood.addBox(sgn * 1.44, 0.16 + 1.66, ez - 0.72, 0.08, 3.32, 1.34, colParota, { groundY: 0.16 });
      mbFoyerMetal.addCylinder(sgn * 1.38, 1.15, ez - 1.18, 0.018, 0.018, 0.58, 8, colBronze, { groundY: 0.16 });
    }

    // --- 6.0m-DEEP FURNISHED WALKABLE HOLLOW FOYER (`X in [-4.8..+4.8], Z in [4.0..10.0]`) ---
    addPaverGrid(mbFoyerStone, {
      x0: -4.8, x1: 4.8, z0: 4.0, z1: 10.0,
      nx: 16, nz: 12, yBase: 0.164,
      rgba: colCanteraCream, rgbaAlt: colCanteraGold,
      tileSize: 0.65, groundY: 0.16,
    });
    // Acoustic parota slat ceiling at Y = 4.12m + side/back travertine foyer walls
    mbFoyerWood.addBox(0.0, 4.16, 7.0, 9.6, 0.18, 6.0, colParota, { groundY: 3.8 });
    mbFoyerStone.addBox(-4.85, 2.15, 7.0, 0.24, 4.0, 6.0, colCanteraCream, { groundY: 0.16 });
    mbFoyerStone.addBox(4.85, 2.15, 7.0, 0.24, 4.0, 6.0, colCanteraCream, { groundY: 0.16 });
    mbFoyerStone.addBox(0.0, 2.15, 3.92, 9.8, 4.0, 0.26, colCanteraGold, { groundY: 0.16 });

    // Concierge desk on East wall (`X in [2.3, 4.2]`, clear of `[-1.5, +1.5]`!)
    mbFoyerWood.addBox(3.25, 0.16 + 0.54, 7.2, 1.35, 1.08, 2.6, colParota, { groundY: 0.16 });
    mbFoyerStone.addBox(3.25, 0.16 + 1.11, 7.2, 1.48, 0.07, 2.74, colCanteraCream, { groundY: 0.16 });
    // Lounge sofa & side table on West wall (`X in [-4.2, -2.3]`, clear of `[-1.5, +1.5]`!)
    mbFoyerWood.addBox(-3.35, 0.16 + 0.24, 7.2, 0.85, 0.48, 2.4, colCornerTerracotta, { groundY: 0.16 });
    mbFoyerWood.addBox(-3.72, 0.16 + 0.64, 7.2, 0.16, 0.42, 2.4, colCornerTerracotta, { groundY: 0.16 });
    // Rear brushed-bronze elevator portals at Z = 4.08m (5.92m deep > 5.0m!)
    for (const exOff of [-0.95, 0.95]) {
      mbFoyerMetal.addBox(exOff, 0.16 + 1.18, 4.08, 1.15, 2.36, 0.08, colBronze, { groundY: 0.16 });
    }
    // Overhead glowing pendant rings strictly above Y = 3.88m!
    for (const hz of [5.6, 8.2]) {
      mbFoyerGlow.addRing(0.0, 3.92, hz, 0.52, 0.62, 0.06, 16, colTactile, { groundY: 3.8, aoStrength: 0.03 });
    }

    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. facade_buildings_row — 4 Contiguous Ciudad Granja Architectural Volumes
  //    Aligned Along Z = +10.0m (+Z) & Wrapping the +X Ferrara Corner (X = +25.8m)!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("facade_buildings_row");
    const mbCanteraVols = grp.addPrimitive(matStone, "laureles_townhomes_and_ferrara_tower");
    const mbBrickVols = grp.addPrimitive(matBrick, "toscana_brick_and_corner_boutique");
    const mbWoodPorton = grp.addPrimitive(matWood, "parota_cochera_portones_and_soffits");
    const mbMetalRail = grp.addPrimitive(matMetal, "balcony_railings_and_sun_hoods");
    const mbGlassWin = grp.addPrimitive(matGlass, "warm_lit_residential_windows");

    // --- VOLUME 1: CASAS LAURELES (X = -30.5 .. -17.0, Z = -9.5 .. +10.0, H = 10.8m) ---
    addFacadeReliefGrid(mbCanteraVols, {
      origin: [0, 0, 10.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: -30.5, u1: -17.0, y0: 0.16, y1: 10.8, nu: 64, ny: 38,
      rgba: colCanteraCream, coursePeriod: 0.60, blockPeriod: 1.20, groundY: 0.16,
    });
    addFacadeReliefGrid(mbCanteraVols, {
      origin: [-30.5, 0, 0], uAxis: [0, 0, 1], nAxis: [-1, 0, 0],
      u0: -9.5, u1: 10.0, y0: 0.16, y1: 10.8, nu: 64, ny: 36,
      rgba: colCanteraGold, coursePeriod: 0.60, blockPeriod: 1.20, groundY: 0.16,
    });
    mbCanteraVols.addBox(-23.75, 5.48, 0.2, 13.4, 10.64, 19.3, colCanteraCream, { groundY: 0.16, skipBottom: true });
    // Parota wood-slat vehicular portón at X = -23.0, Z = 10.05
    mbWoodPorton.addBox(-23.0, 0.16 + 1.35, 10.06, 3.6, 2.70, 0.12, colParota, { groundY: 0.16, skipBottom: true });
    for (const fy of [3.9, 7.3]) {
      for (const wx of [-28.0, -23.8, -19.5]) {
        addGranjaBalconyWindow(mbCanteraVols, mbMetalRail, mbGlassWin, wx, fy, 10.04, 0.0, 1.65, 2.15, colCanteraGold, colBlackSteel, colWarmGlass, true);
      }
    }

    // --- VOLUME 2: RESIDENCIA TOSCANA BRICK LOFT (X = -17.0 .. -5.0, Z = -9.5 .. +10.0, H = 12.8m) ---
    addFacadeReliefGrid(mbBrickVols, {
      origin: [0, 0, 10.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: -17.0, u1: -5.0, y0: 0.16, y1: 12.8, nu: 58, ny: 44,
      rgba: colToscanaBrick, coursePeriod: 0.44, blockPeriod: 0.92, ribPeriod: 3.0, groundY: 0.16,
    });
    mbBrickVols.addBox(-11.0, 6.48, 0.2, 11.9, 12.64, 19.3, colToscanaBrick, { groundY: 0.16, skipBottom: true });
    mbWoodPorton.addBox(-11.4, 0.16 + 1.35, 10.06, 3.6, 2.70, 0.12, colParota, { groundY: 0.16, skipBottom: true });
    for (const fy of [4.1, 8.2]) {
      for (const wx of [-14.8, -11.0, -7.2]) {
        addGranjaBalconyWindow(mbBrickVols, mbMetalRail, mbGlassWin, wx, fy, 10.04, 0.0, 1.55, 2.25, colCanteraCream, colBronze, colWarmGlass, true);
      }
    }

    // --- VOLUME 3: EDIFICIO FERRARA BOUTIQUE TOWER (X = -5.0 .. +6.8, Z = -9.5 .. +10.0, H = 17.6m) ---
    // +Z facade at Z = 10.0 leaves X in [-1.85, +1.85] x Y in [0.10, 4.05] 100% OPEN for entrance_main!
    addFacadeReliefGrid(mbCanteraVols, {
      origin: [0, 0, 10.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: -5.0, u1: 6.8, y0: 0.16, y1: 17.6, nu: 62, ny: 60,
      rgba: colBoardConcrete, coursePeriod: 0.55, blockPeriod: 1.15, ribPeriod: 2.35,
      openings: [{ uMin: -1.85, uMax: 1.85, yMin: 0.10, yMax: 4.05 }],
      groundY: 0.16,
    });
    // Backing massing behind hollow foyer (Z <= 3.8 on ground floor, full depth above Y >= 4.35m!)
    mbCanteraVols.addBox(0.9, 8.88, -2.85, 11.6, 17.44, 13.3, colBoardConcrete, { groundY: 0.16, skipBottom: true });
    mbCanteraVols.addBox(0.9, 11.0, 6.85, 11.6, 13.2, 6.1, colBoardConcrete, { groundY: 4.4 });
    for (const fy of [4.6, 7.9, 11.2, 14.4]) {
      for (const wx of [-3.1, 0.9, 4.6]) {
        addGranjaBalconyWindow(mbCanteraVols, mbMetalRail, mbGlassWin, wx, fy, 10.04, 0.0, 1.75, 2.15, colCanteraCream, colBronze, colWarmGlass, true);
      }
    }

    // --- VOLUME 4: PLAZA FERRARA CORNER BOUTIQUE & LOFTS (X = +6.8 .. +25.8, Z = -9.5 .. +10.0, H = 14.6m) ---
    addFacadeReliefGrid(mbBrickVols, {
      origin: [0, 0, 10.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: 6.8, u1: 25.8, y0: 0.16, y1: 14.6, nu: 84, ny: 50,
      rgba: colCornerTerracotta, coursePeriod: 0.58, blockPeriod: 1.18, groundY: 0.16,
    });
    // +X Ferrara Corner Side Facade (`X = +25.8, Z = -9.5 .. +10.0`)
    addFacadeReliefGrid(mbBrickVols, {
      origin: [25.8, 0, 0], uAxis: [0, 0, -1], nAxis: [1, 0, 0],
      u0: -10.0, u1: 9.5, y0: 0.16, y1: 14.6, nu: 84, ny: 50,
      rgba: colCornerTerracotta, coursePeriod: 0.58, blockPeriod: 1.18, groundY: 0.16,
    });
    // -Z Rear Garden Facade across the full row (`Z = -9.5, X = -30.5 .. +25.8`)
    addFacadeReliefGrid(mbCanteraVols, {
      origin: [0, 0, -9.5], uAxis: [-1, 0, 0], nAxis: [0, 0, -1],
      u0: -25.8, u1: 30.5, y0: 0.16, y1: 12.2, nu: 112, ny: 36,
      rgba: colCanteraGold, coursePeriod: 0.68, blockPeriod: 1.35, groundY: 0.16,
    });
    mbBrickVols.addBox(16.3, 7.38, 0.2, 18.8, 14.44, 19.3, colCornerTerracotta, { groundY: 0.16, skipBottom: true });

    // Parota vehicular cochera gate at X = +13.5 & Corner Espresso/Bakery Vitrines at X = +19..24 and Z = +2..+7
    mbWoodPorton.addBox(13.5, 0.16 + 1.35, 10.06, 3.6, 2.70, 0.12, colParota, { groundY: 0.16, skipBottom: true });
    for (const vx of [9.4, 18.6, 22.8]) {
      mbGlassWin.addBox(vx, 0.16 + 1.50, 10.04, 2.8, 2.5, 0.08, colWarmGlass, { groundY: 0.16, skipBottom: true });
      mbMetalRail.addBox(vx, 0.16 + 2.88, 10.24, 3.1, 0.14, 0.52, colBlackSteel, { groundY: 0.16 });
    }
    for (const vz of [6.2, 1.4, -3.6]) {
      mbGlassWin.addBox(25.84, 0.16 + 1.50, vz, 0.08, 2.5, 2.8, colWarmGlass, { groundY: 0.16, skipBottom: true });
    }
    for (const fy of [4.3, 7.8, 11.3]) {
      for (const wx of [9.5, 13.8, 18.2, 22.6]) {
        addGranjaBalconyWindow(mbBrickVols, mbMetalRail, mbGlassWin, wx, fy, 10.04, 0.0, 1.65, 2.15, colCanteraCream, colBlackSteel, colWarmGlass, true);
      }
      for (const wz of [6.2, 1.4, -3.4, -7.2]) {
        addGranjaBalconyWindow(mbBrickVols, mbMetalRail, mbGlassWin, 25.84, fy, wz, Math.PI * 0.5, 1.65, 2.15, colCanteraCream, colBlackSteel, colWarmGlass, true);
      }
    }

    childNodes.push(scene.addNode({ name: "facade_buildings_row", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_rooftops — Waterproofed Terracotta/Cream Roof Decks, Parapets,
  //    Parota Sky-Terrace Pergolas, Tinacos, Copper Solar Water Heaters & HVAC!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const mbRoof = grp.addPrimitive(matBrick, "azotea_waterproof_decks_and_parapets");
    const mbEquip = grp.addPrimitive(matMetal, "azotea_tinacos_solar_hvac_pergolas");
    const mbGlow = grp.addPrimitive(matGlow, "azotea_skylight_domes_and_festoons");

    const roofs = [
      { cx: -23.75, cz: 0.2, wx: 13.0, dz: 18.8, y: 10.82, col: colAzoteaRed, pCol: colCanteraCream },
      { cx: -11.0, cz: 0.2, wx: 11.5, dz: 18.8, y: 12.82, col: colAzoteaRed, pCol: colToscanaBrick },
      { cx: 0.9, cz: 0.2, wx: 11.2, dz: 18.8, y: 17.62, col: colAzoteaCream, pCol: colBoardConcrete },
      { cx: 16.3, cz: 0.2, wx: 18.4, dz: 18.8, y: 14.62, col: colAzoteaRed, pCol: colCornerTerracotta },
    ];
    for (const r of roofs) {
      addPaverGrid(mbRoof, {
        x0: r.cx - r.wx * 0.5, x1: r.cx + r.wx * 0.5,
        z0: r.cz - r.dz * 0.5, z1: r.cz + r.dz * 0.5,
        nx: 12, nz: 14, yBase: r.y,
        rgba: r.col, rgbaAlt: shadeColor(r.col, 0.94),
        tileSize: 1.5, groundY: r.y - 1.0,
      });
      const hx = r.wx * 0.5, hz = r.dz * 0.5;
      mbRoof.addBox(r.cx, r.y + 0.45, r.cz + hz, r.wx + 0.28, 0.90, 0.28, r.pCol, { groundY: r.y });
      mbRoof.addBox(r.cx, r.y + 0.45, r.cz - hz, r.wx + 0.28, 0.90, 0.28, r.pCol, { groundY: r.y });
      mbRoof.addBox(r.cx - hx, r.y + 0.45, r.cz, 0.28, 0.90, r.dz, r.pCol, { groundY: r.y });
      mbRoof.addBox(r.cx + hx, r.y + 0.45, r.cz, 0.28, 0.90, r.dz, r.pCol, { groundY: r.y });
    }

    // Parota Rooftop Terrace Pergolas on Ferrara Boutique Tower (Y=17.62m) & Corner Block (Y=14.62m)
    for (const [px, py, pz] of [[0.9, 17.62, 4.5], [19.5, 14.62, 4.5]]) {
      for (const dx of [-2.8, 2.8]) {
        for (const dz of [-2.0, 2.0]) {
          mbEquip.addCylinder(px + dx, py, pz + dz, 0.08, 0.08, 2.55, 8, colBronze, { groundY: py });
        }
      }
      for (let b = 0; b < 8; b++) {
        const bx = px - 2.8 + b * 0.80;
        mbEquip.addBox(bx, py + 2.60, pz, 0.09, 0.14, 4.3, colParota, { groundY: py });
        mbGlow.addSphere(bx, py + 2.40, pz, 0.075, 0.095, 0.075, 6, 8, colTactile, { groundY: py + 2.0, aoStrength: 0.04 });
      }
    }

    // Ribbed Rotoplas tinacos & warm copper solar water heaters
    for (const [tx, ty, tz] of [[-25.5, 10.82, -4.5], [-23.2, 10.82, -4.5], [-12.2, 12.82, -4.5], [0.9, 17.62, -5.0], [13.0, 14.62, -4.5], [15.2, 14.62, -4.5]]) {
      mbRoof.addBox(tx, ty + 0.34, tz, 1.2, 0.68, 1.2, colAzoteaCream, { groundY: ty });
      mbEquip.addLathe(
        tx, ty + 0.68, tz,
        [[0.55, 0], [0.57, 0.38], [0.54, 0.45], [0.57, 0.90], [0.54, 0.98], [0.56, 1.18], [0.20, 1.40], [0, 1.44]],
        14, colBlackSteel, { groundY: ty }
      );
    }
    for (const [sx, sy, sz] of [[-20.0, 10.82, -3.5], [-8.5, 12.82, -3.5], [10.2, 14.62, -3.5], [19.5, 14.62, -3.5]]) {
      mbEquip.addTube([[sx - 0.85, sy + 1.15, sz - 0.50], [sx + 0.85, sy + 1.15, sz - 0.50]], 0.21, 12, colAzoteaCream, { groundY: sy });
      for (let t = 0; t < 12; t++) {
        mbEquip.addTube([[sx - 0.72 + t * 0.13, sy + 1.05, sz - 0.42], [sx - 0.72 + t * 0.13, sy + 0.16, sz + 0.70]], 0.032, 6, colCopper, { groundY: sy });
      }
    }

    childNodes.push(scene.addNode({ name: "azotea_rooftops", mesh: grp.index }));
  }

  // =========================================================================
  // 6. tree_wells_jacaranda — 9 Sculpted Ciudad Granja Jacaranda & Laurel
  //    Street-Canopy Trees in Recessed Basalt Banqueta Tree Wells (OFF Cobble!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("tree_wells_jacaranda");
    const mbWells = grp.addPrimitive(matStone, "recessed_basalt_tree_wells");
    const mbBark = grp.addPrimitive(matWood, "jacaranda_laurel_roots_and_boughs");
    const mbCanopy = grp.addPrimitive(matBotanical, "jacaranda_violet_and_laurel_canopies");

    const treeSpecs = [
      ...northTreeXs.map((tx, idx) => ({
        x: tx,
        z: 13.5,
        isJacaranda: idx % 2 === 0,
        h: 8.6 + (idx % 3) * 0.7,
        r: 2.95 + (idx % 2) * 0.35,
        seed: 1401 + idx * 31,
      })),
      ...ferraraTreeZs.map((tz, idx) => ({
        x: 28.55,
        z: tz,
        isJacaranda: idx !== 1,
        h: 8.4 + idx * 0.5,
        r: 2.85,
        seed: 1701 + idx * 43,
      })),
    ];

    for (const sp of treeSpecs) {
      // Recessed soil bed at Y = 0.06m + basalt stone planter curb rim on the 0.16m banqueta
      mbWells.addBox(sp.x, 0.05, sp.z, 1.38, 0.06, 1.24, colMortar, { skipBottom: true });
      mbWells.addCorniceProfile(sp.x, 0.16, sp.z, 1.46, 0.12, null, colBanquetaBasalt, {
        wrapRect: [1.42, 1.28],
        height: 0.18,
        groundY: 0.16,
      });

      addGranjaJacarandaTree(
        mbBark,
        mbCanopy,
        sp.x,
        0.08,
        sp.z,
        sp.h,
        sp.r,
        colBark,
        sp.isJacaranda ? colJacarandaTop : colLaurelTop,
        sp.isJacaranda ? colJacarandaDeep : colLaurelDeep,
        sp.seed
      );
    }

    childNodes.push(scene.addNode({ name: "tree_wells_jacaranda", mesh: grp.index }));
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
    builderScript: "build_C168.mjs",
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

buildC168();
