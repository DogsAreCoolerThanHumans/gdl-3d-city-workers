#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Streetscape Props Builder:
 *   P54 — High-Detail Jacaranda, Tabachín, Primavera & Ficus Street Canopy Pack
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
const OUT_GLB = path.join(__dirname, "P54_guadalajara_canopy_trees_jacaranda.glb");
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
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.2));
  const dir = ny < -0.25 ? 0.66 : ny > 0.50 ? 1.05 : 0.94;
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
 * Shared-vertex horizontal paver grid with joint grooves and rectangular cutouts for tree wells.
 */
function addBanquetaPaverGrid(mb, opts) {
  const {
    x0, x1, z0, z1,
    nx, nz,
    yBase,
    rgba,
    rgbaAlt,
    tileSize = 0.65,
    grooveDepth = 0.006,
    holes = [],
    groundY = 0.0,
  } = opts;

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
      const y = Math.max(0.0, yBase - (groove ? grooveDepth : 0.0));
      const checker = (Math.floor(x / tileSize) + Math.floor(z / tileSize)) & 1;
      const c = checker && rgbaAlt ? rgbaAlt : rgba;
      mb.addVertex(x, y, z, 0, 1, 0, x * 0.5, z * 0.5, aoShade(c, y, 1, groundY, 0.22, groove ? 0.84 : 1.0));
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
 * Shared-vertex organic tapered & bark-fluted tree trunk/bough/root tube along a 3D spline polyline.
 */
function addOrganicBarkLimb(mb, pts, rStart, rEnd, nSeg, flutes, fluteAmp, rgba, groundY = 0.16) {
  if (!Array.isArray(pts) || pts.length < 2) return;
  const rings = [];
  const nPts = pts.length;

  for (let k = 0; k < nPts; k++) {
    const tFrac = k / (nPts - 1);
    // Smooth root flare near base + gentle organic taper
    const baseRad = Math.max(0.018, rStart + (rEnd - rStart) * Math.pow(tFrac, 0.82));
    const p = pts[k];
    const prev = pts[Math.max(0, k - 1)];
    const next = pts[Math.min(nPts - 1, k + 1)];
    const tang = norm3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]);
    const upRef = Math.abs(tang[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    const side = norm3(...cross3(tang[0], tang[1], tang[2], upRef[0], upRef[1], upRef[2]));
    const binorm = norm3(...cross3(side[0], side[1], side[2], tang[0], tang[1], tang[2]));

    const start = mb.vertexCount;
    rings.push(start);
    const twist = tFrac * 0.85;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const barkWave = flutes > 0 ? 1.0 + fluteAmp * Math.cos(a * flutes + twist * 3.0) * (1.0 - 0.5 * tFrac) : 1.0;
      const rad = baseRad * barkWave;
      const nx = side[0] * ca + binorm[0] * sa;
      const ny = side[1] * ca + binorm[1] * sa;
      const nz = side[2] * ca + binorm[2] * sa;
      const x = p[0] + nx * rad;
      const y = Math.max(0.005, p[1] + ny * rad);
      const z = p[2] + nz * rad;
      const furrowAO = barkWave < 0.98 ? 0.82 : 1.03;
      mb.addVertex(x, y, z, nx, ny, nz, i / nSeg, k * 0.35, aoShade(rgba, y, ny, groundY, 0.32, furrowAO));
    }
  }

  for (let k = 0; k < rings.length - 1; k++) {
    const a0 = rings[k];
    const b0 = rings[k + 1];
    for (let i = 0; i < nSeg; i++) {
      mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }
}

/**
 * Shared-vertex organic sculpted botanical blossom/foliage cluster cloud (displaced tuft ellipsoid).
 */
function addBotanicalCanopyCloud(mb, cx, cy, cz, rx, ry, rz, nLat, nLon, rgbaTop, rgbaDeep, phaseSeed = 1.0, groundY = 2.0) {
  const start = mb.vertexCount;
  for (let j = 0; j <= nLat; j++) {
    const v = j / nLat;
    const phi = v * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    for (let i = 0; i <= nLon; i++) {
      const u = i / nLon;
      const theta = u * TAU;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);

      // Organic multi-harmonic blossom tuft displacement (zero at poles so poles stay watertight!)
      const tuft =
        1.0 +
        sp *
          (0.13 * Math.sin(theta * 5 + phaseSeed) * Math.cos(phi * 3 + phaseSeed * 0.7) +
            0.08 * Math.cos(theta * 7 - phi * 4 + phaseSeed * 1.3));

      const nx = sp * ct;
      const ny = cp;
      const nz = sp * st;
      const x = cx + rx * tuft * nx;
      const y = cy + ry * tuft * ny;
      const z = cz + rz * tuft * nz;

      // Sun-kissed crown tint on upper hemisphere, rich deep shade underneath
      const sunT = clamp(0.5 + 0.5 * ny, 0, 1);
      const baseC = [
        rgbaDeep[0] + (rgbaTop[0] - rgbaDeep[0]) * sunT,
        rgbaDeep[1] + (rgbaTop[1] - rgbaDeep[1]) * sunT,
        rgbaDeep[2] + (rgbaTop[2] - rgbaDeep[2]) * sunT,
        1.0,
      ];
      const tuftAO = tuft < 0.98 ? 0.85 : 1.04;
      mb.addVertex(x, y, z, nx, ny, nz, u * 2.0, v * 2.0, aoShade(baseC, y, ny, groundY, 0.20, tuftAO));
    }
  }

  const stride = nLon + 1;
  for (let j = 0; j < nLat; j++) {
    for (let i = 0; i < nLon; i++) {
      const a = start + j * stride + i;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (j === 0) {
        mb.addTriangle(a, d, c);
      } else if (j === nLat - 1) {
        mb.addTriangle(a, b, c);
      } else {
        mb.addQuad(a, b, d, c);
      }
    }
  }
}

/**
 * Hero Guadalajara Street-Canopy Tree generator with gnarled buttress roots, S-curved trunk,
 * multi-level spreading boughs, optional aerial roots or hanging pods, and layered blossom/foliage clouds!
 */
function buildHeroCanopyTree(mbBark, mbCanopy, spec) {
  const {
    cx, y0, cz,
    height,
    trunkR,
    spreadR,
    leanX = 0.25,
    leanZ = 0.15,
    nBoughs = 6,
    barkCol,
    canopyTopCol,
    canopyDeepCol,
    underFoliageCol = null,
    aerialRoots = false,
    seedPods = false,
    seed = 101,
  } = spec;

  const rand = makeRng(seed);
  const forkY = y0 + height * 0.36;

  // 1. Gnarled buttress surface roots gripping the soil inside the recessed planter well
  const nRoots = aerialRoots ? 8 : 6;
  for (let r = 0; r < nRoots; r++) {
    const a = (TAU * r) / nRoots + (rand() - 0.5) * 0.28;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rootReach = trunkR * (2.2 + 0.65 * rand());
    const rPts = [
      [cx + ca * trunkR * 0.45, y0 + height * 0.14, cz + sa * trunkR * 0.45],
      [cx + ca * trunkR * 1.15, y0 + height * 0.05, cz + sa * trunkR * 1.15],
      [cx + ca * rootReach, y0 + 0.02, cz + sa * rootReach],
    ];
    addOrganicBarkLimb(mbBark, rPts, trunkR * 0.46, trunkR * 0.14, 7, 3, 0.08, barkCol, y0);
  }

  // 2. Sculpted fluted S-curved main trunk (7 spline stations)
  const trunkPts = [];
  const trunkSteps = 6;
  for (let k = 0; k <= trunkSteps; k++) {
    const t = k / trunkSteps;
    const sx = cx + leanX * Math.sin(t * Math.PI * 0.85);
    const sz = cz + leanZ * Math.sin(t * Math.PI * 1.10);
    const sy = y0 + (forkY - y0) * t;
    trunkPts.push([sx, sy, sz]);
  }
  addOrganicBarkLimb(mbBark, trunkPts, trunkR * 1.18, trunkR * 0.68, 14, 7, 0.09, barkCol, y0);

  const forkPt = trunkPts[trunkPts.length - 1];

  // 3. Primary spreading boughs + secondary forks + layered botanical canopy clouds
  for (let b = 0; b < nBoughs; b++) {
    const ba = (TAU * b) / nBoughs + (rand() - 0.5) * 0.30;
    const ca = Math.cos(ba);
    const sa = Math.sin(ba);
    const reach = spreadR * (0.72 + 0.26 * rand());
    const rise = height * (0.34 + 0.16 * rand());

    const p0 = [forkPt[0], forkPt[1] - 0.15, forkPt[2]];
    const p1 = [forkPt[0] + ca * reach * 0.36, forkPt[1] + rise * 0.44, forkPt[2] + sa * reach * 0.36];
    const p2 = [forkPt[0] + ca * reach * 0.72, forkPt[1] + rise * 0.78, forkPt[2] + sa * reach * 0.72];
    const p3 = [forkPt[0] + ca * reach, forkPt[1] + rise * 0.94, forkPt[2] + sa * reach];

    addOrganicBarkLimb(mbBark, [p0, p1, p2, p3], trunkR * 0.46, trunkR * 0.14, 9, 4, 0.06, barkCol, y0);

    // Optional Ficus aerial prop roots descending vertically from lower boughs into the planter well!
    if (aerialRoots && b % 2 === 0) {
      const rx = forkPt[0] + ca * trunkR * 1.65;
      const rz = forkPt[2] + sa * trunkR * 1.65;
      addOrganicBarkLimb(
        mbBark,
        [
          [rx, forkPt[1] + rise * 0.28, rz],
          [rx + (rand() - 0.5) * 0.14, (forkPt[1] + y0) * 0.5, rz + (rand() - 0.5) * 0.14],
          [rx * 0.3 + cx * 0.7, y0 + 0.03, rz * 0.3 + cz * 0.7],
        ],
        0.048,
        0.032,
        6,
        0,
        0,
        shadeColor(barkCol, 0.88),
        y0
      );
    }

    // Optional Tabachín dark woody hanging seed pods (vainas)
    if (seedPods) {
      const px = p2[0] + (rand() - 0.5) * 0.4;
      const pz = p2[2] + (rand() - 0.5) * 0.4;
      addOrganicBarkLimb(
        mbBark,
        [
          [px, p2[1] - 0.1, pz],
          [px + 0.04, p2[1] - 0.34, pz],
          [px + 0.02, p2[1] - 0.58, pz + 0.03],
        ],
        0.030,
        0.016,
        5,
        0,
        0,
        shadeColor(barkCol, 0.65),
        y0
      );
    }

    // Primary bough blossom/foliage cloud
    const lr = spreadR * (0.34 + 0.08 * rand());
    addBotanicalCanopyCloud(
      mbCanopy,
      p3[0],
      p3[1] + lr * 0.18,
      p3[2],
      lr * 1.15,
      lr * 0.68,
      lr * 1.10,
      12,
      16,
      canopyTopCol,
      underFoliageCol ?? canopyDeepCol,
      seed + b * 3.7,
      y0 + 2.0
    );

    // Mid-bough cushion cloud (under-foliage green on Tabachín or deeper blossom tone)
    addBotanicalCanopyCloud(
      mbCanopy,
      p2[0],
      p2[1] + lr * 0.26,
      p2[2],
      lr * 1.05,
      lr * 0.64,
      lr * 1.02,
      11,
      15,
      underFoliageCol ? canopyTopCol : shadeColor(canopyTopCol, 0.96),
      underFoliageCol ?? canopyDeepCol,
      seed + b * 5.3 + 1.1,
      y0 + 2.0
    );

    // 2 Secondary forked sub-branches off each primary bough + outer blossom clouds
    for (const sideSgn of [-1, 1]) {
      const subAng = ba + sideSgn * (0.48 + 0.18 * rand());
      const subLen = spreadR * (0.36 + 0.14 * rand());
      const sEnd = [
        p2[0] + Math.cos(subAng) * subLen,
        p2[1] + height * (0.10 + 0.08 * rand()),
        p2[2] + Math.sin(subAng) * subLen,
      ];
      const sMid = [
        (p2[0] + sEnd[0]) * 0.5,
        (p2[1] + sEnd[1]) * 0.5 + 0.16,
        (p2[2] + sEnd[2]) * 0.5,
      ];
      addOrganicBarkLimb(mbBark, [p2, sMid, sEnd], trunkR * 0.22, trunkR * 0.07, 7, 0, 0, barkCol, y0);

      const sr = spreadR * (0.28 + 0.07 * rand());
      addBotanicalCanopyCloud(
        mbCanopy,
        sEnd[0],
        sEnd[1] + sr * 0.15,
        sEnd[2],
        sr * 1.12,
        sr * 0.66,
        sr * 1.08,
        11,
        15,
        canopyTopCol,
        canopyDeepCol,
        seed + b * 7.1 + sideSgn * 2.3,
        y0 + 2.2
      );
    }
  }

  // 4. Ascending central crown leader & 4 upper canopy dome clouds
  const crownBaseY = forkPt[1] + height * 0.34;
  addOrganicBarkLimb(
    mbBark,
    [
      forkPt,
      [forkPt[0] + leanX * 0.2, forkPt[1] + height * 0.20, forkPt[2] + leanZ * 0.2],
      [forkPt[0] + leanX * 0.3, crownBaseY + height * 0.12, forkPt[2] + leanZ * 0.3],
    ],
    trunkR * 0.38,
    trunkR * 0.10,
    8,
    3,
    0.05,
    barkCol,
    y0
  );

  for (let c = 0; c < 4; c++) {
    const ca = (TAU * c) / 4 + 0.4;
    const radOff = c === 0 ? 0.0 : spreadR * 0.26;
    const cr = spreadR * (c === 0 ? 0.46 : 0.34);
    const cy = y0 + height - cr * (c === 0 ? 0.55 : 0.78);
    addBotanicalCanopyCloud(
      mbCanopy,
      forkPt[0] + Math.cos(ca) * radOff,
      cy,
      forkPt[2] + Math.sin(ca) * radOff,
      cr * 1.18,
      cr * 0.72,
      cr * 1.14,
      12,
      16,
      shadeColor(canopyTopCol, 1.04),
      canopyDeepCol,
      seed + 51.0 + c * 4.1,
      y0 + 3.0
    );
  }
}

/**
 * Guadalajara heritage wrought-iron & tropical cedar park bench (banca tapatía).
 */
function addGuadalajaraBench(mbIron, mbWood, cx, y0, cz, ironCol, woodCol) {
  const len = 1.95;
  // 3 Sculpted S-scroll wrought-iron leg & armrest frames
  for (const lx of [-0.82, 0.0, 0.82]) {
    const x = cx + lx;
    // Front & back curved cast-iron legs
    mbIron.addTube(
      [
        [x, y0, cz + 0.26],
        [x, y0 + 0.24, cz + 0.22],
        [x, y0 + 0.44, cz + 0.24],
        [x, y0 + 0.44, cz - 0.22],
        [x, y0 + 0.88, cz - 0.32],
      ],
      0.026,
      7,
      ironCol,
      { groundY: y0 }
    );
    mbIron.addTube(
      [
        [x, y0, cz - 0.26],
        [x, y0 + 0.43, cz - 0.20],
      ],
      0.024,
      6,
      ironCol,
      { groundY: y0 }
    );
    if (lx !== 0.0) {
      // Curved scroll armrest
      mbIron.addTube(
        [
          [x, y0 + 0.44, cz + 0.22],
          [x, y0 + 0.62, cz + 0.20],
          [x, y0 + 0.64, cz - 0.26],
        ],
        0.022,
        6,
        ironCol,
        { groundY: y0 }
      );
    }
  }
  // Contoured cedar wood seat & backrest slats
  for (let s = 0; s < 5; s++) {
    const sz = cz + 0.20 - s * 0.10;
    mbWood.addBox(cx, y0 + 0.46, sz, len, 0.032, 0.075, woodCol, { groundY: y0 });
  }
  for (let b = 0; b < 4; b++) {
    const by = y0 + 0.56 + b * 0.095;
    const bz = cz - 0.23 - b * 0.024;
    mbWood.addBox(cx, by, bz, len, 0.072, 0.030, woodCol, { groundY: y0 });
  }
}

/**
 * Ornate double-arm colonial Guadalajara street farol with warm amber OLED lantern cages.
 */
function addDoubleColonialFarol(mbIron, mbGlow, cx, y0, cz, ironCol, bronzeCol, glowCol) {
  // Fluted cast-iron base pedestal & tapered column
  mbIron.addLathe(
    cx,
    y0,
    cz,
    [
      [0.24, 0.0],
      [0.22, 0.16],
      [0.16, 0.26],
      [0.15, 0.78],
      [0.10, 0.92],
      [0.075, 3.45],
      [0.12, 3.58],
      [0.06, 3.85],
      [0.0, 4.02],
    ],
    14,
    ironCol,
    { groundY: y0 }
  );
  mbIron.addCylinder(cx, y0 + 0.92, cz, 0.088, 0.072, 2.50, 14, ironCol, {
    flutes: 8,
    rings: 4,
    groundY: y0,
  });

  // Twin wrought-iron S-scroll arms + hexagonal colonial lantern cages & warm amber OLED globes
  for (const sgn of [-1, 1]) {
    const lx = cx + sgn * 0.64;
    mbIron.addTube(
      [
        [cx, y0 + 3.30, cz],
        [cx + sgn * 0.26, y0 + 3.56, cz],
        [cx + sgn * 0.52, y0 + 3.66, cz],
        [lx, y0 + 3.52, cz],
      ],
      0.024,
      7,
      ironCol,
      { groundY: y0 }
    );
    // Decorative lower scroll brace
    mbIron.addTube(
      [
        [cx + sgn * 0.07, y0 + 3.05, cz],
        [cx + sgn * 0.30, y0 + 3.22, cz],
        [cx + sgn * 0.44, y0 + 3.56, cz],
      ],
      0.016,
      6,
      bronzeCol,
      { groundY: y0 }
    );
    // Warm glowing hexagonal/acorn lantern globe + bronze pagoda cap
    mbGlow.addSphere(lx, y0 + 3.34, cz, 0.14, 0.19, 0.14, 8, 12, glowCol, {
      groundY: y0 + 3.0,
      aoStrength: 0.04,
    });
    mbIron.addLathe(
      lx,
      y0 + 3.50,
      cz,
      [
        [0.18, 0.0],
        [0.13, 0.08],
        [0.05, 0.18],
        [0.0, 0.25],
      ],
      8,
      bronzeCol,
      { groundY: y0 + 3.0 }
    );
  }
}

function buildP54() {
  const entry = loadQueueEntry("P54");
  const scene = new GltfSceneBuilder("P54_Guadalajara_Canopy_Trees_Jacaranda");

  // Warm Zero-Blue PBR material library
  const matStone = scene.addMaterial("Cantera_Porfido_Banqueta_P54", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.85,
  });
  const matAsphalt = scene.addMaterial("Asfalto_Cuneta_P54", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.90,
  });
  const matIron = scene.addMaterial("Fierro_Fundido_Bancas_Faroles_P54", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.35,
  });
  const matWood = scene.addMaterial("Madera_Cedro_Troncos_P54", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matCanopy = scene.addMaterial("Frondas_Floracion_Tapatia_P54", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.78,
  });
  const matGlow = scene.addMaterial("Faroles_OLED_Ambar_P54", {
    baseColorFactor: [1, 0.92, 0.72, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [1.0, 0.62, 0.18],
  });

  // Strict Zero-Blue warm Guadalajara botanical & heritage streetscape palette!
  // Note: Jacaranda orchid-violet uses R >= B (#A85E9C / #BE72B0 / #8A457D) so Zero-Blue OLED is 100% preserved!
  const colAsphalt = hexToLinear("#2A2623");
  const colLaneCream = hexToLinear("#F0E4CE");
  const colBanqueta = hexToLinear("#E2D4C0");
  const colBanquetaRose = hexToLinear("#C48D71");
  const colCanteraGold = hexToLinear("#DEC19A");
  const colCanteraTrim = hexToLinear("#EAD7BA");
  const colCanteraDark = hexToLinear("#9E7E5F");
  const colSoil = hexToLinear("#3F2C1E");
  const colWroughtIron = hexToLinear("#282320");
  const colBronze = hexToLinear("#8E6438");
  const colCedar = hexToLinear("#7A4525");
  const colTactile = hexToLinear("#FFB74D");

  // 4 Hero Botanical Species Colors (100% Zero-Blue compliant!)
  const colBarkJacaranda = hexToLinear("#665142");
  const colJacarandaTop = hexToLinear("#BC6CAE");  // R=188, G=108, B=174 (R > B, rich warm Jacaranda orchid-violet!)
  const colJacarandaDeep = hexToLinear("#86427A"); // R=134, G=66,  B=122 (R > B!)

  const colBarkTabachin = hexToLinear("#785C46");
  const colTabachinTop = hexToLinear("#FF6B00");   // Blazing scarlet-orange Tabachín!
  const colTabachinDeep = hexToLinear("#C93416");
  const colTabachinFern = hexToLinear("#3A7038");

  const colBarkPrimavera = hexToLinear("#5B432F");
  const colPrimaveraTop = hexToLinear("#FFB732");  // Luminous golden-yellow Primavera!
  const colPrimaveraDeep = hexToLinear("#D68012");

  const colBarkFicus = hexToLinear("#564639");
  const colFicusTop = hexToLinear("#498A46");      // Sunlit emerald Ficus / Laurel de la India!
  const colFicusDeep = hexToLinear("#285E40");

  const treeCentersX = [-10.5, -3.5, 3.5, 10.5];
  const treeCenterZ = -0.6;

  const childNodes = [];

  // =========================================================================
  // 1. banqueta_curb_modules — Ground Asphalt Gutter (Y=0.000m) + 4 Modular
  //    Raised 0.160m Cantera/Porphyry Banqueta Bays + Beveled Curbs + 2 ADA Ramps!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_curb_modules");
    const mbAsph = grp.addPrimitive(matAsphalt, "street_gutter_asphalt_000m");
    const mbBanq = grp.addPrimitive(matStone, "raised_016m_banqueta_modules_and_ramps");
    const mbTact = grp.addPrimitive(matGlow, "ada_tactile_warning_domes");

    // Front roadway gutter strip along +Z (X in [-16.0..+16.0], Z in [3.2..6.6], Y = 0.0000m)
    addBanquetaPaverGrid(mbAsph, {
      x0: -16.0, x1: 16.0, z0: 3.15, z1: 6.6,
      nx: 48, nz: 8, yBase: 0.004,
      rgba: colAsphalt, rgbaAlt: shadeColor(colAsphalt, 1.08),
      tileSize: 2.2, grooveDepth: 0.004, groundY: 0.0,
    });
    // Sub-banqueta ground seal plane at exact Y = 0.0000m
    mbAsph.addFlatQuad([-16.0, 0.0, 3.22], [16.0, 0.0, 3.22], [16.0, 0.0, -6.6], [-16.0, 0.0, -6.6], colAsphalt, {
      groundY: 0.0,
    });
    // Dashed street lane line & crosswalk bars
    for (let x = -13.5; x <= 13.5; x += 3.6) {
      mbBanq.addBox(x, 0.014, 5.1, 1.8, 0.008, 0.15, colLaneCream, { skipBottom: true });
    }

    // 4 Recessed 2.1m x 2.1m tree well cutouts ON the raised 0.16m banqueta (OFF the asphalt!)
    const wellHoles = treeCentersX.map((tx) => ({
      xMin: tx - 1.05,
      xMax: tx + 1.05,
      zMin: treeCenterZ - 1.05,
      zMax: treeCenterZ + 1.05,
    }));

    // Raised 0.160m Guadalajara promenade banqueta (X in [-16.0..+16.0], Z in [-6.6..+3.2])
    addBanquetaPaverGrid(mbBanq, {
      x0: -16.0, x1: 16.0, z0: -6.6, z1: 3.2,
      nx: 80, nz: 24, yBase: 0.160,
      rgba: colBanqueta, rgbaAlt: colBanquetaRose,
      tileSize: 0.65, grooveDepth: 0.006, holes: wellHoles, groundY: 0.0,
    });

    // Beveled cantera curb profile wrapping front & side edges (0.00 -> 0.16m)
    const curbProf = [
      [0.0, 0.0],
      [0.08, 0.0],
      [0.08, 0.12],
      [0.03, 0.165],
      [-0.20, 0.165],
      [-0.20, 0.0],
    ];
    mbBanq.addCorniceProfile(0.0, 0.0, 3.2, 32.0, 0.20, curbProf, colCanteraTrim, { yaw: 0.0, groundY: 0.0 });
    mbBanq.addCorniceProfile(-16.0, 0.0, -1.7, 9.8, 0.20, curbProf, colCanteraTrim, { yaw: -Math.PI * 0.5, groundY: 0.0 });
    mbBanq.addCorniceProfile(16.0, 0.0, -1.7, 9.8, 0.20, curbProf, colCanteraTrim, { yaw: Math.PI * 0.5, groundY: 0.0 });

    // 2 Flared ADA Wheelchair Access Ramps at X = -14.0 and X = +14.0 with warm amber tactile dome pads!
    for (const rx of [-14.0, 14.0]) {
      mbBanq.addFlatQuad(
        [rx - 1.05, 0.164, 1.85],
        [rx - 1.25, 0.010, 3.28],
        [rx + 1.25, 0.010, 3.28],
        [rx + 1.05, 0.164, 1.85],
        colCanteraTrim,
        { groundY: 0.0 }
      );
      mbTact.addBox(rx, 0.168, 2.15, 1.85, 0.016, 0.55, colTactile, { skipBottom: true, aoStrength: 0.06 });
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          mbTact.addCylinder(rx + dx * 0.23, 0.176, 2.15 + dz * 0.15, 0.028, 0.020, 0.015, 6, colTabachinTop, {
            groundY: 0.16,
            capBottom: false,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "banqueta_curb_modules", mesh: grp.index }));
  }

  // =========================================================================
  // 2. street_furniture_group — 3 Wrought-Iron & Cedar Guadalajara Park Benches,
  //    4 Split Cast-Iron Radial Tree Grates, Heritage Bollards, & Waste Bins!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_furniture_group");
    const mbIron = grp.addPrimitive(matIron, "wrought_iron_benches_grates_bollards");
    const mbWood = grp.addPrimitive(matWood, "bench_cedar_slats");

    // 3 Ornate Guadalajara wrought-iron & cedar benches between the 4 canopy trees
    for (const bx of [-7.0, 0.0, 7.0]) {
      addGuadalajaraBench(mbIron, mbWood, bx, 0.16, -2.9, colWroughtIron, colCedar);
    }

    // 4 Cast-iron radial tree grates sitting flush inside the 4 recessed stone tree wells (Y = 0.164m)
    for (const tx of treeCentersX) {
      // Concentric cast-iron split rings + radial ribs around root collar
      mbIron.addRing(tx, 0.158, treeCenterZ, 0.62, 0.72, 0.024, 16, colWroughtIron, { groundY: 0.16 });
      mbIron.addRing(tx, 0.158, treeCenterZ, 0.84, 0.96, 0.024, 16, colWroughtIron, { groundY: 0.16 });
      for (let r = 0; r < 8; r++) {
        const a = (TAU * r) / 8;
        mbIron.addTube(
          [
            [tx + Math.cos(a) * 0.60, 0.170, treeCenterZ + Math.sin(a) * 0.60],
            [tx + Math.cos(a) * 0.98, 0.170, treeCenterZ + Math.sin(a) * 0.98],
          ],
          0.018,
          5,
          colWroughtIron,
          { groundY: 0.16 }
        );
      }
    }

    // 8 Fluted cast-iron heritage curb bollards along Z = 2.75m
    for (const bx of [-11.8, -8.8, -5.2, -1.8, 1.8, 5.2, 8.8, 11.8]) {
      mbIron.addLathe(
        bx,
        0.16,
        2.75,
        [
          [0.13, 0.0],
          [0.11, 0.15],
          [0.08, 0.24],
          [0.075, 0.74],
          [0.10, 0.82],
          [0.06, 0.92],
          [0.0, 0.96],
        ],
        12,
        colWroughtIron,
        { groundY: 0.16 }
      );
    }

    // 2 Heritage cast-iron slatted waste bins & 1 carved bronze drinking fountain (bebedero)
    for (const wx of [-8.8, 8.8]) {
      mbIron.addCylinder(wx, 0.16, -2.8, 0.12, 0.12, 0.18, 10, colWroughtIron, { groundY: 0.16 });
      mbIron.addCylinder(wx, 0.34, -2.8, 0.22, 0.25, 0.68, 12, colBronze, { flutes: 8, rings: 2, groundY: 0.16 });
      mbIron.addRing(wx, 1.02, -2.8, 0.14, 0.26, 0.05, 12, colWroughtIron, { groundY: 0.16 });
    }
    mbIron.addLathe(
      0.0,
      0.16,
      1.6,
      [
        [0.24, 0.0],
        [0.16, 0.22],
        [0.14, 0.72],
        [0.32, 0.88],
        [0.34, 0.96],
        [0.26, 0.96],
        [0.22, 0.86],
      ],
      14,
      colBronze,
      { groundY: 0.16 }
    );

    childNodes.push(scene.addNode({ name: "street_furniture_group", mesh: grp.index }));
  }

  // =========================================================================
  // 3. vegetation_planters — 4 Hero Sculpted Guadalajara Street-Canopy Trees
  //    (Jacaranda, Tabachín, Primavera, Ficus) in Recessed Carved Cantera Wells
  //    + Fallen Blossom Petal Carpets & Companion Shrub Planters!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("vegetation_planters");
    const mbPlanter = grp.addPrimitive(matStone, "recessed_cantera_tree_planters");
    const mbBark = grp.addPrimitive(matWood, "gnarled_roots_trunks_and_boughs");
    const mbCanopyA = grp.addPrimitive(matCanopy, "jacaranda_and_tabachin_canopies");
    const mbCanopyB = grp.addPrimitive(matCanopy, "primavera_and_ficus_canopies");

    const petalCols = [colJacarandaTop, colTabachinTop, colPrimaveraTop, colFicusTop];

    // Carved octagonal/molded cantera stone brocal rims around the 4 recessed earth tree wells
    for (let idx = 0; idx < 4; idx++) {
      const tx = treeCentersX[idx];
      // Rich dark soil bed recessed at Y = 0.08m inside the well
      mbPlanter.addBox(tx, 0.06, treeCenterZ, 2.12, 0.08, 2.12, colSoil, { skipBottom: true });
      // Molded raised cantera stone planter curb (Y = 0.16 .. 0.42m)
      mbPlanter.addCorniceProfile(tx, 0.16, treeCenterZ, 2.24, 0.18, null, colCanteraGold, {
        wrapRect: [2.16, 2.16],
        height: 0.26,
        groundY: 0.16,
      });

      // Fallen blossom carpet tufts scattered naturally on the soil bed inside each planter!
      const rng = makeRng(401 + idx * 31);
      for (let p = 0; p < 8; p++) {
        const ang = (TAU * p) / 8 + rng() * 0.3;
        const rad = 0.48 + 0.36 * rng();
        const targetMb = idx < 2 ? mbCanopyA : mbCanopyB;
        targetMb.addSphere(
          tx + Math.cos(ang) * rad,
          0.10,
          treeCenterZ + Math.sin(ang) * rad,
          0.18,
          0.035,
          0.16,
          4,
          7,
          petalCols[idx],
          { groundY: 0.08 }
        );
      }
    }

    // HERO TREE 1 (X = -10.5): JACARANDA TAPATÍA — Warm Orchid-Violet Canopy (~10.4m tall)
    buildHeroCanopyTree(mbBark, mbCanopyA, {
      cx: -10.5,
      y0: 0.08,
      cz: treeCenterZ,
      height: 10.4,
      trunkR: 0.34,
      spreadR: 3.65,
      leanX: -0.32,
      leanZ: 0.22,
      nBoughs: 6,
      barkCol: colBarkJacaranda,
      canopyTopCol: colJacarandaTop,
      canopyDeepCol: colJacarandaDeep,
      seed: 1087,
    });

    // HERO TREE 2 (X = -3.5): TABACHÍN / FLAMBOYÁN — Wide Parasol Scarlet-Orange & Fern Canopy (~9.5m tall)
    buildHeroCanopyTree(mbBark, mbCanopyA, {
      cx: -3.5,
      y0: 0.08,
      cz: treeCenterZ,
      height: 9.5,
      trunkR: 0.36,
      spreadR: 3.95,
      leanX: 0.24,
      leanZ: 0.18,
      nBoughs: 6,
      barkCol: colBarkTabachin,
      canopyTopCol: colTabachinTop,
      canopyDeepCol: colTabachinDeep,
      underFoliageCol: colTabachinFern,
      seedPods: true,
      seed: 2053,
    });

    // HERO TREE 3 (X = +3.5): PRIMAVERA AMARILLA — Radiant Golden-Saffron Blossom Crown (~10.8m tall)
    buildHeroCanopyTree(mbBark, mbCanopyB, {
      cx: 3.5,
      y0: 0.08,
      cz: treeCenterZ,
      height: 10.8,
      trunkR: 0.33,
      spreadR: 3.55,
      leanX: -0.18,
      leanZ: -0.20,
      nBoughs: 6,
      barkCol: colBarkPrimavera,
      canopyTopCol: colPrimaveraTop,
      canopyDeepCol: colPrimaveraDeep,
      seed: 3079,
    });

    // HERO TREE 4 (X = +10.5): FICUS / LAUREL DE LA INDIA — Fluted Banyan Trunk, Aerial Roots & Lush Jade Crown (~11.1m tall)
    buildHeroCanopyTree(mbBark, mbCanopyB, {
      cx: 10.5,
      y0: 0.08,
      cz: treeCenterZ,
      height: 11.1,
      trunkR: 0.42,
      spreadR: 3.85,
      leanX: 0.20,
      leanZ: 0.14,
      nBoughs: 6,
      barkCol: colBarkFicus,
      canopyTopCol: colFicusTop,
      canopyDeepCol: colFicusDeep,
      aerialRoots: true,
      seed: 4099,
    });

    // 3 Low Carved Cantera Companion Planter Boxes with Sculpted Agave Rosettes at X = -7.0, 0.0, +7.0, Z = -4.6
    for (const ax of [-7.0, 0.0, 7.0]) {
      mbPlanter.addBox(ax, 0.16 + 0.26, -4.6, 1.9, 0.52, 0.95, colCanteraGold, { groundY: 0.16 });
      mbPlanter.addCorniceProfile(ax, 0.16 + 0.48, -4.6, 1.98, 0.10, null, colCanteraTrim, {
        wrapRect: [1.90, 0.95],
        height: 0.12,
        groundY: 0.16,
      });
      for (const ox of [-0.46, 0.46]) {
        for (let l = 0; l < 14; l++) {
          const a = (TAU * l) / 14;
          const lift = (l % 2) * 0.14;
          mbCanopyB.addTube(
            [
              [ax + ox, 0.68, -4.6],
              [ax + ox + Math.cos(a) * 0.24, 0.96 + lift, -4.6 + Math.sin(a) * 0.24],
              [ax + ox + Math.cos(a) * 0.44, 0.86 + lift, -4.6 + Math.sin(a) * 0.44],
            ],
            0.028,
            6,
            colFicusDeep,
            { groundY: 0.6 }
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "vegetation_planters", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_accents — 4 Double-Arm Colonial Faroles with Warm Amber
  //    OLED Lanterns, Heritage Cantera Garden Balustrade, Turned Stone Balusters,
  //    Carved Finial Urns, & Bronze Botanical Plaques!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_accents");
    const mbStone = grp.addPrimitive(matStone, "cantera_balustrade_pillars_and_urns");
    const mbIron = grp.addPrimitive(matIron, "colonial_faroles_and_bronze_plaques");
    const mbGlow = grp.addPrimitive(matGlow, "colonial_farol_warm_amber_globes");

    // 4 Double-Arm Colonial Cast-Iron Street Faroles along the promenade curb (Z = 2.25m)
    for (const fx of [-14.2, -7.0, 7.0, 14.2]) {
      addDoubleColonialFarol(mbIron, mbGlow, fx, 0.16, 2.25, colWroughtIron, colBronze, colTactile);
    }

    // Rear Colonial Cantera Garden Balustrade Wall along Z = -6.1m (X in [-15.2..+15.2])
    const pierXs = [-15.0, -10.5, -7.0, -3.5, 0.0, 3.5, 7.0, 10.5, 15.0];
    // Continuous plinth base & upper coping handrail
    mbStone.addBox(0.0, 0.16 + 0.16, -6.1, 30.4, 0.32, 0.44, colCanteraDark, { groundY: 0.16 });
    mbStone.addBox(0.0, 0.16 + 1.02, -6.1, 30.4, 0.14, 0.48, colCanteraTrim, { groundY: 0.16 });

    // 9 Carved Cantera Pedestal Piers topped with Lathed Neoclassical Urn Finials!
    for (const px of pierXs) {
      mbStone.addBox(px, 0.16 + 0.58, -6.1, 0.58, 1.16, 0.58, colCanteraGold, { groundY: 0.16 });
      mbStone.addLathe(
        px,
        0.16 + 1.16,
        -6.1,
        [
          [0.20, 0.0],
          [0.12, 0.10],
          [0.24, 0.28],
          [0.22, 0.42],
          [0.10, 0.52],
          [0.14, 0.58],
          [0.0, 0.66],
        ],
        12,
        colCanteraTrim,
        { groundY: 1.2 }
      );
    }

    // Turned Classical Cantera Balusters filling every bay between piers
    for (let i = 0; i < pierXs.length - 1; i++) {
      const xA = pierXs[i] + 0.48;
      const xB = pierXs[i + 1] - 0.48;
      const nBal = Math.max(3, Math.round((xB - xA) / 0.42));
      for (let b = 0; b <= nBal; b++) {
        const bx = xA + ((xB - xA) * b) / nBal;
        mbStone.addLathe(
          bx,
          0.16 + 0.32,
          -6.1,
          [
            [0.085, 0.0],
            [0.055, 0.14],
            [0.105, 0.32],
            [0.055, 0.50],
            [0.085, 0.63],
          ],
          10,
          colCanteraTrim,
          { groundY: 0.4 }
        );
      }
    }

    // 4 Slanted Bronze Botanical Heritage Plaques on Cantera Pedestals in front of each hero tree
    for (const tx of treeCentersX) {
      mbStone.addBox(tx, 0.16 + 0.32, 0.95, 0.42, 0.64, 0.32, colCanteraGold, { groundY: 0.16 });
      mbIron.addBox(tx, 0.16 + 0.66, 0.96, 0.46, 0.06, 0.36, colBronze, { groundY: 0.6 });
    }

    childNodes.push(scene.addNode({ name: "architectural_accents", mesh: grp.index }));
  }

  // Root node containing all 4 requiredParts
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

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_P54.mjs",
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
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0
      ? { entrances: entry.entrances }
      : {}),
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildP54();
