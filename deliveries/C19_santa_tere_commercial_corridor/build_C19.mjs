#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C19 - Santa Tere Corredor Comercial y Mercado Tradicional
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Urban & architectural fidelity (Calle Andres Teran & Pedro Buzeta, Barrio de Santa Tere, GDL):
 *   - 32 x 14.5 x 170 m bustling neighborhood shopping corridor grounded strictly at Y = 0.000 m
 *   - Two-lane asphalt street + mid-corridor cross-street intersection with 4 chamfered ochavo corners,
 *     empedrado gutter strips, speed-calming topes, crosswalks, and quarry-tile market sidewalks
 *   - 16 varied 2-to-3 story North storefronts (fabric bolts, shoe displays, birrieria, balconies, tinacos)
 *   - 18-bay arched Mercado Municipal de Santa Tere portales + 14.4 m clerestory market roof monitor
 *     & 8 traditional South commercial portal buildings
 *   - Vertex-sharing sinusoidal corrugated metal & striped canvas shop awnings on wrought-iron trusses
 *   - Hand-painted rotulo signage fascias, perpendicular blade signs & 3D shop emblems
 *   - Tiered sidewalk fruit displays, corner taco & birria stands with vaporera pots, trompos & stools
 *   - 16 neighborhood Ficus & Primavera shade trees in stone planters
 *   - 14 concrete utility poles with cross-arms, transformers, catenary wires & warm amber streetlamps
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "C19";
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards || []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function aoShade(y, ny, groundY = 0.0, aoStr = 0.36, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.2));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir * extra, 0.24, 1.06);
}

/**
 * Vertex-sharing vertical lathe around (cx, y0, cz).
 */
function addSharedLatheY(mb, cx, y0, cz, profileRY, segs, rgba, opts = {}) {
  const nSeg = Math.max(4, segs);
  const phase = opts.phase ?? 0.0;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;
  const nPts = profileRY.length;
  if (nPts < 2) return;

  const norms = [];
  for (let s = 0; s < nPts; s++) {
    let nrSum = 0;
    let nySum = 0;
    if (s > 0) {
      const dr = profileRY[s][0] - profileRY[s - 1][0];
      const dy = profileRY[s][1] - profileRY[s - 1][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    if (s < nPts - 1) {
      const dr = profileRY[s + 1][0] - profileRY[s][0];
      const dy = profileRY[s + 1][1] - profileRY[s][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    const nl = Math.hypot(nrSum, nySum) || 1;
    norms.push([nrSum / nl, nySum / nl]);
  }

  const ringStarts = [];
  let accumV = 0;
  for (let s = 0; s < nPts; s++) {
    if (s > 0) {
      accumV += Math.hypot(
        profileRY[s][0] - profileRY[s - 1][0],
        profileRY[s][1] - profileRY[s - 1][1]
      );
    }
    const [r, py] = profileRY[s];
    const [nr, ny] = norms[s];
    const wy = y0 + py;
    const col = shadeColor(rgba, aoShade(wy, ny, groundY, aoStr, extra));
    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(
        cx + r * ca,
        wy,
        cz + r * sa,
        nr * ca,
        ny,
        nr * sa,
        i / nSeg,
        accumV * 0.6,
        col
      );
    }
  }

  for (let s = 0; s < nPts - 1; s++) {
    const r0 = profileRY[s][0];
    const r1 = profileRY[s + 1][0];
    const a0 = ringStarts[s];
    const b0 = ringStarts[s + 1];
    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    if (deg0 && deg1) continue;
    for (let i = 0; i < nSeg; i++) {
      if (deg0) mb.addTriangle(a0 + i, b0 + i, b0 + i + 1);
      else if (deg1) mb.addTriangle(a0 + i, b0 + i, a0 + i + 1);
      else mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }
}

/**
 * Vertex-sharing sinusoidal corrugated metal or striped canvas shop awning projecting from wallX
 * along normalX (+1 for North/-X row facing +X; -1 for South/+X row facing -X).
 */
function addCorrugatedAwning(mbSheet, mbIron, wallX, yHigh, yLow, z0, z1, projX, normalX, colA, colB, ironCol, waves = 14) {
  const spanZ = z1 - z0;
  const nZ = Math.max(6, waves * 2);
  const amp = 0.038;
  const thick = 0.024;
  const xStart = wallX;
  const xEnd = wallX + normalX * projX;

  // Top & underside shared-vertex corrugated grids
  for (const surf of [1, -1]) {
    const yOff = surf > 0 ? 0.0 : -thick;
    const row0 = mbSheet.vertexCount;
    for (let iz = 0; iz <= nZ; iz++) {
      const tz = iz / nZ;
      const pz = z0 + tz * spanZ;
      const wave = Math.sin(tz * waves * Math.PI);
      const dWaveDz = ((waves * Math.PI) / spanZ) * Math.cos(tz * waves * Math.PI) * amp;
      const slopeDyDx = (yLow - yHigh) / (normalX * projX);
      let nx = -slopeDyDx * surf;
      let ny = 1.0 * surf;
      let nz = -dWaveDz * surf;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;

      const stripeIdx = Math.floor(tz * 7.999);
      const baseC = stripeIdx % 2 === 0 ? colA : colB;
      const shade = surf > 0 ? 0.96 + 0.08 * wave : 0.68;
      mbSheet.addVertex(xStart, yHigh + wave * amp + yOff, pz, nx, ny, nz, tz * 4, 0, shadeColor(baseC, shade));
    }
    const row1 = mbSheet.vertexCount;
    for (let iz = 0; iz <= nZ; iz++) {
      const tz = iz / nZ;
      const pz = z0 + tz * spanZ;
      const wave = Math.sin(tz * waves * Math.PI);
      const dWaveDz = ((waves * Math.PI) / spanZ) * Math.cos(tz * waves * Math.PI) * amp;
      const slopeDyDx = (yLow - yHigh) / (normalX * projX);
      let nx = -slopeDyDx * surf;
      let ny = 1.0 * surf;
      let nz = -dWaveDz * surf;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;

      const stripeIdx = Math.floor(tz * 7.999);
      const baseC = stripeIdx % 2 === 0 ? colA : colB;
      const shade = surf > 0 ? 0.92 + 0.08 * wave : 0.64;
      mbSheet.addVertex(xEnd, yLow + wave * amp + yOff, pz, nx, ny, nz, tz * 4, 1, shadeColor(baseC, shade));
    }

    for (let iz = 0; iz < nZ; iz++) {
      const flip = (normalX > 0) !== (surf > 0);
      if (!flip) {
        mbSheet.addQuad(row0 + iz, row0 + iz + 1, row1 + iz + 1, row1 + iz);
      } else {
        mbSheet.addQuad(row0 + iz, row1 + iz, row1 + iz + 1, row0 + iz + 1);
      }
    }
  }

  // Front valance fascia bar + contrasting stripe + tubular wrought-iron support triangular trusses
  const zMid = (z0 + z1) * 0.5;
  mbSheet.addBox(xEnd, yLow - 0.10, zMid, 0.03, 0.19, spanZ, shadeColor(colA, 0.92), {
    groundY: 0.24,
  });
  mbSheet.addBox(xEnd + normalX * 0.012, yLow - 0.15, zMid, 0.018, 0.055, spanZ - 0.04, colB, {
    groundY: 0.24,
  });

  const bracketZs = spanZ > 5.0 ? [z0 + 0.35, zMid, z1 - 0.35] : [z0 + 0.35, z1 - 0.35];
  for (const bz of bracketZs) {
    mbIron.addTube(
      [
        [wallX, yLow - 0.72, bz],
        [xEnd - normalX * 0.08, yLow - 0.04, bz],
        [wallX, yLow - 0.04, bz],
      ],
      0.022,
      4,
      ironCol,
      { groundY: 0.24 }
    );
  }
}

/**
 * Watertight arched portal opening running parallel to the Z corridor axis
 * (facing along normalX: +1 or -1).
 */
function addCorridorArchBay(mb, cx, y0, cz, baySpanZ, archSpanZ, springH, totalH, depthX, normalX, rgba, opts = {}) {
  const yaw = normalX > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const segs = opts.segs ?? 8;
  const pierW = Math.max(0.16, (baySpanZ - archSpanZ) * 0.5);
  const halfB = baySpanZ * 0.5;
  const halfA = archSpanZ * 0.5;
  const halfD = depthX * 0.5;
  const groundY = opts.groundY ?? 0.24;

  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  for (const side of [-1, 1]) {
    const px = side * (halfA + pierW * 0.5);
    const wp = xf(px, springH * 0.5, 0);
    mb.addBox(wp[0], wp[1], wp[2], pierW, springH, depthX, rgba, { yaw, groundY });
  }

  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const ix0 = Math.cos(a0) * halfA;
    const iy0 = springH + Math.sin(a0) * halfA;
    const ix1 = Math.cos(a1) * halfA;
    const iy1 = springH + Math.sin(a1) * halfA;
    const xTop0 = halfB - (i / segs) * baySpanZ;
    const xTop1 = halfB - ((i + 1) / segs) * baySpanZ;

    const fi0 = xf(ix0, iy0, halfD);
    const fi1 = xf(ix1, iy1, halfD);
    const ft0 = xf(xTop0, totalH, halfD);
    const ft1 = xf(xTop1, totalH, halfD);
    mb.addFlatQuad(fi0, ft0, ft1, fi1, rgba, { groundY });

    const bi0 = xf(ix0, iy0, -halfD);
    const bi1 = xf(ix1, iy1, -halfD);
    const bt0 = xf(xTop0, totalH, -halfD);
    const bt1 = xf(xTop1, totalH, -halfD);
    mb.addFlatQuad(bi1, bt1, bt0, bi0, rgba, { groundY });

    mb.addFlatQuad(bi0, fi0, fi1, bi1, shadeColor(rgba, 0.80), { groundY, extraAO: 0.84 });
    mb.addFlatQuad(ft0, bt0, bt1, ft1, rgba, { groundY });
  }

  for (const side of [-1, 1]) {
    const xIn = side * halfA;
    const xOut = side * halfB;
    const fA = xf(xIn, springH, halfD);
    const fB = xf(xOut, springH, halfD);
    const fC = xf(xOut, totalH, halfD);
    if (side > 0) mb.addFlatQuad(fA, fB, fC, fC, rgba, { groundY });
    else mb.addFlatQuad(fB, fA, fC, fC, rgba, { groundY });

    const bA = xf(xIn, springH, -halfD);
    const bB = xf(xOut, springH, -halfD);
    const bC = xf(xOut, totalH, -halfD);
    if (side > 0) mb.addFlatQuad(bB, bA, bC, bC, rgba, { groundY });
    else mb.addFlatQuad(bA, bB, bC, bC, rgba, { groundY });

    const p0 = xf(xOut, springH, halfD);
    const p1 = xf(xOut, springH, -halfD);
    const p2 = xf(xOut, totalH, -halfD);
    const p3 = xf(xOut, totalH, halfD);
    if (side > 0) mb.addFlatQuad(p0, p1, p2, p3, rgba, { groundY });
    else mb.addFlatQuad(p1, p0, p3, p2, rgba, { groundY });
  }

  if (opts.trimColor) {
    const trimR = halfA + 0.08;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (Math.PI * i) / segs;
      pts.push(xf(Math.cos(a) * trimR, springH + Math.sin(a) * trimR, halfD + 0.04));
    }
    mb.addTube(pts, 0.09, 4, opts.trimColor, { groundY });
    const kp = xf(0, springH + trimR + 0.08, 0);
    mb.addBox(kp[0], kp[1], kp[2], 0.28, 0.36, depthX + 0.18, shadeColor(opts.trimColor, 1.06), {
      yaw,
      groundY,
    });
  }
}

/**
 * Adds an upper-floor Guadalajara wrought-iron balcony & French window opening facing along normalX.
 */
function addUpperBalconyWindow(mbStone, mbIron, mbGlass, wallX, floorY, cz, winW, winH, normalX, trimCol, ironCol, glassCol) {
  const bx = wallX + normalX * 0.34;
  mbStone.addBox(bx, floorY - 0.08, cz, 0.68, 0.16, winW + 0.56, trimCol, { groundY: 0.24 });
  for (const dz of [-(winW * 0.36), winW * 0.36]) {
    mbStone.addBox(wallX + normalX * 0.24, floorY - 0.26, cz + dz, 0.48, 0.20, 0.18, shadeColor(trimCol, 0.88), {
      groundY: 0.24,
    });
  }
  mbStone.addBox(wallX + normalX * 0.06, floorY + winH * 0.5, cz, 0.14, winH + 0.24, winW + 0.28, trimCol, {
    groundY: 0.24,
  });
  mbGlass.addBox(wallX + normalX * 0.10, floorY + winH * 0.5, cz, 0.10, winH, winW, glassCol, {
    groundY: 0.24,
  });

  const railX = wallX + normalX * 0.64;
  const span = winW + 0.48;
  mbIron.addBox(railX, floorY + 0.96, cz, 0.045, 0.045, span, ironCol, { groundY: 0.24 });
  mbIron.addBox(railX, floorY + 0.10, cz, 0.04, 0.04, span, ironCol, { groundY: 0.24 });
  for (const sz of [-1, 1]) {
    mbIron.addBox(wallX + normalX * 0.32, floorY + 0.96, cz + sz * span * 0.5, 0.64, 0.045, 0.045, ironCol, {
      groundY: 0.24,
    });
  }
  const nPick = 5;
  for (let p = 0; p <= nPick; p++) {
    const pz = cz - span * 0.5 + (span * p) / nPick;
    mbIron.addCylinder(railX, floorY + 0.08, pz, 0.018, 0.018, 0.88, 4, ironCol, {
      capTop: false,
      capBottom: false,
      groundY: 0.24,
    });
  }
}

/**
 * Adds a tiered Santa Tere sidewalk fruit & produce stand under a colorful 8-rib umbrella.
 */
function addFruitProduceStand(mbWood, mbProduce, mbCanopy, mbIron, cx, y0, cz, facingX, cols, seed) {
  const rng = makeRng(seed);
  for (const sz of [-0.95, 0.95]) {
    mbWood.addBox(cx, y0 + 0.44, cz + sz, 0.92, 0.88, 0.08, cols.oakWood, { groundY: y0 });
  }
  const shelfAngles = [
    [y0 + 0.54, cx + facingX * 0.16],
    [y0 + 0.86, cx - facingX * 0.14],
  ];
  const fruitPalette = [cols.terracotta, cols.marigold, cols.crimson, cols.jadeGreen, cols.amberGlow];

  for (let tier = 0; tier < 2; tier++) {
    const [sy, sxPos] = shelfAngles[tier];
    mbWood.addBox(sxPos, sy, cz, 0.54, 0.05, 2.08, cols.pineWood, { groundY: y0 });
    for (let c = 0; c < 4; c++) {
      const boxZ = cz - 0.72 + c * 0.48;
      const crateCol = c % 2 === 0 ? cols.pineWood : cols.oakWood;
      mbWood.addBox(sxPos, sy + 0.09, boxZ, 0.46, 0.14, 0.42, crateCol, { groundY: y0 });
      const fCol = fruitPalette[(c + tier * 2 + Math.floor(rng() * 3)) % fruitPalette.length];
      for (const [fx, fz, fy] of [
        [-0.08, -0.08, 0.18],
        [0.08, 0.08, 0.18],
        [0.0, -0.01, 0.25],
      ]) {
        mbProduce.addSphere(
          sxPos + fx,
          sy + fy,
          boxZ + fz,
          0.11,
          0.085 + 0.03 * rng(),
          0.11,
          4,
          6,
          shadeColor(fCol, 0.90 + 0.18 * rng()),
          { groundY: y0 }
        );
      }
    }
  }

  // Woven canasta baskets on sidewalk beside stand
  for (const sz of [-1.24, 1.24]) {
    addSharedLatheY(
      mbWood,
      cx + facingX * 0.18,
      y0,
      cz + sz,
      [
        [0.18, 0.0],
        [0.26, 0.34],
        [0.23, 0.36],
        [0.14, 0.06],
        [0.0, 0.06],
      ],
      8,
      cols.cantera,
      { groundY: y0 }
    );
    mbProduce.addSphere(cx + facingX * 0.18, y0 + 0.34, cz + sz, 0.21, 0.11, 0.21, 4, 7, cols.marigold, {
      groundY: y0,
    });
  }

  // Tall market umbrella pole & 8-panel colorful umbrella canopy
  mbIron.addCylinder(cx - facingX * 0.05, y0, cz, 0.028, 0.026, 2.58, 6, cols.asphaltIron, { groundY: y0 });
  const uCol = seed % 2 === 0 ? cols.terracotta : cols.jadeGreen;
  addSharedLatheY(
    mbCanopy,
    cx - facingX * 0.05,
    y0 + 2.24,
    cz,
    [
      [1.38, 0.0],
      [1.32, 0.08],
      [0.72, 0.30],
      [0.05, 0.42],
      [0.0, 0.44],
    ],
    8,
    uCol,
    { groundY: y0, aoStrength: 0.16 }
  );
}

/**
 * Adds an iconic Santa Tere corner/sidewalk Taco & Birria stand (puesto de birria y tacos)
 * with stainless counter, copper cazo, vaporera steamer pot, trompo al pastor, stools & tarp canopy!
 */
function addTacoBirriaStand(mbMetal, mbWood, mbCanopy, mbProduce, cx, y0, cz, cols, tarpCol) {
  // Stainless steel cart counter + lower painted sheet-metal skirt
  mbCanopy.addBox(cx, y0 + 0.44, cz, 1.16, 0.84, 2.24, tarpCol, { groundY: y0 });
  mbMetal.addBox(cx, y0 + 0.90, cz, 1.26, 0.09, 2.36, cols.galvanized, { groundY: y0 });
  // Customer fold-down condiment shelf + 3 ceramic salsa bowls
  mbMetal.addBox(cx + (cx < 0 ? 0.72 : -0.72), y0 + 0.84, cz, 0.24, 0.03, 2.10, cols.galvanized, {
    groundY: y0,
  });
  const shelfX = cx + (cx < 0 ? 0.72 : -0.72);
  for (const [bz, sCol] of [
    [-0.55, cols.crimson],
    [0.0, cols.jadeGreen],
    [0.55, cols.marigold],
  ]) {
    addSharedLatheY(
      mbProduce,
      shelfX,
      y0 + 0.86,
      cz + bz,
      [
        [0.06, 0.0],
        [0.10, 0.07],
        [0.08, 0.08],
        [0.0, 0.03],
      ],
      7,
      sCol,
      { groundY: y0 }
    );
  }

  // Domed birria vaporera cauldron + concave copper cazo + hardwood chopping tronco + trompo al pastor!
  addSharedLatheY(
    mbMetal,
    cx,
    y0 + 0.94,
    cz - 0.68,
    [
      [0.24, 0.0],
      [0.26, 0.36],
      [0.28, 0.39],
      [0.22, 0.46],
      [0.05, 0.50],
      [0.0, 0.52],
    ],
    10,
    cols.galvanized,
    { groundY: y0 }
  );
  // Hardwood butcher block (tronco)
  mbWood.addCylinder(cx, y0 + 0.94, cz, 0.22, 0.21, 0.22, 10, cols.oakWood, { groundY: y0 });
  // Vertical trompo al pastor spit & roasted seasoned cone
  mbMetal.addBox(cx - (cx < 0 ? 0.16 : -0.16), y0 + 1.24, cz + 0.68, 0.38, 0.58, 0.42, cols.galvanized, {
    groundY: y0,
  });
  addSharedLatheY(
    mbProduce,
    cx + (cx < 0 ? 0.08 : -0.08),
    y0 + 0.98,
    cz + 0.68,
    [
      [0.06, 0.0],
      [0.16, 0.36],
      [0.11, 0.44], // pineapple crown on top!
      [0.0, 0.48],
    ],
    8,
    cols.terracotta,
    { groundY: y0 }
  );

  // 4 tubular steel canopy corner poles + pitched canvas tarp canopy
  for (const sx of [-0.62, 0.62]) {
    for (const sz of [-1.18, 1.18]) {
      mbMetal.addCylinder(cx + sx, y0, cz + sz, 0.022, 0.022, 2.38, 5, cols.asphaltIron, { groundY: y0 });
    }
  }
  mbCanopy.addGabledRoof(cx, y0 + 2.34, cz, 1.65, 0.42, 2.75, tarpCol, {
    overhang: 0.18,
    thickness: 0.06,
    groundY: y0,
  });

  // 3 colorful street stools (banquitos) alongside the taco stand
  const stoolX = cx + (cx < 0 ? 1.12 : -1.12);
  for (const sz of [-0.68, 0.0, 0.68]) {
    mbCanopy.addCylinder(stoolX, y0 + 0.44, cz + sz, 0.16, 0.15, 0.05, 8, cols.marigold, { groundY: y0 });
    for (const lx of [-0.10, 0.10]) {
      for (const lz of [-0.10, 0.10]) {
        mbMetal.addCylinder(stoolX + lx, y0, cz + sz + lz, 0.014, 0.016, 0.44, 4, cols.asphaltIron, {
          groundY: y0,
        });
      }
    }
  }
}

function buildC19() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C19_Santa_Tere_Corredor_Comercial_Mercado");

  // Authentic Guadalajara Barrio de Santa Tere PBR Materials (Zero-Blue!)
  const matAsphalt = scene.addMaterial("Asfalto_Y_Empedrado_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.90,
  });
  const matSidewalk = scene.addMaterial("Banqueta_Cantera_Y_Losa", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matStucco = scene.addMaterial("Estuco_Tradicional_SantaTere", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matCanteraTrim = scene.addMaterial("Cantera_Cornisas_Portales", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matCorrugated = scene.addMaterial("Lamina_Acero_Toldos_Cortinas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.56,
    roughnessFactor: 0.38,
  });
  const matRotuloSign = scene.addMaterial("Rotulos_Pintados_A_Mano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.52,
  });
  const matWroughtIron = scene.addMaterial("Hierro_Forjado_Postes_Cables", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.62,
    roughnessFactor: 0.46,
  });
  const matWoodProduce = scene.addMaterial("Madera_Huacales_Frutas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matFoliage = scene.addMaterial("Arboles_Ficus_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matWarmGlass = scene.addMaterial("Vidrio_Vitrinas_Calido", {
    baseColorFactor: [1, 0.90, 0.72, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.24,
    emissiveFactor: [0.18, 0.11, 0.04],
  });
  const matLampGlow = scene.addMaterial("Luminaria_Ambar_SantaTere", {
    baseColorFactor: [1, 0.88, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Zero-Blue Linear Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    terracotta: hexToLinear("#D95B26"),
    marigold: hexToLinear("#E8B73F"),
    cantera: hexToLinear("#DFC6A6"),
    creamLight: hexToLinear("#EFE2CC"),
    ochreTrim: hexToLinear("#C49A6C"),
    asphaltIron: hexToLinear("#3A3632"),
    asphaltDark: hexToLinear("#2C2926"),
    cobbleStone: hexToLinear("#6E6256"),
    crimson: hexToLinear("#C83E2B"),
    clayTile: hexToLinear("#B6472A"),
    jadeGreen: hexToLinear("#2D6A4F"),
    jadeDeep: hexToLinear("#1E4B37"),
    galvanized: hexToLinear("#C4BEB4"),
    shutterDark: hexToLinear("#5C554E"),
    oakWood: hexToLinear("#7C5333"),
    pineWood: hexToLinear("#BA8B57"),
    concretePole: hexToLinear("#B8AE9E"),
    warmGlass: hexToLinear("#6E533B"),
    amberGlow: hexToLinear("#FFB74D"),
  };

  // Corridor splits into Block A (Z in [-84.0, -5.6]) and Block B (Z in [+5.6, +84.0])
  // around the lively Santa Tere cross-street intersection (Z in [-5.6, +5.6])!
  const blockSpans = [
    [-84.0, -5.6],
    [5.6, 84.0],
  ];
  const swY = 0.24;
  const childNodes = [];

  // Record storefront descriptors so awnings & hand-painted rotulos align 100% accurately!
  const awningSpecs = [];
  const signSpecs = [];

  // =========================================================================
  // PART 1: Asphalt_And_Busy_Sidewalks (32.0 x 170.0 m grounded at Y = 0.0000 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Asphalt_And_Busy_Sidewalks");
    const mbRoad = grp.addPrimitive(matAsphalt, "santa_tere_asphalt_and_gutters");
    const mbWalk = grp.addPrimitive(matSidewalk, "busy_sidewalks_curbs_crosswalks");

    // Full 32.0 x 170.0 m base roadway slab resting strictly at Y = 0.0000 m (cy = 0.05, sy = 0.10)
    mbRoad.addBox(0, 0.05, 0, 32.0, 0.10, 170.0, cols.asphaltDark, {
      groundY: 0.0,
      aoStrength: 0.22,
    });
    // Crowned center asphalt wear lane + empedrado stone gutter strips along curbs
    mbRoad.addBox(0, 0.106, 0, 8.6, 0.014, 170.0, cols.asphaltIron, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbRoad.addBox(sx * 4.75, 0.105, 0, 0.85, 0.012, 169.6, cols.cobbleStone, { groundY: 0.0 });
    }

    // Dashed marigold-ochre lane divider dashes along both blocks
    for (const [zA, zB] of blockSpans) {
      for (let z = zA + 7.0; z <= zB - 7.0; z += 5.2) {
        mbWalk.addBox(0, 0.115, z, 0.16, 0.008, 2.6, cols.marigold, { groundY: 0.0 });
      }
    }

    // 4 Zebra Pedestrian Crosswalks (both corridor ends + intersection approaches) + 2 cross-street crosswalks
    for (const cz of [-80.5, -7.8, 7.8, 80.5]) {
      for (let sx = -4.0; sx <= 4.01; sx += 0.90) {
        mbWalk.addBox(sx, 0.116, cz, 0.46, 0.010, 3.0, cols.creamLight, { groundY: 0.0 });
      }
    }
    for (const cx of [-7.6, 7.6]) {
      for (let sz = -3.8; sz <= 3.81; sz += 0.90) {
        mbWalk.addBox(cx, 0.116, sz, 2.8, 0.010, 0.46, cols.creamLight, { groundY: 0.0 });
      }
    }

    // 2 Traditional Mexican speed-calming topes with marigold warning chevrons
    for (const tz of [-44.5, 44.5]) {
      mbRoad.addBox(0, 0.125, tz, 9.8, 0.055, 0.95, cols.asphaltIron, { groundY: 0.0 });
      for (let sx = -4.2; sx <= 4.21; sx += 1.05) {
        mbWalk.addBox(sx, 0.155, tz, 0.42, 0.010, 0.86, cols.marigold, { groundY: 0.0 });
      }
    }

    // 4 Busy Sidewalk Quadrants (X in [-16.0, -5.2] and [+5.2, +16.0] on Block A & Block B, top Y = 0.24 m)
    for (const sx of [-1, 1]) {
      for (const [zA, zB] of blockSpans) {
        const zEdgeA = zA < 0 ? -85.0 : zA;
        const zEdgeB = zB > 0 ? 85.0 : zB;
        const lenZ = zEdgeB - zEdgeA;
        const midZ = (zEdgeA + zEdgeB) * 0.5;
        const midX = sx * 10.6; // spans 5.2 .. 16.0 -> width = 10.8 m

        mbWalk.addBox(midX, 0.17, midZ, 10.8, 0.14, lenZ, cols.cantera, {
          groundY: 0.10,
          aoStrength: 0.24,
        });
        // Ochre/marigold painted curb nose stone along corridor street edge (X = +/- 5.32 m)
        mbWalk.addBox(sx * 5.32, 0.18, midZ, 0.28, 0.145, lenZ, cols.ochreTrim, { groundY: 0.10 });
        // Cross-street intersection curb stone + tactile yellow accessibility ramp
        const crossCurbZ = zA < 0 ? zEdgeB - 0.14 : zEdgeA + 0.14;
        mbWalk.addBox(midX, 0.18, crossCurbZ, 10.8, 0.145, 0.28, cols.ochreTrim, { groundY: 0.10 });
        mbWalk.addBox(sx * 6.4, 0.244, crossCurbZ - Math.sign(crossCurbZ) * 0.55, 1.4, 0.012, 0.90, cols.marigold, {
          groundY: 0.10,
        });

        // Decorative terracotta quarry-tile promenade carpet along sidewalks
        const tileCol = sx > 0 && zA < 0 ? cols.crimson : cols.ochreTrim;
        for (let pz = zEdgeA + 3.5; pz <= zEdgeB - 3.5; pz += 4.8) {
          mbWalk.addBox(sx * 8.2, 0.243, pz, 1.85, 0.010, 2.40, tileCol, { groundY: 0.10 });
        }
        // Cast-iron storm drain grates nestled into curb gutter
        for (const gz of [midZ - 24.0, midZ, midZ + 24.0]) {
          mbRoad.addBox(sx * 4.92, 0.112, gz, 0.48, 0.014, 0.92, cols.asphaltDark, { groundY: 0.0 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Asphalt_And_Busy_Sidewalks", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: North_Storefront_Facade_Row (16 Varied 2-to-3 Story Santa Tere Buildings on -X)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Storefront_Facade_Row");
    const mbWall = grp.addPrimitive(matStucco, "north_storefront_stucco_facades");
    const mbTrim = grp.addPrimitive(matCanteraTrim, "north_cantera_pilasters_cornices_tiles");
    const mbMetal = grp.addPrimitive(matCorrugated, "north_shop_shutters_and_tinacos");
    const mbIron = grp.addPrimitive(matWroughtIron, "north_balcony_railings");
    const mbGlass = grp.addPrimitive(matWarmGlass, "north_shop_display_windows");

    const rng = makeRng(19019);
    const facadeColors = [
      cols.terracotta,
      cols.cantera,
      cols.marigold,
      cols.crimson,
      cols.creamLight,
      cols.jadeGreen,
      cols.terracotta,
      cols.marigold,
    ];

    let shopIdx = 0;
    for (const [zA, zB] of blockSpans) {
      const nBldgs = 8;
      const bSpanZ = (zB - zA) / nBldgs; // 9.80 m per building
      const wallFaceX = -10.2;
      const bldgDepthX = 5.75; // X in [-15.95, -10.2]

      for (let b = 0; b < nBldgs; b++) {
        const cz = zA + (b + 0.5) * bSpanZ;
        const isCorner = (zA < 0 && b === nBldgs - 1) || (zA > 0 && b === 0);
        const stories = isCorner || b % 3 === 1 ? 3 : 2;
        const bHeight = stories === 3 ? 11.4 + (b % 2) * 0.7 : 8.1 + (b % 3) * 0.45;
        const wallCol = facadeColors[(shopIdx + b) % facadeColors.length];
        const trimCol = b % 2 === 0 ? cols.cantera : cols.ochreTrim;

        // Main masonry building volume grounded on sidewalk Y = 0.24 m
        mbWall.addBox(
          wallFaceX - bldgDepthX * 0.5,
          swY + bHeight * 0.5,
          cz,
          bldgDepthX,
          bHeight,
          bSpanZ - 0.06,
          wallCol,
          { groundY: swY, aoStrength: 0.34 }
        );

        // Ground-floor stone water-table dado & dividing party-wall pilasters
        mbTrim.addBox(wallFaceX + 0.06, swY + 0.42, cz, 0.14, 0.84, bSpanZ - 0.04, trimCol, {
          groundY: swY,
        });
        for (const sz of [-1, 1]) {
          mbTrim.addBox(
            wallFaceX + 0.08,
            swY + bHeight * 0.5,
            cz + sz * (bSpanZ * 0.5 - 0.24),
            0.18,
            bHeight,
            0.44,
            trimCol,
            { groundY: swY }
          );
        }

        // Twin ground-floor commercial shop bays per building (Telas, Calzado, Birrieria, Merceria)
        for (const bayOffZ of [-bSpanZ * 0.24, bSpanZ * 0.24]) {
          const szBay = cz + bayOffZ;
          const bayW = bSpanZ * 0.40;
          // Recessed storefront display alcove + rolled-up steel shutter hood + warm shop glass
          mbTrim.addBox(wallFaceX + 0.07, swY + 1.85, szBay, 0.18, 3.55, bayW + 0.32, trimCol, {
            groundY: swY,
          });
          mbGlass.addBox(wallFaceX + 0.02, swY + 1.65, szBay, 0.12, 3.10, bayW, cols.warmGlass, {
            groundY: swY,
          });
          // Rolled-up corrugated steel security curtain box at top of bay (1 in 4 half-down)
          const halfShutter = (shopIdx + (bayOffZ > 0 ? 1 : 0)) % 5 === 3;
          const shH = halfShutter ? 1.25 : 0.46;
          mbMetal.addBox(
            wallFaceX + 0.12,
            swY + 3.42 - shH * 0.5,
            szBay,
            0.14,
            shH,
            bayW + 0.04,
            cols.galvanized,
            { groundY: swY }
          );

          // Upright colorful fabric bolts (rollos de tela) or shoe display shelves at storefront threshold!
          if (shopIdx % 2 === 0) {
            const boltCols = [cols.crimson, cols.marigold, cols.jadeGreen, cols.terracotta];
            for (let f = 0; f < 3; f++) {
              mbWall.addCylinder(
                wallFaceX + 0.26,
                swY,
                szBay - bayW * 0.32 + f * 0.26,
                0.10,
                0.095,
                1.32,
                7,
                boltCols[(shopIdx + f) % boltCols.length],
                { groundY: swY }
              );
            }
          } else {
            mbTrim.addBox(wallFaceX + 0.26, swY + 0.55, szBay, 0.32, 1.10, 0.92, cols.pineWood, {
              groundY: swY,
            });
          }
        }

        // Record awning & hand-painted rotulo fascia placements for this building
        const cAwnA = shopIdx % 3 === 0 ? cols.terracotta : shopIdx % 3 === 1 ? cols.jadeGreen : cols.crimson;
        const cAwnB = shopIdx % 2 === 0 ? cols.creamLight : cols.marigold;
        awningSpecs.push({
          wallX: wallFaceX + 0.10,
          yHigh: swY + 3.85,
          yLow: swY + 3.05,
          z0: cz - bSpanZ * 0.46,
          z1: cz + bSpanZ * 0.46,
          projX: 2.05,
          normalX: 1,
          colA: cAwnA,
          colB: cAwnB,
        });
        signSpecs.push({
          wallX: wallFaceX + 0.12,
          yCenter: swY + 4.30,
          cz,
          spanZ: bSpanZ * 0.84,
          normalX: 1,
          idx: shopIdx,
          isCorner,
        });

        // Intermediate floor beltcourse molding + Upper-story French balcony windows
        mbTrim.addBox(wallFaceX + 0.14, swY + 4.78, cz, 0.24, 0.22, bSpanZ, trimCol, { groundY: swY });
        for (let st = 1; st < stories; st++) {
          const floorY = swY + 4.90 + (st - 1) * 3.30;
          for (const winOffZ of [-bSpanZ * 0.25, bSpanZ * 0.25]) {
            addUpperBalconyWindow(
              mbTrim,
              mbIron,
              mbGlass,
              wallFaceX,
              floorY,
              cz + winOffZ,
              1.48,
              2.25,
              1,
              trimCol,
              cols.asphaltIron,
              cols.warmGlass
            );
          }
        }

        // Classical extruded roofline cornice + stepped colonial parapet + terracotta barrel-tile eave
        mbTrim.addCorniceProfile(
          wallFaceX + 0.05,
          swY + bHeight - 0.38,
          cz,
          bSpanZ + 0.04,
          0.44,
          null,
          trimCol,
          {
            yaw: Math.PI * 0.5,
            height: 0.42,
            groundY: swY + bHeight - 2.0,
          }
        );
        mbWall.addBox(
          wallFaceX - 0.12,
          swY + bHeight + 0.32,
          cz,
          0.34,
          0.64,
          bSpanZ * 0.62,
          shadeColor(wallCol, 1.05),
          { groundY: swY + bHeight }
        );

        // Authentic Guadalajara rooftop tinaco water tank or stairwell penthouse (capped <= 14.38 m)
        if (b % 2 === 0) {
          const tinacoY = swY + bHeight;
          mbIron.addBox(wallFaceX - 2.6, tinacoY + 0.35, cz + 1.2, 1.25, 0.70, 1.25, cols.asphaltIron, {
            groundY: tinacoY,
          });
          addSharedLatheY(
            mbMetal,
            wallFaceX - 2.6,
            tinacoY + 0.70,
            cz + 1.2,
            [
              [0.54, 0.0],
              [0.56, 1.05],
              [0.44, 1.24],
              [0.18, 1.34],
              [0.0, 1.36],
            ],
            10,
            b % 4 === 0 ? cols.cantera : cols.asphaltDark,
            { groundY: tinacoY }
          );
        } else if (stories === 3 && isCorner) {
          // Corner rooftop brick mirador turret reaching Y = 14.20 m
          mbWall.addBox(wallFaceX - 2.4, swY + bHeight + 0.65, cz, 3.2, 1.30, 3.6, wallCol, {
            groundY: swY + bHeight,
          });
          mbTrim.addGabledRoof(wallFaceX - 2.4, swY + bHeight + 1.30, cz, 3.5, 0.42, 3.9, cols.clayTile, {
            overhang: 0.20,
            groundY: swY + bHeight,
          });
        }

        void rng;
        shopIdx++;
      }
    }

    childNodes.push(scene.addNode({ name: "North_Storefront_Facade_Row", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: South_Market_Portal_Row (Mercado Municipal de Santa Tere + South Portales on +X)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Market_Portal_Row");
    const mbWall = grp.addPrimitive(matStucco, "mercado_and_portal_masonry");
    const mbTrim = grp.addPrimitive(matCanteraTrim, "mercado_cantera_portales_and_roofs");
    const mbRoof = grp.addPrimitive(matCorrugated, "mercado_sawtooth_clerestory_roof");
    const mbIron = grp.addPrimitive(matWroughtIron, "mercado_gates_and_trusses");
    const mbGlass = grp.addPrimitive(matWarmGlass, "mercado_clerestory_and_shop_windows");

    const portalFaceX = 10.2;

    // --- BLOCK A (+X, Z in [-84.0, -5.6]): GRAND MERCADO MUNICIPAL DE SANTA TERE ---
    {
      const zA = -84.0;
      const zB = -5.6;
      const mLen = zB - zA; // 78.4 m
      const mMidZ = (zA + zB) * 0.5; // -44.8 m

      // Recessed inner market hall facade & bustling stall counters behind the shaded arcade (X = 12.6..15.95 m)
      mbWall.addBox(14.3, swY + 3.6, mMidZ, 3.35, 7.2, mLen - 0.1, cols.terracotta, {
        groundY: swY,
        aoStrength: 0.36,
      });
      // Vaulted portal ceiling deck spanning from arcade arches (X = 10.2) back to inner market wall (X = 12.8)
      mbTrim.addBox(11.45, swY + 5.18, mMidZ, 2.6, 0.42, mLen, cols.cantera, { groundY: swY });

      // 18 Sculpted Cantera Market Portal Arches along Calle Andres Teran!
      const nArches = 18;
      const archBayZ = mLen / nArches; // 4.355 m per bay
      for (let i = 0; i < nArches; i++) {
        const az = zA + (i + 0.5) * archBayZ;
        const isMainEntry = i === 8 || i === 9;
        addCorridorArchBay(
          mbTrim,
          portalFaceX + 0.38,
          swY,
          az,
          archBayZ,
          archBayZ * 0.72,
          2.95,
          5.05,
          0.76,
          -1,
          isMainEntry ? cols.ochreTrim : cols.cantera,
          {
            segs: 8,
            groundY: swY,
            trimColor: cols.creamLight,
          }
        );

        // Inside the shaded portal walkway: tiled butcher/birria/produce counters & wrought-iron market gates
        if (!isMainEntry) {
          mbTrim.addBox(12.35, swY + 0.58, az, 0.72, 1.16, archBayZ * 0.70, i % 2 === 0 ? cols.crimson : cols.jadeGreen, {
            groundY: swY,
          });
          mbGlass.addBox(12.55, swY + 2.25, az, 0.14, 2.15, archBayZ * 0.68, cols.warmGlass, {
            groundY: swY,
          });
        } else {
          // Wide-open grand Mercado entrance vestibule with wrought-iron ornamental arch gate
          mbIron.addBox(12.55, swY + 2.35, az, 0.12, 4.70, 0.18, cols.asphaltIron, { groundY: swY });
        }
      }

      // Continuous Market Arcade Cornice & Balustrade Parapet at Y = 5.45 -> 6.45 m
      mbTrim.addCorniceProfile(portalFaceX + 0.08, swY + 5.05, mMidZ, mLen, 0.48, null, cols.ochreTrim, {
        yaw: -Math.PI * 0.5,
        height: 0.46,
        groundY: swY + 4.0,
      });
      mbWall.addBox(portalFaceX + 0.32, swY + 5.82, mMidZ, 0.42, 0.72, mLen - 0.2, cols.terracotta, {
        groundY: swY + 5.0,
      });

      // Central Grand Mercado Entrance Frontispiece Pediment (Z = -44.8 m, rising to Y = 11.4 m)
      mbWall.addBox(portalFaceX + 0.45, swY + 7.8, mMidZ, 0.88, 4.6, 11.6, cols.crimson, {
        groundY: swY + 5.0,
      });
      mbTrim.addGabledRoof(portalFaceX + 0.45, swY + 10.1, mMidZ, 1.25, 1.35, 12.2, cols.ochreTrim, {
        ridgeAlong: "x",
        overhang: 0.24,
        groundY: swY + 9.0,
      });
      // Register grand Mercado marquee sign + side market banners
      signSpecs.push({
        wallX: portalFaceX - 0.05,
        yCenter: swY + 7.85,
        cz: mMidZ,
        spanZ: 9.8,
        normalX: -1,
        idx: 100,
        isMarketMain: true,
      });

      // HIGH-BAY CLERESTORY LOUVERED MARKET ROOF MONITOR (X in [10.9, 15.86], Z in [-76, -13], Y = 7.4 -> 14.45 m!)
      mbWall.addBox(13.25, swY + 9.2, mMidZ, 4.5, 3.8, 62.0, cols.cantera, { groundY: 7.0 });
      // Continuous warm-amber clerestory window ribbon & structural steel monitor mullions
      mbGlass.addBox(10.97, swY + 10.1, mMidZ, 0.12, 1.45, 60.4, cols.amberGlow, {
        groundY: 9.0,
        aoStrength: 0.08,
      });
      for (let mz = -74.0; mz <= -15.0; mz += 4.2) {
        mbIron.addBox(10.93, swY + 10.1, mz, 0.18, 1.65, 0.16, cols.asphaltIron, { groundY: 9.0 });
      }
      // Pitched Terracotta & Corrugated Steel Market Hall Monitor Roof crowning at Y = 14.47 m!
      mbRoof.addPitchedTileRoof(13.25, swY + 11.1, mMidZ, 4.7, 2.75, 63.2, cols.clayTile, {
        overhang: 0.18,
        tilePitch: 1.45,
        maxCourses: 36,
        groundY: 11.0,
      });
    }

    // --- BLOCK B (+X, Z in [+5.6, +84.0]): 8 TRADITIONAL SOUTH COMMERCIAL PORTAL BUILDINGS ---
    {
      const zA = 5.6;
      const zB = 84.0;
      const nSouth = 8;
      const bSpanZ = (zB - zA) / nSouth;
      const southCols = [
        cols.marigold,
        cols.cantera,
        cols.crimson,
        cols.terracotta,
        cols.jadeGreen,
        cols.creamLight,
        cols.terracotta,
        cols.marigold,
      ];

      for (let b = 0; b < nSouth; b++) {
        const cz = zA + (b + 0.5) * bSpanZ;
        const isCorner = b === 0;
        const stories = isCorner || b % 2 === 1 ? 3 : 2;
        const bHeight = stories === 3 ? 11.2 + (b % 2) * 0.5 : 8.2 + (b % 3) * 0.4;
        const wCol = southCols[b % southCols.length];
        const tCol = b % 2 === 0 ? cols.ochreTrim : cols.cantera;

        mbWall.addBox(13.08, swY + bHeight * 0.5, cz, 5.75, bHeight, bSpanZ - 0.06, wCol, {
          groundY: swY,
          aoStrength: 0.34,
        });

        // Ground-floor twin arched portales or traditional timber/iron shopfronts
        for (const offZ of [-bSpanZ * 0.24, bSpanZ * 0.24]) {
          addCorridorArchBay(
            mbTrim,
            portalFaceX + 0.16,
            swY,
            cz + offZ,
            bSpanZ * 0.46,
            bSpanZ * 0.33,
            2.55,
            3.95,
            0.36,
            -1,
            tCol,
            { segs: 8, groundY: swY, trimColor: cols.creamLight }
          );
          mbGlass.addBox(portalFaceX + 0.28, swY + 1.75, cz + offZ, 0.12, 3.20, bSpanZ * 0.34, cols.warmGlass, {
            groundY: swY,
          });
        }

        awningSpecs.push({
          wallX: portalFaceX - 0.08,
          yHigh: swY + 3.88,
          yLow: swY + 3.06,
          z0: cz - bSpanZ * 0.46,
          z1: cz + bSpanZ * 0.46,
          projX: 2.02,
          normalX: -1,
          colA: b % 2 === 0 ? cols.crimson : cols.jadeGreen,
          colB: cols.creamLight,
        });
        signSpecs.push({
          wallX: portalFaceX - 0.10,
          yCenter: swY + 4.32,
          cz,
          spanZ: bSpanZ * 0.84,
          normalX: -1,
          idx: 20 + b,
          isCorner,
        });

        // Upper-story wrought-iron balconies + pitched terracotta barrel-tile eave roofs
        for (let st = 1; st < stories; st++) {
          const floorY = swY + 4.92 + (st - 1) * 3.25;
          for (const winOffZ of [-bSpanZ * 0.25, bSpanZ * 0.25]) {
            addUpperBalconyWindow(
              mbTrim,
              mbIron,
              mbGlass,
              portalFaceX,
              floorY,
              cz + winOffZ,
              1.46,
              2.20,
              -1,
              tCol,
              cols.asphaltIron,
              cols.warmGlass
            );
          }
        }
        mbTrim.addCorniceProfile(
          portalFaceX - 0.05,
          swY + bHeight - 0.36,
          cz,
          bSpanZ + 0.04,
          0.44,
          null,
          tCol,
          { yaw: -Math.PI * 0.5, height: 0.42, groundY: swY + bHeight - 2.0 }
        );
        if (b % 2 === 0) {
          mbTrim.addPitchedTileRoof(12.9, swY + bHeight, cz, 5.2, 1.35, bSpanZ - 0.12, cols.clayTile, {
            overhang: 0.22,
            tilePitch: 0.95,
            maxCourses: 12,
            groundY: swY + bHeight,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "South_Market_Portal_Row", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Colorful_Shop_Awnings (Corrugated Metal & Striped Canvas Canopies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Colorful_Shop_Awnings");
    const mbSheet = grp.addPrimitive(matCorrugated, "corrugated_and_striped_awnings");
    const mbIron = grp.addPrimitive(matWroughtIron, "awning_wrought_iron_trusses");

    // Build all 24 registered North & South storefront awnings + 6 small Mercado portal entrance canopies
    for (let i = 0; i < awningSpecs.length; i++) {
      const a = awningSpecs[i];
      addCorrugatedAwning(
        mbSheet,
        mbIron,
        a.wallX,
        a.yHigh,
        a.yLow,
        a.z0,
        a.z1,
        a.projX,
        a.normalX,
        a.colA,
        a.colB,
        cols.asphaltIron,
        12
      );
    }

    // Projecting galvanized & terracotta-striped rain awnings over key Mercado Santa Tere bays
    for (const mz of [-75.2, -62.2, -44.8, -27.4, -14.4]) {
      const span = mz === -44.8 ? 8.2 : 4.1;
      addCorrugatedAwning(
        mbSheet,
        mbIron,
        10.15,
        swY + 5.02,
        swY + 4.28,
        mz - span * 0.5,
        mz + span * 0.5,
        1.85,
        -1,
        mz === -44.8 ? cols.terracotta : cols.galvanized,
        cols.marigold,
        cols.asphaltIron,
        10
      );
    }

    childNodes.push(scene.addNode({ name: "Colorful_Shop_Awnings", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: HandPainted_Signage_Fascias (Traditional Santa Tere Rotulos & Blade Signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("HandPainted_Signage_Fascias");
    const mbSign = grp.addPrimitive(matRotuloSign, "handpainted_rotulo_fascias_and_letters");
    const mbIron = grp.addPrimitive(matWroughtIron, "blade_sign_scroll_brackets");
    const mbGlow = grp.addPrimitive(matLampGlow, "gooseneck_sign_wash_lamps");

    const bgPalette = [cols.marigold, cols.creamLight, cols.jadeGreen, cols.crimson, cols.terracotta];
    const fgPalette = [cols.crimson, cols.jadeDeep, cols.creamLight, cols.marigold, cols.creamLight];

    for (const sg of signSpecs) {
      const bgCol = sg.isMarketMain ? cols.jadeGreen : bgPalette[sg.idx % bgPalette.length];
      const fgCol = sg.isMarketMain ? cols.marigold : fgPalette[sg.idx % fgPalette.length];
      const borderCol = sg.isMarketMain ? cols.terracotta : cols.asphaltIron;
      const hSign = sg.isMarketMain ? 1.35 : 0.74;

      // Painted signboard backing panel + contrasting hand-striped border trim
      mbSign.addBox(sg.wallX, sg.yCenter, sg.cz, 0.10, hSign + 0.10, sg.spanZ + 0.12, borderCol, {
        groundY: 3.5,
      });
      mbSign.addBox(sg.wallX + sg.normalX * 0.03, sg.yCenter, sg.cz, 0.08, hSign, sg.spanZ, bgCol, {
        groundY: 3.5,
      });

      // Sculpted 3D typographic letter blocks spelling traditional Santa Tere shop names (TELAS, BIRRIA, CALZADO, MERCADO)
      const nBlocks = sg.isMarketMain ? 12 : 7 + (sg.idx % 3);
      const textSpan = sg.spanZ * 0.76;
      const bStep = textSpan / nBlocks;
      for (let k = 0; k < nBlocks; k++) {
        if (k === Math.floor(nBlocks * 0.45)) continue; // word space!
        const lz = sg.cz - textSpan * 0.5 + (k + 0.5) * bStep;
        const lh = hSign * (0.48 + ((k * 7 + sg.idx) % 3) * 0.06);
        mbSign.addBox(
          sg.wallX + sg.normalX * 0.08,
          sg.yCenter + 0.04,
          lz,
          0.045,
          lh,
          bStep * 0.72,
          fgCol,
          { groundY: 3.5 }
        );
      }
      // Sub-banner underline ribbon
      mbSign.addBox(
        sg.wallX + sg.normalX * 0.075,
        sg.yCenter - hSign * 0.34,
        sg.cz,
        0.035,
        0.08,
        sg.spanZ * 0.82,
        shadeColor(fgCol, 0.92),
        { groundY: 3.5 }
      );

      // Gooseneck warm-amber sign reflector lamps over major storefronts & Mercado marquee
      if (sg.isMarketMain || sg.idx % 2 === 0) {
        for (const lOff of [-sg.spanZ * 0.28, sg.spanZ * 0.28]) {
          const lx = sg.wallX + sg.normalX * 0.52;
          mbIron.addTube(
            [
              [sg.wallX, sg.yCenter + hSign * 0.5 + 0.12, sg.cz + lOff],
              [sg.wallX + sg.normalX * 0.34, sg.yCenter + hSign * 0.5 + 0.32, sg.cz + lOff],
              [lx, sg.yCenter + hSign * 0.5 + 0.16, sg.cz + lOff],
            ],
            0.018,
            4,
            cols.asphaltIron,
            { groundY: 4.0 }
          );
          mbGlow.addCylinder(lx, sg.yCenter + hSign * 0.5 + 0.06, sg.cz + lOff, 0.11, 0.05, 0.10, 6, cols.amberGlow, {
            groundY: 4.0,
            aoStrength: 0.05,
          });
        }
      }

      // Perpendicular double-sided projecting wrought-iron blade sign + 3D trade emblem (every other shop)
      if (!sg.isMarketMain && (sg.isCorner || sg.idx % 2 === 1)) {
        const bz = sg.cz + sg.spanZ * 0.42;
        const bx = sg.wallX + sg.normalX * 0.68;
        const by = sg.yCenter + 0.55;
        mbIron.addBox(sg.wallX + sg.normalX * 0.58, by + 0.34, bz, 1.16, 0.045, 0.045, cols.asphaltIron, {
          groundY: 4.0,
        });
        mbSign.addBox(bx, by, bz, 0.88, 0.54, 0.07, borderCol, { groundY: 4.0 });
        mbSign.addBox(bx, by, bz, 0.80, 0.46, 0.085, fgCol, { groundY: 4.0 });
        // Sculpted 3D trade medallion (birria pot or golden spool) on top of blade bracket
        addSharedLatheY(
          mbSign,
          bx,
          by + 0.38,
          bz,
          [
            [0.10, 0.0],
            [0.15, 0.14],
            [0.11, 0.24],
            [0.0, 0.26],
          ],
          7,
          cols.marigold,
          { groundY: 4.0 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "HandPainted_Signage_Fascias", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Sidewalk_Fruit_And_Taco_Stalls (Fruterias, Puestos de Birria/Tacos & Fabric Racks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Fruit_And_Taco_Stalls");
    const mbWood = grp.addPrimitive(matWoodProduce, "fruit_crates_baskets_chopping_blocks");
    const mbProduce = grp.addPrimitive(matRotuloSign, "colorful_fruits_trompos_salsas");
    const mbCanopy = grp.addPrimitive(matStucco, "stall_umbrellas_and_tarps");
    const mbMetal = grp.addPrimitive(matCorrugated, "stainless_taco_carts_and_vaporeras");
    const mbIron = grp.addPrimitive(matWroughtIron, "stall_poles_and_stool_frames");

    // 1. 4 Bustling Corner Taco & Birria Stands at the 4 Santa Tere Intersection Ochavos!
    const tacoCorners = [
      [-7.4, -10.2, cols.crimson],
      [-7.4, 10.2, cols.marigold],
      [7.4, -10.2, cols.terracotta],
      [7.4, 10.2, cols.jadeGreen],
    ];
    for (const [tx, tz, tarpCol] of tacoCorners) {
      addTacoBirriaStand(mbMetal, mbWood, mbCanopy, mbProduce, tx, swY, tz, cols, tarpCol);
    }
    // 2 extra mid-block curbside tortas ahogadas / birria carts near Mercado entrance
    addTacoBirriaStand(mbMetal, mbWood, mbCanopy, mbProduce, 6.9, swY, -40.5, cols, cols.crimson);
    addTacoBirriaStand(mbMetal, mbWood, mbCanopy, mbProduce, -6.9, swY, 45.0, cols, cols.terracotta);

    // 2. 8 Tiered Sidewalk Fruit & Produce Displays along both sidewalks & outside Mercado Santa Tere
    const fruitSpots = [
      [8.4, -68.0, -1, 11],
      [8.4, -52.0, -1, 22],
      [8.4, -30.0, -1, 33],
      [8.4, -18.0, -1, 44],
      [-8.4, -60.0, 1, 55],
      [-8.4, -26.0, 1, 66],
      [-8.4, 26.0, 1, 77],
      [8.4, 56.0, -1, 88],
    ];
    for (const [fx, fz, fDir, seed] of fruitSpots) {
      addFruitProduceStand(mbWood, mbProduce, mbCanopy, mbIron, fx, swY, fz, fDir, cols, seed);
    }

    // 3. 6 Sidewalk Rolling Fabric-Bolt Display Racks outside the North Santa Tere Textile Shops
    for (const rz of [-72.0, -44.0, -16.0, 18.0, 38.0, 68.0]) {
      mbIron.addBox(-9.1, swY + 0.65, rz, 0.55, 1.30, 1.55, cols.asphaltIron, { groundY: swY });
      const clothCols = [cols.terracotta, cols.marigold, cols.jadeGreen, cols.crimson, cols.creamLight];
      for (let c = 0; c < 5; c++) {
        mbProduce.addCylinder(
          -9.05,
          swY + 0.18 + (c % 2) * 0.48,
          rz - 0.56 + c * 0.28,
          0.09,
          0.09,
          0.52,
          7,
          clothCols[c],
          { groundY: swY }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Sidewalk_Fruit_And_Taco_Stalls", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Neighborhood_Shade_Trees (16 Ficus & Primavera Street Trees in Stone Planters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Neighborhood_Shade_Trees");
    const mbPlanter = grp.addPrimitive(matCanteraTrim, "octagonal_sidewalk_tree_planters");
    const mbFoliage = grp.addPrimitive(matFoliage, "ficus_and_primavera_canopies");

    const treeZs = [-74.0, -56.0, -36.0, -18.0, 18.0, 36.0, 56.0, 74.0];
    let tSeed = 301;
    for (const sx of [-1, 1]) {
      const tx = sx * 6.35;
      for (let i = 0; i < treeZs.length; i++) {
        const tz = treeZs[i];
        mbPlanter.addRing(tx, swY, tz, 0.62, 0.98, 0.42, 8, cols.ochreTrim, { groundY: swY });
        mbPlanter.addRing(tx, swY + 0.42, tz, 0.58, 1.04, 0.08, 8, cols.cantera, { groundY: swY });

        // Alternate lush jade Ficus trees with golden-blossoming Guadalajara Primavera trees!
        const isPrimavera = (i + (sx > 0 ? 1 : 0)) % 4 === 2;
        const leafCol = isPrimavera ? cols.marigold : cols.jadeGreen;
        const treeH = 7.4 + (i % 3) * 0.65;
        mbFoliage.addTreeCluster(tx, swY + 0.08, tz, 1, 0.8, treeH, cols.oakWood, leafCol, {
          seed: tSeed++,
          trunkSegs: 5,
          canopyLatSegs: 4,
          canopyLonSegs: 6,
          groundY: swY,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Neighborhood_Shade_Trees", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: Utility_Poles_And_Lamps (Concrete Utility Poles, Wires, Transformers & Faroles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Utility_Poles_And_Lamps");
    const mbPole = grp.addPrimitive(matCanteraTrim, "octagonal_concrete_utility_poles");
    const mbIron = grp.addPrimitive(matWroughtIron, "crossarms_wires_and_farol_posts");
    const mbGlow = grp.addPrimitive(matLampGlow, "warm_amber_street_and_pedestrian_lamps");

    const poleZs = [-79.0, -53.0, -27.0, -7.2, 7.2, 33.0, 59.0, 79.0];
    for (const sx of [-1, 1]) {
      const px = sx * 5.65;
      const roadDir = -sx;

      for (let i = 0; i < poleZs.length; i++) {
        const pz = poleZs[i];
        // Tapered octagonal CFE-style concrete utility pole (Y = 0.24 -> 10.65 m)
        mbPole.addCylinder(px, swY, pz, 0.19, 0.11, 10.4, 8, cols.concretePole, {
          rings: 2,
          groundY: swY,
        });

        // Twin steel cross-arms & 6 ceramic pin insulators at top of pole
        for (const armY of [9.55, 10.35]) {
          mbIron.addBox(px, armY, pz, 1.56, 0.09, 0.09, cols.asphaltIron, { groundY: 8.0 });
          for (const ixOff of [-0.66, 0.0, 0.66]) {
            mbPole.addCylinder(px + ixOff, armY + 0.05, pz, 0.04, 0.03, 0.13, 6, cols.creamLight, {
              groundY: 8.0,
            });
          }
        }

        // Cylindrical pole-mounted step-down transformer drum on every 3rd pole
        if (i % 3 === 1) {
          mbIron.addCylinder(px - roadDir * 0.34, 7.35, pz, 0.26, 0.26, 0.88, 10, cols.cobbleStone, {
            groundY: 6.0,
          });
        }

        // Swept gooseneck cobra-head warm amber municipal streetlamp overhanging the asphalt roadway
        const armTipX = px + roadDir * 1.95;
        mbIron.addTube(
          [
            [px, 7.65, pz],
            [px + roadDir * 0.95, 8.25, pz],
            [armTipX, 8.38, pz],
          ],
          0.036,
          5,
          cols.asphaltIron,
          { groundY: 6.0 }
        );
        mbIron.addBox(armTipX, 8.40, pz, 0.56, 0.10, 0.26, cols.galvanized, { groundY: 6.0 });
        mbGlow.addBox(armTipX, 8.33, pz, 0.44, 0.06, 0.20, cols.amberGlow, {
          groundY: 6.0,
          aoStrength: 0.04,
        });

        // Gently sagging catenary overhead utility cables spanning pole-to-pole along the corridor!
        if (i < poleZs.length - 1) {
          const nextZ = poleZs[i + 1];
          for (const wireOffX of [-0.64, 0.64]) {
            const wirePts = [];
            for (let s = 0; s <= 6; s++) {
              const t = s / 6;
              const wz = pz + (nextZ - pz) * t;
              const sag = 0.42 * 4 * t * (1 - t);
              wirePts.push([px + wireOffX, 10.46 - sag, wz]);
            }
            mbIron.addTube(wirePts, 0.015, 3, cols.asphaltDark, { groundY: 8.0 });
          }
        }
      }

      // 8 Classic Pedestrian Wrought-Iron Colonial Faroles per sidewalk illuminating shopfronts & portales
      const farolZs = [-66.0, -45.0, -14.0, 14.0, 46.0, 68.0];
      for (const fz of farolZs) {
        const fx = sx * 5.80;
        addSharedLatheY(
          mbIron,
          fx,
          swY,
          fz,
          [
            [0.18, 0.0],
            [0.13, 0.35],
            [0.09, 1.10],
            [0.055, 3.65],
            [0.12, 3.78],
          ],
          7,
          cols.asphaltIron,
          { groundY: swY }
        );
        mbGlow.addCylinder(fx, swY + 3.78, fz, 0.12, 0.17, 0.38, 6, cols.amberGlow, {
          groundY: swY + 3.5,
          aoStrength: 0.04,
        });
        addSharedLatheY(
          mbIron,
          fx,
          swY + 4.16,
          fz,
          [
            [0.22, 0.0],
            [0.09, 0.14],
            [0.0, 0.28],
          ],
          6,
          cols.asphaltIron,
          { groundY: swY + 3.5 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Utility_Poles_And_Lamps", mesh: grp.index }));
  }

  // Root node tying all 8 child groups together (9 total requiredParts)
  scene.addNode({
    name: "SantaTere_Root",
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
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_C19.mjs",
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

buildC19();
