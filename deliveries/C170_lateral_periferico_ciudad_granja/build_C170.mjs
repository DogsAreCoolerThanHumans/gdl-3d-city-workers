#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Corridor Builder:
 *   C170 — Lateral Periférico Poniente & Ciclovía Ciudad Granja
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
const OUT_GLB = path.join(__dirname, "C170_lateral_periferico_ciudad_granja.glb");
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
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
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
 * Shared-vertex 3D river-cobblestone feeder lane grid grounded at Y = 0.000m.
 */
function addCobbleSideStreetGrid(mb, x0, x1, z0, z1, nx, nz, cobbleA, cobbleB, mortarC) {
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
  const start = mb.vertexCount, stride = nx + 1;
  const hFn = (x, z) => {
    const d = Math.max(0, Math.sin(x * 11.4 + Math.sin(z * 5.2) * 0.6) * Math.sin(z * 11.4 + Math.cos(x * 5.2) * 0.6));
    return 0.026 * Math.pow(d, 0.65);
  };
  for (let j = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx;
      const h = hFn(x, z);
      const dhdx = (hFn(x + 0.03, z) - hFn(x - 0.03, z)) / 0.06;
      const dhdz = (hFn(x, z + 0.03) - hFn(x, z - 0.03)) / 0.06;
      const [nxv, nyv, nzv] = norm3(-dhdx, 1.0, -dhdz);
      const c = h < 0.005 ? mortarC : ((i + j) & 1 ? cobbleA : cobbleB);
      mb.addVertex(x, h, z, nxv, nyv, nzv, x * 0.8, z * 0.8, aoShade(c, h, nyv, 0.0, 0.20, h < 0.005 ? 0.78 : 1.02));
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
 * Shared-vertex horizontal roadway / ciclovía / banqueta paver grid with optional cutouts.
 */
function addSurfaceGrid(mb, opts) {
  const { x0, x1, z0, z1, nx, nz, yBase, rgba, rgbaAlt, tileSize = 0.80, holes = [], groundY = 0.0, crownAmp = 0.0 } = opts;
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
  const start = mb.vertexCount, stride = nx + 1;

  for (let j = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    const tz = (z - z0) / Math.max(1e-5, z1 - z0);
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx;
      const mx = ((x % tileSize) + tileSize) % tileSize;
      const mz = ((z % tileSize) + tileSize) % tileSize;
      const groove = mx < 0.04 || mx > tileSize - 0.04 || mz < 0.04 || mz > tileSize - 0.04;
      const crown = crownAmp * Math.sin(tz * Math.PI);
      const y = Math.max(0.0, yBase + crown - (groove ? 0.005 : 0.0));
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
      for (const h of holes) {
        if (xc > h.xMin && xc < h.xMax && zc > h.zMin && zc < h.zMax) {
          skip = true;
          break;
        }
      }
      if (skip) continue;
      const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
      mb.addQuad(a, d, c, b);
    }
  }
}

/**
 * Shared-vertex 3D facade relief grid with aperture cutouts (0 polygons inside openings).
 */
function addFacadeReliefGrid(mb, opts) {
  const {
    origin, uAxis, nAxis,
    u0, u1, y0, y1, nu, ny,
    rgba,
    coursePeriod = 0.58,
    blockPeriod = 1.20,
    reliefDepth = 0.042,
    ribPeriod = 0.0,
    openings = [],
    groundY = 0.16,
  } = opts;

  const du = (u1 - u0) / nu, dy = (y1 - y0) / ny;
  const start = mb.vertexCount, stride = nu + 1;

  const reliefAt = (u, y) => {
    const cy = ((y - y0) % coursePeriod + coursePeriod) % coursePeriod;
    const row = Math.floor((y - y0) / coursePeriod);
    const cu = ((u - u0 + (row % 2) * blockPeriod * 0.5) % blockPeriod + blockPeriod) % blockPeriod;
    const gY = cy < 0.055 || cy > coursePeriod - 0.055 ? -reliefDepth : 0.0;
    const gU = cu < 0.055 || cu > blockPeriod - 0.055 ? -reliefDepth * 0.85 : 0.0;
    const slab = (((y - y0) % 3.45 + 3.45) % 3.45) > 3.18 ? reliefDepth * 1.55 : 0.0;
    const vRib = ribPeriod > 0.05 && (((u - u0) % ribPeriod + ribPeriod) % ribPeriod) < 0.24 ? reliefDepth * 2.2 : 0.0;
    return Math.min(gY, gU) + slab + vRib;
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
      mb.addVertex(px, py, pz, vnx, vny, vnz, u * 0.45, py * 0.45, aoShade(rgba, py, vny, groundY, 0.35, w < -0.01 ? 0.81 : 1.03));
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

function addOrganicBarkLimb(mb, pts, r0, r1, nSeg, flutes, rgba, groundY = 0.16) {
  const rings = [];
  for (let k = 0; k < pts.length; k++) {
    const t = k / (pts.length - 1);
    const baseR = Math.max(0.02, r0 + (r1 - r0) * Math.pow(t, 0.82));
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
      const wave = flutes > 0 ? 1.0 + 0.08 * Math.cos(a * flutes + t * 2.0) : 1.0;
      const rad = baseR * wave;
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

function addJacarandaStreetTree(mbBark, mbCanopy, cx, y0, cz, height, spreadR, barkCol, topCol, deepCol, seed) {
  const rand = makeRng(seed);
  const forkY = y0 + height * 0.38;
  for (let r = 0; r < 4; r++) {
    const a = (TAU * r) / 4 + rand() * 0.4;
    addOrganicBarkLimb(mbBark, [[cx + Math.cos(a) * 0.14, y0 + 0.50, cz + Math.sin(a) * 0.14], [cx + Math.cos(a) * 0.46, y0 + 0.04, cz + Math.sin(a) * 0.46]], 0.12, 0.05, 6, 0, barkCol, y0);
  }
  const leanX = (rand() - 0.5) * 0.38, leanZ = (rand() - 0.5) * 0.30;
  const tPts = [[cx, y0, cz], [cx + leanX * 0.4, y0 + (forkY - y0) * 0.5, cz + leanZ * 0.4], [cx + leanX, forkY, cz + leanZ]];
  addOrganicBarkLimb(mbBark, tPts, 0.27, 0.17, 10, 5, barkCol, y0);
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

function addWindowBalconyUnit(mbWall, mbMetal, mbGlass, cx, yFloor, cz, yaw, winW, winH, trimCol, metalCol, glassCol, hasBalcony = true) {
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

function buildC170() {
  const entry = loadQueueEntry("C170");
  const scene = new GltfSceneBuilder("C170_Lateral_Periferico_Ciudad_Granja");

  const matRoad = scene.addMaterial("Lateral_Periferico_Ciclovia_C170", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.89,
  });
  const matStone = scene.addMaterial("Cantera_Concreto_Periferico_C170", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matBrickAwning = scene.addMaterial("Ladrillo_Toldos_Comerciales_C170", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Acero_Corten_ Portico_Vial_C170", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matWood = scene.addMaterial("Parota_Lobby_Portones_C170", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
  });
  const matGlass = scene.addMaterial("Vitrinas_Oficinas_Calidas_C170", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.22,
  });
  const matBotanical = scene.addMaterial("Jacarandas_Ciclovia_C170", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.78,
  });
  const matGlow = scene.addMaterial("Luminarias_OLED_Viales_C170", {
    baseColorFactor: [1, 0.92, 0.74, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [1.0, 0.62, 0.18],
  });

  // Strict Zero-Blue warm Lateral Periférico & Ciudad Granja palette
  const colAsphalt = hexToLinear("#292522");
  const colHydraulicConc = hexToLinear("#4A443E");
  const colCicloviaJade = hexToLinear("#2D6A4F");
  const colCicloviaOchre = hexToLinear("#D68227");
  const colCobbleWarm = hexToLinear("#6A5C51");
  const colCobbleGrey = hexToLinear("#534B44");
  const colMortar = hexToLinear("#38312C");
  const colLaneCream = hexToLinear("#F2E6D0");
  const colBanqueta = hexToLinear("#E2D5C1");
  const colBasaltCurb = hexToLinear("#786D63");
  const colTravertine = hexToLinear("#EAE0CE");
  const colCanteraGold = hexToLinear("#DDC099");
  const colBoardConcrete = hexToLinear("#D2C5B3");
  const colBrickRed = hexToLinear("#AC4D33");
  const colPlazaOchre = hexToLinear("#D98E4E");
  const colAzoteaRed = hexToLinear("#A8432A");
  const colAzoteaCream = hexToLinear("#E4D8C6");
  const colBlackSteel = hexToLinear("#26221F");
  const colCorten = hexToLinear("#864A2B");
  const colBronze = hexToLinear("#8D6539");
  const colParota = hexToLinear("#724224");
  const colWarmGlass = hexToLinear("#63472A");
  const colBark = hexToLinear("#574131");
  const colJacarandaTop = hexToLinear("#BC6CAE"); // R > B, Zero-Blue warm orchid-violet!
  const colJacarandaDeep = hexToLinear("#86427A");
  const colPrimaveraTop = hexToLinear("#FFB732");
  const colPrimaveraDeep = hexToLinear("#D68012");
  const colTactile = hexToLinear("#FFB74D");
  const colAccentOrange = hexToLinear("#FF6B00");
  const colCopper = hexToLinear("#B86B35");

  const treeWellXs = [-25.0, -14.5, -7.2, 7.2, 13.5, 22.8, 29.5];
  const sideTreeZs = [5.5, -2.5];

  const childNodes = [];

  // =========================================================================
  // 1. road_cobble_asphalt — Lateral Periférico Poniente Roadway (Z=18.2..26.8m),
  //    Protected Emerald/Ochre Ciclovía Periférico + Bollards (Z=14.5..18.2m),
  //    & 3D River-Cobblestone Ciudad Granja Side Return Lane (X=-35.5..-30.4m)!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("road_cobble_asphalt");
    const mbRoad = grp.addPrimitive(matRoad, "lateral_periferico_and_ciclovia");
    const mbCobble = grp.addPrimitive(matRoad, "ciudad_granja_cobble_return_lane");
    const mbDividers = grp.addPrimitive(matStone, "jersey_barriers_crosswalks_and_bollards");
    const mbStuds = grp.addPrimitive(matGlow, "amber_highway_catseye_studs");

    // Lateral Periférico Poniente 2-lane roadway (`Z = 18.2 .. 26.8, X in [-35.5..34.5]`, Y = 0.000m!)
    addSurfaceGrid(mbRoad, {
      x0: -35.5, x1: 34.5, z0: 18.15, z1: 26.8,
      nx: 112, nz: 16, yBase: 0.004,
      rgba: colAsphalt, rgbaAlt: colHydraulicConc,
      tileSize: 3.2, crownAmp: 0.018,
    });
    // Protected Emerald-Jade Ciclovía Periférico (`Z = 14.45 .. 17.65`)
    addSurfaceGrid(mbRoad, {
      x0: -30.5, x1: 34.5, z0: 14.45, z1: 17.65,
      nx: 104, nz: 8, yBase: 0.008,
      rgba: colCicloviaJade, rgbaAlt: shadeColor(colCicloviaJade, 0.94),
      tileSize: 2.0,
    });
    // Ciudad Granja 3D river-cobblestone feeder street on -X (`X = -35.5 .. -30.45, Z = -11.0 .. 18.2`)
    addCobbleSideStreetGrid(mbCobble, -35.5, -30.45, -11.0, 18.2, 42, 150, colCobbleWarm, colCobbleGrey, colMortar);

    // Sub-block ground seal plane at exact Y = 0.0000m
    mbRoad.addFlatQuad([-30.55, 0.0, 14.55], [34.5, 0.0, 14.55], [34.5, 0.0, -11.0], [-30.55, 0.0, -11.0], colAsphalt, {
      groundY: 0.0,
    });

    // Concrete Ciclovía Buffer Curb (`Z = 17.9, Y = 0.00..0.18m`) + Flexible Amber/Orange Bollards
    // Cleanly parted at X in [-3.2..+3.2] (entrance_main crossing) and at cocheras X = -19.5 & +16.5!
    for (const [bx0, bx1] of [[-29.5, -21.8], [-17.2, -3.2], [3.2, 14.2], [18.8, 33.5]]) {
      mbDividers.addBox((bx0 + bx1) * 0.5, 0.09, 17.92, bx1 - bx0, 0.18, 0.42, colBasaltCurb, { skipBottom: true });
      for (let x = bx0 + 0.8; x <= bx1 - 0.8; x += 2.6) {
        mbDividers.addCylinder(x, 0.18, 17.92, 0.055, 0.048, 0.72, 8, colAccentOrange, { groundY: 0.16 });
        mbStuds.addRing(x, 0.72, 17.92, 0.048, 0.056, 0.10, 8, colTactile, { aoStrength: 0.04 });
      }
    }

    // Sculpted Concrete Jersey Median Barrier along outer Periférico edge (`Z = 26.85m`, parted at X in [-3.2..+3.2])
    const jerseyProf = [[0, 0], [0.28, 0], [0.26, 0.18], [0.14, 0.42], [0.12, 0.86], [-0.12, 0.86], [-0.14, 0.42], [-0.26, 0.18], [-0.28, 0]];
    mbDividers.addCorniceProfile(-19.2, 0.0, 26.75, 31.6, 0.28, jerseyProf, colBoardConcrete, { yaw: 0.0, groundY: 0.0 });
    mbDividers.addCorniceProfile(18.8, 0.0, 26.75, 31.2, 0.28, jerseyProf, colBoardConcrete, { yaw: 0.0, groundY: 0.0 });

    // Zebra Crosswalks, Ciclovía Dashed Centerline & Highway Reflector Studs
    for (let x = -28.0; x <= 32.0; x += 3.2) {
      mbDividers.addBox(x, 0.018, 16.05, 1.4, 0.008, 0.12, colCicloviaOchre, { skipBottom: true });
      mbDividers.addBox(x, 0.024, 22.5, 1.9, 0.010, 0.16, colLaneCream, { skipBottom: true });
      mbStuds.addBox(x + 1.6, 0.028, 22.5, 0.12, 0.022, 0.12, colTactile, { skipBottom: true, aoStrength: 0.04 });
    }
    for (const cx of [-28.5, 0.0, 31.5]) {
      for (let s = 0; s < 5; s++) {
        mbDividers.addBox(cx, 0.020, 14.8 + s * 0.62, 2.5, 0.010, 0.34, colLaneCream, { skipBottom: true });
      }
    }

    childNodes.push(scene.addNode({ name: "road_cobble_asphalt", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_curbs — Raised 0.160m Concrete Banquetas, Beveled Curbs,
  //    3 Flared ADA Wheelchair Ramps + Yellow Tactile Pads, 2 Sloped Cocheras,
  //    MiBici Station, & Jade-Green Periférico Highway Overhead Sign Gantry!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curbs");
    const mbBanq = grp.addPrimitive(matStone, "banqueta_016m_curbs_ramps_cocheras");
    const mbTact = grp.addPrimitive(matGlow, "yellow_tactile_domes_and_streetlamp_globes");
    const mbSign = grp.addPrimitive(matMetal, "periferico_sign_gantry_and_streetlamps");

    const cocheraXs = [-19.5, 16.5];
    const banqHoles = [
      ...treeWellXs.map((tx) => ({ xMin: tx - 0.72, xMax: tx + 0.72, zMin: 12.85, zMax: 14.15 })),
      ...cocheraXs.map((cx) => ({ xMin: cx - 1.95, xMax: cx + 1.95, zMin: 12.35, zMax: 14.55 })),
    ];
    const sideHoles = sideTreeZs.map((tz) => ({ xMin: -29.95, xMax: -28.75, zMin: tz - 0.70, zMax: tz + 0.70 }));

    // Main +Z Lateral Periférico sidewalk (`Z = 10.0 .. 14.5, X = -30.5 .. +34.5`, Y = 0.160m)
    addSurfaceGrid(mbBanq, {
      x0: -30.5, x1: 34.5, z0: 10.0, z1: 14.5,
      nx: 108, nz: 10, yBase: 0.160,
      rgba: colBanqueta, rgbaAlt: colTravertine,
      tileSize: 0.75, holes: banqHoles,
    });
    // -X Cobblestone feeder street sidewalk (`X = -30.5 .. -27.2, Z = -10.5 .. 10.0`, Y = 0.160m)
    addSurfaceGrid(mbBanq, {
      x0: -30.5, x1: -27.2, z0: -10.5, z1: 10.0,
      nx: 8, nz: 32, yBase: 0.160,
      rgba: colBanqueta, rgbaAlt: colTravertine,
      tileSize: 0.75, holes: sideHoles,
    });

    // Beveled concrete/basalt curbs (0.00 -> 0.16m)
    const curbProf = [[0, 0], [0.08, 0], [0.08, 0.12], [0.03, 0.165], [-0.20, 0.165], [-0.20, 0]];
    mbBanq.addCorniceProfile(2.0, 0.0, 14.5, 65.0, 0.20, curbProf, colBasaltCurb, { yaw: 0.0, groundY: 0.0 });
    mbBanq.addCorniceProfile(-30.5, 0.0, 2.0, 25.0, 0.20, curbProf, colBasaltCurb, { yaw: -Math.PI * 0.5, groundY: 0.0 });

    // 2 Sloped Vehicular Cocheras (`X = -19.5` and `X = +16.5`)
    for (const cx of cocheraXs) {
      mbBanq.addFlatQuad([cx - 1.95, 0.160, 12.35], [cx - 1.95, 0.015, 14.55], [cx + 1.95, 0.015, 14.55], [cx + 1.95, 0.160, 12.35], colBasaltCurb, {
        groundY: 0.0,
      });
    }

    // 3 Flared ADA Wheelchair Access Ramps + Raised Yellow Tactile Dome Pads (`X = -28.5, 0.0, +31.5`)
    for (const rx of [-28.5, 0.0, 31.5]) {
      mbBanq.addFlatQuad([rx - 1.2, 0.164, 13.05], [rx - 1.4, 0.012, 14.56], [rx + 1.4, 0.012, 14.56], [rx + 1.2, 0.164, 13.05], colTravertine, {
        groundY: 0.0,
      });
      mbTact.addBox(rx, 0.168, 13.3, 2.1, 0.014, 0.52, colTactile, { skipBottom: true, aoStrength: 0.05 });
      for (let d = -3; d <= 3; d++) {
        mbTact.addCylinder(rx + d * 0.26, 0.175, 13.3, 0.026, 0.020, 0.014, 6, colAccentOrange, {
          groundY: 0.16,
          capBottom: false,
        });
      }
    }

    // Cantilevered Periférico Poniente Jade-Green Highway Directional Gantry at X = +26.2, Z = 14.0 (Y = 0.16..6.8m)
    mbSign.addCylinder(26.2, 0.16, 14.0, 0.22, 0.18, 6.4, 12, colBlackSteel, { groundY: 0.16 });
    mbSign.addTube([[26.2, 6.2, 14.0], [26.2, 6.2, 22.8]], 0.12, 8, colBlackSteel, { groundY: 6.0 });
    mbSign.addTube([[26.2, 5.6, 14.0], [26.2, 5.6, 22.8]], 0.10, 8, colBlackSteel, { groundY: 5.5 });
    // Jade highway directional sign panel ("AV. VALLARTA / CIUDAD GRANJA ->", Zero-Blue jade #2D6A4F!)
    mbSign.addBox(26.35, 5.95, 19.2, 0.12, 1.45, 5.8, colCicloviaJade, { groundY: 5.0 });
    mbBanq.addBox(26.43, 6.15, 19.2, 0.03, 0.24, 4.6, colLaneCream, { groundY: 5.5 });
    mbBanq.addBox(26.43, 5.68, 19.2, 0.03, 0.18, 3.4, colTactile, { groundY: 5.5 });

    // 6 Modern Cantilevered Warm-OLED Avenue Streetlamps along Lateral Periférico (clear of X = 0!)
    for (const lx of [-26.8, -11.0, -3.8, 3.8, 10.5, 20.0]) {
      mbSign.addCylinder(lx, 0.16, 13.95, 0.13, 0.08, 5.2, 10, colBlackSteel, { groundY: 0.16 });
      mbSign.addTube([[lx, 5.25, 13.95], [lx, 5.55, 15.35]], 0.05, 7, colBlackSteel, { groundY: 5.0 });
      mbTact.addBox(lx, 5.48, 15.15, 0.24, 0.06, 0.68, colTactile, { aoStrength: 0.03 });
    }

    childNodes.push(scene.addNode({ name: "banqueta_016m_curbs", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main — Open Walkable Torre Periférico Lobby Portal at EXACT (0.0, 10.0)
  //    Clear opening: X in [-1.52, +1.52] (3.04m > 2.6m), Y in [0.16, 3.68] (3.52m > 3.2m)
  //    Includes 6.2m-deep furnished hollow lobby (Z = 3.8 .. 10.0m, > 5.0m)!
  //    ZERO wall polygons crossing the doorway aperture!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbFoyerStone = grp.addPrimitive(matStone, "entrance_main_portal_and_foyer_shell");
    const mbFoyerWood = grp.addPrimitive(matWood, "entrance_main_open_doors_and_counters");
    const mbFoyerMetal = grp.addPrimitive(matMetal, "entrance_main_corten_canopy_and_elevators");
    const mbFoyerGlow = grp.addPrimitive(matGlow, "entrance_main_warm_lobby_halos");

    const ez = 10.0;
    for (const sgn of [-1, 1]) {
      mbFoyerStone.addBox(sgn * 1.76, 0.16 + 1.86, ez + 0.14, 0.44, 3.72, 0.74, colTravertine, { groundY: 0.16 });
      mbFoyerMetal.addBox(sgn * 1.54, 0.16 + 1.84, ez + 0.18, 0.08, 3.68, 0.82, colCorten, { groundY: 0.16 });
      // Open parota & bronze pivot doors folded 90 deg inward at X = ±1.44m (leaves 2.78m clear width!)
      mbFoyerWood.addBox(sgn * 1.44, 0.16 + 1.66, ez - 0.72, 0.08, 3.32, 1.34, colParota, { groundY: 0.16 });
    }
    // Cantilevered Corten-Steel & Parota Marquee Canopy STRICTLY ABOVE Y = 3.72m!
    mbFoyerMetal.addBox(0.0, 3.86, ez + 0.92, 4.50, 0.24, 2.05, colCorten, { groundY: 3.7 });
    mbFoyerWood.addBox(0.0, 3.72, ez + 0.90, 4.20, 0.05, 1.88, colParota, { groundY: 3.7 });
    mbFoyerGlow.addBox(0.0, 3.69, ez + 0.95, 2.60, 0.03, 0.14, colTactile, { aoStrength: 0.03 });

    // --- 6.2m-DEEP FURNISHED WALKABLE HOLLOW FOYER (`X in [-4.9..+4.9], Z in [3.8..10.0]`) ---
    addSurfaceGrid(mbFoyerStone, {
      x0: -4.9, x1: 4.9, z0: 3.8, z1: 10.0,
      nx: 16, nz: 12, yBase: 0.164,
      rgba: colTravertine, rgbaAlt: colCanteraGold,
      tileSize: 0.65, groundY: 0.16,
    });
    mbFoyerWood.addBox(0.0, 4.18, 6.9, 9.8, 0.18, 6.2, colParota, { groundY: 3.9 });
    mbFoyerStone.addBox(-4.95, 2.15, 6.9, 0.24, 4.0, 6.2, colTravertine, { groundY: 0.16 });
    mbFoyerStone.addBox(4.95, 2.15, 6.9, 0.24, 4.0, 6.2, colTravertine, { groundY: 0.16 });
    mbFoyerStone.addBox(0.0, 2.15, 3.72, 10.0, 4.0, 0.26, colCanteraGold, { groundY: 0.16 });

    // Reception desk on East wall (`X in [2.3..4.3]`) & Coworking lounge sofa on West wall (`X in [-4.3..-2.3]`)
    mbFoyerWood.addBox(3.3, 0.16 + 0.54, 7.0, 1.35, 1.08, 2.8, colParota, { groundY: 0.16 });
    mbFoyerStone.addBox(3.3, 0.16 + 1.11, 7.0, 1.48, 0.07, 2.94, colTravertine, { groundY: 0.16 });
    mbFoyerWood.addBox(-3.4, 0.16 + 0.24, 7.0, 0.85, 0.48, 2.6, colPlazaOchre, { groundY: 0.16 });
    for (const exOff of [-0.95, 0.95]) {
      mbFoyerMetal.addBox(exOff, 0.16 + 1.18, 3.88, 1.15, 2.36, 0.08, colBronze, { groundY: 0.16 });
    }
    for (const hz of [5.4, 8.2]) {
      mbFoyerGlow.addRing(0.0, 3.94, hz, 0.54, 0.64, 0.06, 16, colTactile, { groundY: 3.8, aoStrength: 0.03 });
    }

    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. facade_buildings_row — 4 Multi-Volume Commercial & Residential Facades
  //    Aligned Along Z = +10.0m with Storefront Awnings, Balconies & Cocheras!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("facade_buildings_row");
    const mbStoneVols = grp.addPrimitive(matStone, "showroom_and_corporate_tower_facades");
    const mbBrickVols = grp.addPrimitive(matBrickAwning, "student_suites_plaza_and_awnings");
    const mbWoodPorton = grp.addPrimitive(matWood, "vehicular_portones_and_soffits");
    const mbMetalRail = grp.addPrimitive(matMetal, "balconies_and_signage_frames");
    const mbGlassWin = grp.addPrimitive(matGlass, "storefronts_and_warm_windows");

    // --- VOLUME 1: SHOWROOM GRANJA (X = -27.2 .. -14.5, Z = -9.5 .. +10.0, H = 13.4m) ---
    addFacadeReliefGrid(mbStoneVols, {
      origin: [0, 0, 10.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: -27.2, u1: -14.5, y0: 0.16, y1: 13.4, nu: 60, ny: 44,
      rgba: colTravertine, coursePeriod: 0.65, blockPeriod: 1.30, groundY: 0.16,
    });
    addFacadeReliefGrid(mbStoneVols, {
      origin: [-27.2, 0, 0], uAxis: [0, 0, 1], nAxis: [-1, 0, 0],
      u0: -9.5, u1: 10.0, y0: 0.16, y1: 13.4, nu: 64, ny: 42,
      rgba: colCanteraGold, coursePeriod: 0.65, blockPeriod: 1.30, groundY: 0.16,
    });
    mbStoneVols.addBox(-20.85, 6.78, 0.2, 12.6, 13.24, 19.3, colTravertine, { groundY: 0.16, skipBottom: true });
    mbWoodPorton.addBox(-19.5, 0.16 + 1.40, 10.06, 3.6, 2.80, 0.12, colParota, { groundY: 0.16, skipBottom: true });
    mbGlassWin.addBox(-24.2, 0.16 + 1.60, 10.05, 3.6, 2.8, 0.08, colWarmGlass, { groundY: 0.16, skipBottom: true });
    for (const fy of [4.6, 8.8]) {
      for (const wx of [-24.6, -20.8, -17.0]) {
        addWindowBalconyUnit(mbStoneVols, mbMetalRail, mbGlassWin, wx, fy, 10.04, 0.0, 1.75, 2.20, colCanteraGold, colBlackSteel, colWarmGlass, true);
      }
    }

    // --- VOLUME 2: SUITES LADRILLO UP-GRANJA (X = -14.5 .. -5.0, Z = -9.5 .. +10.0, H = 16.2m) ---
    addFacadeReliefGrid(mbBrickVols, {
      origin: [0, 0, 10.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: -14.5, u1: -5.0, y0: 0.16, y1: 16.2, nu: 48, ny: 54,
      rgba: colBrickRed, coursePeriod: 0.44, blockPeriod: 0.92, ribPeriod: 2.4, groundY: 0.16,
    });
    mbBrickVols.addBox(-9.75, 8.18, 0.2, 9.4, 16.04, 19.3, colBrickRed, { groundY: 0.16, skipBottom: true });
    for (const fy of [4.4, 8.1, 11.8]) {
      for (const wx of [-12.2, -8.2]) {
        addWindowBalconyUnit(mbBrickVols, mbMetalRail, mbGlassWin, wx, fy, 10.04, 0.0, 1.60, 2.15, colTravertine, colBlackSteel, colWarmGlass, true);
      }
    }

    // --- VOLUME 3: TORRE CORPORATIVA PERIFÉRICO (X = -5.0 .. +6.8, Z = -9.5 .. +10.0, H = 20.8m) ---
    // Leaves X in [-1.85, +1.85] x Y in [0.10, 4.10] 100% OPEN for entrance_main!
    addFacadeReliefGrid(mbStoneVols, {
      origin: [0, 0, 10.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: -5.0, u1: 6.8, y0: 0.16, y1: 20.8, nu: 64, ny: 68,
      rgba: colBoardConcrete, coursePeriod: 0.56, blockPeriod: 1.15, ribPeriod: 1.95,
      openings: [{ uMin: -1.85, uMax: 1.85, yMin: 0.10, yMax: 4.10 }],
      groundY: 0.16,
    });
    mbStoneVols.addBox(0.9, 10.48, -2.95, 11.6, 20.64, 13.1, colBoardConcrete, { groundY: 0.16, skipBottom: true });
    mbStoneVols.addBox(0.9, 12.6, 6.75, 11.6, 16.4, 6.3, colBoardConcrete, { groundY: 4.4 });
    for (const fy of [4.6, 8.0, 11.4, 14.8, 17.8]) {
      for (const wx of [-3.1, 0.9, 4.6]) {
        addWindowBalconyUnit(mbStoneVols, mbMetalRail, mbGlassWin, wx, fy, 10.04, 0.0, 1.80, 2.15, colTravertine, colCorten, colWarmGlass, fy < 17.5);
      }
    }

    // --- VOLUME 4: PLAZA COMERCIAL LATERAL GRANJA (X = +6.8 .. +32.0, Z = -9.5 .. +10.0, H = 12.4m) ---
    addFacadeReliefGrid(mbBrickVols, {
      origin: [0, 0, 10.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: 6.8, u1: 32.0, y0: 0.16, y1: 12.4, nu: 108, ny: 44,
      rgba: colPlazaOchre, coursePeriod: 0.60, blockPeriod: 1.25, groundY: 0.16,
    });
    addFacadeReliefGrid(mbStoneVols, {
      origin: [0, 0, -9.5], uAxis: [-1, 0, 0], nAxis: [0, 0, -1],
      u0: -32.0, u1: 27.2, y0: 0.16, y1: 12.4, nu: 116, ny: 38,
      rgba: colCanteraGold, coursePeriod: 0.68, blockPeriod: 1.35, groundY: 0.16,
    });
    mbBrickVols.addBox(19.4, 6.28, 0.2, 25.0, 12.24, 19.3, colPlazaOchre, { groundY: 0.16, skipBottom: true });

    // Vehicular parking cochera gate at X = +16.5 + 4 Striped Commercial Storefront Awnings (Toldos) & Vitrines!
    mbWoodPorton.addBox(16.5, 0.16 + 1.35, 10.06, 3.6, 2.70, 0.12, colParota, { groundY: 0.16, skipBottom: true });
    for (const [ax, baseAwningCol] of [[10.8, colBrickRed], [22.2, colCicloviaJade], [26.8, colAccentOrange], [-9.8, colBrickRed]]) {
      mbGlassWin.addBox(ax, 0.16 + 1.48, 10.05, 3.4, 2.45, 0.08, colWarmGlass, { groundY: 0.16, skipBottom: true });
      for (let s = 0; s < 6; s++) {
        const x0s = ax - 1.8 + s * 0.60, x1s = x0s + 0.60;
        const c = s % 2 === 0 ? baseAwningCol : colTravertine;
        mbBrickVols.addFlatQuad([x0s, 3.35, 10.04], [x0s, 2.72, 11.45], [x1s, 2.72, 11.45], [x1s, 3.35, 10.04], c, { groundY: 2.5 });
      }
    }
    for (const fy of [4.4, 8.2]) {
      for (const wx of [9.8, 14.5, 19.5, 24.5, 29.2]) {
        addWindowBalconyUnit(mbBrickVols, mbMetalRail, mbGlassWin, wx, fy, 10.04, 0.0, 1.75, 2.15, colTravertine, colBlackSteel, colWarmGlass, true);
      }
    }

    childNodes.push(scene.addNode({ name: "facade_buildings_row", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_rooftops — Waterproofed Roof Decks, Parapets, Industrial HVAC
  //    Chillers & Ducts, Warm Copper Solar Heaters, Tinacos & Skylight Domes!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const mbRoof = grp.addPrimitive(matBrickAwning, "azotea_waterproof_decks_and_parapets");
    const mbEquip = grp.addPrimitive(matMetal, "azotea_hvac_chillers_solar_and_tinacos");
    const mbDomes = grp.addPrimitive(matGlow, "azotea_warm_skylight_domes");

    const roofs = [
      { cx: -20.85, cz: 0.2, wx: 12.2, dz: 18.8, y: 13.42, col: colAzoteaRed, pCol: colTravertine },
      { cx: -9.75, cz: 0.2, wx: 9.0, dz: 18.8, y: 16.22, col: colAzoteaRed, pCol: colBrickRed },
      { cx: 0.9, cz: 0.2, wx: 11.2, dz: 18.8, y: 20.82, col: colAzoteaCream, pCol: colBoardConcrete },
      { cx: 19.4, cz: 0.2, wx: 24.6, dz: 18.8, y: 12.42, col: colAzoteaRed, pCol: colPlazaOchre },
    ];
    for (const r of roofs) {
      addSurfaceGrid(mbRoof, {
        x0: r.cx - r.wx * 0.5, x1: r.cx + r.wx * 0.5,
        z0: r.cz - r.dz * 0.5, z1: r.cz + r.dz * 0.5,
        nx: 12, nz: 14, yBase: r.y,
        rgba: r.col, rgbaAlt: shadeColor(r.col, 0.94),
        tileSize: 1.6, groundY: r.y - 1.0,
      });
      const hx = r.wx * 0.5, hz = r.dz * 0.5;
      mbRoof.addBox(r.cx, r.y + 0.45, r.cz + hz, r.wx + 0.28, 0.90, 0.28, r.pCol, { groundY: r.y });
      mbRoof.addBox(r.cx, r.y + 0.45, r.cz - hz, r.wx + 0.28, 0.90, 0.28, r.pCol, { groundY: r.y });
      mbRoof.addBox(r.cx - hx, r.y + 0.45, r.cz, 0.28, 0.90, r.dz, r.pCol, { groundY: r.y });
      mbRoof.addBox(r.cx + hx, r.y + 0.45, r.cz, 0.28, 0.90, r.dz, r.pCol, { groundY: r.y });
    }

    // HVAC Chillers & Spiral Ductwork + Ribbed Tinacos + Warm Copper Solar Water Heaters
    for (const [hx, hy, hz] of [[0.9, 20.82, 3.5], [14.0, 12.42, 2.5], [24.0, 12.42, 2.5]]) {
      mbRoof.addBox(hx, hy + 0.62, hz, 2.2, 1.24, 1.5, colAzoteaCream, { groundY: hy });
      for (const fx of [-0.55, 0.55]) {
        mbEquip.addRing(hx + fx, hy + 1.24, hz, 0.34, 0.42, 0.15, 14, colBlackSteel, { groundY: hy });
      }
      mbEquip.addBox(hx, hy + 0.42, hz - 1.6, 0.72, 0.56, 1.8, colBoardConcrete, { groundY: hy });
    }
    for (const [tx, ty, tz] of [[-22.5, 13.42, -4.5], [-10.0, 16.22, -4.5], [0.9, 20.82, -5.2], [11.5, 12.42, -4.5], [20.5, 12.42, -4.5], [27.5, 12.42, -4.5]]) {
      mbRoof.addBox(tx, ty + 0.34, tz, 1.2, 0.68, 1.2, colAzoteaCream, { groundY: ty });
      mbEquip.addLathe(
        tx, ty + 0.68, tz,
        [[0.55, 0], [0.57, 0.38], [0.54, 0.45], [0.57, 0.90], [0.54, 0.98], [0.56, 1.18], [0.20, 1.40], [0, 1.44]],
        14, colBlackSteel, { groundY: ty }
      );
    }
    for (const [sx, sy, sz] of [[-19.0, 13.42, 2.0], [-9.8, 16.22, 2.0], [17.5, 12.42, -2.5], [23.5, 12.42, -2.5]]) {
      mbEquip.addTube([[sx - 0.85, sy + 1.15, sz - 0.50], [sx + 0.85, sy + 1.15, sz - 0.50]], 0.21, 12, colAzoteaCream, { groundY: sy });
      for (let t = 0; t < 12; t++) {
        mbEquip.addTube([[sx - 0.72 + t * 0.13, sy + 1.05, sz - 0.42], [sx - 0.72 + t * 0.13, sy + 0.16, sz + 0.70]], 0.032, 6, colCopper, { groundY: sy });
      }
    }
    for (const [dx, dy, dz] of [[-21.0, 13.42, 5.0], [0.9, 20.82, 6.8], [18.0, 12.42, 5.5], [27.0, 12.42, 5.5]]) {
      mbRoof.addBox(dx, dy + 0.16, dz, 1.5, 0.32, 1.5, colAzoteaCream, { groundY: dy });
      mbDomes.addSphere(dx, dy + 0.32, dz, 0.65, 0.34, 0.65, 7, 12, colTactile, { groundY: dy, aoStrength: 0.08 });
    }

    childNodes.push(scene.addNode({ name: "azotea_rooftops", mesh: grp.index }));
  }

  // =========================================================================
  // 6. tree_wells_jacaranda — 9 Sculpted Jacaranda & Primavera Street-Canopy
  //    Trees in Recessed Basalt Banqueta Wells (OFF Asphalt & Ciclovía!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("tree_wells_jacaranda");
    const mbWells = grp.addPrimitive(matStone, "recessed_basalt_tree_wells");
    const mbBark = grp.addPrimitive(matWood, "jacaranda_roots_trunks_boughs");
    const mbCanopy = grp.addPrimitive(matBotanical, "jacaranda_and_primavera_canopies");

    const trees = [
      ...treeWellXs.map((tx, idx) => ({
        x: tx, z: 13.5, isJac: idx % 3 !== 1, h: 8.6 + (idx % 3) * 0.65, r: 2.9 + (idx % 2) * 0.35, s: 3101 + idx * 29,
      })),
      ...sideTreeZs.map((tz, idx) => ({
        x: -29.35, z: tz, isJac: idx === 0, h: 8.4, r: 2.8, s: 3401 + idx * 41,
      })),
    ];

    for (const tr of trees) {
      mbWells.addBox(tr.x, 0.05, tr.z, 1.38, 0.06, 1.24, colMortar, { skipBottom: true });
      mbWells.addCorniceProfile(tr.x, 0.16, tr.z, 1.44, 0.12, null, colBasaltCurb, {
        wrapRect: [1.42, 1.28],
        height: 0.18,
        groundY: 0.16,
      });
      addJacarandaStreetTree(
        mbBark, mbCanopy,
        tr.x, 0.08, tr.z,
        tr.h, tr.r,
        colBark,
        tr.isJac ? colJacarandaTop : colPrimaveraTop,
        tr.isJac ? colJacarandaDeep : colPrimaveraDeep,
        tr.s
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
    builderScript: "build_C170.mjs",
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

buildC170();
