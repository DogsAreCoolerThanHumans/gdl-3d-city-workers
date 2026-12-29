#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C155
 * Zapopan Centro Andador 20 de Noviembre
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
const SHARD_ID = "C155";
const BUILDER_NAME = "build_C155.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Andador 20 de Noviembre";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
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

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.36;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;

  const gridPts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuPrev];
      const pu1 = gridPts[iv * (nu + 1) + iuNext];
      const pv0 = gridPts[ivPrev * (nu + 1) + iu];
      const pv1 = gridPts[ivNext * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.26, 1.06));
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

/**
 * Helper to draw a sculpted wall slab segment with optional rectangular openings
 * using exact non-overlapping sub-rectangles (guarantees crisp hollow portals).
 */
function addSolidWallX(mb, x0, x1, y0, y1, zCenter, thickness, rgba, opts = {}) {
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 0.02 || h <= 0.02) return;
  mb.addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, zCenter, w, h, thickness, rgba, opts);
}

function addSolidWallZ(mb, z0, z1, y0, y1, xCenter, thickness, rgba, opts = {}) {
  const d = z1 - z0;
  const h = y1 - y0;
  if (d <= 0.02 || h <= 0.02) return;
  mb.addBox(xCenter, (y0 + y1) * 0.5, (z0 + z1) * 0.5, thickness, h, d, rgba, opts);
}

/**
 * Deterministic PRNG for botanical & masonry tone jitter.
 */
function makeRng(seed) {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sculpted desert agave rosette for Zapopan promenade planters.
 */
function addAgaveRosette(mb, cx, y0, cz, scale, colLeaf, colTip, seed = 7) {
  const rng = makeRng(seed);
  const layers = [
    { count: 9, len: 0.58 * scale, w: 0.14 * scale, pitch: 0.28 },
    { count: 7, len: 0.48 * scale, w: 0.12 * scale, pitch: 0.62 },
    { count: 5, len: 0.36 * scale, w: 0.09 * scale, pitch: 1.04 },
  ];
  for (let li = 0; li < layers.length; li++) {
    const lay = layers[li];
    for (let i = 0; i < lay.count; i++) {
      const a = (TAU * i) / lay.count + li * 0.42 + (rng() - 0.5) * 0.18;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const tx = -sa;
      const tz = ca;
      const L = lay.len * (0.9 + 0.2 * rng());
      const pitch = lay.pitch + (rng() - 0.5) * 0.08;
      const rMid = L * 0.55 * Math.cos(pitch);
      const yMid = y0 + L * 0.52 * Math.sin(pitch) + 0.06 * scale;
      const rTip = L * Math.cos(pitch * 0.92);
      const yTip = y0 + L * Math.sin(pitch * 0.92) + 0.04 * scale;

      const bL = [cx + ca * 0.06 * scale - tx * lay.w * 0.4, y0 + 0.04 * scale, cz + sa * 0.06 * scale - tz * lay.w * 0.4];
      const bR = [cx + ca * 0.06 * scale + tx * lay.w * 0.4, y0 + 0.04 * scale, cz + sa * 0.06 * scale + tz * lay.w * 0.4];
      const mL = [cx + ca * rMid - tx * lay.w * 0.5, yMid, cz + sa * rMid - tz * lay.w * 0.5];
      const mR = [cx + ca * rMid + tx * lay.w * 0.5, yMid, cz + sa * rMid + tz * lay.w * 0.5];
      const tip = [cx + ca * rTip, yTip, cz + sa * rTip];

      const shade = 0.88 + 0.2 * rng();
      const cA = shadeColor(colLeaf, shade);
      const cB = shadeColor(colTip, shade);
      mb.addFlatQuad(bL, bR, mR, mL, cA, { groundY: y0, aoStrength: 0.28 });
      mb.addFlatQuad(mL, mR, tip, tip, cB, { groundY: y0, aoStrength: 0.20 });
    }
  }
}

function buildC155() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C155_Zapopan_Centro_Andador_20_de_Noviembre");

  // Strictly Zero-Blue OLED Zapopan Centro PBR Materials
  const matRoad = scene.addMaterial("Empedrado_Basalto_Y_Asfalto_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matCantera = scene.addMaterial("Cantera_Dorada_Y_Recinto_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matFacade = scene.addMaterial("Mamposteria_Y_Enjarre_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerraWood = scene.addMaterial("Barro_Terracota_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.58,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Forjada_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.36, 0.29, 0.21, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Acento_Ambar_OLED_Zapopan", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.14],
    doubleSided: true,
  });

  // Strictly Zero-Blue Linear Palette (anchored to entry.paletteHexes)
  const colCanteraCream = hexToLinear("#DFC5A2");
  const colCanteraGold = hexToLinear("#C9A173");
  const colTerracotta = hexToLinear("#8E4B32");
  const colTerracottaLit = hexToLinear("#B06241");
  const colTerracottaTile = hexToLinear("#9D4F30");
  const colBasalt = hexToLinear("#3A3632");
  const colAsphalt = hexToLinear("#2C2926");
  const colCobbleDark = hexToLinear("#4D433B");
  const colCobbleWarm = hexToLinear("#6B5C4E");
  const colIvory = hexToLinear("#EFE5D6");
  const colWhiteElasto = hexToLinear("#F2ECE2");
  const colOchre = hexToLinear("#D5AE78");
  const colParota = hexToLinear("#6E4427");
  const colParotaLit = hexToLinear("#94603C");
  const colIron = hexToLinear("#262320");
  const colBronze = hexToLinear("#A87542");
  const colSoil = hexToLinear("#4A3728");
  const colJade = hexToLinear("#2D6A4F");
  const colLeaf = hexToLinear("#3F7A56");
  const colPrimavera = hexToLinear("#F0B33C");
  const colPrimaveraDeep = hexToLinear("#D89228");
  // Warm mauve-plum jacaranda (R > B, zero cool-blue dominance!)
  const colJacaranda = hexToLinear("#985D78");
  const colJacarandaDeep = hexToLinear("#7D4963");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Layout geometry matching dimensionsM { widthX: 68, heightY: 18, depthZ: 92 }:
  //   X in [-34.0, +34.0] (68m)
  //   Z in [-46.0, +46.0] (92m)
  //   Cross-streets: North Z in [-46,-39], South Z in [+39,+46]
  //   Side lanes: West X in [-34,-29], East X in [+29,+34]
  //   North Block Banqueta: X in [-29,+29], Z in [-39,-11] (building X in [-25,+25], Z in [-33,-11])
  //   Central Andador 20 de Noviembre Pedestrian Promenade: X in [-29,+29], Z in [-11,+11] (continuous 0.16m raised!)
  //   South Block Banqueta: X in [-29,+29], Z in [+11,+39] (building X in [-25,+25], Z in [+11,+33])
  //   entrance_main on +Z facade of South Block at (localX: 0.0, localZ: +33.0):
  //     Clear walkable opening X in [-1.70, +1.70] (3.40m), Y in [0.16, 4.00] (3.84m)
  //     Hollow lobby vestibule Z in [+26.60, +33.00] (6.40m deep), X in [-5.20, +5.20]

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRd = createPrimPool(grp, matRoad, "zapopan_road_base");
    const poolWk = createPrimPool(grp, matCantera, "zapopan_banqueta_016m");
    const poolMk = createPrimPool(grp, matCantera, "zapopan_road_markings");
    const poolIr = createPrimPool(grp, matBronzeIron, "zapopan_drain_manholes");
    const poolAm = createPrimPool(grp, matWarmOled, "zapopan_amber_stripes");

    // Full parcel base slab resting strictly at Y = 0.0000..0.0160 m
    const mbRd = poolRd.get(1200);
    mbRd.addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0, uvScale: 0.12 });

    // Crowned asphalt cross-streets at South (+39..+46) and North (-46..-39)
    for (const [zA, zB] of [[39.0, 46.0], [-46.0, -39.0]]) {
      addParametricPatch(
        poolRd,
        36,
        6,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = zA + v * (zB - zA);
          const crown = 0.022 * Math.sin(v * Math.PI);
          return [x, 0.016 + crown, z];
        },
        (u, v) => (v < 0.14 || v > 0.86 ? colCobbleDark : colAsphalt),
        { groundY: 0.0, uvScaleU: 18, uvScaleV: 3.5 }
      );
    }

    // West & East cobblestone side lanes (X in [-34,-29] and [+29,+34], Z in [-39,+39])
    for (const xStart of [-34.0, 29.0]) {
      addParametricPatch(
        poolRd,
        5,
        28,
        (u, v) => {
          const x = xStart + u * 5.0;
          const z = -39.0 + v * 78.0;
          const pillow = 0.016 * Math.abs(Math.sin(u * Math.PI * 5) * Math.sin(v * Math.PI * 24));
          return [x, 0.016 + pillow, z];
        },
        (u, v) => ((Math.floor(u * 5) + Math.floor(v * 24)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
        { groundY: 0.0, uvScaleU: 2.5, uvScaleV: 24 }
      );
    }

    // Crosswalks & warm-amber center dashes along North & South streets
    const mbMk = poolMk.get(4000);
    const mbAm = poolAm.get(1500);
    for (const zRoad of [-42.5, 42.5]) {
      for (const cx of [-26.0, 0.0, 26.0]) {
        for (let k = -3; k <= 3; k++) {
          mbMk.addBox(cx + k * 0.72, 0.042, zRoad, 0.36, 0.014, 4.4, colIvory, { groundY: 0.0 });
        }
      }
      for (let d = -6; d <= 6; d++) {
        if (Math.abs(d * 4.8) < 3.4) continue;
        mbAm.addBox(d * 4.8, 0.042, zRoad, 2.2, 0.010, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      }
    }

    // Cast-iron manhole covers on road lanes
    const mbIr = poolIr.get(1200);
    for (const [mx, mz] of [[-18, 42.5], [14, 42.5], [-12, -42.5], [18, -42.5], [-31.5, 0], [31.5, 0]]) {
      mbIr.addCylinder(mx, 0.022, mz, 0.44, 0.42, 0.022, 16, colIron, { groundY: 0.0 });
    }

    // Continuous 0.16m raised banqueta platform covering X in [-29, +29], Z in [-39, +39]
    // Subtle paving recess zones for corner ramps & driveway aprons handled visually cleanly by stepping top slightly lower there
    const isRampCut = (x, z) => (
      (Math.abs(x) > 26.4 && Math.abs(z) > 36.4) ||
      (Math.abs(x) > 26.6 && Math.abs(z) > 8.6 && Math.abs(z) < 12.2)
    );
    const isApronCut = (x, z) => (
      (z > 33.4 && (Math.abs(x + 17.5) < 2.2 || Math.abs(x - 17.5) < 2.2)) ||
      (z < -33.4 && (Math.abs(x + 15.5) < 2.2 || Math.abs(x - 15.5) < 2.2))
    );

    const mbWk = poolWk.get(6000);
    // Raised solid curb slab base (0.016 -> 0.160) broken into crisp tiles
    const southWalkZ0 = 33.0, southWalkZ1 = 39.0;
    const northWalkZ0 = -39.0, northWalkZ1 = -33.0;
    const andadorZ0 = -11.0, andadorZ1 = 11.0;

    // Central Andador 20 de Noviembre pedestrian carpet (patterned Zapopan cantera & basalt!)
    addParametricPatch(
      poolWk,
      44,
      16,
      (u, v) => {
        const x = -29.0 + u * 58.0;
        const z = andadorZ0 + v * (andadorZ1 - andadorZ0);
        const drop = isRampCut(x, z) ? -0.055 : 0.0;
        const joint = (Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.06 || Math.abs(Math.sin(z * Math.PI * 0.5)) < 0.06) ? -0.004 : 0.0;
        return [x, 0.160 + drop + joint, z];
      },
      (u, v, p) => {
        const x = p[0];
        const z = p[2];
        const band = Math.abs(z) < 0.65 || Math.abs(Math.abs(z) - 4.2) < 0.35;
        const diamond = ((Math.floor((x + z) * 0.65) + Math.floor((x - z) * 0.65)) & 1) === 0;
        if (Math.hypot(x, z) < 4.4) {
          const ring = Math.floor(Math.hypot(x, z) * 1.4) % 2;
          return ring === 0 ? colTerracotta : colCanteraCream;
        }
        if (band) return colBasalt;
        return diamond ? colCanteraCream : colCanteraGold;
      },
      { groundY: 0.0, uvScaleU: 28, uvScaleV: 11 }
    );

    // Central Zapopan Promenade Medallion Step / Compass Rose low trim
    mbWk.addRing(0, 0.160, 0, 4.15, 4.55, 0.04, 24, colBasalt, { groundY: 0.16 });
    mbWk.addRing(0, 0.160, 0, 1.35, 1.65, 0.06, 18, colCanteraCream, { groundY: 0.16 });
    mbWk.addCylinder(0, 0.160, 0, 0.58, 0.52, 0.42, 12, colCanteraGold, { groundY: 0.16 });
    mbWk.addCylinder(0, 0.58, 0, 0.46, 0.40, 0.08, 12, colTerracotta, { groundY: 0.5 });

    // South Block Perimeter Banqueta (+33..+39)
    addParametricPatch(
      poolWk,
      44,
      6,
      (u, v) => {
        const x = -29.0 + u * 58.0;
        const z = southWalkZ0 + v * (southWalkZ1 - southWalkZ0);
        const drop = (isRampCut(x, z) || isApronCut(x, z)) ? -0.105 : 0.0;
        return [x, 0.160 + drop, z];
      },
      (u, v, p) => {
        if (v > 0.88) return colBasalt;
        if (Math.abs(p[0]) < 2.2) return colIvory;
        return (Math.floor(u * 28) + Math.floor(v * 6)) % 2 === 0 ? colCanteraCream : colCanteraGold;
      },
      { groundY: 0.0, uvScaleU: 29, uvScaleV: 3 }
    );

    // North Block Perimeter Banqueta (-39..-33)
    addParametricPatch(
      poolWk,
      44,
      6,
      (u, v) => {
        const x = -29.0 + u * 58.0;
        const z = northWalkZ0 + v * (northWalkZ1 - northWalkZ0);
        const drop = (isRampCut(x, z) || isApronCut(x, z)) ? -0.105 : 0.0;
        return [x, 0.160 + drop, z];
      },
      (u, v) => (v < 0.12 ? colBasalt : ((Math.floor(u * 28) + Math.floor(v * 6)) % 2 === 0 ? colCanteraCream : colCanteraGold)),
      { groundY: 0.0, uvScaleU: 29, uvScaleV: 3 }
    );

    // East & West side sidewalks flanking North & South blocks (X in [-29,-25] & [+25,+29])
    for (const sx of [-1, 1]) {
      const x0 = sx < 0 ? -29.0 : 25.0;
      for (const [z0, z1] of [[-33.0, -11.0], [11.0, 33.0]]) {
        addParametricPatch(
          poolWk,
          4,
          14,
          (u, v) => [x0 + u * 4.0, 0.160, z0 + v * (z1 - z0)],
          (u, v) => ((sx < 0 ? u < 0.15 : u > 0.85) ? colBasalt : colCanteraCream),
          { groundY: 0.0, uvScaleU: 2, uvScaleV: 11 }
        );
      }
      // Solid side curb face down to asphalt
      mbWk.addBox(sx * 28.90, 0.088, 0.0, 0.22, 0.144, 78.0, colBasalt, { groundY: 0.0 });
    }

    // Beveled outer curb risers on North & South block fronts (splitting around driveway aprons & corner ramps)
    const curbRuns = [
      [-26.3, -19.8, 38.90],
      [-15.2, 15.2, 38.90],
      [19.8, 26.3, 38.90],
      [-26.3, -17.8, -38.90],
      [-13.2, 13.2, -38.90],
      [17.8, 26.3, -38.90],
    ];
    for (const [xA, xB, zCurb] of curbRuns) {
      mbWk.addBox((xA + xB) * 0.5, 0.088, zCurb, xB - xA, 0.144, 0.24, colBasalt, { groundY: 0.0 });
      // Subtle beveled top nose chamfer
      const zNose = zCurb + (zCurb > 0 ? -0.06 : 0.06);
      mbWk.addBox((xA + xB) * 0.5, 0.164, zNose, xB - xA, 0.022, 0.12, colCanteraCream, { groundY: 0.14 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 ADA ramps with yellow tactile domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matCantera, "zapopan_ada_concrete");
    const poolTact = createPrimPool(grp, matWarmOled, "zapopan_ada_tactile");
    const poolBoll = createPrimPool(grp, matBronzeIron, "zapopan_ada_guard_bollards");

    const mbC = poolConc.get(4000);
    const mbT = poolTact.get(12000);
    const mbB = poolBoll.get(2000);

    const addCornerRamp = (cx, cz, dirX, dirZ) => {
      // Sloped ramp deck + flared side wings
      const rw = 2.6;
      const rd = 2.2;
      const yaw = Math.atan2(dirX, dirZ);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, ly, cz - lx * sy + lz * cy];

      // Main ramp surface sloping from y=0.028 (lz=+rd/2 curb lip) to y=0.162 (lz=-rd/2 sidewalk)
      mbC.addFlatQuad(
        xf(-rw * 0.5, 0.162, -rd * 0.5),
        xf(rw * 0.5, 0.162, -rd * 0.5),
        xf(rw * 0.5, 0.028, rd * 0.5),
        xf(-rw * 0.5, 0.028, rd * 0.5),
        colIvory,
        { groundY: 0.0 }
      );
      // Flared wings
      mbC.addFlatQuad(
        xf(-rw * 0.5, 0.162, -rd * 0.5),
        xf(-rw * 0.5, 0.028, rd * 0.5),
        xf(-rw * 0.5 - 0.55, 0.162, rd * 0.5),
        xf(-rw * 0.5 - 0.55, 0.162, rd * 0.5),
        colCanteraGold,
        { groundY: 0.0 }
      );
      mbC.addFlatQuad(
        xf(rw * 0.5, 0.028, rd * 0.5),
        xf(rw * 0.5, 0.162, -rd * 0.5),
        xf(rw * 0.5 + 0.55, 0.162, rd * 0.5),
        xf(rw * 0.5 + 0.55, 0.162, rd * 0.5),
        colCanteraGold,
        { groundY: 0.0 }
      );

      // Amber-yellow tactile warning plate & truncated dome grid
      const pZ = rd * 0.14;
      const pY = 0.028 + 0.134 * (0.5 - pZ / rd);
      mbT.addBox(xf(0, pY + 0.01, pZ)[0], pY + 0.01, xf(0, pY + 0.01, pZ)[2], 2.0, 0.022, 0.90, colAmber, {
        yaw,
        groundY: 0.02,
        aoStrength: 0.05,
      });
      for (let ix = -3; ix <= 3; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          const dPt = xf(ix * 0.25, pY + 0.022, pZ + iz * 0.24);
          mbT.addCylinder(dPt[0], dPt[1], dPt[2], 0.036, 0.024, 0.018, 7, colOrange, {
            groundY: pY,
            capBottom: false,
            aoStrength: 0.04,
          });
        }
      }
      // Corner protection bollards flanking ramp
      for (const s of [-1, 1]) {
        const bp = xf(s * 1.48, 0.16, -0.35);
        mbB.addCylinder(bp[0], 0.16, bp[2], 0.085, 0.075, 0.80, 12, colBasalt, { groundY: 0.16 });
        mbT.addCylinder(bp[0], 0.88, bp[2], 0.079, 0.079, 0.06, 12, colAmber, { groundY: 0.8, aoStrength: 0.02 });
      }
    };

    // 4 Outer street corners + 4 inner Andador pedestrian entry corners
    addCornerRamp(-27.6, 37.6, 0, 1);
    addCornerRamp(27.6, 37.6, 0, 1);
    addCornerRamp(-27.6, -37.6, 0, -1);
    addCornerRamp(27.6, -37.6, 0, -1);
    addCornerRamp(-27.6, 10.2, -1, 0);
    addCornerRamp(27.6, 10.2, 1, 0);
    addCornerRamp(-27.6, -10.2, -1, 0);
    addCornerRamp(27.6, -10.2, 1, 0);

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 recessed cochera/service aprons + drains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matCantera, "zapopan_driveway_aprons");
    const poolGrate = createPrimPool(grp, matBronzeIron, "zapopan_apron_grates");
    const poolGate = createPrimPool(grp, matTerraWood, "zapopan_apron_portones");

    const mbA = poolApron.get(3000);
    const mbG = poolGrate.get(3500);
    const mbP = poolGate.get(2000);

    const addApron = (cx, zBuild, dirZ) => {
      const zCurb = zBuild + dirZ * 5.8;
      const zMid = zBuild + dirZ * 2.9;
      const yaw = dirZ > 0 ? 0 : Math.PI;
      // Sloped non-slip concrete ramp
      const zLo = Math.min(zBuild + dirZ * 1.4, zCurb);
      const zHi = Math.max(zBuild + dirZ * 1.4, zCurb);
      addParametricPatch(
        poolApron,
        14,
        10,
        (u, v) => {
          const x = cx - 2.15 + u * 4.30;
          const t = dirZ > 0 ? (1.0 - v) : v;
          const z = zLo + v * (zHi - zLo);
          const groove = 0.004 * Math.sin(v * Math.PI * 12);
          return [x, 0.025 + 0.137 * t + groove, z];
        },
        (u, v) => (Math.floor(u * 6) % 2 === 0 ? colCanteraGold : colIvory),
        { groundY: 0.0, uvScaleU: 2.2, uvScaleV: 2.2 }
      );
      // Flared curb cheek walls
      for (const s of [-1, 1]) {
        mbA.addBox(cx + s * 2.28, 0.095, zMid, 0.26, 0.15, 5.6, colBasalt, { groundY: 0.0 });
        mbA.addCylinder(cx + s * 2.28, 0.16, zBuild + dirZ * 0.45, 0.18, 0.15, 0.56, 12, colCanteraCream, { groundY: 0.16 });
      }
      // Bronze trench drain grating across apron throat
      const zDrain = zBuild + dirZ * 1.15;
      mbG.addBox(cx, 0.156, zDrain, 4.10, 0.022, 0.34, colIron, { groundY: 0.14 });
      for (let k = -8; k <= 8; k++) {
        mbG.addBox(cx + k * 0.22, 0.168, zDrain, 0.08, 0.012, 0.30, colBronze, { groundY: 0.15 });
      }
      // Recessed timber/parota portón gate flush into building wall (never on entrance_main!)
      mbP.addBox(cx, 1.56, zBuild + dirZ * 0.08, 3.60, 2.76, 0.14, colParota, { yaw, groundY: 0.16 });
      for (let s = -5; s <= 5; s++) {
        mbG.addBox(cx + s * 0.30, 1.56, zBuild + dirZ * 0.16, 0.04, 2.66, 0.04, colIron, { yaw, groundY: 0.16 });
      }
      mbA.addBox(cx, 3.04, zBuild + dirZ * 0.18, 4.08, 0.24, 0.36, colCanteraCream, { yaw, groundY: 2.9 });
    };

    // South Block (+Z) aprons clear of entrance_main at X=0
    addApron(-17.5, 33.0, 1);
    addApron(17.5, 33.0, 1);
    // North Block (-Z) aprons
    addApron(-15.5, -33.0, -1);
    addApron(15.5, -33.0, -1);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (18 pits + planters & agaves)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolWell = createPrimPool(grp, matCantera, "zapopan_tree_wells");
    const poolGrate = createPrimPool(grp, matBronzeIron, "zapopan_tree_grates");
    const poolTree = createPrimPool(grp, matBotanical, "zapopan_jacaranda_primavera");
    const poolSoil = createPrimPool(grp, matTerraWood, "zapopan_pit_soil");

    const treeCoords = [
      // Central Andador 20 de Noviembre Promenade (8 hero blooming trees)
      [-20.0, 6.2, "jacaranda", 8.6],
      [-9.0, 6.2, "primavera", 9.1],
      [9.0, 6.2, "jacaranda", 8.4],
      [20.0, 6.2, "primavera", 9.0],
      [-20.0, -6.2, "primavera", 8.9],
      [-9.0, -6.2, "jacaranda", 8.5],
      [9.0, -6.2, "primavera", 9.2],
      [20.0, -6.2, "jacaranda", 8.7],
      // South +Z Banqueta (4 trees, clear of aprons ±17.5 & entrance_main 0)
      [-23.2, 36.2, "jacaranda", 8.2],
      [-10.2, 36.2, "primavera", 8.6],
      [10.2, 36.2, "jacaranda", 8.5],
      [23.2, 36.2, "primavera", 8.1],
      // North -Z Banqueta (4 trees, clear of aprons ±15.5)
      [-22.6, -36.2, "primavera", 8.3],
      [-9.2, -36.2, "jacaranda", 8.8],
      [9.2, -36.2, "primavera", 8.4],
      [22.6, -36.2, "jacaranda", 8.6],
      // Side banqueta accents (East & West ends of Andador)
      [-26.8, 0.0, "primavera", 7.8],
      [26.8, 0.0, "jacaranda", 7.9],
    ];

    for (let i = 0; i < treeCoords.length; i++) {
      const [tx, tz, kind, h] = treeCoords[i];
      poolWell.get(512).addRing(tx, 0.16, tz, 0.78, 1.12, 0.24, 12, colCanteraCream, { groundY: 0.16 });
      poolSoil.get(256).addCylinder(tx, 0.16, tz, 0.76, 0.76, 0.08, 10, colSoil, { groundY: 0.16 });
      poolGrate.get(512).addRing(tx, 0.23, tz, 0.34, 0.77, 0.025, 12, colBronze, { groundY: 0.16 });

      const blossom = kind === "jacaranda"
        ? (i % 2 === 0 ? colJacaranda : colJacarandaDeep)
        : (i % 2 === 0 ? colPrimavera : colPrimaveraDeep);

      poolTree.get(6000).addTreeCluster(
        tx,
        0.16,
        tz,
        1,
        0.65,
        h,
        colParota,
        blossom,
        {
          seed: 15500 + i * 71,
          trunkSegs: 6,
          canopyLatSegs: 4,
          canopyLonSegs: 6,
          groundY: 0.16,
        }
      );
      // Green understory foliage crown accent ring around base branches
      addAgaveRosette(poolTree.get(600), tx + (i % 2 === 0 ? 0.56 : -0.56), 0.22, tz, 0.55, colJade, colLeaf, 900 + i * 13);
    }

    // Terracotta ornamental agave planters lining central Andador edges
    const planterSpots = [
      [-14.5, 4.6], [-4.8, 4.6], [4.8, 4.6], [14.5, 4.6],
      [-14.5, -4.6], [-4.8, -4.6], [4.8, -4.6], [14.5, -4.6],
    ];
    for (let p = 0; p < planterSpots.length; p++) {
      const [px, pz] = planterSpots[p];
      poolWell.get(512).addLathe(px, 0.16, pz, [
        [0.42, 0.0],
        [0.54, 0.42],
        [0.58, 0.54],
        [0.50, 0.56],
        [0.46, 0.44],
      ], 10, colTerracottaLit, { groundY: 0.16 });
      poolSoil.get(128).addCylinder(px, 0.48, pz, 0.46, 0.46, 0.06, 10, colSoil, { groundY: 0.40 });
      addAgaveRosette(poolTree.get(800), px, 0.52, pz, 0.85, colJade, colLeaf, 2200 + p * 37);
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // Helper: Articulated window + balcony module for North/South/Side facades
  const addWindowBalcony = (pools, wx, wy, wz, nx, nz, w = 1.95, h = 2.25, hasBalcony = true, hasShutters = false) => {
    const yaw = Math.atan2(nx, nz);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const xf = (lx, ly, lz) => [wx + lx * cy + lz * sy, wy + ly, wz - lx * sy + lz * cy];

    const mbS = pools.stone.get(360);
    const mbG = pools.glass.get(120);
    const mbW = pools.wood.get(280);
    const mbI = pools.iron.get(700);
    const mbP = pools.plant.get(220);

    // Cantera window surround lintel, jambs & sill
    mbS.addBox(...xf(0, h * 0.5 + 0.12, 0.08), w + 0.36, 0.24, 0.24, colCanteraCream, { yaw, groundY: wy });
    mbS.addBox(...xf(0, -0.06, 0.11), w + 0.32, 0.12, 0.28, colCanteraCream, { yaw, groundY: wy });
    mbS.addBox(...xf(-(w * 0.5 + 0.08), h * 0.5, 0.06), 0.16, h, 0.18, colCanteraGold, { yaw, groundY: wy });
    mbS.addBox(...xf((w * 0.5 + 0.08), h * 0.5, 0.06), 0.16, h, 0.18, colCanteraGold, { yaw, groundY: wy });

    // Recessed warm amber glazing + mullion
    mbG.addBox(...xf(0, h * 0.5, 0.02), w, h - 0.12, 0.06, colAmber, { yaw, groundY: wy });
    mbI.addBox(...xf(0, h * 0.5, 0.055), 0.05, h - 0.10, 0.06, colIron, { yaw, groundY: wy });

    if (hasShutters) {
      for (const s of [-1, 1]) {
        mbW.addBox(...xf(s * (w * 0.5 + 0.30), h * 0.5, 0.07), 0.42, h - 0.06, 0.07, colParota, { yaw, groundY: wy });
      }
    }

    if (hasBalcony) {
      const slabW = w + 0.55;
      mbS.addBox(...xf(0, -0.08, 0.46), slabW, 0.16, 0.90, colCanteraCream, { yaw, groundY: wy });
      // Wrought-iron rail & square bar balusters
      const pL = xf(-slabW * 0.46, 0.92, 0.86);
      const pR = xf(slabW * 0.46, 0.92, 0.86);
      const pBL = xf(-slabW * 0.46, 0.92, 0.06);
      const pBR = xf(slabW * 0.46, 0.92, 0.06);
      mbI.addTube([pBL, pL, pR, pBR], 0.026, 4, colIron, { groundY: wy });
      for (let b = -2; b <= 2; b++) {
        mbI.addBox(...xf(b * (slabW * 0.20), 0.46, 0.86), 0.032, 0.92, 0.032, colIron, { yaw, groundY: wy });
      }
      // Small wrought-iron pot accent
      mbP.addBox(...xf(slabW * 0.25, 0.14, 0.72), 0.56, 0.22, 0.24, colTerracotta, { yaw, groundY: wy });
      mbP.addSphere(...xf(slabW * 0.25, 0.34, 0.72), 0.22, 0.16, 0.18, 4, 6, colLeaf, { groundY: wy });
    }
  };

  // Shared volume arrays for North and South blocks
  const northVols = [
    { x0: -25.0, x1: -15.0, h: 10.2, floors: 3, col: colTerracotta, roof: "tile" },
    { x0: -15.0, x1: -5.5, h: 13.2, floors: 4, col: colCanteraCream, roof: "white" },
    { x0: -5.5, x1: 5.5, h: 16.2, floors: 5, col: colCanteraGold, roof: "white" },
    { x0: 5.5, x1: 15.5, h: 10.8, floors: 3, col: colIvory, roof: "tile" },
    { x0: 15.5, x1: 25.0, h: 8.0, floors: 2, col: colOchre, roof: "tile" },
  ];

  const southVols = [
    { x0: -25.0, x1: -15.0, h: 8.2, floors: 2, col: colTerracottaLit, roof: "tile" },
    { x0: -15.0, x1: -5.5, h: 13.4, floors: 4, col: colCanteraGold, roof: "white" },
    { x0: -5.5, x1: 5.5, h: 16.4, floors: 5, col: colCanteraCream, roof: "white" },
    { x0: 5.5, x1: 15.5, h: 10.6, floors: 3, col: colIvory, roof: "tile" },
    { x0: 15.5, x1: 25.0, h: 13.2, floors: 4, col: colTerracotta, roof: "white" },
  ];

  const buildBlockGroup = (nodeName, vols, zAndador, zStreet, andadorNormalZ, streetNormalZ, isSouthBlock) => {
    const grp = scene.createMeshGroup(nodeName);
    const pools = {
      wall: createPrimPool(grp, matFacade, `${nodeName}_walls`),
      stone: createPrimPool(grp, matCantera, `${nodeName}_stone`),
      wood: createPrimPool(grp, matTerraWood, `${nodeName}_wood`),
      iron: createPrimPool(grp, matBronzeIron, `${nodeName}_iron`),
      glass: createPrimPool(grp, matGlass, `${nodeName}_glass`),
      plant: createPrimPool(grp, matBotanical, `${nodeName}_planters`),
    };

    const zMid = (zAndador + zStreet) * 0.5;
    const depth = Math.abs(zStreet - zAndador);

    for (let vi = 0; vi < vols.length; vi++) {
      const vol = vols[vi];
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const mbW = pools.wall.get(1800);
      const mbS = pools.stone.get(1800);

      // Perimeter walls instead of solid core on South center volume so entrance_main vestibule is 100% hollow!
      const isPortalVol = isSouthBlock && vi === 2;
      if (isPortalVol) {
        // Build Z = +33.0 street wall split around X in [-1.70, +1.70], Y in [0.16, 4.00]
        addSolidWallX(mbW, vol.x0, -1.70, 0.16, 0.16 + vol.h, zStreet - 0.14, 0.28, vol.col, { groundY: 0.16 });
        addSolidWallX(mbW, 1.70, vol.x1, 0.16, 0.16 + vol.h, zStreet - 0.14, 0.28, vol.col, { groundY: 0.16 });
        addSolidWallX(mbW, -1.70, 1.70, 4.00, 0.16 + vol.h, zStreet - 0.14, 0.28, vol.col, { groundY: 4.00 });

        // Andador-facing wall (Z = +11.0), side partition walls, and interior wall behind vestibule at Z = +26.4
        addSolidWallX(mbW, vol.x0, vol.x1, 0.16, 0.16 + vol.h, zAndador + 0.14, 0.28, vol.col, { groundY: 0.16 });
        addSolidWallZ(mbW, zAndador, zStreet, 0.16, 0.16 + vol.h, vol.x0 + 0.14, 0.28, vol.col, { groundY: 0.16 });
        addSolidWallZ(mbW, zAndador, zStreet, 0.16, 0.16 + vol.h, vol.x1 - 0.14, 0.28, vol.col, { groundY: 0.16 });
        // Solid upper floor slab above vestibule ceiling (Y = 4.42 -> roof)
        mbW.addBox(cx, 0.16 + 4.35 + (vol.h - 4.35) * 0.5, zMid - 0.2, w - 0.4, vol.h - 4.35, depth - 0.5, vol.col, { groundY: 4.5 });
      } else {
        mbW.addBox(cx, 0.16 + vol.h * 0.5, zMid, w, vol.h, depth, vol.col, { groundY: 0.16, uvScale: 0.25 });
      }

      // Basalt ground dado skirt (skip entrance_main doorway X in [-1.72, +1.72]!)
      if (isPortalVol) {
        addSolidWallX(mbS, vol.x0, -1.72, 0.16, 1.05, zStreet + 0.03, 0.12, colBasalt, { groundY: 0.16 });
        addSolidWallX(mbS, 1.72, vol.x1, 0.16, 1.05, zStreet + 0.03, 0.12, colBasalt, { groundY: 0.16 });
      } else {
        mbS.addBox(cx, 0.60, zStreet + streetNormalZ * 0.03, w + 0.04, 0.88, 0.12, colBasalt, { groundY: 0.16 });
      }
      mbS.addBox(cx, 0.60, zAndador + andadorNormalZ * 0.03, w + 0.04, 0.88, 0.12, colBasalt, { groundY: 0.16 });

      // Floor stringcourses (raised above Y = 4.10 on South portal volume!)
      for (let f = 1; f < vol.floors; f++) {
        let fy = 0.16 + f * (vol.h / vol.floors);
        if (isPortalVol && f === 1) fy = 4.18;
        mbS.addBox(cx, fy, zStreet + streetNormalZ * 0.10, w + 0.08, 0.22, 0.24, colCanteraCream, { groundY: fy });
        mbS.addBox(cx, fy, zAndador + andadorNormalZ * 0.10, w + 0.08, 0.22, 0.24, colCanteraCream, { groundY: fy });
      }

      // Classical Zapopan wrap-around cornice molding
      mbS.addCorniceProfile(cx, 0.16 + vol.h - 0.36, zMid, 0, 0.40, null, colCanteraCream, {
        wrapRect: [w + 0.10, depth + 0.10],
        height: 0.36,
        groundY: vol.h,
      });

      // Corner stone quoins at volume corners
      for (const sx of [vol.x0 + 0.18, vol.x1 - 0.18]) {
        for (let q = 0; q < Math.floor(vol.h / 0.85); q++) {
          const qw = q % 2 === 0 ? 0.36 : 0.24;
          mbS.addBox(sx, 0.56 + q * 0.85, zAndador + andadorNormalZ * 0.06, qw, 0.34, 0.14, colCanteraCream, { groundY: 0.16 });
        }
      }

      // Andador-facing continuous colonnaded arcade ("portales de Zapopan") on ground floor!
      const nBays = Math.max(2, Math.floor(w / 3.4));
      const bayW = w / nBays;
      const yawAnd = andadorNormalZ > 0 ? 0 : Math.PI;
      mbS.addArcadeRow(cx, 0.16, zAndador + andadorNormalZ * 1.15, nBays, bayW, 3.65, 0.56, 0.46, colCanteraCream, {
        yaw: yawAnd,
        segs: 8,
        keystone: true,
        groundY: 0.16,
      });
      // Arcade vaulted deck soffit/ceiling tie-back slab & balcony terrace roof
      mbS.addBox(cx, 3.82, zAndador + andadorNormalZ * 0.65, w + 0.06, 0.24, 1.50, colCanteraGold, { groundY: 3.6 });

      // Storefront arched bays tucked behind the arcade
      for (let b = 0; b < nBays; b++) {
        const bx = vol.x0 + (b + 0.5) * bayW;
        pools.glass.get(120).addBox(bx, 1.72, zAndador + andadorNormalZ * 0.05, Math.min(2.1, bayW * 0.64), 2.55, 0.08, colAmber, { yaw: yawAnd, groundY: 0.16 });
        pools.wood.get(160).addBox(bx, 3.12, zAndador + andadorNormalZ * 0.24, Math.min(2.3, bayW * 0.72), 0.12, 0.48, colParota, { yaw: yawAnd, groundY: 3.0 });
      }

      // Upper story windows & wrought-iron balconies on BOTH Andador & Street faces
      const winCols = Math.max(2, Math.round(w / 3.3));
      const colStep = w / winCols;
      for (let c = 0; c < winCols; c++) {
        const wx = vol.x0 + (c + 0.5) * colStep;
        for (let f = 1; f < vol.floors; f++) {
          let wy = 0.16 + f * (vol.h / vol.floors) + 0.35;
          if (isPortalVol && f === 1) wy = 4.46;
          const isBalc = (vi + c + f) % 2 === 0;
          addWindowBalcony(pools, wx, wy, zAndador, 0, andadorNormalZ, 1.65, 2.05, isBalc, !isBalc);
          addWindowBalcony(pools, wx, wy, zStreet, 0, streetNormalZ, 1.65, 2.05, isBalc, vi % 2 === 0);
        }
        // Ground-floor street windows (skip driveway aprons & entrance_main!)
        const hitSouthApron = isSouthBlock && (Math.abs(wx + 17.5) < 2.6 || Math.abs(wx - 17.5) < 2.6);
        const hitNorthApron = !isSouthBlock && (Math.abs(wx + 15.5) < 2.6 || Math.abs(wx - 15.5) < 2.6);
        const hitPortal = isSouthBlock && Math.abs(wx) < 3.1;
        if (!hitSouthApron && !hitNorthApron && !hitPortal) {
          addWindowBalcony(pools, wx, 1.05, zStreet, 0, streetNormalZ, 1.75, 2.15, false, true);
        }
      }

      // Side facades on outer corners (X = -25 and X = +25)
      if (vi === 0 || vi === vols.length - 1) {
        const sx = vi === 0 ? vol.x0 : vol.x1;
        const nX = vi === 0 ? -1 : 1;
        for (let zOff = -depth * 0.32; zOff <= depth * 0.34; zOff += depth * 0.32) {
          for (let f = 0; f < vol.floors; f++) {
            const wy = 0.16 + f * (vol.h / vol.floors) + (f === 0 ? 0.90 : 0.35);
            addWindowBalcony(pools, sx, wy, zMid + zOff, nX, 0, 1.65, 2.05, f > 0, f === 0);
          }
        }
      }
    }

    nodeMap.set(nodeName, scene.addNode({ name: nodeName, mesh: grp.index }));
  };

  // =========================================================================
  // 5. North_Facade_Block_Stepped (-Z block, arcade faces +Z Andador)
  // =========================================================================
  buildBlockGroup("North_Facade_Block_Stepped", northVols, -11.0, -33.0, 1, -1, false);

  // =========================================================================
  // 6. South_Facade_Block_Stepped (+Z block, arcade faces -Z Andador, portal faces +Z street)
  // =========================================================================
  buildBlockGroup("South_Facade_Block_Stepped", southVols, 11.0, 33.0, -1, 1, true);

  // =========================================================================
  // 7. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolRoof = createPrimPool(grp, matTerraWood, "zapopan_azotea_tile_decks");
    const poolWhite = createPrimPool(grp, matFacade, "zapopan_azotea_elastomeric");
    const poolStone = createPrimPool(grp, matCantera, "zapopan_azotea_parapets");
    const poolMetal = createPrimPool(grp, matBronzeIron, "zapopan_azotea_hvac_solar_tinaco");
    const poolGlass = createPrimPool(grp, matGlass, "zapopan_azotea_skylights");

    const populateAzoteas = (vols, zA, zB, tagIdx) => {
      const zMid = (zA + zB) * 0.5;
      const depth = Math.abs(zB - zA);
      for (let vi = 0; vi < vols.length; vi++) {
        const vol = vols[vi];
        const w = vol.x1 - vol.x0;
        const cx = (vol.x0 + vol.x1) * 0.5;
        const ry = 0.16 + vol.h;

        const mbS = poolStone.get(1600);
        const mbM = poolMetal.get(3200);
        const mbW = poolWhite.get(600);
        const mbR = poolRoof.get(4200);

        // Perimeter masonry parapets & coping caps
        const ph = vi === 2 ? 0.92 : 0.78;
        mbS.addBox(cx, ry + ph * 0.5, zA + 0.18, w, ph, 0.30, vol.col, { groundY: ry });
        mbS.addBox(cx, ry + ph * 0.5, zB - 0.18, w, ph, 0.30, vol.col, { groundY: ry });
        mbS.addBox(vol.x0 + 0.18, ry + ph * 0.5, zMid, 0.30, ph, depth - 0.2, vol.col, { groundY: ry });
        mbS.addBox(vol.x1 - 0.18, ry + ph * 0.5, zMid, 0.30, ph, depth - 0.2, vol.col, { groundY: ry });
        mbS.addBox(cx, ry + ph + 0.05, zA + 0.18, w + 0.10, 0.10, 0.40, colCanteraCream, { groundY: ry });
        mbS.addBox(cx, ry + ph + 0.05, zB - 0.18, w + 0.10, 0.10, 0.40, colCanteraCream, { groundY: ry });

        // Center tall volume gets Zapopan ornamental finial urns along parapet corners (maxY <= 18.0!)
        if (vi === 2) {
          for (const fx of [vol.x0 + 0.6, vol.x1 - 0.6]) {
            for (const fz of [zA + 0.22, zB - 0.22]) {
              mbS.addLathe(fx, ry + ph + 0.08, fz, [
                [0.22, 0.0], [0.16, 0.12], [0.20, 0.22], [0.10, 0.32], [0.0, 0.38],
              ], 8, colCanteraCream, { groundY: ry + ph });
            }
          }
        }

        if (vol.roof === "tile") {
          // Terracotta barrel-tile pitched colonial roof inset inside parapet!
          mbW.addBox(cx, ry + 0.06, zMid, w - 0.6, 0.12, depth - 0.6, colWhiteElasto, { groundY: ry });
          mbR.addPitchedTileRoof(cx, ry + 0.12, zMid, w - 1.1, 1.35, depth - 1.4, colTerracottaTile, {
            overhang: 0.28,
            tilePitch: 0.72,
            maxCourses: 18,
            ridgeAlong: "x",
            groundY: ry,
          });
        } else {
          // White elastomeric waterproofed flat azotea
          mbW.addBox(cx, ry + 0.08, zMid, w - 0.56, 0.16, depth - 0.56, colWhiteElasto, { groundY: ry });
          // Terracotta border walkway coping strip
          mbR.addBox(cx, ry + 0.18, zA + 1.0, w - 1.4, 0.04, 1.1, colTerracottaLit, { groundY: ry });

          // Skylight pyramid (amber tinted glazing)
          mbS.addBox(cx, ry + 0.28, zMid + 1.2, 2.6, 0.34, 3.0, colCanteraCream, { groundY: ry });
          poolGlass.get(400).addLathe(cx, ry + 0.45, zMid + 1.2, [[1.55, 0], [0.95, 0.38], [0.0, 0.66]], 4, colAmber, {
            phase: Math.PI * 0.25,
            groundY: ry + 0.4,
          });

          // Solar thermal water heater array (horizontal insulated tank + tilted absorber plate!)
          const sx = cx - w * 0.22;
          const sz = zMid - 4.2;
          mbM.addBox(sx, ry + 0.36, sz, 2.2, 0.08, 1.35, colIron, { yaw: 0, groundY: ry });
          mbM.addTube([[sx - 1.0, ry + 0.80, sz - 0.52], [sx + 1.0, ry + 0.80, sz - 0.52]], 0.24, 10, colBronze, { groundY: ry });
          mbM.addBox(sx - 0.82, ry + 0.56, sz - 0.52, 0.08, 0.46, 0.12, colIron, { groundY: ry });
          mbM.addBox(sx + 0.82, ry + 0.56, sz - 0.52, 0.08, 0.46, 0.12, colIron, { groundY: ry });
          // Inclined collector plate
          mbM.addFlatQuad(
            [sx - 1.1, ry + 0.28, sz + 0.65],
            [sx + 1.1, ry + 0.28, sz + 0.65],
            [sx + 1.1, ry + 0.68, sz - 0.42],
            [sx - 1.1, ry + 0.68, sz - 0.42],
            colParota,
            { groundY: ry }
          );

          // Screened louvered HVAC chiller unit
          const hx = cx + w * 0.22;
          mbM.addBox(hx, ry + 0.52, zMid - 3.6, 1.85, 0.88, 1.30, colIvory, { groundY: ry });
          mbM.addRing(hx, ry + 0.96, zMid - 3.6, 0.20, 0.42, 0.06, 10, colIron, { groundY: ry + 0.9 });
          for (let lv = 0; lv < 3; lv++) {
            mbM.addBox(hx, ry + 0.32 + lv * 0.22, zMid - 2.93, 1.55, 0.04, 0.06, colBronze, { groundY: ry });
          }

          // Cylindrical tinaco water tank on low stand
          const tx = cx + w * 0.24;
          const tz = zMid + 3.8;
          mbM.addBox(tx, ry + 0.26, tz, 1.15, 0.32, 1.15, colIron, { groundY: ry });
          mbS.addLathe(tx, ry + 0.42, tz, [
            [0.48, 0], [0.52, 0.28], [0.48, 0.56], [0.52, 0.78], [0.22, 0.94], [0.0, 0.98],
          ], 12, (vi + tagIdx) % 2 === 0 ? colBasalt : colCanteraGold, { groundY: ry + 0.42 });
        }
      }
    };

    populateAzoteas(northVols, -33.0, -11.0, 0);
    populateAzoteas(southVols, 11.0, 33.0, 1);

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Streetlamps_Bollards_Signage (lamps, benches, bollards, signs & festoons)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matBronzeIron, "zapopan_street_iron");
    const poolGlow = createPrimPool(grp, matWarmOled, "zapopan_street_amber_oled");
    const poolWood = createPrimPool(grp, matTerraWood, "zapopan_street_parota");
    const poolSign = createPrimPool(grp, matCantera, "zapopan_street_sign_stone");

    const mbI = poolIron.get(9000);
    const mbG = poolGlow.get(5500);
    const mbW = poolWood.get(3500);
    const mbS = poolSign.get(2500);

    const addHeritageLamp = (lx, lz, doubleArm = true) => {
      mbI.addLathe(lx, 0.16, lz, [
        [0.24, 0.0], [0.22, 0.28], [0.16, 0.48], [0.11, 1.2], [0.09, 3.8], [0.12, 4.1], [0.07, 4.35],
      ], 8, colIron, { groundY: 0.16 });
      const arms = doubleArm ? [-1, 1] : [lz > 0 ? 1 : -1];
      for (const s of arms) {
        const dz = doubleArm ? s * 0.62 : s * 0.65;
        mbI.addTube([[lx, 3.92, lz], [lx, 4.28, lz + dz * 0.55], [lx, 4.14, lz + dz]], 0.026, 4, colBronze, { groundY: 3.9 });
        mbI.addCylinder(lx, 4.02, lz + dz, 0.18, 0.08, 0.14, 8, colIron, { groundY: 4.0 });
        mbG.addSphere(lx, 3.86, lz + dz, 0.15, 0.21, 0.15, 6, 8, colAmber, { groundY: 3.6, aoStrength: 0.02 });
      }
    };

    // Central Andador double-arm lamps + festoon catenary string lights across promenade!
    const andadorLampXs = [-23.0, -14.5, -5.8, 5.8, 14.5, 23.0];
    for (const lx of andadorLampXs) {
      addHeritageLamp(lx, 7.6, true);
      addHeritageLamp(lx, -7.6, true);
      // Warm amber festoon string crossing Andador from Z=-7.0 to Z=+7.0
      const catPts = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const fz = -7.0 + t * 14.0;
        const sag = 0.85 * 4 * t * (1 - t);
        catPts.push([lx, 4.16 - sag, fz]);
      }
      mbI.addTube(catPts, 0.014, 4, colIron, { groundY: 3.2 });
      for (let k = 1; k < 8; k++) {
        mbG.addSphere(catPts[k][0], catPts[k][1] - 0.06, catPts[k][2], 0.06, 0.07, 0.06, 4, 6, colAmber, {
          groundY: 3.2,
          aoStrength: 0.02,
        });
      }
    }

    // Perimeter streetlamps along South & North sidewalks (clear of entrance_main X=0!)
    for (const lx of [-24.8, -13.0, -4.6, 4.6, 13.0, 24.8]) {
      addHeritageLamp(lx, 38.0, false);
      addHeritageLamp(lx, -38.0, false);
    }

    // Parota & wrought-iron promenade benches along Andador
    for (const bx of [-16.8, -6.5, 6.5, 16.8]) {
      for (const bz of [-3.4, 3.4]) {
        mbW.addBox(bx, 0.56, bz, 2.2, 0.08, 0.52, colParotaLit, { groundY: 0.16 });
        mbW.addBox(bx, 0.84, bz + (bz > 0 ? 0.22 : -0.22), 2.2, 0.34, 0.07, colParota, { groundY: 0.5 });
        for (const ox of [-0.90, 0.90]) {
          mbI.addBox(bx + ox, 0.36, bz, 0.10, 0.40, 0.50, colIron, { groundY: 0.16 });
        }
      }
    }

    // Cast-iron Zapopan heritage bollards gating East/West Andador entry
    for (const bx of [-28.2, 28.2]) {
      for (const bz of [-7.4, -4.4, -1.5, 1.5, 4.4, 7.4]) {
        mbI.addLathe(bx, 0.16, bz, [
          [0.14, 0.0], [0.11, 0.16], [0.09, 0.72], [0.11, 0.82], [0.0, 0.94],
        ], 8, colBasalt, { groundY: 0.16 });
        mbG.addCylinder(bx, 0.78, bz, 0.095, 0.095, 0.04, 8, colAmber, { groundY: 0.7, aoStrength: 0.02 });
      }
    }

    // Heritage Wayfinding Totems & "20 DE NOVIEMBRE" Portal Signs
    for (const sx of [-24.5, 24.5]) {
      mbS.addBox(sx, 0.42, 0.0, 0.84, 0.52, 0.48, colCanteraCream, { groundY: 0.16 });
      mbI.addBox(sx, 1.78, 0.0, 0.68, 2.24, 0.18, colIron, { groundY: 0.6 });
      mbG.addBox(sx, 2.02, 0.10, 0.54, 1.48, 0.03, colAmber, { groundY: 1.0, aoStrength: 0.03 });
      mbG.addBox(sx, 2.02, -0.10, 0.54, 1.48, 0.03, colAmber, { groundY: 1.0, aoStrength: 0.03 });
      mbI.addBox(sx, 2.96, 0.0, 0.82, 0.16, 0.28, colBronze, { groundY: 2.8 });
    }
    // Street-corner directional blade sign at South-East corner (+25.8, +38.0)
    mbI.addCylinder(25.8, 0.16, 37.8, 0.07, 0.06, 3.1, 10, colIron, { groundY: 0.16 });
    mbI.addBox(25.8, 2.88, 38.25, 0.06, 0.28, 1.05, colBasalt, { groundY: 2.7 });
    mbG.addBox(26.25, 2.88, 37.8, 1.02, 0.26, 0.06, colAmber, { groundY: 2.7, aoStrength: 0.02 });

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. entrance_main (TRUE OPEN walkable portal + 6.4m hollow lobby vestibule!)
  //    Aligned to +Z street front at (localX = 0.0, localZ = +33.0)
  //    Opening: X in [-1.70, +1.70] (3.40m >= 2.8m) x Y in [0.16, 4.00] (3.84m >= 3.4m)
  //    Vestibule: X in [-5.20, +5.20], Z in [+26.60, +33.00] (6.40m >= 4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "zapopan_portal_stone");
    const poolWood = createPrimPool(grp, matTerraWood, "zapopan_portal_parota");
    const poolIron = createPrimPool(grp, matBronzeIron, "zapopan_portal_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "zapopan_portal_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "zapopan_portal_oled");

    const fz = 33.0;
    const mbS = poolStone.get(6000);
    const mbW = poolWood.get(4000);
    const mbI = poolIron.get(3500);
    const mbGl = poolGlass.get(1000);
    const mbG = poolGlow.get(3500);

    // Threshold stone welcome mat slightly raised at Y = 0.163
    mbS.addBox(0.0, 0.163, fz + 0.45, 4.40, 0.012, 1.35, colCanteraCream, { groundY: 0.16 });

    // Sculpted flanking jambs & fluted Zapopan pilasters (clear opening = 3.40m X in [-1.70, +1.70])
    for (const side of [-1, 1]) {
      mbS.addBox(side * 1.84, 2.08, fz - 0.06, 0.28, 3.84, 0.64, colCanteraCream, { groundY: 0.16 });
      mbS.addCylinder(side * 2.18, 0.16, fz + 0.34, 0.30, 0.26, 3.92, 18, colCanteraGold, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        groundY: 0.16,
      });
      // Swung-open bronze & glass pivot doors parked flush inside side jambs!
      mbGl.addBox(side * 1.56, 2.02, fz - 0.90, 0.06, 3.66, 1.48, colAmber, { groundY: 0.16 });
      mbI.addBox(side * 1.56, 2.02, fz - 1.64, 0.07, 3.70, 0.08, colBronze, { groundY: 0.16 });
      mbI.addCylinder(side * 1.48, 1.10, fz - 1.42, 0.02, 0.02, 1.40, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered Bronze & Parota Marquee Canopy strictly ABOVE Y = 4.06m!
    mbI.addBox(0.0, 4.24, fz + 0.95, 5.40, 0.30, 2.25, colIron, { groundY: 4.06 });
    mbW.addBox(0.0, 4.44, fz + 0.95, 5.56, 0.12, 2.38, colParota, { groundY: 4.30 });
    for (let s = -10; s <= 10; s++) {
      mbW.addBox(s * 0.25, 4.08, fz + 0.95, 0.09, 0.05, 2.08, colParotaLit, { groundY: 4.04 });
    }
    mbI.addBox(0.0, 4.72, fz + 2.02, 3.90, 0.36, 0.10, colIron, { groundY: 4.50 });
    mbG.addBox(0.0, 4.72, fz + 2.08, 3.60, 0.20, 0.03, colOrange, { groundY: 4.50, aoStrength: 0.02 });

    // Hollow 6.40m deep walkable lobby vestibule (X: -5.2..+5.2, Z: +26.6..+33.0)
    addParametricPatch(
      poolStone,
      20,
      14,
      (u, v) => [-5.2 + u * 10.4, 0.162, 33.0 - v * 6.4],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 7)) % 2 === 0 ? colCanteraCream : colCanteraGold),
      { groundY: 0.16, uvScaleU: 5.2, uvScaleV: 3.2 }
    );
    // Acoustic slatted parota lobby ceiling (Y = 4.18..4.34m)
    addParametricPatch(
      poolWood,
      24,
      10,
      (u, v) => [-5.2 + u * 10.4, 4.18 + 0.12 * Math.sin(u * Math.PI * 8), 26.6 + v * 6.4],
      colParotaLit,
      { groundY: 4.0, uvScaleU: 5.2, uvScaleV: 3.2 }
    );

    // Side & rear vestibule enclosure walls
    mbS.addBox(-5.10, 2.24, 29.8, 0.20, 4.16, 6.4, colCanteraCream, { groundY: 0.16 });
    mbS.addBox(5.10, 2.24, 29.8, 0.20, 4.16, 6.4, colCanteraCream, { groundY: 0.16 });
    mbW.addBox(0.0, 2.24, 26.70, 10.4, 4.16, 0.20, colParota, { groundY: 0.16 });

    // Concierge desk on West (X = -3.6) & seating bench on East (X = +3.6) — center path wide open!
    mbS.addCylinder(-3.6, 0.16, 29.8, 0.88, 0.88, 1.04, 16, colCanteraGold, { flutes: 10, fluteDepth: 0.06, groundY: 0.16 });
    mbW.addCylinder(-3.6, 1.20, 29.8, 0.96, 0.96, 0.07, 16, colParota, { groundY: 1.1 });
    mbW.addBox(3.7, 0.44, 29.8, 0.82, 0.50, 2.60, colTerracotta, { groundY: 0.16 });
    mbS.addCylinder(2.6, 0.16, 29.8, 0.46, 0.42, 0.38, 14, colCanteraCream, { groundY: 0.16 });

    // Rear bronze elevator doors & warm amber cove frieze at Z = +26.86
    for (const ex of [-1.35, 1.35]) {
      mbI.addBox(ex, 1.54, 26.86, 1.40, 2.72, 0.12, colBronze, { groundY: 0.16 });
      mbI.addBox(ex, 1.52, 26.94, 1.14, 2.54, 0.05, colIron, { groundY: 0.16 });
    }
    mbG.addBox(0.0, 3.30, 26.88, 4.80, 0.06, 0.06, colAmber, { groundY: 3.1, aoStrength: 0.02 });

    // Twin warm OLED halo chandeliers hanging cleanly inside lobby
    for (const cz of [28.4, 31.0]) {
      mbI.addCylinder(0.0, 3.45, cz, 0.022, 0.022, 0.72, 8, colBronze, { groundY: 3.4 });
      mbG.addRing(0.0, 3.40, cz, 0.68, 0.78, 0.06, 20, colAmber, { groundY: 3.3, aoStrength: 0.02 });
      mbG.addRing(0.0, 3.22, cz, 0.36, 0.44, 0.05, 18, colOrange, { groundY: 3.1, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const allChildNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

  const orderedChildren = allChildNames.map((partName) => {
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
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...allChildNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 33,
        widthM: 3.4,
        heightM: 3.84,
        hollowDepthM: 6.4,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC155();
