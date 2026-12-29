#!/usr/bin/env node
/**
 * Wave-8 Props Shard Builder: P49
 * Kit Vegetacion Parque Metropolitano Palmas y Bambu
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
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

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "P49";
const BUILDER_NAME = "build_P49.mjs";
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

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

function makeRng(seed) {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function add3(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale3(a, k) {
  return [a[0] * k, a[1] * k, a[2] * k];
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * Adds a non-degenerate tapered V-folded leaflet blade from base `p0` along unit `dir`
 * with width vector `side` and subtle upward/downward arch.
 */
function addLeafBlade(mb, p0, dir, side, length, width, arch, rgba, opts = {}) {
  const L = Math.max(0.06, length);
  const W = Math.max(0.025, width);
  const up = norm3(...cross3(side, dir));
  const pMid = add3(add3(p0, scale3(dir, L * 0.52)), scale3(up, arch));
  const pTip = add3(add3(p0, scale3(dir, L)), scale3(up, arch * 0.12 - L * 0.08));

  const mL = add3(pMid, scale3(side, -W * 0.5));
  const mR = add3(pMid, scale3(side, W * 0.5));
  const mRidge = add3(pMid, scale3(up, W * 0.16));

  mb.addFlatQuad(p0, mRidge, mL, mL, shadeColor(rgba, 0.94), opts);
  mb.addFlatQuad(p0, mR, mRidge, mRidge, rgba, opts);
  mb.addFlatQuad(mL, mRidge, pTip, pTip, shadeColor(rgba, 1.03), opts);
  mb.addFlatQuad(mRidge, mR, pTip, pTip, shadeColor(rgba, 0.96), opts);
}

/**
 * Builds an articulated Mexican Fan Palm (Washingtonia robusta) with curved scarred trunk,
 * dry golden skirt fronds, and layered radiating V-folded fan fronds.
 */
function addFanPalm(poolTrunk, poolFrond, poolDry, cx, y0, cz, height, leanX, leanZ, seed) {
  const rng = makeRng(seed);
  const nSegs = Math.max(12, Math.round(height * 1.9));
  const rBase = clamp(height * 0.042, 0.24, 0.42);
  const rTop = rBase * 0.44;
  const mbT = poolTrunk.get(nSegs * 34 + 60);

  const trunkPts = [];
  for (let s = 0; s <= nSegs; s++) {
    const t = s / nSegs;
    const sway = t * t;
    const wobbleX = Math.sin(t * Math.PI * 1.4 + seed * 0.1) * 0.18 * t;
    const wobbleZ = Math.cos(t * Math.PI * 1.1 + seed * 0.2) * 0.14 * t;
    trunkPts.push([
      cx + leanX * sway + wobbleX,
      y0 + height * t,
      cz + leanZ * sway + wobbleZ,
    ]);
  }

  // Build stacked scarred trunk rings (authentic petiole ring relief!)
  const ringSides = 10;
  for (let s = 0; s < nSegs; s++) {
    const t0 = s / nSegs;
    const t1 = (s + 1) / nSegs;
    const p0 = trunkPts[s];
    const p1 = trunkPts[s + 1];
    const rad0 = rBase * Math.pow(1 - t0 * 0.58, 1.25) + (t0 < 0.08 ? (0.08 - t0) * 1.2 : 0) + ((s % 2 === 0) ? 0.025 : -0.008);
    const rad1 = rBase * Math.pow(1 - t1 * 0.58, 1.25) + ((s % 2 === 0) ? -0.008 : 0.025);
    const tone = 0.86 + 0.14 * ((s % 3) / 2) + (t0 > 0.82 ? 0.06 : 0);
    const col = shadeColor(poolTrunk.colTrunk, tone);

    const v0Start = mbT.vertexCount;
    for (let i = 0; i <= ringSides; i++) {
      const a = (TAU * i) / ringSides;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rA = rad0;
      const rB = rad1;
      mbT.addVertex(p0[0] + ca * rA, p0[1], p0[2] + sa * rA, ca, 0.08, sa, i / ringSides, t0 * 6, col);
      mbT.addVertex(p1[0] + ca * rB, p1[1], p1[2] + sa * rB, ca, 0.08, sa, i / ringSides, t1 * 6, col);
    }
    for (let i = 0; i < ringSides; i++) {
      const a = v0Start + i * 2;
      const b = a + 1;
      const c = a + 3;
      const d = a + 2;
      mbT.addQuad(a, b, c, d);
    }
  }

  const crown = trunkPts[nSegs];
  const crownshaftY = crown[1];

  // Hanging dry golden-brown petticoat skirt beneath the live green crown
  const mbD = poolDry.get(2200);
  const skirtCount = 12;
  for (let i = 0; i < skirtCount; i++) {
    const a = (TAU * i) / skirtCount + rng() * 0.25;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const sx = -dz;
    const sz = dx;
    const dropLen = 1.25 + 0.45 * rng();
    const pTop = [crown[0] + dx * rTop * 1.1, crownshaftY - 0.12 - (i % 3) * 0.16, crown[2] + dz * rTop * 1.1];
    const dir = norm3(dx * 0.55, -0.84, dz * 0.55);
    addLeafBlade(mbD, pTop, dir, [sx, 0, sz], dropLen, 0.46, 0.12, shadeColor(poolDry.colDry, 0.88 + 0.24 * rng()), {
      groundY: y0,
      aoStrength: 0.24,
    });
  }

  // Layered live fan fronds (lower spreading, mid wide, upper ascending)
  const tiers = [
    { count: 13, pitch: -0.18, len: 2.40, fanCount: 9, col: poolFrond.colDark },
    { count: 11, pitch: 0.34, len: 2.30, fanCount: 9, col: poolFrond.colMid },
    { count: 9, pitch: 0.86, len: 1.90, fanCount: 8, col: poolFrond.colLight },
  ];

  for (let ti = 0; ti < tiers.length; ti++) {
    const tier = tiers[ti];
    for (let f = 0; f < tier.count; f++) {
      const mbF = poolFrond.get(650);
      const a = (TAU * f) / tier.count + ti * 0.55 + (rng() - 0.5) * 0.22;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      const sx = -dz;
      const sz = dx;
      const pitch = tier.pitch + (rng() - 0.5) * 0.16;
      const L = tier.len * (0.86 + 0.24 * rng());

      // Curved petiole stem
      const p0 = [crown[0] + dx * 0.08, crownshaftY + ti * 0.12, crown[2] + dz * 0.08];
      const p1 = [
        p0[0] + dx * L * 0.34 * Math.cos(pitch),
        p0[1] + L * 0.34 * Math.sin(pitch) + 0.16,
        p0[2] + dz * L * 0.34 * Math.cos(pitch),
      ];
      const p2 = [
        p0[0] + dx * L * 0.62 * Math.cos(pitch - 0.22),
        p0[1] + L * 0.62 * Math.sin(pitch - 0.22) + 0.10,
        p0[2] + dz * L * 0.62 * Math.cos(pitch - 0.22),
      ];
      mbF.addTube([p0, p1, p2], 0.032, 4, shadeColor(poolDry.colPetiole, 0.9 + 0.2 * rng()), { groundY: y0 });

      // Radiating palmate fan blades around p2
      const fwd = norm3(p2[0] - p1[0], p2[1] - p1[1] - 0.22, p2[2] - p1[2]);
      const side = [sx, 0, sz];
      for (let b = 0; b < tier.fanCount; b++) {
        const u = (b / (tier.fanCount - 1)) * 2 - 1; // -1..+1
        const spreadAng = u * 1.18;
        const cs = Math.cos(spreadAng);
        const sn = Math.sin(spreadAng);
        const bDir = norm3(
          fwd[0] * cs + side[0] * sn,
          fwd[1] - Math.abs(u) * 0.22 - 0.08,
          fwd[2] * cs + side[2] * sn
        );
        const bSide = norm3(
          side[0] * cs - fwd[0] * sn,
          0.12 * u,
          side[2] * cs - fwd[2] * sn
        );
        const bLen = (0.98 - Math.abs(u) * 0.22) * (L / 2.2);
        addLeafBlade(mbF, p2, bDir, bSide, bLen, 0.16, 0.09, shadeColor(tier.col, 0.88 + 0.22 * rng()), {
          groundY: y0,
          aoStrength: 0.22,
        });
      }
    }
  }
}

/**
 * Adds a pinnate feathery frond (curved rachis + opposing leaflet pairs)
 * for Pygmy Date Palms (Phoenix roebelenii).
 */
function addPinnateFrond(mb, p0, yaw, pitch, length, leafletPairs, rgba, rng) {
  const dx = Math.cos(yaw);
  const dz = Math.sin(yaw);
  const sx = -dz;
  const sz = dx;
  const stemPts = [];
  const nSeg = 5;
  for (let i = 0; i <= nSeg; i++) {
    const t = i / nSeg;
    const drop = t * t * 0.72;
    stemPts.push([
      p0[0] + dx * length * t * Math.cos(pitch),
      p0[1] + length * (t * Math.sin(pitch) - drop * 0.55),
      p0[2] + dz * length * t * Math.cos(pitch),
    ]);
  }
  mb.addTube(stemPts, 0.018, 4, shadeColor(rgba, 0.80), { groundY: 0.0 });

  for (let p = 1; p <= leafletPairs; p++) {
    const t = p / (leafletPairs + 1);
    const fIdx = Math.min(nSeg - 1, Math.floor(t * nSeg));
    const localT = t * nSeg - fIdx;
    const base = [
      stemPts[fIdx][0] + (stemPts[fIdx + 1][0] - stemPts[fIdx][0]) * localT,
      stemPts[fIdx][1] + (stemPts[fIdx + 1][1] - stemPts[fIdx][1]) * localT,
      stemPts[fIdx][2] + (stemPts[fIdx + 1][2] - stemPts[fIdx][2]) * localT,
    ];
    const leafLen = (0.48 * Math.sin(Math.PI * (0.18 + 0.72 * t))) * (length / 1.9);
    for (const sgn of [-1, 1]) {
      const dir = norm3(sx * sgn * 0.85 + dx * 0.42, 0.14 - t * 0.28, sz * sgn * 0.85 + dz * 0.42);
      const side = norm3(dx, 0.05, dz);
      addLeafBlade(mb, base, dir, side, Math.max(0.14, leafLen), 0.068, 0.03, shadeColor(rgba, 0.88 + 0.22 * rng()), {
        groundY: 0.0,
        aoStrength: 0.20,
      });
    }
  }
}

/**
 * Sculpted desert agave rosette (Zero-Blue sage/jade with warm bronze spines).
 */
function addAgaveRosette(mb, cx, y0, cz, scale, colLeaf, colTip, seed) {
  const rng = makeRng(seed);
  const layers = [
    { count: 10, len: 0.92 * scale, w: 0.20 * scale, pitch: 0.26 },
    { count: 8, len: 0.76 * scale, w: 0.17 * scale, pitch: 0.60 },
    { count: 6, len: 0.54 * scale, w: 0.12 * scale, pitch: 1.02 },
  ];
  for (let li = 0; li < layers.length; li++) {
    const lay = layers[li];
    for (let i = 0; i < lay.count; i++) {
      const a = (TAU * i) / lay.count + li * 0.36 + (rng() - 0.5) * 0.16;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      const p0 = [cx + dx * 0.08 * scale, y0 + 0.04 * scale, cz + dz * 0.08 * scale];
      const dir = norm3(dx * Math.cos(lay.pitch), Math.sin(lay.pitch), dz * Math.cos(lay.pitch));
      const side = [-dz, 0, dx];
      const L = lay.len * (0.9 + 0.18 * rng());
      addLeafBlade(mb, p0, dir, side, L, lay.w, 0.06 * scale, shadeColor(li === 2 ? colTip : colLeaf, 0.86 + 0.26 * rng()), {
        groundY: y0,
        aoStrength: 0.24,
      });
    }
  }
}

function buildP49() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("P49_Kit_Vegetacion_Parque_Metropolitano_Palmas_Y_Bambu");

  // Strictly Zero-Blue Parque Metropolitano PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Cantera_Plintos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matWoodBark = scene.addMaterial("Parota_Tronco_Y_Mulch", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matBamboo = scene.addMaterial("Bambu_Cured_Y_Verde", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.44,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Follaje_Palmas_Y_Agave", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matDryFrond = scene.addMaterial("Palma_Seca_Y_Fibra", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matBronzeSteel = scene.addMaterial("Bronce_Y_Acero_Parque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmOled = scene.addMaterial("Ambar_OLED_Senalizacion", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.58, 0.14],
    doubleSided: true,
  });

  // Zero-Blue Linear Palette matching entry.paletteHexes
  const colCream = hexToLinear("#EAE1D2");
  const colSand = hexToLinear("#C8B398");
  const colBark = hexToLinear("#8A5A3B");
  const colBarkDark = hexToLinear("#66402A");
  const colSoil = hexToLinear("#46382B");
  const colCharcoal = hexToLinear("#46423D");
  const colIron = hexToLinear("#2A2622");
  const colBronze = hexToLinear("#A87542");
  const colJade = hexToLinear("#2D6A4F");
  const colPalmMid = hexToLinear("#3F7C50");
  const colPalmLit = hexToLinear("#5F944F");
  const colBambooGreen = hexToLinear("#5E8A44");
  const colBambooGold = hexToLinear("#9A9A4B");
  const colBambooDry = hexToLinear("#B79764");
  const colDrySkirt = hexToLinear("#A58152");
  const colAgave = hexToLinear("#3B6E53");
  const colAgaveTip = hexToLinear("#6A8759");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Clean Y = 0.0 Reference Layout Grid inside 26m x 26m (X in [-13, +13], Z in [-13, +13]):
  //   Module_A_Primary_Asset    (-6.8, 0, -5.8)  Hero Washingtonia Fan Palms (maxY ~12.2m)
  //   Module_B_Corner_Or_Variant (+6.2, 0, -5.8)  Multi-culm Clumping Giant Bamboo Grove + Corner Hedge
  //   Module_C_Secondary_Fixture (-7.2, 0, +4.0)  Pygmy Date Palm, Agave Rosettes & Bird of Paradise
  //   Module_D_Canopy_Or_Cover   (+0.4, 0, +4.8)  Bamboo & Parota Park Shade Pergola + Trailing Vines
  //   Module_E_Signage_Or_Details (+7.6, 0, +4.2) Interpretive Lectern, Trailhead Totem, Garden Plaques
  //   Module_F_Curb_Or_Base_Plinth (Z=+9.6..+12.2) Modular 0.16m Concrete Curbs, Corner Arc, Tree-Pit Rings & Planter Bench + Grid Frame
  //   Module_G_Accent_Hardware   (0.0, 0, -5.6)   Solar Bollards, Uplights, Park Benches, Standpipe, Grates & Bamboo Rack

  const nodeMap = new Map();

  // =========================================================================
  // 1. Module_A_Primary_Asset (Hero Washingtonia Fan Palm Pair)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_A_Primary_Asset");
    const poolTr = createPrimPool(grp, matWoodBark, "p49_palm_trunks");
    poolTr.colTrunk = colBark;
    const poolFr = createPrimPool(grp, matFoliage, "p49_palm_fronds");
    poolFr.colDark = colJade;
    poolFr.colMid = colPalmMid;
    poolFr.colLight = colPalmLit;
    const poolDr = createPrimPool(grp, matDryFrond, "p49_palm_skirts");
    poolDr.colDry = colDrySkirt;
    poolDr.colPetiole = colBambooDry;

    // Ground root collars directly at Y = 0.000
    poolTr.get(256).addCylinder(-7.4, 0.0, -5.6, 0.72, 0.56, 0.16, 12, colSoil, { groundY: 0.0 });
    poolTr.get(256).addCylinder(-5.2, 0.0, -6.5, 0.58, 0.44, 0.14, 12, colSoil, { groundY: 0.0 });

    // Primary 10.9m tall Washingtonia robusta (fronds reach ~12.2m!)
    addFanPalm(poolTr, poolFr, poolDr, -7.4, 0.0, -5.6, 10.9, 0.85, -0.45, 4901);
    // Secondary companion curved 7.6m fan palm
    addFanPalm(poolTr, poolFr, poolDr, -5.2, 0.0, -6.5, 7.6, 0.95, 0.55, 4902);
    // Low ornamental fan palm sprout
    addFanPalm(poolTr, poolFr, poolDr, -8.8, 0.0, -7.6, 2.7, -0.25, 0.30, 4903);

    nodeMap.set("Module_A_Primary_Asset", scene.addNode({ name: "Module_A_Primary_Asset", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Module_B_Corner_Or_Variant (Multi-Culm Clumping Giant Bamboo Grove)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_B_Corner_Or_Variant");
    const poolStem = createPrimPool(grp, matBamboo, "p49_bamboo_culms");
    const poolLeaf = createPrimPool(grp, matFoliage, "p49_bamboo_leaves");
    const poolBase = createPrimPool(grp, matWoodBark, "p49_bamboo_rootbed");

    const rng = makeRng(4920);
    const gx = 6.4;
    const gz = -5.8;

    // L-shaped bamboo planter bed soil pad at Y = 0.0
    poolBase.get(256).addBox(gx, 0.06, gz, 5.2, 0.12, 4.4, colSoil, { groundY: 0.0 });
    poolBase.get(256).addBox(gx + 1.8, 0.06, gz + 2.6, 2.2, 0.12, 2.4, colSoil, { groundY: 0.0 });

    const culmCount = 24;
    for (let i = 0; i < culmCount; i++) {
      const mbS = poolStem.get(600);
      const mbL = poolLeaf.get(1600);
      const ox = (rng() - 0.5) * 4.4;
      const oz = (rng() - 0.5) * 3.6;
      const bx = gx + ox;
      const bz = gz + oz;
      const h = 4.6 + rng() * 5.6;
      const rBase = 0.048 + rng() * 0.036;
      const leanAng = rng() * TAU;
      const leanAmt = 0.45 + rng() * 1.15;
      const nodes = 8 + Math.floor(rng() * 5);

      const culmCol = i % 3 === 0 ? colBambooGold : colBambooGreen;
      const pts = [];
      for (let k = 0; k <= nodes; k++) {
        const t = k / nodes;
        const sway = t * t * leanAmt;
        pts.push([bx + Math.cos(leanAng) * sway, 0.08 + h * t, bz + Math.sin(leanAng) * sway]);
      }

      for (let k = 0; k < nodes; k++) {
        const p0 = pts[k];
        const p1 = pts[k + 1];
        const t0 = k / nodes;
        const t1 = (k + 1) / nodes;
        const r0 = rBase * (1 - t0 * 0.55);
        const r1 = rBase * (1 - t1 * 0.55);
        const segLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
        const colSeg = shadeColor(culmCol, 0.88 + 0.18 * t0);
        mbS.addTube([p0, p1], (r0 + r1) * 0.5, 6, colSeg, { groundY: 0.0 });
        // Distinct raised bamboo node ring!
        if (k > 0) {
          mbS.addCylinder(p0[0], p0[1] - 0.02, p0[2], r0 * 1.32, r0 * 1.24, Math.min(0.05, segLen * 0.12), 7, colJade, {
            groundY: 0.0,
          });
        }
        // Slender upper twigs & lanceolate bamboo leaf blade fans
        if (k >= Math.floor(nodes * 0.42)) {
          const twigCount = k === nodes - 1 ? 3 : 2;
          for (let tw = 0; tw < twigCount; tw++) {
            const ta = leanAng + (rng() - 0.5) * 2.8 + tw * 1.9;
            const tdX = Math.cos(ta);
            const tdZ = Math.sin(ta);
            const twigEnd = [
              p1[0] + tdX * (0.45 + 0.35 * rng()),
              p1[1] + 0.22 + 0.18 * rng(),
              p1[2] + tdZ * (0.45 + 0.35 * rng()),
            ];
            mbS.addTube([p1, twigEnd], 0.011, 4, colBambooGreen, { groundY: 0.0 });
            const fanN = 5;
            for (let lf = 0; lf < fanN; lf++) {
              const fa = ta + (lf - 2) * 0.38;
              const fDir = norm3(Math.cos(fa), -0.18 + 0.15 * rng(), Math.sin(fa));
              const fSide = [-Math.sin(fa), 0, Math.cos(fa)];
              addLeafBlade(mbL, twigEnd, fDir, fSide, 0.34 + 0.18 * rng(), 0.068, 0.025, shadeColor(colPalmMid, 0.85 + 0.28 * rng()), {
                groundY: 0.0,
                aoStrength: 0.18,
              });
            }
          }
        }
      }
    }

    // Corner ornamental grass / dwarf bamboo hedge edging cluster at (gx+1.8, gz+2.6)
    const mbH = poolLeaf.get(1800);
    for (let g = 0; g < 16; g++) {
      const a = rng() * TAU;
      const rx = gx + 1.8 + (rng() - 0.5) * 1.6;
      const rz = gz + 2.6 + (rng() - 0.5) * 1.6;
      addLeafBlade(mbH, [rx, 0.10, rz], norm3(Math.cos(a) * 0.55, 0.84, Math.sin(a) * 0.55), [-Math.sin(a), 0, Math.cos(a)], 0.95 + 0.45 * rng(), 0.11, 0.08, g % 2 === 0 ? colBambooGreen : colPalmLit, { groundY: 0.0 });
    }

    nodeMap.set("Module_B_Corner_Or_Variant", scene.addNode({ name: "Module_B_Corner_Or_Variant", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Module_C_Secondary_Fixture (Pygmy Date Palm Trio, Agave & Bird of Paradise)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_C_Secondary_Fixture");
    const poolTr = createPrimPool(grp, matWoodBark, "p49_pygmy_trunks");
    const poolLf = createPrimPool(grp, matFoliage, "p49_understory_foliage");
    const poolFl = createPrimPool(grp, matWarmOled, "p49_strelitzia_bracts");

    const rng = makeRng(4935);
    const cx = -7.2;
    const cz = 3.8;
    const mbTr = poolTr.get(2000);

    // Mulch bed collar resting flush at Y = 0.000
    mbTr.addCylinder(cx, 0.0, cz, 1.35, 1.18, 0.12, 14, colSoil, { groundY: 0.0 });
    mbTr.addCylinder(cx + 1.6, 0.0, cz + 2.0, 0.65, 0.54, 0.10, 12, colSoil, { groundY: 0.0 });

    // Sculpted 3-stem Pygmy Date Palm cluster (Phoenix roebelenii)
    const stems = [
      { x: cx - 0.3, z: cz - 0.2, h: 3.1, leanX: -0.35, leanZ: 0.25 },
      { x: cx + 0.45, z: cz + 0.15, h: 2.4, leanX: 0.42, leanZ: -0.22 },
      { x: cx - 0.05, z: cz + 0.55, h: 1.75, leanX: -0.18, leanZ: 0.35 },
    ];
    for (const st of stems) {
      const segs = 8;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        pts.push([st.x + st.leanX * t * t, 0.08 + t * st.h, st.z + st.leanZ * t * t]);
      }
      for (let i = 0; i < segs; i++) {
        mbTr.addTube([pts[i], pts[i + 1]], 0.12 - i * 0.006, 7, shadeColor(colBark, 0.85 + 0.15 * (i % 2)), { groundY: 0.0 });
      }
      const top = pts[segs];
      const mbLf = poolLf.get(3200);
      for (let f = 0; f < 10; f++) {
        const yaw = (TAU * f) / 10 + rng() * 0.25;
        const pitch = 0.22 + (f % 3) * 0.26;
        addPinnateFrond(mbLf, top, yaw, pitch, 1.55 + 0.35 * rng(), 7, f % 2 === 0 ? colPalmMid : colPalmLit, rng);
      }
    }

    // 2 Desert Agave rosettes
    const mbAg = poolLf.get(2200);
    addAgaveRosette(mbAg, cx - 2.3, 0.0, cz + 1.8, 1.15, colAgave, colAgaveTip, 4940);
    addAgaveRosette(mbAg, cx + 1.9, 0.0, cz - 1.9, 0.90, colJade, colAgaveTip, 4941);

    // Bird of Paradise (Strelitzia) clump with warm orange-amber crane blooms!
    const bpX = cx + 1.6;
    const bpZ = cz + 2.0;
    const mbBp = poolLf.get(1600);
    const mbFl = poolFl.get(400);
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8 + (rng() - 0.5) * 0.3;
      const pTop = [bpX + Math.cos(a) * 0.45, 0.95 + 0.55 * rng(), bpZ + Math.sin(a) * 0.45];
      mbBp.addTube([[bpX, 0.08, bpZ], pTop], 0.025, 5, colJade, { groundY: 0.0 });
      addLeafBlade(mbBp, pTop, norm3(Math.cos(a) * 0.65, 0.55, Math.sin(a) * 0.65), [-Math.sin(a), 0, Math.cos(a)], 0.92, 0.30, 0.06, colPalmMid, { groundY: 0.0 });
      if (i < 4) {
        const bTip = [pTop[0] + Math.cos(a) * 0.16, pTop[1] + 0.42, pTop[2] + Math.sin(a) * 0.16];
        mbBp.addTube([pTop, bTip], 0.018, 4, colBambooGreen, { groundY: 0.0 });
        addLeafBlade(mbFl, bTip, norm3(Math.cos(a), 0.35, Math.sin(a)), [-Math.sin(a), 0, Math.cos(a)], 0.34, 0.12, 0.04, i % 2 === 0 ? colOrange : colAmber, { groundY: 1.0, aoStrength: 0.03 });
      }
    }

    nodeMap.set("Module_C_Secondary_Fixture", scene.addNode({ name: "Module_C_Secondary_Fixture", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Module_D_Canopy_Or_Cover (Bamboo & Parota Park Shade Pergola + Vines)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_D_Canopy_Or_Cover");
    const poolBase = createPrimPool(grp, matConcrete, "p49_pergola_footings");
    const poolWood = createPrimPool(grp, matWoodBark, "p49_pergola_timber");
    const poolBamb = createPrimPool(grp, matBamboo, "p49_pergola_bamboo_rafters");
    const poolMet = createPrimPool(grp, matBronzeSteel, "p49_pergola_collars");
    const poolVine = createPrimPool(grp, matFoliage, "p49_pergola_vines");

    const px = 0.2;
    const pz = 4.6;
    const spanX = 4.6;
    const spanZ = 3.8;
    const h = 3.25;

    const mbB = poolBase.get(1000);
    const mbW = poolWood.get(2000);
    const mbBm = poolBamb.get(4000);
    const mbMt = poolMet.get(1600);
    const mbV = poolVine.get(3200);

    // 4 stepped concrete footings anchored at Y = 0.000, parota posts & knee braces
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = px + sx * (spanX * 0.5 - 0.35);
        const cz = pz + sz * (spanZ * 0.5 - 0.35);
        mbB.addBox(cx, 0.14, cz, 0.54, 0.28, 0.54, colCream, { groundY: 0.0 });
        mbB.addBox(cx, 0.32, cz, 0.44, 0.08, 0.44, colSand, { groundY: 0.2 });
        mbMt.addBox(cx, 0.42, cz, 0.24, 0.12, 0.24, colBronze, { groundY: 0.3 });
        mbW.addBox(cx, 0.36 + (h - 0.36) * 0.5, cz, 0.20, h - 0.36, 0.20, colBark, { groundY: 0.36 });
        mbMt.addBox(cx, h - 0.22, cz, 0.24, 0.08, 0.24, colBronze, { groundY: h - 0.3 });
        // Diagonal timber knee-brace along X and Z
        mbW.addTube([[cx, h - 0.85, cz], [cx - sx * 0.65, h - 0.12, cz]], 0.055, 6, colBarkDark, { groundY: h - 1.0 });
        mbW.addTube([[cx, h - 0.85, cz], [cx, h - 0.12, cz - sz * 0.65]], 0.055, 6, colBarkDark, { groundY: h - 1.0 });
      }
      // Twin main header girders running along Z
      const gx = px + sx * (spanX * 0.5 - 0.35);
      mbW.addBox(gx, h + 0.08, pz, 0.26, 0.22, spanZ + 0.55, colBarkDark, { groundY: h });
    }

    // Tightly spaced cured split-bamboo roof purlins spanning X across pergola!
    const nRafters = 17;
    for (let i = 0; i < nRafters; i++) {
      const rz = pz - spanZ * 0.52 + (i / (nRafters - 1)) * spanZ * 1.04;
      mbBm.addTube([[px - spanX * 0.56, h + 0.24, rz], [px + spanX * 0.56, h + 0.24, rz]], 0.048, 7, i % 2 === 0 ? colBambooDry : colBambooGold, { groundY: h });
      for (const sx of [-1, 1]) {
        mbMt.addCylinder(px + sx * (spanX * 0.5 - 0.35), h + 0.20, rz, 0.056, 0.056, 0.05, 6, colIron, { groundY: h });
      }
    }
    // Cross lattice thin bamboo poles
    for (let j = -4; j <= 4; j++) {
      const rx = px + j * 0.54;
      mbBm.addTube([[rx, h + 0.32, pz - spanZ * 0.52], [rx, h + 0.32, pz + spanZ * 0.52]], 0.026, 5, colBambooDry, { groundY: h });
    }

    // Trailing vine curtains draping over roof eaves & flanking dwarf bamboo pots
    const rng = makeRng(4955);
    for (let v = 0; v < 22; v++) {
      const side = v % 2 === 0 ? 1 : -1;
      const vx = px - spanX * 0.45 + rng() * spanX * 0.90;
      const vz = pz + side * (spanZ * 0.48);
      const drop = 0.65 + rng() * 0.95;
      mbV.addTube([[vx, h + 0.28, vz], [vx + (rng() - 0.5) * 0.14, h - drop * 0.5, vz + side * 0.08], [vx + (rng() - 0.5) * 0.18, h - drop, vz + side * 0.10]], 0.012, 4, colJade, { groundY: 1.5 });
      for (let lf = 0; lf < 4; lf++) {
        const ly = h + 0.12 - (lf / 3) * drop;
        const a = rng() * TAU;
        addLeafBlade(mbV, [vx, ly, vz + side * 0.08], norm3(Math.cos(a) * 0.6, -0.5, Math.sin(a) * 0.6), [-Math.sin(a), 0, Math.cos(a)], 0.24, 0.12, 0.02, lf % 2 === 0 ? colPalmMid : colPalmLit, { groundY: 1.0 });
      }
    }

    nodeMap.set("Module_D_Canopy_Or_Cover", scene.addNode({ name: "Module_D_Canopy_Or_Cover", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Module_E_Signage_Or_Details (Lectern, Trailhead Totem, Plaques & Stones)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_E_Signage_Or_Details");
    const poolConc = createPrimPool(grp, matConcrete, "p49_sign_stones");
    const poolWood = createPrimPool(grp, matWoodBark, "p49_sign_parota");
    const poolMet = createPrimPool(grp, matBronzeSteel, "p49_sign_metal");
    const poolGlow = createPrimPool(grp, matWarmOled, "p49_sign_amber");
    const poolBamb = createPrimPool(grp, matBamboo, "p49_sign_bamboo_edging");

    const mbC = poolConc.get(1800);
    const mbW = poolWood.get(1200);
    const mbM = poolMet.get(1800);
    const mbG = poolGlow.get(900);
    const mbB = poolBamb.get(1400);

    const sx = 7.6;
    const sz = 4.2;

    // Primary botanical interpretive lectern
    mbC.addBox(sx - 0.65, 0.08, sz, 0.42, 0.16, 0.42, colCream, { groundY: 0.0 });
    mbC.addBox(sx + 0.65, 0.08, sz, 0.42, 0.16, 0.42, colCream, { groundY: 0.0 });
    mbM.addBox(sx - 0.65, 0.64, sz, 0.10, 1.02, 0.10, colCharcoal, { groundY: 0.16 });
    mbM.addBox(sx + 0.65, 0.64, sz, 0.10, 1.02, 0.10, colCharcoal, { groundY: 0.16 });
    mbW.addBox(sx, 1.18, sz, 1.72, 0.08, 0.92, colBark, { groundY: 1.0 });
    mbC.addBox(sx, 1.24, sz, 1.56, 0.04, 0.78, colCream, { groundY: 1.1 });
    mbG.addBox(sx, 1.265, sz + 0.28, 1.38, 0.02, 0.06, colAmber, { groundY: 1.1, aoStrength: 0.02 });
    // Hooded solar top cowl lamp
    mbM.addTube([[sx, 1.22, sz - 0.42], [sx, 1.62, sz - 0.42], [sx, 1.60, sz - 0.16]], 0.022, 6, colBronze, { groundY: 1.2 });
    mbG.addBox(sx, 1.56, sz - 0.14, 0.36, 0.04, 0.10, colAmber, { groundY: 1.5, aoStrength: 0.02 });

    // Tall 3.4m trailhead directional totem beside lectern
    const tx = sx + 2.2;
    const tz = sz - 0.6;
    mbC.addCylinder(tx, 0.0, tz, 0.38, 0.34, 0.22, 10, colSand, { groundY: 0.0 });
    mbW.addBox(tx, 1.75, tz, 0.28, 3.12, 0.28, colBarkDark, { groundY: 0.2 });
    mbM.addBox(tx, 3.36, tz, 0.34, 0.12, 0.34, colBronze, { groundY: 3.2 });
    mbG.addBox(tx, 3.18, tz + 0.15, 0.22, 0.18, 0.03, colOrange, { groundY: 3.0, aoStrength: 0.02 });
    for (let k = 0; k < 3; k++) {
      const y = 2.05 + k * 0.34;
      const side = k % 2 === 0 ? 1 : -1;
      mbW.addBox(tx + side * 0.48, y, tz, 0.88, 0.20, 0.06, colBark, { groundY: y - 0.1 });
      mbG.addBox(tx + side * 0.48, y, tz + 0.035, 0.72, 0.06, 0.02, colAmber, { groundY: y, aoStrength: 0.02 });
    }

    // 4 low species ID garden plaques & split-bamboo stake edging
    for (let p = 0; p < 4; p++) {
      const px = sx - 1.8 + p * 1.1;
      const pz = sz + 1.8;
      mbM.addCylinder(px, 0.0, pz, 0.03, 0.025, 0.56, 6, colIron, { groundY: 0.0 });
      mbM.addBox(px, 0.58, pz, 0.34, 0.04, 0.22, colBronze, { groundY: 0.5 });
      mbC.addBox(px, 0.605, pz, 0.28, 0.02, 0.16, colCream, { groundY: 0.5 });
    }
    for (let e = 0; e < 14; e++) {
      const ex = sx - 2.2 + e * 0.32;
      mbB.addCylinder(ex, 0.0, sz + 2.4, 0.038, 0.036, 0.34 + (e % 3) * 0.05, 6, e % 2 === 0 ? colBambooDry : colBambooGold, { groundY: 0.0 });
    }

    // River-cobble dry-bed stone cluster (strictly seated at Y >= 0.0000)
    const rng = makeRng(4970);
    for (let r = 0; r < 14; r++) {
      const rx = sx - 1.6 + rng() * 3.8;
      const rz = sz + 0.4 + rng() * 1.2;
      const rad = 0.14 + rng() * 0.18;
      const ry = rad * 0.48;
      mbC.addSphere(rx, ry, rz, rad * 1.25, ry, rad, 6, 8, r % 3 === 0 ? colCharcoal : r % 3 === 1 ? colSand : colBark, { groundY: 0.0 });
    }

    nodeMap.set("Module_E_Signage_Or_Details", scene.addNode({ name: "Module_E_Signage_Or_Details", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Module_F_Curb_Or_Base_Plinth (0.16m raised curbs, corner arc, tree-pit rings & planter bench!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_F_Curb_Or_Base_Plinth");
    const poolConc = createPrimPool(grp, matConcrete, "p49_curbs_plinths");
    const poolWood = createPrimPool(grp, matWoodBark, "p49_plinth_parota");
    const poolMet = createPrimPool(grp, matBronzeSteel, "p49_plinth_grates");
    const poolGlow = createPrimPool(grp, matWarmOled, "p49_plinth_amber");

    const mbC = poolConc.get(4500);
    const mbW = poolWood.get(1500);
    const mbM = poolMet.get(1800);
    const mbG = poolGlow.get(600);

    // Low-profile stone reference alignment perimeter bars (exact 25.6 x 25.6m bounds, minY = 0.0000!)
    mbC.addBox(0, 0.012, 12.70, 25.6, 0.024, 0.18, colSand, { groundY: 0.0 });
    mbC.addBox(0, 0.012, -12.70, 25.6, 0.024, 0.18, colSand, { groundY: 0.0 });
    mbC.addBox(-12.70, 0.012, 0, 0.18, 0.024, 25.2, colSand, { groundY: 0.0 });
    mbC.addBox(12.70, 0.012, 0, 0.18, 0.024, 25.2, colSand, { groundY: 0.0 });

    // 2 x Linear 0.16m raised concrete curb modules along front reference row (Z = +10.8)
    for (const cx of [-9.4, -4.4]) {
      mbC.addBox(cx, 0.08, 10.8, 3.8, 0.16, 0.36, colCream, { groundY: 0.0 });
      mbC.addBox(cx, 0.165, 10.74, 3.8, 0.022, 0.24, colSand, { groundY: 0.14 });
      for (const jx of [-1.2, 0.0, 1.2]) {
        mbC.addBox(cx + jx, 0.085, 10.99, 0.04, 0.15, 0.03, colCharcoal, { groundY: 0.0 });
      }
    }

    // 1 x Curved 90-deg corner curb arc (radius 2.0m, height 0.16m)
    const arcSegs = 12;
    const ax0 = -1.2;
    const az0 = 12.0;
    for (let s = 0; s < arcSegs; s++) {
      const a0 = (s / arcSegs) * Math.PI * 0.5;
      const a1 = ((s + 1) / arcSegs) * Math.PI * 0.5;
      const rIn = 1.65;
      const rOut = 2.05;
      const p0i = [ax0 + Math.cos(a0) * rIn, 0.16, az0 - Math.sin(a0) * rIn];
      const p1i = [ax0 + Math.cos(a1) * rIn, 0.16, az0 - Math.sin(a1) * rIn];
      const p1o = [ax0 + Math.cos(a1) * rOut, 0.16, az0 - Math.sin(a1) * rOut];
      const p0o = [ax0 + Math.cos(a0) * rOut, 0.16, az0 - Math.sin(a0) * rOut];
      mbC.addFlatQuad(p0i, p1i, p1o, p0o, colCream, { groundY: 0.0 });
      mbC.addFlatQuad(
        [p0o[0], 0, p0o[2]],
        [p1o[0], 0, p1o[2]],
        p1o,
        p0o,
        colSand,
        { groundY: 0.0 }
      );
      mbC.addFlatQuad(
        p0i,
        p1i,
        [p1i[0], 0, p1i[2]],
        [p0i[0], 0, p0i[2]],
        colCharcoal,
        { groundY: 0.0 }
      );
    }

    // 2 x Raised Palm Tree-Pit Curb Rings (with recessed soil + cast-bronze grate rings!)
    for (const [tx, tz, rO] of [[3.2, 10.6, 1.18], [6.2, 10.6, 1.02]]) {
      mbC.addRing(tx, 0.0, tz, rO - 0.24, rO, 0.22, 18, colCream, { groundY: 0.0 });
      mbW.addCylinder(tx, 0.0, tz, rO - 0.26, rO - 0.26, 0.08, 16, colSoil, { groundY: 0.0 });
      mbM.addRing(tx, 0.16, tz, 0.32, rO - 0.25, 0.028, 18, colBronze, { groundY: 0.12 });
    }

    // 1 x Stepped Seating Planter Plinth with Parota bench slats & warm amber under-lip cove
    const bx = 9.8;
    const bz = 10.7;
    mbC.addBox(bx, 0.24, bz, 3.2, 0.48, 1.45, colCream, { groundY: 0.0 });
    mbC.addBox(bx, 0.49, bz, 3.30, 0.06, 1.54, colSand, { groundY: 0.45 });
    mbW.addBox(bx, 0.495, bz - 0.20, 2.8, 0.07, 0.86, colSoil, { groundY: 0.45 });
    for (let sl = 0; sl < 3; sl++) {
      mbW.addBox(bx, 0.54, bz + 0.46 + sl * 0.12, 3.05, 0.045, 0.09, colBark, { groundY: 0.48 });
    }
    mbG.addBox(bx, 0.43, bz + 0.74, 2.95, 0.03, 0.03, colAmber, { groundY: 0.40, aoStrength: 0.02 });

    nodeMap.set("Module_F_Curb_Or_Base_Plinth", scene.addNode({ name: "Module_F_Curb_Or_Base_Plinth", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Module_G_Accent_Hardware (Solar bollards, uplights, benches, grates, rack)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_G_Accent_Hardware");
    const poolMet = createPrimPool(grp, matBronzeSteel, "p49_hardware_metal");
    const poolGlow = createPrimPool(grp, matWarmOled, "p49_hardware_amber");
    const poolWood = createPrimPool(grp, matWoodBark, "p49_hardware_parota");
    const poolBamb = createPrimPool(grp, matBamboo, "p49_hardware_bamboo_bundle");
    const poolConc = createPrimPool(grp, matConcrete, "p49_hardware_base");

    const mbM = poolMet.get(3800);
    const mbG = poolGlow.get(1600);
    const mbW = poolWood.get(1600);
    const mbB = poolBamb.get(1800);
    const mbC = poolConc.get(800);

    // 4 x Warm-Amber Solar Pathway Bollards (grid bay around X=0, Z=-5.8)
    for (let i = 0; i < 4; i++) {
      const lx = -1.6 + i * 1.05;
      const lz = -7.6;
      mbM.addCylinder(lx, 0.0, lz, 0.14, 0.13, 0.06, 12, colIron, { groundY: 0.0 });
      mbM.addCylinder(lx, 0.06, lz, 0.095, 0.09, 0.62, 12, colCharcoal, { groundY: 0.06 });
      mbG.addCylinder(lx, 0.68, lz, 0.088, 0.088, 0.18, 12, colAmber, { groundY: 0.6, aoStrength: 0.02 });
      mbM.addCylinder(lx, 0.86, lz, 0.125, 0.11, 0.06, 12, colBronze, { groundY: 0.8 });
    }

    // 2 x Low Landscape Palm Uplights
    for (const ux of [-0.9, 0.9]) {
      mbM.addCylinder(ux, 0.0, -6.2, 0.09, 0.07, 0.18, 10, colIron, { groundY: 0.0 });
      mbM.addCylinder(ux, 0.14, -6.12, 0.08, 0.095, 0.20, 10, colBronze, { groundY: 0.1 });
      mbG.addCylinder(ux, 0.32, -6.12, 0.072, 0.072, 0.025, 10, colAmber, { groundY: 0.3, aoStrength: 0.02 });
    }

    // 2 x Parota & Dark-Steel Park Benches
    for (const [bx, bz] of [[-0.8, -4.4], [1.4, -4.4]]) {
      mbW.addBox(bx, 0.46, bz, 1.85, 0.07, 0.48, colBark, { groundY: 0.0 });
      mbW.addBox(bx, 0.78, bz - 0.20, 1.85, 0.34, 0.06, colBarkDark, { groundY: 0.4 });
      for (const ox of [-0.74, 0.74]) {
        mbM.addBox(bx + ox, 0.23, bz, 0.08, 0.46, 0.46, colIron, { groundY: 0.0 });
      }
    }

    // Bamboo-clad Irrigation Standpipe / Drinking Fountain Hub at (0.0, -1.2)
    mbC.addCylinder(0.0, 0.0, -1.2, 0.56, 0.52, 0.14, 14, colSand, { groundY: 0.0 });
    mbB.addCylinder(0.0, 0.14, -1.2, 0.16, 0.15, 0.88, 12, colBambooDry, { groundY: 0.14 });
    mbM.addCylinder(0.0, 1.02, -1.2, 0.24, 0.18, 0.10, 14, colBronze, { groundY: 1.0 });
    mbM.addTube([[0.15, 0.72, -1.2], [0.34, 0.72, -1.2], [0.34, 0.62, -1.2]], 0.022, 6, colBronze, { groundY: 0.6 });

    // Stacked Spare Cured Bamboo Poles on Timber Sawhorse Cradles at (-1.2, +0.4)
    for (const sx of [-2.4, -0.4]) {
      mbW.addBox(sx, 0.22, 0.2, 0.12, 0.44, 0.72, colBarkDark, { groundY: 0.0 });
    }
    for (let k = 0; k < 5; k++) {
      const py = 0.48 + (k >= 3 ? 0.095 : 0);
      const pz = 0.02 + (k % 3) * 0.11 + (k >= 3 ? 0.05 : 0);
      mbB.addTube([[-3.0, py, pz], [0.2, py, pz]], 0.052, 8, k % 2 === 0 ? colBambooDry : colBambooGold, { groundY: 0.4 });
    }

    // 2 x Ornate Cast-Bronze Display Tree Grates
    for (const gx of [1.8, 3.6]) {
      mbM.addRing(gx, 0.0, 0.2, 0.28, 0.74, 0.045, 16, colBronze, { groundY: 0.0 });
      for (let sp = 0; sp < 8; sp++) {
        const a = (TAU * sp) / 8;
        mbM.addTube([[gx + Math.cos(a) * 0.28, 0.028, 0.2 + Math.sin(a) * 0.28], [gx + Math.cos(a) * 0.72, 0.028, 0.2 + Math.sin(a) * 0.72]], 0.02, 5, colIron, { groundY: 0.0 });
      }
    }

    nodeMap.set("Module_G_Accent_Hardware", scene.addNode({ name: "Module_G_Accent_Hardware", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const orderedChildren = nonRootParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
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
    yawDeg: entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...nonRootParts],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildP49();
