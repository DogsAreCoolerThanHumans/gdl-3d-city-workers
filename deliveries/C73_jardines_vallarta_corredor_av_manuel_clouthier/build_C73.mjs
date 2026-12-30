#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C73
 * Jardines Vallarta Corredor Av Manuel Clouthier Norte (Zapopan / Guadalajara)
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
const SHARD_ID = "C73";
const BUILDER_NAME = "build_C73.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Manuel J. Clouthier";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = list.find((s) => s && s.id === id);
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
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);

  const gridPts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(needed);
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
    for (let iu = 0; iu < nu; iu++) {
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
 * Add a recessed window frame + sill + warm glass pane + optional wrought-iron balcony.
 */
function addWindowUnit(poolStucco, poolGlass, poolMetal, x, y, z, w, h, facing, cols, opts = {}) {
  const depth = opts.depth ?? 0.22;
  const balcony = Boolean(opts.balcony);
  const sillH = 0.14;
  const jambW = 0.12;
  const outSign = facing === "+Z" || facing === "+X" ? 1 : -1;
  const alongX = facing === "+Z" || facing === "-Z";

  const ms = poolStucco.get(240);
  const mg = poolGlass.get(64);
  const mm = poolMetal.get(balcony ? 640 : 128);

  const placeBox = (mb, ox, oy, oz, sx, sy, sz, col, extraOpts = {}) => {
    if (alongX) {
      mb.addBox(x + ox, y + oy, z + oz * outSign, sx, sy, sz, col, extraOpts);
    } else {
      mb.addBox(x + oz * outSign, y + oy, z + ox, sz, sy, sx, col, extraOpts);
    }
  };

  // Recessed tinted glass pane
  placeBox(mg, 0, h * 0.5, -0.05, w - jambW * 1.4, h - sillH * 1.2, 0.06, cols.glass, { groundY: 0.16 });
  // Mullion crossbars
  placeBox(mm, 0, h * 0.5, 0.0, 0.05, h - sillH, 0.08, cols.iron, { groundY: 0.16 });
  if (h > 1.7) {
    placeBox(mm, 0, h * 0.58, 0.0, w - jambW * 1.4, 0.05, 0.08, cols.iron, { groundY: 0.16 });
  }

  // Sill, lintel, left & right jambs
  placeBox(ms, 0, sillH * 0.5, depth * 0.5, w + 0.22, sillH, depth + 0.14, cols.trim, { groundY: 0.16 });
  placeBox(ms, 0, h + 0.10, depth * 0.45, w + 0.26, 0.20, depth + 0.16, cols.trim, { groundY: 0.16 });
  placeBox(ms, -(w * 0.5 - jambW * 0.5), h * 0.5, depth * 0.28, jambW, h, depth, cols.trim, { groundY: 0.16 });
  placeBox(ms, w * 0.5 - jambW * 0.5, h * 0.5, depth * 0.28, jambW, h, depth, cols.trim, { groundY: 0.16 });

  if (balcony) {
    const bDepth = 0.88;
    const bW = w + 0.52;
    const railH = 0.98;
    // Cantilevered stone slab + decorative brackets
    placeBox(ms, 0, -0.09, bDepth * 0.5, bW, 0.18, bDepth, cols.trim, { groundY: 0.16 });
    placeBox(ms, -bW * 0.38, -0.32, bDepth * 0.32, 0.18, 0.34, bDepth * 0.62, cols.trimDark, { groundY: 0.16 });
    placeBox(ms, bW * 0.38, -0.32, bDepth * 0.32, 0.18, 0.34, bDepth * 0.62, cols.trimDark, { groundY: 0.16 });

    // Top & bottom wrought-iron rails
    placeBox(mm, 0, railH, bDepth - 0.05, bW - 0.04, 0.06, 0.06, cols.iron, { groundY: 0.16 });
    placeBox(mm, 0, 0.10, bDepth - 0.05, bW - 0.04, 0.05, 0.05, cols.iron, { groundY: 0.16 });
    // Side rails
    placeBox(mm, -(bW * 0.5 - 0.04), railH, bDepth * 0.5, 0.06, 0.06, bDepth, cols.iron, { groundY: 0.16 });
    placeBox(mm, bW * 0.5 - 0.04, railH, bDepth * 0.5, 0.06, 0.06, bDepth, cols.iron, { groundY: 0.16 });
    // Vertical pickets
    const nPickets = Math.max(5, Math.round(bW / 0.28));
    for (let i = 0; i <= nPickets; i++) {
      const px = -bW * 0.5 + 0.06 + (i / nPickets) * (bW - 0.12);
      placeBox(mm, px, railH * 0.5, bDepth - 0.05, 0.032, railH, 0.032, cols.iron, { groundY: 0.16 });
    }
    // Side pickets
    for (let s = 1; s <= 2; s++) {
      const pz = (s / 3) * bDepth;
      placeBox(mm, -(bW * 0.5 - 0.04), railH * 0.5, pz, 0.032, railH, 0.032, cols.iron, { groundY: 0.16 });
      placeBox(mm, bW * 0.5 - 0.04, railH * 0.5, pz, 0.032, railH, 0.032, cols.iron, { groundY: 0.16 });
    }
  }
}

/**
 * Add an authentic raised Jalisco streetlamp standard with curved bracket & warm amber lantern.
 */
function addStreetlamp(poolMetal, poolOled, x, y0, z, yawRad, colIron, colBronze, colOled) {
  const mm = poolMetal.get(520);
  const mo = poolOled.get(220);
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  const lx = (dx, dz) => x + dx * c + dz * s;
  const lz = (dx, dz) => z - dx * s + dz * c;

  // Stepped cast-iron pedestal base
  mm.addLathe(
    x,
    y0,
    z,
    [
      [0.24, 0.0],
      [0.24, 0.14],
      [0.19, 0.24],
      [0.15, 0.72],
      [0.18, 0.80],
      [0.11, 0.94],
      [0.09, 5.10],
      [0.12, 5.20],
      [0.07, 5.38],
      [0.0, 5.55],
    ],
    10,
    colIron,
    { groundY: y0 }
  );

  // Curved arm extending toward the street
  const armPts = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const d = t * 1.35;
    const h = 4.65 + Math.sin(t * Math.PI * 0.65) * 0.68;
    armPts.push([lx(0, d), y0 + h, lz(0, d)]);
  }
  mm.addTube(armPts, 0.042, 6, colBronze, { groundY: y0 });

  // Secondary scroll brace
  mm.addTube(
    [
      [lx(0, 0.06), y0 + 4.05, lz(0, 0.06)],
      [lx(0, 0.50), y0 + 4.45, lz(0, 0.50)],
      [lx(0, 0.90), y0 + 5.05, lz(0, 0.90)],
    ],
    0.025,
    5,
    colBronze,
    { groundY: y0 }
  );

  // Pendant fixture hood + warm amber OLED diffuser
  const hx = lx(0, 1.35);
  const hz = lz(0, 1.35);
  mm.addCylinder(hx, y0 + 5.12, hz, 0.28, 0.10, 0.18, 10, colIron, { groundY: y0 });
  mo.addSphere(hx, y0 + 5.02, hz, 0.18, 0.13, 0.18, 6, 8, colOled, { groundY: y0 });
}

function buildC73() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C73_Jardines_Vallarta_Av_Manuel_Clouthier_Norte");

  // Warm Zero-Blue PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Clouthier", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Cantera_Concrete", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matStucco = scene.addMaterial("Fachadas_Jardines_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.75,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Azoteas_Teja_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Bronce_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Calido_Clouthier", {
    baseColorFactor: [0.36, 0.30, 0.23, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json (#E8DEC8, #D6C5AA, #B86B43, #F2EFE9, #4A4845, #2D6A4F) + Zero-Blue warm accents
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colTerraDark = hexToLinear("#8F4E2E");
  const colIvory = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colAsphalt = hexToLinear("#33302D");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3F7A52");
  const colPrimavera = hexToLinear("#E5A938");
  const colJacarandaWarm = hexToLinear("#8E5B63"); // warm rose-plum jacaranda (strictly non-blue!)
  const colTactileYellow = hexToLinear("#E8AE2A");
  const colAmber = hexToLinear("#D8914E");
  const colOledWarm = hexToLinear("#FFB74D");
  const colOledOrange = hexToLinear("#FF6B00");
  const colBronze = hexToLinear("#9E6D3E");
  const colIron = hexToLinear("#2A2623");
  const colBark = hexToLinear("#5C3A24");
  const colGlassWarm = hexToLinear("#5A4B3C");
  const colSoil = hexToLinear("#4E3C2E");

  const winCols = {
    glass: colGlassWarm,
    iron: colIron,
    trim: colIvory,
    trimDark: colSand,
  };

  // Spatial Footprint (strictly 68 x 18 x 92 m, centered at XZ (0,0), minY = 0.0000):
  //   X in [-34.0, +34.0] (68m)
  //   Z in [-46.0, +46.0] (92m)
  //   Av. Manuel J. Clouthier (+Z main street): Z in [+37.5, +46.0]
  //   North cross-street (-Z): Z in [-46.0, -39.0]
  //   Central cross-plaza / paseos between North & South blocks: Z in [-5.5, +7.5]
  //   South Block (faces +Z Av. Clouthier): X in [-27.5, +27.5], Z in [+7.5, +33.0] -> +Z facade at Z = +33.0
  //     -> entrance_main hollow walkable portal at X in [-1.8, +1.8] (3.6m wide), Y in [0.16, 4.16] (4.0m high), Z in [+27.0, +33.0] (6.0m deep)
  //   North Block: X in [-27.5, +27.5], Z in [-34.5, -5.5]
  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Roadway base at Y=0.0 + 0.16m raised sidewalks & beveled curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "clouthier_asphalt_base");
    const poolWalk = createPrimPool(grp, matConcrete, "clouthier_banqueta_curbs");
    const poolMark = createPrimPool(grp, matStucco, "clouthier_road_markings");

    // Full parcel asphalt base resting strictly at Y = 0.0000 m
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned Av. Manuel J. Clouthier +Z asphalt surface (Z: +37.5..+46.0)
    addParametricPatch(
      poolRoad,
      64,
      10,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 37.5 + v * 8.5;
        const crown = 0.016 * Math.sin(v * Math.PI);
        return [x, 0.016 + crown, z];
      },
      (u, v) => (v < 0.08 || v > 0.92 ? shadeColor(colCharcoal, 0.92) : colAsphalt),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 3 }
    );

    // North street asphalt surface (Z: -46.0..-39.0)
    addParametricPatch(
      poolRoad,
      48,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -46.0 + v * 7.0;
        const crown = 0.014 * Math.sin(v * Math.PI);
        return [x, 0.016 + crown, z];
      },
      colAsphalt,
      { groundY: 0.0, uvScaleU: 12, uvScaleV: 2 }
    );

    // Crosswalk zebra stripes on Av. Manuel J. Clouthier (+Z) & lane dashes
    const mm = poolMark.get(2400);
    for (let i = -3; i <= 3; i++) {
      mm.addBox(i * 0.95, 0.030, 41.8, 0.48, 0.014, 6.2, colIvory, { groundY: 0.0 });
      mm.addBox(-24.0 + i * 0.95, 0.030, 41.8, 0.48, 0.014, 6.2, colIvory, { groundY: 0.0 });
      mm.addBox(24.0 + i * 0.95, 0.030, 41.8, 0.48, 0.014, 6.2, colIvory, { groundY: 0.0 });
    }
    for (let dx = -30; dx <= 30; dx += 6) {
      mm.addBox(dx, 0.032, 41.8, 2.8, 0.012, 0.16, colTactileYellow, { groundY: 0.0 });
      mm.addBox(dx, 0.030, -42.5, 2.4, 0.012, 0.14, colIvory, { groundY: 0.0 });
    }

    // Continuous 0.16m raised concrete banquetas:
    //   South block sidewalk deck: X in [-31.0, +31.0], Z in [+6.0, +37.5]
    //   North block sidewalk deck: X in [-31.0, +31.0], Z in [-39.0, -4.0]
    //   Central cross-plaza camellon median & paved pedestrian spine: Z in [-4.0, +6.0]
    const mw = poolWalk.get(8000);
    mw.addBox(0, 0.08, 21.75, 62.0, 0.16, 31.5, colCream, { groundY: 0.0 });
    mw.addBox(0, 0.08, -21.5, 62.0, 0.16, 35.0, colCream, { groundY: 0.0 });
    // Central landscaped promenade pavers (Z in [-4.0, +6.0], slightly recessed 0.12m cobbled drive with raised 0.16m center island)
    mw.addBox(0, 0.06, 1.0, 62.0, 0.12, 10.0, colSand, { groundY: 0.0 });
    mw.addBox(0, 0.08, 1.0, 34.0, 0.16, 4.4, colCream, { groundY: 0.0 });
    // Cross-plaza paving joints / decorative bands
    for (let x = -28; x <= 28; x += 4.0) {
      mw.addBox(x, 0.163, 35.2, 0.06, 0.008, 4.2, colSand, { groundY: 0.16 });
      mw.addBox(x, 0.163, -36.8, 0.06, 0.008, 4.2, colSand, { groundY: 0.16 });
    }

    // Beveled perimeter curbs along +Z Av. Clouthier, -Z North street, and ±X sides
    const addBeveledCurb = (x0, z0, x1, z1, outX, outZ) => {
      const top0 = [x0, 0.16, z0];
      const top1 = [x1, 0.16, z1];
      const mid0 = [x0 + outX * 0.08, 0.13, z0 + outZ * 0.08];
      const mid1 = [x1 + outX * 0.08, 0.13, z1 + outZ * 0.08];
      const bot0 = [x0 + outX * 0.14, 0.016, z0 + outZ * 0.14];
      const bot1 = [x1 + outX * 0.14, 0.016, z1 + outZ * 0.14];
      const m = poolWalk.get(32);
      m.addFlatQuad(top0, top1, mid1, mid0, colIvory, { groundY: 0.0 });
      m.addFlatQuad(mid0, mid1, bot1, bot0, shadeColor(colSand, 0.90), { groundY: 0.0 });
    };

    // +Z curb segments (gaps for tactile corner ramps & recessed driveway aprons)
    addBeveledCurb(-29.2, 37.5, -21.2, 37.5, 0, 1);
    addBeveledCurb(-15.8, 37.5, -2.0, 37.5, 0, 1);
    addBeveledCurb(2.0, 37.5, 15.8, 37.5, 0, 1);
    addBeveledCurb(21.2, 37.5, 29.2, 37.5, 0, 1);

    // -Z curb segments
    addBeveledCurb(-29.2, -39.0, 29.2, -39.0, 0, -1);

    // ±X curbs (south block & north block)
    addBeveledCurb(-31.0, 35.8, -31.0, 6.0, -1, 0);
    addBeveledCurb(31.0, 6.0, 31.0, 35.8, 1, 0);
    addBeveledCurb(-31.0, -4.0, -31.0, -37.2, -1, 0);
    addBeveledCurb(31.0, -37.2, 31.0, -4.0, 1, 0);

    // Central camellon beveled curbs
    addBeveledCurb(-17.0, 3.2, 17.0, 3.2, 0, 1);
    addBeveledCurb(17.0, -1.2, -17.0, -1.2, 0, -1);

    // Concrete stepping curb stones along +Z street front
    for (let cx = -28; cx <= 28; cx += 4) {
      if (Math.abs(cx) < 2.4 || Math.abs(Math.abs(cx) - 18.5) < 3.0) continue;
      mw.addBox(cx, 0.165, 37.38, 3.85, 0.014, 0.24, colIvory, { groundY: 0.16 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (Yellow truncated-dome tactile pads & sloped corner ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "clouthier_corner_ramps");
    const poolTac = createPrimPool(grp, matStucco, "clouthier_tactile_domes");

    const corners = [
      { x: -30.2, z: 36.7, dirX: -1, dirZ: 1 },
      { x: 30.2, z: 36.7, dirX: 1, dirZ: 1 },
      { x: -30.2, z: -38.2, dirX: -1, dirZ: -1 },
      { x: 30.2, z: -38.2, dirX: 1, dirZ: -1 },
      { x: 0.0, z: 36.7, dirX: 0, dirZ: 1 }, // Central pedestrian crosswalk ramp aligned to entrance_main
      { x: -24.0, z: 36.7, dirX: 0, dirZ: 1 },
      { x: 24.0, z: 36.7, dirX: 0, dirZ: 1 },
    ];

    for (const c of corners) {
      const mr = poolRamp.get(160);
      const mt = poolTac.get(960);

      // Sloped concrete ramp apron descending from Y=0.16 to Y=0.018 toward the street
      const w = c.dirX === 0 ? 3.2 : 2.0;
      const d = 1.15;
      const zHi = c.z - c.dirZ * 0.45;
      const zLo = c.z + c.dirZ * 0.72;
      const p0 = [c.x - w * 0.5, 0.162, zHi];
      const p1 = [c.x + w * 0.5, 0.162, zHi];
      const p2 = [c.x + w * 0.5, 0.020, zLo];
      const p3 = [c.x - w * 0.5, 0.020, zLo];
      if (c.dirZ > 0) {
        mr.addFlatQuad(p3, p2, p1, p0, colSand, { groundY: 0.0 });
      } else {
        mr.addFlatQuad(p0, p1, p2, p3, colSand, { groundY: 0.0 });
      }

      // Flared wing cheeks
      mr.addBox(c.x - w * 0.5 - 0.12, 0.095, c.z, 0.24, 0.13, d, colIvory, { groundY: 0.0 });
      mr.addBox(c.x + w * 0.5 + 0.12, 0.095, c.z, 0.24, 0.13, d, colIvory, { groundY: 0.0 });

      // Yellow tactile warning strip with raised dome grid
      const stripZ = c.z + c.dirZ * 0.12;
      mt.addBox(c.x, 0.106, stripZ, w - 0.18, 0.032, 0.58, colTactileYellow, { groundY: 0.0 });
      const nx = Math.max(6, Math.round(w / 0.24));
      const nz = 4;
      for (let ix = 0; ix < nx; ix++) {
        for (let iz = 0; iz < nz; iz++) {
          const dx = c.x - (w - 0.42) * 0.5 + (ix / (nx - 1)) * (w - 0.42);
          const dz = stripZ - 0.20 + (iz / (nz - 1)) * 0.40;
          mt.addCylinder(dx, 0.118, dz, 0.032, 0.020, 0.024, 6, colTactileYellow, { groundY: 0.0 });
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 vehicular aprons recessed cleanly into the banquetas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matAsphalt, "clouthier_driveway_aprons");
    const poolTrim = createPrimPool(grp, matConcrete, "clouthier_apron_cheeks");
    const poolIron = createPrimPool(grp, matMetal, "clouthier_trench_drains");

    const aprons = [
      { x: -18.5, z: 35.4, dirZ: 1, w: 5.2 },
      { x: 18.5, z: 35.4, dirZ: 1, w: 5.2 },
      { x: -18.5, z: -36.9, dirZ: -1, w: 4.8 },
      { x: 18.5, z: -36.9, dirZ: -1, w: 4.8 },
    ];

    for (const a of aprons) {
      const ma = poolApron.get(300);
      const mt = poolTrim.get(300);
      const mi = poolIron.get(800);
      // Recessed sloped concrete-cobble driveway slab
      ma.addBox(a.x, 0.045, a.z, a.w, 0.06, 4.1, colCharcoal, { groundY: 0.0 });
      // Transition ramp edge to street
      const zOut = a.z + a.dirZ * 2.05;
      const zIn = a.z - a.dirZ * 1.9;
      if (a.dirZ > 0) {
        mt.addFlatQuad(
          [a.x - a.w * 0.5, 0.02, zOut],
          [a.x + a.w * 0.5, 0.02, zOut],
          [a.x + a.w * 0.5, 0.16, zIn],
          [a.x - a.w * 0.5, 0.16, zIn],
          shadeColor(colSand, 0.88),
          { groundY: 0.0 }
        );
      } else {
        mt.addFlatQuad(
          [a.x - a.w * 0.5, 0.16, zIn],
          [a.x + a.w * 0.5, 0.16, zIn],
          [a.x + a.w * 0.5, 0.02, zOut],
          [a.x - a.w * 0.5, 0.02, zOut],
          shadeColor(colSand, 0.88),
          { groundY: 0.0 }
        );
      }
      // Flared curb cheek walls
      mt.addBox(a.x - a.w * 0.5 - 0.18, 0.095, a.z, 0.36, 0.14, 4.1, colIvory, { groundY: 0.0 });
      mt.addBox(a.x + a.w * 0.5 + 0.18, 0.095, a.z, 0.36, 0.14, 4.1, colIvory, { groundY: 0.0 });
      // Slotted steel trench drain grate
      for (let gi = -8; gi <= 8; gi++) {
        mi.addBox(a.x + gi * (a.w / 18), 0.102, a.z + a.dirZ * 1.15, 0.08, 0.025, 0.34, colIron, { groundY: 0.0 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (Strictly inside raised sidewalk pits & camellon)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "clouthier_tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matMetal, "clouthier_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "clouthier_jacaranda_primavera");

    const treePits = [
      // South +Z sidewalk (clear of entrance_main at X=0 and aprons at X=±18.5!)
      [-26.5, 35.6], [-11.5, 35.6], [-5.8, 35.6], [5.8, 35.6], [11.5, 35.6], [26.5, 35.6],
      // Central Jardines Vallarta camellón promenade (Z = +1.0)
      [-13.5, 1.0], [-5.5, 1.0], [5.5, 1.0], [13.5, 1.0],
      // North -Z sidewalk (Z = -37.0)
      [-26.0, -37.0], [-10.5, -37.0], [10.5, -37.0], [26.0, -37.0],
    ];

    for (let i = 0; i < treePits.length; i++) {
      const [tx, tz] = treePits[i];
      const mp = poolPit.get(600);
      const mg = poolGrate.get(400);

      // Raised cantera tree pit curb + dark soil bed
      mp.addRing(tx, 0.16, tz, 0.88, 1.12, 0.22, 12, colSand, { groundY: 0.16 });
      mp.addCylinder(tx, 0.16, tz, 0.87, 0.87, 0.06, 12, colSoil, { groundY: 0.16 });
      mg.addRing(tx, 0.215, tz, 0.42, 0.84, 0.025, 12, colIron, { groundY: 0.16 });

      // Alternate authentic Primavera (golden amber), warm rose-plum Jacaranda, and lush Jade Ficus
      const canopyCol = i % 3 === 0 ? colPrimavera : i % 3 === 1 ? colJacarandaWarm : colFoliage;
      const treeH = 7.6 + (i % 3) * 0.9;
      poolTrees.get(4200).addTreeCluster(
        tx,
        0.18,
        tz,
        1,
        0.0,
        treeH,
        colBark,
        canopyCol,
        {
          seed: 7300 + i * 97,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: 0.16,
        }
      );
    }

    // Low sculpted planter hedges along the central camellón
    const mbH = poolTrees.get(800);
    for (let hx = -11.5; hx <= 11.5; hx += 4.6) {
      if (Math.abs(hx) < 2.2) continue;
      mbH.addBox(hx, 0.46, 2.35, 3.2, 0.56, 0.72, colJade, { groundY: 0.16 });
      mbH.addBox(hx, 0.46, -0.35, 3.2, 0.56, 0.72, colJade, { groundY: 0.16 });
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // 5. South_Facade_Block_Stepped (+Z Front faces Av. Clouthier at Z=+33.0 with HOLLOW opening for entrance_main!)
  // =========================================================================
  const southRoofs = [];
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolStucco = createPrimPool(grp, matStucco, "south_block_stucco");
    const poolGlass = createPrimPool(grp, matGlass, "south_block_glass");
    const poolMetal = createPrimPool(grp, matMetal, "south_block_ironwork");
    const poolOled = createPrimPool(grp, matWarmOled, "south_block_signage_oled");

    // 4 stepped authentic Jardines Vallarta buildings spanning X in [-27.5, +27.5], Z in [+7.5, +33.0]
    // Building bay 1 (West corner, 4 stories): X in [-27.5, -13.0] (w=14.5), h=13.2
    // Building bay 2 (Center-West & Center-East hero 5-story volume with entrance_main opening): X in [-13.0, +13.0] (w=26.0), h=15.4
    // Building bay 3 (East corner, 3 stories): X in [+13.0, +27.5] (w=14.5), h=10.6
    const bldgs = [
      { cx: -20.25, w: 14.5, zMin: 9.0, zMax: 33.0, h: 13.0, col: colCream, stories: 4, hasArcade: true },
      { cx: 0.0, w: 26.0, zMin: 7.5, zMax: 33.0, h: 15.2, col: colIvory, stories: 5, isHero: true },
      { cx: 20.25, w: 14.5, zMin: 10.0, zMax: 33.0, h: 10.4, col: colSand, stories: 3, hasArcade: true },
    ];

    for (const b of bldgs) {
      const d = b.zMax - b.zMin;
      const cz = (b.zMin + b.zMax) * 0.5;
      const ms = poolStucco.get(1600);
      southRoofs.push({ cx: b.cx, cz, w: b.w, d, y: b.h + 0.16, col: b.col, pitched: !b.isHero });

      if (b.isHero) {
        // CRITICAL: Leave a genuinely HOLLOW walkable opening at X in [-1.8, +1.8], Y in [0.16, 4.16], Z from +33.0 back to +27.0 (6.0m deep)!
        const openHalfW = 1.8;
        const openTopY = 4.16;
        const vestZMin = 27.0;
        const rearD = vestZMin - b.zMin; // 19.5m
        const rearCz = (b.zMin + vestZMin) * 0.5;

        // Solid rear mass behind the hollow vestibule (Z: 7.5..27.0)
        ms.addBox(b.cx, 0.16 + b.h * 0.5, rearCz, b.w, b.h, rearD, b.col, { groundY: 0.16 });

        // Left & Right front flanking bays (Z: 27.0..33.0)
        const flankW = b.w * 0.5 - openHalfW; // 11.2m
        const flankD = b.zMax - vestZMin; // 6.0m
        const flankCz = (vestZMin + b.zMax) * 0.5;
        ms.addBox(b.cx - openHalfW - flankW * 0.5, 0.16 + b.h * 0.5, flankCz, flankW, b.h, flankD, b.col, { groundY: 0.16 });
        ms.addBox(b.cx + openHalfW + flankW * 0.5, 0.16 + b.h * 0.5, flankCz, flankW, b.h, flankD, b.col, { groundY: 0.16 });

        // Upper transom / facade mass strictly ABOVE openTopY (Y: 4.16..15.36) across X in [-1.8, +1.8]
        const upperH = 0.16 + b.h - openTopY;
        ms.addBox(b.cx, openTopY + upperH * 0.5, flankCz, openHalfW * 2, upperH, flankD, b.col, { groundY: 0.16 });

        // Ground-floor terracotta plinth bands (strictly split around X in [-1.8, +1.8]!)
        ms.addBox(b.cx - openHalfW - flankW * 0.5, 0.72, b.zMax + 0.06, flankW, 1.12, 0.14, colTerra, { groundY: 0.16 });
        ms.addBox(b.cx + openHalfW + flankW * 0.5, 0.72, b.zMax + 0.06, flankW, 1.12, 0.14, colTerra, { groundY: 0.16 });

        // Upper cornice molding around hero building (safe: well above entrance_main)
        ms.addCorniceProfile(b.cx, 0.16 + b.h - 0.55, cz, b.w, 0.42, null, colIvory, {
          wrapRect: [b.w + 0.18, d + 0.18],
          height: 0.58,
          groundY: 0.16,
        });

        // Subtle mid-level stringcourse at Y = 4.65 (above entrance_main transom!)
        ms.addBox(b.cx, 4.68, b.zMax + 0.14, b.w + 0.24, 0.24, 0.30, colSand, { groundY: 0.16 });

        // Windows & wrought-iron balconies on +Z front (levels 1..4, skipping entrance bay on ground)
        for (let fl = 0; fl < b.stories; fl++) {
          const wy = fl === 0 ? 1.15 : 4.95 + (fl - 1) * 2.65;
          for (let wx = -10.4; wx <= 10.4; wx += 3.46) {
            if (fl === 0 && Math.abs(wx) < 3.6) continue;
            addWindowUnit(poolStucco, poolGlass, poolMetal, wx, wy, b.zMax, 1.65, fl === 0 ? 2.4 : 1.85, "+Z", winCols, {
              balcony: fl >= 1 && fl <= 3,
            });
          }
          // Rear (-Z) windows facing central plaza
          for (let wx = -10.0; wx <= 10.0; wx += 4.0) {
            addWindowUnit(poolStucco, poolGlass, poolMetal, wx, wy, b.zMin, 1.75, fl === 0 ? 2.3 : 1.8, "-Z", winCols, {
              balcony: fl >= 1 && fl <= 2,
            });
          }
        }

        // Warm OLED signage strip above second floor transom
        poolOled.get(64).addBox(b.cx, 4.44, b.zMax + 0.20, 6.4, 0.10, 0.08, colOledWarm, { groundY: 0.16 });
      } else {
        // Side corner stepped volumes
        ms.addBox(b.cx, 0.16 + b.h * 0.5, cz, b.w, b.h, d, b.col, { groundY: 0.16 });
        ms.addBox(b.cx, 0.68, b.zMax + 0.05, b.w + 0.08, 1.04, 0.12, colTerraDark, { groundY: 0.16 });
        ms.addCorniceProfile(b.cx, 0.16 + b.h - 0.45, cz, b.w, 0.36, null, colIvory, {
          wrapRect: [b.w + 0.14, d + 0.14],
          height: 0.48,
          groundY: 0.16,
        });

        // Colonial ground-floor arcade along +Z front
        if (b.hasArcade) {
          ms.addArcadeRow(b.cx, 0.16, b.zMax + 0.42, 3, 4.2, 4.15, 0.84, 0.58, colSand, {
            segs: 10,
            groundY: 0.16,
            keystone: true,
          });
        }

        for (let fl = 1; fl < b.stories; fl++) {
          const wy = 4.95 + (fl - 1) * 2.65;
          for (let ox = -4.6; ox <= 4.6; ox += 4.6) {
            addWindowUnit(poolStucco, poolGlass, poolMetal, b.cx + ox, wy, b.zMax, 1.75, 1.85, "+Z", winCols, {
              balcony: fl % 2 === 1,
            });
            addWindowUnit(poolStucco, poolGlass, poolMetal, b.cx + ox, wy, b.zMin, 1.65, 1.75, "-Z", winCols, {
              balcony: false,
            });
          }
        }
        // Side windows on outer ±X facades
        const sideFace = b.cx < 0 ? "-X" : "+X";
        const sideX = b.cx < 0 ? b.cx - b.w * 0.5 : b.cx + b.w * 0.5;
        for (let fl = 1; fl < b.stories; fl++) {
          const wy = 4.95 + (fl - 1) * 2.65;
          for (let wz = b.zMin + 4.0; wz <= b.zMax - 4.0; wz += 4.8) {
            addWindowUnit(poolStucco, poolGlass, poolMetal, sideX, wy, wz, 1.55, 1.75, sideFace, winCols, {
              balcony: fl === 1,
            });
          }
        }
      }
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 6. entrance_main (TRUE OPEN walkable portal on +Z facade at X=0, Z=+33.0, width=3.6m, height=4.0m, hollowDepth=6.0m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "entrance_main_stone");
    const poolMetal = createPrimPool(grp, matMetal, "entrance_main_canopy_iron");
    const poolGlass = createPrimPool(grp, matGlass, "entrance_main_transom_glass");
    const poolOled = createPrimPool(grp, matWarmOled, "entrance_main_warm_oled");

    const ms = poolStone.get(600);
    const mm = poolMetal.get(800);
    const mg = poolGlass.get(120);
    const mo = poolOled.get(160);

    // Sculpted cantera jamb piers framing the 3.6m opening (X in [-1.8, +1.8])
    ms.addBox(-2.12, 2.26, 33.18, 0.64, 4.20, 0.72, colSand, { groundY: 0.16 });
    ms.addBox(2.12, 2.26, 33.18, 0.64, 4.20, 0.72, colSand, { groundY: 0.16 });
    // Stepped bases & capitals on jambs
    ms.addBox(-2.12, 0.42, 33.24, 0.80, 0.52, 0.84, colCharcoal, { groundY: 0.16 });
    ms.addBox(2.12, 0.42, 33.24, 0.80, 0.52, 0.84, colCharcoal, { groundY: 0.16 });
    ms.addBox(-2.12, 4.22, 33.24, 0.82, 0.30, 0.86, colIvory, { groundY: 0.16 });
    ms.addBox(2.12, 4.22, 33.24, 0.82, 0.30, 0.86, colIvory, { groundY: 0.16 });

    // Sculpted lintel header strictly ABOVE Y=4.16
    ms.addBox(0, 4.38, 33.22, 5.20, 0.44, 0.80, colIvory, { groundY: 0.16 });

    // Cantilevered steel & warm-amber marquee canopy projecting toward +Z street
    mm.addBox(0, 4.26, 34.65, 5.40, 0.22, 2.55, colIron, { groundY: 0.16 });
    mm.addTube([[-2.15, 4.24, 33.35], [-2.15, 4.24, 35.65]], 0.055, 6, colBronze, { groundY: 0.16 });
    mm.addTube([[2.15, 4.24, 33.35], [2.15, 4.24, 35.65]], 0.055, 6, colBronze, { groundY: 0.16 });
    // Warm OLED soffit light bars under canopy
    mo.addBox(0, 4.12, 34.45, 3.80, 0.06, 0.18, colOledWarm, { groundY: 0.16 });
    mo.addBox(0, 4.12, 35.25, 3.80, 0.06, 0.14, colOledOrange, { groundY: 0.16 });

    // Hollow walkable vestibule interior (Z from +33.0 back to +27.0 -> 6.0m depth!)
    // Floor slab at Y=0.16, clear overhead to Y=4.16
    ms.addBox(0, 0.17, 30.0, 3.58, 0.04, 6.0, colIvory, { groundY: 0.16 });
    // Interior side wall liner panels with warm recessed accent strips
    ms.addBox(-1.76, 2.16, 30.0, 0.08, 4.0, 6.0, colCream, { groundY: 0.16 });
    ms.addBox(1.76, 2.16, 30.0, 0.08, 4.0, 6.0, colCream, { groundY: 0.16 });
    mo.addBox(-1.70, 3.85, 30.0, 0.04, 0.08, 5.2, colOledWarm, { groundY: 0.16 });
    mo.addBox(1.70, 3.85, 30.0, 0.04, 0.08, 5.2, colOledWarm, { groundY: 0.16 });
    // Coffered ceiling ribs inside vestibule
    ms.addBox(0, 4.14, 30.0, 3.60, 0.06, 6.0, colSand, { groundY: 0.16 });
    for (let rz = 28.0; rz <= 32.0; rz += 2.0) {
      mm.addBox(0, 4.06, rz, 3.52, 0.12, 0.14, colBronze, { groundY: 0.16 });
    }
    // Open glazed double doors pinned back against left/right jambs (keeps center 3.0m completely unobstructed!)
    mg.addBox(-1.62, 1.85, 32.15, 0.08, 3.30, 1.05, colGlassWarm, { groundY: 0.16 });
    mg.addBox(1.62, 1.85, 32.15, 0.08, 3.30, 1.05, colGlassWarm, { groundY: 0.16 });
    mm.addBox(-1.58, 1.15, 31.78, 0.05, 0.90, 0.05, colBronze, { groundY: 0.16 });
    mm.addBox(1.58, 1.15, 31.78, 0.05, 0.90, 0.05, colBronze, { groundY: 0.16 });

    // Back lobby directory wall at Z = +27.15 (end of 6m hollow vestibule)
    ms.addBox(0, 2.16, 27.12, 3.56, 3.96, 0.16, colTerra, { groundY: 0.16 });
    mo.addBox(0, 2.55, 27.24, 1.95, 0.95, 0.06, colAmber, { groundY: 0.16 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped (Multi-story stepped buildings north of central plaza: Z in [-34.5, -5.5])
  // =========================================================================
  const northRoofs = [];
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolStucco = createPrimPool(grp, matStucco, "north_block_stucco");
    const poolGlass = createPrimPool(grp, matGlass, "north_block_glass");
    const poolMetal = createPrimPool(grp, matMetal, "north_block_ironwork");

    const northBldgs = [
      { cx: -19.5, w: 16.0, zMin: -34.5, zMax: -7.0, h: 11.4, col: colSand, stories: 3, pitched: true },
      { cx: -0.5, w: 21.0, zMin: -34.5, zMax: -5.5, h: 14.0, col: colCream, stories: 4, pitched: false },
      { cx: 19.0, w: 17.0, zMin: -34.0, zMax: -7.5, h: 12.6, col: colIvory, stories: 4, pitched: true },
    ];

    for (const b of northBldgs) {
      const d = b.zMax - b.zMin;
      const cz = (b.zMin + b.zMax) * 0.5;
      const ms = poolStucco.get(1400);
      northRoofs.push({ cx: b.cx, cz, w: b.w, d, y: b.h + 0.16, col: b.col, pitched: b.pitched });

      ms.addBox(b.cx, 0.16 + b.h * 0.5, cz, b.w, b.h, d, b.col, { groundY: 0.16 });
      // Ground-floor stone plinths
      ms.addBox(b.cx, 0.72, b.zMax + 0.05, b.w + 0.08, 1.12, 0.12, colTerra, { groundY: 0.16 });
      ms.addBox(b.cx, 0.72, b.zMin - 0.05, b.w + 0.08, 1.12, 0.12, colTerraDark, { groundY: 0.16 });
      // Cornice wrap
      ms.addCorniceProfile(b.cx, 0.16 + b.h - 0.48, cz, b.w, 0.38, null, colIvory, {
        wrapRect: [b.w + 0.16, d + 0.16],
        height: 0.52,
        groundY: 0.16,
      });

      // Arcade row facing the central plaza (+Z)
      ms.addArcadeRow(b.cx, 0.16, b.zMax + 0.42, Math.max(3, Math.floor(b.w / 4.4)), 4.2, 4.1, 0.84, 0.56, colCream, {
        segs: 10,
        groundY: 0.16,
        keystone: true,
      });

      for (let fl = 1; fl < b.stories; fl++) {
        const wy = 4.95 + (fl - 1) * 2.68;
        const nWin = Math.max(3, Math.floor(b.w / 4.2));
        for (let i = 0; i < nWin; i++) {
          const wx = b.cx - b.w * 0.5 + 2.4 + (i / (nWin - 1)) * (b.w - 4.8);
          addWindowUnit(poolStucco, poolGlass, poolMetal, wx, wy, b.zMax, 1.72, 1.85, "+Z", winCols, {
            balcony: fl === 1 || fl === 2,
          });
          addWindowUnit(poolStucco, poolGlass, poolMetal, wx, wy, b.zMin, 1.68, 1.78, "-Z", winCols, {
            balcony: fl === 1,
          });
        }
      }
      // Side facade windows
      const sideX = b.cx < 0 ? b.cx - b.w * 0.5 : b.cx + b.w * 0.5;
      const sideFace = b.cx < 0 ? "-X" : "+X";
      for (let fl = 1; fl < b.stories; fl++) {
        const wy = 4.95 + (fl - 1) * 2.68;
        for (let wz = b.zMin + 4.5; wz <= b.zMax - 4.5; wz += 5.4) {
          addWindowUnit(poolStucco, poolGlass, poolMetal, sideX, wy, wz, 1.60, 1.75, sideFace, winCols, {
            balcony: false,
          });
        }
      }
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (Parapets, barrel-tile roofs, skylights, solar heaters, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolRoof = createPrimPool(grp, matTerracotta, "clouthier_azotea_tiles");
    const poolParapet = createPrimPool(grp, matStucco, "clouthier_azotea_parapets");
    const poolMetal = createPrimPool(grp, matMetal, "clouthier_azotea_hvac_solar");
    const poolGlass = createPrimPool(grp, matGlass, "clouthier_azotea_skylights");

    const allRoofs = [...southRoofs, ...northRoofs];
    for (let i = 0; i < allRoofs.length; i++) {
      const r = allRoofs[i];
      const mp = poolParapet.get(600);
      const mt = poolMetal.get(1600);
      const mr = poolRoof.get(4500);
      const mg = poolGlass.get(300);

      // Perimeter parapet walls (0.85m high, 0.34m thick) with warm ivory coping
      const ph = 0.86;
      const pt = 0.34;
      mp.addBox(r.cx, r.y + ph * 0.5, r.cz + r.d * 0.5 - pt * 0.5, r.w, ph, pt, colIvory, { groundY: r.y });
      mp.addBox(r.cx, r.y + ph * 0.5, r.cz - r.d * 0.5 + pt * 0.5, r.w, ph, pt, colIvory, { groundY: r.y });
      mp.addBox(r.cx - r.w * 0.5 + pt * 0.5, r.y + ph * 0.5, r.cz, pt, ph, r.d, colIvory, { groundY: r.y });
      mp.addBox(r.cx + r.w * 0.5 - pt * 0.5, r.y + ph * 0.5, r.cz, pt, ph, r.d, colIvory, { groundY: r.y });

      // Terracotta or elastomeric white roof deck
      mp.addBox(r.cx, r.y + 0.08, r.cz, r.w - pt * 2, 0.16, r.d - pt * 2, i % 2 === 0 ? colIvory : colTerra, { groundY: r.y });

      if (r.pitched) {
        // Authentic Guadalajara terracotta barrel-tile pitched roof pavilion
        mr.addPitchedTileRoof(
          r.cx,
          r.y + 0.16,
          r.cz,
          r.w - 3.6,
          Math.min(2.1, r.h ? 2.1 : 1.9),
          r.d * 0.42,
          colTerra,
          {
            ridgeAlong: "x",
            tilePitch: 0.42,
            maxCourses: 24,
            overhang: 0.35,
            groundY: r.y,
          }
        );
      } else {
        // Elastomeric flat azotea with glazed pyramidal skylight
        mp.addBox(r.cx, r.y + 0.30, r.cz + 1.8, 4.2, 0.32, 3.6, colSand, { groundY: r.y });
        mg.addLathe(
          r.cx,
          r.y + 0.46,
          r.cz + 1.8,
          [[2.15, 0], [1.25, 0.48], [0.0, 0.94]],
          4,
          colAmber,
          { phase: Math.PI * 0.25, groundY: r.y + 0.44 }
        );
      }

      // Screened HVAC units
      const hvacX = r.cx - r.w * 0.28;
      const hvacZ = r.cz - r.d * 0.26;
      mt.addBox(hvacX, r.y + 0.56, hvacZ, 2.2, 0.88, 1.5, colCharcoal, { groundY: r.y });
      mt.addRing(hvacX - 0.5, r.y + 1.02, hvacZ, 0.20, 0.44, 0.06, 12, colIron, { groundY: r.y + 0.9 });
      mt.addRing(hvacX + 0.5, r.y + 1.02, hvacZ, 0.20, 0.44, 0.06, 12, colIron, { groundY: r.y + 0.9 });

      // Tinaco water tank on raised steel frame
      const tx = r.cx + r.w * 0.28;
      const tz = r.cz - r.d * 0.28;
      mt.addBox(tx, r.y + 0.34, tz, 1.25, 0.48, 1.25, colIron, { groundY: r.y });
      mp.addLathe(
        tx,
        r.y + 0.58,
        tz,
        [[0.52, 0], [0.56, 0.36], [0.52, 0.72], [0.56, 1.02], [0.22, 1.28], [0.0, 1.34]],
        14,
        i % 2 === 0 ? colCharcoal : colSand,
        { groundY: r.y + 0.55 }
      );

      // Tilted warm-toned solar water heater bank
      const sx = r.cx + r.w * 0.14;
      const sz = r.cz + r.d * 0.28;
      addParametricPatch(
        poolMetal,
        10,
        4,
        (u, v) => [sx - 2.2 + u * 4.4, r.y + 0.32 + v * 0.72, sz - 0.9 + v * 1.8],
        (u) => (Math.floor(u * 10) % 2 === 0 ? colBronze : colIron),
        { groundY: r.y, uvScaleU: 5, uvScaleV: 2 }
      );
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Streetlamp standards, protective bollards, benches, warm street signage)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "clouthier_streetlamps_bollards");
    const poolStone = createPrimPool(grp, matConcrete, "clouthier_benches_bases");
    const poolOled = createPrimPool(grp, matWarmOled, "clouthier_lamp_oled_signs");

    // Streetlamps along Av. Manuel J. Clouthier (+Z), central plaza, and -Z street
    const lamps = [
      { x: -29.0, z: 36.8, yaw: 0 },
      { x: -14.2, z: 36.8, yaw: 0 },
      { x: -3.2, z: 36.8, yaw: 0 },
      { x: 3.2, z: 36.8, yaw: 0 },
      { x: 14.2, z: 36.8, yaw: 0 },
      { x: 29.0, z: 36.8, yaw: 0 },
      { x: -18.0, z: 3.0, yaw: 0 },
      { x: 0.0, z: 3.0, yaw: 0 },
      { x: 18.0, z: 3.0, yaw: 0 },
      { x: -22.0, z: -38.2, yaw: Math.PI },
      { x: 0.0, z: -38.2, yaw: Math.PI },
      { x: 22.0, z: -38.2, yaw: Math.PI },
    ];
    for (const l of lamps) {
      addStreetlamp(poolMetal, poolOled, l.x, 0.16, l.z, l.yaw, colIron, colBronze, colOledWarm);
    }

    // Cast-iron protective bollards along +Z curb & flanking entrance_main
    const mb = poolMetal.get(1800);
    const mo = poolOled.get(200);
    for (let bx = -28.0; bx <= 28.0; bx += 2.8) {
      if (Math.abs(bx) < 2.4 || Math.abs(Math.abs(bx) - 18.5) < 3.0) continue;
      mb.addCylinder(bx, 0.16, 37.05, 0.085, 0.072, 0.88, 10, colIron, { groundY: 0.16 });
      mb.addSphere(bx, 1.05, 37.05, 0.078, 0.055, 0.078, 6, 8, colBronze, { groundY: 0.16 });
      mo.addRing(bx, 0.82, 37.05, 0.074, 0.082, 0.05, 10, colOledOrange, { groundY: 0.16 });
    }

    // Sculpted stone + timber benches in central plaza & along +Z sidewalk
    const ms = poolStone.get(600);
    const benchCoords = [
      [-9.0, 34.4], [9.0, 34.4],
      [-9.5, 2.4], [0.0, 2.4], [9.5, 2.4],
    ];
    for (const [bx, bz] of benchCoords) {
      ms.addBox(bx - 0.82, 0.36, bz, 0.22, 0.40, 0.56, colSand, { groundY: 0.16 });
      ms.addBox(bx + 0.82, 0.36, bz, 0.22, 0.40, 0.56, colSand, { groundY: 0.16 });
      mb.addBox(bx, 0.58, bz, 2.15, 0.08, 0.58, colBronze, { groundY: 0.16 });
      mb.addBox(bx, 0.84, bz - 0.26, 2.15, 0.32, 0.07, colBronze, { groundY: 0.16 });
    }

    // Warm corridor wayfinding totem on +Z corner
    mb.addBox(-24.2, 1.65, 35.1, 0.85, 2.95, 0.22, colIron, { groundY: 0.16 });
    mo.addBox(-24.2, 2.55, 35.23, 0.68, 0.42, 0.04, colAmber, { groundY: 0.16 });
    mo.addBox(-24.2, 1.85, 35.23, 0.68, 0.18, 0.04, colOledWarm, { groundY: 0.16 });

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Build Root Node with all non-root requiredParts + entrance_main (no duplicate names!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childPartNames = entry.requiredParts.filter((p) => p !== rootName);
  if (!childPartNames.includes("entrance_main")) {
    childPartNames.push("entrance_main");
  }

  const orderedChildren = childPartNames.map((partName) => {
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
    parts: [rootName, ...childPartNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 33.0,
        widthM: 3.6,
        heightM: 4.0,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC73();
